import * as THREE from 'three';
import { BE_FRAME, BE_LIFT, BE_TOP, bePt } from '../world/layout';
import type { StaticCollision } from './Collision';
import type { Survivor, Zombie, ZombieType } from './actors';
import type { LayeredNav } from './LayeredNav';
import type { World } from './World';

/**
 * The BE block's one working lift: ground floor and 12th, nothing in between (the buttons for the other floors are taped
 * over); from there stairs lead up to the 13th. The cabin looks the same at both stops and nobody can see out of it, so the ride is a wait behind closed doors;
 * halfway through everyone inside is moved up or down the shaft. The state is plain JSON in `Shared`, timed by
 * World.time: host and clients draw the same ride from it.
 */
export interface LiftState { at: 0 | 1; to: 0 | 1; phase: 'open' | 'board' | 'run' | 'arrive'; t0: number; /** it sticks between two floors for a moment */ stall: boolean }

export const LIFT = { board: 3.4, shut: 1.3, run: 11, stall: 4.2, arrive: 1.5 };
/** Inside of the cabin in the BE frame, and the door line. */
export const CABIN = { s0: BE_LIFT.s0 + 0.25, s1: BE_LIFT.s1 - 0.12, d0: BE_LIFT.d0 + 0.12, d1: BE_LIFT.d1 - 0.12, h: 2.45 };
const MID = { s: (CABIN.s0 + CABIN.s1) / 2, d: (CABIN.d0 + CABIN.d1) / 2 };
const DROP = BE_LIFT.stops[1].y - BE_LIFT.stops[0].y;
export const liftRunTime = (l: LiftState): number => LIFT.run + (l.stall ? LIFT.stall : 0);

/** World x, z → the BE frame. */
function beSD(x: number, z: number): [number, number] {
  const f = BE_FRAME, dx = x - f.origin[0], dz = z - f.origin[1];
  return [dx * f.s[0] + dz * f.s[1], dx * f.d[0] + dz * f.d[1]];
}

/** The cabin as the bodies, shots and the camera feel it: floor, three walls and a ceiling at both stops. */
export function addLiftPrisms(col: StaticCollision): void {
  const c = CABIN, box = (s0: number, s1: number, d0: number, d1: number, y: number, h: number) =>
    col.addPolygon([bePt(s0, d0), bePt(s1, d0), bePt(s1, d1), bePt(s0, d1)], h, 'metal', 'lift', y);
  for (const st of BE_LIFT.stops) {
    box(BE_LIFT.s0 - 0.05, BE_LIFT.s1, BE_LIFT.d0, BE_LIFT.d1, st.y - 0.25, 0.25);
    box(c.s1, c.s1 + 0.12, BE_LIFT.d0, BE_LIFT.d1, st.y, c.h);
    box(BE_LIFT.s0, BE_LIFT.s1, BE_LIFT.d0, c.d0, st.y, c.h);
    box(BE_LIFT.s0, BE_LIFT.s1, c.d1, BE_LIFT.d1, st.y, c.h);
    for (const [a, b] of [[c.d0, BE_LIFT.door[0]], [BE_LIFT.door[1], c.d1]]) box(BE_LIFT.s0, c.s0, a, b, st.y, c.h);
    box(BE_LIFT.s0, BE_LIFT.s1, BE_LIFT.d0, BE_LIFT.d1, st.y + c.h, 0.2);
  }
}

const SEATS: [number, number][] = [[0.75, 0.8], [0.75, -0.8], [0.8, 0], [-0.1, 0.85], [-0.1, -0.85], [-0.75, 0.6], [-0.75, -0.6], [0, 0]];
const _seat = new THREE.Vector3();
/** Places beside the landing (s, d), out of the way of whoever goes in or comes out; the free ones are used. */
const ASIDE: [number, number][] = [[4.6, 3.3], [4.6, 9.1], [5.3, 2.4], [5.3, 10.0], [4.3, 2.2], [4.3, 10.2]];

export class Lift {
  private rides = 0;
  private thingT = 0;
  private stairT = 0;
  private strandT = 0;
  /** infected on their way up the block's stairs: id → when they come in sight near the top */
  private climbing = new Map<number, number>();
  /** seconds the doors have been held for the squad */
  private held = 0;
  /** infected who ride up in it next time: new ones, or (endless) whoever is left below */
  private cargo = 0;
  /** the story wants it shut (cutscenes, the exam) */
  outOfUse = '';
  /** somebody has come out on the 12th floor for the first time */
  onTop: (() => void) | null = null;

  constructor(private w: World) {}

  get state(): LiftState { return this.w.shared.lift; }
  private get powered(): boolean { return this.w.env.power > 0.5; }

  /** Does a body stand in the cabin at that stop? */
  inside(p: { x: number; y: number; z: number }, stop: 0 | 1, pad = 0): boolean {
    if (Math.abs(p.y - BE_LIFT.stops[stop].y) > 2.2) return false;
    const [s, d] = beSD(p.x, p.z);
    return s > CABIN.s0 - 0.1 - pad && s < CABIN.s1 + pad && d > CABIN.d0 - pad && d < CABIN.d1 + pad;
  }
  /** Up on the 12th or 13th floor. */
  static top(p: { y: number }): boolean { return p.y > BE_LIFT.stops[1].y - 6; }

  reset(): void {
    this.rides = 0; this.climbing.clear(); this.thingT = 0; this.outOfUse = ''; this.cargo = 0;
    this.w.shared.lift = { at: 0, to: 0, phase: 'open', t0: this.w.time, stall: false };
    this.w.setDoor('lift_0', false); this.w.setDoor('lift_1', true);
  }

  private go(to: 0 | 1, board: number): void {
    const l = this.state, w = this.w;
    if (l.phase === 'run' || l.phase === 'arrive' || (l.phase === 'board' && l.to === to)) return;
    this.held = 0;
    w.shared.lift = { at: l.at, to, phase: 'board', t0: w.time - (LIFT.board - board), stall: false };
    w.touch();
  }

  /** Somebody else has pressed a button: the cabin leaves (nobody of the team inside), and may come back with company. */
  send(to: 0 | 1, cargo = 0): boolean {
    const w = this.w, l = this.state;
    if (l.phase !== 'open' || !this.powered || w.players.some((p) => p.alive && this.inside(p.pos, l.at, 0.3))) return false;
    if (to === l.at) return false;
    this.cargo = cargo;
    this.go(to, 0.6);
    return true;
  }
  /** Behind the closed doors, just before they open. */
  private unload(at: 0 | 1): void {
    const w = this.w, n = Math.min(8, this.cargo);
    this.cargo = 0;
    const below = w.mode === 'endless' ? w.zombies.filter((z) => z.alive && !Lift.top(z.pos) && z.type !== 'brute' && !w.players.some((p) => p.alive && Math.hypot(p.pos.x - z.pos.x, p.pos.z - z.pos.z) < 25 && Math.abs(p.pos.y - z.pos.y) < 6)) : [];
    for (let i = 0; i < n; i++) {
      const [a, b] = [[-0.8, -0.8], [-0.8, 0], [-0.8, 0.8], [0, -0.8], [0, 0], [0, 0.8], [0.75, -0.5], [0.75, 0.5]][i], [x, z] = bePt(MID.s + a, MID.d + b), y = BE_LIFT.stops[at].y;
      let q = below[i];
      if (!q) { if (w.mode === 'endless') break; q = w.spawnAt(i % 4 === 3 ? 'runner' : 'walker', x, y, z); }
      q.pos.set(x, y, z); q.vel.set(0, 0, 0); q.vy = 0; q.lostT = 0; q.dormant = false; q.alerted = true;
      q.yaw = Math.atan2(BE_FRAME.s[0], BE_FRAME.s[1]);
      q.snapshotPrev();
      this.climbing.delete(q.id);
    }
  }

  private things(): void {
    const w = this.w, l = this.state, idle = l.phase === 'open';
    const say = (t: string) => (!this.powered ? 'Lift: no power' : this.outOfUse || t);
    const put = (id: string, pos: [number, number, number], label: string, use: () => void) => {
      const t = w.shared.things[id];
      if (t) { if (t.label !== label || t.pos[1] !== pos[1]) { t.label = label; t.pos = pos; w.touch(); } return; }
      w.addThing({ id, pos, label, r: 1.25, glow: false }, (p) => {
        if (!this.powered) { w.events.emit('message', { text: 'Dead. The lift needs the mains.', kind: 'info', to: p.id }); return false; }
        if (this.outOfUse) return false;
        use();
        return true;
      });
    };
    const Y = BE_LIFT.stops, [px, pz] = bePt(CABIN.s0 + 0.35, CABIN.d1 - 0.3);
    put('lift_panel', [px, Y[l.at].y, pz], idle ? say(l.at ? 'Lift: down to the ground floor' : 'Lift: up to the 12th floor') : '', () => this.go(this.state.at ? 0 : 1, LIFT.board));
    for (const i of [0, 1] as const) {
      const [x, z] = bePt(BE_LIFT.s0 - 0.5, BE_LIFT.door[1] + 0.35);
      put(`lift_call_${i}`, [x, Y[i].y, z], idle && l.at !== i ? say('Call the lift') : '', () => this.go(i, 0.4));
    }
  }

  update(dt: number): void {
    const w = this.w;
    if (w.role === 'client') return;
    if ((this.thingT -= dt) <= 0) { this.thingT = 0.4; this.things(); }
    const l = this.state, t = w.time - l.t0;
    if (l.phase === 'board') {
      const wait = LIFT.board;
      if (!this.powered) { w.shared.lift = { at: l.at, to: l.at, phase: 'open', t0: w.time, stall: false }; w.touch(); return; }
      // the doors stay open for a squad that is on its way in
      if (t > wait - 0.3 && t < wait && this.held < 9 && this.coming()) {
        if (!this.held) w.events.emit('message', { text: 'Holding the lift for the squad', kind: 'info' });
        this.held += 0.9; l.t0 += 0.9; w.touch();
        return;
      }
      if (t > wait + LIFT.shut * 0.7) w.setDoor(`lift_${l.at}`, true);
      if (t > wait + LIFT.shut) {
        const people = w.players.some((p) => this.inside(p.pos, l.at));
        w.shared.lift = { ...l, phase: 'run', t0: w.time, stall: people && l.to === 1 && this.rides === 0 };
        if (people) this.rides++;
        w.touch();
      }
    } else if (l.phase === 'run') {
      if (l.at !== l.to && t > liftRunTime(l) * 0.5) {
        this.carry(l.at, l.to);
        w.shared.lift = { ...l, at: l.to };
        w.touch();
      } else if (t > liftRunTime(l)) {
        if (this.cargo && l.at === 1) this.unload(1);
        w.shared.lift = { ...l, phase: 'arrive', t0: w.time };
        w.touch();
      }
    } else if (l.phase === 'arrive') {
      if (t > LIFT.arrive * 0.4) w.setDoor(`lift_${l.at}`, false);
      if (t > LIFT.arrive) {
        w.shared.lift = { ...l, phase: 'open', t0: w.time, stall: false };
        this.thingT = 0;
        w.touch();
        if (l.at === 1 && w.players.some((p) => p.alive && Lift.top(p.pos)) && this.onTop) { const f = this.onTop; this.onTop = null; f(); }
      }
    }
    this.stairs(dt);
  }

  /** Halfway: everything in the cabin goes up or down the shaft. */
  private carry(from: 0 | 1, to: 0 | 1): void {
    const w = this.w, dy = (to - from) * DROP;
    const move = (b: Survivor | Zombie) => { b.pos.y += dy; b.vy = 0; b.snapshotPrev(); };
    for (const s of w.survivors) if (this.inside(s.pos, from, 0.15)) { move(s); s.mantle = null; s.teleportSeq++; }
    for (const z of w.zombies) if (this.inside(z.pos, from, 0.15)) move(z);
    for (const p of w.pickups) if (this.inside(p.pos, from, 0.15)) p.pos.y += dy;
    this.strandT = w.time + liftRunTime(this.state) * 0.5 + 7;
  }

  /** Where a squad member should stand while the player waits in the cabin (null: as usual). */
  seat(n: Survivor, p: Survivor, trailing = false): THREE.Vector3 | null {
    const l = this.state;
    if (!this.inside(p.pos, l.at)) return trailing ? null : this.aside(n, p);
    if (l.phase === 'run' && !this.inside(n.pos, l.at, 0.2)) return null;
    if (l.phase === 'arrive' || (l.phase === 'open' && this.w.time - l.t0 < 5 && this.inside(n.pos, l.at, 0.2))) return null;
    const [ps, pd] = beSD(p.pos.x, p.pos.z), rs = ps - MID.s, rd = pd - MID.d;
    const free = SEATS.filter(([a, b]) => Math.hypot(a - rs, b - rd) > 0.75);
    const i = this.squad().indexOf(n);
    const q = free[Math.max(0, i) % free.length], [x, z] = bePt(MID.s + q[0], MID.d + q[1]);
    return _seat.set(x, BE_LIFT.stops[l.at].y, z);
  }
  /** The player has got out: so does the squad, and does not stop in the doorway either. */
  private aside(n: Survivor, p: Survivor): THREE.Vector3 | null {
    const l = this.state, w = this.w, y = BE_LIFT.stops[l.at].y;
    if ((l.phase !== 'open' && l.phase !== 'arrive') || Math.abs(n.pos.y - y) > 1.5 || Math.abs(p.pos.y - y) > 2.2) return null;
    const [s, d] = beSD(n.pos.x, n.pos.z);
    if (s < BE_LIFT.s0 - 1.5 || s > CABIN.s1 + 0.2 || d < CABIN.d0 - 0.2 || d > CABIN.d1 + 0.2) return null;
    const free = ASIDE.map(([a, b]) => bePt(a, b)).filter(([x, z]) => !w.nav.isBlocked(x, z, y) && Math.hypot(x - p.pos.x, z - p.pos.z) > 1);
    if (!free.length) return null;
    const [x, z] = free[Math.max(0, this.squad().indexOf(n)) % free.length];
    return _seat.set(x, y, z);
  }
  private squad(): Survivor[] { return this.w.survivors.filter((s) => s.kind === 'npc' && !s.civil); }
  /** Is somebody of the squad still on the way to the cabin the player stands in? */
  private coming(): boolean {
    const w = this.w, p = w.player, at = this.state.at;
    return !!p && this.inside(p.pos, at) && this.squad().some((n) => n.active && !n.rideId && w.follows(n) && !this.inside(n.pos, at, 0.05) && w.nav.cost('player', n.pos.x, n.pos.z, n.pos.y, true) < 450);
  }
  /** The squad that missed the ride turns up with the next one. */
  nextTrip(n: Survivor, p: Survivor): boolean { return this.w.time > this.strandT && Lift.top(n.pos) !== Lift.top(p.pos) && this.state.phase === 'open'; }

  /**
   * Nobody is safe up there for good: infected with no way to the team take the stairs of the whole block. Most of them
   * come up the one that is open, past the 12th floor; a few come out of the other heads on the 13th. Left behind up
   * there, they are out of the game.
   */
  private stairs(dt: number): void {
    if ((this.stairT -= dt) > 0) return;
    this.stairT = 0.5;
    const w = this.w, alive = w.players.filter((p) => p.alive);
    if (!alive.length || !w.levels) return;
    const up = alive.filter((p) => Lift.top(p.pos)), someBelow = up.length < alive.length;
    if (!up.length) this.sent.length = 0;
    while (this.sent.length && w.time > this.sent[0].t && w.director.hunters() < w.opts.maxZombies) {
      const next = this.sent[0], at = this.head(up);
      if (!at) { if (this.noHead++ > 8) this.sent.shift(); else next.t = w.time + 2; break; }
      this.noHead = 0;
      this.sent.shift();
      w.spawnAt(next.type ?? w.director.pick(), at[0], at[1], at[2]).alerted = true;
    }
    let onTop = 0;
    for (const z of w.zombies) if (z.alive && Lift.top(z.pos)) onTop++;
    if (!up.length) {
      this.climbing.clear();
      for (const z of w.zombies) if (z.alive && !z.dormant && Lift.top(z.pos) && !this.inside(z.pos, 1)) { z.alive = false; z.deadT = 1e3; if (w.mode === 'endless' && w.state === 'active') w.toSpawn++; }
      return;
    }
    if (someBelow) return;
    const room = 10 + up.length * 4;
    for (const z of w.zombies) {
      if (!z.alive || Lift.top(z.pos) || z.exam || (z.dormant && w.mode === 'campaign')) continue;
      const [s, d] = beSD(z.pos.x, z.pos.z), far = Math.hypot(Math.max(0, Math.abs(s) - 30), Math.max(0, Math.abs(d - 20) - 20));
      const t = this.climbing.get(z.id);
      if (t === undefined) { if (far < 140 || w.mode === 'endless') this.climbing.set(z.id, w.time + 12 + w.rand() * 22 + Math.min(45, far * 0.25)); continue; } // (endless: a wave stands at the far end of the campus and comes all the same)
      if (w.time < t || onTop >= room) continue;
      const at = this.head(up);
      if (!at) continue;
      this.climbing.delete(z.id);
      z.pos.set(at[0] + (w.rand() - 0.5) * 0.8, at[1], at[2] + (w.rand() - 0.5) * 0.8);
      z.vel.set(0, 0, 0); z.vy = 0; z.lostT = 0; z.dormant = false; z.alerted = true;
      z.snapshotPrev();
      onTop++;
    }
  }

  private sent: { t: number; type?: ZombieType }[] = [];
  private noHead = 0;
  /** So many more on their way up, in sight over the next seconds: the story's share, and the director's while the team is up there. */
  climbers(n: number, type?: ZombieType): void { for (let i = 0; i < n; i++) this.sent.push({ t: this.w.time + 4 + i * 1.6 + this.w.rand() * 2, type }); this.sent.sort((a, b) => a.t - b.t); }
  get stillClimbing(): number { return this.sent.length; }

  /** Where the next one comes in sight: seven in ten on the open stairs below the 12th floor, else at a stair head up there; none of the team next to it, unseen if possible. */
  private head(up: Survivor[]): [number, number, number] | null {
    const w = this.w, nav = w.nav as LayeredNav, ok: [number, number, number][] = [], hidden: [number, number, number][] = [];
    const look = (s: number, d: number, h: number): boolean => {
      const [x, z] = bePt(s, d), y = nav.surfaceY(x, z, h);
      if (y === null || Math.abs(y - h) > 0.6 || up.some((p) => Math.hypot(p.pos.x - x, p.pos.z - z) < 9 && Math.abs(p.pos.y - y) < 4)) return false;
      ok.push([x, y, z]);
      // (below the 12th floor two landings are between them and whoever holds the top: what counts is whether one can look down there)
      if (h < BE_TOP.y - 1 ? up.some((p) => [0.5, 1.6].some((v) => w.collision.los(p.pos.x, p.pos.y + 1.7, p.pos.z, x, y + v, z))) : w.director.seen(x, y, z, 1.6)) return false;
      hidden.push([x, y, z]);
      return true;
    };
    if (look(...BE_TOP.below) && w.rand() < 0.7) return hidden[0];
    for (const [s, d] of BE_TOP.spawns) look(s, d, BE_TOP.y);
    const from = hidden.length ? hidden : ok;
    return from.length ? from[Math.floor(w.rand() * from.length)] : null;
  }
}
