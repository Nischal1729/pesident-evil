import * as THREE from 'three';
import { frame } from '../../render/frame';
import { lightPool } from '../../render/LightPool';
import { worldUniforms } from '../materials';
import { liftY } from '../terrain';
import { blink, LAMPS as VEHICLE, lampsOf, type Lights } from '../vehicleParts';

/**
 * Real light from the dressing's candles, lanterns, stoves and string lights: pooled lights, asked for only while the
 * camera is near. Lowest priority, so torches, fires and explosions always win a slot.
 */
interface Warm { x: number; y: number; z: number; cd: number; r: number; color: THREE.Color; flick: number; seed: number; dir?: THREE.Vector3; angle?: number; haze?: number; blink?: number; mains?: boolean }
const LAMPS: Warm[] = [];
/** Camera of the last perspective render, written by SetDresser's hook mesh. */
export const EYE = new THREE.Vector3(0, -1e4, 0);

/** y is the authored flat height, like everything in the dressing. `flick` 0 = electric … 1 = open flame in a draught. */
export function warmLight(x: number, y: number, z: number, cd: number, r: number, color: THREE.ColorRepresentation = 0xffa65c, flick = 0): void {
  LAMPS.push({ x, y: y + liftY(x, z, y), z, cd, r, color: new THREE.Color(color), flick, seed: LAMPS.length * 1.7 });
}

/** A street lamp that hangs west of the area the light grid covers (LightGrid.ts GRID_MIN): a real light while one is near. */
export function poleLight(x: number, z: number): void {
  LAMPS.push({ x, y: liftY(x, z) + 6.5, z, cd: 260, r: 21, color: new THREE.Color(0xffd6a0), flick: 0, seed: 0, dir: new THREE.Vector3(0, -1, 0), angle: 1.12, haze: 0.5, mains: true });
}

/** Light from a vehicle's own lamps (Lights in vehicleParts.ts): x, z its middle, y the road's height above the flat ground. */
export function vehicleLight(name: string, x: number, y: number, z: number, yaw: number, l: Lights, phase: number): void {
  const k = lampsOf(name); if (!k) return;
  const [, h, front, rear] = VEHICLE[k].at, s = Math.sin(yaw), c = Math.cos(yaw), up = liftY(x, z) + y + h;
  const add = (d: number, cd: number, r: number, color: number, o: Partial<Warm> = {}) => LAMPS.push({ x: x + s * d, y: up, z: z + c * d, cd, r, color: new THREE.Color(color), flick: 0, seed: 0, ...o });
  // wide cones that point away from the vehicle: its own sheet metal stays dark
  const away = (d: number): Partial<Warm> => ({ dir: new THREE.Vector3(s * Math.sign(d), -0.45, c * Math.sign(d)).normalize(), angle: 1.35, haze: 0.25 });
  if (l.head) { add(front, k === 'bus' || k === 'lorry' ? 150 : 95, 17, 0xffdca8, { dir: new THREE.Vector3(s, -0.13, c).normalize() }); add(rear, 1.9, 5, 0xff1c0c, away(rear)); }
  if (l.hazard) for (const d of [front, rear]) add(d, 4, 4.5, 0xff8a1c, { ...away(d), blink: phase }); // faint: a yard that pulses reads as a fault of the screen
  if (l.cabin) { LAMPS.push({ x: x - s * 0.1, y: liftY(x, z) + y + 1.28, z: z - c * 0.1, cd: 6, r: 3.6, color: new THREE.Color(0xffe2b4), flick: 0, seed: 0 }); }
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
      lightPool.request(l, l.color, l.cd * f * (l.blink === undefined ? 1 : blink(t, l.blink)) * (l.mains ? frame.night * worldUniforms.uPower.value : l.dir ? 0.1 + 0.9 * frame.night : 1) * Math.min(1, (far - d) / 5), l.r, l.blink === undefined ? 0.3 : 0.2, l.dir, l.angle ?? 0.5, l.haze ?? 1); // a winker never takes a slot from a steady light
    }
  }
}
