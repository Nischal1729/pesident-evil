import * as THREE from 'three';
import type { StaticCollision } from '../../sim/Collision';
import { KNOCK } from '../../world/topple';
import type { Weight } from '../../world/loose';
import { DT, Rigid, type Shape } from './rigid';
import { SolidSet } from './solids';

/** A prop that is drawn in numbers (world/Props.ts): one instance of it can be taken over and moved. */
export interface Row { setInstance(i: number, o: { m?: THREE.Matrix4 }): void; matrixOf(i: number, out: THREE.Matrix4): THREE.Matrix4 }
/** rows that hold things which can be knocked over, and their form (filled in while the props are built) */
export const ROWS = new Map<string, { row: Row; shape: Shape }>();

interface Body { row: Row; i: number; b: Rigid; w: Weight; scale: number; home: THREE.Matrix4 }
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

/** Barricades and dustbins that something fast ran into: each moves as a rigid body and stays where it comes to lie. */
export class Toppled {
  private live: Body[] = []; private all: Body[] = []; private acc = 0;
  onKnock: ((x: number, y: number, z: number, v: number, w: Weight) => void) | null = null;
  get moving(): number { return this.live.length; }

  /** Everything back where it stood. */
  reset(): void { for (const t of this.all) t.row.setInstance(t.i, { m: t.home }); this.all.length = this.live.length = 0; }

  throw(col: StaticCollision, set: string, i: number, vx: number, vz: number, from: { x: number; y: number; z: number }): void {
    const r = ROWS.get(set), w = KNOCK[set]; if (!r || !w || this.all.some((t) => t.row === r.row && t.i === i)) return;
    const home = r.row.matrixOf(i, new THREE.Matrix4()); home.decompose(_p, _q, _s);
    const b = new Rigid(r.shape, _s.x, w.kg, w.f ?? 0.5, w.e ?? 0.2, new SolidSet(col)), h = r.shape;
    b.q.set([_q.x, _q.y, _q.z, _q.w]); b.turned();
    b.x = _p.x + (b.R[0] * h.cx + b.R[1] * h.cy + b.R[2] * h.cz) * _s.x; b.y = _p.y + (b.R[3] * h.cx + b.R[4] * h.cy + b.R[5] * h.cz) * _s.x; b.z = _p.z + (b.R[6] * h.cx + b.R[7] * h.cy + b.R[8] * h.cz) * _s.x;
    shove(b, vx, vz, from);
    const t: Body = { row: r.row, i, b, w, scale: _s.x, home }; this.live.push(t); this.all.push(t);
  }

  update(dt: number): void {
    const A = this.live; if (!A.length) { this.acc = 0; return; }
    this.acc = Math.min(this.acc + dt, 3 * DT + 1e-6);
    while (this.acc >= DT) { this.acc -= DT; for (const t of A) if (!t.b.asleep) { t.b.step(); if (t.b.knock > 1.2) this.onKnock?.(t.b.x, t.b.y, t.b.z, t.b.knock, t.w); } }
    for (let k = A.length - 1; k >= 0; k--) {
      const { b, row, i, scale: s } = A[k], R = b.R, h = b.shape, a = b.asleep ? 0 : this.acc;
      _m.set(R[0] * s, R[1] * s, R[2] * s, b.x + b.vx * a - (R[0] * h.cx + R[1] * h.cy + R[2] * h.cz) * s, R[3] * s, R[4] * s, R[5] * s, b.y + (b.touching ? 0 : b.vy * a) - (R[3] * h.cx + R[4] * h.cy + R[5] * h.cz) * s,
        R[6] * s, R[7] * s, R[8] * s, b.z + b.vz * a - (R[6] * h.cx + R[7] * h.cy + R[8] * h.cz) * s, 0, 0, 0, 1);
      row.setInstance(i, { m: _m });
      if (b.asleep || b.y < -40) { A[k] = A[A.length - 1]; A.pop(); }
    }
  }
}

/** Struck low by something that comes with (vx, vz) from `from`: up, away and round. */
export function shove(b: Rigid, vx: number, vz: number, from: { x: number; y: number; z: number }): void {
  const v = Math.hypot(vx, vz) || 1, ux = vx / v, uz = vz / v, dx = b.x - from.x, dz = b.z - from.z, side = dx * -uz + dz * ux;
  const k = Math.max(-1, Math.min(1, side / 0.6)), gx = ux - uz * k * 0.45, gz = uz + ux * k * 0.45, go = Math.min(13, v * (0.85 - Math.min(0.3, b.kg * 0.012)));
  b.push(-ux * 0.1 + uz * k * b.reach * 0.3, -b.reach * 0.22, -uz * 0.1 - ux * k * b.reach * 0.3, gx * go * b.kg, (1.2 + go * 0.2) * b.kg, gz * go * b.kg); b.limit(15, 13);
}
