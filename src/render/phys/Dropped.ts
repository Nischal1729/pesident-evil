import * as THREE from 'three';
import type { StaticCollision } from '../../sim/Collision';
import { DT, Rigid, shapeOf, type Shape } from './rigid';
import { SolidSet } from './solids';

/**
 * Things people let go of: an empty magazine, the weapon of somebody who goes down. Each is a copy of the thing in the hand
 * (same geometry, same material: nothing new for the graphics card) that falls, clatters and lies there for a while.
 */
interface Drop { key: string; obj: THREE.Object3D; body: Rigid; shape: Shape; life: number; }

const SHAPES = new Map<string, Shape>();
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();

/** The thing's form, from its visible parts in its own frame (numbers unpacked: models are stored in short integers). */
function formOf(kind: string, root: THREE.Object3D): Shape | null {
  const known = SHAPES.get(kind);
  if (known) return known;
  const parts: { geo: THREE.BufferGeometry; local: null }[] = [];
  _inv.copy(root.matrixWorld).invert();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (o !== root && !o.visible)) return;
    const A = m.geometry.attributes.position, n = A.count, out = new Float32Array(n * 3);
    _m.multiplyMatrices(_inv, m.matrixWorld);
    for (let i = 0; i < n; i++) _p.fromBufferAttribute(A, i).applyMatrix4(_m).toArray(out, i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
    geo.setIndex(m.geometry.index ?? Array.from({ length: n }, (_, i) => i));
    parts.push({ geo, local: null });
  });
  if (!parts.length) return null;
  const s = shapeOf(parts);
  SHAPES.set(kind, s);
  return s;
}

export class Dropped {
  readonly group = new THREE.Group();
  private list: Drop[] = [];
  private acc = 0;

  constructor(private cap: number, private col: StaticCollision) { this.group.name = 'dropped'; }

  get count(): number { return this.list.length; }
  setCollision(col: StaticCollision): void { this.clear(); this.col = col; }
  clear(): void { while (this.list.length) this.remove(0); }
  /** It was picked up again. */
  take(key: string): void { for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].key === key) this.remove(i); }

  /** Let go of `src` where it is now. `kind`: things of one form; `key`: whose it is. */
  add(kind: string, key: string, src: THREE.Object3D, kg: number, vx: number, vy: number, vz: number, life: number): void {
    src.updateWorldMatrix(true, true);
    const shape = formOf(kind, src);
    if (!shape) return;
    src.matrixWorld.decompose(_p, _q, _s);
    if (!Number.isFinite(_p.x + _q.x)) return;
    while (this.list.length >= this.cap) this.remove(0);
    const b = new Rigid(shape, _s.x, kg, 0.5, 0.22, new SolidSet(this.col));
    _c.set(shape.cx, shape.cy, shape.cz).multiplyScalar(_s.x).applyQuaternion(_q).add(_p);
    b.x = _c.x; b.y = _c.y; b.z = _c.z;
    b.q[0] = _q.x; b.q[1] = _q.y; b.q[2] = _q.z; b.q[3] = _q.w;
    b.turned();
    b.vx = vx; b.vy = vy; b.vz = vz;
    const r = (): number => (Math.random() - 0.5) * 5;
    b.wx = r(); b.wy = r() * 0.5; b.wz = r();
    const obj = src.clone(true);
    obj.visible = true;
    obj.matrixAutoUpdate = false;
    obj.scale.copy(_s);
    this.group.add(obj);
    const d: Drop = { key, obj, body: b, shape, life };
    this.list.push(d);
    this.show(d, 0);
  }

  private remove(i: number): void { const d = this.list[i]; d.obj.removeFromParent(); this.list.splice(i, 1); }

  private show(d: Drop, ahead: number): void {
    const b = d.body, h = d.shape;
    _q.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    _c.set(h.cx, h.cy, h.cz).multiplyScalar(b.s).applyQuaternion(_q);
    _p.set(b.x + b.vx * ahead - _c.x, b.y + b.vy * (b.touching ? 0 : ahead) - _c.y, b.z + b.vz * ahead - _c.z);
    d.obj.matrix.compose(_p, _q, d.obj.scale);
    d.obj.matrixWorldNeedsUpdate = true;
  }

  update(dt: number, x: number, z: number): void {
    const L = this.list;
    if (!L.length) { this.acc = 0; return; }
    this.acc = Math.min(this.acc + dt, 3 * DT + 1e-6);
    let n = 0;
    while (this.acc >= DT) { this.acc -= DT; n++; }
    for (let i = L.length - 1; i >= 0; i--) {
      const d = L[i], b = d.body;
      // it goes when nobody is near enough to see it go, or when it has lain there for very long
      d.life -= dt;
      const far = (b.x - x) ** 2 + (b.z - z) ** 2;
      if (d.life < -40 || (d.life < 0 && far > 15 * 15) || far > 60 * 60 || b.y < -25) { this.remove(i); continue; }
      if (b.asleep) continue;
      for (let k = 0; k < n && !b.asleep; k++) b.step();
      this.show(d, this.acc);
    }
  }
}
