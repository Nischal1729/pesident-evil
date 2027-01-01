import { rrect, type Model, type P2, type P3 } from './mesh';
import { screw } from './parts';
import { lever, pull } from './street';

/**
 * Sixth part of the furniture kit (models.ts has the rules): what is screwed on a door. Origin at the foot of the hinge edge
 * on the leaf's face, looking to +z; the lock edge lies at x = s · w (s = ±1).
 */
/** What a leaf has on its face, added up. */
export const GEAR = { hinges: 1, pane: 2, pull: 4, bolt: 8, padlock: 16, lever: 32, kick: 64 };

/** Turned part lying along x from (x, y, z), `l` long. */
const pin = (m: Model, x: number, y: number, z: number, l: number, r: number, n = 10): void => { m.at([x, y, z], () => m.lathe([[0, 0], [r * 0.8, 0], [r, r * 0.25], [r, l - r * 0.25], [r * 0.8, l], [0, l]], n), 0, 0, -90); };
/** Round-headed screws on a face that looks to +z. */
const screws = (m: Model, z: number, at: P2[], r = 0.0045): void => { if (!m.lod) for (const [x, y] of at) m.at([x, y, z], () => screw(m, 0, 0, 0, r), 0, 90); };

/** Three butt hinges: knuckles on the edge with their finials, one wing on the leaf. */
function hinges(m: Model, s: number, h: number): void {
  for (const y of [0.24, h / 2, h - 0.24]) {
    m.mat('steel', '#a2a6a8'); m.box(s * 0.014, y, 0.0018, 0.03, 0.1, 0.0036, { r: 0 }); m.at([-s * 0.002, y - 0.05, 0.005], () => m.lathe([[0.0035, -0.006], [0.0062, -0.003], [0.0062, 0.103], [0.0035, 0.106], [0, 0.1065]], m.lod ? 5 : 9));
    m.mat('steel', '#6d7173'); screws(m, 0.0036, [[s * 0.018, y - 0.036], [s * 0.022, y], [s * 0.018, y + 0.036]]);
  }
}
/** Pane of the vision panel in its mitred beads. */
function pane(m: Model, x: number, y0: number, y1: number, w: number): void {
  m.mat('gloss', '#39444a', { touch: 0.6 }).box(x, (y0 + y1) / 2, 0.0045, w, y1 - y0, 0.004, { r: 0 });
  const b = 0.02; m.mat('wood', '#84552c'); for (const e of [-1, 1]) { m.box(x + e * (w / 2 + 0.004), (y0 + y1) / 2, 0.006, b, y1 - y0 + 0.028, 0.012, { r: m.lod ? 0 : 0.0035 }); m.box(x, (e < 0 ? y0 : y1) + e * 0.004, 0.0057, w - 0.01, b, 0.0114, { r: m.lod ? 0 : 0.0035, grain: 'x' }); }
}
/** The long sliding bolt of Indian doors, its handle hanging down over the staple; `lock`: with a padlock through it. */
function bolt(m: Model, s: number, x: number, y: number, lock: boolean): void {
  const n = m.lod ? 5 : 10; m.mat('steel', '#9fa3a5'); m.box(s * (x - 0.02), y, 0.002, 0.25, 0.034, 0.004, { r: 0.0008 });
  m.mat('chrome', '#b4b8ba', { touch: 0.8 }); pin(m, s * (x - 0.02) - 0.15, y, 0.013, 0.3, 0.0068, n);
  m.mat('steel', '#9fa3a5'); for (const q of [-0.105, 0.015, 0.085]) m.tube([[s * (x + q), y - 0.014, 0.002], [s * (x + q), y - 0.011, 0.016], [s * (x + q), y, 0.0215], [s * (x + q), y + 0.011, 0.016], [s * (x + q), y + 0.014, 0.002]], 0.0034, { bend: 0.006, n: m.lod ? 4 : 7 });
  m.at([s * (x - 0.05), y, 0.021], () => m.plate([...rrect(0.03, 0.084, 0.012, m.lod ? 1 : 3)].map(([a, b]): P2 => [a, b + 0.034]), 0, 0.0032, { r: m.lod ? 0 : 0.0008 }), 0, 90); // the hasp
  m.mat('steel', '#8d9194').tube([[s * (x - 0.05), y - 0.052, 0.002], [s * (x - 0.05), y - 0.052, 0.034], [s * (x - 0.05), y - 0.066, 0.034], [s * (x - 0.05), y - 0.066, 0.002]], 0.0032, { bend: 0.006, n: m.lod ? 4 : 7 });
  screws(m, 0.004, [[s * (x - 0.135), y - 0.011], [s * (x - 0.135), y + 0.011], [s * (x + 0.095), y - 0.011], [s * (x + 0.095), y + 0.011]]);
  if (lock) m.at([s * (x - 0.05), y - 0.059, 0.03], () => {
    m.mat('chrome', '#c9cdcf', { touch: 0.9 }).tube([[-0.014, -0.034, 0], [-0.014, -0.006, 0], [0, 0.006, 0], [0.014, -0.006, 0], [0.014, -0.034, 0]], 0.0036, { bend: 0.012, n: m.lod ? 5 : 9 });
    m.mat('chrome', '#c49a45', { touch: 0.45 }).at([0, -0.05, 0], () => m.plate(rrect(0.046, 0.04, 0.006, m.lod ? 1 : 4), -0.008, 0.008, { r: 0.0015 }), 0, 90); m.mat('plastic', '#15130f').box(0, -0.056, 0.0083, 0.003, 0.008, 0.0006, { r: 0 });
  }, 14 * s, 0, 3 * s);
}

function leafGear(m: Model, s: number, w: number, has: number, h: number): void {
  m.hung = true; const P: P3 = [s * (w - 0.1), 1.05, 0];
  if (has & GEAR.hinges) hinges(m, s, h);
  if (has & GEAR.pane) pane(m, s * w * 0.5, 0.8, 1.95, 0.14);
  if (has & GEAR.pull) m.at(P, () => pull(m, 0.2, 0.0085));
  if (has & GEAR.bolt) bolt(m, s, w - 0.13, has & GEAR.pull ? 1.28 : 1.1, !!(has & GEAR.padlock));
  if (has & GEAR.lever) m.at([s * (w - 0.065), 1.02, 0], () => lever(m, -s));
  if (has & GEAR.kick) { m.mat('steel', '#a9adaf', { touch: 0.25 }).box(s * w * 0.5, 0.13, 0.002, w - 0.05, 0.2, 0.004, { r: 0.0008 }); screws(m, 0.004, [0.05, 0.5, 0.95].flatMap((t): P2[] => [[s * (0.04 + (w - 0.08) * t), 0.045], [s * (0.04 + (w - 0.08) * t), 0.215]])); }
}

export const DOORS: Record<string, (m: Model, a: number[]) => void> = { leaf_gear: (m, a) => leafGear(m, a[0] ?? 1, a[1] ?? 0.96, a[2] ?? 15, a[3] ?? 2.35) };
