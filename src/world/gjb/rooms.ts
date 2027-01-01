import * as THREE from 'three';
import type { SurfaceKind } from '../../core/Events';
import { col, type DetailKey, type WorldKit } from '../kit';
import type { V2 } from '../layout';
import { chairAt, itemAt, leafGear, paperAt, pieceAt } from '../dressing/furniture';
import { GroupKit, rect, segPoly } from './util';

/**
 * Building blocks for the enterable GJBC interiors (corridors, classrooms, labs, faculty rooms, stair cores).
 *
 * Split of work between the two kinds of buffer, so interiors cost almost nothing when nobody is inside:
 *  - the SHELL (walls, false ceilings, stair flights) goes into the kit's merged chunk buffers: zero extra draw calls,
 *    and it casts shadows, so the sun never leaks into a room through the one-sided building extrusions around it;
 *  - the FIT-OUT (floors, furniture, boards, door leaves, tube lights) goes into a GroupKit that is only drawn while the
 *    camera is near or inside (see GroupKit.build / visibleWhen).
 * Look (GJB tour 8:32–9:10 corridors, 11:10 classrooms): polished grey granite floors, white walls with a light grey
 * dado in corridors and a light-oak dado in rooms, white panel false ceilings with linear LED tube lights, light-oak
 * door frames with parked-open leaves, rows of long oak bench-desks, green chalkboard + whiteboard, ceiling fans.
 */
/** Oak chair with a dark cushion and a curved back rail (the red cafe, the 1st-floor hall); `yaw` = the sitter's view. */
export function oakChair(_g: GroupKit, x: number, y: number, z: number, yaw: number): void { pieceAt('chair_oak', x, y, z, yaw); }

export const DOOR_H = 2.5;
export const WALL_T = 0.2;
export const C = {
  wall: col('#eceae4'),
  dadoGrey: col('#c9c9c6'),
  dadoOak: col('#c29a68'),
  ceiling: col('#f1f0ec'),
  corridor: col('#b4b3ae'),
  roomFloor: col('#d4d0c7'),
  oak: col('#c8a16c'),
  oakDark: col('#9a7148'),
  frame: col('#b38656'),
  steel: col('#2e3236'),
  steelLight: col('#8c9196'),
  chalk: col('#2f5a45'),
  white: col('#f4f4f1'),
  cork: col('#9b6a43'),
  screen: col('#15181b'),
  granite: col('#9d9d9a'),
  darkGranite: col('#3a3c3e'),
};

type Side = 'n' | 's' | 'e' | 'w';

/** An opening in a wall: centre `at` metres from the wall's start point, width `w`. */
export interface Opening {
  at: number;
  w: number;
  /** 'door' (open doorway with an oak frame and parked leaves), 'open' (plain opening), 'window' (glazed, solid for collision) */
  kind?: 'door' | 'open' | 'window';
  /** head height above the wall's y0 (doors) or window top */
  h?: number;
  /** window sill height above y0 */
  sill?: number;
}

export interface WallOpts {
  y0: number;
  /** top of the drawn wall (the false ceiling or the slab soffit) */
  top: number;
  /** top of the collision solid (defaults to `top`) */
  colTop?: number;
  thick?: number;
  color?: THREE.Color;
  key?: DetailKey;
  openings?: Opening[];
  /** dado colours on the left (normal (−dz, dx)) / right side; null = none */
  dadoL?: THREE.Color | null;
  dadoR?: THREE.Color | null;
  dadoH?: number;
  /** fit-out group for door frames / leaves / window glass */
  gk?: GroupKit;
  collide?: boolean;
  tag?: string;
  surface?: SurfaceKind;
  /** which side the door leaves are parked on (+1 = left normal side, −1 = right) */
  leafSide?: number;
}

/** A straight interior wall from a to b (centred on the line) with doors / openings / windows. */
export function wall(kit: WorldKit, a: V2, b: V2, o: WallOpts): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  if (len < 1e-3) return;
  const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
  const P = (s: number): V2 => [a[0] + ux * s, a[1] + uz * s];
  const t = o.thick ?? WALL_T;
  const key = o.key ?? 'white'; // clean paint: the render of 'plaster' peels
  const c = o.color ?? C.wall;
  const colTop = o.colTop ?? o.top;
  const tag = o.tag ?? 'wall';
  const surf = o.surface ?? 'concrete';
  const collide = o.collide !== false;
  const ops = (o.openings ?? []).slice().sort((p, q) => p.at - q.at);
  const dadoH = o.dadoH ?? 1.1;
  const runs: [number, number][] = [];
  let s = 0;
  for (const op of ops) {
    const s0 = Math.max(0, op.at - op.w / 2), s1 = Math.min(len, op.at + op.w / 2);
    if (op.kind === 'window') continue; // windows sit inside a solid run
    runs.push([s, s0]);
    s = s1;
  }
  runs.push([s, len]);
  const dado = (s0: number, s1: number) => {
    if (s1 - s0 < 0.02) return;
    for (const [dc, sgn] of [[o.dadoL, 1], [o.dadoR, -1]] as [THREE.Color | null | undefined, number][]) {
      if (!dc) continue;
      kit.segBox(dc === C.dadoOak ? 'wood' : 'white', P(s0), P(s1), o.y0, o.y0 + dadoH, 0.03, dc, sgn * (t / 2 + 0.015));
    }
  };
  for (const [r0, r1] of runs) {
    if (r1 - r0 < 0.02) continue;
    // windows inside this run cut the drawn wall into sill / head / piers
    const wins = ops.filter((op) => op.kind === 'window' && op.at > r0 && op.at < r1);
    let q = r0;
    for (const wdw of wins) {
      const w0 = wdw.at - wdw.w / 2, w1 = wdw.at + wdw.w / 2;
      const sill = o.y0 + (wdw.sill ?? 0.9), head = o.y0 + (wdw.h ?? 2.4);
      kit.segBox(key, P(q), P(w0), o.y0, o.top, t, c);
      kit.segBox(key, P(w0), P(w1), o.y0, sill, t, c);
      kit.segBox(key, P(w0), P(w1), head, o.top, t, c);
      if (o.gk) {
        o.gk.pane(P(w0), P(w1), sill, head);
        o.gk.seg('metal', P(w0), P(w1), sill - 0.04, sill, t + 0.08, C.steelLight);
        const n = Math.max(1, Math.round((w1 - w0) / 1.2));
        for (let k = 1; k < n; k++) {
          const p = P(w0 + ((w1 - w0) * k) / n);
          o.gk.box('metal', p[0], (sill + head) / 2, p[1], Math.abs(ux) * 0.05 + Math.abs(nx) * (t + 0.02), head - sill, Math.abs(uz) * 0.05 + Math.abs(nz) * (t + 0.02), 0, C.steelLight);
        }
      }
      dado(q, w0);
      q = w1;
    }
    kit.segBox(key, P(q), P(r1), o.y0, o.top, t, c);
    dado(q, r1);
    if (collide) kit.collision.addPolygon(segPoly(P(r0), P(r1), t), colTop - o.y0, surf, tag, o.y0);
  }
  for (const op of ops) {
    if (op.kind === 'window') continue;
    const s0 = Math.max(0, op.at - op.w / 2), s1 = Math.min(len, op.at + op.w / 2);
    const h = op.h ?? DOOR_H;
    if (o.top - (o.y0 + h) > 0.01) kit.segBox(key, P(s0), P(s1), o.y0 + h, o.top, t, c);
    if (collide && colTop - (o.y0 + h) > 0.01) kit.collision.addPolygon(segPoly(P(s0), P(s1), t), colTop - o.y0 - h, surf, tag, o.y0 + h);
    if (op.kind === 'door' && o.gk) doorFrame(o.gk, P(s0), P(s1), o.y0, h, t, o.leafSide ?? 1);
  }
}

/** Oak door frame (jambs + head) in an opening a→b, with two leaves parked open flat against the wall. */
export function doorFrame(g: GroupKit, a: V2, b: V2, y0: number, h: number, t: number, leafSide = 1, paint: { frame: THREE.Color; leaf: THREE.Color } = { frame: C.frame, leaf: C.oak }): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
  const fw = 0.08, ft = t + 0.06;
  const sx = (along: number, across: number) => Math.abs(ux) * along + Math.abs(nx) * across;
  const sz = (along: number, across: number) => Math.abs(uz) * along + Math.abs(nz) * across;
  for (const p of [a, b]) {
    const s = p === a ? 1 : -1;
    const cx = p[0] + ux * s * fw / 2, cz = p[1] + uz * s * fw / 2;
    g.box('wood', cx, y0 + h / 2, cz, sx(fw, ft), h, sz(fw, ft), 0, paint.frame);
  }
  g.box('wood', (a[0] + b[0]) / 2, y0 + h - fw / 2, (a[1] + b[1]) / 2, sx(len, ft), fw, sz(len, ft), 0, paint.frame);
  // leaves: each half the opening, swung 180° flat onto the wall face beside the opening
  const lw = len / 2 - 0.04, off = (t / 2 + 0.04) * leafSide;
  for (const [p, s] of [[a, -1], [b, 1]] as [V2, number][]) {
    const cx = p[0] + ux * s * (lw / 2 + 0.05) + nx * off, cz = p[1] + uz * s * (lw / 2 + 0.05) + nz * off;
    g.box('wood', cx, y0 + 1.05, cz, sx(lw, 0.045), 2.1, sz(lw, 0.045), 0, paint.leaf);
    // narrow glass vision panel, lever, hinges, kick plate on the face one sees
    leafGear(p[0] + ux * s * 0.05 + nx * (off + 0.0228 * leafSide), y0 + 0.004, p[1] + uz * s * 0.05 + nz * (off + 0.0228 * leafSide), [nx * leafSide, nz * leafSide], [ux * s, uz * s], lw, 99, 2.08);
  }
}

/**
 * Down-facing false ceiling over `poly` at y: a shadow-casting shell in the kit buffers and, with a fit-out group, the
 * lit white panel ceiling 1 cm under it (see ceilingPanelMaterial).
 */
export function ceiling(kit: WorldKit, poly: V2[], y: number, c = C.ceiling, g?: GroupKit): void {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  kit.buf('white', cx, cz).flatPoly(poly, y, g ? col('#9a9a97') : c, 2, true);
  if (g) g.ceil.flatPoly(poly, y - 0.01, c, 2, true);
}

/** Up-facing floor in the fit-out group. */
export function floor(g: GroupKit, poly: V2[], y: number, c: THREE.Color, key: DetailKey = 'polished', uv = 2): void {
  g.fb(key).flatPoly(poly, y, c, uv);
}

/** Linear LED tube light (housing + lit strip) on a ceiling at y, centred (x, z), `len` long along X (alongX) or Z. */
export function tube(g: GroupKit, x: number, y: number, z: number, len: number, alongX: boolean): void {
  const sx = alongX ? len : 0.12, sz = alongX ? 0.12 : len;
  g.box('metal', x, y - 0.03, z, sx + 0.04, 0.05, sz + 0.04, 0, C.white);
  g.light(x, y - 0.065, z, alongX ? len : 0.07, 0.02, alongX ? 0.07 : len);
}

/** Tube lights in rows over a rect (ceiling at y). */
export function tubeGrid(g: GroupKit, x0: number, z0: number, x1: number, z1: number, y: number, pitch = 2.6, alongX = true): void {
  const w = x1 - x0, d = z1 - z0;
  const nu = Math.max(1, Math.round((alongX ? d : w) / pitch));
  const nv = Math.max(1, Math.round((alongX ? w : d) / 3.2));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const x = alongX ? x0 + (w * (j + 0.5)) / nv : x0 + (w * (i + 0.5)) / nu;
    const z = alongX ? z0 + (d * (i + 0.5)) / nu : z0 + (d * (j + 0.5)) / nv;
    tube(g, x, y, z, 1.2, alongX);
  }
}

/** Ceiling fan hanging from a ceiling at y. */
export function fan(_g: GroupKit, x: number, y: number, z: number, seed = 0): void { pieceAt('fan_ceiling', x, y, z, seed, undefined, false); }

/** Cork notice board with pinned sheets on a wall face, (x, z) 3 cm in front of it; (nx, nz) = the direction the board faces. */
export function noticeBoard(_g: GroupKit, x: number, y: number, z: number, w: number, h: number, nx: number, nz: number, seed = 1): void {
  pieceAt(`board_cork~${w}~${h}~${seed}`, x - nx * 0.028, y, z - nz * 0.028, Math.atan2(nx, nz), undefined, false);
}

// ------------------------------------------------------------------------------------------------ room layouts
/** Local frame of a rectangular room seen from its front wall: u runs along the front wall, v into the room. */
interface Frame { W: number; D: number; P: (u: number, v: number) => V2; box: (g: GroupKit, key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, c: THREE.Color) => void; rect: (u0: number, v0: number, u1: number, v1: number) => V2[]; nx: number; nz: number }

export function frame(x0: number, z0: number, x1: number, z1: number, front: Side): Frame {
  const alongX = front === 'n' || front === 's';
  const W = alongX ? x1 - x0 : z1 - z0, D = alongX ? z1 - z0 : x1 - x0;
  const P = (u: number, v: number): V2 => {
    switch (front) {
      case 'n': return [x0 + u, z0 + v];
      case 's': return [x1 - u, z1 - v];
      case 'w': return [x0 + v, z1 - u];
      default: return [x1 - v, z0 + u];
    }
  };
  // direction from the front wall into the room
  const nx = front === 'w' ? 1 : front === 'e' ? -1 : 0, nz = front === 'n' ? 1 : front === 's' ? -1 : 0;
  const box = (g: GroupKit, key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, c: THREE.Color) => {
    const p = P(u, v);
    g.box(key, p[0], y, p[1], alongX ? su : sv, sy, alongX ? sv : su, 0, c);
  };
  const rectF = (u0: number, v0: number, u1: number, v1: number): V2[] => {
    const a = P(u0, v0), b = P(u1, v1);
    return rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
  };
  return { W, D, P, box, rect: rectF, nx, nz };
}

/** Floors are drawn this much over the height one walks at; furniture stands on what is drawn. */
const UP = 0.03;
/** A model of the furniture kit at (u, v) of the room, looking into the room (`dir` 1), to its front wall (−1) or along it (a turn in radians added). */
function piece(name: string, F: Frame, u: number, y: number, v: number, dir: 1 | -1, turn = 0, color?: number, shadow = true): void { const p = F.P(u, v); pieceAt(name, p[0], y, p[1], Math.atan2(dir * F.nx, dir * F.nz) + turn, color, shadow); }

function addSolid(kit: WorldKit, poly: V2[], h: number, y0: number, tag = 'prop', surface: SurfaceKind = 'wood'): void {
  kit.collision.addPolygon(poly, h, surface, tag, y0);
}

/**
 * Classroom (GJB tour 11:10): boards on the front wall, teacher's table on a low dais, rows of long bench-desks in two
 * blocks with a centre aisle, tube lights and ceiling fans. `ceil` = false-ceiling height.
 */
export function classroom(kit: WorldKit, g: GroupKit, r: [number, number, number, number], front: Side, y0: number, ceil: number, opts: { rowsMax?: number } = {}): void {
  const F = frame(r[0], r[1], r[2], r[3], front);
  piece(`boards_class~${+Math.min(F.W - 1, 7.4).toFixed(2)}`, F, F.W / 2, y0 + 1.75, 0.031, 1, 0, undefined, false); // (on the timber dado)
  // dais 0.2 m (steppable) and the teacher's table + chair
  const dais = F.rect(0.8, 0.1, F.W - 0.8, 2.0);
  F.box(g, 'wood', F.W / 2, y0 + 0.1, 1.05, F.W - 1.6, 0.2, 1.9, C.oakDark); // closed box (it had no end faces)
  addSolid(kit, dais, 0.2, y0, 'dais', 'wood');
  piece('desk_teacher~1.5~0.7', F, F.W * 0.3, y0 + 0.2, 1.1, 1); piece('chair_oak', F, F.W * 0.3 + 0.2, y0 + 0.2, 0.5, 1, 0.3);
  addSolid(kit, F.rect(F.W * 0.3 - 0.75, 0.75, F.W * 0.3 + 0.75, 1.45), 0.78, y0 + 0.2, 'desk');
  // desks: two blocks either side of a 1.5 m centre aisle, 1.6 m side aisles (1.1 m left no nav cells along the door
  // wall, so G-04's second door led nowhere for zombies and NPCs)
  const aisle = 1.5, side = 1.6;
  const block = (F.W - aisle - 2 * side) / 2;
  const n = Math.max(1, Math.floor(block / 3.1));
  const len = Math.min(3.0, block / n - 0.1);
  const rows: number[] = [];
  for (let v = 3.2; v <= F.D - 1.4 && rows.length < (opts.rowsMax ?? 9); v += 1.12) rows.push(v);
  for (const v of rows) {
    for (const b0 of [side, side + block + aisle]) {
      for (let k = 0; k < n; k++) {
        const u = b0 + (block / n) * (k + 0.5);
        piece(`bench_oak~${+len.toFixed(2)}`, F, u, y0 + UP, v + 0.225, -1);
        for (const du of [-len / 3, 0, len / 3]) { const p = F.P(u + du, v), q = F.P(u + du, v - 1); paperAt(p[0], y0 + UP + 0.772, p[1], Math.atan2(p[0] - q[0], p[1] - q[1]), 0.42); }
        addSolid(kit, F.rect(u - len / 2, v - 0.23, u + len / 2, v + 0.68), 0.76, y0);
      }
    }
  }
  tubeGrid(g, r[0] + 0.6, r[1] + 0.6, r[2] - 0.6, r[3] - 0.6, ceil, 2.8, front === 'w' || front === 'e');
  for (const v of [F.D * 0.33, F.D * 0.72]) for (const u of [F.W * 0.28, F.W * 0.72]) { const p = F.P(u, v); fan(g, p[0], ceil, p[1], u + v); }
}

/** Faculty room: cubicle desks with low partitions along both side walls, steel almirahs at the back, a meeting table. */
export function facultyRoom(kit: WorldKit, g: GroupKit, r: [number, number, number, number], front: Side, y0: number, ceil: number, boardU?: number): void {
  const F = frame(r[0], r[1], r[2], r[3], front);
  // one desk behind the other along both side walls, each with a partition before it; who works there looks to the front wall
  const cub = (u: number, v: number, side: number) => {
    piece(`desk_staff~1.15~0.7~${side}`, F, u, y0 + UP, v, -1); piece('partition~1.2~1.26~' + Math.round(v * 7 + u), F, u, y0 + UP, v - 0.375, -1);
    const p = F.P(u, v - 0.16), yaw = Math.atan2(-F.nx, -F.nz); itemAt('pc', p[0], y0 + UP + 0.76, p[1], yaw + Math.PI, 0.25);
    const q = F.P(u - side * 0.1, v + 0.62); chairAt('chair', q[0], y0 + UP, q[1], yaw, 0.7);
  };
  const nCub = Math.max(1, Math.floor((F.D - 1.2) / 1.4));
  for (let k = 0; k < nCub; k++) {
    const v = 0.9 + k * 1.4 + 0.35;
    if (v > F.D - 0.8) break;
    cub(0.69, v, 1);
    cub(F.W - 0.69, v, -1);
    addSolid(kit, F.rect(0.1, v - 0.37, 1.25, v + 0.37), 0.76, y0, 'desk');
    addSolid(kit, F.rect(F.W - 1.25, v - 0.37, F.W - 0.1, v + 0.37), 0.76, y0, 'desk');
  }
  // almirahs along the back wall; in a wide shallow room only four at one end, and desks facing the wall along the rest of it
  const wide = F.W > 8, a0 = wide ? F.W - 1.3 - 4 * 1.0 : 1.3, nA = wide ? 4 : Math.max(1, Math.floor((F.W - 2.6) / 1.05));
  for (let k = 0; k < nA; k++) {
    const u = a0 + (k + 0.5) * ((F.W - 1.3 - a0) / nA);
    piece('cupboard~0.95~0.46~1.96', F, u, y0 + UP, F.D - 0.3, -1, 0, [0x9aa0a4, 0x8f9a9c, 0xa5a59c][k % 3]);
  }
  addSolid(kit, F.rect(a0, F.D - 0.56, F.W - 1.3, F.D - 0.05), 2.0, y0, 'wall', 'metal');
  if (wide) for (let u = 2.3, k = 0; u < a0 - 0.8; u += 1.75, k++) {
    const v = F.D - 0.45, p = F.P(u, v + 0.14);
    piece(`desk_staff~1.45~0.72~${k % 2 ? 1 : -1}`, F, u, y0 + UP, v, 1);
    for (const e of [-0.86, ...(u + 1.75 >= a0 - 0.8 ? [0.86] : [])]) piece('partition~0.8~1.32~' + (k + 3), F, u + e, y0 + UP, v, 1, Math.PI / 2);
    itemAt('pc', p[0], y0 + UP + 0.76, p[1], Math.atan2(-F.nx, -F.nz), 0.2);
    if (k % 4 !== 2) { const p = F.P(u + ((k * 7) % 3) * 0.12 - 0.1, v - 0.78), q = F.P(u, v); chairAt('chair', p[0], y0 + UP, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]) + ((k * 5) % 4) * 0.2 - 0.3, 0.7); }
    addSolid(kit, F.rect(u - 0.73, v - 0.37, u + 0.73, v + 0.4), 0.76, y0, 'desk');
  }
  // meeting table in the middle
  if (F.W > 4.5) {
    const tw = Math.min(2.4, F.W - 4.2);
    piece(`table_meet~${+tw.toFixed(2)}~1.1`, F, F.W / 2, y0 + UP, F.D / 2, 1);
    for (const s of [-1, 1]) for (const d of [-0.52, 0.5]) { const p = F.P(F.W / 2 + d, F.D / 2 + s * 0.78), q = F.P(F.W / 2 + d, F.D / 2); chairAt('chair', p[0], y0 + UP, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), 0.5); }
    addSolid(kit, F.rect(F.W / 2 - tw / 2, F.D / 2 - 0.55, F.W / 2 + tw / 2, F.D / 2 + 0.55), 0.77, y0, 'desk');
  }
  const bu = boardU ?? F.W / 2;
  noticeBoard(g, F.P(bu, 0.06)[0], y0 + 1.65, F.P(bu, 0.06)[1], Math.min(2.4, F.W - 1.5), 1.1, F.nx, F.nz, 7);
  tubeGrid(g, r[0] + 0.6, r[1] + 0.6, r[2] - 0.6, r[3] - 0.6, ceil, 2.6, front === 'w' || front === 'e');
}

/** Study lounge: square tables with four chairs, a water cooler. */
export function lounge(kit: WorldKit, spots: V2[], y0: number): void {
  for (const [x, z] of spots) {
    pieceAt(`table_square~1.1~${0.76 - UP}`, x, y0 + UP, z, 0); // its top stays where the things on it lie
    for (const [dx, dz] of [[0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]] as V2[]) {
      chairAt('chair', x + dx, y0 + UP, z + dz, Math.atan2(-dx, -dz), 0.12);
    }
    addSolid(kit, rect(x - 0.55, z - 0.55, x + 0.55, z + 0.55), 0.76, y0);
  }
}

/** Drinking water: dispenser with a bottle on top, its back to a wall; taps towards `yaw` (0 = +z). */
export function cooler(kit: WorldKit, x: number, z: number, y0: number, yaw: number): void {
  itemAt('cooler', x, y0, z, yaw, 0.03);
  kit.collision.addCircle(x, z, 0.24, 1.35, 'metal', 'prop', y0);
}

/**
 * Straight axis-aligned granite flight rising from (a, y0) to (b, y1) (plan centre line), `w` wide, drawn as step blocks
 * from `base` (solid under the flight) or, with `soffit` > 0, as a waist slab that thick under the nosings.
 */
export function flight(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, w: number, base: number, steps: number, c = C.granite, soffit = 0): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
  const ux = dx / len, uz = dz / len;
  const run = len / steps;
  const alongX = Math.abs(ux) > 0.5;
  for (let k = 0; k < steps; k++) {
    const top = y0 + ((y1 - y0) * (k + 1)) / steps;
    const s = run * (k + 0.5);
    const x = a[0] + ux * s, z = a[1] + uz * s;
    const lo = soffit > 0 ? Math.max(base, y0 + ((y1 - y0) * k) / steps - soffit) : base;
    kit.box('polished', x, (lo + top) / 2, z, alongX ? run + 0.004 : w, top - lo, alongX ? w : run + 0.004, 0, c, 0.5);
  }
}
