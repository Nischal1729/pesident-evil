import { rrect, type Model, type P2, type P3 } from './mesh';
import { glide, screw } from './parts';

/** Folding tables and two-seat desks of the dresser; what builders leave behind: slabs, pipes, drain lids, planks, a barrier. */
const rnd = (a: number, b = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const FRAME = '#3a4046', LAMI = '#cfc9ba';

/** Folding table, 1.5 × 0.75 as the dresser uses it: laminate with a rubber edge, tube legs that fold on braces. */
function foldTable(m: Model, l = 1.5, d = 0.75, h = 0.75): void {
  const f = m.lod; m.mat('lam', LAMI, { touch: 0.75 }).plate(rrect(l, d, 0.03, f ? 1 : 4), h - 0.028, h, { r: f ? 0 : 0.004, grain: 'x', side: ['rubber', '#2f2b27'] });
  m.mat('paint', FRAME, { touch: 0.4 }); for (const s of [-1, 1]) { m.box(0, h - 0.05, s * (d / 2 - 0.055), l - 0.1, 0.044, 0.024, { r: 0.003 }); m.box(s * (l / 2 - 0.045), h - 0.05, 0, 0.024, 0.044, d - 0.11, { r: 0.003 }); }
  for (const s of [-1, 1]) {
    const x = s * (l / 2 - 0.13), z = d / 2 - 0.085; m.mat('paint', FRAME, { touch: 0.5 }).tube([[x + s * 0.03, 0.014, -z - 0.015], [x, h - 0.06, -z], [x, h - 0.06, z], [x + s * 0.03, 0.014, z + 0.015]], 0.0135, { bend: 0.05, n: f ? 4 : 8 }); m.tube([[x + s * 0.024, 0.15, -z - 0.011], [x + s * 0.024, 0.15, z + 0.011]], 0.0105, { n: f ? 4 : 7 });
    for (const t of [-1, 1]) { m.mat('steel', '#8a8f93').bar([x + s * 0.011, 0.44, t * (z - 0.014)], [x - s * 0.25, h - 0.05, t * (z - 0.014)], 0.005, 0.017, { r: 0.001 }); if (!f) { glide(m, x + s * 0.03, t * (z + 0.015), 0.0165); m.mat('chrome', '#a5a9ac').at([x + s * 0.011, 0.44, t * (z - 0.011)], () => screw(m, 0, 0, 0, 0.007), 0, t * 90); } }
  }
}
/** Two sheets of an examination on the desk: ruled, a printed head, a few lines written. */
function answerSheet(m: Model, x: number, y: number, z: number, turn: number, k: number): void {
  m.at([x, y, z], () => {
    m.mat('lam', '#eceae2', { touch: 0.5 }).sheet((u, v) => { const a = (0.5 - u) * 0.21, b = (v - 0.5) * 0.297, c = Math.max(0, (a * Math.cos(k * 2.1) + b * Math.sin(k * 2.1)) * 6 - 0.45); return [-a, 0.0012 + c * c * 0.045, -b]; }, m.lod ? 1 : 5, m.lod ? 1 : 6, 0.0006, { one: true });
    if (m.lod) return; m.mat('lam', '#4a4d57').box(0, 0.0019, -0.118, 0.13, 0.0004, 0.006, { r: 0 }); for (let i = 0; i < 9; i++) { const w = 0.16 - (i % 4 === 3 ? 0.07 * rnd(k, i) : 0.02 * rnd(i, k)), ink = i < 2 + k * 2; m.mat('lam', ink ? '#33458a' : '#a9b0bc').box(-0.08 + w / 2, 0.0019, -0.095 + i * 0.021, w, 0.0003, ink ? 0.0034 : 0.0009, { r: 0 }); }
  }, turn);
}
/** Two-seat bench-desk, the sitter at +z: writing board, book shelf, board against the knees, square tube. `exam` 1: papers and a pen. */
function benchDesk(m: Model, exam = 0): void {
  const f = m.lod; m.mat('lam', LAMI, { touch: 0.8 }).plate(rrect(1.2, 0.42, 0.016, f ? 1 : 4), 0.743, 0.7675, { r: f ? 0 : 0.005, grain: 'x', side: ['ply', '#94724b'] }); m.mat('ply', '#94724b', { touch: 0.5 }).plate(rrect(1.07, 0.3, 0.006, 1), 0.594, 0.606, { r: f ? 0 : 0.002, grain: 'x' }); m.box(0, 0.565, -0.168, 1.07, 0.31, 0.012, { r: 0.002, grain: 'x' });
  for (const s of [-1, 1]) {
    const x = s * 0.55; m.mat('paint', FRAME, { touch: 0.45 }); for (const z of [-0.17, 0.17]) m.box(x, 0.373, z, 0.028, 0.738, 0.028, { r: f ? 0 : 0.004, grain: 'y' }); for (const y of [0.12, 0.728]) m.box(x, y, 0, 0.026, 0.028, 0.314, { r: f ? 0 : 0.003, grain: 'z' }); m.box(x, 0.588, 0, 0.016, 0.02, 0.314, { r: 0.002, grain: 'z' });
    if (!f) for (const z of [-0.17, 0.17]) { m.mat('rubber', '#1a1a1a').box(x, 0.008, z, 0.033, 0.018, 0.033, { r: 0.004 }); m.mat('chrome', '#a0a4a7'); m.at([x - s * 0.02, 0.7675, z * 0.8], () => screw(m, 0, 0, 0, 0.005)); }
  }
  m.mat('paint', FRAME, { touch: 0.6 }).box(0, 0.12, 0, 1.074, 0.028, 0.026, { r: f ? 0 : 0.003 }); if (!f) for (const x of [-0.3, 0.3]) { m.mat('chrome', '#a0a4a7'); for (const y of [0.46, 0.67]) m.at([x, y, -0.1745], () => screw(m, 0, 0, 0, 0.006), 0, -90); }
  if (!exam) return; answerSheet(m, -0.28, 0.7677, 0.02, 6, 1); answerSheet(m, 0.26, 0.7677, 0.03, -8, 2); answerSheet(m, 0.31, 0.769, -0.03, 17, 0); if (!f) { m.mat('plastic', '#1d3f9a').tube([[-0.125, 0.7725, 0.085], [-0.02, 0.7725, 0.022]], 0.0042, { n: 7 }); m.mat('plastic', '#15161a').tube([[-0.02, 0.7725, 0.022], [0.01, 0.7725, 0.004]], 0.0048, { n: 7 }); }
}

/** Precast slabs in a stack on timber: `n` of them, `l` × `w` metres, their edges knocked about. */
function slabStack(m: Model, n = 4, l = 4.2, w = 1.2, k = 0): void {
  const f = m.lod; for (let i = 0; i < n; i++) {
    const y = i * 0.225 + 0.075, ox = (rnd(i, k) - 0.5) * 0.14, oz = (rnd(k, i + 4) - 0.5) * 0.08, L = l / 2, W = w / 2, P: P2[] = [];
    for (const [cx, cz, e] of [[L, W, 0], [-L, W, 1], [-L, -W, 2], [L, -W, 3]] as [number, number, number][]) { const a = 0.02 + 0.13 * rnd(i * 4 + e, k) ** 4, b = 0.02 + 0.1 * rnd(i + e * 7, k + 1) ** 4, q: P2[] = [[cx, cz - Math.sign(cz) * b], [cx - Math.sign(cx) * a * 0.45, cz - Math.sign(cz) * b * 0.35], [cx - Math.sign(cx) * a, cz]]; P.push(...(e % 2 ? q.reverse() : q)); }
    m.mat('concrete', ['#a8a49a', '#9c988e', '#b0aca1'][i % 3], { touch: 0.35 }).at([ox, y, oz], () => m.plate(P, 0, 0.15, { r: f ? 0 : 0.012, grain: 'x' }), (rnd(i, k + 9) - 0.5) * 2);
    if (!f) for (const x of [-l * 0.3, l * 0.3]) { m.mat('steel', '#6f4a36', { touch: 0.2 }).tube([[ox + x - 0.07, y + 0.145, oz], [ox + x - 0.05, y + 0.19, oz], [ox + x + 0.05, y + 0.19, oz], [ox + x + 0.07, y + 0.145, oz]], 0.006, { bend: 0.03, n: 5 }); }
    m.mat('wood', '#8f7350', { touch: 0.3 }); for (const x of [-l * 0.34, 0.1 * (i % 2), l * 0.34]) m.box(x, y - 0.0375, oz * 0.5, 0.085, 0.075, w * (0.94 + 0.12 * rnd(i, x)), { r: f ? 0 : 0.005, grain: 'z' });
  }
}
/** Pipes left over, `n` of them `l` long in two rows, along z, open at their ends. */
function pipes(m: Model, n = 7, l = 4.1, r = 0.075): void {
  const row = Math.ceil((n + 0.5) / 2); m.mat('wood', '#8f7350', { touch: 0.3 }); for (const z of [-l * 0.32, l * 0.32]) m.box(0, 0.028, z, row * r * 2.1 + 0.16, 0.056, 0.075, { r: 0.004, grain: 'x' });
  for (let i = 0; i < n; i++) {
    const up = i >= row, x = (up ? i - row + 0.5 : i) * r * 2.03 - ((row - 1) / 2) * r * 2.03, y = 0.056 + r + (up ? r * 1.76 : 0), z = -l / 2 + (rnd(i, 3) - 0.5) * 0.3, L = l + (rnd(i, 8) - 0.5) * 0.16;
    m.mat('concrete', i % 3 ? '#a9a69c' : '#8f8c83', { touch: 0.4 }).at([x, y, z], () => m.lathe([[r * 0.78, L * 0.5], [r * 0.78, 0], [r, 0], [r, L], [r * 0.78, L], [r * 0.78, L * 0.5]], 16), rnd(i, 5) * 1.4 - 0.7, 90);
  }
}
/** Two concrete lids on a drain, `w` × `d`, their lifting slots and broken corners; they lie on y = 0. */
function drainLid(m: Model, w = 1.5, d = 1.3, t = 0.05): void {
  const f = m.lod; for (const s of [-1, 1]) m.at([s * (w / 4 + 0.004), 0, s * 0.008], () => {
    const a = w / 4 - 0.008, b = d / 2; m.mat('concrete', s > 0 ? '#a7a398' : '#9a968b', { touch: 0.6 }).plate([[a, b - 0.02], [a - 0.02, b], [-a + 0.09, b], [-a + 0.03, b - 0.03], [-a, b - 0.1], [-a, -b + 0.02], [-a + 0.02, -b], [a - 0.03, -b], [a, -b + 0.05]], 0, t, { r: f ? 0 : 0.007, grain: 'x' });
    if (!f) for (const z of [-b * 0.62, b * 0.62]) { m.at([0, 0, z], () => { m.mat('plastic', '#15140f').plate(rrect(0.11, 0.035, 0.016, 4), t, t + 0.0014, { r: 0 }); m.mat('steel', '#70503c').tube([[-0.055, t + 0.001, 0], [0.055, t + 0.001, 0]], 0.005, { n: 5 }); }); }
  }, s * 0.5);
}
/** Three planks across a gap one metre long (x), `w` wide (z): warped, no two alike, a nail or two left in them. */
function planks(m: Model, w = 1.0): void {
  const f = m.lod; for (const [x, t, c, q] of [[-0.42, 3, '#9a7c56', 0.135], [0.0, -5, '#8a6c49', 0.12], [0.35, 1.5, '#a58a64', 0.14]] as [number, number, string, number][]) m.at([x, 0, 0], () => {
    const S: P2[] = [[-q / 2, 0], [-q / 2, 0.035], [-q / 2 + 0.006, 0.041], [q / 2 - 0.006, 0.039], [q / 2, 0.033], [q / 2, 0]]; m.mat('wood', c, { touch: 0.5 }).sweep(S, Array.from({ length: f ? 2 : 7 }, (_, i): P3 => { const v = i / (f ? 1 : 6) - 0.5; return [0.012 * Math.sin(v * 5 + x * 9), 0.004 + 0.012 * v * v * 4 * (x > 0.2 ? 1 : 0.3), v * (w + 0.09 * Math.sin(x * 20))]; }));
    if (!f) { m.mat('steel', '#5c4636'); for (const e of [-1, 1]) m.at([q * 0.22 * e, 0.042, e * w * 0.44], () => screw(m, 0, 0, 0, 0.005)); }
  }, t);
}
/** Yellow site barrier, `w` wide along x: a loop of tube on two flat feet, a sheet with black bars held in it. */
function siteBarrier(m: Model, w = 1.4, h = 1.15): void {
  const f = m.lod, Y = '#d6a21c', x = w / 2; m.mat('paint', Y, { touch: 0.45 }).tube([[-x, 0.03, 0], [-x, h - 0.024, 0], [x, h - 0.024, 0], [x, 0.03, 0]], 0.0225, { bend: 0.12, n: f ? 4 : 12 }); for (const y of [0.27, 0.62]) m.tube([[-x, y, 0], [x, y, 0]], 0.0165, { n: f ? 4 : 9 });
  m.box(0, 0.875, 0, w - 0.05, 0.42, 0.003, { r: 0 }); for (const s of [-1, 1]) { m.box(0, 0.875 + s * 0.208, 0, w - 0.06, 0.012, 0.016, { r: 0.004, grain: 'x' }); for (const a of [-1, 1]) m.box(a * (x - 0.035), 0.875 + s * 0.15, 0, 0.05, 0.03, 0.009, { r: 0.002 }); }
  m.mat('paint', '#191a1c', { touch: 0.3 }); for (let i = 0; i < 5; i++) { const a = -x + 0.12 + i * ((w - 0.2) / 5), P: P2[] = [[a, 0.19], [a + 0.11, 0.19], [a + 0.25, -0.19], [a + 0.14, -0.19]]; if (a + 0.25 < x - 0.03) for (const s of [-1, 1]) m.at([0, 0.875, s * 0.0022], () => m.plate(P.map(([p, q]) => [p, q] as P2), -0.0006, 0.0006, { r: 0 }), 0, 90); }
  for (const s of [-1, 1]) { m.mat('paint', Y, { touch: 0.25 }).box(s * x, 0.03, 0, 0.05, 0.012, 0.6, { r: 0.003, grain: 'z' }); for (const z of [-0.27, 0.27]) { m.mat('rubber', '#1b1c1e').box(s * x, 0.013, z, 0.056, 0.026, 0.05, { r: 0.005 }); } if (!f) { m.mat('paint', Y); for (const z of [-1, 1]) m.bar([s * x, 0.035, z * 0.13], [s * x, 0.15, z * 0.018], 0.006, 0.03, { r: 0.001 }); m.mat('gloss', '#c8402a').at([s * (x - 0.15), 0.67, 0], () => m.lathe([[0.03, -0.006], [0.03, 0.006], [0, 0.007]], 12), 0, 90); } }
}

export const YARD: Record<string, (m: Model, a: number[]) => void> = {
  table: (m) => foldTable(m), table_fold: (m, a) => foldTable(m, a[0], a[1]), desk: (m) => benchDesk(m), desk_exam: (m) => benchDesk(m, 1), slabs: (m, a) => slabStack(m, a[0], a[1], a[2], a[3]), pipes: (m, a) => pipes(m, a[0], a[1]), lid_drain: (m, a) => drainLid(m, a[0], a[1]), planks: (m, a) => planks(m, a[0]), barrier_site: (m) => siteBarrier(m),
};
