import { normalizeWinding } from './geom';
import { col, type WorldKit } from './kit';
import { BUILDINGS, type V2 } from './layout';

/**
 * Small exterior details on the non-MRD campus buildings (MRD/buildings agent), merged into the kit buffers:
 *  - hostel IT-Block: the stepped / crenellated cream parapet (2021 hostel tour 1OVI1TlGEho 3:16; satellite);
 *  - PES Food Court: a canteen colonnade with yellow columns under a flat canopy on its Pie R Cube side (the hostel-side
 *    canteens in the 2021 tours have yellow columns and red chairs; the building itself is only known from OSM).
 */
export function buildBlockDetails(kit: WorldKit): void {
  itBlockParapet(kit);
  foodCourtColonnade(kit);
}

function itBlockParapet(kit: WorldKit): void {
  const b = BUILDINGS.find((q) => q.id === 'hostel_it');
  if (!b) return;
  const top = (b.top ?? (b.floorH ?? 3.7) * b.floors) + (b.roof?.parapet ?? 1.1);
  const cream = col('#efe7d6');
  const p = normalizeWinding(b.poly);
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 2.5) continue;
    const ux = dx / len, uz = dz / len, nx = -uz, nz = ux; // outward
    const rot = Math.atan2(-dz, dx);
    // raised merlons with square openings between them, a heavier block at each corner
    const n = Math.max(1, Math.floor(len / 3.2));
    for (let k = 0; k <= n; k++) {
      const corner = k === 0 || k === n;
      const w = corner ? 1.6 : 1.1, h = corner ? 1.6 : 1.1;
      // the corner blocks end at the corner (the two edges' blocks meet in an L) instead of overhanging it by w / 2
      const d = k === 0 ? w / 2 : k === n ? len - w / 2 : (len * k) / n;
      const cx = a[0] + ux * d - nx * 0.18, cz = a[1] + uz * d - nz * 0.18;
      kit.box('plaster', cx, top + h / 2, cz, w, h, 0.36, rot, cream, 0.5);
    }
    // a slim coping band just under the parapet top (reads as the stepped cornice)
    kit.segBox('plaster', a, c, top - 0.25, top - 0.05, 0.2, col('#e4dac6'), 0.1, 0.1, 0.5);
  }
}

function foodCourtColonnade(kit: WorldKit): void {
  const b = BUILDINGS.find((q) => q.id === 'food_court');
  if (!b) return;
  // east face (towards Pie R Cube): OSM vertices (−15.0, 52.6) → (−16.4, 27.2)
  const a: V2 = [-15.0, 52.6], c: V2 = [-16.4, 27.2];
  const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
  const ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len;
  let nx = -uz, nz = ux;
  if (nx < 0) { nx = -nx; nz = -nz; } // outward = east
  const depth = 3.2, y = 3.6;
  const at = (d: number, o: number): V2 => [a[0] + ux * d + nx * o, a[1] + uz * d + nz * o];
  const rot = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
  const m = at(len / 2, depth / 2);
  kit.box('concrete', m[0], y + 0.12, m[1], len - 1.5, 0.24, depth, rot, col('#e6e1d6'), 0.5);
  kit.box('paint', m[0], y + 0.34, m[1], len - 1.4, 0.2, depth + 0.1, rot, col('#b8604a'), 0.5);
  kit.collision.addPolygon([at(0.75, 0), at(len - 0.75, 0), at(len - 0.75, depth), at(0.75, depth)], 0.45, 'concrete', 'canopy', y);
  for (let d = 1.6; d < len - 1; d += 4.0) {
    const q = at(d, depth - 0.35);
    kit.buf('paint', q[0], q[1]).cylinder(q[0], 0, q[1], 0.28, y, 12, col('#d9a441'), false); // painted, not timber grain
    kit.buf('stone', q[0], q[1]).cylinder(q[0], 0, q[1], 0.3, 0.35, 12, col('#3a3c3e'), false);
    kit.collision.addCircle(q[0], q[1], 0.28, y, 'concrete', 'column');
  }
  // Canteen front behind the colonnade: shop bays between plastered piers, most rolling shutters down, two left half
  // open over a dark kitchen with a steel counter. Visual only and at most 0.3 m proud of the wall (inside its margin).
  const bays = 6, D0 = 1.3, bw = (len - 2 * D0) / bays;
  const part = (key: 'plaster' | 'metal' | 'dark' | 'paint' | 'concrete', d: number, off: number, y0: number, y1: number, w: number, dep: number, c: string) => { const q = at(d, off); kit.box(key, q[0], (y0 + y1) / 2, q[1], w, y1 - y0, dep, rot, col(c), 0.5); };
  part('concrete', len / 2, 0.16, 0, 0.14, len - 2 * D0 + 0.5, 0.32, '#a39c8e'); // threshold
  part('plaster', len / 2, 0.1, 3.02, 3.5, len - 2 * D0 + 0.4, 0.2, '#c9b995'); // lintel
  const boards = ['#a3303a', '#c9a227', '#31587a', '#c9a227', '#a3303a', '#4c7a4a'], open = [0.42, 1, 0.58, 1, 1, 1];
  for (let k = 0; k <= bays; k++) part('plaster', D0 + k * bw, 0.11, 0.14, 3.02, 0.42, 0.22, '#c2b18c');
  for (let k = 0; k < bays; k++) {
    const d = D0 + (k + 0.5) * bw, w = bw - 0.42, top = 2.52, foot = 0.14 + (top - 0.14) * (1 - open[k]);
    part('dark', d, 0.012, 0.14, 2.6, w, 0.02, '#0d0c0b');
    part('paint', d, 0.13, 2.6, 2.98, w, 0.06, boards[k]);
    part('metal', d, 0.12, top - 0.02, 2.62, w, 0.2, '#6d6b64'); // shutter box
    part('paint', d, 0.04, foot, top, w, 0.03, k % 2 ? '#86847c' : '#8d8778'); // rolling shutter and its slat joints
    for (let y = foot + 0.09; y < top - 0.03; y += 0.09) part('dark', d, 0.0555, y, y + 0.014, w, 0.003, '#4c4a45');
    part('metal', d, 0.06, foot - 0.04, foot + 0.02, w, 0.05, '#55534d');
    if (open[k] < 1) { part('metal', d, 0.17, 0.14, 1.0, w - 0.1, 0.24, '#9a9a96'); part('metal', d, 0.17, 1.0, 1.05, w, 0.3, '#b4b3ae'); }
  }
}
