import { isStair, type Cyl, type Prism, type StaticCollision } from '../../sim/Collision';
import { drawnFloor } from '../../world/drawnFloor';
import { groundTop } from '../../world/groundTop';
import { hyp } from './hyp';

/**
 * Contacts of small spheres with the campus (sim/Collision.ts: upright prisms, ramps, cylinders, the ground at y = 0).
 * The simulation only asks that world for circles and rays; loose things need to know which way out of a desk is.
 */

// the drawn ground, remembered on a 40 cm grid
const KEYS = new Int32Array(8192).fill(-1), TOPS = new Float32Array(8192);
function groundLift(x: number, z: number): number {
  const i = Math.floor(x * 2.5) + 4096, j = Math.floor(z * 2.5) + 4096, k = i * 8192 + j, h = (i * 73 + j * 1931) & 8191;
  if (KEYS[h] !== k) { KEYS[h] = k; TOPS[h] = groundTop((i - 4095.5) / 2.5, (j - 4095.5) / 2.5); }
  return TOPS[h];
}

/** What lift() is asked: x, z, y; and its answer (numbers handed over as arguments or results are boxed, and every joint of every body asks) */
const LQ = new Float64Array(4);
function lift(tag: string): void {
  if (tag === 'ramp') { LQ[3] = 0.055; return; }
  if (isStair(tag)) { LQ[3] = 0.05; return; }
  if (drawnFloor.sheetQ(LQ)) return;
  const x = LQ[0], z = LQ[1], y = LQ[2];
  let up = 0.006;
  // not measured: nobody walks there, or the map is not finished
  if (tag === 'ground' || tag === 'terrain') {
    if (tag === 'ground' && y < -0.5) up = 0.025; // the floor of a pit
    else if (tag === 'ground' && x > -20 && x < 76 && z > -112 && z < 4 && y < 0.5) up = 0.047; // ground floor of GJB and its quad
    else up = groundLift(x, z);
  } else if (tag === 'podium' || tag === 'slab' || tag === 'bld:gjb_library') up = 0.046;
  else if (tag === 'deck') up = x < 75 ? 0.045 : 0.001;
  else if (tag === 'landing') up = x > 60 && z > -140 ? 0.06 : 0.005;
  LQ[3] = up;
}
/** How far the drawn floor lies above the one the simulation walks on (roads, paving and polished floors are layers on top of it). */
export function drawnLift(x: number, z: number, y: number, tag: string): number {
  LQ[0] = x; LQ[1] = z; LQ[2] = y;
  lift(tag);
  return LQ[3];
}
export { isStair };

/** the contacts found by the last touch(): normal (3), depth */
export const CN = new Float32Array(16);
/** What SolidSet.touch() is asked: x, y, z, radius, and where it was a step ago (fractions passed as arguments would each be boxed). */
export const TQ = new Float64Array(7);
export const CTAG: string[] = ['', '', '', ''];
const MAXC = 3;
/** what outline() found: squared distance, the point, the normal there; then what crossed() found: normal and depth (numbers in module variables would be boxed at each write) */
const NR = new Float64Array(8);

/** Nearest point of the outline to the place asked for (TQ): squared distance, the point and the outward normal of that side. Returns whether (x, z) is inside. */
function outline(P: Prism): boolean {
  const p = P.pts, n = P.n, x = TQ[0], z = TQ[2];
  let inside = false, best = Infinity, bi = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = p[j * 2], az = p[j * 2 + 1], bx = p[i * 2], bz = p[i * 2 + 1], dx = bx - ax, dz = bz - az;
    if ((bz > z) !== (az > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
    let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t, qz = az + dz * t, d = (x - qx) * (x - qx) + (z - qz) * (z - qz);
    if (d < best) { best = d; NR[1] = qx; NR[2] = qz; bi = j; }
  }
  NR[0] = best;
  const j = (bi + 1) % n, ex = p[j * 2] - p[bi * 2], ez = p[j * 2 + 1] - p[bi * 2 + 1], l = hyp(ex, ez) || 1;
  NR[3] = -ez / l; NR[4] = ex / l;
  return inside;
}

/** The side through which the way from (ox, oz) to (x, z) enters the outline; false when it does not. */
function crossed(P: Prism): boolean {
  const p = P.pts, n = P.n, x = TQ[0], z = TQ[2], ox = TQ[4], oz = TQ[6], dx = x - ox, dz = z - oz;
  let best = 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = p[j * 2], az = p[j * 2 + 1], ex = p[i * 2] - ax, ez = p[i * 2 + 1] - az, den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((ax - ox) * ez - (az - oz) * ex) / den, u = ((ax - ox) * dz - (az - oz) * dx) / den;
    if (t < -1e-6 || t > 1 || u < -1e-6 || u > 1 + 1e-6 || t >= best) continue;
    const l = hyp(ex, ez) || 1, nx = -ez / l, nz = ex / l;
    if (nx * dx + nz * dz > 0) continue; // on its way out
    best = t; NR[5] = nx; NR[6] = nz; NR[7] = (ax - x) * nx + (az - z) * nz;
  }
  return best <= 1;
}

let cn = 0;
/** the contact put() files: normal, depth */
const PQ = new Float64Array(4);
function put(tag: string): void {
  const d = PQ[3];
  let k = cn;
  if (cn === MAXC) { // keep the deepest
    k = 0;
    for (let i = 1; i < MAXC; i++) if (CN[i * 4 + 3] < CN[k * 4 + 3]) k = i;
    if (CN[k * 4 + 3] >= d) return;
  } else cn++;
  CN[k * 4] = PQ[0]; CN[k * 4 + 1] = PQ[1]; CN[k * 4 + 2] = PQ[2]; CN[k * 4 + 3] = d; CTAG[k] = tag;
}

export class SolidSet {
  P: Prism[] = [];
  C: Cyl[] = [];
  private whole: number[] = [];
  /** the ground is dug out somewhere near */
  private pit = false;
  private x0 = 1; private x1 = 0; private z0 = 0; private z1 = 0; private y0 = 0; private y1 = 0;
  /** the drawn ground counts (bodies and bits lie on it), not only the one that is walked on */
  constructor(private col: StaticCollision) {}

  /** Make sure everything solid within r of a point is at hand; cheap while the point stays about where it was. */
  cover(x: number, y: number, z: number, r: number, spare = 0.6): void {
    if (x - r >= this.x0 && x + r <= this.x1 && z - r >= this.z0 && z + r <= this.z1 && y - r >= this.y0 && y + r <= this.y1) return;
    const m = r + spare;
    this.x0 = x - m; this.x1 = x + m; this.z0 = z - m; this.z1 = z + m; this.y0 = y - m; this.y1 = y + m;
    this.col.collect(this.x0, this.z0, this.x1, this.z1, this.y0, this.y1, this.P, this.C);
    this.pit = this.col.pitNear(this.x0, this.z0, this.x1, this.z1);
    // most of them are floors that reach across the whole box, or big things whose corner only is near: sort that out once
    const P = this.P;
    let n = 0;
    for (const p of P) { const w = this.where(p); if (w < 0) continue; P[n] = p; this.whole[n++] = w; }
    P.length = n;
  }
  /** 1: the outline holds the whole box; 0: its edge runs through; -1: outside */
  private where(p: Prism): number {
    const q = p.pts, n = p.n, { x0, x1, z0, z1 } = this;
    for (let i = 0, j = n - 1; i < n; j = i++) { // clip the edge to the box
      const ax = q[j * 2], az = q[j * 2 + 1], dx = q[i * 2] - ax, dz = q[i * 2 + 1] - az;
      let a = 0, b = 1;
      if (dx === 0) { if (ax < x0 || ax > x1) continue; } else { const u = (x0 - ax) / dx, v = (x1 - ax) / dx; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
      if (dz === 0) { if (az < z0 || az > z1) continue; } else { const u = (z0 - az) / dz, v = (z1 - az) / dz; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
      if (a <= b) return 0;
    }
    TQ[0] = (x0 + x1) / 2; TQ[2] = (z0 + z1) / 2; // (cover() comes before the question)
    return outline(p) ? 1 : -1;
  }
  /** is this place within what is at hand? */
  holds(x: number, y: number, z: number, r: number): boolean { return x - r >= this.x0 && x + r <= this.x1 && z - r >= this.z0 && z + r <= this.z1 && y - r >= this.y0 && y + r <= this.y1; }
  /** look again (a door, a gate or a parked thing changed) */
  stale(): void { this.x1 = this.x0 - 1; }

  /**
   * Sphere of radius r at (x, y, z) that was at (ox, oy, oz) a moment ago. Fills CN / CTAG with up to three contacts
   * (the way out and how deep) and returns their number. The side it came from decides the way out of something thin.
   */
  touch(): number {
    const x = TQ[0], y = TQ[1], z = TQ[2], r = TQ[3], ox = TQ[4], oy = TQ[5], oz = TQ[6];
    cn = 0;
    const b = this.pit ? this.col.baseAt(x, z) : 0;
    // (beside a pit and below the ground: that is its wall, the way out is sideways)
    if (y < b + r + 0.2 && !(this.pit && y < b - 0.4)) { LQ[0] = x; LQ[1] = z; LQ[2] = b; lift('ground'); const g = b + LQ[3]; if (y < g + r) { PQ[0] = 0; PQ[1] = 1; PQ[2] = 0; PQ[3] = r + g - y; put('ground'); } }
    const L = this.P, whole = this.whole;
    let liftTag = '', lifted = 0; // (two floors of one kind at one place: the same answer)
    for (let q = 0; q < L.length; q++) {
      const P = L[q];
      if (x + r < P.minX || x - r > P.maxX || z + r < P.minZ || z - r > P.maxZ || y + r < P.base) continue;
      const R = P.ramp, roof = P.base + P.height;
      if (y - r > roof + 0.16) continue;
      let inside = true;
      if (whole[q]) NR[0] = 1e6; else inside = outline(P);
      if (!inside && NR[0] >= r * r) continue;
      const walk = P.tag !== 'wall' && P.tag !== 'prop' && P.tag !== 'parapet';
      if (walk && P.tag !== liftTag) { liftTag = P.tag; LQ[0] = x; LQ[1] = z; LQ[2] = y; lift(liftTag); lifted = LQ[3]; }
      const up0 = walk ? lifted : 0.004;
      if (inside) {
        let top = roof, ny = 1, sx = 0, sz = 0;
        if (R) {
          const t = ((x - R.ax) * R.dx + (z - R.az) * R.dz) * R.inv;
          top = R.y0 + (R.y1 - R.y0) * (t < 0 ? 0 : t > 1 ? 1 : t);
          const s = (R.y1 - R.y0) * R.inv; sx = -s * R.dx; sz = -s * R.dz; ny = 1 / Math.sqrt(1 + sx * sx + sz * sz); sx *= ny; sz *= ny;
        }
        top += up0;
        const up = (top - y) * ny + r; // along the slope's normal
        if (up <= 0) continue;
        if (y >= top) { PQ[0] = sx; PQ[1] = ny; PQ[2] = sz; PQ[3] = up; put(P.tag); continue; }
        if (y <= P.base) { const d = r - (P.base - y); if (d > 0 && P.base > 0.3) { PQ[0] = 0; PQ[1] = -1; PQ[2] = 0; PQ[3] = d; put(P.tag); } continue; }
        const d = Math.sqrt(NR[0]);
        // within it: back the way it came
        const otop = R ? top + (ox - x) * -sx / ny + (oz - z) * -sz / ny : top;
        if (oy >= otop - 0.03) { PQ[0] = sx; PQ[1] = ny; PQ[2] = sz; PQ[3] = up; put(P.tag); continue; }
        if (oy <= P.base + 0.03 && P.base > 0.3) { PQ[0] = 0; PQ[1] = -1; PQ[2] = 0; PQ[3] = y - P.base + r; put(P.tag); continue; }
        if (crossed(P)) { PQ[0] = NR[5]; PQ[1] = 0; PQ[2] = NR[6]; PQ[3] = NR[7] + r; put(P.tag); continue; }
        const under = P.base > 0.3 ? y - P.base + r : Infinity;
        if (up <= d + r && up <= under) { PQ[0] = sx; PQ[1] = ny; PQ[2] = sz; PQ[3] = up; put(P.tag); }
        else if (d + r <= under) { PQ[0] = NR[3]; PQ[1] = 0; PQ[2] = NR[4]; PQ[3] = d + r; put(P.tag); }
        else { PQ[0] = 0; PQ[1] = -1; PQ[2] = 0; PQ[3] = under; put(P.tag); }
      } else {
        let top = roof;
        if (R) { const t = ((NR[1] - R.ax) * R.dx + (NR[2] - R.az) * R.dz) * R.inv; top = R.y0 + (R.y1 - R.y0) * (t < 0 ? 0 : t > 1 ? 1 : t); }
        top += up0;
        const d = Math.sqrt(NR[0]) || 1e-5, hx = (x - NR[1]) / d, hz = (z - NR[2]) / d;
        const e = y > top ? y - top : y < P.base ? y - P.base : 0;
        if (e === 0) { PQ[0] = hx; PQ[1] = 0; PQ[2] = hz; PQ[3] = r - d; put(P.tag); continue; }
        if (e < 0 && P.base < 0.3) continue;
        const l = Math.sqrt(d * d + e * e);
        if (l < r) { PQ[0] = (hx * d) / l; PQ[1] = e / l; PQ[2] = (hz * d) / l; PQ[3] = r - l; put(P.tag); }
      }
    }
    for (const C of this.C) {
      const dx = x - C.x, dz = z - C.z, d = hyp(dx, dz), top = C.base + C.height;
      if (d >= C.r + r || y - r > top || y + r < C.base) continue;
      const hx = d > 1e-5 ? dx / d : 1, hz = d > 1e-5 ? dz / d : 0;
      if (y > top && d < C.r) { PQ[0] = 0; PQ[1] = 1; PQ[2] = 0; PQ[3] = r - (y - top); put(C.tag); continue; }
      if (y > top) { const s = d - C.r, e = y - top, l = hyp(s, e) || 1e-5; if (l < r) { PQ[0] = (hx * s) / l; PQ[1] = e / l; PQ[2] = (hz * s) / l; PQ[3] = r - l; put(C.tag); } continue; }
      if (oy >= top - 0.03 && d < C.r) { PQ[0] = 0; PQ[1] = 1; PQ[2] = 0; PQ[3] = top - y + r; put(C.tag); } else { PQ[0] = hx; PQ[1] = 0; PQ[2] = hz; PQ[3] = C.r + r - d; put(C.tag); }
    }
    return cn;
  }
}
