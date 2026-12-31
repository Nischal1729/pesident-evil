"""Kurtas: a printed shirt whose skirt panels hang to the knee, slit at the sides, over the trousers the body already wears.

cfg `kurta=dict(hem=, slit=, accent=, print='buti'|'')`. `paint` prints the shirt, `tile` the panels (one texture for front
and back, in the atlas corner that grown haircuts use on other bodies), `add` hangs them on the finished body. With
`skirt=True` the skirt of the source body itself becomes the kurta and only the print is added.
"""
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import ConvexHull, cKDTree

import rig

RECT = (0, 98, 192, 176)
GAP, DOT = 0.046, 0.0044  # metres between printed motifs, and their size (cfg gap=, dot=)
I = rig.IDX


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def accent(k):
    h = k.get('accent', '#e3d2a4').lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255


def lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def border(d):
    """The woven edge as a function of the distance from the hem: two lines."""
    return np.maximum(smooth(0.008, 0.010, d) * smooth(0.030, 0.028, d), smooth(0.034, 0.0355, d) * smooth(0.0395, 0.038, d))


def paint(c, k):
    """Motifs on the shirt's texels, spread evenly over the surface; colours given up to the accent keep it whatever the dye."""
    pt, rt = c['pt'], c['rt']
    cloth = (rt == 0) & (c['tint'] > 0.6)
    ix = np.nonzero(cloth)[0]
    rng = np.random.default_rng(11)
    m = np.zeros(len(pt))
    gap, dot = k.get('gap', GAP), k.get('dot', DOT)
    if k.get('skirt'):  # two garments of the source become one cloth
        zone = c['gt'][ix][:, [c['parts'].index(q) for q in ('upleg', 'leg')]].sum(1) > 0.35
        a, b = ix[~zone & (pt[ix][:, 1] > 0.95)], ix[(pt[ix][:, 1] < pt[ix[~zone]][:, 1].min() + 0.05)]
        v = np.isin(ix, b) | zone & (c['L'][ix][:, 0] < 0.8 * np.median(c['L'][a][:, 0]))
        q = ix[v]
        f = np.median(c['col'][a], 0) * np.clip(c['col'][q].mean(1) / max(np.median(c['col'][q].mean(1)), 1e-3), 0.45, 1.6)[:, None] ** 0.8
        c['col'][q] = f
        # tall boots and stockings become one pair of tight trousers: the same tone at every height
        q = np.nonzero((rt == 1) & (c['tint'] > 0.6))[0]
        if len(q):
            y, l = (pt[q][:, 1] * 50).astype(int), c['col'][q].mean(1)
            tone = np.median(c['col'][q], 0)
            for i in np.unique(y):
                b = y == i
                c['col'][q[b]] = tone * np.clip(l[b] / max(np.median(l[b]), 1e-3), 0.5, 1.5)[:, None] ** 0.6
            c['spec'][q] = 0.1
    if k.get('print', 'buti') == 'buti':
        cand = pt[rng.choice(ix, min(len(ix), 30000), replace=False)]
        # farthest-first gives an even, print-like spread
        got = [cand[0]]
        d = np.linalg.norm(cand - got[0], axis=1)
        while d.max() > gap * 0.82 and len(got) < 1500:
            got.append(cand[int(d.argmax())])
            d = np.minimum(d, np.linalg.norm(cand - got[-1], axis=1))
        d, _ = cKDTree(np.array(got)).query(pt[ix])
        m[ix] = smooth(dot * 1.25, dot * 0.8, d)
    if k.get('skirt'):
        lo = pt[ix][:, 1].min()
        m[ix] = np.maximum(m[ix], border(pt[ix][:, 1] - lo))
    f = m * cloth
    c['col'][:] = c['col'] * (1 - f[:, None]) + accent(k) * f[:, None]
    c['tint'][:] = c['tint'] * (1 - f)
    c['spec'][:] = np.maximum(c['spec'], 0.35 * f)


def tile(size, k):
    ss = 4 * 1024 // size if size <= 1024 else 2
    s = size * ss / 1024
    H, W = int(RECT[3] * s), int(RECT[2] * s)
    y, x = np.mgrid[0:H, 0:W] / s
    w, h = k.get('width', 0.50), k['top'] - k['hem']  # metres the tile covers
    X, Y = x / RECT[2] * w, y / RECT[3] * h
    rng = np.random.default_rng(6)
    n = ndi.gaussian_filter(rng.random((H, W)), 5 * s) - 0.5
    n /= np.abs(n).max()
    fold = np.zeros((H, W))
    for i in range(9):  # cloth hangs in soft vertical folds that open towards the hem
        x0, a, sg = (i + 0.5 + 0.5 * rng.normal()) / 9 * w, 0.5 + 0.7 * rng.random(), 0.010 + 0.010 * rng.random()
        fold += a * np.exp(-((X - x0 - 0.02 * rng.normal() * Y / h) / (sg * (0.7 + 0.6 * Y / h))) ** 2) * smooth(-0.05, 0.8, Y / h)
    col = 0.5 * (1 + 0.05 * n + 0.16 * (fold - fold.mean())) * (1 + 0.03 * np.sin(x * np.pi * 0.9) * np.sin(y * np.pi * 0.9))
    f = border(h - Y)
    gap, dot = k.get('gap', GAP), k.get('dot', DOT)
    if k.get('print', 'buti') == 'buti':
        gx = gap * 0.92
        r = np.floor(Y / gx)
        u = (X / gx + 0.5 * (r % 2)) % 1 - 0.5
        v = Y / gx - r - 0.5
        f = np.maximum(f, smooth(dot * 1.25, dot * 0.8, np.hypot(u, v) * gx) * (h - Y > 0.05))
    edge = np.minimum(X, w - X)
    col *= 1 - 0.35 * smooth(0.005, 0.001, np.abs(edge - 0.007)) - 0.3 * smooth(0.004, 0.0, h - Y)
    gy, gx_ = np.gradient(fold * 0.9, 1 / s)
    nm = np.stack([-gx_ * 2.2, gy * 0.6], -1)
    down = lambda v: v.reshape(H // ss, ss, W // ss, ss, -1).mean((1, 3))
    f3 = f[..., None]
    out = np.clip(col, 0, 1)[..., None] * (1 - f3) + lin(accent(k)) * f3 * (0.85 + 0.3 * col[..., None])
    return dict(color=np.clip(down(out), 0, 1), nrm=np.clip(down(nm) * 0.5 + 0.5, 0, 1), rough=down(0.84 - 0.12 * f), tint=down(1 - f), gore=np.clip(down(0.16 + 0.42 * np.clip(n, 0, 1) + 0.25 * smooth(0.12, 0.0, h - Y) * (n > 0)), 0, 1))


def slot(size):
    k = size / 1024
    return slice(int(RECT[1] * k), int((RECT[1] + RECT[3]) * k)), slice(0, int(RECT[2] * k))


def outline(P, zc, th):
    """Radius of the convex outline of the points (x, z) seen from (0, zc) at each angle."""
    q = P[:, [0, 2]] - [0, zc]
    h = q[ConvexHull(q).vertices]
    r = np.zeros(len(th))
    a, b = h, np.roll(h, -1, 0)
    for i, t in enumerate(th):
        d = np.array([np.sin(t), np.cos(t)])
        e = b - a
        den = d[0] * e[:, 1] - d[1] * e[:, 0]
        with np.errstate(divide='ignore', invalid='ignore'):
            s = (a[:, 0] * e[:, 1] - a[:, 1] * e[:, 0]) / den
            u = (a[:, 0] * d[1] - a[:, 1] * d[0]) / den
        ok = (np.abs(den) > 1e-12) & (s > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
        r[i] = s[ok].max() if ok.any() else 0
    return r


def section(P, T, y):
    """Points where the triangles cross the height y."""
    out = []
    for i, j in ((0, 1), (1, 2), (2, 0)):
        a, b = P[T[:, i]], P[T[:, j]]
        m = (a[:, 1] - y) * (b[:, 1] - y) < 0
        t = ((y - a[m, 1]) / (b[m, 1] - a[m, 1]))[:, None]
        out.append(a[m] + (b[m] - a[m]) * t)
    return np.concatenate(out)


def add(geo, parts, k):
    P, g, B = geo['pos'], geo['grp'], np.asarray(geo['bind'])
    hip = B[I['LeftUpLeg']]
    body = np.isin(geo['reg'], [0, 1]) & (g[:, parts.index('torso')] + g[:, parts.index('upleg')] + g[:, parts.index('leg')] > 0.6)
    V = P[body]
    TB = geo['tris'][body[geo['tris']].all(1)]
    top, hem, slit = k['top'], k['hem'], k.get('slit', k['top'] - 0.09)
    zc = V[np.abs(V[:, 1] - hip[1]) < 0.05][:, 2].mean()
    nu, nv = 12, 7
    ys = top + (hem - top) * (np.linspace(0, 1, nv + 1) ** 0.9)
    ring = np.radians(np.linspace(-180, 180, 97))
    R = []
    for i, y in enumerate(ys):
        r = outline(np.concatenate([section(P, TB, y + e) for e in (-0.012, 0.0005, 0.012)]), zc, ring) + (0.0035 if i == 0 else 0.010)
        r = ndi.gaussian_filter1d(r, 2.0, mode='wrap')
        if R:  # it hangs straight down from the widest place above
            r = np.maximum(r, R[-1] - 0.10 * (ys[i - 1] - y))
        R.append(r)
    R = np.array(R)
    rng = np.random.default_rng(2)
    ph = rng.uniform(0, 6.28, 3)
    parts_ = []
    for back in (0, 1):
        pts = np.zeros((nv + 1, nu + 1, 3))
        for j, y in enumerate(ys):
            t = j / nv
            open_ = np.radians(4 + 7 * np.clip((slit - y) / max(slit - hem, 1e-3), 0, 1)) if y < slit else 0.0
            a = np.linspace(-np.pi / 2 + open_, np.pi / 2 - open_, nu + 1)
            th = a + np.pi * back
            r = np.interp((th + np.pi) % (2 * np.pi) - np.pi, ring, R[j])
            r = r + 0.006 * t * (np.sin(6 * a + ph[0] + back) + 0.6 * np.sin(11 * a + ph[1])) + 0.004 * t
            pts[j] = np.stack([np.sin(th) * r, np.full(nu + 1, y), zc + np.cos(th) * r], -1)
        du, dv = np.gradient(pts, axis=1), np.gradient(pts, axis=0)
        N = np.cross(dv, du)
        N /= np.linalg.norm(N, axis=-1, keepdims=True)
        out = pts - [0, 0, zc]
        out[..., 1] = 0
        if (N * out).sum() < 0:
            N = -N
        i = lambda a_, b_: b_ * (nu + 1) + a_
        T = np.array([t for b_ in range(nv) for a_ in range(nu) for t in ((i(a_, b_), i(a_, b_ + 1), i(a_ + 1, b_)), (i(a_ + 1, b_), i(a_, b_ + 1), i(a_ + 1, b_ + 1)))])
        v, n = pts.reshape(-1, 3), N.reshape(-1, 3)
        fn = np.cross(v[T[:, 1]] - v[T[:, 0]], v[T[:, 2]] - v[T[:, 0]])
        if (fn * n[T[:, 0]]).sum() < 0:
            T = T[:, ::-1]
        uu, vv = np.meshgrid(np.linspace(0, 1, nu + 1), (top - ys) / (top - hem))
        x0, y0, w, h = RECT
        U = np.stack([(x0 + 0.8 + uu.ravel() * (w - 1.6)) / 1024, (y0 + 0.8 + vv.ravel() * (h - 1.6)) / 1024], -1)
        keep = v[T][:, :, 1].mean(1) < top - 0.05  # nobody sees the lining under the shirt
        m = len(v)
        parts_.append((np.r_[v, v - n * 0.0025], np.r_[n, -n], np.r_[U, U], np.r_[T, T[keep][:, ::-1] + m]))
    # the trousers give way under it, or a thigh swinging forward comes through
    y = P[:, 1]
    tuck = (geo['reg'] == 1) * smooth(top + 0.02, top - 0.04, y) * smooth(hem - 0.02, hem + 0.10, y)
    geo['pos'] = np.where(tuck[:, None] > 0, P - np.nan_to_num(geo['nrm']) * (0.017 * tuck)[:, None], P)
    # weights: the hips at the top; further down each half swings with its own thigh
    for v, n, U, T in parts_:
        m = len(v)
        legs = 0.98 * smooth(hip[1] + 0.03, hip[1] - 0.12, v[:, 1])
        left = smooth(-0.05, 0.05, v[:, 0])
        near = np.nonzero(body)[0][np.argmin(((v[:, None] - V[None]) ** 2).sum(-1), 1)]
        full = np.zeros((m, max(rig.NCORE, len(B))))
        np.add.at(full, (np.repeat(np.arange(m), 4), geo['joints'][near].ravel()), geo['weights'][near].ravel())
        a = np.zeros_like(full)
        a[:, I['Hips']] = 1 - legs
        a[:, I['LeftUpLeg']], a[:, I['RightUpLeg']] = legs * left, legs * (1 - left)
        w = smooth(top, top - 0.10, v[:, 1])[:, None]  # the top edge moves exactly like the shirt under it
        full = full * (1 - w) + a * w
        o = np.argsort(-full, 1)[:, :4]
        wt = np.take_along_axis(full, o, 1)
        wt /= wt.sum(1, keepdims=True)
        grp = np.zeros((m, g.shape[1]))
        grp[:, parts.index('torso')] = 1
        n0 = len(geo['pos'])
        for key, q in (('pos', v), ('nrm', n), ('uv', U), ('joints', o.astype(geo['joints'].dtype)), ('weights', wt.astype(np.float32)), ('reg', np.zeros(m, np.uint8)), ('grp', grp), ('src', v), ('tris', T + n0)):
            geo[key] = np.r_[geo[key], q]
    return geo
