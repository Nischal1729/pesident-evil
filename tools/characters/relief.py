"""Step 2c (called by pack.mjs): folds and seams of the clothes shaded into the colour map.

    python relief.py <body dir> <out.png>

The avatars keep their folds in the normal map only, so in flat light the clothes go flat. Here the valleys of that map darken and the
ridges fade a little, at three sizes (stitching, creases, folds), inside each piece of the atlas. Skin and prints are left alone.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi


def main(d, out):
    im = Image.open(os.path.join(d, 'color.png')).convert('RGBA')
    c = np.asarray(im, np.float32) / 255
    R = c.shape[0]
    nim = Image.open(os.path.join(d, 'nrm.png')).convert('RGB')
    n = np.asarray(nim if nim.size[0] == R else nim.resize((R, R), Image.BICUBIC), np.float32) / 255 * 2 - 1
    m = np.asarray(Image.open(os.path.join(d, 'mask.png')).convert('RGB').resize((R, R), Image.BILINEAR), np.float32) / 255
    meta = json.load(open(os.path.join(d, 'meta.json')))
    raw = open(os.path.join(d, 'geo.bin'), 'rb').read()
    get = lambda k, t, w: np.frombuffer(raw, t, meta['geo'][k][1] // np.dtype(t).itemsize, meta['geo'][k][0]).reshape(-1, w)
    uv, tris, reg = get('uv', np.float32, 2), get('tris', np.uint32, 3), get('reg', np.uint8, 1)[:, 0]
    # ---- where the pieces of cloth lie in the atlas
    isl = Image.new('L', (R, R), 0)
    dr = ImageDraw.Draw(isl)
    for t in tris[np.isin(reg[tris[:, 0]], (0, 1, 4))]:
        dr.polygon([(float(uv[v, 0]) * R - 0.5, float(uv[v, 1]) * R - 0.5) for v in t], fill=255)
    isl = np.asarray(isl) > 0
    if isl.sum() < 1000:
        im.save(out)
        return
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


main(sys.argv[1], sys.argv[2])
