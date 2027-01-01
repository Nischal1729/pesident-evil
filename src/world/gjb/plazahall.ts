/**
 * The covered plaza's upper half and its east side: terracotta ceiling panels between slate beams, the steel footbridge
 * across it at second-floor height, the band of white and brown cone lamps beyond the bridge, and the east wall: clear
 * glazing between pylons of pale granite, a slate beam over them, frosted panes above.
 * Source: tour 11:08–11:29 (2025), heights scaled to our 9 m ceiling from the frames at 11:21 and 11:22.
 * Not seen: where the bridge lands on either side. It is scenery, nothing leads onto it. The stair behind the east wall is
 * ours (gjb/ground.ts); the real room there is an empty glazed hall.
 */
import * as THREE from 'three';
import type { WorldKit } from '../kit';
import { hash2 } from '../geom';
import { COVERED_PLAZA, GJB_G, GJB_L1, plazaParapetZ, type V2 } from '../layout';
import { worldUniforms } from '../materials';
import { coated } from '../surfaces/detail';
import { curtain, FACE } from './faceKit';
import { rect } from './util';

const col = (c: string) => new THREE.Color(c);
const SLATE = col('#a6a9b0'), GIRDER = col('#33363c'), FLANGE = col('#b9bcc0'), PANEL = col('#a8613f'), PYLON = col('#dcd8cd'), BASE = col('#4a4f55');
const L1 = GJB_L1, P = COVERED_PLAZA, ROOF = P.roofY;

/** Main beams stand on the columns, secondary ones halve the bays; a panel hangs in every field between them. */
export function plazaCeiling(kit: WorldKit, colsX: number[], colsZ: number[]): void {
  const zS = P.southZ, zN = (x: number) => plazaParapetZ(x) + P.pergolaDepth;
  const main = [P.minX + 0.4, ...colsX, P.maxX - 0.4], xs: [number, number][] = [];
  main.forEach((x, i) => { xs.push([x, 0.7]); if (i < main.length - 1) xs.push([(x + main[i + 1]) / 2, 0.4]); });
  for (const [x, w] of xs) kit.buf('white', x, -100).beam([x, ROOF - 0.42, zN(x)], [x, ROOF - 0.42, zS], w, w > 0.5 ? 0.84 : 0.6, SLATE);
  for (const z of colsZ) kit.box('white', (P.minX + P.maxX) / 2, ROOF - 0.44, z, P.maxX - P.minX, 0.86, 0.7, 0, SLATE);
  kit.buf('white', 37, -95).beam([P.minX, ROOF - 0.6, zS], [P.maxX, ROOF - 0.6, zS], 0.6, 1.2, SLATE);
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1][0] + xs[i - 1][1] / 2 + 0.12, b = xs[i][0] - xs[i][1] / 2 - 0.12, m = (a + b) / 2;
    for (const [z0, z1] of [[colsZ[0] + 0.47, zS - 0.42], [colsZ[1] + 0.47, colsZ[0] - 0.47], [NaN, colsZ[1] - 0.47]]) {
      const na = z0 === z0 ? z0 : zN(a) + 0.2, nb = z0 === z0 ? z0 : zN(b) + 0.2;
      if (z1 - Math.max(na, nb) < 0.5) continue;
      kit.buf('boards', m, z1).flatPoly([[a, na], [b, nb], [b, z1], [a, z1]], ROOF - 0.14, PANEL, 1.4, true);
      for (const z of z1 - na > 3 ? [na + 1.2, z1 - 1.2] : [(na + z1) / 2]) kit.box('emissive', m, ROOF - 0.145, z, 0.11, 0.012, 0.11, 0, col('#ffffff'));
    }
  }
}

/** The footbridge: two dark girders on pale flanges, joists between them, glass rails; one beam under it at the east end. */
export function plazaBridge(kit: WorldKit, xBeam: number): void {
  const x0 = P.minX + 0.24, x1 = GJB_G.core[0] - 0.05, xm = (x0 + x1) / 2, l = x1 - x0, zN = -102.2, zS = -99.2, zm = (zN + zS) / 2, y0 = L1 + 5.2, y1 = y0 + 0.95;
  for (const z of [zN, zS]) {
    kit.box('white', xm, (y0 + y1) / 2 + 0.03, z, l, y1 - y0, 0.12, 0, GIRDER);
    kit.box('white', xm, y0 + 0.02, z, l, 0.05, 0.42, 0, FLANGE); kit.box('white', xm, y1 + 0.03, z, l, 0.06, 0.34, 0, GIRDER);
    kit.box('glass', xm, y1 + 0.6, z, l, 0.96, 0.02, 0, col('#7d8d92')); kit.box('metal', xm, y1 + 1.1, z, l, 0.045, 0.05, 0, FLANGE);
    for (let x = x0 + 1; x < x1; x += 1.9) kit.box('metal', x, y1 + 0.55, z + (z === zN ? 0.05 : -0.05), 0.045, 1.1, 0.03, 0, FLANGE);
    // spliced flanges: plates with bolt heads
    for (let x = x0 + 5.2; x < x1 - 2; x += 8.4) { kit.box('metal', x, y0 - 0.012, z, 1.1, 0.02, 0.36, 0, col('#cfd2d5')); for (let k = 0; k < 8; k++) kit.box('dark', x - 0.42 + (k % 4) * 0.28, y0 - 0.026, z + (k < 4 ? -0.1 : 0.1), 0.05, 0.014, 0.05, 0, GIRDER); }
  }
  for (let x = x0 + 0.6; x < x1; x += 1.2) kit.box('dark', x, y1 - 0.26, zm, 0.09, 0.3, zS - zN - 0.12, 0, col('#23262b'));
  kit.box('stone', xm, y1 - 0.05, zm, l, 0.12, zS - zN, 0, col('#5a5d61'));
  kit.collision.addPolygon(rect(x0, zN, x1, zS), y1 + 1.1 - y0, 'metal', 'roof', y0);
  kit.box('white', xBeam, L1 + 4.84, -100.1, 0.62, 0.72, 7.6, 0, SLATE);
}

/** Cone lamps in a loose band across the plaza, south of the bridge. */
export function plazaLamps(kit: WorldKit, colsX: number[]): void {
  // the brown ones are woven and let hardly any light through
  const lamp = (key: string, day: number, night: number) => kit.instSet(key, () => {
    const g = new THREE.ConeGeometry(0.27, 0.56, 9, 1, true).translate(0, -0.28, 0);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(1, 0.85, 0.62), emissiveIntensity: 0 });
    kit.updatables.push(() => { m.emissiveIntensity = (day + worldUniforms.uNight.value * night) * worldUniforms.uPower.value; });
    return { geo: g, mat: m, cast: false, colored: true };
  });
  const pale = lamp('coneLamp', 0.1, 1.4), dark = lamp('coneLampBrown', 0, 0.035), white = col('#e9e6df'), brown = col('#6d4a36');
  for (const x of [28, 37.5, 47]) kit.lampPoints.push(new THREE.Vector3(x, L1 + 4.6, -96.6));
  for (let row = 0; row < 3; row++) for (let k = 0; k < 32; k++) {
    const h1 = hash2(k * 7.1 + row, row * 3.3 + 1.7), h2 = hash2(k * 1.9 + 4.2, row * 5.1 + k), x = 21.4 + k * 1.02 + row * 0.34 + (h1 - 0.5) * 0.3, z = -98.7 + row * 1.35 + (h2 - 0.5) * 0.4;
    if (colsX.some((c) => Math.abs(c - x) < 1.0 && z < -96.5)) continue;
    const y = L1 + 4.75 + h2 * 0.9 - (row % 2) * 0.35;
    const b = (k + row) % 3 === 1;
    kit.addInst(b ? dark : pale, new THREE.Vector3(x, y, z), h1 * 6.28, 0.85 + h1 * 0.35, b ? brown : white);
    kit.buf('metal', x, z).beam([x, ROOF - 0.3, z], [x, y - 0.02, z], 0.01, 0.01, col('#222222'));
  }
}

/** The west face of the stair core, seen from the plaza: `x` = its outer face, opening of the stair door [z0, z1]. */
export function plazaEastWall(kit: WorldKit, x: number, door: V2, doorH: number, top: number): void {
  const S = GJB_G.core, a: V2 = [x, S[1] - 0.1], b: V2 = [x, S[3] + 0.1], at = (z: number) => z - a[1]; // the plaza lies on the left of a→b
  const w = 1.0, pyl = [S[1] + 0.4, (door[0] + S[1]) / 2 + 2.7]; // pylons' centres: north end, between the bays
  const glass = { glass: coated(col('#99a2a6')), deep: 0.1, mull: 0.06 }, H = 5.0;
  const bays: [number, number][] = [[pyl[0] + w / 2, pyl[1] - w / 2], [pyl[1] + w / 2, b[1] - 0.06]];
  for (const [i, [z0, z1]] of bays.entries()) {
    const n = i ? 0.95 : (z1 - z0) / 6;
    if (i === 0) curtain(kit, a, b, { s0: at(z0), s1: at(z1), y0: L1 + 0.12, y1: L1 + H }, -0.06, [['g', n]], [L1 + 1.3, L1 + 2.7, L1 + 3.9], glass);
    else { // round the stair door
      curtain(kit, a, b, { s0: at(z0), s1: at(door[0]), y0: L1 + 0.12, y1: L1 + doorH }, -0.06, [['g', n]], [], glass);
      curtain(kit, a, b, { s0: at(z0), s1: at(z1), y0: L1 + doorH, y1: L1 + H }, -0.06, [['g', n]], [L1 + 3.9], glass);
      kit.box('metal', x - 0.09, L1 + doorH, (door[0] + door[1]) / 2, 0.16, 0.12, door[1] - door[0] + 0.12, 0, FACE.FRAME);
      for (const z of door) kit.box('metal', x - 0.09, L1 + doorH / 2, z, 0.16, doorH, 0.08, 0, FACE.FRAME);
    }
    if (i === 0) kit.box('stone', x - 0.09, L1 + 0.06, (z0 + z1) / 2, 0.2, 0.12, z1 - z0, 0, col('#25272a'));
  }
  for (const z of pyl) {
    kit.box('granite', x - 0.2, L1 + (0.9 + H) / 2, z, 0.44, H - 0.9, w, 0, PYLON, 0.5); kit.box('stone', x - 0.21, L1 + 0.45, z, 0.5, 0.9, w + 0.06, 0, BASE);
    kit.collision.addPolygon(rect(x - 0.44, z - w / 2, x + 0.02, z + w / 2), H, 'concrete', 'wall', L1);
  }
  // slate beam, frosted panes over the large bay, dark glass over the door's bay, slate up to the ceiling
  const slate = (y0: number, y1: number, z0: number, z1: number, d = 0.22) => kit.box('white', x - d / 2, (y0 + y1) / 2, (z0 + z1) / 2, d, y1 - y0, z1 - z0, 0, SLATE);
  slate(L1 + H, L1 + 6.0, a[1], b[1], 0.5); slate(L1 + 7.7, top, a[1], b[1]);
  const [z0, z1] = [bays[0][0] - 0.1, bays[0][1] + 0.1];
  slate(L1 + 6.0, L1 + 7.7, a[1], z0); slate(L1 + 6.0, L1 + 7.7, z1, z1 + 0.7);
  kit.box('white', x - 0.05, L1 + 6.85, (z0 + z1) / 2, 0.06, 1.7, z1 - z0, 0, col('#cdd2cc'));
  for (let k = 0; k <= 8; k++) kit.box('metal', x - 0.1, L1 + 6.85, z0 + ((z1 - z0) * k) / 8, 0.06, 1.7, 0.05, 0, FACE.FRAME);
  for (const y of [6.03, 7.67]) kit.box('metal', x - 0.1, L1 + y, (z0 + z1) / 2, 0.06, 0.06, z1 - z0, 0, FACE.FRAME);
  curtain(kit, a, b, { s0: at(z1 + 0.7), s1: at(b[1]) - 0.02, y0: L1 + 6.0, y1: L1 + 7.7 }, -0.06, [['g', 1]], [], glass);
  kit.box('emissive', x - 0.12, L1 + 7.0, (z1 + 0.7 + b[1]) / 2, 0.015, 0.03, b[1] - z1 - 1.2, 0, col('#ffffff'));
}
