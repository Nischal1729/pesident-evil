"""
Feathery leaf cells (rain tree, gulmohar, copperpod) drawn anew into the finished atlas:

  /usr/bin/python3 tools/trees/feather.py          (pillow, numpy, scipy; no downloads)

A scanned jacaranda frond has leaflets of a few millimetres. On a 1 m card they melt into one solid blade as soon as the
card is a few metres off, and the whole crown reads as big maple leaves. Here every bipinnate leaf is built from leaflets
of 3-4 cm with air between them and between the pinnae, so it stays a feather on screen. The flowers of cells 1 and 2 are
kept. Run it after build_leaves.py; it replaces cells 0-2 of leaves.webp and leaves_n.webp.
"""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_leaves as bl  # noqa: E402

CELL, C = bl.CELL, bl.C


def bipinnate(rng, pairs, leaflets, col, size=420, k=4, w=0.37, grow=0.4):
    """One leaf: `pairs` of pinnae on a rachis, each with `leaflets` pairs of oblong leaflets (base bottom centre)."""
    S = size * k
    im = Image.new('RGBA', (S, S), (*col, 0))
    d = ImageDraw.Draw(im)
    main = bl.curve((S / 2, S - 4), rng.uniform(-9, 0), S * 0.6, rng.uniform(4, 18), 12)
    rach = (104, 108, 62, 255)
    jobs = []
    axes = []
    for i in range(pairs):
        t = 0.3 + 0.7 * i / max(1, pairs - 1)
        p, a = bl.at(main, t)
        for s in (-1, 1):
            L = S * w * (1 - grow * (1 - t)) * rng.uniform(0.9, 1.06)
            axes.append(bl.curve(p, a + s * (64 - 26 * t + rng.uniform(-5, 5)), L, -s * rng.uniform(6, 20), 8))
    for ax in axes:
        for j in range(leaflets):
            t = 0.16 + 0.84 * j / (leaflets - 1)
            p, a = bl.at(ax, t)
            for s in (-1, 1):
                jobs.append((p, a + s * (62 - 24 * t) + rng.uniform(-6, 6), S * 0.072 * (0.72 + 0.4 * t) * rng.uniform(0.9, 1.1)))
        d.line([tuple(q) for q in ax], fill=rach, width=6)
    d.line([tuple(q) for q in main], fill=rach, width=10)
    rng.shuffle(jobs)
    for p, a, L in jobs:
        m = rng.uniform(0.82, 1.16)
        c = tuple(int(min(255, v * m * f)) for v, f in zip(col, (rng.uniform(0.94, 1.08), 1, rng.uniform(0.9, 1.05))))
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        W = L * 0.2
        out = []
        for q in range(18):  # oblong, blunt: fuller towards the tip
            th = q / 18 * math.tau
            x, y = W * math.copysign(abs(math.cos(th)) ** 0.75, math.cos(th)), L * (0.53 + 0.47 * math.sin(th))
            out.append((p[0] + x * ca + y * sa, p[1] + x * sa - y * ca))
        d.polygon(out, fill=(*c, 255))
        tip = (p[0] + L * 0.9 * sa, p[1] - L * 0.9 * ca)
        d.line([tuple(p), tip], fill=tuple(min(255, int(v * 1.22)) for v in c) + (255,), width=5)
    return im.resize((size, size), Image.LANCZOS)


def spray(rng, els, leaf, shoots, gap):
    return bl.branchlet(rng, els, leaf, shoots=shoots, gap=gap, leaf_ang=60, squeeze=(0.95, 1.3), fold=0.15, twist=0.8, tone=0.2)


def main():
    rng = random.Random(2027)
    pa, pn = os.path.join(bl.OUT, 'leaves.webp'), os.path.join(bl.OUT, 'leaves_n.webp')
    A = np.asarray(Image.open(pa).convert('RGBA')).astype(np.float32) / 255
    N = np.asarray(Image.open(pn).convert('RGB')).astype(np.float32) / 255
    A, N = A.copy(), N.copy()
    mk = lambda col, pairs, n, k=5, **kw: [bipinnate(rng, pairs, n, col, **kw) for _ in range(k)]  # noqa: E731
    cells = {
        0: spray(rng, mk((96, 110, 54), 4, 7), 0.36, 5, 0.165),
        1: spray(rng, mk((108, 126, 60), 5, 8, grow=0.3, w=0.36), 0.4, 5, 0.19),
        2: spray(rng, mk((88, 104, 52), 5, 7, grow=0.35), 0.35, 5, 0.165),
    }
    for i, c in cells.items():
        y, x = (i // 4) * CELL, (i % 4) * CELL
        old = A[y:y + CELL, x:x + CELL].copy()
        dn = lambda q: q.reshape(CELL, 2, CELL, 2, -1).mean((1, 3))  # noqa: E731
        rgb, al, nn = dn(bl.dilate(c.rgb, c.a)), dn(c.a[..., None])[..., 0], dn(bl.dilate(c.n, c.a))
        # leaves differ a little, not patch by patch: the slow part of the colour is pulled towards the mean, the leaflets stay
        m, lo = al > 0.5, bl.ndimage.gaussian_filter(rgb, (9, 9, 0))
        rgb = np.clip(rgb - 0.6 * (lo - rgb[m].mean(0)), 0, 1)
        if i:  # flowers stay: orange or yellow, far from any green
            r, g, b = old[..., 0], old[..., 1], old[..., 2]
            f = ((r > 0.45) & (r > g * 1.1) & (b < 0.42) & (old[..., 3] > 0.5)).astype(np.float32)
            f = np.clip(bl.ndimage.gaussian_filter(bl.ndimage.binary_opening(f > 0.5).astype(np.float32), 0.8) * 1.6, 0, 1)
            rgb = rgb * (1 - f[..., None]) + old[..., :3] * f[..., None]
            al = np.maximum(al, f)
        for e in (slice(0, 3), slice(CELL - 3, CELL)):
            al[e] = 0
            al[:, e] = 0
        A[y:y + CELL, x:x + CELL] = np.dstack([rgb, al])
        n2 = np.clip(nn.reshape(CELL // 2, 2, CELL // 2, 2, 2).mean((1, 3)), -0.85, 0.85)
        z = np.sqrt(np.clip(1 - (n2 ** 2).sum(-1), 0.05, 1))
        N[y // 2:(y + CELL) // 2, x // 2:(x + CELL) // 2] = np.dstack([n2[..., 0], -n2[..., 1], z]) * 0.5 + 0.5
        m = al > 0.5
        print(i, 'cover %.2f' % m.mean(), 'mean', (rgb[m].mean(0) * 255).astype(int))
    Image.fromarray((np.clip(A, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(pa, 'WEBP', quality=84, alpha_quality=90, method=6)
    Image.fromarray((np.clip(N, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB').save(pn, 'WEBP', quality=82, method=6)


main()
