import * as THREE from 'three';
import type { SurfaceKind } from '../../core/Events';
import type { StaticCollision } from '../../sim/Collision';
import type { GeoBuffer } from '../buildings';
import { leafGear } from '../dressing/furniture';
import { BE_FRAME, bePt, type V2 } from '../layout';
import { quad3, type P3 } from '../shapes';

/** Building in the BE frame of layout.ts: s runs south along the east facade, d west into the block. */
export const S = BE_FRAME.s, D = BE_FRAME.d;
export const P = bePt;
export const P3at = (s: number, d: number, y: number): P3 => { const q = P(s, d); return [q[0], y, q[1]]; };
/** GeoBuffer.box rotation: box local x runs along s, local z along d. */
export const ROT = Math.atan2(-S[1], S[0]);
export const NS: P3 = [S[0], 0, S[1]];
export const ND: P3 = [D[0], 0, D[1]];
export const NEG = (n: P3): P3 => [-n[0], -n[1], -n[2]];
export const rect = (s0: number, s1: number, d0: number, d1: number): V2[] => [P(s0, d0), P(s1, d0), P(s1, d1), P(s0, d1)];

/** Box spanning s0..s1, d0..d1, y0..y1 in the BE frame. */
export function bx(b: GeoBuffer, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, c?: THREE.Color, uv = 1): void {
  const q = P((s0 + s1) / 2, (d0 + d1) / 2);
  b.box(q[0], (y0 + y1) / 2, q[1], Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), ROT, c, uv);
}
/** Horizontal quad (floor facing up / ceiling facing down). */
export function hq(b: GeoBuffer, s0: number, s1: number, d0: number, d1: number, y: number, up: boolean, c?: THREE.Color, uv = 0.5): void {
  quad3(b, [P3at(s0, d0, y), P3at(s1, d0, y), P3at(s1, d1, y), P3at(s0, d1, y)], [0, up ? 1 : -1, 0], c, uv);
}
/** Vertical quad on the line d = const (running along s), facing +d (face 1) or −d (face −1). */
export function vqS(b: GeoBuffer, d: number, s0: number, s1: number, y0: number, y1: number, face: number, c?: THREE.Color, uv = 0.5): void {
  quad3(b, [P3at(s0, d, y0), P3at(s1, d, y0), P3at(s1, d, y1), P3at(s0, d, y1)], face > 0 ? ND : NEG(ND), c, uv);
}
/** Vertical quad on the line s = const (running along d), facing +s (face 1) or −s (face −1). */
export function vqD(b: GeoBuffer, s: number, d0: number, d1: number, y0: number, y1: number, face: number, c?: THREE.Color, uv = 0.5): void {
  quad3(b, [P3at(s, d0, y0), P3at(s, d1, y0), P3at(s, d1, y1), P3at(s, d0, y1)], face > 0 ? NS : NEG(NS), c, uv);
}
/** What is screwed on a door leaf (leafGear): its face lies on the line `at` and looks to `sg`, hinged at u and reaching to u + dir · w. */
export function gear(axis: 's' | 'd', at: number, sg: number, u: number, dir: number, w: number, y: number, has: number, h: number): void {
  const q = axis === 's' ? P(u, at) : P(at, u), n = axis === 's' ? D : S, t = axis === 's' ? S : D; leafGear(q[0], y, q[1], [n[0] * sg, n[1] * sg], [t[0] * dir, t[1] * dir], w, has, h);
}
export function solid(c: StaticCollision, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, tag: string, surface: SurfaceKind = 'concrete'): void {
  c.addPolygon(rect(Math.min(s0, s1), Math.max(s0, s1), Math.min(d0, d1), Math.max(d0, d1)), y1 - y0, surface, tag, y0);
}
/**
 * Stair flight or ramp along `axis` from a0 (low end, y0) to a1 (high end, y1), c0..c1 across. Collided as `segs`
 * ramp prisms: each has its own flat underside `thick` below its low edge, so flights can stack in a stair core.
 */
export function flight(c: StaticCollision, axis: 's' | 'd', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number, tag: string, segs = 3, thick = 0.3): void {
  const cm = (c0 + c1) / 2;
  for (let k = 0; k < segs; k++) {
    const u0 = a0 + ((a1 - a0) * k) / segs, u1 = a0 + ((a1 - a0) * (k + 1)) / segs;
    const h0 = y0 + ((y1 - y0) * k) / segs, h1 = y0 + ((y1 - y0) * (k + 1)) / segs;
    const lo = Math.min(u0, u1), hi = Math.max(u0, u1);
    const poly = axis === 's' ? rect(lo, hi, c0, c1) : rect(c0, c1, lo, hi);
    c.addRamp(poly, axis === 's' ? P(u0, cm) : P(cm, u0), axis === 's' ? P(u1, cm) : P(cm, u1), h0, h1, 'concrete', tag, thick);
  }
}
/** Balustrade along a flight's edge (cross position `at`): a 0.2 m strip 1.1 m above the flight surface ('wall' tag). */
export function flightRail(c: StaticCollision, axis: 's' | 'd', a0: number, a1: number, at: number, y0: number, y1: number, segs = 3): void {
  flight(c, axis, a0, a1, at - 0.1, at + 0.1, y0 + 1.1, y1 + 1.1, 'wall', segs, 1.45);
}
/** Straight balustrade / parapet on a floor ('wall' tag, so nothing stands on it). */
export function rail(c: StaticCollision, a: [number, number], b: [number, number], floorY: number, h = 1.1): void {
  c.addSegment(P(a[0], a[1]), P(b[0], b[1]), 0.2, h, 'metal', 'wall', floorY);
}

