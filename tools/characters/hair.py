"""A short haircut grown over a head: a solid cap that follows the skull and a strand-cut shell above it.

Replaces the avatars' loose hair cards. The strands are painted here (colour ratio, normals, roughness, alpha) into a
tile of the body's atlas; hair is cut out only in the outer shell and at the hairline.
"""
import numpy as np
from scipy import ndimage as ndi

import rig

# tile in atlas pixels at 1024: solid cap | cut-out shell
X0, Y0, W, H = 0, 98, 96, 176
RECT = (0, Y0, 2 * W, H)
NA, NV, PER = 32, 9, 4  # azimuth steps, rows from the parting to the hairline, steps per (mirrored) tile

# pole: where the strands part, (degrees from the nose, + = the head's left; metres above the hairline); thickness in metres on
# top, in front, at the sides and the back; ends: how far above the painted hairline the cap stops (the rest is clipped short)
STYLES = {
    'side': dict(pole=(33, 0.036), top=0.020, front=0.021, side=0.004, back=0.004, wave=0.005, ends=(0.007, 0.024, 0.040), groove=0.65),
    'crop': dict(pole=(170, 0.140), top=0.012, front=0.012, side=0.005, back=0.006, wave=0.004, ends=(0.010, 0.020, 0.034), groove=0.3),
    'thick': dict(pole=(-22, 0.052), top=0.025, front=0.025, side=0.009, back=0.010, wave=0.010, ends=(0.006, 0.013, 0.020), groove=0.45),
}


def _noise1(n, period, rng):
    k = max(2, int(round(n / period)))
    g = rng.random(k + 1)
    g[-1] = g[0]
    return np.interp(np.arange(n) / n * k, np.arange(k + 1), g)


def tile(size):
    ss = 4 * 1024 // size
    k = size * ss / 1024  # samples per atlas pixel
    h, w = int(H * k), int(W * k)
    out = []
    for shell in (0, 1):
        rng = np.random.default_rng(11 + shell)
        v = np.arange(h)[:, None] / h
        u = np.arange(w)[None] * np.ones((h, 1))
        # strands wander a little on their way down and lean together into locks
        lock = _noise1(w, 15 * k, rng)
        drift = (np.sin(v * 5.0 + 6 * lock[None]) * 2.2 + np.sin(v * 13 + 9 * lock[None]) * 0.7) * k
        at = lambda a: a[np.clip(u + drift, 0, w - 1).astype(int)]
        fine, mid, big = at(_noise1(w, 1.7 * k, rng)), at(_noise1(w, 4.5 * k, rng)), at(_noise1(w, 13 * k, rng))
        z = 0.40 * fine + 0.35 * mid + 0.25 * big
        z = np.clip((z - 0.5) * 1.7 + 0.5, 0, 1)
        shade = 0.55 + 0.75 * z
        shade *= 1 - 0.35 * np.clip((v - 0.8) / 0.2, 0, 1)
        tips = at(_noise1(w, 2.4 * k, rng)) * 0.6 + mid * 0.4
        if shell:
            cut = 0.40 + 0.34 * np.clip((v - 0.65) / 0.35, 0, 1)
            alpha = np.clip((0.5 * mid + 0.3 * big + 0.2 * fine - cut) * 14 + 0.5, 0, 1)
            shade *= 1.12
        else:
            alpha = np.clip((0.90 + 0.11 * tips - v) * 30 + 0.5, 0, 1)
        gx = np.gradient(ndi.gaussian_filter(z, (0, 0.5 * k)), axis=1) * k
        n = np.stack([-gx * 1.1, np.zeros_like(gx)], -1)
        n /= np.sqrt(1 + (n ** 2).sum(-1, keepdims=True))
        out.append(np.concatenate([(shade * 0.5)[..., None], n * 0.5 + 0.5, (0.74 - 0.20 * z)[..., None], alpha[..., None]], -1))
    a = np.concatenate(out, 1)
    a = a.reshape(int(H * size / 1024), ss, int(2 * W * size / 1024), ss, -1).mean((1, 3))
    return dict(shade=np.clip(a[..., :1], 0, 1), nrm=np.clip(a[..., 1:3], 0, 1), rough=a[..., 3:4], alpha=a[..., 4:5])


def slot(size):
    k = size / 1024
    return slice(int(Y0 * k), int((Y0 + H) * k)), slice(0, int(2 * W * k))


class Head:
    def __init__(self, geo, tris):
        P = geo['pos']
        self.a, self.b, self.c = P[tris[:, 0]], P[tris[:, 1]], P[tris[:, 2]]
        self.n = np.cross(self.b - self.a, self.c - self.a)
        self.a2 = (self.n ** 2).sum(1)

    def hit(self, o, d):
        den = self.n @ d
        ok = np.abs(den) > 1e-12
        t = np.where(ok, ((self.a - o) * self.n).sum(1) / np.where(ok, den, 1), -1)
        p = o + t[:, None] * d
        q = ok & (t > 0.03)
        for u, v in ((self.a, self.b), (self.b, self.c), (self.c, self.a)):
            q &= (np.cross(v - u, p - u) * self.n).sum(1) >= -1e-3 * self.a2
        return t[q].max() if q.any() else None


def add(geo, J, zm, style, line_az, line_h, headtris, eye_y):
    """J: raw joints; zm: middle of the head front to back; line_*: the hairline painted on the scalp (metres above the eyes)."""
    st = STYLES[style]
    S = Head(geo, headtris)
    o = np.array([0.0, eye_y + 0.035, zm])
    rng = np.random.default_rng(3)
    ends = np.interp(line_az, [0, 40, 80, 120, 180], [st['ends'][0], st['ends'][0] + 0.004, st['ends'][1], st['ends'][2], st['ends'][2]])

    def azimuth(p):
        return np.degrees(np.arctan2(abs(p[0]), p[2] - zm))

    def above(p):
        return p[1] - eye_y - np.interp(azimuth(p), line_az, np.asarray(line_h) + ends)

    # the parting: on the surface, given by its azimuth and height
    a = np.radians(st['pole'][0])
    h = np.interp(abs(st['pole'][0]), line_az, line_h) + st['pole'][1]
    best = None
    for e in np.radians(np.arange(5, 90, 1.0)):
        d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
        r = S.hit(o, d)
        if r and (best is None or abs((o + d * r)[1] - eye_y - h) < best[0]):
            best = (abs((o + d * r)[1] - eye_y - h), d)
    pole = best[1]
    e1 = np.cross([0, 1, 0], pole)
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(pole, e1)
    az = np.arange(NA + 1) / NA * 2 * np.pi
    # march from the parting down to the hairline
    th = np.radians(np.arange(0, 172, 3.0))
    R = np.full((len(th), NA + 1), np.nan)
    last = np.zeros(NA + 1)
    for i, q in enumerate(az):
        e = np.cos(q) * e1 + np.sin(q) * e2
        for j, t in enumerate(th):
            d = np.cos(t) * pole + np.sin(t) * e
            r = S.hit(o, d)
            if r:
                R[j, i] = r
                if j and above(o + d * r) < 0:
                    p0 = o + (np.cos(th[j - 1]) * pole + np.sin(th[j - 1]) * e) * R[j - 1, i]
                    f0, f1 = above(p0), above(o + d * r)
                    last[i] = th[j - 1] + (t - th[j - 1]) * np.clip(f0 / max(f0 - f1, 1e-6), 0, 1)
                    break
        last[i] = last[i] or th[-1]
    last = ndi.gaussian_filter1d(np.r_[last[-5:-1], last, last[1:5]], 0.6)[4:-4]
    bad = np.isnan(R)
    ix = ndi.distance_transform_edt(bad, return_distances=False, return_indices=True)
    R = R[ix[0], ix[1]]
    R[0] = R[0].mean()
    # the skull is smooth: ears and sculpted locks must not print through
    wrap = lambda f, m: np.c_[m[:, -7:-1], m, m[:, 1:7]] if f is None else f(np.c_[m[:, -7:-1], m, m[:, 1:7]])[:, 6:-6]
    R = np.minimum(R, wrap(lambda m: ndi.median_filter(m, (5, 5), mode='nearest'), R) + 0.003)
    R = wrap(lambda m: ndi.gaussian_filter(m, (1.5, 0.8), mode='nearest'), R)
    wav = wrap(lambda m: ndi.gaussian_filter(m, (1.2, 0.8), mode='nearest'), rng.standard_normal((NV, NA + 1)))
    wav[:, -1] = wav[:, 0]
    wav /= np.abs(wav).max()
    D, L = np.zeros((NV, NA + 1, 3)), np.zeros((NV, NA + 1))
    G = np.zeros((NV, NA + 1))
    for i, q in enumerate(az):
        e = np.cos(q) * e1 + np.sin(q) * e2
        for j in range(NV):
            t = (j / (NV - 1)) ** 0.9 * last[i]
            D[j, i] = np.cos(t) * pole + np.sin(t) * e
            G[j, i] = np.interp(t, th, R[:, i])
            L[j, i] = (last[i] - t) * 0.1  # metres to the ends of the strand
    parts = []
    for shell in (0, 1):
        V = np.zeros((NV, NA + 1, 3))
        for j in range(NV):
            for i in range(NA + 1):
                d = D[j, i]
                up = np.clip(d[1], 0, 1)
                f = d[2] / (np.hypot(d[0], d[2]) + 1e-6)
                fr, bk = np.clip(f, 0, 1) ** 1.5, np.clip(-f, 0, 1) ** 1.5
                low = st['side'] * (1 - fr - bk) + st['front'] * fr + st['back'] * bk
                t = low * (1 - up ** 2) + (st['top'] * (1 - fr * 0.8) + st['front'] * fr * 0.8) * up ** 2
                # full at once above the brow, tapered into the clipped sides
                e = np.clip(L[j, i] / (0.034 * (1 - fr) + 0.012 * fr), 0, 1)
                e = np.sqrt(e * (2 - e))
                away = (last[i] * 0.1 - L[j, i])
                t *= e * (1 - st['groove'] * np.exp(-(away / 0.012) ** 2))
                t = max(t + wav[j, i] * st['wave'] * e, 0) * (1.0 if shell else 0.74) + 0.0012
                V[j, i] = o + d * (G[j, i] + t)
        V[0] = V[0].mean(0)
        uu = np.arange(NA + 1) % (2 * PER)
        uu = np.where(uu > PER, 2 * PER - uu, uu) / PER
        U = np.zeros((NV, NA + 1, 2))
        for j in range(NV):
            U[j, :, 0] = (X0 + shell * W + 1.5 + uu * (W - 3)) / 1024
            U[j, :, 1] = (Y0 + 1.5 + np.clip(1 - L[j] / 0.20, 0, 1) * (H - 3)) / 1024  # ends of the strands at the bottom
        T = []
        q = lambda j, i: j * (NA + 1) + i
        for j in range(NV - 1):
            for i in range(NA):
                a_, b_, c_, d_ = q(j, i), q(j, i + 1), q(j + 1, i), q(j + 1, i + 1)
                if j:
                    T.append((a_, c_, b_))
                T.append((b_, c_, d_))
        T = np.array(T)
        V, U = V.reshape(-1, 3), U.reshape(-1, 2)
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
        if (fn * (V[T].mean(1) - o)).sum() < 0:
            T, fn = T[:, ::-1], -fn
        N = np.zeros_like(V)
        for c in range(3):
            np.add.at(N, T[:, c], fn)
        N = N.reshape(NV, NA + 1, 3)
        N[:, 0] = N[:, -1] = N[:, 0] + N[:, -1]
        N[0] = N[0].sum(0)
        N = N.reshape(-1, 3)
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        parts.append((V, N, U, T))
    for V, N, U, T in parts:
        n0, n = len(geo['pos']), len(V)
        jt, wt = np.zeros((n, 4), geo['joints'].dtype), np.zeros((n, 4), np.float32)
        jt[:, 0], wt[:, 0] = rig.IDX['Head'], 1
        g = np.zeros((n, geo['grp'].shape[1]))
        g[:, -1] = 0
        for k, v in (('pos', V), ('nrm', N), ('uv', U), ('joints', jt), ('weights', wt), ('reg', np.full(n, 3, np.uint8)), ('grp', g), ('src', V), ('tris', T + n0)):
            geo[k] = np.r_[geo[k], v]
    return geo
