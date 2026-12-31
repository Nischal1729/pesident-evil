"""
Redraws the fountain grass plumes (cell 12) of public/textures/foliage/leaves.webp: thin arching stalks with a soft, narrow
bottlebrush of fine bristles, straw with a dusty pink tip, nothing cut off at the edge of the cell. Drawn here, no photograph.

  <python with numpy> tools/trees/plumes.py      (needs ImageMagick)
"""
import math, os, random, subprocess, sys, tempfile
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); F = f'{ROOT}/public/textures/foliage/leaves.webp'
C, S = 512, 4; N = C * S
rng = random.Random(12); nr = np.random.default_rng(12)
col = np.zeros((N, N, 3), np.float32); w = np.zeros((N, N), np.float32); z = np.zeros((N, N), np.float32)

def dots(x, y, c, width):
    """Round dots of `width` pixels of the finished picture along the points."""
    r = max(1, int(round(width * S / 2)))
    for dx in range(-r, r + 1):
        for dy in range(-r, r + 1):
            if dx * dx + dy * dy > r * r: continue
            i, j = (y + dy).astype(int), (x + dx).astype(int); k = (i >= 0) & (i < N) & (j >= 0) & (j < N)
            col[i[k], j[k]] = c[k] if c.ndim == 2 else c; w[i[k], j[k]] = 1

def stalk(bx, ang, L, bend, tone):
    t = np.linspace(0, 1, 900); a = ang + bend * t ** 2.2
    x = bx + np.cumsum(np.sin(a)) * L / 900; y = N - 6 - np.cumsum(np.cos(a)) * L / 900
    dots(x, y, np.array([.50, .52, .30]) * tone, 1.7)
    t0 = 1 - 0.30 * rng.uniform(.85, 1.15); n = 2600
    s = t0 + (1 - t0) * nr.random(n) ** .92; order = np.argsort(nr.random(n)); s = s[order]
    u = (s - t0) / (1 - t0); taper = np.minimum(1, u / .12) * np.minimum(1, (1 - u) / .5 + .16)
    px, py, pa = np.interp(s, t, x), np.interp(s, t, y), np.interp(s, t, a)
    side = np.where(nr.random(n) < .5, -1, 1); lean = nr.uniform(.35, 1.0, n)     # the bristles point forward
    ln = nr.uniform(7, 15, n) * S * taper
    bright = nr.uniform(.72, 1.12, n) * (1 - .25 * (lean < .5))
    pink = np.clip(u * 1.1 - .45, 0, 1)[:, None] * rng.uniform(.2, .9)
    base = np.array([.60, .515, .455]) * (1 - pink) + np.array([.57, .41, .43]) * pink     # (the bed tints everything towards green)
    for q in np.linspace(0, 1, 26):
        b = pa + side * lean * (1 - .35 * q)
        c = base * (bright * (.74 + .38 * q))[:, None] * tone
        dots(px + np.sin(b) * ln * q, py - np.cos(b) * ln * q, c, .55)

for k, (o, a, L, b) in enumerate([(-.03, -.30, .80, -.55), (.02, .26, .86, .5), (-.01, -.12, .95, -.34), (.03, .09, .98, .28), (-.02, -.44, .66, -.6), (.04, .42, .70, .62), (0, -.02, .90, .2), (.01, .17, .74, .5), (-.04, -.22, .70, -.35)]):
    stalk(N / 2 + o * N, a, L * N * .97, b, rng.uniform(.88, 1.06))

m = w.reshape(C, S, C, S).mean((1, 3)); rgb = (col * w[..., None]).reshape(C, S, C, S, 3).mean((1, 3)) / np.maximum(m, 1e-4)[..., None]
# fine hairs survive the alpha test and the mip maps a little better when they are thickened
alpha = np.clip(m * 1.9, 0, 1)
fill = rgb[m > .4].mean(0); rgb = np.where(m[..., None] > .02, rgb, fill)
alpha[:3] = alpha[:, :3] = alpha[:, -3:] = 0
out = (np.clip(np.dstack([rgb, alpha]), 0, 1) * 255 + .5).astype(np.uint8)
with tempfile.TemporaryDirectory(dir=os.path.dirname(F)) as d:
    raw = f'{d}/p.rgba'; open(raw, 'wb').write(out.tobytes())
    subprocess.run(['magick', '-size', f'{C}x{C}', '-depth', '8', f'rgba:{raw}', f'{d}/p.png'], check=True)
    subprocess.run(['magick', F, f'{d}/p.png', '-geometry', '+0+1536', '-compose', 'Copy', '-composite', '-define', 'webp:method=6', '-define', 'webp:alpha-quality=95', '-quality', '90', sys.argv[1] if len(sys.argv) > 1 else F], check=True)
print('plumes: cover %.3f, mean colour %s' % (float((alpha > .5).mean()), (fill * 255).astype(int)))
