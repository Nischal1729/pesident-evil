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
  /** actor ids: who drives, then whoever else sits on or in it (0 nobody) */
  seats: number[];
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
export interface Offer { r: Ride | null; text: string; hold: number; seat: number; act: 'mount' | 'lift' | 'push' | 'check' | 'fit' | 'fill' | 'mend' | 'none' | 'row'; can: boolean; tap: boolean; row?: number }

/** What can be fired with one hand. */
export const ONE_HAND: WeaponId[] = ['pistol', 'revolver', 'smg'];
const BIG = new Set<Zombie['type']>(['brute', 'riot', 'proctor']);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** where the two on two wheels sit, in the machine's own axes: metres ahead of its middle */
export const SEAT_Z = [-0.12, -0.5];
/** Where a rider is, from the middle of the machine: [to the right, ahead]. */
const spot = (m: Machine, seat: number): readonly [number, number] => m.spec.body?.seats[seat] ?? [0, (SEAT_Z[seat] ?? SEAT_Z[1]) - SEAT_Z[0]];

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
    const r: Ride = { id: this.next++, kind, m, seats: (m.spec.body?.seats ?? SEAT_Z).map(() => 0), fuel: m.spec.tank * RIDE.marked, hp: 100, on: false, kick: -1, marked: false, known: false, checked: false, need: [], post: null, color: [0.5, 0.05, 0.04], plate: Math.abs(Math.round(x * 4) * 37 + Math.round(z * 4) * 101) % 32, horn: false, grab: 0, alone: false, ...o };
    m.fence = (q, rad, yy) => this.fence(r, q, rad, yy);
    this.list.push(r);
    return r;
  }

  /** The nearest spot to (x, z) where a machine can stand with room to get on. */
  room(x: number, z: number, y: number, wide = 1.1): [number, number, number] | null {
    const c = this.w.collision;
    for (let d = 0; d < 4; d += 0.5) for (let a = 0; a < (d ? 10 : 1); a++) {
      const px = x + Math.sin(a * 0.628) * d, pz = z + Math.cos(a * 0.628) * d, g = c.groundAt(px, pz, y + 0.6);
      if (Math.abs(g - y) < 0.6 && !c.blockedBand(px, pz, wide, g + 0.35, g + 1.6) && !this.list.some((r) => Math.hypot(r.m.x - px, r.m.z - pz) < wide + r.m.size[0] + r.m.size[1])) return [px, g, pz];
    }
    return null;
  }

  /** Waves begin: the special ones are put out. (The campaign: Campaign.enter.) */
  deal(): void { if (this.w.mode === 'endless' && this.w.role !== 'client') this.garage.waves(); }
  clear(): void { for (const s of this.w.survivors) if (s.rideId) this.dismount(s, true); this.list = []; }

  of(s: Survivor): Ride | null { return s.rideId ? this.list.find((r) => r.id === s.rideId) ?? null : null; }
  rider(r: Ride, seat: number): Survivor | null { return r.seats[seat] ? this.w.survivors.find((s) => s.id === r.seats[seat]) ?? null : null; }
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
    let best: Ride | null = null, bd = RIDE.reach - 0.239;
    for (const r of this.list) {
      if (Math.abs(r.m.y - p.pos.y) > 1.2 || r.m.speed > 1.5) continue;
      const d = this.gap(r.m, p.pos.x, p.pos.z);
      if (d < bd) { bd = d; best = r; }
    }
    if (!best) return null;
    const n = best.m.spec.name, d = this.rider(best, 0), o = { r: best, can: true, tap: false };
    if (d) { const seat = this.free(best, p.pos.x, p.pos.z); return seat < 0 ? null : { ...o, text: best.m.spec.body ? `E · Get in with ${d.name}` : `E · Ride behind ${d.name}`, hold: 0, seat, act: 'mount' }; }
    if (best.m.lie) return { ...o, text: `Hold E to pick the ${n} up`, hold: RIDE.liftHold, seat: 0, act: 'lift' };
    const q = this.garage.offer(p, best);
    // one that cannot drive any more must not stand in the way for good
    return q.act === 'none' && best.m.spec.body && !best.need.length ? { ...o, text: `${q.text}. Hold E to push it`, hold: 0.5, seat: 0, act: 'push' } : q;
  }
  /** How far somebody at (x, z) is from its outside. */
  gap(m: Machine, x: number, z: number): number {
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), dx = x - m.x, dz = z - m.z, [l, r] = m.size, f = clamp(-dx * s - dz * c, -l, l);
    return Math.hypot(dx + s * f, dz + c * f) - r;
  }
  /** The free seat beside the driver that is nearest to (x, z), −1: none. */
  private free(r: Ride, x: number, z: number): number {
    const m = r.m, s = Math.sin(m.yaw), c = Math.cos(m.yaw); let best = -1, bd = 99;
    for (let i = 1; i < r.seats.length; i++) if (!r.seats[i]) { const [a, f] = spot(m, i), d = Math.hypot(m.x + c * a * 2.4 - s * f - x, m.z - s * a * 2.4 - c * f - z) + (i === 3 && r.kind === 'auto' ? 0.8 : 0); if (d < bd) { bd = d; best = i; } } // (the middle of the bench last)
    return best;
  }

  use(p: Survivor, o: Offer, tap = false): void {
    if (o.act === 'row') { this.garage.tryRow(p, o.row!); return; }
    const r = o.r; if (!r || o.act === 'none') return;
    if (o.act === 'mount' || tap) this.mount(p, r, o.seat);
    else if (o.act === 'lift') { r.m.lie = 0; this.tell(r, 'lift', 0, p); }
    else if (o.act === 'push') { const m = r.m, s = Math.sin(m.yaw), c = Math.cos(m.yaw), to = (p.pos.x - m.x) * -s + (p.pos.z - m.z) * -c > 0 ? -1 : 1; m.vx = -s * to * RIDE.car.push; m.vz = -c * to * RIDE.car.push; this.tell(r, 'lift', 0, p); }
    else this.garage.use(p, o);
  }

  mount(p: Survivor, r: Ride, seat: number): void {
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
    if (r.m.speed > 2.6) { this.say(p, r.m.spec.body ? 'Brake first [S], then get out' : 'Brake first [S], then get off'); return; }
    if (r.m.spec.body && !this.doors(r.m, p.anim.mount?.seat ?? 0).some(([a, f]) => (a || f) && this.stand(r.m, a, f, p.radius) !== null)) { this.say(p, 'No room to open a door here', 'warn'); return; }
    this.dismount(p);
  }

  /** Off it: on a free spot beside it, or behind. */
  dismount(p: Survivor, quiet = false): void {
    const r = this.of(p), had = p.anim.mount?.seat; p.rideId = 0; p.anim.mount = null; p.rideSeq++; p.rideThrown = false;
    if (!r) return;
    const at = r.seats.indexOf(p.id), seat = at < 0 ? had || 1 : at; // (not on the list any more: somebody else may have the seat by now)
    if (at >= 0) r.seats[at] = 0;
    if (!seat) { r.on = false; r.horn = false; r.kick = -1; r.m.vx *= 0.3; r.m.vz *= 0.3; this.rode.set(p.id, this.w.time); this.net.let(r); }
    const m = r.m, s = Math.sin(m.yaw), k = Math.cos(m.yaw);
    for (const [a, f] of m.spec.body ? this.doors(m, seat) : [[-0.72, 0], [0.72, 0], [-0.72, -0.5], [0.72, -0.5], [0, -1.35], [0, 1.4], [0, 0]]) {
      const g = this.stand(m, a, f, p.radius); if (g === null && (a || f)) continue;
      p.pos.set(m.x + k * a - s * f, g ?? m.y, m.z - s * a - k * f); break;
    }
    p.yaw = m.yaw; p.vel.set(m.vx, 0, m.vz); p.vy = 0; p.grounded = true;
    if (!quiet) this.tell(r, 'off', 0, p);
    if (!seat && this.w.role !== 'client') for (let i = 1; i < r.seats.length; i++) { const q = this.rider(r, i); if (q?.kind === 'npc') this.dismount(q, true); } // companions get off with the driver
  }
  /** The floor at a place beside a machine, or null: no room to stand there, or a wall between. */
  private stand(m: Machine, a: number, f: number, rad: number): number | null {
    const c = this.w.collision, s = Math.sin(m.yaw), k = Math.cos(m.yaw), x = m.x + k * a - s * f, z = m.z - s * a - k * f, g = c.groundAt(x, z, m.y + 0.45);
    if (Math.abs(g - m.y) > 0.5 || c.blockedBand(x, z, rad, g + 0.46, g + 1.7)) return null;
    if (m.spec.body) { const d = Math.abs(a) || 1, dx = (k * a) / d, dz = (-s * a) / d; if (a && c.raycast(m.x - s * f, m.y + 0.9, m.z - k * f, dx, 0, dz, d, _hit as never, true)) return null; }
    return g;
  }
  /** Where one can stand after getting out of that seat, best first: [to the right, ahead]. */
  private doors(m: Machine, seat: number): number[][] {
    const B = m.spec.body!, [a, f] = B.seats[seat] ?? B.seats[0], w = B.wide + 0.38, l = B.long + 0.42, sd = a < 0 ? -1 : 1, out: number[][] = [];
    for (const g of [1, 1.5]) out.push([sd * w * g, f], [-sd * w * g, f], [sd * w * g, f - 0.9], [-sd * w * g, f - 0.9], [sd * w * g, f + 0.9], [-sd * w * g, f + 0.9], [0, -l * g], [0, l * g]);
    return [...out, [0, 0]];
  }
  /** How much of a blow reaches somebody: a body keeps part of it off. */
  cover(s: { rideId?: number; id: number }): number { return s.rideId ? this.list.find((r) => r.id === s.rideId)?.m.spec.body?.cover ?? 1 : 1; }

  // ---------------------------------------------------------------------------------------------
  // Companions
  // ---------------------------------------------------------------------------------------------
  private rode = new Map<number, number>();
  /** Somebody rides, or has a moment ago: the others are a long way behind. */
  rodeOff(p: Survivor): boolean { return !!p.rideId || this.w.time - (this.rode.get(p.id) ?? -999) < RIDE.recent; }

  /** Where a companion goes to sit behind `p`, whose machine stands and has room ('on': they are on it now). Only as many go as there are seats, the nearest first. */
  backSeat(n: Survivor, p: Survivor): THREE.Vector3 | 'on' | null {
    const r = this.drives(p); if (!r || r.alone || r.m.speed > 1.2 || r.m.lie || Math.abs(n.pos.y - r.m.y) > 1) return null;
    let room = 0; for (let i = 1; i < r.seats.length; i++) if (!r.seats[i]) room++;
    const m = r.m, s = Math.sin(m.yaw), c = Math.cos(m.yaw), d = Math.hypot(n.pos.x - m.x, n.pos.z - m.z); if (!room || d > RIDE.backFrom) return null;
    for (const o of this.w.survivors) if (o !== n && o.kind === 'npc' && o.active && !o.rideId && Math.hypot(o.pos.x - m.x, o.pos.z - m.z) < d - 0.1 && --room < 1) return null;
    if (m.spec.body) { // each to a door of their own
      const i = this.free(r, n.pos.x, n.pos.z), [a, f] = spot(m, i); if (i < 0) return null;
      if (this.gap(m, n.pos.x, n.pos.z) < 0.62) { this.mount(n, r, i); this.w.bark(n, 'follow', 20); return 'on'; }
      const e = (m.spec.body.wide + 0.4) * (a < 0 || (!a && (n.pos.x - m.x) * c - (n.pos.z - m.z) * s < 0) ? -1 : 1); return _seat.set(m.x + c * e - s * f, m.y, m.z - s * e - c * f);
    }
    if (d < 1.25) { this.mount(n, r, 1); this.w.bark(n, 'follow', 20); return 'on'; }
    const side = (n.pos.x - m.x) * c - (n.pos.z - m.z) * s > 0 ? 0.7 : -0.7;
    return _seat.set(m.x + s * 0.5 + c * side, m.y, m.z + c * 0.5 - s * side);
  }

  /** X in the saddle: the one behind gets off, or the nearest may get on. */
  company(r: Ride): void {
    const p = this.rider(r, 0), all = r.seats.slice(1).map((_, i) => this.rider(r, i + 1)).filter((q): q is Survivor => !!q), them = all.filter((q) => q.kind === 'npc'), q = them[0]; if (!p) return;
    if (all.length && !q) return;
    if (q && r.m.speed > 2.6) { this.say(p, 'Brake first [S], then they can get off'); return; }
    r.alone = q ? true : !r.alone;
    for (const o of them) this.dismount(o, true);
    const car = r.m.spec.body; this.say(p, r.alone ? car ? 'You drive alone. X: the others may get in' : 'You ride alone. X: somebody may get on behind' : car ? 'Whoever stands beside you gets in' : 'The next one beside you gets on behind');
  }

  /**
   * Thrown off, with everybody on it. Co-op: the driver's own computer decides a fall and throws the driver, the host throws
   * everybody else (`told`: the driver has reported it) and has them fly on their own computers (Survivor.rideThrown).
   */
  throwOff(r: Ride, k: Knock | null, why: 'crash' | 'grab' = 'crash', told = false): void {
    const m = r.m, w = this.w, v = k?.v ?? 0, side = m.lean > 0.05 ? 1 : m.lean < -0.05 ? -1 : Math.sin(m.x * 7 + m.z * 3) < 0 ? -1 : 1; // (not by chance: it falls to the same side everywhere)
    this.knock = k; this.tell(r, why, v); this.knock = null;
    for (let seat = 0; seat < r.seats.length; seat++) {
      const p = this.rider(r, seat); if (!p || (seat && m.spec.body)) continue; // (out of a car they drag the driver only)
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
    if (m.spec.body) { p.vel.set(vx * 0.4, 0, vz * 0.4); p.tumbleT = 0.35; return; } // (beside its door: dismount has found the place)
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
    const load = !r.on ? 0 : r.hp < RIDE.wornAt ? RIDE.worn : 1, people = r.seats[1] && !m.spec.body ? 2 : 1;
    const ox = m.x, oz = m.z;
    this.sweep(r, dt);
    const k = m.step(c, dt, this.w.collision, load, people, this.w.env.rain);
    this.keepIn(m, ox, oz);
    if (k) { this.throwOff(r, k); return; }
    if (m.bump > 1.2) { this.tell(r, 'bump', m.bump); this.jolt(r, m.bump); }
    if (m.thump > 2) { this.tell(r, 'land', m.thump); this.jolt(r, m.thump - 2); }
    if (m.wedged > (m.spec.body ? RIDE.car.stuck : 2.5) && m.free()) this.say(p, m.spec.body ? 'You rock it free' : 'You lift it clear');
  }

  /** Three and four wheels: nobody is thrown out, but a hard knock is felt, and the machine suffers. (In co-op the host says so, also for guests: RideNet.heard.) */
  jolt(r: Ride, v: number): void {
    const T = RIDE.car, w = this.w; if (!r.m.spec.body || w.role === 'client' || v < 3 || w.time - (this.jolted.get(r.id) ?? -9) < T.every) return;
    this.jolted.set(r.id, w.time); r.hp = Math.max(0, r.hp - v * T.wear * r.m.spec.wear);
    const dmg = Math.round(Math.min(T.most, (v - T.hard) * T.hurt)); if (dmg > 0) for (let i = 0; i < r.seats.length; i++) { const p = this.rider(r, i); if (p) this.hurt(p, dmg); }
  }
  private jolted = new Map<number, number>();

  /** What is light and stands in the way flies off. */
  sweep(r: Ride, dt: number): void {
    const m = r.m, v = m.speed, T = RIDE; if (v < T.sweep) return;
    const s = Math.sin(m.yaw), c = Math.cos(m.yaw), e = (m.spec.body?.long ?? m.spec.half) * Math.sign(m.v || 1), k = dt + 0.12 / v;
    inTheWay(this.w.collision, m.x + s * e, m.z + c * e, m.x - s * e + m.vx * k, m.z - c * e + m.vz * k, m.spec.body?.wide ?? 0.3, m.y + 0.05, (i, t) => {
      fell(this.w.collision, i); if (this.w.role === 'host') { this.w.shared.felled.push(i); this.w.touch(); }
      this.w.events.emit('topple', { i, vx: m.vx, vz: m.vz, position: new THREE.Vector3(m.x - s * e, m.y + 0.4, m.z - c * e) });
      const q = 1 - t.kg / (t.kg + T.mass * (m.spec.body ? 3 : 1)); m.vx *= q; m.vz *= q; m.lean += (this.w.rand() - 0.5) * 0.006 * t.kg;
      r.hp = Math.max(0, r.hp - t.kg * T.sweepWear);
    });
  }

  /** What holds a player back at a deadly fall or at the end of the map (World.abyss) holds a machine back, at either wheel. */
  private keepIn(m: Machine, ox: number, oz: number): void {
    const d = Math.hypot(m.x - ox, m.z - oz); if (d < 1e-5) return;
    const e = (m.spec.body?.long ?? m.spec.half) * (m.v < 0 ? -1 : 1), s = Math.sin(m.yaw), c = Math.cos(m.yaw);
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
      for (let seat = 0; seat < r.seats.length; seat++) {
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
      if (r.seats[0] || r.m.speed > 1 || r.m.spec.body) this.ram(r);
      if (r.seats[0]) this.pull(r, dt);
      this.seat(r);
    }
  }

  /** Co-op, the rider's own computer: what its machine runs into is felt here at once; what it does to them, the host says. */
  settleOwn(p: Survivor): void { const r = this.drives(p); if (r) { this.ram(r); if (this.of(p)) this.seat(r); } }

  seat(r: Ride): void {
    const m = r.m;
    for (let seat = 0; seat < r.seats.length; seat++) {
      const p = this.rider(r, seat); if (!p) continue;
      const [a, f] = spot(m, seat), s = Math.sin(m.yaw), c = Math.cos(m.yaw), s0 = Math.sin(m.pyaw), c0 = Math.cos(m.pyaw);
      p.pos.set(m.x + c * a - s * f, m.y, m.z - s * a - c * f);
      p.prev.set(m.px + c0 * a - s0 * f, m.py, m.pz - s0 * a - c0 * f);
      p.yaw = m.yaw; p.prevYaw = m.pyaw; p.vel.set(m.vx, 0, m.vz); p.vy = 0; p.grounded = true;
    }
  }

  /** Infected in front of the wheel: knocked over at speed, a dead stop against the big ones, pushed aside when slow. */
  private ram(r: Ride): void {
    const w = this.w, m = r.m, T = RIDE, s = Math.sin(m.yaw), c = Math.cos(m.yaw), by = this.rider(r, 0), here = w.role === 'client', far = this.net.remote(by), wide = far ? 0.2 : 0, B = m.spec.body, R = B ? B.long + 1 : 2.4, slow = B ? T.car.runFrom : T.runFrom; // (a guest meets them where they were a moment ago)
    const near = (f: (z: Zombie) => void): void => { if (!here) w.forZombiesNear(m.x, m.z, R, f); else for (const z of w.zombies) if (Math.abs(z.pos.x - m.x) < R && Math.abs(z.pos.z - m.z) < R) f(z); };
    near((z) => {
      if (!z.alive || z.mantle || Math.abs(z.pos.y - m.y) > 1.2) return;
      const dx = z.pos.x - m.x, dz = z.pos.z - m.z, f = -dx * s - dz * c, a = dx * c - dz * s, L = (B?.long ?? 0.85) + z.radius + wide, W = (B?.wide ?? 0.26) + z.radius + wide;
      if (Math.abs(f) > L || Math.abs(a) > W) return;
      const v = Math.abs(m.v), ahead = f * Math.sign(m.v || 1) > (B ? B.long - 1 : 0), big = BIG.has(z.type);
      if (v >= slow && ahead && !r.m.lie) {
        if (w.time - (this.hitAt.get(z.id) ?? -9) < 0.8) return;
        this.hitAt.set(z.id, w.time);
        const dir = _dir.set(-s * 0.9 + (c * Math.sign(a || 1)) * 0.35, 0.1, -c * 0.9 - (s * Math.sign(a || 1)) * 0.35).normalize();
        const dmg = T.runHit + T.runMore * (v - slow) * (B ? 1.25 : 1);
        if (!here) w.damageZombie(z, dmg, by, _at.set(z.pos.x, z.pos.y + 0.8, z.pos.z), dir, false, null, 'ride');
        if (!z.alive && !here) w.events.emit('special', { id: z.id, type: z.type, act: 'runover', position: z.pos.clone(), vx: m.vx, vz: m.vz });
        this.tell(r, 'ram', v);
        r.hp = Math.max(0, r.hp - T.runWear * m.spec.wear * (B ? 1.6 : 1) * (big ? 4 : 1)); // (it does not fall over: it wears)
        if (big) {
          const fall = v > T.bigFall && !far && !B, cost = B ? T.car.big : T.bigCost; z.stunT = Math.max(z.stunT, z.type === 'proctor' ? 0.2 : 0.7);
          m.ivx = m.vx; m.ivz = m.vz;
          if (fall) { m.vx *= 0.1; m.vz *= 0.1; this.throwOff(r, { kind: 'wall', v: v * 0.85, nx: -dx / (Math.hypot(dx, dz) || 1), nz: -dz / (Math.hypot(dx, dz) || 1) }); } else { m.vx *= 1 - cost; m.vz *= 1 - cost; }
          return;
        }
        const cost = Math.max(0.04, T.runCost - T.runCostV * v) * m.spec.plough; m.vx *= 1 - cost; m.vz *= 1 - cost;
        if (!B) m.lean += (w.rand() - 0.5) * 0.12;
        if (z.alive) { z.stunT = Math.max(z.stunT, 1.3); z.knock.set(dir.x * 3, 0, dir.z * 3); if (z.state === 'attack') { z.attackT = -1; z.anim.attackP = -1; } }
        return;
      }
      // slow: shoulder against shoulder
      const ow = W - Math.abs(a), ol = L - Math.abs(f), k = B ? 1 : big ? 0.15 : 0.55, drag = B ? 0.03 * T.car.crowd * (big ? 4 : 1) : 0.03;
      const nx = ow < ol ? c * Math.sign(a || 1) * ow : -s * Math.sign(f) * ol, nz = ow < ol ? -s * Math.sign(a || 1) * ow : -c * Math.sign(f) * ol;
      if (!here) { z.pos.x += nx * k; z.pos.z += nz * k; w.collision.resolveBody(z.pos, z.radius, z.pos.y, z.height); }
      if (ol <= ow || ahead) { m.vx *= 1 - drag; m.vz *= 1 - drag; }
      if (ol <= ow && !B) { m.x -= nx * (1 - k) * 0.5; m.z -= nz * (1 - k) * 0.5; }
    });
    if (this.hitAt.size > 200) this.hitAt.clear();
  }

  /** A slow rider in a crowd is dragged off the seat. */
  private pull(r: Ride, dt: number): void {
    const T = RIDE, m = r.m; let n = 0;
    const B = m.spec.body, by = B ? this.rider(r, 0)?.pos ?? m : m; // (at a body they have to get at the driver's side)
    if (m.speed < T.grabV) this.w.forZombiesNear(by.x, by.z, 2, (z) => { if (z.alive && !z.dormant && z.stunT < 0.2 && !z.mantle && z.anim.act !== 'kneel' && Math.abs(z.pos.y - m.y) < 1.2 && Math.hypot(z.pos.x - by.x, z.pos.z - by.z) < T.grabReach) n++; });
    r.grab = n ? r.grab + ((n > 1 ? n : 0.45) * dt) / T.grabT / 2 / (B?.hold ?? 1) : Math.max(0, r.grab - dt * 1.5);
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
      const [l, wd] = o.m.size, s = Math.sin(o.m.yaw), c = Math.cos(o.m.yaw), dx = q.x - o.m.x, dz = q.z - o.m.z, f = clamp(-dx * s - dz * c, -l, l), ex = dx + s * f, ez = dz + c * f, d = Math.hypot(ex, ez), min = rad + wd;
      if (d < min && d > 1e-4) { q.x += (ex / d) * (min - d); q.z += (ez / d) * (min - d); }
    }
  }

  /** Keep people on foot out of standing machines. */
  pushOut(p: { pos: THREE.Vector3; radius: number }): void {
    for (const r of this.list) {
      const m = r.m; if (Math.abs(m.y - p.pos.y) > 1 || m.lie) continue;
      const s = Math.sin(m.yaw), c = Math.cos(m.yaw), dx = p.pos.x - m.x, dz = p.pos.z - m.z, B = m.spec.body;
      if (dx * dx + dz * dz > (B ? 8 : 3)) continue;
      const l = B ? B.long - B.wide : 0.62, f = clamp(-dx * s - dz * c, -l, l), ex = dx + s * f, ez = dz + c * f, d = Math.hypot(ex, ez), min = p.radius + (B ? B.wide : 0.2);
      if (d < min && d > 1e-4) { p.pos.x += (ex / d) * (min - d); p.pos.z += (ez / d) * (min - d); }
    }
  }
}
const _hit = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, surface: 'concrete', tag: '' };
const _seat = new THREE.Vector3(), _at = new THREE.Vector3(), _dir = new THREE.Vector3(), _body = { pos: { x: 0, y: 0, z: 0 }, radius: 0.3 };
