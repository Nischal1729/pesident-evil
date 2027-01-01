import { curve, lerp, rrect, type Model, type P2, type P3 } from './mesh';
import { glide, loft, screw } from './parts';

/** BE's 13th floor: canteen, hall, reading room, faculty zone, terrace (2021 walk, 5:18–6:56). Chairs face +z; tables and benches are long along x. */
const TAU = Math.PI * 2, ALU = '#aab0b4', MAHOGANY = '#4d2417', INK = '#191a1d';
const ease = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const rnd = (a: number, b = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Square → square with round corners (`k` 0 … 1 round), both −1 … 1. */
const squircle = (x: number, y: number, k: number): P2 => [lerp(x, x * Math.sqrt(1 - (y * y) / 2), k), lerp(y, y * Math.sqrt(1 - (x * x) / 2), k)];

/** Canteen chair: one moulded shell, its seat turned down all round into an apron, on four splayed aluminium tubes. */
function tubChair(m: Model): void {
  const S = [[0.228, 0.392, 0.19], [0.238, 0.43, 0.205], [0.212, 0.452, 0.226], [0.1, 0.449, 0.244], [-0.06, 0.436, 0.245], [-0.145, 0.45, 0.238], [-0.188, 0.512, 0.218], [-0.213, 0.61, 0.21], [-0.246, 0.74, 0.216], [-0.266, 0.826, 0.212], [-0.272, 0.852, 0.19]], f = m.lod;
  m.mat('plastic', '#b31626', { tint: true }).sheet((u, v) => {
    const x = u * 2 - 1, a = Math.abs(x), [z, y, w] = curve(S, v), b = ease((v - 0.46) / 0.2), skirt = ((Math.max(0, a - 0.8) / 0.2) ** 1.6) * 0.052 * (1 - b) * ease(v / 0.18), top = ease((v - 0.9) / 0.1);
    return [-x * (w + 0.012 * (1 - b) * ease((a - 0.8) / 0.2)), y - skirt - (1 - a * a) * 0.01 * (1 - b) - (1 - a * a) * 0.012 * top - a ** 6 * 0.03 * top, z + a * a * 0.034 * b - skirt * 0.05];
  }, f ? 9 : 10, f ? 11 : 14, 0.006, { su: 0.45, sv: 0.9, touch: (u, v) => (v < 0.55 ? 0.6 + 0.25 * (1 - Math.abs(u - 0.5) * 2) : 0.5 + 0.35 * ease((v - 0.8) / 0.2)) });
  if (!f) m.sheet((u, v) => { const x = u * 2 - 1; return [x * lerp(0.214, 0.232, ease(v * 1.5)), 0.497 - v * 0.102, -0.184 + x * x * 0.03 + 0.006 * v]; }, 6, 1, 0.005, { one: true }); // the apron under the back
  for (const s of [-1, 1]) for (const [z, z1] of [[0.175, 0.218], [-0.13, -0.232]]) { m.mat('plastic', '#b31626', { tint: true }).tube([[s * 0.197, 0.43, z], [s * 0.202, 0.365, lerp(z, z1, 0.16)]], 0.0175, { n: 6 }); m.mat('steel', ALU, { touch: 0.45 }).tube([[s * 0.2, 0.4, lerp(z, z1, 0.08)], [s * 0.228, 0.014, z1]], 0.0125, { n: 7 }); if (!f) glide(m, s * 0.228, z1, 0.015); }
}
/** Visitor's chair of the study hall: padded seat, padded back with round shoulders, black oval tube. */
function padChair(m: Model): void {
  const f = m.lod, n = 6;
  m.mat('cloth', INK, { touch: 0.6 }).cushion(0, 0.452, 0.012, 0.47, 0.066, 0.44, 0.028, 0.014, { n: 5 });
  m.at([0, 0.715, -0.222], () => {
    const pad = (o: number, side: number): void => { m.sheet((u, v) => { const [x, y] = squircle((u * 2 - 1) * side, v * 2 - 1, 0.62), e = Math.max(0, 1 - Math.max(Math.abs(u * 2 - 1), Math.abs(v * 2 - 1)) ** 4); return [x * 0.255 * (1 + y * 0.06), y * 0.215, o * (0.006 + 0.02 * Math.sqrt(e)) + x * x * 0.05]; }, f ? 14 : 12, 9, 0.006, { one: true }); };
    m.mat('cloth', INK, { touch: 0.55 }); pad(1, 1); m.mat('plastic', '#141517', { touch: 0.5 }); pad(-1, -1);
  }, 0, -11);
  m.mat('paint', '#1d1f22', { touch: 0.5 }); for (const s of [-1, 1]) {
    m.tube([[s * 0.232, 0.014, 0.235], [s * 0.222, 0.408, 0.2], [s * 0.222, 0.408, -0.19], [s * 0.232, 0.014, -0.265]], 0.0115, { bend: 0.045, n }); m.tube([[s * 0.17, 0.41, -0.08], [s * 0.17, 0.418, -0.212], [s * 0.172, 0.55, -0.236], [s * 0.172, 0.7, -0.262]], 0.0105, { bend: 0.05, n }); if (!f) { glide(m, s * 0.232, 0.235, 0.014); glide(m, s * 0.232, -0.265, 0.014); }
  }
  for (const z of [0.14, -0.12]) m.tube([[-0.222, 0.41, z], [0.222, 0.41, z]], 0.009, { n });
}
/** Garden armchair of woven plastic: round back, arms that run down into the front legs. */
function wovenChair(m: Model): void {
  const f = m.lod, S = [[0.235, 0.405, 0.2], [0.24, 0.43, 0.215], [0.2, 0.448, 0.232], [0.05, 0.435, 0.238], [-0.1, 0.432, 0.232], [-0.17, 0.46, 0.225], [-0.2, 0.55, 0.232], [-0.225, 0.68, 0.245], [-0.255, 0.79, 0.235], [-0.265, 0.825, 0.2]];
  m.mat('cloth', '#1c1d1f', { touch: 0.7 }).sheet((u, v) => { const x = u * 2 - 1, a = Math.abs(x), [z, y, w] = curve(S, v), b = ease((v - 0.45) / 0.2); return [-x * w, y + a ** 3 * 0.02 * (1 - b) - a ** 4 * 0.05 * ease((v - 0.8) / 0.2), z + a * a * 0.085 * b]; }, f ? 7 : 11, f ? 11 : 15, 0.009, { su: 1.4, sv: 2.4 });
  m.mat('plastic', '#17181a', { touch: 0.5 }); for (const s of [-1, 1]) {
    m.sweep(rrect(0.044, 0.02, 0.008, 1), Array.from({ length: f ? 7 : 13 }, (_, i): P3 => curve([[s * 0.236, 0.668, -0.158], [s * 0.262, 0.672, -0.1], [s * 0.281, 0.664, 0.0], [s * 0.286, 0.648, 0.12], [s * 0.28, 0.61, 0.2], [s * 0.264, 0.52, 0.228], [s * 0.244, 0.43, 0.215]], i / (f ? 6 : 12)) as P3));
    m.tube([[s * 0.24, 0.435, 0.212], [s * 0.262, 0.0, 0.25]], 0.019, { n: 7, taper: 0.62 }); m.tube([[s * 0.2, 0.43, -0.12], [s * 0.238, 0.0, -0.265]], 0.019, { n: 7, taper: 0.62 });
  }
  if (!f) for (const z of [0.2, -0.13]) m.bar([-0.23, 0.412, z], [0.23, 0.412, z], 0.02, 0.03, { r: 0.004 });
}
/** High swivel chair of the gazebos: a blue shell with low sides and a slot in its back, gas column, foot ring, star on glides. */
function swivelStool(m: Model): void {
  const f = m.lod, S = [[0.19, 0.705, 0.17], [0.205, 0.735, 0.19], [0.17, 0.756, 0.205], [0.03, 0.744, 0.218], [-0.1, 0.748, 0.22], [-0.165, 0.79, 0.218], [-0.195, 0.87, 0.21], [-0.215, 0.97, 0.195], [-0.222, 1.005, 0.165]];
  m.mat('plastic', '#5f93c4', { tint: true }).sheet((u, v) => { const x = u * 2 - 1, a = Math.abs(x), [z, y, w] = curve(S, v), b = ease((v - 0.5) / 0.25), side = a ** 3 * 0.15 * ease((v - 0.12) / 0.4) * (1 - ease((v - 0.72) / 0.28)); return [-x * (w + side * 0.22), y + side - a ** 4 * 0.04 * ease((v - 0.85) / 0.15), z + a * a * 0.1 * b]; }, f ? 10 : 12, f ? 10 : 16, 0.006, { hole: f ? undefined : (u, v) => Math.abs(u - 0.5) < 0.2 && v > 0.64 && v < 0.72 });
  m.mat('steel', '#3b3f44').box(0, 0.728, 0, 0.2, 0.01, 0.2, { r: 0.003 }); m.mat('plastic', '#17181a').lathe([[0.024, 0.5], [0.024, 0.7], [0.034, 0.705], [0.034, 0.724]], f ? 7 : 12); m.mat('chrome', '#b9bdc0', { touch: 0.5 }).lathe([[0.0275, 0.1], [0.0275, 0.42], [0.031, 0.425], [0.031, 0.5], [0.025, 0.505]], f ? 7 : 12); m.tube([[0.15, 0.725, 0.03], [0.05, 0.715, 0.01]], 0.005, { n: 6 });
  const N = f ? 10 : 22; m.tube(Array.from({ length: N }, (_, i): P3 => [Math.cos((i / N) * TAU) * 0.21, 0.29, Math.sin((i / N) * TAU) * 0.21]), 0.0095, { closed: true, n: f ? 4 : 6, touch: 0.85 }); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.3; m.tube([[Math.cos(a) * 0.025, 0.315, Math.sin(a) * 0.025], [Math.cos(a) * 0.21, 0.29, Math.sin(a) * 0.21]], 0.006, { n: 6 }); }
  m.lathe([[0.036, 0.07], [0.042, 0.085], [0.042, 0.125], [0.03, 0.135]], f ? 7 : 12); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, c = Math.cos(a), s = Math.sin(a); m.tube([[c * 0.03, 0.105, s * 0.03], [c * 0.17, 0.088, s * 0.17], [c * 0.285, 0.05, s * 0.285]], 0.0165, { n: f ? 4 : 7, bend: 0.05, taper: 0.7 }); if (!f) { m.mat('plastic', '#121315'); m.at([c * 0.28, 0, s * 0.28], () => m.lathe([[0.02, 0], [0.022, 0.006], [0.016, 0.02], [0.007, 0.024], [0.007, 0.05]], 12)); m.mat('chrome', '#b9bdc0', { touch: 0.5 }); } }
}

/** Canteen table `l` long: black polished top in a pale edge band, H legs of square tube on foot bars; `fell` 1: on its side, legs to +z. */
function canteenTable(m: Model, l: number, fell = 0): void {
  const body = (): void => {
    const f = m.lod; m.mat('gloss', '#1b1f21', { touch: 0.75 }).plate(rrect(l, 0.84, 0.018, f ? 1 : 4), 0.732, 0.755, { r: f ? 0 : 0.003, grain: 'x' }); m.mat('lam', '#c9cccd', { touch: 0.5 }).plate(rrect(l + 0.012, 0.852, 0.022, f ? 1 : 4), 0.692, 0.733, { r: f ? 0 : 0.004, grain: 'x' });
    m.mat('paint', '#9aa1a6', { touch: 0.35 }); for (const z of [-0.14, 0.14]) m.bar([-l * 0.4, 0.668, z], [l * 0.4, 0.668, z], 0.03, 0.046, { r: 0.003 });
    for (const k of [-0.36, 0, 0.36]) { const x = k * l; m.box(x, 0.032, 0, 0.056, 0.05, 0.7, { r: 0.005 }); for (const z of [-0.14, 0.14]) m.box(x, 0.36, z, 0.046, 0.64, 0.066, { r: 0.004 }); m.box(x, 0.37, 0, 0.034, 0.05, 0.216, { r: 0.003 }); m.box(x, 0.684, 0, 0.07, 0.014, 0.66, { r: 0.002 }); if (!f) { m.mat('plastic', '#1a1b1d'); for (const z of [-0.325, 0.325]) m.box(x, 0.005, z, 0.05, 0.01, 0.045, { r: 0.002 }); m.mat('paint', '#9aa1a6', { touch: 0.35 }); } }
  };
  if (fell) m.at([0, 0.428, 0.415], body, 0, -90); else body();
}
/** High table of the gazebos: pale top with a dark edge, square steel frame with low stretchers on foot plates. */
function highTable(m: Model, l: number, d: number, h: number): void {
  const f = m.lod, x = l / 2 - 0.06, z = d / 2 - 0.06, G = '#8d969c'; m.mat('lam', '#d6d8d6', { touch: 0.7 }).plate(rrect(l, d, 0.012, f ? 1 : 3), h - 0.036, h, { r: f ? 0 : 0.003, grain: 'x', side: ['lam', '#54504a'] });
  m.mat('paint', G, { touch: 0.45 }); for (const s of [-1, 1]) { m.box(0, h - 0.062, s * z, 2 * x, 0.05, 0.04, { r: 0.003 }); m.box(s * x, h - 0.062, 0, 0.04, 0.05, 2 * z, { r: 0.003 }); m.box(s * x, 0.3, 0, 0.034, 0.044, 2 * z, { r: 0.003 }); for (const t of [-1, 1]) { m.box(s * x, (h - 0.04) / 2, t * z, 0.05, h - 0.045, 0.05, { r: 0.004 }); if (!f) { m.box(s * x, 0.004, t * z, 0.085, 0.008, 0.085, { r: 0.002 }); } } }
  m.box(0, 0.3, 0, 2 * x, 0.044, 0.034, { r: 0.003 });
}
/** Terrace table on Y legs with a bench at each side (benches ± 0.72). */
function picnicTable(m: Model, l: number): void {
  const f = m.lod, G = '#9aa2a6', slab = (z: number, w: number, y: number, L: number): void => { m.mat('gloss', '#8e9496', { touch: 0.8 }).plate(rrect(L, w, 0.012, f ? 1 : 3), y - 0.022, y, { r: f ? 0 : 0.003, grain: 'x', side: ['veneer', '#4f3a2e'] }); m.mat('paint', G, { touch: 0.4 }); for (const t of [-1, 1]) m.box(0, y - 0.045, z + t * (w / 2 - 0.05), L - 0.1, 0.046, 0.036, { r: 0.003 }); };
  m.at([0, 0, 0], () => slab(0, 0.8, 0.765, l)); for (const s of [-1, 1]) {
    const x = s * (l / 2 - 0.22); m.mat('paint', G, { touch: 0.4 }).box(x, 0.2, 0, 0.056, 0.4, 0.056, { r: 0.004 }); m.box(x, 0.004, 0, 0.13, 0.008, 0.13, { r: 0.002 }); for (const t of [-1, 1]) m.bar([x, 0.385, t * 0.012], [x, 0.71, t * 0.33], 0.05, 0.05, { r: 0.004 }); m.box(x, 0.706, 0, 0.05, 0.036, 0.72, { r: 0.003 }); if (!f) m.plate([[x - 0.026, -0.05], [x + 0.026, -0.05], [x + 0.026, 0.05], [x - 0.026, 0.05]], 0.36, 0.44, { r: 0.004 });
    m.at([0, 0, s * 0.72], () => { slab(0, 0.36, 0.452, l); m.mat('paint', G, { touch: 0.35 }); for (const a of [-1, -0.34, 0.34, 1]) for (const t of [-1, 1]) { const X = a * (l / 2 - 0.12); m.box(X, 0.2, t * 0.13, 0.04, 0.4, 0.04, { r: 0.003 }); if (!f) m.box(X, 0.004, t * 0.13, 0.066, 0.008, 0.066, { r: 0.002 }); } for (const a of [-1, 1]) m.box(a * (l / 2 - 0.12), 0.407, 0, 0.036, 0.046, 0.26, { r: 0.003 }); });
  }
}
/** Board leg with a plinth and a cap, `w` wide (x), `d` deep. */
const pedestal = (m: Model, x: number, z: number, w: number, d: number, h: number): void => { m.box(x, 0.035, z, w + 0.05, 0.07, d + 0.05, { r: 0.006, grain: 'x' }); m.box(x, h / 2, z, w, h, d, { r: 0.005, grain: 'y' }); m.box(x, h - 0.02, z, w + 0.036, 0.04, d + 0.036, { r: 0.006, grain: 'x' }); if (!m.lod) for (const s of [-1, 1]) m.box(x, h / 2 + 0.01, z + s * (d / 2 + 0.002), w - 0.1, h - 0.24, 0.006, { r: 0.0025, grain: 'y' }); };
/** Study table of `n` pieces of 2 m: mahogany under a plate of frosted glass, a dark woven strip lying beneath it. */
function glassTable(m: Model, n: number): void {
  const f = m.lod; for (let i = 0; i < n; i++) m.at([(i - (n - 1) / 2) * 2, 0, 0], () => {
    m.mat('veneer', MAHOGANY, { touch: 0.55 }).plate(rrect(1.994, 1.2, 0.02, f ? 1 : 3), 0.694, 0.736, { r: f ? 0 : 0.006, grain: 'x' }); for (const s of [-1, 1]) m.box(0, 0.655, s * 0.5, 1.7, 0.08, 0.026, { r: 0.003, grain: 'x' }); for (const x of [-0.68, 0.68]) m.at([x, 0, 0], () => pedestal(m, 0, 0, 0.66, 0.11, 0.69), 90);
    m.mat('gloss', '#b7cac5', { touch: 0.8 }).plate(rrect(1.98, 1.19, 0.03, f ? 1 : 5), 0.738, 0.748, { r: f ? 0 : 0.003 }); m.mat('cloth', '#3b3d39').plate(rrect(0.9, 0.24, 0.004, 1), 0.7482, 0.7488); 
    if (!f) { m.mat('chrome', '#a8acaf'); for (const a of [-1, 1]) for (const b of [-1, 1]) m.at([a * 0.9, 0.748, b * 0.5], () => m.lathe([[0.012, 0], [0.011, 0.003], [0, 0.0035]], 12)); }
  });
}
/** Booth bench `w` long: mahogany laminate, hide seat and back; its front slopes in to the foot. `two` 1: one on each side of the same back. */
function boothBench(m: Model, w: number, two = 0): void {
  const f = m.lod, W = w / 2, half = (): void => {
    m.mat('veneer', MAHOGANY, { touch: 0.3 }).at([0, 0, 0], () => m.plate([[0, 0.05], [0, 0.31], [0.1, 0.375], [0.37, 0.375], [0.37, 0.05]], -W, W, { r: f ? 0 : 0.004 }), 0, 0, 90); // (side view: x up, z out)
    m.mat('hide', '#43231b', { touch: 0.85 }); const n = Math.round(w / 0.58), q = (w - 0.02) / n; for (let i = 0; i < n; i++) { const x = -W + 0.01 + q * (i + 0.5); m.cushion(x, 0.408, 0.225, q - 0.004, 0.07, 0.34, 0.022, 0.012, { n: 5 }); m.at([x, 0.7, 0.068], () => m.at([0, 0, 0], () => m.cushion(0, 0, 0, q - 0.004, 0.034, 0.5, 0.014, 0.01, { n: 5 }), 0, 90), 0, -5); }
  };
  half(); if (two) m.at([0, 0, 0], half, 180); // (the other side)
  m.mat('veneer', MAHOGANY, { touch: 0.45 }); for (const s of two ? [-1, 1] : [1]) m.at([0, 0, 0], () => m.plate([[0, two ? 0 : -0.05], [0, 0.05], [1.06, two ? 0.032 : 0.012], [1.06, two ? 0 : -0.05]], -W, W, { r: f ? 0 : 0.003 }), s < 0 ? 180 : 0, 0, 90);
  m.mat('veneer', '#5d2f20', { touch: 0.8 }).box(0, 1.075, two ? 0 : -0.018, w + 0.012, 0.034, two ? 0.092 : 0.088, { r: 0.009, grain: 'x' });
}
/** Booth table: a board on one broad leg and the wall, frosted glass on it. */
function boothTable(m: Model, l: number, d: number): void {
  const f = m.lod; m.mat('veneer', MAHOGANY, { touch: 0.5 }).plate(rrect(l, d, 0.02, f ? 1 : 4), 0.692, 0.738, { r: f ? 0 : 0.007, grain: 'x' }); m.mat('gloss', '#b7cac5', { touch: 0.8 }).plate(rrect(l - 0.03, d - 0.03, 0.02, f ? 1 : 4), 0.74, 0.75, { r: f ? 0 : 0.003 }); m.mat('cloth', '#3b3d39').plate(rrect(0.62, 0.17, 0.004, 1), 0.7502, 0.7508);
  m.mat('veneer', MAHOGANY, { touch: 0.25 }); m.at([l / 2 - 0.42, 0, 0], () => pedestal(m, 0, 0, 0.3, 0.12, 0.69), 90); m.at([-l / 2 + 0.25, 0, 0], () => pedestal(m, 0, 0, 0.3, 0.12, 0.69), 90); if (!f) for (const s of [-1, 1]) m.box(0, 0.665, s * (d / 2 - 0.07), l - 0.2, 0.05, 0.02, { r: 0.003, grain: 'x' });
}
/** Reading table `l` long: moulded edge, apron, three board legs. */
function readTable(m: Model, l: number): void {
  const f = m.lod; m.mat('veneer', '#6b3a22', { touch: 0.7 }).plate(rrect(l, 1.24, 0.03, f ? 1 : 4), 0.726, 0.76, { r: f ? 0 : 0.008, grain: 'x' }); m.mat('veneer', MAHOGANY, { touch: 0.45 }).plate(rrect(l - 0.05, 1.19, 0.02, f ? 1 : 3), 0.704, 0.728, { r: f ? 0 : 0.008, grain: 'x' }); for (const s of [-1, 1]) { m.box(0, 0.645, s * 0.54, l - 0.2, 0.12, 0.026, { r: 0.004, grain: 'x' }); m.box(s * (l / 2 - 0.11), 0.645, 0, 0.026, 0.12, 1.06, { r: 0.004, grain: 'z' }); }
  for (const x of [-1, 0, 1]) m.at([x * (l / 2 - 0.5), 0, 0], () => pedestal(m, 0, 0, 0.88, 0.15, 0.7), 90);
}
/** Bar lamp on a reading table: two turned posts, a long shade with round edges, open below (the light is drawn elsewhere, at 1.205 − 0.76 over the top). */
function barLamp(m: Model, l: number): void {
  const f = m.lod; m.mat('veneer', '#5a2e1c', { touch: 0.6 }); for (const s of [-1, 1]) m.at([s * (l / 2 - 0.32), 0, 0], () => m.lathe([[0.052, 0], [0.054, 0.012], [0.04, 0.024], [0.03, 0.03], [0.022, 0.06], [0.03, 0.09], [0.024, 0.13], [0.019, 0.2], [0.021, 0.34], [0.03, 0.37], [0.022, 0.4], [0.022, 0.475]], f ? 6 : 18));
  m.mat('paint', '#d9d5ca', { touch: 0.6 }).sweep([[-0.086, 0], [-0.086, 0.06], [-0.07, 0.09], [-0.045, 0.1], [0.045, 0.1], [0.07, 0.09], [0.086, 0.06], [0.086, 0], [0.078, 0], [0.078, 0.055], [0.06, 0.08], [-0.06, 0.08], [-0.078, 0.055], [-0.078, 0]].map(([a, b]) => [a, b + 0.45] as P2), [[-l / 2, 0, 0], [l / 2, 0, 0]]);
  m.mat('steel', '#8d8a80'); for (const s of [-1, 1]) m.box(s * (l / 2 + 0.002), 0.498, 0, 0.004, 0.096, 0.17, { r: 0.001 });
}
/** Plaster bust on its foot, 0.42 m; `k` turns its head and changes hair and beard. */
function bust(m: Model, k = 0): void {
  const f = m.lod; m.mat('rubber', '#e2dfd6', { touch: 0.45 }); m.lathe([[0.075, 0], [0.075, 0.014], [0.06, 0.022], [0.046, 0.04], [0.05, 0.062], [0.06, 0.07]], f ? 8 : 14);
  const g = (x: number, w: number): number => Math.exp(-((x / w) ** 2)), wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
  m.at([0, 0.064, 0], () => m.sheet((u, v) => { const a = -u * TAU, c = Math.cos(a), s = Math.sin(a), sh = ease((v - 0.5) / 0.42), w = lerp(0.05 + 0.095 * ease(v / 0.5), 0.04, sh), d = lerp(0.045 + 0.028 * ease(v / 0.5), 0.043, sh); return [c * w, v * 0.17 - Math.abs(c) ** 3 * 0.022 * ease(v / 0.5) * (1 - sh), s * d + 0.01 * sh]; }, f ? 8 : 16, f ? 5 : 8, 0.004, { one: true }));
  m.at([0, 0.31, 0.014], () => m.sheet((u, v) => { // the head: `b` angle from the face's middle, `y` −1 chin … 1 crown
    const a = -u * TAU, s = Math.sin(a), c = Math.cos(a), t = (v - 0.5) * Math.PI, y = Math.sin(t), q = Math.cos(t), b = wrap(a - Math.PI / 2), jaw = 1 - 0.2 * ease((-0.2 - y) / 0.7) * Math.abs(c);
    let o = 0.019 * g(b, 0.13) * (y < 0.16 ? g(y + 0.16, 0.17) : g(y - 0.3, 0.3) * 0.25) + 0.006 * g(b, 0.45) * g(y - 0.2, 0.07) - 0.0075 * (g(b - 0.33, 0.15) + g(b + 0.33, 0.15)) * g(y - 0.05, 0.1) + 0.0055 * g(b, 0.22) * (g(y + 0.44, 0.04) + g(y + 0.55, 0.045)) + 0.007 * g(b, 0.3) * g(y + 0.82, 0.14);
    if (k % 3 === 1) o += 0.016 * g(b, 0.85) * ease((-0.42 - y) / 0.25) * (1 + 0.16 * Math.sin(b * 17)); // a beard
    const hair = Math.max(ease((y - 0.5) / 0.12), ease((Math.abs(b) - 1.15) / 0.25) * ease((y + 0.55) / 0.2)); o += hair * (0.01 + 0.0028 * Math.sin(a * 15 + y * 5 + k)) + 0.012 * g(Math.abs(b) - 1.5, 0.12) * g(y - 0.02, 0.2);
    return [c * (q * 0.066 * jaw + o), y * 0.1, s * (q * 0.082 + o)];
  }, f ? 27 : 28, f ? 18 : 20, 0.003, { one: true }), (rnd(k, 4) - 0.5) * 50);
}
/** Big-bellied brass or copper jar with a clay pot standing in its mouth; the plant starts at 0.74. */
function bellyJar(m: Model): void {
  const f = m.lod, n = f ? 20 : 52, K = [[0.158, 0.008], [0.2, 0.055], [0.27, 0.15], [0.325, 0.27], [0.339, 0.385], [0.318, 0.49], [0.262, 0.585], [0.206, 0.643], [0.191, 0.664]], N = f ? 8 : 32;
  m.mat('brass', '#8a7038', { tint: true, touch: 0.5 }).lathe([[0, 0], [0.15, 0], ...Array.from({ length: N + 1 }, (_, i) => curve(K, i / N) as P2), [0.198, 0.676], [0.212, 0.686], [0.2, 0.692]], n); if (!f) for (const y of [0.575, 0.592]) m.lathe([[y > 0.58 ? 0.259 : 0.271, y - 0.005], [y > 0.58 ? 0.264 : 0.276, y], [y > 0.58 ? 0.255 : 0.267, y + 0.005]], n);
  m.mat('clay', '#8f4a2c', { touch: 0.5 }).lathe([[0.185, 0.66], [0.215, 0.7], [0.238, 0.712], [0.243, 0.735], [0.235, 0.75], [0.212, 0.752], [0.204, 0.73], [0.2, 0.7]], n); m.mat('soil', '#3a2c20').lathe([[0.204, 0.722], [0.1, 0.735], [0, 0.738]], f ? 8 : 18);
}
/** Square clay-coloured planter box, a little narrower at the foot, a band round its mouth. */
function boxPlanter(m: Model): void {
  const f = m.lod; m.mat('paint', '#b4552c', { tint: true, touch: 0.45 }); loft(m, (v) => [lerp(0.172, 0.196, v), lerp(0.172, 0.196, v), lerp(0, 0.67, v), 0.012], f ? 1 : 4, f ? 8 : 20); loft(m, (v) => { const q: [number, number][] = [[0.196, 0.668], [0.208, 0.674], [0.21, 0.682], [0.21, 0.745], [0.206, 0.752], [0.184, 0.752], [0.182, 0.7]], i = Math.min(5, Math.floor(v * 6)), t = v * 6 - i, r = lerp(q[i][0], q[i + 1][0], t); return [r, r, lerp(q[i][1], q[i + 1][1], t), 0.012]; }, 6, f ? 8 : 20); m.mat('soil', '#3a2c20').plate(rrect(0.37, 0.37, 0.01, 1), 0.7, 0.728);
}
/** Tall black urn, square with round edges, wider at the top. */
function tallUrn(m: Model): void {
  const f = m.lod; m.mat('gloss', INK, { touch: 0.5 }); loft(m, (v) => { const w = v < 0.06 ? 0.125 : 0.118 + 0.066 * ease((v - 0.06) / 0.94) ** 0.8; return [w, w, v * 0.7, 0.05]; }, f ? 3 : 14, f ? 8 : 28); loft(m, (v) => [lerp(0.184, 0.166, v), lerp(0.184, 0.166, v), 0.7 - 0.03 * ease((v - 0.3) / 0.7), 0.048], f ? 1 : 3, f ? 8 : 28); m.mat('soil', '#35291e').plate(rrect(0.32, 0.32, 0.04, 3), 0.64, 0.672);
}
/** A shelf's goods `l` long: glass jars of biscuits with screw lids, tins, cartons, bags standing in rows. */
function goods(m: Model, l: number, seed = 1): void {
  const C = ['#a82a2c', '#c98a2b', '#e4ded0', '#2f6b52', '#33578c', '#8c5a32'], f = m.lod; let x = -l / 2 + 0.04; for (let i = 0; x < l / 2 - 0.1; i++) {
    const h = rnd(i, seed), g = rnd(seed, i * 3 + 1), c = C[Math.floor(g * 6) % 6], z = (rnd(i * 7, seed) - 0.5) * 0.05;
    if (h < 0.36) { const r = 0.056 + g * 0.018, y = 0.15 + g * 0.06; x += r; m.at([x, 0, z], () => { const full = 0.45 + 0.4 * rnd(i, seed + 5); m.mat('gloss', ['#a5713a', '#c79a5a', '#6d4020', '#b9b09a'][Math.floor(g * 13) % 4]).lathe([[r * 0.94, 0], [r, 0.008], [r, y * full]], f ? 7 : 14); m.mat('glass', '#c9d4d2').lathe([[r, y * full], [r, y * 0.88], [r * 0.82, y * 0.97], [r * 0.82, y]], f ? 7 : 14); m.mat('plastic', c).lathe([[r * 0.88, y - 0.004], [r * 0.9, y], [r * 0.9, y + 0.022], [r * 0.84, y + 0.026], [0, y + 0.026]], f ? 7 : 14); }); x += r + 0.016; }
    else if (h < 0.62) { const r = 0.045 + g * 0.02, y = 0.12 + g * 0.08; x += r; m.at([x, 0, z], () => { m.mat('gloss', c, { touch: 0.6 }).lathe([[r - 0.002, 0], [r, 0.004], [r, y - 0.006], [r - 0.002, y]], f ? 7 : 14); m.mat('steel', '#b6b9bb').lathe([[r + 0.001, y - 0.004], [r + 0.002, y + 0.001], [r - 0.003, y + 0.003], [r - 0.006, y], [0, y]], f ? 7 : 14); m.mat('lam', '#e9e4d6').lathe([[r + 0.0008, y * 0.25], [r + 0.0008, y * 0.7]], f ? 7 : 14); }); x += r + 0.018; }
    else if (h < 0.86) { const w = 0.1 + g * 0.06, y = 0.16 + g * 0.09; x += w / 2; m.at([x, 0, z], () => { m.mat('lam', c, { touch: 0.5 }).box(0, y / 2, 0, w, y, 0.055 + g * 0.03, { r: 0.0015 }); m.mat('lam', '#ece7da').box(0, y * 0.62, 0.0278 + g * 0.015, w * 0.8, y * 0.3, 0.0016, { r: 0 }); }, (g - 0.5) * 14); x += w / 2 + 0.014; }
    else { const w = 0.14; x += w / 2; m.at([x, 0, z], () => { m.mat('plastic', c, { touch: 0.9 }).cushion(0, 0.03, 0, w, 0.06, 0.16, 0.028, 0.012); }); x += w / 2 + 0.014; }
  }
}
/** Gas stove with two burners: steel body, cast stars, knobs on its front (+z). */
function stove(m: Model): void {
  const f = m.lod; m.mat('steel', '#a9aeb1', { touch: 0.35 }).box(0, 0.06, 0, 0.78, 0.07, 0.5, { r: 0.008 }); m.mat('paint', '#16171a', { touch: 0.3 }).plate(rrect(0.74, 0.45, 0.02, f ? 1 : 3), 0.094, 0.1, { r: 0.002 }); if (!f) { m.mat('rubber', '#111'); for (const a of [-0.34, 0.34]) for (const b of [-0.2, 0.2]) m.at([a, 0, b], () => m.lathe([[0.014, 0], [0.012, 0.026]], 10)); }
  for (const x of [-0.19, 0.19]) m.at([x, 0.1, -0.02], () => { m.mat('steel', '#77705f').lathe([[0.02, 0], [0.05, 0.004], [0.054, 0.016], [0.046, 0.022], [0.02, 0.018], [0, 0.018]], f ? 8 : 24); m.mat('paint', '#1b1c1e', { touch: 0.2 }); const N = f ? 8 : 24; m.tube(Array.from({ length: N }, (_, i): P3 => [Math.cos((i / N) * TAU) * 0.115, 0.006, Math.sin((i / N) * TAU) * 0.115]), 0.0055, { closed: true, n: f ? 4 : 7 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; m.bar([Math.cos(a) * 0.118, 0.022, Math.sin(a) * 0.118], [Math.cos(a) * 0.035, 0.032, Math.sin(a) * 0.035], 0.008, 0.016, { r: 0.002 }); } });
  m.mat('plastic', '#141517'); for (const x of [-0.19, 0.19]) m.at([x, 0.06, 0.25], () => m.lathe([[0.024, 0], [0.022, 0.014], [0.018, 0.022], [0, 0.022]], f ? 7 : 18), 0, 90);
}
/** Aluminium cooking pot with a turned rim, two riveted handles and its lid. */
function cookPot(m: Model, r: number, h: number): void {
  const f = m.lod, n = f ? 32 : 34; m.mat('steel', '#a3a7a8', { touch: 0.4 }).lathe([[0, 0], [r * 0.86, 0], [r * 0.95, 0.012], [r, 0.04], [r, h - 0.02], [r + 0.014, h - 0.006], [r + 0.016, h], [r + 0.006, h]], n); m.lathe([[r + 0.008, h], [r + 0.008, h + 0.006], [r * 0.7, h + 0.028], [r * 0.2, h + 0.038], [0, h + 0.038]], n); m.at([0, h + 0.036, 0], () => m.lathe([[0.012, 0], [0.01, 0.014], [0.022, 0.02], [0.02, 0.03], [0, 0.033]], f ? 6 : 14)); for (const s of [-1, 1]) m.tube([[s * (r - 0.004), h * 0.74, -0.05], [s * (r + 0.035), h * 0.77, -0.045], [s * (r + 0.035), h * 0.77, 0.045], [s * (r - 0.004), h * 0.74, 0.05]], 0.0055, { bend: 0.016, n: f ? 4 : 8 }); if (!f) for (const s of [-1, 1]) for (const z of [-0.05, 0.05]) m.at([s * r, h * 0.74, z], () => screw(m, 0, 0, 0, 0.006), 0, 0, -s * 90);
}
/** The throne of pens (front +z, the back's fan rises from 0.42): bronze barrels with collars, split nibs, coiled grips between them. */
function pensThrone(m: Model): void {
  const f = m.lod, tone = ['#6a5040', '#54402f', '#7a5f48', '#4d3a2c'], n = f ? 5 : 7;
  const barrel = (l: number, k: number, r = 0.034): void => { m.mat('steel', tone[k % 4], { touch: 0.55 }).lathe([[r * 0.62, 0], [r * 0.8, l * 0.25], [r, l * 0.72], [r * 0.96, l - 0.1]], n); m.mat('chrome', '#8f7440', { touch: 0.5 }).lathe([[r, l - 0.105], [r * 1.13, l - 0.098], [r * 1.13, l - 0.08], [r * 0.98, l - 0.075]], n); m.mat('steel', tone[(k + 1) % 4], { touch: 0.5 }).lathe([[r * 0.98, l - 0.077], [r * 0.72, l - 0.02], [r * 0.8, l - 0.005], [r * 0.66, l]], n); nib(l, 1); };
  const nib = (y: number, q: number): void => { m.mat('chrome', '#a58a63', { touch: 0.7 }).sheet((u, v) => { const x = u * 2 - 1, w = (v < 0.35 ? lerp(0.019, 0.031, ease(v / 0.35)) : lerp(0.031, 0.0015, ((v - 0.35) / 0.65) ** 1.15)) * q; return [-x * w, y - 0.006 + v * 0.145 * q, (1 - x * x) * w * 0.45]; }, f ? 2 : 4, f ? 3 : 5, 0.0035); if (!f) { m.mat('paint', '#15110d').box(0, y + 0.078 * q, 0.0135 * q, 0.0022, 0.075 * q, 0.003, { r: 0 }); m.at([0, y + 0.04 * q, 0.0142 * q], () => m.lathe([[0.005, 0], [0, 0.001]], 8), 0, 90); } };
  const grip = (): void => { m.mat('steel', '#806648', { touch: 0.8 }).lathe([[0.016, 0], [0.018, 0.02], [0.017, 0.15], [0.02, 0.155]], n); if (!f) m.tube(Array.from({ length: 25 }, (_, i): P3 => [Math.cos(i * 1.3) * 0.0205, 0.01 + (i / 24) * 0.135, Math.sin(i * 1.3) * 0.0205]), 0.0038, { n: 3 }); m.mat('chrome', '#94795a', { touch: 0.7 }).at([0, 0.178, 0], () => m.at([0, 0, -0.011], () => m.lathe([[0.03, 0], [0.033, 0.006], [0.033, 0.018], [0.03, 0.024], [0.016, 0.02], [0.012, 0.026], [0, 0.026]], f ? 7 : 9), 0, 90)); m.tube(Array.from({ length: f ? 4 : 8 }, (_, i): P3 => { const x = i / (f ? 3 : 7) * 2 - 1; return [x * 0.088, -0.004 - (1 - x * x) * 0.016 + Math.abs(x) ** 6 * 0.014, 0.002]; }), 0.0105, { n: 5 }); };
  const fan = (a: number, r0: number, t: number, g: () => void): void => { const dx = Math.sin(a) * 0.74, dy = Math.cos(a); m.at([dx * r0, 0.42 + dy * r0, 0.14 + t], g, 0, 0, (-Math.atan2(dx, dy) * 180) / Math.PI); };
  const q = (a: number): number => Math.hypot(Math.sin(a) * 0.74, Math.cos(a));
  m.mat('steel', '#3c2f27').plate([[-0.56, 0.05], [0.56, 0.05], [0.56, 0.17], [-0.56, 0.17]], 0, 0.9, { r: 0.01 });
  for (let i = 0; i < 15; i++) { const a = -1.1 + (2.2 * i) / 14; fan(a, 0.3, (i % 2) * 0.016, () => barrel((1.6 - Math.abs(a) * 0.62) * q(a), i)); } for (let i = 0; i < 12; i++) { const a = -1.0 + (2.0 * i) / 11; fan(a, 0.3, 0.085, () => barrel((1.13 - Math.abs(a) * 0.4) * q(a), i + 1, 0.031)); } for (let i = 0; i < 9; i++) { const a = -0.85 + (1.7 * i) / 8; fan(a, 0.3, 0.15, () => barrel((0.72 - Math.abs(a) * 0.2) * q(a), i + 2, 0.03)); }
  for (let i = 0; i < 20; i++) { const a = -0.95 + (1.9 * ((i * 7) % 20)) / 19, r = 0.62 + 0.62 * rnd(7, i) - Math.abs(a) * 0.12; fan(a, r, 0.215 + (i % 3) * 0.012, grip); }
  // seat and sides: pens laid side by side
  m.mat('steel', '#493a31').box(0, 0.33, 0.6, 1.1, 0.62, 0.78, { r: 0.02 }); for (let i = 0; i < 17; i++) { const x = -0.54 + i * 0.0675; m.at([x, 0.665, 0.2], () => m.at([0, 0, 0], () => { m.mat('steel', tone[(i * 3) % 4], { touch: 0.85 }).lathe([[0.03, 0], [0.033, 0.3], [0.033, 0.78]], n); m.mat('chrome', '#8f7440', { touch: 0.8 }).lathe([[0.034, 0.7], [0.037, 0.704], [0.037, 0.722], [0.034, 0.726]], n); nib(0.79, 0.9); }, 0, 90)); }
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) m.at([s * (0.565 + (i % 2) * 0.03), 0.73 + i * 0.075, 0.14], () => { m.mat('steel', tone[i], { touch: 0.9 }).lathe([[0.034, 0], [0.038, 0.4], [0.036, 0.84]], n); nib(0.84, 1); }, s * 2, 90); m.at([s * 0.585, 0.8, 0.95], () => barrel(0.42, 2, 0.036), 0, 0, -s * 4); for (let i = 0; i < 6; i++) m.at([s * 0.6, 0.0, 0.24 + i * 0.13], () => barrel(0.66 + rnd(i, 3) * 0.06, i, 0.036), 0, 3, 0); }
  for (let i = 0; i < 12; i++) { const x = -0.6 + i * 0.109; m.at([x, 0, 1.03 + (i % 3) * 0.018], () => barrel(0.56 + rnd(i, 8) * 0.07, i + 1, 0.037), 0, -3, (i % 2 ? 1 : -1) * 4); }
}

export const SAC: Record<string, (m: Model, a: number[]) => void> = {
  chair_tub: tubChair, chair_pad: padChair, chair_woven: wovenChair, stool_swivel: swivelStool, table_canteen: (m, a) => canteenTable(m, a[0], a[1]), table_high: (m, a) => highTable(m, a[0], a[1], a[2]), table_picnic: (m, a) => picnicTable(m, a[0]),
  table_glass: (m, a) => glassTable(m, a[0]), booth_bench: (m, a) => boothBench(m, a[0], a[1]), booth_table: (m, a) => boothTable(m, a[0], a[1]), table_read: (m, a) => readTable(m, a[0]), lamp_bar: (m, a) => barLamp(m, a[0]), bust: (m, a) => bust(m, a[0]),
  jar_belly: bellyJar, planter_box: boxPlanter, urn_tall: tallUrn, goods: (m, a) => goods(m, a[0], a[1]), stove_gas: stove, pot_cook: (m, a) => cookPot(m, a[0], a[1]), throne_pens: pensThrone,
};
