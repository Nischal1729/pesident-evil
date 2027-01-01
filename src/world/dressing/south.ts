import { PARKING, pkAt } from '../layout';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2;

/** Parking: the ground deck is a scooter graveyard, −1 is where the generator sleeps. Everything in the building's own frame (u east, v south: layout.ts PARKING). */
export function parking(s: Stage): void {
  const a = PARKING.a, y = 0.045, r = 3.215, put = (n: string, u: number, v: number, yaw = 0, o = {}) => { const [x, z] = pkAt(u, v); s.put(n, x, z, yaw + a, { y, ...o }); };
  const near = (f: (x: number, z: number) => void, u: number, v: number) => f(...pkAt(u, v)), decal = (k: Parameters<Stage['decal']>[0], u: number, v: number, yaw: number, sx: number, sz: number, o: Parameters<Stage['decal']>[6]) => near((x, z) => s.decal(k, x, z, yaw, sx, sz, o), u, v);
  const poster = (k: Parameters<Stage['d']['poster']>[0], u: number, h: number, v: number, yaw: number, size: number) => near((x, z) => s.d.poster(k, x, h, z, yaw + a, size), u, v), trail = (p: [number, number][], w: number, h: number) => s.trail(p.map(([u, v]) => pkAt(u, v)), w, h);
  // generator bay at the far end of −1's second bay, caged on one side (the generator itself is an objective prop at anchors.generator)
  put('cage', 20.5, 105.7, H, { solid: { h: 2.2, l: 0.08 } }); put('barrel_red', 20.95, 106.35, 0.3); put('barrel_blue', 24.2, 106.3, 1.1); put('barrel_red', 24.25, 105.55, 2); put('gallon', 24.3, 104.9, 0.4); put('gallon', 24.35, 104.55, 1.4); put('toolbox', 23.9, 104.3, 2.4); put('handtruck', 19.3, 106.4, 0.5);
  decal('oil', 22.5, 104.4, 0.4, 3.0, 2.2, { y, alpha: 0.95 }); decal('oil', 17.0, 103.0, 1.4, 1.8, 1.4, { y, alpha: 0.8 }); decal('oil', 13.2, 95.0, 0.9, 2.6, 3.4, { y, alpha: 0.9 }); decal('dust', 15, 99, 0.4, 5, 4, { y, alpha: 0.5 }); put('cable', 21.8, 103.4, 0.4); put('cable', 20.0, 102.4, 2.0); put('tyre', 19.9, 113.4, 0.4); put('tyre', 19.95, 113.45, 1.2, { y: y + 0.17, solid: false }); put('tyre', 19.1, 113.5, 2.2);
  poster('hv', 22.6, 2.0, 106.86, PI, 0.42); poster('stencil', 15.4, 1.75, 114.06, PI, 1.0);
  // someone hid down here
  put('mattress', 1.5, 112.2, 0.2); put('blankets', 1.4, 111.4, 0.5, { y: y + 0.12 }); near((x, z) => s.candles(x, z, y), 2.7, 112.7); put('bottle', 2.4, 110.9, 0.4); near((x, z) => s.body('sheet', x, z, 0.3, y), 3.3, 105.4);
  trail([[3.6, 105], [5.0, 99.4], [3.8, 92.6], [4.9, 84.6]], 0.7, y); decal('blood_splat1', 4.9, 83.8, 0.6, 1.8, 1.7, { y, alpha: 0.85 });
  for (const [v, n] of [[97, 5], [70, 6], [44, 6], [24, 6]]) near((x, z) => s.belongings(x, z, 3.2, n, y), 4, v); near((x, z) => s.papers(x, z, 3, 3, y), 4, 30); near((x, z) => s.scatter(['helmet', 'helmet', 'slippers'], x, z, 8, 7, { y }), 4, 60); near((x, z) => s.belongings(x, z, 2.4, 5, y), 15.5, 110.6);
  put('pallet', 11.0, 0.8, 0.1); put('barrel_blue', 9.9, 0.7, 1); put('cardbox', 8.9, 0.6, 0.3); put('planks', 6.8, 0.7, 1.5); put('trashcan', 0.9, 1.0, 0.6, { solid: false }); put('trashbag', 1.7, 0.7, 1); put('trashbag', 2.4, 0.8, 2.2);
  near((x, z) => s.veh('car_open', x, z, H + a + 0.06, { color: 0x2f3b2d }), 15.6, 87.1); decal('glass', 17.6, 88.6, 0.4, 1.4, 1.1, { y });
  // the store below the PIL: shelves along its south wall, old furniture at the far end
  ['rack_loaded', 'rack', 'rack_loaded', 'almirah'].forEach((n, i) => put(n, 2.6 + i * 1.25, 121.45, PI, { solid: 'box' })); ['almirah', 'rack_loaded', 'rack'].forEach((n, i) => put(n, 10.9 + i * 1.3, 121.45, PI, { solid: 'box' }));
  put('sacks', 16.4, 121.1, PI); put('crate', 18.0, 121.3, 0.2); put('crate', 18.05, 121.3, -0.1, { y: y + 0.26 }); put('crate', 18.9, 121.35, 0.4); put('cardbox', 9.9, 121.4, 0.3); put('bucket', 15.3, 121.4, 0.2); put('tyre', 22.6, 121.2, 0.3); put('pallet', 23.9, 118.2, 0.3); put('barrel_blue', 24.3, 121.2, 1); put('boards', 21.6, 121.5, 0.03); near((x, z) => s.papers(x, z, 3, 4, y), 7, 119.4); near((x, z) => s.lantern(x, z, y), 7.6, 120.1);
  // ground deck
  near((x, z) => s.belongings(x, z, 3, 5, r), 3.6, 21); near((x, z) => s.scatter(['helmet', 'backpack', 'slippers', 'cans', 'papers_a'], x, z, 9, 9, { y: r }), 4, 44); near((x, z) => s.scatter(['helmet', 'papers_a', 'cans', 'slippers'], x, z, 7, 6, { y: r }), 15, 99); trail([[0.9, 22], [3.3, 24.6], [3.6, 30]], 0.7, r); near((x, z) => s.body('blanket', x, z, 0.2, r), 3.5, 32.0);
  // the labs (their furniture: gjb/labs.ts): what people left on the desks and beside them
  const t = 3.966, f = r + 0.01;
  for (const [u, v, w] of [[4.45, 110.08, 0.1], [5.9, 113.02, -0.15], [5.8, 115.98, 0.05], [10.1, 115.96, 0.2], [7.3, 112.3, PI + 0.1], [4.5, 115.26, PI - 0.1], [8.7, 113.0, 0]]) put('laptop', u, v, w, { y: t, solid: false, force: true });
  for (const [u, v, w, y] of [[6.65, 115.9, 0.3, t], [9.5, 112.3, 2.6, t], [3.8, 113.75, 1.1, f], [7.9, 116.75, 4, f], [6.2, 110.9, 2, f], [11.7, 117.2, 0.6, f]]) put('backpack', u, v, w, { y, solid: false, force: true });
  put('helmet', 8.72, 110.08, 0.4, { y: t, solid: false, force: true }); put('helmet', 3.75, 115.9, 2, { y: t, solid: false, force: true }); for (const [u, v] of [[6.4, 110.15], [7.9, 113.1], [3.6, 112.35], [9.3, 115.3]]) put('bottle', u, v, u, { y: t, solid: false, force: true });
  put('trashbag', 3.95, 107.55, 1, { y: f, solid: false }); put('toolbox', 7.3, 107.45, 0.3, { y: t, solid: false, force: true }); put('cable', 9.25, 110.15, 1.4, { y: t, solid: false, force: true }); put('cable', 11.6, 111.2, 1, { y: f });
  near((x, z) => s.papers(x, z, 1.4, 3, r), 16, 110.6); near((x, z) => s.belongings(x, z, 1.2, 3, r), 17.4, 109.2); near((x, z) => s.papers(x, z, 2.6, 4, r + 0.01), 6, 115.6);
}

/** South campus: the paved end of the garden, food court, F-Block yard, hostel yard. */
export function south(s: Stage): void {
  // --- the garden's paved south end: lunch was being served from a cart beside the parking's screen
  const a = PARKING.a, k = (n: string, u: number, v: number, yaw = 0, o = {}) => { const [x, z] = pkAt(u, v); s.put(n, x, z, yaw + a, o); }, near = (f: (x: number, z: number) => void, u: number, v: number) => f(...pkAt(u, v));
  for (const [u, v, w] of [[-13.0, 98.3, 0.4], [-18.6, 105.8, 2.1], [-6.6, 105.5, 1.2]]) { k('table', u, v, w, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); near((x, z) => s.scatter(['plates', 'bottle', 'can', 'papers_b'], x, z, 1.4, 4), u + 0.9, v); }
  near((x, z) => s.fallenChairs('chair_orange', x, z, 3.2, 4), -15, 98.6); near((x, z) => s.fallenChairs('chair_orange', x, z, 2.6, 3), -8, 105.6); near((x, z) => s.belongings(x, z, 3, 6), -7.6, 98.6); near((x, z) => s.belongings(x, z, 2.6, 4), -19, 98.4); near((x, z) => s.decal('blood_pool', x, z, 0.4, 2, 1.7, { alpha: 0.85 }), -10.4, 105.4);
  s.trail([pkAt(-10.4, 105.2), pkAt(-10.3, 101), pkAt(-8.4, 98.6), pkAt(-5.0, 98.2)], 0.7); near((x, z) => s.body('sheet', x, z, 1.0), -5.2, 98.0);
  k('cart', -1.35, 98.6, H, { solid: 'box' }); k('lpg', -1.0, 100.3, 0.2); k('lpg', -1.0, 100.75, 1.2); k('stove', -1.1, 96.9, -H); k('vessel', -1.2, 96.1, 0.3); k('vessel_tipped', -2.6, 100.2, 1, { y: 0.05 }); k('sacks', -1.05, 95.2, -H); k('crate', -1.0, 94.2, 0.2); k('crate', -1.0, 94.2, 0.4, { y: 0.31 }); k('watercan', -1.0, 101.4, 0.2, { solid: 'round' }); k('umbrella', -2.7, 94.6, 1);

  near((x, z) => s.beacon(x, z), -1.0, 102.1); near((x, z) => s.beacon(x, z), -12.0, 106.6);

  // --- food court: Basavaraj inside the open store door (anchors.storeDoor), the juice counter under its lean-to beside it, tables and chairs all over the lane
  s.put('barricade_pile', -9.5, 52.4, H + 0.15, { solid: { h: 1.2, pad: -0.1 } }); s.put('table', -8.4, 43.4, H + 0.3, { solid: { h: 0.75 } }); s.put('table', -9.3, 36.6, 0.7, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); s.put('table', -10.4, 40.6, 2.2, { roll: H, y: 0.42, solid: { h: 0.75, l: 0.7 } }); s.put('table', -9.4, 30.6, 0.1, { solid: { h: 0.75 } });
  s.fallenChairs('chair_orange', -9.2, 38.6, 3.0, 8); s.fallenChairs('chair_orange', -7.4, 46.2, 1.4, 3); s.fallenChairs('chair_orange', -9.6, 32.4, 2.0, 3); s.scatter(['plates', 'plates', 'bottle', 'can', 'papers_b'], -9.0, 38.4, 3.2, 10);
  s.put('lpg', -11.46, 46.79, 0.2); s.put('lpg', -11.43, 47.24, 1); s.put('lpg', -11.22, 50.45, 1.4); s.put('lpg', -8.2, 49.4, 0.5, { roll: H, y: 0.206, solid: false }); s.put('vessel', -10.6, 48.7, 0.4, { y: 0.06 }); s.put('vessel_tipped', -10.0, 49.7, 0.9, { y: 0.06 }); s.put('sacks', -11.9, 39.35, H); s.put('cart', -8.8, 29.2, -0.7, { solid: 'box' }); s.put('visicooler', -12.1, 35.75, H, { solid: { l: 0.62 } }); s.put('crate', -11.85, 36.75, 0.3);
  s.trail([[-6.9, 42.9], [-8.8, 44.4], [-10.0, 45.4], [-11.4, 45.35]], 0.75); s.decal('blood_hand', -11.97, 43.82, 0, 0.5, 0.5, { y: 1.3, roll: -H, alpha: 0.9 }); s.body('sheet', -8.3, 41.4, 0.7); s.belongings(-7.8, 34, 2.2, 7);
  s.put('police_barrier', -8.4, 56.8, 0.5); s.put('police_barrier', -6.3, 57.3, 0.1, { pitch: H - 0.12, y: 0.22, solid: false });

  s.beacon(-8.7, 50.3); s.beacon(-11.3, 34.2);

  // --- F-Block yard: the maintenance yard behind the annexe and the sheds, good for batteries
  s.veh('car_burnt', 130.8, 42.6, 0.7); s.decal('scorch', 130.8, 42.6, 0.7, 6, 4.4, { alpha: 0.85, big: true }); s.put('car_cover', 132.85, 47.2, 0.32, { color: 0x7d8790 }); s.veh('auto', 130.2, 33.4, 0.08);
  for (const [x, z, h] of [[130.0, 19.9, 0], [130.05, 19.9, 0.17], [130.0, 19.95, 0.34], [129.5, 20.5, 0]]) s.put('tyre', x, z, s.turn(), { y: 0.05 + h, ...(h ? { solid: false } : {}) }); s.put('pallet', 135.3, 19.5, 0.1); s.put('pallet', 135.3, 19.5, 0.3, { y: 0.19 }); s.put('barrel_blue', 136.2, 20.4, 1); s.put('barrel_red', 136.1, 21.2, 1); s.put('barrel_blue', 132.2, 20.0, 1, { roll: H, y: 0.3, solid: false }); s.put('small_gen', 132.3, 19.5, 0.1); s.put('cage', 134.7, 20.1, H, { solid: { h: 2.2, l: 0.08 } });
  s.put('planks', 127.0, 30.0, 0.4); s.put('handtruck', 124.0, 29.0, 0.3); s.put('trashcan', 126.3, 29.0, 0.2); s.put('trashbag', 125.9, 28.7, 1); s.put('trashbag', 125.2, 29.1, 2.1); s.put('cardbox', 131.2, 56.4, 0.2); s.put('cardbox', 131.5, 55.6, 0.8, { roll: H, y: 0.3 }); s.decal('oil', 127.4, 24.4, 0.5, 2.4, 1.8, { alpha: 0.9 }); s.belongings(127.4, 27, 2.4, 6); s.body('bag', 126.6, 36.4, 0.2); s.body('bag', 127.8, 36.6, 0.15); s.trail([[128.0, 24.6], [127.4, 34.6]], 0.65);
  s.beacon(133.2, 20.2, 0.34); s.beacon(126.2, 31.6);
  // passage between the GJB and F-Block
  s.beacon(102.9, 26.4); s.beacon(100.4, 51.2);
  s.belongings(101.5, 30, 4, 7); s.belongings(104, 47, 4, 5); s.papers(99, 18, 4, 4); s.veh('car_open', 102.4, 38.2, 0.4, { color: 0xb9bdc2, lights: { head: true, cabin: true } }); s.body('sheet', 103.4, 25.0, 0.5); s.veh('auto', 95.8, 58.4, 2.2, { roll: H }); s.put('police_barrier', 100.6, 11.4, 0.2); s.put('police_barrier', 98.2, 11.0, -0.1);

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
  s.put('car_cover', 67.4, 98.6, 0.9, { color: 0xa39a86 }); s.put('trashbag', 74.6, 97.6, 1); s.put('trashbag', 74.4, 98.4, 2); s.put('trashcan', 73.4, 97.2, 1);
  // the yard in front of the mess: the college bus that never left, a few bikes under the shed's edge (2026 tour 10:54)
  s.veh('college_bus', 57.8, 51.0, -2.61, { lights: { hazard: true } }); s.belongings(53, 47.6, 3, 5); s.papers(63, 48.5, 3, 3);
  // --- west drive and MRD drive
  s.belongings(70, -126.5, 3, 5); s.veh('car_open', 74.8, -133.6, 1.2, { color: 0xa3161a, lights: { cabin: true } }); s.papers(60, -128, 3, 3); s.belongings(-4, -150, 3, 6); s.body('sheet', -5.6, -146.2, 0.4); s.veh('car', -3.2, -172.4, 0.2, { color: 0x5d6166, lights: { head: true } }); s.belongings(-56, -104, 4, 6); s.put('police_barrier', -66.8, -101.4, 1.5); s.put('police_barrier', -66.5, -104.2, 1.7); s.body('bag', -60.6, -107.2, 1.5);
}
