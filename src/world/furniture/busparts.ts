import { getMaterialDetail } from '../materials';
import type { Model, P2, P3 } from './mesh';
import { screw } from './parts';

/** What sits in the college bus of the last scene (story/busride.ts): seats, their grab handles, the radio by the driver. Front +z. */
const TAU = Math.PI * 2, step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BLUE = '#232f4f', NAVY = '#1a233c', SEAM = '#6f7890';

/**
 * Coach seat, 0.43 wide: a cushion with a hollow where one sits, a back `h` high that leans 10°, both with a pleated middle
 * between side pads, welts along them. It keeps inside the seat of tools/props/bus.py `seat`, whose place it takes: the
 * cast sits by those numbers. Origin on the floor below the middle; frame, pan and the grey back plate stay with the bus.
 */
export function busSeat(m: Model, h: number): void {
  const fine = getMaterialDetail() > 0, N = fine ? 44 : 24, W = 0.211;
  // --- back: rings round its section, from the cushion up to the rounded top
  const half = (y: number): number => W * (1 - 0.17 * step(0.44 * h / 0.65, h, y)), groove = h - 0.19;
  const ridge = (x: number, y: number): number => { // how far the front stands out from the plain pad
    const a = Math.abs(x), k = half(y) / W, side = step(0.108 * k, 0.13 * k, a), head = step(groove - 0.012, groove + 0.03, y);
    const pleat = -0.006 * (1 - Math.abs(Math.sin((y / 0.082) * Math.PI)) ** 0.45) * (1 - side);
    return (1 - head) * (0.004 + side * 0.014 + pleat) + head * (0.016 - 0.02 * (x / 0.2) ** 2) - 0.013 * Math.exp(-(((y - groove) / 0.011) ** 2));
  };
  const V = [0.012, 0.05, ...Array.from({ length: fine ? 26 : 12 }, (_, i, a = fine ? 26 : 12) => 0.07 + ((i + 1) / a) * (h - 0.115)), h - 0.03, h - 0.014, h - 0.004, h], nv = V.length - 1;
  const back = (u: number, v: number): P3 => {
    const q = v * nv, i = Math.min(nv - 1, Math.floor(q)), y = V[i] + (V[i + 1] - V[i]) * (q - i), t = -u * TAU, c = Math.cos(t), s = Math.sin(t), top = Math.sqrt(Math.max(0, 1 - Math.max(0, (y - (h - 0.045)) / 0.045) ** 2));
    const x = Math.sign(c) * Math.abs(c) ** 0.42 * (half(y) - 0.02 * (1 - top)), z = Math.sign(s) * Math.abs(s) ** 0.55 * 0.036 * (0.25 + 0.75 * top);
    return [x, y, z + (s > 0 ? ridge(x, y) * Math.min(1, s * 2.2) * top : 0)];
  };
  m.at([0, 0.42, -0.205], () => {
    m.mat('hide', BLUE, { touch: 0.5 }).sheet(back, N, nv, 0.0006, { su: 1.0, sv: h, one: true, touch: (_u, v) => 0.35 + 0.55 * step(0.8, 1, v) });
    if (fine) {
      m.mat('plastic', SEAM); for (const e of [-1, 1]) m.tube(Array.from({ length: 15 }, (_, i): P3 => { const y = 0.075 + (i / 14) * (groove - 0.085), x = e * 0.119 * (half(y) / W); return [x, y, 0.0385 + ridge(x, y) + 0.0005]; }), 0.0022, { n: 6 });
      m.tube(Array.from({ length: 13 }, (_, i): P3 => { const x = (i / 12 - 0.5) * 2 * (half(groove) - 0.02); return [x, groove, 0.037 + ridge(x, groove)]; }), 0.0022, { n: 6 });
      m.mat('hide', NAVY); m.tube([[-half(h - 0.1) + 0.02, h - 0.1, -0.0355], [0, h - 0.1, -0.037], [half(h - 0.1) - 0.02, h - 0.1, -0.0355]], 0.0018, { n: 5 }); // seam of the cover behind
    }
  }, 0, -10);
  // --- cushion
  const nx = fine ? 30 : 14, nz = fine ? 26 : 12, D = 0.208, pad = (u: number, v: number): P3 => {
    const a = (u - 0.5) * 2, b = (v - 0.5) * 2, r = (q: number): number => Math.sign(q) * (1 - (1 - Math.abs(q)) ** 1.25), x = r(a) * 0.211, z = 0.02 - r(b) * D, e = Math.max(Math.abs(x) / 0.211, Math.abs(z - 0.02) / D), rim = Math.sqrt(Math.max(0, 1 - Math.max(0, (e - 0.84) / 0.16) ** 2));
    const side = step(0.112, 0.136, Math.abs(x)), pleat = -0.006 * (1 - Math.abs(Math.sin(((z + 0.19) / 0.078) * Math.PI)) ** 0.45) * (1 - side), dent = -0.014 * Math.exp(-((x / 0.11) ** 2) - ((z + 0.03) / 0.13) ** 2);
    return [x, 0.425 + 0.061 * rim + (0.002 + side * 0.004 + pleat + dent) * rim, z];
  };
  m.mat('hide', BLUE, { touch: 0.6 }).sheet(pad, nx, nz, 0.0006, { su: 0.43, sv: 0.42, one: true, touch: (_u, v) => 0.45 + 0.4 * step(0.25, 0, v) });
  const edge: P2[] = []; for (let i = 0; i < (fine ? 40 : 20); i++) { const t = (i / (fine ? 40 : 20)) * TAU, c = Math.cos(t), s = Math.sin(t); edge.push([Math.sign(c) * Math.abs(c) ** 0.24 * 0.21, 0.02 + Math.sign(s) * Math.abs(s) ** 0.24 * 0.207]); }
  m.mat('hide', NAVY, { touch: 0.3 }).plate(edge, 0.376, 0.427, { r: fine ? 0.012 : 0 });
  if (fine) { m.mat('plastic', SEAM).tube(edge.map(([x, z]): P3 => [x * 1.003, 0.4275, 0.02 + (z - 0.02) * 1.003]), 0.0026, { closed: true, n: 6 }); for (const e of [-1, 1]) m.tube(Array.from({ length: 12 }, (_, i): P3 => { const u = 0.5 + e * 0.5 * (1 - (1 - 0.124 / 0.211) ** 0.8), p = pad(u, 0.08 + (i / 11) * 0.84); return [p[0], p[1] + 0.0006, p[2]]; }), 0.0022, { n: 6 }); }
}
/** Grab handle on the aisle corner of a seat's back; `e` = ±1, the side of the seat. Same origin as the seat. */
export function busHandle(m: Model, h: number, e: number): void {
  m.at([0, 0.42, -0.205], () => {
    m.mat('plastic', '#d9a514', { touch: 0.9 }).tube([[e * 0.166, h - 0.07, -0.012], [e * 0.166, h + 0.01, -0.012], [e * 0.148, h + 0.05, -0.012], [e * 0.075, h + 0.05, -0.012], [e * 0.055, h + 0.03, -0.012], [e * 0.055, h - 0.03, -0.012]], 0.0105, { bend: 0.028, n: 12 });
    m.mat('plastic', '#1b1c1f'); for (const [x, y] of [[0.055, h - 0.002], [0.1665, h - 0.028]] as P2[]) m.at([e * x, y, -0.012], () => m.lathe([[0.0105, -0.008], [0.019, -0.006], [0.0175, 0.004], [0.0105, 0.008]], 16));
  }, 0, -10);
}
/** Car radio in a housing strapped onto the tool box: 27 × 8.5 × 13 cm, origin in its middle; the lit scale (17 × 4.7 cm) is put on by the caller. */
export function busRadio(m: Model): void {
  m.mat('paint', '#25272b', { touch: 0.45 }).box(0, 0, -0.006, 0.262, 0.078, 0.118, { r: 0.004 });
  m.mat('plastic', '#1b1c1f', { touch: 0.75 }).box(0, 0, 0.057, 0.27, 0.085, 0.017, { r: 0.0055 }); m.mat('gloss', '#08090a').box(0, 0.003, 0.0655, 0.176, 0.053, 0.0016, { r: 0.0006 });
  for (const [a, b, w, k] of [[0, 0.0305, 0.18, 0.003], [0, -0.0245, 0.18, 0.003]]) m.mat('chrome', '#b3b7ba').box(a, b, 0.0662, w, k, 0.0028, { r: 0.001 }); for (const e of [-1, 1]) m.box(e * 0.0895, 0.003, 0.0662, 0.003, 0.058, 0.0028, { r: 0.001 });
  for (let i = 0; i < 6; i++) m.mat('plastic', '#2f3237', { touch: 0.9 }).box(-0.07 + i * 0.028, -0.0335, 0.0665, 0.0235, 0.0095, 0.005, { r: 0.0016 });
  m.mat('plastic', '#050505').box(0, 0.0372, 0.0655, 0.122, 0.0038, 0.0012, { r: 0 });
  for (const e of [-1, 1]) m.at([e * 0.115, -0.002, 0.065], () => {
    m.mat('plastic', '#34373c').lathe([[0.0185, 0], [0.018, 0.0022], [0.0145, 0.003]], 32); m.mat('chrome', '#b9bcc0', { touch: 0.9 }).lathe([[0.0132, 0.002], [0.0132, 0.017], [0.0118, 0.0196], [0, 0.0198]], 36);
    m.mat('steel', '#8d9195'); for (let i = 0; i < 26; i++) m.at([0, 0, 0], () => m.box(0.0132, 0.0095, 0, 0.0013, 0.0125, 0.0015, { r: 0 }), (i / 26) * 360); m.mat('plastic', '#15161a').at([0, 0.01995, 0], () => m.box(0.0066, 0, 0, 0.008, 0.0006, 0.0014, { r: 0 }), 130 + e * 60);
  }, 0, 90);
  for (const e of [-1, 1]) for (const y of [-0.035, 0.035]) m.mat('steel', '#a9adb1').at([e * 0.1275, y, 0.0652], () => screw(m, 0, 0, 0, 0.0034), 0, 90);
  // strap over it, its feet screwed down; aerial lead and wires behind
  m.mat('steel', '#7d8286').box(0, 0.0405, -0.02, 0.27, 0.003, 0.026, { r: 0.001 }); for (const e of [-1, 1]) { m.box(e * 0.1335, -0.001, -0.02, 0.003, 0.083, 0.026, { r: 0.001 }); m.box(e * 0.148, -0.041, -0.02, 0.032, 0.003, 0.026, { r: 0.001 }); m.at([e * 0.15, -0.0395, -0.02], () => screw(m, 0, 0, 0, 0.005)); }
  m.mat('rubber', '#17181a').tube([[0.07, 0.01, -0.062], [0.08, 0.012, -0.09], [0.12, -0.02, -0.1], [0.17, -0.0385, -0.08], [0.2, -0.0385, -0.02], [0.215, -0.07, 0.02], [0.22, -0.2, 0.02]], 0.0032, { bend: 0.03, n: 8 }); m.tube([[-0.05, 0, -0.062], [-0.06, 0, -0.085], [-0.1, -0.02, -0.095], [-0.15, -0.039, -0.1]], 0.0045, { bend: 0.03, n: 8 });
}
