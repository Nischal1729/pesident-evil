import { head, skin } from './figures';
import { curve, lerp, rrect, type Model, type P2, type P3 } from './mesh';
import { glide } from './parts';

/**
 * What stands in the admission halls, before the small halls and round the Golden Jubilee Block's forecourt: the two bronze men on their bench (March 2026
 * walk 2:46–2:55; nobody in particular: no likeness), the stone reader of the north garden, the gold tree of the red wall, racks, desks, notice walls.
 */
const TAU = Math.PI * 2, rnd = (s: number, k: number): number => { const v = Math.sin(s * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const g = (x: number, w: number): number => Math.exp(-((x / w) ** 2));
/** Hair combed back: thick from the line over the brow to the nape, in strands. */
const hair = (b: number, y: number): number => { const line = 0.52 - 0.95 * ease((Math.abs(b) - 0.75) / 0.9); const t = ease((y - line) / 0.16); return t * (0.0125 + 0.0022 * Math.sin(b * 26 + y * 9)); };

/** As figures.ts `skin`, for limbs that bend: `ref` is the direction of the sections' width, which the limb never takes itself, so nothing twists at a knee. */
function limbSkin(m: Model, S: number[][], ref: P3, n: number, nv: number, f?: (u: number, v: number) => number): void {
  m.sheet((u, v) => {
    const c = curve(S, v), p = curve(S, Math.max(0, v - 0.02)), q = curve(S, Math.min(1, v + 0.02)), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, D = d.map((k) => k / l), k = ref[0] * D[0] + ref[1] * D[1] + ref[2] * D[2];
    const w = ref.map((e, i) => e - k * D[i]), L = Math.hypot(...w) || 1, W = w.map((e) => e / L), T = [W[1] * D[2] - W[2] * D[1], W[2] * D[0] - W[0] * D[2], W[0] * D[1] - W[1] * D[0]], a = u * TAU, r = f?.(u, v) ?? 0, x = -Math.cos(a) * (c[3] + r), z = Math.sin(a) * (c[4] + r);
    return [c[0] + W[0] * x + T[0] * z, c[1] + W[1] * x + T[1] * z, c[2] + W[2] * x + T[2] * z];
  }, n, nv, 0.003, { one: true });
}

/** A man of bronze on a bench whose top is y = 0, feet 0.52 below; looks to +z. `v` 0: one arm propped on the bench, a hand on his thigh; 1: both hands on his knees, bent forward a little. */
function founder(m: Model, v = 0): void {
  const far = m.lod > 0, B = '#403e38', D = '#383630', lean = v ? 9 : 2, skinTone = (): Model => m.mat('paint', '#4b4840', { touch: 0.6 });
  const fold = (a: number, b: number): number => 0.0035 * Math.sin(a) * Math.sin(b);
  // trousers: lap, thighs, shins; shoes
  for (const s of [-1, 1]) {
    const w = s * (v ? 1.18 : 1), kz = s > 0 ? 0.46 : 0.43, fz = kz + (v ? -0.06 : s > 0 ? 0.05 : -0.02);
    m.mat('paint', D, { touch: 0.45 }); limbSkin(m, [[w * 0.07, 0.085, -0.06, 0.095, 0.08], [w * 0.095, 0.09, 0.1, 0.092, 0.083], [w * 0.115, 0.098, 0.28, 0.08, 0.075], [w * 0.13, 0.09, kz - 0.05, 0.07, 0.074], [w * 0.135, 0.03, kz + 0.015, 0.064, 0.074], [w * 0.137, -0.1, lerp(kz, fz, 0.3) - 0.01, 0.058, 0.066], [w * 0.14, -0.28, lerp(kz, fz, 0.7) - 0.015, 0.056, 0.062], [w * 0.142, -0.435, fz - 0.02, 0.06, 0.07]], [1, 0, 0], far ? 10 : 16, far ? 12 : 26, (u, t) => fold(t * 34 + Math.cos(u * TAU) * 2, 1.2) * (1 + g(t - 0.52, 0.08) * 1.5));
    m.at([w * 0.144, -0.52, fz + 0.03], () => {
      m.mat('paint', '#2e2c28', { touch: 0.7 }); skin(m, [[0, 0.085, -0.095, 0.03, 0.034], [0, 0.075, -0.04, 0.044, 0.052], [0, 0.056, 0.05, 0.047, 0.036], [0, 0.04, 0.12, 0.046, 0.024], [0, 0.034, 0.165, 0.032, 0.014]], far ? 8 : 14, far ? 5 : 10);
      m.plate([[0.042, -0.11], [0.044, 0.02], [0.052, 0.09], [0.042, 0.165], [0.01, 0.185], [-0.028, 0.168], [-0.046, 0.09], [-0.04, 0.02], [-0.038, -0.11], [0, -0.128]], 0, 0.02, { r: far ? 0 : 0.004 });
    }, s * 7);
  }
  m.at([0, 0.06, -0.06], () => {
    // jacket: skirts that spread on the bench, chest, shoulders; open at the throat
    m.mat('paint', B, { touch: 0.5 }); const T: number[][] = [[-0.055, 0.2, 0.165, 0.0], [0.03, 0.19, 0.15, 0.0], [0.12, 0.172, 0.132, 0.002], [0.24, 0.17, 0.126, 0.006], [0.36, 0.19, 0.13, 0.01], [0.43, 0.207, 0.12, 0.008], [0.485, 0.19, 0.1, 0.004], [0.528, 0.12, 0.082, 0.004], [0.565, 0.066, 0.064, 0.008]];
    m.sheet((u, q) => { const c = curve(T, q), a = -u * TAU, x = Math.cos(a), z = Math.sin(a), f = fold(a * 5 + q * 9, 1.3) * (1.6 - q) + 0.006 * g(x, 0.1) * (z > 0 ? 1 : 0) * (1 - q) + 0.003 * Math.sin(q * 31 + x * 3) * g(q - 0.3, 0.16); return [x * (c[1] + f), c[0] - (z > 0 ? 0.05 * (1 - ease(q * 5)) : 0), z * (c[2] + f) + c[3]]; }, far ? 20 : 44, far ? 10 : 30, 0.004, { one: true });
    // shirt front with its collar, lapels
    m.mat('paint', '#504d45', { touch: 0.5 }).sheet((u, q) => { const y = lerp(0.25, 0.565, q), w = lerp(0.004, 0.062, ease(q)), x = (u - 0.5) * 2 * w, r = curve(T, Math.min(1, 0.55 + 0.43 * q)); return [x, y, r[3] + Math.sqrt(Math.max(0, 1 - (x / (r[1] + 0.01)) ** 2)) * (r[2] + 0.004)]; }, far ? 4 : 8, far ? 4 : 12, 0.003);
    if (!far) { m.mat('paint', B, { touch: 0.65 }); for (const s of [-1, 1]) m.sheet((u, q) => { const y = lerp(0.245, 0.575, q), x = s * (lerp(0.006, 0.066, ease(q)) + u * 0.046 * Math.sin(Math.PI * Math.min(1, 0.16 + q * 0.72)) + 0.002), r = curve(T, Math.min(1, 0.55 + 0.43 * q)); return [x, y, r[3] + Math.sqrt(Math.max(0, 1 - (x / (r[1] + 0.012)) ** 2)) * (r[2] + 0.009 + 0.006 * (1 - u))]; }, 4, 14, 0.005); for (const y of [0.12, 0.21]) m.at([0.012, y, 0.147 - y * 0.03], () => m.lathe([[0.0095, 0], [0.008, 0.004], [0, 0.0045]], 10), 0, 90); }
    // neck and head, turned to each other
    skinTone(); skin(m, [[0, 0.53, 0.012, 0.062, 0.062], [0, 0.58, 0.018, 0.055, 0.057], [0, 0.645, 0.035, 0.053, 0.06]], far ? 10 : 18, 5);
    m.at([0, 0.7, 0.05], () => m.scale(1.14, () => { head(m, hair, far ? 20 : 40, far ? 14 : 28); for (const s of [-1, 1]) m.at([s * 0.068, -0.002, -0.008], () => m.sheet((u, q) => { const a = u * TAU * -s, r = 1 - q * 0.999; return [s * (0.014 * Math.sin(r * Math.PI * 0.9) + 0.003), Math.sin(a) * 0.032 * r, Math.cos(a) * 0.019 * r]; }, far ? 6 : 12, far ? 2 : 5, 0.004, { one: true }), s * 22); }), v ? -20 : 16, v ? 4 : 2);
    // arms in their sleeves, hands
    const hand = (p: P3, ry: number, rx: number, s: number): void => { skinTone(); m.at(p, () => { skin(m, [[0, 0.006, -0.05, 0.026, 0.02], [0, 0.004, 0, 0.037, 0.018], [0, 0, 0.045, 0.039, 0.014]], far ? 8 : 12, 6); for (let i = 0; i < (far ? 2 : 4); i++) { const x = far ? (i - 0.5) * 0.04 : (i - 1.5) * 0.019; m.tube([[x, 0.002, 0.03], [x * 1.08, 0.0, 0.075], [x * 1.12, -0.022, 0.108 - Math.abs(i - 1.4) * 0.007]], far ? 0.014 : 0.0088, { n: 6, bend: 0.02, taper: 0.8, cap: true }); } m.tube([[-s * 0.03, 0.004, -0.02], [-s * 0.052, 0.0, 0.02], [-s * 0.05, -0.01, 0.055]], 0.0098, { n: 6, bend: 0.015, taper: 0.85, cap: true }); }, ry, rx); };
    for (const s of [-1, 1]) {
      const prop = !v && s > 0, E: P3 = prop ? [0.335, 0.24, -0.1] : [s * (v ? 0.3 : 0.29), 0.2, v ? 0.14 : 0.06], W: P3 = prop ? [0.352, 0.012, -0.035] : [s * (v ? 0.19 : 0.15), v ? 0.155 : 0.135, v ? 0.41 : 0.3];
      m.mat('paint', B, { touch: 0.45 }); limbSkin(m, [[s * 0.1, 0.475, 0, 0.03, 0.05], [s * 0.165, 0.455, 0, 0.056, 0.064], [s * 0.212, 0.395, 0.002, 0.06, 0.068], [lerp(s * 0.212, E[0], 0.6), lerp(0.395, E[1], 0.6), lerp(0.002, E[2], 0.5), 0.056, 0.062], [E[0], E[1], E[2], 0.052, 0.058], [lerp(E[0], W[0], 0.5), lerp(E[1], W[1], 0.5), lerp(E[2], W[2], 0.5), 0.047, 0.05], [W[0], W[1], W[2], 0.04, 0.042]], [s * 0.94, 0.34, 0], far ? 10 : 16, far ? 12 : 24, (u, t) => 0.0035 * Math.sin(t * 36 + Math.cos(u * TAU) * 2.2) * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 + 1.4 * g(t - 0.56, 0.1)));
      const H: P3 = prop ? [0.354, -0.036, 0.01] : [W[0] - s * 0.012, W[1] - 0.006, W[2] + 0.055]; skinTone(); limbSkin(m, [[lerp(E[0], W[0], 0.8), lerp(E[1], W[1], 0.8), lerp(E[2], W[2], 0.8), 0.03, 0.03], [W[0], W[1], W[2], 0.029, 0.028], [H[0], H[1] + 0.008, H[2] - 0.01, 0.03, 0.02]], [1, 0, 0], far ? 8 : 12, 6);
      if (prop) hand(H, 10, 6, s); else hand(H, -s * 16, v ? 24 : 10, s);
    }
  }, 0, lean);
}

/** Somebody of dark stone who sits cross-legged over an open book, about 1.1 m high. */
function stoneReader(m: Model): void {
  const far = m.lod > 0, C = '#26282a', n = far ? 12 : 22, S = (q: number[][], nv = 14): void => { m.mat('paint', C, { touch: 0.6 }); skin(m, q, n, far ? Math.ceil(nv / 2) : nv); }, Q = (q: number[][], ref: P3, nv: number): void => { m.mat('paint', C, { touch: 0.6 }); limbSkin(m, q, ref, far ? 10 : 18, far ? Math.ceil(nv / 1.7) : nv); };
  S([[0, 0.005, -0.06, 0.25, 0.2], [0, 0.12, -0.07, 0.262, 0.2], [0, 0.26, -0.075, 0.21, 0.16], [0, 0.42, -0.06, 0.19, 0.135], [0, 0.57, -0.025, 0.215, 0.135], [0, 0.69, 0.005, 0.2, 0.115], [0, 0.76, 0.025, 0.1, 0.08], [0, 0.8, 0.045, 0.062, 0.062], [0, 0.88, 0.085, 0.058, 0.06]], 22);
  m.at([0, 0.965, 0.125], () => m.scale(1.28, () => { m.mat('paint', C, { touch: 0.6 }); head(m, (b, y) => hair(b, y) * 1.2, far ? 18 : 36, far ? 12 : 26); }), 0, 26);
  for (const s of [-1, 1]) {
    Q([[s * 0.1, 0.13, -0.04, 0.1, 0.1], [s * 0.26, 0.13, 0.1, 0.108, 0.1], [s * 0.4, 0.115, 0.22, 0.092, 0.088], [s * 0.445, 0.1, 0.3, 0.074, 0.078], [s * 0.34, 0.085, 0.37, 0.072, 0.07], [s * 0.14, 0.07, 0.4 + s * 0.035, 0.06, 0.058], [-s * 0.05, 0.055, 0.41 + s * 0.05, 0.045, 0.044]], [0, 1, 0], 22);
    Q([[-s * 0.03, 0.056, 0.41 + s * 0.05, 0.036, 0.04], [-s * 0.13, 0.05, 0.43 + s * 0.04, 0.048, 0.042], [-s * 0.22, 0.036, 0.46 + s * 0.03, 0.03, 0.024]], [0, 1, 0], 8);
    Q([[s * 0.1, 0.69, 0.005, 0.04, 0.05], [s * 0.2, 0.655, 0.015, 0.06, 0.066], [s * 0.29, 0.53, 0.04, 0.06, 0.062], [s * 0.315, 0.43, 0.095, 0.054, 0.056], [s * 0.25, 0.395, 0.2, 0.046, 0.046], [s * 0.165, 0.39, 0.3, 0.035, 0.035], [s * 0.14, 0.385, 0.345, 0.04, 0.024]], [s * 0.94, 0.34, 0], 18);
  }
  // the book, its pages bowed from the gutter
  m.at([0, 0.355, 0.33], () => { for (const s of [-1, 1]) { m.mat('paint', '#1f2123', { touch: 0.5 }).sheet((u, v) => [s * u * 0.19, 0.012 + 0.035 * u, (v - 0.5) * 0.25], 3, 2, 0.012); m.mat('paint', '#46494b', { touch: 0.75 }).sheet((u, v) => [s * u * 0.178, 0.022 + 0.03 * u + 0.022 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - 0.4 * u), (v - 0.5) * 0.232], far ? 4 : 9, 2, 0.008); } }, 0, -24);
}

/** Notice wall `w` × `h` put up on the floor: cloth-covered boards in a timber frame (front of the boards z = 0.025), three steel legs with feet and braces behind. Lower edge 0.76. */
function noticeWall(m: Model, w = 3.7, h = 1.24): void {
  const y = 0.76 + h / 2, f = 0.05; m.mat('cloth', '#b08f60', { tint: true, touch: 0.5 }); const n = Math.round(w / 1.25); for (let i = 0; i < n; i++) m.box((i + 0.5 - n / 2) * (w / n), y, 0.008, w / n - 0.004, h, 0.034, { r: 0.002, grain: 'x' });
  m.mat('wood', '#6b4a30', { touch: 0.5 }); for (const s of [-1, 1]) { m.box(0, y + s * (h / 2 + f / 2 - 0.006), 0.008, w + 2 * f - 0.012, f, 0.056, { r: 0.006, grain: 'x' }); m.box(s * (w / 2 + f / 2 - 0.006), y, 0.008, f, h - 0.012, 0.054, { r: 0.006, grain: 'y' }); }
  for (const x of [-w / 2 + 0.02, 0, w / 2 - 0.02]) {
    m.mat('paint', '#3a3f45', { touch: 0.4 }).box(x, 1.03, -0.04, 0.04, 2.03, 0.04, { r: 0.004, grain: 'y', touch: (_x, q) => 0.35 + q * 0.15 }); m.box(x, 0.022, -0.04, 0.045, 0.028, 0.62, { r: 0.005, grain: 'z', touch: 0.2 });
    for (const s of [-1, 1]) m.bar([x, 0.3, -0.04 + s * 0.012], [x, 0.035, -0.04 + s * 0.2], 0.022, 0.022, { r: 0.003, touch: 0.25 });
    if (m.lod) continue; m.mat('rubber', '#1c1d1f'); for (const s of [-1, 1]) m.box(x, 0.008, -0.04 + s * 0.29, 0.05, 0.016, 0.05, { r: 0.004 });
    m.mat('steel', '#8d9093'); for (const q of [0.84, 1.38, 1.92]) m.at([x, q, 0.0355], () => m.lathe([[0.007, 0], [0.006, 0.0025], [0, 0.003]], 8), 0, 90);
  }
}

/** Tree of gilded sheet before a wall (z = 0, looks to +z), 2.5 m high on y = 0: fluted trunk with roots, limbs that fork, leaves as small bowls on their twigs. */
function goldTree(m: Model): void {
  const far = m.lod > 0, GOLD = '#c39a45', LEAF = ['#cba552', '#b98d38', '#d6b566']; m.hung = true;
  const limb = (p: P3[], r: number, t: number): void => { m.mat('brass', GOLD, { touch: 0.55 }).tube(p, r, { n: r < 0.012 ? 4 : far ? 5 : 7, bend: r < 0.02 ? 0.02 : 0.08, taper: t, cap: false }); };
  m.mat('brass', GOLD, { touch: 0.55 }).sheet((u, v) => { const a = -u * TAU, w = 0.075 + 0.1 * (1 - v) ** 4 + 0.03 * v ** 4, r = w * (1 + 0.13 * Math.sin(a * 5 + v * 3) * (1 - 0.5 * v)); return [Math.cos(a) * r + 0.012 * Math.sin(v * 5), v * 1.45, 0.07 + Math.sin(a) * r * 0.5]; }, far ? 12 : 26, far ? 5 : 10, 0.003, { one: true });
  for (const [x, z] of [[-0.3, 0.09], [-0.16, 0.13], [0.15, 0.14], [0.33, 0.08]]) limb([[x * 0.22, 0.16, 0.075], [x * 0.5, 0.06, z * 0.9], [x, 0.012, z]], 0.032, 0.35);
  const ends: [number, number, number][] = [], fork = (x: number, y: number, a: number, l: number, r: number, k: number): void => {
    const s = Math.sin(a), c = Math.cos(a), x1 = x + s * l, y1 = y + c * l, b = (rnd(k, 3) - 0.5) * 0.14; limb([[x, y, 0.07], [x + s * l * 0.5 + c * b, y + c * l * 0.5 - s * b, 0.085 + 0.02 * rnd(k, 5)], [x1, y1, 0.07]], r, 0.62);
    if (l < 0.3) { ends.push([x1, y1, a]); return; } const d = 0.3 + 0.16 * rnd(k, 7); fork(x1, y1, a - d, l * 0.68, r * 0.64, k * 2 + 1); fork(x1, y1, a + d * 0.95, l * 0.64, r * 0.6, k * 2 + 2); ends.push([x + s * l * 0.62, y + c * l * 0.62, a + (k % 2 ? 1.2 : -1.2)]);
  };
  for (const [a, l, r] of [[-1.02, 0.62, 0.04], [-0.48, 0.6, 0.044], [0.05, 0.56, 0.046], [0.55, 0.6, 0.042], [1.06, 0.6, 0.038]]) fork(0.012 + a * 0.05, 1.36, a, l, r, Math.round((a + 2) * 10));
  ends.forEach(([x, y, a], i) => { for (let k = 0; k < (far ? 2 : 3); k++) {
    const q = a + (k - 1) * 0.85 + (rnd(i, k) - 0.5) * 0.4, l = 0.09 + 0.07 * rnd(i, k + 9), px = x + Math.sin(q) * l, py = y + Math.cos(q) * l, R = 0.046 + 0.018 * rnd(i, k + 20); if (!far) m.mat('brass', GOLD, { touch: 0.55 }).bar([x, y, 0.07], [px, py, 0.08], 0.007, 0.007, { r: 0 });
    m.mat('brass', LEAF[(i + k) % 3], { touch: 0.6 }).at([px, py, 0.082], () => m.lathe(far ? [[R, 0.014], [0, 0.004]] : [[R * 0.55, 0.003], [R, 0.014], [R * 0.5, 0.008], [0, 0.006]], far ? 18 : 11), (rnd(i, k + 30) - 0.5) * 50, 90 + (rnd(i, k + 40) - 0.5) * 50); } });
}

/** Oak rack for forms, back at z = 0: `c` bays, five shelves over a closed plinth; piles of forms, box files, leaflets leaning in between, a few gaps. */
function formRack(m: Model, w = 2.4, h = 2.3, d = 0.4, c = 4): void {
  const T = 0.028, O = '#b8905f', bw = (w - T) / c, y0 = 0.55, n = 4, gap = (h - y0 - 0.02) / n; m.mat('veneer', O, { tint: true, touch: 0.5 });
  for (let i = 0; i <= c; i++) m.box(-w / 2 + T / 2 + i * bw, h / 2 - T / 2, d / 2, T, h - T, d, { r: 0.002, grain: 'y', touch: (_x, y) => 0.44 - y * 0.05 }); m.box(0, h - T / 2, d / 2 + 0.006, w + 0.016, T, d + 0.016, { r: 0.004, grain: 'x' });
  for (let k = 0; k < n; k++) m.box(0, y0 + k * gap - T / 2, d / 2 - 0.004, w - 2 * T, T, d - 0.01, { r: 0.002, grain: 'x', touch: 0.58 }); m.mat('veneer', '#7f5d3a').box(0, h / 2, 0.006, w - 2 * T, h - 0.06, 0.01, { r: 0, grain: 'y' });
  m.mat('veneer', O, { tint: true, touch: 0.5 }); for (let i = 0; i < c; i++) m.box(-w / 2 + T / 2 + (i + 0.5) * bw, y0 / 2 + 0.02, d + 0.006, bw - 0.006, y0 - 0.075, 0.018, { r: 0.003, grain: 'y', touch: (_x, y) => 0.42 + 0.3 * (y + 0.2) }); m.mat('plastic', '#26282b').box(0, 0.026, d - 0.03, w - 0.05, 0.052, 0.016, { r: 0 });
  if (!m.lod) { m.mat('steel', '#a7abae'); for (let i = 0; i < c; i++) m.box(-w / 2 + T / 2 + (i + 0.5 + (i % 2 ? -0.38 : 0.38)) * bw, 0.41, d + 0.028, 0.014, 0.11, 0.014, { r: 0.004 }); }
  const P = ['#e9e6dc', '#dcd6c2', '#e6dfae', '#cfe0ea', '#eccfcb'], F = ['#2f4a7a', '#7c2b24', '#3b3e43', '#3f6a4c'];
  for (let k = 0; k < n; k++) for (let i = 0; i < c; i++) {
    const s = k * 9 + i, r = (q: number): number => rnd(s + 3, q), x0 = -w / 2 + T + i * bw + 0.02, W = bw - T - 0.04, y = y0 + k * gap, kind = r(1); if (r(2) < 0.14) continue;
    if (kind < 0.55) for (let j = 0, x = x0 + 0.115; x < x0 + W - 0.1; j++, x += 0.25) { const t = 0.02 + 0.09 * r(j + 4), col = P[Math.floor(r(j + 8) * 5)]; m.mat('plastic', col, { touch: 0.5 }); if (m.lod) m.box(x, y + t / 2, d / 2 + 0.02, 0.212, t, 0.298, { r: 0 }); else for (let z = 0, q = 0; z < t; q++) { const e = Math.min(t - z, 0.008 + 0.018 * r(j + q + 12)); m.at([x + (r(q + 30) - 0.5) * 0.012, y + z + e / 2, d / 2 + 0.02], () => m.box(0, 0, 0, 0.21, e - 0.0008, 0.297, { r: 0 }), (r(q + 40) - 0.5) * 5); z += e; } }
    else if (kind < 0.82) { const num = Math.floor(W / 0.085) - Math.floor(r(5) * 3); for (let j = 0; j < num; j++) { const x = x0 + 0.042 + j * 0.083, col = F[Math.floor(r(6) * 4)]; m.mat('lam', col, { touch: 0.5 }).box(x, y + 0.155, d / 2 + 0.03, 0.078, 0.31, 0.26, { r: m.lod ? 0 : 0.002, grain: 'y' }); if (!m.lod) { m.mat('plastic', '#e4e0d4').box(x, y + 0.19, d / 2 + 0.1606, 0.05, 0.11, 0.0008, { r: 0 }); m.mat('steel', '#a5a8aa').at([x, y + 0.065, d / 2 + 0.16], () => m.lathe([[0.013, 0], [0.013, 0.002], [0.009, 0.0022]], 12), 0, 90); } } }
    else for (let j = 0; j < 3; j++) m.mat('gloss', ['#1f4b8f', '#e0782c', '#2f7f5f'][(j + i) % 3], { touch: 0.5 }).at([x0 + 0.09 + j * (W - 0.18) / 2, y + 0.002, d / 2 + 0.1], () => m.box(0, 0.145, 0, 0.15, 0.29, 0.006, { r: 0 }), 0, -16);
  }
}
/** Board covered in maroon cloth, oak frame, certificates in thin gold frames on it. Middle y = 0, back z = 0. */
function certBoard(m: Model, w = 1.5, h = 1.15): void {
  m.hung = true; const f = 0.05; m.mat('cloth', '#5f1a24', { touch: 0.5 }).box(0, 0, 0.014, w, h, 0.028, { r: 0 }); m.mat('veneer', '#b8905f', { touch: 0.5 }); for (const s of [-1, 1]) { m.box(0, s * (h / 2 + f / 2 - 0.006), 0.022, w + 2 * f - 0.012, f, 0.044, { r: 0.008, grain: 'x' }); m.box(s * (w / 2 + f / 2 - 0.006), 0, 0.022, f, h - 0.012, 0.043, { r: 0.008, grain: 'y' }); }
  for (const [x, y, a, b] of [[-0.45, 0.24, 0.3, 0.42], [-0.02, 0.3, 0.42, 0.3], [0.44, 0.16, 0.3, 0.42], [-0.36, -0.28, 0.42, 0.3], [0.08, -0.19, 0.3, 0.42], [0.48, -0.32, 0.24, 0.32]]) {
    m.mat('brass', '#a5823f', { touch: 0.5 }).box(x, y, 0.034, a, b, 0.016, { r: m.lod ? 0 : 0.003 }); m.mat('plastic', '#ece8dc', { touch: 0.5 }).box(x, y, 0.0425, a - 0.03, b - 0.03, 0.002, { r: 0 }); if (m.lod) continue;
    m.mat('plastic', '#3a3f55'); m.box(x, y + b * 0.24, 0.0438, a * 0.5, b * 0.05, 0.0008, { r: 0 }); for (let k = 0; k < 4; k++) m.box(x, y + b * (0.1 - k * 0.09), 0.0438, a * (k === 3 ? 0.3 : 0.62), 0.004, 0.0008, { r: 0 }); m.mat('brass', '#b3262a').at([x + a * 0.28, y - b * 0.3, 0.0435], () => m.lathe([[0.016, 0], [0.013, 0.001], [0, 0.0012]], 12), 0, 90);
  }
}
/** Desk where one comes to ask: oak, `l` × `d`, panelled front at +z, kick board, eased top 0.78 (or `h`), open at the back with two shelves of drawers. */
function askDesk(m: Model, l = 2.6, d = 0.8, h = 0.78, pale = 0): void {
  const O = pale ? '#e4ded0' : '#a67c50', fz = d / 2 - 0.1, n = Math.max(2, Math.round(l / 0.9)), H = h - 0.036; m.mat('veneer', '#b98f5e', { tint: true }).plate(rrect(l, d, 0.03, m.lod ? 1 : 4), H, h, { r: 0.006, grain: 'x', touch: (_x, z) => 0.5 + 0.2 * Math.min(1, Math.abs(z) / (d / 2)) });
  const L = l - 0.2; m.mat('plastic', '#232528').box(0, 0.045, fz - 0.03, L - 0.03, 0.09, 0.02, { r: 0 }); m.mat('veneer', '#a67c50', { tint: true, touch: 0.5 }); for (const s of [-1, 1]) m.box(s * (L / 2 - 0.016), H / 2 + 0.005, -0.01, 0.032, H - 0.01, d - 0.18, { r: 0.003, grain: 'y', touch: (_x, y) => 0.42 + y * 0.2 });
  m.box(0, H / 2 + 0.045, fz - 0.016, L - 0.064, H - 0.09, 0.016, { r: 0, grain: 'x' }); m.mat(pale ? 'lam' : 'veneer', O, { touch: 0.5 }); for (let i = 0; i < n; i++) m.box((i + 0.5 - n / 2) * (L / n), H / 2 + 0.04, fz, L / n - 0.008, H - 0.1, 0.018, { r: 0.003, grain: 'x', touch: (_x, y) => 0.44 + y * 0.3 });
  m.mat('steel', '#8f9498', { touch: 0.5 }).box(0, 0.1, fz + 0.011, L - 0.01, 0.05, 0.003, { r: 0.001, grain: 'x' });
  for (const s of [-1, 1]) { const x = s * (L / 2 - 0.26); m.mat('veneer', '#94704a', { touch: 0.5 }).box(x, H / 2 + 0.03, -0.05, 0.42, H - 0.12, d - 0.34, { r: 0.002, grain: 'x' }); if (m.lod) continue; for (let k = 0; k < 3; k++) { const q = (H - 0.14) / 3, y = 0.1 + (k + 0.5) * q; m.mat('veneer', '#a67c50', { touch: 0.6 }).box(x, y, -0.05 - (d - 0.34) / 2 - 0.007, 0.408, q - 0.008, 0.016, { r: 0.002, grain: 'x' }); m.mat('steel', '#a7abae').box(x, y + q * 0.25, -0.05 - (d - 0.34) / 2 - 0.022, 0.12, 0.012, 0.014, { r: 0.004 }); } }
  for (const x of [-1, 1]) for (const z of [-1, 1]) glide(m, x * (L / 2 - 0.016), z * (d / 2 - 0.14));
}
/** Rostrum of a stage, `w` × `d` × `h`: oak-faced ply with a worn top, edge strips and a slot for the hands in both ends. */
function stageBlock(m: Model, w = 1.3, d = 0.6, h = 0.55): void {
  m.mat('wood', '#a8784a').box(0, h - 0.014, 0, w, 0.028, d, { r: 0.006, grain: 'x', touch: (x, _y, z) => 0.5 + 0.5 * (1 - Math.hypot(x / w, z / d) * 1.6) }); m.mat('veneer', '#b18556', { touch: 0.5 });
  for (const s of [-1, 1]) { m.box(0, h / 2 - 0.01, s * (d / 2 - 0.018), w - 0.016, h - 0.045, 0.018, { r: 0.002, grain: 'x', touch: (_x, y) => 0.42 + 0.3 * (y + 0.2) }); m.box(s * (w / 2 - 0.018), h / 2 - 0.01, 0, 0.018, h - 0.045, d - 0.03, { r: 0.002, grain: 'y' }); if (m.lod) continue;
    m.mat('plastic', '#0f0e0d').at([s * (w / 2 - 0.0085), h * 0.66, 0], () => m.plate(rrect(0.032, 0.13, 0.016, 4), -0.0006, 0.0006, { r: 0 }), 0, 0, 90); m.mat('steel', '#85898c'); for (const z of [-1, 1]) for (const e of [-1, 1]) m.box(e * (w / 2 - 0.012), h / 2 - 0.01, z * (d / 2 - 0.012), 0.02, h - 0.06, 0.02, { r: 0.003, grain: 'y', touch: 0.4 }); m.mat('veneer', '#b18556', { touch: 0.5 }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) glide(m, x * (w / 2 - 0.06), z * (d / 2 - 0.06));
}

export const LOBBY: Record<string, (m: Model, a: number[]) => void> = {
  founder: (m, a) => founder(m, a[0]), reader_stone: stoneReader, wall_notice: (m, a) => noticeWall(m, a[0], a[1]), tree_gold: goldTree, rack_forms: (m, a) => formRack(m, a[0], a[1], a[2], a[3]), board_cert: (m, a) => certBoard(m, a[0], a[1]),
  desk_ask: (m, a) => askDesk(m, a[0], a[1], a[2], a[3]), stage_block: (m, a) => stageBlock(m, a[0], a[1], a[2]),
};
