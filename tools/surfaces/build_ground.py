"""
Packs the shared ground textures used by src/world/surfaces/* from CC0 sources (ambientCG, Poly Haven).

  python tools/surfaces/build_ground.py <dir with unzipped ambientCG 2K-JPG sets>      (needs pillow, numpy, scipy)

Outputs in public/textures/surf/ (RGB JPEGs without chroma transform: three independent data channels each):
  asphalt.jpg   R = luminance (mean 0.5), GB = normal xy (OpenGL)          ambientCG Asphalt031
  concrete.jpg  same packing, fine cast concrete / plaster grain            ambientCG Concrete034
  grunge.jpg    R = crack network, G = mottled stain, B = scuffs / streaks  ambientCG Asphalt026C, Poly Haven concrete_floor_02, aerial_asphalt_01
"""
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = sys.argv[1]
OUT = os.path.join(ROOT, 'public', 'textures', 'surf')
os.makedirs(OUT, exist_ok=True)


def load(p, size=None, mode='RGB'):
    im = Image.open(p).convert(mode)
    if size:
        im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, dtype=np.float32) / 255.0


def acg(name, kind, size=None, mode='RGB', res='2K'):
    return load(os.path.join(SRC, name, f'{name}_{res}-JPG_{kind}.jpg'), size, mode)


def save(name, rgb, q=86):
    a = np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8)
    p = os.path.join(OUT, name)
    Image.fromarray(a).save(p, quality=q, subsampling=0, keep_rgb=True)
    print(name, a.shape, os.path.getsize(p) // 1024, 'KB', 'mean', a.reshape(-1, 3).mean(0).round(1), 'std', a.reshape(-1, 3).std(0).round(1))


def lum(c):
    return c @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)


def flat(l, sigma, strength=1.0):
    """Remove low frequencies (they would repeat visibly) and centre on 0.5, wrapping at the borders."""
    lo = ndimage.gaussian_filter(l, sigma, mode='wrap')
    return l / (lo * strength + l.mean() * (1 - strength)) * 0.5


def norm01(x, lo=1, hi=99):
    a, b = np.percentile(x, [lo, hi])
    return np.clip((x - a) / (b - a), 0, 1)


# ---- grain textures: luminance + normal in one fetch
for out, src, res, size, sig, gain in [('asphalt.jpg', 'Asphalt031', '2K', 1024, 90, 1.0), ('concrete.jpg', 'Concrete034', '1K', 1024, 60, 1.6)]:
    c = lum(acg(src, 'Color', size, res=res))
    n = acg(src, 'NormalGL', size, res=res)
    l = flat(c, sig)
    l = 0.5 + (l - 0.5) * gain
    save(out, np.dstack([l, n[..., 0] - n[..., 0].mean() + 0.5, n[..., 1] - n[..., 1].mean() + 0.5]))

# ---- grunge
S = 1024
d = acg('Asphalt026C', 'Displacement', S, 'L')
lo = ndimage.gaussian_filter(d, 14, mode='wrap')
ck = np.clip((lo - d) * 5.0 - 0.18, 0, 1)
# thicken slightly and keep the connected, long cracks strong; the plate edges stay weak (thresholded in the shader)
lab, k = ndimage.label(ck > 0.35, structure=np.ones((3, 3)))
sizes = ndimage.sum(np.ones_like(ck), lab, index=np.arange(k + 1))
big = np.clip(sizes[lab] / 900.0, 0, 1) * (lab > 0)
big = ndimage.gaussian_filter(big, 0.8, mode='wrap')
crack = np.clip(ck * (0.45 + 0.75 * big), 0, 1)

m = lum(load(os.path.join(ROOT, 'public/textures/concrete_floor_02/diff.jpg'), S))
m = m / ndimage.gaussian_filter(m, 160, mode='wrap')
mott = norm01(m, 1, 99)

a = lum(load(os.path.join(ROOT, 'public/textures/aerial_asphalt_01/diff.jpg'), S))
a = a / ndimage.gaussian_filter(a, 70, mode='wrap')
a = ndimage.gaussian_filter(a, 1.0, mode='wrap')
scuff = np.clip((1.0 - a) * 4.0, 0, 1)
save('grunge.jpg', np.dstack([crack, mott, scuff]), 84)

# turf.jpg: the colour of mown grass, linear light flattened so it tiles without patches (ambientCG Grass004)
s = acg('Grass004', 'Color', 1024)
lin = np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
low = np.stack([ndimage.gaussian_filter(lin[..., c], 40, mode='wrap') for c in range(3)], -1)
lin = np.clip(lin / low * lin.reshape(-1, 3).mean(0), 0, 1)
o = np.where(lin <= .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055)
Image.fromarray((o * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, 'turf.jpg'), quality=84)
