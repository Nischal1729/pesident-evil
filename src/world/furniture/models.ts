import { curve, lerp, rrect, type Kind, type Model, type P2, type P3 } from './mesh';
import { glide, loft, screw } from './parts';
import { FIXTURES } from './fixtures';
import { DOORS } from './doors';
import { HALLS } from './halls';
import { CAFE } from './cafe';
import { STUDY } from './study';
import { LOBBY } from './lobby';
import { SAC } from './sac';
import { SCHOOL } from './school';
import { DINING } from './dining';
import { YARD } from './yard';
import { FIGURES } from './figures';
import { STREET } from './street';
import { THINGS } from './things';
import { LAB_THINGS } from './labThings';
import { MESS_THINGS } from './messThings';

/**
 * The furniture of the campus. Every model stands on y = 0 with its middle over the origin; who sits on it, reads from it or
 * writes on it looks towards +z (a chair's front is +z, a desk's open side −z; only a screen faces its user: its picture looks to +z), its long side lies along x. Fans hang from y = 0.
 * Names may carry sizes: `class_bench~2.34` (metres). Colours with `tint` give way to the placement's colour.
 */
const STEEL = '#4b5157', BLACK = '#1b1c1e', WHITE = '#dddcd6', TIMBER = '#a07c58';
const deg = Math.PI / 180;


// ------------------------------------------------------------------------------------------------ chairs
/** Moulded seat and back in one piece: side view [z, y], half width, how far the sides turn up. */
function shell(m: Model, th = 0.006, w = 1, bucket = 0, nu = 12, nv = 20): void {
  const S = [[0.212, 0.415, 0.195, 0.0], [0.2, 0.437, 0.205, 0.0], [0.12, 0.441, 0.214, 0.008], [0.0, 0.43, 0.217, 0.02], [-0.11, 0.431, 0.215, 0.03], [-0.17, 0.452, 0.211, 0.03], [-0.198, 0.52, 0.206, 0.022], [-0.216, 0.62, 0.208, 0.02], [-0.234, 0.73, 0.2, 0.016], [-0.246, 0.8, 0.17, 0.008], [-0.251, 0.826, 0.125, 0.0]];
  const row = (v: number): number => 1 - (1 - v) ** 1.45; // more rows where the outline turns at the top
  m.sheet((u, q) => {
    const v = row(q), [z, y, hw, up] = curve(S, v), x = u * 2 - 1, k = Math.abs(x) ** 3, back = Math.min(1, Math.max(0, (v - 0.5) / 0.2));
    return [-x * hw * w, y + k * (up + bucket * 0.06) * (1 - back), z + k * (up * 1.6 + bucket * 0.05) * back];
  }, nu, nv, th, { su: 0.43, sv: 0.85, hole: (u, q) => { const v = row(q); return v > 0.832 && v < 0.885 && Math.abs(u - 0.5) < 0.17; }, touch: (u, q) => (row(q) < 0.5 ? 0.62 + 0.22 * (1 - Math.abs(u - 0.5) * 2) : row(q) > 0.85 ? 0.75 : 0.5) });
}
function shellChair(m: Model, colour: string): void {
  m.mat('plastic', colour, { tint: true }); shell(m);
  m.mat('paint', STEEL);
  for (const s of [-1, 1]) { m.tube([[s * 0.195, 0.012, 0.215], [s * 0.168, 0.418, 0.165], [s * 0.168, 0.418, -0.125], [s * 0.195, 0.012, -0.225]], 0.011, { bend: 0.05 }); glide(m, s * 0.195, 0.216); glide(m, s * 0.195, -0.226); }
  for (const z of [0.12, -0.085]) m.tube([[-0.168, 0.416, z], [0.168, 0.416, z]], 0.009, { cap: false, n: 6 });
  m.tube([[-0.182, 0.2, -0.176], [0.182, 0.2, -0.176]], 0.007, { cap: false, n: 6 });
}
/** Folding chair: two tube frames on a pivot, padded seat and back. */
function foldingChair(m: Model): void {
  m.mat('paint', '#a9adb0', { tint: true });
  const a = 0.222, b = 0.2;
  m.tube([[-a, 0.012, 0.235], [-a, 0.44, 0.02], [-a, 0.835, -0.205], [a, 0.835, -0.205], [a, 0.44, 0.02], [a, 0.012, 0.235]], 0.0115, { bend: 0.055, touch: (t) => (Math.abs(t - 0.5) < 0.12 ? 0.9 : 0.45) });
  for (const s of [-1, 1]) m.tube([[s * b, 0.012, -0.265], [s * b, 0.43, 0.13]], 0.0105);
  m.tube([[-b, 0.11, -0.172], [b, 0.11, -0.172]], 0.008, { cap: false, n: 6 }); m.tube([[-a, 0.16, 0.161], [a, 0.16, 0.161]], 0.008, { cap: false, n: 6 });
  m.tube([[-b, 0.428, 0.128], [b, 0.428, 0.128]], 0.009, { n: 6 }); m.tube([[-a, 0.425, -0.13], [a, 0.425, -0.13]], 0.008, { n: 6 });
  for (const s of [-1, 1]) { m.bar([s * 0.213, 0.43, 0.15], [s * 0.213, 0.43, -0.15], 0.004, 0.022, { r: 0.001 }); for (const [y, z] of [[0.3, 0.055], [0.43, 0.13]]) m.at([s * 0.228, y, z], () => screw(m, 0, 0, 0, 0.009), 0, 0, -s * 90); }
  for (const [x, z] of [[-a, 0.238], [a, 0.238], [-b, -0.268], [b, -0.268]]) glide(m, x, z);
  m.mat('steel', '#8d9094').box(0, 0.433, 0, 0.392, 0.006, 0.37, { r: 0.002 });
  m.mat('hide', '#22262c').cushion(0, 0.453, 0.0, 0.4, 0.034, 0.38, 0.016, 0.014, { touch: (x, z) => 0.85 - Math.hypot(x, z) });
  m.sheet((u, v) => { const x = u * 2 - 1; return [-x * 0.207, lerp(0.6, 0.805, v) + 0.006 * x * x, lerp(-0.08, -0.197, v) + 0.004 - (1 - x * x) * 0.02]; }, 10, 6, 0.018, { su: 0.42, sv: 0.22, touch: (_u, v) => 0.5 + 0.35 * v });
}
/** Hall chair that stacks: square tube frame, upholstered seat and back. */
function stackingChair(m: Model): void {
  m.mat('steel', '#b39a63');
  for (const s of [-1, 1]) {
    m.bar([s * 0.2, 0.02, 0.2], [s * 0.2, 0.43, 0.185], 0.019, 0.019, { r: 0.003 }, [0, 0, 1]);
    m.sweep([[-0.0095, -0.0095], [0.0095, -0.0095], [0.0095, 0.0095], [-0.0095, 0.0095]], [[s * 0.2, 0.02, -0.235], [s * 0.2, 0.2, -0.21], [s * 0.2, 0.43, -0.195], [s * 0.2, 0.6, -0.215], [s * 0.198, 0.87, -0.285]], { r: 0.003 });
    m.bar([s * 0.2, 0.425, 0.19], [s * 0.2, 0.425, -0.2], 0.019, 0.022, { r: 0.003 });
    glide(m, s * 0.2, 0.2, 0.013, 0.022); glide(m, s * 0.2, -0.235, 0.013, 0.022); m.mat('steel', '#b39a63');
  }
  for (const z of [0.18, -0.19]) m.bar([-0.2, 0.425, z], [0.2, 0.425, z], 0.019, 0.022, { r: 0.003 });
  m.bar([-0.2, 0.22, -0.208], [0.2, 0.22, -0.208], 0.016, 0.016, { r: 0.003 }); m.bar([-0.198, 0.87, -0.285], [0.198, 0.87, -0.285], 0.019, 0.019, { r: 0.003 });
  m.mat('cloth', '#5c1f2a', { tint: true }).cushion(0, 0.463, 0.005, 0.425, 0.058, 0.43, 0.026, 0.018, { touch: (x, z) => 0.9 - 1.3 * Math.hypot(x, z) });
  m.sheet((u, v) => { const x = u * 2 - 1; return [-x * (0.188 - 0.01 * v * v), lerp(0.55, 0.862 + 0.012 * (1 - x * x), v), lerp(-0.196, -0.268, v) - 0.012 * (1 - x * x) + 0.008]; }, 10, 8, 0.03, { su: 0.4, sv: 0.34, touch: (_u, v) => 0.5 + 0.3 * v });
}
/** Lab stool: turned ply seat, four splayed legs, foot ring. */
function stool(m: Model): void {
  m.mat('ply', '#b58a5c').lathe([[0.155, 0.598], [0.166, 0.601], [0.168, 0.616]], 28);
  m.mat('wood', '#b58a5c', { touch: 0.8 }).lathe([[0.168, 0.616], [0.166, 0.6225], [0.158, 0.626], [0.11, 0.6245], [0, 0.6215]], 28); m.mat('wood', '#8f6b46').lathe([[0, 0.598], [0.155, 0.598]], 20);
  m.mat('paint', STEEL); const ring: P3[] = [];
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); m.mat('paint', STEEL).tube([[0.085 * c, 0.59, 0.085 * s], [0.12 * c, 0.59, 0.12 * s], [0.192 * c, 0.01, 0.192 * s]], 0.011, { bend: 0.025 }); glide(m, 0.193 * c, 0.193 * s); }
  for (let k = 0; k < (m.lod ? 10 : 24); k++) { const a = (k / (m.lod ? 10 : 24)) * Math.PI * 2; ring.push([0.163 * Math.cos(a), 0.23, 0.163 * Math.sin(a)]); }
  m.mat('paint', STEEL, { touch: 0.05 }).tube(ring, 0.0085, { closed: true, n: 7 });
}
/** Oak chair with a dark pad and a curved back rail. */
function oakChair(m: Model): void {
  m.mat('wood', '#96633a');
  const leg = (x: number, z0: number, z1: number, h: number): void => { m.sweep([[-0.019, -0.019], [0.019, -0.019], [0.019, 0.019], [-0.019, 0.019]], [[x * 1.03, 0, z0], [x, h, z1]], { r: 0.006, touch: () => 0.5 }); };
  for (const s of [-1, 1]) {
    leg(s * 0.205, 0.212, 0.196, 0.43);
    m.sweep([[-0.017, -0.019], [0.017, -0.019], [0.017, 0.019], [-0.017, 0.019]], [[s * 0.21, 0, -0.245], [s * 0.205, 0.22, -0.212], [s * 0.205, 0.43, -0.2], [s * 0.205, 0.62, -0.214], [s * 0.203, 0.815, -0.248]], { r: 0.006 });
    m.bar([s * 0.205, 0.395, 0.19], [s * 0.205, 0.395, -0.19], 0.022, 0.062, { r: 0.004 }); m.bar([s * 0.206, 0.17, 0.195], [s * 0.206, 0.17, -0.205], 0.017, 0.026, { r: 0.004 });
  }
  m.bar([-0.19, 0.395, 0.196], [0.19, 0.395, 0.196], 0.022, 0.062, { r: 0.004 }); m.bar([-0.19, 0.395, -0.198], [0.19, 0.395, -0.198], 0.022, 0.062, { r: 0.004 });
  const arc = (y: number, z: number, d: number): P3[] => Array.from({ length: m.lod ? 4 : 9 }, (_, i, ) => { const n = m.lod ? 3 : 8, x = (i / n) * 2 - 1; return [x * 0.222, y, z - d * (1 - x * x)]; });
  m.sweep([[-0.011, -0.078], [0.011, -0.078], [0.015, 0.078], [-0.007, 0.078]], arc(0.742, -0.228, 0.03), { r: 0.008, touch: (_s, u) => 0.55 + u * 4 });
  m.mat('wood', '#8b5a34').plate(rrect(0.44, 0.43, 0.02), 0.424, 0.44, { r: 0.004 });
  m.mat('hide', '#23262c').cushion(0, 0.459, 0.002, 0.415, 0.042, 0.405, 0.018, 0.016, { touch: (x, z) => 0.95 - 1.5 * Math.hypot(x, z) });
}
/** Linked waiting chairs of perforated steel, `n` seats 0.6 m apart, chrome arms, one beam on two feet. */
function waiting(m: Model, n = 3, pitch = 0.6): void {
  const L = n * pitch, S = [[0.235, 0.405], [0.225, 0.43], [0.12, 0.437], [-0.05, 0.415], [-0.16, 0.42], [-0.215, 0.47], [-0.25, 0.6], [-0.29, 0.78], [-0.325, 0.895], [-0.345, 0.9]], hw = pitch / 2 - 0.035;
  for (let i = 0; i < n; i++) m.at([(i + 0.5) * pitch - L / 2, 0, 0], () => {
    m.mat('perf', '#212326', { tint: true }); m.sheet((u, v) => { const [z, y] = curve(S, v), x = u * 2 - 1; return [-x * hw, y + 0.01 * x ** 4, z]; }, 6, 20, 0.004, { su: hw * 2, sv: 0.98, touch: (u, v) => (v < 0.45 ? 0.65 + 0.2 * (1 - Math.abs(u - 0.5) * 2) : 0.55) });
    m.mat('chrome', '#b9bdc1'); for (const s of [-1, 1]) m.bar([s * 0.14, 0.395, 0.13], [s * 0.14, 0.395, -0.12], 0.03, 0.006, { r: 0.001 });
  });
  m.mat('paint', '#2b2d30').bar([-L / 2 + 0.05, 0.352, 0], [L / 2 - 0.05, 0.352, 0], 0.045, 0.07, { r: 0.005 }); m.mat('plastic', BLACK); for (const s of [-1, 1]) m.box(s * (L / 2 - 0.047), 0.352, 0, 0.008, 0.074, 0.049);
  for (let i = 0; i <= n; i++) { const x = i * pitch - L / 2, e = i === 0 ? 0.045 : i === n ? -0.045 : 0; m.mat('chrome', '#b9bdc1').tube([[x + e, 0.36, -0.03], [x + e, 0.5, -0.17], [x + e, 0.635, -0.2], [x + e, 0.635, 0.19], [x + e, 0.36, 0.03]], 0.011, { bend: 0.045 }); m.mat('plastic', BLACK, { touch: 0.9 }).cushion(x + e, 0.652, 0.01, 0.046, 0.022, 0.27, 0.01, 0.002); }
  for (const x of n > 1 ? [-L / 2 + pitch * 0.55, L / 2 - pitch * 0.55] : [0]) {
    m.mat('chrome', '#aeb2b6').bar([x, 0.03, 0], [x, 0.33, 0], 0.05, 0.05, { r: 0.006 }, [0, 0, 1]); m.sweep([[-0.024, 0], [0.024, 0], [0.017, 0.022], [-0.017, 0.022]], [[x, 0.016, -0.29], [x, 0.03, -0.06], [x, 0.03, 0.06], [x, 0.016, 0.29]], { r: 0.005, touch: () => 0.15 });
    for (const z of [-0.27, 0.27]) m.at([x, 0, z], () => m.mat('rubber', BLACK).lathe([[0, 0], [0.021, 0], [0.021, 0.008], [0.008, 0.018]], 10));
  }
}

// ------------------------------------------------------------------------------------------------ benches, desks, tables
/** Desk and bench of the class rooms: timber on a pale steel frame. Sitters look to +z. Length as given. */
function classBench(m: Model, L = 2.0, wood = '#a48b75', steel = '#c9cac7', shelf = true, kind: 'wood' | 'veneer' = 'wood'): void {
  const worn = kind === 'wood' ? 1 : 0.68; // pale oak shows grease as blots
  m.mat(kind, wood);
  m.box(0, 0.754, 0.225, L, 0.032, 0.45, { r: 0.005, touch: (_x, _y, z) => (z < 0 ? 0.95 * worn : 0.5) });
  m.mat(kind, wood, { touch: kind === 'wood' ? 0.25 : 0.42 }).box(0, 0.53, 0.385, L - 0.02, 0.36, 0.019, { r: 0.002 });
  if (shelf) m.mat(kind, wood).box(0, 0.615, 0.24, L - 0.14, 0.016, 0.27, { r: 0.002 });
  m.mat(kind, wood); m.box(0, 0.444, -0.25, L, 0.032, 0.3, { r: 0.006, touch: 0.9 * worn });
  const X = L > 2.8 ? [-L / 2 + 0.18, 0, L / 2 - 0.18] : [-L / 2 + 0.18, L / 2 - 0.18];
  m.mat('paint', steel);
  for (const x of X) {
    const s = x > 0.01 ? -1 : 1;
    m.box(x, 0.38, 0.255, 0.028, 0.7, 0.05, { r: 0.004, touch: 0.35 }); m.box(x, 0.225, -0.24, 0.028, 0.4, 0.05, { r: 0.004, touch: 0.3 });
    m.box(x, 0.026, -0.01, 0.05, 0.03, 0.84, { r: 0.004, touch: 0.1 }); m.box(x, 0.727, 0.22, 0.03, 0.022, 0.39, { r: 0.003 }); m.box(x, 0.417, -0.25, 0.03, 0.022, 0.26, { r: 0.003 });
    if (!m.lod) m.bar([x, 0.6, 0.255], [x, 0.716, 0.13], 0.02, 0.02, { r: 0.003 }); m.bar([x, 0.2, 0.245], [x, 0.2, -0.23], 0.022, 0.026, { r: 0.003, touch: 0.1 });
    if (m.lod) continue;
    m.mat('plastic', '#232426'); for (const z of [-0.428, 0.408]) m.box(x, 0.0255, z, 0.054, 0.034, 0.012, { r: 0.003 }); for (const z of [-0.36, 0.34]) m.box(x, 0.006, z, 0.044, 0.012, 0.05, { r: 0.002 });
    m.mat('steel', '#9a9da0'); for (const z of [0.13, 0.33]) screw(m, x + s * 0.0, 0.7702, z, 0.007); for (const z of [-0.33, -0.17]) screw(m, x, 0.4602, z, 0.007); m.mat('paint', steel);
  }
}
/** Plain desk: laminate top with an edge band, steel legs, modesty panel on the far side (+z is where the reader looks). */
function desk(m: Model, w = 1.6, d = 0.8, top = '#b98d5f', leg = '#3a3d41', h = 0.76): void {
  m.mat('lam', top, { tint: true }).plate(rrect(w, d, 0.012, 3), h - 0.026, h, { r: 0.0025, side: ['plastic', '#3b3026'], touch: (_x, z) => (z < 0 ? 0.85 : 0.45) });
  m.mat('lam', top, { tint: true, touch: 0.3 }).box(0, h - 0.24, d / 2 - 0.07, w - 0.16, 0.4, 0.018, { r: 0.002 });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.05); m.mat('paint', leg); m.box(x, 0.02, 0, 0.045, 0.028, d - 0.1, { r: 0.005, touch: 0.1 }); m.box(x, h / 2, d / 2 - 0.13, 0.028, h - 0.06, 0.055, { r: 0.004, touch: 0.35 }); m.box(x, h / 2, -d / 2 + 0.15, 0.028, h - 0.06, 0.055, { r: 0.004, touch: 0.35 }); m.box(x, h - 0.042, 0, 0.032, 0.03, d - 0.12, { r: 0.003 });
    if (!m.lod) m.mat('plastic', '#151617'); if (!m.lod) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) { m.box(x, 0.02, z, 0.049, 0.032, 0.022, { r: 0.004 }); m.at([x, 0, z * 0.94], () => m.lathe([[0, 0], [0.014, 0], [0.014, 0.008]], 8)); }
  }
  m.mat('paint', leg).box(0, h - 0.042, d / 2 - 0.09, w - 0.13, 0.03, 0.02, { r: 0.003 }); m.box(0, h - 0.042, -d / 2 + 0.12, w - 0.13, 0.03, 0.02, { r: 0.003 });
  if (!m.lod && w > 1.2) { m.mat('plastic', '#1a1b1d'); for (let i = 0; i < Math.max(1, Math.floor(w / 1.7)); i++) m.at([(i + 0.5) * (w / Math.max(1, Math.floor(w / 1.7))) - w / 2 + 0.3, h, d / 2 - 0.12], () => m.lathe([[0.034, 0], [0.031, 0.003], [0.024, 0.003], [0.022, -0.004], [0, -0.004]], 16)); }
}
/** Steel cupboard of two doors: lock handle, louvres, a card in its holder, short feet. Its doors look to +z. */
function cupboard(m: Model, w = 0.9, d = 0.48, h = 1.95): void {
  m.mat('paint', '#a9afb2', { tint: true });
  const low = (_x: number, y: number): number => (y < -h * 0.38 ? 0.12 : 0.5);
  m.box(0, h / 2 + 0.03, -0.01, w, h - 0.07, d - 0.03, { r: 0.006, touch: low }); m.box(0, h - 0.012, 0, w + 0.012, 0.03, d + 0.006, { r: 0.005 });
  for (const s of [-1, 1]) {
    const c = s * (w / 4 - 0.002), dw = w / 2 - 0.018, f = d / 2 - 0.022;
    m.mat('paint', '#a9afb2', { tint: true }).box(c, h / 2 + 0.025, f, dw, h - 0.13, 0.018, { r: 0.004, touch: low });
    for (const y of [0.24, h - 0.24]) for (let i = 0; i < (m.lod ? 0 : 4); i++) m.at([c, y + i * 0.024, f + 0.009], () => m.box(0, 0, 0, 0.17, 0.011, 0.006, { r: 0.003 }), 0, -24);
    m.mat('paint', '#3c4043'); for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) m.box(s * (w / 2 - 0.05), 0.024, z, 0.05, 0.048, 0.05, { r: 0.004 });
  }
  const z = d / 2 - 0.012; m.mat('chrome', '#b4b7ba', { touch: 0.9 }).at([0.055, h * 0.53, z], () => { m.at([0, 0, 0], () => m.lathe([[0.022, 0], [0.021, 0.006], [0.01, 0.009], [0.01, 0.026]], 14), 0, 90); m.box(0, -0.035, 0.029, 0.02, 0.11, 0.01, { r: 0.004 }); });
  m.mat('paint', '#74787b').box(-w / 4, h - 0.36, z, 0.1, 0.045, 0.003, { r: 0.001 }); m.mat('lam', '#dedccf').box(-w / 4, h - 0.36, z + 0.0018, 0.088, 0.034, 0.001, { r: 0 });
}
/** Teacher's table: cream top with a timber edge, closed to the class, drawers on one side. */
function teacherDesk(m: Model, w = 1.4, d = 0.65, wood = 0): void {
  const lam: Kind = wood ? 'wood' : 'lam', body = wood ? '#6b4b33' : '#cfc9ba', edge = wood ? '#4f3623' : '#8f6b46', h = 0.76;
  m.mat(lam, wood ? '#7a5639' : '#e2ded0', { tint: true }).plate(rrect(w, d, 0.02, 4), h - 0.03, h, { r: 0.004, side: ['wood', edge], touch: (_x, z) => (z < 0 ? 0.85 : 0.5) });
  m.mat(lam, body, { touch: 0.3 });
  m.box(0, 0.4, d / 2 - 0.05, w - 0.09, 0.66, 0.018, { grain: 'x', r: 0.002, touch: (_x, y) => 0.5 + y * 0.9 });
  for (const s of [-1, 1]) m.box(s * (w / 2 - 0.045), 0.38, -0.01, 0.02, 0.7, d - 0.1, { r: 0.002, touch: (_x, y) => 0.5 + y * 0.9 });
  const x = w / 2 - 0.045 - 0.225; m.box(x - 0.205, 0.455, -0.03, 0.018, 0.55, d - 0.16, { r: 0.002 }); m.box(x, 0.19, -0.03, 0.42, 0.018, d - 0.16, { r: 0.002 });
  for (let i = 0; i < 3; i++) { const y = 0.29 + i * 0.178; m.mat(lam, body).box(x, y, -d / 2 + 0.055, 0.402, 0.17, 0.018, { r: 0.003 }); m.mat('chrome', '#aeb1b4', { touch: 0.8 }); if (m.lod) m.box(x, y + 0.03, -d / 2 + 0.035, 0.12, 0.012, 0.016); else m.tube([[x - 0.055, y + 0.03, -d / 2 + 0.046], [x - 0.055, y + 0.03, -d / 2 + 0.018], [x + 0.055, y + 0.03, -d / 2 + 0.018], [x + 0.055, y + 0.03, -d / 2 + 0.046]], 0.0045, { bend: 0.012, n: 6, cap: false }); }
  m.at([x + 0.13, 0.67, -d / 2 + 0.046], () => m.lathe([[0.011, 0], [0.011, 0.003], [0, 0.003]], 12), 0, -90);
  m.mat('plastic', '#2a2a2a'); for (const s of [-1, 1]) for (const z of [-1, 1]) m.box(s * (w / 2 - 0.05), 0.015, z * (d / 2 - 0.1), 0.03, 0.03, 0.05, { r: 0.003 });
}
/** White laminate hall table on square legs. */
function hallTable(m: Model, w = 2.0, d = 0.8, top = '#e6e4dc', leg = '#d2d1cc', h = 0.76): void {
  m.mat('lam', top, { tint: true, touch: 0.6 }).plate(rrect(w, d, 0.025, 4), h - 0.028, h, { r: 0.004, side: ['plastic', '#b9b6ac'] });
  m.mat('paint', leg); const a = w / 2 - 0.06, b = d / 2 - 0.06;
  for (const s of [-1, 1]) { for (const t of [-1, 1]) { m.mat('paint', leg).box(s * a, (h - 0.03) / 2 + 0.008, t * b, 0.038, h - 0.05, 0.038, { r: 0.004, touch: (_x, y) => 0.45 + y * 0.5 }); m.mat('rubber', '#242424').box(s * a, 0.009, t * b, 0.042, 0.018, 0.042, { r: 0.003 }); } m.mat('paint', leg).box(s * a, h - 0.053, 0, 0.022, 0.05, b * 2 - 0.03, { r: 0.003 }); m.box(s * a, 0.16, 0, 0.022, 0.028, b * 2 - 0.03, { r: 0.003, touch: 0.1 }); }
  for (const t of [-1, 1]) m.box(0, h - 0.053, t * b, a * 2 - 0.03, 0.05, 0.022, { r: 0.003 });
}
/** Oak table: solid top, apron, tapered legs. */
function oakTable(m: Model, w = 1.2, d = 0.75): void {
  m.mat('wood', '#c29a66', { tint: true }).plate(rrect(w, d, 0.018, 4), 0.752, 0.785, { r: 0.006, grain: 'x', touch: () => 0.65 });
  m.mat('wood', '#96714a', { tint: true }); const a = w / 2 - 0.07, b = d / 2 - 0.07;
  for (const s of [-1, 1]) { for (const t of [-1, 1]) m.sweep([[-0.03, -0.03], [0.03, -0.03], [0.03, 0.03], [-0.03, 0.03]].map((p) => p as P2), [[s * (a + 0.006), 0, t * (b + 0.006)], [s * a, 0.752, t * b]], { r: 0.006, touch: () => 0.4 }); m.box(s * a, 0.705, 0, 0.022, 0.085, b * 2 - 0.05, { r: 0.003 }); m.box(0, 0.705, s * b, a * 2 - 0.05, 0.085, 0.022, { r: 0.003 }); }
}
/** Gallery bench: upholstered seat in lengths, curved timber back, steel feet. Bows away from the sitters' front by `bow`. */
function settle(m: Model, L = 3.5): void {
  const n = Math.max(2, Math.round(L / 0.7)), N = m.lod ? 2 : 6, z = (x: number): number => -0.03 * x * x * (4 / L), arc = (a: number, b: number, o: number, y: number): P3[] => Array.from({ length: N + 1 }, (_, i) => { const x = lerp(a, b, i / N), s = -0.06 * x * (4 / L), l = Math.hypot(1, s); return [x - (s / l) * o, y, z(x) + o / l]; });
  for (let k = 0; k < n; k++) {
    const a = -L / 2 + (k * L) / n + 0.003, b = -L / 2 + ((k + 1) * L) / n - 0.003, c = (a + b) / 2;
    m.mat('hide', '#24272c', { tint: true }).sweep([[-0.215, -0.028], [0.215, -0.028], [0.222, 0.0], [0.205, 0.026], [0, 0.036], [-0.205, 0.028], [-0.222, 0.0]], arc(a, b, 0, 0.43), { r: 0.014, touch: (_s, u) => (u > 0.02 ? 0.9 : 0.4) });
    m.mat('wood', '#b9854c').sweep([[-0.013, -0.15], [0.009, -0.15], [0.03, 0.15], [0.008, 0.15]], arc(a, b, -0.235, 0.69), { r: 0.008, touch: (_s, u) => 0.5 + u * 2.4 });
    if (k % 2 && k !== n - 1) continue;
    const turn = Math.atan2(-0.06 * c * (4 / L), 1) / -deg;
    m.at([c, 0, z(c)], () => {
      m.mat('steel', '#8f9498', { touch: 0.25 }); m.box(0, 0.387, 0, 0.05, 0.018, 0.4, { r: 0.003 }); m.bar([0, 0.03, 0.16], [0, 0.38, 0.13], 0.034, 0.034, { r: 0.004 }, [0, 0, 1]); m.bar([0, 0.03, -0.18], [0, 0.38, -0.14], 0.034, 0.034, { r: 0.004 }, [0, 0, 1]);
      m.box(0, 0.018, -0.01, 0.05, 0.026, 0.5, { r: 0.004, touch: 0.1 }); m.bar([0, 0.39, -0.19], [0, 0.78, -0.262], 0.036, 0.012, { r: 0.002 }, [0, 0, 1]);
      m.mat('rubber', BLACK); for (const q of [-0.23, 0.21]) m.box(0, 0.006, q, 0.04, 0.012, 0.035, { r: 0.002 });
    }, turn);
  }
}
/** Canteen table with six moulded seats on arms of its own frame. */
function canteenSet(m: Model): void {
  const F = '#26282b';
  m.mat('lam', '#1b1c1e', { touch: 0.7 }).plate(rrect(1.9, 0.84, 0.05, 6), 0.728, 0.76, { r: 0.005, side: ['plastic', '#101112'] });
  m.mat('paint', F); m.box(0, 0.37, 0, 1.74, 0.06, 0.06, { r: 0.006 });
  for (const x of [-0.66, 0.66]) { m.box(x, 0.38, 0, 0.07, 0.68, 0.07, { r: 0.007 }); m.box(x, 0.706, 0, 0.06, 0.036, 0.74, { r: 0.005 }); m.box(x, 0.032, 0, 0.06, 0.04, 1.24, { r: 0.006, touch: 0.05 }); m.mat('rubber', BLACK); for (const z of [-0.59, 0.59]) m.box(x, 0.007, z, 0.05, 0.014, 0.05); m.mat('paint', F); }
  for (const t of [1, -1]) for (const x of [-0.62, 0, 0.62]) m.at([x, 0, 0], () => {
    m.mat('paint', F).tube([[0, 0.37, 0.03], [0, 0.37, 0.56], [0, 0.4, 0.66], [0, 0.4, 0.86]], 0.021, { bend: 0.06 }); m.box(0, 0.405, 0.79, 0.19, 0.008, 0.17, { r: 0.002 });
    m.mat('plastic', '#b81d28', { tint: true }); m.at([0, -0.014, 0.79], () => shell(m, 0.007, 1, 1), 180);
  }, t > 0 ? 0 : 180);
}
/** Fabric two-seater on low wooden legs; `n` seats. */
function sofa(m: Model, n = 2): void {
  const w = n * 0.62 + 0.3, s = '#3c4048';
  m.mat('wood', '#5f432b'); for (const a of [-1, 1]) for (const z of [-0.3, 0.3]) m.at([a * (w / 2 - 0.1), 0, z], () => m.lathe([[0, 0], [0.016, 0], [0.024, 0.11]], 10));
  m.mat('hide', s, { tint: true }); m.cushion(0, 0.2, 0, w - 0.06, 0.18, 0.76, 0.03, 0);
  for (const a of [-1, 1]) m.cushion(a * (w / 2 - 0.07), 0.38, 0.0, 0.15, 0.5, 0.8, 0.05, 0.012, { touch: () => 0.75 });
  m.at([0, 0.56, -0.31], () => m.cushion(0, 0, 0, w - 0.28, 0.56, 0.17, 0.06, 0.01), 0, -9);
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.62; m.cushion(x, 0.36, 0.055, 0.61, 0.16, 0.66, 0.045, 0.03, { touch: (p, q) => 0.95 - Math.hypot(p, q) * 1.2 }); m.at([x, 0.61, -0.2], () => m.cushion(0, 0, 0, 0.6, 0.42, 0.17, 0.06, 0.012, { touch: () => 0.6 }), 0, -12); }
}
/** Speaker's desk: veneered panels, sloping top with a lip, microphone. The speaker stands at −z and looks to +z. */
function lectern(m: Model): void {
  m.mat('wood', '#8e5f33', { tint: true });
  m.box(0, 0.035, 0.01, 0.66, 0.07, 0.5, { r: 0.006, touch: 0.1 });
  m.box(0, 0.613, 0.22, 0.6, 1.086, 0.022, { r: 0.003, grain: 'y', touch: (_x, y) => 0.5 + y * 0.4 });
  for (const s of [-1, 1]) m.at([s * 0.29, 0, 0], () => m.plate([[0.07, -0.215], [0.07, 0.209], [1.155, 0.209], [1.05, -0.215]], -0.011, 0.011, { r: 0.003, grain: 'x', touch: (y) => 0.1 + y * 0.4 }), 0, 0, 90); // sides, cut to the slope
  m.mat('wood', '#b98a55').box(0, 0.6, 0.2335, 0.44, 0.72, 0.008, { r: 0.003, grain: 'y' });
  m.mat('wood', '#7c522c').box(0, 0.62, -0.01, 0.56, 0.018, 0.4, { r: 0.002 });
  m.at([0, 1.115, 0], () => { m.mat('wood', '#8e5f33', { tint: true }).box(0, 0, 0, 0.7, 0.03, 0.54, { r: 0.006, touch: (_x, _y, z) => (z < 0 ? 0.95 : 0.5) }); m.box(0, 0.024, -0.255, 0.6, 0.02, 0.018, { r: 0.004, touch: 0.9 }); m.mat('plastic', BLACK).at([0.2, 0.015, 0.2], () => { m.lathe([[0.035, 0], [0.033, 0.012], [0.012, 0.016], [0.008, 0.03]], 14); m.tube([[0, 0.02, 0], [0, 0.17, 0.0], [-0.05, 0.3, -0.11], [-0.08, 0.34, -0.16]], 0.0045, { bend: 0.08, n: 6 }); m.at([-0.08, 0.34, -0.16], () => m.lathe([[0, -0.012], [0.013, -0.008], [0.016, 0.012], [0.014, 0.036], [0, 0.046]], 12), 27, -63); }); }, 0, -14);
}

// ------------------------------------------------------------------------------------------------ on and over the desks
/** Flat screen on a foot with keyboard and mouse. It looks to +z, where its user sits; the picture (0.52 × 0.30) goes at z = −0.004, y = 0.29. */
function computer(m: Model): void {
  m.at([0, 0, 0], () => { // (made with its back to +z)
    m.mat('plastic', '#17181b'); m.box(0, 0.29, 0.02, 0.548, 0.334, 0.02, { r: 0.006 }); m.at([0, 0.285, 0.036], () => m.cushion(0, 0, 0, 0.34, 0.2, 0.035, 0.017, 0));
    for (const [x, y, w, h] of [[0, 0.448, 0.548, 0.018], [0, 0.131, 0.548, 0.018], [-0.267, 0.29, 0.014, 0.334], [0.267, 0.29, 0.014, 0.334]]) m.box(x, y, -0.0025, w, h, 0.012, { r: 0.003 });
    m.mat('gloss', '#0b0c0e').box(0, 0.29, 0.007, 0.52, 0.3, 0.004, { r: 0 });
    m.mat('plastic', '#17181b'); m.box(0, 0.11, 0.05, 0.06, 0.21, 0.018, { r: 0.006 }); m.plate(rrect(0.25, 0.17, 0.05, 6), 0, 0.012, { r: 0.004 }); m.mat('gloss', '#9fb7a2').box(0.235, 0.131, -0.009, 0.01, 0.003, 0.002, { r: 0 });
    m.at([-0.02, 0.0, -0.265], () => { m.mat('plastic', '#1c1d20').box(0, 0.009, 0, 0.44, 0.016, 0.14, { r: 0.005 }); m.mat('keys', '#2a2c30', { touch: 0.8 }).box(-0.045, 0.0205, 0, 0.3, 0.007, 0.112, { r: 0.002 }); m.box(0.155, 0.0205, 0, 0.096, 0.007, 0.112, { r: 0.002 }); }, 0, 3);
    m.mat('plastic', '#1c1d20', { touch: 0.9 }).cushion(0.285, 0.014, -0.255, 0.058, 0.032, 0.105, 0.015, 0.006);
    if (!m.lod) { m.tube([[0.285, 0.014, -0.205], [0.29, 0.004, -0.13], [0.24, 0.004, -0.02], [0.27, 0.004, 0.1]], 0.0022, { bend: 0.05, n: 5 }); m.tube([[-0.02, 0.008, -0.195], [-0.05, 0.004, -0.13], [-0.16, 0.004, 0.02], [-0.14, 0.004, 0.14]], 0.0022, { bend: 0.05, n: 5 }); }
  }, 180);
}
/** Ceiling fan, three blades, 1.2 m: hangs from y = 0, blades at −0.5. */
function ceilingFan(m: Model, white = '#d8d6cf'): void {
  m.hung = true;
  m.mat('paint', white, { tint: true }); m.lathe([[0.0, 0], [0.058, 0], [0.056, -0.03], [0.03, -0.062], [0.0145, -0.068]], 20); m.tube([[0, -0.05, 0], [0, -0.4, 0]], 0.0105, { cap: false });
  m.lathe([[0.014, -0.34], [0.034, -0.35], [0.058, -0.392], [0.058, -0.402]], 20);
  m.lathe([[0.02, -0.412], [0.07, -0.414], [0.112, -0.428], [0.122, -0.448], [0.122, -0.482], [0.112, -0.5], [0.085, -0.512], [0.078, -0.536], [0.05, -0.55], [0, -0.553]], 28);
  m.mat('chrome', '#a9a290').lathe([[0.1235, -0.458], [0.1255, -0.461], [0.1255, -0.469], [0.1235, -0.472]], 28);
  for (let k = 0; k < 3; k++) m.at([0, -0.497, 0], () => {
    m.mat('paint', white, { tint: true }).bar([0.085, 0.006, 0], [0.235, 0.0, 0], 0.045, 0.005, { r: 0.001 });
    m.sheet((u, v) => { const x = lerp(0.17, 0.605, v), hw = lerp(0.052, 0.068, Math.min(1, v * 1.7)) * (v > 0.94 ? Math.sqrt(1 - ((v - 0.94) / 0.075) ** 2) : 1) * (v < 0.05 ? 0.75 + 5 * v : 1), a = u * 2 - 1, t = lerp(13, 8, v) * deg; return [x, a * hw * Math.sin(t) - 0.006 * a * a - 0.003, a * hw * Math.cos(t)]; }, 4, 14, 0.0022, { su: 0.13, sv: 0.45, touch: () => 0.3 });
    m.mat('steel', '#8c8f92'); for (const [x, z] of [[0.19, 0.012], [0.19, -0.012], [0.222, 0]]) m.at([x, -0.0055, z], () => screw(m, 0, 0, 0, 0.006), 0, 180);
  }, k * 120);
}

// ------------------------------------------------------------------------------------------------ plants
/** Areca palm in a clay pot, about 1.5 m. `s` scales the plant's height. */
function palm(m: Model, s = 1, k = 1, pot = '#8a5743'): void {
  if (k !== 1) { m.scale(k, () => palm(m, s / k, 1, pot)); return; }
  m.mat('clay', pot, { tint: true }).lathe([[0, 0], [0.15, 0], [0.156, 0.008], [0.212, 0.3], [0.216, 0.318], [0.24, 0.322], [0.244, 0.336], [0.244, 0.37], [0.238, 0.38], [0.222, 0.38], [0.214, 0.368], [0.206, 0.33]], 28, { touch: 0.35 });
  m.mat('soil', '#3a2c22').lathe([[0.209, 0.335], [0.15, 0.343], [0.06, 0.352], [0, 0.35]], 16);
  let q = 7; const R = (): number => { q = (q * 16807) % 2147483647; return q / 2147483647; }, n = 13;
  for (let i = 0; i < n; i++) {
    q = 7919 * (i + 3); R(); // the same fronds near and far
    const a = i * 2.39996 + R() * 0.4, lean = 0.16 + 0.75 * (i / n) + R() * 0.12, r0 = 0.02 + 0.09 * R(), stem = (0.24 + 0.3 * R() + 0.16 * (1 - i / n)) * s, len = (0.52 + 0.2 * R()) * s, c = Math.cos(a), sn = Math.sin(a), hue = ['#56702c', '#4a6a2b', '#63782f', '#3f5f28'][i % 4];
    const at = (t: number): P3 => { const k = t * (stem + len), b = Math.max(0, k - stem * 0.6) / (stem * 0.4 + len), o = r0 + k * Math.sin(lean * 0.5) + 0.34 * len * lean * b * b * 1.6, y = 0.34 + k * Math.cos(lean * 0.5) - 0.5 * len * lean * b * b * 1.15; return [c * o, y, sn * o]; };
    const P = Array.from({ length: m.lod ? 5 : 9 }, (_, j) => at(j / (m.lod ? 4 : 8)));
    m.mat('leaf', i % 3 ? '#7d8a3a' : '#94953f').tube(P, 0.0062, { n: m.lod ? 3 : 5, taper: 0.28, cap: false });
    m.mat('leaf', hue); const t0 = stem / (stem + len) * 0.92, K = m.lod ? 6 : 15;
    for (let j = 0; j < K; j++) {
      const f = (j + 0.5) / K, t = lerp(t0, 0.995, f), p = at(t), e = at(Math.min(1, t + 0.02)), d0 = [e[0] - p[0], e[1] - p[1], e[2] - p[2]], dl = Math.hypot(...d0) || 1, D: P3 = [d0[0] / dl, d0[1] / dl, d0[2] / dl], S: P3 = [-sn, 0, c], U: P3 = [S[1] * D[2] - S[2] * D[1], S[2] * D[0] - S[0] * D[2], S[0] * D[1] - S[1] * D[0]], up: P3 = U[1] < 0 ? [-U[0], -U[1], -U[2]] : U;
      const ll = (0.1 + 0.2 * Math.sin(Math.PI * (0.12 + 0.8 * f))) * s, sw = lerp(0.95, 0.35, f), w = (m.lod ? 0.017 : 0.0105) * (0.7 + 0.5 * Math.sin(Math.PI * f));
      for (const g of [-1, 1]) { const k0 = Math.sin(sw) * g, k1 = Math.cos(sw), lift = 0.22 + 0.15 * (R() - 0.5), d: P3 = [S[0] * k0 + D[0] * k1 + up[0] * lift, S[1] * k0 + D[1] * k1 + up[1] * lift, S[2] * k0 + D[2] * k1 + up[2] * lift], dd = Math.hypot(...d); m.leaf(p, [d[0] / dd, d[1] / dd, d[2] / dd], up, ll * (0.9 + 0.2 * R()), w, ll * (0.16 + 0.3 * R())); }
    }
  }
}

// ------------------------------------------------------------------------------------------------ halls, counters, odds and ends
/** `n` moulded seats 0.52 m apart on a beam, as in the auditorium. */
function beamSeats(m: Model, n = 4): void {
  const L = n * 0.52;
  for (let i = 0; i < n; i++) m.at([(i + 0.5) * 0.52 - L / 2, -0.005, 0.02], () => {
    m.mat('plastic', '#f0c02c', { tint: true }); shell(m, 0.006, 1.02, 0.6, 10, 16);
    if (m.lod) return;
    m.mat('paint', '#191a1c'); for (const x of [-0.1, 0.1]) m.bar([x, 0.405, -0.13], [x, 0.405, 0.12], 0.03, 0.022, { r: 0.003 }); m.box(0, 0.386, -0.03, 0.24, 0.016, 0.07, { r: 0.003 });
  });
  m.mat('paint', '#191a1c').box(0, 0.342, -0.01, L - 0.02, 0.07, 0.05, { r: 0.006, grain: 'x' });
  for (const s of n > 2 ? [-1, 1] : [0]) { const x = s * (L / 2 - 0.5); m.mat('paint', '#191a1c'); m.box(x, 0.17, -0.02, 0.05, 0.3, 0.05, { r: 0.005, grain: 'y', touch: (_x, y) => 0.3 + y }); m.box(x, 0.02, -0.02, 0.055, 0.03, 0.46, { r: 0.006, grain: 'z', touch: 0.15 }); for (const z of [-0.2, 0.16]) m.mat('steel', '#8d9094').at([x, 0.035, z], () => screw(m, 0, 0, 0, 0.008)); }
}
/** Litter bin with a swing lid. */
function swingBin(m: Model): void {
  m.mat('plastic', '#2d59a8', { tint: true });
  loft(m, (v) => [lerp(0.165, 0.213, v), lerp(0.145, 0.188, v), 0.005 + 0.5 * v, 0.05], 3, 32, (v) => 0.12 + 0.4 * v);
  m.plate(rrect(0.27, 0.23, 0.05), 0.004, 0.012, { r: 0.002 });
  m.mat('plastic', '#254a8c', { tint: false }); loft(m, (v) => [0.222 - 0.002 * v, 0.197 - 0.002 * v, 0.492 + 0.03 * v, 0.055], 1, 32, () => 0.5);
  loft(m, (v) => [lerp(0.219, 0.205, v * v), lerp(0.195, 0.1, v ** 1.6), 0.52 + 0.17 * v, 0.05], 4, 32, () => 0.6);
  m.mat('plastic', '#1c2f57'); for (const s of [-1, 1]) m.at([0, 0.622, s * 0.158], () => m.sheet((u, v) => [(u - 0.5) * 0.27 * -s, (v - 0.5) * 0.15, s * 0.008 * Math.sin(v * Math.PI)], 4, 4, 0.006, { su: 0.27, sv: 0.15, touch: () => 0.85 }), 0, s * -32);
  m.plate(rrect(0.4, 0.2, 0.04), 0.682, 0.692, { r: 0.003 });
}
/** Bottle water cooler: taps and tray to +z. */
function cooler(m: Model): void {
  m.mat('plastic', '#dcdcd6', { touch: 0.45 });
  m.box(0, 0.335, 0, 0.32, 0.61, 0.33, { r: 0.012, grain: 'y', touch: (_x, y) => 0.45 + y * 0.9 }); m.box(0, 0.79, -0.035, 0.32, 0.3, 0.26, { r: 0.012, grain: 'y' }); m.box(0, 0.965, 0, 0.32, 0.05, 0.33, { r: 0.012 });
  for (const s of [-1, 1]) m.box(s * 0.15, 0.79, 0.12, 0.02, 0.3, 0.09, { r: 0.006, grain: 'y' });
  m.mat('plastic', '#3a3d42'); m.box(0, 0.652, 0.12, 0.27, 0.018, 0.085, { r: 0.004 }); if (!m.lod) for (let i = 0; i < 8; i++) m.mat('steel', '#a7abae').box(-0.105 + i * 0.03, 0.664, 0.122, 0.008, 0.006, 0.07, { r: 0.001 });
  m.mat('plastic', '#2b2d31').box(0, 0.89, 0.097, 0.27, 0.06, 0.006, { r: 0.002 });
  for (const [x, c] of [[-0.06, '#b3262a'], [0.06, '#2a58a6']] as [number, string][]) { m.mat('plastic', '#e4e4de').box(x, 0.838, 0.125, 0.032, 0.045, 0.06, { r: 0.008 }); m.at([x, 0.79, 0.14], () => m.lathe([[0.008, 0], [0.01, 0.03]], 10)); m.mat('plastic', c, { touch: 0.9 }).box(x, 0.868, 0.14, 0.03, 0.016, 0.05, { r: 0.006 }); }
  m.mat('plastic', '#c9c9c2').box(0, 0.28, 0.167, 0.27, 0.42, 0.004, { r: 0.002 }); m.mat('rubber', '#1b1b1b').box(0, 0.015, 0, 0.29, 0.03, 0.3, { r: 0.004 });
  m.mat('plastic', '#d6d6cf').at([0, 0.988, -0.01], () => m.lathe([[0.1, 0], [0.095, 0.018], [0.07, 0.024]], 20));
  m.mat('gloss', '#7ea9c4').at([0, 1.0, -0.01], () => m.lathe([[0.03, 0], [0.036, 0.035], [0.1, 0.07], [0.131, 0.1], [0.135, 0.12], [0.135, 0.185], [0.128, 0.195], [0.128, 0.205], [0.135, 0.215], [0.135, 0.28], [0.128, 0.29], [0.128, 0.3], [0.135, 0.31], [0.135, 0.36], [0.12, 0.385], [0.06, 0.392], [0, 0.386]], 28));
}
/** Counter for standing at from +z: panelled front over a recessed kick board, slab on top, shelves to −z. `top`: laminate or granite. */
function counter(m: Model, w = 2, d = 0.6, h = 1.05, top: [Kind, string] = ['lam', '#ded9cd'], body: [Kind, string] = ['lam', '#7a5a3c']): void {
  const kick = 0.09, t = 0.034, y1 = h - t, hh = y1 - kick, n = Math.max(1, Math.round(w / 0.72)), pw = w / n;
  m.mat('plastic', '#26272a').box(0, kick / 2, 0, w - 0.06, kick, d - 0.1, { r: 0.002, touch: 0.05 });
  m.mat(body[0], body[1], { tint: true });
  for (const s of [-1, 1]) m.box(s * (w / 2 - 0.011), kick + hh / 2, 0, 0.022, hh, d - 0.02, { r: 0.002, grain: 'y', touch: (_x, y) => 0.45 + y * 0.5 });
  for (let i = 0; i < n; i++) m.box(-w / 2 + (i + 0.5) * pw, kick + hh / 2, d / 2 - 0.016, pw - 0.006, hh - 0.006, 0.018, { r: 0.0025, grain: 'y', touch: (_x, y) => 0.42 + y * 0.6 });
  m.mat('plastic', '#1d1e20').box(0, kick + hh / 2, d / 2 - 0.027, w - 0.03, hh, 0.006, { r: 0 }); m.mat(body[0], body[1], { tint: true }).box(0, kick + 0.012, -0.01, w - 0.05, 0.02, d - 0.06, { r: 0.002 }); m.box(0, kick + hh * 0.52, -0.01, w - 0.05, 0.02, d - 0.1, { r: 0.002 });
  for (let i = 1; i < n; i += 2) m.box(-w / 2 + i * pw, kick + hh / 2, -0.01, 0.02, hh - 0.01, d - 0.08, { r: 0.002, grain: 'y' });
  m.mat(top[0], top[1]).plate(rrect(w + 0.03, d + 0.05, 0.012, 3), y1, h, { r: 0.007, grain: 'x', touch: (_x, z) => 0.62 + 0.25 * z });
}
/** Oak lectern of the big stage: broad, bowed front to the hall (+z is where the speaker looks). The flat middle of the front is at z = 0.2. */
function stageLectern(m: Model): void {
  const OAK = '#b98f5e', DARK = '#7d5a36';
  m.mat('wood', DARK).plate([[-0.6, -0.27], [0.6, -0.27], [0.6, 0.2], [0.42, 0.265], [0, 0.285], [-0.42, 0.265], [-0.6, 0.2]], 0, 0.1, { r: 0.006, grain: 'x', touch: () => 0.15 });
  m.mat('wood', OAK, { tint: true });
  const sec: P2[] = [[-0.45, -0.2], [-0.45, 0.1], [-0.4, 0.17], [-0.32, 0.2], [0.32, 0.2], [0.4, 0.17], [0.45, 0.1], [0.45, -0.2]];
  m.plate(sec, 0.1, 1.02, { r: 0.003, touch: () => 0.5 });
  m.mat('wood', DARK); for (const y of [0.13, 0.985]) m.plate(sec.map(([x, z]) => [x * 1.02, z + Math.sign(z) * 0.008] as P2), y - 0.016, y + 0.016, { r: 0.004 });
  m.at([0, 1.055, 0], () => { m.mat('wood', OAK, { tint: true }).plate([[-0.63, -0.31], [0.63, -0.31], [0.63, 0.2], [0.44, 0.275], [0, 0.3], [-0.44, 0.275], [-0.63, 0.2]], -0.02, 0.018, { r: 0.007, grain: 'x', touch: (_x, z) => (z < 0 ? 0.9 : 0.55) }); m.box(0, 0.026, -0.27, 0.9, 0.018, 0.018, { r: 0.004, touch: 0.9 }); }, 0, -6);
  m.mat('plastic', BLACK); for (const s of [-1, 1]) { m.at([s * 0.16, 1.08, 0.18], () => { m.lathe([[0.03, 0], [0.028, 0.01], [0.008, 0.016]], 14); m.tube([[0, 0.01, 0], [0, 0.16, 0.0], [0, 0.3, -0.12]], 0.004, { bend: 0.12, n: 6 }); m.at([0, 0.3, -0.12], () => m.lathe([[0.006, 0], [0.011, 0.01], [0.011, 0.05], [0, 0.056]], 10), 0, -55); }); }
}
/** Table under a cloth that falls in folds to `drop` above the floor. */
function clothTable(m: Model, w = 1.6, d = 0.7, h = 0.78, drop = 0.02): void {
  const R = 0.03, per = 2 * (w + d), pt = (q: number): [P2, P2] => { // point of the rim and its outward direction
    let s = ((q % per) + per) % per; const sd: [number, P2, P2, P2][] = [[w, [-w / 2, d / 2], [1, 0], [0, 1]], [d, [w / 2, d / 2], [0, -1], [1, 0]], [w, [w / 2, -d / 2], [-1, 0], [0, -1]], [d, [-w / 2, -d / 2], [0, 1], [-1, 0]]];
    for (let i = 0; i < 4; i++) { const [l, o, a, n] = sd[i]; if (s <= l) { const k = Math.min(1, (l - s) / 0.05) * 0.5, j = Math.min(1, s / 0.05) * 0.5, nn = sd[(i + 1) % 4][3], np = sd[(i + 3) % 4][3], N: P2 = [n[0] + nn[0] * (0.5 - k) * 2 + np[0] * (0.5 - j) * 2, n[1] + nn[1] * (0.5 - k) * 2 + np[1] * (0.5 - j) * 2], q2 = Math.hypot(...N); return [[o[0] + a[0] * s, o[1] + a[1] * s], [N[0] / q2, N[1] / q2]]; } s -= l; }
    return [[-w / 2, d / 2], [0, 1]];
  };
  m.mat('cloth', '#5a1f34', { tint: true }).plate(rrect(w, d, 0.02, 3), h - 0.01, h, { r: 0.004, grain: 'x' });
  m.sheet((u, v) => {
    const q = u * per, [p, n] = pt(q), f = (Math.sin(q * 43 + 2.2 * Math.sin(q * 6.3)) * 0.5 + 0.5) ** 1.4, a = Math.min(1, v * 1.3) ** 0.7, out = 0.004 + R * 0.4 * Math.min(1, v * 9) + a * (0.05 * f * (0.65 + 0.35 * Math.sin(q * 3.7)) + 0.01 * Math.sin(q * 7.1));
    return [p[0] + n[0] * out, h - 0.002 - (h - drop - 0.012 * Math.sin(q * 9)) * v, p[1] + n[1] * out];
  }, Math.round(per * (m.lod ? 32 : 44)), 7, 0.004, { su: Math.min(4.2, per), sv: h, touch: (_u, v) => 0.5 - 0.35 * v ** 3 });
}
/** Winners' cup, `s` × 45 cm. */
function trophy(m: Model, s = 1, silver = 0): void {
  const metal = silver ? '#c4c7cb' : '#cf9a2a', q = (p: P2[]): P2[] => p.map(([r, y]) => [r * s, y * s]);
  m.mat('wood', '#2a1b14').lathe(q([[0, 0], [0.078, 0], [0.078, 0.02], [0.07, 0.028], [0.066, 0.075], [0.06, 0.082], [0, 0.082]]), 20); m.mat('chrome', silver ? '#d9d2bd' : '#e3d3a0').box(0, 0.05 * s, 0.067 * s, 0.07 * s, 0.03 * s, 0.004, { r: 0.001 });
  m.mat('chrome', metal, { touch: 0.7 }).lathe(q([[0.045, 0.082], [0.044, 0.09], [0.018, 0.108], [0.013, 0.135], [0.024, 0.15], [0.024, 0.158], [0.013, 0.17], [0.016, 0.19], [0.05, 0.215], [0.078, 0.255], [0.09, 0.305], [0.094, 0.36], [0.103, 0.372], [0.104, 0.378], [0.097, 0.378], [0.085, 0.31], [0.05, 0.235], [0, 0.222]]), 24);
  for (const e of [-1, 1]) m.tube(([[0.05, 0.225], [0.11, 0.235], [0.15, 0.29], [0.145, 0.345], [0.095, 0.352]] as P2[]).map(([x, y]) => [e * x * s, y * s, 0] as P3), 0.0065 * s, { bend: 0.03 * s, n: 7 });
}
/** Pin board `w` × `h` on a wall: the sheet is at z = 0, the frame stands out from it; y = 0 is its middle. */
function pinBoard(m: Model, w = 1.4, h = 0.9, frame = '#7b5a3a', alu = 0): void {
  const was = m.hung; m.hung = true; const f = 0.038;
  m.mat('cloth', '#58715f', { tint: true }).box(0, 0, -0.008, w - 0.01, h - 0.01, 0.014, { r: 0 });
  m.mat(alu ? 'steel' : 'wood', frame); for (const s of [-1, 1]) { m.box(0, s * (h / 2 + f / 2 - 0.006), 0.0, w + 2 * f - 0.012, f, 0.032, { r: 0.004, grain: 'x' }); m.box(s * (w / 2 + f / 2 - 0.006), 0, 0.0, f, h - 0.012, 0.031, { r: 0.004, grain: 'y' }); }
  m.hung = was;
}
/** The same on two legs, board centre at `y`. */
function boardStand(m: Model, w = 1.3, h = 1.0, y = 1.35, frame = '#6d4526', alu = 0): void {
  m.at([0, y, 0], () => pinBoard(m, w, h, frame, alu)); m.hung = false;
  const a = w / 2 + 0.06; m.mat(alu ? 'paint' : 'wood', frame);
  for (const s of [-1, 1]) { m.box(s * a, (y + h / 2 + 0.05) / 2 + 0.03, 0, 0.042, y + h / 2 + 0.05, 0.036, { r: 0.004, grain: 'y' }); m.box(s * a, 0.03, 0, 0.05, 0.045, 0.46, { r: 0.006, grain: 'z', touch: 0.15 }); m.bar([s * a, 0.05, 0.17], [s * a, 0.26, 0.012], 0.022, 0.03, { r: 0.003 }); m.bar([s * a, 0.05, -0.17], [s * a, 0.26, -0.012], 0.022, 0.03, { r: 0.003 }); }
  m.box(0, 0.32, 0, 2 * a, 0.05, 0.024, { r: 0.004, grain: 'x' });
}

/** Round canteen table: a pane of dark glass on a pedestal, six moulded seats on the arms of its star-shaped foot. */
function canteenRound(m: Model): void {
  const F = '#26282b', N = m.lod ? 16 : 40, rim = (r: number): P2[] => Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a)]; });
  m.mat('gloss', '#3d4c48', { touch: 0.8 }).plate(rim(0.62), 0.744, 0.756, { r: 0.003, side: ['gloss', '#8fb3a6'] });
  m.mat('paint', F).at([0, 0, 0], () => m.lathe([[0.2, 0.735], [0.2, 0.743], [0, 0.743]], 20)); m.at([0, 0, 0], () => m.lathe([[0.05, 0.02], [0.05, 0.7], [0.11, 0.735], [0.2, 0.735]], 16)); m.mat('chrome', '#aeb1b4'); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; m.at([0.3 * Math.cos(a), 0.733, 0.3 * Math.sin(a)], () => m.lathe([[0.028, 0], [0.028, 0.01], [0, 0.011]], 12)); m.mat('paint', F).bar([0.05 * Math.cos(a), 0.71, 0.05 * Math.sin(a)], [0.31 * Math.cos(a), 0.728, 0.31 * Math.sin(a)], 0.03, 0.012, { r: 0.002 }); m.mat('chrome', '#aeb1b4'); }
  for (let i = 0; i < 6; i++) m.at([0, 0, 0], () => {
    m.mat('paint', F).tube([[0, 0.3, 0.04], [0, 0.3, 0.66], [0, 0.4, 0.8], [0, 0.4, 1.0]], 0.021, { bend: 0.06 }); m.box(0, 0.405, 0.94, 0.19, 0.008, 0.17, { r: 0.002 });
    if (i % 2) { m.bar([0, 0.034, 0.04], [0, 0.034, 0.64], 0.055, 0.04, { r: 0.006, touch: 0.1 }); m.mat('rubber', BLACK).box(0, 0.007, 0.6, 0.05, 0.014, 0.05); }
    m.mat('plastic', '#b81d28', { tint: true }); m.at([0, -0.014, 0.93], () => shell(m, 0.007, 1, 1), 180);
  }, i * 60);
}
/** Class-room chair: seat and back of brown board, rounded and a little hollow, on a black tube frame. */
function boardChair(m: Model): void {
  m.mat('wood', '#7a4a2c', { tint: true }); m.at([0, 0.44, 0.01], () => m.plate(rrect(0.4, 0.4, 0.04, 5), 0, 0.019, { r: 0.006, grain: 'x', touch: (x, z) => 0.9 - 1.2 * Math.hypot(x, z) }));
  m.sheet((u, v) => { const x = u * 2 - 1; return [-x * 0.2, lerp(0.67, 0.87, v), lerp(-0.212, -0.246, v) - 0.016 * (1 - x * x)]; }, 10, 4, 0.016, { su: 0.4, sv: 0.2, touch: (_u, v) => 0.5 + 0.35 * v });
  m.mat('paint', '#1d1f22');
  for (const s of [-1, 1]) { m.tube([[s * 0.19, 0.012, 0.2], [s * 0.18, 0.43, 0.17], [s * 0.18, 0.43, -0.18], [s * 0.19, 0.012, -0.235]], 0.011, { bend: 0.04 }); m.tube([[s * 0.18, 0.4, -0.16], [s * 0.185, 0.47, -0.2], [s * 0.185, 0.86, -0.254]], 0.011, { bend: 0.05 }); m.tube([[s * 0.187, 0.17, 0.186], [s * 0.187, 0.17, -0.216]], 0.008, { cap: false, n: 6 }); glide(m, s * 0.19, 0.201); glide(m, s * 0.19, -0.236); }
  for (const z of [0.14, -0.15]) m.tube([[-0.18, 0.43, z], [0.18, 0.43, z]], 0.009, { cap: false, n: 6 });
  if (!m.lod) for (const s of [-1, 1]) { for (const y of [0.72, 0.82]) m.at([s * 0.165, y, -0.208 - (y - 0.67) * 0.17], () => screw(m, 0, 0, 0, 0.009), 0, 90); for (const z of [0.14, -0.13]) screw(m, s * 0.155, 0.4595, z, 0.008); }
}
/** Office chair on castors: gas spring, black cloth seat, mesh back in a frame, arm rests. */
function officeChair(m: Model): void {
  m.mat('plastic', '#1b1c1f', { touch: 0.3 }); for (let i = 0; i < 5; i++) m.at([0, 0, 0], () => { m.bar([0, 0.098, 0.03], [0, 0.072, 0.29], 0.05, 0.032, { r: 0.008 }); m.at([0, 0.03, 0.29], () => { for (const s of [-1, 1]) m.at([s * 0.016, 0, 0], () => m.lathe([[0, -0.011], [0.028, -0.011], [0.03, 0], [0.028, 0.011], [0, 0.011]], 14), 0, 0, 90); }); m.box(0, 0.058, 0.288, 0.022, 0.03, 0.04, { r: 0.006 }); }, i * 72 + 11);
  m.lathe([[0.045, 0.08], [0.045, 0.14], [0.03, 0.15], [0.03, 0.3]], 14); m.mat('chrome', '#b6babd').lathe([[0.016, 0.3], [0.016, 0.42]], 12); m.mat('plastic', '#1b1c1f').box(0, 0.43, 0, 0.22, 0.03, 0.2, { r: 0.008 });
  m.mat('cloth', '#22242a', { tint: true }).cushion(0, 0.482, 0.01, 0.5, 0.085, 0.48, 0.038, 0.02, { touch: (x, z) => 0.9 - 1.2 * Math.hypot(x, z) });
  m.mat('plastic', '#1b1c1f'); m.sweep([[-0.03, -0.008], [0.03, -0.008], [0.03, 0.008], [-0.03, 0.008]], [[0, 0.43, -0.08], [0, 0.425, -0.24], [0, 0.5, -0.285], [0, 0.74, -0.27]], { r: 0.003 });
  m.mat('cloth', '#2a2c31', { tint: true }).sheet((u, v) => { const x = u * 2 - 1, w = (0.212 + 0.026 * Math.sin(v * 2.6)) * (1 - 0.3 * Math.max(0, v - 0.55) ** 2); return [-x * w, lerp(0.56, 1.02, v), -0.262 - 0.028 * Math.sin(v * 2.6) * -1 - 0.045 * v * v + 0.045 * x * x]; }, 12, 12, 0.03, { su: 0.46, sv: 0.46, touch: (_u, v) => 0.45 + 0.3 * v });
  for (const s of [-1, 1]) { m.mat('plastic', '#1b1c1f').tube([[s * 0.17, 0.43, 0.02], [s * 0.285, 0.44, 0.02], [s * 0.285, 0.66, 0.0]], 0.014, { bend: 0.05 }); m.cushion(s * 0.285, 0.675, 0.01, 0.07, 0.03, 0.25, 0.013, 0.004, { touch: () => 0.9 }); }
}
/** Bank of steel lockers, `n` wide and two high: each door with louvres, a handle and a number plate. Doors look to +z. */
function lockers(m: Model, n = 4, w = 0.6, h = 1.9, d = 0.45): void {
  const L = n * w; m.mat('plastic', '#141517').box(0, 0.035, -0.01, L - 0.04, 0.07, d - 0.06, { r: 0.002 }); m.mat('paint', '#26292d', { tint: true }).box(0, (h + 0.07) / 2, -0.008, L, h - 0.07, d - 0.016, { r: 0.006 });
  for (let i = 0; i < n; i++) for (const j of [0, 1]) {
    const x = (i + 0.5) * w - L / 2, hh = (h - 0.09) / 2, y = 0.08 + hh * (j + 0.5), z = d / 2 - 0.004, bent = (i * 5 + j * 3) % 7 === 2 ? 3 : 0;
    m.at([x - w / 2 + 0.01, y, z], () => {
      const c = w / 2 - 0.01; m.mat('paint', '#33383d', { tint: true }).box(c, 0, 0, w - 0.014, hh - 0.012, 0.018, { r: 0.004, grain: 'y', touch: (_x, v) => 0.5 - v * 0.15 });
      for (let q = 0; q < (m.lod ? 2 : 5); q++) m.mat('plastic', '#0d0e0f').box(c, hh / 2 - 0.085 - q * (m.lod ? 0.06 : 0.026), 0.0095, 0.28, m.lod ? 0.03 : 0.007, 0.002, { r: 0 });
      m.mat('chrome', '#b3b7ba', { touch: 0.9 }).box(w - 0.075, -0.03, 0.011, 0.036, 0.13, 0.006, { r: 0.002 }); m.box(w - 0.075, -0.03, 0.022, 0.014, 0.09, 0.016, { r: 0.005 }); m.mat('steel', '#c9ccc8').box(c, hh / 2 - 0.045, 0.01, 0.07, 0.03, 0.002, { r: 0.001 });
    }, -bent);
  }
}
/** Loudspeaker on a wall bracket: the back of the bracket is at z = 0, the box hangs below y = 0 and looks to +z, tilted down. */
function wallSpeaker(m: Model): void {
  m.hung = true; m.mat('paint', '#1b1c1e').box(0, -0.06, 0.008, 0.1, 0.16, 0.012, { r: 0.003 }); m.tube([[0, -0.06, 0.01], [0, -0.06, 0.12], [0, -0.1, 0.16]], 0.014, { bend: 0.03 });
  m.at([0, -0.19, 0.22], () => { m.mat('plastic', '#17181a', { tint: true }).plate([[-0.14, 0.11], [0.14, 0.11], [0.1, -0.11], [-0.1, -0.11]], -0.2, 0.2, { r: 0.014 }); m.mat('perf', '#2b2d30').box(0, 0, 0.115, 0.25, 0.37, 0.012, { r: 0.005 }); m.mat('chrome', '#c9ccce').box(0, -0.165, 0.1225, 0.05, 0.012, 0.002, { r: 0 }); }, 0, 14);
}
/** Walk-behind scrubbing machine for the marble: red tank, black head with its brush skirt, squeegee, two wheels, handlebar at −z. */
function scrubber(m: Model): void {
  m.mat('rubber', BLACK); for (const s of [-1, 1]) m.at([s * 0.22, 0.1, -0.2], () => m.lathe([[0, -0.03], [0.07, -0.03], [0.1, -0.022], [0.1, 0.022], [0.07, 0.03], [0, 0.03]], 22), 0, 0, 90);
  m.mat('plastic', '#1b1c1e', { touch: 0.25 }); m.at([0, 0.03, 0.2], () => m.lathe([[0.27, 0], [0.275, 0.05], [0.24, 0.1], [0.12, 0.13], [0, 0.13]], 28)); m.mat('rubber', '#111214').sweep([[-0.005, -0.03], [0.005, -0.03], [0.005, 0.03], [-0.005, 0.03]], [[-0.36, 0.04, -0.3], [-0.2, 0.04, -0.37], [0, 0.04, -0.39], [0.2, 0.04, -0.37], [0.36, 0.04, -0.3]], { r: 0.001 }); m.mat('paint', '#2a2c2f'); for (const s of [-1, 1]) m.tube([[s * 0.12, 0.24, -0.28], [s * 0.14, 0.2, -0.4], [s * 0.15, 0.065, -0.385]], 0.012, { bend: 0.03 }); m.bar([-0.3, 0.075, -0.345], [0.3, 0.075, -0.345], 0.05, 0.014, { r: 0.004 });
  m.mat('plastic', '#a8232a', { touch: 0.5 }); m.at([0, 0.34, -0.04], () => m.cushion(0, 0, 0, 0.46, 0.36, 0.62, 0.07, 0.012)); m.mat('plastic', '#a8232a', { touch: 0.7 }); m.at([0, 0.58, -0.09], () => m.cushion(0, 0, 0, 0.42, 0.18, 0.46, 0.06, 0.016));
  m.mat('plastic', '#1b1c1e').at([0, 0.668, -0.02], () => m.lathe([[0.11, 0], [0.11, 0.022], [0.1, 0.028], [0, 0.03]], 22)); m.box(0, 0.72, -0.31, 0.3, 0.12, 0.05, { r: 0.012 }); for (const [x, c] of [[-0.08, '#c9382f'], [0, '#3c8f4e'], [0.08, '#d8c23a']] as [number, string][]) m.mat('plastic', c, { touch: 0.9 }).box(x, 0.745, -0.338, 0.035, 0.02, 0.008, { r: 0.003 });
  m.mat('paint', '#2a2c2f').tube([[-0.2, 0.5, -0.3], [-0.2, 0.96, -0.47], [0.2, 0.96, -0.47], [0.2, 0.5, -0.3]], 0.014, { bend: 0.06 }); m.mat('rubber', BLACK); m.tube([[-0.13, 0.96, -0.47], [0.13, 0.96, -0.47]], 0.019, { n: 10 }); m.tube([[0.1, 0.62, 0.1], [0.24, 0.66, 0.16], [0.25, 0.3, 0.26], [0.12, 0.17, 0.24]], 0.02, { bend: 0.09 });
}

export type Args = number[];
/** name → model; sizes after `~` in the name come as `a`. */
export const MODELS: Record<string, (m: Model, a: Args) => void> = {
  chair: (m) => shellChair(m, '#1f4274'), chair_orange: (m) => shellChair(m, '#c2541d'), chair_fold: foldingChair, chair_stack: stackingChair, chair_oak: oakChair, stool,
  waiting: (m, a) => waiting(m, a[0], a[1]), sofa: (m, a) => sofa(m, a[0]),
  class_bench: (m, a) => classBench(m, a[0]), oak_bench: (m, a) => classBench(m, a[0], '#c09a68', '#2e3236', false), bench_dark: (m, a) => classBench(m, a[0], '#4b362b', '#2e3236', false), timber_bench: (m, a) => classBench(m, a[0], TIMBER, '#3a3d41', false),
  bench_oak: (m, a) => classBench(m, a[0], '#bfa57c', '#a3a8ab', true, 'veneer'), desk_plain: (m, a) => desk(m, a[0], a[1]), cupboard: (m, a) => cupboard(m, a[0], a[1], a[2]), desk_teacher: (m, a) => teacherDesk(m, a[0], a[1], a[2]), table_hall: (m, a) => hallTable(m, a[0], a[1]), table_oak: (m, a) => oakTable(m, a[0], a[1]),
  settle: (m, a) => settle(m, a[0]), canteen_set: canteenSet, lectern, computer, fan_ceiling: (m) => ceilingFan(m, WHITE),
  seat_beam: (m, a) => beamSeats(m, a[0]), bin_swing: swingBin, cooler, counter: (m, a) => counter(m, a[0], a[1], a[2]), counter_stone: (m, a) => counter(m, a[0], a[1], a[2], ['stone', '#3c3f44'], ['stone', '#2c2e33']), lectern_stage: stageLectern, counter_oak: (m, a) => counter(m, a[0], a[1], a[2], ['stone', '#cfcbc0'], ['veneer', '#b8905f']),
  table_cloth: (m, a) => clothTable(m, a[0], a[1], a[2]), trophy: (m, a) => trophy(m, a[0], a[1]), pin_board: (m, a) => pinBoard(m, a[0], a[1]), board_pvc: (m, a) => pinBoard(m, a[0], a[1], a[2] ? '#d8742a' : '#dcdcd6', 1), board_stand: (m, a) => boardStand(m, a[0], a[1], a[2]),
  canteen_round: canteenRound, chair_board: boardChair, chair_office: officeChair, lockers: (m, a) => lockers(m, a[0]), speaker_wall: wallSpeaker, scrubber,
  palm_pot: (m, a) => palm(m, a[0], a[1]),
  ...THINGS, ...STREET, ...FIXTURES, ...HALLS, ...SAC, ...YARD, ...DINING, ...SCHOOL, ...LOBBY, ...CAFE, ...STUDY, ...FIGURES, ...DOORS, ...LAB_THINGS, ...MESS_THINGS,
};
