import * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { col } from '../kit';
import type { V2 } from '../layout';
import { mainsPowered } from '../materials';
import type { GroupKit } from './util';

/**
 * Furniture and fittings of the GJB food hall (foodhall.ts), all drawn into the hall's own merged buffers so that three
 * hundred chairs cost no draw call: moulded armchairs, tables with steel loop legs, square light rings, ribbed counters,
 * jali railings, wall lamps with their light on the granite. Sources: SmHnHHxbpaE 16:24–17:28, tour 16:38–16:42, cFQA 11:16–11:36.
 */
export const K = {
  chair: col('#4a4e52'), chairLeg: col('#3b3e42'), steel: col('#3c4045'), top: col('#52443a'), topDark: col('#6f5a46'),
  black: col('#17191b'), rib: col('#24272a'), slab: col('#2c2d2f'), inox: col('#aeb4b8'), bench: col('#b8532c'), red: col('#b3221f'), white: col('#eceae4'),
};
const hash = (x: number, z: number, k: number): number => { const s = Math.sin(x * 91.7 + z * 47.3 + k * 13.1) * 43758.5453; return s - Math.floor(s); };

const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Euler();
/** Frame for something that stands at (x, y, z) turned by `yaw`, tipped by `pitch` (about its own x) or `roll` (its z). */
export function pose(x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1));
}
const put = (B: GeoBuffer, M: THREE.Matrix4, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c: THREE.Color): number => {
  _p.set(x, y, z).applyMatrix4(M); _n.set(nx, ny, nz).transformDirection(M);
  return B.vert(_p.x, _p.y, _p.z, _n.x, _n.y, _n.z, u, v, c);
};
const SIDES: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** Box in the frame M; `open` leaves out the underside. */
export function obox(B: GeoBuffer, M: THREE.Matrix4, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, c: THREE.Color, open = false): void {
  const h = [sx / 2, sy / 2, sz / 2], o = [cx, cy, cz];
  for (const n of SIDES) {
    if (open && n[1] < 0) continue;
    const a = n.findIndex((q) => q !== 0), b = (a + 1) % 3, d = (a + 2) % 3, s = n[a];
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => {
      const v = [0, 0, 0]; v[a] = o[a] + s * h[a]; v[b] = o[b] + p * s * h[b]; v[d] = o[d] + q * h[d];
      return put(B, M, v[0], v[1], v[2], n[0], n[1], n[2], v[b], v[d], c);
    });
    B.quad(ids[0], ids[1], ids[2], ids[3]);
  }
}

/** Upright batten on a face at (x, z) with the normal (nx, nz): front and two sides only (6 triangles). */
export function rib(B: GeoBuffer, x: number, z: number, nx: number, nz: number, w: number, d: number, y0: number, y1: number, c: THREE.Color): void {
  const tx = nz, tz = -nx, P = (s: number, o: number): V2 => [x + tx * s * w * 0.5 + nx * o, z + tz * s * w * 0.5 + nz * o];
  const face = (a: V2, b: V2, mx: number, mz: number, u: number) => { const q = [[a, y0, 0], [b, y0, u], [b, y1, u], [a, y1, 0]].map(([p, yy, k]) => B.vert((p as V2)[0], yy as number, (p as V2)[1], mx, 0, mz, k as number, yy as number, c)); B.quad(q[0], q[1], q[2], q[3]); };
  face(P(-1, d), P(1, d), nx, nz, w); face(P(1, d), P(1, 0), tx, tz, d); face(P(-1, 0), P(-1, d), -tx, -tz, d);
}

// ------------------------------------------------------------------------------------------------ kitchen
/** Open steel pot (or a plate stack, a jug) as a low cylinder with a dark mouth. */
export function pot(g: GroupKit, x: number, y: number, z: number, r: number, h: number, c = K.inox, mouth: THREE.Color | null = K.black, n = 12): void {
  const B = g.b(c === K.inox ? 'metal' : 'paint'); B.cylinder(x, y, z, r, h, n, c); if (mouth) g.b('paint').cylinder(x, y + h - 0.012, z, r * 0.9, 0.014, n, mouth);
}
export function plates(g: GroupKit, x: number, y: number, z: number, n: number): void {
  const B = g.b('paint'); for (let i = 0; i < n; i += 4) B.cylinder(x + Math.sin(i * 3.1 + z) * 0.007, y + i * 0.016, z + Math.cos(i * 1.7) * 0.007, 0.13, 0.054, 12, i % 8 ? K.white : col('#dcd9d0'), i + 4 >= n);
}
/** Gas range with two burners, pots on it. */
export function range(g: GroupKit, x: number, y: number, z: number, len: number): void {
  g.box('metal', x, y + 0.07, z, 0.6, 0.14, len, 0, K.inox); g.box('paint', x, y + 0.145, z, 0.5, 0.012, len - 0.08, 0, K.black); for (let i = 0; i < 3; i++) g.box('paint', x - 0.31, y + 0.07, z - len / 2 + 0.2 + i * 0.2, 0.02, 0.04, 0.04, 0, K.black);
  pot(g, x, y + 0.152, z - len * 0.24, 0.21, 0.24); pot(g, x + 0.02, y + 0.152, z + len * 0.24, 0.17, 0.14, K.inox, col('#a8752f'));
}
/** Upright cooler with a glass door and bottles on its shelves; front towards (0, nz). */
export function cooler(g: GroupKit, x: number, y: number, z: number, nz: number, body: THREE.Color, glass = true): void {
  const w = 0.68, d = 0.66, h = 1.95, f = z + (nz * d) / 2; g.box('paint', x, y + h / 2, z - nz * 0.03, w, h, d - 0.06, 0, body);
  if (!glass) { g.box('metal', x - 0.26, y + 1.15, f + nz * 0.02, 0.025, 0.7, 0.03, 0, K.inox); g.box('paint', x, y + 0.62, f - nz * 0.025, w - 0.02, 0.012, 0.02, 0, K.black); return; }
  g.box('paint', x, y + 0.95, f - nz * 0.028, w - 0.1, 1.5, 0.02, 0, col('#20262a')); g.pane([x - w / 2 + 0.04, f], [x + w / 2 - 0.04, f], y + 0.2, y + 1.72); g.box('paint', x, y + 1.83, f - nz * 0.02, w - 0.04, 0.2, 0.03, 0, K.white);
  const C = ['#c9781f', '#8c2a1c', '#2f6f3d', '#d8d4c8']; for (let s = 0; s < 4; s++) { g.box('metal', x, y + 0.24 + s * 0.37, f - nz * 0.012, w - 0.12, 0.014, 0.024, 0, K.inox); for (let i = 0; i < 6; i++) if (hash(x + i, s, 5) > 0.35) g.box('paint', x - 0.25 + i * 0.1, y + 0.36 + s * 0.37, f - nz * 0.01, 0.06, 0.2, 0.016, 0, col(C[(s + (i >> 1)) % 4])); }
}

/** Profile of the chair's shell from the front edge of the seat to the top of the back: [z, y, half width, how far the sides rise, and flare]. */
const SHELL = [[0.24, 0.425, 0.19, 0.0, 0], [0.13, 0.44, 0.215, 0.05, 0.015], [-0.02, 0.43, 0.225, 0.215, 0.045], [-0.17, 0.455, 0.225, 0.25, 0.045], [-0.235, 0.63, 0.215, 0.15, 0.03], [-0.285, 0.83, 0.2, -0.055, 0]];
const ACROSS = [-1, -0.84, -0.45, 0.45, 0.84, 1], RISE = [1, 0.3, 0, 0, 0.3, 1];
function shellAt(i: number, j: number): [number, number, number] {
  const [z, y, w, up, out] = SHELL[i], u = ACROSS[j], k = RISE[j];
  return [u * w + Math.sign(u) * k * out, y + up * k, z + k * (i > 2 ? 0.075 : 0)];
}
const SHELL_P = SHELL.map((_, i) => ACROSS.map((_q, j) => shellAt(i, j))), NI = SHELL.length - 1, NJ = ACROSS.length - 1;
const SHELL_N = SHELL_P.map((r, i) => r.map((_, j) => {
  const a = SHELL_P[Math.min(NI, i + 1)][j], b = SHELL_P[Math.max(0, i - 1)][j], c = r[Math.min(NJ, j + 1)], d = r[Math.max(0, j - 1)];
  const e = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]), f = new THREE.Vector3(c[0] - d[0], c[1] - d[1], c[2] - d[2]);
  return f.cross(e).normalize().toArray() as [number, number, number];
}));
/** Moulded armchair (124 triangles), the sitter looks along +z of the frame. */
export function shellChair(B: GeoBuffer, M: THREE.Matrix4, tone = 1): void {
  const c = K.chair.clone().multiplyScalar(tone), leg = K.chairLeg;
  for (const s of [1, -1]) {
    const id = SHELL_P.map((r, i) => r.map((p, j) => { const n = SHELL_N[i][j], shade = s > 0 ? 1 : 0.72; return put(B, M, p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, p[0], p[1] + p[2], shade < 1 ? leg : c); }));
    for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) { const q = [id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]]; if (s > 0) B.quad(q[0], q[1], q[2], q[3]); else B.quad(q[0], q[3], q[2], q[1]); }
  }
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { // tapered legs, three sides each
    const tx = x * 0.15, tz = z > 0 ? 0.13 : -0.13, bx = x * 0.23, bz = z > 0 ? 0.24 : -0.25, r = 0.026, q = 0.014, ring = [0, 1, 2].map((k) => (k / 3) * Math.PI * 2);
    for (let k = 0; k < 3; k++) {
      const a = ring[k], b = ring[(k + 1) % 3] || Math.PI * 2, m = (a + b) / 2, N: [number, number, number] = [Math.sin(m), 0.1, Math.cos(m)];
      const v = [[bx + Math.sin(a) * q, 0, bz + Math.cos(a) * q], [bx + Math.sin(b) * q, 0, bz + Math.cos(b) * q], [tx + Math.sin(b) * r, 0.43, tz + Math.cos(b) * r], [tx + Math.sin(a) * r, 0.43, tz + Math.cos(a) * r]].map((p) => put(B, M, p[0], p[1], p[2], N[0], N[1], N[2], 0, p[1], leg));
      B.quad(v[0], v[1], v[2], v[3]);
    }
  }
}
/** A chair at a table on the floor y. Day two: most are pushed back, `mess` of them lie on the floor or are gone. */
export function chair(g: GroupKit, x: number, y: number, z: number, yaw: number, mess = 0.35): void {
  const a = hash(x, z, 1), b = hash(x, z, 2), c = hash(x, z, 3), B = g.b('paint'), tone = 0.9 + 0.22 * hash(x, z, 4);
  if (a < mess * 0.3) return;
  if (a < mess * 0.62) { const back = 0.2 + b * 0.3; shellChair(B, c < 0.5 ? pose(x - Math.sin(yaw) * back, y + 0.285, z - Math.cos(yaw) * back, yaw + (b - 0.5) * 1.8, -Math.PI / 2 + 0.06) : pose(x - Math.sin(yaw) * back, y + 0.285, z - Math.cos(yaw) * back, yaw + b * 6, 0, Math.PI / 2 - 0.05), tone); return; }
  const push = b * (0.05 + mess * 0.3);
  shellChair(B, pose(x - Math.sin(yaw) * push, y, z - Math.cos(yaw) * push, yaw + (c - 0.5) * (b < 0.3 ? 2.4 : 0.5) * mess * 1.4), tone);
}

/** Table with a laminate top on two steel loops, long axis = x of the frame (96 triangles). */
export function table(g: GroupKit, M: THREE.Matrix4, len = 1.8, w = 0.8, c = K.top): void {
  obox(g.b('wood'), M, 0, 0.74, 0, len, 0.032, w, c);
  const B = g.b('paint');
  for (const s of [-1, 1]) {
    const x = s * (len / 2 - 0.13), a = (z0: number, y0: number, z1: number, y1: number) => { const l = Math.hypot(z1 - z0, y1 - y0); obox(B, M.clone().multiply(pose(x, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(y1 - y0, z1 - z0))), 0, 0, 0, 0.055, 0.03, l, K.steel); };
    a(-w / 2 + 0.1, 0.03, w / 2 - 0.1, 0.03); a(-w / 2 + 0.1, 0.03, -w / 2 + 0.04, 0.725); a(w / 2 - 0.1, 0.03, w / 2 - 0.04, 0.725);
  }
}

/** Square ring of light hanging from the ceiling; `dead` = its driver is gone, `tilt` = one of its wires too. */
export function ring(g: GroupKit, x: number, y: number, z: number, side: number, ceil: number, dead = false, tilt = 0): void {
  const M = pose(x, y - Math.abs(Math.sin(tilt)) * side * 0.5, z, 0, 0, tilt), h = side / 2;
  const L = g.lights;
  for (const [cx, cz, sx, sz] of [[0, -h, side + 0.06, 0.06], [0, h, side + 0.06, 0.06], [-h, 0, 0.06, side - 0.06], [h, 0, 0.06, side - 0.06]]) {
    obox(g.b('paint'), M, cx, 0.035, cz, sx + 0.012, 0.045, sz + 0.012, dead ? K.white : K.steel);
    if (dead) obox(g.b('paint'), M, cx, 0, cz, sx, 0.026, sz, col('#9a9c98')); else obox(L, M, cx, 0, cz, sx, 0.03, sz, K.white);
  }
  for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) { if (tilt && sx * tilt < 0) continue; _p.set(sx * h, 0.05, sz * h).applyMatrix4(M); g.b('paint').box(_p.x, (_p.y + ceil) / 2, _p.z, 0.012, ceil - _p.y, 0.012, 0, K.black); }
}

/** Ceiling fan as they hang here: dark, short rod. */
export function darkFan(g: GroupKit, x: number, y: number, z: number, seed: number): void {
  const B = g.b('paint'), c = col('#33373b');
  B.box(x, y + 0.3, z, 0.03, 0.6, 0.03, 0, c); B.cylinder(x, y - 0.06, z, 0.1, 0.12, 8, c);
  for (let k = 0; k < 3; k++) { const a = seed + (k / 3) * Math.PI * 2; B.box(x + Math.cos(a) * 0.38, y, z - Math.sin(a) * 0.38, 0.6, 0.012, 0.13, a, c); }
}

/** Counter clad in black ribbed sheet along a → b (left side = customers), `d` deep behind that line, black stone top. */
export function ribbed(g: GroupKit, a: V2, b: V2, y: number, d = 0.62, h = 1.05): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, yaw = Math.atan2(-uz, ux);
  const at = (s: number, o: number): V2 => [a[0] + ux * s + nx * o, a[1] + uz * s + nz * o], m = at(L / 2, -d / 2);
  g.box('paint', m[0], y + h / 2, m[1], L, h, d, yaw, K.black);
  const n = Math.round(L / 0.115);
  for (let i = 0; i < n; i++) { const p = at(((i + 0.5) * L) / n, 0); rib(g.b('paint'), p[0], p[1], nx, nz, 0.058, 0.03, y + 0.01, y + h - 0.01, K.rib); }
  const t = at(L / 2, -d / 2 + 0.01); g.kit.box('polished', t[0], y + h + 0.02, t[1], L + 0.05, 0.045, d + 0.1, yaw, K.slab, 0.5);
}

/** Steel jali railing a → b, 1 m high: a broken square lattice between two rails. */
export function jali(g: GroupKit, a: V2, b: V2, y: number): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, B = g.b('paint'), c = col('#33373b'), t = 0.022;
  const up = (s: number, y0: number, y1: number, w = t) => B.box(a[0] + ux * s, y + (y0 + y1) / 2, a[1] + uz * s, w, y1 - y0, w, Math.atan2(-uz, ux), c);
  const lv = (s0: number, s1: number, h: number, w = t) => B.box(a[0] + (ux * (s0 + s1)) / 2, y + h, a[1] + (uz * (s0 + s1)) / 2, s1 - s0, w, w, Math.atan2(-uz, ux), c);
  lv(0, L, 1.02, 0.05); lv(0, L, 0.86, 0.03); lv(0, L, 0.1, 0.03); up(0, 0, 1.02, 0.05); up(L, 0, 1.02, 0.05);
  const n = Math.max(1, Math.round(L / 0.78)), w = L / n;
  for (let i = 0; i < n; i++) { // one panel: two posts and the short bars between them, mirrored every second time
    const f = (q: number) => (i + (i % 2 ? 1 - q : q)) * w, bar = (q0: number, q1: number, h: number) => lv(Math.min(f(q0), f(q1)), Math.max(f(q0), f(q1)), h);
    up(f(0), 0.1, 0.86); up(f(0.28), 0.1, 0.86); up(f(0.62), 0.28, 0.86); up(f(0.8), 0.1, 0.5);
    bar(0, 0.28, 0.66); bar(0, 0.28, 0.34); bar(0.28, 1, 0.28); bar(0.28, 0.62, 0.52); bar(0.62, 1, 0.5); bar(0.62, 1, 0.7); bar(0, 0.28, 0.2);
  }
}

// ------------------------------------------------------------------------------------------------ wall lamps
let washMat: THREE.MeshBasicMaterial | null = null;
/** The cone of a wall lamp on rough granite: bright at the lamp, wider and weaker away from it. u across, v = 1 at the lamp. */
function washMaterial(): THREE.MeshBasicMaterial {
  if (washMat) return washMat;
  const S = 128, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S - 0.5, r = 1 - (y + 0.5) / S, w = 0.055 + 0.3 * r, k = Math.exp(-((u / w) ** 2)) * Math.min(1, r * 9) * (1 - r) ** 1.7 * Math.min(1, (0.5 - Math.abs(u)) * 10), i = (y * S + x) * 4;
    const q = Math.round(255 * Math.min(1, k * (0.78 + 0.44 * hash(Math.floor(x / 2), Math.floor(y / 3), 9)))); d[i] = d[i + 1] = d[i + 2] = q; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, S, S); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (washMat = mainsPowered(new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(0.98, 0.66, 0.36), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
}
/** Lamp on the face at (x, z) with the normal (nx, nz): a black cylinder that lights up and down. */
export function sconce(g: GroupKit, wash: GeoBuffer, x: number, y: number, z: number, nx: number, nz: number, lit = true): void {
  g.b('paint').cylinder(x + nx * 0.1, y - 0.13, z + nz * 0.1, 0.045, 0.26, 8, K.black); g.box('paint', x + nx * 0.04, y, z + nz * 0.04, nx ? 0.08 : 0.05, 0.05, nz ? 0.08 : 0.05, 0, K.black);
  if (!lit) return;
  for (const s of [-1, 1]) g.light(x + nx * 0.1, y + s * 0.133, z + nz * 0.1, 0.05, 0.006, 0.05);
  const q = (up: number, h: number, w: number) => {
    const o = 0.014, y0 = y + up * 0.08, y1 = y + up * h, r: V2 = [nz, -nx], P = (s: number, yy: number, v: number) => wash.vert(x + nx * o + r[0] * s, yy, z + nz * o + r[1] * s, nx, 0, nz, s / w + 0.5, v);
    const ids = up > 0 ? [P(-w / 2, y0, 1), P(w / 2, y0, 1), P(w / 2, y1, 0), P(-w / 2, y1, 0)] : [P(-w / 2, y1, 0), P(w / 2, y1, 0), P(w / 2, y0, 1), P(-w / 2, y0, 1)];
    wash.quad(ids[0], ids[1], ids[2], ids[3]);
  };
  q(-1, 1.25, 0.88); q(1, 0.95, 0.88);
}
let perfMat: THREE.MeshStandardMaterial | null = null;
/** Perforated steel sheet (uv in metres, holes every 25 mm); from a distance the holes close to a plain grey. */
function perforated(): THREE.MeshStandardMaterial {
  if (perfMat) return perfMat;
  const S = 64, n = 4, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const row = Math.floor((y / S) * n), u = ((x / S) * n + (row % 2) * 0.5) % 1 - 0.5, v = ((y / S) * n) % 1 - 0.5, r = Math.hypot(u, v), i = (y * S + x) * 4, q = r > 0.36 && v > 0 ? 255 : 225;
    d[i] = d[i + 1] = d[i + 2] = q; d[i + 3] = Math.round(255 * Math.min(1, Math.max(0, (r - 0.29) * 12)));
  }
  const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (perfMat = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.15, roughness: 0.5 }));
}
export function perfMesh(b: GeoBuffer): THREE.Mesh {
  const m = new THREE.Mesh(b.toGeometry(), perforated()); m.name = 'gk:perf'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
}
export function washMesh(b: GeoBuffer): THREE.Mesh {
  const m = new THREE.Mesh(b.toGeometry(), washMaterial()); m.name = 'gk:wash'; m.renderOrder = 2; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
}
