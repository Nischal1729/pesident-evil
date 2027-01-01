/**
 * A storey whose builder was written from its own floor (y = 0) set down at another height: while `raised` runs, everything that is
 * drawn (GeoBuffer, instances, furniture) and everything that is solid (StaticCollision) goes up by `dy`. Heights of other storeys
 * have to be given from that floor too (GJB_L1 - dy). Pits (addPit) and lamp points are not shifted.
 */
export const RAISE = { y: 0, placed: false };
export function raised(dy: number, build: () => void): void {
  RAISE.y += dy;
  try { build(); } finally { RAISE.y -= dy; }
}
/**
 * What `build` makes stands at its final heights already: the fall of PES University Rd in front of GJB (world/dip.ts), which takes everything else there
 * down with the ground, leaves it alone.
 */
export function placed(build: () => void): void {
  const was = RAISE.placed; RAISE.placed = true;
  try { build(); } finally { RAISE.placed = was; }
}
