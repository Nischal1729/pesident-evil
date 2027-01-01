import * as THREE from 'three';
import type { GeoBuffer } from './buildings';
import { pieceAt } from './dressing/furniture';
import { furnitureGeometry } from './furniture/kit';
import { furnitureMaterial } from './furniture/material';
import { rng } from './geom';
import { col, type WorldKit } from './kit';
import { potMix } from './vegetation/garden/choose';
import type { V2 } from './layout';

/**
 * Small geometry helpers shared by the MRD / BE-block / Open Air Theatre builders (mrd.ts, bblock.ts, oat.ts).
 * Everything writes into the kit's merged, chunked detail buffers (no extra draw calls).
 */
export type P3 = [number, number, number];

/** Planar quad with an explicit normal; the winding is fixed up so the face points along `n`. */
export function quad3(b: GeoBuffer, p: P3[], n: P3, c?: THREE.Color, uvScale = 0.5): void {
  const e1x = p[1][0] - p[0][0], e1y = p[1][1] - p[0][1], e1z = p[1][2] - p[0][2];
  const e2x = p[2][0] - p[0][0], e2y = p[2][1] - p[0][1], e2z = p[2][2] - p[0][2];
  const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
  const q = cx * n[0] + cy * n[1] + cz * n[2] < 0 ? [p[0], p[3], p[2], p[1]] : p;
  // world-space UVs: horizontal faces use xz, vertical faces use (along, y)
  const horiz = Math.abs(n[1]) > 0.7;
  const ids = q.map((v) => b.vert(v[0], v[1], v[2], n[0], n[1], n[2], (horiz ? v[0] : v[0] * Math.abs(n[2]) + v[2] * Math.abs(n[0])) * uvScale, (horiz ? -v[2] : v[1]) * uvScale, c));
  b.quad(ids[0], ids[1], ids[2], ids[3]);
}

/** Outward unit normal of edge a→b of polygon `poly` (the side away from the polygon centroid). */
export function outwardNormal(poly: V2[], a: V2, b: V2): V2 {
  let cx = 0, cz = 0;
  for (const p of poly) { cx += p[0]; cz += p[1]; }
  cx /= poly.length; cz /= poly.length;
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  let nx = -dz / l, nz = dx / l;
  if ((cx - (a[0] + b[0]) / 2) * nx + (cz - (a[1] + b[1]) / 2) * nz > 0) { nx = -nx; nz = -nz; }
  return [nx, nz];
}

const RUBBLE = ['#6f6a62', '#7d776d', '#5f5b55', '#8a8378', '#746b5f', '#666159'].map((h) => col(h));

/** One split stone of a wall, its foot at (c, y): an uneven front that stands out, sloping off to edges that are not straight. */
function split(b: GeoBuffer, c: V2, u: V2, n: V2, y: number, w: number, h: number, d: number, k: number, r: () => number, tone: THREE.Color): void {
  const P = (s: number, t: number, o: number) => new THREE.Vector3(c[0] + u[0] * s + n[0] * o, y + t, c[1] + u[1] * s + n[1] * o), j = (q: number) => (r() - 0.5) * q * k, W = w / 2, e = Math.min(0.05 * k, h * 0.2);
  const mid = (0.2 + r() * 0.6) * w - W, O: [number, number][] = [[-W, 0], [mid, j(0.03)], [W, 0], [W + j(0.02), h * (0.4 + r() * 0.2)], [W, h], [-mid, h + j(0.03)], [-W, h], [-W + j(0.02), h * (0.4 + r() * 0.2)]];
  const back = O.map(([s, t]) => P(s, t, -0.01)), rim = O.map(([s, t]) => P(s * (1 - (2 * e) / w) + j(0.035), Math.min(h - e * 0.6, Math.max(e * 0.6, t)) + j(0.025), d * (0.84 + r() * 0.16))), top = P(j(0.3) * W, h * (0.4 + r() * 0.2), d * (0.94 + r() * 0.12));
  const tri = (A: THREE.Vector3, B: THREE.Vector3, C: THREE.Vector3): void => { let m = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); if (m.x * n[0] + m.z * n[1] < 0) { m = m.negate(); [B, C] = [C, B]; } const v = [A, B, C].map((p) => b.vert(p.x, p.y, p.z, m.x, m.y, m.z, (p.x * u[0] + p.z * u[1]) * 0.5, p.y * 0.5, tone)); b.tri(v[0], v[1], v[2]); };
  for (let i = 0; i < 8; i++) { const q = (i + 1) % 8; tri(back[i], back[q], rim[q]); tri(back[i], rim[q], rim[i]); tri(rim[i], rim[q], top); }
}
/**
 * Rough-dressed grey granite retaining wall (the OAT / MRD plinth walls): a mortar-coloured core plus courses of
 * irregular protruding blocks on the face that points along `n` (unit, plan). `a`→`b` is the face line.
 */
export function rubbleWall(kit: WorldKit, a: V2, b: V2, n: V2, y0: number, y1: number, seed: number, thick = 0.5, k = 1): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const ux = dx / len, uz = dz / len;
  const rot = Math.atan2(-dz, dx);
  // core (set back a little so the blocks read), mortar colour
  kit.box('stone', (a[0] + b[0]) / 2 - n[0] * thick / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2 - n[1] * thick / 2, len, y1 - y0, thick, rot, col(k < 1 ? '#a39c8f' : '#8c877d'), 0.5);
  const buf = kit.buf('stone', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const r = rng(seed);
  let row = 0;
  for (let y = y0 + 0.02; y < y1 - 0.12; row++) {
    const h = Math.min(y1 - y - 0.03, (0.32 + r() * 0.22) * k);
    let s = row % 2 ? -0.35 * r() : 0;
    while (s < len - 0.1) {
      const w = (0.55 + r() * 0.7) * k;
      const s0 = Math.max(0, s), s1 = Math.min(len, s + w);
      if (s1 - s0 > 0.12) {
        const cs = (s0 + s1) / 2;
        const ww = s1 - s0 - 0.035;
        const d = (0.05 + r() * 0.07) * k;
        split(buf, [a[0] + ux * cs, a[1] + uz * cs], [ux, uz], n, y + 0.006, ww, h - 0.022, d + 0.012, k, r, RUBBLE[Math.floor(r() * RUBBLE.length)].clone().multiplyScalar((0.9 + r() * 0.2) * (k < 1 ? 1.55 : 1)));
      }
      s += w;
    }
    y += h;
  }
}

/** Wall of low courses of split stone (surfaces/coursed.ts), its face along a→b towards `n`; the same arguments as rubbleWall. */
export function coursedWall(kit: WorldKit, a: V2, b: V2, n: V2, y0: number, y1: number, thick = 0.34, c = COURSED): void {
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1) return;
  const o = -thick / 2; kit.segBox('coursed', [a[0] + n[0] * o, a[1] + n[1] * o], [b[0] + n[0] * o, b[1] + n[1] * o], y0, y1, thick, c, 0, 0, 1);
}
const COURSED = col('#ffffff');

/** Clay pots of the furniture kit, one instanced set: `s` 1 = 0.49 m across the rim, 0.38 m high. `c`: glazed or painted ones. */
export function clayPot(kit: WorldKit, x: number, y: number, z: number, s = 1, c?: THREE.Color): void {
  const h = c?.getHex() ?? 0x8a5743; // (the model's own colour is #8a5743; the material reads colours as sRGB)
  kit.addInst(kit.instSet('pot', () => ({ geo: furnitureGeometry('pot_clay'), mat: furnitureMaterial(), colored: true })), new THREE.Vector3(x, y, z), x * 7.7 + z * 3.3, s, new THREE.Color().setRGB((h >> 16) / 0x8a, ((h >> 8) & 255) / 0x57, (h & 255) / 0x43, THREE.LinearSRGBColorSpace));
}
/** Clay pot with a leafy plant (which one: by place), or with an areca palm of the furniture kit. */
export function pottedPlant(kit: WorldKit, x: number, y: number, z: number, s = 1, palm = false): void {
  if (palm) { pieceAt(`palm_pot~${s}`, x, y, z, x * 7.7 + z * 3.3); return; }
  clayPot(kit, x, y, z, s * 1.05); const [key, v] = potMix(x, z); kit.addPlant(key, x, y + 0.34 * s, z, Math.max(0.62, 0.85 * s) * (key === 'cordyline' || key === 'dumbcane' ? 0.8 : 1), { v });
}

/** Point on an arc around centre c at radius r and angle t (t measured from +X towards north, i.e. −Z). */
export function arcPt(c: V2, r: number, t: number): V2 {
  return [c[0] + Math.cos(t) * r, c[1] - Math.sin(t) * r];
}
