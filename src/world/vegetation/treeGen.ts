import * as THREE from 'three';
import { rng } from '../geom';
import { BARK, BARK_TILE, CELL, cellUV, type BarkId } from './atlas';

/**
 * Procedural tree generator: skeleton → bark tubes + leaf cards.
 *
 * Crown trees grow by space colonisation (Runions et al. 2007): attraction points are scattered in clumps inside the
 * species' crown envelope, a few scaffold limbs are laid out by hand, and thin wood grows toward the points until every
 * clump is reached. Limbs therefore fork many times, no two variants match, sky shows between the clumps, and every leaf
 * card hangs on a real twig. Limb thickness follows the pipe model (r^e = Σ r_child^e), solved so the trunk has the
 * species' girth. Ashoka, terminalia, frangipani and palms have their own habits.
 *
 * Every tree comes at two detail levels sharing one skeleton: lod0 (all wood, folded cards) and lod1 (limbs with few
 * sides, every 3rd card enlarged). Attributes: position, normal (snorm8 x4), uv, color, wind (unorm8 x4: trunk sway,
 * branch bob, leaf flutter, phase). Leaf normals follow the clump and the crown, not the card.
 */

export interface TreeLOD { bark: THREE.BufferGeometry; leaves: THREE.BufferGeometry }
export interface TreeModel {
  lod0: TreeLOD;
  lod1: TreeLOD;
  /** Height and crown radius at scale 1 (metres). */
  height: number;
  radius: number;
  trunkR: number;
}
type V3 = THREE.Vector3;
type RGB = [number, number, number];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = v3(0, 1, 0);
const TAU = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;

class Rand {
  r: () => number;
  constructor(seed: number) { this.r = rng(seed); }
  f(a = 0, b = 1): number { return a + (b - a) * this.r(); }
  i(a: number, b: number): number { return Math.floor(this.f(a, b + 1)); }
  unit(): V3 { const y = this.f(-1, 1), a = this.f(0, TAU), s = Math.sqrt(1 - y * y); return v3(Math.cos(a) * s, y, Math.sin(a) * s); }
}

// ------------------------------------------------------------------------------------------------ geometry builder

class Geo {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; col: number[] = []; wnd: number[] = []; idx: number[] = [];
  get count(): number { return this.pos.length / 3; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, c: RGB, k: number, wy: number, wz: number, ph: number): number {
    this.pos.push(x, y, z); this.nrm.push(nx, ny, nz); this.uv.push(u, w); this.col.push(c[0] * k, c[1] * k, c[2] * k); this.wnd.push(0, wy, wz, ph);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number): void { this.idx.push(a, b, c, a, c, d); }
  finish(H: number): THREE.BufferGeometry {
    const n = this.count, nr = new Int8Array(n * 4), w = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(this.nrm[i * 3], this.nrm[i * 3 + 1], this.nrm[i * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) nr[i * 4 + k] = Math.round((this.nrm[i * 3 + k] / l) * 127);
      const t = Math.max(0, this.pos[i * 3 + 1]) / H;
      w[i * 4] = Math.round(255 * Math.min(1, t * t));
      for (let k = 1; k < 4; k++) w[i * 4 + k] = Math.round(255 * Math.min(1, Math.max(0, this.wnd[i * 4 + k])));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('wind', new THREE.BufferAttribute(w, 4, true));
    g.setIndex(this.idx);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------------------------------------ skeleton

/** Wood as a node tree (parents before children). */
class Wood {
  x: number[] = []; y: number[] = []; z: number[] = []; par: number[] = []; kids: number[] = []; path: number[] = []; ph: number[] = []; r: number[] = [];
  add(p: V3, par: number, ph = -1): number {
    const i = this.x.length;
    this.x.push(p.x); this.y.push(p.y); this.z.push(p.z); this.par.push(par); this.kids.push(0); this.r.push(0);
    if (par >= 0) { this.kids[par]++; this.path.push(this.path[par] + Math.hypot(p.x - this.x[par], p.y - this.y[par], p.z - this.z[par])); } else this.path.push(0);
    this.ph.push(ph >= 0 ? ph : par >= 0 ? this.ph[par] : 0);
    return i;
  }
  p(i: number): V3 { return v3(this.x[i], this.y[i], this.z[i]); }
  dir(i: number): V3 { const a = this.par[i]; return a < 0 ? UP.clone() : v3(this.x[i] - this.x[a], this.y[i] - this.y[a], this.z[i] - this.z[a]).normalize(); }
  get n(): number { return this.x.length; }
  /** A chain of nodes from `par` along `dir`; returns the node ids. */
  limb(R: Rand, par: number, dir: V3, len: number, step: number, gnarl: number, up: number, ph = -1): number[] {
    const p = this.p(par), d = dir.clone().normalize(), out: number[] = [], n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      d.addScaledVector(R.unit(), gnarl); d.y += up; d.normalize();
      p.addScaledVector(d, len / n);
      par = this.add(p, par, ph); ph = -1;
      out.push(par);
    }
    return out;
  }
  /** Pipe-model radii with tips of radius `tip` and `trunkR` at node `at`. */
  radii(tip: number, trunkR: number, at: number): void {
    const n = this.n, a = new Float64Array(n);
    const solve = (e: number) => {
      const t = Math.pow(tip, e);
      for (let i = 0; i < n; i++) a[i] = this.kids[i] ? 0 : t;
      for (let i = n - 1; i > 0; i--) if (this.par[i] >= 0) a[this.par[i]] += a[i] * 1.004;
      return Math.pow(a[at], 1 / e);
    };
    let lo = 1.2, hi = 5;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (solve(m) > trunkR) lo = m; else hi = m; }
    const e = (lo + hi) / 2;
    solve(e);
    for (let i = 0; i < n; i++) this.r[i] = Math.min(trunkR * 1.05, Math.pow(a[i], 1 / e));
  }
}

interface Card { p: V3; up: V3; n: V3; size: number; cell: number; mode: 'twig' | 'rosette' | 'frond'; w: number; ph: number; tint: RGB; cc: V3 | null; rachis?: V3[]; fold?: number }
interface Look { bark: BarkId; tint: RGB; flare: number; lobes: number; shaft?: { from: number; tint: RGB; bark: BarkId } }
interface Plant { wood: Wood; cards: Card[]; look: Look; H: number; R: number; trunkR: number; bend: number; aoMin: number; fold: number; far: { every: number; scale: number }; flexLen: number }

// ------------------------------------------------------------------------------------------------ meshing

/** Bark tubes: every node chain follows its thickest child; side branches start inside their parent. */
function meshWood(g: Geo, P: Plant, lod: 0 | 1): void {
  const W = P.wood, n = W.n, next = new Int32Array(n).fill(-1), minR = lod ? Math.min(0.03, P.trunkR * 0.14) : 0;
  for (let i = 1; i < n; i++) { const a = W.par[i]; if (a >= 0 && (next[a] < 0 || W.r[i] > W.r[next[a]])) next[a] = i; }
  const flex = (i: number) => Math.min(1, Math.pow(W.path[i] / P.flexLen, 1.4)) * 0.75;
  const N = v3(), B = v3(), T = v3(), q = v3();
  for (let s = 0; s < n; s++) {
    const a = W.par[s];
    if (a >= 0 && next[a] === s) continue; // continues its parent's chain
    if (W.r[s] < minR) continue;
    const ch: number[] = a >= 0 ? [a] : [];
    for (let i = s; i >= 0; i = next[i]) { if (W.r[i] < minR) break; ch.push(i); }
    if (ch.length < 2) continue;
    // drop nodes that add nothing: thin wood keeps every 2nd (lod0) / 3rd (lod1) node
    const keep = ch.filter((i, k) => k === 0 || k === ch.length - 1 || k % (lod ? 3 : W.r[i] < 0.03 ? 2 : 1) === 0 || (a < 0 && k < 3));
    const r0 = a >= 0 ? Math.min(W.r[a] * 0.92, W.r[s] * 1.25) : W.r[s];
    const segs = r0 > 0.2 ? (lod ? 7 : 12) : r0 > 0.08 ? (lod ? 5 : 8) : r0 > 0.03 ? (lod ? 3 : 5) : 3;
    const uRep = Math.max(1, Math.round((TAU * r0) / BARK_TILE.w));
    const pts: { x: number; y: number; z: number; r: number; i: number }[] = keep.map((i, k) => ({ x: W.x[i], y: W.y[i], z: W.z[i], r: k === 0 ? r0 : W.r[i], i }));
    if (a < 0 && !lod) { // extra rings for the root flare
      const p0 = pts[0], p1 = pts[1], add = [0.06, 0.16, 0.32, 0.55].filter((h) => p0.y + 0.25 + h < p1.y - 0.05);
      pts.splice(1, 0, ...add.map((h) => { const t = (0.25 + h) / (p1.y - p0.y); return { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t, z: p0.z + (p1.z - p0.z) * t, r: p0.r + (p1.r - p0.r) * t, i: p0.i }; }));
    }
    let vAcc = (s * 0.37) % 1, prev = -1;
    for (let k = 0; k < pts.length; k++) {
      const c = pts[k], b = pts[Math.max(0, k - 1)], f = pts[Math.min(pts.length - 1, k + 1)];
      T.set(f.x - b.x, f.y - b.y, f.z - b.z).normalize();
      if (k === 0) { N.crossVectors(T, Math.abs(T.y) < 0.9 ? UP : q.set(1, 0, 0)).normalize(); } else { N.addScaledVector(T, -N.dot(T)).normalize(); vAcc += Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z) / BARK_TILE.h; }
      B.crossVectors(T, N).normalize();
      const shaft = P.look.shaft && W.path[c.i] > P.look.shaft.from, col = shaft ? P.look.shaft!.tint : P.look.tint, bk = shaft ? P.look.shaft!.bark : P.look.bark;
      const yy = Math.max(0, c.y), fl = a < 0 ? P.look.flare * Math.exp(-yy * 3.2) : 0, damp = a < 0 ? 0.62 + 0.38 * Math.min(1, yy / 0.9) : 0.95;
      const ring = g.count, fx = flex(c.i);
      for (let j = 0; j <= segs; j++) {
        const an = (j / segs) * TAU, ca = Math.cos(an), sa = Math.sin(an);
        const nx = N.x * ca + B.x * sa, ny = N.y * ca + B.y * sa, nz = N.z * ca + B.z * sa;
        const lob = c.r > 0.05 ? 1 + 0.05 * Math.sin(an * 3 + c.y * 1.7 + s) + 0.03 * Math.sin(an * 5 - c.y * 2.9) : 1;
        const rr = c.r * lob * (1 + fl * (0.55 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(an * P.look.lobes + 1.3), 2)));
        g.v(c.x + nx * rr, c.y + ny * rr, c.z + nz * rr, nx, ny + fl * 0.5, nz, bk * 16 + (j / segs) * uRep, vAcc, col, damp, fx, 0, W.ph[c.i]);
      }
      if (prev >= 0) for (let j = 0; j < segs; j++) g.quad(prev + j, prev + j + 1, ring + j + 1, ring + j);
      prev = ring;
    }
  }
}

function meshCard(g: Geo, L: Card, scale: number, fold: number): void {
  const [u0, v0, u1, v1] = cellUV(L.cell), s = L.size * scale, n = L.n, c = L.tint;
  if (L.mode === 'frond' && L.rachis) {
    // frond: V-folded strip along the rachis curve
    const pts = L.rachis, f = L.fold ?? 0.6, m = pts.length;
    let prev = -1;
    for (let i = 0; i < m; i++) {
      const t = i / (m - 1), T = (i < m - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
      const sd = v3().crossVectors(T, UP);
      if (sd.lengthSq() < 1e-4) sd.set(1, 0, 0);
      sd.normalize();
      const up = v3().crossVectors(sd, T).normalize(), w = s * 0.5 * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))), p = pts[i], cf = Math.cos(f), sf = Math.sin(f);
      const u = u0 + (u1 - u0) * t, fl = L.w * (0.3 + 0.7 * t);
      const ia = g.v(p.x - sd.x * w * cf - up.x * w * sf, p.y - sd.y * w * cf - up.y * w * sf, p.z - sd.z * w * cf - up.z * w * sf, up.x * cf - sd.x * sf, up.y * cf - sd.y * sf, up.z * cf - sd.z * sf, u, v0, c, 1, fl, fl, L.ph);
      const ib = g.v(p.x, p.y, p.z, up.x, up.y, up.z, u, (v0 + v1) / 2, c, 0.9, fl * 0.8, fl * 0.5, L.ph);
      const ic = g.v(p.x + sd.x * w * cf - up.x * w * sf, p.y + sd.y * w * cf - up.y * w * sf, p.z + sd.z * w * cf - up.z * w * sf, up.x * cf + sd.x * sf, up.y * cf + sd.y * sf, up.z * cf + sd.z * sf, u, v1, c, 1, fl, fl, L.ph);
      if (prev >= 0) { g.quad(prev, prev + 1, ib, ia); g.quad(prev + 1, prev + 2, ic, ib); }
      prev = ia;
    }
    return;
  }
  const sd = v3().crossVectors(L.up, n).normalize(), ros = L.mode === 'rosette', b0 = ros ? -0.5 : 0, b1 = ros ? 0.5 : 1;
  const at = (a: number, b: number, lift: number, u: number, v: number, wz: number) => g.v(
    L.p.x + (sd.x * a + L.up.x * b + n.x * lift) * s, L.p.y + (sd.y * a + L.up.y * b + n.y * lift) * s, L.p.z + (sd.z * a + L.up.z * b + n.z * lift) * s,
    n.x, n.y, n.z, u, v, c, 1, L.w, wz, L.ph);
  const um = (u0 + u1) / 2, vb = ros ? 1 : 0;
  if (fold <= 0) { g.quad(at(-0.5, b0, 0, u0, v0, vb), at(0.5, b0, 0, u1, v0, vb), at(0.5, b1, 0, u1, v1, 1), at(-0.5, b1, 0, u0, v1, 1)); return; }
  // folded along the midrib, the tip bending down
  const f = fold * 0.16, l0 = at(-0.5, b0, -f * 0.5, u0, v0, vb), m0 = at(0, b0, f * 0.5, um, v0, vb), r0 = at(0.5, b0, -f * 0.5, u1, v0, vb);
  const l1 = at(-0.5, b1, -f * 1.4, u0, v1, 1), m1 = at(0, b1, -f * 0.2, um, v1, 1), r1 = at(0.5, b1, -f * 1.4, u1, v1, 1);
  g.quad(l0, m0, m1, l1); g.quad(m0, r0, r1, m1);
}

/** Leaf normals bend toward clump and crown; clump undersides and the crown's inside are darkened (vertex colour). */
function shadeCards(g: Geo, owner: Card[], P: Plant): void {
  const n = g.count;
  if (!n) return;
  let y0 = Infinity, y1 = -Infinity, cx = 0, cz = 0;
  for (let i = 0; i < n; i++) { const y = g.pos[i * 3 + 1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); cx += g.pos[i * 3]; cz += g.pos[i * 3 + 2]; }
  cx /= n; cz /= n;
  const cy = (y0 + y1) / 2, ry = Math.max(0.3, (y1 - y0) / 2);
  let rx = 0.3;
  for (let i = 0; i < n; i++) rx = Math.max(rx, Math.hypot(g.pos[i * 3] - cx, g.pos[i * 3 + 2] - cz));
  const cn = v3(), cl = v3();
  for (let i = 0; i < n; i++) {
    const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], ex = (x - cx) / rx, ey = (y - cy) / ry, ez = (z - cz) / rx, el = Math.hypot(ex, ey, ez);
    cn.set(ex / rx, ey / ry + 0.12, ez / rx).normalize();
    let lo = 1;
    const cc = owner[i].cc;
    if (cc) { cl.set(x - cc.x, y - cc.y, z - cc.z); const d = cl.length(); cl.y += 0.25 * d; cl.normalize(); cn.multiplyScalar(0.55).addScaledVector(cl, 0.6).normalize(); lo = 0.74 + 0.26 * THREE.MathUtils.smoothstep(cl.y, -0.7, 0.55); }
    const b = P.bend;
    g.nrm[i * 3] = g.nrm[i * 3] * (1 - b) + cn.x * b; g.nrm[i * 3 + 1] = g.nrm[i * 3 + 1] * (1 - b) + cn.y * b; g.nrm[i * 3 + 2] = g.nrm[i * 3 + 2] * (1 - b) + cn.z * b;
    const ao = (P.aoMin + (1 - P.aoMin) * THREE.MathUtils.smoothstep(el, 0.3, 0.98)) * (0.76 + 0.24 * (y - y0) / Math.max(0.01, y1 - y0)) * lo;
    // against footage: the inside of a crown is much darker than its rim (half the crown's pixels below 0.2) and no yellower
    g.col[i * 3] *= 0.97 * ao ** 1.95; g.col[i * 3 + 1] *= 1.03 * ao ** 1.7; g.col[i * 3 + 2] *= 1.03 * ao ** 1.7;
  }
}

// ------------------------------------------------------------------------------------------------ crown trees

interface CrownSpec {
  H: number; trunkH: number; trunkR: number; flare: number; lean: number;
  /** Central leader up to this height (else the trunk forks at trunkH). */
  leader?: number;
  /** Crown ellipsoid; `flat` squashes its underside. */
  env: { cy: number; rx: number; ry: number; flat?: number };
  /** Scaffold limbs: count, angle from vertical (deg), length as a fraction of the envelope. */
  limbs: [number, number]; angle: [number, number]; reach: [number, number];
  clumps: number; clumpR: number; points: number; step: number; gnarl: number; up: number;
  /** Clumps lie beyond this fraction of the crown radius. */
  shell: number;
  tip: number;
  /** Clumps squashed to shelves: their height as a fraction of their width (default 0.7). */
  shelf?: number;
  /** `flat`: 0 cards at all angles … 1 sprays lying level, as feathery leaves do (seen from the side the crown is thin layers with sky between). */
  leaf: { cells: [number, number][]; size: [number, number]; cards: number; sky?: number; hang?: number; flat?: number; flower?: [number, number] };
  bark: BarkId; barkTint: RGB; leafTint: RGB; bend?: number; aoMin?: number; stems?: number; /** how far several stems lean apart (default 0.2) */ splay?: number; roots?: number; lobes?: number; far?: { every: number; scale: number };
}

function crownTree(S: CrownSpec, seed: number): Plant {
  const R = new Rand(seed), W = new Wood(), E = S.env, D = S.step, stems = S.stems ?? 1;
  const inside = (p: V3) => { const ry = p.y < E.cy ? E.ry * (E.flat ?? 1) : E.ry; return Math.hypot(p.x / E.rx, (p.y - E.cy) / ry, p.z / E.rx); };
  // clumps: jittered golden-angle spread over the shell, so the crown closes without looking regular
  const clumps: V3[] = [], rot = R.f(0, TAU);
  for (let i = 0; i < S.clumps; i++) {
    const t = (i + 0.5) / S.clumps, y = 1 - 1.72 * t, a = rot + i * 2.39996 + R.f(-0.5, 0.5), s = Math.sqrt(Math.max(0, 1 - y * y));
    const k = S.shell + (0.93 - S.shell) * Math.pow(R.f(), 0.6);
    clumps.push(v3(Math.cos(a) * s * E.rx * k, E.cy + y * (y < 0 ? E.ry * (E.flat ?? 1) : E.ry) * k, Math.sin(a) * s * E.rx * k));
  }
  const px: number[] = [], py: number[] = [], pz: number[] = [];
  for (const c of clumps) {
    const m = Math.round((S.points / S.clumps) * R.f(0.65, 1.35)), cr = S.clumpR * R.f(0.75, 1.25);
    for (let k = 0; k < m; k++) { const p = R.unit().multiplyScalar(cr * Math.cbrt(R.f())); p.y *= S.shelf ?? 0.7; p.add(c); if (inside(p) < 1.05 && p.y > S.trunkH * 0.75) { px.push(p.x); py.push(p.y); pz.push(p.z); } }
  }
  // trunk(s) and scaffold limbs
  const grown: number[] = [];
  let first = 0;
  for (let k = 0; k < stems; k++) {
    const az = (k / stems) * TAU + R.f(-0.4, 0.4), off = stems > 1 ? S.trunkR * 0.7 : 0, d = v3(Math.cos(az), 0, Math.sin(az));
    const base = W.add(v3(d.x * off, -0.25, d.z * off), -1, R.f());
    const top = S.leader ?? S.trunkH * R.f(0.92, 1.1);
    const tr = W.limb(R, base, UP.clone().addScaledVector(d, stems > 1 ? S.splay ?? 0.2 : S.lean), top + 0.25, Math.max(D, 0.3), 0.05, 0.03);
    if (!k) first = tr[0];
    const nl = R.i(S.limbs[0], S.limbs[1]);
    let a = R.f(0, TAU);
    for (let i = 0; i < nl; i++) {
      a += TAU / nl + R.f(-0.35, 0.35) + (S.leader ? 2.4 - TAU / nl : 0);
      const from = S.leader ? tr[Math.min(tr.length - 1, Math.round((S.trunkH + (S.leader - S.trunkH) * ((i + 0.3) / nl)) / (top + 0.25) * tr.length))] : tr[Math.max(0, tr.length - 1 - R.i(0, 2))];
      const an = rad(R.f(S.angle[0], S.angle[1])), dir = v3(Math.sin(an) * Math.cos(a), Math.cos(an), Math.sin(an) * Math.sin(a));
      const p = W.p(from);
      let len = D;
      while (len < 20 && inside(v3(p.x + dir.x * len, p.y + dir.y * len, p.z + dir.z * len)) < 1.0 || p.y + dir.y * len < E.cy - E.ry * (E.flat ?? 1)) { len += D; if (len > 20) break; }
      grown.push(...W.limb(R, from, dir, len * R.f(S.reach[0], S.reach[1]), D, S.gnarl, S.up, R.f()));
    }
    if (S.leader) grown.push(...tr.filter((i) => W.y[i] > S.trunkH));
  }
  // space colonisation
  const m = px.length, near = new Int32Array(m), nd = new Float32Array(m).fill(1e9), alive = new Uint8Array(m).fill(1), kill = (D * 1.15) ** 2;
  const visit = (i: number) => { const x = W.x[i], y = W.y[i], z = W.z[i]; for (let k = 0; k < m; k++) if (alive[k]) { const d = (px[k] - x) ** 2 + (py[k] - y) ** 2 + (pz[k] - z) ** 2; if (d < nd[k]) { nd[k] = d; near[k] = i; if (d < kill) alive[k] = 0; } } };
  grown.forEach(visit);
  const cap = W.n + S.points * 5;
  for (let it = 0; it < 90 && W.n < cap; it++) {
    const pull = new Map<number, V3>();
    for (let k = 0; k < m; k++) if (alive[k]) { const i = near[k]; let q = pull.get(i); if (!q) pull.set(i, (q = v3())); const l = Math.sqrt(nd[k]) || 1; q.x += (px[k] - W.x[i]) / l; q.y += (py[k] - W.y[i]) / l; q.z += (pz[k] - W.z[i]) / l; }
    if (!pull.size) break;
    const add: number[] = [];
    for (const [i, q] of pull) {
      if (W.kids[i] > 2) { for (let k = 0; k < m; k++) if (near[k] === i) alive[k] = 0; continue; }
      q.normalize().addScaledVector(W.dir(i), 0.35).addScaledVector(R.unit(), S.gnarl * 1.6); q.y += S.up; q.normalize().multiplyScalar(D * R.f(0.85, 1.1));
      add.push(W.add(v3(W.x[i] + q.x, W.y[i] + q.y, W.z[i] + q.z), i));
    }
    add.forEach(visit);
  }
  // aerial roots (ficus)
  const nWood = W.n;
  for (let k = 0; k < (S.roots ?? 0); k++) { const i = grown[R.i(0, grown.length - 1)]; if (W.y[i] > 1.4 && Math.hypot(W.x[i], W.z[i]) > 0.9) W.limb(R, i, v3(0, -1, 0), W.y[i] - R.f(0, 1.1), 0.7, 0.05, 0); }
  W.radii(S.tip, S.trunkR / Math.sqrt(stems), first);
  // leaf cards on tips and the last thin wood
  const cards: Card[] = [], sites: number[] = [];
  for (let i = 0; i < nWood; i++) if (!W.kids[i] && W.path[i] > S.trunkH * 1.05) { sites.push(i, i); let a = W.par[i]; for (let k = 0; k < 3 && a > 0 && W.r[a] < S.tip * 3.2; k++, a = W.par[a]) sites.push(a); }
  const keep = Math.min(1, S.leaf.cards / Math.max(1, sites.length)), per = Math.max(1, S.leaf.cards / Math.max(1, sites.length));
  let tot = 0;
  for (const [, w] of S.leaf.cells) tot += w;
  for (const i of sites) for (let k = 0; k < Math.ceil(per); k++) {
    if (R.f() > (per > 1 ? per / Math.ceil(per) : keep)) continue;
    const p = W.p(i), d = W.dir(i), out = v3(p.x, (p.y - E.cy) * 0.5, p.z).normalize();
    const fl = S.leaf.flat ?? 0, up = d.clone().multiplyScalar(0.7).addScaledVector(out, 0.35).addScaledVector(R.unit(), 0.75);
    up.y = up.y * (1 - fl * 0.8) + (S.leaf.sky ?? 0.15) - (S.leaf.hang ?? 0); up.normalize();
    const n0 = out.multiplyScalar(0.5 - 0.3 * fl).addScaledVector(UP, 0.9 + 1.3 * fl).addScaledVector(R.unit(), 0.75 - 0.3 * fl), sd = v3().crossVectors(up, n0).normalize(), n = v3().crossVectors(sd, up).normalize();
    let pick = R.f(0, tot), cell = S.leaf.cells[0][0];
    for (const [c, w] of S.leaf.cells) { pick -= w; if (pick <= 0) { cell = c; break; } }
    if (S.leaf.flower && p.y > E.cy && R.f() < S.leaf.flower[1]) cell = S.leaf.flower[0];
    let cc: V3 | null = null, cd = 1e9;
    for (const c of clumps) { const q = c.distanceToSquared(p); if (q < cd) { cd = q; cc = c; } }
    const v = R.f(0.86, 1.12), h = R.f(-0.05, 0.05);
    cards.push({ p, up, n, size: R.f(S.leaf.size[0], S.leaf.size[1]), cell, mode: 'twig', w: Math.min(1, W.path[i] / (S.H * 1.1)) * 0.75, ph: W.ph[i], tint: [S.leafTint[0] * v * (1 + h), S.leafTint[1] * v, S.leafTint[2] * v * (1 - h)], cc });
  }
  return { wood: W, cards, look: { bark: S.bark, tint: S.barkTint, flare: S.flare, lobes: S.lobes ?? 4 }, H: S.H, R: E.rx, trunkR: S.trunkR, bend: S.bend ?? 0.75, aoMin: S.aoMin ?? 0.45, fold: 1, far: S.far ?? { every: 3, scale: 1.65 }, flexLen: S.H * 1.1 };
}

// ------------------------------------------------------------------------------------------------ other habits

const card = (p: V3, up: V3, n: V3, size: number, cell: number, w: number, ph: number, tint: RGB, mode: Card['mode'] = 'twig', cc: V3 | null = null): Card => {
  const sd = v3().crossVectors(up, n);
  if (sd.lengthSq() < 1e-4) sd.set(1, 0, 0);
  return { p, up: up.clone().normalize(), n: v3().crossVectors(sd.normalize(), up).normalize(), size, cell, mode, w, ph, tint, cc };
};

/** Polyalthia longifolia ("ashoka"): straight leader with short drooping branches all the way up, a narrow column. */
function columnTree(seed: number, H: number): Plant {
  const R = new Rand(seed), W = new Wood(), cards: Card[] = [];
  const tr = W.limb(R, W.add(v3(0, -0.25, 0), -1, R.f()), UP.clone().addScaledVector(R.unit(), 0.04), H * 0.97, 0.5, 0.025, 0.03);
  const n = Math.round(H * 8.5);
  let az = R.f(0, TAU);
  for (let i = 0; i < n; i++) {
    az += 2.4 + R.f(-0.4, 0.4);
    const h = 0.13 + 0.85 * (i / (n - 1)), from = tr[Math.min(tr.length - 1, Math.floor(h * tr.length))], an = rad(R.f(80, 112) - 42 * h * h);
    const L = (0.4 + 0.95 * Math.pow(1 - h, 0.65)) * R.f(0.65, 1.15) * (h < 0.22 ? 0.75 : 1);
    const b = W.limb(R, from, v3(Math.sin(an) * Math.cos(az), Math.cos(an), Math.sin(an) * Math.sin(az)), L, 0.3, 0.1, -0.16, R.f());
    for (let k = 0; k < b.length * 2 + 1; k++) {
      const p = W.p(b[Math.min(b.length - 1, k >> 1)]), out = v3(p.x, 0, p.z).normalize();
      cards.push(card(p.addScaledVector(UP, 0.1), v3(0, -1, 0).addScaledVector(out, R.f(0.2, 0.75)).addScaledVector(R.unit(), 0.35).normalize(), out.addScaledVector(R.unit(), 0.7), R.f(0.6, 0.86) * (1.05 - 0.2 * h), CELL.ashoka, 0.25 + 0.3 * h, W.ph[b[0]], [R.f(0.9, 1.1), R.f(0.92, 1.08), 0.95]));
    }
  }
  const top = W.p(tr[tr.length - 1]);
  for (let k = 0; k < 6; k++) cards.push(card(top.clone().addScaledVector(UP, -0.35), UP.clone().addScaledVector(R.unit(), 0.45).normalize(), R.unit(), 0.7, CELL.ashoka, 0.5, 0.3, [1.05, 1.08, 1]));
  W.radii(0.006, 0.15, tr[1]);
  return { wood: W, cards, look: { bark: BARK.rough, tint: [0.82, 0.78, 0.72], flare: 0.3, lobes: 3 }, H, R: 1.5, trunkR: 0.16, bend: 0.62, aoMin: 0.42, fold: 1, far: { every: 3, scale: 1.6 }, flexLen: H * 1.2 };
}

/** Terminalia mantaly ("cloud" tree): straight leader with whorls of level branches carrying flat leaf sprays. */
function tieredTree(seed: number, H: number): Plant {
  const R = new Rand(seed), W = new Wood(), cards: Card[] = [];
  const tr = W.limb(R, W.add(v3(0, -0.25, 0), -1, R.f()), UP, H, 0.4, 0.015, 0.02), at = (y: number) => tr[Math.min(tr.length - 1, Math.max(0, Math.round((y / H) * tr.length)))];
  let a0 = R.f(0, TAU), k = 0;
  for (let y = 2.0; y < H - 0.3; y += R.f(0.75, 1.0), k++) {
    const t = (y - 2) / (H - 2), nb = R.i(5, 7), len = 2.9 * Math.pow(1 - t, 0.75) + 0.35;
    a0 += 0.7;
    for (let i = 0; i < nb; i++) {
      const a = a0 + (i / nb) * TAU + R.f(-0.25, 0.25), an = rad(R.f(74, 86)), L = len * R.f(0.8, 1.1);
      const b = W.limb(R, at(y), v3(Math.sin(an) * Math.cos(a), Math.cos(an), Math.sin(an) * Math.sin(a)), L, 0.3, 0.05, 0.02, R.f());
      b.forEach((q, j) => {
        const f = (j + 1) / b.length;
        if (f < 0.18) return;
        for (const s of j === b.length - 1 ? [-1, 0, 1] : [-1, 1]) {
          const d = W.dir(q).setY(0.03), dd = d.clone().applyAxisAngle(UP, s * R.f(0.5, 0.95)).normalize(), tw = W.limb(R, q, dd, 0.18 + 0.32 * (1 - f) * L * 0.4, 0.25, 0.06, 0.02);
          cards.push(card(W.p(tw[tw.length - 1]).addScaledVector(dd, -0.15), dd, UP.clone().addScaledVector(R.unit(), 0.3), R.f(0.52, 0.76) * (1 - 0.2 * t), CELL.terminalia, 0.35 + 0.3 * f, W.ph[q], [R.f(0.92, 1.06), R.f(0.94, 1.06), 0.95]));
        }
      });
    }
  }
  W.radii(0.005, 0.12, tr[1]);
  return { wood: W, cards, look: { bark: BARK.smooth, tint: [0.95, 0.93, 0.9], flare: 0.2, lobes: 3 }, H, R: 3.1, trunkR: 0.13, bend: 0.45, aoMin: 0.6, fold: 0.5, far: { every: 2, scale: 1.4 }, flexLen: H * 1.2 };
}

/** Frangipani (Plumeria): several blunt stems from the ground forking again and again, leaf rosettes at the tips. */
function candelabraTree(seed: number): Plant {
  const R = new Rand(seed), W = new Wood(), cards: Card[] = [];
  const base = W.add(v3(0, -0.25, 0), -1, R.f()), hub = W.limb(R, base, UP, R.f(0.4, 0.6), 0.2, 0.03, 0), tips: number[] = [];
  const fork = (from: number, dir: V3, lvl: number) => {
    const L = [0.95, 0.75, 0.6, 0.42][lvl] * R.f(0.75, 1.2), b = W.limb(R, from, dir, L, 0.17, 0.07, 0.05, lvl ? -1 : R.f()), e = b[b.length - 1];
    if (lvl === 3 || (lvl === 2 && R.f() < 0.15)) { tips.push(e); return; }
    const k = R.f() < 0.6 ? 2 : 3, a = R.f(0, TAU), d = W.dir(e), ax = v3().crossVectors(d, R.unit()).normalize();
    for (let i = 0; i < k; i++) fork(e, d.clone().applyAxisAngle(ax.clone().applyAxisAngle(d, a + (i / k) * TAU), rad(R.f(22, 42))), lvl + 1);
  };
  const st = R.i(4, 5);
  for (let i = 0; i < st; i++) { const a = (i / st) * TAU + R.f(-0.4, 0.4), an = rad(R.f(18, 46)); fork(hub[hub.length - 1], v3(Math.sin(an) * Math.cos(a), Math.cos(an), Math.sin(an) * Math.sin(a)), 0); }
  for (const t of tips) {
    const p = W.p(t), out = v3(p.x, 0, p.z).normalize(), d = W.dir(t);
    if (R.f() < 0.06) continue; // a bare tip here and there
    for (let q = 0; q < 2; q++) cards.push(card(p.clone().addScaledVector(d, 0.03 + q * 0.06), v3().crossVectors(d, R.unit()).normalize(), UP.clone().multiplyScalar(0.8 - q * 0.35).addScaledVector(out, 0.35 + q * 0.35).addScaledVector(d, 0.6).addScaledVector(R.unit(), 0.35), R.f(0.56, 0.76) * (q ? 0.85 : 1), CELL.frangipani, 0.45, W.ph[t], [R.f(0.9, 1.08), R.f(0.92, 1.06), 0.95], 'rosette'));
  }
  W.radii(0.021, 0.15, hub[0]);
  return { wood: W, cards, look: { bark: BARK.mottled, tint: [1.05, 1.03, 1.0], flare: 0.25, lobes: 3 }, H: 3.4, R: 2.0, trunkR: 0.16, bend: 0.45, aoMin: 0.6, fold: 1.4, far: { every: 2, scale: 1.3 }, flexLen: 5 };
}

function frond(R: Rand, from: V3, az: number, elev: number, L: number, width: number, droop: number, tint: RGB, fold: number, w: number, segs = 8): Card {
  const d = v3(Math.sin(elev) * Math.cos(az), Math.cos(elev), Math.sin(elev) * Math.sin(az)), p = from.clone(), pts: V3[] = [];
  for (let i = 0; i <= segs; i++) { pts.push(p.clone()); d.y -= droop * (0.7 + 0.9 * (i / segs)); d.normalize(); p.addScaledVector(d, L / segs); }
  return { p: from, up: d, n: UP, size: width, cell: CELL.palmFrond, mode: 'frond', w, ph: R.f(), tint, cc: null, rachis: pts, fold };
}

/** Clumping areca palm: slender ringed stems, green crown shafts, arching V-folded pinnate fronds. */
function arecaPalm(seed: number): Plant {
  const R = new Rand(seed), W = new Wood(), cards: Card[] = [], stems = R.i(4, 6);
  let H = 0;
  for (let s = 0; s < stems; s++) {
    const a = (s / stems) * TAU + R.f(-0.4, 0.4), h = R.f(2.4, 5.4) * (s ? 1 : 1.1), o = R.f(0.12, 0.32);
    H = Math.max(H, h);
    const t = W.limb(R, W.add(v3(Math.cos(a) * o, -0.2, Math.sin(a) * o), -1, R.f()), UP.clone().add(v3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R.f(0.08, 0.24))), h, 0.45, 0.025, 0.015), e = W.p(t[t.length - 1]);
    const nf = R.i(8, 11), fz = R.f(0, TAU);
    for (let f = 0; f < nf; f++) cards.push(frond(R, e.clone().addScaledVector(UP, -0.05 - 0.025 * f), fz + f * 2.4, rad(10 + 66 * (f / nf) + R.f(-6, 6)), R.f(1.5, 2.1) * (f < 2 ? 0.85 : 1), R.f(0.8, 1.02), 0.13, f > nf - 2 ? [1.25, 1.08, 0.7] : [R.f(0.92, 1.12), R.f(0.95, 1.08), 0.9], R.f(0.5, 0.8), 0.5));
    if (R.f() < 0.6) cards.push(frond(R, e.clone().addScaledVector(UP, -0.5), fz + 1, rad(150), 1.3, 0.5, 0.05, [1.5, 1.05, 0.7], 1.1, 0.2, 4));
  }
  for (let i = 0; i < W.n; i++) W.r[i] = 0.06 - 0.014 * Math.min(1, W.y[i] / H);
  return { wood: W, cards, look: { bark: BARK.palm, tint: [0.98, 0.98, 0.9], flare: 0.25, lobes: 5, shaft: { from: H * 0.86, tint: [0.62, 0.8, 0.42], bark: BARK.smooth } }, H: H + 0.8, R: 2.2, trunkR: 0.09, bend: 0.3, aoMin: 0.62, fold: 0, far: { every: 1, scale: 1 }, flexLen: H * 2 };
}

/** Royal palm (Roystonea): one pale bulging trunk, a long green crown shaft and a heavy round head of fronds. */
function royalPalm(seed: number): Plant {
  const R = new Rand(seed), W = new Wood(), cards: Card[] = [], H = R.f(7.6, 8.6);
  const t = W.limb(R, W.add(v3(0, -0.25, 0), -1, R.f()), UP.clone().addScaledVector(R.unit(), 0.03), H, 0.4, 0.012, 0.02), e = W.p(t[t.length - 1]);
  for (let i = 0; i < W.n; i++) { const y = Math.max(0, W.y[i]) / H; W.r[i] = y > 0.86 ? 0.115 - (y - 0.86) * 0.35 : 0.17 + 0.05 * Math.sin(Math.min(1, y * 1.25) * Math.PI) - 0.045 * y; }
  const nf = 17;
  for (let f = 0; f < nf; f++) for (const s of [-1, 1]) { const q = frond(R, e.clone().addScaledVector(UP, -0.02 * f), f * 2.4, rad(8 + 92 * (f / nf) + R.f(-5, 5)), R.f(2.7, 3.2), R.f(1.0, 1.2), 0.1, [R.f(0.95, 1.1), R.f(0.95, 1.08), 0.92], s > 0 ? 0.25 : 0.95, 0.5, 9); cards.push(q); }
  return { wood: W, cards, look: { bark: BARK.smooth, tint: [1.25, 1.22, 1.16], flare: 0.45, lobes: 1, shaft: { from: H * 0.87, tint: [0.62, 0.84, 0.42], bark: BARK.smooth } }, H: H + 1.4, R: 3.0, trunkR: 0.2, bend: 0.35, aoMin: 0.6, fold: 0, far: { every: 1, scale: 1 }, flexLen: H * 2 };
}

// ------------------------------------------------------------------------------------------------ species

export type SpeciesKey = 'rain' | 'ashoka' | 'gulmohar' | 'copperpod' | 'neem' | 'champa' | 'palm' | 'royalpalm' | 'cloud' | 'sapling' | 'maroon' | 'frangipani' | 'ficus' | 'shade';

const SPECS: Partial<Record<SpeciesKey, (v: number) => CrownSpec>> = {
  // Samanea saman: short trunk, massive spreading limbs, wide clumped dome
  rain: (v) => ({ H: 11, trunkH: 1.7 + (v % 3) * 0.3, trunkR: 0.36, flare: 0.5, lean: 0.12, env: { cy: 6.7, rx: 7.6 + (v % 2) * 0.6, ry: 4.1, flat: 0.62 }, limbs: [3, 5], angle: [24, 50], reach: [0.5, 0.7], clumps: 36, clumpR: 1.6, shelf: 0.3, points: 820, step: 0.4, gnarl: 0.13, up: 0.01, shell: 0.45, tip: 0.0085,
    leaf: { cells: [[CELL.rain, 1]], size: [0.8, 1.2], cards: 1250, sky: 0.08, flat: 0.8 }, bark: BARK.rough, barkTint: [0.55, 0.51, 0.47], leafTint: [1.2, 1.16, 0.98], bend: 0.6, aoMin: 0.6, lobes: 5 }),
  // Delonix regia: flat umbrella of feathery sprays, a few flower clusters
  gulmohar: (v) => ({ H: 8.5, trunkH: 1.7 + (v % 3) * 0.3, trunkR: 0.28, flare: 0.5, lean: 0.14, env: { cy: 5.5, rx: 6.0, ry: 2.8, flat: 0.5 }, limbs: [3, 5], angle: [30, 58], reach: [0.5, 0.7], clumps: 28, clumpR: 1.4, shelf: 0.28, points: 600, step: 0.36, gnarl: 0.14, up: 0.01, shell: 0.42, tip: 0.008,
    leaf: { cells: [[CELL.rain, 0.8], [CELL.gulmohar, 0.2]], flower: [CELL.gulmohar, 0.3], size: [0.8, 1.15], cards: 800, flat: 0.85 }, bark: BARK.smooth, barkTint: [0.72, 0.68, 0.63], leafTint: [1.3, 1.26, 0.98], bend: 0.6, aoMin: 0.62 }),
  // Peltophorum pterocarpum: rounded crown, yellow panicles on top
  copperpod: (v) => ({ H: 9.5, trunkH: 2.0 + (v % 3) * 0.3, trunkR: 0.24, flare: 0.4, lean: 0.08, leader: 4.6 + (v % 3) * 0.4, env: { cy: 6.1, rx: 4.3, ry: 3.6, flat: 0.8 }, limbs: [5, 7], angle: [30, 56], reach: [0.5, 0.74], clumps: 26, clumpR: 1.2, shelf: 0.34, points: 580, step: 0.34, gnarl: 0.13, up: 0.03, shell: 0.42, tip: 0.0075,
    leaf: { cells: [[CELL.rain, 1]], flower: [CELL.copperpod, 0.3], size: [0.75, 1.1], cards: 820, flat: 0.7 }, bark: BARK.smooth, barkTint: [0.62, 0.59, 0.56], leafTint: [1.18, 1.16, 0.98], bend: 0.62, aoMin: 0.58 }),
  // Azadirachta indica: medium trunk, airy round crown of pinnate sprays
  neem: (v) => ({ H: 9, trunkH: 2.2 + (v % 3) * 0.25, trunkR: 0.24, flare: 0.4, lean: 0.12, env: { cy: 5.9, rx: 4.1, ry: 3.2, flat: 0.75 }, limbs: [4, 6], angle: [26, 54], reach: [0.5, 0.72], clumps: 24, clumpR: 1.05, shelf: 0.5, points: 520, step: 0.33, gnarl: 0.14, up: 0.02, shell: 0.4, tip: 0.0075,
    leaf: { cells: [[CELL.neem, 1]], size: [0.72, 1.05], cards: 820, hang: 0.22, flat: 0.35 }, bark: BARK.rough, barkTint: [0.66, 0.61, 0.56], leafTint: [1.22, 1.18, 0.98], bend: 0.65, aoMin: 0.56 }),
  // Magnolia champaca: clear stem, upright oval head of long glossy leaves (the planters along the GJB colonnade)
  champa: (v) => ({ H: 4.4, trunkH: 1.5 + (v % 3) * 0.12, trunkR: 0.062, flare: 0.25, lean: 0.06, leader: 2.7, env: { cy: 3.0, rx: 1.12, ry: 1.2, flat: 0.95 }, limbs: [5, 7], angle: [28, 58], reach: [0.5, 0.75], clumps: 14, clumpR: 0.4, points: 130, step: 0.17, gnarl: 0.1, up: 0.05, shell: 0.4, tip: 0.0045,
    leaf: { cells: [[CELL.champa, 1]], size: [0.46, 0.68], cards: 270, sky: 0.25 }, bark: BARK.smooth, barkTint: [0.9, 0.86, 0.8], leafTint: [1.15, 1.15, 0.95], bend: 0.68, aoMin: 0.45, far: { every: 2, scale: 1.35 } }),
  // Ficus benjamina / microcarpa: dense dark dome, fused stems, aerial roots
  ficus: () => ({ H: 10.5, trunkH: 2.4, trunkR: 0.5, flare: 0.6, lean: 0, stems: 3, roots: 14, env: { cy: 6.4, rx: 6.3, ry: 4.4, flat: 0.75 }, limbs: [2, 3], angle: [26, 58], reach: [0.45, 0.65], clumps: 40, clumpR: 1.35, points: 860, step: 0.38, gnarl: 0.1, up: 0.01, shell: 0.6, tip: 0.0075,
    leaf: { cells: [[CELL.ficus, 1]], size: [0.85, 1.2], cards: 2100 }, bark: BARK.mottled, barkTint: [0.95, 0.94, 0.9], leafTint: [1.12, 1.14, 0.98], bend: 0.8, aoMin: 0.33, lobes: 6 }),
  // the old trees over the amphitheatre (gjb_tour 11:56–12:12): two to four stems from one foot, leaning apart, crowns wide enough to meet
  shade: (v) => ({ H: 11.5, trunkH: 1.5 + v * 0.35, trunkR: 0.37, flare: 0.5, lean: 0, stems: 3 - (v % 2), splay: 0.4, env: { cy: 7.1, rx: 6.5 + (v % 2) * 0.4, ry: 4.3, flat: 0.72 }, limbs: [3, 4], angle: [20, 50], reach: [0.5, 0.7], clumps: 46, clumpR: 1.3, shelf: 0.42, points: 880, step: 0.37, gnarl: 0.15, up: 0.02, shell: 0.4, tip: 0.0075,
    leaf: { cells: [[CELL.rain, 1]], flower: [CELL.copperpod, 0.06], size: [0.78, 1.15], cards: 1500, sky: 0.06, flat: 0.72 }, bark: BARK.rough, barkTint: [0.5, 0.45, 0.41], leafTint: [1.06, 1.07, 0.9], bend: 0.62, aoMin: 0.5, lobes: 6 }),
  // young street trees: 0, 1 tabebuia (palmate), 2 pongamia (broad glossy), 3 young feathery rain tree
  sapling: (v) => ({ H: 4.6, trunkH: [1.5, 1.75, 1.45, 1.9][v % 4], trunkR: 0.07, flare: 0.25, lean: 0.12, leader: v % 4 === 3 ? undefined : 3.0, env: { cy: 3.25, rx: v % 4 === 3 ? 1.9 : 1.4, ry: 1.4, flat: 0.8 }, limbs: [5, 6], angle: [26, 56], reach: [0.5, 0.8], clumps: 13, clumpR: 0.48, points: 150, step: 0.19, gnarl: 0.14, up: 0.05, shell: 0.4, tip: 0.0045,
    leaf: { cells: [[[CELL.palmate, CELL.palmate, CELL.broadleaf, CELL.rain][v % 4], 1]], size: [0.5, 0.76], cards: 260, sky: 0.15 }, bark: BARK.smooth, barkTint: [0.88, 0.83, 0.76], leafTint: [1.16, 1.18, 0.94], bend: 0.62, aoMin: 0.55, far: { every: 2, scale: 1.35 } }),
  maroon: () => ({ H: 3.8, trunkH: 1.1, trunkR: 0.055, flare: 0.2, lean: 0.12, env: { cy: 2.65, rx: 1.15, ry: 1.15, flat: 0.8 }, limbs: [4, 5], angle: [20, 48], reach: [0.5, 0.75], clumps: 11, clumpR: 0.4, points: 120, step: 0.17, gnarl: 0.13, up: 0.05, shell: 0.38, tip: 0.0045,
    leaf: { cells: [[CELL.broadleaf, 1]], size: [0.42, 0.62], cards: 230, sky: 0.2 }, bark: BARK.smooth, barkTint: [0.75, 0.68, 0.64], leafTint: [1.75, 0.36, 0.95], bend: 0.62, aoMin: 0.55, far: { every: 2, scale: 1.35 } }),
};

/** Variants per species (their sum must stay within the impostor atlas, see impostor.ts MAX_VARIANTS). */
export const SPECIES_VARIANTS: Record<SpeciesKey, number> = {
  rain: 4, ashoka: 2, gulmohar: 3, copperpod: 3, neem: 3, champa: 3, palm: 2, royalpalm: 1, cloud: 2, sapling: 4, maroon: 2, frangipani: 3, ficus: 2, shade: 2,
};

/** Collision trunk radius at scale 1. */
export const TRUNK_R: Record<SpeciesKey, number> = {
  rain: 0.42, ashoka: 0.16, gulmohar: 0.3, copperpod: 0.27, neem: 0.24, champa: 0.075, palm: 0.3, royalpalm: 0.22, cloud: 0.13, sapling: 0.075, maroon: 0.065, frangipani: 0.17, ficus: 0.55, shade: 0.46,
};

function plantFor(sp: SpeciesKey, v: number): Plant {
  const seed = 1000 + v * 7919 + sp.length * 131 + sp.charCodeAt(0) * 17;
  switch (sp) {
    case 'ashoka': return columnTree(seed, 8.8 + v * 0.8);
    case 'cloud': return tieredTree(seed, 7.4 + v * 0.8);
    case 'frangipani': return candelabraTree(seed);
    case 'palm': return arecaPalm(seed);
    case 'royalpalm': return royalPalm(seed);
    default: return crownTree(SPECS[sp]!(v), seed);
  }
}

export function generateTree(sp: SpeciesKey, variant: number): TreeModel {
  const P = plantFor(sp, variant);
  const build = (lod: 0 | 1): TreeLOD => {
    const bark = new Geo(), leaves = new Geo(), owner: Card[] = [];
    meshWood(bark, P, lod);
    P.cards.forEach((c, i) => {
      if (lod && c.mode !== 'frond' && i % P.far.every) return;
      if (lod && c.rachis) meshCard(leaves, { ...c, rachis: c.rachis.filter((_, k) => k % 2 === 0 || k === c.rachis!.length - 1) }, 1, 0);
      else meshCard(leaves, c, lod ? P.far.scale : 1, lod ? 0 : P.fold);
      while (owner.length < leaves.count) owner.push(c);
    });
    shadeCards(leaves, owner, P);
    return { bark: bark.finish(P.H), leaves: leaves.finish(P.H) };
  };
  return { lod0: build(0), lod1: build(1), height: P.H, radius: P.R, trunkR: P.trunkR };
}
