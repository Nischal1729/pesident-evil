import { curve, lerp, rrect, type Kind, type Model, type P2, type P3 } from './mesh';
import { screw } from './parts';

/**
 * Fourth part of the furniture kit (models.ts has the rules): fire points, meters, laboratory and wash room fittings, lift
 * fronts, shutters, outdoor coolers, street bins and the car under its cover. On a wall: origin where it is screwed on,
 * looking to +z; whoever uses a counter, a basin or a cupboard stands at +z.
 */
const TAU = Math.PI * 2, RED = '#a3201c', BLACK = '#1b1c1e', INOX = '#b3b7ba', PVC = '#e4e4df';
/** Turned part that looks to +z from (x, y, z). */
const knob = (m: Model, x: number, y: number, z: number, prof: P2[], n = 14): void => { m.at([x, y, z], () => m.lathe(prof, n), 0, 90); };
/** Frame of four bars round an opening w × h (outer size), centre (x, y), `b` wide, from z − d/2 to z + d/2. */
function frame(m: Model, x: number, y: number, z: number, w: number, h: number, b: number, d: number, r = 0.003): void {
  for (const s of [-1, 1]) { m.box(x, y + (s * (h - b)) / 2, z, w, b, d, { r, grain: 'x' }); m.box(x + (s * (w - b)) / 2, y, z, b, h - 2 * b, d * 0.98, { r, grain: 'y' }); }
}
/** Fan behind a wire guard on a face at z = zf. */
function fan(m: Model, cx: number, cy: number, zf: number, R: number, turn = 17): void {
  m.mat('plastic', '#1b1d1f'); knob(m, cx, cy, zf, [[R, 0.001], [R * 0.3, 0.0012], [0, 0.0012]], 24);
  const k = R / 0.222, B: P2[] = ([[0.03, -0.03], [0.09, -0.075], [0.19, -0.06], [0.2, 0.03], [0.1, 0.045], [0.035, 0.03]] as P2[]).map(([a, b]) => [a * k, b * k]);
  for (let i = 0; i < 3; i++) m.at([cx, cy, zf + 0.002], () => m.at([0, 0, 0], () => m.mat('plastic', '#54585b').plate(B, 0, 0.002, { r: 0 }), 0, 90), 0, 0, i * 120 + turn);
  m.mat('steel', '#a9a79f'); const rings = m.lod ? [1.02, 0.6] : [1.02, 0.88, 0.74, 0.6, 0.46, 0.32];
  for (const f of rings) { const r = R * f; knob(m, cx, cy, zf + 0.012, [[r + 0.0035, 0], [r, 0.004], [r - 0.0035, 0]], m.lod ? 12 : 26); }
  for (let i = 0; i < 4; i++) m.at([cx, cy, zf + 0.011], () => m.box(0, 0, 0, R * 2.04, 0.006, 0.004, { r: 0 }), 0, 0, i * 45);
  knob(m, cx, cy, zf + 0.01, [[0.052, 0], [0.05, 0.007], [0.03, 0.01], [0, 0.011]], 14);
}
/** Louvre blades in an opening w × h, centre (x, y), lying back from z. */
function louvres(m: Model, x: number, y: number, z: number, w: number, h: number, pitch: number, kind: Kind, hex: string): void {
  m.mat('plastic', '#17181a').box(x, y, z - 0.03, w, h, 0.004, { r: 0 }); m.mat(kind, hex);
  const n = Math.round(h / pitch); for (let i = 0; i < n; i++) m.at([x, y - h / 2 + (i + 0.5) * (h / n), z - 0.011], () => m.box(0, 0, 0, w, 0.0035, pitch * 1.25, { r: 0 }), 0, 38);
}

// ------------------------------------------------------------------------------------------------ fire service
/** Hose reel cabinet on a wall, glass door, 0.5 × 0.7 × 0.2; origin at its lower edge. */
function hoseCab(m: Model, w = 0.5, h = 0.7, d = 0.2): void {
  m.hung = true; const cy = h / 2, gy = cy - 0.045, gh = h - 0.21;
  m.mat('paint', RED).box(0, cy, d / 2 - 0.006, w, h, d - 0.012, { r: 0.006, grain: 'y' }); m.box(0, h + 0.005, d / 2 + 0.006, w + 0.02, 0.012, d + 0.02, { r: 0.004 });
  m.mat('glass', '#15191b').box(0, gy, d - 0.004, w - 0.09, gh - 0.02, 0.004, { r: 0 });
  m.mat('cloth', '#cbbf9f'); const R = Math.min(w, gh) * 0.39, rings = m.lod ? 2 : 6; for (let i = 0; i < rings; i++) { const r = lerp(0.06, R, (i + 0.5) / rings), t = ((R - 0.06) / rings) * 0.5; knob(m, -0.01, gy, d - 0.0015, [[r + t, 0], [r, 0.0045], [r - t, 0]], m.lod ? 40 : 26); }
  if (!m.lod) m.tube([[R - 0.03, gy - 0.06, d + 0.002], [R + 0.012, gy - 0.12, d + 0.003], [R - 0.01, gy - gh * 0.4, d + 0.003]], 0.009, { bend: 0.05, n: 7 }); m.mat('gloss', RED); knob(m, -0.01, gy, d - 0.0015, [[0.05, 0], [0.045, 0.006], [0, 0.007]], m.lod ? 25 : 16);
  m.mat('paint', RED); frame(m, 0, gy, d + 0.004, w - 0.05, gh + 0.05, 0.036, 0.018, 0.004);
  m.mat('lam', '#efece2').box(0, h - 0.062, d - 0.0045, w * 0.62, 0.062, 0.002, { r: 0 }); m.mat('plastic', RED); for (const [y, k] of [[h - 0.05, 0.46], [h - 0.073, 0.3]]) if (!m.lod) m.box(0, y, d - 0.003, w * k, 0.013, 0.001, { r: 0 });
  m.mat('chrome', '#b9bdc0').box(w / 2 - 0.045, gy + 0.01, d + 0.018, 0.016, 0.075, 0.012, { r: 0.004, touch: 0.9 }); knob(m, w / 2 - 0.045, gy + 0.068, d + 0.013, [[0.009, 0], [0.008, 0.003], [0, 0.003]], 10);
  if (!m.lod) { m.mat('steel', '#77787a'); for (const y of [gy - gh * 0.36, gy + gh * 0.36]) m.at([-w / 2 + 0.022, y - 0.025, d + 0.008], () => m.lathe([[0.006, 0], [0.006, 0.05]], 8)); }
}
/** Alarm gong over it. */
function gong(m: Model): void {
  m.hung = true; m.mat('paint', '#7c1a17'); knob(m, 0, 0, 0, [[0.05, 0], [0.05, 0.03], [0.03, 0.032]], 16);
  m.mat('gloss', '#b02019'); knob(m, 0, 0, 0.026, [[0.084, 0], [0.092, 0.002], [0.092, 0.008], [0.084, 0.016], [0.06, 0.024], [0.03, 0.028], [0, 0.029]], m.lod ? 14 : 28);
  m.mat('chrome', '#b8bcbf'); knob(m, 0, 0, 0.054, [[0.013, 0], [0.011, 0.005], [0, 0.006]], 10); m.mat('plastic', '#2b2c2e').box(0, -0.055, 0.014, 0.05, 0.06, 0.026, { r: 0.004 });
}
/**
 * Air handling unit, `w` × `h` × `d`: cream panels in a rounded aluminium frame with black corner caps, a narrow door with the flange of its fan, a wide one
 * with latches and a blank plate; a duct wrapped in foil goes up from it (to `up`), a drain from its side. Front at +z (2025 walk 19:34, 19:50).
 */
function airUnit(m: Model, w = 1.55, h = 1.0, d = 0.63, up = 1.3): void {
  const C = '#d9d6cb', F = '#b9bbb8', e = 0.045, x1 = -w / 2 + e + 0.5, zf = d / 2; m.hung = true;
  m.mat('steel', '#70757a').box(0, 0.03, 0, w - 0.1, 0.06, d - 0.08, { r: 0.004 });
  m.mat('paint', C, { touch: 0.45 }); m.box(0, 0.06 + (h - 0.06) / 2, 0, w - 0.02, h - 0.07, d - 0.024, { r: 0 });
  m.mat('steel', F); for (const s of [-1, 1]) { for (const t of [-1, 1]) m.box(s * (w / 2 - e / 2), 0.06 + (h - 0.06) / 2, t * (d / 2 - e / 2), e, h - 0.06 - 2 * e, e, { r: 0.012, grain: 'y' }); for (const y of [0.06 + e / 2, h - e / 2]) { m.box(0, y, s * (d / 2 - e / 2), w - 2 * e, e, e, { r: 0.012, grain: 'x' }); m.box(s * (w / 2 - e / 2), y, 0, e, e, d - 2 * e, { r: 0.012, grain: 'z' }); } }
  m.mat('plastic', '#1f2123'); for (const s of [-1, 1]) for (const t of [-1, 1]) for (const y of [0.06 + e / 2, h - e / 2]) m.box(s * (w / 2 - e / 2), y, t * (d / 2 - e / 2), e + 0.002, e + 0.002, e + 0.002, { r: 0.01 });
  m.mat('steel', F).box(x1, 0.06 + (h - 0.06) / 2, zf - 0.008, 0.03, h - 0.06 - 2 * e, 0.016, { r: 0.004, grain: 'y' });
  // flange of the fan: a ring, the dark hole with the edge of the wheel in it
  const cx = -w / 2 + e + 0.24, cy = 0.33; m.at([cx, cy, zf - 0.012], () => { m.mat('steel', '#9da1a2').lathe([[0.105, 0], [0.105, 0.045], [0.118, 0.045], [0.145, 0.03], [0.15, 0]], 26); m.mat('plastic', '#0f1011').lathe([[0.104, 0.006], [0, 0.006]], 18); m.mat('steel', '#5d6164').lathe([[0.055, 0.008], [0.05, 0.03], [0.02, 0.034], [0, 0.034]], 14); }, 0, 90);
  m.mat('paint', '#3d6f9c', { touch: 0.6 }).at([x1 + 0.42, h - 0.19, zf - 0.0115], () => m.plate(rrect(0.13, 0.06, 0.029, m.lod ? 2 : 5), 0, 0.0015, { r: 0 }), 0, 90); m.mat('paint', '#eceae2').box(x1 + 0.2, h - 0.2, zf - 0.011, 0.09, 0.06, 0.002, { r: 0 });
  if (!m.lod) {
    m.mat('plastic', '#1b1d1f'); for (const [x, y] of [[x1 - 0.05, 0.3], [x1 - 0.05, 0.75], [x1 + 0.06, 0.3], [x1 + 0.06, 0.75], [w / 2 - e - 0.05, 0.52]]) { m.box(x, y, zf - 0.005, 0.028, 0.11, 0.014, { r: 0.005 }); m.box(x, y + 0.012, zf + 0.008, 0.018, 0.075, 0.014, { r: 0.006 }); }
    m.mat('steel', '#9a9d9e'); for (const x of [-w / 2 + e + 0.01, w / 2 - e - 0.01]) for (const y of [0.22, h - 0.2]) { const q = Math.abs(x) > 0 ? x : 0; m.box(q, y, zf - 0.006, 0.02, 0.07, 0.012, { r: 0.004 }); }
  }
  m.mat('steel', '#8c9093').tube([[w / 2 - 0.02, 0.14, 0.1], [w / 2 + 0.07, 0.14, 0.1], [w / 2 + 0.07, 0.02, 0.1]], 0.013, { bend: 0.03, n: 7 });
  if (up > h) { const y = (h + up) / 2; m.mat('steel', '#c3c6c6').box(w * 0.12, y, -0.08, 0.6, up - h, 0.34, { r: 0.03, grain: 'y', touch: 0.7 }); if (!m.lod) for (let k = 0.12; k < up - h; k += 0.16) m.box(w * 0.12, h + k, -0.08, 0.606, 0.012, 0.346, { r: 0.003 }); }
}
/** Two thin leads hanging down a wall from a vent, bent as they fell; origin at their top, the wall at z = 0. */
function leads(m: Model, l = 2.35): void {
  m.hung = true; m.mat('rubber', '#3c3d3f', { touch: 0.45 });
  const P = [[[0, 0], [0.04, -0.34], [0.0, -0.64], [0.14, -0.86], [-0.1, -0.95], [0.07, -1]], [[0.1, 0], [0.22, -0.3], [0.17, -0.6], [0.31, -0.77]]], n = m.lod ? 6 : 20;
  for (const p of P) m.tube(Array.from({ length: n + 1 }, (_, i) => { const q = curve(p, i / n); return [q[0], q[1] * l, 0.012 + 0.03 * Math.sin((i / n) * 2.6)] as P3; }), 0.006, { n: 5 });
}
/** Hydrant standpipe with two landing valves and their caps on chains; looks to +z. */
function standpipe(m: Model, h = 1.15): void {
  m.mat('paint', RED); m.lathe([[0.095, 0], [0.095, 0.014], [0.058, 0.018], [0.055, 0.03], [0.055, h - 0.1], [0.07, h - 0.095], [0.07, h - 0.055], [0.055, h - 0.05], [0.055, h - 0.02], [0.03, h], [0, h]], m.lod ? 12 : 22);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4); m.mat('steel', '#8b8e90'); screw(m, Math.cos(a) * 0.078, 0.014, Math.sin(a) * 0.078, 0.011); }
  for (const s of [-1, 1]) {
    m.mat('paint', RED).at([0, h - 0.25, 0], () => m.lathe([[0.04, 0.03], [0.04, 0.1], [0.052, 0.105], [0.052, 0.135], [0.036, 0.14]], m.lod ? 10 : 18), s * 62 + 90, 0, -68);
    const q: P3 = [s * 0.13, h - 0.2, 0.07]; m.mat('chrome', '#a98f4e').at(q, () => m.lathe([[0.034, 0], [0.036, 0.008], [0.036, 0.035], [0.03, 0.04], [0, 0.042]], m.lod ? 10 : 18), s * 62 + 90, 0, -68);
    if (!m.lod) m.mat('steel', '#7b7e80').tube([[s * 0.16, h - 0.17, 0.085], [s * 0.15, h - 0.3, 0.075], [s * 0.07, h - 0.3, 0.05], [s * 0.05, h - 0.22, 0.02]], 0.004, { bend: 0.05, n: 5 });
    m.mat('paint', '#7c1a17').at([s * 0.082, h - 0.135, 0.044], () => { m.lathe([[0.01, 0], [0.01, 0.06], [0.006, 0.075]], 8); const ring: P3[] = []; for (let i = 0; i < 12; i++) ring.push([Math.cos((i / 12) * TAU) * 0.042, 0.065, Math.sin((i / 12) * TAU) * 0.042]); m.tube(ring, 0.006, { closed: true, n: 6, touch: 0.8 }); for (let i = 0; i < 2; i++) m.at([0, 0.065, 0], () => m.box(0, 0, 0, 0.082, 0.006, 0.01, { r: 0.001 }), i * 90); }, 0, 0, -s * 22);
  }
}

// ------------------------------------------------------------------------------------------------ meters, windows, shutters
/** Steel cabinet with `n` electricity meters behind panes, sloping hood, hasp and lock, pipes to the ground. Origin at its lower edge. */
function meterBox(m: Model, w = 1, h = 1, d = 0.28, n = 2, drop = 1.2): void {
  m.hung = true; const C = '#9d978a', lw = (w - 0.03) / n, gy = h * 0.6; m.mat('paint', C, { tint: true });
  m.box(0, h / 2, d / 2 - 0.006, w, h, d - 0.012, { r: 0.006, grain: 'y', touch: (_x, y) => 0.45 + y * 0.3 }); m.at([0, h + 0.022, d / 2 + 0.02], () => m.box(0, 0, 0, w + 0.06, 0.012, d + 0.1, { r: 0.004 }), 0, 8);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.015 + (i + 0.5) * lw, pw = lw * 0.56, ph = h * 0.36; m.mat('paint', C, { tint: true }).box(x, h / 2, d + 0.002, lw - 0.008, h - 0.035, 0.016, { r: 0.004, grain: 'y', touch: (q, y) => 0.5 + Math.min(0, y * 0.25) + Math.abs(q) * 0.1 });
    m.mat('glass', '#14181a').box(x, gy, d + 0.0105, pw, ph, 0.002, { r: 0 }); m.mat('plastic', '#d4d1c6').box(x, gy - 0.01, d + 0.0125, pw * 0.56, ph * 0.72, 0.003, { r: 0.001 }); m.mat('plastic', '#20282a').box(x, gy + ph * 0.13, d + 0.0146, pw * 0.4, ph * 0.13, 0.001, { r: 0 });
    if (!m.lod) { m.mat('gloss', '#b3262a').box(x + pw * 0.16, gy - ph * 0.02, d + 0.0146, 0.007, 0.007, 0.001, { r: 0 }); m.mat('plastic', '#8d8a80').box(x, gy - ph * 0.27, d + 0.0146, pw * 0.44, ph * 0.1, 0.002, { r: 0 }); }
    m.mat('paint', C, { tint: true }); frame(m, x, gy, d + 0.014, pw + 0.05, ph + 0.05, 0.026, 0.008, 0.002);
    const hx = x + (i % 2 ? -1 : 1) * (lw / 2 - 0.045); m.mat('steel', '#7c8082').box(hx, h * 0.3, d + 0.018, 0.03, 0.07, 0.014, { r: 0.004, touch: 0.9 }); if (!m.lod) { m.mat('steel', '#5b5f63'); for (const y of [0.15, 0.8]) m.at([x + (i % 2 ? 1 : -1) * (lw / 2 - 0.006), h * y, d + 0.008], () => m.lathe([[0.007, 0], [0.007, 0.08]], 8)); }
  }
  if (!m.lod) { m.mat('chrome', '#a88c3e').box(0.02, h * 0.3 - 0.05, d + 0.03, 0.036, 0.034, 0.014, { r: 0.004 }); m.mat('chrome', '#b9bdc0').tube([[0.009, h * 0.3 - 0.035, d + 0.03], [0.009, h * 0.3 - 0.005, d + 0.03], [0.031, h * 0.3 - 0.005, d + 0.03], [0.031, h * 0.3 - 0.035, d + 0.03]], 0.0032, { bend: 0.009, n: 6 }); }
  m.mat('plastic', '#8b897f'); for (const s of [-0.3, -0.22, 0.31]) { m.tube([[s * w, 0.01, d * 0.35], [s * w, -drop, d * 0.35]], 0.014, { n: 8, cap: false }); m.at([s * w, -0.012, d * 0.35], () => m.lathe([[0.02, 0], [0.02, 0.014]], 10)); }
}
/** Sliding window in an aluminium frame, sill below, bars before it if `bars`. Centre of the opening at the origin. */
function guardWindow(m: Model, w = 1.15, h = 0.75, bars = 0): void {
  m.hung = true; const C = '#c4c7c7'; m.mat('glass', '#1d262b').box(0, 0, 0.012, w - 0.04, h - 0.04, 0.004, { r: 0 });
  m.mat('paint', C); frame(m, 0, 0, 0.024, w, h, 0.042, 0.048, 0.003); for (const [s, z] of [[-1, 0.026], [1, 0.036]]) frame(m, s * (w / 4 - 0.012), 0, z, w / 2 - 0.02, h - 0.08, 0.032, 0.016, 0.0025);
  m.mat('plastic', BLACK).box(0.012, -0.01, 0.046, 0.014, 0.07, 0.006, { r: 0.002, touch: 0.9 });
  m.mat('stone', '#a9a59b').box(0, -h / 2 - 0.022, 0.055, w + 0.12, 0.036, 0.13, { r: 0.006, grain: 'x' });
  if (bars) { m.mat('paint', '#3a3e40'); for (let i = 0; i < bars; i++) { const x = -w / 2 + ((i + 0.5) / bars) * w; m.tube([[x, -h / 2 + 0.005, 0.085], [x, h / 2 - 0.005, 0.085]], 0.0065, { n: 7, cap: false }); } for (const y of [-0.46, 0, 0.46]) m.box(0, y * h, 0.085, w + 0.02, 0.022, 0.006, { r: 0.0015, grain: 'x' }); for (const s of [-1, 1]) for (const y of [-0.46, 0.46]) m.box(s * (w / 2 + 0.004), y * h, 0.043, 0.02, 0.022, 0.086, { r: 0.0015 }); }
}
/** Rolled-down shutter: curved slats between guides, angle at the foot with two hasps, lift handles, box above. Floor level at the origin. */
function shutter(m: Model, w = 2.6, h = 2.5, hood = 0.3): void {
  const C = '#8d9397', n = Math.round((h - 0.1) / 0.08), cw = w - 0.1, L: P3[] = [];
  m.mat('paint', C, { tint: true }); const rows = m.lod ? n * 2 : n * 4; L.length = 0;
  m.sheet((u, v) => { const q = v * n, f = q - Math.floor(Math.min(q, n - 1e-6)); return [(u - 0.5) * cw, 0.1 + v * (h - 0.1), 0.006 + 0.013 * Math.sin(Math.PI * Math.min(1, f * 1.12))]; }, m.lod ? 4 : 2, m.lod ? rows / 0.45 : rows, 0.003, { su: cw, sv: h, touch: (_u, v) => (v < 0.12 ? 0.25 : v > 0.3 && v < 0.5 ? 0.62 : 0.5) });
  m.mat('paint', C, { tint: true }).box(0, 0.055, 0.012, cw - 0.01, 0.1, 0.022, { r: 0.004, grain: 'x', touch: 0.15 }); m.box(0, 0.012, 0.03, cw - 0.01, 0.01, 0.05, { r: 0.002, grain: 'x', touch: 0.15 });
  for (const s of [-1, 1]) { m.box(s * (w / 2 - 0.03), h / 2, 0.018, 0.06, h, 0.062, { r: 0.004, grain: 'y', touch: (_x, y) => 0.4 + 0.1 * y }); m.mat('paint', '#3b3f42').box(s * (w / 2 - 0.066), h / 2, 0.02, 0.014, h - 0.01, 0.03, { r: 0 }); m.mat('paint', C, { tint: true }); }
  if (hood) { m.box(0, h + hood / 2 - 0.01, 0.05, w + 0.04, hood, 0.24, { r: 0.012, grain: 'x' }); for (const s of [-1, 1]) m.mat('steel', '#6c7073').box(s * (w / 2 + 0.018), h + hood / 2 - 0.01, 0.05, 0.008, hood - 0.05, 0.19, { r: 0.002 }); }
  for (const s of [-0.3, 0.3]) { m.mat('steel', '#7c8083').box(s * w, 0.06, 0.028, 0.05, 0.05, 0.01, { r: 0.002 }); if (!m.lod) { m.mat('chrome', '#a88c3e').box(s * w, 0.032, 0.043, 0.05, 0.045, 0.02, { r: 0.006, touch: 0.8 }); m.mat('chrome', '#b9bdc0').tube([[s * w - 0.014, 0.052, 0.043], [s * w - 0.014, 0.082, 0.043], [s * w + 0.014, 0.082, 0.043], [s * w + 0.014, 0.052, 0.043]], 0.004, { bend: 0.011, n: 6 }); } }
  m.mat('paint', '#54585b'); for (const s of [-0.14, 0.14]) m.tube([[s * w - 0.06, 0.42, 0.018], [s * w - 0.06, 0.42, 0.05], [s * w + 0.06, 0.42, 0.05], [s * w + 0.06, 0.42, 0.018]], 0.006, { bend: 0.012, n: 6, touch: 0.85 });
}

// ------------------------------------------------------------------------------------------------ coolers, vents, bins
/** Large outdoor cooler: two fans one above the other, finned coil at the side, on rubber blocks. */
function coolerTower(m: Model, w = 1.0, h = 1.3, d = 0.42): void {
  const C = '#d3d1c8', y0 = 0.08, zf = d / 2, cx = -0.12, R = Math.min(0.285, h * 0.225); m.mat('paint', C);
  m.box(0, y0 + h / 2, 0, w, h, d - 0.01, { r: 0.016, grain: 'y', touch: (_x, y) => 0.45 + y * 0.12 }); m.box(0, y0 + h - 0.008, 0, w + 0.02, 0.026, d + 0.016, { r: 0.01, grain: 'x' });
  m.box(w / 2 - 0.115, y0 + h / 2 - 0.01, zf - 0.003, 0.2, h - 0.06, 0.006, { r: 0.002, grain: 'y' }); m.box(cx, y0 + h / 2, zf - 0.003, w - 0.27, 0.012, 0.005, { r: 0 });
  for (const [f, t] of [[0.27, 17], [0.73, 71]]) { const y = y0 + h * f; m.mat('paint', '#bdbbb2'); knob(m, cx, y, zf - 0.004, [[R + 0.03, 0], [R + 0.026, 0.008], [R + 0.006, 0.009], [R, 0.002]], m.lod ? 16 : 30); fan(m, cx, y, zf - 0.004, R, t); }
  m.mat('plastic', '#2b2e31').box(-w / 2 - 0.0015, y0 + h / 2, -0.03, 0.004, h - 0.12, d - 0.14, { r: 0 }); if (!m.lod) { m.mat('steel', '#8e9294'); for (let i = 0; i < 13; i++) m.box(-w / 2 - 0.004, y0 + 0.1 + (i / 12) * (h - 0.2), -0.03, 0.005, 0.005, d - 0.13, { r: 0 }); }
  m.mat('paint', '#a5a39a'); for (let i = 0; i < (m.lod ? 0 : 5); i++) m.box(w / 2 - 0.115, y0 + 0.13 + i * 0.035, zf + 0.0015, 0.14, 0.012, 0.005, { r: 0.001 }); m.mat('plastic', '#3b3e42').box(w / 2 - 0.115, y0 + h * 0.5, zf + 0.004, 0.09, 0.022, 0.014, { r: 0.005, touch: 0.8 });
  for (const s of [-0.34, 0.34]) { m.mat('rubber', '#1f2022').box(s * w, 0.03, 0, 0.1, 0.06, d + 0.05, { r: 0.008 }); m.mat('steel', '#8b8f92').box(s * w, 0.07, 0, 0.06, 0.024, d + 0.03, { r: 0.003 }); }
  m.mat('rubber', '#26272a').tube([[w / 2 - 0.02, y0 + 0.2, 0.04], [w / 2 + 0.07, y0 + 0.19, 0.03], [w / 2 + 0.1, y0 + 0.04, -0.05], [w / 2 + 0.06, 0.03, -d / 2 - 0.16]], 0.021, { bend: 0.08, n: 8 }); m.mat('plastic', '#c9c7bd').tube([[w / 2 - 0.02, y0 + 0.27, 0.0], [w / 2 + 0.05, y0 + 0.26, -0.02], [w / 2 + 0.075, y0 + 0.06, -0.09], [w / 2 + 0.03, 0.02, -d / 2 - 0.16]], 0.0085, { bend: 0.06, n: 6 });
}
/** Low masonry box over an air shaft: painted plaster, coping, louvred opening at the front. */
function ventBox(m: Model, w = 1.4, d = 0.8, h = 0.5): void {
  const W = '#e9e7df', gw = w - 0.3, gh = h * 0.52, gy = h * 0.46, t = 0.05; m.mat('paint', W);
  for (const [x, y, sx, sy] of [[0, (gy - gh / 2) / 2, w, gy - gh / 2], [0, (h - 0.05 + gy + gh / 2) / 2, w, h - 0.05 - gy - gh / 2], [-(gw + w) / 4, gy, (w - gw) / 2, gh], [(gw + w) / 4, gy, (w - gw) / 2, gh]]) m.box(x, y, d / 2 - t / 2, sx, sy, t, { r: 0.003, touch: (_a, b) => 0.4 + b * 0.5 });
  m.box(0, (h - 0.05) / 2, -t / 2, w, h - 0.05, d - t, { r: 0.006, touch: (_x, y) => 0.35 + Math.max(0, y) * 0.5 }); m.mat('paint', '#d9d6cc').box(0, h - 0.025, 0, w + 0.06, 0.05, d + 0.06, { r: 0.009, grain: 'x' });
  louvres(m, 0, gy, d / 2 - 0.006, gw, gh, 0.045, 'paint', '#7b7f82'); m.mat('paint', '#7b7f82'); frame(m, 0, gy, d / 2, gw + 0.03, gh + 0.03, 0.022, 0.012, 0.002);
}
/** Two-wheeled refuse bin with its lid, front to +z. */
function wheelieBin(m: Model, w = 0.56, h = 1.0): void {
  const G = '#2c5a42', d = w * 1.02, ring = (y: number, k: number): P2[] => rrect(w * k, d * k, 0.05, 3).map(([a, b]) => [a, b + (1 - k) * 0.06] as P2), K: [number, number][] = [[0.05, 0.78], [0.09, 0.8], [h * 0.8, 0.965], [h * 0.9, 0.99]];
  m.mat('plastic', G, { tint: true }); const P = K.map(([y, k]) => ({ y, r: ring(y, k) })), N = P[0].r.length;
  m.sheet((u, v) => { const a = (((-u * N) % N) + N) % N, i = Math.floor(a) % N, f = a - Math.floor(a), q = v * 3, j = Math.min(2, Math.floor(q)), g = q - j, at = (r: P2[]): P2 => [lerp(r[i][0], r[(i + 1) % N][0], f), lerp(r[i][1], r[(i + 1) % N][1], f)], A = at(P[j].r), B = at(P[j + 1].r); return [lerp(A[0], B[0], g), lerp(P[j].y, P[j + 1].y, g), lerp(A[1], B[1], g)]; }, m.lod ? 36 : 32, m.lod ? 7 : 9, 0.005, { su: 2, sv: 1, touch: (_u, v) => 0.25 + v * 0.35 });
  m.plate(ring(0.05, 0.78), 0.046, 0.056, { r: 0 }); frame2(m, w, d, h * 0.9);
  m.mat('plastic', G, { tint: true }).at([0, h * 0.93, -d / 2 + 0.01], () => { m.sheet((u, v) => { const x = (u - 0.5) * (w + 0.03), z = lerp(0.0, d + 0.035, v); return [-x, 0.034 * Math.sin(Math.PI * Math.min(1, v * 0.82 + 0.14)) ** 0.7 * (1 - 0.6 * (2 * u - 1) ** 6) + 0.006 - 0.022 * Math.max(0, v * 6 - 5) ** 2, z]; }, 10, 12, 0.006, { su: 0.6, sv: 0.6, touch: (_u, v) => (v > 0.85 ? 0.85 : 0.45) }); }, 0, 2);
  m.tube([[-w * 0.36, h * 0.945, -d / 2 - 0.02], [-w * 0.36, h * 0.945, -d / 2 - 0.075], [w * 0.36, h * 0.945, -d / 2 - 0.075], [w * 0.36, h * 0.945, -d / 2 - 0.02]], 0.014, { bend: 0.03, n: 8, touch: 0.95 });
  for (const s of [-1, 1]) { m.mat('rubber', '#17181a').at([s * (w * 0.43), 0.1, -d * 0.36], () => m.lathe([[0.1, -0.02], [0.1, 0.02], [0.088, 0.026], [0.06, 0.02], [0, 0.02], [0, -0.02], [0.06, -0.02], [0.088, -0.026], [0.1, -0.02]], m.lod ? 12 : 22), 0, 0, 90); m.mat('plastic', '#b9bab6').at([s * (w * 0.43), 0.1, -d * 0.36], () => m.lathe([[0.03, 0.02], [0.028, 0.026], [0, 0.027]], 10), 0, 0, -s * 90); }
  m.mat('plastic', '#e9e7dd').box(0, h * 0.55, d / 2 - 0.018, w * 0.34, h * 0.13, 0.002, { r: 0 });
}
/** Collar of that bin. */
function frame2(m: Model, w: number, d: number, y: number): void { for (const s of [-1, 1]) { m.box(0, y, s * (d / 2 - 0.012), w, 0.045, 0.026, { r: 0.006, grain: 'x' }); m.box(s * (w / 2 - 0.012), y, 0, 0.026, 0.044, d - 0.04, { r: 0.006, grain: 'z' }); } }

// ------------------------------------------------------------------------------------------------ boards, screens, lifts
/** Steel frame for a pin board of w × h on castors, its lower edge at y0. The pictures go on at z = ±0.022. */
function castorStand(m: Model, w = 2.4, h = 1.26, y0 = 0.78): void {
  const W = '#ebeae4', a = w / 2; m.mat('cloth', '#6b7f70').box(0, y0 + h / 2, 0, w - 0.05, h - 0.03, 0.028, { r: 0 }); m.mat('paint', W);
  for (const s of [-1, 1]) m.box(0, y0 + h / 2 + s * (h / 2 - 0.012), 0, w - 0.04, 0.028, 0.04, { r: 0.004, grain: 'x' });
  for (const s of [-1, 1]) {
    m.mat('paint', W).box(s * a, (y0 + h + 0.14) / 2, 0, 0.042, y0 + h - 0.06, 0.05, { r: 0.006, grain: 'y', touch: (_x, y) => 0.5 + 0.2 * Math.sin(y * 2.4) }); m.box(s * a, 0.105, 0, 0.045, 0.045, 0.58, { r: 0.006, grain: 'z', touch: 0.15 });
    m.mat('plastic', BLACK).box(s * a, y0 + h + 0.045, 0, 0.044, 0.012, 0.052, { r: 0.004 });
    if (!m.lod) { m.mat('paint', W); for (const t of [-1, 1]) m.bar([s * a, 0.12, t * 0.2], [s * a, 0.3, t * 0.02], 0.02, 0.026, { r: 0.003 }); }
    for (const t of [-1, 1]) { m.mat('steel', '#8f9396').box(s * a, 0.074, t * 0.262, 0.03, 0.02, 0.034, { r: 0.002 }); if (!m.lod) for (const e of [-1, 1]) m.box(s * a + e * 0.016, 0.046, t * 0.262 + 0.008, 0.003, 0.05, 0.03, { r: 0 }); m.mat('rubber', '#1c1d1f').at([s * a, 0.031, t * 0.262 + 0.012], () => m.lathe([[0, -0.011], [0.026, -0.011], [0.031, -0.007], [0.031, 0.007], [0.026, 0.011], [0, 0.011]], m.lod ? 8 : 16), 0, 0, 90); }
  }
  m.mat('paint', W).box(0, 0.32, 0, w - 0.04, 0.035, 0.03, { r: 0.004, grain: 'x' });
}
/** Television on its bracket; the picture goes on at z = 0.1, w × h. Lower edge at the origin. */
function wallScreen(m: Model, w = 1.6, h = 0.91): void {
  m.hung = true; const C = '#17181a'; m.mat('plastic', C).box(0, h / 2, 0.083, w + 0.01, h + 0.01, 0.022, { r: 0.006 }); m.box(0, h * 0.42, 0.062, w * 0.72, h * 0.62, 0.03, { r: 0.012 });
  m.mat('gloss', '#101214'); frame(m, 0, h / 2, 0.098, w + 0.016, h + 0.016, 0.019, 0.016, 0.003); m.mat('plastic', '#3c3f42').box(0, 0.001, 0.103, 0.06, 0.006, 0.008, { r: 0.002 }); m.mat('plastic', C).box(0, h / 2, 0.0945, w - 0.02, h - 0.02, 0.001, { r: 0 });
  m.mat('paint', '#3a3d40').box(0, h / 2, 0.006, 0.34, 0.22, 0.01, { r: 0.002 }); for (const s of [-1, 1]) m.box(s * 0.12, h / 2, 0.035, 0.03, h * 0.5, 0.05, { r: 0.002, grain: 'y' });
  if (!m.lod) m.mat('rubber', '#141516').tube([[0.2, h * 0.3, 0.05], [0.24, -0.02, 0.02], [0.24, -0.12, 0.012]], 0.005, { bend: 0.06, n: 5 });
}
/** Lift front w × h between its jambs: two leaves, sill, call plate on the side `s`, dark case for the display above. Floor at the origin. */
function liftFront(m: Model, w = 1.8, h = 2.3, s = 1, disp = 1): void {
  const J = 0.085, S = '#b4b8ba'; m.mat('plastic', '#141618').box(0, h / 2, 0.002, w, h, 0.004, { r: 0 });
  m.mat('steel', '#8b9094'); for (const e of [-1, 1]) m.box(e * (w / 2 + J / 2 - 0.004), (h + J) / 2, 0.028, J, h + J, 0.056, { r: 0.004, grain: 'y', touch: (_x, y) => 0.5 + 0.3 * Math.exp(-((y + 0.1) ** 2) * 8) }); m.box(0, h + J / 2 - 0.004, 0.027, w - 0.008, J, 0.054, { r: 0.004, grain: 'x' });
  for (const e of [-1, 1]) { const lw = w / 2 - 0.004; m.mat('steel', S).box(e * (w / 4), h / 2 + 0.004, 0.018, lw - 0.002, h - 0.014, 0.026, { r: 0.0035, grain: 'y', touch: (x, y) => 0.5 + 0.35 * Math.exp(-((y + 0.05) ** 2) * 5) * Math.exp(-((x + e * lw * 0.42) ** 2) * 40) + (y < -h * 0.42 ? -0.35 : 0) }); m.mat('rubber', '#1b1c1e').box(e * 0.0035, h / 2, 0.02, 0.005, h - 0.02, 0.024, { r: 0 }); }
  m.mat('steel', '#9a9ea0').box(0, 0.004, 0.055, w + 0.02, 0.008, 0.11, { r: 0.002, grain: 'x', touch: 0.85 }); if (!m.lod) { m.mat('plastic', '#303335'); for (const z of [0.03, 0.055, 0.08]) m.box(0, 0.0083, z, w, 0.001, 0.006, { r: 0 }); }
  const x = s * (w / 2 + 0.25), y = 1.125; m.mat('steel', S).at([x, y, 0], () => m.plate(rrect(0.1, 0.25, 0.008, 3), 0, 0.014, { r: 0.003 }), 0, 90); for (const [b, on] of [[0.045, 1], [-0.035, 0]]) { m.mat('chrome', '#c9cdd0'); knob(m, x, y + b, 0.014, [[0.021, 0], [0.02, 0.003], [0.0165, 0.0035]], 18); m.mat('gloss', on ? '#d98a2b' : '#d7d9d6', { touch: 0.9 }); knob(m, x, y + b, 0.014, [[0.016, 0.001], [0.0155, 0.005], [0, 0.0058]], 16); } m.mat('plastic', '#232628').box(x, y + 0.093, 0.0145, 0.05, 0.02, 0.001, { r: 0 });
  if (disp) { m.mat('plastic', '#15171a').box(0, h + 0.265, 0.026, 0.5, 0.245, 0.046, { r: 0.006 }); m.mat('steel', '#8b9094'); frame(m, 0, h + 0.265, 0.028, 0.53, 0.275, 0.016, 0.052, 0.003); }
}

// ------------------------------------------------------------------------------------------------ laboratory
/** Front of a cupboard w × h at z: one leaf, or `n` drawers. */
function front(m: Model, x: number, y: number, z: number, w: number, h: number, n: number, face: 1 | -1, hex = '#dfe3e2'): void {
  for (let i = 0; i < Math.max(1, n); i++) { const k = h / Math.max(1, n), cy = y + (i + 0.5) * k; m.mat('lam', hex).box(x, cy, z, w - 0.006, k - 0.006, 0.018, { r: 0.002, touch: (_x, b) => 0.5 + b * 0.25 }); m.mat('steel', '#8f9498'); const hy = n ? cy + k * 0.22 : y + h - 0.11, hx = n ? x : x + w * 0.34, v = !n; m.tube(v ? [[hx, hy - 0.05, z + face * 0.008], [hx, hy - 0.05, z + face * 0.034], [hx, hy + 0.05, z + face * 0.034], [hx, hy + 0.05, z + face * 0.008]] : [[hx - 0.055, hy, z + face * 0.008], [hx - 0.055, hy, z + face * 0.034], [hx + 0.055, hy, z + face * 0.034], [hx + 0.055, hy, z + face * 0.008]], 0.005, { bend: 0.01, n: 6, touch: 0.9 }); }
}
/** Basin let into a worktop whose top is y: bowl of w × d under the opening, centre (x, z). */
function bowl(m: Model, x: number, y: number, z: number, w: number, d: number, D: number, hex = INOX): void {
  m.at([x, 0, z], () => { m.mat('steel', hex).sheet((u, v) => { const a = -u * TAU, c = Math.cos(a), s = Math.sin(a), p = (q: number): number => Math.sign(q) * Math.abs(q) ** 0.3, f = v > 0.72 ? 1 - (v - 0.72) / 0.28 : 1, k = 1 - 0.12 * Math.min(1, v / 0.72); return [(w / 2) * k * p(c) * f, y - 0.004 - Math.min(1, v / 0.72) * D - 0.01 * (1 - f), (d / 2) * k * p(s) * f]; }, 28, 9, 0.003, { su: 1, sv: 0.4, touch: () => 0.6 }); m.mat('rubber', '#1a1a1a').at([0, y - D - 0.016, 0], () => m.lathe([[0.026, 0], [0.026, 0.002], [0, 0.0015]], 12)); });
}
/** Swan-neck tap of a laboratory with two turret valves. */
function labTap(m: Model, x: number, y: number, z: number, dir = -1): void {
  m.mat('paint', '#d9dcdb').at([x, y, z], () => { m.lathe([[0.026, 0], [0.026, 0.006], [0.014, 0.012], [0.012, 0.05]], 12); m.tube([[0, 0.04, 0], [0, 0.3, 0], [0, 0.33, dir * 0.06], [0, 0.31, dir * 0.15], [0, 0.22, dir * 0.16]], 0.009, { bend: 0.05, n: 9 }); m.tube([[-0.05, 0.06, 0], [0.05, 0.06, 0]], 0.009, { n: 8 }); });
  for (const s of [-1, 1]) m.mat('plastic', s > 0 ? '#2f6f4a' : '#2a5a9c').at([x + s * 0.06, y + 0.06, z], () => m.lathe([[0.008, 0], [0.018, 0.006], [0.018, 0.02], [0.012, 0.024], [0, 0.024]], 10), 0, 0, -s * 90);
}
/** Island bench of a laboratory along x: black worktop, cupboards with knee spaces between, reagent shelves, sink at +x, gas and sockets. */
function labIsland(m: Model, L = 5.4, D = 1.2, h = 0.89): void {
  const top = '#2c2f33', body = '#dfe3e2', t = 0.045, y1 = h - t, step = (L - 1.4) / 3, seats = [0, 1, 2, 3].map((i) => -L / 2 + 0.7 + i * step), knee = 0.36, cuts = [-L / 2 + 0.05, ...seats.flatMap((s) => [s - knee, s + knee]), L / 2 - 0.05];
  m.mat('lam', body).box(0, (y1 + 0.1) / 2, 0, L - 0.12, y1 - 0.1, 0.02, { r: 0.002, touch: 0.3 });
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i], b = cuts[i + 1], w = b - a, x = (a + b) / 2, d = D - 0.16; if (w < 0.08) continue; m.mat('plastic', '#26282b').box(x, 0.045, 0, w - 0.03, 0.09, d - 0.1, { r: 0.002, touch: 0.1 }); m.mat('lam', body);
    for (const s of [-1, 1]) m.box(x + s * (w / 2 - 0.009), (y1 + 0.09) / 2, 0, 0.018, y1 - 0.09, d, { r: 0.002, grain: 'y', touch: (_x, y) => 0.4 + y * 0.4 }); m.box(x, 0.1, 0, w - 0.03, 0.018, d - 0.02, { r: 0 });
    for (const f of [1, -1] as const) front(m, x, 0.11, f * (d / 2 + 0.006), w, y1 - 0.125, i === 4 ? 3 : 0, f);
  }
  m.mat('lam', body); for (const f of [-1, 1]) m.box(0, y1 - 0.045, f * (D / 2 - 0.1), L - 0.12, 0.075, 0.018, { r: 0.002, grain: 'x' });
  const sx = L / 2 - 0.28, sw = 0.4, sd = 0.5, r = { r: 0.006, grain: 'x' as const, touch: 0.62 }; m.mat('stone', top); m.box(-(sw / 2 + 0.08) / 2, h - t / 2, 0, L - sw - 0.08, t, D, r); m.box(L / 2 - 0.04, h - t / 2, 0, 0.08, t, D, r); for (const f of [-1, 1]) m.box(sx, h - t / 2, f * (D + sd) / 4, sw, t, (D - sd) / 2, r);
  bowl(m, sx, h - 0.004, 0, sw + 0.004, sd + 0.004, 0.2, '#9aa0a3'); labTap(m, sx, h, 0.315); m.mat('plastic', PVC).tube([[sx, h - 0.22, 0], [sx, 0.36, 0], [sx, 0.3, 0.05], [sx, 0.1, 0.05]], 0.02, { bend: 0.04, n: 7 });
  // shelves on uprights, a lip along their edges
  for (const y of [1.2, 1.5]) { m.mat('lam', '#e6dfcd').box(0, y + 0.014, 0, L - 1, 0.026, 0.26, { r: 0.003, grain: 'x' }); m.mat('steel', INOX); for (const s of [-1, 1]) { m.tube([[-L / 2 + 0.52, y + 0.075, s * 0.118], [L / 2 - 0.52, y + 0.075, s * 0.118]], 0.0045, { n: 6 }); for (let i = 0; i <= 4; i++) if (!m.lod) m.at([-L / 2 + 0.52 + (i / 4) * (L - 1.04), y + 0.026, s * 0.118], () => m.lathe([[0.004, 0], [0.004, 0.05]], 6)); } }
  m.mat('paint', '#8a8f93'); for (const x of [-L / 2 + 0.53, 0, L / 2 - 0.53]) { for (const s of [-1, 1]) m.box(x, (h + 1.53) / 2, s * 0.07, 0.03, 1.53 - h, 0.03, { r: 0.003, grain: 'y' }); m.at([x, h, 0], () => m.plate(rrect(0.07, 0.24, 0.01, 2), 0, 0.006, { r: 0.002 })); }
  for (const s of [-1, 1]) { m.mat('plastic', '#eceae4').box(0, 1.085, s * 0.062, L - 1.1, 0.075, 0.05, { r: 0.006, grain: 'x' }); if (!m.lod) for (const x of seats) for (const e of [-0.06, 0.06]) { m.mat('lam', '#f7f6f2').box(x + e, 1.085, s * 0.0885, 0.085, 0.06, 0.005, { r: 0.002 }); m.mat('plastic', '#2a2c2e'); for (const [a, b] of [[0, 0.012], [-0.011, -0.01], [0.011, -0.01]]) m.box(x + e - 0.012 + a, 1.085 + b, s * 0.0913, 0.006, 0.006, 0.001, { r: 0 }); m.mat('plastic', '#dddad2').box(x + e + 0.026, 1.085, s * 0.092, 0.012, 0.022, 0.006, { r: 0.002 }); } }
  for (const s of [-1, 1]) for (const x of [seats[0] + step / 2, seats[1] + step / 2]) { const z = s * 0.24; m.mat('steel', '#a3a7aa').at([x, h, z], () => m.lathe([[0.024, 0], [0.024, 0.005], [0.013, 0.01], [0.013, 0.07], [0.017, 0.075], [0.017, 0.095], [0, 0.1]], 12)); for (const e of [-1, 1]) { m.mat('steel', '#a3a7aa').at([x, h + 0.06, z], () => m.lathe([[0.008, 0], [0.008, 0.03], [0.006, 0.034], [0.006, 0.075], [0.0075, 0.078]], 8), e * 40 + (s > 0 ? 180 : 0), 0, 82); } m.mat('plastic', '#d9ae1c').box(x, h + 0.108, z, 0.05, 0.012, 0.014, { r: 0.004, touch: 0.9 }); }
}
/** Bench along a wall (the wall at z = −d/2): cupboards and drawers by turns, worktop, upstand. */
function labBench(m: Model, L = 4.6, d = 0.66, h = 0.89): void {
  const y1 = h - 0.045, n = Math.max(2, Math.round(L / 0.62)), w = (L - 0.1) / n, body = '#dfe3e2'; m.mat('plastic', '#26282b').box(0, 0.045, -0.03, L - 0.14, 0.09, d - 0.14, { r: 0.002, touch: 0.1 }); m.mat('lam', body).box(0, (y1 + 0.09) / 2, -0.02, L - 0.1, y1 - 0.09, d - 0.08, { r: 0.002, touch: 0.45 });
  for (let i = 0; i < n; i++) front(m, -L / 2 + 0.05 + (i + 0.5) * w, 0.1, d / 2 - 0.05, w, y1 - 0.11, i % 3 === 1 ? 3 : 0, 1); m.mat('stone', '#2c2f33').box(0, h - 0.0225, 0, L, 0.045, d, { r: 0.006, grain: 'x', touch: 0.62 }); m.box(0, h + 0.05, -d / 2 + 0.009, L, 0.1, 0.018, { r: 0.004, grain: 'x' });
}
/** Cupboards on a wall, glazed sliding doors. Origin at the lower edge. */
function wallCab(m: Model, L = 4.1, h = 0.45, d = 0.3): void {
  m.hung = true; const n = Math.max(2, Math.round(L / 0.7)), w = L / n, B = '#dfe3e2'; m.mat('lam', B).box(0, h / 2, d / 2 - 0.02, L, h, d - 0.04, { r: 0.002, touch: 0.45 }); for (const y of [0.009, h - 0.009]) m.box(0, y, d / 2, L + 0.004, 0.018, d, { r: 0.002, grain: 'x' });
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w, z = d - 0.022 + (i % 2) * 0.012, g = i % 3 !== 2; m.mat(g ? 'glass' : 'lam', g ? '#26323a' : B).box(x, h / 2, z, w - 0.01, h - 0.05, 0.006, { r: 0.001 }); if (g) { m.mat('steel', '#a9adb0'); frame(m, x, h / 2, z + 0.002, w - 0.004, h - 0.045, 0.02, 0.012, 0.002); } m.mat('plastic', '#3a3d40').box(x + (i % 2 ? -1 : 1) * (w / 2 - 0.045), h / 2, z + 0.007, 0.014, 0.08, 0.008, { r: 0.003, touch: 0.9 }); }
}
/** Fume cupboard w wide: base with two doors, worktop, sash half up before a lit lining, switch strip, duct `up` m high. */
function fumeHood(m: Model, w = 1.8, d = 0.8, h = 2.3, up = 0.5): void {
  const C = '#cfd3d4', wt = 0.9, lin = '#d9dcd8', op = w - 0.24, yT = 1.78; m.mat('plastic', '#26282b').box(0, 0.045, -0.02, w - 0.06, 0.09, d - 0.12, { r: 0.002, touch: 0.1 }); m.mat('paint', C).box(0, 0.47, -0.02, w - 0.02, 0.76, d - 0.06, { r: 0.004, touch: 0.45 }); for (const s of [-1, 1]) front(m, (s * (w - 0.06)) / 4, 0.1, d / 2 - 0.042, (w - 0.06) / 2, 0.72, 0, 1, C);
  m.mat('stone', '#33373a').box(0, wt - 0.02, 0, w, 0.045, d, { r: 0.007, grain: 'x', touch: 0.6 }); m.mat('paint', C); for (const s of [-1, 1]) m.box(s * (w / 2 - 0.055), (wt + h) / 2, -0.01, 0.11, h - wt, d - 0.03, { r: 0.008, grain: 'y' }); m.box(0, (yT + h) / 2, 0.0, w - 0.215, h - yT, d - 0.05, { r: 0.004 }); m.box(0, h - 0.012, 0, w + 0.01, 0.025, d, { r: 0.006 }); m.mat('lam', lin).box(0, (wt + yT) / 2, -d / 2 + 0.03, op + 0.03, yT - wt, 0.02, { r: 0 });
  m.mat('lam', '#c3c7c4').box(0, (wt + yT) / 2 + 0.03, -d / 2 + 0.1, op, yT - wt - 0.2, 0.01, { r: 0.002 }); for (const s of [-1, 1]) m.mat('lam', lin).box(s * (op / 2 + 0.003), (wt + yT) / 2, -0.03, 0.006, yT - wt, d - 0.12, { r: 0 });
  m.mat('glass', '#3a464c').box(0, 1.53, d / 2 - 0.075, op - 0.02, 0.52, 0.006, { r: 0.001 }); m.mat('steel', '#a3a7aa').box(0, 1.265, d / 2 - 0.065, op, 0.03, 0.03, { r: 0.006, grain: 'x', touch: 0.9 }); for (const s of [-1, 1]) m.box(s * (op / 2 - 0.006), (wt + yT) / 2, d / 2 - 0.072, 0.022, yT - wt, 0.03, { r: 0.002, grain: 'y' });
  m.mat('plastic', '#2c2f32').box(0, h - 0.17, d / 2 - 0.022, 0.34, 0.14, 0.008, { r: 0.004 }); m.mat('gloss', '#1f5f46').box(-0.07, h - 0.15, d / 2 - 0.0175, 0.12, 0.05, 0.002, { r: 0 }); for (const [x, c] of [[0.05, '#2f7d46'], [0.1, '#b3262a'], [0.15, '#d7d9d6']] as [number, string][]) { m.mat('gloss', c); knob(m, x - 0.015, h - 0.17, d / 2 - 0.018, [[0.012, 0], [0.011, 0.005], [0, 0.006]], 12); }
  for (const [x, c] of [[-0.5, '#d9ae1c'], [-0.42, '#2a5a9c']] as [number, string][]) { m.mat('plastic', c); for (const s of [-1, 1]) knob(m, s * (Math.abs(x) * 0 + w / 2 - 0.055), 1.02 + (x + 0.5) * 1.3, d / 2 - 0.025, [[0.008, 0], [0.022, 0.008], [0.022, 0.024], [0.016, 0.028], [0, 0.028]], 12); }
  if (up) m.mat('steel', '#a7abac').at([0, h, -0.08], () => m.lathe([[0.17, 0], [0.17, 0.02], [0.125, 0.026], [0.125, up]], m.lod ? 12 : 22));
}

// ------------------------------------------------------------------------------------------------ wash rooms
/** Row of `n` cubicles w wide and d deep behind z = 0: laminate panels on steel feet, doors with locks and hinges, rail on top. `odd`: the door that was replaced. */
function wcRow(m: Model, n = 5, w = 1, d = 1.45, odd = 3): void {
  const C = '#cfdadd', H = 2.05, y0 = 0.14, L = n * w, p = 0.11; m.mat('lam', C); for (let i = 0; i <= n; i++) m.box(-L / 2 + i * w, (H + y0) / 2, -d / 2 - 0.012, 0.02, H - y0, d - 0.03, { r: 0.002, grain: 'y', touch: 0.4 });
  for (let i = 0; i <= n; i++) { const x = -L / 2 + i * w, a = i ? p : p / 2 + 0.01, b = i < n ? p : p / 2 + 0.01, wd = (a + b) / 2 + 0.02, cx = x + (i ? (i < n ? 0 : -wd / 2 + 0.012) : wd / 2 - 0.012); m.mat('lam', C).box(cx, (H + y0) / 2, 0, wd, H - y0, 0.022, { r: 0.002, grain: 'y', touch: 0.45 }); m.mat('steel', INOX).at([cx, 0, 0], () => m.lathe([[0.028, 0], [0.028, 0.006], [0.011, 0.01], [0.011, y0 + 0.01]], 10)); }
  for (let i = 0; i < n; i++) {
    const a = -L / 2 + i * w + 0.068, b = a + w - 0.136, x = (a + b) / 2; m.mat('lam', i === odd ? '#8b9298' : '#a9b4b8').box(x, (H - 0.04 + y0) / 2, 0.003 + (i % 2) * 0.003, b - a - 0.006, H - y0 - 0.05, 0.022, { r: 0.0025, grain: 'y', touch: (q, y) => 0.5 + 0.35 * Math.exp(-((q + (b - a) * 0.4) ** 2) * 60 - y * y * 6) - (y < -0.8 ? 0.3 : 0) });
    m.mat('steel', '#a5a9ac'); for (const y of [0.34, 1.78]) { m.at([b + 0.004, y - 0.035, 0.018], () => m.lathe([[0.007, 0], [0.007, 0.07]], 8)); if (!m.lod) m.box(b - 0.02, y, 0.016, 0.04, 0.05, 0.004, { r: 0.001 }); }
    m.mat('plastic', '#3c4043'); knob(m, a + 0.05, 1.0, 0.015, [[0.03, 0], [0.028, 0.006], [0.012, 0.008]], 16); m.mat('steel', INOX).box(a + 0.05, 1.0, 0.03, 0.05, 0.014, 0.014, { r: 0.004, touch: 0.95 }); m.mat('gloss', i === 1 ? '#b3262a' : '#2f7d46').box(a + 0.05, 1.021, 0.0222, 0.02, 0.007, 0.002, { r: 0 });
    if (!m.lod) { m.mat('rubber', '#202224').at([x, 0, 0], () => undefined); m.mat('lam', '#eceae2').box(x, 1.55, 0.0155, 0.11, 0.075, 0.001, { r: 0 }); }
  }
  m.mat('steel', '#a9adb0').box(0, H + 0.008, 0, L + 0.02, 0.034, 0.04, { r: 0.004, grain: 'x' });
}
/** Granite counter of L × 0.55 on the wall behind it (z = 0) with `n` white bowls, pillar taps, tiled front. */
function washRow(m: Model, L = 3.6, n = 4, d = 0.55, h = 0.86): void {
  m.mat('lam', '#cfdadd').box(0, 0.45, d / 2 - 0.045, L - 0.06, 0.7, d - 0.09, { r: 0.002, touch: 0.35 }); if (!m.lod) { m.mat('plastic', '#a5b0b3'); for (let i = 1; i < Math.round(L / 0.3); i++) m.box(-L / 2 + 0.03 + i * 0.3, 0.45, d - 0.0895, 0.003, 0.7, 0.002, { r: 0 }); for (const y of [0.33, 0.57]) m.box(0, y, d - 0.0895, L - 0.06, 0.003, 0.002, { r: 0 }); }
  m.mat('stone', '#4a4c4f').box(0, h - 0.03, d / 2, L, 0.06, d, { r: 0.008, grain: 'x', touch: 0.65 }); m.box(0, h + 0.05, 0.01, L, 0.1, 0.02, { r: 0.003, grain: 'x' });
  for (let i = 0; i < n; i++) { const x = -L / 2 + 0.45 + i * ((L - 0.9) / Math.max(1, n - 1)); m.mat('gloss', '#eeede8').at([x, h, 0.315], () => m.lathe([[0.1, 0], [0.13, 0.01], [0.182, 0.06], [0.196, 0.115], [0.194, 0.122], [0.187, 0.122], [0.172, 0.065], [0.11, 0.02], [0.03, 0.012], [0, 0.012]], m.lod ? 14 : 30)); m.mat('chrome', '#b9bdc0').at([x, h + 0.0125, 0.315], () => m.lathe([[0.022, 0], [0.02, 0.003], [0, 0.002]], 12)); m.mat('chrome', '#c3c7ca').at([x, h, 0.075], () => { m.lathe([[0.027, 0], [0.027, 0.006], [0.018, 0.012], [0.016, 0.16], [0.02, 0.165], [0.02, 0.19], [0.012, 0.198], [0, 0.198]], 14); m.tube([[0, 0.145, 0.008], [0, 0.155, 0.08], [0, 0.13, 0.135]], 0.0095, { bend: 0.03, n: 9 }); m.at([0, 0.2, 0], () => m.box(0, 0.004, 0.022, 0.014, 0.008, 0.07, { r: 0.003, touch: 0.95 }), i % 2 ? 24 : -12, -10); }); }
}
/** Mirror L × h with a bevelled edge on clips. Origin at the lower edge. */
function wallMirror(m: Model, L = 3.6, h = 0.8): void {
  m.hung = true; const n = Math.max(1, Math.round(L / 1.2)), w = L / n; for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w; m.mat('mirror', '#c3cdd0').box(x, h / 2, 0.009, w - 0.006, h, 0.01, { r: 0.004, touch: 0.5 }); m.mat('steel', INOX); for (const s of [-0.32, 0.32]) for (const y of [0.006, h - 0.006]) m.box(x + s * w, y, 0.013, 0.03, 0.028, 0.008, { r: 0.003 }); }
}

// ------------------------------------------------------------------------------------------------ garden and street
/** Black nursery pot, its rim a little out of round, earth inside. */
function bagPot(m: Model, r = 0.12, h = 0.2): void {
  m.mat('plastic', '#232527', { tint: true }).sheet((u, v) => { const a = -u * TAU, k = lerp(0.78, 1, v) * (v > 0.9 ? 1.04 : 1) * (1 + 0.025 * Math.sin(a * 2 + 1) * v); return [Math.cos(a) * r * k, v * h, Math.sin(a) * r * k]; }, 20, 7, 0.004, { su: 0.75, sv: 0.25 }); m.mat('soil', '#3d2c20').at([0, h * 0.86, 0], () => m.lathe([[r * 0.97, 0], [r * 0.5, 0.008], [0, 0.012]], 14));
}
/** Hose left lying on a path: 3 m along x, then turning 50° towards +z for another 3.5 m; a brass nozzle at the end. */
function gardenHose(m: Model): void {
  const p: P3[] = [], n = m.lod ? 44 : 112; for (let i = 0; i <= n; i++) { const s = (i / n) * 6.5, w = (i / n) * TAU * 3.2, k = Math.min(1, Math.max(0, (s - 2.6) / 0.9)), a = 0.87 * k * k * (3 - 2 * k), q = Math.max(0, s - 3), o = 0.42 * Math.cos(w) * (1 - 0.25 * (i / n)), e = 0.3 * Math.sin(w * 2.1) + Math.min(s, 3) + q * Math.cos(0.87); p.push([e - o * Math.sin(a), 0.017 + 0.016 * Math.max(0, Math.sin(w * 1.9 + 1)) ** 6, q * Math.sin(0.87) + o * Math.cos(a)]); }
  m.mat('rubber', '#5d7a55'); for (let i = 0; i < 4; i++) m.tube(p.slice((i * n) / 4, ((i + 1) * n) / 4 + 1), 0.014, { n: m.lod ? 4 : 8, cap: false }); const e = p[n], q = p[n - 2], a = (Math.atan2(-(e[2] - q[2]), e[0] - q[0]) * 180) / Math.PI; m.mat('chrome', '#a98f4e').at(e, () => m.at([0, 0, 0], () => m.lathe([[0.016, -0.02], [0.018, 0.01], [0.013, 0.03], [0.01, 0.09], [0.013, 0.1], [0.008, 0.1]], 12), 0, 0, -90), a);
}
/** Saloon car under a cloth cover that hangs in folds to the sills and is tied under it; nose to +z. */
function coveredCar(m: Model): void {
  const L = 4.3, W = 1.74, hem = 0.2, prof = [[-2.15, 0.86], [-1.95, 1.0], [-1.35, 1.06], [-0.95, 1.3], [-0.4, 1.46], [0.1, 1.46], [0.45, 1.36], [0.95, 1.02], [1.5, 0.93], [1.95, 0.8], [2.15, 0.66]], top = (z: number): number => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < z) i++; const f = (z - prof[i][0]) / (prof[i + 1][0] - prof[i][0]); return curve(prof, (i + Math.min(1, Math.max(0, f))) / (prof.length - 1))[1]; };
  const edge = (z: number): number => 0.9 - 0.1 * (z / 2.15) ** 2 - (z > 1.2 ? (z - 1.2) * 0.1 : 0); // height at which the sides turn down
  const rim = (t: number): P2 => { const c = Math.cos(t), s = Math.sin(t), e = 2 / 5.2; return [(W / 2) * Math.sign(c) * Math.abs(c) ** e, (L / 2) * Math.sign(s) * Math.abs(s) ** (2 / 4.4)]; };
  m.mat('cloth', '#8a949c', { tint: true });
  m.sheet((u, v) => {
    const t = u * TAU, [rx, rz] = rim(t), k = Math.min(1, v / 0.62), spine = Math.max(-1.55, Math.min(1.55, rz * 0.72));
    const x = rx * k, z = lerp(spine, rz, k), q = Math.abs(x) / (W / 2), roof = top(Math.max(-2.12, Math.min(2.12, z))), e = Math.min(roof, edge(z)), cab = Math.max(0, roof - e), side = 1 - Math.min(1, Math.max(0, (q - 0.5) / 0.46)) ** 1.7;
    let y = e + cab * side - 0.07 * q ** 4; if (k < 1) y += 0.006 * Math.sin(x * 9 + z * 5) * (1 - q) + (cab > 0.05 ? -0.018 * Math.max(0, Math.sin((z - x * 0.8) * 7)) * side * q * 2 : 0);
    if (v <= 0.62) return [x, y, z];
    const g = (v - 0.62) / 0.38, drop = lerp(y, hem + 0.05 * Math.sin(t * 2 + 0.6) + 0.025 * Math.sin(t * 7), g), fold = (0.008 + 0.036 * g) * (Math.sin(t * 23 + 2 * Math.sin(t * 3)) * 0.6 + Math.sin(t * 41 + 1.3) * 0.25), tuck = -0.1 * Math.max(0, g - 0.72) / 0.28, bulge = 0.035 * Math.sin(Math.PI * Math.min(1, g * 1.3)), nx = Math.cos(t) * 0.999, nz = Math.sin(t), kx = Math.abs(rx) > W / 2 - 0.16 ? 1 : 0.5, kz = Math.abs(rz) > L / 2 - 0.22 ? 1 : 0.15, o = fold + tuck + bulge;
    return [rx + Math.sign(nx) * o * kx * Math.min(1, Math.abs(nx) * 4), drop, rz + Math.sign(nz) * o * kz];
  }, 116, 30, 0.006, { su: 5, sv: 1.5, one: true, touch: (_u, v) => (v > 0.9 ? 0.12 : 0.5) });
  for (const z of [-1.3, 1.32]) for (const s of [-1, 1]) { m.mat('rubber', '#1a1b1c').at([s * 0.7, 0.3, z], () => m.lathe([[0.19, 0.085], [0.27, 0.09], [0.298, 0.065], [0.3, 0], [0.298, -0.065], [0.27, -0.09]], m.lod ? 12 : 24), 0, 0, -s * 90); m.mat('steel', '#85898c').at([s * 0.7, 0.3, z], () => m.lathe([[0.19, 0.085], [0.185, 0.07], [0.06, 0.05], [0.05, 0.075], [0, 0.08]], m.lod ? 10 : 18), 0, 0, -s * 90); }
  m.mat('plastic', '#121314').box(0, 0.33, 0, W - 0.22, 0.16, L - 0.4, { r: 0.02 }); // what one sees of the car from below
}

export const FIXTURES: Record<string, (m: Model, a: number[]) => void> = {
  unit_air: (m, a) => airUnit(m, a[0], a[1], a[2], a[3]), leads: (m, a) => leads(m, a[0]), cab_hose: (m, a) => hoseCab(m, a[0], a[1], a[2]), gong, standpipe: (m, a) => standpipe(m, a[0]), box_meter: (m, a) => meterBox(m, a[0], a[1], a[2], a[3], a[4]), window_slide: (m, a) => guardWindow(m, a[0], a[1], a[2]), shutter: (m, a) => shutter(m, a[0], a[1], a[2]),
  ac_tower: (m, a) => coolerTower(m, a[0], a[1], a[2]), vent_box: (m, a) => ventBox(m, a[0], a[1], a[2]), bin_wheels: (m, a) => wheelieBin(m, a[0], a[1]), stand_castor: (m, a) => castorStand(m, a[0], a[1], a[2]), screen_wall: (m, a) => wallScreen(m, a[0], a[1]), lift_front: (m, a) => liftFront(m, a[0], a[1], a[2], a[3]),
  lab_island: (m, a) => labIsland(m, a[0], a[1], a[2]), lab_bench: (m, a) => labBench(m, a[0], a[1], a[2]), cab_wall: (m, a) => wallCab(m, a[0], a[1], a[2]), fume_hood: (m, a) => fumeHood(m, a[0], a[1], a[2], a[3]), wc_row: (m, a) => wcRow(m, a[0], a[1], a[2], a[3]), wash_row: (m, a) => washRow(m, a[0], a[1], a[2], a[3]), mirror_wall: (m, a) => wallMirror(m, a[0], a[1]),
  pot_bag: (m, a) => bagPot(m, a[0], a[1]), hose_garden: gardenHose, car_cover: coveredCar,
};
