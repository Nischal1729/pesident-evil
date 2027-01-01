import * as THREE from 'three';
import { rng } from '../../geom';
import { gcell, type GCell } from './atlas';

/**
 * The garden plants, built leaf by leaf in metres: single leaves are bent, folded strips, small-leaved shrubs are made of bent twigs
 * with leaves of 4–6 cm. Two forms each: 0 close, 1 further off (fewer, larger pieces); beyond that field.ts shows pictures of form 0.
 *
 * Attributes: position · normal (i8) · uv (u16) · color (u8: tint of the leaf) · wind (u8: as in vegetation/shaders.ts) ·
 * aLeaf (u8: how much light reaches it, how much passes through it, gloss, 1 = a single blade … 0 = a twig lit like its whole plant)
 */
export type PlantKey =
  | 'fountain' | 'tuft' | 'heliconia' | 'ginger' | 'dumbcane' | 'lily' | 'strap' | 'fern' | 'cycad' | 'areca' | 'papyrus'
  | 'agave' | 'shrub' | 'firebush' | 'duranta' | 'iresine' | 'cordyline' | 'ivy' | 'litter'
  | 'hedge' | 'hedgePurple' | 'vine' | 'bloom';
/**
 * Variants, natural height (m) and radius (m) at scale 1. `patch`: a piece of leafy surface facing +z that clothes a hedge, not a plant
 * that stands. `alike`: the variants differ only in how their leaves lie, so further off they share one form. `low`: the variant Low
 * uses for all (0 if left out). `near`: lies on the ground, drawn close by only (never on Low).
 */
export const PLANTS: Record<PlantKey, { n: number; h: number; r: number; patch?: boolean; alike?: boolean; low?: number; near?: boolean }> = {
  fountain: { n: 2, h: 1.05, r: 0.75, alike: true }, tuft: { n: 2, h: 0.85, r: 0.55, alike: true }, heliconia: { n: 2, h: 1.35, r: 0.5, low: 1 }, ginger: { n: 2, h: 0.72, r: 0.5 }, dumbcane: { n: 2, h: 1.0, r: 0.45 }, lily: { n: 3, h: 0.48, r: 0.4 },
  strap: { n: 2, h: 0.45, r: 0.45 }, fern: { n: 1, h: 0.45, r: 0.5 }, cycad: { n: 1, h: 0.7, r: 0.75 }, areca: { n: 1, h: 1.0, r: 0.7 }, papyrus: { n: 2, h: 1.45, r: 0.7, alike: true },
  shrub: { n: 3, h: 0.9, r: 0.58 }, firebush: { n: 2, h: 0.95, r: 0.6, alike: true }, duranta: { n: 1, h: 0.55, r: 0.45 }, iresine: { n: 2, h: 0.42, r: 0.34, alike: true }, cordyline: { n: 2, h: 1.1, r: 0.45 }, ivy: { n: 1, h: 0.2, r: 0.5 }, agave: { n: 1, h: 0.42, r: 0.42 }, litter: { n: 2, h: 0.05, r: 0.5, near: true },
  hedge: { n: 3, h: 0.42, r: 0.3, patch: true, alike: true }, hedgePurple: { n: 2, h: 0.42, r: 0.3, patch: true, alike: true }, vine: { n: 2, h: 0.5, r: 0.35, patch: true, alike: true }, bloom: { n: 1, h: 0.16, r: 0.1, patch: true },
};

type V = THREE.Vector3;
const V3 = (x = 0, y = 0, z = 0): V => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), TAU = Math.PI * 2;
const byte = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * 255), snorm = (x: number): number => Math.round(Math.min(1, Math.max(-1, x)) * 127);

/** How wide a leaf is along its length (foot → tip), so that little empty card is drawn round it. */
const OUT = {
  lance: (t: number) => Math.min(1, 0.16 + 1.18 * Math.sin(Math.PI * Math.pow(t, 0.72))),
  oval: (t: number) => Math.min(1, 0.2 + 1.1 * Math.sin(Math.PI * Math.pow(t, 0.8))),
  full: () => 1,
  tip: (t: number) => (t > 0.99 ? 0.25 : 1),
  frond: (t: number) => Math.min(1, 0.25 + 1.3 * Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.97 + 0.01), 0.85))),
};

interface LeafOpt {
  /** elevation of its first direction over the horizon, how far it bows down to its tip (radians), and the power of that bow */
  el: number; bow: number; pow?: number;
  /** turned about its own axis: at the foot, and more towards the tip */
  roll?: number; twist?: number;
  /** pieces along it; fold of the two halves (radians, 0 = one flat strip) */
  segs: number; fold?: number; out?: (t: number) => number;
  /** light at foot and tip, light through it, gloss */
  ao0?: number; ao1?: number; thru?: number; gloss?: number;
  tint?: RGB; flex?: number;
  /** share of its width at the foot: a sheaf of blades draws together there */
  pinch?: number;
  /** how much it is lit like the whole plant instead of like itself */
  soft?: number;
}
type RGB = [number, number, number];

class Plant {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; col: number[] = []; wnd: number[] = []; lf: number[] = []; idx: number[] = [];
  /** middle of the plant: what is lit "like the whole plant" faces away from it */
  mid = V3(0, 0.25, 0);
  r: () => number;
  constructor(readonly height: number, seed: number) { this.r = rng(seed); }
  f(a: number, b: number): number { return a + (b - a) * this.r(); }

  vert(p: V, n: V, soft: number, u: number, v: number, tint: RGB, ao: number, thru: number, gloss: number, flex: number, ph: number): number {
    const c = p.clone().sub(this.mid); c.y = c.y * 0.9 + 0.12; if (c.lengthSq() < 1e-6) c.copy(UP); c.normalize();
    const q = n.clone().multiplyScalar(1 - soft).addScaledVector(c, soft).normalize();
    this.pos.push(p.x, p.y, p.z); this.nrm.push(snorm(q.x), snorm(q.y), snorm(q.z), 0); this.uv.push(u, v);
    this.col.push(byte(tint[0]), byte(tint[1]), byte(tint[2]), 255); this.lf.push(byte(ao), byte(thru), byte(gloss), byte(1 - soft));
    this.wnd.push(byte(Math.max(0, p.y / this.height) * 0.3), 0, byte(flex), byte(ph));
    return this.pos.length / 3 - 1;
  }

  /** A bent strip with one picture of the atlas: leaf, blade, frond or twig. Returns where its tip is and which way it points there. */
  leaf(cell: GCell, at: V, az: number, L: number, W: number, o: LeafOpt): { p: V; d: V } {
    const [u0, v0, u1, v1] = gcell(cell), h = V3(Math.cos(az), 0, Math.sin(az)), s0 = V3(-h.z, 0, h.x), fold = o.fold ?? 0, out = o.out ?? OUT.full, ph = this.r(), tint = o.tint ?? [1, 1, 1];
    const a0 = o.ao0 ?? 0.5, a1 = o.ao1 ?? 1, thru = o.thru ?? 0.6, gloss = o.gloss ?? 0.5, flex = o.flex ?? 0.8, soft = o.soft ?? 0.3, p = at.clone(), d = V3(), n = V3(), sd = V3();
    let prev: number[] | null = null;
    for (let i = 0; i <= o.segs; i++) {
      const t = i / o.segs, el = o.el - o.bow * Math.pow(t, o.pow ?? 1.25);
      d.copy(h).multiplyScalar(Math.cos(el)).addScaledVector(UP, Math.sin(el));
      n.crossVectors(s0, d).normalize(); if (n.y < 0 && Math.abs(el) < 1.57) n.negate();
      const roll = (o.roll ?? 0) + (o.twist ?? 0) * t; sd.copy(s0).applyAxisAngle(d, roll); n.applyAxisAngle(d, roll);
      const w = (W / 2) * out(t) * (o.pinch ? o.pinch + (1 - o.pinch) * Math.min(1, t * 1.7) : 1), k = out(t) * 0.5, um = (u0 + u1) / 2, du = (u1 - u0) * k, v = v0 + (v1 - v0) * t, ao = a0 + (a1 - a0) * Math.min(1, t * 1.3), cf = Math.cos(fold), sf = Math.sin(fold), fl = flex * t;
      const edge = (e: number) => this.vert(p.clone().addScaledVector(sd, e * w * cf).addScaledVector(n, w * sf), n.clone().multiplyScalar(cf).addScaledVector(sd, -e * sf), soft, um + e * du, v, tint, ao, thru, gloss, fl, ph);
      const row = fold ? [edge(-1), this.vert(p, n, soft, um, v, tint, ao * 0.94, thru, gloss, fl, ph), edge(1)] : [edge(-1), edge(1)];
      if (prev) for (let j = 0; j + 1 < row.length; j++) this.idx.push(prev[j], prev[j + 1], row[j + 1], prev[j], row[j + 1], row[j]);
      prev = row;
      if (i < o.segs) { const e2 = o.el - o.bow * Math.pow((i + 0.5) / o.segs, o.pow ?? 1.25); p.addScaledVector(h, (Math.cos(e2) * L) / o.segs).addScaledVector(UP, (Math.sin(e2) * L) / o.segs); }
    }
    return { p, d };
  }

  /** A twig with its foot at `at`, pointing along `dir`, `up` its upper side: a card folded along the stem and bowed. */
  twig(cell: GCell, at: V, dir: V, S: number, o: { ao: number; segs?: number; fold?: number; bow?: number; roll?: number; soft?: number; tint?: RGB; thru?: number; gloss?: number; wide?: number }): void {
    const [u0, v0, u1, v1] = gcell(cell), d = dir.clone().normalize(), ref = Math.abs(d.y) > 0.92 ? V3(1, 0, 0.3) : UP, sd = V3().crossVectors(d, ref).normalize(), n = V3().crossVectors(sd, d).normalize(), ph = this.r(), segs = o.segs ?? 1, fold = o.fold ?? 0.45, soft = o.soft ?? 0.5, tint = o.tint ?? [1, 1, 1];
    sd.applyAxisAngle(d, o.roll ?? 0); n.applyAxisAngle(d, o.roll ?? 0);
    const cf = Math.cos(fold), sf = Math.sin(fold), W = (S * (o.wide ?? 1)) / 2;
    let prev: number[] | null = null;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, b = (o.bow ?? 0.3) * t * t * S, p = at.clone().addScaledVector(d, S * t).addScaledVector(n, -b), nn = n.clone().addScaledVector(d, (o.bow ?? 0.3) * 1.6 * (t - 0.3)).normalize(), v = v0 + (v1 - v0) * t, ao = o.ao * (0.72 + 0.28 * t), lf = [o.thru ?? 0.5, o.gloss ?? 0.5] as const;
      const e = (k: number) => this.vert(p.clone().addScaledVector(sd, k * W * cf).addScaledVector(n, -Math.abs(k) * W * sf), nn.clone().multiplyScalar(cf).addScaledVector(sd, k * sf), soft, k < 0 ? u0 : k > 0 ? u1 : (u0 + u1) / 2, v, tint, ao, lf[0], lf[1], 0.25 + 0.45 * t, ph);
      const row = [e(-1), e(0), e(1)];
      if (prev) for (let j = 0; j < 2; j++) this.idx.push(prev[j], prev[j + 1], row[j + 1], prev[j], row[j + 1], row[j]);
      prev = row;
    }
  }

  /** A thin stem or stalk as one ribbon. */
  rod(a: V, b: V, w: number, tint: RGB, ao0: number, ao1: number, f0 = 0.2, f1 = 0.6): void {
    const [u0, v0, u1] = gcell('cane'), u = (u0 + u1) / 2, v = v0 + 0.02, d = b.clone().sub(a).normalize(), s = V3(d.z + 0.3, 0.1, 0.4 - d.x).cross(d).normalize().multiplyScalar(w / 2), n = V3().crossVectors(s, d).normalize(), ph = this.r();
    if (n.y < 0) n.negate();
    const q = ([[a, -1, 0], [a, 1, 0], [b, 1, 1], [b, -1, 1]] as [V, number, number][]).map(([p, e, t]) => this.vert(p.clone().addScaledVector(s, e), n, 0.5, u + e * 0.002, v + t * 0.01, tint, t ? ao1 : ao0, 0.2, 0.2, t ? f1 : f0, ph));
    this.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }

  /** One small leaf: two triangles, its halves lit as if folded along the midrib. */
  blade(cell: GCell, at: V, dir: V, n: V, L: number, W: number, ao: number, tint: RGB, thru: number, gloss: number, soft: number, ph: number): void {
    const [u0, v0, u1, v1] = gcell(cell), s = V3().crossVectors(dir, n).normalize(), up = V3().crossVectors(s, dir).normalize(), q: number[] = [];
    for (const [e, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) q.push(this.vert(at.clone().addScaledVector(s, (e * W) / 2).addScaledVector(dir, L * t).addScaledVector(up, -0.1 * L * t * t), up.clone().addScaledVector(s, -e * 0.42).addScaledVector(dir, (t - 0.4) * 0.35).normalize(), soft, e < 0 ? u0 : u1, t ? v1 : v0, tint, ao * (0.78 + 0.22 * t), thru, gloss, 0.4 + 0.45 * t, ph));
    this.idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }

  /** A shoot with its foot at `at`: pairs of small leaves, each pair crosswise to the last, smaller towards the tip. */
  sprig(cells: GCell[], at: V, dir: V, S: number, o: { pairs: number; L: number; ratio: number; ao: number; tint: RGB; thru: number; gloss: number; stem: RGB; young?: GCell; single?: boolean; soft?: number }): void {
    const d = dir.clone().normalize(), x = V3().crossVectors(d, Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : UP).normalize(), y = V3().crossVectors(x, d), tip = at.clone().addScaledVector(d, S).addScaledVector(UP, -0.06 * S), roll = this.r() * TAU, ph = this.r();
    this.rod(at, tip, 0.0035, o.stem, o.ao * 0.5, o.ao * 0.9, 0.2, 0.5);
    const leaf = (t: number, a: number, open: number, L: number): void => {
      const rad = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)), ld = d.clone().multiplyScalar(Math.cos(open)).addScaledVector(rad, Math.sin(open)).add(V3(0, -0.14, 0)).normalize(), n = d.clone().addScaledVector(rad, -0.2).addScaledVector(UP, 0.35), k = this.f(0.82, 1.24), yl = this.f(-0.05, 0.07);
      n.addScaledVector(ld, -n.dot(ld)).normalize();
      this.blade(o.young && t > 0.86 ? o.young : cells[Math.floor(this.r() * cells.length)], at.clone().lerp(tip, t), ld, n, L, L * o.ratio * 1.12, o.ao * (0.76 + 0.24 * t) * this.f(0.9, 1), [o.tint[0] * k * (1 + yl), o.tint[1] * k, o.tint[2] * k * (1 - yl)], o.thru, o.gloss, o.soft ?? 0.34, ph);
    };
    for (let i = 0; i < o.pairs; i++) { const t = 0.22 + 0.76 * (i / (o.pairs - 1 || 1)), L = o.L * (1.08 - 0.55 * t * t) * this.f(0.85, 1.12), a = roll + i * 1.571 + this.f(-0.25, 0.25); leaf(t, a, 1.2 - 0.55 * t, L); if (!o.single) leaf(t, a + Math.PI + this.f(-0.2, 0.2), 1.2 - 0.55 * t, L * this.f(0.9, 1.1)); }
    leaf(1, roll, 0.15, o.L * 0.6);
  }

  /** A round stem with `k` sides from a to b. */
  stem(a: V, b: V, ra: number, rb: number, k: number, ao0: number, ao1: number, tint: RGB = [1, 1, 1], flex = 0.3): void {
    const [u0, v0, u1, v1] = gcell('cane'), d = b.clone().sub(a), L = d.length() || 1; d.divideScalar(L);
    const x = V3().crossVectors(d, Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : UP).normalize(), y = V3().crossVectors(d, x), ph = this.r(), base = this.pos.length / 3;
    for (let i = 0; i <= k; i++) for (const e of [0, 1]) { const t = (i / k) * TAU, n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); this.vert((e ? b : a).clone().addScaledVector(n, e ? rb : ra), n, 0.15, u0 + (u1 - u0) * (i / k), e ? v0 + (v1 - v0) * Math.min(1, L / 0.5) : v0, tint, e ? ao1 : ao0, 0, 0.35, e ? flex : flex * 0.3, ph); }
    for (let i = 0; i < k; i++) { const q = base + i * 2; this.idx.push(q, q + 2, q + 3, q, q + 3, q + 1); }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), uv = Uint16Array.from(this.uv, (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nrm), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true));
    g.setAttribute('wind', new THREE.BufferAttribute(new Uint8Array(this.wnd), 4, true));
    g.setAttribute('aLeaf', new THREE.BufferAttribute(new Uint8Array(this.lf), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.pos.length / 3 > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** A little lighter or darker, a little yellower or bluer. */
const vary = (b: Plant, k = 0.16): RGB => { const v = 0.8 + b.f(-k, k), y = b.f(-0.06, 0.06); return [v * (1 + y), v, v * (1 - y)]; };

// ------------------------------------------------------------------------------------------------ grasses

function grass(b: Plant, lod: 0 | 1, plumes: boolean, v: number): void {
  const H = b.height, reach = plumes ? 0.98 : 0.88;
  b.mid.set(0, H * 0.12, 0);
  const n = lod ? 19 : 128;
  for (let i = 0; i < n; i++) {
    const k = Math.pow((i + 0.5) / n, 0.62), az = i * 2.39996 + b.f(-0.45, 0.45), R = 0.15 * k, at = V3(Math.cos(az) * R, -0.03, Math.sin(az) * R), dry = b.r() < 0.13, t = 0.76 + b.f(-0.16, 0.2), tint: RGB = dry ? [Math.min(1, t * 1.25), t * 1.0, t * 0.9] : [t, t, t * 0.96];
    const o = { el: 1.53 - 0.52 * k + b.f(-0.12, 0.12), bow: (0.35 + 1.2 * k) * b.f(0.75, 1.25), pow: 1.7, ao0: 0.2, ao1: 1, thru: 0.45, gloss: 0.25, soft: 0.55, tint, flex: 1 };
    if (lod) b.leaf('sheaf', at, az, reach * b.f(0.84, 1.02), 0.4, { ...o, segs: 2, roll: b.f(-0.4, 0.4), ao0: 0.24 });
    else b.leaf('blades', at, az, reach * (1.04 - 0.14 * k) * b.f(0.74, 1.08), 0.105, { ...o, segs: k > 0.5 ? 5 : 4, pinch: 0.45, roll: b.f(-0.9, 0.9), twist: b.f(-0.5, 0.5) });
  }
  if (!lod) for (let i = 0; i < 12; i++) b.leaf('sheaf', V3(0, -0.03, 0), i * 2.39996, 0.66 * reach, 0.3, { el: 1.5 - 0.5 * (i / 12), bow: 0.35 + 0.6 * (i / 12), segs: 2, ao0: 0.16, ao1: 0.55, soft: 0.7, gloss: 0.1, roll: b.f(-0.4, 0.4), flex: 0.5 }); // the dark heart
  if (!plumes) return;
  const m = lod ? 18 : 40;
  for (let i = 0; i < m; i++) {
    const k = Math.sqrt((i + 0.4) / m), az = i * 2.39996 + 0.9 + b.f(-0.5, 0.5), lean = 0.04 + 0.62 * k + b.f(-0.08, 0.08), L = b.f(0.72, 0.98) * (v ? 0.94 : 1), c = b.f(0.8, 1), tint: RGB = [c, c * 0.96, c * 0.94], h = V3(Math.cos(az), 0, Math.sin(az));
    const foot = V3(h.x * 0.06, 0.12, h.z * 0.06), mid = foot.clone().addScaledVector(h, Math.sin(lean * 0.8) * L * 0.55).addScaledVector(UP, Math.cos(lean * 0.8) * L * 0.55), e1 = lean + 0.1, neck = mid.clone().addScaledVector(h, Math.sin(e1) * L * 0.45).addScaledVector(UP, Math.cos(e1) * L * 0.45), w = lod ? 0.007 : 0.0032, st: RGB = [0.95, 0.9, 0.6];
    if (lod) b.rod(foot, neck, w, st, 0.5, 0.95, 0.1, 0.9); else { b.rod(foot, mid, w, st, 0.4, 0.8, 0.1, 0.5); b.rod(mid, neck, w, st, 0.8, 1, 0.5, 0.9); }
    const P = { el: 1.57 - e1, bow: b.f(0.25, 0.75), pow: 1.5, segs: lod ? 1 : 3, ao0: 0.9, ao1: 1, thru: 0.28, gloss: 0, soft: 0.72, tint, flex: 1 }, hl = b.f(0.11, 0.17), cell: GCell = v ? 'plumeB' : 'plumeA';
    b.leaf(cell, neck, az, hl, 0.04, P); if (!lod) b.leaf(cell, neck, az, hl, 0.04, { ...P, roll: 1.57 });
  }
}

/** Umbrella grass: bare green stems, each with a wheel of hanging strap leaves and a brown tuft of flowers in its middle. */
function papyrus(b: Plant, lod: 0 | 1): void {
  b.mid.set(0, 0.7, 0); const n = lod ? 15 : 20;
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + 0.5) / n), az = i * 2.39996 + b.f(-0.3, 0.3), h = b.height * b.f(0.62, 1.0) * (1 - 0.15 * k), lean = 0.06 + 0.38 * k, a = V3(Math.cos(az) * 0.16 * k, -0.02, Math.sin(az) * 0.16 * k), top = a.clone().add(V3(Math.cos(az) * Math.sin(lean) * h, Math.cos(lean) * h, Math.sin(az) * Math.sin(lean) * h)), t = 0.78 + b.f(-0.1, 0.16), tint: RGB = [t * 1.02, t, t * 0.9];
    b.stem(a, top, 0.0055, 0.004, lod ? 2 : 4, 0.3, 0.85, [0.62, 0.86, 0.5], 0.6);
    const m = lod ? 7 : 17, t0 = b.r() * TAU;
    for (let j = 0; j < m; j++) b.leaf('strap', top, t0 + (j / m) * TAU + b.f(-0.12, 0.12), b.f(0.17, 0.26), lod ? 0.026 : 0.0105, { el: b.f(0.15, 0.6), bow: b.f(0.8, 1.6), segs: lod ? 1 : 3, out: lod ? OUT.full : OUT.tip, ao0: 0.75, ao1: 1, thru: 0.75, gloss: 0.5, soft: 0.35, tint: j % 9 === 4 ? [1, 0.85, 0.55] : tint, flex: 1 });
    if (i % 3 !== 2) b.leaf('umbel', top, az, 0.11, 0.12, { el: 1.3, bow: 0.3, segs: 1, ao0: 0.9, soft: 0.6, gloss: 0, flex: 0.9 });
  }
}

// ------------------------------------------------------------------------------------------------ large leaves

/** Canna / heliconia: stems with long paddles, each rising from the sheath of the one below and bowing over. */
function heliconia(b: Plant, lod: 0 | 1, v: number): void {
  b.mid.set(0, 0.55, 0);
  for (let i = 0; i < 4; i++) {
    const az = i * 1.7 + b.f(-0.4, 0.4), R = 0.05 + 0.13 * b.r(), H = b.height * b.f(0.5, 0.72), a = V3(Math.cos(az) * R, -0.03, Math.sin(az) * R), top = a.clone().add(V3(Math.cos(az) * 0.09, H, Math.sin(az) * 0.09)), face = b.r() * TAU;
    b.stem(a, top, 0.012, 0.003, lod ? 3 : 5, 0.25, 0.7, [0.6, 0.85, 0.45]);
    const n = 6;
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1), low = 1 - f, w = b.f(0.115, 0.15), L = b.f(0.42, 0.54) * (1 - 0.18 * f), la = face + (k % 2) * Math.PI + b.f(-0.45, 0.45), at = a.clone().lerp(top, 0.3 + 0.7 * f);
      const torn = b.r() < 0.3 + 0.4 * low, t = (low > 0.7 ? 0.62 : 0.74) + b.f(-0.1, 0.14);
      b.leaf(torn ? 'paddleB' : 'paddleA', at, la, L, w, { el: 0.62 + 0.75 * f + b.f(-0.1, 0.1), bow: 0.95 + 0.55 * low + b.f(-0.2, 0.25), pow: 1.6, segs: lod ? 2 : 6, fold: lod ? 0 : 0.3, out: lod ? OUT.full : OUT.oval, roll: b.f(-0.3, 0.3), twist: b.f(-0.35, 0.35), ao0: 0.42 + 0.3 * f, ao1: 0.8 + 0.2 * f, thru: 0.55, gloss: 0.7, soft: 0.16, tint: f > 0.8 ? [t * 1.08, t * 1.1, t] : [t, t, t], flex: 0.9 });
    }
    if (v === 1 && i < 3) { const c = top.clone().add(V3(Math.cos(face) * 0.03, 0.26, Math.sin(face) * 0.03)); b.stem(top, c, 0.006, 0.005, 3, 0.7, 0.9, [0.6, 0.85, 0.45]); for (const q of lod ? [0] : [0, 1.57]) b.leaf('orange', c.clone().setY(c.y - 0.05), face + q, 0.2, 0.14, { el: 1.4, bow: 0.25, segs: lod ? 1 : 2, ao0: 0.85, soft: 0.5, gloss: 0.4, thru: 0.5 }); }
  }
}

/** The ginger of the planters: canes that lean out, lance leaves in two rows along them. */
function ginger(b: Plant, lod: 0 | 1, v: number): void {
  b.mid.set(0, 0.2, 0); const n = lod ? 8 : 10;
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + 0.4) / n), az = i * 2.39996 + b.f(-0.4, 0.4), el0 = 1.45 - 0.6 * k, L = b.f(0.42, 0.62), p = V3(Math.cos(az) * 0.12 * k, -0.02, Math.sin(az) * 0.12 * k), h = V3(Math.cos(az), 0, Math.sin(az)), m = lod ? 5 : 10;
    const at = (t: number): { p: V; el: number } => { const el = el0 - 0.55 * t * t; return { p: p.clone().addScaledVector(h, L * t * Math.cos(el0 - 0.25 * t)).addScaledVector(UP, L * t * Math.sin(el0 - 0.25 * t)), el }; };
    b.stem(p, at(1).p, 0.006, 0.004, 3, 0.2, 0.7, [0.7, 0.95, 0.5]);
    for (let j = 0; j < m; j++) {
      const t = 0.22 + 0.78 * (j / (m - 1)), q = at(t), e = j % 2 ? 1 : -1, last = j === m - 1, y = b.r(), c = 0.74 + b.f(-0.1, 0.16) + 0.1 * t;
      b.leaf(y < (v ? 0.75 : 0.45) ? 'gingerB' : 'gingerA', q.p, az + (last ? 0 : e * b.f(0.55, 1.05)), b.f(0.22, 0.31) * (lod ? 1.2 : 1), (lod ? 0.085 : 0.056) * b.f(0.9, 1.15), { el: last ? q.el : q.el * 0.55 + b.f(-0.1, 0.25), bow: b.f(0.5, 1.0), segs: lod ? 1 : 3, fold: lod ? 0 : 0.28, out: OUT.lance, roll: e * b.f(-0.1, 0.45), ao0: 0.35 + 0.3 * t, ao1: 0.6 + 0.4 * t, thru: 0.8, gloss: 0.7, soft: 0.25, tint: [c, c, c], flex: 0.7 });
    }
  }
}

/** Dumb cane: thick green canes with a few big oval leaves on long stalks. */
function dumbcane(b: Plant, lod: 0 | 1, v: number): void {
  b.mid.set(0, 0.5, 0);
  for (let c = 0; c < (v ? 1 : 2); c++) {
    const az = c * 2.6 + b.f(0, 1), a = V3(Math.cos(az) * 0.07 * c, -0.03, Math.sin(az) * 0.07 * c), H = b.height * (v ? 0.55 : 0.5 - c * 0.18), top = a.clone().add(V3(Math.cos(az) * 0.05, H, Math.sin(az) * 0.05)), n = c ? 6 : 10;
    b.stem(a, top, 0.016, 0.006, lod ? 3 : 6, 0.3, 0.7, [0.72, 0.9, 0.5]);
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1), la = az + k * 2.39996, at = a.clone().lerp(top, 0.45 + 0.55 * f), el = 0.5 + 0.85 * f, st = b.leaf('strap', at, la, 0.13 + 0.05 * (1 - f), 0.014, { el: el + 0.25, bow: 0.3, segs: 1, ao0: 0.5, ao1: 0.8, tint: [0.8, 0.95, 0.7], soft: 0.3, flex: 0.3 }), s = b.f(0.25, 0.34) * (1 - 0.25 * Math.abs(f - 0.45)), t = 0.78 + b.f(-0.08, 0.12);
      b.leaf('dumbcane', st.p, la + b.f(-0.2, 0.2), s, s * 0.45, { el: el - 0.15, bow: 1.05 + b.f(-0.2, 0.3), pow: 1.3, segs: lod ? 2 : 5, fold: lod ? 0 : 0.22, out: lod ? OUT.full : OUT.oval, roll: b.f(-0.25, 0.25), ao0: 0.5 + 0.3 * f, ao1: 0.85 + 0.15 * f, thru: 0.7, gloss: 0.65, soft: 0.16, tint: [t, t, t], flex: 0.6 });
    }
  }
}

/** Low clump of stalked leaves: peace lily (0), aglaonema (1), philodendron / syngonium (2). */
function lily(b: Plant, lod: 0 | 1, v: number): void {
  b.mid.set(0, 0.12, 0); const n = lod ? 13 : v === 2 ? 20 : 24, cell: GCell = v === 1 ? 'aglaonema' : v === 2 ? 'heart' : 'lily';
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + 0.4) / n), az = i * 2.39996 + b.f(-0.35, 0.35), el = 1.45 - 0.75 * k, at = V3(Math.cos(az) * 0.05 * k, -0.02, Math.sin(az) * 0.05 * k);
    const st = b.leaf('strap', at, az, b.f(0.14, 0.26) * (1.1 - 0.3 * k), lod ? 0.012 : 0.008, { el, bow: 0.35, segs: lod ? 1 : 2, ao0: 0.2, ao1: 0.6, tint: [0.8, 0.95, 0.65], flex: 0.4 }), s = (v === 2 ? b.f(0.14, 0.19) : b.f(0.19, 0.27)) * (lod ? 1.2 : 1), t = 0.8 + b.f(-0.14, 0.16) + (i < 4 ? 0.1 : 0);
    b.leaf(cell, st.p, az + b.f(-0.25, 0.25), s, s * (v === 2 ? 0.72 : 0.42), { el: el - 0.35 + b.f(-0.1, 0.15), bow: b.f(0.7, 1.25), segs: lod ? 1 : 4, fold: lod ? 0 : 0.22, out: v === 2 || lod ? OUT.full : OUT.oval, roll: b.f(-0.35, 0.35), ao0: 0.5 - 0.1 * k, ao1: 1 - 0.2 * k, thru: 0.55, gloss: 0.8, soft: 0.22, tint: [t, t, t], flex: 0.7 });
  }
  if (v === 0) for (let i = 0; i < 2; i++) { const az = i * 2.9 + 0.6, top = V3(Math.cos(az) * 0.1, 0.46, Math.sin(az) * 0.1); b.rod(V3(0, 0, 0), top, 0.006, [0.8, 1, 0.6], 0.4, 0.9); b.leaf('spathe', top.clone().setY(0.43), az, 0.13, 0.065, { el: 1.3, bow: 0.35, segs: lod ? 1 : 3, fold: lod ? 0 : 0.5, ao0: 0.9, soft: 0.3, thru: 0.4 }); }
}

/** Strap leaves from one foot: spider lily (0), the small striped ones in pots (1). */
function strap(b: Plant, lod: 0 | 1, v: number): void {
  b.mid.set(0, 0.08, 0); const n = lod ? 14 : v ? 34 : 26, L0 = v ? 0.36 : 0.56;
  for (let i = 0; i < n; i++) {
    const k = Math.sqrt((i + 0.4) / n), az = i * 2.39996 + b.f(-0.3, 0.3), t = 0.8 + b.f(-0.14, 0.14), old = k > 0.85 && b.r() < 0.2;
    b.leaf(v ? 'strapStripe' : 'strap', V3(Math.cos(az) * 0.03 * k, -0.015, Math.sin(az) * 0.03 * k), az, L0 * b.f(0.75, 1.1), (v ? 0.016 : 0.036) * (lod ? 1.7 : 1), { el: 1.48 - 0.75 * k, bow: (v ? 1.5 : 1.0) * b.f(0.75, 1.3) * (0.55 + 0.6 * k), pow: 1.5, segs: lod ? 2 : 5, fold: lod ? 0 : 0.38, roll: b.f(-0.25, 0.25), ao0: 0.25, ao1: 1, thru: 0.6, gloss: 0.6, soft: 0.25, tint: old ? [1, 0.8, 0.5] : [t, t, t], flex: 0.8 });
  }
}

function rosette(b: Plant, lod: 0 | 1, cell: GCell, n: number, L: number, W: number, el0: number, el1: number, bow: number, lift = 0, tintK = 0.82): void {
  b.mid.set(0, lift * 0.6, 0);
  for (let i = 0; i < n; i++) {
    const k = (i + 0.4) / n, az = i * 2.39996 + b.f(-0.25, 0.25), t = tintK + b.f(-0.12, 0.12) + (k < 0.2 ? 0.08 : 0);
    b.leaf(cell, V3(Math.cos(az) * 0.03, lift, Math.sin(az) * 0.03), az, L * b.f(0.82, 1.08) * (1 - 0.15 * Math.abs(k - 0.5)), W, { el: el0 + (el1 - el0) * k + b.f(-0.1, 0.1), bow: bow * b.f(0.8, 1.25), pow: 1.4, segs: lod ? 2 : 6, fold: lod ? 0.18 : 0.34, out: lod ? OUT.full : OUT.frond, roll: b.f(-0.2, 0.2), twist: b.f(-0.25, 0.25), ao0: 0.35, ao1: 1 - 0.25 * k, thru: 0.65, gloss: 0.55, soft: 0.28, tint: [t, t, t], flex: 0.9 });
  }
}

/** Stiff rosette of thick grey-green leaves. */
function agave(b: Plant, lod: 0 | 1): void {
  b.mid.set(0, 0, 0); const n = lod ? 12 : 26;
  for (let i = 0; i < n; i++) { const k = (i + 0.4) / n, t = 0.82 + b.f(-0.1, 0.14); b.leaf('strap', V3(0, 0.02, 0), i * 2.39996, b.f(0.36, 0.46) * (1 - 0.2 * (1 - k)), lod ? 0.085 : 0.062, { el: 1.45 - 1.15 * k, bow: b.f(0.05, 0.3), segs: lod ? 1 : 3, fold: lod ? 0 : 0.5, out: lod ? OUT.full : OUT.lance, ao0: 0.4, ao1: 1, thru: 0.1, gloss: 0.5, soft: 0.15, tint: [t * 0.72, t * 0.9, t], flex: 0.15 }); }
}
/** What lies on the soil between the plants: fallen leaves and a few seedlings. */
function litter(b: Plant, lod: 0 | 1): void {
  b.mid.set(0, -0.5, 0);
  for (let i = 0; i < (lod ? 4 : 13); i++) { const a = b.r() * TAU, R = 0.5 * Math.sqrt(b.r()), t = b.f(0.55, 1), at = V3(Math.cos(a) * R, b.f(0.006, 0.014), Math.sin(a) * R); b.leaf('dead', at, b.r() * TAU, b.f(0.05, 0.12), b.f(0.018, 0.034), { el: b.f(0, 0.25), bow: b.f(0.1, 0.5), segs: lod ? 1 : 2, fold: lod ? 0 : 0.3, roll: b.f(-0.3, 0.3), ao0: 0.8, thru: 0.1, gloss: 0.1, soft: 0.2, tint: [t, t * b.f(0.85, 1.05), t * 0.95], flex: 0 }); }
  if (!lod) for (let i = 0; i < 3; i++) { const a = b.r() * TAU, R = 0.45 * Math.sqrt(b.r()); for (let j = 0; j < 5; j++) b.leaf('leafMid', V3(Math.cos(a) * R, 0, Math.sin(a) * R), j * 1.3 + a, b.f(0.03, 0.055), 0.016, { el: 0.9, bow: 0.8, segs: 1, ao0: 0.6, tint: [0.5, 0.56, 0.42], flex: 0.3 }); }
}

/** Wine-red canes with a tuft of lance leaves each. */
function cordyline(b: Plant, lod: 0 | 1, v: number): void {
  const C = v ? 3 : 4;
  for (let c = 0; c < C; c++) {
    const az = c * 2.1 + b.f(0, 0.8), R = c ? b.f(0.06, 0.16) : 0, H = b.height * (c ? b.f(0.3, 0.55) : 0.66), a = V3(Math.cos(az) * R, -0.03, Math.sin(az) * R), top = a.clone().add(V3(Math.cos(az) * 0.05, H, Math.sin(az) * 0.05)), n = lod ? 9 : 17;
    b.stem(a, top, 0.011, 0.009, lod ? 3 : 5, 0.35, 0.7, [0.75, 0.62, 0.5]); b.mid.copy(top).setY(top.y - 0.12);
    for (let i = 0; i < n; i++) { const k = (i + 0.3) / n, la = i * 2.39996 + az, t = 0.84 + b.f(-0.18, 0.16); b.leaf('cordyline', top.clone().setY(top.y - 0.16 * k), la, b.f(0.27, 0.38), (lod ? 0.075 : 0.056) * b.f(0.9, 1.1), { el: 1.4 - 1.05 * k, bow: b.f(0.6, 1.2), pow: 1.5, segs: lod ? 1 : 4, fold: lod ? 0 : 0.3, out: OUT.lance, roll: b.f(-0.2, 0.2), ao0: 0.45, ao1: 1 - 0.25 * k, thru: 0.6, gloss: 0.7, soft: 0.2, tint: [t, t, t], flex: 0.7 }); }
  }
}

// ------------------------------------------------------------------------------------------------ small-leaved shrubs

interface BushOpt { cells: GCell[]; /** single leaves of the close form, their length (m) and width : length, pairs on a shoot */ leaves: GCell[]; L: number; ratio: number; pairs?: number; young?: GCell; stem?: RGB; rx: number; ry: number; cy: number; n: number; size: number; lumps: number; flowers?: GCell; fl?: number; thru?: number; gloss?: number; flat?: number }
/** Twigs all over a lumpy body, a second layer in the shade behind them, woody stems at the foot. */
function bush(b: Plant, lod: 0 | 1, o: BushOpt): void {
  b.mid.set(0, o.cy * 0.72, 0);
  const lumps = Array.from({ length: 7 }, () => { const a = b.r() * TAU, e = b.f(-0.2, 1.2); return V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }), far = (d: V) => { let k = 1; for (const q of lumps) k += o.lumps * Math.max(0, d.dot(q) - 0.72); return Math.min(k, 1 + o.lumps * 0.34) - o.lumps * 0.08; };
  const body = (d: V, k: number): V => { const q = far(d) * k; return V3(d.x * o.rx * q, o.cy + d.y * o.ry * q, d.z * o.rx * q); };
  const n = lod ? Math.round(o.n * 0.2) : o.n, S = o.size * (lod ? 1.75 : 1);
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.45, a = i * 2.39996 + b.f(-0.3, 0.3), s = Math.sqrt(Math.max(0, 1 - y * y)), d = V3(Math.cos(a) * s, y, Math.sin(a) * s).normalize(), deep = b.r() < 0.24, k = deep ? b.f(0.62, 0.8) : b.f(0.9, 1.03), tip = body(d, k); tip.y = Math.max(tip.y, 0.05);
    const dir = d.clone().multiplyScalar(0.8).addScaledVector(UP, 0.45 + (o.flat ?? 0)).add(V3(b.f(-0.5, 0.5), b.f(-0.35, 0.3), b.f(-0.5, 0.5))).normalize(), sz = S * b.f(0.8, 1.18), at = tip.clone().addScaledVector(dir, -sz * 0.72);
    if (at.y < -0.04) at.y = -0.04;
    const sky = 0.5 + 0.5 * THREE.MathUtils.smoothstep(tip.y, 0.0, o.cy + o.ry * 0.6), ao = (deep ? 0.5 : 1) * sky;
    if (!lod) { const l = o.L * b.f(0.85, 1.15), S2 = l * (o.pairs ?? 4) * 0.62; b.sprig(o.leaves, tip.clone().addScaledVector(dir, -S2 * 0.7), dir, S2, { pairs: o.pairs ?? 4, L: l, ratio: o.ratio, ao, tint: vary(b, 0.12), thru: o.thru ?? 0.5, gloss: o.gloss ?? 0.5, stem: o.stem ?? [0.6, 0.62, 0.35], young: b.r() < 0.5 ? o.young : undefined }); continue; }
    b.twig(o.cells[Math.floor(b.r() * o.cells.length)], at, dir, sz, { ao, segs: lod ? 1 : 2, fold: b.f(0.25, 0.6), bow: b.f(0.1, 0.45), roll: b.f(-0.9, 0.9), soft: 0.5, tint: vary(b), thru: o.thru ?? 0.55, gloss: o.gloss ?? 0.5 });
  }
  // the shade inside: whole twigs, dark, behind the shoots
  for (let i = 0; i < (lod ? 5 : 34); i++) { const a = i * 2.39996, e = lod ? 0.25 + 0.5 * ((i * 0.37) % 1) : -0.15 + 1.1 * (i / 34), d = V3(Math.cos(a) * 0.8, e, Math.sin(a) * 0.8).normalize(); b.twig(o.cells[0], body(d, lod ? 0.12 : 0.3), d, Math.max(o.rx, o.ry) * (lod ? 0.78 : 0.62), { ao: lod ? 0.2 : 0.34, segs: 1, fold: 0.3, roll: b.f(-1, 1), soft: 0.6, tint: [0.7, 0.7, 0.7], gloss: 0.1, thru: 0.2 }); }
  if (!lod) for (let i = 0; i < 7; i++) { const a = i * 2.39996 + 0.5, R = b.f(0.25, 0.6), t = body(V3(Math.cos(a) * 0.8, 0.1, Math.sin(a) * 0.8), R); b.stem(V3(Math.cos(a) * 0.04, -0.03, Math.sin(a) * 0.04), t, 0.009, 0.004, 3, 0.22, 0.4, [0.8, 0.66, 0.55], 0.15); }
  if (o.flowers) { const m = lod ? Math.round((o.fl ?? 12) * 0.6) : (o.fl ?? 12); for (let i = 0; i < m; i++) { const y = b.f(-0.25, 0.95), a = i * 2.39996 + b.f(-0.5, 0.5), s = Math.sqrt(1 - y * y), d = V3(Math.cos(a) * s, y, Math.sin(a) * s), p = body(d, 0.98), el = Math.asin(THREE.MathUtils.clamp(d.y * 0.7 + 0.35, -0.9, 0.95)), w = b.f(0.055, 0.085); for (const q of lod ? [0] : [0, 1.5]) b.leaf(o.flowers, p, a, w, w, { el, bow: 0.2, roll: q, segs: 1, ao0: 0.85, soft: 0.55, gloss: 0.3, thru: 0.5, flex: 0.5 }); } }
}

/** A piece of clipped hedge, 0.42 m square, facing +z: twigs that stand out of it every way, darker ones behind. */
function patch(b: Plant, lod: 0 | 1, cells: GCell[], size: number, n: number, out: number, near: { leaves: GCell[]; L: number; ratio: number; young?: GCell; stem?: RGB; single?: boolean }): void {
  b.mid.set(0, 0, -0.5); const S = 0.42, m = lod ? Math.max(3, Math.round(n / 4)) : n, k = lod ? 1.7 : 1;
  if (!lod) for (let i = 0; i < 4; i++) b.twig(cells[0], V3(((i % 2) - 0.5) * 0.2, i > 1 ? 0.1 : -0.1, -0.07), V3(b.f(-0.6, 0.6), b.f(-0.4, 0.8), 0.18), size * 1.35, { ao: 0.32, segs: 1, fold: 0.2, roll: b.f(-0.6, 0.6), soft: 0.6, tint: [0.75, 0.75, 0.75], gloss: 0.1, thru: 0.2 }); // the shade behind
  for (let i = 0; i < m; i++) {
    const g = Math.ceil(Math.sqrt(m)), x = (((i % g) + b.f(0.1, 0.9)) / g - 0.5) * S * 0.95, y = ((Math.floor(i / g) + b.f(0.1, 0.9)) / Math.ceil(m / g) - 0.5) * S * 0.95, deep = !lod && i % 4 === 3, a = b.r() * TAU, dir = V3(Math.cos(a) * out, Math.sin(a) * out, b.f(0.35, 1)).normalize(), sz = size * k * b.f(0.82, 1.2);
    if (!lod) { const l = near.L * b.f(0.85, 1.15), S2 = l * 2.5; b.sprig(near.leaves, V3(x, y, deep ? -0.06 : -0.02), dir, S2, { pairs: near.single ? 6 : 4, L: l, ratio: near.ratio, ao: deep ? 0.5 : 0.98, tint: vary(b, 0.12), thru: 0.5, gloss: 0.55, stem: near.stem ?? [0.6, 0.62, 0.35], young: b.r() < 0.4 ? near.young : undefined, single: near.single }); continue; }
    b.twig(cells[Math.floor(b.r() * cells.length)], V3(x, y, deep ? -0.05 : 0).addScaledVector(dir, -sz * 0.6), dir, sz, { ao: deep ? 0.35 : 0.95, segs: lod ? 1 : 2, fold: b.f(0.2, 0.55), bow: b.f(0, 0.4), roll: b.f(-1.2, 1.2), soft: 0.5, tint: vary(b), thru: 0.5, gloss: 0.5 });
  }
}

const SEED: Record<PlantKey, number> = { fountain: 515, tuft: 929, heliconia: 31, ginger: 77, dumbcane: 1301, lily: 61, strap: 83, fern: 616, cycad: 404, areca: 411, papyrus: 99, shrub: 717, firebush: 211, duranta: 313, iresine: 419, cordyline: 523, ivy: 631, agave: 641, litter: 643, hedge: 37, hedgePurple: 41, vine: 43, bloom: 47 };

/** Build one plant. `lod` 0 close, 1 further off. */
export function plantGeometry(key: PlantKey, v: number, lod: 0 | 1): THREE.BufferGeometry {
  const b = new Plant(PLANTS[key].h, SEED[key] + v * 1009);
  switch (key) {
    case 'fountain': grass(b, lod, true, v); break;
    case 'tuft': grass(b, lod, false, v); break;
    case 'papyrus': papyrus(b, lod); break;
    case 'heliconia': heliconia(b, lod, v); break;
    case 'ginger': ginger(b, lod, v); break;
    case 'dumbcane': dumbcane(b, lod, v); break;
    case 'lily': lily(b, lod, v); break;
    case 'strap': strap(b, lod, v); break;
    case 'fern': rosette(b, lod, 'fern', lod ? 11 : 20, 0.5, 0.11, 1.4, 0.35, 1.15); break;
    case 'cycad': rosette(b, lod, 'frond', lod ? 10 : 18, 0.78, 0.235, 1.35, 0.25, 0.85, 0.1); break;
    case 'areca': rosette(b, lod, 'areca', lod ? 8 : 12, 0.98, 0.25, 1.42, 0.7, 1.15, 0, 0.84); break;
    case 'cordyline': cordyline(b, lod, v); break;
    case 'agave': agave(b, lod); break;
    case 'litter': litter(b, lod); break;
    case 'shrub': bush(b, lod, { cells: v === 1 ? ['twigMid', 'twigDark'] : v === 2 ? ['twigMid'] : ['twigDark'], leaves: v === 1 ? ['leafMid', 'leafDark'] : v === 2 ? ['leafMid'] : ['leafDark'], L: v === 2 ? 0.058 : 0.068, ratio: 0.42, young: v === 0 ? 'leafMid' : 'leafLime', rx: v === 2 ? 0.46 : 0.5, ry: v === 2 ? 0.46 : 0.4, cy: 0.42, n: lod ? 118 : 150, size: 0.27, lumps: 0.9, gloss: v === 2 ? 0.45 : 0.65 }); break;
    case 'firebush': bush(b, lod, { cells: ['twigFire', 'twigFire', 'twigMid'], leaves: ['leafMid', 'leafLime', 'leafMid'], L: 0.082, ratio: 0.33, pairs: 4, stem: [0.75, 0.5, 0.3], rx: 0.52, ry: 0.44, cy: 0.44, n: lod ? 124 : 140, size: 0.28, lumps: 1.1, flowers: 'red', fl: v ? 9 : 17, thru: 0.6, gloss: 0.35 }); break;
    case 'duranta': bush(b, lod, { cells: ['twigGold'], leaves: ['leafGold', 'leafGold', 'leafLime'], L: 0.046, ratio: 0.46, rx: 0.4, ry: 0.25, cy: 0.27, n: lod ? 96 : 170, size: 0.23, lumps: 0.5, thru: 0.6, gloss: 0.35, flat: 0.25 }); break;
    case 'iresine': bush(b, lod, { cells: ['twigPurple'], leaves: ['leafPurple'], L: 0.056, ratio: 0.5, stem: [0.5, 0.22, 0.3], rx: 0.29, ry: 0.2, cy: 0.2, n: lod ? 64 : v ? 82 : 92, size: 0.22, lumps: 0.8, thru: 0.3, gloss: 0.5, flat: 0.3 }); break;
    case 'ivy': bush(b, lod, { cells: ['twigVine'], leaves: ['heart'], L: 0.075, ratio: 0.72, pairs: 3, rx: 0.45, ry: 0.1, cy: 0.07, n: 60, size: 0.26, lumps: 0.4, flat: 0.1 }); break;
    case 'hedge': patch(b, lod, v === 1 ? ['twigMid', 'twigDark'] : ['twigDark'], 0.235, 17, 0.8, { leaves: v === 1 ? ['leafMid', 'leafDark'] : ['leafDark'], L: 0.058, ratio: 0.42, young: 'leafMid' }); break;
    case 'hedgePurple': patch(b, lod, ['twigPurple'], 0.22, 20, 0.7, { leaves: ['leafPurple'], L: 0.05, ratio: 0.48, stem: [0.5, 0.22, 0.3] }); break;
    case 'vine': patch(b, lod, ['twigVine'], 0.27, 11, 1.1, { leaves: ['heart'], L: 0.085, ratio: 0.72, single: true }); break;
    case 'bloom': { b.mid.set(0, 0, -0.2); for (const [x, y, q] of [[0, 0, 0], [0.01, 0.01, 1.57]]) { const at = V3(x, y, -0.03); const d = V3(Math.sin(q) * 0.15, 0.2, 1); b.twig('red', at, d, 0.085, { ao: 1, segs: 1, fold: 0.2, bow: 0.1, roll: q, soft: 0.5, gloss: 0.3, thru: 0.5 }); } break; }
  }
  return b.geometry();
}
