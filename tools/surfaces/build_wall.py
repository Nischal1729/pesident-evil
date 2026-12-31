"""Pack the wall / glass grime channels: public/textures/surf/wall.jpg (1024², three independent data channels).
  R  run-off streaks hanging from the top edge (v = 1 is the drip line)      ambientCG Leaking003 + Leaking004 (CC0)
  G  damp, algae and splash-back rising from the bottom edge (v = 0)         ambientCG Leaking007 + Leaking009 (CC0)
  B  dust film with vertical drip marks, tiles both ways (glass, metal)      ambientCG SurfaceImperfections017 (CC0)
Usage: build_wall.py <dir with the unpacked ambientCG sets>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

src, out = Path(sys.argv[1]), Path(__file__).resolve().parents[2] / 'public/textures/surf'
N = 1024

def load(name, kind, mode='L'):
    f = next((src / name).glob(f'*_{kind}.jpg'))
    return np.asarray(Image.open(f).convert(mode).resize((N, N), Image.LANCZOS)).astype(np.float32) / 255

def stain(name):  # opacity × darkness of the stain
    o, c = load(name, 'Opacity'), load(name, 'Color')
    return np.clip(o * (1.15 - c), 0, 1)

a, b = stain('Leaking003'), np.roll(stain('Leaking004'), N // 3, 1)
m = 0.5 + 0.5 * np.cos(np.linspace(0, 2 * np.pi, N, endpoint=False))[None, :]
R = a * m + b * (1 - m)
R *= np.clip(np.linspace(1.0, 0.0, N)[:, None] * 6, 0, 1)
c, d = stain('Leaking007'), np.roll(stain('Leaking009'), N // 4, 1)
G = np.clip(c * 0.75 + d * 0.9, 0, 1)
G *= np.clip(np.linspace(0.0, 1.0, N)[:, None] * 8, 0, 1)
s = 1 - load('SurfaceImperfections017', 'Color')
hp = s - nd.gaussian_filter(s, 60, mode='wrap')
drip = nd.gaussian_filter(hp, (24, 1.2), mode='wrap')
B = np.clip(0.5 + hp * 1.6 + drip / (drip.std() + 1e-6) * 0.12, 0, 1)
for k, x in dict(R=R, G=G, B=B).items():
    print(k, x.min().round(3), x.mean().round(3), x.max().round(3))
norm = lambda x: np.clip(x / np.percentile(x, 99.7), 0, 1)
img = np.stack([norm(R), norm(G), B], -1)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(out / 'wall.jpg', quality=86, subsampling=0, keep_rgb=True)
