import type * as THREE from 'three';
import type { Survivor, Zombie } from './actors';
import { updateSpecial } from './enemies';
import type { LayeredNav } from './LayeredNav';
import type { World } from './World';

export const PROCTOR_NAME = 'THE PROCTOR';
const _spot = { x: 0, y: 0, z: 0 };

/**
 * The Proctor. Before the fight he hunts: he turns up out of sight, walks after someone, can be hurt until he staggers
 * and leaves, and comes back later. In the fight he has a real health bar and three phases.
 */
export class Boss {
  body: Zombie | null = null;
  /** he comes looking for the team between objectives */
  hunting = false;
  private nextT = 60;
  private presentT = 0;
  private poise = 0;
  private leaving = false;
  fight = false;
  private phase = 0;
  private slamCd = 4;
  private chargeCd = 6;
  private throwCd = 7;
  private summonT = 0;
  /** the antiserum makes him vulnerable */
  weakened = false;
  onDefeated: (() => void) | null = null;

  constructor(private w: World) {}

  reset(): void { this.despawn(); this.hunting = this.fight = this.weakened = false; this.nextT = 60; this.onDefeated = null; }

  private strength(): number { const n = this.w.players.length; return (0.55 + 0.45 * n) * (0.7 + 0.3 * (this.w.opts.danger ?? 1)); }

  startHunt(delay: number): void { this.hunting = true; this.nextT = delay; }

  /** Send him away now (a siren, an objective finished). */
  driveOff(): void {
    const b = this.body;
    if (!b || this.fight) return;
    this.leaving = true;
    this.act(b, 'stagger', 2.2);
    this.w.events.emit('special', { id: b.id, type: 'proctor', act: 'retreat', position: b.pos.clone() });
  }

  startFight(x: number, y: number, z: number): Zombie {
    this.despawn();
    const w = this.w;
    this.fight = true;
    this.hunting = false;
    this.phase = 0;
    this.leaving = false;
    const b = w.spawnAt('proctor', x, y, z);
    b.maxHealth = b.health = 15000 * this.strength();
    this.body = b;
    w.shared.boss = { name: PROCTOR_NAME, hp: b.health, max: b.maxHealth };
    w.touch();
    w.events.emit('special', { id: b.id, type: 'proctor', act: 'appear', position: b.pos.clone() });
    return b;
  }

  private despawn(): void {
    const w = this.w;
    if (this.body) { const i = w.zombies.indexOf(this.body); if (i >= 0) w.zombies.splice(i, 1); }
    this.body = null;
    if (w.shared.boss) { w.shared.boss = null; w.touch(); }
  }

  private act(b: Zombie, a: Zombie['anim']['act'], dur: number): void {
    b.anim.act = a; b.anim.actP = 0; b.actT = 0; b.actDur = dur; b.actDone = false;
    b.attackT = -1; b.anim.attackP = -1;
  }

  update(dt: number): void {
    const w = this.w;
    if (w.role === 'client') return;
    if (this.body && !w.zombies.includes(this.body)) this.body = null;
    const b = this.body;
    if (this.fight) {
      if (!b) return;
      if (w.shared.boss && Math.abs(w.shared.boss.hp - b.health) > b.maxHealth * 0.004) { w.shared.boss.hp = Math.max(0, b.health); w.touch(); }
      if (!b.alive) {
        this.fight = false;
        w.shared.boss = null;
        w.touch();
        const f = this.onDefeated;
        this.onDefeated = null;
        f?.();
        return;
      }
      const ph = b.health <= b.maxHealth * 0.33 ? 2 : b.health <= b.maxHealth * 0.68 ? 1 : 0;
      if (ph > this.phase) {
        this.phase = ph;
        this.act(b, 'scream', 2.0);
        b.actDone = true;
        w.events.emit('special', { id: b.id, type: 'proctor', act: 'scream', position: b.pos.clone() });
        w.director.horde(Math.round((8 + ph * 4) * (0.6 + 0.4 * w.players.length)), b.pos);
      }
      this.summonT += dt;
      if (this.summonT > (ph === 2 ? 14 : 20)) { this.summonT = 0; w.director.horde(4 + ph * 2 + w.players.length, b.pos); }
      return;
    }
    if (!this.hunting) return;
    if (!b) {
      this.nextT -= dt;
      const calm = w.players.every((p) => !p.alive || w.inSafeZone(p.pos.x, p.pos.y, p.pos.z));
      if (this.nextT <= 0 && !calm) this.appear();
      return;
    }
    this.presentT += dt;
    if (this.presentT > 95 && !this.leaving) { this.leaving = true; w.events.emit('special', { id: b.id, type: 'proctor', act: 'retreat', position: b.pos.clone() }); }
    if (this.leaving && this.presentT > 3 && b.actT < 0) {
      let near = Infinity;
      for (const p of w.players) if (p.alive) near = Math.min(near, p.pos.distanceTo(b.pos));
      if (near > 24 && !w.director.seen(b.pos.x, b.pos.y, b.pos.z, 2.3) || near > 60) { this.despawn(); this.nextT = 130 + w.rand() * 90; }
    }
  }

  private appear(): void {
    const w = this.w;
    const ps = w.players.filter((p) => p.alive);
    if (!ps.length) return;
    const p = ps[Math.floor(w.rand() * ps.length)];
    const nav = w.nav as LayeredNav;
    for (let k = 0; k < 6; k++) {
      if (!nav.randomSpot(w.rand, p.pos.x, p.pos.z, 18, 46, 240, 700, _spot) || w.inSafeZone(_spot.x, _spot.y, _spot.z, 6) || w.director.seen(_spot.x, _spot.y, _spot.z, 2.3)) continue;
      const b = w.spawnAt('proctor', _spot.x, _spot.y, _spot.z);
      this.body = b;
      this.presentT = 0;
      this.poise = 0;
      this.leaving = false;
      this.slamCd = 5;
      this.chargeCd = 8;
      w.events.emit('special', { id: b.id, type: 'proctor', act: 'appear', position: b.pos.clone() });
      return;
    }
    this.nextT = 4;
  }

  /** Hunting: nothing kills him, but enough pain makes him stagger and go. */
  modifyDamage(z: Zombie, dmg: number, _dir: THREE.Vector3, head: boolean): number {
    const k = this.weakened ? 1.5 : 1;
    if (this.fight) {
      // the coat takes most of it; reeling (ran into a wall, a grenade at his feet) he is wide open
      if (z.anim.act === 'scream') return 0;
      const d = dmg * k * (z.anim.act === 'stagger' ? 1.7 : head ? 0.42 : 0.5);
      // each phase is played: no single burst skips one
      const floor = z.maxHealth * [0.68, 0.33, 0][this.phase];
      return Math.min(d, Math.max(0, z.health - floor) + (this.phase < 2 ? 1 : 1e9));
    }
    this.poise += dmg * k;
    if (this.poise > 1500 * this.strength() && !this.leaving) {
      for (const p of this.w.players) this.w.addPoints(p, 300, 'Drove him off');
      this.driveOff();
    }
    return 0;
  }

  /** His movement and attacks; true when handled here (else the common chase and swipe run). */
  updateBody(z: Zombie, target: Survivor | undefined, dt: number): boolean {
    const w = this.w;
    this.slamCd -= dt;
    this.chargeCd -= dt;
    this.throwCd -= dt;
    if (z.actT >= 0) return updateSpecial(w, z, target, dt);
    if (this.leaving && !this.fight) {
      // walk away from everyone, unhurried
      let ax = 0, az = 0;
      for (const p of w.players) if (p.alive) { const d = p.pos.distanceTo(z.pos) || 1; ax += (z.pos.x - p.pos.x) / (d * d); az += (z.pos.z - p.pos.z) / (d * d); }
      const l = Math.hypot(ax, az) || 1;
      z.targetId = 0;
      return w.steer(z, ax / l, az / l, 2.6, dt);
    }
    if (!target) return false;
    const dx = target.pos.x - z.pos.x, dz = target.pos.z - z.pos.z, d = Math.hypot(dx, dz);
    const level = Math.abs(target.pos.y - z.pos.y) < 1.2;
    // a patient walk, a little faster when he's lost sight or the end is near
    z.speed = (this.fight ? 2.9 + this.phase * 0.6 : 2.1) + (d > 14 ? 1.6 : 0);
    if (level && this.slamCd <= 0 && d < 4.4 && z.attackT < 0) {
      this.slamCd = (this.fight ? 5.2 - this.phase * 1.1 : 9) + w.rand() * 2;
      this.act(z, 'slam', 1.55);
      return true;
    }
    if (level && this.chargeCd <= 0 && d > 7 && d < 22 && z.attackT < 0 && z.hasLosFar(w, target)) {
      this.chargeCd = (this.fight ? 7 - this.phase * 1.4 : 14) + w.rand() * 2.5;
      z.chargeX = dx / d; z.chargeZ = dz / d; z.chargeHit = 0;
      this.act(z, 'charge', 1.9);
      w.events.emit('special', { id: z.id, type: 'proctor', act: 'charge', position: z.pos.clone() });
      return true;
    }
    if (this.fight && this.phase > 0 && this.throwCd <= 0 && d > 5 && d < 24 && z.attackT < 0 && z.hasLosFar(w, target)) {
      this.throwCd = 8 - this.phase * 1.5 + w.rand() * 2;
      this.act(z, 'spit', 1.2);
      return true;
    }
    return false;
  }
}
