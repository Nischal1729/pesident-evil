import * as THREE from 'three';
import type { StaticCollision } from '../../sim/Collision';
import { SHELL_WINDOWS } from '../bayfacade';
import { GeoBuffer } from '../buildings';
import { col, type DetailKey, type WorldKit } from '../kit';
import { BE_LIFT, type V2 } from '../layout';
import { mainsPowered, worldUniforms } from '../materials';
import { type P3 } from '../shapes';
import { detailMaterial } from '../surfaces/detail';
import { decalTexture, outsideTexture } from './decals';
import { D, flight, flightRail, hq, ND, NEG, NS, P, P3at, rail, solid, bx, vqD, vqS } from './frame';
import { furnishHall, furnishRoom } from './furnish';
import { COLUMNS, CORES, edges, FH, FL, HALL_H, HEAD, HIGH, LOBBY, OPENINGS, ROOM_H, ROOMS, room, RUN, STAIRS, STUB, TOP, tiles, VOID, well, at as regionAt, type Edge, type Opening, type Region, type Stair } from './plan';

/** Albedo colours of the interior (vertex colours). */
export const C = {
  white: col('#eeece6'), ceiling: col('#f1f0ec'), floor: col('#90938e'), floorRoom: col('#a5a49f'), skirting: col('#26272a'), dado: col('#222326'), kerb: col('#575a63'),
  plum: col('#74544f'), top: col('#a48b75'), cream: col('#e9dfd0'), trim: col('#c08a4c'), pvc: col('#eeeeea'), mat: col('#2f2d2c'), switch: col('#b9bbb8'), granite: col('#b9b7b1'), graniteDark: col('#35363a'), black: col('#1d1f22'), steel: col('#a9aeb3'),
  timber: col('#c08a4e'), timberDark: col('#8e5f33'), orange: col('#dc8512'), door: col('#b07b45'), frame: col('#6b4a2c'), desk: col('#b98d5f'), legs: col('#3a3d41'), chair: col('#2e3238'), screen: col('#15181c'), red: col('#b3202c'), step: col('#85878a'), riser: col('#3d3f42'),
};
export type Mat = DetailKey | 'lamp' | 'decal' | 'screen' | 'day' | 'hall';
/** What the furniture builders draw with. */
export interface Draw {
  kit: WorldKit; col: StaticCollision;
  /** buffer of a material in the current zone */
  B: (k: Mat) => GeoBuffer;
  glass: () => GeoBuffer;
  /** printed quad from the decal sheet, facing `n`, centred at (s, d, y) */
  decal: (key: string, s: number, d: number, y: number, w: number, h: number, n: P3, into?: 'decal' | 'screen') => void;
  tube: (s: number, d: number, y: number, alongS: boolean, len?: number) => void;
  panel: (s: number, d: number, y: number, w?: number, l?: number) => void;
  /** rectangle in a wall's own plane: u along the wall, `o` metres out from its surface on side `face` */
  onWall: (m: Mat, axis: 's' | 'd', at: number, face: number, u0: number, u1: number, o0: number, o1: number, y0: number, y1: number, c: THREE.Color) => void;
}
/** Plate texts: every door of every floor, then the black signs (#). */
const NAMES: Record<string, string> = { class: 'Class Room', office: 'Office', lab: 'Laboratory', exam: 'Examination Hall', bio: 'Biology Laboratory', seminar: 'Seminar Hall', wc: '' };
const plateOf = (id: string, f: number): string => { const r = room(id); return id === 'S1' && !f ? 'G01 Research Laboratory' /* 2023 walk 3:48 */ : `${['G', '1', '2'][f]}${r.no} ${id === 'O5' ? (f ? 'Faculty' : 'Department Office') : id === 'S1' ? 'Staff Room' : id === 'R8' && f === 1 ? 'Computer Laboratory' : NAMES[r.kind[f]]}`; };

export interface EntranceGlass { buf: GeoBuffer; mat: THREE.Material }

export function buildBEInterior(kit: WorldKit, entrance: EntranceGlass): void {
  const c_ = kit.collision;
  const plates = [...new Set(ROOMS.filter((r) => r.no).flatMap((r) => [0, 1, 2].map((f) => plateOf(r.id, f)))), '#TOILETS', '#STAIRS', '#LIFT', '#STORE', '#SERVICE LIFT', '#ACCESSIBLE TOILET', '#EXIT', '#ELECTRICAL'];
  const { tex, uv } = decalTexture(plates);
  // ------------------------------------------------------------------------------------------ buffers, by zone and material
  const bufs = new Map<string, GeoBuffer>();
  let zone = 'c';
  /** c: lobby, void and what shows through the entrance; w: the rest of the structure; f0…f2: furniture of a floor's rooms. */
  const zoneOf = (s: number, d: number) => { zone = (Math.abs(s) < 13.3 && d < 24.1) || (Math.abs(s) < 11 && d < 37.2) ? 'c' : 'w'; };
  // few meshes: looks that hardly differ share a material, and what is a handful of quads is one mesh for the whole block
  const LIKE: Partial<Record<Mat, Mat>> = { dark: 'paint', polished: 'hall' }, ONE = new Set<Mat>(['decal', 'lamp', 'screen', 'glass', 'day', 'granite']);
  const B = (k: Mat): GeoBuffer => {
    let m = LIKE[k] ?? k, z = zone;
    if (ONE.has(m)) z = 'c'; else if (z[0] === 'f' && m !== 'wood') m = 'paint';
    const q = `${z}|${m}`; let b = bufs.get(q); if (!b) bufs.set(q, (b = new GeoBuffer({ color: true, dry: true, grain: m }))); return b;
  };
  const decal: Draw['decal'] = (key, s, d, y, w, h, n, into = 'decal') => {
    const r = uv[key]; if (!r) { if (import.meta.env.DEV) console.warn('[be] no decal', key); return; }
    const b = B(into), rx = n[2], rz = -n[0], q = P(s, d), x = q[0] + n[0] * 0.012, z = q[1] + n[2] * 0.012;
    const i = ([[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]] as const).map(([a, e, u, v]) => b.vert(x + (rx * w * a) / 2, y + (h * e) / 2, z + (rz * w * a) / 2, n[0], 0, n[2], r[u], r[v]));
    b.quad(i[0], i[1], i[2], i[3]);
  };
  const tube: Draw['tube'] = (s, d, y, alongS, len = 1.2) => {
    const a = len / 2;
    if (alongS) { bx(B('metal'), s - a - 0.03, s + a + 0.03, d - 0.07, d + 0.07, y - 0.05, y, C.white); bx(B('lamp'), s - a, s + a, d - 0.03, d + 0.03, y - 0.075, y - 0.045, C.white); }
    else { bx(B('metal'), s - 0.07, s + 0.07, d - a - 0.03, d + a + 0.03, y - 0.05, y, C.white); bx(B('lamp'), s - 0.03, s + 0.03, d - a, d + a, y - 0.075, y - 0.045, C.white); }
  };
  const panel: Draw['panel'] = (s, d, y, w = 0.42, l = 0.42) => { hq(B('paint'), s - w / 2 - 0.03, s + w / 2 + 0.03, d - l / 2 - 0.03, d + l / 2 + 0.03, y - 0.006, false, C.pvc); hq(B('lamp'), s - w / 2, s + w / 2, d - l / 2, d + l / 2, y - 0.012, false, C.white); };
  /** Small round lamp flush in the ceiling (2021 tour 3:34, 2026 walk 4:08). What lights the hall is a plate of the old size hidden just above the ceiling: the light grid goes by area. */
  const downlight = (s: number, d: number, y: number) => {
    const disk = (m: Mat, r: number, yy: number, c: THREE.Color) => { const b = B(m), n = 12, v = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, q = P(s + Math.cos(a) * r, d + Math.sin(a) * r); return b.vert(q[0], yy, q[1], 0, -1, 0, 0, 0, c); }), q = P(s, d), o = b.vert(q[0], yy, q[1], 0, -1, 0, 0, 0, c), [p0, p1, p2] = [q, P(s + 1, d), P(s, d + 1)], flip = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]) > 0; for (let k = 0; k < n; k++) { const e = v[(k + 1) % n]; if (flip) b.tri(o, v[k], e); else b.tri(o, e, v[k]); } };
    disk('paint', 0.16, y - 0.008, C.pvc); disk('lamp', 0.12, y - 0.014, C.white); hq(B('lamp'), s - 0.2, s + 0.2, d - 0.2, d + 0.2, y + 0.03, false, C.white);
  };
  const onWall: Draw['onWall'] = (m, axis, at, face, u0, u1, o0, o1, y0, y1, c) => { const a = at + face * o0, b = at + face * o1; if (axis === 's') bx(B(m), u0, u1, Math.min(a, b), Math.max(a, b), y0, y1, c); else bx(B(m), Math.min(a, b), Math.max(a, b), u0, u1, y0, y1, c); };
  const draw: Draw = { kit, col: c_, B, decal, tube, panel, onWall, glass: () => B('glass') };

  // ------------------------------------------------------------------------------------------ floors, slabs, ceilings
  const open = (r: Region) => r.kind === 'void' || r.kind === 'lobby' || r.kind === 'well';
  const isCore = (r: Region) => r.kind === 'none' || r.kind === 'core';
  // ground floor: one podium prism per piece (the plinth outside meets it at the entrance wall)
  for (const t of tiles((r) => (r.kind === 'none' || r.kind === 'void' ? '' : 'x'), 0)) solid(c_, ...t.r, 0, FL[0], 'be:floor');
  solid(c_, -6.5, 6.5, 1.3, 1.62, 0, FL[0], 'be:floor');
  for (let f = 0; f < 3; f++) {
    for (const t of tiles((r) => (isCore(r) || r.kind === 'void' || (f && open(r)) ? '' : r.kind === 'room' ? 'room' : 'hall'), f)) {
      const [s0, s1, d0, d1] = t.r, room = t.k === 'room'; zoneOf((s0 + s1) / 2, (d0 + d1) / 2); if (Math.min(Math.abs(s0), Math.abs(s1)) < 12 && d0 < 14) zone = 'c';
      hq(B(room ? 'polished' : 'hall'), s0, s1, d0, d1, FL[f] + 0.004, true, room ? C.floorRoom : C.floor, 0.5);
    }
    if (f) for (const t of tiles((r, _a, below) => (isCore(r) || open(r) ? '' : below.kind === 'room' ? 'thin' : 'thick'), f)) {
      const k = t.k === 'thin' ? FH - ROOM_H : FH - HALL_H; zoneOf((t.r[0] + t.r[1]) / 2, (t.r[2] + t.r[3]) / 2);
      solid(c_, ...t.r, FL[f] - k, FL[f], 'be:slab');
      hq(B('plaster'), ...t.r, FL[f] - k, false, C.ceiling, 0.5);
    }
  }
  for (const t of tiles((r) => (isCore(r) ? '' : open(r) || r.kind === 'room' ? 'high' : 'hall'), 2)) { zoneOf((t.r[0] + t.r[1]) / 2, (t.r[2] + t.r[3]) / 2); hq(B('plaster'), ...t.r, t.k === 'high' ? HIGH : FL[2] + HALL_H, false, C.ceiling, 0.5); }

  // ------------------------------------------------------------------------------------------ walls
  const walls = new Map<string, [number, number][]>(); // solid wall pieces, joined over the floors below
  const wallSolid = (axis: 's' | 'd', a0: number, a1: number, d0: number, d1: number, y0: number, y1: number) => { const k = [axis, a0.toFixed(2), a1.toFixed(2), d0.toFixed(2), d1.toFixed(2)].join(); const l = walls.get(k) ?? []; const e = l[l.length - 1]; if (e && Math.abs(e[1] - y0) < 0.01) e[1] = y1; else l.push([y0, y1]); walls.set(k, l); };
  /** Finish of a wall face over u a…b from the floor up. Hall: black skirting and a thin black rail at 1 m; class rooms: plum paint under a timber line. */
  const finish = (r: Region, f: number, axis: 's' | 'd', at: number, face: number, a: number, b: number) => {
    if (b - a < 0.04 || r.kind === 'void' || r.kind === 'lobby' || r.kind === 'well' || (f === 0 && axis === 'd' && Math.abs(Math.abs(at) - 6.1) < 0.05)) return;
    const fy = FL[f], q = axis === 's' ? vqS : vqD, pt = B('paint'), kind = r.kind === 'room' ? room(r.id).kind[f] : 'hall';
    if (kind === 'hall') { // where shoes, mops and trolleys touch the wall it is greyer; the dirt runs out half a metre up, where it meets the wall
      const n = Math.max(1, Math.round((b - a) / 0.8)), g = B('plaster'), nv: P3 = axis === 's' ? (face > 0 ? ND : NEG(ND)) : face > 0 ? NS : NEG(NS), w = (u: number, out = 0.01) => (axis === 's' ? P(u, at + face * out) : P(at + face * out, u)), dirt = (u: number) => { const h = Math.abs(Math.sin(u * 12.9898 + at * 78.233 + f * 37.7) * 43758.5453) % 1; return C.white.clone().multiplyScalar(0.72 + 0.24 * h); };
      for (let k = 0; k < n; k++) { const u0 = a + ((b - a) * k) / n, u1 = a + ((b - a) * (k + 1)) / n, [p0, p1, p2, p3] = [w(u0), w(u1), w(u1, 0.001), w(u0, 0.001)], v = [g.vert(p0[0], fy + 0.3, p0[1], ...nv, u0, 0.3, dirt(u0)), g.vert(p1[0], fy + 0.3, p1[1], ...nv, u1, 0.3, dirt(u1)), g.vert(p2[0], fy + 0.78, p2[1], ...nv, u1, 0.78, C.white), g.vert(p3[0], fy + 0.78, p3[1], ...nv, u0, 0.78, C.white)], left = (p1[0] - p0[0]) * nv[2] - (p1[1] - p0[1]) * nv[0] < 0; if (left) g.quad(v[1], v[0], v[3], v[2]); else g.quad(v[0], v[1], v[2], v[3]); }
      q(pt, at + face * 0.008, a, b, fy, fy + 0.3, face, C.skirting); onWall('paint', axis, at, face, a, b, 0, 0.028, fy + 1.0, fy + 1.045, C.dado); return; }
    if (kind === 'wc') { q(B('polished'), at + face * 0.008, a, b, fy, fy + 2.1, face, col('#cfdadd')); return; }
    q(pt, at + face * 0.01, a, b, fy, fy + 0.1, face, C.skirting);
    if (kind === 'class' || kind === 'seminar' || kind === 'exam') { q(pt, at + face * 0.008, a, b, fy + 0.1, fy + 1.05, face, C.plum); onWall('wood', axis, at, face, a, b, 0, 0.022, fy + 1.05, fy + 1.09, C.trim); }
  };
  const pvcWindow = (axis: 's' | 'd', at: number, a: number, b: number, Y0: number, Y1: number, half: number, barsSide: number, transom = 0) => {
    const w = (u0: number, u1: number, y0: number, y1: number, h = 0.03) => onWall('paint', axis, at, 1, u0, u1, -h, h, y0, y1, C.pvc), fw = 0.05, m = (a + b) / 2;
    w(a, b, Y0, Y0 + fw); w(a, b, Y1 - fw, Y1); w(a, a + fw, Y0, Y1); w(b - fw, b, Y0, Y1); w(m - 0.04, m + 0.04, Y0, Y1);
    const top = transom ? Y1 - transom : Y1;
    if (transom) { w(a, b, top - 0.03, top + 0.03); for (let y = top + 0.07; y < Y1 - 0.06; y += 0.085) onWall('dark', axis, at, 1, a + fw, b - fw, -0.022, 0.012, y, y + 0.05, col('#54585c')); }
    if (barsSide) for (let y = Y0 + 0.17; y < top - 0.06; y += 0.17) onWall('metal', axis, at, barsSide, a, b, half * 0.45, half * 0.45 + 0.014, y, y + 0.014, C.black);
  };
  const leaf = (axis: 's' | 'd', at: number, inS: number, hinge: number, dir: number, mode: string, fy: number) => {
    // a timber leaf 1 m wide with a tall vision panel, folded back flat on the wall or standing open at a right angle
    const H1 = HEAD - 0.05, pan = col('#4f5a60'), o0 = 0.11, t = 0.042;
    if (mode === 'flat') {
      const u0 = Math.min(hinge, hinge + dir * 0.96), u1 = Math.max(hinge, hinge + dir * 0.96), m = (u0 + u1) / 2, h = hinge + dir * 0.86;
      onWall('wood', axis, at, inS, u0, u1, o0, o0 + t, fy + 0.02, fy + H1, C.door); onWall('dark', axis, at, inS, m - 0.07, m + 0.07, o0 + t, o0 + t + 0.004, fy + 0.8, fy + 1.95, pan); onWall('metal', axis, at, inS, h - 0.015, h + 0.015, o0 + t, o0 + t + 0.045, fy + 0.95, fy + 1.15, C.steel);
    } else if (mode === 'side') {
      const u = hinge + dir * 0.02;
      onWall('wood', axis, at, inS, Math.min(u, u + dir * t), Math.max(u, u + dir * t), o0, o0 + 0.96, fy + 0.02, fy + H1, C.door);
      onWall('dark', axis, at, inS, Math.min(u - dir * 0.004, u + dir * (t + 0.004)), Math.max(u - dir * 0.004, u + dir * (t + 0.004)), o0 + 0.42, o0 + 0.56, fy + 0.8, fy + 1.95, pan);
    }
  };
  const isWall = (e: Edge): boolean => {
    const a = e.lo.kind, b = e.hi.kind;
    if (isCore(e.lo) && isCore(e.hi)) return false;
    if (isCore(e.lo) || isCore(e.hi)) return !(e.axis === 's' && e.at < 1.7 && Math.max(Math.abs(e.a), Math.abs(e.b)) < 6.6); // (the glass front stands there)
    return a === 'room' || b === 'room' || (a === 'well' && b === 'well');
  };
  const wallEdge = (e: Edge, f: number, extra = false) => {
    const fy = FL[f], top = f < 2 ? FL[f + 1] : TOP, sink = f ? 0.03 : 0, // drawn a hair lower than it stands: no wall top level with the floor in the doorways above
       outer = e.lo.kind === 'none' ? -1 : e.hi.kind === 'none' ? 1 : 0;
    // thickness: 0.2 about the line between regions, outer walls stand outside it
    const T = outer ? (e.axis === 's' ? (e.at < 2 ? 0.55 : 0.24) : e.at < -30 || e.at > 30 ? 0.35 : 0.2) : 0.1, lo = outer ? (outer < 0 ? e.at - T : e.at) : e.at - 0.1, hi = outer ? (outer < 0 ? e.at : e.at + T) : e.at + 0.1;
    const ext = e.axis === 's' && !extra ? 0.09 : 0, A = e.a - ext, Z = e.b + ext;
    zoneOf(e.axis === 's' ? (e.a + e.b) / 2 : e.at, e.axis === 's' ? e.at : (e.a + e.b) / 2);
    if (e.axis === 's' && f === 0 && e.at > 10 && e.at < 24.2 && e.a < 13.3 && e.b > -13.3) zone = 'c';
    const box = (m: Mat, u0: number, u1: number, y0: number, y1: number, c: THREE.Color) => { GeoBuffer.footless = e.lo.kind === 'well' || e.hi.kind === 'well'; if (f < 2 && y1 === top) y1 -= 0.03; if (y0 === fy) y0 -= f && GeoBuffer.footless ? sink + 0.02 : sink; if (u1 - u0 < 0.005 || y1 - y0 < 0.005) { GeoBuffer.footless = false; return; } if (e.axis === 's') bx(B(m), u0, u1, lo, hi, y0, y1, c, 0.5); else bx(B(m), lo, hi, u0, u1, y0, y1, c, 0.5); GeoBuffer.footless = false; };
    const stop = (u0: number, u1: number, y0: number, y1: number) => { if (e.axis === 's') wallSolid('s', u0, u1, lo, hi, y0, y1); else wallSolid('d', lo, hi, u0, u1, y0, y1); };
    if (f && [e.lo, e.hi].some((r) => r.kind === 'void')) { // no wall below it: it hangs down to the ceiling of the walk under it (2026 walk 4:08)
      const m = (e.a + e.b) / 2, q = (k: number) => (e.axis === 's' ? regionAt(f - 1, m, e.at + k) : regionAt(f - 1, e.at + k, m));
      if (q(-0.05).kind === 'hall' && q(0.05).kind === 'hall') box('plaster', A, Z, fy - (FH - HALL_H), fy, C.white);
    }
    const list: { a: number; b: number; y0?: number; y1?: number; o?: Opening; plane?: number }[] = OPENINGS.filter((q) => q.axis === e.axis && Math.abs(q.at - e.at) < 0.02 && q.f.includes(f) && q.a > e.a - 0.01 && q.b < e.b + 0.01).map((q) => ({ a: q.a, b: q.b, o: q }));
    if (outer) for (const w of SHELL_WINDOWS) {
      // the shell's windows that stand in front of this wall, as holes in it
      if (w.y0 < fy + 0.3 || w.y1 > top) continue;
      const [[s0, d0], [s1, d1]] = [w.a, w.b].map(toBE), along = e.axis === 's' ? Math.abs(d0 - d1) < 0.1 : Math.abs(s0 - s1) < 0.1; if (!along) continue;
      const plane = e.axis === 's' ? d0 : s0, off = (plane - e.at) * outer; if (off < 0 || off > 2.4) continue;
      const [a, b] = e.axis === 's' ? [Math.min(s0, s1), Math.max(s0, s1)] : [Math.min(d0, d1), Math.max(d0, d1)];
      if (a > e.a + 0.05 && b < e.b - 0.05) list.push({ a, b, y0: w.y0 - 0.02, y1: w.y1 + 0.02, plane });
    }
    list.sort((p, q) => p.a - q.a);
    const faces: [Region, number, number][] = []; // region, surface, direction it looks
    if (!isCore(e.lo)) faces.push([e.lo, lo, -1]); if (!isCore(e.hi)) faces.push([e.hi, hi, 1]);
    const roomSide = e.lo.kind === 'room' ? (e.hi.kind === 'room' && !list.some((q) => q.o && q.o.leaf) ? 1 : -1) : 1; // leaves open into the room
    let u = A, su = A;
    const isWin = (q?: { o?: Opening }) => !!q?.o && (q.o.kind === 'win' || q.o.kind === 'hatch');
    const dress = (a: number, b: number) => { for (const [r, s, n] of faces) { // between two windows a flat pillar stands out of the hall's wall, skirting and rail run round it (2026 walk 4:14)
      const k = list.findIndex((q) => Math.abs(q.b - a) < 0.01), pier = r.kind === 'hall' && k >= 0 && isWin(list[k]) && isWin(list[k + 1]) && Math.abs(list[k + 1].a - b) < 0.01;
      if (!pier) { finish(r, f, e.axis, s, n, a, b); continue; }
      onWall('plaster', e.axis, s, n, a + 0.02, b - 0.02, -0.01, 0.1, fy + 0.3, fy + HALL_H, C.white); onWall('paint', e.axis, s, n, a + 0.015, b - 0.015, -0.01, 0.106, fy, fy + 0.3, C.skirting); onWall('paint', e.axis, s, n, a + 0.0, b - 0.0, 0, 0.128, fy + 1.0, fy + 1.045, C.dado);
    } };
    for (const q of [...list, null]) {
      const a = q ? q.a : Z, b = q ? q.b : Z;
      box('plaster', u, a, fy, top, C.white); dress(u, a);
      if (!q) break;
      u = b;
      const o = q.o, kind = o?.kind ?? 'out';
      if (kind === 'out') { // window in an outer wall: reveals out to the shell's pane, white sliders, level bars; timber round it in class rooms
        const Y0 = q.y0!, Y1 = q.y1!, sf = outer < 0 ? hi : lo, n = -outer, far = Math.abs(q.plane! - sf) - 0.03, r = faces[0][0], cls = r.kind === 'room' && ['class', 'seminar', 'exam'].includes(room(r.id).kind[f]);
        box('plaster', a, b, fy, Y0, C.white); box('plaster', a, b, Y1, top, C.white); dress(a, b);
        const wl = e.axis === 's' ? vqS : vqD, other = e.axis === 's' ? vqD : vqS, d0 = Math.min(sf, sf - n * far), d1 = Math.max(sf, sf - n * far); void wl;
        other(B('plaster'), a, d0, d1, Y0, Y1, 1, C.white); other(B('plaster'), b, d0, d1, Y0, Y1, -1, C.white);
        if (e.axis === 's') { hq(B('plaster'), a, b, d0, d1, Y0, true, C.white); hq(B('plaster'), a, b, d0, d1, Y1, false, C.white); } else { hq(B('plaster'), d0, d1, a, b, Y0, true, C.white); hq(B('plaster'), d0, d1, a, b, Y1, false, C.white); }
        pvcWindow(e.axis, sf - n * 0.16, a, b, Y0, Y1, 0.1, n);
        if (cls) for (const [e0, e1, y0, y1] of [[a - 0.07, b + 0.07, Y0 - 0.07, Y0], [a - 0.07, b + 0.07, Y1, Y1 + 0.07], [a - 0.07, a, Y0, Y1], [b, b + 0.07, Y0, Y1]]) onWall('wood', e.axis, sf, n, e0, e1, 0, 0.035, y0, y1, C.trim);
        continue;
      }
      if (kind === 'win' || kind === 'hatch' || kind === 'high') {
        const Y0 = fy + (kind === 'high' ? 0.95 : 1.0), Y1 = fy + (kind === 'high' ? 2.75 : 2.35), hallSide = faces.find(([r]) => r.kind !== 'room')?.[2] ?? 1;
        box('plaster', a, b, fy, Y0, C.white); box('plaster', a, b, Y1, top, C.white);
        for (const [r, s, n] of faces) if (kind !== 'high' || r.kind === 'room') finish(r, f, e.axis, s, n, a, b);
        if (kind !== 'high') onWall('paint', e.axis, e.at, 1, a, b, -0.135, 0.135, Y0, Y0 + 0.045, C.dado);
        pvcWindow(e.axis, e.at, a, b, Y0 + 0.045, Y1, 0.1, kind === 'high' ? 0 : hallSide, kind === 'high' ? 0.5 : 0);
        // upright blinds of the offices, drawn to both sides, some slats turned (2026 walk 4:08)
        const off = faces.find(([r]) => r.kind === 'room'); if (kind !== 'high' && off && room(off[0].id).kind[f] === 'office') for (let u = a + 0.07, k = 0; u < b - 0.1; u += 0.115, k++) { const t = (u - a) / (b - a); if (t > 0.34 && t < 0.62) continue; onWall('paint', e.axis, e.at, -hallSide, u, u + ((k * 7) % 5 ? 0.095 : 0.035), 0.055, 0.061, Y0 + 0.1, Y1 - 0.06, C.pvc); }
        if (e.axis === 's') B('glass').wallQuad(P(a, e.at), P(b, e.at), Y0 + 0.05, Y1, undefined, 1, true); else B('glass').wallQuad(P(e.at, a), P(e.at, b), Y0 + 0.05, Y1, undefined, 1, true);
        continue;
      }
      // doors: solid wall ends at the opening, a lintel closes it above
      const head = kind === 'lift' ? BE_LIFT.doorH : HEAD;
      if (kind !== 'shut') { stop(su, a, fy, top); stop(a, b, fy + head, top); su = b; }
      if (kind === 'lift') { box('plaster', a, b, fy + head, top, C.white); continue; }
      if (kind === 'glazed') { // timber and glass screen across the gallery's end
        onWall('wood', e.axis, e.at, 1, a - 0.02, a + 0.06, -0.07, 0.07, fy, fy + HALL_H, C.door); onWall('wood', e.axis, e.at, 1, b - 0.06, b + 0.02, -0.07, 0.07, fy, fy + HALL_H, C.door); onWall('wood', e.axis, e.at, 1, a, b, -0.07, 0.07, fy + HEAD - 0.1, fy + HEAD, C.door);
        const frost = (p0: [number, number], p1: [number, number], y0: number, y1: number) => { const D = B('day'), nx = p1[1] - p0[1], nz = p0[0] - p1[0], l = Math.hypot(nx, nz); for (const k of [1, -1]) { const [q0, q1] = k > 0 ? [p0, p1] : [p1, p0], v = [D.vert(q0[0], y0, q0[1], (-k * nx) / l, 0, (-k * nz) / l, 0.78, 0.93, C.white), D.vert(q1[0], y0, q1[1], (-k * nx) / l, 0, (-k * nz) / l, 0.8, 0.93, C.white), D.vert(q1[0], y1, q1[1], (-k * nx) / l, 0, (-k * nz) / l, 0.8, 0.97, C.white), D.vert(q0[0], y1, q0[1], (-k * nx) / l, 0, (-k * nz) / l, 0.78, 0.97, C.white)]; D.quad(v[0], v[1], v[2], v[3]); } };
        frost(P(e.at, a + 0.07), P(e.at, b - 0.07), fy + HEAD + 0.02, fy + HALL_H - 0.03); box('plaster', a, b, fy + HALL_H, top, C.white);
        onWall('wood', e.axis, e.at, 1, a + 0.06, a + 0.12, 0.05, 1.0, fy + 0.02, fy + HEAD - 0.12, C.timberDark);
        continue;
      }
      box('plaster', a, b, fy + HEAD, top, C.white);
      const fr = (u0: number, u1: number, y0: number, y1: number) => onWall('wood', e.axis, e.at, 1, u0, u1, -0.13, 0.13, y0, y1, C.frame);
      fr(a - 0.06, a + 0.01, fy, fy + HEAD - 0.01); fr(b - 0.01, b + 0.06, fy, fy + HEAD - 0.01); fr(a - 0.06, b + 0.06, fy + HEAD - 0.01, fy + HEAD + 0.06);
      if (kind === 'shut') {
        box('plaster', a, b, fy, fy + HEAD, C.white);
        const n = b - a > 1.5 ? 2 : 1, w = (b - a) / n;
        for (const [, s, sg] of faces) for (let k = 0; k < n; k++) { onWall('wood', e.axis, s, sg, a + k * w + 0.02, a + (k + 1) * w - 0.01, 0, 0.035, fy + 0.01, fy + HEAD - 0.02, C.door); onWall('metal', e.axis, s, sg, a + (k ? k * w + 0.08 : (k + 1) * w - 0.14), a + (k ? k * w + 0.12 : (k + 1) * w - 0.1), 0.035, 0.08, fy + 0.95, fy + 1.15, C.steel); }
      } else if (o!.leaf) { leaf(e.axis, e.at, roomSide, a, -1, o!.leaf[0], fy); leaf(e.axis, e.at, roomSide, b, 1, o!.leaf[1], fy); }
      // plate beside the door on the hall's side
      const hs = faces.find(([r]) => r.kind !== 'room'), rs = faces.find(([r]) => r.kind === 'room');
      if (hs && kind !== 'shut') {
        const id = rs ? rs[0].id : '', right = list.every((w) => w === q || w.a > b + 0.95 || w.b < b) && b + 0.9 < e.b, pu = right ? b + 0.5 : a - 0.5, n: P3 = e.axis === 's' ? (hs[2] > 0 ? ND : NEG(ND)) : hs[2] > 0 ? NS : NEG(NS);
        const pl = id === 'WC' ? '#TOILETS' : id ? plateOf(id, f) : '';
        const flat = pl[0] === '#', pq = flat ? pu : right ? b + 0.33 : a - 0.33;
        if (pl && pu > e.a + 0.3 && pu < e.b - 0.3) decal(pl, e.axis === 's' ? pq : hs[1], e.axis === 's' ? hs[1] : pq, fy + 1.78, flat ? 0.56 : 0.36, flat ? 0.28 : 0.51, n);
        const mat = (o0: number, o1: number) => { const x0 = Math.min(hs[1] + hs[2] * o0, hs[1] + hs[2] * o1), x1 = Math.max(hs[1] + hs[2] * o0, hs[1] + hs[2] * o1), m = (a + b) / 2; if (e.axis === 's') hq(B('dark'), m - 0.6, m + 0.6, x0, x1, fy + 0.012, true, C.mat); else hq(B('dark'), x0, x1, m - 0.6, m + 0.6, fy + 0.012, true, C.mat); };
        if (id && id !== 'WC') mat(0.12, 0.82); // rubber mat (2021 tour 4:14)
        const su0 = right ? a - 0.2 : b + 0.2; if (id && su0 > e.a + 0.15 && su0 < e.b - 0.15 && !list.some((w) => w !== q && su0 > w.a - 0.12 && su0 < w.b + 0.12)) { // switch board, its conduit runs up to the ceiling
          onWall('paint', e.axis, hs[1], hs[2], su0 - 0.09, su0 + 0.09, 0, 0.03, fy + 1.28, fy + 1.42, C.pvc); for (const k of [-0.045, 0, 0.045]) onWall('paint', e.axis, hs[1], hs[2], su0 + k - 0.014, su0 + k + 0.014, 0.03, 0.036, fy + 1.32, fy + 1.38, C.switch);
          onWall('paint', e.axis, hs[1], hs[2], su0 - 0.011, su0 + 0.011, 0, 0.022, fy + 1.42, fy + HALL_H, C.pvc);
        }
      }
    }
    stop(su, Z, fy, top);
  };
  for (let f = 0; f < 3; f++) for (const e of edges(f)) if (isWall(e)) wallEdge(e, f);
  wallEdge({ axis: 's', at: STUB.at, a: STUB.a, b: STUB.b, lo: regionAt(0, 0, 15), hi: regionAt(0, 7.5, 23) }, 0, true);
  for (const [k, l] of walls) { const [, a0, a1, d0, d1] = k.split(','); for (const [y0, y1] of l) solid(c_, +a0, +a1, +d0, +d1, y0, y1, 'be:wall'); }
  // the block in the middle: orange from the basement to the ceiling on the side of the lobby
  zone = 'c';
  vqS(B('plaster'), 20.944, -6.45, 6.75, -3.35, HIGH, -1, C.orange);
  for (const sg of [-1, 1]) bx(B('plaster'), sg * 6.1, sg * 6.9, 1.62, 1.7, FL[0], HIGH, C.white); // beside the glass front, in front of the lift shafts
  // solid cores; the working lift's shaft stays open (layout.ts BE_LIFT), closed again above the cabin
  for (const q of CORES) {
    if (q[0] === 6.2) { const S = BE_LIFT; solid(c_, q[0], q[1], q[2], S.d0, FL[0], TOP, 'be:core'); solid(c_, q[0], q[1], S.d1, q[3], FL[0], TOP, 'be:core'); solid(c_, S.s0, q[1], S.d0, S.d1, FL[0] + 2.9, TOP, 'be:core'); solid(c_, S.s1, q[1], S.d0, S.d1, FL[0], TOP, 'be:core'); }
    else solid(c_, ...q, FL[0], TOP, 'be:core');
  }

  // ------------------------------------------------------------------------------------------ rails, slab edges
  const bars = (axis: 's' | 'd', at: number, a: number, b: number, y0: number, y1: number, n: number) => {
    const m = B('metal'), put = (u0: number, u1: number, h: number, v0: number, v1: number) => (axis === 's' ? bx(m, u0, u1, at - h, at + h, v0, v1, C.black) : bx(m, at - h, at + h, u0, u1, v0, v1, C.black));
    put(a, b, 0.045, y1 - 0.05, y1); for (let k = 1; k <= n; k++) { const y = y0 + ((y1 - y0) * k) / (n + 1); put(a, b, 0.008, y, y + 0.016); }
    const c = Math.max(1, Math.round((b - a) / 1.35)); for (let k = 0; k <= c; k++) { const u = Math.min(b - 0.02, Math.max(a + 0.02, a + ((b - a) * k) / c)); put(u - 0.02, u + 0.02, 0.02, y0, y1); }
  };
  for (let f = 0; f < 3; f++) for (const e of edges(f)) {
    const dn = (r: Region) => r.kind === 'void' || (f > 0 && r.kind === 'lobby'), a = dn(e.lo), b = dn(e.hi);
    if (a === b || (a ? e.hi : e.lo).kind !== 'hall') continue;
    const fy = FL[f], side = a ? 1 : -1, line = e.at + side * 0.11; // `side`: the floor lies towards +side of the line
    zoneOf(e.axis === 's' ? (e.a + e.b) / 2 : e.at, e.axis === 's' ? e.at : (e.a + e.b) / 2); if (e.axis === 's' && Math.abs(e.a + e.b) < 22) zone = 'c';
    if (f === 0 && e.axis === 's' && e.at > 20 && e.a > 6) continue; // the wall with the red board stands there
    if (f === 0 && e.axis === 'd') { // the head of a stair to −1: shut by a collapsible gate
      grille('d', e.at, e.a, e.b, fy); const lo = Math.min(e.at, e.at + side * 0.2); solid(c_, lo, lo + 0.2, e.a, e.b, fy, fy + 2.3, 'be:wall', 'metal'); continue;
    }
    if (f === 0 && e.axis === 's') { onWall('granite', 's', e.at, side, e.a, e.b, -0.01, 0.23, -0.02, fy + 0.34, C.kerb); bars('s', line, e.a, e.b, fy + 0.34, fy + 1.1, 4); } // towards the lobby a grey kerb (2024 frame 3:37), at the ends the bars go down to the floor (2026 walk 3:10)
    else bars(e.axis, line, e.a, e.b, fy + (f ? 0.24 : 0.02), fy + 1.1, f ? 4 : 5);
    { const p: V2 = e.axis === 's' ? [e.a, line] : [line, e.a], q: V2 = e.axis === 's' ? [e.b, line] : [line, e.b]; rail(c_, p, q, fy, 1.1); }
    if (f) { // thick white band under the floor and a little above it, black coping
      onWall('plaster', e.axis, e.at, side, e.a, e.b, 0, 0.2, fy - (FH - HALL_H), fy + 0.18, C.white); onWall('metal', e.axis, e.at, side, e.a, e.b, -0.012, 0.215, fy + 0.18, fy + 0.235, C.black);
    }
    if (f === 2) { const q = e.axis === 's' ? vqS : vqD; q(B('plaster'), e.at, e.a, e.b, FL[2] + HALL_H, HIGH, -side, C.white); }
  }
  // wells: the edge of the gallery's floor and the step up to the high ceiling beside them
  for (const t of STAIRS) for (let f = 1; f < 3; f++) { zoneOf((t.s0 + t.s1) / 2, t.at); vqS(B('plaster'), t.at, t.s0, t.s1, FL[f] - (FH - HALL_H), FL[f], t.dir, C.white); if (f === 2) vqS(B('plaster'), t.at, t.s0, t.s1, FL[2] + HALL_H, HIGH, t.dir, C.white); }

  /** Collapsible steel gate with a padlock, shut, along s or d at `at`. */
  function grille(axis: 's' | 'd', at: number, a: number, b: number, fy: number, h = 2.3): void {
    const m = B('metal'), L = b - a - 0.06, n = Math.round(L / 0.16), w = L / n, box = (u0: number, u1: number, t: number, y0: number, y1: number, c = C.black) => (axis === 's' ? bx(m, u0, u1, at - t, at + t, y0, y1, c) : bx(m, at - t, at + t, u0, u1, y0, y1, c)), q = (u: number, y: number) => (axis === 's' ? P3at(u, at, y) : P3at(at, u, y));
    for (let k = 0; k <= n; k++) { const u = a + 0.03 + w * k; box(u - 0.012, u + 0.012, 0.02, fy, fy + h); if (k < n) for (const y of [0.45, 1.2, 1.95]) for (const s of [-1, 1]) m.beam(q(u, fy + y - s * 0.16), q(u + w, fy + y + s * 0.16), 0.014, 0.01, C.black); }
    for (const y of [fy + 0.01, fy + h - 0.02]) box(a, b, 0.025, y, y + 0.035);
    for (const u of [a + 0.03, b - 0.03]) box(u - 0.03, u + 0.03, 0.03, fy, fy + h + 0.04);
    box((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, 0.06, fy + 0.95, fy + 1.1, col('#b99a3c'));
  }
  // ------------------------------------------------------------------------------------------ stairs
  for (const t of STAIRS) buildStair(t);
  /** One of the block's six stairs: two flights a storey round a white parapet, half landing at the far end; up to the third floor and down to the basement the way is shut. */
  function buildStair(t: Stair): void {
    zoneOf((t.s0 + t.s1) / 2, t.at);
    const a0 = t.s0 + 0.1, a1 = t.s1 - 0.1, mid = (a0 + a1) / 2, top = t.at + t.dir * RUN, lane = (up: boolean): V2 => ((t.up > 0) === up ? [mid + 0.08, a1] : [a0, mid - 0.08]), U = lane(true), W = lane(false);
    const g = B('granite'), pl = B('plaster');
    const steps = (l: V2, from: number, to: number, y0: number, y1: number) => {
      const n = 12, run = (to - from) / n;
      for (let i = 0; i < n; i++) {
        const d = from + run * i, e = d + run, yt = y0 + ((y1 - y0) * (i + 1)) / n, yb = yt - (y1 - y0) / n, f = Math.sign(run);
        hq(g, l[0], l[1], Math.min(d - f * 0.02, e), Math.max(d - f * 0.02, e), yt, true, C.step, 0.5); vqS(g, d, l[0], l[1], yb, yt - 0.03, -f, C.riser); vqS(g, d - f * 0.02, l[0], l[1], yt - 0.035, yt, -f, C.step);
      }
      B('plaster').beam(P3at((l[0] + l[1]) / 2, from, y0 - 0.16), P3at((l[0] + l[1]) / 2, to, y1 - 0.16), l[1] - l[0], 0.1, C.ceiling);
    };
    for (let f = 0; f < 3; f++) {
      const y0 = FL[f], m = y0 + FH / 2, y1 = y0 + FH, e0 = Math.min(top, t.end), e1 = Math.max(top, t.end);
      steps(U, t.at, top, y0, m);
      hq(g, a0, a1, e0, e1, m + 0.003, true, C.step, 0.5); hq(pl, a0, a1, e0, e1, m - 0.3, false, C.ceiling); vqS(pl, top, a0, a1, m - 0.3, m, -t.dir, C.white);
      // parapet between the flights: white, a flat black rail on it
      const rail = (d0: number, d1: number, ya: number, yb: number) => {
        pl.beam(P3at(mid, d0, ya + 0.1), P3at(mid, d1, yb + 0.1), 0.14, 0.74, C.white); B('paint').beam(P3at(mid, d0, ya + 0.49), P3at(mid, d1, yb + 0.49), 0.17, 0.04, C.skirting);
        const M = B('metal'); M.beam(P3at(mid, d0, ya + 0.97), P3at(mid, d1, yb + 0.97), 0.06, 0.045, C.black); M.beam(P3at(mid, d0, ya + 0.74), P3at(mid, d1, yb + 0.74), 0.022, 0.022, C.black);
        for (const k of [0.04, 0.35, 0.66, 0.96]) { const d = d0 + (d1 - d0) * k, y = ya + (yb - ya) * k; bx(M, mid - 0.018, mid + 0.018, d - 0.018, d + 0.018, y + 0.48, y + 0.96, C.black); }
      };
      const side = (s: number, d0: number, d1: number, ya: number, yb: number) => { B('paint').beam(P3at(s, d0, ya + 0.2), P3at(s, d1, yb + 0.2), 0.03, 0.32, C.skirting); B('metal').beam(P3at(s, d0, ya + 0.95), P3at(s, d1, yb + 0.95), 0.05, 0.05, C.black); };
      const sU = U[1] > mid + 0.2 ? a1 : a0, sW = sU === a1 ? a0 : a1, wall = t.end - t.dir * (t.end < 2 ? (t.id === 'A' ? 0.5 : 0) : t.id === 'C' ? 0.09 : 0);
      side(sU, t.at, top, y0, m); rail(t.at, top, y0, m);
      bx(B('paint'), a0, a1, Math.min(wall, wall - t.dir * 0.02), Math.max(wall, wall - t.dir * 0.02), m, m + 0.3, C.skirting); for (const s of [a0, a1]) bx(B('paint'), s - 0.012, s + 0.012, e0, e1, m, m + 0.3, C.skirting);
      if (t.id === 'B' || t.id === 'D' || t.id === 'E') { const q = P(sW + (sW === a0 ? 0.12 : -0.12), wall - t.dir * 0.14); B('paint').cylinder(q[0], m, q[1], 0.055, FH / 2 + 1.3, 8, C.pvc); for (const k of [0.5, 1.7]) B('paint').cylinder(q[0], m + k, q[1], 0.066, 0.05, 8, C.pvc); }
      if (f < 2) {
        steps(W, top, t.at, m, y1); side(sW, top, t.at, m, y1); rail(top, t.at, m, y1);
        flight(c_, 'd', t.at, top, U[0], U[1], y0, m, 'stair'); flight(c_, 'd', top, t.at, W[0], W[1], m, y1, 'stair');
        solid(c_, a0, a1, e0, e1, m - 0.3, m, 'landing');
        flightRail(c_, 'd', t.at, top - t.dir * 0.3, mid, y0, m - 0.14); flightRail(c_, 'd', top - t.dir * 0.3, t.at, mid, m + 0.14, y1);
      }
      // a tube over the landing and one over the foot
      tube(mid, (e0 + e1) / 2, f < 2 ? y1 + FH / 2 - 0.3 - (f === 1 ? 0 : 0) : HIGH, true);
      // black sign of the stair, floor number on the landing's wall
      const wn = t.dir > 0 ? NEG(ND) : ND; decal(`floor${f}`, t.up > 0 ? a1 - 0.7 : a0 + 0.7, t.end - t.dir * (t.end < 2 ? (t.id === 'A' ? 0.51 : 0.012) : t.id === 'C' ? 0.1 : 0.012), m + 1.5, 0.6, 0.6, wn);
      // daylight: where the shell has only louvres here, a high louvred light on the landing's wall
      if (t.id !== 'A' && t.id !== 'E') {
        const d = t.end - t.dir * (t.id === 'C' ? 0.11 : 0.02), p0 = a0 + 0.55, p1 = a1 - 0.55, Y0 = m + 1.95, Y1 = m + 2.35, day = B('day'), q = ([[p0, Y0, 0, 0.5], [p1, Y0, 0.1, 0.5], [p1, Y1, 0.1, 0.56], [p0, Y1, 0, 0.56]] as const).map(([s, y, u, v]) => { const w = P(s, d); return day.vert(w[0], y, w[1], -D[0] * t.dir, 0, -D[1] * t.dir, 0.07 + u, v, C.white); });
        if (t.dir > 0) day.quad(q[1], q[0], q[3], q[2]); else day.quad(q[0], q[1], q[2], q[3]);
        for (const [s0, s1, v0, v1] of [[p0 - 0.05, p1 + 0.05, Y0 - 0.05, Y0], [p0 - 0.05, p1 + 0.05, Y1, Y1 + 0.05], [p0 - 0.05, p0, Y0, Y1], [p1, p1 + 0.05, Y0, Y1], [mid - 0.03, mid + 0.03, Y0, Y1]]) bx(B('paint'), s0, s1, Math.min(d, d - t.dir * 0.05), Math.max(d, d - t.dir * 0.05), v0, v1, C.pvc);
        for (let k = 1; k < 4; k++) bx(B('metal'), p0, p1, Math.min(d, d - t.dir * 0.035), Math.max(d, d - t.dir * 0.035), Y0 + k * 0.1, Y0 + k * 0.1 + 0.012, C.pvc);
      }
    }
    // collapsible gates: across the flight to the basement on the ground floor, across the one to the third floor on the second
    for (const [l, fy, deep] of [[W, FL[0], true], [U, FL[2], false]] as [V2, number, boolean][]) {
      const d = t.at, y1 = fy + 2.5;
      solid(c_, l[0] - 0.1, l[1] + 0.1, Math.min(d, d + t.dir * 0.2), Math.max(d, d + t.dir * 0.2), fy, deep ? fy + 2.9 : TOP, 'be:wall', 'metal');
      const mt = B('metal'), gd = d - t.dir * 0.02;
      for (let k = 0; k <= 12; k++) { const s = l[0] + 0.03 + ((l[1] - l[0] - 0.06) * k) / 12; bx(mt, s - 0.012, s + 0.012, gd - 0.02, gd + 0.02, fy, y1, C.black); if (k < 12) { const w = (l[1] - l[0] - 0.06) / 12; for (const y of [0.45, 1.25, 2.05]) for (const q of [0, 1]) mt.beam(P3at(s, gd, fy + y + (q ? 0.16 : -0.16)), P3at(s + w, gd, fy + y + (q ? -0.16 : 0.16)), 0.014, 0.01, C.black); } }
      for (const y of [fy + 0.01, y1 - 0.02]) bx(mt, l[0], l[1], gd - 0.025, gd + 0.025, y, y + 0.035, C.black);
      bx(B('metal'), (l[0] + l[1]) / 2 - 0.05, (l[0] + l[1]) / 2 + 0.05, gd - 0.06, gd + 0.06, fy + 0.95, fy + 1.1, col('#b99a3c')); // padlock
      if (deep) { bx(pl, l[0], l[1], Math.min(d + t.dir * 0.25, d + t.dir * 0.3), Math.max(d + t.dir * 0.25, d + t.dir * 0.3), fy, fy + 0.02, C.black); hq(B('dark'), l[0], l[1], Math.min(d + t.dir * 0.02, top), Math.max(d + t.dir * 0.02, top), fy + 0.01, true, col('#0d0d0f')); bx(pl, a0, a1, Math.min(top, top - t.dir * 0.12), Math.max(top, top - t.dir * 0.12), fy, fy + FH / 2 - 0.3, C.white); solid(c_, a0, a1, Math.min(top, top - t.dir * 0.12), Math.max(top, top - t.dir * 0.12), fy, fy + FH / 2 - 0.3, 'be:wall'); }
    }
  }

  // ------------------------------------------------------------------------------------------ the hall's shape: columns, beams, basement
  for (const [s, d, f0, f1] of COLUMNS) {
    zoneOf(s, d); if (Math.abs(s) < 14) zone = 'c';
    const h = 0.33, y0 = FL[f0], y1 = f1 < 2 ? FL[f1 + 1] - 0.3 : HIGH; bx(B('plaster'), s - h, s + h, d - h, d + h, y0, y1, C.white); solid(c_, s - h, s + h, d - h, d + h, y0, f1 < 2 ? FL[f1 + 1] : TOP, 'be:column');
    for (let f = f0; f <= f1; f++) bx(B('paint'), s - h - 0.01, s + h + 0.01, d - h - 0.01, d + h + 0.01, FL[f], FL[f] + 0.12, C.skirting);
  }
  { // over the void the slab of the third floor on deep beams, with fans and lamps between them (2023 walk 3:12–3:15)
    const [s0, s1, d0, d1] = VOID[2], n = 12, w = (s1 - s0) / n;
    for (let k = 1; k < n; k++) { const s = s0 + k * w; zoneOf(s, 17); bx(B('plaster'), s - 0.16, s + 0.16, d0, d1 - 0.1, HIGH - 0.45, HIGH, C.ceiling, 0.5); }
    for (let k = 0; k < n; k++) { const s = s0 + (k + 0.5) * w; zoneOf(s, 17); for (const d of [15.1, 19.1]) { panel(s, d, HIGH, 0.5, 0.5); } fan(s, 17.1, HIGH); }
    for (const s of [-16.5, 0, 16]) { const q = P(s, 17); kit.lampPoints.push(new THREE.Vector3(q[0], HIGH - 0.6, q[1])); }
    zone = 'c'; for (const s of [-3.7, 0, 3.7]) { bx(B('plaster'), s + 1.7, s + 2.0, 1.7, 10.6, HIGH - 0.35, HIGH, C.ceiling, 0.5); for (const d of [3.2, 6.2, 9.0]) panel(s, d, HIGH, 0.5, 0.5); }
    { const q = P(0, 5.5); kit.lampPoints.push(new THREE.Vector3(q[0], HIGH - 0.6, q[1])); }
  }
  function fan(s: number, d: number, cy: number): void { const m = B('metal'), w = col('#dcdad4'); bx(m, s - 0.015, s + 0.015, d - 0.015, d + 0.015, cy - 0.5, cy, C.white); bx(m, s - 0.1, s + 0.1, d - 0.1, d + 0.1, cy - 0.6, cy - 0.5, C.white); hq(m, s - 0.62, s + 0.62, d - 0.06, d + 0.06, cy - 0.56, false, w); hq(m, s - 0.06, s + 0.06, d - 0.62, d + 0.62, cy - 0.56, false, w); }
  { // the two stairs to −1 in the strip along the orange wall: they start at its ends and meet on the basement floor in the middle
    const [s0, s1, d0, d1] = VOID[0], g = B('granite'), pl = B('plaster'), m = B('metal'), a = d0 + 0.03, b = d1 - 0.12, n = 24, top = FL[0], low = -3.35, h = (top - low) / n, run = 0.3; zone = 'c';
    for (const sg of [1, -1]) { // sg: the way down
      const head = sg > 0 ? s0 : s1, foot = head + sg * (0.35 + n * run), at = (k: number) => head + sg * (0.35 + k * run);
      hq(g, Math.min(head, at(0)), Math.max(head, at(0)), a, b, top, true, C.step, 0.5);
      for (let k = 0; k < n; k++) {
        const y = top - h * (k + 1), u0 = at(k), u1 = at(k + 1);
        if (k < n - 1) hq(g, Math.min(u0, u1), Math.max(u0, u1), a, b, y, true, C.step, 0.5);
        vqD(g, u0, a, b, y, y + h - 0.03, sg, C.riser); vqD(g, u0 + sg * 0.015, a, b, y + h - 0.035, y + h, sg, C.step);
        vqS(pl, a, Math.min(u0, u1), Math.max(u0, u1), Math.max(low, y - 0.42), y, -1, C.white); // the string on the open side
      }
      pl.beam(P3at(head, (a + b) / 2, top - 0.5), P3at(foot, (a + b) / 2, low - 0.3), b - a, 0.04, C.ceiling);
      // hand rails on both sides
      for (const d of [a + 0.06, b - 0.07]) { m.beam(P3at(at(0), d, top + 0.9), P3at(foot, d, low + 0.9), 0.05, 0.05, C.black); if (d < 20) m.beam(P3at(at(0), d, top + 0.5), P3at(foot, d, low + 0.5), 0.022, 0.022, C.black); for (let k = 0; k <= n; k += 4) { const u = at(k), y = top - h * k; if (d < 20) bx(m, u - 0.018, u + 0.018, d - 0.018, d + 0.018, y - 0.04, y + 0.9, C.black); else bx(m, u - 0.012, u + 0.012, d, b + 0.01, y + 0.82, y + 0.87, C.black); } }
      flight(c_, 's', at(0), foot, a, b, top, low, 'stair');
    }
    panel((s0 + s1) / 2, d0 - 1.1, -0.5, 0.6, 0.6);
  }
  { // the basement seen over the kerb (Campus.ts leaves the ground open here): grey floor running on under the hall, white walls, the orange one
    const y = -3.35, [s0, s1, d0, d1] = VOID[0], b = B('plaster'), e0 = s0 - 5, e1 = s1 + 5, f0 = d0 - 5; zone = 'c';
    hq(B('hall'), e0, e1, f0, d1, y, true, col('#8c97a4'), 0.5);
    vqS(b, f0, e0, e1, y, 0.1, 1, C.white); vqS(b, d1 - 0.06, e0, s0 + 2.5, y, FL[0], -1, C.white); vqS(b, d1 - 0.06, 6.7, e1, y, FL[0], -1, C.white); vqD(b, e0, f0, d1, y, 0.1, 1, C.white); vqD(b, e1, f0, d1, y, 0.1, -1, C.white);
    // edge of the ground floor slab round the opening, its underside
    vqS(b, d0 + 0.01, s0, s1, -0.5, FL[0], 1, C.white); vqD(b, s0 + 0.01, d0, d1, -0.5, FL[0], 1, C.white); vqD(b, s1 - 0.01, d0, d1, -0.5, FL[0], -1, C.white);
    hq(b, e0, s0, f0, d1, -0.5, false, C.ceiling); hq(b, s1, e1, f0, d1, -0.5, false, C.ceiling); hq(b, s0, s1, f0, d0, -0.5, false, C.ceiling);
    for (const s of [s0 - 0.6, s1 + 0.6]) bx(B('plaster'), s - 0.3, s + 0.3, d0 - 0.9, d0 - 0.3, y, -0.5, C.cream); bx(B('paint'), e0, e1, f0, f0 + 0.02, y, y + 0.3, C.skirting);
    for (const s of [-6, -1, 4]) panel(s, d0 - 2.2, -0.5, 0.6, 0.6);
  }

  // ------------------------------------------------------------------------------------------ lamps of halls and galleries
  for (let f = 0; f < 3; f++) {
    const y = FL[f] + HALL_H, low = (s: number, d: number) => regionAt(f, s, d).kind === 'hall' && (f === 2 || !open(regionAt(f + 1, s, d)));
    const spot = (s: number, d: number) => { if (!low(s, d)) return; zoneOf(s, d); if (Math.abs(s) < 14 && d < 14) zone = 'c'; downlight(s, d, y); };
    for (let s = -28.1; s < 30; s += 3.45) { spot(s, 11.9); spot(s, 22.6); }
    for (const d of [14.6, 17.4, 20.2]) { spot(-24, d); spot(24.2, d); }
    for (const d of [26, 29.2, 32.4]) { spot(-7.6, d); spot(7.9, d); }
    for (let s = -7; s < 9; s += 3.6) spot(s, 35.9);
    for (const s of [28.7, 32.6, 36.4]) for (const d of [25.4, 29, 32]) if (!(s === 32.6 && d === 29)) spot(s, d); spot(28.7, 35.6); spot(1.75, 38.6);
    for (const t of STAIRS) if (t.at < 8) spot((t.s0 + t.s1) / 2, 8.7); else if (t.id === 'E') spot((t.s0 + t.s1) / 2, 26.4);
  }

  // ------------------------------------------------------------------------------------------ furniture, room by room
  zone = 'c'; furnishHall(draw, (s, d) => { zoneOf(s, d); if (Math.abs(s) < 14 && d < 14) zone = 'c'; });
  for (const r of ROOMS) for (let f = 0; f < 3; f++) { zone = `f${f}`; furnishRoom(draw, r, f); }

  // ------------------------------------------------------------------------------------------ meshes
  const lamp = mainsPowered(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.45, 1.36), toneMapped: true }));
  const decalMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const screenMat = mainsPowered(new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.1, 1.1, 1.1), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // halls and galleries are ground and polished: lights and bright doors stand in them as long streaks (2026 walk 4:02, 4:28)
  const hallMat = detailMaterial(kit.tex.stucco, { key: 'polished', kind: 'chips', roughness: 0.135, roughVar: 0.1, grain: 0.5, dirt: 0.2, env: 0.42 });
  const dayMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: outsideTexture() });
  let lastNight = -1;
  kit.updatables.push(() => { const n = worldUniforms.uNight.value; if (n !== lastNight) { lastNight = n; const k = (1 - n) ** 2; dayMat.color.setRGB(0.018 + 1.15 * k, 0.024 + 1.13 * k, 0.04 + 1.08 * k); } });
  const special: Record<string, THREE.Material> = { lamp, decal: decalMat, screen: screenMat, day: dayMat, hall: hallMat, glass: entrance.mat };
  const CAST = new Set(['plaster', 'wood']); // (a floor's shadow is the one of the ceiling under it)
  const group = new THREE.Group(), parts: Record<string, THREE.Object3D[]> = {};
  group.name = 'be:interior';
  for (const [k, b] of bufs) {
    if (!b.vertexCount) continue;
    const [z, m] = k.split('|'), q = new THREE.Mesh(b.toGeometry(), special[m] ?? kit.material(m));
    q.castShadow = CAST.has(m); q.receiveShadow = !(q.material instanceof THREE.MeshBasicMaterial); q.matrixAutoUpdate = false; q.updateMatrix(); q.name = `be:${z}:${m}`; if (m === 'glass') q.renderOrder = 1;
    group.add(q); (parts[z] ??= []).push(q);
  }
  // What is drawn: nothing from afar; from outside the part the entrance shows; inside, the structure and the furniture of
  // the floor the eye is on.
  const lc = P(0, 20), lod = new THREE.LOD(), eye = new THREE.Vector3();
  lod.name = 'be:interiorLOD'; lod.position.set(lc[0], 0, lc[1]); group.position.set(-lc[0], 0, -lc[1]);
  lod.addLevel(group, 0); lod.addLevel(new THREE.Object3D(), 78);
  const update = lod.update.bind(lod);
  lod.update = (cam: THREE.Camera) => {
    update(cam);
    eye.setFromMatrixPosition(cam.matrixWorld);
    const [s, d] = toBE([eye.x, eye.z]), inside = s > -40 && s < 40 && d > -0.5 && d < 50 && eye.y < TOP + 0.5;
    // from outside one looks in between the lift banks (s ±6.2 at d 10.6): how far along the hall does that reach at d 24?
    const k = (24 - d) / (10.6 - d), wide = inside || (d > -24 && d < 1 && eye.y < 12 && Math.abs(s) < 20 && Math.max(Math.abs(s + (6.2 - s) * k), Math.abs(s + (-6.2 - s) * k)) > 13.3);
    const f = eye.y > FL[2] - 0.6 ? 2 : eye.y > FL[1] - 0.6 ? 1 : 0;
    for (const z in parts) { const on = z === 'c' || (z === 'w' ? wide : inside && z === `f${f}`); for (const o of parts[z]) o.visible = on; }
  };
  kit.group.add(lod);
  if (entrance.buf.vertexCount) { const g = new THREE.Mesh(entrance.buf.toGeometry(), entrance.mat); g.name = 'be:glass'; g.renderOrder = 1; g.receiveShadow = true; g.matrixAutoUpdate = false; g.updateMatrix(); kit.group.add(g); }
  void LOBBY; void well;
}

/** World plan point in the BE frame: [s, d]. */
export function toBE(p: V2): V2 { const o = P(0, 0), e = P(1, 0), g = P(0, 1), x = p[0] - o[0], z = p[1] - o[1]; return [x * (e[0] - o[0]) + z * (e[1] - o[1]), x * (g[0] - o[0]) + z * (g[1] - o[1])]; }
