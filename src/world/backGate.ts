import type * as THREE from 'three';
import type { ShellCtx } from './bayfacade';
import { rng } from './geom';
import { col, type WorldKit } from './kit';
import { BACK_GATE, BACK_WALL_N, BUILDINGS, WALLS, type V2 } from './layout';
import { quad3, type P3 } from './shapes';
import type { SignUVs } from './signs';

/**
 * The back of the campus: the portal on M Srinivas Road, the road to it with its walls and fences, the lab complex, the
 * cleared yard behind the library, and what is seen beyond the gate (public road, the university's cricket ground, the
 * toll road). Sources, dates and what is uncertain: reference/BACK_NOTES.md. Main source: March 2024 walk 23:35–24:30.
 */
const WHITE = col('#eceae4'), DARK = col('#34373b'), NAVY = col('#1f2533'), GREEN = col('#1e3f3a'), KERB = col('#2f6a50'), CONC = col('#aaa59b');
const G = BACK_GATE;

/** Houses along the back road (OSM ids): storeys and colours from the 2024 walk 23:49–24:06; OSM has no heights here. */
export const BACK_HOUSES: Record<number, { levels: number; color: string; move?: V2 }> = {
  1361731053: { levels: 5, color: '#cdd0b4' }, 1361731054: { levels: 5, color: '#e9e2cf' }, 347078391: { levels: 5, color: '#d9dcc6' },
  // the last one stands 11 m further west than OSM has it (newest aerial; nothing is built beside the bank)
  347077442: { levels: 4, color: '#efebdf' }, 347078196: { levels: 4, color: '#e8dcb4', move: [-2.4, 0] }, 348866013: { levels: 3, color: '#e6cfa8', move: [-11.5, 2.4] },
};

export function buildBackGate(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx;
  portal(kit, signs);
  road(kit);
  labComplex(kit);
  behindLibrary(kit);
  beyond(kit, signs);
}

/** Vertical prism with a flat top. */
function prism(kit: WorldKit, key: 'plaster' | 'concrete' | 'stone', poly: V2[], y0: number, y1: number, c: THREE.Color): void {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const p = area > 0 ? poly.slice().reverse() : poly; // outside on the left of each edge
  const b = kit.buf(key, p[0][0], p[0][1]);
  for (let i = 0; i < p.length; i++) {
    const a = p[i], e = p[(i + 1) % p.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]);
    quad3(b, [[a[0], y0, a[1]], [e[0], y0, e[1]], [e[0], y1, e[1]], [a[0], y1, a[1]]], [-(e[1] - a[1]) / l * -1, 0, (e[0] - a[0]) / l * -1], c);
  }
  quad3Poly(b, p, y1, c);
}
function quad3Poly(b: ReturnType<WorldKit['buf']>, p: V2[], y: number, c: THREE.Color): void { b.flatPoly(p, y, c, 2); }

function portal(kit: WorldKit, signs: SignUVs): void {
  const x0 = G.x - 2.6, x1 = G.x + 0.4, yb = G.top - G.beam, z0 = G.zN - G.legN, z1 = G.zS + G.legS;
  // the legs are splayed: the opening is wider towards the public road
  const north: V2[] = [[x0, z0], [x1, z0], [x1, G.zN], [x0, G.zN - G.splay]], south: V2[] = [[x0, G.zS + G.splay], [x1, G.zS], [x1, z1], [x0, z1]];
  for (const leg of [north, south]) { prism(kit, 'plaster', leg, 0, yb, WHITE); kit.collision.addPolygon(leg, G.top, 'concrete', 'wall'); }
  kit.box('plaster', (x0 + x1) / 2, yb + G.beam / 2, (z0 + z1) / 2, x1 - x0, G.beam, z1 - z0, 0, WHITE, 0.5);
  // guard window and the OUT board on the splayed face of the south leg
  const dx = x1 - x0, dz = -G.splay, l = Math.hypot(dx, dz), nx = dz / l, nz = -dx / l, rot = Math.atan2(-dz, dx);
  const at = (t: number, o: number): V2 => [x0 + dx * t + nx * o, G.zS + G.splay + dz * t + nz * o];
  { const p = at(0.62, 0.02), q = at(0.62, 0.05); kit.box('dark', p[0], 1.65, p[1], 1.15, 0.75, 0.05, rot, col('#23272b')); kit.box('glass', q[0], 1.65, q[1], 0.95, 0.55, 0.04, rot, col('#2c363c')); }
  { const p = at(0.36, 0.03); kit.signQuad(signs.west.gateOut, p[0], 2.55, p[1], 0.7, 0.57, nx, nz, false); }
  // white post between the vehicle gate and the side gate
  kit.box('plaster', x1 + 0.7, 1.35, G.zS - 1.7, 0.4, 2.7, 0.4, 0, WHITE, 0.5);
  kit.collision.addCircle(x1 + 0.7, G.zS - 1.7, 0.28, 2.7, 'concrete', 'lamp');
  // low guard annexe behind the south wall, and the cream compound wall along the public road
  kit.box('plaster', -176.75, 1.6, -99.7, 9.5, 3.2, 3.1, 0, WHITE, 0.5);
  kit.box('concrete', -176.75, 3.28, -99.6, 10.1, 0.16, 3.8, 0, col('#c9c5bc'), 0.5);
  for (const x of [-179.4, -174.6]) { kit.box('dark', x, 1.75, -101.64, 1.5, 1.0, 0.06, 0, col('#2b3034')); kit.box('glass', x, 1.75, -101.68, 1.3, 0.8, 0.05, 0, col('#33404a')); }
  kit.collision.addPolygon([[-181.5, -101.2], [-172, -101.2], [-172, -98.1], [-181.5, -98.1]], 3.3, 'concrete', 'house');
  kit.segBox('plaster', [-184.3, z1], [-184.3, -95.2], 0, 3.1, 0.3, col('#d8d2ae'), 0, 0, 0.5);
  for (const z of [-99.6, -97.0]) kit.box('plaster', -184.48, 2.55, z, 0.04, 0.6, 1.9, 0, col('#8d9092'));
  kit.collision.addSegment([-184.3, z1], [-184.3, -95.2], 0.3, 3.1, 'concrete', 'house');
}

/** Chain-link between posts with top, middle and bottom rails. */
export function chainLink(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, c: THREE.Color, step = 3): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / step));
  for (let k = 0; k < n; k++) {
    const p: V2 = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], q: V2 = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
    kit.buf('mesh', p[0], p[1]).wallQuad(p, q, y0, y1, col('#8a9390'), 1, true);
    kit.box('metal', p[0], (y1 + 0.1) / 2, p[1], 0.1, y1 + 0.1, 0.1, 0, c);
  }
  kit.box('metal', b[0], (y1 + 0.1) / 2, b[1], 0.1, y1 + 0.1, 0.1, 0, c);
  for (const y of [y0, (y0 + y1) / 2, y1]) kit.segBox('metal', a, b, y - 0.03, y + 0.03, 0.06, c);
}

function road(kit: WorldKit): void {
  // north side: raised slab footpath in front of the white wall, mesh fence on the wall's western half
  const wz = (x: number): number => { const w = BACK_WALL_N; for (let i = 1; i < w.length; i++) if (x >= w[i][0]) return w[i][1] + ((x - w[i][0]) / (w[i - 1][0] - w[i][0])) * (w[i - 1][1] - w[i][1]); return w[w.length - 1][1]; };
  granite(kit, [-97, wz(-97) + 0.23], [-88.4, wz(-88.4) + 0.23], 3.0);
  // steps up to the house between the granite wall and the transformer yard
  for (let k = 0; k < 4; k++) kit.box('concrete', -86.6, 0.1 + k * 0.1, -108.2 - k * 0.45, 3.4, 0.2 + k * 0.2, 0.45, 0, CONC.clone().multiplyScalar(0.92), 0.5);
  kit.collision.addPolygon([[-88.3, -110.1], [-84.9, -110.1], [-84.9, -109.3], [-88.3, -109.3]], 0.6, 'concrete', 'landing');
  const n: V2[] = [-88.6, -97, -103, -120, -135, -176].map((x): V2 => [x, wz(x) + (x > -100 ? 0.75 : 0)]);
  for (let i = 1; i < n.length; i++) {
    const a = n[i - 1], b = n[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.round(len / 1.25);
    for (let j = 0; j < k; j++) { // cast slabs with open joints, a few tilted
      const t = (j + 0.5) / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t + 1.06, d = Math.sin(x * 3.7) * 0.02;
      kit.box('concrete', x, 0.15 + d / 2, z, len / k - 0.03, 0.3 + d, 1.56, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), CONC.clone().multiplyScalar(0.94 + 0.08 * Math.abs(Math.sin(x * 1.9))), 0.5);
    }
    kit.collision.addPolygon([[a[0], a[1] + 0.2], [b[0], b[1] + 0.2], [b[0], b[1] + 1.84], [a[0], a[1] + 1.84]], 0.3, 'concrete', 'landing');
  }
  chainLink(kit, [-121, wz(-121)], [-135, wz(-135)], 2.95, 4.5, GREEN);
  chainLink(kit, [-135, wz(-135)], [-176, wz(-176)], 2.95, 4.5, GREEN);
  for (const x of [-161.6, -160.4]) { kit.box('metal', x, 1.75, wz(x) + 0.3, 1.0, 1.0, 0.28, 0.035, col('#9d978a')); kit.box('dark', x, 1.75, wz(x) + 0.46, 0.8, 0.8, 0.02, 0.035, col('#6f6a5f')); } // meter boxes on the wall
  kit.addTree('neem', -171.5, -112.9, 1.15, false); kit.addTree('neem', -167.5, -113.4, 0.95, false);
  // south side: painted kerb wall with the chain-link on it; green shade net on poles along the yard entrance
  const f = WALLS.find((w) => w.kind === 'fence')!.pts;
  for (let i = 1; i < f.length; i++) {
    if (i === f.length - 1) { scaffold(kit, f[i - 1], f[i]); break; }
    kit.segBox('concrete', f[i - 1], f[i], 0, 0.55, 0.3, KERB, 0, 0, 0.5);
    kit.segBox('concrete', f[i - 1], f[i], 0.55, 0.65, 0.36, CONC, 0, 0, 0.5);
    chainLink(kit, f[i - 1], f[i], 0.65, 4.1, GREEN);
  }
}

/** Coursed rough-dressed granite blocks on the south face of a wall a → b (west to east), pale with thin joints. */
function granite(kit: WorldKit, a: V2, b: V2, h: number): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, rot = Math.atan2(-uz, ux), r = rng(4417), tones = ['#c9c6bc', '#b9b5aa', '#d3cfc4', '#aca89e', '#c2b9a6'].map((c) => col(c));
  const buf = kit.buf('stone', a[0], a[1]);
  for (let row = 0, y = 0.02; y < h - 0.1; row++, y += 0.27) for (let s = row % 2 ? -0.24 : 0; s < len - 0.05;) {
    const w = 0.4 + r() * 0.22, s0 = Math.max(0, s), s1 = Math.min(len, s + w), d = 0.05 + r() * 0.05, m = (s0 + s1) / 2;
    if (s1 - s0 > 0.1) buf.box(a[0] + ux * m, y + 0.125, a[1] + uz * m + d / 2, s1 - s0 - 0.05, 0.235, d, rot, tones[Math.floor(r() * tones.length)].clone().multiplyScalar(0.82 + r() * 0.3), 0.5, true);
    s += w;
  }
  // barbed wire on angled posts
  for (let k = 0; k <= 4; k++) { const x = a[0] + ux * len * (k / 4), z = a[1] - 0.25 + uz * len * (k / 4); kit.buf('metal', x, z).beam([x, h, z], [x, h + 0.6, z + 0.25], 0.05, 0.05, DARK); }
  for (const t of [0.35, 0.65, 0.95]) kit.segBox('metal', [a[0], a[1] - 0.25 + 0.25 * t], [b[0], b[1] - 0.25 + 0.25 * t], h + 0.6 * t - 0.008, h + 0.6 * t + 0.008, 0.016, DARK);
}

/** Rusty scaffold tubes with green shade net hung over them (2024 walk 23:40, 24:14). */
function scaffold(kit: WorldKit, a: V2, b: V2): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 1.9), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, rust = col('#5e3a29');
  const at = (t: number, o: number): V2 => [a[0] + ux * t - uz * o, a[1] + uz * t + ux * o];
  for (const o of [0, 1.1]) for (let k = 0; k <= n; k++) { const p = at((len * k) / n, o); kit.buf('metal', p[0], p[1]).cylinder(p[0], 0, p[1], 0.035, 3.5 + 0.35 * Math.sin(k * 2.1), 6, rust); }
  for (const o of [0, 1.1]) for (const y of [0.9, 1.9, 2.9]) kit.segBox('metal', at(0, o), at(len, o), y - 0.03, y + 0.03, 0.06, rust);
  // the net sags between the tubes and bellies out towards the road
  const buf = kit.buf('paint', a[0], a[1]), top = (k: number) => 3.25 + 0.22 * Math.sin(k * 1.7) + 0.12 * Math.sin(k * 4.3), c0 = col('#1f5c46');
  for (let k = 0; k < n * 2; k++) for (let j = 0; j < 3; j++) {
    const o = (i: number, q: number) => -0.08 - 0.1 * Math.abs(Math.sin(i * 1.57 + q)) - (q === 1 ? 0.07 : 0), y = (i: number, q: number) => 0.12 + (top(i * 0.5) - (i % 2 ? 0.16 : 0) - 0.12) * (q / 3);
    const P = (i: number, q: number): P3 => { const p = at((len * i) / (n * 2), o(i, q)); return [p[0], y(i, q), p[1]]; };
    const c = c0.clone().multiplyScalar(0.9 + 0.12 * Math.abs(Math.sin(k * 0.9 + j * 1.3)));
    quad3(buf, [P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1)], [uz, 0.1, -ux], c);
    quad3(buf, [P(k + 1, j), P(k, j), P(k, j + 1), P(k + 1, j + 1)], [-uz, 0, ux], c.clone().multiplyScalar(0.7));
  }
}

/** Two storeys of pale green plaster under a deep grey metal fascia (2024 walk 24:03–24:06). */
function labComplex(kit: WorldKit): void {
  const def = BUILDINGS.find((b) => b.id === 'lab_complex');
  if (!def) return;
  const p = def.poly, wall = col('#b7cbb0'), trim = col('#c3c7c8'), frame = col('#5b4a3c'), glass = col('#2f3b40'), H = 5.6, T = 7.1;
  const c: V2 = [-172, -52];
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, rot = Math.atan2(-uz, ux);
    let nx = -uz, nz = ux; if ((c[0] - a[0]) * nx + (c[1] - a[1]) * nz > 0 && len > 12) { nx = -nx; nz = -nz; }
    kit.segBox('plaster', a, b, 0, H, 0.3, wall, 0, 0, 0.5);
    kit.segBox('metal', a, b, H - 0.15, T, 0.55, trim, 0, 0.27, 0.5);
    if (len < 6) continue;
    const n = Math.floor(len / 5);
    for (let k = 0; k < n; k++) for (const [y, w, h] of [[1.55, 2.4, 1.15], [4.15, 1.4, 0.95]]) {
      const s = ((k + 0.5) * len) / n, x = a[0] + ux * s, z = a[1] + uz * s;
      for (const o of [1, -1]) { // same on both sides of the thin wall: only the outer one is seen
        kit.box('metal', x + nx * 0.17 * o, y, z + nz * 0.17 * o, w, h, 0.05, rot, frame);
        kit.box('glass', x + nx * 0.2 * o, y, z + nz * 0.2 * o, w - 0.16, h - 0.16, 0.04, rot, glass);
      }
    }
  }
  kit.buf('metal', c[0], c[1]).flatPoly(p, T, col('#b4b8ba'), 2);
  // the bay on its north side under the same fascia: white corner room, open shed, green wall
  const x0 = -184.3, x1 = -171.6, zf = -95.0, zb = -87.6;
  kit.box('plaster', -182.9, 2.9, zf + 1.3, 2.8, 5.8, 2.6, 0, WHITE, 0.5);
  kit.box('plaster', -182.9, 2.9, (zf + 2.6 + zb) / 2, 2.7, 5.8, zb - zf - 2.6, 0, wall, 0.5);
  for (const y of [1.6, 4.2]) for (const z of [-91, -88.9]) { kit.box('metal', -184.28, y, z, 0.05, 1.0, 1.5, 0, frame); kit.box('glass', -184.31, y, z, 0.04, 0.84, 1.34, 0, glass); }
  kit.box('plaster', -174.0, 2.9, (zf + zb) / 2, 4.8, 5.8, zb - zf, 0, wall, 0.5);
  kit.box('plaster', -179.0, 2.9, zb - 0.4, 5.2, 5.8, 0.3, 0, col('#6f8b62'), 0.5);
  kit.box('metal', (x0 + x1) / 2, 6.45, (zf + zb) / 2, x1 - x0 + 0.7, 1.6, zb - zf + 0.7, 0, trim, 0.5);
  for (let k = 1; k < 9; k++) kit.box('metal', x0 + ((x1 - x0) * k) / 9, 6.45, zf - 0.37, 0.04, 1.6, 0.03, 0, col('#9a9fa1'));
  kit.box('metal', -182.6, 3.0, zf - 0.03, 1.5, 1.0, 0.05, 0, frame); kit.box('glass', -182.6, 3.0, zf - 0.06, 1.3, 0.8, 0.04, 0, glass);
  kit.collision.addPolygon([[x0, zf], [x1, zf], [x1, zb], [x0, zb]], 7.2, 'concrete', 'house');
}

/** Low uneven heap of gravel, rubble or earth: smooth slopes at the angle of repose that run out over the ground, loose lumps round the foot. */
export function heap(kit: WorldKit, x: number, z: number, rad: number, h: number, c: THREE.Color, seed: number): void {
  const r = rng(seed), n = 44, m = 15, b = kit.buf('concrete', x, z), ph = [r() * 6, r() * 6, r() * 6, r() * 6], ox = (r() - 0.5) * rad * 0.4, oz = (r() - 0.5) * rad * 0.4;
  const at = (q: number, i: number): P3 => { // q: 0 foot … 1 top
    const t = (i / n) * Math.PI * 2, lobe = 0.88 + 0.11 * Math.sin(t * 2 + ph[0]) + 0.06 * Math.sin(t * 5 + ph[1]), e = rad * (1 - q) * lobe, foot = Math.min(1, q * 3.2), bump = 0.05 * Math.sin(t * 7 + q * 9 + ph[2]) + 0.04 * Math.sin(t * 3 - q * 13 + ph[3]);
    return [x + ox * q + Math.cos(t) * e, Math.max(0.01, h * (Math.pow(q, 1.12) * (1.12 - 0.12 * q) + bump * foot * (1 - q * q))), z + oz * q + Math.sin(t) * e];
  };
  const qs = Array.from({ length: m + 1 }, (_, k) => Math.pow(k / m, 0.85)), id: number[][] = [];
  qs.forEach((q, k) => id.push(Array.from({ length: n }, (_, i) => {
    const p = at(q, i), a1 = at(q, i + 0.5), a0 = at(q, i - 0.5), u1 = at(Math.min(1, q + 0.04), i), u0 = at(Math.max(0, q - 0.04), i), A = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], U = [u1[0] - u0[0], u1[1] - u0[1], u1[2] - u0[2]];
    let nx = A[2] * U[1] - A[1] * U[2], ny = A[0] * U[2] - A[2] * U[0], nz = A[1] * U[0] - A[0] * U[1]; if (ny < 0 || k === m) { nx = k === m ? 0 : -nx; ny = k === m ? 1 : -ny; nz = k === m ? 0 : -nz; } const l = Math.hypot(nx, ny, nz) || 1;
    return b.vert(p[0], p[1], p[2], nx / l, ny / l, nz / l, p[0] * 1.1, -p[2] * 1.1, c.clone().multiplyScalar(0.62 + q * 0.16 + r() * r() * 0.5));
  })));
  for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad(id[k][i], id[k + 1][i], id[k + 1][j], id[k][j]); }
  const chip = (px: number, py: number, pz: number, w: number) => { const a = r() * 3, e = r() * 0.9; b.beam([px - Math.cos(a) * w * 0.5, py + e * w * 0.3, pz - Math.sin(a) * w * 0.5], [px + Math.cos(a) * w * 0.5, py - e * w * 0.3, pz + Math.sin(a) * w * 0.5], w * 0.75, w * 0.6, c.clone().multiplyScalar(0.7 + r() * 0.5)); };
  for (let k = 0; k < 90; k++) { const p = at(Math.pow(r(), 1.4) * 0.9, r() * n), w = 0.035 + r() * r() * 0.12; chip(p[0], p[1] + w * 0.12, p[2], w); } // coarser stones on the slope
  for (let k = 0; k < 40; k++) { const t = r() * 6.283, e = rad * (0.86 + r() * r() * 0.5), w = 0.04 + r() * r() * 0.16; chip(x + Math.cos(t) * e, w * 0.22, z + Math.sin(t) * e, w); }
}

function behindLibrary(kit: WorldKit): void {
  // contractors' sheds, trees and rubble along the strip behind the library (aerial tiles)
  const sheet = [col('#8f9ba3'), col('#7c8a94'), col('#a39a8c')];
  ([[-72.4, -84.5, 5.2, 3.4, 0.06], [-73.2, -74.0, 3.6, 5.0, -0.04], [-72.6, -62.5, 4.6, 3.2, 0.1], [-73.0, -48.0, 3.8, 6.0, 0.0], [-72.8, -33.0, 4.4, 3.4, -0.08]] as number[][]).forEach(([x, z, w, d, rot], i) => {
    kit.box('metal', x, 1.2, z, w, 2.4, d, rot, sheet[i % 3], 0.5);
    kit.box('metal', x, 2.5, z, w + 0.6, 0.08, d + 0.6, rot, sheet[(i + 1) % 3].clone().multiplyScalar(0.85), 0.5);
    kit.box('dark', x + w / 2 + 0.02, 1.0, z, 0.05, 1.9, 0.9, rot, col('#2a2d30'));
    kit.collision.addPolygon([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]], 2.5, 'metal', 'house');
  });
  for (const [x, z, s] of [[-74.4, -89.5, 0.4], [-74.2, -68.0, 0.6], [-74.3, -55.0, 0.75], [-74.0, -40.5, 0.6], [-74.2, -26.0, 0.9]]) kit.addTree('rain', x, z, s);
  // the cleared yard beyond the sheets: heaps, stacked material
  ([[-96, -88, 4.2, 1.5, '#9a9187'], [-104, -82, 3.0, 1.0, '#b0a79a'], [-90, -70, 5.0, 1.7, '#8e6a52'], [-94, -52, 5.6, 1.6, '#9c9488'], [-118, -48, 4.0, 1.2, '#95602f'], [-131, -90, 3.4, 1.1, '#a59d91'], [-84, -58, 3.6, 1.4, '#a07a5e'], [-146, -60, 4.4, 1.3, '#9a9187']] as [number, number, number, number, string][]).forEach(([x, z, r, h, c], i) => heap(kit, x, z, r, h, col(c), 700 + i));
  for (let i = 0; i < 9; i++) { const x = -112 - (i % 3) * 5.2, z = -92 + Math.floor(i / 3) * 3.4; kit.box('concrete', x, 0.35 + (i % 2) * 0.12, z, 4.2, 0.7 + (i % 2) * 0.24, 1.2, 0.03 * (i - 4), CONC, 0.5); }
  for (const [x, z, s] of [[-106.5, -98.0, 0.62], [-126, -99, 0.7], [-150, -97.5, 0.9]]) kit.addTree('rain', x, z, s, false);
}

function beyond(kit: WorldKit, signs: SignUVs): void {
  const X = -198, zN = -109.2, zS = -104.2, grey = col('#6d6a64');
  // grey compound wall opposite, its dark slatted leaves slid open behind it (2024 walk 23:51, 24:05)
  for (const [a, b] of [[[X, -150], [X, zN]], [[X, zS], [X, -98.5]]] as [V2, V2][]) { kit.segBox('plaster', a, b, 0, 2.05, 0.3, grey, 0, 0, 0.5); kit.collision.addSegment(a, b, 0.4, 2.2, 'concrete', 'house'); }
  for (const [z0, z1] of [[zN - 3.6, zN + 0.1], [zS - 0.1, zS + 3.9]]) {
    for (let k = 0; k < 8; k++) kit.box('metal', X - 0.36, 0.2 + k * 0.215, (z0 + z1) / 2, 0.05, 0.17, z1 - z0, 0, NAVY);
    for (const z of [z0, (z0 + z1) / 2, z1]) kit.box('metal', X - 0.33, 0.9, z, 0.09, 1.8, 0.09, 0, NAVY);
  }
  for (const z of [zN - 1.4, zS + 0.9]) kit.box('dark', X + 0.17, 1.9, z, 0.03, 0.57, 1.02, 0, col('#4a4c4e'));
  for (const z of [zN - 1.4, zS + 0.9]) kit.signQuad(signs.west.noEntry, X + 0.2, 1.9, z, 1.0, 0.55, 1, 0, false);
  chainLink(kit, [X, -98.5], [X, -20], 0.3, 5.0, col('#23272a'), 4.5);
  kit.collision.addSegment([X, -98.5], [X, -20], 0.3, 5, 'metal', 'house');
  // the house beside the portal: open shop on the ground floor, a brown-framed glass front over it
  { const hx = -182.35, z0 = -126.4, z1 = -115.2, zm = (z0 + z1) / 2, w = z1 - z0, brown = col('#52301f');
    kit.box('dark', hx, 1.6, zm, 0.12, 3.0, w, 0, col('#23282a'));
    for (const z of [z0, zm - 1.6, zm + 2, z1]) kit.box('plaster', hx - 0.06, 1.6, z, 0.25, 3.2, 0.4, 0, col('#c4c0a4'), 0.5);
    kit.box('paint', hx - 0.35, 4.3, zm, 0.9, 1.2, w + 0.5, 0, brown); kit.box('paint', hx - 0.35, 8.3, zm, 0.9, 0.5, w + 0.5, 0, brown);
    for (const z of [z0 - 0.05, z1 + 0.05]) kit.box('paint', hx - 0.35, 6.4, z, 0.9, 3.4, 0.4, 0, brown);
    kit.box('glass', hx - 0.2, 6.5, zm, 0.2, 3.3, w - 0.3, 0, col('#3d8f86'));
    for (let k = 1; k < 4; k++) kit.box('metal', hx - 0.33, 6.5, z0 + (w * k) / 4, 0.08, 3.3, 0.08, 0, col('#c9ccc8')); }
  // plinth and fence in front of the lab complex
  kit.segBox('stone', [-185.6, -88], [-185.6, -19], 0, 0.8, 0.4, col('#a79e90'), 0, 0, 0.5);
  chainLink(kit, [-185.6, -88], [-185.6, -19], 0.8, 2.2, col('#23272a'), 4.5);
  // the cricket ground: square, sight screen, floodlight masts, pavilion, palms and trees round it
  const C: V2 = [-262, -52];
  kit.buf('plaster', C[0], C[1]).flatPoly([[C[0] - 11, C[1] - 1.6], [C[0] + 11, C[1] - 1.6], [C[0] + 11, C[1] + 1.6], [C[0] - 11, C[1] + 1.6]], 0.07, col('#b49b6c'), 2);
  kit.box('plaster', -314, 3.2, -58, 0.3, 5.2, 11, 0.1, col('#f2f1ec'), 0.5);
  for (const [x, z] of [[-212, -92], [-212, -12], [-306, -98], [-308, -2]]) {
    kit.buf('metal', x, z).cylinder(x, 0, z, 0.22, 24, 6, col('#8b9094'));
    kit.box('metal', x, 24.4, z, 3.2, 1.6, 0.4, Math.atan2(C[0] - x, C[1] - z), col('#c9ccce'));
  }
  kit.box('plaster', -213, 3.4, -4, 9, 6.8, 8, 0, WHITE, 0.5); kit.box('concrete', -213, 6.9, -4, 9.8, 0.2, 8.8, 0, CONC, 0.5);
  for (let i = 0; i < 26; i++) { const t = -1.9 + (i / 25) * 3.5, x = C[0] + Math.cos(t) * 59, z = C[1] + Math.sin(t) * 64; if (z > -112 || x < -215) kit.addTree('royalpalm', x, z, 0.95 + 0.15 * Math.sin(i * 2.3), false); }
  for (let i = 0; i < 9; i++) kit.addTree('rain', -207 - i * 8.6, -121 - (i % 3) * 3, 1.0 + (i % 4) * 0.1, false);
  for (const [x, z, s] of [[-216, -99.5, 1.75], [-221, -103.5, 1.6], [-211, -97.5, 1.35], [-226, -110.5, 1.5]]) kit.addTree('royalpalm', x, z, s, false);
  for (const [x, z, s] of [[-203, -114.5, 1.15], [-211, -117, 1.3], [-219, -116, 1.2]]) kit.addTree('rain', x, z, s, false);
  // power poles along the public road, one line of wires turning in along the back road
  const poles: V2[] = [[-187.0, -150], [-187.0, -119], [-187.0, -97.5], [-187.0, -62], [-187.0, -26]], side: V2[] = [[-187.0, -97.5], [-150, -100.8], [-112, -98.9], [-80, -95.7]], wire = col('#17181a'), steel = col('#7e7a72');
  for (const [x, z] of [...poles, ...side.slice(1)]) {
    kit.buf('metal', x, z).cylinder(x, 0, z, 0.11, 8.6, 6, steel); kit.box('metal', x, 8.0, z, 0.1, 0.1, 1.7, 0, steel);
    kit.buf('metal', x, z).beam([x, 7.0, z], [x + 1.5, 7.5, z + 0.4], 0.06, 0.06, steel); kit.box('metal', x + 1.7, 7.5, z + 0.45, 0.6, 0.12, 0.26, 0, col('#b9bcbc'));
  }
  for (const [line, o] of [[poles, 0.7], [poles, -0.7], [side, 0.6], [side, -0.6]] as [V2[], number][]) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = 5, P = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, 8.08 - 1.1 * 4 * t * (1 - t) * 0.6, a[1] + (b[1] - a[1]) * t + o];
    for (let k = 0; k < n; k++) kit.buf('dark', a[0], a[1]).beam(P(k / n), P((k + 1) / n), 0.03, 0.03, wire);
  }
  // the toll road's embankment behind the ground
  const E: V2[] = [[-321, -205], [-327, -170], [-342, -82], [-352, 5], [-348, 90]];
  for (let i = 1; i < E.length; i++) {
    kit.segBox('stone', E[i - 1], E[i], 0, 3.2, 28, col('#7f7a5c'), 0, 6, 0.25);
    for (const o of [13.6, -13.6]) kit.segBox('concrete', E[i - 1], E[i], 3.2, 4.1, 0.35, col('#c2beb5'), o, 0, 0.5);
  }
  for (let i = 0; i < 12; i++) kit.addTree('rain', -318 - (i % 2) * 5 - i * 0.9, -150 + i * 17, 1.0 + (i % 3) * 0.15, false);
}
