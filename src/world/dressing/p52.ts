import { GJB_P52 as R } from '../layout';
import { Box3, Vector3 } from 'three';
import type { PutOpts, Room } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
/** G+1 from the exam centre's corridor to the lobby, and the strip before its door in the meeting rooms; the side entrance under it, from whose stairs one looks in */
export const ROOM: Room = { id: 'p52', boxes: [box(20, R.y - 0.4, -113, 60, R.y + 4.3, -84), box(60, R.y - 0.4, -98.5, 69, R.y + 4.3, -91), box(20, R.y - 3.6, -113, 36, R.y - 0.4, -103.5), box(46, R.y - 3.6, -113, 59, R.y - 0.4, -103.5)] };

/** the modelled furniture standing in it hides with the rest (dress.ts) */
export const inP52 = (x: number, y: number, z: number): boolean => y > R.y - 0.2 && y < R.top + 0.3 && [R.room, R.nook, R.bay, R.bridge].some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

/**
 * PESU 52 (gjb/pesu52.ts): a 52-hour hackathon that stopped somewhere in its last night. Screens still on, cans, cables, blankets under the
 * tables and in the nook, a cooler that still hums, a barricade that was begun at the stair to the exam centre. Gangways stay free.
 */
export function pesu52(s: Stage): void { s.d.room = ROOM; room(s); s.d.room = null; }
function room(s: Stage): void {
  const Y = R.y + 0.012, T = R.y + 0.755, B = R.y + 1.065;
  const q = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { y: Y, ...o }), t = (n: string, x: number, z: number, yaw = 0, y = T) => s.put(n, x, z, yaw, { y, solid: false });
  // the two long tables: people face each other over them (north side looks +z)
  for (const [n, x, z, y] of [['laptop', 36.75, -101.36, 0.1], ['laptop', 39.0, -101.4, 0.3], ['laptop', 41.3, -101.36, -0.15], ['laptop', 36.8, -100.62, PI], ['laptop', 38.1, -100.66, PI - 0.3], ['laptop', 42.5, -100.6, PI + 0.2],
    ['laptop', 36.7, -96.95, 0.2], ['laptop', 39.05, -96.98, -0.2], ['laptop', 42.5, -96.95, 0.1], ['laptop', 39.1, -96.22, PI + 0.3], ['laptop', 41.5, -96.25, PI - 0.1]] as [string, number, number, number][]) t(n, x, z, n === 'laptop' ? y + PI : y);
  for (const [n, x, z, y] of [['books', 40.2, -101.3, 0.4], ['phones', 39.2, -100.75, 0.2], ['bottle', 41.6, -100.72, 0], ['bottle', 37.4, -96.5, 0], ['books', 38.0, -96.3, 1.2], ['plates', 40.4, -96.4, 0.3], ['toolbox', 41.4, -96.95, 0.2]] as [string, number, number, number][]) t(n, x, z, y);
  for (const [x, z, n] of [[40.9, -101.1, 3], [37.4, -100.9, 2], [38.5, -96.7, 3], [42.0, -96.5, 2]]) s.cans(x, z, 0.28, n, T + 0.004);
  // under and beside them
  q('backpack', 37.3, -99.85, 0.4); q('backpack', 41.2, -102.35, 2.1); q('backpack', 38.7, -95.1, 1.0); q('cable', 43.9, -101.6, 0.3, { solid: false }); q('cable', 44.0, -96.1, 1.4, { solid: false }); s.papers(39.8, -98.8, 1.6, 7, Y); s.cans(43.0, -99.0, 0.8, 4, Y); q('trashcan', 44.6, -98.9, 0.2);
  // high tables: what there was to eat and drink
  t('plates', 45.7, -94.7, 0.2, B); t('laptop', 46.5, -94.75, 2.6, B); s.cans(46.9, -94.5, 0.25, 3, B + 0.004); t('jug', 45.7, -102.1, 0.2, B); t('cans', 46.6, -101.95, 0.4, B);
  q('visicooler', 53.3, -98.7, -H); q('carton', 53.2, -102.3, 0.2); q('carton', 53.25, -101.7, 1.5); q('watercan', 52.3, -92.1, 0.4); q('trashbag', 51.5, -91.95, 0.9); q('trashbag', 50.9, -92.3, 2.0); s.cans(52.2, -93.3, 0.7, 5, Y);
  // the bay: models on the shelf, a low table, somebody's night camp
  t('toolbox', 50.6, -107.8, 0.1, R.y + 0.815); t('microscope', 51.3, -107.8, 2.9, R.y + 0.815); t('carton', 53.3, -107.85, 0.2, R.y + 0.815); t('laptop', 51.4, -106.0, 0.5, R.y + 0.375); q('blankets', 48.2, -104.3, 0.3); q('bottle', 48.9, -103.8);
  // the desk, the nook, the lockers
  t('clipboard', 27.3, -100.8, H + 0.2, R.y + 1.045); t('phones', 27.5, -102.2, 0.4, R.y + 1.045); q('mattress', 26.6, -104.9, 0.05); q('blankets', 26.6, -105.1, 0.6); q('shoe', 27.5, -104.1, 0.4); q('backpack', 27.7, -105.4, 1.1); s.belongings(31.2, -103.9, 0.9, 4, Y); s.papers(30.5, -99.2, 1.4, 6, Y); q('clothes', 29.1, -92.6, 0.5);
  q('whiteboard', 31.6, -98.2, H + 0.25);
  // begun and not finished: a barricade before the stair to the exam centre (one walks round its east end), a trail past it
  q('table', 25.9, -100.6, H + 0.1); q('chair', 25.6, -99.2, 0.8); q('carton', 26.0, -98.5, 0.3);
  s.trail([[24.0, -102.6], [24.4, -98.2], [27.6, -96.4], [32.6, -94.1], [35.4, -94.2]], 0.7, Y + 0.004); s.body('blanket', 35.6, -92.6, 0.1, Y + 0.004); s.body('sheet', 55.9, -96.3, H, Y + 0.004); s.lantern(50.9, -105.0, Y);
}
