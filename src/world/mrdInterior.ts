import * as THREE from 'three';
import { GeoBuffer, InteriorKit } from './buildings';
import { col, type DetailKey, type WorldKit } from './kit';
import { MRD_DRUM, MRD_FRONT, MRD_LV as L, MRD_STAIR as ST, mrdGallery, mrdOctagon, type V2 } from './layout';
import { worldUniforms } from './materials';
import { buildMrdLibrary } from './mrdLibrary';
import { buildMrdLobby } from './mrdLobby';
import { bin, CEIL, chairStack, column, CREAM, F, Face, GLASS, inlay, INK, LEAF, marble, marbleMesh, NAVY, NAVY_D, R, railing, roundSet, seatRow, SKIRT, solid, STEEL, tableSet, TREAD, tube, wallFan, waterCooler, WHITE, xyz, YELLOW, type Mrd } from './mrdParts';
import { mrdSigns, mulberry } from './mrdSigns';
import { pottedPlant, quad3, type P3 } from './shapes';

/**
 * Enterable interior of the Prof. MRD Block (reference/MRD_NOTES.md §5; campus tour 2025 4:10–5:28, 2021 tours 1:09–1:29 and
 * 1:35–2:08, professor's video 0:00–0:47). Plan frame of layout.ts `mrdAt(s, t)`: s along the east glazing, t into the building.
 *  - ground floor (MRD_LV.f0, the forecourt level): lobby, waiting halls and office block (mrdLobby.ts), a passage either
 *    side of it into the atrium hall (red chairs on black tables, yellow walls to the west, tall windows to the north), the
 *    window hall with the door on the Open Air Theatre plaza;
 *  - a stair beside a navy lift core in each passage, in two flights per storey, up to the 2nd floor;
 *  - 1st floor: the gallery round the void and the Central Library over the lobby (mrdLibrary.ts); 2nd floor: the gallery;
 *  - the 3rd-floor gallery (not walkable) under the square skylight, a glazed lift in its own tower on the void's west edge.
 * The shells above (mrd_east…, the mrd_up_* pieces from u3) are regular BUILDINGS; the walls, floors, stairs and furniture here
 * are one distance-culled InteriorKit LOD (shared kit materials, no lights, no shadow casting but by walls and slabs).
 */
const A = L.atrium, [CS, CT] = L.c, { f0: F0, f1: F1, u1: U1, f2: F2, u2: U2, f3: F3, u3: U3 } = L;
const CULL = 95;
/** The hand-built piece of the theatre façade, matched to the shell's white render. */
const OUTER = col('#dadde2').multiplyScalar(1.62);
/** Inner wall faces of the atrium: north, south, west; of the strip where the north stair stands. */
const WN = A.s1 - 0.2, WS = A.s0 + 0.2, WW = A.t1 - 0.2;
/** Auditorium doors in the west wall, one on each floor. */
const AUD: V2 = [-6.6, -4.2];

export function buildMrdInterior(kit: WorldKit): void {
  const k = new InteriorKit(kit, F), C = kit.collision, S = mrdSigns();
  delete k.alias.glass; // dark panes mirror the room (one more draw call)
  k.castKeys = new Set(['plaster']); // walls + slabs cast shadows (keeps sunlight out from under the shells); furniture and fittings do not
  const m: Mrd = { k, signs: new GeoBuffer(), view: new GeoBuffer(), marble: new GeoBuffer({ color: true }) }, yl = F0 + 0.006, mid: V2 = [CS, CT];
  const { doors } = mrdGlazing(kit); mrdGlazingPanes(k, doors);

  // ================================================================ solids: floor podium, what is closed off behind the walls
  C.addPolygon(F.poly([[-13.145, 0], [13.145, 0], [12.512, 15.3], [-20.176, 15.3]]), F0, 'concrete', 'mrd:floor'); C.addPolygon(R(A.s0, A.t0, ST.outN, A.t1), F0, 'concrete', 'mrd:floor');
  C.addPolygon(F.poly([[-18.603, ST.t0], [-ST.outS - 0.15, ST.t0], [-ST.outS - 0.15, 15.3], [-20.176, 15.3], [-20.122, 14.829]]), U3, 'concrete', 'mrd:solid'); C.addPolygon(F.poly([[ST.outN, ST.t0], [12.665, ST.t0], [12.512, 15.3], [ST.outN, 15.3]]), U3, 'concrete', 'mrd:solid');
  C.addPolygon(F.poly([[-3.9, ST.t0], [3.9, ST.t0], [3.1, 17.5], [-3.1, 17.5]]), U3 - U2, 'concrete', 'mrd:solid', U2);
  buildMrdLobby(m);
  buildMrdLibrary(m);

  // ================================================================ slabs of the 1st and 2nd floor: convex pieces round the void and the stairs
  const O = mrdOctagon(L.voidR), G = mrdGallery();
  const both: V2[][] = [];
  for (const e of [-1, 1]) { const w = e < 0 ? -A.s0 : A.s1, q = (p: V2[]): V2[] => p.map(([s, t]) => [e * s, t]); both.push(q([[7, ST.t0], [3.9, ST.t0], [3.1, 17.5], [3.5, ST.b1], [7, ST.b1]]), q([[ST.core, ST.a1], [7, ST.a1], [7, ST.b0], [ST.core, ST.b0]]), q([[w, ST.b1], [3.5, ST.b1], [6.4, 20.8], [w, 20.8]]), q([[w, 20.8], [6.4, 20.8], [6.4, 27], [w, 27]]), q([[w, 27], [6.4, 27], [3.1, 30.3], [3.1, A.t1], [w, A.t1]])); }
  both.push([[-3.1, 30.3], [3.1, 30.3], [3.1, A.t1], [-3.1, A.t1]], [[A.s0, A.t0], [-ST.outS, A.t0], [-ST.outS, ST.b1], [A.s0, ST.b1]]);
  const bayWing: V2[] = [[-20.176, 15.3], [-16, 15.3], [-16, 22], [-20.95, 22]];
  for (const [f, u] of [[F1, U1], [F2, U2]] as V2[]) for (const p of f === F1 ? [...both, bayWing] : both) { C.addPolygon(F.poly(p), f - u, 'concrete', 'mrd:slab', u); marble(m, p, f + 0.005, 0.97); k.fflat('plaster', p, u, CEIL, 2, true); }
  for (const p of [...both, R4(-12.05, ST.t0, -7, ST.b1), R4(7, ST.t0, ST.outN, ST.b1)]) k.fflat('plaster', p, U3 - 0.02, CEIL, 2, true);
  k.fflat('plaster', bayWing, U2 - 0.02, CEIL, 2, true);

  // ================================================================ atrium floor: white marble, a broad black-green band from column to column
  marble(m, [[A.s0, ST.b1], [A.s1, ST.b1], [A.s1, A.t1], [A.s0, A.t1]], yl); marble(m, [[-3.5, 17.35], [3.5, 17.35], [3.5, ST.b1], [-3.5, ST.b1]], yl); marble(m, [[A.s0, A.t0], [-ST.outS, A.t0], [-ST.outS, ST.b1], [A.s0, ST.b1]], yl); marble(m, bayWing, yl);
  for (let i = 1; i < 8; i++) {
    const a = O[i], b = O[(i + 1) % 8], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - CS, mz - CT), nx = (mx - CS) / d, nz = (mz - CT) / d, at = (u: number, o: number): V2 => [a[0] + x * u + nx * o, a[1] + z * u + nz * o];
    inlay(m, at(0.95, 0.35), at(l - 0.95, 0.35), 0.95, yl); for (const u of [0.66, l - 0.66]) for (const o of [0.02, 0.68]) inlay(m, at(u - 0.14, o), at(u + 0.14, o), 0.28, yl);
  }
  for (const [a, b] of [[[WS + 0.35, 22.3], [WS + 0.35, 26.1]], [[-8.3, WW - 0.35], [-6.8, WW - 0.35]], [[-4, WW - 0.35], [7, WW - 0.35]], [[WN - 0.35, 18.4], [WN - 0.35, 27.2]], [[-15.4, 26.0], [-10.3, 28.25]], [[-10.0, 28.5], [-8.5, 32.9]]] as V2[][]) inlay(m, a, b, 0.14, yl);
  const dia = (s: number, t: number, r: number, c: THREE.Color): void => k.fflat('polished', [[s - r, t], [s, t - r], [s + r, t], [s, t + r]], yl + 0.006, c, 2);
  for (const t of [17.2, 20.2]) dia(-14.6, t, 1.12, col('#1c2422')); dia(-15.9, 18.7, 0.34, col('#2b3a36')); dia(-13.3, 18.7, 0.34, col('#2b3a36')); dia(-17.9, 17.4, 1.0, col('#1c2422')); dia(-17.9, 19.6, 1.0, col('#1c2422'));

  // ================================================================ stairs and lift cores, mirrored
  for (const e of [-1, 1] as const) stairCore(m, e);

  // ================================================================ the void: round columns, white edge beams with black rails on top, radial beams
  for (const p of O) column(m, p[0], p[1], F0, L.roofU, 0.42, U1 - 0.36);
  const fans: number[] = [];
  for (const [f, u] of [[F1, U1], [F2, U2], [F3, U3]] as V2[]) for (let i = 1; i < 8; i++) {
    const a = O[i], b = O[(i + 1) % 8], g = new Face(m, a, b, mid), runs: V2[] = i === 4 ? [[0, 1.35], [g.len - 1.35, g.len]] : [[0, g.len]], solidRun = f < F3;
    for (const [q0, q1] of runs) {
      g.soft('plaster', q0, q1, u - 0.34, f + 0.52, -0.2, 0, WHITE, 0.02); if (solidRun) g.block(q0, q1, f, f + 1.1, -0.2, 0, 'parapet'); else C.addPolygon([g.at(q0, -0.2), g.at(q1, -0.2), g.at(q1, 0), g.at(q0, 0)], f + 1 - u, 'concrete', 'parapet', u);
      for (const [h, r] of [[1.06, 0.025], [0.88, 0.014], [0.72, 0.014]]) g.pipe(q0, f + h, -0.1, q1, f + h, -0.1, r, INK); const n = Math.max(1, Math.round((q1 - q0) / 1.3)); for (let j = 0; j <= n; j++) { const v = q0 + 0.12 + ((q1 - q0 - 0.24) * j) / n; g.pipe(v, f + 0.5, -0.1, v, f + 1.06, -0.1, 0.018, INK); }
      g.box('polished', q0, q1, f, f + 0.1, -0.222, -0.2, SKIRT);
    }
    if (f === F1 && i % 2) { const p = g.at(g.len / 2, 0.01); wallFan(m, [p[0], f + 0.12, p[1]], [g.nx, g.nz]); fans.push(i); }
    if (f < F3 && (i === 2 || i === 6)) { const p = g.at(g.len * 0.3, 0.16); k.box('metal', p[0], f - 0.02, p[1], 0.3, 0.2, 0.06, g.rot, INK); k.box('dark', p[0] + g.nx * 0.034, f - 0.02, p[1] + g.nz * 0.034, 0.25, 0.15, 0.01, g.rot, col('#c9cdc8')); g.box('metal', g.len * 0.3 - 0.02, g.len * 0.3 + 0.02, f - 0.06, f + 0.02, 0, 0.14, INK); }
  }
  for (const u of [U1, U2, U3]) for (const [i, s, t] of [[2, WN, 20.8], [3, WN, 27], [4, 3.1, WW], [5, -3.1, WW], [6, WS, 27], [7, WS, 20.8], [0, -ST.core, 15.0], [1, ST.core, 15.0]] as number[][]) {
    const a = O[i], l = Math.hypot(s - a[0], t - a[1]), x = (s - a[0]) / l, z = (t - a[1]) / l, p = (d: number, y: number): P3 => xyz(a[0] + x * d, y, a[1] + z * d), g = k.b('plaster');
    g.beam(p(0.3, u - 0.2), p(l, u - 0.2), 0.32, 0.4, WHITE); g.beam(p(0.34, u - 0.62), p(1.5, u - 0.3), 0.3, 0.3, WHITE); // (a haunch at the column)
  }
  eastFront(m); liftTower(m); ground(m); upperWalls(m, F1, U2); upperWalls(m, F2, U3); thirdFloor(m, G); skylight(kit, m, G); windowHall(m, bayWing);

  // ================================================================ furniture of the hall (4:41–5:07)
  for (const [s, t] of [[-3.7, 21.3], [3.5, 21.2], [3.3, 26.3], [-12.6, 23.9], [5.0, 31.2]] as V2[]) tableSet(m, s, t, F0);
  for (const [s, t] of [[-0.1, 24.0], [-3.9, 26.2]] as V2[]) roundSet(m, s, t, F0);
  waterCooler(m, WS + 0.3, 25.6, F0); bin(m, WS + 0.35, 24.9, F0); bin(m, 9.7, 32.9, F0);

  // ================================================================ meshes of their own: signs, daylight, marble, the stand-in from afar
  for (const t of [20.2, 24, 28]) k.flight(-11.4, U1 - 0.03, t, 1.2, 0.3); for (const t of [22.6, 25.4]) k.flight(8.3, U1 - 0.03, t, 0.3, 1.2); for (const s of [-5.4, 0, 5.2]) k.flight(s, U1 - 0.03, 31.9, 1.2, 0.3); for (const e of [-1, 1]) k.flight(e * 5.3, U1 - 0.03, 19.2, 0.3, 1.2);
  for (const u of [U2, U3]) { for (const t of [23.9, 30]) k.flight(-11.4, u - 0.03, t, 1.2, 0.3); k.flight(-14, u - 0.03, 17.6, 1.2, 0.3); for (const s of [-5.4, 5.2]) k.flight(s, u - 0.03, 31.9, 1.2, 0.3); k.flight(8.3, u - 0.03, 23.9, 0.3, 1.2); for (const e of [-1, 1]) k.flight(e * 5.4, u - 0.03, 14.6, 0.3, 1.2); }
  {
    const mat = new THREE.MeshStandardMaterial({ map: outside(), emissiveMap: outside(), emissive: 0xffffff, color: 0x30343a, roughness: 0.25, metalness: 0, polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 3 }), o = new THREE.Mesh(m.view.toGeometry(), mat);
    o.name = 'mrd:glassView'; o.matrixAutoUpdate = false; o.updateMatrix(); k.extras.push(o); kit.updatables.push(() => { mat.emissiveIntensity = 0.02 + 1.05 * (1 - worldUniforms.uNight.value) ** 2; });
    const q = new THREE.Mesh(m.signs.toGeometry(), new THREE.MeshStandardMaterial({ map: S.tex, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); q.name = 'mrd:signs'; q.receiveShadow = true; q.matrixAutoUpdate = false; q.updateMatrix(); k.extras.push(q);
    marbleMesh(m);
  }
  k.build('interior:mrd', F.at(CS, 14), CULL, farFront(kit));
}
const R4 = (s0: number, t0: number, s1: number, t1: number): V2[] => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]];

// ------------------------------------------------------------------------------------------------ stairs
/**
 * One of the two stairs (tour 4:45–4:47, 5:24–5:28; professor's video 0:08): it rises away from the passage beside an open well,
 * turns on a landing at the outer wall and comes back on the far side of the navy lift core. `e` = −1 south, 1 north.
 */
function stairCore(m: Mrd, e: -1 | 1): void {
  const { k } = m, C = k.kit.collision, x = (s: number): number => e * s, out = e < 0 ? ST.outS : ST.outN, W = ST.end, top = L.roofU;
  const rect = (a: number, t0: number, b: number, t1: number): V2[] => R(Math.min(x(a), x(b)), t0, Math.max(x(a), x(b)), t1);
  // ---- flights: thin dark treads on white steps whose undersides zig-zag too
  const flight = (t0: number, t1: number, s0: number, s1: number, y0: number, y1: number, n: number, foot: boolean): void => {
    const dir = Math.sign(s1 - s0), run = Math.abs(s1 - s0) / (n - 1), rise = (y1 - y0) / n, tm = (t0 + t1) / 2, rails: [number, number, number][][] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = s0 + dir * i * run, b = a + dir * run, y = y0 + (i + 1) * rise, under = foot && i < 2 ? y0 : y - rise - 0.17, p = F.at(x((a + b) / 2 - dir * 0.012), tm);
      k.b('polished').softBox(p[0], y - 0.016, p[1], run + 0.03, 0.032, t1 - t0 + 0.02, F.rot, TREAD, 0.5, 'z', 0.01);
      k.fbox('plaster', x(a), under, t0 + 0.02, x(b), y - 0.03, t1 - 0.02, WHITE, 0.5);
    }
    k.fbox('plaster', x(s1), y1 - rise - 0.17, t0 + 0.02, x(s1 + dir * 0.05), y1 - 0.03, t1 - 0.02, WHITE, 0.5);
    // the walking line runs through the middle of the treads; the upper flights in short pieces (one long ramp is solid to its foot)
    const q = foot ? 1 : 6, a0 = s0 - dir * run * 0.5, a1 = s1 + dir * run * 0.5;
    for (let i = 0; i < q; i++) { const u = a0 + ((a1 - a0) * i) / q, v = a0 + ((a1 - a0) * (i + 1)) / q; C.addRamp(rect(u, t0, v, t1), F.at(x(u), tm), F.at(x(v), tm), y0 + ((y1 - y0) * i) / q, y0 + ((y1 - y0) * (i + 1)) / q, 'concrete', 'mrd:stair', foot ? Infinity : 0.3); }
    const gy = (s: number): number => y0 + ((s - a0) / (a1 - a0)) * (y1 - y0), lo = Math.min(s0, s1), hi = Math.max(s0, s1), side = t0 < 13 ? [[t0 - 0.05, lo + 0.1, hi], [t1 + 0.05, lo + 0.1, ST.core - 0.02]] : [[t1 + 0.05, lo + 0.1, hi], [t0 - 0.05, lo + 0.1, ST.core - 0.02]];
    for (const [t, a, b] of side) rails.push([[x(a), t, gy(a)], [x(b), t, gy(b)]]);
    for (const r of rails) railing(m, r, 1.0, [0.34, 0.66]);
  };
  const levels: [number, number, number, number][] = [[F0, F0 + 2.2, F1, 14], [F1, F1 + 2, F2, 13]];
  for (const [y0, yl, y1, n] of levels) {
    flight(ST.a0, ST.a1, ST.foot, W, y0, yl, n, y0 === F0); flight(ST.b0, ST.b1, W, ST.foot, yl, y1, n, false);
    // landing: marble on a white slab
    C.addPolygon(rect(W, ST.a0 - 0.1, out, ST.b1), 0.25, 'concrete', 'mrd:stair', yl - 0.25); marble(m, [[x(W), ST.a0 - 0.1], [x(out), ST.a0 - 0.1], [x(out), ST.b1], [x(W), ST.b1]], yl + 0.004, 0.9);
    k.fbox('plaster', x(W), yl - 0.3, ST.a0 - 0.1, x(out), yl - 0.002, ST.b1, WHITE, 0.5); railing(m, [[x(W), ST.a0 - 0.05, yl], [x(out), ST.a0 - 0.05, yl]]);
  }
  // ---- the lift core: navy from the floor to the ceiling, steel doors in a black granite surround on the passage side
  solid(m, 'plaster', [[x(ST.core), ST.a1 + 0.02], [x(ST.coreEnd), ST.a1 + 0.02], [x(ST.coreEnd), ST.b0 - 0.02], [x(ST.core), ST.b0 - 0.02]], F0, U3, NAVY, { tag: 'mrd:core', r: 0.02 });
  const S = mrdSigns(), lift = new Face(m, [x(ST.core), ST.a1 + 0.02], [x(ST.core), ST.b0 - 0.02], [0, 15]), c = lift.len / 2;
  for (const y of [F0, F1, F2]) {
    lift.soft('polished', 0.06, lift.len - 0.06, y, y + 2.55, 0, 0.025, INK, 0.008); lift.box('metal', c - 0.45, c + 0.45, y, y + 2.1, 0.025, 0.035, STEEL); lift.box('dark', c - 0.006, c + 0.006, y, y + 2.1, 0.035, 0.038, INK);
    lift.box('metal', c - 0.52, c + 0.52, y + 2.1, y + 2.16, 0.025, 0.045, STEEL); lift.sign(S.lift, c, y + 2.34, 0.42, 0.16, 0.027); lift.box('metal', c + 0.52, c + 0.62, y + 1.0, y + 1.26, 0.025, 0.034, STEEL); lift.box('metal', c + 0.555, c + 0.585, y + 1.14, y + 1.17, 0.034, 0.038, col('#d8412c'));
    lift.skirt([[0.0, lift.len]], y);
  }
  // ---- what closes the shaft: outer wall, the wall over the landings towards the hall, square white pillars at two corners
  const dead = k.kit.collision; dead.addPolygon(rect(out, ST.t0 - 0.6, out + 0.15, ST.b1 + 0.2), U3 - F0, 'concrete', 'mrd:wall', F0);
  new Face(m, [x(out), ST.t0 - 0.6], [x(out), ST.b1], [0, 15]).paint(0, ST.b1 - ST.t0 + 0.6, F0, U3, CREAM, 0);
  { const f = new Face(m, [x(W), ST.b1], [x(out), ST.b1], [x(11), 15]), g = new Face(m, [x(W), ST.b1 + 0.2], [x(out), ST.b1 + 0.2], [x(11), 22]); f.wall(F0, U3, 0.2, CREAM); for (const y of [F0, F1, F2]) g.skirt([], y); const h = new Face(m, [x(W), ST.b0], [x(W), ST.b1], [0, 16.8]); h.wall(F0, F0 + 1.9, 0.1, CREAM); }
  for (const [s, t, y1] of [[ST.foot - 0.02, ST.t0 + 0.2, U3], [W + 0.02, ST.b1 + 0.1, U3]]) solid(m, 'plaster', [[x(s) - 0.19, t - 0.19], [x(s) + 0.19, t - 0.19], [x(s) + 0.19, t + 0.19], [x(s) - 0.19, t + 0.19]], F0, y1, WHITE, { tag: 'column', r: 0.03 });
  // ---- white slab edges and black rails round the opening, floor by floor; the last one has no flight to leave open
  for (const [y, u] of [[F1, U1], [F2, U2]] as V2[]) {
    const edge = (a: V2, b: V2, inn: V2): void => { const f = new Face(m, [x(a[0]), a[1]], [x(b[0]), b[1]], [x(inn[0]), inn[1]]); f.box('plaster', 0, f.len, u - 0.05, y - 0.002, -0.05, 0.002, WHITE); };
    edge([ST.foot, ST.t0], [ST.foot, ST.b1], [9, 15]); edge([ST.foot, ST.a1], [ST.core, ST.a1], [7.5, 12]); edge([ST.foot, ST.b0], [ST.core, ST.b0], [7.5, 17]); edge([ST.foot, ST.b1], [W, ST.b1], [8, 16]); edge([ST.foot, ST.t0], [out, ST.t0], [8, 13]);
    const rl = (a: V2, b: V2): void => railing(m, [[x(a[0]), a[1], y], [x(b[0]), b[1], y]]); rl([ST.foot - 0.05, ST.b0 - 0.05], [ST.core, ST.b0 - 0.05]); rl([ST.foot, ST.b1 + 0.1], [W - 0.15, ST.b1 + 0.1]);
    if (y === F2) { rl([ST.foot - 0.05, ST.t0 + 0.35], [ST.foot - 0.05, ST.a1 + 0.05]); rl([ST.foot - 0.05, ST.a1 + 0.05], [ST.core, ST.a1 + 0.05]); }
  }
  // ---- ground floor: a rail from the corner of the offices to the pillar, one round the hole beside the lift, a dark line in the floor
  railing(m, [[x(8.2), 11.05, F0], [x(ST.foot - 0.02), ST.t0 + 0.05, F0]]); railing(m, [[x(ST.foot), ST.b0 + 0.05, F0], [x(ST.foot), ST.b1 + 0.1, F0], [x(W - 0.15), ST.b1 + 0.1, F0]]);
  C.addPolygon(rect(ST.foot, ST.b0, W, ST.b1), 1.0, 'concrete', 'mrd:rail', F0); k.fflat('plaster', [[x(ST.foot), ST.b0], [x(W), ST.b0], [x(W), ST.b1], [x(ST.foot), ST.b1]], F0 + 0.012, col('#33363a'));
  marble(m, [[x(4.4), 11], [x(out), 11], [x(out), ST.a0 + 0.1], [x(4.1), ST.a0 + 0.1]], F0 + 0.006); marble(m, [[x(4.55), ST.a0 + 0.1], [x(ST.foot + 0.1), ST.a0 + 0.1], [x(ST.foot + 0.1), ST.b1], [x(3.3), ST.b1]], F0 + 0.006); marble(m, [[x(ST.foot + 0.1), ST.a1], [x(ST.core), ST.a1], [x(ST.core), ST.b0], [x(ST.foot + 0.1), ST.b0]], F0 + 0.006);
  inlay(m, [x(ST.foot - 0.22), ST.a0 - 0.1], [x(ST.foot - 0.22), ST.b1 + 0.4], 0.14, F0 + 0.006); inlay(m, [x(ST.foot - 0.29), ST.b1 + 0.47], [x(W), ST.b1 + 0.47], 0.14, F0 + 0.006);
}

// ------------------------------------------------------------------------------------------------ over the offices: glazed walls towards the void and the stairs
function eastFront(m: Mrd): void {
  const { k } = m, mid: V2 = [CS, CT];
  const front = new Face(m, [-3.1, 17.5], [3.1, 17.5], mid);
  for (const [f, u] of [[F1, U1], [F2, U2], [F3, U3]] as V2[]) { front.soft('plaster', 0, front.len, u - 0.34, f + 0.06, -0.2, 0.01, WHITE, 0.02); if (f > F1) front.wall(f, (f === F2 ? U3 : L.roofU), 0.12, CREAM, [], null); front.pipe(0.4, f + 0.98, 0.07, front.len - 0.4, f + 0.98, 0.07, 0.02, INK); for (const q of [0.45, 2.2, 4.0, front.len - 0.45]) front.pipe(q, f + 0.06, 0.07, q, f + 0.98, 0.07, 0.014, INK); }
  grid(front, 0.4, front.len - 0.4, F2 + 0.14, U3 - 0.3, 6, [F2 + 0.95, F2 + 2.35]); front.ribbon(0.45, front.len - 0.45, L.roofU - 0.95, L.roofU - 0.1, 1.3); for (const y of [F3 + 0.1]) front.skirt([], y - 0.1);
  for (const e of [-1, 1]) { // 2nd floor: the sides of the closed rooms, and the wall behind the stair
    const side = new Face(m, [e * 3.9, ST.t0], [e * 3.1, 17.5], [e * 6, 15]), back = new Face(m, [e * 3.9, ST.t0], [e * (e < 0 ? ST.outS : ST.outN), ST.t0], [e * 6, 15]), u = (s: number): number => s - 3.9;
    side.wall(F2, U3, 0.12, CREAM, [], null); side.skirt([[2.2, 3.4]], F2); side.door(2.8, F2, mrdSigns().plates[e < 0 ? 4 : 5]); grid(side, 0.25, 2.05, F2 + 0.95, F2 + 2.35, 3, []); grid(side, 3.6, side.len - 0.3, F2 + 0.95, F2 + 2.35, 3, []); side.ribbon(0.2, side.len - 0.2, U3 - 0.85, U3 - 0.12, 1.4);
    back.wall(F2, U3, 0.15, CREAM); back.skirt([], F2); grid(back, u(4.3), u(6.5), F2 + 0.95, F2 + 2.35, 4, []); back.ribbon(0.3, back.len - 0.2, U3 - 0.85, U3 - 0.12, 1.4); grid(back, u(7.5), u(11.3), F2 + 0.95, F2 + 2.35, 6, []);
  }
  void k;
}
/** Large black window grid over dull glass. */
function grid(f: Face, u0: number, u1: number, y0: number, y1: number, n: number, rows: number[]): void {
  f.box('glass', u0, u1, y0, y1, 0, 0.014, GLASS); for (const y of [y0, y1, ...rows]) f.box('metal', u0 - 0.03, u1 + 0.03, y - 0.03, y + 0.03, 0, 0.055, INK);
  for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; f.box('metal', u - 0.028, u + 0.028, y0, y1, 0, 0.05, INK); }
}

// ------------------------------------------------------------------------------------------------ the glazed lift in the void (4:51–5:01; professor's video 0:03)
function liftTower(m: Mrd): void {
  const { k } = m, C = k.kit.collision, t0 = 28.5, t1 = 30.3, S = 1.75, top = L.roofU, OCHRE = col('#9a5526');
  for (const e of [-1, 1]) solid(m, 'plaster', [[e * 1.2, t0 + 0.1], [e * S, t0 + 0.1], [e * S, t1 + 0.1], [e * 1.2, t1 + 0.1]], F0, top, NAVY, { tag: null, r: 0.03 });
  C.addPolygon(R(-S, t0 - 0.55, S, t1 + 0.1), top - F0, 'metal', 'mrd:core', F0);
  k.fbox('dark', -1.2, F0, t1 - 0.25, 1.2, top, t1 - 0.05, NAVY_D); // back of the shaft
  for (const s of [-0.55, 0.55]) { tube(k.b('metal'), xyz(s, F0, t1 - 0.34), xyz(s, top, t1 - 0.34), 0.035, STEEL); } for (const s of [-0.12, 0.02, 0.14]) tube(k.b('metal'), xyz(s, F1 + 3.5, t0 + 0.55), xyz(s, top, t0 + 0.55), 0.012, INK, 4);
  // the pit's wall: navy, waist high, a pale coping
  solid(m, 'plaster', [[-S, t0 - 0.5], [S, t0 - 0.5], [S, t0 + 0.12], [1.2, t0 + 0.12], [1.2, t0 - 0.35], [-1.2, t0 - 0.35], [-1.2, t0 + 0.12], [-S, t0 + 0.12]], F0, F0 + 1.05, NAVY, { tag: null, r: 0.03 }); { const p = F.at(0, t0 - 0.42); k.b('plaster').softBox(p[0], F0 + 1.08, p[1], 2 * S + 0.1, 0.06, 0.26, F.rot, WHITE, 0.5, 'x', 0.02); }
  // the car: six-sided, glazed, orange-brown bands at its foot, waist and head, a white stepped cone under it; it stands between the floors
  const cy = F1 + 0.95, H = 2.35, cc: V2 = [0, t0 + 0.55], hex = (r: number): V2[] => [[-0.52, 1], [0.52, 1], [1, 0.1], [0.55, -0.9], [-0.55, -0.9], [-1, 0.1]].map(([a, b]) => [cc[0] + a * r, cc[1] + b * r] as V2), bands = (y0: number, y1: number, r: number, c: THREE.Color): void => solid(m, 'metal', hex(r), y0, y1, c, { tag: null, cap: true, foot: true, r: 0.02 });
  bands(cy, cy + 0.34, 1.06, OCHRE); bands(cy + 1.0, cy + 1.09, 1.05, OCHRE); bands(cy + H - 0.3, cy + H, 1.06, OCHRE); bands(cy + H, cy + H + 0.12, 0.8, WHITE); { const q = [1.0, 0.8, 0.6, 0.4, 0.22]; q.forEach((r, i) => solid(m, 'plaster', hex(r), cy - 0.16 * (i + 1), cy - 0.16 * i, WHITE, { tag: null, foot: true, r: 0.02 })); }
  const H6 = hex(1.02); H6.forEach((p, i) => { const q = H6[(i + 1) % 6]; tube(k.b('metal'), xyz(p[0], cy + 0.3, p[1]), xyz(p[0], cy + H - 0.3, p[1]), 0.03, OCHRE); const a = F.at(p[0], p[1]), b = F.at(q[0], q[1]); if (i !== 0) k.glass.wallQuad(a, b, cy + 0.34, cy + H - 0.3); });
  k.fbox('metal', -0.9, cy + 0.3, t1 - 0.5, 0.9, cy + H - 0.3, t1 - 0.46, STEEL); { const p = F.at(cc[0], cc[1]); k.lights.box(p[0], cy + H - 0.31, p[1], 0.5, 0.02, 0.5, F.rot); }
  // doors on the gallery side, bar counters from the pylons to the columns
  const back = new Face(m, [-S, t1 + 0.1], [S, t1 + 0.1], [0, 33]);
  for (const y of [F0, F1, F2, F3]) { back.box('plaster', 0.55, 2 * S - 0.55, y, Math.min(top, y + 4.05), -0.15, 0, NAVY); back.soft('polished', 0.95, 2.55, y, y + 2.5, 0, 0.03, INK, 0.01); back.box('metal', 1.25, 2.25, y, y + 2.1, 0.03, 0.04, STEEL); back.box('dark', 1.744, 1.756, y, y + 2.1, 0.04, 0.043, INK); back.sign(mrdSigns().lift, 1.75, y + 2.31, 0.42, 0.16, 0.033); back.box('metal', 2.33, 2.42, y + 1.0, y + 1.24, 0.03, 0.04, STEEL); }
  for (const e of [-1, 1]) { k.b('polished').softBox(...xyz(e * 2.35, F0 + 1.06, t1 + 0.05), 1.2, 0.045, 0.42, F.rot, INK, 0.5, 'x', 0.012); k.fbox('metal', e * 2.35 - 0.03, F0, t1 + 0.02, e * 2.35 + 0.03, F0 + 1.05, t1 + 0.08, INK); C.addPolygon(R(e * 2.35 - 0.6, t1 - 0.16, e * 2.35 + 0.6, t1 + 0.26), 1.1, 'metal', 'prop', F0); }
}

// ------------------------------------------------------------------------------------------------ walls of the hall on the ground floor (4:40–5:07)
function ground(m: Mrd): void {
  const { k } = m, S = mrdSigns(), mid: V2 = [CS, CT], R0 = U1 - 0.95, R1 = U1 - 0.12, seg = (a: V2, b: V2, c: THREE.Color, h = U1): Face => { const f = new Face(m, a, b, mid); f.wall(F0, h, 0.2, c); return f; };
  // south-west: a room set at an angle, yellow, its windows under the ribbon (4:53–4:58)
  solid(m, 'plaster', [[WS - 0.1, 26.5], [-10.6, 28.55], [-9.0, WW + 0.1], [WS - 0.1, WW + 0.1]], F0, U1, YELLOW, { skip: [2, 3] });
  const a = new Face(m, [WS, 26.54], [-10.6, 28.55], mid), b = new Face(m, [-10.6, 28.55], [-9.0, WW], mid);
  a.skirt([], F0); a.ribbon(0.1, a.len - 0.1, R0, R1, 1.3); a.board(S.collage[0], 1.35, F0 + 1.75, 1.75, 1.12, STEEL); a.board(S.collage[1], 3.55, F0 + 1.75, 1.75, 1.12, STEEL);
  b.skirt([[1.9, 3.06]], F0); b.ribbon(0.1, b.len - 0.15, R0, R1, 1.3); b.door(2.48, F0, S.plates[3]); b.window(0.35, 1.55, F0 + 1.0, F0 + 2.3, { w: 0.6, paper: 5, sill: true }); b.board(S.notes[0], 4.05, F0 + 1.7, 1.25, 0.86);
  // north-west: the same, smaller, with black lockers in front (5:02)
  solid(m, 'plaster', [[WN + 0.1, 28.0], [8.3, WW + 0.1], [WN + 0.1, WW + 0.1]], F0, U1, YELLOW, { skip: [1, 2] });
  const c = new Face(m, [WN, 28.3], [8.35, WW], mid); c.skirt([], F0); c.ribbon(0.1, c.len - 0.1, R0, R1, 1.3); c.board(S.collage[2], 3.9, F0 + 1.75, 1.6, 1.02, STEEL);
  for (let i = 0; i < 4; i++) { const u0 = 0.45 + i * 0.62; c.soft('metal', u0, u0 + 0.6, F0 + 0.06, F0 + 1.9, 0, 0.45, col('#1e2124'), 0.015); for (const y of [0.1, 1.0]) { c.box('metal', u0 + 0.03, u0 + 0.57, F0 + y, F0 + y + 0.86, 0.45, 0.458, col('#2a2e32')); for (let q = 0; q < 4; q++) c.box('dark', u0 + 0.16, u0 + 0.44, F0 + y + 0.66 + q * 0.035, F0 + y + 0.675 + q * 0.035, 0.458, 0.461, LEAF); c.box('metal', u0 + 0.48, u0 + 0.505, F0 + y + 0.36, F0 + y + 0.5, 0.458, 0.476, STEEL); } } c.block(0.45, 2.93, F0, F0 + 1.9, 0, 0.45, 'prop', 'metal');
  // west: yellow, boards of the clubs' posters, the auditorium's black double doors under their plate (5bx 1:28)
  const w = new Face(m, [-9.05, WW], [8.4, WW], mid), u = (s: number): number => s + 9.05; w.wall(F0, U1, 0.2, YELLOW, [[u(AUD[0]), u(AUD[1]), F0, F0 + 2.6]]); w.skirt([[u(AUD[0]) - 0.1, u(AUD[1]) + 0.1]], F0); w.ribbon(0.1, w.len - 0.1, R0, R1, 1.35);
  for (const [s, i] of [[-2.9, 3], [-0.7, 0], [3.1, 1]] as V2[]) w.board(S.collage[i], u(s), F0 + 1.75, 1.75, 1.12, STEEL); w.door(u(1.25), F0, S.plates[2]); w.board(S.notes[1], u(6.9), F0 + 1.72, 1.35, 0.95); w.window(u(4.5), u(5.9), F0 + 1.0, F0 + 2.3, { w: 0.7, paper: 3, sill: true });
  w.board(S.frames[3], u(-8.2), F0 + 1.75, 0.55, 0.73, INK); audDoors(w, u(AUD[0]), u(AUD[1]), F0);
  // north: tall windows with daylight (4:42, 5:04), a navy-boxed way out that is shut
  const n = seg([WN, ST.b1 + 0.2], [WN, 28.35], CREAM), v = (t: number): number => t - ST.b1 - 0.2; n.skirt([[v(26.2), v(27.7)]], F0); n.outlook(v(18.45), v(19.9), F0 + 0.55, F0 + 3.5, [F0 + 1.3, F0 + 2.5], 2, 1); n.outlook(v(20.9), v(25.2), F0 + 0.55, F0 + 3.5, [F0 + 1.3, F0 + 2.5], 4, 2); exitDoor(n, v(26.95), F0);
  // south, beside the window hall
  const s = seg([WS, 22], [WS, 26.6], CREAM); s.skirt([], F0); s.ribbon(0.2, s.len - 0.1, R0, R1, 1.4); s.board(S.notes[1], 1.0, F0 + 1.72, 1.35, 0.95); s.window(2.1, 3.3, F0 + 1.0, F0 + 2.3, { w: 0.6, paper: 6, sill: true });
  // bags along the yellow wall, a scrubbing machine in the corner (4:55, 5:03)
  const r = mulberry(55); for (const q of [0.6, 1.05, 1.6, 2.5, 3.1, 3.55, 4.3]) { const p = a.at(q, 0.24), h = 0.34 + r() * 0.12, tone = [INK, col('#23324a'), INK, col('#5a1e26'), INK, col('#2d3a2c'), INK][Math.round(q) % 7], yaw = a.rot + (r() - 0.5) * 0.5; k.b('dark').softBox(p[0], F0 + h / 2 + 0.006, p[1], 0.34, h, 0.2, yaw, tone, 0.5, 'x', 0.06); k.b('dark').softBox(p[0] + a.nx * 0.12, F0 + h * 0.34, p[1] + a.nz * 0.12, 0.25, h * 0.5, 0.08, yaw, tone, 0.5, 'x', 0.03); }
  { const p = F.at(WS + 0.55, 23.0), mt = k.b('metal'), box = (o: number, y: number, x: number, h: number, z: number, cc: THREE.Color): void => k.b('dark').softBox(p[0] + F.u[0] * o, F0 + y, p[1] + F.u[1] * o, x, h, z, F.rot, cc, 0.5, 'x', 0.04); box(0, 0.3, 0.78, 0.42, 0.5, col('#a8232a')); box(0.08, 0.6, 0.5, 0.22, 0.44, INK); box(0.3, 0.1, 0.3, 0.1, 0.6, INK); for (const o of [-0.2, 0.2]) { const q = F.at(WS + 0.3, 23.0 + o); mt.cylinder(q[0], F0, q[1], 0.1, 0.2, 12, INK); } tube(mt, xyz(WS + 0.2, F0 + 0.5, 22.85), xyz(WS + 0.14, F0 + 1.02, 22.85), 0.018, INK); tube(mt, xyz(WS + 0.2, F0 + 0.5, 23.15), xyz(WS + 0.14, F0 + 1.02, 23.15), 0.018, INK); tube(mt, xyz(WS + 0.14, F0 + 1.02, 22.75), xyz(WS + 0.14, F0 + 1.02, 23.25), 0.022, INK); k.kit.collision.addCircle(p[0], p[1], 0.45, 1, 'metal', 'prop', F0); }
  seatRow(w, u(4.6), 3, F0); pottedPlant(k.kit, ...xyz(7.7, F0, 32.8), 1.2, true); pottedPlant(k.kit, ...xyz(-8.5, F0, 32.7), 1.1, true);
}
/** Steel linings, a black frame, the two leaves folded back into the passage and the plate over the auditorium's doors. */
function audDoors(w: Face, u0: number, u1: number, y: number): void {
  for (const [u, d] of [[u0, 1], [u1, -1]] as V2[]) { w.box('metal', u - 0.06 * d, u + 0.05 * d, y, y + 2.62, -0.2, 0.05, INK); w.soft('wood', Math.min(u, u + 0.055 * d), Math.max(u, u + 0.055 * d), y + 0.01, y + 2.5, -1.35, -0.16, LEAF, 0.006); for (const h of [0.55, 1.75]) w.pipe(u + 0.055 * d, y + h, -0.95, u + 0.11 * d, y + h, -0.95, 0.012, STEEL); w.pipe(u + 0.11 * d, y + 0.45, -0.95, u + 0.11 * d, y + 1.85, -0.95, 0.017, col('#b99a55')); }
  w.box('metal', u0 - 0.06, u1 + 0.06, y + 2.52, y + 2.62, -0.2, 0.05, INK); w.plate(mrdSigns().aud, (u0 + u1) / 2, y + 2.82, 0.95, 0.27);
}
/** Glazed double door that is shut, a navy box over it, a pane above (5:12, 5:02). */
function exitDoor(f: Face, u: number, y: number): void {
  const w = 0.72; for (const e of [-1, 1]) f.soft('metal', u + e * w - 0.04, u + e * w + 0.04, y, y + 2.3, 0, 0.08, INK, 0.008); f.box('metal', u - w, u + w, y + 2.2, y + 2.3, 0, 0.08, INK); f.outlook(u - w, u + w, y + 0.06, y + 2.16, [], 2, 3, false); f.box('metal', u - 0.03, u + 0.03, y, y + 2.2, 0.03, 0.06, INK); for (const e of [-1, 1]) { f.box('metal', u + (e * w) / 2 - w / 2 + 0.03, u + (e * w) / 2 + w / 2 - 0.03, y, y + 0.22, 0.03, 0.05, INK); f.pipe(u + e * 0.1, y + 0.75, 0.09, u + e * 0.1, y + 1.45, 0.09, 0.014, STEEL); }
  f.soft('plaster', u - w - 0.1, u + w + 0.1, y + 2.32, y + 2.92, 0, 0.34, NAVY, 0.02); f.sign(mrdSigns().exit, u, y + 2.62, 0.72, 0.25, 0.346); f.outlook(u - w, u + w, y + 2.97, y + 3.5, [], 2, 3, false);
}

// ------------------------------------------------------------------------------------------------ galleries of the 1st and 2nd floor (2021: 1:10–1:27, 1:46–1:53; 2025: 4:50–5:05 from below)
function upperWalls(m: Mrd, f: number, u: number): void {
  const { k } = m, S = mrdSigns(), mid: V2 = [CS, CT], first = f === F1, R0 = u - 0.85, R1 = u - 0.12;
  const w = new Face(m, [WS, WW], [WN, WW], mid), q = (s: number): number => s - WS, D = first ? [-12.6, -2.2, 4.3] : [-10.2, 1.4, 6.6]; w.wall(f, u, 0.2, CREAM, [[q(AUD[0]), q(AUD[1]), f, f + 2.6]]); w.skirt([...D.map((d) => [q(d) - 0.58, q(d) + 0.58] as V2), [q(AUD[0]) - 0.1, q(AUD[1]) + 0.1] as V2].sort((a, b) => a[0] - b[0]), f);
  audDoors(w, q(AUD[0]), q(AUD[1]), f); D.forEach((d, i) => w.door(q(d), f, S.plates[(first ? [2, 3, 5] : [4, 1, 7])[i]])); w.ribbon(0.2, w.len - 0.2, R0, R1, 1.45);
  for (const [a, b] of first ? [[-11.3, -8.2], [-0.9, 0.9], [5.5, 8.3]] : [[-14.8, -12.4], [-3.4, -0.2], [3.0, 5.2]]) w.window(q(a), q(b), f + 0.95, f + 2.35, { w: 0.72, paper: 3 + Math.round(a), sill: true }); w.board(S.notes[first ? 0 : 1], q(first ? 2.3 : -7.7), f + 1.7, 1.3, 0.92); if (first) w.board(S.collage[2], q(-14.4), f + 1.7, 1.6, 1.02);
  // north: windows to the daylight and two doors
  const n = new Face(m, [WN, ST.b1 + 0.2], [WN, WW], mid), v = (t: number): number => t - ST.b1 - 0.2, N = first ? [22.3, 30.6] : [20.4, 28.9]; n.wall(f, u, 0.2, CREAM); n.skirt(N.map((t) => [v(t) - 0.58, v(t) + 0.58] as V2), f); N.forEach((t, i) => n.door(v(t), f, S.plates[first ? i * 2 + 1 : i + 2])); n.ribbon(0.2, n.len - 0.2, R0, R1, 1.4);
  (first ? [[18.5, 21.4], [23.3, 26.3], [26.8, 29.6]] : [[21.3, 24.3], [24.9, 27.9], [29.8, 32.8]]).forEach(([a, b], i) => n.outlook(v(a), v(b), f + 0.6, u - 0.95, [f + 1.3], 3, i + 2 + (first ? 0 : 3), false));
  // south: behind the window hall a wall with boards; higher up the tall windows over the theatre's garden
  const s = new Face(m, [WS, first ? 22 : 15.5], [WS, WW], mid), z = (t: number): number => t - (first ? 22 : 15.5); s.wall(f, u, 0.2, CREAM); s.skirt(first ? [[z(29.0) - 0.58, z(29.0) + 0.58]] : [], f);
  if (first) { s.ribbon(0.2, s.len - 0.2, R0, R1, 1.45); s.door(z(29.0), f, S.plates[0]); s.window(z(24.6), z(27.9), f + 0.95, f + 2.35, { w: 0.7, paper: 8, sill: true }); s.board(S.notes[1], z(23.3), f + 1.7, 1.3, 0.92); s.board(S.collage[3], z(31.2), f + 1.7, 1.6, 1.02); }
  else [[15.9, 18.9], [19.3, 22.3], [23.4, 26.4], [26.8, 29.8], [30.2, 32.9]].forEach(([a, b], i) => s.outlook(z(a), z(b), f + 0.6, u - 0.2, [f + 1.3, f + 2.45], 3, i));
  // the short wall towards the entrance block, beside the stair
  const e = new Face(m, [first ? -19.9 : WS, 15.5], [-ST.outS, 15.5], [-14, 20]), lw = new Face(m, [-ST.outS - 0.15, 15.3], [-ST.outS - 0.15, ST.b1 + 0.2], [-16, 17]); e.wall(f, u, 0.2, CREAM); e.skirt([], f); lw.paint(0, lw.len, f, u, CREAM, 0); lw.skirt([], f); e.ribbon(0.2, e.len - 0.2, R0, R1, 1.45); e.board(S.notes[first ? 1 : 0], e.len - 1.3, f + 1.7, 1.3, 0.92);
  // furniture put away along the rails: brown benches upside down on each other (1st floor, 4:50), black office chairs (2nd)
  if (first) { for (let t = 21.3; t < 26.8; t += 0.52) { classChair(m, -6.95, t, f, -1); if (t < 22 || t > 22.9) classChair(m, 6.95, t, f, 1); } for (let q = 0; q < 6; q++) { classChair(m, -5.9 + q * 0.38, 28.0 + q * 0.38, f, -1, 0.785); classChair(m, 5.9 - q * 0.38, 28.0 + q * 0.38, f, 1, 0.785); } seatRow(e, 1.7, 4, f); desk(m, -13.6, 16.6, f); waterCooler(m, WN - 0.3, 29.6, f); bin(m, WS + 0.35, 22.6, f); }
  else { for (const [a, b, c] of [[-7.1, 21.6, 1], [-7.15, 22.3, 2], [-7.05, 23.1, 1], [-7.15, 26.0, 3], [7.15, 22.9, 1], [7.1, 23.7, 2], [-14.9, 16.1, 7], [-14.2, 16.1, 5], [-13.5, 16.1, 8]] as [number, number, number][]) chairStack(m, a, b, f, c, a * b); for (const t of [24.4, 25.1, 26.1]) officeChair(m, 7.15, t, f, t * 3); bin(m, WN - 0.35, 32.7, f); }
  void k;
}
/** Classroom chair put away against the rail (4:49): brown board seat and back on a black frame, its back to the void. `e` = the side of the void it stands on, `turn` against the plan's axes. */
function classChair(m: Mrd, s: number, t: number, y: number, e: number, turn = 0): void {
  const k = m.k, W = col('#70442a'), p = F.at(s, t), cs = Math.cos(turn), sn = Math.sin(turn), at = (a: number, b: number): V2 => F.at(s + e * (a * cs) - b * sn * e, t + a * sn * 1 + b * cs), rot = F.rot + turn * e, q = (a: number, b: number, h: number): P3 => { const w = at(a, b); return [w[0], y + h, w[1]]; };
  k.b('wood').softBox(p[0], y + 0.45, p[1], 0.4, 0.03, 0.4, rot, W, 0.7, 'x', 0.01); const bk = at(-0.2, 0); k.b('wood').softBox(bk[0], y + 0.78, bk[1], 0.03, 0.2, 0.4, rot, W, 0.7, 'z', 0.01);
  for (const b of [-0.18, 0.18]) { tube(k.b('metal'), q(-0.19, b, 0), q(-0.2, b, 0.88), 0.012, INK, 4); tube(k.b('metal'), q(0.18, b, 0), q(0.17, b, 0.44), 0.012, INK, 4); } k.kit.collision.addCircle(p[0], p[1], 0.24, 0.9, 'wood', 'chair', y);
}
/** A teacher's desk somebody carried out to the gallery: wooden top, a steel pedestal with three drawers. */
function desk(m: Mrd, s: number, t: number, y: number): void {
  const k = m.k, p = F.at(s, t), G = col('#5d6468'); k.b('wood').softBox(p[0], y + 0.745, p[1], 1.4, 0.035, 0.68, F.rot, col('#8a5a34'), 0.6, 'x', 0.012); for (const a of [-0.64, 0.64]) for (const b of [-0.28, 0.28]) k.fbox('metal', s + a - 0.02, y, t + b - 0.02, s + a + 0.02, y + 0.73, t + b + 0.02, INK);
  const f = new Face(m, [s + 0.14, t - 0.25], [s + 0.6, t - 0.25], [s, t - 5]), g = new Face(m, [s + 0.14, t + 0.27], [s + 0.6, t + 0.27], [s, t + 5]); g.box('metal', 0, 0.46, y + 0.12, y + 0.72, -0.52, 0, G); for (const h of [0.14, 0.34, 0.54]) { g.soft('metal', 0.015, 0.445, y + h, y + h + 0.175, 0, 0.014, col('#6d757a'), 0.006); g.pipe(0.16, y + h + 0.1, 0.03, 0.3, y + h + 0.1, 0.03, 0.007, STEEL); } void f;
  k.kit.collision.addPolygon(R(s - 0.7, t - 0.34, s + 0.7, t + 0.34), 0.77, 'wood', 'desk', y);
}
function officeChair(m: Mrd, s: number, t: number, y: number, yaw: number): void {
  const k = m.k, p = F.at(s, t), g = k.b('metal'), D = k.b('dark'), cs = Math.cos(yaw), sn = Math.sin(yaw); D.softBox(p[0], y + 0.47, p[1], 0.48, 0.09, 0.46, -yaw, INK, 0.5, 'x', 0.03); D.softBox(p[0] - sn * 0.24, y + 0.83, p[1] + cs * 0.24, 0.44, 0.52, 0.06, -yaw, INK, 0.5, 'x', 0.025); g.cylinder(p[0], y + 0.1, p[1], 0.025, 0.34, 8, STEEL, false);
  tube(g, [p[0] - sn * 0.1, y + 0.44, p[1] + cs * 0.1], [p[0] - sn * 0.25, y + 0.66, p[1] + cs * 0.25], 0.02, INK); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + yaw; tube(g, [p[0], y + 0.11, p[1]], [p[0] + Math.cos(a) * 0.28, y + 0.07, p[1] + Math.sin(a) * 0.28], 0.018, INK, 5); D.cylinder(p[0] + Math.cos(a) * 0.28, y, p[1] + Math.sin(a) * 0.28, 0.03, 0.06, 7, INK); }
  k.kit.collision.addCircle(p[0], p[1], 0.3, 0.95, 'metal', 'chair', y);
}

// ------------------------------------------------------------------------------------------------ 3rd-floor gallery (seen from below only) and the roof with its skylight
function thirdFloor(m: Mrd, G: V2[]): void {
  const { k } = m, C = k.kit.collision, O = mrdOctagon(L.voidR), mid: V2 = [CS, CT];
  for (let i = 1; i < 8; i++) {
    const j = (i + 1) % 8, p = [O[i], O[j], G[j], G[i]]; C.addPolygon(F.poly(p), F3 - U3, 'concrete', 'mrd:slab', U3); k.fflat('plaster', p, U3, CEIL, 2, true); k.fflat('polished', p, F3, col('#b9b6ae'));
    const f = new Face(m, G[i], G[j], mid); f.box('plaster', 0, f.len, F3, L.roofU, -0.02, 0.03, CREAM); f.ribbon(0.25, f.len - 0.25, L.roofU - 0.95, L.roofU - 0.1, 1.4); if (f.len > 3) { f.window(f.len * 0.2, f.len * 0.55, F3 + 0.95, F3 + 2.0, { w: 0.7, d: 0.09 }); f.door(f.len * 0.75, F3, undefined, { mat: false }); } f.box('metal', 0, 0.03, F3, L.roofU, 0, 0.04, CREAM);
  }
}
function skylight(kit: WorldKit, m: Mrd, G: V2[]): void {
  const { k } = m, H = MRD_DRUM.half, q: V2[] = [[-H, CT - H], [H, CT - H], [H, CT + H], [-H, CT + H]], y0 = L.roofU, y1 = MRD_DRUM.base + MRD_DRUM.height, apex = y1 + 1.55, c = F.at(CS, CT), PINK = col('#e3cbbd').multiplyScalar(1.1), P = q.map((p) => F.at(p[0], p[1]));
  for (const p of [[G[0], G[1], q[1], q[0]], [G[1], G[2], G[3], q[2], q[1]], [G[3], G[4], G[5], G[6], q[3], q[2]], [G[6], G[7], G[0], q[0], q[3]]]) { k.kit.collision.addPolygon(F.poly(p), L.roof - y0, 'concrete', 'mrd:roof', y0); k.fflat('plaster', p, y0, CEIL, 2, true); kit.buf('concrete', c[0], c[1]).flatPoly(F.poly(p), L.roof, col('#b9b3a8'), 3); }
  const out = kit.buf('paint', c[0], c[1]), white = col('#eeeeea'), add = (a: P3, b: P3, r: number): void => out.beam(a, b, r, r, white);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, f = new Face(m, q[i], q[j], [CS, CT]), slots: [number, number, number, number][] = Array.from({ length: 5 }, (_, n) => [0.75 + n * 1.36, 1.6 + n * 1.36, L.roof + 0.34, L.roof + 0.62]);
    f.wall(y0, y1, 0.22, PINK, slots, null); for (const [a, b, s0, s1] of slots) f.box('dark', a, b, s0, s1, -0.2, -0.16, col('#3b3f42')); f.soft('plaster', 0, f.len, y0 - 0.06, y0 + 0.12, -0.02, 0.07, WHITE, 0.02);
    out.wallQuad(f.at(0, -0.24), f.at(f.len, -0.24), L.roof, y1, white, 1, true); add([P[i][0], y1, P[i][1]], [P[j][0], y1, P[j][1]], 0.16); add([P[i][0], y1, P[i][1]], [c[0], apex, c[1]], 0.1);
  }
  const pg = new GeoBuffer(), bar = k.b('metal');
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4], n = new THREE.Vector3(c[0] - a[0], apex - y1, c[1] - a[1]).cross(new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1])).normalize(); if (n.y < 0) n.negate();
    const I = [pg.vert(a[0], y1, a[1], n.x, n.y, n.z, 0, 0), pg.vert(b[0], y1, b[1], n.x, n.y, n.z, 1, 0), pg.vert(c[0], apex, c[1], n.x, n.y, n.z, 0.5, 1)]; pg.tri(I[0], I[1], I[2]); pg.tri(I[0], I[2], I[1]);
    const at = (u: number, v: number): P3 => [a[0] + (b[0] - a[0]) * u + (c[0] - (a[0] + (b[0] - a[0]) * u)) * v, y1 + (apex - y1) * v - 0.03, a[1] + (b[1] - a[1]) * u + (c[1] - (a[1] + (b[1] - a[1]) * u)) * v]; // (bars under the panes)
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), up = (d: number, x: number): P3 => at((x - d) / Math.max(1e-3, len - 2 * d), (2 * d) / len); // d in from the eaves, x along them: the bars run square to the sides up to the hips
    tube(bar, at(0, 0), at(0, 1), 0.05, WHITE, 5); for (let q = 1; q < 8; q++) { const x = (len * q) / 8, d = Math.min(x, len - x) * 0.995; tube(bar, up(0, x), up(d, x), 0.018, STEEL, 4); if (q < 4) tube(bar, up(x, x), up(x, len - x), 0.018, STEEL, 4); }
  }
  tube(bar, xyz(-H, y1 - 0.06, CT), xyz(H, y1 - 0.06, CT), 0.05, WHITE); tube(bar, xyz(CS, y1 - 0.06, CT - H), xyz(CS, y1 - 0.06, CT + H), 0.05, WHITE);
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2f4f5, emissive: new THREE.Color(0.55, 0.57, 0.58), roughness: 0.35, metalness: 0, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false }), o = new THREE.Mesh(pg.toGeometry(), mat);
  kit.updatables.push(() => { mat.emissiveIntensity = 0.03 + 0.97 * (1 - worldUniforms.uNight.value) ** 2; }); // it only passes on the daylight
  o.name = 'mrd:skylight'; o.renderOrder = 2; o.matrixAutoUpdate = false; o.updateMatrix(); kit.group.add(o); kit.collision.addPolygon(P, apex - L.roof, 'concrete', 'mrd:lantern', L.roof);
}

// ------------------------------------------------------------------------------------------------ window hall: the way out to the theatre (5:06–5:16)
/** Ends of the theatre façade piece and where its door stands on it. */
const FA: V2 = [-20.176, 15.3], FB: V2 = [-20.95, 22], W0 = 3.725;
function windowHall(m: Mrd, bay: V2[]): void {
  const { k } = m, C = k.kit.collision, S = mrdSigns(); C.addPolygon(F.poly(bay), F0, 'concrete', 'mrd:floor');
  // (the façade part under the shell's upper storeys; ground and 1st floor are one wall with two windows and the door)
  const doorA: [number, number, number, number] = [W0 + 0.42, W0 + 2.62, F0, F0 + 2.6], big: [number, number, number, number][] = [[0.4, 3.35, F0 + 0.65, F0 + 3.55], [0.4, 3.35, F1 + 0.65, F1 + 3.2], [W0 + 0.25, W0 + 2.75, F1 + 0.65, F1 + 3.2]];
  k.wall('plaster', FA[0], FA[1], FB[0], FB[1], 0, F1, 0.3, OUTER, [big[0], doorA], 'mrd:wall', 1); k.wall('plaster', FA[0], FA[1], FB[0], FB[1], F1, U2, 0.3, OUTER, big.slice(1), 'mrd:wall', 1);
  const inn = new Face(m, FA, FB, [-16, 18.6]), g = new Face(m, [FA[0], FA[1]], [FB[0], FB[1]], [-30, 18.6]), I = 0.3; // (inn looks into the hall: its zero is the outer face of the wall)
  for (const [y0, y1, ops] of [[F0, U1, [big[0], doorA]], [F1, U2, big.slice(1)]] as [number, number, [number, number, number, number][]][]) { let d = 0; for (const [u0, u1, a, b] of ops) { inn.paint(d, u0, y0, y1, CREAM, I + 0.004); inn.paint(u0, u1, y0, a, CREAM, I + 0.004); inn.paint(u0, u1, b, y1, CREAM, I + 0.004); d = u1; } inn.paint(d, inn.len, y0, y1, CREAM, I + 0.004); }
  for (const u of [doorA[0], doorA[1]]) inn.soft('metal', u - 0.05, u + 0.05, F0, F0 + 2.64, -0.05, 0.16, INK, 0.01); inn.box('metal', doorA[0], doorA[1], F0 + 2.55, F0 + 2.67, -0.05, 0.16, INK);
  { const u = (doorA[0] + doorA[1]) / 2; inn.soft('plaster', doorA[0] - 0.1, doorA[1] + 0.1, F0 + 2.7, F0 + 3.2, I, I + 0.34, NAVY, 0.02); inn.sign(S.exit, u, F0 + 2.95, 0.8, 0.28, I + 0.346); inn.ribbon(doorA[0], doorA[1], F0 + 3.28, U1 - 0.1, 0.75); }
  // glass leaves folded back along the wall inside
  for (const [u, d] of [[doorA[0], -1], [doorA[1], 1]] as V2[]) { const a = inn.at(u, I + 0.08), b = inn.at(u + d * 0.42, I + 0.95), at = (q: number, y: number): P3 => [a[0] + (b[0] - a[0]) * q, y, a[1] + (b[1] - a[1]) * q]; for (const q of [0, 1]) tube(k.b('metal'), at(q, F0 + 0.03), at(q, F0 + 2.42), 0.028, INK); for (const y of [0.05, 0.9, 2.42]) tube(k.b('metal'), at(0, F0 + y), at(1, F0 + y), 0.028, INK); k.glass.wallQuad(a, b, F0 + 0.06, F0 + 2.4); }
  for (const [u0, u1, y0, y1] of big) { // three lights wide, a low bottom row, glass louvres at the top; shut
    const b = (p: number, q: number, v0: number, v1: number, t = 0.1): void => inn.box('metal', p, q, v0, v1, 0.13 - t / 2, 0.13 + t / 2, INK), rows = [y0 + 0.72, y0 + 0.72 + (y1 - y0 - 0.72) * 0.52], w = (u1 - u0) / 3;
    for (const u of [u0, u1 - 0.08]) b(u, u + 0.08, y0, y1, 0.14); for (const y of [y0, y1 - 0.08]) b(u0, u1, y, y + 0.08, 0.14); for (const q of [1, 2]) b(u0 + w * q - 0.028, u0 + w * q + 0.028, y0, y1); for (const y of rows) b(u0, u1, y - 0.028, y + 0.028);
    for (const q of [0, 2]) for (let y = rows[1] + 0.15; y < y1 - 0.12; y += 0.15) inn.box('glass', u0 + w * q + 0.05, u0 + w * (q + 1) - 0.05, y - 0.05, y + 0.05, 0.11, 0.14, col('#aebbb4'));
    k.glass.wallQuad(inn.at(u0, 0.12), inn.at(u1, 0.12), y0, y1); C.addPolygon([inn.at(u0, 0.08), inn.at(u1, 0.08), inn.at(u1, 0.16), inn.at(u0, 0.16)], y1 - y0, 'metal', 'glazing', y0); inn.soft('polished', u0 - 0.05, u1 + 0.05, y0 - 0.005, y0 + 0.03, 0.16, I + 0.12, SKIRT, 0.01);
  }
  inn.box('polished', 0, doorA[0], F0, F0 + 0.12, I, I + 0.022, SKIRT); inn.box('polished', doorA[1], inn.len, F0, F0 + 0.12, I, I + 0.022, SKIRT); inn.box('polished', 0, inn.len, F1, F1 + 0.12, I, I + 0.022, SKIRT);
  // end walls, both storeys; the beam where the hall begins
  const e0 = new Face(m, [-19.95, 15.5], [-ST.outS, 15.5], [-16, 18]), e1 = new Face(m, [-20.6, 21.8], [A.s0, 21.8], [-18, 18]), l0 = new Face(m, [-ST.outS - 0.15, 15.3], [-ST.outS - 0.15, ST.b1 + 0.2], [-16, 17]);
  e0.wall(F0, U1, 0.2, CREAM); e0.skirt([], F0); e0.board(S.collage[3], 2.2, F0 + 1.75, 1.75, 1.12); e0.board(S.notes[0], 5.0, F0 + 1.72, 1.35, 0.95); e0.ribbon(0.2, e0.len - 0.2, U1 - 0.95, U1 - 0.12, 1.4); seatRow(e0, 5.0, 3, F0);
  for (const [a, b] of [[0, F1], [F1, U2]] as V2[]) e1.wall(a, b, 0.2, CREAM); for (const y of [F0, F1]) e1.skirt([], y); e1.board(S.notes[1], 2.3, F1 + 1.7, 1.3, 0.92); l0.paint(0, l0.len, F0, U1, CREAM, 0); l0.skirt([], F0);
  k.fbox('plaster', A.s0 - 0.15, U1 - 0.42, 15.4, A.s0 + 0.15, U1 + 0.01, 22, WHITE); k.fbox('plaster', A.s0 - 0.15, U2 - 0.42, 15.4, A.s0 + 0.15, U2 + 0.01, 22, WHITE); column(m, A.s0, 21.85, F0, U2, 0.3, U1); column(m, A.s0, 15.6, F0, U2, 0.3, U1);
  // a plywood pin board on wooden legs, a red cloth over its top (5:09), a plant
  { const b = new Face(m, [-19.5, 17.0], [-18.0, 16.55], [-16, 20]), W = col('#a8713c'), D = col('#6d4526'); b.soft('wood', 0, b.len, F0 + 0.75, F0 + 1.95, 0, 0.035, W, 0.008); b.sign(S.notes[0], b.len / 2, F0 + 1.3, 1.2, 0.84, 0.041); for (const u of [0.05, b.len - 0.05]) { b.soft('wood', u - 0.03, u + 0.03, F0, F0 + 2.0, -0.06, 0, D, 0.006); b.box('wood', u - 0.03, u + 0.03, F0, F0 + 0.05, -0.34, 0.3, D); } b.soft('wood', 0.1, b.len - 0.1, F0 + 1.8, F0 + 1.99, -0.02, 0.06, col('#a11f2b'), 0.02); b.block(0, b.len, F0, F0 + 1.9, -0.1, 0.1, 'prop', 'wood'); }
  pottedPlant(k.kit, ...xyz(-19.5, F0, 16.0), 1.1, true); for (const [s, t] of [[-18, 18.6], [-14, 18.2]]) k.flight(s, U1 - 0.03, t, 1.2, 0.5); k.flight(-18, U2 - 0.03, 18.6, 1.2, 0.5); void g;
}

// ------------------------------------------------------------------------------------------------ far stand-in
/** Opaque glass for the lobby's glazing and the theatre façade piece (its wall, door and windows belong to the interior's LOD). */
function farFront(kit: WorldKit): THREE.Group {
  const far = new THREE.Group(), g = new GeoBuffer({ color: true }), pl = new GeoBuffer({ color: true }), glass = col('#2a343d'); g.wallQuad(F.at(MRD_FRONT.portal, -0.12), F.at(-MRD_FRONT.portal, -0.12), F0, U1, glass, 1, true);
  const a = F.at(...FA), b = F.at(...FB), len = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (d: number): V2 => [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len], rect = (buf: GeoBuffer, x0: number, x1: number, y0: number, y1: number, c: THREE.Color): void => buf.wallQuad(at(x0), at(x1), y0, y1, c, 1, true);
  // as the near wall: per storey the openings, plaster round them
  const holes = (y0: number, y1: number, ops: [number, number, number, number, THREE.Color][]): void => { let d = 0; for (const [u0, u1, o0, o1, c] of ops) { rect(pl, d, u0, y0, y1, OUTER); if (o0 > y0) rect(pl, u0, u1, y0, o0, OUTER); rect(pl, u0, u1, o1, y1, OUTER); rect(g, u0, u1, o0, o1, c); d = u1; } rect(pl, d, len, y0, y1, OUTER); };
  holes(0, F1, [[0.4, 3.35, F0 + 0.65, F0 + 3.55, glass], [W0 + 0.42, W0 + 2.62, F0, F0 + 2.6, col('#1c2024')]]); holes(F1, U2, [[0.4, 3.35, F1 + 0.65, F1 + 3.2, glass], [W0 + 0.25, W0 + 2.75, F1 + 0.65, F1 + 3.2, glass]]);
  for (const [buf, key, name] of [[g, 'glass', 'mrd:farFront'], [pl, 'plaster', 'mrd:farWall']] as const) { const o = new THREE.Mesh(buf.toGeometry(), kit.material(key)); o.name = name; o.matrixAutoUpdate = false; o.updateMatrix(); far.add(o); }
  return far;
}
let blur: THREE.CanvasTexture | null = null;
/** What lies behind the tall windows: sky, tree crowns, a pale building between them, all out of focus. */
function outside(): THREE.CanvasTexture {
  if (blur) return blur;
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, r = mulberry(77), sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f2f5f7'); sky.addColorStop(0.5, '#e6ebeb'); sky.addColorStop(1, '#b9c0b0'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (const [x, y, w, h, c] of [[585, 150, 270, 330, '#cfc3ae'], [840, 215, 150, 265, '#b98f7c'], [60, 250, 210, 230, '#c9cccb']] as [number, number, number, number, string][]) { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(70,80,88,0.55)'; for (let i = 0; i < w / 42 - 1; i++) for (let j = 0; j < h / 62 - 1; j++) g.fillRect(x + 14 + i * 42, y + 20 + j * 62, 24, 30); g.fillStyle = 'rgba(60,60,60,0.25)'; for (let j = 1; j < h / 62; j++) g.fillRect(x, y + j * 62 - 4, w, 4); }
  const dab = (x: number, y: number, q: number, c: string): void => { g.fillStyle = c; for (const dx of [-W, 0, W]) { g.beginPath(); g.ellipse(x + dx, y, q, q * 0.55, r() * 3, 0, 7); g.fill(); } };
  for (let i = 0; i < 15; i++) { // crowns: dark inside, leaf by leaf lighter towards the sky
    const cx = (i + r() * 0.8) * (W / 15), cy = H * (0.5 + r() * 0.3), q = 50 + r() * 62, hue = 70 + r() * 36; g.strokeStyle = '#4b4236'; g.lineWidth = 5 + r() * 6; g.beginPath(); g.moveTo(cx, H); g.quadraticCurveTo(cx + 10, cy + 50, cx + (r() - 0.5) * 50, cy); g.stroke();
    for (let n = 0; n < 430; n++) { const a = r() * 6.28, d = Math.sqrt(r()) * q, x = cx + Math.cos(a) * d * 1.15, y = cy + Math.sin(a) * d * 0.8, l = 20 + 26 * (0.5 - (y - cy) / (2 * q)) + r() * 20; dab(x, y, 3 + r() * 7, `hsla(${hue + r() * 14},${28 + r() * 16}%,${l}%,0.75)`); }
  }
  for (let i = 0; i < 1500; i++) dab(r() * W, H - r() * r() * 92, 3 + r() * 8, `hsla(${75 + r() * 45},${26 + r() * 18}%,${16 + r() * 30}%,0.8)`); // shrubs
  g.globalAlpha = 0.3; g.fillStyle = '#eef2f2'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; // dusty panes, bright day
  blur = new THREE.CanvasTexture(cv); blur.colorSpace = THREE.SRGBColorSpace; blur.wrapS = THREE.RepeatWrapping; return blur;
}

/** The east portal (tour March 2026, 3:10): frameless panes between thin dark mullions, with two open doorways. */
export function mrdGlazing(kit: WorldKit): { doors: V2[] } {
  const { f0: F0, u1: U1 } = L;
  const tg = -0.12, PW = MRD_FRONT.portal - 0.3; // glass plane just outside the façade line; half width inside the frame
  const doors: V2[] = [[-1.2, 1.2], [3.7, 6.1]];
  const frame = col('#1e2226');
  const runs: V2[] = [];
  let a = -PW;
  for (const [d0, d1] of doors) { runs.push([a, d0]); a = d1; }
  runs.push([a, PW]);
  const mb = kit.buf('metal', F.origin[0], F.origin[1]);
  for (const [r0, r1] of runs) {
    const n = Math.max(1, Math.round((r1 - r0) / 1.35));
    for (let i = 0; i <= n; i++) { const s = r0 + ((r1 - r0) * i) / n, p = F.at(s, tg); mb.box(p[0], (F0 + U1) / 2, p[1], 0.045, U1 - F0, 0.09, F.rot, frame); }
    for (const y of [F0 + 0.05]) { const p = F.at((r0 + r1) / 2, tg); mb.box(p[0], y, p[1], r1 - r0, 0.1, 0.1, F.rot, frame); }
    kit.collision.addPolygon(R(r0, tg - 0.08, r1, tg + 0.08), U1 - F0, 'metal', 'glazing', F0);
  }
  for (const [d0, d1] of doors) {
    // door frames + transom panes above the open leaves; the leaves swing in against the reveals
    for (const s of [d0, d1]) { const p = F.at(s, tg); mb.box(p[0], (F0 + U1) / 2, p[1], 0.1, U1 - F0, 0.16, F.rot, frame); }
    const p = F.at((d0 + d1) / 2, tg); mb.box(p[0], F0 + 2.55, p[1], d1 - d0, 0.1, 0.16, F.rot, frame);
    // the glass leaves parked open against the reveals: a slim frame here, the pane in mrdGlazingPanes (the leaf was
    // one opaque near-black slab)
    for (const [s, dir] of [[d0, 1], [d1, -1]] as V2[]) {
      const sl = s + dir * 0.05;
      for (const t of [0.03, 1.07]) { const q = F.at(sl, t); mb.box(q[0], F0 + 1.2, q[1], 0.06, 2.3, 0.06, F.rot, frame); }
      for (const y of [F0 + 0.09, F0 + 2.31]) { const q = F.at(sl, 0.55); mb.box(q[0], y, q[1], 0.06, 0.08, 1.1, F.rot, frame); }
    }
  }
  return { doors };
}

/** See-through panes of the east glazing (inside the interior LOD, so they vanish with it; the far front replaces them). */
export function mrdGlazingPanes(k: InteriorKit, doors: V2[]): void {
  const { f0: F0, u1: U1 } = L;
  const tg = -0.12;
  let a = -MRD_FRONT.portal + 0.3;
  const runs: V2[] = [];
  for (const [d0, d1] of doors) { runs.push([a, d0]); a = d1; }
  runs.push([a, MRD_FRONT.portal - 0.3]);
  for (const [r0, r1] of runs) k.fpane(r0, tg, r1, tg, F0, U1);
  for (const [d0, d1] of doors) {
    k.fpane(d0, tg, d1, tg, F0 + 2.6, U1);
    for (const [s, dir] of [[d0, 1], [d1, -1]] as V2[]) k.fpane(s + dir * 0.05, 0.06, s + dir * 0.05, 1.04, F0 + 0.13, F0 + 2.27); // open leaves
  }
}

