import * as THREE from 'three';
import type { GeoBuffer } from './buildings';
import type { Chunked, DetailKey, WorldKit } from './kit';
import { col } from './kit';
import type { FacadeStyle, V2 } from './layout';
import { FACADE_STYLES } from './surfaces/facade';

/**
 * Facades with an irregular bay rhythm, built as real relief: piers flush with the wall line, window strips set back
 * between them, lintel slabs across the strips, louvred vents and open loggias. The glazing itself is still drawn by the
 * facade shader (surfaces/facade.ts): every strip is one facade quad whose aFEdge range holds exactly one window bay, so
 * the strips share the material and the buffers of the extruded buildings (no extra draw calls).
 */
export interface ShellCtx {
  kit: WorldKit;
  /** facade buffers by style, roof / soffit buffers (Campus.buildBuildings) */
  facades: Chunked; roofs: Chunked; soffits: Chunked;
  solar: THREE.Matrix4[]; tanks: THREE.Matrix4[];
}

/** Heights shared by every strip of a wall: each zone is one continuous recess from `y0` (sill) to `y1` (head). */
export interface Zone { y0: number; y1: number; style?: FacadeStyle; depth?: number }

const PLAIN: [number, number] = [0, 0];
let stripId = 0;
/** Panes of BE's three enterable floors as the shell draws them (world plan points, sill and head): src/world/be/ cuts its walls there. */
export const SHELL_WINDOWS: { a: V2; b: V2; y0: number; y1: number }[] = [];
/** Strips up to this height have rooms behind them (BE only): drawn by a mesh of their own that lets daylight through. */
const ROOMS_TO = 11.6;

export class BayWall {
  readonly len: number;
  readonly t: V2; readonly n: V2;
  /** Rotation for kit boxes laid along the wall. */
  readonly rot: number;
  /**
   * Wall line a → b with the outside on its left (outward normal (−dz, dx), the winding extrudeBuilding uses).
   * `fac` = (floorH, topY, seed, baseY): a negative seed leaves the style's stone base zone out.
   */
  constructor(private ctx: ShellCtx, public a: V2, public b: V2, public style: FacadeStyle, public fac: { floorH: number; top: number; seed: number; /** storey lines start at this height (m) */ dy?: number }) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    this.len = Math.hypot(dx, dz);
    this.t = [dx / this.len, dz / this.len];
    this.n = [-this.t[1], this.t[0]];
    this.rot = Math.atan2(-dz, dx);
  }
  /** Plan point u metres along the wall, `out` metres outside it (negative = into the building). */
  at(u: number, out = 0): V2 { return [this.a[0] + this.t[0] * u + this.n[0] * out, this.a[1] + this.t[1] * u + this.n[1] * out]; }
  private buf(style: FacadeStyle, glass = false): GeoBuffer { return this.ctx.facades.get(glass ? `${style}:glass` : style, (this.a[0] + this.b[0]) / 2, (this.a[1] + this.b[1]) / 2); }
  private face(p: V2, q: V2, n: [number, number, number], y0: number, y1: number, u0: number, u1: number, edge: [number, number], style: FacadeStyle, glass = false): void {
    const g = this.buf(style, glass), f: [number, number, number, number] = [this.fac.floorH, this.fac.top, this.fac.seed, 0];
    const v0 = y0 - (this.fac.dy ?? 0), v1 = y1 - (this.fac.dy ?? 0);
    g.curEdge = edge;
    g.quad(g.vert(p[0], y0, p[1], n[0], n[1], n[2], u0, v0, undefined, f), g.vert(q[0], y0, q[1], n[0], n[1], n[2], u1, v0, undefined, f), g.vert(q[0], y1, q[1], n[0], n[1], n[2], u1, v1, undefined, f), g.vert(p[0], y1, p[1], n[0], n[1], n[2], u0, v1, undefined, f));
  }
  /** Plain (windowless) wall piece parallel to the wall line, `out` metres in front of it. */
  plain(u0: number, u1: number, y0: number, y1: number, out = 0, style = this.style): void {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    this.face(this.at(u0, out), this.at(u1, out), [this.n[0], 0, this.n[1]], y0, y1, u0, u1, PLAIN, style);
  }
  /** Side face of a pier or recess at u, between two depths; dir +1 faces along +u, −1 along −u. */
  side(u: number, outA: number, outB: number, y0: number, y1: number, dir: 1 | -1, style = this.style): void {
    const lo = Math.min(outA, outB), hi = Math.max(outA, outB);
    // seen from its front, the left end comes first: for +u that is the outer edge, for −u the inner edge
    const [p, q] = dir > 0 ? [hi, lo] : [lo, hi];
    this.face(this.at(u, p), this.at(u, q), [this.t[0] * dir, 0, this.t[1] * dir], y0, y1, u + p, u + q, PLAIN, style);
  }
  /** Horizontal face (sill ledges up, heads down) between two depths. */
  flat(u0: number, u1: number, outA: number, outB: number, y: number, up: boolean, style = this.style): void {
    const lo = Math.min(outA, outB), hi = Math.max(outA, outB), g = this.buf(style), f: [number, number, number, number] = [this.fac.floorH, this.fac.top, this.fac.seed, 0];
    const P = [this.at(u0, hi), this.at(u1, hi), this.at(u1, lo), this.at(u0, lo)], ny = up ? 1 : -1;
    g.curEdge = PLAIN;
    const i = P.map((p, k) => g.vert(p[0], y, p[1], 0, ny, 0, k === 0 || k === 3 ? u0 : u1, y + (k > 1 ? 0.3 : 0), undefined, f));
    if (up) g.quad(i[0], i[1], i[2], i[3]); else g.quad(i[0], i[3], i[2], i[1]);
  }
  /**
   * Window strip u0…u1 set back `depth`: one window per storey filling the strip, drawn by the shader (the style's
   * sill / winH give its height), cheeks, a sloping-free sill and head, and a thin lintel slab over every window.
   */
  strip(u0: number, u1: number, z: Zone, depth: number, lintel: THREE.Color | null, lt = 0.09, cheek: THREE.Color | null = null): void {
    const style = z.style ?? this.style, P = FACADE_STYLES[style], d = z.depth ?? depth;
    const W = P.bayW, w = u1 - u0 + (cheek ? 0.05 : -0.04), k = (W * P.winW) / w, c = 40 + (stripId++ % 400) * 7.0, h = (u1 - u0) / 2 * k;
    const e: [number, number] = [c - W / 2 - 0.26, c + W / 2 + 0.26], open = style === 'bblock' && z.y1 < ROOMS_TO;
    if (open) for (let f = 0, dy = this.fac.dy ?? 0; f < 3; f++) { const y = dy + f * this.fac.floorH + P.sill; if (y > z.y0 - 0.1 && y + P.winH < z.y1 + 0.1) SHELL_WINDOWS.push({ a: this.at(u0, -d), b: this.at(u1, -d), y0: y, y1: y + P.winH }); }
    this.face(this.at(u0, -d), this.at(u1, -d), [this.n[0], 0, this.n[1]], z.y0, z.y1, c - h, c + h, e, style, open);
    if (cheek) { // reveals of a dark render: in their own, darker shade, as they look in every photo
      const m = this.at((u0 + u1) / 2, -d / 2), g = this.ctx.kit.buf('plaster', m[0], m[1]), q = [this.at(u0), this.at(u1), this.at(u1, -d), this.at(u0, -d)];
      g.wallQuad(q[0], q[3], z.y0, z.y1, cheek, 0.5); g.wallQuad(q[2], q[1], z.y0, z.y1, cheek, 0.5);
      g.flatPoly(q, z.y0, cheek, 0.5); g.flatPoly(q, z.y1, cheek.clone().multiplyScalar(0.6), 0.5, true);
    } else {
      this.side(u0, 0, -d, z.y0, z.y1, 1);
      this.side(u1, 0, -d, z.y0, z.y1, -1);
      this.flat(u0, u1, 0, -d, z.y0, true);
      this.flat(u0, u1, 0, -d, z.y1, false);
    }
    if (!lintel) return;
    const dy = this.fac.dy ?? 0, f0 = Math.ceil((z.y0 - dy - P.sill) / this.fac.floorH - 0.02);
    for (let f = f0; ; f++) {
      const head = dy + f * this.fac.floorH + P.sill + P.winH;
      if (head + lt > z.y1 - 0.05) break;
      this.slab(u0, u1, -d, 0.03, head, head + lt, lintel);
    }
  }
  /** Front, top and underside of a slab spanning the strip (its ends touch the cheeks). */
  slab(u0: number, u1: number, outA: number, outB: number, y0: number, y1: number, c: THREE.Color, key: 'stone' | 'plaster' | 'concrete' = 'stone'): void {
    const m = this.at((u0 + u1) / 2, outB), g = this.ctx.kit.buf(key, m[0], m[1]);
    const A = this.at(u0, outB), B = this.at(u1, outB), C = this.at(u1, outA), D = this.at(u0, outA), w = u1 - u0, dep = outB - outA;
    const q = (p: [V2, number][], n: [number, number, number], uv: [number, number][]) => { const i = p.map(([v, y], k) => g.vert(v[0], y, v[1], n[0], n[1], n[2], uv[k][0], uv[k][1], c)); g.quad(i[0], i[1], i[2], i[3]); };
    q([[A, y0], [B, y0], [B, y1], [A, y1]], [this.n[0], 0, this.n[1]], [[0, 0], [w, 0], [w, y1 - y0], [0, y1 - y0]]);
    q([[A, y1], [B, y1], [C, y1], [D, y1]], [0, 1, 0], [[0, 0], [w, 0], [w, dep], [0, dep]]);
    q([[A, y0], [D, y0], [C, y0], [B, y0]], [0, -1, 0], [[0, 0], [0, dep], [w, dep], [w, 0]]);
  }
  /** Kit box centred on the wall coordinates (u, out). */
  box(key: DetailKey, u: number, out: number, y0: number, y1: number, w: number, dep: number, c: THREE.Color): void {
    const p = this.at(u, out);
    this.ctx.kit.box(key, p[0], (y0 + y1) / 2, p[1], w, y1 - y0, dep, this.rot, c, 0.5);
  }
  /** Wide, low louvred vent (toilets and stairs): a dark slot under four blades, no more than 5 cm proud of the wall. */
  vent(u0: number, u1: number, y0: number, h: number, out = 0, blades = 4): void {
    const u = (u0 + u1) / 2, w = u1 - u0, dk = col('#2b2622'), bl = col('#b9a993');
    this.box('dark', u, out + 0.005, y0, y0 + h, w, 0.03, dk);
    for (let k = 0; k < blades; k++) { const y = y0 + (h * (k + 0.6)) / blades; this.slab(u0 + 0.02, u1 - 0.02, out, out + 0.05, y, y + 0.018, bl, 'plaster'); }
  }
  /**
   * Open corridor bay: a recess over several storeys with a slab and beam per floor, a railing, and the corridor's back
   * wall with a glazed panel in it. floors = floor levels; every opening runs from its floor to `clearH` above it.
   */
  loggia(u0: number, u1: number, floors: number[], fh: number, depth: number, wallC: THREE.Color, glazed: (i: number) => boolean): void {
    const yA = floors[0], yB = floors[floors.length - 1] + fh, w = u1 - u0, u = (u0 + u1) / 2;
    const back = wallC.clone().multiplyScalar(0.3), cheek = wallC.clone().multiplyScalar(0.45), rail = col('#23211f'), dark = col('#1b1c1e');
    const m = this.at(u, -depth), g = this.ctx.kit.buf('plaster', m[0], m[1]);
    g.wallQuad(this.at(u0, -depth), this.at(u1, -depth), yA, yB, back, 0.5);
    // (the corridors are in deep shade: in every photo the openings read almost black)
    g.wallQuad(this.at(u0), this.at(u0, -depth), yA, yB, cheek, 0.5); g.wallQuad(this.at(u1, -depth), this.at(u1), yA, yB, cheek, 0.5);
    floors.forEach((y, i) => {
      this.slab(u0, u1, -depth, 0, y - 0.42, y + 0.05, wallC.clone().multiplyScalar(0.96), 'plaster');
      if (glazed(i)) {
        // later enclosures: dark aluminium and glass across the whole opening
        this.box('glass', u, -0.3, y + 0.05, y + fh - 0.42, w, 0.04, col('#39424a'));
        const nm = Math.max(1, Math.round(w / 1.4));
        for (let k = 1; k < nm; k++) this.box('dark', u0 + (w * k) / nm, -0.27, y + 0.05, y + fh - 0.42, 0.06, 0.06, dark);
        this.box('dark', u, -0.27, y + 1.0, y + 1.06, w, 0.06, dark);
      } else {
        this.box('dark', u - w * 0.16, -depth + 0.03, y + 0.05, y + 2.15, Math.min(1.7, w * 0.5), 0.05, dark);
        for (const dy of [0.35, 0.65, 1.02]) this.box('metal', u, -0.08, y + dy, y + dy + 0.04, w, 0.04, rail);
        // slim black frames to the beam above: for the bird net (2024 walk 24:30)
        const nm = Math.max(2, Math.round(w / 1.15));
        for (let k = 0; k <= nm; k++) this.box('metal', u0 + 0.05 + ((w - 0.1) * k) / nm, -0.08, y, y + fh - 0.42, 0.045, 0.045, rail);
        this.box('metal', u, -0.08, y + fh - 0.47, y + fh - 0.42, w, 0.05, rail);
      }
    });
    this.slab(u0, u1, -depth, 0, yB - 0.42, yB, wallC, 'plaster');
  }
  /** Rain-water pipe on brackets. */
  pipe(u: number, y0: number, y1: number): void {
    const p = this.at(u, 0.1);
    this.ctx.kit.buf('paint', p[0], p[1]).cylinder(p[0], y0, p[1], 0.07, y1 - y0, 6, col('#b5aa98'), false);
  }
  /** The wall between strips: piers over each zone's height, full-width bands between the zones. */
  field(u0: number, u1: number, y0: number, y1: number, strips: [number, number][], zones: Zone[], out = 0): void {
    let y = y0;
    for (const z of zones) {
      this.plain(u0, u1, y, z.y0, out);
      let u = u0;
      for (const [a, b] of strips) { this.plain(u, a, z.y0, z.y1, out); u = b; }
      this.plain(u, u1, z.y0, z.y1, out);
      y = z.y1;
    }
    this.plain(u0, u1, y, y1, out);
  }
}

/** Flat roof piece (world polygon) in the campus roof material; uv = (seed, height above the terrace). */
export function roofPiece(ctx: ShellCtx, poly: V2[], y: number, seed: number): void {
  const g = ctx.roofs.get('roof', poly[0][0], poly[0][1]);
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  const p = a > 0 ? poly.slice().reverse() : poly;
  const i = p.map((v) => g.vert(v[0], y, v[1], 0, 1, 0, seed % 997, 0));
  for (let k = 1; k + 1 < i.length; k++) g.tri(i[0], i[k], i[k + 1]);
}
/** Inside face of a parapet (or of a sunken terrace) along a → b, facing its left like a wall line. */
export function parapetFace(ctx: ShellCtx, a: V2, b: V2, y0: number, y1: number, seed: number): void {
  const g = ctx.roofs.get('roof', a[0], a[1]), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n: V2 = [-dz / l, dx / l], sd = seed % 997;
  g.quad(g.vert(a[0], y0, a[1], n[0], 0, n[1], sd, 0.02), g.vert(b[0], y0, b[1], n[0], 0, n[1], sd, 0.02), g.vert(b[0], y1, b[1], n[0], 0, n[1], sd, y1 - y0), g.vert(a[0], y1, a[1], n[0], 0, n[1], sd, y1 - y0));
}
