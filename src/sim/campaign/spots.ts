import { bePt, GJB_AC, GJB_L1, GJB_L2, mrdAt, MRD_LV, PARKING, TERRAIN } from '../../world/layout';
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
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI, S = 0;

export const CAMPAIGN_SPOTS = {
  lounge: LOUNGE,
  loungeSpots: {
    workbench: s(66, L2, -76.9, N), ammo: s(76.5, L2, -76.9, N), lostFound: s(70, L2, -76.9, N), med: s(62.5, L2, -76.9, N), armoury: s(68, L2, -76.9, N),
    perks: [s(61, L2, -92.4, S), s(63.6, L2, -92.4, S), s(66.2, L2, -92.4, S), s(74, L2, -92.4, S), s(77, L2, -92.4, S)],
  },
  /** endless mode: the same shops, spread over the campus */
  night: {
    workbench: s(127, PARKING.road, -31.6, N), ammo: s(88.5, 0, -92, W),
    perks: [s(133, 0, -15, W), s(-12.6, 0, 50, E), s(150, H, -141.5, S), s(72, GJB_L2, -92.4, S), s(99, 0, -48, E)],
  },
  /** what is left of the free cans: by the gate's stalls, on the lawn, in the Quad, in the MRD plaza */
  cans: [s(131.6, H, -119.6, N), s(107.6, 0, -59.6, E), s(25.6, 6, -83.2, E), s(94, 0, -129.4, S)],
  fuel: [s(97.5, 0, -99, W), s(122.2, PARKING.road, -90, E), s(128, 0, -21, S), s(146, H, -120.6, N), s(117, 0, -50, W), s(75.5, 0, -137, E)],
  generator: s(131, PARKING.low, -52.5, N),
  beDoor: at(bePt(0, -2.5), 0.45),
  beCard: at(bePt(13, 22), 0.45),
  samples: [[at(bePt(-13, 14), 0.45), at(bePt(15, 28), 0.45)], [at(bePt(-15, 27), 3.95), at(bePt(12, 13.5), 3.95)], [at(bePt(-14, 14), 7.45), at(bePt(15, 27), 7.45)]],
  centrifuge: at(bePt(-13, 26), 7.45),
  mrdDoor: s(73, 0, -147),
  breakers: [at(mrdAt(-7, 9), MRD_LV.f0), at(mrdAt(6, 24), MRD_LV.f1), at(mrdAt(-3, 31), MRD_LV.f0)],
  avDesk: at(mrdAt(-9, 60), 1),
  /** Meera's radio booth: the door in the east wall of the stage, up the right-hand steps */
  booth: at(mrdAt(0.83, 62.62), 1, 0.366),
  /** the unended exam: seven files of five on the hall floor, all facing the stage */
  exam: Array.from({ length: 35 }, (_, i) => mrdAt(-13 + (i % 7) * 3.1, 45.6 + Math.floor(i / 7) * 2.5)),
  examFace: 1.027,
  /**
   * The exam hall of the GJB Assessment Centre (L1, off the Quad's east colonnade): seats as in `exam`, 35 of the 48 desks,
   * front row first, all facing the dais in the south; the invigilator's table (its front to the seats); the doorways
   * (yaw = out of the hall): back to the bag lobby and the foyer, front to the corridor and the second way out; the racks.
   */
  hallSeats: Array.from({ length: GJB_AC.seats.files * GJB_AC.seats.taken }, (_, i): [number, number] => {
    const q = GJB_AC.seats;
    return [q.x0 + (i % q.files) * q.dx, q.z0 + Math.floor(i / q.files) * q.dz];
  }),
  hallY: GJB_L1, hallFace: Math.PI,
  hallDesk: s(76.2, GJB_L1 + GJB_AC.dais[4], -35.35, N),
  hallDoorBack: s(GJB_AC.back[0], GJB_L1, GJB_AC.hall[1], N),
  hallDoorFront: s(GJB_AC.hall[0], GJB_L1, GJB_AC.front[0], W),
  hallBags: s(71.5, GJB_L1, GJB_AC.bags[1] + 0.36, S),
  /** where people from the hostel come running from */
  hostelRoad: [[104, 0, -84], [100, 0, -80]] as V3[],
  /** the brass bell by the Quad steps */
  handBell: s(46, 6, -84, S),
  store: s(-15.1, 0, 37.2, E),
  battery: [s(126, 0, 26, S), s(96.5, 0, 59.5, S), s(144, 0, 12, S)],
  busBay: s(96, 0, -108),
  busFit: [s(98, 0, -103.4, N), s(99.8, 0, -98, E), s(98, 0, -90.8, S)],
  quadIn: s(37, 6, -90),
  quadBoss: s(37, 6, -52),
  quadCrates: [s(24, 6, -96, E), s(50, 6, -28, W)],
  sirens: [s(104, 0, -60, S), s(2, 0, -106.5, S), s(40, 0, 45, S)],
  rescues: [s(43, 0, -81.4, S), s(84, 0, 12, W), s(-33, 0, 60, S), at(bePt(-15, 20), 3.95)],
  lostFound: [s(60.5, 6, -30, E), s(-30, 0, -106, S), s(112, 0, -34, S)],
  drops: [s(110, 0, -40), s(37, 6, -30), s(9.5, 0.43, -132), s(-20, 0, 56), s(68, 0, 50.5), s(120, H, -150)],
  notes: {
    n01: s(148, H, -141, S), n02: s(168.1, H, -122.7, N), n03: s(79.2, GJB_L1, -58.7, N), n04: at(bePt(-15, 25), 7.45), n05: at(bePt(-15, 28), 7.45),
    n06: s(125, PARKING.low, -70, E), n07: s(131.5, 0, -24.2, S), n08: s(68, L2, -92.3, S), n09: s(30.5, 0, -85, E), n10: s(124, PARKING.road, -40, S),
    n11: s(24, 6, -48, E), n12: s(171.4, H, -131.8, W), n13: s(99.5, 0, -96, W), n14: s(100.5, 0, -61, S),
    n19: s(48.2, 6, -84.6, S), n15: at(bePt(12, 14), 3.95), n16: s(99, 0, 58, S), n17: at(bePt(-12, 20), 7.45), n18: s(-28, 0, 58, S),
  } as Record<string, SpotDef>,
  search: [
    s(154, H, -121.6, N, 'Search the bags'), s(122.5, PARKING.road, -84, E, 'Search the scooter'), s(127, PARKING.road, -66, E, 'Search the scooter'), s(123, PARKING.low, -76, E, 'Search the scooter'),
    s(131, PARKING.low, -92, W, 'Search the locker'), s(124.6, PARKING.road, -45, S, 'Search the desk'), s(131, PARKING.road, -36, S, 'Search the desk'), s(61, 0, -78, E, 'Search the reception desk'),
    s(45, 0, -92, S, 'Search the desk'), s(44, 0, -104, S, 'Search the bench'), s(56.5, 0, -90, W, 'Search the cupboard'), s(33, 0, -90, S, 'Search the lab bench'), s(50, 0, -74, S, 'Search the bags'),
    s(23, 6, -72, E, 'Search the bags'), s(52, 6, -40, W, 'Search the bags'), s(30, 6, -104, S, 'Search the counter'), s(76, 0, 2, E, 'Search the counter'), s(92, 0, 16, W, 'Search the table'),
    at(mrdAt(-10, 6), MRD_LV.f0, 0, 'Search the desk'), at(mrdAt(5, 11), MRD_LV.f0, 0, 'Search the office'), at(mrdAt(5, 30), MRD_LV.f0, 0, 'Search the bags'), at(mrdAt(-12, 18), MRD_LV.f1, 0, 'Search the desk'),
    at(bePt(-12, 12), 0.45, 0, 'Search the desk'), at(bePt(12, 30), 0.45, 0, 'Search the desk'), at(bePt(-12, 30), 3.95, 0, 'Search the desk'), at(bePt(12, 24), 3.95, 0, 'Search the locker'), at(bePt(12, 12), 7.45, 0, 'Search the desk'), at(bePt(-12, 20), 7.45, 0, 'Search the locker'),
    s(-13.9, 0, 43.2, E, 'Search the counter'), s(-20, 0, 18, S, 'Search the bins'), s(127, 0, -14, S, 'Search the table'), s(125, 0, -8, S, 'Search the table'), s(-68, 0, -95, E, 'Search the cabin'), s(53, 0, 53.4, S, 'Search the bags'),
    s(22, 0, 70, S, 'Search the bags'), s(100, 0, 40, S, 'Search the bags'), s(108, H, -160, S, 'Search the pavilion'), s(14.5, 0, -125, S, 'Search the steps'),
  ] as SpotDef[],
};
