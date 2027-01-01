import { pointInPoly, polyBounds } from '../../world/geom';
import { AREAS, ROADS, type AreaKind } from '../../world/layout';
import type { StaticCollision } from '../Collision';
import type { Ground } from './tuning';

/** What the tyres stand on, from the plan of the campus. */
const KIND: Record<AreaKind, Ground> = {
  lawn: 'grass', redsoil: 'soil', soil: 'soil', bed: 'soil', paver: 'paver', greypaver: 'paver', buffpaver: 'paver', pinkpaver: 'paver', blocks: 'paver', plaza: 'paver',
  concrete: 'concrete', court: 'concrete', beigeslab: 'concrete', granite: 'smooth', marble: 'smooth',
};
const areas = AREAS.map((a) => ({ g: KIND[a.kind] ?? 'concrete', poly: a.poly, b: polyBounds(a.poly), over: !!a.over })).reverse(); // the last one laid is on top
const roads = ROADS.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, hw: r.width / 2, g: (r.kind === 'paver' ? 'paver' : 'asphalt') as Ground })));

export function groundKind(col: StaticCollision, x: number, y: number, z: number): Ground {
  if (y > col.baseAt(x, z) + 0.45) return 'concrete'; // a deck or a floor
  for (const a of areas) if (a.over && x > a.b.minX && x < a.b.maxX && z > a.b.minZ && z < a.b.maxZ && pointInPoly(x, z, a.poly)) return a.g;
  for (const r of roads) {
    const dx = r.b[0] - r.a[0], dz = r.b[1] - r.a[1], t = Math.max(0, Math.min(1, ((x - r.a[0]) * dx + (z - r.a[1]) * dz) / (dx * dx + dz * dz || 1)));
    if ((x - r.a[0] - dx * t) ** 2 + (z - r.a[1] - dz * t) ** 2 < r.hw * r.hw) return r.g;
  }
  for (const a of areas) if (x > a.b.minX && x < a.b.maxX && z > a.b.minZ && z < a.b.maxZ && pointInPoly(x, z, a.poly)) return a.g;
  return 'concrete';
}
