import { CN, CTAG, SolidSet, isStair, TQ } from '../phys/solids';
import { B, PARENT, NCORE, qblend, qframe, qframeQ, QF, qmul, qmulInv, qnorm, type Pose, type RigDef } from './rig';
import { hyp } from '../phys/hyp';

/** Height of the floor under a point (the campus collision world). */
export type Ground = (x: number, z: number, y: number) => number;

/**
 * What threw it: a push of `v` m/s in the direction (dx, dy, dz) that is strongest at (x, y, z) and fades over `r` metres, and `all` m/s
 * for the whole body. `twist` (rad/s) turns it about the vertical.
 */
export interface Blow { x: number; y: number; z: number; dx: number; dy: number; dz: number; v: number; r: number; all: number; twist?: number }

// the joints that are simulated; everything else follows them
const J = [B.Hips, B.Spine2, B.Head, B.LArm, B.LFore, B.LHand, B.RArm, B.RFore, B.RHand, B.LUpLeg, B.LLeg, B.LFoot, B.RUpLeg, B.RLeg, B.RFoot, -1, B.LToe, B.RToe, B.Spine1];
/** points of a body */
export const DOLL_N = J.length;
const N = DOLL_N;
const P = { hips: 0, chest: 1, head: 2, la: 3, lf: 4, lh: 5, ra: 6, rf: 7, rh: 8, lu: 9, ll: 10, lt: 11, ru: 12, rl: 13, rt: 14, top: 15, lo: 16, ro: 17, belly: 18 };
/** thickness round each joint (metres, before the body's scale) */
export const DOLL_R = new Float32Array([0.125, 0.13, 0.085, 0.085, 0.05, 0.035, 0.085, 0.05, 0.035, 0.105, 0.065, 0.05, 0.105, 0.065, 0.05, 0.085, 0.028, 0.028, 0.125]);
/** how easily each joint is moved (the trunk is heavy, hands and feet are light) */
const W = new Float32Array([0.55, 0.55, 1, 0.8, 1.3, 1.9, 0.8, 1.3, 1.9, 0.7, 1, 1.5, 0.7, 1, 1.5, 1.2, 2.2, 2.2, 0.6]);
/** sticks: joint, joint, stiffness */
const LINKS: [number, number, number][] = [
  [P.hips, P.belly, 1], [P.belly, P.chest, 1], [P.chest, P.head, 1], [P.head, P.top, 1], [P.chest, P.la, 1], [P.chest, P.ra, 1], [P.la, P.ra, 1], [P.hips, P.lu, 1], [P.hips, P.ru, 1], [P.lu, P.ru, 1],
  [P.belly, P.lu, 0.9], [P.belly, P.ru, 0.9], [P.belly, P.la, 0.3], [P.belly, P.ra, 0.3], [P.la, P.head, 0.5], [P.ra, P.head, 0.5], [P.chest, P.top, 0.4], [P.la, P.top, 0.15], [P.ra, P.top, 0.15],
  [P.la, P.lf, 1], [P.lf, P.lh, 1], [P.ra, P.rf, 1], [P.rf, P.rh, 1], [P.lu, P.ll, 1], [P.ll, P.lt, 1], [P.ru, P.rl, 1], [P.rl, P.rt, 1], [P.lt, P.lo, 1], [P.rt, P.ro, 1],
];
/** pairs that stay between two shares of their standing distance (how far a back bends, a knee folds, a foot tips) */
const RANGE: [number, number, number, number][] = [
  [P.hips, P.chest, 0.84, 1.02], [P.la, P.lu, 0.72, 1.07], [P.ra, P.ru, 0.72, 1.07], [P.la, P.ru, 0.8, 1.06], [P.ra, P.lu, 0.8, 1.06], [P.top, P.belly, 0.72, 1.03],
  [P.lu, P.lt, 0.36, 9], [P.ru, P.rt, 0.36, 9], [P.la, P.lh, 0.3, 9], [P.ra, P.rh, 0.3, 9], [P.ll, P.chest, 0.54, 9], [P.rl, P.chest, 0.54, 9], [P.ll, P.lo, 0.94, 1.14], [P.rl, P.ro, 0.94, 1.14],
];
/** left and right keep this far apart (metres) */
const SIDES: [number, number, number][] = [[P.ll, P.rl, 0.13], [P.lt, P.rt, 0.11], [P.ll, P.rt, 0.11], [P.lt, P.rl, 0.11], [P.lh, P.rh, 0.07], [P.lf, P.rf, 0.1]];
/** arms stay out of the trunk */
const ARMS = [P.lf, P.lh, P.rf, P.rh];
/** muscles: for the first moments these pairs resist being folded up */
const TONE: [number, number, number][] = [[P.hips, P.lt, 0], [P.chest, P.ll, 0], [P.hips, P.rt, 1], [P.chest, P.rl, 1], [P.belly, P.head, 2], [P.la, P.lh, 2], [P.ra, P.rh, 2]];
/** a body does not stay folded where it crumpled: on the ground these pairs slide apart along the floor to about this share */
const SPRAWL: [number, number, number][] = [[P.lt, P.chest, 0.94], [P.rt, P.chest, 0.94], [P.ll, P.chest, 0.93], [P.rl, P.chest, 0.93], [P.lt, P.hips, 0.9], [P.rt, P.hips, 0.9], [P.la, P.lh, 0.8], [P.ra, P.rh, 0.8], [P.lt, P.rt, 1.6], [P.head, P.hips, 0.97]];
/** between the joints: middle points that touch things too */
const MIDS: [number, number, number][] = [[P.lu, P.ll, 0.08], [P.ll, P.lt, 0.055], [P.ru, P.rl, 0.08], [P.rl, P.rt, 0.055], [P.la, P.lf, 0.05], [P.ra, P.rf, 0.05], [P.lf, P.lh, 0.04], [P.rf, P.rh, 0.04]];

const nl = LINKS.length, nr = RANGE.length;
const LA = Int8Array.from(LINKS, (l) => l[0] * 3), LB = Int8Array.from(LINKS, (l) => l[1] * 3), LKA = Float32Array.from(LINKS, (l) => (l[2] * W[l[0]]) / (W[l[0]] + W[l[1]])), LKB = Float32Array.from(LINKS, (l) => (l[2] * W[l[1]]) / (W[l[0]] + W[l[1]]));
const RA = Int8Array.from(RANGE, (l) => l[0] * 3), RB = Int8Array.from(RANGE, (l) => l[1] * 3);
/** steps per second */
const HZ = 90, H = 1 / HZ, G = 9.8 * H * H;
const MAXC = 56;
/** push so far in this step, per contact */
const cL = new Float32Array(MAXC);
const _q = new Float32Array(24);
const LIMBS = [[P.la, P.lf, P.lh], [P.ra, P.rf, P.rh], [P.lu, P.ll, P.lt], [P.ru, P.rl, P.rt]];

/**
 * A falling body: points held together by sticks (Verlet), started from the pose and speed the character died with.
 * It bumps into everything solid (phys/solids.ts) and into other bodies, and is left alone once it lies still.
 */
export class Ragdoll {
  readonly p = new Float32Array(N * 3);
  readonly o = new Float32Array(N * 3);
  private rest = new Float32Array(nl);
  private lo = new Float32Array(nr);
  private hi = new Float32Array(nr);
  private wide = new Float32Array(SPRAWL.length);
  private tone = new Float32Array(TONE.length);
  private frames = new Float32Array(12);
  private off: Float32Array | null = null;
  private first = true;
  private bend = new Float32Array(12); // last good bending normals of the four limbs
  private t = 0;
  private acc = 0;
  private still = 0;
  /** contacts: point, second point (or −1), normal, plane, grip */
  private nc = 0;
  private cA = new Int16Array(MAXC); private cB = new Int16Array(MAXC); private cN = new Float32Array(MAXC * 3); private cD = new Float32Array(MAXC); private cF = new Float32Array(MAXC);
  /** how deep it stood in the floor when it died: let out slowly, or the legs would jump */
  private sink = 0;
  private look = 0;
  /** when it last came to rest */
  lay = -9;
  /** the box round it */
  readonly box = new Float32Array(6);
  private gave = 0;
  /** joints that touch something, in the last step */
  touching = 0;
  /** strength of the muscles: seconds until they give way, per side */
  private hold = [0, 0, 0];
  private solids: SolidSet | null;
  asleep = false;
  /** simulated with half the effort (far away, or too many at once) */
  cheap = false;
  /** middle of the body, and how far its farthest joint is from there */
  cx = 0; cy = 0; cz = 0; reach = 1.2;
  /** seconds since it died */
  age = 0;

  /**
   * `pose` in model space, placed in the world by position, yaw and scale. `v`: speed of the whole body (m/s), `vm`: of each joint within
   * the pose (model axes, or null), `hold`: how long the muscles resist, `k`: lightness (1 a normal body, 0.4 a giant).
   */
  constructor(private rig: RigDef, pose: Pose, x: number, y: number, z: number, yaw: number, readonly s: number, vx: number, vz: number, vm: Float32Array | null, blows: Blow[], hold: number, private light: number, rnd: number, solids: SolidSet | null) {
    this.solids = solids;
    const c = Math.cos(yaw), sn = Math.sin(yaw), { p, o } = this;
    this.hold[0] = hold * (0.55 + 0.9 * ((rnd * 7.13) % 1)); this.hold[1] = hold * (0.55 + 0.9 * ((rnd * 3.71) % 1)); this.hold[2] = hold;
    const a1 = rnd * 6.283, tip = 0.45 * s;
    solids?.cover(x, y + 0.9 * s, z, 1.5 * s + 0.4);
    let sink = 0;
    for (let i = 0; i < N; i++) {
      let mx: number, my: number, mz: number, wx = 0, wy = 0, wz = 0;
      if (J[i] >= 0) { const b = J[i] * 3; mx = pose.P[b]; my = pose.P[b + 1]; mz = pose.P[b + 2]; if (vm) { wx = vm[b]; wy = vm[b + 1]; wz = vm[b + 2]; } }
      else { // crown of the head
        const h = B.Head, d = pose.D, w = d[h * 4 + 3], qx = d[h * 4], qy = d[h * 4 + 1], qz = d[h * 4 + 2];
        const ux = 2 * (qx * qy - w * qz), uy = 1 - 2 * (qx * qx + qz * qz), uz = 2 * (qy * qz + w * qx);
        mx = pose.P[h * 3] + ux * 0.17; my = pose.P[h * 3 + 1] + uy * 0.17; mz = pose.P[h * 3 + 2] + uz * 0.17;
        if (vm) { wx = vm[h * 3]; wy = vm[h * 3 + 1]; wz = vm[h * 3 + 2]; }
      }
      mx *= s; my *= s; mz *= s;
      const i3 = i * 3;
      let px = x + mx * c + mz * sn, py = y + my, pz = z - mx * sn + mz * c;
      if (solids) { // an arm that stood in a wall starts on this side of it
        TQ[0] = px; TQ[1] = py; TQ[2] = pz; TQ[3] = DOLL_R[i] * s; TQ[4] = x; TQ[5] = Math.max(py, y + 0.1); TQ[6] = z;
        const n = solids.touch();
        for (let k = 0; k < n; k++) if (CN[k * 4 + 1] > 0.7 && CN[k * 4 + 3] < 0.16) sink = Math.max(sink, CN[k * 4 + 3]); else { px += CN[k * 4] * CN[k * 4 + 3]; py += CN[k * 4 + 1] * CN[k * 4 + 3]; pz += CN[k * 4 + 2] * CN[k * 4 + 3]; }
      }
      p[i3] = px; p[i3 + 1] = py; p[i3 + 2] = pz;
      // nobody drops straight down
      const up = i <= P.rh || i === P.top || i === P.belly ? tip * Math.min(1, my / 1.2) : 0;
      let ux = vx + (wx * c + wz * sn) * s + Math.sin(a1) * up, uy = wy * s, uz = vz + (-wx * sn + wz * c) * s + Math.cos(a1) * up;
      for (const b of blows) {
        const d2 = (px - b.x) ** 2 + (py - b.y) ** 2 + (pz - b.z) ** 2, f = (b.v * Math.exp(-d2 / (b.r * b.r)) + b.all * (0.45 + 0.7 * Math.min(1, my / 1.3))) * light; // the feet hold on
        ux += b.dx * f; uy += b.dy * f; uz += b.dz * f;
        if (b.twist) { const r = b.twist * light; ux += (pz - z) * r; uz -= (px - x) * r; }
      }
      o[i3] = px - ux * H; o[i3 + 1] = py - uy * H; o[i3 + 2] = pz - uz * H;
    }
    this.sink = sink;
    // sticks keep the skeleton's own lengths, not the animated distances
    const bind = (i: number, a: number): number => (J[i] >= 0 ? rig.J[J[i] * 3 + a] : rig.J[B.Head * 3 + a] + (a === 1 ? 0.17 : 0)) * s;
    const dist = (a: number, b: number): number => hyp(bind(a, 0) - bind(b, 0), bind(a, 1) - bind(b, 1), bind(a, 2) - bind(b, 2));
    LINKS.forEach(([a, b], i) => { this.rest[i] = dist(a, b); });
    RANGE.forEach(([a, b, k, m], i) => { const d = dist(a, b); this.lo[i] = d * k; this.hi[i] = d * m; });
    SPRAWL.forEach(([a, b, k2], i) => { this.wide[i] = dist(a, b) * k2 * (1 - 0.3 * ((rnd * 37.7 + i * 0.37) % 1) ** 2); }); // one knee drawn up, one arm under: each a little differently
    TONE.forEach(([a, b], i) => { this.tone[i] = hyp(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]); });
    // the frames of pelvis, chest and head in the bind pose, inverted
    const fr = (k: number, up0: number, up1: number, l: number, r: number): void => {
      qframe(this.frames, k * 4, bind(up1, 0) - bind(up0, 0), bind(up1, 1) - bind(up0, 1), bind(up1, 2) - bind(up0, 2), bind(l, 0) - bind(r, 0), bind(l, 1) - bind(r, 1), bind(l, 2) - bind(r, 2));
      for (let e = 0; e < 3; e++) this.frames[k * 4 + e] *= -1;
    };
    fr(0, P.hips, P.belly, P.lu, P.ru); fr(1, P.belly, P.chest, P.la, P.ra); fr(2, P.head, P.top, P.la, P.ra);
    // each limb remembers which way it bends
    rig.limb.forEach((l, i) => {
      const a = l.a * 3, b = l.b * 3, e = l.c * 3, Q = pose.P;
      let hx = (Q[b + 1] - Q[a + 1]) * (Q[e + 2] - Q[b + 2]) - (Q[b + 2] - Q[a + 2]) * (Q[e + 1] - Q[b + 1]);
      let hy = (Q[b + 2] - Q[a + 2]) * (Q[e] - Q[b]) - (Q[b] - Q[a]) * (Q[e + 2] - Q[b + 2]);
      let hz = (Q[b] - Q[a]) * (Q[e + 1] - Q[b + 1]) - (Q[b + 1] - Q[a + 1]) * (Q[e] - Q[b]);
      const n = hyp(hx, hy, hz) || 1; hx /= n; hy /= n; hz /= n;
      this.bend[i * 3] = hx * c + hz * sn; this.bend[i * 3 + 1] = hy; this.bend[i * 3 + 2] = -hx * sn + hz * c;
    });
    this.middle();
  }

  private middle(): void {
    const p = this.p;
    this.cx = p[P.belly * 3]; this.cy = p[P.belly * 3 + 1]; this.cz = p[P.belly * 3 + 2];
    let r = 0;
    const b = this.box; b[0] = b[1] = b[2] = 1e9; b[3] = b[4] = b[5] = -1e9;
    for (let i = 0; i < N * 3; i += 3) for (let e = 0; e < 3; e++) { const v = p[i + e]; if (v < b[e]) b[e] = v; if (v > b[e + 3]) b[e + 3] = v; }
    for (let i = 0; i < N; i++) { const d = (p[i * 3] - this.cx) ** 2 + (p[i * 3 + 1] - this.cy) ** 2 + (p[i * 3 + 2] - this.cz) ** 2; if (d > r) r = d; }
    this.reach = Math.sqrt(r);
  }

  /** Advance by dt; `meet` is called once per step, before the sticks are tightened (other bodies, feet). */
  step(dt: number, meet?: (d: Ragdoll) => void): void {
    this.age += dt;
    if (this.asleep) return;
    this.acc = Math.min(this.acc + dt, 0.07);
    while (this.acc >= H) { this.acc -= H; this.t += H; this.tick(meet); if (this.asleep) break; }
    this.middle();
  }

  private contacts(): void {
    const { p, o, s, cA, cB, cN, cD, cF } = this, S = this.solids!;
    S.cover(this.cx, this.cy, this.cz, this.reach + 0.45);
    let n = 0;
    const m = this.cheap ? N : N + MIDS.length;
    this.touching = 0;
    const sink = this.sink * Math.max(0, 1 - this.t / 0.4);
    for (let i = 0; i < m; i++) {
      let x: number, y: number, z: number, ox: number, oy: number, oz: number, r: number, a = i, b = -1;
      if (i < N) { const k = i * 3; x = p[k]; y = p[k + 1]; z = p[k + 2]; ox = o[k]; oy = o[k + 1]; oz = o[k + 2]; r = DOLL_R[i] * s; }
      else {
        const q = MIDS[i - N], u = q[0] * 3, v = q[1] * 3; a = q[0]; b = q[1]; r = q[2] * s;
        x = (p[u] + p[v]) / 2; y = (p[u + 1] + p[v + 1]) / 2; z = (p[u + 2] + p[v + 2]) / 2; ox = (o[u] + o[v]) / 2; oy = (o[u + 1] + o[v + 1]) / 2; oz = (o[u + 2] + o[v + 2]) / 2;
      }
      TQ[0] = x; TQ[1] = y; TQ[2] = z; TQ[3] = r; TQ[4] = ox; TQ[5] = oy; TQ[6] = oz;
      const k = S.touch();
      if (k && i < N) this.touching++;
      for (let j = 0; j < k && n < MAXC; j++, n++) {
        const nx = CN[j * 4], ny = CN[j * 4 + 1], nz = CN[j * 4 + 2];
        cA[n] = a * 3; cB[n] = b < 0 ? -1 : b * 3; cN[n * 3] = nx; cN[n * 3 + 1] = ny; cN[n * 3 + 2] = nz;
        cD[n] = nx * x + ny * y + nz * z + CN[j * 4 + 3] - (ny > 0.7 ? sink : 0);
        cF[n] = isStair(CTAG[j]) ? 0.95 : 0.68;
      }
    }
    this.nc = n;
  }

  private tick(meet?: (d: Ragdoll) => void): void {
    const { p, o, rest, lo, hi, wide } = this, t = this.t;
    const down = this.touching > 5;
    const open = down && t > 0.45 && t < 2.4 ? Math.min(1, (t - 0.45) / 0.5) * 0.08 : 0;
    const damp = !down || t < 1.1 ? 0.997 : t < 2 ? 0.965 : t < 3 ? 0.93 : 0.87;
    let motion = 0;
    for (let i = 0; i < N * 3; i += 3) {
      const vx = (p[i] - o[i]) * damp, vy = (p[i + 1] - o[i + 1]) * 0.998, vz = (p[i + 2] - o[i + 2]) * damp;
      motion += vx * vx + vy * vy + vz * vz;
      o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
      p[i] += vx; p[i + 1] += vy - G; p[i + 2] += vz;
    }
    // what it touches is looked up again every step while it is fast, else every third (the planes hold in between)
    const quick = motion > N * 2.8e-4; // 1.5 m/s
    if (--this.look <= 0 || quick) {
      this.look = this.cheap ? 2 : 3;
      if (this.solids) this.contacts(); else this.nc = 0;
      meet?.(this);
    }
    if (this.gave < 3 && t < 1) this.buckle();
    const { nc, cA, cB, cN, cD, cF } = this, its = this.cheap ? 3 : t < 1.2 || quick ? 5 : 4;
    cL.fill(0, 0, nc);
    for (let it = 0; it < its; it++) {
      for (let l = 0; l < nl; l++) {
        const a = LA[l], b = LB[l], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - rest[l]) / d, u = f * LKA[l], v = f * LKB[l];
        p[a] += dx * u; p[a + 1] += dy * u; p[a + 2] += dz * u; p[b] -= dx * v; p[b + 1] -= dy * v; p[b + 2] -= dz * v;
      }
      for (let l = 0; l < nr; l++) {
        const a = RA[l], b = RB[l], dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d2 = dx * dx + dy * dy + dz * dz, h = hi[l], w = lo[l];
        if (d2 >= w * w && d2 <= h * h) continue;
        const d = Math.sqrt(d2) || 1e-6, f = ((d - (d < w ? w : h)) / d) * 0.4;
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
      }
      if (it & 1) this.joints();
      // muscles hold for a moment, then the knees give way one after the other
      if (t < 0.9) for (let l = 0; l < TONE.length; l++) {
        const H0 = this.hold[TONE[l][2]];
        if (t >= H0) continue;
        const a = TONE[l][0] * 3, b = TONE[l][1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        if (d >= this.tone[l]) continue;
        const q = 1 - t / H0, f = ((d - this.tone[l]) / d) * 0.34 * q * (2 - q);
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
      }
      if (open > 0) for (let l = 0; l < SPRAWL.length; l++) {
        const a = SPRAWL[l][0] * 3, b = SPRAWL[l][1] * 3;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        if (d >= wide[l]) continue;
        const f = ((d - wide[l]) / d) * open;
        p[a] += dx * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 2] -= dz * f;
        o[a] += dx * f * 0.85; o[a + 2] += dz * f * 0.85; o[b] -= dx * f * 0.85; o[b + 2] -= dz * f * 0.85; // moved, not thrown
      }
      for (let c = 0; c < nc; c++) {
        const a = cA[c], b = cB[c], k = c * 3, nx = cN[k], ny = cN[k + 1], nz = cN[k + 2];
        if (b < 0) {
          const g = cD[c] - (nx * p[a] + ny * p[a + 1] + nz * p[a + 2]);
          if (g <= 0) continue;
          p[a] += nx * g; p[a + 1] += ny * g; p[a + 2] += nz * g; cL[c] += g;
        } else {
          const g = cD[c] - 0.5 * (nx * (p[a] + p[b]) + ny * (p[a + 1] + p[b + 1]) + nz * (p[a + 2] + p[b + 2]));
          if (g <= 0) continue;
          p[a] += nx * g; p[a + 1] += ny * g; p[a + 2] += nz * g; p[b] += nx * g; p[b + 1] += ny * g; p[b + 2] += nz * g; cL[c] += g;
        }
      }
    }
    // what touched something: no bounce to speak of, and grip in proportion to how hard it was pressed on
    for (let c = 0; c < nc; c++) {
      if (cL[c] <= 0) continue;
      const k = c * 3, nx = cN[k], ny = cN[k + 1], nz = cN[k + 2];
      for (let e = 0; e < 2; e++) {
        const a = e ? cB[c] : cA[c];
        if (a < 0) continue;
        let vx = p[a] - o[a], vy = p[a + 1] - o[a + 1], vz = p[a + 2] - o[a + 2];
        const vn = vx * nx + vy * ny + vz * nz;
        vx -= nx * vn; vy -= ny * vn; vz -= nz * vn;
        const vt = Math.sqrt(vx * vx + vy * vy + vz * vz), g = Math.min(1, (cF[c] * cL[c]) / (vt || 1e-9));
        o[a] += vx * g; o[a + 1] += vy * g; o[a + 2] += vz * g;
        if (vn > 0) { const q = vn - Math.min(vn, cL[c] * 0.12); o[a] += nx * q; o[a + 1] += ny * q; o[a + 2] += nz * q; }
      }
    }
    motion /= N;
    // below about 5 cm/s for a third of a second: it lies (the longer it takes, the less it must be quiet: a limb caught between two things trembles)
    this.still = motion < 3.2e-7 * (t < 2 ? 1 : t < 2.8 ? 8 : t < 3.4 ? 34 : 90) && this.touching > 2 ? this.still + H : 0;
    if (this.still > (t < 2 ? 0.33 : 0.2) || (t > 6 && motion < 1e-5) || t > 12) { this.asleep = true; this.lay = this.age; o.set(p); }
    if (p[1] < -30) this.asleep = true;
  }

  /** When the muscles of a leg let go, its knee goes forward (a straight leg would stand like a post). */
  private buckle(): void {
    const { p, o } = this, hp = P.hips * 3, be = P.belly * 3, l = P.lu * 3, r = P.ru * 3;
    for (let e = 0; e < 2; e++) {
      if (this.gave & (1 << e) || this.t < this.hold[e]) continue;
      this.gave |= 1 << e;
      const k = (e ? P.rl : P.ll) * 3, Lx = p[l] - p[r], Ly = p[l + 1] - p[r + 1], Lz = p[l + 2] - p[r + 2], Ux = p[be] - p[hp], Uy = p[be + 1] - p[hp + 1], Uz = p[be + 2] - p[hp + 2];
      const Fx = Ly * Uz - Lz * Uy, Fy = Lz * Ux - Lx * Uz, Fz = Lx * Uy - Ly * Ux, v = (1.5 * H) / (hyp(Fx, Fy, Fz) || 1);
      o[k] -= Fx * v; o[k + 1] -= Fy * v; o[k + 2] -= Fz * v;
    }
  }

  /** Knees bend backwards only, thighs do not go far behind the back, left and right do not pass through each other, nor arms through the trunk. */
  private joints(): void {
    const { p, s } = this, hp = P.hips * 3, be = P.belly * 3, ch = P.chest * 3, l = P.lu * 3, r = P.ru * 3;
    const Lx = p[l] - p[r], Ly = p[l + 1] - p[r + 1], Lz = p[l + 2] - p[r + 2], Ux = p[be] - p[hp], Uy = p[be + 1] - p[hp + 1], Uz = p[be + 2] - p[hp + 2];
    let Fx = Ly * Uz - Lz * Uy, Fy = Lz * Ux - Lx * Uz, Fz = Lx * Uy - Ly * Ux;
    const fl = 1 / (Math.sqrt(Fx * Fx + Fy * Fy + Fz * Fz) || 1); Fx *= fl; Fy *= fl; Fz *= fl;
    for (let e = 0; e < 2; e++) {
      const h = (e ? P.ru : P.lu) * 3, k = h + 3, a = h + 6;
      const dx = p[a] - p[h], dy = p[a + 1] - p[h + 1], dz = p[a + 2] - p[h + 2];
      let gx = dy * Lz - dz * Ly, gy = dz * Lx - dx * Lz, gz = dx * Ly - dy * Lx;
      const gl = Math.sqrt(gx * gx + gy * gy + gz * gz);
      const tx = p[k] - p[h], ty = p[k + 1] - p[h + 1], tz = p[k + 2] - p[h + 2];
      if (gl > 1e-4) {
        gx /= gl; gy /= gl; gz /= gl;
        const q = 0.012 * s - (tx * gx + ty * gy + tz * gz);
        if (q > 0) { const u = q * 0.5, v = q * 0.25; p[k] += gx * u; p[k + 1] += gy * u; p[k + 2] += gz * u; p[h] -= gx * v; p[h + 1] -= gy * v; p[h + 2] -= gz * v; p[a] -= gx * v; p[a + 1] -= gy * v; p[a + 2] -= gz * v; }
      }
      const q = -0.17 * s - (tx * Fx + ty * Fy + tz * Fz);
      if (q > 0) { const u = q * 0.5; p[k] += Fx * u; p[k + 1] += Fy * u; p[k + 2] += Fz * u; p[h] -= Fx * u * 0.5; p[h + 1] -= Fy * u * 0.5; p[h + 2] -= Fz * u * 0.5; }
    }
    for (const q of SIDES) {
      const a = q[0] * 3, b = q[1] * 3, m = q[2] * s, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= m * m) continue;
      const d = Math.sqrt(d2) || 1e-5, f = ((d - m) / d) * 0.5;
      p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
    }
    const sx = p[ch] - p[hp], sy = p[ch + 1] - p[hp + 1], sz = p[ch + 2] - p[hp + 2], sl = 1 / (sx * sx + sy * sy + sz * sz || 1);
    for (const i of ARMS) {
      const a = i * 3, m = (i === P.lf || i === P.rf ? 0.17 : 0.15) * s;
      let u = ((p[a] - p[hp]) * sx + (p[a + 1] - p[hp + 1]) * sy + (p[a + 2] - p[hp + 2]) * sz) * sl; u = u < 0 ? 0 : u > 1 ? 1 : u;
      let dx = p[a] - p[hp] - sx * u, dy = p[a + 1] - p[hp + 1] - sy * u, dz = p[a + 2] - p[hp + 2] - sz * u;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= m * m) continue;
      const d = Math.sqrt(d2) || 1e-5, f = (m - d) / d; dx *= f; dy *= f; dz *= f;
      p[a] += dx * 0.8; p[a + 1] += dy * 0.8; p[a + 2] += dz * 0.8;
      p[hp] -= dx * 0.1; p[hp + 1] -= dy * 0.1; p[hp + 2] -= dz * 0.1; p[ch] -= dx * 0.1; p[ch + 1] -= dy * 0.1; p[ch + 2] -= dz * 0.1;
    }
  }

  wake(): void { if (!this.asleep) return; this.asleep = false; this.still = 0; this.acc = 0; this.t = Math.max(1, Math.min(this.t, 2.5)); }

  /** A push on a body that lies (or flies) there. */
  blow(b: Blow): void {
    const { p, o } = this;
    this.wake();
    this.t = Math.min(this.t, 1);
    for (let i = 0; i < N * 3; i += 3) {
      const d2 = (p[i] - b.x) ** 2 + (p[i + 1] - b.y) ** 2 + (p[i + 2] - b.z) ** 2, f = (b.v * Math.exp(-d2 / (b.r * b.r)) + b.all) * this.light * H;
      o[i] -= b.dx * f; o[i + 1] -= b.dy * f; o[i + 2] -= b.dz * f;
    }
  }

  /** A blast at (x, y, z): every joint is thrown away from it by itself. */
  blast(x: number, y: number, z: number, v: number, R: number): void {
    const { p, o } = this;
    this.wake();
    this.t = 0.3;
    for (let i = 0; i < N * 3; i += 3) {
      const dx = p[i] - x, dy = p[i + 1] - y + 0.35, dz = p[i + 2] - z, d = hyp(dx, dy, dz) || 1, k = Math.max(0, 1 - d / R), f = (v * k * k * this.light * H) / d;
      o[i] -= dx * f; o[i + 1] -= dy * f + v * 0.16 * k * k * this.light * H; o[i + 2] -= dz * f;
    }
  }

  /** Move one joint by (dx, dy, dz) without throwing it (something walks over the body). */
  nudge(i: number, dx: number, dy: number, dz: number, throwK = 0.3): void {
    const a = i * 3, { p, o } = this, k = 1 - throwK;
    p[a] += dx; p[a + 1] += dy; p[a + 2] += dz; o[a] += dx * k; o[a + 1] += dy * k; o[a + 2] += dz * k;
  }

  /** mean speed (m/s) */
  get speed(): number {
    if (this.asleep) return 0;
    const { p, o } = this; let m = 0;
    for (let i = 0; i < N * 3; i++) m += (p[i] - o[i]) ** 2;
    return Math.sqrt(m / N) * HZ;
  }

  /** Turn the points into bone rotations and joint positions (world axes; positions divided by the body's scale, relative to (x, y, z)). */
  write(pose: Pose, x: number, y: number, z: number, yaw = 0): void {
    const { p, rig, s } = this, { D, P: Q } = pose, k = 1 / s;
    if (this.first) { // how the pose it died in differs from what the sticks say: fades away over the next moments
      this.off = new Float32Array(NCORE * 4);
      _q[16] = 0; _q[17] = Math.sin(yaw / 2); _q[18] = 0; _q[19] = Math.cos(yaw / 2);
      for (let i = 0; i < NCORE; i++) qmul(this.off, i * 4, _q, 16, D, i * 4);
    }
    const frame = (o: number, f: number, up0: number, up1: number, l: number, r: number): void => { // model axes from an up line and a right-to-left line
      for (let c = 0; c < 3; c++) { QF[c] = p[up1 * 3 + c] - p[up0 * 3 + c]; QF[3 + c] = p[l * 3 + c] - p[r * 3 + c]; }
      qframeQ(_q, 0);
      qmul(D, o * 4, _q, 0, this.frames, f * 4);
      qnorm(D, o * 4);
    };
    frame(B.Hips, 0, P.hips, P.belly, P.lu, P.ru);
    frame(B.Spine2, 1, P.belly, P.chest, P.la, P.ra);
    // the spine in between shares bend and twist
    const h = B.Hips * 4, t = B.Spine2 * 4, sg = D[h] * D[t] + D[h + 1] * D[t + 1] + D[h + 2] * D[t + 2] + D[h + 3] * D[t + 3] < 0 ? -1 : 1;
    for (let c = 0; c < 4; c++) { D[B.Spine * 4 + c] = D[h + c] * 0.66 + D[t + c] * 0.34 * sg; D[B.Spine1 * 4 + c] = D[h + c] * 0.33 + D[t + c] * 0.67 * sg; }
    qnorm(D, B.Spine * 4); qnorm(D, B.Spine1 * 4);
    frame(B.Head, 2, P.head, P.top, P.la, P.ra);
    for (let c = 0; c < 4; c++) D[B.Neck * 4 + c] = D[B.Head * 4 + c];
    qblend(D, B.Neck * 4, D, t, 0.5);
    // limbs
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = LIMBS[i], l = rig.limb[i];
      const a3 = a * 3, b3 = b * 3, c3 = c * 3, ux = p[b3] - p[a3], uy = p[b3 + 1] - p[a3 + 1], uz = p[b3 + 2] - p[a3 + 2], fx = p[c3] - p[b3], fy = p[c3 + 1] - p[b3 + 1], fz = p[c3 + 2] - p[b3 + 2];
      let hx = uy * fz - uz * fy, hy = uz * fx - ux * fz, hz = ux * fy - uy * fx;
      const n = hyp(hx, hy, hz), sharp = n / (l.lu * l.lf * s * s);
      const m = this.bend, j = i * 3;
      if (n > 1e-6) { hx /= n; hy /= n; hz /= n; if (hx * m[j] + hy * m[j + 1] + hz * m[j + 2] < 0) { hx = -hx; hy = -hy; hz = -hz; } }
      const w = Math.min(0.25, sharp * 0.4); // the bending plane turns slowly while the limb is nearly straight
      m[j] += (hx - m[j]) * w; m[j + 1] += (hy - m[j + 1]) * w; m[j + 2] += (hz - m[j + 2]) * w;
      QF[0] = ux; QF[1] = uy; QF[2] = uz; QF[3] = m[j]; QF[4] = m[j + 1]; QF[5] = m[j + 2];
      qframeQ(_q, 0);
      qmul(D, l.a * 4, _q, 0, l.q0, 0);
      QF[0] = fx; QF[1] = fy; QF[2] = fz; QF[3] = m[j]; QF[4] = m[j + 1]; QF[5] = m[j + 2];
      qframeQ(_q, 0);
      qmul(D, l.b * 4, _q, 0, l.q0, 4);
      for (let e = 0; e < 4; e++) D[l.c * 4 + e] = D[l.b * 4 + e];
      if (i >= 2) { // the foot points at its toe
        const q = i === 2 ? P.lo : P.ro, O = rig.O, tb = (l.c + 1) * 3;
        for (let e = 0; e < 3; e++) { QF[e] = p[q * 3 + e] - p[c3 + e]; QF[3 + e] = m[j + e]; }
        qframeQ(_q, 0);
        // the same frame in the bind pose: toe direction and the knee's axis
        const q0 = l.q0; // inverted frame of the shin: its second axis is the knee's
        const hx0 = 2 * (-q0[4] * -q0[5] - q0[7] * -q0[6]), hy0 = 1 - 2 * (q0[4] * q0[4] + q0[6] * q0[6]), hz0 = 2 * (-q0[5] * -q0[6] + q0[7] * -q0[4]);
        QF[0] = O[tb]; QF[1] = O[tb + 1]; QF[2] = O[tb + 2]; QF[3] = hx0; QF[4] = hy0; QF[5] = hz0;
        qframeQ(_q, 4);
        _q[4] *= -1; _q[5] *= -1; _q[6] *= -1;
        qmul(D, l.c * 4, _q, 0, _q, 4);
        for (let e = 0; e < 4; e++) D[(l.c + 1) * 4 + e] = D[l.c * 4 + e];
      }
    }
    for (let e = 0; e < 4; e++) { D[B.LShoulder * 4 + e] = D[t + e]; D[B.RShoulder * 4 + e] = D[t + e]; }
    // jaw hangs open
    _q[8] = Math.sin(0.16); _q[9] = _q[10] = 0; _q[11] = Math.cos(0.16);
    qmul(D, B.Jaw * 4, D, B.Head * 4, _q, 8);
    if (this.off) {
      const f = this.off;
      if (this.first) { for (let i = 0; i < NCORE; i++) { qmulInv(_q, 12, D, i * 4, f, i * 4); for (let e = 0; e < 4; e++) f[i * 4 + e] = _q[12 + e]; } this.first = false; }
      const w = 1 - this.age / 0.4;
      if (w <= 0) this.off = null;
      else for (let i = 0; i < NCORE; i++) {
        _q[16] = _q[17] = _q[18] = 0; _q[19] = 1;
        qblend(_q, 16, f, i * 4, w * w * (3 - 2 * w));
        qmul(_q, 12, D, i * 4, _q, 16);
        for (let e = 0; e < 4; e++) D[i * 4 + e] = _q[12 + e];
      }
    }
    // positions: the hips where they are, the rest from their parents
    Q[0] = (p[P.hips * 3] - x) * k; Q[1] = (p[P.hips * 3 + 1] - y) * k; Q[2] = (p[P.hips * 3 + 2] - z) * k;
    const last = rig.n > NCORE ? rig.n : NCORE;
    for (let i = 1; i < last; i++) {
      const par = PARENT[i];
      if (i >= NCORE) qmul(D, i * 4, D, par * 4, pose.L, i * 4); // fingers follow the hands
      const O = rig.O, q = par * 4, ox = O[i * 3], oy = O[i * 3 + 1], oz = O[i * 3 + 2];
      const qx = D[q], qy = D[q + 1], qz = D[q + 2], qw = D[q + 3];
      const tx = 2 * (qy * oz - qz * oy), ty = 2 * (qz * ox - qx * oz), tz = 2 * (qx * oy - qy * ox);
      Q[i * 3] = Q[par * 3] + ox + qw * tx + qy * tz - qz * ty;
      Q[i * 3 + 1] = Q[par * 3 + 1] + oy + qw * ty + qz * tx - qx * tz;
      Q[i * 3 + 2] = Q[par * 3 + 2] + oz + qw * tz + qx * ty - qy * tx;
    }
  }
}
