import * as THREE from 'three';
import type { StaticCollision } from '../sim/Collision';
import { pointInPoly } from './geom';
import { GJB_LIB, GJB_PIT, kerbZ, pesRdZ, ROAD_DIP, roadDipY, type V2 } from './layout';

/**
 * The fall of PES University Rd in front of GJB (layout ROAD_DIP). GJB's side entrance lies one full floor under its lobby and "comes at a height" over the
 * road (the owner), so the road goes down from the lobby's corner westwards to half a metre under that entrance (in the 2025 tour kerb, road and vehicles
 * tilt that way: 6:42–6:45); past it, where the real road goes on falling, ours has to come up again to the junction by the BE block, whose ground everything else stands on.
 *
 * The world is authored on flat ground at 0 and taken down here once it is built, before terrain.ts lifts its own regions (they do not touch):
 *  - flat sheets on the ground (soil, paving, asphalt, paint) are cut along the outlines of PIECES and the parts inside laid on their planes;
 *  - everything else goes down by the ground's depth up to SHIFT (bases of walls and posts, kerbs, bollards, vehicles, planting), fading out to KEEP, so that
 *    what is tall only grows longer at its foot and what hangs under GJB's deck stays;
 *  - what was built with raise.ts `placed` (GJB's front, the deck's piers, the garden's terraces, the stairs) or lies below the ground already is left alone;
 *  - the collision gets a pit with the slopes in it as solid 'terrain', and walls round it up to 0 where buildings and the upper paths stand.
 */
const SHIFT = 1.5, KEEP = 3.2, UNDER = -0.35;
/** floor of the pit the slopes stand in: GJB's walls and the garden's go down to here */
export const DIP_FOOT = ROAD_DIP.y - 0.35;

const [X0, X1, X2, X3] = ROAD_DIP.x, O = GJB_LIB.outline, N = (x: number): V2 => [x, pesRdZ(x) - 4], S = (x: number, o: number): V2 => [x, kerbZ(x, o)];
const lib = (x: number): V2 => [x, O[1][1] + ((x - O[1][0]) * (O[0][1] - O[1][1])) / (O[0][0] - O[1][0])];
/** MRD's south-east wing (layout MRD_SE): its corners at the road, the wall between them. */
const MW: V2 = [45, -126], ME: V2 = [66.4, -131.7], MR: V2 = [67, -135.9], wing = (x: number): V2 => [x, MW[1] + ((x - MW[0]) * (ME[1] - MW[1])) / (ME[0] - MW[0])];
/**
 * North of the road: the theatre's side path stays at 0 on a retaining wall up to `x1`, where steps go down east to the road's pavement (oat.ts);
 * then the front of the garden in terraces, in it the stair up to the garden (`l`, `r`: its sides, foot first).
 */
export const DIP_NORTH = {
  path: { x0: 4.6, x1: 22.2, z: -119.2, back: -121.6, foot: 26.7 },
  garden: [[22.02, -124.1], [30.2, -125.5], [34.9, -125.6]] as V2[], east: [[37.72, -125.6], [45, -126]] as V2[],
  stair: { l: [[35.56, -122.4], [33.55, -132.1]] as [V2, V2], r: [[38.2, -122.4], [36.35, -132.1]] as [V2, V2] },
};
const Q = DIP_NORTH, P = Q.path;
interface Piece { poly: V2[]; y: (x: number, z: number) => number }
const plane = (a: [V2, number], b: [V2, number], c: [V2, number]): Piece => {
  const [[ax, az], ay] = a, [[bx, bz], by] = b, [[cx, cz], cy] = c, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  return { poly: [a[0], b[0], c[0]], y: (x, z) => { const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; return u * ay + v * by + (1 - u - v) * cy; } };
};
const at = (p: V2): [V2, number] => [p, roadDipY(p[0])], along = (x: number) => roadDipY(x);
const PIECES: Piece[] = [
  // falling from the junction; level in front of the side entrance, with the garden's stair
  { poly: [N(X0), N(P.x0), [P.x0, P.z], [P.x1, P.z], [P.x1, P.back], [22.13, -122.9], ...Q.garden.slice(0, 2), [X1, -125.54], S(X1, 1.5), S(20, 1.5), lib(20), lib(X0)], y: along },
  { poly: [[X1, -125.54], Q.garden[2], Q.stair.l[1], Q.stair.r[1], ...Q.east, wing(X2), S(X2, 3.3), S(38, 3.3), S(33.35, 3.3), S(33.35, 1.5), S(X1, 1.5)], y: along },
  // rising to the lobby's corner: the road, the strip before MRD's wing, the mouth of MRD's loop road
  { poly: [N(X2), N(55), N(72), N(X3), S(X3, 2.5), S(72, 2.5), S(55, 2.5), S(47.45, 2.5), S(47.45, 3.3), S(X2, 3.3)], y: along },
  { poly: [N(X2), wing(X2), wing(55), N(55)], y: along },
  plane(at(N(55)), at(N(ME[0])), [ME, -0.35]), plane(at(N(55)), [ME, -0.35], at(wing(55))), plane(at(N(ME[0])), at(N(X3)), [ME, -0.35]), plane([ME, -0.35], at(N(X3)), [MR, 0]),
];
const BOX = { x0: X0, x1: X3, z0: Math.min(...PIECES.flatMap((p) => p.poly.map((q) => q[1]))), z1: Math.max(...PIECES.flatMap((p) => p.poly.map((q) => q[1]))) };

/** Depth of the ground at (x, z) in the dip (0 or less); 0 outside it. */
export function dipY(x: number, z: number): number {
  if (x <= BOX.x0 || x >= BOX.x1 || z <= BOX.z0 || z >= BOX.z1) return 0;
  for (const p of PIECES) if (pointInPoly(x, z, p.poly)) return Math.min(0, p.y(x, z));
  return 0;
}
/** How far something at height y over the flat-authored ground goes down there. */
export function dipShift(x: number, y: number, z: number): number {
  if (y >= KEEP || y < UNDER) return 0;
  const d = dipY(x, z); return d ? d * Math.min(1, (KEEP - y) / (KEEP - SHIFT)) : 0;
}

// ------------------------------------------------------------------------------------------------ collision
function collide(col: StaticCollision): void {
  for (const A of col.prisms) {
    if (A.placed || A.tag === 'terrain' || A.maxX < BOX.x0 || A.minX > BOX.x1 || A.maxZ < BOX.z0 || A.minZ > BOX.z1 || A.base >= KEEP || A.base < UNDER) continue;
    let x = 0, z = 0; for (let i = 0; i < A.n; i++) { x += A.pts[i * 2] / A.n; z += A.pts[i * 2 + 1] / A.n; }
    if (A.ramp) { const R = A.ramp, a = dipY(R.ax, R.az), b = dipY(R.ax + R.dx, R.az + R.dz); if (!a && !b) continue; R.y0 += a; R.y1 += b; R.slope = Math.abs(R.y1 - R.y0) * Math.sqrt(R.inv); const top = Math.max(R.y0, R.y1); A.base += Math.min(a, b); A.height = top - A.base; continue; }
    const d = dipShift(x, A.base, z); if (!d) continue;
    if (A.base + A.height > KEEP) A.height -= d; // (keeps its top)
    A.base += d;
  }
  for (const C of col.cyls) { if (C.placed) continue; const d = dipShift(C.x, C.base, C.z); if (d) { if (C.base + C.height > KEEP) C.height -= d; C.base += d; } }
  // the pit, its slopes, its sides
  const near = (q: V2, r: V2) => Math.hypot(q[0] - r[0], q[1] - r[1]) < 0.02;
  for (const p of PIECES) {
    col.addPit(p.poly, DIP_FOOT);
    const ys = p.poly.map(([x, z]) => p.y(x, z)), lo = ys.indexOf(Math.min(...ys)), [x0, z0] = p.poly[lo], mx = p.poly.reduce((s, q) => s + q[0], 0) / p.poly.length, mz = p.poly.reduce((s, q) => s + q[1], 0) / p.poly.length, gx = p.y(mx + 0.5, mz) - p.y(mx - 0.5, mz), g2 = p.y(mx, mz + 0.5) - p.y(mx, mz - 0.5), g = Math.hypot(gx, g2), hi = Math.max(...ys);
    if (g < 1e-4) { col.addPolygon(p.poly, ys[lo] - DIP_FOOT, 'concrete', 'terrain', DIP_FOOT); continue; }
    const L = (hi - ys[lo]) / g; col.addRamp(p.poly, [x0, z0], [x0 + (gx / g) * L, z0 + (g2 / g) * L], ys[lo], hi, 'concrete', 'terrain');
  }
  for (const p of PIECES) for (let i = 0; i < p.poly.length; i++) {
    const a = p.poly[i], b = p.poly[(i + 1) % p.poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) continue;
    const area = p.poly.reduce((s, q, k) => { const r = p.poly[(k + 1) % p.poly.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0), o = area > 0 ? 1 : -1, nx = ((b[1] - a[1]) / l) * o, nz = (-(b[0] - a[0]) / l) * o;
    const m: V2 = [(a[0] + b[0]) / 2 + nx * 0.1, (a[1] + b[1]) / 2 + nz * 0.1]; if (dipY(m[0], m[1]) || pointInPoly(m[0], m[1], GJB_PIT.poly) || Math.min(p.y(...a), p.y(...b)) > -0.05) continue; // another piece goes on there, GJB's own storey, or level ground
    if (PIECES.some((q) => q !== p && q.poly.some((c, k) => near(c, b) && near(q.poly[(k + 1) % q.poly.length], a)))) continue;
    col.addPolygon([a, b, [b[0] + nx * 0.3, b[1] + nz * 0.3], [a[0] + nx * 0.3, a[1] + nz * 0.3]], -DIP_FOOT, 'concrete', 'terrain', DIP_FOOT);
  }
}

// ------------------------------------------------------------------------------------------------ drawing
const areaOf = (p: V2[]): number => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** `s` cut by the line a → b: what lies on its left (sign 1) or right (−1). */
function half(s: V2[], a: V2, b: V2, sign: number): V2[] {
  const side = (p: V2) => sign * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), out: V2[] = [];
  for (let i = 0; i < s.length; i++) { const p = s[i], q = s[(i + 1) % s.length], u = side(p), v = side(q); if (u >= 0) out.push(p); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
  return out;
}
/** The pieces as triangles, all wound the same way. */
const TRIS = PIECES.flatMap((p) => THREE.ShapeUtils.triangulateShape(p.poly.map(([x, z]) => new THREE.Vector2(x, z)), []).map((t) => { const q = t.map((i) => p.poly[i]); if (areaOf(q) < 0) q.reverse(); return { q, y: p.y, x0: Math.min(...q.map((v) => v[0])), x1: Math.max(...q.map((v) => v[0])), z0: Math.min(...q.map((v) => v[1])), z1: Math.max(...q.map((v) => v[1])) }; }));

/** Flat sheets on the ground: every normal up, all within some cm of it. */
function isSheet(g: THREE.BufferGeometry): boolean {
  const n = g.attributes.normal as THREE.BufferAttribute | undefined, b = g.boundingBox!;
  if (!n || b.max.y > 0.3 || b.min.y < -0.05) return false;
  for (let i = 0; i < n.count; i++) if (n.getY(i) < 0.99) return false;
  return true;
}
function write(g: THREE.BufferGeometry, names: string[], src: THREE.BufferAttribute[], data: number[][], idx: number[]): void {
  names.forEach((nm, j) => { const C = (src[j].array as Float32Array).constructor as new (n: number) => Float32Array, old = src[j].array as Float32Array, a = new C(old.length + data[j].length); a.set(old); a.set(data[j], old.length); g.setAttribute(nm, new THREE.BufferAttribute(a, src[j].itemSize, src[j].normalized)); });
  const n = (g.attributes.position as THREE.BufferAttribute).count; g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
}
function cutSheet(g: THREE.BufferGeometry, tx = 0, tz = 0): void {
  const names = Object.keys(g.attributes), src = names.map((k) => g.attributes[k] as THREE.BufferAttribute), pos = g.attributes.position as THREE.BufferAttribute, pi = names.indexOf('position');
  const idx: number[] = [], add: number[][] = names.map(() => []), n0 = pos.count, cnt = g.index ? g.index.count : n0; let n = n0, cut = false;
  for (let i = 0; i + 2 < cnt; i += 3) {
    const v = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k)), T = v.map((k): V2 => [pos.getX(k) + tx, pos.getZ(k) + tz]), xs = T.map((p) => p[0]), zs = T.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const den = (T[1][1] - T[2][1]) * (T[0][0] - T[2][0]) + (T[2][0] - T[1][0]) * (T[0][1] - T[2][1]);
    if (x1 <= BOX.x0 || x0 >= BOX.x1 || z1 <= BOX.z0 || z0 >= BOX.z1 || Math.abs(den) < 1e-7) { idx.push(...v); continue; }
    let rest: V2[][] = [T], hit = false; const low: { p: V2[]; y: (x: number, z: number) => number }[] = [];
    for (const t of TRIS) {
      if (x1 <= t.x0 || x0 >= t.x1 || z1 <= t.z0 || z0 >= t.z1) continue;
      const next: V2[][] = [];
      for (const r of rest) {
        let inn = r; const outs: V2[][] = [];
        for (let k = 0; k < 3 && inn.length > 2; k++) { const a = t.q[k], b = t.q[(k + 1) % 3], o = half(inn, a, b, -1); inn = half(inn, a, b, 1); if (o.length > 2 && Math.abs(areaOf(o)) > 1e-6) outs.push(o); }
        if (inn.length < 3 || Math.abs(areaOf(inn)) < 1e-6) { next.push(r); continue; }
        hit = true; low.push({ p: inn, y: t.y }); next.push(...outs);
      }
      rest = next;
    }
    if (!hit) { idx.push(...v); continue; }
    cut = true;
    const put = (p: V2[], y: ((x: number, z: number) => number) | null) => {
      const first = n;
      for (const [x, z] of p) {
        const a = ((T[1][1] - T[2][1]) * (x - T[2][0]) + (T[2][0] - T[1][0]) * (z - T[2][1])) / den, b = ((T[2][1] - T[0][1]) * (x - T[2][0]) + (T[0][0] - T[2][0]) * (z - T[2][1])) / den, w = [a, b, 1 - a - b];
        names.forEach((_, j) => { const A = src[j], s = A.itemSize, arr = A.array; for (let c = 0; c < s; c++) add[j].push(w[0] * arr[v[0] * s + c] + w[1] * arr[v[1] * s + c] + w[2] * arr[v[2] * s + c] + (j === pi && c === 1 && y ? y(x, z) : 0)); });
        n++;
      }
      for (let k = 1; k + 1 < p.length; k++) idx.push(first, first + k, first + k + 1);
    };
    // (clipping keeps the winding)
    for (const r of rest) put(r, null); for (const l of low) put(l.p, l.y);
  }
  if (cut) write(g, names, src, add, idx);
}

/** Everything else, vertex by vertex; triangles the ground bends under are split first. A small one that still straddles an edge of the dip is left out. */
function sink(g: THREE.BufferGeometry, placedRuns: number[] | undefined): void {
  const names = Object.keys(g.attributes), src = names.map((k) => g.attributes[k] as THREE.BufferAttribute), pi = names.indexOf('position'), pos = src[pi], n0 = pos.count, cnt = g.index ? g.index.count : n0;
  const P0 = pos.array as Float32Array, inBox = (i: number) => P0[i * 3] > BOX.x0 - 1 && P0[i * 3] < BOX.x1 + 1 && P0[i * 3 + 2] > BOX.z0 - 1 && P0[i * 3 + 2] < BOX.z1 + 1;
  const fixed = new Uint8Array(n0); if (placedRuns) for (let k = 0; k < placedRuns.length; k += 2) fixed.fill(1, placedRuns[k], placedRuns[k + 1] ?? n0);
  const add: number[][] = names.map(() => []), L = new Map<number, number>(); let n = n0;
  const X = (i: number, c: number) => (i < n0 ? P0[i * 3 + c] : add[pi][(i - n0) * 3 + c]), lift = (i: number): number => { let v = L.get(i); if (v === undefined) L.set(i, (v = i < n0 && fixed[i] ? 0 : dipShift(X(i, 0), X(i, 1), X(i, 2)))); return v; };
  const mids = new Map<number, number>(), mid = (a: number, b: number): number => {
    const key = Math.min(a, b) * 4194304 + Math.max(a, b); let m = mids.get(key); if (m !== undefined) return m;
    names.forEach((_, j) => { const s = src[j].itemSize, arr = src[j].array, v = (i: number, c: number) => (i < n0 ? arr[i * s + c] : add[j][(i - n0) * s + c]); for (let c = 0; c < s; c++) add[j].push((v(a, c) + v(b, c)) / 2); });
    m = n++; mids.set(key, m); return m;
  };
  const needs = (a: number, b: number): boolean => { const l = Math.hypot(X(a, 0) - X(b, 0), X(a, 1) - X(b, 1), X(a, 2) - X(b, 2)); return l > 0.3 && Math.abs(dipShift((X(a, 0) + X(b, 0)) / 2, (X(a, 1) + X(b, 1)) / 2, (X(a, 2) + X(b, 2)) / 2) - (lift(a) + lift(b)) / 2) > 0.02; };
  const idx: number[] = [], work: [number, number, number, number][] = []; let any = false;
  for (let i = 0; i + 2 < cnt; i += 3) {
    const a = g.index ? g.index.getX(i) : i, b = g.index ? g.index.getX(i + 1) : i + 1, c = g.index ? g.index.getX(i + 2) : i + 2;
    if ((fixed[a] && fixed[b] && fixed[c]) || Math.min(P0[a * 3 + 1], P0[b * 3 + 1], P0[c * 3 + 1]) >= KEEP || !((inBox(a) || inBox(b) || inBox(c)) || spans(P0, a, b, c))) { idx.push(a, b, c); continue; }
    work.push([a, b, c, 0]);
  }
  while (work.length) {
    const [a, b, c, d] = work.pop()!, ab = d < 22 && needs(a, b), bc = d < 22 && needs(b, c), ca = d < 22 && needs(c, a), e = d + 1;
    if (ab && bc && ca) { const p = mid(a, b), q = mid(b, c), r = mid(c, a); work.push([a, p, r, e], [p, b, q, e], [r, q, c, e], [p, q, r, e]); }
    else if (ab && bc) { const p = mid(a, b), q = mid(b, c); work.push([p, b, q, e], [a, p, q, e], [a, q, c, e]); }
    else if (bc && ca) { const q = mid(b, c), r = mid(c, a); work.push([r, q, c, e], [a, b, q, e], [a, q, r, e]); }
    else if (ca && ab) { const r = mid(c, a), p = mid(a, b); work.push([a, p, r, e], [p, b, c, e], [p, c, r, e]); }
    else if (ab) { const p = mid(a, b); work.push([a, p, c, e], [p, b, c, e]); }
    else if (bc) { const q = mid(b, c); work.push([a, b, q, e], [a, q, c, e]); }
    else if (ca) { const r = mid(c, a); work.push([a, b, r, e], [r, b, c, e]); }
    else {
      const la = lift(a), lb = lift(b), lc = lift(c), hi = Math.max(la, lb, lc), lo = Math.min(la, lb, lc); if (lo < 0) any = true;
      const flat = Math.max(X(a, 1), X(b, 1), X(c, 1)) - Math.min(X(a, 1), X(b, 1), X(c, 1)) < 0.05;
      // (a long one on the slope also spans more than that: only a steep one crosses an edge)
      const run = flat && hi - lo > 0.3 ? Math.max(Math.hypot(X(a, 0) - X(b, 0), X(a, 2) - X(b, 2)), Math.hypot(X(b, 0) - X(c, 0), X(b, 2) - X(c, 2)), Math.hypot(X(c, 0) - X(a, 0), X(c, 2) - X(a, 2))) : 1e9;
      if (hi - lo < run * 0.8) idx.push(a, b, c); else any = true;
    }
  }
  if (!any) return;
  write(g, names, src, add, idx);
  const p = g.attributes.position as THREE.BufferAttribute; for (const [i, v] of L) if (v) p.setY(i, p.getY(i) + v);
  g.computeBoundingBox(); g.computeBoundingSphere();
}
/** A big triangle with all corners outside may still lie across the dip. */
function spans(p: Float32Array, a: number, b: number, c: number): boolean {
  const x = [p[a * 3], p[b * 3], p[c * 3]], z = [p[a * 3 + 2], p[b * 3 + 2], p[c * 3 + 2]];
  return Math.max(...x) > BOX.x0 && Math.min(...x) < BOX.x1 && Math.max(...z) > BOX.z0 && Math.min(...z) < BOX.z1;
}

const M = new THREE.Matrix4(), V = new THREE.Vector3(), B = new THREE.Box3();
/** Objects that keep their own instance matrices and are told the heights themselves (trees, props). */
const hooked = (o: THREE.Object3D): boolean => typeof (o as unknown as { applyTerrain?: unknown }).applyTerrain === 'function';
function visit(o: THREE.Object3D): void {
  if ((o.userData.noTerrain && !o.userData.terrainOverlay) || o.name.startsWith('interior:') || hooked(o)) return;
  const m = o as THREE.Mesh, im = o as THREE.InstancedMesh;
  if (im.isInstancedMesh) {
    const done = o.userData.placed as Set<number> | undefined; let any = false;
    for (let i = 0; i < im.count; i++) { if (done?.has(i)) continue; im.getMatrixAt(i, M); V.setFromMatrixPosition(M).applyMatrix4(im.matrixWorld); const d = dipShift(V.x, V.y, V.z); if (d) { M.elements[13] += d / (im.matrixWorld.elements[5] || 1); im.setMatrixAt(i, M); any = true; } }
    if (any) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.computeBoundingBox(); }
  } else if (m.isMesh && m.geometry?.attributes.position) {
    const g = m.geometry, e = m.matrixWorld.elements; if (!g.boundingBox) g.computeBoundingBox(); B.copy(g.boundingBox!).applyMatrix4(m.matrixWorld);
    if (B.max.x > BOX.x0 && B.min.x < BOX.x1 && B.max.z > BOX.z0 && B.min.z < BOX.z1 && B.min.y < KEEP) {
      const plain = Math.abs(e[0] - 1) < 1e-6 && Math.abs(e[5] - 1) < 1e-6 && Math.abs(e[10] - 1) < 1e-6 && Math.abs(e[12]) + Math.abs(e[13]) + Math.abs(e[14]) < 1e-6;
      const moved = Math.abs(e[0] - 1) + Math.abs(e[5] - 1) + Math.abs(e[10] - 1) < 1e-6 && Math.abs(e[13]) < 1e-6 && !plain;
      if (moved && !g.groups.length && isSheet(g)) cutSheet(g, e[12], e[14]);
      else if (plain && !g.groups.length) { if (isSheet(g)) cutSheet(g); else sink(g, g.userData.placed as number[] | undefined); }
      else if (!o.userData.placed) { V.setFromMatrixPosition(m.matrixWorld); const d = dipShift(V.x, V.y, V.z); if (d) { m.position.y += d; m.updateMatrix(); m.updateMatrixWorld(true); } }
    }
  }
  for (const c of o.children) visit(c);
}

/** Take the flat-authored world down into the dip: once, before terrain.ts lifts the rest. */
export function applyDip(roots: THREE.Object3D[], col: StaticCollision): void {
  collide(col);
  for (const r of roots) { r.updateMatrixWorld(true); visit(r); }
}
