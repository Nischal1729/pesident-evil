import * as THREE from 'three';
import type { Actor } from '../../sim/actors';
import type { Body } from './bodies';
import type { ClipSet } from './clips';
import { PARAMS, type Crowd, type PosePool } from './crowd';
import { Face } from './face';
import { FACE_TEXELS } from './faces';
import { B, NALL, NCORE, Pose, type RigDef } from './rig';
import { Ragdoll, type Ground } from './ragdoll';
import type { Physics } from '../phys/Physics';
import { hyp } from '../phys/hyp';
import { machinePose } from '../RideView';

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
  /** folds of the face that stay (0 young .. 1 sixty), a bindi, glasses (bodies that have some: glasses.ts) */
  age: number; bindi: boolean; glasses: boolean;
}

export const newSkin = (): Skin => ({
  shirt: new THREE.Color(1, 1, 1), pants: new THREE.Color(1, 1, 1), shoes: new THREE.Color(1, 1, 1), hair: new THREE.Color(1, 1, 1), skin: new THREE.Color(1, 1, 1), hat: new THREE.Color(1, 1, 1),
  seed: 0, grime: 0, blood: 0, wound: 0, infection: 0, eyes: 0, pack: null, lanyard: null, cut: 0, trim: 0, pattern: 0, age: 0, bindi: false, glasses: false,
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
  /** stand-in kept for callers that look for a mesh; the bodies are drawn in batches */
  readonly mesh = new THREE.Object3D();
  muzzle: THREE.Object3D | null = null;
  readonly pose = new Pose();
  readonly rig: RigDef;
  /** eyes, expression and speech; null: a body without (the infected) */
  readonly face: Face | null = null;
  private faceDt = 1 / 60;
  /** somebody in a scene: seen through long lenses */
  protected long = false;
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
  /** the drawn floor above the simulated one; whether it is anything but flat around the feet */
  private liftTo = 0; private lift = NaN; private liftX = 1e9; private liftZ = 0;
  protected rough = false;
  /** lean of the whole body (to the left, forward) and how much of it this one shows */
  private tx = 0; private tz = 0;
  protected leans = 1;
  private pyaw = NaN; private turn = 0; private ahead = 0;
  /** each foot above where the clip has it, and the hips below */
  private fo = new Float32Array(3);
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
    if (body.faces && body.face) this.face = new Face(body.faces, body.eye, this.rig, skin.seed);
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
    if (this.body.face) { const q = this.pool.paramsAt(this.row) + PARAMS * 4; d.fill(0, q, q + FACE_TEXELS * 4); d[q + 11] = s.age; d[q + 12] = s.bindi ? 1 : 0; d[q + 13] = s.glasses ? 1 : 0; }
    d[o + 3] = (s.cut < 0 ? 99 : Math.floor(s.cut) % this.body.cuts) + Math.min(0.99, s.trim);
  }

  /**
   * The face of this frame (CharacterManager.draw). `near`: metres at which the first level of detail ends; expressions fade before that.
   */
  liven(dt: number, near: number): void {
    const f = this.face;
    if (!f || this.row < 0) return;
    this.faceDt = dt;
    const o = this.pool.paramsAt(this.row) + PARAMS * 4, on = this.doll ? 0 : Math.min(1, Math.max(0, (near - this.dist) / (near * 0.25))), p = this.root.position;
    if (on <= 0) { this.pool.data[o + 4] = 0; return; }
    if (this.dist < near * 0.75) this.body.skinMap?.want(dt);
    f.tick(dt, on, this.pose, p.x, p.y, p.z, this.yaw, this.scale, hyp(this.mvx, this.mvz), this.pool.data, o);
    f.force(this.pool.data, o, this.body.faces!);
  }

  /** The point between the eyes, in the world (as last posed). */
  eyesAt(out: THREE.Vector3): THREE.Vector3 {
    const d = this.pool.data, o = this.pool.at(Math.max(0, this.row)) + B.Head * 12, { y, z } = this.body.eye;
    return out.set(d[o + 1] * y + d[o + 2] * z + d[o + 3], d[o + 5] * y + d[o + 6] * z + d[o + 7], d[o + 9] * y + d[o + 10] * z + d[o + 11]);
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

  /** backpack and ID card: speed of the chest there, how far they are out of place, how fast they swing (three each) */
  private hang: Float32Array | null = null;
  /** Backpack and ID card swing on the chest when it starts, stops, turns or bobs. Called for those close to the camera. */
  swingBags(dt: number): void {
    const s = this.skin;
    if (dt <= 0 || this.row < 0 || !(s.pack || s.lanyard)) return;
    const d = this.pool.data, o = this.pool.at(this.row) + B.Spine2 * 12, f = this.pool.paramsAt(this.row) + 44, far = this.dist > 14;
    const h = this.hang ??= new Float32Array(24), step = Math.min(0.034, Math.max(dt, 0.001));
    for (let k = s.pack ? 0 : 1; k < (s.lanyard ? 2 : 1); k++) {
      const q = k * 12, y = 1.22, z = k ? 0.14 : -0.2, g = f + k * 4;
      let ax = 0, ay = 0, az = 0, jump = far;
      for (let r = 0; r < 3; r++) { // how the chest's speed changed, seen from the unposed body
        const i = o + r * 4, x = d[i + 1] * y + d[i + 2] * z + d[i + 3], v = (x - h[q + r]) / step, a = v - h[q + 3 + r];
        if (Math.abs(x - h[q + r]) > 0.6) jump = true;
        h[q + r] = x; h[q + 3 + r] = v;
        ax += d[i] * a; ay += d[i + 1] * a; az += d[i + 2] * a;
      }
      if (jump || Math.abs(ax) + Math.abs(ay) + Math.abs(az) > 9) { for (let r = 0; r < 3; r++) { if (jump) h[q + 6 + r] = h[q + 9 + r] = 0; d[g + r] = h[q + 6 + r]; } continue; }
      const K = k ? 62 : 190, C = k ? 3.2 : 9;
      for (let r = 0; r < 3; r++) {
        const e = h[q + 6 + r], v = h[q + 9 + r] - (r === 0 ? ax : r === 1 ? ay : az) * (k ? 0.5 : 0.6) - (K * e + C * h[q + 9 + r]) * step;
        // the back and the belly are in the way; a strap does not stretch
        const lo = k ? (r === 2 ? 0 : r === 1 ? -0.004 : -0.05) : (r === 2 ? -0.035 : r === 1 ? -0.022 : -0.026), hi = k ? (r === 2 ? 0.075 : r === 1 ? 0.02 : 0.05) : (r === 2 ? 0.004 : r === 1 ? 0.03 : 0.026), n = e + v * step;
        h[q + 6 + r] = n < lo ? lo : n > hi ? hi : n;
        h[q + 9 + r] = n < lo || n > hi ? -0.25 * v : v;
        d[g + r] = h[q + 6 + r];
      }
    }
  }

  /** sits on a machine: its rotation as a 3x3 matrix */
  private mounted = false; private mr = new Float32Array(9);

  protected place(alpha: number, camPos: THREE.Vector3, dt = 0): void {
    const a = this.actor, p = this.root.position;
    p.lerpVectors(a.prev, a.pos, alpha);
    const mt = this.doll ? null : a.anim?.mount; // (a figure can be built before its actor is)
    this.mounted = !!mt;
    if (mt) { // on a two-wheeler it moves with the machine, lean and all
      if (dt > 0) { const k = Math.min(1, dt * 20), vx = mt.m.vx, vz = mt.m.vz; this.mvx += (vx - this.mvx) * k; this.mvz += (vz - this.mvz) * k; this.lx = NaN; this.tx = this.tz = 0; this.liftX = 1e9; }
      machinePose(mt.m, alpha, p, this.root.quaternion);
      this.yaw = mt.m.pyaw + wrap(mt.m.yaw - mt.m.pyaw) * alpha + Math.PI; this.pyaw = NaN;
      _rm.makeRotationFromQuaternion(this.root.quaternion); const e = _rm.elements, R = this.mr; R[0] = e[0]; R[1] = e[4]; R[2] = e[8]; R[3] = e[1]; R[4] = e[5]; R[5] = e[9]; R[6] = e[2]; R[7] = e[6]; R[8] = e[10];
      this.dist = p.distanceTo(camPos); this.ghost = 0;
      return;
    }
    if (dt > 0 && !this.doll && !a.anim.dead) {
      const k = Math.min(1, dt * 20), vx = (p.x - this.lx) / dt, vz = (p.z - this.lz) / dt;
      if (Math.abs(vx) + Math.abs(vz) < 16) { this.mvx += (vx - this.mvx) * k; this.mvz += (vz - this.mvz) * k; } else if (Number.isNaN(vx)) this.mvx = this.mvz = 0;
      this.lx = p.x; this.lz = p.z;
      this.sway(dt);
    }
    if (dt > 0) {
      if (Math.abs(p.x - this.liftX) + Math.abs(p.z - this.liftZ) > 0.25) this.sound(p);
      if (this.lift !== this.liftTo) this.lift += (this.liftTo - this.lift) * Math.min(1, dt * 14);
    }
    if (this.lift) p.y += this.lift; // (also while time stands still)
    this.yaw = a.prevYaw + wrap(a.yaw - a.prevYaw) * alpha + Math.PI;
    this.root.quaternion.setFromAxisAngle(_up, this.yaw);
    if (this.tx || this.tz) { const l = hyp(this.tx, this.tz); this.root.quaternion.multiply(_q.setFromAxisAngle(_ax.set(this.tz / l, 0, -this.tx / l), l)); }
    this.dist = p.distanceTo(camPos);
    const f = this.ctx.focus;
    let g = 0;
    if (f && this.dist < 7 && !this.doll) g = inTheWay(p, this.scale, camPos, f);
    this.ghost += (g - this.ghost) * 0.25;
    if (this.ghost < 0.01) this.ghost = 0;
  }

  /** sits or lies on furniture that was set up for the plain floor */
  protected get seated(): boolean { return false; }

  /** Every few steps: paving, roads and polished floors are drawn a few centimetres above what it walks on; is the ground even? */
  private sound(p: THREE.Vector3): void {
    const ph = this.ctx.physics;
    this.liftX = p.x; this.liftZ = p.z;
    if (!ph) { this.lift = this.liftTo = 0; return; }
    const g = ph.floor(p.x, p.z, p.y + 0.3), d = g - p.y;
    this.liftTo = this.seated ? 0 : d > 0 && d < 0.2 ? d : Number.isNaN(this.lift) ? 0 : this.liftTo;
    if (Number.isNaN(this.lift)) this.lift = this.liftTo;
    this.rough = false;
    if (this.dist < 30) for (let i = 0; i < 4 && !this.rough; i++) {
      const q = Math.abs(ph.floor(p.x + (i === 0 ? 0.4 : i === 1 ? -0.4 : 0), p.z + (i === 2 ? 0.4 : i === 3 ? -0.4 : 0), p.y + 0.42) - g);
      this.rough = q > 0.012 && q < 0.45;
    }
  }

  /** It leans into a turn, forward as it sets off and back as it stops. */
  private sway(dt: number): void {
    const k = Math.min(1, dt * 8), y = this.yaw, sp = hyp(this.mvx, this.mvz), rate = Number.isNaN(this.pyaw) ? 0 : wrap(y - this.pyaw) / dt;
    this.pyaw = y;
    this.turn += (Math.max(-6, Math.min(6, rate)) - this.turn) * k;
    const f = this.mvx * Math.sin(y) + this.mvz * Math.cos(y), a = (f - this.ahead) * Math.min(1, dt * 5);
    this.ahead += a;
    const q = this.leans, tx = q * Math.max(-0.2, Math.min(0.2, sp > 0.6 ? sp * this.turn * 0.045 : 0)), tz = q * Math.max(-0.14, Math.min(0.14, (f - this.ahead) * 0.055));
    this.tx += (tx - this.tx) * k; this.tz += (tz - this.tz) * k;
    if (Math.abs(this.tx) + Math.abs(this.tz) < 0.003) this.tx = this.tz = 0;
  }

  /**
   * Feet on the ground that is there: on steps, slopes and kerbs each foot finds its own height and the hips sink to the lower one.
   * (bx, by, bz): the body is pushed that far off its feet (a blow, a leg that gives way). Needs an up-to-date fk.
   */
  protected footing(dt: number, bx = 0, by = 0, bz = 0): void {
    const ph = this.ctx.physics, feel = this.rough && !!ph, o0 = this.fo;
    if (!feel && !bx && !by && !bz && Math.abs(o0[0]) + Math.abs(o0[1]) + Math.abs(o0[2]) < 0.008) return;
    const p = this.pose, P = p.P, D = p.D, o = this.fo, s = this.scale, at = this.root.position, c = Math.cos(this.yaw), sn = Math.sin(this.yaw), k = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < 2; i++) {
      let g = 0;
      if (feel) {
        const a = (i ? B.RFoot : B.LFoot) * 3, t = a + 3, x = (P[a] * 0.6 + P[t] * 0.4) * s, z = (P[a + 2] * 0.6 + P[t + 2] * 0.4) * s;
        g = (ph!.floor(at.x + x * c + z * sn, at.z - x * sn + z * c, at.y + 0.42) - at.y) / s;
        if (g < -0.45) g = 0; // over an edge
      }
      o[i] += (g - o[i]) * k;
    }
    o[2] += (Math.min(0, o[0], o[1]) - o[2]) * k;
    by += o[2];
    if (Math.abs(o[0]) + Math.abs(o[1]) + Math.abs(by) + Math.abs(bx) + Math.abs(bz) < 0.008) return;
    for (let i = 0; i < 2; i++) { const a = (i ? B.RFoot : B.LFoot) * 3; for (let e = 0; e < 3; e++) _f[i * 3 + e] = P[a + e]; for (let e = 0; e < 4; e++) _fd[i * 4 + e] = D[(a / 3) * 4 + e]; }
    for (let i = 0; i < this.pool.bones * 3; i += 3) { P[i] += bx; P[i + 1] += by; P[i + 2] += bz; }
    for (let i = 0; i < 2; i++) { // the knee keeps the side it points to
      const l = this.rig.limb[2 + i], a = l.a * 3, b = l.b * 3, q = l.c * 3;
      const kx = P[b] - (P[a] + P[q]) / 2, ky = P[b + 1] - (P[a + 1] + P[q + 1]) / 2, kz = P[b + 2] - (P[a + 2] + P[q + 2]) / 2;
      p.ik(this.rig, 2 + i, _f[i * 3], _f[i * 3 + 1] + o[i], _f[i * 3 + 2], kx * 4 + (i ? -0.1 : 0.1), ky * 4, kz * 4 + 0.6, 1, _fd, i * 4);
    }
  }

  /** How far ahead (model units) the arms can go before they meet a wall. */
  protected room(far: number): number {
    const ph = this.ctx.physics, at = this.root.position, s = this.scale;
    return ph ? ph.reach(at.x, at.y + 1.25 * s, at.z, Math.sin(this.yaw), Math.cos(this.yaw), far * s) / s : far;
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
    this.doll = ph ? ph.fall(this.actor, this.rig, this.pose, p.x, p.y, p.z, this.yaw, this.scale, this.mvx, this.mvz, vm, dx, dz, push)
      : new Ragdoll(this.rig, this.pose, p.x, p.y, p.z, this.yaw, this.scale, this.mvx, this.mvz, vm, [], 0.4, 1, 0.5, null);
  }
  /** One frame of the falling body; returns whether it moved. */
  protected tumble(dt: number): boolean {
    const d = this.doll!, slept = d.asleep, p = this.root.position;
    if (this.ctx.physics) this.ctx.physics.step(d, dt); else d.step(dt);
    if (slept && d.asleep && d.age > 0.5) return false;
    d.write(this.pose, p.x, p.y, p.z, this.yaw);
    return true;
  }
  protected getUp(): void { if (this.doll) { this.ctx.physics?.drop(this.doll); this.doll = null; this.lx = NaN; } }
  /** the body on the ground, when it is no longer standing where its actor is */
  get fallen(): Ragdoll | null { return this.doll; }

  /** World matrices of all bones into the pose texture. */
  protected write(): void {
    if (this.row < 0) return;
    const { D, P } = this.pose, J = this.rig.J, d = this.pool.data, n = this.pool.bones, s = this.scale, p = this.root.position;
    // yaw, then the lean: a plain 3x3 matrix
    const yaw = this.doll ? 0 : this.yaw, c = Math.cos(yaw), sn = Math.sin(yaw);
    let R0 = c, R1 = 0, R2 = sn, R3 = 0, R4 = 1, R5 = 0, R6 = -sn, R7 = 0, R8 = c;
    if (this.mounted && !this.doll) [R0, R1, R2, R3, R4, R5, R6, R7, R8] = this.mr;
    else if (!this.doll && (this.tx || this.tz)) {
      const l = hyp(this.tx, this.tz), ax = this.tz / l, az = -this.tx / l, co = Math.cos(l), si = Math.sin(l), k = 1 - co;
      const t0 = ax * ax * k + co, t1 = -az * si, t2 = ax * az * k, t3 = az * si, t5 = -ax * si, t7 = ax * si, t8 = az * az * k + co;
      R0 = c * t0 + sn * t2; R1 = c * t1 + sn * t7; R2 = c * t2 + sn * t8; R3 = t3; R4 = co; R5 = t5; R6 = -sn * t0 + c * t2; R7 = -sn * t1 + c * t7; R8 = -sn * t2 + c * t8;
    }
    let o = this.pool.at(this.row);
    for (let b = 0; b < n; b++) {
      const q = b * 4, x = D[q], y = D[q + 1], z = D[q + 2], w = D[q + 3];
      const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
      const a0 = 1 - 2 * (yy + zz), a1 = 2 * (xy - wz), a2 = 2 * (xz + wy);
      const b0 = 2 * (xy + wz), b1 = 1 - 2 * (xx + zz), b2 = 2 * (yz - wx);
      const c0 = 2 * (xz - wy), c1 = 2 * (yz + wx), c2 = 1 - 2 * (xx + yy);
      const j = b * 3, jx = J[j], jy = J[j + 1], jz = J[j + 2], tx = P[j], ty = P[j + 1], tz = P[j + 2];
      const m0 = (R0 * a0 + R1 * b0 + R2 * c0) * s, m1 = (R0 * a1 + R1 * b1 + R2 * c1) * s, m2 = (R0 * a2 + R1 * b2 + R2 * c2) * s;
      const n0 = (R3 * a0 + R4 * b0 + R5 * c0) * s, n1 = (R3 * a1 + R4 * b1 + R5 * c1) * s, n2 = (R3 * a2 + R4 * b2 + R5 * c2) * s;
      const r0 = (R6 * a0 + R7 * b0 + R8 * c0) * s, r1 = (R6 * a1 + R7 * b1 + R8 * c1) * s, r2 = (R6 * a2 + R7 * b2 + R8 * c2) * s;
      d[o] = m0; d[o + 1] = m1; d[o + 2] = m2; d[o + 3] = p.x + (R0 * tx + R1 * ty + R2 * tz) * s - (m0 * jx + m1 * jy + m2 * jz);
      d[o + 4] = n0; d[o + 5] = n1; d[o + 6] = n2; d[o + 7] = p.y + (R3 * tx + R4 * ty + R5 * tz) * s - (n0 * jx + n1 * jy + n2 * jz);
      d[o + 8] = r0; d[o + 9] = r1; d[o + 10] = r2; d[o + 11] = p.z + (R6 * tx + R7 * ty + R8 * tz) * s - (r0 * jx + r1 * jy + r2 * jz);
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
    if (this.mouth > 0.01 && !this.face) { this.pose.turn(B.Jaw, this.mouth * 0.13); this.pose.turn(B.Head, -this.mouth * 0.035); }
    const k = this.rig.hip / 0.895, h = this.pose.hip;
    if (k !== 1) { h[0] *= k; h[1] *= k; h[2] *= k; }
    if (this.looseHands && this.pool.bones > NCORE) {
      const g = this.pose.grip;
      for (let i = 0; i < 2; i++) this.pose.fingers(this.rig, i === 1, 0.15 + g[i] * 0.55, g[i] * 0.95, 0.08 + g[i] * 1.05);
    }
    this.pose.fk(this.rig, this.pool.bones);
    const f = this.face, p = this.root.position;
    if (f && this.dist < (this.long ? 40 : 14) && f.turn(this.pose, p.x, p.y, p.z, this.yaw, this.scale, this.faceDt)) for (let b = B.Neck; b <= B.Jaw; b++) this.pose.fk1(this.rig, b);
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
const _f = new Float32Array(6), _fd = new Float32Array(8);
const _up = new THREE.Vector3(0, 1, 0), _ax = new THREE.Vector3(), _q = new THREE.Quaternion(), _rm = new THREE.Matrix4();

/** How see-through a body at `p` must be for the camera at `c` to keep the player's head at `f` in view. */
function inTheWay(p: THREE.Vector3, scale: number, c: THREE.Vector3, f: THREE.Vector3): number {
  const ax = f.x - c.x, ay = f.y - c.y, az = f.z - c.z, l2 = ax * ax + ay * ay + az * az || 1;
  // the body is a post from the feet to the crown; take its point nearest to the height of the line of sight
  const t = Math.max(0, Math.min(1, ((p.x - c.x) * ax + (p.z - c.z) * az) / (ax * ax + az * az || 1)));
  const y = Math.max(p.y + 0.2, Math.min(p.y + 1.75 * scale, c.y + ay * t));
  const own = hyp(p.x - f.x, p.z - f.z) < 0.3; // the player: only when the camera is pressed against the back of the head
  const near = hyp(p.x - c.x, y - c.y, p.z - c.z);
  if (own) return 0.85 * Math.max(0, Math.min(1, (0.95 - near) / 0.42));
  const side = hyp(c.x + ax * t - p.x, c.z + az * t - p.z, c.y + ay * t - y);
  const block = Math.sqrt(l2) * (1 - t) > 0.7 ? Math.max(0, Math.min(1, (0.75 - side) / 0.3)) : 0;
  const close = Math.max(0, Math.min(1, (1.15 - near) / 0.45));
  return Math.max(block, close) * 0.82;
}
