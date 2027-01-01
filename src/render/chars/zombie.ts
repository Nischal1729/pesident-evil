import { audiencePose, deskPose } from './seated';
import * as THREE from 'three';
import { type Zombie, type ZombieType, CORPSE_FADE_DUR, CORPSE_FADE_START } from '../../sim/actors';
import type { Body } from './bodies';
import { sample, type Clip } from './clips';
import { B, Pose } from './rig';
import { CharView, clamp01, damp, lerp, smooth, track, type CharContext, type Skin, type Track, wrap } from './view';
import { hyp } from '../phys/hyp';

/** How one infected moves: its gait clips and its bad habits. */
export interface Style {
  idle: string;
  walk: string;
  run: string;
  /** body speed (m/s) between which walk turns into run */
  from: number;
  to: number;
  /** constant posture on top of the clips (radians) */
  lean: number; twist: number; tilt: number; headTilt: number; headYaw: number;
  /** 0..1: how far each arm is held out towards the prey */
  reachL: number; reachR: number;
  jaw: number;
  /** size of the slow sway */
  sway: number;
  tempo: number;
}

const WALKS = ['zWalkA', 'zWalkB', 'zWalkC', 'zWalkD', 'zWalkE', 'zWalkF'];
const IDLES = ['zIdleA', 'zIdleB', 'zIdleC'];

export function styleFor(type: ZombieType, v: number): Style {
  const r = (k: number): number => { const x = Math.sin(v * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const pick = <T>(a: T[], k: number): T => a[Math.floor(r(k) * a.length) % a.length];
  const st: Style = {
    idle: pick(IDLES, 1), walk: pick(WALKS, 2), run: pick(['zRunA', 'zRunB', 'zRunD'], 3), from: 1.9, to: 2.7,
    lean: 0.04 + r(4) * 0.14, twist: (r(5) - 0.5) * 0.35, tilt: (r(6) - 0.5) * 0.16, headTilt: (r(7) - 0.5) * 0.7, headYaw: (r(8) - 0.5) * 0.4,
    reachL: r(9) < 0.45 ? 0.35 + r(10) * 0.65 : 0, reachR: r(11) < 0.45 ? 0.35 + r(12) * 0.65 : 0, jaw: 0.08 + r(13) * 0.3, sway: 0.5 + r(14), tempo: 0.88 + r(15) * 0.26,
  };
  switch (type) {
    case 'runner':
      st.run = pick(['zRunC', 'zRunC', 'zRunA', 'zRunD'], 3); st.walk = pick(['zWalkA', 'zWalkC'], 2);
      st.lean = 0.16 + r(4) * 0.16; st.reachL *= 0.5; st.reachR *= 0.5; st.jaw = 0.25 + r(13) * 0.25;
      break;
    case 'brute': st.walk = 'zWalkF'; st.run = 'zRunD'; st.lean = 0.2; st.reachL = st.reachR = 0; st.headTilt *= 0.3; st.from = 2.6; st.to = 3.6; break;
    case 'spitter': st.walk = 'zWalkC'; st.lean = 0.1; st.reachL = st.reachR = 0; st.jaw = 0.4; st.headTilt *= 0.4; break;
    case 'screamer': st.walk = 'zWalkE'; st.run = 'zRunC'; st.lean = 0.34; st.reachL = st.reachR = 0; st.headTilt = 0.35; st.jaw = 0.1; break;
    case 'bloater': st.walk = 'zWalkF'; st.run = 'zRunB'; st.lean = -0.1; st.reachL = st.reachR = 0.12; st.sway = 1.5; st.headTilt *= 0.3; break;
    case 'riot': st.walk = 'zWalkF'; st.lean = 0.1; st.reachL = 0.7; st.reachR = 0; st.headTilt *= 0.4; break;
    case 'proctor': st.idle = 'idleM'; st.walk = 'walkM'; st.run = 'runM'; st.from = 3.4; st.to = 4.4; st.lean = 0.02; st.twist = 0; st.tilt = 0; st.headTilt = 0.12; st.headYaw = 0; st.reachL = st.reachR = 0; st.jaw = 0; st.sway = 0.15; st.tempo = 1; break;
    default: break;
  }
  return st;
}

/** Keys: time, right hand x y z, left hand x y z (from the point between the shoulders; x left, z ahead), chest pitch, chest yaw, step forward, jaw. */
const ATTACKS: Track[] = [
  [ // both hands grab
    [0, -0.22, -0.35, 0.25, 0.22, -0.35, 0.25, 0.05, 0, 0, 0.3], [0.3, -0.34, 0.12, 0.22, 0.34, 0.16, 0.2, -0.18, 0, -0.04, 0.6], [0.5, -0.1, 0.0, 0.62, 0.1, 0.02, 0.62, 0.38, 0, 0.16, 0.8],
    [0.66, -0.09, -0.14, 0.42, 0.09, -0.12, 0.42, 0.5, 0, 0.18, 0.15], [1, -0.22, -0.35, 0.25, 0.22, -0.35, 0.25, 0.08, 0, 0, 0.3]],
  [ // right claw across
    [0, -0.24, -0.35, 0.2, 0.24, -0.4, 0.15, 0.05, 0, 0, 0.3], [0.32, -0.5, 0.22, -0.02, 0.2, -0.3, 0.3, -0.06, -0.55, -0.02, 0.45], [0.5, -0.02, 0.0, 0.6, 0.3, -0.35, 0.05, 0.28, 0.3, 0.12, 0.7],
    [0.68, 0.36, -0.28, 0.32, 0.34, -0.42, -0.05, 0.38, 0.6, 0.1, 0.4], [1, -0.24, -0.35, 0.2, 0.24, -0.4, 0.15, 0.05, 0, 0, 0.3]],
  [ // left claw across
    [0, -0.24, -0.4, 0.15, 0.24, -0.35, 0.2, 0.05, 0, 0, 0.3], [0.32, -0.2, -0.3, 0.3, 0.5, 0.24, -0.02, -0.06, 0.55, -0.02, 0.45], [0.5, -0.3, -0.35, 0.05, 0.02, 0.0, 0.6, 0.28, -0.3, 0.12, 0.7],
    [0.68, -0.34, -0.42, -0.05, -0.36, -0.28, 0.32, 0.38, -0.6, 0.1, 0.4], [1, -0.24, -0.4, 0.15, 0.24, -0.35, 0.2, 0.05, 0, 0, 0.3]],
  [ // both arms down from above
    [0, -0.24, -0.35, 0.2, 0.24, -0.35, 0.2, 0.05, 0, 0, 0.3], [0.34, -0.18, 0.5, 0.02, 0.2, 0.46, 0.05, -0.28, 0.1, -0.05, 0.75], [0.5, -0.12, 0.05, 0.6, 0.14, 0.08, 0.58, 0.34, 0, 0.14, 0.8],
    [0.7, -0.16, -0.45, 0.42, 0.16, -0.42, 0.42, 0.62, -0.05, 0.14, 0.4], [1, -0.24, -0.35, 0.2, 0.24, -0.35, 0.2, 0.08, 0, 0, 0.3]],
  [ // lunging bite, arms pulling in
    [0, -0.24, -0.35, 0.2, 0.24, -0.35, 0.2, 0.05, 0, 0, 0.3], [0.3, -0.36, -0.02, 0.4, 0.36, 0.0, 0.42, -0.2, 0.15, -0.05, 0.9], [0.5, -0.24, -0.02, 0.5, 0.22, 0, 0.5, 0.5, -0.1, 0.24, 1.0],
    [0.62, -0.14, -0.1, 0.3, 0.14, -0.1, 0.3, 0.62, -0.25, 0.26, 0.0], [0.8, -0.16, -0.14, 0.3, 0.16, -0.14, 0.3, 0.4, 0.25, 0.1, 0.1], [1, -0.24, -0.35, 0.2, 0.24, -0.35, 0.2, 0.08, 0, 0, 0.3]],
];
/** the big ones: a haymaker with the heavy (left) arm, and an overhead slam */
const HAYMAKER: Track = [
  [0, -0.25, -0.45, 0.1, 0.32, -0.42, 0.12, 0.1, 0, 0, 0.2], [0.36, -0.15, -0.25, 0.32, 0.62, 0.1, -0.22, -0.02, 0.8, -0.08, 0.4], [0.5, -0.35, -0.35, 0.05, 0.05, -0.05, 0.66, 0.3, -0.35, 0.16, 0.8],
  [0.7, -0.38, -0.45, -0.1, -0.42, -0.3, 0.28, 0.42, -0.85, 0.14, 0.5], [1, -0.25, -0.45, 0.1, 0.32, -0.42, 0.12, 0.1, 0, 0, 0.2]];
const SLAM: Track = [
  [0, -0.25, -0.45, 0.1, 0.32, -0.42, 0.12, 0.1, 0, 0, 0.2], [0.2, -0.2, 0.1, 0.1, 0.3, 0.2, 0.1, -0.1, 0.1, -0.02, 0.5], [0.42, -0.14, 0.58, -0.02, 0.18, 0.62, -0.04, -0.42, 0.1, -0.1, 0.9], [0.52, -0.14, -0.35, 0.5, 0.14, -0.5, 0.52, 0.95, 0, 0.2, 0.9],
  [0.74, -0.14, -0.42, 0.46, 0.14, -0.55, 0.48, 1.0, 0, 0.2, 0.5], [1, -0.25, -0.45, 0.1, 0.32, -0.42, 0.12, 0.1, 0, 0, 0.2]];
const _k = new Float32Array(12);
const _tmp = new Pose();
const NEUTRAL: Skin | null = null;
void NEUTRAL;

export class ZombieView extends CharView {
  private style: Style;
  private idle: Clip;
  private walk: Clip;
  private run: Clip;
  private phase: number;
  private speed = 0;
  private move = 0;
  private atk = 0;
  private atkOn = false;
  private atkW = 0;
  private reach = 0;
  /** reaction to hits, damped springs (position, speed): bend of the chest to the left and forward, its twist, the hips pushed to the left and forward */
  private sp = new Float32Array(10);
  /** each leg: how far it has given way, how badly it limps */
  private give = new Float32Array(2); private limp = new Float32Array(2);
  private felt = -1;
  private arm = 1; private armT = 0;
  private lastHit = 99;
  private twitch = 0; private twitchT = 0; private twitchX = 0; private twitchY = 0;
  private act = 'none';
  private actT = 0;
  private actW = 0;
  private heed = 0;
  private heedYaw = 0;
  private clap = 0;
  private stood = 0;
  private z: Zombie;
  private v: number;
  private deathAt = -1;

  constructor(z: Zombie, body: Body, ctx: CharContext, height: number, skin: Skin) {
    super(z, body, ctx, height, skin);
    this.z = z;
    this.v = z.variant;
    this.style = styleFor(z.type, z.variant + 0.5);
    const c = ctx.clips;
    this.idle = c.get(this.style.idle);
    this.walk = c.get(this.style.walk);
    this.run = c.get(this.style.run);
    this.phase = (z.variant * 0.618) % 1;
    this.leans = z.type === 'crawler' || z.type === 'proctor' ? 0 : z.type === 'brute' ? 0.6 : 1;
    this.t = (z.variant * 7.31) % 97;
  }

  update(dt: number, alpha: number, camPos: THREE.Vector3, near: number): void {
    this.place(alpha, camPos, dt);
    this.t += dt;
    this.pending += dt;
    const an = this.z.anim;
    this.armor = an.armor ? 1 : 0;
    this.stump = an.gib ? 1 : 0;
    const hit = an.dead ? an.deadT : an.hitT; // (the hit clock stands still once it is dead)
    this.flash = hit < 0.07 ? 1 - hit / 0.07 : 0;
    if (an.dead) {
      if (!this.doll) {
        if (this.deathAt < 0) { this.deathAt = 1; this.animate(Math.max(this.pending, 1 / 60)); }
        const l = hyp(an.hitDirX, an.hitDirZ);
        this.collapse(l ? an.hitDirX / l : 0, l ? an.hitDirZ / l : 0, 0.3);
      }
      this.tumble(dt);
      this.dissolve = clamp01((an.deadT - CORPSE_FADE_START) / CORPSE_FADE_DUR);
      this.write();
      return;
    }
    if (this.doll) { this.getUp(); this.dissolve = 0; }
    // far bodies are posed less often; they still move every frame
    this.frame++;
    const every = this.dist < near ? 1 : this.dist < near * 2 ? 2 : 3;
    if (this.frame % every === 0 || this.pending > 0.12) { this.animate(this.pending); this.pending = 0; }
    this.write();
  }

  protected animate(dt: number): void {
    const z = this.z, an = z.anim, st = this.style, p = this.pose, bind = 0.895;
    if (dt > 0.2) dt = 0.2;
    this.remember(dt);
    // ---- what it is up to (fade between acts)
    if (an.act !== this.act && !(this.actW > 0.05 && an.act === 'none')) { if (an.act === 'answer') this.atDesk = this.act === 'write' && this.actW > 0.5; this.act = an.act; this.actT = 0; }
    this.actT += dt;
    const calm = an.act === 'idle' || an.act === 'wander' || an.act === 'eat' || an.act === 'sit' || an.act === 'write' || an.act === 'seat'; // has not noticed anyone
    const acting = an.act !== 'none' && an.act !== 'wander' && an.act !== 'idle';
    this.actW = damp(this.actW, acting ? 1 : 0, an.act === 'stagger' || an.act === 'slam' ? 14 : 8, dt);
    // ---- gait: phase follows the distance covered, so planted feet stay planted
    // thrown back by a blow it steps back, however it meant to go
    const along = this.mvx * Math.sin(this.yaw) + this.mvz * Math.cos(this.yaw), back = along < -0.35;
    this.speed = damp(this.speed, back ? Math.min(3, -along) : an.speed, back ? 20 : 9, dt);
    const s = this.scale, v = this.speed / s;
    this.move = damp(this.move, v > 0.12 ? 1 : 0, 7, dt);
    const r = smooth(v, st.from, st.to);
    const strideW = Math.max(0.35, this.walk.speed) * this.walk.dur, strideR = Math.max(0.5, this.run.speed) * this.run.dur;
    const stride = lerp(strideW, strideR, r);
    this.phase = (this.phase + (Math.max(v, 0.05) / stride) * (back ? -dt : dt) + 1) % 1;
    p.reset();
    if (this.move < 0.98) sample(p, this.idle, this.t * st.tempo * 0.9, 1, bind, 0, 23);
    if (this.move > 0.02) {
      _tmp.reset();
      if (r < 0.99) sample(_tmp, this.walk, (this.phase + this.walk.phase) * this.walk.dur, 1, bind, 0, 23);
      if (r > 0.01) sample(_tmp, this.run, (this.phase + this.run.phase) * this.run.dur, r < 0.99 ? r : 1, bind, 0, 23);
      p.mix(_tmp, this.move, 0, 23);
    }
    // ---- posture
    const sw = Math.sin(this.t * 1.1 * st.tempo + this.v) * 0.05 * st.sway, sw2 = Math.sin(this.t * 0.63 + this.v * 2.1) * 0.07 * st.sway;
    p.turn(B.Spine, st.lean * 0.4, st.twist * 0.4, st.tilt + sw);
    p.turn(B.Spine1, st.lean * 0.35, st.twist * 0.3 + sw2, 0);
    p.turn(B.Spine2, st.lean * 0.35, st.twist * 0.3, -st.tilt * 0.6);
    // the head hangs, then snaps about: a tick every few seconds
    this.twitchT -= dt;
    if (this.twitchT <= 0) { this.twitchT = 0.6 + Math.random() * (z.type === 'proctor' ? 9 : 4); this.twitch = 1; this.twitchX = (Math.random() - 0.5) * 0.5; this.twitchY = (Math.random() - 0.5) * 0.7; }
    this.twitch = damp(this.twitch, 0, 5, dt);
    const lift = -st.lean * 0.75 * (calm ? 0 : 1); // hunting eyes stay on you
    p.turn(B.Neck, lift * 0.5 + (calm ? 0.25 : 0), st.headYaw * 0.4 - st.twist * 0.5, st.headTilt * 0.4);
    p.turn(B.Head, lift * 0.5 + this.twitchX * this.twitch, st.headYaw * 0.4 - st.twist * 0.5 + this.twitchY * this.twitch + sw2, st.headTilt * 0.6 + sw);
    p.set(B.Jaw, st.jaw * (0.75 + 0.25 * Math.sin(this.t * 2.3 + this.v)), 0, 0);
    // ---- special ways of being
    if (this.act === 'write' && an.act === 'write') { this.heed = damp(this.heed, Math.max(0, an.actP), 6, dt); this.heedYaw = damp(this.heedYaw, an.localX * Math.PI, 5, dt); }
    if (this.act === 'seat' && an.act === 'seat') { const q = an.actP; this.heed = damp(this.heed, q < 0.6 ? Math.max(0, q) * 2 : 0, 6, dt); this.heedYaw = damp(this.heedYaw, an.localX * Math.PI, 5, dt); this.clap = damp(this.clap, q > 0.6 && q < 0.9 ? 1 : 0, 7, dt); this.stood = damp(this.stood, q > 0.9 ? 1 : 0, 1.6, dt); }
    if (this.actW > 0.01) this.special(this.act, an.actP >= 0 ? an.actP : 0.5, this.actW, dt);
    if (z.type === 'crawler') this.crawl(dt);
    // ---- what hits do to it
    if (an.hitT < this.lastHit || an.hitT < 0.1) this.feel();
    this.lastHit = an.hitT;
    this.recover(dt);
    // ---- blows
    if (an.attackP >= 0 && !this.atkOn) this.atk = Math.floor(Math.random() * 97);
    this.atkOn = an.attackP >= 0;
    this.atkW = damp(this.atkW, this.atkOn ? 1 : 0, this.atkOn ? 18 : 8, dt);
    const crawling = z.type === 'crawler';
    if (this.atkW > 0.02 && !crawling && !z.mantle) {
      const big = z.type === 'brute' || z.type === 'proctor';
      const k = big ? (this.atk % 3 === 0 ? SLAM : HAYMAKER) : z.type === 'riot' ? ATTACKS[[1, 3][this.atk % 2]] : ATTACKS[this.atk % ATTACKS.length];
      track(_k, k, this.atkOn ? an.attackP : 1);
      this.strike(_k, this.atkW);
    } else {
      this.fk();
      const want = !crawling && this.actW < 0.3 && !calm && !z.mantle && (st.reachL || st.reachR) ? 1 : 0;
      this.reach = damp(this.reach, want, 3, dt);
      if (this.reach > 0.02) this.reachOut();
    }
    if (z.mantle) this.climb(z.mantle.t);
    else if (!crawling && !this.seated) this.stand(dt);
  }

  protected override get seated(): boolean { const a = this.z.anim.act; return a === 'sit' || a === 'write' || (a === 'answer' && this.atDesk); }

  /** New hits: each pushes where it struck. */
  private feel(): void {
    const ph = this.ctx.physics, q = this.sp, t = this.z.type, at = this.root.position, c = Math.cos(this.yaw), sn = Math.sin(this.yaw), an = this.z.anim;
    const k = t === 'brute' || t === 'proctor' ? 0.34 : t === 'riot' ? 0.5 : t === 'bloater' ? 0.6 : 1;
    let any = false;
    if (ph) this.felt = ph.felt(this.z.id, this.felt, (h, p) => {
      any = true;
      if (h.dmg < 4) return;
      const l = hyp(h.dx, h.dz) || 1, dx = (h.dx * c - h.dz * sn) / l, dz = (h.dx * sn + h.dz * c) / l;
      const rx = h.x - at.x, rz = h.z - at.z, left = (rx * c - rz * sn) / this.scale, ahead = (rx * sn + rz * c) / this.scale, high = (h.y - at.y) / this.scale;
      const v = k * p.v, low = high < 0.88, up = low ? 0.15 : Math.min(1, (high - 0.5) * 1.1);
      q[1] += dx * v * up * 2; q[3] += dz * v * up * 2;
      q[5] += Math.max(-0.28, Math.min(0.28, ahead * dx - left * dz)) * v * up * 13;
      q[7] += dx * (p.all + p.v * 0.16) * k; q[9] += dz * (p.all + p.v * 0.16) * k;
      if (low) { const i = left > 0 ? 0 : 1; this.give[i] = Math.min(1, this.give[i] + k * (0.25 + p.v * 0.13)); this.limp[i] = Math.min(1, this.limp[i] + k * 0.3); }
    });
    if (!any && an.hitT < this.lastHit) { // gas, fire, a hit nobody told of
      const l = hyp(an.hitDirX, an.hitDirZ) || 1;
      q[1] += ((an.hitDirX * c - an.hitDirZ * sn) / l) * 5 * k; q[3] += ((an.hitDirX * sn + an.hitDirZ * c) / l) * 5 * k;
    }
  }

  /** It straightens up again. */
  private recover(dt: number): void {
    const q = this.sp, p = this.pose, g = this.give;
    let busy = false;
    for (let i = 0; i < 10; i += 2) {
      if (!q[i] && !q[i + 1]) continue;
      const hips = i > 4, k = hips ? 70 : i === 4 ? 120 : 130, d = hips ? 10 : 13, m = hips ? 0.2 : i === 4 ? 0.8 : 0.75;
      for (let h = dt; h > 1e-5; h -= 0.02) { const e = Math.min(h, 0.02); q[i + 1] += (-q[i] * k - q[i + 1] * d) * e; q[i] += q[i + 1] * e; }
      if (q[i] > m) { q[i] = m; if (q[i + 1] > 0) q[i + 1] = 0; } else if (q[i] < -m) { q[i] = -m; if (q[i + 1] < 0) q[i + 1] = 0; }
      if (Math.abs(q[i]) < 0.002 && Math.abs(q[i + 1]) < 0.02) q[i] = q[i + 1] = 0; else busy = true;
    }
    g[0] = Math.max(0, g[0] - dt * (g[0] > 0.6 ? 1.1 : 2)); g[1] = Math.max(0, g[1] - dt * (g[1] > 0.6 ? 1.1 : 2));
    const fall = g[0] + g[1], side = g[0] - g[1];
    if (!busy && !fall) return;
    const x = q[2] + 0.3 * fall, r = q[0] + 0.3 * side, y = q[4], f = Math.min(1, Math.abs(q[0]) + Math.abs(q[2]) + fall * 0.5);
    p.turn(B.Spine, x * 0.25, y * 0.2, -r * 0.2);
    p.turn(B.Spine1, x * 0.35, y * 0.4, -r * 0.35);
    p.turn(B.Spine2, x * 0.3, y * 0.5, -r * 0.3);
    p.turn(B.Neck, x * 0.35 - 0.2 * fall, -y * 0.3, -r * 0.35);
    p.turn(B.Head, -q[3] * 0.018, -y * 0.4, q[1] * 0.018); // the head comes after
    // the arms fly out for balance
    p.turn(B.LArm, -x * 0.5, 0, f * 0.55); p.turn(B.RArm, -x * 0.5, 0, -f * 0.55);
    p.turn(B.LFore, -f * 0.3); p.turn(B.RFore, -f * 0.3);
  }

  /** Feet on the ground; the hips go where it was pushed and sink over a leg that gives way or limps. */
  private stand(dt: number): void {
    const q = this.sp, g = this.give, P = this.pose.P, l = this.limp;
    let x = q[6], y = 0;
    const e = (k: number): number => k * k * (3 - 2 * k);
    if (g[0] || g[1]) { const a = e(g[0]), b = e(g[1]); y -= 0.2 * Math.max(a, b) + 0.04 * Math.min(a, b); x += 0.07 * (a - b); }
    if (l[0] || l[1]) { const d = (P[B.LFoot * 3 + 1] - P[B.RFoot * 3 + 1]) * 14, on = Math.max(-1, Math.min(1, d)); y -= 0.05 * this.move * (on < 0 ? -on * l[0] : on * l[1]); } // weight on the bad leg
    y -= (q[6] * q[6] + q[8] * q[8]) * 0.9;
    this.footing(dt, x, y, q[8]);
  }

  private shoulders(): void {
    const P = this.pose.P;
    _c[0] = (P[B.LArm * 3] + P[B.RArm * 3]) / 2; _c[1] = (P[B.LArm * 3 + 1] + P[B.RArm * 3 + 1]) / 2; _c[2] = (P[B.LArm * 3 + 2] + P[B.RArm * 3 + 2]) / 2;
  }

  private strike(k: Float32Array, w: number): void {
    const p = this.pose;
    p.turn(B.Spine, k[6] * 0.3 * w, k[7] * 0.3 * w);
    p.turn(B.Spine1, k[6] * 0.35 * w, k[7] * 0.35 * w);
    p.turn(B.Spine2, k[6] * 0.35 * w, k[7] * 0.35 * w);
    p.turn(B.Neck, -k[6] * 0.45 * w, -k[7] * 0.5 * w);
    p.turn(B.Head, -k[6] * 0.3 * w, -k[7] * 0.3 * w);
    p.set(B.Jaw, k[9] * 0.55, 0, 0, w);
    p.hip[2] += k[8] * w; p.hip[1] -= Math.abs(k[8]) * 0.25 * w;
    const lf = B.LFoot * 3, rf = B.RFoot * 3;
    this.fk();
    void lf; void rf;
    this.shoulders();
    const far = this.space() - _c[2];
    p.ik(this.rig, 1, _c[0] + k[0], _c[1] + k[1], _c[2] + Math.min(far, k[2]), -0.7, -0.6, -0.4, w);
    p.ik(this.rig, 0, _c[0] + k[3], _c[1] + k[4], _c[2] + Math.min(far, k[5]), 0.7, -0.6, -0.4, w);
  }

  /** Room for the arms: a wall right ahead (looked at now and then, and only close to the camera). */
  private space(): number {
    if (this.dist > 20) return 9;
    if (this.t > this.armT || this.armT > this.t + 1) { this.armT = this.t + 0.12; const r = this.room(0.95); this.arm = r >= 0.94 ? 9 : Math.max(0.16, r - 0.13); }
    return this.arm;
  }

  /** Arms out towards whoever it is after. */
  private reachOut(): void {
    const st = this.style, p = this.pose, w = this.reach * (0.4 + 0.6 * (1 - smooth(this.speed, 3, 5)));
    this.shoulders();
    const a = Math.sin(this.t * 1.7 + this.v) * 0.05, b = Math.sin(this.t * 1.3 + this.v * 1.7) * 0.05;
    const z = Math.min(this.space() - _c[2], 0.5);
    if (st.reachL) p.ik(this.rig, 0, _c[0] + 0.15 + a, _c[1] - 0.12 + b, _c[2] + z, 0.6, -0.7, -0.1, w * st.reachL);
    if (st.reachR) p.ik(this.rig, 1, _c[0] - 0.15 + b, _c[1] - 0.1 + a, _c[2] + z, -0.6, -0.7, -0.1, w * st.reachR);
  }

  /** answering the roll from an exam desk */
  private atDesk = false;

  private special(act: string, q: number, w: number, dt: number): void {
    const p = this.pose, c = this.ctx.clips, t = this.t;
    void dt;
    _tmp.reset();
    switch (act) {
      case 'eat': { // on its haunches over something, tearing at it
        sample(_tmp, c.get('zEatBase'), t, 1, 0.895, 0, 23);
        const g = Math.sin(t * 5.2 + this.v), h = Math.sin(t * 1.3 + this.v), up = smooth(Math.sin(t * 0.37 + this.v), 0.8, 0.95);
        _tmp.turn(B.Spine, 0.35 - 0.2 * up, 0, 0.05 * h); _tmp.turn(B.Spine1, 0.3 - 0.15 * up, 0.08 * g); _tmp.turn(B.Spine2, 0.25);
        _tmp.turn(B.Neck, 0.15 - 0.4 * up + 0.05 * g, 0.12 * h); _tmp.turn(B.Head, 0.2 - 0.4 * up + 0.07 * g, 0.2 * h * up, 0.1 * h);
        _tmp.set(B.Jaw, 0.22 + 0.22 * Math.sin(t * 8.3), 0, 0);
        _tmp.fk(this.rig, 23);
        const P = _tmp.P, hx = P[B.Head * 3], hz = P[B.Head * 3 + 2], y = lerp(0.2 + 0.1 * Math.max(0, g), P[B.Head * 3 + 1] - 0.12, 0.35 + 0.35 * Math.max(0, h));
        _tmp.ik(this.rig, 0, hx + 0.1, y, hz + 0.24, 0.8, -0.2, -0.4);
        _tmp.ik(this.rig, 1, hx - 0.1, y + 0.05 * g, hz + 0.22, -0.8, -0.2, -0.4);
        break;
      }
      case 'sit': { // sitting on the floor, folded over itself, rocking
        const k = Math.sin(t * 1.15 + this.v), sob = Math.max(0, Math.sin(t * 6)) * smooth(Math.sin(t * 0.5 + this.v), 0.1, 0.6);
        _tmp.hip[1] = -0.79; _tmp.hip[2] = -0.1 + k * 0.012;
        _tmp.turn(B.Hips, -0.22 + k * 0.05);
        _tmp.turn(B.Spine, 0.42 + k * 0.03); _tmp.turn(B.Spine1, 0.4 + sob * 0.03); _tmp.turn(B.Spine2, 0.3 + sob * 0.04); _tmp.turn(B.Neck, 0.35); _tmp.turn(B.Head, 0.3 + sob * 0.05, 0, 0.1);
        _tmp.fk(this.rig, 23);
        const P = _tmp.P;
        _tmp.ik(this.rig, 2, 0.13, 0.1, 0.34, 0.15, 1, 0.35); _tmp.ik(this.rig, 3, -0.13, 0.1, 0.36, -0.15, 1, 0.35);
        _tmp.ik(this.rig, 0, 0.02, P[B.LLeg * 3 + 1] - 0.12, P[B.LLeg * 3 + 2] + 0.02, 0.9, -0.3, 0); _tmp.ik(this.rig, 1, -0.02, P[B.RLeg * 3 + 1] - 0.08, P[B.RLeg * 3 + 2] + 0.04, -0.9, -0.3, 0);
        break;
      }
      case 'seat': audiencePose(_tmp, this.rig, t, this.v * 0.37, this.heed, this.heedYaw, this.clap, this.stood); break;
      case 'write': deskPose(_tmp, this.rig, t, this.v * 0.37, this.heed, this.heedYaw, 1); break;
      case 'answer': { // the roll is called: it stands up straight, puts a hand up, and for a moment is a student again
        const up = smooth(q, 0.02, 0.16) * (1 - smooth(q, 0.8, 0.97)), say = smooth(q, 0.2, 0.24) * (1 - smooth(q, 0.5, 0.56)), seat = this.atDesk, sh = Math.sin(t * 2.1 + this.v), k = Math.sin(t * 9 + this.v) * 0.006;
        if (seat) deskPose(_tmp, this.rig, t, this.v * 0.37, 1, 0, 1);
        else {
          sample(_tmp, c.get('idleM'), t * 0.8 + this.v, 1, 0.895, 0, 23);
          _tmp.turn(B.Spine1, -0.05 * up, 0, 0.03 * sh); _tmp.turn(B.Spine2, -0.05 * up, 0, 0.05 * up);
          _tmp.turn(B.Neck, 0.05 - 0.08 * up, 0, 0.04 * sh); _tmp.turn(B.Head, 0.1 - 0.16 * up, 0, 0.16 + 0.05 * sh);
        }
        _tmp.set(B.Jaw, 0.07 + 0.3 * say * Math.abs(Math.sin(q * 34)), 0, 0); // "Pre-sent, sir"
        _tmp.fk(this.rig, 23);
        const l = this.v % 5 === 0 ? 0 : 1, s = l ? -1 : 1, a = (l ? B.RArm : B.LArm) * 3, P = _tmp.P, lazy = (this.v * 0.37) % 1; // some only manage half way
        _tmp.ik(this.rig, l, P[a] + s * (0.1 + 0.1 * lazy) + k, P[a + 1] + lerp(0.5, 0.3, lazy) + k, P[a + 2] + 0.12 + 0.08 * lazy, s, 0.1, 0.35, up);
        break;
      }
      case 'rise': { // from the floor to its feet
        const g = c.get('getUp');
        sample(_tmp, g, q * g.dur, 1, 0.895, 0, 23);
        _tmp.set(B.Jaw, 0.25, 0, 0);
        _tmp.fk(this.rig, 23);
        break;
      }
      case 'scream': { // folds up, then throws everything open
        const inh = smooth(q, 0, 0.3) * (1 - smooth(q, 0.3, 0.4)), out = smooth(q, 0.3, 0.4) * (1 - smooth(q, 0.84, 1)), sh = out * Math.sin(t * 47) * 0.035;
        const calm = this.z.type === 'proctor' ? 0.55 : 1;
        _tmp.copy(p);
        _tmp.hip[1] -= 0.1 * inh + 0.03 * out;
        _tmp.turn(B.Spine, (0.35 * inh - 0.2 * out) * calm, sh); _tmp.turn(B.Spine1, (0.35 * inh - 0.24 * out) * calm + sh, 0); _tmp.turn(B.Spine2, (0.3 * inh - 0.22 * out) * calm, -sh);
        _tmp.turn(B.Neck, 0.3 * inh - 0.05 * out); _tmp.turn(B.Head, 0.3 * inh - 0.3 * out * calm + sh, sh * 2, sh);
        _tmp.set(B.Jaw, 0.1 + 0.62 * out, 0, 0);
        _tmp.fk(this.rig, 23);
        const P = _tmp.P, y = (P[B.LArm * 3 + 1] + P[B.RArm * 3 + 1]) / 2, zz = (P[B.LArm * 3 + 2] + P[B.RArm * 3 + 2]) / 2, o = smooth(q, 0.3, 0.42) * (1 - smooth(q, 0.84, 1));
        _tmp.ik(this.rig, 0, lerp(0.12, 0.6, o), y + lerp(-0.1, -0.3, o) + sh, zz + lerp(0.22, -0.16, o), 0.9 * (1 - 0.75 * o), -0.3 - 0.4 * o, -0.4 - 0.4 * o, Math.max(inh, o));
        _tmp.ik(this.rig, 1, lerp(-0.12, -0.6, o), y + lerp(-0.1, -0.3, o) - sh, zz + lerp(0.22, -0.16, o), -0.9 * (1 - 0.75 * o), -0.3 - 0.4 * o, -0.4 - 0.4 * o, Math.max(inh, o));
        break;
      }
      case 'spit': { // heaves, rears back, snaps forward at 0.55
        const back = smooth(q, 0.05, 0.42) * (1 - smooth(q, 0.48, 0.56)), fwd = smooth(q, 0.48, 0.57) * (1 - smooth(q, 0.75, 1)), gag = back * Math.sin(t * 21) * 0.05;
        this.pulse = Math.max(back, fwd * 0.5);
        _tmp.copy(p);
        _tmp.turn(B.Spine, -0.2 * back + 0.25 * fwd); _tmp.turn(B.Spine1, -0.25 * back + 0.3 * fwd + gag); _tmp.turn(B.Spine2, -0.2 * back + 0.3 * fwd);
        _tmp.turn(B.Neck, -0.35 * back + 0.1 * fwd + gag); _tmp.turn(B.Head, -0.3 * back - 0.25 * fwd);
        _tmp.set(B.Jaw, 0.25 + 0.5 * fwd, 0, 0);
        _tmp.turn(B.LArm, 0.5 * back - 0.2 * fwd, 0, 0.3 * back + 0.35 * fwd); _tmp.turn(B.RArm, 0.5 * back - 0.2 * fwd, 0, -0.3 * back - 0.35 * fwd);
        _tmp.fk(this.rig, 23);
        break;
      }
      case 'slam': {
        track(_k, SLAM, q);
        _tmp.copy(p);
        const k = _k;
        _tmp.turn(B.Spine, k[6] * 0.35, k[7] * 0.3); _tmp.turn(B.Spine1, k[6] * 0.35); _tmp.turn(B.Spine2, k[6] * 0.3); _tmp.turn(B.Neck, -k[6] * 0.4); _tmp.set(B.Jaw, k[9] * 0.5);
        const dip = smooth(q, 0.42, 0.52) * (1 - smooth(q, 0.76, 1));
        _tmp.fk(this.rig, 23);
        const fl = [_tmp.P[B.LFoot * 3], _tmp.P[B.LFoot * 3 + 1], _tmp.P[B.LFoot * 3 + 2]], fr = [_tmp.P[B.RFoot * 3], _tmp.P[B.RFoot * 3 + 1], _tmp.P[B.RFoot * 3 + 2]];
        _tmp.hip[1] -= 0.26 * dip; _tmp.hip[2] += k[8] * 0.6;
        _tmp.fk(this.rig, 23);
        _tmp.ik(this.rig, 2, fl[0] + 0.05, fl[1], fl[2] + 0.12 * dip, 0.2, 0, 1); _tmp.ik(this.rig, 3, fr[0] - 0.05, fr[1], fr[2] - 0.1 * dip, -0.2, 0, 1);
        const P = _tmp.P, cx = (P[B.LArm * 3] + P[B.RArm * 3]) / 2, cy = (P[B.LArm * 3 + 1] + P[B.RArm * 3 + 1]) / 2, cz = (P[B.LArm * 3 + 2] + P[B.RArm * 3 + 2]) / 2;
        const hit = Math.max(0.12, cy + k[1]), hitL = Math.max(0.12, cy + k[4]);
        _tmp.ik(this.rig, 1, cx + k[0], hit, cz + k[2], -0.7, -0.2, -0.5); _tmp.ik(this.rig, 0, cx + k[3], hitL, cz + k[5], 0.7, -0.2, -0.5);
        break;
      }
      case 'charge': { // coils, then runs shoulder first
        const coil = 1 - smooth(q, 0.16, 0.26), go = smooth(q, 0.16, 0.26);
        _tmp.copy(p);
        _tmp.hip[1] -= 0.12 * coil + 0.05 * go; _tmp.hip[2] -= 0.08 * coil;
        _tmp.turn(B.Spine, 0.25 * coil + 0.35 * go, 0.15 * go); _tmp.turn(B.Spine1, 0.2 * coil + 0.25 * go, 0.2 * go); _tmp.turn(B.Spine2, 0.15, 0.2 * go);
        _tmp.turn(B.Neck, -0.4 * go - 0.3 * coil, -0.3 * go); _tmp.turn(B.Head, -0.25, -0.2 * go); _tmp.set(B.Jaw, 0.45);
        _tmp.fk(this.rig, 23);
        break;
      }
      case 'stagger': { // reeling, one hand to the head
        const k = c.get('knockback');
        _tmp.copy(p);
        const inn = 1 - smooth(q, 0.7, 1), kick = 1 - smooth(q, 0.1, 0.35), wob = Math.sin(t * 3.1) * inn;
        void k;
        _tmp.hip[1] -= 0.09 * inn; _tmp.hip[2] -= 0.12 * kick;
        _tmp.turn(B.Spine, (0.3 - 0.75 * kick) * inn, 0.15 * wob, 0.1 * wob); _tmp.turn(B.Spine1, (0.3 - 0.5 * kick) * inn, 0, 0.12 * wob); _tmp.turn(B.Neck, 0.35 * inn, 0.2 * wob); _tmp.turn(B.Head, 0.2 * inn, 0.2 * wob, 0.15);
        _tmp.fk(this.rig, 23);
        const P = _tmp.P;
        _tmp.ik(this.rig, 1, P[B.Head * 3] - 0.11, P[B.Head * 3 + 1] + 0.05, P[B.Head * 3 + 2] + 0.1, -0.9, -0.3, 0.2, inn * (1 - kick));
        break;
      }
      case 'kneel': { // beaten down on one knee, one hand on the ground, labouring for breath (lasts as long as it is asked for)
        const k = this.rig.hip / 0.895, h = _tmp.hip, r = this.rig, P = _tmp.P;
        sample(_tmp, c.get('kneel'), t, 1, 0.895, 0, 23);
        _tmp.set(B.Jaw, 0.2 + 0.1 * Math.sin(t * Math.PI), 0, 0);
        for (let i = 0; i < 3; i++) h[i] *= k;
        _tmp.fk(r, 23);
        const drop = P[B.RLeg * 3 + 1] - 0.075 * k; // long shins and short ones: the knee rests on the ground
        h[1] -= drop;
        const fx = P[B.LFoot * 3], fz = P[B.LFoot * 3 + 2];
        _tmp.fk(r, 23);
        _tmp.ik(r, 2, fx, r.J[B.LFoot * 3 + 1], fz, 0.25, 0.4, 1);
        _tmp.ik(r, 3, P[B.RFoot * 3], 0.07, P[B.RFoot * 3 + 2], -0.1, -1, 0.3);
        _tmp.ik(r, 0, P[B.LLeg * 3] - 0.06, P[B.LLeg * 3 + 1] + 0.1, P[B.LLeg * 3 + 2] + 0.06, 1, 0.1, -0.2);
        _tmp.ik(r, 1, P[B.RArm * 3] - 0.1, 0.13, P[B.RArm * 3 + 2] + 0.12, -1, 0.1, -0.5);
        for (let i = 0; i < 3; i++) h[i] /= k;
        break;
      }
      default: return;
    }
    if (act !== 'spit') this.pulse = 0;
    p.mix(_tmp, w, 0, 23);
  }

  /** Dragging itself along on its elbows; the legs trail. */
  private crawl(dt: number): void {
    void dt;
    const p = this.pose, r = this.rig, still = 1 - this.move, f = this.phase * Math.PI * 2 * 1, s1 = Math.sin(f), c1 = Math.cos(f);
    p.reset();
    const breathe = Math.sin(this.t * 1.6) * 0.012;
    p.hip[1] = -0.895 + 0.13; p.hip[2] = -0.55 + 0.035 * Math.sin(f * 2) * this.move;
    p.turn(B.Hips, 1.52, 0.14 * s1 * this.move, 0);
    p.turn(B.Spine, -0.1, 0, 0.08 * s1); p.turn(B.Spine1, -0.24 + breathe, 0, 0.1 * s1); p.turn(B.Spine2, -0.28, 0, 0.12 * s1);
    p.turn(B.Neck, -0.45); p.turn(B.Head, -0.42 + 0.05 * Math.sin(this.t * 2.2), 0.15 * Math.sin(this.t * 0.8), 0.2 * Math.sin(this.t * 0.5 + this.v));
    p.set(B.Jaw, 0.3 + 0.12 * Math.sin(this.t * 3));
    p.turn(B.LUpLeg, 0.05, 0, 0.12); p.turn(B.RUpLeg, 0.12, 0.1, -0.2 - 0.05 * s1); p.turn(B.RLeg, 0.25); p.turn(B.LLeg, 0.08); p.turn(B.LFoot, 0.9); p.turn(B.RFoot, 0.8, 0.5);
    this.fk();
    this.shoulders();
    // each hand: reaches ahead, plants, and is drawn past the shoulder while the body moves over it
    const hand = (l: number, side: number, ph: number): void => {
      const u = ((ph % 1) + 1) % 1, plant = 0.62; // share of the cycle on the ground
      const reach = 0.46, back = 0.02;
      let zz: number, yy: number;
      if (u < plant) { zz = lerp(reach, back, u / plant); yy = 0.05; } else { const k = (u - plant) / (1 - plant), e = k * k * (3 - 2 * k); zz = lerp(back, reach, e); yy = 0.05 + 0.16 * Math.sin(k * Math.PI); }
      p.ik(r, l, _c[0] + side * 0.24, lerp(yy, 0.05, still), _c[2] + lerp(zz, 0.3, still), side * 0.9, 0.55, -0.3);
    };
    const an = this.z.anim;
    hand(0, 1, this.phase); hand(1, -1, this.phase + 0.5);
    void c1;
    if (an.act === 'answer') { // even down here a hand goes up
      const k = smooth(an.actP, 0.02, 0.16) * (1 - smooth(an.actP, 0.8, 0.97));
      p.ik(r, 1, _c[0] - 0.3, 0.62, _c[2] + 0.18, -0.9, 0.2, -0.3, k);
    }
    if (an.attackP >= 0) { // snatches at the ankles
      const q = an.attackP, k = smooth(q, 0, 0.3) * (1 - smooth(q, 0.6, 1)), j = smooth(q, 0.3, 0.5);
      p.ik(r, this.v % 2, _c[0], lerp(0.45, 0.14, j), _c[2] + lerp(0.2, 0.62, j), this.v % 2 ? -0.8 : 0.8, 0.6, 0, k);
    }
  }

  /** Over a ledge: hands on the edge, then a knee, then standing (root moves with the simulation). */
  private climb(q: number): void {
    const p = this.pose, r = this.rig, w = smooth(q, 0, 0.12) * (1 - smooth(q, 0.85, 1));
    this.shoulders();
    p.ik(r, 0, 0.24, lerp(1.55, 0.75, q), 0.32, 0.8, 0, -0.5, w); p.ik(r, 1, -0.24, lerp(1.6, 0.8, q), 0.32, -0.8, 0, -0.5, w);
    const k = smooth(q, 0.25, 0.55) * (1 - smooth(q, 0.8, 1));
    p.ik(r, 2, 0.12, 0.5, 0.3, 0.2, 0.3, 1, k);
  }
}
const _c = new Float32Array(3);
void wrap;
