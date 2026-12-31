#!/usr/bin/env python3
"""Mask atlas of the aftermath stains (public/textures/surf/stains.webp), fully procedural.

1024 x 1024, linear. R = coverage, G = thickness (dark clotted rims, soot core), B = fine breakup.
Tiles are listed in src/world/surfaces/stains.ts (keep both in step). Run: python tools/surfaces/build_stains.py
"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates

OUT = os.path.join(os.path.dirname(__file__), '../../public/textures/surf/stains.webp')
S = 2  # supersampling
rs = np.random.RandomState(7)


def noise(h, w, cell, oct=4, seed=0, ax=1.0):
    r = np.random.RandomState(seed)
    out = np.zeros((h, w)); amp = 1.0; tot = 0
    for _ in range(oct):
        nh, nw = h / cell, w / (cell * ax)
        g = r.rand(int(nh) + 5, int(nw) + 5)
        yy, xx = np.arange(h) / cell + 1.5, np.arange(w) / (cell * ax) + 1.5
        g = map_coordinates(g, np.meshgrid(yy, xx, indexing='ij'), order=3, mode='nearest')
        out += g * amp; tot += amp; amp *= 0.5; cell = max(2, cell / 2)
    return out / tot


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid(h, w):
    y, x = np.mgrid[0:h, 0:w]
    return (x + .5) / w, (y + .5) / h


def warp(m, k, seed):
    h, w = m.shape
    y, x = np.mgrid[0:h, 0:w].astype(float)
    return map_coordinates(m, [y + (noise(h, w, 40, 4, seed) - .5) * k, x + (noise(h, w, 40, 4, seed + 1) - .5) * k], order=1, mode='constant')


def cover_from(sd, h, w, seed, rim=6.0):
    """liquid film: solid mask → coverage + thick dried rim"""
    m = sd > 0
    d = distance_transform_edt(m)
    n = noise(h, w, 34, 5, seed)
    cov = ss(0, 2.0, d) * (0.72 + 0.28 * ss(0.3, 0.7, n))
    thick = np.exp(-((d - rim * .7) / rim) ** 2) * .55 + ss(.42, .75, n) * ss(4, 30, d) * .7
    return cov, thick


def pool(h, w, seed):
    x, y = grid(h, w)
    r = np.hypot((x - .5) * 1.0, (y - .5) * 1.1) + (noise(h, w, 90, 4, seed) - .5) * .42
    c, t = cover_from(.3 - r, h, w, seed + 3, 9)
    # satellite drops
    for _ in range(26):
        a, q = rs.rand() * 6.28, .3 + rs.rand() * .17; rr = .004 + .013 * rs.rand() ** 2
        d = np.hypot(x - .5 - np.cos(a) * q, y - .5 - np.sin(a) * q)
        k = ss(rr, rr * .7, d); c = np.maximum(c, k * .9); t = np.maximum(t, k * .6)
    return c, t


def drag(h, w, seed, hands=False):
    """something heavy dragged along +x: streaks that thin out"""
    x, y = grid(h, w)
    st = noise(h, w, 9, 3, seed, 34); st2 = noise(h, w, 26, 3, seed + 1, 12); g = noise(h, w, 5, 2, seed + 2)
    mid = .5 + (noise(h, w, 400, 2, seed + 4)[0][None, :] - .5) * .35
    env = ss(.44, .2, np.abs(y - mid) + (st2 - .5) * .2) * ss(0, .06, x + (st2 - .5) * .1)
    dry = ss(.05, 1.0, x)
    c = env * ss(.18 + dry * .5, .34 + dry * .5, st * .62 + st2 * .3 + g * .08)
    t = c * ss(.35, .0, x) * ss(.4, .7, st2)
    return c * (1 - .35 * dry), t


def splat(h, w, seed):
    x, y = grid(h, w); r = np.random.RandomState(seed)
    sd = np.full((h, w), -1.0)
    for i in range(150):
        a = r.rand() * 6.28; q = abs(r.normal(0, .17)) + .02
        cx, cy = .5 + np.cos(a) * q, .5 + np.sin(a) * q
        if not (.05 < cx < .95 and .05 < cy < .95): continue
        rr = (.022 * np.exp(-q * 4) + .004) * (.5 + r.rand()); el = 1 + q * 7 * r.rand()
        dx, dy = x - cx, y - cy; u = dx * np.cos(a) + dy * np.sin(a); v = -dx * np.sin(a) + dy * np.cos(a)
        sd = np.maximum(sd, rr - np.hypot(u / el, v * (1 + 1.2 * np.clip(u / (rr * el + 1e-6), -1, 1) * .4)))
    return cover_from(warp(sd, 7, seed), h, w, seed, 4)


def drips(h, w, seed):
    """splash high on a wall with runs down (v down)"""
    x, y = grid(h, w); r = np.random.RandomState(seed)
    sd = .1 - np.hypot((x - .5) * .75, (y - .17) * 1.0) + (noise(h, w, 50, 4, seed) - .5) * .16
    for i in range(17):
        cx = .5 + r.normal(0, .1); top = .16 + r.rand() * .05; L = .1 + .62 * r.rand() ** 1.7; wd = .0045 + .006 * r.rand()
        wob = (noise(h, w, 60, 2, seed + i + 5)[:, 0][:, None] - .5) * .02
        t = np.clip((y - top) / L, 0, 1)
        sd = np.maximum(sd, np.where(y > top, wd * (1 - .35 * t) - np.hypot(x - cx - wob, np.maximum(0, y - top - L)), -1))
        sd = np.maximum(sd, wd * 1.5 - np.hypot(x - cx - wob, (y - top - L) * .7))
    c, t = cover_from(sd, h, w, seed + 40, 4)
    return c, np.maximum(t, c * ss(.3, .9, y) * .4)


def hand(h, w, seed, left=False):
    x, y = grid(h, w)
    if left: x = 1 - x
    # palm: smooth union of pads (metaballs), the hollow in the middle prints faintly
    f = np.zeros((h, w))
    for cx, cy, r in ((.43, .8, .085), (.55, .82, .08), (.37, .7, .08), (.4, .58, .07), (.49, .56, .07), (.58, .57, .07), (.65, .61, .065), (.64, .72, .075), (.5, .69, .1)):
        f += np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r) * 1.4)
    m = ss(.62, .9, f) * (1 - .62 * np.exp(-(((x - .52) / .075) ** 2 + ((y - .69) / .062) ** 2)))
    def cap(ax, ay, bx, by, r0, r1, press=1.0):
        nonlocal m
        dx, dy = bx - ax, by - ay
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        d = np.hypot(x - ax - t * dx, y - ay - t * dy); rr = r0 + (r1 - r0) * t
        m = np.maximum(m, ss(rr, rr * .66, d) * press)
    F = [((.385, .5), (.325, .25), .031), ((.48, .48), (.47, .16), .033), ((.575, .49), (.61, .2), .031), ((.66, .54), (.745, .32), .026)]
    for (a, b, r) in F:
        for t0, t1, p in ((0, .26, .55), (.34, .62, .85), (.72, 1, 1.)):
            q0 = (a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0); q1 = (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
            cap(*q0, *q1, r * .96, r, p)
    cap(.32, .72, .24, .61, .04, .036, .8); cap(.21, .56, .165, .49, .034, .034, 1.)
    m = warp(m, 9, seed)
    n = noise(h, w, 16, 4, seed + 2); f = noise(h, w, 3, 2, seed + 3)
    c = m * ss(.24, .5, n * .7 + f * .3 + .12 * m)
    return c, m * ss(.5, .75, n) * .6


def hand2(h, w):
    c = np.zeros((h, w)); t = np.zeros((h, w)); half = h // 2
    c[:half], t[:half] = hand(half, w, 41)
    y = np.arange(h)[:, None] / h
    col = c.max(0); lo = np.where(col > .2, (h - 1 - np.argmax(c[::-1] > .2, 0)) / h, 0)[None, :]
    k = noise(4, w, 9, 3, 91)[2]; k2 = noise(4, w, 40, 2, 93)[2]
    ln = (.05 + .5 * ss(.3, .75, k * .65 + k2 * .35))[None, :]  # how far each streak runs
    d = np.clip((y - lo) / ln, 0, 1)
    streak = (col * ss(.25, .55, k))[None, :] * (y > lo - .03) * (1 - d) ** .8 * ss(.2, .5, noise(h, w, 5, 3, 95) * .5 + noise(h, w, 4, 2, 96, 1) * .2 + .3 * (1 - d))
    return np.maximum(c, warp(streak, 10, 97) * .85), t


def steps(h, w, seed):
    x, y = grid(h, w); asp = w / h; X = x * asp
    c = np.zeros((h, w))
    n = 6
    for i in range(n):
        cx = (i + .5) / n * asp + .02; cy = .3 if i % 2 else .7; fade = (1 - i / n) ** .8
        dx, dy = X - cx, (y - cy) * (1 if i % 2 else -1)
        sole = ss(.115, .1, np.hypot((dx - .09) * .62, dy + .01)); heel = ss(.082, .07, np.hypot((dx + .17) * .85, dy))
        tread = .35 + .65 * (np.sin(dx * 190 + np.abs(dy) * 60) > -.2)
        c = np.maximum(c, np.maximum(sole, heel) * tread * fade)
    c = warp(c, 4, seed) * ss(.3, .55, noise(h, w, 22, 4, seed + 1) * .7 + noise(h, w, 4, 2, seed + 2) * .3)
    return c, c * .15


def scorch(h, w, seed):
    x, y = grid(h, w)
    a = np.arctan2(y - .5, x - .5); r = np.hypot(x - .5, y - .5)
    ray = noise(64, 720, 12, 3, seed)[8]; ray[-60:] = ray[-60:] * np.linspace(1, 0, 60) + ray[0] * np.linspace(0, 1, 60)
    rr = np.interp((a + np.pi) / (2 * np.pi) * 719, np.arange(720), ray)
    n = noise(h, w, 60, 5, seed + 1)
    e = r + (n - .5) * .16 - (rr - .5) * .16
    c = ss(.47, .1, e) * ss(.5, .42, r)
    core = ss(.27, .08, e)
    ash = ss(.55, .7, noise(h, w, 16, 4, seed + 2)) * core * .5
    return c * (.55 + .45 * ss(.3, .6, n)), np.clip(core - ash, 0, 1)


def soot(h, w, seed):
    """smoke stain climbing a wall from an opening at the bottom"""
    x, y = grid(h, w); u = 1 - y
    n = noise(h, w, 80, 5, seed, .6)
    half = .2 + .2 * u + (n - .5) * .22
    c = ss(half, half * .25, np.abs(x - .5 + (n - .5) * .08)) * ss(1.0, .25, u + (n - .5) * .4) * ss(0, .04, u) * ss(.5, .42, np.abs(x - .5))
    return c, c ** 2 * ss(.75, .1, u)


def mud(h, w, seed):
    x, y = grid(h, w); n = noise(h, w, 60, 5, seed); f = noise(h, w, 7, 3, seed + 1)
    r = np.hypot(x - .5, y - .5)
    c = ss(.47, .1, r + (n - .5) * .35) * ss(.25, .6, n * .6 + f * .4) * ss(.5, .43, r)
    return c * .85, ss(.55, .8, f) * c


def tyre(h, w, seed):
    x, y = grid(h, w); asp = w / h
    b = np.zeros((h, w))
    rib = (np.abs(((y - .5) * 9) % 1 - .5) < .36) & ((((x * asp * 7 + np.abs(y - .5) * 4) % 1) < .74))
    b = ss(.44, .38, np.abs(y - .5)) * (.35 + .65 * rib)
    n = noise(h, w, 30, 4, seed, 6)
    c = b * ss(.25, .6, n) * ss(0, .18, x) * ss(1, .55, x)
    return c, c * .3


TILES = {  # name: (x, y, w, h, fn)
    'pool': (0, 0, 256, 256, lambda h, w: pool(h, w, 11)),
    'pool2': (256, 0, 256, 256, lambda h, w: pool(h, w, 31)),
    'splat': (512, 0, 256, 256, lambda h, w: splat(h, w, 5)),
    'scorch': (768, 0, 256, 256, lambda h, w: scorch(h, w, 3)),
    'drag': (0, 256, 512, 128, lambda h, w: drag(h, w, 21)),
    'drag2': (0, 384, 512, 128, lambda h, w: drag(h, w, 57)),
    'steps': (512, 256, 512, 128, lambda h, w: steps(h, w, 9)),
    'tyre': (512, 384, 512, 128, lambda h, w: tyre(h, w, 4)),
    'hand': (0, 512, 256, 256, lambda h, w: hand(h, w, 13)),
    'handsmear': (256, 512, 256, 512, lambda h, w: hand2(h, w)),
    'hand2': (0, 768, 256, 256, lambda h, w: hand(h, w, 77, left=True)),
    'drips': (512, 512, 256, 512, lambda h, w: drips(h, w, 8)),
    'soot': (768, 512, 256, 256, lambda h, w: soot(h, w, 6)),
    'mud': (768, 768, 256, 256, lambda h, w: mud(h, w, 14)),
}


img = np.zeros((1024, 1024, 3), np.float32)
for name, (x, y, w, h, fn) in TILES.items():
    c, t = fn(h * S, w * S)
    b = noise(h * S, w * S, 6, 3, 99)
    e = np.minimum.reduce([grid(h * S, w * S)[0] * w, (1 - grid(h * S, w * S)[0]) * w, grid(h * S, w * S)[1] * h, (1 - grid(h * S, w * S)[1]) * h])
    a = np.stack([c * ss(1.0, 5.0, e), np.clip(t, 0, 1), b], -1)
    a = a.reshape(h, S, w, S, 3).mean((1, 3))
    img[y:y + h, x:x + w] = a
Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT, quality=88, method=6)
print(os.path.getsize(OUT) // 1024, 'KB')
