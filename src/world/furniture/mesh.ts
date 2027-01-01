import * as THREE from 'three';

/**
 * Modelling helpers of the furniture kit (models.ts): bevelled boards, bent tubes, moulded shells with a thickness,
 * turned parts, cushions. Everything a model needs goes into one geometry: colour, what it is made of (K), how far it
 * is shut in (ao, worked out in finish()), where it is an edge (paint and varnish go there first) and how much hands,
 * feet and trousers have been at it. `lod` 1 makes the same model of a fraction of the triangles for far away.
 *
 * UVs are metres / UV_M, wood grain along v.
 */
export const UV_M = 8;
/** Materials; their numbers are the rows of the tables in material.ts. */
export const K = { paint: 0, chrome: 1, steel: 2, wood: 3, lam: 4, plastic: 5, cloth: 6, hide: 7, rubber: 8, ply: 9, leaf: 10, perf: 11, clay: 12, soil: 13, gloss: 14, keys: 15, stone: 16, glass: 17, mirror: 18, veneer: 19, brass: 20, concrete: 21, net: 22 } as const;
export type Kind = keyof typeof K;
export type P3 = [number, number, number];
export type P2 = [number, number];
export interface MatOpts {
  /** takes the placement's colour when it has one */
  tint?: boolean;
  /** 0.5 as new; towards 1 rubbed smooth by hands and trousers, towards 0 kicked and dirty */
  touch?: number;
}
type Axis = 'x' | 'y' | 'z';
export interface BoxOpts { r?: number; grain?: Axis; touch?: number | ((x: number, y: number, z: number) => number); mat?: Kind; hex?: string }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Vector3();
const AX: Record<Axis, number> = { x: 0, y: 1, z: 2 };
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: P3): P3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mad = (a: P3, b: P3, k: number): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Catmull-Rom through points of any dimension, t 0…1 over the whole curve. */
export function curve(p: number[][], t: number): number[] {
  const n = p.length - 1, q = Math.min(Math.max(t, 0), 1) * n, i = Math.min(Math.floor(q), n - 1), f = q - i;
  const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, n)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
}
/** Outline of a rectangle with round corners, for plate(). */
export function rrect(w: number, l: number, rad: number, seg = 4): P2[] {
  const out: P2[] = [], a = w / 2 - rad, b = l / 2 - rad;
  for (const [cx, cz, t0] of [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]]) for (let i = 0; i <= seg; i++) { const t = ((t0 + i / seg) * Math.PI) / 2; out.push([cx + Math.cos(t) * rad, cz + Math.sin(t) * rad]); }
  return out;
}

export class Model {
  private P: number[] = []; private N: number[] = []; private U: number[] = []; private C: number[] = []; private F: number[] = []; private I: number[] = [];
  private kind = 0; private rgb = [255, 255, 255, 0]; private touch = 0.5;
  private M = new THREE.Matrix4(); private stack: THREE.Matrix4[] = []; private parts = 0;
  /** nothing below y = 0 shuts light out (things on walls and ceilings) */
  hung = false;
  constructor(readonly lod: 0 | 1) {}

  /** What the next parts are made of. */
  mat(kind: Kind, hex: string, o: MatOpts = {}): this {
    const n = parseInt(hex.slice(1), 16);
    this.kind = K[kind]; this.rgb = [n >> 16, (n >> 8) & 255, n & 255, o.tint ? 255 : 0]; this.touch = o.touch ?? 0.5;
    return this;
  }
  /** Parts made in `f` are turned (degrees about x, y, z, applied z, x, y) and moved. */
  at(p: P3, f: () => void, ry = 0, rx = 0, rz = 0): this {
    this.stack.push(this.M.clone());
    this.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler((rx * Math.PI) / 180, (ry * Math.PI) / 180, (rz * Math.PI) / 180, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    f(); this.M = this.stack.pop()!;
    return this;
  }
  /** Parts made in `f` are `k` times as big. */
  scale(k: number, f: () => void): this { this.stack.push(this.M.clone()); this.M.scale(new THREE.Vector3(k, k, k)); f(); this.M = this.stack.pop()!; return this; }
  /** Every board and tube is cut from another piece of wood. */
  private off(): P2 { const k = ++this.parts; return [1 + ((k * 0.618) % 1) * 2.2, 0.5 + ((k * 0.381) % 1) * 2.2]; }

  private v(p: P3, n: P3, u: number, w: number, edge = 0, touch = this.touch): number {
    _v.set(...p).applyMatrix4(this.M); _w.set(...n).transformDirection(this.M);
    this.P.push(_v.x, _v.y, _v.z); this.N.push(_w.x, _w.y, _w.z); this.U.push(u / UV_M, w / UV_M);
    this.C.push(...this.rgb); this.F.push(this.kind, 255, Math.round(edge * 255), Math.round(Math.min(1, Math.max(0, touch)) * 255));
    return this.P.length / 3 - 1;
  }
  /** Triangle whose front looks along the normals of its corners, whatever order they come in. */
  private t(a: number, b: number, c: number): void {
    const P = this.P, N = this.N;
    _v.set(P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]);
    _w.set(P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]);
    _v.cross(_w);
    if (_v.lengthSq() < 1e-16) return;
    _q.set(N[a * 3] + N[b * 3] + N[c * 3], N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
    if (_v.dot(_q) >= 0) this.I.push(a, b, c); else this.I.push(a, c, b);
  }
  private q4(a: number, b: number, c: number, d: number): void { this.t(a, b, c); this.t(a, c, d); }

  /** Board, panel, square bar: a box with its edges taken off (radius `r`, default 2.5 mm). Centre, then sizes. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, o: BoxOpts = {}): this {
    const h: P3 = [sx / 2, sy / 2, sz / 2], r = this.lod ? 0 : Math.min(o.r ?? 0.0025, h[0] * 0.49, h[1] * 0.49, h[2] * 0.49);
    const g = o.grain ? AX[o.grain] : sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2, [ou, ow] = this.off(), C: P3 = [x, y, z];
    const keep = { k: this.kind, c: this.rgb }; if (o.mat) this.mat(o.mat, o.hex ?? '#ffffff', { touch: this.touch });
    const tch = (p: P3): number => (typeof o.touch === 'function' ? o.touch(p[0] - x, p[1] - y, p[2] - z) : o.touch ?? this.touch);
    const pt = (n: number, s: number, a: number, sa: number, b: number, sb: number): P3 => { const p: P3 = [0, 0, 0]; p[n] = s * h[n]; p[a] = sa * (h[a] - r); p[b] = sb * (h[b] - r); return [p[0] + x, p[1] + y, p[2] + z]; };
    // the four faces along the grain unroll into one strip (+a, +b, -a, -b), so that the pattern runs on over the rounded edges; `al`: along it
    const A = (g + 1) % 3, B = (g + 2) % 3, around = (n: number, s: number, d: P3): number => (n === A ? (s > 0 ? d[B] : 2 * h[B] + 2 * h[A] - d[B]) : s > 0 ? h[B] + h[A] - d[A] : 3 * h[B] + 3 * h[A] + d[A]);
    const face = (n: number, s: number, a: number, sa: number, b: number, sb: number): number => {
      const p = pt(n, s, a, sa, b, sb), N: P3 = [0, 0, 0], d = sub(p, C); N[n] = s;
      return n === g ? this.v(p, N, ou + d[B], ow + d[A] * 0.3 + h[g], 0, tch(p)) : this.v(p, N, ou + around(n, s, d), ow + d[g] + h[g], 0, tch(p)); // (end grain squeezed so that it reads as the cut end)
    };
    for (let n = 0; n < 3; n++) for (const s of [-1, 1]) { const a = (n + 1) % 3, b = (n + 2) % 3; this.q4(face(n, s, a, -1, b, -1), face(n, s, a, 1, b, -1), face(n, s, a, 1, b, 1), face(n, s, a, -1, b, 1)); }
    if (r > 0) { // the faces' corners once more, as the two sides of every edge: normals of both, so the cut looks round
      const ids: number[] = [];
      /** corner q of face n; `of`: the face along the grain whose place in the strip it takes (the strip's two ends meet at corner +a -b) */
      const e1 = (n: number, s: number, q: number[], of: number, os: number): number => {
        const a = (n + 1) % 3, b = (n + 2) % 3, end = of === B && os < 0 && q[A] > 0 ? 24 : 0, k = n * 8 + (s + 1) * 2 + (q[a] + 1) + (q[b] + 1) / 2 + end;
        if (ids[k] !== undefined) return ids[k];
        const p = pt(n, s, a, q[a], b, q[b]), N: P3 = [0, 0, 0], d = sub(p, C); N[n] = s;
        const c: P3 = [q[0] * h[0], q[1] * h[1], q[2] * h[2]], u = around(of, os, c), slip = n === A ? (d[B] - c[B]) * (s > 0 ? 1 : -1) : n === B ? (d[A] - c[A]) * (s > 0 ? -1 : 1) : 0;
        return (ids[k] = this.v(p, N, ou + u + slip, ow + d[g] + h[g], 1, tch(p)));
      };
      for (let e = 0; e < 3; e++) { const a = (e + 1) % 3, b = (e + 2) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const c = (k: number) => { const q = [0, 0, 0]; q[e] = k; q[a] = s; q[b] = t; return q; }, [of, os] = e === g ? (s > 0 && t < 0 ? [A, 1] : [a, s]) : a === g ? [b, t] : [a, s];
        this.q4(e1(a, s, c(-1), of, os), e1(a, s, c(1), of, os), e1(b, t, c(1), of, os), e1(b, t, c(-1), of, os));
      } }
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const q = [i, j, k]; this.t(e1(0, i, q, A, q[A]), e1(1, j, q, A, q[A]), e1(2, k, q, A, q[A])); }
    }
    this.kind = keep.k; this.rgb = keep.c;
    return this;
  }
  /** Square bar from p to q, `w` wide and `h` high (towards `up`). */
  bar(p: P3, q: P3, w: number, h: number, o: BoxOpts = {}, up: P3 = [0, 1, 0]): this {
    const d = norm(sub(q, p)), s = norm(Math.abs(dot(d, up)) > 0.999 ? [1, 0, 0] : cross(up, d)), t = cross(d, s), l = Math.hypot(...sub(q, p));
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...s), new THREE.Vector3(...t), new THREE.Vector3(...d)).setPosition((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
    this.stack.push(this.M.clone()); this.M.multiply(m); this.box(0, 0, 0, w, h, l, { grain: 'z', ...o }); this.M = this.stack.pop()!;
    return this;
  }

  /** Corners of a path rounded with radius `r`. */
  private fillet(p: P3[], r: number, closed: boolean): P3[] {
    if (r <= 0) return p;
    const out: P3[] = [], n = p.length, seg = this.lod ? 1 : 5;
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) { out.push(p[i]); continue; }
      const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], u = norm(sub(a, b)), w = norm(sub(c, b)), cs = dot(u, w), half = Math.acos(Math.max(-1, Math.min(1, cs))) / 2;
      if (half > 1.5) { out.push(b); continue; }
      const d = Math.min(r / Math.tan(half), Math.hypot(...sub(a, b)) * 0.49, Math.hypot(...sub(c, b)) * 0.49), A = mad(b, u, d), B = mad(b, w, d);
      for (let k = 0; k <= seg; k++) { const t = k / seg, e = mad(mad([0, 0, 0], A, (1 - t) * (1 - t)), b, 2 * t * (1 - t)); out.push(mad(e, B, t * t)); } // a parabola is close enough to the arc
    }
    return out;
  }
  /** Bent steel tube along `p`; `bend` rounds its corners; `flat` squashes it sideways. */
  tube(p: P3[], r: number, o: { bend?: number; closed?: boolean; n?: number; cap?: boolean; touch?: number | ((t: number) => number); taper?: number } = {}): this {
    const n = this.lod ? Math.min(o.n ?? 4, 4) : o.n ?? 8, path = this.fillet(p, o.bend ?? 0, !!o.closed), m = path.length, [ou, ow] = this.off();
    let d = norm(sub(path[1], path[0])), s = norm(Math.abs(d[1]) > 0.9 ? cross([1, 0, 0], d) : cross([0, 1, 0], d)), len = 0;
    const rings: number[] = [], total = path.reduce((q, e, i) => (i ? q + Math.hypot(...sub(e, path[i - 1])) : 0), 0), count = o.closed ? m + 1 : m;
    for (let i = 0; i < count; i++) {
      const c = path[i % m], a = o.closed ? path[(i + m - 1) % m] : path[Math.max(i - 1, 0)], b = o.closed ? path[(i + 1) % m] : path[Math.min(i + 1, m - 1)];
      if (i) len += Math.hypot(...sub(c, path[(i - 1) % m]));
      d = norm(sub(b, a)); s = norm(mad(s, d, -dot(s, d))); const t = cross(d, s), R = r * lerp(1, o.taper ?? 1, total ? len / total : 0);
      rings.push(this.P.length / 3);
      const tch = typeof o.touch === 'function' ? o.touch(len / (total || 1)) : o.touch ?? this.touch;
      for (let j = 0; j <= n; j++) { const q = ((j + 0.5) / n) * Math.PI * 2, N = mad(mad([0, 0, 0], s, Math.cos(q)), t, Math.sin(q)); this.v(mad(c, N, R), N, ou + (j / n) * 6.283 * r, ow + len, 0.25, tch); }
    }
    for (let i = 1; i < count; i++) for (let j = 0; j < n; j++) this.q4(rings[i - 1] + j, rings[i - 1] + j + 1, rings[i] + j + 1, rings[i] + j);
    if (!o.closed && o.cap !== false && !this.lod) for (const [i, sg] of [[0, -1], [count - 1, 1]]) {
      const c = path[i], dd = norm(sub(path[i ? i : 1], path[i ? i - 1 : 0])), N = mad([0, 0, 0], dd, sg), ids: number[] = [];
      for (let j = 0; j < n; j++) { const k = (rings[i] + j) * 3; ids.push(this.v0(this.P[k], this.P[k + 1], this.P[k + 2], N, ou, ow)); }
      for (let j = 1; j + 1 < n; j++) this.t(ids[0], ids[j], ids[j + 1]); void c;
    }
    return this;
  }
  /** Vertex whose position is in the model's frame already. */
  private v0(x: number, y: number, z: number, n: P3, u: number, w: number): number {
    const i = this.v([0, 0, 0], n, u, w, 1); this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; return i;
  }

  /**
   * A cross-section (closed, points [side, up] in metres, flat between corners sharper than 50°) pulled along a path.
   * side = to the left of the way with y up. Curved benches, rails, kerbs.
   */
  sweep(sec: P2[], path: P3[], o: { cap?: boolean; touch?: (side: number, up: number) => number; r?: number } = {}): this {
    const S = this.lod || !o.r ? sec : roundPoly(sec, o.r), n = S.length, [ou, ow] = this.off(), m = path.length;
    // outline direction: make it counter-clockwise, outward normal = (dy, −dx)
    let ar = 0; for (let i = 0; i < n; i++) { const a = S[i], b = S[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
    const Q = ar < 0 ? [...S].reverse() : S, en = Q.map((a, i): P2 => { const b = Q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const el = Q.map((a, i) => Math.hypot(Q[(i + 1) % n][0] - a[0], Q[(i + 1) % n][1] - a[1]));
    const ref: P3 = Math.abs(norm(sub(path[m - 1], path[0]))[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0]; // upright parts have no `up` of their own
    const frames = path.map((c, i) => { const d = norm(sub(path[Math.min(i + 1, m - 1)], path[Math.max(i - 1, 0)])), s = norm(cross(ref, d)); return { c, s, u: cross(d, s), d }; });
    const at = (i: number, p: P2): P3 => mad(mad(frames[i].c, frames[i].s, p[0]), frames[i].u, p[1]), nr = (i: number, p: P2): P3 => mad(mad([0, 0, 0], frames[i].s, p[0]), frames[i].u, p[1]);
    let girth = 0;
    for (let e = 0; e < n; e++) {
      const a = Q[e], b = Q[(e + 1) % n], n0 = en[(e + n - 1) % n], n1 = en[e], n2 = en[(e + 1) % n], sm = (p: P2, q: P2): P2 => (p[0] * q[0] + p[1] * q[1] > 0.64 ? (() => { const l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1; return [(p[0] + q[0]) / l, (p[1] + q[1]) / l] as P2; })() : q);
      const small = el[e] < 0.012 ? 1 : 0, big0 = el[(e + n - 1) % n] > el[e] * 3, big2 = el[(e + 1) % n] > el[e] * 3, na = el[e] > 3 * el[(e + n - 1) % n] ? n1 : big0 ? n0 : sm(n0, n1), nb = el[e] > 3 * el[(e + 1) % n] ? n1 : big2 ? n2 : sm(n2, n1);
      let len = 0, p0 = -1;
      for (let i = 0; i < m; i++) {
        if (i) len += Math.hypot(...sub(path[i], path[i - 1]));
        const A = this.v(at(i, a), nr(i, na), ou + girth, ow + len, small, o.touch?.(a[0], a[1]) ?? this.touch); this.v(at(i, b), nr(i, nb), ou + girth + el[e], ow + len, small, o.touch?.(b[0], b[1]) ?? this.touch);
        if (i) this.q4(p0, p0 + 1, A + 1, A); p0 = A;
      }
      girth += el[e];
    }
    if (o.cap !== false) for (const i of [0, m - 1]) {
      const N = mad([0, 0, 0], frames[i].d, i ? 1 : -1), ids = Q.map((p) => this.v(at(i, p), N, ou + p[0], ow + p[1] * 0.3, 0.3));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(Q.map((p) => new THREE.Vector2(p[0], p[1])), [])) this.t(ids[a], ids[b], ids[c]);
    }
    return this;
  }

  /** Turned part about +y: profile [radius, height] from bottom to top, sharp where it bends by more than 40°. */
  lathe(prof: P2[], n = 20, o: { touch?: number } = {}): this {
    if (this.lod) prof = prof.filter((p, i) => !i || i === prof.length - 1 || Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]) > 0.016);
    const N = this.lod ? Math.max(6, Math.round(n * 0.4)) : n, [ou, ow] = this.off(), seg = prof.slice(1).map((b, i): P2 => { const a = prof[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    let len = 0;
    for (let e = 0; e < seg.length; e++) {
      const a = prof[e], b = prof[e + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue;
      const sm = (p: P2 | undefined, q: P2): P2 => (p && p[0] * q[0] + p[1] * q[1] > 0.76 ? [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] : q), na = sm(seg[e - 1], seg[e]), nb = sm(seg[e + 1], seg[e]), R = Math.max(a[0], b[0]), edge = l < 0.01 ? 1 : 0, s0 = this.P.length / 3;
      for (let j = 0; j <= N; j++) { const t = (j / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); this.v([a[0] * c, a[1], a[0] * s], [na[0] * c, na[1], na[0] * s], ou + t * R, ow + len, edge, o.touch); this.v([b[0] * c, b[1], b[0] * s], [nb[0] * c, nb[1], nb[0] * s], ou + t * R, ow + len + l, edge, o.touch); }
      for (let j = 0; j < N; j++) { const q = s0 + j * 2; this.q4(q, q + 2, q + 3, q + 1); }
      len += l;
    }
    return this;
  }

  /** Moulded shell: a surface p(u, v) with a thickness and rounded rims; `hole` leaves cells out. The side of ∂u × ∂v is the front. */
  sheet(f: (u: number, v: number) => P3, nu: number, nv: number, th: number, o: { hole?: (u: number, v: number) => boolean; touch?: (u: number, v: number) => number; su?: number; sv?: number; /** pattern by true length along the surface, from its middle line */ arc?: boolean; /** nobody sees the back */ one?: boolean } = {}): this {
    const k = this.lod ? 0.45 : 1, A = Math.max(2, Math.round(nu * k)), B = Math.max(2, Math.round(nv * k)), [ou, ow] = this.off(), hole = this.lod ? undefined : o.hole, e = 1e-3;
    const p: P3[] = [], n: P3[] = [], W = o.su ?? 0.45, H = o.sv ?? 0.8, id = (i: number, j: number) => j * (A + 1) + i;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) {
      const u = i / A, v = j / B, u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
      p.push(f(u, v)); n.push(norm(cross(sub(f(u1, v), f(u0, v)), sub(f(u, v1), f(u, v0)))));
    }
    const dist = (a: number, b: number): number => Math.hypot(...sub(p[a], p[b])), c0 = A >> 1, tu = p.map((_, q) => (q % (A + 1)) / A * W), tv = p.map((_, q) => (Math.floor(q / (A + 1)) / B) * H);
    if (o.arc) for (let j = 0, l = 0; j <= B; j++) { if (j) l += dist(id(c0, j), id(c0, j - 1)); for (const s of [1, -1]) for (let i = c0, w = 0; i >= 0 && i <= A; i += s) { if (i !== c0) w += dist(id(i, j), id(i - s, j)); tu[id(i, j)] = W / 2 + s * w; } for (let i = 0; i <= A; i++) tv[id(i, j)] = l; }
    const at = (q: number, s: number): P3 => mad(p[q], n[q], (s * th) / 2), on = (i: number, j: number) => i >= 0 && j >= 0 && i < A && j < B && !hole?.((i + 0.5) / A, (j + 0.5) / B);
    for (const s of o.one ? [1] : [1, -1]) {
      const b0 = this.P.length / 3;
      for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const q = id(i, j); this.v(at(q, s), s > 0 ? n[q] : mad([0, 0, 0], n[q], -1), ou + tu[q], ow + tv[q], 0, o.touch?.(i / A, j / B)); }
      for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) if (on(i, j)) this.q4(b0 + id(i, j), b0 + id(i + 1, j), b0 + id(i + 1, j + 1), b0 + id(i, j + 1));
    }
    if (this.lod || o.one) return this;
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) if (on(i, j)) for (const [di, dj, a, b] of [[-1, 0, id(i, j), id(i, j + 1)], [1, 0, id(i + 1, j), id(i + 1, j + 1)], [0, -1, id(i, j), id(i + 1, j)], [0, 1, id(i, j + 1), id(i + 1, j + 1)]]) if (!on(i + di, j + dj)) {
      const mid = mad(mad(mad([0, 0, 0], p[id(i, j)], 0.25), p[id(i + 1, j)], 0.25), mad(p[id(i, j + 1)], p[id(i + 1, j + 1)], 1), 0.25);
      const ed = norm(sub(p[b], p[a])), out = (q: number): P3 => { const c = norm(cross(ed, n[q])); return dot(c, sub(mad(mad([0, 0, 0], p[a], 0.5), p[b], 0.5), mid)) < 0 ? mad([0, 0, 0], c, -1) : c; }, oa = out(a), ob = out(b), uw = (q: number): P2 => [ou + ((q % (A + 1)) / A) * W, ow + (Math.floor(q / (A + 1)) / B) * H];
      if (th < 0.012) { const mk = (q: number, d: P3, s: number) => this.v(at(q, s), norm(mad(d, n[q], s * 0.6)), uw(q)[0] + s * th * 0.5, uw(q)[1] + s * th * 0.5, 1), a1 = mk(a, oa, 1), b1 = mk(b, ob, 1), b0 = mk(b, ob, -1), a0 = mk(a, oa, -1); this.q4(a1, b1, b0, a0); continue; }
      const row = (s: number): [number, number] => { const mk = (q: number, d: P3) => this.v(s ? at(q, s) : mad(p[q], d, th * 0.45), s ? mad([0, 0, 0], n[q], s) : d, uw(q)[0] + s * th * 0.5, uw(q)[1] + s * th * 0.5, 0.4); return [mk(a, oa), mk(b, ob)]; };
      const r0 = row(1), r1 = row(0), r2 = row(-1); this.q4(r0[0], r0[1], r1[1], r1[0]); this.q4(r1[0], r1[1], r2[1], r2[0]);
    }
    return this;
  }

  /** Flat board of any outline [x, z] lying at y0…y1, edges taken off by `r`; the sides may be of another material (edge band, ply). */
  plate(poly: P2[], y0: number, y1: number, o: { r?: number; grain?: 'x' | 'z'; side?: [Kind, string]; touch?: (x: number, z: number) => number } = {}): this {
    let ar = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; ar += a[0] * b[1] - b[0] * a[1]; }
    const Q = ar < 0 ? [...poly].reverse() : poly, n = Q.length, r = this.lod ? 0 : o.r ?? 0.002, [ou, ow] = this.off(), gz = o.grain === 'z';
    const en = Q.map((a, i): P2 => { const b = Q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const vn = Q.map((_, i): P2 => { const p = en[(i + n - 1) % n], q = en[i], l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1; return [(p[0] + q[0]) / l, (p[1] + q[1]) / l]; }), cn = Q.map((_, i) => en[(i + n - 1) % n][0] * en[i][0] + en[(i + n - 1) % n][1] * en[i][1]);
    const ins = Q.map((p, i): P2 => { const k = r / Math.max(0.5, Math.sqrt((1 + cn[i]) / 2)); return [p[0] - vn[i][0] * k, p[1] - vn[i][1] * k]; });
    let mx = 9, mz = 9; for (const p of Q) { mx = Math.min(mx, p[0]); mz = Math.min(mz, p[1]); }
    const uv = (p: P2): P2 => (gz ? [ou + p[0] - mx, ow + p[1] - mz] : [ou + p[1] - mz, ow + p[0] - mx]), tri = THREE.ShapeUtils.triangulateShape(ins.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const s of [1, -1]) { const ids = ins.map((p) => this.v([p[0], s > 0 ? y1 : y0, p[1]], [0, s, 0], ...uv(p), 0, o.touch?.(p[0], p[1]))); for (const [a, b, c] of tri) this.t(ids[a], ids[b], ids[c]); }
    const keep = { k: this.kind, c: this.rgb }; if (o.side) this.mat(o.side[0], o.side[1], { touch: this.touch });
    let len = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, l = Math.hypot(Q[j][0] - Q[i][0], Q[j][1] - Q[i][1]), na = cn[i] > 0.7 ? vn[i] : en[i], nb = cn[j] > 0.7 ? vn[j] : en[i];
      if (ow + len + l > UV_M - 0.1) len = 0;
      const row = (y: number, p: P2[], up: number, e: number): [number, number] => [this.v([p[i][0], y, p[i][1]], up ? [0, up, 0] : [na[0], 0, na[1]], ou + y, ow + len, e), this.v([p[j][0], y, p[j][1]], up ? [0, up, 0] : [nb[0], 0, nb[1]], ou + y, ow + len + l, e)];
      const a = row(y0 + r, Q, 0, 0), b = row(y1 - r, Q, 0, 0); this.q4(a[0], a[1], b[1], b[0]);
      if (r > 0) { const a1 = row(y0 + r, Q, 0, 1), a0 = row(y0, ins, -1, 1), b1 = row(y1 - r, Q, 0, 1), b0 = row(y1, ins, 1, 1); this.q4(a0[0], a0[1], a1[1], a1[0]); this.q4(b1[0], b1[1], b0[1], b0[0]); }
      len += l;
    }
    this.kind = keep.k; this.rgb = keep.c;
    return this;
  }

  /** Upholstery: a block with round edges (radius r) whose top swells by `puff`. Centre, then sizes. */
  cushion(x: number, y: number, z: number, sx: number, sy: number, sz: number, r: number, puff = 0.01, o: { touch?: (x: number, z: number) => number; /** squares along an edge */ n?: number } = {}): this {
    if (this.lod && Math.min(sx, sy, sz) < 0.07) return this.box(x, y, z, sx, sy, sz, { touch: o.touch && ((a, _b, c) => o.touch!(a, c)) });
    const n = this.lod ? 3 : o.n ?? 7, h = [sx / 2, sy / 2, sz / 2], map = new Map<string, number>(), pos: P3[] = [], tri: number[][] = [], [ou, ow] = this.off();
    const c1 = (k: number, a: number): number => { // rows crowd towards the rounded edges
      const t = (k / n) * 2 - 1, q = Math.abs(t), R = Math.min(r, h[a]), e = this.lod ? 0.34 : 0.43; return Math.sign(t) * (q > 1 - e * 2 * 0.999 && !this.lod ? h[a] - R + R * Math.sin(((q - (1 - e * 2)) / (e * 2)) * (Math.PI / 2)) * 1 : this.lod ? q * h[a] : (q / (1 - e * 2)) * (h[a] - R)); };
    const id = (i: number, j: number, k: number): number => {
      const key = `${i},${j},${k}`; let q = map.get(key); if (q !== undefined) return q;
      const p: P3 = [c1(i, 0), c1(j, 1), c1(k, 2)], R = Math.min(r, h[0], h[1], h[2]), inner = p.map((v, a) => Math.sign(v) * Math.min(Math.abs(v), h[a] - R)) as P3, d = norm(sub(p, inner)), on = Math.hypot(...sub(p, inner)) > 1e-6, s: P3 = on ? mad(inner, d, R) : p;
      const bx = 1 - (s[0] / h[0]) ** 2, bz = 1 - (s[2] / h[2]) ** 2; if (s[1] > 0) s[1] += puff * Math.sqrt(Math.max(0, bx * bz)) * (s[1] / h[1]);
      q = pos.length; pos.push([s[0] + x, s[1] + y, s[2] + z]); map.set(key, q); return q;
    };
    for (let a = 0; a < 3; a++) for (const s of [0, n]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const g = (u: number, w: number) => { const q = [0, 0, 0]; q[a] = s; q[(a + 1) % 3] = u; q[(a + 2) % 3] = w; return id(q[0], q[1], q[2]); }; tri.push([g(i, j), g(i + 1, j), g(i + 1, j + 1)], [g(i, j), g(i + 1, j + 1), g(i, j + 1)]); }
    const nn = pos.map((): P3 => [0, 0, 0]), C: P3 = [x, y, z];
    for (const t of tri) { const c = cross(sub(pos[t[1]], pos[t[0]]), sub(pos[t[2]], pos[t[0]])), m = mad(mad(pos[t[0]], pos[t[1]], 1), pos[t[2]], 1), sg = dot(c, sub([m[0] / 3, m[1] / 3, m[2] / 3], C)) < 0 ? -1 : 1; for (const q of t) nn[q] = mad(nn[q], c, sg); }
    const b = this.P.length / 3;
    pos.forEach((p, i) => { const N = norm(nn[i]), d = sub(p, C), dn = h[1] - d[1]; this.v(p, N, ou + h[0] + d[0] + (Math.abs(N[0]) > 0.7 ? Math.sign(d[0]) * dn : 0) + 0.2, ow + h[2] + d[2] + (Math.abs(N[2]) > 0.7 ? Math.sign(d[2]) * dn : 0) + 0.2, 0.15, o.touch?.(d[0], d[2])); });
    for (const t of tri) this.t(b + t[0], b + t[1], b + t[2]);
    return this;
  }

  /** One leaf: root, direction, blade half width, droop at the tip; two-sided, folded along its rib. */
  leaf(p: P3, d: P3, up: P3, len: number, w: number, droop: number, fold = 0.35): void {
    const s = norm(cross(d, up)), u = norm(cross(s, d)), m = mad(mad(p, d, len * 0.42), u, -droop * 0.16), t = mad(mad(p, d, len * 0.97), u, -droop), L = mad(mad(m, s, -w), u, w * fold), R = mad(mad(m, s, w), u, w * fold), [ou, ow] = [1, 1];
    for (const sg of [1, -1]) {
      const nl = norm(mad(mad([0, 0, 0], u, sg), s, sg * fold)), nr = norm(mad(mad([0, 0, 0], u, sg), s, -sg * fold)), nm: P3 = mad([0, 0, 0], u, sg);
      const a = this.v(p, nm, ou, ow, 1), b = this.v(L, nl, ou - w, ow + len * 0.4, 0), c = this.v(t, nm, ou, ow + len, 0.6), e = this.v(R, nr, ou + w, ow + len * 0.4, 0), r = this.v(m, nm, ou, ow + len * 0.4, 1);
      if (this.lod) { this.t(a, b, c); this.t(a, c, e); } else { this.t(a, b, r); this.t(r, b, c); this.t(a, r, e); this.t(r, c, e); }
    }
  }

  /** Free per-vertex touch-up of everything so far: `f(x, y, z, kind)` returns a new touch value or undefined. */
  handle(f: (x: number, y: number, z: number, kind: number) => number | undefined): this {
    for (let i = 0; i < this.P.length / 3; i++) { const t = f(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2], this.F[i * 4]); if (t !== undefined) this.F[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, t)) * 255); }
    return this;
  }

  /** How shut in each corner is, from a coarse grid of the model itself (2.5 cm) and the floor. */
  private occlude(): void {
    const P = this.P, I = this.I, n = P.length / 3, S = 0.025, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n * 3; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
    const D = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / S) + 3), grid = new Uint8Array(D[0] * D[1] * D[2]), cell = (x: number, y: number, z: number) => Math.floor((x - lo[0]) / S + 1) + D[0] * (Math.floor((y - lo[1]) / S + 1) + D[1] * Math.floor((z - lo[2]) / S + 1));
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
      const m = Math.max(1, Math.ceil(Math.hypot(...e1) / 0.018)), k = Math.max(1, Math.ceil(Math.hypot(...e2) / 0.018));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= k; j++) { const u = i / m, v = j / k; if (u + v <= 1.0001) grid[cell(P[a] + e1[0] * u + e2[0] * v, P[a + 1] + e1[1] * u + e2[1] * v, P[a + 2] + e1[2] * u + e2[2] * v)] = 1; }
    }
    const dirs: P3[] = []; for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    for (let i = 0; i < n; i++) {
      const N: P3 = [this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]], o: P3 = mad([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], N, 0.03); let sum = 0, hit = 0;
      for (const d of dirs) {
        const c = dot(d, N); if (c < 0.12) continue; sum += c;
        for (let s = 0; s < 7; s++) { const q = mad(o, d, 0.02 + s * 0.045); if (q[1] < 0 && !this.hung) { hit += c * (1 - s / 8); break; } if (q[0] < lo[0] || q[1] < lo[1] || q[2] < lo[2] || q[0] > hi[0] || q[1] > hi[1] || q[2] > hi[2]) continue; if (grid[cell(q[0], q[1], q[2])]) { hit += c * (1 - s / 8); break; } }
      }
      this.F[i * 4 + 1] = Math.round(255 * Math.max(0.12, 1 - (1.05 * hit) / (sum || 1)));
    }
  }

  /** The finished geometry: position, normal, uv, color (sRGB; alpha 255 = takes the placement's colour), fu (kind, ao, edge, touch). */
  finish(): THREE.BufferGeometry {
    this.occlude();
    const g = new THREE.BufferGeometry(), n = this.P.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.N), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.U), 2));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.C), 4, true));
    g.setAttribute('fu', new THREE.BufferAttribute(new Uint8Array(this.F), 4, false));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

/** Corners of a cross-section rounded with two cuts each. */
function roundPoly(p: P2[], r: number): P2[] {
  const out: P2[] = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, d = Math.min(r, la * 0.45, lc * 0.45);
    const A: P2 = [b[0] + ((a[0] - b[0]) / la) * d, b[1] + ((a[1] - b[1]) / la) * d], B: P2 = [b[0] + ((c[0] - b[0]) / lc) * d, b[1] + ((c[1] - b[1]) / lc) * d];
    for (const t of [0, 0.5, 1]) out.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * b[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * b[1] + t * t * B[1]]);
  }
  return out;
}
