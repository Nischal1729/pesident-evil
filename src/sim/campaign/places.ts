import { bePt, GJB_L2, mrdAt, MRD_LV, PARKING, TERRAIN } from '../../world/layout';
import type { V3 } from '../shared';
import type { SafeZone } from '../World';

/** Where the story happens. Positions stand on walkable floor (checked by tools/test/places.mjs). */
const H = TERRAIN.h;
const v = (p: readonly [number, number], y: number): V3 => [p[0], y, p[1]];

export const LOUNGE: SafeZone = { x0: 59.3, x1: 80.4, z0: -93, z1: -76.2, y0: 9.2, y1: 13.5 };
export const P = {
  gate: [156, H, -131] as V3,
  spawn: [128, H, -126] as V3,
  lobbyDoor: [86, 0, -80] as V3,
  lobby: [70, 0.1, -80] as V3,
  lounge: [72, GJB_L2, -80.5] as V3,
  generator: [130, PARKING.low, -36.5] as V3,
  fuel: [[95, 0, -100], [126, PARKING.road, -92], [128, 0, -22], [146, H, -120.5], [112, 0, -52], [74, 0, -139]] as V3[],
  beDoor: v(bePt(0, -3), 0.45),
  beCard: v(bePt(12, 20), 0.45),
  samples: [[v(bePt(-12, 14), 0.45), v(bePt(14, 27), 0.45)], [v(bePt(-13, 26), 3.95), v(bePt(12, 14), 3.95)], [v(bePt(-12, 16), 7.45), v(bePt(13, 26), 7.45)]] as V3[][],
  centrifuge: v(bePt(-13, 24), 7.45),
  breakers: [v(mrdAt(-6, 10), MRD_LV.f0), v(mrdAt(-2, 22), 5.6), v(mrdAt(0, 24), MRD_LV.f0)] as V3[],
  avDesk: v(mrdAt(-10, 52), MRD_LV.f0),
  store: [-13.7, 0, 38] as V3,
  battery: [[126, 0, 22], [100, 0, 60], [140, 0, 8]] as V3[],
  busBay: [95, 0, -106] as V3,
  quad: [37, 6, -56] as V3,
  quadIn: [37, 6, -88] as V3,
};
