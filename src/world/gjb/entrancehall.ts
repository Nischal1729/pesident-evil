/**
 * The hall behind PEOPLES EDUCATION SOCIETY on the 1st floor, entered from the porch over the drive-through through
 * sliding doors that stand open: polished marble with rows of black squares, a slatted brown ceiling, the elephant relief
 * on the wall beside the doors between granite pylons, a glazed front to the garden south of it, clear glass to the plaza,
 * a broad dark stair, and behind a glass screen the reading room with its brown counter and terracotta wall.
 * Source: 2025 tour gjbx_uxqjCJBCP_g 9:20–9:56 (inside), 10:16–10:24 (through the doors).
 * Not to scale: the real hall is deeper, here stair core S1 and the wing's rooms are in the way. Not seen:
 * where the stair leads (here to a shut door) and how far the reading room goes.
 */
import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { chairAt } from '../dressing/furniture';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import { driveFootpathZ, GJB_EAST, GJB_HALL, GJB_L1, gjbcEastX, type V2 } from '../layout';
import { FACE } from './faceKit';
import { PORCH_DOORS } from './roaddeck';
import { gridCover, GroupKit, rect, segPoly } from './util';

const S = driveFootpathZ, L1 = GJB_L1, H = GJB_HALL, Y = L1 + H.step, TOP = H.top;
const fx = (z: number) => gjbcEastX(z) + GJB_EAST.glassO;
const MARBLE = col('#aaa69e'), BLACKSQ = col('#1d1e20'), GRANITE = col('#cfccc3'), BASE = col('#4a4f55'), SLATE = col('#84888f'), BROWN = col('#5a4236'), DARKST = col('#2c2826'), IVORY = col('#ded3b9');
/** where the relief's wall ends and the south-east part of the hall begins */
const ZB = -106.07, STAIR = { x0: 59.2, x1: 62.4, foot: -108.4, head: -103.9 };

export function buildEntranceHall(kit: WorldKit): void {
  const g = new GroupKit(kit);
  shell(kit, g);
  front(kit, g);
  stair(kit, g);
  readingRoom(kit, g);
  relief(g, H.relief - 0.1, S(H.relief) + 0.45, ZB - 1.25);
  const far = new THREE.Group(); far.add(standIn(kit));
  g.build('interior:gjb_hall', [66, -107], 58, far);
  gridCover(kit, [[H.x0, S(H.x0)], [80, S(80)], [fx(H.back), H.back], [H.x0, H.back]], TOP + 1.2);
}

/** Floor, ceiling and walls. */
function shell(kit: WorldKit, g: GroupKit): void {
  const C = kit.collision, xW = H.x0, xR = H.relief;
  const plan: V2[] = [[xW, S(xW) - 0.9], [xR, S(xR) - 0.05], [xR, ZB], [fx(ZB), ZB], [fx(H.screen), H.screen], [59, H.screen], [59, -107.5], [xW, -107.5]];
  g.fb('polished').flatPoly(plan, Y + 0.012, MARBLE, 0.4);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 12; k++) { // three rows of black squares from the doors towards the garden front
    const z = -112.6 + k * 1.02, x = 64.3 + r * 1.02 + k * 0.12;
    if (z < H.screen - 0.8) g.fb('polished').flatPoly(rect(x, z, x + 0.72, z + 0.72), Y + 0.018, BLACKSQ, 1);
  }
  C.addPolygon(plan, H.step, 'concrete', 'floor', L1);
  // ceiling: dark deck with brown slats under it, light strips between them
  const lid: V2[] = [[xW, S(xW)], [xR + 0.4, S(xR + 0.4)], [xR + 0.4, ZB], [fx(ZB), ZB], [fx(H.back), H.back], [xW, H.back]];
  kit.buf('white', 66, -106).flatPoly(lid, TOP, col('#2d2724'), 1, true);
  for (let z = -114.2; z < H.screen - 0.1; z += 0.44) {
    const x0 = z > -107.5 ? 59.2 : xW, x1 = z < ZB ? xR : fx(z);
    if (z > S(x1) + 0.1) g.box('wood', (x0 + x1) / 2, TOP - 0.11, z, x1 - x0, 0.2, 0.09, 0, BROWN, 0.5);
  }
  for (const z of [-112.44, -109.8, -107.16, -104.52, -101.88]) g.light(z < ZB ? 65 : 70, TOP - 0.03, z, z < ZB ? 9.5 : 17, 0.02, 0.1);
  for (const p of [[64.6, -110.5], [66, -104.2], [75.5, -103.2]]) kit.lampPoints.push(new THREE.Vector3(p[0], TOP - 0.7, p[1]));

  // north side: over the doors, and from the doors to the relief
  const nw = (x0: number, x1: number, y0: number, y1: number) => kit.segBox('white', [x0, S(x0)], [x1, S(x1)], y0, y1, 0.3, SLATE, 0.17, 0, 0.5);
  nw(56.6, 72.2, L1 + 5.4, GJB_EAST.beam1); nw(56.6, 72.2, L1 - 0.4, L1 + 0.04); nw(65.5, 72.2, L1, L1 + 5.4);
  { // the sliding doors' clear panes (frames: roaddeck.ts porchWalls)
    const xa = 58.4, xb = 65.6, l = Math.hypot(xb - xa, S(xb) - S(xa)), ux = (xb - xa) / l, uz = (S(xb) - S(xa)) / l, at = (s: number, o: number): V2 => [xa + ux * s + uz * o, S(xa) + uz * s - ux * o];
    for (const [s0, s1, o] of PORCH_DOORS.panes) g.pane(at(s0, o), at(s1, o), Y, L1 + 2.94);
    g.pane(at(0, 0.88), at(l, 0.88), L1 + 3.76, L1 + 5.4);
  }
  C.addPolygon([[65.5, S(65.5)], [xR, S(xR)], [xR, S(xR) + 0.32], [65.5, S(65.5) + 0.32]], TOP - L1, 'concrete', 'wall', L1);
  // granite pylons on dark bases: beside the doors and at the relief's other end
  const pylon = (x0: number, z0: number, x1: number, z1: number) => {
    kit.box('granite', (x0 + x1) / 2, (Y + 1.1 + TOP) / 2, (z0 + z1) / 2, x1 - x0, TOP - Y - 1.1, z1 - z0, 0, GRANITE, 0.5);
    kit.box('stone', (x0 + x1) / 2, Y + 0.55, (z0 + z1) / 2, x1 - x0 + 0.05, 1.1, z1 - z0 + 0.05, 0, BASE, 0.5);
    C.addPolygon(rect(x0, z0, x1, z1), TOP - L1, 'concrete', 'wall', L1);
  };
  for (const [y0, y1, m, c, t] of [[Y + 1.1, TOP, 'granite', GRANITE, 0.3], [Y, Y + 1.1, 'stone', BASE, 0.34]] as [number, number, 'granite' | 'stone', THREE.Color, number][]) kit.segBox(m, [65.45, S(65.45)], [xR - 0.08, S(xR - 0.08)], y0, y1, t, c, 0.27, 0, 0.5);
  pylon(65.45, S(65.6) - 0.35, 67.1, S(65.6) + 0.95); pylon(xR - 0.55, ZB - 1.2, xR + 0.7, ZB + 0.06);
  // the relief's wall, and the blue-grey wall of the block behind it towards the south
  kit.box('white', xR + 0.05, (L1 + TOP) / 2, (S(xR) + ZB - 1.1) / 2, 0.3, TOP - L1, ZB - 1.1 - S(xR), 0, IVORY, 0.5);
  kit.segBox('white', [xR, ZB - 0.15], [fx(ZB) + 0.1, ZB - 0.15], L1, TOP, 0.3, SLATE, 0, 0, 0.5);
  kit.segBox('stone', [xR + 0.7, ZB + 0.02], [fx(ZB) - 0.1, ZB + 0.02], Y, Y + 0.2, 0.05, BASE, 0, 0, 0.5);
  C.addPolygon([[xR, S(xR)], [80, S(80)], [fx(ZB), ZB], [xR, ZB]], TOP - L1, 'concrete', 'wall', L1);
  // west side: clear glass to the plaza as far as the stair core, a wall in front of the core
  const zw = S(xW) + 0.1, n = 4;
  g.pane([xW, zw], [xW, -107.55], Y, L1 + 5.4);
  for (let k = 0; k <= n; k++) kit.box('metal', xW, (L1 + 5.4 + Y) / 2, zw + ((-107.6 - zw) * k) / n, 0.12, 5.4 - H.step, 0.07, 0, FACE.FRAME);
  for (const y of [Y + 0.05, L1 + 3.0, L1 + 5.4]) kit.box('metal', xW, y, (zw - 107.55) / 2, 0.12, 0.1, -107.55 - zw, 0, FACE.FRAME);
  kit.box('white', xW, (L1 + 5.4 + GJB_EAST.beam1) / 2, (zw - 107.5) / 2, 0.26, GJB_EAST.beam1 - L1 - 5.4, -107.5 - zw + 0.2, 0, SLATE, 0.5);
  C.addPolygon(rect(xW - 0.1, zw - 0.2, xW + 0.1, -107.5), 8.5, 'metal', 'glazing', L1);
  kit.box('white', 59.1, (L1 + TOP) / 2, (-107.6 + H.back) / 2, 0.2, TOP - L1, H.back + 107.6, 0, SLATE, 0.5);
  kit.box('white', (xW + 59.2) / 2, (L1 + TOP) / 2, -107.58, 59.2 - xW, TOP - L1, 0.1, 0, SLATE, 0.5);
  C.addPolygon(rect(59, -107.6, 59.2, H.back), TOP - L1, 'concrete', 'wall', L1);
  // two glass showcases between the stair and the screen
  for (const x of [63.6, 65.3]) {
    g.box('paint', x, Y + 0.3, -101.4, 1.2, 0.6, 0.6, 0, col('#d9d6cd')); g.box('wood', x, Y + 0.62, -101.4, 1.24, 0.05, 0.64, 0, BROWN); g.box('metal', x, Y + 1.26, -101.4, 1.24, 0.03, 0.64, 0, FACE.FRAME);
    for (const [a, b] of [[[x - 0.6, -101.7], [x + 0.6, -101.7]], [[x + 0.6, -101.1], [x - 0.6, -101.1]], [[x + 0.6, -101.7], [x + 0.6, -101.1]], [[x - 0.6, -101.1], [x - 0.6, -101.7]]] as [V2, V2][]) g.pane(a, b, Y + 0.64, Y + 1.25);
    g.box('metal', x - 0.25, Y + 0.76, -101.4, 0.18, 0.22, 0.12, 0.3, col('#b9954a')); g.box('paint', x + 0.25, Y + 0.72, -101.4, 0.3, 0.14, 0.24, -0.2, col('#7c2f2a'));
    C.addPolygon(rect(x - 0.6, -101.7, x + 0.6, -101.1), 1.3, 'metal', 'prop', Y);
  }
}

/** The garden front: clear panes in the rhythm of the colonnade's glazing (eastface.ts leaves this opening). */
function front(kit: WorldKit, g: GroupKit): void {
  const a: V2 = [fx(-84), -84], b: V2 = [fx(-116), -116], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (s: number): V2 => [a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l];
  const { s0, s1, marks, panels } = H.front;
  g.pane(at(s0), at(s1), L1 + 0.05, TOP);
  for (const s of marks) kit.segBox('metal', at(s - 0.03), at(s + 0.03), L1, TOP, 0.12, FACE.FRAME);
  for (const y of [L1 + 0.08, L1 + 2.6, L1 + 4.2, TOP - 0.05]) kit.segBox('metal', at(s0), at(s1), y - 0.04, y + 0.04, 0.11, FACE.FRAME);
  for (const [p, q] of panels) kit.segBox('paint', at(p), at(q), L1, TOP, 0.07, FACE.PANEL_DK);
  kit.collision.addPolygon(segPoly(at(s0), at(s1), 0.24), TOP - L1, 'metal', 'glazing', L1);
}

/** Broad stair along the plaza side, dark cheeks, up to a shut door. It is barricaded (dressing/gjb.ts): nobody gets up there. */
function stair(kit: WorldKit, g: GroupKit): void {
  const { x0, x1, foot, head } = STAIR, up = 2.72, y1 = Y + up, xm = (x0 + x1) / 2, n = 16;
  for (let i = 0; i < n; i++) { const z = foot + ((head - foot) * i) / n, y = Y + (up * (i + 1)) / n; kit.box('polished', xm, (Y + y) / 2, z + (head - foot) / n / 2, x1 - x0, y - Y, (head - foot) / n, 0, i % 2 ? MARBLE : col('#a19d95'), 0.5); }
  for (const x of [x0 + 0.08, x1 + 0.06]) kit.buf('white', x, foot).beam([x, Y + 0.42, foot - 0.1], [x, y1 + 0.42, head], 0.16, 0.95, DARKST);
  g.b('metal').beam([x1 + 0.06, Y + 1.12, foot], [x1 + 0.06, y1 + 1.12, head], 0.06, 0.06, FACE.FRAME);
  kit.box('white', x1 + 0.06, (Y + y1 + 0.9) / 2, (head + H.screen) / 2, 0.16, up + 0.9, H.screen - head, 0, DARKST);
  kit.box('polished', xm, y1 - 0.06, (head + H.back) / 2, x1 - x0, 0.12, H.back - head, 0, MARBLE, 0.5);
  kit.box('white', x1 + 0.1, (L1 + TOP) / 2, (H.screen + H.back) / 2, 0.2, TOP - L1, H.back - H.screen, 0, SLATE, 0.5);
  kit.box('white', xm, (L1 + TOP) / 2, H.back - 0.06, x1 - x0 + 0.2, TOP - L1, 0.12, 0, SLATE, 0.5);
  g.box('wood', xm, y1 + 1.1, H.back - 0.16, 1.9, 2.2, 0.08, 0, BROWN, 0.5); g.box('metal', xm, y1 + 1.1, H.back - 0.21, 0.03, 2.2, 0.03, 0, FACE.FRAME);
  for (const d of [-0.12, 0.12]) g.box('metal', xm + d, y1 + 1.05, H.back - 0.24, 0.04, 0.4, 0.05, 0, col('#b9bcc0'));
  kit.collision.addPolygon(rect(x0, foot + 0.3, x1 + 0.16, H.back), TOP - L1, 'concrete', 'wall', L1);
}

/** A strip of the reading room behind the glass screen; its doors are locked. */
function readingRoom(kit: WorldKit, g: GroupKit): void {
  const z0 = H.screen, z1 = H.back, x0 = STAIR.x1 + 0.2, x1 = fx(z0), y = Y, zm = (z0 + z1) / 2, n = 11, w = (x1 - x0) / n;
  g.pane([x0, z0], [x1, z0], y, TOP);
  for (let k = 0; k <= n; k++) kit.box('metal', x0 + w * k, (y + TOP) / 2, z0, k % 3 ? 0.05 : 0.09, TOP - y, 0.09, 0, FACE.FRAME);
  kit.box('metal', (x0 + x1) / 2, y + 2.95, z0, x1 - x0, 0.42, 0.14, 0, col('#25272a')); kit.box('metal', (x0 + x1) / 2, y + 0.05, z0, x1 - x0, 0.1, 0.1, 0, FACE.FRAME);
  for (const x of [x0 + 3.9 * w, x0 + 4.1 * w]) g.box('metal', x, y + 1.05, z0 - 0.07, 0.035, 0.5, 0.05, 0, col('#c8cbce'));
  g.fb('polished').flatPoly([[x0, z0], [x1, z0], [fx(z1), z1], [x0, z1]], y + 0.012, col('#b7b2a7'), 0.4);
  const wall = (xa: number, xb: number, c: THREE.Color) => kit.box('white', (xa + xb) / 2, (L1 + TOP) / 2, z1 - 0.06, xb - xa, TOP - L1, 0.12, 0, c, 0.5);
  wall(x0, 71.4, col('#a85a50')); wall(71.4, fx(z1), SLATE);
  for (let k = 0; k < 12; k++) { const u = 66.4 + (k % 4) * 0.42 + (k > 5 ? 0.21 : 0), v = y + 2.0 + Math.floor(k / 4) * 0.42; g.b('paint').beam([u - 0.13, v - 0.13, z1 - 0.14], [u + 0.13, v + 0.13, z1 - 0.14], 0.03, 0.36, col('#8d463e')); }
  g.box('paint', 64.6, y + 2.1, z1 - 0.15, 1.7, 0.95, 0.06, 0, col('#17181b')); // screen on the wall
  g.box('wood', 66.4, y + 0.56, z0 + 1.0, 6.4, 1.12, 0.6, 0, col('#5e4133'), 0.5); kit.box('polished', 66.4, y + 1.14, z0 + 1.0, 6.5, 0.05, 0.7, 0, col('#2a2422'));
  for (const [x, z] of [[72.2, zm + 0.5], [75.0, zm + 0.5], [77.8, zm + 0.5]] as V2[]) {
    g.box('wood', x, y + 0.74, z, 1.7, 0.05, 0.85, 0, col('#a9763f'), 0.5);
    for (const a of [-0.76, 0.76]) for (const b of [-0.34, 0.34]) g.box('wood', x + a, y + 0.36, z + b, 0.06, 0.72, 0.06, 0, col('#8a5c30'));
    chairAt('chair', x - 0.4, y, z - 0.75, 0, 0.4); chairAt('chair', x + 0.42, y, z - 0.72, 0, 0.8);
  }
  for (const x of [66.4, 73.6]) g.light(x, TOP - 0.03, zm, 5.4, 0.02, 0.14);
  kit.lampPoints.push(new THREE.Vector3(71.5, TOP - 0.7, zm));
  kit.collision.addPolygon([[x0, z0 - 0.08], [x1, z0 - 0.08], [fx(z1), z1], [x0, z1]], TOP - L1, 'metal', 'glazing', L1);
}

/** Dark glass in the hall's openings while its inside is culled. */
function standIn(kit: WorldKit): THREE.Mesh {
  const g = new GeoBuffer({ color: true }), c = FACE.GLASS_DK, q = (a: V2, b: V2, y0: number, y1: number) => g.wallQuad(a, b, y0, y1, c, 1, true);
  q([58.4, S(58.4) - 0.5], [65.6, S(65.6) - 0.5], L1 + 0.15, L1 + 5.4);
  q([H.x0, S(H.x0)], [H.x0, -107.55], Y, L1 + 5.4);
  q([fx(ZB) - 0.12, ZB], [fx(H.back) - 0.12, H.back], L1, TOP);
  const m = new THREE.Mesh(g.toGeometry(), kit.material('glass'));
  m.name = 'gk:farHall'; m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}

// ------------------------------------------------------------------------------------------------ the relief
/**
 * Elephant relief, seen from the west: `u` runs to the right (south) from the doors, `v` up from the floor, `d` out of the
 * wall. Drawn on a 6 m wide sheet measured in the frame at 9:41 and fitted between z0 and z1 (7.2 m); ring and head keep
 * their proportions.
 */
function relief(g: GroupKit, x: number, z0: number, z1: number): void {
  const k = (z1 - z0) / 6, B = g.b('paint'), M = g.b('metal');
  type P3 = [number, number, number];
  const at = ([u, v, d]: P3): P3 => [x - d, Y + 0.25 + v, z0 + u * k];
  const tri = (a: P3, b: P3, c: P3, tone: THREE.Color) => {
    const [p, q, r] = [at(a), at(b), at(c)];
    let n = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(new THREE.Vector3(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize();
    const flip = n.x > 0; if (flip) n = n.negate();
    const id = [p, q, r].map((e) => B.vert(e[0], e[1], e[2], n.x, n.y, n.z, 0, 0, tone));
    if (flip) B.tri(id[0], id[2], id[1]); else B.tri(id[0], id[1], id[2]);
  };
  const rod = (a: P3, b: P3, w: number, c: THREE.Color) => M.beam(at(a), at(b), w, w, c);
  const lerp = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // marble foot and the ground of raised lozenges
  g.kit.box('polished', x - 0.06, Y + 0.12, (z0 + z1) / 2, 0.14, 0.24, z1 - z0, 0, MARBLE);
  const loz = col('#d2c6a8');
  for (let i = 0; i < 110; i++) {
    const u = 0.25 + hash2(i * 3.1, 1.3) * 5.5, v = 0.6 + hash2(i * 1.7, 8.1) * 4.6, h = 0.09 + hash2(i, 4.4) * 0.05, e = at([u, v, 0.008]);
    B.beam([e[0], e[1] - h, e[2] - h], [e[0], e[1] + h, e[2] + h], 0.02, 0.05 + hash2(i, 2.2) * 0.12, loz);
  }
  // the great ring with a web of rods
  const RING = col('#4a3f33'), GOLD = col('#a97f3a'), cu = 3.35, cv = 3.3, R = 2.25, on = (t: number, r = R, d = 0.12): P3 => [cu + (Math.cos(t) * r) / k, cv + Math.sin(t) * r, d];
  for (let i = 0; i < 40; i++) rod(on((i / 40) * 6.283), on(((i + 1) / 40) * 6.283), 0.035, RING);
  for (let i = 0; i < 46; i++) { const a = -0.5 + hash2(i, 5.5) * 4.1, b = a + 0.35 + hash2(i, 9.7) * 1.1; rod(on(a, R * (0.75 + hash2(i, 3.3) * 0.25), 0.1 + hash2(i, 6.1) * 0.22), on(b, R * (0.45 + hash2(i, 7.9) * 0.55), 0.1 + hash2(i, 2.7) * 0.22), 0.014, i % 3 ? GOLD : RING); }
  // sprays of small golden triangles sweeping up to both sides
  const spray = (pts: P3[], n: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      const t = (i / n) * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(t)), c = lerp(pts[j], pts[j + 1], t - j), r = 0.09 + hash2(i, seed) * 0.13, a = hash2(i, seed + 1) * 6.28;
      const q = [0, 2.1, 4.0].map((e): P3 => [c[0] + Math.cos(a + e) * r, c[1] + Math.sin(a + e) * r, c[2] + (hash2(i + e, seed) - 0.5) * 0.14]);
      if (i % 3 !== 2) tri(q[0], q[1], q[2], i % 2 ? GOLD : col('#c49a52'));
      for (let e = 0; e < 3; e++) rod(q[e], q[(e + 1) % 3], 0.012, RING);
      if (i) rod(c, lerp(pts[j], pts[j + 1], Math.max(0, t - j - 0.25)), 0.012, RING);
    }
  };
  spray([[0.15, 2.5, 0.2], [0.8, 2.7, 0.25], [1.5, 2.6, 0.3], [2.1, 2.1, 0.3]], 26, 11);
  spray([[0.45, 3.7, 0.2], [0.8, 3.2, 0.25], [1.6, 3.0, 0.3], [2.3, 3.3, 0.28]], 24, 23);
  spray([[2.2, 4.6, 0.2], [2.6, 5.0, 0.24], [3.6, 5.1, 0.24], [4.7, 4.7, 0.2]], 24, 37);
  spray([[4.6, 4.2, 0.2], [5.2, 3.6, 0.24], [5.5, 3.0, 0.22], [5.9, 2.7, 0.18]], 22, 51);
  // mountains of white, brown and grey facets either side of the head
  const tones = ['#e4e1da', '#d5d1c8', '#e9e7e1', '#b9b4aa', '#6a5143', '#cfcac0', '#b98a45', '#8f8a82'].map(col);
  const range = (u0: number, u1: number, crest: (t: number) => number, n: number, seed: number) => {
    const rows = 4, V: P3[][] = [];
    for (let i = 0; i <= n; i++) V.push(Array.from({ length: rows }, (_, r): P3 => { const t = i / n, e = i * 9.1 + r; return [u0 + (u1 - u0) * t + (hash2(e, seed) - 0.5) * 0.2, 0.04 + (crest(t) * r) / (rows - 1) + (r ? (hash2(e, seed + 2) - 0.5) * 0.22 : 0), 0.07 + hash2(e, seed + 4) * 0.26]; }));
    for (let i = 0; i < n; i++) for (let r = 0; r < rows - 1; r++) {
      const [a, b, c, d] = [V[i][r], V[i + 1][r], V[i + 1][r + 1], V[i][r + 1]], h = hash2(i * 5.3 + r, seed + 6);
      tri(a, b, c, tones[Math.floor(h * 8) % 8]); tri(a, c, d, tones[Math.floor(((h * 7.3) % 1) * 8) % 8]);
    }
  };
  range(0.05, 3.15, (t) => 0.75 + 1.25 * Math.sin(Math.min(1, t * 1.15) * 1.7) + (t > 0.3 && t < 0.42 ? 0.45 : 0), 9, 61);
  range(4.05, 5.95, (t) => 1.75 - 0.95 * t, 6, 83);
  // the head: forehead, ears, eyes, trunk hanging to the foot
  const hu = 3.62, T = ['#4f9ba3', '#7fbcc0', '#2f7d88', '#b9d6d4', '#e7ece9'].map(col), K = ['#d9826a', '#e7ab92', '#b5533f', '#f0cdb9', '#c96a4f'].map(col);
  const p: Record<string, P3> = {
    t0: [-0.4, 3.56, 0.3], t1: [0.03, 3.86, 0.4], t2: [0.42, 3.6, 0.3], f0: [-0.3, 2.95, 0.62], f1: [0.02, 3.05, 0.78], f2: [0.32, 2.95, 0.62], e0: [-0.52, 2.55, 0.46], e2: [0.52, 2.55, 0.46], c: [0, 2.5, 0.86],
    n0: [-0.36, 2.0, 0.58], n1: [0.36, 2.0, 0.58], m: [0, 1.95, 0.84], k0: [-0.24, 1.35, 0.5], k1: [0.25, 1.35, 0.5], km: [0, 1.3, 0.72], q0: [-0.2, 0.7, 0.36], q1: [0.2, 0.68, 0.36], qm: [0.02, 0.66, 0.54], z: [0.1, 0.12, 0.26],
    a0: [-0.86, 3.3, 0.2], a1: [-1.42, 3.34, 0.12], a2: [-1.36, 2.42, 0.14], a3: [-0.98, 1.62, 0.18], a4: [-0.86, 2.7, 0.4], b0: [0.88, 3.34, 0.2], b1: [1.46, 3.4, 0.12], b2: [1.34, 2.4, 0.14], b3: [0.96, 1.58, 0.18], b4: [0.88, 2.74, 0.4],
    x0: [-0.42, 1.98, 0.56], x1: [-0.22, 1.9, 0.62], xz: [-0.62, 1.12, 0.86], y0: [0.42, 1.98, 0.56], y1: [0.22, 1.9, 0.62], yz: [0.6, 1.1, 0.86],
  };
  const SEAM = col('#e9e4d6');
  const face = (list: string, tone: THREE.Color[]) => list.split(' ').forEach((s, i) => { const [a, b, c] = s.split(',').map((e): P3 => [hu + p[e][0] / k, p[e][1], p[e][2]]); tri(a, b, c, tone[(i * 3 + (i >> 1)) % tone.length]); for (const [m, n] of [[a, b], [b, c], [c, a]]) rod(m, n, 0.012, SEAM); });
  face('t0,t1,f0 t1,f1,f0 t0,f0,e0 f0,f1,c f0,c,e0 e0,c,n0 c,m,n0 n0,m,k0 m,km,k0 k0,km,q0 km,qm,q0 q0,qm,z t0,a0,a4 a0,a1,a4 a1,a2,a4 a2,a3,a4 t0,a4,e0 e0,a4,a3 e0,a3,n0', T);
  face('t1,t2,f2 t1,f2,f1 t2,e2,f2 f2,c,f1 f2,e2,c e2,n1,c c,n1,m n1,k1,m m,k1,km k1,q1,km km,q1,qm q1,z,qm t2,b4,b0 b0,b4,b1 b1,b4,b2 b2,b4,b3 t2,e2,b4 e2,b3,b4 e2,n1,b3', K);
  face('x0,x1,xz y0,y1,yz', [col('#efece2')]);
}
