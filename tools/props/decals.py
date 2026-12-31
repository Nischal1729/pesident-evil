#!/usr/bin/env python3
"""Paints the dressing decal atlas (blood, oil, skid marks, glass, scorch, soft contact shadows, glow) with numpy.
   python3 tools/props/decals.py  -> public/textures/dressing/decals.webp (1024², straight alpha) + src/world/dressing/decals.json
"""
import json, os, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
S = 1024
R = np.random.default_rng(7)
atlas = np.zeros((S, S, 4), np.float32)
rects = {}


def noise(h, w, cells, octaves=5, persistence=0.55, seed=0):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(octaves):
        c = max(2, int(cells * 2 ** o))
        gy, gx = max(2, int(c * h / max(h, w)) + 1), max(2, int(c * w / max(h, w)) + 1)
        g = r.random((gy + 1, gx + 1)).astype(np.float32)
        y = np.linspace(0, gy - 1e-4, h); x = np.linspace(0, gx - 1e-4, w)
        yi, xi = y.astype(int), x.astype(int); fy, fx = y - yi, x - xi
        fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
        out += amp * ((g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx) * (1 - fy) + (g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx) * fy)
        tot += amp; amp *= persistence
    return out / tot


def grid(h, w):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    return (x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def put(name, x, y, rgb, a):
    h, w = a.shape
    edge = np.minimum(np.minimum(np.arange(w)[None], np.arange(w)[::-1][None]), np.minimum(np.arange(h)[:, None], np.arange(h)[::-1][:, None])) / 5.0
    a = a * np.clip(edge, 0, 1)
    atlas[y:y + h, x:x + w, :3] = np.broadcast_to(rgb, (h, w, 3)) if np.ndim(rgb) == 1 else rgb
    atlas[y:y + h, x:x + w, 3] = np.clip(a, 0, 1)
    rects[name] = [x, y, w, h]


def drops(f, n, cx, cy, spread, rmin, rmax, seed, aspect=1.0, dirv=None):
    """field += drops (soft discs); aspect = w/h of the tile so they stay round"""
    h, w = f.shape
    X, Y = grid(h, w)
    r = np.random.default_rng(seed)
    for _ in range(n):
        a = r.random() * 6.283; d = abs(r.normal()) * spread
        px, py = cx + np.cos(a) * d, cy + np.sin(a) * d
        rad = rmin + (rmax - rmin) * r.random() ** 3
        st = 1.0
        if dirv is not None:
            st = 1 + d * dirv
        ca, sa = np.cos(a), np.sin(a)
        dx, dy = (X - px) * aspect, Y - py
        u, v = dx * ca + dy * sa, -dx * sa + dy * ca
        q = np.sqrt((u / st) ** 2 + v ** 2) / rad
        f = np.maximum(f, 1.25 - q)
    return f


def blood_colour(f, n, dark=0.0):
    """wet centre, darker dried rim"""
    k = np.clip(f, 0, 1)[..., None]
    a, b = np.array([0.060, 0.0045, 0.004]), np.array([0.135, 0.0075, 0.006])
    c = a * (1 - k) + b * k
    return np.clip(c * (0.72 + 0.5 * n[..., None]) * (1 - dark), 0, 1)


def lin2srgb(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-6), 1 / 2.4) - 0.055)


# pool 256
h = w = 256
X, Y = grid(h, w); n = noise(h, w, 4, 5, seed=1)
f = 0.72 - np.hypot(X * 1.05, Y * 1.25) + (n - 0.5) * 0.9
f = drops(f * 2.0, 26, 0, 0, 0.55, 0.012, 0.05, 2)
put('blood_pool', 0, 0, lin2srgb(blood_colour(f * 0.7, noise(h, w, 10, seed=3))), smooth(0.05, 0.28, f) * 0.95)
# splatter 256 x2
for i, (sd, ox) in enumerate([(11, 256), (12, 512)]):
    f = np.full((256, 256), -1, np.float32)
    n = noise(256, 256, 5, seed=sd)
    c0 = 0.0 if i == 0 else -0.5
    core = (0.30 if i == 0 else 0.22) - np.hypot(grid(256, 256)[0] - c0, grid(256, 256)[1]) + (n - 0.5) * 0.7
    f = np.maximum(core * 2.2, drops(f, 260, c0, 0.0, 0.36 if i == 0 else 0.55, 0.005, 0.045, sd, dirv=2.6))
    f = f + (noise(256, 256, 14, seed=sd + 1) - 0.5) * 0.5
    put(f'blood_splat{i}', ox, 0, lin2srgb(blood_colour(f, n)), smooth(0.05, 0.3, f) * 0.93)
# drag trail 512x128 (runs along x)
h, w = 128, 512
X, Y = grid(h, w); n = noise(h, w, 7, 5, seed=21); st = noise(h, 24, 20, 3, seed=22); _x = np.linspace(0, 22.99, w); _i = _x.astype(int); st = st[:, _i] * (1 - (_x - _i)) + st[:, _i + 1] * (_x - _i)
streak = noise(h, w, 3, 2, seed=23)
wob = (noise(4, w, 5, 3, seed=24)[1] - 0.5) * 0.7
f = 0.42 - np.abs(Y - wob[None]) + (st - 0.5) * 0.7 + (n - 0.5) * 0.55 - (X * 0.5 + 0.5) ** 2 * 0.35
put('blood_drag', 0, 256, lin2srgb(blood_colour(f, n, 0.1)), smooth(0.02, 0.35, f) * (0.86 - 0.35 * (X * 0.5 + 0.5)) * smooth(-1, -0.9, X))
# footprints 512x128: alternate bloody shoe prints fading out
f = np.zeros((h, w), np.float32)
for k in range(7):
    cx, cy = -0.9 + k * 0.29, 0.34 if k % 2 else -0.34
    dx, dy = (X - cx) * 4, (Y - cy)
    sole = np.maximum(1 - np.hypot((dx - 0.16) / 0.30, dy / 0.27), 1 - np.hypot((dx + 0.32) / 0.17, dy / 0.21))
    tread = 0.55 + 0.45 * smooth(-0.5, 0.0, np.sin(dx * 60 + np.abs(dy) * 9))
    f = np.maximum(f, smooth(0.0, 0.18, sole) * tread * (1 - k * 0.13))
n = noise(h, w, 24, 4, seed=31)
put('blood_steps', 0, 384, lin2srgb(blood_colour(f * 0.5, n, 0.1)), f * smooth(0.3, 0.6, n + 0.12) * 0.85)
# handprint smear 128
h = w = 128
X, Y = grid(h, w); f = 1 - np.hypot((X) / 0.32, (Y - 0.25) / 0.34)
for a, l in ((-0.62, 0.5), (-0.24, 0.72), (0.05, 0.78), (0.32, 0.7)):
    for t in np.linspace(0, l, 9):
        f = np.maximum(f, 1 - np.hypot(X - np.sin(a) * (0.2 + t), Y - 0.1 + np.cos(a) * (0.15 + t)) / 0.085)
n = noise(h, w, 12, seed=41)
smear = np.maximum(f, np.roll(f, 24, 0) * 0.6)
put('blood_hand', 768, 0, lin2srgb(blood_colour(smear * 0.4, n)), smooth(0.05, 0.35, smear + (n - 0.55) * 1.1) * 0.9)
# oil 256
h = w = 256
X, Y = grid(h, w); n = noise(h, w, 5, seed=51)
f = 0.62 - np.hypot(X, Y * 1.2) + (n - 0.5) * 0.8
f = drops(f * 1.8, 14, 0, 0, 0.6, 0.02, 0.07, 52)
sheen = np.stack([0.03 + 0.03 * np.sin(n * 40), 0.03 + 0.025 * np.sin(n * 40 + 2), 0.035 + 0.035 * np.sin(n * 40 + 4)], -1)
put('oil', 512, 256, lin2srgb(np.clip(sheen, 0.008, 1)), smooth(0.0, 0.6, f) * 0.82)
# skid mark 512x64 pair
h, w = 64, 512
X, Y = grid(h, w); n = noise(h, w, 30, 4, seed=61)
rib = 0.75 + 0.25 * np.sin(Y * 60)
f = smooth(1.0, 0.72, np.abs(Y)) * rib * smooth(-1, -0.6, X) * smooth(1, 0.75, X) * (0.55 + 0.65 * n)
put('skid', 0, 512, np.array([0.05, 0.05, 0.052], np.float32), f * 0.62)
# broken glass scatter 256
h = w = 256
rgb = np.full((h, w, 3), 0.72, np.float32); al = np.zeros((h, w), np.float32)
X, Y = grid(h, w)
r = np.random.default_rng(71)
for k in range(260):
    a = r.random() * 6.283; d = abs(r.normal()) * 0.42
    cx, cy = np.cos(a) * d, np.sin(a) * d
    if abs(cx) > 0.95 or abs(cy) > 0.95: continue
    sz = 0.012 + 0.05 * r.random() ** 3; t0 = r.random() * 6.283
    m = np.ones((h, w), bool)
    for q in range(3):
        t = t0 + q * 2.094 + (r.random() - 0.5) * 0.7
        m &= (X - cx) * np.cos(t) + (Y - cy) * np.sin(t) < sz * (0.6 + 0.5 * r.random())
    sh = 0.35 + 0.65 * r.random()
    rgb[m] = np.array([0.72, 0.86, 0.86]) * sh; al[m] = 0.55 + 0.4 * r.random()
put('glass', 768, 256, rgb, al)
# scorch 256
n = noise(256, 256, 5, seed=81)
f = 0.95 - np.hypot(X, Y) + (n - 0.5) * 0.55
put('scorch', 0, 576, lin2srgb(np.stack([0.016 + 0.05 * (n - 0.3).clip(0), 0.014 + 0.045 * (n - 0.3).clip(0), 0.012 + 0.04 * (n - 0.3).clip(0)], -1)), smooth(0.0, 0.75, f) * 0.93)
# soft contact shadows: round + rounded rectangle
put('shadow_round', 256, 576, np.zeros(3, np.float32), smooth(1.0, 0.1, np.hypot(X, Y)) * 0.62)
q = np.hypot(np.maximum(np.abs(X) - 0.55, 0), np.maximum(np.abs(Y) - 0.55, 0))
put('shadow_rect', 512, 576, np.zeros(3, np.float32), smooth(0.44, 0.0, q) * 0.62)
# warm light pool (used with additive blending; colour carries the falloff)
g = np.exp(-(np.hypot(X, Y) * 2.1) ** 2) * smooth(1.0, 0.6, np.hypot(X, Y))
put('glow', 768, 576, np.stack([g, g, g], -1), np.ones_like(g))
# spilt drink 256x192 (teal-tinted puddle with a pale edge)
h, w = 192, 256
X, Y = grid(h, w); n = noise(h, w, 4, seed=91)
f = drops((0.6 - np.hypot(X, Y * 1.1) + (n - 0.5) * 0.85) * 1.8, 18, 0, 0, 0.6, 0.02, 0.06, 92, aspect=1.33)
rim = smooth(0.02, 0.16, f) - smooth(0.16, 0.4, f)
put('spill', 0, 832, lin2srgb(np.stack([0.05 + rim * 0.12, 0.22 + rim * 0.2, 0.21 + rim * 0.2], -1)), smooth(0.02, 0.16, f) * (0.42 + 0.35 * rim))
# leaves / litter 256x192
rgb = np.zeros((h, w, 3), np.float32) + 0.2; al = np.zeros((h, w), np.float32)
r = np.random.default_rng(95)
for k in range(46):
    cx, cy = r.uniform(-0.9, 0.9, 2); t = r.random() * 6.283; l = 0.05 + 0.05 * r.random()
    dx, dy = (X - cx) * 1.33, Y - cy
    u, v = dx * np.cos(t) + dy * np.sin(t), -dx * np.sin(t) + dy * np.cos(t)
    m = (np.abs(v) < l * 0.42 * (1 - (u / l) ** 2).clip(0) ** 0.8) & (np.abs(u) < l)
    c = np.array([[0.42, 0.27, 0.10], [0.50, 0.38, 0.12], [0.30, 0.20, 0.09], [0.30, 0.33, 0.12]][k % 4]) * r.uniform(0.7, 1.15)
    rgb[m] = c; al[m] = 0.95
    rgb[m & (np.abs(v) < 0.006)] *= 0.6
put('leaves', 256, 832, rgb, al)
# hazard-free drag dust 256x192: pale dusty scuffs
n = noise(h, w, 6, seed=97); n2 = noise(h, w, 5, seed=98)
f = smooth(1, 0.5, np.abs(Y)) * smooth(1, 0.6, np.abs(X)) * smooth(0.45, 0.7, n * 0.5 + n2 * 0.55)
put('dust', 512, 832, np.array([0.50, 0.44, 0.36], np.float32), f * 0.5)

# bleed colour outwards so mip-maps don't pull dark edges in
import itertools
work = os.path.join(HERE, '_work'); os.makedirs(work, exist_ok=True)
out = os.path.join(ROOT, 'public', 'textures', 'dressing'); os.makedirs(out, exist_ok=True)
raw = os.path.join(work, 'decals.rgba')
(np.clip(atlas, 0, 1) * 255 + 0.5).astype(np.uint8).tofile(raw)
png = os.path.join(work, 'decals.png')
subprocess.check_call(['/opt/homebrew/bin/magick', '-size', f'{S}x{S}', '-depth', '8', f'rgba:{raw}', png])
subprocess.check_call(['/opt/homebrew/bin/cwebp', '-quiet', '-q', '82', '-alpha_q', '85', '-exact', '-m', '6', png, '-o', os.path.join(out, 'decals.webp')])
with open(os.path.join(ROOT, 'src', 'world', 'dressing', 'decals.json'), 'w') as fh:
    fh.write('{\n' + ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in rects.items()) + '\n}\n')
print(len(rects), 'decals', os.path.getsize(os.path.join(out, 'decals.webp')) // 1024, 'KB')
