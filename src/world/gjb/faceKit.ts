import type * as THREE from 'three';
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
  const B = kit.buf(key, a[0], a[1]);
  const l = dist(a, b), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, h = t / 2;
  for (const s of [1, -1]) {
    const q: [V2, number, number][] = [[a, ya[0], 0], [b, yb[0], l], [b, yb[1], l], [a, ya[1], 0]];
    const ids = q.map(([p, y, u]) => B.vert(p[0] + nx * h * s, y, p[1] + nz * h * s, nx * s, 0, nz * s, u * 0.5, y * 0.5, c));
    if (s > 0) B.quad(ids[0], ids[1], ids[2], ids[3]); else B.quad(ids[0], ids[3], ids[2], ids[1]);
  }
  const cap = (pts: [number, number, number][], n: [number, number, number]) => {
    const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], e2 = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
    const d = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2];
    const q = d < 0 ? [pts[0], pts[3], pts[2], pts[1]] : pts, flat = Math.abs(n[1]) > 0.5;
    const ids = q.map((p) => B.vert(p[0], p[1], p[2], n[0], n[1], n[2], (flat ? p[0] : p[0] * Math.abs(n[2]) + p[2] * Math.abs(n[0])) * 0.5, (flat ? p[2] : p[1]) * 0.5, c));
    B.quad(ids[0], ids[1], ids[2], ids[3]);
  };
  const L = (p: V2, y: number, s: number): [number, number, number] => [p[0] + nx * h * s, y, p[1] + nz * h * s];
  cap([L(a, ya[0], 1), L(a, ya[0], -1), L(a, ya[1], -1), L(a, ya[1], 1)], [-nz, 0, nx]);
  cap([L(b, yb[0], 1), L(b, yb[0], -1), L(b, yb[1], -1), L(b, yb[1], 1)], [nz, 0, -nx]);
  const rise = (yb[1] - ya[1]) / l, m = Math.hypot(1, rise);
  cap([L(a, ya[1], 1), L(b, yb[1], 1), L(b, yb[1], -1), L(a, ya[1], -1)], [(-rise * nz) / m, 1 / m, (rise * nx) / m]);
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
