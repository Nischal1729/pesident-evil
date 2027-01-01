import { warmLight } from './warm';
import { DRIVE_THROUGH, driveFootpathZ, GJB_EAST, GJB_G, GJB_LOBBY, gjbcEastX } from '../layout';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2;
/** drawn floors: storey of the side entrance, L1 hall, Quad and covered plaza, L2 */
const G = GJB_G.y + 0.03, L1 = 6.03, Q = 6.045, L2 = 10.33;

/** Fire service: hose cabinets beside the piers of the east face, extinguishers along the podium's road face and indoors. */
function fireCabinets(s: Stage): void {
  for (const z of [GJB_EAST.colZ(14) + 1.7, GJB_EAST.colZ(9) + 1.6, GJB_EAST.colZ(4) + 1.6]) s.put('hosebox', gjbcEastX(z) + 0.75, z, H, { y: GJB_EAST.floor, solid: false, force: true, tilt: false });
  for (let x = DRIVE_THROUGH.x0 + 6; x < DRIVE_THROUGH.x1 - 2; x += 9) s.put('extbox', x, driveFootpathZ(x) + 0.005, PI, { y: 1.0, solid: false, force: true, tilt: false, shadow: false });
  // indoors: beside the racks in the admission hall, in the galleries of the sports hall, by the steps in the vestibule
  for (const [x, z, r] of [[50.15, -107.28, 0], [22.82, -97.6, H], [20.27, -58.9, H], [58.88, -69.0, -H], [58.88, -37.4, -H], [46.78, -107.75, -H]]) s.put('extbox', x, z, r, { y: GJB_G.y + 1.0, solid: false, force: true, tilt: false, shadow: false });
}

/** GJB ground floor: the exam was still on when the doors burst; whoever got out of it tried the admission hall and the sports hall. */
export function gjbGround(s: Stage): void {
  fireCabinets(s);
  // entrance lobby: the reception as a last stand, the way to the stairs drawn in red
  const F = GJB_LOBBY.floor + 0.02;
  s.trail([[83.6, -109.4], [81.2, -109.0]], 0.75, GJB_EAST.floor + 0.01); s.trail([[79.4, -108.8], [77.4, -107.2], [77.6, -104.4], [78.6, -102.0]], 0.75, F); s.decal('blood_pool', 77.2, -106.4, 0.5, 1.7, 1.5, { y: F, alpha: 0.85 });
  s.papers(74.8, -108.0, 2.6, 5, F); s.belongings(75.6, -109.6, 1.6, 5, F); s.cans(67.0, -108.6, 1.2, 3, F); s.fallenChairs('chair', 76.4, -103.4, 1.0, 2, F);
  s.put('barricade_pile', 78.0, -111.0, 0.5, { y: F, solid: { h: 1.2, pad: -0.1 } });
  s.put('standee', 70.0, -109.2, PI - 0.4, { y: F }); s.put('standee', 71.6, -112.6, PI + 0.5, { y: F, pitch: -H + 0.05 });
  s.put('balloons', 73.5, -101.9, 1.4, { y: F + 1.7 }); s.put('bunting', 71.25, -103.4, H, { y: F + 1.5 });
  s.put('phones', 73.5, -104.6, 0.2 + H, { y: F + 1.12 }); s.put('clipboard', 73.5, -103.5, 0.5, { y: F + 1.12 }); s.put('can', 73.45, -103.0, 0, { y: F + 1.12 }); s.lantern(73.5, -102.4, F + 1.12, F);
  s.body('blanket', 73.0, -113.6, 1.5, F); s.put('wheelchair', 78.4, -106.4, 2.2, { y: F });
  // admissions lounge: a line that never moved on
  s.papers(64.4, -100.4, 1.2, 3, F); s.papers(67.9, -90.4, 1.2, 4, F); s.belongings(64.2, -90.6, 0.9, 4, F); s.belongings(68.1, -96.6, 0.8, 3, F); s.trail([[65.6, -107.6], [64.5, -104.6], [64.3, -96.0], [64.6, -90.6], [65.2, -84.2], [62.8, -82.2]], 0.65, F);
  s.put('toran', 58.9, -82.2, H, { y: 2.85 });
  // vestibule: a queue for a desk that is not there any more; the way out to the road
  s.trail([[41.2, -111.2], [41.6, -109.0], [44.6, -106.8], [47.4, -105.5], [50.2, -104.2]], 0.65, G, 0.75, true); s.papers(39.4, -106.8, 2.6, 5, G); s.belongings(44.4, -107.6, 1.6, 4, G); s.put('cardbox', 46.2, -108.1, 0.3, { y: G }); s.put('trashcan', 45.9, -105.2, 0.6, { y: G, solid: false });
  s.body('sheet', 36.6, -107.9, 0.4, G); s.put('wetfloor', 43.4, -107.4, 0.6, { y: G });
  // admission hall: forms, bags at the chairs, a stretcher on its way to the exam centre
  s.papers(50.2, -100.6, 3.2, 8, G); s.papers(31.5, -94.6, 4.4, 6, G); s.papers(26.4, -102.4, 3.6, 4, G); s.belongings(47.7, -101.2, 2.2, 6, G); s.belongings(46.6, -93.2, 2.0, 5, G); s.belongings(24.6, -98.8, 2.0, 4, G);
  s.fallenChairs('chair', 30.8, -102.6, 1.6, 3, G); s.put('stretcher', 25.2, -96.4, 0.5, { y: G }); s.trail([[50.6, -99.6], [47.2, -96.4], [40.2, -94.2], [31.4, -95.2], [25.4, -93.9], [22.2, -93.0]], 0.7, G);
  s.decal('blood_pool', 38.2, -93.9, 0.5, 1.8, 1.5, { y: G, alpha: 0.85 }); s.put('school_desk', 30.6, -105.5, 0.15, { y: G, solid: { h: 0.75 } }); s.put('school_desk', 31.7, -105.4, -0.1, { y: G, solid: { h: 0.75 } });
  s.put('whiteboard', 27.0, -105.6, 0.1, { y: G }); s.put('extinguisher', 33.0, -99.0, 1, { y: G + 0.087, roll: 1.5 }); s.decal('blood_hand', 29.0, -105.97, 0, 0.5, 0.5, { y: 1.65, pitch: H, alpha: 0.9 });
  // galleries: the ones who watched from above
  s.trail([[53.2, -88.4], [53.0, -80.2], [53.6, -71.0], [53.1, -60.6]], 0.7, G); s.papers(56.9, -76.0, 2.4, 3, G); s.belongings(56.8, -55.4, 2.2, 5, G); s.belongings(22.6, -66.0, 1.6, 4, G); s.body('blanket', 57.6, -47.8, 1.4, G); s.papers(37.5, -29.6, 4, 4, G); s.belongings(47.2, -28.6, 2.2, 4, G);
  s.fallenChairs('chair', 56.6, -90.2, 1.2, 2, G); s.put('barricade_pile', 57.2, -33.6, 0.5, { y: G, solid: { h: 1.2, pad: -0.15 } }); s.lantern(36.0, -33.2, G); s.cans(36.6, -32.8, 0.8, 4, G);
  // court and foyer: beds for the night in rows on the mats, the cup table still set
  const K = -5.97, M = -3.17;
  for (const [x, z, r] of [[28.6, -41.5, 0.06], [30.9, -41.3, -0.05], [33.6, -41.6, 0.08], [28.5, -38.3, -0.1], [31.2, -38.1, 0.04]]) s.put('mattress', x, z, r, { y: K }); for (const [x, z, r] of [[28.5, -40.5, 0.4], [33.4, -40.5, 1.2], [31.1, -37.2, 0.2]]) s.put('blankets', x, z, r, { y: K });
  s.belongings(31.0, -39.7, 3.2, 8, K); s.cans(29.2, -46.6, 1.2, 4, K); s.lantern(30.1, -39.8, K); s.body('sheet', 46.8, -80.8, 0.2, K); s.body('sheet', 48.3, -80.6, 0.1, K); s.body('blanket', 47.4, -77.9, 1.5, K);
  s.papers(39.5, -58.4, 5, 5, K); s.trail([[46.9, -79.6], [44.2, -74.6], [41.0, -70.2], [33.2, -64.0], [31.4, -55.6]], 0.75, K); s.decal('blood_pool', 31.0, -54.6, 0.2, 2.0, 1.7, { y: K, alpha: 0.85 }); s.belongings(42.0, -44.0, 4.2, 5, K); s.fallenChairs('chair', 45.8, -69.6, 1.4, 3, K);
  s.papers(40.6, -95.3, 1.8, 4, M); s.papers(45.4, -95.4, 1.6, 2, M); s.belongings(30.4, -95.3, 1.7, 5, M); s.fallenChairs('chair', 47.8, -95.2, 1.2, 2, M); s.papers(44.0, -27.8, 1.8, 3, M); s.belongings(38.0, -27.8, 1.8, 4, M);
}

/** L1: red cafe, Quad and covered plaza. Exams outdoors on one side, the fest on the other. */
export function gjbQuad(s: Stage): void {
  // cafe: forms everywhere
  s.papers(66, -80.2, 4, 6, L1); s.papers(69, -89, 3.6, 5, L1); s.belongings(69.4, -82.0, 3, 6, L1); s.fallenChairs('chair', 73.6, -79.4, 1.4, 2, L1); s.trail([[76.2, -89.4], [76.0, -86.6], [75.0, -82.6], [71.4, -79.6], [62.4, -80.2], [59.6, -80.6]], 0.7, L1); s.body('sheet', 63.6, -82.4, 1.3, L1);
  // --- the open-air exam: a grid of desks, some knocked over, the invigilator's table facing them
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
    const x = 24.6 + c * 3.4 + s.span(-0.15, 0.15), z = -45.5 + r * 3.1 + s.span(-0.15, 0.15), k = s.R();
    if (k < 0.12) continue;
    if (k < 0.3) { s.put('desk', x, z, s.span(-0.8, 0.8), { y: Q + 0.24, roll: H * (s.R() < 0.5 ? 1 : -1), solid: { h: 0.65, l: 1.0 }, shadow: 0.5 }); s.papers(x, z, 1.1, 1, Q); }
    else { const yaw = PI + s.span(-0.12, 0.12); s.put(k < 0.75 ? 'desk_exam' : 'desk', x, z, yaw, { y: Q, solid: { h: 0.77 } }); }
    const f = s.R();
    if (f < 0.5) s.put('chair', x + s.span(-0.2, 0.2), z + 0.62, PI + s.span(-0.4, 0.4), { y: Q }); else if (f < 0.85) s.fallenChairs('chair', x, z + 0.9, 0.5, 1, Q);
  }
  s.put('table', 29.7, -50.4, 0.06, { y: Q, solid: { h: 0.75 } }); s.put('clipboard', 29.4, -50.4, 0.3, { y: Q + 0.75 }); s.put('books', 30.1, -50.3, 0.3, { y: Q + 0.75 }); s.put('megaphone', 29.9, -50.5, 2.6, { y: Q + 0.75 }); s.put('whiteboard', 33.4, -51.4, 0.35, { y: Q });
  s.d.poster('poster_silence', 29.7, Q + 0.42, -50.0, 0, 0.7); s.d.poster('poster_silence', 29.7, Q + 0.42, -50.015, PI, 0.7); // printed on both sides: the table is open below
  s.papers(30, -38, 8, 14, Q); s.belongings(31.5, -39, 7.5, 10, Q);
  s.decal('blood_pool', 34.6, -41.6, 0.4, 2, 1.7, { y: Q, alpha: 0.85 }); s.trail([[34.8, -41.4], [39.0, -39.8], [46.5, -37.4], [52.4, -36.2], [56.4, -37.0]], 0.75, Q); s.body('sheet', 57.2, -38.6, 0.2, Q); s.body('bag', 57.3, -41.4, 0.1, Q); s.body('bag', 57.2, -43.8, 0.05, Q);
  // --- the fest at the north end: stalls against the west arcade, bunting between the columns and the planters
  const stall = (x: number, z: number, yaw: number) => { s.put('stall_up', x, z, yaw, { y: Q }); s.col.addPolygon([[x - 0.35, z - 1.35], [x + 0.35, z - 1.35], [x + 0.35, z + 1.35], [x - 0.35, z + 1.35]], 1.0, 'wood', 'prop', 6); };
  stall(23.0, -86.0, H); stall(23.0, -76.6, H); s.put('stall_fallen', 24.2, -81.4, H + 0.2, { y: Q, solid: false });
  for (const z of [-90.5, -81.4, -72.0]) { s.put('bunting', 23.1, z + 2.2, 0.05, { y: 9.15 }); s.put('bunting', 28.05, z + 2.2, -0.04, { y: 9.05 }); s.put('bunting', 33.0, z + 2.2, 0.03, { y: 9.0 }); s.put('bunting', 37.9, z + 2.2, -0.03, { y: 9.05 }); s.pole(42.75, z + 2.3, 3.2, Q); s.pole(20.9, z + 2.1, 3.2, Q); s.put('bunting', 40.4, z + 2.2, 0, { y: 9.1 }); }
  s.put('standee', 25.9, -88.5, H + 0.3, { y: Q }); s.put('standee', 25.6, -73.8, H - 0.4, { y: Q, pitch: -H + 0.05 });
  s.cans(26.5, -80.4, 4.2, 16, Q); s.cans(30, -86, 4.4, 9, Q); for (const [x, z, h] of [[21.7, -89.0, 0], [21.7, -88.6, 0], [21.7, -88.8, 0.26], [22.1, -78.9, 0]]) s.put('carton', x, z, H + s.span(-0.2, 0.2), { y: Q + h });
  s.put('speaker', 27.2, -91.2, 0.6, { y: Q }); s.put('speaker', 36.6, -91.4, -0.5, { y: Q }); s.put('banner', 32.0, -92.7, 0, { y: 8.9 }); s.pole(30.1, -92.7, 3.0, Q); s.pole(33.9, -92.7, 3.0, Q); s.put('fan', 38.2, -90.7, -0.5, { y: Q });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const x = 28.4 + c * 1.25, z = -86.8 + r * 1.5; if (s.R() < 0.4) s.put('chair', x, z, PI + s.span(-0.3, 0.3), { y: Q }); else if (s.R() < 0.75) s.fallenChairs('chair', x, z, 0.7, 1, Q); }
  s.put('wheelchair', 38.6, -76, 1, { y: Q }); s.trail([[37.6, -84.8], [40.4, -79.6], [44.6, -76.8], [50.2, -77.6], [57.6, -79.6]], 0.75, Q);
  // --- plaza under the block: the wall of the missing
  s.put('notice', 41.5, -96.52, 0, { y: Q + 0.55, solid: false }); for (const [x, h] of [[29.35, 1.66], [29.95, 1.72], [30.5, 1.63], [31.15, 1.7], [31.7, 1.64], [32.35, 1.71], [29.6, 1.12], [30.25, 1.05], [31.45, 1.09], [32.05, 1.13]]) s.d.poster('poster_missing', x, Q + h, -97.03, 0, 0.38); // on the pinboard (gjbc.ts)
  s.candles(30.2, -96.3, Q); s.candles(31.5, -96.2, Q); s.candles(42.6, -96.2, Q); s.scatter(['candles', 'bottle', 'slippers'], 31, -95.6, 1.2, 3, { y: Q }); s.put('blankets', 32.6, -96.0, 0.5, { y: Q });
  s.belongings(38, -102, 6, 9, Q); s.papers(30, -101.5, 5, 5, Q); s.put('police_barrier', 24.6, -103.4, 1.2, { y: Q }); s.put('police_barrier', 24.2, -101.0, 1.9, { y: Q }); s.put('stretcher', 46.2, -100.6, 0.5, { y: Q }); s.body('bag', 47.6, -101.6, 0.4, Q);
  // south half and arcades
  s.belongings(48.6, -58, 4.5, 8, Q); s.belongings(27, -62, 4.5, 6, Q); s.cans(36, -66, 5, 7, Q); s.papers(48, -26, 4, 5, Q); s.put('trashbag', 58.2, -52.6, 1, { y: Q }); s.put('trashbag', 58.3, -53.3, 2, { y: Q }); s.put('mattress', 57.4, -61.4, 0.1, { y: Q }); s.put('blankets', 57.4, -62.2, 0.4, { y: Q + 0.12 }); s.put('bottle', 56.3, -61, 0.4, { y: Q });
  s.fallenChairs('chair', 50.5, -47, 3, 4, Q); s.body('sheet', 24.0, -27.4, 1.9, Q); s.trail([[27.2, -23.4], [25, -26.6]], 0.6, Q);
}

/** The L2 lounge: the only warm room left. Free wall spots for the shops are in anchors.ts (SAFE_ROOM). */
export function safeRoom(s: Stage): void {
  const y = L2, put = (n: string, x: number, z: number, yaw = 0, o = {}) => s.put(n, x, z, yaw, { y, ...o });
  // beds in the middle, heads together
  put('bed_a', 61.9, -80.0, 0.04, { solid: false }); put('bed_b', 63.15, -80.05, -0.05, { solid: false }); put('bed_c', 64.4, -79.95, 0.03, { solid: false }); put('mat_roll', 65.4, -80.5, 1.5); put('blankets', 65.35, -79.4, 0.3);
  put('backpack', 61.15, -80.7, 0.5); put('backpack', 65.3, -81.0, 2.0); put('slippers', 62.4, -78.7, 0.2); put('slippers', 64.2, -78.75, 0.5); put('laptop', 63.7, -78.85, 0.3); put('books', 61.4, -78.75, 0.7); s.lantern(63.8, -81.2, y); s.candles(65.25, -78.65, y);
  // the table everybody eats at
  s.lantern(67.35, -79.95, y + 0.76, y); put('plates', 67.1, -79.6, 0.2, { y: y + 0.76 }); put('gallon', 67.7, -80.25, 0.6, { y: y + 0.76 }); put('phones', 67.2, -80.3, 1.3, { y: y + 0.76 });
  put('carrom', 60.6, -78.9, 0.2, {}); put('stool', 60.05, -78.6, 0.4);
  // stores along the stair railing
  for (const [x, z] of [[71.15, -79.0], [71.45, -78.85], [71.2, -78.72], [71.75, -79.02]]) put('watercan', x, z, s.turn(), { solid: 'round' });
  put('sacks', 72.6, -78.95, PI); put('rack_loaded', 73.85, -78.92, PI, { solid: 'box' }); put('crate', 74.75, -78.95, 0.1); put('crate', 74.78, -78.95, -0.12, { y: y + 0.26 }); put('stove', 75.5, -78.95, PI, {}); put('vessel', 74.77, -78.95, 0.5, { y: y + 0.51 }); put('lpg', 76.2, -78.85, 0.3);
  s.d.decal('glow', 75.5, -79.3, 0, 2.2, 2.2, { y, alpha: 0.2, color: 0xff8a3a }); warmLight(75.5, y + 0.6, -79.3, 2.2, 3.8, 0xff7a30, 1);
  // planning corner
  put('whiteboard', 70.3, -83.35, 0.04, { solid: { h: 1.9, l: 0.3 } }); put('stool', 69.35, -82.6, 0.4); put('cardbox', 71.45, -83.45, 0.3); put('stool', 71.1, -82.3, 2.1);
  // posters, notices
  s.d.poster('notice_safe', 69.0 - 6.2, y + 1.62, -76.225, PI, 0.95); for (const [x, h] of [[64.1, 1.5], [64.6, 1.62], [65.08, 1.48]]) s.d.poster('poster_missing', x, y + h, -76.225, PI, 0.4);
  s.d.poster('notice_safe', 79.9, y + 1.7, -83.68, 0, 0.9);
  // light: strings from wall to wall
  for (const [x, z, a] of [[62.3, -81.9, 0.06], [68.2, -81.6, -0.08], [74.1, -81.5, 0.08], [79.6, -80.2, -0.75], [62.4, -78.3, -0.06], [68.0, -78.2, 0.06]]) s.put('stringlights', x, z, a, { y: y + 2.72 });
  for (const [x, z] of [[62.5, -82.2], [66.4, -82.0], [70.3, -81.9], [74.4, -81.6], [78.6, -80.4]]) s.d.decal('glow', x, z, 0, 5, 3.6, { y, alpha: 0.08, color: 0xffb766 });
  for (const [x, z] of [[62.6, -80.6], [69.4, -80.4], [76.6, -80.2]]) warmLight(x, y + 2.35, z, 15, 9.5, 0xffb070);
  // by the stair: what they push across it at night
  put('barricade_pile', 81.35, -80.4, -H - 0.1, { solid: { h: 1.2, pad: -0.15 } }); put('cricket', 81.9, -82.0, 0.3); put('lathi', 81.6, -78.9, 1.4);
  // classroom A: a small ward on the dais; B: the studio they cannibalise for parts
  put('cot', 68.9, -91.4, 0.04, { y: y + 0.03 }); put('iv_stand', 68.2, -90.6, 0.4, { y: y + 0.03 }); put('cot', 68.9, -89.0, -0.05, { y: y + 0.03 }); s.d.poster('relief_cross', 69.93, y + 1.75, -90.2, -H, 0.55);
  put('bed_b', 60.4, -85.3, H + 0.05); put('bed_a', 62.6, -85.25, H - 0.04); put('clothes', 63.9, -84.7, 0.4); put('suitcase', 65.1, -84.5, 0.1);
  put('pc_on', 74.8, -88.5, 0.3, { y: y + 0.78 }); put('cable', 75.9, -88.4, 0.7, { y: y + 0.78 }); put('microscope', 76.3, -88.6, 0.4, { y: y + 0.78 }); put('flightcase', 71.6, -90.9, 0.2, { solid: 'box' }); put('cable', 73.8, -86.4, 1); put('toolbox', 75.4, -88.2, 1.2, { y: y + 0.78 });
}

/** The entrance hall behind the porch: the stair is blocked with desks, visitors' things lie where they were dropped. */
export function gjbHall(s: Stage): void {
  const y = 6.14;
  s.put('barricade_pile', 60.8, -109.0, PI + 0.06, { y, solid: { h: 1.2, pad: -0.15 } });
  s.papers(66.5, -106.8, 3.4, 6, y); s.belongings(72.5, -103.3, 3.0, 5, y); s.belongings(63.6, -111.2, 1.6, 3, y);
  s.fallenChairs('chair', 76.6, -103.4, 1.4, 2, y); s.put('standee', 72.2, -101.6, PI + 0.3, { y });
  s.trail([[68.9, -107.0], [66.2, -108.6], [63.8, -111.4], [62.6, -113.4]], 0.7, y); s.body('sheet', 78.4, -104.6, 1.5, y);
}

/** The walk along the library block's road face (2025 walk 19:31–20:07: scooter by the parking mouth, carton by the planter, drip stains). */
export function roadWalk(s: Stage): void {
  const at = (u: number, o: number): [number, number] => [20 - 0.9955 * u - 0.0946 * o, -106.6 + 0.0946 * u - 0.9955 * o], face = Math.PI + 0.095;
  const [ax, az] = at(29.4, 1.25), [bx, bz] = at(31.2, 1.25);
  s.veh('bike', ax, az, face + 0.35, { color: 0xe9e8e2 }); s.veh('bike', bx, bz, face + 0.1, { color: 0x8f1d1a });
  s.put('cardbox', ...at(19.6, 0.65), 0.25); s.put('carton', ...at(18.6, 1.1), 1.1);
  // condensate under the units, dust and leaves blown against the wall
  for (const u of [7.7, 10.4, 12.9]) { s.decal('dust', ...at(u, 0.55), face, 1.9, 1.1, { alpha: 0.8, color: 0x26282a }); s.decal('dust', ...at(u + 0.25, 1.1), u * 2, 0.7, 1.5, { alpha: 0.65, color: 0x2c2e30 }); }
  for (const [u, o] of [[3.2, 0.7], [16.4, 0.6], [44, 0.6], [57, 0.7], [71, 0.6], [-9.5, 2.2], [-19, 2.4], [-27, 2.3]]) { s.decal('leaves', ...at(u, o), u, 2.2, 1.3, { alpha: 0.9 }); s.decal('dust', ...at(u + 1.5, o), u * 1.3, 3.0, 1.4, { alpha: 0.7 }); }
  // left behind: the watchman's place by the mouth, a tipped barrier, bags dropped on the way to the bridge
  s.put('stool', ...at(27.9, 1.3), 0.4); s.put('lathi', ...at(27.65, 0.5), 0.2); s.put('newspaper', ...at(28.2, 1.9), 1.2); s.put('slippers', ...at(27.6, 1.6), 0.6);
  s.put('police_barrier', ...at(24.4, 1.6), 0.5); s.belongings(...at(40, 2.2), 2.2, 4); s.belongings(...at(9, 1.9), 1.8, 3); s.papers(...at(53, 1.8), 2.4, 3); s.papers(...at(22, 2.4), 2.2, 3);
  s.put('trashbag', ...at(38.4, 0.6), 1); s.put('trashbag', ...at(39.1, 0.7), 2.3); s.put('bucket', ...at(14.1, 0.5), 0.2);
}
