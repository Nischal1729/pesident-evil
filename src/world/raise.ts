/**
 * A storey whose builder was written from its own floor (y = 0) set down at another height: while `raised` runs, everything that is
 * drawn (GeoBuffer, instances, furniture) and everything that is solid (StaticCollision) goes up by `dy`. Heights of other storeys
 * have to be given from that floor too (GJB_L1 - dy). Pits (addPit) and lamp points are not shifted.
 */
export const RAISE = { y: 0 };
export function raised(dy: number, build: () => void): void {
  RAISE.y += dy;
  try { build(); } finally { RAISE.y -= dy; }
}
