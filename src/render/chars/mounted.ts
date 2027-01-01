import type { Machine } from '../../sim/ride/machine';
import type { RideProp } from '../../sim/ride/tuning';
import { B, type Pose, type RigDef } from './rig';

/** Where people touch the models (tools/props/two_wheelers.py, heroes.py), in metres of the machine: left at +X, looks to +Z. */
interface Saddle {
  /** [height, place] of the seat surface: at the bars, behind */
  seat: [[number, number], [number, number]];
  /** grips: half distance, height, place; point and axis the fork turns about */
  grip: [number, number, number]; hinge: [number, number, number]; axis: [number, number, number];
  /** ankles [half distance, height, place] and where the knees point, at the bars and behind */
  feet: [[number, number, number], [number, number, number]]; knees: [[number, number, number], [number, number, number]];
  /** toes down (rad); how much further forward than upright the one at the bars sits (rad) */
  toe: number; bend: number;
}
export const SADDLES: Record<RideProp, Saddle> = {
  bike: { seat: [[0.722, -0.13], [0.757, -0.57]], grip: [0.268, 0.968, 0.352], hinge: [0, 0.6, 0.545], axis: [0, 0.9761, -0.2174], feet: [[0.115, 0.375, 0.13], [0.21, 0.375, -0.31]], knees: [[0.22, 0.5, 1], [0.75, 0.5, 1]], toe: 0, bend: 0 },
  motorbike: { seat: [[0.836, -0.15], [0.852, -0.55]], grip: [0.315, 0.992, 0.366], hinge: [0, 0.84, 0.425], axis: [0, 0.9575, -0.2884], feet: [[0.25, 0.34, -0.09], [0.25, 0.48, -0.45]], knees: [[0.3, 0.6, 1], [0.8, 0.6, 1]], toe: 0.12, bend: -0.06 },
  racer: { seat: [[0.842, -0.2], [0.868, -0.47]], grip: [0.312, 0.967, 0.36], hinge: [0, 0.84, 0.424], axis: [0, 0.9135, -0.4067], feet: [[0.215, 0.41, -0.31], [0.205, 0.55, -0.55]], knees: [[0.32, 0.6, 1], [0.7, 0.6, 1]], toe: 0.38, bend: 0.26 },
  classic: { seat: [[0.846, -0.25], [0.846, -0.61]], grip: [0.33, 1.077, 0.296], hinge: [0, 0.84, 0.419], axis: [0, 0.9135, -0.4067], feet: [[0.225, 0.345, -0.08], [0.215, 0.485, -0.51]], knees: [[0.36, 0.6, 1], [0.8, 0.6, 1]], toe: 0.12, bend: 0 },
  retro: { seat: [[0.788, -0.2], [0.802, -0.56]], grip: [0.288, 0.989, 0.313], hinge: [0, 0.6, 0.478], axis: [0, 0.9761, -0.2174], feet: [[0.125, 0.372, 0.1], [0.255, 0.4, -0.34]], knees: [[0.24, 0.5, 1], [0.85, 0.5, 1]], toe: 0, bend: -0.1 },
};
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const _f = new Float32Array(8);

/**
 * Hips on the seat, back, head and legs. `on` 0..1 swings the leg over, `down` 0..1 has the left foot on the road, `twist`
 * (left +) turns the upper body towards what it aims at, `look` the head only; `over` 0..1 rises from the seat and leans out, to shoot past the one in front. Leaves an up-to-date fk.
 */
export function saddlePose(p: Pose, r: RigDef, m: Machine, s: number, o: { seat: 0 | 1; on: number; down: number; twist: number; look: number; t: number; fwd: number; over?: number }): void {
  const S = SADDLES[m.spec.prop], k = smooth(o.on), w = (o.over ?? 0) * k, O = r.O, lean = m.lean, br = Math.sin(o.t * 1.7) * 0.012;
  const bob = -(m.susF * (o.seat ? 0.2 : 0.6) + m.susR * (o.seat ? 1.1 : 0.5)), [sy, sz] = S.seat[o.seat];
  p.reset();
  const hx = (1 - k) * 0.62, hy = ((sy + 0.085 + bob) / s) * k + O[1] * (1 - k) + Math.sin(Math.PI * k) * 0.1 + w * 0.09 / s, hz = sz / s;
  p.hip[0] = hx - O[0]; p.hip[1] = hy - O[1]; p.hip[2] = hz - O[2];
  const f = o.fwd * k, roll = -lean * (0.16 - 0.3 * Math.min(1, Math.max(0, m.speed - 9) / 14)) + w * 0.13, tw = o.twist / 3;
  p.turn(B.Hips, 0.02 * k, 0, 0);
  p.turn(B.Spine, f * 0.42, tw * 0.9, roll); p.turn(B.Spine1, f * 0.36 + br, tw, roll); p.turn(B.Spine2, f * 0.22 - br, tw * 1.1, roll * 0.6);
  p.turn(B.Neck, -f * 0.4 - 0.05, o.look * 0.4, roll); p.turn(B.Head, -f * 0.45, o.look * 0.6, roll * 1.2);
  p.fk(r, 23);
  // soles flat on the board or the pegs, turned with the machine
  const c = Math.cos(S.toe / 2), sn = Math.sin(S.toe / 2); _f[0] = sn; _f[1] = 0; _f[2] = 0; _f[3] = c; _f[4] = _f[5] = _f[6] = 0; _f[7] = 1;
  const [fx, fy, fz] = S.feet[o.seat], [kx, ky, kz] = S.knees[o.seat], d = o.seat ? 0 : smooth(o.down), back = m.v < -0.1 ? Math.sin(m.spinR * 1.1) * 0.13 : 0;
  const lift = -bob * 0.5;
  // left: on its peg or on the road beside the machine (which may lean)
  const gx = 0.33, gy = 0.095 + Math.max(0, Math.sin(m.spinR * 1.1)) * (back ? 0.06 : 0) - Math.sin(lean) * 0.33;
  const lx = ((fx + (gx - fx) * d) * k + (hx + 0.1) * s * (1 - k)) / s, ly = ((fy + lift) * (1 - d) * k + gy * d * k + 0.095 * (1 - k)) / s, lz = ((fz + (0.06 + back - fz) * d) * k + sz * (1 - k)) / s;
  p.ik(r, 2, lx, ly, lz, kx, ky, kz, 1, _f, d > 0.5 || k < 0.5 ? 4 : 0);
  // right: over the seat while getting on
  const over = Math.sin(Math.PI * k) * 0.62, rx = -fx * k + (hx - 0.1) * s * (1 - k), rd = m.v < -0.1 ? d : 0;
  p.ik(r, 3, (rx - (gx - fx) * rd) / s, (((fy + lift) * (1 - rd) + (0.095 + Math.max(0, -Math.sin(m.spinR * 1.1)) * 0.06) * rd) * k + 0.095 * (1 - k) + over) / s, ((fz + (0.06 - back - fz) * rd) * k + (sz - over * 0.5) * (1 - k)) / s, -kx, ky, kz, 1, _f, rd > 0.5 || k < 0.5 ? 4 : 0);
}
