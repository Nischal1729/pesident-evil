/**
 * Leaf atlas of the garden plants (src/world/vegetation/garden/atlas.ts), painted from nothing: every leaf is a formula for its
 * outline, veins, colour and relief, drawn at about 1400 px per metre of plant. No photographs, no outside sources.
 *
 *   node tools/trees/garden_leaves.mjs          (needs ImageMagick's `magick` only to write webp)
 *
 *   public/textures/foliage/garden.webp     2048² RGBA   colour, cut-out
 *   public/textures/foliage/garden_n.webp   1024² RGB    relief (tangent space)
 *
 * The cells are listed in CELLS below and must match atlas.ts. In every cell a leaf or twig grows from the middle of the lower
 * edge straight up.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..'), OUT = path.join(ROOT, 'public/textures/foliage');
const N = 2048;
/** [x, y, w, h] in pixels from the top left. Read out of the game's own list, so the two cannot drift apart. */
const CELLS = (() => {
  const s = readFileSync(path.join(ROOT, 'src/world/vegetation/garden/atlas.ts'), 'utf8'), out = {};
  for (const m of s.matchAll(/^\s*(\w+): \[(\d+), (\d+), (\d+), (\d+)\],/gm)) out[m[1]] = m.slice(2, 6).map(Number);
  return out;
})();

// ------------------------------------------------------------------------------------------------ numbers
let seed = 1;
const srand = (s) => { seed = (s * 2654435761) >>> 0 || 1; };
const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + (b - a) * rnd();
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (x) => x - Math.floor(x);
const h2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(h2(i, j), h2(i + 1, j), a), mix(h2(i, j + 1), h2(i + 1, j + 1), a), b); };
const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vn(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
/** sRGB hex → linear */
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const C = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));

// ------------------------------------------------------------------------------------------------ canvas: linear colour, cover, relief
const col = new Float32Array(N * N * 3), cov = new Float32Array(N * N), nx = new Float32Array(N * N), ny = new Float32Array(N * N);

/**
 * One leaf into `cell`: foot at (x, y) px from the cell's lower left corner, `dir` radians from upright (clockwise), length L, half
 * width W. `bend` sideways bow as a share of L, `l`/`r` how much of each half is seen (a leaf turned away shows a narrow half), `tilt`
 * relief of the whole leaf, `shade` how much it darkens what lies under it. `look(s, t)` gives colour; `hgt(s, t)` relief in px.
 */
function leaf(cell, x, y, dir, L, W, o) {
  const [cx, cy, cw, ch] = CELLS[cell], sn = Math.sin(dir), cs = Math.cos(dir), bend = o.bend ?? 0, l = o.l ?? 1, r = o.r ?? 1, tl = o.tilt ?? [0, 0], shade = o.shade ?? 0;
  const pad = 14, S = 6, ends = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * L, b = bend * L * (i / 8) ** 2; ends.push([x + sn * a + cs * b, y + cs * a - sn * b]); }
  const x0 = Math.max(0, Math.floor(Math.min(...ends.map((e) => e[0])) - W - pad)), x1 = Math.min(cw - 1, Math.ceil(Math.max(...ends.map((e) => e[0])) + W + pad)), y0 = Math.max(0, Math.floor(Math.min(...ends.map((e) => e[1])) - W - pad)), y1 = Math.min(ch - 1, Math.ceil(Math.max(...ends.map((e) => e[1])) + W + pad));
  const at = (px, py) => { const dx = px - x, dy = py - y, a = dx * sn + dy * cs, s = a / L, c = dx * cs - dy * sn - bend * L * s * Math.abs(s); return [s, c]; };
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const [s, c] = at(px + 0.5, py + 0.5), side = c < 0 ? l : r;
    const w = s <= 0 || s >= 1 ? 0 : o.profile(s, Math.sign(c)) * W * side, i = (cy + ch - 1 - py) * N + cx + px;
    // distance inside the outline, in px (good enough near it)
    const e = Math.min(w - Math.abs(c), s * L + 1, (1 - s) * L + 1);
    if (shade && e < 1) { const d = sm(-S, 1, e + 2); if (d > 0 && cov[i] > 0) { const k = 1 - shade * d * 0.55; col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k; } }
    let a = clamp(e + 0.5); if (a <= 0 || w < 0.2) continue;
    const t = c / w; if (o.cut) { a *= o.cut(s, t, c); if (a <= 0.003) continue; }
    const k = o.look(s, t, c), H = o.hgt ?? (() => 0), h0 = H(s, t, c), q = 1.2, [s1, c1] = [s + q / L, c], sid = w || 1;
    const ds = (H(s1, c1 / sid, c1) - h0) / q, dc = (H(s, (c + q) / sid, c + q) - h0) / q; // slopes along and across
    const gx = ds * sn + dc * cs, gy = ds * cs - dc * sn;
    for (let j = 0; j < 3; j++) col[i * 3 + j] = mix(col[i * 3 + j], k[j], a);
    nx[i] = mix(nx[i], clamp(-gx + tl[0], -0.9, 0.9), a); ny[i] = mix(ny[i], clamp(-gy + tl[1], -0.9, 0.9), a); cov[i] = a + cov[i] * (1 - a);
  }
}
/** A thin round stem or hair from a to b (px in the cell), width wa → wb. */
function stem(cell, a, b, wa, wb, c0, c1 = c0, op = 1, bend = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, W = Math.max(wa, wb) / 2;
  leaf(cell, a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]), L, W, { bend, profile: (s) => mix(wa, wb, s) / 2 / W, look: (s, t) => mix3(c0, c1, s).map((v) => v * (1 - 0.35 * Math.abs(t))), hgt: (s, t) => Math.sqrt(Math.max(0, 1 - t * t)) * mix(wa, wb, s) * 0.5, cut: () => op });
}

// ------------------------------------------------------------------------------------------------ outlines and surfaces
const ovate = (wide = 0.38, sharp = 1) => (s) => (s < wide ? Math.sin((s / wide) * Math.PI / 2) ** 0.75 : Math.cos(((s - wide) / (1 - wide)) * Math.PI / 2) ** sharp);
const lance = (s) => Math.sin(Math.PI * s ** 0.72) ** 0.9;
const strapOut = (s) => Math.min(1, 0.62 + s * 1.1) * sm(1.0, 0.72, s) ** 0.6;
const heart = (s) => (s < 0.3 ? Math.sqrt(Math.max(0, 1 - (1 - s / 0.3) ** 2)) : Math.cos(((s - 0.3) / 0.7) * Math.PI / 2) ** 0.85);

/** Leaf with a midrib and side veins that run up and out (ixora, duranta, champa, peace lily …). */
function pinnate(o) {
  const n = o.veins ?? 8, sl = o.slope ?? 0.32, ph = rnd() * 9, c0 = o.c, c1 = o.young ?? c0, rib = o.rib ?? mix3(c0, [0.5, 0.55, 0.25], 0.35), blotch = o.blotch ?? 0.25;
  const q = (s, t) => (s - Math.abs(t) * sl * (1 - 0.35 * s)) * n + (t < 0 ? 0.5 : 0);
  const vein = (s, t) => { const f = Math.abs(fract(q(s, t)) - 0.5) * 2; return sm(0.72, 1, f) * sm(1.02, 0.55, Math.abs(t)); };
  return {
    look: (s, t, c) => {
      const v = vein(s, t), m = sm(1.5 + 0.02 * n, 0.3, Math.abs(c) * (1 + s)), nz = fbm(s * 5 + ph, t * 2.2 + ph), ed = sm(0.82, 1, Math.abs(t));
      let k = mix3(c0, c1, sm(0.2, 1, s) * 0.5 + (nz - 0.5) * 0.5); k = k.map((u) => u * (1 + blotch * (nz - 0.5) * 2)); k = mix3(k, rib, v * (o.veinCol ?? 0.28)); k = mix3(k, rib, m * 0.85);
      if (o.rim) k = mix3(k, o.rim, ed * (o.rimK ?? 0.5)); if (o.spoil) k = mix3(k, C('#6b5a2c'), sm(0.72, 0.86, fbm(s * 7 + ph * 2, t * 2 + 3)) * o.spoil); return k.map((u) => u * (t < 0 ? 0.94 : 1.04));
    },
    hgt: (s, t, c) => { const v = vein(s, t), a = Math.abs(c); return (o.fold ?? 0.3) * a - v * (o.emboss ?? 1.0) + Math.sin(Math.abs(fract(q(s, t)) - 0) * Math.PI) * (o.puff ?? 0.9) * sm(0, 0.25, Math.abs(t)) + (fbm(s * 9 + ph, t * 3) - 0.5) * 2 - sm(2.2, 0, a) * 0.8; },
  };
}
/** Leaf with veins along its length (ginger, strap leaves, blades, cordyline). */
function parallel(o) {
  const n = o.veins ?? 7, ph = rnd() * 9, c0 = o.c, c1 = o.young ?? c0;
  return {
    look: (s, t, c) => {
      const f = Math.abs(fract(t * n + ph) - 0.5) * 2, nz = fbm(s * 9 + ph, t * 1.4 + ph), ln = vn(s * 2.5 + ph, t * n * 2.3);
      let k = mix3(c0, c1, sm(0, 1, s) * 0.45 + (nz - 0.5) * 0.5); k = k.map((u) => u * (0.9 + 0.2 * ln)); k = mix3(k, k.map((u) => u * 1.35), sm(0.75, 1, f) * 0.35);
      if (o.stripe) k = mix3(k, o.stripe, sm(0.52, 0.66, o.stripeAt(s, t, ph)) * 0.9); if (o.rim) k = mix3(k, o.rim, sm(o.rimAt ?? 0.8, (o.rimAt ?? 0.8) + 0.12, Math.abs(t)));
      const m = sm(2.2, 0.2, Math.abs(c)); if (o.rib !== undefined) k = mix3(k, o.rib, m * 0.7 * (1 - s * 0.6)); if (o.tip) k = mix3(k, o.tip, sm(0.9, 1, s + (nz - 0.5) * 0.12)); return k.map((u) => u * (t < 0 ? 0.93 : 1.05));
    },
    hgt: (s, t, c) => (o.fold ?? 0.35) * Math.abs(c) + Math.sin(t * n * Math.PI * 2) * 0.28 + (fbm(s * 8 + ph, t * 2) - 0.5) * 1.6,
  };
}

const put = (cell, x, y, dir, L, W, surf, o = {}) => leaf(cell, x, y, dir, L, W, { ...surf, ...o });

/**
 * A twig that fills a cell: a forked stem with small leaves in pairs, painted from the back to the front; the ones at the back are
 * darker. `leafOf(age)` gives the surface of a leaf (age 0 = tip, young).
 */
function twig(cell, o) {
  const [, , w, h] = CELLS[cell], list = [], stems = [], bark = o.bark ?? C('#5a5238');
  const arm = (x, y, dir, L, wd, bow, n, lv) => {
    let a = dir, px = x, py = y; const seg = 14, pts = [[x, y]];
    for (let i = 1; i <= seg; i++) { a += bow / seg + R(-0.05, 0.05); px += (Math.sin(a) * L) / seg; py += (Math.cos(a) * L) / seg; pts.push([px, py, a]); }
    for (let i = 1; i <= seg; i++) stems.push([pts[i - 1], pts[i], wd * (1 - ((i - 1) / seg) * 0.7), wd * (1 - (i / seg) * 0.7)]);
    for (let k = 0; k < n; k++) {
      const f = (o.bare ?? 0.16) + (1 - (o.bare ?? 0.16)) * ((k + 0.5) / n), i = Math.min(seg, Math.max(1, Math.round(f * seg))), p = pts[i], age = 1 - f;
      for (const e of o.single ? [k % 2 ? 1 : -1] : [-1, 1]) {
        const big = (o.size * (0.72 + 0.5 * Math.sin(Math.PI * Math.min(1, age * 1.25 + 0.18)))) * R(0.82, 1.16);
        list.push({ x: p[0], y: p[1], d: p[2] + e * (o.angle ?? 0.95) * R(0.72, 1.25) * (0.55 + 0.45 * age), L: big, age, z: rnd() + (1 - age) * 0.35 });
      }
    }
    const end = pts[seg]; for (const e of [-0.35, 0.05, 0.4]) list.push({ x: end[0], y: end[1], d: end[2] + e + R(-0.15, 0.15), L: o.size * R(0.62, 0.9), age: 0, z: 1.2 + rnd() * 0.3 });
    if (lv > 0) for (const f of o.forks) { const i = Math.round(f * seg), e = (o.flip = -(o.flip ?? 1)); arm(pts[i][0], pts[i][1], pts[i][2] + e * R(0.45, 0.85), L * (1 - f) * R(0.85, 1.1) + h * 0.1, wd * 0.6, -e * R(0.1, 0.4), Math.max(3, Math.round(n * (1 - f) * 1.15)), lv - 1); }
  };
  arm(w / 2, 0, R(-0.06, 0.06), h * (o.reach ?? 0.76), o.wood ?? 6, R(-0.2, 0.2), o.n, o.level ?? 1);
  // what would stick out of the cell is turned inwards, then shortened, then left out
  const fits = (p) => { const W = p.L * (o.ratio ?? 0.24), e = [p.x + Math.sin(p.d) * (p.L + 3), p.y + Math.cos(p.d) * (p.L + 3)], m = [p.x + Math.sin(p.d) * p.L * 0.45, p.y + Math.cos(p.d) * p.L * 0.45]; return e[0] > 4 && e[0] < w - 4 && e[1] > 2 && e[1] < h - 4 && m[0] > W + 3 && m[0] < w - W - 3 && m[1] < h - W - 3; };
  for (const p of list) for (let k = 0; k < 14 && !fits(p); k++) { const want = Math.atan2(w / 2 - p.x, h * 0.45 - p.y); p.d += Math.atan2(Math.sin(want - p.d), Math.cos(want - p.d)) * 0.16; p.L *= 0.965; }
  for (let i = list.length - 1; i >= 0; i--) if (!fits(list[i])) list.splice(i, 1);
  list.sort((a, b) => a.z - b.z);
  const back = list.filter((p) => p.z < 0.45), front = list.filter((p) => p.z >= 0.45);
  const draw = (p) => {
    const turn = rnd(), nar = turn < 0.3 ? R(0.3, 0.6) : 1, dim = mix(0.34, 1.04, sm(0.1, 1.1, p.z)) * R(0.72, 1.2), s = o.leafOf(p.age);
    put(cell, p.x + Math.sin(p.d) * 3, p.y + Math.cos(p.d) * 3, p.d, p.L, p.L * (o.ratio ?? 0.24), { ...s, look: (a, b, c) => s.look(a, b, c).map((v) => v * dim) }, { profile: o.profile ?? ovate(0.4, 0.9), l: turn < 0.15 ? nar : 1, r: turn >= 0.15 && turn < 0.3 ? nar : 1, bend: R(-0.14, 0.14), tilt: [Math.sin(p.d) * -0.1 + R(-0.32, 0.32), R(-0.3, 0.26)], shade: 1.15 });
  };
  back.forEach(draw); for (const [a, b, w0, w1] of stems) stem(cell, a, b, w0, w1, bark, mix3(bark, C('#7c8a45'), 0.5)); front.forEach(draw);
}

// ------------------------------------------------------------------------------------------------ the plants
const G = { // measured from the walks of 2025/26, sunlit but without the sky's gloss
  deep: C('#33512a'), mid: C('#456832'), fresh: C('#6a8c3a'), lime: C('#9db04a'), gold: C('#b9b544'), straw: C('#b6a263'),
};
function big() {
  // canna / heliconia: pale thick midrib, fine side veins nearly across, edge slightly burnt; the second one torn by the wind
  for (const [cell, sd, torn] of [['paddleA', 11, 0], ['paddleB', 12, 1]]) {
    srand(sd); const [, , w, h] = CELLS[cell], ph = rnd() * 9, rips = []; for (let i = 0; i < (torn ? 9 : 2); i++) rips.push([R(0.2, 0.92), rnd() < 0.5 ? -1 : 1, R(0.18, 0.75), R(0.003, 0.014)]);
    const q = (s, t) => s - Math.abs(t) * 0.13 + Math.abs(t) ** 2 * 0.035, L = h - 14;
    leaf(cell, w / 2, 4, 0, L, w / 2 - 8, {
      bend: torn ? 0.02 : -0.015, profile: (s) => Math.max(0.05, Math.sin(Math.PI * clamp((s - 0.05) / 0.95) ** 0.8) ** 0.62) * sm(1, 0.985, s) * (1 + 0.02 * Math.sin(s * 47 + ph) + 0.015 * Math.sin(s * 90)),
      cut: (s, t) => { let a = 1; for (const [at, e, deep, wd] of rips) if (Math.sign(t) === e) { const d = Math.abs(q(s, t) - at - 0.006 * Math.sin(t * 14)), g = wd * sm(1 - deep, 1, Math.abs(t)) * 1.6; if (Math.abs(t) > 1 - deep) a = Math.min(a, clamp((d - g) * L + 0.5)); } return a; },
      look: (s, t, c) => {
        const v = q(s, t), fine = vn(v * 210, t * 1.5), wide = Math.abs(fract(v * 26) - 0.5) * 2, nz = fbm(s * 7 + ph, t * 2 + 2), m = sm(5.2 * (1 - 0.7 * s) + 1, 1.2, Math.abs(c));
        let k = mix3(C('#35592a'), C('#587e32'), 0.3 + (nz - 0.5) * 1.1 + 0.25 * s); k = k.map((u) => u * (0.8 + 0.4 * fine)); k = mix3(k, C('#87a552'), sm(0.72, 1, wide) * 0.34); k = mix3(k, C('#b3c07a'), m);
        k = mix3(k, C('#84662f'), sm(0.955, 1, Math.abs(t) + (nz - 0.5) * 0.06) * (torn ? 0.95 : 0.6)); if (torn) k = mix3(k, C('#a78845'), sm(0.9, 1, s + (nz - 0.5) * 0.2)); return k.map((u) => u * (t < 0 ? 0.95 : 1.04));
      },
      hgt: (s, t, c) => { const v = q(s, t); return Math.sin(v * 26 * Math.PI * 2) * 1.0 + vn(v * 210, 3) * 0.7 + 0.22 * Math.abs(c) + sm(7, 0, Math.abs(c)) * 3 + (fbm(s * 5, t * 2 + 8) - 0.5) * 6; },
    });
  }
  // ginger of the plaza's planters: lance leaves, yellow-green with paler streaks
  srand(21); put('gingerA', 64, 2, 0, 700, 54, parallel({ c: C('#5f8632'), young: C('#8fa83c'), veins: 9, rib: C('#c3cf80'), fold: 0.28, stripe: C('#c9c872'), stripeAt: (s, t, p) => fbm(s * 2.2 + p, t * 7) * sm(0.05, 0.5, Math.abs(t)) + 0.06, tip: C('#8a7136') }), { profile: lance, bend: 0.02 });
  srand(22); put('gingerB', 64, 2, 0, 700, 56, parallel({ c: C('#7f9a37'), young: C('#aab648'), veins: 9, rib: C('#d2d68e'), fold: 0.3, stripe: C('#d8cf7c'), stripeAt: (s, t, p) => fbm(s * 1.6 + p, t * 6) * sm(0.2, 0.9, Math.abs(t)) + 0.1, tip: C('#9a8040') }), { profile: lance, bend: -0.025 });
  // cordyline: wine red, nearly black at the foot, pink edge
  srand(23); put('cordyline', 64, 2, 0, 700, 50, parallel({ c: C('#4a2330'), young: C('#7a2f45'), veins: 8, rib: C('#8c4257'), fold: 0.34, rim: C('#9c3f5c'), rimAt: 0.84, tip: C('#5d3a33') }), { profile: lance, bend: 0.02 });
  // dumb cane: dark oval leaf, cream between the veins
  srand(31); { const p = pinnate({ c: C('#3d6530'), young: C('#4d7637'), veins: 15, slope: 0.3, fold: 0.16, puff: 1.6, emboss: 1.3, veinCol: 0.12, rib: C('#a9bd78') }), look = (s, t, c) => { const v = (s - Math.abs(t) * 0.3 * (1 - 0.35 * s)) * 15 + (t < 0 ? 0.5 : 0), f = 1 - Math.abs(fract(v) - 0.5) * 2, sp = fbm(v * 1.3, Math.abs(t) * 5 + (t < 0 ? 20 : 0)) * 0.9 + 0.35 * f - Math.abs(Math.abs(t) - 0.38) * 0.75; return mix3(p.look(s, t, c), C('#bcc88c'), sm(0.4, 0.72, sp) * sm(0.03, 0.12, s) * sm(0.99, 0.84, s) * 0.72); }; leaf('dumbcane', 144, 2, 0, 634, 134, { ...p, look, profile: ovate(0.42, 0.72), bend: 0.015 }); }
  // peace lily and the like: plain, glossy, dark; a second one with a silver centre (aglaonema)
  srand(32); put('lily', 112, 2, 0, 506, 92, pinnate({ c: G.deep, young: G.mid, veins: 15, slope: 0.34, fold: 0.22, puff: 1.5, veinCol: 0.16, rib: C('#6f8c4a'), blotch: 0.2 }), { profile: ovate(0.4, 0.95), bend: -0.02 });
  srand(33); { const p = pinnate({ c: C('#35562d'), young: C('#44672f'), veins: 12, slope: 0.34, fold: 0.2, puff: 1.2, veinCol: 0.1, rib: C('#9db27d') }), look = (s, t, c) => { const v = (s - Math.abs(t) * 0.34) * 12, sp = fbm(v * 1.1 + 4, t * 3) * 0.6 + 0.62 * (1 - Math.abs(t)) + 0.12 * Math.sin(v * 6.28); return mix3(p.look(s, t, c), C('#a3b595'), sm(0.55, 0.78, sp) * 0.8 * sm(0.02, 0.1, s)); }; leaf('aglaonema', 112, 2, 0, 506, 84, { ...p, look, profile: ovate(0.38, 1.05), bend: 0.02 }); }
  // climber: heart-shaped
  srand(34); put('heart', 128, 30, 0, 340, 116, pinnate({ c: C('#3b5f2b'), young: C('#547a33'), veins: 7, slope: 0.5, fold: 0.18, puff: 2.2, rib: C('#8ba45a'), veinCol: 0.3 }), { profile: heart, bend: 0.03 }); stem('heart', [128, 0], [128, 34], 5, 5, C('#6f8244'));
  // strap leaves: spider lily, and the striped ones of the pots
  srand(41); put('strap', 48, 0, 0, 1020, 40, parallel({ c: C('#4f7a30'), young: C('#6f9738'), veins: 8, fold: 0.42, rib: C('#87a557'), tip: C('#8f8444') }), { profile: strapOut, bend: 0.008 });
  srand(42); put('strapStripe', 48, 0, 0, 1020, 38, parallel({ c: C('#5c8340'), young: C('#6f9448'), veins: 7, fold: 0.4, rim: C('#d5d6a8'), rimAt: 0.56, tip: C('#a08a58') }), { profile: strapOut, bend: -0.006 });
  srand(43); put('dead', 48, 2, 0, 314, 36, parallel({ c: C('#7b5f3a'), young: C('#a0824f'), veins: 7, fold: 0.5, rib: C('#5d452a') }), { profile: lance, bend: 0.1 });
}
function grasses() {
  const blade = (cell, x, dir, L, w, bow, c0, c1, tip) => leaf(cell, x, 0, dir, L, w / 2, { bend: bow, shade: 0.45, profile: (s) => Math.min(1, 0.75 + s) * (1 - s) ** 0.55, look: (s, t) => { const k = mix3(mix3(c0, c1, sm(0.05, 0.55, s)), tip, sm(0.6, 1, s)); return k.map((u) => u * (1 - 0.25 * Math.abs(t) + 0.12 * (t > 0 ? 1 : -1))); }, hgt: (s, t, c) => 0.5 * Math.abs(c), tilt: [R(-0.3, 0.3), 0] });
  // a few single blades side by side (close plants)
  srand(51); { const [, , w, h] = CELLS.blades; for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9; blade('blades', 10 + f * (w - 20), R(-0.012, 0.012) + (f - 0.5) * 0.03, h * R(0.72, 0.985), R(7, 11), R(-0.03, 0.03), C('#56682f'), C('#7b8b4a'), rnd() < 0.35 ? C('#b5a06c') : C('#a1a364')); } }
  // a sheaf of fine blades (plants further off)
  srand(52); { const [, , w, h] = CELLS.sheaf; for (let i = 0; i < 74; i++) { const e = R(-1, 1), d = R(0.5, 1); blade('sheaf', w / 2 + e * w * 0.17, e * 0.145 * R(0.4, 1.1), h * (0.985 - 0.22 * Math.abs(e)) * R(0.66, 1), R(5, 8.5), e * R(-0.02, 0.06), C('#485828').map((v) => v * d), C('#7b8b4a').map((v) => v * d), (rnd() < 0.35 ? C('#b5a06c') : C('#a1a364')).map((v) => v * (0.4 + 0.6 * d))); } }
  // flower heads: soft bottle brushes, pale rose-straw, denser at the core
  for (const [cell, sd, a, b] of [['plumeA', 53, C('#c9ae92'), C('#e6d8bd')], ['plumeB', 54, C('#b48f7f'), C('#dcc6ab')]]) {
    srand(sd); const [, , w, h] = CELLS[cell], Y = (s) => 6 + s * (h - 26), X = (s) => w / 2 + Math.sin(s * 2.2) * w * 0.05, body = (s) => Math.sin(Math.PI * clamp(s) ** 0.62) ** 0.62;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < (pass ? 620 : 900); i++) { const s = rnd() ** 0.9 * 0.97, e = R(-1, 1), L = w * (pass ? R(0.24, 0.5) : R(0.1, 0.24)) * body(s) * (0.4 + 0.6 * Math.abs(e)), d = e * (0.95 - 0.35 * s), k = mix3(a, b, rnd()).map((v) => v * (pass ? 1 : 0.72)); stem(cell, [X(s) + e * 3, Y(s)], [X(s) + e * 3 + Math.sin(d) * L, Y(s) + Math.cos(d) * L], pass ? 2.1 : 3, pass ? 1.1 : 1.6, k, mix3(k, b, 0.6), pass ? 0.8 : 0.95); }
  }
  // umbrella grass from above is made of strap leaves; its brown flowers in the middle:
  srand(55); { const [, , w, h] = CELLS.umbel; for (let i = 0; i < 46; i++) { const a = R(-1.25, 1.25), L = h * R(0.35, 0.9) * (1 - 0.25 * Math.abs(a)), e = [w / 2 + Math.sin(a) * L * 0.55, Math.cos(a) * L]; stem('umbel', [w / 2, 0], e, 1.6, 1.3, C('#7c8a42'), C('#8d7a3e')); for (let k = 0; k < 7; k++) { const b = a + R(-1.1, 1.1); stem('umbel', e, [e[0] + Math.sin(b) * R(7, 15), e[1] + Math.cos(b) * R(7, 15)], 4, 2, C('#8a6a3c'), C('#b49a62')); } } }
}
function fronds() {
  // palm / cycad frond: a rib and narrow leaflets in a V, painted from the tip back
  srand(61); { const [, , w, h] = CELLS.frond, n = 44; for (let i = n; i >= 0; i--) for (const e of [-1, 1]) { const f = 0.06 + (0.93 * (i + (e > 0 ? 0.4 : 0))) / n, L = w * 0.56 * Math.sin(Math.PI * clamp(0.16 + f * 0.8)) ** 0.7 * R(0.92, 1.05), d = e * mix(1.18, 0.24, f ** 1.5) * R(0.94, 1.06); put('frond', w / 2, f * (h - 90), d, L, 9.5 * (1 - 0.35 * f), parallel({ c: C('#426a2c'), young: C('#7f9a3c'), veins: 3, fold: 0.5, rib: C('#8fa85a'), tip: C('#9c8a4c') }), { profile: lance, bend: -e * R(0.05, 0.16), shade: 0.6, tilt: [e * -0.25, R(-0.2, 0.2)] }); } stem('frond', [w / 2, 0], [w / 2, h - 70], 9, 2.5, C('#8c9a4a'), C('#8aa048')); }
  // areca: broader, yellower leaflets, hanging
  srand(62); { const [, , w, h] = CELLS.areca, n = 30; for (let i = n; i >= 0; i--) for (const e of [-1, 1]) { const f = 0.1 + (0.88 * (i + (e > 0 ? 0.5 : 0))) / n, L = w * 0.6 * Math.sin(Math.PI * clamp(0.2 + f * 0.74)) ** 0.6 * R(0.9, 1.06), d = e * mix(1.0, 0.16, f ** 1.3) * R(0.92, 1.08); put('areca', w / 2, f * (h - 110), d, L, 11 * (1 - 0.3 * f), parallel({ c: C('#5d8433'), young: C('#97ab45'), veins: 3, fold: 0.5, rib: C('#a9b560'), tip: C('#a88f50') }), { profile: lance, bend: e * R(-0.02, 0.1), shade: 0.6, tilt: [e * -0.25, R(-0.2, 0.2)] }); } stem('areca', [w / 2, 0], [w / 2, h - 90], 10, 3, C('#b3a64c'), C('#9aa84a')); }
  // sword fern: short rounded leaflets in two close rows
  srand(63); { const [, , w, h] = CELLS.fern, n = 62; for (let i = n; i >= 0; i--) for (const e of [-1, 1]) { const f = 0.03 + (0.95 * (i + (e > 0 ? 0.5 : 0))) / n, L = (w / 2 - 6) * Math.min(1, f * 5 + 0.35) * (1 - f) ** 0.42 * R(0.9, 1.06), d = e * mix(1.45, 1.0, f) * R(0.96, 1.04); put('fern', w / 2, f * (h - 30), d, L, 7.6 * (1 - 0.3 * f), pinnate({ c: C('#48722f'), young: C('#86a33f'), veins: 7, fold: 0.25, puff: 0.7, emboss: 0.5 }), { profile: (s) => Math.min(1, 0.85 + s * 0.4) * (1 - s ** 3) ** 0.7 * (1 + 0.07 * Math.sin(s * 42)), bend: -e * R(0.03, 0.1), shade: 0.55, tilt: [e * -0.15, R(-0.15, 0.15)] }); } stem('fern', [w / 2, 0], [w / 2, h - 24], 6, 2, C('#6b6a34'), C('#8f9a4a')); }
}
function twigs() {
  const P = (c, young, o = {}) => () => pinnate({ c: mix3(c, c.map((v) => v * 1.25), rnd()), young, veins: 6, fold: 0.34, puff: 0.9, ...o });
  // hedge and shrub leaves, 4–6 cm: two dark glossy ones (murraya, ixora), a lighter feathery one (firebush), golden duranta, purple iresine
  srand(71); twig('twigDark', { n: 10, size: 58, ratio: 0.27, forks: [0.2, 0.34, 0.5, 0.64], leafOf: (a) => (a < 0.25 && rnd() < 0.3 ? P(G.fresh, G.fresh) : P(G.deep, G.mid, { spoil: rnd() < 0.15 ? 0.8 : 0 }))() });
  srand(72); twig('twigMid', { n: 9, size: 64, ratio: 0.23, forks: [0.2, 0.34, 0.5, 0.64], leafOf: (a) => (a < 0.2 ? P(G.fresh, G.lime) : P(G.mid, G.fresh))() });
  srand(73); twig('twigFire', { n: 11, size: 66, ratio: 0.17, forks: [0.18, 0.32, 0.46, 0.6], angle: 0.8, bark: C('#6e5a36'), leafOf: (a) => (a < 0.35 ? P(C('#7c9a3a'), C('#a5b04a')) : P(C('#4f7631'), C('#759238'), { spoil: rnd() < 0.1 ? 0.6 : 0 }))() });
  srand(74); twig('twigGold', { n: 11, size: 48, ratio: 0.28, forks: [0.2, 0.33, 0.46, 0.6, 0.72], leafOf: (a) => (a > 0.55 ? P(C('#7d9436'), C('#a3ac3f')) : P(C('#a9ae3c'), C('#cdc553')))() });
  srand(75); twig('twigPurple', { n: 9, size: 72, ratio: 0.22, forks: [0.2, 0.35, 0.5, 0.64], bark: C('#5c2b3c'), leafOf: (a) => (a < 0.22 ? P(C('#4f2a3f'), C('#653449'), { rib: C('#8a4a64') }) : P(C('#2f1b29'), C('#462438'), { rib: C('#6d3b54'), blotch: 0.35 }))() });
  // creeper: larger heart leaves on a hanging stem (drawn upright, hung by the plant)
  srand(76); twig('twigVine', { n: 7, size: 72, ratio: 0.42, forks: [0.24, 0.42, 0.6], single: true, profile: heart, angle: 1.15, wood: 4, bark: C('#67713a'), leafOf: (a) => (a < 0.3 ? P(G.fresh, G.lime, { veins: 5, slope: 0.5 }) : P(C('#3b5f2b'), C('#547a33'), { veins: 5, slope: 0.5 }))() });
}
function flowers() {
  // firebush / ixora: a loose head of narrow red tubes with open tips
  srand(81); { const [, , w, h] = CELLS.red, L = []; for (let i = 0; i < 46; i++) L.push([R(-1, 1), R(0.45, 1), rnd()]); L.sort((a, b) => a[2] - b[2]); for (const [e, k, z] of L) { const d = e * 1.5, l = h * 0.8 * k * (1 - 0.18 * Math.abs(e)), x = w / 2 + Math.sin(d) * l * 0.55, y = 16 + Math.cos(d) * l * 0.9 + 20 * Math.abs(e), c = mix3(C('#a81a12'), C('#e0442a'), rnd()).map((v) => v * mix(0.6, 1.05, z)); stem('red', [w / 2, 4], [x, y], 2.5, 4.5, C('#7a3424'), c); for (let p = 0; p < 5; p++) { const a = p * 1.257 + e; put('red', x, y, a, R(17, 23), 6.5, { look: (s, t) => c.map((v) => v * (1.15 - 0.4 * s) * (1 - 0.2 * Math.abs(t))), hgt: (s, t, q) => 0.5 * Math.abs(q) }, { profile: ovate(0.5, 0.8), shade: 0.6, tilt: [R(-0.3, 0.3), R(-0.3, 0.3)] }); } } }
  // peace lily: one white sheath round a cream spike
  srand(82); put('spathe', 64, 70, 0, 180, 46, pinnate({ c: C('#dfe2d0'), young: C('#f0efe2'), veins: 9, slope: 0.5, fold: 0.5, rib: C('#c9d3ac'), veinCol: 0.2, blotch: 0.08 }), { profile: ovate(0.4, 0.95), bend: 0.05 }); stem('spathe', [64, 0], [64, 80], 6, 6, C('#7c9a52')); stem('spathe', [64, 76], [60, 168], 11, 8, C('#d8cf96'), C('#e6dfae'));
  // single small leaves for the shrubs seen close: glossy dark, mid, young, golden duranta, purple iresine, red-edged
  const small = (cell, sd, o, prof = ovate(0.42, 0.85), W = 29) => { srand(sd); put(cell, 32, 14, 0, 238, W, pinnate({ veins: 7, slope: 0.3, fold: 0.5, puff: 1.5, emboss: 1.3, ...o }), { profile: prof, bend: 0.012 }); stem(cell, [32, 0], [32, 20], 5, 5, o.rib); };
  small('leafDark', 91, { c: C('#33522b'), young: C('#42652f'), rib: C('#7f9a58'), veinCol: 0.22 }); small('leafMid', 92, { c: C('#4b7231'), young: C('#62893a'), rib: C('#9ab468') }); small('leafLime', 93, { c: C('#73953b'), young: C('#93ac46'), rib: C('#bccb7c') });
  small('leafGold', 94, { c: C('#a3a93b'), young: C('#c8c14e'), rib: C('#d6d484'), blotch: 0.3 }); small('leafPurple', 95, { c: C('#3b2132'), young: C('#56293f'), rib: C('#8a4462'), veinCol: 0.34, blotch: 0.35 }); small('leafRed', 96, { c: C('#5d3a2c'), young: C('#8f4230'), rib: C('#b0705a'), rim: C('#4d6a30'), rimK: 0.4 });
  // canna / heliconia: orange flower standing on its stalk
  srand(83); { const [, , w, h] = CELLS.orange; stem('orange', [w / 2, 0], [w / 2, h * 0.62], 7, 5, C('#6b8a3c'), C('#8a6a34')); for (let i = 0; i < 12; i++) { const f = i / 11, d = (i % 2 ? 1 : -1) * mix(1.05, 0.12, f) * R(0.8, 1.15), y = h * (0.34 + 0.34 * f), c = mix3(C('#d8480f'), C('#f39a25'), rnd()); put('orange', w / 2, y, d, h * R(0.24, 0.34), 17, { look: (s, t) => c.map((v, j) => v * (1.05 - 0.25 * Math.abs(t)) * (j === 1 ? 0.8 + 0.5 * s : 1)), hgt: (s, t, q) => 0.5 * Math.abs(q) + Math.sin(t * 9) * 1.2 }, { profile: ovate(0.5, 1), bend: -Math.sign(d) * 0.12, shade: 0.7, tilt: [R(-0.25, 0.25), R(-0.2, 0.2)] }); } }
  // wood and cane for stems: rings and bark, tiles up and down
  srand(84); { const [cx, cy, w, h] = CELLS.cane; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (cy + y) * N + cx + x, t = (x + 0.5) / w * 2 - 1, r = y / h * 5, ring = sm(0.9, 1, Math.abs(fract(r) - 0.5) * 2), nz = vn(x * 0.16, y * 0.03) * 0.6 + vn(x * 0.4, y * 0.12) * 0.4, k = mix3(C('#7d8450'), C('#99895f'), nz); for (let j = 0; j < 3; j++) col[i * 3 + j] = k[j] * (0.8 + 0.4 * nz) * (1 - ring * 0.45); cov[i] = 1; nx[i] = t * 0.5; ny[i] = ring * 0.3; } }
}

// ------------------------------------------------------------------------------------------------ write
/** Colour and relief run on under the cut-out edge, so no dark or flat rim shows in the smaller mip levels. */
function bleed(src, ch) {
  const pyr = [{ n: N, c: src, a: cov }];
  const wts = Float32Array.from(cov, (v) => (v > 0.6 ? v : v * 0.02)); pyr[0].a = wts; const c0 = new Float32Array(N * N * ch); for (let i = 0; i < N * N; i++) for (let j = 0; j < ch; j++) c0[i * ch + j] = src[i * ch + j] * wts[i]; pyr[0].c = c0;
  while (pyr.at(-1).n > 4) { const p = pyr.at(-1), n = p.n / 2, c = new Float32Array(n * n * ch), a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (y * 2 + v) * p.n + x * 2 + u; a[y * n + x] += p.a[k]; for (let j = 0; j < ch; j++) c[(y * n + x) * ch + j] += p.c[k * ch + j]; } pyr.push({ n, c, a }); }
  const out = new Float32Array(N * N * ch);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (cov[i] > 0.6) { for (let j = 0; j < ch; j++) out[i * ch + j] = src[i * ch + j]; continue; } for (let l = 1; l < pyr.length; l++) { const p = pyr[l], k = (y >> l) * p.n + (x >> l); if (p.a[k] > 0.35) { for (let j = 0; j < ch; j++) out[i * ch + j] = p.c[k * ch + j] / p.a[k]; break; } } }
  return out;
}
const t0 = Date.now();
big(); grasses(); fronds(); twigs(); flowers();
const rgb = bleed(col, 3), rel = new Float32Array(N * N * 2); for (let i = 0; i < N * N; i++) { rel[i * 2] = nx[i]; rel[i * 2 + 1] = ny[i]; }
const nn = bleed(rel, 2), A = new Uint8Array(N * N * 4), M = N / 2, B = new Uint8Array(M * M * 3);
for (let i = 0; i < N * N; i++) { for (let j = 0; j < 3; j++) A[i * 4 + j] = Math.round(clamp(srgb(rgb[i * 3 + j])) * 255); A[i * 4 + 3] = Math.round(clamp(cov[i]) * 255); }
for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { let a = 0, b = 0; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (y * 2 + v) * N + x * 2 + u; a += nn[k * 2] / 4; b += nn[k * 2 + 1] / 4; } const l = Math.hypot(a, b, 1), i = (y * M + x) * 3; B[i] = Math.round((a / l * 0.5 + 0.5) * 255); B[i + 1] = Math.round((b / l * 0.5 + 0.5) * 255); B[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255); }
const tmp = mkdtempSync(path.join(tmpdir(), 'garden-'));
writeFileSync(path.join(tmp, 'a.rgba'), A); writeFileSync(path.join(tmp, 'b.rgb'), B);
execFileSync('magick', ['-size', `${N}x${N}`, '-depth', '8', `rgba:${path.join(tmp, 'a.rgba')}`, '-quality', '88', '-define', 'webp:alpha-quality=92', '-define', 'webp:exact=true', '-define', 'webp:method=6', path.join(OUT, 'garden.webp')]);
execFileSync('magick', ['-size', `${M}x${M}`, '-depth', '8', `rgb:${path.join(tmp, 'b.rgb')}`, '-quality', '86', '-define', 'webp:method=6', path.join(OUT, 'garden_n.webp')]);
if (process.argv[2]) execFileSync('magick', ['-size', `${N}x${N}`, '-depth', '8', `rgba:${path.join(tmp, 'a.rgba')}`, '-background', 'gray50', '-flatten', process.argv[2]]);
rmSync(tmp, { recursive: true });
console.log(`garden leaves painted in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
