"""
Element helpers for tools/trees/build_leaves.py: cutting leaves out of the Poly Haven sheets (CC0, fetched by
tools/trees/download.sh into tools/trees/_downloads), placing them, and the fountain-grass / plume / fern cells.
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DL = os.path.join(ROOT, 'tools', 'trees', '_downloads')
PH = os.path.join(DL, 'ph')
OUT = os.path.join(ROOT, 'public', 'textures', 'foliage')
os.makedirs(OUT, exist_ok=True)

CELL = 512
SS = 2  # supersampling for composition
C = CELL * SS


def rgba(diff, alpha):
    c = np.asarray(Image.open(os.path.join(PH, diff)).convert('RGB'), dtype=np.float32) / 255.0
    a = np.asarray(Image.open(os.path.join(PH, alpha)).convert('L'), dtype=np.float32) / 255.0
    return np.dstack([c, a])


SRC = {
    'jac': ('jacaranda_tree/leaves_diff_1k.jpg', 'jacaranda_tree/leaves_alpha_1k.jpg'),
    'small': ('tree_small_02/leaves_diff_1k.jpg', 'tree_small_02/leaves_alpha_1k.jpg'),
    'island': ('island_tree_01/leaves_diff_1k.jpg', 'island_tree_01/leaves_alpha_1k.jpg'),
    'pachira': ('pachira_aquatica_01/leaves_diff_1k.jpg', 'pachira_aquatica_01/leaves_alpha_1k.jpg'),
    'bermuda': ('grass_bermuda_01/Diffuse_1k.jpg', 'grass_bermuda_01/Alpha_1k.jpg'),
    'gm2': ('grass_medium_02/Diffuse_1k.jpg', 'grass_medium_02/Alpha_1k.jpg'),
    'shrub4': ('shrub_04/Diffuse_1k.jpg', 'shrub_04/Alpha_1k.jpg'),
    'fern': ('fern_02/Diffuse_1k.jpg', 'fern_02/Alpha_1k.jpg'),
}
_cache = {}


def src(name):
    if name not in _cache:
        img = rgba(*SRC[name])
        lab, n = ndimage.label(img[..., 3] > 0.5)
        _cache[name] = (img, lab, ndimage.find_objects(lab))
    return _cache[name]


def element(name, comp, base='thin', pad=6):
    """Cut one connected component out of a source and rotate it so its base is at the bottom centre, tip up.
    base='thin': the end with less mass is the base (petioles); 'wide': the end with more mass (grass blades)."""
    img, lab, objs = src(name)
    sl = objs[comp]
    y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
    y0 = max(0, y0 - pad); x0 = max(0, x0 - pad); y1 = min(img.shape[0], y1 + pad); x1 = min(img.shape[1], x1 + pad)
    crop = img[y0:y1, x0:x1].copy()
    mask = (lab[y0:y1, x0:x1] == comp + 1)
    # keep the soft alpha only around this component
    grow = ndimage.binary_dilation(mask, iterations=3)
    crop[..., 3] *= grow
    ys, xs = np.nonzero(mask)
    pts = np.stack([xs, ys], 1).astype(np.float64)
    mu = pts.mean(0)
    cov = np.cov((pts - mu).T)
    w, v = np.linalg.eigh(cov)
    axis = v[:, np.argmax(w)]
    t = (pts - mu) @ axis
    lo, hi = t.min(), t.max()
    span = hi - lo
    m_lo = np.sum(t < lo + span * 0.18)
    m_hi = np.sum(t > hi - span * 0.18)
    base_is_lo = (m_lo < m_hi) if base == 'thin' else (m_lo > m_hi)
    if not base_is_lo:
        axis = -axis
        t = -t
        lo, hi = -hi, -lo
    # tip direction = axis. Rotate so the axis points up (-y in image coords)
    ang = math.degrees(math.atan2(axis[1], axis[0]))  # angle of axis in image coords
    rot = -90 - ang  # rotate so axis -> (0,-1)
    im = Image.fromarray((np.clip(crop, 0, 1) * 255).astype(np.uint8), 'RGBA')
    im = im.rotate(rot, resample=Image.BICUBIC, expand=True)
    a = np.asarray(im)[..., 3]
    ys, xs = np.nonzero(a > 20)
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    return im


def recolor(im, mul=(1, 1, 1), add=(0, 0, 0), sat=1.0, gamma=1.0):
    a = np.asarray(im).astype(np.float32) / 255.0
    rgb = a[..., :3]
    lum = (rgb @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
    rgb = lum + (rgb - lum) * sat
    rgb = np.clip(rgb * np.array(mul, np.float32) + np.array(add, np.float32), 0, 1) ** gamma
    out = np.dstack([rgb, a[..., 3]])
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), 'RGBA')


def hue_to(im, target_rgb, keep=0.35):
    """Push the colours toward a target hue (used for the maroon-leaved trees)."""
    a = np.asarray(im).astype(np.float32) / 255.0
    rgb = a[..., :3]
    lum = (rgb @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
    tgt = np.array(target_rgb, np.float32)
    tl = float(tgt @ np.array([0.299, 0.587, 0.114], np.float32))
    col = tgt / max(tl, 1e-3) * lum
    rgb = rgb * keep + col * (1 - keep)
    return Image.fromarray((np.clip(np.dstack([rgb, a[..., 3]]), 0, 1) * 255).astype(np.uint8), 'RGBA')


def place(canvas, el, anchor, angle, length, squeeze=1.0, flip=False):
    """Draw element `el` (base at bottom centre) with its base at `anchor` (canvas px), rotated `angle` degrees
    clockwise from straight up, scaled so its height is `length` px; `squeeze` scales its width."""
    W, H = el.size
    s = length / H
    sx, sy = s * squeeze * (-1 if flip else 1), s
    th = math.radians(angle)
    ca, sa = math.cos(th), math.sin(th)
    A = np.array([[ca * sx, -sa * sy], [sa * sx, ca * sy]])
    inv = np.linalg.inv(A)
    bx, by = W / 2.0, H
    ax, ay = anchor
    a, b = inv[0]
    d, e = inv[1]
    c = bx - (a * ax + b * ay)
    f = by - (d * ax + e * ay)
    layer = el.transform(canvas.size, Image.AFFINE, (a, b, c, d, e, f), resample=Image.BICUBIC)
    canvas.alpha_composite(layer)


def stem(canvas, pts, width, color):
    d = ImageDraw.Draw(canvas)
    for i in range(1, len(pts)):
        w = max(1, int(round(width * (1 - 0.6 * i / len(pts)))))
        d.line([pts[i - 1], pts[i]], fill=color, width=w)


def new_cell():
    return Image.new('RGBA', (C, C), (0, 0, 0, 0))


def petal_poly(cx, cy, ang, length, width, n=12):
    pts = []
    for i in range(n + 1):
        t = i / n
        r = length * t
        w = width * math.sin(math.pi * min(1.0, t * 1.1)) ** 0.8 * (0.6 + 0.4 * t)
        pts.append((t, r, w))
    poly = []
    ca, sa = math.cos(ang), math.sin(ang)
    for t, r, w in pts:
        poly.append((cx + ca * r - sa * w, cy + sa * r + ca * w))
    for t, r, w in reversed(pts):
        poly.append((cx + ca * r + sa * w, cy + sa * r - ca * w))
    return poly


def flower(d, cx, cy, size, petals, colors, center, rng, spin=0.0, standard=None):
    base = rng.random() * math.tau
    for k in range(petals):
        ang = base + k * math.tau / petals + spin
        col = colors[rng.randrange(len(colors))]
        if standard is not None and k == 0:
            col = standard
        d.polygon(petal_poly(cx, cy, ang, size, size * 0.42), fill=col)
    r = size * 0.18
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=center)


def to_cell(img):
    return img.resize((CELL, CELL), Image.LANCZOS)


def grass_cells(rng, blades, fern):
    # 11 fountain grass clump: many fine arching blades fanning from the base
    c = new_cell()
    for k in range(95):
        ang = rng.gauss(0, 26)
        L = C * rng.uniform(0.6, 0.98) * (1 - abs(ang) / 150)
        tone = rng.random()
        mul = (0.78 + 0.28 * tone, 1.0 + 0.08 * tone, 0.5 + 0.12 * tone)
        place(c, recolor(blades[rng.randrange(len(blades))], mul=mul, sat=1.1), (C / 2 + rng.uniform(-50, 50), C - 4), ang, L, squeeze=rng.uniform(0.3, 0.5), flip=rng.random() < 0.5)
    grass = c
    # 12 fountain grass plumes (bottlebrush spikes on thin arching stalks)
    c = new_cell()
    d = ImageDraw.Draw(c)
    for k in range(8):
        bx = C / 2 + rng.uniform(-70, 70)
        ang = math.radians(rng.gauss(0, 20))
        L = C * rng.uniform(0.72, 0.96)
        pts = []
        for i in range(31):
            t = i / 30
            bend = t * t * 0.45 * (1 if ang > 0 else -1)
            a = ang + bend
            pts.append((bx + math.sin(a) * L * t, C - 4 - math.cos(a) * L * t))
        d.line(pts, fill=(140, 146, 84, 255), width=5)
        pink = rng.random() < 0.2
        for i in range(700):
            t = 0.58 + 0.42 * rng.random()
            j = int(t * 30)
            px, py = pts[j]
            taper = math.sin(math.pi * min(1.0, (t - 0.58) / 0.42 * 0.9 + 0.1))
            bl = rng.uniform(14, 34) * taper
            ba = rng.random() * math.tau
            if pink:
                col = (int(rng.uniform(176, 200)), int(rng.uniform(150, 170)), int(rng.uniform(130, 150)), 255)
            else:
                col = (int(rng.uniform(178, 206)), int(rng.uniform(176, 198)), int(rng.uniform(120, 146)), 255)
            d.line([(px, py), (px + math.cos(ba) * bl, py + math.sin(ba) * bl * 0.8)], fill=col, width=3)
    plume = c
    # 14 fern / cycad fronds (shrub clumps)
    c = new_cell()
    for k in range(5):
        ang = [-38, 36, -12, 14, 0][k]
        place(c, recolor(fern[k % len(fern)], mul=(0.9, 1.05, 0.8), sat=1.1), (C / 2 + (k - 2) * 20, C - 4), ang, C * rng.uniform(0.8, 0.95), squeeze=1.1)
    return grass, plume, c
