import { curve, lerp, rrect, type Model, type P2, type P3 } from './mesh';
import { glide } from './parts';

/**
 * Food hall of the Golden Jubilee Block (gjb/foodhall.ts), after the walk of 2026 (SmHnHHxbpaE 16:24–17:28) and of cFQAKKwyeWY 11:16–11:36: net armchairs,
 * tables on steel loops, orange slat benches, what stands on and behind the counters. Things on walls: back at z = 0, looking to +z.
 */
const TAU = Math.PI * 2, INOX = '#aeb3b6', BLACK = '#1a1b1e';
const ease = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const knob = (m: Model, x: number, y: number, z: number, prof: P2[], n = 14): void => { m.at([x, y, z], () => m.lathe(prof, n), 0, 90); };

/** Line of the shell from the seat's front edge to the top of the back: [z, y, half width, how far the sides rise, flare, how far they come forward]. */
const NET = [[0.243, 0.418, 0.18, 0.0, 0.0, 0], [0.19, 0.436, 0.198, 0.014, 0.006, 0], [0.1, 0.437, 0.21, 0.09, 0.032, 0], [-0.03, 0.43, 0.213, 0.2, 0.064, 0.01], [-0.145, 0.442, 0.211, 0.22, 0.073, 0.035], [-0.21, 0.52, 0.206, 0.158, 0.06, 0.08], [-0.243, 0.65, 0.2, 0.042, 0.028, 0.08], [-0.27, 0.765, 0.19, -0.02, 0.004, 0.052], [-0.292, 0.85, 0.166, -0.052, 0, 0.03]];
/** Armchair of grey plastic net on a moulded frame of four legs; the sitter looks along +z. */
function netChair(m: Model): void {
  const far = m.lod > 0;
  m.mat('net', '#58595a', { tint: true, touch: 0.6 }).sheet((u, v) => {
    const t = u * 2 - 1, a = Math.abs(t), [z, y, w, up, out, fwd] = curve(NET, v), k = Math.min(1, Math.max(0, up) / 0.12), s = Math.max(0, (a - 0.56) / 0.44), e = 1 - Math.cos((s * Math.PI) / 2); // (`k`: how far the sides stand up, flat parts share the width evenly)
    const x = lerp(a * w + out * s * s, Math.min(a / 0.56, 1) * w * 0.88 + w * 0.12 * Math.sin((s * Math.PI) / 2) + out * s * s, k);
    return [Math.sign(t) * x, y + up * (0.45 * s * s + 0.55 * e) - 0.012 * (a < 0.56 ? 1 - (a / 0.56) ** 2 : 0) * (1 - ease((v - 0.5) * 4)), z + fwd * (0.25 * a * a + 0.75 * e)];
  }, far ? 14 : 13, far ? 14 : 13, 0.006, { arc: true, touch: (u, v) => (v < 0.5 ? 0.78 - Math.abs(u - 0.5) * 0.4 : v > 0.93 || Math.abs(u - 0.5) > 0.46 ? 0.85 : 0.52) });
  m.mat('plastic', '#26282b', { touch: 0.42 });
  if (far) { for (const x of [-1, 1]) for (const z of [-1, 1]) m.bar([x * 0.14, 0.42, z * 0.125], [x * 0.232, 0, z * 0.245], 0.03, 0.034); return; }
  m.box(0, 0.407, 0.0, 0.27, 0.024, 0.25, { r: 0.008 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.tube([[x * 0.1, 0.404, z * 0.09], [x * 0.158, 0.392, z * 0.142], [x * 0.183, 0.31, z * 0.176], [x * 0.236, 0.0, z * 0.248]], 0.0225, { n: 6, bend: 0.03, taper: 0.6, cap: false });
  for (const z of [-1, 1]) m.tube([[-0.168, 0.345, z * 0.158], [-0.1, 0.392, z * 0.15], [0.1, 0.392, z * 0.15], [0.168, 0.345, z * 0.158]], 0.0125, { n: 4, cap: false });
  for (const x of [-1, 1]) m.tube([[x * 0.172, 0.345, -0.155], [x * 0.165, 0.39, -0.08], [x * 0.165, 0.39, 0.08], [x * 0.172, 0.345, 0.155]], 0.0125, { n: 4, cap: false });
}
/** Table with a brown board on loops of flat steel bar, long side along x, top at 0.756. */
function loopTable(m: Model, l = 1.8, w = 0.8): void {
  const far = m.lod > 0, h = 0.756; m.mat('veneer', '#5b4a3e', { tint: true, touch: 0.72 }).plate(rrect(l, w, 0.006, far ? 1 : 2), h - 0.034, h, { r: 0.003, grain: 'x', side: ['ply', '#6d543c'] });
  m.mat('paint', '#3a3e43', { touch: 0.35 }); for (const s of [-1, 1]) m.box(0, h - 0.048, s * (w / 2 - 0.13), l - 0.3, 0.026, 0.04, { r: 0.003 });
  for (const k of l > 2.5 ? [-1, 0, 1] : [-1, 1]) {
    const x = k * (l / 2 - 0.13), a = w / 2 - 0.045, b = w / 2 - 0.1;
    m.box(x, h - 0.046, 0, 0.056, 0.022, 2 * a, { r: 0.003 }); m.box(x, 0.022, 0, 0.056, 0.026, 2 * b + 0.026, { r: 0.004, touch: 0.15 });
    for (const s of [-1, 1]) { m.bar([x, 0.012, s * b], [x, h - 0.04, s * a], 0.056, 0.026, { r: 0.004, touch: (_x, _y, z) => 0.3 + (z > 0 ? 0.2 : -0.12) }, [0, 0, 1]); glide(m, x, s * (b - 0.02), 0.014, 0.012); }
  }
}
/** Orange slat bench, backed by rails: the sitter looks to +z; seat 0.47 high, 0.45 deep. */
function slatBench(m: Model, l = 2.7): void {
  const far = m.lod > 0, O = '#b4532d', n = far ? 2 : 4;
  for (const k of [0, 1, 2]) m.mat('wood', O, { touch: 0.7 }).box(0, 0.452, 0.145 - k * 0.14, l, 0.034, 0.126, { r: 0.009, grain: 'x', touch: (_x, y) => (y > 0 ? 0.85 : 0.4) });
  for (const k of [0, 1, 2]) m.mat('wood', O, { touch: 0.65 }).at([0, 0.585 + k * 0.132, -0.187 - k * 0.0165], () => m.box(0, 0, 0, l, 0.112, 0.026, { r: 0.008, grain: 'x' }), 0, -8);
  m.mat('paint', '#3b3f44', { touch: 0.35 });
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * (l / 2 - 0.16); m.tube([[x, 0.012, 0.17], [x, 0.424, 0.17], [x, 0.424, -0.19]], 0.016, { n: 6, bend: 0.03 }); m.tube([[x, 0.012, -0.15], [x, 0.424, -0.19], [x, 0.89, -0.244]], 0.014, { n: 6, bend: 0.05 });
    for (let j = 0; j < n - 1; j++) if (!far) for (const q of [-0.03, 0.03]) m.mat('steel', '#8d9093').at([x + q, 0.469, 0.145 - j * 0.14], () => m.lathe([[0.008, 0], [0.006, 0.0025], [0, 0.003]], 8)); m.mat('paint', '#3b3f44', { touch: 0.35 });
  }
}
/** One of the sorting bins: coloured box with a dark mouth in a broad rim, on castors. */
function sortBin(m: Model): void {
  const far = m.lod > 0, s = far ? 1 : 4; m.mat('plastic', '#2e7b43', { tint: true, touch: 0.45 }).plate(rrect(0.425, 0.455, 0.03, s), 0.055, 0.905, { r: 0.006 }); m.plate(rrect(0.436, 0.462, 0.034, s), 0.895, 0.965, { r: 0.008 });
  m.mat('rubber', '#0d0e0f').plate(rrect(0.31, 0.33, 0.05, s), 0.964, 0.9662, { r: 0 }); m.mat('plastic', '#2e7b43', { tint: true, touch: 0.6 });
  if (!far) m.sheet((u, v) => { const a = -u * TAU, c = Math.cos(a), q = Math.sin(a), e = 0.34, k = (t: number, h: number) => Math.sign(t) * Math.abs(t) ** e * h, d = 0.012 * Math.sin(v * Math.PI); return [k(c, 0.157 + 0.012 * v), 0.965 + d, k(q, 0.167 + 0.012 * v)]; }, 32, 3, 0.002, { one: true });
  m.mat('rubber', BLACK); for (const x of [-0.16, 0.16]) for (const z of [-0.17, 0.17]) m.at([x, 0.028, z], () => m.lathe([[0, -0.012], [0.026, -0.012], [0.028, 0], [0.026, 0.012], [0, 0.012]], 12), 0, 0, 90);
}
/** Pile of `n` white plates, 26 cm across. */
function platePile(m: Model, n = 12): void {
  const g = Math.max(1, Math.round(n / (m.lod ? 4 : 2))), per = n / g, P: P2[] = [];
  for (let i = 0; i < g; i++) { const y = i * per * 0.0155, e = per * 0.0155; P.push([0.104, y], [0.128, y + e * 0.55], [0.13, y + e * 0.75], [0.126, y + e * 0.9]); }
  const top = n * 0.0155; P.push([0.1, top - 0.006], [0.085, top - 0.011], [0, top - 0.011]);
  const half = Math.floor(P.length / 2); m.mat('gloss', '#e9e7e0', { touch: 0.5 }).lathe(P.slice(0, half + 1), m.lod ? 30 : 22); m.at([0.005, 0, -0.004], () => m.lathe(P.slice(half), m.lod ? 30 : 22), 40);
}
/** Chafing dish on its frame, long side along x; `open` = the roll lid is turned back. */
function chafer(m: Model, open = 0): void {
  const far = m.lod > 0; m.mat('steel', INOX, { touch: 0.5 });
  for (const x of [-0.25, 0.25]) for (const z of [-0.15, 0.15]) m.tube([[x * 1.06, 0.006, z * 1.08], [x, 0.03, z], [x, 0.16, z]], 0.008, { n: 6, bend: 0.02 }); for (const z of [-0.15, 0.15]) m.bar([-0.25, 0.05, z], [0.25, 0.05, z], 0.006, 0.014);
  m.plate(rrect(0.56, 0.36, 0.04, far ? 1 : 5), 0.14, 0.205, { r: 0.012 }); m.plate(rrect(0.6, 0.4, 0.05, far ? 1 : 5), 0.203, 0.213, { r: 0.004 });
  for (const x of [-0.13, 0.13]) { m.mat('steel', '#8d8a80').at([x, 0.0, 0], () => m.lathe([[0.036, 0], [0.038, 0.004], [0.038, 0.05], [0.03, 0.055], [0, 0.052]], 16)); }
  m.mat('steel', INOX, { touch: 0.55 }).at([0, 0.213, -0.005], () => {
    m.sheet((u, v) => { const a = lerp(0.03, Math.PI - 0.03, v), x = (u - 0.5) * 0.56; return [x, Math.sin(a) * 0.17, Math.cos(a) * -0.185 * (1 - 0.03 * (u * 2 - 1) ** 2)]; }, 6, 16, 0.003); // (v: from the back over the top to the front)
    for (const s of [-1, 1]) m.at([s * 0.28, 0, 0], () => m.sheet((u, v) => { const a = lerp(0.03, Math.PI - 0.03, u), r = lerp(0.02, 1, v); return [0, Math.sin(a) * 0.17 * r, -Math.cos(a) * 0.185 * r]; }, 12, 2, 0.003));
    m.mat('plastic', BLACK, { touch: 0.8 }).tube([[-0.07, 0.07, 0.178], [-0.07, 0.085, 0.215], [0.07, 0.085, 0.215], [0.07, 0.07, 0.178]], 0.008, { n: 6, bend: 0.018 });
  }, 0, open ? -98 : 0);
  if (open) { m.mat('soil', '#8d5a2a').plate(rrect(0.52, 0.32, 0.04, far ? 1 : 4), 0.19, 0.2145, { r: 0.004 }); m.mat('steel', '#a3a8ab').tube([[0.1, 0.216, 0.05], [0.2, 0.225, 0.13], [0.3, 0.27, 0.24]], 0.005, { n: 5 }); }
}
/** Post of the queue's rope: heavy foot, head with the belt's cassette. */
function beltPost(m: Model): void {
  m.mat('steel', INOX, { touch: 0.45 }).lathe([[0.165, 0], [0.165, 0.012], [0.15, 0.022], [0.06, 0.034], [0.03, 0.045], [0.0265, 0.06], [0.0265, 0.86]], 26); m.mat('plastic', BLACK, { touch: 0.6 }).lathe([[0.0265, 0.855], [0.034, 0.862], [0.034, 0.97], [0.03, 0.982], [0, 0.986]], 20);
  if (!m.lod) { m.mat('cloth', '#b3221f'); for (const a of [0, 90, 180, 270]) m.at([0, 0, 0], () => m.box(0, 0.922, 0.0345, 0.012, 0.052, 0.004, { r: 0.001 }), a); }
}
/** Steel jug with a lid. */
function jug(m: Model): void {
  m.mat('steel', INOX, { touch: 0.55 }).lathe([[0, 0], [0.066, 0], [0.074, 0.01], [0.078, 0.05], [0.07, 0.15], [0.058, 0.205], [0.062, 0.235], [0.05, 0.24], [0.02, 0.25], [0.012, 0.262], [0.016, 0.276], [0, 0.28]], 24);
  m.tube([[0, 0.205, -0.058], [0, 0.225, -0.115], [0, 0.1, -0.12], [0, 0.06, -0.076]], 0.007, { n: 6, bend: 0.03 });
}
/** Trays in a pile, a few askew. */
function trayPile(m: Model, n = 6): void {
  for (let i = 0; i < n; i++) m.mat('plastic', '#23408f', { tint: true, touch: 0.55 }).at([Math.sin(i * 2.3) * 0.006, i * 0.019, Math.cos(i * 1.7) * 0.006], () => { m.plate(rrect(0.42, 0.32, 0.04, m.lod ? 1 : 4), 0, 0.008, { r: 0.002 }); m.plate(rrect(0.46, 0.36, 0.05, m.lod ? 1 : 4), 0.008, 0.016, { r: 0.003 }); }, Math.sin(i * 3.1) * 3);
}
/** Glass case for cakes, `w` wide, the customers at +z; its panes are the room's. Cakes of its own on the shelves. */
function cakeCase(m: Model, w = 1.28): void {
  const far = m.lod > 0, d = 0.62, F = '#2a2d31'; m.mat('paint', F, { touch: 0.35 }).box(0, 0.1, 0, w - 0.06, 0.2, d - 0.06, { r: 0.004 }); m.box(0, 0.21, 0, w + 0.03, 0.04, d + 0.03, { r: 0.008 }); m.box(0, 1.305, 0, w + 0.03, 0.05, d + 0.03, { r: 0.01 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(s * (w / 2 - 0.006), 0.77, t * (d / 2 - 0.006), 0.026, 1.06, 0.026, { r: 0.006, grain: 'y' });
  for (const y of [0.53, 0.86]) { m.mat('glass', '#7f9694').box(0, y, 0, w - 0.05, 0.007, d - 0.07, { r: 0.001 }); m.mat('steel', INOX).box(0, y, d / 2 - 0.038, w - 0.05, 0.014, 0.008, { r: 0.002 }); for (const s of [-1, 1]) m.box(s * (w / 2 - 0.03), y - 0.01, 0, 0.012, 0.012, d - 0.1, { r: 0 }); }
  const tone = ['#a8743c', '#4b2a1a', '#d9bd92', '#8f2f2b', '#e6dccb'];
  for (let i = 0; i < (far ? 5 : 9); i++) {
    const r = Math.abs(Math.sin(i * 12.9 + w) * 43.7) % 1, y = [0.232, 0.535, 0.865][i % 3], x = -w / 2 + 0.2 + ((i * 0.618) % 1) * (w - 0.4), z = (r - 0.5) * 0.22;
    if (r < 0.45) m.at([x, y, z], () => { m.mat('gloss', '#e9e7e0').lathe([[0, 0], [0.09, 0], [0.13, 0.012], [0.128, 0.015], [0.09, 0.006], [0, 0.006]], 20); m.mat('soil', tone[i % 5]).lathe([[0.1, 0.006], [0.103, 0.06], [0.095, 0.07], [0, 0.072]], 20); m.mat('clay', tone[(i + 2) % 5]).lathe([[0.104, 0.03], [0.106, 0.034], [0.104, 0.038]], 20); });
    else for (let k = 0; k < 3; k++) m.mat('soil', tone[(i + k) % 5]).box(x + (k - 1) * 0.085, y + 0.03, z, 0.062, 0.055, 0.1, { r: 0.008 });
  }
  m.mat('lam', '#f2f0e9'); if (!far) for (const x of [-0.3, 0.05, 0.36]) for (const y of [0.545, 0.875]) m.at([x * w * 0.8, y + 0.012, d / 2 - 0.034], () => m.box(0, 0, 0, 0.06, 0.03, 0.001, { r: 0 }), 0, -12);
}
/** Steel drinking fountain: cabinet with a grille, trough with a drain, two taps, waste pipe. */
function fountain(m: Model): void {
  const far = m.lod > 0; m.mat('steel', INOX, { touch: 0.5 }).box(0, 1.32, 0.155, 0.47, 0.64, 0.3, { r: 0.018, grain: 'y' }); m.box(0, 1.648, 0.155, 0.49, 0.018, 0.32, { r: 0.006 });
  m.mat('plastic', '#25282b'); if (!far) for (let i = 0; i < 8; i++) m.box(0, 1.5 + i * 0.014, 0.3065, 0.3, 0.006, 0.003, { r: 0.001 });
  m.mat('steel', '#c0c5c8', { touch: 0.6 }); for (const s of [-1, 1]) { m.box(s * 0.243, 0.9, 0.25, 0.016, 0.2, 0.48, { r: 0.006 }); } m.box(0, 0.9, 0.488, 0.5, 0.2, 0.016, { r: 0.006 }); m.box(0, 0.83, 0.25, 0.48, 0.016, 0.47, { r: 0.003 }); m.box(0, 0.92, 0.014, 0.49, 0.24, 0.016, { r: 0.004 });
  m.mat('steel', '#6b7073'); m.at([0, 0.839, 0.26], () => m.lathe([[0.04, 0], [0.036, 0.003], [0.01, 0.001], [0, 0.001]], 16));
  for (const s of [-1, 1]) { m.mat('chrome', '#b9bdc0', { touch: 0.8 }).tube([[s * 0.11, 1.12, 0.29], [s * 0.11, 1.12, 0.35], [s * 0.11, 1.075, 0.355]], 0.011, { n: 8, bend: 0.02 }); m.tube([[s * 0.11, 1.13, 0.33], [s * 0.11, 1.165, 0.33]], 0.006, { n: 6 }); m.box(s * 0.11, 1.168, 0.338, 0.016, 0.008, 0.05, { r: 0.003 }); m.mat('gloss', s > 0 ? '#2b5fa8' : '#a82b2b').box(s * 0.11, 1.21, 0.3065, 0.022, 0.022, 0.003, { r: 0.001 }); }
  m.mat('plastic', '#cfcabb').tube([[0, 0.825, 0.2], [0, 0.68, 0.2], [0, 0.66, 0.1], [0, 0.72, 0.06], [0, 0.72, 0.01]], 0.02, { n: 8, bend: 0.045 }); m.mat('chrome', '#a9adb0').tube([[0.16, 1.0, 0.1], [0.16, 0.6, 0.06], [0.16, 0.6, 0.012]], 0.007, { n: 6, bend: 0.03 });
}
/** Television hung from the ceiling on a pole `up` long; origin in the middle of the screen's glass, which looks to +z. */
function hungTv(m: Model, up = 0.8): void {
  m.hung = true; m.mat('plastic', '#17181b', { touch: 0.5 }).at([0, 0, 0], () => m.box(0, 0, -0.016, 1.24, 0.715, 0.03, { r: 0.006 })); m.box(0, -0.06, -0.045, 0.78, 0.44, 0.04, { r: 0.016 }); m.mat('gloss', '#0c0e11').box(0, 0.006, -0.001, 1.214, 0.683, 0.002, { r: 0 });
  m.mat('plastic', '#17181b'); knob(m, 0, -0.35, -0.0005, [[0.008, 0], [0.006, 0.002], [0, 0.002]], 8); m.mat('paint', '#2b2e31', { touch: 0.4 }); m.box(0, 0.04, -0.075, 0.34, 0.24, 0.012, { r: 0.002 }); m.box(0, 0.04, -0.1, 0.07, 0.26, 0.05, { r: 0.004 });
  m.tube([[0, 0.0, -0.13], [0, up, -0.13]], 0.021, { n: 10 }); m.at([0, up, -0.13], () => m.lathe([[0.021, -0.03], [0.06, -0.012], [0.07, 0]], 18)); if (!m.lod) m.mat('rubber', '#111').tube([[0.1, -0.1, -0.066], [0.14, 0.02, -0.12], [0.03, 0.2, -0.155], [0.024, up, -0.155]], 0.005, { n: 5, bend: 0.08 });
}
/** Painter's easel, 1.95 m, with a board of `w` × `h` on it (its face at z = 0.137, middle 1.28 up); it looks to +z. */
function easel(m: Model, w = 0.86, h = 1.22): void {
  const W = '#6f4a33'; m.mat('wood', W, { touch: 0.55 }); for (const s of [-1, 1]) m.bar([s * 0.42, 0.005, 0.19], [s * 0.08, 1.93, -0.06], 0.046, 0.022, { r: 0.004 }, [0, 0, 1]);
  m.bar([0, 0.005, -0.5], [0, 1.78, -0.055], 0.046, 0.022, { r: 0.004 }, [0, 0, 1]); m.box(0, 1.84, -0.045, 0.24, 0.07, 0.026, { r: 0.005, grain: 'x' }); m.box(0, 0.655, 0.155, 0.84, 0.026, 0.075, { r: 0.004, grain: 'x' }); m.box(0, 0.672, 0.198, 0.84, 0.03, 0.012, { r: 0.003, grain: 'x' });
  for (const s of [-1, 1]) m.mat('brass', '#8d7440').at([s * 0.33, 0.655, 0.196], () => m.lathe([[0.01, -0.02], [0.012, -0.014], [0, -0.012]], 8)); if (!m.lod) m.mat('steel', '#8a8d90').tube([[0, 0.5, 0.0], [0, 0.42, -0.19], [0, 0.5, -0.37]], 0.0025, { n: 4, bend: 0.2 });
  m.mat('lam', '#e9e7df', { touch: 0.5 }).box(0, 1.28, 0.122, w, h, 0.026, { r: 0.003 });
}
/** Upright screen on a wheeled stand, 1.95 m. */
function standScreen(m: Model): void {
  const f = m.lod > 0; m.mat('plastic', '#17181b', { touch: 0.5 }).box(0, 1.33, 0, 0.74, 1.27, 0.045, { r: 0.01 }); m.mat('gloss', '#0b0d10').box(0, 1.335, 0.0225, 0.7, 1.22, 0.002, { r: 0 });
  m.mat('paint', '#222427', { touch: 0.35 }); for (const s of [-1, 1]) { m.bar([s * 0.14, 0.11, -0.04], [s * 0.14, 1.5, -0.04], 0.05, 0.03, { r: 0.006 }, [0, 0, 1]); m.bar([s * 0.33, 0.085, -0.3], [s * 0.33, 0.085, 0.3], 0.05, 0.035, { r: 0.006 }); } m.box(0, 0.085, -0.04, 0.7, 0.04, 0.06, { r: 0.006 }); m.box(0, 0.6, 0.06, 0.42, 0.016, 0.26, { r: 0.004 });
  m.mat('rubber', '#111214'); if (!f) for (const x of [-0.33, 0.33]) for (const z of [-0.26, 0.26]) m.at([x, 0.033, z], () => m.lathe([[0, -0.014], [0.03, -0.014], [0.033, 0], [0.03, 0.014], [0, 0.014]], 14), 0, 0, 90);
}
/** Trolley for trays, 1.45 m high: six rails, trays on every second. */
function trayTrolley(m: Model): void {
  const f = m.lod > 0; m.mat('steel', INOX, { touch: 0.45 }); for (const s of [-1, 1]) m.tube([[s * 0.36, 0.09, -0.25], [s * 0.36, 1.42, -0.25], [s * 0.36, 1.42, 0.25], [s * 0.36, 0.09, 0.25]], 0.014, { n: 8, bend: 0.06 });
  for (const z of [-0.25, 0.25]) for (const y of [0.13, 1.42]) m.bar([-0.35, y, z], [0.35, y, z], 0.02, 0.024, { r: 0.003 });
  for (let i = 0; i < 6; i++) {
    const y = 0.2 + i * 0.205; m.mat('steel', '#a2a7aa', { touch: 0.5 }); for (const s of [-1, 1]) m.bar([s * 0.342, y, -0.24], [s * 0.342, y, 0.24], 0.024, 0.016, { r: 0.002 }); if (f || !(i % 2)) m.box(0, y - 0.004, 0, 0.66, 0.01, 0.48, { r: 0.002 });
    if (i % 2) m.at([0.03 * i - 0.08, y + 0.008, 0.012], () => { m.mat('plastic', '#23408f', { touch: 0.5 }).plate(rrect(0.42, 0.32, 0.04, f ? 1 : 4), 0, 0.012, { r: 0.002 }); m.plate(rrect(0.46, 0.36, 0.05, f ? 1 : 4), 0.012, 0.022, { r: 0.003 }); }, i * 2 - 5);
  }
  m.mat('rubber', '#222326'); if (!f) for (const x of [-0.36, 0.36]) for (const z of [-0.25, 0.25]) m.at([x, 0.045, z], () => m.lathe([[0, -0.014], [0.04, -0.014], [0.045, -0.006], [0.045, 0.006], [0.04, 0.014], [0, 0.014]], 16), 0, 0, 90);
}
/** White switch panel: six rockers and a socket, 0.5 × 0.2. */
function switchPanel(m: Model): void {
  m.hung = true; m.mat('plastic', '#e6e3da', { touch: 0.6 }).box(0, 0, 0.008, 0.5, 0.2, 0.016, { r: 0.005 }); if (m.lod) return;
  for (let i = 0; i < 8; i++) { m.mat('plastic', '#f1efe8', { touch: 0.8 }).at([-0.19 + (i % 4) * 0.075, 0.042 - Math.floor(i / 4) * 0.084, 0.0165], () => m.box(0, 0, 0, 0.05, 0.062, 0.006, { r: 0.002 }), 0, i % 3 ? 5 : -5); }
  m.mat('plastic', '#dad7cd').box(0.165, 0, 0.017, 0.1, 0.13, 0.004, { r: 0.002 }); m.mat('rubber', '#17181a'); for (const [x, y, r] of [[0.165, 0.032, 0.0055], [0.147, -0.008, 0.004], [0.183, -0.008, 0.004]]) knob(m, x, y, 0.019, [[r, 0], [0, 0.0005]], 8);
}
/** Basin let into a stone slab, its tap behind; origin on the slab, the user at +z. */
function slabBasin(m: Model): void {
  m.mat('steel', '#b4b9bc', { touch: 0.65 }).sheet((u, v) => { const a = u * TAU, r = lerp(0.03, 1, v), h = 0.0065; return [Math.cos(a) * 0.215 * r, h - 0.004 * (1 - v), Math.sin(a) * 0.16 * r]; }, 30, 4, 0.002, { one: true });
  m.mat('steel', '#4f5457', { touch: 0.4 }).plate(Array.from({ length: m.lod ? 8 : 24 }, (_, i): P2 => [Math.cos((i / (m.lod ? 8 : 24)) * TAU) * 0.185, Math.sin((i / (m.lod ? 8 : 24)) * TAU) * 0.132]), 0.006, 0.0085, { r: 0 }); m.mat('steel', '#2c2f31').at([0, 0.0086, 0], () => m.lathe([[0.024, 0], [0.02, 0.001], [0, 0.0006]], 12));
  m.mat('chrome', '#b9bdc0', { touch: 0.85 }); m.at([0, 0, -0.2], () => m.lathe([[0.026, 0], [0.024, 0.008], [0.0165, 0.014], [0.0165, 0.1]], 16)); m.tube([[0, 0.095, -0.2], [0, 0.18, -0.19], [0, 0.185, -0.09], [0, 0.15, -0.08]], 0.011, { n: 8, bend: 0.05 }); m.bar([0, 0.108, -0.2], [0.06, 0.122, -0.2], 0.012, 0.007, { r: 0.002 });
}

export const DINING: Record<string, (m: Model, a: number[]) => void> = {
  chair_net: netChair, table_loop: (m, a) => loopTable(m, a[0], a[1]), bench_slat: (m, a) => slatBench(m, a[0]), bin_sort: sortBin, plates_pile: (m, a) => platePile(m, a[0]), chafer: (m, a) => chafer(m, a[0]), post_belt: beltPost, jug_steel: jug,
  trays_pile: (m, a) => trayPile(m, a[0]), case_cakes: (m, a) => cakeCase(m, a[0]), fountain_wall: fountain, tv_hung: (m, a) => hungTv(m, a[0]), easel_board: (m, a) => easel(m, a[0], a[1]), screen_stand: standScreen, trolley_trays: trayTrolley, switch_panel: switchPanel, basin_slab: slabBasin,
};
