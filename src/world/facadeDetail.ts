import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { normalizeWinding, rng } from './geom';
import { col, type WorldKit } from './kit';
import type { FacadeStyle, V2 } from './layout';
import { FACADE_STYLES, facadeOpenings } from './surfaces/facade';

/**
 * Real geometry on the procedural facades, lined up with the openings the facade shader draws (facadeOpenings):
 * projecting sills, sunshade slabs (chajjas) over the windows of the older blocks, steel grilles on ground-floor
 * windows, air-conditioner condensers on brackets, rain-water pipes with collars, sagging cable runs and a coping slab
 * with a drip edge on every parapet. All of it goes into the kit's merged buffers (no extra draw calls) except the
 * condensers (one instanced set). No collision: nothing stands further out than the walls' own collision margin at
 * walking height.
 */
export interface FacadeDetailOpts {
  style: FacadeStyle | 'house';
  base: number; top: number; floorH: number; seed: number; parapet: number;
  coping: boolean;
  /** Edge filter (a, b, outward normal): false where the wall fronts another building or an interior. */
  exposed: (a: V2, b: V2, nx: number, nz: number) => boolean;
  /** Point filter for single openings (a point just outside the wall). */
  clear: (x: number, z: number, y: number) => boolean;
  color?: THREE.Color;
}
interface Kit { sill: number; chajja: number; grille: number; ac: number; pipes: number; cable: number }
const KITS: Partial<Record<FacadeStyle | 'house', Kit>> = {
  library: { sill: 1, chajja: 0, grille: 0, ac: 0, pipes: 0, cable: 0 },
  mrd: { sill: 1, chajja: 0, grille: 0, ac: 0, pipes: 0, cable: 0 },
  bblock: { sill: 1, chajja: 0, grille: 0, ac: 0.045, pipes: 5, cable: 0 },
  bblockTower: { sill: 1, chajja: 0, grille: 0, ac: 0, pipes: 0, cable: 0 },
  nbRed: { sill: 0, chajja: 0, grille: 0, ac: 0, pipes: 4, cable: 0 },
  fTower: { sill: 0, chajja: 0, grille: 0, ac: 0, pipes: 4, cable: 0 },
  gTower: { sill: 0, chajja: 0, grille: 0, ac: 0, pipes: 4, cable: 0 },
  fWing: { sill: 0, chajja: 0, grille: 0, ac: 0, pipes: 3, cable: 0 },
  admin: { sill: 1, chajja: 0, grille: 1, ac: 0.12, pipes: 2, cable: 0 },
  oldCream: { sill: 1, chajja: 1, grille: 1, ac: 0.13, pipes: 3, cable: 1 },
  hostel: { sill: 1, chajja: 0, grille: 1, ac: 0.05, pipes: 3, cable: 1 },
  service: { sill: 1, chajja: 1, grille: 1, ac: 0.2, pipes: 2, cable: 1 },
};

/** Split-AC condenser on two brackets; the wall is at z = 0, the unit faces +z. */
export function condenser(): THREE.BufferGeometry {
  const g = new GeoBuffer({ color: true });
  const body = col('#cbc8be'), dark = col('#16181a'), steel = col('#5b5a57'), grey = col('#8d8b85');
  g.box(0, 0.3, 0.27, 0.82, 0.56, 0.3, 0, body);
  g.box(0, 0.585, 0.27, 0.84, 0.02, 0.32, 0, col('#b9b6ab'));
  // fan opening: dark disc, guard rings as thin bars, hub
  const cx = -0.12, cy = 0.3, z = 0.425, R = 0.225, n = 20;
  const c0 = g.vert(cx, cy, z, 0, 0, 1, 0, 0, dark), ring: number[] = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; ring.push(g.vert(cx + Math.cos(a) * R, cy + Math.sin(a) * R, z, 0, 0, 1, 0, 0, dark)); }
  for (let i = 0; i < n; i++) g.tri(c0, ring[i], ring[i + 1]);
  for (let k = -5; k <= 5; k++) { const h = k * 0.04, w = Math.sqrt(Math.max(R * R - h * h, 0)) * 2; g.box(cx, cy + h, z + 0.008, w, 0.006, 0.008, 0, grey); }
  g.box(cx, cy, z + 0.01, 0.012, R * 2, 0.008, 0, grey);
  g.box(cx, cy, z + 0.014, 0.1, 0.1, 0.006, 0, grey);
  for (let k = 0; k < 7; k++) g.box(0.27, 0.12 + k * 0.055, 0.423, 0.18, 0.02, 0.006, 0, col('#8b897f'));
  for (const s of [-0.3, 0.3]) { g.box(s, 0.0, 0.22, 0.03, 0.03, 0.44, 0, steel); g.beam([s, -0.2, 0.01], [s, -0.01, 0.4], 0.025, 0.025, steel); }
  // refrigerant lines into the wall and a drain hose
  g.beam([0.41, 0.2, 0.2], [0.52, 0.42, 0.02], 0.035, 0.035, col('#2a2a2a'));
  g.beam([0.36, 0.03, 0.2], [0.4, -0.75, 0.03], 0.018, 0.018, col('#77756e'));
  return g.toGeometry();
}

/** One condenser on a wall: foot of the brackets at (x, y, z), facing (nx, nz). */
export function acUnit(kit: WorldKit, x: number, y: number, z: number, nx: number, nz: number, scale = 1): void {
  kit.addInst(kit.instSet('ac', () => ({ geo: condenser(), mat: kit.material('paint') })), new THREE.Vector3(x, y, z), Math.atan2(nx, nz), scale);
}

/** Front and side faces of a slim upright or level bar standing off a wall (cheaper than a box). */
function bar(g: GeoBuffer, at: (d: number, o: number) => V2, n: V2, d0: number, d1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color): void {
  const A = at(d0, o1), B = at(d1, o1), C = at(d0, o0), D = at(d1, o0), tx = -n[1], tz = n[0];
  const q = (p: V2, r: V2, nx: number, nz: number) => { g.quad(g.vert(p[0], y0, p[1], nx, 0, nz, 0, 0, c), g.vert(r[0], y0, r[1], nx, 0, nz, 0, 0, c), g.vert(r[0], y1, r[1], nx, 0, nz, 0, 0, c), g.vert(p[0], y1, p[1], nx, 0, nz, 0, 0, c)); };
  q(A, B, n[0], n[1]);
  q(C, A, tx, tz);
  q(B, D, -tx, -tz);
}

export function buildFacadeDetail(kit: WorldKit, poly: V2[], o: FacadeDetailOpts): void {
  const K = KITS[o.style], P = FACADE_STYLES[o.style];
  const p = normalizeWinding(poly), r = rng(o.seed * 131 + 7);
  const wallC = (o.color ?? P.wall).clone(), sillC = wallC.clone().multiplyScalar(0.88), chC = wallC.clone().multiplyScalar(0.92);
  const bars = col('#33302c'), pvc = col('#9b9a94'), black = col('#1a1a1a'), copeC = P.topColor.clone().multiplyScalar(0.86);
  const wallTop = o.top + o.parapet;
  let u = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const uStart = u;
    u = Math.ceil((u + len) / 0.6) * 0.6;
    const nx = -dz / len, nz = dx / len, tx = dx / len, tz = dz / len, rot = Math.atan2(-dz, dx);
    if (!o.exposed(a, b, nx, nz)) continue;
    const at = (d: number, off: number): V2 => [a[0] + tx * d + nx * off, a[1] + tz * d + nz * off];
    if (o.coping && o.parapet > 0.2) kit.segBox('concrete', a, b, wallTop, wallTop + 0.07, 0.37, copeC, -0.115, 0.08, 0.5);
    if (!K || len < 2) continue;
    const bb = (key: 'stone' | 'metal' | 'concrete' | 'dark' | 'paint', d: number, off: number, y: number, w: number, h: number, dep: number, c: THREE.Color) => { const q = at(d, off); kit.box(key, q[0], y, q[1], w, h, dep, rot, c, 0.5); };
    const ops = facadeOpenings(o.style, len, uStart, o);
    for (const w of ops) {
      const c = (w.u0 + w.u1) / 2, W = w.u1 - w.u0, q = at(c, 0.35);
      if (!o.clear(q[0], q[1], w.y0)) continue;
      if (K.sill) bb('stone', c, 0.03, w.y0 - 0.03, W + 0.16, 0.06, 0.11, sillC);
      if (K.chajja) { bb('stone', c, 0.24, w.y1 + 0.12, W + 0.5, 0.075, 0.5, chC); }
      const g0 = w.y0 < 4;
      if (K.grille && g0) {
        const g = kit.buf('dark', q[0], q[1]), nb = Math.max(4, Math.round(W / 0.13));
        for (let k = 0; k <= nb; k++) { const d = w.u0 + (W * k) / nb; bar(g, at, [nx, nz], d - 0.006, d + 0.006, w.y0 - 0.02, w.y1 + 0.02, 0.02, 0.034, bars); }
        for (const y of [w.y0 + 0.04, w.y0 + (w.y1 - w.y0) * 0.36, w.y0 + (w.y1 - w.y0) * 0.68, w.y1 - 0.04]) bar(g, at, [nx, nz], w.u0 - 0.03, w.u1 + 0.03, y - 0.012, y + 0.012, 0.012, 0.042, bars);
      }
      if (K.ac && r() < K.ac * (g0 ? 0.5 : 1) && P.bayW - W > 1.05) {
        const s = kit.instSet('ac', () => ({ geo: condenser(), mat: kit.material('paint') }));
        const e = at(w.u1 + (P.bayW - W) / 2, 0.0);
        if (w.u1 + (P.bayW - W) / 2 < len - 0.6) kit.addInst(s, new THREE.Vector3(e[0], w.y0 + (g0 ? 1.0 : 0.05), e[1]), Math.atan2(nx, nz), 0.95 + r() * 0.15);
      }
    }
    const nB = Math.floor((len - 0.5) / P.bayW), offB = (len - nB * P.bayW) / 2;
    if (K.pipes && nB >= 1) {
      for (let k = Math.floor(r() * K.pipes); k <= nB; k += K.pipes + Math.floor(r() * 2)) {
        const d = Math.min(len - 0.25, Math.max(0.25, offB + k * P.bayW + (P.pilaster ? P.pilasterW * 0.5 + 0.35 : 0))), q = at(d, 0.4);
        if (!o.clear(q[0], q[1], o.base + 1)) continue;
        const e = at(d, 0.09), g = kit.buf('paint', e[0], e[1]);
        g.cylinder(e[0], o.base, e[1], 0.055, wallTop - 0.55 - o.base, 8, pvc, false);
        for (let y = o.base + 1.7; y < wallTop - 1; y += o.floorH) { g.cylinder(e[0], y, e[1], 0.066, 0.12, 8, pvc); bb('dark', d, 0.045, y + 0.06, 0.18, 0.03, 0.09, bars); }
        const h = at(d, 0.05); kit.box('paint', h[0], wallTop - 0.5, h[1], 0.26, 0.24, 0.24, rot, pvc, 0.5); // rain-water head
      }
    }
    if (K.cable && len > 6 && r() < 0.8) {
      // a bundle of cables clipped under the first floor line, sagging between clips
      const y = o.base + o.floorH - 0.42, n = Math.ceil(len / 1.6);
      for (let k = 0; k < n; k++) {
        const d0 = (len * k) / n, d1 = (len * (k + 1)) / n, q0 = at(d0, 0.05), q1 = at(d1, 0.05), qm = at((d0 + d1) / 2, 0.05);
        if (!o.clear(qm[0] + nx * 0.3, qm[1] + nz * 0.3, y)) continue;
        const g = kit.buf('dark', qm[0], qm[1]);
        for (const [dy, sag] of [[0, 0.05], [0.035, 0.09]]) { g.beam([q0[0], y + dy, q0[1]], [qm[0], y + dy - sag, qm[1]], 0.016, 0.016, black); g.beam([qm[0], y + dy - sag, qm[1]], [q1[0], y + dy, q1[1]], 0.016, 0.016, black); }
        if (r() < 0.14 && nB > 0) {
          // junction box with a conduit down to the ground, between two windows
          const db = Math.min(len - 0.3, offB + Math.max(0, Math.min(nB, Math.round((d1 - offB) / P.bayW))) * P.bayW + 0.35), qb = at(db, 0.05);
          bb('dark', db, 0.05, y - 0.25, 0.22, 0.3, 0.1, col('#6f6e69')); g.beam([qb[0], o.base + 0.3, qb[1]], [qb[0], y, qb[1]], 0.03, 0.03, col('#8a8880'));
        }
      }
    }
  }
}
