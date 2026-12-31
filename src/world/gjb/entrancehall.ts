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
import { buildRelief } from './relief';
import { PORCH_DOORS } from './roaddeck';
import { gridCover, GroupKit, rect, segPoly } from './util';

const S = driveFootpathZ, L1 = GJB_L1, H = GJB_HALL, Y = L1 + H.step, TOP = H.top;
const fx = (z: number) => gjbcEastX(z) + GJB_EAST.glassO;
const MARBLE = col('#98948d'), BLACKSQ = col('#1d1e20'), GRANITE = col('#cfccc3'), BASE = col('#4a4f55'), SLATE = col('#84888f'), BROWN = col('#5a4236'), DARKST = col('#2c2826'), IVORY = col('#ded3b9');
/** where the relief's wall ends and the south-east part of the hall begins */
const ZB = -106.07;
/** the relief's wall stands between the pylon beside the doors and the one at its other end, turned about 110° to the doors (2025 tour 9:38, 9:54) */
const RELIEF: [V2, V2] = [[67.0, S(67.0) + 0.3], [H.relief - 0.2, ZB - 1.0]];
const STAIR = { x0: 59.2, x1: 62.4, foot: -108.4, head: -103.9 };

export function buildEntranceHall(kit: WorldKit): void {
  const g = new GroupKit(kit);
  shell(kit, g);
  front(kit, g);
  stair(kit, g);
  readingRoom(kit, g);
  buildRelief(g, RELIEF[0], RELIEF[1], Y, TOP);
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
    // joints of the granite slabs, the upright ones staggered
    const joint = (jx: number, jy: number, jz: number, sx: number, sy: number, sz: number) => g.box('dark', jx, jy, jz, sx, sy, sz, 0, col('#8b8880'));
    for (let r = 0, y = Y + 1.1; y < TOP - 0.1; r++, y += 0.94) {
      const h = Math.min(0.94, TOP - y), q = r % 2 ? 0.34 : 0.72, w = x1 - x0, d = z1 - z0;
      if (r) joint((x0 + x1) / 2, y, (z0 + z1) / 2, w + 0.008, 0.01, d + 0.008);
      joint(x0 + w * q, y + h / 2, (z0 + z1) / 2, 0.01, h, d + 0.008); joint((x0 + x1) / 2, y + h / 2, z0 + d * (1 - q), w + 0.008, h, 0.01);
    }
    C.addPolygon(rect(x0, z0, x1, z1), TOP - L1, 'concrete', 'wall', L1);
  };
  for (const [y0, y1, m, c, t] of [[Y + 1.1, TOP, 'granite', GRANITE, 0.3], [Y, Y + 1.1, 'stone', BASE, 0.34]] as [number, number, 'granite' | 'stone', THREE.Color, number][]) kit.segBox(m, [65.45, S(65.45)], [67.3, S(67.3)], y0, y1, t, c, 0.27, 0, 0.5);
  pylon(65.45, S(65.6) - 0.35, 67.1, S(65.6) + 0.95); pylon(xR - 0.55, ZB - 1.2, xR + 0.7, ZB + 0.06);
  // (the relief's wall: gjb/relief.ts) the blue-grey wall of the block behind it towards the south
  kit.segBox('white', [xR, ZB - 0.15], [fx(ZB) + 0.1, ZB - 0.15], L1, TOP, 0.3, SLATE, 0, 0, 0.5);
  kit.segBox('stone', [xR + 0.7, ZB + 0.02], [fx(ZB) - 0.1, ZB + 0.02], Y, Y + 0.2, 0.05, BASE, 0, 0, 0.5);
  C.addPolygon([RELIEF[0], [80, S(80)], [fx(ZB), ZB], [xR, ZB], RELIEF[1]], TOP - L1, 'concrete', 'wall', L1);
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
