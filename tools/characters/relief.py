"""Step 2c (called by pack.mjs): folds and seams of the clothes shaded into the colour map, and the features of the face brought out.

    python relief.py <body dir> <colour out.png> <mask out.png> <normal and roughness out.png>

The avatars keep their folds in the normal map only, so in flat light the clothes go flat. Here the valleys of that map darken and the
ridges fade a little, at three sizes (stitching, creases, folds), inside each piece of the atlas. Prints are left alone.

`face`: brows and beards were painted on pale skin; multiplied with a brown one they turn into light brown smudges. They are filed under hair
in the mask, so that they take the colour of the hair. Lips lose the painted gloss, lids and lashes get darker, blemishes stay visible.
Cheeks, nose and ears are redder than the forehead, jaws of men a little darker, everyone has other moles, and where skin is oily
(forehead, nose, cheekbones, chin, lips) the roughness (blue of the normal map) goes down.
"""
import json
import os
import sys
import zlib

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi


# prints that must not be in the game (a known arcade character, a foreign flag and police seal, a lettered tattoo): box in a 1024 atlas, what comes instead
EMBLEMS = {
    'z_tee': [((244, 444, 378, 576), 'chai'), ((338, 668, 414, 724), None), ((60, 358, 92, 430), 'skin')],
    's_guard': [((646, 530, 704, 589), 'tag'), ((863, 688, 922, 729), 'tag')],
}


def emblems(c, m, id):
    """Takes prints off (the cloth beside them goes on underneath) and puts our own there."""
    R = c.shape[0]
    k = R / 1024
    for box, new in EMBLEMS.get(id, []):
        x0, y0, x1, y1 = (int(round(q * k)) for q in box)
        hole = np.zeros((R, R), np.float32)
        hole[y0:y1, x0:x1] = 1
        near = np.zeros((R, R), np.float32)
        near[max(0, y0 - 14):y1 + 14, max(0, x0 - 14):x1 + 14] = 1
        near -= hole
        l = c[..., :3].mean(2)
        near *= np.abs(l - np.median(l[near > 0.5])) < 0.11 # not what lies beyond the hem
        w = np.maximum(ndi.gaussian_filter(near, 22), 1e-5)
        fill = np.stack([ndi.gaussian_filter(near * c[..., q], 22) / w for q in range(3)], -1)
        g = np.random.default_rng(3).standard_normal((R, R))
        fill = fill * (1 + 0.022 * ndi.gaussian_filter(g, 0.7) / 0.4)[..., None]
        soft = np.clip(ndi.gaussian_filter(ndi.maximum_filter(hole, 3), 1.2), 0, 1)[..., None]
        c[..., :3] = c[..., :3] * (1 - soft) + np.clip(fill, 0, 1) * soft
        if new != 'skin':
            m[..., 0] = np.maximum(m[..., 0], soft[..., 0])
        if new in (None, 'skin'):
            continue
        S, w_, h_ = 6, x1 - x0, y1 - y0
        ink, bg = Image.new('L', (w_ * S, h_ * S), 0), Image.new('L', (w_ * S, h_ * S), 0)
        d, b = ImageDraw.Draw(ink), ImageDraw.Draw(bg)
        W, H = w_ * S, h_ * S

        def text(t, y, size, bold=0):
            f = ImageFont.load_default(size)
            a = d.textbbox((0, 0), t, font=f)
            d.text(((W - a[2] + a[0]) / 2 - a[0], y), t, font=f, fill=255, stroke_width=bold)
        if new == 'chai': # a glass of tea
            t = int(W * 0.022)
            gx, gy, gw, gh = W * 0.36, H * 0.24, W * 0.28, H * 0.38
            d.polygon([(gx, gy), (gx + gw, gy), (gx + gw * 0.84, gy + gh), (gx + gw * 0.16, gy + gh)], outline=255, width=t)
            d.polygon([(gx + gw * 0.05, gy + gh * 0.22), (gx + gw * 0.95, gy + gh * 0.22), (gx + gw * 0.83, gy + gh * 0.95), (gx + gw * 0.17, gy + gh * 0.95)], fill=205)
            for i in range(1, 5): # the flutes of the glass
                q = i / 5
                d.line([(gx + gw * (0.10 + 0.80 * q), gy + gh * 0.45), (gx + gw * (0.19 + 0.62 * q), gy + gh * 0.93)], fill=0, width=t // 2)
            for i in range(3):
                x = gx + gw * (0.24 + 0.26 * i)
                d.line([(x + np.sin(a * 5 + i) * W * 0.018, gy - H * (0.03 + 0.16 * a)) for a in np.linspace(0, 1, 24)], fill=255, width=int(t * 0.8), joint='curve')
            text('CUTTING CHAI', H * 0.66, int(W * 0.125), 3)
            text('4 AM, HOSTEL GATE', H * 0.80, int(W * 0.085), 2)
            colour = np.array([0.93, 0.91, 0.86])
        else: # a woven tag
            b.rounded_rectangle([W * 0.04, H * 0.30, W * 0.96, H * 0.70], radius=int(H * 0.05), fill=255)
            d.rounded_rectangle([W * 0.07, H * 0.335, W * 0.93, H * 0.665], radius=int(H * 0.04), outline=255, width=int(W * 0.018))
            text('SECURITY', H * 0.5 - W * 0.085, int(W * 0.145))
            colour = np.array([0.88, 0.86, 0.78])
        for lay, col in ((bg, np.array([0.10, 0.13, 0.22])), (ink, colour)):
            a = np.zeros((R, R), np.float32)
            a[y0:y1, x0:x1] = np.asarray(lay.resize((w_, h_), Image.LANCZOS), np.float32) / 255
            if new == 'chai':
                a *= np.clip(0.93 + 0.10 * g, 0.55, 1) # worn by the wash
            shade = np.clip(fill.mean(2) / max(float(fill[y0:y1, x0:x1].mean()), 0.05), 0.7, 1.2)
            c[..., :3] = c[..., :3] * (1 - a[..., None]) + np.clip(col * shade[..., None], 0, 1) * a[..., None]
            m[..., 0] *= 1 - a


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def positions(P, uv, T, R):
    """Where on the body (metres) every texel of the triangles T lies."""
    pos, ok = np.zeros((R, R, 3), np.float32), np.zeros((R, R), bool)
    for t in T:
        p = uv[t] * R - 0.5
        lo, hi = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0), np.minimum(np.ceil(p.max(0)).astype(int) + 2, R)
        if (hi <= lo).any():
            continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1]))
        k = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(k) < 1e-9:
            continue
        a = ((p[1, 1] - p[2, 1]) * (X - p[2, 0]) + (p[2, 0] - p[1, 0]) * (Y - p[2, 1])) / k
        b = ((p[2, 1] - p[0, 1]) * (X - p[2, 0]) + (p[0, 0] - p[2, 0]) * (Y - p[2, 1])) / k
        m = (a > -0.15) & (b > -0.15) & (a + b < 1.15)
        pos[Y[m], X[m]] = a[m][:, None] * P[t[0]] + b[m][:, None] * P[t[1]] + (1 - a - b)[m][:, None] * P[t[2]]
        ok[Y[m], X[m]] = True
    return pos, ok


def face(c, m, P, uv, tris, reg, meta):
    """c: colour map (sRGB), m: mask at the same size; both are changed in place. Returns how oily the skin is."""
    e = P[(reg == 5) & (P[:, 0] > 0)]
    if not len(e):
        return np.zeros(c.shape[:2], np.float32)
    ex, ey, ez = (e[:, 0].min() + e[:, 0].max()) / 2, (e[:, 1].min() + e[:, 1].max()) / 2, e[:, 2].mean()
    R = c.shape[0]
    pos, ok = positions(P, uv, tris[reg[tris[:, 0]] == 3], R)
    u, v, z = np.abs(pos[..., 0]) * 1000, (pos[..., 1] - ey) * 1000, (pos[..., 2] - ez) * 1000 # millimetres from the line of the eyes
    front = ok & (z > -60) & (v > -125) & (v < 95) & (u < 75)
    skin = front * m[..., 1] * smooth(-125, -112, v) * smooth(92, 60, v) * smooth(-58, -36, z) # (no visible edge)
    lum = c[..., :3].mean(2)
    # the skin round every point: a blur in which bright texels count more, so that hair and shadows do not pull it down
    w = skin * np.clip(lum, 0.05, 1) ** 5
    k = np.maximum(ndi.gaussian_filter(w, 16), 1e-6)
    ref = np.stack([ndi.gaussian_filter(w * c[..., q], 16) / k for q in range(3)], -1)
    rl = np.maximum(ref.mean(2), 0.05)
    dark = np.clip(1 - lum / rl, 0, 1) * smooth(0.05, 0.3, ndi.gaussian_filter(m[..., 1] * ok, 6)) # (old painted hair is not a brow)
    inf = meta['kind'] == 'infected'
    # ---- lids and lashes: what is dark there gets darker
    lid = smooth(23, 17, np.abs(u - ex * 1000)) * smooth(-10, -6, v) * smooth(11, 7, v) * front
    # ---- blemishes and shades of the skin a little stronger
    gain = 1 + skin * (0.30 + 0.75 * lid)
    c[..., :3] = np.where((skin > 0.05)[..., None], np.clip(ref * np.clip(c[..., :3] / np.maximum(ref, 0.05), 0.02, 2) ** gain[..., None], 0, 1), c[..., :3])
    # ---- shadows of the old painted hair and cap on the forehead go
    if not inf:
        mid = (skin > 0.95) & (u < 24) & (v > 28) & (v < 42)
        if mid.sum() > 20:
            tone = np.percentile(c[..., :3][mid], 60, axis=0)
            k2 = np.maximum(ndi.gaussian_filter(skin.astype(np.float32), 5), 1e-3)
            soft = np.stack([ndi.gaussian_filter(skin * c[..., q], 5) / k2 for q in range(3)], -1)
            top = ok & (z > -75) & (v > -8) & (v < 95)
            w2 = (np.maximum(smooth(27, 36, v), smooth(50, 58, u) * smooth(-6, 8, v)) * top * np.clip((tone.mean() - soft.mean(2)) / 0.03, 0, 1) * smooth(0.1, 0.45, m[..., 1]))[..., None]
            c[..., :3] = c[..., :3] * (1 - w2) + np.clip(tone * np.clip(c[..., :3] / np.maximum(soft, 0.05), 0.95, 1.04), 0, 1) * w2
    # ---- zones of the skin (living people; the dead lose theirs in the shader)
    blob = lambda x, y, sx, sy: np.exp(-((u - x) / sx) ** 2 - ((v - y) / sy) ** 2) * front
    rng = np.random.default_rng(zlib.crc32(meta['id'].encode()))
    if not inf:
        red_ = np.clip(blob(0, -32, 13, 12) * 0.9 + blob(38, -28, 17, 15) * 0.7 + skin * smooth(58, 66, u) * 0.5, 0, 1)[..., None]
        yellow = blob(0, 38, 50, 18)[..., None]
        zone = (1 + red_ * np.array([0.008, -0.026, -0.022])) * (1 + yellow * np.array([0.0, 0.004, -0.035]))
        # round the eyes the skin is thinner and darker
        zone = zone * (1 - (blob(32, -9, 17, 6) * 0.9 + blob(31, 9, 19, 6) * 0.6)[..., None] * np.array([0.085, 0.105, 0.085]))
        if not meta['female']: # shaven, but not this morning
            jaw = np.clip(smooth(-34, -84, v + 14 * smooth(40, 62, u)) * np.maximum(smooth(16, 34, u), smooth(-76, -90, v)) + blob(12, -55, 14, 5) * 0.7, 0, 1) * smooth(-125, -108, v)
            dots = ndi.gaussian_filter(rng.random((R, R)), 0.6)
            dots = np.clip((dots - dots.mean()) / dots.std() * 0.2 + 0.85, 0.3, 1.4)
            zone = zone * (1 - (jaw * dots * rng.uniform(0.12, 0.24))[..., None] * np.array([1.0, 0.90, 0.72]))
        mott = ndi.gaussian_filter(rng.standard_normal((R, R)), 3)
        zone = zone * (1 + (mott / mott.std() * 0.013)[..., None] * np.array([0.6, 1.0, 1.0]))
        c[..., :3] = np.clip(c[..., :3] * (1 + (zone - 1) * skin[..., None]), 0, 1)
        ys, xs = np.nonzero((skin > 0.9) & (z > -25) & (v < 40) & (v > -100) & (np.abs(v) > 14))
        for i in rng.integers(0, len(ys), rng.integers(2, 6)):
            d2 = (np.arange(R)[:, None] - ys[i]) ** 2 + (np.arange(R)[None] - xs[i]) ** 2
            spot = np.exp(-d2 / rng.uniform(0.35, 0.9)) * rng.uniform(0.3, 0.6)
            c[..., :3] *= 1 - spot[..., None] * np.array([0.75, 0.9, 1.0])
    # ---- brows
    low = np.where(u < 20, 9.0, 8.5) if meta['female'] else np.where(u < 20, 6.0, 8.0)
    brow = smooth(3, 8, u) * smooth(66, 58, u) * smooth(low, low + 3, v) * smooth(29, 24, v) * (smooth(0.10, 0.30, dark) * 0.9 if meta['female'] else smooth(0.07, 0.24, dark)) * front
    hair = brow
    # ---- lips: redder than the skin round them
    red = lambda q: (q[..., 0] - q[..., 1]) / np.maximum(q[..., 0] + q[..., 1], 0.05)
    # (from the smoothed map: single texels are noisy)
    lip = smooth(30, 24, u) * smooth(-88, -82, v) * smooth(-52, -57, v) * smooth(0.012, 0.045, ndi.gaussian_filter(red(c) - red(ref), 0.8)) * front
    lip = np.clip(ndi.gaussian_filter(lip, 0.8) * 1.15, 0, 1)
    if not meta['female'] and not inf: # (under their mouths it is blood)
        beard = np.where(u < 16, smooth(-51, -55, v), smooth(-42, -50, v)) * smooth(0.16, 0.40, dark) * (1 - lip) * front
        hair = np.maximum(hair, beard)
    if not inf:
        l2 = np.minimum(c[..., :3].mean(2), rl * 0.92)[..., None] / np.maximum(c[..., :3].mean(2), 0.05)[..., None]
        c[..., :3] = c[..., :3] * (1 - lip[..., None]) + c[..., :3] * l2 * np.array([0.90, 0.78, 0.78] if meta['female'] else [0.90, 0.80, 0.79]) * lip[..., None]
    # hair in the mask, and a middling grey in the colour under it (the tint makes it dark)
    c[..., :3] = c[..., :3] * (1 - hair[..., None]) + (0.62 - 0.35 * dark[..., None]) * hair[..., None]
    m[..., 0] = np.maximum(m[..., 0], hair)
    m[..., 1] = np.minimum(m[..., 1], 1 - hair)
    oil = np.clip(blob(0, 40, 34, 14) * 0.75 + blob(0, -14, 7, 24) * 0.8 + blob(0, -35, 11, 9) * 0.9 + blob(38, -15, 15, 8) * 0.75 + blob(0, -97, 14, 10) * 0.5, 0, 1)
    oil = np.maximum(oil * skin, lip * 0.4)
    print('  face: brows', int((brow > 0.5).sum()), 'hair', int((hair > 0.5).sum()), 'lips', int((lip > 0.5).sum()), 'texels')
    return oil * (1 - hair)


def close_up(c, m, nr, P, uv, tris, reg, meta, d):
    """Survivors: what facemap.py painted for the close-up goes into the atlas too, small: from further away it is the same face. The rest of the
    skin of the head (ears, neck, scalp) gets the even tone of it: these heads were photographed in different light."""
    f, fits = os.path.join(d, 'face.png'), os.path.join(os.path.dirname(os.path.abspath(__file__)), 'facemap.json')
    if meta['kind'] == 'infected' or not os.path.exists(f):
        return
    R = c.shape[0]
    a = np.asarray(Image.open(f), np.float32) / 255
    fit = json.load(open(fits))[meta['id']]
    K = a.shape[1]
    lin = lambda q: np.where(q <= 0.04045, q / 12.92, ((np.maximum(q, 0) + 0.055) / 1.055) ** 2.4)
    srgb = lambda q: np.where(q <= 0.0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - 0.055)
    pos, ok = positions(P, uv, tris[reg[tris[:, 0]] == 3], R)
    e = P[(reg == 5) & (P[:, 0] > 0)]
    ey = (e[:, 1].min() + e[:, 1].max()) / 2
    # ---- even tone
    w = (m[..., 1] * ok).astype(np.float32)
    L = lin(c[..., :3])
    k = np.maximum(ndi.gaussian_filter(w, 14), 1e-4)
    low = np.stack([ndi.gaussian_filter(w * L[..., q], 14) / k for q in range(3)], -1)
    warm = smooth(0.064, 0.072, np.abs(pos[..., 0]))[..., None]
    tone = 0.5 * np.array([0.95, 0.925, 0.90]) * (1 + warm * np.array([0.04, -0.06, -0.08])) * (1 - 0.15 * smooth(-0.095, -0.125, pos[..., 1] - ey))[..., None]
    ev = np.clip(L * np.clip(tone / np.maximum(low, 0.02), 0.3, 3), 0, 1)
    c[..., :3] = np.where(ok[..., None], c[..., :3] * (1 - w[..., None]) + srgb(ev) * w[..., None], c[..., :3])
    # ---- the face
    yy, xx = np.mgrid[0:R, 0:R].astype(np.float32)
    x, y = ((xx + 0.5) / R * fit[0] + fit[1]) * K - 0.5, ((yy + 0.5) / R * fit[2] + fit[3]) * K - 0.5
    inside = ok & (x > 0) & (x < K - 1) & (y > 0) & (y < K - 1)
    s = fit[0] * K / R / 2.4
    hi = np.concatenate([lin(a[:K, :, :3]), a[:K, :, 3:]], -1)
    get = lambda q: np.stack([ndi.map_coordinates(ndi.gaussian_filter(q[..., i], s), [y, x], order=1, mode='nearest') for i in range(q.shape[2])], -1)
    hi, lo = get(hi), get(a[K:])
    t = (lo[..., 3] * inside)[..., None]
    c[..., :3] = np.clip(c[..., :3] * (1 - t) + srgb(hi[..., :3]) * t, 0, 1)
    m[..., 0] = m[..., 0] * (1 - t[..., 0]) + hi[..., 3] * t[..., 0]
    m[..., 1] = m[..., 1] * (1 - t[..., 0]) + (1 - hi[..., 3]) * t[..., 0]
    nr[:] = nr * (1 - t) + lo[..., :3] * 255 * t


def main(d, out, mout, nout):
    im = Image.open(os.path.join(d, 'color.png')).convert('RGBA')
    c = np.asarray(im, np.float32) / 255
    R = c.shape[0]
    nim = Image.open(os.path.join(d, 'nrm.png')).convert('RGB')
    n = np.asarray(nim if nim.size[0] == R else nim.resize((R, R), Image.BICUBIC), np.float32) / 255 * 2 - 1
    m = np.asarray(Image.open(os.path.join(d, 'mask.png')).convert('RGB').resize((R, R), Image.BILINEAR), np.float32) / 255
    meta = json.load(open(os.path.join(d, 'meta.json')))
    raw = open(os.path.join(d, 'geo.bin'), 'rb').read()
    get = lambda k, t, w: np.frombuffer(raw, t, meta['geo'][k][1] // np.dtype(t).itemsize, meta['geo'][k][0]).reshape(-1, w)
    P = get('pos', np.float32, 3)
    uv, tris, reg = get('uv', np.float32, 2), get('tris', np.uint32, 3), get('reg', np.uint8, 1)[:, 0]
    # ---- where the pieces of cloth lie in the atlas
    isl = Image.new('L', (R, R), 0)
    dr = ImageDraw.Draw(isl)
    for t in tris[np.isin(reg[tris[:, 0]], (0, 1, 4))]:
        dr.polygon([(float(uv[v, 0]) * R - 0.5, float(uv[v, 1]) * R - 0.5) for v in t], fill=255)
    isl = np.asarray(isl) > 0
    mask = Image.open(os.path.join(d, 'mask.png')).convert('RGB')
    full = m.copy()
    emblems(c, full, meta['id'])
    oil = face(c, full, P, uv, tris, reg, meta)
    nr = np.asarray(nim, np.float32).copy()
    oil = np.asarray(Image.fromarray(oil.astype(np.float32)).resize(nim.size, Image.BILINEAR))
    nr[..., 2] -= oil * 0.27 * 255
    close_up(c, full, nr, P, uv, tris, reg, meta, d)
    Image.fromarray((np.clip(nr, 0, 255) + 0.5).astype(np.uint8)).save(nout)
    # (only what changed goes back into the mask, at its own size)
    size = mask.size[0]
    small = np.asarray(mask, np.float32) / 255
    diff = (full - m).reshape(size, R // size, size, R // size, 3).mean((1, 3))
    Image.fromarray((np.clip(small + diff, 0, 1) * 255 + 0.5).astype(np.uint8)).save(mout)
    inside = isl.astype(np.float32)
    lum = c[..., :3].mean(2)

    def shade(flip):
        ny = -n[..., 1] if flip else n[..., 1]
        s = 0
        for sig, w in ((0.8, 0.35), (2.2, 0.9), (6.0, 1.7)):
            k = np.maximum(ndi.gaussian_filter(inside, sig), 1e-3)
            x, y = (ndi.gaussian_filter(q * inside, sig) / k for q in (n[..., 0], ny))
            s = s + w * (np.gradient(x, axis=1) - np.gradient(y, axis=0)) * np.sqrt(sig)
        return s

    deep = ndi.binary_erosion(isl, iterations=3)
    # the painted maps darken in the valleys too: which way up the normals are follows from that
    hp = lum - ndi.gaussian_filter(lum, 12)
    best = [shade(False), shade(True)]
    cor = [np.corrcoef(hp[deep], np.clip(q[deep], -1, 1))[0, 1] for q in best]
    s = best[int(np.argmax(cor))]
    ref = float(np.percentile(np.abs(s[deep]), 90))
    s = np.tanh(s / max(ref, 0.26) * 0.8) # flat maps stay flat
    f = np.where(s < 0, 1 + 0.31 * s, 1 + 0.12 * s)
    # the edge of a piece has no neighbour to compare with: it takes what lies just inside
    i = ndi.distance_transform_edt(~deep, return_distances=False, return_indices=True)
    f = ndi.gaussian_filter(f[i[0], i[1]], 0.5)
    cloth = np.clip((m[..., 0] - 0.35) / 0.4, 0, 1) * np.clip(1 - ndi.distance_transform_edt(~isl) / 12, 0, 1)
    f = 1 + (f - 1) * cloth
    c[..., :3] = np.clip(c[..., :3] * f[..., None], 0, 1)
    Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(out)
    print(os.path.basename(d.rstrip('/')), 'folds shaded, normals', 'y down' if np.argmax(cor) else 'y up', [round(float(q), 2) for q in cor], 'depth', round(ref, 2))


main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
