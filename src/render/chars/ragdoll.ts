import { B, PARENT, NCORE, qframe, qmul, qmulInv, qnorm, type Pose, type RigDef } from './rig';

/** Height of the floor under a point (the campus collision world). */
export type Ground = (x: number, z: number, y: number) => number;

// the joints that are simulated; everything else follows them
const J = [B.Hips, B.Spine2, B.Head, B.LArm, B.LFore, B.LHand, B.RArm, B.RFore, B.RHand, B.LUpLeg, B.LLeg, B.LFoot, B.RUpLeg, B.RLeg, B.RFoot];
const N = J.length + 1; // + the top of the head
const P = { hips: 0, chest: 1, head: 2, la: 3, lf: 4, lh: 5, ra: 6, rf: 7, rh: 8, lu: 9, ll: 10, lt: 11, ru: 12, rl: 13, rt: 14, top: 15 };
/** thickness: how far the joint stays above the floor */
const R = [0.13, 0.13, 0.09, 0.09, 0.05, 0.035, 0.09, 0.05, 0.035, 0.11, 0.07, 0.055, 0.11, 0.07, 0.055, 0.09];
const LINKS: [number, number, number][] = [
  [P.hips, P.chest, 1], [P.chest, P.head, 1], [P.head, P.top, 1], [P.chest, P.la, 1], [P.chest, P.ra, 1], [P.la, P.ra, 1], [P.hips, P.lu, 1], [P.hips, P.ru, 1], [P.lu, P.ru, 1],
  [P.chest, P.lu, 0.6], [P.chest, P.ru, 0.6], [P.la, P.lu, 0.5], [P.ra, P.ru, 0.5], [P.la, P.ru, 0.35], [P.ra, P.lu, 0.35], [P.la, P.head, 0.6], [P.ra, P.head, 0.6], [P.chest, P.top, 0.5], [P.la, P.top, 0.25], [P.ra, P.top, 0.25],
  [P.la, P.lf, 1], [P.lf, P.lh, 1], [P.ra, P.rf, 1], [P.rf, P.rh, 1], [P.lu, P.ll, 1], [P.ll, P.lt, 1], [P.ru, P.rl, 1], [P.rl, P.rt, 1],
];
/** pairs that may not come closer than a share of their standing distance (folding limits) */
const APART: [number, number, number][] = [[P.lu, P.lt, 0.42], [P.ru, P.rt, 0.42], [P.la, P.lh, 0.3], [P.ra, P.rh, 0.3], [P.ll, P.chest, 0.55], [P.rl, P.chest, 0.55]];
/** a body does not stay folded where it crumpled: on the ground these pairs slide apart along the floor to about this share */
const SPRAWL: [number, number, number][] = [[P.lt, P.chest, 0.94], [P.rt, P.chest, 0.94], [P.ll, P.chest, 0.93], [P.rl, P.chest, 0.93], [P.lt, P.hips, 0.9], [P.rt, P.hips, 0.9], [P.la, P.lh, 0.8], [P.ra, P.rh, 0.8], [P.lt, P.rt, 1.6], [P.head, P.hips, 0.97]];
const _q = new Float32Array(24);

/**
 * A falling body: sixteen points held together by sticks (Verlet), started from the pose and speed the character died
 * with. It settles in about a second and a half and is then left alone.
 */
export class Ragdoll {
  private p = new Float32Array(N * 3);
  private o = new Float32Array(N * 3);
  private rest = new Float32Array(LINKS.length);
  private min = new Float32Array(APART.length);
  private wide = new Float32Array(SPRAWL.length);
  private floor = new Float32Array(N);
  private t = 0;
  private acc = 0;
  private bend = new Float32Array(12); // last good bending normals of the four limbs
  asleep = false;

  /**
   * `pose` in model space, placed in the world by position, yaw and scale. Velocity in m/s, impulse direction (dx, dz)
   * with strength k at the hit height.
   */
  constructor(private rig: RigDef, pose: Pose, x: number, y: number, z: number, yaw: number, private s: number, vx: number, vz: number, dx: number, dz: number, k: number, high: boolean, rnd: number, private ground: Ground) {
    const c = Math.cos(yaw), sn = Math.sin(yaw), { p, o } = this, dt = 1 / 90;
    for (let i = 0; i < N; i++) {
      let mx: number, my: number, mz: number;
      if (i < J.length) { const b = J[i] * 3; mx = pose.P[b]; my = pose.P[b + 1]; mz = pose.P[b + 2]; }
      else { // crown of the head
        const h = B.Head;
        const d = pose.D, w = d[h * 4 + 3], qx = d[h * 4], qy = d[h * 4 + 1], qz = d[h * 4 + 2];
        const ux = 2 * (qx * qy - w * qz), uy = 1 - 2 * (qx * qx + qz * qz), uz = 2 * (qy * qz + w * qx);
        mx = pose.P[h * 3] + ux * 0.17; my = pose.P[h * 3 + 1] + uy * 0.17; mz = pose.P[h * 3 + 2] + uz * 0.17;
      }
      mx *= s; my *= s; mz *= s;
      p[i * 3] = x + mx * c + mz * sn; p[i * 3 + 1] = y + my; p[i * 3 + 2] = z - mx * sn + mz * c;
      // the blow lands on the upper body (or the head) and the legs lag behind
      const lvl = high ? (i === P.head || i === P.top ? 1.5 : i === P.chest || i === P.la || i === P.ra ? 0.9 : 0.35) : i <= P.rh ? 1 : 0.4;
      const j = (((i * 7919 + rnd * 104729) % 97) / 97 - 0.5) * 0.5;
      const imp = k * lvl * (1 + j), tip = i <= P.rh || i === P.top ? 0.55 * s : 0; // nobody drops straight down
      o[i * 3] = p[i * 3] - (vx * 0.9 + dx * imp + Math.sin(rnd * 6.283) * tip) * dt;
      o[i * 3 + 1] = p[i * 3 + 1] - (k > 5 ? k * 0.35 * lvl : -0.2) * dt;
      o[i * 3 + 2] = p[i * 3 + 2] - (vz * 0.9 + dz * imp + Math.cos(rnd * 6.283) * tip) * dt;
      this.floor[i] = y;
    }
    // sticks keep the skeleton's own lengths, not the animated distances
    const bind = (i: number, a: number): number => (i < J.length ? rig.J[J[i] * 3 + a] : rig.J[B.Head * 3 + a] + (a === 1 ? 0.17 : 0)) * s;
    const dist = (a: number, b: number): number => Math.hypot(bind(a, 0) - bind(b, 0), bind(a, 1) - bind(b, 1), bind(a, 2) - bind(b, 2));
    LINKS.forEach(([a, b], i) => { this.rest[i] = dist(a, b); });
    APART.forEach(([a, b, k2], i) => { this.min[i] = dist(a, b) * k2; });
    SPRAWL.forEach(([a, b, k2], i) => { this.wide[i] = dist(a, b) * k2 * (1 - 0.3 * ((rnd * 37.7 + i * 0.37) % 1) ** 2); }); // one knee drawn up, one arm under: each a little differently
    // each limb remembers which way it bends
    rig.limb.forEach((l, i) => {
      const a = l.a * 3, b = l.b * 3, e = l.c * 3, Q = pose.P;
      let hx = (Q[b + 1] - Q[a + 1]) * (Q[e + 2] - Q[b + 2]) - (Q[b + 2] - Q[a + 2]) * (Q[e + 1] - Q[b + 1]);
      let hy = (Q[b + 2] - Q[a + 2]) * (Q[e] - Q[b]) - (Q[b] - Q[a]) * (Q[e + 2] - Q[b + 2]);
      let hz = (Q[b] - Q[a]) * (Q[e + 1] - Q[b + 1]) - (Q[b + 1] - Q[a + 1]) * (Q[e] - Q[b]);
      const n = Math.hypot(hx, hy, hz) || 1; hx /= n; hy /= n; hz /= n;
      this.bend[i * 3] = hx * c + hz * sn; this.bend[i * 3 + 1] = hy; this.bend[i * 3 + 2] = -hx * sn + hz * c;
    });
    this.probe();
  }

  private probe(): void {
    const { p, floor } = this;
    for (let i = 0; i < N; i++) {
      const g = this.ground(p[i * 3], p[i * 3 + 2], p[i * 3 + 1] + 0.5);
      floor[i] = Number.isFinite(g) ? g : floor[i];
    }
  }

  step(dt: number): void {
    if (this.asleep) return;
    this.acc = Math.min(this.acc + dt, 0.1);
    const h = 1 / 90;
    let n = 0;
    while (this.acc >= h) { this.acc -= h; this.t += h; this.tick(h); if (n++ % 3 === 0) this.probe(); }
    if (this.t > 3) this.asleep = true;
  }

  private tick(h: number): void {
    const { p, o, floor, rest, min, wide } = this, open = Math.min(1, Math.max(0, (this.t - 0.4) / 0.5)) * 0.1 * (this.t > 2.2 ? 0 : 1);
    let motion = 0;
    const damp = this.t > 1.4 ? 0.95 : 0.992;
    for (let i = 0; i < N * 3; i += 3) {
      const vx = (p[i] - o[i]) * damp, vy = (p[i + 1] - o[i + 1]) * 0.996, vz = (p[i + 2] - o[i + 2]) * damp;
      motion += vx * vx + vy * vy + vz * vz;
      o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
      p[i] += vx; p[i + 1] += vy - 9.8 * h * h; p[i + 2] += vz;
    }
    // for the first moments the legs still try to hold the body up: knees buckle instead of the body dropping rigidly
    for (let it = 0; it < 5; it++) {
      for (let l = 0; l < LINKS.length; l++) {
        const a = LINKS[l][0] * 3, b = LINKS[l][1] * 3, k = LINKS[l][2];
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = ((d - rest[l]) / d) * 0.5 * k;
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
      }
      for (let l = 0; l < APART.length; l++) {
        const a = APART[l][0] * 3, b = APART[l][1] * 3;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        if (d >= min[l]) continue;
        const f = ((d - min[l]) / d) * 0.5;
        p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
      }
      if (open > 0) for (let l = 0; l < SPRAWL.length; l++) {
        const a = SPRAWL[l][0] * 3, b = SPRAWL[l][1] * 3;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        if (d >= wide[l]) continue;
        const f = ((d - wide[l]) / d) * open;
        p[a] += dx * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 2] -= dz * f;
        o[a] += dx * f * 0.8; o[a + 2] += dz * f * 0.8; o[b] -= dx * f * 0.8; o[b + 2] -= dz * f * 0.8; // moved, not thrown
      }
      for (let i = 0; i < N; i++) {
        const y = floor[i] + R[i] * this.s;
        if (p[i * 3 + 1] < y) {
          p[i * 3 + 1] = y;
          // friction
          o[i * 3] += (p[i * 3] - o[i * 3]) * 0.22; o[i * 3 + 2] += (p[i * 3 + 2] - o[i * 3 + 2]) * 0.22;
          if (o[i * 3 + 1] < y) o[i * 3 + 1] = y;
        }
      }
    }
    if (this.t > 1.2 && motion < 1.5e-6 * N) this.asleep = true;
  }

  /** Shove a body that is lying there (blasts). */
  kick(dx: number, dz: number, k: number): void {
    for (let i = 0; i < N; i++) { this.o[i * 3] -= dx * k / 90; this.o[i * 3 + 1] -= k * 0.4 / 90; this.o[i * 3 + 2] -= dz * k / 90; }
    this.asleep = false; this.t = 0;
  }

  /** Turn the points into bone rotations and joint positions (world axes; positions divided by the body's scale, relative to (x, y, z)). */
  write(pose: Pose, x: number, y: number, z: number): void {
    const { p, rig, s } = this, { D, P: Q } = pose, k = 1 / s;
    const g = (i: number, a: number): number => p[i * 3 + a];
    const frame = (o: number, up0: number, up1: number, l: number, r: number): void => { // model axes from an up line and a right-to-left line
      const ux = g(up1, 0) - g(up0, 0), uy = g(up1, 1) - g(up0, 1), uz = g(up1, 2) - g(up0, 2);
      const lx = g(l, 0) - g(r, 0), ly = g(l, 1) - g(r, 1), lz = g(l, 2) - g(r, 2);
      // columns: y = up, then x = left made perpendicular; build [y, x', y×x'] and rotate to [x, y, z]
      qframe(_q, 0, ux, uy, uz, lx, ly, lz);
      // the frame [y, x, −z] in the bind pose
      _q[4] = Math.SQRT1_2; _q[5] = Math.SQRT1_2; _q[6] = 0; _q[7] = 0;
      qmul(D, o * 4, _q, 0, _q, 4);
      qnorm(D, o * 4);
    };
    frame(B.Hips, P.hips, P.chest, P.lu, P.ru);
    frame(B.Spine2, P.hips, P.chest, P.la, P.ra);
    for (let c = 0; c < 4; c++) D[B.Spine * 4 + c] = D[B.Hips * 4 + c];
    // the spine in between shares the twist
    const h = B.Hips * 4, t = B.Spine2 * 4, sg = D[h] * D[t] + D[h + 1] * D[t + 1] + D[h + 2] * D[t + 2] + D[h + 3] * D[t + 3] < 0 ? -1 : 1;
    for (let c = 0; c < 4; c++) { D[B.Spine * 4 + c] = D[h + c] * 0.66 + D[t + c] * 0.34 * sg; D[B.Spine1 * 4 + c] = D[h + c] * 0.33 + D[t + c] * 0.67 * sg; }
    qnorm(D, B.Spine * 4); qnorm(D, B.Spine1 * 4);
    frame(B.Head, P.head, P.top, P.la, P.ra);
    for (let c = 0; c < 4; c++) { const e = D[B.Head * 4 + c], q = D[t + c]; D[B.Neck * 4 + c] = e + q; }
    if (D[B.Head * 4] * D[t] + D[B.Head * 4 + 1] * D[t + 1] + D[B.Head * 4 + 2] * D[t + 2] + D[B.Head * 4 + 3] * D[t + 3] < 0) for (let c = 0; c < 4; c++) D[B.Neck * 4 + c] = D[t + c] - D[B.Head * 4 + c];
    qnorm(D, B.Neck * 4);
    // limbs
    const L = [[P.la, P.lf, P.lh], [P.ra, P.rf, P.rh], [P.lu, P.ll, P.lt], [P.ru, P.rl, P.rt]];
    for (let i = 0; i < 4; i++) {
      const [a, b, c] = L[i], l = rig.limb[i];
      const ux = g(b, 0) - g(a, 0), uy = g(b, 1) - g(a, 1), uz = g(b, 2) - g(a, 2), fx = g(c, 0) - g(b, 0), fy = g(c, 1) - g(b, 1), fz = g(c, 2) - g(b, 2);
      let hx = uy * fz - uz * fy, hy = uz * fx - ux * fz, hz = ux * fy - uy * fx;
      const n = Math.hypot(hx, hy, hz), sharp = n / (l.lu * l.lf * s * s);
      const m = this.bend, j = i * 3;
      if (n > 1e-6) { hx /= n; hy /= n; hz /= n; if (hx * m[j] + hy * m[j + 1] + hz * m[j + 2] < 0) { hx = -hx; hy = -hy; hz = -hz; } }
      const w = Math.min(0.25, sharp * 0.4); // the bending plane turns slowly while the limb is nearly straight
      m[j] += (hx - m[j]) * w; m[j + 1] += (hy - m[j + 1]) * w; m[j + 2] += (hz - m[j + 2]) * w;
      qframe(_q, 0, ux, uy, uz, m[j], m[j + 1], m[j + 2]);
      qmul(D, l.a * 4, _q, 0, l.q0, 0);
      qframe(_q, 0, fx, fy, fz, m[j], m[j + 1], m[j + 2]);
      qmul(D, l.b * 4, _q, 0, l.q0, 4);
      for (let e = 0; e < 4; e++) D[l.c * 4 + e] = D[l.b * 4 + e];
      if (i >= 2) { // feet: keep them off the floor plane, toes slightly down
        for (let e = 0; e < 4; e++) { D[(l.c + 1) * 4 + e] = D[l.c * 4 + e]; }
      }
    }
    for (let e = 0; e < 4; e++) { D[B.LShoulder * 4 + e] = D[t + e]; D[B.RShoulder * 4 + e] = D[t + e]; }
    // jaw hangs open
    _q[8] = Math.sin(0.16); _q[9] = _q[10] = 0; _q[11] = Math.cos(0.16);
    qmul(D, B.Jaw * 4, D, B.Head * 4, _q, 8);
    // positions: simulated joints where they are, the rest from their parents
    for (let i = 0; i < NCORE; i++) {
      const par = PARENT[i];
      if (par < 0) continue;
      const O = rig.O, q = par * 4, ox = O[i * 3], oy = O[i * 3 + 1], oz = O[i * 3 + 2];
      const qx = D[q], qy = D[q + 1], qz = D[q + 2], qw = D[q + 3];
      const tx = 2 * (qy * oz - qz * oy), ty = 2 * (qz * ox - qx * oz), tz = 2 * (qx * oy - qy * ox);
      if (i === B.Spine) { Q[0] = (g(P.hips, 0) - x) * k; Q[1] = (g(P.hips, 1) - y) * k; Q[2] = (g(P.hips, 2) - z) * k; }
      Q[i * 3] = Q[par * 3] + ox + qw * tx + qy * tz - qz * ty;
      Q[i * 3 + 1] = Q[par * 3 + 1] + oy + qw * ty + qz * tx - qx * tz;
      Q[i * 3 + 2] = Q[par * 3 + 2] + oz + qw * tz + qx * ty - qy * tx;
    }
    // fingers follow the hands
    if (rig.n > NCORE) for (let i = NCORE; i < rig.n; i++) {
      const par = PARENT[i];
      qmul(D, i * 4, D, par * 4, pose.L, i * 4);
      const O = rig.O, q = par * 4, ox = O[i * 3], oy = O[i * 3 + 1], oz = O[i * 3 + 2];
      const qx = D[q], qy = D[q + 1], qz = D[q + 2], qw = D[q + 3];
      const tx = 2 * (qy * oz - qz * oy), ty = 2 * (qz * ox - qx * oz), tz = 2 * (qx * oy - qy * ox);
      Q[i * 3] = Q[par * 3] + ox + qw * tx + qy * tz - qz * ty;
      Q[i * 3 + 1] = Q[par * 3 + 1] + oy + qw * ty + qz * tx - qx * tz;
      Q[i * 3 + 2] = Q[par * 3 + 2] + oz + qw * tz + qx * ty - qy * tx;
    }
  }
}
void qmulInv;
