/**
 * Bodies in motion: what feet stand on, the steps of the infected close by, and the invigilator, who is heard before he is
 * seen: hard shoes, unhurried, and a bunch of keys.
 */
import { AREAS } from '../world/layout';
import { pointInPoly, polyBounds } from '../world/geom';
import type { Zombie } from '../sim/actors';
import type { World } from '../sim/World';
import type { AudioManager } from './AudioManager';

const SOFT = new Set(['lawn', 'soil', 'bed']), SMOOTH = new Set(['granite', 'marble', 'plaza']);
const ZONES = AREAS.filter((a) => SOFT.has(a.kind) || SMOOTH.has(a.kind)).map((a) => ({ soft: SOFT.has(a.kind), poly: a.poly, b: polyBounds(a.poly) }));

/** The footstep for a spot: grass and earth, smooth stone and floors indoors, or concrete. */
export function underfoot(w: World, x: number, y: number, z: number): 'step_grass' | 'step_tile' | 'step_concrete' {
  if (w.collision.ceilingAt(x, z, y + 1) < y + 7) return 'step_tile';
  for (const a of ZONES) if (x > a.b.minX && x < a.b.maxX && z > a.b.minZ && z < a.b.maxZ && pointInPoly(x, z, a.poly)) return a.soft ? 'step_grass' : 'step_tile';
  return 'step_concrete';
}

interface Gait { x: number; z: number; way: number; n: number; seen: number }
const STRIDE: Partial<Record<Zombie['type'], number>> = { walker: 0.62, runner: 1.25, brute: 0.95, crawler: 0.7, proctor: 0.82, riot: 0.75, bloater: 0.55 };

export class Crowd {
  private gaits = new Map<number, Gait>();
  private t = 0;
  private frame = 0;
  constructor(private a: AudioManager) {}

  update(dt: number, w: World): void {
    this.t += dt; this.frame++;
    const l = this.a.listener;
    let budget = 3; // steps started per frame, nearest bodies only
    for (const z of w.zombies) {
      if (!z.alive || z.dormant) continue;
      const boss = z.type === 'proctor', dx = z.pos.x - l.x, dz = z.pos.z - l.z, d2 = dx * dx + dz * dz;
      if (d2 > (boss ? 3600 : 400)) continue;
      let g = this.gaits.get(z.id);
      if (!g) this.gaits.set(z.id, (g = { x: z.pos.x, z: z.pos.z, way: Math.random() * 0.5, n: 0, seen: 0 }));
      const step = Math.hypot(z.pos.x - g.x, z.pos.z - g.z);
      g.x = z.pos.x; g.z = z.pos.z; g.seen = this.frame;
      if (step > 1.5 || z.mantle) continue; // moved by the game, not by feet
      g.way += step;
      if (g.way < (STRIDE[z.type] ?? 0.65) || budget <= 0) continue;
      g.way = 0; g.n++; budget--;
      const at = { x: z.pos.x, y: z.pos.y + 0.1, z: z.pos.z };
      if (boss) {
        this.a.play('shoe', { position: at, pitch: g.n % 2 ? 1 : 0.96 });
        if (g.n % 4 === 2) this.a.play('keys', { position: { ...at, y: at.y + 0.9 }, volume: 0.7 + Math.random() * 0.3 });
      } else if (z.type === 'crawler') this.a.play('step_drag', { position: at, volume: 1 });
      else if (g.n % 2 && z.type !== 'runner' && z.type !== 'brute') this.a.play('step_drag', { position: at, volume: 0.65 });
      else this.a.play(underfoot(w, at.x, z.pos.y, at.z), { position: at, volume: z.type === 'brute' ? 1.6 : 0.6, pitch: z.type === 'brute' ? 0.74 : 0.95 });
    }
    if (this.t > 4) { this.t = 0; for (const [id, g] of this.gaits) if (this.frame - g.seen > 200) this.gaits.delete(id); }
  }
  clear(): void { this.gaits.clear(); }
}

/** A body keeps its voice: the same person groans and screams at the same pitch. */
export const throatOf = (z: { id: number; type?: string }): number => (z.type === 'brute' ? 0.8 : z.type === 'bloater' ? 0.86 : 0.92 + ((z.id * 37) % 17) / 100);
