import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { World } from '../sim/World';
import type { RayHit } from '../sim/Collision';
import { drawnLift } from './phys/solids';

/**
 * Frag grenade model (~14 cm tall, origin at its centre): olive segmented body, steel fuse head with lever and
 * pull ring. One vertex-coloured geometry, so every grenade in flight (and the one in a thrower's hand) shares one
 * geometry and one material.
 */
function grenadeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, hex: number) => {
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g.index ? g.toNonIndexed() : g);
  };
  // body: an egg with shallow horizontal grooves (lathe profile)
  const prof: THREE.Vector2[] = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = -0.05 + t * 0.09;
    const r = Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)) * 0.036 * (1 - 0.06 * (i % 2)) + (t > 0.9 ? 0.004 : 0);
    prof.push(new THREE.Vector2(Math.max(0.004, r), y));
  }
  paint(new THREE.LatheGeometry(prof, 10), 0x3f4a2c);
  // fuse head + lever + ring
  paint(new THREE.CylinderGeometry(0.012, 0.014, 0.022, 8).translate(0, 0.048, 0), 0x8a8d8f);
  paint(new THREE.BoxGeometry(0.012, 0.066, 0.008).translate(0.02, 0.022, 0).rotateZ(-0.12), 0x9a9c9e);
  paint(new THREE.TorusGeometry(0.011, 0.0022, 4, 10).translate(-0.02, 0.056, 0), 0xb4b6b8);
  const geo = mergeGeometries(parts, false)!;
  geo.deleteAttribute('uv');
  geo.scale(1.25, 1.25, 1.25); // a touch over life size so it reads at third-person distances
  geo.computeBoundingSphere();
  return geo;
}

let shared: { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } | null = null;
/** The one grenade geometry + material, shared by the in-flight instances and the grenade in a thrower's hand. */
export function grenadeAssets(): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  if (!shared) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
    material.name = 'grenade';
    shared = { geometry: grenadeGeometry(), material };
  }
  return shared;
}

let tin: { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } | null = null;
/** A can of Smriti Plus (12 cm tall, origin at its middle): bait. */
export function canAssets(): { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  if (!tin) {
    const geometry = new THREE.LatheGeometry([[0, -0.058], [0.024, -0.058], [0.0325, -0.05], [0.0325, -0.016], [0.0325, -0.0155], [0.0325, 0.018], [0.0325, 0.0185], [0.0325, 0.046], [0.0265, 0.057], [0.0265, 0.06], [0.025, 0.057], [0, 0.056]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    const pos = geometry.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), wall = Math.hypot(pos.getX(i), pos.getZ(i)) > 0.032;
      c.set(!wall ? 0xb9bec2 : y > -0.0158 && y < 0.0182 ? 0xf2f4ef : 0x0f8f8a).toArray(col, i * 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45 });
    material.name = 'can';
    tin = { geometry, material };
  }
  return tin;
}

/** The bottle's mesh once it has loaded (for the thrower's hand). */
export let molotovAssets: { geometry: THREE.BufferGeometry; material: THREE.Material } | null = null;

/** One mesh of a throwable's GLB (public/models/weapons), its node transform baked into the geometry. */
async function loadThrowable(id: 'grenade' | 'molotov'): Promise<{ geometry: THREE.BufferGeometry; material: THREE.Material } | null> {
  try {
    const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}models/weapons/${id}.glb`);
    g.scene.updateMatrixWorld(true);
    let m: THREE.Mesh | null = null;
    g.scene.traverse((o) => { if (!m && (o as THREE.Mesh).isMesh) m = o as THREE.Mesh; });
    if (!m) return null;
    const mesh = m as THREE.Mesh;
    // quantised attributes: move them to floats before baking the transform
    const src = mesh.geometry, geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const a = src.attributes[name];
      const f = new THREE.BufferAttribute(new Float32Array(a.count * a.itemSize), a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f.setComponent(i, c, a.getComponent(i, c));
      geometry.setAttribute(name, f);
    }
    geometry.setIndex(src.index);
    geometry.applyMatrix4(mesh.matrixWorld);
    return { geometry, material: mesh.material as THREE.Material };
  } catch { console.warn(`[throwables] ${id}.glb missing`); return null; }
}

const _hit: RayHit = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: 'ground', tag: '' };
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _axis = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

interface Spin { q: THREE.Quaternion; seen: number; roll: number; lying: boolean }

/** Renders World.grenades: one InstancedMesh, interpolated between sim ticks, spinning in flight and rolling on the ground. */
export class GrenadeView {
  readonly mesh: THREE.InstancedMesh;
  private spin = new Map<number, Spin>();
  private frame = 0;

  constructor(scene: THREE.Scene, private capacity = 24) {
    const { geometry, material } = grenadeAssets();
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.name = 'grenades';
    this.mesh.frustumCulled = false; // instances roam the whole campus; there are only ever a few
    this.mesh.castShadow = true;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
    // the detailed model replaces the simple one as soon as it is in (the crates and the hand keep the simple one)
    void loadThrowable('grenade').then((a) => { if (a) { this.mesh.geometry = a.geometry; this.mesh.material = a.material; } });
  }

  /** Shader warm-up: one instance far below the ground, visible, so compile() and the warm-up frames see it. */
  prewarm(on: boolean): void {
    this.mesh.count = on ? 1 : 0;
    this.mesh.visible = on;
    if (on) { this.mesh.setMatrixAt(0, _m.makeTranslation(0, -1000, 0)); this.mesh.instanceMatrix.needsUpdate = true; }
  }

  update(world: World | null, alpha: number, dt: number): void {
    const list = world ? world.grenades.filter((g) => !g.can) : null; // cans: TrickView
    const n = list ? Math.min(list.length, this.capacity) : 0;
    this.frame++;
    for (let i = 0; i < n; i++) {
      const g = list![i];
      let s = this.spin.get(g.id);
      if (!s) {
        s = { q: new THREE.Quaternion().setFromAxisAngle(_axis.set(0.3, 0.2, 1).normalize(), 0.6 + (g.id % 7) * 0.9), seen: 0, roll: 0, lying: false };
        this.spin.set(g.id, s);
      }
      s.seen = this.frame;
      const sp = Math.hypot(g.vx, g.vz);
      if (g.rolling) {
        // on the ground it lies on its side and rolls about its long axis, which lies across the direction of travel
        if (sp > 0.02) {
          _axis.set(g.vz, 0, -g.vx).divideScalar(sp);
          s.roll += (sp / 0.045) * dt;
          s.q.setFromUnitVectors(_up, _axis).multiply(_dq.setFromAxisAngle(_up, s.roll));
          s.lying = true;
        }
      } else {
        // tumbling end over end in flight
        s.lying = false;
        if (sp > 0.02) s.q.premultiply(_dq.setFromAxisAngle(_axis.set(g.vz, 0, -g.vx).divideScalar(sp), (9 + sp * 0.6) * dt));
        else s.q.premultiply(_dq.setFromAxisAngle(_up, 6 * dt));
      }
      _p.set(g.px + (g.x - g.px) * alpha, g.py + (g.y - g.py) * alpha, g.pz + (g.z - g.pz) * alpha);
      // lying down the body is 4.5 cm in radius while the sim centre sits at the 7 cm collision radius; paving and polished floors are
      // drawn a few centimetres above what it rolls on
      if (s.lying) _p.y -= 0.025;
      const f = world!.collision.raycast(_p.x, _p.y + 0.12, _p.z, 0, -1, 0, 0.4, _hit, true);
      if (f) _p.y = Math.max(_p.y, f.y + drawnLift(_p.x, _p.z, f.y, f.tag) + 0.044);
      this.mesh.setMatrixAt(i, _m.compose(_p, s.q, _s));
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) this.mesh.instanceMatrix.needsUpdate = true;
    if (this.spin.size > n) for (const [id, s] of this.spin) if (s.seen !== this.frame) this.spin.delete(id);
  }
}

interface Bottle { mesh: THREE.Mesh | null; t: number; dur: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }

/** Molotovs in flight: a ballistic arc from hand to landing point, tumbling. Purely visual; Fx draws the burning rag and the break. */
export class ThrownBottles {
  private pool: Bottle[] = [];
  private gone = false;

  constructor(scene: THREE.Scene, n = 4) {
    for (let i = 0; i < n; i++) this.pool.push({ mesh: null, t: 1, dur: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    void loadThrowable('molotov').then((a) => {
      if (!a || this.gone) return;
      molotovAssets = a;
      for (const b of this.pool) {
        b.mesh = new THREE.Mesh(a.geometry, a.material);
        b.mesh.name = 'molotov';
        b.mesh.castShadow = true;
        b.mesh.visible = false;
        scene.add(b.mesh);
      }
    });
  }

  throw(from: THREE.Vector3, to: THREE.Vector3, dur: number): void {
    let b = this.pool[0];
    for (const o of this.pool) if (o.t >= o.dur) { b = o; break; }
    b.t = 0; b.dur = dur; b.x = from.x; b.y = from.y; b.z = from.z;
    b.vx = (to.x - from.x) / dur; b.vz = (to.z - from.z) / dur; b.vy = (to.y - from.y) / dur + 4.9 * dur;
  }

  /** `cb(x, y, z, dt)` is called for every bottle in the air, at its burning neck. */
  update(dt: number, cb: (x: number, y: number, z: number, dt: number) => void): void {
    for (const b of this.pool) {
      if (b.t >= b.dur) { if (b.mesh) b.mesh.visible = false; continue; }
      b.t += dt;
      const x = b.x + b.vx * b.t, y = b.y + b.vy * b.t - 4.9 * b.t * b.t, z = b.z + b.vz * b.t;
      const sp = Math.max(0.01, Math.hypot(b.vx, b.vz));
      _dq.setFromAxisAngle(_axis.set(b.vz / sp, 0, -b.vx / sp), b.t * 11);
      _p.copy(_up).applyQuaternion(_dq);
      if (b.mesh) { b.mesh.visible = true; b.mesh.position.set(x, y, z); b.mesh.quaternion.copy(_dq); }
      if (dt > 0) cb(x + _p.x * 0.13, y + _p.y * 0.13, z + _p.z * 0.13, dt);
    }
  }

  clear(): void { for (const b of this.pool) { b.t = b.dur; if (b.mesh) b.mesh.visible = false; } }

  dispose(): void {
    this.gone = true;
    for (const b of this.pool) b.mesh?.removeFromParent();
    const m = this.pool[0].mesh;
    if (m) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  }
}
