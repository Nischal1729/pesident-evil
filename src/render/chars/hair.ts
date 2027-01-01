import { glasses } from './glasses';
import * as THREE from 'three';
import type { Body } from './bodies';
import { B } from './rig';

/**
 * Hair, grown on every head when the bodies are loaded: strand cards that start on the scalp, follow the way the hair is combed, lie over the
 * skull (and over neck and shoulders when they are long) and end in loose tips. The cards become part of the body's mesh, so they
 * cost no draw call. material.ts shades them; the painted scalp under them shows where the hair is clipped short.
 *
 * Directions on the skull are given as [azimuth from the nose, + = the head's left; elevation above the middle of the skull] in
 * degrees, lengths in metres.
 */
type Dir = [number, number];
/** a value for the top of the head, above the forehead, over the ears and at the back */
type Zones = [top: number, front: number, side: number, back: number];

export interface Cut {
  /** the line the hair falls away from; a whorl when both ends are the same */
  part: [Dir, Dir];
  len: Zones;
  /** how far the locks stand off the skull */
  lift: Zones;
  /** locks at full detail, their width */
  n: number;
  wide: number;
  /** 0..1: how soon a lock gives in to its weight */
  heavy?: number;
  /** disorder of the direction (radians) */
  mess?: number;
  /** curls: radius, turns per metre */
  curl?: [number, number];
  /** small curls: painted ones, a lock of few points cannot wind that often */
  curls?: boolean;
  /** clipped this far above the hairline at the sides and the back: only the painted scalp there */
  clip?: number;
  /** pushed forward (+) or back (−) on the top, and to the head's left (+) or right (−) */
  comb?: [number, number];
  /** gathered at this point */
  tie?: Dir;
  tail?: 'pony' | 'plait' | 'bun';
  tailLen?: number;
  /** a receding, thinning top, 0..1 */
  thin?: number;
  /** loose wisps at the hairline of tied hair */
  wisps?: number;
}

export const CUTS: Record<string, Cut> = {
  // ---- men
  side: { part: [[34, 30], [62, 74]], len: [0.082, 0.084, 0.034, 0.040], lift: [0.018, 0.023, 0.006, 0.007], n: 400, wide: 0.012, mess: 0.24, heavy: 0.35, clip: 0.030, comb: [0.0, 0] },
  crop: { part: [[172, 58], [172, 58]], len: [0.046, 0.044, 0.022, 0.028], lift: [0.017, 0.019, 0.005, 0.008], n: 480, wide: 0.0095, mess: 0.6, clip: 0.036 },
  quiff: { part: [[178, 48], [178, 48]], len: [0.066, 0.074, 0.018, 0.028], lift: [0.026, 0.034, 0.005, 0.007], n: 430, wide: 0.011, mess: 0.45, clip: 0.040, comb: [-0.55, 0.5] },
  thick: { part: [[-30, 34], [-70, 76]], len: [0.082, 0.080, 0.050, 0.055], lift: [0.024, 0.026, 0.013, 0.013], n: 360, wide: 0.016, mess: 0.38, heavy: 0.4, curl: [0.0025, 22] },
  curly: { part: [[170, 66], [170, 66]], len: [0.056, 0.052, 0.026, 0.034], lift: [0.028, 0.028, 0.010, 0.012], n: 460, wide: 0.014, mess: 0.9, curl: [0.0035, 19], curls: true, clip: 0.024 },
  short: { part: [[176, 60], [176, 60]], len: [0.032, 0.032, 0.017, 0.021], lift: [0.010, 0.012, 0.004, 0.005], n: 460, wide: 0.009, mess: 0.5, clip: 0.044 },
  thin: { part: [[30, 40], [70, 72]], len: [0.055, 0.052, 0.030, 0.034], lift: [0.007, 0.008, 0.005, 0.006], n: 380, wide: 0.0105, mess: 0.28, heavy: 0.4, thin: 0.7, clip: 0.022 },
  // ---- women
  loose: { part: [[4, 22], [176, 74]], len: [0.40, 0.36, 0.32, 0.34], lift: [0.018, 0.017, 0.029, 0.026], n: 275, wide: 0.027, mess: 0.10, heavy: 1, curl: [0.0035, 9] },
  bob: { part: [[-24, 22], [-150, 78]], len: [0.24, 0.22, 0.17, 0.17], lift: [0.018, 0.018, 0.027, 0.024], n: 255, wide: 0.024, mess: 0.12, heavy: 1, curl: [0.003, 12] },
  pony: { part: [[0, 90], [0, 90]], len: [0, 0, 0, 0], lift: [0.007, 0.007, 0.004, 0.004], n: 210, wide: 0.017, mess: 0.05, tie: [180, 26], tail: 'pony', tailLen: 0.26, wisps: 26 },
  low: { part: [[2, 22], [2, 60]], len: [0, 0, 0, 0], lift: [0.007, 0.007, 0.007, 0.004], n: 210, wide: 0.017, mess: 0.05, tie: [180, -20], tail: 'pony', tailLen: 0.24, wisps: 22 },
  plait: { part: [[2, 22], [2, 60]], len: [0, 0, 0, 0], lift: [0.007, 0.007, 0.007, 0.005], n: 220, wide: 0.017, mess: 0.05, tie: [180, -24], tail: 'plait', tailLen: 0.36, wisps: 24 },
  bun: { part: [[0, 90], [0, 90]], len: [0, 0, 0, 0], lift: [0.006, 0.006, 0.004, 0.004], n: 200, wide: 0.017, mess: 0.05, tie: [180, 14], tail: 'bun', wisps: 26 },
  lank: { part: [[0, 24], [180, 70]], len: [0.46, 0.44, 0.40, 0.40], lift: [0.008, 0.010, 0.008, 0.008], n: 190, wide: 0.020, mess: 0.22, heavy: 1, curl: [0.004, 7] },
};

/** The cuts each body carries; Skin.cut picks one of them. */
const WEAR: Record<string, string[]> = {
  s_m1: ['side', 'quiff'], s_m2: ['thick', 'curly'], s_m4: ['crop', 'side'], s_m3: ['short'], s_guard: ['short'], s_driver: ['thin'],
  s_f1: ['loose'], s_f2: ['plait'], s_f3: ['bun'], s_f4: ['loose'], s_f5: ['pony'], s_nurse: ['bun'], s_aunty: ['plait'],
  z_polo: ['crop', 'side'], z_tee: ['curly', 'quiff'], z_track: ['quiff', 'thick'], z_shirt: ['side', 'crop'], z_denim: ['thick', 'curly'], z_staff: ['thin', 'short'], z_office: ['side', 'thin'], z_lab_m: ['thick', 'side'], z_garden: ['short', 'thin'],
  z_cardi: ['bun', 'bob'], z_blouse: ['pony', 'loose'], z_top: ['loose', 'bob'], z_teacher: ['bun', 'low'], z_lab_f: ['low', 'bob'], z_cook: ['bob'], z_spitter: ['bob'],
  z_screamer: ['lank'], z_bloater: ['thin'], z_brute: ['short'], z_crawler: ['crop'], z_proctor: ['thin'],
};

/** Height of the hairline above the eyes by azimuth (tools/characters/build_bodies.py paints the scalp to the same line). */
const HL_AZ = [0, 25, 42, 58, 68, 88, 104, 118, 180], HL = [68, 66, 55, 34, 6, 4, -6, -52, -72];
function hairline(az: number, low = 0): number {
  az = Math.min(180, Math.abs(az));
  let i = 0;
  while (i < HL_AZ.length - 2 && az > HL_AZ[i + 1]) i++;
  return (HL[i] + ((HL[i + 1] - HL[i]) * (az - HL_AZ[i])) / (HL_AZ[i + 1] - HL_AZ[i])) / 1000 - low * ss(84, 55, az);
}
/** how much lower it lies above the forehead (the skull of s_f1 is not hers: the seam lies under the hair) */
const lowOf = (b: Body): number => (b.id === 's_f1' ? 0.011 : b.infected ? 0 : b.female ? 0.008 : 0.003);

const DEG = Math.PI / 180;
type V3 = [number, number, number];
const dirOf = ([az, el]: Dir): V3 => [Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG)];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
const ss = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** smooth noise on directions, −1..1: neighbouring locks lean the same way */
function lumps(seed: number, freq: number): (d: V3) => number {
  const h = (x: number, y: number, z: number): number => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(seed, 1103515245); n = Math.imul(n ^ (n >>> 13), 1274126177); return (((n ^ (n >>> 16)) >>> 0) / 4294967296) * 2 - 1; };
  return (d) => {
    const x = d[0] * freq + 40, y = d[1] * freq + 40, z = d[2] * freq + 40, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const s = (t: number): number => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), c = s(z - k);
    const l = (p: number, q: number, t: number): number => p + (q - p) * t;
    return l(l(l(h(i, j, k), h(i + 1, j, k), a), l(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), a), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c);
  };
}

const NA = 72, NE = 41, E0 = -70, DE = 4; // grid of directions round the skull: 5 by 4 degrees
const GRID = new Float32Array(NA * NE * 3);
for (let e = 0; e < NE; e++) for (let i = 0; i < NA; i++) GRID.set(dirOf([i * 5, Math.min(89.9, E0 + e * DE)]), (e * NA + i) * 3);
const _s = new Float32Array(NA * NE), _m9 = new Float32Array(9);
/** One pass over a grid of directions: 0 fill gaps from the neighbours (returns how many are left), 1 cap by the median of the wider surroundings, 2 blur. */
function pass(m: Float32Array, kind: 0 | 1 | 2): number {
  _s.set(m);
  const step = kind === 1 ? 2 : 1;
  let gaps = 0;
  for (let e = 0; e < NE; e++) for (let i = 0; i < NA; i++) {
    const j = e * NA + i, c = _s[j];
    if (kind === 0 && c) continue;
    let sum = 0, n = 0;
    for (let de = -step; de <= step; de += step) {
      const r = (e + de < 0 ? 0 : e + de >= NE ? NE - 1 : e + de) * NA;
      for (let da = -step; da <= step; da += step) { const v = _s[r + ((i + da + NA) % NA)]; if (kind === 1) { let k = n; while (k > 0 && _m9[k - 1] > v) { _m9[k] = _m9[k - 1]; k--; } _m9[k] = v; n++; } else if (v) { sum += v; n++; } }
    }
    if (kind === 0) { if (n) m[j] = sum / n; else gaps++; } else m[j] = kind === 1 ? Math.min(c, _m9[4] + 0.002) : c * 0.4 + (0.6 * sum) / n;
  }
  return gaps;
}

/** The head as a distance in every direction from the middle of the skull, and the body below it as a radius round the neck. */
class Form {
  readonly o: V3;
  readonly eye: V3;
  private R = new Float32Array(NA * NE);
  private hat = new Float32Array(NA * NE);
  private T: Float32Array;
  private y0: number;

  constructor(g: THREE.BufferGeometry, neck: V3, readonly low = 0) {
    const p = g.getAttribute('position').array as Float32Array, reg = g.getAttribute('aRegion').array as Uint8Array, ix = g.index!.array;
    const jt = g.getAttribute('aJoint').array as Uint8Array, wt = g.getAttribute('aWeight').array as Uint8Array;
    let ey = 0, ez = 0, n = 0;
    for (let i = 0; i < p.length / 3; i++) if (reg[i * 4] === 5) { ey += p[i * 3 + 1]; ez += p[i * 3 + 2]; n++; }
    this.eye = [0, ey / n, ez / n];
    const o = (this.o = [0, ey / n + 0.035, ez / n - 0.078]);
    for (let t = 0; t < ix.length; t += 3) {
      const r = reg[ix[t] * 4];
      if (r === 3 || r === 4) this.splat(r === 3 ? this.R : this.hat, p, ix[t] * 3, ix[t + 1] * 3, ix[t + 2] * 3, o);
    }
    // gaps take their neighbours' value; ears and painted locks must not print through
    for (let q = 0; q < NE + NA && pass(this.R, 0); q++) { /* until it is closed: under a cap there is no crown at all */ }
    pass(this.R, 1); pass(this.R, 2); pass(this.R, 2);
    // ---- neck, shoulders and back: rows of 2 cm below the chin, sectors of 10 degrees
    this.y0 = this.eye[1] - 0.62;
    this.T = new Float32Array(30 * 36);
    this.axis = neck;
    const arm = (v: number): number => { let w = 0; for (let k = 0; k < 4; k++) { const j = jt[v * 4 + k]; if (j === B.LArm || j === B.RArm || j === B.LFore || j === B.RFore || j === B.LHand || j === B.RHand || j > 22) w += wt[v * 4 + k]; } return w / 255; };
    for (let t = 0; t < ix.length; t += 3) {
      const r = reg[ix[t] * 4];
      if (r > 2 && r !== 6 && r !== 3 && r !== 9) continue; // (long hair falls over the ribbon of the ID card)
      if (arm(ix[t]) > 0.55) continue;
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      for (const [u, v] of [[1, 0], [0, 1], [0, 0], [0.33, 0.33], [0.5, 0.5], [0.5, 0], [0, 0.5]]) {
        const w = 1 - u - v, x = p[a] * u + p[b] * v + p[c] * w, y = p[a + 1] * u + p[b + 1] * v + p[c + 1] * w, z = p[a + 2] * u + p[b + 2] * v + p[c + 2] * w - neck[2];
        const row = Math.floor((y - this.y0) / 0.02);
        if (row < 0 || row > 29 || y > this.eye[1] - 0.06) continue;
        const s = Math.floor(((Math.atan2(x, z) / Math.PI) * 18 + 36) % 36), i = row * 36 + s;
        this.T[i] = Math.max(this.T[i], Math.hypot(x, z));
      }
    }
    const T = this.T.slice();
    for (let i = 0; i < 30; i++) for (let s = 0; s < 36; s++) { let m = 0; for (let di = -1; di <= 1; di++) for (let ds = -1; ds <= 1; ds++) m = Math.max(m, T[clamp(i + di, 0, 29) * 36 + ((s + ds + 36) % 36)]); this.T[i * 36 + s] = m; }
  }
  private axis: V3;
  get neckZ(): number { return this.axis[2]; }

  /** Farthest hit of the rays from the middle with one triangle. */
  private splat(m: Float32Array, p: Float32Array, a: number, b: number, c: number, o: V3): void {
    const ax = p[a] - o[0], ay = p[a + 1] - o[1], az = p[a + 2] - o[2], bx = p[b] - o[0], by = p[b + 1] - o[1], bz = p[b + 2] - o[2], cx = p[c] - o[0], cy = p[c + 1] - o[1], cz = p[c + 2] - o[2];
    // planes through the middle and each side; the ray hits when it is inside all three
    const px = ay * bz - az * by, py = az * bx - ax * bz, pz = ax * by - ay * bx, qx = by * cz - bz * cy, qy = bz * cx - bx * cz, qz = bx * cy - by * cx, rx = cy * az - cz * ay, ry = cz * ax - cx * az, rz = cx * ay - cy * ax;
    const nx = px + qx + rx, ny = py + qy + ry, nz = pz + qz + rz, k = nx * ax + ny * ay + nz * az;
    if (k <= 1e-12) return; // faces the middle: inside of the mouth, back of a brim
    const la = Math.hypot(ax, ay, az), lb = Math.hypot(bx, by, bz), lc = Math.hypot(cx, cy, cz), s0 = ay / la, s1 = by / lb, s2 = cy / lc;
    const lo = Math.asin(Math.min(s0, s1, s2)) / DEG, hi = Math.asin(Math.max(s0, s1, s2)) / DEG;
    const e0 = Math.max(0, Math.floor((lo - E0) / DE)); let e1 = Math.min(NE - 1, Math.ceil((hi - E0) / DE)), a0 = 0, a1 = NA - 1;
    if (hi > 80) e1 = NE - 1;
    else {
      const u = Math.atan2(ax, az) / DEG; let v = Math.atan2(bx, bz) / DEG, w = Math.atan2(cx, cz) / DEG;
      if (v - u > 180) v -= 360; else if (v - u < -180) v += 360;
      if (w - u > 180) w -= 360; else if (w - u < -180) w += 360;
      a0 = Math.floor(Math.min(u, v, w) / 5); a1 = Math.ceil(Math.max(u, v, w) / 5);
    }
    const tol = -1e-3 * Math.sqrt(nx * nx + ny * ny + nz * nz) * 0.1;
    for (let e = e0; e <= e1; e++) for (let i = a0; i <= a1; i++) {
      const j = e * NA + ((i % NA) + NA) % NA, g = j * 3, x = GRID[g], y = GRID[g + 1], z = GRID[g + 2];
      if (px * x + py * y + pz * z < tol || qx * x + qy * y + qz * z < tol || rx * x + ry * y + rz * z < tol) continue;
      const t = k / (nx * x + ny * y + nz * z);
      if (t > m[j] && t < 0.4) m[j] = t;
    }
  }

  private at(m: Float32Array, d: V3): number {
    const az = (Math.atan2(d[0], d[2]) / DEG / 5 + NA) % NA, el = clamp((Math.asin(clamp(d[1], -1, 1)) / DEG - E0) / DE, 0, NE - 1.001), i = Math.floor(az), e = Math.floor(el), u = az - i, v = el - e, j = (i + 1) % NA;
    return (m[e * NA + (i % NA)] * (1 - u) + m[e * NA + j] * u) * (1 - v) + (m[(e + 1) * NA + (i % NA)] * (1 - u) + m[(e + 1) * NA + j] * u) * v;
  }
  skull(d: V3): number { return this.at(this.R, d); }
  get capped(): boolean { return this.hat.some((v) => v > 0.05); }
  hatted(d: V3): boolean { return this.at(this.hat, d) > this.skull(d) - 0.012; }

  /** height above the painted hairline of the scalp in direction d */
  above(d: V3): number { const r = this.skull(d); return this.o[1] + d[1] * r - this.eye[1] - hairline(Math.atan2(d[0], d[2]) / DEG, this.low); }

  /** Push a point out of the head and the body; h = distance kept. Returns the outward direction there. */
  out(p: V3, h: number): V3 {
    const q: V3 = [p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]], l = Math.hypot(...q) || 1, d: V3 = [q[0] / l, q[1] / l, q[2] / l], low = p[1] - this.o[1];
    let n = d;
    if (low > -0.13) {
      const r = this.skull(d) + h;
      if (l < r) { p[0] = this.o[0] + d[0] * r; p[1] = this.o[1] + d[1] * r; p[2] = this.o[2] + d[2] * r; }
    }
    if (low < -0.06) {
      const y = (p[1] - this.y0) / 0.02, i = clamp(Math.floor(y), 0, 28), f = clamp(y - i), x = p[0] - this.axis[0], z = p[2] - this.axis[2], s = ((Math.atan2(x, z) / Math.PI) * 18 + 35.5) % 36, a = Math.floor(s), u = s - a, b = (a + 1) % 36;
      const T = this.T, r = (T[i * 36 + a] * (1 - u) + T[i * 36 + b] * u) * (1 - f) + (T[(i + 1) * 36 + a] * (1 - u) + T[(i + 1) * 36 + b] * u) * f + h, c = Math.hypot(x, z) || 1e-3;
      if (c < r && r < 0.17 - 0.055 * (x / c) ** 2) { p[0] = this.axis[0] + (x / c) * r; p[2] = this.axis[2] + (z / c) * r; }
      const w = ss(-0.06, -0.14, low);
      n = unit(mix(d, [x / c, 0.15, z / c], w));
    }
    return n;
  }
}

/** A parting: part of a great circle over the skull, from a along e for `arc` radians; a point (arc 0) for a whorl or a knot. */
class Seam {
  readonly a: V3; readonly e: V3; readonly n: V3; readonly arc: number;
  constructor(c: Cut) {
    const a = (this.a = dirOf(c.tie ?? c.part[0])), b = c.tie ? a : dirOf(c.part[1]), x = cross(a, b), l = Math.hypot(...x), arc = Math.atan2(l, dot(a, b));
    this.arc = arc > 0.1 ? arc : 0;
    this.n = this.arc ? unit(x) : unit(cross(a, [0.3, 0.2, 0.9]));
    this.e = cross(this.n, a);
  }
  at(t: number): V3 { return add([this.a[0] * Math.cos(t), this.a[1] * Math.cos(t), this.a[2] * Math.cos(t)], this.e, Math.sin(t)); }
  /** the nearest point of it; `from` < 0: as if it began earlier */
  near(d: V3, from = 0): V3 { return this.at(this.arc ? clamp(Math.atan2(dot(d, this.e), dot(d, this.a)), from, this.arc) : 0); }
  /** metres from it on the skull */
  off(d: V3, from = 0): number { return Math.acos(clamp(dot(d, this.near(d, from)), -1, 1)) * 0.095; }
}

/** One lock before it becomes triangles. */
interface Lock { p: V3[]; n: V3[]; w: number; tip: number; col: number; ao: [number, number]; id: number; fly: boolean; sway: number; rank: number; soft: boolean; root?: number }

/** Strand texture: columns of the atlas (see strands()). */
const COLS = 13;

class Barber {
  readonly locks: Lock[] = [];
  private r: () => number;
  private near: (d: V3) => number;
  private far: (d: V3) => number;
  private tall: (d: V3) => number;
  private seam: Seam;

  constructor(private f: Form, private c: Cut, seed: number) {
    this.r = rng(seed + 1);
    this.seam = new Seam(c);
    this.near = lumps(seed + 5, 7);
    this.far = lumps(seed + 9, 3);
    this.tall = lumps(seed + 13, 6);
  }

  private zone(z: Zones, d: V3): number {
    const u = clamp(d[1]) ** 2, f = d[2] / (Math.hypot(d[0], d[2]) + 1e-6), fr = clamp(f) ** 1.5, bk = clamp(-f) ** 1.5;
    return (z[2] * (1 - fr - bk) + z[1] * fr + z[3] * bk) * (1 - u) + (z[0] * (1 - fr * 0.8) + z[1] * fr * 0.8) * u;
  }

  /** Way the hair is combed at d (a tangent). */
  private flow(d: V3): V3 {
    const c = this.c;
    if (c.tie) { // (opposite the knot, on the forehead, every way leads there: upwards then)
      const q = dirOf(c.tie), k = dot(q, d), t = add(add(q, d, -k), [0, 1, 0], 0.8 * ss(-0.75, -0.98, k));
      // in front of the ear it goes up and over it
      const az = Math.abs(Math.atan2(d[0], d[2])) / DEG, ear = ss(50, 64, az) * ss(108, 92, az) * ss(0.10, -0.06, d[1]);
      return unit(add(add(t, [0, 1, 0], 1.6 * ear), d, -dot(add(t, [0, 1, 0], 1.6 * ear), d)));
    }
    const long = c.len[0] > 0.12, fr = long ? ss(0.10, 0.50, d[2]) : 0; // long hair: from the forehead to the sides and back first, it hangs down behind the temples
    const p = this.seam.near(d, this.seam.arc ? -0.6 : 0); // (in front of the parting still to both sides)
    let away = unit(add([-p[0], -p[1], -p[2]], d, dot(p, d)));
    const top = clamp(d[1]) ** 1.5;
    if (c.comb) away = add(away, [c.comb[1] * top * 1.6, 0, c.comb[0] * top * 1.6]);
    if (fr) away = add(away, [0, 0.10, -0.55], fr);
    const back = (c.comb?.[0] ?? 0) < -0.3 ? ss(0.25, 0.65, d[2]) : 0; // brushed up from the forehead
    if (back) away = mix(away, [0.35, 1, -0.45], back);
    const g = 0.6 * (1 - top) * (1 - fr) * (1 - back);
    const v: V3 = [away[0], away[1] - g, away[2]];
    return unit(add(v, d, -dot(v, d)));
  }

  private turn(t: V3, d: V3, a: number): V3 { const s = cross(d, t), c = Math.cos(a), k = Math.sin(a); return [t[0] * c + s[0] * k, t[1] * c + s[1] * k, t[2] * c + s[2] * k]; }

  /** Follow the comb from a root for a length. */
  private strand(d0: V3, len: number, lift: number, segs: number, bend: number, stop?: V3): { p: V3[]; n: V3[] } {
    const f = this.f, c = this.c, heavy = c.heavy ?? 0, p: V3[] = [], n: V3[] = [], long = len > 0.12, r0 = this.r(), curl = c.curl, sub = long ? 3 : 2;
    let d = d0;
    let x: V3 = add(f.o, d, f.skull(d) + 0.0015), s = 0;
    const nn: V3 = d;
    p.push(x); n.push(nn);
    let vel: V3 = this.turn(this.flow(d), d, bend);
    for (let i = 1; i <= segs; i++) {
      let q: V3 = [x[0], x[1], x[2]], out: V3 = d;
      const at = (k: number): number => len * (long && !stop ? (0.55 + 0.45 * k) * k : k), ds = at(i / segs) - at((i - 1) / segs); // (short steps over the skull, longer ones where it hangs)
      for (let k = 0; k < sub; k++) {
        s += ds / sub;
        const t = s / len, low = q[1] - f.o[1];
        d = unit(add(q, f.o, -1));
        // on the skull: the comb; past the ears, or once it is heavy: straight down
        const drop = clamp(heavy * (ss(0.02, -0.07, low) + 0.25 * t)) * (long ? ss(0.52, 0.22, d[2]) : 1); let way = mix(this.turn(this.flow(d), d, bend * (1 - t * 0.5)), [0, -1, 0], drop);
        if (long && low < -0.05) { // over the shoulder: it slides off to the back or to the front
          const zz = q[2] - f.neckZ, sd = Math.abs(q[0]) / (Math.hypot(q[0], zz) + 1e-4), w = ss(-0.05, -0.13, low) * ss(0.45, 0.9, sd);
          way = add(way, [-Math.sign(q[0]) * 0.45, 0, d0[2] > 0.25 ? 1.0 : -1.0], w * 0.5);
        }
        vel = unit(mix(vel, way, long ? 0.45 : 0.6));
        q = add(q, vel, ds / sub);
        const rise = long ? Math.sin(Math.min(1, s / 0.05) * 1.57) * (1 - 0.35 * t) : t < 0.45 ? Math.sin((t / 0.45) * 1.57) : 1 - (c.mess! < 0.4 ? 0.45 : -0.1) * ((t - 0.45) / 0.55);
        out = f.out(q, 0.0015 + lift * rise);
        if (!long || low > -0.02) { // short hair keeps its height over the skull
          const l = Math.hypot(q[0] - f.o[0], q[1] - f.o[1], q[2] - f.o[2]), dd = unit(add(q, f.o, -1)), h = f.skull(dd) + 0.0015 + lift * rise;
          if (l > h && drop < 0.6) q = add(f.o, dd, l + (h - l) * (1 - drop));
        }
        if (stop && dot(unit(add(q, f.o, -1)), stop) > 0.992) { p.push(q); n.push(out); return { p, n }; }
      }
      x = q;
      let y: V3 = q;
      if (curl) {
        const a = (s * curl[1] + r0) * 6.283, k = curl[0] * Math.min(1, (s / len) * 2.2), side = unit(cross(out, vel));
        y = add(add(q, side, Math.cos(a) * k), out, Math.sin(a) * k + k);
      }
      p.push(y); n.push(out);
    }
    if (long) { const o = p.map((v) => [...v] as V3); for (let i = 1; i < p.length - 1; i++) p[i] = mix(o[i], mix(o[i - 1], o[i + 1], 0.5), 0.6); } // no corners
    return { p, n };
  }

  /** Down from the crown to a height above the hairline. */
  private atLine(az: number, h: number): V3 { let el = 74; for (const s of [6, 2, 0.5]) { while (el > -62 && this.f.above(dirOf([az, el])) > h) el -= s; if (s > 0.5) el += s; } return dirOf([az, el]); }

  grow(): Lock[] {
    const { c, f, r } = this, tie = c.tie ? dirOf(c.tie) : undefined, long = c.len[0] > 0.12, line = this.seam.arc > 0, LONG = 9, off = (d: V3): number => this.seam.off(d);
    // ---- the head of hair: roots spread evenly over the scalp
    const want = c.n, N = Math.round(want * 2.1);
    let k = 0;
    const roots: V3[] = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.399963 + r() * 0.5, q = Math.sqrt(1 - y * y), d = unit([Math.cos(a) * q + (r() - 0.5) * 0.10, y + (r() - 0.5) * 0.10, Math.sin(a) * q + (r() - 0.5) * 0.10]);
      const h = f.above(d), front = d[2] > 0.35 && d[1] > 0;
      const clip = front || !c.clip ? (tie || front ? 0.007 + 0.008 * r() : 0.001) : c.clip * (0.60 + 0.8 * r());
      if (d[1] < -0.72 || h < clip + 0.004 * r() || f.hatted(d) || (f.capped && d[2] > 0.05)) continue;
      if (c.thin && d[1] > 0.45 && r() < c.thin * ss(0.45, 0.85, d[1])) continue;
      if (c.thin && front && h < 0.030 * c.thin * (0.6 + 0.8 * r())) continue;
      if (line && off(d) < 0.006) continue; // (rows of their own)
      roots.push(d);
    }
    for (const d of roots) {
      const u = r(), layer = u < 0.52 ? 0 : u < 0.9 ? 1 : 2; // under, over, stray
      const wild = this.near(d) * 0.75 + (r() - 0.5) * 0.7, bend = (c.mess ?? 0.2) * wild * (layer === 2 ? 2 : 1);
      const lift = this.zone(c.lift, d) * [0.42, 0.92, 1.22][layer] * (0.8 + 0.42 * this.tall(d) + 0.25 * r());
      const edge = ss(0, 0.030, f.above(d)); // thinner towards the hairline
      let s: { p: V3[]; n: V3[] };
      if (tie) {
        const ang = Math.acos(clamp(dot(d, tie), -1, 1)), len = Math.max(0.02, ang * f.skull(d) * 1.05);
        s = this.strand(d, len, lift * (0.35 + 0.65 * edge), Math.max(2, Math.ceil(len / 0.030)), bend, tie);
      } else {
        let len = this.zone(c.len, d) * (0.80 + 0.30 * r() + 0.12 * this.far(d)) * (layer === 2 ? 1.08 : 1), low = 1;
        // in front of the parting the two sides leave a gap: what starts there would hang down the forehead in a clump
        if (len < 0.12 && d[2] > 0.35) len *= 1 - 0.62 * ss(0.945, 0.985, dot(d, unit(add(dirOf(c.part[0]), [0, -0.10, 0.06]))));
        if (c.clip && d[2] < 0.35) { // clipped: short and flat towards the neck and the ears, so that it fades into the stubble
          const h = f.above(d), t = ss(0.35, 0.05, d[2]);
          low = 1 - t * (1 - ss(0, 0.045, h - c.clip * 0.6));
          len = Math.min(len, len + (Math.max(0.007, (h - c.clip * (0.30 + 0.60 * r())) * 1.15) - len) * t);
        }
        s = this.strand(d, len, lift * (0.45 + 0.55 * edge) * (0.25 + 0.75 * low) * (line ? ss(0, 0.030, off(d)) * 0.6 + 0.4 : 1), len > 0.12 ? LONG : len > 0.045 ? 4 : 3, bend);
      }
      const m = s.p.length - 1;
      if (!tie && Math.hypot(...add(s.p[m], s.p[0], -1)) < 0.011) continue; // clipped to a stub
      const short = !tie && !long, col = layer === 2 ? 5 + Math.floor(r() * 2) : c.curls && (layer === 1 || r() < 0.4) ? 12 : layer === 0 ? 0 : short ? 9 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3);
      this.locks.push({ ...s, w: c.wide * (0.8 + 0.5 * r()) * (layer === 2 ? 0.75 : 1) * (0.7 + 0.3 * edge), tip: tie ? 0.35 : m > 6 ? 0.85 : c.curl ? 0.7 : 0.55, col, ao: layer === 0 ? [0.60, 0.72] : [0.78, 1], id: r(), fly: layer === 2, sway: c.heavy === 1 ? 1 : 0.12, root: Math.max(0.5, edge), rank: k++ / want, soft: m > 5 });
    }
    this.seams(tie, long, line, LONG);
    if (tie && c.tail) this.tail(tie);
    return this.locks;
  }

  /** Where the hair starts: rows of thin locks along the hairline and along both sides of the parting, and single hairs that go their own way. */
  private seams(tie: V3 | undefined, long: boolean, line: boolean, LONG: number): void {
    const { c, f, r } = this, put = (d: V3, len: number, lift: number, bend: number, o: Partial<Lock> & { w: number }, segs: number): void => {
      if (f.hatted(d) || (f.capped && d[2] > 0.05)) return; // (between a cap and the brows the clipped hair is painted)
      const s = this.strand(d, len, lift, segs, bend);
      this.locks.push({ ...s, tip: 0.6, col: c.curls && r() < 0.7 ? 12 : 7 + Math.floor(r() * 2), ao: [0.80, 1], id: r(), fly: false, sway: long ? 1 : 0.1, root: 1, rank: r(), soft: s.p.length > 6, ...o });
    };
    // ---- the hairline: from temple to temple, for tied hair all the way round
    const reach = tie ? 172 : long ? 84 : c.clip ? 56 : 80, rows = c.thin ? 1 : 2, bare = 0.036 * (c.thin ?? 0), gap = (tie ? 4.4 : long ? 5.4 : 3.8) * (c.thin ? 2 : 1);
    for (let row = 0; row < rows; row++) for (let az = -reach; az <= reach; az += gap * (0.7 + 0.6 * r())) {
      const d = this.atLine(az + row * gap * 0.5, bare + (row ? 0.004 + 0.005 * r() : -0.0015 + 0.004 * r())), side = ss(50, 80, Math.abs(az)), bend = this.near(d) * 0.35 + (r() - 0.5) * (tie ? 0.35 : 0.8);
      if (line && this.seam.off(d, -0.6) < 0.003) continue; // (right in front of the parting: to neither side)
      if (tie) { const len = Math.min(0.11, Math.acos(clamp(dot(d, tie), -1, 1)) * 0.095) * (0.55 + 0.45 * r()); if (len > 0.018) put(d, len, 0.0022 + this.zone(c.lift, d) * 0.55 * r(), bend, { w: 0.0115, tip: 0.8 }, len > 0.06 ? 4 : 3); }
      else if (long) put(d, this.zone(c.len, d) * (0.72 + 0.3 * r()), this.zone(c.lift, d) * (0.25 + 0.35 * r()), bend * 0.5, { w: c.wide * 0.62, tip: 0.85 }, LONG);
      else { // short: forward ones end soon after they have left the scalp, the others go with the rest
        const down = clamp(-this.flow(d)[1] * 1.6), len = this.zone(c.len, d) * (0.55 + 0.60 * r()) * (1 - 0.55 * down) * (1 - 0.5 * side) * (1 - 0.5 * (c.thin ?? 0));
        put(d, Math.max(0.012, len), this.zone(c.lift, d) * (0.20 + 0.45 * r()) * (1 - 0.6 * side), bend, { w: c.wide * 0.85, tip: 0.55 }, 3);
      }
    }
    // ---- the parting: both sides start at a narrow line of skin; round a whorl a ring of short ones
    const S = this.seam, n = line ? Math.ceil((S.arc * 0.095) / (long ? 0.0085 : 0.0065)) : tie ? 0 : 9;
    for (let i = 0; i < n * 2; i++) {
      const t = (Math.floor(i / 2) + 0.2 + 0.6 * r()) / n, p = S.at(t * S.arc), ab = cross(S.n, p), s = S.n, a = line ? (i % 2 ? 1 : -1) * 1.57 + (r() - 0.5) * 0.3 : (i / (2 * n)) * 6.283, q = line ? 0.0016 + 0.0022 * r() : 0.003 + 0.007 * r();
      const d = unit(add(add(p, ab, (Math.cos(a) * q) / 0.095), s, (Math.sin(a) * q) / 0.095));
      if (f.above(d) < 0) continue;
      const lift = this.zone(c.lift, d) * (0.35 + 0.35 * r());
      put(d, this.zone(c.len, d) * (long ? 0.82 + 0.25 * r() : 0.85 + 0.25 * r()), lift, (r() - 0.5) * (long ? 0.16 : 0.5), { w: long ? c.wide * 0.7 : c.wide * 0.9, tip: long ? 0.85 : 0.55, ao: [0.68, 1] }, long ? LONG : 4);
    }
    // ---- long hair: down the middle of the back of the head, where the two sides leave a gap
    if (long) for (let i = 0; i < 12; i++) { const d = dirOf([180 + (i % 3 - 1) * 9 + (r() - 0.5) * 6, 62 - i * 5]); put(d, this.zone(c.len, d) * (0.85 + 0.2 * r()), this.zone(c.lift, d) * 0.3, 0, { w: c.wide * 1.25, tip: 0.85, col: 0, ao: [0.6, 0.75] }, LONG); }
    // ---- single hairs over the skin: short new ones at the forehead and the temples, and some that have come loose
    const stray = c.thin ? 8 : c.wisps ?? (long ? 22 : 18);
    for (let i = 0; i < stray; i++) {
      const az = (r() - 0.5) * (tie ? 250 : 150), d = this.atLine(az, bare + 0.001 + 0.006 * r()), loose = i % 3 === 0;
      put(d, (loose ? 0.045 : 0.018) + 0.025 * r(), (loose ? 0.008 : 0.003) + 0.005 * r(), (r() - 0.5) * (loose ? 1.9 : 2.6), { w: loose ? 0.010 : 0.008, tip: 0.6, col: 11, fly: true, sway: 0.25, ao: [0.9, 1] }, 3);
    }
  }

  private tail(tie: V3): void {
    const { c, f, r } = this, R = f.skull(tie), at: V3 = add(f.o, tie, R + 0.004), L = c.tailLen ?? 0.25;
    if (c.tail === 'bun') { // locks wound round a ball
      const rad = 0.034, m: V3 = add(at, tie, rad * 0.72);
      for (let i = 0; i < 46; i++) {
        const ax = unit([tie[0] + (r() - 0.5) * 1.5, tie[1] + (r() - 0.5) * 1.5, tie[2] + (r() - 0.5) * 1.5]), e1 = unit(cross(ax, [0.3, 1, 0.2])), e2 = cross(ax, e1), a0 = r() * 6.28, z = (r() - 0.5) * 1.3 * rad, q = Math.sqrt(rad * rad - z * z) * (0.92 + 0.16 * r()), p: V3[] = [], n: V3[] = [], arc = 1.6 + r();
        for (let k = 0; k <= 5; k++) { const a = a0 + (k / 5) * arc, d: V3 = add([e1[0] * Math.cos(a) * q, e1[1] * Math.cos(a) * q, e1[2] * Math.cos(a) * q], add([e2[0] * Math.sin(a) * q, e2[1] * Math.sin(a) * q, e2[2] * Math.sin(a) * q], ax, z)); p.push(add(m, d)); n.push(unit(d)); }
        const fly = i > 38;
        this.locks.push({ p, n, w: fly ? 0.010 : 0.019, tip: 0.7, col: fly ? 5 : i % 2 ? 0 : 2 + (i % 3), ao: [0.6, 1], id: r(), fly, sway: 0.1, rank: i / 46, soft: false });
      }
      return;
    }
    // ---- the line the tail hangs along: out from the head, then down the back
    const line = (off: V3, len: number, h: number, stiff: number): { p: V3[]; n: V3[] } => {
      const p: V3[] = [], n: V3[] = [], segs = 9, ds = len / segs;
      let x = add(at, off), v = unit(add([tie[0] * 1.0, tie[1] * 0.4 + 0.15 * stiff, tie[2] * 1.0], unit(off), 0.35));
      p.push(x); n.push(tie);
      for (let i = 1; i <= segs; i++) {
        let out: V3 = tie;
        for (let k = 0; k < 3; k++) { v = unit(add(v, [0, -1, 0], (ds / 3) * (stiff > 0.5 ? 34 : 60))); x = add(x, v, ds / 3); out = f.out(x, h); }
        p.push([...x]); n.push(out);
      }
      return { p, n };
    };
    if (c.tail === 'pony') {
      const high = tie[1] > 0;
      for (let i = 0; i < 64; i++) {
        const a = i * 2.4, q = 0.016 * Math.sqrt((i + 0.5) / 64), e1 = unit(cross(tie, [0, 1, 0])), e2 = cross(e1, tie), inner = i < 26, fly = i > 56;
        const off = add([e1[0] * Math.cos(a) * q, e1[1] * Math.cos(a) * q, e1[2] * Math.cos(a) * q], e2, Math.sin(a) * q);
        const s = line(off, L * (0.72 + 0.34 * r()), 0.006 + 0.030 * (inner ? 0.3 : r()), high ? 1 : 0.2);
        const spread = 1 + r() * 1.1; // fans out on its way down
        s.p = s.p.map((x, k) => { const t = k / 9; return add(x, e1, Math.cos(a) * q * t * spread + Math.sin(t * 7 + i) * 0.003 * t); });
        this.locks.push({ ...s, w: fly ? 0.012 : 0.021, tip: 0.45, col: fly ? 5 : inner ? 0 : 2 + (i % 3), ao: inner ? [0.5, 0.66] : [0.72, 1], id: r(), fly, sway: 1.6, rank: i / 64, soft: true });
      }
    } else {
      // three strands over and under
      const s = line([0, 0, 0], L, 0.016, 0), pitch = 0.052, steps = Math.round((L / pitch) * 7), e = (t: number): { p: V3; n: V3; d: V3 } => { const x = clamp(t, 0, 0.9999) * 9, i = Math.floor(x), u = x - i; return { p: mix(s.p[i], s.p[i + 1], u), n: unit(mix(s.n[i], s.n[i + 1], u)), d: unit(add(s.p[i + 1], s.p[i], -1)) }; };
      for (let q = 0; q < 3; q++) {
        const p: V3[] = [], n: V3[] = [];
        for (let k = 0; k <= steps; k++) {
          const t = k / steps, b = e(t), a = (t * L) / pitch * 6.283 + (q * 6.283) / 3, side = unit(cross(b.d, b.n)), size = 1 - 0.45 * t;
          p.push(add(add(b.p, side, Math.sin(a) * 0.0105 * size), b.n, Math.sin(a * 2) * 0.0052 * size)); n.push(b.n);
        }
        this.locks.push({ p, n, w: -0.0098, tip: 0.55, col: 1, ao: [0.75, 0.9], id: q * 0.31, fly: false, sway: 1.1, rank: -1, soft: true });
      }
      const end = e(1);
      for (let i = 0; i < 14; i++) { const p: V3[] = [end.p], n: V3[] = [end.n], v = unit([(r() - 0.5) * 0.9, -1.6, (r() - 0.5) * 0.7]); for (let k = 1; k < 4; k++) { p.push(add(end.p, v, k * 0.014)); n.push(unit(add(end.n, [r() - 0.5, 0, r() - 0.5], 0.8))); } this.locks.push({ p, n, w: 0.012, tip: 0.6, col: 2 + (i % 4), ao: [0.6, 1], id: r(), fly: i > 9, sway: 1.2, rank: i / 14, soft: true }); }
      for (let i = 0; i < 22; i++) { const t = r() * 0.9, b = e(t), p: V3[] = [add(b.p, b.n, 0.008)], n: V3[] = [b.n], v = unit([(r() - 0.5) * 1.6, -1, (r() - 0.5) * 0.8]); for (let k = 1; k < 4; k++) { p.push(add(add(p[0], v, k * 0.010), b.n, 0.002 * k)); n.push(b.n); } this.locks.push({ p, n, w: 0.008, tip: 0.5, col: 6, ao: [0.8, 1], id: r(), fly: true, sway: 1.1, rank: r(), soft: true }); }
    }
  }
}

/** Turn locks into triangles appended to a level of detail. `share`: part of the locks kept, `wider`: to make up for it. */
interface Out { pos: number[]; nrm: number[]; uv: number[]; jt: number[]; wt: number[]; reg: number[]; tan: number[]; ix: number[] }

function weave(out: Out, base: number, l: Lock, group: number, wider: number, every: number, neckY: number): void {
  const tube = l.w < 0, w0 = Math.abs(l.w) * wider, m = l.p.length - 1, idx: number[] = [];
  for (let i = 0; i <= m; i += every) idx.push(i);
  if (idx[idx.length - 1] !== m) idx.push(m);
  const sides = tube ? 5 : 2, first = base + out.pos.length / 3, u0 = (l.col + 0.5) / COLS;
  let s = 0, L = 0;
  for (let i = 1; i <= m; i++) L += Math.hypot(...add(l.p[i], l.p[i - 1], -1));
  const roll = tube ? 0 : (l.id - 0.5) * (l.fly ? 1.6 : 0.85);
  for (let q = 0; q < idx.length; q++) {
    const i = idx[q], p = l.p[i], a = l.p[Math.max(0, idx[Math.max(0, q - 1)])], b = l.p[idx[Math.min(idx.length - 1, q + 1)]];
    if (q) for (let k = idx[q - 1] + 1; k <= i; k++) s += Math.hypot(...add(l.p[k], l.p[k - 1], -1));
    const t = s / L, tk = Math.min(0.16, 0.012 / L), v = t < tk ? (t / tk) * 0.16 : 0.16 + ((t - tk) / (1 - tk)) * 0.84; // (the roots fray over a centimetre, not over a share of the length)
    const T = unit(add(b, a, -1)), side0 = unit(cross(T, l.n[i])), up = cross(side0, T), side = unit(add([side0[0] * Math.cos(roll), side0[1] * Math.cos(roll), side0[2] * Math.cos(roll)], up, Math.sin(roll))), face = unit(cross(side, T));
    const w = w0 * (tube ? (1 - 0.4 * t) : (1.10 - (0.35 + 0.60 * (1 - (l.root ?? 1))) * (1 - Math.sin(Math.min(1, t * 2.2) * 1.57))) * (1 - (1 - l.tip) * ss(0.45, 1, t)));
    const ao = l.ao[0] + (l.ao[1] - l.ao[0]) * Math.min(1, t * 1.5);
    const sway = clamp(l.sway * (l.sway >= 1 ? 0.55 * ss(0, 0.30, s) + 0.25 * ss(0.05, 0.5, s) : t * t) * 0.62);
    // skin: the head carries it; what hangs below the neck follows the chest more and more
    const below = l.soft ? ss(neckY + 0.075, neckY - 0.10, p[1]) : 0, wh = Math.round(255 * (1 - below)), wn = Math.round((255 - wh) * 0.35);
    for (let k = 0; k < sides; k++) {
      let x: V3, n: V3, u: number;
      if (tube) { const g = (k / (sides - 1)) * 6.283; n = unit(add([side0[0] * Math.cos(g), side0[1] * Math.cos(g), side0[2] * Math.cos(g)], up, Math.sin(g))); x = add(p, n, w); u = u0 + ((k / (sides - 1) - 0.5) * 0.86) / COLS; }
      else { const e = k ? 1 : -1; x = add(p, side, e * w * 0.5); n = unit(add(add(mix(l.n[i], face, 0.30), side, e * 0.30), T, -0.05)); u = u0 + (e * 0.47) / COLS; }
      out.pos.push(...x);
      out.nrm.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), 0);
      out.uv.push(Math.round(clamp(u) * 65535), Math.round((tube ? 0.12 + 0.5 * Math.abs(((s * 6) % 2) - 1) : 0.012 + 0.976 * v) * 65535));
      const W = [[wh, B.Head], [wn, B.Neck], [255 - wh - wn, B.Spine2]].sort((a, b) => b[0] - a[0]); // the shader stops at the first nought
      out.jt.push(W[0][1], W[1][1], W[2][1], 0);
      out.wt.push(W[0][0], W[1][0], W[2][0], 0);
      out.reg.push(3, group + (l.fly ? 128 : 0), Math.round(l.id * 255), Math.round(clamp(ao) * 255));
      // (the light runs over the head of hair, not over the hump of every lock)
      const S = unit(add(T, l.n[i], -0.8 * dot(T, l.n[i])));
      out.tan.push(Math.round(S[0] * 127), Math.round(S[1] * 127), Math.round(S[2] * 127), Math.round(sway * 127));
    }
  }
  for (let q = 0; q < idx.length - 1; q++) for (let k = 0; k < sides - 1; k++) { const a = first + q * sides + k; out.ix.push(a, a + sides, a + 1, a + 1, a + sides, a + sides + 1); }
}

/** share of the locks, how much wider they become, points skipped along them: per level of detail */
const LOD = { survivor: [[1, 1, 1], [0.45, 1.6, 2], [0.12, 2.9, 4]], infected: [[0.62, 1.25, 1], [0.26, 2.0, 2], [0.07, 3.6, 4]] } as const;

export function growHair(b: Body): void {
  const names = WEAR[b.id] ?? [], g0 = b.lods[0], J = b.rig.J, neck: V3 = [0, J[B.Neck * 3 + 1], J[B.Neck * 3 + 2]];
  b.cuts = Math.max(1, names.length);
  const outs: Out[] = b.lods.map(() => ({ pos: [], nrm: [], uv: [], jt: [], wt: [], reg: [], tan: [], ix: [] }));
  const f = names.length ? new Form(g0, neck, lowOf(b)) : null;
  if (f) {
    names.forEach((name, k) => {
      const locks = new Barber(f, CUTS[name], [...b.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973 + k * 17).grow();
      b.lods.forEach((g, l) => {
        const [share, wider, every] = LOD[b.infected ? 'infected' : 'survivor'][l], base = g.getAttribute('position').count;
        for (const q of locks) if (q.rank < 0 || ((q.rank * 7.31) % 1) < share) { if (l === 2 && q.fly) continue; weave(outs[l], base, q, k + 1, q.rank < 0 ? 1 : wider, q.rank < 0 ? Math.min(every, 2) : every, neck[1]); }
      });
    });
  }
  if (!b.infected) { lashes(outs[0], b.lods[0].getAttribute('position').count, b); glasses(b, outs[0]); }
  b.lods.forEach((g, l) => { if (f) edges(g, f, names.length ? CUTS[names[0]] : undefined); append(g, outs[l]); });
}

/** edge of the upper lid, millimetres from the middle of the eyeball: outwards, up, forwards (men and women share a head each) */
const LID: Record<'m' | 'f', V3[]> = {
  m: [[-9.6, -0.6, 5.7], [-8, 1.0, 6.3], [-5.5, 2.0, 7.3], [-3.1, 2.7, 7.9], [-0.6, 3.0, 7.9], [1.9, 3.1, 7.7], [4.3, 2.9, 7.3], [6.8, 2.5, 6.7], [9.2, 1.6, 5.3], [11.7, 0, 3.5], [13.6, -1.8, 1.2]],
  f: [[-9.2, -0.8, 4.1], [-7.9, 0.4, 5.0], [-5.6, 1.9, 6.1], [-3.3, 2.7, 6.6], [-1, 3.2, 6.7], [1.4, 3.4, 6.5], [3.7, 3.3, 6.1], [6, 2.9, 5.6], [8.3, 1.9, 4.4], [10.6, 0.7, 2.6], [12.6, -1.0, 0]],
};
/** Upper lashes: a fringe of single hairs that bends down and then up, longer towards the outer corner. */
function lashes(out: Out, base: number, b: Body): void {
  const lid = LID[b.female ? 'f' : 'm'], n = lid.length, long = b.female ? 7.4 : 5.6;
  for (const s of [1, -1]) {
    const first = base + out.pos.length / 3;
    lid.forEach(([x, y, z], i) => {
      const t = i / (n - 1), len = long * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.25) * 1.9)), fan = (t - 0.35) * 0.55;
      for (const [v, fwd, up] of [[0, 0, 0], [0.45, 0.46, -0.04], [0.95, 0.86, 0.36]]) {
        out.pos.push(s * (b.eye.x + (x + fan * fwd * len) / 1000), b.eye.y + (y + 0.25 + up * len) / 1000, b.eye.z + (z + 1.1 + fwd * len) / 1000);
        out.nrm.push(0, 60, 112, 0);
        out.uv.push(Math.round(((2.04 + 2.92 * t) / COLS) * 65535), Math.round((0.012 + 0.93 * v) * 65535));
        out.jt.push(B.Head, 0, 0, 0); out.wt.push(255, 0, 0, 0);
        out.reg.push(3, 255, 0, 60); // worn with every cut, no shadow
        out.tan.push(Math.round(s * fan * 100), 20, 120, 0);
      }
    });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 2; k++) { const a = first + i * 3 + k; out.ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  }
}

/**
 * What the scalp needs to thin out softly at the hairline: how far each vertex of the head lies above it (aRegion.w, 0.5 mm steps
 * round 128), and how much that counts against the painted edge (aRegion.z: not in the face; under tied hair the temples are cleared of painted locks).
 */
function edges(g: THREE.BufferGeometry, f: Form, cut?: Cut): void {
  const p = g.getAttribute('position').array as Float32Array, r = g.getAttribute('aRegion').array as Uint8Array;
  for (let i = 0; i < r.length / 4; i++) {
    if (r[i * 4] !== 3) continue;
    const x = p[i * 3], y = p[i * 3 + 1] - f.eye[1], z = p[i * 3 + 2] - f.o[2], az = Math.abs(Math.atan2(x, z) / DEG), h = y - hairline(az, f.low);
    const ear = Math.abs(x) > 0.070 && Math.abs(y + 0.012) < 0.040 && az < 118; // the shell of the ear stays skin
    r[i * 4 + 2] = Math.round(255 * (ear ? 0 : Math.max(cut?.tie ? Math.max(ss(54, 68, az) * ss(-0.045, -0.025, y), ss(38, 48, az) * ss(-0.004, 0.008, y)) : 0, ss(70, 100, az), ss(-0.004, 0.004, h) * ss(0.02, 0.05, y))));
    const bare = cut?.thin ? cut.thin * 0.045 * ss(0.03, 0.09, y) * ss(130, 70, az) : 0; // a thinning top
    r[i * 4 + 3] = Math.round(clamp(128 + (h * (1 + 1.6 * ss(95, 55, az)) - (cut?.clip ?? 0) * 0.06 * ss(60, 90, az)) / 0.0005 - bare / 0.0005, 0, 255));
  }
}

function append(g: THREE.BufferGeometry, o: Out): void {
  const n = g.getAttribute('position').count, add = o.pos.length / 3;
  const join = <T extends Float32Array | Uint8Array | Int8Array | Uint16Array>(C: new (n: number) => T, k: string, extra: number[], size: number, norm: boolean): void => {
    const old = g.getAttribute(k) as THREE.BufferAttribute | undefined, a = new C((n + add) * size);
    if (old) a.set(old.array as T);
    a.set(extra, n * size);
    g.setAttribute(k, new THREE.BufferAttribute(a, size, norm));
  };
  join(Int8Array, 'aTan', o.tan, 4, true);
  if (!add) return;
  join(Float32Array, 'position', o.pos, 3, false);
  join(Int8Array, 'normal', o.nrm, 4, true);
  join(Uint16Array, 'uv', o.uv, 2, true);
  join(Uint8Array, 'aJoint', o.jt, 4, false);
  join(Uint8Array, 'aWeight', o.wt, 4, true);
  join(Uint8Array, 'aRegion', o.reg, 4, false);
  const ix = g.index!.array, all = n + add > 65535 ? new Uint32Array(ix.length + o.ix.length) : new Uint16Array(ix.length + o.ix.length);
  all.set(ix); all.set(o.ix, ix.length);
  g.setIndex(new THREE.BufferAttribute(all, 1));
}

/**
 * For the painted scalp (material.ts): the middle of the skull, and for every cut its Seam: where it starts (w: half the width of the line of
 * skin in metres, −1: tied hair), the way along it (w: the angle it goes on for).
 */
export function comb(b: Body): { o: THREE.Vector3; a: THREE.Vector4[]; b: THREE.Vector4[] } {
  const names = WEAR[b.id] ?? [], A: THREE.Vector4[] = [], B: THREE.Vector4[] = [];
  for (let i = 0; i < 2; i++) {
    const c = CUTS[names[Math.min(i, names.length - 1)] ?? 'short'], s = new Seam(c);
    A.push(new THREE.Vector4(...s.a, c.tie ? -1 : s.arc ? (c.len[0] > 0.12 ? 0.0007 : 0.0006) : 0)); B.push(new THREE.Vector4(...s.e, s.arc));
  }
  return { o: new THREE.Vector3(0, b.eye.y + 0.035, b.eye.z - 0.078), a: A, b: B };
}

/**
 * The strand atlas, painted once: thirteen columns, roots at the top: full locks (0), a combed sheet without gaps (1), loose ones (2..4), single hairs (5, 6), locks for the
 * hairline and the parting that begin hair by hair (7, 8), short ones in tufts (9, 10), a few fine new hairs (11), curls (12).
 * R brightness of the strand, G its slope across, B depth inside the lock, A coverage. The smaller sizes are made here as well: averaged
 * strands would become a grey veil, which a dithered edge turns into dots; they keep their contrast and cover as much as the large ones.
 */
export function strandTexture(): THREE.DataTexture {
  const W = 96, H = 512, S = 2, w = W * S, w8 = W * COLS, d = new Uint8Array(w8 * H * 4), r = rng(77);
  const N = [120, 170, 84, 74, 64, 9, 7, 52, 44, 74, 66, 6, 70], A = new Float32Array(w * H), C = new Float32Array(w * H), X = new Float32Array(w * H), Z = new Float32Array(w * H);
  for (let c = 0; c < COLS; c++) {
    A.fill(0); C.fill(0); X.fill(0); Z.fill(0);
    const fine = c === 5 || c === 6 || c === 11, seam = c === 7 || c === 8, curl = c === 12, tuft = c === 9 || c === 10, groups = fine || curl ? 3 : tuft ? 4 : seam ? 7 : 6;
    const locks = Array.from({ length: groups }, (_, i) => ({ x: (i + 0.5 + (r() - 0.5) * 0.7) / groups, end: (tuft ? 0.70 : 0.62) + (tuft ? 0.30 : 0.38) * r(), b: 0.70 + 0.60 * r(), ph: r() * 6.28 }));
    for (let i = 0; i < N[c]; i++) {
      const z = (i + 0.5) / N[c], k = locks[Math.floor(r() * locks.length)], x0 = k.x + (r() - 0.5) * (c === 1 ? 0.60 : c === 0 ? 0.42 : tuft ? 0.34 : 0.30), pull = tuft ? 0.55 + 0.45 * r() : 0.25 + 0.6 * r();
      const near = 1 - Math.min(1, Math.abs(x0 - k.x) * 6), end = c === 1 ? 1.1 : Math.min(1, k.end * (tuft ? 0.50 + 0.34 * near + 0.24 * r() : 0.62 + 0.42 * r()));
      const hw = (fine ? 0.55 + 0.25 * r() : 0.75 + 0.75 * r()) * S * 0.5, light = r() < 0.16 ? 1.45 : 1, br = k.b * (0.55 + 0.75 * r()) * light, from = (c === 1 ? 0 : seam ? 0.16 * r() : c === 11 ? 0.05 * r() : 0.07 * r() * r()), ph = r() * 6.28, wob = (fine ? 0.11 : 0.03) * (0.5 + r()), bow = c === 11 ? (r() - 0.5) * 0.7 : 0;
      for (let y = Math.floor(from * H); y < H; y++) {
        const v = y / H;
        if (v > end) break;
        const x = (x0 + (k.x - x0) * pull * v * v + Math.sin(v * 5 + ph) * wob * v + Math.sin(v * 3.1 + k.ph) * 0.045 * v + bow * v * v + (curl ? Math.sin(v * 15 + k.ph) * 0.13 * Math.min(1, v * 4) : 0)) * w, q = hw * Math.min(1, (end - v) * 8, 0.2 + (v - from) * 14) * (1 - 0.3 * v) + 0.15;
        for (let j = Math.max(0, Math.floor(x - q - 1)); j <= Math.min(w - 1, Math.ceil(x + q + 1)); j++) {
          const e = (j + 0.5 - x) / q, a = clamp((1 - Math.abs(e)) * q + 0.5);
          if (a <= 0) continue;
          const o = y * w + j;
          A[o] = 1 - (1 - A[o]) * (1 - a); C[o] += (br * (1 - 0.25 * e * e) - C[o]) * a; X[o] += (clamp(e, -1, 1) - X[o]) * a; Z[o] += (z - Z[o]) * a;
        }
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0, b = 0, q = 0, z = 0;
      for (let s = 0; s < S; s++) { const o = y * w + x * S + s; a += A[o]; b += C[o] * A[o]; q += X[o] * A[o]; z += Z[o] * A[o]; }
      const o = (y * w8 + c * W + x) * 4, e = Math.min(1, Math.min(x, W - 1 - x) / 3), m = Math.max(a, 1e-3);
      d[o] = clamp((b / m) * 0.5) * 255; d[o + 1] = clamp((q / m) * 0.5 + 0.5) * 255; d[o + 2] = clamp(z / m) * 255; d[o + 3] = clamp(c === 1 ? 1 : (a / S) * e) * 255;
      if (a <= 0) { d[o] = 128; d[o + 1] = 128; }
    }
  }
  const t = new THREE.DataTexture(d, w8, H, THREE.RGBAFormat);
  t.mipmaps = shrink(d, w8, H);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** All sizes of the atlas. Each column, in eight pieces along the strands, covers as much at the cut-off (half) as it does full size. */
function shrink(d: Uint8Array, w: number, h: number): { data: Uint8Array; width: number; height: number }[] {
  const out = [{ data: d, width: w, height: h }], PART = 8, want = new Float32Array(COLS * PART);
  const share = (m: Uint8Array, W: number, H: number, c: number, p: number, k: number): number => { // part of a piece that stays when its coverage is multiplied by k
    const x0 = Math.floor((c * W) / COLS), x1 = Math.max(x0 + 1, Math.floor(((c + 1) * W) / COLS)), y0 = Math.floor((p * H) / PART), y1 = Math.max(y0 + 1, Math.floor(((p + 1) * H) / PART));
    let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) n += clamp((m[(y * W + x) * 4 + 3] / 255) * k * 2.5 - 0.75); // (soft, so that a few texels can be told apart)
    return n / ((x1 - x0) * (y1 - y0));
  };
  for (let c = 0; c < COLS; c++) for (let p = 0; p < PART; p++) want[c * PART + p] = share(d, w, h, c, p, 1);
  let src = d, sw = w, sh = h;
  while (sw > 1 || sh > 1) {
    const W = Math.max(1, sw >> 1), H = Math.max(1, sh >> 1), m = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0; const s = [0, 0, 0], o = (y * W + x) * 4;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = (Math.min(sh - 1, y * 2 + j) * sw + Math.min(sw - 1, x * 2 + i)) * 4, k = src[q + 3] + 1; a += src[q + 3]; for (let n = 0; n < 3; n++) s[n] += src[q + n] * k; }
      for (let n = 0; n < 3; n++) m[o + n] = s[n] / (a + 4);
      m[o + 3] = a / 4;
    }
    src = m; sw = W; sh = H;
    const e = m.slice();
    if (W >= COLS) for (let c = 0; c < COLS; c++) for (let p = 0; p < PART; p++) {
      const t = want[c * PART + p]; let lo = 0.25, hi = 6;
      if (t < 0.004) continue;
      for (let i = 0; i < 12; i++) { const k = Math.sqrt(lo * hi); if (share(m, W, H, c, p, k) < t) lo = k; else hi = k; }
      const x0 = Math.floor((c * W) / COLS), x1 = Math.floor(((c + 1) * W) / COLS), y0 = Math.floor((p * H) / PART), y1 = Math.floor(((p + 1) * H) / PART);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = (y * W + x) * 4 + 3; e[q] = clamp((m[q] / 255) * lo) * 255; }
    }
    out.push({ data: e, width: W, height: H });
  }
  return out;
}
