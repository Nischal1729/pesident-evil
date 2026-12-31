import * as THREE from 'three';
import type { Survivor } from '../../sim/actors';
import type { WeaponId } from '../../sim/weapons';
import type { WeaponModels } from '../Characters';
import { canAssets, grenadeAssets, molotovAssets } from '../Grenades';
import { setWeaponTier } from '../weaponTiers';
import type { Body } from './bodies';
import { sample, type Clip } from './clips';
import { B, Pose, qblend, qeuler, qframe, qmul, qrot } from './rig';
import { CharView, clamp01, damp, lerp, smooth, track, type CharContext, type Skin, type Track, wrap } from './view';

type Kind = 'long' | 'pistol' | 'bat';

/** How a weapon is held. Lengths in metres on the weapon's own model (barrel −Z, origin at the grip). */
interface Hold {
  kind: Kind;
  /** grip relative to the point between the shoulders, along the line of aim (x right, y up, z ahead): aiming / ready */
  aim: [number, number, number];
  ready: [number, number, number];
  /** ready attitude: muzzle down, muzzle left, cant (radians) */
  rest: [number, number, number];
  /** chest turned to the right when aiming (long guns are fired side-on) */
  blade: number;
  /** recoil: push back (m) and muzzle climb (rad) */
  kick: [number, number];
  /** head leans onto the stock */
  cheek: number;
}
const LONG = (o: Partial<Hold>): Hold => ({ kind: 'long', aim: [0.115, 0.035, 0.29], ready: [0.12, -0.17, 0.25], rest: [0.42, 0.42, 0.12], blade: 0.62, kick: [0.035, 0.05], cheek: 0.2, ...o });
const HAND = (o: Partial<Hold>): Hold => ({ kind: 'pistol', aim: [0.03, 0.085, 0.5], ready: [0.06, -0.26, 0.33], rest: [0.7, 0.2, 0.1], blade: 0.12, kick: [0.03, 0.2], cheek: 0.05, ...o });
const HOLDS: Record<string, Hold> = {
  pistol: HAND({}), revolver: HAND({ kick: [0.05, 0.38] }),
  smg: LONG({ aim: [0.11, 0.03, 0.27], ready: [0.12, -0.2, 0.25], blade: 0.5, kick: [0.02, 0.03] }),
  rifle: LONG({}), lmg: LONG({ aim: [0.12, 0.0, 0.29], ready: [0.14, -0.27, 0.24], rest: [0.3, 0.42, 0.1], kick: [0.03, 0.035] }),
  shotgun: LONG({ aim: [0.115, 0.06, 0.28], kick: [0.075, 0.13] }), crossbow: LONG({ aim: [0.115, 0.06, 0.28], kick: [0.03, 0.05] }), arcgun: LONG({ aim: [0.12, 0.0, 0.27], kick: [0.025, 0.02] }),
  bat: { kind: 'bat', aim: [0.16, -0.12, 0.26], ready: [0.17, -0.27, 0.22], rest: [0, 0, 0], blade: 0, kick: [0, 0], cheek: 0 },
};

/** Bat swings: time, grip x y z (x right), bat direction x y z, chest yaw (left +), chest pitch. The blow lands at 0.38. */
const SWINGS: Track[] = [
  [ // from the right shoulder across
    [0, 0.17, -0.27, 0.22, 0.15, 0.95, -0.1, -0.1, 0], [0.24, 0.3, 0.0, 0.02, 0.45, 0.55, -0.7, -0.85, -0.05], [0.38, 0.05, -0.12, 0.44, -0.1, 0.05, 1, 0.15, 0.18],
    [0.5, -0.2, -0.16, 0.36, -0.95, -0.05, 0.3, 0.75, 0.2], [0.68, -0.26, -0.1, 0.18, -0.75, 0.25, -0.6, 0.85, 0.12], [1, 0.17, -0.27, 0.22, 0.15, 0.95, -0.1, -0.1, 0]],
  [ // down on the head
    [0, 0.17, -0.27, 0.22, 0.15, 0.95, -0.1, -0.1, 0], [0.24, 0.1, 0.3, 0.06, 0.15, 0.55, -0.85, -0.3, -0.25], [0.38, 0.02, 0.02, 0.46, 0, 0.1, 1, 0.1, 0.25],
    [0.52, -0.03, -0.35, 0.4, -0.15, -0.85, 0.6, 0.2, 0.5], [0.7, -0.05, -0.38, 0.34, -0.2, -0.8, 0.4, 0.15, 0.4], [1, 0.17, -0.27, 0.22, 0.15, 0.95, -0.1, -0.1, 0]],
];
const _k = new Float32Array(10);
const _tmp = new Pose();
const _q = new Float32Array(48);
const _v = new Float32Array(12);
const _c = new Float32Array(3);
const _f = new Float32Array(8);

export class SurvivorView extends CharView {
  private s: Survivor;
  private phase = 0;
  private speed = 0;
  private move = 0;
  private aim = 0;
  private hot = 0;
  private spr = 0;
  private recoil = 0;
  private lastFire = 99;
  private lastHit = 99;
  private hx = 0; private hz = 0; private hv = 0; private hp = 0;
  private hipYaw = 0;
  private back = 0;
  private air = 0;
  private land = 0;
  private kneel = 0;
  private down = 0;
  private rollYaw = 0;
  private swing = 0;
  private swingOn = false;
  private weapon: THREE.Object3D | null = null;
  private weaponId: WeaponId | null = null;
  private hold: Hold = HOLDS.pistol;
  private leftGrip = new Float32Array(3);
  private mag: THREE.Object3D | null = null;
  private magAt = new THREE.Vector3();
  private slide: THREE.Object3D | null = null;
  private slideZ = 0;
  private tier = 1;
  private pump = 0;
  private grenade: THREE.Mesh | null = null;
  private pitch = 0;
  private idle: Clip; private walk: Clip; private run: Clip; private sprint: Clip;
  private holder = new THREE.Group();
  /** weapon pose in model space: position and rotation */
  private wp = new Float32Array(7);
  /** 1 while the weapon hangs in the right hand instead of being aimed */
  private loose = 0;

  constructor(s: Survivor, body: Body, ctx: CharContext, height: number, skin: Skin, private weapons: WeaponModels) {
    super(s, body, ctx, height, skin);
    this.looseHands = false;
    this.s = s;
    const f = body.female, c = ctx.clips;
    this.idle = c.get(f ? 'idleF' : 'idleM');
    this.walk = c.get(f ? 'walkF' : 'walkM');
    this.run = c.get(f ? 'runF' : 'runM');
    this.sprint = c.get(f ? 'sprintF' : 'sprintM');
    this.root.add(this.holder);
    this.holder.matrixAutoUpdate = true;
  }

  get weaponObject(): THREE.Object3D | null { return this.weapon; }

  /** Put a weapon in hand, showing the parts of its workbench tier (1..3). */
  setWeapon(id: WeaponId | null, tier = 1): void {
    if (id === this.weaponId) {
      if (tier !== this.tier && this.weapon) setWeaponTier(this.weapon, tier);
      this.tier = tier;
      return;
    }
    this.tier = tier;
    this.weapon?.removeFromParent();
    this.weapon = null;
    this.muzzle = null;
    this.mag = this.slide = null;
    this.weaponId = id;
    if (!id) return;
    const w = this.weapons.create(id, tier);
    this.weapon = w;
    this.hold = HOLDS[id] ?? HOLDS.rifle;
    this.muzzle = this.weapons.muzzleOf(w);
    this.holder.add(w);
    const g = w.getObjectByName('leftHandGrip');
    if (g) { w.updateMatrixWorld(true); w.worldToLocal(g.getWorldPosition(_t)); this.leftGrip.set([_t.x, _t.y, _t.z]); }
    else this.leftGrip.set([0, 0.03, this.hold.kind === 'pistol' ? -0.01 : -0.3]);
    const m = w.getObjectByName('magazine');
    if (m && this.hold.kind !== 'bat') { this.mag = m; this.magAt.copy(m.position); }
    this.slide = w.getObjectByName('slide') ?? w.getObjectByName('bolt') ?? null;
    this.slideZ = this.slide?.position.z ?? 0;
  }

  update(dt: number, alpha: number, camPos: THREE.Vector3, near: number): void {
    this.place(alpha, camPos);
    this.t += dt;
    this.pending += dt;
    const an = this.s.anim;
    this.flash = 0;
    if (an.dead) {
      if (!this.doll) {
        this.animate(1 / 60);
        const l = Math.hypot(an.hitDirX, an.hitDirZ) || 1;
        this.collapse(this.s.vel.x, this.s.vel.z, an.hitDirX / l, an.hitDirZ / l, 1.6, false);
        this.setWeapon(null);
        if (this.grenade) this.grenade.visible = false;
      }
      this.doll!.step(dt);
      const p = this.root.position;
      this.doll!.write(this.pose, p.x, p.y, p.z);
      this.write();
      return;
    }
    this.doll = null;
    this.frame++;
    if (this.dist < near * 1.5 || this.frame % 2 === 0) { this.animate(this.pending); this.pending = 0; }
    this.write();
  }

  protected animate(dt: number): void {
    const s = this.s, an = s.anim, p = this.pose, bind = 0.895, r = this.rig, n = this.pool.bones;
    if (dt > 0.2) dt = 0.2;
    const civil = (s as { civil?: boolean }).civil === true; // walks about unarmed
    this.setWeapon(an.dead || civil ? null : an.weapon, s.weapons?.[s.current]?.tier ?? 1);
    const H = this.hold;
    // ---- smoothed inputs
    if (an.fireT < this.lastFire) this.recoil = 1;
    this.lastFire = an.fireT;
    this.recoil = damp(this.recoil, 0, H.kind === 'pistol' ? 13 : 16, dt);
    this.speed = damp(this.speed, an.speed, 12, dt);
    const sprinting = an.speed > 5 && an.localZ > 0.5 && !an.aiming && an.fireT > 0.35;
    this.spr = damp(this.spr, sprinting ? 1 : 0, 9, dt);
    this.aim = damp(this.aim, an.aiming ? 1 : 0, 14, dt);
    this.hot = damp(this.hot, an.fireT < 0.9 && !sprinting ? 1 : 0, an.fireT < 0.15 ? 40 : 6, dt); // shots from the hip bring the gun up
    const up = Math.max(this.aim, this.hot);
    this.pitch = damp(this.pitch, an.aimPitch, 25, dt);
    this.air = damp(this.air, an.airborne ? 1 : 0, an.airborne ? 14 : 9, dt);
    this.kneel = damp(this.kneel, an.reviving || (s as { useId?: string }).useId ? 1 : 0, 7, dt);
    this.down = damp(this.down, an.downed ? 1 : 0, 6, dt);

    // ---- legs: walk / run / sprint in step, turned towards the direction of travel, backwards when backing off
    const v = this.speed / this.scale;
    this.move = damp(this.move, v > 0.25 ? 1 : 0, 9, dt);
    let ang = Math.atan2(-an.localX, an.localZ); // left positive
    const wantBack = v > 0.25 && Math.abs(ang) > 1.75 ? 1 : 0;
    if (v > 0.25) this.back = wantBack;
    if (this.back) ang = wrap(ang + Math.PI);
    this.hipYaw = damp(this.hipYaw, v > 0.25 ? Math.max(-1.15, Math.min(1.15, ang)) : 0, 10, dt);
    const W = this.walk, R = this.run, S = this.sprint;
    const a = smooth(v, W.speed * 1.15, R.speed * 0.95), b2 = smooth(v, R.speed * 1.25, S.speed * 0.92);
    const stride = lerp(lerp(W.speed * W.dur, R.speed * R.dur, a), S.speed * S.dur, b2);
    this.phase = (((this.phase + ((v * dt) / stride) * (this.back ? -1 : 1)) % 1) + 1) % 1;
    p.reset();
    if (this.move < 0.99) sample(p, this.idle, this.t, 1, bind, 0, 23);
    if (this.move > 0.01) {
      _tmp.reset();
      if (a < 1 && b2 < 1) sample(_tmp, W, (this.phase + W.phase) * W.dur, 1, bind, 0, 23);
      if (a > 0 && b2 < 1) sample(_tmp, R, (this.phase + R.phase) * R.dur, a, bind, 0, 23);
      if (b2 > 0) sample(_tmp, S, (this.phase + S.phase) * S.dur, b2, bind, 0, 23);
      p.mix(_tmp, this.move, 0, 23);
    }
    // jump: tuck on the way, absorb on landing
    if (this.air > 0.01) {
      const vy = Math.max(-1, Math.min(1, s.vel.y / 5)), w = this.air;
      _tmp.copy(p);
      sample(_tmp, this.ctx.clips.get('jumpLoop'), this.t, 1, bind, 15, 23);
      _tmp.turn(B.LUpLeg, -0.35 * (0.6 + 0.4 * vy)); _tmp.turn(B.LLeg, 0.4 * (0.6 + 0.4 * vy)); _tmp.turn(B.RLeg, 0.2);
      _tmp.hip[1] = 0.02;
      p.mix(_tmp, w, 0, 23);
      this.land = 1;
    } else if (this.land > 0) {
      this.land = damp(this.land, 0, 7, dt);
      if (this.land < 0.01) this.land = 0;
    }
    if (this.hipYaw || up > 0.01) {
      // the chest goes back to where the character looks
      const bl = H.kind === 'long' ? -H.blade * 0.35 * up : 0;
      p.turn(B.Hips, 0, this.hipYaw + bl);
      const back = -(this.hipYaw + bl) / 3;
      p.turn(B.Spine, 0, back); p.turn(B.Spine1, 0, back); p.turn(B.Spine2, 0, back);
    }
    const armed = this.weapon ? 1 : 0;
    // ---- torso: the gait's swing is damped by a held weapon, the chest follows the line of aim
    const pit = this.pitch * lerp(0.35, 1, up);
    if (armed) {
      for (const b of [B.Spine, B.Spine1, B.Spine2]) damptwist(p, b, 0.45 * (1 - this.spr * 0.6));
      const bl = H.kind === 'bat' ? 0 : -H.blade * lerp(0.45, 0.65, up) * (1 - this.spr);
      const crouch = 0.1 * up + 0.05 * this.spr;
      p.turn(B.Spine, crouch * 0.6 - pit * 0.2, bl * 0.3); p.turn(B.Spine1, crouch * 0.4 - pit * 0.25, bl * 0.35); p.turn(B.Spine2, -pit * 0.25, bl * 0.35);
      const hw = 0.75;
      for (const b of [B.Neck, B.Head]) damptwist(p, b, hw);
      p.turn(B.Neck, -pit * 0.15 - crouch * 0.5, -bl * 0.5, 0);
      p.turn(B.Head, -pit * 0.15 - crouch * 0.3, -bl * 0.5, -H.cheek * this.aim);
    } else { p.turn(B.Neck, -this.pitch * 0.25); p.turn(B.Head, -this.pitch * 0.25); }
    if (this.land > 0.01 && !an.airborne) { p.hip[1] -= 0.13 * this.land; p.turn(B.Spine, 0.18 * this.land); }
    // breathing
    const br = Math.sin(this.t * (1.7 + this.spr)) * 0.012;
    p.turn(B.Spine2, -br); p.turn(B.LShoulder, 0, 0, br); p.turn(B.RShoulder, 0, 0, -br);
    this.flinch(dt);

    // ---- whole-body states
    let free = 0; // 1: hands off the weapon's own pose
    if (this.kneel > 0.01) { this.kneelPose(); free = Math.max(free, this.kneel); }
    if (this.down > 0.01) { this.downPose(an.weapon); free = Math.max(free, this.down * (H.kind === 'pistol' ? 0 : 1)); }
    if (an.dodgeP >= 0) { this.roll(an.dodgeP, an.dodgeX, an.dodgeZ); free = 1; }
    if (s.mantle) free = 1;
    if (H.kind !== 'bat' && an.meleeP >= 0) free = 0;
    if (n > 23) { this.pose.fingers(r, true, 0.45, 0.7, 0.95); this.pose.fingers(r, false, 0.4, 0.75, 0.9); }
    this.fk();
    // standing with a weapon: weight low, left foot ahead
    const stance = armed * (1 - this.move) * (1 - this.air) * (1 - this.kneel) * (1 - this.down) * (an.dodgeP >= 0 || s.mantle ? 0 : 1) * (0.55 + 0.45 * up);
    if (stance > 0.02) this.stand(stance);
    if (this.land > 0.02 && !an.airborne && this.kneel < 0.1 && this.down < 0.1) this.plant(this.land * 0.13);

    // ---- arms
    this.loose = damp(this.loose, free > 0.5 ? 1 : 0, 14, dt);
    this.holder.visible = !!this.weapon && !(an.downed && H.kind === 'long' && this.down > 0.6);
    if (this.weapon) {
      if (this.slide) { // slides and bolts cycle with the shot; the shotgun is pumped after it
        const f = an.fireT, pump = this.weaponId === 'shotgun' ? 0.1 * smooth(f, 0.16, 0.3) * (1 - smooth(f, 0.36, 0.5)) : 0.035 * (1 - smooth(f, 0.02, 0.09));
        this.pump = pump;
        this.slide.position.z = this.slideZ + pump;
      }
      this.weaponPose(up, dt);
      if (this.loose < 0.98) this.hands(1 - this.loose);
      if (this.loose > 0.02) this.fromHand(this.loose);
      this.holder.position.set(this.wp[0], this.wp[1], this.wp[2]);
      this.holder.quaternion.set(this.wp[3], this.wp[4], this.wp[5], this.wp[6]);
    }
    if (an.throwP >= 0) this.throwPose(an.throwP); else if (this.grenade) this.grenade.visible = false;
    if (an.healP >= 0) this.healPose(an.healP);
    if (an.wave && !an.aiming) this.wavePose();
    if (s.mantle) this.climb(s.mantle.t);
    if (n > 23) { p.fkFingers(r, n, false); p.fkFingers(r, n, true); }
  }

  private center(): void {
    const P = this.pose.P;
    for (let c = 0; c < 3; c++) _c[c] = (P[B.LArm * 3 + c] + P[B.RArm * 3 + c]) / 2;
  }

  /** Keep the feet on the floor while the hips drop by d. */
  private plant(d: number): void {
    const p = this.pose, P = p.P;
    this.feet();
    p.ik(this.rig, 2, P[B.LFoot * 3], P[B.LFoot * 3 + 1] + d, P[B.LFoot * 3 + 2], 0.15, 0, 1, 1, _f, 0);
    p.ik(this.rig, 3, P[B.RFoot * 3], P[B.RFoot * 3 + 1] + d, P[B.RFoot * 3 + 2], -0.15, 0, 1, 1, _f, 4);
  }

  /** Remember how the feet stand (model space), for leg IK that keeps the soles flat. */
  private feet(): void { const D = this.pose.D; for (let i = 0; i < 4; i++) { _f[i] = D[B.LFoot * 4 + i]; _f[4 + i] = D[B.RFoot * 4 + i]; } }

  /** Fighting stance: knees soft, left foot forward, right foot back and turned out. */
  private stand(w: number): void {
    const p = this.pose, P = p.P, r = this.rig;
    const l = [P[B.LFoot * 3], P[B.LFoot * 3 + 1], P[B.LFoot * 3 + 2]], q = [P[B.RFoot * 3], P[B.RFoot * 3 + 1], P[B.RFoot * 3 + 2]];
    this.feet();
    p.hip[1] -= 0.055 * w; p.hip[2] -= 0.01 * w;
    p.fk(r, this.pool.bones);
    p.ik(r, 2, l[0] + 0.045 * w, l[1], l[2] + 0.17 * w, 0.25, 0, 1, 1, _f, 0);
    p.ik(r, 3, q[0] - 0.06 * w, q[1], q[2] - 0.13 * w, -0.45, 0, 1, 1, _f, 4);
  }

  /** Where the weapon wants to be: ready, aimed, carried at a run, reloading, swung. Into wp (model space). */
  private weaponPose(up: number, dt: number): void {
    const H = this.hold, an = this.s.anim, wp = this.wp, rc = this.recoil, spr = this.spr * (1 - up);
    this.center();
    // the anchor is steadier than the shoulders: half of the gait's bob, following the chest
    const cx = _c[0] * 0.6, cy = _c[1], cz = _c[2] * 0.6;
    if (H.kind === 'bat') { this.batPose(cx, cy, cz, dt); return; }
    const bob = Math.sin(this.phase * Math.PI * 4) * 0.012 * this.move * (1 - up * 0.7), swayX = Math.sin(this.phase * Math.PI * 2) * 0.016 * this.move * (1 - up * 0.8);
    let x = lerp(H.ready[0], H.aim[0], up), y = lerp(H.ready[1], H.aim[1], up), z = lerp(H.ready[2], H.aim[2], up);
    let down = H.rest[0] * (1 - up), left = H.rest[1] * (1 - up), cant = H.rest[2] * (1 - up);
    // at a run: held across the chest, or low at the side for hand guns
    if (H.kind === 'long') { x = lerp(x, 0.16, spr); y = lerp(y, -0.24, spr); z = lerp(z, 0.2, spr); down = lerp(down, -0.55, spr); left = lerp(left, 0.95, spr); cant = lerp(cant, 0.25, spr); }
    else { x = lerp(x, 0.2, spr); y = lerp(y, -0.36, spr); z = lerp(z, 0.24, spr); down = lerp(down, 0.35, spr); left = lerp(left, 0.35, spr); }
    if (spr > 0.01) { const sw = Math.sin(this.phase * Math.PI * 2); x += 0.045 * sw * spr; z += 0.03 * sw * spr; left += 0.18 * sw * spr; }
    // switching: down and back up
    if (an.switchP >= 0) { const k = Math.sin(clamp01(an.switchP) * Math.PI); y -= 0.3 * k; z -= 0.1 * k; down += 0.9 * k; }
    if (an.reloading) { const k = smooth(an.reloadP, 0, 0.12) * (1 - smooth(an.reloadP, 0.86, 1)); y = lerp(y, H.kind === 'long' ? -0.12 : -0.1, k); z = lerp(z, H.kind === 'long' ? 0.24 : 0.34, k); x = lerp(x, 0.08, k); down = lerp(down, -0.35, k); left = lerp(left, 0.35, k); cant = lerp(cant, 0.5, k); }
    if (an.healP >= 0 || an.throwP >= 0) { const k = an.throwP >= 0 ? smooth(an.throwP, 0, 0.12) * (1 - smooth(an.throwP, 0.7, 1)) : smooth(an.healP, 0, 0.12) * (1 - smooth(an.healP, 0.88, 1)); x = lerp(x, 0.2, k); y = lerp(y, -0.36, k); z = lerp(z, 0.2, k); down = lerp(down, 0.8, k); left = lerp(left, 0.2, k); }
    // a blow with the gun: butt or fist forward
    if (an.meleeP >= 0) { const q = an.meleeP, a = smooth(q, 0, 0.2) * (1 - smooth(q, 0.3, 0.4)), hit = smooth(q, 0.26, 0.38) * (1 - smooth(q, 0.55, 1)); x += 0.1 * a - 0.12 * hit; y = lerp(y, 0.02, Math.max(a, hit)); z += -0.12 * a + 0.24 * hit; left += 0.4 * a + 1.2 * hit; down -= 0.3 * hit; }
    z -= H.kick[0] * rc; down -= H.kick[1] * rc;
    y += bob; x += swayX;
    // aim direction: the character's facing, pitched by the camera
    const pit = this.pitch * lerp(0.5, 1, up) * (1 - spr);
    qeuler(_q, 0, -pit, 0, 0);
    qrot(_v, 0, _q, 0, -x, y, z);
    wp[0] = cx + _v[0]; wp[1] = cy + _v[1]; wp[2] = cz + _v[2];
    // weapon axes: barrel −Z is the line of aim (+Z of the body): half a turn about Y, then the attitude
    qeuler(_q, 4, down, left, cant);
    qmul(_q, 8, _q, 0, _q, 4);
    _q[12] = 0; _q[13] = 1; _q[14] = 0; _q[15] = 0;
    qmul(wp, 3, _q, 8, _q, 12);
  }

  private batPose(cx: number, cy: number, cz: number, dt: number): void {
    const an = this.s.anim, wp = this.wp, p = this.pose;
    if (an.meleeP >= 0 && !this.swingOn) this.swing++;
    this.swingOn = an.meleeP >= 0;
    void dt;
    track(_k, SWINGS[this.swing % 2], this.swingOn ? an.meleeP : 1);
    if (this.swingOn) {
      const w = smooth(an.meleeP, 0, 0.1) * (1 - smooth(an.meleeP, 0.85, 1));
      p.turn(B.Spine, _k[7] * 0.3 * w, _k[6] * 0.35 * w); p.turn(B.Spine1, _k[7] * 0.35 * w, _k[6] * 0.35 * w); p.turn(B.Spine2, _k[7] * 0.35 * w, _k[6] * 0.3 * w);
      p.turn(B.Neck, 0, -_k[6] * 0.4 * w); p.turn(B.Head, 0, -_k[6] * 0.4 * w);
      this.pose.fk(this.rig, this.pool.bones);
      this.center();
      cx = _c[0]; cy = _c[1]; cz = _c[2];
    }
    const sw = Math.sin(this.phase * Math.PI * 2) * this.move * (this.swingOn ? 0 : 1);
    const g = this.spr * (this.swingOn ? 0 : 1);
    wp[0] = cx - (_k[0] + 0.05 * g + 0.02 * sw); wp[1] = cy + _k[1] - 0.05 * g + 0.012 * Math.sin(this.phase * Math.PI * 4) * this.move; wp[2] = cz + _k[2] + 0.05 * sw * g;
    // the bat's −Z (tip) along the direction, its flat facing the blow
    const dx = -_k[3] - 0.25 * g, dy = _k[4], dz = _k[5] - 0.4 * g;
    qframe(_q, 0, -dx, -dy, -dz, 0.3, 0.2, 1); // columns [Z, X', …]
    // frame [z, x, y] of the weapon: (z,x,z×x=y) → rotate the axes round
    _q[4] = _q[5] = _q[6] = _q[7] = 0.5;
    qmul(wp, 3, _q, 0, _q, 4);
  }

  /** Point on the weapon (its own axes) → model space, into _v at o. */
  private on(o: number, x: number, y: number, z: number): void {
    const wp = this.wp;
    qrot(_v, o, wp, 3, x, y, z);
    _v[o] += wp[0]; _v[o + 1] += wp[1]; _v[o + 2] += wp[2];
  }

  /**
   * Bring a hand to a point with its fingers along (fx, fy, fz) and its palm facing (nx, ny, nz), all in the weapon's
   * axes; `deep` is how far the wrist sits behind the point, `pl` how far the bones of the palm are off it.
   */
  private grab(right: boolean, x: number, y: number, z: number, fx: number, fy: number, fz: number, nx: number, ny: number, nz: number, w: number, px: number, py: number, pz: number, deep = 0.085, pl = 0.028): void {
    const r = this.rig, wp = this.wp, hand = right ? B.RHand : B.LHand, m = (right ? B.RMiddle1 : B.LMiddle1) * 3, J = r.J, h = hand * 3;
    qrot(_v, 0, wp, 3, fx, fy, fz);
    qrot(_v, 3, wp, 3, nx, ny, nz);
    qframe(_q, 0, _v[0], _v[1], _v[2], _v[3], _v[4], _v[5]);
    const s = right ? 3 : 0;
    qframe(_q, 4, J[m] - J[h], J[m + 1] - J[h + 1], J[m + 2] - J[h + 2], r.palm[s], r.palm[s + 1], r.palm[s + 2]);
    _q[4] *= -1; _q[5] *= -1; _q[6] *= -1;
    qmul(_q, 16, _q, 0, _q, 4);
    // unit axes of the frame: fingers and palm normal
    qrot(_v, 6, _q, 0, 1, 0, 0);
    qrot(_v, 9, _q, 0, 0, 1, 0);
    this.on(0, x, y, z);
    this.pose.ik(r, right ? 1 : 0, _v[0] - _v[6] * deep - _v[9] * pl, _v[1] - _v[7] * deep - _v[10] * pl, _v[2] - _v[8] * deep - _v[11] * pl, px, py, pz, w, _q, 16);
  }

  private hands(w: number): void {
    const H = this.hold, an = this.s.anim, g = this.leftGrip, p = this.pose, r = this.rig;
    if (H.kind === 'bat') {
      this.grab(true, 0, 0, 0, 0.85, 0, -0.5, 0, -1, 0, w, -0.8, -0.8, -0.2, 0.08);
      this.grab(false, 0, 0, 0.12, -0.85, 0, -0.5, 0, -1, 0, w, 0.8, -0.8, -0.1, 0.08);
      p.fingers(r, true, 0.7, 1.15, 1.2); p.fingers(r, false, 0.7, 1.15, 1.2);
      return;
    }
    // right hand: round the pistol grip from the right, finger on the trigger
    this.grab(true, 0, -0.004, 0.004, 0, -0.34, -1, -1, 0, 0, w, -0.55, -1, -0.25, 0.078, H.kind === 'pistol' ? 0.026 : 0.022);
    const trig = this.s.anim.fireT < 0.12 ? 1.0 : 0.72;
    p.fingers(r, true, 0.55, trig, 1.25);
    const lw = w * (an.throwP >= 0 || an.healP >= 0 ? 0 : 1);
    if (lw < 0.01) return;
    if (an.reloading) { this.reload(an.reloadP, lw); return; }
    if (this.mag) { this.mag.visible = true; this.mag.position.copy(this.magAt); }
    const carry = this.spr * (1 - Math.max(this.aim, this.hot));
    if (H.kind === 'pistol') {
      // support hand over the firing hand; let go of at a run
      this.grab(false, -0.012, -0.022, -0.02, 0.55, -0.35, -0.75, 1, 0, 0, lw * (1 - carry), 0.5, -1, -0.15);
      p.fingers(r, false, 0.5, 1.0, 1.05, 1 - carry);
    } else {
      this.reachBarrel(g[0], g[1], g[2] + (this.weaponId === 'shotgun' ? this.pump : 0), lw);
      p.fingers(r, false, 0.45, 1.05, 1.1);
    }
  }

  /** Left hand under the handguard; slid back along the barrel when the arm is too short. */
  private reachBarrel(x: number, y: number, z: number, w: number): void {
    const P = this.pose.P, s = B.LArm * 3, l = this.rig.limb[0], max = (l.lu + l.lf) * 0.97 + 0.05;
    for (let i = 0; i < 6; i++) {
      this.on(0, x, y - 0.03, z);
      if (Math.hypot(_v[0] - P[s], _v[1] - P[s + 1], _v[2] - P[s + 2]) < max || z > -0.12) break;
      z += 0.035;
    }
    this.grab(false, x, y + 0.01, z, 0.72, 0.12, -0.62, -0.1, 1, 0, w, 0.55, -1, 0.05, 0.075);
  }

  /** Magazine out, a fresh one from the belt, in, and the bolt. Shotgun shells go in one by one. */
  private reload(q: number, w: number): void {
    const p = this.pose, r = this.rig, P = p.P, id = this.weaponId;
    const beltX = P[0] + 0.17, beltY = P[1] + 0.08, beltZ = P[2] + 0.13;
    const ma = this.magAt, hand = this.hold.kind === 'pistol';
    const mx = this.mag ? ma.x : 0, my = this.mag ? ma.y - (hand ? 0.085 : 0.12) : -0.02, mz = this.mag ? ma.z : -0.12;
    const shell = id === 'shotgun' || id === 'revolver' || id === 'crossbow';
    // weights of the stations: gun → belt → gun → bolt
    let belt: number, bolt = 0, out = 0;
    if (shell) { belt = smooth(q, 0.05, 0.35) * (1 - smooth(q, 0.5, 0.8)); }
    else { belt = smooth(q, 0.2, 0.34) * (1 - smooth(q, 0.44, 0.6)); bolt = smooth(q, 0.7, 0.78) * (1 - smooth(q, 0.9, 1)); out = smooth(q, 0.12, 0.2) * (1 - smooth(q, 0.58, 0.64)); }
    // hand on the magazine (or the loading port), palm up
    this.on(0, mx, my, mz);
    let x = lerp(_v[0], beltX, belt), y = lerp(_v[1], beltY, belt), z = lerp(_v[2], beltZ, belt);
    if (bolt > 0) { this.on(3, hand ? 0 : 0.05, hand ? 0.075 : 0.1, hand ? 0.0 : -0.06 + 0.07 * smooth(q, 0.8, 0.88)); x = lerp(x, _v[3], bolt); y = lerp(y, _v[4], bolt); z = lerp(z, _v[5], bolt); }
    // stay out of the chest on the way down
    z += 0.09 * Math.sin(belt * Math.PI);
    const pull = 1 - smooth(q, 0, 0.1) ;
    if (pull > 0 && !shell) { this.on(3, this.leftGrip[0], this.leftGrip[1] - 0.05, this.leftGrip[2]); x = lerp(x, _v[3], pull); y = lerp(y, _v[4], pull); z = lerp(z, _v[5], pull); }
    p.ik(r, 0, x + 0.03, y - 0.05, z - 0.05, 0.7, -1, -0.1, w);
    p.fingers(r, false, 0.5, 0.9, 0.9);
    if (this.mag && !shell) {
      // the magazine travels in the hand while it is out of the gun
      if (out > 0.02) {
        _t.set(x, y + (hand ? 0.05 : 0.07), z);
        _tq.set(this.wp[3], this.wp[4], this.wp[5], this.wp[6]).invert();
        _t.sub(_t2.set(this.wp[0], this.wp[1], this.wp[2])).applyQuaternion(_tq);
        this.mag.position.lerpVectors(this.magAt, _t, out);
        this.mag.visible = belt < 0.85;
      } else { this.mag.position.copy(this.magAt); this.mag.visible = true; }
    }
  }

  /** The weapon hangs from the right hand (rolls, reviving, climbing). */
  private fromHand(w: number): void {
    const r = this.rig, D = this.pose.D, P = this.pose.P, J = r.J, h = B.RHand * 3, m = B.RMiddle1 * 3, wp = this.wp;
    // hand frame now = D · bind frame; weapon frame from the grip rule of hands(): fingers (0,−.34,−1), palm (−1,0,0)
    qframe(_q, 0, J[m] - J[h], J[m + 1] - J[h + 1], J[m + 2] - J[h + 2], r.palm[3], r.palm[4], r.palm[5]);
    qmul(_q, 4, D, B.RHand * 4, _q, 0);
    if (this.hold.kind === 'bat') qframe(_q, 8, 0.85, 0, -0.5, 0, -1, 0); else qframe(_q, 8, 0, -0.34, -1, -1, 0, 0);
    _q[8] *= -1; _q[9] *= -1; _q[10] *= -1;
    qmul(_q, 12, _q, 4, _q, 8);
    qrot(_v, 6, _q, 4, 1, 0, 0);
    qrot(_v, 9, _q, 4, 0, 1, 0);
    const gx = P[h] + _v[6] * 0.085 + _v[9] * 0.028, gy = P[h + 1] + _v[7] * 0.085 + _v[10] * 0.028, gz = P[h + 2] + _v[8] * 0.085 + _v[11] * 0.028;
    wp[0] = lerp(wp[0], gx, w); wp[1] = lerp(wp[1], gy, w); wp[2] = lerp(wp[2], gz, w);
    qblend(wp, 3, _q, 12, w);
  }

  private flinch(dt: number): void {
    const an = this.s.anim, p = this.pose;
    if (an.hitT < this.lastHit) {
      const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), l = Math.hypot(an.hitDirX, an.hitDirZ) || 1;
      this.hx = (an.hitDirX * c - an.hitDirZ * sn) / l; this.hz = (an.hitDirX * sn + an.hitDirZ * c) / l; this.hv += 5.5;
    }
    this.lastHit = an.hitT;
    this.hv += (-this.hp * 200 - this.hv * 18) * dt;
    this.hp = Math.max(-0.4, Math.min(0.5, this.hp + this.hv * dt));
    if (Math.abs(this.hp) < 0.003) return;
    const x = this.hz * this.hp, y = this.hx * this.hp;
    p.turn(B.Spine1, x * 0.5, y * 0.4, -y * 0.4); p.turn(B.Spine2, x * 0.4, y * 0.5, -y * 0.3); p.turn(B.Head, x * 0.5, 0, -y * 0.5);
  }

  /** One knee down, both hands busy with someone or something on the ground. */
  private kneelPose(): void {
    const w = this.kneel, t = this.t;
    _tmp.reset();
    sample(_tmp, this.ctx.clips.get('fix'), 2.5 - 1.6 * Math.cos(t * 0.95), 1, 0.895, 0, 23); // the working part of the clip, back and forth
    _tmp.fk(this.rig, 23);
    this.pose.mix(_tmp, w, 0, 23);
  }

  /** Down: sitting back on one hand, the other pressed to the side or still firing. */
  private downPose(weapon: WeaponId | null): void {
    const w = this.down, t = this.t, r = this.rig;
    _tmp.reset();
    const br = Math.sin(t * 2.6);
    _tmp.hip[1] = -0.78; _tmp.hip[2] = -0.05;
    _tmp.turn(B.Hips, -0.42, 0.25); _tmp.turn(B.Spine, 0.12 + 0.02 * br, 0, 0.08); _tmp.turn(B.Spine1, 0.12 + 0.02 * br); _tmp.turn(B.Spine2, 0.1); _tmp.turn(B.Neck, 0.1, -0.1); _tmp.turn(B.Head, 0.05 + 0.03 * br, -0.1);
    _tmp.fk(r, this.pool.bones);
    _tmp.ik(r, 2, 0.16, 0.09, 0.62, 0.3, 1, 0.1); _tmp.ik(r, 3, -0.1, 0.09, 0.42, -0.2, 1, 0.2);
    _tmp.ik(r, 0, 0.3, 0.06, -0.32, 0.4, 0.2, -1);
    const P = _tmp.P;
    if (weapon !== 'pistol' && weapon !== 'revolver') _tmp.ik(r, 1, P[B.Spine * 3] + 0.05, P[B.Spine * 3 + 1] + 0.06, P[B.Spine * 3 + 2] + 0.16, -0.8, -0.2, -0.3);
    this.pose.mix(_tmp, w, 0, this.pool.bones);
  }

  private roll(q: number, dx: number, dz: number): void {
    const c = this.ctx.clips.get('roll'), w = smooth(q, 0, 0.08) * (1 - smooth(q, 0.86, 1));
    if (q < 0.1 || !this.rollYaw) this.rollYaw = Math.atan2(-dx, dz) || 1e-4;
    _tmp.reset();
    sample(_tmp, c, lerp(0.06, 0.92, q) * c.dur, 1, 0.895, 0, 23);
    _tmp.hip[0] = _tmp.hip[2] = 0;
    // the whole roll turned into its direction
    const y = this.rollYaw * (1 - smooth(q, 0.7, 1));
    qeuler(_q, 0, 0, y, 0);
    qmul(_q, 4, _q, 0, _tmp.L, 0);
    for (let i = 0; i < 4; i++) _tmp.L[i] = _q[4 + i];
    this.pose.mix(_tmp, w, 0, 23);
  }

  private throwPose(q: number): void {
    // left arm: back behind the ear, over the top, and out (the grenade leaves at 0.42)
    const p = this.pose, w = smooth(q, 0, 0.12) * (1 - smooth(q, 0.68, 1));
    this.center();
    const a = smooth(q, 0.24, 0.42), b = smooth(q, 0.42, 0.62);
    const x = lerp(lerp(0.34, 0.16, a), -0.02, b), y = lerp(lerp(0.2, 0.42, a), -0.25, b), z = lerp(lerp(-0.22, 0.28, a), 0.5, b);
    p.ik(this.rig, 0, _c[0] + x, _c[1] + y, _c[2] + z, 0.9, -0.1 + 0.6 * (1 - a), -0.4, w);
    p.fingers(this.rig, false, 0.6, lerp(1.1, 0.15, smooth(q, 0.4, 0.46)), lerp(1.1, 0.15, smooth(q, 0.4, 0.46)));
    if (!this.grenade?.visible && q < 0.42) { // which one is decided as the arm goes up
      const s = this.s, g = s.throwKind === 'can' && s.cans > 0 ? canAssets() : s.throwKind === 'molotov' && s.molotovs > 0 && molotovAssets ? molotovAssets : grenadeAssets();
      if (!this.grenade) { this.grenade = new THREE.Mesh(g.geometry, g.material); this.grenade.castShadow = true; this.root.add(this.grenade); }
      this.grenade.geometry = g.geometry; this.grenade.material = g.material;
    }
    if (!this.grenade) return;
    this.grenade.visible = q > 0.05 && q < 0.42;
    const P = p.P, h = B.LHand * 3, m = B.LMiddle1 * 3;
    p.fkFingers(this.rig, this.pool.bones, false);
    this.grenade.position.set(P[h] + (P[m] - P[h]) * 1.1, P[h + 1] + (P[m + 1] - P[h + 1]) * 1.1, P[h + 2] + (P[m + 2] - P[h + 2]) * 1.1);
  }

  private healPose(q: number): void {
    // left hand binds the right forearm: over, round, pull tight
    const p = this.pose, P = p.P, w = smooth(q, 0, 0.12) * (1 - smooth(q, 0.88, 1)), f = B.RFore * 3, h = B.RHand * 3, a = q * Math.PI * 7;
    const mx = lerp(P[f], P[h], 0.55), my = lerp(P[f + 1], P[h + 1], 0.55), mz = lerp(P[f + 2], P[h + 2], 0.55);
    p.ik(this.rig, 0, mx + 0.1 + 0.05 * Math.cos(a), my + 0.03 + 0.07 * Math.sin(a), mz + 0.03 + 0.05 * Math.sin(a), 0.8, -0.8, 0, w);
    p.fingers(this.rig, false, 0.7, 0.8, 0.9);
  }

  private wavePose(): void {
    const p = this.pose;
    this.center();
    p.ik(this.rig, 0, _c[0] + 0.3 + 0.08 * Math.sin(this.t * 9), _c[1] + 0.32, _c[2] + 0.16, 0.8, -0.8, 0, 1);
    p.fingers(this.rig, false, 0.1, 0.05, 0.05);
  }

  private climb(q: number): void {
    const p = this.pose, r = this.rig, w = smooth(q, 0, 0.12) * (1 - smooth(q, 0.85, 1));
    p.ik(r, 0, 0.22, lerp(1.6, 0.8, q), 0.34, 0.8, 0, -0.5, w); p.ik(r, 1, -0.22, lerp(1.6, 0.8, q), 0.34, -0.8, 0, -0.5, w);
    p.ik(r, 2, 0.12, 0.55, 0.3, 0.2, 0.3, 1, smooth(q, 0.2, 0.5) * (1 - smooth(q, 0.8, 1)));
  }

  dispose(): void { this.setWeapon(null); super.dispose(); }
}
const _t = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _tq = new THREE.Quaternion();

/** Pull a bone's local rotation towards none by k. */
function damptwist(p: Pose, b: number, k: number): void {
  const L = p.L, i = b * 4;
  _q[40] = _q[41] = _q[42] = 0; _q[43] = 1;
  qblend(L, i, _q, 40, k);
}
