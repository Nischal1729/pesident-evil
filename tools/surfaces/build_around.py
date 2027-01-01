"""Packs the strips of capture_around.mjs into public/textures/surf/around.webp: one row per place, azimuth across, elevation -10..62 degrees up.
RGB = radiance / (2 x ambient light of the sky), sRGB; A = 1 where something stands there. Usage: python -I build_around.py <folder of the .raw strips>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
src = Path(sys.argv[1]); out = Path(__file__).resolve().parents[2] / 'public/textures/surf/around.webp'
W, H, w, h, G = 4096, 384, 2048, 192, 8
rows = []
for f in sorted(src.glob('*.raw'), key=lambda p: int(p.stem)):
    a = np.frombuffer(f.read_bytes(), np.uint8).reshape(H, W, 4).astype(np.float64) / 255
    c, k = a[..., :3] ** 2.2, (a[..., 3] > 0.5).astype(np.float64)
    down = lambda m: m.reshape(h, 2, w, 2, -1).mean((1, 3))
    K = down(k)[..., 0]; C = down(c * k[..., None])
    for s in (0, 2, 8, 40):   # colour under the open sky: the nearest solid thing, so that the edges do not turn dark
        kk, cc = (K, C) if s == 0 else (gaussian_filter(K, s, mode=('nearest', 'wrap')), gaussian_filter(C, (s, s, 0), mode=('nearest', 'wrap', 'nearest')))
        v = cc / np.maximum(kk, 1e-4)[..., None]
        col = v if s == 0 else np.where((ok > 0.02)[..., None], col, v); ok = kk if s == 0 else np.where(ok > 0.02, ok, kk)
    col = col * 0.72 + (col @ np.array([0.2126, 0.7152, 0.0722]))[..., None] * 0.28   # foliage of the game is greener than its mirror image should be
    r = np.dstack([np.clip(col, 0, 1) ** (1 / 2.2), K])
    r = np.vstack([np.repeat(r[:1], G, 0), r, np.repeat(r[-1:], G, 0)])
    rows.append(r)
im = np.vstack(rows)[::-1]   # row 0 at the bottom of the picture (v = 0)
Image.fromarray((im * 255 + 0.5).astype(np.uint8), 'RGBA').save(out, quality=62, alpha_quality=70, method=6, exact=True)
print(out, im.shape, out.stat().st_size)
