import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { QualityProfile } from '../core/Settings';
import { type Machine } from '../sim/ride/machine';
import type { RideProp } from '../sim/ride/tuning';
import type { World } from '../sim/World';
import { plateScale } from '../world/plates';
import { createPropInstancer, type InstancedProp } from '../world/Props';
import { lampCode, lampTime, rideWheels, ROLLS, UNDER, underShade, underShadeMaterial } from '../world/vehicleParts';
import type { FxLike } from './fxTypes';
import type { Physics } from './phys/Physics';
import { TyreMarks, WheelFx } from './rideFx';

const MAX = 12;
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _d = new THREE.Vector3();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where a machine is drawn between two ticks. Its model looks to +Z with the left side at +X, like the people on it. */
export function machinePose(m: Machine, alpha: number, pos: THREE.Vector3, quat: THREE.Quaternion): void {
  const l = (a: number, b: number) => a + (b - a) * alpha, lean = l(m.plean, m.lean), pitch = l(m.ppitch, m.pitch);
  pos.set(l(m.px, m.x), l(m.py, m.y) + m.lift, l(m.pz, m.z));
  // it stands on the edge of its tyres: leaning moves the line of contact a little, lying down brings it onto its side
  const a = Math.abs(lean); if (a > 0.9) pos.y += (a - 0.9) * 0.22;
  quat.setFromEuler(_e.set(-pitch - (m.susR - m.susF) * 0.35, m.pyaw + wrap(m.yaw - m.pyaw) * alpha + Math.PI, lean));
}

/** The machines that are live, drawn with the parked ones' models: two instanced props, empty until somebody gets on one. */
export class RideView {
  readonly group = new THREE.Group();
  private sets = new Map<RideProp, InstancedProp>();
  private puff = 0;
  private marks = new TyreMarks(); private wheels = new Map<number, WheelFx>();

  constructor(scene: THREE.Scene) { this.group.name = 'rides'; this.group.add(this.marks.mesh); scene.add(this.group); }

  async load(assets: Assets, q: QualityProfile): Promise<void> {
    for (const n of ['bike', 'motorbike', 'racer', 'classic', 'retro', 'auto', 'car'] as const) {
      const ip = await createPropInstancer(assets, n, q); if (!ip) continue;
      for (let i = 0; i < MAX; i++) ip.addInstance(_m.makeTranslation(0, -900, 0), new THREE.Color(1, 1, 1), [0, 0]);
      ip.build(); for (let i = 0; i < MAX; i++) ip.setInstance(i, { hide: true });
      this.sets.set(n, ip); this.group.add(ip);
    }
  }

  reset(): void { for (const ip of this.sets.values()) for (let i = 0; i < MAX; i++) ip.setInstance(i, { hide: true }); this.used.clear(); this.marks.clear(); this.wheels.clear(); for (const q of this.under.values()) { q.removeFromParent(); q.geometry.dispose(); } this.under.clear(); }
  private used = new Map<RideProp, number>();
  /** the dark patch under each car and auto */
  private under = new Map<number, THREE.Mesh>();
  private shade(id: number, prop: 'auto' | 'car'): THREE.Mesh { let q = this.under.get(id); if (!q) { this.under.set(id, (q = new THREE.Mesh(underShade(...UNDER[prop]), underShadeMaterial()))); q.name = 'ride_under'; this.group.add(q); } return q; }

  update(dt: number, alpha: number, w: World, physics: Physics | null, fx: FxLike | null): void {
    const list = w.rides.list; if (!list.length && !this.used.size) return;
    const n = new Map<RideProp, number>(), dark = lampTime(w.timeOfDay);
    this.puff -= dt; this.marks.tick(dt);
    for (const r of list) {
      const m = r.m, ip = this.sets.get(m.spec.prop), i = n.get(m.spec.prop) ?? 0; if (!ip || i >= MAX) continue;
      n.set(m.spec.prop, i + 1);
      const f = physics ? physics.floor(m.x, m.z, m.y + 0.3) - m.y : 0, want = f > 0 && f < 0.2 && m.air < 0.05 ? f : 0;
      m.lift += (want - m.lift) * Math.min(1, dt * 14);
      if (physics && dt > 0 && m.speed > 0.3) {
        let q = this.wheels.get(r.id); if (!q) this.wheels.set(r.id, (q = new WheelFx()));
        q.update(m, dt, w.env.rain, this.marks, fx, (x, z, y) => physics.floor(x, z, y));
      }
      machinePose(m, alpha, _p, _q);
      if (r.on) { const s = performance.now() * 0.001; _p.y += Math.sin(s * (95 + 60 * m.rpm)) * 0.0011; }
      ip.setInstance(i, { m: _m.compose(_p, _q, _s.setScalar(plateScale(r.plate))), color: r.color, st: [-m.steer, rideWheels(m.spinF, m.spinR, !!r.seats[0]) + (m.spec.body ? ROLLS : 0) + (m.spec.body ? 1e-3 : 1e-4)], lit: lampCode(r.on && dark ? { head: true } : m.spec.body && r.marked && r.fuel && !r.need.length && !r.seats[0] && !r.on ? { hazard: true } : undefined, 0), hide: false });
      if (m.spec.body) { const q = this.shade(r.id, m.spec.prop as 'auto' | 'car'); q.position.copy(_p); q.quaternion.copy(_q); q.visible = m.air < 0.3; }
      if (r.on && this.puff <= 0 && m.throttle > 0.5 && m.speed < 5) { _d.set(0.17, m.spec.body ? 0.24 : 0.34, m.spec.body ? -m.spec.body.long : -0.95).applyQuaternion(_q).add(_p); fx?.smokeColumn?.(_d, 0.05); }
    }
    if (this.under.size) for (const [id, q] of this.under) if (!list.some((r) => r.id === id)) { q.removeFromParent(); q.geometry.dispose(); this.under.delete(id); }
    if (this.puff <= 0) this.puff = 0.12;
    for (const [k, ip] of this.sets) { for (let i = n.get(k) ?? 0; i < (this.used.get(k) ?? 0); i++) ip.setInstance(i, { hide: true }); }
    this.used = n;
  }
}
