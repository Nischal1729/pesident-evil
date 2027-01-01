import { GJB_AUDI as A } from '../layout';
import { Box3, Vector3 } from 'three';
import type { PutOpts, Room } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
/** the rooms themselves, the gallery before the way in, the yard before the shutter, the foyer round the stair */
const ROOM: Room = { id: 'audi', boxes: [box(16, -1, -36, 60, 5.8, 46), box(8, -1, 42, 42, 6, 66), box(44, 5.7, -10, 66, 9.5, 2)] };

/**
 * Audi 1A and the lobby of the small halls (gjb/audi.ts): a revision class that nobody left. Bags and books on the seats, a last
 * slide still up, a trail to the side door; in the lobby somebody has pushed furniture against the doors of 2A and 2B, from outside.
 * Places in the hall are [s, t] in its frame, heights above the road. Aisles, doors, steps and the middle of the corridor stay free.
 */
export function audi(s: Stage): void { s.d.room = ROOM; rooms(s); s.d.room = null; }
function rooms(s: Stage): void {
  const e = 0.004, ST = 0.854, MID = A.mid, row = (k: number): [number, number] => (k < A.front.n ? [A.front.t + k * A.front.d + 0.5, A.front.rise * (k + 1)] : [A.rear.t + (k - A.front.n) * A.rear.d + 0.5, MID + A.rear.rise * (k - A.front.n + 1)]);
  const p = (n: string, a: number, t: number, h: number, yaw = 0, o: PutOpts = {}) => s.put(n, A.cx - a, A.edge - t, yaw, { y: h + e, ...o }), q = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { y: 0.04, ...o });
  const near = (f: 'papers' | 'belongings' | 'cans', a: number, t: number, h: number, r: number, n: number) => s[f](A.cx - a, A.edge - t, r, n, h + e);
  // left on the seats
  for (const [n, a, k, y] of [['backpack', -2.8, 0, 0.2], ['books', 1.12, 1, 0.5], ['bottle', 3.92, 1, 0], ['backpack', 5.04, 3, -0.3], ['books', -5.04, 4, 0.1], ['backpack', 0.56, 5, 0.3], ['clothes', -3.36, 7, 0.9], ['books', 2.24, 8, -0.2], ['backpack', -1.12, 10, 0.1], ['books', 4.48, 12, 0.3], ['backpack', 1.68, 15, -0.2], ['books', -3.92, 17, 0.2], ['bottle', 0, 19, 0]] as const) { const [t, h] = row(k); p(n, a, t, h + 0.46, y, { solid: false, force: true }); }
  // floor before the stage, cross aisle: handouts, a trail out to the corridor
  near('papers', -1.5, 1.5, 0.036, 2.2, 8); near('papers', 4.4, 2.1, 0.036, 1.2, 4); near('belongings', -6.9, 1.9, 0.036, 0.8, 3); near('papers', -2.0, 16.3, MID, 1.8, 6); near('papers', 5.2, 16.4, MID, 1.0, 3); near('cans', 2.9, 16.0, MID, 0.7, 3);
  s.trail([[A.cx - 1.6, A.edge - 2.0], [A.cx - 4.6, A.edge - 2.3], [A.cx - 7.6, A.edge - 2.35], [22.8, A.edge - 2.3], [22.3, 23.4]], 0.7, 0.041); s.body('sheet', 21.7, 24.9, 0.1, 0.041);
  // the stage: last slide, last flask of tea
  p('laptop', -4.9, -2.0, ST + 0.55, PI + 0.2, { solid: false }); p('backpack', -5.5, -1.3, ST, 0.5); p('books', -4.5, -1.35, ST, 0.2, { solid: false }); near('papers', 1.6, -2.6, ST, 1.8, 6); p('stool', 3.2, -4.6, ST, 0.4); p('speaker', -6.3, -5.5, ST, 0.3); p('cable', -3.0, -5.3, ST, 0.5, { solid: false }); p('mattress', 5.2, -5.5, ST, 0.06, { solid: false }); p('blankets', 5.9, -5.4, ST + 0.14, 0.4);
  // upper walkway
  near('papers', 3.0, 27.0, A.up, 1.4, 4); p('watercan', -0.6, 27.6, A.up, 0.2);

  // lobby: a list on the desk, a queue that broke up, the doors of 2A and 2B held shut from this side
  q('clipboard', 52.0, -12.55, 0.3, { y: 0.785, solid: false }); q('bottle', 53.2, -12.5, 0, { y: 0.785, solid: false }); q('chair', 52.5, -11.5, PI + 0.3); s.papers(51.2, -14.4, 1.6, 6, 0.04); s.belongings(46.6, -15.4, 1.3, 5, 0.04);
  q('barricade_pile', 56.7, -13.8, H, { solid: 'box' }); q('table', 48.6, -16.3, 0.05); q('booklets', 48.4, -16.3, 0.2, { y: 0.79, solid: false }); q('carton', 49.0, -11.3, 0.4); q('carton', 49.7, -10.7, 1.1); s.cans(40.0, -15.6, 0.8, 3, 0.04); s.papers(33.0, -15.6, 2.0, 6, 0.04); q('standee', 25.6, -16.3, 0.1, { solid: 'box' }); q('trashcan', 20.3, -16.3); q('wheelchair', 46.4, -10.6, 2.4);
  s.body('blanket', 26.0, -10.5, H, 0.041); s.papers(40.6, -7.9, 1.2, 4, A.up + e);
  // the way to the courts, the service corridor: things along one wall
  q('cricket', 22.2, -19.0, 0.1); q('handtruck', 21.5, 4.4, H); q('carton', 21.4, 5.6, 0.1); q('cardbox', 21.45, 6.3, 0.5); q('bucket', 23.9, 12.6); q('wetfloor', 23.6, 9.4, 0.5); q('chair', 21.5, 29.2, H); q('chair', 21.5, 29.9, H + 0.2); q('carton', 21.5, 32.9, 0.2); q('carton', 21.45, 33.6, 0.1); q('carton_open', 21.5, 33.0, 0.6, { y: 0.366, solid: false }); s.papers(22.8, 36.0, 1.1, 4, 0.04); q('trolley', 23.8, 39.4, 0.1);
}
