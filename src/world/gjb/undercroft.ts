import * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { hash2 } from '../geom';
import { col, type WorldKit } from '../kit';
import type { V2 } from '../layout';
import { C } from './rooms';
import { segPoly, type GroupKit } from './util';

/** Colours and pieces shared by the rooms on GJB's ground floor under the plaza and the Quad (admission.ts, sportshall.ts). */
export const U = {
  WHITE: col('#efeeea'), GRAN: col('#b4b3ad'), SPECK: col('#8f8e89'), STEP: col('#87857f'), DARK: col('#33353a'), SLATE: col('#5d6877'), SLATE_DK: col('#3c434e'), BLACK: col('#15171b'),
  RAIL: col('#2f343b'), TERRA: col('#7f3a2b'), TRACK: col('#571a1e'), OAK: col('#d2ae74'), OAK_LT: col('#dfc08a'), OAK_DK: col('#4a2c1c'), SLAT: col('#7d6250'),
};
export const V3 = (x: number, y: number, z: number): [number, number, number] => [x, y, z];

/** Axis-aligned wall from (x0, z0) to (x1, z1), y0 … y1, solid unless `solid` is false. */
export function block(kit: WorldKit, key: 'granite' | 'white' | 'stone' | 'flamed' | 'concrete' | 'polished', x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, c: THREE.Color, solid = true, tag = 'wall', uv = 0.5): void {
  kit.box(key, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, c, uv);
  if (solid) kit.collision.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y1 - y0, 'concrete', tag, y0);
}

/**
 * The building's parapet round its openings: speckled granite foot, white wall, granite cap, two black rails on posts.
 * The line a → b is its middle; `side` = the one that has the granite foot (+1 left of a → b), the other is white down to the drop.
 */
export function parapet(kit: WorldKit, a: V2, b: V2, y: number, side: number, up = 0.72): void {
  const t = 0.24, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  kit.segBox('granite', a, b, y, y + 0.3, 0.04, U.SPECK, side * (t / 2 + 0.01), 0, 0.5); kit.segBox('white', a, b, y, y + up, t, U.WHITE, 0, 0, 0.5);
  kit.segBox('granite', a, b, y + up, y + up + 0.05, t + 0.06, U.SPECK, 0, 0, 0.5);
  for (const h of [0.24, 0.46]) kit.segBox('metal', a, b, y + up + h - 0.025, y + up + h + 0.025, 0.05, U.RAIL);
  const n = Math.max(1, Math.round(L / 1.75));
  for (let i = 0; i <= n; i++) { const s = 0.06 + ((L - 0.12) * i) / n; kit.box('metal', a[0] + ux * s, y + up + 0.26, a[1] + uz * s, 0.07, 0.46, 0.07, 0, U.RAIL); }
  kit.collision.addPolygon(segPoly(a, b, t + 0.04), up + 0.5, 'concrete', 'parapet', y);
}

/** Handrail on a wall from a to b (both points in space). */
export function handrail(kit: WorldKit, a: [number, number, number], b: [number, number, number]): void {
  kit.buf('metal', a[0], a[2]).beam(a, b, 0.045, 0.045, U.RAIL);
}

/** Shut flush door with narrow panes in a dark frame on a wall face at p, seen from the side n points to; w = 1.0 single, 1.8 double. */
export function shutDoor(g: GroupKit, p: V2, n: V2, y: number, w: number, leaf: THREE.Color, h = 2.3, pane = true): void {
  const tx = Math.abs(n[1]), tz = Math.abs(n[0]);
  const box = (key: 'white' | 'metal' | 'dark' | 'glass', along: number, yc: number, k: number, sa: number, sy: number, sk: number, c: THREE.Color) =>
    g.box(key, p[0] + tx * along + n[0] * k, y + yc, p[1] + tz * along + n[1] * k, tx ? sa : sk, sy, tx ? sk : sa, 0, c);
  box('white', 0, h / 2, 0.015, w, h, 0.03, leaf);
  for (const s of [-1, 1]) box('metal', s * (w / 2 + 0.03), h / 2 + 0.03, 0.03, 0.06, h + 0.06, 0.06, U.RAIL);
  box('metal', 0, h + 0.03, 0.03, w, 0.06, 0.06, U.RAIL);
  const two = w > 1.3;
  if (two) box('dark', 0, h / 2, 0.034, 0.012, h - 0.04, 0.01, U.BLACK);
  for (const s of two ? [-1, 1] : [1]) {
    if (pane) box('dark', two ? s * 0.3 : 0.22, 1.5, 0.033, 0.14, 0.8, 0.012, U.BLACK);
    box('metal', two ? s * 0.1 : 0.38, 1.05, 0.07, 0.03, 0.3, 0.03, C.steelLight);
  }
}

/** Flat diamond (a square on its tip) standing `d` off a wall at p; n = the wall's normal. */
export function diamond(B: GeoBuffer, p: [number, number, number], n: V2, r: number, d: number, c: THREE.Color): void {
  const tx = -n[1], tz = n[0], q = (k: number, off: number): [number, number, number] => { const a = (k * Math.PI) / 2, u = Math.cos(a) * r, v = Math.sin(a) * r; return [p[0] + tx * u + n[0] * off, p[1] + v, p[2] + tz * u + n[1] * off]; };
  const ids = [0, 1, 2, 3].map((k) => { const e = q(k, d); return B.vert(e[0], e[1], e[2], n[0], 0, n[1], 0, 0, c); });
  quadOut(B, ids, [0, 1, 2, 3].map((k) => q(k, d)), V3(n[0], 0, n[1]));
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) * Math.PI) / 2, u = Math.cos(a), v = Math.sin(a), N = V3(tx * u, v, tz * u), pts = [q(k, 0), q(k + 1, 0), q(k + 1, d), q(k, d)];
    quadOut(B, pts.map((e) => B.vert(e[0], e[1], e[2], N[0], N[1], N[2], 0, 0, c)), pts, N);
  }
}
function quadOut(B: GeoBuffer, ids: number[], p: [number, number, number][], n: [number, number, number]): void {
  const a = p[0], b = p[1], c = p[2], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const d = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2];
  if (d > 0) B.quad(ids[0], ids[1], ids[2], ids[3]); else B.quad(ids[0], ids[3], ids[2], ids[1]);
}

const ICO = new THREE.IcosahedronGeometry(1, 1).attributes.position as THREE.BufferAttribute;
/** Faceted lump (a dented low-poly ball): centre, half sizes, turn about y, lean about x; flat shaded, every facet a different grey: crumpled chrome. */
export function lump(B: GeoBuffer, c: [number, number, number], r: [number, number, number], yaw: number, lean: number, dent: number, paint: THREE.Color, seed = 1): void {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lean, yaw, 0, 'YXZ')).scale(new THREE.Vector3(...r)).setPosition(c[0], c[1], c[2]);
  const P = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), o = new THREE.Vector3(...c), k = new THREE.Vector3();
  for (let i = 0; i < ICO.count; i += 3) {
    for (let j = 0; j < 3; j++) { P[j].fromBufferAttribute(ICO, i + j); const h = hash2(Math.round(P[j].x * 50) + seed * 7.3, Math.round(P[j].y * 50) * 3.1 + Math.round(P[j].z * 50)); P[j].multiplyScalar(1 - dent * h).applyMatrix4(m); }
    n.copy(P[1]).sub(P[0]).cross(k.copy(P[2]).sub(P[0])).normalize();
    const h = hash2(i * 0.37 + seed, seed * 5.1), q = paint.clone().multiplyScalar(h < 0.3 ? 0.08 + h * 0.5 : h < 0.62 ? 0.4 + h * 0.3 : 1);
    const id = P.map((p) => B.vert(p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, q));
    if (k.copy(P[0]).sub(o).dot(n) > 0) B.tri(id[0], id[1], id[2]); else B.tri(id[0], id[2], id[1]);
  }
}
