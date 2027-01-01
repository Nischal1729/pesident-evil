import { type Model, rrect, type P3 } from './mesh';

/**
 * The red cafe on GJB's 1st floor and the reading hall behind the Quad's west side (sources: reference/GJB_PLAN.md; 2025 tour 9:09–9:36):
 * low black leather chairs in oak frames, the plank settee with loose cushions, the reeded walnut partition, the long red counter.
 */
const OAK = '#b27a40', OAK_DK = '#8a5a2e', BLACK = '#1d1f22', WALNUT = '#67422f', UMBER = '#3d251c';

/** Lounge chair, 0.76 wide: an oak frame with flat arms, black hide in cross channels on seat and back. Looks to +z. */
function lounger(m: Model): void {
  m.mat('wood', OAK, { tint: true });
  for (const s of [-1, 1]) {
    const x = s * 0.35;
    m.bar([x, 0, 0.33], [x, 0.56, 0.3], 0.036, 0.05, { r: 0.008, touch: 0.4 }); m.bar([x, 0, -0.36], [x, 0.56, -0.3], 0.036, 0.05, { r: 0.008, touch: 0.4 });
    m.at([x, 0.575, 0.0], () => m.plate([[-0.036, -0.4], [0.036, -0.4], [0.045, 0.1], [0.045, 0.37], [0.03, 0.39], [-0.03, 0.39], [-0.045, 0.37], [-0.045, 0.1]], -0.014, 0.014, { r: 0.006, grain: 'z', touch: () => 0.85 }), 0, 2);
    m.bar([x, 0.24, 0.32], [x, 0.18, -0.33], 0.026, 0.06, { r: 0.006 });
  }
  for (const [z, y] of [[0.31, 0.23], [-0.3, 0.2]]) m.box(0, y, z, 0.67, 0.06, 0.026, { r: 0.006, grain: 'x' });
  m.mat('hide', BLACK, { tint: true });
  const n = m.lod ? 2 : 6, d = 0.6 / n;
  m.at([0, 0.33, 0.02], () => { m.box(0, -0.035, 0, 0.62, 0.07, 0.6, { r: 0.02 }); for (let i = 0; i < n; i++) m.cushion(0, 0.03, -0.3 + (i + 0.5) * d, 0.62, 0.075, d - 0.002, 0.018, 0.006, { n: 3, touch: (p, q) => 0.85 - Math.hypot(p, q) * 0.5 }); }, 0, 5);
  m.at([0, 0.6, -0.33], () => { m.box(0, 0, -0.03, 0.61, 0.52, 0.045, { r: 0.016 }); const k = m.lod ? 2 : 6, h = 0.52 / k; for (let i = 0; i < k; i++) m.cushion(0, -0.26 + (i + 0.5) * h, 0.012, 0.61, h - 0.002, 0.07, 0.018, 0.005, { n: 3, touch: () => 0.7 }); }, 0, -17);
}

/** Plank settee, `n` seats of 0.74: a low oak box with a high back and a ledge at its left end, loose black cushions. Looks to +z. */
function plankSettee(m: Model, n = 2): void {
  const w = n * 0.74 + 0.1, D = 0.82;
  m.mat('wood', OAK, { tint: true });
  m.box(0, 0.36, -D / 2 + 0.018, w, 0.62, 0.036, { r: 0.006, grain: 'x', touch: 0.55 }); for (const s of [-1, 1]) m.box(s * (w / 2 - 0.018), 0.32, 0.0, 0.036, 0.52, D - 0.075, { r: 0.006, grain: 'z', touch: 0.6 });
  m.box(0, 0.2, 0.0, w - 0.08, 0.06, D - 0.08, { r: 0.004, grain: 'x' }); m.box(0, 0.19, D / 2 - 0.05, w - 0.075, 0.12, 0.03, { r: 0.005, grain: 'x', touch: 0.4 });
  m.mat('wood', OAK_DK, { tint: true }); for (const s of [-1, 1]) for (const z of [-0.3, 0.3]) m.box(s * (w / 2 - 0.09), 0.06, z, 0.07, 0.12, 0.07, { r: 0.005, grain: 'y', touch: 0.3 });
  m.mat('hide', BLACK, { tint: true });
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.72;
    m.at([x, 0.32, 0.03], () => m.cushion(0, 0, 0, 0.71, 0.2, 0.68, 0.06, 0.035, { touch: (p, q) => 0.95 - Math.hypot(p, q) * 1.1 }), i % 2 ? 1.5 : -1);
    m.at([x + 0.01, 0.58, -0.245], () => m.cushion(0, 0, 0, 0.69, 0.4, 0.2, 0.07, 0.03, { touch: () => 0.6 }), i % 2 ? -2 : 2, -14, i % 2 ? 3 : -2);
  }
}

/** Table with a smooth white top in an oak edge, on tapered oak legs. */
function paleTable(m: Model, w = 1.2, d = 0.75, h = 0.785): void {
  m.mat('lam', '#e6e2d8', { tint: true }).plate(rrect(w, d, 0.018, m.lod ? 1 : 4), h - 0.028, h, { r: 0.003, side: ['wood', OAK], touch: () => 0.6 });
  m.mat('wood', OAK); const a = w / 2 - 0.06, b = d / 2 - 0.06;
  for (const s of [-1, 1]) { for (const t of [-1, 1]) m.sweep([[-0.026, -0.026], [0.026, -0.026], [0.026, 0.026], [-0.026, 0.026]], [[s * (a + 0.01), 0, t * (b + 0.01)], [s * a, h - 0.028, t * b]], { r: 0.006, touch: () => 0.45 }); m.box(s * a, h - 0.07, 0, 0.02, 0.07, b * 2 - 0.05, { r: 0.003 }); m.box(0, h - 0.07, s * b, a * 2 - 0.05, 0.07, 0.02, { r: 0.003 }); }
}

/** Low table: rounded oak top on a frame of square legs, a shelf of slats. */
function lowTable(m: Model, w = 1.1, d = 0.5, h = 0.38): void {
  m.mat('wood', OAK, { tint: true }).plate(rrect(w, d, 0.03, m.lod ? 2 : 4), h - 0.03, h, { r: 0.006, grain: 'x', touch: () => 0.68 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(s * (w / 2 - 0.07), (h - 0.03) / 2, t * (d / 2 - 0.06), 0.045, h - 0.03, 0.045, { r: 0.006, grain: 'y', touch: 0.4 });
  for (const t of [-1, 1]) m.box(0, h - 0.065, t * (d / 2 - 0.06), w - 0.19, 0.06, 0.02, { r: 0.003, grain: 'x' }); if (m.lod) return;
  for (const s of [-1, 1]) m.box(s * (w / 2 - 0.07), 0.12, 0, 0.025, 0.035, d - 0.17, { r: 0.003, grain: 'z' }); for (let i = 0; i < 4; i++) m.box(0, 0.145, (i - 1.5) * 0.085, w - 0.12, 0.014, 0.055, { r: 0.003, grain: 'x' });
}

/** Upright reeds side by side, `l` wide and `h` high, on the plane z = 0, standing out to +z. */
function reeds(m: Model, l: number, h: number, pitch = 0.055): void {
  if (m.lod) { m.box(0, h / 2, 0.005, l, h, 0.01, { r: 0, grain: 'y' }); return; }
  const n = Math.max(2, Math.round(l / pitch)), p = l / n, S = 3;
  m.sheet((u, v) => { const x = u * n, f = x - Math.floor(Math.min(x, n - 1e-6)), a = Math.PI * (x >= n ? 1 : f); return [-l / 2 + u * l, h * v, 0.002 + Math.sin(a) * p * 0.42]; }, n * S, 1, 0.001, { touch: (_u, v) => 0.25 + 0.4 * v });
}

/** Partition of reeded walnut, chest high: front, back and ends reeded, two smooth panels in the front, a cap with a pale edge at its right end. Front at +z. */
function reededBar(m: Model, w = 6, d = 0.8, h = 1.15): void {
  const cap = 0.035, H = h - cap, seams = [-w / 2 + 0.03, -w * 0.18, -w * 0.07, w / 2 - 0.03];
  m.mat('wood', UMBER).box(0, 0.03, 0, w - 0.1, 0.06, d - 0.12, { r: 0, touch: 0.15 }); m.mat('wood', WALNUT, { tint: true }).box(0, H / 2 + 0.03, 0, w - 0.05, H - 0.06, d - 0.05, { r: 0, grain: 'y' });
  for (let i = 0; i < 3; i++) { const a = seams[i], b = seams[i + 1]; m.at([(a + b) / 2, 0.06, d / 2 - 0.025], () => { if (i === 1) m.box(0, (H - 0.06) / 2, 0.012, b - a - 0.006, H - 0.06, 0.024, { r: 0.003, grain: 'y', touch: 0.6 }); else reeds(m, b - a, H - 0.06); }); }
  m.at([0, 0.06, -d / 2 + 0.025], () => reeds(m, w - 0.06, H - 0.06), 180);
  for (const s of [-1, 1]) m.at([s * (w / 2 - 0.025), 0.06, 0], () => reeds(m, d - 0.06, H - 0.06), s * 90);
  m.mat('wood', UMBER, { tint: false }).box(0, h - cap / 2, 0, w, cap, d, { r: 0.006, grain: 'x', touch: 0.8 });
  m.mat('wood', OAK).box(w / 2 + 0.006, h / 2 + 0.02, 0, 0.014, h - 0.06, d + 0.004, { r: 0.004, grain: 'y', touch: 0.6 });
}

/** The red counter: plastered front in the wall's colour with fine joints on a dark plinth, thin dark stone top; behind, oak doors under an open shelf. Front at +z. */
function redCounter(m: Model, w = 7.6, d = 0.68, h = 1.09): void {
  const t = 0.03, n = Math.max(2, Math.round(w / 1.27)), p = w / n;
  m.mat('paint', '#1f1c1b').box(0, 0.05, 0, w - 0.14, 0.1, d - 0.14, { r: 0, touch: 0.15 });
  m.mat('paint', '#8a3a3c', { tint: true });
  for (let i = 0; i < n; i++) m.box(-w / 2 + p * (i + 0.5), 0.1 + (h - t - 0.13) / 2, d / 2 - 0.03, p - 0.005, h - t - 0.13, 0.05, { r: 0.004, grain: 'y', touch: (_x, y) => 0.38 + 0.2 * (y + 0.4) });
  for (const s of [-1, 1]) m.box(s * (w / 2 - 0.02), 0.1 + (h - t - 0.13) / 2, -0.015, 0.04, h - t - 0.13, d - 0.04, { r: 0.004, grain: 'y', touch: 0.45 });
  m.mat('paint', '#2a1513').box(0, h - t - 0.02, 0.0, w - 0.05, 0.03, d - 0.05, { r: 0 }); // shadow joint under the top
  m.mat('stone', '#2b2a2a').plate(rrect(w + 0.05, d + 0.05, 0.012, 2), h - t, h, { r: 0.004, touch: () => 0.7 });
  m.mat('wood', OAK_DK); m.box(0, 0.68, -d / 2 + 0.2, w - 0.09, 0.022, 0.36, { r: 0.002, grain: 'x' }); m.box(0, 0.38, 0.0, w - 0.09, 0.56, 0.02, { r: 0, grain: 'x' });
  const k = Math.round(w / 0.63), q = (w - 0.09) / k; for (let i = 0; i < k; i++) { const x = -w / 2 + 0.045 + q * (i + 0.5); m.box(x, 0.385, -d / 2 + 0.035, q - 0.004, 0.57, 0.02, { r: 0.003, grain: 'y', touch: 0.55 }); if (!m.lod) { m.box(x - q / 2 + 0.002, 0.86, -d / 2 + 0.2, 0.018, 0.34, 0.34, { r: 0.002 }); } }
  if (m.lod) return; m.mat('steel', '#b4b8ba'); for (let i = 0; i < k; i++) { const x = -w / 2 + 0.045 + q * (i + 0.5) + (i % 2 ? -1 : 1) * (q / 2 - 0.06); m.tube([[x, 0.5, -d / 2 + 0.025], [x, 0.5, -d / 2 - 0.006], [x, 0.62, -d / 2 - 0.006], [x, 0.62, -d / 2 + 0.025]] as P3[], 0.0045, { bend: 0.008, n: 5 }); }
}

/** Black screen on copper rods: the panel's middle at y = 0, rods up to `up`. Shows its dark face to +z and −z. */
function rodScreen(m: Model, w = 2.4, h = 0.42, up = 1.4, rods = 4): void {
  m.hung = true;
  m.mat('paint', '#121315', { touch: 0.6 }).box(0, 0, 0, w, h, 0.07, { r: 0.006 }); m.mat('gloss', '#08090b', { touch: 0.8 }); for (const s of [-1, 1]) m.box(0, 0.004, s * 0.0355, w - 0.05, h - 0.06, 0.003, { r: 0 });
  m.mat('brass', '#a05f38'); for (let i = 0; i < rods; i++) { const x = -w / 2 + w * ((i + 0.5) / rods); m.tube([[x, h / 2, 0], [x, up, 0]], 0.007, { n: 6, cap: false }); m.at([x, up - 0.012, 0], () => m.lathe([[0.03, 0], [0.03, 0.012]], 12)); m.at([x, h / 2, 0], () => m.lathe([[0.013, 0], [0.013, 0.02], [0.007, 0.024]], 8)); }
}

/** Free-standing panel in sage paint with framed prints on both sides (plain colour fields, nothing readable). Faces ±z. */
function artPanel(m: Model, w = 1.05, h = 2.15): void {
  m.mat('paint', '#8c9488', { tint: true }).box(0, h / 2 + 0.02, 0, w, h, 0.11, { r: 0.006, touch: (_x, y) => 0.42 + 0.1 * (y / h) }); m.mat('steel', '#2b2e31').box(0, 0.012, 0, w - 0.06, 0.024, 0.34, { r: 0.004 });
  const INK = ['#2d4f86', '#c9972f', '#a8452f', '#3e6b4a', '#6b4a7c', '#2f7f86', '#d8b45a', '#8a2f3c'], P: [number, number, number, number][] = [[0, 1.86, 0.34, 0.44], [-0.33, 1.52, 0.26, 0.34], [0.3, 1.5, 0.3, 0.24], [0.02, 1.37, 0.22, 0.3], [-0.34, 1.1, 0.22, 0.28], [0.31, 1.12, 0.26, 0.36], [0.0, 0.98, 0.24, 0.3], [-0.31, 0.72, 0.3, 0.24], [0.3, 0.7, 0.24, 0.3], [0.0, 0.58, 0.22, 0.28]];
  for (const s of [0, 180]) m.at([0, 0, 0], () => P.forEach(([x, y, a, b], i) => {
    const k = (i * 5 + (s ? 3 : 0)) % 8, z = 0.055; m.mat('paint', '#131416', { touch: 0.6 }).box(x, y, z + 0.008, a, b, 0.018, { r: 0.002 }); if (m.lod) { m.mat('paint', INK[k]).box(x, y, z + 0.018, a - 0.05, b - 0.05, 0.003, { r: 0 }); return; }
    m.mat('paint', '#e8e5dc').box(x, y, z + 0.0175, a - 0.03, b - 0.03, 0.002, { r: 0 }); m.mat('paint', INK[k]).box(x, y + b * 0.05, z + 0.019, a - 0.09, b - 0.13, 0.002, { r: 0 }); m.mat('paint', INK[(k + 3) % 8]).box(x - a * 0.08, y - b * 0.02, z + 0.0205, a * 0.3, b * 0.34, 0.002, { r: 0 }); m.mat('paint', '#3a3c40').box(x, y - b / 2 + 0.045, z + 0.019, a * 0.45, 0.008, 0.002, { r: 0 });
  }), s);
}

/** Column in walnut boards from y 0 to `h`, `s` square: a slate foot `b` high, seams, a steel band under the ceiling. */
function cladColumn(m: Model, s = 0.62, h = 3.6, b = 1.1, hex = WALNUT): void {
  m.mat('stone', '#4a5058').box(0, b / 2, 0, s + 0.04, b, s + 0.04, { r: 0.006, touch: 0.4 }); m.mat('paint', '#15110f').box(0, b + 0.006, 0, s - 0.03, 0.014, s - 0.03, { r: 0 });
  m.mat('wood', hex, { tint: true }); const y0 = b + 0.012, H = h - y0 - 0.09;
  for (const r of [0, 90, 180, 270]) m.at([0, 0, 0], () => { for (const k of [-1, 1]) m.box((k * s) / 4, y0 + H / 2, s / 2 - 0.01, s / 2 - 0.004, H, 0.02, { r: 0.003, grain: 'y', touch: (_x, y) => 0.5 + 0.1 * (y / H) }); }, r);
  m.mat('steel', '#a9adb0').box(0, h - 0.045, 0, s - 0.01, 0.09, s - 0.01, { r: 0.002 });
}

const H = (n?: number): string => '#' + (n ?? 0).toString(16).padStart(6, '0');
/** name → model; numbers after ~ are passed on. */
export const CAFE: Record<string, (m: Model, a: number[]) => void> = {
  lounger, settee_plank: (m, a) => plankSettee(m, a[0]), table_pale: (m, a) => paleTable(m, a[0], a[1], a[2]), table_low: (m, a) => lowTable(m, a[0], a[1], a[2]), bar_reeded: (m, a) => reededBar(m, a[0], a[1], a[2]), counter_red: (m, a) => redCounter(m, a[0], a[1], a[2]),
  panel_art: (m, a) => artPanel(m, a[0], a[1]), screen_rods: (m, a) => rodScreen(m, a[0], a[1], a[2], a[3]), column_clad: (m, a) => cladColumn(m, a[0], a[1], a[2], a[3] === undefined ? undefined : H(a[3])),
};
