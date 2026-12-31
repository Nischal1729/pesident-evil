/**
 * The colour script: one keyframe per stage of the night. Every number is linear light unless noted.
 * 0 monsoon afternoon · 0.15 golden hour · 0.3 sunset · 0.42 afterglow · 0.6 dusk · 0.8 nightfall · 1 night · 1.25 blue hour ·
 * 1.4 first light · 1.5 sunrise (in the east).
 */
type V3 = [number, number, number];
export interface Key {
  t: number;
  /** sun colour × intensity (0 when it is below the horizon), moon colour × intensity */
  sun: V3; moon: V3;
  /** irradiance from the open sky, light bounced off the ground, and the directional glow on the sun's side of the sky */
  sky: V3; bounce: V3; glow: V3;
  /** haze colour towards the horizon and upwards, and the glow it gets around the sun */
  fog: V3; fogUp: V3; fogSun: V3;
  /** haze density at the ground (1/m), height falloff (1/m), uniform aerial density (1/m), ground mist density (1/m) */
  haze: [number, number, number, number];
  /** light shafts: strength of the sun/moon and of the lamps in the haze */
  shafts: [number, number];
  /** 0 day … 1 night: street lamps, windows, stars */
  night: number;
  /** cumulus cover, cirrus, aerosol multiplier of the sky model */
  cover: number; cirrus: number; aerosol: number;
  /** specular environment strength */
  env: number;
  /** grade: exposure, saturation, bloom, vignette, then slope / offset / power and split tone */
  look: [number, number, number, number];
  slope: V3; offset: V3; power: V3; lo: V3; hi: V3;
}

export const KEYS: Key[] = [
  // soft monsoon daylight: a bright broken deck, sun breaks, neutral colour, skylight does most of the work
  { t: 0,
    sun: [3.7, 3.4, 2.95], moon: [0, 0, 0], sky: [1.62, 1.72, 1.88], bounce: [0.62, 0.56, 0.48], glow: [0.32, 0.29, 0.24],
    fog: [0.62, 0.66, 0.72], fogUp: [0.52, 0.58, 0.68], fogSun: [0.3, 0.26, 0.2], haze: [0.0005, 0.02, 0.00022, 0.0], shafts: [0.35, 0],
    night: 0, cover: 0.62, cirrus: 0.8, aerosol: 1.5, env: 1.0,
    look: [1.45, 1.16, 0.35, 0.12], slope: [1.0, 1.0, 1.0], offset: [0, 0, 0], power: [1.13, 1.13, 1.13], lo: [0.98, 1.0, 1.02], hi: [1.01, 1.0, 0.985] },
  { t: 0.15,
    sun: [5.6, 4.0, 2.35], moon: [0, 0, 0], sky: [0.98, 1.02, 1.18], bounce: [0.6, 0.46, 0.32], glow: [0.62, 0.45, 0.27],
    fog: [0.56, 0.5, 0.45], fogUp: [0.42, 0.45, 0.54], fogSun: [0.8, 0.5, 0.24], haze: [0.0017, 0.028, 0.0003, 0.0], shafts: [0.9, 0],
    night: 0.02, cover: 0.56, cirrus: 0.9, aerosol: 2.0, env: 0.85,
    look: [1.35, 1.14, 0.6, 0.2], slope: [1.015, 1.0, 0.985], offset: [0, 0, 0.002], power: [1.13, 1.14, 1.15], lo: [0.96, 1.0, 1.04], hi: [1.03, 1.0, 0.96] },
  { t: 0.3,
    sun: [6.2, 2.7, 0.85], moon: [0, 0, 0], sky: [0.34, 0.36, 0.55], bounce: [0.34, 0.2, 0.13], glow: [0.75, 0.34, 0.14],
    fog: [0.44, 0.26, 0.19], fogUp: [0.27, 0.23, 0.31], fogSun: [1.3, 0.48, 0.14], haze: [0.0056, 0.04, 0.00055, 0.001], shafts: [1.3, 0.6],
    night: 0.3, cover: 0.55, cirrus: 1, aerosol: 2.6, env: 0.6,
    look: [1.05, 1.08, 1.1, 0.42], slope: [1.05, 0.99, 0.95], offset: [0.003, 0, 0.006], power: [1.16, 1.18, 1.18], lo: [0.94, 0.97, 1.08], hi: [1.07, 0.99, 0.9] },
  { t: 0.42,
    sun: [0.7, 0.24, 0.07], moon: [0, 0, 0], sky: [0.24, 0.25, 0.42], bounce: [0.12, 0.08, 0.08], glow: [0.5, 0.2, 0.12],
    fog: [0.23, 0.145, 0.145], fogUp: [0.15, 0.14, 0.23], fogSun: [0.55, 0.19, 0.07], haze: [0.0066, 0.045, 0.0006, 0.003], shafts: [0.9, 0.8],
    night: 0.55, cover: 0.55, cirrus: 1, aerosol: 2.6, env: 0.5,
    look: [1.2, 1.02, 1.2, 0.45], slope: [1.03, 0.99, 0.99], offset: [0.002, 0, 0.008], power: [1.16, 1.17, 1.13], lo: [0.92, 0.97, 1.1], hi: [1.06, 0.99, 0.93] },
  { t: 0.6,
    sun: [0, 0, 0], moon: [0, 0, 0], sky: [0.12, 0.155, 0.29], bounce: [0.03, 0.028, 0.035], glow: [0.13, 0.065, 0.06],
    fog: [0.062, 0.062, 0.098], fogUp: [0.05, 0.062, 0.115], fogSun: [0.11, 0.05, 0.03], haze: [0.0075, 0.05, 0.00065, 0.006], shafts: [0, 1],
    night: 0.85, cover: 0.5, cirrus: 0.8, aerosol: 2.6, env: 0.42,
    look: [1.45, 0.98, 1.3, 0.48], slope: [1.0, 0.99, 1.02], offset: [0, 0.001, 0.008], power: [1.15, 1.13, 1.08], lo: [0.88, 0.97, 1.13], hi: [1.05, 1.0, 0.95] },
  { t: 0.8,
    sun: [0, 0, 0], moon: [0.3, 0.38, 0.56], sky: [0.05, 0.072, 0.145], bounce: [0.012, 0.012, 0.016], glow: [0.02, 0.014, 0.02],
    fog: [0.02, 0.026, 0.046], fogUp: [0.016, 0.022, 0.046], fogSun: [0.03, 0.038, 0.055], haze: [0.0078, 0.05, 0.0007, 0.007], shafts: [0.8, 1],
    night: 1, cover: 0.46, cirrus: 0.6, aerosol: 2.4, env: 0.34,
    look: [1.75, 0.95, 1.35, 0.5], slope: [0.99, 1.0, 1.03], offset: [0, 0.001, 0.007], power: [1.15, 1.12, 1.07], lo: [0.86, 0.97, 1.15], hi: [1.05, 1.0, 0.95] },
  { t: 1,
    sun: [0, 0, 0], moon: [0.4, 0.51, 0.74], sky: [0.036, 0.055, 0.115], bounce: [0.012, 0.014, 0.019], glow: [0, 0, 0],
    fog: [0.0125, 0.018, 0.034], fogUp: [0.011, 0.0165, 0.035], fogSun: [0.045, 0.06, 0.09], haze: [0.0078, 0.05, 0.0007, 0.008], shafts: [1.1, 1],
    night: 1, cover: 0.42, cirrus: 0.6, aerosol: 2.3, env: 0.3,
    look: [1.9, 0.94, 1.4, 0.52], slope: [0.98, 1.0, 1.04], offset: [0, 0.001, 0.006], power: [1.16, 1.12, 1.06], lo: [0.85, 0.97, 1.17], hi: [1.05, 1.0, 0.95] },
  { t: 1.15,
    sun: [0, 0, 0], moon: [0.24, 0.31, 0.46], sky: [0.055, 0.092, 0.19], bounce: [0.014, 0.018, 0.028], glow: [0.012, 0.012, 0.02],
    fog: [0.022, 0.034, 0.062], fogUp: [0.02, 0.034, 0.068], fogSun: [0.03, 0.036, 0.05], haze: [0.0084, 0.055, 0.0007, 0.014], shafts: [0.8, 1],
    night: 1, cover: 0.42, cirrus: 0.8, aerosol: 2.3, env: 0.34,
    look: [1.75, 0.94, 1.35, 0.5], slope: [0.98, 1.0, 1.04], offset: [0, 0.001, 0.007], power: [1.14, 1.11, 1.06], lo: [0.86, 0.98, 1.16], hi: [1.03, 1.0, 0.97] },
  { t: 1.25,
    sun: [0, 0, 0], moon: [0, 0, 0], sky: [0.11, 0.175, 0.33], bounce: [0.03, 0.036, 0.05], glow: [0.08, 0.05, 0.055],
    fog: [0.058, 0.08, 0.13], fogUp: [0.05, 0.08, 0.145], fogSun: [0.085, 0.05, 0.045], haze: [0.0088, 0.06, 0.0007, 0.022], shafts: [0, 0.9],
    night: 0.85, cover: 0.44, cirrus: 1, aerosol: 2.2, env: 0.42,
    look: [1.45, 0.95, 1.2, 0.46], slope: [0.99, 1.0, 1.03], offset: [0, 0.001, 0.008], power: [1.12, 1.1, 1.06], lo: [0.88, 0.98, 1.13], hi: [1.03, 1.0, 0.97] },
  { t: 1.4,
    sun: [0.7, 0.3, 0.14], moon: [0, 0, 0], sky: [0.27, 0.32, 0.5], bounce: [0.12, 0.1, 0.1], glow: [0.42, 0.22, 0.17],
    fog: [0.25, 0.2, 0.21], fogUp: [0.19, 0.2, 0.29], fogSun: [0.55, 0.26, 0.13], haze: [0.008, 0.06, 0.00065, 0.022], shafts: [1, 0.5],
    night: 0.45, cover: 0.46, cirrus: 1, aerosol: 2.1, env: 0.55,
    look: [1.15, 1.04, 1.05, 0.4], slope: [1.02, 0.99, 1.0], offset: [0.002, 0.001, 0.008], power: [1.12, 1.12, 1.1], lo: [0.92, 0.98, 1.08], hi: [1.05, 1.0, 0.95] },
  { t: 1.5,
    sun: [6.6, 3.7, 1.75], moon: [0, 0, 0], sky: [0.46, 0.52, 0.74], bounce: [0.42, 0.3, 0.2], glow: [0.72, 0.42, 0.24],
    fog: [0.52, 0.42, 0.36], fogUp: [0.36, 0.38, 0.47], fogSun: [1.2, 0.62, 0.28], haze: [0.0064, 0.05, 0.00055, 0.014], shafts: [1.35, 0],
    night: 0.08, cover: 0.42, cirrus: 1, aerosol: 2.0, env: 0.7,
    look: [0.98, 1.08, 1.0, 0.34], slope: [1.03, 1.0, 0.97], offset: [0.002, 0.001, 0.005], power: [1.1, 1.11, 1.12], lo: [0.95, 0.99, 1.05], hi: [1.05, 1.0, 0.93] },
];

const mix = (x: number, y: number, f: number) => x + (y - x) * f;

/** Interpolates the script at time t into `out` (no allocations). */
export function sampleKeys(t: number, out: Key): Key {
  t = Math.max(0, Math.min(KEYS[KEYS.length - 1].t, t));
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1], f = (t - a.t) / (b.t - a.t);
  for (const k in a) {
    const n = k as keyof Key, x = a[n], y = b[n];
    if (typeof x === 'number') (out as unknown as Record<string, number>)[n] = mix(x, y as number, f);
    else { const o = out[n] as number[]; for (let j = 0; j < x.length; j++) o[j] = mix(x[j], (y as number[])[j], f); }
  }
  out.t = t;
  return out;
}

export function newKey(): Key { return JSON.parse(JSON.stringify(KEYS[0])) as Key; }

/** Sun elevation and azimuth (degrees; azimuth from north towards east). It sets in the west and rises in the east. */
const SUN: V3[] = [
  [0, 31, 255], [0.15, 13, 263], [0.3, 3.8, 268], [0.42, -0.6, 270], [0.6, -6, 273], [0.8, -13, 277], [1, -24, 285],
  [1.0001, -24, 72], [1.15, -13, 80], [1.25, -6.5, 84], [1.4, -1, 87], [1.5, 4.6, 90],
];
export function sunAt(t: number): [number, number] {
  t = Math.max(0, Math.min(1.5, t));
  let i = 0;
  while (i < SUN.length - 2 && t > SUN[i + 1][0]) i++;
  const a = SUN[i], b = SUN[i + 1], f = (t - a[0]) / (b[0] - a[0]);
  return [mix(a[1], b[1], f), mix(a[2], b[2], f)];
}
