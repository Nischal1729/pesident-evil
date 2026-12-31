import { CAMPAIGN_SPOTS } from '../../sim/campaign/spots';
import { bePt, mrdAt } from '../layout';
import type { PutOpts } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2;
/** yaw of the MRD frame: facing in (+t), out to the forecourt (−t), +s, −s */
export const MRD_YAW = { in: -2.114, out: 1.027, sp: 2.598, sm: -0.543 };
/** BE frame: +d runs into the building (west), +s south */
export const BE_YAW = { in: -H + 0.0626, out: H + 0.0626, sp: 0.0626, sm: PI + 0.0626 };

/** MRD: the box office, the canteen atrium, the hall where the closing show stopped mid-song. */
export function mrd(s: Stage): void {
  const y = 1.806;
  const p = (n: string, a: number, t: number, yaw = 0, o: PutOpts = {}) => { const [x, z] = mrdAt(a, t); s.put(n, x, z, MRD_YAW.out + yaw, { y, ...o }); };
  const W = (a: number, t: number) => mrdAt(a, t);
  const drop = (kind: 'belongings' | 'papers' | 'cans', a: number, t: number, r: number, n: number, yy = y) => { const [x, z] = W(a, t); s[kind](x, z, r, n, yy); };
  // forecourt and doors
  drop('belongings', 1.5, -4.0, 3, 8, 1.806); drop('papers', -5, -3.4, 2.6, 4, 1.806);
  p('police_barrier', 7.8, -3.2, 0.25); p('police_barrier', 10.2, -3.6, -0.2); p('police_barrier', -8.4, -3.4, 0.35, { pitch: H - 0.12, y: y + 0.17, solid: false });
  s.trail([W(3.2, -2.6), W(3.4, 2.2), W(2.2, 5.4), W(0.2, 9.8), W(-1.4, 13.4), W(-2.6, 17.6)], 0.75, y);
  // lobby
  p('barricade_pile', -2.6, 1.1, PI, { solid: { h: 1.2, pad: -0.1 } }); drop('papers', 4.4, 5, 3.4, 7); drop('belongings', -6, 5, 3.4, 9); drop('cans', 9, 7, 2.2, 4);
  p('standee', 6.4, 9.7, 0.2); p('standee', -0.4, 11.9, -0.6, { pitch: -H + 0.05 }); { const [x, z] = W(5.6, 7.4); s.fallenChairs('chair', x, z, 1.8, 4, y); s.body('sheet', ...W(8.8, 4.2), 0.6, y); }
  p('banner_torn', -6.4, 0.42, 0, { y: y + 2.7 }); p('banner', 6.6, 0.42, 0, { y: y + 2.75 });
  { const [x, z] = W(-9.4, 7.2); s.body('blanket', x, z, 2.2, y); }
  // atrium: half a canteen, half a shelter
  drop('belongings', -4, 24, 5.5, 12); drop('papers', 2, 25, 5, 7); drop('cans', -9, 29, 3, 6);
  p('lpg', 7.6, 17.4); p('lpg', 8.0, 17.9, 1, { roll: H, y: y + 0.22, solid: false }); p('cart', -11.6, 20.0, H, { solid: 'box' }); p('vessel', 6.8, 16.9, 0.4); p('vessel', 7.0, 19.2, 1.4, { roll: 1.4, y: y + 0.26 }); p('plates', -5.2, 21.5, 0.4, { y: y + 0.76 }); p('plates', -0.9, 27.3, 1.4, { y: y + 0.76 }); p('gallon', 4.7, 29.4, 1, { y: y + 0.76 });
  p('mattress', -12.6, 30.6, 0.3); p('bed_b', -11.2, 30.4, 0.2); p('blankets', -13.2, 28.9, 0.6); { const [x, z] = W(-12.2, 28.6); s.candles(x, z, y); }
  { const [x, z] = W(-1.6, 24.4); s.decal('blood_pool', x, z, 0.4, 2.2, 1.9, { y, alpha: 0.9 }); } s.trail([W(-1.6, 24.4), W(-3.6, 28.6), W(-5.2, 33.2), W(-5.4, 37.6)], 0.8, y);
  p('extinguisher', 2.6, 20.1, 1, { roll: 1.5, y: y + 0.13 }); { const [x, z] = W(2.6, 24); s.fallenChairs('chair', x, z, 3.2, 5, y); }
  // gallery on the 1st floor
  { const [x, z] = W(-13.4, 24); s.belongings(x, z, 2.4, 5, 6.21); s.papers(...W(-1, 17.2), 3, 4, 6.21); s.body('sheet', ...W(-13.8, 29.8), MRD_YAW.sp, 6.21); s.put('bucket', ...W(6.4, 18), 1, { y: 6.21 }); }
  examHall(s, p, W);
}

/**
 * The auditorium: the exam that nobody ended. Everything is in its place, and that is what is wrong with it. The seats
 * come from the simulation (CAMPAIGN_SPOTS.exam, seven files of five); the bodies on them are the campaign's.
 */
function examHall(s: Stage, p: (n: string, a: number, t: number, yaw?: number, o?: PutOpts) => void, W: (a: number, t: number) => [number, number]): void {
  const c = 0.068, st = 1.006, S = CAMPAIGN_SPOTS;
  // characters look along (−sin, −cos) of their yaw, props along (+sin, +cos)
  const yaw = S.examFace + PI, fx = Math.sin(yaw), fz = Math.cos(yaw);
  const desk = (x: number, z: number, empty = false) => {
    const j = s.span(-0.055, 0.055), side = s.span(-0.05, 0.05), d = 0.54 + s.span(-0.02, 0.03);
    s.put('desk_exam', x + fx * d + fz * side, z + fz * d - fx * side, yaw + PI + j, { y: c, solid: { h: 0.77 }, force: true });
    if (empty) s.put('chair', x - fx * 0.55 + fz * 0.3, z - fz * 0.55 - fx * 0.3, yaw + 0.5, { y: c + 0.22, pitch: -H - 0.1, solid: false, force: true, shadow: false });
    else s.put('chair', x + fx * 0.05 + fz * side, z + fz * 0.05 - fx * side, yaw + j * 1.6, { y: c, solid: false, force: true });
  };
  for (const [x, z] of S.exam) desk(x, z);
  for (const t of [48.1, 53.1]) desk(...W(-16.1, t), true); // two left early
  // "all bags at the front": 35 of them, in rows against the stage
  let n = 0;
  const bag = (kind: string, a: number, t: number, y = c, o: PutOpts = {}) => { p(kind, a, t, s.span(-0.12, 0.12), { y, solid: false, force: true, ...o }); n++; };
  for (let k = 0; k < 13; k++) bag('backpack', -10.6 + k * 0.38, 58.72);
  for (let k = 0; k < 12; k++) bag('backpack', -10.4 + k * 0.38, 58.4);
  for (let k = 0; k < 3; k++) bag('backpack', -9.6 + k * 1.1, 58.56, c + 0.45, { pitch: -H, shadow: false });
  for (let k = 0; k < 4; k++) bag('duffel', -10.2 + k * 0.72, 58.08);
  for (let k = 0; k < 3; k++) bag('trolley', -7.2 + k * 0.42, 58.06);
  if (import.meta.env.DEV && n !== 35) console.warn('[dressing] bags at the front:', n);
  s.col.addPolygon([W(-10.85, 57.92), W(-5.75, 57.92), W(-5.75, 58.95), W(-10.85, 58.95)], 0.5, 'wood', 'prop', 0);
  p('desk', -4.7, 58.42, 0.03, { y: c, solid: { h: 0.77 } }); p('phones', -4.72, 58.42, 0.02, { y: c + 0.77 });
  { const [x, z] = W(-11.75, 58.955); s.d.poster('bags_front', x, 0.66, z, MRD_YAW.out, 1.15, undefined, { big: true }); }
  // the invigilator's table and the board; the clock over the stage stopped when the exam did
  p('table', -3.6, 60.6, PI + 0.03, { y: st, solid: { h: 0.75 } }); p('chair', -3.5, 61.35, 0.12, { y: st, solid: false }); p('crate', -3.35, 60.72, 0.2, { y: st, solid: false });
  p('booklets', -4.05, 60.55, 0.06, { y: st + 0.75 }); p('booklets', -3.55, 60.68, -0.1, { y: st + 0.75 }); p('jug', -3.05, 60.62, 0.4, { y: st + 0.75 }); p('clipboard', -3.45, 60.42, 0.2, { y: st + 0.75 });
  p('examboard', -1.55, 62.2, -0.14, { y: st, solid: 'box' });
  p('wallclock', -5.4, 58.69, 0, { y: 9.3, scale: 1.7, force: true, shadow: false, big: true });
  for (const a of [-13.0, -9.2, -5.4]) p('banner', a, 59.05, PI, { y: st - 0.02 });
  // backstage: what the festival crew left, and what the first hour left
  p('screen_fallen', -9.0, 64.0, PI + 0.1, { y: st }); p('speaker', -13.4, 60.3, PI + 0.2, { y: st }); p('flightcase', -13.0, 62.2, 0.3, { y: st }); p('flightcase', -12.95, 62.2, 0.15, { y: st + 0.59, solid: false });
  p('truss', -7.6, 65.6, 0.08, { y: st, solid: { h: 0.34 } }); p('parcan', -11.2, 63.4, 1, { y: st }); p('parcan', -5.8, 64.6, 2.2, { y: st }); p('cable', -10.6, 63.0, 0.4, { y: st }); p('cable', -5.2, 63.4, 1.8, { y: st }); p('tv', -14.6, 61.8, PI + 0.5, { y: st });
  // the doors: here people did run
  for (let k = 0; k < 9; k++) { const [x, z] = W(-5.4 + s.span(-4.6, 4.6), 39.4 + Math.floor(s.R() * 2.4) + 0.55); const fy = s.col.groundAt(x, z, 2.3); if (fy > 0.9) s.put(s.pick(['backpack', 'bottle', 'helmet', 'papers_b', 'cans', 'slippers', 'shoe']), x, z, s.turn(), { y: fy + 0.01 }); }
}

/** BE block: Dr. Kamath's floor is at the top; below it the building did not hold. */
export function beBlock(s: Stage): void {
  const G = 0.454, F1 = 3.954, F2 = 7.454;
  const p = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw + 0.0626, { y: G, ...o });
  // hall
  p('barricade_pile', -13.0, -162.9, H, { solid: { h: 1.2, pad: -0.15 } }); s.belongings(-9.4, -159.2, 1.8, 4, G); s.papers(-15.4, -159.4, 2, 5, G); s.fallenChairs('chair', -18.6, -162.4, 2, 4, G);
  s.trail([[-12.2, -159.4], [-17.2, -161.2], [-20.0, -163.8], [-26.4, -163.9]], 0.75, G); s.trail([[-28.2, -158.6], [-31.4, -157.8], [-36.6, -156.6]], 0.7, G, 0.7, true); s.body('sheet', -33.0, -154.6, 1.2, G); s.body('sheet', -34.2, -154.3, 1.3, G);
  p('biobin', -25.6, -164.4, 0.2); p('biobin', -25.1, -164.45, -0.1); p('police_barrier', -21.4, -157.8, H + 0.2); p('wheelchair', -15.6, -163.3, 0.8); p('stretcher', -36.4, -162.6, 0.6); s.decal('blood_pool', -36.4, -162.6, 0.3, 1.6, 1.3, { y: G, alpha: 0.8 });
  s.papers(-38, -170, 3.6, 6, G); s.belongings(-34, -147, 3, 5, G); s.belongings(-22.2, -172, 2, 3, G);
  // 1st floor
  const f1 = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => p(n, x, z, yaw, { y: F1, ...o });
  s.papers(-30, -164.2, 4, 6, F1); s.belongings(-39, -163, 2.4, 5, F1); s.trail([[-37.4, -155.4], [-39.0, -160.4], [-34.8, -163.8]], 0.7, F1, 0.75, true); f1('cardbox', -26.8, -164.2, 0.3); f1('biobin', -36.0, -164.3, 0.1); f1('extinguisher', -22.3, -164.0, 0, { roll: 1.5, y: F1 + 0.13 }); s.fallenChairs('chair', -28.5, -152.2, 1.8, 3, F1); f1('barricade_pile', -36.9, -151.7, PI + 0.1, { solid: { h: 1.2, pad: -0.2 } });
  f1('microscope', -40.6, -175.2, 1.4, { y: F1 + 0.76 }); f1('glassware', -37.6, -172.8, 0.4, { y: F1 + 0.76 }); s.decal('spill', -39.0, -172.3, 0.4, 1.8, 1.4, { y: F1, alpha: 0.9 });
  // 2nd floor: the bio lab (north-east room) and its cold store
  const f2 = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => p(n, x, z, yaw, { y: F2, ...o });
  s.papers(-26, -164.3, 3, 4, F2); s.belongings(-22.4, -160, 2, 4, F2); f2('biobin', -24.4, -164.6, 0.1); f2('biobin', -30.4, -164.6, -0.2); f2('trashbag', -31.2, -164.4, 0.6); f2('trashbag', -31.7, -164.2, 1.6); f2('almirah', -36.6, -164.55, PI, { roll: 0, solid: { h: 1.9 } });
  s.d.poster('biohaz', -23.0, F2 + 1.6, -165.9, 0.0626, 0.5); s.d.poster('notice_out', -28.6, F2 + 1.65, -165.72, 0.0626, 0.8);
  f2('fridge', -31.55, -176.0, H, { solid: 'box' }); f2('fridge', -31.5, -175.3, H, { solid: 'box' }); f2('rack_loaded', -31.45, -169.2, H, { solid: 'box' }); f2('biobin', -31.5, -174.4, H); f2('biobin', -31.45, -168.3, H);
  for (const [n, x, z] of [['microscope', -29.4, -176.0], ['glassware', -29.45, -174.4], ['glassware', -26.8, -176.0], ['microscope', -26.85, -174.2], ['glassware', -26.6, -170.4], ['clipboard', -29.2, -170.6], ['glassware', -23.75, -170.6], ['microscope', -23.7, -168.9], ['books', -26.5, -168.6]] as const) f2(n, x, z, s.span(1.2, 2), { y: F2 + 0.76 });
  s.decal('spill', -25.2, -173.2, 0.8, 2.2, 1.7, { y: F2, alpha: 0.95 }); s.decal('glass', -25.6, -172.6, 0.2, 1.3, 1, { y: F2 }); s.trail([[-22.4, -166.8], [-22.2, -170.8], [-24.6, -172.6]], 0.7, F2); s.body('sheet', -21.9, -174.6, 0.1, F2);
  f2('floodlight', -30.8, -166.8, 0.6, { scale: 0.9 }); f2('cable', -29.9, -167.0, 0.4); s.d.decal('glow', -28.2, -172.0, 0, 7, 5, { y: F2, alpha: 0.18, color: 0x7dffe0 });
  f2('bed_c', -30.9, -140.9, 0.1); f2('stove', -30.6, -142.6, 0.4); f2('watercan', -30.9, -143.4, 0.4); s.lantern(-30.0, -141.6, F2);
  void bePt;
}
