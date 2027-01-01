"""Step 1b (numpy): raw avatar -> trimmed skeleton, one packed 1024 px atlas, tint / skin / gore masks.

    python tools/characters/build_bodies.py [id ...]        (needs numpy, scipy, pillow)

Writes tools/characters/_build/bodies/<id>/{geo.npz, color.png, nrm.png, mask.png, meta.json}:
  color  tintable texels hold a detail ratio (texel / region average x 0.5) so any colour can be put back; others the plain colour.
         alpha = hair cards
  nrm    RG tangent-space normal, B roughness
  mask   R = takes the garment / hair tint of the vertex's region, G = skin, B = gore field (infected) or AO (survivors)
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy import signal
from scipy.spatial import cKDTree

import accessory
import cloth
import hair as haircut
import rig
from bodies import BODIES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '_build', 'bodies')
SRC = os.path.join(HERE, '_downloads', 'avatars')
REG = dict(shirt=0, pants=1, shoes=2, hair=3, hat=4, eye=5, fixed=6, armor=7)
PARTS = ['hand', 'forearm', 'arm', 'torso', 'upleg', 'leg', 'foot', 'head']


def srgb2lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin2srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def lab(srgb):
    l = srgb2lin(np.asarray(srgb, float))
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    x = l @ m.T / np.array([0.9505, 1.0, 1.089])
    f = np.where(x > 0.008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def lum(c):
    return c @ np.array([0.2126, 0.7152, 0.0722])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise3(p, scale, seed=0, octaves=4):
    """Cheap value noise on points (n, 3), 0..1."""
    rng = np.random.default_rng(seed)
    g = rng.random((32, 32, 32))
    out = np.zeros(len(p))
    amp = 1.0
    tot = 0
    q = p * scale + rng.random(3) * 50
    for _ in range(octaves):
        out += amp * ndi.map_coordinates(g, (q % 32).T, order=1, mode='grid-wrap')
        tot += amp
        amp *= 0.5
        q = q * 2.03 + 11.7
    return out / tot


# ------------------------------------------------------------------------------------------------ geometry
def components(n, edges):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.asarray(edges)
    g = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    return connected_components(g, directed=False)[1]


def lbs(raw, V, N, pose):
    """Deform with rotations / offsets on raw bones: pose = {bone: (R, offset, scale)} in model axes about the joint."""
    names = list(raw['bones'])
    par = [names.index(p) if p else -1 for p in raw['parents']]
    J = raw['rest'][:, :3, 3]
    n = len(names)
    D = np.tile(np.eye(3), (n, 1, 1))
    P = J.copy()
    for i, b in enumerate(names):
        k = par[i]
        if k >= 0:
            D[i] = D[k]
            P[i] = P[k] + D[k] @ (J[i] - J[k])
        if b in pose:
            R, off = pose[b]
            D[i] = D[i] @ R
            P[i] = P[i] + np.asarray(off)
    W = raw['W']
    out = np.zeros_like(V)
    on = np.zeros_like(N)
    for i in range(n):
        w = W[:, i]
        m = w > 0
        if m.any():
            out[m] += w[m, None] * ((V[m] - J[i]) @ D[i].T + P[i])
            on[m] += w[m, None] * (N[m] @ D[i].T)
    return out, on / (np.linalg.norm(on, axis=1, keepdims=True) + 1e-9)


def finger_axes(raw, side):
    names = list(raw['bones'])
    J = raw['rest'][:, :3, 3]
    j = lambda b: J[names.index(f'Bip01 {side} {b}')]
    ax = {}
    # fingers curl towards the palm: the palm normal from wrist, index and little finger bases
    n = np.cross(j('Finger1') - j('Hand'), j('Finger4') - j('Hand'))
    if side == 'L':
        n = -n
    n /= np.linalg.norm(n)
    # the rest pose is slightly curled: use that to fix the sign
    d1, d2 = j('Finger21') - j('Finger2'), j('Finger22') - j('Finger21')
    if (d2 / np.linalg.norm(d2) - d1 / np.linalg.norm(d1)) @ n < 0:
        n = -n
    for f in '01234':
        a = j(f'Finger{f}1') - j(f'Finger{f}')
        a /= np.linalg.norm(a)
        x = np.cross(a, n)
        ax[f] = x / np.linalg.norm(x)
    return ax, n


def claw_pose(raw, rng, k=1.0):
    pose = {}
    for side in 'LR':
        ax, n = finger_axes(raw, side)
        for f in '1234':
            for seg, deg in (('', -6 + 14 * rng.random()), ('1', 34 + 22 * rng.random()), ('2', 26 + 16 * rng.random())):
                pose[f'Bip01 {side} Finger{f}{seg}'] = (rig.aa(ax[f], deg * k), (0, 0, 0))
        for seg, deg in (('', 10), ('1', 18), ('2', 28)):
            pose[f'Bip01 {side} Finger0{seg}'] = (rig.aa(ax['0'], deg * k), (0, 0, 0))
    return pose


def face_pose(k=1.0, jaw=10):
    """Slack, hungry face: jaw hanging, upper lip up, brows in, cheeks sunken."""
    p = {'Bip01 MJaw': (rig.aa([1, 0, 0], jaw), (0, 0, 0))}
    o = lambda b, *v: p.__setitem__('Bip01 ' + b, (np.eye(3), np.array(v) * 0.001 * k))
    o('MUpperLip', 0, 3.5, -1)
    o('LUpperlip', 0, 4, -1)
    o('RUpperlip', 0, 4, -1)
    o('LCaninus', 0.5, 4, 0)
    o('RCaninus', -0.5, 4, 0)
    o('LCheek', -6, 1, -9)
    o('RCheek', 6, 1, -9)
    o('LMasseter', -5, 2, -5)
    o('RMasseter', 5, 2, -5)
    o('MMiddleEyebrow', 0, -3, -1)
    o('LInnerEyebrow', -1, -4, -1)
    o('RInnerEyebrow', 1, -4, -1)
    o('LOuterEyebrow', 0, 1, -2)
    o('ROuterEyebrow', 0, 1, -2)
    o('LMouthCorner', 1, -2, -2)
    o('RMouthCorner', -1, -2, -2)
    return p


def pack(sizes, masks_fn, res=512, pad=2, taken=()):
    """Largest uniform scale at which every island (list of (w, h) in metres, mask rasteriser) fits a square; bitmap packing."""
    order = np.argsort([-max(w, h) * 3 - w * h for w, h in sizes])

    def attempt(k):
        occ = np.zeros((res, res), np.float32)
        for x, y, w, h in taken:  # painted tiles (accessories, haircut), in pixels of a 1024 atlas
            occ[y // 2:(y + h) // 2 + 1, x // 2:(x + w) // 2 + 1] = 1
        pos = {}
        for i in order:
            m = masks_fn(i, k, res)
            m = np.pad(m, pad)
            m = ndi.binary_dilation(m, iterations=pad).astype(np.float32)
            h, w = m.shape
            if h > res or w > res:
                return None
            c = signal.fftconvolve(occ, m[::-1, ::-1], mode='valid')
            free = c < 0.5
            if not free.any():
                return None
            yy, xx = np.nonzero(free)
            j = np.argmin(np.maximum(yy + h, xx + w) * 4 + yy + xx)
            y, x = yy[j], xx[j]
            occ[y:y + h, x:x + w] = np.maximum(occ[y:y + h, x:x + w], m)
            pos[i] = ((x + pad) / res, (y + pad) / res)
        return pos

    area = sum(w * h for w, h in sizes)
    lo, hi = 0.35 / np.sqrt(area), 1.6 / np.sqrt(area)
    best = None
    for _ in range(9):
        mid = (lo + hi) / 2
        p = attempt(mid)
        if p:
            best, lo = (mid, p), mid
        else:
            hi = mid
    assert best, 'packing failed'
    return best


def raster(uv, tris, R):
    """Triangle index and barycentrics per texel (uv in 0..1, v down)."""
    ti = np.full((R, R), -1, np.int32)
    bc = np.zeros((R, R, 3), np.float32)
    P = uv * R - 0.5
    for t, (a, b, c) in enumerate(tris):
        pa, pb, pc = P[a], P[b], P[c]
        x0, y0 = np.floor(np.minimum(np.minimum(pa, pb), pc)).astype(int)
        x1, y1 = np.ceil(np.maximum(np.maximum(pa, pb), pc)).astype(int)
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, R - 1), min(y1, R - 1)
        if x1 < x0 or y1 < y0:
            continue
        d = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pc[0] - pa[0]) * (pb[1] - pa[1])
        if abs(d) < 1e-9:
            continue
        xs = np.arange(x0, x1 + 1)[None, :]
        ys = np.arange(y0, y1 + 1)[:, None]
        w1 = ((xs - pa[0]) * (pc[1] - pa[1]) - (pc[0] - pa[0]) * (ys - pa[1])) / d
        w2 = ((pb[0] - pa[0]) * (ys - pa[1]) - (xs - pa[0]) * (pb[1] - pa[1])) / d
        w0 = 1 - w1 - w2
        e = -0.02
        m = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not m.any():
            continue
        yy, xx = np.nonzero(m)
        ti[yy + y0, xx + x0] = t
        bc[yy + y0, xx + x0] = np.stack([w0[m], w1[m], w2[m]], 1)
    return ti, bc


def tex(path):
    return np.asarray(Image.open(path).convert('RGBA' if 'opacity_color' in path else 'RGB'), np.float32) / 255


def bilinear(img, uv):
    h, w = img.shape[:2]
    x = (uv[:, 0] % 1) * w - 0.5
    y = (1 - (uv[:, 1] % 1)) * h - 0.5
    return np.stack([ndi.map_coordinates(img[..., c], [y, x], order=1, mode='grid-wrap') for c in range(img.shape[2])], 1)


def fill(img, valid):
    """Bleed colours into the empty space between islands (mip maps)."""
    i = ndi.distance_transform_edt(~valid, return_distances=False, return_indices=True)
    return img[i[0], i[1]]


HAIR_AZ = [0, 25, 42, 58, 68, 88, 104, 118, 180]  # degrees from the nose


# ------------------------------------------------------------------------------------------------ one body
def build(bid):
    cfg = BODIES[bid]
    raw = rig.load_raw(cfg['src'])
    inf = cfg['kind'] == 'infected'
    rng = np.random.default_rng(sum(map(ord, bid)))
    names = list(raw['bones'])
    J = {b.replace('Bip01 ', ''): raw['rest'][i][:3, 3] for i, b in enumerate(names)}
    mats = [m.split('_', 1)[1] for m in raw['mats']]  # body, head, opacity, helmet, ...
    drop = cfg.get('drop', [])
    tl, tm, lv, ln, luv = raw['tl'], raw['tm'], raw['lv'], raw['ln'], raw['uv']
    keep = np.array([not any(d in mats[m] for d in drop) for m in tm])
    # unify loops into render vertices: same vertex, uv and normal
    key = np.c_[lv, np.round(luv * 8192), np.round(ln * 64)].astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    T = inv[tl]
    vsrc = lv[first]
    P0 = raw['co'][vsrc]
    N0 = ln[first]
    UV0 = luv[first]
    AO = raw['ao'][vsrc]
    Wr = raw['W'][vsrc]
    raww = dict(raw, W=Wr)
    # islands: loops that share a vertex and a uv
    k2 = np.unique(np.c_[lv, np.round(luv * 8192)].astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    tk = k2[tl]
    comp = components(k2.max() + 1, np.r_[tk[:, [0, 1]], tk[:, [1, 2]]])
    isl_t = comp[tk[:, 0]]
    # part weights per vertex
    grp = np.zeros((len(P0), len(PARTS)))
    for i, b in enumerate(names):
        n = b.replace('Bip01 ', '')
        part = ('hand' if 'Hand' in n or 'Finger' in n else 'forearm' if 'Forearm' in n else 'arm' if 'UpperArm' in n else 'torso' if n[:5] in ('Spine', 'Pelvi') or 'Clavicle' in n
                else 'upleg' if 'Thigh' in n else 'leg' if 'Calf' in n else 'foot' if 'Foot' in n or 'Toe' in n else 'head')
        if n == 'Neck':
            part = 'torso'
        grp[:, PARTS.index(part)] += Wr[:, i]
    tp = P0[T]
    area3 = np.linalg.norm(np.cross(tp[:, 1] - tp[:, 0], tp[:, 2] - tp[:, 0]), axis=1) / 2
    tu = UV0[T]
    e1, e2 = tu[:, 1] - tu[:, 0], tu[:, 2] - tu[:, 0]
    areau = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
    # ---- classify islands
    eyeL, eyeR = J['LEye'], J['REye']
    isl = {}
    for c in np.unique(isl_t[keep]):
        m = (isl_t == c) & keep
        vs = np.unique(T[m])
        mt = mats[tm[m][0]]
        cen = P0[vs].mean(0)
        g = (grp[T[m]].mean(1) * area3[m][:, None]).sum(0) / max(area3[m].sum(), 1e-12)
        dom = PARTS[int(g.argmax())]
        u0 = UV0[vs].mean(0)
        reg, dens = 'fixed', 1.0
        ext = np.ptp(P0[vs], axis=0)
        if 'opacity' in mt and cfg.get('cut'):
            continue  # loose hair cards: a grown haircut takes their place
        if 'opacity' in mt and cfg.get('deform') == 'riot':
            reg, dens = 'armor', 0.7  # the visor
        elif 'opacity' in mt:
            reg, dens = 'hair', 0.55
            if ext.max() < 0.05 and min(np.linalg.norm(cen - eyeL), np.linalg.norm(cen - eyeR)) < 0.04:
                continue  # eyelashes
        elif 'head' in mt:
            d = min(np.linalg.norm(cen - eyeL), np.linalg.norm(cen - eyeR))
            if ext.max() < 0.04 and d < 0.02:
                reg, dens = 'eye', 1.1
            elif u0[0] < 0.25 and u0[1] < 0.42 and ext.max() < 0.12:
                reg, dens = 'fixed', 0.8  # mouth, teeth
            elif area3[m].sum() > 0.05 or cen[2] > J['Head'][2] + 0.03 and ext[1] > 0.12:
                reg, dens = 'hair', 1.75 if not inf else 1.6  # face and scalp
            else:
                reg, dens = ('hat' if cfg.get('hat') else 'hair'), 0.9
        elif 'body' in mt:
            reg = {'hand': 'shirt', 'forearm': 'shirt', 'arm': 'shirt', 'torso': 'shirt', 'upleg': 'pants', 'leg': 'pants', 'foot': 'shoes', 'head': 'hat'}[dom]
            if g[PARTS.index('upleg')] + g[PARTS.index('leg')] > 0.45 and reg == 'shirt':
                reg = 'pants'
            dens = {'hand': 1.25, 'foot': 0.75, 'leg': 0.85, 'upleg': 0.9}.get(dom, 1.0) * cfg.get('dens', {}).get(dom, 1.0)
        else:
            reg, dens = ('armor' if 'helmet' in mt else 'fixed'), 0.8
        if (cfg.get('kurta') or {}).get('skirt') and reg == 'pants' and P0[vs][:, 1].min() > 0.40:
            reg = 'shirt'
        # interior faces of hems and collars point at the body and are nearly unseen
        isl[c] = dict(m=m, vs=vs, reg=reg, dom=dom, mat=mt, scale=np.sqrt(area3[m].sum() / max(areau[m].sum(), 1e-12)), dens=dens, cen=cen, ext=ext)
    ids = list(isl)
    # overlapping islands (both eyes, mirrored soles) share their texels
    unit = {}
    reps = []
    for c in ids:
        v = UV0[isl[c]['vs']]
        lo, hi = v.min(0), v.max(0)
        for r in reps:
            if isl[r]['mat'] == isl[c]['mat'] and np.abs(isl[r]['lo'] - lo).max() < 0.02 and np.abs(isl[r]['hi'] - hi).max() < 0.02:
                unit[c] = r
                break
        else:
            unit[c] = c
            reps.append(c)
            isl[c]['lo'], isl[c]['hi'] = lo, hi
    sizes = [(isl[r]['hi'] - isl[r]['lo']) * isl[r]['scale'] * isl[r]['dens'] for r in reps]

    def mask_of(i, k, res):
        r = isl[reps[i]]
        s = r['scale'] * r['dens'] * k
        w, h = np.maximum(np.ceil((r['hi'] - r['lo']) * s * res).astype(int) + 1, 1)
        m = Image.new('1', (int(w), int(h)))
        from PIL import ImageDraw
        d = ImageDraw.Draw(m)
        q = (UV0 - r['lo']) * s * res
        for t in T[r['m']]:
            d.polygon([(q[v][0], h - 1 - q[v][1]) for v in t], fill=1, outline=1)
        return np.asarray(m)

    acc = cfg.get('acc', () if cfg.get('deform') else ('backpack', 'lanyard'))
    cut = cfg.get('cut')
    strands = cut or cfg.get('strands')  # the painted hair tile
    exam = cfg.get('deform') == 'proctor'
    kurta = cfg.get('kurta')
    hang = kurta and not kurta.get('skirt')  # panels of its own
    k, pos = pack(sizes, mask_of, taken=[(0, 0, accessory.TW, accessory.TH)] * bool(acc) + [haircut.RECT] * bool(strands or hang))
    # ---- new vertex list (only what is kept), new uvs (v down)
    UV = np.zeros_like(UV0)
    regv = np.full(len(P0), REG['fixed'], np.uint8)
    card = np.zeros(len(P0), bool)
    used = np.zeros(len(P0), bool)
    tri_sel = np.zeros(len(T), bool)
    for c in ids:
        r = isl[unit[c]]
        i = reps.index(unit[c])
        s = r['scale'] * r['dens'] * k
        vs = isl[c]['vs']
        q = (UV0[vs] - r['lo']) * s
        h = np.ceil((r['hi'][1] - r['lo'][1]) * s * 512)
        UV[vs, 0] = pos[i][0] + q[:, 0]
        UV[vs, 1] = pos[i][1] + h / 512 - q[:, 1]
        regv[vs] = REG[isl[c]['reg']]
        card[vs] = 'opacity' in isl[c]['mat']
        used[vs] = True
        tri_sel |= isl[c]['m']
    if (cfg.get('kurta') or {}).get('skirt'):  # what shows of the tights above the skirt
        regv[used & (regv == REG['pants']) & (P0[:, 1] > 0.80)] = REG['shirt']
    tris = T[tri_sel]
    tmat = tm[tri_sel]
    print(f'{bid}: {tri_sel.sum()} tris, {used.sum()} verts, {len(reps)} islands, texel density {k * 1024:.0f}/m')
    # ---- pose: female arms to the shared bind, infected claws and face
    female = cfg['src'].startswith('Female') or '_Female_' in cfg['src'] and cfg['src'] != 'Police_Female_01'
    pose = {}
    if inf and not cfg.get('deform') == 'proctor':
        pose.update(claw_pose(raw, rng))
        pose.update(face_pose(1.0, 9 + 5 * rng.random()))
    P1, N1 = lbs(raww, P0, N0, pose) if pose else (P0.copy(), N0.copy())
    # weights on our bones
    W = np.zeros((len(P0), rig.NALL))
    inv_b = {v: i for i, v in enumerate(rig.BIP[n] for n in rig.NAMES)}
    par = [names.index(p) if p else -1 for p in raw['parents']]
    for i, b in enumerate(names):
        j = i
        while names[j] not in inv_b and names[j] not in rig.MERGE:
            j = par[j]
        t = inv_b[names[j]] if names[j] in inv_b else rig.IDX[rig.MERGE[names[j]]]
        W[:, t] += Wr[:, i]
    if inf:  # fingers follow the hand
        for f in range(rig.NCORE, rig.NALL):
            W[:, rig.IDX[rig.NAMES[f][:4 if rig.NAMES[f][0] == 'L' else 5] + 'Hand']] += W[:, f]
        W = W[:, :rig.NCORE]
    if female:
        A = np.zeros_like(P1)
        B = np.zeros_like(N1)
        for b in range(W.shape[1]):
            w = W[:, b:b + 1]
            A += w * ((P1 - rig._bf[b]) @ rig.FIX_F[b].T + rig.BIND_F[b])
            B += w * (N1 @ rig.FIX_F[b].T)
        P1, N1 = A, B / np.linalg.norm(B, axis=1, keepdims=True)
    # ---- bake
    R = 2048
    ti, bc = raster(UV, tris, R)
    ok = ti >= 0
    tt = tris[ti[ok]]
    w = bc[ok]
    lerp = lambda a: (a[tt] * w[..., None]).sum(1) if a.ndim > 1 else (a[tt] * w).sum(1)
    uvs, pt, nt, aot, gt = lerp(UV0), lerp(P0), lerp(N0), lerp(AO), lerp(grp)
    rt = regv[tt[:, 0]]
    mt = tmat[ti[ok]]
    col = np.zeros((len(uvs), 3), np.float32)
    alpha = np.ones(len(uvs), np.float32)
    nrm = np.zeros((len(uvs), 3), np.float32)
    nrm[:] = (0.5, 0.5, 1)
    spec = np.full(len(uvs), 0.2, np.float32)
    d = os.path.join(SRC, cfg['src'])
    for mi in np.unique(mt):
        f = os.path.join(d, str(raw['img'][mi]))
        s = mt == mi
        a = bilinear(tex(f), uvs[s])
        col[s] = a[:, :3]
        if a.shape[1] == 4:
            alpha[s] = a[:, 3]
        for suf, tgt in (('_normal', 'n'), ('_specular', 's')):
            g = f.replace('_color', suf)
            if os.path.exists(g):
                b = bilinear(tex(g), uvs[s])
                if tgt == 'n':
                    nrm[s] = b[:, :3]
                else:
                    spec[s] = b[:, :3].mean(1)
    ctx = dict(parts=PARTS, bid=bid, cfg=cfg, J=J, mats=mats, mt=mt, pt=pt, nt=nt, gt=gt, rt=rt, uvs=uvs, inf=inf, rng=rng, R=R, ok=ok, noise3=noise3, smooth=smooth)
    if cfg.get('clean'):
        clean_marks(col, ctx)
    is_ = lambda n: rt == REG[n]
    # ---- dark brown eyes for everyone
    e = is_('eye')
    if e.any():
        d = np.minimum(*[np.hypot(pt[e, 0] - J[q][0], pt[e, 1] - J[q][1]) for q in ('LEye', 'REye')])
        ir, pu = smooth(0.0068, 0.0056, d), smooth(0.0030, 0.0022, d)
        c = col[e].mean(1, keepdims=True) * np.array([0.96, 0.91, 0.86]) * 0.92
        iris = np.array([0.215, 0.125, 0.07]) * (0.75 + 0.6 * col[e].mean(1, keepdims=True)) * (1 - 0.55 * smooth(0.0045, 0.0062, d))[:, None]
        c = c * (1 - ir)[:, None] + iris * ir[:, None]
        c = c * (1 - pu)[:, None] + np.array([0.02, 0.015, 0.012]) * pu[:, None]
        col[e] = c
    L = lab(col)
    zone = lambda n: gt[:, PARTS.index(n)]
    # ---- skin
    skin = np.zeros(len(col))
    faceisl = is_('hair') & np.array([m == 'head' or m.endswith('_head') for m in mats])[mt]
    cheeks = faceisl & (np.linalg.norm(pt - (J['LCheek'] + [0.012, -0.012, -0.01]), axis=1) < 0.03)
    fref = np.median(L[cheeks], 0) if cheeks.sum() > 50 else np.array([65, 15, 20])
    handm = (zone('hand') > 0.8)
    href = fref if cfg.get('face_ref') or not cfg['skin'] else np.median(L[handm], 0)

    def like(ref, sl=26, sc=10):
        q = ((L - ref) / np.array([sl, sc, sc])) ** 2
        return np.exp(-0.5 * q.sum(1))

    bodyisl = np.array(['body' in m for m in mats])[mt]
    zn = {'neck': zone('torso') * (pt[:, 1] > J['Spine2'][1] + 0.05)}
    z = sum(zn.get(q, zone(q) if q in PARTS else 0) for q in cfg['skin']) if cfg['skin'] else np.zeros(len(col))
    sk = like(href) * smooth(0.25, 0.6, z) * bodyisl
    # ---- hair against facial skin, by colour: reference from the back of the head
    back = faceisl & (pt[:, 2] < J['Head'][2] - 0.05) & (np.abs(pt[:, 1] - J['LEye'][1]) < 0.03)
    hairref = np.median(L[back], 0) if back.sum() > 50 else np.array([15, 3, 5])
    dh = np.linalg.norm((L - hairref) / [14, 9, 9], axis=1)
    ds = np.linalg.norm((L - fref) / [20, 10, 10], axis=1)
    # where hair grows on any head: above a line from the brow, down round the ear, to the nape. Colour alone can't tell
    # fair hair from skin, and leaves the scalp bare between painted strands
    hp = pt - [0, J['LEye'][1], 0]
    zm = (pt[faceisl][:, 2].max() + pt[faceisl & (hp[:, 1] > 0)][:, 2].min()) / 2 if faceisl.any() else 0
    az = np.degrees(np.arctan2(np.abs(pt[:, 0]), pt[:, 2] - zm))
    hairline = np.array(cfg.get('hairline', [68, 66, 55, 34, 6, 4, -6, -52, -72])) * 0.001
    line = np.interp(az, HAIR_AZ, hairline)
    gh = np.clip((hp[:, 1] - line) / 0.012, -1, 1)
    ear = (np.abs(pt[:, 0]) > 0.071) & (np.abs(hp[:, 1] + 0.012) < 0.036)
    hair = smooth(-0.6, 0.9, ds - dh + np.where(gh > 0, 7.0 * gh, 1.1 * gh) * ~ear)
    sk = np.where(faceisl, 1 - hair, sk)

    def img(v, fillv=0.0):
        a = np.full((R, R) + v.shape[1:], fillv, np.float32)
        a[ok] = v
        return a

    # smooth the masks a little so single stray texels do not flip
    def soften(v, s):
        a, b = img(v), ok.astype(np.float32)
        return (ndi.gaussian_filter(a, s) / np.maximum(ndi.gaussian_filter(b, s), 1e-3))[ok]

    sk = np.where(faceisl, soften(sk, 1.2), smooth(0.3, 0.6, soften((sk > 0.32).astype(np.float32), 2.0)))
    skin = np.clip(sk, 0, 1)
    tint = np.where(is_('fixed') | is_('eye') | is_('armor'), 0, 1 - skin)
    if cfg.get('long') is False:  # watches and bracelets on bare arms stay as they are
        bare = smooth(0.5, 0.9, zone('hand') + zone('forearm')) * bodyisl
        tint *= 1 - bare
    if cfg.get('retouch'):
        pass
    # ---- infected / special painting may change colour and masks before they are neutralised
    ctx.update(col=col, skin=skin, tint=tint, spec=spec, nrm=nrm, alpha=alpha, faceisl=faceisl, L=L)
    import paint
    paint.before(ctx)
    paint.special(ctx)
    if kurta:
        cloth.paint(ctx, kurta)
    col, skin, tint, spec, nrm, alpha = (ctx[q] for q in ('col', 'skin', 'tint', 'spec', 'nrm', 'alpha'))
    lin = srgb2lin(col)
    avg = {}
    out = lin.copy()
    for name in ('shirt', 'pants', 'shoes', 'hair', 'hat'):
        s = is_(name) & (tint > 0.6) & (alpha > 0.5)
        if s.sum() < 200:
            continue
        c = lin[s].mean(0)
        # the median of the brighter half ignores deep folds and black trims
        avg[name] = c
        cc = np.maximum(c, 0.004)
        lr = lum(lin[is_(name)]) / max(lum(c), 0.004)
        cr = lin[is_(name)] / cc
        keepc = 0.0 if not inf or name == 'hair' else 0.25
        ratio = lr[:, None] * (1 - keepc) + np.clip(cr, 0, 3) * keepc
        # garments of several tones (white panels on black) are pulled together, so a tint can't blow them out
        sd = float(np.std(np.log(np.clip(lum(lin[s]) / max(lum(c), 0.004), 0.05, 20))))
        ratio = np.maximum(ratio, 1e-4) ** np.clip(1.15 - 0.55 * sd, 0.55, 1.0)
        # painted highlights in hair turn into grey strands on black: the game adds its own shine
        ratio = np.where(ratio > 1, 1 + (ratio - 1) * (0.22 if name == 'hair' else 0.75), ratio)
        t = tint[is_(name)][:, None]
        out[is_(name)] = lin[is_(name)] * (1 - t) + np.clip(ratio * 0.5, 0, 1) * t
    ss = skin > 0.6
    if ss.sum() > 200:
        c = np.median(lin[ss], 0)
        avg['skin'] = c
        # face and hands come from differently lit photographs: each against its own median
        ref = np.tile(c, (len(lin), 1))
        for part in (faceisl, ~faceisl):
            q = ss & part
            if q.sum() > 200:
                ref[part] = np.median(lin[q], 0)
        ratio = np.clip(lin / np.maximum(ref, 0.01), 0, 2.2)
        t = skin[:, None]
        plain = out * (tint[:, None] > 0) + lin * (tint[:, None] <= 0)
        # out currently mixes lin (skin part) and ratio (tint part): rebuild as a weighted sum
        tt_ = tint[:, None]
        base = np.where(tt_ > 0.001, (out - lin * (1 - tt_)) / np.maximum(tt_, 0.001), 0)
        out = base * tt_ + np.clip(ratio * 0.5, 0, 1) * t + lin * np.clip(1 - tt_ - t, 0, 1)
    # ---- ambient occlusion goes into the colour
    out *= (0.42 + 0.58 * smooth(0.25, 0.95, aot))[:, None]
    # ---- roughness from the specular maps
    s01 = np.clip(spec * 1.6, 0, 1)
    rough = np.where(is_('eye'), 0.12, 0.9 - 0.3 * s01)
    rough = rough * (1 - skin) + (0.66 - 0.32 * s01) * skin
    rough = np.where(is_('shoes') & (skin < 0.5), 0.72 - 0.4 * s01, rough)
    rough = np.where(is_('hair') & (skin < 0.5), 0.78 - 0.22 * s01, rough)
    ctx.update(out=out, rough=rough, aot=aot)
    third = paint.gore(ctx)  # people have one too: they can be hurt, and they can turn
    out, rough = ctx['out'], ctx['rough']

    # ---- downsample, bleed, write
    def down(v, size, bleed=True):
        f = R // size
        a = img(v)
        cv = ok.astype(np.float32).reshape(size, f, size, f).sum((1, 3))
        if a.ndim == 2:
            a = a[..., None]
        s = a.reshape(size, f, size, f, -1).sum((1, 3)) / np.maximum(cv, 1)[..., None]
        return fill(s, cv > 0) if bleed else s

    o = os.path.join(OUT, bid)
    os.makedirs(o, exist_ok=True)
    A = 1024
    B = 1024 if cfg['kind'] == 'survivor' else 512
    cimg = down(out, A)
    if acc:
        cimg[:accessory.TH, :accessory.TW] = accessory.tile(A, exam)['color']
    if strands:
        cimg[haircut.slot(A)] = haircut.tile(A)['shade']
    if hang:
        cimg[cloth.slot(A)] = cloth.tile(A, kurta)['color']
    c8 = (lin2srgb(cimg) * 255 + 0.5).astype(np.uint8)
    has_alpha = bool((alpha < 0.5).any()) or bool(strands)
    # special infected: opacity above one half also says how strongly a texel glows (1 = not at all)
    glows = ctx['glow'].max() > 0
    if glows:
        alpha = np.where((alpha > 0.5) & ((rt != REG['hair']) | (skin > 0.5)), 1 - 0.5 * np.clip(ctx['glow'], 0, 1), alpha)
    if has_alpha or glows:
        a8 = (np.clip(down(alpha, A), 0, 1) * 255 + 0.5).astype(np.uint8)
        if acc:
            a8[:accessory.TH, :accessory.TW] = 255
        if strands:
            a8[haircut.slot(A)] = (haircut.tile(A)['alpha'] * 255 + 0.5).astype(np.uint8)
        if hang:
            a8[cloth.slot(A)] = 255
        Image.fromarray(np.concatenate([c8, a8], -1)).save(os.path.join(o, 'color.png'))
    else:
        Image.fromarray(c8).save(os.path.join(o, 'color.png'))
    n = down(nrm * 2 - 1, B)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6
    r = down(rough, B)
    nr = np.concatenate([n[..., :2] * 0.5 + 0.5, r], -1)
    m = np.concatenate([down(tint, 512), down(skin, 512), down(third, 512)], -1)
    if acc:
        t = accessory.tile(B, exam)
        nr[:t['rough'].shape[0], :t['rough'].shape[1]] = np.concatenate([t['nrm'], t['rough']], -1)
        t = accessory.tile(512, exam)
        m[:t['tint'].shape[0], :t['tint'].shape[1]] = np.concatenate([t['tint'], t['tint'] * 0, t['gore']], -1)
    if strands:
        t = haircut.tile(B)
        nr[haircut.slot(B)] = np.concatenate([t['nrm'], t['rough']], -1)
        m[haircut.slot(512)] = [1, 0, 0.1]
    if hang:
        t = cloth.tile(B, kurta)
        nr[cloth.slot(B)] = np.concatenate([t['nrm'], t['rough']], -1)
        t = cloth.tile(512, kurta)
        m[cloth.slot(512)] = np.concatenate([t['tint'], t['tint'] * 0, t['gore']], -1)
    Image.fromarray((np.clip(nr, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(o, 'nrm.png'))
    Image.fromarray((np.clip(m, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(o, 'mask.png'))
    # ---- geometry
    remap = np.cumsum(used) - 1
    order = np.argsort(-W, 1)[:, :4]
    wt = np.take_along_axis(W, order, 1)
    wt /= wt.sum(1, keepdims=True)
    bind = rig.BIND_F if female else rig.BIND_M
    geo = dict(pos=P1[used], nrm=N1[used], uv=UV[used], reg=regv[used], joints=order[used].astype(np.uint8), weights=wt[used].astype(np.float32), tris=remap[tris], grp=grp[used],
               src=P0[used], uv0=UV0[used].astype(np.float32), vid=vsrc[used].astype(np.uint32), bind=bind[:W.shape[1]])
    if cfg.get('nape'):  # shoulder-length hair modelled into the skull goes, down to the neck
        q = (regv[used] == REG['hair']) & ~card[used]
        v = geo['pos']
        c = np.array([0, 0, J['Neck'][2] * 0.5 + zm * 0.5 - 0.004])
        a_ = np.degrees(np.arctan2(np.abs(v[:, 0]), v[:, 2] - c[2]))
        yy = v[:, 1] - J['LEye'][1]
        rad = np.hypot(v[:, 0], v[:, 2] - c[2])
        top = q & (np.abs(yy - 0.035) < 0.012) & (a_ > 100)
        r1 = np.median(rad[top])
        lim = np.interp(yy, [-0.13, -0.075, -0.045, -0.01, 0.035], [0.070, 0.070, 0.074, 0.086, r1 * 1.02])
        w_ = smooth(98, 118, a_) * q * (yy < 0.035) * (yy > -0.16)
        k_ = 1 - w_ * np.clip(1 - lim / np.maximum(rad, 1e-6), 0, 1)
        v[:, 0] *= k_
        v[:, 2] = c[2] + (v[:, 2] - c[2]) * k_
    if cut:
        hm = np.array(['head' in m for m in mats])[tmat] & (regv[tris] == REG['hair']).all(1)
        geo = haircut.add(geo, J, zm, cut, HAIR_AZ, hairline, remap[tris[hm]], J['LEye'][1])
    if cfg.get('deform'):
        import deform
        m_ = len(geo['pos']) - int(used.sum())  # the haircut
        geo = deform.apply(cfg['deform'], geo, dict(J=J, W=np.r_[W[used], np.tile(np.eye(W.shape[1])[rig.IDX['Head']], (m_, 1))], rng=rng, female=female, rawW=np.r_[Wr[used], np.zeros((m_, Wr.shape[1]))], names=names))
    if hang:
        geo = cloth.add(geo, PARTS, kurta)
    if acc:
        geo = accessory.add(geo, geo['bind'], PARTS, acc, np.r_[card[used], np.zeros(len(geo['pos']) - used.sum(), bool)])
    np.savez_compressed(os.path.join(o, 'geo.npz'), **geo)
    hexs = {k_: '#%02x%02x%02x' % tuple((lin2srgb(v) * 255 + 0.5).astype(int)) for k_, v in avg.items()}
    meta = dict(id=bid, kind=cfg['kind'], female=bool(female), height=float(geo['pos'][:, 1].max()), alpha=has_alpha, avg=hexs, tris=len(geo['tris']))
    meta['bind'] = np.round(geo['bind'], 5).tolist()
    meta['extra'] = geo.get('extra', {})
    with open(os.path.join(o, 'geo.bin'), 'wb') as f:
        meta['geo'] = {}
        for key_, ty in (('pos', '<f4'), ('nrm', '<f4'), ('uv', '<f4'), ('weights', '<f4'), ('tris', '<u4'), ('joints', 'u1'), ('reg', 'u1'), ('piece', 'u1'), ('vid', '<u4')):
            if key_ in geo:
                b_ = np.ascontiguousarray(geo[key_]).astype(ty).tobytes()
                meta['geo'][key_] = [f.tell(), len(b_)]
                f.write(b_)
    json.dump(meta, open(os.path.join(o, 'meta.json'), 'w'), indent=1)
    print('  ', {k_: v for k_, v in meta.items() if k_ not in ('bind', 'geo')})


def clean_marks(col, ctx):
    """Paint over badges, flags and lettering that belong to real services."""
    import paint
    paint.clean(col, ctx)


if __name__ == '__main__':
    ids = sys.argv[1:] or list(BODIES)
    for b in ids:
        build(b)
