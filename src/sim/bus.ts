import { BUS_AWAY, BUS_ROUTE } from '../world/layout';
import { terrainY } from '../world/terrain';
import type { World } from './World';

export { BUS_ROUTE };
const PATH = [...BUS_ROUTE, ...BUS_AWAY];
export const BUS_HALF = { l: 5.2, w: 1.3 };

/** Does the line from a to b go through the bus (its own axes: forward, sideways)? */
function crosses(af: number, as: number, bf: number, bs: number): boolean {
  let t0 = 0, t1 = 1;
  for (const [a, d, h] of [[af, bf - af, BUS_HALF.l - 0.3], [as, bs - as, BUS_HALF.w - 0.3]]) {
    if (Math.abs(d) < 1e-6) { if (Math.abs(a) > h) return false; continue; }
    const u = (-h - a) / d, v = (h - a) / d;
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}

/**
 * The last bus: a slow, solid thing on a fixed route that only rolls while someone is near it and nothing blocks the
 * road. Infected in front of it are run over; people are pushed aside.
 */
export class Bus {
  active = false;
  moving = false;
  /** engine on (sound, lights, shaking) */
  running = false;
  /** the driver waits */
  hold = false;
  /** metres along the route */
  s = 0;
  x = BUS_ROUTE[0][0];
  y = 0;
  z = BUS_ROUTE[0][1];
  yaw = 0;
  speed = 0;
  topSpeed = 1.75;
  /** route distances where something is in the way */
  blocks: number[] = [];
  private len: number[] = [];
  /** to the end of the escort, in front of the gate */
  readonly length: number;
  /** everybody is aboard: it drives off along the service road */
  leaving = false;

  constructor(private w: World) {
    let l = 0;
    this.len.push(0);
    for (let i = 1; i < PATH.length; i++) { l += Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]); this.len.push(l); }
    this.length = this.len[BUS_ROUTE.length - 1];
    this.place(0);
  }

  at(s: number): [number, number] {
    const q = Math.max(0, Math.min(this.len[this.len.length - 1], s));
    let i = 1;
    while (i < this.len.length - 1 && this.len[i] < q) i++;
    const f = (q - this.len[i - 1]) / (this.len[i] - this.len[i - 1] || 1), a = PATH[i - 1], b = PATH[i];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }

  /** Pose from two points under the axles, so it turns like a long vehicle. */
  place(s: number): void {
    this.s = s;
    const f = this.at(s + 3), r = this.at(s - 3);
    // before the route starts the bay's own direction holds
    const dx = f[0] - r[0], dz = f[1] - r[1];
    this.x = (f[0] + r[0]) / 2; this.z = (f[1] + r[1]) / 2;
    this.yaw = Math.atan2(-dx, -dz);
    this.y = (terrainY(f[0], f[1]) + terrainY(r[0], r[1])) / 2;
  }

  /** Shots and looks stop at it (they would go straight through otherwise). */
  shield(): void {
    this.w.collision.mover = this.active ? { x: this.x, z: this.z, y0: this.y + 0.45, y1: this.y + 3, c: Math.cos(this.yaw), s: Math.sin(this.yaw), l: BUS_HALF.l, w: BUS_HALF.w } : null;
  }

  update(dt: number): void {
    this.shield();
    if (!this.active) return;
    const w = this.w;
    let near = false;
    for (const p of w.players) if (p.active && Math.hypot(p.pos.x - this.x, p.pos.z - this.z) < 11) near = true;
    const ahead = this.blocks.find((b) => b > this.s && b - this.s < BUS_HALF.l + 2.2);
    const want = this.leaving ? 5 : this.running && !this.hold && near && ahead === undefined ? this.topSpeed : 0;
    this.speed += Math.max(-dt * 3, Math.min(dt * 0.9, want - this.speed));
    this.moving = this.speed > 0.05;
    if (this.speed > 0.01) this.place(Math.min(this.leaving ? Infinity : this.length, this.s + this.speed * dt));
    this.collide(dt);
  }

  /** Keep a body out of the bus (also run by a co-op client for its own player). */
  pushOut(p: { pos: { x: number; y: number; z: number }; radius: number }): void {
    if (!this.active || p.pos.y - this.y > 2.6 || p.pos.y - this.y < -1.5) return;
    const o = this.overlap(p.pos.x, p.pos.z, p.radius);
    if (o) { p.pos.x += o[0]; p.pos.z += o[1]; }
  }

  /** Shortest way out of the oriented box, and whether it leads out of the front. */
  private overlap(px: number, pz: number, r: number): [number, number, boolean] | null {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
      const dx = px - this.x, dz = pz - this.z;
      const fwd = -dx * s - dz * c, side = dx * c - dz * s;
      const ol = BUS_HALF.l + r - Math.abs(fwd), ow = BUS_HALF.w + r - Math.abs(side);
      if (ol <= 0 || ow <= 0) return null;
      if (ow < ol) { const k = Math.sign(side) * ow; return [c * k, -s * k, false]; }
      const k = Math.sign(fwd) * ol;
      return [-s * k, -c * k, fwd > 0];
  }

  /** Along the side of the bus towards the corner that is the shorter way round to (tx, tz); null when not against it. */
  around(px: number, pz: number, r: number, tx: number, tz: number): [number, number] | null {
    if (!this.active || !this.overlap(px, pz, r + 0.3)) return null;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const loc = (x: number, z: number): [number, number] => { const dx = x - this.x, dz = z - this.z; return [-dx * s - dz * c, dx * c - dz * s]; };
    const [pf, ps] = loc(px, pz), [tf, ts] = loc(tx, tz);
    const L = BUS_HALF.l + r + 0.2, W = BUS_HALF.w + r + 0.2;
    // clear line already (target on the same side)?
    // (a body that has come round the corner counts as being on the side, or it would step in and out of the corner for ever)
    const onSide = Math.abs(ps) / W > Math.abs(pf) / L || Math.abs(ps) > BUS_HALF.w + r - 0.06;
    if (onSide ? Math.sign(ts) === Math.sign(ps) && Math.abs(ts) > W - 0.3 : Math.sign(tf) === Math.sign(pf) && Math.abs(tf) > L - 0.3) return null;
    let best = Infinity, df = 0, ds = 0;
    for (const e of [-1, 1]) {
      const cf = onSide ? e * L : Math.sign(pf) * L, cs = onSide ? Math.sign(ps) * W : e * W;
      // a corner from which the way on leads through the bus is only the start of a longer way round
      const cost = Math.hypot(cf - pf, cs - ps) + Math.hypot(tf - cf, ts - cs) + (crosses(cf, cs, tf, ts) ? 2 * W + L : 0) + (onSide ? 0 : this.sideBlocked(e, r));
      if (cost < best) { best = cost; df = onSide ? e : 0; ds = onSide ? 0 : e; }
    }
    // keep clear of the paint while walking along it
    const out = onSide ? Math.sign(ps) * Math.max(0, Math.min(0.6, (W - Math.abs(ps)) * 3)) : 0;
    return [-s * df + c * (ds + out), -c * df - s * (ds + out)];
  }

  /** Things standing close to one side of the bus make that way round longer (checked again every second). */
  private sides: Record<number, [number, number]> = {};
  private sideBlocked(e: number, r: number): number {
    const k = this.sides[e], w = this.w;
    if (k && w.time - k[0] < 1) return k[1];
    if (w.role === 'client') return 0; // a client has no walking map
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), W = (BUS_HALF.w + r + 0.15) * e;
    let n = 0;
    for (let f = -BUS_HALF.l; f <= BUS_HALF.l; f += 0.7) if (w.nav.isBlocked(this.x - s * f + c * W, this.z - c * f - s * W, this.y + 0.2)) n++;
    this.sides[e] = [w.time, n * 6];
    return n * 6;
  }

  /** Push bodies out of the oriented box; run infected over when it moves. */
  private collide(dt: number): void {
    const w = this.w, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    for (const p of w.survivors) if (p.alive) this.pushOut(p);
    for (const z of w.zombies) {
      if (!z.alive || Math.hypot(z.pos.x - this.x, z.pos.z - this.z) > 7.5) continue;
      const o = this.overlap(z.pos.x, z.pos.z, z.radius);
      if (!o) continue;
      if (o[2] && this.speed > 0.8 && z.type !== 'proctor') { w.runOver(z, -s, -c); continue; }
      z.pos.x += o[0]; z.pos.z += o[1];
      // the flow field does not know the bus: walk round it
      const t = w.survivors.find((q) => q.id === z.targetId);
      const a = t && this.around(z.pos.x, z.pos.z, z.radius, t.pos.x, t.pos.z);
      if (a) { const v = Math.max(1.2, z.speed) * dt; z.pos.x += a[0] * v; z.pos.z += a[1] * v; }
    }
  }
}
