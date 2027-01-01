import { GJB_P52 as R } from '../layout';
import { Box3, Vector3 } from 'three';
import type { PutOpts, Room } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
/** G+1 from the exam centre's corridor to the lobby, and the strip before its door in the meeting rooms; the side entrance under it, from whose stairs one looks in */
export const ROOM: Room = { id: 'p52', boxes: [box(20, R.y - 0.4, -113, 52, R.y + 4.3, -89), box(52, R.y - 0.4, -113, 60, R.y + 4.3, -76.1), box(60, R.y - 0.4, -98.5, 69, R.y + 4.3, -91), box(60, R.y - 0.4, -91, 63.2, R.y + 4.3, -76.1), box(11, R.y - 0.4, -104, 20, R.y + 4.3, -82.6), box(20, R.y - 3.6, -113, 36, R.y - 0.4, -103.5), box(46, R.y - 3.6, -113, 59, R.y - 0.4, -103.5)] };

/** the modelled furniture standing in it hides with the rest (dress.ts) */
export const inP52 = (x: number, y: number, z: number): boolean => y > R.y - 0.2 && y < R.top + 0.3 && [R.room, R.booths, R.nook, R.bay, R.link, R.hall].some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

/** The six meeting rooms and the chairs in their aisle (gjb/meetings.ts): seen from the lobby and its stairs, from the aisle's two south doors, from the garden close before the glass */
export const MEET: Room = { id: 'meet', boxes: [box(52, R.y - 3, -124, 102, R.y + 5, -84)] };
export const inMeet = (x: number, y: number, z: number): boolean => y > R.y - 0.2 && y < R.y + 3.4 && x > 59 && x < 73 && z > -106.5 && z < -91.1;

/**
 * PESU 52 (gjb/pesu52.ts): a 52-hour hackathon that stopped somewhere in its last night. Screens still on, cans, cables, blankets under the
 * tables and in the nook, a cooler that still hums, a barricade that was begun at the door to the exam foyer. Gangways stay free.
 */
export function pesu52(s: Stage): void { s.d.room = ROOM; room(s); s.d.room = null; }
function room(s: Stage): void {
  const Y = R.y + 0.014, T = R.y + 0.76, C = R.y + 1.046, W = R.y + 0.821;
  const q = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { y: Y, ...o }), t = (n: string, x: number, z: number, yaw = 0, y = T) => s.put(n, x, z, yaw, { y, solid: false });
  /** on table i: `u` along it from its middle, `v` across (+ = towards its east, or south, side) */
  const at = (i: number, u: number, v: number): [number, number] => { const [x, z, a] = R.tables[i]; return a ? [x + u, z + v] : [x + v, z + u]; }, on = (n: string, i: number, u: number, v: number, yaw: number) => t(n, ...at(i, u, v), yaw), cans = (i: number, u: number, v: number, n: number) => s.cans(...at(i, u, v), 0.24, n, T + 0.003);
  const lap = (i: number, k: number, e: number, j = 0) => on('laptop', i, k * 0.7, e * 0.27, (R.tables[i][2] ? (e > 0 ? 0 : PI) : e * H) + j);
  // at work until it stopped: laptops, cans, books, cables
  for (const [i, k, e, j] of [[0, 0, 1, 0.1], [1, -1, -1, 0.2], [2, 1, 1, -0.2], [3, 0, -1, 0.1], [3, 1, 1, 0.3], [4, -1, 1, -0.1], [4, 0, -1, 0.15], [5, 1, -1, 0], [6, 0, 1, -0.3], [7, -1, -1, 0.2], [9, 1, 1, 0.1], [10, 0, -1, -0.2], [10, -1, 1, 0.1], [11, 1, -1, 0.2], [12, 0, 1, 0], [12, -1, -1, -0.15], [13, 1, 1, 0.3], [14, 0, -1, 0.1], [15, -1, 1, 0], [16, 0, 1, 0.1], [17, 1, -1, 0.2], [18, 0, 1, -0.2], [19, 1, -1, 0.1], [20, -1, 1, 0.1], [21, 0, -1, 0], [22, 1, 1, 0.2], [24, 0, -1, -0.1], [26, -1, 1, 0.3], [27, 1, -1, 0]] as number[][]) lap(i, k, e, j);
  for (const [n, i, u, v, y] of [['books', 1, 0.5, 0.2, 0.4], ['phones', 3, -0.4, 0.3, 0.2], ['bottle', 4, 0.75, 0.1, 0], ['bottle', 11, -0.2, 0.25, 0], ['books', 12, 0.55, -0.25, 1.2], ['plates', 6, -0.6, -0.15, 0.3], ['toolbox', 14, 0.7, 0.1, 0.2], ['books', 17, -0.4, 0.2, 2.0], ['plates', 22, -0.3, -0.2, 0.9], ['clipboard', 26, 0.4, -0.1, 0.5], ['bottle', 20, 0.5, 0.2, 0], ['jug', 13, -0.5, -0.1, 0.4]] as [string, number, number, number, number][]) on(n, i, u, v, y);
  for (const [i, u, v, n] of [[2, -0.3, 0, 3], [5, -0.4, 0.15, 2], [10, 0.6, 0, 3], [15, 0.4, -0.1, 2], [19, -0.5, 0, 3], [24, 0.6, 0.15, 2]]) cans(i, u, v, n);
  // under and beside them
  q('backpack', 31.6, -102.1, 0.4); q('backpack', 41.6, -102.3, 2.1); q('backpack', 38.3, -96.4, 1.0); q('backpack', 55.6, -87.2, 0.6); q('cable', 35.0, -98.5, 0.3, { solid: false }); q('cable', 44.7, -97.6, 1.4, { solid: false }); s.papers(39.8, -99.3, 1.6, 7, Y); s.papers(55.4, -89.8, 1.5, 6, Y); s.cans(43.0, -99.4, 0.8, 4, Y); q('trashcan', 44.9, -102.2, 0.2);
  // what there was to eat and drink; the counter and the workbench
  q('visicooler', 53.5, -102.4, -H); q('carton', 53.4, -99.9, 0.2); q('watercan', 62.7, -92.0, 0.4); q('trashbag', 58.5, -96.8, 0.9); q('trashbag', 57.9, -97.0, 2.0); s.cans(53.0, -95.2, 0.7, 5, Y);
  t('clipboard', 60.9, -90.45, 0.2, C); t('phones', 61.3, -90.3, 1.4, C); t('toolbox', 62.75, -84.5, H + 0.1, W); t('microscope', 62.8, -82.5, -H, W); t('carton', 62.8, -82.0, 0.2, W);
  // somebody's night camp in the nook, one more in the small room that stands open
  q('mattress', 26.7, -105.3, 0.05); q('blankets', 26.7, -105.4, 0.6); q('shoe', 27.6, -104.2, 0.4); q('backpack', 27.8, -106.0, 1.1); s.belongings(31.0, -103.7, 0.8, 4, Y); s.papers(30.5, -99.2, 1.4, 6, Y); q('blankets', 30.3, -93.0, 0.3); q('clothes', 47.9, -94.4, 0.5);
  q('whiteboard', 31.9, -98.4, H + 0.25, { solid: { h: 1.9, l: 0.3 } });
  // begun and not finished: a barricade for the door to the exam foyer, still beside it; a trail through that door
  q('table', 23.55, -98.3, H + 0.05); q('chair', 24.5, -99.9, 0.8); q('carton', 23.4, -100.3, 0.3);
  s.trail([[20.6, -94.6], [22.9, -95.1], [25.6, -95.0], [28.6, -94.9], [32.0, -94.6]], 0.7, Y + 0.004); s.body('blanket', 40.6, -94.4, 0.1, Y + 0.004); s.body('sheet', 56.6, -95.9, H, Y + 0.004); s.lantern(50.7, -104.0, Y);
}
