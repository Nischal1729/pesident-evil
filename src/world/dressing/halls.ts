import { bePt, mrdAt } from '../layout';
import type { PutOpts } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2;
/** yaw of the MRD frame: facing in (+t), out to the forecourt (−t), +s, −s */
export const MRD_YAW = { in: -2.114, out: 1.027, sp: 2.598, sm: -0.543 };
/** BE frame: +d runs into the building (west), +s south */
export const BE_YAW = { in: -H + 0.0626, out: H + 0.0626, sp: 0.0626, sm: PI + 0.0626 };

/** MRD: the box office, the canteen atrium, the hall set for the prizes of a fest that stopped on day two. */
export function mrd(s: Stage): void {
  const y = 1.806;
  const p = (n: string, a: number, t: number, yaw = 0, o: PutOpts = {}) => { const [x, z] = mrdAt(a, t); s.put(n, x, z, MRD_YAW.out + yaw, { y, ...o }); };
  const W = (a: number, t: number) => mrdAt(a, t);
  const drop = (kind: 'belongings' | 'papers' | 'cans', a: number, t: number, r: number, n: number, yy = y) => { const [x, z] = W(a, t); s[kind](x, z, r, n, yy); };
  // forecourt and doors
  drop('belongings', 1.5, -4.0, 3, 8, 1.806); drop('papers', -5, -3.4, 2.6, 4, 1.806);
  p('police_barrier', 8.3, -3.3, 0.25); p('police_barrier', -5.6, -3.3, -0.12); p('police_barrier', -8.4, -3.4, 0.35, { pitch: H - 0.12, y: y + 0.17, solid: false });
  s.trail([W(3.2, -2.6), W(3.4, 2.2), W(2.2, 5.4), W(0.2, 9.8), W(-1.4, 13.4), W(-2.6, 17.6)], 0.75, y);
  // lobby
  p('barricade_pile', -2.6, 1.1, PI, { solid: { h: 1.2, pad: -0.1 } }); drop('papers', 4.4, 5, 3.4, 7); drop('belongings', -6, 5, 3.4, 9); drop('cans', 9, 7, 2.2, 4);
  p('standee', 6.4, 9.7, 0.2); p('standee', -0.4, 11.9, -0.6, { pitch: -H + 0.05 }); { const [x, z] = W(5.6, 7.4); s.fallenChairs('chair', x, z, 1.8, 4, y); s.body('sheet', ...W(8.8, 4.2), 0.6, y); }
  p('banner_torn', -6.4, 0.42, 0, { y: y + 2.7 }); p('banner', 6.6, 0.42, 0, { y: y + 2.75 });
  { const [x, z] = W(-9.4, 7.2); s.body('blanket', x, z, 2.2, y); }
  // atrium: half a canteen, half a shelter
  drop('belongings', -4, 24, 5.5, 12); drop('papers', 2, 25, 5, 7); drop('cans', -9, 29, 3, 6);
  p('lpg', 7.6, 17.4); p('lpg', 8.0, 17.9, 1, { roll: H, y: y + 0.166, solid: false }); p('cart', -11.6, 20.0, H, { solid: 'box' }); p('vessel', 6.8, 16.9, 0.4); p('vessel_tipped', 7.0, 19.2, 1.4); p('plates', -5.2, 21.5, 0.4, { y: y + 0.76 }); p('plates', -0.9, 27.3, 1.4, { y: y + 0.76 }); p('gallon', 4.7, 29.4, 1, { y: y + 0.76 });
  p('mattress', -12.6, 30.6, 0.3); p('bed_b', -11.2, 30.4, 0.2); p('blankets', -13.2, 28.9, 0.6); { const [x, z] = W(-12.2, 28.6); s.candles(x, z, y); }
  { const [x, z] = W(-1.6, 24.4); s.decal('blood_pool', x, z, 0.4, 2.2, 1.9, { y, alpha: 0.9 }); } s.trail([W(-1.6, 24.4), W(-3.6, 28.6), W(-5.2, 33.2), W(-5.4, 37.6)], 0.8, y);
  p('extinguisher', 2.6, 20.1, 1, { roll: 1.5, y: y + 0.087 }); { const [x, z] = W(2.6, 24); s.fallenChairs('chair', x, z, 3.2, 5, y); }
  // gallery on the 1st floor
  { const [x, z] = W(-13.4, 24); s.belongings(x, z, 2.4, 5, 6.21); s.papers(...W(-1, 17.2), 3, 4, 6.21); s.body('sheet', ...W(-10.4, 30.6), MRD_YAW.sp, 6.21); s.put('bucket', ...W(6.4, 18), 1, { y: 6.21 }); }
  // 2nd floor: somebody had hidden up here
  { const u = 10.21; s.papers(...W(-9, 31.6), 2.4, 4, u); s.belongings(...W(1.6, 31.2), 2, 4, u); s.put('mattress', ...W(-14.4, 20.4), MRD_YAW.sp, { y: u }); s.put('blankets', ...W(-13.4, 20.0), 0.6, { y: u }); s.cans(...W(-12.6, 20.8), 0.9, 4, u); }
  festHall(s, p, W);
  mrdYard(s);
}

/** Outside the fire exit: what the fest's crew was carrying in or out, and the staff's vehicles along the wall. */
function mrdYard(s: Stage): void {
  const f = s.frame(40.6, -188.2, 0.35); // clear of the steps at the fire exit
  f.put('flightcase', 0.4, 3.6, 0.3); f.put('flightcase', 0.42, 3.6, 0.38, { y: 0.64, solid: false, force: true, shadow: false }); f.put('flightcase', 1.7, 3.2, 0.9); f.put('truss', 4.4, 2.6, 0.25, { solid: { h: 0.34 } }); f.put('truss', 4.5, 3.0, 0.2, { solid: false, force: true });
  f.put('handtruck', 2.6, 4.2, 2.2); f.put('cable', 1.1, 2.2, 1); f.put('barrel_blue', -0.2, 4.7, 0); f.put('cardbox', 2.4, 2.2, 0.6); f.put('trashbag', -0.4, 3.0, 1); s.papers(38, -189.2, 2.4, 5);
  s.put('coveredcar', 57.6, -178.2, 1.1); s.veh('car', 62.75, -183.45, 1.13, { color: 0x8a8f96 }); for (let k = 0; k < 5; k++) s.veh('bike', 54.6 - k * 0.95, -175.0 - k * 0.44, 2.72 + s.span(-0.08, 0.08));
  s.belongings(46, -187, 3.4, 5);
}

/**
 * The auditorium on day two of the fest: carpet down, half of the chairs set out, the stage dressed for the prizes, and
 * everybody gone. The last stand of "On Air" is held here (65 s, everything within 22 m of the desk), so the floor keeps
 * its lanes: 3 m from the atrium's doors down the middle, 5 m from the fire exit to the right-hand steps, 3.5 m along the
 * stage front to the steps at both ends. The two blocks of chairs and the stacks are cover that can be walked round.
 */
function festHall(s: Stage, p: (n: string, a: number, t: number, yaw?: number, o?: PutOpts) => void, W: (a: number, t: number) => [number, number]): void {
  const F0 = 1.8, c = F0 + 0.018, st = F0 + 1.006, face = PI, black: PutOpts = { color: 0xb0b1b5, repaint: true }; // seats look at the stage (+t); black stacking chairs
  const block = (a0: number, a1: number, t0: number, t1: number, h: number) => { s.col.addPolygon([W(a0, t0), W(a1, t0), W(a1, t1), W(a0, t1)], h, 'wood', 'prop', F0); };
  // two blocks of chairs, two rows deep each; the third row never got finished
  for (const [a0, n] of [[-15.0, 14], [-3.0, 10]] as const) {
    for (let r = 0; r < 2; r++) for (let k = 0; k < n; k++) p('chair', a0 + k * 0.57, 52.4 + r * 1.05, face + s.span(-0.07, 0.07), { y: c, ...black, solid: false, force: true, shadow: false });
    block(a0 - 0.3, a0 + (n - 1) * 0.57 + 0.3, 52.1, 53.75, 0.8);
  }
  for (const [a, t, y] of [[-15.0, 51.2, 0.04], [-14.4, 51.25, -0.1], [-13.8, 51.15, 0.3], [-1.2, 51.2, -0.05], [-0.6, 51.3, 0.12]]) p('chair', a, t, face + y, { y: c, ...black, solid: false });
  // stacks still waiting along the wall
  for (const [a, t, y, n] of [[-20.6, 55.9, 0.2, 7], [-21.4, 55.2, 0.3, 6], [-20.2, 55.0, 0.1, 5], [6.9, 55.7, -0.3, 7], [6.2, 56.2, -0.5, 4]]) for (let k = 0; k < n; k++) p('chair', a, t + k * 0.012, H + y + s.span(-0.03, 0.03), { y: c + k * 0.105, ...black, solid: k ? false : { h: 0.85 + n * 0.1 }, force: true, shadow: !k });
  for (const [a, t, r, n] of [[-5.4, 49.8, 2.2, 5], [2.6, 50.3, 1.8, 3], [-11.4, 55.4, 1.5, 3]]) { const [x, z] = W(a, t); s.fallenChairs('chair', x, z, r, n, c, black); }
  // registration tables along the south wall, the sponsor's standees between them
  for (const [t, y] of [[48.0, 0.03], [49.9, -0.04], [51.8, 0.05]]) p('table', -22.7, t, H + y, { y: c, solid: { h: 0.75 } });
  p('laptop', -22.7, 48.1, H, { y: c + 0.75 }); p('clipboard', -22.6, 48.6, H + 0.2, { y: c + 0.75 }); p('phones', -22.7, 49.8, H, { y: c + 0.75 }); p('booklets', -22.65, 51.6, H + 0.3, { y: c + 0.75 }); p('toolbox', -22.7, 52.2, 0.4, { y: c + 0.75 });
  p('standee', -22.9, 46.9, H + 0.2, { y: c }); p('standee', -20.4, 53.4, 1.2, { y: c, pitch: -H + 0.05 }); p('cardbox', -22.6, 53.4, 0.3, { y: c }); p('carton', -22.3, 53.9, 1.1, { y: c }); s.cans(...W(-21.2, 53.0), 1.4, 7, c);
  // sound and light: speakers at the stage front, flight cases, a spare length of truss, cables taped to the carpet
  for (const a of [-13.7, 0.1]) { p('speaker', a, 58.35, 0.05, { y: c, scale: 1.25, solid: { h: 0.78 } }); p('speaker', a, 58.35, -0.04, { y: c + 0.98, scale: 1.1, solid: false, force: true, shadow: false }); }
  p('flightcase', 4.9, 50.2, 0.4, { y: c }); p('flightcase', 4.95, 50.2, 0.55, { y: c + 0.59, solid: false, force: true, shadow: false }); p('flightcase', 5.9, 50.7, 1.1, { y: c }); p('toolbox', 5.9, 50.7, 0.9, { y: c + 0.59 });
  p('truss', -18.6, 47.6, 0.5, { y: c, solid: { h: 0.34 } }); p('truss', -18.4, 47.95, 0.56, { y: c, solid: false, force: true }); p('parcan', -16.9, 48.6, 1, { y: c }); p('parcan', -16.5, 48.4, 2, { y: c });
  for (const [a, t, y] of [[-9.8, 58.3, 0.2], [-6.2, 58.4, 2.9], [-3.2, 58.35, 0.1], [4.4, 51.3, 1.4]]) p('cable', a, t, y, { y: c });
  // the stage: right of the prizes and the lectern (built with the hall) what the crew left behind
  p('flightcase', -14.9, 62.4, 0.3, { y: st }); p('flightcase', -14.85, 62.4, 0.15, { y: st + 0.59, solid: false, force: true, shadow: false }); p('flightcase', -0.9, 63.0, 0.5, { y: st });
  p('truss', -7.6, 63.7, 0.03, { y: st, solid: { h: 0.34 } }); p('parcan', -11.2, 63.6, 1, { y: st }); p('parcan', -4.4, 63.6, 2.2, { y: st }); p('cable', -10.6, 63.6, 0.4, { y: st }); p('cable', -5.2, 63.4, 1.8, { y: st }); p('tv', -15.2, 61.0, PI + 0.5, { y: st });
  for (const a of [-14.1, 0.4]) p('balloons', a, 59.4, s.turn(), { y: st + 1.9, solid: false, shadow: false });
  for (const a of [-14.1, 0.4]) p('floodlight', a, 59.7, a < -5 ? PI + 0.7 : PI - 0.7, { y: st, solid: false });
  // over the floor: flags from truss to truss, the fest's posters and the sponsor's banners in a row, as on any weekday
  for (const t of [50.6, 54.8]) for (let k = 0; k < 5; k++) p('bunting', -17.6 + k * 4.95, t, s.span(-0.03, 0.03), { y: 12.5 + (k % 2) * 0.12, solid: false, big: true });
  for (let k = 0; k < 5; k++) { const t = 48.4 + k * 1.95 - (k > 2 ? 0.3 : 0), [x, z] = W(t < 52.5 ? -23.44 - (t - 46.03) * 0.0805 : -23.97 + (t - 52.49) * 0.577, t); s.d.poster(k % 2 ? 'poster_smriti' : 'poster_fest', x, 9.1, z, t < 52.5 ? MRD_YAW.sp + 0.08 : MRD_YAW.sp - 0.523, 1.5, undefined, { big: true }); }
  for (const a of [-14.5, -7.05, 0.4]) p('stringlights', a, 57.6, PI, { y: 8.1, scale: 1.22, solid: false, big: true });
  // the bags at the stage front, and the doors: here people did run
  for (const [n, a, t, o] of [['backpack', -7.1, 57.75, {}], ['backpack', -7.5, 57.9, {}], ['backpack', -6.9, 58.1, { pitch: -H, y: c + 0.15 }], ['duffel', -7.8, 57.6, {}]] as const) p(n, a, t, s.turn(), { y: c, solid: false, ...o });
  s.trail([W(-5.4, 39.4), W(-5.5, 43.2), W(-5.9, 48.6), W(-7.0, 50.4)], 0.8, c); s.decal('blood_pool', ...W(-7.3, 50.8), 0.6, 1.8, 1.5, { y: c, alpha: 0.9 }); s.body('sheet', ...W(-17.6, 50.6), 0.7, c);
  s.belongings(...W(8.6, 49.4), 2.2, 5, c); s.papers(...W(-5.0, 55.6), 3.2, 6, c); s.belongings(...W(-10, 49), 3, 5, c);
  // under the balcony: bags along the wall, a shelter for one night; on the balconies what was left in the rows
  s.belongings(...W(-13.5, 41.6), 2.2, 5, c); s.papers(...W(0.5, 43.6), 2.4, 4, c); p('mattress', -17.4, 42.6, 0.5, { y: c }); p('blankets', -16.4, 41.9, 1.2, { y: c }); p('cardbox', -11.9, 39.9, 0.3, { y: c }); p('carton', -11.2, 40.0, 1.2, { y: c });
  for (const [fl, t, n] of [[4.8, 46.5, 4], [8.92, 45.5, 3]]) for (let k = 0; k < n; k++) { const [x, z] = W(-15 + k * 6.2 + s.span(-1, 1), t); s.put(s.pick(['backpack', 'bottle', 'papers_b', 'cans', 'slippers', 'shoe']), x, z, s.turn(), { y: fl + 0.01, solid: false }); }
  s.papers(...W(-5.4, 46.2), 1.6, 4, 4.81); s.papers(...W(-5.4, 45.2), 1.4, 3, 8.93);
}

/** BE block: Dr. Kamath's floor is at the top; below it the building did not hold. */
export function beBlock(s: Stage): void {
  const G = 0.454, F1 = 3.954, F2 = 7.454;
  const p = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw + 0.0626, { y: G, ...o });
  // hall
  p('barricade_pile', -13.0, -162.9, H, { solid: { h: 1.2, pad: -0.15 } }); s.belongings(-9.4, -159.2, 1.8, 4, G); s.papers(-15.4, -159.4, 2, 5, G); s.fallenChairs('chair', -18.6, -162.4, 2, 4, G);
  s.trail([[-12.2, -159.4], [-17.2, -161.2], [-20.0, -163.8], [-26.4, -163.9]], 0.75, G); s.trail([[-28.2, -158.6], [-31.4, -157.8], [-36.6, -156.6]], 0.7, G, 0.7, true); s.body('sheet', -33.0, -154.6, 1.2, G); s.body('sheet', -34.2, -154.3, 1.3, G);
  p('biobin', -25.82, -165.67, 0.05, { solid: 'box' }); p('biobin', -25.17, -165.71, -0.04, { solid: 'box' }); p('police_barrier', -21.4, -157.8, H + 0.2); p('wheelchair', -15.6, -163.3, 0.8); p('stretcher', -36.4, -162.6, 0.6); s.decal('blood_pool', -36.4, -162.6, 0.3, 1.6, 1.3, { y: G, alpha: 0.8 });
  s.papers(-38, -170, 3.6, 6, G); s.belongings(-34, -147, 3, 5, G); s.belongings(-22.2, -172, 2, 3, G);
  classRooms(s);
  // 1st floor
  const f1 = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => p(n, x, z, yaw, { y: F1, ...o });
  s.papers(-30, -164.2, 4, 6, F1); s.belongings(-39, -163, 2.4, 5, F1); s.trail([[-37.4, -155.4], [-39.0, -160.4], [-34.8, -163.8]], 0.7, F1, 0.75, true); f1('cardbox', -26.8, -164.2, 0.3); f1('biobin', -36.05, -165.03, 0.06, { solid: 'box' }); f1('extinguisher', -22.3, -164.0, 0, { roll: 1.5, y: F1 + 0.087 }); s.fallenChairs('chair', -28.5, -152.2, 1.8, 3, F1); f1('barricade_pile', -36.9, -151.7, PI + 0.1, { solid: { h: 1.2, pad: -0.2 } });
  f1('microscope', -40.6, -175.2, 1.4, { y: F1 + 0.76 }); f1('glassware', -37.6, -172.8, 0.4, { y: F1 + 0.76 }); s.decal('spill', -39.0, -172.3, 0.4, 1.8, 1.4, { y: F1, alpha: 0.9 });
  // 2nd floor: the bio lab (north-east room) and its cold store
  const f2 = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => p(n, x, z, yaw, { y: F2, ...o });
  s.papers(-26, -164.3, 3, 4, F2); s.belongings(-22.4, -160, 2, 4, F2); f2('biobin', -29.95, -165.33, 0.05, { solid: 'box' }); f2('biobin', -30.86, -165.36, -0.06, { solid: 'box' }); f2('trashbag', -31.60, -165.19, 0.6); f2('trashbag', -32.20, -165.10, 1.6); f2('almirah', -36.6, -164.55, PI, { roll: 0, solid: { h: 1.9 } });
  { const a = bePt(-7.475, 10.55), b = bePt(-7.475, 17.9); s.d.poster('biohaz', a[0], F2 + 1.75, a[1], 0.0626, 0.5); s.d.poster('notice_out', b[0], F2 + 1.65, b[1], 0.0626, 0.8); }
  f2('fridge', -31.55, -176.0, H, { solid: 'box' }); f2('fridge', -31.5, -175.3, H, { solid: 'box' }); f2('rack_loaded', -31.45, -169.2, H, { solid: 'box' }); f2('biobin', -31.5, -174.4, H, { solid: 'box' }); f2('biobin', -31.45, -168.3, H, { solid: 'box' });
  for (const [n, x, z] of [['microscope', -29.4, -176.0], ['glassware', -29.45, -174.4], ['glassware', -26.8, -176.0], ['microscope', -26.85, -174.2], ['glassware', -26.6, -170.4], ['clipboard', -29.2, -170.6], ['glassware', -23.75, -170.6], ['microscope', -23.7, -168.9], ['books', -26.5, -168.6]] as const) f2(n, x, z, s.span(1.2, 2), { y: F2 + 0.76 });
  s.decal('spill', -25.2, -173.2, 0.8, 2.2, 1.7, { y: F2, alpha: 0.95 }); s.decal('glass', -25.6, -172.6, 0.2, 1.3, 1, { y: F2 }); s.trail([[-22.4, -166.8], [-22.2, -170.8], [-24.6, -172.6]], 0.7, F2); s.body('sheet', -21.9, -174.6, 0.1, F2);
  f2('floodlight', -30.8, -166.8, 0.6, { scale: 0.9 }); f2('cable', -29.9, -167.0, 0.4); s.d.decal('glow', -28.2, -172.0, 0, 7, 5, { y: F2, alpha: 0.18, color: 0x7dffe0 });
  f2('bed_c', -30.9, -140.9, 0.1); f2('stove', -30.6, -142.6, 0.4); f2('watercan', -30.9, -143.4, 0.4); s.lantern(-30.0, -141.6, F2);
}

/**
 * Class rooms: the rows stand as bblock.ts draws them; a few more benches were dragged into the dead corner between the
 * first row and the dais (window side, so both aisles and the way from the door stay free) or thrown over a row.
 * Room frame: x metres in from the outer wall, k metres from the board (bblock.ts buildRoom).
 */
function classRooms(s: Stage): void {
  const o = bePt(0, 0), e = bePt(0, 1), yaw0 = Math.atan2(e[0] - o[0], e[1] - o[1]);
  const FY = [0.454, 3.954, 7.454];
  for (const [f, sg, half, how] of [[0, -1, 1, 0], [0, 1, 1, 1], [1, -1, 0, 2], [1, 1, 0, 0], [1, 1, 1, 3], [2, -1, 1, 2], [2, 1, 1, 0]] as const) {
    const at = (x: number, k: number) => bePt(sg * (18.48 - x), (half ? 21.1 : 10.02) + k), y = FY[f];
    const bench = (x: number, k: number, turn: number, how: 'stands' | 'fell' | 'over', lift = 0) => {
      const p = at(x, k), yaw = yaw0 + turn;
      if (how === 'fell') { // on the edge of its desk top; the item's height now runs along the floor, so its origin moves half of that
        const c = 0.385; s.put('be_bench', p[0] - Math.sin(yaw) * c, p[1] - Math.cos(yaw) * c, yaw, { y: y + 0.427 + lift, pitch: H, solid: false, shadow: false, force: true });
        if (!lift) { const cs = Math.cos(yaw), sn = Math.sin(yaw), q = (a: number, b: number): [number, number] => [p[0] + a * cs + b * sn, p[1] - a * sn + b * cs]; s.col.addPolygon([q(-1, -0.385), q(1, -0.385), q(1, 0.385), q(-1, 0.385)], 0.85, 'wood', 'prop', y); }
      } else s.put('be_bench', p[0], p[1], yaw, how === 'over' ? { y: y + 1.545 + lift, roll: PI, solid: false, shadow: false, force: true } : { y, solid: { h: 0.77 } });
    };
    if (how === 0) { bench(1.45, 2.42, 0.16, 'stands'); bench(1.36, 5.85, -0.07, 'over'); }
    else if (how === 1) { bench(1.42, 2.36, -0.12, 'fell'); bench(9.45, 8.72, 0.09, 'over'); }
    else if (how === 3) { bench(1.5, 6.9, 0.08, 'over'); bench(9.4, 4.86, -0.1, 'over'); } // (sample_f1_class of the campaign is on this floor: nothing on it)
    else { bench(1.4, 2.4, -0.1, 'stands'); bench(1.5, 2.36, 0.1, 'over'); bench(5.4, 6.86, 0.12, 'over'); }
    const [px, pz] = at(2.6, 2.5); s.papers(px, pz, 1.4, 3, y); // thin things, no collision
  }
}

/** Open Air Theatre: people sat here between two shows. Cones and bins at the low wall as in March 2026, dry almond leaves on the plaza. */
export function theatre(s: Stage): void {
  const y = 1.8, put = (n: string, x: number, z: number, yaw = 0, o = {}) => s.put(n, x, z, yaw, { y, ...o });
  for (const [x, z] of [[5.7, -139.2], [5.1, -143.6], [4.5, -146.4], [4.9, -147.0], [4.4, -147.7]]) put('cone', x, z, x * 7, { solid: false, scale: 1.1 });
  put('trashcan', 4.9, -145.4, 0.3, { solid: false }); put('trashcan', 4.4, -148.6, 1.3, { solid: false }); put('trashbag', 5.3, -149.4, 0.6); put('bucket', 5.5, -141.0, 0.4, { solid: false });
  for (const [x, z, a, w] of [[19.5, -139.8, 0.4, 3.4], [12.5, -143.2, 1.7, 3.0], [23.2, -133.6, 2.6, 3.2], [27.8, -141.0, 0.9, 2.6], [8.2, -147.6, 0.2, 2.6]]) s.decal('leaves', x, z, a, w, w * 0.8, { y, alpha: 0.9 });
  // left on the steps: step number, angle from east
  for (const [n, k, t] of [['backpack', 3, 0.95], ['bottle', 3, 1.0], ['papers_a', 5, 0.72], ['plates', 4, 1.12], ['can', 4, 1.09], ['backpack', 1, 0.55], ['books', 1, 0.6], ['slippers', 6, 1.02], ['bottle', 6, 0.62]] as [string, number, number][]) { const r = 10 + 0.95 * (k + 0.55); s.put(n, 4.6 + r * Math.cos(t), -121.6 - r * Math.sin(t), t * 9, { y: 0.225 * (k + 1), solid: false }); }
  s.belongings(17.4, -141.2, 3.0, 7, y); s.papers(21, -137.4, 2.6, 4, y); s.scatter(['bottle', 'can', 'papers_a', 'slippers'], 14.5, -142.8, 3.0, 7, { y });
  s.body('sheet', 20.2, -143.0, 0.5, y); s.trail([[16.6, -138.6], [18.2, -140.6], [19.8, -142.4]], 0.7, y); s.decal('blood_splat0', 10.6, -124.6, 0.7, 1.5, 1.4, { y: 0.2, alpha: 0.85 });
  s.put('police_barrier', 9.0, -127.4, 0.6, { y: 0.2 }); s.beacon(8.4, -124.4, 0.2); s.beacon(27.2, -137.2, y);
}
