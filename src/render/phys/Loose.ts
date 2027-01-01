import * as THREE from 'three';
import type { StaticCollision } from '../../sim/Collision';
import type { World } from '../../sim/World';
import { lean } from '../lean';
import { KNOCK } from '../../world/topple';
import { shove } from './toppled';
import { LOOSE, WEIGHTS, paint, type LooseThing, type Piece, type Weight } from '../../world/loose';
import { DOLL_N, DOLL_R, type Ragdoll } from '../chars/ragdoll';
import { DT, Rigid, shapeOf, type Shape } from './rigid';
import { CN, drawnLift, SolidSet, TQ } from './solids';
import { hyp } from './hyp';

/**
 * Chairs, cartons, bags, bottles: what lies about and is in nobody's way (world/loose.ts). At rest each is a few vertices of a big
 * merged mesh and costs nothing. Shot, kicked, blown over or fallen upon, it is taken out of that mesh, drawn by itself while it
 * moves (rigid.ts), and written back into it where it comes to lie.
 */
const ACTIVE = { low: 8, medium: 16, high: 28, ultra: 40 };
/** what a bullet gives to what it hits, kg m/s (a good deal more than in life) */
const HIT: Record<string, number> = { pistol: 3.5, smg: 3, rifle: 7, lmg: 7, revolver: 9, shotgun: 2.4, crossbow: 8, arcgun: 1.5 };
const CELL = 2;

interface Item {
  t: LooseThing; w: Weight; shape: Shape;
  /** middle of the mass, and how the thing stands */
  x: number; y: number; z: number; R: Float64Array; q: Float64Array; reach: number;
  body: Rigid | null; obj: THREE.Group | null;
  /** it cannot move (stuck inside something solid, or broken) */
  fixed: boolean; gone: boolean;
  /** not where the set dresser put it */
  moved: boolean;
  /** when it came to rest */
  lay: number;
  mark: number;
  key: number;
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const cellKey = (i: number, j: number): number => (i + 512) * 1024 + j + 512;

/** nearest point of an item's box: how far inside (negative: outside), the way out and the point */
/** what is about to be written into a merged mesh: indices, places, normals */
let IX = new Uint32Array(1024), BP = new Float32Array(3072), BN = new Int8Array(4096);
/** what inside() is asked: x, y, z, margin */
const IQ = new Float64Array(4);
const H = { d: 0, nx: 0, ny: 0, nz: 0, x: 0, y: 0, z: 0 };

export class Loose {
  readonly group = new THREE.Group();
  private items: Item[] = [];
  private grid = new Map<number, Item[]>();
  private active: Item[] = [];
  /** things near the camera, looked up now and then */
  private near: Item[] = [];
  private nearT = 0; private nx = 1e9; private nz = 0;
  private cap: number;
  private t = 0;
  private acc = 0;
  private mark = 0;
  private budget = 0;
  private swung = new Map<number, boolean>();
  /** a bullet went into something: where, which way out, what it is made of */
  onChip: ((x: number, y: number, z: number, nx: number, ny: number, nz: number, w: Weight) => void) | null = null;
  /** something brittle broke: its middle, half sizes, speed */
  onBreak: ((x: number, y: number, z: number, h: number, dx: number, dy: number, dz: number, kind: 'glass' | 'china', name: string) => void) | null = null;
  /** a thing struck the floor or a wall at v m/s */
  onKnock: ((x: number, y: number, z: number, v: number, w: Weight) => void) | null = null;

  constructor(quality: keyof typeof ACTIVE, private col: StaticCollision) {
    this.cap = ACTIVE[quality];
    this.group.name = 'loose';
    this.group.matrixAutoUpdate = false;
  }

  get moving(): number { return this.active.length; }
  get count(): number { return this.items.length; }

  /** A new game: everything stands where it was again. */
  attach(col: StaticCollision): void {
    this.col = col;
    while (this.active.length) this.settle(this.active[0]);
    if (this.items.length !== LOOSE.length) this.collect();
    for (const it of this.items) if (it.moved || it.gone) this.reset(it);
    this.swung.clear();
  }

  private collect(): void {
    const shapes = new Map<string, Shape>();
    this.items = [];
    this.grid.clear();
    for (const t of LOOSE) {
      if (!t.pieces.length || t.pieces.some((p) => !p.home.mesh)) continue;
      let sh = shapes.get(t.name);
      if (!sh) shapes.set(t.name, (sh = shapeOf(t.pieces)));
      const it: Item = { t, w: KNOCK[t.name] && t.topple !== undefined ? KNOCK[t.name] : WEIGHTS[t.name], shape: sh, x: 0, y: 0, z: 0, R: new Float64Array(9), q: new Float64Array(4), reach: sh.reach * t.scale, body: null, obj: null, fixed: false, gone: false, moved: false, lay: -9, mark: 0, key: -1 };
      this.stand(it, t.m); it.fixed = t.topple !== undefined;
      this.items.push(it);
    }
  }

  /** Where it stands, from its matrix. */
  private stand(it: Item, m: THREE.Matrix4): void {
    m.decompose(_p, _q, _s);
    const e = m.elements, s = it.t.scale, h = it.shape, R = it.R;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[r * 3 + c] = e[c * 4 + r] / s;
    it.q.set([_q.x, _q.y, _q.z, _q.w]);
    it.x = _p.x + (R[0] * h.cx + R[1] * h.cy + R[2] * h.cz) * s;
    it.y = _p.y + (R[3] * h.cx + R[4] * h.cy + R[5] * h.cz) * s;
    it.z = _p.z + (R[6] * h.cx + R[7] * h.cy + R[8] * h.cz) * s;
    this.file(it);
  }
  private file(it: Item): void {
    const k = cellKey(Math.floor(it.x / CELL), Math.floor(it.z / CELL));
    if (k === it.key) return;
    const old = this.grid.get(it.key), i = old ? old.indexOf(it) : -1;
    if (i >= 0) { old![i] = old![old!.length - 1]; old!.pop(); }
    it.key = k;
    const g = this.grid.get(k);
    if (g) g.push(it); else this.grid.set(k, [it]);
  }

  /** Its matrix where it is now. */
  private matrix(it: Item, out: THREE.Matrix4): THREE.Matrix4 {
    const s = it.t.scale, h = it.shape, R = it.R;
    return out.set(
      R[0] * s, R[1] * s, R[2] * s, it.x - (R[0] * h.cx + R[1] * h.cy + R[2] * h.cz) * s,
      R[3] * s, R[4] * s, R[5] * s, it.y - (R[3] * h.cx + R[4] * h.cy + R[5] * h.cz) * s,
      R[6] * s, R[7] * s, R[8] * s, it.z - (R[6] * h.cx + R[7] * h.cy + R[8] * h.cz) * s, 0, 0, 0, 1);
  }

  // ---------------------------------------------------------------- in and out of the merged meshes
  private show(p: Piece, on: boolean): void {
    const I = p.geo.index!.array, n = I.length;
    if (IX.length < n) IX = new Uint32Array(n * 2);
    for (let i = 0; i < n; i++) IX[i] = on ? I[i] + p.v0 : p.v0;
    lean.write(p.home.mesh!.geometry.index!, p.i0, IX, n);
  }

  /** Vertices of a part, turned and placed by m, into positions and normals from vertex `at` on. */
  private bake(p: Piece, m: THREE.Matrix4, pos: Float32Array, nrm: Int8Array, at: number): void {
    const P = p.geo.attributes.position.array, N = p.geo.attributes.normal.array, e = m.elements, n = P.length;
    for (let i = 0, o = at * 3, k = at * 4; i < n; i += 3, o += 3, k += 4) {
      const x = P[i], y = P[i + 1], z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2];
      pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const u = e[0] * a + e[4] * b + e[8] * c, v = e[1] * a + e[5] * b + e[9] * c, w = e[2] * a + e[6] * b + e[10] * c, l = 127 / (hyp(u, v, w) || 1);
      nrm[k] = Math.round(u * l); nrm[k + 1] = Math.round(v * l); nrm[k + 2] = Math.round(w * l);
    }
  }

  /** Take it out of its mesh and let it go. Null when it cannot move or too much is moving already. */
  private loosen(it: Item, force = false): Rigid | null {
    if (it.body) { if (it.body.asleep) it.body.wake(); return it.body; }
    if (it.fixed || it.gone || this.active.length >= this.cap || (!force && this.budget <= 0)) return null;
    this.budget--;
    const s = it.t.scale, h = it.shape, b = new Rigid(h, s, it.w.kg, it.w.f ?? 0.5, it.w.e ?? 0.15, new SolidSet(this.col));
    b.x = it.x; b.y = it.y; b.z = it.z; b.q.set(it.q); b.turned();
    // stuck inside a cupboard or a pile that is solid?
    b.solids.cover(it.x, it.y, it.z, b.reach + 0.1);
    const mx = it.x + (it.R[0] * h.bx + it.R[1] * h.by + it.R[2] * h.bz) * s, my = it.y + (it.R[3] * h.bx + it.R[4] * h.by + it.R[5] * h.bz) * s, mz = it.z + (it.R[6] * h.bx + it.R[7] * h.by + it.R[8] * h.bz) * s;
    TQ[0] = mx; TQ[1] = my; TQ[2] = mz; TQ[3] = 0.01; TQ[4] = mx; TQ[5] = my; TQ[6] = mz;
    for (let k = b.solids.touch() - 1; k >= 0; k--) if (CN[k * 4 + 3] > 0.05) { it.fixed = true; return null; }
    // it was set down on the drawn floor by eye: do not let it jump
    let low = 1e9, lx = 0, lz = 0;
    for (let i = 0; i < h.n; i++) { const a = h.pts[i * 3], c = h.pts[i * 3 + 1], e = h.pts[i * 3 + 2], y = it.y + (it.R[3] * a + it.R[4] * c + it.R[5] * e) * s; if (y < low) { low = y; lx = it.x + (it.R[0] * a + it.R[1] * c + it.R[2] * e) * s; lz = it.z + (it.R[6] * a + it.R[7] * c + it.R[8] * e) * s; } }
    const d = low - this.floor((lx + it.x) / 2, (lz + it.z) / 2, low + 0.2);
    if (Math.abs(d) < 0.1) b.base = d;
    it.body = b;
    const obj = new THREE.Group();
    obj.matrixAutoUpdate = false;
    for (const p of it.t.pieces) {
      this.show(p, false);
      if (p.far && it.t.pieces.some((q) => !q.far)) continue; // the near version flies
      const src = p.home.mesh!, A = p.geo.attributes, U = A.uv.array, n = A.position.count, g = new THREE.BufferGeometry();
      const pos = new Float32Array(n * 3), nrm = new Int8Array(n * 4), uv = new Uint16Array(n * 2);
      // (as SetDresser wrote them: of the merged mesh only what still changes is in memory, see render/lean.ts)
      for (let i = 0; i < n * 2; i++) uv[i] = Math.round(Math.min(1, Math.max(0, U[i])) * 65535);
      this.bake(p, p.local ?? _n.identity(), pos, nrm, 0);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
      g.setAttribute('color', new THREE.BufferAttribute(paint(p.geo, p.col), 4, true));
      if (A.fu) g.setAttribute('fu', new THREE.BufferAttribute((A.fu.array as Uint8Array).slice(), 4, false));
      g.setIndex(p.geo.index);
      g.computeBoundingSphere();
      const k = new THREE.Mesh(g, src.material);
      k.matrixAutoUpdate = false;
      k.castShadow = src.castShadow; k.receiveShadow = src.receiveShadow; k.renderOrder = src.renderOrder;
      obj.add(k);
    }
    if (it.t.shade?.home.mesh) this.show(it.t.shade, false);
    it.obj = obj;
    it.moved = true;
    this.group.add(obj);
    this.active.push(it);
    // what stands on it comes along
    const top = it.y + it.reach;
    this.around(it.x, it.z, it.reach + 0.4, (o) => {
      if (o === it || o.body || o.y < it.y + 0.05 || o.y > top + 0.5) return;
      IQ[0] = o.x; IQ[1] = o.y - Math.min(o.reach, 0.3); IQ[2] = o.z; IQ[3] = 0.06;
      if (this.inside(it)) this.loosen(o, true);
    });
    return b;
  }

  /** It has come to rest (or must): back into the merged mesh. */
  private settle(it: Item): void {
    const i = this.active.indexOf(it);
    if (i >= 0) { this.active[i] = this.active[this.active.length - 1]; this.active.pop(); }
    const b = it.body;
    if (b) { it.x = b.x; it.y = b.y; it.z = b.z; it.q.set(b.q); it.R.set(b.R); }
    it.body = null;
    this.strip(it);
    it.lay = this.t;
    if (it.y < -30) { it.gone = true; return; }
    this.file(it);
    this.place(it, this.matrix(it, _m), true);
  }
  private strip(it: Item): void {
    if (!it.obj) return;
    for (const k of it.obj.children) { const g = (k as THREE.Mesh).geometry; g.setIndex(null); g.dispose(); }
    it.obj.removeFromParent();
    it.obj = null;
  }
  private place(it: Item, m: THREE.Matrix4, shade: boolean): void {
    for (const p of it.t.pieces) {
      const g = p.home.mesh!.geometry, P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, n = p.geo.attributes.position.count;
      if (BP.length < n * 3) { BP = new Float32Array(n * 6); BN = new Int8Array(n * 8); }
      this.bake(p, p.local ? _n.multiplyMatrices(m, p.local) : m, BP, BN, 0);
      lean.write(P, p.v0 * 3, BP, n * 3);
      lean.write(N, p.v0 * 4, BN, n * 4);
      this.show(p, true);
      p.home.grow?.(it.x, it.y, it.z, it.reach);
    }
    if (shade) this.shade(it);
  }
  /** The soft shadow under it: only where it lies on something even. */
  private shade(it: Item): void {
    const p = it.t.shade;
    if (!p?.home.mesh) return;
    const R = it.R, h = it.shape, s = it.t.scale;
    // the box's axis that lies flattest gives the direction
    let k = 0;
    for (let c = 1; c < 3; c++) if (Math.abs(R[3 + c]) < Math.abs(R[3 + k])) k = c;
    const l = hyp(R[k], R[6 + k]) || 1, ux = R[k] / l, uz = R[6 + k] / l, H3 = [h.hx, h.hy, h.hz];
    let a = 0, b = 0, ey = 0;
    for (let c = 0; c < 3; c++) { a += Math.abs(R[c] * ux + R[6 + c] * uz) * H3[c]; b += Math.abs(-R[c] * uz + R[6 + c] * ux) * H3[c]; ey += Math.abs(R[3 + c]) * H3[c]; }
    a = a * s * 1.3 + 0.05; b = b * s * 1.3 + 0.05;
    const cx = it.x + (R[0] * h.bx + R[1] * h.by + R[2] * h.bz) * s, cy = it.y + (R[3] * h.bx + R[4] * h.by + R[5] * h.bz) * s, cz = it.z + (R[6] * h.bx + R[7] * h.by + R[8] * h.bz) * s, low = cy - ey * s;
    for (const [x, z] of [[a, b], [a, -b], [-a, b], [-a, -b], [0, 0]]) if (Math.abs(this.floor(cx + ux * x - uz * z, cz + uz * x + ux * z, low + 0.2) - low) > 0.05) return;
    const P = p.home.mesh.geometry.attributes.position as THREE.BufferAttribute, d = BP, y = low + 0.012;
    // corners in the order of SetDresser.quad: (-,+) (+,+) (+,-) (-,-), seen from above
    const c = [[-a, b], [a, b], [a, -b], [-a, -b]];
    for (let i = 0; i < 4; i++) { d[i * 3] = cx + ux * c[i][0] - uz * c[i][1]; d[i * 3 + 1] = y; d[i * 3 + 2] = cz + uz * c[i][0] + ux * c[i][1]; }
    lean.write(P, p.v0 * 3, d, 12);
    this.show(p, true);
    p.home.grow?.(cx, y, cz, hyp(a, b));
  }
  private reset(it: Item): void {
    it.moved = it.gone = false; it.fixed = it.t.topple !== undefined;
    it.lay = -9;
    this.stand(it, it.t.m);
    this.place(it, it.t.m, false);
    const p = it.t.shade;
    if (p?.home.mesh) { // (its corners may have been moved)
      this.shade(it);
    }
  }

  private floor(x: number, z: number, y: number): number { const g = this.col.groundAt(x, z, y); return g + drawnLift(x, z, g, this.col.groundTag); }

  // ---------------------------------------------------------------- what moves it
  private around(x: number, z: number, r: number, f: (it: Item) => void): void {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const g = this.grid.get(cellKey(i, j)); if (g) for (let k = g.length - 1; k >= 0; k--) f(g[k]); }
  }

  /** The same as a list (one that is used again: done with it before the next call); no garbage where it runs for everybody every frame. */
  private pick(x: number, z: number, r: number): Item[] {
    const i0 = Math.floor((x - r) / CELL), i1 = Math.floor((x + r) / CELL), j0 = Math.floor((z - r) / CELL), j1 = Math.floor((z + r) / CELL), out = this.picked;
    let n = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const g = this.grid.get(cellKey(i, j)); if (g) for (let k = g.length - 1; k >= 0; k--) out[n++] = g[k]; }
    out.length = n;
    return out;
  }
  private picked: Item[] = [];

  /** Is the point IQ (x, y, z) within IQ[3] of the item's box? Fills H. */
  private inside(it: Item): boolean {
    const x = IQ[0], y = IQ[1], z = IQ[2], m = IQ[3], b = it.body, R = b ? b.R : it.R, h = it.shape, s = it.t.scale;
    const dx = x - (b ? b.x : it.x), dy = y - (b ? b.y : it.y), dz = z - (b ? b.z : it.z);
    if (dx * dx + dy * dy + dz * dz > (it.reach + m) * (it.reach + m)) return false;
    const a = R[0] * dx + R[3] * dy + R[6] * dz - h.bx * s, c = R[1] * dx + R[4] * dy + R[7] * dz - h.by * s, e = R[2] * dx + R[5] * dy + R[8] * dz - h.bz * s;
    const px = h.hx * s + m - Math.abs(a), py = h.hy * s + m - Math.abs(c), pz = h.hz * s + m - Math.abs(e);
    if (px < 0 || py < 0 || pz < 0) return false;
    let k = 0, d = px;
    if (py < d) { k = 1; d = py; }
    if (pz < d) { k = 2; d = pz; }
    const g = (k === 0 ? a : k === 1 ? c : e) < 0 ? -1 : 1;
    H.d = d; H.nx = R[k] * g; H.ny = R[3 + k] * g; H.nz = R[6 + k] * g;
    return true;
  }

  /** A bullet from a to b: what it passes through gets a push. */
  shot(a: THREE.Vector3, b: THREE.Vector3, weapon: string): void {
    const J = HIT[weapon];
    if (!J || !this.near.length) return;
    let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const L = hyp(dx, dy, dz);
    if (L < 0.1) return;
    dx /= L; dy /= L; dz /= L;
    const hits: [number, Item][] = [];
    for (const it of this.near) {
      if (it.gone) continue;
      const B = it.body, ox = (B ? B.x : it.x) - a.x, oy = (B ? B.y : it.y) - a.y, oz = (B ? B.z : it.z) - a.z, t = ox * dx + oy * dy + oz * dz;
      if (t < 0.3 || t > L + it.reach || ox * ox + oy * oy + oz * oz - t * t > it.reach * it.reach) continue;
      const q = this.ray(it, a.x, a.y, a.z, dx, dy, dz);
      if (q >= 0 && q < L + 0.05) hits.push([q, it]);
    }
    if (!hits.length) return;
    hits.sort((p, q) => p[0] - q[0]);
    let j = J;
    for (const [q, it] of hits) {
      if (j < J * 0.3) break;
      const x = a.x + dx * q, y = a.y + dy * q, z = a.z + dz * q;
      if (it.w.open && ((it.t.m.elements[12] * 91 + y * 517) % 1 + 1) % 1 > 0.6) continue; // between the legs
      j *= 0.5;
      this.ray(it, a.x, a.y, a.z, dx, dy, dz);
      this.onChip?.(x, y, z, H.nx, H.ny, H.nz, it.w);
      if (it.w.brittle) { this.smash(it, dx, dy, dz, j * 2); continue; }
      const r = this.loosen(it, true);
      if (r) { r.push(x - r.x, y - r.y, z - r.z, dx * j * 2, dy * j * 2 + j * 0.25, dz * j * 2); r.limit(7, 14); }
    }
  }
  /** Distance along a ray to the item's box, -1: past it. Fills the normal in H. */
  private ray(it: Item, x: number, y: number, z: number, dx: number, dy: number, dz: number): number {
    const b = it.body, R = b ? b.R : it.R, h = it.shape, s = it.t.scale, ox = x - (b ? b.x : it.x), oy = y - (b ? b.y : it.y), oz = z - (b ? b.z : it.z);
    let t0 = 0, t1 = 1e9, k = 0, g = 1;
    for (let i = 0; i < 3; i++) {
      const o = R[i] * ox + R[3 + i] * oy + R[6 + i] * oz - (i === 0 ? h.bx : i === 1 ? h.by : h.bz) * s, d = R[i] * dx + R[3 + i] * dy + R[6 + i] * dz, e = (i === 0 ? h.hx : i === 1 ? h.hy : h.hz) * s;
      if (Math.abs(d) < 1e-7) { if (Math.abs(o) > e) return -1; continue; }
      let u = (-e - o) / d, v = (e - o) / d, c = -1;
      if (u > v) { const q = u; u = v; v = q; c = 1; }
      if (u > t0) { t0 = u; k = i; g = c; }
      if (v < t1) t1 = v;
      if (t0 > t1) return -1;
    }
    H.nx = R[k] * g; H.ny = R[3 + k] * g; H.nz = R[6 + k] * g;
    return t0;
  }

  private smash(it: Item, dx: number, dy: number, dz: number, j: number): void {
    const b = it.body, v = Math.min(3, j);
    const x = b ? b.x : it.x, y = b ? b.y : it.y, z = b ? b.z : it.z;
    if (b) { const i = this.active.indexOf(it); if (i >= 0) { this.active[i] = this.active[this.active.length - 1]; this.active.pop(); } it.body = null; this.strip(it); }
    else { for (const p of it.t.pieces) this.show(p, false); if (it.t.shade?.home.mesh) this.show(it.t.shade, false); }
    it.gone = true;
    this.onBreak?.(x, y, z, it.reach * 0.7, dx * v, dy * v, dz * v, it.w.brittle!, it.t.name);
  }

  /** Something went off. */
  blast(x: number, y: number, z: number, R: number, v: number): void {
    const list: [number, Item][] = [];
    this.around(x, z, R + 0.5, (it) => { if (!it.gone) { const d = hyp(it.x - x, it.y - y, it.z - z); if (d < R + it.reach) list.push([d, it]); } });
    for (const it of this.active) if (!list.some((l) => l[1] === it)) { const d = hyp(it.body!.x - x, it.body!.y - y, it.body!.z - z); if (d < R) list.push([d, it]); }
    list.sort((a, b) => a[0] - b[0]);
    for (const [d, it] of list) {
      const b0 = it.body, px = b0 ? b0.x : it.x, py = b0 ? b0.y : it.y, pz = b0 ? b0.z : it.z;
      if (!this.col.los(x, y + 0.3, z, px, py + 0.1, pz)) continue;
      const k = 1 - Math.max(0, d - 0.5) / R;
      if (it.w.brittle && k > 0.45) { this.smash(it, (px - x) / (d || 1), 0.5, (pz - z) / (d || 1), 2.5); continue; }
      const b = this.loosen(it, true);
      if (!b) continue;
      // light things go far, heavy ones hardly budge
      const S = it.shape, s = it.t.scale, area = 4 * s * s * (S.hx * S.hy + S.hy * S.hz + S.hx * S.hz) / 1.5, sp = Math.min(v * 0.9, (v * 12 * area * (it.w.open ? 0.4 : 1)) / (it.w.kg + 1.5)) * k;
      const l = hyp(px - x, pz - z) || 1, nx = (px - x) / l, nz = (pz - z) / l, j = sp * it.w.kg, a = it.reach * 0.35, r = (q: number): number => (((it.t.m.elements[12] * 37 + it.t.m.elements[14] * 11 + q * 7.7) % 1) + 1) % 1 - 0.5;
      b.push(-nx * a + r(1) * a, -a * 0.6 + r(2) * a, -nz * a + r(3) * a, nx * j * 0.85, j * (0.45 + 0.3 * k), nz * j * 0.85);
      b.limit(9, 15);
    }
  }

  /** People who walk into things. */
  private tread(w: World, cx: number, cz: number, dt: number): void {
    for (let g = 0; g < 2; g++) for (const a of g ? w.zombies : w.survivors) {
      const ax = a.pos.x, az = a.pos.z;
      if (!a.alive || (a as { rideId?: number }).rideId || Math.abs(ax - cx) > 16 || Math.abs(az - cz) > 16) continue;
      if (!g) { const on = a.anim.meleeP >= 0.38 && a.anim.meleeP < 0.7, was = this.swung.get(a.id) ?? false; if (on && !was) this.swing(ax, a.pos.y, az, a.yaw + Math.PI); this.swung.set(a.id, on); }
      const sx = (ax - a.prev.x) * 60, sz = (az - a.prev.z) * 60, sp = hyp(sx, sz);
      if (sp < 0.35) continue;
      const big = a.radius > 0.5, r = big ? 0.42 : 0.24, vx = sx / sp, vz = sz / sp, y0 = a.pos.y;
      for (const it of this.pick(ax, az, 1.3)) {
        if (it.gone || it.fixed || it.w.still) continue;
        const b = it.body, ix = b ? b.x : it.x, iy = b ? b.y : it.y, iz = b ? b.z : it.z;
        if (iy - it.reach > y0 + 1.4 || iy + it.reach < y0 || (ix - ax) ** 2 + (iz - az) ** 2 > (it.reach + r) ** 2) continue;
        // the nearest point of its box to the legs, at the height where they meet
        const hy = Math.max(y0 + 0.05, Math.min(y0 + 0.9, iy)), R = b ? b.R : it.R, h = it.shape, s = it.t.scale, dx = ax - ix, dy = hy - iy, dz = az - iz;
        const u = R[0] * dx + R[3] * dy + R[6] * dz, v = R[1] * dx + R[4] * dy + R[7] * dz, q = R[2] * dx + R[5] * dy + R[8] * dz;
        const cu = Math.max((h.bx - h.hx) * s, Math.min((h.bx + h.hx) * s, u)), cv = Math.max((h.by - h.hy) * s, Math.min((h.by + h.hy) * s, v)), cq = Math.max((h.bz - h.hz) * s, Math.min((h.bz + h.hz) * s, q));
        const px = R[0] * cu + R[1] * cv + R[2] * cq, py = R[3] * cu + R[4] * cv + R[5] * cq, pz = R[6] * cu + R[7] * cv + R[8] * cq;
        let nx = ix + px - ax, nz = iz + pz - az;
        const d = hyp(nx, nz);
        if (d >= r || Math.abs(iy + py - hy) > 0.3) continue;
        if (iy + it.reach * 0.5 < y0 + 0.07 && ((ix * 53 + iz * 17) % 1 + 1) % 1 > 0.5) continue; // stepped over
        if (d < 0.05) { nx = vx; nz = vz; } else { nx = nx / d * 0.6 + vx * 0.4; nz = nz / d * 0.6 + vz * 0.4; const l = hyp(nx, nz) || 1; nx /= l; nz /= l; }
        if (nx * vx + nz * vz < 0.15) continue; // brushing past
        const body = this.loosen(it);
        if (!body) continue;
        const rx = px, ry = Math.max(-it.reach, Math.min(it.reach, py)), rz = pz;
        const ux = body.vx + body.wy * rz - body.wz * ry, uz = body.vz + body.wx * ry - body.wy * rx, want = Math.min(3.2, sp) * (nx * vx + nz * vz) * (big ? 1.25 : 1) - (ux * nx + uz * nz);
        if (want <= 0) continue;
        const j = Math.min(want / body.k(rx, ry, rz, nx, 0, nz), (big ? 900 : 420) * dt); // nobody pushes harder than this
        body.push(rx, ry * 0.4, rz, nx * j, j * 0.1, nz * j);
        if (body.asleep) body.wake();
      }
    }
  }
  /** The bat. */
  private swing(x: number, y: number, z: number, yaw: number): void {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let n = 2;
    this.around(x + fx, z + fz, 1.6, (it) => {
      if (n <= 0 || it.gone) return;
      const b0 = it.body, dx = (b0 ? b0.x : it.x) - x, dz = (b0 ? b0.z : it.z) - z, dy = (b0 ? b0.y : it.y) - y, d = hyp(dx, dz) || 1;
      if (d > 1.7 + it.reach * 0.5 || dy > 1.7 || dy < 0.1 || (dx * fx + dz * fz) / d < 0.5) return;
      n--;
      if (it.w.brittle) { this.smash(it, fx, 0.2, fz, 3); return; }
      const b = this.loosen(it, true);
      if (b) { b.push(0, it.reach * 0.3, 0, fx * 11 + fz * 4, 3, fz * 11 - fx * 4); b.limit(6, 12); }
    });
  }

  /** A falling body against the things near it (called for each of its steps). */
  doll(d: Ragdoll): void {
    if (d.speed < 0.25 && !this.active.length) return;
    const B = d.box, p = d.p, o = d.o;
    for (const it of this.pick(d.cx, d.cz, d.reach + 0.6)) {
      if (it.gone || it.fixed) continue;
      const b0 = it.body, ix = b0 ? b0.x : it.x, iy = b0 ? b0.y : it.y, iz = b0 ? b0.z : it.z, e = it.reach;
      if (ix + e < B[0] || ix - e > B[3] || iy + e < B[1] || iy - e > B[4] || iz + e < B[2] || iz - e > B[5]) continue;
      const soft = !!it.w.open;
      for (let i = 0; i < DOLL_N; i++) {
        const a = i * 3, r = DOLL_R[i] * d.s * (soft ? 0.5 : 1);
        IQ[0] = p[a]; IQ[1] = p[a + 1]; IQ[2] = p[a + 2]; IQ[3] = r;
        if (!this.inside(it)) continue;
        const { nx, ny, nz } = H, dep = H.d;
        let vx = (p[a] - o[a]) * 90, vy = (p[a + 1] - o[a + 1]) * 90, vz = (p[a + 2] - o[a + 2]) * 90;
        let b = it.body;
        if (!b) { if (vx * nx + vy * ny + vz * nz > -0.7) { if (!soft) { const k = dep * 0.3; p[a] += nx * k; p[a + 1] += ny * k; p[a + 2] += nz * k; o[a] += nx * k; o[a + 1] += ny * k; o[a + 2] += nz * k; } continue; } b = this.loosen(it); if (!b) continue; }
        const rx = p[a] - b.x, ry = p[a + 1] - b.y, rz = p[a + 2] - b.z;
        vx -= b.vx + b.wy * rz - b.wz * ry; vy -= b.vy + b.wz * rx - b.wx * rz; vz -= b.vz + b.wx * ry - b.wy * rx;
        const vn = vx * nx + vy * ny + vz * nz, im = 1 / (4.5 * d.s), K = b.k(rx, ry, rz, nx, ny, nz);
        if (vn < 0) {
          const j = (-vn * (soft ? 0.5 : 0.9)) / (K + im), k = (j * im) / 90;
          o[a] -= nx * k; o[a + 1] -= ny * k; o[a + 2] -= nz * k;
          b.push(rx, ry, rz, -nx * j, -ny * j, -nz * j); b.limit(5, 9);
          if (b.asleep) b.wake();
        }
        if (!soft) { const k = dep * 0.35 * (im / (K + im)) + 0.0005; p[a] += nx * k; p[a + 1] += ny * k; p[a + 2] += nz * k; o[a] += nx * k; o[a + 1] += ny * k; o[a + 2] += nz * k; }
        const back = dep * (soft ? 0.03 : 0.12);
        b.x -= nx * back; b.z -= nz * back;
      }
    }
  }

  /** Something big and hard drives through (a bus, a car): a box at (x, z), its heading, half width, half length, height and speed. */
  plough(x: number, y: number, z: number, yaw: number, hw: number, hl: number, h: number, v: number, most = 10): void {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    this.budget = Math.max(this.budget, 3);
    this.around(x, z, hyp(hw, hl) + 0.5, (it) => {
      if (it.gone || it.fixed) return;
      const b0 = it.body, dx = (b0 ? b0.x : it.x) - x, dz = (b0 ? b0.z : it.z) - z, dy = (b0 ? b0.y : it.y) - y, a = dx * s + dz * c, l = dx * c - dz * s;
      if (dy < -0.3 || dy > h || Math.abs(l) > hw + it.reach * 0.6 || Math.abs(a) > hl + it.reach * 0.6) return;
      const b = this.loosen(it);
      if (!b) return;
      const side = l > 0 ? 1 : -1, gx = s * 0.85 + c * side * 0.5, gz = c * 0.85 - s * side * 0.5, want = Math.abs(v) * 1.1 - (b.vx * gx + b.vz * gz);
      if (want > 0) { b.push(0, -it.reach * 0.3, 0, gx * want * it.w.kg, want * it.w.kg * 0.15, gz * want * it.w.kg); b.limit(most, most + 4); if (b.asleep) b.wake(); }
    });
  }

  /** One that stood in the way was struck: from now on it is a loose thing like the others. */
  topple(n: number, vx: number, vz: number, from: { x: number; y: number; z: number }): void {
    const it = this.items.find((q) => q.t.topple === n); if (!it || !it.fixed) return;
    it.fixed = false; it.moved = true;
    const b = this.loosen(it, true); if (b) shove(b, vx, vz, from);
  }

  // ---------------------------------------------------------------- every frame
  update(dt: number, w: World | null, cam: { x: number; y: number; z: number }): void {
    this.t += dt;
    this.budget = Math.min(4, this.budget + 1 + dt * 60);
    if (!this.items.length) return;
    if ((this.nearT -= dt) < 0 || Math.abs(cam.x - this.nx) + Math.abs(cam.z - this.nz) > 4) {
      this.nearT = 0.7; this.nx = cam.x; this.nz = cam.z;
      this.near.length = 0;
      this.around(cam.x, cam.z, 26, (it) => { this.near.push(it); });
    }
    if (w && this.near.length) this.tread(w, cam.x, cam.z, dt);
    const A = this.active;
    if (!A.length) { this.acc = 0; return; }
    this.acc = Math.min(this.acc + dt, 3 * DT + 1e-6);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.meet();
      for (const it of A) { const b = it.body!; if (!b.asleep) { b.step(); if (b.knock > 1.2 && this.onKnock) this.onKnock(b.x, b.y, b.z, b.knock, it.w); } }
    }
    let put = 2; // no more than so many are written back in one frame
    for (let i = A.length - 1; i >= 0; i--) {
      const it = A[i], b = it.body!;
      if (b.asleep && put > 0) { put--; this.settle(it); continue; }
      it.x = b.x; it.y = b.y; it.z = b.z; it.R.set(b.R);
      this.file(it);
      const o = it.obj!;
      this.matrix(it, o.matrix);
      // between two steps
      const k = this.acc; o.matrix.elements[12] += b.vx * k; o.matrix.elements[13] += b.vy * k * (b.touching ? 0 : 1); o.matrix.elements[14] += b.vz * k;
      o.matrixWorldNeedsUpdate = true;
    }
  }

  /** Things against one another. */
  private meet(): void {
    for (const it of this.active) {
      const b = it.body!;
      if (b.asleep) continue;
      const S = it.shape, s = it.t.scale, R = b.R;
      this.mark++;
      for (const q of this.pick(b.x, b.z, it.reach + 0.8)) {
        if (q === it || q.gone) continue;
        const c = q.body, dx = (c ? c.x : q.x) - b.x, dy = (c ? c.y : q.y) - b.y, dz = (c ? c.z : q.z) - b.z, m = it.reach + q.reach;
        if (dx * dx + dy * dy + dz * dz > m * m) continue;
        for (let i = 0; i < S.n; i++) {
          const u = S.pts[i * 3] * s, v = S.pts[i * 3 + 1] * s, w = S.pts[i * 3 + 2] * s, rx = R[0] * u + R[1] * v + R[2] * w, ry = R[3] * u + R[4] * v + R[5] * w, rz = R[6] * u + R[7] * v + R[8] * w;
          IQ[0] = b.x + rx; IQ[1] = b.y + ry; IQ[2] = b.z + rz; IQ[3] = 0;
          if (!this.inside(q)) continue;
          const { nx, ny, nz, d } = H;
          let e = q.body;
          const px = e ? b.x + rx - e.x : 0, py = e ? b.y + ry - e.y : 0, pz = e ? b.z + rz - e.z : 0;
          let vx = b.vx + b.wy * rz - b.wz * ry, vy = b.vy + b.wz * rx - b.wx * rz, vz = b.vz + b.wx * ry - b.wy * rx;
          if (e) { vx -= e.vx + e.wy * pz - e.wz * py; vy -= e.vy + e.wz * px - e.wx * pz; vz -= e.vz + e.wx * py - e.wy * px; }
          const vn = vx * nx + vy * ny + vz * nz;
          if (!e && vn * b.kg < -2.2 && this.t - q.lay > 0.3) { e = this.loosen(q); if (e) continue; } // struck hard enough to go too
          const K = b.k(rx, ry, rz, nx, ny, nz) + (e ? e.k(px, py, pz, nx, ny, nz) : 0);
          if (vn < 0) {
            const j = (-vn * (vn < -0.8 ? 1.2 : 1)) / K, tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz, l = hyp(tx, ty, tz) || 1, f = Math.min(0.4 * j, (l / K) * 0.6) / l;
            const jx = nx * j - tx * f, jy = ny * j - ty * f, jz = nz * j - tz * f;
            b.push(rx, ry, rz, jx, jy, jz);
            if (e) { e.push(px, py, pz, -jx, -jy, -jz); if (e.asleep && j > 0.3) e.wake(); }
          }
          const k = Math.min(0.03, d) * (q.w.open || it.w.open ? 0.12 : 0.3), t = e ? b.im / (b.im + e.im) : 1;
          b.x += nx * k * t; b.y += ny * k * t; b.z += nz * k * t;
          if (e) { e.x -= nx * k * (1 - t); e.y -= ny * k * (1 - t); e.z -= nz * k * (1 - t); }
          b.held = true;
        }
      }
    }
  }
}
