import * as THREE from 'three';
import { PLANTS, type PlantKey } from './plants';

/**
 * Which plant grows where. The world's builders ask for planting in the old, coarse words (fronds, leafy shrub, broad leaves, canes,
 * grass, leaf card) with a size and a dye; here each becomes a real plant, by what the walks of 2025/26 show at that place:
 *   gate road: fountain grass with pale plumes · garden at MRD: purple iresine along the kerb, rows of green straps, ginger under the
 *   frangipani, red-flowered shrubs at the path · BE garden: dumb cane, peace lily, ferns, canna · GJB's planters: lime ginger
 * Neighbours tend to be the same plant, as gardeners set them. Sizes stay near the natural ones so that leaves keep their real size.
 */
export interface Planting { key: PlantKey; v: number; m: THREE.Matrix4; tint: THREE.Color }
/** Height and radius (m) the old forms had at scale 1. */
const OLD: Record<string, [number, number]> = { grassTuft: [1.02, 0.66], grassMound: [1.0, 0.62], grassGreen: [0.9, 0.6], shrubLeafy: [0.82, 0.56], cycad: [0.68, 0.72], heliconia: [1.08, 0.5], broadleaf: [0.82, 0.5] };
const fr = (v: number): number => v - Math.floor(v);
const h1 = (x: number, z: number): number => fr(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453);
/** 0…1, the same over a patch of about `s` metres with ragged edges */
const drift = (x: number, z: number, s: number, k: number): number => h1(Math.floor((x + (h1(x, z + k) - 0.5) * s * 0.8) / s) + k * 17, Math.floor((z + (h1(z, x - k) - 0.5) * s * 0.8) / s) - k * 5);
/** Picks from [plant, variant (-1 = any), share] with q in 0…1 */
type Mix = readonly (readonly [PlantKey, number, number])[];
function pick(mix: Mix, q: number): readonly [PlantKey, number, number] { let s = 0; for (const e of mix) s += e[2]; q *= s; for (const e of mix) { q -= e[2]; if (q <= 0) return e; } return mix[mix.length - 1]; }

const inBox = (x: number, z: number, x0: number, x1: number, z0: number, z1: number): boolean => x > x0 && x < x1 && z > z0 && z < z1;

// mixes for the plain green ones
const LOW: Mix = [['lily', 1, 3], ['strap', 1, 2.4], ['fern', 0, 2.2], ['lily', 2, 2.4], ['strap', 0, 1.6], ['iresine', -1, 1.2], ['duranta', 0, 0.8]];
const MIDDLE: Mix = [['cycad', 0, 2.4], ['fern', 0, 1.6], ['ginger', -1, 2.4], ['shrub', -1, 2.4], ['lily', -1, 1.4], ['dumbcane', -1, 1], ['strap', 0, 1.2], ['firebush', -1, 0.8]];
const GROVE: Mix = [['shrub', -1, 3], ['cycad', 0, 2.2], ['ginger', -1, 1.8], ['firebush', -1, 1.4], ['dumbcane', -1, 0.9], ['heliconia', -1, 1.4], ['fern', 0, 1]];
const MRD_GARDEN: Mix = [['iresine', -1, 3], ['ginger', -1, 2.4], ['shrub', -1, 2], ['cycad', 0, 1.6], ['strap', 0, 1.4], ['firebush', -1, 1.2], ['cordyline', -1, 0.7]];
const BUSHES: Mix = [['shrub', -1, 7], ['firebush', -1, 2], ['cycad', 0, 0.8]];
const BE_LOW: Mix = [['lily', 0, 3.4], ['lily', 1, 2], ['lily', 2, 1.8], ['strap', 1, 1.4], ['fern', 0, 1.2]];
const BE_MID: Mix = [['dumbcane', -1, 5], ['lily', 2, 1.6], ['heliconia', 0, 1.4], ['ginger', 0, 1]];
/** In pots: what stands in them on the walks. */
const POTS: Mix = [['strap', 1, 3], ['fern', 0, 2.4], ['agave', 0, 1.4], ['lily', 1, 2], ['lily', 0, 1.6], ['dumbcane', 1, 1.6], ['lily', 2, 1.2], ['cordyline', 1, 0.9], ['strap', 0, 1]];

export function potMix(x: number, z: number): readonly [PlantKey, number, number] { return pick(POTS, h1(x * 3.7, z * 5.1)); }

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2).invert();
/** the tint of a healthy plant of this kind, a little different for each */
export function shade(x: number, z: number, lively = 1): THREE.Color { const a = h1(x * 1.7, z * 2.3), b = h1(z * 3.1, x * 0.7), v = 1.02 + (a - 0.5) * 0.34 * lively, y = (b - 0.5) * 0.16 * lively; return new THREE.Color(v * (1 + y), v, v * (1 - y)); }

/** Red earth of the beds (walks of 2025/26: garden at MRD). */
export const RED_SOIL = '#583c2b';
/** The red-flowered bed on the north side of the garden path: loose bushes there, no clipped hedge (landscape.ts hedgeBox). */
export const redBed = (x: number, z: number): boolean => inBox(x, z, 97, 103.4, -158.1, -155.2);

export function fromLegacy(set: string, m: THREE.Matrix4, c: THREE.Color): Planting | null {
  m.decompose(_p, _q, _s);
  const x = _p.x, y = _p.y, z = _p.z, q = h1(x, z), w = h1(z * 1.3, x * 2.1);
  const card = (key: PlantKey, per: number, tint: THREE.Color): Planting => { const s = THREE.MathUtils.clamp(_s.x / per, 0.45, 1.25); return { key, v: Math.floor(q * 64), m: new THREE.Matrix4().compose(_p, _q, new THREE.Vector3(s, s, s)), tint }; };
  if (set === 'hedgeFluff') {
    if (c.r > c.g * 4) return redBed(x, z) ? null : card('bloom', 0.13, new THREE.Color(1, 1, 1));
    return card('hedge', 0.6, c.clone().multiplyScalar(1 / Math.max(0.5, (c.r + c.g) / 2)).multiply(shade(x, z, 0.5)));
  }
  // leaves laid on a trunk: climbers face outwards
  if (Math.abs(m.elements[5]) < Math.hypot(m.elements[4], m.elements[5], m.elements[6]) * 0.9) { const k = THREE.MathUtils.clamp(_s.x / 0.75, 0.6, 1.2); return { key: 'vine', v: Math.floor(q * 64), m: new THREE.Matrix4().compose(_p, _q.multiply(FLAT), new THREE.Vector3(k, k, k)), tint: shade(x, z).multiplyScalar(0.9) }; }
  const [oh, or] = OLD[set] ?? [1, 0.6], H = _s.y * oh, R = ((_s.x + _s.z) / 2) * or;
  let e: readonly [PlantKey, number, number], tint = shade(x, z), stretch = 1;
  const BE = inBox(x, z, 8, 52, -152, -116), MRD = inBox(x, z, 86, 109, -168, -136), SLOPE = inBox(x, z, 78, 98.5, -153, -136.5), d = drift(x, z, 1.9, 3);
  if (set === 'grassTuft' || set === 'grassMound') e = ['fountain', z < -150 && x < 104 ? 1 : w < 0.3 ? 1 : 0, 1];
  else if (set === 'grassGreen') { e = ['tuft', -1, 1]; if (c.r > c.g * 1.03) tint.multiply(new THREE.Color(1.3, 1.06, 0.95)); else if (c.b > c.g * 1.1 && H < 0.45) e = ['strap', 1, 1]; if (c.g < 0.62 * Math.max(1, c.r)) tint.multiplyScalar(0.85); }
  else if (set === 'heliconia' || set === 'broadleaf') {
    if (c.b > c.g * 1.2 || c.r > c.g * 1.3) e = ['cordyline', -1, 1];
    else if (set === 'heliconia') {
      if (BE) e = w < 0.62 ? ['heliconia', d < 0.6 ? 1 : 0, 1] : ['ginger', -1, 1];
      else if (MRD) e = ['heliconia', w < 0.45 ? 1 : 0, 1]; // behind the plaza's bench
      else if (inBox(x, z, 90, 122, -122, -100) && y < 6) e = ['heliconia', w < 0.5 ? 1 : 0, 1]; // the front ramp
      else { e = ['ginger', w < 0.7 ? 1 : 0, 1]; stretch = 1.12; }
    } else if (H > 1.05) e = BE ? pick([['heliconia', -1, 5], ['dumbcane', -1, 4], ['ginger', 0, 1]], d) : pick([['dumbcane', -1, 3], ['heliconia', -1, 2], ['ginger', -1, 2]], d);
    else if (H > 0.68) e = pick(BE_MID, d);
    else e = pick(BE_LOW, d);
  } else { // fronds and leafy shrubs
    const fronds = set === 'cycad', purple = c.b > c.g * 2.2 && c.r > c.g * 1.6, maroon = c.r > c.g * 2.2;
    if (purple || maroon) { e = purple && H < 0.5 ? ['iresine', -1, 1] : d < 0.55 ? ['cordyline', -1, 1] : ['iresine', -1, 1]; }
    else if (fronds && c.b < c.g * 0.64 && _s.x >= 1.12 && c.r < 1.28) { e = ['areca', 0, 1]; stretch = 0.92; }
    else if (fronds && _s.y < _s.x * 0.42) return { key: 'cycad', v: 0, m: m.clone(), tint: new THREE.Color(0.6, 0.72, 0.62) }; // the tiers of the Norfolk pine
    else if (c.b < c.r * 0.52 && c.r > 1) e = BE && !fronds && w < 0.5 ? ['cordyline', -1, 1] : ['duranta', 0, 1];
    else if (SLOPE && c.g > c.r && c.b < c.g * 0.6) e = drift(x, z, 2.6, 7) < 0.66 ? ['strap', 0, 1] : ['ginger', 0, 1]; // the green rows
    else if (c.r > c.g * 1.25) e = ['cordyline', 0, 1];
    else if (H < 0.42) e = pick(LOW, d);
    else if (BE) e = pick(fronds ? [['fern', 0, 4], ['cycad', 0, 2], ['ginger', -1, 1.4], ['strap', 1, 1]] : [['shrub', -1, 4], ['lily', 2, 1], ['firebush', -1, 1]], d);
    else if (MRD) e = pick(MRD_GARDEN, d);
    else if (inBox(x, z, 106, 156, -170, -134)) e = pick(GROVE, d);
    else e = pick(fronds ? MIDDLE : BUSHES, d);
  }
  const P = PLANTS[e[0]], lo = 0.62, hi = e[0] === 'areca' ? 3.2 : 1.55, sy = THREE.MathUtils.clamp((H / P.h) * stretch, lo, hi), sx = THREE.MathUtils.clamp((R / P.r) * 0.55 + sy * 0.45, Math.max(lo, sy * 0.72), Math.min(hi, sy * 1.35));
  return { key: e[0], v: e[1] < 0 ? Math.floor(w * 64) : e[1], m: new THREE.Matrix4().compose(_p, _q, _s.set(sx, sy, sx)), tint };
}
/** The sets of WorldKit.instSet that are planting. */
export const PLANT_SETS = new Set(['grassTuft', 'grassMound', 'grassGreen', 'shrubLeafy', 'cycad', 'heliconia', 'broadleaf', 'hedgeFluff']);
