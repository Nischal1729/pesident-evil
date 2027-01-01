import { BE_LIFT, bePt, GJB_LOBBY, type DoorDef } from '../world/layout';
import type { StaticCollision } from './Collision';

/**
 * Doorways the campaign can lock. The list is fixed (its order indexes the nav graph's door nodes); a locked door is a
 * solid panel that no path crosses, an open one is nothing at all. Endless mode leaves them all open.
 */
export const DOORS: DoorDef[] = [
  { id: 'be_main', a: bePt(-3.2, 0.6), b: bePt(3.2, 0.6), y: 0.45, look: 'chained', name: 'BE block' },
  { id: 'gjb_west', a: [GJB_LOBBY.x0, GJB_LOBBY.portal[0]], b: [GJB_LOBBY.x0, GJB_LOBBY.portal[1]], y: GJB_LOBBY.floor, look: 'metal', name: 'GJB ground floor' },
  ...([0, 1] as const).map((i): DoorDef => ({ id: `lift_${i}`, a: bePt(BE_LIFT.s0 + 0.1, BE_LIFT.door[0]), b: bePt(BE_LIFT.s0 + 0.1, BE_LIFT.door[1]), y: BE_LIFT.stops[i].y, h: BE_LIFT.doorH, look: 'lift', name: 'Lift' })),
];

/** Register the panels (tag `door:<id>`), once per collision world, before the nav graph is built. */
export function addDoorPrisms(col: StaticCollision): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const d of DOORS) out.set(d.id, [col.addSegment(d.a, d.b, 0.22, d.h ?? 2.5, 'metal', `door:${d.id}`, d.y)]);
  return out;
}
