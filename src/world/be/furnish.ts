import * as THREE from 'three';
import { chairAt, FURNITURE, paperAt } from '../dressing/furniture';
import type { GeoBuffer } from '../buildings';
import { col } from '../kit';
import { BE_IN, type V2 } from '../layout';
import { pottedPlant, type P3 } from '../shapes';
import { bx, hq, ND, NEG, NS, P, ROT, solid, vqD, vqS } from './frame';
import { C, type Draw } from './interior';
import { FH, FL, HALL_H, HIGH, OPENINGS, ROOM_H, type Rect, type Room } from './plan';

type Side = 's0' | 's1' | 'd0' | 'd1';
/** Wall with the board, the side of the windows (−1: towards small s / d, 1: large, 0: none) and where the board's middle stands if not in the wall's middle. */
const FRONT: Record<string, { front: Side; win: number; mid?: number }> = {
  N1: { front: 's1', win: -1, mid: 5.9 }, N2: { front: 's0', win: -1 }, N3: { front: 's1', win: -1 }, S1: { front: 's1', win: -1 }, S2: { front: 's1', win: -1 }, R6: { front: 'd0', win: 1 },
  R8: { front: 'd1', win: 0 }, R9: { front: 'd0', win: 0 }, R10A: { front: 's1', win: 1, mid: 27.6 }, R10B: { front: 's0', win: 1 }, R11: { front: 'd0', win: -1 }, R12: { front: 'd1', win: -1, mid: -34.4 }, O5: { front: 'd0', win: 1 },
};
/** Walls between regions are 0.2 thick about their line, outer walls stand outside theirs. */
const inset = (ax: string, v: number) => ((ax === 's' ? Math.abs(v) === BE_IN.s : v === BE_IN.d0 || v === BE_IN.dN || v === BE_IN.dM || v === BE_IN.dM - 1) ? 0 : 0.1);

export function furnishRoom(g: Draw, r: Room, f: number): void {
  const kind = r.kind[f], fy = FL[f], cy = f < 2 ? fy + ROOM_H : HIGH, [S0, S1, D0, D1] = r.r[0];
  const s0 = S0 + inset('s', S0), s1 = S1 - inset('s', S1), d0 = D0 + inset('d', D0), d1 = D1 - inset('d', D1);
  const { B, col: c_, decal } = g;
  if (kind === 'wc') return toilet();
  const F = FRONT[r.id], along = F.front[0] === 'd', W = along ? s1 - s0 : d1 - d0, L = along ? d1 - d0 : s1 - s0, dir = F.front[1] === '0' ? 1 : -1, wall = { s0, s1, d0, d1 }[F.front];
  /** room frame: x across (towards larger s / d), k metres from the board */
  const at = (x: number, k: number): V2 => (along ? [s0 + x, wall + dir * k] : [wall + dir * k, d0 + x]);
  const fx = (b: GeoBuffer, x0: number, x1: number, k0: number, k1: number, y0: number, y1: number, c: THREE.Color, uv = 1) => { const [a, e] = at(x0, k0), [p, q] = at(x1, k1); bx(b, Math.min(a, p), Math.max(a, p), Math.min(e, q), Math.max(e, q), fy + y0, fy + y1, c, uv); };
  const fsolid = (x0: number, x1: number, k0: number, k1: number, h: number, tag = 'prop', m: 'wood' | 'metal' | 'concrete' = 'wood') => { const [a, e] = at(x0, k0), [p, q] = at(x1, k1); solid(c_, a, p, e, q, fy, fy + h, tag, m); };
  const n: P3 = along ? (dir > 0 ? ND : NEG(ND)) : dir > 0 ? NS : NEG(NS); // off the board
  const mid = F.mid !== undefined ? F.mid - (along ? s0 : d0) : W / 2, hs = (k: number) => { const q = Math.sin(k * 57.31 + fy * 11.7 + s0 * 5.3 + d0 * 2.9) * 43758.5453; return q - Math.floor(q); };
  // free ground inside every door: no furniture on it
  const doors: Rect[] = OPENINGS.filter((o) => o.f.includes(f) && ['door', 'gap', 'glazed'].includes(o.kind)).flatMap((o): Rect[] => { const D = 2.1; return o.axis === 's' ? [[o.a - 0.1, o.b + 0.1, o.at - D, o.at + D]] : [[o.at - D, o.at + D, o.a - 0.1, o.b + 0.1]]; });
  const clear = (x0: number, x1: number, k0: number, k1: number) => { const [a, e] = at(x0, k0), [p, q] = at(x1, k1), q0 = Math.min(a, p), q1 = Math.max(a, p), e0 = Math.min(e, q), e1 = Math.max(e, q); return !doors.some((d) => q0 < d[1] && q1 > d[0] && e0 < d[3] && e1 > d[2]); };
  const chair = (x: number, k: number, kFace: number, mess = 0.8) => { const p = P(...at(x, k)), q = P(...at(x, kFace)); chairAt('chair', p[0], fy + 0.004, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), mess); };
  const put = (name: string, x: number, k: number, yaw = 0, y = 0.004, shadow = true, roll = 0) => { const p = P(...at(x, k)); FURNITURE.push({ name, x: p[0], y: fy + y, z: p[1], yaw: ROT + yaw, pitch: 0, roll, shadow }); };
  // lamps and fans
  { const nx = Math.max(2, Math.round(W / 3.6)), nk = Math.max(1, Math.round(L / 3.6)); for (let i = 0; i < nx; i++) for (let j = 0; j < nk; j++) { const [s, d] = at(((i + 0.5) * W) / nx, ((j + 0.5) * L) / nk); g.tube(s, d, cy, !along, 1.3); }
    if (kind !== 'lab' && kind !== 'bio') for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nk; j += 2) { const [s, d] = at(((i + 1) * W) / nx, ((j + 0.5) * L) / nk), m = B('metal'), w = col('#dcdad4'); bx(m, s - 0.015, s + 0.015, d - 0.015, d + 0.015, cy - 0.45, cy, C.white); bx(m, s - 0.1, s + 0.1, d - 0.1, d + 0.1, cy - 0.55, cy - 0.45, C.white); hq(m, s - 0.6, s + 0.6, d - 0.06, d + 0.06, cy - 0.5, false, w); hq(m, s - 0.06, s + 0.06, d - 0.6, d + 0.6, cy - 0.5, false, w); } }
  const board = (w: number) => { // green, white, green in a timber frame (2026 walk 4:22)
    fx(B('wood'), mid - w / 2, mid + w / 2, 0, 0.04, 1.0, 1.0 + w / 6 + 0.06, C.trim); const [s, d] = at(mid, 0.042); decal(`board${(f + r.id.length + Math.round(Math.abs(s0))) % 3}`, s, d, fy + 1.03 + w / 12, w - 0.12, w / 6 - 0.02, n); fx(B('wood'), mid - w / 2, mid + w / 2, 0.04, 0.12, 0.98, 1.01, C.trim);
  };
  const wx = (x: number) => (F.win > 0 ? W - x : x); // x metres from the window wall
  const screenBox = (x: number) => { fx(B('paint'), x - 0.9, x + 0.9, 0.02, 0.1, 2.72, 2.82, C.pvc); };

  /** Long desk with a bench behind it on a white steel frame, seen from the board: desk top first. */
  const bench = (x0: number, x1: number, k0: number, seed: number, paper: number, loose = 0) => {
    const q0 = hs(seed), q1 = hs(seed + 40), q2 = hs(seed + 80), push = (q1 - 0.5) * 0.07 + loose * (0.3 + 0.3 * q1), side = (q2 - 0.5) * 0.16, turn = (loose ? (q2 - 0.5) * 0.3 : (q0 - 0.5) * 0.045) * (along ? 1 : 1);
    const o = P(...at((x0 + x1) / 2, k0 + 0.45)), c0 = P(...at((x0 + x1) / 2 + side, k0 + 0.45 + push)), cs = Math.cos(turn), sn = Math.sin(turn);
    const place = (x: number, k: number): V2 => { const p = P(...at(x, k)), a = p[0] - o[0], b = p[1] - o[1]; return [c0[0] + a * cs + b * sn, c0[1] - a * sn + b * cs]; };
    const part = (b: GeoBuffer, a: number, e: number, k1: number, k2: number, y0: number, y1: number, c: THREE.Color) => { const p = place((a + e) / 2, k0 + (k1 + k2) / 2), w = Math.abs(e - a), l = k2 - k1; b.box(p[0], fy + (y0 + y1) / 2, p[1], along ? w : l, y1 - y0, along ? l : w, ROT + turn, c); };
    const w = B('wood'), m = B('metal'), st = col('#d5d6d4');
    part(w, x0, x1, 0, 0.45, 0.72, 0.77, C.top); part(w, x0, x1, 0.05, 0.09, 0.35, 0.72, C.top); part(w, x0, x1, 0.55, 0.85, 0.42, 0.46, C.top);
    for (const x of x1 - x0 > 2.8 ? [x0 + 0.18, (x0 + x1) / 2, x1 - 0.18] : [x0 + 0.18, x1 - 0.18]) { part(m, x - 0.025, x + 0.025, 0.18, 0.25, 0.04, 0.72, st); part(m, x - 0.025, x + 0.025, 0.66, 0.73, 0.04, 0.42, st); part(m, x - 0.025, x + 0.025, 0.02, 0.88, 0, 0.045, st); }
    c_.addPolygon([place(x0, k0), place(x1, k0), place(x1, k0 + 0.85), place(x0, k0 + 0.85)], 0.77, 'wood', 'prop', fy);
    const seats = Math.round((x1 - x0) / 0.62); for (let i = 0; i < seats; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / seats, p = place(x, k0 + 0.22), q = place(x, k0 + 1); paperAt(p[0], fy + 0.77, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), paper); }
  };
  /** Three columns of benches with two aisles, as in every class room of the block. */
  const rows = (k0: number, pitch: number, cMax: number, paper: number) => {
    const edge = 0.15, cw = Math.min(cMax, (W - 2 * edge - 3.6) / 3), aisle = (W - 2 * edge - 3 * cw) / 2, nr = Math.floor((L - k0 - 0.3) / pitch);
    for (let i = 0; i < nr; i++) for (let j = 0; j < 3; j++) { const x = edge + j * (cw + aisle), k = k0 + i * pitch; if (!clear(x, x + cw, k - 0.1, k + 0.95)) continue; if (i === 1 + (f % 2) && kind === 'class' && hs(j + 31) < 0.34) put('be_bench', x + cw / 2, k + 0.45, (along ? 0 : Math.PI / 2) + 0.12, 1.545, false, Math.PI); bench(x, x + cw, k, i * 3 + j, paper, i === nr - 1 && hs(i * 3 + j + 9) < 0.4 ? Math.max(0, Math.min(1, L - k - 1.5)) : 0); }
  };
  const teacher = () => { const a = wx(0.8), b = wx(2.2), x0 = Math.min(a, b), x1 = Math.max(a, b); fx(B('wood'), x0, x1, 0.75, 1.4, 0.72, 0.76, col('#eceae4')); fx(B('paint'), x0 + 0.05, x1 - 0.05, 0.78, 1.1, 0, 0.72, col('#dddcd6')); fsolid(x0, x1, 0.75, 1.4, 0.76); chair((x0 + x1) / 2, 0.35, 2); };
  const pin = (x: number, v: number) => { const [s, d] = at(x, L - 0.03), m: P3 = [-n[0], 0, -n[2]]; fx(B('paint'), x - 1.17, x + 1.17, L - 0.03, L, 1.15, 2.35, C.pvc); decal(`pin${v}`, s, d, fy + 1.75, 2.24, 1.1, m); };
  const pinFree = (x: number) => clear(x - 1.2, x + 1.2, L - 0.3, L) && !OPENINGS.some((o) => { if (!o.f.includes(f)) return false; const [s, d] = at(x, L + 0.1); return o.axis === (along ? 's' : 'd') && Math.abs(o.at - (along ? d : s)) < 0.15 && (along ? s : d) > o.a - 1.3 && (along ? s : d) < o.b + 1.3; });
  const almirah = (x: number, k: number, m = 1) => { for (let i = 0; i < m; i++) { fx(B('metal'), x + i * 0.95, x + i * 0.95 + 0.9, k, k + 0.48, 0, 1.95, col(['#b8bcc0', '#a7b0b3', '#c3c2bb'][(i + f) % 3])); fx(B('dark'), x + i * 0.95 + 0.445, x + i * 0.95 + 0.455, k - 0.002, k + 0.482, 0.1, 1.9, C.legs); } fsolid(x, x + m * 0.95, k, k + 0.48, 1.95, 'be:cupboard', 'metal'); };
  const desk = (x0: number, x1: number, k0: number, k1: number, c = C.desk) => { fx(B('wood'), x0, x1, k0, k1, 0.72, 0.76, c); for (const x of [x0 + 0.03, x1 - 0.07]) fx(B('metal'), x, x + 0.04, k0 + 0.05, k1 - 0.05, 0, 0.72, C.legs); fx(B('wood'), x0 + 0.08, x1 - 0.08, k0 + 0.06, k0 + 0.08, 0.3, 0.72, c); fsolid(x0, x1, k0, k1, 0.76); };
  const monitor = (x: number, k: number, on: number) => { // screen towards larger k
    const d = B('dark'); fx(d, x - 0.28, x + 0.28, k, k + 0.04, 0.88, 1.22, C.screen); fx(d, x - 0.03, x + 0.03, k - 0.03, k, 0.76, 1.0, C.screen); fx(d, x - 0.11, x + 0.11, k - 0.08, k + 0.08, 0.76, 0.775, C.screen); fx(d, x - 0.22, x + 0.22, k + 0.16, k + 0.3, 0.76, 0.78, C.screen);
    if (on < 4) { const [s, e] = at(x, k + 0.041); decal(`screen${on}`, s, e, fy + 1.05, 0.52, 0.3, n, 'screen'); }
  };

  if (kind === 'class') { board(Math.min(6, W - 1.8)); teacher(); rows(2.9, 1.02, 2.6, 0.3); if (pinFree(wx(2.4))) pin(wx(2.4), (f + r.id.length) % 3); }
  else if (kind === 'exam') {
    // the block's largest hall: three columns of long benches, answer books still on them, tables for the invigilators in front
    board(6); for (const x of [3.4, 8.2, 12.6]) { desk(x, x + 1.8, 1.6, 2.35, col('#cdb48a')); chair(x + 0.9, 1.1, 3); paperAt(...xyz(x + 0.5, 2.0, 0.76), 0, 1); paperAt(...xyz(x + 1.2, 1.9, 0.76), 0.6, 1); }
    rows(3.9, 1.14, 3.5, 0.62); screenBox(3); almirah(0.1, 0.1, 2); const [s, d] = at(W - 2.2, 0.03); decal('seating', s, d, fy + 1.8, 0.6, 0.85, n);
  } else if (kind === 'seminar') {
    fx(B('paint'), mid - 2.0, mid + 2.0, 0.01, 0.04, 1.1, 3.1, col('#f4f4f1')); fx(B('dark'), mid - 2.05, mid + 2.05, 0.0, 0.03, 1.05, 3.15, C.legs); fx(B('metal'), mid - 2.1, mid + 2.1, 0.02, 0.12, 3.12, 3.24, C.pvc);
    fx(B('wood'), W - 3.2, W - 2.4, 0.9, 1.4, 0, 1.12, C.timberDark); fx(B('wood'), W - 3.25, W - 2.35, 0.85, 1.45, 1.12, 1.16, C.timber); fsolid(W - 3.25, W - 2.35, 0.85, 1.45, 1.16); desk(mid - 2.4, mid + 1.0, 1.3, 2.0, C.timber); for (const x of [-1.8, -0.9, 0.2]) chair(mid + x, 0.85, 3);
    rows(3.2, 1.1, 3.0, 0.14); if (pinFree(3)) pin(3, 1); if (pinFree(W - 3)) pin(W - 3, 2);
  } else if (kind === 'lab') {
    // computers: rows of benches with an aisle between the columns and 1.9 m between the rows
    fx(B('metal'), mid - 1.85, mid + 1.85, 0, 0.03, 0.87, 2.13, col('#9ea3a8')); fx(B('paint'), mid - 1.8, mid + 1.8, 0.01, 0.04, 0.9, 2.1, col('#f6f6f3'));
    const nc = W > 15 ? 3 : 2, al = 2.0, len = (W - 0.3 - al * (nc - 1)) / nc, nr = Math.floor((L - 2.0 - 1.7) / 2.65) + 1, nm = Math.floor(len / 0.86);
    for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) {
      const x0 = 0.15 + j * (len + al), k = 2.0 + i * 2.65; let a = x0, e = x0 + len; // shortened where a door opens
      while (e - a > 1.6 && !clear(a, a + 0.1, k - 0.2, k + 1.6)) a += 0.43; while (e - a > 1.6 && !clear(e - 0.1, e, k - 0.2, k + 1.6)) e -= 0.43; if (!clear(a, e, k - 0.2, k + 1.6)) continue;
      desk(a, e, k, k + 0.75, col('#d9d4c8'));
      for (let m = 0; m < nm; m++) { const x = x0 + ((m + 0.5) * len) / nm; if (x < a + 0.3 || x > e - 0.3) continue; monitor(x, k + 0.2, (i * 7 + m * 5 + j * 3 + f) % 11); if (nc < 3 || (i + m) % 2) chair(x, k + 1.2, k); }
    }
    if (pinFree(wx(2.4))) pin(wx(2.4), (f + 1) % 3);
  } else if (kind === 'bio') bioLab();
  else office();

  function xyz(x: number, k: number, y: number): [number, number, number] { const p = P(...at(x, k)); return [p[0], fy + y, p[1]]; }

  function office(): void {
    if (r.id === 'O5') { // department office: a counter inside the glass screen, desks in threes down to the window on the hall, cupboards between
      fx(B('plaster'), 2.4, 2.9, 9.0, 11.9, 0, 1.05, col('#f0eee8')); fx(B('wood'), 2.35, 2.95, 8.95, 11.95, 1.05, 1.1, C.timberDark); fsolid(2.35, 2.95, 8.95, 11.95, 1.1); chair(3.5, 9.8, 9.8); chair(3.5, 11.1, 11.1);
      for (const k of [2.2, 5.0, 7.0, 14.3, 16.6]) for (const x of [4.4, 6.4]) { if (!clear(x, x + 1.6, k, k + 1.6)) continue; desk(x, x + 1.6, k, k + 0.8); monitor(x + 0.8, k + 0.15, (Math.round(k) * 3 + Math.round(x) + f) % 7); chair(x + 0.8, k + 1.25, k); }
      desk(0.9, 2.7, 3.6, 4.3); chair(1.8, 4.8, 3); almirah(0.3, 0.1, 3); { const s = -3.6; for (let i = 0; i < 2; i++) { const k = 14.0 + i * 2.5; desk(s, s + 1.6, k, k + 0.8); monitor(s + 0.8, k + 0.15, 1 + i); chair(s + 0.8, k + 1.25, k); } }
      if (pinFree(3)) pin(3, 3);
    } else { // staff room
      for (const x of [2.0, 4.6]) { desk(x, x + 1.6, 0.2, 1.0); monitor(x + 0.8, 0.35, (Math.round(x) + f) % 5); chair(x + 0.8, 1.45, 0); }
      almirah(0.4, L - 0.5, 3); put('chair', 3.6, L - 0.7, 1.2); { const [s, d] = at(6.2, L - 0.02); decal(`pin${f === 0 ? 3 : 2}`, s, d, fy + 1.7, 2.0, 1.0, [-n[0], 0, -n[2]]); }
    }
  }

  /** Second floor, 1108: island benches with reagent shelves, wall benches, a fume hood and the cold corner (the serum is made here). */
  function bioLab(): void {
    const top = col('#2c2f33'), body = col('#dfe3e2'), steel = C.steel;
    fx(B('metal'), mid - 1.85, mid + 1.85, 0, 0.03, 0.97, 2.23, col('#9ea3a8')); fx(B('paint'), mid - 1.8, mid + 1.8, 0.01, 0.04, 1.0, 2.2, col('#f6f6f3'));
    const island = (x0: number, x1: number, k: number) => { fx(B('paint'), x0 + 0.06, x1 - 0.06, k + 0.08, k + 1.12, 0.08, 0.84, body); fx(B('dark'), x0, x1, k, k + 1.2, 0.84, 0.89, top); for (const y of [1.2, 1.5]) fx(B('wood'), x0 + 0.5, x1 - 0.5, k + 0.48, k + 0.72, y, y + 0.03, C.cream); for (const x of [x0 + 0.5, (x0 + x1) / 2, x1 - 0.54]) fx(B('metal'), x, x + 0.04, k + 0.56, k + 0.64, 0.89, 1.53, steel); fx(B('metal'), x1 - 0.48, x1 - 0.08, k + 0.35, k + 0.85, 0.885, 0.895, steel); fx(B('metal'), x1 - 0.3, x1 - 0.27, k + 0.9, k + 0.93, 0.89, 1.2, steel); fsolid(x0, x1, k, k + 1.2, 0.89); for (let i = 0; i < 4; i++) for (const [kk, t] of [[k - 0.38, 1], [k + 1.58, -1]] as V2[]) if (hs(i + kk * 3 + x0) < 0.7) { const p = P(...at(x0 + 0.7 + i * ((x1 - x0 - 1.4) / 3), kk)); chairAt('stool', p[0], fy + 0.004, p[1], ROT + t, 0.7); } };
    // (k runs from the west wall: three rows of two islands, 2.4 m and more round each of them)
    for (const k of [3.6, 7.6, 15.2]) for (const x of [1.9, 9.9]) island(x, x + 5.4, k);
    // wall bench along the north wall, between the doors
    fx(B('paint'), 0, 0.62, 1.2, 5.7, 0.08, 0.84, body); fx(B('dark'), 0, 0.66, 1.1, 5.8, 0.84, 0.89, top); fsolid(0, 0.66, 1.1, 5.8, 0.89); fx(B('metal'), 0, 0.3, 1.4, 5.5, 1.5, 1.95, body);
    // fume hood and cupboards by the west wall, pin board on the long wall
    fx(B('metal'), 13.2, 15.0, 0, 0.8, 0, 2.3, col('#c9ced0')); fx(B('dark'), 13.3, 14.9, 0.78, 0.805, 0.95, 1.7, col('#223')); fsolid(13.2, 15.0, 0, 0.8, 2.3, 'be:cupboard', 'metal'); almirah(2.0, 0.05, 2);
  }

  function toilet(): void {
    const tile = col('#cfdadd'), fl = B('paint');
    hq(B('polished'), s0, s1, d0, d1, fy + 0.008, true, col('#b9c2c4'), 0.5); for (const d of [38.6, 41.2, 43.8]) g.tube(s0 + 1.8, d, cy, false, 1.2);
    // five cubicles on the south side, basins and a mirror on the north side
    const a = s1 - 1.45, n = 5, w = 1.0, t0 = d0 + 2.6;
    for (let i = 0; i <= n; i++) bx(fl, a, s1, t0 + i * w - 0.02, t0 + i * w + 0.02, fy + 0.12, fy + 2.05, tile);
    for (let i = 0; i < n; i++) { bx(B('wood'), a, a + 0.03, t0 + i * w + 0.08, t0 + (i + 1) * w - 0.08, fy + 0.14, fy + 2.0, col(i === 3 ? '#8b9298' : '#a9b4b8')); bx(B('metal'), a - 0.03, a, t0 + i * w + 0.16, t0 + i * w + 0.2, fy + 0.95, fy + 1.05, C.steel); }
    solid(c_, a, s1, t0 - 0.02, t0 + n * w + 0.02, fy, fy + 2.05, 'be:cubicle', 'metal');
    bx(B('granite'), s0, s0 + 0.55, t0, t0 + 3.6, fy + 0.8, fy + 0.86, C.granite); solid(c_, s0, s0 + 0.55, t0, t0 + 3.6, fy, fy + 0.86, 'prop', 'concrete'); bx(B('paint'), s0, s0 + 0.5, t0 + 0.05, t0 + 3.55, fy + 0.1, fy + 0.8, tile);
    for (let i = 0; i < 4; i++) { const d = t0 + 0.45 + i * 0.9; bx(B('paint'), s0 + 0.1, s0 + 0.46, d - 0.2, d + 0.2, fy + 0.855, fy + 0.9, C.pvc); bx(B('metal'), s0 + 0.04, s0 + 0.14, d - 0.015, d + 0.015, fy + 0.9, fy + 1.05, C.steel); }
    bx(B('metal'), s0, s0 + 0.02, t0, t0 + 3.6, fy + 1.15, fy + 1.95, col('#9fb0b6'));
    { const p = P(s0 + 0.5, d1 - 0.5); FURNITURE.push({ name: 'bucket', x: p[0], y: fy + 0.01, z: p[1], yaw: 0.5, pitch: 0, roll: 0, shadow: true }); }
  }
}

// ================================================================================================ lobby, hall, galleries
export function furnishHall(g: Draw, zone: (s: number, d: number) => void): void {
  const { B, col: c_, decal, onWall } = g, G = FL[0];
  const put = (name: string, s: number, d: number, yaw: number, y = G, color?: number) => { const p = P(s, d); FURNITURE.push({ name, x: p[0], y, z: p[1], yaw: ROT + yaw, pitch: 0, roll: 0, shadow: true, color }); };
  const wallN = (axis: 's' | 'd', face: number): P3 => (axis === 's' ? (face > 0 ? ND : NEG(ND)) : face > 0 ? NS : NEG(NS));
  const screen = (axis: 's' | 'd', at: number, face: number, u: number, y: number, w = 1.5, pic = 'screen3') => { // television on a bracket
    onWall('dark', axis, at, face, u - w / 2, u + w / 2, 0.05, 0.1, y, y + w * 0.57, C.screen); onWall('metal', axis, at, face, u - w / 2 - 0.012, u + w / 2 + 0.012, 0.045, 0.095, y - 0.012, y + w * 0.57 + 0.012, C.legs);
    const o = at + face * 0.1; decal(pic, axis === 's' ? u : o, axis === 's' ? o : u, y + w * 0.285, w - 0.05, w * 0.57 - 0.05, wallN(axis, face), 'screen');
  };
  const board = (axis: 's' | 'd', at: number, face: number, u: number, fy: number, key: string, w = 1.6, h = 1.15, frame = C.pvc) => { onWall('paint', axis, at, face, u - w / 2, u + w / 2, 0, 0.03, fy + 1.1, fy + 1.1 + h, frame); const o = at + face * 0.032; decal(key, axis === 's' ? u : o, axis === 's' ? o : u, fy + 1.1 + h / 2, w - 0.08, h - 0.08, wallN(axis, face)); };
  const sign = (key: string, axis: 's' | 'd', at: number, face: number, u: number, y: number, w: number, h: number) => decal(key, axis === 's' ? u : at, axis === 's' ? at : u, y, w, h, wallN(axis, face));
  const firePoint = (axis: 's' | 'd', at: number, face: number, u: number, fy: number, one = false) => { for (const k of one ? [0] : [-0.28, 0.28]) { onWall('paint', axis, at, face, u + k - 0.25, u + k + 0.25, 0, 0.2, fy + 0.95, fy + 1.65, C.red); onWall('dark', axis, at, face, u + k - 0.17, u + k + 0.17, 0.2, 0.215, fy + 1.1, fy + 1.55, col('#5a2a2c')); } onWall('paint', axis, at, face, u - 0.09, u + 0.09, 0, 0.06, fy + 1.85, fy + 2.03, C.red); };
  /** Pin board in a white steel frame on castors. */
  const stand = (axis: 's' | 'd', s: number, d: number, fy: number, a: string, b: string, half = 1.2) => {
    zone(s, d); const wh = col('#ebeae4'), h = half / 2, y0 = fy + 0.78, y1 = y0 + h * 2 + 0.06;
    const box = (u0: number, u1: number, v0: number, v1: number, yA: number, yB: number, c: THREE.Color) => (axis === 's' ? bx(B('paint'), s + u0, s + u1, d + v0, d + v1, yA, yB, c) : bx(B('paint'), s + v0, s + v1, d + u0, d + u1, yA, yB, c));
    box(-half, half, -0.02, 0.02, y0, y1, wh); box(-half, half, -0.02, 0.02, fy + 0.3, fy + 0.34, wh);
    for (const u of [-half, half]) { box(u - 0.025, u + 0.025, -0.03, 0.03, fy + 0.1, y1 + 0.04, wh); box(u - 0.025, u + 0.025, -0.29, 0.29, fy + 0.08, fy + 0.13, wh); for (const v of [-0.26, 0.26]) box(u - 0.02, u + 0.02, v - 0.035, v + 0.035, fy, fy + 0.08, C.black); }
    for (const [k, sg] of [[a, 1], [b, -1]] as [string, number][]) decal(k, s + (axis === 'd' ? sg * 0.022 : 0), d + (axis === 's' ? sg * 0.022 : 0), (y0 + y1) / 2, half * 2 - 0.08, h * 2, wallN(axis, sg));
    if (axis === 's') solid(c_, s - half, s + half, d - 0.15, d + 0.15, fy, y1, 'be:board'); else solid(c_, s - 0.15, s + 0.15, d - half, d + half, fy, y1, 'be:board');
  };
  /** Long bench: black seat on steel legs, curved timber back (2026 walk 4:03). `face`: side the sitters look to. */
  const settle = (axis: 's' | 'd', s: number, d: number, len: number, face: number, fy: number) => {
    zone(s, d); const n = Math.round(len / 0.7);
    for (let k = 0; k < n; k++) {
      const u = (k - (n - 1) / 2) * 0.7, bow = -face * 0.03 * u * u * (4 / len), q = axis === 's' ? P(s + u, d + bow) : P(s + bow, d + u), b = axis === 's' ? P(s + u, d + bow - face * 0.24) : P(s + bow - face * 0.24, d + u), r = ROT + (axis === 's' ? 0 : Math.PI / 2);
      B('dark').box(q[0], fy + 0.43, q[1], 0.72, 0.05, 0.46, r, C.chair); B('wood').box(b[0], fy + 0.68, b[1], 0.72, 0.3, 0.04, r, C.timber);
      if (k % 2 === 0 || k === n - 1) { const m = B('metal'), at = (o: number): V2 => (axis === 's' ? P(s + u, d + bow + o) : P(s + bow + o, d + u)); for (const o of [-0.17, 0.17]) { const l = at(o); m.box(l[0], fy + 0.21, l[1], 0.035, 0.42, 0.035, r, C.steel); } m.box(q[0], fy + 0.02, q[1], 0.045, 0.035, 0.5, r, C.steel); m.box(b[0], fy + 0.5, b[1], 0.04, 0.4, 0.03, r, C.steel); }
    }
    if (axis === 's') solid(c_, s - len / 2, s + len / 2, d - 0.34, d + 0.34, fy, fy + 0.84, 'prop', 'wood'); else solid(c_, s - 0.34, s + 0.34, d - len / 2, d + len / 2, fy, fy + 0.84, 'prop', 'wood');
  };
  const table = (s0: number, s1: number, d0: number, d1: number, fy: number) => { zone(s0, d0); const wh = col('#efeee9'), y = fy + 0.76; bx(B('paint'), s0, s1, d0, d1, y - 0.03, y, wh); for (const s of [s0 + 0.06, s1 - 0.06]) for (const d of [d0 + 0.06, d1 - 0.06]) bx(B('paint'), s - 0.02, s + 0.02, d - 0.02, d + 0.02, fy, y - 0.03, wh); solid(c_, s0, s1, d0, d1, fy, y, 'prop', 'wood'); };

  // ---------------------------------------------------------------- lobby: two banks of three lifts in speckled granite, a dark band with a television over them
  zone(0, 5);
  for (const sg of [-1, 1]) {
    const w = sg * 6.1, f = -sg, gr = B('granite'), lift = [3.325, 6.2, 9.075], y1 = G + 2.75, y2 = G + 3.95, cut = sg > 0;
    const clad = (d0: number, d1: number, a: number, b: number, c: THREE.Color, o = 0.008) => vqD(gr, w + f * o, d0, d1, a, b, f, c);
    if (cut) { clad(1.62, 5.3, G, y1, C.granite); clad(7.1, 10.5, G, y1, C.granite); clad(5.3, 7.1, G + 2.3, y1, C.granite); } else clad(1.62, 10.5, G, y1, C.granite);
    clad(1.62, 10.5, y1, y2, C.graniteDark);
    for (const d of [1.95, 4.76, 7.64, 10.3]) { if (cut && d === 7.64) { bx(gr, Math.min(w, w + f * 0.03), Math.max(w, w + f * 0.03), 7.66, 7.86, G, y1, C.graniteDark); continue; } bx(gr, Math.min(w, w + f * 0.03), Math.max(w, w + f * 0.03), d - 0.13, d + 0.13, G, y1, C.graniteDark); }
    for (const d of lift) {
      if (cut && d === 6.2) continue;
      onWall('metal', 'd', w, f, d - 0.98, d + 0.98, 0, 0.05, G, G + 2.38, col('#7b7f84')); onWall('metal', 'd', w, f, d - 0.9, d + 0.9, 0.0, 0.056, G + 0.01, G + 2.3, C.steel); onWall('metal', 'd', w, f, d - 0.008, d + 0.008, 0, 0.06, G + 0.01, G + 2.3, col('#55595d'));
      onWall('dark', 'd', w, f, d - 0.24, d + 0.24, 0.01, 0.05, G + 2.45, G + 2.68, C.black); sign('dotOff', 'd', w + f * 0.05, f, d, G + 2.565, 0.4, 0.19);
      onWall('metal', 'd', w, f, d + 1.1, d + 1.2, 0.01, 0.03, G + 1.0, G + 1.25, C.steel);
    }
    screen('d', w + f * 0.02, f, 6.2, G + 2.92, 1.65, sg < 0 ? 'tv' : 'screen3');
    sign('dir0', 's', 10.7, 1, sg * 7.95, G + 1.72, 2.1, 1.05); sign('#STAIRS', 's', 10.7, 1, sg * 8.9, G + 2.45, 0.4, 0.2);
  }
  // the frieze round the edge of the first gallery
  bx(B('plaster'), -6.1, 6.1, 10.53, 10.6, FL[1] - 0.95, FL[1] + 0.2, C.white); sign('frieze0', 's', 10.53, -1, 3.0375, FL[1] - 0.375, 6.075, 1.13); sign('frieze1', 's', 10.53, -1, -3.0375, FL[1] - 0.375, 6.075, 1.13);
  // notice stand behind the glass, desk of the security, mat
  stand('s', -2.5, 4.3, G, 'pin3', 'pin3', 1.25); zone(0, 5);
  bx(B('wood'), 2.3, 4.3, 7.9, 8.5, G, G + 1.0, col('#cfae7c')); bx(B('wood'), 2.25, 4.35, 7.85, 8.55, G + 1.0, G + 1.05, C.timberDark); solid(c_, 2.25, 4.35, 7.85, 8.55, G, G + 1.05, 'prop', 'wood'); put('chair', 3.2, 9.1, Math.PI + 0.3); put('clipboard', 2.8, 8.2, 0.3, G + 1.055);
  hq(B('dark'), -1.5, 1.5, 1.75, 3.3, G + 0.012, true, col('#3a3530'));
  for (const s of [-5.5, 5.5]) { const q = P(s, 2.3); pottedPlant(g.kit, q[0], G, q[1], 1.1, true); }

  // ---------------------------------------------------------------- south end of the hall on all floors: the office's wall with television, barred window, notice board
  for (let f = 0; f < 3; f++) {
    const fy = FL[f]; zone(20, 17); screen('d', 25.8, -1, 14.9, fy + 1.5, 1.6, ['tvA', 'tvB', 'tv'][f]); board('d', 25.8, -1, 20.35, fy, f ? `pin${f}` : 'pin3', 1.3, 1.15, f === 1 ? col('#d8742a') : C.pvc);
    onWall('dark', 'd', 25.8, -1, 16.55, 16.75, 0, 0.05, fy + 1.25, fy + 1.5, C.black); sign('#EXIT', 'd', 25.79, -1, 16.65, fy + 2.3, 0.5, 0.25);
    zone(23, 10); firePoint('s', 10.7, 1, 22.49, fy, true); zone(-22, 10); firePoint('s', 10.7, 1, -22.49, fy, true);
    zone(-24, 17); screen('d', -25.3, 1, 16.0, fy + 1.55, 1.1, f === 1 ? 'screen3' : 'tv'); board('s', 12.95 + 0.2, 1, -27.9, fy, `pin${(f + 1) % 3}`, 2.3, 1.2);
    // lockers of the electricians in the stair recesses, lamps of the alarm
for (const s of [13.24, -26.0]) { zone(s, 8); const a = s - 0.45, k = 8.75; for (let i = 0; i < 2; i++) { bx(B('paint'), a, a + 0.45, k + i * 0.9 + 0.01, k + i * 0.9 + 0.89, fy + 0.1, fy + 1.95, C.pvc); bx(B('metal'), a - 0.012, a, k + i * 0.9 + 0.7, k + i * 0.9 + 0.74, fy + 0.9, fy + 1.1, C.legs); } solid(c_, a, a + 0.45, k, k + 1.8, fy, fy + 1.95, 'be:cupboard', 'metal'); } // (the way to the stair stays free)
    // signs of the toilets and stores, a television on the orange block's back, notices by the doors
    zone(0, 36); sign('#TOILETS', 's', 36.95, -1, 6.4, fy + 2.62, 0.7, 0.3); sign('#ACCESSIBLE TOILET', 's', 36.95, -1, -7.4, fy + 2.62, 0.7, 0.3); sign('#STORE', 's', 36.95, -1, -3.4, fy + 2.62, 0.5, 0.25); sign('#STAIRS', 's', 36.94, -1, 2.9, fy + 2.3, 0.01, 0.005); board('s', 34.75, 1, -2.2, fy, `pin${f}`, 2.3, 1.2); board('s', 34.75, 1, 3.4, fy, 'pin3', 1.8, 1.15);
    // ducts of the air conditioning and a red pipe under the ceiling of the corridor behind the block
    onWall('metal', 's', 34.75, 1, -8.6, 8.9, 0.1, 0.5, fy + 2.42, fy + 2.75, col('#b9bdbf')); onWall('paint', 's', 36.95, -1, -8.6, 8.9, 0.12, 0.2, fy + 2.68, fy + 2.76, C.red);
    zone(32, 29); onWall('metal', 'd', 31.1 - 0.2, -1, 28.05, 30.05, 0, 0.05, fy, fy + 2.3, col('#7b7f84')); onWall('metal', 'd', 31.1 - 0.2, -1, 28.12, 29.98, 0, 0.06, fy + 0.02, fy + 2.22, C.steel); sign('#SERVICE LIFT', 'd', 30.89, -1, 29.05, fy + 2.5, 0.7, 0.28);
    firePoint('s', 27.4, -1, 32.3, fy); board('s', 30.7, 1, 32.3, fy, `pin${(f + 2) % 3}`, 2.2, 1.15);
    for (const d of [23.0, 25.6]) { zone(36, d); } settle('s', 36.2, 31.9, 3.5, -1, fy); settle('d', 38.3, 25.2, 3.5, -1, fy);
    zone(36, 28); table(33.9, 35.9, 24.0, 24.8, fy); put('chair', 34.4, 23.5, 0.2, fy); put('chair', 35.4, 25.4, Math.PI - 0.3, fy);
  }
  // sign of the department on the first gallery's edge, over the end of the hall (2026 walk 4:08)
  zone(20, 17); bx(B('paint'), 22.33, 22.4, 15.2, 18.9, FL[1] - 0.9, FL[1] + 0.02, C.red); sign('cse', 'd', 22.33, -1, 17.05, FL[1] - 0.44, 3.6, 0.9);
  // directory on the wall beside the orange block; the same red boards by the stairs of the floors above
  zone(7, 21); sign('dirP', 's', 20.95, -1, 7.32, G + 1.7, 0.85, 1.36); for (const f of [1, 2]) { zone(8, 10); for (const sg of [-1, 1]) sign(`dir${f}`, 's', 10.7, 1, sg * 7.95, FL[f] + 1.72, 2.1, 1.05); }
  sign('seating', 's', 23.95, -1, 12.3, G + 1.65, 0.6, 0.85); sign('seating', 's', 23.95, -1, 22.4, G + 1.65, 0.6, 0.85);

  // ---------------------------------------------------------------- ground floor: what stands about in the hall
  // south half: the long bench under the office's window, the placement cell's banner and table by the column (2026 walk 4:03, 4:08)
  settle('d', 24.55, 18.3, 4.2, -1, G); table(23.0, 24.8, 21.9, 22.6, G); zone(21, 21); put('chair', 23.9, 23.1, Math.PI + 0.2);
  bx(B('metal'), 21.42, 21.5, 20.1, 20.95, G, G + 0.07, C.steel); bx(B('paint'), 21.45, 21.47, 20.1, 20.95, G + 0.07, G + 2.05, C.pvc); sign('rollup', 'd', 21.45, -1, 20.525, G + 1.06, 0.83, 1.96); solid(c_, 21.38, 21.54, 20.1, 20.95, G, G + 2.05, 'be:board');
  // a bench of a class room by the column, otherwise the south half stands empty (2023 walk 4:13, 2026 walk 4:03)
  { const s = 15.45, d = 20.75, wd = B('wood'), m = B('metal'); zone(s, d); bx(wd, s - 0.85, s + 0.85, d - 0.2, d + 0.16, G + 0.72, G + 0.75, C.desk); bx(wd, s - 0.85, s + 0.85, d + 0.36, d + 0.62, G + 0.42, G + 0.45, C.desk); bx(wd, s - 0.85, s + 0.85, d - 0.17, d - 0.15, G + 0.42, G + 0.72, C.desk); for (const k of [-0.72, 0.72]) { bx(m, s + k - 0.02, s + k + 0.02, d - 0.18, d - 0.14, G, G + 0.72, C.black); bx(m, s + k - 0.02, s + k + 0.02, d + 0.47, d + 0.51, G, G + 0.42, C.black); bx(m, s + k - 0.02, s + k + 0.02, d - 0.2, d + 0.6, G + 0.02, G + 0.05, C.black); } solid(c_, s - 0.85, s + 0.85, d - 0.2, d + 0.62, G, G + 0.75, 'prop', 'wood'); }
  zone(0, 11); put('biobin', 8.55, 13.55, 0.1, G, 0x2c55a8);
  // north half: tables to sit at, benches, boards
  table(-21.6, -19.6, 15.0, 15.8, G); table(-19.4, -17.4, 15.0, 15.8, G); for (const [s, d, y] of [[-21.1, 14.5, 0.1], [-20.1, 16.3, 3.0], [-18.9, 14.45, -0.2], [-17.9, 16.25, 3.3]]) put('chair', s, d, y);
  settle('s', -14.2, 20.2, 4.2, -1, G); settle('d', -10.4, 17.2, 3.5, -1, G); stand('s', -14.6, 15.0, G, 'pin3', 'pin0'); stand('d', -23.4, 18.9, G, 'pin0', 'pin3', 1.0);
  // galleries above: a few benches against the walls, pin boards
  for (const f of [1, 2]) { const fy = FL[f]; settle('d', 25.35, 17.4, 2.8, -1, fy); settle('s', -16.0, 23.55, 2.8, -1, fy); stand('d', -24.9, 17.9, fy, `pin${f - 1}`, 'pin2', 0.9); }
  // a club's poster between door and window, clear of the room plate
  for (let f = 0; f < 3; f++) [[10.7, 1, -12.62], [23.95, -1, -12.2], [23.95, -1, -22.25]].forEach(([at, face, s], k) => sign(`club${(f * 3 + k) % 8}`, 's', at, face, s, FL[f] + 1.74, 0.4, 0.56));
  void vqS; void FH; void HALL_H;
}
