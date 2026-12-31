import * as THREE from 'three';
import { addLedgesAt, GeoBuffer } from './buildings';
import { hash2, normalizeWinding } from './geom';
import { buildEastFace } from './gjb/eastface';
import { buildGround } from './gjb/ground';
import { buildAssessment } from './gjb/assessment';
import { buildLibrary, graniteRoadWall } from './gjb/library';
import { buildGjbInteriors } from './gjb/interiors';
import { porchWalls, roadDeck } from './gjb/roaddeck';
import { buildParking } from './gjb/parking';
import { raisedPlanter, segPoly } from './gjb/util';
import { col, type WorldKit } from './kit';
import { hedgeBox, heliconiaRow, sapling } from './landscape';
import {
  BUILDINGS, COVERED_PLAZA, DRIVE_THROUGH, driveFootpathZ, driveNorthZ, GJB_ARCADE_TOP, GJB_EAST, GJB_G, GJB_GALLERY, GJB_L1, GJB_L1_FLOORS, gjbcEastX, pesRdZ,
  plazaParapetZ, QUAD, type V2,
} from './layout';
import type { SignUVs } from './signs';
import { worldUniforms } from './materials';

/**
 * Golden Jubilee Block (GJBC) detail. Level structure (reference/GJB_NOTES.md §1): PES University Rd, the drive-through,
 * the east forecourt/promenade and the enterable lobbies are on the ground floor (y = 0); the Quad, its colonnades, the
 * covered plaza, the inner court and the north-east porch over the drive-through are on the 1st floor (GJB_L1), on a
 * solid podium. The front ramp from the east plaza lands on L1 (gjb/eastplaza.ts).
 * The wing prisms themselves are regular BUILDINGS entries (arcade strips start at the L1 colonnade soffit → walkable).
 */
const WHITE_GRANITE = col('#d9d9d5');
const DARK_GRANITE = col('#3a3c3e');
const CREAM = col('#ede7da');
const YELLOW_WOOD = col('#c8964a'), SEAM = col('#4a3418');
const SLATE = col('#6e7f8e');
const CHARCOAL = col('#44484e');
const PLANTER_GREY = col('#41454a');
const BAND = col('#3e4143');
const L1 = GJB_L1;

export function buildGJBC(kit: WorldKit, signs: SignUVs): void {
  podium(kit, signs);
  quad(kit, signs);
  coveredPlaza(kit, signs);
  roadDeck(kit);
  nePorch(kit, signs);
  driveThrough(kit);
  buildEastFace(kit, signs);
  fascia(kit);
  buildLibrary(kit, signs);
  GeoBuffer.indoors(() => buildGjbInteriors(kit, signs));
  GeoBuffer.indoors(() => buildAssessment(kit, signs));
  buildParking(kit);
}

// ------------------------------------------------------------------------------------------------ L1 podium
/**
 * The podium under everything on L1: its solids and the enterable ground-floor wing (gjb/ground.ts), the L1 granite
 * floors, and every face of it that shows at ground level.
 */
function podium(kit: WorldKit, signs: SignUVs): void {
  GeoBuffer.indoors(() => buildGround(kit, signs));
  for (const f of GJB_L1_FLOORS) {
    const c = f.poly.reduce((s, p) => [s[0] + p[0] / f.poly.length, s[1] + p[1] / f.poly.length], [0, 0]);
    kit.buf('polished', c[0], c[1]).flatPoly(f.poly, L1 + 0.045, col('#aeafab'), 2);
  }
  const nf = plazaParapetZ, B = GJB_G.corridorB;
  // north face along PES Univ Rd (under the covered plaza's L1 edge): granite with a strip of glass over it and piers
  // (gjb/library.ts). The glass door at corridor B leads into the wing.
  groundFace(kit, [[20, nf(20)], [38, nf(38)], [55, nf(55)]], 'north', [B[0], B[2]]);
  // under the NE porch, where the podium meets the east wing across the drive-through: the same wall up to the deck
  groundFace(kit, [[55, nf(55)], [59, driveFootpathZ(59)], [78.2, driveFootpathZ(78.2)]], 'porch');
  // the short west face where the plaza stands out in front of the library block
  groundFace(kit, [[20, -106.6], [20, nf(20)]], 'stub');
  // south face of the L1 inner court, towards Pie R Cube: glazed ground floor + glass balustrade on L1
  groundFace(kit, [[18.6, 17.25], [-8, 17.6]], 'south');
}

/**
 * Ground-floor face of the podium along a polyline (the podium on the left-hand side of a→b), plus the L1 edge on top.
 * 'north' (road side, optional door x-range), 'porch' (under the NE porch deck: wall only, up to the deck soffit),
 * 'stub' (granite wall + a plain parapet on L1), 'south' (glazed, glass balustrade on L1).
 */
function groundFace(kit: WorldKit, line: V2[], kind: 'north' | 'porch' | 'stub' | 'south', door?: [number, number]): void {
  const wall = col('#ebe7de');
  const lerp = (a: V2, b: V2, f: number): V2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const wallTop = kind === 'porch' ? DRIVE_THROUGH.clear : L1 - 0.65;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // wall runs, split round the door if it falls in this segment
    const runs: [V2, V2][] = [];
    let dA: V2 | null = null, dB: V2 | null = null;
    if (door && door[0] > Math.min(a[0], b[0]) && door[1] < Math.max(a[0], b[0])) {
      dA = lerp(a, b, (door[0] - a[0]) / (b[0] - a[0]));
      dB = lerp(a, b, (door[1] - a[0]) / (b[0] - a[0]));
      runs.push([a, dA], [dB, b]);
    } else runs.push([a, b]);
    for (const [p, q] of runs) {
      const rl = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (kind === 'north' || kind === 'stub') { graniteRoadWall(kit, q, p, L1 - 0.65, kind === 'stub'); continue; }
      kit.segBox('polished', p, q, 0, 0.6, 0.36, col('#2f3133'), 0.15, 0, 0.5);
      kit.segBox('plaster', p, q, 0.6, wallTop, 0.3, wall, kind === 'south' ? 0.3 : 0.15, 0, 0.5);
      if (kind === 'south') {
        kit.segBox('glass', p, q, 0.6, L1 - 1.3, 0.06, col('#33414c'), 0.12);
        const n = Math.floor(rl / 2);
        for (let k = 0; k <= n; k++) {
          const c = lerp(p, q, k / n);
          kit.box('polished', c[0], (L1 - 0.65) / 2, c[1] - 0.25, 0.7, L1 - 0.65, 0.7, 0, col('#b9b7b1'), 0.5);
        }
        continue;
      }
      // dark slot windows with mullions, fire cabinets; AC louvre grilles on the long road runs
      kit.segBox('glass', p, q, 1.0, 2.3, 0.06, col('#2c3740'), -0.02);
      const n = Math.floor(rl / 1.5);
      for (let k = 1; k < n; k++) {
        const c = lerp(p, q, k / n);
        kit.segBox('metal', [c[0] - 0.04, c[1]], [c[0] + 0.04, c[1]], 1.0, 2.3, 0.1, col('#2b2f33'), -0.03);
        if (k % 6 === 3) kit.box('stone', c[0], 1.0, c[1] + 0.05, 0.55, 0.9, 0.12, 0, col('#c1261c'));
      }
    }
    if (dA && dB) {
      // road door into the ground-floor wing: wall over the opening, a small canopy, a navy name plate
      kit.segBox('flamed', dA, dB, 2.6, wallTop, 0.3, col('#b4b3ae'), 0.15, 0, 1);
      kit.segBox('stone', dA, dB, 2.72, 2.86, 1.3, col('#e8e2d5'), -0.5, 0.6);
      const m = lerp(dA, dB, 0.5);
      kit.box('plaster', m[0], 3.35, m[1] - 0.03, 1.6, 0.36, 0.06, Math.atan2(-(dB[1] - dA[1]), dB[0] - dA[0]), col('#1f2b45'));
      kit.collision.addPolygon(segPoly(dA, dB, 0.3, 0.15), L1 - GJB_G.slab - 2.6, 'concrete', 'wall', 2.6);
    }
    if (kind === 'porch' || kind === 'north') continue; // the road deck lies on both
    kit.segBox('stone', a, b, L1 - 0.65, L1 + 0.08, 0.5, CHARCOAL, 0.22);
    if (kind === 'stub') {
      kit.segBox('stone', a, b, L1 + 0.08, L1 + 0.95, 0.3, PLANTER_GREY, 0.15);
      kit.segBox('stone', a, b, L1 + 0.95, L1 + 1.05, 0.4, col('#2c2e30'), 0.15);
      kit.collision.addPolygon(segPoly(a, b, 0.3, 0.15), 1.1, 'concrete', 'parapet', L1);
    } else {
      kit.segBox('glass', a, b, L1 + 0.1, L1 + 1.1, 0.04, col('#6f8290'), 0.4);
      kit.segBox('metal', a, b, L1 + 1.1, L1 + 1.16, 0.08, col('#9aa0a6'), 0.4);
      kit.collision.addPolygon(segPoly(a, b, 0.3, 0.4), 1.1, 'concrete', 'parapet', L1);
    }
  }
}

// ------------------------------------------------------------------------------------------------ the Quad (on L1)
function quad(kit: WorldKit, signs: SignUVs): void {
  const Q = QUAD;
  const y0 = Q.floorY;
  const polished = (x: number, z: number) => kit.buf('polished', x, z);
  // floor pattern (tour frames key_1150, key_0606, uxqjCJBCP_g 11:33): a checkerboard strip of dark and light granite
  // squares down the axis between thin dark borders, and wide dark bands across the Quad every 15 m
  const y = y0 + 0.052;
  const midX = (Q.minX + Q.maxX) / 2, cs = 4, cz0 = Q.minZ + 1.5, rows = Math.floor((Q.maxZ - Q.minZ - 3) / cs);
  const rect4 = (x0: number, z0: number, x1: number, z1: number): V2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  for (let r = 0; r < rows; r++) {
    const z = cz0 + r * cs, x = r % 2 ? midX : midX - cs;
    polished(x + cs / 2, z + cs / 2).flatPoly(rect4(x, z, x + cs, z + cs), y + 0.002, BAND, 2);
  }
  for (const bx of [midX - cs - 0.35, midX + cs + 0.05]) polished(bx, -55).flatPoly(rect4(bx, cz0, bx + 0.3, cz0 + rows * cs), y + 0.002, BAND, 2);
  for (let z = Q.minZ + 7.5; z < Q.maxZ; z += 15) {
    for (const [x0, x1] of [[Q.minX + 2.2, midX - cs - 0.35], [midX + cs + 0.35, Q.maxX - 2.2]]) polished((x0 + x1) / 2, z).flatPoly(rect4(x0, z - 0.7, x1, z + 0.7), y, BAND, 2);
  }
  // arcade step lip along both column lines
  for (const x of [Q.minX + 0.45, Q.maxX - 0.45]) kit.box('polished', x, y0 + 0.08, (Q.minZ + Q.maxZ) / 2, 1.6, 0.16, Q.maxZ - Q.minZ, 0, col('#b9bab6'), 0.5);
  // double-height colonnades on L1: white granite shafts on dark granite bases, blue banners on every 2nd column
  const n = Math.round((Q.maxZ - Q.minZ) / Q.colSpacing);
  const shaftH = Q.colHeight - 1.2 - 0.4;
  for (const [x, face] of [[Q.minX + 0.45, 1], [Q.maxX - 0.45, -1]] as [number, number][]) {
    for (let k = 0; k < n; k++) {
      const z = Q.minZ + Q.colSpacing / 2 + k * Q.colSpacing;
      kit.box('polished', x, y0 + 0.6, z, 1.02, 1.2, 1.02, 0, DARK_GRANITE, 0.5);
      kit.box('polished', x, y0 + 1.2 + shaftH / 2, z, Q.colSize, shaftH, Q.colSize, 0, WHITE_GRANITE, 0.5);
      kit.box('stone', x, y0 + Q.colHeight - 0.2, z, 1.0, 0.4, 1.0, 0, col('#e2e0da'));
      kit.collision.addCircle(x, z, 0.62, Q.colHeight, 'concrete', 'column', y0);
      if (k % 2 === 0) kit.signQuad(signs.quadBanner[k % 3], x + face * (Q.colSize / 2 + 0.03), y0 + 4.6, z, 0.78, 2.6, face, 0, false);
      else {
        // small wall-mounted light on the Quad face of the column
        kit.box('emissive', x + face * (Q.colSize / 2 + 0.06), y0 + 3.4, z, 0.12, 0.3, 0.18, 0, col('#ffffff'));
        if (k % 4 === 1) kit.lampPoints.push(new THREE.Vector3(x + face * 1.2, y0 + 3.4, z));
      }
    }
  }
  // the thick white beam on top of the columns carries an open gallery in front of the set-back upper floors (layout.ts
  // GJB_GALLERY), behind a dark perforated-metal railing (key_1150; uxqjCJBCP_g 11:33): slab, terracotta soffit, rail
  const gz = (Q.minZ + Q.maxZ) / 2, gl = Q.maxZ - Q.minZ, gY = GJB_ARCADE_TOP, gw = GJB_GALLERY + 0.25;
  for (const [x, face] of [[Q.minX, 1], [Q.maxX, -1]] as [number, number][]) {
    const xc = x + face * (0.25 - gw / 2);
    kit.box('stone', xc, gY + 0.45, gz, gw, 0.9, gl, 0, col('#e6e0d2'));
    kit.box('stone', xc, gY - 0.01, gz, gw - 0.02, 0.02, gl, 0, col('#8a4a36'));
    kit.collision.addPolygon(rect4(Math.min(xc - gw / 2, xc + gw / 2), Q.minZ, Math.max(xc - gw / 2, xc + gw / 2), Q.maxZ), 0.9, 'concrete', 'gallery', gY);
    const rx = x + face * 0.2;
    kit.box('metal', rx, gY + 1.45, gz, 0.05, 1.1, gl, 0, col('#34383c'));
    for (let z = Q.minZ + 0.2; z < Q.maxZ; z += 1.5) kit.box('metal', rx - face * 0.05, gY + 1.45, z, 0.06, 1.1, 0.06, 0, col('#26292c'));
    kit.box('metal', rx, gY + 2.03, gz, 0.1, 0.06, gl, 0, col('#9aa0a6'));
    kit.collision.addPolygon(rect4(rx - 0.05, Q.minZ, rx + 0.05, Q.maxZ), 1.15, 'metal', 'parapet', gY + 0.9);
  }
  // black cube planters with fiddle-leaf figs / palms in one row beside the checkerboard strip, 5 m apart
  for (let z = Q.minZ + 5; z <= Q.maxZ - 5; z += 5) raisedPlanter(kit, midX + cs + 1.3, z, 0.85, y0);
  // south end: glass gallery bridge above the 2-storey dark base
  kit.box('glass', (Q.minX + Q.maxX) / 2, y0 + 10.8, -12.6, Q.maxX - Q.minX + 4, 3.4, 3.8, 0, col('#50626f'));
  kit.box('stone', (Q.minX + Q.maxX) / 2, y0 + 12.65, -12.6, Q.maxX - Q.minX + 4.4, 0.3, 4.2, 0, col('#e6e0d2'));
  kit.box('stone', (Q.minX + Q.maxX) / 2, y0 + 9.0, -12.6, Q.maxX - Q.minX + 4.4, 0.35, 4.2, 0, col('#e6e0d2'));
  // the inner court (L1, south-west of the Quad): a few planters + a granite bench block
  for (const [x, z] of [[-2, -8], [8, -8], [-2, 6], [8, 6]] as V2[]) raisedPlanter(kit, x, z, 0.85, y0);
  kit.box('polished', 3, y0 + 0.23, -1, 2.4, 0.45, 0.5, 0, col('#8e8e8b'), 0.5);
}

// ------------------------------------------------------------------------------------------------ covered plaza (on L1)
function coveredPlaza(kit: WorldKit, signs: SignUVs): void {
  const P = COVERED_PLAZA;
  const y0 = L1;
  const roofY = P.roofY;
  // yellow-wood clad columns with dark grey bases
  const colsX = [26.5, 34, 41.5, 49];
  const colsZ = [-97.5, -103.8];
  for (const x of colsX) for (const z of colsZ) {
    if (z < plazaParapetZ(x) + P.pergolaDepth + 0.8) continue;
    kit.box('stone', x, y0 + 0.55, z, 1.34, 1.1, 1.34, 0, col('#4a4f55'));
    kit.box('wood', x, (y0 + 1.1 + roofY) / 2, z, 1.2, roofY - y0 - 1.1, 1.2, 0, YELLOW_WOOD, 0.4);
    for (const [dx, dz] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) kit.box('dark', x + dx, (y0 + 1.1 + roofY) / 2, z + dz, dx ? 0.006 : 0.014, roofY - y0 - 1.1, dz ? 0.006 : 0.014, 0, SEAM, 0); // veneer panel seams
    kit.collision.addCircle(x, z, 0.8, roofY - y0, 'wood', 'column', y0);
  }
  // the wall of the missing: a long pinboard on steel legs, put up between the columns after the outbreak (posters: dressing/gjb.ts)
  kit.box('paint', 30.85, y0 + 1.38, -97.08, 3.7, 1.24, 0.05, 0, col('#a98a5e'));
  for (const h of [0.74, 2.02]) kit.box('wood', 30.85, y0 + h, -97.08, 3.8, 0.06, 0.08, 0, col('#6b4a30'));
  for (const x of [28.98, 30.85, 32.72]) { kit.box('metal', x, y0 + 1.04, -97.12, 0.05, 2.08, 0.05, 0, col('#3a3f45')); kit.box('metal', x, y0 + 0.03, -97.12, 0.06, 0.06, 0.62, 0, col('#3a3f45')); }
  kit.collision.addSegment([28.95, -97.1], [32.75, -97.1], 0.12, 2.05, 'wood', 'prop', y0);
  // slate-grey steel beams under the roof slab
  const zS = P.southZ, zN = (x: number) => plazaParapetZ(x) + P.pergolaDepth;
  for (const x of [P.minX + 0.4, ...colsX, P.maxX - 0.4]) kit.buf('metal', x, -100).beam([x, roofY - 0.45, zN(x)], [x, roofY - 0.45, zS], 0.5, 0.9, SLATE);
  for (const z of colsZ) kit.box('metal', (P.minX + P.maxX) / 2, roofY - 0.45, z, P.maxX - P.minX, 0.9, 0.5, 0, SLATE);
  kit.buf('metal', 37, -95).beam([P.minX, roofY - 0.6, zS], [P.maxX, roofY - 0.6, zS], 0.6, 1.2, col('#3f454c'));
  // (the open terrace north of it, with the pergola and the planters, lies over the road: gjb/roaddeck.ts)
  // paper cone-lamp clusters hanging under the roof
  const lamps = kit.instSet('coneLamp', () => {
    const g = new THREE.ConeGeometry(0.26, 0.5, 9, 1, true).translate(0, -0.25, 0);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(1, 0.85, 0.62), emissiveIntensity: 0 });
    kit.updatables.push(() => { m.emissiveIntensity = (0.1 + worldUniforms.uNight.value * 1.4) * worldUniforms.uPower.value; });
    return { geo: g, mat: m, cast: false, colored: true };
  });
  const white = col('#f2eee6'), tan = col('#b07a45');
  for (const [cx, cz] of [[30, -99.5], [38, -101.5], [46, -99.5]] as V2[]) {
    kit.lampPoints.push(new THREE.Vector3(cx, y0 + 6.5, cz));
    for (let i = 0; i < 36; i++) {
      const h1 = hash2(cx * 13 + i * 7.1, cz * 3 + i * 1.3), h2 = hash2(i * 3.7 + cx, cz * 1.9 - i);
      const a = h1 * Math.PI * 2, rr = Math.sqrt(h2) * 3.2;
      const y = y0 + 8.6 - h2 * 2.6 - (1 - rr / 3.2) * 0.8;
      kit.addInst(lamps, new THREE.Vector3(cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr), a, 0.8 + h1 * 0.5, h2 > 0.62 ? tan : white);
      kit.buf('metal', cx, cz).beam([cx + Math.cos(a) * rr, roofY - 0.9, cz + Math.sin(a) * rr], [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr], 0.012, 0.012, col('#222'));
    }
  }
  // west wall under the roof: charcoal, and along it the long navy event backdrop on a low red stage (2025 tour 10:16, 10:36)
  kit.box('white', P.minX + 0.12, (y0 + roofY) / 2, -99.6, 0.24, roofY - y0, 9.2, 0, col('#41464c'));
  kit.box('stone', P.minX + 0.2, y0 + 0.5, -99.6, 0.3, 1.0, 9.2, 0, CHARCOAL);
  kit.box('paint', P.minX + 0.5, y0 + 0.11, -99.9, 0.76, 0.22, 8.6, 0, col('#6e2430'));
  kit.box('dark', P.minX + 0.5, y0 + 1.62, -99.9, 0.1, 2.72, 8.5, 0, col('#15181d'));
  kit.signQuad(signs.quadStage, P.minX + 0.565, y0 + 1.62, -99.9, 8.46, 2.68, 1, 0, false);
  kit.collision.addPolygon([[P.minX, -104.2], [P.minX + 0.88, -104.2], [P.minX + 0.88, -95.6], [P.minX, -95.6]], 3.0, 'metal', 'prop', y0);
  // (the dark wall zone on the east side of the plaza is stair core S1, gjb/ground.ts)
}

// ------------------------------------------------------------------------------------------------ north-east porch (L1) over the drive-through
/**
 * The L1 porch over the drive-through: deck (top = L1, soffit = the drive-through ceiling), roof at L1 + 5.2, the
 * red-brown wood frame set back on its east face, the planter band over the drive-through's east mouth. The ramp landing
 * (gjb/eastplaza.ts) runs along the open deck in front of the frame; from here you walk west into the covered plaza and
 * south into the Quad. (GJB_NOTES §2; March 2026 walk 2:46)
 */
function nePorch(kit: WorldKit, signs: SignUVs): void {
  const D = DRIVE_THROUGH;
  const NO = driveNorthZ, FS = driveFootpathZ;
  const x0 = D.x0, x1 = D.x1;
  const deck: V2[] = [[x0, NO(x0)], [x1, NO(x1)], [x1, FS(x1)], [59, FS(59)], [x0, plazaParapetZ(x0)]];
  const cx = (x0 + x1) / 2, cz = NO(cx) + 6;
  // deck: granite top on L1 (continuing the covered plaza floor), dark grey soffit with downlights over the road (old tour
  // 0540), charcoal edge fascia
  kit.buf('polished', cx, cz).flatPoly(deck, L1 + 0.045, col('#aeafab'), 2);
  kit.buf('stone', cx, cz).flatPoly(deck, D.clear, col('#45484c'), 2, true);
  kit.segBox('stone', [x0, NO(x0)], [x1, NO(x1)], D.clear, L1 + 0.05, 0.35, CHARCOAL, -0.17);
  kit.collision.addPolygon(deck, L1 - D.clear, 'concrete', 'deck', D.clear);
  // porch roof: it covers the deck west of xR only (the deck's east end is open, the front ramp lands there); white-grey
  // soffit, a flat grey slab over a terracotta picture frame that is as high as the colonnade's beam (cFQA 0:37)
  const xR = 71, rY = 12.4, rT = 1.7;
  const roof: V2[] = [[x0, NO(x0) - 0.3], [xR, NO(xR) - 0.3], [xR, FS(xR)], [59, FS(59)], [x0, plazaParapetZ(x0)]];
  kit.buf('concrete', cx, cz).flatPoly(roof, rY + rT, col('#a39f96'), 2);
  kit.buf('wood', cx, cz).flatPoly(roof, rY, col('#94624c'), 2, true);
  kit.segBox('white', roof[0], roof[1], rY, rY + rT, 0.3, col('#8d9093'), 0.15, 0.3);
  kit.segBox('white', roof[0], roof[4], rY, rY + rT, 0.3, col('#8d9093'), 0.15, 0.3);
  kit.collision.addPolygon(roof, rT, 'concrete', 'porch_roof', rY);
  // granite-clad columns along the north kerb under the deck, skipping the MRD loop-road mouth
  for (const x of [56.5, 63.5, 76.6]) {
    const z = NO(x) + 0.65;
    kit.box('polished', x, D.clear / 2, z, 1.05, D.clear, 1.05, 0, col('#b9b7b1'), 0.5);
    kit.collision.addCircle(x, z, 0.65, D.clear, 'concrete', 'column');
  }
  // red-brown wood frame on the roof's east edge, its legs on a charcoal granite foot, and the grey slab that sails over it
  const fz0 = NO(xR) - 0.4, fz1 = FS(xR) - 0.05, fzc = (fz0 + fz1) / 2, fl = fz1 - fz0;
  const WOODRED = col('#65463f');
  kit.box('wood', xR + 0.35, rY + rT - 0.85, fzc, 1.3, 1.7, fl, 0, WOODRED, 0.5);
  for (const z of [fz0 + 0.6, fz1 - 0.6]) {
    kit.box('wood', xR + 0.35, (L1 + 1.3 + rY) / 2, z, 1.3, rY - L1 - 1.3, 1.2, 0, WOODRED, 0.5);
    kit.box('stone', xR + 0.35, L1 + 0.65, z, 1.34, 1.3, 1.24, 0, col('#4b4e52'), 0.5);
    for (const y of [L1 + 3.4, L1 + 5.0]) kit.box('dark', xR + 0.35, y, z, 1.312, 0.014, 1.212, 0, col('#40231c'));
  }
  kit.box('white', xR - 0.2, rY + rT + 0.17, fzc - 0.3, 3.4, 0.34, fl + 1.2, 0, col('#8d9093'));
  for (const z of [fz0 + 0.6, fz1 - 0.6]) kit.collision.addPolygon([[xR - 0.3, z - 0.6], [xR + 1, z - 0.6], [xR + 1, z + 0.6], [xR - 0.3, z + 0.6]], rY - L1, 'concrete', 'frame', L1);
  // the blank white wall of the east wing beside the frame, from the landing's floor to the blue-grey storeys (GJB tour 1:56)
  kit.segBox('white', [xR + 1, FS(xR + 1)], [82.2, FS(82.2)], L1 - 0.6, GJB_EAST.beam1 + 0.1, 0.3, col('#ecebe6'), -0.12, 0, 0.5);
  // slate planter band across the drive-through's east mouth, planted with heliconia (cFQA 2:46, GJB tour 1:56)
  const x = x1;
  const zNo = NO(x) - 0.4, zSo = FS(x) - 0.05;
  const zc = (zNo + zSo) / 2, span = zSo - zNo, bY = D.clear - 0.6, bT = L1 + 0.95;
  kit.box('white', x + 0.8, (bY + bT) / 2, zc, 1.6, bT - bY, span, 0, col('#3b4048'));
  kit.box('polished', x + 0.8, bT + 0.03, zc, 1.72, 0.06, span, 0, CHARCOAL);
  for (let z = zNo + 1.2; z < zSo - 0.4; z += 1.2) kit.box('dark', x + 1.605, (bY + bT) / 2, z, 0.012, bT - bY, 0.02, 0, col('#24272c'));
  heliconiaRow(kit, [x + 0.8, zNo + 0.35], [x + 0.8, zSo - 0.3], bT + 0.05, 1.2, 0.85);
  kit.collision.addPolygon([[x, zNo], [x + 1.6, zNo], [x + 1.6, zSo], [x, zSo]], bT - bY, 'concrete', 'parapet', bY);
  porchWalls(kit, signs, xR, rY);
}

// ------------------------------------------------------------------------------------------------ drive-through (ground floor)
function driveThrough(kit: WorldKit): void {
  const D = DRIVE_THROUGH;
  // ceiling light strips under the porch deck
  for (let x = D.x0 + 3; x < D.x1 - 1; x += 5) {
    const z = pesRdZ(x);
    kit.box('emissive', x, D.clear - 0.04, z, 2.2, 0.06, 0.25, 0, col('#ffffff'));
    kit.box('emissive', x, D.clear - 0.04, z + 4.8, 1.2, 0.06, 0.2, 0, col('#ffffff'));
  }
  // red fire-extinguisher cabinets along the building wall
  for (let x = D.x0 + 6; x < D.x1 - 2; x += 9) {
    const z = driveFootpathZ(x) - 0.15;
    kit.box('stone', x, 1.0, z, 0.55, 0.9, 0.3, 0, col('#c1261c'));
  }
  // footpath kerb (building side)
  kit.segBox('stone', [D.x0, pesRdZ(D.x0) + 4.1], [D.x1, pesRdZ(D.x1) + 4.1], 0, 0.16, 0.3, col('#9c9c9a'));
}

// ------------------------------------------------------------------------------------------------ roof slabs of the Quad wings
function fascia(kit: WorldKit): void {
  for (const b of BUILDINGS) {
    if (b.style !== 'gjbcQuad') continue;
    const top = b.top ?? (b.floorH ?? 4.4) * b.floors;
    addLedgesAt(b.poly, [top + 0.05], 0.5, 0.25, kit.buf('stone', b.poly[0][0], b.poly[0][1]), col('#e8e2d5'), 3);
  }
}
