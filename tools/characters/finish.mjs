/**
 * Step 2b (node, called by pack.mjs): the last changes to a built body's geometry.
 *
 * - `shave`: the avatars' own hair (sculpted tufts, loose cards, the old grown cap) goes and the holes it covered are closed. The game
 *   grows hair on the bare scalp (src/render/chars/hair.ts).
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

export function finish(id, g, meta, dir) {
  const gone = shave(id, g, meta, dir), pressed = PRESS.has(id) ? press(id, g, dir) : null, holes = WHOLE.has(id) ? 0 : mend(g, pressed?.skull), filled = fill(id, g, dir);
  return `${gone} tris of hair gone, ${holes} holes closed${pressed ? `, ${pressed.moved} points pressed to the skull` : ''}${filled ? `, ${filled} tris filled in` : ''}`;
}
