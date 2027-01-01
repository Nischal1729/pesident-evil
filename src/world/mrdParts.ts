import * as THREE from 'three';
import { GeoBuffer, InteriorKit, PlanFrame } from './buildings';
import { col, type DetailKey } from './kit';
import { MRD_FRAME, type V2 } from './layout';
import { marbleSheet } from './mrdShell';
import { mulberry, type UV } from './mrdSigns';
import { quad3, type P3 } from './shapes';

/** Pieces the rooms of the MRD block are put together from (mrdInterior.ts, mrdLobby.ts, mrdLibrary.ts). Plan points are (s, t) of layout.ts mrdAt. */
export const F = new PlanFrame(MRD_FRAME.origin, MRD_FRAME.u, MRD_FRAME.n);
/** Frame-aligned rectangle in plan (collision helper). */
export const R = (s0: number, t0: number, s1: number, t1: number): V2[] => F.rect(s0, t0, s1, t1);
export const xyz = (s: number, y: number, t: number): P3 => { const p = F.at(s, t); return [p[0], y, p[1]]; };

// palette, from frames in daylight (2025 tour 4:13–5:28). The render material darkens bright paint a little: these are set above it
const bright = (h: string, k = 1.24): THREE.Color => col(h).multiplyScalar(k);
export const CREAM = bright('#f2e7cd'), COLUMN = bright('#f3e7c8'), WHITE = bright('#f6f4ef'), CEIL = bright('#f4f2ec'), YELLOW = bright('#e9b62b', 1.05);
export const NAVY = col('#2c394e'), NAVY_D = col('#15191f'), INK = col('#131416'), SKIRT = col('#1c211f'), BAND = col('#27302c'), LEAF = col('#17181a'), STEEL = col('#9aa1a6'), RAIL = col('#191b1e'), GLASS = col('#59655f'), TREAD = col('#474d4b'), RED = col('#c41f33');

/** Objects every part writes into: the merged kit, the sign quads and the windows that show daylight. */
export interface Mrd { k: InteriorKit; signs: GeoBuffer; view: GeoBuffer; marble: GeoBuffer }

/** One face of a wall, from a to b in plan, looking at the side where `inn` lies. u runs along it, o out of it. */
export class Face {
  readonly A: V2; readonly len: number; readonly ux: number; readonly uz: number; readonly nx: number; readonly nz: number; readonly rot: number;
  constructor(readonly m: Mrd, a: V2, b: V2, inn: V2) {
    const p = F.at(a[0], a[1]), q = F.at(b[0], b[1]), c = F.at(inn[0], inn[1]), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    this.A = p; this.len = l; this.ux = (q[0] - p[0]) / l; this.uz = (q[1] - p[1]) / l;
    const e = (c[0] - p[0]) * -this.uz + (c[1] - p[1]) * this.ux >= 0 ? 1 : -1;
    this.nx = -this.uz * e; this.nz = this.ux * e; this.rot = Math.atan2(-this.uz, this.ux);
  }
  at(u: number, o = 0): V2 { return [this.A[0] + this.ux * u + this.nx * o, this.A[1] + this.uz * u + this.nz * o]; }
  box(key: DetailKey, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color): void {
    const p = this.at((u0 + u1) / 2, (o0 + o1) / 2); this.m.k.b(key).box(p[0], (y0 + y1) / 2, p[1], Math.abs(u1 - u0), y1 - y0, Math.abs(o1 - o0), this.rot, c, 0.5);
  }
  /** Box whose long upper edges are eased (sills, shelves, frames seen from close by). */
  soft(key: DetailKey, u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color, b = 0.012): void {
    const p = this.at((u0 + u1) / 2, (o0 + o1) / 2); this.m.k.b(key).softBox(p[0], (y0 + y1) / 2, p[1], u1 - u0, y1 - y0, Math.abs(o1 - o0), this.rot, c, 0.5, 'x', b);
  }
  block(u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, tag: string, mat: 'concrete' | 'metal' | 'wood' = 'concrete'): void {
    this.m.k.kit.collision.addPolygon([this.at(u0, o0), this.at(u1, o0), this.at(u1, o1), this.at(u0, o1)], y1 - y0, mat, tag, y0);
  }
  /** The wall itself, behind its face, with openings [u0, u1, y0, y1]. */
  wall(y0: number, y1: number, thick: number, c: THREE.Color, openings: [number, number, number, number][] = [], tag: string | null = 'mrd:wall'): void {
    const piece = (u0: number, u1: number, a: number, b: number): void => { if (u1 - u0 < 0.01 || b - a < 0.01) return; this.box('plaster', u0, u1, a, b, -thick, 0, c); if (tag) this.block(u0, u1, a, b, -thick, 0, tag); };
    let d = 0;
    for (const [a, b, c0, c1] of openings.slice().sort((p, q) => p[0] - q[0])) { const u0 = Math.max(0, a), u1 = Math.min(this.len, b); piece(d, u0, y0, y1); piece(u0, u1, y0, c0); piece(u0, u1, c1, y1); d = u1; }
    piece(d, this.len, y0, y1);
  }
  /** Paint on the face, in front of whatever wall stands behind it. */
  paint(u0: number, u1: number, y0: number, y1: number, c: THREE.Color, o = 0.004): void {
    const a = this.at(u0, o), b = this.at(u1, o); quad3(this.m.k.b('plaster'), [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [this.nx, 0, this.nz], c);
  }
  private tex(g: GeoBuffer, uv: UV, u0: number, u1: number, y0: number, y1: number, o: number): void {
    // (read from in front, a face's u may run to the left)
    const flip = this.ux * this.nz - this.uz * this.nx < 0, a = this.at(flip ? u1 : u0, o), b = this.at(flip ? u0 : u1, o), v = (p: V2, y: number, s: number, t: number): number => g.vert(p[0], y, p[1], this.nx, 0, this.nz, s, t);
    const i = [v(a, y0, uv[0], uv[1]), v(b, y0, uv[2], uv[1]), v(b, y1, uv[2], uv[3]), v(a, y1, uv[0], uv[3])];
    g.quad(i[0], i[1], i[2], i[3]);
  }
  sign(uv: UV, u: number, y: number, w: number, h: number, o = 0.006): void { this.tex(this.m.signs, uv, u - w / 2, u + w / 2, y - h / 2, y + h / 2, o); }
  /** Door plate: a thin black board with the lettering on it. */
  plate(uv: UV, u: number, y: number, w = 0.78, h = 0.21): void { this.box('metal', u - w / 2, u + w / 2, y - h / 2, y + h / 2, 0, 0.018, INK); this.sign(uv, u, y, w, h, 0.021); }
  skirt(gaps: V2[] = [], y = 0, c = SKIRT): void { let d = 0; for (const [a, b] of [...gaps, [this.len, this.len]]) { if (a - d > 0.02) this.soft('polished', d, a, y, y + 0.12, 0, 0.022, c, 0.008); d = b; } }
  /** Black steel window in front of a solid wall: deep reveal, mullions every `w` m, a transom, curtains or sheets of paper behind the panes. `bars`: 'v' upright grille, 'x' square grille, 'l' glass louvres. */
  window(u0: number, u1: number, y0: number, y1: number, o: { w?: number; transom?: number; bars?: 'v' | 'x' | 'l'; paper?: number; c?: THREE.Color; sill?: boolean; d?: number } = {}): void {
    const n = Math.max(1, Math.round((u1 - u0) / (o.w ?? 0.62))), f = 0.045, d = o.d ?? 0.05, fr = (a: number, b: number, p: number, q: number, e = d): void => this.box('metal', a, b, p, q, 0, e, INK);
    this.box('glass', u0 + 0.01, u1 - 0.01, y0 + 0.01, y1 - 0.01, 0, 0.014, o.c ?? GLASS);
    fr(u0 - f, u0 + f * 0.5, y0 - f, y1 + f); fr(u1 - f * 0.5, u1 + f, y0 - f, y1 + f); fr(u0, u1, y0 - f, y0 + f * 0.5); fr(u0, u1, y1 - f * 0.5, y1 + f);
    for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; fr(u - 0.022, u + 0.022, y0, y1, d * 0.8); }
    if (o.transom) fr(u0, u1, o.transom - 0.022, o.transom + 0.022, d * 0.8);
    if (o.bars === 'v') for (let u = u0 + 0.1; u < u1 - 0.04; u += 0.115) this.box('metal', u - 0.007, u + 0.007, y0, y1, 0.016, 0.03, INK);
    if (o.bars === 'x') { for (let u = u0 + (u1 - u0) / 2 + 0.07; u < u1 - 0.03; u += 0.09) this.box('metal', u - 0.006, u + 0.006, y0, y1, 0.016, 0.028, STEEL); for (let y = y0 + 0.09; y < y1 - 0.03; y += 0.09) this.box('metal', u0 + (u1 - u0) / 2, u1, y - 0.006, y + 0.006, 0.016, 0.026, STEEL); }
    if (o.bars === 'l') for (let y = y0 + 0.12; y < y1 - 0.05; y += 0.125) this.box('metal', u0, u1, y - 0.005, y + 0.005, 0.014, 0.034, RAIL);
    if (o.paper) { const r = mulberry(o.paper); for (let i = 0; i < 2 + (o.paper % 3); i++) { const u = u0 + 0.14 + r() * (u1 - u0 - 0.42), y = y0 + 0.16 + r() * Math.max(0.1, y1 - y0 - 0.9); this.box('plaster', u, u + 0.2, y, y + 0.28, 0.014, 0.017, WHITE); } }
    if (o.sill) this.soft('polished', u0 - 0.08, u1 + 0.08, y0 - f - 0.035, y0 - f, 0, 0.1, SKIRT);
  }
  /** Black-framed strip of glass under the ceiling. */
  ribbon(u0: number, u1: number, y0: number, y1: number, w = 1.35, glass = GLASS): void {
    const n = Math.max(1, Math.round((u1 - u0) / w)); this.box('glass', u0, u1, y0, y1, 0, 0.012, glass);
    for (const y of [y0, y1]) this.box('metal', u0, u1, y - 0.035, y + 0.035, 0, 0.05, INK);
    for (let i = 0; i <= n; i++) { const u = Math.min(u1 - 0.03, Math.max(u0 + 0.03, u0 + ((u1 - u0) * i) / n)); this.box('metal', u - 0.03, u + 0.03, y0, y1, 0, 0.045, INK); }
  }
  /** Black office door: steel frame, glass over it, a long steel handle on the leaf, the plate over the frame, a mat before it. */
  door(u: number, y: number, uv?: UV, o: { w?: number; mat?: boolean; emblem?: boolean } = {}): void {
    const w = (o.w ?? 1.0) / 2, f = 0.06; for (const e of [-1, 1]) this.soft('metal', u + e * (w + f / 2) - f / 2, u + e * (w + f / 2) + f / 2, y, y + 2.62, 0, 0.07, INK, 0.008);
    this.box('metal', u - w, u + w, y + 2.56, y + 2.62, 0, 0.07, INK); this.box('metal', u - w, u + w, y + 2.14, y + 2.2, 0, 0.07, INK); this.box('glass', u - w, u + w, y + 2.2, y + 2.56, 0, 0.02, GLASS);
    this.box('wood', u - w, u + w, y + 0.012, y + 2.14, 0, 0.045, LEAF); this.box('metal', u + w * 0.02, u + w * 0.2, y + 0.45, y + 1.86, 0.045, 0.056, STEEL); this.box('metal', u + w * 0.09, u + w * 0.13, y + 0.45, y + 1.86, 0.056, 0.06, LEAF);
    this.box('metal', u - w + 0.07, u - w + 0.11, y + 0.94, y + 1.12, 0.045, 0.06, STEEL); this.pipe(u - w + 0.09, y + 1.05, 0.085, u - w + 0.21, y + 1.05, 0.085, 0.011, STEEL);
    if (o.emblem) { const p = this.at(u, 0.03); gear(this, p, y + 2.38); }
    if (uv) this.plate(uv, u, y + 2.77); if (o.mat !== false) this.box('dark', u - w - 0.02, u + w + 0.02, y + 0.008, y + 0.022, 0.08, 0.72, col('#26221f'));
  }
  pipe(u0: number, y0: number, o0: number, u1: number, y1: number, o1: number, r: number, c: THREE.Color): void { const a = this.at(u0, o0), b = this.at(u1, o1); tube(this.m.k.b('metal'), [a[0], y0, a[1]], [b[0], y1, b[1]], r, c); }
  /** Framed board or picture hanging on the face. */
  board(uv: UV, u: number, y: number, w: number, h: number, frame = STEEL, b = 0.03): void {
    for (const e of [-1, 1]) { this.soft('metal', u - w / 2 - b, u + w / 2 + b, e > 0 ? y + h / 2 : y - h / 2 - b, e > 0 ? y + h / 2 + b : y - h / 2, 0, 0.045, frame, 0.006); this.box('metal', e > 0 ? u + w / 2 : u - w / 2 - b, e > 0 ? u + w / 2 + b : u - w / 2, y - h / 2, y + h / 2, 0, 0.045, frame); }
    this.box('wood', u - w / 2, u + w / 2, y - h / 2, y + h / 2, 0, 0.012, col('#7b5a3a')); this.sign(uv, u, y, w, h, 0.018);
  }
  /** A tall window that looks out: daylight and trees in `view`, black steel bars, louvres in one light, a sill. */
  outlook(u0: number, u1: number, y0: number, y1: number, rows: number[], n: number, seed = 0, louvre = true): void {
    const a = seed * 0.37, w = (u1 - u0) / 7.5; this.tex(this.m.view, [a, 0.02, a + w, 0.98], u0, u1, y0, y1, 0.012);
    const fr = (p: number, q: number, v0: number, v1: number, e = 0.07): void => this.box('metal', p, q, v0, v1, 0, e, INK); fr(u0 - 0.05, u0 + 0.03, y0 - 0.05, y1 + 0.05, 0.09); fr(u1 - 0.03, u1 + 0.05, y0 - 0.05, y1 + 0.05, 0.09); fr(u0, u1, y0 - 0.05, y0 + 0.03, 0.09); fr(u0, u1, y1 - 0.03, y1 + 0.05, 0.09);
    for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; fr(u - 0.03, u + 0.03, y0, y1); } for (const y of rows) fr(u0, u1, y - 0.03, y + 0.03);
    if (louvre && rows.length) { const q = seed % 2 ? 0 : n - 1, p0 = u0 + ((u1 - u0) * q) / n, p1 = p0 + (u1 - u0) / n; for (let y = rows[0] + 0.14; y < y1 - 0.06; y += 0.15) this.box('glass', p0 + 0.03, p1 - 0.03, y - 0.045, y + 0.045, 0.02, 0.05, col('#aebbb4')); }
    this.soft('polished', u0 - 0.06, u1 + 0.06, y0 - 0.085, y0 - 0.05, 0, 0.14, SKIRT);
  }
}
/** The gilded seal in the glass over the office doors. */
function gear(f: Face, p: V2, y: number): void { const g = f.m.k.b('metal'), c = col('#c9a13c'); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = a + 0.63, q = (r: number, t: number): P3 => [p[0] + f.ux * Math.cos(t) * r, y + Math.sin(t) * r, p[1] + f.uz * Math.cos(t) * r]; quad3(g, [q(0.025, a), q(0.06 + (i % 2) * 0.014, a), q(0.06 + (i % 2) * 0.014, b), q(0.025, b)], [f.nx, 0, f.nz], c); } }

/** Round bar between two points, six-sided and shaded round. */
export function tube(g: GeoBuffer, p: P3, q: P3, r: number, c: THREE.Color, n = 6): void {
  const a = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = a.length(); if (l < 1e-4) return; a.divideScalar(l);
  const e = new THREE.Vector3().crossVectors(a, Math.abs(a.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), f = new THREE.Vector3().crossVectors(a, e), id: number[] = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2, x = e.x * Math.cos(t) + f.x * Math.sin(t), y = e.y * Math.cos(t) + f.y * Math.sin(t), z = e.z * Math.cos(t) + f.z * Math.sin(t); for (const w of [p, q]) id.push(g.vert(w[0] + x * r, w[1] + y * r, w[2] + z * r, x, y, z, 0, 0, c)); }
  for (let i = 0; i < n; i++) g.quad(id[i * 2], id[i * 2 + 2], id[i * 2 + 3], id[i * 2 + 1]);
}

/** A solid standing on any outline, its upright corners rounded off (r m), with its collision. */
export function solid(m: Mrd, key: DetailKey, pts: V2[], y0: number, y1: number, c: THREE.Color, o: { r?: number; tag?: string | null; cap?: boolean; foot?: boolean; skip?: number[]; mat?: 'concrete' | 'metal' | 'wood' } = {}): void {
  const P = pts.map((p) => F.at(p[0], p[1])), n = P.length, b = m.k.b(key), r = o.r ?? 0.035; let area = 0;
  for (let i = 0; i < n; i++) { const a = P[i], q = P[(i + 1) % n]; area += a[0] * q[1] - q[0] * a[1]; }
  const sg = area > 0 ? 1 : -1, dir = P.map((a, i) => { const q = P[(i + 1) % n], l = Math.hypot(q[0] - a[0], q[1] - a[1]); return [(q[0] - a[0]) / l, (q[1] - a[1]) / l, l]; }), nr = dir.map(([x, z]) => [z * sg, -x * sg]);
  const wall = (a: V2, na: number[], q: V2, nq: number[], u0: number, u1: number): void => {
    const i = [b.vert(a[0], y0, a[1], na[0], 0, na[1], u0, y0 * 0.5, c), b.vert(q[0], y0, q[1], nq[0], 0, nq[1], u1, y0 * 0.5, c), b.vert(q[0], y1, q[1], nq[0], 0, nq[1], u1, y1 * 0.5, c), b.vert(a[0], y1, a[1], na[0], 0, na[1], u0, y1 * 0.5, c)];
    if (sg < 0) b.quad(i[0], i[1], i[2], i[3]); else b.quad(i[0], i[3], i[2], i[1]);
  };
  let u = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, h = (i + n - 1) % n, turn = (a: number, q: number): number => (dir[a][0] * dir[q][1] - dir[a][1] * dir[q][0]) * sg, ra = turn(h, i) > 0.05 ? Math.min(r, dir[i][2] * 0.4) : 0, rb = turn(i, j) > 0.05 ? Math.min(r, dir[i][2] * 0.4) : 0;
    const a: V2 = [P[i][0] + dir[i][0] * ra, P[i][1] + dir[i][1] * ra], q: V2 = [P[j][0] - dir[i][0] * rb, P[j][1] - dir[i][1] * rb], l = dir[i][2];
    if (!o.skip?.includes(i)) wall(a, nr[i], q, nr[i], (u + ra) * 0.5, (u + l - rb) * 0.5);
    if (rb > 0 && !o.skip?.includes(i) && !o.skip?.includes(j)) { // a rounded corner in two facets
      const rj = Math.min(r, dir[j][2] * 0.4), e: V2 = [P[j][0] + dir[j][0] * rj, P[j][1] + dir[j][1] * rj], w = nr[i][0] + nr[j][0], v = nr[i][1] + nr[j][1], k = Math.hypot(w, v) || 1, nm = [w / k, v / k], mid: V2 = [(q[0] + e[0]) / 2 + nm[0] * rb * 0.21, (q[1] + e[1]) / 2 + nm[1] * rb * 0.21];
      wall(q, nr[i], mid, nm, (u + l - rb) * 0.5, (u + l) * 0.5); wall(mid, nm, e, nr[j], (u + l) * 0.5, (u + l + rb) * 0.5);
    }
    u += l;
  }
  if (o.cap) m.k.b(key).flatPoly(P, y1, c, 0.5); if (o.foot) m.k.b(key).flatPoly(P, y0, c, 0.5, true);
  if (o.tag !== null) m.k.kit.collision.addPolygon(P, y1 - y0, o.mat ?? 'concrete', o.tag ?? 'mrd:wall', y0);
}

/** Round column, 24 sides: cream up to `y`, white above, a black ring at its foot. */
export function column(m: Mrd, s: number, t: number, y0: number, y1: number, r: number, cream = y1, ring = true): void {
  const p = F.at(s, t), g = m.k.b('plaster'), q = Math.min(cream, y1); if (q > y0) g.cylinder(p[0], y0, p[1], r, q - y0, 24, COLUMN, false); if (q < y1) { const b = Math.max(q, y0); g.cylinder(p[0], b, p[1], r - 0.02, y1 - b, 24, WHITE, false); if (q > y0) g.cylinder(p[0], q - 0.03, p[1], r, 0.03, 24, COLUMN, true, r - 0.02); }
  if (ring) m.k.b('polished').cylinder(p[0], y0, p[1], r + 0.02, 0.12, 24, SKIRT, true, r + 0.014);
  m.k.kit.collision.addCircle(p[0], p[1], r, y1 - y0, 'concrete', 'column', y0);
}

/** Black pipe railing along a line of plan points: posts, a handrail and `bars` thinner ones. y may differ at each point. `solid`: its height for the collision (pieces of a slope step along). */
export function railing(m: Mrd, pts: [number, number, number][], h = 1.0, bars = [0.36, 0.68], foot = 0, solidTag: string | null = 'mrd:rail', post = 1.15): void {
  const g = m.k.b('metal'), C = m.k.kit.collision;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], A = xyz(a[0], a[2], a[1]), B = xyz(b[0], b[2], b[1]), l = Math.hypot(B[0] - A[0], B[2] - A[2]); if (l < 0.03) continue;
    const up = (p: P3, d: number): P3 => [p[0], p[1] + d, p[2]], n = Math.max(1, Math.round(l / post)), L = (k: number): P3 => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k];
    tube(g, up(A, h), up(B, h), 0.026, RAIL); for (const q of bars) tube(g, up(A, q * h), up(B, q * h), 0.016, RAIL);
    for (let k = i ? 1 : 0; k <= n; k++) { const p = L(k / n); tube(g, up(p, foot), up(p, h), 0.021, RAIL); }
    if (solidTag) { const q = Math.abs(a[2] - b[2]) > 0.05 ? Math.max(1, Math.ceil(l / 0.55)) : 1, nx = (-(B[2] - A[2]) / l) * 0.04, nz = ((B[0] - A[0]) / l) * 0.04, dy = Math.abs(b[2] - a[2]) / q; for (let k = 0; k < q; k++) { const p = L(k / q), w = L((k + 1) / q); C.addPolygon([[p[0] + nx, p[2] + nz], [w[0] + nx, w[2] + nz], [w[0] - nx, w[2] - nz], [p[0] - nx, p[2] - nz]], h + dy, 'metal', solidTag, Math.min(p[1], w[1])); } }
  }
}

/** White marble slabs, 1.22 × 0.76 m, each its own cut of the shared sheet, clipped to a convex outline (2025 video 0:14–0:34). */
export function marble(m: Mrd, pts: V2[], y: number, tone = 1): void {
  const g = m.marble, r = mulberry(4242 + Math.round(pts[0][0] * 37 + pts[0][1] * 91)); let P = pts, area = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; } if (area < 0) P = P.slice().reverse();
  const s0 = Math.floor(Math.min(...P.map((p) => p[0])) / 1.22) * 1.22, s1 = Math.max(...P.map((p) => p[0])), t0 = Math.floor(Math.min(...P.map((p) => p[1])) / 0.76) * 0.76, t1 = Math.max(...P.map((p) => p[1]));
  for (let t = t0, j = 0; t < t1; t += 0.76, j++) for (let s = s0; s < s1; s += 1.22) {
    let Q: V2[] = [[s, t], [s + 1.22, t], [s + 1.22, t + 0.76], [s, t + 0.76]];
    for (let i = 0; i < P.length && Q.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = (q: V2): number => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), out: V2[] = []; for (let k = 0; k < Q.length; k++) { const p = Q[k], q = Q[(k + 1) % Q.length], dp = d(p), dq = d(q); if (dp >= 0) out.push(p); if (dp * dq < 0) { const f = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } } Q = out; }
    const u0 = r() * (1 - 1.22 / 2.4), v0 = 0.505 + r() * (0.49 - 0.76 / 2.4), fu = r() < 0.5, fv = r() < 0.5, c = new THREE.Color().setScalar((0.84 + r() * 0.08) * tone); if (Q.length < 3) continue;
    const id = Q.map((q) => { const p = F.at(q[0], q[1]), a = (q[0] - s) / 1.22, b = (q[1] - t) / 0.76; return g.vert(p[0], y, p[1], 0, 1, 0, u0 + ((fu ? 1 - a : a) * 1.22) / 2.4, v0 + ((fv ? 1 - b : b) * 0.76) / 2.4, c); });
    for (let i = 1; i + 1 < id.length; i++) g.tri(id[0], id[i], id[i + 1]); // (s, t) is a left-handed pair in the plan: counter-clockwise here faces up
  }
}
export function marbleMesh(m: Mrd, tex = marbleSheet()): void {
  const o = new THREE.Mesh(m.marble.toGeometry(), new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.22, metalness: 0, envMapIntensity: 0.8 }));
  o.name = 'mrd:marble'; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); m.k.extras.push(o);
}
/** Strip of black-green marble inlaid in the floor. */
export function inlay(m: Mrd, a: V2, b: V2, w: number, y: number, c = BAND): void { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (-(b[1] - a[1]) / l) * (w / 2), z = ((b[0] - a[0]) / l) * (w / 2); m.k.fflat('polished', [[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], y + 0.005, c, 2); }

/** Moulded red shell of a canteen seat: origin under its front edge, looking along +d (away from the table); k = plan axes. */
function shell(g: GeoBuffer, o: P3, d: V2, c: THREE.Color): void {
  const rows = [[-0.02, 0.405, 0.33], [0.015, 0.435, 0.41], [0.2, 0.415, 0.44], [0.33, 0.43, 0.45], [0.4, 0.5, 0.46], [0.435, 0.62, 0.44], [0.455, 0.72, 0.39], [0.465, 0.785, 0.28], [0.468, 0.805, 0.14]], E = [-1, -0.72, -0.3, 0.3, 0.72, 1];
  const V = (q: number, e: number): P3 => { const [f, h, w] = rows[q], a = Math.abs(e), rim = a * a * a, up = q > 4 ? 0 : 0.055 * rim, fw = q > 3 ? 0.055 * rim : 0; return [o[0] + d[0] * (f - fw) - d[1] * ((e * w) / 2), o[1] + h + up, o[2] + d[1] * (f - fw) + d[0] * ((e * w) / 2)]; };
  const N = rows.map((_, q) => E.map((e) => { const a = V(Math.max(0, q - 1), e), b = V(Math.min(rows.length - 1, q + 1), e), l = V(q, Math.max(-1, e - 0.28)), r = V(q, Math.min(1, e + 0.28)); return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(r[0] - l[0], r[1] - l[1], r[2] - l[2])).normalize(); }));
  for (const side of [1, -1]) { const id = rows.map((_, q) => E.map((e, i) => { const p = V(q, e), n = N[q][i]; return g.vert(p[0], p[1], p[2], n.x * side, n.y * side, n.z * side, 0, 0, c); })); for (let q = 0; q + 1 < rows.length; q++) for (let i = 0; i + 1 < E.length; i++) if (side > 0) g.quad(id[q][i], id[q + 1][i], id[q + 1][i + 1], id[q][i + 1]); else g.quad(id[q][i], id[q][i + 1], id[q + 1][i + 1], id[q + 1][i]); }
}
const frameC = col('#1d1f22');
/** Black granite table with six red seats on its steel frame, long side along s (tour 4:51). */
export function tableSet(m: Mrd, s: number, t: number, y: number): void {
  const { k } = m, g = k.b('metal'), p = F.at(s, t); k.b('polished').softBox(p[0], y + 0.735, p[1], 1.85, 0.035, 0.82, F.rot, col('#121314'), 0.5, 'x', 0.008);
  for (const ds of [-0.62, 0.62]) { k.fbox('metal', s + ds - 0.035, y + 0.03, t - 0.035, s + ds + 0.035, y + 0.71, t + 0.035, frameC); k.fbox('metal', s + ds - 0.03, y + 0.66, t - 0.34, s + ds + 0.03, y + 0.71, t + 0.34, frameC); k.fbox('metal', s + ds - 0.03, y + 0.02, t - 0.56, s + ds + 0.03, y + 0.07, t + 0.56, frameC); for (const e of [-0.52, 0.52]) { const q = F.at(s + ds, t + e); g.cylinder(q[0], y, q[1], 0.035, 0.02, 8, STEEL); } }
  k.fbox('metal', s - 0.9, y + 0.3, t - 0.03, s + 0.9, y + 0.36, t + 0.03, frameC);
  for (const e of [-1, 1]) for (const ds of [-0.62, 0, 0.62]) { k.fbox('metal', s + ds - 0.025, y + 0.3, t + e * 0.03, s + ds + 0.025, y + 0.35, t + e * 0.8, frameC); k.fbox('metal', s + ds - 0.1, y + 0.35, t + e * 0.62, s + ds + 0.1, y + 0.405, t + e * 0.84, frameC); const q = F.at(s + ds, t + e * 0.52), d: V2 = [F.n[0] * e, F.n[1] * e]; shell(g, [q[0], y, q[1]], d, RED); }
  k.kit.collision.addPolygon(R(s - 1.0, t - 1.0, s + 1.0, t + 1.0), 0.8, 'metal', 'prop', y);
}
/** Round glass table with six red seats. */
export function roundSet(m: Mrd, s: number, t: number, y: number): void {
  const { k } = m, g = k.b('metal'), p = F.at(s, t); k.b('glass').cylinder(p[0], y + 0.72, p[1], 0.62, 0.014, 28, col('#7f948c')); k.b('metal').cylinder(p[0], y + 0.712, p[1], 0.2, 0.01, 12, frameC);
  g.cylinder(p[0], y, p[1], 0.045, 0.71, 10, frameC, false);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.3, d: V2 = [Math.cos(a), Math.sin(a)], at = (r: number, h: number): P3 => [p[0] + d[0] * r, y + h, p[1] + d[1] * r]; g.beam(at(0.04, 0.33), at(1.0, 0.33), 0.05, 0.05, frameC); g.beam(at(0.84, 0.38), at(1.02, 0.38), 0.2, 0.05, frameC); if (i % 2) { g.beam(at(0.05, 0.05), at(0.72, 0.05), 0.05, 0.05, frameC); const q = at(0.7, 0); g.cylinder(q[0], y, q[2], 0.035, 0.03, 8, STEEL); } shell(g, at(0.74, 0), d, RED); }
  k.kit.collision.addCircle(p[0], p[1], 1.05, 0.8, 'metal', 'prop', y);
}

/** Row of black perforated steel seats on a beam (waiting hall 4:37), against a face. */
export function seatRow(f: Face, u: number, n: number, y: number, d = 0.1): void {
  const g = f.m.k.b('metal'), c = col('#2b2f33'), w = 0.56, L = n * w, P = (a: number, h: number, o: number): P3 => { const p = f.at(a, o); return [p[0], y + h, p[1]]; };
  g.beam(P(u - L / 2 + 0.1, 0.34, d + 0.34), P(u + L / 2 - 0.1, 0.34, d + 0.34), 0.06, 0.05, c);
  for (let i = 0; i < n; i++) { // a pan that turns up into the back
    const a = u - L / 2 + i * w + 0.03, b = a + w - 0.06, prof: V2[] = [[d + 0.6, 0.415], [d + 0.55, 0.435], [d + 0.2, 0.4], [d + 0.13, 0.44], [d + 0.03, 0.82], [d, 0.85]];
    for (let q = 0; q + 1 < prof.length; q++) { const [A, B] = [prof[q], prof[q + 1]], n3 = new THREE.Vector3(f.nx * (B[1] - A[1]), A[0] - B[0], f.nz * (B[1] - A[1])).normalize(); for (const e of [1, -1]) quad3(g, [P(a, A[1], A[0]), P(b, A[1], A[0]), P(b, B[1], B[0]), P(a, B[1], B[0])], [n3.x * e, n3.y * e, n3.z * e], c); }
    for (const e of [a - 0.02, b + 0.02]) if (i === 0 || e > b) { tube(g, P(e, 0.34, d + 0.3), P(e, 0.62, d + 0.34), 0.014, c); tube(g, P(e, 0.62, d + 0.14), P(e, 0.62, d + 0.52), 0.018, c); }
  }
  for (const a of [u - L / 2 + 0.3, u + L / 2 - 0.3]) { g.beam(P(a, 0.05, d + 0.34), P(a, 0.34, d + 0.34), 0.05, 0.05, c); g.beam(P(a, 0.03, d + 0.05), P(a, 0.03, d + 0.62), 0.05, 0.04, c); }
  f.block(u - L / 2, u + L / 2, y, y + 0.85, 0, d + 0.62, 'prop', 'metal');
}
/** Stack of black plastic chairs, or some turned over on each other (`n` chairs). */
export function chairStack(m: Mrd, s: number, t: number, y: number, n: number, yaw = 0, solidBlock = true): void {
  const g = m.k.b('dark'), c = col('#1a1b1e'), cs = Math.cos(yaw), sn = Math.sin(yaw), q = F.at(s, t), P = (a: number, h: number, b: number): P3 => [q[0] + a * cs - b * sn, y + h, q[1] + a * sn + b * cs];
  for (let i = 0; i < n; i++) { const z = i * 0.085, pf: [number, number][] = [[0.24, 0.43], [0.2, 0.45], [-0.14, 0.43], [-0.2, 0.47], [-0.25, 0.8], [-0.27, 0.86]]; for (let j = 0; j + 1 < pf.length; j++) { const [a, b] = [pf[j], pf[j + 1]], nn = new THREE.Vector3(...P(-0.22, a[1] + z, a[0])), e1 = new THREE.Vector3(...P(0.22, a[1] + z, a[0])).sub(nn), e2 = new THREE.Vector3(...P(-0.22, b[1] + z, b[0])).sub(nn), v = e1.cross(e2).normalize(); for (const e of [1, -1]) quad3(g, [P(-0.22, a[1] + z, a[0]), P(0.22, a[1] + z, a[0]), P(0.22, b[1] + z, b[0]), P(-0.22, b[1] + z, b[0])], [v.x * e, v.y * e, v.z * e], c); } }
  for (const a of [-0.2, 0.2]) for (const b of [-0.19, 0.2]) tube(g, P(a * 1.1, 0, b * 1.15), P(a, 0.44 + (n - 1) * 0.085, b), 0.014, c, 5);
  if (solidBlock) m.k.kit.collision.addCircle(q[0], q[1], 0.3, 0.85 + n * 0.07, 'wood', 'chair', y);
}
/** Black wall fan with a green hub on a bracket, tilted down. `p` its foot on the wall, `d` the way it looks. */
export function wallFan(m: Mrd, p: P3, d: V2): void {
  const g = m.k.b('metal'), dl = Math.hypot(d[0], d[1]), dx = d[0] / dl, dz = d[1] / dl, cs = Math.cos(0.32), sn = Math.sin(0.32), c: P3 = [p[0] + dx * 0.42, p[1] + 0.1, p[2] + dz * 0.42], n: P3 = [dx * cs, -sn, dz * cs], e1: P3 = [-dz, 0, dx], e2: P3 = [dx * sn, cs, dz * sn], GREEN = col('#1f9a50');
  const at = (a: number, r: number, o: number): P3 => [0, 1, 2].map((q) => c[q] + (e1[q] * Math.cos(a) + e2[q] * Math.sin(a)) * r + n[q] * o) as P3;
  tube(g, [p[0], p[1] - 0.28, p[2]], [c[0] - n[0] * 0.14, c[1] - 0.06, c[2] - n[2] * 0.14], 0.018, INK); g.beam([p[0] + dx * 0.02, p[1] - 0.34, p[2] + dz * 0.02], [p[0] + dx * 0.02, p[1] - 0.18, p[2] + dz * 0.02], 0.13, 0.05, GREEN); tube(g, at(0, 0, -0.2), at(0, 0, -0.02), 0.075, GREEN, 8); tube(g, at(0, 0, 0.05), at(0, 0, 0.1), 0.05, GREEN, 8);
  for (let q = 0; q < 14; q++) { const a = (q / 14) * 6.2832, b = ((q + 1) / 14) * 6.2832; tube(g, at(a, 0.31, 0.02), at(b, 0.31, 0.02), 0.01, INK, 4); tube(g, at(a, 0.2, 0.085), at(b, 0.2, 0.085), 0.004, INK, 3); tube(g, at(a, 0.05, 0.1), at(a, 0.31, 0.03), 0.0045, INK, 3); tube(g, at(a + 0.22, 0.07, -0.12), at(a + 0.22, 0.31, 0.01), 0.0045, INK, 3); }
  for (let q = 0; q < 3; q++) { const a = (q / 3) * 6.2832 + p[0], u = at(a - 0.2, 0.05, 0.01), v = at(a + 0.42, 0.05, 0.04), w = at(a + 0.5, 0.27, 0.045), x = at(a - 0.12, 0.27, 0.0); for (const e of [1, -1]) quad3(g, [u, v, w, x], [n[0] * e, n[1] * e, n[2] * e], col('#3c4247')); }
}
/** Blue swing-top bin. */
export function bin(m: Mrd, s: number, t: number, y: number, c = col('#1d4a9c')): void { const p = F.at(s, t), b = m.k.b('metal'); b.cylinder(p[0], y, p[1], 0.17, 0.5, 14, c, false, 0.21); b.cylinder(p[0], y + 0.5, p[1], 0.225, 0.05, 14, c, false, 0.225); b.cylinder(p[0], y + 0.55, p[1], 0.22, 0.16, 14, c, true, 0.09); m.k.kit.collision.addCircle(p[0], p[1], 0.22, 0.7, 'metal', 'prop', y); }
export function waterCooler(m: Mrd, s: number, t: number, y: number): void {
  const p = F.at(s, t); solid(m, 'white', [[s - 0.17, t - 0.17], [s + 0.17, t - 0.17], [s + 0.17, t + 0.17], [s - 0.17, t + 0.17]], y, y + 0.98, WHITE, { cap: true, tag: null }); m.k.b('glass').cylinder(p[0], y + 0.99, p[1], 0.135, 0.36, 14, col('#7db4dc')); m.k.fbox('dark', s - 0.1, y + 0.6, t - 0.2, s + 0.1, y + 0.82, t - 0.17, INK);
  m.k.kit.collision.addCircle(p[0], p[1], 0.26, 1.35, 'metal', 'prop', y);
}
