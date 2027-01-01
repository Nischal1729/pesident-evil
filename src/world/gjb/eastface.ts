import * as THREE from 'three';
import { col, type WorldKit } from '../kit';
import { cycad, mixedBed, sapling } from '../landscape';
import { driveFootpathZ, GJB_EAST, GJB_HALL, GJB_L1, GJB_LOBBY, GJB_OPERA_LOBBY, gjbcEastX, type V2 } from '../layout';
import { collideWallWith, wallWith, type Opening } from '../openings';
import type { SignUVs } from '../signs';
import { colonnadeFrom, curtain, dist, FACE, skin, slopedWall } from './faceKit';
import { buildEastVolumes } from './eastupper';
import { rect } from './util';

/**
 * The Golden Jubilee Block's east (lawn) face up to the beam over the colonnade; the volumes above it are eastupper.ts.
 * North to south:
 *  - a wide cream pier at the drive-through corner and, let into it, the one-storey entrance porch: a cream box with a low
 *    parapet wall, a ramp behind it and six speckled granite steps up to dark glass doors;
 *  - a plinth of long granite steps with black granite planters, and on it a giant colonnade of slender cream piers (one
 *    every GJB_EAST.pitch) under a flat beam. The glass stands 2.5 m back: the walkway between is open end to end;
 *  - at the south end the granite stair rises between the piers and an outer cream wall to a terrace on the 1st floor and,
 *    past a black portal, on to an upper landing in front of a cream wall with tall windows.
 * Sources: colonnade, porch and volumes from the entry walk: gjbx_cFQAKKwyeWY 0:34…0:47 (the newest walk); porch close
 * up: gjbx_uxqjCJBCP_g 5:34…5:50; terrace and south stair: the same film 14:52…15:38, plinth and stair foot 17:55…18:05
 * (spring 2025 or before); planters and garden side: gjb_tour 1:06…1:43 (older, scaffolding still up); pier spacing: Google
 * satellite 2026. Seen in no source: the south end of the upper landing and the arcade under it.
 * The storeys behind the glass: gjb/nelobby.ts (entrance lobby, office lounge), entrancehall.ts, eastblock.ts (L1 cafe, L2 lounge), interiors.ts (cafeteria).
 */
const G = GJB_EAST, L1 = GJB_L1;
const E = gjbcEastX;
/** plan point at z, `o` metres in front of the colonnade line */
const P = (z: number, o: number): V2 => [E(z) + o, z];
/** plan strip between two offsets */
const strip = (z0: number, z1: number, o0: number, o1: number): V2[] => [P(z0, o0), P(z0, o1), P(z1, o1), P(z1, o0)];
const { CREAM, DARK, GLASS_DK, FRAME, PANEL_DK, GRANITE, GRANITE_LT, BLACK, COPING, NOSE, ROOF } = FACE;

export function buildEastFace(kit: WorldKit, signs: SignUVs): void {
  colonnade(kit);
  plinth(kit);
  porch(kit);
  southStair(kit, signs);
  buildEastVolumes(kit);
}

/** Flight of granite steps climbing south from za to zb between two offsets, with dark nosings. */
function flight(kit: WorldKit, za: number, zb: number, o0: number, o1: number, y0: number, y1: number, n: number): void {
  const B = kit.buf('granite', E(za), za), r = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const a = za + ((zb - za) * i) / n, b = za + ((zb - za) * (i + 1)) / n, y = y0 + r * (i + 1);
    B.flatPoly(strip(a, b, o0, o1), y, GRANITE, 1);
    const xp = E(a) + o1, xq = E(a) + o0;
    const ids = [B.vert(xp, y - r, a, 0, 0, -1, 0, 0, GRANITE), B.vert(xq, y - r, a, 0, 0, -1, o1 - o0, 0, GRANITE), B.vert(xq, y, a, 0, 0, -1, o1 - o0, r, GRANITE), B.vert(xp, y, a, 0, 0, -1, 0, r, GRANITE)];
    B.quad(ids[0], ids[1], ids[2], ids[3]);
    kit.segBox('granite', [xq, a + 0.03], [xp, a + 0.03], y - 0.03, y + 0.004, 0.07, NOSE, 0, 0, 1);
  }
}

// ------------------------------------------------------------------------------------------------ colonnade
const COL_W = 0.72, COL_O = 0.35, COL_D = 1.0;

function colonnade(kit: WorldKit): void {
  const { pierN, pierS, end, beam0, beam1, floor, glassO, soffit, stairFoot, stairTop, upper0 } = G;
  // beam, coping and the flat deck behind it
  kit.segBox('clad', P(end, COL_O), P(pierN, COL_O), beam0, beam1, COL_D, CREAM, 0, 0, 0.5);
  kit.segBox('polished', P(end, COL_O), P(pierN, COL_O), beam1, beam1 + 0.05, COL_D + 0.06, COPING, 0, 0, 0.5);
  kit.buf('roof', 80, -50).flatPoly([P(pierN, glassO - 6), P(pierN, COL_O - 0.5), P(end, COL_O - 0.5), P(end, glassO - 6)], beam1 - 0.02, ROOF, 2);
  // black walkway soffit with small downlights
  kit.buf('paint', 80, -50).flatPoly([P(pierN, glassO), P(pierN, COL_O - 0.4), P(upper0, COL_O - 0.4), P(upper0, glassO)], soffit, DARK, 2, true);
  for (let k = 1; k <= 18; k++) {
    const z = G.colZ(k), x = E(z) + COL_O;
    // the piers stand on the plinth, on the stair (16, 17) or on the terrace (18)
    const y0 = z < stairFoot ? floor : z < stairTop ? Math.max(floor, (L1 * (z - 0.4 - stairFoot)) / (stairTop - stairFoot)) : L1;
    kit.box('clad', x, (y0 + beam0) / 2, z, COL_D, beam0 - y0, COL_W, 0, CREAM, 0.5);
    kit.box('polished', x, y0 + 0.17, z, COL_D + 0.05, 0.34, COL_W + 0.05, 0, BLACK, 0.5);
    kit.collision.addPolygon(rect(x - COL_D / 2, z - COL_W / 2, x + COL_D / 2, z + COL_W / 2), beam0 - y0 + 0.5, 'concrete', 'wall', y0 - 0.5);
    const zl = z + G.pitch / 2;
    if (zl < upper0) kit.box('emissive', E(zl) - 1.1, soffit - 0.015, zl, 0.16, 0.03, 0.16, 0, col('#ffffff'));
  }
  // glass wall of the walkway: tall panes with one transom and dark infill strips. Where there are rooms to look into, the clear
  // glazing is theirs: the entrance lobby and its stair (gjb/nelobby.ts), the hall over it (entrancehall.ts), the red cafe (eastblock.ts), the food hall (foodhall.ts)
  const cells = (z0: number, z1: number, list: { s0: number; s1: number; solid: [number, number][]; /** frames only, the clear panes come with the room behind */ open?: [number, number][] }[]) => {
    const a = P(z1, glassO), b = P(z0, glassO), L = dist(a, b), z = (s: number) => a[1] + ((b[1] - a[1]) * s) / L; // left-hand side = east
    for (const c of list) for (const [ya, yb] of [...c.solid, ...(c.open ?? [])]) {
      const s1 = Math.min(c.s1, L), open = !!c.open?.some((q) => q[0] === ya);
      curtain(kit, a, b, { s0: c.s0, s1, y0: ya, y1: yb }, -0.14, colonnadeFrom(c.s0), ya < 8.6 && yb > 8.6 ? [8.6] : [], { glass: GLASS_DK, panel: PANEL_DK, deep: 0.08, mull: 0.045, open });
      kit.collision.addPolygon(strip(z(s1), z(c.s0), glassO - 0.1, glassO + 0.2), yb - ya + 0.2, 'metal', 'glazing', Math.max(0, ya - 0.2));
    }
  };
  const F = GJB_HALL.front, T = GJB_HALL.top, cafeT = L1 + 3.95;
  cells(pierS, -84, [
    { s0: 0, s1: 5.5, solid: [[L1 - 0.4, L1], [cafeT, soffit]], open: [[floor, L1 - 0.4]] }, { s0: 5.5, s1: F.stair, solid: [[floor, L1], [cafeT, soffit]] }, { s0: F.stair, s1: F.s0, solid: [[cafeT, soffit]] }, { s0: F.s0, s1: F.porch, solid: [[T, soffit]] },
    { s0: F.porch, s1: F.s1, solid: [[5.05, L1], [T, soffit]] }, { s0: F.s1, s1: 99, solid: [[5.05, soffit]] },
  ]);
  cells(-84, -76, [{ s0: 0, s1: 99, solid: [], open: [[floor, L1 - 0.4]] }]); // (the cafe and the lounge above it: eastblock.ts)
  // (the food hall under it: foodhall.ts)
  { // the hall before the Opera House behind the south end: clear panes up to its ceiling, the way out to the terrace
    const { terrace: D, hall: [n0], h } = GJB_OPERA_LOBBY, k = dist(P(upper0, glassO), P(-76, glassO)) / (upper0 + 76), s = (z: number) => (upper0 - z) * k, hi: [number, number] = [L1 + h, soffit], pane: [number, number] = [L1, L1 + h], sill: [number, number] = [L1 - 0.4, L1];
    cells(-76, upper0, [{ s0: 0, s1: s(D[1]), solid: [sill, hi], open: [pane] }, { s0: s(D[1]), s1: s(D[0]), solid: [sill, hi] }, { s0: s(D[0]), s1: s(n0), solid: [sill, hi], open: [pane] }, { s0: s(n0), s1: 99, solid: [[L1 - 0.4, soffit]] }]);
  }
  // the wide corner pier at the drive-through, full height
  const oF = COL_O + COL_D / 2, N = driveFootpathZ;
  const xF = E(pierN) + oF, xB = E(pierS) - 0.15, xW = 78.2;
  const pier: V2[] = [[xB, N(xB)], [xF, N(xF)], [E(pierS) + oF, pierS], [xB, pierS]];
  for (const [a, b] of [[pier[2], pier[1]], [pier[3], pier[2]], [pier[0], pier[3]]] as [V2, V2][]) skin(kit, 'clad', a, b, 0, beam1, 0.3, [], CREAM);
  kit.collision.addPolygon(pier, beam1, 'concrete', 'wall');
  // the walkway under the porch ends against a cream wall between the glazing and the pier; solid behind it (one could step
  // down into the hollow there and look up through the hall's floor)
  const xG = E(pierS) + G.glassO;
  skin(kit, 'clad', [xG - 0.1, pierS + 0.01], [xB + 0.05, pierS + 0.01], 0, beam1, 0.2, [], CREAM);
  kit.collision.addPolygon([[79.9, N(79.9)], [xB, N(xB)], [xB, pierS], [xG, pierS]], beam1, 'concrete', 'wall');
  // north face west of it, over the drive-through's mouth: cream skin to the beam, a planted dark slot at ground level and
  // the glazed storey of the 1st floor behind the open deck
  const nA: V2 = [xF, N(xF)], nB: V2 = [xW, N(xW)], L = dist(nA, nB);
  const up = { s0: 4.6, s1: L - 0.01, y0: L1 + 0.1, y1: L1 + 3.6 }, slot = { s0: 1.3, s1: 2.7, y0: 0.7, y1: 5.2 };
  skin(kit, 'clad', nA, nB, 0, beam1, 0.35, [slot, up], CREAM);
  kit.segBox('polished', nA, nB, beam1, beam1 + 0.05, 0.42, COPING, -0.18, 0, 0.5);
  curtain(kit, nA, nB, slot, 0.3, [['g', 1.4]], [], { glass: GLASS_DK });
  curtain(kit, nA, nB, up, 0.25, [['g', 1.2]], [], { glass: GLASS_DK });
  const xs = xF - 2.0, zs = N(xs) - 0.45;
  // a low cream planter with a frangipani in front of the slot (2024 walk 10:38)
  kit.box('clad', xs - 0.2, 0.29, zs, 2.5, 0.58, 0.85, 0, CREAM, 0.5);
  kit.box('dark', xs - 0.2, 0.585, zs, 2.3, 0.02, 0.65, 0, col('#5b4030'));
  kit.collision.addPolygon(rect(xs - 1.45, zs - 0.42, xs + 1.05, zs + 0.45), 0.6, 'concrete', 'planter');
  sapling(kit, xs, zs, 'champa', 0.42, false);
}

// ------------------------------------------------------------------------------------------------ plinth
function plinth(kit: WorldKit): void {
  const { porchN, porchS, stairFoot, stairTop, floor, glassO, pierS, end } = G;
  const c = kit.collision;
  const slab = (a: number, b: number, o0: number, o1: number, y0: number, y1: number, tone: THREE.Color, tag = 'plinth') => {
    const poly = strip(a, b, o0, o1);
    kit.buf('granite', poly[0][0], (a + b) / 2).flatPoly(poly, y1, tone, 1);
    kit.segBox('granite', P(b, o1 - 0.02), P(a, o1 - 0.02), y0, y1 - 0.001, 0.04, tone, 0, 0, 1);
    c.addPolygon(poly, y1, 'concrete', tag);
  };
  // walkway floor: runs on under the porch up to the corner pier, and south to where the stair passes its height
  const zE = stairFoot + (floor / L1) * (stairTop - stairFoot);
  slab(pierS, zE, glassO, 1.1, 0.6, floor, GRANITE_LT);
  kit.segBox('polished', P(stairFoot, 1.105), P(porchS, 1.105), 0.6, floor - 0.03, 0.03, BLACK, 0, 0, 0.5); // skirting under the piers
  c.addPolygon(strip(porchN, pierS, 0.85, 1.1), floor, 'concrete', 'plinth');
  kit.buf('granite', 84, -114).flatPoly(strip(porchN, pierS, 0.85, 1.1), floor, GRANITE_LT, 1);
  // the planter landing, long steps and the pale kerb slab that runs on along the stair wall
  slab(porchS, stairFoot, 1.1, 3.1, 0.45, 0.6, GRANITE);
  slab(porchS, stairFoot, 3.1, 3.5, 0.3, 0.45, GRANITE);
  slab(porchS, stairFoot, 3.5, 3.9, 0.15, 0.3, GRANITE);
  slab(porchS, end, 3.9, 4.9, 0, 0.15, GRANITE_LT, 'kerb');
  for (const [o, y] of [[3.1, 0.6], [3.5, 0.45], [3.9, 0.3]]) kit.segBox('granite', P(stairFoot, o - 0.03), P(porchS, o - 0.03), y - 0.035, y + 0.004, 0.07, NOSE, 0, 0, 1);
  // black granite planters on the landing, one or two small round-headed trees each
  for (let k = 3; k <= 13; k++) {
    const zc = G.colZ(k) + G.pitch / 2, h = k % 3 === 1 ? 2.1 : 1.75;
    const a = P(zc + h, 2.1), b = P(zc - h, 2.1);
    kit.segBox('polished', a, b, 0.6, 1.32, 1.5, BLACK, 0, 0, 0.5);
    mixedBed(kit, strip(zc - h + 0.1, zc + h - 0.1, 1.42, 2.78), 1.3, 60 + k, 0.74, 0.8); // low shrubs that hang over the rim (GJB tour 1:17)
    c.addPolygon(strip(zc - h, zc + h, 1.35, 2.85), 1.32, 'concrete', 'planter');
    for (const d of k % 3 === 0 ? [0.2] : [-1.05, 1.0]) sapling(kit, E(zc + d) + 2.1, zc + d, 'champa', 0.74 + ((k * 13 + (d > 0 ? 3 : 0)) % 7) * 0.025, false);
  }
  // red fire-service inlet south of the porch: a manifold on four legs with its capped branches
  const red = col('#b8241c'), zf = porchS + 2.6, xf = E(zf) + 1.9;
  kit.segBox('polished', [xf, zf + 1.1], [xf, zf - 1.1], 0.6, 0.85, 0.9, BLACK, 0, 0, 0.5);
  for (const y of [1.15, 1.5]) kit.box('paint', xf, y, zf, 0.13, 0.13, 1.7, 0, red);
  for (let i = 0; i < 4; i++) { const z = zf - 0.75 + i * 0.5; kit.box('paint', xf, 1.15, z, 0.12, 0.7, 0.12, 0, red); kit.box('paint', xf + 0.2, 1.5, z, 0.32, 0.17, 0.17, 0, red); }
  c.addPolygon(strip(zf - 1.1, zf + 1.1, 1.45, 2.35), 1.6, 'metal', 'prop');
  // (the red hose cabinets beside the piers are props: dressing/gjb.ts)
}

// ------------------------------------------------------------------------------------------------ entrance porch
function porch(kit: WorldKit): void {
  const { pierS, porchN: zN, porchS: zS, floor, glassO, porchO: oF, porchTop: top } = G;
  const c = kit.collision, SALT = col('#c2c0ba');
  const soff = 5.05, low = 2.05;
  const n0 = zN + 2.0, s0 = zS - 0.9, zm = zS - 5.3; // south edge of the north pier, north edge of the south pier, end of the low wall
  const f0 = P(zS, oF), f1 = P(zN, oF), kz = dist(f0, f1) / (zS - zN), s = (z: number) => (zS - z) * kz;
  const ops: Opening[] = [{ s0: s(s0), s1: s(zm), y0: low, y1: soff }, { s0: s(zm), s1: s(n0), y0: 0, y1: soff }];
  skin(kit, 'clad', f0, f1, 0, top, 0.42, ops, CREAM);
  collideWallWith(kit, P(zS, oF - 0.21), P(zN, oF - 0.21), 0, top, 0.42, ops, 'concrete', 'wall');
  // side walls from the front back to the colonnade line, granite foot
  skin(kit, 'clad', P(zN, oF), P(zN, 0.86), 0, top, 0.4, [], CREAM);
  skin(kit, 'clad', P(zS, 0.86), P(zS, oF), 0, top, 0.4, [], CREAM);
  c.addPolygon(strip(zS - 0.4, zS, 0.86, oF), top, 'concrete', 'wall');
  c.addPolygon(strip(zN, zN + 0.4, 0.86, oF), top, 'concrete', 'wall');
  for (const [a, b] of [[P(zS, oF + 0.01), P(zm, oF + 0.01)], [P(n0, oF + 0.01), P(zN, oF + 0.01)], [P(zN - 0.01, oF), P(zN - 0.01, 0.86)]] as [V2, V2][]) kit.segBox('salt', a, b, 0, 0.22, 0.05, SALT, 0, 0, 1);
  for (const [a, b] of [[P(pierS, glassO + 0.16), P(zS, glassO + 0.16)], [P(pierS + 0.03, glassO + 0.1), P(pierS + 0.03, 0.86)]] as [V2, V2][]) kit.segBox('metal', a, b, soff - 0.02, top + 0.02, 0.08, col('#44484e'), 0, 0, 0.5); // closes the roof towards the glass
  const under = (o: number): V2[] => [P(pierS, glassO), P(zS, glassO), P(zS, o), P(zN, o), P(zN, 0.8), P(pierS, 0.8)];
  // roof slab with a black drip edge, grey soffit with recessed downlights
  for (const down of [false, true]) kit.buf(down ? 'concrete' : 'roof', 86, -106).flatPoly(under(oF - 0.05), top + (down ? -0.02 : 0.02), ROOF, 2, down);
  for (const [a, b] of [[P(zS, oF), P(zN, oF)], [P(zN, oF), P(zN, 0.86)], [P(zS, 0.86), P(zS, oF)]] as [V2, V2][]) kit.segBox('polished', a, b, top, top + 0.07, 0.14, COPING, -0.05, 0.06, 0.5);
  kit.buf('paint', 86, -106).flatPoly(under(oF - 0.42), soff, col('#8d8a84'), 2, true);
  skin(kit, 'clad', P(zS, glassO - 0.1), P(zS, 0.86), soff - 0.03, top, 0.4, [], CREAM); // its end over the colonnade
  c.addPolygon(strip(pierS, zS, glassO, oF - 0.42), top - soff, 'concrete', 'porch_roof', soff);
  for (const [z, o] of [[zN + 2.6, 2.6], [zN + 6.0, 2.6], [zS - 2.6, 2.6], [zN + 4.3, -0.9], [zS - 4.0, -0.9]]) {
    kit.box('paint', E(z) + o, soff - 0.01, z, 0.42, 0.02, 0.42, 0, col('#c4c1ba'));
    kit.box('emissive', E(z) + o, soff - 0.03, z, 0.26, 0.02, 0.26, 0, col('#ffffff'));
  }
  kit.lampPoints.push(new THREE.Vector3(E(zN + 5) + 1.6, soff - 0.3, zN + 5));
  // six risers of speckled granite between the north wall and the first pier
  const st0 = zN + 0.4, st1 = G.colZ(1) + 0.85, oB = 1.1, tread = 0.38, n = 6;
  for (let i = 0; i < n; i++) {
    const y = (floor * (i + 1)) / n, o1 = oB + (n - i) * tread;
    kit.buf('salt', 86, -108).flatPoly(strip(st0, st1, oB, o1), y, SALT, 1);
    kit.segBox('salt', P(st1, o1 - 0.02), P(st0, o1 - 0.02), y - floor / n, y - 0.001, 0.04, SALT, 0, 0, 1);
    kit.segBox('salt', P(st1, o1 - 0.03), P(st0, o1 - 0.03), y - 0.035, y + 0.004, 0.07, NOSE, 0, 0, 1);
  }
  slopedWall(kit, 'salt', P(st1 + 0.01, oB), P(st1 + 0.01, oB + n * tread), [0, floor], [0, 0.05], 0.02, SALT);
  c.addRamp(strip(st0, st1, oB, oB + n * tread), P(st0, oB + n * tread), P(st0, oB), 0, floor, 'concrete', 'stair');
  // the ramp behind the low wall climbs south and turns onto the walkway round the end of the planter
  const rz0 = st1 + 0.25, rz1 = zS - 1.9, r0 = 2.3, r1 = oF - 0.42;
  const R = kit.buf('salt', 86, -103);
  const v = (z: number, o: number, y: number) => R.vert(E(z) + o, y, z, 0, 1, 0, E(z) + o, z, SALT);
  const q = [v(rz0, r0, 0.02), v(rz1, r0, floor), v(rz1, r1, floor), v(rz0, r1, 0.02)]; R.quad(q[0], q[1], q[2], q[3]);
  c.addRamp(strip(rz0, rz1, r0, r1), [E(rz0) + 3, rz0], [E(rz1) + 3, rz1], 0, floor, 'concrete', 'ramp');
  R.flatPoly(strip(rz1, zS - 0.4, 1.1, r1), floor, SALT, 1);
  c.addPolygon(strip(rz1, zS - 0.4, 1.1, r1), floor, 'concrete', 'plinth');
  slopedWall(kit, 'salt', P(rz1, r0 - 0.02), P(rz0 - 0.2, r0 - 0.02), [0, floor + 0.32], [0, 0.34], 0.2, SALT);
  // tall granite planter between ramp and walkway, black rim, peace lilies
  const pa = P(rz1, 1.62), pb = P(st1 + 0.35, 1.62);
  kit.segBox('salt', pa, pb, 0, 1.75, 1.04, SALT, 0, 0, 1);
  kit.segBox('polished', pa, pb, 1.75, 1.8, 1.1, COPING, 0, 0, 0.5);
  mixedBed(kit, strip(st1 + 0.45, rz1 - 0.1, 1.2, 2.04), 1.78, 59, 0.7, 0.36);
  c.addPolygon(strip(st1 + 0.35, rz1, 1.1, 2.14), 1.8, 'concrete', 'planter');
  // glass doors behind, glazed up to the soffit; the sliding leaves stand open in the middle (panes: gjb/nelobby.ts)
  const dz0 = pierS + 0.6, dz1 = zS - 1.45, oD = glassO + 0.32, [o0, o1] = GJB_LOBBY.doors;
  const head = 4.56; kit.segBox('metal', P(dz1, oD), P(dz0, oD), head, soff, 0.14, col('#17191c')); // (no transom: the panes go up to the head, tour 5:54)
  for (const z of [dz0, dz0 + 1.03, o0 - 0.04, o0 + 0.06, o1 - 0.06, o1 + 0.04, o1 + 1.35, o1 + 2.7, dz1]) kit.box('metal', E(z) + oD, (floor + soff) / 2, z, 0.08, soff - floor, 0.07, 0, FRAME);
  for (const z of [o0 - 0.2, o1 + 0.2]) { const x = E(z) + oD + 0.1, m = kit.buf('metal', x, z), c0 = col('#a9adb0'); m.cylinder(x, floor + 0.55, z, 0.016, 1.2, 12, c0); for (const y of [0.68, 1.62]) m.beam([x - 0.07, floor + y, z], [x, floor + y, z], 0.018, 0.018, c0); } // long round pulls on two stays
  for (const [za, zb] of [[pierS, dz0], [dz1, dz1 + 0.06]]) kit.segBox('metal', P(zb, oD), P(za, oD), floor, soff, 0.1, col('#17191c'));
  kit.segBox('metal', P(dz1, glassO), P(dz1, oD), floor, soff, 0.06, FRAME);
  c.addPolygon(strip(pierS, o0, oD - 0.08, oD + 0.08), soff, 'metal', 'glazing');
  c.addPolygon(strip(o1, dz1, oD - 0.08, oD + 0.08), soff, 'metal', 'glazing');
  c.addPolygon(strip(dz1 - 0.05, dz1 + 0.05, glassO, oD), soff, 'metal', 'glazing');
  c.addPolygon(strip(o0, o1, oD - 0.08, oD + 0.08), soff - head, 'metal', 'glazing', head);
}

// ------------------------------------------------------------------------------------------------ south stair, terrace, upper landing
function southStair(kit: WorldKit, signs: SignUVs): void {
  const { stairFoot: z0, stairTop: z1, upperFoot: u0, upperTop: u1, upper0, end, glassO, upperY: Y2, beam0, arcade } = G;
  const c = kit.collision;
  const oW = 3.9, wt = 0.4, oc = oW + wt / 2, o2 = 1.15; // inner face, thickness and centre of the outer wall; inner edge of the second flight
  // first flight: promenade → terrace, as wide as the walkway and the bay in front of the piers
  flight(kit, z0, z1, glassO + 0.1, oW, 0, L1, 38);
  c.addRamp(strip(z0, z1, glassO, oW), [E(z0), z0], [E(z0), z1], 0, L1, 'concrete', 'stair');
  // terrace; second flight along the outer wall, up to the landing in front of the tall windows
  kit.buf('granite', 88, -14).flatPoly(strip(z1, upper0, glassO, oW), L1, GRANITE_LT, 1);
  c.addPolygon(strip(z1, upper0, glassO, oW), L1, 'concrete', 'landing');
  flight(kit, u0, u1, o2, oW, L1, Y2, 15);
  c.addRamp(strip(u0, u1, o2, oW), [E(u0), u0], [E(u0), u1], L1, Y2, 'concrete', 'stair');
  slopedWall(kit, 'clad', P(u1, o2 - 0.12), P(u0 - 0.1, o2 - 0.12), [L1, Y2 + 1.0], [L1, L1 + 0.35], 0.24, CREAM);
  slopedWall(kit, 'polished', P(u1, o2 + 0.012), P(u0 - 0.1, o2 + 0.012), [Y2 - 0.1, Y2 + 0.28], [L1 - 0.05, L1 + 0.3], 0.03, BLACK);
  c.addPolygon(strip(u0 - 0.1, Math.min(u1, upper0), o2 - 0.24, o2), Y2 + 0.4 - L1, 'concrete', 'wall', L1);
  // upper landing over the arcade in front of the cafeteria
  kit.buf('granite', 91, 5).flatPoly(strip(u1, end, 0.85, oW), Y2, GRANITE_LT, 1);
  kit.buf('paint', 91, 5).flatPoly(strip(upper0, end, -0.45, oW), arcade.soffit, col('#8d8a84'), 2, true);
  c.addPolygon(strip(u1, end, -0.5, oW), Y2 - arcade.soffit, 'concrete', 'landing', arcade.soffit);
  // the space under the first flight is walled off from the arcade: cream plaster, a grey steel door with louvres
  { const z = upper0 - 0.11, xd = E(z) + 1.6; kit.segBox('clad', P(z, glassO), P(z, oW), 0, L1 + 0.6, 0.2, CREAM, 0, 0, 0.5); c.addPolygon(strip(upper0 - 0.21, upper0, glassO, oW), L1, 'concrete', 'wall');
    kit.box('metal', xd, 1.09, upper0 + 0.01, 1.16, 2.18, 0.05, 0, col('#4d5256')); kit.box('metal', xd, 1.07, upper0 + 0.035, 1.02, 2.08, 0.04, 0, col('#8a9094')); for (let k = 0; k < 7; k++) kit.box('metal', xd, 0.3 + k * 0.07, upper0 + 0.065, 0.66, 0.045, 0.02, 0, col('#70767a')); kit.box('metal', xd + 0.4, 1.08, upper0 + 0.08, 0.05, 0.16, 0.05, 0, col('#26292c'));
    kit.segBox('polished', P(upper0 + 0.012, oW), P(upper0 + 0.012, glassO), 0, 0.12, 0.024, BLACK, 0, 0, 0.5); }
  // outer wall: a black coping follows both flights; tall openings into the arcade
  const top = (z: number): number => (z <= z0 ? 0.95 : z < z1 ? 0.95 + (L1 * (z - z0)) / (z1 - z0) : z < u0 ? L1 + 0.95 : z < u1 ? L1 + 0.95 + ((Y2 - L1) * (z - u0)) / (u1 - u0) : Y2 + 0.95);
  const cuts: [number, number, number][] = [[z0, z1, 0], [z1, u0, 0], [u0, upper0, 0], [upper0, u1, 4.2], [u1, end, 4.2]];
  for (const [za, zb, foot] of cuts) {
    if (zb - za < 0.01) continue;
    slopedWall(kit, 'clad', P(zb, oc), P(za, oc), [foot, top(zb)], [foot, top(za)], wt, CREAM);
    slopedWall(kit, 'polished', P(zb, oc), P(za, oc), [top(zb), top(zb) + 0.09], [top(za), top(za) + 0.09], wt + 0.08, COPING);
    const n = zb - za > 8 && foot === 0 ? 8 : 2, base = foot ? arcade.soffit : 0;
    for (let i = 0; i < n; i++) { const p = za + ((zb - za) * i) / n, q = za + ((zb - za) * (i + 1)) / n; c.addPolygon(strip(p, q, oW, oW + wt), top((p + q) / 2) - base, 'concrete', 'wall', base); }
  }
  const a = P(end, oc), b = P(upper0, oc), kz = dist(a, b) / (end - upper0);
  const ops: Opening[] = arcade.doors.map((z) => ({ s0: (end - z - arcade.w / 2) * kz, s1: (end - z + arcade.w / 2) * kz, y0: 0, y1: 3.1 })).reverse();
  wallWith(kit, 'clad', a, b, 0, 4.2, wt, ops, CREAM);
  collideWallWith(kit, a, b, 0, arcade.soffit, wt, ops, 'concrete', 'wall');
  kit.box('polished', E(z0) + oc, 0.52, z0 - 0.02, wt + 0.1, 1.06, 0.06, 0, BLACK, 0.5);
  // black skirting along the treads, recessed step lights
  slopedWall(kit, 'polished', P(z1, oW - 0.01), P(z0, oW - 0.01), [L1 - 0.1, L1 + 0.3], [0, 0.45], 0.03, BLACK);
  slopedWall(kit, 'polished', P(u1, oW - 0.01), P(u0, oW - 0.01), [Y2 - 0.1, Y2 + 0.3], [L1 - 0.05, L1 + 0.35], 0.03, BLACK);
  kit.segBox('polished', P(end, oW - 0.01), P(u1, oW - 0.01), Y2, Y2 + 0.18, 0.03, BLACK, 0, 0, 0.5);
  for (let i = 1; i < 6; i++) { const z = z0 + ((z1 - z0) * i) / 6; kit.box('emissive', E(z) + oW - 0.03, top(z) - 0.62, z, 0.02, 0.1, 0.24, 0, col('#ffffff')); }
  // parapet across the south end of the landing
  kit.segBox('clad', P(end - 0.15, glassO), P(end - 0.15, oW + wt), arcade.soffit, Y2 + 0.95, 0.3, CREAM, 0, 0, 0.5);
  kit.segBox('polished', P(end - 0.15, 0.85), P(end - 0.15, oW + wt), Y2 + 0.95, Y2 + 1.04, 0.38, COPING, 0, 0, 0.5);
  c.addPolygon(strip(end - 0.3, end, 0.85, oW), 0.95 + Y2 - arcade.soffit, 'concrete', 'wall', arcade.soffit);
  // black portal over the foot of the second flight
  const zp = u0 + 2.9, yp = 10.5;
  kit.box('polished', E(zp) + oc, (top(zp) + yp) / 2, zp, 0.46, yp - top(zp), 0.85, 0, col('#2e3338'), 0.5);
  kit.box('polished', E(zp) + oc - 0.115 - wt / 4, top(zp) - 0.45, zp, 0.23 - wt / 2, 1.3, 0.85, 0, col('#2e3338'), 0.5); // down the wall's inner face to the steps
  kit.box('polished', E(zp) + (oc + 0.7) / 2, yp - 0.32, zp, oc - 0.7, 0.64, 0.6, 0, col('#2e3338'), 0.5);
  // cream wall with tall windows behind the landing: a wide pier first, the third bay is an open niche
  const w0 = P(end, 0.85), w1 = P(upper0, 0.85), S = (z: number) => (end - z) * (dist(w0, w1) / (end - upper0));
  const wins: Opening[] = [], niche = 2;
  const nW = 6, first = upper0 + 2.1, per = (end - 1.2 - first) / nW;
  for (let k = nW - 1; k >= 0; k--) wins.push({ s0: S(first + k * per + per - 1.35), s1: S(first + k * per), y0: k === niche ? Y2 : Y2 + 0.85, y1: beam0 - 0.35 });
  skin(kit, 'clad', w0, w1, 4.2, beam0, 0.5, wins, CREAM);
  c.addPolygon(strip(upper0, end, 0.35, 0.85), beam0 - arcade.soffit, 'concrete', 'wall', arcade.soffit);
  wins.forEach((w, i) => {
    if (nW - 1 - i !== niche) { curtain(kit, w0, w1, w, 0.42, [['g', 0.95]], [Y2 + 2.0, Y2 + 3.4], { glass: GLASS_DK }); return; }
    const zc = first + niche * per + (per - 1.35) / 2; // a cream recess with a pair of dark doors
    kit.box('clad', E(zc) + 0.3, (Y2 + beam0) / 2, zc, 0.1, beam0 - Y2, per - 1.0, 0, col('#cfc6b6'), 0.5);
    kit.box('metal', E(zc) + 0.37, Y2 + 1.15, zc, 0.06, 2.3, 1.8, 0, col('#2f3438'));
    kit.box('metal', E(zc) + 0.41, Y2 + 1.15, zc, 0.03, 2.25, 0.03, 0, col('#0f1113'));
  });
  // the terrace's back wall with the Law faculty's door, terracotta pots
  skin(kit, 'clad', P(upper0, 0.85), P(upper0, glassO), L1, beam0 + 0.2, 0.4, [], CREAM);
  kit.segBox('polished', P(upper0 - 0.01, 0.87), P(upper0 - 0.01, glassO), L1, L1 + 0.34, 0.03, BLACK, 0, 0, 0.5);
  c.addPolygon(strip(upper0, upper0 + 0.5, glassO, 0.85), beam0 - L1, 'concrete', 'wall', L1);
  kit.box('metal', E(upper0) - 1.1, L1 + 1.2, upper0 - 0.02, 1.9, 2.4, 0.06, 0, col('#2f3438'));
  kit.box('glass', E(upper0) - 1.1, L1 + 1.2, upper0 - 0.06, 1.7, 2.2, 0.02, 0, GLASS_DK);
  kit.signQuad(signs.lawSign, E(upper0) - 1.1, L1 + 3.0, upper0 - 0.03, 2.2, 0.62, 0, -1, true);
  for (const [z, o] of [[upper0 - 2.2, -1.95], [upper0 - 3.5, -1.95], [upper0 - 0.55, 0.45]]) {
    kit.buf('clad', E(z), z).cylinder(E(z) + o, L1, z, 0.24, 0.42, 10, col('#a5532f'));
    cycad(kit, E(z) + o, L1 + 0.42, z, 0.75);
    c.addCircle(E(z) + o, z, 0.28, 0.6, 'wood', 'prop', L1);
  }
}
