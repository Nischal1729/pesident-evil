import { GJB_OPERA as O, operaAt } from '../layout';
import type { PutOpts } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, Y = O.floor;

/**
 * The PESU Opera House after the parents' evening: everybody was asked to stay seated, and most of them did. Coats and
 * programmes along the rows, a trail to the east doors, a camp on the stage that lasted as long as the torches.
 * Places are [a, t]: a west of the hall's middle line, t from the stage's edge to the back rows (gjb/opera.ts), heights above the
 * front stalls; yaw 0 looks at the stage. Aisles, doors and the cross aisle stay free.
 */
export function operaHouse(s: Stage): void {
  const AISLE = O.level[0], STAGE = 1.0, e = 0.004, at = (a: number, t: number) => operaAt(-a, t);
  const p = (n: string, a: number, t: number, h: number, yaw = 0, o: PutOpts = {}) => { const [x, z] = at(a, t); s.put(n, x, z, PI - yaw, { y: Y + h + e, ...o }); };
  const near = (f: 'papers' | 'belongings' | 'cans', a: number, t: number, h: number, r: number, n: number) => { const [x, z] = at(a, t); s[f](x, z, r, n, Y + h + e); };
  const drag = (pts: [number, number][], h: number, w = 0.7, steps = false) => s.trail(pts.map(([a, t]) => at(a, t)), w, Y + h + e, 0.8, steps);
  const body = (k: 'sheet' | 'blanket' | 'bag', a: number, t: number, h: number, yaw: number) => { const [x, z] = at(a, t); s.body(k, x, z, yaw, Y + h + e); };
  const light = (a: number, t: number, h: number) => { const [x, z] = at(a, t); s.lantern(x, z, Y + h + e, Y + h + e); };

  // cross aisle and floor before the stage: programmes, one trail out to the east doors
  near('papers', -3.0, 12.0, AISLE, 2.6, 8); near('papers', 7.0, 12.2, AISLE, 1.2, 4); near('papers', 3.5, 1.3, 0, 2.2, 7); near('belongings', -9.4, 1.4, 0, 1.3, 5);
  drag([[-7.4, 12.1], [-10.8, 12.3], [-14.2, 12.3], [-17.6, 12.4]], AISLE, 0.75); body('sheet', -18.4, 10.0, AISLE, 0.2); near('belongings', 9.8, 12.9, AISLE, 1.0, 4); body('blanket', 12.6, 11.5, AISLE, 1.5);
  // left on the seats
  for (const [n, a, k, y] of [['backpack', -3.1, 1, 0.2], ['books', 0.9, 2, 0.5], ['bottle', 4.2, 0, 0], ['backpack', 5.1, 4, -0.3], ['clothes', -4.7, 5, 0.9], ['books', -1.4, 7, 0.1]] as const) p(n, a, 2.5 + k * 0.95 + 0.52, 0.0945 * (k + 1) + 0.46, y, { solid: false, force: true });

  // the stage: a camp behind the speakers' chairs
  p('mattress', 7.6, -10.9, STAGE, 0.05, { solid: false }); p('mattress', 6.1, -11.0, STAGE, -0.08, { solid: false }); p('blankets', 7.6, -11.3, STAGE + 0.14, 0.4); p('blankets', 4.6, -11.4, STAGE, 1.0); light(8.9, -9.4, STAGE); near('cans', 6.4, -9.0, STAGE, 0.8, 4); p('watercan', 9.2, -11.6, STAGE, 0.3); p('megaphone', 8.4, -9.2, STAGE, 0.9, { solid: false });
  p('flightcase', -8.6, -11.2, STAGE, 0.15, { solid: 'box' }); p('speaker', -9.7, -11.0, STAGE, 0.3); p('cable', -6.6, -10.4, STAGE, 0.5, { solid: false }); near('papers', -1.0, -4.0, STAGE, 2.6, 7); body('sheet', -3.6, -10.8, STAGE, 1.4);
  // wings and the rooms beside the stage
  p('crate', -15.2, -3.5, STAGE, 0.1, { solid: 'box' }); p('suitcase', -21.6, -2.2, STAGE, 0.3); near('belongings', -21.3, -8.3, STAGE, 0.7, 4); near('papers', -17.8, -9.4, STAGE, 1.0, 4); p('mat_roll', -15.1, -4.7, STAGE, 0.1);
  p('carton', 21.7, -12.9, STAGE, 0.3); p('cardbox', 21.1, -12.8, STAGE, 0.9); p('cable', 21.4, -9.4, STAGE, 0.2, { solid: false }); p('parcan', 21.5, -11.2, STAGE, 0.5, { solid: false }); near('papers', 21.4, -4.6, 0, 1.0, 4);

  // lower balcony: somebody kept watch from here
  p('backpack', -2.0, 23.4, O.level[1] + 2.0, 0.4); near('cans', 1.2, 15.9, O.level[1], 0.7, 3); near('papers', -4.6, 15.8, O.level[1], 1.4, 5); p('bottle', 3.0, 15.0, O.level[1], 0);
  // control room
  p('blankets', 7.2, 27.6, 9.9, 0.5); p('mattress', 5.2, 28.0, 9.9, H, { solid: false }); near('cans', 2.6, 27.4, 9.9, 0.7, 3); p('laptop', 4.4, 24.6, 9.9 + 0.79, PI, { solid: false });
  // landings of the stairs
  near('papers', -19.6, 12.6, O.level[1], 1.0, 3); near('belongings', 19.4, 12.4, O.level[1], 0.9, 3);

  // behind the stage: somebody was dragged out past the stairs
  near('papers', 0.8, -15.7, 0, 1.5, 5); near('belongings', 5.9, -15.0, 0, 1.2, 4);
  drag([[-17.8, -14.0], [-14.4, -14.7], [-9.8, -15.6], [-8.3, -16.4]], 0, 0.65); body('sheet', -7.9, -16.9, 0, 1.55);
  // behind the back rows
  near('papers', -19.4, 24.3, 0, 1.3, 4); near('papers', 3.2, 25.1, 0, 1.6, 5); near('belongings', -12.4, 25.5, 0, 1.0, 5); near('cans', 11.2, 25.9, 0, 0.6, 3); p('wheelchair', 7.6, 24.6, 0, 0.8);
  // the lobbies: a desk nobody came back to, a queue of things; the hall before the east one and the waiting room (places in the world)
  {
    const q = (f: 'papers' | 'belongings' | 'cans', x: number, z: number, r: number, n: number, h = 0.012) => s[f](x, z, r, n, Y + h), stand = (x: number, z: number, yaw: number, h = 0) => s.put('standee', x, z, yaw, { y: Y + h + e, solid: 'box' });
    q('papers', 69.2, -5.2, 1.4, 7); q('belongings', 68.6, -2.2, 1.1, 5); stand(70.9, -8.2, -H); stand(71.2, 24.9, -H); q('papers', 69, 12.5, 1.8, 5); q('belongings', 70.2, 15.6, 0.8, 3); q('cans', 70.3, 8.2, 0.6, 3);
    s.trail([[65.2, 21], [67.4, 20.4], [68.6, 17.2], [68.4, 12.4]], 0.7, Y + 0.014, 0.8); s.body('sheet', 68.3, 11.2, 0.15, Y + 0.012);
    q('papers', 63.6, -17.2, 1.5, 4); q('papers', 84.2, -7.6, 1.2, 5); q('belongings', 83.2, -5.2, 0.9, 4);
    q('papers', 15.2, -9.4, 1.3, 6, 0.024); q('belongings', 15.6, -5.6, 1.0, 4, 0.024); stand(14.0, -12.4, PI + 0.5, 0.02); q('papers', 15.9, 6.4, 1.4, 4, 0.024); q('cans', 14.6, 11.2, 0.6, 3, 0.024);
  }
}
