import * as THREE from 'three';
import { CARS, GAS, type GasBottle, type ParkedCar } from '../world/hot';
import type { Survivor, Zombie } from './actors';
import { wake } from './enemies';
import type { LayeredNav } from './LayeredNav';
import type { Lure } from './shared';
import type { World } from './World';

/**
 * Using what the infected are against them (docs/STORY.md: each is stuck in its strongest habit, plus a thirst).
 *   Roll call   shout "Attendance!": whoever hears it stops, puts a hand up and answers "Present, sir."
 *   Cans        a thrown can of Smriti Plus: the thirsty crowd round it and notice nothing else
 *   Car alarms  hit a parked car: everybody within earshot goes to look at it
 *   Gas         cylinders beside the food stalls: a hit makes one hiss, then it goes up and takes its neighbours along
 */
export const ROLL = { range: 16, hold: 3.2, cooldown: 40, /** the same one falls for it again after */ again: 22, noise: 22 };
export const CAN = { max: 4, radius: 14, time: 8 };
export const ALARM = { radius: 42, time: 14 };
export const GAS_BLAST = { fuse: 1.25, radius: 6.2, damage: 420, hurt: 58 };

const _p = new THREE.Vector3();
const _d = { x: 0, z: 0, y: 0 };

/** Distance from (x, z) to a lure's edge: cars are boxes, the rest are points. */
function reach(L: Lure, x: number, z: number): number {
  const dx = x - L.x, dz = z - L.z;
  if (!L.hw) return Math.hypot(dx, dz);
  const c = Math.cos(L.yaw!), s = Math.sin(L.yaw!);
  const lx = Math.abs(dx * c - dz * s) - L.hw, lz = Math.abs(dx * s + dz * c) - L.hl!;
  return Math.hypot(Math.max(0, lx), Math.max(0, lz));
}

export class Tricks {
  private nextId = 1;
  private scanT = 0;
  private fieldT = 0;
  /** hissing bottles: seconds left, and who hit them */
  private hiss = new Map<string, { t: number; by: number }>();

  constructor(private w: World) {}

  // ------------------------------------------------------------------------------------------------ lures
  add(kind: Lure['kind'], x: number, y: number, z: number, r: number, secs: number, car?: ParkedCar): Lure {
    const w = this.w;
    const L: Lure = { id: this.nextId++, kind, x, y, z, r, from: w.time, until: w.time + secs };
    if (car) { L.yaw = car.yaw; L.hw = car.hw; L.hl = car.hl; }
    w.shared.lures.push(L);
    w.touch();
    this.scanT = this.fieldT = 0;
    w.events.emit('lure', { id: L.id, kind, position: new THREE.Vector3(x, y, z), secs });
    return L;
  }

  private targets(): { x: number; y: number; z: number }[] {
    const out: { x: number; y: number; z: number }[] = [];
    for (const L of this.w.shared.lures) {
      if (!L.hw) { out.push({ x: L.x, y: L.y, z: L.z }); continue; }
      // the car itself is solid: aim for the ground on its four sides
      const c = Math.cos(L.yaw!), s = Math.sin(L.yaw!), a = L.hw + 0.8, b = L.hl! + 0.8;
      for (const [lx, lz] of [[a, 0], [-a, 0], [0, b], [0, -b]]) out.push({ x: L.x + lx * c + lz * s, y: L.y, z: L.z - lx * s + lz * c });
    }
    return out;
  }

  private nearest(z: Zombie): Lure | null {
    let best: Lure | null = null, bd = Infinity;
    for (const L of this.w.shared.lures) {
      const d = reach(L, z.pos.x, z.pos.z) + Math.abs(L.y - z.pos.y) * 3;
      if (d < Math.min(bd, L.r * 1.5)) { bd = d; best = L; }
    }
    return best;
  }

  private falls(z: Zombie, L: Lure): boolean {
    if (!z.alive || z.lured || z.exam || z.type === 'proctor' || z.mantle || z.actT >= 0 || z.answerT > 0) return false;
    if (L.kind === 'can' && (z.type === 'brute' || z.type === 'riot' || z.type === 'screamer')) return false;
    if (reach(L, z.pos.x, z.pos.z) + Math.abs(L.y - z.pos.y) * (L.kind === 'can' ? 4 : 1) > L.r) return false;
    // it already has its hands on somebody
    if (!z.dormant) for (const s of this.w.survivors) if (s.active && !s.civil && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 2.6 && Math.abs(s.pos.y - z.pos.y) < 1.5) return false;
    return true;
  }

  update(dt: number): void {
    const w = this.w, lures = w.shared.lures;
    for (const [key, h] of this.hiss) { h.t -= dt; if (h.t <= 0) { this.hiss.delete(key); const b = GAS.find((q) => q.key === key); if (b) this.explode(b, h.by); } }
    if (!lures.length) return;
    for (let i = lures.length - 1; i >= 0; i--) if (w.time >= lures[i].until) { w.events.emit('lureEnd', { id: lures[i].id, kind: lures[i].kind }); lures.splice(i, 1); w.touch(); }
    if (!lures.length) return;
    if ((this.fieldT -= dt) <= 0) { this.fieldT = 1.5; w.nav.request('lure', this.targets(), 1400); }
    if ((this.scanT -= dt) > 0) return;
    this.scanT = 0.35;
    for (const L of lures) for (const z of w.zombies) if (this.falls(z, L)) {
      z.lured = z.dormant ? 1 : 2;
      if (!z.dormant) w.loseInterest(z);
      z.wakeT = 0; z.commute = 0; z.targetId = 0; z.senseT = 0.4 + w.rand() * 0.4;
      z.anim.act = 'wander';
    }
  }

  /** One tick of being drawn to something; false when it is over and the usual life goes on. */
  follow(z: Zombie, dt: number): boolean {
    const w = this.w, a = z.anim;
    const L = this.nearest(z);
    if (!L) { this.release(z); return false; }
    z.pos.x += z.knock.x * dt * 6; z.pos.z += z.knock.z * dt * 6;
    z.knock.multiplyScalar(Math.max(0, 1 - dt * 7));
    if ((z.senseT -= dt) <= 0) {
      z.senseT = 0.3;
      for (const s of w.survivors) {
        if (!s.active || s.civil) continue;
        if (Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) > (L.kind === 'can' ? 1.25 : 2) || Math.abs(s.pos.y - z.pos.y) > 1.4) continue;
        z.lured = 0; a.attackP = -1;
        wake(w, z, 0.1);
        return false;
      }
    }
    const d = reach(L, z.pos.x, z.pos.z);
    const stop = (L.kind === 'can' ? 0.75 : L.hw ? 0.55 : 1.5) + (z.id % 5) * (L.kind === 'can' ? 0.2 : 0.3);
    if (d < stop && Math.abs(L.y - z.pos.y) < 1.8) {
      z.vel.x *= Math.max(0, 1 - dt * 6); z.vel.z *= Math.max(0, 1 - dt * 6);
      const want = Math.atan2(-(L.x - z.pos.x), -(L.z - z.pos.z)), e = Math.atan2(Math.sin(want - z.yaw), Math.cos(want - z.yaw));
      z.yaw += Math.sign(e) * Math.min(Math.abs(e), dt * 5);
      if (L.kind === 'can') a.act = 'eat';
      else {
        // hammering on whatever makes the noise
        a.act = 'none';
        z.bang += dt / (0.95 + (z.id % 4) * 0.12);
        if (z.bang >= 1) { z.bang = -0.15 * (z.id % 3); w.events.emit('special', { id: z.id, type: z.type, act: L.hw ? 'bang' : 'paw', position: z.pos.clone() }); }
        a.attackP = Math.max(0, z.bang);
      }
      w.collideWalker(z, dt);
      a.speed = Math.hypot(z.vel.x, z.vel.z);
      return true;
    }
    a.attackP = -1;
    a.act = 'wander';
    _d.y = -Infinity;
    const gi = (w.nav as LayeredNav).descend('lure', z.pos.x, z.pos.z, _d, z.pos.y);
    let dx = _d.x, dz = _d.z;
    if (gi === -2 || (gi >= 0 && !w.gates[gi]?.broken)) {
      // the way there is not known yet, or there is none
      if (w.time - L.from > 1.2 && d > 5) { this.release(z); return false; }
      const l = Math.hypot(L.x - z.pos.x, L.z - z.pos.z) || 1;
      dx = (L.x - z.pos.x) / l; dz = (L.z - z.pos.z) / l;
    } else if (_d.y > -Infinity && w.tryClimb(z, dx, dz, _d.y, 1.3)) return true;
    w.steer(z, dx, dz, z.type === 'runner' ? 3.4 : z.type === 'crawler' ? 0.9 : 1.75 + (z.id % 5) * 0.08, dt);
    return true;
  }

  private release(z: Zombie): void {
    const w = this.w, hunted = z.lured === 2;
    z.lured = 0;
    z.anim.attackP = -1;
    z.homeX = z.pos.x; z.homeZ = z.pos.z;
    z.anim.act = z.id % 3 ? 'wander' : 'idle';
    z.senseT = 0.8 + w.rand();
    if (!z.dormant) return;
    // a wave has to end (and so has the attack on the gate): there they pick the scent up again; at night on campus they stay where they ended up
    if (hunted && (w.mode === 'endless' || z.siege)) wake(w, z, 0.6 + w.rand() * 1.6);
  }

  // ------------------------------------------------------------------------------------------------ roll call
  /** "Attendance!" */
  rollCall(p: Survivor): void {
    const w = this.w;
    if (p.sinceShout < ROLL.cooldown || !p.active || w.shared.scene) return;
    p.sinceShout = 0;
    let n = 0, hall = 0;
    for (const z of w.zombies) {
      if (!z.alive || z.mantle || z.actT >= 0 || (z.type !== 'walker' && z.type !== 'runner' && z.type !== 'crawler')) continue;
      const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z);
      if (d > ROLL.range * (z.exam ? 1.5 : 1) || Math.abs(z.pos.y - p.pos.y) > 3.5 || w.time - z.answeredAt < ROLL.again) continue;
      z.answerT = ROLL.hold + 0.12 + d * 0.022 + w.rand() * 0.45;
      z.answeredAt = w.time;
      z.callYaw = Math.atan2(-(p.pos.x - z.pos.x), -(p.pos.z - z.pos.z));
      if (z.attackT >= 0) { z.attackT = -1; z.anim.attackP = -1; }
      n++;
      if (z.exam) hall++;
    }
    w.events.emit('shout', { playerId: p.id, position: p.pos.clone(), voice: p.voice, answered: n, hall });
    if (!hall) w.noise(p.pos, ROLL.noise, 1.2);
    w.boss.heard(p);
  }

  /** One tick of answering; false while the shout has not sunk in yet. */
  answer(z: Zombie, dt: number): boolean {
    const w = this.w, a = z.anim;
    z.answerT -= dt;
    if (z.answerT > ROLL.hold) return false;
    if (z.answerT <= 0) {
      z.answerT = 0;
      a.actP = -1;
      // an attendance call is part of an exam: they sign and go on writing, deaf for a while
      if (z.exam && z.dormant) { a.act = 'write'; z.heed = -1.5; } else { a.act = z.dormant ? 'wander' : 'none'; if (z.dormant) wake(w, z, 0.2 + w.rand() * 0.6); }
      return false;
    }
    a.act = 'answer';
    a.actP = 1 - z.answerT / ROLL.hold;
    z.vel.x *= Math.max(0, 1 - dt * 7); z.vel.z *= Math.max(0, 1 - dt * 7);
    if (!z.exam) { const e = Math.atan2(Math.sin(z.callYaw - z.yaw), Math.cos(z.callYaw - z.yaw)); z.yaw += Math.sign(e) * Math.min(Math.abs(e), dt * 3.5); }
    z.pos.x += z.knock.x * dt * 6; z.pos.z += z.knock.z * dt * 6;
    z.knock.multiplyScalar(Math.max(0, 1 - dt * 7));
    w.collideWalker(z, dt);
    a.speed = Math.hypot(z.vel.x, z.vel.z);
    return true;
  }

  // ------------------------------------------------------------------------------------------------ cars
  /** A bullet or the bat met metal at (x, z): a parked car wakes the neighbourhood, once. */
  dent(x: number, z: number, y: number): boolean {
    const w = this.w;
    for (const c of CARS) {
      if (Math.abs(c.x - x) > 3.2 || Math.abs(c.z - z) > 3.2 || y > c.y + c.h + 0.4 || y < c.y - 0.5) continue;
      if (reach({ x: c.x, z: c.z, yaw: c.yaw, hw: c.hw, hl: c.hl } as Lure, x, z) > 0.18) continue;
      if (w.shared.spent.includes(c.key)) return false;
      w.shared.spent.push(c.key);
      this.add('alarm', c.x, c.y, c.z, ALARM.radius, ALARM.time, c);
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------------------------------------------ gas
  gone(b: GasBottle): boolean { return this.w.shared.spent.includes(b.key); }

  /** First bottle along a ray (distance), or null. */
  ray(o: THREE.Vector3, d: THREE.Vector3, max: number): { b: GasBottle; t: number } | null {
    let best: { b: GasBottle; t: number } | null = null;
    for (const b of GAS) {
      const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z, t = dx * d.x + dy * d.y + dz * d.z;
      if (t < 0.2 || t > max + 0.35 || (best && t > best.t)) continue;
      if (Math.hypot(dx - d.x * t, dz - d.z * t) > 0.24 || Math.abs(dy - d.y * t) > 0.42 || this.gone(b)) continue;
      best = { b, t };
    }
    return best;
  }

  ignite(b: GasBottle, by: number, fuse = GAS_BLAST.fuse): void {
    if (this.hiss.has(b.key) || this.gone(b)) return;
    this.hiss.set(b.key, { t: fuse, by });
    this.w.shared.hissing = [...this.hiss.keys()];
    this.w.touch();
    this.w.events.emit('special', { id: 0, type: 'gas', act: 'hiss', position: new THREE.Vector3(b.x, b.y, b.z) });
  }

  /** Fire or a blast at a point sets off what stands near it. */
  heat(x: number, y: number, z: number, r: number, by: number, fuse: number): void {
    for (const b of GAS) if (Math.hypot(b.x - x, b.z - z) < r && Math.abs(b.y - y) < 2.5) this.ignite(b, by, fuse * (0.6 + 0.8 * this.w.rand()));
  }

  private explode(b: GasBottle, by: number): void {
    const w = this.w, G = GAS_BLAST;
    w.shared.spent.push(b.key);
    w.shared.hissing = [...this.hiss.keys()];
    w.touch();
    if (b.cyl >= 0) w.collision.cyls[b.cyl].enabled = false;
    _p.set(b.x, b.y, b.z);
    w.blast({ x: b.x, y: b.y, z: b.z, radius: G.radius, damage: G.damage, owner: by, cause: 'lpg', hurt: G.hurt });
    w.hazards.add('fire', b.x, b.y - 0.3, b.z, 2.6, 6, by);
    this.heat(b.x, b.y, b.z, G.radius * 0.8, by, 0.45);
  }
}
