import { labPCs } from '../gjb/parking';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2;

/** Parking: the ground deck is a scooter graveyard, −1 is where the generator sleeps. */
export function parking(s: Stage): void {
  const y = 0.045, put = (n: string, x: number, z: number, yaw = 0, o = {}) => s.put(n, x, z, yaw, { y, ...o });
  // generator bay in the south-east corner of −1, caged on one side (the generator itself is an objective prop at anchors.generator)
  put('cage', 133.05, -51.0, H, { solid: { h: 2.2, l: 0.08 } }); put('cage', 129.0, -50.75, H, { solid: { h: 2.2, l: 0.08 }, scale: 1 });
  put('barrel_red', 129.6, -50.05, 0.3); put('barrel_blue', 129.75, -50.85, 1.1); put('barrel_red', 126.9, -50.2, 2, {}); put('gallon', 132.5, -51.9, 0.4); put('gallon', 132.55, -52.25, 1.4); put('toolbox', 132.35, -52.7, 2.4); put('handtruck', 126.0, -50.4, 0.5);
  s.decal('oil', 130.9, -51.6, 0.4, 3.0, 2.2, { y, alpha: 0.95 }); s.decal('oil', 127.4, -52.0, 1.4, 1.8, 1.4, { y, alpha: 0.8 }); s.decal('dust', 125, -56, 0.4, 5, 4, { y, alpha: 0.5 }); put('cable', 130.2, -52.6, 0.4); put('cable', 128.3, -53.1, 2.0); put('tyre', 124.1, -50.6, 0.4); put('tyre', 124.15, -50.55, 1.2, { y: y + 0.17, solid: false }); put('tyre', 123.3, -50.4, 2.2);
  s.d.poster('hv', 131.0, 2.0, -49.72, PI, 0.42); s.d.poster('stencil', 127.2, 1.75, -49.72, PI, 1.0);
  // someone hid down here
  put('mattress', 122.4, -52.4, 0.2); put('blankets', 122.3, -53.1, 0.5, { y: y + 0.12 }); s.candles(123.5, -52.2, y); put('bottle', 123.3, -53.2, 0.4); s.body('sheet', 122.9, -58.0, 0.3, y);
  s.trail([[123.6, -58.4], [125.2, -63.8], [124.4, -70.4], [125.6, -78.6]], 0.7, y); s.decal('blood_splat1', 125.8, -79.4, 0.6, 1.8, 1.7, { y, alpha: 0.85 }); s.belongings(125.2, -66, 3.4, 6, y); s.belongings(125, -90, 3.4, 7, y); s.papers(125, -99, 3, 3, y); s.scatter(['helmet', 'helmet', 'slippers'], 125, -80, 8, 7, { y });
  put('trashcan', 132.2, -94.4, 0.6, { solid: false }); put('trashbag', 132.6, -95.4, 1); put('trashbag', 132.5, -96.1, 2.2); put('cardbox', 132.4, -101.6, 0.3); put('pallet', 132.3, -104.3, 0.1); put('barrel_blue', 132.6, -105.8, 1); put('planks', 131.8, -98.6, 1.5);
  s.veh('car_open', 131.6, -60.4, 0.25, { color: 0x2f3b2d }); s.decal('glass', 130.2, -60.0, 0.4, 1.4, 1.1, { y });
  // south room of −1
  put('rack_loaded', 122.0, -30.7, PI, { solid: 'box' }); put('rack', 123.1, -30.7, PI, { solid: 'box' }); put('almirah', 126.2, -30.65, PI, { solid: 'box' }); put('cardbox', 124.4, -30.9, 0.3); put('cardbox', 124.5, -30.9, 0.5, { y: y + 0.38 }); put('crate', 131.4, -31.0, 0.2); put('crate', 131.45, -31.0, -0.1, { y: y + 0.26 }); put('tyre', 134.6, -31.4, 0.3); put('bucket', 129.6, -31.2, 0.2); put('pallet', 135.6, -34.6, 0.3); put('barrel_blue', 136.1, -36.4, 1); s.papers(128, -35, 3, 4, y); s.lantern(127.6, -31.1, y);
  // ground deck
  const r = 3.215;
  s.belongings(125, -92, 3, 5, r); s.scatter(['helmet', 'backpack', 'slippers', 'cans', 'papers_a'], 125, -72, 9, 9, { y: r }); s.trail([[121.2, -90.2], [124.6, -88.4], [125.8, -82.4]], 0.7, r); s.body('blanket', 125.6, -80.8, 0.2, r);
  // the labs: a PC at every seat, two still alight, steel racks, lockers and a cupboard along the PIL's west wall
  labPCs().forEach(([x, z, w, dy], i) => s.put(i === 3 || i === 17 ? 'pc_on' : 'pc', x, z, w + s.span(-0.06, 0.06), { y: dy, solid: false, force: true, shadow: false }));
  ['rack_loaded', 'rack_loaded', 'lockers', 'lockers', 'rack', 'rack_loaded', 'almirah', 'rack_loaded', 'rack', 'rack_loaded', 'lockers', 'almirah', 'rack_loaded'].forEach((n, i) => s.put(n, 120.52, -47.1 + i * 1.22, H, { y: r, solid: false, force: true }));
  s.put('laptop', 125.9, -48.2, 0.25, { y: 4.11 }); s.put('toolbox', 126.35, -48.35, 0.3, { y: 4.11 }); s.put('cable', 125.42, -48.3, 1.4, { y: 4.11 }); s.put('cardbox', 123.8, -48.35, 0.2, { y: 4.11 });
  s.papers(131, -46, 1.4, 3, r); s.belongings(131, -44.4, 1.2, 3, r); s.papers(125, -39, 2.6, 4, r + 0.01); s.put('cable', 127.0, -41.4, 1, { y: r + 0.01 });
}

/** South campus: food point, food court, HPC and F-Block yard, hostel yard. */
export function south(s: Stage): void {
  // --- South Thindies and the food apron: lunch was being served
  for (const [x, z, a] of [[123.4, -21.6, 0.4], [127.6, -16.0, 2.1], [123.2, -10.4, 1.2]]) { s.put('table', x, z, a, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); s.scatter(['plates', 'bottle', 'can', 'papers_b'], x + 0.8, z + 0.6, 1.4, 4); }
  s.fallenChairs('chair_orange', 126, -13, 5.5, 7); s.belongings(127.4, -8.6, 3.6, 7); s.belongings(125.6, -24.2, 2.6, 5); s.decal('blood_pool', 127.0, -18.8, 0.4, 2, 1.7, { alpha: 0.85 }); s.trail([[127, -18.8], [130.2, -20.6], [133.0, -24.0], [136.2, -26.2]], 0.7); s.body('sheet', 137.2, -26.8, 1.0);
  s.put('lpg', 132.6, -9.6, 0.2); s.put('lpg', 132.65, -9.05, 1.2); s.put('lpg', 132.1, -8.4, 1, { roll: H, y: 0.206, solid: false }); s.put('stove', 132.55, -10.6, -H); s.put('vessel', 131.9, -11.3, 0.3); s.put('vessel_tipped', 131.1, -10.4, 1, { y: 0.045 }); s.put('sacks', 132.4, -7.2, -H); s.put('crate', 132.5, -14.0, 0.2); s.put('crate', 132.5, -14.0, 0.4, { y: 0.31 }); s.put('watercan', 132.4, -14.7, 0.2, { solid: 'round' });
  s.put('boards', 134.2, -8.2, -H - 0.03, { y: 0.05 }); s.put('cart', 124.3, -18.7, 0.5, { solid: 'box' }); s.put('umbrella', 129.4, -23.2, 1);
  s.put('trashcan', 143.2, -4.4, 0.2); s.put('trashbag', 142.4, -4.0, 1); s.put('trashbag', 141.7, -3.6, 2.1); s.put('cardbox', 139.6, -3.4, 0.2); s.put('cardbox', 140.2, -3.6, 0.8, { roll: H, y: 0.3 });

  s.beacon(131.5, -12.6); s.beacon(126.1, -19.9);

  // --- food court: Basavaraj inside the open store door (anchors.storeDoor), the juice counter under its lean-to beside it, tables and chairs all over the lane
  s.put('barricade_pile', -9.5, 52.4, H + 0.15, { solid: { h: 1.2, pad: -0.1 } }); s.put('table', -8.4, 43.4, H + 0.3, { solid: { h: 0.75 } }); s.put('table', -9.3, 36.6, 0.7, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); s.put('table', -10.4, 40.6, 2.2, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); s.put('table', -9.4, 30.6, 0.1, { solid: { h: 0.75 } });
  s.fallenChairs('chair_orange', -9.2, 38.6, 3.0, 8); s.fallenChairs('chair_orange', -7.4, 46.2, 1.4, 3); s.fallenChairs('chair_orange', -9.6, 32.4, 2.0, 3); s.scatter(['plates', 'plates', 'bottle', 'can', 'papers_b'], -9.0, 38.4, 3.2, 10);
  s.put('lpg', -11.46, 46.79, 0.2); s.put('lpg', -11.43, 47.24, 1); s.put('lpg', -11.22, 50.45, 1.4); s.put('lpg', -8.2, 49.4, 0.5, { roll: H, y: 0.206, solid: false }); s.put('vessel', -10.6, 48.7, 0.4, { y: 0.06 }); s.put('vessel_tipped', -10.0, 49.7, 0.9, { y: 0.06 }); s.put('sacks', -11.9, 39.35, H); s.put('cart', -8.8, 29.2, -0.7, { solid: 'box' }); s.put('visicooler', -12.1, 35.75, H, { solid: { l: 0.62 } }); s.put('crate', -11.85, 36.75, 0.3);
  s.trail([[-6.9, 42.9], [-8.8, 44.4], [-10.0, 45.4], [-11.4, 45.35]], 0.75); s.decal('blood_hand', -11.97, 43.82, 0, 0.5, 0.5, { y: 1.3, roll: -H, alpha: 0.9 }); s.body('sheet', -8.3, 41.4, 0.7); s.belongings(-7.8, 34, 2.2, 7);
  s.put('police_barrier', -8.4, 56.8, 0.5); s.put('police_barrier', -6.3, 57.3, 0.1, { pitch: H - 0.12, y: 0.22, solid: false });

  s.beacon(-8.7, 50.3); s.beacon(-11.3, 34.2);

  // --- HPC / F-Block yard: the maintenance yard, good for batteries
  s.veh('car_burnt', 128.6, 15.6, 0.7); s.decal('scorch', 128.6, 15.6, 0.7, 6, 4.4, { alpha: 0.85, big: true }); s.put('coveredcar', 134.2, 17.6, 0.12); s.put('coveredcar', 137.2, 17.9, 0.05); s.veh('car', 140.4, 17.4, 0.1, { color: 0x7a5a2c }); s.veh('auto', 124.4, 21.8, 2.6);
  for (const [x, z, h] of [[131.4, 13.0, 0], [131.45, 13.0, 0.17], [131.4, 13.05, 0.34], [130.4, 12.7, 0]]) s.put('tyre', x, z, s.turn(), { y: 0.05 + h, ...(h ? { solid: false } : {}) }); s.put('pallet', 133.8, 12.6, 0.1); s.put('pallet', 133.8, 12.6, 0.3, { y: 0.19 }); s.put('barrel_blue', 135.4, 12.2, 1); s.put('barrel_red', 136.1, 12.4, 1); s.put('barrel_blue', 136.0, 13.2, 1, { roll: H, y: 0.3, solid: false }); s.put('small_gen', 138.0, 12.3, 0.4); s.put('handtruck', 139.6, 12.2, 0.3); s.put('planks', 141.8, 13.2, 0.4); s.put('cage', 144.4, 12.3, 0.04, { solid: { h: 2.2, l: 0.08 } }); s.put('cage', 146.8, 12.35, 0.02, { solid: { h: 2.2, l: 0.08 } }); s.decal('oil', 127.0, 19.4, 0.5, 2.4, 1.8, { alpha: 0.9 }); s.belongings(127, 27, 4, 6); s.body('bag', 126.0, 31.2, 0.2); s.body('bag', 127.3, 31.4, 0.15); s.trail([[131.4, 24.6], [127.4, 29.6]], 0.65);
  s.beacon(133.6, 12.5, 0.34); s.beacon(126.0, 19.6);
  // passage between the GJB and F-Block
  s.beacon(102.9, 26.4); s.beacon(100.4, 51.2);
  s.belongings(101.5, 30, 4, 7); s.belongings(104, 47, 4, 5); s.papers(99, 18, 4, 4); s.veh('car_open', 102.4, 38.2, 0.4, { color: 0xb9bdc2 }); s.body('sheet', 103.4, 25.0, 0.5); s.veh('auto', 95.8, 58.4, 2.2, { roll: H }); s.put('police_barrier', 100.6, 11.4, 0.2); s.put('police_barrier', 98.2, 11.0, -0.1);

  // --- service court behind the tech park: discarded lab furniture and rubbish
  s.put('barricade_pile', -39.4, -46.6, 0.9, { solid: { h: 1.2, pad: -0.1 } }); s.put('almirah', -34.6, -49.68, 0.02, { solid: 'box' }); s.put('table', -32.5, -49.35, 0.06, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); s.fallenChairs('chair_orange', -35.4, -45.6, 1.8, 4);
  s.put('trashcan', -14.6, -40.3, 0.3); s.put('trashbag', -13.8, -40.0, 1); s.put('trashbag', -13.6, -40.7, 2.3); s.put('barrel_blue', -24.6, -40.0, 0.4); s.put('pallet', -10.6, -48.7, 0.1); s.put('cardbox', -10.8, -48.6, 0.4, { y: 0.15 }); s.papers(-22, -44.5, 3, 4); s.body('sheet', -18.4, -47.6, 1.3);

  // --- hostel yard: people tried to live outside
  for (const [x, z, a] of [[-12.9, 97.4, 0.1], [-12.7, 102.6, -0.06], [-12.8, 107.6, 0.08]]) s.put('clothesline', x, z, a, { solid: false });
  for (const [x, z, a, n] of [[-4.0, 95.6, 0.2, 'bed_a'], [-5.2, 95.9, 0.05, 'bed_c'], [-4.4, 99.4, 1.4, 'mattress'], [-4.2, 104.8, 0.4, 'bed_b'], [-6.1, 105.2, 0.1, 'mattress']] as const) s.put(n, x, z, a);
  s.beacon(-5.4, 99.0); s.beacon(3.4, 84.0); s.beacon(55.4, 103.2);
  s.put('stove', -6.6, 100.6, 0.4); s.put('vessel', -6.0, 101.2, 0.3, { solid: 'round' }); s.scatter(['clothes', 'slippers', 'bottle', 'backpack', 'bucket', 'plates'], -6, 101, 4.4, 14); s.trail([[-5.0, 104.9], [-7.4, 110.6], [-8.6, 116.4]], 0.65); s.body('blanket', -8.8, 117.8, 0.2);
  for (const [x, z, a] of [[48, 101.4, 0.05], [53.2, 101.0, -0.04], [58.4, 101.6, 0.06], [49.6, 106.6, 0.02]]) s.put('clothesline', x, z, a, { solid: false });
  s.put('carrom', 54.4, 104.6, 0.4, { y: 0.45 }); s.put('crate', 54.4, 104.6, 0.4); s.put('stool', 55.2, 104.9, 1); s.put('stool', 53.7, 105.0, 1, { roll: H, y: 0.22 }); s.put('cricket', 46.2, 108.6, 0.2); s.scatter(['clothes', 'slippers', 'bucket', 'bottle', 'books'], 53, 103, 5, 12); s.put('watercan', 49.6, 97.0, 1, { solid: 'round' }); s.put('watercan', 50.0, 97.4, 1, { solid: 'round' }); s.put('dispenser', 49.4, 98.4, H, { solid: 'round' }); s.put('mattress', 62.6, 97.2, 1.3); s.put('bed_a', 64.8, 96.8, 1.5); s.belongings(20, 82.4, 0.01, 0);
  s.belongings(2, 82.6, 6, 9); s.put('suitcase', 9.6, 82.0, 0.4); s.put('trolley', 7.8, 83.4, 1, { pitch: -H, y: 0.18 }); s.put('trolley', 11.0, 84.4, 2); s.put('mattress', 17.4, 81.4, 0.2); s.body('sheet', 0.4, 86.4, 0.5); s.papers(-6, 85, 3, 3);
  s.put('coveredcar', 67.4, 98.6, 0.9); s.put('trashbag', 74.6, 97.6, 1); s.put('trashbag', 74.4, 98.4, 2); s.put('trashcan', 73.4, 97.2, 1);
  // the yard in front of the mess: the college bus that never left, a few bikes under the shed's edge (2026 tour 10:54)
  s.veh('college_bus', 57.8, 51.0, -2.61); s.belongings(53, 47.6, 3, 5); s.papers(63, 48.5, 3, 3);
  // --- west drive and MRD drive
  s.belongings(70, -126.5, 3, 5); s.veh('car_open', 74.8, -133.6, 1.2, { color: 0xa3161a }); s.papers(60, -128, 3, 3); s.belongings(-4, -150, 3, 6); s.body('sheet', -5.6, -146.2, 0.4); s.veh('car', -3.2, -172.4, 0.2, { color: 0x5d6166 }); s.belongings(-56, -104, 4, 6); s.put('police_barrier', -66.8, -101.4, 1.5); s.put('police_barrier', -66.5, -104.2, 1.7); s.body('bag', -60.6, -107.2, 1.5);
}
