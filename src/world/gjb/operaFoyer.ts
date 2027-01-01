import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import { GJB_ARCADE_TOP, GJB_AUDI, GJB_L1, GJB_OPERA as O, GJB_OPERA_LOBBY, operaAt, type V2 } from '../layout';
import type { Opening } from '../openings';
import { curtain, FACE, skin, graniteShaft, oakWindow } from './faceKit';
import type { OperaArt } from './operaArt';
import { chairAt, itemAt, pieceAt } from '../dressing/furniture';
import { pottedPlant } from '../shapes';
import { hash, OC, OperaKit, shade, type Gap } from './operaKit';
import { buildOperaLobbies, seesRing } from './operaLobby';
import { kitAt, sofa } from './operaThings';
import { shell } from './seats';
import { carve, rect } from './util';

/**
 * Round the Opera House. Seen in pictures: the porch at the Quad's south end (tour 11:44–11:52, 14:20–14:32; GJB tour 6:48–7:06: two
 * white columns, slate wall with two ribbon windows over a granite plinth, towards the west a recess under it with one narrow amber
 * door that is shut). The ways in are at the sides: operaLobby.ts. Made up, since no picture shows it: what lies between those lobbies
 * and the hall: the corridor behind the stage, the ones past the stage on either side, the stairs to the balconies, the foyer behind
 * the back rows, the rooms beside the stage.
 */
const W = O.half, WT = W + O.wall, SD = O.side, N = O.entry, BK = O.stage, RW = O.rear, CF = 5.4, CB = 5.2;
/** Outer face of the ring beside the hall: east (1), west (−1). */
const outer = (e: 1 | -1): number => (e > 0 ? SD : O.west);
/** Stairs beside the hall: inner and outer flight, wall between them; landings at their south and north ends. */
const B0 = WT, B1 = 19.55, A0 = 19.85, TN = 9.9, TS = 4.3, TE = 2.1, TL = 14.3, TU = 18.6;
const [G0, LV1, LV2] = O.level, HALF1 = (G0 + LV1) / 2, HALF2 = (LV1 + LV2) / 2, TOP = 16.6;
/** Ramp from the Quad's level to the cross aisle's. */
const R0 = 16.8, R1 = 14.5;
const STAGE_H = 1.0;
/** The lobbies' doors in the house's side walls, along t. East: to the corridor behind the stage, to the foot of the balcony stairs, to the back foyer; west: to the corridor, to the steps beside the stores. */
const LT = (d: V2): V2 => [d[0] - O.edge, d[1] - O.edge], EAST = GJB_OPERA_LOBBY.east.doors.map(LT), WEST = GJB_OPERA_LOBBY.west.doors.map(LT), HEAD = GJB_OPERA_LOBBY.head;
/** East, in front of the hall's side door: a floor on the lobby's level [t0, t1], five steps up from it between S0 and S1. */
const V0 = 10.9, V1 = 14.2, S0 = 19.85, S1 = 18.3;
/** West, where the lobby ends further north: the same beside the stage [floor from, steps from, to, end], the way on to the corridor. */
const VW = [-6.0, -3.2, -1.3, 1.8] as const, VGAP: V2 = [-1.0, 1.4];
/** Steps from the corridor behind the stage up to the stage's height. */
const U0 = -13.3, U1 = -11.4;

const P = { floor: col('#b9b4a8'), band: col('#5c5a56'), wall: col('#d6cbb6'), dado: col('#8a6a4c'), ceil: col('#f1efe9'), cushion: col('#26356f'), frame: col('#3a2a1c') };

export function buildOperaFoyer(kit: WorldKit, art: OperaArt): void {
  ring(kit, art);
  porch(kit);
  buildOperaLobbies(kit, art);
}

function ring(kit: WorldKit, art: OperaArt): void {
  const k = new OperaKit(kit, true), decal = new GeoBuffer(), exits = new GeoBuffer();
  const sgn = [1, -1] as const;
  entry(k, art, decal, exits);
  rear(k, decal, art);
  for (const e of sgn) {
    const SD = outer(e), X = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], box = (key: Parameters<OperaKit['bx']>[0], a: number, b: number, t0: number, t1: number, h0: number, h1: number, c: THREE.Color) => k.bx(key, ...X(a, b), t0, t1, h0, h1, c);
    const solid = (a: number, b: number, t0: number, t1: number, h0: number, h1: number, tag = 'wall') => k.solid(...X(a, b), t0, t1, h0, h1, tag), flat = (key: Parameters<OperaKit['bx']>[0], a: number, b: number, t0: number, t1: number, h: number, c: THREE.Color, down = false) => k.flat(key, ...X(a, b), t0, t1, h, c, down);
    // ---- ground level: floor, ramp up to the cross aisle, the corridor under the inner flight to the stage
    const low = e > 0, RS = low ? S0 : SD; // (low: the floor in front of the lobby's door)
    flat('polished', WT, SD, R0, 22.9, 0.008, P.floor); k.ramp(...X(WT, RS), R0, R1, 0, G0, 0.45, 'stair'); k.steps('polished', ...X(WT, RS), R0, R1, 0, G0, P.floor, P.band);
    for (const [a, b, p, q] of low ? [[WT, S0, TE, V0], [WT, S1, V0, V1], [WT, S0, V1, R1]] : [[WT, SD, TE, R1]]) { solid(a, b, p, q, 0, G0, 'landing'); flat('polished', a, b, p === TE ? p - 0.3 : p, q, G0 + 0.006, P.floor); }
    if (low) foot(k, e, SD);
    solid(WT, SD, R1 - 0.2, 22.9, CF, CF + 0.25); flat('plaster', WT, SD, TL, 22.9, CF, P.ceil, true);
    // outer wall, hall side: wood panelling below a white rail, cream above
    const ways: Gap[] = low ? EAST.slice(1).map(([a, b]) => [a, b, 0, HEAD]) : [];
    k.run('plaster', 't', ...X(SD - 0.03, SD), TE, RW - 0.4, 0, CF, P.wall, ways, false); k.run('wood', 't', ...X(SD - 0.05, SD), TN, RW - 0.4, 0, 1.15, P.dado, ways.map(([a, b]) => [a - 0.08, b + 0.08, 0, 9]), false); k.run('plaster', 't', ...X(SD - 0.06, SD), TN, RW - 0.4, 1.15, 1.2, OC.white, ways.map(([a, b]) => [a - 0.08, b + 0.08, 0, 9]), false);
    for (const [a, b] of ways) { for (const q of [a, b]) box('wood', SD - 0.1, SD, q - (q === a ? 0.1 : 0), q + (q === a ? 0 : 0.1), 0, HEAD + 0.1, OC.amber); box('wood', SD - 0.1, SD, a - 0.1, b + 0.1, HEAD - 0.01, HEAD + 0.1, OC.amber); k.pic(exits, art.exit, e * (SD - 0.06), (a + b) / 2, HEAD + 0.3, 0.56, 0.235, -e, 0); }
    const [d0, d1] = O.door[0], cuts: [number, number, number, number][] = [[d0, d1, G0, G0 + 2.4]];
    k.run('wood', 't', e * WT, e * (WT + 0.03), TE, 22.6, 0, CF, OC.wall, cuts, false); for (let t = 14.6; t < 22.6; t += 1.22) box('wood', WT + 0.03, WT + 0.04, t, t + 0.02, 0, CF, OC.seam);
    // ---- the flights
    k.ramp(...X(A0, SD), low ? V0 : TN, TS, low ? 0 : G0, HALF1, 3, 'stair'); k.ramp(...X(B0, B1), TS, TN, HALF1, LV1, 0.35, 'stair'); k.ramp(...X(A0, SD), TN, TS, LV1, HALF2, 0.35, 'stair'); k.ramp(...X(B0, B1), TS, TN, HALF2, LV2, 0.35, 'stair');
    for (const [a, b, t0, t1, h0, h1] of [[A0, SD - 0.03, low ? V0 : TN, TS, low ? 0 : G0, HALF1], [B0, B1, TS, TN, HALF1, LV1], [A0, SD - 0.03, TN, TS, LV1, HALF2], [B0, B1, TS, TN, HALF2, LV2]]) {
      k.steps('polished', ...X(a, b), t0, t1, h0, h1, P.floor, P.band); k.face('plaster', [[e * a, t0, h0 - 0.36], [e * b, t0, h0 - 0.36], [e * b, t1, h1 - 0.36], [e * a, t1, h1 - 0.36]], [0, 0, -1], P.ceil);
      for (const s of [a + 0.07, b - 0.07]) { k.beam('metal', [e * s, t0, h0 + 0.92], [e * s, t1, h1 + 0.92], 0.05, 0.05, OC.rail); for (const f of [0.02, 0.5, 0.98]) k.beam('metal', [e * s, t0 + (t1 - t0) * f, h0 + (h1 - h0) * f], [e * s, t0 + (t1 - t0) * f, h0 + (h1 - h0) * f + 0.92], 0.035, 0.035, OC.rail); }
    }
    for (const h of [HALF1, HALF2]) { solid(B0, SD, TE, TS, h - 0.35, h, 'landing'); flat('polished', B0, SD, TE, TS + 0.01, h + 0.005, P.floor); flat('plaster', B0, SD, TE, TS, h - 0.36, P.ceil, true); }
    solid(A0, SD, TE, TS, 0, HALF1 - 0.3); // (closed under the outer flight)
    k.run('plaster', 't', e * B1, e * A0, TE, TN, 0, TOP, P.wall, [[TE, TS, HALF1, TOP]]);
    if (!low) box('plaster', A0, SD, TS - 0.02, TS, G0, HALF1 - 0.36, P.wall);
    // ---- the landings in front of the balconies
    solid(WT, SD, TN, TL + 0.3, LV1 - 0.5, LV1, 'landing'); flat('polished', WT, SD, TN, TL, LV1 + 0.005, P.floor); flat('plaster', WT, SD, TN, TL, LV1 - 0.5, P.ceil, true); box('plaster', WT, SD, TL, TL + 0.3, LV1 - 0.75, LV2 - 0.5, P.wall); solid(WT, SD, TL, TL + 0.3, LV1, LV2 - 0.5);
    box('polished', WT, SD, TN - 0.015, TN, LV1 - 0.5, LV1, P.band); box('polished', WT, SD, TN - 0.015, TN, LV2 - 0.5, LV2, P.band);
    solid(WT, SD, TN, TU + 0.3, LV2 - 0.5, LV2, 'landing'); flat('polished', WT, SD, TN, TU, LV2 + 0.005, P.floor); flat('plaster', WT, SD, TN, TL, LV2 - 0.5, P.ceil, true); box('plaster', WT, SD, TU, TU + 0.3, LV2, TOP, P.wall); solid(WT, SD, TU, TU + 0.3, LV2, TOP);
    flat('plaster', WT, SD, TE, TU, TOP, P.ceil, true); solid(WT, SD, TE, TU + 0.3, TOP, O.lid);
    for (const [i, h0, h1, t1] of [[1, LV1, LV2 - 0.5, TL], [2, LV2, TOP, TU]] as const) { const [a, b] = O.door[i]; k.run('wood', 't', e * WT, e * (WT + 0.03), TE, t1, i === 1 ? CF : h0, h1, OC.wall, [[a, b, h0, h0 + 2.4]], false); }
    box('plaster', SD - 0.03, SD, TE, TU, CF, TOP, P.wall);
    k.run('plaster', 's', TE - 0.3, TE, ...X(WT, SD), 0, TOP, P.wall, [[...X(B0 + 0.1, B1 - 0.1), G0, G0 + 2.27]]); box('polished', WT, B1, TE - 0.33, TE - 0.3, G0 - 0.1, STAGE_H + 0.008, P.band);
    for (const s of [B0 + 0.05, B1 - 0.05]) box('wood', s - 0.05, s + 0.05, TE - 0.34, TE + 0.04, G0, G0 + 2.33, OC.amber); box('wood', B0, B1, TE - 0.34, TE + 0.04, G0 + 2.25, G0 + 2.34, OC.amber);
    for (const [h, t] of [[HALF1, 3.2], [HALF2, 3.2]] as const) for (const s of [17.8, 21.5]) k.flight(e * s, O.floor + (h === HALF1 ? HALF2 - 0.38 : TOP - 0.03), t, 0.9, 0.3);
    for (const s of [17.8, 21.5]) { k.flight(e * s, O.floor + LV2 - 0.53, 12.2, 1.2, 0.3); k.flight(e * s, O.floor + TOP - 0.03, 14.5, 1.2, 0.3); k.flight(e * s, O.floor + LV1 - 0.53, 12.2, 1.2, 0.3); k.flight(e * s, O.floor + CF - 0.03, 18.6, 1.2, 0.3); }
    k.flight(e * 17.9, O.floor + HALF1 - 0.38, 3.2, 0.3, 0.9);
    // ---- plates
    const [q0, q1] = O.door[0], mid = (q0 + q1) / 2; k.pic(decal, e > 0 ? art.stallsR : art.stallsL, e * (WT + 0.03), mid, G0 + 2.78, 1.3, 0.37, e, 0); k.pic(decal, art.bal1, e * (WT + 0.03), (O.door[1][0] + O.door[1][1]) / 2, LV1 + 2.78, 1.3, 0.37, e, 0); k.pic(decal, art.bal2, e * (WT + 0.03), (O.door[2][0] + O.door[2][1]) / 2, LV2 + 2.78, 1.3, 0.37, e, 0);
    k.pic(exits, art.exit, e * (B0 + B1) / 2, TE + 0.04, G0 + 2.5, 0.4, 0.17, 0, 1);
    if (low) k.pic(decal, art.notice, e * 20.5, R0, 1.9, 0.5, 0.56, 0, 1); else k.pic(decal, art.notice, e * (SD - 0.03), 15.9, 2.2, 0.5, 0.56, -e, 0);
    // door leaves: amber, folded back against the walls
    for (const t of [q0 - 0.75, q1 + 0.75]) { box('wood', WT + 0.05, WT + 0.11, t - 0.55, t + 0.55, G0 + 0.02, G0 + 2.32, OC.wallDk); box('metal', WT + 0.11, WT + 0.15, t - 0.05, t + 0.05, G0 + 0.9, G0 + 1.4, OC.steel); }
    // posters on the outer wall
    (low ? [17.7, 22.7] : [18.4, 20.6, 22.8]).forEach((t, i) => { box('wood', SD - 0.075, SD - 0.03, t - 0.55, t + 0.55, 1.3, 2.86, P.frame); k.pic(decal, art.posters[(i + (e > 0 ? 0 : 2)) % 4], e * (SD - 0.075), t, 2.08, 1.02, 1.46, -e, 0); });

    side(k, art, decal, exits, e);
  }
  const extra = (g: GeoBuffer, m: THREE.Material, name: string) => { if (!g.vertexCount) return; const q = new THREE.Mesh(g.toGeometry(), m); q.name = name; q.matrixAutoUpdate = false; q.updateMatrix(); q.castShadow = false; k.extras.push(q); }, off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  extra(decal, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.7, ...off }), 'opera:foyer decal'); extra(exits, new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), 'opera:foyer exit signs');
  const group = k.build('opera:foyer', [O.cx, 0], 1e4), near = group.levels[0].object, x0 = operaAt(-SD, 0)[0], x1 = operaAt(SD, 0)[0];
  group.update = (camera: THREE.Camera) => { const [x, y, z] = eye(camera); near.visible = (x > x0 && x < x1 && z > -10 && z < 36.5 && y > O.floor - 0.5 && y < 27) || seesRing(x, y, z, camera); };
}
const eye = (c: THREE.Camera): [number, number, number] => { const m = c.matrixWorld.elements; return [m[12], m[13], m[14]]; };

/** East, at the foot of the balcony stairs: the floor in front of the lobby's door, five steps up to the hall's, a store shut off beside the ramp. */
function foot(k: OperaKit, e: 1 | -1, SD: number): void {
  const X = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], n = 5, w = (S0 - S1) / n, top = LV1 - 0.5;
  k.flat('polished', ...X(S1, SD), V0, V1, 0.008, P.floor); k.flat('polished', ...X(S0 + 0.15, SD - 0.4), V1 - 0.45, V1 - 0.2, 0.014, P.band);
  for (let i = 0; i < n; i++) { const a = S0 - w * i, h = (G0 * (i + 1)) / n; k.bx('polished', ...X(a - w, a), V0, V1, 0, h, P.floor); k.bx('polished', ...X(a - 0.07, a + 0.008), V0, V1, h - 0.05, h + 0.006, P.band); }
  { const [sa, sb] = X(S1, S0), t = (V0 + V1) / 2; k.kit.collision.addRamp(k.f.rect(sa, V0, sb, V1), k.xz(e * S0, t), k.xz(e * S1, t), O.floor, O.floor + G0, 'concrete', 'stair', 0.5); }
  // the wall between the flights runs on beside the steps; a low one on their other side, a rail on it
  k.run('plaster', 't', ...X(B1, A0), TN, V0, 0, top, P.wall); k.run('plaster', 's', V0 - 0.14, V0, ...X(S1, B1), 0, G0 + 0.95, P.wall); k.run('plaster', 's', V1, V1 + 0.14, ...X(S1, S0), 0, G0 + 0.95, P.wall);
  for (const [a, b, t] of [[S1, B1, V0 - 0.07], [S1, S0, V1 + 0.07]]) { k.bx('wood', ...X(a - 0.03, b), t - 0.1, t + 0.1, G0 + 0.95, G0 + 1.0, OC.oakDk); k.beam('metal', [e * (a + 0.05), t, G0 + 1.08], [e * b, t, G0 + 1.08], 0.045, 0.045, OC.rail); for (const s of [a + 0.15, b - 0.15]) k.beam('metal', [e * s, t, G0 + 1.0], [e * s, t, G0 + 1.08], 0.025, 0.025, OC.rail); }
  // the store beside the ramp
  k.solid(...X(S0, SD), V1, R0, 0, CF); k.bx('plaster', ...X(S0, SD), V1, V1 + 0.03, 0, CF, P.wall); k.bx('plaster', ...X(S0, SD), R0 - 0.03, R0, 0, CF, P.wall); k.bx('plaster', ...X(S0, S0 + 0.03), V1, R0, 0, CF, P.wall);
  for (const [t, d] of [[V1, -0.02], [R0, 0.02]]) { k.bx('wood', ...X(S0, SD - 0.05), Math.min(t, t + d), Math.max(t, t + d), 0, 1.15, P.dado); k.bx('plaster', ...X(S0, SD - 0.05), Math.min(t, t + d * 1.6), Math.max(t, t + d * 1.6), 1.15, 1.2, OC.white); }
}

/** The open part of the stair down to the small halls [s0, t0, s1, t1] (gjb/audi.ts draws the stair): railing round it, a sign. */
const WELL = [GJB_AUDI.stair.open - O.cx, GJB_AUDI.stair.z[0] - O.edge, GJB_AUDI.stair.head - O.cx, GJB_AUDI.stair.z[1] - O.edge] as const;
function stairDown(k: OperaKit, art: OperaArt, decal: GeoBuffer): void {
  const [s0, t0, s1, t1] = WELL, c = k.kit.collision, bar = (a: [number, number], b: [number, number]) => { const n = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 1.25); for (const h of [0.55, 1.02]) k.beam('metal', [a[0], a[1], h], [b[0], b[1], h], 0.05, h > 1 ? 0.05 : 0.03, OC.rail); for (let i = 0; i <= n; i++) { const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]; k.beam('metal', [p[0], p[1], 0], [p[0], p[1], 1.02], 0.035, 0.035, OC.rail); } c.addSegment(k.xz(...a), k.xz(...b), 0.08, 1.1, 'metal', 'rail', O.floor); };
  bar([s0 - 0.04, t1 + 0.04], [s1, t1 + 0.04]); bar([s0 - 0.04, t0], [s0 - 0.04, t1 + 0.04]); k.bx('polished', s0 - 0.1, s1, t1, t1 + 0.1, 0, 0.02, OC.black); k.bx('polished', s0 - 0.1, s0, t0, t1 + 0.1, 0, 0.02, OC.black);
  k.pic(decal, art.audiWay, (s0 + s1) / 2, N + 0.4, 2.3, 1.9, 0.41, 0, 1, 0.02); k.bx('dark', s1 - 1.9, s1 - 0.5, t1 + 0.07, t1 + 0.1, 0.56, 0.9, OC.black); k.pic(decal, art.audiWay, s1 - 1.2, t1 + 0.1, 0.73, 1.34, 0.29, 0, 1, 0.01);
}

/** The corridor behind the stage from one lobby to the other, on past the stage on either side; towards the porch one narrow door that stays shut. */
function entry(k: OperaKit, art: OperaArt, decal: GeoBuffer, exits: GeoBuffer): void {
  const t0 = N + 0.4, t1 = BK, [w0, w1] = EAST[0], sd = STAGE_DOOR - O.cx;
  k.bx('plaster', -SD, SD, t0 - 0.06, t0, 0, CF, P.wall); k.solid(-SD, SD, N, t0, 0, O.lid);
  for (const [a, b, q, d] of carve([-SD, t0, SD, t1 + 0.4], [WELL])) k.flat('polished', a, q, b, d, 0.008, P.floor);
  k.flat('plaster', -SD, SD, t0, t1, CF, P.ceil, true); k.solid(-SD, SD, N, t1, CF, CF + 0.25);
  k.flat('polished', -SD, SD, t1 - 0.45, t1 - 0.2, 0.014, P.band); for (const [a, b] of [[-SD, WELL[0] - 0.2], [WELL[2] + 0.2, SD]]) k.flat('polished', a, b, t0 + 0.25, t0 + 0.5, 0.014, P.band);
  stairDown(k, art, decal);
  // dado on the porch's side, both ends of the corridor
  for (const [a, b] of [[-SD, sd - 0.68], [sd + 0.68, WELL[0] - 0.1], [WELL[2] + 0.05, SD]]) { k.bx('wood', a, b, t0, t0 + 0.02, 0, 1.15, P.dado); k.bx('plaster', a, b, t0, t0 + 0.035, 1.15, 1.2, OC.white); k.bx('wood', a, b, t0, t0 + 0.03, 0, 0.1, OC.seam); }
  for (const e of [-1, 1] as const) { // (the lobbies' doors)
    const s = e * SD, at = (d: number): [number, number] => [Math.min(s, s - e * d), Math.max(s, s - e * d)], cut: Gap[] = [[w0 - 0.08, w1 + 0.08, 0, 9]];
    k.run('plaster', 't', ...at(0.03), t0, t1, 0, CF, P.wall, [[w0, w1, 0, HEAD]], false); k.run('wood', 't', ...at(0.05), t0, t1, 0, 1.15, P.dado, cut, false); k.run('plaster', 't', ...at(0.06), t0, t1, 1.15, 1.2, OC.white, cut, false);
    for (const q of [w0 - 0.1, w1]) k.bx('wood', ...at(0.1), q, q + 0.1, 0, HEAD + 0.1, OC.amber); k.bx('wood', ...at(0.1), w0 - 0.1, w1 + 0.1, HEAD - 0.01, HEAD + 0.1, OC.amber); k.pic(exits, art.exit, s - e * 0.06, (w0 + w1) / 2, HEAD + 0.3, 0.56, 0.235, -e, 0);
  }
  k.bx('wood', sd - 0.6, sd + 0.6, t0, t0 + 0.05, 0, 2.36, OC.amber); k.bx('wood', sd - 0.5, sd + 0.5, t0 + 0.02, t0 + 0.06, 0.01, 2.28, OC.wallDk); k.bx('metal', sd + 0.34, sd + 0.44, t0 + 0.06, t0 + 0.1, 0.95, 1.2, OC.steel);
  // the stage's back: boards, the name, photographs of evenings that ended
  k.bx('wood', -WT, WT, t1 - 0.03, t1, 0, CF, OC.wall); for (let s = -15.9; s < 16; s += 1.22) k.bx('wood', s, s + 0.02, t1 - 0.04, t1 - 0.03, 0, CF, OC.seam); k.bx('wood', -WT, WT, t1 - 0.05, t1 - 0.03, 0, 0.14, OC.seam);
  k.pic(decal, art.name, 0, t1 - 0.04, 3.9, 6.4, 0.96, 0, -1);
  for (let i = 0; i < 9; i++) picture(k, decal, art, i, -12 + i * 3, t1 - 0.04, 1.84, -1);
  // the ways past the stage, the walls of the rooms beside it
  for (const e of [-1, 1] as const) {
    const X = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
    k.run('plaster', 's', t1 - 0.02, t1 + 0.3, ...X(WT, SD), 0, CF, P.wall, [[...X(WT + 0.08, B1 - 0.04), 0, 3.09]]);
    k.bx('wood', ...X(A0, SD), t1 - 0.04, t1 - 0.02, 0, 1.15, P.dado); k.bx('plaster', ...X(A0, SD), t1 - 0.055, t1 - 0.02, 1.15, 1.2, OC.white);
    for (const s of [WT + 0.06, B1 - 0.02]) k.bx('wood', ...X(s - 0.06, s + 0.06), t1 - 0.06, t1 + 0.34, 0, 3.11, OC.amber); k.bx('wood', ...X(WT, B1 + 0.04), t1 - 0.06, t1 + 0.34, 3.0, 3.12, OC.amber);
    k.pic(decal, e > 0 ? art.stallsR : art.stallsL, e * (WT + B1) / 2, t1 - 0.06, 3.42, 1.5, 0.43, 0, -1, 0.02); k.pic(decal, art.posters[e > 0 ? 1 : 3], e * (A0 + SD) / 2, t1 - 0.02, 2.1, 1.02, 1.46, 0, -1, 0.03);
  }
  // seats along the boards
  for (const s of [-10.2, -4.2, 1.8, 7.4]) { sofa(k, s, BK - 0.52, Math.PI, P.cushion); k.solid(s - 1.17, s + 1.17, BK - 0.95, BK, 0, 0.5, 'prop', 'wood'); }
  for (const s of [-13.6, -7.2, 4.7, 12.6]) palm(k, s, BK - 0.5);
  for (let s = -21; s <= 21.1; s += 4.2) k.flight(s, O.floor + CF - 0.03, (t0 + t1) / 2, 1.2, 0.3);
}

/** Behind the back rows: a long low foyer between the two side corridors. */
function rear(k: OperaKit, decal: GeoBuffer, art: OperaArt): void {
  const a = -O.west, b = SD, t0 = 22.93, t1 = RW - 0.4;
  k.solid(a, b, 22.9, RW, CF, CF + 0.25); k.solid(a, b, t1, RW, 0, CF); k.flat('polished', a, b, 22.9, t1, 0.008, P.floor); k.flat('plaster', a, b, 22.9, t1, CF, P.ceil, true);
  for (const t of [23.5, t1 - 0.5]) k.flat('polished', a + 0.3, b - 0.3, t, t + 0.25, 0.014, P.band);
  k.bx('plaster', a, b, t1, t1 + 0.06, 0, CF, P.wall); k.bx('wood', a, b, t1 - 0.02, t1, 0, 1.15, P.dado); k.bx('plaster', a, b, t1 - 0.035, t1, 1.15, 1.2, OC.white); k.bx('wood', a, b, t1 - 0.03, t1, 0, 0.1, OC.seam);
  k.bx('wood', -WT - 0.03, WT + 0.03, 22.9, 22.93, 0, CF, OC.wall); for (let s = -15.6; s < 15.7; s += 1.22) k.bx('wood', s, s + 0.02, t0, t0 + 0.01, 0, CF, OC.seam);
  for (let i = 0; i < 9; i++) picture(k, decal, art, (i * 2 + 5) % 9, -13.2 + i * 3.3, t0 + 0.01, 1.84, 1);
  // round pilasters on black feet, seats between them, posters over the seats
  for (const s of [-15, -9, -3, 3, 9, 15]) { k.tube('plaster', s, t1, 0.3, 0.5, CF, OC.white, 20); k.tube('polished', s, t1, 0.36, 0, 0.5, OC.black, 20); const q = operaAt(s, t1); k.kit.collision.addCircle(q[0], q[1], 0.36, CF, 'concrete', 'column', O.floor); }
  for (const s of [-12, 0, 12]) { sofa(k, s, t1 - 0.5, Math.PI, P.cushion, 4); k.solid(s - 1.5, s + 1.5, t1 - 0.92, t1, 0, 0.5, 'prop', 'wood'); }
  [-6, 6].forEach((s, i) => { k.bx('wood', s - 0.58, s + 0.58, t1 - 0.045, t1, 1.45, 3.0, P.frame); k.pic(decal, art.posters[i], s, t1 - 0.045, 2.22, 1.02, 1.46, 0, -1); });
  for (const s of [-18.4, 18.6]) palm(k, s, t1 - 0.5);
  for (let s = -19.5; s <= 20; s += 3.9) k.flight(s, O.floor + CF - 0.03, 25.1, 1.2, 0.3);
}

/** A framed photograph on a cross wall at t, looking towards `nt`: dark frame with bevelled edges, a white mount. */
function picture(k: OperaKit, g: GeoBuffer, art: OperaArt, i: number, s: number, t: number, h: number, nt: 1 | -1): void {
  const w = 1.26, hh = 0.94, T = (d: number): [number, number] => (nt > 0 ? [t, t + d] : [t - d, t]), c = shade(P.frame, 0.9 + 0.2 * hash(i, 3)), f = 0.045;
  k.bx('plaster', s - w / 2 + 0.02, s + w / 2 - 0.02, ...T(0.018), h - hh / 2 + 0.02, h + hh / 2 - 0.02, OC.white);
  for (const e of [-1, 1]) { const y = h + e * (hh / 2), x = s + e * (w / 2); k.bx('wood', s - w / 2 - f / 2, s + w / 2 + f / 2, ...T(0.034), y - f / 2, y + f / 2, c); k.bx('wood', x - f / 2, x + f / 2, ...T(0.034), h - hh / 2, h + hh / 2, c); k.bx('wood', s - w / 2 + f / 2, s + w / 2 - f / 2, ...T(0.024), y - e * (f / 2 + 0.008) - 0.008, y - e * (f / 2 + 0.008) + 0.008, OC.oakWall); }
  k.pic(g, art.photos[i], s, t + nt * 0.018, h, w - 0.2, hh - 0.2, 0, nt, 0.004);
}

/** Where the bulbs of `mirror_lamps~w~h` sit: [from the middle, above the lower edge]. */
const bulbs = (w: number, h: number): V2[] => { const n = Math.max(2, Math.round(h / 0.22)), m = Math.max(2, Math.round(w / 0.25)), o: V2[] = []; for (let i = 0; i < n; i++) for (const s of [-1, 1]) o.push([s * (w / 2 - 0.045), 0.05 + (i * (h - 0.1)) / (n - 1)]); for (let i = 1; i < m; i++) o.push([-w / 2 + 0.045 + (i * (w - 0.09)) / m, h - 0.05]); return o; };
/** A palm in a clay pot, as tall as a man. */
function palm(k: OperaKit, s: number, t: number): void { const q = k.xz(s, t); pottedPlant(k.kit, q[0], O.floor + 0.01, q[1], 1.25, true); k.kit.collision.addCircle(q[0], q[1], 0.32, 1.2, 'wood', 'prop', O.floor); }

/** West, between the stores and the stairs: from the lobby's door six steps up to the stage's height and through to the corridor. */
function steps(k: OperaKit, art: OperaArt, decal: GeoBuffer, exits: GeoBuffer): void {
  const H = STAGE_H, [f, a, b, t1] = VW, [d0, d1] = WEST[1], s0 = -SD, s1 = -A0, cut: Gap[] = [[d0 - 0.08, d1 + 0.08, 0, 9]];
  k.run('plaster', 's', f - 0.3, f, s0, s1, 0, CB, P.wall); k.flat('polished', s0, s1, f, a, 0.008, P.floor); k.ramp(s0, s1, a, b, 0, H, 0.45, 'stair'); k.steps('polished', s0, s1, a, b, 0, H, P.floor, P.band); k.solid(s0, s1, b, t1, 0, H, 'landing'); k.flat('polished', s0, s1, b, t1, H + 0.006, P.floor);
  k.run('plaster', 't', s0, s0 + 0.03, f, t1, 0, CB, P.wall, [[d0, d1, 0, HEAD]], false); k.run('wood', 't', s0, s0 + 0.05, f, a, 0, 1.15, P.dado, cut, false); k.run('plaster', 't', s0, s0 + 0.06, f, a, 1.15, 1.2, OC.white, cut, false); k.bx('wood', s0, s0 + 0.05, b, t1, H, H + 1.1, P.dado); k.bx('plaster', s0, s0 + 0.06, b, t1, H + 1.1, H + 1.15, OC.white);
  for (const q of [d0 - 0.1, d1]) k.bx('wood', s0, s0 + 0.1, q, q + 0.1, 0, HEAD + 0.1, OC.amber); k.bx('wood', s0, s0 + 0.1, d0 - 0.1, d1 + 0.1, HEAD - 0.01, HEAD + 0.1, OC.amber); k.pic(exits, art.exit, s0 + 0.06, (d0 + d1) / 2, HEAD + 0.3, 0.56, 0.235, 1, 0);
  k.bx('wood', s0 + 0.05, s1, f, f + 0.02, 0, 1.15, P.dado); k.bx('plaster', s0 + 0.05, s1, f, f + 0.035, 1.15, 1.2, OC.white); k.bx('plaster', s0, s1, t1 - 0.02, t1, H, CB, P.wall); k.bx('wood', s1 - 0.02, s1, f, VGAP[0] - 0.05, 0, 1.15, P.dado);
  // the way through to the corridor, a rail on either side of the steps, plates
  for (const t of VGAP) k.bx('wood', -A0 - 0.03, -B1 + 0.03, t - 0.05, t + 0.05, H, H + 2.45, OC.amber); k.bx('wood', -A0 - 0.03, -B1 + 0.03, VGAP[0] - 0.05, VGAP[1] + 0.05, H + 2.37, H + 2.46, OC.amber);
  for (const s of [s0 + 0.1, s1 - 0.1]) { k.beam('metal', [s, a, 0.92], [s, b, H + 0.92], 0.05, 0.05, OC.rail); for (const q of [0.02, 0.5, 0.98]) k.beam('metal', [s, a + (b - a) * q, H * q], [s, a + (b - a) * q, H * q + 0.92], 0.035, 0.035, OC.rail); }
  k.pic(decal, art.stallsL, -A0, (VGAP[0] + VGAP[1]) / 2, H + 2.72, 1.3, 0.37, -1, 0, 0.02); k.bx('wood', s1 - 0.045, s1, -5.1, -4.0, 1.3, 2.86, P.frame); k.pic(decal, art.posters[3], s1 - 0.045, -4.55, 2.08, 1.02, 1.46, -1, 0);
}

/** Beside the stage: the corridor along the hall's wall with the way to the wings, and the room behind it: the green room (east), the stores (west). */
function side(k: OperaKit, art: OperaArt, decal: GeoBuffer, exits: GeoBuffer, e: 1 | -1): void {
  const H = STAGE_H, t0 = BK + 0.3, t1 = TE - 0.3, c = k.kit.collision, V = e < 0, rd: V2 = V ? [-8.5, -6.5] : [-5.6, -4.1], tr = V ? VW[0] - 0.3 : t1, wing: [number, number] = [-7.4, -5.0];
  const X = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], box = (key: Parameters<OperaKit['bx']>[0], a: number, b: number, p: number, q: number, h0: number, h1: number, cc: THREE.Color) => k.bx(key, ...X(a, b), p, q, h0, h1, cc);
  // ---- the corridor: steps up to the stage's height, boards on the hall's side, cream opposite
  k.ramp(...X(WT, B1), U0, U1, 0, H, 0.45, 'stair'); k.steps('polished', ...X(WT, B1), U0, U1, 0, H, P.floor, P.band); k.solid(...X(WT, B1), U1, t1, 0, H, 'landing'); k.flat('polished', ...X(WT, B1), U1, t1, H + 0.006, P.floor);
  k.solid(...X(WT, SD), BK, t1, CB, O.lid); k.flat('plaster', ...X(WT, SD), t0, t1, CB, P.ceil, true);
  k.run('plaster', 't', e * W, e * WT, BK, -2.35, H, O.lid, P.wall, [[...wing, H, H + 2.4]]); k.run(null, 't', e * W, e * WT, BK, -2.35, 0, H, P.wall); k.run('wood', 't', e * WT, e * (WT + 0.03), t0, t1, 0, CB, OC.wall, [[...wing, H, H + 2.4]], false); for (let t = -13.2; t < t1; t += 1.22) if (t < wing[0] - 0.1 || t > wing[1] + 0.1) box('wood', WT + 0.03, WT + 0.04, t, t + 0.02, 0, CB, OC.seam);
  for (const t of wing) box('wood', W - 0.04, WT + 0.06, t - 0.05, t + 0.05, H, H + 2.46, OC.slateDk); box('wood', W - 0.04, WT + 0.06, wing[0] - 0.05, wing[1] + 0.05, H + 2.37, H + 2.47, OC.slateDk);
  k.pic(decal, art.backstage, e * (WT + 0.04), (wing[0] + wing[1]) / 2, H + 2.68, 1.1, 0.24, e, 0, 0.02);
  k.run('plaster', 't', e * B1, e * A0, BK + 0.3, t1, 0, CB, P.wall, V ? [[...rd, H, H + 2.15], [...VGAP, H, H + 2.4]] : [[...rd, H, H + 2.15]]); for (const t of rd) box('wood', B1 - 0.03, A0 + 0.03, t - 0.05, t + 0.05, H, H + 2.2, OC.amber); box('wood', B1 - 0.03, A0 + 0.03, rd[0] - 0.05, rd[1] + 0.05, H + 2.12, H + 2.21, OC.amber);
  for (const [a, b] of V ? [[U1, rd[0] - 0.05], [rd[1] + 0.05, VGAP[0] - 0.05], [VGAP[1] + 0.05, t1]] : [[U1, rd[0] - 0.05], [rd[1] + 0.05, t1]]) { box('wood', B1 - 0.02, B1, a, b, H, H + 1.1, P.dado); box('plaster', B1 - 0.035, B1, a, b, H + 1.1, H + 1.15, OC.white); }
  { const r = (t: number) => Math.min(H, (H * (t - U0)) / (U1 - U0)); k.beam('metal', [e * (B1 - 0.07), U0, 0.92], [e * (B1 - 0.07), U1, H + 0.92], 0.05, 0.05, OC.rail); for (const t of [U0, (U0 + U1) / 2, U1]) k.beam('metal', [e * (B1 - 0.07), t, r(t)], [e * (B1 - 0.07), t, r(t) + 0.92], 0.035, 0.035, OC.rail); }
  k.pic(decal, e > 0 ? art.green : art.stores, e * B1, (rd[0] + rd[1]) / 2, H + 2.42, 0.9, 0.2, -e, 0, 0.02); [-9.6, V ? -4.2 : -1.4].forEach((t, i) => { box('wood', B1 - 0.045, B1, t - 0.55, t + 0.55, H + 1.3, H + 2.86, P.frame); k.pic(decal, art.posters[(i + (e > 0 ? 2 : 0)) % 4], e * (B1 - 0.045), t, H + 2.08, 1.02, 1.46, -e, 0); });
  for (const t of [-11.6, -8.2, -4.8, -1.4]) k.flight(e * (WT + B1) / 2, O.floor + CB - 0.03, t, 0.3, 1.2);
  // ---- the room
  const s0 = SD - 0.03; k.solid(...X(A0, SD), t0, tr, 0, H, 'landing'); k.flat('plaster', ...X(A0, SD), t0, tr, H + 0.006, col('#77746c')); box('plaster', SD - 0.03, SD, t0, tr, H, CB, P.wall); box('plaster', SD - 0.05, SD, t0, tr, H, H + 1.1, col('#8f958f')); box('plaster', A0, SD, t0, t0 + 0.02, H, CB, P.wall); box('plaster', A0, SD, tr - 0.02, tr, H, CB, P.wall);
  if (V) steps(k, art, decal, exits);
  for (const t of [-11, -6.5, -2]) k.flight(e * (A0 + SD) / 2, O.floor + CB - 0.03, t, 1.2, 0.3);
  // ---- the wings: ropes at the wall, switch cabinet, flight cases
  for (let i = 0; i < 5; i++) { const s = e * (W - 0.12), t = -9.2 - i * 0.28; k.beam('metal', [s, t, H + 0.4], [s, t, 9.4], 0.025, 0.025, OC.pale); } box('metal', W - 0.25, W - 0.02, -10.5, -9.0, H + 0.36, H + 0.46, OC.rail);
  kitAt(k, 'box_switch~1.1~1.7~0.28~1~1', e * (W - 0.01), -12.05, H + 0.5, -e * Math.PI / 2);
  { const q = operaAt(e * 14.6, -12.7); itemAt('flightcase', q[0], O.floor + H, q[1], 0, 0.1); itemAt('flightcase', q[0] + 0.04, O.floor + H + 0.62, q[1] - 0.03, 0, 0.16); } k.solid(e * 14.6 - 0.56, e * 14.6 + 0.56, -13.1, -12.3, H, H + 1.35, 'prop', 'metal');
  if (e > 0) { // green room: mirrors with lamps, chairs, a clothes rail, a sofa
    for (let i = 0; i < 4; i++) { const t = -12.1 + i * 1.7; box('wood', s0 - 0.55, s0, t - 0.75, t + 0.75, H + 0.72, H + 0.78, OC.oakDk); kitAt(k, 'mirror_lamps~1.3~1', e * s0, t, H + 0.9, -e * Math.PI / 2); for (const [u, h] of bulbs(1.3, 1)) { const q = operaAt(e * (s0 - 0.086), t + u), y = O.floor + H + 0.9 + h; shell(k.lights, (a, b) => { const A = a * Math.PI * 2, B = b * Math.PI; return [q[0] + Math.cos(A) * Math.sin(B) * 0.0315, y - Math.cos(B) * 0.0315, q[1] + Math.sin(A) * Math.sin(B) * 0.0315]; }, 9, 6, 0, 'out', OC.white); } const a = operaAt(e * (s0 - 0.95), t); chairAt('chair_orange', a[0], O.floor + H + 0.006, a[1], Math.PI / 2, 0.4); }
    k.solid(...X(s0 - 0.6, s0), -12.9, -6.2, H, H + 0.8, 'prop', 'wood');
    const r0 = -3.2, r1 = -0.8, rs = SD - 0.5; kitAt(k, 'rail_clothes~2.3~11', e * rs, (r0 + r1) / 2, H, Math.PI / 2);
    k.solid(...X(rs - 0.28, rs + 0.28), r0, r1, H, H + 1.75, 'prop', 'wood');
    { const a = e * (A0 + 0.52), t = -10.4; sofa(k, a, t, e * Math.PI / 2, P.cushion, 3, H); k.solid(...X(A0, A0 + 0.95), t - 1.2, t + 1.2, H, H + 0.5, 'prop', 'wood'); }
  } else { // stores: shelves, lamps on stands, painted flats leaning against the wall
    for (let i = 0; i < 2; i++) { const t = -12.0 + i * 2.5, y = (j: number) => H + 0.122 + (j * 1.84) / 3; kitAt(k, 'shelf_steel~2.24~2~4~0.52', e * (s0 - 0.3), t, H, -e * Math.PI / 2);
      for (let j = 0; j < 4; j++) for (let m = 0; m < 3; m++) { if (hash(m, i * 5 + j) < 0.25) continue; const q = operaAt(e * (s0 - 0.3), t - 0.72 + m * 0.72), a = hash(j * 3 + m, i), yy = O.floor + y(j); if (a < 0.4) itemAt('carton', q[0], yy, q[1], Math.PI / 2, 0.2); else if (a < 0.65) kitAt(k, 'crate_plastic~0.5~0.36~0.24', e * (s0 - 0.3), t - 0.72 + m * 0.72, y(j), -e * Math.PI / 2 + (a - 0.5), [0x9a7b52, 0x4c5660, 0x7f3830][m]); else if (a < 0.85) kitAt(k, `files~${5 + m}~${j + i}`, e * (s0 - 0.3), t - 0.72 + m * 0.72, y(j), -e * Math.PI / 2); else kitAt(k, 'monitor_stage', e * (s0 - 0.3), t - 0.72 + m * 0.72, y(j), -e * Math.PI / 2 + 0.2); } }
    k.solid(...X(s0 - 0.6, s0), -13.2, -8.3, H, H + 2, 'prop', 'metal');
    for (let i = 0; i < 3; i++) { // (canvas on a frame of battens)
      const lo = A0 + 0.7 - i * 0.13, hi = A0 + 0.1, ta = -12.9 + i * 0.5, tb = -9.4 + i * 0.4, sheet = (d: number, n: number, c: THREE.Color) => k.face('plaster', [[e * (lo - d), ta, H], [e * (lo - d), tb, H], [e * (hi - d), tb, H + 3.1], [e * (hi - d), ta, H + 3.1]], [n, 0, 0.1 * n * e], c);
      sheet(0, e, col(['#6f8fa8', '#7c8b52', '#b18a5a'][i])); sheet(0.045, -e, col('#b9ab8e')); for (const t of [ta + 0.02, tb - 0.02]) k.beam('wood', [e * (lo - 0.022), t, H], [e * (hi - 0.022), t, H + 3.1], 0.05, 0.05, OC.oak);
    } k.solid(...X(A0, A0 + 0.7), -12.9, -8.6, H, H + 2.6, 'prop', 'wood');
    for (const [s, t] of [[22.8, -7.9], [22.82, -6.7]]) { kitAt(k, 'lamp_stage~1.95', e * s, t, H, e * (s - 21)); const q = operaAt(e * s, t); c.addCircle(q[0], q[1], 0.3, 1.9, 'metal', 'prop', O.floor + H); }
  }
}

// ------------------------------------------------------------------------------------------------ the porch at the Quad's south end
/** x of the one door in the porch's wall: narrow, amber, for the stage crew, shut. */
const STAGE_DOOR = 26.6;
function porch(kit: WorldKit): void {
  const c = kit.collision, L1 = GJB_L1, ARC = GJB_ARCADE_TOP, x0 = 20, x1 = 59, z0 = -15, z1 = -10, y = L1 + 0.15, { SLATE, SLATE_DK, WHITE, BLACK, GLASS, GRANITE } = FACE;
  c.addPolygon(rect(x0, z0, x1, z1), 0.15, 'concrete', 'landing', L1); c.addPolygon(rect(x0, z0, x1, z1), 1.0, 'concrete', 'gallery', ARC - 0.05);
  kit.buf('granite', 39, -12).flatPoly(rect(x0, z0 + 0.02, x1, z1), y + 0.004, col('#8f8f8c'), 1); kit.segBox('granite', [x0, z0 + 0.05], [x1, z0 + 0.05], L1, y + 0.006, 0.1, col('#a9a8a4'), 0, 0, 1);
  // back wall, no way in (the lobbies are round its ends): slate over a rough plinth, a long grille, two ribbons of windows; its west
  // half steps back under the lower ribbon (tour 14:24–14:30), a second grille and the crew's door there
  const zf = GJB_OPERA_LOBBY.east.z0, xr = 38.6, hr = L1 + 2.72, a: V2 = [x1, zf], b: V2 = [x0, zf], S = (x: number) => x1 - x, bays: V2[] = [[46.35, 52.15], [39.85, 45.65], [33.35, 39.15], [26.75, 32.65], [20.9, 26.05]];
  const ribbon: Opening[] = bays.flatMap(([p, q]) => [[3.05, 4.95], [5.6, 6.85]].map(([h0, h1]) => ({ s0: S(q), s1: S(p), y0: L1 + h0, y1: L1 + h1 }))), oak: Opening[] = [54.2, 57.0].flatMap((x) => [[4.95, 6.5], [6.95, 7.9]].map(([h0, h1]) => ({ s0: S(x) - 0.85, s1: S(x) + 0.85, y0: L1 + h0, y1: L1 + h1 })));
  skin(kit, 'clad', a, b, hr, ARC, 0.3, [...ribbon, ...oak], SLATE); kit.box('clad', (xr + x1) / 2, (L1 + hr) / 2, zf + 0.15, x1 - xr, hr - L1, 0.3, 0, SLATE, 0.5); kit.box('clad', xr + 0.15, (L1 + hr) / 2, (zf + z1) / 2, 0.3, hr - L1, z1 - zf, 0, SLATE, 0.5);
  kit.box('clad', (x0 + xr) / 2, (L1 + hr) / 2, z1 + 0.01, xr - x0, hr - L1, 0.04, 0, SLATE, 0.5); kit.buf('clad', 30, -11).flatPoly(rect(x0, zf, xr + 0.1, z1), hr, SLATE_DK, 0.5, true);
  c.addPolygon(rect(xr, zf, x1, z1), hr - L1, 'concrete', 'wall', L1); c.addPolygon(rect(x0, zf, x1, z1), ARC - hr, 'concrete', 'wall', hr);
  for (const o of ribbon) { curtain(kit, a, b, o, 0.14, [['g', 1.45]], [], { glass: GLASS, mull: 0.022, deep: 0.05 }); kit.segBox('polished', [x1 - o.s0, zf - 0.03], [x1 - o.s1, zf - 0.03], o.y0 - 0.06, o.y0, 0.08, SLATE_DK, 0, 0, 0.5); }
  for (const o of oak) oakWindow(kit, a, b, o); // at the corner square windows in oak frames instead of the ribbons
  const plinth = (p: V2, q: V2, h: number) => { kit.segBox('flamed', p, q, L1, L1 + h, 0.12, GRANITE, 0.06, 0, 0.5); kit.segBox('polished', p, q, L1 + h, L1 + h + 0.05, 0.16, BLACK, 0.06, 0, 0.5); }, D = STAGE_DOOR;
  plinth([x1, zf], [xr - 0.06, zf], 0.86); plinth([xr, zf + 0.02], [xr, z1], 0.86); plinth([xr - 0.1, z1], [D + 0.68, z1], 0.86); plinth([D - 0.68, z1], [x0 + 0.1, z1], 0.86);
  const grille = (p: number, q: number, z: number, h: number) => { kit.segBox('dark', [p, z - 0.01], [q, z - 0.01], L1 + h, L1 + h + 0.42, 0.03, col('#15171a')); for (let i = 0; i < 5; i++) kit.segBox('metal', [p, z - 0.045], [q, z - 0.045], L1 + h + 0.03 + i * 0.09, L1 + h + 0.055 + i * 0.09, 0.05, SLATE_DK); for (const x of [p, q]) kit.box('metal', x, L1 + h + 0.21, z - 0.04, 0.05, 0.46, 0.07, 0, SLATE_DK); for (let x = p + 1.9; x < q - 0.9; x += 1.9) kit.box('metal', x, L1 + h + 0.21, z - 0.045, 0.035, 0.42, 0.05, 0, SLATE_DK); };
  grille(39.9, 45.6, zf, 1.86); grille(46.4, 52.1, zf, 1.86); grille(28.4, 37.4, z1, 1.8);
  kit.box('wood', D, L1 + 1.2, z1 - 0.035, 1.06, 2.34, 0.05, 0, col('#c9903f'), 0.5); for (const e of [-0.6, 0.6]) kit.box('polished', D + e, L1 + 1.24, z1 - 0.06, 0.14, 2.48, 0.14, 0, BLACK, 0.5); kit.box('polished', D, L1 + 2.44, z1 - 0.06, 1.34, 0.12, 0.14, 0, BLACK, 0.5); kit.box('metal', D + 0.4, L1 + 1.2, z1 - 0.09, 0.03, 0.34, 0.05, 0, col('#c4c7c9'));
  // west end wall, and the piece between it and the inner court
  kit.box('clad', x0 - 0.08, (L1 + ARC) / 2, (z0 + z1) / 2, 0.24, ARC - L1, z1 - z0, 0, SLATE, 0.5); c.addPolygon(rect(x0 - 0.2, z0, x0 + 0.04, z1), ARC - L1, 'concrete', 'wall', L1);
  // columns, beams, the red-brown underside between them
  for (const x of [x0 + 0.5, 33, 46]) { graniteShaft(kit, 'polished', x, z0 + 0.45, 0.9, L1 + 1, ARC, col('#e9e7e1')); kit.box('polished', x, L1 + 0.5, z0 + 0.45, 0.96, 1.0, 0.96, 0, BLACK, 0.5); c.addPolygon(rect(x - 0.48, z0 - 0.03, x + 0.48, z0 + 0.93), ARC - L1, 'concrete', 'column', L1); }
  kit.box('stone', (x0 + x1) / 2, ARC + 0.45, z0 + 0.25, x1 - x0, 0.95, 0.5, 0, col('#e6e0d2')); kit.buf('stone', 39, -12).flatPoly(rect(x0, z0 + 0.4, x1, z1), ARC - 0.02, col('#5f372b'), 2, true);
  for (const x of [26.4, 33, 39.5, 46, 52.5]) kit.box('white', x, ARC - 0.22, (z0 + zf) / 2 + 0.2, 0.42, 0.45, zf - z0 - 0.4, 0, SLATE, 0.5); kit.box('white', (x0 + x1) / 2, ARC - 0.22, zf - 0.17, x1 - x0, 0.45, 0.34, 0, SLATE, 0.5);
  kit.box('metal', (x0 + x1) / 2, ARC + 1.98, z0 + 0.1, x1 - x0 - 4, 0.06, 0.06, 0, col('#9aa0a6')); for (let x = x0 + 2.2; x < x1 - 2; x += 1.5) kit.box('metal', x, ARC + 1.45, z0 + 0.1, 0.05, 1.05, 0.05, 0, col('#26292c')); for (const h of [1.2, 1.5, 1.75]) kit.box('metal', (x0 + x1) / 2, ARC + h, z0 + 0.1, x1 - x0 - 4, 0.025, 0.025, 0, col('#26292c'));
  for (const x of [29.7, 42.8, 49.3]) { kit.box('emissive', x, ARC - 0.05, -12.4, 0.5, 0.04, 0.5, 0, col('#ffffff')); } kit.lampPoints.push(new THREE.Vector3(29.7, ARC - 0.3, -12.4), new THREE.Vector3(46, ARC - 0.3, -12.4));
}
