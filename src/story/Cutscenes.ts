import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { CharacterManager } from '../render/Characters';
import type { GlbCharacterLibrary } from '../render/GlbCharacters';
import type { Post } from '../render/Post';
import type { Body } from '../render/chars/bodies';
import { made } from './things';
import type { TitleShot } from './title';
import { terrainY } from '../world/terrain';
import { ClipSet, sample, type Clip } from '../render/chars/clips';
import { B } from '../render/chars/rig';
import { deskPose, drivePose, registerPose, ridePose } from '../render/chars/seated';
import { CharView, type CharContext, type Skin } from '../render/chars/view';
import type { Actor, Look, Zombie } from '../sim/actors';
import { SCENES, type CastDef, type Held, type PropDef, type SceneDef, type ShotDef } from '../sim/campaign/scenes';
import type { World } from '../sim/World';
import type { Sky } from '../world/Sky';
import { loadKit, sharedMaterials, type Kit, type SharedMats } from '../world/dressing/kit';
import { lightPool } from '../render/LightPool';
import { RESCUES } from '../sim/campaign/services';
import { bendFor, carry, gadget, gestures, HOLDS, step } from './acting';
import { Before } from './before';
import { buildBooth, headphones } from './booth';
import { buildBusInside, BUS_FLOOR, HEED, loadBusInside, PASSENGERS } from './busride';
import { L_HEGDE, L_NASREEN } from '../sim/campaign/encore';
import type { StoryOverlay } from './overlay';

/** The card alone, for a hand: its ribbon stands up in a stiff loop where it lies about on the campus. */
const cards = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function noRibbon(m: THREE.Mesh): void {
  let g = cards.get(m.geometry);
  if (!g) {
    g = m.geometry.clone(); cards.set(m.geometry, g);
    const P = g.getAttribute('position'), I = g.index!, keep: number[] = [];
    for (let i = 0; i < I.count; i += 3) if (Math.min(P.getZ(I.getX(i)), P.getZ(I.getX(i + 1)), P.getZ(I.getX(i + 2))) > -0.124) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
    g.setIndex(keep);
  }
  m.geometry = g;
}

const LOOKS: Record<string, Look> = {
  rahul: { body: 'male', skin: '#8d5a3b', hair: '#1f1712', shirt: '#2f5d9b', pants: '#2b3a55', shoes: '#222222', accessory: '#2d59a8', seed: 21 } as Look,
  ananya: { body: 'female', skin: '#b77b52', hair: '#0e0c0b', shirt: '#b3261e', pants: '#f0e6d2', shoes: '#6b4a2e', accessory: '#2d59a8', seed: 33 } as Look,
  meera: { body: 'female', skin: '#86532f', hair: '#0e0c0b', shirt: '#d9b04a', pants: '#2d2d30', shoes: '#222222', seed: 83 } as Look,
  manjunath: { body: 'male', skin: '#8d5a3b', hair: '#1f1712', shirt: '#6f7f95', pants: '#2b3345', shoes: '#1b1b1b', seed: 5 } as Look,
  basavaraj: { body: 'male', skin: '#6b3f28', hair: '#4a4a4a', shirt: '#a48f5f', pants: '#8a764c', shoes: '#3a2a1c', seed: 6 } as Look,
  divya: { body: 'female', skin: '#a36a45', hair: '#0e0c0b', shirt: '#4a7f78', pants: '#2b3a55', shoes: '#4a3a2e', accessory: '#2d59a8', seed: 44 } as Look,
  nasreen: L_NASREEN as Look, hegde: L_HEGDE as Look,
  ...Object.fromEntries(RESCUES.map((r) => [r.id, r.look])),
};
const SKINS = ['#8d5a3b', '#a36a45', '#c68e62', '#6b3f28', '#b77b52'];
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (u: number): number => u * 0.45 + u * u * (3 - 2 * u) * 0.55; // a dolly: starts and stops softly

const _l = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();

/** A body that plays clips and walks a line: nobody home, no AI. */
export class ActorView extends CharView {
  hand = new THREE.Vector3();
  worn: THREE.Object3D | null = null;
  /** what is in the left and the right hand */
  held: { o: THREE.Object3D; what: Held; right: boolean }[] = [];
  /** the set they are part of */
  set: { pos: THREE.Vector3; yaw: number } | null = null;
  /** how much they listen, and which way they look then */
  heed: [number, number] = [0, 0];
  /** the others in the shot: they can be looked at (CastDef.eyes) */
  peers: ActorView[] = [];
  private mk = -1; private ek = -1; private aim = new THREE.Vector3();
  constructor(readonly def: CastDef, body: Body, ctx: CharContext, height: number, skin: Skin, id: number) {
    const v = (): THREE.Vector3 => new THREE.Vector3();
    super({ id, pos: v(), prev: v(), vel: v(), yaw: 0, prevYaw: 0, scale: 1 } as unknown as Actor, body, ctx, height, skin);
    this.long = true; body.skinMap?.want(0);
  }

  private clip(name: string): Clip | undefined { return this.ctx.clips.map.get(name) ?? this.ctx.clips.map.get(this.body.female ? 'idleF' : 'idleM'); }

  /** Pose `t` seconds into the shot. */
  at(t: number, camPos: THREE.Vector3): void {
    const d = this.def, a = this.actor, F = this.body.female ? 'F' : 'M';
    const way = step(d, t), { x, z, went, gait } = way, walking = gait > 0;
    let yaw = way.yaw;
    const y = d.float || this.set ? NaN : this.ctx.ground(x, z, d.at[1] + 0.9);
    a.pos.set(x, Number.isFinite(y) ? y : d.at[1], z);
    if (this.set) { const q = this.set, c = Math.cos(q.yaw), s = Math.sin(q.yaw); a.pos.set(q.pos.x + c * x + s * z, q.pos.y + d.at[1], q.pos.z - s * x + c * z); yaw += q.yaw; }
    a.prev.copy(a.pos);
    a.yaw = a.prevYaw = yaw - Math.PI;
    this.place(1, camPos);
    const p = this.pose, t0 = d.t0 ?? 0;
    p.reset();
    if (walking) {
      const c = this.clip(d.clip ?? `walk${F}`), i = gait < 1 ? this.clip(`idle${F}`) : undefined;
      if (i) sample(p, i, t + t0, 1, 0.895);
      if (c) sample(p, c, (went / (Math.max(0.3, c.speed) * this.scale)) + t0, gait, 0.895);
      if (d.acts) gestures(p, d, t, this.ctx.clips, `idle${F}`, 0.85, true);
    } else if (d.acts) gestures(p, d, t, this.ctx.clips, `idle${F}`);
    else {
      const c = this.clip(d.to ? `idle${F}` : d.clip ?? `idle${F}`), b = this.clip(d.before ?? `idle${F}`);
      if (d.clip === 'seat') ridePose(p, this.rig, t, t0, this.heed[0], this.heed[1], Math.abs(d.at[0]) > 0.7 ? Math.sign(d.at[0]) * 0.7 : 0, d.at[2] < 1.5);
      else if (d.clip === 'driver') drivePose(p, this.rig, t, this.heed[0], this.heed[1]);
      else if (d.clip === 'register') { const q = this.clip('idleM'); if (q) sample(p, q, t, 1, 0.895); registerPose(p, this.rig, t, this.heed[0]); }
      else if (d.clip === 'desk') {
        let heed = 0, turn = 0;
        const G = d.gaze;
        if (G) {
          let i = 0;
          while (i < G.length - 1 && t >= G[i + 1][0]) i++;
          const q = G[i], n = G[Math.min(i + 1, G.length - 1)], u = clamp01((t - q[0]) / Math.max(0.01, n[0] - q[0])), k = u * u * (3 - 2 * u);
          heed = q[1] + (n[1] - q[1]) * k; turn = q[2] + (n[2] - q[2]) * k;
        }
        deskPose(p, this.rig, t + t0, t0 * 1.7, heed, turn, 0);
      }
      else if (!d.before && (c?.loop || !d.clip || d.to)) { if (c) sample(p, c, t + t0, 1, 0.895); }
      else { // a clip that starts at t0, blended in from what came before
        const k = clamp01((t - t0) / (c?.loop ? 0.6 : 0.35));
        if (b && k < 1) sample(p, b, t, 1, 0.895);
        if (c && k > 0) sample(p, c, t - t0, k, 0.895);
      }
    }
    // a drink held at the chest
    if (d.can && !walking && d.clip !== 'drink') { p.turn(B.RArm, -0.35, 0, 0.1); p.turn(B.RFore, -1.25, 0.2, 0); }
    for (const h of this.held) bendFor(p, h.what, h.right, d.acts || (d.clip && !walking) ? 0 : 1);
    if (d.body.startsWith('z_') && !d.infected) p.turn(B.Jaw, -0.2); // these heads were cast with the mouth open
    this.fk();
    this.write();
    if (this.face) this.act(t, camPos);
    if (this.worn) {
      const j = B.Head * 3, q = B.Head * 4, P = p.P, D = p.D, s = this.scale;
      this.worn.quaternion.set(D[q], D[q + 1], D[q + 2], D[q + 3]).premultiply(_q.setFromAxisAngle(_up, yaw));
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      this.worn.position.set(a.pos.x + (c * P[j] + sn * P[j + 2]) * s, a.pos.y + P[j + 1] * s, a.pos.z + (-sn * P[j] + c * P[j + 2]) * s);
    }
    for (const h of this.held) carry(h.o, h.what, h.right, p, this.rig, a.pos.x, a.pos.y, a.pos.z, yaw, this.scale);
    if (d.can) {
      const j = B.RHand * 3, P = p.P, s = this.scale, c = Math.cos(yaw), sn = Math.sin(yaw);
      this.hand.set(a.pos.x + (c * P[j] + sn * P[j + 2]) * s, a.pos.y + P[j + 1] * s, a.pos.z + (-sn * P[j] + c * P[j + 2]) * s);
    }
  }
  /** Expressions and eyes as the scene says (CastDef.mood, .eyes). */
  private act(t: number, cam: THREE.Vector3): void {
    const f = this.face!, { mood: M, eyes: E } = this.def, last = (k: { [i: number]: unknown }[]): number => { let i = -1; while (i + 1 < k.length && t >= (k[i + 1][0] as number)) i++; return i; };
    if (M) { const i = last(M); if (i !== this.mk) { const [s = 0, m = 'calm', w = 1, d = 0.6] = M[i] ?? []; f.set(m, w, t - s > d + 0.5 || (i === 0 && s <= 0) ? 0.01 : d); this.mk = i; } }
    if (!E) return;
    const i = last(E), to = E[i]?.[1] ?? null;
    if (to === 'camera') this.aim.copy(cam);
    else if (typeof to === 'string') { const a = this.peers.find((q) => q !== this && (q.def.id === to || q.def.body === to)); if (a) a.eyesAt(this.aim); }
    else if (to) { this.aim.set(to[0], to[1], to[2]); const q = this.set; if (q) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw); this.aim.set(q.pos.x + c * to[0] + s * to[2], q.pos.y + to[1], q.pos.z - s * to[0] + c * to[2]); } }
    if (i !== this.ek) { f.look(to ? this.aim : null, E[i]?.[2] ?? 0.6); this.ek = i; }
  }
  protected animate(): void { /* posed by at() */ }
}

/** Loose things of the booth: table, computer, clock, bag, and the one can. */
const BOOTH_PROPS: PropDef[] = [
  { kit: 'room', item: 'table', at: [0, 0, 0.6] }, { kit: 'room', item: 'chair', at: [0, 0, -0.06], yaw: 0 },
  { kit: 'room', item: 'wallclock', at: [-0.95, 2.0, 1.44], yaw: Math.PI, s: 0.55 }, { kit: 'room', item: 'stringlights', at: [0, 2.3, -1.56], s: 0.55 }, { kit: 'dress', item: 'backpack', at: [-1.1, 0, -0.9], yaw: 0.6 },
  { kit: 'dress', item: 'can', at: [0.16, 0.75, 0.78], yaw: 0.8 }, { kit: 'room', item: 'clipboard', at: [-0.05, 0.75, 0.42], yaw: 0.06 }, { kit: 'room', item: 'phones', at: [0.05, 0.75, 0.86], s: 0.6 }, { kit: 'room', item: 'watercan', at: [1.35, 0, 0.6] },
];

/** Draws the scene the simulation says is on (World.shared.scene): camera, extra cast, props, time of day, overlay. */
export class Cutscenes {
  private id = '';
  private t0 = 0;
  private def: SceneDef | null = null;
  private index = -1;
  private cast: ActorView[] = [];
  private cans: THREE.Object3D[] = [];
  private sets = new Map<string, THREE.Object3D>();
  private props = new THREE.Group();
  private kits = new Map<string, Kit>();
  private mats: SharedMats | null = null;
  private fov = 0;
  private ids = -1000;
  private frame: { pos: THREE.Vector3; yaw: number } | null = null;
  private cue = '';
  private look = new THREE.Vector3();
  shot: ShotDef | null = null;
  private u = 0;
  private shotT = 0;
  /** relative shots: turned about the subject until nothing stands in the way */
  private swing = 0;
  private flip = 1;
  private eye = new THREE.Vector3(Infinity, 0, 0);
  private dt = 1 / 60;
  private before: Before;
  /** how far the main gate stands open, 0..1; null: as the game has it */
  gate: number | null = null;

  constructor(private d: { scene: THREE.Scene; assets: Assets; lib: GlbCharacterLibrary | null; chars: CharacterManager; sky: Sky; post: Post; overlay: StoryOverlay; /** other things of the day after that hang in the scene by themselves */ later: () => (THREE.Object3D | null)[] }) {
    this.before = new Before(d.scene, d.later);
    this.props.name = 'cutscene';
    d.scene.add(this.props);
  }

  /** Have the props ready before the first scene. */
  async preload(): Promise<void> {
    this.mats = await sharedMaterials(this.d.assets);
    void ClipSet.load(`${import.meta.env.BASE_URL}models/characters/acting.bin?v=1`).then((c) => { if (c && this.d.lib?.clips) for (const [k, v] of c.map) this.d.lib.clips.map.set(k, v); });
    for (const k of ['more', 'dress', 'room', 'obj'] as const) { const kit = await loadKit(this.d.assets, k); if (kit) this.kits.set(k, kit); }
    setTimeout(() => { if (!this.sets.has('booth')) this.sets.set('booth', buildBooth()); }, 400); // its papers are drawn on canvases: not in the middle of the story
  }

  get active(): boolean { return !!this.shot; }
  /** Where the picture is about (shadows and lights follow it). */
  get target(): THREE.Vector3 { return this.look; }
  /** power, fog and rain of the picture */
  env<T extends { power: number; fog: number }>(e: T): T { const s = this.shot; return s && (s.power !== undefined || s.fog !== undefined) ? { ...e, power: s.power ?? e.power, fog: s.fog ?? e.fog } : e; }
  tod(t: number): number { return this.shot?.tod ?? t; }

  /** Before the characters are drawn: which shot, who is in it, where they are. */
  prepare(w: World, dt: number, camPos: THREE.Vector3): void {
    if (w.bus.s > 1) void loadBusInside(this.d.assets); // on its way: the last scene plays inside it
    this.dt = dt;
    const s = w.shared.scene;
    if (!s || !SCENES[s.id]) { if (this.def) this.end(); return; }
    if (this.id !== s.id || this.t0 !== s.t0) { this.end(); this.id = s.id; this.t0 = s.t0; this.def = SCENES[s.id]; }
    let t = Math.max(0, w.time - s.t0), i = 0;
    const shots = this.def!.shots;
    while (i < shots.length - 1 && t >= shots[i].d) t -= shots[i++].d;
    const cue = s.cue && this.def!.cues?.[s.cue[0]] ? s.cue[0] : '';
    if (cue) { t = w.time - s.cue![1]; i = -2; }
    if (cue !== this.cue || i !== this.index) { this.cue = cue; this.cut(i, w, cue ? this.def!.cues![cue] : shots[i]); }
    const sh = this.shot!;
    if (sh.set === 'bus') this.aboard(w, dt, cue, t);
    this.shotT = t;
    this.u = clamp01(t / sh.d);
    if (sh.gate) { const q = clamp01((t - (sh.gate[2] ?? 0)) / (sh.gate[3] ?? sh.d)); this.gate = sh.gate[0] + (sh.gate[1] - sh.gate[0]) * q * q * (3 - 2 * q); }
    for (const a of this.cast) a.at(this.frame ? w.time : t, camPos);
    this.cans.forEach((c, k) => { const a = this.cast.filter((q) => q.def.can)[k]; if (a) c.position.copy(a.hand).y -= 0.03; });
    this.d.overlay.shot(sh, t, s, w, dt);
  }

  /** The title screen: no world, no rules, only who is in the picture. */
  title(m: TitleShot | null, t: number, dt: number, cam: THREE.PerspectiveCamera): void {
    const { lib, chars } = this.d;
    if (this.titled !== m) {
      if (this.titled) this.clear();
      this.titled = null;
      if (!m) { chars.still(dt); return; }
      if (!lib?.ready || !chars.context || !lib.clips?.map.has('danceF')) return; // the movements for scenes come a moment after the start
      this.titled = m;
      const ctx: CharContext = { ...chars.context, ground: (x, z) => terrainY(x, z), focus: null };
      m.cast.forEach((c, k) => { const v = this.actor(c, k, ctx); if (v) this.cast.push(v); });
      for (const a of this.cast) a.peers = this.cast;
      chars.extras = this.cast;
    }
    if (!m) return;
    for (const a of this.cast) a.at(t * (m.pace ?? 1), cam.position);
    if (m.lamp) lightPool.request(_l.set(...m.lamp[0]), 0xffd2a0, m.lamp[1], m.lamp[2], 3);
    chars.still(dt);
  }
  private titled: TitleShot | null = null;

  /** The inside of the bus goes where the bus is; whoever is called looks up. */
  private aboard(w: World, dt: number, cue: string, t: number): void {
    const f = this.frame!, b = w.bus, g = this.sets.get('bus')!;
    f.pos.set(b.x, b.y + BUS_FLOOR + 0.0012 * Math.sin(w.time * 47) + 0.0016 * Math.sin(w.time * 5.3), b.z);
    f.yaw = b.yaw + Math.PI;
    g.position.copy(f.pos); g.rotation.y = f.yaw;
    const who = HEED[cue] ?? {};
    const off = cue === 'front' || cue === 'leela'; // the guard steps out of the picture
    for (const a of this.cast) {
      if (a.def.id === 'manjunath') { a.def.at[1] = off ? -60 : 0; const r = g.getObjectByName('register'); if (r) r.visible = !off; }
      const h = a.def.id === 'manjunath' ? [cue === 'reg' || (cue === 'guard' && t > 0.5) ? 1 : 0.1, 0] : who[a.def.id ?? ''] && t > 0.25 ? who[a.def.id!] : [0, a.heed[1]], k = 1 - Math.exp(-dt * 5);
      a.heed[0] += (h[0] - a.heed[0]) * k; a.heed[1] += (h[1] - a.heed[1]) * k;
    }
  }

  private cut(i: number, w: World, next: ShotDef): void {
    const stay = this.shot?.set === 'bus' && next.set === 'bus';
    this.index = i;
    if (stay) { this.shot = next; return; } // the same people in the same seats
    this.clear();
    const sh = (this.shot = next), { lib, chars } = this.d;
    chars.hideWorld = !sh.world;
    this.swing = 0; this.flip = 1; this.eye.x = Infinity;
    if (sh.rel) this.clearView(sh, w);
    this.d.sky.setLook(sh.morning ? 'morning' : null);
    this.before.set(!!(sh.morning || sh.tidy)); // nothing has happened yet
    this.gate = sh.gate ? sh.gate[0] : null;
    // the players themselves: 'player', 'player2' …
    w.survivors.filter((q) => q.kind === 'player').forEach((q, n) => { LOOKS[n ? `player${n + 1}` : 'player'] = q.look; });
    if (lib?.ready && chars.context) {
      const ctx: CharContext = { ...chars.context, ground: (x, z, y) => w.collision.groundAt(x, z, y) };
      (sh.set === 'bus' ? PASSENGERS.filter((c) => !c.need || w.shared.rescued.includes(c.need)) : (sh.cast ?? []).filter((c) => (!c.need || w.shared.rescued.includes(c.need)) && (!c.body.startsWith('player') || LOOKS[c.body]))).forEach((c, k) => { const v = this.actor(c, k, ctx); if (v) this.cast.push(v); });
    }
    for (const a of this.cast) a.peers = this.cast;
    chars.extras = this.cast;
    for (const p of sh.props ?? []) this.put(p);
    const real = this.d.scene.getObjectByName('hero_bus');
    if (real) real.visible = sh.set !== 'bus';
    if (sh.set === 'bus') {
      let g = this.sets.get('bus');
      if (!g) {
        g = buildBusInside(this.d.assets); this.sets.set('bus', g);
        const r = this.put({ kit: 'room', item: 'clipboard', at: [0, 1.1, 2.4], yaw: Math.PI, tilt: 0.55, s: 1.15 });
        if (r) { r.name = 'register'; g.add(r); }
      }
      this.frame = { pos: new THREE.Vector3(), yaw: 0 };
      for (const a of this.cast) a.set = this.frame;
      this.props.add(g);
    }
    if (sh.set === 'booth') {
      let g = this.sets.get(sh.set);
      if (!g) { g = buildBooth(); this.sets.set(sh.set, g); }
      this.props.add(g);
      const sign = g.getObjectByName('onair') as THREE.Mesh | undefined;
      if (sign) (sign.material as THREE.MeshStandardMaterial).emissiveIntensity = (sh.lights?.length ?? 0) > 2 ? 1.3 : 0;
      for (const p of BOOTH_PROPS) this.put({ ...p, at: [g.position.x + p.at[0], g.position.y + p.at[1], g.position.z + p.at[2]] });
    }
    for (const a of this.cast) if (a.def.wear) { a.worn = headphones(); this.props.add(a.worn); }
    for (const a of this.cast) for (const k of ['L', 'R'] as const) {
      const what = a.def.holds?.[k]; if (!what) continue;
      const H = HOLDS[what], g = H.kit ? this.put({ kit: H.kit as PropDef['kit'], item: H.item, at: [0, 0, 0], s: H.s }) : gadget(H.item);
      if (g && what === 'card') g.traverse((q) => { if ((q as THREE.Mesh).isMesh) noRibbon(q as THREE.Mesh); });
      if (g) { this.props.add(g); a.held.push({ o: g, what, right: k === 'R' }); }
    }
    for (const a of this.cast) if (a.def.can) { const c = this.put({ kit: 'dress', item: 'can', at: [0, 0, 0] }); if (c) this.cans.push(c); }
  }

  private actor(c: CastDef, k: number, ctx: CharContext): ActorView | null {
    const lib = this.d.lib!;
    let body: Body | undefined, skin: Skin, height = 1.75;
    if (c.body.startsWith('z_')) {
      body = lib.bodies.get(c.body) ?? lib.bodies.get('z_teacher');
      if (!body) return null;
      const z = { type: 'walker', variant: 37 + k * 13 } as Zombie;
      skin = lib.skinForZombie(z, body);
      height = c.body === 'z_proctor' ? 2.33 : c.body === 'z_riot' ? 1.84 : body.female ? 1.64 : 1.75;
      const inf = c.infected ?? 0;
      skin.infection = inf;
      if (inf < 0.3) { skin.blood = skin.wound = skin.eyes = skin.grime = 0; skin.skin.set(SKINS[k % SKINS.length]); }
    } else {
      const look = LOOKS[c.body] ?? ({ body: c.body === 'f' ? 'female' : 'male', skin: SKINS[(k * 7) % SKINS.length], hair: '#14100e', shirt: c.shirt ?? '#7d8fa3', pants: ['#2b3a55', '#3a3a3a', '#6b6250', '#1f2430'][k % 4], shoes: k % 2 ? '#f2f2f2' : '#222222', seed: k + 1 } as Look);
      body = lib.bodyForLook(look, c.body.startsWith('player') ? '' : c.body[0].toUpperCase() + c.body.slice(1)); // the named cast wear their own clothes
      skin = lib.skinForLook(look);
      height = body.female ? 1.62 : 1.75;
    }
    return new ActorView(c, body, ctx, height * (0.96 + ((k * 37) % 9) / 100), skin, this.ids--);
  }

  private put(p: PropDef): THREE.Object3D | null {
    if (p.kit === 'made') { const o = made(p.item); if (o) { o.position.set(...p.at); o.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ'); this.props.add(o); } return o; }
    const more = this.kits.get('more'), kit = more?.items.has(p.item) ? more : this.kits.get(p.kit), it = kit?.items.get(p.item); // items made again: dressing/dress.ts
    if (!kit || !it || !this.mats) return null;
    const g = new THREE.Group();
    for (const q of it.parts) { const m = new THREE.Mesh(q.geo, q.kind === 'label' ? this.mats.label : kit.plain); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(...p.at);
    g.rotation.set(p.tilt ?? 0, p.yaw ?? 0, 0, 'YXZ');
    if (p.s) g.scale.setScalar(p.s);
    this.props.add(g);
    return g;
  }

  /** After the player's camera has been worked out: replace it. */
  camera(cam: THREE.PerspectiveCamera, w: World): void {
    const sh = this.shot;
    if (!sh) return;
    if (!this.fov) this.fov = cam.fov;
    const a = sh.a, b = sh.b ?? sh.a, k = ease(this.u);
    const P = (q: [number, number, number], r: [number, number, number], out: THREE.Vector3): THREE.Vector3 => out.set(q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k, q[2] + (r[2] - q[2]) * k);
    if (sh.via) this.pass([a, ...sh.via, b], k, cam.position); else { P(a.p, b.p, cam.position); P(a.l, b.l, this.look); }
    const mate = sh.along ? this.who(sh.along) : null;
    if (mate) { this.beside(mate, cam.position); this.beside(mate, this.look); }
    if (this.frame) { this.inFrame(cam.position); this.inFrame(this.look); }
    if (sh.rel) { this.relative(sh.rel, w, cam.position); this.relative(sh.rel, w, this.look); }
    const f = (a.f ?? 45) + ((b.f ?? a.f ?? 45) - (a.f ?? 45)) * k;
    cam.up.set(0, 1, 0);
    const held = sh.thing ? this.who(sh.thing) : null;
    const star = sh.on ? this.who(sh.on[0]) : null;
    if (star) {
      // the head of a person who moves is followed softly, not nailed to its place
      star.eyesAt(_l); if (this.eye.x === Infinity) this.eye.copy(_l); else this.eye.lerp(_l, 1 - Math.exp(-this.dt * 5));
      this.look.copy(this.eye); cam.lookAt(this.look);
      const v = (f * Math.PI) / 360; cam.rotateY(Math.atan((sh.on![1] ?? 0) * Math.tan(v) * cam.aspect)); cam.rotateX(-Math.atan((sh.on![2] ?? 0.2) * Math.tan(v)));
    } else if (held) { const q = held.held[0].o.position, L = sh.a.l; this.look.set(q.x + L[0], q.y + L[1], q.z + L[2]); cam.up.set(0, 1, 0).applyQuaternion(held.held[0].o.quaternion); cam.up.y += 0.2; cam.lookAt(this.look); } // (one holds the head so that one can read it)
    else cam.lookAt(this.look);
    if (sh.shake) {
      const t = this.shotT, n = (f: number, o: number): number => Math.sin(t * f + o) * 0.6 + Math.sin(t * f * 2.3 + o * 1.7) * 0.4;
      cam.rotateX(n(2.9, 1) * 0.012 * sh.shake); cam.rotateY(n(2.3, 4) * 0.014 * sh.shake); cam.rotateZ(n(1.7, 2) * 0.01 * sh.shake);
    }
    if (Math.abs(cam.fov - f) > 1e-3) { cam.fov = f; cam.updateProjectionMatrix(); }
    if (sh.key) this.light(cam.position, sh.key);
    for (const l of sh.lights ?? []) { _l.set(...l.at); if (this.frame) this.inFrame(_l); lightPool.request(_l, l.color, l.cd, l.r, 4, undefined, undefined, 0); }
    this.d.post.setDof(held ? this.look.distanceTo(cam.position) : this.sharp(sh, cam.position) ?? sh.focus ?? null, 1.2);
  }

  private who(id: string): ActorView | null { return this.cast.find((q) => q.def.id === id) ?? this.cast.find((q) => q.def.body === id) ?? null; }
  /** A point given relative to somebody: x to their left, y up, z ahead. */
  private beside(a: ActorView, v: THREE.Vector3): void { const q = a.actor, yaw = q.yaw + Math.PI, c = Math.cos(yaw), s = Math.sin(yaw), { x, z } = v; v.set(q.pos.x + c * x + s * z, q.pos.y + v.y, q.pos.z - s * x + c * z); }
  /** A smooth line through several places. */
  private pass(K: { p: number[]; l: number[] }[], k: number, out: THREE.Vector3): void {
    const n = K.length - 1, u = Math.min(n - 1e-4, k * n), i = Math.floor(u), t = u - i, q = (j: number): { p: number[]; l: number[] } => K[Math.min(n, Math.max(0, j))], A = q(i - 1), B2 = q(i), C = q(i + 1), D = q(i + 2);
    const c = (f: 'p' | 'l', j: number): number => { const a = A[f][j], b = B2[f][j], d = C[f][j], e = D[f][j]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); };
    out.set(c('p', 0), c('p', 1), c('p', 2)); this.look.set(c('l', 0), c('l', 1), c('l', 2));
  }
  /** Distance to whoever is to be sharp; half a second from one to the next. */
  private sharp(sh: ShotDef, cam: THREE.Vector3): number | null {
    const S = sh.sharp; if (!S?.length) return null;
    let i = 0; while (i + 1 < S.length && this.shotT >= S[i + 1][0]) i++;
    const far = (j: number): number => { const a = this.who(S[j][1]); return a ? a.eyesAt(_l).distanceTo(cam) : 4; }, u = clamp01((this.shotT - S[i][0]) / 0.55), to = far(i);
    return i && u < 1 ? far(i - 1) + (to - far(i - 1)) * u * u * (3 - 2 * u) : to;
  }

  private inFrame(v: THREE.Vector3): void { const f = this.frame!, c = Math.cos(f.yaw), s = Math.sin(f.yaw), { x, z } = v; v.set(f.pos.x + c * x + s * z, f.pos.y + v.y, f.pos.z - s * x + c * z); }

  /** Try the framing as written, mirrored, then swung round, and keep the first one with a clear view. */
  private clearView(sh: ShotDef, w: World): void {
    const p = new THREE.Vector3(), l = new THREE.Vector3();
    for (const [s, f] of [[0, 1], [0, -1], [0.7, 1], [-0.7, 1], [1.4, 1], [-1.4, 1], [2.2, 1], [-2.2, 1], [Math.PI, 1]]) {
      this.swing = s; this.flip = f;
      if ([sh.a, sh.b ?? sh.a].every((k) => { this.relative(sh.rel!, w, p.set(...k.p)); this.relative(sh.rel!, w, l.set(...k.l)); return w.collision.los(l.x, l.y, l.z, p.x, p.y, p.z) && w.collision.groundAt(p.x, p.z, p.y + 0.3) < p.y; })) return;
    }
    this.swing = 0; this.flip = 1;
  }

  /** Warm key from the side, cold rim from behind: faces read however dark the place is. */
  private light(cam: THREE.Vector3, key: number): void {
    const l = this.look, dx = cam.x - l.x, dz = cam.z - l.z, d = Math.hypot(dx, dz) || 1, r = Math.min(3.2, d * 0.9), c = Math.cos(0.95), s = Math.sin(0.95), ux = dx / d, uz = dz / d;
    lightPool.request(_l.set(l.x + (ux * c - uz * s) * r, l.y + 0.9 + r * 0.25, l.z + (ux * s + uz * c) * r), 0xffc892, key, r * 3.2, 3);
    lightPool.request(_l.set(l.x - (ux * 0.9 + uz * 0.5) * r * 0.8, l.y + 1.3, l.z - (uz * 0.9 - ux * 0.5) * r * 0.8), 0x8fb6ff, key * 0.8, r * 3, 3);
  }

  private relative(to: 'boss' | 'bus' | 'player', w: World, v: THREE.Vector3): void {
    let x = 0, y = 0, z = 0, yaw = 0;
    if (to === 'bus') { x = w.bus.x; y = w.bus.y; z = w.bus.z; yaw = w.bus.yaw; }
    else {
      const b = to === 'boss' ? w.zombies.find((q) => q.type === 'proctor') : w.player;
      if (b) { x = b.pos.x; y = b.pos.y; z = b.pos.z; yaw = b.yaw; }
    }
    // x right, y up, z ahead of a body that faces (-sin yaw, -cos yaw)
    yaw += this.swing;
    const s = Math.sin(yaw), c = Math.cos(yaw), r = v.x * this.flip, f = v.z;
    v.set(x + r * c - f * s, y + v.y, z - r * s - f * c);
  }

  private clear(): void {
    this.titled = null;
    for (const a of this.cast) a.dispose();
    this.cast = [];
    this.cans = [];
    this.frame = null;
    this.d.chars.extras = [];
    this.props.clear();
  }

  /** Scene over (or the game left): everything back as it was. */
  end(cam?: THREE.PerspectiveCamera): void {
    this.clear();
    this.def = null;
    this.shot = null;
    this.index = -1;
    this.id = '';
    this.cue = '';
    const real = this.d.scene.getObjectByName('hero_bus');
    if (real) real.visible = true;
    this.d.chars.hideWorld = false;
    this.d.sky.setLook(null);
    this.before.set(false); this.gate = null;
    this.d.post.setDof(null);
    this.d.overlay.sceneOff();
    if (cam) this.restore(cam);
  }
  /** The lens the game had before the scene. */
  restore(cam: THREE.PerspectiveCamera): void { if (this.fov) { cam.fov = this.fov; cam.updateProjectionMatrix(); this.fov = 0; } }
}
