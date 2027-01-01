import * as THREE from 'three';
import { furnitureGeometry } from '../furniture/kit';
import { furnitureMaterial } from '../furniture/material';
import type { Model } from '../furniture/mesh';
import { getMaterialDetail } from '../materials';
import { RAISE } from '../raise';

const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere(), _c = new THREE.Vector3();
/** What is left of the black mesh chair (`chair_task`) from across a room: bars, seat, back. */
export function taskChairPlain(m: Model): void {
  m.mat('paint', '#33363a');
  for (const s of [-0.245, 0.245]) { m.bar([s, 0.672, -0.235], [s, 0.64, 0.2], 0.034, 0.026); m.bar([s, 0.64, 0.205], [s, 0.012, 0.235], 0.025, 0.025); m.bar([s, 0.0135, 0.235], [s, 0.0135, -0.24], 0.025, 0.025); m.bar([s * 0.84, 0.41, -0.21], [s * 0.84, 0.68, -0.24], 0.021, 0.021); }
  m.bar([-0.245, 0.0135, -0.24], [0.245, 0.0135, -0.24], 0.025, 0.025); m.mat('cloth', '#1b1c1e').box(0, 0.44, 0.02, 0.44, 0.06, 0.45);
  m.mat('cloth', '#26282b').at([0, 0.72, -0.236], () => m.box(0, 0, 0, 0.45, 0.45, 0.02), 0, -9.5);
}
/**
 * A crowd of one piece of furniture in a room (two hundred chairs): every one in the picture is drawn, in full only those within `near` metres,
 * then with few facets, beyond `mid` as the plain shape. The dressing's cells (dressing/kit.ts) show whole cells of 16 m in full, too much where things stand this thick.
 */
export class Many extends THREE.LOD {
  private at: THREE.Matrix4[] = [];
  private pos: THREE.Vector3[] = [];
  private sets: THREE.InstancedMesh[] = [];
  constructor(private model: string, private near: number, private mid: number, private r: number, private plain: (m: Model) => void) { super(); this.name = `many:${model}`; }
  put(x: number, y: number, z: number, yaw: number): void {
    const p = new THREE.Vector3(x, y + RAISE.y, z); this.pos.push(p); this.at.push(new THREE.Matrix4().makeRotationY(yaw).setPosition(p));
  }
  done(): this {
    const n = this.at.length, box = new THREE.Box3().setFromPoints(this.pos), ball = box.getBoundingSphere(new THREE.Sphere()), g = new THREE.Group(); ball.radius += this.r * 2;
    for (let i = 0; i < 3; i++) { // the middle one holds all at the start; "impostor": left out of the light volumes (StaticScene), like the dressing
      const m = new THREE.InstancedMesh(furnitureGeometry(i < 2 ? this.model : this.plain, i ? 1 : 0), furnitureMaterial(!i), n); m.name = `${this.name}:impostor:${i}`; m.receiveShadow = true; m.boundingSphere = ball.clone(); m.boundingBox = box.clone().expandByScalar(this.r);
      this.at.forEach((a, k) => m.setMatrixAt(k, a)); m.visible = i === 1; m.count = i === 1 ? n : 0; g.add(m); this.sets.push(m);
    }
    this.addLevel(g, 0); if (getMaterialDetail() === 0) { this.near = 0; this.mid *= 0.6; }
    return this;
  }
  /** Called by the renderer for each picture, before the sets are. */
  override update(cam: THREE.Camera): void {
    if (!(cam as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); _c.setFromMatrixPosition(cam.matrixWorld); const k = [0, 0, 0];
    for (let i = 0; i < this.at.length; i++) {
      _s.center.copy(this.pos[i]); _s.center.y += 0.45; _s.radius = this.r; if (!_f.intersectsSphere(_s)) continue;
      const d = _s.center.distanceTo(_c), j = d < this.near ? 0 : d < this.mid ? 1 : 2; this.sets[j].setMatrixAt(k[j]++, this.at[i]);
    }
    this.sets.forEach((m, j) => { m.count = k[j]; m.visible = k[j] > 0; m.instanceMatrix.needsUpdate = true; });
  }
}
