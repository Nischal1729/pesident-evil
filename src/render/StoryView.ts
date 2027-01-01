import * as THREE from 'three';
import { hyp } from './phys/hyp';
import { lightPool } from './LightPool';
import { DropProps } from './dropProps';
import type { HeroBus } from '../world/dressing/heroBus';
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

const CABIN = new THREE.Vector3(), WARM = new THREE.Color(1, 0.78, 0.5);
/** Only the last stretch matters: beyond this a prop is not drawn. */
const VIEW = 75;
const GLINT = 24;

interface View { prop: ObjectiveProp | null; name: string | null; x: number; y: number; z: number; yaw: number; state: string; p: number }
const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), ps = new THREE.Vector3();

/**
 * Draws the story layer of a World from its shared state: usable things, lockable doors, the bus, hazard pools, and a
 * faint glint on small pickups so they can be found in the dark. Knows nothing about rules; safe on a co-op client.
 */
/** between them these use every material of the story's objects */
const SAMPLE_KINDS = ['generator', 'radio', 'workbench', 'perk_chai', 'perk_noodles', 'lost_found', 'note', 'scrap_box', 'medkit', 'door_metal', 'siren', 'supply_drop', 'battery', 'centrifuge', 'sample_case', 'id_card', 'clicker', 'can_crate', 'vest_rail', 'squad_locker'];

const ON_GROUND = new Set(['fuel_can', 'petrol_drum', 'plug_box', 'helmet_key']);

export class StoryView {
  floor: ((x: number, z: number, y: number) => number) | null = null;
  private create: ((kind: string) => ObjectiveProp) | null = null;
  private things = new Map<string, View>();
  private doors = new Map<string, ObjectiveProp>();
  /** the bus in the bay (world/dressing/heroBus.ts): the finale drives it off */
  bus: HeroBus | null = null;
  private busState = { t: 0, on: 0, away: false };
  private hazards = new Map<number, string>();
  private glints: THREE.InstancedMesh;
  private glintMat: THREE.MeshBasicMaterial;
  private t = 0;
  /** what the infected drop: real things on the floor, each with a spark over it */
  private dropProps = new DropProps();
  private drops = new Map<number, { o: THREE.Object3D; born: number; y: number }>();
  private group = new THREE.Group();
  /** headlights on while the engine runs (two spots' worth in one) */

  constructor(private scene: THREE.Scene) {
    this.group.name = 'story';
    scene.add(this.group);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    // a four-pointed spark
    for (const [w, h, k] of [[32, 32, 0.28], [32, 3.2, 0.9], [3.2, 32, 0.9], [7, 7, 0.9]]) {
      g.save(); g.translate(32, 32); g.scale(w / 32, h / 32);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 32);
      gr.addColorStop(0, `rgba(255,246,222,${k})`); gr.addColorStop(0.35, `rgba(255,236,190,${k * 0.32})`); gr.addColorStop(1, 'rgba(255,230,170,0)');
      g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); g.restore();
    }
    this.glintMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.glints = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.glintMat, 64);
    this.glints.frustumCulled = false;
    this.glints.count = 0;
    this.group.add(this.glints);
  }

  async load(assets: Assets): Promise<void> {
    await this.dropProps.load(assets);
    const loader = Object.values(propModules)[0];
    if (loader) {
      try {
        const m = (await loader()) as { createObjectiveProp?: (k: string) => ObjectiveProp; loadObjectiveProps?: (a: Assets) => Promise<void> };
        await m.loadObjectiveProps?.(assets);
        this.create = m.createObjectiveProp ?? null;
      } catch (e) { console.warn('[story] objective props unavailable', e); }
    }
  }

  /** One of everything the story may put down or the infected may drop, for the shader warm-up (Game.warmShaders). */
  samples(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const k of ['ammo', 'health'] as const) { const o = this.dropProps.make(k); if (o) out.push(o); }
    for (const k of SAMPLE_KINDS) try {
      const p = this.create?.(k);
      if (p) { p.setState?.('ready', 0); out.push(p.object); }
    } catch { /* that one is made when it is needed */ }
    return out;
  }

  reset(fx: FxLike | null): void {
    for (const v of this.things.values()) v.prop?.object.removeFromParent();
    this.things.clear();
    for (const v of this.drops.values()) v.o.removeFromParent();
    this.drops.clear();
    for (const d of this.doors.values()) d.object.removeFromParent();
    this.doors.clear();
    for (const id of this.hazards.keys()) fx?.clearArea?.(id);
    this.hazards.clear();
    this.glints.count = 0;
    this.bus?.park();
    this.busState = { t: 0, on: 0, away: false };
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
    // what stands on the ground stands on the ground as it is drawn (phys/Physics.ts floor), which is a few cm higher in places
    const f = t.prop && ON_GROUND.has(t.prop) ? (this.floor?.(t.pos[0], t.pos[2], t.pos[1] + 0.3) ?? t.pos[1]) - t.pos[1] : 0;
    v.prop.object.position.set(t.pos[0], t.pos[1] + (f > 0 && f < 0.15 ? f : 0), t.pos[2]);
    v.prop.object.rotation.y = t.yaw;
  }

  update(dt: number, w: World, cam: THREE.PerspectiveCamera, fx: FxLike | null): void {
    this.t += dt;
    const s = w.shared;
    // things
    const q = cam.quaternion;
    let n = 0;
    for (const id in s.things) {
      const t = s.things[id];
      let v = this.things.get(id);
      if (!v || v.name !== t.prop || v.x !== t.pos[0] || v.y !== t.pos[1] || v.z !== t.pos[2] || v.yaw !== t.yaw) {
        v?.prop?.object.removeFromParent();
        v = { prop: t.prop ? this.make(t.prop, t.w) : null, name: t.prop, x: t.pos[0], y: t.pos[1], z: t.pos[2], yaw: t.yaw, state: '', p: NaN };
        this.things.set(id, v);
        this.place(v, t);
      }
      const d = hyp(t.pos[0] - cam.position.x, t.pos[1] - cam.position.y, t.pos[2] - cam.position.z);
      if (v.prop) {
        v.prop.object.visible = d < VIEW;
        const pp = Math.round(t.p * 100);
        if (t.state !== v.state || pp !== v.p) { v.state = t.state; v.p = pp; v.prop.setState?.(t.state, t.p); }
        if (v.prop.object.visible) v.prop.update?.(dt);
      }
      if (t.glow && t.state === 'ready' && d < GLINT && n < 64) {
        const pulse = Math.pow(Math.max(0, Math.sin(this.t * 2.1 + id.length * 1.7 + t.pos[0])), 3);
        const k = (0.1 + 0.34 * pulse) * Math.min(1, (GLINT - d) / 6) * Math.min(1, 0.12 + d / 9); // a spark, never a ball of light in the face
        ps.set(t.pos[0], t.pos[1] + (t.prop ? 0.35 : 0.95), t.pos[2]);
        sc.setScalar(k);
        m4.compose(ps, q, sc);
        this.glints.setMatrixAt(n++, m4);
      }
    }
    for (const pk of w.pickups) {
      let v = this.drops.get(pk.id);
      if (!v) {
        const own = pk.kind === 'scrap' ? null : this.dropProps.make(pk.kind), o = own ?? this.make(pk.kind === 'scrap' ? 'bus_toolbox' : 'medkit').object;
        if (own) this.group.add(own);
        o.scale.setScalar(pk.kind === 'scrap' ? 0.6 : 1.15);
        o.rotation.order = 'YXZ';
        o.rotation.y = pk.id * 2.4;
        v = { o, born: this.t, y: pk.pos.y };
        this.drops.set(pk.id, v);
      }
      const a = Math.min(1, (this.t - v.born) / 0.45), d = Math.hypot(pk.pos.x - cam.position.x, pk.pos.z - cam.position.z);
      v.o.position.set(pk.pos.x, pk.pos.y + Math.sin(a * Math.PI) * 0.55 + (pk.kind === 'health' ? 0.09 : 0), pk.pos.z); // tossed up as the body falls
      v.o.rotation.x = (1 - a) * 2.2 - (pk.kind === 'health' ? Math.PI / 2 : 0); // (the case lies on its back, cross up)
      v.o.visible = d < 45 && (pk.ttl > 6 || Math.sin(this.t * 11) > -0.2);
      if (v.o.visible && a >= 1 && n < 64) {
        ps.set(pk.pos.x, pk.pos.y + 0.42, pk.pos.z);
        sc.setScalar((0.3 + 0.22 * Math.sin(this.t * 3.4 + pk.id)) * Math.min(1, 0.2 + d / 7));
        m4.compose(ps, q, sc);
        this.glints.setMatrixAt(n++, m4);
      }
    }
    for (const [id, v] of this.drops) if (!w.pickups.some((p) => p.id === id)) { v.o.removeFromParent(); this.drops.delete(id); }
    this.glints.count = n;
    this.glints.instanceMatrix.needsUpdate = true;
    for (const [id, v] of this.things) if (!s.things[id]) { v.prop?.object.removeFromParent(); this.things.delete(id); }
    // locked doorways
    for (const d of DOORS) {
      if (d.look === 'lift') continue; // world/lift.ts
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
    const b = w.bus, hero = this.bus, st = this.busState;
    if (hero && b.active) {
      // the engine flap stands open until everything is fitted; then it shuts, the lamps come on and the whole thing shivers
      const was = st.on;
      st.on = Math.max(0, Math.min(1, st.on + (b.running ? dt / 1.6 : -dt)));
      if (st.on !== was) { hero.setHatch(1 - st.on); hero.setLights(b.running ? Math.max(0, st.on * 1.25 - 0.25) : 0); }
      if (b.running) st.t += dt;
      hero.shake(b.running ? st.t : 0);
      if (b.s > 0.02 || st.away) { st.away = true; hero.drive(b.x, b.y, b.z, b.yaw + Math.PI); hero.setRoll(b.s); }
      if (st.on > 0) lightPool.request(CABIN.set(b.x, b.y + 2.35, b.z), WARM, 26 * st.on, 7, 0.9); // the people inside want a light on
      if (b.running && Math.random() < dt * (b.moving ? 6 : 2.5)) fx?.smokeColumn?.(new THREE.Vector3(b.x + Math.sin(b.yaw) * 5.3, b.y + 0.4, b.z + Math.cos(b.yaw) * 5.3), 0.25);
    } else if (hero && st.away) { hero.park(); this.busState = { t: 0, on: 0, away: false }; }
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
