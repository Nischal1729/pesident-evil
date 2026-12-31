"""Speckled granite / terrazzo luminance, generated: public/textures/surf/chips.jpg (1024² = 1.1 m, tiles).
R  chip luminance (mean ~0.5; multiplies the vertex colour)   G  second, finer aggregate   B  gloss (darker chips polish better)"""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

out = Path(__file__).resolve().parents[2] / 'public/textures/surf'
N, rng = 1024, np.random.default_rng(7)

def voronoi(count, jitter):
    p = rng.random((count, 2)) * N
    P = np.concatenate([p + np.array([dx, dy]) * N for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    t = cKDTree(P)
    yy, xx = np.mgrid[0:N, 0:N] + 0.5
    q = np.stack([xx.ravel(), yy.ravel()], 1) + (rng.random((N * N, 2)) - 0.5) * jitter
    d, i = t.query(q, k=2)
    return (i[:, 0] % count).reshape(N, N), (d[:, 1] - d[:, 0]).reshape(N, N)

def chips(count, tones, probs, jitter):
    ids, edge = voronoi(count, jitter)
    v = rng.choice(tones, size=count, p=probs) * (0.88 + 0.24 * rng.random(count))
    img = v[ids]
    return img * (0.82 + 0.18 * np.clip(edge / 2.0, 0, 1))

a = chips(16000, [0.95, 0.72, 0.5, 0.26, 0.1], [0.34, 0.27, 0.17, 0.12, 0.10], 1.6)
b = chips(52000, [0.85, 0.6, 0.4, 0.16], [0.36, 0.32, 0.18, 0.14], 1.2)
R = a * 0.72 + b * 0.28
R = R / R.mean() * 0.5
G = b / b.mean() * 0.5
B = np.clip(1.15 - a, 0, 1)
img = np.stack([np.clip(R, 0, 1), np.clip(G, 0, 1), B], -1)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(out / 'chips.jpg', quality=82, subsampling=0, keep_rgb=True)
