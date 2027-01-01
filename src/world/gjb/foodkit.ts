import * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { col } from '../kit';
import type { V2 } from '../layout';
import { mainsPowered } from '../materials';
import { pieceAt, pieceTurned } from '../dressing/furniture';
import type { GroupKit } from './util';

/**
 * Furniture and fittings of the GJB food hall (foodhall.ts). Chairs, tables, pots and plates are models of the furniture kit (furniture/dining.ts), put in
 * place here; square light rings, ribbed counters, jali railings, wall lamps with their light on the granite are drawn into the hall's own buffers. Sources: SmHnHHxbpaE 16:24–17:28, tour 16:38–16:42, cFQA 11:16–11:36.
 */
export const K = {
  chair: col('#4a4e52'), chairLeg: col('#3b3e42'), steel: col('#3c4045'), top: col('#52443a'), topDark: col('#6f5a46'),
  black: col('#17191b'), rib: col('#24272a'), slab: col('#2c2d2f'), inox: col('#aeb4b8'), bench: col('#b8532c'), red: col('#b3221f'), white: col('#eceae4'),
};
/** brown boards of the tables, lighter ones, oak in the railed room */
export const TOP_BROWN = 0x544840, TOP_PALE = 0x7a6450, TOP_OAK = 0x624c3a;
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
export const pot = (x: number, y: number, z: number, r: number, h: number): void => pieceAt(`pot_cook~${r}~${+h.toFixed(3)}`, x, y, z, x * 7 + z * 3);
export const plates = (x: number, y: number, z: number, n: number): void => pieceAt(`plates_pile~${n}`, x, y, z, x * 5 + z);
/** Gas range with two burners, pots on it; the cook at −x. */
export function range(x: number, y: number, z: number): void { pieceAt('stove_gas', x, y, z, -Math.PI / 2); pot(x + 0.02, y + 0.125, z - 0.19, 0.17, 0.2); pot(x + 0.02, y + 0.125, z + 0.19, 0.14, 0.12); }

/** A chair at a table on the floor y. Day two: most are pushed back, `mess` of them lie on the floor or are gone. */
export function chair(x: number, y: number, z: number, yaw: number, mess = 0.35): void {
  const a = hash(x, z, 1), b = hash(x, z, 2), c = hash(x, z, 3);
  if (a < mess * 0.3) return;
  if (a < mess * 0.62) { const back = 0.2 + b * 0.3, px = x - Math.sin(yaw) * back, pz = z - Math.cos(yaw) * back; if (c < 0.5) pieceTurned('chair_net', px, y + 0.285, pz, yaw + (b - 0.5) * 1.8, -Math.PI / 2 + 0.06); else pieceTurned('chair_net', px, y + 0.285, pz, yaw + b * 6, 0, Math.PI / 2 - 0.05); return; }
  const push = b * (0.05 + mess * 0.3);
  pieceAt('chair_net', x - Math.sin(yaw) * push, y, z - Math.cos(yaw) * push, yaw + (c - 0.5) * (b < 0.3 ? 2.4 : 0.5) * mess * 1.4);
}
/** Table with a laminate top on steel loops, long side along x when `yaw` is 0. */
export const table = (x: number, y: number, z: number, yaw: number, len = 1.8, w = 0.8, c = TOP_BROWN): void => pieceAt(`table_loop~${len}~${w}`, x, y, z, yaw, c);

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

/** Ceiling fan as they hang here: dark, its blades at height y, on a rod from the ceiling. */
export function darkFan(g: GroupKit, x: number, y: number, z: number, seed: number, ceil: number): void { pieceAt('fan_ceiling', x, y + 0.5, z, seed, 0x3c4044, false); if (ceil > y + 0.5) g.b('paint').cylinder(x, y + 0.42, z, 0.011, ceil - y - 0.42, 8, col('#3c4044')); }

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
  g.b('paint').cylinder(x + nx * 0.1, y - 0.13, z + nz * 0.1, 0.045, 0.26, 16, K.black); g.box('paint', x + nx * 0.04, y, z + nz * 0.04, nx ? 0.08 : 0.05, 0.05, nz ? 0.08 : 0.05, 0, K.black);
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
