import { GJB_GYM as R } from '../layout';
import { Box3, Vector3 } from 'three';
import type { PutOpts, Room } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new Box3(new Vector3(x0, y0, z0), new Vector3(x1, y1, z1));
/** both floors, and the foyer with its windows */
const ROOM: Room = { id: 'gym', boxes: [box(5, R.lo - 0.3, -107.6, 56, R.lo + 6.35, -87.5), box(22, R.y - 0.2, -97, 54, R.y + 3.25, -84)] };

/** The gym (gjb/gym.ts): left in the middle of the morning's first hour. Bags by the machines, bottles, one shoe on a treadmill; below a camp behind the lockers and a door held shut with everything heavy. */
export function gym(s: Stage): void { s.d.room = ROOM; room(s); s.d.room = null; }
function room(s: Stage): void {
  const Y = R.y + 0.016, L = R.lo + 0.016, up = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { y: Y, ...o }), low = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { y: L, ...o });
  // above: what people brought along
  up('duffel', 7.2, -92.3, 0.4); up('backpack', 8.1, -91.6, 1.2); up('duffel', 7.3, -90.8, 1.9); up('clothes', 8.9, -92.4, 0.5); up('bottle', 8.3, -92.6); up('slippers', 9.6, -91.5, 0.8);
  up('bottle', 12.9, -101.0); up('bottle', 26.9, -102.8); up('clothes', 29.3, -102.9, 1.1); up('shoe', 20.75, -105.9, 0.3, { y: R.y + 0.22, solid: false }); up('shoe', 23.0, -103.1, 2.2); up('phones', 24.9, -102.6, 0.2); up('bottle', 52.9, -102.6); up('duffel', 53.9, -98.3, 1.4); up('backpack', 54.6, -99.1, 0.2);
  up('wetfloor', 22.4, -98.6, 0.5); up('mop', 21.0, -97.6, 0.3); up('bucket', 21.2, -96.8, 0.2); up('extinguisher', 55.2, -94.0, 0); s.papers(22.6, -95.2, 1.2, 4, Y);
  s.trail([[23.0, -95.0], [22.6, -98.9], [25.8, -102.2], [29.6, -102.0]], 0.6, Y + 0.004); s.body('blanket', 30.9, -102.4, 0.5, Y + 0.004);
  // below: the desk, drinks, someone's week behind the lockers
  s.put('clipboard', 40.3, -100.25, 0.25, { y: R.lo + 1.085, solid: false }); s.put('phones', 41.2, -100.4, 0.3, { y: R.lo + 1.085, solid: false }); low('visicooler', 44.9, -103.2, PI); low('watercan', 43.9, -103.2, 0.3); s.papers(38.8, -99.2, 1.4, 6, L); s.cans(44.2, -101.8, 0.8, 4, L);
  low('mattress', 23.5, -97.0, H + 0.04); low('blankets', 23.2, -96.95, 0.7); low('duffel', 24.0, -100.9, 0.3); low('clothes', 24.0, -99.2, 0.5); low('bottle', 22.3, -96.8); s.lantern(24.2, -98.3, L);
  low('bottle', 21.9, -103.9); low('clothes', 27.3, -101.6, 1.3); low('backpack', 29.1, -102.2, 0.9); low('bottle', 11.2, -95.3); low('duffel', 18.9, -96.9, 2.0); low('shoe', 13.9, -99.9, 0.9); low('bottle', 50.0, -101.4); low('clothes', 52.4, -100.6, 0.3);
  // the store's door, held shut: cartons, a bench on end, sacks; and the one who held it
  low('sacks', 51.1, -105.8, 0.3); low('crate', 50.75, -106.55, 0.1); low('crate', 51.5, -106.5, 0.35);
  s.trail([[44.0, -98.9], [46.2, -101.6], [50.2, -103.1]], 0.7, L + 0.004); s.body('sheet', 52.3, -102.1, 0.9, L + 0.004); s.body('blanket', 17.3, -93.2, 1.9, L + 0.004); s.trail([[15.1, -96.4], [16.6, -94.4]], 0.6, L + 0.004);
}
