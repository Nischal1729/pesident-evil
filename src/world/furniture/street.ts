import { curve, lerp, rrect, type Model, type P2, type P3 } from './mesh';
import { screw } from './parts';

/**
 * Third part of the furniture kit (models.ts has the rules): what stands at the gate, in the lanes, yards and open halls, and
 * small things on walls. On a wall: origin where it is screwed on, looking to +z.
 */
const TAU = Math.PI * 2, BLACK = '#1b1c1e', INOX = '#b3b7ba', GALV = '#8f9498';
const disc = (m: Model, r: number, h: number, n = 16): void => { m.lathe([[r, 0], [r, h * 0.7], [r * 0.94, h], [0, h]], n); };

// ------------------------------------------------------------------------------------------------ seats
/** Six moulded shells on one steel spine round a table, long side along z (the open hall at Tech Park). */
function seatUnit(m: Model, shell = '#c2202a'): void {
  const F = '#3a3d40';
  m.mat('lam', '#dddcd6').plate(rrect(0.72, 1.9, 0.045, 5), 0.728, 0.762, { r: 0.004, grain: 'z', side: ['plastic', '#55585b'], touch: (x, z) => 0.5 + 0.35 * (Math.abs(x) / 0.36) * (1 - Math.abs(z) / 1.3) });
  m.mat('paint', F).box(0, 0.37, 0, 0.06, 0.06, 1.72, { r: 0.006, grain: 'z' });
  for (const z of [-0.66, 0.66]) {
    m.mat('paint', F).box(0, 0.38, z, 0.07, 0.68, 0.07, { r: 0.007, grain: 'y' }); m.box(0, 0.712, z, 0.6, 0.032, 0.06, { r: 0.005, grain: 'x' });
    m.box(0, 0.034, z, 1.24, 0.036, 0.06, { r: 0.006, grain: 'x', touch: 0.15 }); for (const s of [-1, 1]) { m.mat('rubber', '#151515').box(s * 0.6, 0.012, z, 0.07, 0.024, 0.066, { r: 0.004 }); m.mat('paint', F); }
  }
  for (const s of [-1, 1]) for (const z of [-0.62, 0, 0.62]) {
    m.mat('paint', F).tube([[s * 0.03, 0.37, z], [s * 0.66, 0.37, z], [s * 0.84, 0.385, z]], 0.021, { bend: 0.05, n: 8 });
    m.at([s * 0.74, 0, z], () => {
      m.mat('plastic', shell, { tint: true }); const P = [[0.2, 0.395, 0.16], [0.17, 0.425, 0.195], [0.05, 0.428, 0.212], [-0.1, 0.418, 0.215], [-0.175, 0.44, 0.215], [-0.215, 0.52, 0.215], [-0.235, 0.64, 0.212], [-0.255, 0.755, 0.19], [-0.262, 0.795, 0.15], [-0.264, 0.806, 0.1]];
      m.sheet((u, v) => { const [q, h, w] = curve(P, v), x = u * 2 - 1, k = Math.max(0, Math.abs(x) - 0.55) / 0.45, back = Math.min(1, Math.max(0, (v - 0.4) * 5)); return [-x * w, h + 0.03 * k * k * (1 - back), q + 0.04 * x * x * back]; }, m.lod ? 3 : 8, m.lod ? 5 : 13, 0.006, { su: 0.43, sv: 0.66, touch: (u, v) => (v < 0.5 ? 0.9 - Math.abs(u - 0.5) * 0.6 : 0.7) });
      m.mat('paint', F).box(0, 0.402, -0.03, 0.17, 0.016, 0.2, { r: 0.003 }); if (!m.lod) for (const [a, b] of [[-0.06, -0.09], [0.06, -0.09], [-0.06, 0.04], [0.06, 0.04]]) { m.mat('chrome', '#9da1a4'); screw(m, a, 0.4275, b, 0.008); }
    }, -s * 90);
  }
}
/** The white plastic armchair of every verandah: one casting, slotted back, flared legs. */
function monoChair(m: Model): void {
  m.mat('plastic', '#e9e6dd', { tint: true }); const nb = m.lod ? 3 : 15;
  m.sheet((u, v) => { const x = u * 2 - 1, z = lerp(0.235, -0.2, v); return [-x * lerp(0.225, 0.205, v), 0.425 - 0.05 * v + 0.012 * x * x - 0.014 * (1 - x * x) * Math.sin(Math.PI * v) - 0.03 * Math.max(0, 1 - v * 7) ** 2, z]; }, m.lod ? 3 : 12, m.lod ? 3 : 14, 0.006, { su: 0.46, sv: 0.44, touch: (u, v) => 0.9 - 0.9 * Math.hypot(u - 0.5, v - 0.5) });
  m.sheet((u, v) => { const x = u * 2 - 1, top = 0.05 * (1 - x * x); return [-x * (0.205 + 0.05 * v), 0.4 + (0.46 + top) * v, -0.185 - 0.115 * v + 0.045 * x * x * (0.4 + v)]; }, nb, m.lod ? 4 : 12, 0.006, { su: 0.46, sv: 0.5, hole: (u, v) => !m.lod && v > 0.16 && v < 0.84 && Math.floor(u * 15) % 2 === 1, touch: (_u, v) => 0.5 + 0.35 * v });
  for (const s of [-1, 1]) {
    // legs as folded channels, arms running into them
    for (const [x, z, bx, bz, h] of [[0.225, 0.2, 0.262, 0.262, 0.63], [0.2, -0.19, 0.235, -0.285, 0.45]] as number[][]) m.at([0, 0, 0], () => m.sheet((u, v) => { const a = (u - 0.5) * 2, t = 1 - v, w = 0.03 + 0.012 * v; return [s * (lerp(x, bx, t) + 0.018 * (1 - a * a) * 1.2 - 0.008), h * v + 0.002, lerp(z, bz, t) + a * w * 1.1]; }, m.lod ? 2 : 6, m.lod ? 2 : 6, 0.005, { su: 0.1, sv: h, touch: (_u, v) => 0.3 + 0.3 * v }));
    m.sheet((u, v) => { const a = u * 2 - 1, z = lerp(0.245, -0.262, v), y = 0.655 + 0.012 * Math.sin(v * Math.PI) - 0.035 * Math.max(0, 1 - v * 6) ** 2; return [s * (0.258 - 0.012 * v) - s * a * 0.029, y - 0.008 * a * a, z]; }, m.lod ? 1 : 5, m.lod ? 3 : 12, 0.006, { su: 0.06, sv: 0.5, touch: () => 0.88 });
  }
  if (!m.lod) for (const z of [0.1, -0.05]) m.box(0, 0.385, z, 0.4, 0.016, 0.004, { r: 0.001 });
}

// ------------------------------------------------------------------------------------------------ kitchens and wash places
/** Work counter in steel: sliding doors with finger pulls, rolled top, feet; `splash` m of upstand at the back; the cook at −z. */
function inoxCounter(m: Model, w = 1.7, d = 0.72, h = 0.87, splash = 0): void {
  m.mat('steel', INOX).box(0, (h + 0.1) / 2 - 0.02, 0, w - 0.08, h - 0.15, d - 0.09, { r: 0.004, grain: 'y' });
  m.box(0, h - 0.018, 0, w, 0.036, d, { r: 0.014, grain: 'x', touch: 0.85 }); if (splash) { m.box(0, h + splash / 2, -d / 2 + 0.008, w, splash, 0.014, { r: 0.005, grain: 'x' }); }
  const n = Math.max(2, Math.round(w / 0.75)), lw = (w - 0.12) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + 0.06 + (i + 0.5) * lw; m.mat('steel', '#aaaeb1').box(x, h * 0.5 + 0.01, d / 2 - 0.045 + (i % 2) * 0.008, lw + 0.012, h - 0.24, 0.016, { r: 0.004, grain: 'y', touch: (_x, y) => 0.5 + y * 0.5 }); if (!m.lod) { m.mat('plastic', '#26282a').at([x + (i % 2 ? -1 : 1) * (lw / 2 - 0.07), h * 0.62, d / 2 - 0.036 + (i % 2) * 0.008], () => m.plate(rrect(0.03, 0.12, 0.014, 4), 0, 0.0015, { r: 0 }), 0, 90); m.mat('steel', INOX); } }
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.mat('steel', '#9da1a4').at([a * (w / 2 - 0.1), 0, b * (d / 2 - 0.1)], () => m.lathe([[0.026, 0], [0.026, 0.014], [0.014, 0.018], [0.014, 0.05], [0.02, 0.055], [0.02, 0.13]], 12));
}
/** Steel sink on legs with a tap over it; the user at +z. */
function inoxSink(m: Model, w = 0.75, d = 0.5, h = 0.9, splash = 0.42): void {
  const t = 0.05, bw = w - 2 * t, bd = d - 2 * t, D = 0.17; m.mat('steel', INOX);
  for (const s of [-1, 1]) { m.box(s * (w / 2 - t / 2), h - 0.015, 0, t, 0.03, d, { r: 0.008, grain: 'z' }); m.box(0, h - 0.015, s * (d / 2 - t / 2), bw + 0.01, 0.03, t, { r: 0.008, grain: 'x' }); }
  m.sheet((u, v) => { const a = -u * TAU, k = 1 - 0.14 * v, c = Math.cos(a), s = Math.sin(a), p = (q: number): number => Math.sign(q) * Math.abs(q) ** 0.3; const f = v > 0.72 ? 1 - (v - 0.72) / 0.28 : 1, y = h - 0.012 - Math.min(1, v / 0.72) * D - 0.012 * (1 - f); return [(bw / 2) * k * p(c) * f, y, (bd / 2) * k * p(s) * f]; }, m.lod ? 12 : 32, m.lod ? 4 : 10, 0.003, { su: 1.5, sv: 0.4, touch: () => 0.8 });
  m.mat('rubber', '#1a1a1a').at([0, h - D - 0.022, 0], () => m.lathe([[0.03, 0], [0.03, 0.002], [0, 0.0015]], 12));
  m.mat('steel', INOX).box(0, h + splash / 2, -d / 2 + 0.01, w, splash, 0.014, { r: 0.004, grain: 'x' });
  m.mat('chrome', '#c3c7ca').tube([[0, h + 0.14, -d / 2 + 0.016], [0, h + 0.14, -d / 2 + 0.07], [0, h + 0.28, -d / 2 + 0.1], [0, h + 0.28, -d / 2 + 0.2], [0, h + 0.2, -d / 2 + 0.21]], 0.0105, { bend: 0.05 }); m.at([0.028, h + 0.14, -d / 2 + 0.055], () => { m.lathe([[0.008, 0], [0.008, 0.018], [0.02, 0.02], [0.02, 0.03], [0, 0.032]], 12); }, 0, 0, -90);
  for (const a of [-1, 1]) for (const b of [-1, 1]) { m.mat('steel', INOX).tube([[a * (w / 2 - 0.04), 0.03, b * (d / 2 - 0.04)], [a * (w / 2 - 0.04), h - 0.03, b * (d / 2 - 0.04)]], 0.019, { n: 10 }); m.mat('rubber', BLACK).at([a * (w / 2 - 0.04), 0, b * (d / 2 - 0.04)], () => m.lathe([[0.022, 0], [0.018, 0.035]], 10)); }
  m.mat('steel', INOX); m.tube([[-w / 2 + 0.04, 0.2, -d / 2 + 0.04], [w / 2 - 0.04, 0.2, -d / 2 + 0.04]], 0.012, { cap: false, n: 8 }); m.mat('plastic', '#d8d6cf').tube([[0, h - D - 0.02, 0], [0, h - 0.42, 0], [0.06, h - 0.46, -0.02], [0.06, h - 0.36, -0.06], [0.06, h - 0.34, -d / 2]], 0.018, { bend: 0.04, n: 8 });
}
/** Long wash trough on legs, along x, open above, drain at +x. */
function trough(m: Model, L = 2.1, d = 0.36, h = 0.9, hex = '#1d1f21'): void {
  const D = 0.16; m.mat('paint', hex);
  m.sheet((u, v) => { const [z, y] = curve([[d / 2, h], [d / 2 - 0.006, h - D * 0.6], [d / 2 - 0.03, h - D + 0.012], [d / 2 - 0.06, h - D], [0, h - D - 0.006], [-d / 2 + 0.06, h - D], [-d / 2 + 0.03, h - D + 0.012], [-d / 2 + 0.006, h - D * 0.6], [-d / 2, h]], v); return [(0.5 - u) * L, y, z]; }, m.lod ? 1 : 4, m.lod ? 6 : 20, 0.004, { su: L, sv: 0.62, touch: () => 0.6 });
  for (const s of [-1, 1]) { m.tube([[-L / 2, h, s * (d / 2 + 0.004)], [L / 2, h, s * (d / 2 + 0.004)]], 0.0095, { n: 8, touch: 0.85 }); m.at([(s * L) / 2, 0, 0], () => m.plate([[-h, -d / 2], [-h, d / 2], [-h + D * 0.9, d / 2 - 0.02], [-h + D, d / 2 - 0.05], [-h + D, -d / 2 + 0.05], [-h + D * 0.9, -d / 2 + 0.02]], -0.004, 0.004, { r: 0.001 }), 0, 0, -90); m.tube([[(s * L) / 2, h, -d / 2], [(s * L) / 2, h, d / 2]], 0.009, { n: 8 }); }
  for (const a of [-1, 1]) { const x = a * (L / 2 - 0.05); for (const b of [-1, 1]) { const z = b * (d / 2 - 0.02); m.mat('paint', hex).box(x, (h - 0.08) / 2 + 0.02, z, 0.038, h - 0.14, 0.038, { r: 0.004, grain: 'y' }); m.box(x, 0.008, z, 0.075, 0.012, 0.075, { r: 0.002, touch: 0.1 }); } m.box(x, 0.17, 0, 0.03, 0.03, d - 0.05, { r: 0.003, grain: 'z' }); m.box(x, h - D - 0.03, 0, 0.034, 0.034, d - 0.05, { r: 0.003, grain: 'z' }); }
  for (const b of [-1, 1]) m.box(0, 0.17, b * (d / 2 - 0.02), L - 0.12, 0.028, 0.028, { r: 0.003, grain: 'x' });
  m.mat('plastic', '#b9b7af').tube([[L / 2 - 0.25, h - D, 0], [L / 2 - 0.25, h - D - 0.16, 0], [L / 2 - 0.1, h - D - 0.24, 0.02], [L / 2 - 0.06, 0.04, 0.05]], 0.021, { bend: 0.06, n: 8 });
}
/** Big aluminium pot with lugs on a cast ring burner, `r` wide, the burner's stand 0.42 high; soot below, a skin of soup inside. */
function potOnRing(m: Model, r = 0.29, h = 0.34, y0 = 0.42): void {
  m.mat('steel', '#a9acad'); m.at([0, y0, 0], () => m.lathe([[0, 0.002], [r * 0.9, 0], [r * 0.985, 0.02], [r, 0.05], [r, h - 0.03], [r * 1.02, h - 0.012], [r * 1.07, h], [r * 1.07, h + 0.006], [r * 1.0, h + 0.004], [r * 0.975, h - 0.02], [r * 0.975, h - 0.07]], m.lod ? 14 : 32, { touch: 0.35 }));
  m.mat('gloss', '#3c2a1c').at([0, y0 + h - 0.075, 0], () => m.lathe([[r * 0.976, 0], [r * 0.6, 0.003], [0, 0.002]], m.lod ? 12 : 24));
  m.mat('steel', '#8e9192'); for (const s of [-1, 1]) m.tube([[s * r, y0 + h * 0.72, -0.07], [s * (r + 0.05), y0 + h * 0.74, -0.06], [s * (r + 0.05), y0 + h * 0.74, 0.06], [s * r, y0 + h * 0.72, 0.07]], 0.009, { bend: 0.03, n: 7, touch: 0.9 });
  m.mat('paint', '#33363a', { touch: 0.2 }); const H = y0 - 0.02, q = r * 0.98; for (const a of [-1, 1]) for (const b of [-1, 1]) m.bar([a * q * 1.02, 0, b * q * 0.9], [a * q * 0.95, H, b * q * 0.82], 0.036, 0.036, { r: 0.003 }); for (const b of [-1, 1]) m.bar([-q, H, b * q * 0.84], [q, H, b * q * 0.84], 0.036, 0.036, { r: 0.003 }); for (const a of [-1, 1]) m.bar([a * q * 0.95, H, -q * 0.84], [a * q * 0.95, H, q * 0.84], 0.036, 0.036, { r: 0.003 });
  m.mat('steel', '#3a3836'); m.at([0, H - 0.1, 0], () => { for (const k of [0.34, 0.62]) m.lathe([[r * k + 0.014, 0], [r * k + 0.014, 0.022], [r * k - 0.014, 0.022], [r * k - 0.014, 0]], m.lod ? 10 : 20); }); for (const a of [0, 60, 120]) m.at([0, H + 0.006, 0], () => m.box(0, 0, 0, q * 1.9, 0.012, 0.02, { r: 0.002 }), a);
  m.mat('rubber', '#3c3f42').tube([[q * 0.2, H - 0.09, 0], [q * 1.2, H - 0.12, 0.02], [q * 1.5, 0.02, 0.1], [q * 2.1, 0.012, 0.24]], 0.009, { bend: 0.08, n: 6 });
}
/** Aluminium milk can with its lid and two handles, 0.5 high. */
function milkCan(m: Model): void {
  m.mat('steel', '#b9bcbd').lathe([[0, 0.006], [0.135, 0.006], [0.14, 0], [0.15, 0.006], [0.15, 0.3], [0.146, 0.325], [0.1, 0.385], [0.088, 0.4], [0.088, 0.445], [0.097, 0.45], [0.099, 0.462], [0.085, 0.468], [0.075, 0.49], [0.04, 0.5], [0, 0.502]], m.lod ? 12 : 26, { touch: 0.6 });
  for (const s of [-1, 1]) m.tube([[s * 0.092, 0.425, 0], [s * 0.15, 0.43, 0], [s * 0.168, 0.36, 0], [s * 0.15, 0.29, 0]], 0.0075, { bend: 0.03, n: 7, touch: 0.9 });
}
/** Drum of blue plastic or sheet steel with two swages, open above: `k` 0 open, 1 with a lid and a label (litter). */
function drum(m: Model, r = 0.22, h = 0.62, k = 0, hex = '#2a62a6'): void {
  const n = m.lod ? 14 : 30; m.mat(k ? 'plastic' : 'paint', hex, { tint: true });
  const ribs: P2[] = []; for (const f of [0.33, 0.66]) { const y = h * f; ribs.push([r, y - 0.018], [r + 0.009, y - 0.006], [r + 0.009, y + 0.006], [r, y + 0.018]); }
  m.lathe([[0, 0.012], [r - 0.012, 0.012], [r - 0.012, 0], [r, 0.004], ...ribs, [r, h - 0.012], [r + 0.007, h - 0.006], [r + 0.007, h + 0.004], [r - 0.004, h + 0.004], [r - 0.006, h - 0.02], ...(k ? [] : [[r - 0.006, 0.1], [0, 0.1]] as P2[])], n, { touch: 0.3 });
  if (k) { m.mat('plastic', '#1f2123').at([0, h, 0], () => m.lathe([[r + 0.012, -0.03], [r + 0.014, 0.004], [r + 0.002, 0.014], [r - 0.03, 0.03], [r * 0.4, 0.052], [0, 0.056]], n, { touch: 0.75 })); m.tube([[-0.05, h + 0.048, 0], [-0.045, h + 0.078, 0], [0.045, h + 0.078, 0], [0.05, h + 0.048, 0]], 0.007, { bend: 0.015, n: 6, touch: 0.9 });
    m.mat('gloss', '#e4e2da').sheet((u, v) => { const a = (0.5 - u) * 0.9; return [Math.sin(a) * (r + 0.0015), h * 0.385 + v * h * 0.22, Math.cos(a) * (r + 0.0015)]; }, 6, 1, 0.0008, { su: 0.2, sv: 0.13 }); }
}
/** Centrifugal pump with its motor on a base plate, shaft along x, the pump end at +x with its outlet upwards. */
function pump(m: Model): void {
  const B = '#2b5f9e', y = 0.17, n = m.lod ? 12 : 24; m.mat('paint', '#3a3d41', { touch: 0.15 }).box(-0.02, 0.018, 0, 0.72, 0.034, 0.26, { r: 0.005, grain: 'x' });
  const X = (x: number, f: () => void): void => { m.at([x, y, 0], f, 0, 0, -90); };
  m.mat('paint', B); const fins: P2[] = []; if (!m.lod) for (let i = 0; i < 11; i++) { const q = 0.035 + i * 0.024; fins.push([0.104, q], [0.122, q + 0.002], [0.122, q + 0.007], [0.104, q + 0.01]); }
  X(-0.33, () => m.lathe([[0, 0.004], [0.07, 0], [0.112, 0.012], [0.118, 0.03], ...(m.lod ? [[0.118, 0.3]] as P2[] : fins), [0.122, 0.31], [0.122, 0.33], [0.06, 0.345], [0.045, 0.4], [0.02, 0.4]], n));
  m.mat('plastic', '#17181a'); if (!m.lod) for (let i = 0; i < 5; i++) X(-0.3325 - 0.0, () => m.lathe([[0.02 + i * 0.018, 0], [0.026 + i * 0.018, 0.0005]], 18));
  m.mat('steel', '#b4b8bb'); X(0.05, () => m.lathe([[0.016, 0], [0.016, 0.07]], 10)); m.mat('paint', '#3e4246');
  X(0.1, () => m.lathe([[0.05, 0], [0.12, 0.006], [0.145, 0.03], [0.15, 0.06], [0.145, 0.09], [0.12, 0.115], [0.055, 0.12], [0.05, 0.16], [0.075, 0.163], [0.075, 0.182], [0.03, 0.183], [0.03, 0.15]], n)); m.at([0.16, y + 0.11, -0.02], () => m.lathe([[0.045, 0], [0.036, 0.06], [0.034, 0.12], [0.07, 0.123], [0.07, 0.14], [0.028, 0.141]], n));
  m.mat('steel', '#8a8f93'); if (!m.lod) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.at([0.16 + Math.cos(a) * 0.055, y + 0.251, -0.02 + Math.sin(a) * 0.055], () => m.lathe([[0.009, 0], [0.009, 0.008], [0, 0.009]], 6)); m.at([0.283, y + Math.cos(a) * 0.06, Math.sin(a) * 0.06], () => m.lathe([[0.008, 0], [0.008, 0.008], [0, 0.009]], 6), 0, 0, -90); }
  m.mat('paint', B); for (const x of [-0.22, -0.05]) for (const s of [-1, 1]) m.box(x, 0.06, s * 0.07, 0.05, 0.07, 0.03, { r: 0.003 }); m.mat('paint', '#3e4246').box(0.16, 0.05, 0, 0.06, 0.05, 0.16, { r: 0.004 });
  m.mat('plastic', '#25282b').box(-0.17, y + 0.145, 0, 0.11, 0.06, 0.1, { r: 0.006 }); m.mat('rubber', '#141516').tube([[-0.17, y + 0.145, -0.05], [-0.17, y + 0.14, -0.13], [-0.25, 0.02, -0.2], [-0.5, 0.008, -0.24]], 0.007, { bend: 0.06, n: 6 });
}

// ------------------------------------------------------------------------------------------------ gate and road
/** Raised barrier: the machine in its cabinet, hub, arm in red and white bands standing at 88°, end cap, lamp on top; the arm turns in the plane of the face (x up to the sky from +x). */
function boom(m: Model, h = 4.7): void {
  const R = '#b0271e', W = '#e9e6de'; m.mat('paint', '#3a3d41', { touch: 0.1 }).box(0, 0.012, 0, 0.42, 0.024, 0.36, { r: 0.004 }); if (!m.lod) for (const a of [-1, 1]) for (const b of [-1, 1]) { m.mat('steel', GALV); screw(m, a * 0.18, 0.024, b * 0.15, 0.012); }
  m.mat('paint', R, { tint: true }).at([0, 0.024, 0], () => m.plate(rrect(0.33, 0.27, 0.035, 5), 0, 0.99, { r: 0.008, touch: () => 0.5 })); m.mat('plastic', '#1f2123').at([0, 1.014, 0], () => { m.plate(rrect(0.355, 0.295, 0.045, 5), 0, 0.03, { r: 0.008 }); m.plate(rrect(0.3, 0.24, 0.04, 5), 0.03, 0.05, { r: 0.012 }); });
  m.mat('paint', '#a2251c', { tint: true }).box(0, 0.5, -0.137, 0.25, 0.78, 0.01, { r: 0.004, grain: 'y' }); m.mat('chrome', '#a7abae').at([0.09, 0.62, -0.143], () => m.lathe([[0.016, 0], [0.016, 0.006], [0.006, 0.007], [0, 0.007]], 12), 0, -90); if (!m.lod) { m.mat('plastic', '#141516'); for (let i = 0; i < 6; i++) m.box(0, 0.19 + i * 0.022, -0.1435, 0.16, 0.008, 0.003, { r: 0 }); m.mat('gloss', '#dcb02c').box(0, 0.42, 0.1365, 0.16, 0.1, 0.002, { r: 0 }); m.mat('gloss', '#1b1c1e'); for (const i of [-1, 0, 1]) m.at([i * 0.05, 0.42, 0.138], () => m.plate([[-0.008, -0.045], [0.014, -0.045], [0.008, 0.045], [-0.014, 0.045]], 0, 0.0008, { r: 0 }), 0, 90); }
  m.mat('steel', '#6d7276').at([0.02, 0.9, 0.135], () => m.lathe([[0.075, 0], [0.075, 0.02], [0.05, 0.025], [0.05, 0.05], [0.03, 0.055], [0, 0.056]], 20), 0, 90);
  m.at([0.02, 0.9, 0.2], () => { m.mat('paint', '#4a4e52').box(0, 0.06, 0, 0.13, 0.34, 0.016, { r: 0.004, grain: 'y' }); for (const y of [-0.06, 0.02, 0.16]) for (const x of [-0.035, 0.035]) { m.mat('chrome', '#9da1a4').at([x, y, 0.008], () => screw(m, 0, 0, 0, 0.009), 0, 90); }
    const n = Math.round(h / 0.62); for (let i = 0; i < n; i++) { const a = -0.1 + (i * h) / n, b = a + h / n, w = lerp(0.058, 0.04, i / n); m.mat('paint', i % 2 ? W : R, { touch: 0.4 }).box(0, (a + b) / 2, 0.034, w * 2, h / n, 0.046, { r: m.lod ? 0 : 0.012, grain: 'y' }); if (!(i % 2)) { m.mat('gloss', '#d8cfc4').box(0, (a + b) / 2, 0.0575, w * 1.2, 0.05, 0.0015, { r: 0 }); } }
    m.mat('rubber', '#1a1b1c').box(0, h - 0.09, 0.034, 0.088, 0.05, 0.056, { r: 0.012 }); }, 0, 0, -2);
  m.mat('plastic', '#22252a').at([-0.1, 1.064, 0], () => m.lathe([[0.04, 0], [0.04, 0.02], [0.034, 0.024]], 14)); m.mat('gloss', '#c9781e').at([-0.1, 1.086, 0], () => m.lathe([[0.034, 0], [0.034, 0.05], [0.024, 0.07], [0, 0.076]], 14));
}
/** Board on one post: the plate `w` × `h` with turned edges, its middle at `y`, stiffeners and clamps behind, a capped post. The picture goes on at z = 0.012. */
function signBoard(m: Model, w = 1.6, h = 0.8, y = 2.62, top = 3.1, back = '#7d8286'): void {
  m.mat('paint', '#5b6268').tube([[0, 0, -0.05], [0, top, -0.05]], 0.038, { n: 14, touch: (t) => 0.2 + 0.4 * t }); m.at([0, top, -0.05], () => m.lathe([[0.042, -0.02], [0.042, 0.006], [0.02, 0.016], [0, 0.018]], 14)); m.at([0, 0, -0.05], () => m.lathe([[0.1, 0], [0.1, 0.01], [0.055, 0.014], [0.04, 0.05]], 16));
  m.mat('steel', back).at([0, y, 0.002], () => m.plate(rrect(w, h, 0.045, 5), -0.0025, 0.0045, { r: 0.0015 }), 0, 90); for (const f of [-0.28, 0.28]) { m.mat('steel', GALV).box(0, y + f * h, -0.0085, w * 0.86, 0.034, 0.016, { r: 0.003, grain: 'x' }); m.tube([[-0.046, y + f * h, -0.012], [-0.046, y + f * h, -0.09], [0.046, y + f * h, -0.09], [0.046, y + f * h, -0.012]], 0.0035, { bend: 0.03, n: 5 }); }
}
/** Plates on one post, each [y, radius] (0: a warning triangle 0.78 wide); the pictures go on at z = 0.012. Heavy rubber foot. */
function signPost(m: Model, top = 2.95, plates: [number, number][] = [[2.72, 0], [2.02, 0.333], [1.32, 0.333]]): void {
  m.mat('rubber', '#232528', { touch: 0.2 }).plate(rrect(0.7, 0.7, 0.09, 4), 0, 0.085, { r: 0.02 }); m.at([0, 0.085, 0], () => m.lathe([[0.17, -0.005], [0.12, 0.045], [0.06, 0.055]], 18)); m.mat('paint', '#5b6268').tube([[0, 0.06, -0.045], [0, top, -0.045]], 0.032, { n: 12 }); m.at([0, top, -0.045], () => m.lathe([[0.035, -0.02], [0.035, 0.004], [0, 0.014]], 12));
  for (const [y, q] of plates) { const r = q || 0.3; if (!q) { const T: P2[] = [[0, -0.39], [0.396, 0.365], [-0.396, 0.365]], o: P2[] = []; T.forEach((a, i) => { for (const [b, k] of [[T[(i + 2) % 3], 0.05], [a, 0], [T[(i + 1) % 3], 0.05]] as [P2, number][]) o.push(k ? [lerp(a[0], b[0], k), lerp(a[1], b[1], k)] : [a[0] * 0.965, a[1] * 0.965]); }); m.mat('steel', '#a4a8ab').at([0, y, 0], () => m.plate(o, -0.003, 0.005, { r: 0.0015 }), 0, 90); } else m.mat('steel', '#a4a8ab').at([0, y, 0], () => m.lathe([[0, -0.003], [r, -0.003], [r + 0.004, 0.001], [r, 0.005], [0, 0.005]], m.lod ? 16 : 36), 0, 90); for (const f of [-0.4, 0.4]) { m.mat('steel', GALV).box(0, y + f * r, -0.01, r * 0.9, 0.026, 0.012, { r: 0.002 }); m.tube([[-0.04, y + f * r, -0.012], [-0.04, y + f * r, -0.08], [0.04, y + f * r, -0.08], [0.04, y + f * r, -0.012]], 0.003, { bend: 0.025, n: 5 }); } }
}
/** Chain between two posts `L` apart along x, hung `sag` low in the middle, its ends at y = 0: oval links by turns flat and upright. */
function chain(m: Model, L = 1.5, sag = 0.17, link = 0.06, a = '#b8281e', b = '#eceae4', k: 'plastic' | 'steel' = 'plastic'): void {
  m.hung = true; const P = (f: number): P3 => [(f - 0.5) * L, -sag * 4 * f * (1 - f), 0];
  if (m.lod) { const n = 10; for (let i = 0; i < n; i++) m.mat(k, i % 2 ? a : b).bar(P(i / n), P((i + 1) / n), link * 0.3, link * 0.3, { r: 0 }); return; }
  const len = L * (1 + (8 / 3) * (sag / L) ** 2), n = Math.max(3, Math.round(len / (link * 0.76))), r = link * 0.095;
  for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, p = P(f), q = P(f + 0.01), rz = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI, h = link / 2 - r, w = link * 0.27; m.mat(k, Math.floor(i / 3) % 2 ? a : b).at(p, () => m.at([0, 0, 0], () => m.tube([[-h + w * 0.6, 0, -w], [h - w * 0.6, 0, -w], [h, 0, 0], [h - w * 0.6, 0, w], [-h + w * 0.6, 0, w], [-h, 0, 0]], r, { closed: true, n: 4 }), 0, i % 2 ? 90 : 0), 0, 0, rz); }
}
/** Chain and padlock through two leaves of bars: the bars stand at x = ±`g`, the loop hangs in front. */
function chainLock(m: Model, g = 0.09): void {
  m.hung = true; m.mat('steel', '#8f9497'); const ring: P3[] = [[-g - 0.03, 0.03, -0.03], [-g - 0.025, 0.02, 0.035], [-g * 0.4, -0.05, 0.05], [0, -0.1, 0.052], [g * 0.4, -0.05, 0.05], [g + 0.025, 0.02, 0.035], [g + 0.03, 0.03, -0.03], [0, 0.045, -0.045]]; const N = m.lod ? 0 : 26;
  if (m.lod) m.tube(ring, 0.006, { closed: true, n: 4 }); else for (let i = 0; i < N; i++) { const f = (i / N) * ring.length, j = Math.floor(f), t = f - j, A = ring[j], B = ring[(j + 1) % ring.length], p: P3 = [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(d[0], d[2]); m.at(p, () => m.tube([[-0.013, 0, -0.009], [0.013, 0, -0.009], [0.018, 0, 0], [0.013, 0, 0.009], [-0.013, 0, 0.009], [-0.018, 0, 0]], 0.0034, { closed: true, n: 4 }), (-Math.atan2(d[2], d[0]) * 180) / Math.PI, 0, (Math.atan2(d[1], l) * 180) / Math.PI * (Math.abs(d[0]) >= 0 ? 1 : -1) + 0); }
  m.mat('chrome', '#b9bdc0').tube([[-0.016, -0.14, 0.056], [-0.016, -0.1, 0.056], [0.016, -0.1, 0.056], [0.016, -0.14, 0.056]], 0.0045, { bend: 0.014, n: 7 }); m.mat('steel', '#a98634').at([0, -0.163, 0.056], () => m.plate(rrect(0.052, 0.046, 0.008, 3), -0.011, 0.011, { r: 0.003, touch: () => 0.8 }), 0, 90); m.mat('plastic', '#1b1b1b').at([0, -0.17, 0.0675], () => m.lathe([[0.006, 0], [0.005, 0.0008], [0, 0.0008]], 10), 0, 90);
}
/** Rubber hump across a lane, one piece of 0.5 m along x, `i` even black, odd with yellow: reflectors and bolts. */
function hump(m: Model, n = 4, i0 = 0): void {
  const S: P2[] = [[-0.175, 0], [-0.17, 0.008], [-0.12, 0.03], [-0.05, 0.045], [0.05, 0.045], [0.12, 0.03], [0.17, 0.008], [0.175, 0]];
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.5; m.mat('rubber', (i + i0) % 2 ? '#8d7426' : '#232322', { touch: 0.15 }).sweep(S, [[x - 0.247, 0, 0], [x + 0.247, 0, 0]], { r: 0.006 }); if (m.lod) continue; for (const z of [-0.085, 0.085]) { m.mat('rubber', '#121212'); m.at([x, 0.035, z], () => m.lathe([[0.02, 0], [0.018, 0.006], [0.008, 0.004], [0, 0.004]], 8), 0, z > 0 ? 13 : -13); } for (const s of [-1, 1]) { m.mat('gloss', '#c9902a').at([x + 0.14, 0.022, s * 0.145], () => m.box(0, 0, 0, 0.09, 0.004, 0.026, { r: 0.001 }), 0, s * 24); } }
}
/** Foot of a folding lattice barrier: a square post with a round cap, two splayed legs with castors. */
function latticeFoot(m: Model): void {
  const O = '#d08a1e'; m.mat('paint', O).box(0, 0.62, 0, 0.075, 0.98, 0.075, { r: 0.01, grain: 'y', touch: (_x, y) => 0.45 + y * 0.5 }); m.mat('plastic', '#1f2123').at([0, 1.108, 0], () => m.lathe([[0.05, 0], [0.056, 0.012], [0.05, 0.04], [0.02, 0.054], [0, 0.056]], 14));
  for (const s of [-1, 1]) { m.mat('paint', O).tube([[0, 0.3, 0], [0, 0.16, s * 0.24], [0, 0.11, s * 0.34]], 0.019, { bend: 0.06, n: 9 }); m.mat('steel', GALV).box(0, 0.085, s * 0.34, 0.034, 0.05, 0.03, { r: 0.003 }); m.mat('rubber', '#1b1c1e').at([-0.011, 0.034, s * 0.345], () => m.lathe([[0.01, 0], [0.032, 0.001], [0.034, 0.006], [0.034, 0.016], [0.032, 0.021], [0.01, 0.022]], 14), 0, 0, -90); }
  m.mat('steel', GALV); for (const y of [0.26, 0.98]) m.at([0, y, 0.036], () => screw(m, 0, 0, 0, 0.011), 0, 90);
}
/** Card reader on a post: a slanted head with a pad, lit strip and a camera eye; the user at +z. */
function readerPost(m: Model): void {
  m.mat('steel', '#a3a7aa').box(0, 0.55, 0, 0.09, 1.08, 0.06, { r: 0.012, grain: 'y' }); m.box(0, 0.006, 0, 0.19, 0.012, 0.15, { r: 0.003, touch: 0.1 }); if (!m.lod) for (const a of [-1, 1]) for (const b of [-1, 1]) screw(m, a * 0.075, 0.012, b * 0.055, 0.008);
  m.at([0, 1.15, 0.012], () => { m.mat('plastic', '#1b1c1f').at([0, 0, 0], () => m.plate(rrect(0.16, 0.25, 0.022, 5), -0.022, 0.022, { r: 0.006 }), 0, 90); m.mat('gloss', '#10151a').box(0, 0.055, 0.0225, 0.125, 0.085, 0.002, { r: 0 }); m.mat('gloss', '#3f8f5a').box(0, 0.06, 0.0238, 0.1, 0.05, 0.001, { r: 0 }); m.mat('plastic', '#2c2f33').at([0, -0.045, 0.022], () => m.plate(rrect(0.1, 0.07, 0.014, 4), 0, 0.003, { r: 0.001 }), 0, 90); m.mat('gloss', '#3d6ea8').box(0, -0.096, 0.0228, 0.1, 0.006, 0.002, { r: 0 }); m.mat('gloss', '#0b0d10').at([0, 0.11, 0.022], () => disc(m, 0.008, 0.003, 12), 0, 90); }, 0, -20);
}

// ------------------------------------------------------------------------------------------------ on walls
/** Bullet camera on an arm: plate at the wall, ball joint, housing under a sun shield, looking out and down. */
function bulletCamera(m: Model, pitch = 14, yaw = 0, arm = 0.1, hex = '#dddcd6'): void {
  m.hung = true; m.mat('plastic', hex).at([0, 0, 0], () => m.lathe([[0.036, 0], [0.036, 0.008], [0.03, 0.013], [0.016, 0.016]], 18), 0, 90); m.tube([[0, 0, 0.01], [0, 0, arm * 0.6], [0, -0.014, arm]], 0.0105, { bend: 0.02, n: 9 }); m.at([0, -0.02, arm], () => m.lathe([[0.004, -0.018], [0.018, -0.008], [0.018, 0.008], [0.004, 0.018]], 12));
  m.at([0, -0.045, arm + 0.03], () => { m.mat('plastic', hex).at([0, 0, -0.07], () => m.lathe([[0, 0], [0.026, 0.002], [0.034, 0.012], [0.034, 0.14], [0.037, 0.142], [0.037, 0.156], [0.032, 0.158], [0.031, 0.15], [0, 0.15]], m.lod ? 10 : 20), 0, 90); m.mat('gloss', '#0c0e12').at([0, 0, 0.0805], () => m.lathe([[0.03, 0], [0.012, 0.002], [0.01, 0.005], [0, 0.006]], 18), 0, 90);
    m.mat('plastic', hex).sheet((u, v) => { const a = (u - 0.5) * 2.5; return [-Math.sin(a) * 0.041, Math.cos(a) * 0.041, -0.06 + v * 0.18]; }, m.lod ? 3 : 8, 1, 0.003, { su: 0.1, sv: 0.18 }); }, yaw, pitch);
  m.mat('rubber', '#2a2b2d').tube([[0.012, -0.03, arm - 0.03], [0.03, -0.075, arm * 0.5], [0.022, -0.03, 0.006]], 0.0035, { bend: 0.03, n: 5 });
}
/** Dome camera under a ceiling (y = 0). */
function domeCamera(m: Model): void { m.hung = true; m.mat('plastic', '#e2e1db').lathe([[0.038, -0.03], [0.056, -0.03], [0.062, -0.022], [0.062, 0]], m.lod ? 12 : 24); m.mat('gloss', '#15181c').lathe([[0, -0.07], [0.02, -0.067], [0.036, -0.054], [0.043, -0.036], [0.043, -0.03]], m.lod ? 10 : 20); }
/** LED floodlight on its yoke, ribs behind, looking out and down; the lit face is at the front (add light yourself). */
function floodLight(m: Model, w = 0.34, h = 0.26, pitch = 24): void {
  m.hung = true; m.mat('paint', '#2a2c30').box(0, 0, 0.006, 0.07, 0.11, 0.008, { r: 0.002 }); m.tube([[-w / 2 - 0.016, 0, 0.13], [-w / 2 - 0.016, 0, 0.016], [w / 2 + 0.016, 0, 0.016], [w / 2 + 0.016, 0, 0.13]], 0.009, { bend: 0.03, n: 6 });
  m.at([0, 0, 0.13], () => { m.mat('paint', '#25272b').box(0, 0, 0, w, h, 0.05, { r: 0.01 }); if (!m.lod) for (let i = 0; i < 9; i++) m.box(-w / 2 + 0.035 + (i * (w - 0.07)) / 8, 0, -0.036, 0.004, h * 0.8, 0.026, { r: 0 }); m.mat('gloss', '#cfd3d2').box(0, 0, 0.0262, w - 0.05, h - 0.05, 0.002, { r: 0 }); for (const s of [-1, 1]) { m.mat('steel', GALV).at([s * (w / 2 + 0.004), 0, 0], () => m.lathe([[0.014, 0], [0.014, 0.012], [0, 0.014]], 10), 0, 0, -s * 90); } }, 0, pitch);
}
/** Outdoor unit of a split cooler on two brackets, 0.84 wide: the wall at z = 0, its foot at y = 0. One version for near and far: `m.lod` is not asked. */
function outdoorUnit(m: Model, boxed = true): void {
  m.hung = true; const C = '#cfccc2', cx = -0.12, cy = 0.3, R = 0.222, zf = 0.42; m.mat('paint', C);
  m.box(0, 0.3, 0.27, 0.82, 0.56, 0.3, { r: 0.014, grain: 'x' }); m.box(0, 0.589, 0.27, 0.845, 0.02, 0.325, { r: 0.007 }); m.box(0.285, 0.3, 0.4215, 0.23, 0.53, 0.004, { r: 0.002, grain: 'y' });
  m.mat('plastic', '#1b1d1f').at([cx, cy, zf], () => m.lathe([[R, 0.001], [R * 0.3, 0.0012], [0, 0.0012]], 20), 0, 90); for (let k = 0; k < 3; k++) m.at([cx, cy, zf + 0.002], () => m.at([0, 0, 0], () => m.mat('plastic', '#54585b').plate([[0.03, -0.03], [0.09, -0.075], [0.19, -0.06], [0.2, 0.03], [0.1, 0.045], [0.035, 0.03]], 0, 0.002, { r: 0 }), 0, 90), 0, 0, k * 120 + 17);
  m.mat('steel', '#a9a79f'); for (const f of [1.02, 0.84, 0.66, 0.48, 0.3]) { const r = R * f; m.at([cx, cy, zf + 0.012], () => m.lathe([[r + 0.0035, 0], [r, 0.004], [r - 0.0035, 0]], 18), 0, 90); } for (let k = 0; k < 4; k++) m.at([cx, cy, zf + 0.011], () => m.box(0, 0, 0, R * 2.04, 0.006, 0.004, { r: 0 }), 0, 0, k * 45); m.at([cx, cy, zf + 0.01], () => m.lathe([[0.052, 0], [0.05, 0.007], [0.03, 0.01], [0, 0.011]], 14), 0, 90);
  m.mat('paint', '#8f8c82'); for (let k = 0; k < 6; k++) m.box(0.285, 0.1 + k * 0.03, 0.4245, 0.17, 0.011, 0.004, { r: 0 }); m.mat('plastic', '#3b3e42').box(0.375, 0.4, 0.3, 0.07, 0.1, 0.16, { r: 0.006 });
  if (boxed) { m.mat('paint', '#5f5e5a', { touch: 0.2 }); for (const s of [-0.3, 0.3]) { m.box(s, -0.004, 0.22, 0.034, 0.034, 0.44, { r: 0.003, grain: 'z' }); m.bar([s, -0.24, 0.014], [s, -0.02, 0.38], 0.026, 0.026, { r: 0.002 }); m.box(s, -0.12, 0.008, 0.034, 0.3, 0.008, { r: 0.001 }); m.mat('rubber', '#1a1a1a').box(s, 0.0165, 0.27, 0.05, 0.012, 0.09, { r: 0 }); m.mat('paint', '#5f5e5a', { touch: 0.2 }); } }
  m.mat('rubber', '#26272a').tube([[0.4, 0.34, 0.25], [0.47, 0.33, 0.22], [0.505, 0.44, 0.14], [0.505, 0.5, 0.05], [0.505, 0.5, -0.12]], 0.018, { bend: 0.06, n: 6 }); m.mat('plastic', '#8b897f').tube([[0.3, 0.03, 0.2], [0.33, -0.1, 0.08], [0.35, -0.75, 0.03]], 0.0095, { bend: 0.05, n: 5 });
}
/** Lever handle on its plate, lock below; on a leaf whose face is z = 0. `s` 1: the lever points to +x. */
export function lever(m: Model, s = 1): void {
  m.hung = true; m.mat('steel', '#aeb2b5').at([0, 0, 0], () => m.plate(rrect(0.042, 0.22, 0.01, 3), 0, 0.005, { r: 0.0015 }), 0, 90); m.mat('chrome', '#c1c5c8').at([0, 0.045, 0.005], () => m.lathe([[0.013, 0], [0.011, 0.012], [0.0085, 0.016], [0.0085, 0.05]], 12), 0, 90); m.tube([[0, 0.045, 0.05], [s * 0.012, 0.045, 0.052], [s * 0.118, 0.041, 0.05], [s * 0.126, 0.041, 0.04]], 0.0088, { bend: 0.01, n: 9, touch: 0.95 });
  m.mat('steel', '#8d9195').at([0, -0.05, 0.005], () => m.lathe([[0.011, 0], [0.01, 0.003], [0, 0.003]], 12), 0, 90); m.mat('plastic', '#111').box(0, -0.05, 0.0085, 0.0025, 0.01, 0.001, { r: 0 }); for (const y of [-0.095, 0.095]) { m.mat('chrome', '#9da1a4').at([0, y, 0.005], () => screw(m, 0, 0, 0, 0.005), 0, 90); }
}
/** Upright bar handle, `h` long, standing 5 cm off the leaf. */
export function pull(m: Model, h = 0.4, r = 0.012): void { m.hung = true; m.mat('chrome', '#bfc3c6').tube([[0, -h / 2, 0.052], [0, h / 2, 0.052]], r, { n: 12, touch: 0.95 }); for (const s of [-1, 1]) { m.tube([[0, s * h * 0.38, 0], [0, s * h * 0.38, 0.05]], r * 0.75, { n: 9, cap: false }); m.at([0, s * h * 0.38, 0], () => m.lathe([[r * 1.7, 0], [r * 1.6, 0.004], [r, 0.005]], 12), 0, 90); } }

export const STREET: Record<string, (m: Model, a: number[]) => void> = {
  seat_unit: (m) => seatUnit(m), chair_mono: monoChair, counter_inox: (m, a) => inoxCounter(m, a[0], a[1], a[2], a[3]), sink_inox: (m, a) => inoxSink(m, a[0], a[1], a[2], a[3]), trough: (m, a) => trough(m, a[0], a[1], a[2]), pot_ring: (m, a) => potOnRing(m, a[0], a[1], a[2]),
  milk_can: milkCan, drum: (m, a) => drum(m, a[0], a[1], a[2]), pump, boom: (m, a) => boom(m, a[0]), sign_board: (m, a) => signBoard(m, a[0], a[1], a[2], a[3]), sign_post: (m) => signPost(m), chain: (m, a) => chain(m, a[0], a[1]), chain_steel: (m, a) => chain(m, a[0], a[1], 0.045, '#8f9497', '#8f9497', 'steel'), chain_lock: (m, a) => chainLock(m, a[0]),
  hump: (m, a) => hump(m, a[0], a[1]), foot_lattice: latticeFoot, reader_post: readerPost, camera_bullet: (m, a) => bulletCamera(m, a[0], a[1], a[2]), camera_dome: domeCamera, flood_led: (m, a) => floodLight(m, a[0], a[1], a[2]), ac_outdoor: (m) => outdoorUnit(m), door_lever: (m, a) => lever(m, a[0]), door_pull: (m, a) => pull(m, a[0], a[1]),
};

