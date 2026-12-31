"""
Blood bursts for tools/fx/atlas.py: a few thousand drops thrown from the wound, drawn as one liquid (metaballs), so sheets
tear into strands and strands into drops. 4 variants x 8 frames; 0 and 1 fly to the right (along the bullet), 2 and 3 face the
viewer. Channels: thickness (dark where deep), wet highlight from the upper left, blurred cover (for mist), alpha.
"""
import os
import numpy as np
from scipy.ndimage import gaussian_filter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', 'fx_work')
S = 512
f32 = np.float32


def splat(img, x, y, r, w):
    """Add a soft disc (paraboloid) per drop."""
    for xi, yi, ri, wi in zip(x, y, r, w):
        x0, x1 = int(max(0, xi - ri)), int(min(S, xi + ri + 2))
        y0, y1 = int(max(0, yi - ri)), int(min(S, yi + ri + 2))
        if x0 >= x1 or y0 >= y1:
            continue
        gx = (np.arange(x0, x1) - xi) / ri
        gy = (np.arange(y0, y1) - yi) / ri
        k = np.clip(1 - gx[None, :] ** 2 - gy[:, None] ** 2, 0, 1)
        img[y0:y1, x0:x1] += wi * k * k


def variant(seed, directed):
    rng = np.random.default_rng(seed)
    ns, nd = 30, 900                                                  # strands and loose drops
    P, V, R, T0 = [], [], [], []
    for _ in range(ns):
        if directed:
            a = rng.normal(0, 0.27)
            sp = rng.uniform(0.45, 1.0) * np.exp(-abs(a) * 0.5)
        else:
            a = rng.uniform(0, 2 * np.pi)
            sp = rng.uniform(0.25, 0.62)
        n = rng.integers(26, 60)
        wob = rng.normal(0, 0.05)
        ph = rng.uniform(0, 6.28)
        for i in range(n):                                            # a strand: same direction, speeds spread along it
            u = i / n
            s = sp * (0.30 + 0.70 * u)
            b = a + wob * np.sin(u * 7 + ph) + rng.normal(0, 0.012)
            V.append((s * np.cos(b), s * np.sin(b)))
            P.append((rng.normal(0, 0.006), rng.normal(0, 0.006)))
            R.append((0.0135 * (1 - 0.62 * u) + 0.0038) * rng.uniform(0.7, 1.25) * (1.7 if u > 0.93 else 1))
    for _ in range(nd):
        if directed:
            a = rng.normal(0, 0.40)
            sp = rng.uniform(0.15, 1.12) * np.exp(-abs(a) * 0.45)
        else:
            a = rng.uniform(0, 2 * np.pi)
            sp = 0.70 * np.sqrt(rng.uniform(0, 1))
        V.append((sp * np.cos(a), sp * np.sin(a)))
        P.append((rng.normal(0, 0.012), rng.normal(0, 0.012)))
        R.append(rng.uniform(0.0025, 0.0085) * (1.4 if rng.random() < 0.08 else 1))
    P, V, R = np.array(P), np.array(V), np.array(R)
    # curl-ish turbulence pulls strands apart
    tw = rng.normal(0, 1, (len(P), 2)) * 0.035
    ox, oy = (0.07, 0.5) if directed else (0.5, 0.5)
    holes = gaussian_filter(rng.random((S, S)), 9) * 1.0 + gaussian_filter(rng.random((S, S)), 4.5) * 0.35
    holes = (holes - holes.mean()) / holes.std()
    fr = []
    for k in range(8):
        t = 0.10 + 0.90 * (k / 7) ** 0.75
        d = (1 - np.exp(-2.1 * t)) / 2.1 * 1.95                       # air drag
        x = ox + P[:, 0] + V[:, 0] * d * (0.92 if directed else 1.0) + tw[:, 0] * t * t
        y = oy + P[:, 1] + V[:, 1] * d + tw[:, 1] * t * t + (0.05 * t * t if directed else 0.04 * t * t)
        r = R * (1.25 - 0.62 * t)
        thick = np.zeros((S, S), f32)
        splat(thick, x * S, y * S, np.maximum(r * S * 1.9, 1.3), np.minimum(1.0, (r * S / 3.2) ** 1.0) + 0.15)
        thick *= np.clip(1.0 - (0.10 + 0.34 * t) * (holes + 0.55 + 1.1 * t), 0.0, 1.4)            # sheets tear open
        body = np.clip((thick - 0.16) / 0.14, 0, 1)
        h = gaussian_filter(np.minimum(thick, 1.6), 1.5)
        gy, gx = np.gradient(h)
        nz = 1.0 / np.sqrt(1 + (gx * 9) ** 2 + (gy * 9) ** 2)
        nx, ny = -gx * 9 * nz, -gy * 9 * nz
        l = np.array([-0.45, -0.62, 0.64])
        hv = l + np.array([0, 0, 1.0])
        hv /= np.linalg.norm(hv)
        spec = np.clip(nx * hv[0] + ny * hv[1] + nz * hv[2], 0, 1) ** 42
        dif = np.clip(nx * l[0] + ny * l[1] + nz * l[2], 0, 1)
        mist = gaussian_filter(body, 13) * 1.35 + gaussian_filter(body, 28) * 0.9
        a = np.maximum(body, np.clip(mist * (0.75 - 0.35 * t), 0, 0.55))
        sh = np.where(body > 0.02, (0.25 + 0.75 * dif) * (1 - 0.55 * np.clip(thick - 0.35, 0, 1)), 0.55)
        e = np.minimum(np.minimum(np.arange(S)[None, :], S - 1 - np.arange(S)[None, :]), np.minimum(np.arange(S)[:, None], S - 1 - np.arange(S)[:, None])) / S
        a = a * np.clip(e / 0.045, 0, 1)
        fr.append(np.stack([sh, spec * body, np.clip(mist, 0, 1), a], -1))
    return np.array(fr, f32)


if __name__ == '__main__':
    v = [variant(3, True), variant(8, True), variant(12, False), variant(19, False)]
    a = np.concatenate(v)                                             # 32 frames
    a = a.reshape(32, 128, S // 128, 128, S // 128, 4).mean(axis=(2, 4))
    np.save(os.path.join(OUT, 'blood.npy'), a.astype(f32))
    from PIL import Image
    rows = []
    for i in range(4):
        r = []
        for k in range(8):
            t = a[i * 8 + k]
            c = np.array([0.30, 0.012, 0.010]) * t[..., 0:1] + t[..., 1:2] * 0.5
            r.append(np.array([0.33, 0.34, 0.33]) * (1 - t[..., 3:4]) + c * t[..., 3:4])
        rows.append(np.concatenate(r, 1))
    im = np.clip(np.concatenate(rows, 0), 0, 1) ** (1 / 2.2)
    Image.fromarray((im * 255).astype(np.uint8)).save(os.path.join(OUT, 'blood_preview.jpg'), quality=92)
