import { BE_TOP, BE_TWELVE, bePt } from '../layout';
import type { PutOpts } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, Y = BE_TOP.y + 0.004, Y12 = BE_TWELVE.y + 0.006, GAL = 2.554;

/**
 * 13th floor of the BE block after a fortnight: people lived up here as long as the water lasted. Camp beds of mats in the
 * south court, a barricade nobody finished, Irfan's corner behind the counter, and the ends of both corridors left alone.
 * Places are [s, d] in the BE frame (src/world/beTop.ts); aisles, doors and every place in BE_TOP stay free.
 */
export function beTopFloor(s: Stage): void {
  // yaw 0 looks along +s (south), H along −d … in the block's own frame
  const at = (a: number, d: number) => bePt(a, d);
  const p = (n: string, a: number, d: number, yaw = 0, o: PutOpts = {}) => { const [x, z] = at(a, d); s.put(n, x, z, yaw + 0.0626, { y: Y, ...o }); };
  const near = (f: 'papers' | 'belongings' | 'cans', a: number, d: number, r: number, n: number) => { const [x, z] = at(a, d); s[f](x, z, r, n, Y); };
  const drag = (pts: [number, number][], w = 0.7, alpha = 0.8, steps = false) => s.trail(pts.map(([a, d]) => at(a, d)), w, Y, alpha, steps);
  const body = (k: 'sheet' | 'blanket' | 'bag', a: number, d: number, yaw: number) => { const [x, z] = at(a, d); s.body(k, x, z, yaw, Y); };
  const fell = (n: string, a: number, d: number, r: number, k: number, o: PutOpts = {}) => { const [x, z] = at(a, d); s.fallenChairs(n, x, z, r, k, Y, o); };
  const light = (a: number, d: number, up = 0) => { const [x, z] = at(a, d); s.lantern(x, z, Y + up, Y); };
  const candles = (a: number, d: number, up = 0) => { const [x, z] = at(a, d); s.candles(x, z, Y + up, Y); };

  // House of SAC: in from the canteen, between the long tables and out again on the other side (the glass doors at d 14 are locked)
  drag([[8.9, 22.4], [5.9, 22.1], [2.2, 20.4], [0.6, 17.2], [0.3, 13.4]], 0.75); drag([[-1.7, 14.6], [-1.9, 18.4], [-4.6, 21.5], [-8.9, 22.3]], 0.6, 0.7, true);
  body('sheet', -1.9, 12.4, 0.5); near('belongings', -2.2, 9.6, 2.2, 7); near('papers', 1.0, 19.4, 3.0, 8); near('papers', -5.6, 22.6, 1.6, 4); fell('chair', 2.0, 21.8, 1.0, 2); near('cans', 7.0, 22.2, 1.0, 3);
  p('wetfloor', 2.2, 11.8, 0.6, { solid: false }); p('suitcase', -5.4, 1.1, 0.5); p('trolley', -4.6, 0.9, 1.3); light(-6.3, -1.2); p('mat_roll', -7.0, 0.9, 0.3); p('blankets', -6.3, 0.4, 0.2);
  // the gallery: a look-out with a view of both doors of the hall, chairs along the balustrade
  { const g = { y: Y + GAL }; for (const [a, r] of [[-5.5, 0.1], [-1.3, -0.3], [-0.2, 0.15], [0.9, 0.0], [2.3, 0.5]] as const) p('chair', a, 3.75, H + r, g); p('mattress', -4.2, 1.4, 0.1, { ...g, solid: false }); p('blankets', -3.0, 0.8, 0.5, g); p('bottle', -2.2, 1.9, 0, g); p('books', -5.4, 2.2, 1.1, g); p('backpack', -5.6, 1.1, 0.3, g); p('crate', 5.0, 1.0, 0.2, { ...g, solid: 'box' }); p('crate', 5.7, 1.5, 0.9, { ...g, solid: 'box' }); const [x, z] = at(5.0, 1.0); s.candles(x, z, Y + GAL + 0.31, Y + GAL); }

  // reading room: silent
  near('papers', 0, 27.4, 1.4, 8); near('papers', 0.3, 32.2, 1.2, 5); body('sheet', -0.4, 29.8, 1.5); candles(3.0, 28.2, 0.765); candles(-3.1, 31.0, 0.765); for (const [n, a, d] of [['laptop', 3.3, 26.6], ['books', -3.3, 27.2], ['books', -2.8, 29.0], ['laptop', -3.3, 32.2], ['bottle', 2.8, 30.6], ['books', 3.3, 31.6]] as const) p(n, a, d, d * 3, { y: Y + 0.765 });
  fell('chair', 0.9, 25.8, 0.3, 1);

  // wash room, lobby, kitchen
  near('papers', -2.6, 36.2, 1.2, 3); p('bucket', -2.0, 43.6, 0.3); p('bucket', -7.0, 38.5, 1.0); p('wetfloor', -3.0, 39.0, 0.5, { solid: false }); { const [x, z] = at(-5.0, 41.8); s.decal('spill', x, z, 0.4, 2.2, 1.6, { y: Y, alpha: 0.8 }); } drag([[-3.4, 38.6], [-5.6, 41.0], [-7.4, 43.4]], 0.7);
  p('lpg', 5.25, 45.35, 0); p('lpg', 5.65, 45.45, 0.5); p('lpg', 5.45, 44.9, 1); p('sacks', 8.3, 44.0, 0.3, { solid: { h: 0.7, pad: -0.1 } }); p('vessel', 8.85, 39.2, 0, { y: Y + 0.9 }); p('vessel', 8.85, 40.4, 0.5, { y: Y + 0.9 }); p('vessel_tipped', 6.4, 42.4, 0.7); p('plates', 8.85, 41.5, 0, { y: Y + 0.9 }); p('jug', 8.8, 42.4, 0, { y: Y + 0.9 }); p('gallon', 8.9, 45.2, 0.4);
  { const [x, z] = at(6.5, 42.6); s.decal('spill', x, z, 1.1, 1.5, 1.2, { y: Y, alpha: 0.7 }); } near('cans', 6.6, 41.0, 0.8, 4);

  // canteen: lunch of a Tuesday, then a fortnight. Between the counter and the lattice somebody has made a place to hide
  for (const [n, a, d] of [['plates', 17.5, 26.2], ['plates', 17.4, 28.3], ['bottle', 22.3, 27.0], ['plates', 22.3, 32.0], ['jug', 22.3, 33.5], ['books', 22.2, 34.4], ['laptop', 12.9, 27.0], ['bottle', 12.9, 33.6], ['plates', 17.5, 38.2], ['can', 22.4, 38.6], ['cans', 17.6, 39.9]] as const) p(n, a, d, d * 2.3, { y: Y + 0.757 });
  p('mat_roll', 9.9, 43.3, 0.2); p('blankets', 9.9, 44.0, 0.4); p('backpack', 9.8, 44.9, 1.2); p('bottle', 10.6, 45.1, 0); p('cans', 12.0, 43.2, 0.4); p('radio', 10.1, 43.0, 0.4); near('cans', 11.8, 44.7, 0.3, 2);
  near('papers', 15.2, 30.6, 2.2, 5); near('belongings', 19.9, 41.6, 1.6, 5); near('cans', 14.7, 36.6, 1.2, 4); drag([[14.9, 25.6], [15.3, 30.6], [14.8, 35.2], [14.9, 37.6]], 0.7, 0.75, true); body('blanket', 19.8, 36.2, 1.6); p('trashcan', 12.6, 36.8, 0); p('trashbag', 12.7, 35.9, 0.4); candles(22.3, 42.6, 0.757);

  // south court: mats in rows, washing, a box of water
  for (const [a, d, r] of [[21.6, 13.6, 0.05], [22.9, 13.7, -0.06], [24.2, 13.6, 0.1], [21.7, 21.9, 0.08], [23.0, 22.0, -0.12]] as const) p('mattress', a, d, r, { solid: false });
  p('blankets', 22.9, 13.2, 0.4, { y: Y + 0.14 }); p('blankets', 21.7, 22.4, 1.1, { y: Y + 0.14 }); p('watercan', 19.6, 14.8, 0.3); p('watercan', 20.0, 14.8, 0.9); p('suitcase', 24.3, 21.6, 0.4); p('duffel', 20.4, 22.4, 1.0); near('belongings', 23.8, 17.0, 0.9, 5); near('cans', 23.9, 19.9, 0.8, 3); light(23.6, 15.2); p('cardbox', 17.0, 21.0, 0.5); p('cardbox', 16.4, 21.0, 1.1); p('carton_open', 18.7, 21.5, 0.2);
  p('carrom', 17.6, 7.6, 0.3, { solid: { h: 0.75 } }); p('stool', 17.5, 6.7, 0); p('stool', 17.9, 8.6, 0.5);

  // gazebos: two laptops still open, a bag nobody came back for
  p('laptop', 22.9, 2.1, 0.2, { y: Y + 1.03 }); p('books', 12.4, 5.4, 0.7, { y: Y + 1.03 }); p('bottle', 22.7, 5.2, 0, { y: Y + 1.03 }); p('backpack', 14.9, 8.4, 0.4); near('papers', 17.5, 6.0, 2.0, 4);

  // north court: what the clubs had ready for the fest, pushed together as a wall and given up
  const pile = (a: number, d: number, yaw: number) => p('flightcase', a, d, yaw, { solid: 'box' });
  pile(-21.2, 16.0, H + 0.1); pile(-21.3, 17.3, H - 0.06); p('speaker', -21.2, 18.5, H + 0.2); p('speaker', -21.1, 14.9, 1.4); p('crate', -21.2, 19.5, 0.4, { solid: 'box' }); p('crate', -21.2, 19.5, 0.1, { y: Y + 0.31, solid: 'box' }); p('boards', -21.0, 20.6, 0.2 + H, { solid: { h: 1.1, pad: -0.1 } });
  p('table', -17.2, 21.1, 0, { solid: { h: 0.75 } }); p('table', -14.2, 14.7, 0, { solid: { h: 0.75 } }); fell('chair', -15.0, 22.4, 1.6, 5); near('papers', -16.4, 22.8, 1.8, 7); near('belongings', -12.4, 13.4, 1.2, 4); p('standee', -12.4, 20.95, PI, { solid: false }); p('standee', -24.5, 23.4, 2.4, { solid: false }); p('cricket', -10.2, 12.3, 0.4); p('floodlight', -23.2, 13.2, 0.6); p('cable', -22.0, 13.6, 0.4); body('sheet', -19.9, 22.7, 0.4); drag([[-9.6, 22.4], [-12.6, 22.9], [-16.4, 23.2], [-19.5, 22.8]], 0.7);

  // SOL Stand: the crates of the last delivery
  p('crate', -23.6, 2.7, 0.1, { solid: 'box' }); p('crate', -22.9, 2.6, -0.1, { solid: 'box' }); p('crate', -23.3, 2.65, 0.25, { y: Y + 0.31, solid: 'box' }); p('crate', -23.5, 3.5, 0.5, { solid: 'box' }); p('cardbox', -22.7, 3.4, 0.2); p('plates', -19.2, 3.1, 0, { y: Y + 0.765 }); p('bottle', -15.2, 7.5, 0, { y: Y + 0.765 }); p('books', -11.5, 3.1, 0.6, { y: Y + 0.765 }); near('cans', -17.2, 5.3, 1.6, 4); light(-15.0, 3.0, 0.765);

  // faculty zone, passages, corridors: the way to the stairs, tried and given up
  near('papers', -20.6, 27.0, 1.8, 4); p('books', -22.2, 26.2, 0.3, { y: Y + 0.752 }); near('papers', 7.6, 29.2, 0.9, 3);
  for (const [a, d, y0] of [[29.8, 15.6, 0.05], [28.5, 31.2, 2.6], [-26.4, 10.4, 0.5], [-28.4, 21.6, 2.4]] as const) p('police_barrier', a, d, y0);
  drag([[29.2, 7.0], [29.0, 9.6], [27.6, 14.0], [24.2, 15.6]], 0.75); drag([[27.4, 34.4], [27.1, 29.8], [27.4, 24.6]], 0.7, 0.8, true); drag([[-27.3, 7.0], [-27.1, 12.6], [-24.4, 16.8]], 0.75); drag([[1.8, 39.0], [1.6, 36.4], [0.4, 34.0]], 0.7);
  body('bag', 28.4, 12.8, 0.1); near('belongings', 27.2, 26.8, 1.2, 4); near('papers', -27.4, 17.6, 1.2, 4); near('belongings', -27.2, 13.2, 1.0, 3);

  // 12th floor: nobody was supposed to get out here. The way from the lift to the stairs
  const on = { y: Y12 }, q = (a: number, d: number) => bePt(a, d);
  s.trail([[27.6, 8.0], [26.4, 11.0], [22.0, 11.9], [14.0, 11.7], [7.0, 11.9], [4.8, 9.6], [4.7, 6.6]].map(([a, d]) => q(a, d)), 0.7, Y12, 0.8); s.trail([[28.0, 9.4], [29.0, 7.0]].map(([a, d]) => q(a, d)), 0.6, Y12, 0.7);
  { const [x, z] = q(17.0, 12.35); s.body('sheet', x, z, 0.0626 + H, Y12); } { const [x, z] = q(29.4, 12.6); s.body('bag', x, z, 0.0626, Y12); }
  for (const [a, d, r, n] of [[10.4, 11.9, 0.9, 5], [20.6, 11.8, 0.8, 3], [-4.8, 5.4, 0.9, 4], [28.0, 10.6, 1.0, 4]] as const) { const [x, z] = q(a, d); s.papers(x, z, r, n, Y12); }
  { const [x, z] = q(12.6, 11.9); s.belongings(x, z, 0.8, 4, Y12); } { const [x, z] = q(-4.8, 9.0); s.belongings(x, z, 0.8, 3, Y12); }
  p('notice', 4.1, 2.3, 0, { ...on, solid: false }); p('police_barrier', -5.72, 11.6, 0.05, on); p('wetfloor', 23.6, 12.2, 0.5, { ...on, solid: false }); p('trashcan', 30.0, 9.95, 0, on); p('trashbag', 29.95, 10.6, 0.4, on); p('chair', -5.6, 2.3, 0.6, on); p('cardbox', -5.4, 7.7, 0.5, on); p('backpack', 8.3, 12.7, 0.6, on); { const [x, z] = q(-4.5, 3.4); s.candles(x, z, Y12, Y12); }
}
