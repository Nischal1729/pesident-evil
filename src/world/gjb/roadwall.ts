/**
 * The wall of the east wing at the drive-through, under the north-east porch: cream cladding with two long slot windows at
 * chest height, a band of dark glass up to the soffit, a planted strip at its foot, one red hydrant cabinet on a post in a
 * bed of its own on the footpath. In front of the deck above it: two LED speed displays between the plants.
 * Sources: old tour 5:36–5:41 and March 2024 walk 10:38–10:42 (the same in both); positions along the wall measured in the
 * 2024 frame, scaled to our 19 m. Not seen in the 2026 video. Behind the glass: the entrance lobby and its ramp.
 */
import * as THREE from 'three';
import type { WorldKit } from '../kit';
import { DIP_FOOT } from '../dip';
import { placed } from '../raise';
import { heliconiaRow, tuftSet } from '../landscape';
import { rng } from '../geom';
import type { SignUVs } from '../signs';
import { DRIVE_THROUGH, driveFootpathZ, driveNorthZ, GJB_L1, pesRdZ, type V2 } from '../layout';
import { curtain, dist, FACE, skin } from './faceKit';

const col = (c: string) => new THREE.Color(c);

const xE = 78.2, xW = 59, WA: V2 = [xE, driveFootpathZ(xE)], WB: V2 = [xW, driveFootpathZ(xW)], WL = dist(WA, WB);
/** Openings of the wall, metres along it from its east end. */
export const ROAD_WINDOWS = { band: { s0: 1.7, s1: WL - 0.05, y0: 2.12, y1: DRIVE_THROUGH.clear - 0.02 }, /** what the lobby behind leaves open of the band: height, and one window to a bay */ panes: [2.15, 4.1] as V2, bays: [[1.9, 4.9], [7.2, 11.2], [14.2, 15.7]] as V2[], slots: [{ s0: 1.7, s1: 6.7, y0: 0.6, y1: 1.3 }, { s0: 9.1, s1: 14.7, y0: 0.62, y1: 1.9 }] };
/** Point `s` metres along the wall from its east end, `o` metres in front of its outer face. */
export function roadWallAt(s: number, o: number): V2 {
  const n: V2 = [(WB[1] - WA[1]) / WL, -(WB[0] - WA[0]) / WL]; // into the building
  return [WA[0] + ((WB[0] - WA[0]) * s) / WL - n[0] * o, WA[1] + ((WB[1] - WA[1]) * s) / WL - n[1] * o];
}

export function roadWall(kit: WorldKit, signs: SignUVs): void {
  const S = driveFootpathZ, C = DRIVE_THROUGH.clear;
  const a = WA, b = WB, L = WL, n: V2 = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], at = roadWallAt; // n: into the building
  const { band, slots } = ROAD_WINDOWS;
  placed(() => {
  skin(kit, 'clad', a, b, DIP_FOOT, C + 0.05, 0.35, [...slots, band], FACE.CREAM); kit.segBox('flamed', at(0, 0.03), at(L, 0.03), DIP_FOOT, 0.12, 0.1, FACE.GRANITE, 0, 0, 1); kit.segBox('polished', at(0, 0.04), at(L, 0.04), 0.12, 0.17, 0.14, FACE.NOSE);
  // (from x 59 on west: gjb/sideentry.ts)
  // (the glass itself is clear: the entrance lobby's windows, gjb/nelobby.ts)
  curtain(kit, a, b, band, 0.16, [['g', 1.6]], [], { open: true });
  for (const s of slots) curtain(kit, a, b, s, 0.24, [['g', 1.7]], [], { open: true });
  kit.collision.addPolygon([at(0, 0), at(L, 0), at(L, -0.4), at(0, -0.4)], C + 0.1 - DIP_FOOT, 'concrete', 'wall', DIP_FOOT);
  for (let k = 0; k < 3; k++) kit.segBox('metal', at(15.45, 0.01), at(16.15, 0.01), 1.0 + k * 0.42, 1.26 + k * 0.42, 0.04, col('#4b4037'));
  });

  // planted strip at the foot of the wall, and the bed with the hydrant near the kerb
  const tufts = tuftSet(kit, false), r = rng(77), soil = col('#3d3226'), KERB = col('#b9b7b1');
  kit.segBox('dark', at(0.3, 0.2), at(14.6, 0.2), 0, 0.07, 0.36, soil);
  kit.segBox('concrete', at(0.3, 0.42), at(14.6, 0.42), 0, 0.1, 0.07, KERB, 0, 0, 1);
  for (let s = 0.5; s < 14.5; s += 0.3) {
    const p = at(s, 0.19 + r() * 0.06), h = 0.2 + r() * 0.1;
    kit.addInst(tufts, new THREE.Vector3(p[0], 0.05, p[1]), r() * 6.28, new THREE.Vector3(h * 1.2, h, h * 1.2), new THREE.Color(0.5, 0.72, 0.5));
  }
  const kerbO = (s: number): number => S(at(s, 0)[0]) - pesRdZ(at(s, 0)[0]) - 4.1 - 0.62; // just inside the kerb stones
  const k0 = at(6.6, kerbO(6.6)), k1 = at(12.4, kerbO(12.4));
  kit.segBox('concrete', k0, k1, 0, 0.12, 0.62, KERB, 0, 0, 1);
  heliconiaRow(kit, at(7.5, kerbO(7.5)), at(12.3, kerbO(12.3)), 0.14, 0.5, 0.26);
  const h = at(6.95, kerbO(6.95)), rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), RED = col('#c3201d');
  kit.box('paint', h[0], 0.62, h[1], 0.09, 1.1, 0.09, rot, RED);
  kit.box('paint', h[0], 1.36, h[1], 0.56, 0.62, 0.26, rot, RED);
  const f: V2 = [h[0] - n[0] * 0.135, h[1] - n[1] * 0.135];
  kit.box('paint', f[0], 1.38, f[1], 0.44, 0.42, 0.012, rot, col('#e9e6df')); kit.box('metal', f[0], 1.38, f[1], 0.2, 0.2, 0.03, rot, RED);
  kit.collision.addCircle(h[0], h[1], 0.25, 1.7, 'metal', 'prop');

  // LED speed displays standing in the planter band over the mouth, facing the entry road
  const x = DRIVE_THROUGH.x1 + 1.25, z0 = S(DRIVE_THROUGH.x1), z1 = driveNorthZ(DRIVE_THROUGH.x1), y = GJB_L1 + 1.62;
  [0.36, 0.68].forEach((t, i) => {
    const z = z0 + (z1 - z0) * t;
    kit.box('metal', x, y, z, 0.2, 0.92, 0.74, 0, col('#1a1b1d')); kit.box('metal', x, y - 0.6, z, 0.08, 0.4, 0.08, 0, col('#1a1b1d'));
    kit.signQuad(signs.speedLed[i], x + 0.105, y, z, 0.66, 0.84, 1, 0);
  });
}
