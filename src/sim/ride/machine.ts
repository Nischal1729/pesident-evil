import { isStair, type StaticCollision } from '../Collision';
import { groundKind } from './ground';
import { RIDE, SPECS, type Body, type Ground, type RideKind, type RideSpec } from './tuning';

/** What hands and feet do this tick. */
export interface Controls {
  /** 0..1 */ throttle: number;
  /** both brakes, 0..1; held at a standstill it is walked backwards */ brake: number;
  /** rear brake alone: locks the wheel */ rear: boolean;
  /** −1 left … 1 right */ steer: number;
}
export const NO_HANDS: Controls = { throttle: 0, brake: 0, rear: false, steer: 0 };

/** What another computer needs to draw and hear it. */
export interface Pose { x: number; y: number; z: number; yaw: number; vx: number; vz: number; lean: number; pitch: number; steer: number; throttle: number; brake: number; rpm: number; slip: number; gear: number; locked: boolean; air: boolean }

/** What happened in a tick that somebody has to answer for. */
export interface Knock { kind: 'wall' | 'land' | 'slip'; v: number; nx: number; nz: number }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const toward = (v: number, t: number, d: number) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * One vehicle: where it is, how it stands and how it moves. Plain numbers, no references to the world, so the same code
 * runs for the host, for the rider's own machine in co-op, and in tests. Yaw as everywhere (0 looks to −Z, grows to the left);
 * lean and steer are positive to the RIGHT, pitch is positive with the nose up. With a `body` (three and four wheels) it steers
 * with its front wheels, rolls out of a bend instead of into it, and no knock throws anybody off.
 */
export class Machine {
  x = 0; y = 0; z = 0; yaw = 0; lean = 0; pitch = 0; steer = 0;
  /** velocity on the ground plan */
  vx = 0; vz = 0;
  /** turned way of the wheels (rad) */
  spinF = 0; spinR = 0;
  /** springs, in metres pressed in */
  susF = 0; susR = 0;
  /** what the hands do, smoothed */
  throttle = 0; brake = 0; hand = 0;
  /** forwards speed and sideways slip of this tick */
  v = 0; slip = 0;
  /** rear wheel locked */
  locked = false;
  gear = 0;
  /** engine speed 0 (idle) … 1, for the ear */
  rpm = 0;
  /** wheels off the ground (seconds) */
  air = 0;
  ground: Ground = 'asphalt';
  /** lying on its side: −1 left, 1 right, 0 it stands or rides */
  lie = 0;
  /** how much higher the floor is drawn here (drawnFloor.ts): set and used by the views */
  lift = 0;
  /** last tick's pose, for drawing between ticks */
  px = 0; py = 0; pz = 0; pyaw = 0; plean = 0; ppitch = 0;
  readonly spec: RideSpec;
  /** no faster than this, whatever it could do (the campaign) */
  cap = Infinity;

  private yF = 0; private yR = 0;
  /** front and rear wheel: speed upwards while it flies, how fast the ground has been rising under it over the last metre, its height a moment ago */
  private vy = [0, 0]; private up = [0, 0]; private gp = [0, 0]; private fly = [false, false];
  private leanV = 0; private yawV = 0; private susFv = 0; private susRv = 0;
  private shift = 0; private backT = 0; private slipT = 0; private groundT = 0; private lieV = 0;
  /** velocity as the tick began: what a rider who is thrown off keeps */
  ivx = 0; ivz = 0;
  /** keeps one of the three circles out of things the collision does not know: the bus, other machines, a fallen gate */
  fence: ((q: { x: number; z: number }, r: number, y: number) => void) | null = null;
  /** places where it stood free, newest last */
  private safe: [number, number, number, number][] = [];
  private stuck = 0;
  /** body: the tilt of the ground from side to side, the roll on top of it; where it was when it last got on, seconds since it touched something */
  private bank = 0; private tilt = 0; private sx = 0; private sz = 0; private touch = 9; /** the same within four metres: back and forth in a corner */ private pen = 0; private gx = 0; private gz = 0;

  constructor(readonly kind: RideKind) { this.spec = SPECS[kind]; }
  /** it as a capsule along its length, for whoever must keep out of it: [half the length of its axis, radius] */
  get size(): [number, number] { const b = this.spec.body; return b ? [b.long - b.wide, b.wide] : [0.6, 0.24]; }
  /** how hard it goes round a bend, right positive: the lean of two wheels, the front wheels of more */
  get bend(): number { return this.spec.body ? this.hand * Math.min(1, this.speed / 9) * RIDE.cam.bend / RIDE.cam.into : this.lean; }

  place(x: number, y: number, z: number, yaw: number): void {
    this.x = this.px = x; this.y = this.py = this.yF = this.yR = y; this.z = this.pz = z; this.yaw = this.pyaw = yaw;
    this.vx = this.vz = this.v = this.slip = this.leanV = this.yawV = 0; this.vy = [0, 0]; this.up = [0, 0]; this.gp = [y, y]; this.fly = [false, false];
    this.pitch = this.ppitch = 0; this.safe.length = 0;
  }

  now(): Pose { return { x: this.x, y: this.y, z: this.z, yaw: this.yaw, vx: this.vx, vz: this.vz, lean: this.lean, pitch: this.pitch, steer: this.steer, throttle: this.throttle, brake: this.brake, rpm: this.rpm, slip: this.slip, gear: this.gear, locked: this.locked, air: this.air > 0.05 }; }
  /** It moves somewhere else (co-op, ride/net.ts): take its state over. Whoever drives it on goes on from there. */
  take(q: Pose): void {
    this.x = q.x; this.y = q.y; this.z = q.z; this.yaw = wrap(q.yaw); this.vx = q.vx; this.vz = q.vz; this.lean = q.lean; this.pitch = q.pitch; this.steer = q.steer;
    this.throttle = q.throttle; this.brake = q.brake; this.rpm = q.rpm; this.slip = q.slip; this.gear = q.gear; this.locked = q.locked; this.air = q.air ? Math.max(this.air, 0.1) : 0;
    this.v = this.vx * -Math.sin(this.yaw) + this.vz * -Math.cos(this.yaw); this.bump = this.thump = 0;
    const h = Math.sin(this.pitch) * this.spec.half; this.yF = this.gp[0] = this.y + h; this.yR = this.gp[1] = this.y - h; this.fly[0] = this.fly[1] = false; this.vy[0] = this.vy[1] = this.up[0] = this.up[1] = 0; this.leanV = this.yawV = 0;
  }
  /** What the views need of one that is taken over: wheels that turn, the ground under it. */
  turn(dt: number): void {
    this.spinF += (this.v / this.spec.rf) * dt; if (!this.locked) this.spinR += (this.v / this.spec.rr) * dt;
    if ((this.groundT -= dt) <= 0) { this.groundT = 0.12; this.ground = groundKind(this.x, this.y, this.z); }
  }

  snapshotPrev(): void { this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; this.plean = this.lean; this.ppitch = this.pitch; }

  get speed(): number { return Math.hypot(this.vx, this.vz); }

  /**
   * One tick under a rider. `load` 0…1 says what the engine gives (1 in order, 0 off), `people` how many sit on it, `wet`
   * 0…1. Returns the knock that throws the rider off, or null. Lesser knocks are left in `bump` (speed into the obstacle).
   */
  bump = 0; thump = 0;
  /** the way out of what it touched */
  bumpX = 0; bumpZ = 0;
  step(c: Controls, dt: number, col: StaticCollision, load: number, people: number, wet: number): Knock | null {
    this.bump = this.thump = 0; this.ivx = this.vx; this.ivz = this.vz;
    const n = Math.max(1, Math.ceil((this.speed * dt) / (this.spec.body ? 0.2 : 0.11)));
    let k: Knock | null = null;
    for (let i = 0; i < n && !k; i++) k = this.sub(c, dt / n, col, load, people, wet);
    return k;
  }

  private sub(c: Controls, dt: number, col: StaticCollision, load: number, people: number, wet: number): Knock | null {
    const S = this.spec, T = RIDE, B = S.body;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), fx = -sin, fz = -cos, rx = cos, rz = -sin;
    let v = this.vx * fx + this.vz * fz, u = this.vx * rx + this.vz * rz;
    const rolling = this.air < 0.05;

    // ---- hands
    this.throttle = toward(this.throttle, c.throttle, dt * (c.throttle > this.throttle ? T.throttleIn : T.throttleOut));
    this.brake = toward(this.brake, c.brake, dt * (c.brake > this.brake ? T.brakeIn : 12));
    const calm = 1 - (1 - T.steerCalm) * clamp(v / 25, 0, 1), hug = 1 + T.hold * smooth(T.holdFrom, T.holdFull, Math.abs(v));
    this.hand = toward(this.hand, c.steer, dt * calm * (Math.abs(c.steer) < Math.abs(this.hand) || c.steer * this.hand < 0 ? T.steerOut : T.steerIn));

    // ---- what the tyres stand on
    if ((this.groundT -= dt) <= 0) { this.groundT = 0.12; this.ground = groundKind(this.x, this.y, this.z); }
    const soft = this.ground === 'grass' || this.ground === 'soil', grip = T.grips[this.ground] * (1 - T.wet * wet * (soft ? 1 : 0.8));
    const top = Math.min(S.top, this.cap) * (soft ? T.softTop : 1) * (people > 1 ? 0.95 : 1);

    // ---- along
    this.locked = c.rear && v > 0.6 && rolling;
    let a = 0;
    if (rolling) {
      const pull = S.pull * load * (people > 1 ? T.two : 1);
      if (this.shift > 0) this.shift -= dt;
      let g = 0; for (const s of S.gears) if (v > s) g++;
      if (g > this.gear && this.throttle > 0.1) { this.shift = S.shift; this.gear = g; } else if (g < this.gear && v < S.gears[this.gear - 1] - 0.7) this.gear = g;
      if (this.throttle > 0.02 && v > -0.3) a += this.shift > 0 ? 0 : pull * this.throttle * (v < 0 ? 1 : v < top ? 1 - Math.pow(v / top, S.fade) : -(v / top - 1) * 4);
      if (this.throttle < 0.98) a -= Math.sign(v) * Math.min(Math.abs(v) / dt, (T.coast + T.coastV * Math.abs(v)) * (1 - this.throttle));
      if (soft) a -= Math.sign(v) * Math.min(Math.abs(v) / dt, T.soft * (1 - this.throttle * 0.8));
      const hill = -9.81 * Math.sin(this.pitch) * T.slope;
      if (this.throttle > 0.02 || Math.abs(v) > 0.5) a += hill;
      // brakes; at a standstill the feet walk it back
      const want = Math.max(this.brake * T.brake, this.locked ? T.rear : 0) * Math.min(1, grip * 1.1);
      if (this.brake > 0.5 && v < 0.25) { this.backT += dt; if (this.backT > T.backAfter) a += B ? clamp((-B.back - v) * 4, -4.2, 3) : (-T.back - v) * 6; else v *= 1 - Math.min(1, dt * 12); } else if (this.brake <= 0.5) this.backT = 0;
      if (v > 0.05 && want > 0) a -= Math.min(v / dt, want);
      else if (v < 0 && this.brake <= 0.5) v += Math.min(-v, 5 * dt);
    }
    const v0 = v;
    v += a * dt;
    if (Math.abs(v) < 0.02 && this.throttle < 0.02 && this.brake <= 0.5) v = 0;

    // ---- leaning and turning
    const av = Math.abs(v), side = S.grip * hug * Math.pow(grip, 0.55) * (people > 1 ? 0.94 : 1);
    const k = this.hand * Math.min(1 / S.turn, side / Math.max(av * av, 0.01)) * (v < 0 ? 1 : 1);
    const byLean = smooth(T.leanFrom, T.leanFull, av);
    if (B) { // on its springs, out of the bend; on top of it the slope of the ground
      const want = rolling ? -B.roll * clamp((v * v * k) / (S.grip * hug), -1.2, 1.2) : this.tilt;
      this.leanV += ((want - this.tilt) * 64 - 2 * 0.5 * 8 * this.leanV) * dt; this.tilt += this.leanV * dt; this.lean = this.bank + this.tilt;
    } else if (rolling) {
      const want = clamp(Math.atan((v * v * k) / (9.81 * hug)) + (1 - byLean) * this.hand * 0.07 * Math.min(1, av), -T.leanMax, T.leanMax);
      this.leanV += ((want - this.lean) * S.quick * S.quick - 2 * T.leanDamp * S.quick * this.leanV) * dt;
    } else this.leanV *= 1 - Math.min(1, dt * 2);
    if (!B) this.lean = clamp(this.lean + this.leanV * dt, -T.leanMax - 0.1, T.leanMax + 0.1);
    let rate = 0;
    if (rolling) rate = B ? v * k : (1 - byLean) * v * k + byLean * ((9.81 * hug * Math.tan(this.lean)) / Math.max(av, 1.5)) * Math.sign(v || 1);
    else rate = this.yawV * (1 - dt);
    if (this.locked && v > 2) rate = rate * T.slideTurn + this.hand * Math.min(1.5, v * 0.2);
    this.yawV += (rate - this.yawV) * Math.min(1, dt * (rolling ? (B ? S.quick : 16) : 2));
    this.yaw = wrap(this.yaw - this.yawV * dt);
    if (B) this.steer = toward(this.steer, clamp(Math.max(Math.abs(Math.atan(2 * S.half * k)), (1 - byLean) * Math.abs(this.hand) * 0.5) * Math.sign(this.hand) - clamp(this.slip, -0.35, 0.35), -0.6, 0.6), dt * 5); // (it looks into a slide)
    else this.steer = toward(this.steer, clamp((1 - byLean) * this.hand * 0.55 + byLean * (k * 1.25 - this.leanV * 0.05), -0.6, 0.6), dt * 6);

    // ---- sideways: the tyres pull the way of travel round to where the machine points
    const hold = 9.81 * grip * hug, used = rolling ? Math.min(0.94, Math.abs(v - v0) / dt / (hold * 1.05)) : 1;
    const lat = rolling ? hold * Math.sqrt(1 - used * used) * (this.locked ? T.slideGrip : 1) : 0;
    // (the heading has turned: take the velocity apart again in the new axes)
    const wx = fx * v + rx * u, wz = fz * v + rz * u, s2 = Math.sin(this.yaw), c2 = Math.cos(this.yaw), f2x = -s2, f2z = -c2, r2x = c2, r2z = -s2;
    v = wx * f2x + wz * f2z; u = wx * r2x + wz * r2z;
    const du = clamp(-u, -lat * dt, lat * dt); u += du;
    const angle = av > 1.5 ? Math.atan2(Math.abs(u), Math.abs(v)) : 0;
    this.slip = angle > 0.06 ? Math.sign(u) * angle : 0;
    // caught before it goes round for good: a slide on two wheels is a toy here, not a trap
    const most = B ? (this.locked ? 1.25 : 0.7) : T.slipCatch;
    if (angle > most && rolling) { const q = Math.min(1, dt * 5); const d = (angle - most) * Math.sign(u) * q; this.yaw = wrap(this.yaw - d); }
    this.slipT = angle > T.slipFall && this.speed > T.slipV ? this.slipT + dt : 0;
    this.vx = f2x * v + r2x * u; this.vz = f2z * v + r2z * u;

    // ---- move, and out of whatever is solid
    const ox = this.x, oz = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    let hit = this.solid(col);
    const fall = this.wheels(dt, col, v);
    if (fall === 'stairs') { // a flight of steps goes up in front of a wheel: that is a wall
      const sp = Math.sign(v) || 1, into = Math.abs(v);
      this.x = ox; this.z = oz; this.vx -= f2x * v * 1.1; this.vz -= f2z * v * 1.1;
      if (!hit || hit.v < into) hit = { kind: 'wall', v: into, nx: -f2x * sp, nz: -f2z * sp };
    }
    else if (hit && this.speed > 2) { // along a wall it swings round to where the wall goes, instead of rubbing on into it
      const sp = Math.sign(v) || 1, hn = -(f2x * hit.nx + f2z * hit.nz) * sp;
      if (hn > 0 && hn < 0.8) { const tx = f2x * sp + hit.nx * (hn + 0.04), tz = f2z * sp + hit.nz * (hn + 0.04); this.yaw = wrap(this.yaw + wrap(Math.atan2(-tx * sp, -tz * sp) - this.yaw) * Math.min(1, dt * T.scrape)); }
    }
    this.v = this.vx * f2x + this.vz * f2z;
    this.spinF += (this.v / S.rf) * dt; if (!this.locked) this.spinR += ((this.v + (this.throttle > 0.9 && soft && this.v < 3 ? 2 : 0)) / S.rr) * dt;
    const lo = this.gear ? S.gears[this.gear - 1] * 0.55 : 0, hi = S.gears.length ? S.gears[this.gear] ?? S.top : S.top;
    const wantR = S.gears.length ? clamp((av - lo) / (hi - lo), 0, 1) * 0.85 + this.throttle * 0.15 : clamp(av / S.top, 0, 1) * 0.55 + this.throttle * 0.45;
    this.rpm += (wantR * (load > 0 ? 1 : 0) - this.rpm) * Math.min(1, dt * (this.shift > 0 ? 14 : 7));
    this.springs(dt, (this.v - v0) / dt);

    this.touch = hit ? 0 : this.touch + dt;
    if (hit) { this.bump = Math.max(this.bump, hit.v); this.bumpX = hit.nx; this.bumpZ = hit.nz; if (!B && hit.v > T.crash + T.crashV * Math.hypot(this.ivx, this.ivz)) return hit; } // (a fast one may scrape along a wall at a wider angle)
    if (typeof fall === 'number') { this.thump = Math.max(this.thump, fall); if (!B && fall > T.land) return { kind: 'land', v: fall, nx: 0, nz: 0 }; }
    if (!B && this.slipT > T.slipT) return { kind: 'slip', v: this.speed * 0.6, nx: 0, nz: 0 };
    this.remember(dt, col);
    return null;
  }

  /** Three circles along it are kept out of everything; a push at one end turns it. Returns how fast it ran into what it touched. */
  private solid(col: StaticCollision): Knock | null {
    if (this.spec.body) return this.hull(col, this.spec.body.hull);
    const T = RIDE, r = 0.29, arm = this.spec.half * 0.86, q = { x: 0, z: 0 };
    let worst: Knock | null = null;
    for (let pass = 0; pass < 2; pass++) {
      let any = false;
      for (const e of [1, 0, -1]) {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw), ax = -s * arm * e, az = -c * arm * e;
        q.x = this.x + ax; q.z = this.z + az;
        const x0 = q.x, z0 = q.z, y = e > 0 ? this.yF : e < 0 ? this.yR : this.y;
        // (resolveBody lets a body step up 0.45 m: a wheel takes a kerb)
        col.resolveBody(q, r, y - (0.45 - T.kerb), 1.6 + (0.45 - T.kerb)); col.clampLip(q, y); this.fence?.(q, r, y);
        const dx = q.x - x0, dz = q.z - z0, d = Math.hypot(dx, dz);
        if (d < 1e-5) continue;
        any = true;
        const nx = dx / d, nz = dz / d, into = -(this.vx * nx + this.vz * nz);
        this.x += dx; this.z += dz;
        if (e) { const across = (dx * c - dz * s) * e; this.yaw = wrap(this.yaw - clamp(across / arm, -0.3, 0.3) * 0.7); this.x -= dx * 0.25; this.z -= dz * 0.25; }
        if (into > 0) {
          if (!worst || into > worst.v) worst = { kind: 'wall', v: into, nx, nz };
          this.vx += nx * into * 1.08; this.vz += nz * into * 1.08;
          const rub = 1 - Math.min(0.08, into * 0.03); this.vx *= rub; this.vz *= rub;
        }
      }
      if (!any) break;
    }
    return worst;
  }

  /** The same for a body: its circles, each pushed out where it stands, turn it about its middle. */
  private hull(col: StaticCollision, list: [number, number, number][]): Knock | null {
    const T = RIDE, q = { x: 0, z: 0 }; let worst: Knock | null = null;
    for (let pass = 0; pass < 3; pass++) {
      let any = false;
      for (const [a, f, r] of list) {
        const s = Math.sin(this.yaw), c = Math.cos(this.yaw); q.x = this.x + c * a - s * f; q.z = this.z - s * a - c * f;
        const x0 = q.x, z0 = q.z, y = this.yR + (this.yF - this.yR) * clamp(0.5 + f / (2 * this.spec.half), 0, 1);
        col.resolveBody(q, r, y - (0.45 - T.kerb), 1.5 + (0.45 - T.kerb)); col.clampLip(q, y); this.fence?.(q, r, y);
        const dx = q.x - x0, dz = q.z - z0, d = Math.hypot(dx, dz); if (d < 1e-5) continue;
        any = true;
        const nx = dx / d, nz = dz / d, into = -(this.vx * nx + this.vz * nz), across = dx * c - dz * s, along = -dx * s - dz * c, turn = clamp((along * a - across * f) / (a * a + f * f + 0.6), -0.2, 0.2);
        // (turning it moves that circle out by itself: the rest is pushed)
        this.yaw = wrap(this.yaw + turn * 0.8); const left = 1 - Math.min(0.6, Math.abs(turn) * Math.hypot(a, f) * 0.5 / d); this.x += dx * left; this.z += dz * left;
        if (into > 0) {
          if (!worst || into > worst.v) worst = { kind: 'wall', v: into, nx, nz };
          this.vx += nx * into * 1.06; this.vz += nz * into * 1.06; const rub = 1 - Math.min(0.06, into * 0.02); this.vx *= rub; this.vz *= rub;
        }
      }
      if (!any) break;
    }
    return worst;
  }

  /** The ground under an axle: that under the middle of a two-wheeler's tyre, between both wheels of a wider one. What one wheel has lost is not followed all the way. */
  private under(col: StaticCollision, x: number, z: number, y: number, i: number): number {
    const B = this.spec.body; if (!B || (this.kind === 'auto' && !i)) return col.groundAt(x, z, y);
    const t = B.track, s = Math.sin(this.yaw), c = Math.cos(this.yaw), l = col.groundAt(x - c * t, z + s * t, y), tag = col.groundTag, r = col.groundAt(x + c * t, z - s * t, y), top = Math.max(l, r);
    if (l > r) col.groundTag = tag;
    if (i) this.sideways = clamp(Math.atan2(Math.max(r, top - 0.3) - Math.max(l, top - 0.3), 2 * t), -0.3, 0.3);
    return (Math.max(l, top - 0.3) + Math.max(r, top - 0.3)) / 2;
  }
  private sideways = 0;

  /** Both wheels follow the ground, climb kerbs, leave edges and come down again. */
  private wheels(dt: number, col: StaticCollision, v: number): number | 'stairs' | null {
    const T = RIDE, h = this.spec.half, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    let land = 0, off = 0, cost = 0;
    const g = [0, 0], at = [this.yF, this.yR], { vy, up, gp, fly } = this, av = Math.abs(v), steepest = av * 0.5 + 0.2, over = Math.min(1, (av * dt) / T.flyOver);
    for (let i = 0; i < 2; i++) {
      const e = i ? -h : h, x = this.x - s * e, z = this.z - c * e;
      g[i] = this.under(col, x, z, at[i] + T.kerb + 0.02, i);
      const lead = v >= 0 ? i === 0 : i === 1;
      if (lead && v) { // the tyre's front edge: steps and too steep a bank are a wall on the way up
        const rise = (col.groundAt(x - s * 0.25 * Math.sign(v), z - c * 0.25 * Math.sign(v), at[i] + 0.5) - g[i]) / 0.25;
        if (isStair(col.groundTag) ? rise > 0.15 : rise > T.steep * 1.6 && g[i] > at[i] + 0.004) return 'stairs'; // (a kerb is not a slope)
      }
    }
    if (fly[0] && fly[1]) { // in the air the nose follows the way it goes, and no more
      const mean = (vy[0] + vy[1]) / 2, want = clamp(Math.atan2(mean, Math.max(av, 4)) * 0.6, -0.3, 0.3), q = Math.min(1, dt * 10), e = (vy[0] - vy[1]) * (1 - q) + (want - this.pitch) * h * 2 * 5 * q;
      vy[0] = mean + e / 2; vy[1] = mean - e / 2;
    }
    for (let i = 0; i < 2; i++) {
      const rise = clamp((g[i] - gp[i]) / dt, -steepest, steepest); gp[i] = g[i];
      // the top of a slope at speed: the wheel goes on as it went, and the ground falls away under it
      const d0 = g[i] - at[i];
      if (!fly[i] && d0 < 0) {
        const go = vy[i] > 0.55 ? vy[i] : av > T.flyFrom ? Math.min(T.fly, up[i]) : -9;
        if (go * dt - 0.5 * T.gravity * dt * dt > d0 + 0.0015 && go > -9) { fly[i] = true; vy[i] = go; } else if (d0 < -0.035) { fly[i] = true; vy[i] = Math.min(0, up[i]); }
      }
      if (fly[i]) {
        vy[i] -= T.gravity * dt; at[i] += vy[i] * dt;
        if (at[i] > g[i]) { off++; up[i] = 0; continue; }
        land = Math.max(land, rise - vy[i]); fly[i] = false; vy[i] = 0; up[i] = rise;
      }
      const d = g[i] - at[i], most = (av * 0.9 + 1) * dt;
      up[i] += (rise - up[i]) * over; vy[i] = 0;
      if (d > most) { cost = Math.max(cost, d); this.press(i, Math.min(0.03, d * 0.25)); at[i] += most; vy[i] = Math.min(T.pop, T.popV * av * Math.min(1, d / 0.1)); } // a kerb
      else at[i] = g[i];
    }
    if (cost) { const q = 1 - Math.min(0.5, T.kerbCost * cost * (5 / Math.max(3, Math.abs(v)))); this.vx *= q; this.vz *= q; }
    if (land > 1.2) { this.press(0, land * 0.011); this.press(1, land * 0.011); }
    // the frame cannot bend: a wheel never hangs further below or above the other than the wheelbase allows
    const m = h * 2 * 0.75; if (at[0] - at[1] > m) at[0] = at[1] + m; if (at[1] - at[0] > m) at[1] = at[0] + m;
    this.yF = at[0]; this.yR = at[1];
    if (this.spec.body) this.bank += (-this.sideways - this.bank) * Math.min(1, dt * 9);
    this.air = off === 2 ? this.air + dt : 0;
    this.y = (at[0] + at[1]) / 2; this.pitch = Math.atan2(at[0] - at[1], h * 2);
    return land > 1.2 ? land : null;
  }

  private press(i: number, d: number): void { if (i) this.susRv += d * 22; else this.susFv += d * 22; }
  private springs(dt: number, a: number): void {
    const T = RIDE, w = T.spring * Math.PI * 2, dive = clamp(-a / 7.4, -0.6, 1) * T.dive;
    this.susFv += ((dive - this.susF) * w * w - 2 * T.springDamp * w * this.susFv) * dt;
    this.susRv += ((-dive * 0.5 - this.susR) * w * w - 2 * T.springDamp * w * this.susRv) * dt;
    this.susF = clamp(this.susF + this.susFv * dt, -0.03, T.stroke); this.susR = clamp(this.susR + this.susRv * dt, -0.03, T.stroke);
  }

  /** Keep the last places where it stood free; go back to one when it is wedged for good. */
  private remember(dt: number, col: StaticCollision): void {
    const B = this.spec.body;
    const l = this.safe[this.safe.length - 1];
    if (this.speed > 1.5 && this.air === 0 && (!l || Math.hypot(l[0] - this.x, l[2] - this.z) > 2.5) && !col.blockedBand(this.x, this.z, B ? B.wide + 0.25 : 0.55, this.y + 0.4, this.y + 1.5) && (!B || this.clear(col, B))) {
      this.safe.push([this.x, this.y, this.z, this.yaw]); if (this.safe.length > 12) this.safe.shift();
    }
    if (B) { // pushed against something and not getting anywhere, whichever way
      if (Math.hypot(this.x - this.sx, this.z - this.sz) > 0.7) { this.sx = this.x; this.sz = this.z; this.stuck = 0; }
      else if ((this.throttle > 0.9 || this.brake > 0.9) && this.touch < 0.5) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 0.5);
      if (Math.hypot(this.x - this.gx, this.z - this.gz) > 4) { this.gx = this.x; this.gz = this.z; this.pen = 0; } else if ((this.throttle > 0.9 || this.brake > 0.9) && this.touch < 0.5) this.pen += dt;
      return;
    }
    this.stuck = (this.throttle > 0.9 || this.brake > 0.9) && this.speed < 0.12 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
  }
  private clear(col: StaticCollision, B: Body): boolean { const s = Math.sin(this.yaw) * (B.long - B.wide), c = Math.cos(this.yaw) * (B.long - B.wide); return [1, -1].every((e) => !col.blockedBand(this.x - s * e, this.z - c * e, B.wide + 0.1, this.y + 0.45, this.y + 1.4)); }
  /** wedged: neither forwards nor back for this long */
  get wedged(): number { return Math.max(this.stuck, this.pen - RIDE.car.pen + RIDE.car.stuck); }
  /** Back to where it last stood free; out of a corner further back than that. */
  free(): boolean {
    let p = this.safe.pop(); while (p && this.spec.body && this.safe.length && Math.hypot(p[0] - this.x, p[2] - this.z) < 3) p = this.safe.pop();
    if (!p) return false; if (!this.safe.length) this.safe.push(p); this.pen = 0;
    const keep = [...this.safe]; this.place(p[0], p[1], p[2], p[3]); this.safe = keep; this.stuck = 0; return true;
  }

  /** Without a rider: it stands on its stand, or falls over, slides and lies. */
  idle(dt: number, col: StaticCollision): void {
    const T = RIDE, sp = this.speed;
    this.throttle = this.brake = this.hand = 0; this.rpm = Math.max(0, this.rpm - dt); this.locked = false; this.slip = 0;
    const B = this.spec.body, want = this.lie ? this.lie * 1.33 : B ? this.bank : -this.spec.stand; if (B) this.tilt = this.leanV = 0;
    if (this.lie) { this.lieV += (Math.sign(want) * 9 * Math.max(0.25, Math.sin(Math.abs(this.lean))) - this.lieV * 1.5) * dt; this.lean += this.lieV * dt; if (Math.abs(this.lean) >= Math.abs(want)) { this.lean = want; this.lieV *= -0.25; } }
    else this.lean += (want - this.lean) * Math.min(1, dt * 7);
    this.steer += ((this.lie ? this.lie * 0.4 : -this.spec.lock) - this.steer) * Math.min(1, dt * 5);
    if (sp > 0.02) {
      const q = Math.max(0, 1 - ((B ? T.car.roll : 6.5) * dt) / sp); this.vx *= q; this.vz *= q;
      this.yaw = wrap(this.yaw - this.lie * Math.min(2.2, sp * 0.35) * dt);
      this.x += this.vx * dt; this.z += this.vz * dt;
      this.solid(col);
    }
    this.wheels(dt, col, 0);
    this.v = this.vx * -Math.sin(this.yaw) + this.vz * -Math.cos(this.yaw);
    this.springs(dt, 0);
  }
  /** Over it goes. */
  tip(side: number): void { if (this.spec.body) return; this.lie = side < 0 ? -1 : 1; this.lieV = side * 2.5; this.safe.length = Math.min(this.safe.length, 12); }
}
