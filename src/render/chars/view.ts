import * as THREE from 'three';
import type { Actor } from '../../sim/actors';
import type { Body } from './bodies';
import type { ClipSet } from './clips';
import type { Crowd, PosePool } from './crowd';
import { B, NALL, NCORE, Pose, type RigDef } from './rig';
import { drawnFloor } from '../../world/drawnFloor';
import { Ragdoll, type Ground } from './ragdoll';
import type { Physics } from '../phys/Physics';

/** What the views need from the manager. */
export interface CharContext {
  crowd: Crowd;
  clips: ClipSet;
  ground: Ground;
  /** the player's head while the shoulder camera is on: bodies between it and the camera turn see-through */
  focus: THREE.Vector3 | null;
  /** bodies and loose things (src/render/phys) */
  physics: Physics | null;
}

/** Colours and effect parameters of one character (see the parameter texels in material.ts). */
export interface Skin {
  shirt: THREE.Color; pants: THREE.Color; shoes: THREE.Color; hair: THREE.Color; skin: THREE.Color; hat: THREE.Color;
  seed: number; grime: number; blood: number; wound: number;
  /** 0 healthy .. 1 long dead */
  infection: number;
  eyes: number;
  /** worn accessories (null = none) */
  pack: THREE.Color | null; lanyard: THREE.Color | null;
  /** which of the body's haircuts (hair.ts; any whole number, below 0: none), and how much of its length is cut off (0..0.6) */
  cut: number; trim: number;
  /** woven into the shirt: 0 nothing, 1 plaid, 2 small checks, 3 pin stripes, 4 broad stripes */
  pattern: number;
}

export const newSkin = (): Skin => ({
  shirt: new THREE.Color(1, 1, 1), pants: new THREE.Color(1, 1, 1), shoes: new THREE.Color(1, 1, 1), hair: new THREE.Color(1, 1, 1), skin: new THREE.Color(1, 1, 1), hat: new THREE.Color(1, 1, 1),
  seed: 0, grime: 0, blood: 0, wound: 0, infection: 0, eyes: 0, pack: null, lanyard: null, cut: 0, trim: 0, pattern: 0,
});

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (x: number, a: number, b: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** exponential approach, independent of the frame rate */
export const damp = (a: number, b: number, k: number, dt: number): number => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a: number): number => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

/** A keyframe track: rows of [time, v0, v1, …], eased between keys. */
export type Track = number[][];
export function track(out: Float32Array, k: Track, t: number): void {
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1], u = clamp01((t - a[0]) / (b[0] - a[0] || 1)), e = u * u * (3 - 2 * u);
  for (let c = 1; c < a.length; c++) out[c - 1] = a[c] + (b[c] - a[c]) * e;
}

/** Common part of survivors and infected: placement, pose texture row, collapse into a ragdoll, dissolve. */
export abstract class CharView {
  readonly root = new THREE.Group();
  /** how far the floor under the feet is drawn above the one that is walked on */
  private up = NaN;
  /** stand-in kept for callers that look for a mesh; the bodies are drawn in batches */
  readonly mesh = new THREE.Object3D();
  muzzle: THREE.Object3D | null = null;
  readonly pose = new Pose();
  readonly rig: RigDef;
  readonly row: number;
  protected pool: PosePool;
  /** metres per model unit */
  readonly scale: number;
  protected t = Math.random() * 60;
  protected doll: Ragdoll | null = null;
  protected yaw = 0;
  /** how fast the body has been moving (m/s, smoothed): it falls with that speed */
  protected mvx = 0; protected mvz = 0;
  private lx = NaN; private lz = 0;
  /** the joints of the pose before this one, and how long ago that was */
  private was = new Float32Array(NCORE * 3);
  private wasDt = 0;
  protected dist = 0;
  protected frame = Math.floor(Math.random() * 4);
  protected pending = 0;
  /** current effect parameters */
  dissolve = 0;
  flash = 0;
  highlight = 0;
  /** 0 solid .. 1 gone: standing in the way of the camera */
  ghost = 0;
  armor = 0;
  pulse = 0;
  stump = 0;
  /** fingers follow the clip's grip; a view that poses them itself turns this off */
  protected looseHands = true;
  radius: number;

  constructor(readonly actor: Actor, readonly body: Body, protected ctx: CharContext, height: number, readonly skin: Skin) {
    this.rig = body.rig;
    this.pool = ctx.crowd.pool(body);
    this.row = this.pool.alloc();
    this.scale = (height / body.height) * actor.scale;
    this.radius = 1.25 * this.scale;
    this.root.add(this.mesh);
    this.root.scale.setScalar(this.scale);
    this.writeSkin();
  }

  writeSkin(): void {
    if (this.row < 0) return;
    const d = this.pool.data, s = this.skin;
    let o = this.pool.paramsAt(this.row);
    for (const [c, a] of [[s.shirt, s.seed], [s.pants, s.grime], [s.shoes, s.blood], [s.hair, s.wound], [s.skin, s.infection], [s.hat, s.eyes]] as [THREE.Color, number][]) {
      d[o++] = c.r; d[o++] = c.g; d[o++] = c.b; d[o++] = a;
    }
    o += 8; // effects, written every frame
    for (const c of [s.pack, s.lanyard]) { d[o++] = c?.r ?? 0; d[o++] = c?.g ?? 0; d[o++] = c?.b ?? 0; d[o++] = c ? 1 : 0; }
    d[o + 3] = (s.cut < 0 ? 99 : Math.floor(s.cut) % this.body.cuts) + Math.min(0.99, s.trim);
  }

  /** where the head was, how far its hair lags behind, how fast */
  private lag = new Float32Array(9);
  /** Hair and tails trail behind the head and swing after it. Called for those close to the camera. */
  trailHair(dt: number): void {
    if (this.row < 0 || !this.body.female) return;
    const d = this.pool.data, o = this.pool.at(this.row) + B.Head * 12, J = this.rig.J, h = B.Head * 3, q = this.lag, f = this.pool.paramsAt(this.row) + 40, far = this.dist > 16;
    const step = Math.min(0.034, Math.max(dt, 0.001));
    for (let r = 0; r < 3; r++) {
      const i = o + r * 4, x = d[i] * J[h] + d[i + 1] * (J[h + 1] + 0.08) + d[i + 2] * (J[h + 2] - 0.10) + d[i + 3], went = x - q[r];
      q[r] = x;
      if (far || Math.abs(went) > 0.6) { q[3 + r] = q[6 + r] = 0; d[f + r] = 0; continue; }
      const e = q[3 + r] - went * 0.55, v = q[6 + r] + (-70 * e - 7.5 * q[6 + r]) * step;
      q[6 + r] = v;
      q[3 + r] = Math.max(-0.13, Math.min(0.13, e + v * step));
      d[f + r] = q[3 + r] * (r === 1 ? 0.35 : 1) + (r === 1 ? 0 : Math.sin(this.t * (1.3 + r * 0.35) + this.skin.seed * 40) * 0.004); // a little air
    }
  }

  protected place(alpha: number, camPos: THREE.Vector3, dt = 0): void {
    const a = this.actor, p = this.root.position;
    p.lerpVectors(a.prev, a.pos, alpha);
    // the floor as it is drawn lies a little over the one that is walked on
    const up = drawnFloor.lift(p.x, p.y, p.z); this.up += (up - this.up) * (Number.isNaN(this.up) || dt <= 0 ? 1 : Math.min(1, dt * 14)); if (Number.isNaN(this.up)) this.up = up; p.y += this.up;
    if (dt > 0 && !this.doll && !a.anim.dead) {
      const k = Math.min(1, dt * 20), vx = (p.x - this.lx) / dt, vz = (p.z - this.lz) / dt;
      if (Math.abs(vx) + Math.abs(vz) < 16) { this.mvx += (vx - this.mvx) * k; this.mvz += (vz - this.mvz) * k; } else if (Number.isNaN(vx)) this.mvx = this.mvz = 0;
      this.lx = p.x; this.lz = p.z;
    }
    this.yaw = a.prevYaw + wrap(a.yaw - a.prevYaw) * alpha + Math.PI;
    this.root.rotation.y = this.yaw;
    this.dist = p.distanceTo(camPos);
    const f = this.ctx.focus;
    let g = 0;
    if (f && this.dist < 7 && !this.doll) g = inTheWay(p, this.scale, camPos, f);
    this.ghost += (g - this.ghost) * 0.25;
    if (this.ghost < 0.01) this.ghost = 0;
  }

  /** Bend the pose; the base class turns it into matrices. */
  protected abstract animate(dt: number): void;

  /** Before the pose changes: remember where the joints were. */
  protected remember(dt: number): void { this.was.set(this.pose.P.subarray(0, NCORE * 3)); this.wasDt = dt; }

  /** The body falls: from the pose it is in, with the speed it had, thrown by what hit it. (dx, dz): where a blow nobody reported came from. */
  protected collapse(dx: number, dz: number, push: number): void {
    const p = this.root.position, P = this.pose.P, vm = _vm, dt = this.wasDt;
    for (let i = 0; i < NCORE * 3; i++) vm[i] = dt > 0.004 ? Math.max(-3, Math.min(3, ((P[i] - this.was[i]) / dt) * 0.7)) : 0;
    const ph = this.ctx.physics;
    this.doll = ph ? ph.fall(this.actor, this.rig, this.pose, p.x, p.y - this.up, p.z, this.yaw, this.scale, this.mvx, this.mvz, vm, dx, dz, push)
      : new Ragdoll(this.rig, this.pose, p.x, p.y - this.up, p.z, this.yaw, this.scale, this.mvx, this.mvz, vm, [], 0.4, 1, 0.5, null);
  }
  /** One frame of the falling body; returns whether it moved. */
  protected tumble(dt: number): boolean {
    const d = this.doll!, slept = d.asleep, p = this.root.position;
    if (this.ctx.physics) this.ctx.physics.step(d, dt); else d.step(dt);
    if (slept && d.asleep && d.age > 0.5) return false;
    d.write(this.pose, p.x, p.y - this.up, p.z, this.yaw); // (bodies fall onto the floor of the rules)
    return true;
  }
  protected getUp(): void { if (this.doll) { this.ctx.physics?.drop(this.doll); this.doll = null; this.lx = NaN; } }
  /** the body on the ground, when it is no longer standing where its actor is */
  get fallen(): Ragdoll | null { return this.doll; }

  /** World matrices of all bones into the pose texture. */
  protected write(): void {
    if (this.row < 0) return;
    const { D, P } = this.pose, J = this.rig.J, d = this.pool.data, n = this.pool.bones, s = this.scale, p = this.root.position;
    const yaw = this.doll ? 0 : this.yaw, c = Math.cos(yaw), sn = Math.sin(yaw);
    let o = this.pool.at(this.row);
    for (let b = 0; b < n; b++) {
      const q = b * 4, x = D[q], y = D[q + 1], z = D[q + 2], w = D[q + 3];
      const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
      const a0 = 1 - 2 * (yy + zz), a1 = 2 * (xy - wz), a2 = 2 * (xz + wy);
      const b0 = 2 * (xy + wz), b1 = 1 - 2 * (xx + zz), b2 = 2 * (yz - wx);
      const c0 = 2 * (xz - wy), c1 = 2 * (yz + wx), c2 = 1 - 2 * (xx + yy);
      const j = b * 3, jx = J[j], jy = J[j + 1], jz = J[j + 2], tx = P[j], ty = P[j + 1], tz = P[j + 2];
      const m0 = (c * a0 + sn * c0) * s, m1 = (c * a1 + sn * c1) * s, m2 = (c * a2 + sn * c2) * s;
      const n0 = b0 * s, n1 = b1 * s, n2 = b2 * s;
      const r0 = (-sn * a0 + c * c0) * s, r1 = (-sn * a1 + c * c1) * s, r2 = (-sn * a2 + c * c2) * s;
      d[o] = m0; d[o + 1] = m1; d[o + 2] = m2; d[o + 3] = p.x + (c * tx + sn * tz) * s - (m0 * jx + m1 * jy + m2 * jz);
      d[o + 4] = n0; d[o + 5] = n1; d[o + 6] = n2; d[o + 7] = p.y + ty * s - (n0 * jx + n1 * jy + n2 * jz);
      d[o + 8] = r0; d[o + 9] = r1; d[o + 10] = r2; d[o + 11] = p.z + (-sn * tx + c * tz) * s - (r0 * jx + r1 * jy + r2 * jz);
      o += 12;
    }
    if (this.stump) { this.shrink(B.Head, B.Neck, 0.3, 0.12); this.shrink(B.Jaw, B.Neck, 0.3, 0.12); }
    const f = this.pool.paramsAt(this.row) + 24;
    d[f] = this.dissolve; d[f + 1] = this.highlight; d[f + 2] = this.armor; d[f + 3] = this.ghost;
    d[f + 4] = this.stump; d[f + 5] = this.pulse; d[f + 6] = this.flash; d[f + 7] = this.skin.pattern;
  }

  /** Squash a bone's flesh down onto the joint of the bone below it (a missing head or hand). */
  protected shrink(b: number, _onto: number, kx: number, ky: number): void {
    const d = this.pool.data, o = this.pool.at(this.row) + b * 12, J = this.rig.J, h = B.Head * 3;
    // pivot: just below the head joint, in bind space
    const px = J[h], py = J[h + 1] - 0.01, pz = J[h + 2];
    for (let r = 0; r < 3; r++) {
      const i = o + r * 4, x = d[i], y = d[i + 1], z = d[i + 2], wp = x * px + y * py + z * pz + d[i + 3];
      d[i] = x * kx; d[i + 1] = y * ky; d[i + 2] = z * kx;
      d[i + 3] = wp - (d[i] * px + d[i + 1] * py + d[i + 2] * pz);
    }
  }

  /** 0..1: how far a speaker's mouth is open right now (src/story/lips.ts) */
  mouth = 0;

  /** hips displacement of the clips is in male proportions */
  protected fk(): void {
    if (this.mouth > 0.01) { this.pose.turn(B.Jaw, this.mouth * 0.13); this.pose.turn(B.Head, -this.mouth * 0.035); }
    const k = this.rig.hip / 0.895, h = this.pose.hip;
    if (k !== 1) { h[0] *= k; h[1] *= k; h[2] *= k; }
    if (this.looseHands && this.pool.bones > NCORE) {
      const g = this.pose.grip;
      for (let i = 0; i < 2; i++) this.pose.fingers(this.rig, i === 1, 0.15 + g[i] * 0.55, g[i] * 0.95, 0.08 + g[i] * 1.05);
    }
    this.pose.fk(this.rig, this.pool.bones);
  }

  dispose(): void {
    this.getUp();
    this.root.removeFromParent();
    this.pool.release(this.row);
  }

  get distance(): number { return this.dist; }
}
void NALL;
const _vm = new Float32Array(NCORE * 3);

/** How see-through a body at `p` must be for the camera at `c` to keep the player's head at `f` in view. */
function inTheWay(p: THREE.Vector3, scale: number, c: THREE.Vector3, f: THREE.Vector3): number {
  const ax = f.x - c.x, ay = f.y - c.y, az = f.z - c.z, l2 = ax * ax + ay * ay + az * az || 1;
  // the body is a post from the feet to the crown; take its point nearest to the height of the line of sight
  const t = Math.max(0, Math.min(1, ((p.x - c.x) * ax + (p.z - c.z) * az) / (ax * ax + az * az || 1)));
  const y = Math.max(p.y + 0.2, Math.min(p.y + 1.75 * scale, c.y + ay * t));
  const own = Math.hypot(p.x - f.x, p.z - f.z) < 0.3; // the player: only when the camera is pressed against the back of the head
  const near = Math.hypot(p.x - c.x, y - c.y, p.z - c.z);
  if (own) return 0.75 * Math.max(0, Math.min(1, (0.75 - near) / 0.4));
  const side = Math.hypot(c.x + ax * t - p.x, c.z + az * t - p.z, c.y + ay * t - y);
  const block = Math.sqrt(l2) * (1 - t) > 0.7 ? Math.max(0, Math.min(1, (0.75 - side) / 0.3)) : 0;
  const close = Math.max(0, Math.min(1, (1.15 - near) / 0.45));
  return Math.max(block, close) * 0.82;
}
