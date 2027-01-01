import type * as THREE from 'three';
import type { GeoBuffer } from '../buildings';
import { col, type DetailKey, type WorldKit } from '../kit';
import type { V2 } from '../layout';
import { coated } from '../surfaces/detail';
import { wallWith, type Opening } from '../openings';

/**
 * Pieces the hand-built GJB faces share (eastface.ts and its neighbours): walls given by their outer face, glazing with a
 * pane rhythm, sloped walls, copings. Everything lands in the kit's merged buffers.
 */
export const FACE = {
  CREAM: col('#f3eee1'), WHITE: col('#f1f0ee'), SLATE: col('#484e59'), SLATE_DK: col('#2b3038'), DARK: col('#1c1e21'),
  /** ribbon and curtain windows / the darker panes of the colonnade */ GLASS: coated(col('#a3b4c1')), GLASS_DK: coated(col('#a7b1b6')), FRAME: col('#1f2327'), PANEL: col('#5d5f62'), PANEL_DK: col('#303337'),
  GRANITE: col('#b9b8b4'), GRANITE_LT: col('#cbc9c3'), BLACK: col('#26282b'), COPING: col('#202225'), NOSE: col('#7f7e7a'), ROOF: col('#a39f96'),
};

export const dist = (a: V2, b: V2): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Wall whose OUTER face runs along a → b (left-hand side out), `t` thick, with openings. */
export function skin(kit: WorldKit, key: DetailKey, a: V2, b: V2, y0: number, y1: number, t: number, ops: Opening[], c: THREE.Color): void {
  const l = dist(a, b), nx = (-(b[1] - a[1]) / l) * (t / 2), nz = ((b[0] - a[0]) / l) * (t / 2);
  wallWith(kit, key, [a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], y0, y1, t, ops, c);
}

/** g = glass pane, p = infill panel; with their widths. */
export type Rhythm = ['g' | 'p', number][];
/** Pane rhythm of the ribbon windows: blue glass in twos, threes and fours between perforated grey panels. */
export const RIBBON: Rhythm = [['g', 1.3], ['g', 1.3], ['p', 1.25], ['g', 1.3], ['g', 1.3], ['g', 1.3], ['p', 1.25], ['g', 1.3], ['g', 1.3], ['p', 1.25], ['g', 1.3], ['g', 1.3], ['g', 1.3], ['g', 1.3], ['p', 1.25]];

/**
 * Glazing in the opening `op` of the face a → b, set back `inset`: one sheet of glass, mullions, infill panels where the
 * rhythm says so (its widths repeat until the opening is full), transoms at the given heights.
 */
export function curtain(kit: WorldKit, a: V2, b: V2, op: Opening, inset: number, rhythm: Rhythm, transoms: number[] = [], o: { glass?: THREE.Color; panel?: THREE.Color; deep?: number; mull?: number; /** frames only: the clear panes belong to the room behind */ open?: boolean } = {}): void {
  const { s0, s1, y0, y1 } = op, L = dist(a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
  const at = (s: number, k: number): V2 => [a[0] + ux * s + nx * k, a[1] + uz * s + nz * k];
  const dp = o.deep ?? 0.1, w2 = (o.mull ?? 0.06) / 2;
  if (!o.open) kit.segBox('glass', at(s0, -inset - 0.03), at(s1, -inset - 0.03), y0, y1, 0.04, o.glass ?? FACE.GLASS);
  const list: Rhythm = [];
  let sum = 0;
  for (let i = 0; sum < s1 - s0 - 0.3; i++) { const p = rhythm[i % rhythm.length]; list.push(p); sum += p[1]; }
  const k = (s1 - s0) / sum; // stretched so that it ends with the opening
  let s = s0;
  for (const [kind, w] of list) {
    if (s > s0) kit.segBox('metal', at(s - w2, -inset + dp / 2), at(s + w2, -inset + dp / 2), y0, y1, dp, FACE.FRAME);
    if (kind === 'p') kit.segBox('paint', at(s, -inset + 0.01), at(s + w * k, -inset + 0.01), y0, y1, 0.05, o.panel ?? FACE.PANEL);
    s += w * k;
  }
  for (const y of transoms) kit.segBox('metal', at(s0, -inset + dp / 2 - 0.01), at(s1, -inset + dp / 2 - 0.01), y - 0.035, y + 0.035, dp - 0.02, FACE.FRAME);
}

/**
 * Square column of sawn granite blocks (tour 14:30–14:31): courses of one stone and of two in turn, dark open joints.
 * `into`: the blocks go there instead of the kit, once with eased edges and once plain (a long row of them: gjbc.ts); their dark core stays in the kit and casts the shadow.
 */
export function graniteShaft(kit: WorldKit, key: DetailKey, x: number, z: number, w: number, y0: number, y1: number, c: THREE.Color, into?: { near: GeoBuffer; far: GeoBuffer }): void {
  const block = (bx: number, by: number, bz: number, sx: number, sy: number, sz: number, k: THREE.Color): void => {
    if (!into) { kit.box(key, bx, by, bz, sx, sy, sz, 0, k, 0.5); return; }
    into.near.softBox(bx, by, bz, sx, sy, sz, 0, k, 0.5, 'y', Math.min(0.026, Math.min(sx, sy, sz) * 0.14)); into.far.box(bx, by, bz, sx, sy, sz, 0, k, 0.5);
  };
  const n = Math.max(1, Math.round((y1 - y0) / 0.64)), h = (y1 - y0) / n, j = 0.005;
  kit.box('dark', x, (y0 + y1) / 2, z, w - 0.024, y1 - y0, w - 0.024, 0, FACE.PANEL);
  for (let i = 0; i < n; i++) {
    const y = y0 + h * (i + 0.5), v = (k: number) => c.clone().multiplyScalar(0.94 + 0.1 * Math.abs(Math.sin(x * 12.7 + z * 7.3 + i * 4.1 + k * 2.3)));
    if (i % 2) block(x, y, z, w, h - 2 * j, w, v(0));
    else for (const e of [-1, 1]) { const a = (e * w) / 4, along = i % 4 === 0; block(x + (along ? a : 0), y, z + (along ? 0 : a), along ? w / 2 - j : w, h - 2 * j, along ? w : w / 2 - j, v(e)); }
  }
}

/** Window in an oak frame, its outer face on the plane `inset` behind a → b: one pane, the frame stands proud of the wall. */
export function oakWindow(kit: WorldKit, a: V2, b: V2, op: Opening, glass = FACE.GLASS_DK): void {
  const { s0, s1, y0, y1 } = op, L = dist(a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, at = (s: number, k: number): V2 => [a[0] + ux * s + nx * k, a[1] + uz * s + nz * k], oak = col('#a58c6c');
  kit.segBox('glass', at(s0, -0.09), at(s1, -0.09), y0, y1, 0.04, glass);
  for (const s of [s0 + 0.045, s1 - 0.045]) kit.segBox('wood', at(s - 0.045, -0.03), at(s + 0.045, -0.03), y0, y1, 0.12, oak, 0, 0, 0.5);
  for (const y of [y0 + 0.045, y1 - 0.045]) kit.segBox('wood', at(s0 + 0.09, -0.03), at(s1 - 0.09, -0.03), y - 0.045, y + 0.045, 0.12, oak, 0, 0, 0.5);
}

/** Pane rhythm of the east colonnade's glazing, from its south end (z = −84) northwards. */
export const COLONNADE: Rhythm = [['p', 0.62], ['g', 1.12], ['g', 1.12], ['p', 0.3], ['g', 1.12], ['g', 1.1]];
/** The rhythm from `s` metres on (`s` = one of its joints). */
export function colonnadeFrom(s: number): Rhythm {
  let i = 0;
  for (let q = 0; q < s - 0.05; i++) q += COLONNADE[i % COLONNADE.length][1];
  i %= COLONNADE.length;
  return [...COLONNADE.slice(i), ...COLONNADE.slice(0, i)];
}

/** Upright wall a → b with a sloped top and/or foot: [foot, top] height at each end. */
export function slopedWall(kit: WorldKit, key: DetailKey, a: V2, b: V2, ya: V2, yb: V2, t: number, c: THREE.Color): void {
  kit.buf(key, a[0], a[1]).rakedBox(a, b, t, [ya[0], yb[0]], [ya[1], yb[1]], c);
}

/** Dark metal copings along outer faces (left-hand side out), each at its height. */
export function lid(kit: WorldKit, runs: [V2, V2, number][], t = 0.4): void {
  for (const [p, q, y] of runs) kit.segBox('polished', p, q, y, y + 0.06, t, col('#3b3f44'), -t / 2 + 0.04, 0.08, 0.5);
}

/** Stack of long dark slots (louvred windows) for a blank end wall; `m` metres left solid at both ends. */
export function slots(p: V2, q: V2, lo: number, hi: number, n: number, m: number): Opening[] {
  const l = dist(p, q), h = (hi - lo) / n;
  return Array.from({ length: n }, (_, i) => ({ s0: m, s1: l - m, y0: lo + h * (i + 0.35), y1: lo + h * (i + 0.8) }));
}
