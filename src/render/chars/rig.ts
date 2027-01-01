import { hyp } from '../phys/hyp';

/**
 * The shared skeleton and its maths, on flat arrays (no objects per frame).
 *
 * A pose holds, per bone, a rotation *relative to the bind pose in model axes* (Y up, +Z forward, +X the character's
 * left): `L` relative to the parent, `D` accumulated. With every rotation at identity the body stands in its bind pose,
 * and a turn about +X pitches any bone forward wherever it hangs in the tree. Skinning is v' = D (v − bind) + P.
 * Bone order matches tools/characters/rig.py.
 */
export const B = {
  Hips: 0, Spine: 1, Spine1: 2, Spine2: 3, Neck: 4, Head: 5, Jaw: 6,
  LShoulder: 7, LArm: 8, LFore: 9, LHand: 10, RShoulder: 11, RArm: 12, RFore: 13, RHand: 14,
  LUpLeg: 15, LLeg: 16, LFoot: 17, LToe: 18, RUpLeg: 19, RLeg: 20, RFoot: 21, RToe: 22,
  LThumb1: 23, LThumb2: 24, LThumb3: 25, LIndex1: 26, LIndex2: 27, LIndex3: 28, LMiddle1: 29, LMiddle2: 30, LMiddle3: 31,
  RThumb1: 32, RThumb2: 33, RThumb3: 34, RIndex1: 35, RIndex2: 36, RIndex3: 37, RMiddle1: 38, RMiddle2: 39, RMiddle3: 40,
} as const;
/** bones of a body without finger bones / with them */
export const NCORE = 23;
export const NALL = 41;
export const PARENT = new Int8Array([
  -1, 0, 1, 2, 3, 4, 5, 3, 7, 8, 9, 3, 11, 12, 13, 0, 15, 16, 17, 0, 19, 20, 21,
  10, 23, 24, 10, 26, 27, 10, 29, 30, 14, 32, 33, 14, 35, 36, 14, 38, 39,
]);

type A = Float32Array;

/** out = a * b (quaternions xyzw at offsets) */
export function qmul(out: A, o: number, a: A, i: number, b: A, j: number): void {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  out[o] = ax * bw + aw * bx + ay * bz - az * by;
  out[o + 1] = ay * bw + aw * by + az * bx - ax * bz;
  out[o + 2] = az * bw + aw * bz + ax * by - ay * bx;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/** out = conj(a) * b */
export function qmulInv(out: A, o: number, a: A, i: number, b: A, j: number): void {
  const ax = -a[i], ay = -a[i + 1], az = -a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  out[o] = ax * bw + aw * bx + ay * bz - az * by;
  out[o + 1] = ay * bw + aw * by + az * bx - ax * bz;
  out[o + 2] = az * bw + aw * bz + ax * by - ay * bx;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/** out = a rotated by q */
export function qrot(out: A, o: number, q: A, i: number, x: number, y: number, z: number): void {
  const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  out[o] = x + qw * tx + qy * tz - qz * ty;
  out[o + 1] = y + qw * ty + qz * tx - qx * tz;
  out[o + 2] = z + qw * tz + qx * ty - qy * tx;
}

export function qnorm(a: A, i: number): void {
  const l = 1 / (hyp(a[i], a[i + 1], a[i + 2], a[i + 3]) || 1);
  a[i] *= l; a[i + 1] *= l; a[i + 2] *= l; a[i + 3] *= l;
}

/** a = nlerp(a, b, w), shortest way */
export function qblend(a: A, i: number, b: A, j: number, w: number): void {
  const s = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3] < 0 ? -w : w, k = 1 - w;
  a[i] = a[i] * k + b[j] * s; a[i + 1] = a[i + 1] * k + b[j + 1] * s; a[i + 2] = a[i + 2] * k + b[j + 2] * s; a[i + 3] = a[i + 3] * k + b[j + 3] * s;
  qnorm(a, i);
}

/** Rotation from Euler angles in radians: yaw (Y), then pitch (X), then roll (Z): R = Ry Rx Rz. */
export function qeuler(out: A, o: number, x: number, y: number, z: number): void {
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2);
  out[o] = sx * cy * cz + cx * sy * sz;
  out[o + 1] = cx * sy * cz - sx * cy * sz;
  out[o + 2] = cx * cy * sz - sx * sy * cz;
  out[o + 3] = cx * cy * cz + sx * sy * sz;
}

export function qaxis(out: A, o: number, x: number, y: number, z: number, a: number): void {
  const s = Math.sin(a / 2);
  out[o] = x * s; out[o + 1] = y * s; out[o + 2] = z * s; out[o + 3] = Math.cos(a / 2);
}

/** Shortest rotation taking unit vector a to unit vector b. */
export function qbetween(out: A, o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  const w = 1 + ax * bx + ay * by + az * bz;
  if (w < 1e-5) { // opposite: any perpendicular axis
    if (Math.abs(ax) < 0.9) { out[o] = 0; out[o + 1] = -az; out[o + 2] = ay; } else { out[o] = az; out[o + 1] = 0; out[o + 2] = -ax; }
    out[o + 3] = 0;
  } else {
    out[o] = ay * bz - az * by; out[o + 1] = az * bx - ax * bz; out[o + 2] = ax * by - ay * bx; out[o + 3] = w;
  }
  qnorm(out, o);
}

/** Quaternion of the rotation whose matrix columns are (x, y, z). */
const QC = new Float64Array(9);
function qcols(out: A, o: number): void {
  const xx = QC[0], xy = QC[1], xz = QC[2], yx = QC[3], yy = QC[4], yz = QC[5], zx = QC[6], zy = QC[7], zz = QC[8];
  const t = xx + yy + zz;
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    out[o + 3] = 0.25 / s; out[o] = (yz - zy) * s; out[o + 1] = (zx - xz) * s; out[o + 2] = (xy - yx) * s;
  } else if (xx > yy && xx > zz) {
    const s = 2 * Math.sqrt(1 + xx - yy - zz);
    out[o + 3] = (yz - zy) / s; out[o] = 0.25 * s; out[o + 1] = (yx + xy) / s; out[o + 2] = (zx + xz) / s;
  } else if (yy > zz) {
    const s = 2 * Math.sqrt(1 + yy - xx - zz);
    out[o + 3] = (zx - xz) / s; out[o] = (yx + xy) / s; out[o + 1] = 0.25 * s; out[o + 2] = (zy + yz) / s;
  } else {
    const s = 2 * Math.sqrt(1 + zz - xx - yy);
    out[o + 3] = (xy - yx) / s; out[o] = (zx + xz) / s; out[o + 1] = (zy + yz) / s; out[o + 2] = 0.25 * s;
  }
}

/** What qframe() is asked: a, b. (Fractions passed as arguments are each boxed; this runs for every limb of everybody in every frame.) */
export const QF = new Float64Array(6);
/** Orthonormal frame [a, b', a×b'] as a quaternion (b is made perpendicular to a). */
export function qframe(out: A, o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  QF[0] = ax; QF[1] = ay; QF[2] = az; QF[3] = bx; QF[4] = by; QF[5] = bz;
  qframeQ(out, o);
}
export function qframeQ(out: A, o: number): void {
  let ax = QF[0], ay = QF[1], az = QF[2], bx = QF[3], by = QF[4], bz = QF[5];
  let l = 1 / (Math.sqrt(ax * ax + ay * ay + az * az) || 1);
  ax *= l; ay *= l; az *= l;
  const d = ax * bx + ay * by + az * bz;
  bx -= ax * d; by -= ay * d; bz -= az * d;
  l = 1 / (Math.sqrt(bx * bx + by * by + bz * bz) || 1);
  bx *= l; by *= l; bz *= l;
  QC[0] = ax; QC[1] = ay; QC[2] = az; QC[3] = bx; QC[4] = by; QC[5] = bz; QC[6] = ay * bz - az * by; QC[7] = az * bx - ax * bz; QC[8] = ax * by - ay * bx;
  qcols(out, o);
}

const _q = new Float32Array(32);
const _v = new Float32Array(32);

/** Constant geometry of a skeleton (male or female proportions): joint positions and limb frames in the bind pose. */
export class RigDef {
  /** bind joint positions */
  J: A;
  /** offset from the parent joint */
  O: A;
  n: number;
  /** per limb (left arm, right arm, left leg, right leg): lengths and inverse bind frames of its two segments */
  limb: { a: number; b: number; c: number; lu: number; lf: number; q0: A }[] = [];
  /** finger curl axes per finger bone (3 floats each, 0 for others) */
  curl: A;
  /** palm normals (left, right) in the bind pose */
  palm: A;
  hip: number;

  constructor(bind: number[][]) {
    this.n = bind.length;
    this.J = new Float32Array(bind.flat());
    this.O = new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) for (let c = 0; c < 3; c++) this.O[i * 3 + c] = PARENT[i] < 0 ? this.J[i * 3 + c] : this.J[i * 3 + c] - this.J[PARENT[i] * 3 + c];
    this.hip = this.J[1];
    for (const [a, b, c] of [[B.LArm, B.LFore, B.LHand], [B.RArm, B.RFore, B.RHand], [B.LUpLeg, B.LLeg, B.LFoot], [B.RUpLeg, B.RLeg, B.RFoot]]) {
      const O = this.O, ux = O[b * 3], uy = O[b * 3 + 1], uz = O[b * 3 + 2], fx = O[c * 3], fy = O[c * 3 + 1], fz = O[c * 3 + 2];
      const hx = uy * fz - uz * fy, hy = uz * fx - ux * fz, hz = ux * fy - uy * fx;
      const q0 = new Float32Array(8);
      qframe(q0, 0, ux, uy, uz, hx, hy, hz);
      qframe(q0, 4, fx, fy, fz, hx, hy, hz);
      q0[0] *= -1; q0[1] *= -1; q0[2] *= -1; q0[4] *= -1; q0[5] *= -1; q0[6] *= -1; // stored inverted
      this.limb.push({ a, b, c, lu: hyp(ux, uy, uz), lf: hyp(fx, fy, fz), q0 });
    }
    this.curl = new Float32Array(this.n * 3);
    this.palm = new Float32Array(6);
    if (this.n > NCORE) this.fingerAxes();
    else this.palm.set([-0.6, -0.55, -0.55, 0.6, -0.55, -0.55]);
  }

  private fingerAxes(): void {
    const J = this.J;
    for (let s = 0; s < 2; s++) {
      const hand = s ? B.RHand : B.LHand, base = s ? B.RThumb1 : B.LThumb1;
      const v = (a: number, b: number): number[] => [J[a * 3] - J[b * 3], J[a * 3 + 1] - J[b * 3 + 1], J[a * 3 + 2] - J[b * 3 + 2]];
      const cr = (a: number[], b: number[]): number[] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const no = (a: number[]): number[] => { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
      // the palm normal from the wrist and the index and middle finger bases, on the side the fingers already bend to
      let n = no(cr(v(base + 3, hand), v(base + 6, hand)));
      const d1 = no(v(base + 7, base + 6)), d2 = no(v(base + 8, base + 7));
      if ((d2[0] - d1[0]) * n[0] + (d2[1] - d1[1]) * n[1] + (d2[2] - d1[2]) * n[2] < 0) n = [-n[0], -n[1], -n[2]];
      this.palm.set(n, s * 3);
      for (let f = 0; f < 3; f++) {
        const ax = no(cr(no(v(base + f * 3 + 1, base + f * 3)), n));
        for (let k = 0; k < 3; k++) this.curl.set(ax, (base + f * 3 + k) * 3);
      }
    }
  }
}

export class Pose {
  L = new Float32Array(NALL * 4);
  D = new Float32Array(NALL * 4);
  P = new Float32Array(NALL * 3);
  /** hips position relative to the bind pose's (metres, male proportions) */
  hip = new Float32Array(3);
  /** how far the left and right hand are closed, for bodies with fingers (0 flat .. 1 round a thin handle) */
  grip = new Float32Array(2);
  constructor() { this.reset(); }

  reset(): void {
    this.L.fill(0);
    for (let i = 3; i < NALL * 4; i += 4) this.L[i] = 1;
    this.hip.fill(0);
    this.grip.fill(0.3); // a hand at rest
  }

  copy(p: Pose): void { this.L.set(p.L); this.hip.set(p.hip); this.grip.set(p.grip); }

  /** Blend another local pose in (bones a..b-1, hips with bone 0). */
  mix(p: Pose, w: number, a = 0, b = NALL): void {
    if (w <= 0) return;
    if (w >= 1) { this.L.set(p.L.subarray(a * 4, b * 4), a * 4); if (!a) this.hip.set(p.hip); return; }
    for (let i = a; i < b; i++) qblend(this.L, i * 4, p.L, i * 4, w);
    if (!a) for (let c = 0; c < 3; c++) this.hip[c] += (p.hip[c] - this.hip[c]) * w;
  }

  /** Turn a bone by Euler angles (radians) in its parent's axes: x pitch forward, y yaw left, z roll. */
  turn(b: number, x: number, y = 0, z = 0): void {
    qeuler(_q, 0, x, y, z);
    qmul(_q, 4, _q, 0, this.L, b * 4);
    this.L[b * 4] = _q[4]; this.L[b * 4 + 1] = _q[5]; this.L[b * 4 + 2] = _q[6]; this.L[b * 4 + 3] = _q[7];
  }

  /** Replace a bone's local rotation, blended by w. */
  set(b: number, x: number, y = 0, z = 0, w = 1): void {
    qeuler(_q, 0, x, y, z);
    qblend(this.L, b * 4, _q, 0, w);
  }

  fk(r: RigDef, n: number): void {
    const { L, D, P } = this, O = r.O;
    D[0] = L[0]; D[1] = L[1]; D[2] = L[2]; D[3] = L[3];
    P[0] = O[0] + this.hip[0]; P[1] = O[1] + this.hip[1]; P[2] = O[2] + this.hip[2];
    for (let i = 1; i < n; i++) this.fk1(r, i);
    void L;
  }

  /** Recompute one bone from its parent. */
  fk1(r: RigDef, i: number): void {
    const p = PARENT[i], { L, D, P } = this, O = r.O;
    qmul(D, i * 4, D, p * 4, L, i * 4);
    qrot(P, i * 3, D, p * 4, O[i * 3], O[i * 3 + 1], O[i * 3 + 2]);
    P[i * 3] += P[p * 3]; P[i * 3 + 1] += P[p * 3 + 1]; P[i * 3 + 2] += P[p * 3 + 2];
  }

  /** Everything below a hand (its fingers), after the hand moved. */
  fkFingers(r: RigDef, n: number, right: boolean): void {
    if (n <= NCORE) return;
    const a = right ? B.RThumb1 : B.LThumb1;
    for (let i = a; i < a + 9; i++) this.fk1(r, i);
  }

  /** Write D back into L for bone i (after an edit in model space), so that later blends see it. */
  sync(i: number): void { qmulInv(this.L, i * 4, this.D, PARENT[i] * 4, this.D, i * 4); }

  /**
   * Two-bone IK (limb 0 left arm, 1 right arm, 2 left leg, 3 right leg): bring the end joint to (x, y, z) in model
   * space with the middle joint towards the pole direction. The end bone keeps its angle to the second segment, or
   * takes `end` (a model-space rotation) when given. `w` blends from the current pose. Needs an up-to-date fk.
   */
  ik(r: RigDef, limb: number, x: number, y: number, z: number, px: number, py: number, pz: number, w = 1, end: A | null = null, endO = 0, endW = 1): void {
    if (w <= 0.001) return;
    const { a, b, c, lu, lf, q0 } = r.limb[limb], { D, P } = this;
    if (w < 1) { x = P[c * 3] + (x - P[c * 3]) * w; y = P[c * 3 + 1] + (y - P[c * 3 + 1]) * w; z = P[c * 3 + 2] + (z - P[c * 3 + 2]) * w; }
    let dx = x - P[a * 3], dy = y - P[a * 3 + 1], dz = z - P[a * 3 + 2];
    let d = hyp(dx, dy, dz) || 1e-4;
    dx /= d; dy /= d; dz /= d;
    d = Math.min(Math.max(d, Math.abs(lu - lf) + 0.02), (lu + lf) * 0.998);
    if (w < 1) { // keep the current elbow direction for the part that is not blended in
      const ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2], l = hyp(ex, ey, ez) || 1, pl = hyp(px, py, pz) || 1;
      px = (ex / l) * (1 - w) + (px / pl) * w; py = (ey / l) * (1 - w) + (py / pl) * w; pz = (ez / l) * (1 - w) + (pz / pl) * w;
    }
    const k = px * dx + py * dy + pz * dz;
    px -= dx * k; py -= dy * k; pz -= dz * k;
    let l = hyp(px, py, pz);
    if (l < 1e-4) { px = 0; py = -dz; pz = dy; l = hyp(py, pz) || 1; }
    px /= l; py /= l; pz /= l;
    const ca = Math.min(1, Math.max(-1, (lu * lu + d * d - lf * lf) / (2 * lu * d))), sa = Math.sqrt(1 - ca * ca);
    const ux = dx * ca + px * sa, uy = dy * ca + py * sa, uz = dz * ca + pz * sa;
    const mx = P[a * 3] + ux * lu, my = P[a * 3 + 1] + uy * lu, mz = P[a * 3 + 2] + uz * lu;
    const ex = P[a * 3] + dx * d, ey = P[a * 3 + 1] + dy * d, ez = P[a * 3 + 2] + dz * d;
    const hx = -(dy * pz - dz * py), hy = -(dz * px - dx * pz), hz = -(dx * py - dy * px);
    QF[0] = ux; QF[1] = uy; QF[2] = uz; QF[3] = hx; QF[4] = hy; QF[5] = hz;
    qframeQ(_q, 0);
    qmul(D, a * 4, _q, 0, q0, 0);
    // the hand keeps its angle to the forearm unless told otherwise
    qmulInv(_q, 8, D, b * 4, D, c * 4);
    QF[0] = ex - mx; QF[1] = ey - my; QF[2] = ez - mz; QF[3] = hx; QF[4] = hy; QF[5] = hz;
    qframeQ(_q, 4);
    qmul(D, b * 4, _q, 4, q0, 4);
    if (end) {
      qmul(_q, 12, D, b * 4, _q, 8);
      qblend(_q, 12, end, endO, w * endW);
      D[c * 4] = _q[12]; D[c * 4 + 1] = _q[13]; D[c * 4 + 2] = _q[14]; D[c * 4 + 3] = _q[15];
      if (limb < 2) this.untwist(r, b, c); // share the wrist's roll with the forearm
    } else qmul(D, c * 4, D, b * 4, _q, 8);
    P[b * 3] = mx; P[b * 3 + 1] = my; P[b * 3 + 2] = mz;
    P[c * 3] = ex; P[c * 3 + 1] = ey; P[c * 3 + 2] = ez;
    this.sync(a); this.sync(b); this.sync(c);
    if (limb >= 2) this.fk1(r, c + 1);
  }

  private untwist(r: RigDef, b: number, c: number): void {
    const D = this.D, O = r.O;
    qmulInv(_q, 16, D, b * 4, D, c * 4); // hand relative to forearm (bind axes)
    const l = 1 / (hyp(O[c * 3], O[c * 3 + 1], O[c * 3 + 2]) || 1);
    const ax = O[c * 3] * l, ay = O[c * 3 + 1] * l, az = O[c * 3 + 2] * l;
    let t = 2 * Math.atan2(_q[16] * ax + _q[17] * ay + _q[18] * az, _q[19]);
    if (t > Math.PI) t -= 2 * Math.PI; else if (t < -Math.PI) t += 2 * Math.PI;
    qaxis(_q, 20, ax, ay, az, Math.max(-1.2, Math.min(1.2, t * 0.55)));
    qmul(_q, 24, D, b * 4, _q, 20);
    D[b * 4] = _q[24]; D[b * 4 + 1] = _q[25]; D[b * 4 + 2] = _q[26]; D[b * 4 + 3] = _q[27];
  }

  /** Curl the fingers of a hand: angles per joint (radians) for thumb, index and the other fingers. */
  fingers(r: RigDef, right: boolean, thumb: number, index: number, rest: number, w = 1): void {
    const a = right ? B.RThumb1 : B.LThumb1, C = r.curl;
    for (let f = 0; f < 3; f++) {
      const k = f === 0 ? thumb : f === 1 ? index : rest;
      for (let j = 0; j < 3; j++) {
        const i = a + f * 3 + j;
        qaxis(_q, 0, C[i * 3], C[i * 3 + 1], C[i * 3 + 2], k * (j === 0 ? 0.8 : 1));
        qblend(this.L, i * 4, _q, 0, w);
      }
    }
  }

  /** Bring a shoulder forward: turn the collar bone `c` by `ang` towards a point; the joint `a` at its end moves (the arm itself is placed by `ik` afterwards). */
  shoulder(c: number, a: number, x: number, y: number, z: number, ang: number): void {
    const { D, P } = this, bx = P[a * 3] - P[c * 3], by = P[a * 3 + 1] - P[c * 3 + 1], bz = P[a * 3 + 2] - P[c * 3 + 2];
    x -= P[c * 3]; y -= P[c * 3 + 1]; z -= P[c * 3 + 2];
    const nx = by * z - bz * y, ny = bz * x - bx * z, nz = bx * y - by * x, l = hyp(nx, ny, nz);
    if (l < 1e-5) return;
    qaxis(_q, 0, nx / l, ny / l, nz / l, ang);
    qrot(_v, 0, _q, 0, bx, by, bz);
    P[a * 3] = P[c * 3] + _v[0]; P[a * 3 + 1] = P[c * 3 + 1] + _v[1]; P[a * 3 + 2] = P[c * 3 + 2] + _v[2];
    qmul(_q, 4, _q, 0, D, c * 4);
    for (let i = 0; i < 4; i++) D[c * 4 + i] = _q[4 + i];
  }

  /**
   * Bend every joint of a hand on its own (see grips.ts): q holds three joints each of thumb, index and the other fingers, the thumb's turn
   * across the palm, the index's to the side, and the thumb's; `index` replaces the index finger's three joints and turn, blended by `t`.
   */
  hand(r: RigDef, right: boolean, q: ArrayLike<number>, w = 1, index: ArrayLike<number> | null = null, t = 0): void {
    const a = right ? B.RThumb1 : B.LThumb1, h = (right ? B.RHand : B.LHand) * 3, m = (right ? B.RMiddle1 : B.LMiddle1) * 3, C = r.curl, J = r.J, s = right ? 3 : 0;
    for (let k = 0; k < 9; k++) {
      const i = a + k, ix = index && k > 2 && k < 6;
      qaxis(_q, 0, C[i * 3], C[i * 3 + 1], C[i * 3 + 2], ix ? q[k] + (index![k - 3] - q[k]) * t : q[k]);
      let o = 0;
      if (k === 0) { const x = J[m] - J[h], y = J[m + 1] - J[h + 1], z = J[m + 2] - J[h + 2], l = 1 / (hyp(x, y, z) || 1); qaxis(_q, 4, x * l, y * l, z * l, q[9]); qmul(_q, 8, _q, 4, _q, 0); qaxis(_q, 4, r.palm[s], r.palm[s + 1], r.palm[s + 2], q[11]); qmul(_q, 12, _q, 4, _q, 8); o = 12; }
      else if (k === 3) { qaxis(_q, 4, r.palm[s], r.palm[s + 1], r.palm[s + 2], index ? q[10] + (index[3] - q[10]) * t : q[10]); qmul(_q, 8, _q, 4, _q, 0); o = 8; }
      qblend(this.L, i * 4, _q, o, w);
    }
  }
}
void _v;
