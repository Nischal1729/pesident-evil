import { BE_LEVELS, bePt, mrdAt, type V2 } from '../layout';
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
  s.trail([W(3.2, -2.6), W(3.4, 2.2), W(4.9, 5.4), W(6.3, 8.2), W(6.0, 12), W(5.1, 16.6), W(2.2, 19.4)], 0.75, y);
  // lobby
  p('barricade_pile', -2.6, 1.1, PI, { solid: { h: 1.2, pad: -0.1 } }); drop('papers', 4.4, 5, 3.4, 7); drop('belongings', -6, 5, 3.4, 9); drop('cans', 10.6, 7.6, 1.3, 4);
  p('standee', 7.75, 10.3, 0.2); p('standee', -7.3, 10.2, -0.6, { pitch: -H + 0.05 }); s.body('sheet', ...W(8.4, 7.9), 0.6, y);
  p('banner_torn', -6.4, 0.42, 0, { y: y + 2.7 }); p('banner', 6.6, 0.42, 0, { y: y + 2.75 });
  { const [x, z] = W(-10.4, 8.3); s.body('blanket', x, z, 2.2, y); }
  // somebody slept behind the desk of the accounts section
  p('bed_b', -11.4, 5.75, PI); p('mattress', -11.6, 6.95, 0.1); p('blankets', -13.0, 6.5, 0.6); { const [x, z] = W(-10.2, 6.3); s.candles(x, z, y); }
  // atrium: half a canteen, half a shelter
  drop('belongings', -4, 24, 5.5, 12); drop('papers', 2, 25, 5, 7); drop('cans', -9, 29, 3, 6);
  p('lpg', 9.55, 20.35); p('lpg', 9.0, 20.7, 1, { roll: H, y: y + 0.166, solid: false }); p('cart', -13.0, 17.1, H, { solid: 'box' }); p('vessel', 8.5, 19.8, 0.4); p('vessel_tipped', 8.1, 21.3, 1.4); p('plates', -4.0, 21.3, 0.4, { y: y + 0.752 }); p('plates', -0.3, 24.2, 1.4, { y: y + 0.734 }); p('gallon', 4.5, 31.3, 1, { y: y + 0.752 });
  { const [x, z] = W(-1.7, 22.7); s.decal('blood_pool', x, z, 0.4, 2.2, 1.9, { y, alpha: 0.9 }); } s.trail([W(-1.7, 22.7), W(-2.2, 26.2), W(-2.6, 28.2), W(-4.6, 31.2), W(-5.4, 33.2), W(-5.4, 37.6)], 0.8, y);
  p('extinguisher', 1.3, 19.4, 1, { roll: 1.5, y: y + 0.087 }); { const [x, z] = W(-9.3, 20.6); s.fallenChairs('chair', x, z, 1.6, 3, y); s.fallenChairs('chair', ...W(1.8, 27.0), 0.7, 2, y); }
  // gallery on the 1st floor
  { const [x, z] = W(-13.4, 24); s.belongings(x, z, 2.4, 5, 6.21); s.papers(...W(5.4, 15.6), 1.6, 4, 6.21); s.body('sheet', ...W(-10.4, 30.6), MRD_YAW.sp, 6.21); s.put('bucket', ...W(8.6, 19.0), 1, { y: 6.21 }); }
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
  const block = (a0: number, a1: number, t0: number, t1: number, h: number) => { s.col.addPolygon([W(a0, t0), W(a1, t0), W(a1, t1), W(a0, t1)], h, 'wood', 'chair', F0); };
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

/** BE block, inside (src/world/be/ builds the rooms and their furniture): what the night left behind. Positions in the block's own frame. */
export function beBlock(s: Stage): void {
  const [G, F1, F2] = [BE_LEVELS.G, BE_LEVELS.F1, BE_LEVELS.F2].map((y) => y + 0.004), on = (y: number) => (n: string, a: number, d: number, yaw = 0, o: PutOpts = {}) => { const [x, z] = bePt(a, d); s.put(n, x, z, yaw + 0.0626, { y, ...o }); };
  const p = on(G), f1 = on(F1), f2 = on(F2), T = (l: V2[]) => l.map(([a, d]) => bePt(a, d)), X = (a: number, d: number) => bePt(a, d)[0], Z = (a: number, d: number) => bePt(a, d)[1];
  const papers = (a: number, d: number, r: number, n: number, y: number) => s.papers(X(a, d), Z(a, d), r, n, y), things = (a: number, d: number, r: number, n: number, y: number) => s.belongings(X(a, d), Z(a, d), r, n, y);
  // lobby: desks thrown against the glass, the way people ran
  p('barricade_pile', -3.55, 2.35, H, { solid: { h: 1.2, pad: -0.15 } }); things(0.2, -1, 1.8, 4, G); papers(0, 4.9, 2, 5, G); s.fallenChairs('chair', X(-3.4, 8), Z(-3.4, 8), 2, 4, G); p('police_barrier', 0.9, 11.2, H + 0.2); p('wheelchair', -4.6, 5.2, 0.8);
  s.trail(T([[0.2, 1.8], [-1.6, 7.4], [-6.4, 11.8], [-14.6, 12.4]]), 0.75, G); s.trail(T([[8.2, 11.9], [14.2, 16.4], [20.4, 17.2]]), 0.7, G, 0.7, true);
  // hall
  s.body('sheet', X(-12.4, 22.4), Z(-12.4, 22.4), 1.2, G); s.body('sheet', X(-13.7, 22.6), Z(-13.7, 22.6), 1.3, G); p('biobin', -17.45, 23.6, 0.05, { solid: 'box' }); p('biobin', -16.8, 23.58, -0.04, { solid: 'box' });
  p('stretcher', 15.6, 22.6, H + 0.15); s.decal('blood_pool', X(15.6, 22.6), Z(15.6, 22.6), 0.3, 1.6, 1.3, { y: G, alpha: 0.8 }); papers(-22.5, 16.5, 2.2, 6, G); things(20.5, 14, 3, 6, G); things(-23, 12, 2, 4, G); papers(3, 35.9, 2, 4, G); things(34, 26, 3, 5, G); papers(28.6, 24, 1.8, 4, G);
  papers(-34.5, 24, 2, 5, G); papers(17, 40.8, 2, 7, G); papers(21, 3, 2, 3, G); things(-13, 26.5, 2, 3, G);
  // 1st floor: galleries and the class rooms behind them
  papers(-12, 11.9, 3, 6, F1); things(14, 11.9, 2.6, 5, F1); s.trail(T([[2, 11.8], [9.5, 12.0], [17, 11.7], [24.3, 13.5]]), 0.7, F1, 0.75, true); f1('cardbox', -24.9, 20.4, 0.3); f1('biobin', 21.5, 11.0, 0.06, { solid: 'box' }); f1('extinguisher', -8.2, 11.1, 0, { roll: 1.5, y: F1 + 0.087 }); s.fallenChairs('chair', X(-11, 22.6), Z(-11, 22.6), 1.8, 3, F1); f1('barricade_pile', 34.8, 29.4, PI + 0.1, { solid: { h: 1.2, pad: -0.2 } });
  papers(-33, 18, 2, 5, F1); papers(18, 42.6, 2.5, 5, F1); things(28, 24.6, 2.4, 4, F1); s.decal('spill', X(36, 26), Z(36, 26), 0.4, 1.8, 1.4, { y: F1, alpha: 0.9 }); s.body('sheet', X(3, 35.6), Z(3, 35.6), 1.5, F1);
  // 2nd floor: galleries, then the bio lab (208) with its cold corner
  papers(-15, 11.9, 3, 4, F2); things(16, 11.9, 2, 4, F2); f2('trashbag', 21.1, 11.15, 0.6); f2('trashbag', 21.75, 11.1, 1.6); f2('biobin', 22.5, 23.7, 0.05, { solid: 'box' }); papers(24, 22.4, 1.2, 4, F2);
  { const a = bePt(22.45, 23.92), b = bePt(26.58, 26.2); s.d.poster('biohaz', a[0], F2 + 1.75, a[1], 0.0626 + H, 0.5); s.d.poster('notice_out', b[0], F2 + 1.65, b[1], 0.0626, 0.8); }
  f2('fridge', 9.62, 21.7, 0, { solid: 'box' }); f2('fridge', 9.62, 22.5, 0, { solid: 'box' }); f2('rack_loaded', 9.55, 23.75, 0, { solid: 'box' }); f2('biobin', 15.05, 21.5, H, { solid: 'box' }); f2('biobin', 15.75, 21.5, H, { solid: 'box' });
  for (const [n, a, d] of [['microscope', 12.3, 28.5], ['glassware', 14.2, 27.85], ['glassware', 20.2, 28.5], ['microscope', 22.4, 27.85], ['clipboard', 23.5, 28.5], ['glassware', 13.2, 35.45], ['microscope', 20.6, 36.1], ['books', 22.4, 35.45], ['glassware', 12.5, 40.1], ['microscope', 21.2, 39.45]] as const) f2(n, a, d, s.span(1.2, 2), { y: F2 + 0.886 });
  s.decal('spill', X(18.4, 32.4), Z(18.4, 32.4), 0.8, 2.2, 1.7, { y: F2, alpha: 0.95 }); s.decal('glass', X(17.6, 31.7), Z(17.6, 31.7), 0.2, 1.3, 1, { y: F2 }); s.trail(T([[24.2, 24.8], [25.3, 30.2], [19.4, 32.4]]), 0.7, F2); s.body('sheet', X(13.4, 31.6), Z(13.4, 31.6), 0.1, F2);
  f2('floodlight', 18.0, 25.3, 0.6, { scale: 0.9 }); f2('cable', 18.9, 25.6, 0.4); s.d.decal('glow', X(20, 32.4), Z(20, 32.4), 0, 7, 5, { y: F2, alpha: 0.18, color: 0x7dffe0 });
  // somebody lived behind the service lift for a while
  f2('bed_c', 37.7, 29.3, 0.1); f2('stove', 35.9, 28.6, 0.4); f2('watercan', 35.4, 28.3, 0.4); s.lantern(X(36.3, 29.4), Z(36.3, 29.4), F2);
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
