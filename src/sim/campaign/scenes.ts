import type { V3 } from '../shared';
import { TERRAIN, mrdAt } from '../../world/layout';

/**
 * Cutscenes as plain data: shots, who is in them and when lines are spoken. The simulation keeps the clock (so everybody
 * in co-op sees the same moment) and src/story/Cutscenes.ts draws them.
 */
export interface CamKey { p: V3; l: V3; f?: number }
/** Somebody in a shot. `body` is a character body id, or a student ('m' / 'f'); they walk along `path` at `speed` or stand still. */
export interface CastDef {
  body: string;
  at: V3;
  to?: V3;
  speed?: number;
  /** where they face when standing (radians, 0 = +Z) */
  yaw?: number;
  clip?: string;
  /** clip offset or, for clips that play once, the second they start */
  t0?: number;
  /** the clip to play before t0 */
  before?: string;
  infected?: number;
  shirt?: string;
  /** a can of Smriti in the right hand */
  can?: boolean;
}
export interface PropDef { kit: 'dress' | 'room' | 'obj'; item: string; at: V3; yaw?: number; s?: number; tilt?: number }
export interface ShotDef {
  /** seconds */
  d: number;
  a: CamKey;
  b?: CamKey;
  /** the camera's points are relative to this one (x right, y up, z ahead) */
  rel?: 'boss' | 'bus' | 'player';
  /** the shot shows the real game world's characters instead of (or as well as) its own cast */
  world?: boolean;
  tod?: number;
  power?: number;
  fog?: number;
  /** clean bright air: the campus before anything went wrong */
  morning?: boolean;
  cast?: CastDef[];
  props?: PropDef[];
  title?: [string, string];
  news?: { head: string; sub: string; tag: string };
  /** hand-held shake, 0..1 */
  shake?: number;
  /** focus distance in metres */
  focus?: number;
  /** fade from / to black in seconds */
  fade?: [number, number];
  /** nothing but black (and voices) */
  black?: boolean;
  /** picture breaks up at the end */
  cut?: boolean;
}
export interface SceneDef {
  /** the game goes on behind it (nobody can be hurt); otherwise time stands still */
  live?: boolean;
  shots: ShotDef[];
  /** [second, line id] */
  lines: [number, string][];
}

const H = TERRAIN.h, Q = 6;
const SHIRTS = ['#e8e4da', '#3d6ea8', '#a33b32', '#2f6b52', '#d9b04a', '#5a4b7c', '#1f2937', '#c98a9b', '#7d8fa3', '#d9743a'];
/** Students strolling between two points, spread sideways: the same crowd every time. */
function walkers(n: number, a: V3, b: V3, spread: number, seed: number, o: Partial<CastDef> = {}): CastDef[] {
  const r = (k: number) => { const x = Math.sin((seed + k) * 78.233) * 43758.5453; return x - Math.floor(x); };
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
  return Array.from({ length: n }, (_, i) => {
    const s = (r(i * 5) - 0.5) * spread, f = r(i * 5 + 1) * 0.7, back = r(i * 5 + 2) < 0.4;
    const p: V3 = [a[0] + dx * f + nx * s, a[1], a[2] + dz * f + nz * s], q: V3 = back ? [a[0] + nx * s, a[1], a[2] + nz * s] : [b[0] + nx * s, b[1], b[2] + nz * s];
    return { body: r(i * 5 + 3) < 0.45 ? 'f' : 'm', at: p, to: q, speed: 1.15 + r(i * 5 + 4) * 0.3, shirt: SHIRTS[(i + seed) % SHIRTS.length], t0: r(i) * 3, ...o };
  });
}
/** Friends standing in a ring, facing each other. */
function group(n: number, c: V3, rad: number, seed: number, o: Partial<CastDef> = {}): CastDef[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + seed, x = c[0] + Math.sin(a) * rad, z = c[2] + Math.cos(a) * rad;
    return { body: (i + Math.floor(seed)) % 2 ? 'f' : 'm', at: [x, c[1], z] as V3, yaw: a + Math.PI, shirt: SHIRTS[(i * 3 + Math.floor(seed * 7)) % SHIRTS.length], t0: i * 1.7 + seed, ...o };
  });
}
const aud = (x: number, z: number, y = 1): V3 => { const p = mrdAt(x, z); return [p[0], y, p[1]]; };

const STALL: V3 = [106, 0, -62];
const stall: PropDef[] = [
  { kit: 'dress', item: 'stall_up', at: STALL, yaw: Math.PI / 2 }, { kit: 'dress', item: 'standee', at: [107.6, 0, -58.6], yaw: 1.2 },
  { kit: 'dress', item: 'carton', at: [104.6, 0, -59.6] }, { kit: 'dress', item: 'carton', at: [104.5, 0.36, -59.7], yaw: 0.3 }, { kit: 'dress', item: 'carton_open', at: [104.7, 0, -64.4], yaw: 0.5 },
  { kit: 'dress', item: 'carton', at: [104.2, 0, -65.1], yaw: 0.1 },
];

export const SCENES: Record<string, SceneDef> = {
  intro: {
    shots: [
      { d: 9, a: { p: [152, 36, -2], l: [92, 7, -74], f: 42 }, b: { p: [140, 25, -22], l: [88, 7, -84], f: 42 }, tod: 0, morning: true, fade: [1.4, 0],
        title: ['PES University', 'Ring Road campus, 8:02 AM. Fest, day two.'],
        cast: [...walkers(12, [98, 0, -30], [95, 0, -84], 5, 3), ...walkers(6, [116, 0, -70], [103, 0, -44], 6, 11), ...group(4, [108, 0, -56], 1, 0.7), ...group(3, [112, 0, -40], 0.8, 2.1)] },
      { d: 7, a: { p: [41, Q + 1.7, -26], l: [36, Q + 2.6, -70], f: 46 }, b: { p: [39, Q + 1.6, -34], l: [35, Q + 2.4, -78], f: 46 }, tod: 0, morning: true, focus: 14,
        cast: [...walkers(10, [30, Q, -44], [44, Q, -84], 16, 21), ...group(3, [34.5, Q, -44.5], 0.85, 1.1), ...group(4, [44.5, Q, -52], 1, 2.3), ...group(2, [29, Q, -57], 0.6, 0.4)],
        props: [{ kit: 'dress', item: 'bunting', at: [37, Q + 3.6, -56] }] },
      { d: 7.5, a: { p: [113.5, 1.9, -55.5], l: [106, 1.35, -62], f: 40 }, b: { p: [111, 1.7, -58], l: [106, 1.3, -62.4], f: 40 }, tod: 0, morning: true, focus: 7, props: stall,
        cast: [
          { body: 'z_polo', at: [104.9, 0, -61], yaw: Math.PI / 2, infected: 0, clip: 'wave', t0: 1.5, before: 'idleM' }, { body: 'f', at: [104.9, 0, -63], yaw: Math.PI / 2, shirt: '#1f6f8b' },
          ...[0, 1, 2, 3, 4].map((i): CastDef => ({ body: i % 2 ? 'f' : 'm', at: [107.8 + i * 0.95, 0, -62.2 - i * 0.35], yaw: -Math.PI / 2 + (i % 3 - 1) * 0.3, shirt: SHIRTS[i + 2], t0: i * 2.1, can: i === 0 })),
          ...group(3, [109.4, 0, -58.8], 0.75, 0.9, { can: true }), ...walkers(5, [117, 0, -78], [115, 0, -44], 3, 7),
        ] },
      { d: 8.6, a: { p: [112.1, 1.62, -69.6], l: [110, 1.5, -66.9], f: 30 }, b: { p: [111.8, 1.6, -69.2], l: [109.9, 1.5, -66.9], f: 30 }, tod: 0, morning: true, focus: 3.3, props: stall,
        cast: [{ body: 'rahul', at: [109.5, 0, -67.1], yaw: 2.2 }, { body: 'ananya', at: [110.5, 0, -66.6], yaw: 2.9, can: true }, ...walkers(5, [104, 0, -60], [114, 0, -44], 5, 31), ...group(3, [106, 0, -57], 0.8, 0.3, { can: true })] },
      { d: 7, a: { p: aud(-4.5, 54.4, 1.35), l: aud(-8.4, 61, 2.35), f: 40 }, b: { p: aud(-5.2, 54.8, 1.35), l: aud(-8.2, 61, 2.4), f: 34 }, tod: 0.05, focus: 7, title: ['11:20 AM', 'MRD auditorium. Internal assessment.'],
        cast: [{ body: 'z_proctor', at: aud(-11.4, 60.8), to: aud(-7.2, 60.6), speed: 0.6, infected: 0, clip: 'walkM', can: true }],
        props: [{ kit: 'dress', item: 'carton_open', at: aud(-6.6, 60), yaw: 0.4 }, { kit: 'dress', item: 'can', at: aud(-6.2, 59.2), yaw: 1 }, { kit: 'dress', item: 'can', at: aud(-6.9, 59.1), yaw: 2, tilt: 1.57 }, { kit: 'dress', item: 'carton', at: aud(-6.1, 60.7), yaw: 0.2 }] },
      { d: 8.4, a: { p: [33, Q + 1.65, -47], l: [37, Q + 0.9, -52], f: 48 }, b: { p: [34, Q + 1.4, -48.4], l: [37.4, Q + 0.6, -52.4], f: 42 }, tod: 0.03, shake: 0.55, title: ['11:52 AM', ''],
        cast: [
          { body: 'm', at: [37.4, Q, -52.4], yaw: -2.4, shirt: '#d9b04a', clip: 'deathBack', t0: 1.5, before: 'zIdleB', can: true }, { body: 'f', at: [39.6, Q, -54.4], yaw: -1.9, shirt: '#3d6ea8', clip: 'deathBack', t0: 5.6, before: 'zIdleA' },
          ...group(4, [37.4, Q, -52.4], 2.4, 0.55), ...walkers(6, [46, Q, -70], [38.6, Q, -54], 5, 44, { speed: 2.4, clip: 'runM' }),
        ] },
      { d: 10.5, a: { p: [120, 44, -186], l: [170, 3, -136], f: 36 }, b: { p: [128, 41, -186], l: [172, 3, -138], f: 32 }, tod: 0.06, shake: 0.12,
        news: { tag: 'LIVE', head: 'Students collapse at colleges across the city', sub: 'Police link cases to free drink "Smriti Plus". 41 campuses affected.' },
        cast: [...walkers(12, [172, H, -131], [196, H, -160], 14, 61, { speed: 3.1, clip: 'runM' }), ...walkers(9, [166, H, -131], [192, H, -152], 12, 83, { speed: 2.6, clip: 'zRunB', infected: 0.8, body: 'z_tee' })] },
      { d: 7.4, a: { p: [181, H + 1.6, -140], l: [167, H + 1.4, -131], f: 58 }, b: { p: [184.5, H + 1.3, -143], l: [168, H + 1.3, -131], f: 62 }, tod: 0.07, shake: 1, cut: true,
        news: { tag: 'VIEWER VIDEO', head: '"They got up again"', sub: 'Stay indoors. Do not approach anyone who is confused or thirsty.' },
        cast: [...walkers(4, [170, H, -132], [188, H, -147], 3, 101, { speed: 3.4, clip: 'runM' }),
          ...['z_shirt', 'z_track', 'z_office', 'z_polo', 'z_denim', 'z_cardi'].map((b, i): CastDef => ({ body: b, at: [163 + (i % 3) * 1.6, H, -134 + i * 1.3], to: [187, H, -146 + i * 0.6], speed: 2.9 + (i % 3) * 0.4, clip: i % 2 ? 'zRunA' : 'zRunC', infected: 0.9 }))] },
      { d: 6.2, a: { p: [100, 2, -30], l: [100, 2, -60] }, black: true, tod: 0.04 },
      { d: 8.5, a: { p: [111, 0.75, -51], l: [105.5, 0.9, -64], f: 40 }, b: { p: [109.6, 1.25, -52.5], l: [103, 2.6, -74], f: 40 }, tod: 0.06, fade: [1.6, 0], title: ['5:41 PM', 'Six hours later'],
        cast: [{ body: 'z_tee', at: [102.5, 0, -82], to: [98.5, 0, -78], speed: 0.6, clip: 'zWalkB', infected: 0.9 }],
        props: [{ kit: 'dress', item: 'stall_fallen', at: STALL, yaw: Math.PI / 2 }, { kit: 'dress', item: 'papers_a', at: [108.4, 0.02, -57] }, { kit: 'dress', item: 'papers_b', at: [106.5, 0.02, -55.4], yaw: 1 }, { kit: 'dress', item: 'backpack', at: [109.6, 0, -56.6], yaw: 2 },
          { kit: 'dress', item: 'shoe', at: [110, 0, -54.6], yaw: 0.8 }, { kit: 'dress', item: 'cans', at: [107.8, 0, -59.4] }, { kit: 'dress', item: 'can', at: [110.4, 0, -53.4], yaw: 0.5, tilt: 1.57 }, { kit: 'dress', item: 'carton_open', at: [108.2, 0, -61.6], yaw: 1.1 }, { kit: 'dress', item: 'standee', at: [107.6, 0.1, -58.6], yaw: 1.2, tilt: 1.5 }] },
      { d: 5.5, a: { p: [116, H + 9, -121], l: [160, H + 2, -131], f: 50 }, b: { p: [122, H + 3.4, -124], l: [160, H + 2.4, -131], f: 58 }, tod: 0.05, world: true, fade: [0, 0.7] },
    ],
    lines: [[1, 'in_morning'], [9.6, 'in_fest'], [16.6, 'pa_jingle'], [24, 'in_free'], [25.3, 'in_exactly'], [28, 'in_label'], [33, 'in_exam'], [40.6, 'in_faint'], [48.4, 'in_news1'], [58.8, 'in_news2'], [67, 'in_lock'], [74, 'in_six']],
  },
  gatefall: {
    live: true,
    shots: [{ d: 2.4, a: { p: [150.5, H + 1.1, -137.5], l: [164, H + 1.8, -131.5], f: 46 }, b: { p: [152, H + 1.1, -136.8], l: [164, H + 1.9, -131.5], f: 40 }, world: true, shake: 0.5 },
      { d: 3, a: { p: [172, H + 5.5, -142], l: [160, H + 0.8, -131], f: 50 }, b: { p: [169, H + 4.6, -140], l: [158, H + 0.8, -130.5], f: 50 }, world: true, shake: 0.7 }],
    lines: [[0.9, 'c1_fall']],
  },
  power: {
    live: true,
    shots: [{ d: 7, a: { p: [150, 44, -4], l: [66, 8, -70], f: 45 }, b: { p: [143, 40, -14], l: [62, 8, -78], f: 45 }, world: true }],
    lines: [[3, 'c2_on']],
  },
  proctor: {
    live: true,
    shots: [{ d: 2.6, a: { p: [1.4, 0.4, 3.6], l: [0, 1.4, 0], f: 40 }, b: { p: [1.1, 0.45, 3.2], l: [0, 1.6, 0], f: 36 }, rel: 'boss', world: true, shake: 0.25 },
      { d: 3, a: { p: [-0.9, 2.15, 2], l: [0, 2.05, 0], f: 32 }, b: { p: [-0.7, 2.1, 1.7], l: [0, 2.08, 0], f: 30 }, rel: 'boss', world: true, shake: 0.2 }],
    lines: [[0.4, 'air_proctor'], [3.2, 'air_who']],
  },
  showdown: {
    live: true,
    shots: [{ d: 3.6, a: { p: [37, Q + 9, -20], l: [37, Q + 1, -56], f: 46 }, b: { p: [37, Q + 5, -28], l: [37, Q + 1.4, -56], f: 40 }, world: true },
      { d: 3, a: { p: [1.6, 0.5, 3], l: [0, 1.7, 0], f: 38 }, b: { p: [1.2, 0.5, 2.5], l: [0, 1.8, 0], f: 34 }, rel: 'boss', world: true, shake: 0.2 }],
    lines: [[0.6, 'c4_bags']],
  },
  bossdown: {
    live: true,
    shots: [{ d: 5.5, a: { p: [3.2, 1.2, 4], l: [0, 0.7, 0], f: 44 }, b: { p: [-1.4, 2.6, 4.6], l: [0, 0.4, 0], f: 40 }, rel: 'boss', world: true }],
    lines: [[1.2, 'c4_dead'], [4.2, 'c4_rahul']],
  },
  finale: {
    live: true,
    shots: [{ d: 5.5, a: { p: [186, H + 3, -146], l: [160, H + 2.2, -132], f: 44 }, b: { p: [190, H + 3.4, -143], l: [172, H + 2, -134], f: 44 }, world: true },
      { d: 10, a: { p: [150, 30, -150], l: [196, 6, -136], f: 44 }, b: { p: [128, 46, -158], l: [190, 10, -140], f: 44 }, world: true, fade: [0, 1.6] }],
    lines: [[1, 'end_meera'], [10.4, 'end_rahul'], [13, 'end_bus']],
  },
};
export const sceneLength = (id: string): number => SCENES[id]?.shots.reduce((n, s) => n + s.d, 0) ?? 0;
