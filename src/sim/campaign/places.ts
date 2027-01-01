import { GJB_L2, TERRAIN } from '../../world/layout';
import type { V3 } from '../shared';
import type { SafeZone } from '../World';

/** Where the story happens. Positions stand on walkable floor (checked by tools/test/places.mjs). */
const H = TERRAIN.h;

export const LOUNGE: SafeZone = { x0: 59.3, x1: 80.4, z0: -93, z1: -76.2, y0: 9.2, y1: 13.5 };
export const P = {
  gate: [156, H, -131] as V3,
  spawn: [128, H, -126] as V3,
  lobbyDoor: [89.5, 0, -109] as V3,
  lobby: [75.5, 0.9, -108.4] as V3,
  lounge: [72, GJB_L2, -80.5] as V3,
  quadIn: [37, 6, -88] as V3,
};
