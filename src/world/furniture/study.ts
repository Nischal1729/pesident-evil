import { type Model, type P3 } from './mesh';

/**
 * The hall with the oak columns on GJB's 1st floor, the library's entrance and the museum's lobby behind it (sources: reference/GJB_PLAN.md;
 * gjb_tour 3:41–5:18, SmHn 3:00–5:40): the white stand with the library's hours, the book alarm at its door, carved pillars of old
 * houses on stone feet, the decorators' tower, the folding steel gate before the closed stair.
 */
const WHITE = '#dcdad3', STEEL = '#a9adaf', BLACK = '#17191b', GRANITE = '#8d857a', SAND = '#a8977c', TEAK = '#8f6a45';

/** Info stand: white pedestal with a shelf for the card reader, a slanted screen on it. Looks to +z. */
function infoStand(m: Model): void {
  m.mat('paint', WHITE).box(0, 0.5, 0, 0.44, 1.0, 0.2, { r: 0.012, grain: 'y', touch: 0.5 }); m.box(0, 0.02, 0.03, 0.56, 0.04, 0.42, { r: 0.01 });
  m.at([0, 0.6, 0.2], () => m.box(0, 0, 0, 0.44, 0.022, 0.24, { r: 0.006, touch: 0.8 }), 0, 9); m.mat('plastic', '#8c8d8b').box(0, 0.79, 0.125, 0.17, 0.2, 0.06, { r: 0.012, touch: 0.7 });
  m.at([0, 1.13, 0.02], () => { m.mat('plastic', BLACK).box(0, 0, 0, 0.78, 0.47, 0.035, { r: 0.008 }); m.mat('gloss', '#0e1216').box(0, 0.004, 0.0185, 0.75, 0.43, 0.003, { r: 0 }); }, 0, -24);
  m.mat('steel', '#5c6164').bar([0, 0.98, -0.02], [0, 1.1, 0], 0.16, 0.05, { r: 0.008 });
}
/** Two posts of the book alarm, `gap` apart: clear panels in white frames on a floor plate. Looks to ±z. */
function bookAlarm(m: Model, gap = 1.1): void {
  for (const s of [-1, 1]) m.at([s * (gap / 2 + 0.05), 0, 0], () => {
    m.mat('paint', '#d9dad6').box(0, 0.03, 0, 0.11, 0.06, 0.72, { r: 0.014, grain: 'z', touch: 0.35 });
    const P: P3[] = [[0, 0.06, 0.3], [0, 1.44, 0.3], [0, 1.6, 0.16], [0, 1.6, -0.16], [0, 1.44, -0.3], [0, 0.06, -0.3]]; m.tube(P, 0.026, { bend: 0.1, n: m.lod ? 6 : 10, touch: 0.6 });
    m.mat('plastic', '#b9c3c6').box(0, 0.82, 0, 0.014, 1.5, 0.56, { r: 0.004 }); m.mat('paint', '#3c6ea0').box(0, 1.46, 0, 0.018, 0.1, 0.3, { r: 0.004 });
  });
}
/** Carved pillar of an old house or a temple, `h` tall, on a cube of stone; `kind` 0 granite with square and eight-sided parts, 1 slender with a waist, 2 turned teak. */
function oldPillar(m: Model, h = 2.2, kind = 0): void {
  const C = [GRANITE, SAND, TEAK][kind], k: 'concrete' | 'wood' = kind === 2 ? 'wood' : 'concrete', w = kind === 1 ? 0.15 : 0.2, b = 0.22;
  m.mat('concrete', '#6c6f71').box(0, b / 2, 0, 0.36, b, 0.36, { r: 0.008 });
  m.mat(k, C, { touch: 0.45 });
  const sq = (y0: number, y1: number, s: number) => m.box(0, (y0 + y1) / 2, 0, s, y1 - y0, s, { r: 0.012, grain: 'y' });
  const oct = (y0: number, y1: number, r0: number, r1: number) => m.at([0, 0, 0], () => m.lathe([[r0, y0], [r0 * 0.96, y0 + (y1 - y0) * 0.5], [r1, y1]], 8), 22.5);
  const ring = (y: number, r: number, t: number) => m.lathe([[r * 0.8, y - t], [r, y - t * 0.5], [r, y + t * 0.5], [r * 0.8, y + t]], m.lod ? 8 : 16);
  const H = h - b, y = (t: number) => b + H * t;
  if (kind === 2) { m.lathe([[w * 0.62, y(0)], [w * 0.62, y(0.08)], [w * 0.45, y(0.1)], [w * 0.55, y(0.16)], [w * 0.42, y(0.22)], [w * 0.36, y(0.6)], [w * 0.34, y(0.8)], [w * 0.5, y(0.84)], [w * 0.36, y(0.88)], [w * 0.55, y(0.94)], [w * 0.6, y(1)], [0, y(1)]], m.lod ? 10 : 20); return; }
  oct(y(0.1), y(0.95), w * 0.47, w * 0.47); // (the heart of the stone, behind the rings)
  sq(y(0), y(0.17), w * 1.25); ring(y(0.185), w * 0.72, 0.02); oct(y(0.17), y(0.42), w * 0.62, w * 0.56); sq(y(0.42), y(0.53), w * 1.05); ring(y(0.545), w * 0.66, 0.016); oct(y(0.53), y(0.8), w * 0.55, w * 0.5);
  sq(y(0.8), y(0.86), w * 1.0); ring(y(0.885), w * 0.78, 0.03); sq(y(0.9), y(1), w * 1.15);
  if (!m.lod) for (const a of [0, 1, 2, 3]) m.at([0, 0, 0], () => { for (const [t, s] of [[0.085, 0.13], [0.475, 0.1]]) m.at([0, y(t), (t < 0.2 ? w * 1.25 : w * 1.05) / 2], () => m.lathe([[s * 0.5, 0], [s * 0.5, 0.008], [s * 0.36, 0.014], [s * 0.3, 0.006], [s * 0.14, 0.016], [0, 0.018]], 12), 0, 90); }, a * 90);
}
/** Decorators' tower on castors: `n` lifts of 1.5 m, 1.8 × 1.2 m, diagonal ties, a plank deck on top. */
function tower(m: Model, n = 3): void {
  const X = 0.9, Z = 0.6, h = 1.5, r = 0.021, q = m.lod ? 5 : 8, y0 = 0.16; m.mat('steel', '#8f8a78');
  const t = (a: P3, b: P3, k = r) => m.tube([a, b], k, { n: q });
  for (const x of [-X, X]) for (const z of [-Z, Z]) { t([x, y0, z], [x, y0 + n * h + 0.35, z]); m.mat('rubber', '#232425').at([x, 0.075, z], () => m.lathe([[0.03, -0.022], [0.075, -0.02], [0.075, 0.02], [0.03, 0.022]], m.lod ? 10 : 16), 0, 0, 90); m.mat('steel', '#8f8a78').box(x, 0.12, z, 0.05, 0.08, 0.07, { r: 0.006 }); }
  for (let i = 0; i <= n; i++) { const y = y0 + 0.12 + i * h; for (const z of [-Z, Z]) t([-X, y, z], [X, y, z]); for (const x of [-X, X]) { t([x, y, -Z], [x, y, Z]); if (i < n && !m.lod) t([x, y + h / 2, -Z], [x, y + h / 2, Z], 0.016); } }
  for (let i = 0; i < n; i++) { const y = y0 + 0.14 + i * h, s = i % 2 ? -1 : 1; for (const z of [-Z, Z]) t([-X * s, y, z], [X * s, y + h - 0.04, z], 0.014); }
  m.mat('wood', '#8a7355', { touch: 0.3 }); for (let i = 0; i < 4; i++) m.box((i % 2) * 0.03 - 0.015, y0 + n * h + 0.16, -0.43 + i * 0.285, 2.0, 0.035, 0.26, { r: 0.004, grain: 'x' });
}
/** Folding steel gate, drawn shut: `w` wide, `h` high, flat bars with crossed links, a lock in the middle. Faces ±z. */
function foldGate(m: Model, w = 2.4, h = 2.3): void {
  m.hung = true; const n = Math.max(4, Math.round(w / 0.17)), d = w / n; m.mat('paint', '#4a4e52', { touch: 0.5 });
  for (const y of [0.02, h - 0.02]) m.box(0, y, 0, w + 0.06, 0.035, 0.045, { r: 0.004 });
  for (let i = 0; i <= n; i++) m.box(-w / 2 + i * d, h / 2, 0, 0.02, h - 0.07, 0.01, { r: m.lod ? 0 : 0.002, grain: 'y' });
  for (const s of [-1, 1]) for (let i = 0; i < n; i += 2) for (const y of [0.28, h * 0.5, h - 0.42]) m.bar([-w / 2 + i * d, y - s * 0.12, s * 0.009], [-w / 2 + Math.min(n, i + 2) * d, y + s * 0.12, s * 0.009], 0.018, 0.004, { r: 0 }, [0, 0, 1]);
  m.mat('steel', STEEL).box(d * 0.5, 1.05, 0.02, 0.13, 0.17, 0.03, { r: 0.006, touch: 0.7 }); m.mat('brass', '#8d7238').box(d * 0.5, 0.91, 0.03, 0.055, 0.06, 0.022, { r: 0.006 }); m.mat('steel', STEEL).tube([[d * 0.5 - 0.018, 0.94, 0.03], [d * 0.5 - 0.018, 0.985, 0.03], [d * 0.5 + 0.018, 0.985, 0.03], [d * 0.5 + 0.018, 0.94, 0.03]], 0.0045, { bend: 0.014, n: 6 });
}
export const STUDY: Record<string, (m: Model, a: number[]) => void> = {
  stand_hours: infoStand, alarm_books: (m, a) => bookAlarm(m, a[0]), pillar_old: (m, a) => oldPillar(m, a[0], a[1]), tower_deck: (m, a) => tower(m, a[0]), gate_fold: (m, a) => foldGate(m, a[0], a[1]),
};
