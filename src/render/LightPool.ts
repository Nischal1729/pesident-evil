import * as THREE from 'three';
import { DYN_MAX, frame } from './frame';

/**
 * Short-lived lights any system can ask for: fires, explosions, a glowing boss, objective props, torches of other
 * survivors. Ask again every frame for as long as the light should burn; Sky.prepare picks the most important ones and
 * hands them to the shaders. The shader always holds the same number of slots, so nothing is ever recompiled.
 *
 *   lightPool.request(pos, 0xff8030, 40, 9)          // a fire: candela like three's PointLight, reach in metres
 *   lightPool.request(pos, color, 90, 12, 3)         // priority 3: beats ordinary requests (0 decoration … 3 must show)
 *   lightPool.request(pos, color, 60, 25, 1, dir, 0.4) // a cone along dir with a half angle of 0.4 rad
 * A last argument `haze` (default 1) scales the glow in the air and the highlight; 0 = only soft fill light.
 */
const CAP = 64, N = 14;

class LightPool {
  /** How many of the DYN_MAX slots may be used (QualityProfile.dynamicLights). */
  limit = DYN_MAX;
  private n = 0;
  private readonly d = new Float32Array(CAP * N); // pos 3, colour 3, radius, priority, dir 3, cos, score, haze
  private readonly order: number[] = Array.from({ length: CAP }, (_, i) => i);
  private readonly c = new THREE.Color();

  request(pos: { x: number; y: number; z: number }, color: THREE.ColorRepresentation, intensity: number, radius: number, priority = 1,
    dir?: { x: number; y: number; z: number }, angle = 0.5, haze = 1): void {
    if (this.n >= CAP || intensity <= 0) return;
    const o = this.n++ * N, d = this.d, c = (color as THREE.Color).isColor ? (color as THREE.Color) : this.c.set(color);
    d[o] = pos.x; d[o + 1] = pos.y; d[o + 2] = pos.z;
    d[o + 3] = c.r * intensity; d[o + 4] = c.g * intensity; d[o + 5] = c.b * intensity;
    d[o + 6] = radius; d[o + 7] = priority;
    if (dir) { d[o + 8] = dir.x; d[o + 9] = dir.y; d[o + 10] = dir.z; d[o + 11] = Math.cos(angle); } else d[o + 11] = -2;
    d[o + 13] = haze;
  }

  /** Called once per frame by Sky.prepare: writes frame.dyn and forgets the requests. */
  commit(camera: THREE.Camera): void {
    const { d, order, n } = this, e = camera.matrixWorld.elements, out = frame.dyn, max = Math.min(this.limit, DYN_MAX);
    for (let i = 0; i < n; i++) {
      const o = i * N, x = d[o] - e[12], y = d[o + 1] - e[13], z = d[o + 2] - e[14], r = d[o + 6];
      const dist = Math.hypot(x, y, z), behind = -(x * e[8] + y * e[9] + z * e[10]) < -r; // entirely behind the camera
      d[o + 12] = behind ? -1 : d[o + 7] * 100 + (d[o + 3] + d[o + 4] + d[o + 5]) * r / (20 + dist * dist);
      order[i] = i;
    }
    // insertion sort: a handful of entries, no allocation
    for (let i = 1; i < n; i++) { const v = order[i], s = d[v * N + 12]; let j = i - 1; while (j >= 0 && d[order[j] * N + 12] < s) { order[j + 1] = order[j]; j--; } order[j + 1] = v; }
    let k = 0;
    for (; k < n && k < max; k++) {
      const o = order[k] * N, p = k * 12;
      if (d[o + 12] < 0) break;
      out[p] = d[o]; out[p + 1] = d[o + 1]; out[p + 2] = d[o + 2]; out[p + 3] = 1 / (d[o + 6] * d[o + 6]);
      out[p + 4] = d[o + 3]; out[p + 5] = d[o + 4]; out[p + 6] = d[o + 5];
      out[p + 11] = d[o + 13];
      const cos = d[o + 11];
      if (cos < -1) { out[p + 7] = 0; out[p + 8] = out[p + 9] = out[p + 10] = 0; } else {
        const s = -1 / (1 - cos);
        out[p + 7] = -cos / (1 - cos); out[p + 8] = d[o + 8] * s; out[p + 9] = d[o + 9] * s; out[p + 10] = d[o + 10] * s;
      }
    }
    frame.dynCount = k;
    this.n = 0;
  }
}

export const lightPool = new LightPool();
