import * as THREE from 'three';

/**
 * Which walls are windows. The simulation knows buildings as blocks of concrete; this finds the drawn pane a bullet went into,
 * so that it cracks and sheds splinters instead of spouting plaster.
 */
const CELL = 2;
const key = (i: number, j: number, k: number): number => ((i + 256) * 512 + j + 256) * 32 + Math.min(31, Math.max(0, k));

export class Panes {
  private tri: number[] = [];
  private grid = new Map<number, number[]>();
  readonly p = new THREE.Vector3();
  readonly n = new THREE.Vector3();

  get count(): number { return this.tri.length / 9; }

  build(root: THREE.Object3D): void {
    this.tri.length = 0; this.grid.clear();
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], T = this.tri;
    root.traverse((o) => {
      const m = o as THREE.Mesh, mat = m.material as THREE.Material | undefined;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !/glass/i.test(m.name) || /vehicle/.test(mat?.name ?? '') || /far(Glass|Front)/.test(m.name)) return;
      m.updateWorldMatrix(true, false);
      const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count;
      for (let i = 0; i + 2 < n; i += 3) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
        const ax = v[1].x - v[0].x, ay = v[1].y - v[0].y, az = v[1].z - v[0].z, bx = v[2].x - v[0].x, by = v[2].y - v[0].y, bz = v[2].z - v[0].z;
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz);
        if (l < 0.01 || Math.abs(ny) > 0.5 * l) continue; // upright panes of some size only
        const at = T.length;
        T.push(...v[0].toArray(), ...v[1].toArray(), ...v[2].toArray());
        const lo = (f: (q: THREE.Vector3) => number): number => Math.floor(Math.min(f(v[0]), f(v[1]), f(v[2])) / CELL - 0.15), hi = (f: (q: THREE.Vector3) => number): number => Math.floor(Math.max(f(v[0]), f(v[1]), f(v[2])) / CELL + 0.15);
        const x0 = lo((q) => q.x), x1 = hi((q) => q.x), y0 = lo((q) => q.y), y1 = hi((q) => q.y), z0 = lo((q) => q.z), z1 = hi((q) => q.z);
        if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 600) continue;
        for (let a = x0; a <= x1; a++) for (let c = z0; c <= z1; c++) for (let b = y0; b <= y1; b++) { const k = key(a, c, b), g = this.grid.get(k); if (g) g.push(at); else this.grid.set(k, [at]); }
      }
    });
  }

  /** The pane at a hit on a wall: the point on it in `p`, its normal in `n` (towards the shooter). */
  at(x: number, y: number, z: number, nx: number, ny: number, nz: number): boolean {
    const g = this.grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL), Math.floor(y / CELL)));
    if (!g || Math.abs(ny) > 0.5) return false;
    const T = this.tri;
    let best = 0.3;
    for (const o of g) {
      const ax = T[o + 3] - T[o], ay = T[o + 4] - T[o + 1], az = T[o + 5] - T[o + 2], bx = T[o + 6] - T[o], by = T[o + 7] - T[o + 1], bz = T[o + 8] - T[o + 2];
      let mx = ay * bz - az * by, my = az * bx - ax * bz, mz = ax * by - ay * bx;
      const l = Math.hypot(mx, my, mz); mx /= l; my /= l; mz /= l;
      const f = mx * nx + my * ny + mz * nz;
      if (Math.abs(f) < 0.8) continue;
      const d = ((T[o] - x) * mx + (T[o + 1] - y) * my + (T[o + 2] - z) * mz) / f; // along the wall's normal
      if (Math.abs(d) >= Math.abs(best)) continue;
      const px = x + nx * d - T[o], py = y + ny * d - T[o + 1], pz = z + nz * d - T[o + 2];
      const aa = ax * ax + ay * ay + az * az, ab = ax * bx + ay * by + az * bz, bb = bx * bx + by * by + bz * bz, pa = px * ax + py * ay + pz * az, pb = px * bx + py * by + pz * bz, D = aa * bb - ab * ab;
      const u = (bb * pa - ab * pb) / D, w = (aa * pb - ab * pa) / D;
      if (u < 0 || w < 0 || u + w > 1) continue;
      best = d;
      const s = f < 0 ? -1 : 1;
      this.n.set(mx * s, my * s, mz * s);
      this.p.set(x + nx * d + mx * s * 0.006, y + ny * d + my * s * 0.006, z + nz * d + mz * s * 0.006);
    }
    return best !== 0.3;
  }
}
