import * as THREE from 'three';
import { col, type WorldKit } from './kit';
import { FOUNTAIN_POS } from './layout';
import { buildGate, buildMurals, type GateVisual } from './gate';
import type { SignUVs } from './signs';
import { buildBBlockBits } from './bblock';
import { buildMRD } from './mrd';
import { buildOAT } from './oat';
import { buildFrontRamp } from './gjb/ramp';

export type { GateVisual };

// =================================================================================================== PES sign bridge, ramp, landing
/** The GJBC front ramp to L1 + the PES signboard over its landing (GJB agent; implementation in gjb/ramp.ts). */
export function buildPesBridge(kit: WorldKit, signs: SignUVs): void {
  buildFrontRamp(kit, signs);
}

// =================================================================================================== B-Block (BE block), MRD, Open Air Theatre
// Moved to their own files (MRD/BE agent): bblock.ts (skybridges, crest, BE entrance + lobby), mrd.ts (entrance steps,
// canopy, auditorium roof, scaffolding, food point), oat.ts (tiers, aisles, terrace, stage, bunting). Re-exported here.
export { buildBBlockBits, buildMRD, buildOAT };

// =================================================================================================== fountains
export function buildFountains(kit: WorldKit): void {
  const conc = col('#c9c3b8');
  for (const [fx, fz, rr] of [[FOUNTAIN_POS[0], FOUNTAIN_POS[1], 1.9]] as [number, number, number][]) {
    kit.buf('stone', fx, fz).cylinder(fx, 0, fz, rr, 0.55, 28, conc);
    kit.buf('stone', fx, fz).cylinder(fx, 0, fz, 0.35, 1.4, 10, conc);
    const water = new THREE.Mesh(new THREE.CircleGeometry(rr - 0.25, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f3a44, roughness: 0.05, metalness: 0.9 }));
    water.position.set(fx, 0.45, fz);
    water.matrixAutoUpdate = false; water.updateMatrix();
    kit.group.add(water);
    kit.collision.addCircle(fx, fz, rr, 0.55, 'concrete', 'fountain');
  }
}

/** All landmark builders in dependency order. */
export function buildLandmarksAll(kit: WorldKit, signs: SignUVs, gates: Map<string, GateVisual>): void {
  buildGate(kit, signs, gates);
  buildMurals(kit);
  buildPesBridge(kit, signs);
  buildBBlockBits(kit, signs);
  buildMRD(kit, signs);
  buildOAT(kit, signs);
  buildFountains(kit);
}
