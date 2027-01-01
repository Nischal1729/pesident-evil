import type { Body } from './bodies';
import { B } from './rig';

/** Which bodies have a pair of glasses in their first level of detail (folded away unless Skin.glasses). */
const WEAR = new Set(['s_m1', 's_f5']);

interface Out { pos: number[]; nrm: number[]; uv: number[]; jt: number[]; wt: number[]; reg: number[]; tan: number[]; ix: number[] }

/** Frame, bridge and temples as thin tubes, fitted to the head: as far in front of it as its brows and lashes need, on the ears behind. */
export function glasses(b: Body, out: Out): void {
  if (!WEAR.has(b.id)) return;
  const g = b.lods[0], p = g.getAttribute('position'), r = g.getAttribute('aRegion'), base = p.count, { x: ex, y: ey, z: ez } = b.eye;
  let front = ez, side = 0;
  for (let i = 0; i < p.count; i++) {
    if (r.getX(i) !== 3 || r.getY(i) !== 0) continue;
    const x = Math.abs(p.getX(i)), y = p.getY(i) - ey, z = p.getZ(i);
    if (x > 0.012 && x < 0.046 && y > -0.022 && y < 0.016) front = Math.max(front, z);
    if (Math.abs(y - 0.004) < 0.012 && z < ez - 0.055 && z > ez - 0.09 && x < 0.083) side = Math.max(side, x);
  }
  front += 0.005;
  side = (side || 0.074) + 0.001;
  const at = (x: number, y: number): [number, number, number] => [x, ey + y, front - (x / 0.06) ** 2 * 0.0075 + y * 0.10];
  const tube = (pts: [number, number, number][], w: number, h: number, closed: boolean): void => {
    const n = pts.length, K = 6, first = base + out.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], c = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...t) || 1;
      for (let q = 0; q < 3; q++) t[q] /= l;
      // across: in the plane of the lens (rims, bridge) or upright (temples); and the third way
      const f = Math.abs(t[2]) > 0.7 ? [1, 0, 0] : [0, 0, 1], u = [t[1] * f[2] - t[2] * f[1], t[2] * f[0] - t[0] * f[2], t[0] * f[1] - t[1] * f[0]], m = Math.hypot(...u) || 1;
      for (let q = 0; q < 3; q++) u[q] /= m;
      for (let k = 0; k < K; k++) {
        const s = ((k + 0.5) / K) * Math.PI * 2, x = Math.cos(s), y = Math.sin(s);
        out.pos.push(pts[i][0] + u[0] * x * w + f[0] * y * h, pts[i][1] + u[1] * x * w + f[1] * y * h, pts[i][2] + u[2] * x * w + f[2] * y * h);
        out.nrm.push(Math.round((u[0] * x + f[0] * y) * 126), Math.round((u[1] * x + f[1] * y) * 126), Math.round((u[2] * x + f[2] * y) * 126), 0);
        out.uv.push(0, 0); out.jt.push(B.Head, 0, 0, 0); out.wt.push(255, 0, 0, 0); out.reg.push(12, 0, 0, 0); out.tan.push(0, 0, 0, 0);
      }
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < K; k++) { const a = first + i * K + k, c = first + i * K + ((k + 1) % K), d = first + ((i + 1) % n) * K + k, e = first + ((i + 1) % n) * K + ((k + 1) % K); out.ix.push(a, d, c, c, d, e); }
  };
  const W = 0.0245, H = 0.0195, cx = ex + 0.0012, cy = -0.0035, N = 26;
  for (const s of [1, -1]) {
    const rim: [number, number, number][] = [];
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), e = 2 / 2.9; rim.push(at(s * (cx + Math.sign(c) * Math.abs(c) ** e * W), cy + Math.sign(q) * Math.abs(q) ** e * H * (q < 0 ? 1.02 : 0.95))); }
    tube(rim, 0.0011, 0.0013, true);
    const o = at(s * (cx + W + 0.001), cy + 0.011);
    const hinge = Math.abs(o[0]) + 0.0022, mid = (q: number): number => s * (hinge + (Math.max(side, hinge) - hinge) * q); // splayed towards the ears
    tube([o, [s * (hinge - 0.0004), o[1], o[2] - 0.0025], [mid(0.10), o[1], o[2] - 0.012], [mid(0.62), o[1] - 0.001, ez - 0.045], [mid(1), o[1] - 0.003, ez - 0.086], [mid(0.97), o[1] - 0.016, ez - 0.106]], 0.0017, 0.0008, false);
  }
  tube([at(-(cx - W), cy + 0.006), at(-0.004, cy + 0.0095), at(0.004, cy + 0.0095), at(cx - W, cy + 0.006)], 0.0011, 0.0013, false);
}
