/**
 * The real neighbourhood around the campus, from OpenStreetMap (ODbL), packed for the game (src/world/city/):
 *   src/world/data/city.json   houses as rectangles that face their street, roads, open land, trees
 * OSM has most houses but not all of them, and none along the Ring Road: gaps along the streets are filled with houses of
 * the usual plot sizes (6.5–11 m wide, wall to wall), except on open land.
 * Frame: metres, +x east, +z south, origin at the centroid of the Golden Jubilee Block (as in src/world/layout.ts).
 *   node tools/city/build.mjs      reads reference/osm_1300m_*.json and src/world/city/plan.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { CAMPUS_HULL, DRAIN, FORECOURT, HOUSE_FIX, LANE, OPEN_LAND, ORR_LINE, POCKET_T } from '../../src/world/city/plan.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (f) => JSON.parse(readFileSync(path.join(root, 'reference', f), 'utf8')).elements;
const LAT0 = 12.93397673, LON0 = 77.5345492, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KZ = 110574;
const xz = (g) => [(g.lon - LON0) * KX, -(g.lat - LAT0) * KZ];
const C = [30, -40], R = 960; // the haze has closed by then (render/shaderPatches.ts atmFog)
const far = (x, z) => Math.hypot(x - C[0], z - C[1]);

// drawn by hand in the game: the campus blocks (same list as tools/osm/extract.py)
const CAMPUS = new Set([1257468893, 424687846, 199316438, 199315793, 351161043, 347418529, 691137806, 691138811, 199316660, 1182315667]);
const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
let sr = 20260101;
const rnd = () => { sr = (sr + 0x6d2b79f5) | 0; let t = Math.imul(sr ^ (sr >>> 15), 1 | sr); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const segD = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz; let t = l ? ((px - a[0]) * dx + (pz - a[1]) * dz) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz); };
const lineD = (x, z, l) => { let d = Infinity; for (let i = 1; i < l.length; i++) d = Math.min(d, segD(x, z, l[i - 1], l[i])); return d; };
const inPoly = (x, z, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
const polyD = (x, z, p) => (inPoly(x, z, p) ? 0 : lineD(x, z, [...p, p[0]]));
function simplify(p, tol) { // Douglas-Peucker on an open line
  if (p.length < 3) return p;
  let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = segD(p[i][0], p[i][1], p[0], p[p.length - 1]); if (d > m) { m = d; k = i; } }
  return m > tol ? [...simplify(p.slice(0, k + 1), tol).slice(0, -1), ...simplify(p.slice(k), tol)] : [p[0], p[p.length - 1]];
}

// ------------------------------------------------------------------------------------------ where nothing may stand
const PX = 0.5, N = Math.ceil((2 * (R + 60)) / PX), ox = C[0] - R - 60, oz = C[1] - R - 60;
const occ = new Uint8Array(N * N); // bit 0 road, 1 house, 2 open land, 3 kept clear (campus, Ring Road, play area)
function fill(p, bit) {
  let z0 = Infinity, z1 = -Infinity; for (const q of p) { z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
  for (let j = Math.max(0, Math.ceil((z0 - oz) / PX - 0.5)); j <= Math.min(N - 1, Math.floor((z1 - oz) / PX - 0.5)); j++) {
    const wz = oz + (j + 0.5) * PX, xs = [];
    for (let i = 0, k = p.length - 1; i < p.length; k = i++) if (p[i][1] > wz !== p[k][1] > wz) xs.push(p[i][0] + ((wz - p[i][1]) * (p[k][0] - p[i][0])) / (p[k][1] - p[i][1]));
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil((xs[i] - ox) / PX - 0.5)); x <= Math.min(N - 1, Math.floor((xs[i + 1] - ox) / PX - 0.5)); x++) occ[j * N + x] |= bit;
  }
}
const band = (l, w, bit) => { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d, h = w / 2, e = h * 0.4; fill([[a[0] - tx * e - tz * h, a[1] - tz * e + tx * h], [b[0] + tx * e - tz * h, b[1] + tz * e + tx * h], [b[0] + tx * e + tz * h, b[1] + tz * e - tx * h], [a[0] - tx * e + tz * h, a[1] - tz * e - tx * h]], bit); } };
/** share of a rectangle (centre, half sizes, axes) that hits `mask` */
function hits(c, u, hw, hd, mask) {
  let n = 0, h = 0; const v = [-u[1], u[0]];
  const nu = Math.max(2, Math.round((hw * 2) / 0.8)), nv = Math.max(2, Math.round((hd * 2) / 0.8));
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) {
    const s = -hw + (2 * hw * i) / nu, t = -hd + (2 * hd * k) / nv, x = Math.floor((c[0] + u[0] * s + v[0] * t - ox) / PX), z = Math.floor((c[1] + u[1] * s + v[1] * t - oz) / PX);
    n++; if (x < 0 || z < 0 || x >= N || z >= N || occ[z * N + x] & mask) h++;
  }
  return h / n;
}
const corners = (c, u, hw, hd) => { const v = [-u[1], u[0]]; return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([s, t]) => [c[0] + u[0] * s + v[0] * t, c[1] + u[1] * s + v[1] * t]); };

const ORR_HALF = 28.6; // both service roads and the footpaths
fill(CAMPUS_HULL, 8); fill(FORECOURT, 8); band(ORR_LINE, ORR_HALF * 2, 8); band(DRAIN.pts, DRAIN.width + 5, 8);
fill([[LANE.drive - 1.5, -113], [LANE.x0, -113], [LANE.x0, LANE.north - 6], [LANE.x1 + 0.6, LANE.north - 6], [LANE.x1 + 0.6, -10], [LANE.x0, -10], [LANE.x0, -101], [LANE.drive - 1.5, -101]], 8);

// ------------------------------------------------------------------------------------------ roads
const WIDTH = { motorway: 11, trunk: 11, motorway_link: 6.5, trunk_link: 6.5, secondary: 11, tertiary: 8, tertiary_link: 6, residential: 5.6, living_street: 5, service: 4, unclassified: 5.5, track: 3.5 };
const CLASS = { motorway: 3, trunk: 3, motorway_link: 2, trunk_link: 2, secondary: 2, tertiary: 2, tertiary_link: 2, track: 0, service: 0 };
const roads = [], open = [], ways = load('osm_1300m_wayhighway.json').filter((w) => w.type === 'way' && w.geometry);
for (const w of ways) {
  const t = w.tags ?? {}; let pts = w.geometry.map(xz);
  if (WIDTH[t.highway] && !t.tunnel) {
    if (t.highway.startsWith('trunk') && pts.some((p) => lineD(p[0], p[1], ORR_LINE) < 34)) continue; // the Ring Road is drawn by hand
    // cut into the runs outside the campus and the Ring Road's own strip
    let run = [];
    const dense = []; pts = simplify(pts, 0.6);
    pts.forEach((p, i) => { if (i) { const a = pts[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]), k = Math.ceil(l / 4); for (let j = 1; j < k; j++) dense.push([a[0] + ((p[0] - a[0]) * j) / k, a[1] + ((p[1] - a[1]) * j) / k]); } dense.push(p); });
    const flush = () => { if (run.length > 2) { const p = simplify(run, 0.6), l = p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0); if (l > 14) roads.push({ w: WIDTH[t.highway], c: CLASS[t.highway] ?? 1, pts: p }); } run = []; };
    for (const p of dense) { if (far(p[0], p[1]) > R + 20 || inPoly(p[0], p[1], CAMPUS_HULL) || inPoly(p[0], p[1], FORECOURT) || lineD(p[0], p[1], ORR_LINE) < 27) flush(); else run.push(p); }
    flush();
  }
  const k = t.leisure === 'park' || t.leisure === 'garden' ? 0.9 : t.natural === 'wood' ? 1 : t.natural === 'scrub' || t.natural === 'wetland' ? 0.75 : t.natural === 'water' ? -1 : t.landuse === 'grass' || t.landuse === 'recreation_ground' || t.leisure === 'pitch' ? 0.6 : t.landuse === 'construction' ? 0.15 : 0;
  if (k && pts.length > 3 && Math.min(...pts.map((p) => far(p[0], p[1]))) < R && !/PES|Student/.test(t.name ?? '')) open.push({ k, pts: simplify(pts, 1.5) });
}
for (const o of OPEN_LAND) open.push({ k: o.k, pts: o.pts });
for (const o of open) fill(o.pts, 4);
for (const r of roads) band(r.pts, r.w + 0.6, 1);

// ------------------------------------------------------------------------------------------ houses
/** kind: 0 house, 1 apartment tower, 2 shed, 3 shops below and flats above, 4 institution */
const houses = [];
const pocket = (x, z) => { // distance to anything a player can see from close by
  let d = polyD(x, z, CAMPUS_HULL);
  for (let i = 1; i < ORR_LINE.length; i++) { const a = ORR_LINE[i - 1], b = ORR_LINE[i]; if (b[0] < 300) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (t) => [a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l]; d = Math.min(d, segD(x, z, at(POCKET_T.west + 75), at(POCKET_T.east + 75)) - 28); break; }
  return Math.min(d, segD(x, z, [-190, LANE.south], [-190, LANE.north]) - 8);
};
const nearRoad = (x, z) => { let d = Infinity, r = null; for (const q of roads) for (let i = 1; i < q.pts.length; i++) { const [a, b] = [q.pts[i - 1], q.pts[i]]; if (Math.min(a[0], b[0]) - 40 > x || Math.max(a[0], b[0]) + 40 < x || Math.min(a[1], b[1]) - 40 > z || Math.max(a[1], b[1]) + 40 < z) continue; const e = segD(x, z, a, b) - q.w / 2; if (e < d) { d = e; r = q; } } const o = lineD(x, z, ORR_LINE) - 27; return o < d ? [o, { c: 3 }] : [d, r]; };
function add(c, u, w, d, lv, kind, extra = {}) { houses.push({ c, u, w, d, lv, kind, seed: Math.floor(rnd() * 1000), near: pocket(c[0], c[1]) < 48 + Math.max(w, d) / 2, ...extra }); fill(corners(c, u, w / 2 + 0.05, d / 2 + 0.05), 2); }
/** best rectangle: along the edge that gives the smallest one */
function rect(p) {
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1) continue;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]]; let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const q of p) { const s = q[0] * u[0] + q[1] * u[1], t = q[0] * v[0] + q[1] * v[1]; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    const A = (s1 - s0) * (t1 - t0); if (!best || A < best.A) best = { A, u, v, s0, s1, t0, t1 };
  }
  return best;
}
const stats = { osm: 0, split: 0, infill: 0, ring: 0, dropped: 0 };
const RING = { name: 'ring', w0: 8, w1: 13, d0: 10, d1: 14, jit: 0.9, gap: 0, shop: 0.9, lv: [2, 3, 3, 4, 4, 4, 5] };
/** houses wall to wall along one side of a line; `off` = distance of the fronts from it, side = ±1 */
function row(l, off, side, o) {
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1] * side, t[0] * side]; // away from the line
    let s = 0.5;
    while (s < L - 5) {
      const w = o.w0 + rnd() * (o.w1 - o.w0), dep = o.d0 + rnd() * (o.d1 - o.d0), set = off + rnd() * o.jit; let done = false;
      if (rnd() < o.gap) { s += w; continue; }
      for (const [ww, dd] of [[w, dep], [w, dep * 0.75], [w * 0.75, dep * 0.75], [o.w0 * 0.85, 7]]) {
        const c = [a[0] + t[0] * (s + ww / 2) + n[0] * (set + dd / 2), a[1] + t[1] * (s + ww / 2) + n[1] * (set + dd / 2)];
        if (far(c[0], c[1]) > R || hits(c, t, ww / 2 - 0.25, dd / 2 - 0.2, 15) > 0) continue;
        const front = [-n[0], -n[1]], h = rnd(), shop = rnd() < o.shop;
        add(c, [front[1], -front[0]], ww, dd, o.lv[Math.floor(h * o.lv.length)], shop ? 3 : 0); stats[o.name]++; s += ww + (rnd() < 0.7 ? 0 : rnd() * 0.8); done = true; break;
      }
      if (!done) s += 0.7;
    }
  }
}
// opposite the main gate the far side of the Ring Road is one front, wall to wall (few of these houses are in OSM)
const straight = (t0, t1) => { const [a, b] = [ORR_LINE[10], ORR_LINE[11]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [t0, t1].map((t) => [a[0] + ((b[0] - a[0]) * (t + 75)) / l, a[1] + ((b[1] - a[1]) * (t + 75)) / l]); };
row(straight(62, 330), 29, -1, RING); row(straight(203, 330), 29, 1, RING);
for (const w of load('osm_1300m_waybuilding.json')) {
  const t = w.tags ?? {}, fix = HOUSE_FIX[w.id];
  if (!t.building || CAMPUS.has(w.id) || fix?.skip || !w.geometry || w.geometry.length < 4) continue;
  let p = w.geometry.map(xz); p.pop(); if (fix?.move) p = p.map((q) => [q[0] + fix.move[0], q[1] + fix.move[1]]);
  const A = Math.abs(area(p)), m = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
  if (A < 20 || far(m[0], m[1]) > R) continue;
  const b = rect(p); if (!b) continue;
  // long or crooked footprints: slices along the long side, each as deep as the footprint there
  let parts = [b];
  if (A / b.A < 0.82 && A > 90) {
    const longU = b.s1 - b.s0 > b.t1 - b.t0, L = longU ? b.s1 - b.s0 : b.t1 - b.t0, n = Math.max(2, Math.min(14, Math.round(L / 7))); parts = [];
    for (let k = 0; k < n; k++) {
      let lo = Infinity, hi = -Infinity;
      for (const f of [0.2, 0.5, 0.8]) for (let j = 0; j <= 60; j++) {
        const s = longU ? b.s0 + (L * (k + f)) / n : b.s0 + ((b.s1 - b.s0) * j) / 60, q = longU ? b.t0 + ((b.t1 - b.t0) * j) / 60 : b.t0 + (L * (k + f)) / n;
        if (inPoly(b.u[0] * s + b.v[0] * q, b.u[1] * s + b.v[1] * q, p)) { const e = longU ? q : s; lo = Math.min(lo, e); hi = Math.max(hi, e); }
      }
      if (hi - lo < 2) continue;
      const a0 = (longU ? b.s0 : b.t0) + (L * k) / n, a1 = a0 + L / n, last = parts[parts.length - 1];
      if (last && Math.abs(last.lo - lo) < 1.5 && Math.abs(last.hi - hi) < 1.5) { last.a1 = a1; last.lo = Math.min(last.lo, lo); last.hi = Math.max(last.hi, hi); } else parts.push({ lo, hi, a0, a1 });
    }
    parts = parts.map((q) => (longU ? { u: b.u, v: b.v, s0: q.a0, s1: q.a1, t0: q.lo, t1: q.hi } : { u: b.u, v: b.v, s0: q.lo, s1: q.hi, t0: q.a0, t1: q.a1 }));
    stats.split++;
  }
  const h = rnd();
  let kind = 0, lv = fix?.levels ?? [2, 2, 3, 3, 3, 4, 4, 1][Math.floor(h * 8)];
  if (A < 40) lv = h < 0.6 ? 1 : 2;
  if (A > 420) { kind = 4; lv = 3 + Math.floor(h * 3); }
  if (A > 1500) { kind = h < 0.5 ? 2 : 4; lv = kind === 2 ? 2 : 4; }
  if (t.building === 'apartments' || /Sobha|Sattva|Salarpuria|Skywalk|Sunny Apts/i.test(t.name ?? '')) { kind = 1; lv = 9 + Math.floor(h * 8); }
  if (t.building === 'roof') { kind = 2; lv = 1; }
  if (/Clubhouse|Mutt|Mandira|Devasthana|School|Tollgate/i.test(t.name ?? '')) { kind = 4; lv = 2; }
  // the white tower block north-west of the gate, twelve storeys (tour of 2024/25, 0:00)
  if (m[0] > 100 && m[0] < 170 && m[1] > -305 && m[1] < -222 && A > 60) { kind = 1; lv = 12; }
  const tag = parseInt(t['building:levels'], 10); if (tag > 0) lv = Math.min(26, tag);
  if (lv >= 8) kind = 1;
  for (const q of parts) {
    const s = (q.s0 + q.s1) / 2, tt = (q.t0 + q.t1) / 2, c = [q.u[0] * s + q.v[0] * tt, q.u[1] * s + q.v[1] * tt], hs = (q.s1 - q.s0) / 2, ht = (q.t1 - q.t0) / 2;
    if (hits(c, q.u, hs - 0.4, ht - 0.4, 8) > 0.02 || hits(c, q.u, hs - 0.2, ht - 0.2, 2) > 0.06) { stats.dropped++; continue; }
    // the front (local +z) is the side nearest to a road
    let front = 0, fd = Infinity, fr = null;
    const sides = [[q.v, ht], [[-q.v[0], -q.v[1]], ht], [q.u, hs], [[-q.u[0], -q.u[1]], hs]];
    sides.forEach(([n, e], i) => { const [dd, r] = nearRoad(c[0] + n[0] * (e + 1), c[1] + n[1] * (e + 1)); if (dd < fd) { fd = dd; front = i; fr = r; } });
    const [n] = sides[front], u = [n[1], -n[0]], wide = front < 2 ? hs * 2 : ht * 2, deep = front < 2 ? ht * 2 : hs * 2; // local +x = u, local +z = n
    if (!kind && fr && fd < 7 && A < 420 && lv > 1 && (fr.c >= 2 ? rnd() < 0.85 : rnd() < 0.16)) kind = 3;
    add(c, u, wide, deep, lv, kind, { fix: fix?.color }); stats.osm++;
  }
}
// the Ring Road first: shops with flats above, then every street
for (const side of [1, -1]) row(ORR_LINE, 29, side, { ...RING, gap: 0.04 });
for (const r of [...roads].sort((p, q) => q.c - p.c)) if (r.c > 0 && r.c < 3) for (const side of [1, -1]) row(r.pts, r.w / 2 + 0.9, side, { name: 'infill', w0: 6.5, w1: 11, d0: 8.5, d1: 13, jit: 1.0, gap: r.c > 1 ? 0.05 : 0.11, shop: r.c > 1 ? 0.75 : 0.12, lv: [1, 2, 2, 3, 3, 3, 4, 4] });

// ------------------------------------------------------------------------------------------ trees
const SP = ['rain', 'gulmohar', 'copperpod', 'neem', 'ashoka', 'palm'], trees = [], cell = new Map();
function tree(x, z, sp, s, gap) {
  if (far(x, z) > R) return;
  const i = Math.floor((x - ox) / PX), j = Math.floor((z - oz) / PX); if (i < 3 || j < 3 || i > N - 4 || j > N - 4) return;
  for (const [a, b] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (occ[(j + b) * N + i + a] & 3) return;
  if (inPoly(x, z, CAMPUS_HULL) || (x > LANE.drive - 3 && x < LANE.x1 + 1 && z > LANE.north - 8 && z < 0) || lineD(x, z, DRAIN.pts) < 4.6) return;
  const o = lineD(x, z, ORR_LINE); if (o < 27.5 && !(o > 14.6 && o < 16.8)) return;
  if (o < 36 && x > 140 && x < 262 && z > -170 + (x - 140) * 0.531 + 7) return; // nothing on the forecourt and in front of the old wall but the verge's own trees
  const k = `${Math.floor(x / 12)}|${Math.floor(z / 12)}`;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cell.get(`${Math.floor(x / 12) + a}|${Math.floor(z / 12) + b}`) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < gap) return;
  if (!cell.has(k)) cell.set(k, []); cell.get(k).push([x, z]); trees.push([x, z, SP.indexOf(sp), s]);
}
const pick = () => { const v = rnd(); return v < 0.3 ? 'rain' : v < 0.42 ? 'gulmohar' : v < 0.6 ? 'copperpod' : v < 0.8 ? 'neem' : v < 0.9 ? 'palm' : 'ashoka'; };
{ // both verges of the Ring Road, big old rain trees
  for (let i = 1; i < ORR_LINE.length; i++) { const a = ORR_LINE[i - 1], b = ORR_LINE[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let s = 3; s < L; s += 11 + rnd() * 5) for (const side of [1, -1]) if (rnd() < 0.86) { const o = side * (15 + rnd() * 1.4), r = rnd(); tree(a[0] + t[0] * s + t[1] * o, a[1] + t[1] * s - t[0] * o, r < 0.6 ? 'rain' : r < 0.8 ? 'gulmohar' : 'copperpod', 0.8 + rnd() * 0.35, 7); } }
}
for (const o of open) if (o.k > 0.2) { // scrub: loose groups, denser where it is greener
  const xs = o.pts.map((p) => p[0]), zs = o.pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), n = Math.min(260, ((x1 - x0) * (z1 - z0) * o.k * o.k) / 260);
  for (let i = 0; i < n; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (inPoly(x, z, o.pts)) tree(x, z, pick(), 0.55 + rnd() * 0.55, o.k >= 1 ? 5.5 : 8); }
}
for (const r of roads) if (r.c < 3) for (let i = 1; i < r.pts.length; i++) { // street trees and palms in the yards
  const [a, b] = [r.pts[i - 1], r.pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const near = Math.hypot(a[0] - 30, a[1] + 40) < 480 ? 0.42 : 1; for (let s = rnd() * 20 * near; s < L; s += (13 + rnd() * 26) * near) { const side = rnd() < 0.5 ? 1 : -1, o = side * (r.w / 2 + 1.4 + rnd() * 9); tree(a[0] + t[0] * s + t[1] * o, a[1] + t[1] * s - t[0] * o, pick(), 0.42 + rnd() * 0.3, 7); }
}
// coconut palms, neem and drumstick trees in the yards and on the empty plots near the campus
for (let i = 0; i < 5200; i++) { const a = rnd() * Math.PI * 2, d = 90 + 400 * Math.sqrt(rnd()), v = rnd(); tree(30 + Math.cos(a) * d, -40 + Math.sin(a) * d, v < 0.42 ? 'palm' : v < 0.7 ? 'neem' : v < 0.88 ? 'copperpod' : 'rain', 0.4 + rnd() * 0.34, 15); }

// ------------------------------------------------------------------------------------------ write
const dm = (v) => Math.round(v * 10), flat = (p) => p.flatMap((q) => [dm(q[0]), dm(q[1])]);
houses.sort((a, b) => b.near - a.near);
const H = []; const fix = {};
houses.forEach((h, i) => { let deg = (Math.atan2(-h.u[1], h.u[0]) * 1800) / Math.PI; deg = Math.round((deg + 3600) % 3600); H.push(dm(h.c[0]), dm(h.c[1]), dm(h.w), dm(h.d), deg, h.lv * 10 + h.kind, h.seed); if (h.fix) fix[i] = h.fix; });
const nearN = houses.filter((h) => h.near).length;
const out = { source: 'Map data (c) OpenStreetMap contributors, ODbL. Made by tools/city/build.mjs', near: nearN, houses: H, fix, roads: roads.map((r) => [dm(r.w), r.c, ...flat(r.pts)]), open: open.map((o) => [Math.round(o.k * 10), ...flat(o.pts)]), trees: trees.flatMap((t) => [Math.round(t[0]), Math.round(t[1]), t[2], Math.round(t[3] * 100)]) };
const file = path.join(root, 'src/world/data/city.json');
writeFileSync(file, JSON.stringify(out));
console.log(JSON.stringify(stats), `houses ${houses.length} (${nearN} near), roads ${roads.length}, open ${open.length}, trees ${trees.length}, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
