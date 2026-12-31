"""
Leaf + bark atlases for the vegetation (src/world/vegetation/atlas.ts), composed from CC0 scans.

  python tools/trees/build_leaves.py <ambientCG dir>     (pillow, numpy, scipy)

Sources: ambientCG LeafSet001/002/004/013/018/020/022/023/024, Foliage006/008, Bark001/006/007 (CC0);
Poly Haven jacaranda_tree, pachira_aquatica_01, grass_medium_02, fern_02 leaf textures and palm_tree_bark (CC0).

Every cell is a branchlet at real scale (a card of 0.8-1.1 m with leaves of 4-25 cm on a forked twig), so crowns read as
many small leaves. Outputs in public/textures/foliage:
  leaves.webp    2048 RGBA, 4x4 cells of 512      leaves_n.webp  1024, per-leaf tangent normals (tilt + midrib fold)
  bark.jpg / bark_n.jpg   2048x1024, four 512 px columns, low-frequency brightness removed
"""
import glob
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_atlas as ba  # noqa: E402

ACG = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'media/dl/acg')
OUT, CELL, C = ba.OUT, 512, 1024
LUM = np.array([0.2126, 0.7152, 0.0722], np.float32)


# ---------------------------------------------------------------------------------------------- scanned elements
_acg = {}


def acg(name, comp, base='down'):
    """One scanned leaf as RGBA, base at the bottom centre, tip up. base: the side its petiole is on in the scan."""
    if name not in _acg:
        p = os.path.join(ACG, name)
        c = Image.open(glob.glob(p + '/*_Color.jpg')[0]).convert('RGB')
        a = Image.open(glob.glob(p + '/*_Opacity.jpg')[0]).convert('L').resize(c.size)
        lab, _ = ndimage.label(np.asarray(a) > 128)
        _acg[name] = (c, a, lab, ndimage.find_objects(lab))
    c, a, lab, objs = _acg[name]
    sl = objs[comp]
    box = (sl[1].start, sl[0].start, sl[1].stop, sl[0].stop)
    m = ndimage.binary_dilation(lab[sl] == comp + 1, iterations=1)
    im = c.crop(box).convert('RGBA')
    im.putalpha(Image.fromarray((np.asarray(a.crop(box)) * m).astype(np.uint8)))
    im = im.rotate({'down': 0, 'left': 90, 'right': -90, 'up': 180}[base], expand=True)
    k = 360 / max(im.size)
    return im.resize((max(2, int(im.width * k)), max(2, int(im.height * k))), Image.LANCZOS) if k < 1 else im


def even(im, target, sat=0.8, keep=0.5):
    """Remove the scan's own brightness level and hue drift: mean -> target sRGB, detail contrast kept."""
    a = np.asarray(im).astype(np.float32) / 255
    rgb, al = a[..., :3], a[..., 3]
    w = (al > 0.6).astype(np.float32)
    mean = (rgb * w[..., None]).sum((0, 1)) / max(1, w.sum())
    blur = np.stack([ndimage.gaussian_filter(rgb[..., k] * w, 24) for k in range(3)], -1) / np.maximum(ndimage.gaussian_filter(w, 24), 1e-3)[..., None]
    flat = rgb / np.maximum(blur * (1 - keep) + mean * keep, 0.03)
    l = flat @ LUM
    flat = l[..., None] + (flat - l[..., None]) * sat
    out = np.clip(flat * np.array(target, np.float32) / 255, 0, 1)
    return Image.fromarray((np.dstack([out, al]) * 255).astype(np.uint8), 'RGBA')


# ---------------------------------------------------------------------------------------------- compositing

class Card:
    def __init__(self, size=C):
        self.rgb = np.zeros((size, size, 3), np.float32)
        self.a = np.zeros((size, size), np.float32)
        self.n = np.zeros((size, size, 2), np.float32)
        self.size = size

    def leaf(self, el, at, angle, length, squeeze=1.0, flip=False, tone=(1, 1, 1), tilt=(0, 0), fold=0.35, shadow=0.45):
        """el base at `at`, rotated `angle` degrees clockwise from up, `length` px long."""
        W, H = el.size
        s = length / H
        th = math.radians(angle)
        ca, sa = math.cos(th), math.sin(th)
        sx = s * squeeze * (-1 if flip else 1)
        A = np.array([[ca * sx, -sa * s], [sa * sx, ca * s]])
        cor = np.array([[-W / 2, -H], [W / 2, -H], [-W / 2, 0], [W / 2, 0]]) @ A.T + np.array(at)
        pad = 10
        x0, y0 = np.floor(cor.min(0)).astype(int) - pad
        x1, y1 = np.ceil(cor.max(0)).astype(int) + pad
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(self.size, x1), min(self.size, y1)
        if x1 - x0 < 3 or y1 - y0 < 3:
            return
        inv = np.linalg.inv(A)
        ox, oy = x0 - at[0], y0 - at[1]
        a, b = inv[0]
        d, e = inv[1]
        co = (a, b, W / 2 + a * ox + b * oy, d, e, H + d * ox + e * oy)
        # shrink with proper filtering first
        if s < 0.5:
            k = max(s * 1.6, 8 / max(W, H))
            el = el.resize((max(2, int(W * k)), max(2, int(H * k))), Image.LANCZOS)
            kx, ky = el.width / W, el.height / H
            co = (co[0] * kx, co[1] * kx, co[2] * kx, co[3] * ky, co[4] * ky, co[5] * ky)
        lay = np.asarray(el.transform((x1 - x0, y1 - y0), Image.AFFINE, co, resample=Image.BICUBIC)).astype(np.float32) / 255
        al = lay[..., 3]
        sl = (slice(y0, y1), slice(x0, x1))
        if shadow > 0:
            sh = ndimage.shift(ndimage.gaussian_filter(al, 7), (6, 3), order=0)
            self.rgb[sl] *= (1 - shadow * sh)[..., None]
        yy, xx = np.mgrid[y0:y1, x0:x1]
        lx = ((xx - at[0]) * inv[0, 0] + (yy - at[1]) * inv[0, 1]) / (W / 2)  # -1..1 across the leaf
        nl = np.clip(lx * 3, -1, 1) * fold * (-1 if flip else 1)
        nx, ny = nl * ca + tilt[0], -nl * sa + tilt[1]
        shade = 1 + 0.12 * np.clip(lx * 3, -1, 1)
        k = al[..., None]
        self.rgb[sl] = self.rgb[sl] * (1 - k) + np.clip(lay[..., :3] * np.array(tone, np.float32) * shade[..., None], 0, 1) * k
        self.n[sl] = self.n[sl] * (1 - k) + np.stack([nx, ny], -1) * k
        self.a[sl] = self.a[sl] + al * (1 - self.a[sl])

    def twig(self, pts, w0, w1, color):
        L = Image.new('L', (self.size, self.size), 0)
        d = ImageDraw.Draw(L)
        for i in range(1, len(pts)):
            w = w0 + (w1 - w0) * i / len(pts)
            d.line([tuple(pts[i - 1]), tuple(pts[i])], fill=255, width=max(2, int(round(w))))
        m = np.asarray(L).astype(np.float32) / 255
        k = m[..., None]
        self.rgb = self.rgb * (1 - k) + np.array(color, np.float32) / 255 * k
        self.a = np.maximum(self.a, m)
        self.n *= (1 - k)

    def image(self):
        return Image.fromarray((np.clip(np.dstack([self.rgb, self.a]), 0, 1) * 255).astype(np.uint8), 'RGBA')


def curve(p0, ang, length, bend, n=8):
    """Polyline from p0 heading `ang` degrees clockwise from up, turning by `bend` degrees over its length."""
    pts = [np.array(p0, float)]
    for i in range(n):
        a = math.radians(ang + bend * i / n)
        pts.append(pts[-1] + np.array([math.sin(a), -math.cos(a)]) * length / n)
    return pts


def at(pts, t):
    f = min(max(t, 0), 0.9999) * (len(pts) - 1)
    i = int(f)
    p = pts[i] + (pts[i + 1] - pts[i]) * (f - i)
    d = pts[i + 1] - pts[i]
    return p, math.degrees(math.atan2(d[0], -d[1]))


def branchlet(rng, els, leaf, *, shoots=8, spread=46, side=0.46, gap=0.055, leaf_ang=52, squeeze=(0.8, 1.05), start=0.07, tone=0.22, twigc=(74, 62, 46), droop=0.0, tuft=1, main=0.74, w=8, fold=0.35, twist=0.5, rows=1):
    """Forked twig with alternate leaves. `leaf` = leaf length as a fraction of the card, `gap` = spacing along shoots."""
    card = Card()
    trunk = curve((C / 2, C - 4), rng.uniform(-6, 6), C * main, rng.uniform(-14, 14), 12)
    axes = [(trunk, start + 0.08, 1.0)]
    for i in range(shoots):
        t = start + (0.9 - start) * (i + rng.uniform(-0.25, 0.25)) / max(1, shoots - 1)
        p, a = at(trunk, t)
        s = -1 if i % 2 else 1
        L = C * side * (1.0 - 0.55 * t) * rng.uniform(0.72, 1.1)
        axes.append((curve(p, a + s * (spread + rng.uniform(-10, 10)), L, -s * rng.uniform(5, 30) + droop * s, 7), 0.12, 0.85))
        if L > C * 0.26:
            q, b = at(axes[-1][0], rng.uniform(0.4, 0.6))
            axes.append((curve(q, b - s * rng.uniform(28, 48), L * rng.uniform(0.35, 0.5), rng.uniform(-10, 10), 5), 0.1, 0.8))
    jobs = []
    for pts, t0, sc in axes:
        Ln = sum(np.linalg.norm(pts[k + 1] - pts[k]) for k in range(len(pts) - 1))
        n = max(2, int(Ln * (1 - t0) / (C * gap)))
        for i in range(n + 1):
            t = t0 + (1 - t0) * i / n
            p, a = at(pts, t)
            for q in range(rows if i < n else tuft):
                s = -1 if (i + q) % 2 else 1
                la = a + (s * (leaf_ang * (1 - 0.35 * t) + rng.uniform(-14, 14)) if i < n else (q - (tuft - 1) / 2) * 38 + rng.uniform(-10, 10))
                jobs.append((rng.random(), p, la, C * leaf * sc * rng.uniform(0.72, 1.12) * (1.06 - 0.22 * t)))
    for pts, _, sc in axes[1:]:
        card.twig(pts, w * 0.5, 2, twigc)
    card.twig(trunk, w, 3, twigc)
    jobs.sort(key=lambda j: j[0])
    for depth, p, la, L in jobs:
        m = (0.66 + 0.4 * depth) * rng.uniform(1 - tone, 1 + tone * 0.8)
        hue = rng.uniform(-0.09, 0.1)
        young = rng.random() < 0.06
        tn = (m * (1 + hue) * (1.25 if young else 1), m * (1.12 if young else 1), m * (1 - hue * 1.3))
        card.leaf(rng.choice(els), p, la, L, rng.uniform(*squeeze) * rng.uniform(0.62, 1.0), rng.random() < 0.5, tn, (rng.gauss(0, twist * 0.55), rng.gauss(0, twist * 0.55)), fold)
    return card


def compound(rng, els, n, leaf, size=420, squeeze=0.8, rachis=(96, 104, 52), curveby=26, droop=6):
    """A pinnate leaf (neem): paired leaflets along a rachis, returned as an element (base bottom centre)."""
    k = Card(size)
    pts = curve((size / 2, size - 2), -curveby / 2, size * 0.86, curveby, 10)
    k.twig(pts, 4, 2, rachis)
    for i in range(n):
        t = 0.16 + 0.84 * i / (n - 1)
        p, a = at(pts, t)
        for s in (-1, 1):
            k.leaf(rng.choice(els), p, a + s * (62 - 26 * t + rng.uniform(-7, 7)) + s * droop, size * leaf * (1 - 0.45 * abs(t - 0.45)) * rng.uniform(0.9, 1.08), squeeze, s < 0, (1, 1, 1), shadow=0.2)
    p, a = at(pts, 1)
    k.leaf(rng.choice(els), p, a, size * leaf * 0.85, squeeze)
    im = k.image()
    return im


def whorl(rng, els, k, r):
    """Palmate leaf as an element: k leaflets from the end of a short petiole."""
    S = 420
    c = Card(S)
    ctr = (S / 2, S * 0.56)
    c.twig([np.array((S / 2, S - 2)), np.array(ctr)], 4, 3, (96, 110, 58))
    for i in range(k):
        a = (i - (k - 1) / 2) * (236 / (k - 1)) + rng.uniform(-6, 6)
        c.leaf(rng.choice(els), ctr, a, S * r * (1 - 0.28 * abs(i - (k - 1) / 2) / ((k - 1) / 2)), 0.9, rng.random() < 0.5, (1, 1, 1), shadow=0.25)
    return c.image()


def rosette(rng, els, rings, leaf, squeeze):
    card = Card()
    for ring, (n, k, m) in enumerate(rings):
        off = rng.random() * 360
        order = list(range(n))
        rng.shuffle(order)
        for i in order:
            a = off + i * 360 / n + rng.uniform(-9, 9)
            th = math.radians(a)
            p = (C / 2 + math.sin(th) * C * 0.025, C / 2 - math.cos(th) * C * 0.025)
            v = m * rng.uniform(0.85, 1.12)
            card.leaf(rng.choice(els), p, a, C * leaf * k * rng.uniform(0.85, 1.05), rng.uniform(*squeeze), rng.random() < 0.5, (v, v, v * 0.95), (math.sin(th) * -0.3 * ring, math.cos(th) * -0.3 * ring), 0.4)
    return card


def petals(card, cx, cy, size, cols, centre, rng, n=5):
    im = card.image()
    d = ImageDraw.Draw(im)
    ba.flower(d, cx, cy, size, n, cols, centre, rng, spin=0.25)
    a = np.asarray(im).astype(np.float32) / 255
    new = np.abs(a[..., :3] - np.clip(card.rgb, 0, 1)).sum(-1) > 0.02
    card.rgb, card.a = a[..., :3].copy(), a[..., 3].copy()
    card.n[new] *= 0.2


def legacy(img, target, sat=0.75):
    """A cell composed by build_atlas's helpers, graded, with flat normals."""
    k = Card()
    a = np.asarray(even(img, target, sat, keep=1.0)).astype(np.float32) / 255
    k.rgb, k.a = a[..., :3].copy(), a[..., 3].copy()
    return k


# ---------------------------------------------------------------------------------------------- cells

def cells(rng):
    out = {}
    jac = lambda t, s=0.8: [even(ba.element('jac', i), t, s) for i in (1, 12, 18)]  # noqa: E731
    lance = lambda t, s=0.8: [even(acg('LeafSet013', i), t, s) for i in (1, 2, 3, 4)]  # noqa: E731
    oval = lambda t, s=0.8: [even(acg('LeafSet022', i), t, s) for i in (1, 3, 4, 7)] + [even(acg('LeafSet018', i), t, s) for i in (1, 3)]  # noqa: E731
    small = lambda t, s=0.8: [even(acg('LeafSet024', i), t, s) for i in (0, 1, 2, 4, 5)] + [even(acg('LeafSet018', 3), t, s)]  # noqa: E731
    box = lambda t, s=0.8: [even(acg('LeafSet002', i), t, s) for i in (1, 2, 4, 5)]  # noqa: E731

    # 0 rain tree, 1 gulmohar, 2 copperpod: bipinnate fronds of ~25-35 cm on forked twigs
    out[0] = branchlet(rng, jac((74, 92, 40)), 0.27, shoots=7, gap=0.085, leaf_ang=58, squeeze=(0.85, 1.1), fold=0.2, twist=0.7)
    c = branchlet(rng, jac((92, 114, 46)), 0.36, shoots=6, gap=0.105, leaf_ang=62, squeeze=(0.8, 1.05), fold=0.2, twist=0.7)
    for _ in range(4):
        fx, fy = C / 2 + rng.uniform(-330, 330), C * rng.uniform(0.12, 0.55)
        for _k in range(rng.randint(7, 12)):
            petals(c, fx + rng.gauss(0, 40), fy + rng.gauss(0, 30), rng.uniform(17, 25), [(204, 52, 24, 255), (222, 74, 30, 255), (176, 36, 18, 255), (232, 98, 40, 255)], (110, 28, 14, 255), rng)
    out[1] = c
    c = branchlet(rng, jac((68, 88, 40)), 0.25, shoots=7, gap=0.08, leaf_ang=58, squeeze=(0.85, 1.1), fold=0.2, twist=0.7)
    im = c.image()
    d = ImageDraw.Draw(im)
    for _ in range(5):
        px, py, h = C / 2 + rng.uniform(-330, 330), C * rng.uniform(0.25, 0.6), rng.uniform(110, 190)
        d.line([(px, py), (px + rng.uniform(-20, 20), py - h)], fill=(110, 80, 40, 255), width=4)
        for _k in range(60):
            t = rng.random()
            r, s = (1 - t) * 20 + 5, rng.uniform(3, 7)
            fx, fy = px + rng.uniform(-r, r), py - h * t
            d.ellipse([fx - s, fy - s, fx + s, fy + s], fill=rng.choice([(222, 176, 34, 255), (236, 196, 60, 255), (196, 146, 22, 255)]))
    a = np.asarray(im).astype(np.float32) / 255
    c.rgb, c.a = a[..., :3].copy(), a[..., 3].copy()
    out[2] = c
    # 3 ficus (small glossy, dense)   4 pongamia / generic broadleaf   5 tabebuia (palmate)   6 champa (long glossy)
    out[3] = branchlet(rng, small((62, 80, 40)) + oval((58, 76, 38)), 0.088, shoots=11, gap=0.042, side=0.5, squeeze=(0.7, 0.95), tuft=3, rows=2)
    out[4] = branchlet(rng, small((70, 94, 42)) + oval((66, 90, 42)), 0.135, shoots=9, gap=0.06, side=0.48, squeeze=(0.75, 1.0), tuft=3)
    pach = [even(ba.element('pachira', i), (74, 96, 44)) for i in (0, 1, 2, 3)] + [whorl(rng, oval((72, 94, 44)), 5, 0.46) for _ in range(3)]
    out[5] = branchlet(rng, pach, 0.26, shoots=6, gap=0.125, leaf_ang=60, squeeze=(0.85, 1.1), tuft=2, fold=0.1, twist=0.7)
    out[6] = branchlet(rng, oval((78, 104, 44)) + lance((74, 98, 42)), 0.24, shoots=6, gap=0.07, leaf_ang=58, side=0.4, squeeze=(0.62, 0.85), tuft=4)
    # 7 ashoka: long narrow leaves (the card hangs)
    out[7] = branchlet(rng, lance((60, 84, 38)), 0.21, shoots=7, gap=0.05, leaf_ang=34, spread=30, side=0.42, squeeze=(0.8, 1.1), tuft=3)
    # 8 frangipani rosette with flowers   9 terminalia mantaly: tiny leaves in a flat spray
    c = rosette(rng, lance((78, 102, 50)) + oval((74, 98, 50)), [(11, 1.0, 0.72), (10, 0.92, 0.95), (6, 0.62, 1.15)], 0.47, (0.62, 0.85))
    for _k in range(9):
        th, r = rng.random() * math.tau, rng.uniform(10, 105)
        petals(c, C / 2 + math.cos(th) * r, C / 2 + math.sin(th) * r, rng.uniform(30, 40), [(236, 233, 220, 255), (228, 224, 206, 255), (242, 239, 230, 255)], (226, 186, 70, 255), rng)
    out[8] = c
    out[9] = branchlet(rng, small((92, 116, 50)), 0.07, shoots=13, gap=0.034, side=0.52, squeeze=(0.75, 1.0), tuft=4, spread=52, rows=2)
    # 13 neem: pinnate leaves with narrow sickle leaflets
    pin = [compound(rng, lance((86, 110, 44)), 7, 0.3) for _ in range(5)]
    out[13] = branchlet(rng, pin, 0.33, shoots=6, gap=0.085, leaf_ang=60, squeeze=(1.0, 1.35), fold=0.1, twist=0.7, droop=14)
    # 15 hedge cluster: boxwood sprigs radiating from the centre
    card = Card()
    sp = box((70, 92, 42)) + box((62, 84, 38))
    jobs = []
    for _ in range(120):
        th, r = rng.random() * 360, rng.random() ** 0.7 * C * 0.33
        jobs.append((r, th))
    for r, th in sorted(jobs, key=lambda j: -j[0] + rng.uniform(-60, 60)):
        p = (C / 2 + math.sin(math.radians(th)) * r, C / 2 - math.cos(math.radians(th)) * r)
        m = rng.uniform(0.72, 1.16)
        card.leaf(rng.choice(sp), p, th + rng.uniform(-45, 45), C * rng.uniform(0.15, 0.23), rng.uniform(0.75, 1.0), rng.random() < 0.5, (m, m, m), (rng.gauss(0, 0.3), rng.gauss(0, 0.3)))
    out[15] = card

    # 10 areca / royal frond: rachis along the middle, two leaflet layers, drooping tips
    blades = [even(ba.element('gm2', i, base='wide'), (84, 106, 46), 0.75) for i in (18, 20, 22, 23, 28)]
    card = Card()
    n = 58
    for layer in range(2):
        for i in range(n):
            t = 0.05 + 0.95 * (i + layer * 0.5) / n
            x = 6 + (C - 12) * t
            for s in (-1, 1):
                L = C * 0.47 * (math.sin(math.pi * min(1, t * 0.82 + 0.14)) ** 0.7) * rng.uniform(0.82, 1.05)
                ang = 90 - s * (56 - 20 * t) + rng.uniform(-6, 6)
                m = rng.uniform(0.75, 1.1) * (0.72 if layer == 0 else 1)
                card.leaf(rng.choice(blades), (x, C / 2), ang, L, rng.uniform(1.1, 1.6), rng.random() < 0.5, (m, m, m * 0.95), (0, s * 0.3), 0.3, shadow=0.3)
    card.twig([np.array((4.0, C / 2)), np.array((C - 6.0, C / 2))], 9, 3, (128, 132, 74))
    out[10] = card
    return out


def old_cells(rng):
    """Fountain grass, plumes and fern: build_atlas compositions, graded down to natural colours."""
    blades = [ba.element('gm2', i, base='wide') for i in (18, 20, 22, 23, 28)]
    fern = [ba.element('fern', i, base='wide') for i in (0, 1, 2, 3, 8)]
    a, b, c = ba.grass_cells(rng, blades, fern)
    return {11: legacy(a, (112, 122, 66)), 12: legacy(b, (176, 168, 128), 0.6), 14: legacy(c, (74, 100, 46))}


def dilate(rgb, a):
    acc, ws = np.zeros_like(rgb), np.zeros(a.shape + (1,), np.float32)
    for sg in (2, 6, 18, 60):
        den = ndimage.gaussian_filter(a, sg)[..., None]
        num = np.stack([ndimage.gaussian_filter(rgb[..., k] * a, sg) for k in range(rgb.shape[2])], -1)
        w = (den > 1e-3) * (1 - np.clip(ws, 0, 1))
        acc += num / np.maximum(den, 1e-5) * w
        ws += w
    return np.where((a > 0.5)[..., None], rgb, np.where(ws > 0, acc / np.maximum(ws, 1e-5), 0))


def leaves():
    rng = random.Random(77)
    cs = cells(rng)
    cs.update(old_cells(rng))
    A = np.zeros((2048, 2048, 4), np.float32)
    N = np.zeros((2048, 2048, 2), np.float32)
    for i, c in cs.items():
        rgb, nn = dilate(c.rgb, c.a), dilate(c.n, c.a)
        dn = lambda x: x.reshape(CELL, 2, CELL, 2, -1).mean((1, 3))  # noqa: E731
        y, x = (i // 4) * CELL, (i % 4) * CELL
        A[y:y + CELL, x:x + CELL, :3] = dn(rgb)
        A[y:y + CELL, x:x + CELL, 3] = dn(c.a[..., None])[..., 0]
        N[y:y + CELL, x:x + CELL] = dn(nn)
        # clear rim against bleeding between cells
        for e in (slice(0, 3), slice(CELL - 3, CELL)):
            A[y:y + CELL, x:x + CELL, 3][e] *= 0 if i not in (11, 12, 14) else 1
    Image.fromarray((np.clip(A, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'leaves.webp'), 'WEBP', quality=84, alpha_quality=90, method=6)
    N = np.clip(N.reshape(1024, 2, 1024, 2, 2).mean((1, 3)), -0.85, 0.85)
    z = np.sqrt(np.clip(1 - (N ** 2).sum(-1), 0.05, 1))
    # image y points down, texture v up
    n8 = np.dstack([N[..., 0], -N[..., 1], z]) * 0.5 + 0.5
    Image.fromarray((np.clip(n8, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB').save(os.path.join(OUT, 'leaves_n.webp'), 'WEBP', quality=82, method=6)
    for i, c in cs.items():
        m = c.a > 0.5
        print(i, 'cover %.2f' % m.mean(), 'mean', (c.rgb[m].mean(0) * 255).astype(int))


def bark():
    P = lambda s, k: glob.glob(os.path.join(ACG, s, '*_' + k + '.jpg'))[0]  # noqa: E731
    ph = os.path.join(ba.PH, 'palm_tree_bark')
    cols = [  # (colour, normal, mean sRGB luminance, saturation)
        (P(BARKS[0], 'Color'), P(BARKS[0], 'NormalGL'), 104, 0.55), (P(BARKS[1], 'Color'), P(BARKS[1], 'NormalGL'), 120, 0.3),
        (ph + '/Diffuse_1k.jpg', ph + '/nor_gl_1k.jpg', 132, 0.6), (P(BARKS[2], 'Color'), P(BARKS[2], 'NormalGL'), 118, 0.4)]
    D, M = Image.new('RGB', (2048, 1024)), Image.new('RGB', (2048, 1024))
    for i, (cf, nf, tgt, sat) in enumerate(cols):
        a = (np.asarray(Image.open(cf).convert('RGB').resize((512, 1024), Image.LANCZOS)).astype(np.float32) / 255) ** 2.2
        l = a @ LUM
        low = ndimage.gaussian_filter(l, 90, mode='wrap')
        a = a / np.maximum(low, 1e-3)[..., None] * (tgt / 255) ** 2.2
        l = (a @ LUM)[..., None]
        a = l + (a - l) * sat
        D.paste(Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)), (i * 512, 0))
        M.paste(Image.open(nf).convert('RGB').resize((512, 1024), Image.LANCZOS), (i * 512, 0))
    D.save(os.path.join(OUT, 'bark.jpg'), quality=82)
    M.save(os.path.join(OUT, 'bark_n.jpg'), quality=82)


BARKS = ('Bark001', 'Bark007', 'Bark006')  # rough, smooth, mottled

if __name__ == '__main__':
    leaves()
    bark()
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB')
