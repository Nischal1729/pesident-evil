import * as THREE from 'three';
import type { Survivor } from '../../sim/actors';
import type { WeaponId } from '../../sim/weapons';
import type { WeaponModels } from '../Characters';
import { canAssets, grenadeAssets, molotovAssets } from '../Grenades';
import { setWeaponTier } from '../weaponTiers';
import type { Body } from './bodies';
import { sample, type Clip } from './clips';
import { GRIPS, type Grip } from './grips';
import { B, Pose, qblend, qeuler, qframe, qmul, qrot } from './rig';
import { SADDLES, cabinPose, saddlePose } from './mounted';
import { audiencePose } from './seated';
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

/** the left hand on slides and bolts: palm against the left side, fingers over the top */
const RACK: Record<'slide' | 'over' | 'left', Grip> = {
  slide: { at: [-0.014, 0.080, -0.022], f: [0.42, 0.62, -0.62], n: [0.85, -0.5, 0.15], deep: 0.082, pl: 0.024, q: [0.1, 0.3, 0.2, 0.75, 0.9, 0.5, 0.8, 0.95, 0.5, 0, 0, 0] },
  over: { at: [-0.022, 0.100, -0.200], f: [0.42, 0.62, -0.62], n: [0.85, -0.5, 0.15], deep: 0.082, pl: 0.026, q: [0.1, 0.3, 0.2, 0.65, 0.75, 0.4, 0.7, 0.8, 0.4, 0, 0, 0] },
  left: { at: [-0.044, 0.088, -0.185], f: [0.42, 0.42, -0.78], n: [0.92, -0.2, 0.3], deep: 0.090, pl: 0.022, q: [0.2, 0.3, 0.3, 0.6, 1.1, 0.6, 0.65, 1.15, 0.7, 0, 0, 0] },
};
/** where the left hand brings single rounds, held between thumb and first finger: the loading gate, the cylinder, the rail */
const LOAD: Record<string, Grip> = {
  shotgun: { at: [0, -0.046, -0.175], f: [0.35, 0.35, -0.87], n: [0.2, 0.9, 0.3], deep: 0.115, pl: 0.022, q: [0.15, 0.25, 0.15, 0.75, 0.5, 0.25, 0.95, 0.7, 0.4, 0.5, 0, 0] },
  revolver: { at: [-0.030, 0.058, -0.075], f: [0.45, 0.4, -0.8], n: [0.9, 0, 0.4], deep: 0.115, pl: 0.026, q: [0.15, 0.25, 0.15, 0.7, 0.5, 0.25, 0.9, 0.7, 0.4, 0.4, 0, 0] },
  crossbow: { at: [-0.012, 0.100, -0.262], f: [0.5, 0.45, -0.74], n: [0.75, -0.62, 0.1], deep: 0.105, pl: 0.030, q: [0.15, 0.25, 0.15, 0.75, 0.55, 0.3, 0.9, 0.75, 0.4, 0.4, 0, 0] },
};

/** The arc gun's battery is modelled in one piece with the body: part it at the foot of the grip and hang it on the empty magazine node. */
const parted = new WeakMap<THREE.BufferGeometry, [THREE.BufferGeometry, THREE.BufferGeometry]>();
function battery(w: THREE.Object3D, mag: THREE.Object3D): void {
  const body = w.getObjectByName('body_mesh') as THREE.Mesh | undefined;
  if (!body?.isMesh || mag.children.length || !body.geometry.index) return;
  let g = parted.get(body.geometry);
  if (!g) {
    const src = body.geometry, p = src.getAttribute('position'), ix = src.index!, a: number[] = [], b: number[] = [];
    w.updateMatrixWorld(true);
    const m = new THREE.Matrix4().copy(w.matrixWorld).invert().multiply(body.matrixWorld), low = (i: number): THREE.Vector3 => _t.fromBufferAttribute(p, i).applyMatrix4(m), foot = (i: number): boolean => { const v = low(i); return v.y < -0.069 && (v.y < -0.0735 || Math.abs(v.x) > 0.0315 || v.z < -0.0495 || v.z > 0.0415); };
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (t.every(foot) ? b : a).push(...t); }
    const part = (list: number[]): THREE.BufferGeometry => { const o = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(src.attributes)) o.setAttribute(k, v); o.setIndex(list); o.computeBoundingSphere(); return o; };
    parted.set(src, g = [part(a), part(b)]);
  }
  const b = new THREE.Mesh(g[1], body.material);
  b.castShadow = body.castShadow; b.receiveShadow = body.receiveShadow;
  w.updateMatrixWorld(true);
  new THREE.Matrix4().copy(mag.matrixWorld).invert().multiply(body.matrixWorld).decompose(b.position, b.quaternion, b.scale);
  body.geometry = g[0];
  mag.add(b);
}

/** A shotgun shell, red with a brass foot. All its points read one spot of the weapon's texture; clones of the weapon's material tint it (no new shader). */
let shellParts: [THREE.BufferGeometry, THREE.Material[]] | null = null;
function shell(src: THREE.Mesh): THREE.Mesh {
  if (!shellParts) {
    const geo = new THREE.CylinderGeometry(0.0098, 0.0098, 0.062, 12, 4).rotateX(-Math.PI / 2), p = geo.getAttribute('position'), n = p.count;
    for (const [k, a] of Object.entries(src.geometry.attributes)) {
      if (k === 'position' || k === 'normal') continue;
      const d = new Float32Array(n * a.itemSize);
      for (let i = 0; i < d.length; i++) d[i] = a.getComponent(0, i % a.itemSize);
      geo.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize));
    }
    // the rearmost ring is the brass foot
    const ix = geo.index!, red: number[] = [], brass: number[] = [];
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; (t.every((v) => p.getZ(v) > 0.0154) ? brass : red).push(...t); }
    geo.setIndex([...red, ...brass]);
    geo.clearGroups(); geo.addGroup(0, red.length, 0); geo.addGroup(red.length, brass.length, 1);
    const base = (Array.isArray(src.material) ? src.material[0] : src.material) as THREE.MeshStandardMaterial, tint = (r: number, g: number, b: number, metal: number, rough: number): THREE.Material => { const m = base.clone(); m.color.setRGB(r, g, b); m.metalness = metal; m.roughness = rough; return m; };
    shellParts = [geo, [tint(0.95, 0.075, 0.06, 0, 0.6), tint(1.6, 1.7, 1.1, 1, 0.5)]];
  }
  return new THREE.Mesh(shellParts[0], shellParts[1]);
}

let cardTex: THREE.CanvasTexture | null = null;
/** A student ID card: blue band, photo, a few lines, a bar code. */
function cardFace(): THREE.CanvasTexture {
  if (cardTex) return cardTex;
  const cv = document.createElement('canvas'); cv.width = 112; cv.height = 176;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, 112, 176); g.fillStyle = '#1f3a78'; g.fillRect(0, 0, 112, 30); g.fillStyle = '#e07a1c'; g.fillRect(0, 30, 112, 5);
  g.fillStyle = '#fff'; g.font = '700 13px Arial'; g.textAlign = 'center'; g.fillText('STUDENT', 56, 20);
  g.fillStyle = '#9fb2c4'; g.fillRect(32, 46, 48, 56); g.fillStyle = '#6d4a33'; g.beginPath(); g.arc(56, 68, 12, 0, 7); g.fill(); g.fillStyle = '#24405f'; g.fillRect(38, 84, 36, 18);
  g.fillStyle = '#333'; for (const [y, w] of [[112, 70], [121, 54], [130, 62]]) g.fillRect(56 - w / 2, y, w, 4);
  for (let x = 20; x < 92; x += 4) g.fillRect(x, 146, x % 3 ? 2 : 1, 18);
  cardTex = new THREE.CanvasTexture(cv); cardTex.colorSpace = THREE.SRGBColorSpace;
  return cardTex;
}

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
  /** holding out an ID card */
  private show = 0;
  private card: THREE.Mesh | null = null;
  private down = 0;
  private rollYaw = 0;
  private swing = 0;
  private swingOn = false;
  private weapon: THREE.Object3D | null = null;
  private weaponId: WeaponId | null = null;
  private hold: Hold = HOLDS.pistol;
  private leftGrip = new Float32Array(3);
  /** how the hands close round this weapon (null: a weapon the table doesn't know) */
  private gr: Grip | null = null; private gl: Grip | null = null;
  /** the index finger: 0 along the frame, 1 on the trigger, a little more as it pulls */
  private trig = 0; private idx = new Float32Array(4);
  private mag: THREE.Object3D | null = null;
  private magAt = new THREE.Vector3();
  private slide: THREE.Object3D | null = null;
  private slideZ = 0;
  /** reload: hand on the magazine, the way the magazine comes out, how far the hand slid down the fore-end, bolt pulled, weight, last progress */
  private gm: Grip | null = null;
  private draw = [0, -0.13, 0];
  private slip = 0;
  private rack = 0;
  private ld = 0;
  private loadP = 0;
  private round: THREE.Mesh | null = null;
  private arrow: THREE.Object3D | null = null;
  private roundAt = new THREE.Vector3();
  private wrist = [0, 0, 0];
  private st = [new Float32Array(23), new Float32Array(23)];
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
    this.mag = this.slide = this.round = this.arrow = null;
    this.weaponId = id;
    if (!id) return;
    const w = this.weapons.create(id, tier);
    this.weapon = w;
    this.hold = HOLDS[id] ?? HOLDS.rifle;
    const G = GRIPS[id], who = this.body.female ? 1 : 0;
    this.gr = G?.r[who] ?? null; this.gl = G?.l[who] ?? null; this.gm = G?.m?.[who] ?? LOAD[id] ?? null;
    this.muzzle = this.weapons.muzzleOf(w);
    this.holder.add(w);
    const g = w.getObjectByName('leftHandGrip');
    if (g) { w.updateMatrixWorld(true); w.worldToLocal(g.getWorldPosition(_t)); this.leftGrip.set([_t.x, _t.y, _t.z]); }
    else this.leftGrip.set([0, 0.03, this.hold.kind === 'pistol' ? -0.01 : -0.3]);
    const m = w.getObjectByName('magazine');
    if (m && this.hold.kind !== 'bat') { this.mag = m; this.magAt.copy(m.position); }
    if (id === 'arcgun' && m) battery(w, m);
    this.makeRound(w, id);
    this.arrow = w.getObjectByName('arrow') ?? null;
    this.draw = id === 'pistol' ? [0, -0.13, 0.042] : id === 'lmg' ? [-0.04, -0.13, 0] : id === 'arcgun' ? [0, -0.05, 0] : id === 'smg' ? [0, -0.16, 0] : [0, -0.15, -0.03];
    this.slip = 0;
    this.slide = w.getObjectByName('slide') ?? w.getObjectByName('bolt') ?? null;
    this.slideZ = this.slide?.position.z ?? 0;
  }

  update(dt: number, alpha: number, camPos: THREE.Vector3, near: number): void {
    this.place(alpha, camPos, dt);
    this.t += dt;
    this.pending += dt;
    const an = this.s.anim;
    this.flash = 0;
    if (an.dead) {
      if (!this.doll) {
        if (this.weapon && this.holder.visible) this.letGo(); // (animate() takes it away)
        this.animate(1 / 60);
        const l = Math.hypot(an.hitDirX, an.hitDirZ) || 1;
        this.collapse(an.hitDirX / l, an.hitDirZ / l, 1);
        this.setWeapon(null);
        if (this.grenade) this.grenade.visible = false;
      }
      this.tumble(dt);
      this.write();
      return;
    }
    this.getUp();
    this.frame++;
    const had = this.holder.visible && !!this.weapon;
    if (this.dist < near * 1.5 || this.frame % 2 === 0) { this.animate(this.pending); this.pending = 0; }
    this.write();
    if (an.downed) { if (had && !this.holder.visible) this.letGo(); } else if (this.laid) { this.ctx.physics?.dropped.take(`gun:${this.s.id}`); this.laid = false; }
    if (this.shed) { // the hand with the empty magazine is at the belt: let go of it there
      this.shed = false;
      if (this.mag && this.dist < 25) this.ctx.physics?.dropped.add(`mag:${this.weaponId}:${this.tier}`, `mag:${this.s.id}`, this.mag, 0.35, this.mvx * 0.8 + (Math.random() - 0.5) * 0.5, -0.5, this.mvz * 0.8 + (Math.random() - 0.5) * 0.5, 30);
    }
  }

  /** The weapon falls from the hands. */
  private letGo(): void {
    if (!this.weapon || this.dist > 40) return;
    // away from the body, forward and to the right, or it would end up under the legs
    const f = this.yaw, sx = Math.sin(f), cz = Math.cos(f), out = 0.9 + Math.random() * 0.5, side = 1.3 + Math.random() * 0.5;
    this.ctx.physics?.dropped.add(`gun:${this.weaponId}:${this.tier}`, `gun:${this.s.id}`, this.weapon, this.hold.kind === 'pistol' ? 0.9 : 3.4, this.mvx * 0.7 + sx * out - cz * side, 0.8, this.mvz * 0.7 + cz * out + sx * side, 45);
    this.laid = true;
  }
  /** its weapon lies on the floor; the empty magazine is to be let go of; it was, in this reload */
  private laid = false; private shed = false; private emptied = false;

  /** People in the lounge: on a chair, on the phone, asleep. `act` is the name of a clip; `lie` is the end of the fall, breathing. */
  private settled(act: string, bind: number, n: number): void {
    const p = this.pose, r = this.rig, c = this.ctx.clips.map.get(act === 'lie' ? 'collapse' : act); // (the movements for scenes come a moment after the start)
    if (!c) return;
    p.reset();
    sample(p, c, act === 'lie' ? c.dur - 0.01 : this.t + (this.s.look.seed * 1.37) % 7, 1, bind);
    if (act === 'lie') { const b = Math.sin(this.t * 1.25 + this.s.look.seed) * 0.022; p.turn(B.Spine1, b, 0, 0); p.turn(B.Spine2, -b * 0.6, 0, 0); }
    p.fk(r, n);
    if (n > 23) { p.fkFingers(r, n, false); p.fkFingers(r, n, true); }
  }

  /** somebody brought along who has sat down (a civilian who "aims", encore.ts) */
  private sit = 0;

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
    this.trig = damp(this.trig, an.aiming || an.fireT < 0.6 ? 1 : 0, 18, dt);
    this.ld = damp(this.ld, an.reloading ? 1 : 0, 13, dt);
    this.air = damp(this.air, an.airborne ? 1 : 0, an.airborne ? 14 : 9, dt);
    this.kneel = damp(this.kneel, (an.reviving || (s as { useId?: string }).useId) && !an.show ? 1 : 0, 7, dt);
    this.show = damp(this.show, an.show ? 1 : 0, 9, dt);
    this.down = damp(this.down, an.downed ? 1 : 0, 6, dt);

    if (an.mount) { this.ride(an.mount, up, dt); return; } this.behind = false;
    this.twist = 0; this.oneHand = false;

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
    if (an.tumbleP >= 0) { this.fallPose(an.tumbleP); free = 1; }
    if (s.mantle) free = 1;
    if (H.kind !== 'bat' && an.meleeP >= 0) free = 0;
    if (n > 23) { this.pose.fingers(r, true, 0.45, 0.7, 0.95); this.pose.fingers(r, false, 0.4, 0.75, 0.9); }
    this.fk();
    // standing with a weapon: weight low, left foot ahead
    const stance = armed * (1 - this.move) * (1 - this.air) * (1 - this.kneel) * (1 - this.down) * (an.dodgeP >= 0 || s.mantle ? 0 : 1) * (0.55 + 0.45 * up);
    if (stance > 0.02) this.stand(stance);
    if (this.land > 0.02 && !an.airborne && this.kneel < 0.1 && this.down < 0.1) this.plant(this.land * 0.13);
    if (!an.airborne && !s.mantle && an.dodgeP < 0 && this.kneel < 0.1 && this.down < 0.1) this.footing(dt);
    this.leans = 0.55 * (1 - up) * (1 - this.down);

    // ---- arms
    this.loose = damp(this.loose, free > 0.5 ? 1 : 0, 14, dt);
    this.holder.visible = !!this.weapon && !(an.downed && H.kind === 'long' && this.down > 0.6);
    if (this.weapon) {
      if (this.slide) { // slides and bolts cycle with the shot; the shotgun is pumped after it
        const f = an.fireT, pump = this.weaponId === 'shotgun' ? 0.1 * smooth(f, 0.16, 0.3) * (1 - smooth(f, 0.36, 0.5)) : 0.035 * (1 - smooth(f, 0.02, 0.09));
        this.pump = pump;
        this.slide.position.z = this.slideZ + pump + this.rack;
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
    if (this.show > 0.02) this.showPose(this.show); else if (this.card) this.card.visible = false;
    if (s.mantle) this.climb(s.mantle.t);
    if (n > 23) { p.fkFingers(r, n, false); p.fkFingers(r, n, true); if (this.round?.visible) this.pinch(); }
    if (civil && !an.dead && this.speed < 0.25 && s.look?.act) this.settled(s.look.act, bind, n);
    this.sit = damp(this.sit, civil && an.aiming ? 1 : 0, 9, dt);
    if (this.sit > 0.5) { p.reset(); audiencePose(p, r, this.t, 0.37, 0.3, 0.5, 0, 0); if (n > 23) { p.fkFingers(r, n, false); p.fkFingers(r, n, true); } }
    if (this.arrow) this.arrow.visible = an.reloading ? an.reloadP > 0.88 : (s.weapons?.[s.current]?.mag ?? 1) > 0; // shot away until the next bolt lies on the rail
  }

  /** on a two-wheeler: the left foot is on the road, the arm comes up to shoot, how far the upper body is turned, one hand on the gun */
  private foot = 1; private arm = 0; private twist = 0; private oneHand = false; private over = 0; private behind = false; private fwd = 0.2; private glance = 0;
  private ride(mt: NonNullable<Survivor['anim']['mount']>, up: number, dt: number): void {
    const s = this.s, an = s.anim, m = mt.m, p = this.pose, r = this.rig, n = this.pool.bones, S = SADDLES[m.spec.prop], k = this.scale, driver = mt.seat === 0;
    const want = wrap(s.aimYaw - m.yaw), shows = !!this.weapon && (!driver || an.aiming || an.fireT < 0.9 || an.reloading);
    const car = m.spec.body;
    this.foot = damp(this.foot, driver && m.speed < 1.1 && m.air < 0.1 ? 1 : 0, 9, dt);
    this.arm = damp(this.arm, shows ? 1 : 0, 12, dt);
    this.twist = damp(this.twist, Math.max(-2.1, Math.min(2.1, want)) * Math.max(up, driver ? 0 : 0.5), 14, dt);
    this.glance = damp(this.glance, Math.max(-0.8, Math.min(0.8, want)) * 0.45 - m.steer * 0.25 - m.lean * 0.25, 7, dt);
    this.fwd = damp(this.fwd, (driver ? 0.34 + S.bend : 0.14) + m.brake * 0.12 - m.throttle * 0.05 + Math.min(0.14, m.speed * 0.012) + (driver ? m.spec.tuck * clamp01((m.speed - 12) / 14) * (0.4 + 0.6 * m.throttle) * (1 - this.arm) : 0), 5, dt);
    // behind: what is ahead is shot at over the driver's shoulder, and at rest the gun lies across the chest, not in their back
    this.behind = !driver; this.over = driver || car ? 0 : damp(this.over, up * (1 - smooth(Math.abs(want), want > 0 ? 1.2 : 0.6, want > 0 ? 1.7 : 1.2)), 10, dt);
    if (car) cabinPose(p, r, m, k, { seat: mt.seat, on: mt.on, twist: Math.max(-1.15, Math.min(1.15, this.twist)), look: this.twist * 0.6 * up + this.glance * (1 - up), t: this.t, fwd: (driver ? S.bend : m.spec.prop === 'car' ? -0.55 : -0.2) + m.brake * 0.1 - m.throttle * 0.04 + this.arm * 0.12 });
    else saddlePose(p, r, m, k, { seat: mt.seat ? 1 : 0, on: mt.on, down: this.foot, twist: Math.max(-1.15, Math.min(1.15, this.twist)), look: this.twist * (1 - 0.4) * up + this.glance * (1 - up), t: this.t, fwd: this.fwd, over: this.over });
    this.hitT0(dt);
    this.loose = 0;
    const wp = this.wp, on = clamp01((mt.on - 0.3) / 0.7);
    if (driver) {
      // hands on the bars, which turn with the fork
      const a = (-m.steer * (S.ratio ?? 1)) / 2, sn = Math.sin(a), H = S.hinge, sx = S.x ?? 0, q = [S.axis[0] * sn, S.axis[1] * sn, S.axis[2] * sn, Math.cos(a)];
      for (let i = 0; i < 4; i++) wp[3 + i] = q[i];
      qrot(_v, 0, wp, 3, H[0], H[1], H[2]);
      for (let i = 0; i < 3; i++) wp[i] = (H[i] - _v[i]) / k;
      const [gx, gy, gz] = S.grip;
      this.grab(false, (sx + gx) / k, gy / k, gz / k, -0.12, -0.42, 0.9, 0.05, -0.9, -0.43, on, 0.75, -0.65, -0.35, 0.085, 0.034);
      const right = on * (1 - this.arm);
      if (right > 0.01) this.grab(true, (sx - gx) / k, gy / k, gz / k, 0.12, -0.42, 0.9, -0.05, -0.9, -0.43, right, -0.75, -0.65, -0.35, 0.085, 0.034);
      if (n > 23) { p.fingers(r, false, 0.55, 0.75, 1.25); p.fingers(r, true, 0.55, 0.85, 1.25); }
    }
    this.oneHand = driver;
    this.holder.visible = !!this.weapon && this.arm > 0.25 && !(this.hold.kind === 'bat' && driver);
    if (this.weapon && this.holder.visible) {
      if (this.slide) this.slide.position.z = this.slideZ + 0.035 * (1 - smooth(an.fireT, 0.02, 0.09));
      this.weaponPose(up, dt);
      if (driver) {
        const g = this.gr, side = this.twist;
        if (g) { this.take(true, g, this.arm, -0.55 - 0.3 * Math.sin(side), -1, -0.25 + 0.4 * Math.abs(Math.sin(side))); p.hand(r, true, g.q); }
      } else this.hands(1);
      this.holder.position.set(wp[0], wp[1], wp[2]); this.holder.quaternion.set(wp[3], wp[4], wp[5], wp[6]);
    } else if (!driver && car) { // hands on the knees
      const P = p.P, K = [B.LLeg, B.RLeg];
      for (const i of [0, 1]) p.ik(r, i, P[K[i] * 3] * 0.97, P[K[i] * 3 + 1] + 0.1, P[K[i] * 3 + 2] - 0.1, i ? -0.9 : 0.9, -0.5, -0.5, on);
    } else if (!driver) { // holds on to the one in front
      p.ik(r, 0, 0.2, p.P[B.Spine1 * 3 + 1] - 0.06, p.P[B.Spine1 * 3 + 2] + 0.36, 0.9, -0.5, -0.3); p.ik(r, 1, -0.2, p.P[B.Spine1 * 3 + 1] - 0.06, p.P[B.Spine1 * 3 + 2] + 0.36, -0.9, -0.5, -0.3);
    }
    if (n > 23) { p.fkFingers(r, n, false); p.fkFingers(r, n, true); }
    if (this.grenade) this.grenade.visible = false; if (this.card) this.card.visible = false; if (this.round) this.round.visible = false;
  }
  private hitT0(_dt: number): void { /* (a blow shows in the machine's own lurch) */ }

  /** Thrown off: over the shoulder, flat on the ground, back up on hands and knees. */
  private fallPose(q: number): void {
    if (q < 0.55) this.roll(0.05 + (q / 0.55) * 0.8, 0, 1);
    const w = smooth(q, 0.36, 0.55) * (1 - smooth(q, 0.74, 0.98)); if (w < 0.01) return;
    const d = this.down; this.down = w; this.downPose(null); this.down = d;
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
    const H = this.hold, an = this.s.anim, wp = this.wp, rc = this.recoil, spr = (this.behind ? 1 : this.spr) * (1 - up);
    this.center();
    // the anchor is steadier than the shoulders: half of the gait's bob, following the chest
    const cx = _c[0] * 0.6, cy = _c[1], cz = _c[2] * 0.6;
    if (H.kind === 'bat') { this.batPose(cx, cy, cz, dt); return; }
    const bob = Math.sin(this.phase * Math.PI * 4) * 0.012 * this.move * (1 - up * 0.7), swayX = Math.sin(this.phase * Math.PI * 2) * 0.016 * this.move * (1 - up * 0.8);
    let x = lerp(H.ready[0], H.aim[0], up), y = lerp(H.ready[1], H.aim[1], up), z = lerp(H.ready[2], H.aim[2], up);
    if (H.kind === 'long' && this.body.female) z -= this.weaponId === 'shotgun' ? 0.055 : 0.035; // shorter arms
    let down = H.rest[0] * (1 - up), left = H.rest[1] * (1 - up), cant = H.rest[2] * (1 - up);
    if (this.oneHand) { x = lerp(0.24, 0.17, up); y = lerp(-0.34, 0.03, up); z = lerp(0.12, H.kind === 'long' ? 0.42 : 0.5, up); down = 1.1 * (1 - up); left = 0; cant = 0.12; }
    // at a run: held across the chest, or low at the side for hand guns
    if (H.kind === 'long') { x = lerp(x, 0.16, spr); y = lerp(y, -0.24, spr); z = lerp(z, 0.2, spr); down = lerp(down, -0.55, spr); left = lerp(left, 0.95, spr); cant = lerp(cant, 0.25, spr); }
    else { x = lerp(x, 0.2, spr); y = lerp(y, -0.36, spr); z = lerp(z, 0.24, spr); down = lerp(down, 0.35, spr); left = lerp(left, 0.35, spr); }
    if (this.behind) { left += 0.5 * spr; z -= 0.1 * spr; x += 0.1 * this.over; y += 0.11 * this.over; }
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
    qeuler(_q, 0, -pit, this.twist * up, 0);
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
    const X = _v[0] - _v[6] * deep - _v[9] * pl, Y = _v[1] - _v[7] * deep - _v[10] * pl, Z = _v[2] - _v[8] * deep - _v[11] * pl;
    this.wrist[0] = X; this.wrist[1] = Y; this.wrist[2] = Z;
    if (!right) this.lean(X, Y, Z, w);
    this.pose.ik(r, right ? 1 : 0, X, Y, Z, px, py, pz, w, _q, 16);
  }

  /** The left shoulder comes forward when the wrist has to be further away than the arm is long. */
  private lean(x: number, y: number, z: number, w: number): void {
    const P = this.pose.P, s = B.LArm * 3, l = this.rig.limb[0], far = Math.hypot(x - P[s], y - P[s + 1], z - P[s + 2]) - (l.lu + l.lf) * 0.985;
    if (far > 0) this.pose.shoulder(B.LShoulder, B.LArm, x, y, z, Math.min(0.42, far * 7) * w);
  }

  /** A hand on its place on the weapon, `dz` further along the barrel, closed as grips.ts says. */
  private take(right: boolean, g: Grip, w: number, px: number, py: number, pz: number, dz = 0): void {
    this.grab(right, g.at[0], g.at[1], g.at[2] + dz, g.f[0], g.f[1], g.f[2], g.n[0], g.n[1], g.n[2], w, px, py, pz, g.deep, g.pl);
  }

  private hands(w: number): void {
    const H = this.hold, an = this.s.anim, g = this.leftGrip, p = this.pose, r = this.rig;
    if (H.kind === 'bat') {
      if (this.gr && this.gl) { this.take(true, this.gr, w, -0.8, -0.8, -0.2); this.take(false, this.gl, w, 0.8, -0.8, -0.1); p.hand(r, true, this.gr.q); p.hand(r, false, this.gl.q); return; }
      this.grab(true, 0, 0, 0, 0.85, 0, -0.5, 0, -1, 0, w, -0.8, -0.8, -0.2, 0.08);
      this.grab(false, 0, 0, 0.12, -0.85, 0, -0.5, 0, -1, 0, w, 0.8, -0.8, -0.1, 0.08);
      p.fingers(r, true, 0.7, 1.15, 1.2); p.fingers(r, false, 0.7, 1.15, 1.2);
      return;
    }
    // right hand: round the pistol grip from the right, finger on the trigger
    const pull = an.fireT < 0.12 ? 1 : 0;
    if (this.gr) {
      this.take(true, this.gr, w, -0.55, -1, -0.25);
      const on = this.gr.on, off = this.gr.off, t = Math.min(1, this.trig);
      if (on && off) { for (let k = 0; k < 4; k++) this.idx[k] = off[k] + (on[k] - off[k]) * t; this.idx[1] += 0.10 * pull; p.hand(r, true, this.gr.q, 1, this.idx, 1); } else p.hand(r, true, this.gr.q);
    } else {
      this.grab(true, 0, -0.004, 0.004, 0, -0.34, -1, -1, 0, 0, w, -0.55, -1, -0.25, 0.078, H.kind === 'pistol' ? 0.026 : 0.022);
      p.fingers(r, true, 0.55, pull ? 1.0 : 0.72, 1.25);
    }
    const lw = w * (an.throwP >= 0 || an.healP >= 0 ? 0 : 1);
    if (lw < 0.01) return;
    if (an.reloading || (this.ld > 0.03 && !this.mag && this.round)) { if (an.reloading) this.loadP = an.reloadP; this.reload(an.reloading ? an.reloadP : this.loadP, lw); return; }
    this.rack = 0;
    if (this.round) this.round.visible = false;
    if (this.mag) { this.mag.visible = true; this.mag.position.copy(this.magAt); }
    const carry = this.spr * (1 - Math.max(this.aim, this.hot));
    if (H.kind === 'pistol') {
      // support hand over the firing hand; let go of at a run
      if (this.gl) { this.take(false, this.gl, lw * (1 - carry), 0.5, -1, -0.15); p.hand(r, false, this.gl.q, 1 - carry); }
      else { this.grab(false, -0.012, -0.022, -0.02, 0.55, -0.35, -0.75, 1, 0, 0, lw * (1 - carry), 0.5, -1, -0.15); p.fingers(r, false, 0.5, 1.0, 1.05, 1 - carry); }
    } else {
      this.reachBarrel(g[0], g[1], g[2] + (this.weaponId === 'shotgun' ? this.pump : 0), lw);
      if (this.gl) p.hand(r, false, this.gl.q); else p.fingers(r, false, 0.45, 1.05, 1.1);
    }
  }

  /** Left hand under the handguard; slid back along the barrel when the arm is too short. */
  private reachBarrel(x: number, y: number, z: number, w: number): void {
    const P = this.pose.P, s = B.LArm * 3, l = this.rig.limb[0], g = this.gl, max = (l.lu + l.lf) * (g ? 0.985 : 0.97) + (g ? 0 : 0.05);
    const from = this.leftGrip[2], gx = g ? g.at[0] - g.f[0] * g.deep - g.n[0] * g.pl : x, gy = g ? g.at[1] - g.f[1] * g.deep - g.n[1] * g.pl : y - 0.03, gz = g ? g.at[2] - g.f[2] * g.deep - g.n[2] * g.pl - from : 0; // where the wrist has to be
    if (g) { // too far: first the shoulder comes forward, then the hand slides back
      this.on(0, gx, gy, gz + z);
      this.lean(_v[0], _v[1], _v[2], w);
    }
    for (let i = 0; i < 20; i++) {
      this.on(0, gx, gy, gz + z);
      if (Math.hypot(_v[0] - P[s], _v[1] - P[s + 1], _v[2] - P[s + 2]) < max || z > -0.12) break;
      z += 0.01;
    }
    this.slip = z - from;
    if (g) { this.take(false, g, w, 0.55, -1, 0.05, this.slip); return; }
    this.grab(false, x, y + 0.01, z, 0.72, 0.12, -0.62, -0.1, 1, 0, w, 0.55, -1, 0.05, 0.075);
  }

  /** A place for the left hand, in the weapon's axes: point, fingers, palm, wrist distances, bends. */
  private spot(o: Float32Array, g: Grip, dx = 0, dy = 0, dz = 0): Float32Array {
    for (let k = 0; k < 3; k++) { o[k] = g.at[k]; o[3 + k] = g.f[k]; o[6 + k] = g.n[k]; }
    o[0] += dx; o[1] += dy; o[2] += dz; o[9] = g.deep; o[10] = g.pl;
    for (let k = 0; k < 12; k++) o[11 + k] = g.q[k] ?? 0;
    return o;
  }

  /**
   * The left hand's work in a reload. The simulation's cues: magazine out at 0.3, in at 0.7 (sounds); weapons that take single rounds run once per
   * round. The hand goes from the fore-end to the magazine, draws it, swaps it at the belt, pushes the fresh one in, works the bolt and returns.
   */
  private reload(q: number, w: number): void {
    const p = this.pose, r = this.rig, P = p.P, wp = this.wp, M = this.gm, [A, S] = this.st, id = this.weaponId, h = B.LHand * 3;
    if (!M || !this.gl) return;
    const single = id === 'shotgun' || id === 'revolver' || id === 'crossbow', ax = this.draw;
    const belt = single ? smooth(q, 0.02, 0.36) * (1 - smooth(q, 0.48, 0.84)) : smooth(q, 0.34, 0.46) * (1 - smooth(q, 0.5, 0.62));
    const out = single ? 0 : smooth(q, 0.27, 0.35) * (1 - smooth(q, 0.62, 0.7));
    // where the hand is with the weapon as it stands: on the magazine, along its way out, or at the belt
    this.spot(S, M, ax[0] * out, ax[1] * out, ax[2] * out);
    if (belt > 0) {
      _tq.set(wp[3], wp[4], wp[5], wp[6]).invert();
      _t.set(P[0] + 0.17 - wp[0], P[1] + 0.08 - wp[1], P[2] + 0.13 + 0.09 * Math.sin(belt * Math.PI) - wp[2]).applyQuaternion(_tq); // (not through the chest)
      S[0] = lerp(S[0], _t.x, belt); S[1] = lerp(S[1], _t.y, belt); S[2] = lerp(S[2], _t.z, belt);
    }
    const mx = S[0] - M.at[0], my = S[1] - M.at[1], mz = S[2] - M.at[2]; // how far the magazine has come with it
    // the bolt or slide: hand over the top, back and let go
    this.rack = 0;
    const K = single || id === 'arcgun' ? 0 : smooth(q, 0.74, 0.82) * (1 - smooth(q, 0.92, 1));
    if (K > 0) {
      this.rack = 0.055 * smooth(q, 0.82, 0.87) * (1 - smooth(q, 0.885, 0.9));
      this.spot(A, this.hold.kind === 'pistol' ? RACK.slide : id === 'rifle' ? RACK.left : RACK.over, 0, 0, this.rack);
      for (let k = 0; k < 23; k++) S[k] = lerp(S[k], A[k], K);
    }
    // from and to the fore-end
    const home = single ? 1 - this.ld : 1 - smooth(q, 0, 0.14) + smooth(q, 0.92, 1);
    if (home > 0) { this.spot(A, this.gl, 0, 0, this.slip); for (let k = 0; k < 23; k++) S[k] = lerp(S[k], A[k], home); }
    const hi = Math.max(K, id === 'crossbow' ? 1 - belt : 0) * (1 - Math.max(0, home)); // elbow out when the hand works on top of the weapon
    this.grab(false, S[0], S[1], S[2], S[3], S[4], S[5], S[6], S[7], S[8], w, 0.55 + 0.75 * hi, -1 + 0.7 * hi, -0.08, S[9], S[10]);
    p.hand(r, false, S.subarray(11, 23), w);
    // what the hand carries goes with the wrist as it really came to be (arms are not always long enough)
    _tq.set(wp[3], wp[4], wp[5], wp[6]).invert();
    _t.set(P[h] - this.wrist[0], P[h + 1] - this.wrist[1], P[h + 2] - this.wrist[2]).applyQuaternion(_tq);
    if (this.mag) {
      if (out + belt > 0.001) this.mag.position.set(this.magAt.x + mx + _t.x, this.magAt.y + my + _t.y, this.magAt.z + mz + _t.z); else this.mag.position.copy(this.magAt);
      this.mag.visible = belt < 0.97;
      if (q < 0.3) this.emptied = false; else if (!this.mag.visible && !this.emptied) { this.emptied = true; this.shed = true; }
    }
    if (this.round) this.round.visible = single && this.ld > 0.5 && q > 0.4 && q < 0.88;
  }

  /** What the left hand brings to a weapon without a magazine: a shell, six rounds in a loader, a bolt; made of the weapon's own parts and material. */
  private makeRound(w: THREE.Object3D, id: WeaponId): void {
    const src = w.getObjectByName(id === 'shotgun' ? 'slide_mesh' : id === 'revolver' ? 'cylinder_mesh' : id === 'crossbow' ? 'arrow_mesh' : '-') as THREE.Mesh | undefined;
    if (!src?.isMesh) return;
    let m: THREE.Mesh;
    if (id === 'shotgun') { m = shell(src); this.roundAt.set(0, -0.004, -0.018); }
    else { // about its own middle, at its size on the weapon
      m = new THREE.Mesh(src.geometry, src.material);
      w.updateMatrixWorld(true);
      new THREE.Matrix4().copy(w.matrixWorld).invert().multiply(src.matrixWorld).decompose(m.position, m.quaternion, m.scale);
      if (id === 'revolver') m.scale.multiplyScalar(0.8);
      src.geometry.computeBoundingBox();
      this.roundAt.copy(src.geometry.boundingBox!.getCenter(_t)).multiply(m.scale).applyQuaternion(m.quaternion).negate();
    }
    m.visible = false;
    w.add(m);
    this.round = m;
  }

  /** The round sits between the tips of the left thumb and first finger. */
  private pinch(): void {
    const P = this.pose.P, wp = this.wp;
    _t.set(0, 0, 0);
    for (const [a, b] of [[B.LThumb2, B.LThumb3], [B.LIndex2, B.LIndex3]]) {
      const x = P[b * 3] - P[a * 3], y = P[b * 3 + 1] - P[a * 3 + 1], z = P[b * 3 + 2] - P[a * 3 + 2], k = 0.020 / (Math.hypot(x, y, z) || 1);
      _t.x += (P[b * 3] + x * k) / 2; _t.y += (P[b * 3 + 1] + y * k) / 2; _t.z += (P[b * 3 + 2] + z * k) / 2;
    }
    _tq.set(wp[3], wp[4], wp[5], wp[6]).invert();
    this.round!.position.set(_t.x - wp[0], _t.y - wp[1], _t.z - wp[2]).applyQuaternion(_tq).add(this.roundAt);
  }

  /** The weapon hangs from the right hand (rolls, reviving, climbing). */
  private fromHand(w: number): void {
    const r = this.rig, D = this.pose.D, P = this.pose.P, J = r.J, h = B.RHand * 3, m = B.RMiddle1 * 3, wp = this.wp;
    // hand frame now = D · bind frame; weapon frame from the grip of hands()
    const g = this.gr;
    qframe(_q, 0, J[m] - J[h], J[m + 1] - J[h + 1], J[m + 2] - J[h + 2], r.palm[3], r.palm[4], r.palm[5]);
    qmul(_q, 4, D, B.RHand * 4, _q, 0);
    if (g) qframe(_q, 8, g.f[0], g.f[1], g.f[2], g.n[0], g.n[1], g.n[2]); else if (this.hold.kind === 'bat') qframe(_q, 8, 0.85, 0, -0.5, 0, -1, 0); else qframe(_q, 8, 0, -0.34, -1, -1, 0, 0);
    _q[8] *= -1; _q[9] *= -1; _q[10] *= -1;
    qmul(_q, 12, _q, 4, _q, 8);
    qrot(_v, 6, _q, 4, 1, 0, 0);
    qrot(_v, 9, _q, 4, 0, 1, 0);
    const dp = g?.deep ?? 0.085, pl = g?.pl ?? 0.028;
    if (g) { qrot(_v, 0, _q, 12, g.at[0], g.at[1], g.at[2]); this.pose.hand(r, true, g.q, w); } else _v[0] = _v[1] = _v[2] = 0;
    const gx = P[h] + _v[6] * dp + _v[9] * pl - _v[0], gy = P[h + 1] + _v[7] * dp + _v[10] * pl - _v[1], gz = P[h + 2] + _v[8] * dp + _v[11] * pl - _v[2];
    wp[0] = lerp(wp[0], gx, w); wp[1] = lerp(wp[1], gy, w); wp[2] = lerp(wp[2], gz, w);
    qblend(wp, 3, _q, 12, w);
  }

  private flinch(dt: number): void {
    const an = this.s.anim, p = this.pose;
    if (an.hitT < this.lastHit) {
      const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), l = Math.hypot(an.hitDirX, an.hitDirZ) || 1;
      this.hx = (an.hitDirX * c - an.hitDirZ * sn) / l; this.hz = (an.hitDirX * sn + an.hitDirZ * c) / l; this.hv += 5.5;
      this.face?.flash('pain', 0.9, 0.35);
    }
    this.lastHit = an.hitT;
    const f = this.face;
    if (f) { // not while the cheek is on the stock; out of breath after a run
      const runs = an.speed > 5 || an.downed;
      f.free = (1 - Math.max(this.aim, this.hot)) * (1 - this.down) * (1 - this.spr * 0.6) * (an.reloading || an.dodgeP >= 0 || an.mount ? 0.15 : 1);
      f.effort = damp(f.effort, runs ? 1 : 0, runs ? 0.35 : 0.14, dt);
    }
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

  /** The left hand holds the card up at arm's length. */
  private showPose(w: number): void {
    const p = this.pose, P = p.P, h = B.LHand * 3, m = B.LMiddle1 * 3;
    this.center();
    p.ik(this.rig, 0, _c[0] + 0.16, _c[1] + 0.12 + 0.006 * Math.sin(this.t * 5), _c[2] + 0.5, 0.7, -1, -0.2, w);
    p.fingers(this.rig, false, 0.75, 0.6, 0.5);
    p.fkFingers(this.rig, this.pool.bones, false);
    if (!this.card) {
      const face = new THREE.MeshStandardMaterial({ map: cardFace(), roughness: 0.35 });
      this.card = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.088, 0.0016), face);
      this.root.add(this.card);
    }
    this.card.visible = w > 0.3;
    this.card.position.set(P[h] + (P[m] - P[h]) * 1.35, P[h + 1] + (P[m + 1] - P[h + 1]) * 1.35 + 0.05, P[h + 2] + (P[m + 2] - P[h + 2]) * 1.35);
    this.card.rotation.set(-0.12, 0.1, 0);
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
