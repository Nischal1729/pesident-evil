import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, SignAtlas, type WorldKit } from '../kit';
import { GJB_GYM, type V2 } from '../layout';
import { mainsPowered, worldUniforms } from '../materials';
import { drawSignsGym, type SignsGym } from '../signsGym';
import { barbell, bench, benchPress, bumperRow, cableTower, crossTrainer, dumbbellRack, dumbbellTower, GRASS, GSIGN, gymMaterials, kettlebell, legPress, PERF, plateTree, powerRack, pressMachine, Q, Rig, rollerBench, rowBench, rower, RUB, sled, spinBike, stackMachine, treadmill, type P3 } from './gymkit';
import { pipe } from './seats';
import { block, shutDoor, U } from './undercroft';
import { carve, GroupKit, rect, stairSlope } from './util';

/**
 * The GYM (plan: GJB_GYM in layout.ts): two storeys under the admission hall, looked into from the foyer of the sports hall through a row of
 * windows. Behind them two openings with a stair in each, their foot towards the middle, big wall pictures on the block between them; the
 * upper floor with treadmills before mirrors, a strip of turf, cross-trainers and bikes; below the desk before a navy wall, free weights
 * and plate-loaded machines. Navy ceilings with lines of light, terracotta over the openings, orange and white columns, rubber tiles.
 * Sources: gjb_tour 9:18–10:11 (walked through), ZyeL 17:03–17:21 (from the foyer), SmHn 17:46 (orange columns behind the stands); owner: G−1.
 * Ours: size and the west wing (the real one is larger), which machine stands where, lockers under the west landing.
 */
const M = GJB_GYM, Y = M.y, L = M.lo, S = M.slab, [X0, X1] = M.x, [ZN, ZS] = M.z, [WX, WZ] = M.wing, [CX0, CZ, CX1] = M.core, E = M.edge, [[A0, A1], [B0, B1]] = M.land, LZ = M.landZ, [D0, D1] = M.door, [SZ0, SZ1] = M.stair.z, RUN = M.stair.run, N = M.stair.n;
const CEIL = -0.14, LOWC = Y - S - 0.05, TILE = 0.014, ZM = (SZ0 + SZ1) / 2;
/** [x, z, half its side, upper colour, lower colour, pattern: 0…1 slogan, 2…4 word] */
const COLS: [number, number, number, THREE.Color, THREE.Color, number][] = [
  [20.95, -100.05, 0.42, Q.ORANGE, Q.SLATE, 1], [55.05, -100.05, 0.42, Q.ORANGE, Q.SLATE, 0], [34.72, -100.85, 0.32, Q.WHITE, Q.SLATE, -1], [46.28, -100.85, 0.32, Q.WHITE, Q.SLATE, -1],
  [11, -103.9, 0.44, Q.ORANGE, Q.ORANGE, 1], [16.2, -103.9, 0.44, Q.ORANGE, Q.ORANGE, 0], [22, -103.9, 0.3, Q.WHITE, Q.WHITE, 2], [28, -103.9, 0.3, Q.WHITE, Q.WHITE, 4], [33.4, -103.9, 0.44, Q.ORANGE, Q.ORANGE, 1], [51, -103.9, 0.44, Q.ORANGE, Q.ORANGE, 0], [13.2, -97, 0.44, Q.ORANGE, Q.ORANGE, 1], [13.2, -92, 0.3, Q.WHITE, Q.WHITE, 3],
];
/** the upper floor without the landings, the landings, the two openings */
const UPPER = [[X0, ZN, CX0, E], [CX0, ZN, CX1, CZ], [CX1, ZN, X1, E], [X0, E, WX, WZ]] as [number, number, number, number][];
const LANDS = [[A0, E, A1, LZ], [B0, E, B1, LZ]] as [number, number, number, number][];

/** North wall: mirrors [x0, x1] west and east on both floors, [bottom, top] over each; west wall of the upper floor: z from, to. */
const MIRR: V2[] = [[11.4, 34.8], [46.2, 54.9]], MH = (y: number): V2 => [y + 0.34, y + 2.1], WMIR: V2 = [-103.2, -89.2];

export function buildGym(kit: WorldKit, pen: WorldKit, gg: GroupKit): void {
  gymMaterials(kit);
  const atlas = new SignAtlas(2048, 1200), S = drawSignsGym(atlas); atlas.pack();
  const tex = new THREE.CanvasTexture(atlas.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; kit.mats.set(GSIGN, new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, transparent: true, depthWrite: false, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  solids(kit);
  front(pen, gg);
  const g = new GroupKit(kit), p = g.pen();
  walls(p, g); ceilings(p, g); floors(g); openings(p, g, S); columns(p, g, S); lower(p, g, kit, S); upper(p, g, kit, S);
  for (const x of [9, 15.5, 22, 28.5]) { kit.lampPoints.push(new THREE.Vector3(x, Y + 2.5, -104.4), new THREE.Vector3(x, L + 2.35, -104)); }
  for (const [x, z] of [[9.5, -97], [16.5, -92], [28, -98.4], [33, -98.4], [40.5, -105.4], [48.5, -104.5], [53.3, -102], [48.5, -98.4]]) kit.lampPoints.push(new THREE.Vector3(x, Y + 2.5, z));
  for (const [x, z] of [[9.5, -96], [16.5, -92], [33, -99], [40.5, -99], [40.5, -104], [48.5, -104], [53, -100]]) kit.lampPoints.push(new THREE.Vector3(x, L + 2.35, z));
  const far = distant(kit), M1 = reflections(kit, machinesUp, ['z', 'x']), M0 = reflections(kit, machinesLow, ['z']); // (each floor's mirrors can only be seen from that floor)
  const lod = g.build('interior:gjb_gym', [30, -98], 1e9, far, (cam) => {
    const up = cam.y > Y; for (const o of M1) o.visible = up && (o.name.endsWith('z') || cam.x < 26); for (const o of M0) o.visible = !up;
    far.visible = cam.y < 6 && cam.x > 18 && cam.x < 90 && cam.z < -14; return cam.y < 0.2 && cam.x > 4 && cam.x < 58 && cam.z > -109 && cam.z < -62;
  });
  lod.levels[0].object.add(...M1, ...M0);
}

// ------------------------------------------------------------------------------------------------ what is solid
function solids(kit: WorldKit): void {
  const c = kit.collision, w = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, tag = 'wall') => c.addPolygon(rect(x0, z0, x1, z1), y1 - y0, 'concrete', tag, y0);
  for (const r of [...UPPER, [A0, E, A1, ZS], [B0, E, B1, ZS], [CX0, CZ, CX1, ZS]]) w(r[0], r[1], r[2], r[3], Y - S, Y, 'slab');
  // outer walls; the south wall of the lower floor ends at the foyer's floor
  w(X0 - 0.3, ZN - 0.3, X1 + 0.3, ZN, L, 0); w(X0 - 0.3, ZN - 0.3, X0, WZ + 0.3, L, 0); w(X0 - 0.3, WZ, WX + 0.3, WZ + 0.3, L, 0); w(WX, ZS, WX + 0.3, WZ + 0.3, L, Y); w(WX - 0.2, -97.4, WX, WZ + 0.3, Y, 0); w(WX, ZS, X1 + 0.3, ZS + 0.3, L, Y); w(X1, ZN - 0.3, X1 + 0.3, LZ + 0.3, L, 0);
  w(A0 - 0.2, LZ, A1 + 0.3, LZ + 0.3, Y, 0); w(B0 - 0.3, LZ, B1 + 0.3, LZ + 0.3, Y, 0);
  // the block under the red wall's stairs: closed towards the gym, and under those stairs
  w(CX0, CZ, CX1, CZ + 0.3, Y, 0); for (const [x0, x1] of [[35.4, 37.6], [43.4, 45.6]]) w(x0, CZ + 0.3, x1, -101, Y, -1.05);
  // the foyer's end walls round the way in
  for (const x of [A1, B0 - 0.3]) { w(x, ZS, x + 0.3, D0, Y, 0); w(x, D0, x + 0.3, D1, Y + 2.4, 0); }
  // stairs, rails beside them and round the openings
  for (const [foot, head] of [[A1 + RUN, A1], [B0 - RUN, B0]]) {
    stairSlope(c, rect(Math.min(foot, head), SZ0, Math.max(foot, head), SZ1), [foot, ZM], [head, ZM], L, Y, N);
    for (let k = 0; k < 6; k++) { const q = (i: number) => foot + ((head - foot) * i) / 6, y = L + ((Y - L) * k) / 6; w(Math.min(q(k), q(k + 1)), SZ0 - 0.06, Math.max(q(k), q(k + 1)), SZ0 + 0.04, y, y + 1.05 + (Y - L) / 6, 'parapet'); }
    w(head - 0.05, E, head + 0.05, SZ0, Y, Y + 1.1, 'parapet');
  }
  w(A1, E - 0.05, CX0, E + 0.05, Y, Y + 1.1, 'parapet'); w(CX1, E - 0.05, B0, E + 0.05, Y, Y + 1.1, 'parapet');
  for (const [x, z, h] of COLS) w(x - h, z - h, x + h, z + h, L, 0, 'column');
}

// ------------------------------------------------------------------------------------------------ windows and doors to the foyer
const PI_2 = Math.PI / 2;
/** A door leaf off its hinges: centre, the way it faces, how far it leans back from upright. */
function leaf(g: GroupKit, [x, y, z]: P3, a: number, lean: number, c: THREE.Color): void {
  const R = new Rig(g, x, z, y, a), cs = Math.cos(lean), sn = Math.sin(lean), q = (f: number, h: number): V2 => [f * cs + h * sn, h * cs - f * sn]; R.cut('paint', [q(-0.022, -1.13), q(0.022, -1.13), q(0.022, 1.13), q(-0.022, 1.13)], -0.48, 0.48, c, 0.004); R.cut('dark', [q(-0.025, -0.1), q(0.025, -0.1), q(0.025, 0.85), q(-0.025, 0.85)], 0.16, 0.28, U.BLACK, 0.001); R.tube([[...q(0.022, -0.1), -0.38], [...q(0.07, -0.1), -0.38], [...q(0.07, -0.1), -0.27]].map(([f, h, s]) => [f, s, h] as P3), 0.01, Q.CHROME, 0, 6);
}
/** The foyer's north wall: pale piers with fine courses, deep white reveals, big panes; the steel frames of the two doors at its ends. */
function front(kit: WorldKit, g: GroupKit): void {
  const PIER = col('#c8bdae'), REV = col('#eceae4'), sill = Y + M.win.sill, head = Y + M.win.head, z0 = ZS, z1 = ZS + 0.3, zc = (z0 + z1) / 2;
  for (const [a, b] of [[A1, CX0], [CX1, B0]]) {
    const W = M.win.x.filter(([p]) => p > a && p < b), cuts = [a, ...W.flat(), b];
    for (let i = 0; i < cuts.length; i += 2) { const [p, q] = [cuts[i], cuts[i + 1]]; block(kit, 'white', p, z0, q, z1, Y, 0, PIER); for (let y = Y + 0.42; y < -0.1; y += 0.22) kit.box('dark', (p + q) / 2, y, z1 + 0.001, q - p, 0.008, 0.006, 0, col('#94897b')); }
    for (const [p, q] of W) {
      block(kit, 'white', p, z0, q, z1, Y, sill, PIER); block(kit, 'white', p, z0, q, z1, head, 0, PIER); kit.collision.addPolygon(rect(p, zc - 0.03, q, zc + 0.03), head - sill, 'metal', 'glazing', sill); g.pane([p, zc], [q, zc], sill, head);
      for (const x of [p + 0.035, q - 0.035]) kit.box('paint', x, (sill + head) / 2, zc, 0.07, head - sill, 0.36, 0, REV); for (const y of [sill + 0.03, head - 0.03]) kit.box('paint', (p + q) / 2, y, zc, q - p, 0.06, 0.38, 0, REV); // (reveals stand a little proud of both faces)
    }
    kit.box('granite', (a + b) / 2, Y + 0.16, z1 + 0.012, b - a, 0.32, 0.024, 0, U.SPECK, 0.5);
  }
  // the ends of the foyer: wall over and beside the door, a lilac-grey steel frame, leaves pushed open onto the landing
  const LIL = col('#8b8a94'), LEAF = col('#e4e1d9');
  for (const [x, s] of [[A1, -1], [B0 - 0.3, 1]]) {
    const xm = x + 0.15, lx = s < 0 ? x : x + 0.3; // lx: the landing's side of the wall
    block(kit, 'white', x, ZS, x + 0.3, D0, Y, 0, U.WHITE, false); block(kit, 'white', x, D0, x + 0.3, D1, Y + 2.4, 0, U.WHITE, false);
    for (const z of [D0 - 0.01, D1 + 0.01]) kit.box('metal', xm, Y + 1.2, z, 0.36, 2.4, 0.08, 0, LIL); kit.box('metal', xm, Y + 2.38, (D0 + D1) / 2, 0.36, 0.08, D1 - D0, 0, LIL); kit.box('polished', xm, Y + 0.012, (D0 + D1) / 2, 0.3, 0.024, D1 - D0, 0, U.DARK);
    for (const z of [D1 + 0.07]) { // (the other leaf of each is off its hinges: see below)
      const c = lx + s * 0.5; kit.box('paint', c, Y + 1.17, z, 0.96, 2.28, 0.045, 0, LEAF); kit.box('dark', c + s * 0.22, Y + 1.45, z, 0.12, 0.95, 0.052, 0, U.BLACK);
      for (const e of [-1, 1]) { pipe(g.b('metal'), [[c + s * 0.38, Y + 1.02, z + e * 0.02], [c + s * 0.38, Y + 1.02, z + e * 0.07], [c + s * 0.27, Y + 1.02, z + e * 0.075]], 0.01, Q.CHROME, 6); }
      kit.collision.addPolygon(rect(Math.min(lx, lx + s * 0.98), z - 0.03, Math.max(lx, lx + s * 0.98), z + 0.03), 2.3, 'wood', 'door', Y);
    }
    leaf(g, s < 0 ? [22.3, Y + 0.05, -94.9] : [B1 - 0.42, Y + 1.12, -95.9], s < 0 ? 0.35 : PI_2, s < 0 ? PI_2 : 0.24, LEAF);
    // the face reader on the jamb
    const fz = D1 + 0.16, fx = s < 0 ? x + 0.3 : x; g.box('dark', fx - s * 0.03, Y + 1.45, fz, 0.035, 0.3, 0.12, 0, U.BLACK); g.light(fx - s * 0.05, Y + 1.47, fz, 0.006, 0.17, 0.085);
    kit.box('white', lx + s * 0.005, Y / 2, (LZ + D1 + 0.1) / 2, 0.01, -Y, LZ - D1 - 0.1, 0, Q.WHITE, 0.5);
  }
}

// ------------------------------------------------------------------------------------------------ walls, ceilings, floors
function walls(p: WorldKit, g: GroupKit): void {
  const W = g.b('white'), q = (a: V2, b: V2, y0: number, y1: number, c = Q.WHITE, foot = true) => {
    W.wallQuad(a, b, y0, y1, c, 0.5); if (!foot) return; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, o: V2[] = [[a[0] + nx * 0.01, a[1] + nz * 0.01], [b[0] + nx * 0.01, b[1] + nz * 0.01]]; p.segBox('paint', o[0], o[1], y0, y0 + 0.13, 0.03, Q.SKIRT);
  };
  for (const [y0, y1] of [[L, LOWC], [Y, CEIL]]) {
    const [m0, m1] = MH(y0), cuts = [X0, ...MIRR.flat(), X1]; for (let i = 0; i < cuts.length; i += 2) q([cuts[i], ZN], [cuts[i + 1], ZN], y0, y1); for (const [a, b] of MIRR) { q([a, ZN], [b, ZN], y0, m0); q([a, ZN], [b, ZN], m1, y1, Q.WHITE, false); mirror(g, [a, ZN], [b, ZN], m0, m1); }
    if (y0 === Y) { q([X0, WZ], [X0, WMIR[1]], y0, y1); q([X0, WMIR[0]], [X0, ZN], y0, y1); q([X0, WMIR[1]], [X0, WMIR[0]], y0, m0); q([X0, WMIR[1]], [X0, WMIR[0]], m1, y1, Q.WHITE, false); mirror(g, [X0, WMIR[1]], [X0, WMIR[0]], m0, m1); } else q([X0, WZ], [X0, ZN], y0, y1);
    q([WX, WZ], [X0, WZ], y0, y1, y0 === L ? col('#2a2b30') : Q.WHITE);
  }
  q([X1, ZN], [X1, ZS], L, LOWC); q([X1, ZS], [WX, ZS], L, LOWC); q([WX, ZS], [WX, WZ], L, LOWC);
  q([X1, ZN], [X1, LZ], Y, CEIL); q([WX - 0.2, -97.4], [WX - 0.2, WZ], Y, CEIL); q([WX, LZ], [WX, -97.4], Y, CEIL); p.box('white', WX - 0.1, (Y + CEIL) / 2, -97.4, 0.2, CEIL - Y, 0.01, 0, Q.WHITE);
  q([A1, LZ], [A0, LZ], Y, CEIL); q([B1, LZ], [B0, LZ], Y, CEIL);
  // the block in the middle: its sides towards the upper floor, pictures over a ledge towards the openings
  q([CX1, CZ], [CX0, CZ], Y, CEIL); q([CX0, CZ], [CX0, E], Y, CEIL); q([CX1, E], [CX1, CZ], Y, CEIL);
  // inner side of the window wall: white under and between the panes (the piers are the foyer's)
  for (const [a, b] of [[A1, CX0], [CX1, B0]]) { const w = M.win.x.filter(([x]) => x > a && x < b), cuts = [a, ...w.flat(), b], z = ZS - 0.012; for (let i = 0; i < cuts.length; i += 2) W.wallQuad([cuts[i + 1], z], [cuts[i], z], LOWC, CEIL, Q.WHITE, 0.5); for (const [x, y] of w) { W.wallQuad([y, z], [x, z], LOWC, Y + M.win.sill, Q.WHITE, 0.5); W.wallQuad([y, z], [x, z], Y + M.win.head, CEIL, Q.WHITE, 0.5); } }
}

function ceilings(p: WorldKit, g: GroupKit): void {
  const D = g.b('dark'), seam = (x0: number, z0: number, x1: number, z1: number, y: number, c: THREE.Color) => p.box('metal', (x0 + x1) / 2, y - 0.012, (z0 + z1) / 2, Math.max(0.03, x1 - x0), 0.024, Math.max(0.03, z1 - z0), 0, c);
  const led = (x: number, z: number, y: number, l = 1.7) => { g.box('metal', x, y - 0.03, z, 0.09, 0.05, l + 0.03, 0, Q.NAVY); g.light(x, y - 0.06, z, 0.062, 0.02, l); };
  const free = (x: number, z: number, h: number) => !COLS.some((c) => Math.abs(c[0] - x) < c[2] + 0.1 && Math.abs(c[1] - z) < c[2] + h);
  // panels of fine perforated sheet, dark blue, in a grid of slender rails; lines of light run north–south, every other one a little further on
  const field = (r: readonly [number, number, number, number], y: number, c: THREE.Color, rail: THREE.Color, step = 1.9) => {
    D.flatPoly(rect(...r), y, c, 1, true); const [x0, z0, x1, z1] = r;
    for (let x = Math.ceil(x0 / 2.4) * 2.4; x < x1; x += 2.4) seam(x - 0.02, z0, x + 0.02, z1, y, rail); for (let z = Math.ceil(z0 / 1.2) * 1.2; z < z1; z += 1.2) seam(x0, z - 0.012, x1, z + 0.012, y, rail);
    let i = 0; for (let x = Math.ceil((x0 + 0.5) / step) * step; x < x1 - 0.3; x += step, i++) for (let z = z0 + 1.15 + (i % 2) * 0.5; z < z1 - 0.9; z += 2.25) if (free(x, z, 0.9) && ((i * 5 + Math.round(z * 3)) % 9)) led(x, z, y);
  };
  for (const r of UPPER) field(r, CEIL, col('#191c25'), col('#3a3436'));
  for (const r of [[X0, ZN, X1, E], [X0, E, WX, WZ], [A0, E, A1, ZS], [B0, E, B1, ZS], [CX0, E, CX1, ZS]] as const) field(r, LOWC, col('#15171d'), col('#24262c'), 2.3);
  // terracotta over the openings and the landings, two lines of light end to end
  for (const r of [[A0, E, CX0, ZS], [A0, ZS, A1, LZ], [CX1, E, B1, ZS], [B0, ZS, B1, LZ]] as const) { g.b('paint').flatPoly(rect(...r), CEIL - 0.06, Q.TERRA, 1, true); for (let x = Math.ceil(r[0] / 1.9) * 1.9; x < r[2] - 0.2; x += 1.9) { if (r[3] === ZS) for (const z of [-99.4, -97.5]) led(x, z, CEIL - 0.06, 1.75); else led(x, (r[1] + r[3]) / 2 + 0.2, CEIL - 0.06, 1.9); } for (let z = r[1] + 1.95; z < r[3] - 0.5; z += 1.95) seam(r[0], z - 0.02, r[2], z + 0.02, CEIL - 0.06, col('#3a2a26')); }
  for (const [a, b] of [[A0, CX0], [CX1, B1]]) p.box('paint', (a + b) / 2, CEIL - 0.12, E, b - a, 0.3, 0.16, 0, Q.NAVY);
  // air ducts along the north wall, flanged every 1.5 m, with grilles; sprinkler pipe
  for (const [y, r] of [[CEIL - 0.42, 0.29], [LOWC - 0.36, 0.25]]) { pipe(g.b('paint'), [[X0 + 0.01, y, ZN + 0.36], [X1 - 0.01, y, ZN + 0.36]], r, Q.NAVY_LT, 16); for (let x = X0 + 1; x < X1; x += 1.5) { const R = new Rig(g, x, ZN + 0.36, y, 0); R.turn('paint', [0, 0, 0], 'f', [[r - 0.005, -0.02], [r + 0.018, -0.016], [r + 0.018, 0.016], [r - 0.005, 0.02]], Q.NAVY_LT, 16); } for (let x = X0 + 2.5; x < X1 - 1; x += 4.5) for (let k = 0; k < 4; k++) g.box('dark', x, y - r * 0.45 + k * 0.035, ZN + 0.36 + Math.sqrt(Math.max(0, r * r - (r * 0.45 - k * 0.035) ** 2)) + 0.002, 0.8, 0.012, 0.02, 0, Q.BLACK); }
  // the same along the west wing's outer wall, boxed in
  for (const [y, h] of [[CEIL, 0.62], [LOWC, 0.5]]) { p.box('paint', X0 + 0.28, y - h / 2, (ZN + 0.66 + WZ) / 2, 0.56, h, WZ - ZN - 0.66, 0, Q.NAVY_LT); for (let z = ZN + 2.4; z < WZ - 1; z += 3.2) for (let k = 0; k < 3; k++) g.box('dark', X0 + 0.563, y - h * 0.62 + k * 0.05, z, 0.008, 0.016, 1.0, 0, Q.BLACK); }
  for (const [y, z] of [[CEIL - 0.05, -101.2], [LOWC - 0.05, -102.9]]) pipe(g.b('metal'), [[X0, y, z], [CX0 - 0.02, y, z]], 0.02, col('#8c2c22'), 6);
}

function floors(g: GroupKit): void {
  const F = g.fb(RUB), T = g.fb('terrazzo'), lay = (r: readonly number[], y: number, red: [number, number, number, number][]) => {
    for (const q of carve(r, red)) F.flatPoly(rect(...q), y + TILE, Q.RUBBER, 2); for (const d of red) { const q = [Math.max(r[0], d[0]), Math.max(r[1], d[1]), Math.min(r[2], d[2]), Math.min(r[3], d[3])] as const; if (q[2] > q[0] && q[3] > q[1]) F.flatPoly(rect(...q), y + TILE, Q.RUBBER_RED, 2); }
  };
  for (const [r, y] of [[[X0, ZN, X1, E], Y], [[X0, E, WX, WZ], Y], [[X0, ZN, X1, ZS], L], [[X0, ZS, WX, WZ], L]] as [[number, number, number, number], number][]) g.b('dark').flatPoly(rect(...r), y + 0.002, Q.SKIRT); // (no light through the joints)
  for (const r of UPPER) lay(r, Y, [[18, -103, 27, E], [6, -94, 12, -88]]);
  for (const r of LANDS) T.flatPoly(rect(...r), Y + TILE + 0.001, Q.STONE, 2);
  // below: rubber, and polished granite from stair to stair, out to the desk
  const hall: [number, number, number, number] = [A1 + RUN, -101.5, B0 - RUN, ZS];
  for (const r of [...carve([X0, ZN, X1, ZS], [hall]), [X0, ZS, WX, WZ]]) lay(r, L, [[19, -105.5, 27, -101], [6, -93, 20.4, -88]]);
  T.flatPoly(rect(...hall), L + TILE + 0.001, Q.STONE, 2); for (const [a, b] of [[hall[0] - 0.02, hall[0] + 0.45], [hall[2] - 0.45, hall[2] + 0.02]]) g.fb('polished').flatPoly(rect(a, SZ0, b, SZ1), L + TILE + 0.003, Q.BLACK, 1); // (black strip before the first step)
  g.fb(GRASS).flatPoly(rect(8, -102.35, 33.4, -101.35), Y + 0.03, Q.TURF, 1); for (const z of [-102.35, -101.35]) g.box('paint', 20.7, Y + 0.02, z, 25.4, 0.02, 0.01, 0, col('#4d7a2c'));
  for (const [x, z, y, w, d] of [[A1 - 1.1, -95, Y, 1.5, 1.7], [B0 + 1.1, -95, Y, 1.5, 1.7], [A1 + RUN + 0.8, ZM, L, 1.0, 2.0], [B0 - RUN - 0.8, ZM, L, 1.0, 2.0], [23.0, -99.9, Y, 1.8, 0.7]]) g.box('paint', x, y + TILE + 0.006, z, w, 0.012, d, 0, col('#2b2a2c'));
}

// ------------------------------------------------------------------------------------------------ the openings with their stairs
/** Balustrade of perforated sheet between slim posts, a handrail on brackets; a, b are its feet. */
function balustrade(g: GroupKit, a: P3, b: P3, rail: [number, number] | null): void {
  const Lh = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(Lh / 1.15)), at = (t: number, h: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t], F = g.b('metal'), P = g.b(PERF), nx = -(b[2] - a[2]) / Lh, nz = (b[0] - a[0]) / Lh;
  for (let i = 0; i <= n; i++) F.beam(at(i / n, 0), at(i / n, 1.08), 0.045, 0.045, Q.FRAME);
  F.beam(at(0, 1.08), at(1, 1.08), 0.05, 0.035, Q.FRAME); F.beam(at(0, 0.1), at(1, 0.1), 0.035, 0.03, Q.FRAME);
  const id = ([[0, 0.1], [1, 0.1], [1, 1.07], [0, 1.07]] as V2[]).map(([t, h]) => P.vert(...at(t, h), nx, 0, nz, (t * Lh) / 0.06, h / 0.06, col('#1f2023'))); P.quad(id[0], id[1], id[2], id[3]);
  if (rail) { const o = (q: P3): P3 => [q[0] + rail[0] * 0.09, q[1], q[2] + rail[1] * 0.09]; pipe(F, [o(at(0, 0.9)), o(at(1, 0.9))], 0.024, Q.FRAME, 8); for (let i = 0; i <= n; i++) pipe(F, [at(i / n, 0.82), o(at(i / n, 0.84)), o(at(i / n, 0.9))], 0.008, Q.FRAME, 5); }
}
function openings(p: WorldKit, g: GroupKit, S: SignsGym | null): void {
  for (const [foot, head, s] of [[A1 + RUN, A1, 1], [B0 - RUN, B0, -1]]) { // s: the way down
    // granite treads a little over dark risers, between black side strips
    const r = (Y - L) / N, d = RUN / N, za = SZ0 + 0.13, zb = SZ1 - 0.1; for (let k = 0; k < N; k++) {
      const x = foot - s * (k + 0.5) * d, y = L + (k + 1) * r; p.box('polished', x, (L + y - 0.03) / 2, ZM, d, y - 0.03 - L, SZ1 - SZ0, 0, col('#1f1e20')); p.box('terrazzo', x + s * 0.012, y - 0.015, (za + zb) / 2, d + 0.024, 0.03, zb - za, 0, Q.STONE); }
    const R = new Rig(g, foot, 0, L, s > 0 ? Math.PI : 0), q = s > 0 ? -1 : 1; for (const [z0, z1] of [[SZ0 - 0.06, za], [zb, SZ1]]) R.cut('polished', [[-0.04, 0], [RUN, 0], [RUN, Y - L + 0.05], [RUN - 0.06, Y - L + 0.05], [-0.04, r + 0.03]], Math.min(q * z0, q * z1), Math.max(q * z0, q * z1), col('#232225'), 0.008);
    balustrade(g, [foot, L + r * 0.5, SZ0], [head, Y, SZ0], [0, 1]); pipe(g.b('metal'), [[foot, L + 0.95, SZ1 - 0.07], [head, Y + 0.9, SZ1 - 0.07], [head - s * 0.35, Y + 0.9, SZ1 - 0.07]], 0.024, Q.FRAME, 8);
    // edge of the upper floor: white band, black granite kerb, balustrade
    p.box('white', head + s * 0.02, Y - 0.24, (E + SZ0) / 2, 0.1, 0.5, SZ0 - E, 0, Q.WHITE); p.box('polished', head - s * 0.06, Y + 0.08, (E + SZ0) / 2, 0.16, 0.16, SZ0 - E + 0.1, 0, Q.SKIRT); balustrade(g, [head, Y + 0.14, E], [head, Y + 0.14, SZ0], [-s, 0]);
    // the landing's edge beside the head of the stair, and the closed side under it
    const e = s > 0 ? CX0 : CX1, x0 = Math.min(head, e), x1 = Math.max(head, e), xm = (x0 + x1) / 2;
    p.box('white', xm, Y - 0.24, E + 0.02, x1 - x0, 0.5, 0.1, 0, Q.WHITE); p.box('polished', xm, Y + 0.08, E - 0.06, x1 - x0, 0.16, 0.16, 0, Q.SKIRT); balustrade(g, [x0, Y + 0.14, E], [x1, Y + 0.14, E], null);
    p.box('white', head - s * 0.01, (L + Y) / 2 - 0.1, ZM, 0.02, Y - L - 0.2, SZ1 - SZ0, 0, Q.WHITE, 0.5);
    // ledge and picture on the block in the middle
    p.box('white', e - s * 0.14, Y - 0.06, (E + ZS) / 2, 0.28, 0.88, ZS - E, 0, Q.WHITE); p.box('granite', e - s * 0.15, Y + 0.4, (E + ZS) / 2, 0.34, 0.05, ZS - E, 0, U.SPECK, 0.5);
    if (S) sign(g, s > 0 ? S.words : S.quote, e - s * 0.012, Y + 0.43 + 1.27, (E + ZS) / 2, ZS - E - 0.02, 2.53, -s, 0);
    p.box('dark', e - s * 0.004, (Y + 0.4 + CEIL) / 2, (E + ZS) / 2, 0.01, CEIL - Y - 0.4, ZS - E, 0, col('#17171a'));
  }
}

function columns(p: WorldKit, g: GroupKit, S: SignsGym | null): void {
  for (const [x, z, h, cu, cl, k] of COLS) {
    for (const [y0, y1, c] of [[Y, CEIL, cu], [L, LOWC, cl]] as [number, number, THREE.Color][]) {
      const B = p.buf('paint', x, z), r = 0.03; B.box(x, (y0 + y1) / 2, z, 2 * h - 2 * r, y1 - y0, 2 * h, 0, c, 0.5); B.box(x, (y0 + y1) / 2, z, 2 * h, y1 - y0, 2 * h - 2 * r, 0, c, 0.5); // (corners rounded by a third of an arc)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) corner(B, x + sx * (h - r), z + sz * (h - r), r, Math.atan2(sz, sx), y0, y1, c);
      p.box('paint', x, y0 + 0.07, z, 2 * h + 0.03, 0.14, 2 * h + 0.03, 0, Q.SKIRT);
    }
    for (const y of [Y, L]) {
      if (!S || k < 0 || (y === L && cl === Q.SLATE)) continue;
      if (k < 2) { const q = y === Y ? k : 1 - k; for (const s of [-1, 1]) sign(g, S.slogans[q], x, y + 1.72, z + s * (h + 0.006), 0.66, 1.126, 0, s); sign(g, S.slogans[1 - q], x + h + 0.006, y + 1.72, z, 0.66, 1.126, 1, 0); }
      else for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0]]) sign(g, S.virtues[(k - 2 + (y === L ? 1 : 0)) % 3], x + nx * (h + 0.006), y + 1.3, z + nz * (h + 0.006), 0.52, 1.625, nx, nz);
    }
  }
}
function corner(B: GeoBuffer, x: number, z: number, r: number, a: number, y0: number, y1: number, c: THREE.Color): void {
  const n = 4, id: number[] = []; for (let i = 0; i <= n; i++) { const q = a - Math.PI / 4 + (i / n) * (Math.PI / 2), u = Math.cos(q), v = Math.sin(q); id.push(B.vert(x + u * r, y0, z + v * r, u, 0, v, i * 0.01, y0, c), B.vert(x + u * r, y1, z + v * r, u, 0, v, i * 0.01, y1, c)); }
  for (let i = 0; i < n; i++) B.quad(id[i * 2], id[i * 2 + 1], id[i * 2 + 3], id[i * 2 + 2]);
}

// ------------------------------------------------------------------------------------------------ the upper floor
function sign(g: GroupKit, uv: [number, number, number, number], x: number, y: number, z: number, w: number, h: number, nx: number, nz: number): void {
  const B = g.b(GSIGN), c = Q.PAPER, id = ([[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]] as const).map(([a, b, u, v]) => B.vert(x + (nz * a * w) / 2, y + (b * h) / 2, z - (nx * a * w) / 2, nx, 0, nz, uv[u], uv[v], c)); B.quad(id[0], id[1], id[2], id[3]);
}
/** Everything in one buffer: the room as the mirrors show it. */
class Merged extends GroupKit { private one = new GeoBuffer({ color: true }); override b(_key?: string): GeoBuffer { return this.one; } override fb(_key?: string): GeoBuffer { return this.one; } solid(): THREE.BufferGeometry { return this.one.toGeometry(); } }
/**
 * What the mirrors show: the room once more behind the wall, mirrored, in one plain shaded mesh with the lines of light as a second. The same
 * geometry stands behind the north wall and, for the upper floor, behind the west wing's. (Two draws a mirror; nothing is rendered twice, and people do not show in it.)
 */
function reflections(kit: WorldKit, machines: (g: GroupKit) => void, axes: ('z' | 'x')[]): THREE.Object3D[] {
  const g = new Merged(Object.assign(Object.create(kit) as WorldKit, { collision: { addPolygon() { /* drawn only */ }, addCircle() { /* same */ } } })), p = g.pen(); walls(p, g); ceilings(p, g); floors(g); openings(p, g, null); columns(p, g, null); machines(g);
  for (const [a, b] of [[A0, CX0], [CX1, B1]]) g.b().wallQuad([b, ZS + 0.25], [a, ZS + 0.25], Y, CEIL, col('#8b857b')); g.b().wallQuad([A1 + 0.2, D1], [A1 + 0.2, ZS], Y, CEIL, col('#8b857b')); g.b().wallQuad([B0 - 0.2, ZS], [B0 - 0.2, D1], Y, CEIL, col('#8b857b')); // (the foyer behind windows and doors, dull)
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }), lamp = { value: 0 }; m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamp = lamp; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMN; varying vec3 vMP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMN = mat3( modelMatrix ) * normal; vMP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLamp; varying vec3 vMN; varying vec3 vMP;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 mN = normalize( vMN ); float mL = 0.34 - 0.06 * mN.y + 0.84 * max( 0.0, 0.92 * mN.y + 0.25 * abs( mN.x ) + 0.12 * abs( mN.z ) );
      if ( mN.y > 0.98 && min( abs( vMP.y - float( ${Y + TILE} ) ), abs( vMP.y - float( ${L + TILE} ) ) ) < 0.004 ) { vec2 q = vMP.xz * 2.0; q.x += 0.5 * mod( floor( q.y ), 2.0 ); vec2 f = abs( fract( q ) - 0.5 ); mL *= 0.9 - 0.35 * smoothstep( 0.478, 0.492, max( f.x, f.y ) ); }
      diffuseColor.rgb *= mL * uLamp;`);
  }; m.customProgramCacheKey = () => 'gymMirror';
  kit.updatables.push(() => { lamp.value = 0.015 + 0.3 * worldUniforms.uPower.value; });
  const G = g.solid(), E = g.lights.toGeometry(), led = mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.12, 1.05) })), out: THREE.Object3D[] = [];
  for (const [geo, mat] of [[G, m], [E, led]] as [THREE.BufferGeometry, THREE.Material][]) for (const ax of axes) { const o = new THREE.Mesh(geo, mat); o.name = `gym:mirror:${ax}`; o.scale[ax] = -1; o.position[ax] = 2 * (ax === 'z' ? ZN : X0); o.matrixAutoUpdate = false; o.updateMatrix(); out.push(o); }
  return out;
}
function mirror(g: GroupKit, a: V2, b: V2, y0: number, y1: number): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 1.5), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, at = (t: number): V2 => [a[0] + (b[0] - a[0]) * t + nx * 0.02, a[1] + (b[1] - a[1]) * t + nz * 0.02];
  if (g instanceof Merged) { g.b('paint').wallQuad(a, b, y0, y1, col('#5d6468')); return; }
  for (const y of [y0, y1]) g.seg('metal', at(0), at(1), y - 0.02, y + 0.02, 0.04, Q.STEEL); for (let i = 0; i <= n; i++) { const q = at(i / n); g.box('dark', q[0] - nx * 0.02, (y0 + y1) / 2, q[1] - nz * 0.02, nx ? 0.004 : 0.007, y1 - y0, nz ? 0.004 : 0.007, 0, Q.BLACK); }
}
/** The machines that stand before the mirrors, upper and lower floor. */
function machinesUp(g: GroupKit): void {
  const W = Math.PI, NO = Math.PI / 2;
  for (let i = 0; i < 18; i++) treadmill(g, 13.2 + i * 1.03, ZN + 1.28, Y, NO + (i === 15 ? 0.05 : 0), i === 9 || i === 13);
  for (let i = 0; i < 6; i++) treadmill(g, 48.7 + i * 1.1, ZN + 1.28, Y, NO, i === 2);
  for (const [x, z, a] of [[7.9, -99.6, W], [7.8, -98.1, W + 0.1], [7.9, -96.5, W - 0.06], [7.8, -94.9, W + 0.04], [9.9, -98.9, W + 0.05], [10.1, -96.4, W - 0.1]]) spinBike(g, x, z, Y, a);
}
function machinesLow(g: GroupKit): void {
  const SO = -Math.PI / 2;
  for (const [x, q] of [[22.3, 0.08], [26.75, 0.2]]) dumbbellRack(g, x, ZN + 0.32, L, SO, q); dumbbellTower(g, 29.3, ZN + 0.5, L, SO); dumbbellTower(g, 20.2, ZN + 0.5, L, SO + 0.1);
  ['#d8742a', '#d9b52c', '#5b3a86', '#2f8a63', '#3a3c42', '#55585e'].forEach((k, i) => kettlebell(g, 23.85 + i * 0.27, ZN + 0.42 + (i % 2) * 0.1, L + TILE, 0.3 * i, col(k), 0.085 + (i % 3) * 0.014));
  for (const [x, z, a, up] of [[20.9, -103.2, 0.5, 0], [24.3, -102.9, 1.2, 0], [26.7, -102.6, 1.9, 0.85]]) bench(g, x, z, L, a, up); rowBench(g, 31.4, -105.3, L, -0.35);
  for (const [x, z, a] of [[12.6, ZN + 0.6, 0], [15.2, ZN + 0.6, 0.1]]) plateTree(g, x, z, L, a);
}
function upper(p: WorldKit, g: GroupKit, kit: WorldKit, S: SignsGym): void {
  const c = kit.collision, W = Math.PI, NO = Math.PI / 2; machinesUp(g); machinesLow(g); c.addPolygon(rect(23.6, ZN, 25.4, ZN + 0.7), 0.3, 'metal', 'machine', L);
  for (let i = 0; i < 7; i++) crossTrainer(g, 11.9 + i * 0.98, -99.75, Y, -NO);
  cableTower(g, 9.4, WZ - 0.4, Y, NO); bench(g, 9.2, -90.4, Y, 0.25); sled(g, 11.4, -101.85, Y, 0.06);
  rower(g, 53.9, -103.6, Y, NO + 0.06); stackMachine(g, 48.9, -101.35, Y, NO, 2);
  const B = new Rig(g, 0, 0, Y + TILE, 0); for (const [x, z, r, k] of [[26.3, -101.0, 0.33, '#3a3f4b'], [27.2, -100.95, 0.33, '#2f3b6b'], [30.4, -100.98, 0.3, '#33363d'], [46.9, -101.0, 0.34, '#2b2d33'], [47.75, -101.02, 0.34, '#33363d'], [44.2, -106.5, 0.36, '#2f4f9a'], [43.3, -106.55, 0.3, '#8f2f34'], [54.9, -101.6, 0.33, '#3a3f4b']] as [number, number, number, string][]) { B.ball(x, z, r, r, col(k), 18); c.addCircle(x, z, r * 0.9, 2 * r, 'ground', 'machine', Y); }
  for (const [x, z, a, k] of [[50.6, -101.6, -0.12, '#6b2f36'], [52.3, -101.7, 0.04, '#3f5f4a']] as [number, number, number, string][]) { const R = new Rig(g, x, z, Y + TILE, a + NO); R.cut('paint', [[-0.9, 0], [-0.9, 0.012], [0.72, 0.012], [0.72, 0]], -0.3, 0.3, col(k), 0.003); R.turn('paint', [0.78, 0, 0.05], 's', [[0.02, -0.3], [0.05, -0.3], [0.05, 0.3], [0.02, 0.3]], col(k), 14); }
  // drinking water on a black mat by the white column, a low book case and the house rules on the landing, doors that stay shut
  { const R = new Rig(g, 34.84, -101.8, Y, W); R.cut('paint', [[-0.17, 0.02], [-0.17, 1.02], [-0.13, 1.06], [0.12, 1.06], [0.17, 1.0], [0.17, 0.02]], -0.16, 0.16, Q.BLACK, 0.02); R.box('metal', 0.172, 0, 0.72, 0.01, 0.2, 0.2, col('#6f757b')); for (const s of [-0.05, 0.05]) R.tube([[0.17, s, 0.8], [0.22, s, 0.79], [0.225, s, 0.75]], 0.01, Q.CHROME, 2); R.box('dark', 0.19, 0, 0.62, 0.05, 0.22, 0.02, Q.STEEL); R.solid(-0.18, 0.2, 0.36, 1.1); g.box('paint', 34.5, Y + TILE + 0.006, -101.8, 0.9, 0.012, 0.8, 0, col('#232225')); }
  { const x = 21.3, z = LZ - 0.2; g.box('wood', x, Y + 0.45, z + 0.17, 1.3, 0.9, 0.03, 0, col('#3a2820')); for (const s of [-1, 1]) g.box('wood', x + s * 0.64, Y + 0.45, z, 0.03, 0.9, 0.36, 0, col('#3a2820')); for (const y of [0.03, 0.34, 0.64, 0.9]) g.box('wood', x, Y + y, z, 1.3, 0.03, 0.38, 0, col('#46312a')); for (let i = 0; i < 17; i++) { const h = 0.18 + ((i * 7) % 5) * 0.015; g.box('paint', x - 0.56 + ((i * 0.071) % 1.1), Y + (i % 2 ? 0.355 : 0.655) + h / 2, z + 0.03, 0.035, h, 0.2, i % 6 ? 0 : 0.1, [col('#8a2b22'), col('#31566b'), col('#c9a24a'), col('#d8d2c2')][i % 4]); } c.addPolygon(rect(x - 0.66, LZ - 0.4, x + 0.66, LZ), 0.92, 'wood', 'desk', Y); sign(g, S.rules, 23.2, Y + 1.55, LZ - 0.012, 0.62, 0.8, 0, -1); }
  shutDoor(g, [WX + 0.005, -95.4], [1, 0], Y, 1.0, col('#eceae4')); shutDoor(g, [X1 - 0.005, -97.3], [-1, 0], Y, 1.0, col('#eceae4')); shutDoor(g, [40.5, ZN + 0.005], [0, 1], Y, 1.9, col('#3d2f2b'));
  // fans and loudspeakers under the ceiling
  for (const [x, z] of [[22.62, -103.9], [10.5, -103.9], [51.7, -103.9]]) { const R = new Rig(g, x, z, CEIL - 0.5, 0); R.turn('paint', [0.12, 0, 0], 'f', [[0, -0.12], [0.1, -0.12], [0.125, -0.08], [0.13, 0.1], [0.115, 0.12], [0.02, 0.06]], Q.BLACK, 16); R.tube([[-0.18, 0, 0.02], [0, 0, 0.02]], 0.02, Q.BLACK, 0, 7); }
}

// ------------------------------------------------------------------------------------------------ the lower floor
function lower(p: WorldKit, g: GroupKit, kit: WorldKit, S: SignsGym): void {
  const c = kit.collision, SO = -Math.PI / 2, NO = -SO, W = Math.PI, NAV = col('#2b303d'), red = col('#9c2f2f'), blu = col('#2f4f8f'), K = Q.BLACK, Y2 = col('#c9a72c');
  // the navy wall with the name: corrugated sheet, steel louvres beside the orange letters
  { const x0 = 37.0, x1 = 41.0, z = -101.3, h = 2.2, xm = (x0 + x1) / 2; p.box('paint', xm, L + h / 2, z - 0.06, x1 - x0, h, 0.2, 0, NAV); c.addPolygon(rect(x0, z - 0.17, x1, z + 0.12), h, 'metal', 'wall', L);
    for (let x = x0 + 0.1; x < x1; x += 0.2) { const R = new Rig(g, x, z + 0.04, L, SO); R.cut('paint', [[-0.01, 0.02], [-0.01, h - 0.02], [0.045, h - 0.02], [0.045, 0.02]], -0.055, 0.055, NAV, 0.02); } p.box('paint', xm, L + h + 0.015, z - 0.04, x1 - x0 + 0.06, 0.05, 0.3, 0, col('#3c4355'));
    p.box('paint', xm + 0.1, L + 1.32, z + 0.1, 1.95, 1.06, 0.03, 0, col('#272c39')); sign(g, S.name, xm + 0.1, L + 1.33, z + 0.118, 1.82, 0.96, 0, 1);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const R = new Rig(g, xm + 0.1 + s * 1.24, z + 0.1, L + 0.84 + i * 0.13, SO); R.cut('metal', [[0, 0], [0.01, 0.09], [0.09, 0.05], [0.08, 0]], -0.21, 0.21, Q.STEEL, 0.006); }
  }
  // the desk before its east half: oak with cut-off corners and a black cap, a ring of brass on its front, on a black mat
  { const R = new Rig(g, 40.75, -100.3, L, SO), pl = (e: number): V2[] => [[-0.34 - e, -0.95 - e], [-0.34 - e, 0.95 + e], [0.02, 0.95 + e], [0.3 + e, 0.66 + e * 0.4], [0.3 + e, -0.66 - e * 0.4], [0.02, -0.95 - e]]; R.cut('wood', pl(0), 0.06, 0.88, Q.OAK, 0.012, true); R.cut('dark', pl(-0.05), 0, 0.07, Q.BLACK, 0.005, true); for (const s of [-0.33, 0.33]) R.box('dark', 0.301, s, 0.47, 0.006, 0.008, 0.8, col('#6b4a22')); R.cut('paint', pl(0.03), 0.88, 1.08, Q.BLACK, 0.015, true); g.box('paint', 40.75, L + TILE + 0.006, -100.15, 2.7, 0.012, 1.5, 0, col('#232225')); R.turn('metal', [0.305, 0, 0.5], 'f', [[0.155, 0], [0.155, 0.012], [0.13, 0.012], [0.13, 0]], col('#b08a3c'), 22);
    R.cut('paint', [[-0.1, 1.08], [-0.12, 1.1], [-0.02, 1.36], [0.0, 1.36], [-0.06, 1.1]], 0.3, 0.72, Q.BLACK, 0.006); R.box('dark', -0.24, 0.5, 1.095, 0.14, 0.4, 0.015, Q.SOFT); R.solid(-0.36, 0.34, 2.0, 1.08, 'desk'); }
  // weights before the mirrors
  for (const [x, z, a, up] of [[30.3, -102.9, 1.3, 0], [48.9, -102.2, 0.2, 0]]) bench(g, x, z, L, a, up); rollerBench(g, 26.2, -100.3, L, 0.35); bench(g, 10.3, -93.4, L, 1.35, 0); benchPress(g, 16.7, -98.7, L, NO, [[0.225, 0.05, K], [0.225, 0.05, red]]);
  powerRack(g, X0 + 1.05, -104.9, L, 0, [[0.225, 0.05, red], [0.225, 0.04, K]]); powerRack(g, X0 + 1.05, -101.5, L, 0, [[0.225, 0.05, K]]); powerRack(g, X0 + 1.05, -98.1, L, 0, [[0.225, 0.045, blu], [0.17, 0.04, Y2]]);
  benchPress(g, 29.7, -99.9, L, W, [[0.17, 0.04, K]]); bumperRow(g, 35.9, -103.1, L, SO); legPress(g, 10.9, -101.2, L, 0); legPress(g, 48.2, -99.95, L, W); plateTree(g, 46.1, ZN + 0.6, L, 0);
  [0, 1, 0, 2, 1].forEach((k, i) => stackMachine(g, 36.2 + i * 1.85, ZN + 0.95, L, SO, k)); for (const [x, k] of [[15.8, 1], [17.9, 2]]) stackMachine(g, x, WZ - 0.95, L, NO, k);
  { const R = new Rig(g, 17.6, -101.6, L + TILE, 0.12); barbell(R, 0, 0.225, [[0.225, 0.06, red], [0.225, 0.05, K]]); c.addPolygon(rect(17.35, -102.6, 17.85, -100.6), 0.4, 'metal', 'machine', L); }
  for (const [x, z, a] of [[X0 + 0.95, -94.3, 0], [X0 + 0.95, -91.3, 0], [WX - 1.0, -94.6, W], [WX - 1.0, -91.6, W], [47.9, ZN + 1.0, SO], [49.7, ZN + 1.0, SO], [53.4, ZN + 1.0, SO]]) pressMachine(g, x, z, L, a);
  cableTower(g, X1 - 0.45, -102.9, L, W); sign(g, S.fit, 11.2, L + 1.5, WZ - 0.012, 4.1, 2.44, 0, -1);
  for (const [x, y] of [[13, 0.22], [13.6, 0.225], [14.2, 0.17]]) { const R = new Rig(g, x, WZ - 0.14, L, -Math.PI / 2 - 0.22); R.plate([0, 0, y], 'f', y, 0.05, x > 14 ? Y2 : K); }
  // white piers and black slatted benches along the lobby's south wall
  for (const x of [35.66, 40.5, 45.34]) { p.box('white', x, (L + LOWC) / 2, ZS - 0.17, 0.95, LOWC - L, 0.36, 0, Q.WHITE, 0.5); p.box('paint', x, L + 0.09, ZS - 0.185, 0.98, 0.18, 0.39, 0, Q.SKIRT); c.addPolygon(rect(x - 0.475, ZS - 0.35, x + 0.475, ZS), LOWC - L, 'concrete', 'column', L); }
  for (const x of [33.1, 43.0]) { const R = new Rig(g, x, ZS - 0.32, L, NO); for (let i = 0; i < 5; i++) R.cut('wood', [[-0.2 + i * 0.085, 0.41], [-0.2 + i * 0.085, 0.445], [-0.13 + i * 0.085, 0.445], [-0.13 + i * 0.085, 0.41]], -0.75, 0.75, Q.SOFT, 0.006); for (let i = 0; i < 4; i++) R.cut('wood', [[-0.235 - i * 0.018, 0.5 + i * 0.09], [-0.25 - i * 0.018, 0.565 + i * 0.09], [-0.225 - i * 0.018, 0.57 + i * 0.09], [-0.21 - i * 0.018, 0.505 + i * 0.09]], -0.75, 0.75, Q.SOFT, 0.005); for (const s of [-0.6, 0.6]) { R.tube([[0.2, s, 0.01], [0.18, s, 0.4], [-0.2, s, 0.4], [-0.3, s, 0.86]], 0.02, Q.FRAME, 0, 8); R.tube([[-0.24, s, 0.01], [-0.2, s, 0.4]], 0.02, Q.FRAME, 0, 8); } R.solid(-0.28, 0.24, 1.5, 0.45, 'bench'); }
  // lockers and a bench under the west landing, one door ajar
  for (let i = 0; i < 8; i++) { const R = new Rig(g, A0 + 0.28, -99.9 + i * 0.42 + 0.02, L, 0), open = i === 3; R.cut('metal', [[-0.26, 0.04], [-0.26, 1.85], [0.2, 1.85], [0.2, 0.04]], -0.2, 0.2, col('#5a606b'), 0.006); for (const [h0, h1] of [[0.08, 0.93], [0.96, 1.81]]) { if (open && h0 > 0.5) { R.box('dark', 0.202, 0, 1.385, 0.004, 0.34, 0.8, Q.BLACK); R.cut('metal', [[0.2, h0], [0.2, h1], [0.56, h1], [0.56, h0]], 0.17, 0.19, Q.ORANGE, 0.004); continue; } R.cut('metal', [[0.2, h0], [0.2, h1], [0.218, h1], [0.218, h0]], -0.185, 0.185, i % 3 === 1 ? Q.ORANGE : col('#747b87'), 0.006); for (let k = 0; k < 4; k++) R.box('dark', 0.22, 0, h1 - 0.1 - k * 0.03, 0.004, 0.18, 0.008, Q.BLACK); R.turn('metal', [0.22, 0.13, (h0 + h1) / 2], 'f', [[0.018, 0], [0.018, 0.02], [0, 0.022]], Q.CHROME, 9); } }
  c.addPolygon(rect(A0, -100.15, A0 + 0.5, -96.7), 1.86, 'metal', 'wall', L);
  { const R = new Rig(g, 23.1, -98.7, L, Math.PI / 2); R.cut('wood', [[-0.8, 0.42], [-0.8, 0.46], [0.8, 0.46], [0.8, 0.42]], -0.17, 0.17, Q.OAK, 0.012); for (const f of [-0.6, 0.6]) R.tube([[f, -0.14, 0.01], [f, -0.12, 0.4], [f, 0.12, 0.4], [f, 0.14, 0.01]], 0.018, Q.FRAME, 0, 8); R.solid(-0.8, 0.8, 0.34, 0.46, 'bench'); }
  shutDoor(g, [X1 - 0.005, -98.2], [-1, 0], L, 1.0, col('#eceae4')); shutDoor(g, [51, ZN + 0.005], [0, 1], L, 1.0, col('#eceae4'));
}

/** What the far side of the court sees of it through the foyer: dark panes, orange columns, lines of light. */
function distant(kit: WorldKit): THREE.Object3D {
  const g = new GroupKit(kit), z = ZS - 0.03; for (const [a, b] of M.win.x) g.b('paint').wallQuad([a, z], [b, z], Y + M.win.sill, Y + M.win.head, col('#232a36'));
  for (const x of [26.6, 30.6, 33.6, 47.2, 49.9]) g.box('paint', x, Y + 1.75, z - 0.0, 0.42, 1.5, 0.02, 0, Q.ORANGE); for (const [a, b] of M.win.x) for (const k of [0.2, 0.5, 0.8]) g.light(a + (b - a) * k, Y + 2.5, z + 0.005, 0.5, 0.03, 0.01);
  const o = new THREE.Group(); for (const m of g.meshes()) o.add(m); return o;
}
