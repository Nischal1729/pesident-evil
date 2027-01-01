import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import { GJB_ARCADE_TOP, GJB_AUDI, GJB_EAST, GJB_L1, GJB_OPERA as O, gjbcEastX, operaAt, type V2 } from '../layout';
import { mainsPowered } from '../materials';
import type { Opening } from '../openings';
import { curtain, FACE, skin } from './faceKit';
import type { OperaArt } from './operaArt';
import { chairAt } from '../dressing/furniture';
import { pottedPlant } from '../shapes';
import { hash, OC, OperaKit, sees, shade, WORLD } from './operaKit';
import { sofa } from './operaThings';
import { carve, rect } from './util';

/**
 * The ways into the Opera House. Seen in pictures: the porch at the Quad's south end (tour 11:44–11:52, 14:20; GJB tour 6:48–7:06:
 * two white columns, slate wall with two ribbon windows over a granite plinth) and the passage in its south-east corner (tour
 * 14:33–15:08 and the procession of the 2026 convocation: white slatted ceiling, granite walls, a wall of six screens, the glazed
 * waiting room, the way out to the terrace of the east stair). Made up, since no picture shows it: the corridor behind the stage that
 * both amber doors open on, the ones past the stage on either side, the stairs to the balconies, the foyer behind the back rows,
 * the rooms beside the stage.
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
/** Steps from the corridor behind the stage up to the stage's height. */
const U0 = -13.3, U1 = -11.4;

const P = { floor: col('#b9b4a8'), band: col('#5c5a56'), wall: col('#d6cbb6'), dado: col('#8a6a4c'), ceil: col('#f1efe9'), cushion: col('#26356f'), frame: col('#3a2a1c') };

export function buildOperaFoyer(kit: WorldKit, art: OperaArt): void {
  ring(kit, art);
  porch(kit);
  passage(kit, art);
}

function ring(kit: WorldKit, art: OperaArt): void {
  const k = new OperaKit(kit, true), decal = new GeoBuffer(), exits = new GeoBuffer();
  const sgn = [1, -1] as const, door = O.front;
  entry(k, art, decal, exits);
  rear(k, decal, art);
  for (const e of sgn) {
    const SD = outer(e), X = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], box = (key: Parameters<OperaKit['bx']>[0], a: number, b: number, t0: number, t1: number, h0: number, h1: number, c: THREE.Color) => k.bx(key, ...X(a, b), t0, t1, h0, h1, c);
    const solid = (a: number, b: number, t0: number, t1: number, h0: number, h1: number, tag = 'wall') => k.solid(...X(a, b), t0, t1, h0, h1, tag), flat = (key: Parameters<OperaKit['bx']>[0], a: number, b: number, t0: number, t1: number, h: number, c: THREE.Color, down = false) => k.flat(key, ...X(a, b), t0, t1, h, c, down);
    // ---- ground level: floor, ramp up to the cross aisle, the corridor under the inner flight to the stage
    flat('polished', WT, SD, R0, 22.9, 0.008, P.floor); k.ramp(...X(WT, SD), R0, R1, 0, G0, 0.45, 'stair'); k.steps('polished', ...X(WT, SD), R0, R1, 0, G0, P.floor, P.band); solid(WT, SD, TE, R1, 0, G0, 'landing'); flat('polished', WT, SD, TE - 0.3, R1, G0 + 0.006, P.floor);
    solid(WT, SD, R1 - 0.2, 22.9, CF, CF + 0.25); flat('plaster', WT, SD, TL, 22.9, CF, P.ceil, true);
    // outer wall, hall side: wood panelling below a white rail, cream above
    box('plaster', SD - 0.03, SD, TE, RW - 0.4, 0, CF, P.wall); box('wood', SD - 0.05, SD, TN, RW - 0.4, 0, 1.15, P.dado); box('plaster', SD - 0.06, SD, TN, RW - 0.4, 1.15, 1.2, OC.white);
    const [d0, d1] = O.door[0], cuts: [number, number, number, number][] = [[d0, d1, G0, G0 + 2.4]];
    k.run('wood', 't', e * WT, e * (WT + 0.03), TE, 22.6, 0, CF, OC.wall, cuts, false); for (let t = 14.6; t < 22.6; t += 1.22) box('wood', WT + 0.03, WT + 0.04, t, t + 0.02, 0, CF, OC.seam);
    // ---- the flights
    k.ramp(...X(A0, SD), TN, TS, G0, HALF1, 3, 'stair'); k.ramp(...X(B0, B1), TS, TN, HALF1, LV1, 0.35, 'stair'); k.ramp(...X(A0, SD), TN, TS, LV1, HALF2, 0.35, 'stair'); k.ramp(...X(B0, B1), TS, TN, HALF2, LV2, 0.35, 'stair');
    for (const [a, b, t0, t1, h0, h1] of [[A0, SD - 0.03, TN, TS, G0, HALF1], [B0, B1, TS, TN, HALF1, LV1], [A0, SD - 0.03, TN, TS, LV1, HALF2], [B0, B1, TS, TN, HALF2, LV2]]) {
      k.steps('polished', ...X(a, b), t0, t1, h0, h1, P.floor, P.band); k.face('plaster', [[e * a, t0, h0 - 0.36], [e * b, t0, h0 - 0.36], [e * b, t1, h1 - 0.36], [e * a, t1, h1 - 0.36]], [0, 0, -1], P.ceil);
      for (const s of [a + 0.07, b - 0.07]) { k.beam('metal', [e * s, t0, h0 + 0.92], [e * s, t1, h1 + 0.92], 0.05, 0.05, OC.rail); for (const f of [0.02, 0.5, 0.98]) k.beam('metal', [e * s, t0 + (t1 - t0) * f, h0 + (h1 - h0) * f], [e * s, t0 + (t1 - t0) * f, h0 + (h1 - h0) * f + 0.92], 0.035, 0.035, OC.rail); }
    }
    for (const h of [HALF1, HALF2]) { solid(B0, SD, TE, TS, h - 0.35, h, 'landing'); flat('polished', B0, SD, TE, TS + 0.01, h + 0.005, P.floor); flat('plaster', B0, SD, TE, TS, h - 0.36, P.ceil, true); }
    solid(A0, SD, TE, TS, 0, HALF1 - 0.3); // (closed under the outer flight)
    k.run('plaster', 't', e * B1, e * A0, TE, TN, 0, TOP, P.wall, [[TE, TS, HALF1, TOP]]);
    box('plaster', A0, SD, TS - 0.02, TS, G0, HALF1 - 0.36, P.wall);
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
    k.pic(decal, art.notice, e * (SD - 0.03), 15.9, 2.2, 0.5, 0.56, -e, 0);
    // door leaves: amber, folded back against the walls
    for (const t of [q0 - 0.75, q1 + 0.75]) { box('wood', WT + 0.05, WT + 0.11, t - 0.55, t + 0.55, G0 + 0.02, G0 + 2.32, OC.wallDk); box('metal', WT + 0.11, WT + 0.15, t - 0.05, t + 0.05, G0 + 0.9, G0 + 1.4, OC.steel); }
    // posters on the outer wall
    [18.4, 20.6, 22.8].forEach((t, i) => { box('wood', SD - 0.075, SD - 0.03, t - 0.55, t + 0.55, 1.3, 2.86, P.frame); k.pic(decal, art.posters[(i + (e > 0 ? 0 : 2)) % 4], e * (SD - 0.075), t, 2.08, 1.02, 1.46, -e, 0); });

    side(k, art, decal, e);
  }
  const extra = (g: GeoBuffer, m: THREE.Material, name: string) => { if (!g.vertexCount) return; const q = new THREE.Mesh(g.toGeometry(), m); q.name = name; q.matrixAutoUpdate = false; q.updateMatrix(); q.castShadow = false; k.extras.push(q); }, off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  extra(decal, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.7, ...off }), 'opera:foyer decal'); extra(exits, new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), 'opera:foyer exit signs');
  // from afar the doors are dark
  const far = new THREE.Group(); { const g = new GeoBuffer({ color: true }); for (const e of sgn) { const a = operaAt((e * (door[0] + door[1])) / 2, N + 0.3); g.box(a[0], O.floor + 1.35, a[1], 3, 2.7, 0.04, 0, col('#15110d')); } const m = new THREE.Mesh(g.toGeometry(), kit.material('dark')); m.name = 'opera:doors decal'; far.add(m); }
  const group = k.build('opera:foyer', [O.cx, 0], 1e4, far), near = group.levels[0].object;
  group.update = (camera: THREE.Camera) => {
    const [x, y, z] = eye(camera), inside = x > DOOR_W.min.x - 3 && x < DOOR_E.max.x + 2.5 && z > -10.6 && z < 39.3 && y > O.floor - 0.5 && y < 27;
    const v = inside || (z <= -10.6 && y > 4 && y < 24 && ((z > -60 && x > 14 && x < 60 && sees(camera, DOOR_W)) || (x > 30 && x < 88 && z > -62 && (x >= 59 || z < -10 - 0.4 * (64.5 - x)) && sees(camera, DOOR_E))));
    near.visible = v; far.visible = !v;
  };
}

/** The two doorways of the foyer: from the porch and from the passage. */
const doorBox = (e: 1 | -1): THREE.Box3 => { const a = operaAt(e * O.front[0], 0)[0], b = operaAt(e * O.front[1], 0)[0]; return new THREE.Box3(new THREE.Vector3(Math.min(a, b), O.floor, -10.3), new THREE.Vector3(Math.max(a, b), O.floor + 2.7, -9.7)); };
export const DOOR_W = doorBox(-1), DOOR_E = doorBox(1);
const eye = (c: THREE.Camera): [number, number, number] => { const m = c.matrixWorld.elements; return [m[12], m[13], m[14]]; };

/** The open part of the stair down to the small halls [s0, t0, s1, t1] (gjb/audi.ts draws the stair): railing round it, a sign. */
const WELL = [GJB_AUDI.stair.open - O.cx, GJB_AUDI.stair.z[0] - O.edge, GJB_AUDI.stair.head - O.cx, GJB_AUDI.stair.z[1] - O.edge] as const;
function stairDown(k: OperaKit, art: OperaArt, decal: GeoBuffer): void {
  const [s0, t0, s1, t1] = WELL, c = k.kit.collision, bar = (a: [number, number], b: [number, number]) => { const n = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 1.25); for (const h of [0.55, 1.02]) k.beam('metal', [a[0], a[1], h], [b[0], b[1], h], 0.05, h > 1 ? 0.05 : 0.03, OC.rail); for (let i = 0; i <= n; i++) { const p = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]; k.beam('metal', [p[0], p[1], 0], [p[0], p[1], 1.02], 0.035, 0.035, OC.rail); } c.addSegment(k.xz(...a), k.xz(...b), 0.08, 1.1, 'metal', 'rail', O.floor); };
  bar([s0 - 0.04, t1 + 0.04], [s1, t1 + 0.04]); bar([s0 - 0.04, t0], [s0 - 0.04, t1 + 0.04]); k.bx('polished', s0 - 0.1, s1, t1, t1 + 0.1, 0, 0.02, OC.black); k.bx('polished', s0 - 0.1, s0, t0, t1 + 0.1, 0, 0.02, OC.black);
  k.pic(decal, art.audiWay, (s0 + s1) / 2, N + 0.4, 2.3, 1.9, 0.41, 0, 1, 0.02); k.bx('dark', s1 - 1.9, s1 - 0.5, t1 + 0.07, t1 + 0.1, 0.56, 0.9, OC.black); k.pic(decal, art.audiWay, s1 - 1.2, t1 + 0.1, 0.73, 1.34, 0.29, 0, 1, 0.01);
}

/** The corridor behind the stage: in from the porch (west) and from the passage (east), on past the stage on either side; the desk for passes. */
function entry(k: OperaKit, art: OperaArt, decal: GeoBuffer, exits: GeoBuffer): void {
  const c = k.kit.collision, door = O.front, t0 = N + 0.4, t1 = BK, gaps = [-1, 1].map((e) => [Math.min(e * door[0], e * door[1]), Math.max(e * door[0], e * door[1]), 0, 2.7] as [number, number, number, number]);
  k.run('plaster', 's', t0 - 0.06, t0, -SD, SD, 0, CF, P.wall, gaps, false); k.run(null, 's', N, t0, -SD, SD, 0, O.lid, P.wall, gaps);
  for (const [a, b, q, d] of carve([-SD, t0, SD, t1 + 0.4], [WELL])) k.flat('polished', a, q, b, d, 0.008, P.floor);
  k.flat('plaster', -SD, SD, t0, t1, CF, P.ceil, true); k.solid(-SD, SD, N, t1, CF, CF + 0.25);
  k.flat('polished', -SD, SD, t1 - 0.45, t1 - 0.2, 0.014, P.band); for (const [a, b] of [[-SD, WELL[0] - 0.2], [WELL[2] + 0.2, SD]]) k.flat('polished', a, b, t0 + 0.25, t0 + 0.5, 0.014, P.band);
  stairDown(k, art, decal);
  // dado on the porch's side, both ends of the corridor
  for (const [a, b] of [[-SD, -door[1] - 0.1], [-door[0] + 0.1, WELL[0] - 0.1], [WELL[2] + 0.05, door[0] - 0.1], [door[1] + 0.1, SD]]) { k.bx('wood', a, b, t0, t0 + 0.02, 0, 1.15, P.dado); k.bx('plaster', a, b, t0, t0 + 0.035, 1.15, 1.2, OC.white); k.bx('wood', a, b, t0, t0 + 0.03, 0, 0.1, OC.seam); }
  for (const e of [-1, 1] as const) { const s = e * SD, [a, b] = [Math.min(s, s - e * 0.03), Math.max(s, s - e * 0.03)]; k.bx('plaster', a, b, t0, t1, 0, CF, P.wall); k.bx('wood', Math.min(s, s - e * 0.05), Math.max(s, s - e * 0.05), t0, t1, 0, 1.15, P.dado); k.bx('plaster', Math.min(s, s - e * 0.06), Math.max(s, s - e * 0.06), t0, t1, 1.15, 1.2, OC.white); }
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
    k.pic(exits, art.exit, e * (door[0] + door[1]) / 2, t0, 2.95, 0.56, 0.235, 0, 1);
    for (const s of [door[0] - 0.03, door[1] + 0.03]) { k.bx('wood', ...X(s - 0.03, s + 0.03), t0 + 0.02, t0 + 1.45, 0.02, 2.62, OC.amber); k.bx('metal', ...X(s - 0.06, s + 0.06), t0 + 1.3, t0 + 1.35, 0.95, 1.5, OC.steel); k.solid(...X(s - 0.04, s + 0.04), t0, t0 + 1.45, 0, 2.62, 'door', 'wood'); } // leaves folded back into the corridor
  }
  // the desk for passes, seats along the boards
  { const a = -3.3, b = 3.3, q0 = N + 0.95, q1 = N + 1.8; k.bx('wood', a + 0.1, b - 0.1, q0 + 0.05, q1 - 0.1, 0, 1.05, P.dado); k.bx('wood', a + 0.16, b - 0.16, q0 + 0.1, q1 - 0.06, 0, 0.1, OC.seam); for (let s = a + 1.2; s < b - 0.5; s += 1.1) k.bx('wood', s - 0.01, s + 0.01, q1 - 0.1, q1 - 0.094, 0.1, 1.05, OC.seam); k.bx('polished', a, b, q0, q1, 1.05, 1.095, OC.black); k.solid(a, b, q0, q1, 0, 1.1, 'prop', 'wood'); k.pic(decal, art.tickets, 0, q1 - 0.094, 0.62, 1.3, 0.34, 0, 1); }
  for (const s of [-10.2, -7.2, 7.4]) { sofa(k, s, BK - 0.52, Math.PI, P.cushion); k.solid(s - 1.17, s + 1.17, BK - 0.95, BK, 0, 0.5, 'prop', 'wood'); }
  for (const s of [-13.6, 12.6]) palm(k, s, BK - 0.5);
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

/** A palm in a clay pot, as tall as a man. */
function palm(k: OperaKit, s: number, t: number): void { const q = k.xz(s, t); pottedPlant(k.kit, q[0], O.floor + 0.01, q[1], 1.25, true); k.kit.collision.addCircle(q[0], q[1], 0.32, 1.2, 'wood', 'prop', O.floor); }

/** Beside the stage: the corridor along the hall's wall with the way to the wings, and the room behind it: the green room (east), the stores (west). */
function side(k: OperaKit, art: OperaArt, decal: GeoBuffer, e: 1 | -1): void {
  const H = STAGE_H, t0 = BK + 0.3, t1 = TE - 0.3, c = k.kit.collision, rd: [number, number] = [-5.6, -4.1], wing: [number, number] = [-7.4, -5.0];
  const X = (a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)], box = (key: Parameters<OperaKit['bx']>[0], a: number, b: number, p: number, q: number, h0: number, h1: number, cc: THREE.Color) => k.bx(key, ...X(a, b), p, q, h0, h1, cc);
  // ---- the corridor: steps up to the stage's height, boards on the hall's side, cream opposite
  k.ramp(...X(WT, B1), U0, U1, 0, H, 0.45, 'stair'); k.steps('polished', ...X(WT, B1), U0, U1, 0, H, P.floor, P.band); k.solid(...X(WT, B1), U1, t1, 0, H, 'landing'); k.flat('polished', ...X(WT, B1), U1, t1, H + 0.006, P.floor);
  k.solid(...X(WT, SD), BK, t1, CB, O.lid); k.flat('plaster', ...X(WT, SD), t0, t1, CB, P.ceil, true);
  k.run('plaster', 't', e * W, e * WT, BK, -2.35, H, O.lid, P.wall, [[...wing, H, H + 2.4]]); k.run(null, 't', e * W, e * WT, BK, -2.35, 0, H, P.wall); k.run('wood', 't', e * WT, e * (WT + 0.03), t0, t1, 0, CB, OC.wall, [[...wing, H, H + 2.4]], false); for (let t = -13.2; t < t1; t += 1.22) if (t < wing[0] - 0.1 || t > wing[1] + 0.1) box('wood', WT + 0.03, WT + 0.04, t, t + 0.02, 0, CB, OC.seam);
  for (const t of wing) box('wood', W - 0.04, WT + 0.06, t - 0.05, t + 0.05, H, H + 2.46, OC.slateDk); box('wood', W - 0.04, WT + 0.06, wing[0] - 0.05, wing[1] + 0.05, H + 2.37, H + 2.47, OC.slateDk);
  k.pic(decal, art.backstage, e * (WT + 0.04), (wing[0] + wing[1]) / 2, H + 2.68, 1.1, 0.24, e, 0, 0.02);
  k.run('plaster', 't', e * B1, e * A0, BK + 0.3, t1, 0, CB, P.wall, [[...rd, H, H + 2.15]]); for (const t of rd) box('wood', B1 - 0.03, A0 + 0.03, t - 0.05, t + 0.05, H, H + 2.2, OC.amber); box('wood', B1 - 0.03, A0 + 0.03, rd[0] - 0.05, rd[1] + 0.05, H + 2.12, H + 2.21, OC.amber);
  for (const [a, b] of [[U1, rd[0] - 0.05], [rd[1] + 0.05, t1]]) { box('wood', B1 - 0.02, B1, a, b, H, H + 1.1, P.dado); box('plaster', B1 - 0.035, B1, a, b, H + 1.1, H + 1.15, OC.white); }
  { const r = (t: number) => Math.min(H, (H * (t - U0)) / (U1 - U0)); k.beam('metal', [e * (B1 - 0.07), U0, 0.92], [e * (B1 - 0.07), U1, H + 0.92], 0.05, 0.05, OC.rail); for (const t of [U0, (U0 + U1) / 2, U1]) k.beam('metal', [e * (B1 - 0.07), t, r(t)], [e * (B1 - 0.07), t, r(t) + 0.92], 0.035, 0.035, OC.rail); }
  k.pic(decal, e > 0 ? art.green : art.stores, e * B1, (rd[0] + rd[1]) / 2, H + 2.42, 0.9, 0.2, -e, 0, 0.02); [-9.6, -1.4].forEach((t, i) => { box('wood', B1 - 0.045, B1, t - 0.55, t + 0.55, H + 1.3, H + 2.86, P.frame); k.pic(decal, art.posters[(i + (e > 0 ? 2 : 0)) % 4], e * (B1 - 0.045), t, H + 2.08, 1.02, 1.46, -e, 0); });
  for (const t of [-11.6, -8.2, -4.8, -1.4]) k.flight(e * (WT + B1) / 2, O.floor + CB - 0.03, t, 0.3, 1.2);
  // ---- the room
  const s0 = SD - 0.03; k.solid(...X(A0, SD), t0, t1, 0, H, 'landing'); k.flat('plaster', ...X(A0, SD), t0, t1, H + 0.006, col('#77746c')); box('plaster', SD - 0.03, SD, t0, t1, H, CB, P.wall); box('plaster', SD - 0.05, SD, t0, t1, H, H + 1.1, col('#8f958f')); box('plaster', A0, SD, t0, t0 + 0.02, H, CB, P.wall); box('plaster', A0, SD, t1 - 0.02, t1, H, CB, P.wall);
  for (const t of [-11, -6.5, -2]) k.flight(e * (A0 + SD) / 2, O.floor + CB - 0.03, t, 1.2, 0.3);
  // ---- the wings: ropes at the wall, switch cabinet, flight cases
  for (let i = 0; i < 5; i++) { const s = e * (W - 0.12), t = -9.2 - i * 0.28; k.beam('metal', [s, t, H + 0.4], [s, t, 9.4], 0.025, 0.025, OC.pale); } box('metal', W - 0.25, W - 0.02, -10.5, -9.0, H + 0.36, H + 0.46, OC.rail);
  box('metal', W - 0.3, W - 0.01, -12.6, -11.5, H + 0.5, H + 2.2, OC.slateDk); for (let i = 0; i < 4; i++) box('dark', W - 0.32, W - 0.3, -12.5 + i * 0.25, -12.34 + i * 0.25, H + 1.2, H + 1.9, i % 2 ? OC.red : OC.black);
  for (const [s, t, w, l, h] of [[14.6, -12.7, 1.1, 0.7, 0.75], [14.55, -12.65, 0.8, 0.6, 1.35]]) { k.bx('dark', e * s - w / 2, e * s + w / 2, t - l / 2, t + l / 2, H, H + h, OC.slateDk); for (const q of [-w / 2, w / 2]) k.bx('metal', e * s + q - 0.02, e * s + q + 0.02, t - l / 2 - 0.01, t + l / 2 + 0.01, H, H + h + 0.01, OC.steel); } k.solid(e * 14.6 - 0.56, e * 14.6 + 0.56, -13.1, -12.3, H, H + 1.35, 'prop', 'metal');
  if (e > 0) { // green room: mirrors with lamps, chairs, a clothes rail, a sofa
    for (let i = 0; i < 4; i++) { const t = -12.1 + i * 1.7; box('wood', s0 - 0.55, s0, t - 0.75, t + 0.75, H + 0.72, H + 0.78, OC.oakDk); box('metal', s0 - 0.03, s0 - 0.01, t - 0.55, t + 0.55, H + 1.0, H + 1.95, col('#aeb9bf')); for (const u of [-0.62, 0.62]) for (let j = 0; j < 4; j++) { const q = operaAt(e * (s0 - 0.05), t + u); k.lights.box(q[0], O.floor + H + 1.08 + j * 0.26, q[1], 0.05, 0.06, 0.06); } const a = operaAt(e * (s0 - 0.95), t); chairAt('chair_orange', a[0], O.floor + H + 0.006, a[1], Math.PI / 2, 0.4); }
    k.solid(...X(s0 - 0.6, s0), -12.9, -6.2, H, H + 0.8, 'prop', 'wood');
    const r0 = -3.2, r1 = -0.8, rs = SD - 0.5; k.beam('metal', [e * rs, r0, H + 1.75], [e * rs, r1, H + 1.75], 0.035, 0.035, OC.steel); for (const t of [r0, r1]) { k.beam('metal', [e * rs, t, H + 0.05], [e * rs, t, H + 1.75], 0.035, 0.035, OC.steel); k.beam('metal', [e * (rs - 0.25), t, H + 0.05], [e * (rs + 0.25), t, H + 0.05], 0.035, 0.035, OC.steel); }
    for (let i = 0; i < 11; i++) { const t = r0 + 0.2 + i * 0.2; k.bx('plaster', ...X(rs - 0.22, rs + 0.22), t - 0.03, t + 0.03, H + 0.55 + 0.2 * hash(i, 2), H + 1.68, shade(col(['#a8263a', '#c98a1f', '#2d5d8a', '#3c7a4b', '#6d2f78', '#d8cfc0'][i % 6]), 0.9)); } k.solid(...X(rs - 0.28, rs + 0.28), r0, r1, H, H + 1.75, 'prop', 'wood');
    { const a = e * (A0 + 0.52), t = -10.4; sofa(k, a, t, e * Math.PI / 2, P.cushion, 3, H); k.solid(...X(A0, A0 + 0.95), t - 1.2, t + 1.2, H, H + 0.5, 'prop', 'wood'); }
  } else { // stores: shelves, lamps on stands, painted flats leaning against the wall
    for (let i = 0; i < 2; i++) { const t = -12.0 + i * 2.5; for (const q of [-1.1, 1.1]) for (const u of [0.05, 0.55]) k.beam('metal', [e * (s0 - u), t + q, H], [e * (s0 - u), t + q, H + 2], 0.04, 0.04, OC.rail); for (let j = 0; j < 4; j++) { box('metal', s0 - 0.58, s0 - 0.02, t - 1.12, t + 1.12, H + 0.15 + j * 0.6, H + 0.18 + j * 0.6, OC.steel); for (let m = 0; m < 3; m++) { const w = 0.3 + 0.3 * hash(i * 9 + j, m), h = 0.2 + 0.25 * hash(j, m + i * 4), y = H + 0.18 + j * 0.6, tt = t - 0.8 + m * 0.75; if (hash(m, i * 5 + j) < 0.25) continue; box('plaster', s0 - 0.5, s0 - 0.1, tt - w / 2, tt + w / 2, y, y + h, shade(col(['#9a7b52', '#4c5660', '#7f3830'][(i + j + m) % 3]), 0.9)); } } }
    k.solid(...X(s0 - 0.6, s0), -13.2, -8.3, H, H + 2, 'prop', 'metal');
    for (let i = 0; i < 3; i++) k.face('plaster', [[e * (A0 + 0.7 - i * 0.13), -12.9 + i * 0.5, H], [e * (A0 + 0.7 - i * 0.13), -9.4 + i * 0.4, H], [e * (A0 + 0.1), -9.4 + i * 0.4, H + 3.1], [e * (A0 + 0.1), -12.9 + i * 0.5, H + 3.1]], [e, 0, 0.1], col(['#6f8fa8', '#7c8b52', '#b18a5a'][i])); k.solid(...X(A0, A0 + 0.7), -12.9, -8.6, H, H + 2.6, 'prop', 'wood');
    for (const t of [-1.6, -0.6]) { k.tube('metal', e * 22.5, t, 0.03, H, H + 1.9, OC.rail, 8); k.bx('dark', e * 22.5 - 0.16, e * 22.5 + 0.16, t - 0.2, t + 0.2, H + 1.9, H + 2.2, OC.black); for (let j = 0; j < 3; j++) { const a = (j / 3) * Math.PI * 2; k.beam('metal', [e * 22.5, t, H + 0.35], [e * 22.5 + Math.cos(a) * 0.4, t + Math.sin(a) * 0.4, H], 0.025, 0.025, OC.rail); } const q = operaAt(e * 22.5, t); c.addCircle(q[0], q[1], 0.3, 1.9, 'metal', 'prop', O.floor + H); }
  }
}

// ------------------------------------------------------------------------------------------------ the porch at the Quad's south end
function porch(kit: WorldKit): void {
  const c = kit.collision, L1 = GJB_L1, ARC = GJB_ARCADE_TOP, x0 = 20, x1 = 59, z0 = -15, z1 = -10, y = L1 + 0.15, { SLATE, SLATE_DK, WHITE, BLACK, GLASS, GRANITE } = FACE;
  const d: V2 = [operaAt(-O.front[1], 0)[0], operaAt(-O.front[0], 0)[0]];
  c.addPolygon(rect(x0, z0, x1, z1), 0.15, 'concrete', 'landing', L1); c.addPolygon(rect(x0, z0, x1, z1), 1.0, 'concrete', 'gallery', ARC - 0.05);
  kit.buf('granite', 39, -12).flatPoly(rect(x0, z0 + 0.02, x1, z1), y + 0.004, col('#8f8f8c'), 1); kit.segBox('granite', [x0, z0 + 0.05], [x1, z0 + 0.05], L1, y + 0.006, 0.1, col('#a9a8a4'), 0, 0, 1);
  // back wall: rough plinth, slate above, a long grille, two ribbons of windows; the way in at its west end
  const a: V2 = [x1, z1], b: V2 = [x0, z1], S = (x: number) => x1 - x, way: Opening = { s0: S(d[1]), s1: S(d[0]), y0: L1, y1: L1 + 2.7 }, r1: Opening = { s0: 2.2, s1: S(25.4), y0: L1 + 2.65, y1: L1 + 4.55 }, r2: Opening = { s0: 2.2, s1: S(21.6), y0: L1 + 5.3, y1: L1 + 6.55 };
  skin(kit, 'clad', a, b, L1, ARC, 0.3, [way, r1, r2], SLATE);
  for (const o of [r1, r2]) { curtain(kit, a, b, o, 0.12, [['g', 1.3], ['g', 1.3], ['g', 1.3]], o === r1 ? [L1 + 3.3] : [], { glass: GLASS }); kit.segBox('polished', [x1 - o.s0, z1 - 0.04], [x1 - o.s1, z1 - 0.04], o.y0 - 0.07, o.y0, 0.1, SLATE_DK, 0, 0, 0.5); }
  kit.segBox('flamed', [x1 - 0.1, z1 - 0.06], [d[1] + 0.25, z1 - 0.06], L1, L1 + 1.25, 0.12, GRANITE, 0, 0, 0.5); kit.segBox('polished', [x1 - 0.1, z1 - 0.07], [d[1] + 0.25, z1 - 0.07], L1 + 1.25, L1 + 1.31, 0.16, BLACK, 0, 0, 0.5);
  kit.segBox('dark', [x1 - 3, z1 - 0.01], [28, z1 - 0.01], L1 + 2.12, L1 + 2.4, 0.03, col('#1b1d20')); for (let x = 28.1; x < x1 - 3; x += 0.28) kit.box('metal', x, L1 + 2.26, z1 - 0.035, 0.05, 0.28, 0.03, 0, SLATE_DK);
  for (const e of [d[0] - 0.09, d[1] + 0.09]) kit.box('polished', e, L1 + 1.4, z1 - 0.1, 0.18, 2.8, 0.34, 0, BLACK, 0.5); kit.box('polished', (d[0] + d[1]) / 2, L1 + 2.8, z1 - 0.1, d[1] - d[0] + 0.36, 0.2, 0.34, 0, BLACK, 0.5);
  // west end wall, and the piece between it and the inner court
  kit.box('clad', x0 - 0.08, (L1 + ARC) / 2, (z0 + z1) / 2, 0.24, ARC - L1, z1 - z0, 0, SLATE, 0.5); c.addPolygon(rect(x0 - 0.2, z0, x0 + 0.04, z1), ARC - L1, 'concrete', 'wall', L1);
  // columns, beams, the red-brown underside between them
  for (const x of [x0 + 0.5, 33, 46]) { kit.box('white', x, (L1 + 1 + ARC) / 2, z0 + 0.45, 0.9, ARC - L1 - 1, 0.9, 0, WHITE, 0.5); kit.box('polished', x, L1 + 0.5, z0 + 0.45, 0.96, 1.0, 0.96, 0, BLACK, 0.5); c.addPolygon(rect(x - 0.48, z0 - 0.03, x + 0.48, z0 + 0.93), ARC - L1, 'concrete', 'column', L1); }
  kit.box('stone', (x0 + x1) / 2, ARC + 0.45, z0 + 0.25, x1 - x0, 0.95, 0.5, 0, col('#e6e0d2')); kit.buf('stone', 39, -12).flatPoly(rect(x0, z0 + 0.4, x1, z1), ARC - 0.02, col('#5f372b'), 2, true);
  for (const x of [26.4, 33, 39.5, 46, 52.5]) kit.box('white', x, ARC - 0.22, (z0 + z1) / 2 + 0.2, 0.42, 0.45, z1 - z0 - 0.4, 0, SLATE, 0.5); kit.box('white', (x0 + x1) / 2, ARC - 0.22, z1 - 0.2, x1 - x0, 0.45, 0.36, 0, SLATE, 0.5);
  kit.box('metal', (x0 + x1) / 2, ARC + 1.98, z0 + 0.1, x1 - x0 - 4, 0.06, 0.06, 0, col('#9aa0a6')); for (let x = x0 + 2.2; x < x1 - 2; x += 1.5) kit.box('metal', x, ARC + 1.45, z0 + 0.1, 0.05, 1.05, 0.05, 0, col('#26292c')); for (const h of [1.2, 1.5, 1.75]) kit.box('metal', (x0 + x1) / 2, ARC + h, z0 + 0.1, x1 - x0 - 4, 0.025, 0.025, 0, col('#26292c'));
  for (const x of [29.7, 42.8, 49.3]) { kit.box('emissive', x, ARC - 0.05, -12.4, 0.5, 0.04, 0.5, 0, col('#ffffff')); } kit.lampPoints.push(new THREE.Vector3(29.7, ARC - 0.3, -12.4), new THREE.Vector3(46, ARC - 0.3, -12.4));
}

// ------------------------------------------------------------------------------------------------ passage from the Quad to the terrace of the east stair
/** z range of the way through the colonnade's back wall, and of the door to the terrace. */
export const PASSAGE = { way: [-19.6, -12.2] as V2, door: [-18.2, -15.7] as V2, z0: -20, z1: -10, h: 3.4 };
function passage(kit: WorldKit, art: OperaArt): void {
  const k = new OperaKit(kit, true, WORLD), c = kit.collision, L1 = GJB_L1, H = PASSAGE.h, { z0, z1 } = PASSAGE, E = (z: number) => gjbcEastX(z) + GJB_EAST.glassO, g: V2[] = [[59, z0], [E(z0), z0], [E(z1), z1], [59, z1]], decal = new GeoBuffer(), glow = new GeoBuffer(), exits = new GeoBuffer();
  const B = (key: Parameters<OperaKit['box']>[0], x0: number, x1: number, za: number, zb: number, h0: number, h1: number, cc: THREE.Color, uv = 0.5) => k.box(key, (x0 + x1) / 2, L1 + (h0 + h1) / 2, (za + zb) / 2, x1 - x0, h1 - h0, Math.abs(zb - za), 0, cc, uv), hit = (x0: number, x1: number, za: number, zb: number, h0: number, h1: number, tag = 'wall') => c.addPolygon(rect(x0, Math.min(za, zb), x1, Math.max(za, zb)), h1 - h0, 'concrete', tag, L1 + h0);
  const granite = col('#8d8b86'), pale = col('#dfdcd4'), T0 = 70.2, T1 = 72, R1 = 84, zr = -16.3;
  c.addPolygon(g, GJB_EAST.beam1 - L1 - H, 'concrete', 'bld:gjb_e3', L1 + H);
  k.b('polished').flatPoly(g, L1 + 0.008, col('#c6c2b8'), 1); k.b('plaster').flatPoly(g, L1 + H + 0.25, col('#cfccc4'), 2, true);
  for (let x = 59.3; x < E(z0); x += 0.3) { const end = x > 86.9 ? z1 - 4 : z1 - 0.1; if (x < E(z0) - 0.3) B('plaster', x, x + 0.2, z0 + 0.1, end, H, H + 0.08, OC.white); } // white slats
  // north wall: big granite panels with open joints
  B('polished', 59, E(z0), z0, z0 + 0.06, 0, H + 0.2, OC.slateDk); for (let x = 59.15; x < 86.6; x += 1.82) for (const [a, b] of [[0.12, 1.28], [1.31, 2.47], [2.5, H + 0.1]]) B('polished', x, Math.min(x + 1.79, 87), z0 + 0.06, z0 + 0.09, a, b, shade(granite, 0.9 + 0.2 * hash(x, a)));
  hit(59, E(z0), z0 - 0.1, z0 + 0.09, 0, H);
  // south wall with the amber doors of the foyer
  const d: V2 = [operaAt(O.front[0], 0)[0], operaAt(O.front[1], 0)[0]]; for (const [a, b, h0, h1] of [[59, d[0], 0, H + 0.2], [d[1], T0, 0, H + 0.2], [d[0], d[1], 2.7, H + 0.2]]) B('polished', a, b, z1 - 0.07, z1 - 0.01, h0, h1, shade(granite, 0.75));
  for (const x of [d[0] - 0.08, d[1] + 0.08]) B('wood', x - 0.08, x + 0.08, z1 - 0.16, z1, 0, 2.8, OC.amber); B('wood', d[0] - 0.16, d[1] + 0.16, z1 - 0.16, z1, 2.7, 2.85, OC.amber); B('dark', d[0] + 0.1, d[1] - 0.1, z1 - 1.7, z1 - 0.3, 0.008, 0.02, OC.slateDk);
  const wpic = (b: GeoBuffer, r: Parameters<OperaKit['pic']>[1], x: number, z: number, h: number, w: number, hh: number, nx: number, nz: number, off = 0.012) => k.pic(b, r, x, z, h, w, hh, nx, nz, off);
  wpic(decal, art.name, (d[0] + d[1]) / 2, z1 - 0.07, 3.08, 2.4, 0.36, 0, -1); wpic(decal, art.posters[0], 66.3, z1 - 0.07, 1.75, 0.95, 1.36, 0, -1, 0.03); wpic(decal, art.posters[2], 67.9, z1 - 0.07, 1.75, 0.95, 1.36, 0, -1, 0.03);
  // the wall of six screens between panes of frosted glass; store behind it
  hit(T0, T1, zr, z1, 0, H); B('plaster', T0, T1, zr, z1, 0, H + 0.2, pale); B('dark', T0 - 0.08, T0, -15.2, -11.2, 0.75, 2.5, OC.black); wpic(glow, art.tv, T0 - 0.08, -13.2, 1.625, 3.9, 1.64, -1, 0); for (const [a, b] of [[zr + 0.1, -15.3], [-11.1, z1 - 0.15]]) { B('plaster', T0 - 0.04, T0, a, b, 0.1, H, col('#c9d6d8')); B('metal', T0 - 0.06, T0, a, a + 0.05, 0, H, OC.steel); }
  B('plaster', 65.7, 66.3, -16.6, -16, 0.9, H + 0.2, OC.white); B('polished', 65.66, 66.34, -16.64, -15.96, 0, 0.9, OC.black); hit(65.66, 66.34, -16.64, -15.96, 0, H, 'column');
  // the waiting room: glazed front with an open door, benches, cream back wall
  const gz = zr, dz: V2 = [76.2, 78.4]; for (const [a, b] of [[T1, dz[0]], [dz[1], R1]] as V2[]) { k.glass.wallQuad([a, gz], [b, gz], L1 + 0.1, L1 + H); hit(a, b, gz - 0.06, gz + 0.06, 0, H, 'glazing'); B('metal', a, b, gz - 0.05, gz + 0.05, 0, 0.1, FACE.FRAME); for (let x = a; x <= b + 0.01; x += (b - a) / Math.round((b - a) / 1.4)) B('metal', x - 0.03, x + 0.03, gz - 0.05, gz + 0.05, 0, H, FACE.FRAME); B('metal', a, b, gz - 0.04, gz + 0.04, 2.3, 2.36, FACE.FRAME); } B('metal', dz[0], dz[1], gz - 0.05, gz + 0.05, 2.3, 2.4, FACE.FRAME);
  k.glass.wallQuad([R1, gz], [R1, z1 - 0.2], L1 + 0.1, L1 + H); hit(R1 - 0.06, R1 + 0.06, gz, z1, 0, H, 'glazing'); for (let z = gz; z < z1; z += 1.5) B('metal', R1 - 0.05, R1 + 0.05, z, z + 0.06, 0, H, FACE.FRAME);
  B('plaster', T1, E(z1) - 0.1, z1 - 0.14, z1 - 0.02, 0, H + 0.2, P.wall); hit(T0, E(z1), z1 - 0.14, z1, 0, H); B('plaster', T1, T1 + 0.05, gz, z1, 0, H + 0.2, P.wall); wpic(decal, art.law, 75, gz - 0.06, 1.75, 0.9, 0.23, 0, -1, 0.02); wpic(decal, art.notice, 82, z1 - 0.14, 1.7, 0.5, 0.56, 0, -1);
  for (const [x, z, r] of [[74.2, -11.0, 0], [77.3, -11.0, 0], [80.6, -11.0, 0], [74.2, -13.6, 0], [81.4, -13.6, 0]]) { const q = k.piece(x, z, 0, r); for (const o of [-0.58, 0, 0.58]) { q('metal', o, 0.42, 0, 0.52, 0.03, 0.46, OC.steel); q('metal', o, 0.68, -0.22, 0.52, 0.42, 0.03, OC.steel); } q('metal', 0, 0.36, 0, 1.7, 0.05, 0.06, OC.rail); for (const o of [-0.75, 0.75]) { q('metal', o, 0.18, 0, 0.05, 0.36, 0.05, OC.rail); q('metal', o, 0.02, 0, 0.06, 0.04, 0.5, OC.rail); } hit(x - 0.9, x + 0.9, z - 0.26, z + 0.28, 0, 0.5, 'prop'); }
  for (const [x, z] of [[60.0, -19.3], [69.6, -16.9], [85.3, -19.3], [85.4, -11.2], [72.8, -10.9]]) palm(k, x, z);
  B('dark', 84.9, 86.7, -17.8, -16.1, 0.008, 0.02, OC.slateDk); wpic(exits, art.exit, 86.9, (PASSAGE.door[0] + PASSAGE.door[1]) / 2, 2.85, 0.56, 0.235, -1, 0); wpic(exits, art.exit, 59.06, -15.9, 3.15, 0.56, 0.235, 1, 0);
  const lamp = (x: number, z: number) => k.flight(x, L1 + H - 0.012, z, 1.2, 0.18); for (let x = 61; x < 86; x += 3.1) lamp(x, -18.2); for (const x of [61.5, 64.6, 67.7]) lamp(x, -13); for (const x of [75, 78.5, 82]) lamp(x, -12.6); lamp(85.6, -13);
  const extra = (b: GeoBuffer, m: THREE.Material, name: string) => { if (!b.vertexCount) return; const q = new THREE.Mesh(b.toGeometry(), m); q.name = name; q.matrixAutoUpdate = false; q.updateMatrix(); q.castShadow = false; k.extras.push(q); }, off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  extra(decal, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.7, ...off }), 'opera:passage decal'); extra(glow, mainsPowered(new THREE.MeshBasicMaterial({ map: art.map, ...off })), 'opera:passage screens signs'); extra(exits, new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), 'opera:passage exit signs');
  const far = new THREE.Group(); { const b = new GeoBuffer({ color: true }); b.box(59.4, L1 + 1.6, -15.9, 0.05, 3.2, 7.4, 0, col('#3a3936')); const m = new THREE.Mesh(b.toGeometry(), kit.material('dark')); m.name = 'opera:passage far decal'; far.add(m); }
  const group = k.build('opera:passage', [72, -15], 1e4, far), near = group.levels[0].object;
  const gap = new THREE.Box3(new THREE.Vector3(58.9, L1, PASSAGE.way[0]), new THREE.Vector3(59.1, L1 + 3.3, PASSAGE.way[1])), out = new THREE.Box3(new THREE.Vector3(86.8, L1, PASSAGE.door[0]), new THREE.Vector3(87.6, L1 + 2.7, PASSAGE.door[1]));
  group.update = (camera: THREE.Camera) => {
    const [x, y, z] = eye(camera), v = (x >= 58.8 && x < 87.6 && z > z0 - 0.2 && z < z1 + 0.2 && y > L1 - 0.5 && y < 12) || (x < 59 && x > 14 && z > -62 && z < -10 && y > 5.5 && y < 20 && sees(camera, gap)) || (x > 57 && x < 67 && z >= z1 && z < 12 && y > 5.5 && y < 11 && sees(camera, DOOR_E)) || (x > 87.2 && x < 112 && y > 1 && y < 20 && (x - 87.2) > 0.1 * Math.abs(z + 17) && sees(camera, out));
    near.visible = v; far.visible = !v;
  };
}
