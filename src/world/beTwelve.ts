import type { StaticCollision } from '../sim/Collision';
import * as THREE from 'three';
import { bx, flight, flightRail, hq, ND, NEG, NS, P, P3at, rail, solid, vqD, vqS } from './be/frame';
import { C } from './be/interior';
import type { topDecals, DecalRect } from './beTopArt';
import type { GeoBuffer, InteriorKit } from './buildings';
import { col } from './kit';
import { BE_LEVELS, BE_LIFT, BE_SHELL, BE_TWELVE as T, type V2 } from './layout';
import type { P3 } from './shapes';

/**
 * BE block's 12th floor as far as one gets with the lift, and the stairs up to the 13th: two landings round the open lift
 * lobby, a gallery along the void, the hall in front of the south-east stair. Looks: 2021 walk 7:01 (the view out of the
 * lift), 2023 walk 15:18–15:51 (the gallery, the walk up); plan: the floors below (be/plan.ts), which all look alike.
 * Everything else is shut behind folding grilles. It is drawn into the 13th floor's near buffers (beTop.ts).
 */
type Rect = [number, number, number, number];
type Axis = 's' | 'd';
export interface TwelveKit { near: InteriorKit; decal: GeoBuffer; day: GeoBuffer; art: ReturnType<typeof topDecals>; col: StaticCollision }

const Y = T.y, FH = BE_SHELL.fh, VOID = T.void as Rect, RING = T.ring as Rect, LOB = T.lobby as Rect, HALL = T.stairHall as Rect, ST = T.stair, SH = T.shaft as Rect;
const SHAFTS: Rect[] = [SH, [-SH[1], -SH[0], SH[2], SH[3]]], GAP: Rect = [-T.gap, T.gap, LOB[2], LOB[3]], WELL: Rect = [ST.s0, ST.s1, ST.end, ST.at];

/** The solid of the block from the 10th floor to the roof, cut into prisms round the rooms that are open. */
function fill(c: StaticCollision): void {
  const S = BE_SHELL, foot: Rect[] = [[-38.9, S.sm0 + 1.05, 1.1, S.dN - 0.75], [S.sm0 + 1.05, 31, 1.1, S.dM - 1.1], [31, 38.9, 1.1, S.dS - 0.75], [-S.tower.s, S.tower.s, 0, 1.1]];
  const carve = (y0: number, y1: number, holes: Rect[]) => {
    const cut = (r: Rect[]) => r.flatMap((q) => [q[0], q[1]]), xs = [...new Set([...cut(foot), ...cut(holes)])].sort((a, b) => a - b);
    let open: { k: string; s0: number; s1: number; iv: V2[] } | null = null;
    const flush = () => { if (open) for (const [a, b] of open.iv) solid(c, open.s0, open.s1, a, b, y0, y1, 'bld:bblock_core'); open = null; };
    for (let i = 0; i + 1 < xs.length; i++) {
      const m = (xs[i] + xs[i + 1]) / 2, at = (r: Rect[]) => r.filter((q) => q[0] < m && q[1] > m).map((q) => [q[2], q[3]] as V2).sort((a, b) => a[0] - b[0]);
      let iv: V2[] = [];
      for (const q of at(foot)) { const l = iv[iv.length - 1]; if (l && q[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], q[1]); else iv.push([...q]); }
      for (const [a, b] of at(holes)) iv = iv.flatMap(([u, v]) => (b <= u || a >= v ? [[u, v] as V2] : ([[u, a], [b, v]] as V2[]).filter((q) => q[1] - q[0] > 1e-6)));
      const k = JSON.stringify(iv);
      if (open && (open as { k: string }).k === k) (open as { s1: number }).s1 = xs[i + 1]; else { flush(); open = { k, s0: xs[i], s1: xs[i + 1], iv }; }
    }
    flush();
  };
  const down: Rect[] = [[(ST.s0 + ST.s1) / 2, ST.s1, ST.at - ST.run, ST.at], [ST.s0, ST.s1, ST.end, ST.at - ST.run]], half = Y - FH / 2, slab = FH - T.hall;
  carve(T.low, T.eleven, [GAP, VOID]);
  carve(T.eleven, half, [LOB, RING]); carve(half, Y - slab, [LOB, RING, ...down]);
  carve(Y - slab, Y, [GAP, VOID, ...down]);
  carve(Y, Y + T.hall, [LOB, [LOB[1], BE_LIFT.s1, BE_LIFT.d0, BE_LIFT.d1], RING, HALL, WELL]);
  carve(Y + T.hall, Y + T.high, [GAP, VOID, WELL]);
  carve(Y + T.high, Y + FH, [...SHAFTS, WELL]);
}

export function buildBETwelve(k: TwelveKit): void {
  const { near, art } = k, c_ = k.col, B = near.b.bind(near);
  fill(c_);
  const tone = (c: THREE.Color, f: number) => (f === 1 ? c : c.clone().multiplyScalar(f));
  const sign = (b: GeoBuffer, r: DecalRect, s: number, d: number, y: number, w: number, h: number, n: P3, off = 0.012) => {
    const rx = n[2], rz = -n[0], q = P(s, d), x = q[0] + n[0] * off, z = q[1] + n[2] * off;
    const i = ([[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]] as const).map(([a, e, u, v]) => b.vert(x + (rx * w * a) / 2, y + (h * e) / 2, z + (rz * w * a) / 2, n[0], 0, n[2], r[u], r[v]));
    b.quad(i[0], i[1], i[2], i[3]);
  };
  const face = (axis: Axis, sg: number): P3 => (axis === 's' ? (sg > 0 ? ND : NEG(ND)) : sg > 0 ? NS : NEG(NS));
  const vq = (key: Parameters<InteriorKit['b']>[0], axis: Axis, at: number, a: number, b: number, y0: number, y1: number, sg: number, c: THREE.Color) => (axis === 's' ? vqS : vqD)(B(key), at, a, b, y0, y1, sg, c);
  /** box on a wall: u along it, o0…o1 out from its face */
  const on = (key: Parameters<InteriorKit['b']>[0], axis: Axis, at: number, sg: number, u0: number, u1: number, o0: number, o1: number, y0: number, y1: number, c: THREE.Color) => { const a = at + sg * o0, b = at + sg * o1; if (axis === 's') bx(B(key), u0, u1, Math.min(a, b), Math.max(a, b), y0, y1, c, 0.5); else bx(B(key), Math.min(a, b), Math.max(a, b), u0, u1, y0, y1, c, 0.5); };

  // ------------------------------------------------------------------ one storey round the voids: 12th, and the 11th seen below it
  /** Wall with the block's finish: black skirting, thin black rail at 1 m. */
  const wall = (axis: Axis, at: number, sg: number, a: number, b: number, fy: number, h: number, f: number) => {
    vq('plaster', axis, at, a, b, fy, fy + h, sg, tone(C.white, f));
    vq('paint', axis, at + sg * 0.008, a, b, fy, fy + 0.3, sg, tone(C.skirting, f)); if (f === 1) on('paint', axis, at, sg, a, b, 0, 0.028, fy + 1.0, fy + 1.045, C.dado);
  };
  /** Shut timber door with two narrow panes; a wide window with white frames and bars. */
  const door = (axis: Axis, at: number, sg: number, u: number, fy: number, f: number, plate?: DecalRect) => {
    on('wood', axis, at, sg, u - 0.98, u + 0.98, 0, 0.05, fy, fy + 2.48, tone(C.frame, f)); on('wood', axis, at, sg, u - 0.9, u + 0.9, 0.05, 0.075, fy + 0.02, fy + 2.4, tone(C.door, f)); on('dark', axis, at, sg, u - 0.006, u + 0.006, 0.075, 0.08, fy + 0.02, fy + 2.4, C.black);
    for (const e of [-0.42, 0.42]) on('dark', axis, at, sg, u + e - 0.08, u + e + 0.08, 0.075, 0.08, fy + 1.15, fy + 1.95, col('#4f5a60')); if (f < 1) return;
    for (const e of [-0.1, 0.1]) on('metal', axis, at, sg, u + e - 0.015, u + e + 0.015, 0.08, 0.13, fy + 0.95, fy + 1.15, C.steel);
    if (plate) { const q: V2 = axis === 's' ? [u + 1.35, at] : [at, u + 1.35]; sign(k.decal, plate, q[0], q[1], fy + 1.75, 0.42, 0.2, face(axis, sg)); }
  };
  const win = (axis: Axis, at: number, sg: number, a: number, b: number, fy: number, f: number) => {
    const y0 = fy + 1.05, y1 = fy + 2.35, fr = (u0: number, u1: number, v0: number, v1: number) => on('paint', axis, at, sg, u0, u1, 0, 0.045, v0, v1, tone(C.pvc, f));
    vq('dark', axis, at + sg * 0.012, a, b, y0, y1, sg, tone(col('#39444a'), f)); fr(a, b, y0, y0 + 0.05); fr(a, b, y1 - 0.05, y1); for (const u of [a, (a + b) / 2, b]) fr(u - 0.03, u + 0.03, y0, y1);
    if (f === 1) for (let y = y0 + 0.16; y < y1 - 0.08; y += 0.16) on('metal', axis, at, sg, a, b, 0.05, 0.062, y, y + 0.012, C.black);
  };
  /** Edge of a floor round a void: white band, black coping, black bars. */
  const edge = (axis: Axis, at: number, sg: number, a: number, b: number, fy: number, f: number, hit: boolean) => {
    on('plaster', axis, at, sg, a, b, 0, 0.2, fy - (FH - T.hall), fy + 0.18, tone(C.white, f)); on('metal', axis, at, sg, a, b, -0.012, 0.215, fy + 0.18, fy + 0.235, C.black);
    const l = at + sg * 0.11, m = B('metal'), put = (u0: number, u1: number, h: number, v0: number, v1: number) => (axis === 's' ? bx(m, u0, u1, l - h, l + h, v0, v1, C.black) : bx(m, l - h, l + h, u0, u1, v0, v1, C.black));
    put(a, b, 0.045, fy + 1.05, fy + 1.1); for (let q = 1; q <= 4; q++) put(a, b, 0.008, fy + 0.235 + q * 0.163, fy + 0.251 + q * 0.163);
    const n = Math.max(1, Math.round((b - a) / 1.35)); for (let q = 0; q <= n; q++) { const u = Math.min(b - 0.02, Math.max(a + 0.02, a + ((b - a) * q) / n)); put(u - 0.02, u + 0.02, 0.02, fy + 0.2, fy + 1.07); }
    if (hit) rail(c_, axis === 's' ? [a, l] : [l, a], axis === 's' ? [b, l] : [l, b], fy, 1.1);
  };
  const storey = (fy: number, f: number) => {
    const full = f === 1, h = T.hall, floor = tone(C.floor, f), ceil = tone(C.ceiling, f), g = T.gap, strips: Rect[] = [
      [RING[0], RING[1], RING[2], VOID[2]], [RING[0], RING[1], VOID[3], RING[3]], [RING[0], VOID[0], VOID[2], VOID[3]], [VOID[1], RING[1], VOID[2], VOID[3]], [g, LOB[1], LOB[2], LOB[3]], [LOB[0], -g, LOB[2], LOB[3]]];
    if (full) strips.push([HALL[0], HALL[1], HALL[2], HALL[3]]);
    for (const q of strips) { hq(B('polished'), ...q, fy + 0.004, true, floor); hq(B('white'), ...q, fy + h, false, ceil); }
    // the five edges
    edge('s', VOID[2], -1, VOID[0], VOID[1], fy, f, full); edge('s', VOID[3], 1, VOID[0], VOID[1], fy, f, full); edge('d', VOID[0], -1, VOID[2], VOID[3], fy, f, full); edge('d', VOID[1], 1, VOID[2], VOID[3], fy, f, full);
    edge('d', g, 1, LOB[2], LOB[3], fy, f, full); edge('d', -g, -1, LOB[2], LOB[3], fy, f, full); edge('s', LOB[3], 1, -g, g, fy, f, full);
    // walls with what is in them
    wall('s', RING[2], 1, RING[0], LOB[0], fy, h, f); wall('s', RING[2], 1, LOB[1], RING[1], fy, h, f); wall('s', RING[3], -1, RING[0], RING[1], fy, h, f); wall('d', RING[0], 1, RING[2], RING[3], fy, h, f); wall('d', RING[1], -1, full ? HALL[3] : RING[2], RING[3], fy, h, f);
    for (const [u, p] of [[-24.2, 0], [-19.2, 0], [-16.0, 0], [-10.6, 0], [14.9, 0], [19.2, 1], [24.4, 2]] as const) door('s', RING[2], 1, u, fy, f, p ? art.twelveRooms[p - 1] : undefined);
    for (const [a, b] of [[-22.8, -20.6], [-14.5, -12.2], [16.5, 17.9], [20.9, 23.0]]) win('s', RING[2], 1, a, b, fy, f);
    for (const u of [-23.4, -15.2, -5.0, 5.2, 11.0, 20.4]) door('s', RING[3], -1, u, fy, f); for (const [a, b] of [[-21.8, -19], [-13, -9], [-3.2, 3.4], [13, 16.4]]) win('s', RING[3], -1, a, b, fy, f);
    door('d', RING[0], 1, 14.8, fy, f); win('d', RING[0], 1, 16.5, 20.5, fy, f); door('d', RING[1], -1, 19.4, fy, f); win('d', RING[1], -1, 14.4, 17.6, fy, f);
  };
  storey(Y, 1); storey(T.eleven, 0.5);
  // below the 11th floor it is only dark: the 10th floor as a shadow, its floor
  for (const q of [VOID, GAP]) { hq(B('plaster'), ...q, T.low + 0.02, true, col('#16181a')); const y1 = T.eleven - (FH - T.hall), dk = col('#1c1e20'); vqS(B('plaster'), q[2], q[0], q[1], T.low, y1, 1, dk); vqS(B('plaster'), q[3], q[0], q[1], T.low, y1, -1, dk); vqD(B('plaster'), q[0], q[2], q[3], T.low, y1, 1, dk); vqD(B('plaster'), q[1], q[2], q[3], T.low, y1, -1, dk); }

  // the front of the lobby between the two landings; the back of the tall portal (beShell.ts) stands in the void up to 0.5 m below the floor
  for (const [y0, y1, f] of [[T.eleven + T.hall, Y, 0.7]]) vqS(B('white'), LOB[2], -T.gap, T.gap, y0, y1, 1, tone(C.white, f));
  { const q = 3.36, d = 3.76, top = BE_SHELL.tower.head + 0.14; for (const [y0, y1, f] of [[T.low, T.eleven - 0.95, 0.12], [T.eleven - 0.95, top, 0.5]]) bx(B('white'), -q, q, LOB[2], d, y0, y1, tone(C.white, f), 0.5); bx(B('metal'), -q - 0.02, q + 0.02, LOB[2], d + 0.02, top, top + 0.04, C.black); solid(c_, -q, q, LOB[2], d, T.low, top + 0.04, 'wall'); }

  // ------------------------------------------------------------------ over the voids: the slab on deep white beams, two skylights
  {
    const hi = Y + T.high, lo = Y + T.hall, pl = B('white'), W = C.white;
    vqS(pl, VOID[2], VOID[0], VOID[1], lo, hi, 1, W); vqS(pl, VOID[3], VOID[0], VOID[1], lo, hi, -1, W); vqD(pl, VOID[0], VOID[2], VOID[3], lo, hi, 1, W); vqD(pl, VOID[1], VOID[2], VOID[3], lo, hi, -1, W);
    vqD(pl, -T.gap, LOB[2], LOB[3], lo, hi, 1, W); vqD(pl, T.gap, LOB[2], LOB[3], lo, hi, -1, W); vqS(pl, LOB[3], -T.gap, T.gap, lo, hi, -1, W);
    hq(pl, ...GAP, hi, false, C.ceiling);
    const [a, b, c, d] = SHAFTS[0], [e, f] = SHAFTS[1];
    for (const q of [[VOID[0], e, VOID[2], VOID[3]], [f, a, VOID[2], VOID[3]], [b, VOID[1], VOID[2], VOID[3]], [e, f, VOID[2], c], [e, f, d, VOID[3]], [a, b, VOID[2], c], [a, b, d, VOID[3]]] as Rect[]) hq(pl, ...q, hi, false, C.ceiling);
    for (let s = -20; s < 22; s += 2.72) if (!SHAFTS.some((q) => s > q[0] - 0.2 && s < q[1] + 0.2)) bx(pl, s - 0.15, s + 0.15, VOID[2], VOID[3], hi - 0.5, hi, W, 0.5); else for (const [p, q] of [[VOID[2], c], [d, VOID[3]]]) bx(pl, s - 0.15, s + 0.15, p, q, hi - 0.5, hi, W, 0.5);
    for (const q of SHAFTS) { const t = Y + FH + 3.3; vqS(pl, q[2], q[0], q[1], hi - 0.3, t, 1, W); vqS(pl, q[3], q[0], q[1], hi - 0.3, t, -1, W); vqD(pl, q[0], q[2], q[3], hi - 0.3, t, 1, W); vqD(pl, q[1], q[2], q[3], hi - 0.3, t, -1, W); }
    for (let d1 = 3.2; d1 < 10; d1 += 2.9) bx(pl, -T.gap, T.gap, d1 - 0.15, d1 + 0.15, hi - 0.45, hi, W, 0.5);
    for (const s of [11.6, 11.85]) bx(B('metal'), -6, 25.6, s - 0.06, s + 0.06, Y + T.hall - 0.12, Y + T.hall - 0.08, C.steel); // cable trays
  }

  // ------------------------------------------------------------------ lift lobby: two dark-framed banks of steel doors
  {
    const [s0, s1, d0, d1] = LOB, dark = col('#3b3e42'), stone = col('#55585c');
    vqS(B('white'), d0, s0, s1, Y, Y + T.hall, 1, C.white); vqS(B('white'), d0, -T.gap, T.gap, Y + T.hall, Y + T.high, 1, C.white); vq('paint', 's', d0 + 0.008, s0, s1, Y, Y + 0.3, 1, C.skirting);
    for (const sg of [1, -1]) {
      const at = sg > 0 ? s1 : s0, f = -sg, L = BE_LIFT.door, own = sg > 0;
      // the wall between the doors is dark stone up to the door heads, white above; the working lift's opening stays free
      for (const [a, b] of own ? [[d0, L[0] - 0.1], [L[1] + 0.1, d1]] : [[d0, d1]]) vq('granite', 'd', at, a, b, Y, Y + 2.62, f, stone);
      if (own) { vq('granite', 'd', at, L[0] - 0.1, L[1] + 0.1, Y + BE_LIFT.doorH + 0.05, Y + 2.62, f, stone); for (const [a, b, y0, y1] of [[BE_LIFT.d0, L[0], 0, T.hall], [L[1], BE_LIFT.d1, 0, T.hall], [L[0], L[1], BE_LIFT.doorH, T.hall]]) solid(c_, s1, s1 + 0.2, a, b, Y + y0, Y + y1, 'wall'); hq(B('granite'), s1 - 0.02, BE_LIFT.s0 + 0.28, L[0], L[1], Y + 0.003, true, C.graniteDark); for (const e of [L[0], L[1]]) vqS(B('metal'), e, s1, BE_LIFT.s0 + 0.1, Y, Y + BE_LIFT.doorH, e === L[0] ? 1 : -1, C.steel); hq(B('metal'), s1, BE_LIFT.s0 + 0.1, L[0], L[1], Y + BE_LIFT.doorH, false, C.steel); }
      vq('white', 'd', at, d0, d1, Y + 2.62, Y + T.hall, f, C.white); on('granite', 'd', at, f, d0, d1, 0, 0.05, Y + 2.56, Y + 2.68, dark);
      for (const e of [d0 + 0.07, 4.72, 7.72, d1 - 0.07]) on('granite', 'd', at, f, e - 0.07, e + 0.07, 0, 0.05, Y, Y + 2.6, dark);
      for (const d of own ? [3.2, 9.2] : [3.2, 6.2, 9.2]) {
        on('metal', 'd', at, f, d - 0.9, d - 0.006, 0.004, 0.022, Y, Y + 2.3, col('#b9bfc4')); on('metal', 'd', at, f, d + 0.006, d + 0.9, 0.004, 0.022, Y, Y + 2.3, col('#b9bfc4')); on('dark', 'd', at, f, d - 0.006, d + 0.006, 0.004, 0.012, Y, Y + 2.3, C.black);
        for (const e of [-1, 0.9]) on('metal', 'd', at, f, d + e, d + e + 0.1, 0.004, 0.05, Y, Y + 2.4, col('#9aa0a4')); on('metal', 'd', at, f, d - 0.9, d + 0.9, 0.004, 0.05, Y + 2.3, Y + 2.4, col('#9aa0a4'));
        sign(k.decal, art.noLift, at, d, Y + 1.45, 0.42, 0.3, face('d', f), 0.03);
      }
      // the floor's number on a black plate hanging at the end of the bank, one floor down the next
      for (const [fy, r, t] of [[Y, art.twelve, 1], [T.eleven, art.eleven, 0.6]] as const) { void t; bx(B('dark'), sg * 5.95 - 0.02, sg * 5.95 + 0.02, 10.75, 11.45, fy + 1.45, fy + 2.75, C.black); for (const n of [NS, NEG(NS)]) sign(k.decal, r, sg * 5.95, 11.1, fy + 2.1, 0.66, 1.26, n, 0.025); }
    }
    for (const sg of [1, -1]) { const at = sg > 0 ? s1 : s0; vq('granite', 'd', at, d0, d1, T.eleven, T.eleven + 2.6, -sg, tone(stone, 0.5)); vq('white', 'd', at, d0, d1, T.eleven + 2.6, T.eleven + T.hall, -sg, tone(C.white, 0.5)); for (const d of [3.2, 6.2, 9.2]) on('metal', 'd', at, -sg, d - 0.9, d + 0.9, 0.004, 0.022, T.eleven, T.eleven + 2.3, col('#5f6367')); } vqS(B('white'), d0, s0, s1, T.eleven, T.eleven + T.hall, 1, tone(C.white, 0.5));
    // a ring of glass prisms hangs in the void one floor down (7:02)
    const y = T.eleven + 1.35, cy = 6.1, r = 2.0, n = 44, at = (q: number, rr: number): V2 => [Math.cos((q / n) * Math.PI * 2) * rr, cy + Math.sin((q / n) * Math.PI * 2) * rr * 1.25];
    for (let q = 0; q < n; q++) { const [a, d] = at(q, r), [e, g] = at(q + 1, r); B('metal').beam(P3at(a, d, y + 0.5), P3at(e, g, y + 0.5), 0.05, 0.05, col('#8d7340')); bx(B('polished'), a - 0.035, a + 0.035, d - 0.035, d + 0.035, y - 0.1 - (q % 3) * 0.06, y + 0.46, col(q % 2 ? '#dfe6e6' : '#c3cfd0')); }
    for (const q of [0, 11, 22, 33]) { const [a, d] = at(q, r); B('metal').beam(P3at(a, d, y + 0.5), P3at(a * 0.2, cy + (d - cy) * 0.2, Y + T.high), 0.012, 0.012, C.steel); }
  }

  // ------------------------------------------------------------------ what shuts the rest off: folding grilles with a padlock
  const grille = (axis: Axis, at: number, a: number, b: number, fy: number, h: number, t = 1) => {
    const m = B('metal'), L = b - a - 0.06, n = Math.round(L / 0.16), w = L / n, box = (u0: number, u1: number, q: number, y0: number, y1: number, c = C.black) => (axis === 's' ? bx(m, u0, u1, at - q, at + q, y0, y1, c) : bx(m, at - q, at + q, u0, u1, y0, y1, c)), q = (u: number, y: number) => (axis === 's' ? P3at(u, at, y) : P3at(at, u, y));
    for (let i = 0; i <= n; i++) { const u = a + 0.03 + w * i; box(u - 0.012, u + 0.012, 0.02, fy, fy + h); if (i < n) for (const y of [0.45, 1.25, 2.05]) for (const e of [-1, 1]) m.beam(q(u, fy + y - e * 0.16), q(u + w, fy + y + e * 0.16), 0.014, 0.01, C.black); }
    for (const y of [fy + 0.01, fy + h - 0.02]) box(a, b, 0.025, y, y + 0.035); box((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, 0.06, fy + 0.95, fy + 1.1, col('#b99a3c')); void t;
  };
  grille('d', T.shut.s, RING[2], VOID[2] - 0.05, Y, T.hall); solid(c_, T.shut.s - 0.08, T.shut.s + 0.08, RING[2], VOID[2] + 0.1, Y, Y + T.hall, 'wall', 'metal');
  grille('s', T.shut.d, VOID[1] + 0.05, RING[1], Y, T.hall); solid(c_, VOID[1] - 0.1, RING[1], T.shut.d - 0.08, T.shut.d + 0.08, Y, Y + T.hall, 'wall', 'metal');
  sign(k.decal, art.shut, T.shut.s, 11.8, Y + 1.5, 0.62, 0.44, NS, 0.05); sign(k.decal, art.shut, 24.15, T.shut.d, Y + 1.5, 0.62, 0.44, NEG(ND), 0.05);

  // ------------------------------------------------------------------ hall in front of the stair
  {
    const [s0, s1, d0, d1] = HALL;
    wall('d', s0, 1, d0, RING[2], Y, T.hall, 1); wall('d', s1, -1, d0, d1, Y, T.hall, 1); wall('s', d1, -1, s0, s1, Y, T.hall, 1);
    door('s', d1, -1, 28.3, Y, 1);
    // the red cabinet for the hose right of the stair, call points beside it (15:29), the way up in large letters
    const red = col('#98141b'), at = s1; on('paint', 'd', at, -1, 7.7, 9.2, 0, 0.2, Y + 0.1, Y + 2.05, red); for (const [a, b] of [[7.74, 8.43], [8.47, 9.16]]) { on('paint', 'd', at, -1, a, b, 0.2, 0.225, Y + 0.14, Y + 2.01, col('#a61a22')); for (const [v0, v1] of [[1.2, 1.75], [0.35, 0.95]]) on('dark', 'd', at, -1, a + 0.14, b - 0.14, 0.225, 0.23, Y + v0, Y + v1, col('#17191b')); } solid(c_, at - 0.22, at, 7.7, 9.2, Y, Y + 2.05, 'wall', 'metal');
    for (const v of [0.95, 1.45]) on('paint', 'd', at, -1, 9.42, 9.62, 0, 0.07, Y + v, Y + v + 0.2, red);
    sign(k.decal, art.up, s1, 11.6, Y + 1.72, 1.5, 0.75, NEG(NS)); sign(k.decal, art.flight, s0, 8.2, Y + 1.75, 0.5, 0.5, NS);
  }

  // ------------------------------------------------------------------ the stairs: 12th → half landing → 13th, and one flight down into the dark
  {
    const a0 = ST.s0 + 0.1, a1 = ST.s1 - 0.1, mid = (a0 + a1) / 2, top = ST.at - ST.run, U: V2 = [a0, mid - 0.08], W: V2 = [mid + 0.08, a1], m = Y + FH / 2, y2 = Y + FH, dn = Y - FH / 2, roof = y2 + 2.75, g = B('granite'), pl = B('plaster'), pt = B('paint'), M = B('metal');
    const steps = (l: V2, from: number, to: number, y0: number, y1: number, under = true) => {
      const n = 12, run = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const d = from + run * i, e = d + run, yt = y0 + ((y1 - y0) * (i + 1)) / n, yb = yt - (y1 - y0) / n, f = Math.sign(run);
        hq(g, l[0], l[1], Math.min(d - f * 0.02, e), Math.max(d - f * 0.02, e), yt, true, C.step, 0.5); vqS(g, d, l[0], l[1], yb, yt - 0.03, -f, C.riser); vqS(g, d - f * 0.02, l[0], l[1], yt - 0.035, yt, -f, C.step);
      }
      if (under) pl.beam(P3at((l[0] + l[1]) / 2, from, y0 - 0.16), P3at((l[0] + l[1]) / 2, to, y1 - 0.16), l[1] - l[0], 0.1, C.ceiling);
    };
    /** White parapet between the flights, a flat black rail on it and two bars over that. */
    const parapet = (d0: number, d1: number, ya: number, yb: number) => {
      pl.beam(P3at(mid, d0, ya + 0.1), P3at(mid, d1, yb + 0.1), 0.14, 0.74, C.white); pt.beam(P3at(mid, d0, ya + 0.49), P3at(mid, d1, yb + 0.49), 0.17, 0.04, C.skirting);
      M.beam(P3at(mid, d0, ya + 0.97), P3at(mid, d1, yb + 0.97), 0.06, 0.045, C.black); M.beam(P3at(mid, d0, ya + 0.74), P3at(mid, d1, yb + 0.74), 0.022, 0.022, C.black);
      for (const q of [0.04, 0.35, 0.66, 0.96]) { const d = d0 + (d1 - d0) * q, y = ya + (yb - ya) * q; bx(M, mid - 0.018, mid + 0.018, d - 0.018, d + 0.018, y + 0.48, y + 0.96, C.black); }
    };
    const side = (s: number, d0: number, d1: number, ya: number, yb: number) => { pt.beam(P3at(s, d0, ya + 0.2), P3at(s, d1, yb + 0.2), 0.03, 0.32, C.skirting); M.beam(P3at(s, d0, ya + 0.95), P3at(s, d1, yb + 0.95), 0.05, 0.05, C.black); };
    // walls of the well, from the landing below to the roof over the 13th floor
    vqD(pl, a0, ST.end, ST.at, Y, roof, 1, C.white); vqD(pl, a0, ST.end, top, dn, Y, 1, C.white); vqD(pl, a1, ST.end, ST.at, dn, roof, -1, C.white); vqS(pl, ST.end, a0, a1, dn, roof, 1, C.white); vqS(pl, ST.at, W[0], a1, dn, Y - 0.02, -1, C.white);
    for (const [s0, s1] of [[ST.s0, a0], [a1, ST.s1]]) { solid(c_, s0, s1, ST.end, ST.at, dn, Y + FH, 'wall'); bx(pl, s0, s1, ST.at - 0.02, ST.at, Y, Y + T.hall, C.white); }
    vqS(pl, ST.at - 0.001, a0, a1, Y + T.hall, y2, -1, C.white); // edge of the 13th floor's slab
    steps(U, ST.at, top, Y, m, false); steps(W, top, ST.at, m, y2); steps(W, top, ST.at, dn, Y, false);
    for (const [y, l] of [[m, 1], [dn, 0]]) {
      hq(g, a0, a1, ST.end, top, y + 0.003, true, C.step, 0.5);
      if (l) { hq(pl, a0, a1, ST.end, top, y - 0.3, false, C.ceiling); vqS(pl, top, a0, a1, y - 0.3, y, 1, C.white); }
      vqS(pt, ST.end + 0.01, a0, a1, y, y + 0.3, 1, C.skirting); vqD(pt, a0 + 0.01, ST.end, top, y, y + 0.3, 1, C.skirting); vqD(pt, a1 - 0.01, ST.end, top, y, y + 0.3, -1, C.skirting); on('paint', 's', ST.end, 1, a0, a1, 0, 0.028, y + 1, y + 1.045, C.dado);
    }
    side(a0, ST.at, top, Y, m); side(a1, top, ST.at, m, y2); side(a1, top, ST.at, dn, Y); parapet(ST.at, top, Y, m); parapet(top, ST.at, m, y2);
    vqD(pl, W[0] - 0.01, top, ST.at, dn, Y, 1, C.white); // cheek of the way down: under the first flight it is solid
    flight(c_, 'd', ST.at, top, U[0], U[1], Y, m, 'stair'); flight(c_, 'd', top, ST.at, W[0], W[1], m, y2, 'stair'); flight(c_, 'd', top, ST.at, W[0], W[1], dn, Y, 'stair');
    solid(c_, a0, a1, ST.end, top, m - 0.3, m, 'landing');
    flightRail(c_, 'd', ST.at, top + 0.3, mid, Y, m - 0.14); flightRail(c_, 'd', top + 0.3, ST.at, mid, m + 0.14, y2);
    // on the 13th floor: the parapet goes on across the first flight
    bx(pl, a0, mid + 0.07, ST.at, ST.at + 0.14, y2 - 0.02, y2 + 0.5, C.white); bx(pt, a0, mid + 0.08, ST.at - 0.015, ST.at + 0.155, y2 + 0.5, y2 + 0.54, C.skirting); bx(M, a0, mid + 0.07, ST.at + 0.04, ST.at + 0.1, y2 + 0.96, y2 + 1.0, C.black); bx(M, a0, mid + 0.07, ST.at + 0.06, ST.at + 0.08, y2 + 0.74, y2 + 0.76, C.black);
    for (const s of [a0 + 0.04, (a0 + mid) / 2, mid]) bx(M, s - 0.018, s + 0.018, ST.at + 0.052, ST.at + 0.088, y2 + 0.54, y2 + 0.98, C.black); rail(c_, [a0, ST.at + 0.07], [mid + 0.07, ST.at + 0.07], y2, 1.1);
    // the next flight down is shut: a grille, a few steps behind it
    grille('s', top + 0.03, a0, mid, dn, 2.5); solid(c_, a0, mid, top - 0.06, top + 0.3, dn, Y, 'wall', 'metal');
    { const n = 7, r = ST.run / 12, x = mid - 0.05; for (let i = 0; i < n; i++) { const d = top + 0.1 + r * i; hq(g, a0, x, d, d + r, dn - 0.16 * (i + 1) + 0.02, true, tone(C.step, 0.5 - i * 0.06)); vqS(g, d, a0, x, dn - 0.16 * (i + 1), dn - 0.16 * i + 0.02, 1, tone(C.riser, 0.5 - i * 0.06)); } const e = top + 0.1 + r * n; vqS(pl, e, a0, x, dn - 1.4, Y, -1, col('#1a1b1d')); vqD(pl, a0, top, e, dn - 1.4, Y, 1, col('#3a3b3d')); vqD(pl, x, top, e, dn - 1.4, Y, -1, col('#333436')); hq(pl, a0, x, top, e, Y - 0.05, false, col('#2a2b2d')); }
    // high strip of a window on the half landing (daylight behind louvres), a down pipe in the corner, the floor's number
    for (const y of [m, dn]) {
      const p0 = a0 + 1.5, p1 = a1 - 0.5, v0 = y + 1.95, v1 = y + 2.35, d = ST.end + 0.02, n = ND;
      for (let q = 0; q < 5; q++) { const e = v0 + q * 0.08, c = col('#e9edf0').multiplyScalar(0.86 + 0.14 * ((q * 7) % 5) / 4), v = ([[p0, e], [p1, e], [p1, e + 0.07], [p0, e + 0.07]] as const).map(([s, yy], i) => { const w = P(s, d); return k.day.vert(w[0], yy, w[1], n[0], 0, n[2], i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0, c); }); k.day.quad(v[1], v[0], v[3], v[2]); }
      for (const [s0, s1, e0, e1] of [[p0 - 0.05, p1 + 0.05, v0 - 0.05, v0], [p0 - 0.05, p1 + 0.05, v1, v1 + 0.05], [p0 - 0.05, p0, v0, v1], [p1, p1 + 0.05, v0, v1], [(p0 + p1) / 2 - 0.03, (p0 + p1) / 2 + 0.03, v0, v1]]) bx(pt, s0, s1, ST.end, ST.end + 0.06, e0, e1, C.pvc);
      const q = P(a1 - 0.14, ST.end + 0.14); pt.cylinder(q[0], y, q[1], 0.055, y === m ? roof - y : FH, 8, C.pvc); for (const e of [0.5, 1.7]) pt.cylinder(q[0], y + e, q[1], 0.07, 0.1, 8, C.pvc);
    }
    sign(k.decal, art.flight, a0 + 0.75, ST.end, m + 1.55, 0.6, 0.6, ND);
    for (const s of [a0, a1]) vqS(pl, ST.at, s === a0 ? ST.s0 - 0.45 : a1, s === a0 ? a0 : ST.s1, y2, roof, 1, C.white);
  }

  // ------------------------------------------------------------------ tubes: a few still burn
  for (const [s, d, a, b] of [[4.9, 4.6, 0.14, 1.2], [4.9, 9.2, 0.14, 1.2], [0, 11.85, 1.2, 0.14], [7.6, 11.85, 1.2, 0.14], [14.6, 11.85, 1.2, 0.14], [21.4, 11.85, 1.2, 0.14], [-14, 11.85, 1.2, 0.14], [24.2, 18, 0.14, 1.2], [12, 22.6, 1.2, 0.14], [-3, 22.6, 1.2, 0.14], [-18, 22.6, 1.2, 0.14], [28.1, 9.6, 1.2, 0.14], [-5, 8.0, 0.14, 1.2]]) near.flight(s, Y + T.hall - 0.02, d, a, b);
  near.flight(28.1, Y + FH + 2.7, 2.0, 1.2, 0.12);
  void BE_LEVELS;
}
