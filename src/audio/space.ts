/**
 * How the place around the listener sounds: open air, between buildings, under a roof, in a hall. A few rays into the
 * collision world every quarter second give the size of the room; the mixer sets its reverbs and the outdoor sounds from it.
 */
export interface Solid {
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): { dist: number } | null;
  ceilingAt(x: number, z: number, y: number): number;
}
const DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)] as const);

export class Space {
  /** 0 open sky … 1 closed room */
  indoor = 0;
  /** metres to the walls (mean, capped) and to the ceiling */
  size = 30; height = 30;
  /** how much of the outdoor echo comes back: buildings all round, not a lawn */
  walls = 0.5;
  /** under any roof at all (rain cannot fall here) */
  roofed = 0;
  private t = 0;
  private k = 0;
  private d = new Float32Array(8).fill(30);
  private roof = new Float32Array(4);

  update(dt: number, w: Solid, x: number, y: number, z: number): void {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.06; // one or two rays at a time: the whole circle takes about half a second
    const i = this.k++ % 8, [dx, dz] = DIRS[i];
    this.d[i] = w.raycast(x, y, z, dx, 0.02, dz, 60)?.dist ?? 60;
    if (i % 2 === 0) { const j = i / 2, r = 2.2; const c = w.ceilingAt(x + (j === 1 ? r : j === 3 ? -r : 0), z + (j === 0 ? r : j === 2 ? -r : 0), y); this.roof[j] = Number.isFinite(c) ? c - y : 99; }
    if (i !== 7) return;
    let near = 0, mean = 0, over = 0, h = 0;
    for (const v of this.d) { mean += Math.min(v, 45) / 8; if (v < 14) near++; }
    for (const v of this.roof) if (v < 14) { over += 0.25; h += v; }
    const closed = over * Math.min(1, Math.max(0, near - 2) / 4);
    this.roofed += (over - this.roofed) * 0.7;
    this.indoor += (closed - this.indoor) * 0.7;
    this.size += (mean - this.size) * 0.7;
    this.height = over ? h / (over * 4) + 1.6 : 30;
    let back = 0;
    for (const v of this.d) if (v > 4 && v < 55) back++;
    this.walls += (back / 8 - this.walls) * 0.5;
  }
  /** 0 … 1: this is a big hall, not a room or corridor */
  get hall(): number { return this.indoor * Math.min(1, Math.max(0, (this.size - 7) / 7)) * Math.min(1, Math.max(0, (this.height - 3.4) / 2)); }
}
