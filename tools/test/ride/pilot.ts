/** Steers a machine along a line of points with the keys a player has. Used by ride.mjs and by the bot (bot-page.ts). */
import type { World } from '../../../src/sim/World';
import type { Ride } from '../../../src/sim/ride/rides';
import { RIDE } from '../../../src/sim/ride/tuning';

export interface Keys { w: number; s: number; a: number; d: number }
const hyp = Math.hypot, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const TRY = [0, 0.1, -0.1, 0.2, -0.2, 0.32, -0.32, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1];

export class Pilot {
  there = false;
  /** places where it came to a stand, and where it had to give up */
  stood: number[][] = []; lost: number[][] = [];
  /** the point it aims at */
  tx = 0; tz = 0;
  private seg = 0; private still = 0; private n = 0; private back = 0; private tries = 0; private dodge = 0; private near = 99; private age = 0;
  constructor(private w: World, readonly r: Ride, private pts: [number, number][], private top = 99) {}

  tick(k: Keys): void {
    const m = this.r.m, P = this.pts, av = Math.abs(m.v);
    this.n++; this.age++;
    while (this.seg < P.length - 2 && hyp(P[this.seg + 1][0] - m.x, P[this.seg + 1][1] - m.z) < 3.5) this.seg++;
    let q = this.seg, [ax, az] = P[q], dx = P[q + 1][0] - ax, dz = P[q + 1][1] - az; const l = hyp(dx, dz) || 1, f = Math.max(0, Math.min(1, ((m.x - ax) * dx + (m.z - az) * dz) / (l * l)));
    if (f >= 1 && this.seg < P.length - 2) this.seg++;
    // along the line: the point to aim at, and how fast the bends that come can be taken
    let x = ax + dx * f, z = az + dz * f, left = 2.5 + av * 0.34, gone = 0, aimed = false, cap = this.top, h0 = Math.atan2(-dx, -dz);
    const see = 6 + av * 0.5 + (av * av) / 13;
    for (let i = 0; i < 40; i++) {
      const ex = P[q + 1][0], ez = P[q + 1][1], e = hyp(ex - x, ez - z);
      if (!aimed && (e >= left || q >= P.length - 2)) { const t = Math.min(1, left / (e || 1)); this.tx = x + (ex - x) * t; this.tz = z + (ez - z) * t; aimed = true; }
      left -= e; gone += e; x = ex; z = ez; q++;
      if (q >= P.length - 1) { cap = Math.min(cap, Math.sqrt(36 + 12 * gone)); break; }
      const h1 = Math.atan2(-(P[q + 1][0] - ex), -(P[q + 1][1] - ez)), turn = Math.abs(wrap(h1 - h0)), run = Math.min(hyp(P[q + 1][0] - ex, P[q + 1][1] - ez), 14); h0 = h1;
      if (turn > 0.12) { const R = Math.max(3, run / turn * 0.75), v = Math.sqrt(R * 9 * (1 + RIDE.hold * 0.4)); cap = Math.min(cap, Math.sqrt(v * v + 12 * Math.max(0, gone - 3))); }
      if (gone > see && aimed) break;
    }
    if (this.seg === P.length - 2 && hyp(x - m.x, z - m.z) < 4) { this.there = true; }
    const err = wrap(Math.atan2(-(this.tx - m.x), -(this.tz - m.z)) - m.yaw);
    if (Math.abs(err) > 0.5) cap = Math.min(cap, 6); else if (Math.abs(err) > 0.25) cap = Math.min(cap, 12);
    // like somebody with eyes: the way nearest to the wanted one that is free
    const C = this.w.collision, B = m.spec.body, nose = B?.long ?? 1, rad = B ? B.wide + 0.1 : 0.5, reach = 1 + nose + av * 0.55 + (av * av) / 17;
    const free = (o: number): number => { const y = m.yaw + o, s = Math.sin(y), c = Math.cos(y); let gy = m.y; for (let d = B ? nose * 0.7 : 0.9; d < reach; d += 0.6) { const px = m.x - s * d, pz = m.z - c * d, g = C.groundAt(px, pz, gy + 0.45); if (Math.abs(g - gy) > 0.5) return d; gy = g; if (C.blockedBand(px, pz, rad, gy + 0.35, gy + 1.4)) return d; } return 99; };
    if (this.n % 4 === 1) { let best = -1; for (const o of TRY) { const fr = free(err + o); if (fr > best + 0.6) { best = fr; this.dodge = o; if (fr > 90) break; } } this.near = best; }
    if (this.near < 90) cap = Math.min(cap, Math.max(1.5, Math.sqrt(13 * Math.max(0, this.near - 0.2 - nose))));
    const s = Math.max(-1, Math.min(1, -wrap(err + this.dodge) * (av > 12 ? 4.5 : 3))), on = Math.abs(s) > 0.12 && (Math.abs(s) > 0.8 || (this.n % 6) / 6 < Math.abs(s));
    k.a = on && s < 0 ? 1 : 0; k.d = on && s > 0 ? 1 : 0; k.w = m.v < cap ? 1 : 0; k.s = m.v > cap + 1.5 ? 1 : 0;
    if (this.back > 0) { this.back--; k.w = 0; k.s = 1; k.a = s > 0 ? 1 : 0; k.d = s > 0 ? 0 : 1; return; }
    if (av < 0.35 && this.age > 120) {
      if (++this.still > 50) {
        this.still = 0; this.back = 130; const at = [+m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1)];
        if (++this.tries === 1) this.stood.push(at);
        if (this.tries > 4) { this.lost.push(at); this.tries = 0; this.back = 0; }
      }
    } else { this.still = 0; if (av > 3) this.tries = 0; }
  }
}

/** Lines over the campus by name. */
export async function routes(): Promise<Record<string, [number, number][]>> {
  const L = await import('../../../src/world/layout'), road = (id: string) => L.ROADS.find((r) => r.id === id)!.pts.map((p) => [...p] as [number, number]), rev = <T>(a: T[]) => a.slice().reverse();
  return {
    east: [[150, -128], ...road('entry').slice(2), [78, -123], ...road('mrd_loop')],
    link: [...rev(road('b_mrd_link')), [-3, -158], ...rev(road('b_mrd_link_s'))],
    pesrd: road('pes_univ_rd'), straight: [[152, -128], [140, -128], [110, -125.4], [86, -123.3], ...road('pes_univ_rd').slice(1)], back: road('back_road').slice(0, -2),
    scooter: [[140, -128], ...road('scooter_rd'), [133, -112], [131.5, -106]],
  };
}
