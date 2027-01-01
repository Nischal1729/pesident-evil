import type { WorldKit } from './kit';
import type { V2 } from './layout';
import { pieceAt } from './dressing/furniture';

type UV = [number, number, number, number];

/** A wall that does not run along an axis, seen from the room on the left-hand side of a → b: everything on it is put by `s` metres along it and `o` metres into the room. */
export class RoomLine {
  readonly len: number; readonly u: V2; readonly n: V2;
  /** turn of a box that lies along the line; of a piece of furniture with its back to it */
  readonly rot: number; readonly yaw: number;
  /** `t` = half the wall's thickness: `o` counts from its face */
  constructor(readonly a: V2, readonly b: V2, readonly t = 0) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = (this.len = Math.hypot(dx, dz)); this.u = [dx / l, dz / l]; this.n = [-dz / l, dx / l]; this.rot = Math.atan2(-this.u[1], this.u[0]); this.yaw = Math.atan2(this.n[0], this.n[1]);
  }
  at(s: number, o = 0): V2 { const k = this.t + o; return [this.a[0] + this.u[0] * s + this.n[0] * k, this.a[1] + this.u[1] * s + this.n[1] * k]; }
  /** Rectangle of the floor before the wall. */
  rect(s0: number, s1: number, o0: number, o1: number): V2[] { return [this.at(s0, o0), this.at(s1, o0), this.at(s1, o1), this.at(s0, o1)]; }
  /** A model of the furniture kit, its back to the wall. */
  piece(name: string, s: number, y: number, o = 0, turn = 0, color?: number, shadow = true): void { const p = this.at(s, o); pieceAt(name, p[0], y, p[1], this.yaw + turn, color, shadow); }
  sign(kit: WorldKit, uv: UV, s: number, y: number, w: number, h: number, o = 0.02, glow = false): void { const p = this.at(s, o); kit.signQuad(uv, p[0], y, p[1], w, h, this.n[0], this.n[1], glow); }
}
