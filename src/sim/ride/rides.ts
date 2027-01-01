import * as THREE from 'three';
import type { PlayerInput } from '../../core/Input';
import type { RideAct } from '../../core/Events';
import { GATES } from '../../world/layout';
import { terrainY } from '../../world/terrain';
import { fell, inTheWay, resetTopple } from '../../world/topple';
import type { Survivor, Zombie } from '../actors';
import type { World } from '../World';
import type { WeaponId } from '../weapons';
import { Machine, type Controls, type Knock } from './machine';
import { Garage } from './garage';
import { RideNet } from './net';
import { CAMPAIGN_TOP, RIDE, type Need, type Post, type RideKind } from './tuning';

/** A machine that is live: somebody rides it, has ridden it, or may take it at once. All others are scenery (world/parked.ts). */
export interface Ride {
  id: number;
  kind: RideKind;
  m: Machine;
  /** actor ids: at the bars, behind (0 nobody) */
  seats: [number, number];
  /** petrol in seconds at full throttle */
  fuel: number;
  /** 100 new … 0 finished */
  hp: number;
  on: boolean;
  /** kicking the starter: progress 0..1, −1 not */
  kick: number;
  /** starts at the first kick */
  marked: boolean;
  /** on the map; looked over; what it still lacks; where it was put (garage.ts) */
  known: boolean; checked: boolean; need: Need[]; post: Post | null;
  color: [number, number, number];
  /** which number plate (world/plates.ts) */
  plate: number;
  horn: boolean;
  /** how far they have pulled the rider off, 0..1 */
  grab: number;
  /** the rider wants nobody behind (C) */
  alone: boolean;
}

/** What somebody on foot can do here. `tap`: a short press rides it, holding does the other thing. `row`: an ordinary one (world/parked.ts). */
export interface Offer { r: Ride | null; text: string; hold: number; seat: 0 | 1; act: 'mount' | 'lift' | 'check' | 'fit' | 'fill' | 'mend' | 'none' | 'row'; can: boolean; tap: boolean; row?: number }

/** What can be fired with one hand. */
export const ONE_HAND: WeaponId[] = ['pistol', 'revolver', 'smg'];
const BIG = new Set<Zombie['type']>(['brute', 'riot', 'proctor']);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** where the two sit, in the machine's own axes: metres ahead of its middle */
export const SEAT_Z = [-0.12, -0.5];

/**
 * Who rides what. The host runs all of it; in co-op a rider's own machine moves on the rider's side (drive() from
 * World.movePlayer) and the host takes its pose.
 */
export class Rides {
  list: Ride[] = [];
  private next = 1;
  private hitAt = new Map<number, number>();
  private noiseT = 0;
  private hornT = 0;
  private ctl: Controls = { throttle: 0, brake: 0, rear: false, steer: 0 };

  readonly garage: Garage;
  readonly net: RideNet;

  constructor(private w: World) { resetTopple(w.collision); this.garage = new Garage(w, this); this.net = new RideNet(w, this); }

  add(kind: RideKind, x: number, y: number, z: number, yaw: number, o: Partial<Pick<Ride, 'fuel' | 'hp' | 'marked' | 'color' | 'known' | 'checked' | 'need' | 'post'>> = {}): Ride {
    const m = new Machine(kind); m.place(x, y, z, yaw); if (this.w.mode !== 'endless') m.cap = CAMPAIGN_TOP; m.lean = m.plean = -m.spec.stand; m.steer = -m.spec.lock;
    const r: Ride = { id: this.next++, kind, m, seats: [0, 0], fuel: m.spec.tank * RIDE.marked, hp: 100, on: false, kick: -1, marked: false, known: false, checked: false, need: [], post: null, color: [0.5, 0.05, 0.04], plate: Math.abs(Math.round(x * 4) * 37 + Math.round(z * 4) * 101) % 32, horn: false, grab: 0, alone: false, ...o };
    m.fence = (q, rad, yy) => this.fence(r, q, rad, yy);
    this.list.push(r);
    return r;
  }

  /** The nearest spot to (x, z) where a machine can stand with room to get on. */
  room(x: number, z: number, y: number): [number, number, number] | null {
    const c = this.w.collision;
    for (let d = 0; d < 4; d += 0.5) for (let a = 0; a < (d ? 10 : 1); a++) {
      const px = x + Math.sin(a * 0.628) * d, pz = z + Math.cos(a * 0.628) * d, g = c.groundAt(px, pz, y + 0.6);
      if (Math.abs(g - y) < 0.6 && !c.blockedBand(px, pz, 1.1, g + 0.35, g + 1.6) && !this.list.some((r) => Math.hypot(r.m.x - px, r.m.z - pz) < 2)) return [px, g, pz];
    }
    return null;
  }

  /** Waves begin: the special ones are put out. (The campaign: Campaign.enter.) */
  deal(): void { if (this.w.mode === 'endless' && this.w.role !== 'client') this.garage.waves(); }
  clear(): void { for (const s of this.w.survivors) if (s.rideId) this.dismount(s, true); this.list = []; }

  of(s: Survivor): Ride | null { return s.rideId ? this.list.find((r) => r.id === s.rideId) ?? null : null; }
  rider(r: Ride, seat: 0 | 1): Survivor | null { return r.seats[seat] ? this.w.survivors.find((s) => s.id === r.seats[seat]) ?? null : null; }
  drives(s: Survivor): Ride | null { const r = this.of(s); return r && r.seats[0] === s.id ? r : null; }

  tell(r: Ride, act: RideAct, v = 0, p: Survivor | null = this.rider(r, 0)): void {
    this.w.events.emit('ride', { id: r.id, kind: r.kind, act, playerId: p?.id ?? 0, v, position: new THREE.Vector3(r.m.x, r.m.y + 0.5, r.m.z) });
    if (this.w.role === 'client') this.net.report(r, act, v, this.knock);
  }
  private knock: Knock | null = null;
  private say(p: Survivor, text: string, kind: 'info' | 'warn' | 'good' = 'info'): void { this.w.events.emit('message', { text, kind, to: p.id }); }

  // ---------------------------------------------------------------------------------------------
  // Getting on and off
  // ---------------------------------------------------------------------------------------------
  /** The machine somebody on foot could use now, and what it says. */
  offer(p: Survivor): Offer | null {
    if (p.rideId || p.tumbleT >= 0) return null;
    let best: Ride | null = null, bd = RIDE.reach + 0.001;
    for (const r of this.list) {
      if (Math.abs(r.m.y - p.pos.y) > 1.2 || r.m.speed > 1.5) continue;
      const s = Math.sin(r.m.yaw), c = Math.cos(r.m.yaw), dx = p.pos.x - r.m.x, dz = p.pos.z - r.m.z, f = clamp(-dx * s - dz * c, -0.6, 0.6);
      const d = Math.hypot(dx + s * f, dz + c * f);
      if (d < bd) { bd = d; best = r; }
    }
    if (!best) return null;
    const n = best.m.spec.name, d = this.rider(best, 0), o = { r: best, can: true, tap: false };
    if (d) return best.seats[1] ? null : { ...o, text: `E · Ride behind ${d.name}`, hold: 0, seat: 1, act: 'mount' };
    if (best.m.lie) return { ...o, text: `Hold E to pick the ${n} up`, hold: RIDE.liftHold, seat: 0, act: 'lift' };
    return this.garage.offer(p, best);
  }

  use(p: Survivor, o: Offer, tap = false): void {
    if (o.act === 'row') { this.garage.tryRow(p, o.row!); return; }
    const r = o.r; if (!r || o.act === 'none') return;
    if (o.act === 'mount' || tap) this.mount(p, r, o.seat);
    else if (o.act === 'lift') { r.m.lie = 0; this.tell(r, 'lift', 0, p); }
    else this.garage.use(p, o);
  }

  mount(p: Survivor, r: Ride, seat: 0 | 1): void {
    if (r.seats[seat] || p.rideId) return;
    r.seats[seat] = p.id; p.rideId = r.id; p.rideSeq++; p.rideThrown = false; r.grab = 0;
    p.vel.set(0, 0, 0); p.vy = 0; p.grounded = true; p.dodgeT = -1; p.reloadT = p.meleeT = p.throwT = p.healT = -1; p.shoveX = p.shoveZ = 0;
    p.anim.mount = { m: r.m, seat, on: 0 };
    r.known = r.checked = true;
    if (!seat) r.m.lie = 0;
    if (this.w.role === 'client') return; // (the host has told it)
    if (!seat) this.oneHand(p);
    this.tell(r, 'on', 0, p); this.net.publish(true);
  }

  /** With one hand on the bars only small guns can be used: take one. */
  private oneHand(p: Survivor): void {
    if (ONE_HAND.includes(p.slot.id)) return;
    const i = p.weapons.findIndex((q) => ONE_HAND.includes(q.id));
    if (i >= 0) { p.current = i; p.switchT = 0; this.w.events.emit('weaponSwitch', { actorId: p.id, weapon: p.slot.id }); }
  }

  /** E on the seat: get off when it is slow enough. */
  leave(p: Survivor): void {
    const r = this.of(p); if (!r) { p.rideId = 0; return; }
    if (r.m.speed > 2.6) { this.say(p, 'Brake first [S], then get off'); return; }
    this.dismount(p);
  }

  /** Off it: on a free spot beside it, or behind. */
  dismount(p: Survivor, quiet = false): void {
    const r = this.of(p); p.rideId = 0; p.anim.mount = null; p.rideSeq++; p.rideThrown = false;
    if (!r) return;
    const seat = r.seats[0] === p.id ? 0 : 1;
    r.seats[seat] = 0;
    if (!seat) { r.on = false; r.horn = false; r.kick = -1; r.m.vx *= 0.3; r.m.vz *= 0.3; this.rode.set(p.id, this.w.time); this.net.let(r); }
    const c = this.w.collision, m = r.m, s = Math.sin(m.yaw), k = Math.cos(m.yaw);
    for (const [a, f] of [[-0.72, 0], [0.72, 0], [-0.72, -0.5], [0.72, -0.5], [0, -1.35], [0, 1.4], [0, 0]]) {
      const x = m.x + k * a - s * f, z = m.z - s * a - k * f, g = c.groundAt(x, z, m.y + 0.45);
      if ((a || f) && (Math.abs(g - m.y) > 0.5 || c.blockedBand(x, z, p.radius, g + 0.46, g + 1.7))) continue;
      p.pos.set(x, g, z); break;
    }
    p.yaw = m.yaw; p.vel.set(m.vx, 0, m.vz); p.vy = 0; p.grounded = true;
    if (!quiet) this.tell(r, 'off', 0, p);
    const q = seat || this.w.role === 'client' ? null : this.rider(r, 1); if (q?.kind === 'npc') this.dismount(q, true); // a companion gets off with the driver
  }

  // ---------------------------------------------------------------------------------------------
  // Companions
  // ---------------------------------------------------------------------------------------------
  private rode = new Map<number, number>();
  /** Somebody rides, or has a moment ago: the others are a long way behind. */
  rodeOff(p: Survivor): boolean { return !!p.rideId || this.w.time - (this.rode.get(p.id) ?? -999) < RIDE.recent; }

  /** Where a companion goes to sit behind `p`, whose machine stands and has room ('on': they are on it now). Only the nearest one goes. */
  backSeat(n: Survivor, p: Survivor): THREE.Vector3 | 'on' | null {
    const r = this.drives(p); if (!r || r.seats[1] || r.alone || r.m.speed > 1.2 || r.m.lie || Math.abs(n.pos.y - r.m.y) > 1) return null;
    const m = r.m, s = Math.sin(m.yaw), c = Math.cos(m.yaw), d = Math.hypot(n.pos.x - m.x, n.pos.z - m.z); if (d > RIDE.backFrom) return null;
    for (const o of this.w.survivors) if (o !== n && o.kind === 'npc' && o.active && !o.rideId && Math.hypot(o.pos.x - m.x, o.pos.z - m.z) < d - 0.1) return null;
    if (d < 1.25) { this.mount(n, r, 1); this.w.bark(n, 'follow', 20); return 'on'; }
    const side = (n.pos.x - m.x) * c - (n.pos.z - m.z) * s > 0 ? 0.7 : -0.7;
    return _seat.set(m.x + s * 0.5 + c * side, m.y, m.z + c * 0.5 - s * side);
  }

  /** X in the saddle: the one behind gets off, or the nearest may get on. */
  company(r: Ride): void {
    const p = this.rider(r, 0), q = this.rider(r, 1); if (!p) return;
    if (q && q.kind !== 'npc') return;
    if (q && r.m.speed > 2.6) { this.say(p, 'Brake first [S], then they can get off'); return; }
    r.alone = q ? true : !r.alone;
    if (q) this.dismount(q, true);
    this.say(p, r.alone ? 'You ride alone. X: somebody may get on behind' : 'The next one beside you gets on behind');
  }

  /**
   * Thrown off, with everybody on it. Co-op: the driver's own computer decides a fall and throws the driver, the host throws
   * everybody else (`told`: the driver has reported it) and has them fly on their own computers (Survivor.rideThrown).
   */
  throwOff(r: Ride, k: Knock | null, why: 'crash' | 'grab' = 'crash', told = false): void {
    const m = r.m, w = this.w, v = k?.v ?? 0, side = m.lean > 0.05 ? 1 : m.lean < -0.05 ? -1 : Math.sin(m.x * 7 + m.z * 3) < 0 ? -1 : 1; // (not by chance: it falls to the same side everywhere)
    this.knock = k; this.tell(r, why, v); this.knock = null;
    for (const seat of [0, 1] as const) {
      const p = this.rider(r, seat); if (!p) continue;
      if (w.role === 'client' && p.id !== w.localPlayerId) continue;
      const far = this.net.remote(p);
      if (far) { this.dismount(p, true); p.rideThrown = !(told && !seat); } else this.fling(r, p, k);
      const dmg = why === 'grab' ? RIDE.grabHurt : Math.min(RIDE.hurtMost, Math.max(0, v - RIDE.hurtFrom) * RIDE.hurt);
      if (dmg > 0 && !(far && told && !seat)) this.hurt(p, Math.round(dmg));
    }
    r.on = false; r.kick = -1; r.grab = 0; r.horn = false;
    r.hp = Math.max(0, r.hp - v * RIDE.knock);
    m.tip(side);
  }
  /** One of them flies off; `k` null: pulled off. */
  fling(r: Ride, p: Survivor, k: Knock | null): void {
    const m = r.m, v = k?.v ?? 0, vx = m.ivx, vz = m.ivz, seat = p.anim.mount?.seat ?? 0, q = k?.kind === 'slip' ? 0.75 : k?.kind === 'land' ? 0.7 : 0.5;
    this.dismount(p, true);
    p.pos.set(m.x - Math.sin(m.yaw) * SEAT_Z[seat], m.y + 0.35, m.z - Math.cos(m.yaw) * SEAT_Z[seat]);
    if (k?.kind === 'wall') { p.pos.x += k.nx * 0.25; p.pos.z += k.nz * 0.25; }
    p.vel.set(vx * q, 0, vz * q); p.vy = k ? Math.min(4, 1.2 + v * 0.25) : 1; p.grounded = false; p.tumbleT = k ? 0 : 0.35;
    p.yaw = Math.hypot(vx, vz) > 1 ? Math.atan2(-vx, -vz) : m.yaw;
  }
  private hurt(p: Survivor, dmg: number): void {
    if (p.kind === 'npc') dmg *= RIDE.hurtMate;
    if (this.w.role === 'client') p.pendingFall += dmg; else this.w.damageSurvivor(p, dmg, null); }

  // ---------------------------------------------------------------------------------------------
  // Riding
  // ---------------------------------------------------------------------------------------------
  /** What a rider cannot do is taken out of the input (the player's own is left as it is). */
  private held = { } as PlayerInput;
  hands(p: Survivor, i: PlayerInput): PlayerInput {
    const r = this.of(p); if (!r) return i;
    const h = Object.assign(this.held, i); h.jump = h.dodge = h.melee = h.command = false;
    if (r.seats[0] !== p.id) return h;
    h.grenade = h.heal = h.swapThrow = false;
    const ok = ONE_HAND.includes(p.slot.id) && Math.abs(wrap(i.yaw - r.m.yaw)) < RIDE.sideArm;
    if (!ok) h.fire = h.aim = false;
    if (h.weaponSlot >= 0 || h.weaponScroll) {
      const n = p.weapons.length; let t = h.weaponSlot >= 0 ? h.weaponSlot : -1;
      if (h.weaponScroll) for (let q = 1; q < n && t < 0; q++) { const c = (p.current + h.weaponScroll * q + n * q) % n; if (ONE_HAND.includes(p.weapons[c].id)) t = c; }
      h.weaponScroll = 0; h.weaponSlot = t;
      if (t >= 0 && p.weapons[t] && !ONE_HAND.includes(p.weapons[t].id)) { h.weaponSlot = -1; if (this.w.role !== 'client') this.say(p, 'One hand stays on the bars: pistol, revolver or SMG', 'warn'); }
    }
    return h;
  }

  /** One tick at the bars (or behind, where there is nothing to do). Runs on the rider's own machine. */
  drive(p: Survivor, i: PlayerInput, dt: number): void {
    const r = this.of(p); if (!r) { p.rideId = 0; return; }
    const mt = p.anim.mount; if (mt) mt.on = Math.min(1, mt.on + dt / RIDE.mount);
    if (r.seats[0] !== p.id) return;
    const m = r.m, c = this.ctl, ready = !mt || mt.on >= 1;
    c.throttle = ready && i.moveZ > 0 ? i.moveZ : 0; c.brake = ready && i.moveZ < 0 ? -i.moveZ : 0; c.rear = i.brake; c.steer = i.moveX;
    r.horn = i.horn; if (!r.fuel) r.on = false;
    // the starter: by itself once somebody sits on it or opens the throttle
    if (!r.on && ready && r.kick < 0 && (c.throttle > 0 || (r.marked && m.speed < 1)) && r.fuel > 0 && r.hp > 0 && !r.need.length) { r.kick = 0; this.tell(r, 'kick'); }
    if (r.kick >= 0) {
      r.kick += dt / RIDE.kick;
      if (r.kick >= 1) { r.kick = -1; if (r.marked || this.w.rand() < m.spec.start) { r.on = true; this.tell(r, 'catch'); } else this.tell(r, 'fail'); }
    }
    const load = !r.on ? 0 : r.hp < RIDE.wornAt ? RIDE.worn : 1, people = r.seats[1] ? 2 : 1;
    const ox = m.x, oz = m.z;
    this.sweep(r, dt);
    const k = m.step(c, dt, this.w.collision, load, people, this.w.env.rain);
    this.keepIn(m, ox, oz);
    if (k) { this.throwOff(r, k); return; }
    if (m.bump > 1.2) this.tell(r, 'bump', m.bump);
    if (m.thump > 2) this.tell(r, 'land', m.thump);
    if (m.wedged > 2.5 && m.free()) this.say(p, 'You lift it clear');
  }

  /** What is light and stands in the way flies off. */
  sweep(r: Ride, dt: number): void {
    const m = r.m, v = m.speed, T = RIDE; if (v < T.sweep) return;
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), e = m.spec.half * Math.sign(m.v || 1), k = dt + 0.12 / v;
    inTheWay(this.w.collision, m.x + s * e, m.z + c * e, m.x - s * e + m.vx * k, m.z - c * e + m.vz * k, 0.3, m.y + 0.05, (i, t) => {
      fell(this.w.collision, i); if (this.w.role === 'host') { this.w.shared.felled.push(i); this.w.touch(); }
      this.w.events.emit('topple', { i, vx: m.vx, vz: m.vz, position: new THREE.Vector3(m.x - s * e, m.y + 0.4, m.z - c * e) });
      const q = 1 - t.kg / (t.kg + T.mass); m.vx *= q; m.vz *= q; m.lean += (this.w.rand() - 0.5) * 0.006 * t.kg;
      r.hp = Math.max(0, r.hp - t.kg * T.sweepWear);
    });
  }

  /** What holds a player back at a deadly fall or at the end of the map (World.abyss) holds a machine back, at either wheel. */
  private keepIn(m: Machine, ox: number, oz: number): void {
    const d = Math.hypot(m.x - ox, m.z - oz); if (d < 1e-5) return;
    const e = m.spec.half * (m.v < 0 ? -1 : 1), s = Math.sin(m.yaw), c = Math.cos(m.yaw);
    if (!this.w.abyss(m.x - s * e, m.y + 0.3, m.z - c * e, ox, oz) && !this.w.abyss(m.x, m.y + 0.3, m.z, ox, oz)) return; // (+0.3: between its wheels a machine may hang below an edge)
    m.x = ox; m.z = oz; m.vx = m.vz = m.v = 0;
  }

  /** Rolling over the ground after a fall: no control. */
  tumble(p: Survivor, dt: number): void {
    p.tumbleT += dt / RIDE.tumble;
    const ox = p.pos.x, oz = p.pos.z;
    p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;
    if (this.w.levels) this.w.keepIn(p, ox, oz);
    const x = p.pos.x, z = p.pos.z;
    this.w.moveBody(p, dt);
    if (Math.hypot(p.pos.x - x, p.pos.z - z) > 0.02) { p.vel.x *= 0.6; p.vel.z *= 0.6; }
    const q = Math.max(0, 1 - dt * (p.grounded ? 3.2 : 0.3)); p.vel.x *= q; p.vel.z *= q;
    if (p.tumbleT >= 1) { p.tumbleT = -1; p.vel.set(0, 0, 0); p.grace = Math.max(p.grace, 0.5); }
  }

  // ---------------------------------------------------------------------------------------------
  // Every tick
  // ---------------------------------------------------------------------------------------------
  snapshotPrev(): void { for (const r of this.list) r.m.snapshotPrev(); }

  /** Before the survivors act. */
  update(dt: number): void {
    const w = this.w;
    this.garage.update(dt); this.net.publish();
    for (const r of this.list) {
      for (const seat of [0, 1] as const) {
        const p = this.rider(r, seat);
        if (!p) { if (r.seats[seat] && !seat && r.m.speed > 1) r.m.tip(Math.sign(r.m.lean) || 1); r.seats[seat] = 0; continue; } // (they have left the game)
        if (!p.active) { const v = r.m.speed; this.dismount(p, true); if (!seat) r.m.tip(v > 1 ? Math.sign(r.m.lean) || 1 : 1); }
      }
      if (!r.seats[0]) { const ox = r.m.x, oz = r.m.z; r.on = false; r.m.idle(dt, w.collision); this.keepIn(r.m, ox, oz); continue; }
      if (r.on) {
        r.fuel = Math.max(0, r.fuel - dt * (0.33 + 0.67 * r.m.throttle));
        if (!r.fuel) { r.on = false; this.tell(r, 'dry'); const p = this.rider(r, 0); if (p) this.say(p, 'Out of petrol', 'warn'); }
      }
    }
    this.hornT -= dt;
    for (const r of this.list) if (r.horn && r.seats[0] && this.hornT <= 0) { this.hornT = RIDE.hornEvery; w.noise(_at.set(r.m.x, r.m.y, r.m.z), RIDE.horn, 1); }
    if ((this.noiseT -= dt) <= 0) {
      this.noiseT = RIDE.hearEvery;
      for (const r of this.list) if (r.on) w.noise(_at.set(r.m.x, r.m.y, r.m.z), (RIDE.hearIdle + (RIDE.hearFull - RIDE.hearIdle) * Math.max(r.m.throttle, r.m.rpm)) * r.m.spec.loud, 0.9);
    }
  }

  /** After everybody has moved: who is in the way, who pulls, and the riders on their seats. */
  settle(dt: number): void {
    for (const r of this.list) {
      if (r.seats[0] || r.m.speed > 1) this.ram(r);
      if (r.seats[0]) this.pull(r, dt);
      this.seat(r);
    }
  }

  /** Co-op, the rider's own computer: what its machine runs into is felt here at once; what it does to them, the host says. */
  settleOwn(p: Survivor): void { const r = this.drives(p); if (r) { this.ram(r); if (this.of(p)) this.seat(r); } }

  seat(r: Ride): void {
    const m = r.m;
    for (const seat of [0, 1] as const) {
      const p = this.rider(r, seat); if (!p) continue;
      const f = SEAT_Z[seat] - SEAT_Z[0];
      p.pos.set(m.x - Math.sin(m.yaw) * f, m.y, m.z - Math.cos(m.yaw) * f);
      p.prev.set(m.px - Math.sin(m.pyaw) * f, m.py, m.pz - Math.cos(m.pyaw) * f);
      p.yaw = m.yaw; p.prevYaw = m.pyaw; p.vel.set(m.vx, 0, m.vz); p.vy = 0; p.grounded = true;
    }
  }

  /** Infected in front of the wheel: knocked over at speed, a dead stop against the big ones, pushed aside when slow. */
  private ram(r: Ride): void {
    const w = this.w, m = r.m, T = RIDE, s = Math.sin(m.yaw), c = Math.cos(m.yaw), by = this.rider(r, 0), here = w.role === 'client', far = this.net.remote(by), wide = far ? 0.2 : 0; // (a guest meets them where they were a moment ago)
    const near = (f: (z: Zombie) => void): void => { if (!here) w.forZombiesNear(m.x, m.z, 2.4, f); else for (const z of w.zombies) if (Math.abs(z.pos.x - m.x) < 2.4 && Math.abs(z.pos.z - m.z) < 2.4) f(z); };
    near((z) => {
      if (!z.alive || z.mantle || Math.abs(z.pos.y - m.y) > 1.2) return;
      const dx = z.pos.x - m.x, dz = z.pos.z - m.z, f = -dx * s - dz * c, a = dx * c - dz * s, L = 0.85 + z.radius + wide, W = 0.26 + z.radius + wide;
      if (Math.abs(f) > L || Math.abs(a) > W) return;
      const v = Math.abs(m.v), ahead = f * Math.sign(m.v || 1) > 0, big = BIG.has(z.type);
      if (v >= T.runFrom && ahead && !r.m.lie) {
        if (w.time - (this.hitAt.get(z.id) ?? -9) < 0.8) return;
        this.hitAt.set(z.id, w.time);
        const dir = _dir.set(-s * 0.9 + (c * Math.sign(a || 1)) * 0.35, 0.1, -c * 0.9 - (s * Math.sign(a || 1)) * 0.35).normalize();
        const dmg = T.runHit + T.runMore * (v - T.runFrom);
        if (!here) w.damageZombie(z, dmg, by, _at.set(z.pos.x, z.pos.y + 0.8, z.pos.z), dir, false, null, 'ride');
        if (!z.alive && !here) w.events.emit('special', { id: z.id, type: z.type, act: 'runover', position: z.pos.clone(), vx: m.vx, vz: m.vz });
        this.tell(r, 'ram', v);
        r.hp = Math.max(0, r.hp - T.runWear * m.spec.wear * (big ? 4 : 1));
        if (big) {
          const fall = v > T.bigFall && !far; z.stunT = Math.max(z.stunT, z.type === 'proctor' ? 0.2 : 0.7);
          m.ivx = m.vx; m.ivz = m.vz;
          if (fall) { m.vx *= 0.1; m.vz *= 0.1; this.throwOff(r, { kind: 'wall', v: v * 0.85, nx: -dx / (Math.hypot(dx, dz) || 1), nz: -dz / (Math.hypot(dx, dz) || 1) }); } else { m.vx *= 1 - T.bigCost; m.vz *= 1 - T.bigCost; }
          return;
        }
        const cost = Math.max(0.04, T.runCost - T.runCostV * v) * m.spec.plough; m.vx *= 1 - cost; m.vz *= 1 - cost;
        m.lean += (w.rand() - 0.5) * 0.12;
        if (z.alive) { z.stunT = Math.max(z.stunT, 1.3); z.knock.set(dir.x * 3, 0, dir.z * 3); if (z.state === 'attack') { z.attackT = -1; z.anim.attackP = -1; } }
        return;
      }
      // slow: shoulder against shoulder
      const ow = W - Math.abs(a), ol = L - Math.abs(f), k = big ? 0.15 : 0.55;
      const nx = ow < ol ? c * Math.sign(a || 1) * ow : -s * Math.sign(f) * ol, nz = ow < ol ? -s * Math.sign(a || 1) * ow : -c * Math.sign(f) * ol;
      if (!here) { z.pos.x += nx * k; z.pos.z += nz * k; w.collision.resolveBody(z.pos, z.radius, z.pos.y, z.height); }
      if (ol <= ow || ahead) { m.vx *= 0.97; m.vz *= 0.97; }
      if (ol <= ow) { m.x -= nx * (1 - k) * 0.5; m.z -= nz * (1 - k) * 0.5; }
    });
    if (this.hitAt.size > 200) this.hitAt.clear();
  }

  /** A slow rider in a crowd is dragged off the seat. */
  private pull(r: Ride, dt: number): void {
    const T = RIDE, m = r.m; let n = 0;
    if (m.speed < T.grabV) this.w.forZombiesNear(m.x, m.z, 2, (z) => { if (z.alive && !z.dormant && z.stunT < 0.2 && !z.mantle && z.anim.act !== 'kneel' && Math.abs(z.pos.y - m.y) < 1.2 && Math.hypot(z.pos.x - m.x, z.pos.z - m.z) < T.grabReach) n++; });
    r.grab = n ? r.grab + ((n > 1 ? n : 0.45) * dt) / T.grabT / 2 : Math.max(0, r.grab - dt * 1.5);
    if (r.grab >= 1) { m.ivx = m.vx; m.ivz = m.vz; this.throwOff(r, null, 'grab'); }
  }

  /** Other machines, the bus and the line of the gates: no vehicle leaves the campus, whatever state its gates are in. */
  private fence(r: Ride, q: { x: number; z: number }, rad: number, y: number): void {
    for (const g of GATES) {
      const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], l = Math.hypot(dx, dz), t = ((q.x - g.a[0]) * dx + (q.z - g.a[1]) * dz) / (l * l);
      if (t < -0.15 || t > 1.15) continue;
      const inw = this.w.gates.find((o) => o.id === g.id)?.inward; if (!inw) continue;
      const d = (q.x - g.a[0]) * inw[0] + (q.z - g.a[1]) * inw[1];
      if (d < rad + 0.25 && d > -2) { q.x += inw[0] * (rad + 0.25 - d); q.z += inw[1] * (rad + 0.25 - d); }
    }
    if (this.w.bus.active) { _body.pos.x = q.x; _body.pos.y = y; _body.pos.z = q.z; _body.radius = rad; this.w.bus.pushOut(_body); q.x = _body.pos.x; q.z = _body.pos.z; }
    for (const o of this.list) {
      if (o === r || Math.abs(o.m.y - y) > 1) continue;
      const s = Math.sin(o.m.yaw), c = Math.cos(o.m.yaw), dx = q.x - o.m.x, dz = q.z - o.m.z, f = clamp(-dx * s - dz * c, -0.6, 0.6), ex = dx + s * f, ez = dz + c * f, d = Math.hypot(ex, ez), min = rad + 0.24;
      if (d < min && d > 1e-4) { q.x += (ex / d) * (min - d); q.z += (ez / d) * (min - d); }
    }
  }

  /** Keep people on foot out of standing machines. */
  pushOut(p: { pos: THREE.Vector3; radius: number }): void {
    for (const r of this.list) {
      const m = r.m; if (Math.abs(m.y - p.pos.y) > 1 || m.lie) continue;
      const s = Math.sin(m.yaw), c = Math.cos(m.yaw), dx = p.pos.x - m.x, dz = p.pos.z - m.z;
      if (dx * dx + dz * dz > 3) continue;
      const f = clamp(-dx * s - dz * c, -0.62, 0.62), ex = dx + s * f, ez = dz + c * f, d = Math.hypot(ex, ez), min = p.radius + 0.2;
      if (d < min && d > 1e-4) { p.pos.x += (ex / d) * (min - d); p.pos.z += (ez / d) * (min - d); }
    }
  }
}
const _seat = new THREE.Vector3(), _at = new THREE.Vector3(), _dir = new THREE.Vector3(), _body = { pos: { x: 0, y: 0, z: 0 }, radius: 0.3 };
