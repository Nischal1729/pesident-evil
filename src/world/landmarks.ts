import * as THREE from 'three';
import { col, type WorldKit } from './kit';
import { FOUNTAIN_POS, type V2 } from './layout';
import { buildGate, buildMurals, type GateVisual } from './gate';
import type { SignUVs } from './signs';
import { buildBBlockBits } from './bblock';
import { buildMRD } from './mrd';
import { buildOAT } from './oat';
import { buildEastPlaza } from './gjb/eastplaza';

export type { GateVisual };

// =================================================================================================== B-Block (BE block), MRD, Open Air Theatre
// Moved to their own files (MRD/BE agent): bblock.ts (skybridges, crest, BE entrance + lobby), mrd.ts (entrance steps,
// canopy, auditorium roof, scaffolding, food point), oat.ts (tiers, aisles, terrace, stage, bunting). Re-exported here.
export { buildBBlockBits, buildMRD, buildOAT };

// =================================================================================================== fountains
export function buildFountains(kit: WorldKit): void {
  const stone = col('#8e867b'), cope = col('#b3b4ae'), silt = col('#3b3a2c');
  { // a round granite basin nobody has cleaned since: a green puddle, two bowls on a stem, a dead nozzle
    const [x, z] = FOUNTAIN_POS, R = 1.9, N = 20, g = kit.buf('granite', x, z), at = (k: number, r: number): V2 => [x + Math.cos((k / N) * Math.PI * 2) * r, z + Math.sin((k / N) * Math.PI * 2) * r];
    for (let k = 0; k < N; k++) { const a = at(k, R - 0.14), b = at(k + 1, R - 0.14); kit.segBox('granite', a, b, 0, 0.47, 0.24, stone, 0, 0.02, 0.5); kit.segBox('granite', a, b, 0.47, 0.54, 0.34, cope, 0, 0.03, 0.5); }
    const disc = (r: number) => Array.from({ length: N }, (_, k) => at(k, r));
    kit.buf('dark', x, z).flatPoly(disc(R - 0.2), 0.16, silt, 1); kit.buf('polished', x, z).flatPoly(disc(R - 0.55), 0.175, col('#26301f'), 1);
    g.cylinder(x, 0.1, z, 0.2, 0.75, 14, stone); g.cylinder(x, 0.85, z, 0.72, 0.1, 22, cope); g.cylinder(x, 0.95, z, 0.13, 0.36, 12, stone); g.cylinder(x, 1.31, z, 0.36, 0.08, 18, cope); kit.buf('metal', x, z).cylinder(x, 1.39, z, 0.025, 0.14, 8, col('#5c5a52'));
    kit.collision.addCircle(x, z, R, 0.54, 'concrete', 'fountain'); kit.collision.addCircle(x, z, 0.5, 1.4, 'concrete', 'fountain');
  }
}

/** All landmark builders in dependency order. */
export function buildLandmarksAll(kit: WorldKit, signs: SignUVs, gates: Map<string, GateVisual>): void {
  buildGate(kit, signs, gates);
  buildMurals(kit);
  buildEastPlaza(kit);
  buildBBlockBits(kit, signs);
  buildMRD(kit);
  buildOAT(kit, signs);
  buildFountains(kit);
}
