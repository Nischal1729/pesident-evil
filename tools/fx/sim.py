"""
Pesident Evil -- volumetric flipbooks for fire, explosions and smoke, simulated and lit here (numpy + scipy, no downloads).

    python3 tools/fx/sim.py explosion|fire|smoke|preview          # -> media/fx_work/<name>.npy (frames, h, w, 4)
    python3 tools/fx/atlas.py                                     # packs them with the blood bursts -> public/textures/fx/

A small incompressible gas solver on a regular grid: semi-Lagrangian advection with MacCormack correction, buoyancy,
vorticity confinement, an FFT pressure solve (which also takes a divergence source, for blasts). Every frame is rendered
along Z: light reaching a cell from the right, the left and above is one cumulative sum per direction, so each texel stores
how it looks lit from each side and the game can light the sprite with the real sun, moon and fires.
Channels: smoke = lit from right, lit from top, lit from left, alpha. fire / explosion = heat, lit from top, lit from the sides, alpha.
"""
import os, sys, time
import numpy as np
from scipy import fft as sfft
from scipy.ndimage import map_coordinates, gaussian_filter, zoom

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', 'fx_work')
os.makedirs(OUT, exist_ok=True)
f32 = np.float32
WORK = 6


def noise3(shape, scale, rng, octaves=4, gain=0.55):
    """Tileable-ish value noise in 0..1; `scale` = feature size in cells."""
    out = np.zeros(shape, f32)
    amp = 1.0
    for o in range(octaves):
        s = max(2.0, scale / 2 ** o)
        n = [int(np.ceil(k / s)) + 3 for k in shape]
        g = rng.random(n).astype(f32)
        z = zoom(g, [k / (m - 3) * 1.0 if False else (k + 2 * s) / m for k, m in zip(shape, n)], order=2)[:shape[0], :shape[1], :shape[2]]
        if z.shape != tuple(shape):
            z = np.pad(z, [(0, a - b) for a, b in zip(shape, z.shape)], mode='edge')
        out += amp * z
        amp *= gain
    out -= out.min()
    return out / out.max()


class Gas:
    """Velocities in cells per second, arrays indexed [x, y, z] with y up."""

    def __init__(self, nx, ny, nz):
        self.s = (nx, ny, nz)
        self.u = [np.zeros(self.s, f32) for _ in range(3)]
        self.f = {}
        self.I = np.stack(np.meshgrid(*[np.arange(n, dtype=f32) for n in self.s], indexing='ij'))
        kx = sfft.fftfreq(nx) * 2 * np.pi
        ky = sfft.fftfreq(ny) * 2 * np.pi
        kz = sfft.rfftfreq(nz) * 2 * np.pi
        # the operator of central differences (so the projection is exact for them)
        self.K = [1j * np.sin(kx)[:, None, None], 1j * np.sin(ky)[None, :, None], 1j * np.sin(kz)[None, None, :]]
        k2 = np.sin(kx)[:, None, None] ** 2 + np.sin(ky)[None, :, None] ** 2 + np.sin(kz)[None, None, :] ** 2
        self.ik2 = np.where(k2 > 1e-6, 1.0 / np.maximum(k2, 1e-6), 0.0).astype(f32)
        # drop the highest wavenumbers: central differences cannot see them and they would pile up as grain
        kn = np.sqrt(kx[:, None, None] ** 2 + ky[None, :, None] ** 2 + kz[None, None, :] ** 2) / np.pi
        self.lp = np.exp(-(kn / 0.62) ** 6).astype(f32)
        self.curl = []

    def _samp(self, a, X, mode='constant'):
        return map_coordinates(a, X, order=1, mode=mode, prefilter=False, output=f32)

    def advect(self, dt, mac=True):
        X = self.I - dt * np.stack(self.u)
        Xb = self.I + dt * np.stack(self.u) if mac else None

        def go(a, m='constant'):
            b = self._samp(a, X, m)
            if not mac:
                return b
            c = self._samp(b, Xb, m)
            r = b + 0.5 * (a - c)
            # clamp to the values around the departure point, or MacCormack rings
            lo = np.minimum(np.minimum(b, a), 1e9)
            i = np.clip(np.floor(X).astype(np.int32), 0, np.array(self.s)[:, None, None, None] - 2)
            v = [a[i[0] + p, i[1] + q, i[2] + w] for p in (0, 1) for q in (0, 1) for w in (0, 1)]
            lo = np.minimum.reduce(v)
            hi = np.maximum.reduce(v)
            return np.where((r < lo) | (r > hi), b, r)
        nu = [go(a, 'nearest') for a in self.u]
        for k in self.f:
            self.f[k] = go(self.f[k])
        self.u = nu

    def project(self, div=None):
        U = [sfft.rfftn(a, workers=WORK) for a in self.u]
        d = self.K[0] * U[0] + self.K[1] * U[1] + self.K[2] * U[2]
        if div is not None:
            d = d - sfft.rfftn(div, workers=WORK)
        p = -d * self.ik2
        self.u = [sfft.irfftn((U[i] - self.K[i] * p) * self.lp, s=self.s, workers=WORK).astype(f32) for i in range(3)]

    def confine(self, eps, dt):
        g = lambda a, ax: 0.5 * (np.roll(a, -1, ax) - np.roll(a, 1, ax))
        u, v, w = self.u
        cx = g(w, 1) - g(v, 2)
        cy = g(u, 2) - g(w, 0)
        cz = g(v, 0) - g(u, 1)
        m = np.sqrt(cx * cx + cy * cy + cz * cz)
        nx, ny, nz = g(m, 0), g(m, 1), g(m, 2)
        l = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-4
        nx, ny, nz = nx / l, ny / l, nz / l
        self.u[0] += dt * eps * (ny * cz - nz * cy)
        self.u[1] += dt * eps * (nz * cx - nx * cz)
        self.u[2] += dt * eps * (nx * cy - ny * cx)

    def swirl(self, amp, scale, rng):
        """One kick of curl noise (a few fields are made once and then shifted and flipped at random)."""
        key = [c for c in self.curl if c[0] == scale]
        if len(key) < 3:
            A = [noise3(self.s, scale, rng, 3) - 0.5 for _ in range(3)]
            g = lambda a, ax: 0.5 * (np.roll(a, -1, ax) - np.roll(a, 1, ax))
            c = [g(A[2], 1) - g(A[1], 2), g(A[0], 2) - g(A[2], 0), g(A[1], 0) - g(A[0], 1)]
            k = 1.0 / (np.sqrt(sum(float((q * q).mean()) for q in c)) + 1e-9)
            c = [q * k for q in c]
            self.curl.append((scale, c))
        else:
            c = key[rng.integers(3)][1]
        sh = [int(rng.integers(n)) for n in self.s]
        sg = float(rng.choice([-1, 1]))
        for i in range(3):
            self.u[i] += np.roll(c[i], sh, (0, 1, 2)) * (amp * sg)


def shade(d, heat=None, *, ext=0.09, shadow=0.075, amb=0.18):
    """Render along Z. Returns lit(right), lit(top), lit(left), alpha, heat integral; images indexed [row from top, column]."""
    tau = d * ext
    # light through the volume from each side
    sl = d * shadow
    left = np.exp(-(np.cumsum(sl, 0) - 0.5 * sl))                        # coming from -x
    right = np.exp(-(np.cumsum(sl[::-1], 0)[::-1] - 0.5 * sl))
    top = np.exp(-(np.cumsum(sl[:, ::-1], 1)[:, ::-1] - 0.5 * sl))
    # soften: multiple scattering
    blur = lambda a: 0.62 * a + 0.38 * gaussian_filter(a, 4.0)
    left, right, top = blur(left), blur(right), blur(top)
    a = 1 - np.exp(-tau)
    T = np.exp(-(np.cumsum(tau[:, :, ::-1], 2)[:, :, ::-1] - tau))         # camera at +z
    w = T * a
    A = w.sum(2)
    n = np.maximum(A, 1e-4)
    im = lambda q: ((w * q).sum(2) / n)
    r, t, l = im(right), im(top), im(left)
    h = None if heat is None else (T * heat).sum(2)
    flip = lambda q: None if q is None else q.T[::-1]
    return flip(r), flip(t), flip(l), flip(np.clip(A, 0, 1)), flip(h)


def fit(im, h, w):
    """Box-filter an image down to the tile."""
    H, W = im.shape
    if (H, W) == (h, w):
        return im
    if H % h == 0 and W % w == 0:
        return im.reshape(h, H // h, w, W // w).mean(axis=(1, 3))
    r = zoom(gaussian_filter(im, max(0.0, 0.35 * H / h - 0.35)), (h / H, w / W), order=1)
    return np.pad(r, ((0, max(0, h - r.shape[0])), (0, max(0, w - r.shape[1]))), mode='edge')[:h, :w]


def border(h, w, m=0.07):
    y = np.minimum(np.arange(h) + 0.5, h - np.arange(h) - 0.5) / h
    x = np.minimum(np.arange(w) + 0.5, w - np.arange(w) - 0.5) / w
    s = lambda q: np.clip(q / m, 0, 1) ** 2 * (3 - 2 * np.clip(q / m, 0, 1))
    return (s(y)[:, None] * s(x)[None, :]).astype(f32)


def explosion(frames=32, res=256):
    """Burning fuel thrown out in lobes: a violent push for the first tenth of a second, then it rolls up, the skin cools to
    soot while the cores still burn, and it rises. K scales the grid (FXK=0.5 for a quick look)."""
    K = float(os.environ.get('FXK', 1))
    rng = np.random.default_rng(int(os.environ.get('SEED', 14)))
    N = tuple(int(round(n * K / 4) * 4) for n in (160, 160, 112))
    g = Gas(*N)
    X = g.I / K
    cx, cy, cz = N[0] / K / 2, N[1] / K * 0.37, N[2] / K / 2
    n1 = noise3(N, 20 * K, rng, 4)
    n2 = noise3(N, 26 * K, rng, 3)
    ball = np.zeros(N, f32)
    J = [np.zeros(N, f32) for _ in range(3)]
    for q in range(18):
        d = rng.normal(size=3)
        d[1] = abs(d[1]) * 0.9 - 0.15
        d /= np.linalg.norm(d)
        c = np.array([cx, cy, cz]) + d * (0 if q == 0 else rng.uniform(5, 13))
        r = np.sqrt((X[0] - c[0]) ** 2 + (X[1] - c[1]) ** 2 + (X[2] - c[2]) ** 2)
        R = 9 if q == 0 else rng.uniform(4.0, 8.0)
        b = np.clip((R + 5 * (n1 - 0.5) - r) / 2.6, 0, 1)
        ball = np.maximum(ball, b)
        if q:
            v = rng.uniform(110, 270) * K
            for i in range(3):
                J[i] += b * d[i] * v
    g.f = {'fuel': ball * (0.35 + 1.1 * n1), 'heat': ball.copy(), 'soot': ball * 0.3, 'q': n2 * ball}
    g.u = [a.astype(f32) for a in J]
    g.swirl(26 * K, 24 * K, rng)
    dt = 1 / 100
    dur = 1.45
    ft = dur * (np.arange(frames) / (frames - 1)) ** 1.55 + 0.006
    out, t, k, st = [], 0.0, 0, 0
    while k < frames:
        h = g.f['heat']
        qn = np.clip(g.f['q'] / np.maximum(ball * 0 + 0.35 + 0.65 * np.clip(h + g.f['soot'], 0, 1), 0.35), 0, 1)
        burn = np.minimum(g.f['fuel'], dt * 4.2 * np.clip(h * 3, 0, 1))
        g.f['fuel'] = g.f['fuel'] - burn
        g.f['heat'] = np.clip(h + burn * 1.25 - dt * (0.35 * h + (0.8 + 9.0 * qn ** 1.5) * h ** 2.2), 0, 1.4)
        g.f['soot'] = g.f['soot'] + burn * 1.4 * (0.4 + 1.2 * qn)
        push = 43 * np.exp(-t / 0.05) + 2.6 * np.exp(-t / 0.4)
        div = push * np.clip(h, 0, 1) * (0.55 + 0.9 * n1) + burn / dt * 1.5
        g.u[1] += dt * K * (165 * g.f["heat"] + 20 * np.clip(g.f['soot'], 0, 1))
        damp = np.exp(-dt * (2.2 * np.exp(-t / 0.25) + 0.45))
        g.u = [a * damp for a in g.u]
        g.confine(5.0 * K, dt)
        if st % 5 == 0:
            g.swirl((7.5 * np.exp(-t / 0.35) + 2.0) * K, 22 * K, rng)
        g.project(div)
        g.advect(dt)
        t += dt
        st += 1
        while k < frames and t >= ft[k]:
            age = ft[k] / dur
            soot = np.clip(g.f['soot'], 0, 3)
            hot = np.clip(g.f['heat'], 0, 1.4)
            dens = (soot * 1.9 + hot * 0.35) / K
            em = np.clip(hot - 0.17, 0, 9) ** 2.1 / K
            R, Tp, L, A, H = shade(dens, em * 0.20, ext=0.105 * (1 - 0.5 * age), shadow=0.085)
            B = border(*A.shape, 0.05)
            out.append(np.stack([fit(q, res, res) for q in (np.clip(H, 0, 1.7) * B, Tp, 0.5 * (R + L), A * B)], -1))
            print('explosion', k, f't {t:.3f} step {st} heat {float(hot.max()):.2f} img heat {float(H.max()):.2f} mean {float(H[A > 0.5].mean()):.2f} alpha {float(A.max()):.2f}', flush=True)
            k += 1
    np.save(os.path.join(OUT, 'explosion.npy'), np.array(out, f32))


def fire(frames=32, w=128, h=256):
    """A strip of burning ground, seen from the side; the last frames are blended into the first so it loops."""
    rng = np.random.default_rng(5)
    N = (96, 192, 64)
    g = Gas(*N)
    X = g.I
    cx, cz = N[0] / 2, N[2] / 2
    base = np.clip(1.25 - np.sqrt(((X[0] - cx) / 27) ** 2 + ((X[2] - cz) / 17) ** 2), 0, 1) * np.clip(1 - np.abs(X[1] - 11) / 7, 0, 1)
    g.f = {'heat': np.zeros(N, f32), 'soot': np.zeros(N, f32)}
    dt = 1 / 60
    pre, ov = 110, 9
    rec = []
    src = [noise3((N[0], 40, N[2]), 13, rng, 3) for _ in range(6)]
    for st in range(pre + (frames + ov) * 3):
        t = st * dt
        a = t * 5.5
        i = int(a) % 6
        fr = a - int(a)
        n = (src[i] * (1 - fr) + src[(i + 1) % 6] * fr)
        n = np.concatenate([n, np.zeros((N[0], N[1] - 40, N[2]), f32)], 1)
        s = base * np.clip((n - 0.40) * 4.5, 0, 1)
        g.f['heat'] = np.maximum(g.f['heat'], s * 1.05)
        hh = g.f['heat']
        g.f['heat'] = np.clip(hh - dt * (0.26 + 0.62 * hh ** 2), 0, 2)
        g.f['soot'] = (g.f['soot'] + dt * 1.6 * np.clip(0.22 - np.abs(hh - 0.32), 0, 1)) * (1 - 0.9 * dt)
        g.u[1] += dt * 520 * g.f['heat']
        top = np.clip((X[1] - N[1] * 0.80) / (N[1] * 0.2), 0, 1)
        for q in range(3):
            g.u[q] *= np.exp(-dt * (0.7 + 7 * top))
        g.f['heat'] *= 1 - top * 0.25
        g.f['soot'] *= 1 - top * 0.25
        g.confine(9.0, dt)
        if st % 4 == 0:
            g.swirl(5.0, 12, rng)
        g.project(s * 3.0)
        g.advect(dt)
        if st >= pre and (st - pre) % 3 == 0:
            hot = np.clip(g.f['heat'], 0, 1.3)
            em = np.clip(hot - 0.16, 0, 9) ** 1.35
            R, Tp, L, A, H = shade(g.f['soot'] * 1.0 + hot * 0.25, em * 0.095, ext=0.06, shadow=0.05)
            B = border(*A.shape, 0.06)
            B[-14:] = np.maximum(B[-14:], border(1, A.shape[1])[0] * 0 + B[-15])          # keep the foot of the flame
            rec.append(np.stack([fit(q, h, w) for q in (np.clip(H, 0, 1.8) * B, Tp, 0.5 * (R + L), A * B)], -1))
            print('fire', len(rec), f'heat {float(hot.max()):.2f} img {float(H.max()):.2f} alpha {float(A.max()):.2f}', flush=True)
    rec = np.array(rec[:frames + ov], f32)
    out = rec[:frames].copy()
    for i in range(ov):
        k = (i + 0.5) / ov
        out[i] = rec[frames + i] * (1 - k) + rec[i] * k
    np.save(os.path.join(OUT, 'fire.npy'), out)


def smoke(frames=32, res=128):
    """One puff: dense and round, then it opens, curls and thins out."""
    rng = np.random.default_rng(21)
    N = (128, 128, 96)
    g = Gas(*N)
    X = g.I
    cx, cy, cz = N[0] / 2, N[1] * 0.46, N[2] / 2
    n1 = noise3(N, 30, rng, 4)
    r = np.sqrt((X[0] - cx) ** 2 + (X[1] - cy) ** 2 + ((X[2] - cz) * 1.1) ** 2)
    d0 = np.clip((23 + 20 * (n1 - 0.5) * 2 - r) / 6, 0, 1)
    g.f = {'d': (d0 * (0.6 + 0.8 * n1)).astype(f32)}
    g.swirl(9, 22, rng)
    dt = 1 / 30
    out = []
    for st in range(frames * 3):
        t = st * dt
        g.u[1] += dt * 5.0 * g.f['d']
        g.u = [a * np.exp(-dt * 0.55) for a in g.u]
        g.confine(2.2, dt)
        if st % 6 == 0:
            g.swirl(2.2, 18, rng)
        g.project(1.5 * np.clip(g.f['d'], 0, 1) * np.exp(-t / 1.0))
        g.advect(dt)
        g.f['d'] *= np.exp(-dt * 0.16)
        if st % 3 == 0:
            k = st // 3 / (frames - 1)
            R, Tp, L, A, _ = shade(g.f['d'], ext=0.105 * (1 - 0.35 * k), shadow=0.085)
            B = border(*A.shape, 0.10)
            out.append(np.stack([fit(q, res, res) for q in (R, Tp, L, A * B)], -1))
            print('smoke', len(out), f'alpha {float(A.max()):.2f}', flush=True)
    np.save(os.path.join(OUT, 'smoke.npy'), np.array(out, f32))


def preview():
    from PIL import Image
    for n in ('explosion', 'fire', 'smoke'):
        p = os.path.join(OUT, n + '.npy')
        if not os.path.exists(p):
            continue
        a = np.load(p)
        F, h, w, _ = a.shape
        cols = 8
        rows = -(-F // cols)
        sh = np.zeros((rows * h, cols * w, 3), f32)
        for i in range(F):
            t = a[i]
            al = t[..., 3:4]
            bg = np.array([0.055, 0.075, 0.11], f32)
            if n == 'smoke':
                c = (t[..., 0:1] * 0.75 * np.array([1.0, 0.93, 0.82]) + t[..., 1:2] * 0.35 * np.array([0.7, 0.85, 1.0]) + 0.04) * 0.75
                q = bg * (1 - al) + c * al
            else:
                H = t[..., 0:1]
                e = np.concatenate([H * 2.6, H ** 1.8 * 1.5, H ** 3.4 * 0.7], -1) * 2.0
                c = (t[..., 1:2] * 0.35 + 0.05) * np.array([0.30, 0.28, 0.27])
                q = bg * (1 - al) + c * al + e
            q = np.clip(q * (2.51 * q + 0.03) / (q * (2.43 * q + 0.59) + 0.14), 0, 1) ** (1 / 2.2)
            y, x = (i // cols) * h, (i % cols) * w
            sh[y:y + h, x:x + w] = q
        Image.fromarray((sh * 255).astype(np.uint8)).save(os.path.join(OUT, n + '_preview.jpg'), quality=90)


if __name__ == '__main__':
    t0 = time.time()
    for a in sys.argv[1:]:
        globals()[a]()
        print(a, f'{time.time() - t0:.0f}s', flush=True)
