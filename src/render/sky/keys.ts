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
  /** cover of the moving cloud shadows on the ground */
  cover: number;
  /** specular environment strength */
  env: number;
  /** grade: exposure, saturation, bloom, vignette, then slope / offset / power and split tone */
  look: [number, number, number, number];
  slope: V3; offset: V3; power: V3; lo: V3; hi: V3;
}

export const KEYS: Key[] = [
  { t: 0,
    sun: [6.4, 5.5, 4.3], moon: [0, 0, 0], sky: [1.72, 1.84, 2.02], bounce: [0.95, 0.85, 0.7], glow: [0.34, 0.29, 0.22],
    fog: [0.6, 0.64, 0.69], fogUp: [0.56, 0.6, 0.67], fogSun: [0.25, 0.22, 0.17], haze: [0.0004, 0.02, 0.0002, 0], shafts: [0.35, 0],
    night: 0, cover: 0.42, env: 1,
    look: [1.48, 1.16, 0.35, 0.12], slope: [1, 1, 1], offset: [0, 0, 0], power: [1.16, 1.16, 1.16], lo: [0.98, 1, 1.02], hi: [1.01, 1, 0.985] },
  { t: 0.15,
    sun: [6.8, 4.6, 2.5], moon: [0, 0, 0], sky: [0.82, 0.88, 1.04], bounce: [0.56, 0.42, 0.28], glow: [0.5, 0.36, 0.21],
    fog: [0.5, 0.44, 0.38], fogUp: [0.38, 0.4, 0.46], fogSun: [0.55, 0.34, 0.16], haze: [0.0009, 0.03, 0.00022, 0], shafts: [0.8, 0],
    night: 0.02, cover: 0.5, env: 0.85,
    look: [1.35, 1.1, 0.5, 0.18], slope: [1.01, 1, 0.99], offset: [0, 0, 0.001], power: [1.16, 1.17, 1.18], lo: [0.96, 1, 1.04], hi: [1.03, 1, 0.96] },
  { t: 0.3,
    sun: [5.6, 2.5, 0.85], moon: [0, 0, 0], sky: [0.29, 0.355, 0.52], bounce: [0.26, 0.17, 0.115], glow: [0.6, 0.27, 0.1],
    fog: [0.27, 0.2, 0.185], fogUp: [0.16, 0.175, 0.23], fogSun: [0.8, 0.32, 0.1], haze: [0.0017, 0.04, 0.0003, 0.0004], shafts: [1.3, 0.6],
    night: 0.3, cover: 0.5, env: 0.6,
    look: [1.5, 1.06, 0.9, 0.3], slope: [1.03, 1, 0.97], offset: [0.001, 0, 0.003], power: [1.18, 1.19, 1.18], lo: [0.92, 0.99, 1.08], hi: [1.05, 1, 0.93] },
  { t: 0.42,
    sun: [0.7, 0.24, 0.07], moon: [0, 0, 0], sky: [0.17, 0.175, 0.27], bounce: [0.08, 0.05, 0.05], glow: [0.32, 0.13, 0.08],
    fog: [0.13, 0.085, 0.085], fogUp: [0.08, 0.075, 0.115], fogSun: [0.3, 0.11, 0.045], haze: [0.002, 0.045, 0.0003, 0.001], shafts: [0.9, 0.8],
    night: 0.55, cover: 0.5, env: 0.5,
    look: [1.5, 1.02, 1, 0.34], slope: [1.02, 1, 1], offset: [0.001, 0, 0.004], power: [1.18, 1.18, 1.15], lo: [0.94, 0.98, 1.07], hi: [1.05, 1, 0.94] },
  { t: 0.6,
    sun: [0, 0, 0], moon: [0, 0, 0], sky: [0.075, 0.09, 0.145], bounce: [0.018, 0.016, 0.02], glow: [0.075, 0.036, 0.034],
    fog: [0.035, 0.035, 0.05], fogUp: [0.028, 0.032, 0.055], fogSun: [0.055, 0.026, 0.016], haze: [0.0026, 0.05, 0.0003, 0.002], shafts: [0, 1],
    night: 0.85, cover: 0.5, env: 0.42,
    look: [1.8, 1, 1.1, 0.36], slope: [1, 1, 1.01], offset: [0, 0.001, 0.004], power: [1.17, 1.16, 1.13], lo: [0.92, 0.98, 1.08], hi: [1.04, 1, 0.95] },
  { t: 0.8,
    sun: [0, 0, 0], moon: [0.28, 0.335, 0.45], sky: [0.05, 0.062, 0.1], bounce: [0.014, 0.014, 0.017], glow: [0.014, 0.01, 0.012],
    fog: [0.0135, 0.0165, 0.026], fogUp: [0.0105, 0.0138, 0.025], fogSun: [0.014, 0.017, 0.024], haze: [0.0028, 0.05, 0.0003, 0.0026], shafts: [0.8, 1],
    night: 1, cover: 0.46, env: 0.34,
    look: [2.35, 0.97, 1.15, 0.34], slope: [1, 1, 1.01], offset: [0, 0.0005, 0.003], power: [1.13, 1.12, 1.09], lo: [0.91, 0.98, 1.09], hi: [1.04, 1, 0.95] },
  { t: 1,
    sun: [0, 0, 0], moon: [0.4, 0.475, 0.62], sky: [0.045, 0.058, 0.096], bounce: [0.014, 0.0145, 0.018], glow: [0, 0, 0],
    fog: [0.0105, 0.0135, 0.0215], fogUp: [0.0085, 0.0118, 0.021], fogSun: [0.018, 0.023, 0.033], haze: [0.0028, 0.05, 0.0003, 0.003], shafts: [1, 1],
    night: 1, cover: 0.42, env: 0.3,
    look: [2.5, 0.95, 1.2, 0.35], slope: [1, 1, 1.01], offset: [0, 0.0005, 0.003], power: [1.12, 1.11, 1.08], lo: [0.9, 0.98, 1.1], hi: [1.04, 1, 0.95] },
  { t: 1.15,
    sun: [0, 0, 0], moon: [0.26, 0.315, 0.43], sky: [0.055, 0.076, 0.125], bounce: [0.015, 0.017, 0.022], glow: [0.006, 0.006, 0.01],
    fog: [0.016, 0.021, 0.034], fogUp: [0.0125, 0.0185, 0.033], fogSun: [0.014, 0.017, 0.024], haze: [0.003, 0.055, 0.0003, 0.005], shafts: [0.8, 1],
    night: 1, cover: 0.42, env: 0.34,
    look: [2.2, 0.95, 1.15, 0.38], slope: [1, 1, 1.01], offset: [0, 0.0005, 0.003], power: [1.16, 1.14, 1.1], lo: [0.92, 0.98, 1.08], hi: [1.03, 1, 0.96] },
  { t: 1.25,
    sun: [0, 0, 0], moon: [0, 0, 0], sky: [0.075, 0.108, 0.175], bounce: [0.018, 0.021, 0.028], glow: [0.045, 0.028, 0.03],
    fog: [0.036, 0.046, 0.066], fogUp: [0.028, 0.04, 0.066], fogSun: [0.045, 0.027, 0.024], haze: [0.0032, 0.06, 0.0003, 0.008], shafts: [0, 0.9],
    night: 0.85, cover: 0.44, env: 0.42,
    look: [1.8, 0.96, 1.05, 0.34], slope: [1, 1, 1.01], offset: [0, 0.0005, 0.004], power: [1.15, 1.14, 1.11], lo: [0.93, 0.99, 1.06], hi: [1.03, 1, 0.97] },
  { t: 1.4,
    sun: [0.8, 0.34, 0.15], moon: [0, 0, 0], sky: [0.2, 0.23, 0.33], bounce: [0.09, 0.07, 0.068], glow: [0.3, 0.155, 0.12],
    fog: [0.16, 0.13, 0.13], fogUp: [0.11, 0.115, 0.155], fogSun: [0.34, 0.16, 0.08], haze: [0.003, 0.06, 0.0003, 0.007], shafts: [1, 0.5],
    night: 0.45, cover: 0.46, env: 0.55,
    look: [1.45, 1.02, 0.95, 0.3], slope: [1.01, 1, 1], offset: [0.001, 0, 0.004], power: [1.15, 1.15, 1.13], lo: [0.95, 0.99, 1.05], hi: [1.04, 1, 0.96] },
  { t: 1.5,
    sun: [6.8, 3.9, 1.9], moon: [0, 0, 0], sky: [0.46, 0.51, 0.67], bounce: [0.38, 0.27, 0.18], glow: [0.6, 0.35, 0.2],
    fog: [0.42, 0.33, 0.27], fogUp: [0.28, 0.29, 0.34], fogSun: [0.75, 0.4, 0.18], haze: [0.0024, 0.05, 0.0003, 0.0035], shafts: [1.2, 0],
    night: 0.08, cover: 0.42, env: 0.7,
    look: [1.25, 1.06, 0.9, 0.26], slope: [1.02, 1, 0.98], offset: [0.001, 0, 0.003], power: [1.15, 1.16, 1.17], lo: [0.97, 1, 1.03], hi: [1.04, 1, 0.95] },
];

/** Looks outside the story's clock (Sky.setLook). `morning`: an ordinary bright campus morning, clean air, neutral grade. */
export const LOOKS: Record<'morning', { key: Key; sun: [number, number] }> = {
  morning: {
    sun: [33, 112],
    key: { t: 0,
      sun: [7.4, 6.5, 5.2], moon: [0, 0, 0], sky: [1.3, 1.5, 1.86], bounce: [0.85, 0.76, 0.62], glow: [0.3, 0.27, 0.22],
      fog: [0.72, 0.82, 0.97], fogUp: [0.5, 0.64, 0.88], fogSun: [0.35, 0.3, 0.2], haze: [0.0003, 0.02, 0.0002, 0], shafts: [0.35, 0],
      night: 0, cover: 0.3, env: 1,
      look: [1.22, 1.2, 0.45, 0.06], slope: [1.02, 1.01, 1], offset: [0, 0, 0], power: [1.12, 1.12, 1.12], lo: [1, 1, 1.01], hi: [1.01, 1, 0.985] },
  },
};
export type LookName = keyof typeof LOOKS;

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
