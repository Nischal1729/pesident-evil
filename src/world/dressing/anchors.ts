import { BE_LEVELS, bePt, mrdAt, PARKING, pkAt } from '../layout';

/**
 * Named spots for the campaign. `pos` is on the walkable floor in TRUE world metres (terrain lift included), `yaw` is the
 * direction an object (or person) placed there faces, i.e. the side a player stands on. `table` = height of the surface for
 * small things that lie on furniture instead of the floor; `use` = where to stand when `pos` itself is taken by the object.
 * Checked against the nav graph by tools/test/anchors.mjs.
 */
export interface Anchor { id: string; pos: [number, number, number]; yaw: number; table?: number; note?: string }
/** An opening that a barricade closes: end points a, b on the floor at y; the door model stands at their middle, scale.x = width / 2.2. */
export interface DoorAnchor { id: string; a: [number, number]; b: [number, number]; y: number; yaw: number; kind: 'door_metal' | 'door_barricade' | 'door_chained'; note: string }

const PI = Math.PI, H = PI / 2;
const A = (id: string, x: number, y: number, z: number, yaw = 0, table?: number, note?: string): Anchor => ({ id, pos: [+x.toFixed(2), y, +z.toFixed(2)], yaw, ...(table !== undefined ? { table } : {}), ...(note ? { note } : {}) });
const M = (id: string, s: number, t: number, y: number, yaw: number, table?: number, note?: string): Anchor => { const [x, z] = mrdAt(s, t); return A(id, x, y, z, yaw, table, note); };
/** BE block: (s, d) in its frame, floor 0…2; faces along +s (south), −s, +d (west) or −d (src/world/be/plan.ts has the rooms). */
const BE = (id: string, s: number, d: number, f: 0 | 1 | 2, face: 's+' | 's-' | 'd+' | 'd-', note?: string): Anchor => { const [x, z] = bePt(s, d); return A(id, x, [BE_LEVELS.G, BE_LEVELS.F1, BE_LEVELS.F2][f], z, 0.0626 + { 's+': 0, 's-': PI, 'd+': -H, 'd-': H }[face], undefined, note); };
/** in the 2-wheeler parking's frame: u east, v south along it (layout.ts PARKING) */
const P = (id: string, u: number, v: number, y: number, yaw: number, table?: number, note?: string): Anchor => { const [x, z] = pkAt(u, v); return A(id, x, y, z, yaw + PARKING.a, table, note); };
const D = (id: string, a: [number, number], b: [number, number], y: number, yaw: number, kind: DoorAnchor['kind'], note: string): DoorAnchor => ({ id, a, b, y, yaw, kind, note });
/** MRD frame: facing into the building, out, +s, −s */
const IN = -2.114, OUT = 1.027, SP = 2.598, SM = -0.543;

export const DRESSING_ANCHORS = {
  // --- chapter 2
  fuel: [
    A('fuel_bay', 93.2, 0, -108.6, H, undefined, 'bus bay, by the kerb'), P('fuel_deck', 11.6, 36.4, 3.2, -H, undefined, 'parking ground deck, east wall'), A('fuel_thindies', 127.9, 0, 17.6, -H, undefined, 'behind F-Block, by the shutter of the shed at the end of the parking'),
    A('fuel_entry', 124.2, 3.2, -115.8, PI, undefined, 'entry road, behind the fest stalls'), A('fuel_lawn', 111.6, 0, -62.4, H, undefined, 'east lawn'), A('fuel_mrd', 71.6, -0.13, -129.8, 0, undefined, 'MRD drive'),
  ],
  generator: P('generator', 22.6, 105.9, 0, PI, undefined, 'parking -1, far end of the second bay, caged; the hold is fought north and west of it (z -25 … -5)'),
  // --- On Air
  breakers: [M('breaker_lobby', 4.48, 14.33, 1.8, 2.852, undefined, 'passage beside the offices, behind the poster wall'), M('breaker_atrium', 9.75, 25.72, 1.8, SM, undefined, 'atrium, north wall between the window and the way out'), M('breaker_gallery', -7.4, 32.95, 6.2, OUT, undefined, '1st-floor gallery')],
  avDesk: M('av_desk', -9.4, 60.75, 2.8, IN, undefined, 'on the auditorium stage; the user looks over it at the doors'),
  // --- Bio Lab
  idCard: BE('id_card', -16.5, 12.6, 0, 'd+', 'BE ground floor, north half of the hall'),
  centrifuge: BE('centrifuge', 25.85, 32.6, 2, 's-', 'BE 2nd floor, bio lab (208), south wall'),
  samples: [
    BE('sample_g_class', -11.4, 28.6, 0, 's-', 'ground, class room G10A, in front of the board'), BE('sample_g_office', 16.2, 40.9, 0, 'd-', 'ground, exam hall G08, in front of the tables'),
    BE('sample_f1_lab', 20.4, 42.7, 1, 'd-', '1st floor, computer lab 108, by the board'), BE('sample_f1_class', -33.2, 18.7, 1, 'd-', '1st floor, class room 112, by the board'),
    BE('sample_f2_class', 23.7, 5.0, 2, 's-', '2nd floor, class room 204, by the board'), BE('sample_f2_lab', -34.2, 22.4, 2, 'd+', '2nd floor, lab 211, by the board'),
  ],
  // --- Bus Pass
  storeDoor: A('store_door', -11.86, 0, 45.31, H - 0.066, undefined, "Basavaraj's store room: the dark granite-lined door in the food court's east wall"),
  basavaraj: A('basavaraj', -10.41, 0, 45.2, H, undefined, 'where he steps out'),
  batteries: [A('battery_yard', 128.5, 0, 45.4, H, undefined, 'F-Block yard, next to the burnt car'), A('battery_store', 133.9, 0, 19.7, 0, undefined, 'caged scrap corner behind the sheds'), A('battery_fblock', 122.75, 0, 33.6, H, undefined, 'against F-Block')],
  // --- the bus (see heroBus.ts; stands at the start of sim/bus.ts BUS_ROUTE); fitting points: engine flap, battery box, front wheel
  bus: A('bus', 98, 0, -98.5, PI),
  busPoints: [A('bus_engine', 98, 0, -104.5, 0, 1.0, 'engine flap (front)'), A('bus_battery', 99.85, 0, -98.6, -H, 0.5, 'battery box, driver side'), A('bus_wheel', 96.15, 0, -101.8, H, 0.5, 'front wheel, door side')],
  // --- people
  rescues: [
    A('rescue_leela', 137.4, 3.2, -138.6, 0, undefined, 'triage tent'), P('rescue_shanthamma', 8.6, 120.8, 0, PI, undefined, 'the store below the PIL, behind the shelves'),
    A('rescue_zoya', -9.6, 0, 113.6, PI, undefined, 'hostel yard, end of the alley'), P('rescue_kiran', 15.2, 120.9, 3.2, PI, undefined, 'Robotics Innovation Lab, behind the last row'),
  ],
  // --- 14 notes
  notes: [
    A('note_01', 156.6, 3.2, -139.4, 0.3, undefined, 'by the guard room'), A('note_02', 136.2, 3.2, -139.2, 0.4, undefined, 'triage tent'), A('note_03', 134.4, 3.2, -118.4, PI, undefined, 'the Chhatri stall'), A('note_04', 74.6, 0.9, -104.3, H, undefined, 'lobby reception'),
    A('note_05', 52.0, -2.6, -104.3, H, undefined, 'admission hall, on the ledge of counter 3'), A('note_06', 29.4, 6, -49.2, PI, undefined, "the invigilator's table"), A('note_07', 31.0, 6, -95.4, PI, undefined, 'the wall of the missing'), A('note_08', 70.3, 10.3, -82.4, 0, undefined, 'safe room whiteboard'),
    P('note_09', 2.9, 111.4, 0, 0.4, undefined, 'parking -1, the mattress'), M('note_10', 5.2, 4.6, 1.8, OUT, undefined, 'MRD lobby'), M('note_11', -12.0, 62.8, 2.8, IN, undefined, 'backstage'), BE('note_12', 17.6, 30.4, 2, 'd+', 'bio lab'),
    A('note_13', -8.7, 0, 44.9, H, undefined, 'food court'), A('note_14', -4.8, 0, 102.2, H, undefined, 'hostel yard'),
  ],
  // --- 44 places to search
  search: [
    A('s_cabin', 162.2, 3.2, -141.6, -H), A('s_tent', 137.5, 3.2, -140.9, -H), A('s_car_blue', 137.6, 3.2, -132.6, PI), A('s_car_white', 125.0, 3.2, -132.4, PI), A('s_stall', 130.4, 3.2, -118.0, PI), A('s_admission', 166.0, 3.25, -112.0, 0),
    A('s_bus_luggage', 94.2, 0, -94.0, H), A('s_lobby_desk', 74.6, 0.9, -102.6, H), A('s_g01', 51.9, -2.6, -100.6, H), A('s_g02', 40.5, -2.6, -105.0, 0), A('s_g03', 48.7, -2.6, -106.2, PI), A('s_g04', 33.7, -8.9, -38.4, PI), A('s_g05', 39.9, -8.9, -69.2, PI),
    A('s_corr_b', 48.3, -2.6, -94.9, -H), A('s_hall_l1', 64.6, 6, -78.6, PI), A('s_quad_stall', 24.6, 6, -86.0, -H), A('s_quad_exam', 28.4, 6, -40.8, 0), A('s_quad_arcade', 56.8, 6, -52.6, H), A('s_quad_west', 18.4, 6, -62.2, -H), A('s_plaza', 24.8, 6, -104.6, PI), A('s_l2_lockers', 75.4, 10.3, -91.4, PI),
    P('s_park_low', 9.5, 15.6, 0, H), P('s_park_store', 4.4, 120.9, 0, PI), P('s_park_deck', 3.5, 12.4, 3.2, -H), P('s_pil', 11.35, 112.7, 3.2, -H), P('s_robotics', 21.2, 120.2, 3.2, 0),
    M('s_mrd_lobby', -8.6, 7.5, 1.8, IN), M('s_mrd_atrium', 6.6, 22.8, 1.8, SP), M('s_mrd_office', -0.9, 11.35, 6.2, IN), M('s_audi_seats', -6.4, 57.55, 1.82, IN), M('s_audi_stage', 0.2, 62.6, 2.8, SP), M('s_mrd_gallery', -13.6, 17.3, 6.2, IN),
    BE('s_be_hall', 3.3, 7.35, 0, 'd-'), BE('s_be_f1', 12.35, 8.75, 1, 's-'), BE('s_be_f2_fridge', 10.6, 22.2, 2, 's+'), P('s_thindies', -2.4, 98.6, 0, H),
    A('s_food_court', -8.87, 0, 47.42, -H), A('s_yard', 131.2, 0, 20.4, PI), A('s_hostel_alley', -6.4, 0, 98.0, H), A('s_hostel_east', 50.8, 0, 99.2, -H),
    A('s_opera_foyer', 69.95, 6, -5.4, -H), A('s_opera_stage', 50.9, 7, -1.7, 0), A('s_opera_green', 64.2, 7, -1.9, -H), A('s_opera_booth', 39.5, 15.9, 33.9, 0),
    A('s_coffee', 25.7, -2.6, -100.1, -H), A('s_p52_table', 40.6, 0.9, -102.3, 0), A('s_p52_desk', 28.6, 0.9, -102.3, -H), A('s_p52_bay', 50.2, 0.9, -106.7, PI),
    A('s_gym_bags', 8.6, -6.1, -93.3, 0), A('s_gym_shelf', 21.3, -6.1, -94.4, 0), A('s_gym_lockers', 21.75, -9.2, -98.6, -H),
    A('s_audi1_desk', 52.4, 0, -13.6, PI), A('s_audi1_stage', 38.1, 0.85, 22.7, PI), A('s_audi1_corr', 22.3, 0, 32.9, H),
  ],
  // --- 12 open places a crate can fall to
  drops: [
    A('drop_road', 122.0, 3.2, -129.8, 0), A('drop_forecourt', 184.0, 3.2, -130.5, 0), A('drop_bay', 89.4, 0, -122.6, 0), A('drop_quad_n', 33.0, 6, -66.0, 0), A('drop_quad_s', 37.0, 6, -24.0, 0), A('drop_lawn', 109.5, 0, -64.5, 0),
    A('drop_lawn_s', 106.0, 0, -44.0, 0), A('drop_mrd', 80.0, 0, -148.0, 0), A('drop_be', -5.0, 0, -156.0, 0), A('drop_food', 10.15, 1.61, 42.98, 0), A('drop_yard', 128.8, 0, 37.6, 0), A('drop_hostel', 52.0, 0, 107.5, 0),
  ],
  // --- Lost & Found (1.6 m wide, back to a wall)
  lostFound: [
    A('lf_safe', 80.7, 10.3, -83.3, 0, undefined, 'safe room'), A('lf_lobby', 64.6, 0.9, -108.6, H, undefined, 'unused'), A('lf_quad', 57.9, 6, -66.0, -H, undefined, 'east arcade'), M('lf_mrd', -1.8, 32.7, 1.8, OUT, undefined, 'atrium, behind the lift'),
    BE('lf_be', 12.5, 23.45, 0, 'd-', 'BE hall, by the exam hall'), A('lf_food', -5.86, 0, 32.74, -H, undefined, 'food court'),
  ],
  /** the safe room's free wall spots (GJB L2 lounge, floor 10.3) */
  safeRoom: {
    coffee: A('safe_coffee', 60.95, 10.3, -83.3, 0), dosa: A('safe_dosa', 62.95, 10.3, -83.3, 0), chai: A('safe_chai', 65.15, 10.3, -83.3, 0), noodles: A('safe_noodles', 78.95, 10.3, -83.3, 0), bajji: A('safe_bajji', 62.3, 10.3, -76.75, PI),
    workbench: A('safe_workbench', 66, 10.3, -76.9, PI), lostFound: A('safe_lost_found', 80.7, 10.3, -83.3, 0), ammo: A('safe_ammo', 76.5, 10.3, -83.3, 0, undefined, 'the existing ammo station stands here'), radio: A('safe_radio', 66.4, 10.3, -76.65, PI),
    medkit: A('safe_medkit', 64.6, 10.3, -76.7, PI), tulsi: A('safe_tulsi', 67.9, 10.3, -76.75, PI),
    // people standing about: next to the thing they run
    leela: A('safe_leela', 65.0, 10.3, -77.7, PI - 0.4), shanthamma: A('safe_shanthamma', 64.05, 10.3, -82.3, 0.3), zoya: A('safe_zoya', 72.3, 10.3, -82.2, 0.4), kiran: A('safe_kiran', 66.0, 10.3, -78.0, PI),
  },
  /** where players start or respawn in the safe room */
  safeSpawn: [A('safe_spawn_0', 66.0, 10.3, -82.2, 0), A('safe_spawn_1', 68.8, 10.3, -81.6, 0), A('safe_spawn_2', 70.8, 10.3, -80.6, 0), A('safe_spawn_3', 73.0, 10.3, -81.6, 0)],
  /** bases of tall smoke columns beyond the gate and over the city (effects) */
  smoke: [A('smoke_bus', 173.6, 3.2, -166.2, 0), A('smoke_car', 130.8, 0, 42.6, 0), A('smoke_far_n', 120, 3.2, -290, 0), A('smoke_far_e', 330, 3.2, -120, 0), A('smoke_far_s', 230, 0, 150, 0)],
};

/** The last bus's way out (layout.ts) stays free of dressing. */
export { BUS_ROUTE } from '../layout';

/** Openings that can be closed so that the area behind them is locked. */
export const DOOR_ANCHORS: DoorAnchor[] = [
  D('be_main', [-11.1, -161.0], [-10.9, -157.9], 0.45, H, 'door_chained', 'BE main entrance (east face), 3.1 m'),
  D('mrd_lobby_a', mrdAt(-1.2, -0.1), mrdAt(1.2, -0.1), 1.8, OUT, 'door_chained', 'MRD lobby, middle doors, 2.4 m'),
  D('mrd_lobby_b', mrdAt(3.7, -0.1), mrdAt(6.1, -0.1), 1.8, OUT, 'door_chained', 'MRD lobby, north doors, 2.4 m'),
  D('mrd_side', mrdAt(-20.65, 19.42), mrdAt(-20.9, 21.6), 1.8, SM, 'door_metal', 'side door of the window hall to the theatre, 2.2 m (with the two lobby doors and mrd_hall_exit: locks all of MRD)'),
  D('mrd_auditorium', mrdAt(-6.6, 38.7), mrdAt(-4.2, 38.7), 1.8, OUT, 'door_metal', 'passage into the auditorium, 2.4 m'),
  D('mrd_hall_exit', mrdAt(12.2, 49.76), mrdAt(10.41, 48.16), 1.8, SP, 'door_metal', 'fire exit of the auditorium to the north drive, 2.4 m'),
  D('gjb_lobby_w', [61.6, -112.8], [61.6, -109.9], 0.9, H, 'door_metal', 'portal from the GJB lobby to the ramp down to the vestibule, 2.9 m'),
  D('corridor_b_road', [38.1, -109.6], [43.9, -110.5], -2.6, 0, 'door_barricade', 'glass front of the side entrance on PES University Rd, 6 m'),
  D('core_s1', [55, -97.5], [57.4, -97.5], -2.6, 0, 'door_metal', 'stair core S1, ground floor, 2.4 m'),
  D('core_s1_l1', [54, -100.1], [54, -97.7], 6, -H, 'door_metal', 'stair core S1, 1st floor, 2.4 m'),
  D('l2_stairs', [77.9, -78.3], [77.9, -76.2], 10.3, H, 'door_barricade', 'top of the flight into the L2 lounge, 2.1 m'),
  D('l1_hall_w', [59, -82.2], [59, -78.6], 6, -H, 'door_barricade', 'red cafe (L1) to the Quad, 3.6 m'),
  D('parking_w_n', pkAt(0, PARKING.westDoors[0][0]), pkAt(0, PARKING.westDoors[0][1]), 0, -H + PARKING.a, 'door_chained', 'parking -1, door under the yard, 2.8 m'),
  D('parking_w_s', pkAt(-PARKING.screen.off, PARKING.westDoors[1][0]), pkAt(-PARKING.screen.off, PARKING.westDoors[1][1]), 0, -H + PARKING.a, 'door_chained', 'parking -1, door in the screen, 2.8 m'),
  D('parking_ramp', pkAt(PARKING.w, PARKING.lane.vFoot), pkAt(PARKING.lane.u1, PARKING.lane.vFoot), 0, PI + PARKING.a, 'door_chained', 'foot of the lane down from the entry road, 4.6 m (with the two west doors: locks parking -1)'),
  D('parking_w_store', pkAt(0.1, PARKING.labs.store[0]), pkAt(0.1, PARKING.labs.store[1]), 0, -H + PARKING.a, 'door_metal', 'store below the PIL, 2 m'),
  D('pil', pkAt(PARKING.labs.uMid, PARKING.labs.v0 + 1), pkAt(PARKING.labs.uMid, PARKING.labs.v0 + 2.8), 3.2, H + PARKING.a, 'door_metal', 'PES Innovation Lab, 1.8 m'),
  D('robotics', pkAt(PARKING.labs.uMid + 1.5, PARKING.labs.robV0), pkAt(PARKING.labs.uMid + 3.3, PARKING.labs.robV0), 3.2, PI + PARKING.a, 'door_metal', 'Robotics Innovation Lab, 1.8 m'),
  D('cafeteria_n', [90.66, -1.2], [90.82, 1.2], 0, H, 'door_chained', 'cafeteria, north doors, 2.4 m'),
  D('cafeteria_s', [91.55, 10.8], [91.72, 13.2], 0, H, 'door_chained', 'cafeteria, south doors, 2.4 m'),
];
