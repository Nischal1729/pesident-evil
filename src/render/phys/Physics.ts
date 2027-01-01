import type { QualityProfile } from '../../core/Settings';
import type { StaticCollision } from '../../sim/Collision';
import type { Actor, Zombie } from '../../sim/actors';
import type { World } from '../../sim/World';
import type { Pose, RigDef } from '../chars/rig';
import { DOLL_N, DOLL_R, Ragdoll, type Blow } from '../chars/ragdoll';
import type * as THREE from 'three';
import { TOPPLE } from '../../world/topple';
import { Loose } from './Loose';
import { Toppled } from './toppled';
import { BUS_HALF } from '../../sim/bus';
import { Drips } from './Drips';
import { swayBlast, swayFeet } from '../../world/vegetation/sway';
import { Panes } from './Panes';
import { Dropped } from './Dropped';
import { Casings, type CaseKind } from './Casings';
import { drawnLift, SolidSet } from './solids';
import { hyp } from './hyp';

/**
 * Everything that falls, slides and rolls for its looks only: bodies (chars/ragdoll.ts), spent cases. Each machine works it out for
 * itself from the events of the simulation; nothing here ever reaches the simulation or the network.
 */

/** What a hit does to a body: m/s at the wound, m/s for the whole body, lift, radius (m), seconds the legs hold on. */
export interface Punch { v: number; all: number; up: number; r: number; hold: number }
const PUNCH: Record<string, Punch> = {
  pistol: { v: 2.6, all: 0.5, up: 0, r: 0.24, hold: 0.42 },
  smg: { v: 2.0, all: 0.4, up: 0, r: 0.24, hold: 0.36 },
  rifle: { v: 3.6, all: 0.8, up: 0, r: 0.24, hold: 0.3 },
  lmg: { v: 3.6, all: 0.9, up: 0, r: 0.24, hold: 0.24 },
  revolver: { v: 5.2, all: 1.5, up: 0.04, r: 0.28, hold: 0.22 },
  shotgun: { v: 0.5, all: 0.2, up: 0.05, r: 0.3, hold: 0.12 }, // per pellet
  crossbow: { v: 5, all: 1.4, up: 0, r: 0.22, hold: 0.2 },
  bat: { v: 6.5, all: 2.3, up: 0.22, r: 0.34, hold: 0.1 },
  arcgun: { v: 1.2, all: 0.3, up: 0.1, r: 0.6, hold: 0.75 },
};
const LIMP: Punch = { v: 0, all: 0.15, up: 0, r: 0.3, hold: 0.5 };
/** bodies simulated in full at once, by quality (the rest fall with half the effort) */
const FULL = { low: 4, medium: 8, high: 14, ultra: 20 };
/** spent cases lying about */
const CASES = { low: 24, medium: 60, high: 120, ultra: 160 };
/** magazines and weapons lying about */
const DROPS = { low: 4, medium: 8, high: 14, ultra: 20 };
/** what a weapon throws out, and after how long (the pump is worked) */
const EJECT: Record<string, { kind: CaseKind; wait: number; back: number }> = {
  cylinder: { kind: 'small', wait: 0, back: 0.2 }, pistol: { kind: 'small', wait: 0, back: 0.16 }, smg: { kind: 'small', wait: 0, back: 0.3 }, rifle: { kind: 'rifle', wait: 0, back: 0.5 }, lmg: { kind: 'rifle', wait: 0, back: 0.55 }, shotgun: { kind: 'hull', wait: 0.32, back: 0.6 },
};
/** blast: speed next to it (m/s) */
const BLAST_V = 10.5;

export interface Hit { t: number; id: number; by: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; head: boolean; dmg: number; weapon: string }
interface Blast { t: number; x: number; y: number; z: number; R: number; v: number }

export class Physics {
  dolls: Ragdoll[] = [];
  readonly casings: Casings;
  readonly loose: Loose;
  readonly panes = new Panes();
  readonly dropped: Dropped;
  /** the muzzle of somebody's weapon */
  muzzleOf: ((id: number) => THREE.Object3D | null) | null = null;
  private due: { t: number; id: number; weapon: string }[] = [];
  private lastShot = new Map<number, number>();
  /** called once when a body has come to lie: x, y, z under its middle, its size */
  onRest: ((x: number, y: number, z: number, scale: number) => void) | null = null;
  /** a drop of blood falls from somebody: x, y (feet), z, size, whether several */
  onDrip: ((x: number, y: number, z: number, size: number, several: boolean) => void) | null = null;
  private drips = new Drips((x, y, z, s, n) => this.onDrip?.(x, y, z, s, n));
  private col: StaticCollision;
  private world: World | null = null;
  private off: (() => void)[] = [];
  private t = 0;
  private full: number;
  private hits: Hit[] = [];
  private blasts: Blast[] = [];
  /** run over: when, and by something that went with (dx, dz) m/s */
  readonly toppled = new Toppled();
  private ran = new Map<number, { t: number; dx: number; dz: number }>();
  private pooled = new WeakSet<Ragdoll>();
  private camX = 0; private camZ = 0; private camY = 0;
  private live = 0;
  private crowd: (readonly Actor[])[] = [[], []];

  constructor(private scene: THREE.Scene, col: StaticCollision, q: QualityProfile) {
    this.col = col; this.full = FULL[q.name];
    this.casings = new Casings(CASES[q.name], col);
    this.loose = new Loose(q.name, col);
    this.dropped = new Dropped(DROPS[q.name], col);
    scene.add(this.casings.group, this.loose.group, this.dropped.group);
  }

  setQuality(q: QualityProfile): void { this.full = FULL[q.name]; }

  attach(w: World): void {
    this.detach();
    this.world = w;
    this.col = w.collision;
    this.toppled.reset(); this.loose.attach(w.collision);
    this.dropped.setCollision(w.collision);
    if (!this.panes.count) this.panes.build(this.scene);
    const ev = w.events, off = this.off;
    off.push(ev.on('hit', (e) => {
      if (this.hits.length > 90) this.hits.splice(0, 40);
      const p = e.point, n = e.normal;
      this.hits.push({ t: this.t, id: e.targetId, by: e.attackerId, x: p.x, y: p.y, z: p.z, dx: -n.x, dy: -n.y, dz: -n.z, head: e.headshot, dmg: e.damage, weapon: '' });
      if (this.full > 4) this.drips.hit(this.hits[this.hits.length - 1], w.zombies.find((z) => z.id === e.targetId));
    }));
    // a revolver keeps its cases until the cylinder is tipped out
    off.push(ev.on('reload', (e) => { if (e.weapon === 'revolver' && e.stage === 'start') for (let k = 0; k < 6; k++) this.due.push({ t: this.t + 0.3 + k * 0.022, id: e.actorId, weapon: 'cylinder' }); }));
    // the shot is reported after what it hit
    off.push(ev.on('shot', (e) => this.eject(w, e.shooterId, e.weapon, !!e.predicted)));
    off.push(ev.on('shot', (e) => { if (w.role !== 'client' || e.shooterId !== w.localPlayerId || e.predicted) this.loose.shot(e.origin, e.end, e.weapon); }));
    off.push(ev.on('shot', (e) => { for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (this.t - h.t > 0.06) break; if (h.by === e.shooterId && !h.weapon) h.weapon = e.weapon; } }));
    off.push(ev.on('topple', (e) => { const t = TOPPLE[e.i]; if (!t) return; if (t.set) this.toppled.throw(this.col, t.set, t.i, e.vx, e.vz, e.position); else this.loose.topple(e.i, e.vx, e.vz, e.position); }));
    off.push(ev.on('grenadeExplode', (e) => this.blast(e.position.x, e.position.y, e.position.z, e.radius * 1.12, e.cause === 'lpg' ? BLAST_V * 1.15 : BLAST_V)));
    off.push(ev.on('special', (e) => {
      const p = e.position;
      if (e.act === 'runover') this.ran.set(e.id, { t: this.t, dx: e.vx ?? 0, dz: e.vz ?? 0 });
      else if (e.act === 'burst') this.blast(p.x, p.y + 0.5, p.z, 4.6, 7);
      else if (e.act === 'slam') this.blast(p.x, p.y, p.z, 4.5, 4);
    }));
  }

  detach(): void {
    for (const f of this.off) f();
    this.off.length = 0;
    this.world = null;
    this.dolls.length = this.hits.length = this.blasts.length = 0;
    this.ran.clear(); this.lastShot.clear();
    this.due.length = 0;
    this.casings.clear();
    this.drips.clear();
    this.dropped.clear();
  }

  /** Shader warm-up. */
  prewarm(on: boolean): void { this.casings.prewarm(on); }

  /** One case per pull of the trigger (a shotgun reports several shots at once; a guest has drawn its own already). */
  private eject(w: World, id: number, weapon: string, mine: boolean): void {
    if (w.role === 'client' && id === w.localPlayerId && !mine) return;
    const e = EJECT[weapon];
    if (!e || this.lastShot.get(id) === this.t) return;
    this.lastShot.set(id, this.t);
    if (this.due.length < 40) this.due.push({ t: this.t + e.wait, id, weapon });
  }
  private throwCase(id: number, weapon: string): void {
    const m = this.muzzleOf?.(id), s = this.world?.survivors.find((q) => q.id === id), c = EJECT[weapon];
    if (!m || !s) return;
    const e = m.matrixWorld.elements, x = e[12], y = e[13], z = e[14];
    if ((x - this.camX) ** 2 + (z - this.camZ) ** 2 > 22 * 22) return;
    let dx = -e[8], dz = -e[10]; const dy = -e[9] / (hyp(e[8], e[9], e[10]) || 1), l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    const r = Math.random, out = 1.5 + r() * 1.1 + (c.kind === 'hull' ? -0.4 : 0), b = c.back;
    if (weapon === 'cylinder') { this.casings.spawn(c.kind, x - dx * b, y - dy * b - 0.03, z - dz * b, -dx * r() * 0.5 - dz * (r() - 0.5) * 0.6 + this.velX(s), -0.4 - r() * 0.5, -dz * r() * 0.5 + dx * (r() - 0.5) * 0.6 + this.velZ(s), dx, dz); return; }
    // to the right of the barrel, up, and a little back
    this.casings.spawn(c.kind, x - dx * b - dz * 0.03, y - dy * b + 0.02, z - dz * b + dx * 0.03,
      -dz * out - dx * (0.2 + r() * 0.6) + this.velX(s), 1.2 + r() * 1.1, dx * out - dz * (0.2 + r() * 0.6) + this.velZ(s), dx, dz);
  }
  private velX(a: Actor): number { return (a.pos.x - a.prev.x) * 60; }
  private velZ(a: Actor): number { return (a.pos.z - a.prev.z) * 60; }

  /** The drawn floor under (x, z), not higher than y. */
  floor(x: number, z: number, y: number): number {
    const c = this.col, g = c.groundAt(x, z, y);
    return g + drawnLift(x, z, g, c.groundTag);
  }
  /** How far it is to the next wall (at most `far`); bars let hands through. */
  reach(x: number, y: number, z: number, dx: number, dz: number, far: number): number { return this.col.raycast(x, y, z, dx, 0, dz, far, undefined, true)?.dist ?? far; }

  /** The hits somebody took after the time `since`, and what each does to a body. Returns the time now. */
  felt(id: number, since: number, f: (h: Hit, p: Punch) => void): number {
    for (let i = this.hits.length - 1; i >= 0 && this.hits[i].t > since; i--) { const h = this.hits[i]; if (h.id === id) f(h, PUNCH[this.cause(h)] ?? LIMP); }
    return this.t;
  }

  /** Something went off: bodies that lie about (or have just been killed by it) fly. */
  blast(x: number, y: number, z: number, R: number, v: number): void {
    const b: Blast = { t: this.t, x, y, z, R, v };
    this.blasts.push(b);
    if (this.blasts.length > 12) this.blasts.shift();
    for (const d of this.dolls) this.throwOff(d, b);
    this.loose.blast(x, y, z, R, v);
    swayBlast(x, y, z, v * 0.075, R * 1.8);
  }
  private throwOff(d: Ragdoll, b: Blast): void {
    if (hyp(d.cx - b.x, d.cy - b.y, d.cz - b.z) > b.R + 0.5) return;
    if (!this.col.los(b.x, b.y + 0.25, b.z, d.cx, d.cy + 0.25, d.cz)) return;
    d.blast(b.x, b.y, b.z, b.v, b.R);
  }

  /** what weapon a hit came from: '' for fire, gas and claws */
  private cause(h: Hit): string {
    if (h.weapon) return h.weapon;
    const s = this.world?.survivors.find((q) => q.id === h.by);
    return s && s.anim.meleeP >= 0 ? 'bat' : '';
  }

  /** The actor has died: its body falls from the pose it is in. `vm`: joint speeds within the pose. */
  fall(a: Actor, rig: RigDef, pose: Pose, x: number, y: number, z: number, yaw: number, scale: number, vx: number, vz: number, vm: Float32Array | null, dx = 0, dz = 0, push = 0): Ragdoll {
    const type = (a as Zombie).type ?? '', heavy = type === 'brute' || type === 'proctor' ? 0.42 : type === 'bloater' ? 0.55 : type === 'riot' ? 0.75 : 1;
    const blows: Blow[] = [];
    let hold = 0.5, head = false;
    const late = this.world?.role === 'client' ? 0.28 : 0.1; // a guest sees the body a little after the shot
    for (const h of this.hits) {
      if (h.id !== a.id || this.t - h.t > late || h.dmg < 4) continue;
      const id = this.cause(h), p = PUNCH[id] ?? LIMP;
      hold = Math.min(hold, p.hold);
      head ||= h.head;
      const l = hyp(h.dx, h.dz) || 1;
      blows.push({ x: h.x, y: h.y, z: h.z, dx: h.dx / l, dy: p.up + h.dy * 0.3, dz: h.dz / l, v: p.v, r: p.r * scale, all: p.all, twist: id === 'bat' ? (a.id % 2 ? 2.4 : -2.4) : 0 });
    }
    if (!blows.length && push) blows.push({ x, y: y + 1.2, z, dx, dy: 0, dz, v: push, r: 0.4, all: push * 0.5 });
    if (head) hold = Math.min(hold, 0.1); // the lights go out at once
    const ran = this.ran.get(a.id);
    if (ran !== undefined && this.t - ran.t < 0.2) {
      this.ran.delete(a.id);
      const b = blows[0], dx = b?.dx ?? 0, dz = b?.dz ?? 1, v = hyp(ran.dx, ran.dz);
      blows.length = 0; hold = 0;
      // (a two-wheeler takes the legs away: up over the bars or off to the side, the further the faster it came)
      if (v) blows.push({ x, y: y + 0.55, z, dx, dy: 0.3 + 0.25 * ((a.id * 0.37) % 1), dz, v: 3, r: 0.5, all: Math.min(11, 2.2 + v * 0.34), twist: (a.id % 2 ? 1 : -1) * Math.min(7, 2 + v * 0.2) });
      else blows.push({ x, y: y + 0.7, z, dx, dy: 0.42, dz, v: 2.5, r: 0.5, all: 6.4, twist: a.id % 2 ? 4 : -4 });
    }
    const d = new Ragdoll(rig, pose, x, y, z, yaw, scale, vx, vz, vm, blows, hold, heavy, (a.id * 0.618) % 1, new SolidSet(this.col));
    for (const b of this.blasts) if (this.t - b.t < late + 0.05) this.throwOff(d, b);
    this.dolls.push(d);
    return d;
  }

  drop(d: Ragdoll): void { const i = this.dolls.indexOf(d); if (i >= 0) { this.dolls[i] = this.dolls[this.dolls.length - 1]; this.dolls.pop(); } }

  /** One frame of a body. */
  step(d: Ragdoll, dt: number): void {
    if (d.asleep) { d.age += dt; return; }
    const far = (d.cx - this.camX) ** 2 + (d.cz - this.camZ) ** 2 > 32 * 32;
    d.cheap = far || ++this.live > this.full;
    d.step(dt, d.cheap ? undefined : this.meet);
    if (!this.pooled.has(d) && d.age > 0.5 && (d.asleep || (d.touching > 4 && d.speed < 0.8))) {
      this.pooled.add(d);
      const g = this.col.groundAt(d.cx, d.cz, d.cy + 0.25);
      this.onRest?.(d.cx, g, d.cz, d.s);
    }
  }

  /** Before the characters are posed. */
  private busX = NaN;
  private busZ = 0;
  /** The bus pushes aside what lies in its way. (Its speed from its places: co-op clients know no other.) */
  private drive(b: { x: number; y: number; z: number; yaw: number }, dt: number): void {
    const v = dt > 0 ? hyp(b.x - this.busX, b.z - this.busZ) / dt : 0;
    if (dt > 0) { this.busX = b.x; this.busZ = b.z; }
    if (v > 0.25 && v < 15) this.loose.plough(b.x, b.y, b.z, b.yaw + Math.PI, BUS_HALF.w, BUS_HALF.l, 2.6, v);
  }

  update(dt: number, cam: { x: number; y: number; z: number }): void {
    this.t += dt;
    this.camX = cam.x; this.camY = cam.y; this.camZ = cam.z;
    this.live = 0;
    while (this.hits.length && this.t - this.hits[0].t > 0.3) this.hits.shift();
    while (this.blasts.length && this.t - this.blasts[0].t > 0.3) this.blasts.shift();
    for (let i = this.due.length - 1; i >= 0; i--) if (this.due[i].t <= this.t) { const q = this.due[i]; this.due.splice(i, 1); this.throwCase(q.id, q.weapon); }
    this.casings.update(dt);
    this.dropped.update(dt, cam.x, cam.z);
    this.toppled.update(dt);
    if (this.world && this.dolls.length) this.trample(dt);
    if (this.world?.bus.active) this.drive(this.world.bus, dt);
    if (this.world) for (const r of this.world.rides.list) { const m = r.m; if (!m.lie && Math.abs(m.v) > 0.8) this.loose.plough(m.x, m.y, m.z, m.yaw + (m.v > 0 ? Math.PI : 0), 0.24, 0.8, 1.3, m.v, 17); }
    this.loose.update(dt, this.world, cam);
    if (this.world && this.full > 4) this.drips.update(dt, this.world, cam.x, cam.z);
    if (this.world) { this.crowd[0] = this.world.survivors; this.crowd[1] = this.world.zombies; swayFeet(this.crowd, cam.x, cam.z, this.full > 4 ? 8 : 0); }
  }

  /** Bodies do not lie in one another. */
  private meet = (d: Ragdoll): void => {
    this.loose.doll(d);
    const p = d.p, o = d.o, D = d.box, mr = 0.14 * (d.s + 1.3);
    for (const e of this.dolls) {
      const E = e.box;
      if (e === d || D[0] > E[3] + mr || D[3] < E[0] - mr || D[2] > E[5] + mr || D[5] < E[2] - mr || D[1] > E[4] + mr || D[4] < E[1] - mr) continue;
      const q = e.p, r = e.o, rest = e.asleep, k = rest ? 0.6 : 0.32;
      let hard = 0;
      for (let i = 0; i < DOLL_N; i++) {
        const a = i * 3, ra = DOLL_R[i] * d.s, m = ra + 0.13 * e.s, x = p[a], y = p[a + 1], z = p[a + 2];
        if (x < E[0] - m || x > E[3] + m || z < E[2] - m || z > E[5] + m || y < E[1] - m || y > E[4] + m) continue;
        for (let b = 0, j = 0; j < DOLL_N; j++, b += 3) {
          const dy = y - q[b + 1], w = ra + DOLL_R[j] * e.s;
          if (dy > w || dy < -w) continue;
          const dx = x - q[b], dz = z - q[b + 2], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= w * w || d2 < 1e-8) continue;
          const l = Math.sqrt(d2), f = ((w - l) / l) * k;
          // pushed apart, and most of the speed between them is lost
          const ux = dx * f, uy = dy * f, uz = dz * f;
          p[a] += ux; p[a + 1] += uy; p[a + 2] += uz;
          o[a] += ux * 0.9 + (p[a] - o[a]) * 0.08; o[a + 1] += uy * 0.75; o[a + 2] += uz * 0.9 + (p[a + 2] - o[a + 2]) * 0.08;
          if (rest) hard = Math.max(hard, (p[a] - o[a]) ** 2 + (p[a + 1] - o[a + 1]) ** 2 + (p[a + 2] - o[a + 2]) ** 2);
          else { q[b] -= ux; q[b + 1] -= uy; q[b + 2] -= uz; r[b] -= ux * 0.9; r[b + 1] -= uy * 0.75; r[b + 2] -= uz * 0.9; }
        }
      }
      if (rest && hard > 9e-4 && e.age - e.lay > 0.6) e.wake(); // struck at about 3 m/s
    }
  };

  /** Feet that walk over a body push it along a little. */
  private trample(dt: number): void {
    const w = this.world!;
    let budget = 2;
    for (const d of this.dolls) {
      if (d.asleep && d.age - d.lay < 2.2) continue; // trodden on a moment ago
      if (d.age < 0.7 || Math.abs(d.cx - this.camX) > 14 || Math.abs(d.cz - this.camZ) > 14) continue;
      for (let k = 0; k < 2; k++) for (const a of k ? w.survivors : w.zombies) {
        const ax = a.pos.x, az = a.pos.z;
        if (!a.alive || Math.abs(ax - d.cx) > d.reach + 0.3 || Math.abs(az - d.cz) > d.reach + 0.3 || Math.abs(a.pos.y - d.cy) > 0.7) continue;
        const sx = ax - a.prev.x, sz = az - a.prev.z, sp = hyp(sx, sz) * 60;
        if (sp < 0.5) continue;
        const R = 0.17 + a.radius * 0.25, vx = sx * 60 / sp, vz = sz * 60 / sp;
        let hit = false;
        for (let i = 0; i < DOLL_N; i++) {
          const dx = d.p[i * 3] - ax, dz = d.p[i * 3 + 2] - az, l2 = dx * dx + dz * dz;
          if (l2 > R * R || d.p[i * 3 + 1] - a.pos.y > 0.4) continue;
          if (!hit) { if (d.asleep) { if (!budget) break; budget--; d.wake(); } hit = true; }
          const l = Math.sqrt(l2) || 1e-3, f = Math.min(0.03, (R - l) * 0.35) * Math.min(1, sp / 3) * Math.min(1.5, dt * 60);
          d.nudge(i, (dx / l * 0.5 + vx) * f, 0.15 * f, (dz / l * 0.5 + vz) * f, 0.35);
        }
      }
    }
  }
}
