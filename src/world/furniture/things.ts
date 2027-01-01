import { getMaterialDetail } from '../materials';
import { curve, lerp, rrect, type Kind, type Model, type P2, type P3 } from './mesh';
import { glide, loft, screw } from './parts';

/**
 * More of the furniture kit (models.ts has the rules: origin on the floor or the table top, who uses it looks to +z, or faces
 * it from +z when it is a machine): café and bar, the hackathon room, the opera's stage and back rooms.
 */
const TAU = Math.PI * 2, BLACK = '#1b1c1e', INOX = '#b3b7ba';
/** Deterministic odds, the same near and far. */
const odd = (i: number, k = 0): number => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------------------------------------ chairs
/** Black mesh chair on a cantilever frame: back flared to the top, arms of the same tube. */
function taskChair(m: Model): void {
  const arm = (s: number): P3[] => [[s, 0.67, -0.235], [s, 0.68, -0.18], [s, 0.665, 0.12], [s, 0.62, 0.2], [s, 0.5, 0.222], [s, 0.06, 0.238], [s, 0.0135, 0.2], [s, 0.0135, -0.21]];
  m.mat('paint', '#33363a').tube([...arm(0.245), [0.235, 0.0135, -0.24], [-0.235, 0.0135, -0.24], ...arm(-0.245).reverse()], 0.0125, { bend: 0.05, touch: 0.4 });
  for (const s of [-1, 1]) { m.tube([[s * 0.245, 0.402, 0.226], [s * 0.212, 0.404, 0.1], [s * 0.212, 0.41, -0.2], [s * 0.2, 0.52, -0.222], [s * 0.198, 0.66, -0.24]], 0.0105, { bend: 0.04, n: 7 }); m.tube([[s * 0.198, 0.62, -0.235], [s * 0.245, 0.64, -0.235]], 0.01, { n: 6 }); }
  for (const z of [-0.14, 0.1]) m.tube([[-0.212, 0.405, z], [0.212, 0.405, z]], 0.009, { cap: false, n: 6 });
  m.mat('cloth', BLACK, { tint: true }); m.cushion(0, 0.446, 0.02, 0.44, 0.056, 0.45, 0.026, 0.014, { touch: (x, z) => 0.92 - 1.3 * Math.hypot(x, z) });
  // the back: a net held by a moulded rim
  const B = (u: number, v: number, o = 0): P3 => { const x = u * 2 - 1, w = 0.195 + 0.045 * v * v; return [-x * w, 0.5 + 0.44 * v + 0.014 * x * x * v, -0.2 - 0.075 * v + 0.05 * x * x + o]; };
  m.mat('cloth', '#26282b').sheet((u, v) => B(u, v), 10, 8, 0.004, { su: 0.42, sv: 0.45, touch: (_u, v) => 0.5 + 0.3 * v });
  const rim: P3[] = []; for (let i = 0; i <= 6; i++) rim.push(B(i / 6, 0)); for (let i = 1; i <= 5; i++) rim.push(B(1, i / 5)); for (let i = 5; i >= 0; i--) rim.push(B(i / 6, 1)); for (let i = 4; i > 0; i--) rim.push(B(0, i / 5));
  m.mat('plastic', BLACK).tube(rim, 0.0125, { closed: true, n: 7, touch: 0.65 }); m.box(0, 0.62, -0.228, 0.38, 0.05, 0.012, { r: 0.004 });
  for (const s of [-1, 1]) m.at([s * 0.245, 0.69, -0.04], () => m.plate(rrect(0.052, 0.27, 0.022, 4), -0.012, 0.011, { r: 0.006, touch: () => 0.92 }), 0, 2.5);
  for (const s of [-1, 1]) for (const z of [0.16, -0.17]) { m.mat('rubber', '#111').box(s * 0.245, 0.006, z, 0.03, 0.012, 0.05, { r: 0.002 }); }
}
/** Bar chair of the same family: four splayed legs, foot ring, a low moulded back. */
function highChair(m: Model): void {
  const q = (h: number): number => 0.165 + (0.74 - h) * 0.12;
  m.mat('paint', '#33363a');
  for (const a of [-1, 1]) for (const b of [-1, 1]) { m.mat('paint', '#33363a').tube([[a * 0.11, 0.738, b * 0.11], [a * 0.166, 0.735, b * 0.166], [a * q(0), 0.012, b * q(0)]], 0.0125, { bend: 0.02 }); glide(m, a * q(0), b * q(0)); }
  const r = q(0.27); m.mat('paint', '#33363a', { touch: 0.1 }).tube([[r, 0.27, r], [-r, 0.27, r], [-r, 0.27, -r], [r, 0.27, -r]], 0.009, { closed: true, bend: 0.03, n: 7 });
  m.mat('steel', '#4b5157').box(0, 0.744, 0, 0.26, 0.008, 0.26, { r: 0.002 });
  const S = [[0.215, 0.735, 0.19], [0.2, 0.757, 0.198], [0.1, 0.766, 0.206], [-0.02, 0.757, 0.208], [-0.13, 0.765, 0.206], [-0.185, 0.805, 0.204], [-0.212, 0.9, 0.205], [-0.235, 1.04, 0.2], [-0.243, 1.085, 0.16]];
  m.mat('plastic', '#1f2023', { tint: true }).sheet((u, v) => { const x = u * 2 - 1, [z, y, w] = curve(S, v), k = Math.abs(x) ** 3, b = Math.min(1, Math.max(0, (v - 0.5) / 0.25)); return [-x * w, y + k * 0.018 * (1 - b), z + k * 0.03 * b]; }, 12, 18, 0.007, { su: 0.42, sv: 0.75, touch: (u, v) => (v < 0.55 ? 0.62 + 0.25 * (1 - Math.abs(u - 0.5) * 2) : 0.5 + 0.3 * v) });
}
/** Bean bag: a soft drop of six panels that leans back, dented where one sits. */
function beanBag(m: Model): void {
  const P = (u: number, v: number, o = 0): P3 => {
    const q = u * TAU, t = v ** 0.92 * Math.PI, c = Math.cos(q), s = Math.sin(q), w = Math.sin(Math.min(t, Math.PI * 0.985)), y0 = 0.86 * (1 - Math.cos(t)) / 2, r = 0.45 * w ** 0.6 * (1 - 0.42 * v * v) + o;
    const f = 1 - 0.03 * Math.abs(Math.cos(q * 3)) ** 10 * w + 0.016 * Math.sin(q * 7 + v * 6) * v + 0.011 * Math.sin(q * 13 - v * 11) * v;
    const x = s * r * f, hi = Math.max(0, y0 - 0.25), z = c * r * f - hi * 0.42, sit = Math.exp(-((x / 0.25) ** 2 + ((z - 0.1) / 0.19) ** 2)), sag = sit * Math.max(0, y0 - 0.26);
    return [x * (1 + 0.16 * sit), Math.max(0.004, y0 - sag * 0.8 + 0.007 * Math.sin(x * 40) * sit - 0.05 * hi), z + sag * 0.12];
  };
  m.mat('cloth', '#c4562a', { tint: true }).sheet((u, v) => P(u, v), 60, 26, 0.004, { su: 2.6, sv: 1.2, touch: (u, v) => 0.45 + (v > 0.5 && (u < 0.15 || u > 0.85) ? 0.45 : 0) - 0.3 * Math.max(0, 0.25 - v) });
  if (!m.lod) for (let k = 0; k < 6; k++) { const u = (k + 0.5) / 6; m.tube(Array.from({ length: 20 }, (_, i) => P(u, 0.06 + (i / 19) * 0.9, 0.001)), 0.0035, { n: 5, cap: false }); }
  const t = P(0.5, 0.97); m.tube([[t[0] - 0.035, t[1] - 0.01, t[2]], [t[0] - 0.03, t[1] + 0.05, t[2] - 0.01], [t[0] + 0.03, t[1] + 0.05, t[2] - 0.01], [t[0] + 0.035, t[1] - 0.01, t[2]]], 0.008, { bend: 0.025, n: 6, touch: 0.9 });
}
/** Speaker's chair of the stage: bent tube in old gold, buttoned pads in dark blue. */
function goldChair(m: Model): void {
  const G = '#b2915a', C = '#22305e';
  m.mat('steel', G);
  for (const s of [-1, 1]) {
    m.mat('steel', G).tube([[s * 0.2, 0.012, -0.262], [s * 0.205, 0.44, -0.215], [s * 0.205, 0.62, -0.235], [s * 0.198, 0.9, -0.3], [0, 0.915, -0.303]], 0.0125, { bend: 0.06, touch: (t) => 0.45 + 0.45 * t });
    m.tube([[s * 0.215, 0.012, 0.235], [s * 0.215, 0.42, 0.2], [s * 0.205, 0.425, -0.21]], 0.0125, { bend: 0.04 }); m.tube([[s * 0.215, 0.2, 0.217], [s * 0.203, 0.2, -0.238]], 0.007, { n: 6, cap: false, touch: 0.2 });
    glide(m, s * 0.2, -0.263); glide(m, s * 0.215, 0.236);
  }
  m.mat('steel', G); for (const [z, h] of [[0.205, 0.36], [-0.222, 0.36]]) m.tube([[-0.21, h, z], [0.21, h, z]], 0.008, { n: 6, cap: false });
  m.mat('wood', '#4a3320').box(0, 0.437, 0.01, 0.41, 0.012, 0.42, { r: 0.004 });
  m.mat('cloth', C, { tint: true }).cushion(0, 0.468, 0.015, 0.44, 0.056, 0.45, 0.026, 0.024, { touch: (x, z) => 0.95 - 1.4 * Math.hypot(x, z) });
  const B = (u: number, v: number): P3 => { const x = u * 2 - 1, d = [[-0.5, 0.5], [0.5, 0.5], [0, 0.22], [0, 0.78]].reduce((a, [p, q]) => Math.max(a, Math.exp(-(((x - p) / 0.16) ** 2 + ((v - q) / 0.13) ** 2))), 0); return [-x * (0.196 - 0.012 * v), 0.53 + 0.33 * v + 0.02 * (1 - x * x) * v, -0.222 - 0.06 * v + 0.03 * x * x + 0.018 * (1 - x ** 4) * (1 - (2 * v - 1) ** 4) - 0.012 * d]; };
  m.sheet(B, 16, 14, 0.026, { su: 0.4, sv: 0.34, touch: (_u, v) => 0.5 + 0.3 * v });
  if (!m.lod) for (const [u, v] of [[0.25, 0.5], [0.75, 0.5], [0.5, 0.22], [0.5, 0.78]]) { const p = B(u, v); m.at([p[0], p[1], p[2] + 0.012], () => m.lathe([[0.009, 0], [0.007, 0.004], [0, 0.005]], 10), 0, 90); }
}

// ------------------------------------------------------------------------------------------------ café
/** Two-group espresso machine, 0.78 wide on a worktop: the barista's side looks to +z, cups warm on its top. */
function espresso(m: Model): void {
  const L = 0.78, RED = '#8f2a22', hl = L / 2;
  for (const s of [-1, 1]) for (const z of [-0.16, 0.16]) m.mat('rubber', '#161616').at([s * (hl - 0.07), 0, z], () => m.lathe([[0.022, 0], [0.022, 0.012], [0.014, 0.016], [0.014, 0.034]], 12));
  // base with the drip tray, its bars, the body over it in one bent sheet
  m.mat('steel', INOX).box(0, 0.06, -0.01, L - 0.03, 0.052, 0.42, { r: 0.006, grain: 'x' }); m.mat('plastic', '#101113').box(0, 0.084, 0.07, L - 0.09, 0.008, 0.25, { r: 0.002 });
  m.mat('steel', INOX, { touch: 0.7 }); if (!m.lod) for (let i = 0; i < 24; i++) m.box(-hl + 0.07 + i * (L - 0.14) / 23, 0.092, 0.07, 0.009, 0.006, 0.244, { r: 0.001 }); else m.box(0, 0.09, 0.07, L - 0.1, 0.006, 0.24, { r: 0.001 });
  const sec: P2[] = [[-0.2, 0.08], [-0.215, 0.3], [-0.19, 0.42], [-0.15, 0.455], [0.1, 0.462], [0.16, 0.445], [0.19, 0.405], [0.185, 0.345], [0.15, 0.315], [-0.02, 0.3], [-0.04, 0.27], [-0.045, 0.08]];
  m.mat('steel', INOX, { touch: 0.6 }).sweep(sec.map(([z, y]) => [-z, y] as P2), [[-hl + 0.02, 0, 0], [hl - 0.02, 0, 0]], { r: 0.003 });
  m.mat('paint', RED, { tint: true }); for (const s of [-1, 1]) m.at([s * (hl - 0.006), 0, 0], () => m.plate([[0.03, -0.215], [0.3, -0.235], [0.43, -0.212], [0.478, -0.16], [0.488, 0.1], [0.47, 0.175], [0.41, 0.21], [0.33, 0.205], [0.25, 0.12], [0.12, 0.11], [0.085, 0.2], [0.03, 0.205]], -0.013, 0.013, { r: 0.005, touch: () => 0.55 }), 0, 0, 90);
  m.mat('plastic', '#141517').box(0, 0.378, 0.191, 0.56, 0.055, 0.008, { r: 0.003 }); m.mat('gloss', '#1d2a33').box(0, 0.378, 0.1955, 0.1, 0.03, 0.002, { r: 0 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.mat('steel', '#c9ccce', { touch: 0.9 }).at([s * (0.1 + i * 0.042), 0.378, 0.194], () => m.lathe([[0.011, 0], [0.011, 0.004], [0.008, 0.006], [0, 0.006]], 12), 0, 90);
  // groups with their filter holders
  for (const s of [-1, 1]) m.at([s * 0.185, 0, 0.085], () => {
    m.mat('chrome', '#d5d8da'); m.lathe([[0.03, 0.315], [0.042, 0.305], [0.044, 0.262], [0.04, 0.255]], 22); m.lathe([[0, 0.205], [0.02, 0.206], [0.033, 0.216], [0.036, 0.236], [0.037, 0.256], [0.03, 0.258]], 20, { touch: 0.8 });
    for (const e of [-1, 1]) m.tube([[0, 0.212, 0], [e * 0.012, 0.196, 0.004], [e * 0.013, 0.178, 0.004]], 0.006, { bend: 0.01, n: 7 });
    m.at([0, 0.242, 0.03], () => { m.mat('chrome', '#d5d8da').tube([[0, 0, 0], [0, 0, 0.045]], 0.0085, { n: 9 }); m.mat('plastic', '#141517', { touch: 0.95 }).lathe([[0.01, 0.04], [0.0135, 0.05], [0.0125, 0.09], [0.0155, 0.15], [0.013, 0.166], [0, 0.17]], 12); }, s * -7 + 4, 84);
  });
  // steam wands and their knobs
  for (const s of [-1, 1]) { m.mat('chrome', '#d5d8da').tube([[s * 0.325, 0.33, 0.13], [s * 0.33, 0.31, 0.185], [s * 0.335, 0.2, 0.205], [s * 0.34, 0.125, 0.19]], 0.0055, { bend: 0.03, n: 7 }); m.mat('plastic', '#141517', { touch: 0.9 }).at([s * 0.325, 0.4, 0.19], () => m.lathe([[0.01, 0], [0.019, 0.006], [0.02, 0.022], [0.016, 0.028], [0, 0.028]], 14), 0, 75); m.mat('rubber', '#161616').tube([[s * 0.333, 0.25, 0.196], [s * 0.3365, 0.18, 0.204]], 0.0085, { n: 8 }); }
  m.mat('gloss', '#e8e6de').at([0, 0.335, 0.168], () => m.lathe([[0.024, 0], [0.024, 0.006], [0, 0.007]], 18), 0, 72);
  // rail round the top, warm cups upside up
  m.mat('chrome', '#d5d8da').tube([[-hl + 0.06, 0.505, 0.12], [-hl + 0.06, 0.505, -0.16], [hl - 0.06, 0.505, -0.16], [hl - 0.06, 0.505, 0.12]], 0.005, { bend: 0.03, n: 6 }); for (const s of [-1, 1]) for (const z of [0.1, -0.15]) m.tube([[s * (hl - 0.06), 0.46, z], [s * (hl - 0.06), 0.505, z]], 0.004, { n: 6 });
  for (let i = 0; i < (m.lod ? 5 : 9); i++) m.at([-0.26 + (i % 5) * 0.112 + odd(i) * 0.02, 0.462, -0.085 + Math.floor(i / 5) * 0.1 + odd(i, 1) * 0.015], () => cupShape(m), odd(i, 2) * 360);
}
/** Small cup of white china. */
function cupShape(m: Model): void {
  m.mat('gloss', '#e9e7e0').lathe([[0.019, 0], [0.021, 0.003], [0.033, 0.022], [0.038, 0.05], [0.038, 0.054], [0.035, 0.052], [0.03, 0.022], [0, 0.008]], 16);
  m.tube([[0.035, 0.044, 0], [0.056, 0.042, 0], [0.056, 0.022, 0], [0.031, 0.016, 0]], 0.0036, { bend: 0.01, n: 5 });
}
/** Coffee grinder with a hopper of beans. */
function grinder(m: Model): void {
  m.mat('plastic', '#1c1d20', { tint: true }).plate(rrect(0.17, 0.25, 0.04, 5), 0, 0.03, { r: 0.008 });
  m.at([0, 0, -0.03], () => { m.plate(rrect(0.15, 0.17, 0.045, 5), 0.03, 0.31, { r: 0.012, touch: () => 0.5 }); m.mat('chrome', '#c9ccce').lathe([[0.062, 0.312], [0.064, 0.318], [0.064, 0.33], [0.05, 0.334]], 22);
    m.mat('gloss', '#3b2415').lathe([[0.045, 0.334], [0.05, 0.35], [0.088, 0.43], [0.09, 0.47], [0.09, 0.505]], 24); m.mat('plastic', '#1c1d20').lathe([[0.094, 0.503], [0.095, 0.52], [0.08, 0.527], [0, 0.53]], 24); });
  m.mat('plastic', '#141517').box(0, 0.235, 0.075, 0.075, 0.07, 0.06, { r: 0.01 }); m.mat('chrome', '#c9ccce'); m.lathe([[0, 0]], 3); for (const s of [-1, 1]) m.bar([s * 0.028, 0.15, 0.05], [s * 0.028, 0.15, 0.115], 0.008, 0.008, { r: 0.002 });
  m.mat('gloss', '#21303a').box(0, 0.28, 0.0565, 0.06, 0.026, 0.004, { r: 0.001 }); m.mat('steel', '#c9ccce', { touch: 0.9 }).at([0.05, 0.1, 0.055], () => m.lathe([[0.013, 0], [0.012, 0.006], [0, 0.007]], 12), 0, 90);
  m.mat('clay', '#3a2417').lathe([[0.04, 0.0305], [0.012, 0.037], [0, 0.038]], 10);
}
/** Kettle with a thin curved spout. */
function kettle(m: Model): void {
  m.mat('chrome', '#c4c8ca').lathe([[0, 0], [0.088, 0], [0.095, 0.008], [0.09, 0.05], [0.07, 0.12], [0.06, 0.14], [0.058, 0.146]], 26); m.lathe([[0.06, 0.144], [0.05, 0.154], [0.014, 0.158]], 22); m.mat('plastic', '#17181a', { touch: 0.9 }).lathe([[0.008, 0.157], [0.014, 0.166], [0.015, 0.178], [0, 0.183]], 14);
  m.mat('chrome', '#c4c8ca').tube([[0.07, 0.035, 0], [0.13, 0.04, 0], [0.135, 0.1, 0], [0.155, 0.155, 0], [0.19, 0.16, 0]], 0.0085, { bend: 0.03, n: 8, taper: 0.6 });
  m.mat('plastic', '#17181a', { touch: 0.9 }).tube([[-0.06, 0.13, 0], [-0.125, 0.15, 0], [-0.135, 0.06, 0], [-0.115, 0.035, 0]], 0.01, { bend: 0.03, n: 8 });
}
/** Paper cup with a lid and a sleeve; `n` > 1: a stack of empty ones, mouth down. */
function paperCup(m: Model, n = 1): void {
  if (n <= 1) {
    m.mat('lam', '#ece8dd').lathe([[0.0275, 0], [0.028, 0.002], [0.039, 0.098], [0.0405, 0.1]], 20); m.mat('ply', '#8c6a48', { tint: true }).lathe([[0.0312, 0.026], [0.0322, 0.026], [0.0378, 0.074], [0.0368, 0.074]], 20);
    m.mat('plastic', '#1e1f22').lathe([[0.0425, 0.096], [0.043, 0.102], [0.039, 0.108], [0.037, 0.114], [0.034, 0.1145], [0.031, 0.109], [0, 0.1085]], 20); return;
  }
  m.mat('lam', '#ece8dd'); const g = m.lod ? Math.min(3, n) : n;
  for (let i = 0; i < g; i++) m.at([Math.sin(i * 1.7) * 0.0008, (i * 0.014 * n) / g, 0], () => m.lathe([[0.0405, 0], [0.0415, 0.003], [0.0402, 0.0062], [0.039, 0.006], ...(i === g - 1 ? [[0.028, 0.098], [0.0265, 0.1], [0.025, 0.094], [0, 0.093]] as P2[] : [[0.0376, 0.016]] as P2[])], 18));
}
/** Till: a tablet on a stand over the cash drawer, the card reader beside it. The seller stands at +z. */
function till(m: Model): void {
  m.mat('paint', '#1f2124').box(0, 0.045, 0, 0.36, 0.085, 0.34, { r: 0.005 }); m.box(0, 0.045, 0.168, 0.345, 0.06, 0.008, { r: 0.003, touch: 0.7 }); m.mat('steel', INOX).at([0.1, 0.05, 0.173], () => m.lathe([[0.011, 0], [0.01, 0.003], [0, 0.003]], 12), 0, 90);
  m.mat('plastic', '#2b2d31').plate(rrect(0.14, 0.13, 0.03), 0.088, 0.098, { r: 0.003 }); m.bar([0, 0.095, -0.03], [0, 0.2, -0.055], 0.05, 0.014, { r: 0.004 }, [0, 0, 1]);
  m.at([0, 0.215, -0.03], () => { m.mat('plastic', '#17181b').box(0, 0, 0, 0.265, 0.19, 0.014, { r: 0.005 }); m.mat('gloss', '#101418').box(0, 0, 0.0072, 0.245, 0.17, 0.002, { r: 0 }); }, 0, -24);
  m.at([0.235, 0, 0.02], () => { m.mat('plastic', '#24262a').box(0, 0.03, 0, 0.08, 0.035, 0.16, { r: 0.008 }); m.mat('gloss', '#8fa59a').box(0, 0.0482, -0.038, 0.058, 0.002, 0.045, { r: 0 }); m.mat('keys', '#3a3d42', { touch: 0.9 }).box(0, 0.048, 0.033, 0.057, 0.003, 0.076, { r: 0.001 }); }, 12, -6);
}
/** Jar with a screw lid. */
function jar(m: Model): void {
  m.mat('gloss', '#b07a3e', { tint: true }).lathe([[0, 0], [0.056, 0], [0.062, 0.006], [0.063, 0.115], [0.056, 0.132], [0.048, 0.137], [0.048, 0.143]], 24); m.mat('plastic', '#a83a32').lathe([[0.054, 0.14], [0.055, 0.166], [0.051, 0.171], [0, 0.172]], 24); m.mat('lam', '#e7e0cc').lathe([[0.0636, 0.04], [0.064, 0.042], [0.064, 0.088], [0.0636, 0.09]], 24);
}
/** Plate with what is left of the cakes: `k` 0 muffins, 1 slices of cake, 2 puffs, 3 rings, 4 croissants. */
function cakes(m: Model, k = 0, seed = 1, n = 3): void {
  m.mat('gloss', '#ece9e1').lathe([[0, 0], [0.07, 0], [0.074, 0.004], [0.128, 0.013], [0.13, 0.0165], [0.125, 0.0165], [0.072, 0.0075], [0, 0.007]], 30);
  const D = '#b9793a', bake = (hex: string): Model => m.mat('clay', hex);
  for (let i = 0; i < n; i++) {
    if (n > 2 && odd(seed, i) < 0.22) { if (!m.lod) for (let c = 0; c < 4; c++) bake(D).box(Math.cos(i * 2.1) * 0.05 + odd(c, seed) * 0.03, 0.01, Math.sin(i * 2.1) * 0.05 + odd(c, seed + 3) * 0.03, 0.005, 0.004, 0.004, { r: 0.001 }); continue; }
    const a = (i / n) * TAU + odd(seed, 9) * 2, r = n > 1 ? 0.063 : 0;
    m.at([Math.cos(a) * r, 0.009, Math.sin(a) * r], () => {
      if (k === 0) { m.mat('ply', '#7a5335').lathe([[0.022, 0], [0.032, 0.034]], m.lod ? 10 : 22); bake(i & 1 ? '#5a3520' : D).lathe([[0.03, 0.033], [0.039, 0.036], [0.04, 0.045], [0.032, 0.06], [0.014, 0.068], [0, 0.069]], 16); if (!m.lod) for (let c = 0; c < 7; c++) m.at([Math.cos(c * 2.4) * 0.007 * Math.sqrt(c + 1) , 0.062 - c * 0.0017, Math.sin(c * 2.4) * 0.007 * Math.sqrt(c + 1)], () => m.mat('gloss', '#2a1710').lathe([[0.004, 0], [0.0025, 0.005], [0, 0.006]], 6)); }
      else if (k === 1) { const P = (y0: number, y1: number, hex: string, kind: Kind, g = 0): void => { m.mat(kind, hex).plate([[0.05 + g, -0.0], [-0.042, 0.034 + g], [-0.05 - g, 0.03 + g], [-0.05 - g, -0.03 - g], [-0.042, -0.034 - g]], y0, y1, { r: 0.002 }); }, [c0, c1] = [['#5b3321', '#efe3cc'], ['#d9b06a', '#b6443c'], ['#8f2f2a', '#f0ece2']][(seed + i) % 3]; P(0, 0.02, c0, 'clay'); P(0.02, 0.026, c1, 'plastic'); P(0.026, 0.046, c0, 'clay'); P(0.046, 0.056, c1, 'plastic', 0.0012); m.at([-0.025, 0.056, 0], () => m.mat('gloss', '#a3242a').lathe([[0.006, 0], [0.009, 0.006], [0.006, 0.014], [0, 0.016]], 10)); }
      else if (k === 2) for (let c = 0; c < (m.lod ? 2 : 5); c++) { const s = 1 - Math.abs(c - 2) * 0.05, q = m.lod ? 2.5 : 1; bake(c % 2 ? '#a5672c' : '#c98d47').box(odd(c, i) * 0.003, 0.004 + c * 0.0062 * q, 0, 0.088 * s, 0.0054 * q, 0.056 * s, { r: 0.002 }); }
      else if (k === 3) { const ring: P3[] = Array.from({ length: m.lod ? 9 : 18 }, (_, j) => [Math.cos(j / (m.lod ? 9 : 18) * TAU) * 0.026, 0.014, Math.sin(j / (m.lod ? 9 : 18) * TAU) * 0.026]); bake('#c58a48').tube(ring, 0.0145, { closed: true, n: 10 }); m.mat('gloss', i & 1 ? '#3a1f14' : '#d8838c').tube(ring.map(([x, , z]) => [x, 0.0185, z]), 0.0125, { closed: true, n: 9 }); }
      else { const N = 11; for (let j = 0; j < (m.lod ? 5 : N); j++) { const t = (j / ((m.lod ? 5 : N) - 1)) * 2 - 1, rr = 0.0195 * Math.sqrt(1 - 0.86 * t * t), b = t * 1.15; m.at([Math.sin(b) * 0.048, 0.002, (1 - Math.cos(b)) * 0.05 - 0.01], () => m.at([0, rr, 0], () => bake(j % 2 ? '#a8692f' : '#c98d47').lathe([[rr * 0.84, -0.007], [rr, -0.004], [rr, 0.004], [rr * 0.84, 0.007]], 10), 0, 0, 90), (-b * 180) / Math.PI); } }
    }, -(a * 180) / Math.PI + 90 * odd(seed, i + 5));
  }
}
/** Small bottle; `k` 0 soft drink, 1 syrup with a pourer, 2 water. */
function bottle(m: Model, k = 0): void {
  m.mat('gloss', ['#3a1a12', '#7d4a1e', '#a9c4cc'][k] ?? '#3a1a12', { tint: k === 0 });
  if (k === 1) { m.lathe([[0, 0], [0.034, 0], [0.037, 0.004], [0.037, 0.18], [0.03, 0.2], [0.015, 0.215], [0.014, 0.245]], 20); m.mat('plastic', '#17181a').lathe([[0.017, 0.243], [0.017, 0.26], [0.008, 0.268]], 12); m.mat('steel', INOX).tube([[0, 0.262, 0], [0, 0.285, 0], [0.018, 0.305, 0]], 0.0035, { bend: 0.01, n: 6 }); m.mat('lam', '#e7dfca', { tint: true }).lathe([[0.0375, 0.05], [0.038, 0.052], [0.038, 0.14], [0.0375, 0.142]], 20); return; }
  m.lathe([[0, 0], [0.026, 0], [0.0295, 0.004], [0.0295, 0.05], [0.027, 0.065], [0.0295, 0.085], [0.0285, 0.11], [0.018, 0.142], [0.0125, 0.16], [0.012, 0.182]], 18); m.mat('lam', k ? '#3a6ea5' : '#e9e4d8').lathe([[0.0299, 0.088], [0.0302, 0.089], [0.0294, 0.108], [0.029, 0.109]], 18); m.mat(k ? 'plastic' : 'chrome', k ? '#2d63a8' : '#c8ab58').lathe([[0.0145, 0.178], [0.0145, 0.188], [0.011, 0.192], [0, 0.192]], 14);
}
/** Round table to stand at, `h` high, on a steel foot; low ones (h < 0.9) serve chairs. */
function roundTable(m: Model, r = 0.36, h = 1.07, top = '#5b4634'): void {
  m.mat('steel', INOX, { touch: 0.15 }).lathe([[0, 0], [r * 0.7, 0], [r * 0.71, 0.006], [r * 0.66, 0.014], [0.06, 0.026], [0.034, 0.05], [0.03, 0.07]], 36); m.mat('steel', INOX).lathe([[0.03, 0.06], [0.03, h - 0.07], [0.045, h - 0.045]], 20); m.mat('paint', '#1d1e20').lathe([[0.02, h - 0.047], [0.13, h - 0.044], [0.13, h - 0.036]], 20);
  const n = 40, c = (q: number): P2[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * q, Math.sin((i / n) * TAU) * q]);
  m.mat('wood', top, { tint: true }).plate(c(r), h - 0.036, h, { r: 0.007, touch: (x, z) => 0.5 + 0.45 * (Math.hypot(x, z) / r) ** 2 });
}
/** Litter bin: tapering brown body, a collar over the bag, grey dome with a push flap to +z. */
function domeBin(m: Model): void {
  m.mat('plastic', '#4a3326', { tint: true }).lathe([[0, 0], [0.16, 0], [0.17, 0.008], [0.173, 0.05], [0.212, 0.645], [0.218, 0.655]], 32, { touch: 0.35 }); for (const y of [0.2, 0.42]) m.lathe([[0.173 + 0.0655 * y, y - 0.006], [0.178 + 0.0655 * y, y], [0.174 + 0.0655 * y, y + 0.006]], 32);
  m.mat('plastic', '#8fa2a0').sheet((u, v) => { const a = -u * TAU, r = 0.2205 + 0.004 * Math.sin(a * 9) * v + 0.003 * Math.sin(a * 23 + 1) * v; return [Math.cos(a) * r, 0.66 - 0.05 * v - 0.012 * Math.sin(a * 5) * v, Math.sin(a) * r]; }, 48, 3, 0.002, { su: 1.4, sv: 0.06 });
  m.mat('plastic', '#9aa0a2'); m.lathe([[0.224, 0.655], [0.228, 0.66], [0.228, 0.69], [0.22, 0.7], [0.214, 0.76], [0.19, 0.84], [0.14, 0.9], [0.07, 0.935], [0, 0.944]], 32, { touch: 0.6 });
  const F = (u: number, v: number, o: number): P3 => { const a = (u - 0.5) * 1.15, t = lerp(0.12, 0.78, v), r = 0.22 * Math.cos(t) ** 0.8 + o; return [Math.sin(a) * r, 0.7 + Math.sin(t) * 0.235, Math.cos(a) * r]; };
  m.mat('plastic', '#4f5557').sheet((u, v) => F(u, v, 0.006), 10, 6, 0.008, { su: 0.24, sv: 0.16, touch: () => 0.95 });
}
/** `n` lever-arch files standing in a row, backs to +z, 7.5 cm each; the last one leans. */
function files(m: Model, n = 5, seed = 1): void {
  const C = ['#39404a', '#7d2a24', '#39404a', '#2f4a6b', '#4b4f54', '#5d6a3c'], w = 0.0745;
  for (let i = 0; i < n; i++) m.at([(i - (n - 1) / 2) * w, 0, (odd(i, seed) - 0.5) * 0.022], () => {
    const h = 0.315; m.mat('lam', C[Math.floor(odd(i, seed + 4) * C.length)]); m.box(0, h / 2, 0.138, 0.07, h, 0.004, { r: 0.0015, grain: 'y' }); for (const s of [-1, 1]) m.box(s * 0.0335, h / 2, 0, 0.003, h, 0.276, { r: 0.001, grain: 'y' });
    m.mat('ply', '#d9d5c8').box(0, h / 2, -0.012, 0.06, h - 0.022, 0.25, { r: 0 }); m.mat('lam', '#e6e2d6').box(0, 0.2, 0.1405, 0.05, 0.13, 0.0012, { r: 0 }); m.mat('chrome', '#b9bcbf').at([0, 0.06, 0.1395], () => m.lathe([[0.013, 0], [0.013, 0.002], [0.0085, 0.002], [0.0085, 0.0005], [0, 0.0005]], 14), 0, 90);
  }, 0, 0, i === n - 1 && n > 2 ? 7 : (odd(i, seed + 8) - 0.5) * 1.4);
}
/** Open plastic crate, `w` along x. */
function crate(m: Model, w = 0.44, d = 0.3, h = 0.18): void {
  m.mat('plastic', '#2c3f8f', { tint: true }); loft(m, (v) => [lerp(w * 0.47, w / 2, v), lerp(d * 0.46, d / 2, v), 0.004 + h * v, 0.03], 2, 32, (v) => 0.35 + 0.4 * v); m.plate(rrect(w * 0.94, d * 0.92, 0.025), 0.002, 0.008, { r: 0.001 });
  const e = (q: number): P3[] => { const o: P3[] = []; for (const [x, z] of rrect(w * q, d * q, 0.03, 3)) o.push([x, h, z]); return o; }; m.tube(e(1.015), 0.0065, { closed: true, n: 6, touch: 0.75 });
  if (!m.lod) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) m.box((i - 2) * w * 0.17, h * 0.45, s * (d * 0.484), 0.008, h * 0.7, 0.006, { r: 0.002 });
}

// ------------------------------------------------------------------------------------------------ hackathon room
/** Steel locker, 0.6 wide, 1.9 high: louvred door to +z with handle, lock and name card. `open` degrees. */
function locker(m: Model, open = 0): void {
  const C = '#7d8a92', w = 0.596, h = 1.9, d = 0.46; m.mat('paint', '#2b2d30').box(0, 0.045, 0, w - 0.02, 0.09, d - 0.05, { r: 0.003, touch: 0.05 });
  m.mat('paint', C, { tint: true }); for (const s of [-1, 1]) m.box(s * (w / 2 - 0.005), h / 2 + 0.04, 0, 0.01, h - 0.09, d - 0.012, { r: 0.003, grain: 'y' }); m.box(0, h - 0.006, 0, w, 0.012, d - 0.012, { r: 0.003 }); m.box(0, 0.096, 0, w - 0.02, 0.01, d - 0.02, { r: 0.002 }); m.box(0, h / 2 + 0.04, -d / 2 + 0.01, w - 0.02, h - 0.1, 0.006, { r: 0 });
  if (open) for (const y of [0.5, 1.5]) m.box(0, y, -0.01, w - 0.024, 0.008, d - 0.04, { r: 0.002 });
  m.at([-w / 2 + 0.012, 0, d / 2 - 0.006], () => m.at([w / 2 - 0.012, 0, 0], () => {
    const dw = w - 0.016, L = (y: number): void => { for (let i = 0; i < 5; i++) m.at([0, y + i * 0.03, 0.0075], () => m.sheet((u, v) => [(0.5 - u) * -0.3 * (1 - 0.05 * v), v * 0.016, 0.0085 * Math.sin(Math.PI * (0.25 + 0.75 * v)) * Math.min(1, Math.min(u, 1 - u) * 14)], 10, 4, 0.0016, { su: 0.3, sv: 0.016 })); };
    m.mat('paint', C, { tint: true }).box(0, h / 2 + 0.04, 0, dw, h - 0.122, 0.014, { r: 0.005, grain: 'y', touch: (x, y) => 0.45 + (x > 0.1 && Math.abs(y) < 0.25 ? 0.45 : 0) + Math.min(0, y * 0.3) });
    if (!m.lod) { L(1.6); L(0.28); m.mat('steel', '#8d9094'); for (const y of [0.4, 1.56]) m.at([-dw / 2 + 0.004, y, 0.006], () => m.lathe([[0.005, 0], [0.005, 0.07]], 8)); }
    m.mat('plastic', BLACK, { touch: 0.95 }).box(dw / 2 - 0.06, 1.02, 0.009, 0.045, 0.13, 0.008, { r: 0.004 }); m.box(dw / 2 - 0.066, 1.02, 0.018, 0.016, 0.09, 0.014, { r: 0.005 }); m.mat('chrome', '#c9ccce').at([dw / 2 - 0.06, 0.93, 0.007], () => m.lathe([[0.011, 0], [0.01, 0.005], [0, 0.0055]], 12), 0, 90);
    m.mat('steel', '#9a9da0').box(0, 1.47, 0.0085, 0.1, 0.045, 0.003, { r: 0.001 }); m.mat('lam', '#ece8dc').box(0, 1.47, 0.0102, 0.088, 0.034, 0.001, { r: 0 });
  }), -open);
}
/** Frame printer: aluminium profiles, bed on rods, print head with its cables, a spool on top, half a skull on the bed. */
function printer3d(m: Model): void {
  const F = '#232529', R = '#c4562a'; m.mat('paint', F);
  for (const s of [-1, 1]) { m.box(s * 0.22, 0.25, 0, 0.022, 0.46, 0.03, { r: 0.003, grain: 'y' }); m.box(s * 0.22, 0.03, 0, 0.022, 0.03, 0.46, { r: 0.003, grain: 'z' }); m.mat('rubber', '#111'); for (const z of [-0.2, 0.2]) m.at([s * 0.22, 0, z], () => m.lathe([[0.016, 0], [0.014, 0.016]], 10)); m.mat('chrome', '#c9ccce').tube([[s * 0.19, 0.03, 0.035], [s * 0.19, 0.47, 0.035]], 0.004, { n: 7 }); m.mat('paint', F); }
  m.box(0, 0.485, 0, 0.462, 0.022, 0.03, { r: 0.003 }); m.box(0, 0.03, -0.215, 0.42, 0.03, 0.022, { r: 0.003 }); m.box(0, 0.03, 0.215, 0.42, 0.03, 0.022, { r: 0.003 });
  m.mat('chrome', '#c9ccce'); for (const x of [-0.09, 0.09]) m.tube([[x, 0.05, -0.21], [x, 0.05, 0.21]], 0.004, { n: 7 }); m.mat('steel', '#8b9093').plate(rrect(0.24, 0.24, 0.01, 2), 0.062, 0.068, { r: 0.001 }); m.mat('gloss', '#3a3d42').plate(rrect(0.228, 0.228, 0.01, 2), 0.068, 0.0715, { r: 0.001 }); for (const x of [-1, 1]) for (const z of [-1, 1]) m.mat('steel', INOX).box(x * 0.1, 0.073, z * 0.112, 0.022, 0.01, 0.012, { r: 0.003 });
  m.mat('chrome', '#c9ccce'); for (const y of [0.255, 0.295]) m.tube([[-0.21, y, 0.035], [0.21, y, 0.035]], 0.004, { n: 7 }); m.mat('plastic', R); for (const s of [-1, 1]) m.box(s * 0.195, 0.275, 0.035, 0.036, 0.075, 0.04, { r: 0.005 }); m.box(0.035, 0.272, 0.05, 0.062, 0.078, 0.05, { r: 0.006 });
  m.mat('plastic', '#17181a').at([0.035, 0.272, 0.076], () => { m.box(0, 0, 0.005, 0.042, 0.042, 0.01, { r: 0.003 }); m.mat('plastic', '#2b2d31').lathe([[0, 0]], 3); }); m.mat('steel', '#c8a85a').at([0.035, 0.2, 0.05], () => m.lathe([[0.0015, 0], [0.006, 0.008], [0.006, 0.016], [0.011, 0.016], [0.011, 0.034]], 12));
  m.mat('rubber', '#1a1a1a').tube([[0.035, 0.31, 0.05], [0.05, 0.43, 0.04], [-0.06, 0.52, 0], [-0.2, 0.4, -0.05], [-0.215, 0.2, -0.04]], 0.006, { bend: 0.08, n: 6 });
  // what it was printing
  m.mat('plastic', '#e8e4d6'); m.at([-0.005, 0.0715, 0.01], () => m.sheet((u, v) => { const a = -u * TAU, y = v * 0.1, r = 0.048 + 0.02 * Math.sin(v * 2.1) + 0.0022 * Math.sin(v * 190) * (m.lod ? 0 : 1), face = Math.max(0, Math.sin(a)) ** 3, eye = Math.exp(-(((v - 0.72) / 0.13) ** 2)) * Math.exp(-(((Math.abs(Math.cos(a)) - 0.42) / 0.16) ** 2)) * (Math.sin(a) > 0 ? 1 : 0); return [Math.cos(a) * r * 0.86, y, Math.sin(a) * (r * 1.08 - 0.008 * face) - 0.02 * eye * Math.sin(a)]; }, m.lod ? 12 : 36, m.lod ? 5 : 26, 0.003, { su: 0.3, sv: 0.1 }));
  m.at([0.14, 0.505, 0], () => { m.mat('plastic', '#17181a').bar([0, -0.01, 0], [0, 0.11, 0], 0.03, 0.012, { r: 0.003 }, [0, 0, 1]); m.at([-0.012, 0.1, 0], () => { m.mat('plastic', '#3d5a80').lathe([[0.028, -0.035], [0.1, -0.035], [0.1, -0.031], [0.07, -0.031]], 28); m.lathe([[0.07, 0.031], [0.1, 0.031], [0.1, 0.035], [0.028, 0.035]], 28); m.mat('plastic', '#e8e4d6').lathe([[0.078, -0.031], [0.08, 0], [0.078, 0.031]], 28); }, 0, 0, 90); });
  m.at([0.16, 0.05, 0.235], () => { m.mat('plastic', '#17181a').box(0, 0, 0, 0.13, 0.06, 0.02, { r: 0.004 }); m.mat('gloss', '#2f5d8c').box(-0.015, 0.002, 0.0105, 0.075, 0.034, 0.002, { r: 0 }); m.mat('plastic', R).at([0.046, 0, 0.01], () => m.lathe([[0.011, 0], [0.01, 0.01], [0, 0.011]], 12), 0, 90); }, 0, -25);
}
/** Cloth lamp shade on its cord: hangs from y = 0, the shade `drop` lower. */
function drumLamp(m: Model, drop = 0.5, r = 0.27, h = 0.2): void {
  m.hung = true; m.mat('plastic', BLACK).lathe([[0, 0], [0.05, 0], [0.048, -0.018], [0.01, -0.026]], 18); m.tube([[0, -0.02, 0], [0, -drop - 0.02, 0]], 0.0035, { n: 5, cap: false });
  m.mat('cloth', '#e4dac2', { tint: true }).sheet((u, v) => { const a = -u * TAU; return [Math.cos(a) * r, -drop - h + h * v, Math.sin(a) * r]; }, m.lod ? 20 : 44, 1, 0.003, { su: r * 6.283, sv: h, touch: () => 0.5 });
  m.mat('steel', '#8d9094'); const ring = (y: number): P3[] => Array.from({ length: m.lod ? 16 : 32 }, (_, i) => [Math.cos((i / (m.lod ? 16 : 32)) * TAU) * r, y, Math.sin((i / (m.lod ? 16 : 32)) * TAU) * r]); m.mat('cloth', '#b9ae94', { tint: true }); m.tube(ring(-drop), 0.004, { closed: true, n: 5 }); m.tube(ring(-drop - h), 0.004, { closed: true, n: 5 });
  m.mat('steel', '#8d9094'); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; m.tube([[0, -drop - 0.015, 0], [Math.cos(a) * r, -drop - 0.004, Math.sin(a) * r]], 0.0025, { n: 4, cap: false }); }
}
/** Loudspeaker on a wall bracket: origin in the middle of its back, looks to +z. */
function speakerBox(m: Model, w = 0.36, h = 0.6, d = 0.26): void {
  m.hung = true; m.mat('paint', '#3a3d41').box(0, 0, 0.008, 0.09, 0.2, 0.014, { r: 0.002 }); m.bar([0, 0, 0.01], [0, 0, 0.08], 0.03, 0.03, { r: 0.004 });
  m.at([0, 0, 0.06], () => { m.mat('plastic', '#17181a').at([0, -h / 2, d / 2], () => m.plate([[-w * 0.36, -d / 2], [w * 0.36, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], 0, h, { r: 0.008 })); m.mat('perf', '#26282b').box(0, 0, d + 0.005, w - 0.03, h - 0.03, 0.014, { r: 0.005 }); m.mat('steel', '#9a9da0').box(0, -h / 2 + 0.045, d + 0.0128, 0.05, 0.012, 0.002, { r: 0 }); }, 0, 9);
}
/** Indoor unit of an air conditioner: origin in the middle of its back, `w` wide, blows to +z. */
function acIndoor(m: Model, w = 0.95, open = 1): void {
  const C = '#e6e5df', h = 0.29; m.hung = true;
  const sec: P2[] = [[0, -h / 2], [0, h / 2], [-0.15, h / 2], [-0.19, h / 2 - 0.02], [-0.205, 0.02], [-0.2, -0.075], [-0.155, -0.125], [-0.09, -h / 2]];
  m.mat('plastic', C).sweep(sec, [[-w / 2 + 0.012, 0, 0], [w / 2 - 0.012, 0, 0]], { r: 0.006 }); for (const s of [-1, 1]) m.at([s * (w / 2 - 0.009), 0, 0], () => m.plate(sec.map(([z, y]) => [y * 1.01, -z * 1.01] as P2), -0.009, 0.009, { r: 0.005 }), 0, 0, 90);
  m.mat('plastic', '#3a3c3f').at([0, -0.118, 0.145], () => m.box(0, 0, 0, w - 0.09, 0.006, 0.075, { r: 0.002 }), 0, 33); if (open) m.mat('plastic', C).at([0, -0.135, 0.175], () => m.box(0, 0, 0, w - 0.1, 0.007, 0.075, { r: 0.003 }), 0, 62);
  m.mat('plastic', '#c4c4bd').box(0, h / 2 + 0.001, 0.085, w - 0.08, 0.004, 0.11, { r: 0.001 }); m.mat('gloss', '#3e5a4c').box(w / 2 - 0.12, -0.05, 0.2035, 0.05, 0.016, 0.002, { r: 0 }); m.mat('rubber', '#dcdbd2').tube([[w / 2 - 0.05, -h / 2 + 0.03, 0.03], [w / 2 - 0.05, -h / 2 - 0.1, 0.03]], 0.022, { n: 9 });
}
/** White board in an aluminium frame with its pen tray: the sheet is at z = 0, y = 0 its middle. */
function whiteBoard(m: Model, w = 2.4, h = 1.2): void {
  m.hung = true; m.mat('gloss', '#e6e7e6').box(0, 0, -0.006, w, h, 0.01, { r: 0 }); m.mat('steel', '#b4b8ba'); for (const s of [-1, 1]) { m.box(0, s * (h / 2 + 0.006), 0.0, w, 0.026, 0.022, { r: 0.005, grain: 'x' }); m.box(s * (w / 2 + 0.006), 0, 0.0, 0.026, h, 0.022, { r: 0.005, grain: 'y' }); }
  m.mat('plastic', '#6b7075'); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * (w / 2 + 0.006), b * (h / 2 + 0.006), 0.001, 0.034, 0.034, 0.026, { r: 0.006 });
  m.mat('steel', '#b4b8ba').at([0, -h / 2 - 0.02, 0], () => { m.box(0, 0, 0.042, w * 0.5, 0.005, 0.075, { r: 0.002 }); m.box(0, 0.007, 0.078, w * 0.5, 0.016, 0.004, { r: 0.002 }); for (const [x, c] of [[-0.3, '#b3262a'], [-0.14, '#1d1e20'], [0.2, '#2a58a6']] as [number, string][]) if (!m.lod) m.at([x * w * 0.6, 0.0105, 0.04], () => { m.mat('plastic', '#e8e8e2').tube([[-0.05, 0, 0], [0.03, 0, 0]], 0.008, { n: 8 }); m.mat('plastic', c).tube([[0.03, 0, 0], [0.065, 0, 0]], 0.0088, { n: 8 }); }, x * 40); m.mat('cloth', '#2c3f6b').box(0.02, 0.015, 0.042, 0.12, 0.024, 0.045, { r: 0.004 }); });
}

// ------------------------------------------------------------------------------------------------ behind the stage
/** Dressing table mirror with bulbs round it: back at z = 0, lower edge at y = 0. */
function lampMirror(m: Model, w = 1.0, h = 0.9): void {
  m.hung = true; m.mat('wood', '#3a2a20', { tint: true }); for (const s of [-1, 1]) { m.box(s * (w / 2 - 0.045), h / 2, 0.018, 0.09, h, 0.034, { r: 0.006, grain: 'y' }); m.box(0, h / 2 + s * (h / 2 - 0.045), 0.018, w - 0.18, 0.09, 0.033, { r: 0.006, grain: 'x' }); }
  m.mat('mirror', '#c3cdd0').box(0, h / 2, 0.012, w - 0.17, h - 0.17, 0.006, { r: 0.001 });
  const B = (x: number, y: number): void => { m.at([x, y, 0.035], () => { m.mat('plastic', '#d9d5c8').lathe([[0.021, 0], [0.02, 0.012], [0.014, 0.014]], 12); m.mat('gloss', '#f3ead4').lathe([[0.012, 0.012], [0.018, 0.024], [0.029, 0.044], [0.03, 0.056], [0.022, 0.074], [0.008, 0.082], [0, 0.083]], 14); }, 0, 90); };
  const n = Math.max(2, Math.round(h / 0.22)), k = Math.max(2, Math.round(w / 0.25)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) B(s * (w / 2 - 0.045), 0.05 + (i * (h - 0.1)) / (n - 1)); for (let i = 1; i < k; i++) B(-w / 2 + 0.045 + (i * (w - 0.09)) / k, h - 0.05);
}
/** Rail on castors with costumes on hangers, `w` wide. */
function clothesRail(m: Model, w = 1.5, n = 7): void {
  m.mat('chrome', '#b9bcbf'); for (const s of [-1, 1]) { m.tube([[s * w / 2, 0.09, -0.24], [s * w / 2, 0.09, 0.24]], 0.0135, { n: 9 }); m.tube([[s * w / 2, 0.09, 0], [s * w / 2, 1.62, 0]], 0.0135, { n: 9 }); for (const z of [-0.23, 0.23]) { m.mat('plastic', BLACK).at([s * w / 2 - 0.011, 0.033, z], () => m.lathe([[0, 0], [0.033, 0], [0.033, 0.022], [0, 0.022]], 16), 0, 0, -90); m.mat('chrome', '#b9bcbf').tube([[s * w / 2, 0.035, z], [s * w / 2, 0.09, z]], 0.006, { n: 6 }); } }
  m.tube([[-w / 2, 1.62, 0], [w / 2, 1.62, 0]], 0.0135, { n: 9, touch: 0.8 }); m.tube([[-w / 2, 0.16, 0], [w / 2, 0.16, 0]], 0.0115, { n: 7 });
  const C = ['#7d2435', '#c6a24a', '#24406b', '#d8d2c4', '#3a5a3c', '#5b2f5f', '#b65a2c', '#1f2023'];
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.14 + ((w - 0.28) * (i + 0.5 * odd(i, 2))) / (n - 0.5), L = 0.7 + 0.55 * odd(i, 3);
    m.at([x, 1.62, 0], () => { m.mat('chrome', '#b9bcbf').tube([[0, 0.012, 0], [0.0, 0.02, 0.014], [0, -0.012, 0.016], [0, -0.05, 0]], 0.002, { bend: 0.008, n: 5 }); m.mat('plastic', '#26282b').tube([[0, -0.1, -0.2], [0, -0.05, 0], [0, -0.1, 0.2]], 0.006, { bend: 0.03, n: 6 });
      m.mat('cloth', C[(i * 3) % C.length]).sheet((u, v) => { const a = -u * TAU, c = Math.cos(a), s = Math.sin(a), wz = (0.215 - 0.02 * Math.sin(v * 3) + 0.05 * v * v) * (v < 0.1 ? 0.35 + 6.5 * v : 1), f = 1 + 0.18 * Math.sin(a * 5 + i) * v + 0.1 * Math.sin(a * 9 - i) * v; return [c * (0.022 + 0.022 * v) * f, -0.062 - 0.04 * Math.abs(s) * (1 - v) - L * v + 0.012 * Math.sin(a * 3 + i), s * wz * (0.94 + 0.06 * f)]; }, m.lod ? 12 : 30, m.lod ? 4 : 10, 0.003, { su: 0.9, sv: L, touch: () => 0.5 }); }, (odd(i, 5) - 0.5) * 34); }
}
/** Mixing desk on a table: channel strips, faders, meters; the operator at −z looks to +z. `light` = a lighting console. */
function console_(m: Model, w = 1.3, light = 0): void {
  const d = 0.62, D = '#232529', n = Math.round(w / 0.062); m.mat('paint', D); const side: P2[] = [[0, -d / 2], [0.05, -d / 2], [0.085, 0.1], [0.19, 0.27], [0.2, 0.3], [0, 0.3]];
  m.sweep([[d / 2, 0.006], [-0.3, 0.006], [-0.29, 0.17], [-0.265, 0.172], [-0.1, 0.075], [d / 2, 0.042]], [[-w / 2 + 0.014, 0, 0], [w / 2 - 0.014, 0, 0]], { r: 0.002 }); m.mat('wood', '#5b4030', { tint: true }); for (const s of [-1, 1]) m.at([s * (w / 2 - 0.009), 0, 0], () => m.plate(side, -0.011, 0.011, { r: 0.004, grain: 'z' }), 0, 0, 90);
  // the sloping field towards the operator: slots and faders, knobs on the raised part
  const slope = (Math.atan2(0.033, d / 2 + 0.1) * 180) / Math.PI;
  m.at([0, 0.0605, -0.105], () => { for (let i = 0; i < n; i++) { const x = -w / 2 + 0.055 + (i * (w - 0.11)) / (n - 1); m.mat('plastic', '#0c0d0e').box(x, 0.0006, -0.055, 0.005, 0.002, 0.17, { r: 0 }); const f = 0.07 - 0.17 * (i % 8 === 7 ? 0.15 : odd(i, 4)); m.mat('plastic', i % 8 === 7 ? '#b3262a' : light ? '#d8d4c8' : '#c9ccce', { touch: 0.9 }).box(x, 0.01, f - 0.045, 0.014, 0.014, 0.026, { r: 0.003 }); if (!m.lod) { m.mat('plastic', ['#3a3d42', '#c8a23a', '#4f7f54'][i % 3]).box(x, 0.003, 0.075, 0.016, 0.006, 0.012, { r: 0.002 }); m.box(x, 0.003, 0.1, 0.016, 0.006, 0.012, { r: 0.002 }); } } }, 0, slope);
  if (light) { for (const s of [-1, 1]) m.at([s * w * 0.24, 0.125, 0.185], () => { m.mat('plastic', '#101113').box(0, 0, 0, w * 0.42, 0.17, 0.014, { r: 0.004 }); m.mat('gloss', '#16242e').box(0, 0, -0.0075, w * 0.39, 0.15, 0.002, { r: 0 }); }, 0, 62); }
  else m.at([0, 0.126, 0.186], () => { for (let i = 0; i < n; i++) { const x = -w / 2 + 0.055 + (i * (w - 0.11)) / (n - 1); for (let j = 0; j < (m.lod ? 2 : 4); j++) { m.mat('plastic', ['#3c6fb0', '#c9ccce', '#b8502c', '#3f8f5a'][j], { touch: 0.9 }); if (m.lod) m.box(x, 0.008, -0.05 + j * 0.06, 0.013, 0.014, 0.013, { r: 0 }); else m.at([x, 0.001, -0.066 + j * 0.036], () => { m.lathe([[0.008, 0], [0.0075, 0.006], [0.0055, 0.007], [0.005, 0.015], [0, 0.016]], 9); }); } } }, 0, -32);
  m.mat('rubber', '#17181a').tube([[w * 0.3, 0.03, 0.3], [w * 0.3, 0.012, 0.37], [w * 0.36, 0.006, 0.42]], 0.007, { bend: 0.03, n: 6 });
  if (!light) { m.mat('chrome', '#9a9da0').tube([[w / 2 - 0.1, 0.17, 0.27], [w / 2 - 0.1, 0.3, 0.24], [w / 2 - 0.16, 0.36, 0.1]], 0.0035, { bend: 0.08, n: 6 }); m.mat('plastic', BLACK).at([w / 2 - 0.16, 0.36, 0.1], () => m.lathe([[0.006, -0.01], [0.013, 0], [0.011, 0.03]], 10), 0, 60); }
}
/** Shelf of steel angles with boards, `w` wide and `h` high, `n` boards: empty (the builder puts things on it). */
function steelShelf(m: Model, w = 1.2, h = 2, n = 4, d = 0.45): void {
  m.mat('paint', '#5b6670', { tint: true }); for (const a of [-1, 1]) for (const b of [-1, 1]) { m.at([a * w / 2, 0, b * d / 2], () => { m.box(-a * 0.018, h / 2, 0, 0.036, h, 0.0025, { r: 0.0008, grain: 'y' }); m.box(0, h / 2, -b * 0.018, 0.0025, h, 0.036, { r: 0.0008, grain: 'y' }); if (!m.lod) for (let i = 1; i < h / 0.13; i++) m.mat('plastic', '#17181a').box(-a * 0.018, i * 0.13, b * 0.0015, 0.008, 0.014, 0.001, { r: 0 }); m.mat('plastic', BLACK).box(-a * 0.016, 0.008, -b * 0.016, 0.042, 0.016, 0.042, { r: 0.003 }); m.mat('paint', '#5b6670', { tint: true }); }); }
  for (let i = 0; i < n; i++) { const y = 0.12 + (i * (h - 0.16)) / (n - 1); m.box(0, y, 0, w - 0.006, 0.004, d - 0.006, { r: 0.001, grain: 'x', touch: (x, _y, z) => 0.55 + 0.3 * Math.cos(x * 3) * (z > 0 ? 1 : 0.5) }); for (const b of [-1, 1]) m.box(0, y - 0.014, b * (d / 2 - 0.004), w - 0.008, 0.03, 0.003, { r: 0.001, grain: 'x' }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.at([a * (w / 2 - 0.018), y - 0.012, b * (d / 2 + 0.001)], () => screw(m, 0, 0, 0, 0.007), 0, b * 90); }
}

/** Seat of the big halls, tipped up: pleated back with a rolled head, crest, its own left side panel with the arm pad (the neighbour brings the right one). Colours: cloth, light head, dark parts, shell, arm, crest. */
export function hallSeat(m: Model, [seat, lt, dk, back, arm, crest]: string[], pitch = 0.56): void {
  const low = !m.lod && getMaterialDetail() === 0, n = m.lod ? 2 : low ? 2 : 6, F = [[-0.05, 0.4, 0.232], [-0.07, 0.49, 0.24], [-0.09, 0.59, 0.243], [-0.108, 0.69, 0.245], [-0.126, 0.79, 0.245], [-0.145, 0.91, 0.243], [-0.157, 0.975, 0.236], [-0.178, 1.022, 0.215], [-0.2, 1.036, 0.2]];
  // the front in five pleats: between two seams the cloth swells
  m.mat('cloth', seat); const P = (u: number, v: number): P3 => { const [z, y, w] = curve(F, v), x = u * 2 - 1, q = v * 8, pleat = low ? 1 : q < 5 ? Math.abs(Math.sin(Math.PI * q)) ** 0.5 : 1, side = 1 - Math.abs(x) ** 4; return [-x * w, y + 0.02 * (1 - x * x) * Math.max(0, v - 0.6), z + (0.012 + 0.02 * pleat) * side * (1 - Math.max(0, v - 0.8) * 4)]; };
  if (m.lod) { m.sheet(P, 2, 3, 0.03, { su: 0.47, sv: 0.66 }); } else { m.sheet((u, v) => P(u, v * 0.625), n, low ? 5 : 15, 0.03, { su: 0.47, sv: 0.42, touch: () => 0.55 }); m.mat('cloth', lt).sheet((u, v) => P(u, 0.625 + v * 0.375), n, low ? 3 : 7, 0.034, { su: 0.47, sv: 0.24, touch: () => 0.8 }); }
  m.mat('plastic', back).sheet((u, v) => { const [z, y, w] = curve([[-0.115, 0.37, 0.236], [-0.165, 0.68, 0.247], [-0.208, 0.94, 0.24], [-0.214, 0.985, 0.226]], v), x = u * 2 - 1; return [x * w, y, z - 0.018 * (1 - x ** 4)]; }, m.lod ? 1 : low ? 2 : 4, m.lod ? 1 : low ? 2 : 5, 0.005, { su: 0.47, sv: 0.62 });
  { const q = P(0.5, 0.8), d = P(0.5, 0.84), z = q[2] + (m.lod ? 0.016 : 0.019), lean = (Math.atan2(d[1] - q[1], q[2] - d[2]) * 180) / Math.PI; m.mat('steel', crest).at([0, q[1], z], () => m.lod ? m.lathe([[0.024, 0.003], [0, 0.0045]], 6) : m.lathe([[0.024, 0], [0.023, 0.003], [0.017, 0.004], [0, 0.0045]], low ? 7 : 14), 0, lean); }
  const x = -pitch / 2;
  if (m.lod) { // (a thousand of them may be in sight; all of it lies inside the detailed one)
    m.mat('plastic', dk).box(0, 0.435, 0.135, 0.43, 0.22, 0.06, { r: 0 }); m.mat('cloth', dk).box(x, 0.46, 0.04, 0.03, 0.29, 0.28, { r: 0 }); m.mat('paint', BLACK).box(x, 0.155, 0, 0.045, 0.31, 0.11, { r: 0 }); m.mat('wood', arm, { touch: 0.9 }).box(x, 0.632, 0.06, 0.054, 0.032, 0.375, { r: 0 }); return;
  }
  // the seat folded up against it
  const S = [[0.085, 0.3, 0.222], [0.165, 0.39, 0.228], [0.198, 0.5, 0.228], [0.182, 0.56, 0.224]];
  m.mat('plastic', dk).sheet((u, v) => { const [z, y, w] = curve(S, v), x = u * 2 - 1; return [-x * w, y, z + 0.012 * (1 - x ** 4)]; }, low ? 2 : 4, low ? 3 : 5, 0.006, { su: 0.45, sv: 0.3 });
  m.mat('cloth', seat).at([0, 0.435, 0.108], () => m.box(0, 0, 0, 0.445, 0.085, 0.3, { r: low ? 0 : 0.026, touch: 0.85 }), 0, -76 - 180);
  if (!low) { m.mat('steel', '#4b5157'); for (const e of [-1, 1]) m.at([e * 0.226, 0.405, 0.03], () => m.lathe([[0.02, -0.008], [0.02, 0.008]], 10), 0, 0, 90); }
  m.mat('cloth', dk).at([x, 0, 0], () => m.plate([[0.31, -0.11], [0.31, 0.15], [0.44, 0.19], [0.61, 0.2], [0.61, -0.12]], -0.017, 0.017, { r: low ? 0 : 0.008, touch: () => 0.35 }), 0, 0, 90); // (turned upright)
  m.mat('paint', BLACK).box(x, 0.16, -0.01, 0.045, 0.31, 0.09, { r: low ? 0 : 0.006, grain: 'y', touch: 0.2 }); m.box(x, 0.012, 0.02, 0.06, 0.024, 0.26, { r: low ? 0 : 0.005, touch: 0.15 });
  m.mat('wood', arm, { touch: 0.9 }).at([x, 0.632, 0.06], () => m.plate(rrect(0.062, 0.4, 0.026, low ? 1 : 4), -0.017, 0.017, { r: low ? 0 : 0.008, touch: () => 0.92 }));
}
/** Stage monitor: a wedge with a grille that lies on the floor and looks up at the performer (+z). */
function wedge(m: Model): void {
  m.at([0, 0, 0], () => m.mat('plastic', '#191a1c').plate([[0, 0.21], [0.3, 0.02], [0.33, -0.04], [0.33, -0.16], [0.28, -0.21], [0, -0.21]].map(([y, z]) => [-y, z] as P2), -0.3, 0.3, { r: 0.012, grain: 'z' }), 0, 0, -90);
  m.at([0, 0.165, 0.119], () => { m.mat('perf', '#2a2c30').box(0, 0, 0.004, 0.54, 0.29, 0.014, { r: 0.005 }); m.mat('steel', '#9a9da0').box(-0.2, -0.118, 0.012, 0.055, 0.012, 0.002, { r: 0 }); }, 0, -32);
  for (const s of [-1, 1]) m.mat('plastic', '#0e0f10').at([s * 0.302, 0.17, -0.07], () => { m.plate(rrect(0.05, 0.13, 0.02), -0.003, 0.003, { r: 0.001 }); m.mat('rubber', '#26282b', { touch: 0.9 }).tube([[0, 0.006 * s, -0.045], [0, 0.014 * s, 0], [0, 0.006 * s, 0.045]], 0.007, { bend: 0.02, n: 6 }); }, 0, 0, 90);
  m.mat('rubber', '#141414').tube([[0.22, 0.05, -0.21], [0.24, 0.02, -0.26], [0.3, 0.008, -0.34]], 0.006, { bend: 0.03, n: 6 });
}
/** Equipment rack, 0.6 wide and `h` high: units with handles, lamps and cables behind an open frame, looks to +z. */
function rack(m: Model, h = 1.75, d = 0.7, seed = 1): void {
  m.mat('paint', '#1b1c1f'); for (const a of [-1, 1]) { for (const b of [-1, 1]) m.box(a * 0.275, h / 2 + 0.03, b * (d / 2 - 0.025), 0.05, h - 0.06, 0.05, { r: 0.004, grain: 'y' }); m.box(a * 0.292, h / 2 + 0.03, 0, 0.006, h - 0.14, d - 0.1, { r: 0.001, grain: 'y' }); }
  m.box(0, h - 0.025, 0, 0.6, 0.05, d, { r: 0.006 }); m.box(0, 0.085, 0, 0.6, 0.05, d, { r: 0.006 }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.mat('rubber', '#111').at([a * 0.24, 0, b * (d / 2 - 0.08)], () => m.lathe([[0.03, 0], [0.03, 0.045], [0.012, 0.05], [0.012, 0.062]], 12)); if (!m.lod) for (let i = 0; i < 7; i++) m.mat('plastic', '#0c0d0e').box(0, h + 0.0005, -0.18 + i * 0.05, 0.4, 0.002, 0.014, { r: 0 });
  let y = 0.125, i = 0; const Z = d / 2 - 0.05; while (y < h - 0.11) {
    const k = odd(i++, seed), u = k < 0.35 ? 1 : k < 0.75 ? 2 : 3, hh = Math.min(u * 0.0445, h - 0.07 - y), c = ['#2b2d31', '#1d1f22', '#8b9094', '#3a3d42'][Math.floor(odd(i, seed + 3) * 4)], y1 = y + hh / 2;
    if (odd(i, seed + 6) < 0.14) { m.mat('plastic', '#0b0c0d').box(0, y1, -0.1, 0.48, hh, 0.02, { r: 0 }); y += hh; continue; }
    m.mat('steel', c).box(0, y1, Z - 0.004, 0.482, hh - 0.003, 0.006, { r: 0.0015 }); m.mat('paint', '#1f2124').box(0, y1, Z - 0.2, 0.44, hh - 0.006, 0.38, { r: 0 });
    if (!m.lod) {
      for (const s of [-1, 1]) { m.mat('chrome', '#9a9da0'); if (u > 1) m.tube([[s * 0.222, y1 - hh * 0.3, Z], [s * 0.222, y1 - hh * 0.3, Z + 0.026], [s * 0.222, y1 + hh * 0.3, Z + 0.026], [s * 0.222, y1 + hh * 0.3, Z]], 0.0038, { bend: 0.008, n: 6, touch: 0.9 }); for (const q of [-1, 1]) m.at([s * 0.234, y1 + q * (hh / 2 - 0.008), Z], () => m.lathe([[0.0042, 0], [0.003, 0.0022], [0, 0.0025]], 6), 0, 90); }
      if (k < 0.35) for (let j = 0; j < 12; j++) { m.mat('plastic', '#08090a').box(-0.15 + j * 0.026, y1 - 0.004, Z + 0.0005, 0.018, 0.014, 0.003, { r: 0 }); m.mat('gloss', odd(j, i) < 0.6 ? '#3f9a52' : '#c98d2e').box(-0.154 + j * 0.026, y1 + 0.0095, Z + 0.001, 0.005, 0.003, 0.002, { r: 0 }); if (odd(j, i + 2) < 0.3) m.mat('rubber', ['#2f63a8', '#c8a23a', '#8f9396'][j % 3]).tube([[-0.15 + j * 0.026, y1 - 0.004, Z], [-0.15 + j * 0.026, y1 - 0.01, Z + 0.035], [-0.15 + j * 0.026 + 0.02, y1 - 0.05 - 0.03 * odd(j), Z + 0.04], [0.2, y1 - 0.07, Z + 0.03], [0.25, y1 - 0.12, Z + 0.01]], 0.0028, { bend: 0.012, n: 4, cap: false }); }
      else if (k < 0.75) { for (let j = 0; j < 9; j++) m.mat('plastic', '#0a0b0c').box(-0.07 + j * 0.02, y1, Z + 0.0005, 0.009, hh * 0.62, 0.002, { r: 0 }); m.mat('gloss', '#274a5c').box(-0.15, y1, Z + 0.001, 0.07, hh * 0.4, 0.002, { r: 0 }); m.mat('plastic', '#c9ccce').at([0.15, y1, Z], () => m.lathe([[0.014, 0], [0.013, 0.012], [0, 0.013]], 14), 0, 90); }
      else for (let j = 0; j < 5; j++) m.mat('plastic', '#101113').box(-0.15 + j * 0.075, y1, Z + 0.002, 0.066, hh * 0.78, 0.006, { r: 0.002 });
    }
    y += hh;
  }
}
/** Steel cabinet for switchgear on a wall or a plinth: origin at the middle of its back, lower edge at y = 0. `warn`: yellow danger plate; `lamps`: pilot lamps and knobs. */
function switchBox(m: Model, w = 0.6, h = 0.8, d = 0.22, warn = 1, lamps = 0): void {
  m.hung = true; const C = '#9da2a3'; m.mat('paint', C, { tint: true }); m.box(0, h / 2, d / 2 - 0.006, w, h, d - 0.012, { r: 0.006, grain: 'y' }); m.box(0, h + 0.008, d / 2 + 0.008, w + 0.02, 0.014, d + 0.03, { r: 0.004 });
  const two = w > 0.85, n = two ? 2 : 1, lw = (w - 0.03) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + 0.015 + (i + 0.5) * lw, hx = x + (two ? (i ? -1 : 1) : 1) * (lw / 2 - 0.035); m.mat('paint', C, { tint: true }).box(x, h / 2, d, lw - 0.006, h - 0.04, 0.016, { r: 0.005, grain: 'y', touch: (q, y) => 0.5 + Math.min(0, y * 0.3) });
    if (!m.lod) { m.mat('steel', '#5b5f63'); for (const y of [0.18, 0.82]) m.at([x - (hx > x ? 1 : -1) * (lw / 2 - 0.004), h * y - 0.03, d + 0.006], () => m.lathe([[0.006, 0], [0.006, 0.06]], 8)); }
    m.mat('plastic', '#1b1c1e', { touch: 0.9 }).box(hx, h * 0.52, d + 0.011, 0.026, 0.085, 0.01, { r: 0.004 }); m.box(hx, h * 0.52 + 0.01, d + 0.02, 0.014, 0.055, 0.014, { r: 0.004 });
    if (!m.lod && h > 0.5) for (let j = 0; j < 4; j++) m.mat('plastic', '#1a1b1c').box(x, 0.07 + j * 0.018, d + 0.0085, lw * 0.5, 0.006, 0.002, { r: 0 });
    if (warn && (!two || i === 0)) { m.mat('gloss', '#d9ae1c').box(x, h * 0.78, d + 0.0088, 0.11, 0.095, 0.002, { r: 0 }); m.mat('plastic', '#141414').at([x, h * 0.78 - 0.03, d + 0.0098], () => m.plate([[-0.034, 0], [0.034, 0], [0, -0.06]], 0, 0.0008, { r: 0 }), 0, 90); m.mat('gloss', '#d9ae1c').at([x, h * 0.78 - 0.026, d + 0.0107], () => m.plate([[-0.007, 0], [0.005, -0.02], [-0.001, -0.02], [0.008, -0.046], [-0.006, -0.022], [0.001, -0.022]], 0, 0.0006, { r: 0 }), 0, 90); } }
  if (lamps) for (let i = 0; i < Math.round(w / 0.13); i++) { const x = -w / 2 + 0.09 + i * 0.125; for (const [j, c] of ['#b3262a', '#c9a22a', '#2f7d46'].entries()) m.mat('gloss', c).at([x, h * 0.66 - j * 0.07, d + 0.008], () => m.lathe([[0.016, 0], [0.016, 0.006], [0.012, 0.012], [0, 0.014]], 12), 0, 90); m.mat('plastic', '#17181a').at([x, h * 0.66 - 0.23, d + 0.008], () => { m.lathe([[0.02, 0], [0.018, 0.012], [0, 0.013]], 14); m.box(0, 0.018, 0, 0.01, 0.014, 0.034, { r: 0.003 }); }, 0, 90); }
  m.mat('steel', '#8d9094'); for (const s of [-0.28, 0.1]) m.tube([[s * w, h, d * 0.45], [s * w, h + 0.16, d * 0.45]], 0.013, { n: 8 }); m.mat('paint', '#7d8285'); for (const s of [-0.28, 0.1]) m.at([s * w, h + 0.012, d * 0.45], () => m.lathe([[0.02, 0], [0.02, 0.012]], 8));
}
/** Stage lamp on a stand: tripod, yoke, lens and barn doors; shines towards +z. */
function standLamp(m: Model, h = 1.95): void {
  m.mat('paint', '#26282b'); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.3, c = Math.cos(a), s = Math.sin(a); m.tube([[c * 0.03, 0.62, s * 0.03], [c * 0.42, 0.02, s * 0.42]], 0.011, { n: 7 }); m.tube([[c * 0.02, 0.2, s * 0.02], [c * 0.29, 0.222, s * 0.29]], 0.006, { n: 5 }); m.mat('rubber', '#111').at([c * 0.42, 0, s * 0.42], () => m.lathe([[0.02, 0], [0.018, 0.03]], 8)); m.mat('paint', '#26282b'); }
  m.mat('chrome', '#a7abae').tube([[0, 0.16, 0], [0, h - 0.2, 0]], 0.0135, { n: 9 }); m.mat('plastic', '#17181a').at([0, 0.6, 0], () => m.lathe([[0.03, 0], [0.032, 0.05], [0.02, 0.06]], 12)); m.at([0, 1.2, 0], () => m.lathe([[0.022, 0], [0.024, 0.05], [0.018, 0.06]], 12));
  m.mat('steel', '#55595e').tube([[-0.16, h + 0.08, 0], [-0.16, h - 0.14, 0], [0.16, h - 0.14, 0], [0.16, h + 0.08, 0]], 0.009, { bend: 0.03, n: 6 });
  m.at([0, h + 0.06, 0], () => { m.mat('paint', '#1b1c1f').at([0, 0, -0.14], () => m.lathe([[0, 0], [0.1, 0.004], [0.125, 0.02], [0.13, 0.05], [0.13, 0.21], [0.142, 0.215], [0.142, 0.235], [0.12, 0.236]], 24), 0, 90); m.mat('gloss', '#8fa0a4').at([0, 0, 0.082], () => m.lathe([[0.12, 0], [0.09, 0.01], [0, 0.018]], 20), 0, 90);
    if (!m.lod) for (let i = 0; i < 5; i++) m.mat('plastic', '#0c0d0e').box(0, 0.13, -0.09 + i * 0.03, 0.09, 0.006, 0.012, { r: 0 });
    m.mat('paint', '#1b1c1f'); for (const [x, y, rz] of [[0, 0.14, 0], [0, -0.14, 180], [-0.14, 0, 90], [0.14, 0, -90]]) m.at([x, y, 0.095], () => m.at([0, 0, 0], () => m.plate([[-0.11, 0], [0.11, 0], [0.15, 0.17], [-0.15, 0.17]], -0.0015, 0.0015, { r: 0 }), 0, -28), 0, 0, rz); }, 0, 14);
  m.mat('rubber', '#141414').tube([[0.0, h, -0.14], [0.03, h - 0.3, -0.1], [0.02, 0.7, 0.02], [0.15, 0.02, -0.1], [0.5, 0.006, -0.3]], 0.006, { bend: 0.1, n: 5 });
}
/** Round clay pot with its rim and earth, 0.42 high: plants go on top (at 0.39). */
function clayPot(m: Model): void { m.mat('clay', '#8a5743', { tint: true }).lathe([[0, 0], [0.15, 0], [0.156, 0.008], [0.212, 0.3], [0.216, 0.318], [0.24, 0.322], [0.244, 0.336], [0.244, 0.37], [0.238, 0.38], [0.222, 0.38], [0.214, 0.368], [0.206, 0.33]], 20, { touch: 0.35 }); m.mat('soil', '#3a2c22').lathe([[0.209, 0.335], [0.15, 0.343], [0, 0.352]], 12); }
/** Black cube planter of one metre: moulded, with a folded rim, a shadow gap at the foot, earth 3 cm below. */
function cubePlanter(m: Model): void {
  m.mat('plastic', '#0e0f10').box(0, 0.02, 0, 0.9, 0.04, 0.9, { r: 0 }); const o = (v: number): [number, number, number, number] => [0.472 + 0.028 * v, 0.472 + 0.028 * v, 0.03 + 0.97 * v, 0.03];
  const ring = (q: number, y: number): P3[] => rrect(q * 2, q * 2, 0.035, m.lod ? 2 : 3).map(([x, z]) => [x, y, z]), at = (r: P3[], u: number): P3 => { const t = (1 - u) * r.length, i = Math.floor(t) % r.length, j = (i + 1) % r.length, f = t - Math.floor(t); return [lerp(r[i][0], r[j][0], f), r[i][1], lerp(r[i][2], r[j][2], f)]; };
  const nu = ring(0.5, 0).length; m.mat('stone', '#26282b', { tint: true }); m.sheet((u, v) => { const [a, , y] = o(v); return at(ring(a, y), u); }, nu, 3, 0.004, { su: 4, sv: 1, touch: (_u, v) => 0.3 + 0.35 * v }); m.sheet((u, v) => { const [q, y] = curve([[0.5, 0.998], [0.497, 1.0045], [0.455, 1.0045], [0.45, 0.998], [0.45, 0.93]], v); return at(ring(q, y), u); }, nu, m.lod ? 3 : 5, 0.003, { su: 4, sv: 0.15, touch: () => 0.6 });
  m.mat('soil', '#3a2c22').plate(rrect(0.9, 0.9, 0.03, 2), 0.93, 0.962, { r: 0.01 });
}

export const THINGS: Record<string, (m: Model, a: number[]) => void> = {
  chair_task: taskChair, chair_high: highChair, beanbag: beanBag, chair_gold: goldChair,
  espresso, grinder, kettle, cup_paper: (m, a) => paperCup(m, a[0]), cup_china: cupShape, till, jar, cakes: (m, a) => cakes(m, a[0], a[1], a[2]), bottle_small: (m, a) => bottle(m, a[0]),
  table_round: (m, a) => roundTable(m, a[0], a[1]), bin_dome: domeBin, files: (m, a) => files(m, a[0], a[1]), crate_plastic: (m, a) => crate(m, a[0], a[1], a[2]),
  locker: (m, a) => locker(m, a[0]), printer3d, lamp_drum: (m, a) => drumLamp(m, a[0], a[1], a[2]), speaker_box: (m, a) => speakerBox(m, a[0], a[1], a[2]), ac_indoor: (m, a) => acIndoor(m, a[0], a[1]), board_white: (m, a) => whiteBoard(m, a[0], a[1]),
  monitor_stage: wedge, rack_server: (m, a) => rack(m, a[0], a[1], a[2]), box_switch: (m, a) => switchBox(m, a[0], a[1], a[2], a[3], a[4]), lamp_stage: (m, a) => standLamp(m, a[0]), pot_clay: (m, a) => { if (a[0]) m.scale(a[0], () => clayPot(m)); else clayPot(m); }, planter_cube: cubePlanter,
  mirror_lamps: (m, a) => lampMirror(m, a[0], a[1]), rail_clothes: (m, a) => clothesRail(m, a[0], a[1]), console_sound: (m, a) => console_(m, a[0], 0), console_light: (m, a) => console_(m, a[0], 1), shelf_steel: (m, a) => steelShelf(m, a[0], a[1], a[2], a[3]),
};
