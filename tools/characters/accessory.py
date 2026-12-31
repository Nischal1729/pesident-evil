"""Backpack and ID lanyard, fitted to a finished body and drawn as part of its mesh (the game folds them away).

Their texels live in a tile reserved in the corner of the body's atlas; `tile` paints it, `add` appends the geometry.
Regions: 8 backpack, 9 lanyard ribbon, 10 ID card.
"""
import numpy as np
from scipy import ndimage as ndi

import rig

# tile in atlas pixels at 1024
TW, TH = 160, 96
PACK = (0, 0, 96, 96)
STRAP = (98, 0, 12, 96)
RIBBON = (113, 0, 7, 96)
CARD = (122, 0, 36, 56)
BACK = (122, 58, 36, 36)


def tile(size, exam=False):
    """dict(color (linear, 'ratio' space for the tinted parts), nrm (xy, 0..1), rough, tint, gore) at size/1024 scale."""
    ss = 4 * 1024 // size if size <= 1024 else 2
    k = size * ss / 1024
    H, W = int(TH * k), int(TW * k)
    y, x = np.mgrid[0:H, 0:W] / k
    rng = np.random.default_rng(4)
    noise = ndi.gaussian_filter(rng.random((H, W)), 3 * k) - 0.5
    noise = noise / (np.abs(noise).max() + 1e-6)
    weave = np.sin(x * np.pi * 0.9) * np.sin(y * np.pi * 0.9)
    h = np.zeros((H, W))
    col = np.ones((H, W)) * 0.5
    tint = np.zeros((H, W))
    rough = np.full((H, W), 0.82)
    fixed = np.zeros((H, W, 3))
    # ---- backpack panel: seams, zips, a pocket, webbing
    a = x < 97
    tint[a] = 1
    col[a] = (0.5 * (1 + 0.10 * weave + 0.22 * noise))[a]
    h += a * weave * 0.25
    line = lambda d, w: np.clip(1 - np.abs(d) / w, 0, 1)
    rect = lambda x0, y0, x1, y1: np.maximum(np.maximum(x0 - x, x - x1), np.maximum(y0 - y, y - y1))
    for r, zipped in (((10, 48, 86, 90), True), ((4, 4, 92, 93), False), ((14, 10, 82, 40), True)):
        d = rect(*r) + 4 * np.maximum(0, (np.abs(x - 48) - 30) / 20) ** 2
        s = line(d, 1.3) * a
        h += s * (1.2 if zipped else -1.0)
        col *= 1 - 0.62 * s * (1 if zipped else 0.6)
        if zipped:
            t = line(d, 0.7) * a * (np.sin((x + y) * 4.2) > 0)
            fixed += t[..., None] * np.array([0.10, 0.10, 0.10])
        col *= 1 - 0.25 * np.clip(1 - np.abs(d - 2) / 3, 0, 1) * a
    if exam:  # an answer sheet in place of the pack: ruled lines, a boxed head, a hurried hand, red ink and a thumb of blood
        tint[a], h[a], rough[a] = 0, 0, 0.88
        fixed[a] = (0.56 * (1 + 0.10 * noise) * (1 - 0.10 * line(rect(0, 0, 96, 96), 6)))[a][:, None] * np.array([1.0, 0.97, 0.86])
        ink = np.zeros((H, W))
        for yy in np.arange(24, 92, 4.6):
            ink = np.maximum(ink, 0.30 * line(y - yy, 0.45) * (x > 6) * (x < 90))
        ink = np.maximum(ink, 0.8 * line(rect(8, 6, 88, 18), 0.6))
        ink = np.maximum(ink, 0.7 * line(x - 60, 0.5) * (y > 6) * (y < 18))
        for i, yy in enumerate(np.arange(22.6, 70, 4.6)):  # writing
            end = 88 - 40 * rng.random() * (i % 3 == 2)
            wr = np.sin(x * 2.9 + 3 * np.sin(x * 0.7 + i)) * (0.8 + 0.5 * np.sin(x * 1.3 + i * 2))
            gap = np.sin(x * 0.55 + i * 1.7) > -0.75
            ink = np.maximum(ink, 0.85 * line(y - yy - wr * 0.9, 0.62) * gap * (x > 11) * (x < end))
        m = (ink * a)[..., None]
        fixed = fixed * (1 - m) + np.array([0.02, 0.03, 0.10]) * m
        red = np.maximum(line(np.hypot((x - 76) / 1.25, y - 12) - 5.2, 0.8), line(y - 60 - (x - 30) * 0.25, 0.9) * (x > 26) * (x < 74))
        m = (red * a)[..., None]
        fixed = fixed * (1 - m) + np.array([0.50, 0.012, 0.012]) * m
        bl = np.clip((ndi.gaussian_filter(rng.random((H, W)), 5 * k) - 0.5) * 60 - np.hypot(x - 18, y - 84) / 26 + 0.6, 0, 1) * a
        fixed = fixed * (1 - bl[..., None] * 0.9) + np.array([0.10, 0.010, 0.006]) * bl[..., None] * 0.9
    lbl = (rect(38, 58, 58, 66) < 0) & a & (not exam)
    tint[lbl] = 0
    fixed[lbl] = [0.012, 0.012, 0.014]
    if not exam:
        fixed[(rect(41, 61, 55, 63) < 0)] = [0.35, 0.33, 0.30]
    # ---- webbing and ribbon
    for (x0, y0, w, hh), tn in ((STRAP, 1), (RIBBON, 1)):
        q = (x >= x0 - 1.5) & (x < x0 + w + 1.5)
        rib = np.sin(y * np.pi * 1.5)
        edge = np.clip(1 - np.minimum(np.abs(x - x0), np.abs(x - x0 - w)) / 1.4, 0, 1)
        tint[q] = tn
        col[q] = (0.42 * (1 + 0.14 * rib) * (1 - 0.35 * edge))[q]
        h[q] = (rib * 0.5 - edge)[q]
        rough[q] = 0.75
    # ---- the card: white plastic, a colour band, a photo, lines of text
    cx, cy, cw, ch = CARD
    q = (x >= cx - 2) & (x < TW)
    tint[q] = 0
    fixed[q] = [0.62, 0.62, 0.60]
    band = q & (y < cy + 11)
    fixed[band] = [0.015, 0.05, 0.22]
    fixed[q & (rect(cx + 5, 4, cx + 31, 7) < 0)] = [0.6, 0.6, 0.6]
    ph = q & (rect(cx + 9, 15, cx + 27, 36) < 0)
    fixed[ph] = [0.30, 0.42, 0.55]
    fixed[ph & (np.hypot(x - cx - 18, (y - 23) * 0.85) < 4.6)] = [0.24, 0.11, 0.06]
    fixed[ph & (np.hypot(x - cx - 18, (y - 38)) < 8.5)] = [0.55, 0.50, 0.45]
    for yy, ww in ((40, 24), (44, 18), (48, 21)):
        fixed[q & (rect(cx + 18 - ww / 2, yy, cx + 18 + ww / 2, yy + 1.6) < 0)] = [0.04, 0.04, 0.05]
    fixed[q & (y > 57)] = [0.45, 0.45, 0.43]
    rough[q] = 0.28
    t3 = tint[..., None] > 0.5
    out = np.where(t3, np.clip(col, 0, 1)[..., None], 0) + fixed
    gy, gx = np.gradient(h, 1 / k)
    n = np.stack([-gx * 0.35, gy * 0.35], -1)
    down = lambda v: v.reshape(H // ss, ss, W // ss, ss, -1).mean((1, 3))
    return dict(color=np.clip(down(out), 0, 1), nrm=np.clip(down(n) * 0.5 + 0.5, 0, 1), rough=down(rough), tint=down(tint),
                gore=np.clip(down(0.22 + 0.3 * np.clip(noise, 0, 1) * (tint > 0.5)), 0, 1))


def uv(r, u, v):
    x, y, w, h = r
    return np.stack([(x + 0.7 + np.clip(u, 0, 1) * (w - 1.4)) / 1024, (y + 0.7 + np.clip(v, 0, 1) * (h - 1.4)) / 1024], -1)


class Surface:
    """Outermost hit of a ray from inside the body with its torso."""

    def __init__(self, geo, parts, card):
        P, T = geo['pos'], geo['tris']
        g = geo['grp']
        ok = np.isin(geo['reg'], [0, 1, 3, 6]) & ~card & (g[:, parts.index('torso')] + 0.6 * g[:, parts.index('arm')] + g[:, parts.index('upleg')] > 0.45)
        t = T[ok[T].all(1)]
        self.a, self.b, self.c = P[t[:, 0]], P[t[:, 1]], P[t[:, 2]]
        self.n = np.cross(self.b - self.a, self.c - self.a)
        self.a2 = (self.n ** 2).sum(1)

    def hit(self, o, d):
        o, d = np.asarray(o, float), np.asarray(d, float)
        d = d / np.linalg.norm(d)
        den = self.n @ d
        ok = den > 1e-9
        t = np.where(ok, ((self.a - o) * self.n).sum(1) / np.where(ok, den, 1), -1)
        p = o + t[:, None] * d
        q = ok & (t > 0)
        for u, v in ((self.a, self.b), (self.b, self.c), (self.c, self.a)):
            q &= (np.cross(v - u, p - u) * self.n).sum(1) >= -1e-3 * self.a2
        if not q.any():
            return None, None
        i = np.argmax(np.where(q, t, -1))
        return p[i], self.n[i] / np.linalg.norm(self.n[i])


def sweep(pts, nrm, w, th, rect, reg, vscale):
    """Flat band along a path: pts (n,3), outward normals, half width w, thickness th."""
    pts, nrm = np.asarray(pts), np.asarray(nrm)
    tan = np.gradient(pts, axis=0)
    tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    side = np.cross(tan, nrm)
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    up = np.cross(side, tan)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))] / 0.9  # metres -> share of the strip
    V, N, U, T = [], [], [], []
    prof = [(-w, 0, -0.9, 0.2, 0.0), (-w * 0.92, th, -0.35, 0.9, 0.06), (w * 0.92, th, 0.35, 0.9, 0.94), (w, 0, 0.9, 0.2, 1.0)]
    for i in range(len(pts)):
        for s, h, ns, nu, uu in prof:
            V.append(pts[i] + side[i] * s + up[i] * h)
            N.append(side[i] * ns + up[i] * nu)
            U.append((uu, L[i] * vscale))
    for i in range(len(pts) - 1):
        for k in range(3):
            a, b, c, d = i * 4 + k, i * 4 + k + 1, i * 4 + 4 + k, i * 4 + 5 + k
            T += [(a, b, c), (b, d, c)]
    U, N, T, V = np.array(U), np.array(N), np.array(T), np.array(V)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (fn * N[T[:, 0]]).sum() < 0:
        T = T[:, ::-1]
    return dict(V=V, N=N / np.linalg.norm(N, axis=1, keepdims=True), uv=uv(rect, U[:, 0], U[:, 1]), T=T, reg=reg)


def backpack(S, J):
    sh = (J[rig.IDX['LeftArm']] + J[rig.IDX['RightArm']]) / 2
    top, bot = sh[1] + 0.005, sh[1] - 0.43
    zs = []
    for yy in np.linspace(bot + 0.05, top - 0.05, 7):
        for xx in (-0.09, 0, 0.09):
            p, _ = S.hit([xx, yy, sh[2]], [0, 0, -1])
            if p is not None:
                zs.append((yy, p[2]))
    zs = np.array(zs)
    A = np.polyfit(zs[:, 0], zs[:, 1], 1)
    gap = min((z - np.polyval(A, y)) for y, z in zs)  # behind the furthest-back point
    face = lambda yy: np.polyval(A, yy) + gap * 0.7
    ny, na = 13, 18
    V, U = [], []
    for i in range(ny):
        t = i / (ny - 1)
        y = bot + (top - bot) * t
        r = max((1 - abs(2 * t - 1) ** 5) ** (1 / 2.2) if 0 < t < 1 else 0.0, 0.35)
        w = 0.145 * (0.80 + 0.20 * r) * (1 - 0.10 * t)
        d = (0.165 - 0.055 * t) * r
        for k in range(na):
            a = 2 * np.pi * k / na
            c, s = np.cos(a), np.sin(a)
            x = w * np.sign(c) * abs(c) ** 0.52
            z = 0.5 * d * (np.sign(s) * abs(s) ** 0.52)
            # the outer pocket bulges, the load sags
            out = max(0, s)
            pk = np.clip((0.56 - t) / 0.08, 0, 1) * np.clip((t - 0.05) / 0.08, 0, 1) * np.clip((0.115 - abs(x)) / 0.02, 0, 1)
            zz = face(y) - 0.5 * d - z - out * 0.032 * pk - 0.012 * out * np.sin(np.pi * t)
            V.append([x + 0.004 * np.sin(9 * t + a * 2), y - 0.012 * out * np.sin(np.pi * t), zz])
            U.append([0.5 + 0.5 * x / 0.15 if s > 0.25 else 0.5 + 0.47 * np.sign(c) * (1 - 0.25 * max(0, 0.25 - s)), 1 - t])
    T = []
    for i in range(ny - 1):
        for k in range(na):
            a, b, c, d = i * na + k, i * na + (k + 1) % na, (i + 1) * na + k, (i + 1) * na + (k + 1) % na
            T += [(a, b, c), (b, d, c)]
    b0, t0 = len(V), len(V) + 1
    V += [[0, bot - 0.004, np.mean([v[2] for v in V[:na]])], [0, top + 0.006, np.mean([v[2] for v in V[-na:]])]]
    U += [[0.5, 0.98], [0.5, 0.02]]
    for k in range(na):
        T += [(b0, (k + 1) % na, k), (t0, (ny - 1) * na + k, (ny - 1) * na + (k + 1) % na)]
    V, T, U = np.array(V), np.array(T), np.array(U)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if ((V[T].mean(1) - V.mean(0)) * fn).sum() < 0:
        T, fn = T[:, ::-1], -fn
    N = np.zeros_like(V)
    for c in range(3):
        np.add.at(N, T[:, c], fn)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    out = [dict(V=V, N=N, uv=uv(PACK, U[:, 0], U[:, 1]), T=T, reg=8, rigid=True)]
    # ---- straps: over the shoulder in a plane, then round the ribs back to the bottom corners
    for s in (-1, 1):
        x0 = 0.085 * s
        c = np.array([x0, sh[1] - 0.09, sh[2]])
        P = [np.array([x0 * 0.9, top - 0.03, face(top - 0.03) - 0.01])]
        Q = [np.array([0, 0.9, -0.4])]
        for a in (125, 105, 88, 70, 52, 34, 16, 0):
            r = np.radians(a)
            p, n = S.hit([x0 * (1 + 0.22 * (125 - a) / 125), c[1], c[2]], [0, np.sin(r), np.cos(r)])
            if p is not None and p[1] < top + 0.09:
                P.append(p + n * 0.006)
                Q.append(n)
        y1 = P[-1][1]
        for t, a in ((0.2, 38), (0.42, 62), (0.64, 90), (0.84, 118), (0.97, 140)):
            r = np.radians(a)
            p, n = S.hit([0.03 * s, y1 - (y1 - (bot + 0.07)) * t, sh[2]], [s * np.sin(r), 0, np.cos(r)])
            if p is not None:
                P.append(p + n * 0.006)
                Q.append(n)
        P.append(np.array([0.125 * s, bot + 0.05, face(bot + 0.05) - 0.03]))
        Q.append(np.array([s * 0.9, 0, 0.3]))
        # a little smoothing, so that the strap lies taut over folds
        P, Q = np.array(P), np.array(Q, float)
        for _ in range(2):
            P[1:-1] = 0.5 * P[1:-1] + 0.25 * (P[2:] + P[:-2]) + 0.0025 * Q[1:-1]
            Q[1:-1] = 0.5 * Q[1:-1] + 0.25 * (Q[2:] + Q[:-2])
        Q /= np.linalg.norm(Q, axis=1, keepdims=True)
        out.append(sweep(P, Q, 0.023, 0.007, STRAP, 8, 1.0))
    return out


def lanyard(S, J):
    nk = J[rig.IDX['Neck']]
    y0 = nk[1] + 0.03
    out, end = [], None
    for s in (-1, 1):
        P, Q = [], []
        for a, dy in ((180, 0.0), (150, 0.0), (120, -0.005), (92, -0.018), (66, -0.045), (46, -0.085), (30, -0.13), (18, -0.18), (9, -0.225), (2, -0.265)):
            r = np.radians(a)
            p, n = S.hit([0.0, y0 + dy, nk[2] + 0.01], [s * np.sin(r), 0, np.cos(r)])
            if p is None:
                continue
            # round the neck the ribbon hugs it, under hoods and collars that stand away
            c = np.array([0.0, 0.0, nk[2] + 0.01])
            q = (p - c) * [1, 0, 1]
            far = np.linalg.norm(q)
            lim = np.interp(a, [0, 40, 70, 95, 180], [1, 1, 0.115, 0.085, 0.085])
            if far > lim * 1.3:
                p = p - q * (1 - lim / far)
            P.append(p + n * 0.004)
            Q.append(n)
        P, Q = np.array(P), np.array(Q)
        P[1:-1] = 0.5 * P[1:-1] + 0.25 * (P[2:] + P[:-2]) + 0.0015 * Q[1:-1]
        Q /= np.linalg.norm(Q, axis=1, keepdims=True)
        out.append(sweep(P, Q, 0.0065, 0.002, RIBBON, 9, 1.0))
        end = P[-1] if end is None else (end + P[-1]) / 2
    # the card hangs from the end and lies against the shirt
    w, h = 0.029, 0.088
    lo, _ = S.hit([0, end[1] - h, nk[2]], [0, 0, 1])
    zt, zb = end[2] + 0.004, max(end[2] - 0.012, (lo[2] if lo is not None else end[2]) + 0.006)
    yt = end[1] - 0.012
    yb = yt - h
    n = np.array([0, zt - zb, h]) * [1, -1, 1]
    n = n / np.linalg.norm(n)
    V = np.array([[-w, yt, zt], [w, yt, zt], [-w, yb, zb], [w, yb, zb]])  # seen from the front, -x is on the left
    U = (np.array([0, 1, 0, 1]), np.array([0, 0, 1, 1]))
    T = np.array([[0, 2, 1], [1, 2, 3]])
    out.append(dict(V=V, N=np.tile(n, (4, 1)), uv=uv(CARD, *U), T=T, reg=10))
    out.append(dict(V=V - n * 0.003, N=np.tile(-n, (4, 1)), uv=uv(BACK, *U), T=T[:, ::-1], reg=10))
    return out


def add(geo, J, parts, what, card):
    S = Surface(geo, parts, card)
    pcs = (backpack(S, J) if 'backpack' in what else []) + (lanyard(S, J) if 'lanyard' in what else [])
    P = geo['pos']
    body = np.isin(geo['reg'], [0, 1, 3, 6]) & (geo['grp'][:, parts.index('head')] < 0.3) & (geo['grp'][:, parts.index('arm')] < 0.5)
    bi = np.nonzero(body)[0]
    for q in pcs:
        n0, n = len(geo['pos']), len(q['V'])
        if q.get('rigid'):
            jt, wt = np.zeros((n, 4), np.uint8), np.zeros((n, 4), np.float32)
            t = np.clip((q['V'][:, 1] - J[rig.IDX['Spine1']][1]) / 0.25, 0, 1)
            jt[:, 0], jt[:, 1] = rig.IDX['Spine2'], rig.IDX['Spine1']
            wt[:, 0], wt[:, 1] = 0.55 + 0.45 * t, 0.45 - 0.45 * t
        else:
            near = bi[np.argmin(((q['V'][:, None] - P[bi][None]) ** 2).sum(-1), 1)]
            jt, wt = geo['joints'][near], geo['weights'][near]
            if q['reg'] == 10:
                jt, wt = np.tile(jt[:1], (n, 1)), np.tile(wt[:1], (n, 1))
        for k, v in (('pos', q['V']), ('nrm', q['N']), ('uv', q['uv']), ('joints', jt.astype(geo['joints'].dtype)), ('weights', wt.astype(np.float32)),
                     ('reg', np.full(n, q['reg'], np.uint8)), ('grp', np.zeros((n, geo['grp'].shape[1]))), ('src', q['V']), ('tris', q['T'] + n0)):
            geo[k] = np.r_[geo[k], v]
    return geo
