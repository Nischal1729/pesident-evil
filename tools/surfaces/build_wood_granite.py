"""Photographed grain for timber and granite, packed as ratios (0.5 = the mean, so the vertex colour stays the albedo):
  public/textures/surf/wood.jpg    R knotty pine boards (ambientCG WoodFloor040)  G fine veneer (Wood058)  B parquet strips (WoodFloor051); grain runs up (v)
  public/textures/surf/chips.jpg   R coarse salt-and-pepper granite (ambientCG Granite002A)  G the same finer and calmer  B veins of white marble (Marble012)
All sources are CC0. Usage: python -I build_wood_granite.py <folder with one sub-folder per ambientCG asset, 1K-JPG>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, zoom

src = Path(sys.argv[1]); out = Path(__file__).resolve().parents[2] / 'public/textures/surf'

def lum(name):
    a = np.asarray(Image.open(src / name / f'{name}_1K-JPG_Color.jpg').convert('RGB')).astype(np.float64) / 255
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    return a @ np.array([0.2126, 0.7152, 0.0722])

def ratio(a, flat):  # divide by the wide mean: no stains that would show as a repeat
    r = a / gaussian_filter(a, flat, mode='wrap'); return r / r.mean()

def put(r, top=2.0):  # 0..top -> sRGB-free 8 bit
    return np.clip(r / top, 0, 1)

# --- wood
pine = lum('WoodFloor040'); pine = pine / gaussian_filter(pine, (60, 10), mode='wrap'); pine /= pine.mean()
boards = lum('WoodFloor040'); W = boards.shape[0] // 16
strip = gaussian_filter1d(boards, 90, axis=0, mode='wrap'); strip = strip / gaussian_filter1d(strip, 90, axis=1, mode='wrap')
pine = np.where(pine < 1, pine ** 1.5, 1 + (pine - 1) * 0.6) * (1 + (strip - 1) * 0.5)
veneer = ratio(lum('Wood058'), (70, 30)); veneer = 1 + (veneer - 1) * 0.9
parq = np.rot90(lum('WoodFloor051')); parq = ratio(parq, 120); parq = 1 + (parq - 1) * 0.8
img = np.stack([put(pine / pine.mean()), put(veneer / veneer.mean()), put(parq / parq.mean())], -1)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(out / 'wood.jpg', quality=80, subsampling=0, keep_rgb=True)

# --- granite: crystals with crisp borders, black and white pulled apart
g = ratio(lum('Granite002A'), 24)
t = np.argsort(np.argsort(g.ravel())).reshape(g.shape) / g.size  # rank: the share of dark and light crystals is ours to choose
def tones(t, pts): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
coarse = tones(t, [(0, 0.10), (0.2, 0.2), (0.34, 0.42), (0.5, 0.92), (0.72, 1.45), (1, 1.95)])
half = np.tile(zoom(gaussian_filter(g, 0.7, mode='wrap'), 0.5, order=1, mode='grid-wrap', grid_mode=True), (2, 2)); th = np.argsort(np.argsort(half.ravel())).reshape(half.shape) / half.size
fine = tones(th, [(0, 0.3), (0.16, 0.55), (0.35, 0.9), (0.7, 1.15), (1, 1.5)])
m = ratio(lum('Marble012'), 90); m = gaussian_filter(m, 1.0, mode='wrap') * 0.45 + gaussian_filter(m, 5, mode='wrap') * 0.55  # soft clouds with a fine vein in them
marble = np.where(m < 1, 1 - (1 - m) * 1.15, 1 + (m - 1) * 0.5)
img = np.stack([put(coarse / coarse.mean()), put(fine / fine.mean()), put(marble / marble.mean())], -1)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(out / 'chips.jpg', quality=78, subsampling=0, keep_rgb=True)
for n in ('wood', 'chips'): print(n, (out / f'{n}.jpg').stat().st_size // 1024, 'KB')
