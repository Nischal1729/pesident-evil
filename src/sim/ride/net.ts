import { Vector3 } from 'three';
import type { RideAct } from '../../core/Events';
import { TOPPLE, fell } from '../../world/topple';
import type { Survivor } from '../actors';
import type { World } from '../World';
import type { Knock, Pose } from './machine';
import type { Ride, Rides } from './rides';
import { RIDE, type Need, type RideKind } from './tuning';

/**
 * Vehicles in co-op. The host says who sits where, what a machine lacks, its petrol and its wear, and what happens to the
 * infected it meets. The machine itself is moved by whoever holds the bars, on their own computer (Rides.drive), so that it
 * answers at once: their input packets carry its state, falls and the starter are reported in order on the reliable channel.
 * Everybody else sees it from the snapshots like all other actors.
 */

/** What seldom changes about a machine: World.shared.rides, so late joiners have it too. */
export interface RideCard { id: number; kind: RideKind; color: [number, number, number]; plate: number; need: Need[]; known: boolean; checked: boolean; marked: boolean; at: [number, number, number, number] }
/** What changes all the time: in every snapshot, and in the input packets of whoever drives it. */
export interface RideSnap extends Pose { id: number; on: boolean; kick: boolean; horn: boolean; lie: number; fuel: number; hp: number; grab: number }
/** What a driver tells the host. `at`: for a fall, where and how (Rides.throwOff), so that the machine comes to lie in the same place everywhere. */
export interface RideReport { id: number; act: RideAct; v: number; at?: number[] }
/** who sits where, from a snapshot; `seq` counts every change the host has made for this player */
export interface SeatSnap { id: number; ride: number; seat: number; thrown: boolean; seq: number }

/** What the driver's own computer decides and plays: reported, and not played again when it comes back from the host. */
const MINE = new Set<RideAct>(['kick', 'catch', 'fail', 'bump', 'land', 'crash', 'ram']);
/** nothing heard from a driver for this long (s): others may have it */
const QUIET = 5;
const KINDS: Knock['kind'][] = ['wall', 'land', 'slip'];
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** the two snapshots a frame lies between */
interface Pair { r: Ride; a: RideSnap | undefined; b: RideSnap }

export class RideNet {
  /** client: to be sent */
  out: RideReport[] = [];
  /** client: the last change of our own seat that was taken over */
  private seen = -1;
  private pairs: Pair[] = [];
  /** client: a machine we have just let go of moves on here until the host's has come to rest too; then the difference fades */
  private free = new Map<number, { age: number; rest: boolean; dx: number; dy: number; dz: number; dyaw: number }>();
  /** host: the last packet of whoever drives it, and for how long nothing has come */
  private far = new Map<number, { seq: number; age: number; who: number }>();
  private cards = '';
  private at = new Map<number, RideCard['at']>();
  private tick = 0;

  constructor(private w: World, private rides: Rides) {}

  /** This one moves on another computer. */
  remote(p: Survivor | null): boolean { return !!p && this.w.role === 'host' && p.kind === 'player' && p.id !== this.w.localPlayerId; }

  // ------------------------------------------------------------------------------------------------ host
  /** Every tick: what has changed about the machines goes into World.shared. */
  publish(now = false): void {
    if (this.w.role !== 'host' || (!now && ++this.tick % 12)) return;
    const list = this.rides.list.map((r): RideCard => {
      let at = this.at.get(r.id); if (!at) this.at.set(r.id, (at = [r.m.x, r.m.y, r.m.z, r.m.yaw]));
      return { id: r.id, kind: r.kind, color: r.color, plate: r.plate, need: r.need, known: r.known, checked: r.checked, marked: r.marked, at };
    });
    const j = JSON.stringify(list); if (j === this.cards) return;
    this.cards = j; this.w.shared.rides = list; this.w.touch();
  }

  /**
   * The machine under somebody who plays on another computer. Packets come 30 times a second and not evenly: between them it
   * goes on as it went, and what is off is made good over a few ticks, or everybody else would see it jerk.
   */
  pose(p: Survivor, q: RideSnap | null, seq: number, dt: number): void {
    const r = this.rides.drives(p); if (!r || !q || q.id !== r.id) return;
    let f = this.far.get(r.id); const first = !f || f.who !== p.id; if (!f || first) this.far.set(r.id, (f = { seq: -1, age: 0, who: p.id }));
    if (seq !== f.seq) { f.seq = seq; f.age = 0; } else f.age += dt;
    if (f.age > QUIET) { this.rides.dismount(p, true); return; }
    // the line is silent: it comes to a stop instead of going on for ever
    if (f.age > 0.3) q = { ...q, vx: q.vx * Math.max(0, 1 - (f.age - 0.3) * 2), vz: q.vz * Math.max(0, 1 - (f.age - 0.3) * 2), throttle: 0, horn: false };
    const m = r.m, a = Math.min(0.25, f.age), tx = f.age > 0.3 ? m.x + q.vx * dt : q.x + q.vx * a, tz = f.age > 0.3 ? m.z + q.vz * dt : q.z + q.vz * a, x = m.x + q.vx * dt, z = m.z + q.vz * dt, off = Math.hypot(tx - x, tz - z), k = first || off > 5 ? 1 : 0.22, s = Math.max(k, 0.4);
    m.take({ ...q, x: x + (tx - x) * k, z: z + (tz - z) * k, y: m.y + (q.y - m.y) * s, yaw: m.yaw + wrap(q.yaw - m.yaw) * s, lean: m.lean + (q.lean - m.lean) * s, pitch: m.pitch + (q.pitch - m.pitch) * s });
    m.turn(dt);
    r.on = q.on && r.fuel > 0; r.horn = q.horn; r.kick = q.kick ? Math.max(0, r.kick) : -1;
    this.rides.sweep(r, dt);
  }

  /** A driver reports. */
  heard(who: number, q: RideReport): void {
    const p = this.w.survivors.find((s) => s.id === who), r = p && this.rides.drives(p);
    if (!p || !r || r.id !== q.id || !MINE.has(q.act) || !Number.isFinite(q.v)) return;
    const v = Math.max(0, Math.min(45, q.v));
    if (q.act !== 'crash') { if (q.act !== 'ram') this.rides.tell(r, q.act, v, p); if (q.act === 'bump') this.rides.jolt(r, v); else if (q.act === 'land') this.rides.jolt(r, v - 2); return; }
    if (r.m.spec.body) return;
    const a = q.at; if (!a || a.length < 12 || !a.every(Number.isFinite)) return;
    const m = r.m; if (Math.hypot(a[0] - m.x, a[2] - m.z) < 12) { m.take({ ...m.now(), x: a[0], y: a[1], z: a[2], yaw: a[3], lean: a[4], vx: a[5], vz: a[6] }); }
    m.ivx = a[7]; m.ivz = a[8];
    this.rides.throwOff(r, { kind: KINDS[a[11]] ?? 'wall', v, nx: a[9], nz: a[10] }, 'crash', true);
  }

  // ------------------------------------------------------------------------------------------------ client
  report(r: Ride, act: RideAct, v: number, k: Knock | null): void {
    if (!MINE.has(act) || act === 'ram' || !this.rides.drives(this.w.player!)) return;
    const m = r.m, q: RideReport = { id: r.id, act, v: +v.toFixed(2) };
    if (act === 'crash') q.at = [m.x, m.y, m.z, m.yaw, m.lean, m.vx, m.vz, m.ivx, m.ivz, k?.nx ?? 0, k?.nz ?? 0, Math.max(0, KINDS.indexOf(k?.kind ?? 'wall'))].map((n) => +n.toFixed(3));
    this.out.push(q);
  }
  /** An event from the host that has already played here. */
  echo(act: RideAct, playerId: number): boolean { return playerId === this.w.localPlayerId && MINE.has(act); }

  /** The machines as the host lists them. */
  cards_(list: RideCard[] | undefined): void {
    if (!list || this.w.role !== 'client') return;
    const R = this.rides;
    for (const s of this.w.survivors) if (s.rideId && !list.some((c) => c.id === s.rideId)) R.dismount(s, true);
    R.list = R.list.filter((r) => list.some((c) => c.id === r.id));
    for (const c of list) {
      let r = R.list.find((q) => q.id === c.id);
      if (!r) { r = R.add(c.kind, c.at[0], c.at[1], c.at[2], c.at[3], {}); r.id = c.id; }
      r.color = c.color; r.plate = c.plate; r.need = c.need; r.known = c.known; r.checked = c.checked; r.marked = c.marked;
    }
    this.pairs.length = 0;
  }

  /** Somebody who joins late: what has been run over lies on the ground already. */
  felled(list: number[] | undefined): void {
    for (const i of list ?? []) {
      const t = TOPPLE[i]; if (!t || t.down) continue;
      fell(this.w.collision, i);
      const a = i * 2.4; this.w.events.emit('topple', { i, vx: Math.cos(a) * 3, vz: Math.sin(a) * 3, position: new Vector3(t.x - Math.cos(a) * 0.5, this.w.collision.groundAt(t.x, t.z, 99), t.z - Math.sin(a) * 0.5) });
    }
  }

  /** A new pair of snapshots: seats and everything that is not interpolated. */
  sync(a: RideSnap[] | null, b: RideSnap[], seats: SeatSnap[]): void {
    const R = this.rides, w = this.w, me = w.localPlayerId;
    this.pairs.length = 0;
    for (const q of b) { const r = R.list.find((o) => o.id === q.id); if (r) this.pairs.push({ r, a: a?.find((o) => o.id === q.id), b: q }); }
    for (const r of R.list) r.seats.fill(0);
    for (const q of seats) {
      const s = w.survivors.find((o) => o.id === q.id); if (!s) continue;
      const r = q.ride ? R.list.find((o) => o.id === q.ride) : null;
      if (s.id === me) {
        if (q.seq !== this.seen && (r || !q.ride)) { this.seen = q.seq; this.sit(s, r ?? null, q.seat, q.thrown); }
        const o = R.of(s); if (o) o.seats[s.anim.mount?.seat ?? 0] = s.id;
        continue;
      }
      if (!r) { s.rideId = 0; s.anim.mount = null; continue; }
      r.seats[q.seat] = s.id; s.rideId = r.id;
      if (s.anim.mount?.m !== r.m || s.anim.mount.seat !== q.seat) s.anim.mount = { m: r.m, seat: q.seat, on: 0 };
    }
    const own = w.player ? R.drives(w.player) : null;
    for (const { r, b: q } of this.pairs) {
      r.fuel = q.fuel; r.hp = q.hp; r.grab = q.grab;
      if (r === own) continue;
      r.on = q.on; r.horn = q.horn; r.kick = q.kick ? 0.5 : -1;
      const f = this.free.get(r.id); if (f && !f.rest && (r.seats[0] || (f.age > 0.5 && Math.hypot(q.vx, q.vz) < 0.15 && r.m.speed < 0.15) || f.age > 6)) this.rest(r, f, q);
    }
  }
  private rest(r: Ride, f: { rest: boolean; dx: number; dy: number; dz: number; dyaw: number }, q: RideSnap): void { const m = r.m; f.rest = true; f.dx = m.x - q.x; f.dy = m.y - q.y; f.dz = m.z - q.z; f.dyaw = wrap(m.yaw - q.yaw); }

  /** The host has put us on a seat or taken us off it. */
  private sit(s: Survivor, r: Ride | null, seat: number, thrown: boolean): void {
    const R = this.rides, was = R.of(s);
    if (!r) { if (!was) return; const m = was.m, v = m.speed; if (!thrown) R.dismount(s, true); else { m.ivx = m.vx; m.ivz = m.vz; R.fling(was, s, v > 4 ? { kind: 'slip', v: v * 0.6, nx: 0, nz: 0 } : null); } return; }
    if (was === r && s.anim.mount?.seat === seat) return;
    if (was) R.dismount(s, true);
    r.seats[seat] = 0; R.mount(s, r, seat);
    if (!seat) { this.free.delete(r.id); r.m.take(r.m.now()); r.m.snapshotPrev(); }
  }

  /** We are off a machine we have driven (Rides.dismount). */
  let(r: Ride): void { if (this.w.role === 'client') this.free.set(r.id, { age: 0, rest: false, dx: 0, dy: 0, dz: 0, dyaw: 0 }); }

  /** Every tick, before our own player moves. */
  step(dt: number): void {
    for (const [id, f] of this.free) {
      const r = this.rides.list.find((q) => q.id === id); if (!r) { this.free.delete(id); continue; }
      f.age += dt; if (!f.rest) { r.m.snapshotPrev(); r.m.idle(dt, this.w.collision); }
    }
    const own = this.w.player ? this.rides.drives(this.w.player) : null; own?.m.snapshotPrev();
  }

  /** Every frame: the machines others move, between two snapshots, and everybody on their seats. */
  frame(t: number, dt: number): void {
    const R = this.rides, own = this.w.player ? R.drives(this.w.player) : null;
    for (const { r, a, b } of this.pairs) {
      const f = this.free.get(r.id);
      if (r !== own && (!f || f.rest)) {
        const m = r.m, l = (p: number, q: number) => p + (q - p) * t, A = a ?? b;
        m.take({ ...b, x: l(A.x, b.x), y: l(A.y, b.y), z: l(A.z, b.z), yaw: A.yaw + wrap(b.yaw - A.yaw) * t, vx: l(A.vx, b.vx), vz: l(A.vz, b.vz), lean: l(A.lean, b.lean), pitch: l(A.pitch, b.pitch), steer: l(A.steer, b.steer), throttle: l(A.throttle, b.throttle), rpm: l(A.rpm, b.rpm) });
        m.lie = b.lie;
        if (f) { const k = Math.exp(-dt * 6); f.dx *= k; f.dy *= k; f.dz *= k; f.dyaw *= k; m.x += f.dx; m.y += f.dy; m.z += f.dz; m.yaw += f.dyaw; if (Math.hypot(f.dx, f.dz) < 0.005) this.free.delete(r.id); }
        m.turn(dt); m.snapshotPrev();
      }
      for (let seat = 0; seat < r.seats.length; seat++) { const p = R.rider(r, seat), mt = p?.anim.mount; if (mt && p!.id !== this.w.localPlayerId) mt.on = Math.min(1, mt.on + dt / RIDE.mount); }
      R.seat(r);
    }
  }
}
