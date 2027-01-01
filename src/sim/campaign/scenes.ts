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
  /** the way in several points instead of `to` (bends are rounded) */
  path?: V3[];
  /** stands until this second (facing `yaw`) before setting off; where they face once there; `run`: no slowing down at the end */
  go?: number;
  end?: number;
  run?: boolean;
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
  /** gestures one after the other: [second, clip, where in the clip it begins, seconds it takes to come in 0.55]; on the way only from the waist up */
  acts?: [number, string, number?, number?][];
  /** things in the hands */
  holds?: { L?: Held; R?: Held };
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
export type Held = 'can' | /** the can with print one can read */ 'label' | 'bottle' | 'phone' | 'card' | 'clipboard' | 'mic';
export interface PropDef { /** 'made': src/story/things.ts */ kit: 'dress' | 'room' | 'obj' | 'more' | 'made'; item: string; at: V3; yaw?: number; s?: number; tilt?: number }
/** a lamp of the set, in candela */
export interface LightDef { at: V3; color: number; cd: number; r: number }
export interface ShotDef {
  /** seconds */
  d: number;
  a: CamKey;
  b?: CamKey;
  /** places the camera passes between a and b, evenly in time */
  via?: CamKey[];
  /** the camera goes along with this one (`id` or body): its points are relative to them (x their left, y up, z ahead of them) */
  along?: string;
  /** the camera keeps this one in the picture instead of looking at `l`: who, and how far from the middle (−1 left edge … 1 right edge), how far above the middle */
  on?: [string, number?, number?];
  /** the camera looks at what this one holds in their hand (+ `l`, metres), and the lens is focused on it */
  thing?: string;
  /** whom the lens is focused on, from which second; it pulls from one to the other */
  sharp?: [number, string][];
  /** the camera's points are relative to this one (x right, y up, z ahead) */
  rel?: 'boss' | 'bus' | 'player';
  /** the shot shows the real game world's characters instead of (or as well as) its own cast */
  world?: boolean;
  tod?: number;
  power?: number;
  fog?: number;
  /** clean bright air: the campus before anything went wrong */
  morning?: boolean;
  /** the main gate stands open this far: from, to, and when and how long it takes (0 shut … 1 open) */
  gate?: [number, number, number?, number?];
  /** lines spoken in this shot: [second of the shot, line id] (added to the scene's `lines`) */
  say?: [number, string][];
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
/** People who all come the same way, some of them talking, on the phone or looking at it. */
function stream(n: number, a: V3, b: V3, spread: number, seed: number, o: Partial<CastDef> = {}): CastDef[] {
  const r = (k: number) => { const x = Math.sin((seed + k) * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
  return Array.from({ length: n }, (_, i) => {
    const f = r(i * 7 + 3) < 0.48, s = ((i % 5) / 4 - 0.5) * spread + (r(i * 7) - 0.5) * 0.9, k = (i + r(i * 7 + 1)) / n * 0.72, w = r(i * 7 + 2), F = f ? 'F' : 'M';
    return {
      body: f ? 'f' : 'm', at: [a[0] + dx * k + nx * s, a[1], a[2] + dz * k + nz * s] as V3, to: [b[0] + nx * s, b[1], b[2] + nz * s] as V3, speed: 1.15 + r(i * 7 + 4) * 0.35, shirt: SHIRTS[(i * 3 + seed) % SHIRTS.length], t0: r(i * 7 + 5) * 3,
      ...(w < 0.2 ? { acts: [[0, 'phone' + F]], holds: { R: 'phone' } } : w < 0.45 ? { acts: [[0, 'talk' + F]], mood: [[0, 'smile', 0.6]] } : { mood: [[0, w < 0.7 ? 'smile' : 'calm', 0.35]] }), ...o,
    } as CastDef;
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
/** Seven on the east lawn: body, a woman's walk, where they come from (z), where the bell stops them (x, z). */
const BELL: [string, boolean, number, number, number][] = [['z_shirt', false, -60.4, 104.5, -60.9], ['z_denim', false, -57.6, 103.4, -59.3], ['z_cardi', true, -59.9, 103.6, -61.9], ['z_office', false, -58.6, 101.6, -60.7], ['z_tee', false, -61.9, 101.0, -58.5], ['z_polo', false, -65.0, 100.2, -62.9], ['z_track', false, -55.0, 101.4, -57.2]];
export const SCENES_BOOTH: V3 = [0, -60, -150];
const bo = (x: number, y: number, z: number): V3 => [SCENES_BOOTH[0] + x, SCENES_BOOTH[1] + y, SCENES_BOOTH[2] + z];
const MEERA: CastDef = { body: 'meera', at: bo(0, 0, -0.02), yaw: 0, clip: 'desk', t0: 4.2, float: true, wear: 'headphones' };
/** desk lamp, computer screen, the red sign, a little light from the corridor */
const BOOTH_LIGHTS: LightDef[] = [
  { at: bo(0.6, 1.16, 0.74), color: 0xffb46a, cd: 2.1, r: 3.6 }, { at: bo(-0.4, 1.06, 0.58), color: 0x9cc4ff, cd: 1.1, r: 2.6 },
  { at: bo(0, 1.96, 1.2), color: 0xff2a14, cd: 0.8, r: 3.4 }, { at: bo(-0.9, 2.1, -1.1), color: 0x9fb4dd, cd: 1.5, r: 3.8 },
];

/** the same room in the morning: lamps on, the sign lit, a friendlier light */
const DAY_BOOTH: LightDef[] = [...BOOTH_LIGHTS.map((l, i) => ({ ...l, cd: l.cd * (i ? 1.25 : 1.9) })), { at: bo(0.9, 1.7, 0.9), color: 0xffe2bd, cd: 2.2, r: 4 }, { at: bo(-0.15, 1.5, 1.35), color: 0xffd9b8, cd: 2.4, r: 3.4 }];

/** A shot inside the bus: camera and target in the bus's own space (x left, y above the floor, z ahead). */
function inBus(p: V3, l: V3, f: number, p2: V3, l2: V3, f2: number): ShotDef { return { d: 7, set: 'bus', a: { p, l, f }, b: { p: p2, l: l2, f: f2 }, focus: Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]), shake: 0.35 }; }

// ---- people who come back from shot to shot in the opening
const MANJU = (o: Partial<CastDef>): CastDef => ({ id: 'manjunath', body: 'manjunath', at: [158, H, -126], yaw: 2.35, holds: { L: 'clipboard' }, ...o });
/** the one whose card is in his other jeans */
const JEANS = (o: Partial<CastDef>): CastDef => ({ id: 'jeans', body: 'm', at: [158.95, H, -127.0], yaw: -0.76, shirt: '#3d6ea8', ...o });
const RAHUL = (o: Partial<CastDef>): CastDef => ({ id: 'rahul', body: 'rahul', at: [109.5, 0, -67.1], yaw: 1.9, ...o });
const ANANYA = (o: Partial<CastDef>): CastDef => ({ id: 'ananya', body: 'ananya', at: [110.5, 0, -66.6], yaw: -2.35, ...o });
const LAWN: CastDef[] = [...walkers(5, [104, 0, -60], [114, 0, -44], 5, 31), ...group(3, [106, 0, -57], 0.8, 0.3, { can: true })];
const PROMO: CastDef = { id: 'promo', body: 'f', at: [104.9, 0, -61.9], yaw: Math.PI / 2, shirt: '#1f8f86', holds: { R: 'can' }, acts: [[0, 'excitedF', 1]], mood: [[0, 'smile', 0.9]], eyes: [[0, [106.6, 1.5, -61.8]]] };
/** the fest's dance group: two rows, the boys in one time and the girls in another */
const DANCERS: CastDef[] = [[35.4, -58.4, 'f'], [37.2, -57.9, 'f'], [39.0, -58.4, 'f'], [34.6, -60.3, 'm'], [36.3, -60.1, 'f'], [38.1, -60.1, 'f'], [39.8, -60.3, 'm']].map(([x, z, b], i): CastDef => ({ body: b as string, at: [x as number, Q, z as number], yaw: 0.05, shirt: ['#d9b04a', '#c98a9b', '#a33b32'][i % 3], acts: [[0, b === 'f' ? 'danceF' : 'danceM2', 2]], mood: [[0, 'smile', 0.7]] }));
const WATCH: CastDef[] = ([[36.6, -54.0, 'm', 'clapM', 1.1], [37.35, -53.75, 'f', 'clapF', 0.4], [38.1, -53.9, 'm', 'photoM', 3], [38.8, -53.6, 'f', 'laughF', 1], [39.6, -53.8, 'f', 'cheerF', 0.2], [40.3, -54.1, 'm', 'cheerM', 0.7], [37.0, -52.9, 'm', 'laughM', 1.4], [38.5, -52.7, 'f', 'clapF', 1.9], [39.4, -52.6, 'm', 'clapM', 0.2]] as [number, number, string, string, number][]).map(([x, z, b, c, t], i): CastDef => ({
  id: i === 1 ? 'watch1' : i === 3 ? 'watch2' : undefined, body: b, at: [x, Q, z], yaw: Math.atan2(37.2 - x, -59 - z), shirt: SHIRTS[(i * 3 + 2) % 10], t0: i * 0.7, acts: [[0, c, t]], ...(c === 'photoM' ? { holds: { R: 'phone' as const } } : {}), mood: [[0, i % 2 ? 'laugh' : 'smile', 0.75]], eyes: [[0, [37.2, Q + 1.3, -58.4]]] }));
const CROWD: CastDef[] = [[41.6, -54.6, 'f', 'clapF'], [40.5, -53.9, 'm', 'clapM'], [39.2, -53.5, 'f', 'photoF'], [37.7, -53.3, 'm', 'cheerM'], [36.3, -53.3, 'f', 'clapF'], [35.0, -53.6, 'm', 'photoM'], [33.7, -54.1, 'f', 'cheerF'], [32.8, -55.0, 'm', 'clapM'], [42.3, -56.2, 'm', 'laughM'], [32.2, -56.6, 'f', 'giggleF']].map(([x, z, b, c], i): CastDef => ({ body: b as string, at: [x as number, Q, z as number], yaw: Math.atan2(37.2 - (x as number), -59 - (z as number)), shirt: SHIRTS[(i * 3 + 1) % 10], t0: i * 0.7, acts: [[0, c as string, String(c).startsWith('photo') ? 3 : i * 0.6]], ...(String(c).startsWith('photo') ? { holds: { R: 'phone' as const } } : {}), mood: [[0, i % 3 ? 'smile' : 'laugh', 0.6]] }));
/** the boy who is late for class, and everybody who stops to look (`go` seconds into their gestures; `down`: he lies there) */
const LATE = (o: Partial<CastDef>): CastDef => ({ id: 'late', body: 'm', at: [37.4, Q, -52.4], yaw: 0.7, shirt: '#d9b04a', clip: 'zIdleB', ...o });
const RING = (go: number, down = false): CastDef[] => [
  { id: 'film', body: 'm', at: [39.6, Q, -53.9], shirt: '#2f6b52', holds: { R: 'phone' as const }, acts: [[0, 'photoM', 3.4]], says: true, mood: [[0, down ? 'surprised' : 'smile', 0.6]] },
  { body: 'f', at: [40.5, Q, -52.9], shirt: '#c98a9b', acts: [[0, down ? 'hearAfraidF' : 'giggleF', go]], mood: [[0, down ? 'afraid' : 'laugh', 0.5]] },
  { body: 'f', at: [38.3, Q, -55.0], shirt: '#e8e4da', acts: [[0, down ? 'uneasyF' : 'listen', go]], mood: [[0, 'worried', 0.6]] },
  { body: 'm', at: [36.6, Q, -55.3], shirt: '#5a4b7c', acts: [[0, 'hearAfraidM', go]], mood: [[0, 'worried', 0.7]] },
  { body: 'm', at: [40.1, Q, -51.2], shirt: '#a33b32', acts: [[0, 'phoneM', go]], holds: { R: 'phone' as const }, mood: [[0, 'worried', 0.6]] },
  { body: 'f', at: [41.6, Q, -54.3], shirt: '#3d6ea8', acts: [[0, 'photoF', 3.2]], holds: { R: 'phone' as const } },
  { body: 'm', at: [34.9, Q, -54.3], shirt: '#1f2937', acts: [[0, 'hearSadM', go]], mood: [[0, 'worried', 0.5]] },
].map((c) => ({ ...c, yaw: Math.atan2(37.4 - c.at[0], -52.4 - c.at[2]), eyes: [[0, down ? [37.3, Q + 0.4, -52.4] : 'late']], t0: c.at[0] % 3 }) as unknown as CastDef);
/** the four who are still themselves at 5:41, looking at the gate */
const TEAM: CastDef[] = [
  { id: 'rahul', body: 'rahul', at: [148.4, H, -129.9], yaw: 1.6, acts: [[0, 'hearAfraidM', 2]], mood: [[0, 'worried', 0.7]], eyes: [[0, [165, H + 1.6, -129]], [2.0, 'ananya']] },
  { id: 'ananya', body: 'ananya', at: [148.2, H, -128.7], yaw: 1.5, acts: [[0, 'uneasyF', 1]], mood: [[0, 'stern', 0.6]], eyes: [[0, [165, H + 1.6, -128.6]]] },
  { id: 'player', body: 'player', at: [148.6, H, -127.4], yaw: 1.55, acts: [[0, 'waitM', 2]], mood: [[0, 'focused', 0.7]], eyes: [[0, [165, H + 1.6, -128]]] },
  { id: 'manjunath', body: 'manjunath', at: [148.2, H, -126.1], yaw: 1.6, acts: [[0, 'waitM', 5]], mood: [[0, 'stern', 0.7]], eyes: [[0, [165, H + 1.6, -127]]] },
];

// ---- the lounge: who is there already, and where they stay (the same places as `lounge` in chapters.ts)
const LY = CAMPAIGN_SPOTS.loungeSpots.ammo.pos[1];
const lo = (x: number, h: number, z: number): V3 => [x, LY + h, z];
const L_TABLE = (o: Partial<CastDef> = {}): CastDef => ({ id: 'table', body: 'f', at: lo(66.58, 0, -79.95), yaw: Math.PI / 2, shirt: '#3d6ea8', float: true, acts: [[0, 'sitTableF']], ...o });
const L_HEAD = (o: Partial<CastDef> = {}): CastDef => ({ id: 'head', body: 'm', at: lo(68.22, 0, -79.95), yaw: -Math.PI / 2, shirt: '#2f6b52', float: true, acts: [[0, 'sitTableM', 2]], ...o });
const L_PHONE = (o: Partial<CastDef> = {}): CastDef => ({ id: 'amma', body: 'f', at: lo(60.5, 0, -78.1), yaw: 1.55, shirt: '#e8e4da', float: true, acts: [[0, 'phoneF', 1]], holds: { R: 'phone' }, ...o });
const L_SLEEP: CastDef = { body: 'm', at: lo(63.15, 0.16, -79.55), yaw: Math.PI, shirt: '#d9b04a', float: true, clip: 'collapse', t0: -9 };
const L_TWO: CastDef[] = [{ body: 'f', at: lo(76.9, 0, -81.9), yaw: -1.6, shirt: '#5a4b7c', float: true, acts: [[0, 'crouchTalkF', 1]] }, { body: 'f', at: lo(77.9, 0, -81.8), yaw: 1.7 - Math.PI, shirt: '#c98a9b', float: true, acts: [[0, 'crouchF', 2]] }];
/** round the table, at the radio */
const RADIO: PropDef[] = [{ kit: 'made', item: 'radio', at: lo(67.76, 0.765, -79.66), yaw: -0.75 }];
const ear: [number, V3, number?] = [0, lo(67.7, 0.85, -79.5), 0.6];
const NIGHT: CastDef[] = [
  { id: 'ananya', body: 'ananya', at: lo(67.4, 0, -79.13), yaw: Math.PI, float: true, says: true, acts: [[0, 'sitTableF']], mood: [[0, 'worried', 0.8]], eyes: [ear] },
  { id: 'rahul', body: 'rahul', at: lo(66.55, 0, -78.25), yaw: 2.75, float: true, acts: [[0, 'hearSadM', 1]], mood: [[0, 'worried', 0.7]], eyes: [ear] },
  { id: 'manjunath', body: 'manjunath', at: lo(68.5, 0, -78.3), yaw: -2.75, float: true, acts: [[0, 'waitM', 3]], mood: [[0, 'sad', 0.5]], eyes: [ear] },
  { body: 'player2', at: lo(65.75, 0, -78.9), yaw: 2.2, float: true, acts: [[0, 'hearSadF', 2]], mood: [[0, 'worried', 0.6]], eyes: [ear] }, { body: 'player3', at: lo(69.2, 0, -79.0), yaw: -2.2, float: true, acts: [[0, 'waitM', 4]], mood: [[0, 'worried', 0.5]], eyes: [ear] },
  { id: 'player', body: 'player', at: lo(67.55, 0, -78.05), yaw: Math.PI, float: true, acts: [[0, 'waitM', 1]], mood: [[0, 'worried', 0.4]], eyes: [ear] },
];

export const SCENES: Record<string, SceneDef> = {
  intro: {
    shots: [
      // ---- 8:02, the gate: everybody on their way in
      { d: 4.8, a: { p: [149, H + 4.6, -135.5], l: [168, H + 2.4, -127.5], f: 42 }, b: { p: [152.5, H + 2.1, -132.2], l: [167, H + 1.5, -127.8], f: 42 }, tod: 0, morning: true, gate: [1, 1], fade: [1.4, 0], say: [[0.7, 'in_morning']],
        title: ['PES University', 'Ring Road campus, 8:02 AM. Fest, day two.'],
        cast: [...stream(13, [172, H, -129.3], [136, H, -129.4], 6, 3), ...stream(12, [196, H, -130.5], [140, H, -128.8], 7, 17), ...group(3, [155.2, H, -125.2], 0.75, 1.3, { mood: [[0, 'laugh', 0.6]] }), MANJU({ acts: [[0, 'noteM']] })] },
      { d: 4.2, along: 'ananya', a: { p: [0.95, 1.56, 2.9], l: [0.44, 1.46, 0], f: 34 }, b: { p: [0.75, 1.54, 2.35], l: [0.44, 1.47, 0], f: 34 }, tod: 0, morning: true, gate: [1, 1], shake: 0.25, sharp: [[0, 'ananya']],
        cast: [
          { id: 'ananya', body: 'ananya', at: [161, H, -128.6], to: [140, H, -128.2], speed: 1.25, clip: 'strollF', acts: [[0, 'listen'], [1.9, 'giggleF']], mood: [[0, 'smile', 0.45], [1.8, 'laugh', 0.55]], eyes: [[0, 'rahul'], [2.9, null], [3.5, 'rahul']] },
          { id: 'rahul', body: 'rahul', at: [161, H, -127.75], to: [140, H, -127.35], speed: 1.25, acts: [[0, 'easyM']], mood: [[0, 'smile', 0.7]], eyes: [[0, 'ananya'], [2.2, null], [2.9, 'ananya']] },
          ...stream(7, [176, H, -131], [136, H, -131], 2.4, 29), ...stream(8, [186, H, -129], [146, H, -128.4], 7, 37, { speed: 1.2 })] },
      // ---- no card, no entry
      { d: 4.25, a: { p: [156.0, H + 1.62, -128.9], l: [158, H + 1.5, -126], f: 25 }, b: { p: [156.1, H + 1.6, -128.6], l: [158, H + 1.5, -126], f: 23.5 }, tod: 0, morning: true, gate: [1, 1], on: ['manjunath', 0.3, 0.28], sharp: [[0, 'manjunath']], shake: 0.2, say: [[0.1, 'in_card']],
        cast: [MANJU({ says: true, mood: [[0, 'calm'], [2.2, 'stern', 0.55]], eyes: [[0, [161, H + 1.5, -128.4]], [1.0, [160.4, H + 1.5, -129]], [2.2, 'jeans']] }), JEANS({ mood: [[0, 'surprised', 0.3], [1.9, 'worried', 0.5]], eyes: [[0, [150, H + 1, -128]], [1.9, 'manjunath']] }), ...stream(9, [186, H, -129.6], [140, H, -129.4], 3, 41)] },
      { d: 2.25, a: { p: [156.75, H + 1.6, -127.25], l: [158, H + 1.5, -126], f: 25 }, tod: 0, morning: true, gate: [1, 1], on: ['jeans', -0.12, 0.28], sharp: [[0, 'jeans']], shake: 0.2, say: [[0.15, 'in_jeans']],
        cast: [MANJU({ eyes: [[0, 'jeans']] }), JEANS({ says: true, acts: [[0, 'shrugM', 0.15]], mood: [[0, 'smile', 0.75], [1.5, 'worried', 0.4]], eyes: [[0, 'manjunath'], [1.1, [160.5, H + 0.4, -126], 0.3], [1.7, 'manjunath']] }), ...stream(7, [184, H, -129.8], [140, H, -129.6], 2.4, 53)] },
      { d: 2.5, a: { p: [156.35, H + 1.6, -127.9], l: [158, H + 1.5, -126], f: 20 }, tod: 0, morning: true, gate: [1, 1], on: ['manjunath', 0.16, 0.24], sharp: [[0, 'manjunath']], shake: 0.15, say: [[0.45, 'in_jeans2']],
        cast: [MANJU({ says: true, mood: [[0, 'stern', 0.5]], eyes: [[0, 'jeans'], [2.0, [161, H + 1.5, -128.6]]] }), JEANS({ eyes: [[0, 'manjunath']] }), ...stream(7, [186, H, -129.8], [140, H, -129.6], 2.4, 67)] },
      // ---- the voice of the campus, at work
      { d: 3.9, set: 'booth', a: { p: bo(0.66, 1.2, 1.02), l: bo(0.02, 0.99, 0.08), f: 36 }, b: { p: bo(0.54, 1.18, 0.96), l: bo(0.02, 1.0, 0.08), f: 32 }, tod: 1, power: 1, focus: 1.1, key: 3.2, lights: DAY_BOOTH, say: [[0.25, 'in_fest']],
        cast: [{ ...MEERA, says: true, gaze: [[0, 1, 0.12], [1.4, 1, 0.3], [2.4, 1, 0.5]], mood: [[0, 'smile', 0.85], [2.4, 'laugh', 0.5]], eyes: [[0, bo(0.3, 1.1, 1.3), 0], [1.5, bo(0.5, 1.15, 0.95), 0], [2.8, bo(0.16, 0.82, 0.78), 0.2]] }] },
      // ---- day two
      { d: 3.1, a: { p: [39.9, Q + 0.75, -54.7], l: [37.1, Q + 1.05, -58.8], f: 46 }, b: { p: [38.3, Q + 0.95, -54.4], l: [37.1, Q + 1.05, -58.8], f: 44 }, tod: 0, morning: true, focus: 4.4, shake: 0.3, props: [{ kit: 'dress', item: 'bunting', at: [37, Q + 3.6, -63] }, { kit: 'more', item: 'speaker', at: [32.6, Q, -60.5], yaw: 0.4 }, { kit: 'more', item: 'speaker', at: [42, Q, -60.5], yaw: -0.4 }],
        cast: [...DANCERS, ...CROWD] },
      { d: 2.6, a: { p: [34.0, Q + 1.52, -56.0], l: [38.6, Q + 1.42, -53.2], f: 30 }, b: { p: [34.6, Q + 1.52, -56.1], l: [38.9, Q + 1.42, -53.3], f: 30 }, tod: 0, morning: true, shake: 0.35, sharp: [[0, 'watch1'], [1.3, 'watch2']], cast: [...DANCERS, ...WATCH] },
      // ---- the stall
      { d: 2.9, a: { p: [106.0, 1.5, -58.6], l: [105.75, 1.28, -61.8], f: 36 }, b: { p: [105.9, 1.46, -59.1], l: [105.72, 1.28, -61.8], f: 34 }, tod: 0, morning: true, sharp: [[0, 'promo'], [1.5, 'taker']], props: stall, say: [[0, 'pa_jingle']],
        cast: [PROMO, { id: 'taker', body: 'm', at: [106.6, 0, -61.5], yaw: -Math.PI / 2, shirt: '#d9743a', can: true, mood: [[0, 'smile', 0.8]], eyes: [[0, 'promo']] }, { body: 'f', at: [106.75, 0, -62.5], yaw: -Math.PI / 2, shirt: '#c98a9b', acts: [[0, 'giggleF']], mood: [[0, 'laugh', 0.6]], eyes: [[0, 'taker']] },
          ...[0, 1, 2, 3].map((i): CastDef => ({ body: i % 2 ? 'm' : 'f', at: [107.7 + i * 0.8, 0, -62.6 - i * 0.3], yaw: -Math.PI / 2 + (i % 3 - 1) * 0.5, shirt: SHIRTS[i + 2], t0: i * 2.1, acts: [[0, i % 2 ? 'waitM' : 'waitF']] }))] },
      { d: 3.0, a: { p: [112.3, 1.5, -57.0], l: [109.9, 1.42, -59.2], f: 36 }, b: { p: [112.0, 1.5, -57.3], l: [109.9, 1.42, -59.2], f: 34 }, tod: 0, morning: true, sharp: [[0, 'cheers']], props: stall, shake: 0.25,
        cast: [PROMO, { id: 'cheers', body: 'f', at: [109.9, 0, -59.2], yaw: 0.85, shirt: '#2f6b52', clip: 'drink', t0: -1.6, can: true, mood: [[0, 'smile', 0.5]] }, { id: 'pal', body: 'm', at: [110.65, 0, -59.75], yaw: 0.2, shirt: '#e8e4da', acts: [[0, 'laughM', 1]], can: true, mood: [[0, 'laugh', 0.7]], eyes: [[0, 'cheers']] }, { body: 'f', at: [109.15, 0, -58.6], yaw: 1.5, shirt: '#5a4b7c', acts: [[0, 'laughF', 2]], can: true, mood: [[0, 'laugh', 0.7]], eyes: [[0, 'cheers']] },
          ...[0, 1, 2, 3, 4].map((i): CastDef => ({ body: i % 2 ? 'f' : 'm', at: [107 + i * 0.85, 0, -62.2 - i * 0.35], yaw: -Math.PI / 2 + (i % 3 - 1) * 0.4, shirt: SHIRTS[i + 2], t0: i * 2.1 })), ...walkers(5, [117, 0, -78], [115, 0, -44], 3, 7)] },
      // ---- one sip
      { d: 2.5, a: { p: [112.2, 1.6, -69.3], l: [110, 1.45, -66.9], f: 32 }, b: { p: [112.0, 1.58, -69.1], l: [110, 1.46, -66.9], f: 31 }, tod: 0, morning: true, sharp: [[0, 'rahul']], props: stall, say: [[0.5, 'in_free']], shake: 0.15,
        cast: [RAHUL({ says: true, acts: [[0, 'easyM', 2]], can: true, mood: [[0, 'smile', 0.8]], eyes: [[0, 'ananya']] }), ANANYA({ acts: [[0, 'listen']], mood: [[0, 'smile', 0.3]], eyes: [[0, [110.0, 1.2, -66.9], 0.5]] }), ...LAWN] },
      { d: 1.35, a: { p: [109.2, 1.58, -68.15], l: [110.5, 1.45, -66.6], f: 29 }, b: { p: [109.23, 1.58, -68.1], l: [110.5, 1.45, -66.6], f: 28.4 }, tod: 0, morning: true, on: ['ananya', -0.16, 0.14], sharp: [[0, 'ananya']], props: stall, say: [[0.1, 'in_label']], shake: 0.15,
        cast: [ANANYA({ says: true, holds: { R: 'label' }, mood: [[0, 'smile', 0.35]], eyes: [[0, 'rahul'], [0.55, [110.15, 1.05, -66.95], 0.9]] }), RAHUL({ can: true, mood: [[0, 'smile', 0.5]], eyes: [[0, 'ananya']] }), ...LAWN] },
      // what she reads, as she sees it
      { d: 1.75, along: 'ananya', thing: 'ananya', a: { p: [-0.04, 1.5, 0.12], l: [0, 0, 0], f: 26 }, b: { p: [-0.05, 1.48, 0.13], l: [0, 0, 0], f: 24 }, tod: 0, morning: true, props: stall, shake: 0.2,
        cast: [ANANYA({ says: true, holds: { R: 'label' } }), RAHUL({ can: true }), ...LAWN] },
      { d: 2.7, a: { p: [109.2, 1.58, -68.15], l: [110.5, 1.45, -66.6], f: 27 }, b: { p: [109.3, 1.57, -68.0], l: [110.5, 1.45, -66.6], f: 26 }, tod: 0, morning: true, on: ['ananya', -0.16, 0.14], sharp: [[0, 'ananya']], props: stall, shake: 0.15,
        cast: [ANANYA({ says: true, holds: { R: 'label' }, mood: [[0, 'surprised', 0.3], [1.2, 'smile', 0.55]], eyes: [[0, [110.15, 1.05, -66.95], 0.9], [0.25, 'rahul', 0.7]] }), RAHUL({ can: true, mood: [[0, 'smile', 0.5]], eyes: [[0, 'ananya']] }), ...LAWN] },
      { d: 5.9, a: { p: [111.1, 1.62, -68.4], l: [109.5, 1.5, -67.1], f: 29 }, b: { p: [110.95, 1.6, -68.25], l: [109.5, 1.5, -67.1], f: 26 }, tod: 0, morning: true, on: ['rahul', 0.16, 0.14], sharp: [[0, 'rahul']], props: stall, say: [[0.1, 'in_sip']], shake: 0.15,
        cast: [RAHUL({ says: true, clip: 'drink', before: 'idleM', t0: 0.5, can: true, mood: [[0, 'smile', 0.6], [2.9, 'disgust', 0.85, 0.35], [5.0, 'smile', 0.4]], eyes: [[0, 'ananya'], [0.8, null], [3.3, [109.9, 1.1, -67.5], 0.5], [4.6, 'ananya']] }), ANANYA({ eyes: [[0, 'rahul']] }), ...LAWN] },
      { d: 2.7, a: { p: [112.2, 1.6, -69.3], l: [110, 1.45, -66.9], f: 31 }, tod: 0, morning: true, sharp: [[0, 'ananya']], props: stall, shake: 0.15,
        cast: [RAHUL({ says: true, acts: [[0, 'shrugM']], can: true, mood: [[0, 'smile', 0.5]], eyes: [[0, 'ananya']] }), ANANYA({ acts: [[0, 'laughF', 1]], mood: [[0, 'laugh', 0.7]], eyes: [[0, 'rahul']] }), ...LAWN] },
      // ---- three hours, no talking
      { d: 3.9, a: { p: [-27.5, EX + 1.42, -58.6], l: [-26.4, EX + 1.0, -66], f: 40 }, b: { p: [-27.5, EX + 1.3, -60.3], l: [-26.3, EX + 1.02, -66], f: 38 }, tod: 0.05, power: 1, key: 34, focus: 3.6, title: ['11:20 AM', 'GJB Assessment Centre. Internal assessment.'], say: [[0.2, 'in_exam']],
        cast: [{ body: 'z_proctor', at: [-25.5, EX + 0.05, -59.0], to: [-25.5, EX + 0.05, -69], speed: 0.8, infected: 0, clip: 'walkM' }, ...sitters()], props: deskCans() },
      { d: 3.0, a: { p: [-27.55, EX + 1.2, -62.25], l: [-26.5, EX + 1.15, -64], f: 30 }, b: { p: [-27.4, EX + 1.2, -62.5], l: [-26.5, EX + 1.15, -64], f: 26 }, tod: 0.05, power: 1, key: 16, on: ['stare', 0.12, 0.2], sharp: [[0, 'stare']],
        cast: [{ body: 'z_proctor', at: [-25.5, EX + 0.05, -62.4], to: [-25.5, EX + 0.05, -69], speed: 0.8, infected: 0, clip: 'walkM' }, ...sitters().map((c, i) => (i === 9 ? { ...c, id: 'stare', shirt: '#d9b04a', gaze: [[0, 0, 0], [0.7, 0, 0], [1.7, 1, 0.1], [3, 1, 0.12]] as [number, number, number][], mood: [[0, 'focused', 0.5], [0.9, 'calm', 1, 0.8]] as CastDef['mood'] } : c))], props: deskCans() },
      // ---- something is wrong with one of them
      { d: 4.5, a: { p: [38.9, Q + 1.62, -50.6], l: [37.4, Q + 1.5, -52.4], f: 29 }, b: { p: [38.6, Q + 1.58, -50.95], l: [37.4, Q + 1.5, -52.4], f: 23 }, tod: 0.03, tidy: true, shake: 0.35, title: ['11:52 AM', ''], on: ['late', 0.05, 0.22], sharp: [[0, 'late']], say: [[0.1, 'in_late']],
        cast: [LATE({ says: true, mood: [[0, 'calm']], eyes: [[0, [45, Q + 1.5, -44], 0.1]] }), ...RING(0)] },
      { d: 2.7, a: { p: [37.9, Q + 1.58, -51.4], l: [39.6, Q + 1.5, -53.9], f: 32 }, b: { p: [38.0, Q + 1.58, -51.6], l: [39.6, Q + 1.5, -53.9], f: 30 }, tod: 0.03, tidy: true, shake: 0.45, on: ['film', 0.22, 0.2], sharp: [[0, 'film']], say: [[0.25, 'in_film']],
        cast: [LATE({}), ...RING(4.5)] },
      { d: 4.9, a: { p: [34.6, Q + 1.15, -48.9], l: [37.4, Q + 0.95, -52.4], f: 45 }, b: { p: [35.1, Q + 0.85, -49.5], l: [37.3, Q + 0.6, -52.3], f: 42 }, tod: 0.03, tidy: true, shake: 0.6, sharp: [[0, 'late'], [2.4, 'ananya']], say: [[1.0, 'in_ten']],
        cast: [LATE({ clip: 'collapse', before: 'zIdleB', t0: 0.15 }), { id: 'ananya', body: 'ananya', at: [32.4, Q, -56.1], to: [36.6, Q, -52.9], speed: 2.9, clip: 'runF', says: true, acts: [[1.7, 'kneel', 0, 0.5]], mood: [[0, 'worried', 0.9], [2.2, 'afraid', 0.45]], eyes: [[0, [37.3, Q + 0.3, -52.4]], [2.5, 'rahul', 0.8], [3.6, [37.3, Q + 0.3, -52.4]]] }, ...RING(7.2, true)] },
      { d: 4.9, a: { p: [37.4, Q + 1.5, -50.7], l: [36.0, Q + 1.4, -52], f: 32 }, b: { p: [37.15, Q + 1.48, -50.95], l: [36, Q + 1.4, -52], f: 27 }, tod: 0.03, tidy: true, shake: 0.35, on: ['rahul', -0.18, 0.22], sharp: [[0, 'rahul']], say: [[0.3, 'in_had']],
        cast: [{ id: 'rahul', body: 'rahul', at: [35.6, Q, -51.6], yaw: 2.0, can: true, says: true, mood: [[0, 'worried', 0.7], [2.9, 'afraid', 0.6, 1.2]], eyes: [[0, [37.3, Q + 0.3, -52.4], 0.7], [2.3, [36.05, Q + 1.08, -51.55], 0.8]] }, LATE({ clip: 'collapse', t0: -9 }), { id: 'ananya', body: 'ananya', at: [36.6, Q, -52.9], yaw: 0.9, clip: 'kneel', t0: -3, mood: [[0, 'worried', 0.8]] }, ...RING(12, true).slice(0, 5)] },
      // ---- forty-one colleges
      { d: 5.9, a: { p: [207, 38, -119], l: [182.5, 4, -134.5], f: 41 }, b: { p: [204.6, 35.6, -120], l: [181.9, 4, -134.8], f: 38 }, tod: 0.06, shake: 0.12, tidy: true, gate: [0.7, 0.7], say: [[0.2, 'in_news1']],
        news: { tag: 'LIVE', head: 'Students collapse at colleges across the city', sub: 'Police link cases to free drink "Smriti Plus". 41 campuses affected.' },
        cast: [...walkers(18, [184, H, -131], [208, H, -158], 10, 61, { speed: 3.1, clip: 'runM', run: true }), ...walkers(14, [176, H, -128.5], [204, H, -150], 6, 83, { speed: 2.6, clip: 'zRunB', infected: 0.8, body: 'z_tee' })] },
      { d: 6.6, a: { p: [186.5, H + 1.6, -134.2], l: [168, H + 1.4, -128.3], f: 54 }, b: { p: [188.5, H + 1.4, -131.8], l: [168, H + 1.4, -128.6], f: 60 }, tod: 0.07, shake: 1, cut: true, tidy: true, gate: [0.7, 0.7], say: [[2.7, 'in_news2']],
        news: { tag: 'VIEWER VIDEO', head: '"They got up again"', sub: 'Stay indoors. Do not approach anyone who is confused or thirsty.' },
        cast: [...[0, 1, 2, 3].map((i): CastDef => ({ body: i % 2 ? 'm' : 'f', at: [171.5 + i * 1.3, H, -130.4 + (i % 3) * 1.1], to: [192, H, -136.6 + i * 0.9], speed: 3.5 - i * 0.12, clip: i % 2 ? 'runM' : 'runF', run: true, t0: i * 0.3, shirt: SHIRTS[i * 2 + 1], mood: [[0, 'afraid', 1]] })),
          ...['z_shirt', 'z_track', 'z_office', 'z_polo', 'z_denim', 'z_cardi'].map((b, i): CastDef => ({ body: b, at: [163 + (i % 3) * 1.6, H, -131 + i], to: [190, H, -138 + i * 0.6], speed: 2.9 + (i % 3) * 0.4, clip: i % 2 ? 'zRunA' : 'zRunC', infected: 0.9, run: true }))] },
      // ---- who is still making sense
      { d: 3.5, a: { p: [153.4, H + 1.5, -131.6], l: [163, H + 1.5, -127.6], f: 44 }, b: { p: [154.4, H + 1.5, -131.0], l: [163, H + 1.5, -127.6], f: 42 }, tod: 0.05, tidy: true, shake: 0.9, gate: [0.95, 0.45, 0.2, 3.3], sharp: [[0, 'manjunath']], say: [[0.1, 'in_lock']],
        cast: [{ id: 'manjunath', body: 'manjunath', at: [158.6, H, -127.3], yaw: 2.0, says: true, acts: [[0, 'angryM', 1]], mood: [[0, 'afraid', 0.5]], eyes: [[0, [170, H + 1.5, -129]]] },
          ...[0, 1, 2, 3, 4, 5, 6].map((i): CastDef => ({ body: i % 2 ? 'm' : 'f', at: [165.5 + i * 1.7, H, -130.8 + (i * 1.9) % 4.2], to: [146, H, -131.4 + (i % 4) * 0.9], speed: 3.3 + (i % 3) * 0.25, clip: i % 2 ? 'runM' : 'runF', run: true, t0: i * 0.37, shirt: SHIRTS[(i * 3 + 2) % 10], mood: [[0, 'afraid', 1]] })),
          ...['z_shirt', 'z_tee', 'z_office', 'z_polo', 'z_denim'].map((b, i): CastDef => ({ body: b, at: [186 + (i % 3) * 2, H, -132 + i * 1.3], to: [168.5, H, -131 + i * 1.3], speed: 2.3, clip: i % 2 ? 'zRunA' : 'zRunC', infected: 0.9, run: true }))] },
      { d: 2.5, a: { p: [157.1, H + 1.6, -127.2], l: [158.8, H + 1.5, -128.9], f: 33 }, b: { p: [157.2, H + 1.6, -127.3], l: [158.8, H + 1.5, -128.9], f: 31 }, tod: 0.05, tidy: true, shake: 0.8, gate: [0.45, 0.45], on: ['rahul', 0.2, 0.22], sharp: [[0, 'rahul']], say: [[0.15, 'in_sense']],
        cast: [{ id: 'rahul', body: 'rahul', at: [158.8, H, -128.9], yaw: -0.75, says: true, acts: [[0, 'afraidM', 1]], mood: [[0, 'afraid', 0.85]], eyes: [[0, 'manjunath']] }, { id: 'ananya', body: 'ananya', at: [159.7, H, -129.9], yaw: 1.2, acts: [[0, 'hearAfraidF']], mood: [[0, 'afraid', 0.6]], eyes: [[0, [168, H + 1.5, -129.5]], [1.3, 'rahul']] }, { id: 'manjunath', body: 'manjunath', at: [157.6, H, -126.3], yaw: 2.5 },
          ...[0, 1, 2].map((i): CastDef => ({ body: i % 2 ? 'm' : 'f', at: [164 + i * 2.4, H, -131.2 - i * 0.3], to: [144, H, -131.6], speed: 3.4, clip: i % 2 ? 'runM' : 'runF', run: true, t0: i * 0.5, shirt: SHIRTS[i + 4], mood: [[0, 'afraid', 1]] }))] },
      { d: 4.1, a: { p: [159.6, H + 1.62, -127.9], l: [157.6, H + 1.5, -126.3], f: 32 }, b: { p: [159.4, H + 1.6, -127.7], l: [157.6, H + 1.5, -126.3], f: 27 }, tod: 0.05, tidy: true, shake: 0.6, gate: [0.45, 0, 1.6, 1.9], on: ['manjunath', -0.16, 0.22], sharp: [[0, 'manjunath']], fade: [0, 0.5], say: [[0.35, 'in_twice']],
        cast: [{ id: 'manjunath', body: 'manjunath', at: [157.6, H, -126.3], yaw: 2.3, says: true, acts: [[0, 'idleM'], [0.6, 'angryM', 3]], mood: [[0, 'afraid', 0.5], [0.5, 'stern', 0.9], [3.1, 'worried', 0.5]], eyes: [[0, [159, H + 1.5, -128.9]], [2.4, [167, H + 1.5, -129]]] }, { id: 'rahul', body: 'rahul', at: [158.8, H, -128.9], yaw: -0.75 }] },
      // ---- six hours later: whoever is left
      { d: 4.6, a: { p: [150.9, H + 1.45, -130.9], l: [148.7, H + 1.4, -129.4], f: 34 }, b: { p: [150.9, H + 1.5, -126.7], l: [148.6, H + 1.42, -126.2], f: 34 }, tod: 0.05, fade: [0.9, 0], focus: 2.4, title: ['5:41 PM', 'Six hours later'], say: [[0.2, 'in_new']],
        cast: TEAM },
      { d: 4.6, a: { p: [145.2, H + 2.0, -127.3], l: [160, H + 1.7, -128.6], f: 46 }, b: { p: [136, H + 3.9, -126.8], l: [160, H + 1.9, -128.8], f: 54 }, tod: 0.05, fade: [0, 0.6],
        cast: TEAM },
    ],
    lines: [],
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
    shots: [
      // they come at us across the lawn, and then they do not
      { d: 3.5, a: { p: [107.6, 1.25, -60.6], l: [99, 1.25, -59.6], f: 40 }, b: { p: [107.0, 1.45, -60.5], l: [99, 1.35, -59.6], f: 37 }, shake: 0.35, focus: 3.8, key: 1.5,
        cast: BELL.map(([body, , z, x1, z1], i) => ({ body, at: [x1 - 7.2 - (i % 3) * 0.7, 0, z] as V3, to: [x1, 0, z1] as V3, speed: 3.9, clip: i % 2 ? 'zRunB' : 'zRunA', infected: 0.9, t0: i * 0.37 })) },
      // nobody moves. Then they turn round, one after the other, and go: not like hunters, like a class that is late
      { d: 4.1, a: { p: [108.3, 1.62, -57.2], l: [100.6, 1.3, -60.6], f: 40 }, b: { p: [108.6, 1.66, -57.0], l: [99.6, 1.3, -60.8], f: 40 }, focus: 6, key: 1.3,
        cast: BELL.map(([body, f, , x1, z1], i) => ({ body, at: [x1, 0, z1] as V3, to: [x1 - 12, 0, i === 2 ? z1 + 3 : z1 - 3 + (i % 3)] as V3, yaw: 1.5 + Math.sin(i * 3) * 0.3, go: 1.5 + ((i * 5) % 7) * 0.13, speed: 1.15, clip: f ? 'strollF' : 'strollM', infected: 0.9, t0: i * 0.9 })) },
      { d: 4.4, a: { p: [112.5, 2.0, -66.5], l: [97, 1.0, -58], f: 42 }, b: { p: [113.2, 4.2, -68], l: [96, 1.0, -58.5], f: 42 }, focus: 13,
        cast: Array.from({ length: 16 }, (_, i) => { const f = i % 3 === 1, x = 107.5 - ((i * 37) % 97) / 8, z = -50.5 - ((i * 53) % 89) / 6.2; return { body: ['z_tee', 'z_cardi', 'z_shirt', 'z_polo', 'z_denim', 'z_track', 'z_office'][i % 7], at: [x, 0, z] as V3, to: [x - 14, 0, z - 2] as V3, run: true, speed: 1.05 + (i % 4) * 0.08, clip: f ? 'strollF' : 'strollM', infected: 0.9, t0: i * 0.7 }; }) },
    ],
    lines: [[3.9, 'bell_why'], [6.6, 'bell_class']],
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
  // the end of the first evening: somebody was here before them, and there is water (sitDown in chapters.ts calls the cues)
  lounge: {
    live: true,
    shots: [{ d: 7, a: { p: lo(60.9, 1.9, -82.9), l: lo(70, 1.0, -80.3), f: 46 }, black: true }],
    lines: [],
    cues: {
      in: { d: 7, a: { p: lo(60.9, 1.75, -82.7), l: lo(70, 1.05, -80.4), f: 44 }, b: { p: lo(61.5, 1.6, -82.3), l: lo(70, 1.05, -80.4), f: 40 }, fade: [0.8, 0], key: 5, sharp: [[0, 'table'], [2.6, 'ananya']],
        cast: [
          { id: 'rahul', body: 'rahul', at: lo(78.6, 0, -81.9), to: lo(70.9, 0, -80.5), speed: 1.15, float: true, clip: 'slowM', mood: [[0, 'tired', 0.8]], eyes: [[0, null], [2.6, 'table']] },
          { id: 'ananya', body: 'ananya', at: lo(77.2, 0, -82.5), to: lo(68.9, 0, -81.9), speed: 1.2, float: true, clip: 'slowF', mood: [[0, 'tired', 0.6]], eyes: [[0, 'table'], [3.2, [63.2, LY + 0.3, -79.6]]] },
          { id: 'player', body: 'player', at: lo(80.0, 0, -82.6), to: lo(72.4, 0, -82.1), speed: 1.2, float: true, mood: [[0, 'tired', 0.5]] },
          { id: 'manjunath', body: 'manjunath', at: lo(81, 0, -81.6), to: lo(74.6, 0, -81.3), speed: 1.05, float: true, mood: [[0, 'stern', 0.4]] },
          L_TABLE({ mood: [[0, 'worried', 0.6], [2.4, 'calm']], eyes: [[0, 'rahul', 0.8]] }), L_HEAD(), L_PHONE({ acts: [[0, 'hairF']], holds: {}, eyes: [[0, 'ananya', 0.8]] }), L_SLEEP] },
      water: { d: 9, a: { p: lo(69.2, 1.55, -82.05), l: lo(70.9, 1.45, -80.5), f: 31 }, b: { p: lo(69.4, 1.53, -81.85), l: lo(70.9, 1.45, -80.5), f: 27 }, on: ['rahul', 0.14, 0.2], sharp: [[0, 'rahul']], key: 7, shake: 0.12,
        cast: [
          { id: 'rahul', body: 'rahul', at: lo(70.9, 0, -80.5), yaw: -2.1, float: true, says: true, acts: [[0, 'drink', 3.3], [2.7, 'idleM', 1, 0.9]], holds: { R: 'bottle' }, mood: [[0, 'tired', 0.7], [3.0, 'calm', 0.6], [5.4, 'smile', 0.55, 0.9]], eyes: [[0, null], [2.9, [70.55, LY + 1.05, -80.85], 0.7], [5.0, 'ananya', 0.5]] },
          { id: 'ananya', body: 'ananya', at: lo(69.75, 0, -80.1), yaw: 1.9, float: true, acts: [[0, 'listen']], mood: [[0, 'worried', 0.5]], eyes: [[0, 'rahul']] }] },
      gate: { d: 6, a: { p: lo(82.15, 1.56, -83.5), l: lo(81.1, 1.5, -82.35), f: 34 }, b: { p: lo(82.1, 1.55, -83.4), l: lo(81.1, 1.5, -82.35), f: 30 }, on: ['manjunath', -0.16, 0.2], sharp: [[0, 'manjunath']], key: 8, shake: 0.1,
        cast: [{ id: 'manjunath', body: 'manjunath', at: lo(81.1, 0, -82.35), yaw: 1.75, float: true, says: true, acts: [[0, 'idleM', 3]], mood: [[0, 'tired', 0.7], [2.2, 'sad', 0.45, 1.2]], eyes: [[0, [165, LY - 4, -128], 0.5], [2.6, [84, LY + 0.9, -83.5], 0.6], [4.2, [165, LY - 4, -128], 0.5]] }, ...L_TWO] },
      out: { d: 7, a: { p: lo(86.6, 1.7, -84.4), l: lo(81.2, 1.35, -82.3), f: 32 }, b: { p: lo(96, 3.6, -88.5), l: lo(80.4, 1.0, -81.4), f: 36 }, fade: [0, 1.0], focus: 9,
        cast: [{ id: 'manjunath', body: 'manjunath', at: lo(81.1, 0, -82.35), yaw: 1.75, float: true, acts: [[0, 'idleM', 7]], mood: [[0, 'tired', 0.7]], eyes: [[0, [165, LY - 4, -128], 0.5]] },
          { body: 'rahul', at: lo(71.6, 0, -80.4), yaw: 1, float: true }, { body: 'ananya', at: lo(72.6, 0, -81.2), yaw: -0.9, float: true, acts: [[0, 'talkF']] }, { body: 'player', at: lo(74.4, 0, -81.4), yaw: -1.4, float: true }] },
    },
  },
  // the current is back: somebody gets through to her mother
  lights: {
    live: true,
    shots: [{ d: 4, a: { p: lo(66, 1.1, -81.3), l: lo(67.4, 0.9, -79.6), f: 34 }, black: true }],
    lines: [],
    cues: {
      phones: { d: 4.2, a: { p: lo(66.75, 1.24, -81.8), l: lo(67.2, 0.96, -79.9), f: 36 }, b: { p: lo(66.6, 1.16, -81.55), l: lo(67.2, 0.97, -79.9), f: 33 }, fade: [0.6, 0], key: 5, focus: 1.5,
        cast: [L_TABLE({ mood: [[0, 'tired', 0.4], [1.6, 'smile', 0.7]], eyes: [[0, [67.2, LY + 0.8, -80.3], 0.9]] }), L_HEAD({ acts: [[0, 'sitTableM', 2], [1.5, 'sitTableF2', 1, 0.9]], mood: [[0, 'tired'], [1.9, 'surprised', 0.5]], eyes: [[1.4, [67.2, LY + 0.8, -80.3], 0.9]] }),
          { id: 'rahul', body: 'rahul', at: lo(67.5, 0, -78.75), yaw: Math.PI, float: true, acts: [[0, 'waitM']], mood: [[0, 'smile', 0.5]], eyes: [[0, [67.2, LY + 0.8, -80.3], 0.8]] }] },
      amma: { d: 8, a: { p: lo(62.4, 1.5, -77.75), l: lo(60.5, 1.42, -78.1), f: 31 }, b: { p: lo(62.2, 1.49, -77.8), l: lo(60.5, 1.42, -78.1), f: 26 }, on: ['amma', -0.12, 0.2], sharp: [[0, 'amma']], key: 5, shake: 0.12,
        cast: [L_PHONE({ says: true, mood: [[0, 'afraid', 0.5], [1.1, 'smile', 0.5, 0.5], [3.4, 'sad', 0.8, 1.1], [5.2, 'smile', 0.45, 1.2]], eyes: [[0, null], [1.0, [63, LY + 1.2, -78], 0.4], [3.3, [61.6, LY + 0.5, -78.6], 0.7]] })] },
      near: { d: 4, a: { p: lo(66.4, 1.5, -82.5), l: lo(65.2, 1.42, -81.4), f: 30 }, b: { p: lo(66.3, 1.5, -82.35), l: lo(65.2, 1.42, -81.4), f: 27 }, on: ['ananya', 0.14, 0.2], sharp: [[0, 'ananya']], key: 5, shake: 0.12,
        cast: [{ id: 'ananya', body: 'ananya', at: lo(65.2, 0, -81.4), yaw: 2.2, float: true, acts: [[0, 'noteF', 2]], holds: { R: 'phone' }, mood: [[0, 'sad', 0.5], [2.1, 'smile', 0.35, 1.2]], eyes: [[0, [60.5, LY + 1.5, -78.1], 0.5], [1.9, [65.6, LY + 1.05, -81.8], 0.8]] }, L_SLEEP, L_PHONE()] },
      out: { d: 6.5, a: { p: lo(88.6, 2.4, -86), l: lo(79.5, 1.2, -81), f: 34 }, b: { p: lo(97, 4.2, -89.5), l: lo(80.4, 1.0, -81.4), f: 38 }, fade: [0, 0.8], sharp: [[0, 'manjunath']],
        cast: [...L_TWO, L_TABLE(), L_HEAD(), { body: 'manjunath', at: lo(80.9, 0, -82.6), yaw: 1.7, float: true }, { body: 'rahul', at: lo(73.4, 0, -81), yaw: 1, float: true, acts: [[0, 'talkM']] }, { body: 'player', at: lo(74.5, 0, -80.5), yaw: -2.2, float: true }, { body: 'ananya', at: lo(75.0, 0, -81.5), yaw: -1.2, float: true, acts: [[0, 'laughF']] }] },
    },
  },
  // the last night: she has begun to repeat herself (oneDose in chapters.ts calls the cues)
  night: {
    live: true,
    shots: [{ d: 4, a: { p: lo(66, 1.3, -81.3), l: lo(67.4, 1.1, -79.3), f: 34 }, black: true }],
    lines: [],
    cues: {
      ask: { d: 9, a: { p: lo(66.3, 1.32, -81.25), l: lo(67.4, 1.12, -79.13), f: 34 }, b: { p: lo(66.55, 1.28, -80.95), l: lo(67.4, 1.14, -79.13), f: 28 }, on: ['ananya', -0.1, 0.16], sharp: [[0, 'ananya']], key: 4, shake: 0.1, props: RADIO, cast: NIGHT },
      // ten past eight, the same morning
      flash: { d: 2.3, set: 'booth', a: { p: bo(0.72, 0.97, 1.12), l: bo(0.16, 0.9, 0.3), f: 31 }, b: { p: bo(0.69, 0.96, 1.08), l: bo(0.17, 0.89, 0.3), f: 29 }, tod: 1, power: 1, focus: 0.68, key: 3.2, lights: DAY_BOOTH, props: [{ kit: 'dress', item: 'can', at: bo(0.34, 0.76, 0.56), yaw: 3.6 }],
        cast: [{ ...MEERA, gaze: [[0, 1, 0.3]], mood: [[0, 'smile', 0.9], [1.1, 'laugh', 0.5]], eyes: [[0, bo(0.5, 1.15, 0.95), 0], [1.3, bo(0.34, 0.85, 0.56), 0]] }] },
      ten: { d: 6, set: 'booth', a: { p: bo(0.6, 1.14, 0.9), l: bo(-0.02, 1.04, 0.1), f: 34 }, b: { p: bo(0.52, 1.13, 0.86), l: bo(-0.02, 1.05, 0.1), f: 30 }, tod: 1, power: 1, sharp: [[0, 'meera']], key: 2.2, lights: BOOTH_LIGHTS,
        cast: [{ ...MEERA, says: true, gaze: [[0, 0.5, 0.1], [0.8, 0.95, 0.25], [4, 0.85, 0.05]], mood: [[0, 'calm'], [2.2, 'sad', 0.4, 1.2]], eyes: [[0, bo(0.1, 0.8, 0.6), 0], [0.9, bo(0.5, 1.1, 1.0), 0]] }] },
      wall: { d: 5, set: 'booth', a: { p: bo(-0.3, 1.42, 0.66), l: bo(-0.34, 1.44, 1.44), f: 46 }, b: { p: bo(0.2, 1.43, 0.72), l: bo(0.24, 1.44, 1.44), f: 44 }, tod: 1, power: 1, focus: 0.74, lights: BOOTH_LIGHTS },
      show: { d: 11, set: 'booth', a: { p: bo(0.3, 1.16, 1.12), l: bo(0.0, 1.03, 0.08), f: 34 }, b: { p: bo(0.24, 1.13, 0.98), l: bo(0.0, 1.05, 0.08), f: 25 }, tod: 1, power: 1, sharp: [[0, 'meera']], key: 2.4, lights: BOOTH_LIGHTS,
        cast: [{ ...MEERA, says: true, gaze: [[0, 0.8, 0.1], [2.5, 0.95, 0.18], [6.2, 0.7, 0], [8, 0.95, 0.12]], mood: [[0, 'sad', 0.5], [3.4, 'smile', 0.3, 1.4], [5.6, 'sad', 0.9, 1.4]], eyes: [[0, bo(0.28, 1.15, 1.1), 0], [6, bo(0.1, 0.85, 0.7), 0], [7.8, bo(0.26, 1.15, 1.1), 0]] }] },
      faces: { d: 4.5, a: { p: lo(66.25, 1.52, -80.5), l: lo(66.75, 1.4, -78.3), f: 27 }, b: { p: lo(66.9, 1.52, -80.6), l: lo(68.45, 1.42, -78.35), f: 27 }, key: 4, sharp: [[0, 'rahul'], [1.5, 'manjunath']], shake: 0.1, props: RADIO, cast: NIGHT },
      vial: { d: 7.5, a: { p: lo(66.96, 0.9, -79.2), l: lo(67.49, 0.8, -79.575), f: 21 }, b: { p: lo(67.0, 0.875, -79.22), l: lo(67.488, 0.796, -79.57), f: 17 }, key: 2, focus: 0.62, props: [...RADIO, { kit: 'made', item: 'vial', at: lo(67.475, 0.765, -79.565), yaw: -0.95 }], cast: NIGHT },
      think: { d: 9, a: { p: lo(68.9, 1.5, -81.3), l: lo(67.3, 1.3, -78.6), f: 42 }, b: { p: lo(69.6, 1.75, -82.2), l: lo(67.3, 1.2, -78.6), f: 42 }, key: 5, sharp: [[0, 'ananya']], props: [...RADIO, { kit: 'made', item: 'vial', at: lo(67.475, 0.765, -79.565), yaw: -0.95 }], cast: NIGHT },
    },
  },
  // nineteen days later: the same gate in the same light, and as little as possible (theMorningAfter in chapters.ts calls the cues)
  after: {
    shots: [{ d: 4, a: { p: [149, H + 4.6, -135.5], l: [168, H + 2.4, -127.5], f: 42 }, black: true }],
    lines: [],
    cues: {
      gate: { d: 8, a: { p: [149, H + 4.6, -135.5], l: [168, H + 2.4, -127.5], f: 42 }, b: { p: [150.4, H + 3.7, -134.3], l: [167.6, H + 2.1, -127.6], f: 42 }, tod: 0, morning: true, gate: [1, 1], fade: [2.2, 0], title: ['Nineteen days later', '8:02 AM'],
        cast: [...stream(4, [178, H, -129.3], [150, H, -129.4], 5, 5), MANJU({ acts: [[0, 'noteM']] }), JEANS({ at: [168.5, H, -128.6], to: [159.1, H, -127.1], speed: 1.05 })] },
      boy: { d: 5, a: { p: [156.75, H + 1.6, -127.25], l: [158, H + 1.5, -126], f: 25 }, b: { p: [156.8, H + 1.6, -127.2], l: [158, H + 1.5, -126], f: 23.5 }, tod: 0, morning: true, gate: [1, 1], on: ['jeans', -0.12, 0.28], sharp: [[0, 'jeans']], shake: 0.12,
        cast: [MANJU({ eyes: [[0, 'jeans']] }), JEANS({ says: true, holds: { R: 'card' }, mood: [[0, 'worried', 0.35], [1.5, 'smile', 0.5, 0.9]], eyes: [[0, [158.4, H + 1.1, -126.5], 0.5], [0.7, 'manjunath']] }), ...stream(2, [190, H, -129.8], [150, H, -129.6], 2.4, 53)] },
      guard: { d: 9, a: { p: [156.35, H + 1.6, -127.9], l: [158, H + 1.5, -126], f: 22 }, b: { p: [156.45, H + 1.6, -127.8], l: [158, H + 1.5, -126], f: 19 }, tod: 0, morning: true, gate: [1, 1], on: ['manjunath', 0.16, 0.24], sharp: [[0, 'manjunath']], shake: 0.1,
        cast: [MANJU({ says: true, mood: [[0, 'stern', 0.45]], eyes: [[0, 'jeans']] }), JEANS({ holds: { R: 'card' }, eyes: [[0, 'manjunath']] }), ...stream(2, [190, H, -129.8], [150, H, -129.6], 2.4, 67)] },
      once: { d: 9, a: { p: [156.45, H + 1.6, -127.8], l: [158, H + 1.5, -126], f: 19.5 }, b: { p: [156.5, H + 1.6, -127.7], l: [158, H + 1.5, -126], f: 18 }, tod: 0, morning: true, gate: [1, 1], on: ['manjunath', 0.16, 0.24], sharp: [[0, 'manjunath']], shake: 0.1,
        cast: [MANJU({ says: true, mood: [[0, 'stern', 0.35], [1.0, 'sad', 0.35, 1.0], [2.4, 'smile', 0.4, 1.3]], eyes: [[0, 'jeans'], [3.6, [150, H + 1.4, -129], 0.5]] }), JEANS({ holds: { R: 'card' }, eyes: [[0, 'manjunath']] }), ...stream(2, [190, H, -129.8], [150, H, -129.6], 2.4, 67)] },
      in: { d: 13, a: { p: [161.2, H + 1.75, -127.2], l: [146, H + 1.6, -129], f: 38 }, b: { p: [162.6, H + 6.6, -127.6], l: [128, H + 2.6, -130], f: 41 }, tod: 0, morning: true, gate: [1, 1], fade: [0, 2.6],
        cast: [MANJU({ yaw: -2.3, acts: [[0, 'noteM', 1]], eyes: [[0, 'jeans', 0.7], [3, null]] }), JEANS({ at: [157.2, H, -128.2], to: [120, H, -129.6], speed: 1.25 }), ...stream(3, [150, H, -129], [110, H, -130], 4, 11)] },
    },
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
      irfan: inBus([0.12, 1.28, 0.57], [-0.88, 1.06, -0.46], 36, [0.1, 1.27, 0.52], [-0.88, 1.06, -0.46], 33),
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
for (const s of Object.values(SCENES)) { let t = 0; for (const q of s.shots) { for (const [a, id] of q.say ?? []) s.lines.push([+(t + a).toFixed(2), id]); t += q.d; } s.lines.sort((a, b) => a[0] - b[0]); }
export const sceneLength = (id: string): number => SCENES[id]?.shots.reduce((n, s) => n + s.d, 0) ?? 0;
