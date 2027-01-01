import { keyboard, screen } from './labThings';
import { curve, lerp, rrect, type Model, type P2, type P3 } from './mesh';
import { screw } from './parts';

/** What stands in the radio booth (story/booth.ts): mixing desk, microphone on its arm, lamp, screen. Who works there sits at +z of the desk and the screen. */
const TAU = Math.PI * 2, BLACK = '#17181b';
/** Smooth line through the points, `k` steps from one to the next. */
const line = (p: P3[], k: number): P3[] => Array.from({ length: (p.length - 1) * k + 1 }, (_, i) => curve(p, i / ((p.length - 1) * k)) as P3);
/** Width and depth of the desk's face, its height and tilt (degrees): the printed face and the lamps lie on it. */
export const MIXER = { w: 0.7, d: 0.4, y: 0.0865, tilt: 6.9 };
/** Place on the desk's face from the picture's pixels (1024 × 512). */
const px = (x: number): number => (x / 1024 - 0.5) * MIXER.w, py = (y: number): number => (y / 512 - 0.5) * MIXER.d;

/** 16 strips: four rotary knobs, two buttons and a fader each, every one where somebody left it; walnut cheeks, a padded rest, cables behind. */
export function mixer(m: Model): void {
  const t = Math.tan((MIXER.tilt * Math.PI) / 180), top = (z: number): number => MIXER.y - z * t;
  m.mat('paint', '#1d2025', { touch: 0.45 }).at([0, 0, 0], () => m.plate([[0.008, 0.208], [top(0.208) - 0.003, 0.212], [top(-0.212) - 0.003, -0.212], [0.03, -0.216], [0.008, -0.2]], -0.352, 0.352, { r: 0.004 }), 0, 0, 90);
  for (const s of [-1, 1]) m.mat('wood', '#6a4026', { touch: 0.7 }).at([s * 0.361, 0, 0], () => m.plate([[0.002, 0.2], [0.03, 0.222], [top(0.222) + 0.004, 0.222], [top(0.19) + 0.014, 0.19], [top(-0.19) + 0.014, -0.19], [top(-0.222) + 0.002, -0.222], [0.002, -0.2]], -0.009, 0.009, { r: 0.003 }), 0, 0, 90);
  m.mat('hide', '#1a1b1e', { touch: 0.85 }).at([0, 0.036, 0.227], () => m.cushion(0, 0, 0, 0.7, 0.042, 0.03, 0.0145, 0.001)); m.mat('rubber', '#111'); for (const x of [-0.3, 0.3]) for (const z of [-0.17, 0.17]) m.at([x, 0, z], () => m.lathe([[0.012, 0], [0.012, 0.009]], 12));
  const CAPS = ['#b8402f', '#3f7fbe', '#caa53f', '#6fa05f'];
  m.at([0, MIXER.y, 0], () => {
    for (let i = 0; i < 16; i++) {
      const x = px(34 + i * 54);
      for (let k = 0; k < 4; k++) m.at([x, 0.0004, py(40 + k * 46)], () => {
        m.mat('plastic', '#191a1d', { touch: 0.8 }).lathe([[0.0078, 0], [0.0076, 0.002], [0.006, 0.0035], [0.0054, 0.0125], [0.0046, 0.0136], [0, 0.0136]], 12); m.mat('plastic', CAPS[k], { touch: 0.6 }).at([0, 0.0133, 0], () => m.lathe([[0.0042, 0], [0.004, 0.0009], [0, 0.0011]], 10)); m.mat('plastic', '#eceae2').box(0, 0.0147, -0.0024, 0.0011, 0.0005, 0.0046, { r: 0 });
      }, (Math.sin(i * 2.1 + k) * 0.8 + Math.sin(i * 0.7 + k * 3) * 0.5) * 95);
      m.mat('plastic', i % 5 === 1 ? '#c33a2c' : '#8c9097', { touch: 0.8 }).box(x - 0.0065, 0.0022, py(222), 0.0068, 0.0044, 0.0095, { r: 0.0012 }); m.mat('plastic', i % 7 === 3 ? '#d6b13c' : '#5b5f66', { touch: 0.8 }).box(x - 0.0065, 0.0022, py(238), 0.0068, 0.0044, 0.0075, { r: 0.0012 });
      m.mat('plastic', '#050506').box(x, 0.0006, py(360), 0.0032, 0.0014, 0.176, { r: 0 });
      const z = py(288 + ((i * 67) % 150)); m.at([x, 0.0032, z], () => { m.mat('steel', '#8b8f93').box(0, 0, 0, 0.0016, 0.006, 0.004, { r: 0 }); m.mat('plastic', i > 13 ? '#c8402f' : '#cfd1d5', { touch: 0.85 }).plate([[-0.0062, -0.0135], [0.0062, -0.0135], [0.0062, 0.0135], [-0.0062, 0.0135]], 0.0022, 0.006, { r: 0.0012 }); for (const e of [-1, 1]) m.at([0, 0.0072, e * 0.0078], () => m.box(0, 0, 0, 0.0122, 0.0062, 0.0108, { r: 0.0018 }), 0, e * 14); m.mat('plastic', '#1b1c1e').box(0, 0.0064, 0, 0.0124, 0.001, 0.0013, { r: 0 }); });
    }
    m.mat('lam', '#e6e1cf', { touch: 0.5 }).box(px(440), 0.0008, py(497), 0.59, 0.0006, 0.014, { r: 0 }); // a strip of tape with the names on it
    m.mat('plastic', '#1b2350'); for (let i = 0; i < 16; i++) for (let q = 0; q < 3 + (i % 3); q++) m.at([px(34 + i * 54) - 0.009 + q * 0.0042, 0.0013, py(497)], () => m.box(0, 0, 0, 0.0009, 0.0003, 0.006 + ((i * 7 + q * 5) % 4) * 0.001, { r: 0 }), ((i * 31 + q * 47) % 70) - 35);
    m.mat('steel', '#8f9397'); for (const [a, b] of [[14, 8], [1012, 8], [14, 504], [1012, 504], [872, 8]] as P2[]) m.at([px(a), 0.0006, py(b)], () => screw(m, 0, 0, 0, 0.0038));
  }, 0, MIXER.tilt);
  m.mat('rubber', '#121214'); for (const [x, e] of [[-0.24, 0.05], [-0.19, -0.03], [-0.1, 0.1], [0.05, 0.02], [0.2, -0.06]] as P2[]) { m.at([x, 0.062, -0.213], () => m.lathe([[0.0085, 0], [0.0085, 0.03], [0.0055, 0.036], [0.004, 0.06]], 10), 0, -90); m.tube([[x, 0.062, -0.27], [x + e * 0.3, 0.05, -0.31], [x + e, 0.005, -0.345], [x + e * 2.2, 0.005, -0.36]], 0.0034, { bend: 0.03, n: 7 }); }
}

/** Broadcast microphone in its spider, on a sprung two-part arm clamped to the table's edge: foot `a`, elbow `b`, head `c`; it speaks down towards −z. */
export function micArm(m: Model, a: P3, b: P3, c: P3): void {
  const mix = (p: P3, q: P3, t: number): P3 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)], off = (p: P3, d: P3): P3 => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
  // clamp and socket
  m.mat('paint', '#23252a', { touch: 0.5 }); m.at([a[0], a[1] - 0.01, a[2]], () => { m.lathe([[0.024, 0], [0.024, 0.014], [0.019, 0.018], [0.0135, 0.024], [0.0135, 0.07], [0.011, 0.073], [0, 0.073]], 20); m.bar([0, 0.004, 0.0], [0, 0.004, 0.05], 0.034, 0.01, { r: 0.002 }); m.bar([0, 0.006, 0.046], [0, -0.07, 0.046], 0.034, 0.009, { r: 0.002 }, [0, 0, 1]); m.bar([0, -0.066, 0.05], [0, -0.066, 0], 0.03, 0.009, { r: 0.002 }); m.mat('chrome', '#b9bdc0').lathe([[0.0045, -0.1], [0.0045, -0.045], [0.011, -0.044], [0.011, -0.04], [0, -0.04]], 12); m.tube([[-0.022, -0.096, 0], [0.022, -0.096, 0]], 0.0028, { n: 7 }); });
  // two parallel rails to each part of the arm, its springs between them
  for (const [p, q, s] of [[off(a, [0, 0.055, 0]), b, 0.011], [b, c, 0.011]] as [P3, P3, number][]) {
    const d: P3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), up: P3 = Math.abs(d[1]) > l * 0.8 ? [1, 0, 0] : [0, 1, 0], w: P3 = up[0] ? [s, 0, 0] : [0, s, 0];
    m.mat('paint', '#2b2d32', { touch: 0.6 }); for (const e of [-1, 1]) m.tube([off(p, [w[0] * e, w[1] * e, 0]), off(q, [w[0] * e, w[1] * e, 0])], 0.0052, { n: 10 });
    m.mat('chrome', '#9da1a5', { touch: 0.5 }); const n = 26, f = (t: number): P3 => mix(p, q, lerp(0.12, 0.42, t)); m.tube(Array.from({ length: n * 8 + 1 }, (_, i): P3 => { const t = i / (n * 8), g = f(t), k = i * (TAU / 8), r = 0.0046; return up[0] ? [g[0] + Math.cos(k) * r, g[1], g[2] + Math.sin(k) * r] : [g[0], g[1] + Math.cos(k) * r, g[2] + Math.sin(k) * r]; }), 0.0008, { n: 4, cap: false }); m.tube([mix(p, q, 0.42), mix(p, q, 0.6)], 0.0012, { n: 5 });
  }
  m.mat('paint', '#1f2125'); for (const p of [off(a, [0, 0.055, 0]), b, c]) for (const e of [-1, 1]) m.at([p[0], p[1], p[2] + e * 0.008], () => m.plate(rrect(0.046, 0.034, 0.015, 5), -0.0014, 0.0014, { r: 0.0006 }), 0, 90); m.mat('chrome', '#aeb2b5'); for (const p of [b, c]) m.at([p[0], p[1], p[2] - 0.013], () => m.lathe([[0.009, 0], [0.009, 0.006], [0.006, 0.006], [0.006, 0.026]], 14), 0, 90);
  m.mat('rubber', '#101012').tube(line([off(c, [0.0, -0.02, 0.03]), off(c, [-0.05, 0.035, 0.03]), off(mix(c, b, 0.35), [0, 0.022, 0.006]), off(mix(c, b, 0.8), [0, 0.016, 0.006]), off(b, [0.02, 0.03, 0.01]), off(mix(b, a, 0.12), [-0.022, 0, 0.008]), off(mix(b, a, 0.55), [-0.017, 0, 0.008]), off(a, [-0.03, 0.06, 0.01]), off(a, [-0.05, -0.008, -0.04])], 6), 0.0031, { n: 7 });
  // the microphone
  m.at([c[0] + 0.005, c[1] - 0.045, c[2] - 0.035], () => {
    m.mat('paint', '#33363c', { touch: 0.7 }).lathe([[0, 0.088], [0.016, 0.088], [0.021, 0.083], [0.0245, 0.076], [0.0245, 0.07], [0.0235, 0.069], [0.0235, 0.066], [0.0245, 0.065], [0.0245, -0.018], [0.022, -0.02]], 28); m.mat('chrome', '#b0b4b7').lathe([[0.0255, 0.002], [0.0262, 0.004], [0.0262, 0.01], [0.0255, 0.012]], 28); m.mat('steel', '#7d8186').box(0, 0.045, -0.0247, 0.012, 0.022, 0.001, { r: 0 });
    m.mat('cloth', '#26282d').lathe([[0.0245, -0.016], [0.03, -0.024], [0.038, -0.045], [0.0415, -0.07], [0.041, -0.092], [0.035, -0.11], [0.022, -0.122], [0.008, -0.126], [0, -0.1265]].reverse() as P2[], 26);
    m.mat('paint', '#1c1e22', { touch: 0.5 }); for (const y of [0.008, 0.066]) m.tube(Array.from({ length: 28 }, (_, i): P3 => [Math.cos((i / 28) * TAU) * 0.053, y, Math.sin((i / 28) * TAU) * 0.053]), 0.0032, { closed: true, n: 8 }); for (let i = 0; i < 4; i++) { const g = (i + 0.5) * (TAU / 4); m.tube([[Math.cos(g) * 0.053, 0.008, Math.sin(g) * 0.053], [Math.cos(g) * 0.053, 0.066, Math.sin(g) * 0.053]], 0.0028, { n: 7 }); }
    m.mat('cloth', '#33353b'); for (const y of [0.012, 0.062]) m.tube(Array.from({ length: 16 }, (_, i): P3 => { const g = (i / 16) * TAU, r = i % 2 ? 0.026 : 0.0515; return [Math.cos(g) * r, y, Math.sin(g) * r]; }), 0.0011, { closed: true, n: 5 });
    m.mat('paint', '#1c1e22').tube([[-0.053, 0.037, 0], [-0.062, 0.037, 0], [-0.062, 0.09, 0.004], [0, 0.108, 0.006], [0.062, 0.09, 0.004], [0.062, 0.037, 0], [0.053, 0.037, 0]], 0.0038, { bend: 0.016, n: 8 });
  }, 0, 60);
}

/** How the lamp's shade is turned (degrees about y, then x): it shines down on the papers before her. */
export const LAMP = { yaw: 45, tip: 57 };
/** Lamp on a round foot, goose neck, enamel shade rolled at its lip: foot `a`, middle of the shade `c`. */
export function neckLamp(m: Model, a: P3, c: P3): void {
  m.at(a, () => { m.mat('paint', '#7a1f1a', { touch: 0.5 }).lathe([[0.056, 0], [0.058, 0.004], [0.056, 0.011], [0.03, 0.019], [0.011, 0.024], [0.009, 0.034], [0, 0.034]], 28); m.mat('plastic', '#121214').at([0.028, 0.017, 0], () => m.lathe([[0.007, 0], [0.006, 0.006], [0, 0.0065]], 12)); });
  m.mat('steel', '#8b8f93', { touch: 0.5 }).tube(line([[a[0], a[1] + 0.03, a[2]], [a[0], a[1] + 0.26, a[2] + 0.005], [a[0] + 0.012, c[1] - 0.035, a[2] + 0.02], [c[0] + 0.07, c[1] + 0.046, c[2] + 0.076], [c[0] + 0.036, c[1] + 0.034, c[2] + 0.036]], 9), 0.0055, { n: 10 });
  m.at(c, () => { m.mat('paint', '#7a1f1a', { touch: 0.5 }).sheet((u, v) => { const t = -u * TAU, r = v < 0.1 ? 0.016 + v * 0.05 : 0.021 + 0.058 * ((v - 0.1) / 0.9) ** 0.8 + (v > 0.97 ? 0.002 : 0); return [Math.cos(t) * r, 0.06 - v * 0.115, Math.sin(t) * r]; }, 32, 12, 0.0016); m.mat('plastic', '#141416').lathe([[0.0165, 0.035], [0.0175, 0.064], [0.013, 0.072], [0, 0.073]], 16); }, LAMP.yaw, LAMP.tip);
}

/** Screen, keyboard and mouse; the picture (0.574 × 0.33) goes at y = 0.315, z = −0.001. */
export function workPlace(m: Model): void {
  m.at([0, 0, 0], () => screen(m, 0.6)); m.at([0.02, 0, 0.24], () => keyboard(m), 3);
  m.mat('plastic', '#1c1d20', { touch: 0.9 }).cushion(0.31, 0.016, 0.25, 0.06, 0.033, 0.106, 0.015, 0.006); m.mat('rubber', '#101012'); m.at([0.31, 0.031, 0.215], () => m.box(0, 0, 0, 0.006, 0.008, 0.016, { r: 0.002 })); m.tube(line([[0.31, 0.014, 0.2], [0.3, 0.004, 0.12], [0.24, 0.004, 0.03], [0.2, 0.004, -0.08]], 6), 0.0022, { n: 6 }); m.tube(line([[0.02, 0.01, 0.17], [-0.02, 0.004, 0.11], [-0.14, 0.004, 0.04], [-0.12, 0.004, -0.1]], 6), 0.0022, { n: 6 });
}

/** What the joiner made: the shelf under the notes, the door in its frame, the sign's box. `w` half width of the room, `d` its front wall, `b` its back wall. */
export function joinery(m: Model, w: number, d: number, b: number): void {
  m.hung = true; m.mat('wood', '#5a3c28', { touch: 0.6 }).box(0, 1.03, d - 0.05, 2 * w, 0.042, 0.1, { r: 0.006, grain: 'x' }); for (const x of [-1.1, 0, 1.1]) m.box(x, 0.985, d - 0.028, 0.03, 0.05, 0.05, { r: 0.004 });
  m.mat('wood', '#4b3122'); const D: [number, number] = [0.61, 1.49]; for (const x of D) m.box(x, 1.06, b + 0.024, 0.07, 2.12, 0.048, { r: 0.006 }); m.box((D[0] + D[1]) / 2, 2.1, b + 0.024, D[1] - D[0] + 0.07, 0.07, 0.048, { r: 0.006, grain: 'x' }); m.mat('wood', '#5e3f2a', { touch: 0.45 }).box(1.05, 1.035, b + 0.018, 0.8, 2.05, 0.036, { r: 0.003 });
  m.mat('plastic', BLACK, { touch: 0.5 }).box(0, 2.08, d - 0.036, 0.5, 0.2, 0.072, { r: 0.012 }); m.mat('steel', '#7d8186'); for (const x of [-0.18, 0.18]) m.box(x, 2.19, d - 0.02, 0.03, 0.05, 0.003, { r: 0 });
}
