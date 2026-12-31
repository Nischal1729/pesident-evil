import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { DOORS } from '../sim/doors';
import type { Thing } from '../sim/shared';
import type { World } from '../sim/World';
import type { FxLike } from './fxTypes';

/** What world/objectiveProps.ts makes: a model with its own state changes and small animations. */
export interface ObjectiveProp {
  object: THREE.Object3D;
  setState?(s: 'off' | 'ready' | 'busy' | 'done', p: number): void;
  update?(dt: number): void;
}
const propModules = import.meta.glob('../world/objectiveProps.ts');

/** Only the last stretch matters: beyond this a prop is not drawn. */
const VIEW = 75;
const GLINT = 24;

interface View { prop: ObjectiveProp | null; key: string; sent: string }

/**
 * Draws the story layer of a World from its shared state: usable things, lockable doors, the bus, hazard pools, and a
 * faint glint on small pickups so they can be found in the dark. Knows nothing about rules; safe on a co-op client.
 */
export class StoryView {
  private create: ((kind: string) => ObjectiveProp) | null = null;
  private things = new Map<string, View>();
  private doors = new Map<string, ObjectiveProp>();
  private bus: THREE.Object3D | null = null;
  private busShake = 0;
  private hazards = new Map<number, string>();
  private glints: THREE.InstancedMesh;
  private glintMat: THREE.MeshBasicMaterial;
  private t = 0;
  private group = new THREE.Group();
  /** headlights on while the engine runs (two spots' worth in one) */
  private busLight = new THREE.SpotLight(0xfff0d0, 0, 45, 0.6, 0.7, 1.6);

  constructor(private scene: THREE.Scene) {
    this.group.name = 'story';
    scene.add(this.group);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,240,200,0.55)'); gr.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.glintMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.glints = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.glintMat, 64);
    this.glints.frustumCulled = false;
    this.glints.count = 0;
    this.group.add(this.glints);
  }

  async load(assets: Assets): Promise<void> {
    const loader = Object.values(propModules)[0];
    if (loader) {
      try {
        const m = (await loader()) as { createObjectiveProp?: (k: string) => ObjectiveProp; loadObjectiveProps?: (a: Assets) => Promise<void> };
        await m.loadObjectiveProps?.(assets);
        this.create = m.createObjectiveProp ?? null;
      } catch (e) { console.warn('[story] objective props unavailable', e); }
    }
    try {
      const gltf = await assets.gltf('models/props/college_bus.glb');
      if (!gltf) throw new Error('not found');
      this.bus = gltf.scene.clone(true);
      this.bus.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.bus.visible = false;
      this.busLight.castShadow = false;
      this.busLight.visible = false;
      this.group.add(this.bus);
    } catch (e) { console.warn('[story] bus model unavailable', e); }
  }

  reset(fx: FxLike | null): void {
    for (const v of this.things.values()) v.prop?.object.removeFromParent();
    this.things.clear();
    for (const d of this.doors.values()) d.object.removeFromParent();
    this.doors.clear();
    for (const id of this.hazards.keys()) fx?.clearArea?.(id);
    this.hazards.clear();
    this.glints.count = 0;
    if (this.bus) this.bus.visible = false;
  }

  private make(kind: string, w?: number): ObjectiveProp {
    let p: ObjectiveProp | null = null;
    try { p = this.create?.(kind) ?? null; } catch (e) { console.warn(`[story] prop ${kind}`, e); }
    p ??= fallback(kind);
    if (w && kind.startsWith('door_')) { const size = new THREE.Box3().setFromObject(p.object).getSize(new THREE.Vector3()); if (size.x > 0.1) p.object.scale.x = w / size.x; }
    this.group.add(p.object);
    return p;
  }

  private place(v: View, t: Thing): void {
    if (!v.prop) return;
    v.prop.object.position.set(t.pos[0], t.pos[1], t.pos[2]);
    v.prop.object.rotation.y = t.yaw;
  }

  update(dt: number, w: World, cam: THREE.PerspectiveCamera, fx: FxLike | null): void {
    this.t += dt;
    const s = w.shared;
    // things
    const m4 = new THREE.Matrix4(), q = cam.quaternion, sc = new THREE.Vector3(), ps = new THREE.Vector3();
    let n = 0;
    for (const id in s.things) {
      const t = s.things[id];
      let v = this.things.get(id);
      const key = `${t.prop}|${t.pos}|${t.yaw}`;
      if (!v || v.key !== key) {
        v?.prop?.object.removeFromParent();
        v = { prop: t.prop ? this.make(t.prop, t.w) : null, key, sent: '' };
        this.things.set(id, v);
        this.place(v, t);
      }
      const d = Math.hypot(t.pos[0] - cam.position.x, t.pos[1] - cam.position.y, t.pos[2] - cam.position.z);
      if (v.prop) {
        v.prop.object.visible = d < VIEW;
        const st = `${t.state}|${t.p.toFixed(2)}`;
        if (st !== v.sent) { v.sent = st; v.prop.setState?.(t.state, t.p); }
        if (v.prop.object.visible) v.prop.update?.(dt);
      }
      if (t.glow && t.state === 'ready' && d < GLINT && n < 64) {
        const pulse = Math.pow(Math.max(0, Math.sin(this.t * 2.1 + id.length * 1.7 + t.pos[0])), 3);
        const k = (0.1 + 0.34 * pulse) * Math.min(1, (GLINT - d) / 6);
        ps.set(t.pos[0], t.pos[1] + (t.prop ? 0.35 : 0.95), t.pos[2]);
        sc.setScalar(k);
        m4.compose(ps, q, sc);
        this.glints.setMatrixAt(n++, m4);
      }
    }
    this.glints.count = n;
    this.glints.instanceMatrix.needsUpdate = true;
    for (const [id, v] of this.things) if (!s.things[id]) { v.prop?.object.removeFromParent(); this.things.delete(id); }
    // locked doorways
    for (const d of DOORS) {
      const shut = !!s.locked[d.id];
      let v = this.doors.get(d.id);
      if (shut && !v) {
        v = this.make(`door_${d.look}`, Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]));
        v.object.position.set((d.a[0] + d.b[0]) / 2, d.y, (d.a[1] + d.b[1]) / 2);
        v.object.rotation.y = Math.atan2(-(d.b[1] - d.a[1]), d.b[0] - d.a[0]);
        this.doors.set(d.id, v);
      } else if (!shut && v) { v.object.removeFromParent(); this.doors.delete(d.id); }
    }
    // the bus
    if (this.bus) {
      const b = w.bus;
      this.bus.visible = b.active;
      if (b.active) {
        this.busShake += dt * 38;
        const j = b.running ? 0.006 : 0;
        this.bus.position.set(b.x, b.y + Math.sin(this.busShake) * j, b.z);
        this.bus.rotation.set(0, b.yaw + Math.PI, Math.sin(this.busShake * 0.7) * j * 0.5);
        if (b.running && b.moving && Math.random() < dt * 6) fx?.smokeColumn?.(new THREE.Vector3(b.x + Math.sin(b.yaw) * 5.3, b.y + 0.4, b.z + Math.cos(b.yaw) * 5.3), 0.25);
      }
    }
    // pools, clouds and fires: the FX module draws them by id
    const seen = new Set<number>();
    for (const h of w.hazards.list) {
      seen.add(h.id);
      if (this.hazards.has(h.id)) continue;
      this.hazards.set(h.id, h.kind);
      const p = new THREE.Vector3(h.x, h.y, h.z);
      if (h.kind === 'acid') fx?.acidPool?.(h.id, p, h.r); else if (h.kind === 'gas') fx?.gas?.(h.id, p, h.r); else fx?.fire?.(h.id, p, h.r);
    }
    for (const id of this.hazards.keys()) if (!seen.has(id)) { fx?.clearArea?.(id); this.hazards.delete(id); }
  }
}

const FALLBACK: Record<string, [number, number, number, number]> = {
  generator: [1.6, 1.1, 0.8, 0x6a6f3a], fuel_can: [0.3, 0.4, 0.2, 0x2f4d2a], battery: [0.35, 0.25, 0.2, 0x222222], breaker: [0.5, 0.8, 0.2, 0x7a7f86],
  centrifuge: [0.6, 0.5, 0.6, 0xdfe3e6], sample_case: [0.4, 0.3, 0.25, 0xd06a2a], id_card: [0.12, 0.02, 0.08, 0xffffff], av_desk: [1.6, 0.9, 0.7, 0x24262a],
  workbench: [1.8, 0.95, 0.7, 0x6b4a2e], lost_found: [1.4, 2, 0.6, 0x3a4c66], note: [0.21, 0.02, 0.3, 0xf2ecd8], ammo_box: [0.5, 0.35, 0.3, 0x55602f],
  medkit: [0.4, 0.4, 0.2, 0xe8e8e8], bus_toolbox: [0.5, 0.25, 0.25, 0xb03020], siren: [0.4, 1.4, 0.4, 0xc03028], supply_drop: [1.2, 1, 1.2, 0x55602f],
  door_metal: [2, 2.3, 0.12, 0x5a6068], door_barricade: [2.2, 1.5, 0.7, 0x6b4a2e], door_chained: [2, 2.3, 0.1, 0x4a4f56],
};
function fallback(kind: string): ObjectiveProp {
  const [x, y, z, c] = FALLBACK[kind] ?? [0.8, 1, 0.6, 0x8a6a3a];
  const m = new THREE.Mesh(new THREE.BoxGeometry(x, y, z).translate(0, y / 2, 0), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  m.castShadow = m.receiveShadow = true;
  const o = new THREE.Group();
  o.add(m);
  return { object: o, setState: (s) => { o.visible = !(s === 'done' && kind.startsWith('door_')); } };
}
