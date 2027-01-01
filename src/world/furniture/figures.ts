import { curve, lerp, rrect, type Model, type P2, type P3 } from './mesh';

/** Statues: bodies drawn as skins over a line of cross-sections. They stand on y = 0 and look to +z. */
const TAU = Math.PI * 2, BRONZE = '#5a4c34';
const ease = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const g = (x: number, w: number): number => Math.exp(-((x / w) ** 2));
/** Skin over sections [x, y, z, half width, half depth]; `f(u, v)` swells it (metres; u 0 … 1 round, 0.25 the front). */
export function skin(m: Model, S: number[][], n = 14, nv = 14, f?: (u: number, v: number) => number): void {
  const at = (v: number): number[] => curve(S, v), e = 0.02;
  m.sheet((u, v) => {
    const c = at(v), p = at(Math.max(0, v - e)), q = at(Math.min(1, v + e)), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, D = d.map((k) => k / l);
    const k = Math.abs(D[2]) > 0.8 ? [0, -Math.sign(D[2]), 0] : [0, 0, 1], dot = k[0] * D[0] + k[1] * D[1] + k[2] * D[2], F = k.map((w, i) => w - dot * D[i]), L = Math.hypot(...F), T = F.map((w) => w / L), W = [D[1] * T[2] - D[2] * T[1], D[2] * T[0] - D[0] * T[2], D[0] * T[1] - D[1] * T[0]];
    const a = -u * TAU, r = f?.(u, v) ?? 0, x = Math.cos(a) * (c[3] + r), z = -Math.sin(a) * (c[4] + r); return [c[0] - W[0] * x + T[0] * z, c[1] - W[1] * x + T[1] * z, c[2] - W[2] * x + T[2] * z];
  }, n, nv, 0.003, { one: true });
}
/** Head, 0.2 high round y = 0: brow, nose, lips, chin. */
export function head(m: Model, hair: (b: number, y: number, a: number) => number, n = 36, nv = 26): void {
  const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
  m.sheet((u, v) => { // `b` angle from the face's middle, `y` −1 chin … 1 crown
    const a = -u * TAU, s = Math.sin(a), c = Math.cos(a), t = (v - 0.5) * Math.PI, y = Math.sin(t), q = Math.cos(t), b = wrap(a - Math.PI / 2), jaw = 1 - 0.2 * ease((-0.2 - y) / 0.7) * Math.abs(c);
    const o = 0.019 * g(b, 0.13) * (y < 0.16 ? g(y + 0.16, 0.17) : g(y - 0.3, 0.3) * 0.25) + 0.006 * g(b, 0.45) * g(y - 0.2, 0.07) - 0.0075 * (g(b - 0.33, 0.15) + g(b + 0.33, 0.15)) * g(y - 0.05, 0.1) + 0.0055 * g(b, 0.22) * (g(y + 0.44, 0.04) + g(y + 0.55, 0.045)) + 0.007 * g(b, 0.3) * g(y + 0.82, 0.14) + 0.012 * g(Math.abs(b) - 1.5, 0.12) * g(y - 0.02, 0.2) + hair(b, y, a);
    return [c * (q * 0.066 * jaw + o), y * 0.1, s * (q * 0.082 + o)];
  }, n, nv, 0.003, { one: true });
}
const TORSO: number[][] = [[0.84, 0.165, 0.128, 0], [0.95, 0.158, 0.118, 0], [1.05, 0.15, 0.11, 0.002], [1.18, 0.16, 0.114, 0.008], [1.3, 0.18, 0.116, 0.014], [1.38, 0.178, 0.106, 0.018], [1.43, 0.14, 0.088, 0.022], [1.47, 0.07, 0.066, 0.028], [1.5, 0.036, 0.038, 0.032]];
const torso = (y: number): number[] => { let i = 1; while (i < TORSO.length - 1 && TORSO[i][0] < y) i++; const a = TORSO[i - 1], b = TORSO[i], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), e = t * 0.5 + ease(t) * 0.5; return a.map((k, j) => lerp(k, b[j], e)); };
/**
 * Gandhi walking, bronze, 1.84 m: bald head with round glasses and moustache, shawl over the left shoulder, dhoti to below the knees, sandals, a long staff
 * in the right hand, the left arm hanging (theatre films of 2021, 2024 and 2026; the face is too small in them to copy).
 */
function gandhi(m: Model): void {
  const SKIN = '#5b4b3b', CLOTH = '#4b4e40', far = m.lod > 0;
  const skinTone = (): Model => m.mat('brass', SKIN, { touch: 0.5 }), cloth = (): Model => m.mat('brass', CLOTH, { touch: 0.35 });
  m.scale(1.06, () => {
    // bare shins and sandals: the left foot ahead, the right one on its ball
    for (const [s, z, lift] of [[1, 0.13, 0], [-1, -0.15, 0.035]]) {
      skinTone(); skin(m, [[s * 0.085, 0.05 + lift, z - 0.035, 0.036, 0.042], [s * 0.085, 0.14 + lift * 0.9, z - 0.04, 0.033, 0.038], [s * 0.086, 0.3, z * 0.9 - 0.035, 0.046, 0.053], [s * 0.088, 0.43, z * 0.78 - 0.01, 0.05, 0.054], [s * 0.09, 0.6, z * 0.5, 0.062, 0.066]], 12, 10);
      m.at([s * 0.088, lift * 0.6, z], () => {
        skin(m, [[0, 0.055, -0.095, 0.024, 0.026], [0, 0.062, -0.05, 0.034, 0.04], [0, 0.052, 0.02, 0.037, 0.03], [0, 0.036, 0.09, 0.044, 0.018], [0, 0.03, 0.14, 0.034, 0.01]], 12, 10);
        m.mat('brass', '#41372a', { touch: 0.4 }).plate([[0.036, -0.1], [0.04, 0.02], [0.05, 0.09], [0.04, 0.155], [0.008, 0.17], [-0.03, 0.155], [-0.046, 0.09], [-0.038, 0.02], [-0.034, -0.1], [0, -0.12]], 0, 0.02, { r: far ? 0 : 0.004 });
        if (!far) for (const q of [-1, 1]) m.tube([[q * 0.046, 0.016, 0.02], [q * 0.032, 0.066, 0.05], [0, 0.056, 0.108]], 0.005, { n: 5, bend: 0.02 });
      }, s * 6, lift ? 12 : 0);
    }
    // dhoti: pleats that open downwards, its hem goes with the stride
    cloth();
    m.sheet((u, v) => {
      const a = -u * TAU, c = Math.cos(a), s = Math.sin(a), d = 1 - v, w = 0.172 + 0.026 * ease(d * 1.3) - 0.03 * d * d, z = 0.132 + 0.05 * d, y = 1.0 - d * (0.6 + 0.035 * Math.sin(a * 3 + 1) + 0.05 * g(Math.atan2(c, s), 0.5));
      const f = d * (0.0085 * Math.sin(a * 11 + 2.4 * d) + 0.005 * Math.sin(a * 23 - 3 * d + 1)) + 0.006 * Math.sin(d * 19 + a * 2) * g(d - 0.2, 0.25);
      return [c * (w + f), y, s * (z + f) + c * d * 0.085];
    }, far ? 40 : 84, far ? 10 : 20, 0.006, { one: true });
    // the gathered end that falls in front, and the roll at the waist
    m.mat('brass', '#56604f', { touch: 0.45 }).sheet((u, v) => { const d = 1 - v, x = (u - 0.5) * lerp(0.075, 0.17, ease(d)); return [x + 0.018 + 0.03 * d * d, 1.0 - d * (0.5 + 0.03 * Math.sin(u * 9)), 0.138 + 0.052 * d + 0.013 * Math.cos(u * TAU * 3) * (0.5 + d) + 0.006]; }, far ? 14 : 30, far ? 6 : 12, 0.006);
    cloth(); m.tube(Array.from({ length: 18 }, (_, i): P3 => { const a = (i / 18) * TAU; return [Math.cos(a) * 0.164, 1.0 + 0.008 * Math.sin(a * 2), Math.sin(a) * 0.124]; }), 0.016, { closed: true, n: 7 });
    // chest, neck; the shawl from the left shoulder to under the right arm
    skinTone(); m.sheet((u, v) => { const a = -u * TAU, t = torso(lerp(0.92, 1.5, v)), s = Math.sin(a), b = s > 0 ? 0.006 * g(Math.abs(Math.cos(a)) - 0.45, 0.3) * g(t[0] - 1.3, 0.07) : 0; return [Math.cos(a) * t[1], t[0], s * (t[2] + b) + t[3]]; }, far ? 20 : 28, far ? 14 : 20, 0.004, { one: true });
    skin(m, [[0, 1.44, 0.026, 0.07, 0.066], [0, 1.48, 0.034, 0.053, 0.055], [0, 1.56, 0.05, 0.05, 0.056]], far ? 12 : 20, 6);
    cloth(); m.sheet((u, v) => {
      const a = -u * TAU, c = Math.cos(a), top = 1.2 + 0.268 * ease((c + 0.55) / 1.25), y = lerp(0.965, top, v), t = torso(y), q = y * 0.8 - c * 0.13, edge = g(1 - v, 0.05) * 0.008, f = 0.014 + edge + 0.0055 * Math.sin(q * 62 + Math.sin(a) * 1.5) + 0.003 * Math.sin(q * 131 + 1);
      return [c * (t[1] + f), y, Math.sin(a) * (t[2] + f) + t[3]];
    }, far ? 32 : 60, far ? 14 : 30, 0.006, { one: true });
    { // its loose end hangs from the shoulder down the back
      const P = [[0.1, 1.475, 0.03], [0.115, 1.45, -0.07], [0.12, 1.3, -0.135], [0.115, 1.1, -0.15], [0.11, 0.86, -0.16]];
      m.sheet((u, v) => { const p = curve(P, v), w = lerp(0.1, 0.16, v); return [p[0] - (u - 0.5) * w, p[1], p[2] + 0.009 * Math.cos(u * TAU * 2.5) * (0.4 + v)]; }, far ? 10 : 20, far ? 8 : 16, 0.006);
    }
    // arms: the right one bare, bent to the staff; the left under the shawl to the elbow
    skinTone(); skin(m, [[-0.125, 1.405, 0.018, 0.02, 0.022], [-0.158, 1.385, 0.016, 0.052, 0.056], [-0.2, 1.33, 0.01, 0.05, 0.054], [-0.232, 1.2, -0.004, 0.041, 0.045], [-0.256, 1.085, 0.0, 0.038, 0.041], [-0.27, 1.04, 0.04, 0.037, 0.038], [-0.281, 1.045, 0.13, 0.033, 0.034], [-0.288, 1.06, 0.225, 0.024, 0.027], [-0.288, 1.064, 0.255, 0.025, 0.029]], 12, far ? 18 : 24);
    cloth(); skin(m, [[0.12, 1.42, 0.018, 0.024, 0.026], [0.165, 1.39, 0.016, 0.062, 0.066], [0.212, 1.32, 0.012, 0.062, 0.066], [0.238, 1.2, 0.006, 0.056, 0.064], [0.25, 1.1, 0.008, 0.058, 0.068], [0.254, 1.05, 0.012, 0.05, 0.06]], 14, far ? 12 : 20, (u, v) => 0.004 * Math.sin(v * 24 + Math.cos(u * TAU) * 2.4) * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.5));
    skinTone(); skin(m, [[0.25, 1.1, 0.01, 0.036, 0.038], [0.258, 1.0, 0.03, 0.035, 0.037], [0.264, 0.88, 0.065, 0.027, 0.029], [0.266, 0.815, 0.085, 0.021, 0.027]], 12, 10);
    // hands
    m.at([0.266, 0.775, 0.097], () => { skin(m, [[0, 0.045, -0.012, 0.018, 0.026], [0, 0.0, 0, 0.018, 0.038], [0, -0.035, 0.008, 0.015, 0.036]], 10, 6); for (let i = 0; i < (far ? 2 : 4); i++) m.tube([[0, -0.03, -0.022 + i * (far ? 0.05 : 0.018)], [-0.004, -0.075, -0.014 + i * (far ? 0.05 : 0.018)], [-0.014, -0.1, -0.008 + i * (far ? 0.05 : 0.016)]], far ? 0.014 : 0.0085, { n: 6, bend: 0.02, taper: 0.75, cap: true }); m.tube([[-0.006, 0.01, 0.034], [-0.016, -0.025, 0.056], [-0.02, -0.05, 0.058]], 0.0095, { n: 6, bend: 0.02, cap: true }); }, -6);
    m.at([-0.29, 1.07, 0.29], () => { m.box(0.014, 0, -0.012, 0.034, 0.08, 0.05, { r: 0.014 }); for (let i = 0; i < (far ? 2 : 4); i++) { const y = far ? 0.018 - i * 0.04 : 0.03 - i * 0.02; m.tube([[0.022, y, -0.02], [0.02, y, 0.022], [-0.006, y - 0.002, 0.027], [-0.021, y - 0.003, 0.008], [-0.018, y - 0.003, -0.012]], far ? 0.016 : 0.0098, { n: 6, bend: 0.012, cap: true }); } m.tube([[0.012, 0.03, -0.022], [-0.01, 0.046, -0.02], [-0.018, 0.05, 0.004]], 0.0105, { n: 6, bend: 0.012, cap: true }); });
    // staff
    m.mat('brass', '#4a3d2c', { touch: 0.5 }).tube([[-0.332, 0.0, 0.345], [-0.318, 0.45, 0.318], [-0.303, 0.8, 0.312], [-0.29, 1.07, 0.292], [-0.278, 1.345, 0.27]], 0.0135, { n: 8, bend: 0.2, cap: true });
    // head: ears, moustache, glasses
    m.at([0, 1.594, 0.068], () => {
      skinTone(); m.scale(1.13, () => {
        head(m, () => 0);
        for (const s of [-1, 1]) m.at([s * 0.066, -0.004, -0.008], () => m.sheet((u, v) => { const a = u * TAU * -s, r = 1 - v * 0.999, k = r * (1 + 0.18 * Math.sin(a)); return [s * (0.016 * Math.sin(r * Math.PI * 0.9) + 0.004 - 0.006 * (1 - r)), Math.sin(a) * 0.033 * k, Math.cos(a) * 0.019 * k]; }, 12, 5, 0.004, { one: true }), s * 24);
        skin(m, [[-0.03, -0.047, 0.07, 0.003, 0.003], [-0.014, -0.039, 0.083, 0.008, 0.008], [0, -0.0365, 0.086, 0.0075, 0.007], [0.014, -0.039, 0.083, 0.008, 0.008], [0.03, -0.047, 0.07, 0.003, 0.003]], 8, 8);
        if (!far) { m.mat('brass', '#3c3326', { touch: 0.5 }); for (const s of [-1, 1]) { m.at([s * 0.029, 0.013, 0.085], () => m.tube(Array.from({ length: 16 }, (_, i): P3 => { const a = (i / 16) * TAU; return [Math.cos(a) * 0.0195, Math.sin(a) * 0.0195, 0]; }), 0.0017, { closed: true, n: 5 }), s * 14); m.tube([[s * 0.048, 0.016, 0.08], [s * 0.072, 0.016, 0.04], [s * 0.075, 0.014, -0.008]], 0.0016, { n: 5 }); } m.tube([[-0.01, 0.018, 0.089], [0, 0.0215, 0.092], [0.01, 0.018, 0.089]], 0.0016, { n: 5 }); }
      });
    }, 0, 6);
  });
}
/** Plate of dark granite on a wall (looks to +z, its back at z = 0): studs and lines of lettering too fine to read. */
function plaque(m: Model): void {
  m.mat('stone', '#2b2b2d', { touch: 0.2 }).at([0, 0, 0], () => m.box(0, 0, 0.014, 0.62, 0.32, 0.028, { r: 0.004 }));
  m.mat('brass', '#b09a5c'); for (const x of [-0.285, 0.285]) for (const y of [-0.135, 0.135]) m.at([x, y, 0.028], () => m.lathe([[0.009, 0], [0.008, 0.004], [0, 0.006]], 8), 0, 90);
  for (let i = 0; i < 6; i++) { const w = [0.34, 0.5, 0.47, 0.5, 0.44, 0.22][i]; m.box(0, 0.098 - i * 0.037, 0.0285, w, i ? 0.008 : 0.016, 0.0012); }
}

export const FIGURES: Record<string, (m: Model, a: number[]) => void> = { statue_gandhi: gandhi, plaque_wall: plaque };
