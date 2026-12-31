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
