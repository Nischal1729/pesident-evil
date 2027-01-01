"""Step 3b: a map of its own for every survivor's face, at the full resolution of the avatars' photographs (five texels a millimetre; the body's
atlas has one). All these heads share one layout of texture coordinates, so a zone painted here lies in the same place on every face.

    python facemap.py [id ...]      ->  public/models/characters/face_<id>.webp   (1024 x 2048)   and face_lines.webp (shared)

upper half   skin colour as a ratio (0.5 linear = the skin tone of the character), alpha: how much of it is hair (brows, lashes, moustache, stubble)
lower half   normal x, y, roughness; alpha: where this map takes over from the atlas
face_lines   folds every face can show: R forehead, G frown and nose, B corners of the eyes, smile, lid bags; A: age only

What comes from the photographs is the detail only: pores, creases, lids, nostrils, lips. Their light, make-up, beards and old hair are taken out, and the
colours of Indian skin are painted on: darker round the eyes and the mouth, warmer on nose and cheeks. Brows and beards are drawn hair by hair.
"""
import json
import os
import sys
import zlib
from glob import glob

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

from bodies import BODIES

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'models', 'characters')
R = 1024
X0, Y0 = 512, 164 # the crop of the 2048 head map: 0.25..0.75, 0.08..0.58 from the top
MM = 5.0 # texels a millimetre, about
META = {}
DONOR = {'Male_Adult_17': 'Male_Adult_07', 'Police_Male_01': 'Male_Adult_07'}

# brow: thickness (mm), hairs a brow, how far up it goes at its peak (mm), gap to the middle (mm); beard: kind and strength; lip: colour of the lips
WHO = {
    's_m1': dict(brow=(7.5, 430, 0, 8), beard=('shade', 0.35), lip=(0.80, 0.62, 0.60)),
    's_m2': dict(brow=(8.5, 480, 0.5, 7), beard=('stubble', 0.55), lip=(0.76, 0.58, 0.57)), # Kiran
    's_m3': dict(brow=(9.5, 560, -0.5, 6), beard=('full', 1.0), lip=(0.74, 0.55, 0.54)), # Irfan
    's_m4': dict(brow=(8.0, 460, 0, 7), beard=('young', 0.8), lip=(0.76, 0.57, 0.55)), # Rahul
    's_guard': dict(brow=(9.0, 540, -1, 6), beard=('moustache', 1.0), lip=(0.66, 0.50, 0.50), age=0.45), # Manjunath
    's_driver': dict(brow=(9.5, 480, -1, 6), beard=('grey', 0.9), grey=0.55, lip=(0.64, 0.49, 0.49), age=1.0), # Basavaraj
    's_f1': dict(brow=(4.6, 300, 2.0, 9), lip=(0.82, 0.49, 0.48), kajal=0.6, hair=16), # Divya
    's_f2': dict(brow=(5.2, 330, 1.5, 8), lip=(0.79, 0.49, 0.48), kajal=0.5), # Ananya
    's_f3': dict(brow=(4.4, 290, 2.5, 9), lip=(0.80, 0.41, 0.42), kajal=1.0), # Zoya
    's_f4': dict(brow=(5.0, 320, 1.0, 8), lip=(0.72, 0.42, 0.41), kajal=0.7), # Meera
    's_f5': dict(brow=(4.8, 310, 1.5, 9), lip=(0.82, 0.42, 0.42), kajal=0.6),
    's_nurse': dict(brow=(4.8, 300, 1.0, 8), lip=(0.74, 0.44, 0.43), kajal=0.3, age=0.35), # Leela
    's_aunty': dict(brow=(4.6, 280, 0.5, 8), lip=(0.66, 0.47, 0.47), kajal=0.5, age=0.85), # Shanthamma
}


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055)
blur = lambda a, s: ndi.gaussian_filter(a, (s, s) + (0,) * (a.ndim - 2), mode='nearest')


def masked(a, w, s):
    """Blur of `a` that only counts texels with weight `w`."""
    k = np.maximum(blur(w, s), 1e-4)
    return blur(a * (w if a.ndim == 2 else w[..., None]), s) / (k if a.ndim == 2 else k[..., None])


def raster(P, uv, T):
    """Interpolates the columns of P over the crop."""
    out, ok = np.zeros((R, R, P.shape[1]), np.float32), np.zeros((R, R), bool)
    for t in T:
        p = uv[t]
        lo, hi = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0), np.minimum(np.ceil(p.max(0)).astype(int) + 2, R)
        if (hi <= lo).any():
            continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
        k = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(k) < 1e-9:
            continue
        a = ((p[1, 1] - p[2, 1]) * (X - p[2, 0]) + (p[2, 0] - p[1, 0]) * (Y - p[2, 1])) / k
        b = ((p[2, 1] - p[0, 1]) * (X - p[2, 0]) + (p[0, 0] - p[2, 0]) * (Y - p[2, 1])) / k
        m = (a > -0.02) & (b > -0.02) & (a + b < 1.02)
        out[Y[m], X[m]] = a[m][:, None] * P[t[0]] + b[m][:, None] * P[t[1]] + (1 - a - b)[m][:, None] * P[t[2]]
        ok[Y[m], X[m]] = True
    i = ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True)
    return out[i[0], i[1]], ok


class Hairs:
    """Draws tapering hairs, four times as fine as the map."""
    S = 4

    def __init__(self, grey=0.0, rng=None):
        self.im = Image.new('L', (R * self.S, R * self.S), 0)
        self.d = ImageDraw.Draw(self.im)
        self.grey, self.rng = grey, rng # how many of them are white: a second picture says where those lie
        if grey:
            self.white = Image.new('L', self.im.size, 0)
            self.dw = ImageDraw.Draw(self.white)

    def add(self, x, y, angle, length, width, strength=1.0, bend=0.0):
        """x, y, length, width in texels; angle: 0 to the right, positive upwards (radians)."""
        S, n = self.S, 4
        p = [(x * S, y * S)]
        for i in range(n):
            a = angle + bend * (i + 0.5) / n
            p.append((p[-1][0] + np.cos(a) * length * S / n, p[-1][1] - np.sin(a) * length * S / n))
        white = 255 if self.grey and self.rng.random() < self.grey else 0
        for i in range(n):
            w = max(1, int(round(width * S * (1 - 0.7 * i / (n - 1)))))
            self.d.line([p[i], p[i + 1]], fill=int(255 * strength * (1 - 0.35 * i / (n - 1))), width=w)
            if self.grey:
                self.dw.line([p[i], p[i + 1]], fill=white, width=w)

    def map(self):
        return np.asarray(self.im.resize((R, R), Image.BOX), np.float32) / 255

    def whites(self):
        return np.asarray(self.white.resize((R, R), Image.BOX), np.float32) / 255


def head(id):
    g = np.load(os.path.join(HERE, '_build', 'bodies', id, 'geo.npz'))
    uv0, vid = g['uv0'], g['vid']
    n = len(uv0)
    P, reg, T = g['pos'][:n], g['reg'][:n], g['tris']
    T = T[T.max(1) < n]
    e = P[(reg == 5) & (P[:, 0] > 0)]
    o = np.array([0, (e[:, 1].min() + e[:, 1].max()) / 2, e[:, 2].max()])
    T = T[reg[T[:, 0]] == 3]
    # the piece of the atlas the face lies in is its piece of the head map, only smaller: what does not fit is a strand of hair from another map
    uv, A = g['uv'][:n], np.c_[g['uv'][:n], np.ones(n)]
    v = np.unique(T)
    best = None
    rng = np.random.default_rng(1)
    for _ in range(200):
        q = rng.choice(v, 3, replace=False)
        if abs(np.linalg.det(A[q])) < 1e-4:
            continue
        M = np.linalg.solve(A[q], uv0[q])
        k = int((np.abs(A[v] @ M - uv0[v]).max(1) < 1e-3).sum())
        if best is None or k > best[0]:
            best = (k, M)
    near = np.abs(A @ best[1] - uv0).max(1) < 2e-3
    M = np.linalg.lstsq(A[v[near[v]]], uv0[v[near[v]]], rcond=None)[0]
    T = T[near[T].all(1)]
    # atlas -> this map: x = a u + b, y = c v + d (0..1 over the crop)
    fit = [float(q) for q in (M[0, 0] * 2048 / R, (M[2, 0] * 2048 - X0) / R, -M[1, 1] * 2048 / R, ((1 - M[2, 1]) * 2048 - Y0) / R)]
    px = np.c_[uv0[:, 0] * 2048 - X0, (1 - uv0[:, 1]) * 2048 - Y0] - 0.5
    Q = (P - o) * 1000
    pos, ok = raster(Q.astype(np.float32), px, T)
    # ---- the edges of the mesh: lips; the opening of the eyes: where the lids touch the ball (the mesh is closed there)
    edge = {}
    for t in T:
        for a, b in ((0, 1), (1, 2), (2, 0)):
            k = tuple(sorted((int(vid[t[a]]), int(vid[t[b]]))))
            edge[k] = None if k in edge else (t[a], t[b])
    E = [q for q in edge.values() if q]
    ex = (e[:, 0].min() + e[:, 0].max()) / 2 * 1000
    ball = (e.max(0) - e.min(0)).max() / 2 * 1000
    q = pos - np.array([0, 0, -ball])
    q[..., 0] = np.abs(q[..., 0]) - ex
    open_ = blur((np.linalg.norm(q, axis=-1) < ball + 0.7).astype(np.float32), 2) > 0.5
    lid = ndi.distance_transform_edt(~open_)
    lips = [q for q in E if all(abs(Q[v, 0]) < 34 and -90 < Q[v, 1] < -48 and Q[v, 2] > -25 for v in q)]
    return dict(pos=pos, ok=ok, px=px, Q=Q, lid=lid, lips=lips, ex=ex, T=T, fit=fit)


def line_dist(segs, px):
    """Distance (texels) to a set of edges."""
    im = Image.new('L', (R, R), 255)
    d = ImageDraw.Draw(im)
    for a, b in segs:
        d.line([tuple(px[a] + 0.5), tuple(px[b] + 0.5)], fill=0)
    return ndi.distance_transform_edt(np.asarray(im) > 0)


def make(id):
    cfg, W = BODIES[id], WHO[id]
    rng = np.random.default_rng(zlib.crc32(id.encode()))
    female = '_f' in id or id in ('s_nurse', 's_aunty')
    age = W.get('age', 0.0)
    H = head(id)
    f = glob(os.path.join(HERE, '_downloads', 'avatars', cfg['src'], '*_head_color.*'))[0]
    load = lambda q: np.asarray(Image.open(q).convert('RGB').crop((X0, Y0, X0 + R, Y0 + R)), np.float32) / 255
    S, N0 = lin(load(f)), load(f.replace('_color', '_normal')) * 2 - 1
    x, v, z = (H['pos'][..., i] for i in range(3))
    u = np.abs(x)
    yy, xx = np.mgrid[0:R, 0:R].astype(np.float32)
    side = np.where(x < 0, -1, 1)
    ex = H['ex']
    lid, lipd = H['lid'], line_dist(H['lips'], H['px'])
    inside = H['ok']
    # ---- skin in the photograph: like the cheeks, not darker than its surroundings by much; old hair, beards and brows are not
    L = S @ [0.2126, 0.7152, 0.0722]
    cheek = (u > 30) & (u < 48) & (v < -14) & (v > -40) & inside
    ref = np.median(S[cheek], 0)
    lr = L / (ref @ [0.2126, 0.7152, 0.0722])
    feature = np.maximum.reduce([smooth(30, 24, np.abs(u - ex)) * smooth(-16, -11, v) * smooth(12, 9, v), smooth(1.10, 0.96, ((xx - R / 2) / 94) ** 2 + ((yy - 668) / 42) ** 2), smooth(21, 17, u) * smooth(-50, -46, v) * smooth(-24, -28, v)]) # eyes, lips, nostrils stay as they are
    chroma = (S[..., 0] - S[..., 2]) / np.maximum(S.sum(2), 0.02)
    c0 = np.median(chroma[cheek])
    fit = np.exp(-0.5 * ((chroma - c0) / 0.11) ** 2) * smooth(0.30, 0.55, lr)
    mid = blur(L, 6) / np.maximum(blur(L, 40), 1e-3)
    fine = np.sqrt(np.maximum(blur((L / np.maximum(blur(L, 5), 1e-3) - 1) ** 2, 9), 0)) # strands of hair are rougher than skin
    good = np.clip(fit, 0, 1) * smooth(0.19, 0.11, fine)
    brow_zone = smooth(4, 7, u) * smooth(68, 62, u) * smooth(7.5, 9.5, v) * smooth(34, 30, v)
    good = good * np.where(brow_zone > 0.1, smooth(0.93, 1.0, L / np.maximum(blur(L, 30), 1e-3)), 1)
    line = np.interp(u, [0, 30, 48, 60, 75], [60, 57, 44, 14, -60]) # above this there was hair on most of them
    good *= smooth(4, -6, v - line + W.get('hair', 0)) * smooth(61, 51, u) # (and at the sides)
    if W.get('beard') or True:
        good *= smooth(-112, -100, v)
        if cfg['src'] in ('Male_Adult_17', 'Police_Male_01'): # goatees
            good *= 1 - smooth(40, 34, u) * smooth(-44, -50, v)
    good = np.where(inside, ndi.minimum_filter(good, 5), 0)
    good = np.maximum(good, feature * inside)
    # ---- detail: texel against its surroundings (8 mm), and a soft one of the forms (30 mm)
    w = good * np.clip(L / np.maximum(blur(L, 20), 1e-3), 0.05, 1.2) ** 3 + 1e-4
    low = masked(S, w, 8 * MM)
    d = np.clip(S / np.maximum(low, 0.01), 0.03, 1.9)
    dl = d @ [0.2126, 0.7152, 0.0722]
    d = dl[..., None] * (1 + (d / np.maximum(dl, 0.03)[..., None] - 1) * 0.40) # less of its own red and blue
    form = (masked(L, w, 8 * MM) / np.maximum(masked(L, w, 26 * MM), 1e-3))
    form = np.clip(form, 0.75, 1.25) ** 0.45
    # where there is no good skin: a patch of cheek and forehead, mirrored
    py, px_ = np.unravel_index(np.argmax(blur((good > 0.85).astype(np.float32) * (feature < 0.05), 26)), (R, R))
    K = 44
    D = d
    if cfg['src'] in DONOR: # too much hair in this photograph: the grain of somebody else's forehead
        q = lin(load(glob(os.path.join(HERE, '_downloads', 'avatars', DONOR[cfg['src']], '*_head_color.*'))[0]))
        D = np.repeat((q @ [0.2126, 0.7152, 0.0722] / np.maximum(blur(q @ [0.2126, 0.7152, 0.0722], 30), 0.01))[..., None], 3, 2)
        py, px_ = 215, 512
    py, px_ = int(np.clip(py, K, R - K - 1)), int(np.clip(px_, K, R - K - 1))
    patch = D[py - K:py + K, px_ - K:px_ + K]
    patch = patch / np.maximum(blur(patch, 12), 0.05)
    # many small pieces of it, turned and laid over each other
    win = np.exp(-((np.mgrid[-K:K, -K:K] / (K * 0.42)) ** 2).sum(0))[..., None].astype(np.float32)
    acc, sw, sq = np.zeros((R + 2 * K, R + 2 * K, 3), np.float32), np.zeros((R + 2 * K, R + 2 * K, 1), np.float32), np.zeros((R + 2 * K, R + 2 * K, 1), np.float32)
    for cy in range(0, R + 20, 20):
        for cx_ in range(0, R + 20, 20):
            a, b = int(np.clip(cy + rng.integers(-8, 9), 0, R)), int(np.clip(cx_ + rng.integers(-8, 9), 0, R))
            q = np.rot90(patch, int(rng.integers(4)))
            q = np.roll(q[::-1] if rng.random() < 0.5 else q, tuple(rng.integers(-K, K, 2)), (0, 1))
            acc[a:a + 2 * K, b:b + 2 * K] += win * (q - 1)
            sw[a:a + 2 * K, b:b + 2 * K] += win
            sq[a:a + 2 * K, b:b + 2 * K] += win ** 2
    wall = (1 + acc / np.sqrt(np.maximum(sq, 1e-4)))[K:-K, K:-K]
    g3 = blur(np.clip((good - 0.35) / 0.45, 0, 1), 2.5)[..., None]
    gain = 1.0 + 0.35 * age + 0.25 * feature
    d = wall * (1 - g3) + np.maximum(d, 0.03) ** gain[..., None] * g3
    form = form * g3[..., 0] + 1 - g3[..., 0]
    # the upper lid is a narrow strip that is pulled out long when the eye closes: no roots of lashes in it, the tone of the strip under the crease, its own grain
    above = v > np.interp(u, [ex - 18, ex, ex + 18], [-4, 0.5, -2])
    lidband = above * smooth(26, 21, np.abs(u - ex)) * smooth(14, 10, lid)
    clean = above * smooth(9, 11, lid) * smooth(17, 14, lid) * (np.abs(u - ex) < 26) + 1e-3 * (lid > 9)
    tone = np.stack([ndi.gaussian_filter(d[..., i] * clean, (9, 7)) for i in range(3)], -1) / np.maximum(ndi.gaussian_filter(clean.astype(np.float32), (9, 7)), 1e-5)[..., None]
    d = d * (1 - lidband[..., None]) + tone * (1 + (wall - 1) * 0.35) * lidband[..., None]
    C = 0.5 * d * form[..., None]
    # ---- Indian skin
    blob = lambda a, b, sa, sb: np.exp(-((u - a) / sa) ** 2 - ((v - b) / sb) ** 2)
    noise = lambda s: (lambda q: q / q.std())(blur(rng.standard_normal((R, R)).astype(np.float32), s))
    eye_dark = np.clip(blob(20, -9, 10, 7) * 0.9 + blob(ex, -13, 17, 6) * 0.75 + blob(ex, 9, 20, 6) * 0.85 + blob(18, 3, 7, 10) * 0.6, 0, 1) * (0.75 + 0.45 * age)
    mouth = np.clip(blob(30, -72, 11, 15) * 0.8 + blob(0, -93, 20, 6) * 0.5 + blob(0, -50, 20, 6) * 0.4, 0, 1)
    warm = np.clip(blob(0, -33, 12, 12) * 0.8 + blob(40, -26, 18, 15) * 0.55 + smooth(64, 70, u) * 0.6, 0, 1)
    brow_ = blob(0, 42, 62, 20)
    Z = np.ones((R, R, 3), np.float32)
    mul = lambda k, c: (1 - k[..., None] * (1 - np.array(c, np.float32)))
    Z *= mul(eye_dark, (0.70, 0.645, 0.66)) * mul(mouth, (0.86, 0.80, 0.80)) * mul(warm, (1.04, 0.935, 0.90)) * mul(brow_, (0.95, 0.93, 0.90)) * mul(smooth(-92, -120, v), (0.84, 0.81, 0.80))
    Z *= 1 + (noise(28) * 0.022 + noise(9) * 0.014)[..., None] * np.array([0.7, 1.0, 1.15]) + (noise(50) * 0.016)[..., None] * np.array([-0.3, 0.6, 1.2])
    # ---- lips, from the line between them to the edge of the red (the same place on every head, a little different in shape)
    lx = (xx - R / 2) / 92.0
    up_ = 665 - (33 * (1 - np.clip(np.abs(lx), 0, 1) ** 2.2) ** 0.8 - 5.5 * np.exp(-(lx / 0.10) ** 2) + (2 if female else -3) * (1 - lx ** 2))
    lo_ = 665 + (41 if female else 37) * np.sqrt(np.clip(1 - np.abs(lx) ** 2.3, 0, 1))
    ragged = noise(5) * 1.0 + noise(2) * 0.5
    lip = 0.92 * smooth(-5, 4.5, np.minimum(yy - up_, lo_ - yy) + ragged) * (np.abs(lx) < 1.0)
    upper = smooth(3, -3, yy - 665)
    ll = np.array(W['lip'], np.float32)
    lc = np.where(upper[..., None] > 0.5, ll * np.array([0.84, 0.80, 0.82]), ll * (1 + 0.10 * np.exp(-((yy - 688) / 10) ** 2)[..., None]))
    # fine upright lines of the lips
    fan = np.sin((lx * 92 * (1 - 0.0035 * np.abs(yy - 665)) + noise(7) * 1.3) * 0.95)
    lipline = (0.5 + 0.5 * fan) ** 3
    dm = np.clip(C.mean(2) / 0.5, 0.25, 1.35)[..., None]
    rim = np.exp(-(np.minimum(np.abs(yy - up_), np.abs(lo_ - yy)) / 4.5) ** 2) * (np.abs(lx) < 1)
    LIP = 0.5 * lc * (0.45 + 0.55 * dm) * (1 - 0.10 * lipline)[..., None] * (1 - 0.16 * rim)[..., None] * (1 - 0.55 * np.exp(-(lipd / 4.0) ** 2) * (np.abs(lx) < 1.05))[..., None]
    C = C * Z
    C = C * (1 - lip[..., None]) + LIP * lip[..., None]
    C *= (1 - 0.45 * np.exp(-(((np.abs(lx) - 1.0) * 92 / 7) ** 2 + ((yy - 667) / 7) ** 2)))[..., None] # corners
    # ---- the edge of the upper lid, with its roots of lashes
    kaj = W.get('kajal', 0.0)
    rim_up = np.exp(-(lid / (1.5 + 1.6 * kaj)) ** 2) * above * (np.abs(u - ex) < 25)
    C *= (1 - rim_up * (0.62 + 0.3 * kaj))[..., None]
    # ---- moles, freckles of the older ones, marks
    sk = (good > 0.5) & (feature < 0.1) & inside & (v < 45) & (v > -95) & (u < 62)
    ys, xs = np.nonzero(sk)
    def spots(n, r0, r1, a0, a1, col):
        nonlocal C
        for i in rng.integers(0, len(ys), n):
            r_, a_ = rng.uniform(r0, r1) * MM, rng.uniform(a0, a1)
            y0, x0 = ys[i], xs[i]
            k = int(r_ * 3) + 2
            sl = np.s_[max(0, y0 - k):y0 + k + 1, max(0, x0 - k):x0 + k + 1]
            q = np.hypot((yy[sl] - y0) * rng.uniform(0.8, 1.2), xx[sl] - x0)
            C[sl] *= 1 - (smooth(r_ * 1.25, r_ * 0.6, q) * a_)[..., None] * np.array(col)
    spots(int(rng.integers(2, 6)), 0.35, 0.9, 0.35, 0.75, (0.85, 0.95, 1.0))
    spots(int(14 + 50 * age), 0.4, 1.3, 0.06, 0.18, (0.8, 1.0, 1.0))
    # ---- hair
    A = np.zeros((R, R), np.float32)
    shade = np.zeros((R, R), np.float32)
    mmx = lambda a, b: nearest(H, a, b) # a place on the face (mm) as texel
    th, count, lift, gap = W['brow']
    grey, white = W.get('grey', 0.0), np.zeros((R, R), np.float32)
    hh = Hairs(grey * 0.6, np.random.default_rng(3))
    # where the brows of the photograph are: the middle of what is dark there, as a smooth curve
    dk = np.clip(1 - L / np.maximum(blur(L, 26), 1e-3), 0, 1) * inside * smooth(8, 10.5, v) * smooth(32, 28, v)
    own = {}
    for sd in (-1, 1):
        us = np.arange(8, 60, 2.0)
        m_ = [(np.abs(x * sd - q) < 1.5) for q in us]
        wt = np.array([dk[q].sum() for q in m_]) + 1e-3
        cv = np.array([(dk[q] * v[q]).sum() / (dk[q].sum() + 1e-3) for q in m_])
        own[sd] = np.poly1d(np.polyfit(us, cv, 3, w=np.sqrt(wt)))
    both = (own[-1] + own[1]) / 2
    own = {q: (own[q] + both * 2) / 3 for q in own}
    print(id, 'brow', [round(float(both(q)), 1) for q in (10, 20, 30, 40, 50, 58)], end=' ')
    for sd in (-1, 1):
        # the curve of the brow, in millimetres: over the ridge, highest two thirds out
        b0 = own[sd]
        in_ = 1.3 if female else 0.5 # (not frowning)
        k = np.array([[gap, b0(gap + 4) - 0.6 + in_], [18, b0(18) + lift * 0.3 + in_ * 0.6], [30, b0(30) + lift * 0.8], [41, b0(41) + lift], [49, b0(48) + lift * 0.35 - 0.6], [W.get('tail', 55), min(b0(53), b0(44)) - 3.0]]) + rng.normal(0, 0.3, (6, 2))
        cx = np.array([mmx(sd * a, b) for a, b in k], np.float32)
        t = np.linspace(0, 5, 200)
        from scipy.interpolate import CubicSpline
        cs = CubicSpline(np.arange(6), cx)
        c, tg = cs(t), cs(t, 1)
        thick = np.interp(t / 5, [0, 0.12, 0.35, 0.62, 0.85, 1], [0.62, 0.95, 1.0, 0.78, 0.45, 0.12]) * th * MM / 2
        q = np.zeros((R, R), np.float32)
        for i in range(0, 200, 3): # skin under it, darker
            yy0, xx0 = int(c[i, 1]), int(c[i, 0]); r_ = thick[i] * 1.05
            sl = np.s_[max(0, yy0 - 40):yy0 + 40, max(0, xx0 - 40):xx0 + 40]
            q[sl] = np.maximum(q[sl], smooth(r_ * 1.3, r_ * 0.35, np.hypot(yy[sl] - c[i, 1], xx[sl] - c[i, 0])))
        shade = np.maximum(shade, blur(q, 2.5))
        for j in range(count):
            i = int(rng.beta(1.15, 1.25) * 199)
            o = np.clip(rng.normal(0, 0.50), -1, 1)
            s = i / 199
            a = np.arctan2(-tg[i, 1], tg[i, 0] * sd) # along the brow, outwards
            lean = np.interp(s, [0, 0.10, 0.28, 0.55, 1], [68, 52, 26, 10, -2]) + (-o) * np.interp(s, [0, 0.3, 1], [4, 20, 14]) + rng.normal(0, 7)
            a = a + np.radians(lean)
            nrm_ = np.array([-tg[i, 1], tg[i, 0]]) / np.hypot(*tg[i])
            if nrm_[1] > 0:
                nrm_ = -nrm_
            p = c[i] + nrm_ * o * thick[i]
            ln = np.interp(s, [0, 0.2, 0.6, 1], [5.0, 7.5, 6.2, 2.8]) * rng.uniform(0.75, 1.2) * (0.85 if female else 1.05) * MM
            aa = a if sd > 0 else np.pi - a
            hh.add(p[0], p[1], aa, ln, rng.uniform(0.7, 1.05) * (0.9 if female else 1.15), rng.uniform(0.6, 1.0), (-0.45 if sd > 0 else 0.45) * rng.uniform(0.3, 1.2))
    A = np.maximum(A, np.clip(np.maximum(hh.map() * 1.5, shade * (0.34 if female else 0.42)), 0, 1))
    C *= (1 - shade * (0.42 if female else 0.50))[..., None]
    if grey:
        white = np.maximum(white, hh.whites())
    # ---- beard: shadow under the skin, stubble, and hairs
    kind, amount = W.get('beard', ('', 0.0))
    if kind:
        cheekline = np.interp(u, [0, 14, 26, 40, 54, 66], [-46, -47, -58, -56, -44, -14]) + noise(18) * 2.2
        jaw = smooth(3, -9, v - cheekline) * smooth(-132, -116, v) * (1 - lip) * smooth(4, 8, lipd / MM + 3 * (np.abs(lx) > 1))
        soul = 1 - 0.65 * smooth(16, 10, np.abs(u - 15)) * smooth(-100, -94, v) * smooth(-80, -84, v) # thinner beside the chin
        chinm = np.maximum(smooth(30, 20, u) * smooth(-80, -92, v), smooth(30, 24, u) * smooth(-43, -47, v) * smooth(-63, -58, v)) # chin and upper lip grow more
        dens = jaw * soul * (0.55 + 0.45 * chinm)
        if kind == 'full': # thin where it begins on the cheek and behind the jaw, thick on chin and jaw
            runs = smooth(2, -26, v - cheekline + noise(7) * 5)
            dens = jaw * soul * np.clip(0.10 + 0.90 * runs, 0, 1) * (0.90 + 0.10 * chinm)
        C *= 1 - (blur(dens, 3) * amount * {'shade': 0.5, 'stubble': 0.85, 'young': 0.55, 'full': 1.0, 'moustache': 0.55, 'grey': 0.45}[kind])[..., None] * np.array([0.34, 0.30, 0.25])
        down = lambda a, b: np.radians(-90 + (30 * np.sign(a)) * min(1, abs(a) / 40)) # the way beards grow
        h2 = Hairs(grey, np.random.default_rng(4))
        ys2, xs2 = np.nonzero(dens > 0.08)
        nst = {'shade': 9000, 'stubble': 16000, 'young': 9000, 'full': 60000, 'moustache': 9000, 'grey': 12000}[kind]
        for i in rng.integers(0, len(ys2), nst):
            y0, x0 = ys2[i], xs2[i]
            if rng.random() > dens[y0, x0]:
                continue
            ln = {'shade': 0.45, 'stubble': 1.1, 'young': 0.8, 'full': 4.6, 'moustache': 0.5, 'grey': 1.2}[kind] * rng.uniform(0.6, 1.4) * MM
            h2.add(x0, y0, down(x[y0, x0], 0) + rng.normal(0, 0.30), ln, 1.15 if kind == 'full' else 0.62, rng.uniform(0.45, 1.0) * {'shade': 0.45, 'stubble': 0.75, 'young': 0.7, 'full': 1.0, 'moustache': 0.5, 'grey': 0.8}[kind], rng.normal(0, 0.3))
        A = np.maximum(A, h2.map())
        if grey:
            white = np.maximum(white, h2.whites())
        if kind == 'full':
            full = blur(dens, 2) ** 1.25 * amount
            C *= 1 - (full * 0.50)[..., None] * np.array([0.9, 1.0, 1.05])
            A = np.maximum(A, np.minimum(full * 1.02 * np.clip(0.92 + 0.22 * noise(1.0), 0.45, 1.1), 0.95))
        if kind in ('moustache', 'grey', 'full', 'young'):
            size = {'moustache': 1.0, 'grey': 0.95, 'full': 0.72, 'young': 0.40}[kind]
            m, sh, mw = moustache(H, rng, size, {'moustache': 3600, 'grey': 2200, 'full': 2400, 'young': 1500}[kind], 0.5 if kind == 'young' else 1.0, 0.30 if kind == 'grey' else 0.62, grey)
            A = np.maximum(A, m)
            white = np.maximum(white, mw)
            C *= (1 - sh * 0.5 * min(1, size * 1.2))[..., None]
    # short hairs in front of the ears (men): they run out downwards and towards the cheek
    if not female:
        end = {'full': -40, 'moustache': -24, 'grey': -26}.get(kind, -16)
        front = np.interp(v, [end, 0, 20, 40], [-71, -61, -54, -46])
        sb = smooth(-2, 9, front - z + noise(5) * 1.6) * smooth(-90 - 20 * smooth(0, 10, v), -82 - 20 * smooth(0, 10, v), z) * smooth(end - 8, end + 12, v + noise(6) * 2) * smooth(60, 50, v) * (u > 50) * inside
        C *= 1 - (blur(sb, 4) * 0.45)[..., None] * np.array([0.9, 1.0, 1.0])
        h3 = Hairs(grey, np.random.default_rng(5))
        ys3, xs3 = np.nonzero(sb > 0.06)
        for i in rng.integers(0, max(1, len(ys3)), 9000 if len(ys3) else 0):
            y0, x0 = ys3[i], xs3[i]
            if rng.random() > sb[y0, x0]:
                continue
            h3.add(x0, y0, np.radians(-90 + 14 * np.sign(x0 - R / 2)) + rng.normal(0, 0.18), rng.uniform(2.0, 4.2) * MM, 0.75, rng.uniform(0.5, 1.0) * (0.45 + 0.55 * sb[y0, x0]), rng.normal(0, 0.2))
        A = np.maximum(A, np.clip(np.maximum(h3.map() * 1.4, blur(sb, 2) * 0.62 * np.clip(0.8 + 0.3 * noise(1.2), 0.3, 1.2)), 0, 1))
        if grey:
            white = np.maximum(white, h3.whites())
    C = np.clip(C, 0, 1)
    # ---- relief
    hp = np.log(np.maximum(blur(C.mean(2), 0.6), 0.02)) - np.log(np.maximum(blur(C.mean(2), 5), 0.02))
    nx, ny = N0[..., 0].copy(), N0[..., 1].copy()
    # which way up these maps are: valleys are darker
    s1, s2 = np.gradient(blur(nx, 1.5), axis=1) - np.gradient(blur(ny, 1.5), axis=0), np.gradient(blur(nx, 1.5), axis=1) + np.gradient(blur(ny, 1.5), axis=0)
    probe = sk & (fine < 0.12)
    c1, c2 = (abs(np.corrcoef(hp[probe], q[probe])[0, 1]) for q in (s1, s2))
    flip = 1.0
    bad = 1 - g3[..., 0] * (1 - brow_zone * 0.8)
    nx, ny = (q * (1 - lidband) + blur(q, 6) * lidband for q in (nx, ny))
    nx, ny = (q * (1 - bad) + blur(q, 9) * bad for q in (nx, ny))
    hgt = np.clip(hp, -0.35, 0.25) * 0.9 * (1 - lip) * (1 - feature * 0.6) + lip * (-lipline * 0.16 + hp * 0.3) + A * 0.14
    hgt = hgt * (1 - lidband)
    gx, gy = np.gradient(blur(hgt, 0.7), axis=1), np.gradient(blur(hgt, 0.7), axis=0)
    nx -= gx * 2.2
    ny += gy * 2.2 * flip
    k = np.maximum(1, np.hypot(nx, ny) / 0.92)
    nx, ny = nx / k, ny / k
    # ---- roughness: oil on forehead, nose, cheekbones and chin; matte elsewhere; wet lids and lips
    oil = np.clip(blob(0, 40, 36, 15) * 0.7 + blob(0, -12, 7, 26) * 0.8 + blob(0, -34, 11, 9) * 0.95 + blob(40, -14, 16, 8) * 0.7 + blob(0, -97, 13, 9) * 0.5, 0, 1)
    rough = 0.60 - 0.17 * oil + 0.05 * (1 - oil) * np.clip(noise(6) * 0.5, -1, 1) - np.clip(hp, -0.3, 0.3) * 0.25
    rough = rough * (1 - lip) + (0.53 + 0.08 * lipline - 0.08 * np.exp(-(lx / 0.4) ** 2 - ((yy - 690) / 9) ** 2)) * lip
    rough = rough * (1 - A) + 0.62 * A
    # ---- where it takes over: the front of the head, without an edge
    e_ = np.minimum(np.minimum(xx, R - 1 - xx), np.minimum(yy, R - 1 - yy))
    over = 14 * smooth(0, 14, v) # over the ears there is hair
    take = smooth(6, 60, e_) * smooth(-86 - over, -70 - over, z) * smooth(78 + over, 71 + over, u) * smooth(-132, -112, v)
    C = C * (1 - A[..., None]) + (0.16 + 0.84 * white if grey else 0.45 + 0 * white)[..., None] * A[..., None] # (the colour of the hair does the rest)
    top = np.concatenate([srgb(C), A[..., None]], -1)
    low_ = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, rough, take], -1)
    im = (np.clip(np.concatenate([top, low_], 0), 0, 1) * 255 + 0.5).astype(np.uint8)
    out = os.path.join(OUT, f'face_{id}.webp')
    Image.fromarray(im, 'RGBA').save(out, quality=80, alpha_quality=75, method=6, exact=True)
    Image.fromarray(im, 'RGBA').save(os.path.join(HERE, '_build', 'bodies', id, 'face.png'))
    META[id] = H['fit']
    print('good skin %.2f' % good[sk].mean() if sk.any() else '', 'normals corr %.2f %.2f' % (c1, c2), os.path.getsize(out) // 1024, 'KB')


def nearest(H, a, b):
    """The texel where the front of the face has x = a, y = b (mm)."""
    if 'grid' not in H:
        m = H['ok'] & (H['pos'][..., 2] > -60)
        ys, xs = np.nonzero(m)
        from scipy.spatial import cKDTree
        H['grid'] = cKDTree(H['pos'][ys, xs][:, :2]), xs, ys
    t, xs, ys = H['grid']
    i = t.query([a, b])[1]
    return float(xs[i]), float(ys[i])


def moustache(H, rng, size, n, soft=1.0, fill=0.62, grey=0.0):
    """Hair by hair from under the nose outwards and down over the edge of the lip. Returns how much hair there is, the shade under it, and the white ones."""
    h = Hairs(grey, np.random.default_rng(6))
    S_ = [0, 0.3, 0.6, 0.85, 1.05]
    top, bot = np.array([608, 604, 614, 637, 660.0]), np.array([637, 634, 644, 658, 668.0])
    top = bot - 4 - (bot - top - 4) * size
    yy, xx = np.mgrid[0:R, 0:R].astype(np.float32)
    s = np.abs(xx - R / 2) / 96
    wob = blur(rng.standard_normal((R, R)).astype(np.float32), 4) * 28
    t, b = np.interp(s, S_, top), np.interp(s, S_, bot)
    area = smooth(-3, 7, yy - t + wob) * smooth(4, -5, yy - b + wob) * smooth(1.10, 0.98, s + wob * 0.006) * (1 - 0.35 * np.exp(-((xx - R / 2) / 4.0) ** 2))
    ys, xs = np.nonzero(area > 0.15)
    for i in rng.integers(0, len(ys), n):
        y, x_ = ys[i], xs[i]
        sd, q = (1 if x_ > R / 2 else -1), s[y, x_]
        a = np.radians(-np.interp(q, [0, 0.25, 0.6, 1], [82, 58, 34, 22]) + rng.normal(0, 9))
        h.add(x_, y - 4, a if sd > 0 else np.pi - a, rng.uniform(3.0, 5.5) * MM * (0.5 + 0.5 * size) * (1 - 0.35 * q) * (0.5 + 0.5 * soft), rng.uniform(0.75, 1.15) * (0.4 + 0.6 * soft), rng.uniform(0.6, 1.0) * soft, sd * -0.25 * rng.uniform(0, 1))
    grain = 0.6 + 0.4 * np.clip(blur(rng.standard_normal((R, R)).astype(np.float32), 0.7) * 2, -1, 1)
    return np.clip(np.maximum(h.map() * 1.5, blur(area, 2) * grain * min(1, size) * fill), 0, 1), blur(area, 3), h.whites() if grey else np.zeros((R, R), np.float32)


def lines():
    """Folds every face can show: how deep, 0..1. They come with the expression and with age (face.ts)."""
    rng = np.random.default_rng(7)
    S = 2
    def draw(strokes):
        """strokes: [points, width, depth]: soft grooves, deepest in the middle of their length."""
        out = np.zeros((R, R), np.float32)
        for pts, width, depth in strokes:
            im = Image.new('F', (R // S * 2, R // S * 2), 0)
            d = ImageDraw.Draw(im)
            t = np.linspace(0, len(pts) - 1, 90)
            p = np.array(pts, np.float32)
            from scipy.interpolate import CubicSpline
            c = CubicSpline(np.arange(len(p)), p)(t) if len(p) > 2 else np.stack([np.interp(t, [0, 1], p[:, i]) for i in (0, 1)], -1)
            c[:, 1] += np.cumsum(rng.normal(0, 0.22, 90))
            for i in range(89):
                u = i / 88
                d.line([tuple(c[i]), tuple(c[i + 1])], fill=float(np.sin(np.pi * np.clip(u, 0.02, 0.98)) ** 0.6 * rng.uniform(0.8, 1.0)), width=2)
            q = blur(np.asarray(im, np.float32), width)
            out = np.maximum(out, q / max(q.max(), 1e-3) * depth)
        return out
    M = lambda x: R - x
    fore = [[[(330 + a, y + 10), (430, y - 6 + b), (512, y + 4), (600, y - 7 + b), (700 - a, y + 9)], w_, dp] for y, a, b, w_, dp in ((236, 20, 3, 4.5, 0.9), (200, 0, -2, 5, 1.0), (163, 25, 2, 5, 0.85), (128, 55, 0, 5, 0.6))]
    frown = [[[(488, 262), (491, 296), (485, 335)], 4.5, 1.0], [[(M(487), 268), (M(491), 300), (M(486), 330)], 4.5, 0.85], [[(478, 378), (512, 372), (546, 378)], 4.5, 0.7]]
    for q in (lambda x: x, M):
        frown += [[[(q(478), 392), (q(466), 418), (q(462), 440)], 4, 0.45], [[(q(486), 410), (q(474), 436)], 4, 0.35]]
    smile = []
    for q in (lambda x: x, M):
        for a, l, dp in ((-26, 62, 0.55), (-8, 80, 0.8), (10, 84, 0.8), (28, 70, 0.6)):
            a = np.radians(a)
            smile.append([[(q(286), 408 + 14 * np.sin(a)), (q(286 - l * 0.5 * np.cos(a)), 408 + 14 * np.sin(a) + l * 0.5 * np.sin(a) + 2), (q(286 - l * np.cos(a)), 408 + 14 * np.sin(a) + l * np.sin(a) * 1.1)], 3.2, dp])
        smile += [[[(q(446), 556), (q(424), 590), (q(398), 636), (q(392), 690)], 8.5, 1.0], [[(q(432), 446), (q(396), 470), (q(346), 468), (q(304), 442)], 5, 0.55]]
    old = []
    for q in (lambda x: x, M):
        old += [[[(q(414), 690), (q(404), 726), (q(408), 770)], 7, 0.8], [[(q(430), 462), (q(392), 492), (q(340), 488), (q(300), 452)], 7, 0.75], [[(q(372), 600), (q(352), 650), (q(360), 712)], 9, 0.4]]
    for y in (812, 850, 905):
        old.append([[(330, y - 12), (512, y + 6), (694, y - 12)], 7, 0.5])
    im = (np.clip(np.stack([draw(q) for q in (fore, frown, smile, old)], -1), 0, 1) * 255 + 0.5).astype(np.uint8)
    f = os.path.join(OUT, 'face_lines.webp')
    Image.merge('RGBA', [Image.fromarray(im[..., i]).resize((512, 512), Image.BOX) for i in range(4)]).save(f, quality=86, alpha_quality=86, method=6, exact=True)
    print('lines', os.path.getsize(f) // 1024, 'KB')


if __name__ == '__main__':
    if not sys.argv[1:] or 'lines' in sys.argv:
        lines()
    for q in [a for a in sys.argv[1:] if a != 'lines'] or ([] if 'lines' in sys.argv else list(WHO)):
        make(q)
    # where each map lies in its body's atlas
    f = os.path.join(HERE, 'facemap.json')
    old = json.load(open(f)) if os.path.exists(f) else {}
    json.dump({**old, **{k: [round(q, 5) for q in v] for k, v in META.items()}}, open(f, 'w'), indent=1)
