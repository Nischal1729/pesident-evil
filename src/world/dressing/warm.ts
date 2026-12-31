import * as THREE from 'three';
import { frame } from '../../render/frame';
import { lightPool } from '../../render/LightPool';
import { liftY } from '../terrain';

/**
 * Real light from the dressing's candles, lanterns, stoves and string lights: pooled lights, asked for only while the
 * camera is near. Lowest priority, so torches, fires and explosions always win a slot.
 */
interface Warm { x: number; y: number; z: number; cd: number; r: number; color: THREE.Color; flick: number; seed: number }
const LAMPS: Warm[] = [];
/** Camera of the last perspective render, written by SetDresser's hook mesh. */
export const EYE = new THREE.Vector3(0, -1e4, 0);

/** y is the authored flat height, like everything in the dressing. `flick` 0 = electric … 1 = open flame in a draught. */
export function warmLight(x: number, y: number, z: number, cd: number, r: number, color: THREE.ColorRepresentation = 0xffa65c, flick = 0): void {
  LAMPS.push({ x, y: y + liftY(x, z), z, cd, r, color: new THREE.Color(color), flick, seed: LAMPS.length * 1.7 });
}

/** Asks once per frame. Sits in the props group, because scene.updateMatrixWorld is the one hook every frame passes. */
export class WarmLights extends THREE.Object3D {
  private seen = -1;
  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    if (frame.no === this.seen) return;
    this.seen = frame.no;
    const t = frame.time;
    for (const l of LAMPS) {
      if (Math.abs(l.y - EYE.y) > 5) continue;
      const d = Math.hypot(l.x - EYE.x, l.z - EYE.z);
      const far = l.r >= 10 ? 48 : 26; // yard lamps lead the way, the rest only matters close by
      if (d > far) continue;
      const f = l.flick ? 1 - l.flick * (0.13 + 0.1 * Math.sin(t * 9.1 + l.seed) + 0.09 * Math.sin(t * 23.7 + l.seed * 3.1) * Math.sin(t * 3.3 + l.seed)) : 1;
      lightPool.request(l, l.color, l.cd * f * Math.min(1, (far - d) / 5), l.r, 0.3);
    }
  }
}
