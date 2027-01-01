import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import type { DetailKey, WorldKit } from '../kit';
import { hash2 } from '../geom';
import { worldUniforms } from '../materials';
import { quadOut } from './undercroft';
import type { GroupKit } from './util';

/**
 * The two sculptures on the stairs of the admission hall (tour 7:03–7:08 by day, mrdbe_SmHn 18:42–18:50 from close by): the tree that
 * grows out of a globe of gold letters, and the elephant of crumpled chrome that sits on the seat steps with its trunk in the air.
 */
type P3 = [number, number, number];
const col = (h: string) => new THREE.Color(h), mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ------------------------------------------------------------------------------------------------ round shapes out of a distance function
/** Skin of the body f < 0 inside lo … hi, in cells of `h`; `at` puts a point of the body into the world. f must not grow faster than distance. */
function skin(B: GeoBuffer, f: (x: number, y: number, z: number) => number, lo: P3, hi: P3, h: number, at: (x: number, y: number, z: number) => P3, c: THREE.Color): void {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k), S = 4;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) { // (blocks far from the skin are not looked at closely)
    const d = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = Math.abs(d) > S * h * 1.1 + 0.08;
    for (let c2 = k; c2 < Math.min(nz, k + S); c2++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) V[id(a, b, c2)] = far ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const vert = new Int32Array(nx * ny * nz).fill(-1), P: P3[] = [], N: P3[] = [], ids: number[] = [], e = 0.008, o = at(0, 0, 0);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, sx = 0, sy = 0, sz = 0;
    const edge = (a: number, b: number, c2: number, d: number, e2: number, g: number) => { const u = V[id(i + a, j + b, k + c2)], v = V[id(i + d, j + e2, k + g)]; if (u < 0 === v < 0) return; const t = u / (u - v); m++; sx += a + (d - a) * t; sy += b + (e2 - b) * t; sz += c2 + (g - c2) * t; };
    for (const a of [0, 1]) for (const b of [0, 1]) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    if (!m) continue;
    const x = lo[0] + (i + sx / m) * h, y = lo[1] + (j + sy / m) * h, z = lo[2] + (k + sz / m) * h;
    const q: P3 = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...q) || 1, w = at(q[0] / l, q[1] / l, q[2] / l), p = at(x, y, z), nn: P3 = [w[0] - o[0], w[1] - o[1], w[2] - o[2]];
    vert[id(i, j, k)] = P.length; P.push(p); N.push(nn); ids.push(B.vert(...p, ...nn, 0, 0, c));
  }
  const quad = (a: number, b: number, c2: number, d: number) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; const m = [a, b, c2, d]; quadOut(B, m.map((v) => ids[v]), m.map((v) => P[v]), [0, 1, 2].map((t) => m.reduce((s, v) => s + N[v][t], 0)) as P3); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0;
    if (s !== V[id(i + 1, j, k)] < 0) quad(vert[id(i, j, k)], vert[id(i, j - 1, k)], vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)]);
    if (s !== V[id(i, j + 1, k)] < 0) quad(vert[id(i, j, k)], vert[id(i - 1, j, k)], vert[id(i - 1, j, k - 1)], vert[id(i, j, k - 1)]);
    if (s !== V[id(i, j, k + 1)] < 0) quad(vert[id(i, j, k)], vert[id(i - 1, j, k)], vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)]);
  }
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** A limb: round parts of changing thickness strung along points [x, y, z, radius]. */
const limb = (L: readonly (readonly number[])[]) => (x: number, y: number, z: number): number => {
  let d = 9;
  for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = Math.min(1, Math.max(0, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz))); d = smin(d, Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - mix(a[3], b[3], t), 0.03); }
  return d;
};
const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => (x: number, y: number, z: number): number => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c); return k < 1e-4 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / Math.hypot(a / rx, b / ry, c / rz); };
/** How deep (x, y, z) lies in its dent: 1 in the middle, 0 half a cell away; the dents lie at random, a cell is 1 wide. */
function dent(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (let c = k - 1; c <= k + 1; c++) { const s = a * 1.31 + c * 17.7, t = b * 2.17 - c * 5.3, u = a + 0.15 + 0.7 * hash2(s, t) - x, v = b + 0.15 + 0.7 * hash2(s + 40, t) - y, w = c + 0.15 + 0.7 * hash2(s, t + 40) - z; m = Math.min(m, u * u + v * v + w * w); }
  return 1 - m;
}
/** Sheet metal beaten over a form: shallow dents that meet in creases. */
const beaten = (x: number, y: number, z: number, a: number, s: number) => a * (dent(x * s + 3.3, y * s, z * s) + 0.22 * dent(x * s * 2.3, y * s * 2.3 + 7.1, z * s * 2.3) - 0.6);

// ------------------------------------------------------------------------------------------------ chrome
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return mix(mix(hash2(i, j), hash2(i + 1, j), s), mix(hash2(i, j + 1), hash2(i + 1, j + 1), s), t); };
/** Chrome mirrors the hall it stands in: a small picture of that hall (dark slats with lines of light, red wall in the north, white parapets, grey steps), painted here. */
function hallMap(): THREE.DataTexture {
  const W = 512, H = 256, D = new Uint16Array(W * H * 4), F = THREE.DataUtils.toHalfFloat, d = new THREE.Vector3();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const th = ((j + 0.5) / H - 0.5) * Math.PI, ph = ((i + 0.5) / W - 0.5) * 2 * Math.PI; d.set(Math.cos(th) * Math.cos(ph), Math.sin(th), Math.cos(th) * Math.sin(ph)); // (three: u = atan(z, x) / 2π + ½)
    let r = 0.1, g = 0.1, b = 0.095; const t = [3.6 / Math.max(d.y, 1e-3), (d.z < 0 ? 4.5 : 9) / Math.max(Math.abs(d.z), 1e-3), 4.8 / Math.max(Math.abs(d.x), 1e-3), 0.9 / Math.max(-d.y, 1e-3)], m = Math.min(...t), x = d.x * m, y = d.y * m, z = d.z * m;
    const near = Math.max(0, 1 - m / 14), wave = 0.75 + 0.5 * noise(x * 0.9 + z, y * 1.3);
    if (m === t[0]) { const lamp = Math.abs(((((x + 1.2) % 2.97) + 2.97) % 2.97) - 1.48) < 0.06 && Math.abs(z) < 6 && Math.abs(x) < 4.6, q = (0.02 + 0.05 * near) * wave; [r, g, b] = lamp ? [9, 8.7, 8] : [q * 1.25, q * 0.95, q * 0.75]; }
    else { const up = Math.min(1, Math.max(0, (y + 0.9) / 4)), q = (m === t[3] ? 0.1 * wave * (1 - 0.6 * near) : m === t[2] ? (y > 2.2 ? 0.05 : 0.07 + 0.5 * up * up) * wave : d.z < 0 ? (Math.abs(x) < 2.9 ? 0.2 : 0.1 + 0.25 * up) * wave : y > 0.4 && y < 1.5 ? 0.03 : y <= 0.4 ? 0.12 * wave : 0.015); [r, g, b] = m === t[1] && d.z < 0 && Math.abs(x) < 2.9 && y > 0.6 ? [q * 1.5, q * 0.17, q * 0.1] : [q, q * 0.975, q * 0.92]; }
    const o = (j * W + i) * 4; D[o] = F(r); D[o + 1] = F(g); D[o + 2] = F(b); D[o + 3] = F(1);
  }
  const T = new THREE.DataTexture(D, W, H, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping); T.colorSpace = THREE.LinearSRGBColorSpace; T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true; return T;
}
/** Bright metal that shows the lit hall, and next to nothing when the mains are off. */
function shiny(m: THREE.MeshStandardMaterial, key: string): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (shader) => { shader.uniforms.uPow = worldUniforms.uPower; shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uPow;\nvoid main() {').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= 0.06 + 0.94 * uPow; iblIrradiance *= 0.1 + 0.9 * uPow;'); };
  m.customProgramCacheKey = () => key; return m;
}
const CHROME = 'gjbChrome' as DetailKey, LETTERS = 'gjbLetters' as DetailKey, GILT = 'gjbGilt' as DetailKey;
/** Sheet of letters cut out of brass, to be wrapped round the globe (rows of the same height, letters drawn wider towards the poles). */
function letterMap(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 768; const g = c.getContext('2d')!, L = 'ABCDEFGHJKLMNPQRSTUVWXYZ&?2345689', rows = 14; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let j = 0; j < rows; j++) { const y = ((j + 0.5) / rows) * 768, s = Math.max(0.16, Math.cos(((j + 0.5) / rows - 0.5) * Math.PI)), n = Math.round(30 * s); for (let i = 0; i < n; i++) { const h = hash2(i * 3.1 + j, j * 7.7); for (const o of i ? [0] : [0, 1536]) { g.save(); g.translate(((i + 0.5 * (j % 2)) / n) * 1536 + o, y); g.scale(1 / s, 1); g.rotate((h - 0.5) * 4.4); g.font = `700 ${68 + 16 * hash2(j, i)}px Arial, Helvetica, sans-serif`; g.fillText(L[Math.floor(hash2(i, j * 1.9) * L.length)], 0, 0); g.restore(); } } }
  for (const [y, h] of [[0, 20], [748, 20]]) g.fillRect(0, y, 1536, h);
  const T = new THREE.CanvasTexture(c); T.wrapS = THREE.RepeatWrapping; T.anisotropy = 8; return T;
}
function materials(kit: WorldKit): void {
  if (kit.mats.has(CHROME)) return;
  const env = hallMap();
  kit.mats.set(CHROME, shiny(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.1, envMap: env }), 'gjb_chrome'));
  kit.mats.set(GILT, shiny(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.36, envMap: env }), 'gjb_gilt'));
  kit.mats.set(LETTERS, shiny(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.3, envMap: env, alphaMap: letterMap(), alphaTest: 0.5, side: THREE.DoubleSide }), 'gjb_letters'));
}

/** Elephant of chrome at (x, y, z), y = the tread it sits on, its face towards (fx, fz); `tread(z)`: height of the steps in front of it, where the little one plays. */
export function chromeElephant(kit: WorldKit, g: GroupKit, x: number, y: number, z: number, fx: number, fz: number, tread: (z: number) => number): { calf: P3 } {
  materials(kit); const B = g.b(CHROME), C = col('#d9dde0'), at = (bx: number, by: number, bz: number) => (r: number, u: number, f: number): P3 => [bx - fz * r + fx * f, by + u, bz + fx * r + fz * f];
  const body = [egg(0, 0.56, -0.06, 0.64, 0.62, 0.62), egg(0, 1.12, 0, 0.45, 0.46, 0.42)], head = [egg(0, 1.68, 0.16, 0.33, 0.33, 0.36), egg(0, 1.84, 0.02, 0.27, 0.2, 0.22)], ears = [-1, 1].map((s) => { const e = egg(0, 0, 0, 0.3, 0.27, 0.05), ca = Math.cos(s * 0.75), sa = Math.sin(s * 0.75); return (r: number, u: number, f: number) => { const a = r - s * 0.48, b = f + 0.02; return e(a * ca - b * sa, u - 1.66 + Math.abs(a) * 0.15, a * sa + b * ca); }; });
  const trunk = limb([[0, 1.58, 0.4, 0.17], [0, 1.5, 0.62, 0.145], [0.02, 1.6, 0.84, 0.125], [0.03, 1.86, 0.97, 0.11], [0.03, 2.14, 0.95, 0.098], [0.02, 2.36, 0.83, 0.088], [0, 2.47, 0.65, 0.08], [0, 2.46, 0.5, 0.092]]);
  const legs = [limb([[-0.3, 1.08, 0.2, 0.2], [-0.36, 0.94, 0.62, 0.16], [-0.38, 1.0, 0.92, 0.14], [-0.38, 1.16, 1.16, 0.17]]), limb([[0.32, 1.0, 0.22, 0.19], [0.38, 0.7, 0.58, 0.15], [0.36, 0.52, 0.86, 0.15]]), ...[-1, 1].map((s) => limb([[s * 0.34, 0.34, 0.2, 0.28], [s * 0.42, 0.34, 0.6, 0.2], [s * 0.42, 0.02, 0.76, 0.17], [s * 0.42, -0.3, 0.84, 0.19]]))];
  const big = (r: number, u: number, f: number) => { let d = smin(body[0](r, u, f), body[1](r, u, f), 0.22); let k = smin(head[0](r, u, f), head[1](r, u, f), 0.12); k = smin(k, trunk(r, u, f), 0.09); d = smin(d, k, 0.1); for (const e of ears) d = smin(d, e(r, u, f), 0.04); for (const l of legs) d = smin(d, l(r, u, f), 0.07); return d > 0.2 || d < -0.25 ? d : d + beaten(r, u, f, 0.06, 3.4); };
  skin(B, big, [-0.95, -0.55, -0.85], [0.95, 2.65, 1.45], 0.045, at(x, y, z), C);
  // the tail: a thin tube lying on the step
  const T = at(x, y, z), tail: P3[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12; tail.push(T(-0.25 - 0.75 * Math.sin(t * 2.4), 0.3 - 0.26 * Math.min(1, t * 2), -0.55 + 1.1 * t)); } tube(B, tail, 0.028, 0.02, C, 6);
  // the little one, on its back legs against the big one's knee
  const cx = x + fx * 1.28 - fz * -0.1, cz = z + fz * 1.28 + fx * -0.1, cy = tread(cz), toe = (r: number, f: number) => tread(cz + fx * r + fz * f) - cy;
  const calf = [egg(0, 0.46, 0, 0.17, 0.19, 0.27), egg(0, 0.66, -0.26, 0.13, 0.13, 0.14)], cl = [limb([[0, 0.66, -0.34, 0.065], [0, 0.74, -0.46, 0.05], [0.02, 0.9, -0.47, 0.042], [0.02, 0.98, -0.38, 0.036]]), ...[-1, 1].flatMap((s) => [limb([[s * 0.1, 0.42, -0.16, 0.075], [s * 0.13, 0.3, -0.34, 0.055], [s * 0.13, 0.36, -0.46, 0.055]]), limb([[s * 0.1, 0.38, 0.14, 0.085], [s * 0.12, 0.2, 0.2, 0.06], [s * 0.12, 0.03 + Math.min(0, toe(0, 0.22)), 0.22, 0.06]])]), limb([[0, 0.5, 0.26, 0.022], [0, 0.34, 0.36, 0.018]])], cear = [-1, 1].map((s) => egg(s * 0.16, 0.68, -0.2, 0.1, 0.11, 0.03));
  skin(B, (r, u, f) => { let d = smin(calf[0](r, u, f), calf[1](r, u, f), 0.1); for (const l of [...cl, ...cear]) d = smin(d, l(r, u, f), 0.03); return d > 0.1 || d < -0.1 ? d : d + beaten(r, u, f, 0.022, 9); }, [-0.3, -0.5, -0.62], [0.3, 1.1, 0.46], 0.027, at(cx, cy, cz), C);
  return { calf: [cx, cy, cz] };
}

// ------------------------------------------------------------------------------------------------ tree
/** Round tube through the points, thinning from r0 to r1. */
export function tube(M: GeoBuffer, pts: P3[], r0: number, r1: number, c: THREE.Color, n = 5): void {
  let s: P3 = [0, 0, 1], prev = -1; const P = pts.length - 1;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(P, i + 1)], t: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t) || 1; for (const k of [0, 1, 2]) t[k] /= l;
    let d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; if (Math.abs(d) > 0.97) { s = [1, 0, 0]; d = t[0]; } const w: P3 = [s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d], m = Math.hypot(...w); s = [w[0] / m, w[1] / m, w[2] / m];
    const q: P3 = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], r = mix(r0, r1, i / P); let first = -1;
    for (let k = 0; k <= n; k++) { const e = (k / n) * 2 * Math.PI, x = Math.cos(e), y = Math.sin(e), N: P3 = [s[0] * x + q[0] * y, s[1] * x + q[1] * y, s[2] * x + q[2] * y], v = M.vert(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, ...N, 0, 0, c); if (first < 0) first = v; }
    if (prev >= 0) for (let k = 0; k < n; k++) M.quad(prev + k, prev + k + 1, first + k + 1, first + k);
    prev = first;
  });
}
/** Globe of gold letters on a bundle of roots, thin stems out of its top, a flat crown of winding boughs with pale flowers, 8 m wide. `y`: the landing; `over(x, z)`: height of what lies under the roots; the crown keeps under `top`. */
export function goldTree(kit: WorldKit, g: GroupKit, x: number, y: number, z: number, top: number, over: (z: number) => number): void {
  materials(kit); const M = g.b(GILT), S = g.b(LETTERS), GOLD = col('#c9a468'), DULL = col('#8d7145'), BOUGH = col('#c0a273'), STEM = col('#9c8654'), PETAL = col('#c6c1b0'), R0 = 0.8, cy = y + 0.62 + R0;
  for (const [R, c] of [[R0, GOLD], [R0 - 0.022, DULL]] as [number, THREE.Color][]) { // (two skins: the sheet has an edge)
    const n = 40, m = 22, id: number[][] = []; for (let j = 0; j <= m; j++) { id.push([]); for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * Math.PI, b = (j / m - 0.5) * Math.PI, N: P3 = [Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)]; id[j].push(S.vert(x + N[0] * R, cy + N[1] * R, z + N[2] * R, ...N, i / n, j / m, c)); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) S.quad(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]);
  }
  // roots: a bundle down from the globe that spreads over the landing and runs over its edge
  for (let i = 0; i < 22; i++) {
    const a = mix(-0.5, Math.PI + 0.5, hash2(i, 2.7)), l = 0.45 + 0.95 * hash2(i, 9.1), o = 0.05 + 0.13 * hash2(i, 5.5), P: P3[] = [], sway = hash2(i, 1.1) * 6;
    for (let k = 0; k <= 11; k++) { const t = k / 11, r = o + (l - o) * Math.max(0, (t - 0.3) / 0.7) ** 1.3, px = x + Math.cos(a) * r + 0.05 * Math.sin(t * 9 + sway), pz = z + Math.sin(a) * r * 0.9 + 0.04 * Math.cos(t * 8 + sway); P.push([px, Math.max(mix(cy - R0 + 0.05, y - 0.2, (t / 0.5) ** 0.8), over(pz) + 0.02 + 0.03 * Math.abs(Math.sin(t * 7 + sway))), pz]); }
    tube(M, P, 0.02, 0.009, i % 3 ? GOLD : DULL, 5);
  }
  const flower = (p: P3, s: number) => { // five or six pointed petals, a little folded along the middle
    const n = 5 + (hash2(s, 4) > 0.5 ? 1 : 0), ax: P3 = [hash2(s, 1) - 0.5, hash2(s, 2) - 0.35, 0.6 + hash2(s, 3)], l = Math.hypot(...ax), A = ax.map((v) => v / l) as P3, u0: P3 = [A[2], 0, -A[0]], ul = Math.hypot(...u0), U: P3 = [u0[0] / ul, 0, u0[2] / ul], W: P3 = [A[1] * U[2] - A[2] * U[1], A[2] * U[0] - A[0] * U[2], A[0] * U[1] - A[1] * U[0]], R = 0.14 + 0.05 * hash2(s, 6);
    for (let k = 0; k < n; k++) { const a = (k / n) * 2 * Math.PI + s, q = (r: number, w: number, d: number): P3 => [0, 1, 2].map((j) => p[j] + U[j] * (Math.cos(a) * r - Math.sin(a) * w) + W[j] * (Math.sin(a) * r + Math.cos(a) * w) + A[j] * d) as P3, c = PETAL.clone().multiplyScalar(0.8 + 0.3 * hash2(s, k));
      for (const e of [-1, 1]) for (const f of [-1, 1]) { const pts = [q(0.008, 0, 0), q(R * 0.55, e * 0.026, 0.075), q(R, 0, 0.1), q(R * 0.5, 0, 0.05)], N = A.map((v, j) => f * (v - e * 0.45 * (-Math.sin(a) * U[j] + Math.cos(a) * W[j]))) as P3, nl = Math.hypot(...N); quadOut(M, pts.map((v) => M.vert(...v, N[0] / nl, N[1] / nl, N[2] / nl, 0, 0, c)), pts, N); } }
  };
  const Y0 = cy + R0 - 0.1, cap = (v: number) => Math.min(top, v); let seed = 1; const rnd = () => hash2((seed += 1.37), seed * 0.71);
  const path = (a: P3, d: P3, len: number, n: number, bend: number, droop: number): P3[] => { const P: P3[] = [a], w = [rnd() * 6, rnd() * 6]; let p = a; for (let i = 1; i <= n; i++) { const t = i / n; p = [p[0] + (d[0] * len) / n, cap(p[1] + ((d[1] - droop * t) * len) / n + bend * Math.cos(t * 7 + w[0]) * len / n), p[2] + (d[2] * len) / n + bend * Math.sin(t * 6 + w[1]) * len / n]; P.push(p); } return P; };
  // stems: [reach along the wall, rise, towards the hall]
  for (const [rx, ry, rz] of [[-3.0, 1.0, 0.5], [-2.5, 1.35, -0.2], [-1.5, 1.75, 0.7], [0.3, 1.85, 0.25], [1.6, 1.7, 0.8], [2.7, 1.3, -0.15], [3.3, 0.95, 0.5]]) {
    const P: P3[] = [], w = rnd() * 6, n = 14; for (let i = 0; i <= n; i++) { const t = i / n, q = 0.06 * Math.sin(t * 11 + w) * t; P.push([x + Math.sign(rx) * 0.05 + rx * (0.45 * t + 0.55 * t * t), cap(Y0 + ry * (1 - (1 - t) ** 1.9) + q), z + rz * t + 0.08 * Math.sin(t * 8 + w) * t]); }
    tube(M, P, 0.034, 0.016, STEM, 6); flower(P[n], seed++);
    for (let i = 5; i < n; i += 1 + Math.floor(rnd() * 2.2)) {
      const s = rnd() > 0.5 ? 1 : -1, dir = Math.sign(rx) * (0.65 + 0.35 * rnd()), b = path(P[i], [dir, 0.34 * rnd() * (s > 0 ? 1 : -0.6), 1.0 * (rnd() - 0.42)], 0.7 + rnd() * 1.15, 9, 0.55, 0.42); tube(M, b, 0.016, 0.008, BOUGH, 5); flower(b[9], seed++);
      for (const k of [4, 7]) if (rnd() > 0.45) { const v = path(b[k], [dir * 0.7, 0.9 * (rnd() - 0.4), 1.1 * (rnd() - 0.5)], 0.22 + 0.3 * rnd(), 4, 0.25, 0.4); tube(M, v, 0.008, 0.005, BOUGH, 4); if (rnd() > 0.35) flower(v[4], seed++); }
    }
  }
}
