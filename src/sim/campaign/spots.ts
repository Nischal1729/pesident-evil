import { BE_LEVELS, bePt, GJB_AC, GJB_L1, GJB_L2, mrdAt, MRD_LV, PARKING, pkAt, TERRAIN } from '../../world/layout';
import { DRESSING_ANCHORS as D, type Anchor } from '../../world/dressing/anchors';
import type { V3 } from '../shared';
import { LOUNGE } from './places';

/**
 * Named positions the campaign uses, on walkable floor next to reachable ground (tools/test/spots.mjs checks every one).
 * `yaw` turns the prop: its front faces (sin yaw, cos yaw).
 */
export interface SpotDef { pos: V3; yaw: number; what?: string }
const H = TERRAIN.h, L2 = GJB_L2;
const s = (x: number, y: number, z: number, yaw = 0, what?: string): SpotDef => ({ pos: [x, y, z], yaw, what });
const at = (p: readonly [number, number], y: number, yaw = 0, what?: string): SpotDef => s(p[0], y, p[1], yaw, what);
/** in the 2-wheeler parking's frame (layout.ts PARKING) */
const pk = (u: number, v: number, y: number, yaw = 0, what?: string): SpotDef => at(pkAt(u, v), y, yaw + PARKING.a, what);
/** a place the set dressers prepared for it (world/dressing/anchors.ts) */
const a = (q: Anchor, what?: string): SpotDef => ({ pos: q.pos, yaw: q.yaw, what });
const by = (l: Anchor[], id: string): Anchor => l.find((q) => q.id === id)!;
const R = D.safeRoom;
const SEARCH: Record<string, string> = {
  s_cabin: 'the cabin', s_tent: 'the stretcher', s_car_blue: 'the car', s_car_white: 'the car', s_stall: 'the stall', s_admission: 'the admission desk', s_bus_luggage: 'the luggage', s_lobby_desk: 'the reception desk',
  s_g01: 'the counter', s_g02: 'the bench', s_g03: 'the racks', s_g04: 'the bags', s_g05: 'the cup table', s_corr_b: 'the chairs', s_hall_l1: 'the counter', s_quad_stall: 'the stall', s_quad_exam: 'the bags', s_quad_arcade: 'the bags',
  s_quad_west: 'the table', s_plaza: 'the counter', s_l2_lockers: 'the lockers', s_park_low: 'the scooter', s_park_store: 'the store shelf', s_park_deck: 'the scooter', s_pil: 'the desk', s_robotics: 'the workbench', s_mrd_lobby: 'the desk',
  s_mrd_atrium: 'the bags', s_mrd_office: 'the library counter', s_audi_seats: 'the bags', s_audi_stage: 'the flight case', s_mrd_gallery: 'the desk', s_be_hall: 'the desk', s_be_f1: 'the locker', s_be_f2_fridge: 'the fridge', s_thindies: 'the food cart',
  s_food_court: 'the counter', s_yard: 'the scrap', s_hostel_alley: 'the bags', s_hostel_east: 'the bags',
  s_opera_foyer: 'the ticket desk', s_opera_stage: 'the flight case', s_opera_green: 'the dressing tables', s_opera_booth: 'the control desk',
  s_coffee: 'the coffee stall', s_p52_table: 'the desk', s_p52_desk: 'the counter', s_p52_bay: 'the workbench',
  s_gym_bags: 'the kit bags', s_gym_shelf: 'the shelf', s_gym_lockers: 'the lockers',
  s_audi1_desk: 'the registration desk', s_audi1_stage: 'the bags', s_audi1_corr: 'the cartons',
};
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI, S = 0;

export const CAMPAIGN_SPOTS = {
  lounge: LOUNGE,
  loungeSpots: {
    workbench: a(R.workbench), ammo: a(R.ammo), lostFound: a(R.lostFound), med: a(R.medkit), armoury: s(71.75, L2, -83.2, S), vest: s(74.95, L2, -83.25, S), lockers: s(69.15, L2, -76.5, N),
    perks: [a(R.coffee), a(R.dosa), a(R.chai), a(R.noodles), a(R.bajji)],
  },
  /** endless mode: the same shops, spread over the campus */
  night: {
    workbench: pk(6.4, 121.3, PARKING.road, N), ammo: s(88.5, 0, -92, W), vest: s(74.95, L2, -83.25, S), lockers: s(69.15, L2, -76.5, N),
    perks: [pk(-1.3, 103.2, 0, W), s(-5.85, 0, 35.2, W), s(150, H, -141.5, S), s(72, GJB_L2, -92.4, S), s(99, 0, -48, E)],
  },
  /** what is left of the free cans: by the gate's stalls, on the lawn, in the Quad, in the MRD plaza */
  cans: [s(131.6, H, -119.6, N), s(107.6, 0, -59.6, E), s(25.6, 6, -83.2, E), s(94, 0, -129.4, S)],
  fuel: D.fuel.map((q) => a(q, q.id)),
  generator: a(D.generator),
  /** the can that lights the spilled diesel, and the pools [x, y, z, radius] between the second bay and the rest of the floor */
  genTrap: { at: pk(18.2, 104.8, 0, 0.6), fire: ([[13.0, 92.4], [13.4, 97.4]] as [number, number][]).map(([u, v]): [number, number, number, number] => { const [x, z] = pkAt(u, v); return [x, 0, z, 2.4]; }) },
  beDoor: at(bePt(0, -2.5), 0.45),
  beCard: a(D.idCard),
  samples: [[0, 1], [2, 3], [4, 5]].map((f) => f.map((i) => a(D.samples[i]))),
  centrifuge: a(D.centrifuge),
  mrdDoor: s(73, 0, -147),
  /** lobby, first floor, atrium: the order they want */
  breakers: [a(D.breakers[0]), a(D.breakers[2]), a(D.breakers[1])],
  avDesk: a(D.avDesk),
  /** Meera's radio booth: the door in the east wall of the stage, up the right-hand steps */
  booth: at(mrdAt(0.83, 62.62), 2.8, 0.366),
  /**
   * The exam hall of the GJB Assessment Centre (ground floor of the library block, down the stair at the north end of the Quad's west colonnade): 35 of the 48 desks,
   * front row first, all facing the dais in the south; the invigilator's table (its front to the seats); the doorways
   * (yaw = out of the hall): back to the north corridor, the bag room and the foyer, front to the south corridor and the second stair; the racks.
   */
  hallSeats: Array.from({ length: GJB_AC.seats.files * GJB_AC.seats.taken }, (_, i): [number, number] => {
    const q = GJB_AC.seats;
    return [q.x0 + (i % q.files) * q.dx, q.z0 + Math.floor(i / q.files) * q.dz];
  }),
  hallY: GJB_AC.y, hallFace: Math.PI,
  hallDesk: s(-22.8, GJB_AC.y + GJB_AC.dais[4], -57.35, N),
  hallDoorBack: s(GJB_AC.back[0], GJB_AC.y, GJB_AC.hall[1], N),
  hallDoorFront: s(GJB_AC.front[0], GJB_AC.y, GJB_AC.hall[3], S),
  hallBags: s(-20, GJB_AC.y, -93.2, S),
  /** where people from the hostel come running from */
  hostelRoad: [[104, 0, -84], [100, 0, -80]] as V3[],
  /** the brass bell by the Quad steps */
  handBell: s(46, 6, -84, S),
  store: s(-11.3, 0, 45.27, E),
  battery: D.batteries.map((q) => a(q)),
  busBay: s(96, 0, -108),
  /** battery box, fuse box by the front wheel, air line behind the engine flap */
  busFit: [a(D.busPoints[1]), a(D.busPoints[2]), a(D.busPoints[0])],
  quadIn: s(37, 6, -90),
  quadBoss: s(37, 6, -52),
  quadCrates: [s(24, 6, -96, E), s(50, 6, -28, W)],
  sirens: [s(104, 0, -60, S), s(2, 0, -106.5, S), s(40, 0, 45, S)],
  /** somebody has shut themselves in there (`what`: how the goal calls the place) */
  rescues: D.rescues.map((q, i) => ({ ...a(q), what: ['First aid tent by the main gate', 'Store below the PIL', 'Hostel yard, end of the alley', 'Robotics lab, above the PIL'][i] })),
  lostFound: ['lf_quad', 'lf_mrd', 'lf_be', 'lf_food'].map((i) => a(by(D.lostFound, i))),
  drops: D.drops.map((q) => a(q)),
  /** Opera House, stores beside the stage: what the riot unit carried in and never used */
  operaCrate: s(20.7, 7, 1.15, E),
  notes: {
    n01: a(by(D.notes, 'note_03')), n02: a(by(D.notes, 'note_01')), n03: s(-16.3, GJB_AC.y, -88.6, W), n04: a(by(D.notes, 'note_12')),
    n05: at(bePt(-13.5, 22.6), BE_LEVELS.F2), n06: a(by(D.notes, 'note_09')), n07: pk(-2.3, 96.6, 0, S), n08: a(by(D.notes, 'note_08')),
    n09: a(by(D.notes, 'note_14')), n10: pk(9.8, 111, PARKING.road, S), n11: a(by(D.notes, 'note_07')), n12: s(171.4, H, -131.8, W),
    n13: s(101.2, 0, -96, W), n14: s(102.0, 0, -61, S), n15: at(bePt(12, 11.9), BE_LEVELS.F1), n16: s(99, 0, 58, S),
    n17: at(bePt(-24.2, 12), BE_LEVELS.F2), n18: s(-28, 0, 58, S), n19: s(48.2, 6, -84.6, S), n20: a(by(D.notes, 'note_02')),
    n21: a(by(D.notes, 'note_04')), n22: a(by(D.notes, 'note_05')), n23: a(by(D.notes, 'note_10')), n24: a(by(D.notes, 'note_13')),
    n25: a(by(D.notes, 'note_11')), n26: s(44.9, 7, 5.0, N), n27: s(29.9, 0.85, 22.6, N), n28: s(38.6, 0.9, -98.0, N), n29: s(25.7, -2.6, -101.3, N), n30: s(40.6, -9.2, -99.5, N),
  } as Record<string, SpotDef>,
  search: D.search.map((q) => a(q, `Search ${SEARCH[q.id] ?? 'here'}`)),
};
