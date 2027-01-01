import type { Actor } from '../../sim/actors';
import type { World } from '../../sim/World';
import type { Hit } from './Physics';

/**
 * Who bleeds leaves drops behind: the infected for a few metres after a shot, a survivor as long as the wounds are bad. Denser
 * the faster the wound runs, a small round drop now and then where somebody stands. Looks only, every machine for itself.
 */
interface Trail { x: number; z: number; /** metres until the next drop */ next: number; /** metres it still drips */ left: number; /** seconds since the last one */ idle: number }
const NEAR = 24, MOST = 24;

export class Drips {
  private trails = new Map<number, Trail>();
  private look = 0;
  /** drops that may still fall now (2.5 a second: marks are few, and bullet holes and pools matter more) */
  private budget = 4;
  constructor(private drop: (x: number, y: number, z: number, size: number, several: boolean) => void) {}

  clear(): void { this.trails.clear(); }

  hit(h: Hit, a: Actor | undefined): void {
    if (!a?.alive || h.dmg < 6) return;
    this.start(a, Math.min(7, 1.5 + h.dmg * 0.06));
  }
  private start(a: Actor, metres: number): void {
    const t = this.trails.get(a.id);
    if (t) t.left = Math.max(t.left, metres);
    else if (this.trails.size < MOST) this.trails.set(a.id, { x: a.pos.x, z: a.pos.z, next: 0.25, left: metres, idle: 0 });
  }

  update(dt: number, w: World, camX: number, camZ: number): void {
    this.budget = Math.min(4, this.budget + dt * 2.5);
    if ((this.look -= dt) < 0) {
      this.look = 0.3;
      for (const s of w.survivors) if (s.alive && !s.downed && s.health < s.maxHealth * 0.4) this.start(s, 0.6);
    }
    if (!this.trails.size) return;
    for (const [id, t] of this.trails) {
      let a: Actor | undefined;
      for (let i = 0; i < w.survivors.length && !a; i++) if (w.survivors[i].id === id) a = w.survivors[i];
      for (let i = 0; i < w.zombies.length && !a; i++) if (w.zombies[i].id === id) a = w.zombies[i];
      if (!a?.alive || t.left <= 0) { this.trails.delete(id); continue; }
      const x = a.pos.x, z = a.pos.z, d = Math.sqrt((x - t.x) * (x - t.x) + (z - t.z) * (z - t.z));
      t.x = x; t.z = z; t.idle += dt;
      if (d > 2) continue; // carried elsewhere (lift, respawn)
      t.next -= d; t.left -= d + dt * 0.15;
      if (t.next > 0 && t.idle < 1.6) continue;
      const still = t.next > 0;
      t.next = 0.3 + Math.random() * 0.75; t.idle = Math.random() * 0.6;
      if (this.budget < 1 || Math.abs(x - camX) > NEAR || Math.abs(z - camZ) > NEAR) continue;
      this.budget--;
      const r = still ? 0.16 : 0.1, several = !still && Math.random() < 0.25;
      this.drop(x + (Math.random() - 0.5) * 2 * r, a.pos.y, z + (Math.random() - 0.5) * 2 * r, several ? 0.34 + Math.random() * 0.28 : 0.14 + Math.random() * 0.16, several);
    }
  }
}
