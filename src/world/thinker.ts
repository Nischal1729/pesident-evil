import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { col, type WorldKit } from './kit';
import { liftY } from './terrain';

/**
 * The Thinker, in bronze, in the garden right of the entry (the owner knows him from there; he is hidden behind shrubs in all
 * footage so far, so the spot, the plinth and the paved round are ours). tools/props/thinker: our own sculpture after photographs
 * of Rodin's, on the body of an MIT licensed avatar. He looks towards the gate, at those who come in.
 */
export const THINKER = { x: 137.6, z: -151.2, yaw: 0.95, scale: 1.3, top: 1.12, round: 2.7 };
/** the way from the promenade: its two ends */
const WAY: [[number, number], [number, number]] = [[140.9, -143.55], [138.4, -148.7]];

/** Keeps trees and shrubs off him, his paving, and the view from the promenade. */
export function nearThinker(x: number, z: number, room: number): boolean {
  const { x: X, z: Z } = THINKER;
  if (Math.hypot(x - X, z - Z) < THINKER.round + room) return true;
  const t = (z - Z) / (-141 - Z); // a wedge that opens towards the promenade
  return t > 0 && t < 1.1 && Math.abs(x - (X + 3.6 * t)) < 1.4 + 3.4 * t + room * 0.5;
}

export function buildThinkerPlace(kit: WorldKit): void {
  const { x, z, yaw, top, round: R } = THINKER, edge = col('#8f8d87'), slab = col('#b7aa95'), black = col('#26272b'), dark = col('#1f2024');
  const pave = kit.buf('flamed', x, z), stone = kit.buf('polished', x, z), rough = kit.buf('granite', x, z);
  pave.cylinder(x, 0.02, z, R, 0.07, 40, edge); pave.cylinder(x, 0.05, z, R - 0.22, 0.05, 40, slab);
  kit.segBox('flamed', WAY[0], WAY[1], 0.02, 0.085, 1.7, edge, 0, 0.01); kit.segBox('flamed', WAY[0], WAY[1], 0.03, 0.095, 1.4, slab, 0, 0.008);
  // two steps of rough granite, a polished block with a shadow gap under its cap
  const ring = (b: typeof stone, half: number, y0: number, y1: number, c: THREE.Color): void => { b.box(x, (y0 + y1) / 2, z, half * 2, y1 - y0, half * 2, yaw, c); };
  ring(rough, 0.98, 0.1, 0.22, edge); ring(rough, 0.86, 0.22, 0.32, edge);
  ring(stone, 0.7, 0.32, top - 0.11, black); ring(stone, 0.66, top - 0.11, top - 0.08, dark); ring(stone, 0.75, top - 0.08, top, black);
  // a small bronze plate on the front
  const s = Math.sin(yaw), c = Math.cos(yaw);
  kit.buf('metal', x, z).box(x + s * 0.705, 0.7, z + c * 0.705, 0.42, 0.13, 0.02, yaw, col('#8a6a3c'));
  const sq = (h: number): [number, number][] => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
  kit.collision.addPolygon(sq(0.98), 0.32, 'concrete', 'thinker'); kit.collision.addPolygon(sq(0.7), top + 1.5, 'concrete', 'thinker');
}

export async function createThinker(assets: Assets): Promise<THREE.Object3D | null> {
  const gltf = await assets.gltf(`${import.meta.env.BASE_URL}models/props/thinker.glb`);
  if (!gltf) return null;
  const lod = new THREE.LOD();
  lod.name = 'thinker'; lod.userData.noTerrain = true;
  gltf.scene.updateMatrixWorld(true);
  // under the trees there is little for metal to reflect: let some of its own colour show
  gltf.scene.traverse((m) => { const k = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (k) { k.metalness = 0.78; k.color.setRGB(1.65, 1.68, 1.55); k.envMapIntensity = 1.7; } });
  for (const [name, from] of [['thinker', 0], ['thinker_far', 22]] as const) {
    const o = gltf.scene.getObjectByName(name), level = new THREE.Group();
    o?.traverse((m) => {
      if (!(m as THREE.Mesh).isMesh) return;
      const q = new THREE.Mesh((m as THREE.Mesh).geometry, (m as THREE.Mesh).material);
      q.applyMatrix4(m.matrixWorld); q.castShadow = q.receiveShadow = true; level.add(q);
    });
    if (level.children.length) lod.addLevel(level, from, 0.08);
  }
  const { x, z, yaw, scale, top } = THINKER;
  lod.position.set(x, liftY(x, z) + top - 0.01, z); lod.rotation.y = yaw; lod.scale.setScalar(scale);
  lod.updateMatrixWorld(true);
  return lod;
}
