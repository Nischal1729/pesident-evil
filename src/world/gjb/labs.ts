import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { chairAt, itemAt, paperAt, pieceAt, pieceLean } from '../dressing/furniture';
import { col, type WorldKit } from '../kit';
import { PARKING, type V2 } from '../layout';
import { mainsPowered } from '../materials';
import { tube } from '../mrdParts';
import type { P3 } from '../shapes';
import { at, batten, beam, box, campus, DARK, INK, LINES, p3, pipe, PIPE, post, R, room, Side, signMesh, SOFFIT, STEEL, wall, WHITE, BEAM_H, type Sink } from './labParts';
import { labSheet, labSignMaterial, labUV, type LabSign } from './labSigns';
import { GroupKit, segPoly } from './util';

/**
 * The innovation labs across the south end of the two-wheeler parking (the owner's sketch; layout.ts PARKING). The PES Innovation Lab follows
 * the film of August 2022 (reference/PARKING_PIL_NOTES.md §3): a room of white plaster in bays of 4.2 m under deep beams, rows of black
 * partition desks, orange chairs, the long board beside the door, a wide window on the lawn side and a smaller room in the south with a window
 * to F-Block. The lobby has the lamps and the black rails of the same film (5:52). Nothing is on film of the Robotics lab: its plan is the
 * owner's, its furniture ours. The shell is always drawn; everything else is culled with the distance.
 */
const P = PARKING, L = P.labs, A = P.a, { w: W, len: LEN, w2: W2, low: LOW, road: Y, roof: ROOF, slabT: T } = P, CEIL = ROOF - T, UNDER = Y - T, HEAD = CEIL - BEAM_H;
const FLOOR = Y + 0.012, CULL = 55, N = Math.PI, E = Math.PI / 2, WEST = -Math.PI / 2;
/** the stair: a landing off the lobby, one flight south, the corridor at its foot */
const ST = { u0: L.lobbyU1 + 0.1, v0: L.v0, vLand: L.v0 + 2, v1: L.robV0 };
export const PIL_DOOR: V2 = [L.v0 + 1.0, L.v0 + 2.8], ROB_DOOR: V2 = [L.uMid + 1.5, L.uMid + 3.3];
/** Windows of the labs: the PIL's to the lawn (along v), the one of its meeting room and the two of the Robotics lab to the south (along u). */
export const PIL_WIN = { v0: 114.42, v1: 117.78, y0: Y + 0.8, y1: Y + 2.62, head: Y + 2.0 }, SOUTH_WIN = { pil: [8.45, 11.75] as V2, rob: [[14.2, 17.0], [18.6, 21.4]] as V2[], y0: Y + 0.84, y1: Y + 2.36 };
const B1 = LINES.find((v) => v > 109)!, B2 = LINES.find((v) => v > 113)!, B3 = LINES.find((v) => v > 117)!; // the three beams of the PIL: 109.8, 114.0, 118.2
const inW = 0.2, inE = W2 - 0.22, inS = LEN - 0.22, pE = L.uMid - 0.1; // inner faces
const LAMP_W = col('#ffffff'), BLACK = col('#1b1c1f'), TAUPE = col('#8c8271'), CONC = col('#b3aea6'), DADO = col('#7f9a8a'), LOWWALL = col('#dcd8cd');

export function buildLabs(kit: WorldKit): void {
  const c = kit.collision, shellSigns = new GeoBuffer(), sh = campus(kit, shellSigns);
  /** wall of 0.2 along u or v with door gaps (ranges along it) and their frames */
  const part = (p0: V2, p1: V2, gaps: V2[] = [], y0 = Y, y1 = CEIL, color = WHITE, frame = INK): void => {
    const alongV = p0[0] === p1[0], e = alongV ? p1[1] : p1[0], q = (s: number): V2 => (alongV ? at(p0[0], s) : at(s, p0[1])), lintel = y0 + 2.2; let s = alongV ? p0[1] : p0[0];
    for (const [g0, g1] of [...gaps, [e, e] as V2]) {
      if (g0 > s + 0.01) { kit.segBox('white', q(s), q(g0), y0, y1, 0.2, color, 0, 0, 0.5); c.addPolygon(segPoly(q(s), q(g0), 0.2), y1 - y0, 'concrete', 'wall', y0); }
      if (g1 > g0) { kit.segBox('white', q(g0), q(g1), lintel, y1, 0.2, color, 0, 0, 0.5); c.addPolygon(segPoly(q(g0), q(g1), 0.2), y1 - lintel, 'concrete', 'lintel', lintel);
        for (const t of [g0 + 0.03, g1 - 0.03]) { const p = q(t); kit.box('metal', p[0], y0 + 1.1, p[1], alongV ? 0.23 : 0.06, 2.2, alongV ? 0.06 : 0.23, A, frame); } { const p = q((g0 + g1) / 2); kit.box('metal', p[0], lintel - 0.03, p[1], alongV ? 0.226 : g1 - g0 - 0.12, 0.06, alongV ? g1 - g0 - 0.12 : 0.226, A, frame); } }
      s = g1;
    }
  };
  // ================================================================ shell, ground floor
  part([inW, L.v0], [W, L.v0]); part([L.uMid, L.v0], [L.uMid, inS], [PIL_DOOR], Y, CEIL, WHITE, TAUPE); part([L.uMid, L.robV0], [inE, L.robV0], [ROB_DOOR]); part([L.lobbyU1, L.v0], [inE, L.v0], [], LOW, CEIL);
  // the lobby is open to the parking under a deep beam; its beams run across it and end on one along the stairwell
  beam(sh, [L.uMid + 0.1, L.v0], [L.lobbyU1, L.v0], CEIL, WHITE, 0.3, BEAM_H); c.addPolygon(R(L.uMid, L.v0 - 0.15, L.lobbyU1, L.v0 + 0.15), BEAM_H, 'concrete', 'lintel', HEAD);
  beam(sh, [L.uMid + 0.1, B1], [inE, B1], CEIL); beam(sh, [L.lobbyU1, L.v0 + 0.1], [L.lobbyU1, L.robV0 - 0.1], CEIL, WHITE, 0.3, BEAM_H - 0.06); post(sh, 'white', inE - 0.42, B1 - 0.17, inE + 0.01, B1 + 0.17, LOW, CEIL, WHITE);
  // ---- stair: granite steps with a dark strip at the nosing, one rail in the middle, one on the wall
  const su0 = ST.u0, su1 = inE, sm = (su0 + su1) / 2, steps = 18, go = (ST.v1 - ST.vLand) / steps, rise = Y / steps, grit = col('#3d3a36');
  box(sh, 'granite', su0, ST.v0 + 0.1, su1, ST.vLand, LOW, Y, CONC); c.addPolygon(R(su0, ST.v0 + 0.1, su1, ST.vLand), Y, 'concrete', 'landing', LOW);
  for (let k = 0; k < steps; k++) { const va = ST.vLand + k * go, h = Y - (k + 1) * rise, p = at(sm, va + go / 2 - 0.01); if (h <= 0.001) continue; sh.b('granite', sm, va).softBox(p[0], h / 2, p[1], su1 - su0, h, go + 0.02, A, k % 2 ? CONC : col('#aaa59d'), 0.5, 'x', 0.008); box(sh, 'dark', su0 + 0.05, va + go - 0.055, su1 - 0.05, va + go - 0.015, h - 0.004, h + 0.0035, grit); }
  c.addRamp(R(su0, ST.vLand, su1, ST.v1), at(sm, ST.vLand), at(sm, ST.v1), Y, LOW, 'concrete', 'stair');
  const slope = (v: number): number => Y - ((v - ST.vLand) / (ST.v1 - ST.vLand)) * Y;
  { const u = sm, a = ST.vLand + 0.25, b = ST.v1 - 0.15; for (const h of [0.9, 0.5]) { pipe(sh, [[u, Y + h, ST.vLand - 0.05], [u, slope(a) + h + 0.06, a], [u, slope(b) + h, b]], h > 0.6 ? 0.024 : 0.014, STEEL); } for (let i = 0; i <= 4; i++) { const v = a + ((b - a) * i) / 4; pipe(sh, [[u, slope(v) - 0.1, v], [u, slope(v) + 0.92, v]], 0.018, STEEL); } c.addSegment(at(u, ST.vLand), at(u, ST.v1), 0.05, 1.0, 'metal', 'rail', LOW); }
  for (const [u, d] of [[su1 - 0.07, 1], [su0 + 0.08, -1]]) { const a = d > 0 ? ST.vLand : ST.vLand + 2.4; pipe(sh, [[u, slope(a) + 0.9, a], [u, slope(ST.v1 - 0.2) + 0.9, ST.v1 - 0.2]], 0.021, STEEL); for (let i = 0; i < 4; i++) { const v = a + 0.3 + ((ST.v1 - a - 0.7) * i) / 3; pipe(sh, [[u, slope(v) + 0.88, v], [u + d * 0.07, slope(v) + 0.84, v]], 0.009, STEEL); } }
  // ---- the void's rail: black posts and five bars (5:52)
  { const u = L.lobbyU1, a = ST.vLand + 0.08, b = L.robV0 - 0.14, n = 4; for (let i = 0; i <= n; i++) { const v = a + ((b - a) * i) / n; post(sh, 'metal', u - 0.022, v - 0.022, u + 0.022, v + 0.022, Y - 0.12, Y + 1.06, INK, null, 0.004); } for (let i = 0; i < 5; i++) pipe(sh, [[u, Y + 0.17 + i * 0.175, a], [u, Y + 0.17 + i * 0.175, b]], 0.011, INK); box(sh, 'metal', u - 0.032, a - 0.03, u + 0.032, b + 0.03, Y + 1.05, Y + 1.085, INK); c.addPolygon(R(u - 0.06, a - 0.05, u + 0.06, L.robV0 - 0.1), 1.08, 'metal', 'rail', Y); box(sh, 'concrete', u - 0.1, ST.vLand, u + 0.1, L.robV0 - 0.1, UNDER, Y + 0.02, CONC); c.addPolygon(R(u - 0.1, ST.vLand, u + 0.1, L.robV0), T, 'concrete', 'deck', UNDER); }
  // ================================================================ shell, lower floor: corridor from the stair's foot to the way out below the PIL, a store beside it
  const cw = [L.robV0, L.corrV1];
  part([inW, cw[0]], [L.lobbyU1, cw[0]], [], LOW, UNDER, LOWWALL); part([L.lobbyU1, L.v0], [L.lobbyU1, cw[0]], [], LOW, UNDER, LOWWALL); part([inW, cw[1]], [inE, cw[1]], [[17.2, 19.2]], LOW, UNDER, LOWWALL);
  for (const [v, d] of [[cw[0] + 0.1, 1], [cw[1] - 0.1, -1]]) { box(sh, 'paint', inW, Math.min(v, v + d * 0.012), d > 0 ? L.lobbyU1 : 17.2, Math.max(v, v + d * 0.012), LOW + 0.05, 1.15, DADO); if (d < 0) box(sh, 'paint', 19.2, v - 0.012, inE, v, LOW + 0.05, 1.15, DADO); }
  const glow = (s: Sink) => (a: P3, b: P3, r: number): void => tube(s.b('emissive', (a[0] + b[0]) / 2, (a[2] + b[2]) / 2), p3(...a), p3(...b), r, LAMP_W);
  for (let u = 2.4; u < W2 - 1; u += 3.6) { batten(sh, u, UNDER, (cw[0] + cw[1]) / 2, 1.2, 'u', [0, -1, 0], glow(sh)); batten(sh, u + 0.9, UNDER, (cw[1] + LEN) / 2, 1.2, 'u', [0, -1, 0], glow(sh)); }
  for (const u of [2.2, 11, 18.4]) { const p = at(u, (cw[0] + cw[1]) / 2); kit.lampPoints.push(new THREE.Vector3(p[0], UNDER - 0.3, p[1])); }
  for (const [v, y, r, k] of [[cw[0] + 0.24, UNDER - 0.2, 0.055, PIPE], [cw[0] + 0.42, UNDER - 0.17, 0.02, STEEL]] as [number, number, number, THREE.Color][]) { pipe(sh, [[inW, y, v], [10, y, v], [20.4, y, v]], r, k); for (let u = 1.6; u < 20; u += 3.1) for (const e of [-1, 1]) tube(sh.b('metal', u, v), p3(u, y, v + e * (r + 0.008)), p3(u, UNDER, v + e * (r + 0.008)), 0.005, STEEL, 4); }
  new Side(sh, [inW, L.exit[0]], [inW, L.exit[1]], [1, L.exit[0]]).plate(labUV('exit'), (L.exit[1] - L.exit[0]) / 2, 2.55, 0.52, 0.215, col('#0e5f34'));
  new Side(sh, [L.uMid, cw[1] - 0.1], [inE, cw[1] - 0.1], [18, 115]).plate(labUV('smoke'), 7.3, 1.6, 0.5, 0.26);

  // ================================================================ everything that is culled with the distance
  const g = new GroupKit(kit), signs = new GeoBuffer(), glowing = new GeoBuffer(), soft = new GeoBuffer(), s = room(g, signs), lamp = (a: P3, b: P3, r: number): void => { tube(g.lights, a, b, r, LAMP_W); const u = (a[0] + b[0]) / 2, v = (a[2] + b[2]) / 2, m = at(W / 2, (L.v0 + LEN) / 2), d = Math.hypot(m[0] - u, m[1] - v); throwLight(soft, [u + ((m[0] - u) / d) * 0.35, v + ((m[1] - v) / d) * 0.35], a[1] + 0.1, 1.15); };
  for (const [r, color, k] of [[R(inW, L.v0 + 0.1, pE, inS), '#d9d5c9', 1.2], [R(L.uMid + 0.1, L.v0 + 0.1, L.lobbyU1 - 0.1, L.robV0 - 0.1), '#cfcabd', 1.2], [R(L.uMid + 0.1, L.robV0 + 0.1, inE, inS), '#a9adb0', 1.6]] as [V2[], string, number][]) g.b('polished').flatPoly(r, FLOOR, col(color), k);
  pil(s, lamp, glowing); lobby(s, soft); robotics(s, glowing);
  for (const v of [109.6, 113.6, 117.2]) for (const u of [3.4, 8.6]) { throwLight(soft, at(u, v), Y + 2.2, 0.35); throwLight(soft, at(u, v), CEIL - 0.06, 0.45); } // (white walls pass the tubes' light on: into the middle of the room, and up to the beams)
  // what is left of them from afar: dark panes in the windows
  const far = new GeoBuffer({ color: true }), pane = col('#3c464b'); for (const [a, b, y0, y1] of [[[0.09, PIL_WIN.v0], [0.09, PIL_WIN.v1], PIL_WIN.y0, PIL_WIN.y1], ...[SOUTH_WIN.pil, ...SOUTH_WIN.rob].map((q) => [[q[0], LEN - 0.1], [q[1], LEN - 0.1], SOUTH_WIN.y0, SOUTH_WIN.y1])] as [V2, V2, number, number][]) far.wallQuad(at(...a), at(...b), y0, y1, pane, 0.5, true);
  const fm = new THREE.Mesh(far.toGeometry(), kit.material('glass')); fm.name = 'labs:far'; fm.matrixAutoUpdate = false; const fg = new THREE.Group(); fg.add(fm);
  const lod = g.build('interior:parking_labs', at(W2 / 2, (L.v0 + LEN) / 2), CULL, fg), near = lod.levels[0].object;
  near.add(signMesh(signs, labSignMaterial(), 'parking:lab_signs')); const gm = signMesh(glowing, mainsPowered(new THREE.MeshBasicMaterial({ map: labSheet(), color: new THREE.Color(1.15, 1.15, 1.15) })), 'parking:lab_screens'); gm.receiveShadow = false; near.add(gm);
  // (what the thin tubes throw into the light grid: never drawn)
  near.add(gridLights(soft, 'labs:gridlights'));
  kit.group.add(signMesh(shellSigns, labSignMaterial(), 'parking:low_signs'));
}

/** The mesh the light grid reads such areas from; it is never drawn. */
export const gridLights = (g: GeoBuffer, name: string): THREE.Mesh => { const m = new THREE.Mesh(g.toGeometry(), new THREE.MeshBasicMaterial()); m.name = name; m.visible = false; m.castShadow = false; return m; };
/** A lamp counts in the light grid (render/LightGrid.ts) by its glowing area; a tube lights a room far better than its 0.1 m² say. This adds `area` under it. */
export const throwLight = (g: GeoBuffer, p: V2, y: number, area: number): void => { const h = Math.sqrt(area) / 2; g.flatPoly([[p[0] - h, p[1] - h], [p[0] + h, p[1] - h], [p[0] + h, p[1] + h], [p[0] - h, p[1] + h]], y - 0.02, LAMP_W, 1, true); };
type Lamp = (a: P3, b: P3, r: number) => void;
/** piece of the kit at (u, v), y over the labs' floor, its front along `yaw` of the building's frame (0 = south) */
const put = (n: string, u: number, v: number, yaw: number, y = 0, color?: number): void => { const p = at(u, v); pieceAt(n, p[0], FLOOR + y, p[1], yaw + A, color); };
const solid = (s: Sink, u0: number, v0: number, u1: number, v1: number, h: number, tag = 'prop', y = Y): void => { s.kit.collision.addPolygon(R(u0, v0, u1, v1), h, 'wood', tag, y); };
/** What a screen of the kit shows, laid into its frame: the screen stands at (u, v) on height y, `w` wide, `foot` under its lower edge. */
function shows(g: GeoBuffer, k: LabSign, u: number, v: number, y: number, yaw: number, w = 0.52, foot = 0.13): void {
  const p = at(u, v), a = yaw + A, c = Math.cos(a), n = Math.sin(a), h = w * 0.61, [u0, v0, u1, v1] = labUV(k), q = (x: number, yy: number, s: number, t: number): number => g.vert(p[0] + x * c + 0.0012 * n, yy, p[1] - x * n + 0.0012 * c, n, 0, c, s, t), x = w / 2 - 0.014, b = FLOOR + y + foot + 0.022, e = FLOOR + y + foot + h - 0.018;
  g.quad(q(-x, b, u0, v0), q(x, b, u1, v0), q(x, e, u1, v1), q(-x, e, u0, v1));
}
/** Batten on a face, facing the room. */
const on = (f: Side, d: number, y: number, len: number, lamp: Lamp): void => f.batten(d, y, len, lamp);

/**
 * Rows of desks: their middle lines; each of two desks of 4 m, sat at from both sides. The aisle along the lawn side and the one by the door stay
 * open: with the ends at DU[0] and DU[1] both have a line of nav cells past every row (the cells are 1 m, 3.9° askew to the room).
 */
const ROWS = [109.72, 112.66, 115.62], DU: V2 = [2.74, 10.7], DESK_L = (DU[1] - DU[0]) / 2, DESKS = [DU[0] + DESK_L / 2, DU[0] + DESK_L * 1.5], DT = 0.752;

function pil(s: Sink, lamp: Lamp, glowing: GeoBuffer): void {
  const g = s.room!, k = s.kit, c = k.collision, skirt = col('#c9c4b8');
  // ---- carcass: the slab's underside, three beams, the short walls they stand on at the lawn side, a ledge along that wall
  g.ceil.flatPoly(R(inW, L.v0 + 0.1, pE, inS), CEIL - 0.008, SOFFIT, 2, true);
  for (const v of [B1, B2, B3]) beam(s, [inW, v], [pE, v], CEIL - 0.008); for (const v of [B1, B2]) post(s, 'plaster', inW - 0.01, v - 0.15, 1.18, v + 0.15, Y, HEAD + 0.03, WHITE); post(s, 'plaster', inW - 0.01, B3 - 0.15, 0.62, B3 + 0.15, Y, HEAD + 0.03, WHITE); post(s, 'plaster', pE - 0.3, B3 - 0.15, pE + 0.01, B3 + 0.15, Y, HEAD + 0.03, WHITE);
  for (const [a, b] of [[L.v0 + 0.1, B1 - 0.17], [B1 + 0.17, B2 - 0.17], [B2 + 0.17, B3 - 0.17]]) box(s, 'plaster', inW, a, inW + 0.16, b, CEIL - 0.2, CEIL - 0.008, WHITE);
  const north = new Side(s, [inW, L.v0 + 0.1], [pE, L.v0 + 0.1], [6, 112]), east = new Side(s, [pE, L.v0 + 0.1], [pE, inS], [6, 112]), west = new Side(s, [inW, L.v0 + 0.1], [inW, inS], [6, 112]), south = new Side(s, [inW, inS], [pE, inS], [6, 112]), e = (v: number): number => v - L.v0 - 0.1, w = e, n = (u: number): number => u - inW;
  north.skirt([], FLOOR, skirt); east.skirt([[e(PIL_DOOR[0]), e(PIL_DOOR[1])]], FLOOR, skirt); west.skirt([], FLOOR, skirt); south.skirt([], FLOOR, skirt);
  // ---- north: the long board, a double batten over it, the door's leaf folded back against the wall beside it
  put('board_black~4.88~1.22', 7.0, L.v0 + 0.118, 0, 1.47); north.sign(labUV('board'), n(7.0), FLOOR + 1.47, 4.88, 1.22, 0.0195);
  on(north, n(6.35), Y + 2.33, 1.25, lamp); on(north, n(7.65), Y + 2.33, 1.25, lamp); on(west, w(108.45), Y + 2.24, 1.2, lamp); on(east, e(112.1), Y + 2.06, 1.2, lamp); on(east, e(116.3), Y + 2.06, 1.2, lamp); on(west, w(111.9), Y + 2.06, 1.2, lamp); on(east, e(108.9), Y + 2.47, 1.2, lamp);
  leaf(s, [pE - 0.03, PIL_DOOR[0] - 0.02], [pE - 0.99, PIL_DOOR[0] - 0.05], TAUPE, 'doorPoster'); east.sockets(e(113.4), Y + 1.72, 2); east.sockets(e(110.15), Y + 1.3, 2); east.plate(labUV('exit'), e(107.72), Y + 1.72, 0.22, 0.092);
  north.sockets(n(9.9), Y + 1.25, 2);
  // what is never thrown away: boxes, towers, screens, the old drone, in front of the board
  put('counter_lab~4.7~0.52~3', 6.9, L.v0 + 0.38, 0); solid(s, 4.55, L.v0 + 0.1, 9.25, L.v0 + 0.66, 0.78);
  for (const [u, kk, t] of [[5.0, 0, 0.06], [5.2, 1, -0.05], [5.41, 0, 0.02], [7.55, 0, -0.1], [7.76, 1, 0.04]] as [number, number, number][]) put(`pc_tower~${kk}`, u, L.v0 + 0.36, t, DT); put('carton~0.42~0.2~0.34~0', 6.05, L.v0 + 0.36, 0.1, DT); put('screen~0.44~2', 6.05, L.v0 + 0.38, 0.1, DT + 0.205); put('carton~0.62~0.24~0.36~1', 6.85, L.v0 + 0.37, -0.06, DT); put('drone', 7.62, 110.12, 0.5, DT); put('carton~0.42~0.3~0.32~0', 8.5, L.v0 + 0.36, 0.05, DT); put('drives~4~2', 9.05, L.v0 + 0.33, 0.3, DT);
  put('cupboard~0.9~0.48~1.95', 0.46, 108.45, E, 0, 0x5f83b8); solid(s, inW, 107.97, 0.74, 108.93, 1.95);
  for (const [u, v, n_, t, y] of [[1.35, 107.5, 'carton~0.5~0.36~0.4~0', 0.1, 0], [1.4, 107.48, 'carton~0.46~0.3~0.36~0', -0.12, 0.365], [1.34, 107.5, 'carton~0.36~0.24~0.3~1', 0.3, 0.67], [2.0, 107.46, 'carton~0.56~0.42~0.42~0', -0.05, 0], [2.03, 107.44, 'screen~0.44~2', 0.25, 0.428], [2.66, 107.5, 'carton~0.44~0.3~0.36~1', 0.2, 0], [3.3, 107.42, 'pc_tower~1', 0.1, 0], [3.52, 107.44, 'pc_tower~0', -0.05, 0], [3.42, 107.42, 'pc_tower~0', 0.06, 0.424]] as [number, number, string, number, number][]) put(n_, u, v, t, y); solid(s, 1.05, L.v0 + 0.1, 2.95, 107.78, 0.8); solid(s, 3.15, L.v0 + 0.1, 3.7, 107.72, 0.85);
  // ---- the desks; who sat there left most of it
  for (const v of ROWS) { DESKS.forEach((u, i) => put(`desk_lab~${DESK_L}~1~${i + 1 + Math.round(v)}`, u, v, 0)); solid(s, DESKS[0] - DESK_L / 2, v - 0.66, DESKS[1] + DESK_L / 2, v + 0.66, 0.8); c.addPolygon(R(DU[0], v - 0.03, DU[1], v + 0.03), 1.04, 'wood', 'prop', Y); /* (whoever stands on it still fits under the ceiling) */ }
  const seat = (row: number, sd: number, i: number): [number, number, number] => [DESKS[i < 3 ? 0 : 1] - DESK_L / 3 + (i % 3) * (DESK_L / 3), ROWS[row] + sd * 0.27, sd > 0 ? 0 : N]; // … facing who sits there
  const mon = (row: number, sd: number, i: number, o: { x?: number; w?: number; t?: number; show?: LabSign; y?: number; k?: number; keys?: boolean } = {}): void => { const [u, v, a] = seat(row, sd, i), x = u + (o.x ?? 0), t = a + (o.t ?? 0), y = DT + (o.y ?? 0), ww = o.w ?? 0.52; put(`screen~${ww}~${o.k ?? 0}`, x, v, t, y); if (o.show) shows(glowing, o.show, x, v, y, t, ww); if (o.keys !== false && !o.y) put('keyboard', x + 0.02, v + sd * 0.24, a + (o.t ?? 0) * 0.5, DT); };
  const pc = (row: number, sd: number, i: number, x: number, kk = 0, t = 0): void => { const [u, v, a] = seat(row, sd, i); put(`pc_tower~${kk}`, u + x, v + sd * 0.0, a + t, DT); };
  // first row: three screens raised on towers at its west end (one still asks for F1), two towers and a red carton at the other
  for (const [x, t, sh] of [[-0.5, 0.35, 'bios'], [0.06, 0, 'code'], [0.62, -0.35, undefined]] as [number, number, LabSign | undefined][]) { pc(0, 1, 0, x, 0, t); mon(0, 1, 0, { x, t, y: 0.424, w: 0.5, show: sh }); } put('keyboard', seat(0, 1, 0)[0], ROWS[0] + 0.52, 0, DT);
  pc(0, 1, 5, 0.1, 1); pc(0, 1, 5, 0.33, 1, 0.05); { const [u, v] = seat(0, 1, 5); put('carton~0.4~0.16~0.3~0', u + 0.22, v, 0.08, DT + 0.424, 0xe0705e); }
  mon(0, 1, 2, { t: 0.1 }); pc(0, 1, 2, 0.45); mon(0, -1, 1, {}); pc(0, -1, 1, -0.44, 1); mon(0, -1, 3, { t: -0.15 }); mon(0, -1, 4, { x: -0.1, k: 2, w: 0.44 }); pc(0, -1, 4, 0.4);
  // second row
  mon(1, 1, 1, { t: 0.05, show: 'map' }); pc(1, 1, 1, 0.46); mon(1, -1, 0, {}); pc(1, -1, 0, -0.43); mon(1, -1, 2, { x: 0.05, t: 0.12 }); mon(1, -1, 4, {}); pc(1, -1, 4, 0.44, 1); mon(1, 1, 3, { x: -0.1, k: 2, w: 0.44, keys: false });
  { const [u] = seat(1, 1, 5); for (let i = 0; i < 6; i++) put('screen~0.5~1', u - 0.14 + i * 0.1, ROWS[1] + 0.33 + (i % 2) * 0.02, E - 0.03, DT); } // dead ones, stood up side by side
  // third row
  mon(2, -1, 0, { t: -0.1 }); pc(2, -1, 0, 0.43); mon(2, -1, 3, {}); pc(2, -1, 3, -0.44); mon(2, 1, 0, { x: 0.1 }); mon(2, 1, 1, { t: 0.08 }); pc(2, 1, 1, 0.47); mon(2, 1, 4, { t: -0.06 }); pc(2, 1, 4, -0.45, 1);
  for (let r = 0; r < 3; r++) for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) { const [u, , a] = seat(r, sd, i), q = at(u + ((i * 7 + r * 3) % 5 - 2) * 0.05, ROWS[r] + sd * 1.0); if ((i * 5 + r * 7 + (sd > 0 ? 3 : 0)) % 6 !== 4) chairAt('chair_lab', q[0], FLOOR, q[1], a + N + A, 0.62); const d = at(u + 0.2, ROWS[r] + sd * 0.5); paperAt(d[0], FLOOR + DT, d[1], a + N + A, 0.3); }
  // ---- lawn side: the window, its curtain at the north end, the black top below it with the old cables
  west.window(w(PIL_WIN.v0), w(PIL_WIN.v1), PIL_WIN.y0, PIL_WIN.y1, 0.2, 4, PIL_WIN.head, 0.13); { const m = (PIL_WIN.v0 + PIL_WIN.v1) / 2; post(s, 'plaster', 0.0, m - 0.13, inW + 0.03, m + 0.13, PIL_WIN.y0, PIL_WIN.y1, WHITE, null); }
  put('curtain~1.9~0.36~1', inW + 0.03, B2 + 0.38, E, PIL_WIN.y1 + 0.02 - FLOOR); put('curtain~1.9~0.28~2', inW + 0.03, B3 - 0.34, E, PIL_WIN.y1 + 0.02 - FLOOR); west.tube(w(B2 + 0.17), PIL_WIN.y1 + 0.03, 0.09, w(B3 - 0.17), PIL_WIN.y1 + 0.03, 0.09, 0.009, STEEL);
  put('counter_lab~3.6~0.42~5', inW + 0.22, 116.08, E); solid(s, inW, B2 + 0.2, inW + 0.43, 117.9, 0.78); for (const [v, kk, t] of [[114.6, 0, 0], [114.83, 0, 0.06], [117.3, 1, -0.05]]) put(`pc_tower~${kk}`, inW + 0.23, v, E + t, DT);
  coil(s, [inW + 0.24, 115.3], FLOOR + DT, 1); coil(s, [inW + 0.2, 115.62], FLOOR + DT, 2); coil(s, [inW + 0.25, 115.45], FLOOR + DT + 0.07, 3); put('carton~0.34~0.2~0.3~1', inW + 0.22, 116.5, E, DT);
  west.sign(labUV('hazard'), w(111.15), Y + 1.72, 0.42, 0.176); west.sign(labUV('rules'), w(112.75), Y + 1.66, 0.34, 0.15); west.sockets(w(111.5), Y + 1.3, 3);
  // ---- fans, and the bracket of a projector somebody took along
  for (const [u, v, t] of [[3.7, 111.9, 0.2], [8.9, 111.9, 0.9], [3.7, 116.1, 1.5], [8.9, 116.1, 0.5]]) put('fan_ceiling', u, v, t, CEIL - 0.008 - FLOOR); put('projector_mount~0.34', 5.2, 110.9, 0.2, CEIL - 0.008 - FLOOR);
  for (const u of [3.7, 8.9]) tube(g.b('metal'), p3(u, CEIL - 0.018, 110.05), p3(u, CEIL - 0.018, 113.8), 0.008, col('#d9d8d2'), 5);
  // ---- south: cabinets and a glazed front under the third beam, the small room behind it
  const pv = B3; put('cabinet_lab~2.5~2.05~0.45', 6.15, pv, N); solid(s, 4.9, pv - 0.23, 7.4, pv + 0.23, 2.05); box(s, 'plaster', 4.9, pv - 0.1, 7.4, pv + 0.1, Y + 2.06, HEAD + 0.02, WHITE);
  const f = (u0: number, u1: number, y0: number, y1: number, o = 0.035): void => box(s, 'metal', u0, pv - o, u1, pv + o, y0, y1, INK); f(7.42, 7.48, Y, HEAD); f(10.38, 10.44, Y, HEAD); f(7.48, 10.38, Y + 2.1, Y + 2.16); for (const [a, b, z] of [[7.5, 8.92, 0.025], [7.62, 9.04, -0.025]]) { for (const q of [a, b - 0.05]) box(s, 'metal', q, pv + z - 0.018, q + 0.05, pv + z + 0.018, Y + 0.03, Y + 2.1, INK); for (const y of [Y + 0.03, Y + 1.0, Y + 2.05]) box(s, 'metal', a, pv + z - 0.018, b, pv + z + 0.018, y, y + 0.05, INK); g.glass.wallQuad(at(a + 0.04, pv + z), at(b - 0.04, pv + z), Y + 0.05, Y + 2.08); }
  g.glass.wallQuad(at(7.48, pv), at(10.38, pv), Y + 2.16, HEAD); c.addPolygon(R(7.42, pv - 0.05, 9.04, pv + 0.05), 2.1, 'metal', 'wall', Y);
  wall(s, [10.44, pv], [pE - 0.28, pv], 0.1, Y, HEAD + 0.02, [], ['plaster', WHITE], ['plaster', WHITE]); const front = new Side(s, [10.44, pv - 0.05], [pE, pv - 0.05], [10, 112]); leafOn(front, 0.28, 1.2, Y, col('#ece9e0')); front.plate(labUV('meeting'), 0.74, Y + 2.2, 0.46, 0.155);
  put('ac_indoor~0.95', 3.4, pv - 0.175, N, HEAD + 0.3 - FLOOR); pipe(s, [[3.95, HEAD + 0.28, pv - 0.19], [pE - 0.1, HEAD + 0.28, pv - 0.19]], 0.018, col('#dcdad2'));
  const q = SOUTH_WIN.pil; south.window(n(q[0]), n(q[1]), SOUTH_WIN.y0, SOUTH_WIN.y1, 0.22, 2, 0, 0.115); put('counter_lab~4.3~0.58~7', 10.1, inS - 0.3, N); solid(s, 7.95, inS - 0.6, pE, inS, 0.78); box(s, 'polished', 7.95, inS - 0.02, pE, inS, FLOOR, Y + 0.72, col('#cdc9bf')); for (const u of [9.3, 10.4]) south.sockets(n(u), Y + 0.42, 2);
  for (const [u, k_, t] of [[8.42, 7, 0.1], [8.62, 6, -0.1], [8.95, 8, 0.2], [9.5, 5, 0], [9.66, 9, 0.15]]) put(`drives~${k_}~${Math.round(u * 10)}`, u, inS - 0.24, N + t, DT); put('screen~0.5', 10.35, inS - 0.3, N + 0.1, DT); put('keyboard', 10.33, inS - 0.47, N + 0.05, DT); put('printer', 11.1, inS - 0.3, N - 0.08, DT); put('pc_tower~0', 11.75, inS - 0.3, N, DT); put('pc_tower~0', 11.95, inS - 0.31, N + 0.06, DT); put('carton~0.5~0.4~0.42~0', 11.85, inS - 0.34, N, 0); put('bin_dome', 7.72, inS - 0.25, N); put('carton~0.44~0.34~0.36~1', 8.5, inS - 0.34, N + 0.2, 0);
  on(south, n(7.0), Y + 2.24, 1.2, lamp); on(east, e(119.9), Y + 2.42, 1.2, lamp); on(south, n(2.2), Y + 2.24, 1.2, lamp); put('board_black~2.3~1.15', pE - 0.018, 119.9, WEST, 1.45); east.sign(labUV('team'), e(119.9), FLOOR + 1.45, 2.3, 1.15, 0.0195);
  { const a = p3(pE - 0.36, FLOOR + 0.012, 120.05), b = p3(pE - 0.12, FLOOR + 0.72, 120.05); itemTilt('panel_back~1.25~0.72', a, b, WEST); } // the back of a big television, leaning under the board
  g.b('wood').beam(p3(4.72, FLOOR, inS - 0.36), p3(4.72, FLOOR + 1.98, inS - 0.04), 0.86, 0.034, col('#6e3b2c')); g.b('wood').beam(p3(4.6, FLOOR, inS - 0.43), p3(4.62, FLOOR + 1.9, inS - 0.1), 0.8, 0.034, col('#9c7b55')); solid(s, 4.2, inS - 0.45, 5.14, inS, 1.9);
  put('table_hall~1.5~0.8', 2.2, 119.55, 0); solid(s, 1.45, 119.15, 2.95, 119.95, 0.76); for (const [u, v, a] of [[1.9, 118.95, 0], [2.6, 120.15, N]]) chairAt('chair_lab', ...at3(u, v), a + A, 0.5); { const d = at(2.0, 119.5); itemAt('bottle_small', d[0], FLOOR + 0.76, d[1], 0); paperAt(d[0] + 0.4, FLOOR + 0.76, d[1], 0.3, 1); }
  put('shelf_steel~1.2~1.95~4~0.42', 1.0, inS - 0.24, N); solid(s, 0.38, inS - 0.46, 1.62, inS, 1.95); for (const [u, i, n_] of [[0.72, 0, 'pc_tower~0'], [0.95, 0, 'pc_tower~1'], [1.2, 0, 'pc_tower~0'], [0.8, 1, 'carton~0.42~0.28~0.34~0'], [1.28, 1, 'printer'], [0.78, 2, 'crate_plastic'], [1.27, 2, 'carton~0.36~0.24~0.3~1'], [0.95, 3, 'files~7~3']] as [number, number, string][]) put(n_, u, inS - 0.24, N, 0.124 + (i * 1.79) / 3);
}
const at3 = (u: number, v: number): [number, number, number] => { const p = at(u, v); return [p[0], FLOOR, p[1]]; };
/** A panel that lies face up in the kit, leaning on a wall: the middle of its lower edge at a, of its upper edge at b; its face looks along `yaw`. */
function itemTilt(name: string, a: P3, b: P3, yaw: number): void { pieceLean(name, a[0], a[1], a[2], yaw + A + N, Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]))); }

/** Loops of cable in a heap. */
function coil(s: Sink, [u, v]: V2, y: number, seed: number): void {
  const g = s.b('metal', u, v), q = (i: number): number => { const t = Math.sin(seed * 37.7 + i * 91.3) * 4375.5; return t - Math.floor(t); }, K = [BLACK, col('#232a33'), col('#3a3c3f'), BLACK];
  for (let j = 0; j < 7; j++) { const cu = u + (q(j) - 0.5) * 0.14, cv = v + (q(j + 20) - 0.5) * 0.16, r = 0.08 + q(j + 40) * 0.07, h = y + 0.006 + j * 0.011, t0 = q(j + 60) * 6; let a: P3 | null = null; for (let i = 0; i <= 9; i++) { const t = t0 + (i / 9) * 5.6, b = p3(cu + Math.cos(t) * r * (1 + 0.2 * Math.sin(t * 2)), h + 0.012 * Math.sin(t * 2 + j), cv + Math.sin(t) * r); if (a) tube(g, a, b, 0.0045, K[j % 4], 4); a = b; } }
}
/** Flush door leaf from its hinge a to its free edge b: a frame of its own colour round a sunk panel, lever handles on both faces. */
function leaf(s: Sink, a: V2, b: V2, c: THREE.Color, poster?: LabSign): void {
  const f = new Side(s, a, b, [(a[0] + b[0]) / 2, a[1] + 3]), h = 2.14, y = FLOOR; f.box('wood', 0, f.len, y, y + h, -0.02, 0.02, c, 0.004); for (const o of [0.0205, -0.0205]) { const k = Math.sign(o); for (const [d0, d1, y0, y1] of [[0.13, f.len - 0.13, 0.2, 0.92], [0.13, f.len - 0.13, 1.06, 2.0]]) { for (const [p, q, u, v] of [[d0, d1, y0, y0 + 0.02], [d0, d1, y1 - 0.02, y1], [d0, d0 + 0.02, y0, y1], [d1 - 0.02, d1, y0, y1]]) f.box('wood', p, q, y + u, y + v, Math.min(o - k * 0.004, o + k * 0.007), Math.max(o - k * 0.004, o + k * 0.007), col('#a3762f').lerp(c, 0.45)); } f.box('metal', f.len - 0.085, f.len - 0.045, y + 0.93, y + 1.1, Math.min(o, o + k * 0.008), Math.max(o, o + k * 0.008), STEEL); f.tube(f.len - 0.065, y + 1.03, o + k * 0.045, f.len - 0.19, y + 1.03, o + k * 0.045, 0.009, STEEL); f.tube(f.len - 0.065, y + 1.03, o, f.len - 0.065, y + 1.03, o + k * 0.045, 0.009, STEEL); }
  if (poster) f.sign(labUV(poster), f.len / 2, y + 1.53, 0.5, 0.707, 0.0215); s.kit.collision.addPolygon([f.at(0, -0.03), f.at(f.len, -0.03), f.at(f.len, 0.03), f.at(0, 0.03)], h, 'wood', 'door', Y);
}
/** Closed door on a face. */
function leafOn(f: Side, d0: number, d1: number, y: number, c: THREE.Color): void {
  for (const [a, b] of [[d0 - 0.06, d0], [d1, d1 + 0.06]]) f.box('metal', a, b, y, y + 2.1, 0, 0.05, INK); f.box('metal', d0 - 0.06, d1 + 0.06, y + 2.05, y + 2.11, 0, 0.05, INK); f.box('wood', d0, d1, y + 0.02, y + 2.05, 0, 0.03, c, 0.003); f.box('metal', d1 - 0.1, d1 - 0.06, y + 0.94, y + 1.12, 0.03, 0.038, STEEL); f.tube(d1 - 0.08, y + 1.04, 0.075, d1 - 0.2, y + 1.04, 0.075, 0.009, STEEL); f.tube(d1 - 0.08, y + 1.04, 0.03, d1 - 0.08, y + 1.04, 0.075, 0.009, STEEL);
}

/** The lobby between the labs: open to the parking, the stair to the lower floor behind a black rail. */
function lobby(s: Sink, soft: GeoBuffer): void {
  const g = s.room!, v1 = L.robV0 - 0.1, u0 = L.uMid + 0.1, skirt = col('#a8a498'); g.ceil.flatPoly(R(u0, L.v0 - 0.1, inE, v1), CEIL - 0.008, SOFFIT, 2, true);
  const south = new Side(s, [u0, v1], [inE, v1], [16, 110]), west = new Side(s, [u0, L.v0 + 0.1], [u0, v1], [16, 110]), d = (u: number): number => u - u0, e = (v: number): number => v - L.v0 - 0.1;
  south.skirt([[d(ROB_DOOR[0]), d(ROB_DOOR[1])], [d(L.lobbyU1), d(inE)]], FLOOR, skirt); west.skirt([[e(PIL_DOOR[0]), e(PIL_DOOR[1])]], FLOOR, skirt);
  west.sign(labUV('pil'), e((PIL_DOOR[0] + PIL_DOOR[1]) / 2), Y + 2.42, 1.28, 0.32, 0.018); west.box('metal', e((PIL_DOOR[0] + PIL_DOOR[1]) / 2) - 0.65, e((PIL_DOOR[0] + PIL_DOOR[1]) / 2) + 0.65, Y + 2.25, Y + 2.59, 0, 0.015, col('#12284b')); south.box('metal', d((ROB_DOOR[0] + ROB_DOOR[1]) / 2) - 0.65, d((ROB_DOOR[0] + ROB_DOOR[1]) / 2) + 0.65, Y + 2.25, Y + 2.59, 0, 0.015, col('#e9e9e4')); south.sign(labUV('robotics'), d((ROB_DOOR[0] + ROB_DOOR[1]) / 2), Y + 2.42, 1.28, 0.32, 0.018);
  // lamps, the conduit that feeds them on its hangers under the beams
  const lit: V2[] = [[14.6, 108.4], [18.4, 108.4], [14.6, 112.0], [18.4, 112.0], [22.7, 108.3], [22.7, 112.1]];
  for (const [u, v] of lit) { put('lamp_bay~0.14', u, v, 0, CEIL - 0.008 - FLOOR); const p = at(u, v); disc(g.lights, p, CEIL - 0.008 - 0.14 - 0.2025, 0.12); throwLight(soft, p, CEIL - 0.37, 0.6); }
  for (const v of [108.4, 112.0]) { pipe(s, [[u0, HEAD - 0.05, v + 0.2], [inE, HEAD - 0.05, v + 0.2]], 0.014, PIPE); for (let u = 13.4; u < inE; u += 2.3) tube(g.b('metal'), p3(u, HEAD - 0.05, v + 0.2), p3(u, CEIL, v + 0.2), 0.0045, STEEL, 4); } for (const [u, v] of lit) pipe(s, [[u, HEAD - 0.05, (v > 110 ? 112.0 : 108.4) + 0.2], [u, CEIL - 0.02, (v > 110 ? 112.0 : 108.4) + 0.2], [u, CEIL - 0.02, v + 0.04]], 0.01, PIPE);
  // the wall by the stair: cork board, a row of steel seats below it, fire call point and sounder
  put('pin_board~1.66~0.95', 18.3, v1 - 0.016, N, 1.58); south.sign(labUV('notice'), d(18.3), FLOOR + 1.58, 1.58, 0.87, 0.03); put('waiting~4', 18.1, v1 - 0.42, N, 0, 0x2c2e32); solid(s, 16.9, v1 - 0.72, 19.3, v1 - 0.1, 0.45);
  south.box('paint', d(16.28), d(16.4), Y + 1.36, Y + 1.48, 0, 0.04, col('#b3221f'), 0.005); south.sign(labUV('fire'), d(16.34), Y + 1.42, 0.1, 0.063, 0.042); { const p = south.at(d(16.34), 0.02), q = south.at(d(16.34), 0.075); tube(g.b('metal'), [p[0], Y + 2.08, p[1]], [q[0], Y + 2.08, q[1]], 0.062, col('#3b3d40'), 14); disc2(g.b('metal'), south, d(16.34), Y + 2.08, 0.075, 0.062, col('#2a2b2d')); } south.tube(d(16.34), Y + 1.48, 0.012, d(16.34), CEIL - 0.02, 0.012, 0.009, PIPE); south.sockets(d(16.0), Y + 1.3, 2);
  put('bin_swing', 20.1, 113.75, N); south.plate(labUV('rules'), d(19.85), Y + 1.5, 0.3, 0.13);
  const st = new Side(s, [L.lobbyU1 + 0.1, L.v0 + 0.1], [inE, L.v0 + 0.1], [22, 110]); st.plate(labUV('exit'), 2.0, Y + 1.95, 0.52, 0.215, col('#0e5f34')); west.sockets(e(110.3), Y + 1.3, 2); west.plate(labUV('helmet'), e(112.4), Y + 1.62, 1.1, 0.24, DARK);
}
/** Disc facing down (a lamp's glass), and one on a wall. */
function disc(g: GeoBuffer, p: V2, y: number, r: number): void { const n = 14, c = g.vert(p[0], y, p[1], 0, -1, 0, 0, 0), id = Array.from({ length: n }, (_, i) => { const t = (i / n) * 6.2832; return g.vert(p[0] + Math.cos(t) * r, y, p[1] + Math.sin(t) * r, 0, -1, 0, 0, 0); }); for (let i = 0; i < n; i++) g.tri(c, id[i], id[(i + 1) % n]); }
function disc2(g: GeoBuffer, f: Side, d: number, y: number, o: number, r: number, k: THREE.Color): void { const n = 14, m = f.at(d, o), c = g.vert(m[0], y, m[1], f.nx, 0, f.nz, 0, 0, k), id = Array.from({ length: n }, (_, i) => { const t = (i / n) * 6.2832, p = f.at(d + Math.cos(t) * r, o); return g.vert(p[0], y + Math.sin(t) * r, p[1], f.nx, 0, f.nz, 0, 0, k); }), flip = f.ux * f.nz - f.uz * f.nx < 0; for (let i = 0; i < n; i++) if (flip) g.tri(c, id[(i + 1) % n], id[i]); else g.tri(c, id[i], id[(i + 1) % n]); }

/** Robotics Innovation Lab (the owner's "Huawei lab"): two rows of white tables with PCs, a bench along the windows, a teal wall with a screen at the far end. */
const ROB_ROWS = [L.robV0 + 2.25, L.robV0 + 4.45];
function robotics(s: Sink, glowing: GeoBuffer): void {
  const g = s.room!, v0 = L.robV0 + 0.1, u0 = L.uMid + 0.1, skirt = col('#6f757a'), TEAL = col('#0f7f8a');
  // panel ceiling on a white grid, flat lights in it
  const y = CEIL - 0.25; g.ceil.flatPoly(R(u0, v0, inE, inS), y, col('#f4f3ef'), 2, true); const T_ = col('#d5d4ce'); for (let u = u0 + 0.6; u < inE; u += 1.2) tube(g.b('metal'), p3(u, y, v0), p3(u, y, inS), 0.011, T_, 4); for (let v = v0 + 0.45; v < inS; v += 1.2) tube(g.b('metal'), p3(u0, y, v), p3(inE, y, v), 0.011, T_, 4);
  for (const v of [v0 + 1.05, v0 + 3.45, v0 + 5.85]) for (const u of [u0 + 2.4, u0 + 6.0, u0 + 9.6]) { const p = at(u, v); g.light(p[0], y - 0.012, p[1], 1.16, 0.02, 0.28, A); }
  const north = new Side(s, [u0, v0], [inE, v0], [18, 118]), west = new Side(s, [u0, v0], [u0, inS], [18, 118]), east = new Side(s, [inE, v0], [inE, inS], [18, 118]), south = new Side(s, [u0, inS], [inE, inS], [18, 118]), d = (u: number): number => u - u0, e = (v: number): number => v - v0;
  north.skirt([[d(ROB_DOOR[0]), d(ROB_DOOR[1])]], FLOOR, skirt); for (const f of [west, east, south]) f.skirt([], FLOOR, skirt);
  for (const q of SOUTH_WIN.rob) south.window(d(q[0]), d(q[1]), SOUTH_WIN.y0, SOUTH_WIN.y1, 0.22, 3, 0, 0.16);
  // the teal wall and its screen; two rows of letters in steel would be a brand's: left away
  east.box('paint', 0, east.len, Y + 0.1, y, 0, 0.012, TEAL); put('screen~2.05~1', inE - 0.06, 118.0, WEST, 0.95); east.sign(labUV('screen'), e(118.0), FLOOR + 0.95 + 0.625, 1.98, 1.16, 0.0615); put('speaker_box', inE - 0.16, 116.55, WEST, 1.6); put('speaker_box', inE - 0.16, 119.45, WEST, 1.6);
  put('ac_indoor~1.05', 13.2 + 5.3, v0 + 0.01, 0, 2.3); put('ac_indoor~1.05', u0 + 0.01, 117.0, E, 2.3); put('board_white~2.2~1.1', u0 + 0.014, 119.6, E, 1.5);
  // tables, PCs on them and under them, mesh chairs
  ROB_ROWS.forEach((v, r) => {
    for (let i = 0; i < 4; i++) { const u = 15.3 + i * 2.3; put('table_hall~2.24~0.76', u, v, 0); for (const x of [-0.56, 0.56]) { const j = i * 2 + (x > 0 ? 1 : 0), lit = (r * 8 + j) % 7 === 3; if ((r * 3 + j) % 9 === 5) continue; put(`screen~0.54~0`, u + x, v - 0.1, 0.06 * (j % 3 - 1), 0.76); if (lit) shows(glowing, r ? 'bios' : 'map', u + x, v - 0.1, 0.76, 0.06 * (j % 3 - 1), 0.54); put('keyboard', u + x, v + 0.17, 0.05 * (j % 2), 0.76); put('pc_tower~0', u + x - 0.38, v - 0.12, 0, 0); } for (const x of [-0.56, 0.56]) { const p = at(u + x, v + 0.72); chairAt('chair_task', p[0], FLOOR, p[1], N + A, 0.7); } box(s, 'paint', u - 1.05, v - 0.36, u + 1.05, v - 0.345, Y + 0.3, Y + 0.7, col('#c9cdcf')); }
    solid(s, 14.18, v - 0.38, 23.32, v + 0.38, 0.78);
  });
  // bench along the windows: an arm on its plate, a printer, crates of parts; racks in the corner by the board
  const wv = inS - 0.4; put('counter_lab~5.2~0.74~9', 20.4, wv + 0.02, N); solid(s, 17.8, wv - 0.36, 23.0, inS, 0.78); put('arm_robot', 20.1, wv, N + 0.4, DT); put('printer3d', 18.5, wv + 0.02, N, DT); for (const [u, n_, t, k] of [[21.3, 'crate_plastic', 0.1, 0xb5382c], [21.8, 'crate_plastic', -0.05, 0x2f5fa0], [22.35, 'carton~0.42~0.24~0.34~1', 0.1, undefined], [19.2, 'drives~3~5', 0.3, undefined], [22.75, 'pc_tower~2', 0, undefined]] as [number, string, number, number | undefined][]) put(n_, u, wv + 0.06, N + t, DT, k);
  put('rack_server~1.95~0.7~2', 24.2, inS - 0.4, N + 0.3 - 0.3); solid(s, 23.85, inS - 0.78, 24.56, inS, 1.95); put('shelf_steel~1.2~1.95~4~0.42', u0 + 0.9, inS - 0.24, N); solid(s, u0 + 0.28, inS - 0.46, u0 + 1.52, inS, 1.95); for (const [u, i, n_, k] of [[0.62, 0, 'carton~0.44~0.34~0.34~0', undefined], [1.18, 0, 'pc_tower~1', undefined], [0.66, 1, 'crate_plastic', 0x2f5fa0], [1.2, 1, 'crate_plastic', 0xb5382c], [0.9, 2, 'carton~0.5~0.26~0.34~1', undefined], [0.7, 3, 'files~5~2', undefined], [1.2, 3, 'drone', undefined]] as [number, number, string, number | undefined][]) put(n_, u0 + u, inS - 0.24, N, 0.124 + (i * 1.79) / 3, k);
  for (const [k, u] of [['poster0', 16.55], ['poster1', 17.25], ['poster2', 19.85], ['poster3', 20.55]] as [LabSign, number][]) north.sign(labUV(k), d(u), Y + 1.62, 0.55, 0.78); north.sockets(d(16.05), Y + 1.3, 3);
}
