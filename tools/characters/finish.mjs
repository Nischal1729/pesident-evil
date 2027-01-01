/**
 * Step 2b (node, called by pack.mjs): the last changes to a built body's geometry.
 *
 * - `shave`: the avatars' own hair (sculpted tufts, loose cards, the old grown cap) goes and the holes it covered are closed. The game
 *   grows hair on the bare scalp (src/render/chars/hair.ts).
 * - `refit`: straps and lanyards are laid on the cloth again, closely enough to follow its folds, and move with the cloth under them.
 * - `occlude`: how much hood, collar, belt, bag and straps shade the cloth next to them.
 * - `press`: heads that were modelled as a bell of hair get the skull of the other women; what the hair hid of neck and shirt is filled.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const HAIR = 3;
/** the hair region of these is a cap or a balaclava: nothing goes */
const WHOLE = new Set(['s_m3', 'z_riot']);
/** the skull of this one is in the hair's own pieces: solid ones that reach the crown stay */
const SKULL = new Set(['s_f1']);
/** hair hanging down is part of the head's own surface: cut off below the ears */
const LOCKS = new Set(['s_f4']);
/** the back of the head is a bell of hair: pressed onto the skull of these */
const PRESS = new Set(['s_f1', 's_f4']), SKULLS = ['s_f2', 's_f3', 's_nurse'];
/** nothing under the long hair at the nape and between the shoulders: filled from this one */
const FILL = { s_f1: 's_f3' };

export function eyesOf(g) {
  let y = 0, z = 0, n = 0;
  for (let i = 0; i < g.reg.length; i++) if (g.reg[i] === 5) { y += g.pos[i * 3 + 1]; z += g.pos[i * 3 + 2]; n++; }
  return [0, y / n, z / n];
}

/** Pieces of the surface joined by position and uv: root of every vertex. */
function pieces(g, byUv = true) {
  const n = g.reg.length, par = new Int32Array(n).map((_, i) => i);
  const root = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const at = new Map();
  for (let i = 0; i < n; i++) {
    const k = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], ...(byUv ? [g.uv[i * 2], g.uv[i * 2 + 1]] : [])].map((q) => Math.round(q * 20000)).join();
    if (at.has(k)) par[root(i)] = root(at.get(k)); else at.set(k, i);
  }
  for (let i = 0; i < g.tris.length; i += 3) { par[root(g.tris[i])] = root(g.tris[i + 1]); par[root(g.tris[i + 1])] = root(g.tris[i + 2]); }
  return root;
}

function read(dir) {
  const meta = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8')), bin = readFileSync(path.join(dir, 'geo.bin'));
  const v = (k, C) => { const [o, l] = meta.geo[k]; return new C(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + l)); };
  return { meta, g: { pos: v('pos', Float32Array), nrm: v('nrm', Float32Array), uv: v('uv', Float32Array), weights: v('weights', Float32Array), tris: v('tris', Uint32Array), joints: v('joints', Uint8Array), reg: v('reg', Uint8Array) } };
}
const middle = (eye) => [0, eye[1] + 0.035, eye[2] - 0.078];

/** Farthest hit of a ray from o along d with triangles (flat list of corners relative to o); 0 = none. */
function hit(T, d) {
  let best = 0;
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], e1x = T[i + 3] - ax, e1y = T[i + 4] - ay, e1z = T[i + 5] - az, e2x = T[i + 6] - ax, e2y = T[i + 7] - ay, e2z = T[i + 8] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const u = -(ax * px + ay * py + az * pz) / det;
    if (u < -1e-4 || u > 1.0001) continue;
    const qx = -ay * e1z + az * e1y, qy = -az * e1x + ax * e1z, qz = -ax * e1y + ay * e1x, w = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (w < -1e-4 || u + w > 1.0001) continue;
    best = Math.max(best, (e2x * qx + e2y * qy + e2z * qz) / det);
  }
  return best;
}
const shell = (g, o, keep) => { const T = []; for (let i = 0; i < g.tris.length; i += 3) if (g.reg[g.tris[i]] === HAIR && keep(g.tris[i])) for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) T.push(g.pos[g.tris[i + k] * 3 + c] - o[c]); return new Float64Array(T); };

function press(id, g, dir) {
  const eye = eyesOf(g), o = middle(eye), root = pieces(g), size = new Map(), P = g.pos;
  for (let i = 0; i < g.tris.length; i += 3) if (g.reg[g.tris[i]] === HAIR) { const r = root(g.tris[i]); size.set(r, (size.get(r) ?? 0) + 1); }
  const head = [...size].sort((a, b) => b[1] - a[1])[0][0], own = shell(g, o, (v) => root(v) === head);
  const skulls = SKULLS.map((k) => { const d = read(path.join(dir, '..', k)); shave(k, d.g, d.meta, path.join(dir, '..', k)); const m = pieces(d.g), n = new Map(); for (let i = 0; i < d.g.tris.length; i += 3) if (d.g.reg[d.g.tris[i]] === HAIR) { const r = m(d.g.tris[i]); n.set(r, (n.get(r) ?? 0) + 1); } const h = [...n].sort((a, b) => b[1] - a[1])[0][0]; return shell(d.g, middle(eyesOf(d.g)), (v) => m(v) === h); });
  const skull = (d) => { const r = skulls.map((T) => hit(T, d)).filter((q) => q > 0); return r.length ? Math.min(...r) : 0; };
  const drop = new Uint8Array(g.reg.length);
  let moved = 0;
  for (let i = 0; i < g.reg.length; i++) {
    if (g.reg[i] !== HAIR) continue;
    const loose = root(i) !== head, q = [P[i * 3] - o[0], P[i * 3 + 1] - o[1], P[i * 3 + 2] - o[2]], l = Math.hypot(...q), d = q.map((x) => x / l), az = Math.abs(Math.atan2(q[0], q[2])) * 57.3;
    if (loose && size.get(root(i)) < 60) continue; // earrings, beads
    if (P[i * 3 + 1] < eye[1] - 0.15) { if (loose) drop[i] = 1; continue; }
    if (!loose && az < 72) continue;
    const mine = loose ? hit(own, d) : 0, s = skull(d), r = mine > 0 && az < 100 ? Math.min(mine - 0.003, l) : s > 0 ? Math.min(s, l) : l;
    if (!s && loose && !mine) { drop[i] = 1; continue; }
    if (r > l - 1e-4) continue;
    moved++;
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = o[k] + d[k] * r; g.nrm[i * 3 + k] = d[k]; }
  }
  g.tris = g.tris.filter((_, i) => { const a = i - (i % 3); return !(drop[g.tris[a]] || drop[g.tris[a + 1]] || drop[g.tris[a + 2]]); });
  return { moved, skull };
}

/** Skin of the nape and the back of the shirt, taken from another body and laid just under what is there. */
function fill(id, g, dir) {
  const from = FILL[id];
  if (!from) return 0;
  const d = read(path.join(dir, '..', from)).g, e = eyesOf(d), eye = eyesOf(g), img = (f) => execFileSync('magick', [path.join(dir, f), '-resize', '1024x1024!', '-depth', '8', 'rgb:-'], { maxBuffer: 1 << 26 }), M = img('mask.png');
  const plain = (reg, ch, near) => { let best = 9, at = 0; for (let i = 0; i < g.reg.length; i++) { if (g.reg[i] !== reg) continue; const o = (Math.min(1023, Math.floor(g.uv[i * 2 + 1] * 1024)) * 1024 + Math.min(1023, Math.floor(g.uv[i * 2] * 1024))) * 3; if (M[o + ch] < 225) continue; const q = Math.hypot(...near.map((x, k) => g.pos[i * 3 + k] - x)); if (q < best) { best = q; at = i; } } return [g.uv[at * 2], g.uv[at * 2 + 1]]; };
  const uv = { 3: plain(3, 1, [0.05, eye[1] - 0.13, 0.0]), 0: plain(0, 0, [0.06, eye[1] - 0.26, -0.12]) };
  const add = { pos: [], nrm: [], uv: [], weights: [], joints: [], reg: [], tris: [] }, map = new Map(), n0 = g.reg.length;
  for (let i = 0; i < d.tris.length; i += 3) {
    const t = [d.tris[i], d.tris[i + 1], d.tris[i + 2]], r = d.reg[t[0]];
    if (r !== 0 && r !== HAIR) continue;
    if (!t.every((v) => { const y = d.pos[v * 3 + 1] - e[1], z = d.pos[v * 3 + 2]; return Math.abs(d.pos[v * 3]) < 0.15 && z < (r ? -0.01 : -0.045) && y > -0.36 && y < -0.075; })) continue;
    add.tris.push(...t.map((v) => { if (!map.has(v)) { map.set(v, n0 + add.reg.length); for (let k = 0; k < 3; k++) { add.pos.push(d.pos[v * 3 + k] - d.nrm[v * 3 + k] * (r ? 0.003 : 0.010) + (k === 1 ? eye[1] - e[1] : 0)); add.nrm.push(d.nrm[v * 3 + k]); } add.uv.push(...uv[r]); for (let k = 0; k < 4; k++) { add.weights.push(d.weights[v * 4 + k]); add.joints.push(d.joints[v * 4 + k]); } add.reg.push(r); } return map.get(v); }));
  }
  extend(g, add);
  return add.tris.length / 3;
}
function extend(g, add) {
  const cat = (a, b, C) => { const r = new C(a.length + b.length); r.set(a); r.set(b, a.length); return r; };
  for (const [k, C] of [['pos', Float32Array], ['nrm', Float32Array], ['uv', Float32Array], ['weights', Float32Array], ['joints', Uint8Array], ['reg', Uint8Array], ['tris', Uint32Array]]) g[k] = cat(g[k], add[k], C);
}

function shave(id, g, meta, dir) {
  if (WHOLE.has(id)) return 0;
  const root = pieces(g), pcs = new Map(), eye = eyesOf(g);
  const A = SKULL.has(id) ? execFileSync('magick', [path.join(dir, 'color.png'), '-alpha', 'extract', '-depth', '8', 'gray:-'], { maxBuffer: 1 << 26 }) : null;
  for (let i = 0; i < g.tris.length; i += 3) {
    if (g.reg[g.tris[i]] !== HAIR) continue;
    const r = root(g.tris[i]);
    let c = pcs.get(r);
    if (!c) pcs.set(r, (c = { t: 0, clear: 0, lo: [9, 9, 9], hi: [-9, -9, -9] }));
    c.t++;
    for (let k = 0; k < 9; k++) { const x = g.pos[g.tris[i + Math.floor(k / 3)] * 3 + (k % 3)]; c.lo[k % 3] = Math.min(c.lo[k % 3], x); c.hi[k % 3] = Math.max(c.hi[k % 3], x); }
    if (A) { let u = 0, v = 0; for (let k = 0; k < 3; k++) { u += g.uv[g.tris[i + k] * 2] / 3; v += g.uv[g.tris[i + k] * 2 + 1] / 3; } if (A[Math.floor(v * 1024) * 1024 + Math.floor(u * 1024)] < 128) c.clear++; }
  }
  const most = Math.max(0, ...[...pcs.values()].map((c) => c.t)), gone = new Set();
  for (const [r, c] of pcs) {
    if (c.t === most || Math.hypot(c.hi[0] - c.lo[0], c.hi[1] - c.lo[1], c.hi[2] - c.lo[2]) < 0.03) continue; // the head; beads and earrings
    if (A && !c.clear && c.hi[1] > eye[1] + 0.1) continue;
    gone.add(r);
  }
  const keep = [], was = g.tris.length / 3, P = g.pos;
  for (let i = 0; i < g.tris.length; i += 3) {
    const t = [g.tris[i], g.tris[i + 1], g.tris[i + 2]];
    if (gone.has(root(t[0]))) continue;
    if (id === 's_f1' && g.reg[t[0]] === 6 && t.every((v) => P[v * 3 + 2] < -0.05 && P[v * 3 + 1] > eye[1] - 0.27)) continue; // its tail, filed under buttons
    if (LOCKS.has(id) && g.reg[t[0]] === HAIR && t.some((v) => { const x = P[v * 3], y = P[v * 3 + 1] - eye[1], z = P[v * 3 + 2]; const ax = Math.hypot(x, z - (eye[2] - 0.075)); return y < -0.02 && z < eye[2] - 0.03 && (ax > (y < -0.06 ? 0.068 : 0.088)); })) continue;
    keep.push(...t);
  }
  g.tris = new Uint32Array(keep);
  return was - keep.length / 3;
}

/** Close the holes in the back of the head (where a ponytail or a bun was joined on). */
function mend(g, skull) {
  const eye = eyesOf(g), P = g.pos, id = new Map(), w = new Int32Array(g.reg.length);
  for (let i = 0; i < w.length; i++) { const k = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map((q) => Math.round(q * 20000)).join(); if (!id.has(k)) id.set(k, i); w[i] = id.get(k); }
  const edge = new Map();
  for (let i = 0; i < g.tris.length; i += 3) {
    if (g.reg[g.tris[i]] !== HAIR) continue;
    for (let k = 0; k < 3; k++) { const a = w[g.tris[i + k]], b = w[g.tris[i + ((k + 1) % 3)]]; if (a === b) continue; const q = `${b},${a}`; if (edge.has(q)) edge.delete(q); else edge.set(`${a},${b}`, [a, b]); }
  }
  const next = new Map();
  for (const [a, b] of edge.values()) next.set(a, b);
  let holes = 0;
  const seen = new Set(), add = { pos: [], nrm: [], uv: [], weights: [], joints: [], reg: [], tris: [] }, n0 = g.reg.length;
  for (const s of next.keys()) {
    if (seen.has(s)) continue;
    const loop = [];
    for (let a = s; a !== undefined && !seen.has(a); a = next.get(a)) { seen.add(a); loop.push(a); }
    if (loop.length < 3) continue;
    const c = [0, 0, 0];
    for (const a of loop) for (let k = 0; k < 3; k++) c[k] += P[a * 3 + k] / loop.length;
    const far = Math.max(...loop.map((a) => Math.hypot(P[a * 3] - c[0], P[a * 3 + 1] - c[1], P[a * 3 + 2] - c[2])));
    if (c[2] > eye[2] - 0.05 || c[1] < eye[1] - 0.13 || far > 0.14 || far < 0.004) continue;
    if (Math.hypot(...middle(eye).map((x, k) => c[k] - x)) < 0.055 || loop.some((a) => P[a * 3 + 2] > eye[2] - 0.045)) continue; // round the middle of the head: not a hole in its back
    holes++;
    const o = middle(eye), one = loop[0];
    const vert = (p) => { const q = [p[0] - o[0], p[1] - o[1], p[2] - o[2]], l = Math.hypot(...q); add.pos.push(...p); add.nrm.push(q[0] / l, q[1] / l, q[2] / l); add.uv.push(g.uv[one * 2], g.uv[one * 2 + 1]); for (let k = 0; k < 4; k++) { add.weights.push(g.weights[one * 4 + k]); add.joints.push(g.joints[one * 4 + k]); } add.reg.push(HAIR); return n0 + add.reg.length - 1; };
    // rings towards the middle, pushed out to the radius of the rim
    const R = loop.reduce((q, a) => q + Math.hypot(P[a * 3] - o[0], P[a * 3 + 1] - o[1], P[a * 3 + 2] - o[2]), 0) / loop.length;
    const dome = (a, t) => { const p = [0, 1, 2].map((k) => P[a * 3 + k] * (1 - t) + c[k] * t), q = p.map((x, k) => x - o[k]), l = Math.hypot(...q), r = (skull && skull(q.map((x) => x / l))) || l + (R - l) * Math.min(1, t * 1.6); return q.map((x, k) => o[k] + (x / l) * r); };
    let ring = loop.map((a) => vert([P[a * 3], P[a * 3 + 1], P[a * 3 + 2]]));
    for (const t of [0.35, 0.7]) { const r2 = loop.map((a) => vert(dome(a, t))); ring.forEach((a, i) => { const j = (i + 1) % ring.length; add.tris.push(ring[j], a, r2[i], ring[j], r2[i], r2[j]); }); ring = r2; }
    const mid = vert(dome(loop[0], 1));
    ring.forEach((a, i) => add.tris.push(ring[(i + 1) % ring.length], a, mid));
  }
  if (holes) extend(g, add);
  return holes;
}

const PACK = 8, RIBBON = 9, CARD = 10;
/** head, jaw, and the arms from the elbow on (see rig.ts): straps never lie on them */
const LIMB = (j) => j === 5 || j === 6 || j === 9 || j === 10 || j === 13 || j === 14 || j > 22;

/** Nearest hit of a ray with triangles T (corner positions), or null: distance, triangle, weights of its corners. */
function first(T, o, d, max) {
  let best = max, at = -1, bu = 0, bv = 0;
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], e1x = T[i + 3] - ax, e1y = T[i + 4] - ay, e1z = T[i + 5] - az, e2x = T[i + 6] - ax, e2y = T[i + 7] - ay, e2z = T[i + 8] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-13) continue;
    const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) / det;
    if (u < -1e-3 || u > 1.001) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < -1e-3 || u + v > 1.001) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 0 && t < best) { best = t; at = i / 9; bu = u; bv = v; }
  }
  return at < 0 ? null : { t: best, tri: at, w: [1 - bu - bv, bu, bv] };
}

function refit(g, coarse, spine, neck) {
  const P = g.pos, root = pieces(g, false), by = new Map(), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const T = [], id = [];
  for (let i = 0; i < g.tris.length; i += 3) {
    const t = [g.tris[i], g.tris[i + 1], g.tris[i + 2]], r = g.reg[t[0]];
    if (r >= PACK) { const k = root(t[0]); if (!by.has(k)) by.set(k, { reg: r, v: new Set() }); for (const v of t) by.get(k).v.add(v); continue; }
    if (![0, 1, 3, 6].includes(r)) continue;
    if (t.some((v) => { let w = 0; for (let k = 0; k < 4; k++) if (LIMB(g.joints[v * 4 + k])) w += g.weights[v * 4 + k]; return w > 0.5; })) continue;
    id.push(t); for (const v of t) T.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  }
  const body = new Float64Array(T), gone = new Set(), add = { pos: [], nrm: [], uv: [], weights: [], joints: [], reg: [], tris: [] };
  /** weights of the cloth at a hit */
  const skin = (h) => { const m = new Map(); id[h.tri].forEach((v, c) => { for (let k = 0; k < 4; k++) { const w = g.weights[v * 4 + k] * h.w[c]; if (w > 0) m.set(g.joints[v * 4 + k], (m.get(g.joints[v * 4 + k]) ?? 0) + w); } }); const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((q, x) => q + x[1], 0); while (l.length < 4) l.push([0, 0]); return l.map(([j, w]) => [j, w / s]); };
  let sections = 0;
  for (const pc of by.values()) {
    const v = [...pc.v].sort((a, b) => a - b), n = v.length;
    // a band made by accessory.py: rows of four, one after the other
    if (pc.reg === CARD || n > 120 || n % 4 || v[n - 1] - v[0] !== n - 1) continue;
    const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], mid = (a, b) => a.map((x, k) => (x + b[k]) / 2), rows = [];
    for (let i = 0; i < n; i += 4) { const a = at(v[i]), b = at(v[i + 3]), c = mid(a, b), e = mid(at(v[i + 1]), at(v[i + 2])); rows.push({ c, s: unit(b.map((x, k) => x - a[k])), n: unit(e.map((x, k) => x - c[k])), v: g.uv[v[i] * 2 + 1] }); }
    const band = pc.reg === RIBBON, half = band ? 0.0065 : 0.023, thick = band ? 0.0018 : 0.0055,  step = (band ? 0.012 : 0.015) * coarse, u0 = g.uv[v[0] * 2], u1 = g.uv[v[3] * 2];
    // ---- the line, closer together
    const line = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(rows.length - 1, i + 2)], len = Math.hypot(...c.c.map((x, k) => x - b.c[k])), m = Math.max(1, Math.round(len / step));
      for (let q = 0; q < m; q++) { const t = q / m, cr = (k) => 0.5 * (2 * b.c[k] + (c.c[k] - a.c[k]) * t + (2 * a.c[k] - 5 * b.c[k] + 4 * c.c[k] - d.c[k]) * t * t + (3 * b.c[k] - a.c[k] - 3 * c.c[k] + d.c[k]) * t ** 3); line.push({ c: [cr(0), cr(1), cr(2)], s: unit(b.s.map((x, k) => x + (c.s[k] - x) * t)), n: unit(b.n.map((x, k) => x + (c.n[k] - x) * t)), v: b.v + (c.v - b.v) * t }); }
    }
    line.push(rows[rows.length - 1]);
    // ---- how high the cloth stands under each of its columns, and the band pulled taut over that
    const cols = band ? [-1, 1] : [-1, 0, 1], N = line.length;
    // seen from close by round the neck, so that hoods and collars stay over the band; from further off on the chest, whose folds are deep
    const from = (l) => (band && l.c[2] < neck + 0.055 ? 0.009 : 0.030);
    const H = cols.map((k) => line.map((l) => { const reach = from(l), o = l.c.map((x, q) => x + l.s[q] * half * k + l.n[q] * reach), h = first(body, o, l.n.map((x) => -x), reach * 2); return h && { up: reach - h.t, h }; }));
    const up = H.map((col) => { let a = col.map((x) => x?.up ?? null); a = a.map((x, i) => { if (x !== null) return x; for (let q = 1; q < N; q++) { const y = a[i - q] ?? a[i + q]; if (y !== undefined && y !== null) return y; } return 0; }); const most = a.map((_, i) => Math.max(a[Math.max(0, i - 1)], a[i], a[Math.min(N - 1, i + 1)])); return most.map((x, i) => Math.max(a[i], (most[Math.max(0, i - 1)] + 2 * x + most[Math.min(N - 1, i + 1)]) / 4)); });
    if (H.flat().filter(Boolean).length < N) continue; // not on the body: left as it is
    for (const x of pc.v) gone.add(x);
    const base = g.reg.length + add.reg.length, C = cols.length + 2;
    line.forEach((l, i) => {
      const ends = i === 0 || i === N - 1; // tucked into the pack, or behind the card
      for (let k = 0; k < C; k++) {
        const c = Math.min(cols.length - 1, Math.max(0, k - 1)), skirt = k === 0 || k === C - 1, h = H[c][i] ?? H[cols.length >> 1][i], edge = cols[c] * half * (skirt ? 1.04 : 1);
        const lift = ends && !band ? 0 : up[c][i] + (skirt ? -0.006 : 0.0012 + thick * (cols[c] ? 0.86 : 1));
        // at the top it leaves the back and goes into the pack, which stands a little off it
        const last = l.c[1] > spine + 0.1 ? Math.min(i, N - 1 - i) : 9, into = band ? 0 : [0.034, 0.022, 0.010, 0.003][last] ?? 0;
        for (let q = 0; q < 3; q++) add.pos.push(l.c[q] + l.s[q] * edge + l.n[q] * lift - (q === 2 ? into : 0));
        add.nrm.push(...unit(l.n.map((x, q) => x * (skirt ? 0.35 : 1) + l.s[q] * cols[c] * (skirt ? 1 : 0.28))));
        add.uv.push(u0 + (u1 - u0) * (0.5 + 0.5 * cols[c] * (skirt ? 1 : 0.9)), l.v);
        add.reg.push(pc.reg);
        let w = h ? skin(h.h) : null;
        const hold = band ? 0 : Math.max(0, 1 - Math.min(i, N - 1 - i) * step / 0.09); // towards its ends the strap goes with the pack
        if (w && hold) {
          const t = Math.min(1, Math.max(0, (l.c[1] - spine) / 0.25)), m = new Map(w.map(([j, q]) => [j, 0]));
          for (const [j, q] of w) m.set(j, m.get(j) + q * (1 - hold));
          m.set(3, (m.get(3) ?? 0) + hold * (0.55 + 0.45 * t)); m.set(2, (m.get(2) ?? 0) + hold * (0.45 - 0.45 * t));
          const top = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, q) => a + q[1], 0);
          while (top.length < 4) top.push([0, 0]);
          w = top.map(([j, q]) => [j, q / sum]);
        }
        const near = v[Math.min(rows.length - 1, Math.round((i / (N - 1)) * (rows.length - 1))) * 4];
        for (let q = 0; q < 4; q++) { add.joints.push(w ? w[q][0] : g.joints[near * 4 + q]); add.weights.push(w ? w[q][1] : g.weights[near * 4 + q]); }
      }
      if (i) for (let k = 0; k < C - 1; k++) { const a = base + (i - 1) * C + k, b = a + 1, c = a + C, d = c + 1; add.tris.push(a, b, c, b, d, c); }
    });
    // the way round that faces out
    const i0 = add.tris.length - (N - 1) * (C - 1) * 6, q = (i) => add.pos.slice((i - g.reg.length) * 3, (i - g.reg.length) * 3 + 3), m = i0 + Math.floor((N - 1) / 2) * (C - 1) * 6 + 6, [a, b, c] = [q(add.tris[m]), q(add.tris[m + 1]), q(add.tris[m + 2])], f = cross(b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])), nn = line[Math.floor((N - 1) / 2)].n;
    if (f[0] * nn[0] + f[1] * nn[1] + f[2] * nn[2] < 0) for (let i = i0; i < add.tris.length; i += 3) [add.tris[i], add.tris[i + 1]] = [add.tris[i + 1], add.tris[i]];
    sections += N;
  }
  // ---- the card: clear of the cloth behind it
  for (const pc of by.values()) {
    if (pc.reg !== CARD) continue;
    const v = [...pc.v], ys = v.map((i) => P[i * 3 + 1]), lo = Math.min(...ys), hi = Math.max(...ys), front = (y) => { let z = -9; for (const x of [-0.03, -0.015, 0, 0.015, 0.03]) { const h = first(body, [x, y, 0.40], [0, 0, -1], 0.6); if (h) z = Math.max(z, 0.40 - h.t); } return z; };
    const F = [0, 0.25, 0.5, 0.75, 1].map((t) => front(lo + (hi - lo) * t)), plane = (t) => F[0] + (F[4] - F[0]) * t, over = Math.max(...F.map((z, i) => z - plane(i / 4)));
    const back = by.size && v.every((i) => g.nrm[i * 3 + 2] < 0);
    for (const i of v) P[i * 3 + 2] = plane((P[i * 3 + 1] - lo) / (hi - lo)) + over + (back ? 0.0025 : 0.0055);
  }
  g.tris = g.tris.filter((_, i) => !gone.has(g.tris[i - (i % 3)]));
  if (add.reg.length) extend(g, add);
  return sections;
}

/**
 * How much of the light round every point of the clothes and arms is kept off by what lies close: g.occ, two bytes a point (0 = open):
 * the body itself (hood, collar, hems, belt), and bag and straps (counted by the game when a bag is worn).
 */
function occlude(g) {
  const P = g.pos, n = g.reg.length, out = (g.occ = new Uint8Array(n * 2)), R = 0.13, RAYS = 56, seen = new Map();
  const tri = (keep) => { const T = [], C = []; for (let i = 0; i < g.tris.length; i += 3) { if (!keep(g.reg[g.tris[i]])) continue; const c = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) { const x = P[g.tris[i + k] * 3 + q]; T.push(x); c[q] += x / 3; } let r = 0; for (let k = 0; k < 3; k++) r = Math.max(r, Math.hypot(...c.map((x, q) => x - P[g.tris[i + k] * 3 + q]))); C.push(...c, r); } return { T: new Float64Array(T), C: new Float64Array(C) }; };
  const own = tri((r) => r < 7), bag = tri((r) => r === PACK);
  const flat = []; for (let i = 0; i < n; i++) if (g.reg[i] === PACK) flat.push(i);
  // directions round +Z, more of them where the light counts more
  const dirs = Array.from({ length: RAYS }, (_, i) => { const u = (i + 0.5) / RAYS, r = Math.sqrt(u), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]; });
  const shut = (S, o, t, b, m) => {
    const near = [];
    for (let i = 0; i < S.C.length; i += 4) { const dx = S.C[i] - o[0], dy = S.C[i + 1] - o[1], dz = S.C[i + 2] - o[2], l = R + S.C[i + 3]; if (dx * dx + dy * dy + dz * dz < l * l) for (let k = 0; k < 9; k++) near.push(S.T[(i / 4) * 9 + k]); }
    if (!near.length) return 0;
    const T = new Float64Array(near);
    let s = 0;
    for (const d of dirs) { const h = first(T, o, [0, 1, 2].map((q) => t[q] * d[0] + b[q] * d[1] + m[q] * d[2]), R); if (h) s += 1 - (h.t / R) ** 2; }
    return s / RAYS;
  };
  for (let i = 0; i < n; i++) {
    const r = g.reg[i];
    if (r === HAIR || r === 5 || r > 6) continue;
    const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], m = [g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]], k = [...p, ...m].map((x) => Math.round(x * 2000)).join();
    if (!seen.has(k)) {
      const a = Math.abs(m[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], l = (v) => { const q = Math.hypot(...v) || 1; return v.map((x) => x / q); };
      const t = l([a[1] * m[2] - a[2] * m[1], a[2] * m[0] - a[0] * m[2], a[0] * m[1] - a[1] * m[0]]), b = [m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]], o = p.map((x, q) => x + m[q] * 0.004);
      // a strap is too flat to keep much light off: what counts is how near it lies
      let near = 1;
      for (const j of flat) { const dx = P[j * 3] - p[0], dy = P[j * 3 + 1] - p[1], dz = P[j * 3 + 2] - p[2]; near = Math.min(near, dx * dx + dy * dy + dz * dz); }
      seen.set(k, [shut(own, o, t, b, m), Math.max(shut(bag, o, t, b, m), 0.85 * Math.max(0, 1 - Math.sqrt(near) / 0.040))]);
    }
    const [x, y] = seen.get(k);
    out[i * 2] = Math.round(Math.min(1, x) * 255); out[i * 2 + 1] = Math.round(Math.min(1, y) * 255);
  }
}

/** The crown of this one's cap was filed under hair: everything above the line from the brim to the back of the ears is cap, but for what lies in the face's piece of the atlas. */
function cap(id, g) {
  if (id !== 's_m3') return;
  const eye = eyesOf(g), [a, b, c, d] = JSON.parse(readFileSync(path.join(import.meta.dirname, 'facemap.json'), 'utf8'))[id];
  const face = (i) => { const x = g.uv[i * 2] * a + b, y = g.uv[i * 2 + 1] * c + d; return x > -0.05 && x < 1.05 && y > -0.05 && y < 1.05; };
  for (let i = 0; i < g.reg.length; i++) if (g.reg[i] === HAIR && !face(i) && g.pos[i * 3 + 1] - eye[1] > 0.047 - 0.38 * (eye[2] + 0.045 - g.pos[i * 3 + 2])) g.reg[i] = 4;
}

export function finish(id, g, meta, dir) {
  cap(id, g);
  const gone = shave(id, g, meta, dir), pressed = PRESS.has(id) ? press(id, g, dir) : null, holes = WHOLE.has(id) ? 0 : mend(g, pressed?.skull), filled = fill(id, g, dir), was = g.tris.length / 3, laid = refit(g, meta.kind === 'survivor' ? 1 : 1.9, meta.bind[2][1], meta.bind[4][2]);
  g.more = Math.max(0, g.tris.length / 3 - was); // on top of the budget of the body
  occlude(g);
  return `${gone} tris of hair gone, ${holes} holes closed${pressed ? `, ${pressed.moved} points pressed to the skull` : ''}${filled ? `, ${filled} tris filled in` : ''}${laid ? `, straps laid anew (${laid} sections)` : ''}`;
}
