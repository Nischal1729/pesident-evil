import * as THREE from 'three';

/**
 * Where the floor is *drawn*, next to where people walk. Most floors on campus are a thin sheet laid some centimetres over the
 * ground or slab the collision knows (so that the two never fight for the same pixels), others are the slab itself. Measured
 * once from the finished world: for every cell of the walk map the highest opaque sheet within STEP of the ground. What stands
 * on a floor is drawn that much higher (chars/view.ts) and is hit where it is drawn (World.rayZombie); the rules of the game
 * keep their own heights.
 */
const STEP = 0.2;
/** loose and thin things that lie on a floor without being one */
const NOT_A_FLOOR = /decal|stain|dress|paint|mark|line|paper|leaf|leaves|grass|plant|tree|hedge|heap|rubble|water|glass|sign|grate|shadow|cable|hose|skirt|inst:/i, FLOOR = /floor/i;

interface Graph { nodeX: ArrayLike<number>; nodeY: ArrayLike<number>; nodeZ: ArrayLike<number>; nbr: ArrayLike<number> }

class DrawnFloor {
  private x0 = 0; private z0 = 0; private w = 0; private h = 0;
  /** nodes of cell c: start[c] … start[c + 1] */
  private start = new Uint32Array(0);
  private y = new Float32Array(0);
  private up = new Float32Array(0);
  /** 1: level ground around it, so a height given by hand that already allows for the sheet is not raised twice */
  private level = new Uint8Array(0);
  get ready(): boolean { return this.w > 0; }

  build(root: THREE.Object3D, g: Graph, groundAt: (x: number, z: number, maxY: number) => number): { nodes: number; raised: number; ms: number } {
    const t0 = performance.now(), n = g.nodeY.length, SL = g.nbr.length / n;
    let x1 = -Infinity, z1 = -Infinity, x0 = Infinity, z0 = Infinity;
    for (let i = 0; i < n; i++) { x0 = Math.min(x0, g.nodeX[i]); x1 = Math.max(x1, g.nodeX[i]); z0 = Math.min(z0, g.nodeZ[i]); z1 = Math.max(z1, g.nodeZ[i]); }
    this.x0 = Math.floor(x0); this.z0 = Math.floor(z0); const w = this.w = Math.floor(x1) - this.x0 + 1, h = this.h = Math.floor(z1) - this.z0 + 1;
    const start = this.start = new Uint32Array(w * h + 1), cell = (i: number) => (Math.floor(g.nodeZ[i]) - this.z0) * w + Math.floor(g.nodeX[i]) - this.x0;
    for (let i = 0; i < n; i++) start[cell(i) + 1]++;
    for (let c = 0; c < w * h; c++) start[c + 1] += start[c];
    const Y = this.y = new Float32Array(n), up = this.up = new Float32Array(n), lv = this.level = new Uint8Array(n), fill = start.slice(), X = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = fill[cell(i)]++; X[k] = g.nodeX[i]; Z[k] = g.nodeZ[i]; Y[k] = groundAt(X[k], Z[k], g.nodeY[i] + 0.3); lv[k] = 1;
      for (let s = 0; s < SL; s++) { const j = g.nbr[i * SL + s]; if (j >= 0 && Math.abs(g.nodeY[j] - g.nodeY[i]) > 0.02) { lv[k] = 0; break; } }
    }
    root.updateMatrixWorld(true);
    const V = new Float32Array(9);
    const visit = (o: THREE.Object3D): void => {
      if ((NOT_A_FLOOR.test(o.name) && !FLOOR.test(o.name)) || /characters|story|cutscene|weapon|^fx|pickup|^sky/i.test(o.name)) return;
      const m = o as THREE.Mesh, p = m.isMesh && !(m as unknown as THREE.InstancedMesh).isInstancedMesh && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh && !(m as unknown as THREE.BatchedMesh).isBatchedMesh ? m.geometry?.attributes.position : null, mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material & { isShaderMaterial?: boolean } | undefined;
      if (p && mat && !mat.transparent && !(mat.alphaTest > 0) && !mat.isShaderMaterial && mat.colorWrite && (FLOOR.test(mat.name) || !NOT_A_FLOOR.test(mat.name))) {
        const E = m.matrixWorld.elements, ix = m.geometry.index, cnt = ix ? ix.count : p.count;
        for (let i = 0; i + 2 < cnt; i += 3) {
          for (let q = 0; q < 3; q++) { const v = ix ? ix.getX(i + q) : i + q, x = p.getX(v), y = p.getY(v), z = p.getZ(v); V[q * 3] = E[0] * x + E[4] * y + E[8] * z + E[12]; V[q * 3 + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; V[q * 3 + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; }
          const ax = V[0], ay = V[1], az = V[2], bx = V[3], by = V[4], bz = V[5], cx = V[6], cy = V[7], cz = V[8];
          const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 0.02) continue; // (upright, or too small to stand on)
          const lo = Math.min(ay, by, cy), hi = Math.max(ay, by, cy); if (hi - lo > 0.6 * Math.sqrt(Math.abs(den))) continue;
          const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - this.x0), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)) - this.x0), j0 = Math.max(0, Math.floor(Math.min(az, bz, cz)) - this.z0), j1 = Math.min(h - 1, Math.floor(Math.max(az, bz, cz)) - this.z0);
          for (let j = j0; j <= j1; j++) for (let c = j * w + i0; c <= j * w + i1; c++) for (let k = start[c]; k < start[c + 1]; k++) {
            if (lo > Y[k] + STEP || hi < Y[k] + up[k]) continue;
            const x = X[k], z = Z[k], a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den; if (a < -1e-4 || b < -1e-4 || a + b > 1.0001) continue;
            const d = a * ay + b * by + (1 - a - b) * cy - Y[k]; if (d > up[k] && d < STEP) up[k] = d;
          }
        }
      }
      for (const c of o.children) visit(c);
    };
    visit(root);
    let raised = 0; for (let k = 0; k < n; k++) if (up[k] > 0.01) raised++;
    return { nodes: n, raised, ms: Math.round(performance.now() - t0) };
  }

  /** The sheet on the ground at height y under (x, z): its thickness, or -1 where nobody can stand (not measured). */
  sheet(x: number, y: number, z: number): number {
    const i = Math.floor(x) - this.x0, j = Math.floor(z) - this.z0; if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    const c = j * this.w + i; for (let k = this.start[c]; k < this.start[c + 1]; k++) if (Math.abs(this.y[k] - y) < 0.06) return this.up[k];
    return -1;
  }

  /** The same without numbers as arguments and result: q = x, z, y; the answer goes to q[3]. Returns whether it is known. */
  sheetQ(q: Float64Array): boolean {
    const i = Math.floor(q[0]) - this.x0, j = Math.floor(q[1]) - this.z0; if (i < 0 || j < 0 || i >= this.w || j >= this.h) return false;
    const c = j * this.w + i; for (let k = this.start[c]; k < this.start[c + 1]; k++) if (Math.abs(this.y[k] - q[2]) < 0.06) { if (this.up[k] < 0) return false; q[3] = this.up[k]; return true; }
    return false;
  }

  /** How much higher than y the floor under someone standing at (x, y, z) is drawn. */
  lift(x: number, y: number, z: number): number {
    const i = Math.floor(x) - this.x0, j = Math.floor(z) - this.z0; if (i < 0 || j < 0 || i >= this.w || j >= this.h) return 0;
    const c = j * this.w + i; let best = -1, bd = 0.7;
    for (let k = this.start[c]; k < this.start[c + 1]; k++) { const d = Math.abs(this.y[k] - y); if (d < bd) { bd = d; best = k; } }
    if (best < 0) return 0;
    const u = this.up[best]; return this.level[best] ? Math.max(0, Math.min(u, this.y[best] + u - y)) : Math.min(u, 0.055); // (steps are walked on as a slope)
  }
}
export const drawnFloor = new DrawnFloor();
