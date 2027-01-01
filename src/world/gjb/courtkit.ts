import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import type { V2 } from '../layout';
import { Q, Rig, type P3 } from './gymkit';
import { shell as plate } from './seats';
import type { GroupKit } from './util';

/**
 * Things on the courts of the sports hall (gjb/sportshall.ts), after tour 7:49–7:58 and SmHnHHxbpaE 17:43–17:52: wheeled basketball goals
 * with a cranked arm and black pads, the table with the four cups, the volleyball net on wheeled posts with its umpire's ladder, blue
 * monobloc chairs. Frame as in gymkit.ts: f = to the court / the user's front, s = right, h = up.
 */
const ARM = col('#56616b'), PAD = col('#1c1c20'), WHITE = col('#eceded'), TAPE = col('#f2f1ec'), CORD = col('#cfcfc8'), BLUE = col('#1e3fae');

/** Basketball goal before one of the wall's slots: pads on the wall left and right of it, a padded block before the undercarriage, the arm going up behind it and out to the board. */
export function goal(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), B = (f0: number, f1: number, s0: number, s1: number, h0: number, h1: number, e = 0.02) => R.cut('dark', [[f0, h0], [f1, h0], [f1, h1], [f0, h1]], s0, s1, PAD, e);
  B(0.36, 0.45, -2.1, -0.5, 0.06, 1.95); B(0.36, 0.45, 0.5, 1.5, 0.06, 1.55); B(0.36, 0.45, 1.53, 2.1, 0.06, 1.2); // (they hang on the fins' line)
  for (const s of [-1.3, 1.0]) R.turn('metal', [0.46, s, 1.35], 'f', [[0.02, 0], [0.02, 0.012], [0, 0.012]], Q.STEEL, 8);
  // undercarriage: frame on castors, ballast, padded front with a broken edge
  for (const s of [-0.42, 0.42]) { R.tube([[0.5, s, 0.16], [1.72, s, 0.16]], 0.035, ARM, 0, 8); for (const f of [0.62, 1.6]) { R.turn('dark', [f, s + 0.03, 0.06], 's', [[0.02, -0.022], [0.052, -0.022], [0.06, -0.012], [0.06, 0.012], [0.052, 0.022], [0.02, 0.022]], PAD, 12); R.tube([[f, s, 0.15], [f, s + 0.03, 0.07]], 0.012, Q.STEEL); } }
  R.cut('dark', [[0.52, 0.2], [1.25, 0.2], [1.25, 0.5], [0.95, 0.72], [0.52, 0.72]], -0.4, 0.4, col('#26282d'), 0.02);
  R.cut('dark', [[1.36, -0.62], [1.5, -0.62], [1.74, -0.36], [1.74, 0.36], [1.5, 0.62], [1.36, 0.62]].map(([f, s]) => [f, s] as V2), 0.12, 1.92, PAD, 0.02, true);
  for (const h of [0.72, 1.32]) R.cut('dark', [[1.738, -0.36], [1.744, -0.36], [1.744, 0.36], [1.738, 0.36]], h, h + 0.008, col('#0c0c0e'), 0.001, true);
  // the arm (tour 7:46, 7:56): one square tube, up from the box, a tight knee, then all but level to the board; a thin rod along its lower half, two struts to the board's upper corners, a brace under its front half to the lower edge
  const A: V2[] = [[0.62, 1.5], [1.42, 2.72], [1.5, 2.78], [1.62, 2.82], [2.46, 3.12]], th = 0.075, arm = (p: V2, q: V2) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / l) * th, ny = ((q[0] - p[0]) / l) * th; R.cut('metal', [[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]], -0.06, 0.06, ARM, 0.012); };
  for (let i = 0; i + 1 < A.length; i++) arm(A[i], A[i + 1]);
  for (const s of [-1, 1]) {
    R.tube([[0.98, s * 0.2, 0.3], [0.66, s * 0.16, 1.55], [0.62, s * 0.07, 1.62]], 0.035, ARM, 0, 8);
    R.tube([[1.98, s * 0.04, 3.0], [2.5, s * 0.84, 3.88]], 0.014, ARM); R.tube([[1.98, s * 0.05, 2.98], [2.5, s * 0.82, 3.34]], 0.014, ARM); R.tube([[1.86, s * 0.05, 2.84], [2.2, s * 0.3, 2.74], [2.5, s * 0.8, 2.86]], 0.018, ARM, 0, 8);
  }
  R.tube([[0.56, 0, 1.96], [1.44, 0, 2.94]], 0.018, ARM, 0, 8); R.cut('metal', [[2.4, 2.98], [2.5, 2.98], [2.5, 3.26], [2.4, 3.26]], -0.13, 0.13, ARM, 0.01); R.tube([[1.16, 0, 0.72], [1.08, 0, 1.5]], 0.032, Q.STEEL, 0, 9); R.tube([[1.08, 0, 1.5], [1.02, 0, 2.1]], 0.018, Q.CHROME, 0, 8);
  // board: clear sheet in a white frame, the little square, foam along its lower edge; ring and net
  const bf = 2.52, L = R.p(bf, -0.9, 0), K = R.p(bf, 0.9, 0); g.pane([L[0], L[2]], [K[0], K[2]], y + 2.9, y + 3.95);
  const bar = (s0: number, s1: number, h0: number, h1: number, c = WHITE, d = 0.022) => R.cut('paint', [[bf - d, h0], [bf + d, h0], [bf + d, h1], [bf - d, h1]], s0, s1, c, 0.004);
  bar(-0.92, 0.92, 3.91, 3.97); bar(-0.92, 0.92, 2.88, 2.94); for (const s of [-0.89, 0.89]) bar(s - 0.03, s + 0.03, 2.88, 3.97); bar(-0.93, 0.93, 2.83, 2.9, PAD, 0.035);
  for (const [s0, s1, h0, h1] of [[-0.3, 0.3, 3.5, 3.55], [-0.3, 0.3, 3.1, 3.15], [-0.3, -0.25, 3.1, 3.55], [0.25, 0.3, 3.1, 3.55]]) bar(s0, s1, h0, h1, WHITE, 0.006);
  const O = col('#e0562a'), cf = bf + 0.4, n = 18; R.cut('metal', [[bf + 0.02, 2.98], [bf + 0.05, 2.98], [bf + 0.05, 3.16], [bf + 0.02, 3.16]], -0.1, 0.1, O, 0.004); R.tube([[bf + 0.04, -0.07, 3.05], [cf - 0.22, -0.05, 3.05]], 0.012, O); R.tube([[bf + 0.04, 0.07, 3.05], [cf - 0.22, 0.05, 3.05]], 0.012, O);
  R.tube(Array.from({ length: n + 1 }, (_, i): P3 => { const q = (i / n) * Math.PI * 2; return [cf + Math.cos(q) * 0.228, Math.sin(q) * 0.228, 3.05]; }), 0.011, O, 0, 7);
  for (let i = 0; i < 12; i++) for (const d of [-1, 1]) R.tube([0, 1, 2, 3].map((k): P3 => { const q = ((i + d * k * 0.5) / 12) * Math.PI * 2, r = [0.222, 0.165, 0.13, 0.135][k]; return [cf + Math.cos(q) * r, Math.sin(q) * r, 3.04 - k * 0.14]; }), 0.004, CORD, 0, 3, 'paint');
  R.solid(0.3, 1.76, 1.3, 1.95, 'prop');
}

/** Table under a cloth: flat top, skirt in pleats down to the floor. */
export function dressedTable(kit: WorldKit, g: GroupKit, x: number, z: number, y: number, lx: number, lz: number, cloth: string, top: string): void {
  const a = lx / 2, b = lz / 2, r = 0.03, P: [number, number, number, number][] = [], per = [[-a, -b, a, -b], [a, -b, a, b], [a, b, -a, b], [-a, b, -a, -b]] as const; // outline with its normals
  let run = 0;
  for (const [x0, z0, x1, z1] of per) { const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, n = Math.round(l / (g.coarse ? 0.3 : 0.018)); for (let i = 0; i <= n; i++) { const t = r + ((l - 2 * r) * i) / n; P.push([x0 + ux * t, z0 + uz * t, uz, -ux]); } }
  const M = g.b('paint'), c = col(cloth), H = 0.74, rows = [[0, 1.5], [0.35, 1.15], [0.68, 0.75], [0.735, 0.15]], id = rows.map(([h, amp]) => { run = 0; return P.map((p, i) => {
    if (i) run += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); const q = run * 72 + Math.sin(run * 9) * 1.1, w = g.coarse ? 0 : amp * 0.011, d = w * (1 + Math.sin(q)), s = w * 72 * Math.cos(q), l = Math.hypot(1, s), tx = -p[3], tz = p[2], k = g.coarse ? 0.88 : 0.9 + 0.1 * Math.sin(q); // tangent along the cloth
    return M.vert(x + p[0] + p[2] * d, y + h, z + p[1] + p[3] * d, (p[2] - tx * s) / l, 0.05, (p[3] - tz * s) / l, run, h, c.clone().multiplyScalar(k)); }); });
  for (let j = 0; j + 1 < id.length; j++) for (let i = 0; i + 1 < P.length; i++) M.quad(id[j + 1][i], id[j + 1][i + 1], id[j][i + 1], id[j][i]);
  g.b('paint').softBox(x, y + 0.755, z, lx + 0.03, 0.03, lz + 0.03, 0, col(top), 1, 'y', 0.012);
  kit.collision.addPolygon([[x - a - 0.03, z - b - 0.03], [x + a + 0.03, z - b - 0.03], [x + a + 0.03, z + b + 0.03], [x - a - 0.03, z + b + 0.03]], 0.77, 'wood', 'prop', y);
}

/** Silver bowl on a foot, two handles, on a black block with a plate. */
export function cup(g: GroupKit, x: number, z: number, y: number, a: number): void {
  const R = new Rig(g, x, z, y, a), S = col('#d4d7da'), K = col('#151518');
  const w0 = 0.125, w1 = 0.1; R.cut('dark', [[-w0, 0], [w0, 0], [w0, 0.03], [w1, 0.045], [w1, 0.2], [-w1, 0.2], [-w1, 0.045], [-w0, 0.03]], -0.12, 0.12, K, 0.006); R.cut('metal', [[w1, 0.07], [w1 + 0.004, 0.07], [w1 + 0.004, 0.17], [w1, 0.17]], -0.075, 0.075, S, 0.001);
  R.turn('metal', [0, 0, 0.2], 'h', [[0, 0], [0.06, 0], [0.062, 0.012], [0.05, 0.022], [0.026, 0.035], [0.018, 0.05], [0.017, 0.075], [0.027, 0.085], [0.027, 0.093], [0.018, 0.1], [0.035, 0.112], [0.075, 0.13], [0.106, 0.16], [0.122, 0.2], [0.126, 0.235], [0.14, 0.25], [0.138, 0.256], [0.122, 0.244], [0.112, 0.2], [0.095, 0.165], [0.06, 0.14], [0, 0.132]], S, 20);
  for (const s of [-1, 1]) R.tube([[0, s * 0.124, 0.43], [0, s * 0.172, 0.452], [0, s * 0.182, 0.41], [0, s * 0.15, 0.372], [0, s * 0.104, 0.36]], 0.0065, S, 3, 6);
}

/** Stacking garden chair of blue plastic, `stack` of them on one another. */
export function plasticChair(g: GroupKit, x: number, z: number, y: number, a: number, stack = 1, c = BLUE): void {
  const shell: typeof plate = (M, f, nu, nv, ...r) => plate(M, f, g.coarse ? Math.max(1, nu >> 2) : nu, g.coarse ? Math.max(1, nv >> 2) : nv, ...r);
  for (let i = 0; i < stack; i++) {
    const R = new Rig(g, x, z, y + i * 0.065, a), M = g.b('paint'), q = (f: number, s: number, h: number) => R.p(f - i * 0.012, s, h);
    shell(M, (u, v) => { const s = (u - 0.5) * 0.44, e = (u - 0.5) * 2; return q(-0.19 + v * 0.42, s * (1 - 0.06 * v), 0.43 - 0.022 * (1 - e * e) + 0.02 * v - 0.05 * v ** 6); }, 8, 7, 0.006, [0, 1, 0], c);
    // back: five slats between two stiles, leaning, under a curved top rail
    const B = (u: number, h: number): P3 => { const e = (u - 0.5) * 2; return q(-0.2 - 0.2 * h - 0.02 * h * h + 0.035 * e * e, e * (0.215 - 0.025 * h), 0.42 + 0.44 * h); };
    for (let k = 0; k < 4; k++) { const h0 = 0.14 + k * 0.16; shell(M, (u, v) => B(0.12 + u * 0.76, h0 + v * 0.085), 6, 1, 0.006, R.d(1, 0, 0), c); }
    shell(M, (u, v) => B(u, 0.8 + v * 0.2 - 0.16 * Math.abs(u - 0.5) ** 2.4 * 4 * v), 8, 3, 0.008, R.d(1, 0, 0), c); for (const s of [0, 1]) shell(M, (u, v) => B(s ? 0.86 + u * 0.14 : u * 0.14, v * 0.86), 2, 5, 0.008, R.d(1, 0, 0), c);
    // arms and legs, channel-shaped: a plate with its edge turned
    for (const s of [-1, 1]) {
      shell(M, (u, v) => { const t = u, f = -0.3 + t * 0.53, h = 0.66 - 0.02 * Math.sin(t * 3.1) - (t > 0.86 ? (t - 0.86) * 1.2 : 0); return q(f, s * (0.225 + v * 0.055), h - 0.012 * (v - 0.5) ** 2 * 4); }, 8, 2, 0.006, [0, 1, 0], c);
      for (const [f, d, top] of [[0.2, 0.05, 0.63], [-0.2, -0.07, 0.43]]) shell(M, (u, v) => { const t = 1 - v; return q(f + d * t + (u - 0.5) * 0.055, s * (0.245 + 0.025 * t) - s * Math.abs(u - 0.5) * 0.03, top * v); }, 3, 2, 0.006, R.d(0, s, 0), c);
    }
  }
}

/** Volleyball net along z between two wheeled posts (white below, yellow pads above), bands, side tapes and rods; the umpire's ladder behind its south post. */
export function volleyNet(kit: WorldKit, g: GroupKit, x: number, z: number, y: number): void {
  const R = new Rig(g, x, z, y, Math.PI / 2), F = 5.1; // f runs north
  const sag = (f: number) => 0.045 * (1 - (f / 4.75) ** 2);
  for (const e of [-1, 1]) {
    const f = e * F; R.turn('metal', [f, 0, 0.1], 'h', [[0.045, 0], [0.045, 1.3]], TAPE, 14); R.turn('paint', [f, 0, 1.3], 'h', [[0, 0], [0.07, 0], [0.078, 0.02], [0.078, 1.2], [0.07, 1.22], [0, 1.22]], col('#e2c51d'), 14); for (const h of [1.62, 2.05, 2.4]) R.turn('dark', [f, 0, h], 'h', [[0.0795, 0], [0.0795, 0.03]], PAD, 14);
    R.turn('metal', [f, 0, 2.52], 'h', [[0.05, 0], [0.05, 0.03], [0, 0.04]], Q.STEEL, 12); R.cut('metal', [[f - 0.05 * e, -0.3], [f + 0.95 * e, -0.3], [f + 0.95 * e, 0.3], [f - 0.05 * e, 0.3]], 0.03, 0.05, PAD, 0.004, true);
    R.cut('dark', [[f + 0.2 * e, 0.07], [f + 0.85 * e, 0.07], [f + 0.85 * e, 0.3], [f + 0.72 * e, 0.38], [f + 0.2 * e, 0.38]], -0.2, 0.2, col('#25262a'), 0.02); R.tube([[f + 0.05 * e, 0, 1.15], [f + 0.5 * e, 0, 0.38]], 0.018, Q.SOFT);
    R.turn('metal', [f - 0.09 * e, 0, 1.05], 's', [[0, -0.05], [0.035, -0.05], [0.035, 0.05], [0, 0.05]], Q.STEEL, 10); R.tube([[f - 0.09 * e, 0.05, 1.05], [f - 0.09 * e, 0.12, 1.05], [f - 0.2 * e, 0.12, 1.1]], 0.008, Q.STEEL);
    for (const h of [1.45, 2.42]) R.tube([[f, 0, h + (h > 2 ? 0.02 : 0)], [e * 4.75, 0, h]], 0.004, Q.SOFT, 0, 4); R.box('paint', e * 4.5, 0.004, 1.94, 0.05, 0.012, 1.0, TAPE); for (let i = 0; i < 9; i++) R.turn('paint', [e * 4.5, 0.012, 1.45 + i * 0.2], 'h', [[0.006, 0], [0.006, 0.2]], i % 2 ? col('#c5352b') : TAPE, 6);
    const p = R.p(f - 0.08 * e, 0, 0), q = R.p(f + 0.97 * e, 0, 0); kit.collision.addPolygon([[p[0] - 0.22, Math.min(p[2], q[2])], [p[0] + 0.22, Math.min(p[2], q[2])], [p[0] + 0.22, Math.max(p[2], q[2])], [p[0] - 0.22, Math.max(p[2], q[2])]], 2.5, 'metal', 'prop', y);
  }
  const n = 20, P = (i: number, h: number): P3 => { const f = -4.75 + (9.5 * i) / n; return [f, 0, h - sag(f)]; }, N = g.b('paint');
  for (const [h, w] of [[2.43, 0.07], [1.44, 0.05]]) for (let i = 0; i < n; i++) { const a = P(i, h), b = P(i + 1, h); R.cut('paint', [[a[0], a[2] - w / 2], [b[0], b[2] - w / 2], [b[0], b[2] + w / 2], [a[0], a[2] + w / 2]], -0.006, 0.006, TAPE, 0.001); }
  // meshes of 10 cm
  const line = (a: P3, b: P3, d: number) => { const A = R.p(...a), B = R.p(...b), v = Math.abs(a[2] - b[2]) > 0.5, o: P3 = v ? R.d(d, 0, 0) : [0, d, 0]; for (const s of [-1, 1]) { const nn = R.d(0, s, 0), i = [N.vert(A[0] - o[0], A[1] - o[1], A[2] - o[2], ...nn, 0, 0, CORD), N.vert(B[0] - o[0], B[1] - o[1], B[2] - o[2], ...nn, 0, 0, CORD), N.vert(B[0] + o[0], B[1] + o[1], B[2] + o[2], ...nn, 0, 0, CORD), N.vert(A[0] + o[0], A[1] + o[1], A[2] + o[2], ...nn, 0, 0, CORD)]; if ((s > 0) === v) N.quad(i[3], i[2], i[1], i[0]); else N.quad(i[0], i[1], i[2], i[3]); } };
  for (let k = 1; k < 10; k++) for (let i = 0; i < n; i += 2) line(P(i, 1.46 + k * 0.096), P(i + 2, 1.46 + k * 0.096), 0.0022);
  for (let k = 0; k <= 95; k++) { const f = -4.75 + k * 0.1; line([f, 0, 1.46 - sag(f)], [f, 0, 2.4 - sag(f)], 0.0022); }
  umpire(kit, g, x, z + 6.75, y);
}
/** The umpire's stand: a small platform with a ladder up one side and a rail round the top, of dark square tube. */
function umpire(kit: WorldKit, g: GroupKit, x: number, z: number, y: number): void {
  const R = new Rig(g, x, z, y, Math.PI / 2), K = col('#2d2f33'); // f = towards the net
  for (const s of [-1, 1]) { R.tube([[0.42, s * 0.34, 0], [0.2, s * 0.25, 1.62], [0.19, s * 0.245, 1.72], [0.1, s * 0.24, 1.76], [-0.3, s * 0.24, 1.76]], 0.016, K, 0, 7); R.tube([[-0.5, s * 0.34, 0], [-0.3, s * 0.25, 1.76]], 0.016, K, 0, 7); R.tube([[0.33, s * 0.3, 0.7], [-0.41, s * 0.3, 0.7]], 0.012, K); }
  R.cut('metal', [[-0.36, 0.98], [0.3, 0.98], [0.3, 1.0], [-0.36, 1.0]], -0.28, 0.28, col('#4a4d52'), 0.004); R.tube([[0.2, -0.245, 1.74], [0.2, 0.245, 1.74]], 0.016, K);
  for (let i = 1; i < 4; i++) { const t = (i * 0.25) / 1.76; R.tube([[-0.5 + 0.2 * t, -0.34 + 0.09 * t, i * 0.25], [-0.5 + 0.2 * t, 0.34 - 0.09 * t, i * 0.25]], 0.014, K); }
  kit.collision.addPolygon([[x - 0.32, z - 0.45], [x + 0.32, z - 0.45], [x + 0.32, z + 0.52], [x - 0.32, z + 0.52]], 1.76, 'metal', 'prop', y); void hash2;
}
