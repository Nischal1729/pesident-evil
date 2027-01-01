import type * as THREE from 'three';
import { CN, SolidSet, TQ } from './solids';
import { hyp } from './hyp';

/**
 * A small rigid body: a handful of points on its hull against the solid world (solids.ts), with friction, bounce and rest.
 * Fixed steps of 1/90 s. Made for props; a vehicle would be the same with its wheels as springs at some of the points.
 */
export const DT = 1 / 90;
const G = 9.81;

/** What a body of this form is like, for 1 kg and size 1: hull points, middle of the mass, half sizes, inertia. */
export interface Shape {
  /** hull points from the middle of the mass */
  pts: Float32Array; n: number;
  /** the middle of the mass in the prop's own frame */
  cx: number; cy: number; cz: number;
  /** middle of the box from the middle of the mass, and its half sizes */
  bx: number; by: number; bz: number; hx: number; hy: number; hz: number;
  ix: number; iy: number; iz: number;
  reach: number;
}

/** Hull points: the outermost vertex in each of 26 directions (more round the axis for round things come out of the corners). */
export function shapeOf(geos: { geo: THREE.BufferGeometry; local: THREE.Matrix4 | null }[]): Shape {
  let n = 0;
  for (const g of geos) n += g.geo.attributes.position.count;
  const P = new Float32Array(n * 3);
  let o = 0, A = 0, cx = 0, cy = 0, cz = 0;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], tri: number[] = [];
  for (const g of geos) {
    const a = g.geo.attributes.position.array as Float32Array, e = g.local?.elements, I = g.geo.index!.array, base = o / 3;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      P[o] = e ? e[0] * x + e[4] * y + e[8] * z + e[12] : x; P[o + 1] = e ? e[1] * x + e[5] * y + e[9] * z + e[13] : y; P[o + 2] = e ? e[2] * x + e[6] * y + e[10] * z + e[14] : z;
      for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[o + k]); hi[k] = Math.max(hi[k], P[o + k]); }
      o += 3;
    }
    for (let i = 0; i < I.length; i += 3) {
      const p = (base + I[i]) * 3, q = (base + I[i + 1]) * 3, r = (base + I[i + 2]) * 3;
      const ux = P[q] - P[p], uy = P[q + 1] - P[p + 1], uz = P[q + 2] - P[p + 2], vx = P[r] - P[p], vy = P[r + 1] - P[p + 1], vz = P[r + 2] - P[p + 2];
      const w = hyp(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), x = (P[p] + P[q] + P[r]) / 3, y = (P[p + 1] + P[q + 1] + P[r + 1]) / 3, z = (P[p + 2] + P[q + 2] + P[r + 2]) / 3;
      A += w; cx += x * w; cy += y * w; cz += z * w; tri.push(w, x, y, z);
    }
  }
  A = A || 1; cx /= A; cy /= A; cz /= A;
  let xx = 0, yy = 0, zz = 0;
  for (let i = 0; i < tri.length; i += 4) { const w = tri[i] / A; xx += w * (tri[i + 1] - cx) ** 2; yy += w * (tri[i + 2] - cy) ** 2; zz += w * (tri[i + 3] - cz) ** 2; }
  const pts: number[] = [], same = Math.max(0.006, 0.035 * hyp(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
  const sx = hi[0] - lo[0] || 0.01, sy = hi[1] - lo[1] || 0.01, sz = hi[2] - lo[2] || 0.01;
  const dirs: number[][] = [];
  for (const q of [3, 2, 1]) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (Math.abs(a) + Math.abs(b) + Math.abs(c) === q) dirs.push([a, b, c]);
  for (const d of dirs) {
    let best = -1e9, k = 0;
    for (let i = 0; i < P.length; i += 3) { const v = (P[i] * d[0]) / sx + (P[i + 1] * d[1]) / sy + (P[i + 2] * d[2]) / sz; if (v > best) { best = v; k = i; } }
    const x = P[k] - cx, y = P[k + 1] - cy, z = P[k + 2] - cz;
    let known = false;
    for (let i = 0; i < pts.length && !known; i += 3) known = hyp(pts[i] - x, pts[i + 1] - y, pts[i + 2] - z) < same;
    if (!known) pts.push(x, y, z);
  }
  let reach = 0;
  for (let i = 0; i < pts.length; i += 3) reach = Math.max(reach, hyp(pts[i], pts[i + 1], pts[i + 2]));
  const t = 4e-4; // nothing is thinner than a few centimetres when it comes to turning
  return {
    pts: new Float32Array(pts), n: pts.length / 3, cx, cy, cz,
    bx: (lo[0] + hi[0]) / 2 - cx, by: (lo[1] + hi[1]) / 2 - cy, bz: (lo[2] + hi[2]) / 2 - cz, hx: sx / 2, hy: sy / 2, hz: sz / 2,
    ix: yy + zz + t, iy: xx + zz + t, iz: xx + yy + t, reach,
  };
}

const MAXC = 24;
// contacts of the body that is being stepped: arm (3), normal (3), 1/K along the normal, speed wanted, push so far, friction so far (3), 1/K across, depth
const C = new Float64Array(MAXC * 14);

export class Rigid {
  x = 0; y = 0; z = 0;
  vx = 0; vy = 0; vz = 0;
  wx = 0; wy = 0; wz = 0;
  /** rotation: quaternion and matrix (rows) */
  q = new Float64Array([0, 0, 0, 1]);
  R = new Float64Array(9);
  /** inverse inertia in the world: xx xy xz yy yz zz */
  private I = new Float64Array(6);
  readonly im: number;
  asleep = false;
  /** seconds since it was last touched off */
  age = 0;
  /** contacts in the last step */
  touching = 0;
  /** lies on another loose thing */
  held = false;
  /** the hardest knock of the last step (m/s) */
  knock = 0;
  /** how far the place it stood on lies above (+) what the solid world says; forgotten as it moves */
  base = 0;
  private quiet = 0;
  readonly reach: number;

  constructor(readonly shape: Shape, readonly s: number, readonly kg: number, readonly mu: number, readonly e: number, readonly solids: SolidSet) {
    this.im = 1 / kg;
    this.reach = shape.reach * s;
  }

  /** the rotation matrix after q changed */
  turned(): void {
    const [x, y, z, w] = this.q, R = this.R, h = this.shape, s2 = this.s * this.s, a = this.im / (h.ix * s2), b = this.im / (h.iy * s2), c = this.im / (h.iz * s2);
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y);
    R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x);
    R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
    const I = this.I;
    I[0] = R[0] * R[0] * a + R[1] * R[1] * b + R[2] * R[2] * c; I[1] = R[0] * R[3] * a + R[1] * R[4] * b + R[2] * R[5] * c; I[2] = R[0] * R[6] * a + R[1] * R[7] * b + R[2] * R[8] * c;
    I[3] = R[3] * R[3] * a + R[4] * R[4] * b + R[5] * R[5] * c; I[4] = R[3] * R[6] * a + R[4] * R[7] * b + R[5] * R[8] * c; I[5] = R[6] * R[6] * a + R[7] * R[7] * b + R[8] * R[8] * c;
  }

  /** 1 / mass felt at the arm r along the unit vector n */
  k(rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number {
    const I = this.I, ax = ry * nz - rz * ny, ay = rz * nx - rx * nz, az = rx * ny - ry * nx;
    return this.im + ax * (I[0] * ax + I[1] * ay + I[2] * az) + ay * (I[1] * ax + I[3] * ay + I[4] * az) + az * (I[2] * ax + I[4] * ay + I[5] * az);
  }

  /** Push with j (kg m/s) at the arm r. */
  push(rx: number, ry: number, rz: number, jx: number, jy: number, jz: number): void {
    const I = this.I, ax = ry * jz - rz * jy, ay = rz * jx - rx * jz, az = rx * jy - ry * jx;
    this.vx += jx * this.im; this.vy += jy * this.im; this.vz += jz * this.im;
    this.wx += I[0] * ax + I[1] * ay + I[2] * az; this.wy += I[1] * ax + I[3] * ay + I[4] * az; this.wz += I[2] * ax + I[4] * ay + I[5] * az;
  }

  wake(): void { this.asleep = false; this.age = 0; this.quiet = 0; }

  /** No faster than things like this fly. */
  limit(v = 9, w = 16): void {
    const a = hyp(this.vx, this.vy, this.vz), b = hyp(this.wx, this.wy, this.wz);
    if (a > v) { const k = v / a; this.vx *= k; this.vy *= k; this.vz *= k; }
    if (b > w) { const k = w / b; this.wx *= k; this.wy *= k; this.wz *= k; }
  }

  step(): void {
    const dt = DT, R = this.R, S = this.shape, s = this.s, p = S.pts, sol = this.solids;
    this.age += dt;
    this.vy -= G * dt;
    const air = 1 - 0.15 * dt, spin = 1 - (this.touching ? 2.2 : 0.4) * dt;
    this.vx *= air; this.vy *= air; this.vz *= air; this.wx *= spin; this.wy *= spin; this.wz *= spin;
    if (this.base) { const m = hyp(this.vx, this.vz) * dt * 0.4; this.base = this.base > m ? this.base - m : this.base < -m ? this.base + m : 0; }
    const b = this.base, vx = this.vx, vy = this.vy, vz = this.vz, wx = this.wx, wy = this.wy, wz = this.wz;
    const sp = hyp(vx, vy, vz) * dt;
    sol.cover(this.x, this.y - b, this.z, this.reach + 0.05 + sp, 0.5);
    // where the hull touches, or will before the next step
    const r = 0.012, gap = 0.008;
    let n = 0, knock = 0;
    for (let i = 0; i < S.n && n < MAXC; i++) {
      const a = p[i * 3] * s, c = p[i * 3 + 1] * s, e = p[i * 3 + 2] * s;
      const rx = R[0] * a + R[1] * c + R[2] * e, ry = R[3] * a + R[4] * c + R[5] * e, rz = R[6] * a + R[7] * c + R[8] * e;
      const ux = vx + wy * rz - wz * ry, uy = vy + wz * rx - wx * rz, uz = vz + wx * ry - wy * rx;
      const X = this.x + rx, Y = this.y + ry - b, Z = this.z + rz;
      TQ[0] = X; TQ[1] = Y; TQ[2] = Z; TQ[3] = r + gap; TQ[4] = X - ux * dt; TQ[5] = Y - uy * dt; TQ[6] = Z - uz * dt;
      const m = sol.touch();
      for (let k = 0; k < m && n < MAXC; k++) {
        const nx = CN[k * 4], ny = CN[k * 4 + 1], nz = CN[k * 4 + 2], d = CN[k * 4 + 3] - gap - r + 0.003, o = n * 14; // (the sphere's middle is the hull point: it may come down to the surface)
        const vn = ux * nx + uy * ny + uz * nz;
        if (d < -gap * 0.9 && vn >= 0) continue;
        if (-vn > knock) knock = -vn;
        C[o] = rx; C[o + 1] = ry; C[o + 2] = rz; C[o + 3] = nx; C[o + 4] = ny; C[o + 5] = nz;
        C[o + 6] = 1 / this.k(rx, ry, rz, nx, ny, nz);
        C[o + 7] = vn < -0.7 ? -vn * this.e : d < 0 ? d / dt : 0;
        C[o + 8] = C[o + 9] = C[o + 10] = C[o + 11] = 0;
        // across: one number for every direction is good enough
        const tx = Math.abs(ny) < 0.9 ? 0 : 1, tz = 0, ty = tx ? 0 : 1, q = tx * nx + ty * ny + tz * nz, lx = tx - q * nx, ly = ty - q * ny, lz = tz - q * nz, l = hyp(lx, ly, lz) || 1;
        C[o + 12] = 1 / this.k(rx, ry, rz, lx / l, ly / l, lz / l);
        C[o + 13] = d;
        n++;
      }
    }
    this.touching = n; this.knock = knock;
    // (push() written out on local numbers: this is the hottest loop here)
    const I = this.I, im = this.im;
    let Vx = this.vx, Vy = this.vy, Vz = this.vz, Wx = this.wx, Wy = this.wy, Wz = this.wz;
    for (let it = 0; it < (n > 1 ? 5 : n); it++) for (let i = 0; i < n; i++) {
      const o = i * 14, rx = C[o], ry = C[o + 1], rz = C[o + 2], nx = C[o + 3], ny = C[o + 4], nz = C[o + 5];
      const ux = Vx + Wy * rz - Wz * ry, uy = Vy + Wz * rx - Wx * rz, uz = Vz + Wx * ry - Wy * rx;
      const vn = ux * nx + uy * ny + uz * nz, was = C[o + 8], j = Math.max(0, was + (C[o + 7] - vn) * C[o + 6]), dj = j - was;
      C[o + 8] = j;
      if (dj) {
        const jx = nx * dj, jy = ny * dj, jz = nz * dj, qx = ry * jz - rz * jy, qy = rz * jx - rx * jz, qz = rx * jy - ry * jx;
        Vx += jx * im; Vy += jy * im; Vz += jz * im;
        Wx += I[0] * qx + I[1] * qy + I[2] * qz; Wy += I[1] * qx + I[3] * qy + I[4] * qz; Wz += I[2] * qx + I[4] * qy + I[5] * qz;
      }
      const tx = Vx + Wy * rz - Wz * ry, ty = Vy + Wz * rx - Wx * rz, tz = Vz + Wx * ry - Wy * rx, un = tx * nx + ty * ny + tz * nz, K = C[o + 12] * 0.9, ax = C[o + 9], ay = C[o + 10], az = C[o + 11];
      let fx = ax - (tx - un * nx) * K, fy = ay - (ty - un * ny) * K, fz = az - (tz - un * nz) * K;
      const f = hyp(fx, fy, fz), most = this.mu * j;
      if (f > most) { const k = most / f; fx *= k; fy *= k; fz *= k; }
      C[o + 9] = fx; C[o + 10] = fy; C[o + 11] = fz;
      const jx = fx - ax, jy = fy - ay, jz = fz - az, qx = ry * jz - rz * jy, qy = rz * jx - rx * jz, qz = rx * jy - ry * jx;
      Vx += jx * im; Vy += jy * im; Vz += jz * im;
      Wx += I[0] * qx + I[1] * qy + I[2] * qz; Wy += I[1] * qx + I[3] * qy + I[4] * qz; Wz += I[2] * qx + I[4] * qy + I[5] * qz;
    }
    this.vx = Vx; this.vy = Vy; this.vz = Vz; this.wx = Wx; this.wy = Wy; this.wz = Wz;
    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;
    // out of what it is in
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 14, nx = C[o + 3], ny = C[o + 4], nz = C[o + 5], d = Math.min(0.08, (C[o + 13] - 0.002 - (mx * nx + my * ny + mz * nz)) * 0.3);
      if (d > 0) { mx += nx * d; my += ny * d; mz += nz * d; }
    }
    this.x += mx; this.y += my; this.z += mz;
    const q = this.q, h = dt / 2, qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    q[0] += h * (this.wx * qw + this.wy * qz - this.wz * qy); q[1] += h * (this.wy * qw + this.wz * qx - this.wx * qz);
    q[2] += h * (this.wz * qw + this.wx * qy - this.wy * qx); q[3] -= h * (this.wx * qx + this.wy * qy + this.wz * qz);
    const l = 1 / hyp(q[0], q[1], q[2], q[3]);
    q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l;
    this.turned();
    // rest
    const v2 = this.vx * this.vx + this.vy * this.vy + this.vz * this.vz + (this.wx * this.wx + this.wy * this.wy + this.wz * this.wz) * this.reach * this.reach * 0.4, calm = this.held || this.age > 3 ? 0.03 : 0.006, on = n > 0 || this.held;
    this.held = false;
    if (on && v2 < calm) { this.quiet += dt; if (this.quiet > 0.35) { this.asleep = true; this.vx = this.vy = this.vz = this.wx = this.wy = this.wz = 0; } } else this.quiet = 0;
    if (this.y < -30 || this.age > 14) this.asleep = true;
  }
}
