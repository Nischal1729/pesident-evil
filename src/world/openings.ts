import type * as THREE from 'three';
import { col, type DetailKey, type WorldKit } from './kit';
import type { V2 } from './layout';

/**
 * Real openings in hand-built walls (gate house, GJB colonnade, porch): a wall of solid pieces round rectangular holes,
 * and the frames, bars and glass that go into them. Everything lands in the kit's merged buffers.
 */
export interface Opening { /** metres along a → b */ s0: number; s1: number; y0: number; y1: number }

/** Wall with the centre line a → b (thickness `thick`), minus the openings. */
export function wallWith(kit: WorldKit, key: DetailKey, a: V2, b: V2, y0: number, y1: number, thick: number, ops: Opening[], c: THREE.Color, uv = 0.5): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const cuts = [...new Set([0, L, ...ops.flatMap((o) => [o.s0, o.s1])].map((v) => Math.min(L, Math.max(0, v))))].sort((p, q) => p - q);
  const seg = (s0: number, s1: number, lo: number, hi: number) => {
    if (s1 - s0 < 1e-3 || hi - lo < 1e-3) return;
    kit.segBox(key, [a[0] + ux * s0, a[1] + uz * s0], [a[0] + ux * s1, a[1] + uz * s1], lo, hi, thick, c, 0, 0, uv);
  };
  let from = 0; // merged run of strips without an opening
  for (let i = 1; i < cuts.length; i++) {
    const m = (cuts[i - 1] + cuts[i]) / 2, here = ops.filter((o) => m > o.s0 && m < o.s1).sort((p, q) => p.y0 - q.y0);
    if (!here.length) continue;
    seg(from, cuts[i - 1], y0, y1);
    let y = y0;
    for (const o of here) { seg(cuts[i - 1], cuts[i], y, o.y0); y = o.y1; }
    seg(cuts[i - 1], cuts[i], y, y1);
    from = cuts[i];
  }
  seg(from, L, y0, y1);
}

export interface WindowOpts { frame?: THREE.Color; glass?: THREE.Color; /** frame member width */ w?: number; /** frame depth */ d?: number; /** mullions / transoms */ nx?: number; ny?: number; /** steel bars: count of uprights, 0 = none */ bars?: number; pane?: boolean }
/**
 * Window (or glazed screen) in the plane of a → b, centred `off` metres to the left of the line: outer frame, mullions,
 * transoms, one pane, optional bars on the left side.
 */
export function windowIn(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, off: number, o: WindowOpts = {}): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
  const f = o.frame ?? col('#23272b'), w = o.w ?? 0.05, d = o.d ?? 0.06, NX = o.nx ?? 1, NY = o.ny ?? 1;
  const at = (s: number, k = off): V2 => [a[0] + ux * s + nx * k, a[1] + uz * s + nz * k];
  const up = (s: number) => kit.segBox('metal', at(s - w / 2), at(s + w / 2), y0, y1, d, f);
  const lv = (y: number) => kit.segBox('metal', at(0), at(L), y - w / 2, y + w / 2, d, f);
  up(w / 2); up(L - w / 2); lv(y0 + w / 2); lv(y1 - w / 2);
  for (let i = 1; i < NX; i++) up((L * i) / NX);
  for (let i = 1; i < NY; i++) lv(y0 + ((y1 - y0) * i) / NY);
  if (o.pane !== false) kit.segBox('glass', at(0), at(L), y0, y1, 0.015, o.glass ?? col('#26313a'));
  if (o.bars) {
    const g = col('#2b2f33');
    for (let i = 0; i < o.bars; i++) { const p = at(((i + 0.5) / o.bars) * L, off + d / 2 + 0.03); kit.box('metal', p[0], (y0 + y1) / 2, p[1], 0.014, y1 - y0, 0.014, 0, g); }
    for (const t of [0.18, 0.5, 0.82]) kit.segBox('metal', at(0, off + d / 2 + 0.03), at(L, off + d / 2 + 0.03), y0 + (y1 - y0) * t - 0.01, y0 + (y1 - y0) * t + 0.01, 0.02, g);
  }
}

/** Solid collision for a wall with openings: everything below a sill and above a head blocks, the hole does not. */
export function collideWallWith(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, thick: number, ops: Opening[], surface: 'concrete' | 'metal' = 'concrete', tag = 'wall'): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
  const P = (s: number): V2 => [a[0] + ux * s, a[1] + uz * s];
  const put = (s0: number, s1: number, lo: number, hi: number) => { if (s1 - s0 > 0.02 && hi - lo > 0.02) kit.collision.addSegment(P(s0), P(s1), thick, hi - lo, surface, tag, lo); };
  let s = 0;
  for (const o of ops.slice().sort((p, q) => p.s0 - q.s0)) { put(s, o.s0, y0, y1); put(o.s0, o.s1, y0, o.y0); put(o.s0, o.s1, o.y1, y1); s = o.s1; }
  put(s, L, y0, y1);
}
