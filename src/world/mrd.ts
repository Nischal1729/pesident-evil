import type { WorldKit } from './kit';
import { buildMrdAuditorium } from './mrdHall';
import { buildMrdInterior } from './mrdInterior';

/**
 * Prof. MRD Block: the enterable part (portal glazing, lobby, atrium, stair, corridor to the theatre side, auditorium).
 * The outside is drawn with the other façades in mrdShell.ts.
 */
export function buildMRD(kit: WorldKit): void {
  buildMrdInterior(kit);
  buildMrdAuditorium(kit);
}
