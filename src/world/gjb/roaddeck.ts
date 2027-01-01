/**
 * The open terrace on L1 north of the covered plaza. Its deck lies over PES University Rd between the plaza's west edge
 * and the north-east porch, so the road runs under the building for its whole length here. It hangs lower than the porch's (ROAD_DECK.clear), as one soffit
 * with the side entrance's, over the lowest stretch of the road (ROAD_DIP).
 * Sources: tour 9:56–10:52 (pergola, floor, walls); satellite 2026 (paving and five pairs of beams over the road,
 * x 18…50); March 2024 walk 24:36 (the deck and the pergola from the west); 2025 tour 6:36–6:45 (soffit of red-brown boards with pale joints, granite piers in slabs with a
 * dark cap and a small lamp towards the building); March 2026 walk 8:28–8:40 (on the terrace:
 * grey granite floor, dark planter with heliconia).
 * Not seen in any source: the north planter's far half and the soffit's lights.
 */
import * as THREE from 'three';
import { placed } from '../raise';
import type { WorldKit } from '../kit';
import { heliconiaRow } from '../landscape';
import { SOFFIT_BOARD, SOFFIT_STRIP } from './sideentry';
import type { SignUVs } from '../signs';
import { coated } from '../surfaces/detail';
import { COVERED_PLAZA, DRIVE_THROUGH, driveFootpathZ, driveNorthZ, GJB_L1, plazaParapetZ, pesRdZ, ROAD_DECK, roadDipY, type V2 } from '../layout';

const col = (c: string) => new THREE.Color(c);
const FASCIA = col('#6d7276'), CAP = col('#2c2e30'), STRIP = col('#97694c'), BROWN = col('#34322f'), BEAM = col('#74838f'), PIER = col('#d3cfc4'), SLAB = col('#c9c7c1');

export function roadDeck(kit: WorldKit): void {
  const { x0, x1, clear, piers, beams, beamY } = ROAD_DECK, L1 = GJB_L1, N = driveNorthZ, S = plazaParapetZ, C = kit.collision, xm = 38;
  const top = L1 + 0.95, edge: V2[] = [[x0, N(x0)], [xm, N(xm)], [x1, N(x1)]];
  const deck: V2[] = [...edge, [x1, S(x1)], [xm, S(xm)], [x0, S(x0)]], cz = N(xm) + 5;
  kit.buf('polished', xm, cz).flatPoly(deck, L1 + 0.045, col('#aeafab'), 2);
  // soffit: red-brown boards along the road, pale metal joints across it
  kit.buf('boards', xm, cz).flatPoly(deck, clear, SOFFIT_BOARD, 1, true);
  for (let x = x0 + 3; x < x1; x += 3) kit.box('metal', x, clear - 0.004, (N(x) + S(x)) / 2, 0.03, 0.009, S(x) - N(x), 0, SOFFIT_STRIP);
  C.addPolygon(deck, L1 - clear, 'concrete', 'deck', clear);
  // the floor edge of the podium over the glass strip of its road wall (seen from the road the one-sided floor let the sky through)
  for (const [xa, xb] of [[x0, xm], [xm, x1]]) kit.segBox('stone', [xa, S(xa)], [xb, S(xb)], L1 - 0.72, L1 + 0.02, 0.3, BROWN, 0.18, 0.05);
  // edges: a dark granite band as high as the planter behind it, over a brown strip set back a little
  const band = (a: V2, b: V2) => {
    kit.segBox('stone', a, b, clear - 0.04, clear + 0.9, 0.3, STRIP, 0.05);
    kit.segBox('stone', a, b, clear + 0.9, top, 0.3, FASCIA, -0.08, 0.02, 0.5);
  };
  band(edge[0], edge[1]); band(edge[1], edge[2]); band([x0, S(x0)], [x0, N(x0)]);
  // planters along both open edges
  const plant = (a: V2, b: V2) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n: V2 = [-dz / l, dx / l], at = (p: V2, o: number): V2 => [p[0] + n[0] * o, p[1] + n[1] * o];
    kit.segBox('stone', at(a, 1.35), at(b, 1.35), L1, L1 + 0.6, 0.14, FASCIA, 0, 0.02, 0.5);
    kit.segBox('stone', at(a, 1.35), at(b, 1.35), L1 + 0.6, L1 + 0.66, 0.24, CAP, 0, 0.02);
    kit.segBox('stone', at(a, 0.75), at(b, 0.75), L1, L1 + 0.52, 1.1, col('#3a2f25'));
    heliconiaRow(kit, at(a, 0.8), at(b, 0.8), L1 + 0.5, 1.0);
    C.addPolygon([a, b, at(b, 1.42), at(a, 1.42)], 1.1, 'concrete', 'parapet', L1);
  };
  plant(edge[0], edge[1]); plant(edge[1], edge[2]);
  plant([x0, S(x0)], [x0, N(x0) + 1.4]);
  // to the higher soffit of the drive-through its end stands as a beam of the same boards
  kit.segBox('boards', [x1 - 0.02, N(x1)], [x1 - 0.02, driveFootpathZ(x1)], clear - 0.02, DRIVE_THROUGH.clear + 0.05, 0.08, SOFFIT_BOARD, 0, 0, 1); kit.segBox('metal', [x1 + 0.03, N(x1)], [x1 + 0.03, driveFootpathZ(x1)], clear - 0.03, clear + 0.05, 0.03, SOFFIT_STRIP);
  // piers of granite slabs on the north kerb, a dark cap under the soffit, a small lamp towards the building
  placed(() => {
    for (const x of piers) {
      const z = N(x) + 0.55, y0 = roadDipY(x) - 0.3, h = clear - 0.16 - y0;
      kit.box('flamed', x, y0 + h / 2, z, 1.0, h, 0.95, 0, SLAB, 1); kit.box('metal', x, clear - 0.08, z, 0.9, 0.18, 0.85, 0, col('#39414b'));
      for (let y = y0 + 1.45; y < clear - 0.5; y += 1.15) kit.box('dark', x, y, z, 1.006, 0.012, 0.956, 0, col('#77746e'));
      kit.box('metal', x, roadDipY(x) + 4.6, z + 0.55, 0.16, 0.34, 0.16, 0, col('#2a2d30')); kit.box('emissive', x, roadDipY(x) + 4.5, z + 0.635, 0.1, 0.1, 0.012, 0, col('#ffe9c4'));
      C.addCircle(x, z, 0.62, clear - y0, 'concrete', 'column', y0);
    }
    const x = piers[0] - 0.62, z = N(piers[0]) + 0.6, y = roadDipY(x) + 4.6; kit.box('metal', x, y, z, 0.2, 0.5, 0.34, 0, col('#5b5148')); kit.box('emissive', x - 0.11, y, z, 0.02, 0.36, 0.22, 0, col('#ffffff')); // lantern on the corner pier
  });
  // pergola (tour 10:16–10:52): grey box frames, a post under every beam behind the north planter, the south ends on one long deep
  // beam that spans free between a post at each end of the terrace; the beams run on to the roof of the covered plaza
  const b = kit.buf('metal', xm, cz), zp = (x: number) => N(x) + 1.85, zl = (x: number) => S(x) + 0.5;
  for (const x of beams) {
    b.beam([x, beamY - 0.35, zp(x) - 0.3], [x, beamY - 0.35, S(x) + COVERED_PLAZA.pergolaDepth + 0.5], 0.5, 0.7, BEAM);
    b.box(x, (L1 + beamY - 0.7) / 2, zp(x), 0.55, beamY - 0.7 - L1, 0.55, 0, BEAM);
    C.addCircle(x, zp(x), 0.4, beamY - L1, 'metal', 'pergola', L1);
  }
  const line = (z: (x: number) => number, xa: number, xb: number, w: number, h: number) => { const xs = [xa, xm, xb]; for (let i = 1; i < 3; i++) b.beam([xs[i - 1], beamY - h / 2, z(xs[i - 1])], [xs[i], beamY - h / 2, z(xs[i])], w, h, BEAM); };
  line(zl, x0 + 0.1, x1 + 0.1, 0.9, 1.3); line(zp, beams[0] - 0.3, x1, 0.5, 0.7);
  for (const x of [x0 + 0.75, x1 - 0.4]) { b.box(x, (L1 + beamY - 1.3) / 2, zl(x), 0.95, beamY - 1.3 - L1, 0.95, 0, BEAM); kit.box('stone', x, L1 + 0.3, zl(x), 1.0, 0.6, 1.0, 0, CAP); C.addCircle(x, zl(x), 0.6, beamY - L1, 'metal', 'pergola', L1); }
  // black granite inlays in the pale floor: a wide field along the terrace, a band under the long beam
  const lay = (xa: number, xb: number, f0: (x: number) => number, f1: (x: number) => number) => kit.buf('polished', (xa + xb) / 2, f0(xm)).flatPoly([[xa, f0(xa)], [xb, f0(xb)], [xb, f1(xb)], [xa, f1(xa)]], L1 + 0.05, col('#3f4245'), 2);
  for (const [xa, xb] of [[24.6, 38], [38, 50.4]]) lay(xa, xb, (x) => S(x) - 5.6, (x) => S(x) - 2.6);
  for (const [xa, xb] of [[21.6, 38], [38, 53.6]]) lay(xa, xb, (x) => S(x) + 1.4, (x) => S(x) + 2.6);
  // outdoor unit of an air conditioner at the west end, against the library's white wall (March 2026 walk 8:28)
  { const x = x0 + 2.0, z = S(x0) + 0.55; kit.box('metal', x, L1 + 0.92, z, 0.42, 1.5, 1.05, 0, col('#d9d8d2')); for (const y of [0.56, 1.28]) { kit.buf('dark', x, z).beam([x + 0.2, L1 + y, z], [x + 0.225, L1 + y, z], 0.62, 0.62, col('#8b8f92')); kit.buf('dark', x, z).beam([x + 0.22, L1 + y, z], [x + 0.235, L1 + y, z], 0.2, 0.2, CAP); } C.addPolygon([[x - 0.25, z - 0.55], [x + 0.25, z - 0.55], [x + 0.25, z + 0.55], [x - 0.25, z + 0.55]], 1.7, 'metal', 'prop', L1); }
  // light strips over the road, as in the drive-through
  for (let x = x0 + 3; x < x1 - 1; x += 5) kit.box('emissive', x, clear - 0.04, pesRdZ(x), 2.2, 0.06, 0.25, 0, col('#ffffff'));
}

/** The entrance's sliding doors along the south wall: [s, o] of the uprights, [s0, s1, o] of the panes, the open gap. */
export const PORCH_DOORS = {
  frames: [[0.04, 0.9], [1.25, 0.9], [2.45, 0.9], [2.5, 0.8], [1.3, 0.8], [4.95, 0.8], [6.15, 0.8], [5.0, 0.9], [6.2, 0.9], [7.4, 0.9]] as V2[],
  panes: [[0, 2.45, 0.9], [1.3, 2.5, 0.8], [4.95, 6.15, 0.8], [5.0, 7.4, 0.9]] as [number, number, number][],
  open: [2.5, 4.95] as V2,
};

/**
 * The porch over the drive-through from inside (tour 9:52–10:32): a blank blue-grey wall with a granite plinth on the north side,
 * red-brown panels on the inner faces of the big frame, and in the south wall the glazed entrance PEOPLES EDUCATION SOCIETY
 * between two granite pylons, a step in front of it and two help desks. The hall behind the doors: gjb/entrancehall.ts.
 */
export function porchWalls(kit: WorldKit, signs: SignUVs, xR: number, rY: number): void {
  const L1 = GJB_L1, C = kit.collision, x0 = ROAD_DECK.x1, N = (x: number) => driveNorthZ(x) + 0.3, S = driveFootpathZ;
  const WALL = col('#5f6c79'), WOOD = col('#94624c'), a: V2 = [x0, N(x0)], b: V2 = [xR + 0.2, N(xR + 0.2)];
  kit.segBox('white', a, b, L1, rY, 0.4, WALL, 0, 0.02, 0.5);
  kit.segBox('stone', a, b, L1, L1 + 0.95, 0.12, FASCIA, 0.25, 0, 0.5);
  for (const x of [x0 + 0.3, 60.2, 65.6]) { kit.box('white', x, (L1 + 0.95 + rY) / 2, N(x) + 0.3, 0.8, rY - L1 - 0.95, 0.35, 0, WALL); kit.box('stone', x, L1 + 0.48, N(x) + 0.32, 0.86, 0.96, 0.42, 0, FASCIA); }
  C.addPolygon([a, b, [b[0], b[1] + 0.35], [a[0], a[1] + 0.35]], rY - L1, 'concrete', 'wall', L1);
  // panels beside the frame's legs
  const panel = (xa: number, xb: number, z: (x: number) => number, o: number) => { const p: V2 = [xa, z(xa)], q: V2 = [xb, z(xb)]; kit.segBox('boards', p, q, L1 + 0.95, rY, 0.3, WOOD, o, 0, 0.5); kit.segBox('stone', p, q, L1, L1 + 0.95, 0.34, FASCIA, o, 0, 0.5); for (let k = 1; k < 3; k++) { const x = xa + ((xb - xa) * k) / 3; kit.box('dark', x, (L1 + 0.95 + rY) / 2, z(x) + o * 1.42, 0.02, rY - L1 - 0.95, 0.02, 0, col('#4b2619')); } };
  panel(xR - 4, xR - 0.3, N, 0.36); panel(xR - 2.6, xR - 0.3, S, -0.2);
  // light strips along the ceiling
  for (let k = 0; k < 5; k++) { const f = 0.14 + k * 0.18, z = (x: number) => N(x) + (S(x) - N(x)) * f; kit.segBox('emissive', [x0 + 0.6, z(x0 + 0.6)], [xR - 0.8, z(xR - 0.8)], rY - 0.03, rY + 0.02, 0.07, col('#ffffff')); }
  for (const x of [59, 67]) kit.lampPoints.push(new THREE.Vector3(x, rY - 0.6, (N(x) + S(x)) / 2));
  // the entrance: frame of reference along the south wall, s to the east, o out of the wall (north)
  const xa = 58.4, xb = 65.6, l = Math.hypot(xb - xa, S(xb) - S(xa)), ux = (xb - xa) / l, uz = (S(xb) - S(xa)) / l, rot = Math.atan2(-uz, ux);
  const at = (s: number, o: number): V2 => [xa + ux * s + uz * o, S(xa) + uz * s - ux * o];
  const put = (mat: Parameters<WorldKit['box']>[0], s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, uv?: number) => { const m = at((s0 + s1) / 2, (o0 + o1) / 2); kit.box(mat, m[0], L1 + (y0 + y1) / 2, m[1], s1 - s0, y1 - y0, o1 - o0, rot, c, uv); };
  const solid = (s0: number, s1: number, o0: number, o1: number, h: number, base = 0) => C.addPolygon([at(s0, o0), at(s1, o0), at(s1, o1), at(s0, o1)], h, 'concrete', 'wall', L1 + base);
  const H = 5.4, FR = col('#2a2d31');
  for (const s of [-1.95, l]) { put('polished', s, s + 1.95, 1.15, H + 1.0, 0, 1.45, PIER, 0.5); put('stone', s - 0.03, s + 1.98, 0, 1.15, 0, 1.49, FASCIA, 0.5); solid(s, s + 1.95, 0, 1.45, H); }
  put('white', -1.95, l + 1.95, H, rY - L1, 0, 1.75, WALL);
  // sliding doors: fixed panes at both ends, the two leaves pushed back behind them (clear panes: gjb/entrancehall.ts)
  for (const d of PORCH_DOORS.frames) put('metal', d[0] - 0.03, d[0] + 0.03, 0.14, 3.0, d[1] - 0.05, d[1] + 0.05, FR);
  for (const [s0, s1, o] of PORCH_DOORS.panes) for (const y of [0.17, 2.92]) put('metal', s0, s1, y - 0.03, y + 0.03, o - 0.03, o + 0.03, FR);
  for (let k = 0; k < 5; k++) { const s = (l * (k + 0.5)) / 5; put('metal', s - 0.02, s + 0.02, 3.75, H, 0.84, 0.94, FR); }
  // the film on the upper panes: a fine mural in ochre, violet, maroon and white, seen from both sides; granite beam inside
  const FILM = ['#a8913f', '#b59a4c', '#77708f', '#c9c6c0', '#8a3a40', '#8d7b98', '#7d8a62', '#d6d2c8'].map(col), fw = (l - 0.2) / 34;
  for (let i = 0; i < 34; i++) for (let j = 0; j < 4; j++) { const h = (i * 7 + j * 13 + ((i * i + j * 5) % 11)) % 10, s = 0.1 + i * fw; if (h < 8) put('paint', s, s + fw, 3.84 + j * 0.39, 3.84 + (j + 1) * 0.39, 0.8, 0.82, FILM[h]); }
  put('granite', 0, l, 3.02, 3.8, 0.72, 0.84, col('#8d8c88'), 0.5);
  put('metal', 0, l, 2.94, 3.06, 0.82, 0.98, FR);
  put('white', -0.1, l + 0.1, 3.06, 3.76, 0.86, 1.12, col('#eceae4'));
  { const m = at(l / 2, 1.135); kit.signQuad(signs.pesSociety, m[0], L1 + 3.41, m[1], l - 0.3, 0.65, uz, -ux, true); }
  put('stone', -2.3, l + 2.3, 0, 0.14, 0, 2.6, CAP, 0.5); C.addPolygon([at(-2.3, 0), at(l + 2.3, 0), at(l + 2.3, 2.6), at(-2.3, 2.6)], 0.14, 'concrete', 'step', L1);
  solid(0, PORCH_DOORS.open[0], 0.76, 0.98, H); solid(PORCH_DOORS.open[1], l, 0.76, 0.98, H); solid(PORCH_DOORS.open[0], PORCH_DOORS.open[1], 0.76, 1.12, H - 2.94, 2.94);
  // help desks: white panel in a red-brown frame
  for (const [x, z] of [[61.4, -119.2], [57.6, -121.0]] as V2[]) {
    kit.box('wood', x, L1 + 0.5, z, 3.2, 1.0, 0.78, 0.12, WOOD, 0.5); kit.box('white', x - 0.05, L1 + 0.5, z + 0.36, 2.7, 0.66, 0.1, 0.12, col('#e9e4d8')); kit.box('white', x + 0.05, L1 + 0.5, z - 0.36, 2.7, 0.66, 0.1, 0.12, col('#e9e4d8'));
    C.addPolygon([[x - 1.65, z - 0.25], [x + 1.55, z - 0.62], [x + 1.65, z + 0.25], [x - 1.55, z + 0.62]], 1.05, 'wood', 'desk', L1);
  }
}
