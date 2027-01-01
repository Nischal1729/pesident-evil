import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type DetailKey, type WorldKit } from '../kit';
import { PARKING, pkAt, type V2 } from '../layout';
import { tube } from '../mrdParts';
import type { UV } from '../mrdSigns';
import { quad3, type P3 } from '../shapes';
import { GroupKit } from './util';

/**
 * Pieces the two-wheeler parking and its labs are put together from (parking.ts, labs.ts). Everything is given in the building's own
 * frame: u east, v south (layout.ts PARKING).
 */
const A = PARKING.a, S = PARKING.screen;
export const at = pkAt;
/** Rectangle in plan. */
export const R = (u0: number, v0: number, u1: number, v1: number): V2[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
export const p3 = (u: number, y: number, v: number): P3 => { const p = at(u, v); return [p[0], y, p[1]]; };
/** Lines of beams and piers across the building: one over each post of the steel screen on the lawn side (4.17 m; the photo of 2011 shows the same step). */
export const LINES = Array.from({ length: 29 }, (_, i) => S.v0 + (i - 4) * S.w);
export const BEAM_H = 0.55, BEAM_W = 0.34;

export const WHITE = col('#f3f1ea').multiplyScalar(1.12), SOFFIT = col('#e9e6de').multiplyScalar(1.1), DARK = col('#1b1e20'), INK = col('#15171a'), PIPE = col('#8f9597'), PVC = col('#c9c8c0'), OXIDE = col('#7c2f26'), ALU = col('#eceded').multiplyScalar(1.1), STEEL = col('#9aa0a4');

/** Where geometry goes: the campus' merged buffers or those of a culled room. */
export interface Sink { b(key: DetailKey, u: number, v: number): GeoBuffer; kit: WorldKit; signs: GeoBuffer; room?: GroupKit }
export const campus = (kit: WorldKit, signs: GeoBuffer): Sink => ({ kit, signs, b: (key, u, v) => { const p = at(u, v); return kit.buf(key, p[0], p[1]); } });
export const room = (g: GroupKit, signs: GeoBuffer): Sink => ({ kit: g.kit, signs, room: g, b: (key) => g.b(key) });

/** Upright block on the plan rectangle, its four upright edges taken off; with its collision unless `tag` is null. */
export function post(s: Sink, key: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, c: THREE.Color, tag: string | null = 'pier', b = 0.022): void {
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, p = at(u, v); s.b(key, u, v).softBox(p[0], (y0 + y1) / 2, p[1], u1 - u0, y1 - y0, v1 - v0, A, c, 0.5, 'y', b);
  if (tag) s.kit.collision.addPolygon(R(u0, v0, u1, v1), y1 - y0, 'concrete', tag, y0);
}
export function box(s: Sink, key: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, c: THREE.Color, k = 0.5): void {
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, p = at(u, v); s.b(key, u, v).box(p[0], (y0 + y1) / 2, p[1], u1 - u0, y1 - y0, v1 - v0, A, c, k);
}
/** Concrete beam under a slab whose underside is at `top`, from a to b in plan: its two lower edges are taken off. `w` wide, `h` deep. */
export function beam(s: Sink, a: V2, b: V2, top: number, c = WHITE, w = BEAM_W, h = BEAM_H): void {
  const p = at(a[0], a[1]), q = at(b[0], b[1]), l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, g = s.b('plaster', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), e = 0.022, y = top - h, r = w / 2;
  const sec: [number, number][] = [[r, top + 0.01], [r, y + e], [r - e, y], [-r + e, y], [-r, y + e], [-r, top + 0.01]], nm: [number, number][] = [[1, 0], [0, 0], [0, -1], [0, 0], [-1, 0]], P = (o: number, yy: number, t: V2): P3 => [t[0] + nx * o, yy, t[1] + nz * o];
  for (let i = 0; i < 5; i++) { const [o0, y0] = sec[i], [o1, y1] = sec[i + 1], n: P3 = i % 2 ? [nx * (i === 1 ? 0.7 : -0.7), -0.7, nz * (i === 1 ? 0.7 : -0.7)] : [nx * nm[i][0], nm[i][1], nz * nm[i][0]]; quad3(g, [P(o0, y0, p), P(o0, y0, q), P(o1, y1, q), P(o1, y1, p)], n, c); }
}
/** Round pipe through the points (u, y, v), with an elbow's collar where it turns. */
export function pipe(s: Sink, pts: P3[], r: number, c: THREE.Color, n = 8, key: DetailKey = 'metal'): void {
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], g = s.b(key, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2); tube(g, p3(...a), p3(...b), r, c, n); if (i > 1) { const d = (q: P3): P3 => { const l = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]), k = Math.min(1, (r * 1.9) / l); return [a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k, a[2] + (q[2] - a[2]) * k]; }; for (const q of [pts[i - 2], b]) tube(g, p3(...a), p3(...d(q)), r * 1.18, c, n); } }
}
/** Pipe along v at (u, y) on hangers from the slab at `top`. */
export function run(s: Sink, u: number, y: number, v0: number, v1: number, r: number, c: THREE.Color, top: number, hang: number[]): void {
  const n = Math.max(1, Math.round((v1 - v0) / 12)); for (let i = 0; i < n; i++) pipe(s, [[u, y, v0 + ((v1 - v0) * i) / n], [u, y, v0 + ((v1 - v0) * (i + 1)) / n]], r, c);
  for (const v of hang) if (v > v0 && v < v1) { for (const e of [-1, 1]) tube(s.b('metal', u, v), p3(u + e * (r + 0.008), y, v), p3(u + e * (r + 0.008), top, v), 0.005, STEEL, 4); tube(s.b('metal', u, v), p3(u - r - 0.02, y - r - 0.006, v), p3(u + r + 0.02, y - r - 0.006, v), 0.008, STEEL, 4); }
}
/** Tube light: white steel batten with its two holders, the lamp in front. `dir` is where it looks (unit vector u, y, v), the back of the batten lies at (u, y, v); `along` 'u' or 'v'. */
export function batten(s: Sink, u: number, y: number, v: number, L: number, along: 'u' | 'v', dir: P3, lamp: (a: P3, b: P3, r: number) => void): void {
  const e: P3 = along === 'u' ? [1, 0, 0] : [0, 0, 1], q = (t: number, d: number): P3 => [u + e[0] * t + dir[0] * d, y + dir[1] * d, v + e[2] * t + dir[2] * d], g = s.b('metal', u, v), W = col('#e6e5df');
  g.beam(p3(...q(-L / 2 - 0.02, 0.022)), p3(...q(L / 2 + 0.02, 0.022)), 0.045, 0.04, W); for (const t of [-1, 1]) g.beam(p3(...q(t * (L / 2 + 0.012), 0.03)), p3(...q(t * (L / 2 + 0.012), 0.09)), 0.03, 0.024, W);
  lamp(q(-L / 2, 0.072), q(L / 2, 0.072), 0.0155);
}

/** Hole in a wall: from s0 to s1 along it, from y0 to y1 (world heights). */
export type Hole = [number, number, number, number];
/** Straight wall from a to b in plan in two skins, `out` on the left of a → b and `inn` on its right, with holes cut clean through (and through its collision). Holes of one height less than 1.3 m apart share their sill and lintel. */
export function wall(s: Sink, a: V2, b: V2, t: number, y0: number, y1: number, holes: Hole[], out: [DetailKey, THREE.Color], inn: [DetailKey, THREE.Color], tag: string | null = 'wall', cMat: 'concrete' | 'wood' | 'metal' = 'concrete'): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L, nu = dv, nv = -du; // (left of a → b seen from above: east of a run to the north … v grows to the south)
  const piece = (s0: number, s1: number, h0: number, h1: number): void => {
    if (s1 - s0 < 0.004 || h1 - h0 < 0.004) return; const n = Math.max(1, Math.round((s1 - s0) / 17));
    for (let i = 0; i < n; i++) { const q0 = s0 + ((s1 - s0) * i) / n, q1 = s0 + ((s1 - s0) * (i + 1)) / n, m = (q0 + q1) / 2; for (const [o, [key, c]] of [[1, out], [-1, inn]] as const) { const u = a[0] + du * m + nu * o * t * 0.25, v = a[1] + dv * m + nv * o * t * 0.25, p = at(u, v); s.b(key, u, v).box(p[0], (h0 + h1) / 2, p[1], Math.abs(du) * (q1 - q0) + Math.abs(nu) * t * 0.5, h1 - h0, Math.abs(dv) * (q1 - q0) + Math.abs(nv) * t * 0.5, A, c, 0.5); } }
    if (tag) { const c = (q: number, o: number): V2 => at(a[0] + du * q + nu * o, a[1] + dv * q + nv * o); s.kit.collision.addPolygon([c(s0, -t / 2), c(s1, -t / 2), c(s1, t / 2), c(s0, t / 2)], h1 - h0, cMat, h0 > y0 + 0.5 && h1 >= y1 - 0.01 ? 'lintel' : tag, h0); }
  };
  const H = holes.slice().sort((p, q) => p[0] - q[0]); let d = 0;
  for (let i = 0; i < H.length; ) {
    let j = i; while (j + 1 < H.length && H[j + 1][0] - H[j][1] < 1.3 && Math.abs(H[j + 1][2] - H[i][2]) < 1e-6 && Math.abs(H[j + 1][3] - H[i][3]) < 1e-6) j++;
    const [s0, , h0, h1] = H[i], s1 = H[j][1]; piece(d, s0, y0, y1); piece(s0, s1, y0, h0); piece(s0, s1, h1, y1); for (let k = i; k < j; k++) piece(H[k][1], H[k + 1][0], h0, h1); d = s1; i = j + 1;
  }
  piece(d, L, y0, y1);
}
/** Three deep openings in the bay from the line v0 to the next, `w` wide each (GJB tour 0:45), as distances from `from`. */
export const threes = (v0: number, from: number, y0: number, y1: number, w = 0.62, step = 0.98, pitch = S.w): Hole[] => [-1, 0, 1].map((k): Hole => { const m = v0 + pitch / 2 + k * step - from; return [m - w / 2, m + w / 2, y0, y1]; });

/** One face of a wall, seen from the side where `inn` lies: d runs from a to b, o out of the wall. Heights are the world's. */
export class Side {
  readonly p: V2; readonly len: number; readonly ux: number; readonly uz: number; readonly nx: number; readonly nz: number; readonly rot: number; readonly yaw: number;
  constructor(readonly s: Sink, readonly a: V2, readonly e: V2, inn: V2) {
    const p = at(a[0], a[1]), q = at(e[0], e[1]), c = at(inn[0], inn[1]), l = Math.hypot(q[0] - p[0], q[1] - p[1]); this.p = p; this.len = l; this.ux = (q[0] - p[0]) / l; this.uz = (q[1] - p[1]) / l;
    const k = (c[0] - p[0]) * -this.uz + (c[1] - p[1]) * this.ux >= 0 ? 1 : -1; this.nx = -this.uz * k; this.nz = this.ux * k; this.rot = Math.atan2(-this.uz, this.ux); this.yaw = Math.atan2(this.nx, this.nz);
  }
  at(d: number, o = 0): V2 { return [this.p[0] + this.ux * d + this.nx * o, this.p[1] + this.uz * d + this.nz * o]; }
  private g(key: DetailKey, d: number): GeoBuffer { const t = d / this.len; return this.s.b(key, this.a[0] + (this.e[0] - this.a[0]) * t, this.a[1] + (this.e[1] - this.a[1]) * t); }
  box(key: DetailKey, d0: number, d1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, b = 0): void {
    const p = this.at((d0 + d1) / 2, (o0 + o1) / 2), g = this.g(key, (d0 + d1) / 2); if (b) g.softBox(p[0], (y0 + y1) / 2, p[1], d1 - d0, y1 - y0, Math.abs(o1 - o0), this.rot, c, 0.5, 'x', b); else g.box(p[0], (y0 + y1) / 2, p[1], d1 - d0, y1 - y0, Math.abs(o1 - o0), this.rot, c, 0.5);
  }
  tube(d0: number, y0: number, o0: number, d1: number, y1: number, o1: number, r: number, c: THREE.Color, n = 6): void { const a = this.at(d0, o0), b = this.at(d1, o1); tube(this.g('metal', (d0 + d1) / 2), [a[0], y0, a[1]], [b[0], y1, b[1]], r, c, n); }
  quad(g: GeoBuffer, uv: UV, d0: number, d1: number, y0: number, y1: number, o: number): void {
    const flip = this.ux * this.nz - this.uz * this.nx < 0, a = this.at(flip ? d1 : d0, o), b = this.at(flip ? d0 : d1, o), v = (p: V2, y: number, q: number, t: number): number => g.vert(p[0], y, p[1], this.nx, 0, this.nz, q, t);
    g.quad(v(a, y0, uv[0], uv[1]), v(b, y0, uv[2], uv[1]), v(b, y1, uv[2], uv[3]), v(a, y1, uv[0], uv[3]));
  }
  /** Part of the sign sheet on the face, the middle at (d, y). */
  sign(uv: UV, d: number, y: number, w: number, h: number, o = 0.006): void { this.quad(this.s.signs, uv, d - w / 2, d + w / 2, y - h / 2, y + h / 2, o); }
  /** The same on a thin board of its own. */
  plate(uv: UV, d: number, y: number, w: number, h: number, c = DARK, o = 0.016): void { this.box('metal', d - w / 2 - 0.006, d + w / 2 + 0.006, y - h / 2 - 0.006, y + h / 2 + 0.006, 0, o, c); this.sign(uv, d, y, w, h, o + 0.004); }
  skirt(gaps: V2[], y: number, c: THREE.Color, h = 0.1): void { let d = 0; for (const [a, b] of [...gaps, [this.len, this.len]]) { if (a - d > 0.02) this.box('granite', d, a, y, y + h, 0, 0.014, c, 0.006); d = b; } }
  /** Indian switch plate. */
  sockets(d: number, y: number, n = 1): void { const w = 0.15 * n; this.box('paint', d - w / 2, d + w / 2, y - 0.045, y + 0.045, 0, 0.014, col('#dedbd0')); for (let i = 0; i < n; i++) { const m = d - w / 2 + 0.05 + i * 0.15; this.box('metal', m - 0.012, m + 0.012, y - 0.014, y + 0.016, 0.014, 0.0155, DARK); this.box('paint', m + 0.045, m + 0.063, y - 0.013, y + 0.013, 0.014, 0.019, ALU); } }
  batten(d: number, y: number, L = 1.2, lamp?: (a: P3, b: P3, r: number) => void): void {
    const W = col('#e6e5df'), g = this.g('metal', d), q = (t: number, o: number): P3 => { const p = this.at(d + t, o); return [p[0], y, p[1]]; }; g.beam(q(-L / 2 - 0.02, 0.022), q(L / 2 + 0.02, 0.022), 0.04, 0.045, W); for (const t of [-1, 1]) g.beam(q(t * (L / 2 + 0.012), 0.03), q(t * (L / 2 + 0.012), 0.09), 0.024, 0.03, W);
    const a = q(-L / 2, 0.072), b = q(L / 2, 0.072); if (lamp) lamp(a, b, 0.0155); else tube(this.s.room!.lights, a, b, 0.0155, W, 6);
  }
  /**
   * White aluminium window in a hole of the wall, whose face this is and which is `t` thick: outer frame, `n` sliding panes in two tracks,
   * lights over a transom, dark flat bars on the room's side, a stone sill (film of 2022, 7:02 and 10:09).
   */
  window(d0: number, d1: number, y0: number, y1: number, t: number, n = 4, transom = 0, bar = 0.14): void {
    const f = (a: number, b: number, p: number, q: number, o0: number, o1: number): void => this.box('metal', a, b, p, q, o0, o1, ALU), m = -t * 0.55, top = transom || y1, w = (d1 - d0) / n;
    for (const d of [d0, d1 - 0.05]) f(d, d + 0.05, y0, y1, m - 0.05, m + 0.05); f(d0, d1, y0, y0 + 0.045, m - 0.05, m + 0.05); f(d0, d1, y1 - 0.045, y1, m - 0.05, m + 0.05); if (transom) { f(d0, d1, transom - 0.03, transom + 0.03, m - 0.05, m + 0.05); for (let i = 1; i < Math.ceil(n / 2); i++) { const d = d0 + ((d1 - d0) * i) / Math.ceil(n / 2); f(d - 0.025, d + 0.025, transom, y1, m - 0.03, m + 0.03); } }
    for (let i = 0; i < n; i++) { const a = d0 + i * w + (i ? -0.02 : 0.03), b = d0 + (i + 1) * w + (i < n - 1 ? 0.02 : -0.03), o = m + (i % 2 ? 0.018 : -0.018); for (const q of [a, b - 0.042]) f(q, q + 0.042, y0 + 0.04, top - 0.03, o - 0.013, o + 0.013); for (const q of [y0 + 0.04, top - 0.075]) f(a, b, q, q + 0.042, o - 0.013, o + 0.013); this.glass(a, b, y0 + 0.05, top - 0.04, o); }
    if (transom) this.glass(d0 + 0.04, d1 - 0.04, transom, y1 - 0.03, m);
    for (let y = y0 + bar; y < y1 - 0.05; y += bar) this.tube(d0, y, m + 0.075, d1, y, m + 0.075, 0.0062, col('#3a3f42'), 5); const k = Math.round((d1 - d0) / 1.1); for (let i = 1; i < k; i++) { const d = d0 + ((d1 - d0) * i) / k; this.box('metal', d - 0.012, d + 0.012, y0, y1, m + 0.068, m + 0.074, col('#3a3f42')); }
    this.box('polished', d0 - 0.03, d1 + 0.03, y0 - 0.03, y0 + 0.002, m + 0.05, 0.05, col('#b9b5aa'), 0.008);
    // (pane and bars stop a body: the opening in the wall behind is a real one)
    this.s.kit.collision.addPolygon([this.at(d0, m - 0.05), this.at(d1, m - 0.05), this.at(d1, m + 0.09), this.at(d0, m + 0.09)], y1 - y0, 'metal', 'window', y0);
  }
  glass(d0: number, d1: number, y0: number, y1: number, o: number): void { this.s.room?.glass.wallQuad(this.at(d0, o), this.at(d1, o), y0, y1); }
}

/** Mesh of everything that shows the sign sheet. */
export function signMesh(g: GeoBuffer, mat: THREE.Material, name: string): THREE.Mesh {
  const m = new THREE.Mesh(g.toGeometry(), mat); m.name = name; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
}
