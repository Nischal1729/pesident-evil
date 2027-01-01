import { B, type Pose, type RigDef } from './rig';

/** Hip height above the feet when seated on a 45 cm chair, against 0.93 m standing (rig units). */
const DROP = -0.41;

/**
 * Sitting at a desk (seat under the hips, desk top 77 cm high in front) and writing. `heed` 0..1 lifts the head from the
 * paper and turns it by `turn` (radians, + = to the sitter's left); the pen never stops.
 */
export function deskPose(p: Pose, rig: RigDef, t: number, seed: number, heed: number, turn: number, dead: number): void {
  const k = Math.sin(t * 0.9 + seed), slow = Math.sin(t * 0.31 + seed * 2.3), nod = dead * Math.max(0, Math.sin(t * 0.23 + seed * 5)) ** 6;
  const h = heed * heed * (3 - 2 * heed), yaw = Math.max(-1.35, Math.min(1.35, turn)) * h, slump = 0.62 + 0.38 * dead;
  p.grip[0] = 0.2; p.grip[1] = 0.95; // the pen
  p.hip[1] += DROP; p.hip[2] -= 0.06;
  p.turn(B.Hips, 0.06, yaw * 0.06);
  p.turn(B.Spine, (0.2 + 0.015 * k) * slump, yaw * 0.12); p.turn(B.Spine1, (0.2 + 0.1 * nod) * slump * (1 - 0.35 * h), yaw * 0.16, 0.03 * slow); p.turn(B.Spine2, 0.16 * slump * (1 - 0.6 * h), yaw * 0.16);
  p.turn(B.Neck, (0.3 + 0.2 * nod) * (1 - h) * slump - 0.12 * h, yaw * 0.24, 0.05 * slow); p.turn(B.Head, (0.32 + 0.2 * nod) * (1 - h) * slump - 0.14 * h, yaw * 0.26, 0.08 * slow * dead + 0.22 * h * dead * Math.sin(seed * 9));
  if (dead) p.set(B.Jaw, 0.06 + 0.2 * h * dead, 0, 0);
  p.fk(rig, 23);
  const s = seed * 3.7, f = 0.05 * Math.sin(s);
  p.ik(rig, 2, 0.13 + 0.03 * Math.sin(s), 0.09, 0.36 + f, 0.18, 0.5, 1); p.ik(rig, 3, -0.13 + 0.03 * Math.cos(s), 0.09, 0.38 - f, -0.18, 0.5, 1);
  // the writing hand crosses the page, line after line; the other one holds the sheet
  const line = (t * (0.16 + 0.05 * Math.sin(s)) + seed) % 1, back = line > 0.93 ? (1 - line) / 0.07 : line / 0.93;
  const wx = -0.2 + 0.15 * back + 0.008 * Math.sin(t * 13 + s), wz = 0.4 + 0.012 * Math.sin(t * 17 + s);
  p.ik(rig, 1, wx, 0.835 + 0.006 * Math.sin(t * 15), wz, -0.9, -0.5, -0.4);
  p.ik(rig, 0, 0.2, 0.83, 0.36, 0.9, -0.5, -0.4);
}

/**
 * Riding: leaning back in a bus seat, hands on the knees or on the bar of the seat in front, looking at them or out of the
 * window (`away`, + = left). `heed` 0..1 brings the head up and turns it by `turn`.
 */
export function ridePose(p: Pose, rig: RigDef, t: number, seed: number, heed: number, turn: number, away: number, reach = true): void {
  const r = (k: number): number => { const x = Math.sin(seed * 12.99 + k * 78.2) * 43758.5; return x - Math.floor(x); }, b = Math.sin(t * 1.25 + seed * 2), slow = Math.sin(t * 0.27 + seed * 3.1), jolt = 0.004 * Math.sin(t * 21 + seed) * Math.sin(t * 0.9 + seed);
  const h = heed * heed * (3 - 2 * heed), rest = away * (0.75 + 0.35 * slow), yaw = rest * (1 - h) + turn * h, down = (0.16 + 0.22 * r(1)) * (1 - h) * (1 - Math.min(1, Math.abs(away)));
  p.hip[1] += DROP + jolt; p.hip[2] -= 0.05;
  p.turn(B.Hips, -0.12, yaw * 0.04); p.turn(B.Spine, 0.04 + 0.008 * b, yaw * 0.08); p.turn(B.Spine1, 0.1 + 0.012 * b, yaw * 0.1, 0.03 * slow); p.turn(B.Spine2, 0.08 + 0.05 * down, yaw * 0.12);
  p.turn(B.Neck, 0.04 + down * 0.7 - 0.05 * h, yaw * 0.28, 0.04 * slow); p.turn(B.Head, down - 0.03 * h + jolt * 3, yaw * 0.42, 0.07 * (r(2) - 0.5) + 0.03 * slow);
  p.fk(rig, 23);
  const w = 0.1 + 0.05 * r(3);
  p.ik(rig, 2, w, 0.09, 0.34 + 0.06 * r(4), 0.1, 0.5, 1); p.ik(rig, 3, -w, 0.09, 0.34 + 0.06 * r(5), -0.1, 0.5, 1);
  p.grip[0] = p.grip[1] = 0.35;
  const bar = r(6) < 0.3 && reach;
  if (bar) { p.grip[0] = 0.95; p.ik(rig, 0, 0.13, 1.13, 0.44, 0.7, -0.7, -0.2); } else p.ik(rig, 0, 0.1 - 0.05 * r(7), 0.62, 0.24 + 0.08 * r(8), 0.9, -0.3, -0.5);
  p.ik(rig, 1, -0.09 + 0.05 * r(9), 0.625, 0.25 + 0.08 * r(10), -0.9, -0.3, -0.5);
}

/**
 * In the rows of the Opera House: back against the seat, hands in the lap. `clap` 0..1 brings them up and claps, each at its
 * own pace; `up` 0..1 gets to its feet and lets the arms hang; `heed`, `turn` as above.
 */
export function audiencePose(p: Pose, rig: RigDef, t: number, seed: number, heed: number, turn: number, clap: number, up: number): void {
  const r = (k: number): number => { const x = Math.sin(seed * 9.17 + k * 51.3) * 43758.5; return x - Math.floor(x); }, sit = 1 - up, slow = Math.sin(t * 0.29 + seed * 3.1), b = Math.sin(t * 1.2 + seed * 2);
  const h = heed * heed * (3 - 2 * heed), yaw = Math.max(-1.5, Math.min(1.5, turn)) * h;
  p.hip[1] += DROP * sit; p.hip[2] -= 0.05 * sit;
  p.turn(B.Hips, -0.14 * sit, yaw * 0.05); p.turn(B.Spine, 0.05 * sit + 0.008 * b, yaw * 0.1); p.turn(B.Spine1, 0.1 * sit + 0.01 * b + 0.04 * clap, yaw * 0.12, 0.03 * slow); p.turn(B.Spine2, (0.08 + 0.1 * r(1)) * sit, yaw * 0.14);
  // in the quiet the chin is on the chest; clapping and standing they look at the stage
  const down = (0.16 + 0.3 * r(2)) * (1 - h) * (1 - clap) * sit;
  p.turn(B.Neck, 0.02 + down * 0.6, yaw * 0.3, 0.04 * slow); p.turn(B.Head, down - 0.04 * h, yaw * 0.42, 0.09 * (r(3) - 0.5) + 0.03 * slow + 0.2 * h * Math.sin(seed * 9));
  p.set(B.Jaw, 0.05 + 0.12 * h + 0.06 * up, 0, 0);
  p.fk(rig, 23);
  if (sit > 0.02) { const w = 0.1 + 0.05 * r(4); p.ik(rig, 2, w, 0.09, 0.32 + 0.06 * r(5), 0.1, 0.5, 1, sit); p.ik(rig, 3, -w, 0.09, 0.32 + 0.06 * r(6), -0.1, 0.5, 1, sit); }
  p.grip[0] = p.grip[1] = 0.3 * (1 - clap);
  const P = p.P, cx = (P[B.LArm * 3] + P[B.RArm * 3]) / 2, cy = (P[B.LArm * 3 + 1] + P[B.RArm * 3 + 1]) / 2, cz = (P[B.LArm * 3 + 2] + P[B.RArm * 3 + 2]) / 2;
  // a clap: quick together, slower apart
  const f = (t * (2.5 + 1.1 * r(7)) + r(8)) % 1, open = f < 0.32 ? 1 - f / 0.32 : Math.sin(((f - 0.32) / 0.68) * Math.PI * 0.5), gap = 0.018 + (0.07 + 0.07 * r(9)) * open;
  const lap = (s: number): [number, number, number] => [s * (0.09 - 0.05 * r(s > 0 ? 10 : 11)), cy - 0.69, cz + 0.2 + 0.07 * r(s > 0 ? 12 : 13)], hang = (s: number): [number, number, number] => [cx + s * 0.24, cy - 0.58, cz + 0.06];
  for (const [i, s] of [[0, 1], [1, -1]] as const) {
    const l = lap(s), g = hang(s), k = [cx + s * gap, cy - 0.17 + 0.03 * r(14) + (s > 0 ? 0.012 : -0.012), cz + 0.31], m = (q: 0 | 1 | 2): number => (l[q] * sit + g[q] * up) * (1 - clap) + k[q] * clap;
    p.ik(rig, i, m(0), m(1), m(2), s * (0.8 + 0.2 * clap), -0.5, -0.4);
  }
}

/** The driver: both hands on the wheel. */
export function drivePose(p: Pose, rig: RigDef, t: number, heed: number, turn: number): void {
  ridePose(p, rig, t, 3.3, heed, turn, 0.06 * Math.sin(t * 0.4));
  const s = 0.03 * Math.sin(t * 0.7);
  p.grip[0] = p.grip[1] = 0.9;
  p.ik(rig, 0, 0.19, 0.86 + s, 0.56, 0.8, -0.6, -0.2); p.ik(rig, 1, -0.19, 0.86 - s, 0.56, -0.8, -0.6, -0.2);
}

/** Standing with the register on the left forearm, pen in the right hand; call it on top of an idle clip. `up` 0 writing … 1 looking at them. */
export function registerPose(p: Pose, rig: RigDef, t: number, up: number): void {
  const n = 1 - up;
  p.turn(B.Spine2, 0.05 * n); p.turn(B.Neck, 0.16 * n + 0.02); p.turn(B.Head, 0.3 * n + 0.04, 0.12 * up * Math.sin(t * 0.5), 0.04);
  p.fk(rig, 23);
  p.grip[0] = 0.75; p.grip[1] = 0.95;
  p.ik(rig, 0, 0.1, 1.05, 0.33, 0.8, -0.6, -0.3);
  const line = (t * 0.21) % 1;
  p.ik(rig, 1, -0.11 + 0.1 * line * n, 1.13 - 0.05 * up + 0.004 * Math.sin(t * 14) * n, 0.27, -0.8, -0.6, -0.3);
}
