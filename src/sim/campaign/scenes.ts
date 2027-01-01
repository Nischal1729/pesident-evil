import type { V3 } from '../shared';
import { operaAt, TERRAIN } from '../../world/layout';
import { CAMPAIGN_SPOTS } from './spots';

/** floor of the exam hall */
const EX = CAMPAIGN_SPOTS.hallY;

/**
 * Cutscenes as plain data: shots, who is in them and when lines are spoken. The simulation keeps the clock (so everybody
 * in co-op sees the same moment) and src/story/Cutscenes.ts draws them.
 */
export interface CamKey { p: V3; l: V3; f?: number }
/** Somebody in a shot. `body` is a character body id, or a student ('m' / 'f'); they walk along `path` at `speed` or stand still. */
export interface CastDef {
  /** who they are when a cue calls them (they look up) */
  id?: string;
  /** aboard only when this person was brought in */
  need?: string;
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
  /** stands at the given height, not on the campus's ground */
  float?: boolean;
  /** clip 'desk': [second, 0 writing … 1 head up, head turned (radians)] */
  gaze?: [number, number, number][];
  wear?: 'headphones';
  /** speaks the lines of the character with this body's name: the mouth follows the recording */
  says?: boolean;
  /** expressions: [second, mood (src/render/chars/face.ts: smile, laugh, sad, worried, afraid, angry, surprised, tired, pain, stern, disgust, focused, calm), strength 1, seconds it takes 0.6] */
  mood?: [number, FaceMood, number?, number?][];
  /** what they look at: [second, a point, the `id` (or body) of somebody in the shot, 'camera' or null (the eyes wander), how much of the way the head turns 0..1 (0.6)] */
  eyes?: [number, V3 | string | null, number?][];
}
export type FaceMood = 'calm' | 'smile' | 'laugh' | 'sad' | 'worried' | 'afraid' | 'angry' | 'surprised' | 'tired' | 'pain' | 'stern' | 'disgust' | 'focused';
export interface PropDef { kit: 'dress' | 'room' | 'obj'; item: string; at: V3; yaw?: number; s?: number; tilt?: number }
/** a lamp of the set, in candela */
export interface LightDef { at: V3; color: number; cd: number; r: number }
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
  /** none of the wreckage of the day after is there yet */
  tidy?: boolean;
  cast?: CastDef[];
  props?: PropDef[];
  /** a built room (src/story/booth.ts) and its lamps */
  set?: 'booth' | 'bus';
  lights?: LightDef[];
  title?: [string, string];
  news?: { head: string; sub: string; tag: string };
  /** hand-held shake, 0..1 */
  shake?: number;
  /** film light on whoever the camera looks at: a warm one from the side and a cold one from behind (candela) */
  key?: number;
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
  /** shots the script cuts to when it gets there (Ctx.cue), instead of the running order */
  cues?: Record<string, ShotDef>;
}

const H = TERRAIN.h, Q = 6;
/** Opera House: s across, t away from the stage, h over the Quad's level */
const op = (s: number, t: number, h: number): V3 => { const [x, z] = operaAt(s, t); return [x, Q + h, z]; };
/** the two in the control room, at the window */
const BOOTH_TWO: CastDef[] = [
  { id: 'hegde', body: 'hegde', at: op(0.5, 25.55, 9.9), yaw: Math.PI, float: true, says: true }, { id: 'nasreen', body: 'nasreen', at: op(-0.75, 25.8, 9.9), yaw: Math.PI + 0.25, float: true, says: true, t0: 2 },
];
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
    const f = (i + Math.floor(seed)) % 2 > 0;
    return { body: f ? 'f' : 'm', clip: i ? 'listen' : f ? 'talkF' : 'talkM', at: [x, c[1], z] as V3, yaw: a + Math.PI, shirt: SHIRTS[(i * 3 + Math.floor(seed * 7)) % SHIRTS.length], t0: i * 1.7 + seed, ...o };
  });
}

const STALL: V3 = [106, 0, -62];
const stall: PropDef[] = [
  { kit: 'dress', item: 'stall_up', at: STALL, yaw: Math.PI / 2 }, { kit: 'dress', item: 'standee', at: [107.6, 0, -58.6], yaw: 1.2 },
  { kit: 'dress', item: 'carton', at: [104.6, 0, -59.6] }, { kit: 'dress', item: 'carton', at: [104.5, 0.36, -59.7], yaw: 0.3 }, { kit: 'dress', item: 'carton_open', at: [104.7, 0, -64.4], yaw: 0.5 },
  { kit: 'dress', item: 'carton', at: [104.2, 0, -65.1], yaw: 0.1 },
];

/** The exam hall before anybody forgot anything: every candidate at a desk, a free can on most of them (desks and chairs are the hall's own). */
const sitters = (): CastDef[] => CAMPAIGN_SPOTS.hallSeats.map(([x, z], i): CastDef => ({ body: i % 5 === 1 || i % 7 === 3 ? 'f' : 'm', at: [x, CAMPAIGN_SPOTS.hallY + 0.05, z], yaw: CAMPAIGN_SPOTS.hallFace + Math.PI, clip: 'desk', t0: i * 1.37, shirt: SHIRTS[(i * 3) % SHIRTS.length] }));
const deskCans = (): PropDef[] => CAMPAIGN_SPOTS.hallSeats.filter((_, i) => i % 3).map(([x, z], i): PropDef => ({ kit: 'dress', item: 'can', at: [x + 0.4, CAMPAIGN_SPOTS.hallY + 0.82, z + 0.5], yaw: i }));

/** Where the booth set stands: far below the campus, where no daylight comes. */
export const SCENES_BOOTH: V3 = [0, -60, -150];
const bo = (x: number, y: number, z: number): V3 => [SCENES_BOOTH[0] + x, SCENES_BOOTH[1] + y, SCENES_BOOTH[2] + z];
const MEERA: CastDef = { body: 'meera', at: bo(0, 0, -0.02), yaw: 0, clip: 'desk', t0: 4.2, float: true, wear: 'headphones' };
/** desk lamp, computer screen, the red sign, a little light from the corridor */
const BOOTH_LIGHTS: LightDef[] = [
  { at: bo(0.6, 1.16, 0.74), color: 0xffb46a, cd: 2.1, r: 3.6 }, { at: bo(-0.4, 1.06, 0.58), color: 0x9cc4ff, cd: 1.1, r: 2.6 },
  { at: bo(0, 1.96, 1.2), color: 0xff2a14, cd: 0.8, r: 3.4 }, { at: bo(-0.9, 2.1, -1.1), color: 0x9fb4dd, cd: 1.5, r: 3.8 },
];

/** A shot inside the bus: camera and target in the bus's own space (x left, y above the floor, z ahead). */
function inBus(p: V3, l: V3, f: number, p2: V3, l2: V3, f2: number): ShotDef { return { d: 7, set: 'bus', a: { p, l, f }, b: { p: p2, l: l2, f: f2 }, focus: Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]), shake: 0.35 }; }

export const SCENES: Record<string, SceneDef> = {
  intro: {
    shots: [
      { d: 5.2, a: { p: [131, 5.4, -142], l: [105.4, 6.6, -111.3], f: 36 }, b: { p: [128.4, 10, -139.2], l: [102, 8, -107], f: 39 }, tod: 0, morning: true, fade: [1.4, 0],
        title: ['PES University', 'Ring Road campus, 8:02 AM. Fest, day two.'],
        cast: [...walkers(9, [128, 3.2, -131], [106, 1.6, -124], 5, 3), ...walkers(7, [118, 2.6, -124], [102, 0.6, -116], 5, 11), ...group(4, [117, 2.9, -132.5], 1, 0.7)] },
      { d: 3.8, a: { p: [93.6, 9.4, -14], l: [98, 6.2, -60], f: 46 }, b: { p: [94.6, 8.4, -18], l: [97.7, 6, -66], f: 46 }, tod: 0, morning: true,
        cast: [...walkers(12, [98, 0, -30], [95, 0, -84], 5, 3), ...walkers(6, [116, 0, -70], [103, 0, -44], 6, 11), ...group(4, [108, 0, -56], 1, 0.7), ...group(3, [106, 0, -36], 0.8, 2.1)] },
      { d: 7, a: { p: [41, Q + 1.7, -26], l: [36, Q + 2.6, -70], f: 46 }, b: { p: [39, Q + 1.6, -34], l: [35, Q + 2.4, -78], f: 46 }, tod: 0, morning: true, focus: 14,
        cast: [...walkers(10, [30, Q, -44], [44, Q, -84], 16, 21), ...group(3, [34.5, Q, -44.5], 0.85, 1.1), ...group(4, [44.5, Q, -52], 1, 2.3), ...group(2, [29, Q, -57], 0.6, 0.4)],
        props: [{ kit: 'dress', item: 'bunting', at: [37, Q + 3.6, -56] }] },
      { d: 7.5, a: { p: [113.5, 1.9, -55.5], l: [106, 1.35, -62], f: 40 }, b: { p: [111, 1.7, -58], l: [106, 1.3, -62.4], f: 40 }, tod: 0, morning: true, focus: 7, props: stall,
        cast: [
          { body: 'z_polo', at: [104.9, 0, -61], yaw: Math.PI / 2, infected: 0, clip: 'wave', t0: 1.5, before: 'idleM' }, { body: 'f', at: [104.9, 0, -63], yaw: Math.PI / 2, shirt: '#1f6f8b' },
          ...[0, 1, 2, 3, 4].map((i): CastDef => ({ body: i % 2 ? 'f' : 'm', at: [107.8 + i * 0.95, 0, -62.2 - i * 0.35], yaw: -Math.PI / 2 + (i % 3 - 1) * 0.3, shirt: SHIRTS[i + 2], t0: i * 2.1, can: i === 0 })),
          ...group(3, [109.4, 0, -58.8], 0.75, 0.9, { can: true }), ...walkers(5, [117, 0, -78], [115, 0, -44], 3, 7),
        ] },
      { d: 9.6, a: { p: [112.1, 1.62, -69.6], l: [110, 1.5, -66.9], f: 30 }, b: { p: [111.8, 1.6, -69.2], l: [109.9, 1.5, -66.9], f: 30 }, tod: 0, morning: true, focus: 3.3, props: stall,
        cast: [{ body: 'rahul', at: [109.5, 0, -67.1], yaw: 2.0, clip: 'drink', before: 'talkM', t0: 5.2, can: true }, { body: 'ananya', at: [110.5, 0, -66.6], yaw: -2.6, clip: 'talkF', before: 'listen', t0: 2.8, can: true }, ...walkers(5, [104, 0, -60], [114, 0, -44], 5, 31), ...group(3, [106, 0, -57], 0.8, 0.3, { can: true })] },
      { d: 7, a: { p: [-25.7, EX + 1.75, -78.2], l: [-25.1, EX + 1.25, -60], f: 42 }, b: { p: [-25.6, EX + 1.6, -76.4], l: [-25.2, EX + 1.3, -60], f: 40 }, tod: 0.05, power: 1, key: 26, focus: 8.5, title: ['11:20 AM', 'GJB Assessment Centre. Internal assessment.'],
        cast: [{ body: 'z_proctor', at: [-25.5, EX + 0.05, -60.2], to: [-25.5, EX + 0.05, -69], speed: 0.75, infected: 0, clip: 'walkM' }, ...sitters()],
        props: deskCans() },
      { d: 8.4, a: { p: [33, Q + 1.65, -47], l: [37, Q + 0.9, -52], f: 48 }, b: { p: [34, Q + 1.4, -48.4], l: [37.4, Q + 0.6, -52.4], f: 42 }, tod: 0.03, tidy: true, shake: 0.55, title: ['11:52 AM', ''],
        cast: [
          { body: 'm', at: [37.4, Q, -52.4], yaw: -2.4, shirt: '#d9b04a', clip: 'collapse', t0: 1.2, before: 'zIdleB' }, { body: 'f', at: [39.6, Q, -54.4], yaw: -1.9, shirt: '#3d6ea8', clip: 'collapse', t0: 4.4, before: 'zIdleA' },
          ...group(4, [37.4, Q, -52.4], 2.4, 0.55), ...walkers(6, [46, Q, -70], [38.6, Q, -54], 5, 44, { speed: 2.4, clip: 'runM' }),
        ] },
      { d: 10.5, a: { p: [207, 38, -119], l: [182.5, 4, -134.5], f: 41 }, b: { p: [203, 34, -121], l: [181.5, 4, -135], f: 37 }, tod: 0.06, shake: 0.12,
        news: { tag: 'LIVE', head: 'Students collapse at colleges across the city', sub: 'Police link cases to free drink "Smriti Plus". 41 campuses affected.' },
        cast: [...walkers(18, [184, H, -131], [208, H, -158], 10, 61, { speed: 3.1, clip: 'runM' }), ...walkers(14, [176, H, -128.5], [204, H, -150], 6, 83, { speed: 2.6, clip: 'zRunB', infected: 0.8, body: 'z_tee' })] },
      { d: 7.4, a: { p: [186.5, H + 1.6, -134.2], l: [168, H + 1.4, -128.3], f: 58 }, b: { p: [188.5, H + 1.4, -131.8], l: [168, H + 1.4, -128.6], f: 62 }, tod: 0.07, shake: 1, cut: true,
        news: { tag: 'VIEWER VIDEO', head: '"They got up again"', sub: 'Stay indoors. Do not approach anyone who is confused or thirsty.' },
        cast: [...walkers(4, [170, H, -129.5], [191, H, -138.5], 2.4, 101, { speed: 3.4, clip: 'runM' }),
          ...['z_shirt', 'z_track', 'z_office', 'z_polo', 'z_denim', 'z_cardi'].map((b, i): CastDef => ({ body: b, at: [163 + (i % 3) * 1.6, H, -131 + i], to: [190, H, -138 + i * 0.6], speed: 2.9 + (i % 3) * 0.4, clip: i % 2 ? 'zRunA' : 'zRunC', infected: 0.9 }))] },
      { d: 6.2, a: { p: [100, 2, -30], l: [100, 2, -60] }, black: true, tod: 0.04 },
      { d: 8.5, a: { p: [111, 0.75, -51], l: [105.5, 0.9, -64], f: 40 }, b: { p: [109.6, 1.25, -52.5], l: [103, 2.6, -74], f: 40 }, tod: 0.06, fade: [1.6, 0], title: ['5:41 PM', 'Six hours later'],
        cast: [{ body: 'z_tee', at: [102.5, 0, -82], to: [98.5, 0, -78], speed: 0.6, clip: 'zWalkB', infected: 0.9 }],
        props: [{ kit: 'dress', item: 'stall_fallen', at: STALL, yaw: Math.PI / 2 }, { kit: 'dress', item: 'papers_a', at: [108.4, 0.02, -57] }, { kit: 'dress', item: 'papers_b', at: [106.5, 0.02, -55.4], yaw: 1 }, { kit: 'dress', item: 'backpack', at: [109.6, 0, -56.6], yaw: 2 },
          { kit: 'dress', item: 'shoe', at: [110, 0, -54.6], yaw: 0.8 }, { kit: 'dress', item: 'cans', at: [107.8, 0, -59.4] }, { kit: 'dress', item: 'can', at: [110.4, 0, -53.4], yaw: 0.5, tilt: 1.57 }, { kit: 'dress', item: 'carton_open', at: [108.2, 0, -61.6], yaw: 1.1 }, { kit: 'dress', item: 'standee', at: [107.6, 0.1, -58.6], yaw: 1.2, tilt: 1.5 }] },
      { d: 5.5, a: { p: [116, H + 9, -121], l: [160, H + 2, -131], f: 50 }, b: { p: [122, H + 3.4, -124], l: [160, H + 2.4, -131], f: 58 }, tod: 0.05, world: true, fade: [0, 0.7] },
    ],
    lines: [[1, 'in_morning'], [9.9, 'in_fest'], [16.6, 'pa_jingle'], [24.6, 'in_free'], [26.6, 'in_label'], [29.6, 'in_sip'], [34.4, 'in_exam'], [41, 'in_late'], [44.8, 'in_ten'],
      [48.9, 'in_news1'], [59.7, 'in_news2'], [67.2, 'in_lock'], [70.2, 'in_sense'], [75, 'in_new']],
  },
  gatefall: {
    live: true,
    shots: [{ d: 2.4, a: { p: [150.8, H + 0.85, -129.4], l: [164, H + 1.75, -128], f: 48 }, b: { p: [152.4, H + 0.85, -129.3], l: [164, H + 1.8, -128], f: 42 }, world: true, shake: 0.5 },
      { d: 3, a: { p: [175.5, H + 3.4, -130.5], l: [160, H + 0.9, -128.4], f: 46 }, b: { p: [172, H + 2.9, -130], l: [158, H + 0.9, -128.4], f: 46 }, world: true, shake: 0.7 }],
    lines: [[0.9, 'c1_fall']],
  },
  // the mains are back; at 3.4 s the college bell rings
  bell: {
    live: true,
    shots: [{ d: 4.6, a: { p: [121.5, 9.5, -88], l: [105, 0.4, -54], f: 44 }, b: { p: [120.5, 8.4, -85], l: [105, 0.6, -54], f: 42 }, world: true },
      { d: 6.4, a: { p: [112, 1.5, -46], l: [104, 1.3, -62], f: 46 }, b: { p: [111, 1.6, -44], l: [101, 1.5, -64], f: 46 }, world: true, focus: 12 }],
    lines: [[5, 'bell_why'], [7.2, 'bell_class']],
  },
  // the set of src/story/booth.ts: she faces +Z, the notes to herself are on the wall in front of her
  booth: {
    shots: [
      // from the door: the red light, somebody with her back to us, writing
      { d: 6.2, set: 'booth', a: { p: bo(0.92, 1.66, -1.45), l: bo(-0.02, 1.36, 0.9), f: 50 }, b: { p: bo(0.72, 1.46, -1.2), l: bo(-0.02, 1.16, 0.7), f: 45 }, tod: 1, power: 1, focus: 2.7, fade: [0.7, 0], lights: BOOTH_LIGHTS, cast: [{ ...MEERA, says: true, gaze: [[0, 0, 0], [2.6, 0, 0], [3.6, 0.55, -0.5], [6.2, 0.6, -0.55]] }] },
      // her face, and what she has to be told every time she looks up
      { d: 2.9, set: 'booth', a: { p: bo(-0.05, 1.44, 0.72), l: bo(0.0, 1.45, 1.44), f: 46 }, b: { p: bo(0.24, 1.45, 0.76), l: bo(0.27, 1.45, 1.44), f: 44 }, tod: 1, power: 1, focus: 0.7, lights: BOOTH_LIGHTS },
      { d: 5.2, set: 'booth', a: { p: bo(0.66, 1.12, 0.86), l: bo(-0.03, 1.04, 0.1), f: 36 }, b: { p: bo(0.54, 1.12, 0.9), l: bo(-0.04, 1.05, 0.1), f: 31 }, tod: 1, power: 1, focus: 1.0, lights: BOOTH_LIGHTS, cast: [{ ...MEERA, says: true, gaze: [[0, 0.75, 0.1], [2.4, 0.9, 0.35], [4.2, 0.7, 0.05]] }] },
      { d: 2.6, a: { p: bo(0, 1, -1), l: bo(0, 1, 0) }, black: true, tod: 1 },
      // afterwards: the light is off, and she looks at the wall as if somebody else had written it
      { d: 7, set: 'booth', a: { p: bo(0.2, 1.3, 1.36), l: bo(0.0, 1.0, 0.05), f: 44 }, b: { p: bo(0.17, 1.26, 1.22), l: bo(0.0, 1.03, 0.05), f: 38 }, tod: 1, power: 1, focus: 1.25, fade: [1.4, 0.7], lights: [BOOTH_LIGHTS[0], BOOTH_LIGHTS[1]].map((l) => ({ ...l, cd: l.cd * 1.7 })), cast: [{ ...MEERA, says: true, gaze: [[0, 0.1, 0], [1.6, 0.35, 0.2], [2.8, 1, 0.45], [4.6, 1, -0.4], [6, 1, 0]] }] }],
    lines: [[1.2, 'booth_who'], [7.4, 'booth_show'], [18.4, 'booth_back']],
  },
  proctor: {
    live: true,
    shots: [{ d: 2.6, a: { p: [1.4, 0.4, 3.6], l: [0, 1.4, 0], f: 40 }, b: { p: [1.1, 0.45, 3.2], l: [0, 1.6, 0], f: 36 }, rel: 'boss', world: true, key: 9, shake: 0.25 },
      { d: 3, a: { p: [-0.9, 2.15, 2], l: [0, 2.05, 0], f: 32 }, b: { p: [-0.7, 2.1, 1.7], l: [0, 2.08, 0], f: 30 }, rel: 'boss', world: true, key: 4.5, shake: 0.2 }],
    lines: [[0.4, 'air_proctor']],
  },
  showdown: {
    live: true,
    shots: [{ d: 3.6, a: { p: [37, Q + 9, -20], l: [37, Q + 1, -56], f: 46 }, b: { p: [37, Q + 5, -28], l: [37, Q + 1.4, -56], f: 40 }, world: true },
      { d: 3, a: { p: [1.6, 0.5, 3], l: [0, 1.7, 0], f: 38 }, b: { p: [1.2, 0.5, 2.5], l: [0, 1.8, 0], f: 34 }, rel: 'boss', world: true, key: 8, shake: 0.2 }],
    lines: [[0.6, 'c4_bags']],
  },
  bossdown: {
    live: true,
    shots: [{ d: 4.2, a: { p: [2.6, 1.0, 3.4], l: [0, 0.95, 0], f: 40 }, b: { p: [2.2, 1.0, 3.0], l: [0, 0.85, 0], f: 36 }, rel: 'boss', world: true, key: 10 },
      { d: 6.2, a: { p: [-1.6, 1.5, 5.4], l: [0, 0.6, 0], f: 40 }, b: { p: [-3.4, 4.6, 9.5], l: [0, 0.4, 0], f: 40 }, rel: 'boss', world: true, key: 16 }],
    lines: [[0.9, 'pr_end'], [4.8, 'c4_sat'], [6.8, 'c4_told']],
  },
  // the last name on the list (encore.ts calls the cues): who reads it, and who has waited for it
  encore: {
    live: true,
    shots: [{ d: 40, a: { p: op(2.6, 12.2, 3.0), l: op(0.4, -12, 3.3), f: 36 }, b: { p: op(2.2, 10.6, 2.8), l: op(0.2, -12, 3.4), f: 34 }, world: true }],
    lines: [],
    cues: {
      led: { d: 6, a: { p: op(2.6, 12.2, 3.0), l: op(0.4, -12, 3.3), f: 36 }, b: { p: op(2.2, 10.6, 2.8), l: op(0.2, -12, 3.4), f: 34 }, world: true },
      booth: { d: 7, a: { p: op(3.4, 15.5, 9.2), l: op(0.2, 25, 11.3), f: 34 }, b: { p: op(2.6, 17.5, 9.8), l: op(0.2, 25, 11.3), f: 27 }, world: true, cast: BOOTH_TWO, key: 14 },
      her: { d: 9, a: { p: op(4.35, 7.0, 1.95), l: op(5.85, 9.75, 1.95), f: 36 }, b: { p: op(4.5, 7.25, 1.85), l: op(5.85, 9.7, 2.3), f: 33 }, world: true, key: 5 },
      booth2: { d: 9, a: { p: op(1.9, 21.6, 11.5), l: op(0.5, 25.5, 11.35), f: 30 }, b: { p: op(1.6, 22.2, 11.45), l: op(0.5, 25.5, 11.37), f: 27 }, world: true, cast: BOOTH_TWO, key: 12 },
      aisle: { d: 12, a: { p: op(7.5, 5.2, 1.75), l: op(6.9, 14, 2.1), f: 40 }, b: { p: op(7.4, 5.9, 1.8), l: op(6.8, 13, 2.0), f: 38 }, world: true, key: 9 },
      two: { d: 11, a: { p: op(4.9, 6.9, 1.95), l: op(5.6, 9.75, 1.85), f: 34 }, b: { p: op(4.7, 3.4, 3.0), l: op(5.3, 10.5, 1.8), f: 40 }, world: true, key: 6 },
    },
  },
  // the register: read in the bus before it leaves, a face or an empty seat for every name (chapters.ts calls the cues)
  finale: {
    live: true,
    shots: [{ d: 60, a: { p: [213, H + 1.7, -132], l: [201, H + 1.6, -126.4], f: 42 }, b: { p: [209, H + 1.9, -133.4], l: [200, H + 1.7, -126.6], f: 42 }, fade: [1.2, 0] }],
    lines: [],
    cues: {
      reg: inBus([0.16, 1.42, 0.75], [0.0, 1.27, 2.7], 39, [0.13, 1.42, 0.95], [0, 1.33, 2.7], 35),
      guard: inBus([0.3, 1.36, 1.55], [-0.02, 1.46, 2.72], 34, [0.29, 1.37, 1.6], [-0.02, 1.47, 2.72], 32),
      front: inBus([0.02, 1.27, 2.95], [0.69, 1.07, 1.88], 40, [0.05, 1.26, 2.88], [0.69, 1.08, 1.88], 37),
      leela: inBus([0.12, 1.3, 2.75], [-0.88, 1.1, 1.85], 34, [0.1, 1.29, 2.7], [-0.88, 1.1, 1.85], 32),
      shanthamma: inBus([0.18, 1.28, 2.05], [-0.5, 1.08, 1.1], 38, [0.16, 1.27, 2.0], [-0.5, 1.08, 1.1], 35),
      zoya: inBus([-0.08, 1.28, 1.35], [0.88, 1.08, 0.32], 36, [-0.06, 1.27, 1.3], [0.88, 1.08, 0.32], 33),
      kiran: inBus([0.12, 1.28, 1.35], [-0.88, 1.08, 0.32], 36, [0.1, 1.27, 1.3], [-0.88, 1.08, 0.32], 33),
      divya: inBus([-0.2, 1.26, 0.6], [0.6, 1.04, -0.46], 40, [-0.16, 1.25, 0.5], [0.62, 1.03, -0.46], 35),
      six: inBus([0.03, 1.5, -0.55], [0.0, 1.02, -2.3], 52, [0.02, 1.48, -0.7], [0, 1.03, -2.3], 50),
      meera: inBus([0.0, 1.3, 2.1], [-0.88, 1.08, 1.1], 36, [-0.03, 1.29, 2.02], [-0.88, 1.09, 1.1], 31),
      radio: inBus([0.2, 1.06, 3.75], [0.0, 0.92, 4.55], 38, [0.14, 0.98, 3.95], [0.02, 0.86, 4.55], 32),
      window: { ...inBus([-0.02, 1.36, -2.7], [0.1, 1.36, -5], 34, [0.0, 1.36, -3.0], [0.1, 1.37, -5], 32), focus: 30 },
      driver: { ...inBus([-0.02, 1.36, 4.5], [-0.6, 1.24, 3.5], 38, [-0.05, 1.35, 4.45], [-0.6, 1.25, 3.5], 35), lights: [{ at: [0.25, 1.5, 4.4], color: 0xffd3a0, cd: 1.6, r: 3 }] },
      nasreen: inBus([-0.08, 1.28, 2.13], [0.88, 1.08, 1.1], 36, [-0.06, 1.27, 2.08], [0.88, 1.08, 1.1], 33),
      hegde: inBus([-0.2, 1.26, -0.18], [0.6, 1.04, -1.24], 40, [-0.16, 1.25, -0.28], [0.62, 1.03, -1.24], 35),
      aisle: inBus([0.0, 1.55, -4.1], [0, 1.2, 3], 58, [0, 1.52, -3.3], [0, 1.2, 3], 54),
      away: { d: 12.6, title: ['PESIDENT EVIL', ''], fade: [0, 2.2], a: { p: [187.6, H + 3.2, -131.2], l: [214, H + 1.4, -123.4], f: 44 }, b: { p: [187.2, H + 4.6, -131.4], l: [224, H + 1.6, -120.6], f: 40 } },
    },
  },
};
export const sceneLength = (id: string): number => SCENES[id]?.shots.reduce((n, s) => n + s.d, 0) ?? 0;
