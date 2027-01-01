import * as THREE from 'three';

/**
 * Leaf atlas of the garden plants: public/textures/foliage/garden.webp (colour + cut-out, 2048²) and garden_n.webp (relief, 1024²),
 * painted by tools/trees/garden_leaves.mjs, which reads this list. Pixels from the top left: [x, y, width, height]. Every leaf or
 * twig grows from the middle of its cell's lower edge straight up. Close to the plant one metre is about 1400 px.
 */
export const GCELL = {
  paddleA: [0, 0, 256, 1024],
  paddleB: [256, 0, 256, 1024],
  strap: [512, 0, 96, 1024],
  strapStripe: [608, 0, 96, 1024],
  blades: [704, 0, 128, 1024],
  frond: [832, 0, 320, 1024],
  fern: [1152, 0, 224, 1024],
  sheaf: [1376, 0, 320, 1024],
  plumeA: [1696, 0, 128, 512],
  plumeB: [1696, 512, 128, 512],
  areca: [1824, 0, 224, 1024],
  gingerA: [0, 1024, 128, 704],
  gingerB: [128, 1024, 128, 704],
  cordyline: [256, 1024, 128, 704],
  dead: [0, 1728, 96, 320],
  cane: [96, 1728, 64, 320],
  orange: [160, 1728, 224, 320],
  dumbcane: [384, 1024, 288, 640],
  heart: [384, 1664, 256, 384],
  lily: [672, 1024, 224, 512],
  aglaonema: [672, 1536, 224, 512],
  red: [896, 1024, 256, 256],
  spathe: [1152, 1024, 128, 256],
  umbel: [1408, 1024, 256, 256],
  leafDark: [1664, 1024, 64, 256],
  leafMid: [1728, 1024, 64, 256],
  leafLime: [1792, 1024, 64, 256],
  leafGold: [1856, 1024, 64, 256],
  leafPurple: [1920, 1024, 64, 256],
  leafRed: [1984, 1024, 64, 256],
  twigDark: [896, 1280, 384, 384],
  twigMid: [1280, 1280, 384, 384],
  twigFire: [1664, 1280, 384, 384],
  twigGold: [896, 1664, 384, 384],
  twigPurple: [1280, 1664, 384, 384],
  twigVine: [1664, 1664, 384, 384],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type GCell = keyof typeof GCELL;
const N = 2048;

/** [u0, v0, u1, v1], v0 at the foot of the leaf. */
export function gcell(c: GCell): [number, number, number, number] {
  const [x, y, w, h] = GCELL[c], e = 1.5;
  return [(x + e) / N, 1 - (y + h - e) / N, (x + w - e) / N, 1 - (y + e) / N];
}

export interface GardenTextures { map: THREE.Texture; normal: THREE.Texture; ready: Promise<void>; loaded: boolean }
let tex: GardenTextures | null = null;
/** The atlas (loading starts with the first call; the objects exist at once). */
export function gardenTextures(): GardenTextures {
  if (tex) return tex;
  const loader = new THREE.TextureLoader(), waits: Promise<void>[] = [];
  const load = (file: string, srgb: boolean, aniso: number): THREE.Texture => {
    let done!: () => void;
    waits.push(new Promise<void>((r) => { done = r; }));
    const t = loader.load(`${import.meta.env.BASE_URL}textures/foliage/${file}`, () => done(), undefined, () => { console.warn(`[garden] missing ${file}`); done(); });
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const o: GardenTextures = { map: load('garden.webp', true, 4), normal: load('garden_n.webp', false, 2), ready: Promise.resolve(), loaded: false };
  o.ready = Promise.all(waits).then(() => { o.loaded = true; });
  return (tex = o);
}
