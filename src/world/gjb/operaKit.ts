import * as THREE from 'three';
import type { SurfaceKind } from '../../core/Events';
import { frame } from '../../render/frame';
import { GeoBuffer, InteriorKit, PlanFrame } from '../buildings';
import { col, type DetailKey, type WorldKit } from '../kit';
import { GJB_OPERA as O, type V2 } from '../layout';
import type { DecalRect } from './operaArt';

/** Frame of the Opera House: s to the audience's right (east), t from the stage's edge to the back rows (south). */
export const OPERA_FRAME = new PlanFrame([O.cx, O.edge], [1, 0], [0, 1]);
export type P3 = [number, number, number];
/** [from, to, sill, head] */
export type Gap = [number, number, number, number];

export const OC = {
  wall: col('#705850'), wallDk: col('#4f3b34'), seam: col('#281b14'), bulb: col('#ab8f82'), rim: col('#6f5142'), ceil: col('#735d54'), slot: col('#120d0a'),
  granite: col('#43484e'), graniteDk: col('#33383d'), tread: col('#9a9fa0'), pale: col('#c2c5c4'), black: col('#1a1b1d'), rail: col('#15161a'),
  oak: col('#b49a7e'), oakWall: col('#966f5c'), oakDk: col('#6b4a37'), velvet: col('#18225e'), white: col('#eceae4'), cream: col('#e3d9c6'),
  seat: col('#37406a'), seatLt: col('#465079'), seatDk: col('#1c2138'), arm: col('#9a6d49'), crest: col('#e06a30'), shell: col('#20232c'),
  slate: col('#484e59'), slateDk: col('#2b3038'), red: col('#8b1f26'), amber: col('#c9822e'), steel: col('#b9bdc1'), stone: col('#cbc9c3'),
};

const nrm = (a: P3): P3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Where a hall stands: its middle line, the stage's edge, the level of its front floor; `turn` 1: back rows south of the stage, −1: north. */
export interface HallAt { cx: number; edge: number; floor: number; turn: 1 | -1 }
/** The world as a frame (s = x, t = z), heights from the Quad's level. */
export const WORLD: HallAt = { cx: 0, edge: 0, floor: O.floor, turn: 1 };
/** Building blocks in the hall's own frame; heights count from the front stalls. */
export class OperaKit extends InteriorKit {
  /** `lean`: metal drawn with the dark stuff, two draw calls less where one looks in from outside. */
  constructor(kit: WorldKit, lean = false, private at: HallAt = O) { super(kit, at === O ? OPERA_FRAME : new PlanFrame([at.cx, at.edge], [at.turn, 0], [0, at.turn])); this.alias = { stone: 'plaster', glass: 'dark', concrete: 'plaster', white: 'plaster', ...(lean ? { metal: 'dark' } : {}) }; }
  /** World [x, z] of (s, t). */
  xz(s: number, t: number): V2 { const { cx, edge, turn } = this.at; return [cx + turn * s, edge + turn * t]; }
  /** World point of (s, t, h). */
  p(s: number, t: number, h: number): P3 { const q = this.xz(s, t); return [q[0], this.at.floor + h, q[1]]; }
  bx(key: DetailKey, s0: number, s1: number, t0: number, t1: number, h0: number, h1: number, c: THREE.Color, uv = 0.5): void { this.fbox(key, s0, this.at.floor + h0, t0, s1, this.at.floor + h1, t1, c, uv); }
  flat(key: DetailKey, s0: number, s1: number, t0: number, t1: number, h: number, c: THREE.Color, down = false, uv = 2): void { this.fflat(key, [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], this.at.floor + h, c, uv, down); }
  solid(s0: number, s1: number, t0: number, t1: number, h0: number, h1: number, tag = 'wall', surface: SurfaceKind = 'concrete'): void {
    this.kit.collision.addPolygon(this.f.rect(Math.min(s0, s1), Math.min(t0, t1), Math.max(s0, s1), Math.max(t0, t1)), h1 - h0, surface, tag, this.at.floor + h0);
  }
  /** Stair or slope: height h0 at t0, h1 at t1. */
  ramp(s0: number, s1: number, t0: number, t1: number, h0: number, h1: number, thick = 0.35, tag = 'stair'): void {
    const s = (s0 + s1) / 2; this.kit.collision.addRamp(this.f.rect(Math.min(s0, s1), Math.min(t0, t1), Math.max(s0, s1), Math.max(t0, t1)), this.xz(s, t0), this.xz(s, t1), this.at.floor + h0, this.at.floor + h1, 'concrete', tag, thick);
  }
  /** Wall between p0 and p1 running a0…a1 along the other axis, with ways through; `key` null: collision only. */
  run(key: DetailKey | null, along: 's' | 't', p0: number, p1: number, a0: number, a1: number, h0: number, h1: number, c: THREE.Color, gaps: Gap[] = [], hit = true): void {
    const piece = (a: number, b: number, lo: number, hi: number) => {
      if (b - a < 0.01 || hi - lo < 0.01) return;
      const r: [number, number, number, number] = along === 's' ? [a, b, p0, p1] : [p0, p1, a, b];
      if (key) this.bx(key, ...r, lo, hi, c);
      if (hit) this.solid(...r, lo, hi);
    };
    let a = a0;
    for (const [u, v, lo, hi] of gaps.slice().sort((p, q) => p[0] - q[0])) { piece(a, u, h0, h1); piece(u, v, h0, Math.min(lo, h1)); piece(u, v, Math.max(hi, h0), h1); a = v; }
    piece(a, a1, h0, h1);
  }
  beam(key: DetailKey, a: P3, b: P3, w: number, h: number, c: THREE.Color): void { this.b(key).beam(this.p(...a), this.p(...b), w, h, c); }
  tube(key: DetailKey, s: number, t: number, r: number, h0: number, h1: number, c: THREE.Color, seg = 10): void { const q = this.xz(s, t); this.b(key).cylinder(q[0], this.at.floor + h0, q[1], r, h1 - h0, seg, c); }
  /** Quad through four points of the frame (round the outline), its front towards `n` (frame direction [s, t, h]). */
  face(key: DetailKey, pts: P3[], n: P3, c: THREE.Color, uv = 0.5): void {
    const w = pts.map((q) => this.p(...q)), e1: P3 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2: P3 = [w[3][0] - w[0][0], w[3][1] - w[0][1], w[3][2] - w[0][2]];
    let m = nrm(cross(e1, e2)); const front: P3 = [n[0] * this.at.turn, n[2], n[1] * this.at.turn], ok = m[0] * front[0] + m[1] * front[1] + m[2] * front[2] > 0; if (!ok) m = [-m[0], -m[1], -m[2]];
    const g = this.b(key), L1 = Math.hypot(...e1), L2 = Math.hypot(...e2), UV = [[0, 0], [L1, 0], [L1, L2], [0, L2]];
    const id = w.map((q, i) => g.vert(q[0], q[1], q[2], m[0], m[1], m[2], UV[i][0] * uv, UV[i][1] * uv, c));
    ok ? g.quad(id[0], id[1], id[2], id[3]) : g.quad(id[3], id[2], id[1], id[0]);
  }
  /**
   * Smooth skin over rows of points (frame coordinates [s, t, h]): rows[i][j]; `flip` turns its front round (the mirrored half of
   * the hall). Shades follow `tint(i, j)`.
   */
  loft(key: DetailKey, rows: P3[][], flip: boolean, tint: (i: number, j: number) => THREE.Color, uv = 0.5): void {
    const W = rows.map((r) => r.map((q) => this.p(...q))), n = W.length, m = W[0].length, g = this.b(key), ids: number[][] = [], d = (a: P3, b: P3): P3 => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let u = 0;
    for (let i = 0; i < n; i++) {
      if (i) u += Math.hypot(...d(W[i - 1][0], W[i][0]));
      let v = 0; ids.push([]);
      for (let j = 0; j < m; j++) {
        if (j) v += Math.hypot(...d(W[i][j - 1], W[i][j]));
        const a = d(W[Math.max(0, i - 1)][j], W[Math.min(n - 1, i + 1)][j]), b = d(W[i][Math.max(0, j - 1)], W[i][Math.min(m - 1, j + 1)]);
        let q = nrm(cross(a, b)); if (flip) q = [-q[0], -q[1], -q[2]];
        ids[i].push(g.vert(...W[i][j], q[0], q[1], q[2], u * uv, v * uv, tint(i, j)));
      }
    }
    for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) { const a = ids[i - 1][j - 1], b = ids[i][j - 1], c = ids[i][j], e = ids[i - 1][j]; flip ? g.quad(a, e, c, b) : g.quad(a, b, c, e); }
  }
  /** Steps between two heights along t, with pale noses; drawn only. */
  steps(key: DetailKey, s0: number, s1: number, t0: number, t1: number, h0: number, h1: number, c: THREE.Color, nose: THREE.Color | null, under = 0.2): void {
    const n = Math.max(1, Math.round(Math.abs(h1 - h0) / 0.165)), dt = (t1 - t0) / n, dh = (h1 - h0) / n, up = h1 > h0;
    for (let i = 0; i < n; i++) {
      const a = t0 + dt * i, b = a + dt, h = up ? h0 + dh * (i + 1) : h0 + dh * i, e = up ? a : b, sg = Math.sign(dt) * (up ? 1 : -1);
      this.bx(key, s0, s1, Math.min(a, b), Math.max(a, b), h - Math.abs(dh) - under, h, c);
      if (nose) this.bx(key, s0, s1, Math.min(e - sg * 0.008, e + sg * 0.07), Math.max(e - sg * 0.008, e + sg * 0.07), h - 0.05, h + 0.006, nose);
    }
  }
  /** Picture from the atlas, upright, centred at (s, t, h), its front towards (ns, nt). */
  pic(g: GeoBuffer, r: DecalRect, s: number, t: number, h: number, w: number, hh: number, ns: number, nt: number, off = 0.012): void {
    const l = Math.hypot(ns, nt) * this.at.turn, nx = ns / l, nz = nt / l, q = this.p(s, t, h), x = q[0] + nx * off, z = q[2] + nz * off, rx = (nz * w) / 2, rz = (-nx * w) / 2, y0 = q[1] - hh / 2, y1 = q[1] + hh / 2;
    g.quad(g.vert(x - rx, y0, z - rz, nx, 0, nz, r[0], r[1]), g.vert(x + rx, y0, z + rz, nx, 0, nz, r[2], r[1]), g.vert(x + rx, y1, z + rz, nx, 0, nz, r[2], r[3]), g.vert(x - rx, y1, z - rz, nx, 0, nz, r[0], r[3]));
  }
  /** Boxes of a piece of furniture at (s, t): x to its right, z to its front, turned by yaw (0: front towards the stage). */
  piece(s: number, t: number, h: number, yaw: number): (key: DetailKey, x: number, y: number, z: number, w: number, hh: number, l: number, c: THREE.Color) => void {
    if (this.at.turn > 0) yaw += Math.PI;
    const q = this.xz(s, t), cs = Math.cos(yaw), sn = Math.sin(yaw);
    return (key, x, y, z, w, hh, l, c) => this.b(key).box(q[0] + x * cs + z * sn, this.at.floor + h + y, q[1] - x * sn + z * cs, w, hh, l, yaw, c, 0.5);
  }
}

const halls: boolean[] = [];
/** Tells the sky whether the camera is in closed hall number `i` (0 Opera House, 1 Audi 1A): then no outdoor haze between its walls. */
export function seal(i: number, v: boolean): void { halls[i] = v; frame.sealed = halls.some(Boolean) ? 1 : 0; }
const FR = new THREE.Frustum(), PV = new THREE.Matrix4();
/** Is the opening in the picture? */
export const sees = (c: THREE.Camera, b: THREE.Box3): boolean => FR.setFromProjectionMatrix(PV.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)).intersectsBox(b);

/** One small round lamp (an octagon) in a ceiling, or in a floor. */
export function dot(g: GeoBuffer, k: OperaKit, s: number, t: number, h: number, r: number, up = false): void {
  const c = k.p(s, t, h), id = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return g.vert(c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r, 0, up ? 1 : -1, 0, 0, 0); });
  for (let i = 1; i < 5; i++) up ? g.tri(id[0], id[i + 1], id[i]) : g.tri(id[0], id[i], id[i + 1]);
}

/** Piecewise linear through [x, y] pairs with rising x. */
export function line(pts: readonly (readonly [number, number])[], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + ((d - b) * (x - a)) / (c - a || 1); }
  return pts[pts.length - 1][1];
}
export const shade = (c: THREE.Color, k: number): THREE.Color => c.clone().multiplyScalar(k);
export const hash = (a: number, b = 0): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export type { V2 };
