"""
Packs the simulated flipbooks into public/textures/fx/flip.webp (2048 x 2048, RGBA data, colours stored as square roots) and a
half-size flip_low.webp for low / medium. Layout (see flipCell() in src/render/fx/ParticleLayer.ts), rows from the top:
  explosion 8 x 4 @ 256 | fire 8 x 4 @ 128 x 256 at (0, 1024) | smoke 8 x 4 @ 128 at (1024, 1024) | blood 8 x 4 @ 128 at (1024, 1536)
"""
import os
import numpy as np
from scipy.ndimage import zoom
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'media', 'fx_work')
OUT = os.path.join(HERE, '..', '..', 'public', 'textures', 'fx')
os.makedirs(OUT, exist_ok=True)
A = np.zeros((2048, 2048, 4), np.float32)
for name, x0, y0, sq in (('explosion', 0, 0, 1), ('fire', 0, 1024, 1), ('smoke', 1024, 1024, 1), ('blood', 1024, 1536, 0)):
    p = os.path.join(SRC, name + '.npy')
    if not os.path.exists(p):
        print('missing', name)
        continue
    a = np.load(p)
    F, h, w, _ = a.shape
    a = a.copy()
    if name == 'fire':                                                # the flames use the lower middle of the simulated box
        a = np.stack([zoom(f[76:, 19:109], (256 / 180, 128 / 90, 1), order=1)[:h, :w] for f in a])
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        edge = np.clip(np.minimum(xx, w - 1 - xx) / 7, 0, 1) * np.clip(yy / 14, 0, 1)
        a[..., 0] *= edge
        a[..., 3] *= edge
    if name in ('explosion', 'fire'):
        a[..., 0] = a[..., 0] / 1.7                                  # the shader squares and multiplies by 1.7
    c = np.clip(a[..., :3], 0, 1)
    c = np.sqrt(c) if sq else c
    al = np.clip(a[..., 3:4], 0, 1)
    if name in ('smoke', 'blood'):                                    # bleed colour outwards so filtering has no dark rims
        c = np.where(al > 0.004, c, 0.6 if name == 'smoke' else np.array([0.35, 0.0, 0.0], np.float32))
    a = np.concatenate([c, al], -1)
    for i in range(F):
        y, x = y0 + (i // 8) * h, x0 + (i % 8) * w
        A[y:y + h, x:x + w] = a[i]
im = Image.fromarray((A * 255 + 0.5).astype(np.uint8), 'RGBA')
im.save(os.path.join(OUT, 'flip.webp'), quality=86, alpha_quality=88, method=6, exact=True)
lo = Image.fromarray((A.reshape(1024, 2, 1024, 2, 4).mean(axis=(1, 3)) * 255 + 0.5).astype(np.uint8), 'RGBA')
lo.save(os.path.join(OUT, 'flip_low.webp'), quality=84, alpha_quality=86, method=6, exact=True)
for f in ('flip.webp', 'flip_low.webp'):
    print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
