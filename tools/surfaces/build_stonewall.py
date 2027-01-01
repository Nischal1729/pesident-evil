"""Rock-faced granite blocks of the compound wall: public/textures/stone_wall_05/{diff,nor,arm}.jpg from Poly Haven "Stone Wall 05" (CC0, 1k JPG, 2.05 m).
The stone is recoloured to the grey of the real wall (#8D8A83, reference/CAMPUS_NOTES.md), the joints to cement. Usage: python -I build_stonewall.py <folder with the three maps>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
src = Path(sys.argv[1]); out = Path(__file__).resolve().parents[2] / 'public/textures/stone_wall_05'; out.mkdir(exist_ok=True)
im = lambda m: Image.open(src / f'stone_wall_05_{m}_1k.jpg').convert('RGB')
a = np.asarray(im('diff')).astype(np.float64) / 255; lin = a ** 2.2
L = lin @ np.array([0.2126, 0.7152, 0.0722]); hue = lin / np.maximum(L, 1e-4)[..., None]
r = L / L.mean()
r = np.where(r < 1, r ** 0.8, 1 + np.tanh((r - 1) * 0.55) * 0.62)   # stones keep their grain, the pale joints come down
c = np.array([0.268, 0.254, 0.228]) * (r / r.mean())[..., None] * (1 + (hue - hue.mean((0, 1))) * 0.35)
Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)).save(out / 'diff.jpg', quality=80, optimize=True)
im('nor_gl').save(out / 'nor.jpg', quality=82, subsampling=0, optimize=True)
im('arm').resize((512, 512), Image.LANCZOS).save(out / 'arm.jpg', quality=82, subsampling=0, optimize=True)
