import * as THREE from 'three';
import type { ZombieType } from './actors';
import { ENEMIES } from './enemies';
import type { LayeredNav } from './LayeredNav';
import { Lift } from './lift';
import type { World } from './World';

/** Part of the campus with its own resident infected (dormant until disturbed). Rect in x/z, floor range in y. */
export interface Area { id: string; x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; n: number; types?: Partial<Record<ZombieType, number>> }

export type Phase = 'build' | 'peak' | 'relax' | 'off';

export interface HordeOrder { left: number; every: number; t: number; at: THREE.Vector3 | null; types?: Partial<Record<ZombieType, number>>; max: number; /** at most so many of a type awake at once; a walker comes instead */ caps?: Partial<Record<ZombieType, number>> }

const _spot = { x: 0, y: 0, z: 0 };

/**
 * The AI director of the campaign (and the source of every out-of-sight spawn). It measures how hard the team has it
 * and moves through build → peak → relax; the story script can order hordes on top. It never spawns in view.
 */
export class Director {
  /** 0..1: how much the team is going through right now */
  intensity = 0;
  phase: Phase = 'off';
  private phaseT = 0;
  private spawnT = 3;
  private orders: HordeOrder[] = [];
  areas: Area[] = [];
  private filled = new Map<string, number>();
  private areaT = 0;
  private cullT = 0;

  constructor(private w: World) {}

  /** Turn the free-roaming pacing on (campaign) or off (scripted moments, endless). */
  set running(v: boolean) { this.phase = v ? (this.phase === 'off' ? 'build' : this.phase) : 'off'; if (!v) this.phaseT = 0; }
  get running(): boolean { return this.phase !== 'off'; }

  /** Quiet for a while whatever happens (after an objective). */
  relax(seconds: number): void { if (this.phase !== 'off') { this.phase = 'relax'; this.phaseT = seconds; } }

  /**
   * How many may hunt the team at once: `solo` for one player, a third more for each further one. The quality setting's
   * limit (maxZombies) only cuts it on the weakest machines, so the game is as hard at every setting.
   */
  crowd(solo: number): number { return Math.min(this.w.opts.maxZombies, Math.round(solo * (1 + 0.33 * (this.w.players.length - 1)))); }

  hurt(amount: number): void { this.intensity = Math.min(1, this.intensity + amount / 130); }

  horde(n: number, at: THREE.Vector3 | null, o: Partial<HordeOrder> = {}): HordeOrder {
    const h: HordeOrder = { left: n, every: 0.35, t: 0.4, at: at ? at.clone() : null, max: this.w.mode === 'campaign' ? this.crowd(34) : this.w.opts.maxZombies, ...o };
    this.orders.push(h);
    return h;
  }
  clearHordes(): void { this.orders.length = 0; }
  get hordeLeft(): number { return this.orders.reduce((n, o) => n + o.left, 0); }

  setAreas(a: Area[]): void { this.areas = a; this.filled.clear(); }

  hunters(): number { let n = 0; for (const z of this.w.zombies) if (z.alive && !z.dormant) n++; return n; }

  pick(types?: Partial<Record<ZombieType, number>>): ZombieType {
    const w = this.w;
    const t = types ?? this.defaultMix();
    let sum = 0;
    for (const k in t) sum += t[k as ZombieType]!;
    let r = w.rand() * sum;
    for (const k in t) { r -= t[k as ZombieType]!; if (r <= 0) return k as ZombieType; }
    return 'walker';
  }

  /** What roams at the current heat. */
  defaultMix(): Partial<Record<ZombieType, number>> {
    const h = this.w.heat;
    return {
      walker: 10, runner: h >= 1 ? 1 + h * 1.1 : 0.3, crawler: 0.5, spitter: h >= 1.5 ? 0.35 + h * 0.12 : 0,
      bloater: h >= 1 ? 0.35 + h * 0.08 : 0, riot: h >= 2.5 ? 0.3 + h * 0.1 : 0, brute: h >= 3 ? 0.12 + h * 0.04 : 0,
    };
  }

  update(dt: number): void {
    const w = this.w;
    if (w.role === 'client') return;
    this.intensity = Math.max(0, this.intensity - dt * 0.035);
    // scripted hordes
    for (let i = this.orders.length - 1; i >= 0; i--) {
      const o = this.orders[i];
      o.t -= dt;
      if (o.left <= 0) { this.orders.splice(i, 1); continue; }
      if (o.t > 0 || this.hunters() + w.lift.stillClimbing >= Math.min(o.max, w.opts.maxZombies)) continue;
      o.t = o.every * (0.6 + w.rand() * 0.8);
      let type = this.pick(o.types);
      const cap = o.caps?.[type];
      if (cap !== undefined) { let n = 0; for (const z of w.zombies) if (z.alive && !z.dormant && z.type === type) n++; if (n >= cap) type = 'walker'; }
      if (this.spawnHidden(type, o.at)) o.left--;
    }
    if (w.mode !== 'campaign' || w.state === 'gameover') return;
    this.updateAreas(dt);
    this.cull(dt);
    if (this.phase === 'off') return;
    // pressure right now: infected close by
    let close = 0;
    for (const z of w.zombies) {
      if (!z.alive || z.dormant) continue;
      for (const s of w.survivors) if (s.kind === 'player' && s.alive && Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < 9 && Math.abs(s.pos.y - z.pos.y) < 2) { close++; break; }
    }
    this.intensity = Math.min(1, this.intensity + close * dt * 0.012);
    this.phaseT -= dt;
    const n = Math.max(1, w.players.length);
    const calm = w.players.every((p) => !p.alive || w.inSafeZone(p.pos.x, p.pos.y, p.pos.z));
    if (calm) return;
    if (this.phase === 'relax') {
      if (this.phaseT <= 0) { this.phase = 'build'; this.phaseT = 40 + w.rand() * 30; }
      return;
    }
    if (this.phase === 'build') {
      this.spawnT -= dt;
      const want = 3 + w.heat * 1.4 + n * 1.2;
      if (this.spawnT <= 0 && this.hunters() + w.lift.stillClimbing < want) { this.spawnT = Math.max(1.6, 5.5 - w.heat * 0.6) * (0.6 + w.rand() * 0.9); this.spawnHidden(this.pick(), null); }
      if (this.phaseT <= 0) {
        this.phase = 'peak';
        this.phaseT = 26;
        const size = Math.round((7 + w.heat * 3) * (0.55 + 0.45 * n) * w.opts.difficulty);
        this.horde(size, null);
        w.events.emit('special', { id: 0, type: 'walker', act: 'horde', position: (w.player ?? w.survivors[0]).pos.clone() });
      }
      return;
    }
    // peak: over when it's spent, or the team is close to breaking
    if ((this.phaseT <= 0 && this.hunters() < 4 && !this.orders.length) || this.intensity > 0.92 || this.phaseT < -40) {
      this.phase = 'relax';
      this.phaseT = 22 + w.rand() * 16 + this.intensity * 14;
    }
  }

  /** Spawn on a floor someone can be reached from, 24–62 m of walking away, that no player can see. */
  spawnHidden(type: ZombieType, around: THREE.Vector3 | null): boolean {
    const w = this.w;
    if (!w.levels) return false;
    const ps = w.players.filter((p) => p.alive);
    if (!ps.length) return false;
    const c = around ?? ps[Math.floor(w.rand() * ps.length)].pos;
    const nav = w.nav as LayeredNav;
    for (let k = 0; k < 7; k++) {
      if (!nav.randomSpot(w.rand, c.x, c.z, 14, 50, 230 - k * 8, 620 + k * 40, _spot)) continue;
      if (w.inSafeZone(_spot.x, _spot.y, _spot.z, 4) || this.seen(_spot.x, _spot.y, _spot.z, ENEMIES[type].height)) continue;
      if (Lift.top(_spot)) { w.lift.climbers(1, type); return true; } // nobody appears on BE's roof: they come up the stairs
      const z = w.spawnAt(type, _spot.x, _spot.y, _spot.z);
      z.alerted = true;
      return true;
    }
    return false;
  }

  /** Can any player see a body standing there? (Beyond 60 m at night, or 85 m by day, nobody notices.) */
  seen(x: number, y: number, z: number, h: number): boolean {
    const w = this.w;
    const far = w.timeOfDay > 0.55 && w.timeOfDay < 1.35 ? 60 : 85;
    for (const p of w.players) {
      if (!p.alive) continue;
      const d = Math.hypot(p.pos.x - x, p.pos.z - z);
      if (d > far) continue;
      if (d < 13) return true;
      const ey = p.pos.y + 1.7;
      if (w.collision.los(p.pos.x, ey, p.pos.z, x, y + h * 0.95, z) || w.collision.los(p.pos.x, ey, p.pos.z, x, y + 0.5, z)) return true;
    }
    return false;
  }

  /** Residents appear when someone first comes near their area, and go again when everyone is far away. */
  private updateAreas(dt: number): void {
    this.areaT -= dt;
    if (this.areaT > 0) return;
    this.areaT = 0.5;
    const w = this.w, nav = w.nav as LayeredNav;
    for (const a of this.areas) {
      const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2;
      let d = Infinity;
      for (const p of w.players) if (p.alive) d = Math.min(d, Math.max(0, Math.max(a.x0 - p.pos.x, p.pos.x - a.x1, a.z0 - p.pos.z, p.pos.z - a.z1)));
      const have = this.filled.get(a.id) ?? 0;
      const want = Math.round(a.n * (w.timetable?.weight(a.id) ?? 1) * (0.75 + w.heat * 0.12) * (0.6 + 0.4 * Math.min(4, w.players.length)));
      if (d > 48 || have >= want) continue;
      let alive = 0;
      for (const z of w.zombies) if (z.alive) alive++;
      for (let k = 0; k < 4 && alive < w.opts.maxZombies * 0.8; k++) {
        const x = a.x0 + w.rand() * (a.x1 - a.x0), z = a.z0 + w.rand() * (a.z1 - a.z0);
        const y = a.y0 + w.rand() * (a.y1 - a.y0);
        const sy = nav.surfaceY(x, z, y);
        if (sy === null || sy < a.y0 - 0.5 || sy > a.y1 + 0.5 || nav.thinAt(x, z, sy) || nav.gateAt(x, z, sy) >= 0 || w.inSafeZone(x, sy, z, 3) || this.seen(x, sy, z, 1.6)) continue;
        const type = this.pick(a.types ?? { walker: 10, runner: w.heat, crawler: 0.8, screamer: w.heat >= 1 ? 0.45 : 0, bloater: w.heat >= 1 ? 0.5 : 0, spitter: w.heat >= 2 ? 0.5 : 0, riot: w.heat >= 2.5 ? 0.4 : 0 });
        const r = w.rand();
        w.spawnAt(type, x, sy, z, { dormant: true, area: a.id, act: type === 'screamer' ? 'sit' : type === 'crawler' ? 'idle' : r < 0.4 ? 'idle' : r < 0.72 ? 'wander' : r < 0.9 ? 'eat' : 'sit' });
        this.filled.set(a.id, (this.filled.get(a.id) ?? 0) + 1);
        alive++;
        break;
      }
      void cx; void cz;
    }
  }

  /** Nobody lives here any more (a scene needs the place); those who did and were not noticed are gone. */
  close(...ids: string[]): void {
    const Z = this.w.zombies;
    for (const id of ids) this.filled.set(id, 1e3);
    for (let i = Z.length - 1; i >= 0; i--) { const z = Z[i]; if (z.alive && z.dormant && ids.includes(z.area) && !this.w.players.some((p) => p.pos.distanceTo(z.pos) < 9)) Z.splice(i, 1); }
  }

  /** People may live there again. */
  open(...ids: string[]): void { for (const id of ids) this.filled.delete(id); }

  /** Let an area fill up again (a new chapter). */
  refill(share = 0.7): void { for (const [k, v] of this.filled) this.filled.set(k, Math.floor(v * (1 - share))); }

  /** Far, unseen, idle ones make room for others. */
  private cull(dt: number): void {
    this.cullT -= dt;
    if (this.cullT > 0) return;
    this.cullT = 1.2;
    const w = this.w;
    for (let i = w.zombies.length - 1; i >= 0; i--) {
      const z = w.zombies[i];
      if (!z.alive || z.type === 'proctor' || z.exam || (z.stays && z.dormant)) continue;
      let d = Infinity;
      for (const p of w.players) if (p.alive) d = Math.min(d, Math.hypot(p.pos.x - z.pos.x, p.pos.z - z.pos.z));
      if (d < (z.dormant ? 80 : 110) || this.seen(z.pos.x, z.pos.y, z.pos.z, 1.7)) continue;
      if (z.area && this.filled.has(z.area)) this.filled.set(z.area, Math.max(0, this.filled.get(z.area)! - 1));
      w.zombies.splice(i, 1);
    }
  }
}
