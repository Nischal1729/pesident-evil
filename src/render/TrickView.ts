import * as THREE from 'three';
import type { World } from '../sim/World';
import { CARS, GAS, GAS_MODEL } from '../world/hot';
import type { FxLike } from './fxTypes';
import { canAssets } from './Grenades';
import { lightPool } from './LightPool';

const AMBER = new THREE.Color(1, 0.42, 0.05);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _t = new THREE.Matrix4();
const GONE = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * What sim/tricks.ts does, drawn from the shared state: the gas cylinders (one instanced mesh, those that went up are gone,
 * those about to go shake and hiss), cans of Smriti Plus in the air and on the ground, and the blinkers of a car whose
 * alarm is on. Safe on a co-op client.
 */
export class TrickView {
  private group = new THREE.Group();
  private gas: THREE.InstancedMesh[] = [];
  private gasKey = '';
  private cans: THREE.InstancedMesh;
  private lamps: THREE.InstancedMesh;
  private t = 0;
  private puff = 0;
  private spins = new Map<number, number>();

  constructor(scene: THREE.Scene) {
    this.group.name = 'tricks';
    scene.add(this.group);
    const can = canAssets();
    this.cans = new THREE.InstancedMesh(can.geometry, can.material, 24);
    this.cans.castShadow = true;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: AMBER.clone().multiplyScalar(5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 32);
    for (const m of [this.cans, this.lamps]) { m.frustumCulled = false; m.count = 0; m.visible = false; this.group.add(m); }
  }

  /** The cylinders stand where the world put them. */
  build(): void {
    for (const m of this.gas) { m.removeFromParent(); m.dispose(); }
    this.gas = GAS_MODEL.parts.map((p) => {
      const m = new THREE.InstancedMesh(p.geo, p.mat, Math.max(1, GAS.length));
      m.count = GAS.length;
      m.name = 'gas';
      m.castShadow = m.receiveShadow = true;
      GAS.forEach((b, i) => m.setMatrixAt(i, b.m));
      m.computeBoundingSphere();
      this.group.add(m);
      return m;
    });
    this.gasKey = '';
  }

  prewarm(on: boolean): void {
    for (const m of [this.cans, this.lamps]) { m.count = on ? 1 : 0; m.visible = on; if (on) { m.setMatrixAt(0, _m.makeTranslation(0, -1000, 0)); m.instanceMatrix.needsUpdate = true; } }
  }

  reset(): void { this.gasKey = ''; this.spins.clear(); for (const m of [this.cans, this.lamps]) { m.count = 0; m.visible = false; } }

  update(dt: number, alpha: number, w: World, cam: THREE.PerspectiveCamera, fx: FxLike | null): void {
    this.t += dt;
    const s = w.shared;
    // ---- cylinders
    const key = s.spent.length + '|' + s.hissing.join();
    if ((key !== this.gasKey || s.hissing.length) && this.gas.length) {
      this.gasKey = key;
      this.puff -= dt;
      GAS.forEach((b, i) => {
        let m = s.spent.includes(b.key) ? GONE : b.m;
        if (s.hissing.includes(b.key)) {
          m = _t.copy(b.m).multiply(_m.makeRotationFromEuler(_e.set(Math.sin(this.t * 71 + i) * 0.035, 0, Math.sin(this.t * 83) * 0.035)));
          if (this.puff <= 0) { fx?.smokeColumn?.(_p.set(b.x, b.y + 0.35, b.z), 0.3); fx?.sparks?.(_p, _s.set(Math.sin(this.t * 9), 1.4, Math.cos(this.t * 11)).normalize()); }
          lightPool.request({ x: b.x, y: b.y + 0.5, z: b.z }, 0x7fb0ff, 9 + 5 * Math.sin(this.t * 60), 5, 2);
        }
        for (const g of this.gas) g.setMatrixAt(i, m);
      });
      if (this.puff <= 0) this.puff = 0.07;
      for (const g of this.gas) g.instanceMatrix.needsUpdate = true;
    }
    // ---- cans
    let n = 0;
    for (const g of w.grenades) if (g.can && n < 24) {
      const v = Math.hypot(g.vx, g.vz), r = (this.spins.get(g.id) ?? 0) + dt * (g.rolling ? v / 0.033 : 14);
      this.spins.set(g.id, r);
      _q.setFromEuler(g.rolling ? _e.set(r, Math.atan2(g.vx, g.vz), Math.PI / 2, 'YXZ') : _e.set(r, g.id, r * 0.6, 'XYZ'));
      this.cans.setMatrixAt(n++, _m.compose(_p.set(g.px + (g.x - g.px) * alpha, g.py + (g.y - g.py) * alpha, g.pz + (g.z - g.pz) * alpha), _q, _s.setScalar(1.25)));
    }
    let k = 0;
    const on = (this.t * 2.6) % 1 < 0.55;
    for (const L of s.lures) {
      if (L.kind === 'can' && n < 24) this.cans.setMatrixAt(n++, _m.compose(_p.set(L.x, L.y, L.z), _q.setFromEuler(_e.set(0, L.id * 1.9, Math.PI / 2, 'YXZ')), _s.setScalar(1.25)));
      if (L.kind !== 'alarm' || !on || L.hw === undefined || k > 28) continue;
      const c = CARS.find((q) => Math.abs(q.x - L.x) < 0.1 && Math.abs(q.z - L.z) < 0.1);
      const cs = Math.cos(L.yaw!), sn = Math.sin(L.yaw!), y = L.y + (c?.h ?? 1.4) * 0.5;
      for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const lx = a * (L.hw - 0.12), lz = b * (L.hl! + 0.04);
        _p.set(L.x + lx * cs + lz * sn, y, L.z - lx * sn + lz * cs);
        const d = _p.distanceTo(cam.position);
        this.lamps.setMatrixAt(k++, _m.compose(_p, cam.quaternion, _s.setScalar(0.34 + d * 0.012)));
      }
      for (const b of [1, -1]) { const lz = b * (L.hl! + 0.7); lightPool.request({ x: L.x + lz * sn, y: y + 0.1, z: L.z + lz * cs }, AMBER, 26, 9, 2); }
    }
    this.cans.count = n; this.cans.visible = n > 0;
    this.lamps.count = k; this.lamps.visible = k > 0;
    if (n) this.cans.instanceMatrix.needsUpdate = true;
    if (k) this.lamps.instanceMatrix.needsUpdate = true;
    if (!n && this.spins.size) this.spins.clear();
  }
}
