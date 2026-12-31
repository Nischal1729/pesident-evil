import * as THREE from 'three';
import type { Zombie } from '../actors';
import { wake } from '../enemies';
import type { LayeredNav } from '../LayeredNav';
import type { V3 } from '../shared';
import type { World } from '../World';
import { CAMPAIGN_SPOTS as S } from './spots';

/**
 * The college bell. The infected keep the one routine they knew best, and everybody here knew the bell: when it rings they
 * lose interest in whatever they were chasing and walk to the next class. Between bells one part of the campus is crowded and
 * the rest is thin, and the HUD says which, so a route can be planned around it.
 */
export interface ClassZone { id: string; name: string; areas: string[]; at: V3[] }
export const ZONES: ClassZone[] = [
  { id: 'be', name: 'BE Block', areas: ['be_g', 'be_1', 'be_2'], at: [S.beDoor.pos] },
  { id: 'quad', name: 'the Quad', areas: ['quad_n', 'quad_s', 'gjb_g'], at: [[37, 6, -56], [37, 6, -84]] },
  { id: 'mrd', name: 'MRD Block', areas: ['mrd_l', 'mrd_a', 'oat'], at: [S.mrdDoor.pos] },
  { id: 'lawn', name: 'the lawn', areas: ['lawn', 'forecourt', 'plaza', 'park_low', 'park_up'], at: [[105, 0, -46], [102, 0, -88]] },
  { id: 'food', name: 'the food court', areas: ['south_e', 'south_m', 'south_w', 'cafe', 'west_rd', 'hostel'], at: [[-20, 0, 50], [60, 0, 50]] },
];
const PERIOD = 150;
const WALK = 24; // seconds after the bell during which a walking player can move among them

export class Timetable {
  running = false;
  private at = 0;
  private fieldT = 0;
  private n = 0;
  constructor(private w: World) {}

  get zone(): ClassZone { return ZONES[this.at]; }

  /** Start the clock: class is in zone `i` until the first bell. */
  start(i: number, first = PERIOD): void {
    this.running = true;
    this.at = i;
    this.n = 1;
    this.publish(first);
  }
  stop(): void { this.running = false; if (this.w.shared.bell) { this.w.shared.bell = null; this.w.touch(); } }

  private publish(len: number): void {
    const w = this.w;
    w.shared.bell = { n: this.n, zone: this.zone.name, next: ZONES[(this.at + 1) % ZONES.length].name, until: w.time + len, len, rang: w.time };
    w.touch();
  }

  /** How full an area is right now. */
  weight(area: string): number { return !this.running ? 1 : this.zone.areas.includes(area) ? 1.75 : 0.5; }

  update(dt: number): void {
    const w = this.w, b = w.shared.bell;
    if (!this.running || !b) return;
    this.fieldT -= dt;
    if (this.fieldT <= 0) { this.fieldT = 4; w.nav.request('class', this.zone.at.map(([x, y, z]) => ({ x, y, z }))); }
    if (w.time >= b.until) this.ring();
  }

  /** Ring it now: hunters forget what they were doing and everybody who is in the wrong place walks. */
  ring(to = (this.at + 1) % ZONES.length): void {
    const w = this.w;
    this.running = true;
    this.at = to;
    this.n++;
    this.publish(PERIOD);
    this.fieldT = 0;
    w.events.emit('bell', { n: this.n, zone: this.zone.name });
    for (const z of w.zombies) this.dismiss(z);
  }

  private dismiss(z: Zombie): void {
    const w = this.w;
    if (!z.alive || z.type === 'proctor' || z.type === 'brute' || z.exam || z.actT >= 0 || z.mantle || z.state === 'gate') return;
    if (!z.dormant) {
      // one that already has its hands on somebody finishes what it started
      for (const s of w.survivors) if (s.alive && !s.civil && s.pos.distanceToSquared(z.pos) < 7) return;
      w.loseInterest(z);
    } else if (this.zone.areas.includes(z.area)) return;
    z.wakeT = 0;
    z.targetId = 0;
    z.commute = 45 + w.rand() * 25;
    z.commuteWait = 0.6 + w.rand() * 5;
    z.anim.act = 'idle';
  }
}

const _d = { x: 0, z: 0, y: 0 };
/** One tick of walking to class; false when it has arrived (or lost the way) and goes back to standing about. */
export function commute(w: World, z: Zombie, dt: number): boolean {
  if (z.commuteWait > 0) {
    z.commuteWait -= dt;
    z.vel.x *= Math.max(0, 1 - dt * 5); z.vel.z *= Math.max(0, 1 - dt * 5);
    z.anim.speed = Math.hypot(z.vel.x, z.vel.z);
    if (z.commuteWait <= 0) z.anim.act = 'wander';
    return true;
  }
  z.commute -= dt;
  const zone = w.timetable?.zone;
  const near = zone?.at.some((p) => Math.hypot(p[0] - z.pos.x, p[2] - z.pos.z) < 5 + (z.id % 9) && Math.abs(p[1] - z.pos.y) < 2);
  if (z.commute <= 0 || near || !zone) { arrive(z, zone); return false; }
  _d.y = -Infinity;
  const gi = (w.nav as LayeredNav).descend('class', z.pos.x, z.pos.z, _d, z.pos.y);
  if (gi === -2 || (gi >= 0 && !w.gates[gi].broken)) { arrive(z, undefined); return false; }
  if (_d.y > -Infinity && w.tryClimb(z, _d.x, _d.z, _d.y, 1.6)) return true;
  // side by side rather than nose to tail
  const k = (((z.id * 7) % 11) / 11 - 0.5) * 0.5;
  const dx = _d.x - _d.z * k, dz = _d.z + _d.x * k, l = Math.hypot(dx, dz) || 1;
  w.steer(z, dx / l, dz / l, (z.type === 'crawler' ? 0.8 : 1.15) + (z.id % 5) * 0.06, dt);
  return true;
}
function arrive(z: Zombie, zone: ClassZone | undefined): void {
  z.commute = 0;
  z.homeX = z.pos.x; z.homeZ = z.pos.z;
  z.wanderT = 0;
  z.anim.act = z.id % 3 ? 'wander' : 'idle';
  if (zone) z.area = zone.areas[z.id % zone.areas.length];
}

/** Seconds since the last bell during which walking (not running, not shooting) among them is safe. */
export function crowdCover(w: World): boolean { const b = w.shared.bell; return !!b && b.n > 1 && w.time - b.rang < WALK; }

/** Everybody sitting the exam that nobody ended: rows of them on the floor of the hall, deaf to anything but running and shots. */
export function seatExam(w: World, x0: number, z0: number, x1: number, z1: number, y: number, rows: number, cols: number, face: number): Zombie[] {
  const nav = w.nav as LayeredNav, out: Zombie[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + ((x1 - x0) * (c + 0.5)) / cols + (w.rand() - 0.5) * 0.25, z = z0 + ((z1 - z0) * (r + 0.5)) / rows + (w.rand() - 0.5) * 0.25;
    const sy = nav.surfaceY(x, z, y);
    if (sy === null || w.rand() < 0.12) continue;
    const q = w.spawnAt(w.rand() < 0.12 ? 'runner' : 'walker', x, sy, z, { dormant: true, act: 'sit', area: 'exam', yaw: face + (w.rand() - 0.5) * 0.3 });
    q.exam = true;
    out.push(q);
  }
  return out;
}
export const wakeAll = (w: World, list: Zombie[]): void => { for (const z of list) if (z.alive && z.dormant) wake(w, z, 0.3 + w.rand() * 1.6); };
void THREE;
