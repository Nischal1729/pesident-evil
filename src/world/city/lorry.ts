import * as THREE from 'three';
import { rng } from '../geom';
import { groundTop } from '../groundTop';
import { col, type DetailKey, type WorldKit } from '../kit';
import type { V2 } from '../layout';
import { terrainY } from '../terrain';
import { vehicleLight } from '../dressing/warm';
import type { CitySigns } from './pocket';

type UV = [number, number, number, number];
export interface LorryArt { horn: UV; goods: UV; permit: UV; plates: UV[] }

/** What is painted on a lorry; made once, shared by all of them. */
export const lorryArt = (S: CitySigns): LorryArt => ({
  horn: S.plate(480, 68, '#1f3f8a', '#ffd83a', [['HORN OK PLEASE', 0.54, 0.82]]),
  goods: S.plate(480, 72, '#e3b32a', '#a3201c', [['GOODS CARRIER', 0.54, 0.8]]),
  permit: S.plate(300, 44, '#8f1f1c', '#f3e6c0', [['ALL INDIA PERMIT', 0.54, 0.74]]),
  plates: ['KA 41 C 7302', 'KA 05 D 1946'].map((n) => S.plate(200, 62, '#f0c419', '#15151a', [[n, 0.54, 0.7]])),
});

const DUST = col('#8f7f63'), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Ten-wheel goods lorry with a coach-built cab, a ribbed body and a tarpaulin roped over the load. (x, z) is its middle,
 * yaw as for the props (0 drives to +z, left is +x). Inside: u to the left, y up, v ahead; 10.7 m long, 2.5 m wide.
 */
export function lorry(kit: WorldKit, S: CitySigns, art: LorryArt, x: number, z: number, yaw: number, cab: string, body: string, tarp: string, lit = false): void {
  const g0 = groundTop(x, z), base = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, g0, z), r = rng(Math.abs(Math.round(x * 13 + z * 7)) + 5);
  const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (u: number, v: number): V2 => [x + cs * u + sn * v, z - sn * u + cs * v];
  const K = col(cab), B = col(body), dark = col('#1b1c1e'), steel = col('#8d9092'), cream = col('#e6dcc0'), yel = col('#d9a51f'), red = col('#9c1f1b');
  /** Writes a three geometry into the merged buffers; dust gathers low down, undersides are in their own shade. */
  const put = (key: DetailKey, geo: THREE.BufferGeometry, m: THREE.Matrix4, c: THREE.Color, dusty = 1): void => {
    const buf = kit.buf(key, x, z), p = geo.attributes.position, n = geo.attributes.normal, M = base.clone().multiply(m), N = new THREE.Matrix3().getNormalMatrix(M), a = V(0, 0, 0), b = V(0, 0, 0), l = V(0, 0, 0), cc = new THREE.Color(), id: number[] = [];
    for (let i = 0; i < p.count; i++) {
      l.fromBufferAttribute(p, i).applyMatrix4(m); a.fromBufferAttribute(p, i).applyMatrix4(M); b.fromBufferAttribute(n, i).applyMatrix3(N).normalize();
      const low = THREE.MathUtils.clamp((1.9 - l.y) / 1.5, 0, 1), up = Math.max(0, b.y);
      cc.copy(c).lerp(DUST, dusty * (0.1 + 0.42 * low * low + 0.22 * up)); cc.multiplyScalar(b.y < -0.5 ? 0.42 : 1 - 0.3 * Math.max(0, (0.9 - l.y) / 0.9));
      const ax = Math.abs(b.x), ay = Math.abs(b.y), az = Math.abs(b.z);
      id.push(ay > ax && ay > az ? buf.vert(a.x, a.y, a.z, b.x, b.y, b.z, a.x * 0.5, a.z * 0.5, cc) : buf.vert(a.x, a.y, a.z, b.x, b.y, b.z, (ax > az ? a.z : a.x) * 0.5, a.y * 0.5, cc));
    }
    const ix = geo.index; for (let i = 0; i < (ix ? ix.count : p.count); i += 3) buf.tri(id[ix ? ix.getX(i) : i], id[ix ? ix.getX(i + 1) : i + 1], id[ix ? ix.getX(i + 2) : i + 2]);
  };
  const T = (u: number, y: number, v: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(u, y, v);
  const box = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, c: THREE.Color, rx = 0, dusty = 1, rz = 0) => put(key, new THREE.BoxGeometry(su, sy, sv), T(u, y, v, rx, 0, rz), c, dusty);
  /** Plate cut from a shape: across (drawn in u, y) or along (drawn in v, y), its edges broken. */
  const shape = (pts: V2[], holes: V2[][] = []): THREE.Shape => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(...p)))); return s; };
  const slab = (s: THREE.Shape, d: number, bev = 0.015) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 4 });
  const rr = (a0: number, b0: number, a1: number, b1: number, k = 0.07): V2[] => { const o: V2[] = []; for (const [cx, cy, s] of [[a1 - k, b0 + k, -1], [a1 - k, b1 - k, 0], [a0 + k, b1 - k, 1], [a0 + k, b0 + k, 2]] as const) for (let i = 0; i <= 3; i++) { const t = (s + i / 3) * Math.PI / 2; o.push([cx + Math.cos(t) * k, cy + Math.sin(t) * k]); } return o; };
  const ALONG = new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1); // drawn (a, y) with a = −v
  const rod = (key: DetailKey, a: [number, number, number], b: [number, number, number], rad: number, c: THREE.Color, seg = 6) => { const A = V(...a), D = V(...b).sub(A), l = D.length(); put(key, new THREE.CylinderGeometry(rad, rad, l + rad, seg, 1, true), new THREE.Matrix4().compose(A.addScaledVector(D, 0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), D.normalize()), V(1, 1, 1)), c); };

  if (lit) vehicleLight('lorry', x, g0, z, yaw, { head: true, cabin: false }, 0); // left running
  const tail = -5.3, v1 = 2.95, c0 = 3.18, c1 = 5.18, sill = 0.86, belt = 1.92, top = 2.98, fa = 4.22; // body tail … headboard; cab back … front; front axle
  // ---------------------------------------------------------------- frame, axles, wheels
  for (const s of [-1, 1]) { box('dark', s * 0.43, 0.92, -0.2, 0.09, 0.24, 10.1, dark); for (const q of [-3.9, -2.75, -1.2, 0.3, 1.8]) box('dark', 0, 0.93, q, 0.8, 0.14, 0.08, dark); }
  const tyre = new THREE.LatheGeometry([[0.285, -0.1], [0.33, -0.128], [0.44, -0.135], [0.492, -0.112], [0.505, -0.07], [0.505, 0.07], [0.492, 0.112], [0.44, 0.135], [0.33, 0.128], [0.285, 0.1]].map(([a, b]) => new THREE.Vector2(a, b)), 20);
  const dish = (o: number) => new THREE.LatheGeometry([[0.287, 0.11], [0.262, 0.1], [0.25, 0.04 + o], [0.15, 0.02 + o], [0.135, 0.02 + o], [0.13, 0.1 + o * 0.6], [0.085, 0.125 + o * 0.6], [0.0005, 0.125 + o * 0.6]].map(([a, b]) => new THREE.Vector2(a, b)), 16);
  const front = dish(0.07), rear = dish(-0.07);
  const wheel = (u: number, v: number, s: number, rim: THREE.BufferGeometry | null, steer = 0) => {
    const m = T(u, 0.5, v, 0, steer, -s * Math.PI / 2); put('dark', tyre, m, col('#1d1d1d'), 0.2); if (!rim) return; put('metal', rim, m, col('#a8503f'), 0.4);
    for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2; put('metal', new THREE.CylinderGeometry(0.017, 0.017, 0.05, 6), m.clone().multiply(T(Math.cos(t) * 0.19, rim === front ? 0.11 : -0.03, Math.sin(t) * 0.19)), steel); }
  };
  for (const s of [-1, 1]) {
    wheel(s * 1.05, fa, s, front, 0.16);
    for (const q of [-3.95, -2.7]) { wheel(s * 1.085, q, s, rear); wheel(s * 0.8, q, s, null); }
    { const a: V2[] = []; for (let i = 0; i <= 10; i++) { const t = 0.12 + (i / 10) * (Math.PI - 0.24); a.push([Math.cos(t) * 0.58, Math.sin(t) * 0.58]); } // mudguards over the pair, flaps behind
      for (const q of [-3.95, -2.7]) for (let i = 0; i < 10; i++) { const [p, o] = [a[i], a[i + 1]], ang = Math.atan2(o[1] - p[1], o[0] - p[0]); box('dark', s * 0.94, 0.5 + (p[1] + o[1]) / 2, q + (p[0] + o[0]) / 2, 0.6, 0.012, Math.hypot(o[0] - p[0], o[1] - p[1]) + 0.01, dark, -ang); } }
    box('dark', s * 0.95, 0.5, -4.62, 0.56, 0.52, 0.014, col('#242424')); box('paint', s * 0.95, 0.29, -4.63, 0.56, 0.05, 0.014, yel);
  }
  for (const q of [-3.95, -2.7, fa]) { rod('dark', [-1.0, 0.5, q], [1.0, 0.5, q], 0.075, dark, 8); } for (const q of [-3.95, -2.7]) put('dark', new THREE.SphereGeometry(0.2, 10, 8), T(0, 0.5, q), dark);
  for (const s of [-1, 1]) for (const [q, l] of [[-3.32, 2.3], [fa, 1.5]]) for (let k = 0; k < 4; k++) box('dark', s * 0.43, 0.78 - k * 0.022, q, 0.08, 0.018, l - k * 0.32, col('#3a3532'));
  put('metal', new THREE.CylinderGeometry(0.29, 0.29, 1.15, 16), T(-0.86, 0.79, 1.75, Math.PI / 2), col('#7f8486')); for (const q of [1.4, 2.1]) put('dark', new THREE.CylinderGeometry(0.297, 0.297, 0.05, 16, 1, true), T(-0.86, 0.79, q, Math.PI / 2), dark); // diesel tank
  put('paint', slab(shape(rr(-0.4, -0.22, 0.4, 0.22, 0.03)), 0.42), T(0.72, 0.83, 1.95, 0, Math.PI / 2).multiply(T(0, 0, -0.1)), K.clone().multiplyScalar(0.7)); // tool box
  put('dark', tyre, T(0.0, 0.62, 0.2), col('#1d1d1d'), 0.3); // the spare lies under the frame
  for (const s of [-1, 1]) { for (const y of [0.55, 0.83]) box('paint', s * 1.17, y, -0.38, 0.035, 0.1, 3.05, y > 0.7 ? yel : col('#d8d2c2')); for (const q of [-1.7, -0.4, 0.95]) box('dark', s * 1.14, 0.83, q, 0.03, 0.72, 0.05, dark); } // side guards
  // ---------------------------------------------------------------- body: bearers, boards between posts, headboard, tail gate
  const fl = 1.27, hb = 2.72, L = v1 - tail, mid = (v1 + tail) / 2, nP = 9, frame = K.clone().lerp(yel, 0.0);
  for (let k = 0; k < 11; k++) box('wood', 0, fl - 0.09, tail + 0.25 + ((L - 0.5) * k) / 10, 2.36, 0.11, 0.09, col('#5a4630'));
  box('wood', 0, fl, mid, 2.38, 0.07, L, col('#6a5338'));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const h = (hb - fl) / 5, c = B.clone().multiplyScalar(0.86 + r() * 0.24); if (k === 2) c.copy(cream).multiplyScalar(0.9); box('paint', s * 1.185, fl + h * (k + 0.5), mid, 0.04, h - 0.014, L - 0.04, c, 0, 0.9); }
    for (let k = 0; k < nP; k++) { const q = tail + 0.05 + ((L - 0.1) * k) / (nP - 1); box('paint', s * 1.222, (fl + hb) / 2 - 0.05, q, 0.05, hb - fl + 0.16, 0.085, frame, 0, 0.8); if (k % 2) { box('metal', s * 1.25, hb - 0.24, q, 0.03, 0.05, 0.13, steel); } rod('metal', [s * 1.25, fl - 0.02, q + 0.06], [s * 1.25, fl - 0.1, q - 0.06], 0.008, steel, 5); }
    box('paint', s * 1.2, hb + 0.03, mid, 0.1, 0.07, L, frame); box('paint', s * 1.215, fl - 0.04, mid, 0.05, 0.13, L, yel.clone().multiplyScalar(0.92));
    for (let k = 0; k < nP - 1; k++) { const q = tail + 0.05 + ((L - 0.1) * (k + 0.5)) / (nP - 1), d = k % 2 ? red : yel; put('paint', new THREE.BoxGeometry(0.02, 0.17, 0.17), T(s * 1.2, fl + (hb - fl) / 2, q, Math.PI / 4), d, 0.7); } // painted lozenges
    for (let k = 0; k < 5; k++) box('paint', s * 1.245, fl - 0.04, tail + 0.7 + k * 1.75, 0.008, 0.05, 0.26, k % 2 ? col('#d9d4c8') : red, 0, 0.3);
  }
  box('paint', 0, 2.06, v1 - 0.02, 2.36, 1.6, 0.05, B.clone().multiplyScalar(0.8)); for (const u of [-1.1, -0.4, 0.4, 1.1]) box('paint', u, 2.1, v1 + 0.03, 0.08, 1.7, 0.05, frame); box('paint', 0, 2.95, v1, 2.46, 0.08, 0.1, frame);
  for (let k = 0; k < 4; k++) { const h = (hb - fl) / 4; box('paint', 0, fl + h * (k + 0.5), tail, 2.34, h - 0.014, 0.05, k === 1 ? cream.clone().multiplyScalar(0.9) : B.clone().multiplyScalar(0.88 + r() * 0.2)); }
  for (const u of [-1.16, -0.56, 0, 0.56, 1.16]) box('paint', u, (fl + hb) / 2, tail - 0.045, 0.08, hb - fl + 0.06, 0.05, frame); box('paint', 0, hb + 0.03, tail - 0.01, 2.46, 0.07, 0.1, frame);
  for (const u of [-0.86, 0.86]) { rod('metal', [u, hb - 0.3, tail - 0.08], [u, fl + 0.2, tail - 0.08], 0.011, steel); box('metal', u, hb - 0.28, tail - 0.07, 0.12, 0.06, 0.05, steel); }
  box('paint', 0, 1.1, tail - 0.05, 2.44, 0.26, 0.08, K); // board under the gate: what every lorry says, lamps at its ends
  for (const s of [-1, 1]) { box(lit ? 'battery' : 'paint', s * 1.04, 1.1, tail - 0.1, 0.13, 0.13, 0.035, col(lit ? '#c8140c' : '#a50f12'), 0, lit ? 0 : 0.2); box('paint', s * 0.9, 1.1, tail - 0.1, 0.11, 0.11, 0.035, col('#d9780c'), 0, 0.2); box('dark', s * 0.72, 0.72, tail + 0.05, 0.07, 0.5, 0.08, dark); }
  for (let k = 0; k < 10; k++) box('paint', -1.1 + k * 0.2445, 0.52, tail + 0.02, 0.243, 0.13, 0.07, k % 2 ? dark : yel, 0, 0.7);
  // ---------------------------------------------------------------- load under a tarpaulin, tied down
  {
    const nu = 14, nv = 26, lump = Array.from({ length: 24 }, () => [r() * 2 - 1, r(), r()]), pos: number[] = [], idx: number[] = [], skirt = 0.34, tc = col(tarp);
    const hump = (a: number, b: number) => { const e = Math.min(1, Math.min(b, 1 - b) * 5.5); let h = (0.3 + 0.42 * Math.sqrt(e * (2 - e))) * (1 - 0.5 * Math.abs(a) ** 3.2); for (const [p, q, w] of lump) h += 0.075 * (w + 0.3) * Math.exp(-(((a - p) * 1.2) ** 2 + ((b - q) * 8.4) ** 2) / 0.32) * e; return h - 0.045 * Math.abs(Math.sin(b * Math.PI * 8)) ** 14 * (1 + Math.abs(a)); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const b = j / nv, a = (i / nu) * 2 - 1, k = Math.min(1, Math.abs(a) / 0.82), out = Math.max(0, (Math.abs(a) - 0.82) / 0.18), fold = Math.sin(b * 61 + a * 3) * 0.014 * out;
      pos.push(Math.sign(a) * (k * 1.19 + (out > 0 ? 0.085 + fold : 0)), hb + 0.05 + (out > 0 ? 0.02 - out * (skirt + 0.06 * Math.abs(Math.sin(b * Math.PI * 8))) + hump(Math.sign(a) * 1, b) * (1 - out) ** 2 * 0.9 : hump(Math.sign(a) * k, b)), tail - 0.03 + (L - 0.0) * b);
      if (i < nu && j < nv) { const q = j * (nu + 1) + i; idx.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); put('paint', geo, T(0, 0, 0), tc, 1.15);
    for (const e of [0, 1]) { const q = tail - 0.03 + L * e, cap: number[] = [], ci: number[] = []; for (let i = 0; i <= nu; i++) { const o = (e ? nv : 0) * (nu + 1) + i; cap.push(pos[o * 3], pos[o * 3 + 1], q, pos[o * 3], hb - 0.12, q - (e ? -0.03 : 0.03)); if (i < nu) { const a = i * 2; ci.push(...(e ? [a, a + 1, a + 2, a + 2, a + 1, a + 3] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cap, 3)); cg.setIndex(ci); cg.computeVertexNormals(); put('paint', cg, T(0, 0, 0), tc.clone().multiplyScalar(0.85), 1); }
    const rope = col('#b9a779'), P = (a: number, b: number): [number, number, number] => [a * 1.19, hb + 0.085 + hump(a, b), tail + L * b];
    for (let k = 0; k < 8; k++) { const f = (k + 0.5) / 8, g = f + (k % 2 ? 0.055 : -0.055); let p: [number, number, number] = [1.285, hb - 0.24, tail + L * f]; for (let i = 0; i <= 14; i++) { const a = 1 - i / 7, q = P(a, THREE.MathUtils.clamp(f + (g - f) * Math.sin((i / 14) * Math.PI), 0.02, 0.98)); rod('wood', p, q, 0.011, rope, 4); p = q; } rod('wood', p, [-1.285, hb - 0.24, tail + L * f], 0.011, rope, 4); }
  }
  // ---------------------------------------------------------------- cab: coach-built, upright, two panes in front
  const arch: V2[] = []; for (let i = 0; i <= 10; i++) { const t = Math.PI - (i / 10) * Math.PI; arch.push([fa + Math.cos(t) * 0.64, Math.max(sill, 0.5 + Math.sin(t) * 0.64)]); }
  const lean = 0.1, side = [[c0, sill], ...arch, [c1, sill], [c1, belt], [c1 - lean, top - 0.06], [c1 - lean - 0.06, top], [c0 + 0.04, top], [c0, top - 0.05]].map(([v, y]) => [-v, y] as V2);
  const win = [rr(-(c1 - 0.2), belt + 0.06, -(fa - 0.28), top - 0.2), rr(-(fa - 0.42), belt + 0.06, -(c0 + 0.14), top - 0.2)];
  for (const s of [-1, 1]) {
    put('paint', slab(shape(side, win), 0.04), new THREE.Matrix4().makeTranslation(s > 0 ? 1.15 : -1.19, 0, 0).multiply(ALONG), K, 0.75);
    box('glass', s * 1.155, (belt + top) / 2 - 0.05, (c0 + c1) / 2 - 0.04, 0.014, 0.9, 1.86, col('#1c272b'), 0, 0.25);
    for (const q of [c1 - 0.14, fa - 0.35]) box('dark', s * 1.209, (sill + 0.34 + top) / 2 - 0.06, q, 0.004, top - sill - 0.52, 0.012, dark, 0, 0); box('dark', s * 1.209, top - 0.13, (c1 - 0.14 + fa - 0.35) / 2, 0.004, 0.012, c1 + 0.21 - fa, dark, 0, 0);
    box('metal', s * 1.222, belt - 0.14, fa - 0.22, 0.025, 0.03, 0.15, steel); box('paint', s * 1.208, belt - 0.36, (c0 + c1) / 2, 0.01, 0.16, c1 - c0 - 0.06, yel, 0, 0.6); box('paint', s * 1.21, belt - 0.5, (c0 + c1) / 2, 0.01, 0.05, c1 - c0 - 0.06, red, 0, 0.6);
    box('dark', s * 1.1, 0.62, fa - 0.82, 0.2, 0.03, 0.34, dark); box('dark', s * 1.18, 0.72, fa - 0.66, 0.02, 0.2, 0.03, dark); // step
    { const t: V2[] = arch.map(([v, y]) => [v, y + 0.0]); for (let i = 0; i < t.length - 1; i++) rod('dark', [s * 1.2, t[i][1], t[i][0]], [s * 1.2, t[i + 1][1], t[i + 1][0]], 0.02, dark, 5); }
    rod('dark', [s * 1.19, top - 0.24, c1 - 0.06], [s * 1.5, top - 0.3, c1 + 0.16], 0.011, dark); rod('dark', [s * 1.19, belt + 0.1, c1 - 0.02], [s * 1.5, top - 0.72, c1 + 0.16], 0.011, dark); rod('dark', [s * 1.5, top - 0.26, c1 + 0.16], [s * 1.5, top - 0.76, c1 + 0.16], 0.011, dark);
    put('dark', slab(shape(rr(-0.1, -0.19, 0.1, 0.19, 0.04)), 0.035, 0.01), T(s * 1.5, top - 0.5, c1 + 0.12, 0, s * 0.18), dark, 0.3); box('glass', s * 1.5, top - 0.5, c1 + 0.105, 0.17, 0.33, 0.008, col('#8fa0a8'), 0, 0.1);
  }
  box('paint', 0, (sill + top) / 2, c0 + 0.02, 2.3, top - sill - 0.06, 0.05, K.clone().multiplyScalar(0.8)); box('glass', 0, belt + 0.45, c0 - 0.012, 1.1, 0.42, 0.012, col('#1c272b')); box('dark', 0, sill - 0.02, (c0 + c1) / 2, 2.2, 0.05, c1 - c0 - 0.1, dark);
  const tilt = Math.atan2(lean, top - belt), F = (u: number, y: number, d = 0) => T(u, belt + (y - belt) * Math.cos(tilt) + d * Math.sin(tilt), c1 - (y - belt) * Math.sin(tilt) + d * Math.cos(tilt), -tilt);
  put('paint', slab(shape(rr(-1.19, sill - 0.1, 1.19, belt, 0.03)), 0.03), T(0, 0, c1 - 0.02), K, 0.75);
  put('paint', slab(shape(rr(-1.19, -0.02, 1.19, top - belt, 0.06), [rr(-1.06, 0.1, -0.035, 0.84, 0.09), rr(0.035, 0.1, 1.06, 0.84, 0.09)]), 0.03), T(0, belt, c1 - 0.02, -tilt), K, 0.6);
  for (const s of [-1, 1]) {
    put('glass', new THREE.PlaneGeometry(1.06, 0.78), F(s * 0.55, belt + 0.47, 0.004), col('#1a2529'), 0.2);
    for (const [a, b] of [[rr(-0.515, -0.375, 0.515, 0.375, 0.09), 0.03]] as [V2[], number][]) put('dark', slab(shape(a, [rr(-0.515 + b, -0.375 + b, 0.515 - b, 0.375 - b, 0.07)]), 0.012, 0), F(s * 0.5475, belt + 0.47, 0.022), dark, 0.2); // rubber
    rod('dark', F(s * 0.5, belt + 0.06, 0.04).elements.slice(12, 15) as [number, number, number], F(s * 0.5 + 0.34, belt + 0.34, 0.035).elements.slice(12, 15) as [number, number, number], 0.008, dark, 4); rod('dark', F(s * 0.5 + 0.14, belt + 0.19, 0.03).elements.slice(12, 15) as [number, number, number], F(s * 0.5 + 0.46, belt + 0.46, 0.03).elements.slice(12, 15) as [number, number, number], 0.01, dark, 4); // wipers
    // lamps in a dark panel, indicator over them
    put('dark', slab(shape(rr(-0.25, -0.13, 0.25, 0.13, 0.04)), 0.03, 0.012), T(s * 0.86, 1.13, c1 + 0.03), dark, 0.3);
    for (const d of [-0.115, 0.115]) { put('metal', new THREE.TorusGeometry(0.09, 0.013, 6, 18), T(s * 0.86 + d, 1.13, c1 + 0.085), steel, 0.3); put(lit ? 'battery' : 'glass', new THREE.SphereGeometry(0.2, 14, 4, 0, Math.PI * 2, 0, 0.45), T(s * 0.86 + d, 1.13, c1 + 0.085 - 0.172, Math.PI / 2), lit ? col('#ffdca8') : col('#d4dade'), lit ? 0 : 0.25); }
    box('paint', s * 1.0, 1.37, c1 + 0.045, 0.2, 0.09, 0.03, col('#d9780c'), 0, 0.2);
  }
  put('dark', slab(shape(rr(-0.53, -0.27, 0.53, 0.27, 0.05)), 0.02, 0.01), T(0, 1.3, c1 + 0.025), dark, 0.3); for (let k = 0; k < 6; k++) box('metal', 0, 1.09 + k * 0.083, c1 + 0.065, 0.98, 0.022, 0.03, steel, 0.5, 0.5);
  for (const u of [-0.27, 0, 0.27]) box('metal', u, 1.3, c1 + 0.07, 0.018, 0.5, 0.03, steel, 0, 0.5);
  box('paint', 0, belt - 0.17, c1 + 0.03, 2.3, 0.16, 0.01, yel, 0, 0.6); box('paint', 0, belt - 0.3, c1 + 0.03, 2.3, 0.05, 0.01, red, 0, 0.6);
  for (let k = 0; k < 10; k++) box('paint', -1.11 + k * 0.2467, 0.68, c1 + 0.16, 0.2455, 0.24, 0.1, k % 2 ? dark : yel, 0, 0.7); box('dark', 0, 0.68, c1 + 0.08, 2.4, 0.16, 0.08, dark);
  for (const u of [-0.5, 0.5]) box('metal', u, 0.5, c1 + 0.12, 0.05, 0.12, 0.03, steel);
  // roof, board over the screen, rack with the driver's things
  put('paint', slab(shape(rr(-1.13, -0.95, 1.13, 0.95, 0.14)), 0.05, 0.045), T(0, top + 0.02, (c0 + c1) / 2 - 0.03, -Math.PI / 2), K, 0.9);
  box('paint', 0, top + 0.03, c1 + 0.1, 2.34, 0.03, 0.36, K.clone().multiplyScalar(0.85), 0.16); put('paint', slab(shape(rr(-1.02, 0, 1.02, 0.34, 0.05)), 0.03, 0.01), T(0, top + 0.1, c1 - 0.14, -0.03), yel, 0.5);
  for (const u of [-1.0, -0.5, 0, 0.5, 1.0]) rod('metal', [u, top + 0.08, c0 + 0.12], [u, top + 0.27, c0 + 0.12], 0.012, steel, 5); for (const q of [c0 + 0.12, c1 - 0.35]) rod('metal', [-1.02, top + 0.27, q], [1.02, top + 0.27, q], 0.014, steel, 5); for (const u of [-1.02, 1.02]) rod('metal', [u, top + 0.27, c0 + 0.12], [u, top + 0.27, c1 - 0.35], 0.014, steel, 5);
  put('plaster', new THREE.CapsuleGeometry(0.15, 0.8, 3, 10), T(-0.25, top + 0.22, c0 + 0.6, 0, 0, Math.PI / 2 + 0.06), col('#5d6a4c')); put('wood', new THREE.CylinderGeometry(0.16, 0.16, 0.1, 12), T(0.7, top + 0.13, c0 + 0.7), col('#a8925f'));
  // ---------------------------------------------------------------- lettering
  const sign = (uv: UV, u: number, y: number, v: number, w: number, h: number, f: number) => { const p = at(u, v); S.put(uv, p[0], terrainY(p[0], p[1]) + g0 + y, p[1], w, h, sn * f, cs * f); };
  sign(art.goods, 0, top + 0.27, c1 - 0.085, 1.9, 0.285, 1); sign(art.permit, 0, belt - 0.17, c1 + 0.042, 1.0, 0.147, 1); const plate = art.plates[x > 0 ? 0 : 1];
  sign(plate, 0, 0.68, c1 + 0.215, 0.5, 0.155, 1);
  sign(art.horn, 0, 1.1, tail - 0.096, 1.55, 0.22, -1); sign(plate, 0.62, 0.72, tail - 0.02, 0.5, 0.155, -1);
  kit.collision.addPolygon([at(-1.25, -5.4), at(1.25, -5.4), at(1.25, 5.45), at(-1.25, 5.45)], 4.2, 'metal', 'wall');
}
