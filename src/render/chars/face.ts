import * as THREE from 'three';
import { VISEMES, type Viseme } from '../../audio/visemes';
import { FACE_HEAD, SHAPES, type FaceSet } from './faces';
import { B, qmul, type Pose, type RigDef } from './rig';
import type { FaceMood } from '../../sim/campaign/scenes';

export type Mood = FaceMood;

/** What an expression is made of: shapes (tools/characters/faces.py) at full strength. `L` / `R` pairs are written once. */
const MOODS: Record<Mood, Record<string, number>> = {
  calm: {},
  smile: { smile: 0.85, cheek: 0.34, squint: 0.20, dimple: 0.25, browIn: 0.06 },
  laugh: { smile: 1.05, cheek: 0.62, squint: 0.40, upLip: 0.45, lowLip: 0.20, jaw: 0.30, browIn: 0.15 },
  sad: { browIn: 0.72, frown: 0.34, blink: 0.10, chin: 0.20, squint: 0.15 },
  worried: { browIn: 0.52, knit: 0.16, frown: 0.20, press: 0.22, wide: 0.15 },
  afraid: { browIn: 0.72, brow: 0.28, knit: 0.14, wide: 0.90, stretch: 0.38, jaw: 0.17, lowLip: 0.12, nostril: 0.5 },
  angry: { browDown: 0.75, knit: 0.34, squint: 0.55, sneer: 0.26, press: 0.35, nostril: 0.8, chin: 0.12 },
  surprised: { browIn: 0.55, brow: 0.62, wide: 0.75, jaw: 0.30, pucker: 0.12 },
  tired: { blink: 0.30, browIn: 0.16, frown: 0.14, squint: 0.20 },
  pain: { knit: 0.40, browIn: 0.34, squint: 0.75, cheek: 0.5, blink: 0.10, stretch: 0.52, upLip: 0.38, lowLip: 0.28, sneer: 0.18, jaw: 0.08 },
  stern: { browDown: 0.50, knit: 0.14, squint: 0.32, press: 0.30, frown: 0.14 },
  disgust: { sneer: 0.60, upLip: 0.35, browDown: 0.40, squint: 0.42, frown: 0.30, chin: 0.20 },
  focused: { browDown: 0.34, squint: 0.38, press: 0.16, knit: 0.06 },
};
/** shapes the mouth needs for itself while somebody speaks: the mood keeps this much of them */
const SPOKEN: Record<string, number> = { jaw: 0.25, press: 0, suck: 0, chin: 0.3, frown: 0.45, stretch: 0.4, upLip: 0.5, lowLip: 0.5, smile: 0.62, dimple: 0.5, pucker: 0.3 };
/** How open the mouth really gets: the shapes were made for the camera of a laboratory. */
const SAY: Record<Viseme, number> = { PP: 0.9, FF: 0.75, TH: 0.5, DD: 0.5, CH: 0.6, SS: 0.55, RR: 0.55, aa: 0.50, E: 0.62, I: 0.60, O: 0.62, U: 0.85 };

interface Layer { mood: Mood; w: number; to: number; rate: number; /** seconds left before it goes by itself */ hold?: number }

const DEG = Math.PI / 180;
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const _q = new Float32Array(12);
const _v = new THREE.Vector3();

/** What the shader gets (see CH_FACE in material.ts). */
export interface FaceOut { row: Float32Array; at: number }

/**
 * One living face: where it looks, what it feels, what it says. Blinking, small movements of the eyes, breath and the life in the brows come by
 * themselves. Costs nothing while nobody is near (CharacterManager.draw calls `tick` for those it draws at the first level of detail).
 */
export class Face {
  private target: THREE.Vector3 | null = null;
  private share = 0.6;
  private layers: Layer[] = [];
  /** the eyes, radians in the head's space (x up, y to its left): where they are, where they go; what is added round a point */
  private ex = 0; private ey = 0; private gx = 0; private gy = 0; private jx = 0; private jy = 0;
  private wait = 0; private micro = 0; private wander = new THREE.Vector3(); private roams = false;
  /** lids: seconds into a blink (below 0: none), time to the next */
  private bt = -1; private next = 1 + Math.random() * 3; private twice = false; private shut = 0; private shutTo = 0; private shutRate = 4;
  private t = Math.random() * 100;
  private w = new Float32Array(SHAPES);
  private ix: number[][] = [];
  private name = new Map<string, number[]>();
  private vis = new Float32Array(VISEMES.length); private visTo = new Float32Array(VISEMES.length);
  private talk = 0; private beat = 0; private loud = 0;
  /** turn of the head towards what it looks at (radians, as applied), and its speed */
  private hx = 0; private hy = 0; private vx = 0; private vy = 0; private wantX = 0; private wantY = 0;
  /** tears in the eyes, colour of the blood in the face (−1 pale .. 1 flushed), sweat */
  tears = 0; flush = 0; sweat = 0;
  /** 0 breathes quietly .. 1 is out of breath */
  effort = 0;
  /** how much the head may turn by itself (0 while aiming) */
  free = 1;
  private out = 0;
  private readonly lop: number;
  /** how far the upper lids hang at rest: nobody's iris is a full disc */
  private readonly heavy: number;
  /** middle of the eyes above the head's joint, and half the distance between them (model metres) */
  private readonly eyeY: number; private readonly eyeZ: number; private readonly eyeX: number;

  constructor(set: FaceSet, eye: THREE.Vector3, private rig: RigDef, private seed: number) {
    const J = rig.J, h = B.Head * 3;
    this.eyeX = eye.x; this.eyeY = eye.y - J[h + 1]; this.eyeZ = eye.z - J[h + 2];
    this.heavy = 0.05 + 0.07 * Math.abs(Math.sin(seed * 37.3));
    this.lop = Math.sin(seed * 91.7) * 0.5; // nobody smiles with both corners alike
    const at = (n: string): number[] => { const a = set.index.get(n); return a !== undefined ? [a] : [`${n}L`, `${n}R`].map((q) => set.index.get(q)).filter((q): q is number => q !== undefined); };
    for (const m of Object.values(MOODS)) for (const k of Object.keys(m)) this.name.set(k, at(k));
    for (const k of ['blink', 'wide', 'browIn', 'brow', 'browDown', 'knit', 'sneer', 'cheek', 'squint', 'stretch', 'jaw', 'nostril', 'smile', 'press', 'suck', ...VISEMES]) this.name.set(k, at(k));
    for (const k of VISEMES) this.ix.push(at(k));
  }

  // ------------------------------------------------------------------------------------------ what scenes and the game say to it
  /** Look at a point of the world (the vector is kept: move it and the eyes follow); null: the eyes wander. `head`: how much of the way the head turns. */
  look(p: THREE.Vector3 | null, head = 0.6): void {
    if (p !== this.target) { this.micro = 0; this.wait = 0; if (p && this.bt < 0 && Math.random() < 0.35) this.bt = 0; }
    this.target = p; this.share = head; if (p) this.roams = false;
  }
  /** One expression in `seconds`; the others fade. `add`: on top of them (a smile through tears: set('sad', 0.8); set('smile', 0.5, 1, true)). */
  set(mood: Mood, weight = 1, seconds = 0.5, add = false): void {
    const rate = 1 / Math.max(0.03, seconds);
    if (!add) for (const l of this.layers) if (l.mood !== mood && l.hold === undefined) { l.to = 0; l.rate = rate; }
    if (mood === 'calm') return;
    const l = this.layers.find((q) => q.mood === mood && q.hold === undefined);
    if (l) { l.to = weight; l.rate = rate * Math.max(0.2, Math.abs(weight - l.w)); } else if (weight > 0) this.layers.push({ mood, w: 0, to: weight, rate: rate * weight });
  }
  /** An expression that comes at once and goes by itself (a blow, a fright): `seconds` until it starts to fade. */
  flash(mood: Mood, weight: number, seconds: number): void {
    const l = this.layers.find((q) => q.mood === mood && q.hold !== undefined);
    if (l) { l.to = weight; l.hold = seconds; l.rate = 14; } else this.layers.push({ mood, w: 0, to: weight, rate: 14, hold: seconds });
  }
  /** the strongest expression on its way */
  get mood(): Mood { let b: Layer | null = null; for (const l of this.layers) if (l.to > (b?.to ?? 0.05)) b = l; return b?.mood ?? 'calm'; }
  blink(): void { if (this.bt < 0) this.bt = 0; }
  /** Close the eyes (1) and open them again (0). */
  close(k: number, seconds = 0.3): void { this.shutTo = k; this.shutRate = 1 / Math.max(0.05, seconds); }
  /** This moment of speech: how much of each mouth shape (VISEMES order) and how loud, 0..1; lips.ts feeds it. null: silent. */
  say(v: ArrayLike<number> | null, loud = 0): void {
    if (v) { for (let i = 0; i < this.visTo.length; i++) this.visTo[i] = v[i]; this.beat = 0.25; } else this.visTo.fill(0);
    this.loud = v ? loud : 0;
  }

  // ------------------------------------------------------------------------------------------ every frame
  /**
   * After the pose stands (Pose.fk): turn neck and head towards what it looks at. (x, y, z), yaw, scale: where the body is.
   * Returns whether anything was turned (the head's bones have to be worked out again).
   */
  turn(p: Pose, x: number, y: number, z: number, yaw: number, scale: number, dt: number): boolean {
    const P = p.P, D = p.D, h = B.Head * 3;
    let wy = 0, wx = 0;
    if (this.target && this.free > 0.01 && this.share > 0) {
      // the target in the space of the head as the clip holds it
      const e = this.local(this.target, P, D, x, y, z, yaw, scale);
      const a = Math.atan2(e.x, e.z), b = Math.atan2(e.y, Math.hypot(e.x, e.z));
      if (e.z > -0.35 * Math.abs(e.x) - 0.1) { wy = clamp(a * this.share, -1.05, 1.05) * this.free; wx = clamp(b * this.share, -0.45, 0.5) * this.free; }
    }
    void h;
    this.wantX = -wx; this.wantY = wy;
    // a spring: the head comes after the eyes and settles
    const s = Math.min(dt, 0.05), K = 62, C = 14.5;
    for (let i = 0; i < 2 && s > 0; i++) {
      this.vx += ((this.wantX - this.hx) * K - this.vx * C) * s * 0.5; this.hx += this.vx * s * 0.5;
      this.vy += ((this.wantY - this.hy) * K - this.vy * C) * s * 0.5; this.hy += this.vy * s * 0.5;
    }
    const nod = this.talk * Math.sin(this.t * 2.3 + this.seed * 20) * 0.018 + this.out * 0.030, sway = this.talk * Math.sin(this.t * 1.37 + this.seed * 9) * 0.030;
    if (Math.abs(this.hx) + Math.abs(this.hy) + Math.abs(nod) + Math.abs(sway) < 1e-4) return false;
    p.turn(B.Neck, this.hx * 0.42, this.hy * 0.45);
    p.turn(B.Head, this.hx * 0.58 + nod, this.hy * 0.55 + sway, -this.hy * 0.07 + sway * 0.6);
    return true;
  }

  /** A point of the world in the head's own space (model metres, from between the eyes). */
  private local(t: THREE.Vector3, P: Float32Array, D: Float32Array, x: number, y: number, z: number, yaw: number, scale: number): THREE.Vector3 {
    const c = Math.cos(yaw), s = Math.sin(yaw), dx = t.x - x, dz = t.z - z, h = B.Head * 3, o = B.Head * 4;
    _v.set((dx * c - dz * s) / scale - P[h], (t.y - y) / scale - P[h + 1], (dx * s + dz * c) / scale - P[h + 2]);
    // into the head: the inverse of its rotation
    _q[0] = _v.x; _q[1] = _v.y; _q[2] = _v.z; _q[3] = 0;
    _q[4] = -D[o]; _q[5] = -D[o + 1]; _q[6] = -D[o + 2]; _q[7] = D[o + 3];
    const qx = _q[4], qy = _q[5], qz = _q[6], qw = _q[7], tx = 2 * (qy * _v.z - qz * _v.y), ty = 2 * (qz * _v.x - qx * _v.z), tz = 2 * (qx * _v.y - qy * _v.x);
    return _v.set(_v.x + qw * tx + qy * tz - qz * ty, _v.y + qw * ty + qz * tx - qx * tz - this.eyeY, _v.z + qw * tz + qx * ty - qy * tx - this.eyeZ);
  }

  /** Eyes, lids, brows and mouth of this frame into the character's row of the pose texture. `on`: 1 near, fading to 0 where the faces end. */
  tick(dt: number, on: number, p: Pose, x: number, y: number, z: number, yaw: number, scale: number, moving: number, out: Float32Array, o: number): void {
    const w = this.w, n = this.name, P = p.P, D = p.D;
    dt = Math.min(dt, 0.1);
    this.t += dt;
    const t = this.t;
    w.fill(0);
    const add = (k: string, v: number): void => { for (const i of n.get(k)!) w[i] += v; };
    // ---- speech
    this.beat -= dt;
    if (this.beat < 0) this.visTo.fill(0);
    let speaks = 0;
    for (let i = 0; i < this.vis.length; i++) { const to = this.visTo[i], v = (this.vis[i] += (to - this.vis[i]) * (1 - Math.exp(-dt * (i === 0 ? 45 : to > this.vis[i] ? 30 : 22)))); speaks = Math.max(speaks, v); }
    this.talk += ((this.beat > 0 ? 1 : 0) - this.talk) * (1 - Math.exp(-dt * 6));
    this.out += ((this.beat > 0 ? Math.max(0, this.loud - 0.55) * 2 : 0) - this.out) * (1 - Math.exp(-dt * 9));
    // ---- moods
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const l = this.layers[i], d = l.rate * dt;
      if (l.hold !== undefined && (l.hold -= dt) < 0 && l.to) { l.to = 0; l.rate = 1.6; }
      l.w = l.w < l.to ? Math.min(l.to, l.w + d) : Math.max(l.to, l.w - d);
      if (l.w <= 0 && l.to <= 0) { this.layers.splice(i, 1); continue; }
      const u = l.w, e = u * (1.5 - 0.5 * u), m = MOODS[l.mood]; // soft at the end
      for (const k in m) {
        const ids = n.get(k)!, v = m[k] * e * (k in SPOKEN ? 1 - this.talk * (1 - SPOKEN[k]) : 1);
        if (ids.length === 2) { w[ids[0]] += v * (1 + this.lop * 0.22); w[ids[1]] += v * (1 - this.lop * 0.22); } else if (ids.length) w[ids[0]] += v;
      }
    }
    for (let i = 0; i < this.vis.length; i++) { const v = this.vis[i] * SAY[VISEMES[i]]; if (v > 0.002) for (const k of this.ix[i]) w[k] += v; }
    // ---- a face at rest is never still: brows, corners of the mouth, breath
    const calm = 1 - Math.min(1, speaks * 2);
    add('browIn', Math.max(0, Math.sin(t * 0.37 + this.seed * 7) * Math.sin(t * 0.83)) * 0.12 + this.out * 0.22);
    add('brow', this.out * (0.20 + 0.14 * Math.sin(t * 0.9)));
    if (this.mood === 'calm') { add('browIn', 0.15); add('wide', 0.28); add('smile', 0.13 * calm); } // (a face at rest is not a stern one)
    add('press', Math.max(0, Math.sin(t * 0.21 + this.seed * 31) - 0.82) * 1.8 * calm);
    add('smile', Math.sin(t * 0.29 + this.seed * 3) * 0.03);
    const br = Math.sin(t * (1.5 + 3.4 * this.effort));
    add('nostril', Math.max(0, br) * (0.18 + 0.6 * this.effort));
    add('jaw', (0.012 + 0.012 * br + this.effort * (0.17 + 0.05 * br)) * calm);
    // ---- where the eyes go
    this.wait -= dt; this.micro -= dt;
    let goal = this.target;
    if (!goal) {
      if (this.wait < 0 || (!this.roams && moving < 0.3)) {
        // another point of the surroundings, mostly straight ahead
        this.wait = 0.7 + Math.random() ** 2 * 4; this.roams = moving < 0.3;
        this.gy = (Math.random() + Math.random() - 1) * 17 * DEG; this.gx = (Math.random() - 0.58) * 11 * DEG;
        if (this.roams) { // (a place, not a direction: the eyes stay on it when the head moves)
          const j = B.Head * 3, o4 = B.Head * 4, qx = D[o4], qy = D[o4 + 1], qz = D[o4 + 2], qw = D[o4 + 3], a = Math.sin(this.gy) * 2.5, b = Math.sin(this.gx) * 2.5 + this.eyeY, f = 2.5, tx = 2 * (qy * f - qz * b), ty = 2 * (qz * a - qx * f), tz = 2 * (qx * b - qy * a);
          const X = (a + qw * tx + qy * tz - qz * ty + P[j]) * scale, Y = (b + qw * ty + qz * tx - qx * tz + P[j + 1]) * scale, Z = (f + qw * tz + qx * ty - qy * tx + P[j + 2]) * scale, c = Math.cos(yaw), s = Math.sin(yaw);
          this.wander.set(x + X * c + Z * s, y + Y, z - X * s + Z * c);
        }
        if (Math.random() < 0.3) this.blink();
      }
      if (this.roams) goal = this.wander;
    }
    let near = 9;
    if (goal) {
      const e = this.local(goal, P, D, x, y, z, yaw, scale);
      near = Math.max(0.15, e.z);
      const a = Math.atan2(e.x, Math.max(e.z, 0.02)), b = Math.atan2(e.y, Math.hypot(e.x, e.z));
      if (this.target && Math.abs(a - this.gy) + Math.abs(b - this.gx) > 0.45 && this.bt < 0 && Math.random() < 0.5) this.blink();
      this.gy = a; this.gx = b;
    }
    if (this.micro < 0) { this.micro = 0.25 + Math.random() * 1.1; const r = this.target ? 1.1 * DEG : 0.5 * DEG; this.jy = (Math.random() - 0.5) * 2 * r; this.jx = (Math.random() - 0.5) * 1.4 * r; }
    const ky = clamp(this.gy + this.jy, -32 * DEG, 32 * DEG), kx = clamp(this.gx + this.jx, -22 * DEG, 17 * DEG), q = 1 - Math.exp(-dt * 42);
    this.ey += (ky - this.ey) * q; this.ex += (kx - this.ex) * q;
    const verge = clamp(Math.atan(this.eyeX / near), 0, 0.12);
    // ---- lids
    this.shut += clamp(this.shutTo - this.shut, -dt * this.shutRate, dt * this.shutRate);
    this.next -= dt * (1 + this.talk * 0.5 + this.tears);
    if (this.next < 0) { if (this.bt < 0) this.bt = 0; this.twice = Math.random() < 0.14; this.next = 1.6 + 5.2 * Math.random() ** 1.5; }
    let bl = 0;
    if (this.bt >= 0) {
      this.bt += dt;
      const b = this.bt;
      bl = b < 0.075 ? b / 0.075 : b < 0.11 ? 1 : Math.max(0, 1 - (b - 0.11) / 0.16);
      bl = bl * bl * (3 - 2 * bl);
      if (b > 0.27) { this.bt = this.twice ? 0 : -1; this.twice = false; }
    }
    const [bL, bR] = n.get('blink')!, [wide] = n.get('wide')!, down = clamp(-this.ex / (22 * DEG), 0, 1), up = clamp(this.ex / (17 * DEG), 0, 1);
    for (const i of [bL, bR]) if (i !== undefined) w[i] = clamp(Math.max(w[i] + this.heavy * (1 - Math.min(1, w[wide] * 1.3)) + down * 0.34 - up * 0.10, bl, this.shut), -0.1, 1);
    add('wide', up * 0.25 * (1 - bl)); add('browIn', up * 0.12);
    const open = 1 - Math.max(bl, this.shut); // closed lids are not wide or narrowed as well
    for (const k of ['wide', 'squint']) for (const i of n.get(k)!) w[i] *= open;
    // ---- out
    out[o] = this.ey - verge; out[o + 1] = this.ex; out[o + 2] = this.ey + verge; out[o + 3] = this.ex;
    out[o + 4] = on; out[o + 5] = this.tears; out[o + 6] = this.flush; out[o + 7] = this.sweat;
    const of = (k: string): number => { const a = n.get(k)!; let s = 0; for (const i of a) s += w[i]; return Math.max(0, s / (a.length || 1)); };
    out[o + 8] = Math.min(1, of('browIn') * 0.95 + of('brow') * 0.9) * on; out[o + 9] = Math.min(1, of('browDown') * 0.75 + of('knit') * 1.3 + of('sneer') * 0.9) * on;
    out[o + 10] = Math.min(1, of('smile') * 0.95 + of('cheek') * 0.55 + of('squint') * 0.25 + of('stretch') * 0.3) * on;
    for (let i = 0; i < SHAPES; i++) out[o + FACE_HEAD * 4 + i] = clamp(w[i], -1, 1.2) * on;
  }

  /** Fixed values, for pictures: 'smile=0.7+blink=1' (moods or shapes). */
  test(s: string): void {
    this.layers.length = 0;
    this.fixed.clear();
    for (const q of s.split('+').filter(Boolean)) { const [k, v = '1'] = q.split('='); if (k in MOODS) this.layers.push({ mood: k as Mood, w: +v, to: +v, rate: 1 }); else this.fixed.set(k, +v); }
  }
  private fixed = new Map<string, number>();
  /** (after tick) */
  force(out: Float32Array, o: number, set: FaceSet): void { for (const [k, v] of this.fixed) { const i = set.index.get(k); if (i !== undefined) out[o + FACE_HEAD * 4 + i] = v; else if (k === 'still') { this.next = 9; this.bt = -1; } } }
}
void qmul;
