import type { CastDef } from '../sim/campaign/scenes';
import { CAMPAIGN_SPOTS } from '../sim/campaign/spots';
import { TERRAIN } from '../world/layout';

type V3 = [number, number, number];

/** Behind the title: slow moves over the campus. Whoever is in them does what they have done most, over and over. */
export interface TitleShot {
  a: V3; b: V3; at: V3; fov: number; tod: number; cast: CastDef[];
  /** the clock of the cast against the clock: below 1 they are tired */
  pace?: number;
  /** a lamp over them (candela), and where */
  lamp?: [V3, number, number];
}
const H = TERRAIN.h, Q = 6, L = CAMPAIGN_SPOTS.loungeSpots.ammo.pos[1];
const lo = (x: number, h: number, z: number): V3 => [x, L + h, z];

/** the dance group of the fest, still at it */
const DANCERS: CastDef[] = ([[35.4, -58.4, 'z_cardi'], [37.2, -57.9, 'z_denim'], [39.0, -58.4, 'z_shirt'], [34.6, -60.3, 'z_tee'], [36.3, -60.1, 'z_polo'], [38.1, -60.1, 'z_track'], [39.8, -60.3, 'z_office']] as [number, number, string][])
  .map(([x, z, body], i) => ({ body, at: [x, Q, z], yaw: 0.05 + Math.sin(i * 5) * 0.2, float: true, infected: 0.85, t0: i * 0.13, acts: [[0, 'danceF', 2 + Math.sin(i * 7) * 0.25]] }));

export const TITLE: TitleShot[] = [
  // the gate from the road: nobody has told them the gate is shut
  { a: [183.5, H + 1.5, -133.6], b: [175.6, H + 1.6, -131.0], at: [163, H + 2.5, -124.6], fov: 44, tod: 0.35,
    cast: ([[163.4, -132.3, 'z_shirt', 'zIdleA'], [162.6, -130.9, 'z_denim', 'zIdleB'], [163.9, -129.7, 'z_office', 'zIdleA'], [161.2, -128.9, 'z_tee', 'zIdleB'], [163.2, -127.6, 'z_cardi', 'zIdleA'], [159.5, -131.8, 'z_polo', 'zIdleB'], [158.4, -127.2, 'z_track', 'zIdleA'], [163.6, -125.6, 'z_polo', 'zIdleB']] as [number, number, string, string][])
      .map(([x, z, body, clip], i) => ({ body, at: [x, H, z], yaw: Math.PI / 2 + Math.sin(i * 3) * 0.4, clip, infected: 0.9, t0: i * 1.3 })) },
  // day two of the fest
  { a: [44.6, Q + 1.25, -53.0], b: [41.6, Q + 1.45, -51.9], at: [34.4, Q + 1.25, -56.6], fov: 42, tod: 0.42, cast: DANCERS, pace: 0.8, lamp: [[37.2, Q + 5.2, -57.2], 90, 12] },
  // somebody has a class at nine
  { a: [133, H + 1.7, -125.4], b: [127.5, H + 1.85, -125.8], at: [90, 9.2, -117], fov: 52, tod: 0.32,
    cast: [{ body: 'z_tee', at: [122.5, H, -126.4], to: [70, H, -124.6], speed: 0.42, clip: 'zWalkA', infected: 0.9, run: true }, { body: 'z_denim', at: [111, H, -128.4], to: [70, H, -126.5], speed: 0.36, clip: 'zWalkB', infected: 0.9, run: true, t0: 2 }, { body: 'z_office', at: [104, H, -124.4], yaw: 2.2, clip: 'zIdleB', infected: 0.9 }] },
  // the one warm room
  { a: [95.5, L + 3.0, -89.4], b: [90.2, L + 1.95, -87.2], at: [79.6, L + 1.3, -79.9], fov: 30, tod: 0.5, lamp: [[80.1, L + 2.3, -81.2], 34, 7],
    cast: [{ body: 'manjunath', at: lo(81.1, 0, -82.8), yaw: 1.5, float: true, acts: [[0, 'idleM', 7]] }, { body: 'rahul', at: lo(80.9, 0, -81.6), yaw: 2.5, float: true, t0: 1, acts: [[0, 'talkM', 1]] }] },
];
