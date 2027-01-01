import { distToSegment, pointInPoly } from './geom';
import { AREAS, MAIN_GATE_X as GX, ORR, PATHS, ROADS, southFloorY, type V2 } from './layout';

/**
 * Asphalt beside the roads' own strips: the apron outside the gate (from the opening between the gate house and the guard
 * room, along the mural walkway's kerb, out to the service road) and the drive behind BE, wider than the loop road.
 */
export const APRONS: V2[][] = [
  [[GX, -133.6], [GX, -123.95], [170, -123.95], [186, -124.4], [196.5, -124.7], [205, -121.85], [212.7, -121.72], [216.2, -119.6], [216.2, -128.6], [196, -139.2], [184, -145.5], [181.5, -141.5], [178.2, -139], [170, -133.6]],
  [[-6, -201.9], [-6, -210.3], [-17, -208.7], [-37.5, -205.3], [-50, -204], [-50, -199.5], [-12.4, -201.8]],
];
const AREA_Y: Partial<Record<(typeof AREAS)[number]['kind'], number>> = { lawn: 0.045, granite: 0.045, plaza: 0.05, greypaver: 0.05, buffpaver: 0.05, blocks: 0.065, marble: 0.05 };
const on = (x: number, z: number, pts: V2[], w: number): boolean => pts.some((p, i) => i > 0 && distToSegment(x, z, pts[i - 1][0], pts[i - 1][1], p[0], p[1]) < w / 2);

/**
 * Height of the drawn surface above the authored ground outdoors: the layers Campus.ts and city/ground.ts lay over each
 * other, so that wheels stand on the asphalt and not in it.
 */
export function groundTop(x: number, z: number): number {
  const rx = x - ORR.origin[0], rz = z - ORR.origin[1], t = rx * ORR.dir[0] + rz * ORR.dir[1], off = rx * ORR.dir[1] - rz * ORR.dir[0], a = Math.abs(off);
  const kerb = Math.abs(ORR.serviceOffset) + ORR.serviceWidth / 2;
  if (a < kerb) return a > ORR.width / 2 && a < Math.abs(ORR.serviceOffset) - ORR.serviceWidth / 2 ? 0.002 : 0.061; // bare earth under the trees between the two roads
  let y = a > kerb + 0.1 && a < kerb + 2.9 && (off > 0 || t > 215) ? 0.161 : 0.015;
  for (const r of ROADS) if (r.kind !== 'paver' && on(x, z, r.pts, r.width)) y = Math.max(y, 0.061);
  for (const p of APRONS) if (pointInPoly(x, z, p)) y = Math.max(y, 0.067);
  for (const p of PATHS) if (on(x, z, p.pts, p.width)) y = Math.max(y, 0.055);
  for (const p of AREAS) if (!p.mound && pointInPoly(x, z, p.poly)) y = Math.max(y, p.over ? 0.075 : p.y ?? AREA_Y[p.kind] ?? 0.04);
  return Math.max(y, southFloorY(x, z) ? southFloorY(x, z) + 0.05 : 0);
}
