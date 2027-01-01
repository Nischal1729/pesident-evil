import { POCKET_T } from '../city/plan';
import { BED_WRECKS, ENTRY_CONES, GJB_EAST, ORR, orrPoint } from '../layout';
import { leftOn } from '../vehicleParts';
import type { Stage } from './stage';

const PI = Math.PI;
/** Main gate, admission forecourt, entry road, bus bay. The band of the bus's way out (BUS_ROUTE in anchors.ts) stays clear. */
export function gateAndRoad(s: Stage): void {
  // --- triage: a tent on the north verge, stretchers, and the rows that show how it went
  {
    const f = s.frame(137.5, -140.6, 0);
    f.put('tent', 0, 0, 0, { solid: false, anywhere: true }); // the rescue spot is at its mouth: a tent is for walking into
    for (const [x, z] of [[-1.85, -1.85], [1.85, -1.85], [-1.85, 1.85], [1.85, 1.85]]) { const [px, pz] = f.at(x, z); s.col.addCircle(px, pz, 0.08, 2.4, 'metal', 'prop'); }
    for (const [a, b] of [[[-1.85, -1.85], [1.85, -1.85]], [[-1.85, -1.85], [-1.85, 1.85]], [[1.85, -1.85], [1.85, 1.85]]] as const) s.col.addSegment(f.at(a[0], a[1]), f.at(b[0], b[1]), 0.06, 2.1, 'wood', 'prop'); // canvas on three sides
    f.put('cot', -1.1, -0.3, 0.05); f.put('cot', 1.15, -0.5, -0.06);
    f.put('iv_stand', -0.55, -1.1, 0.4); f.put('iv_stand', 1.75, 0.6, 2.0, { y: undefined, roll: 1.45 });
    f.put('biobin', 0.1, -1.45, 0.1); f.put('stretcher', 0.2, 1.0, 1.9);
    f.put('cardbox', -1.55, 1.2, 0.4); f.put('trashbag', 1.7, -1.7, 0.4); f.put('trashbag', 1.3, -1.95, 1.4);
    f.put('floodlight', 2.7, 1.9, PI + 0.6);
    s.decal('blood_pool', 137.3, -139.4, 0.4, 1.5, 1.2); s.decal('blood_steps', 138.6, -138.0, 1.4, 1.8, 0.7);
    // two rows of the dead, the second one unfinished
    for (let i = 0; i < 6; i++) s.body(s.R() < 0.6 ? 'sheet' : 'bag', 130.4 - i * 1.15, -140.9 + s.span(-0.12, 0.12), s.span(-0.08, 0.08), undefined, i % 2 ? 0.4 : 0.7);
    for (let i = 0; i < 4; i++) s.body(i === 2 ? 'blanket' : 'bag', 130.1 - i * 1.18, -137.9 + s.span(-0.15, 0.15), s.span(-0.1, 0.1), undefined, 0.6);
    s.put('stretcher', 125.0, -137.4, 0.9); s.trail([[133.6, -138.6], [131.0, -138.2]], 0.6);
    s.put('slippers', 131.8, -136.1, 0.8); s.put('backpack', 126.6, -139.6, 2);
    s.put('wheelchair', 140.9, -138.6, 2.4); s.put('wheelchair', 134.0, -135.4, 0.6, { roll: 1.5, y: 0.325, solid: false });
  }
  // --- by the admission hall: people who queued for help
  for (const [x, z, y, k] of [[147.6, -121.2, 1.62, 'sheet'], [145.4, -121.0, 1.5, 'sheet'], [143.0, -120.4, 1.75, 'blanket'], [140.6, -119.9, 1.5, 'bag'], [152.9, -124.9, 0.5, 'sheet']] as const) s.body(k, x, z, y);
  s.trail([[152.6, -124.4], [155.6, -122.9], [158.6, -121.6]], 0.6);
  s.papers(155.2, -122.4, 2.4, 4); s.belongings(144.6, -122.0, 3.4, 9);
  s.put('crutches', 147.0, -121.9, 1.1, { pitch: PI / 2, y: 0.1 });

  // --- the barricade that did not hold: a police line across the road, knocked open in the middle
  for (const [x, z, y] of [[142.4, -138.0, 1.50], [142.1, -135.7, 1.62], [141.2, -133.6, 1.15], [141.4, -124.7, 1.9], [141.9, -122.7, 1.52]]) s.put('police_barrier', x, z, y);
  s.put('police_barrier', 138.9, -132.4, 0.5, { pitch: PI / 2 - 0.12, y: 0.22, solid: false }); s.put('police_barrier', 138.4, -125.6, 2.5, { pitch: -PI / 2 + 0.14, y: 0.28, solid: false });
  for (const [x, z] of [[143.3, -126.0], [139.9, -122.3]]) s.put('cone', x, z, s.turn());
  // the row of cones on the divider line, a red and white chain between them (March 2026 walk 0:28-0:40); its far end went down with the barricade
  ENTRY_CONES.forEach(([x, z], i) => {
      if (i < 8 || i === 10) s.put('cone', x, z, i * 0.4, { solid: false, scale: 1.2 }); else s.put('cone', x + s.span(-0.5, 0.5), z + s.span(-1.0, 0.3), s.turn(), { solid: false, scale: 1.2, roll: 1.4, y: s.ground(x, z) + 0.2 });
  });
  s.put('cone', 137.4, -131.9, 1, { roll: 1.4, y: 0.2 }); s.put('cone', 136.6, -125.3, 2, { roll: 1.4, y: 0.2 });
  s.put('lathi', 140.1, -134.3, 0.7); s.put('helmet', 140.5, -124.4, 1, { color: 0x3a3226 }); s.put('megaphone', 139.8, -135.0, 2);
  s.decal('skid', 134.4, -133.6, 0.12, 5.2, 1.8, { alpha: 0.8, big: true }); s.decal('skid', 131.6, -124.0, -0.2, 5.0, 1.8, { alpha: 0.7, big: true });
  // cars that tried
  s.veh('car_open', ...BED_WRECKS[0], { color: 0x24385c, lights: { hazard: true, cabin: true } });
  s.decal('glass', 139.4, -134.0, 0.4, 1.6, 1.3); s.decal('oil', 136.4, -133.9, 0.2, 1.8, 1.3, { alpha: 0.8 });
  s.put('trolley', 134.6, -132.6, 0.6, { pitch: -PI / 2, y: 0.18 }); s.put('trolley', 133.9, -133.8, 2.0); s.put('duffel', 135.3, -132.1, 1.1); s.put('clothes', 134.2, -132.0, 0.4); s.put('clothes', 133.3, -132.6, 2.4);
  s.veh('auto', 131.2, -123.2, 2.5, { steer: -0.55, flat: 1, lights: { hazard: true } }); s.decal('oil', 132.2, -124.0, 0.6, 1.2, 0.9, { alpha: 0.8 });
  s.decal('glass', 129.9, -124.6, 1.2, 1.4, 1.1); s.belongings(128.6, -123.9, 1.8, 4);
  s.veh('car_open', ...BED_WRECKS[1], { color: 0xe9e9e6, lights: { head: true, cabin: true } });
  s.trail([[125.4, -132.9], [122.8, -132.2], [119.6, -133.4]], 0.65); s.body('sheet', 118.8, -133.9, 1.1);
  s.belongings(124.2, -132.8, 2.0, 5);
  s.put('suitcase', 122.0, -134.6, 0.5);

  // --- the fest: Chhatri's row of stalls on the south walkway; one still smiles, one is trampled
  {
    s.put('stall_up', 134.6, -116.6, PI + 0.06); s.col.addPolygon([[133.3, -117.3], [135.9, -117.3], [135.9, -116.5], [133.3, -116.5]], 1.0, 'wood', 'prop');
    s.put('stall_fallen', 129.6, -115.6, PI - 0.35, { solid: false });
    s.put('standee', 132.0, -118.4, PI + 0.25); s.put('standee', 126.9, -117.7, PI - 0.6, { pitch: -PI / 2 + 0.05, y: 0.1 });
    for (const [x, z, h] of [[132.5, -116.4, 0], [132.5, -116.4, 0.325], [132.1, -116.35, 0], [132.85, -116.2, 0], [131.4, -116.4, 0], [131.45, -116.4, 0.325]]) s.put('carton', x, z, PI + s.span(-0.2, 0.2), { y: 0.05 + h });
    s.cans(132.4, -119.2, 3.4, 15); s.cans(128.4, -118.4, 3.0, 9); s.scatter(['can', 'cans'], 127, -121.0, 5.5, 9);
    s.put('table', 126.3, -114.8, 0.3, { roll: PI / 2, y: 0.4, solid: { h: 0.75 } }); s.fallenChairs('chair', 125.6, -116.2, 1.7, 3);
    s.put('umbrella', 121.4, -116.4, 0.7); s.put('speaker', 136.1, -117.5, PI + 0.3); s.put('balloons', 135.9, -117.75, 0.4, { y: 2.4 }); s.put('balloons', 133.2, -117.75, 1.4, { y: 2.45 });
    s.put('banner_torn', 122.6, -113.2, PI, { y: 2.75 }); for (const x of [120.7, 124.45]) s.pole(x, -113.2, 2.85);
    s.put('banner', 129.7, -112.8, PI, { y: 3.05 }); for (const x of [127.8, 131.6]) s.pole(x, -112.8, 3.15);
    for (const [x, z] of [[122.2, -121.8], [120.4, -119.2]]) s.put('jersey_plain', x, z, 0.3, { solid: 'box' });
  }
  // --- road towards the GJB: a river of dropped things that thins out
  s.belongings(114.0, -126.5, 3.6, 8); s.belongings(106.5, -124.6, 3.6, 8); s.belongings(99.0, -127.2, 3.4, 7); s.papers(103.0, -128.6, 4.5, 6);
  s.scatter(['slippers', 'shoe', 'helmet', 'cans', 'bottle'], 110, -128.4, 8, 12);
  s.body('blanket', 104.4, -121.8, 0.6); s.trail([[108.6, -123.0], [105.4, -122.1]], 0.65);
  s.veh('auto', 107.4, -119.6, 2.2, { steer: 0.42, lights: { head: true } }); s.put('duffel', 105.9, -120.7, 0.7); s.put('trolley', 109.3, -121.3, 1.5, { pitch: -PI / 2, y: 0.18 });
  s.put('banner', 99.2, -131.42, 0, { y: 3.72 }); s.put('banner_torn', 94.6, -131.42, 0, { y: 4.9 }); // on the ramp's south parapet
  // --- last line inside the gate
  s.put('jersey', 153.4, -135.7, 1.15, { solid: 'box' }); s.put('jersey_plain', 158.4, -123.6, 1.66, { solid: 'box' });
  s.scatter(['bottle', 'can', 'cardbox', 'newspaper'], 153.6, -137.8, 2.6, 6); s.put('floodlight', 161.4, -139.9, PI / 2 + 0.25); s.put('small_gen', 160.6, -141.0, 0.2);
  s.put('chair', 154.2, -136.6, 1.9); s.put('watercan', 162.4, -143.6, 1); s.put('stretcher', 157.6, -138.0, 0.25); s.decal('blood_pool', 157.6, -138.0, 1, 1.4, 1.1, { alpha: 0.7 });

  // --- bus bay: the last bus (98, -98.5) and the people who waited for it on the pavement west of it
  {
    s.decal('oil', 98.2, -103.9, 0.5, 2.4, 1.7, { alpha: 0.9 }); s.put('tyre', 95.4, -103.4, 0.3); s.put('tyre', 95.45, -103.3, 1.1, { y: 0.24, solid: false }); s.put('handtruck', 95.6, -101.6, 1.1); s.put('bucket', 95.9, -104.6, 0.4); s.put('cable', 96.0, -102.9, 1.2);
    for (const [x, z, y] of [[94.9, -96.4, 1.6], [94.8, -95.2, 1.5], [95.0, -92.6, 1.7]]) s.put('trolley', x, z, y);
    s.put('suitcase', 95.0, -94.0, 1.4); s.belongings(94.4, -91.2, 1.8, 6); s.put('crutches', 94.8, -97.8, 0.3, { pitch: PI / 2, y: 0.1 }); s.put('standee', 93.4, -99.6, 1.2);
    s.papers(93.6, -106.0, 3, 4); s.body('sheet', 93.0, -110.6, 0.2); s.trail([[95.8, -104.2], [94.0, -107.6], [93.2, -110.0]], 0.6); s.put('police_barrier', 95.0, -112.6, 0.4); s.cans(92.8, -93.6, 2.2, 5);
  }
  // --- in front of the GJB lobby: where the crowd split
  s.belongings(92.6, -82.0, 2.2, 8); s.belongings(92.3, -90.5, 1.8, 5); s.trail([[93.4, -95.5], [92.4, -90.5], [91.4, -84.5], [90.5, -81.2]], 0.7); s.trail([[86.1, -80.5], [83.2, -80.3]], 0.7, GJB_EAST.floor + 0.01); s.papers(92.6, -77.5, 2.4, 4);
  s.put('stretcher', 92.6, -79.4, 0.9); s.body('bag', 92.6, -93.4, 0.2); s.put('police_barrier', 91.6, -85.4, 0.5); s.put('police_barrier', 92.2, -74.6, 2.4, { pitch: PI / 2 - 0.12, y: 0.22, solid: false });
}

/** Outer Ring Road outside the gate: traffic that will never move again. */
export function ringRoad(s: Stage): void {
  const dy = Math.atan2(ORR.dir[0], ORR.dir[1]);
  const half = (ORR.width - ORR.median) / 2;
  const lane = [0.5, 1.5, 2.5].map((k) => ORR.median / 2 + (half / 3) * k);
  const paint = [0xe9e9e6, 0xb9bdc2, 0x741618, 0x24385c, 0x5d6166, 0xe4e3dd, 0x6f6459];
  const at = (t: number, off: number) => orrPoint(t, off);
  // burnt-out city bus across the near carriageway: the end of the street, seen from the gate
  const jam = (t0: number, t1: number, side: number, dens: number) => {
    for (let k = 0; k < 3; k++) for (let t = t0 + s.R() * 3; t < t1; t += 5.1 + s.R() * 1.6) {
      if (s.R() > dens) continue;
      const [x, z] = at(t, side * (lane[k] + s.span(-0.3, 0.3)));
      const yaw = dy + (side < 0 ? PI : 0) + (s.R() < 0.75 ? s.span(-0.12, 0.12) : s.span(-0.7, 0.7)), r = s.R();
      const color = s.pick(paint); // autos keep their own green and yellow
      s.veh(r < 0.1 ? 'auto' : r < 0.2 ? 'car_open' : r < 0.27 ? 'car_burnt' : 'car', x, z, yaw, { color: r < 0.1 ? undefined : color, margin: 0.08, lights: leftOn(x, z, r >= 0.1 && r < 0.2) });
    }
  };
  const gt = (164 - ORR.origin[0]) * ORR.dir[0] + (-131.5 - ORR.origin[1]) * ORR.dir[1];
  // (the burnt-out city bus and its victims north of the gate are placed by Props.ts orr(); here is what is around them)
  s.decal('scorch', 173.4, -165.6, dy, 14, 7.5, { alpha: 0.9, big: true }); s.decal('scorch', 176.0, -162.0, dy + 1, 6.5, 5, { alpha: 0.7, big: true });
  s.decal('glass', 175.4, -162.4, 1, 2, 1.6); s.decal('glass', 170.6, -162.9, 2, 1.8, 1.4); s.body('blanket', 172.0, -160.6, 0.4); s.put('tyre', 177.8, -161.4, 0.4);
  // a second city bus that got as far as the gate, then nose to tail behind and around it
  stuck: for (const off of [lane[0] + 0.3, lane[1], lane[2]]) for (const dt of [11, 14, 8, 17, 20, 5, 23, 27]) for (const a of [0.1, -0.08, 0]) { const [x, z] = at(gt + dt, -off); if (s.veh('bus', x, z, dy + PI + a, { margin: 0.02, lights: { hazard: true } })) break stuck; }
  jam(gt - 14, gt + 34, -1, 0.95); jam(gt - 62, gt - 30, -1, 0.92); jam(gt + 34, gt + 58, -1, 0.92); jam(gt - 50, gt + 50, 1, 0.6);
  // what they left between the cars
  for (const dt of [-46, -38, -18, -8, 9, 20, 38, 50]) { const [x, z] = at(gt + dt, -lane[1] + s.span(-2, 2)); s.belongings(x, z, 3.2, 5); if (s.R() < 0.4) s.body('sheet', x + 1.2, z - 1, s.turn()); }
  // the police lines at both ends of the closed stretch (what stops people is in city/pocket.ts)
  for (const [t, o, y] of [[POCKET_T.west + 2.6, -24.6, 0.1], [POCKET_T.west + 2.9, -22.3, -0.14], [POCKET_T.west + 3.4, -19.6, 0.3], [POCKET_T.west + 9.2, -4.4, 0.2], [POCKET_T.west + 9.6, -7.4, -0.1], [POCKET_T.west + 4.4, 1.2, 0.05], [POCKET_T.east - 3.6, -24.9, 0.06], [POCKET_T.east - 3.9, -19.4, -0.2], [POCKET_T.east - 7.4, -9.6, 0.12], [POCKET_T.east - 7.8, -5.2, -0.1], [POCKET_T.east - 3.0, 4.6, 0.1], [POCKET_T.east - 3.2, 8.4, -0.12]]) { const [x, z] = at(t, o); s.put('police_barrier', x, z, dy + y); }
  for (const [t, o] of [[POCKET_T.west + 4.2, -15.6], [POCKET_T.east - 2.4, -15.2]]) { const [x, z] = at(t, o); s.put('tyre', x, z, s.turn()); s.put('tyre', x + 0.05, z, s.turn(), { y: 0.2, solid: false }); s.belongings(x, z, 2.6, 5); }
  for (const [x, z, y] of [[-195.4, -80.6, 0.08], [-192.2, -80.9, -0.06], [-188.6, -80.4, 0.12], [-194.8, -138.9, -0.1], [-188.4, -138.4, 0.14]]) s.put('police_barrier', x, z, y);
  // a white car left on the verge across the service road (satellite 2026)
  { const [x, z] = at(134, -16.3); s.veh('car', x, z, dy, { color: 0xe9e9e6, margin: 0.02 }); }
  // the auto stand (layout.ts AUTO_STAND): under the raised engine lid, and where the drivers sat
  { const [x, z] = at(122.3, -27.3); s.decal('oil', x, z, dy, 1.3, 1.0, { alpha: 0.85 }); const p = at(122.9, -28.0), q = at(121.9, -26.5), r = at(118.6, -28.9);
    s.put('bucket', ...p, 0.4); s.put('tyre', ...q, 0.9, { scale: 0.62 }); s.put('stool', ...r, 0.3); s.put('stool', ...at(119.5, -29.2), 1.2, { roll: PI / 2, y: 0.22 }); s.put('newspaper', ...at(119.0, -28.3), 1.0); s.put('bottle', ...at(118.1, -28.3), 0.5); }
  // the forecourt mouth
  s.papers(173, -130.6, 3.2, 4); s.belongings(171.5, -127, 2.8, 7); s.belongings(181, -131, 3.4, 5); s.put('chair', 169.7, -132.7, 1.3); s.put('chair', 170.9, -132.9, 1.9, { roll: PI / 2, y: 0.28 }); s.body('blanket', 171.8, -124.2, 1.2); s.trail([[176, -122.6], [172.6, -124]], 0.6);
}
