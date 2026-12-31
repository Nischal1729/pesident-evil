import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { FURNITURE } from './dressing/furniture';
import { col } from './kit';
import { quad3, type P3 } from './shapes';
import { F_BLOCK, F_COURT, type V2 } from './layout';
import type { SignUVs } from './signs';

/**
 * Outside of F-Block (Panini Block). Plan, storey height and every window column come from a joint camera fit of four frames
 * (reference/F_NOTES.md): the March 2024 walk, the 2025 tour from the Law terrace and the 2026 walk; the south and east
 * faces, which no recent frame shows, from the aerial tile. Eight storeys of 3.9 m round a paved court: two cream wings of
 * open corridors that meet at 108°, a terracotta tower at each outer end whose windows sit in tall recesses with beige
 * panels between them, a three-storey terracotta podium flush in front of the north tower, a set-back top storey with a
 * stair head over the south wing. The way in is the open bay at the inside corner: a flight of steps under a wide landing.
 */
const F = F_BLOCK, FH = F.fh, N = F.floors, Y = F.y0, ROOF = F.roof, PAR = F.par, SEED = 512;
/** Heights in a storey, from its line: parapet top, underside of the beam, window sill and head. */
const RAIL = 1.34, BEAM = 3.26, SILL = 1.38, HEAD = 2.64;
const D = 2.3, MITRE = 1.66; // corridor depth, and how much further its back wall runs at the inside corner
const C = {
  terra: col('#794839'), terraDark: col('#573227'), joint: col('#5b3529'), mauve: col('#6e453f'), coping: col('#ddd0b8'), panel: col('#c9b08f'), cream: col('#dcc8a8'), rail: col('#2b2826'),
  white: col('#e9e4d8'), wood: col('#4a2c1d'), dark: col('#1d1b1a'), slab: col('#c9b896'), soffit: col('#b8a684'), pipe: col('#6d4a3c'),
  // the corridors' insides in their own shade (the photos show them two to three times darker than the parapets)
  back: col('#97835f'), ceil: col('#7d7060'), well: col('#4a4038'), flight: col('#7a6d5b'), pane: col('#2b2927'), glass: col('#3a3f40'),
  roof: col('#8d6f62'), sheet: col('#8b8d8c'), step: col('#a99c88'), nosing: col('#c6bdac'), stone: col('#a5a39d'), soil: col('#6b4632'),
};
const fl = (f: number) => Y + f * FH;
const punched = (f0: number, f1: number): Zone[] => Array.from({ length: f1 - f0 }, (_, i) => ({ y0: fl(f0 + i) + SILL, y1: fl(f0 + i) + HEAD }));
const cols = (centres: number[], w = 1.72): [number, number][] => centres.map((c) => [c - w / 2, c + w / 2] as [number, number]);

export function buildFBlock(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, [nw, elbow, sw, ss, se, st1, st2, ne] = F.outline;
  // the shader draws its windows 1.05…2.27 m above the storey line; the top row stands 0.4 m higher in its storey
  const fac = { floorH: FH, top: PAR + 5, seed: SEED, dy: Y + 0.35 }, facTop = { ...fac, dy: Y + 0.75 };
  const wall = (a: V2, b: V2, style: 'fTower' | 'fWing' = 'fTower') => new BayWall(ctx, a, b, style, fac);

  /** Pairs of thin joint lines round the terracotta walls: above the windows and at the floor. */
  const grooves = (w: BayWall, parts: [number, number][], f0: number, f1: number) => {
    const g = kit.buf('concrete', w.at(w.len / 2)[0], w.at(w.len / 2)[1]);
    for (let f = f0; f < f1; f++) for (const y of f === f0 && f0 === 0 ? [2.78, 2.92] : [0.3, 0.42, 2.78, 2.92]) for (const [a, b] of parts) g.wallQuad(w.at(a, 0.016), w.at(b, 0.016), fl(f) + y, fl(f) + y + 0.03, C.joint, 0.5);
  };
  /** Pale string course at the third floor's sill. */
  const course = (w: BayWall, u0 = 0, u1 = w.len, d = 0.1) => w.box('paint', (u0 + u1) / 2, d / 2 - 0.02, fl(3) + 1.12, fl(3) + 1.38, u1 - u0 + 0.06, d + 0.04, C.coping);
  /** Terracotta fascia and cream coping along the roof edge. */
  const cornice = (w: BayWall, u0 = 0, u1 = w.len, fascia = true) => {
    if (fascia) w.box('plaster', (u0 + u1) / 2, 0.05, ROOF - 0.24, PAR - 0.34, u1 - u0 + 0.1, 0.22, C.terra);
    w.box('paint', (u0 + u1) / 2, 0.02, PAR - 0.34, PAR, u1 - u0 + 0.2, 0.42, C.coping);
    parapetFace(ctx, w.at(u1, -0.2), w.at(u0, -0.2), ROOF, PAR, SEED);
  };
  /**
   * Terracotta tower face: punched windows on the lower three floors, then every column of windows from the 3rd to the
   * 6th floor in one tall recess (shelf under each window, beige panel below it; a second shelf and a red band under the
   * top one), a row of small windows under the roof.
   */
  const towerFace = (w: BayWall, centres: number[], f0 = 0, y0 = 0, blank: number[] = [], base = false) => {
    const S = cols(centres), low = punched(f0, 3), tall: Zone = { y0: fl(3) + SILL, y1: fl(6) + 2.8 }, top: Zone = { y0: fl(7) + 1.78, y1: fl(7) + 3.04 };
    const t = new BayWall(ctx, w.a, w.b, 'fTower', facTop), L = w.len, m = w.at(L / 2, -0.3), g = kit.buf('plaster', m[0], m[1]), pan = (a: number, b: number, p: number, q: number, c: THREE.Color) => g.wallQuad(w.at(a, -0.32), w.at(b, -0.32), p, q, c, 0.5);
    // the south tower stands on a mauve base as high as the wings' plinth (2026); two of its top windows are closed with panels
    if (base) { y0 = fl(0) + RAIL - 0.02; kit.buf('white', m[0], m[1]).wallQuad(w.at(0), w.at(L), 0, y0, C.mauve, 0.5); }
    w.field(0, L, y0, tall.y1, S, [...low, tall]);
    t.field(0, L, tall.y1, PAR - 0.2, S, [top]);
    for (const [i, [a, b]] of S.entries()) {
      for (const z of low) w.strip(a, b, z, 0.45, null, 0, C.terraDark);
      w.strip(a, b, tall, 0.48, null, 0, C.terraDark); t.strip(a, b, top, 0.4, null, 0, C.terraDark);
      if (blank.includes(i)) pan(a, b, top.y0, top.y1, C.panel);
      const shelf = (y: number, h: number, o = 0.04) => w.slab(a - 0.001, b + 0.001, -0.46, o, y, y + h, C.terraDark, 'plaster');
      for (let f = 4; f < 7; f++) {
        const y = fl(f), under = f === 6 ? y + 0.4 : y + 1.2;
        shelf(y - FH + HEAD, 0.1, -0.1);
        pan(a, b, y - FH + HEAD + 0.1, under, C.panel);
        if (f === 6) { shelf(y + 0.4, 0.2); pan(a, b, y + 0.6, y + 1.2, C.terra); }
        shelf(y + 1.2, 0.18);
      }
    }
    const piers: [number, number][] = []; let u = 0; for (const [a, b] of S) { piers.push([u, a]); u = b; } piers.push([u, L]);
    if (f0 < 3) grooves(w, [[0, L]], f0, 3);
    grooves(w, piers, 3, 7);
    cornice(w, 0, L, false);
  };

  /**
   * Open-corridor wing between u0 and u1: parapet and beam bands on the wall line, columns, corridor slabs, a back wall
   * with doors and windows, a pipe rail over every parapet, the ground floor on a terracotta plinth. `open` = the bays;
   * the stair bay stays a dark well with its flights showing; `lobby`: that bay has no parapet on the ground floor.
   */
  const corridors = (w: BayWall, u0: number, u1: number, open: [number, number][], stair: number, lobby = false) => {
    const v0 = lobby ? u0 - MITRE : u0, v1 = lobby ? u1 : u1 + MITRE; // the corridors run on round the inside corner
    const piers: [number, number][] = []; { let u = u0; for (const [a, b] of open) { piers.push([u, a]); u = b; } piers.push([u, u1]); }
    const p0 = lobby ? open[0][1] : u0, um = (u0 + u1) / 2;
    { const m = w.at((p0 + u1) / 2, -0.3); kit.buf('white', m[0], m[1]).wallQuad(w.at(p0), w.at(u1), 0, fl(0) + RAIL, C.mauve, 0.5); }
    for (let f = 0; f < N; f++) {
      const a = fl(f) + RAIL, b = fl(f) + BEAM, g0 = f === 0 && lobby;
      for (const [p, q] of piers) w.plain(p, q, g0 && q <= p0 ? 0 : a, b);
      open.forEach(([p, q], i) => { const y = g0 && i === 0 ? 0 : a; w.side(p, 0, -0.45, y, b, 1); w.side(q, 0, -0.45, y, b, -1); });
      w.plain(u0, u1, b, f === N - 1 ? ROOF - 0.2 : b + FH - BEAM + RAIL);
      if (!g0 || u1 > p0) w.slab(g0 ? p0 : u0, u1, -0.16, -0.001, a - 0.02, a, C.cream, 'plaster');
      w.flat(u0, u1, -0.3, 0, b, false);
      const x0 = g0 ? p0 : u0, q = [w.at(x0, -0.3), w.at(u1, -0.3), w.at(v1, -D), w.at(g0 ? p0 : v0, -D)];
      kit.buf('plaster', q[0][0], q[0][1]).flatPoly(q, fl(f + 1) + 0.24, C.ceil, 0.4, true);
      kit.buf('concrete', q[0][0], q[0][1]).flatPoly(q, fl(f) + 0.48, C.flight, 0.4);
      { const r0 = x0 + (g0 ? 0.08 : 0); w.box('metal', (r0 + u1) / 2, -0.1, a + 0.12, a + 0.17, u1 - r0, 0.05, C.rail); } // (ends inside the lobby's cheek)
      open.forEach(([p, q2], i) => { // doors in the back wall, one or two a bay
        if (i === stair || q2 - p < 2) return;
        const L = q2 - p, n = L > 7 ? 2 : 1;
        for (let k = 0; k < n; k++) { const u = n > 1 ? (k ? q2 - 0.75 : p + 0.95) : p + L * 0.72; w.box('wood', u, -D + 0.04, fl(f) + 0.48, fl(f) + 2.62, 1.1, 0.08, (f + k + i) % 4 ? C.wood : C.dark); }
      });
    }
    w.box('paint', um, 0.02, fl(3) + 1.14, fl(3) + 1.36, u1 - u0, 0.07, C.coping);
    const bg = kit.buf('plaster', w.at(um, -D)[0], w.at(um, -D)[1]), e = lobby ? u1 : u0, E1 = [w.at(e, 0), w.at(e, -D)];
    bg.wallQuad(w.at(v0, -D), w.at(v1, -D), lobby ? fl(1) - 0.2 : 0.3, ROOF, C.back, 0.5); if (lobby) { bg.wallQuad(w.at(p0, -D), w.at(v1, -D), 0.3, fl(1), C.back, 0.5); bg.wallQuad(w.at(v0, -D), w.at(F.lobby[0], -D), 0.3, fl(1), C.back, 0.5); }
    bg.wallQuad(lobby ? E1[1] : E1[0], lobby ? E1[0] : E1[1], 0.3, ROOF, C.back, 0.5); // the tower's side closes the corridor
    open.forEach(([p, q], i) => { if (i !== stair && q - p > 2) for (const c of q - p > 7 ? [p + 3.1, p + 5.5] : [p + 1.7]) for (let f = 0; f < N; f++) { w.box('dark', c, -D + 0.02, fl(f) + SILL, fl(f) + HEAD, 1.5, 0.05, C.pane); if (f < 3) for (const x of [-0.36, 0.36]) w.box('glass', c + x, -D + 0.045, fl(f) + SILL + 0.06, fl(f) + HEAD - 0.06, 0.64, 0.02, C.glass); } });
    if (stair >= 0) { // dark well with the flights behind the parapets, a pier in the middle of the bay
      const [s0, s1] = [open[stair][0] + 0.2, open[stair][1] - 0.2], sm = (s0 + s1) / 2, f0 = lobby ? 1 : 0, p = w.at(sm, -D + 0.1), g = kit.buf('concrete', p[0], p[1]);
      w.box('plaster', (sm + s1) / 2, -D + 0.05, fl(f0), ROOF - 0.5, s1 - sm, 0.08, C.well);
      w.box('plaster', sm, -D + 0.35, fl(f0), ROOF - 0.5, 0.45, 0.8, C.back);
      for (let f = f0; f < N - 1; f++) { const a = w.at(f % 2 ? sm : s1, -D + 0.5), b = w.at(f % 2 ? s1 : sm, -D + 0.5); g.beam([a[0], fl(f) + 0.5, a[1]], [b[0], fl(f + 1) + 0.3, b[1]], 0.8, 0.28, C.flight); }
    }
    cornice(w, u0, u1);
  };
  /** Rain-water pipe in the corner between a wing and its tower. */
  const pipe = (w: BayWall, u: number) => { const p = w.at(u, 0.09); kit.buf('paint', p[0], p[1]).cylinder(p[0], 0.1, p[1], 0.08, ROOF - 0.6, 6, C.pipe, false); };

  // ---------------------------------------------------------------- court side
  const west = wall(nw, elbow, 'fWing'), south = wall(elbow, sw, 'fWing'), Ltw = F.towerL, Lse = south.len - F.towerS, [q0, q1, qd] = F.lobby;
  corridors(west, Ltw, west.len, [[Ltw + 0.1, 24.22], [25.2, 32.84], [33.83, 39.1], [40.1, west.len - 0.02]], -1);
  corridors(south, 0, Lse, [[0.05, q1], [9.13, 17.01], [18.12, Lse - 0.1]], 0, true);
  towerFace(wall(nw, west.at(Ltw)), [2.0, 5.0, 8.0, 11.0, 14.05]);
  course(west, 0, Ltw);
  const ts = wall(south.at(Lse), sw);
  towerFace(ts, [2.49, 5.54, 8.67, 11.79], 0, 0, [1, 2], true); course(ts);
  pipe(west, Ltw + 0.1); pipe(south, Lse - 0.1);
  lobby(ctx, south, west, signs, q0, q1, qd);
  { // wide landing over the way in: from the west wing's wall to the first column, 2.75 m out, no support under it
    const y0 = fl(2) - 0.55, y1 = fl(2) + RAIL, o = 2.75, e = 8.95, z = west.at(west.len - o / 0.949), a = south.at(e, o), b = south.at(e), m = south.at(4, 1.4), g = kit.buf('plaster', m[0], m[1]);
    const P: V2[] = [elbow, z, a, b];
    g.flatPoly(P, y0, C.soffit, 0.4, true); kit.buf('concrete', m[0], m[1]).flatPoly(P, fl(2) + 0.48, C.slab, 0.4);
    for (const [p, q] of [[z, a], [a, b]] as [V2, V2][]) { // outside and inside faces of its parapet
      const w = wall(q, p, 'fWing'), v = wall(p, q, 'fWing'), out2 = new BayWall(ctx, w.n[0] * (a[0] - elbow[0]) + w.n[1] * (a[1] - elbow[1]) > 0 ? w.a : v.a, w.n[0] * (a[0] - elbow[0]) + w.n[1] * (a[1] - elbow[1]) > 0 ? w.b : v.b, 'fWing', fac), in2 = new BayWall(ctx, out2.b, out2.a, 'fWing', fac);
      out2.plain(0, out2.len, y0, y1); in2.plain(0, in2.len, fl(2) + 0.48, y1, -0.16); out2.box('paint', out2.len / 2, -0.08, y1, y1 + 0.03, out2.len, 0.2, C.cream);
    }
    for (const [p, q] of [[z, a], [a, b]] as [V2, V2][]) kit.segBox('metal', p, q, y1 + 0.12, y1 + 0.17, 0.05, C.rail);
  }

  // ---------------------------------------------------------------- outer faces: west end, south, east, north
  const end = wall(sw, ss), out = wall(ss, se), east1 = wall(se, st1), step = wall(st1, st2), east2 = wall(st2, ne), north = wall(ne, nw);
  towerFace(end, [1.95, 5.05, 8.2, 11.3], 0, 0, [], true); course(end);
  /** Outer face: rows of punched windows with white hoods between plain terracotta, white and grey panels. */
  const outer = (w: BayWall, panels: [number, number, 't' | 'w' | 'g', number][]) => {
    for (const [a, b, k, n] of panels) {
      if (k === 'g') { w.plain(a, b, 0, PAR - 0.2); w.box('concrete', (a + b) / 2, 0.06, 0, PAR - 0.4, b - a, 0.16, C.sheet); continue; }
      const o = k === 'w' ? 0.22 : 0, z = punched(0, N), st = cols(Array.from({ length: n }, (_, i) => a + ((b - a) * (i + 0.5)) / n), 1.5), g = new BayWall(ctx, w.a, w.b, k === 'w' ? 'fWing' : 'fTower', fac);
      if (o) { g.side(a, 0, o, 0, PAR - 0.2, -1); g.side(b, 0, o, 0, PAR - 0.2, 1); }
      let y = 0;
      for (const zz of z) { g.plain(a, b, y, zz.y0, o); let u = a; for (const [p, q] of st) { g.plain(u, p, zz.y0, zz.y1, o); u = q; } g.plain(u, b, zz.y0, zz.y1, o); y = zz.y1; }
      g.plain(a, b, y, PAR - 0.2, o);
      for (const [p, q] of st) for (const zz of z) { g.strip(p, q, zz, 0.2 - o, null, 0, k === 't' ? C.terraDark : null); g.slab(p - 0.15, q + 0.15, o, o + 0.45, zz.y1, zz.y1 + 0.1, k === 'w' ? C.white : C.terraDark, 'plaster'); }
    }
    cornice(w, 0, w.len, false);
  };
  outer(out, [[0, 30.9, 't', 10], [30.9, 43.2, 'g', 0], [43.2, out.len, 't', 2]]);
  outer(east1, [[0, 6.2, 'w', 1], [6.2, east1.len - 3, 't', 6], [east1.len - 3, east1.len, 'w', 0]]);
  outer(step, [[0, step.len, 'w', 0]]);
  outer(east2, [[0, east2.len, 't', 7]]);
  towerFace(north, [2.45, 5.15, 7.9, 11.0], 3, fl(3));
  north.plain(0, 1.5, 0, fl(3)); // the podium is 1.4 m narrower than the tower behind it

  // ---------------------------------------------------------------- podium: three storeys flush with the north tower's court face
  {
    const [en, p, , ee] = F.podium, y = fl(3) + 0.48, top = fl(3) + 1.12, Z = punched(0, 3);
    const pn = wall(en, p), pw = wall(p, nw), pe = wall(ee, en);
    for (const [w, S] of [[pn, cols([pn.len - 10.2, pn.len - 7.45, pn.len - 4.7, pn.len - 1.82], 1.6)], [pw, cols([2.31, 5.32])], [pe, cols([1.6, 4.6], 1.5)]] as [BayWall, [number, number][]][]) {
      w.field(0, w.len, 0, top, S, Z);
      for (const [a, b] of S) for (const z of Z) w.strip(a, b, z, 0.45, null, 0, C.terraDark);
      grooves(w, [[0, w.len]], 0, 3); course(w);
      parapetFace(ctx, w.at(w.len, -0.22), w.at(0, -0.22), y, top + 0.26, SEED);
      w.box('metal', w.len / 2, -0.1, top + 0.62, top + 0.66, w.len, 0.04, C.rail);
      for (let u = 0.3; u < w.len; u += 2.2) w.box('metal', u, -0.1, top + 0.26, top + 0.62, 0.04, 0.04, C.rail);
    }
    roofPiece(ctx, F.podium, y, SEED);
    { const q = pw.at(0.25, -0.25), g = kit.buf('metal', q[0], q[1]); g.cylinder(q[0], top + 0.26, q[1], 0.03, 0.55, 6, C.rail); kit.box('dark', q[0], top + 0.95, q[1], 0.48, 0.38, 0.16, pw.rot + 0.5, C.dark); } // floodlight on the corner
    // rough granite edging along the court's paving; palm bed and AC units under the north wall (2025 tour 15:05)
    for (const [w, a, b] of [[pw, 0, pw.len], [west, 0, Ltw]] as [BayWall, number, number][]) w.box('stone', (a + b) / 2, 0.08, 0, 0.32, b - a, 0.18, C.stone);
    const bed = [pn.at(0.3), pn.at(pn.len - 1.6), pn.at(pn.len - 1.6, 2.4), pn.at(0.3, 2.4)];
    kit.buf('paint', bed[0][0], bed[0][1]).flatPoly(bed, 0.16, C.soil);
    for (const [a, b] of [[bed[1], bed[2]], [bed[2], bed[3]], [bed[3], bed[0]]]) kit.segBox('concrete', a, b, 0, 0.24, 0.16, C.stone, 0, 0.08);
    for (const [u, o, s] of [[1.5, 1.4, 0.5], [3.6, 1.2, 0.58], [5.6, 1.6, 0.46], [7.5, 1.2, 0.55], [9.2, 1.5, 0.45]]) { const q = pn.at(u, o); kit.addTree('palm', q[0], q[1], s, false); }
    for (const u of [4.7, 6.6]) pn.box('white', u, 0.24, 0.9, 1.55, 0.85, 0.34, C.white);
  }

  // ---------------------------------------------------------------- roofs: red-brown waterproofing, set-back storey, stair head
  for (const [i, q] of ([[nw, elbow, se, st1, st2, ne], [elbow, sw, ss, se]] as V2[][]).entries()) { roofPiece(ctx, q, ROOF, SEED + i * 9); kit.buf('plaster', q[0][0], q[0][1]).flatPoly(q.map((p, k): V2 => { const a = q[(k + q.length - 1) % q.length], b = q[(k + 1) % q.length], c: V2 = [(a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1]], l = Math.hypot(c[0], c[1]) || 1; return [p[0] + (c[0] / l) * 0.01, p[1] + (c[1] / l) * 0.01]; }), ROOF + 0.02, C.roof, 0.5); }
  {
    const h = 3.1, top = ROOF + h, at = (s: number, d: number) => south.at(s, -d), q = [at(0.5, 2.3), at(17.5, 2.3), at(17.5, 12.6), at(0.5, 12.6)], f2 = { ...fac, dy: ROOF - 0.35 };
    for (let i = 0; i < 4; i++) {
      const w = new BayWall(ctx, q[i], q[(i + 1) % 4], 'fWing', f2), n = Math.round(w.len / 3.4), S = i === 3 ? [] : cols(Array.from({ length: n }, (_, k) => (w.len * (k + 0.5)) / n), 2.3), z: Zone = { y0: ROOF + 0.7, y1: ROOF + 1.92 };
      w.field(0, w.len, ROOF, top, S, [z]); for (const [a, b] of S) w.strip(a, b, z, 0.2, null);
      w.box('plaster', w.len / 2, 0.35, top, top + 1.3, w.len + 1.6, 0.9, C.terra); w.box('plaster', w.len / 2, 0.35, top + 1.3, top + 1.42, w.len + 1.7, 0.96, C.coping);
    }
    roofPiece(ctx, q, top + 1.2, SEED + 3); kit.collision.addPolygon(q, h + 1.2, 'concrete', 'f:roof', ROOF);
    // stair head: a cream box with two louvred slots
    const c = at(6.1, 6), H0 = top + 1.2, H1 = 42.4;
    kit.box('plaster', c[0], (H0 + H1) / 2, c[1], 4.9, H1 - H0, 8, south.rot, C.cream, 0.5); kit.box('plaster', c[0], H1 + 0.08, c[1], 5.2, 0.16, 8.3, south.rot, C.slab, 0.5);
    for (const [y0, y1] of [[36.9, 38.4], [38.95, 39.7]]) for (const o of [1.985, 10.015]) { const p = at(6.1, o); kit.box('dark', p[0], (y0 + y1) / 2, p[1], 3.9, y1 - y0, 0.06, south.rot, C.dark); }
    // low sheet-roofed rooms on the north wing, the white round tank behind the corner, black tanks along the south parapet
    for (const [u, l] of [[20.5, 6.4], [36.5, 4.2]]) { const p = west.at(u, -7.6); kit.box('plaster', p[0], ROOF + 1.2, p[1], l, 2.4, 7, west.rot, C.cream, 0.5); kit.box('metal', p[0], ROOF + 2.46, p[1], l + 0.6, 0.12, 7.6, west.rot, C.sheet, 0.5); kit.collision.addPolygon([west.at(u - l / 2, -4.1), west.at(u + l / 2, -4.1), west.at(u + l / 2, -11.1), west.at(u - l / 2, -11.1)], 2.5, 'concrete', 'f:roof', ROOF); }
    const t = at(-3.6, 5.6), b = kit.buf('plaster', t[0], t[1]); b.cylinder(t[0], ROOF, t[1], 1.9, 3.0, 18, C.white, false); b.cylinder(t[0], ROOF + 3.0, t[1], 1.4, 0.35, 18, C.white);
    for (const [s, d] of [[22, 11.6], [24, 11.4], [27.5, 11.8], [31, 11.6]]) { const p = at(s, d); ctx.tanks.push(new THREE.Matrix4().compose(new THREE.Vector3(p[0], ROOF + 0.1, p[1]), new THREE.Quaternion(), new THREE.Vector3(0.75, 1.5, 0.75))); }
    { // dish aerial by the inside corner, tilted up to the south-east
      const p = at(-2.4, 2.6), g = kit.buf('metal', p[0], p[1]), y = ROOF + 5.6, grey = col('#b9bbb8'), ring = (r: number, k: number, d: number) => { const a = (k / 12) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; return [p[0] + x * 0.8 + d * 0.45, y + z * 0.75 + d * 0.62, p[1] - x * 0.6 + d * 0.62] as [number, number, number]; };
      kit.box('concrete', p[0], ROOF + 1.7, p[1], 1.2, 3.4, 1.2, 0, C.cream, 0.5); g.cylinder(p[0], ROOF + 3.4, p[1], 0.07, 2.2, 6, grey);
      for (let k = 0; k < 12; k++) for (const s of [1, -1]) { const A = ring(1.5, k, 0.45), B = ring(1.5, k + 1, 0.45), v = [A, B, [p[0], y, p[1]] as const].map((q2) => g.vert(q2[0], q2[1], q2[2], -0.45 * s, 0.6 * s, -0.6 * s, 0, 0, grey)); if (s > 0) g.tri(v[0], v[1], v[2]); else g.tri(v[0], v[2], v[1]); }
    }
    for (const u of [13.4, 15.4]) { // phone masts on the north tower (2024 walk 19:49)
      const p = west.at(u, -1.6), g = kit.buf('metal', p[0], p[1]), grey = col('#b9bdc0');
      for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [0, 0.4]]) g.cylinder(p[0] + dx, ROOF, p[1] + dz, 0.04, 4.0, 5, grey);
      for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3; g.box(p[0] + Math.cos(a) * 0.55, ROOF + 3.2, p[1] + Math.sin(a) * 0.55, 0.28, 1.4, 0.12, -a, grey); }
    }
  }
  court(ctx);
}

/**
 * The way in (2026 walk 10:18): seven steps with pale treads up to a landing with a band of brown tiles, an access ramp beside
 * them down along the west wing's plinth with a double rail on the wall; under the board a pier, to its left a recess with a
 * door, bins and a table, to its right a dark door and the wide stair, which a collapsible gate closes in the game.
 */
function lobby(ctx: ShellCtx, w: BayWall, ww: BayWall, signs: SignUVs, a: number, b: number, d: number): void {
  const { kit } = ctx, B = F.f0, H = fl(0) + BEAM, m = (a + b) / 2, n = 7, LAND = 0.9, TR = 0.29, W = ww.len, e = b + 0.25, rw = 1.5, rt = 0.95, rl = 8;
  const L = { floor: col('#6c6358'), band: col('#c9bfa9'), tile: col('#6a4a3e'), riser: col('#5b5047'), wall: col('#a8905f'), door: col('#6f6e6a'), bin: col('#2f6b3a'), top: col('#d9d4c8') };
  // the ramp's open edge in the south wing's coordinates: u = 1.58 − 0.333 · out
  const edge = (o: number) => 1.58 - 0.333 * o, front = LAND + (n - 1) * TR;
  for (let i = 0; i < n; i++) {
    const o = LAND + (n - 1 - i) * TR, y1 = (B * (i + 1)) / n, u0 = i === n - 1 ? 0.02 : edge(o) - 0.14, o0 = i === n - 1 ? -d : o - TR - 0.05;
    w.box('concrete', (u0 + e) / 2, (o + o0) / 2, 0, y1 - 0.035, e - u0, o - o0, L.riser); w.box('concrete', (u0 + e) / 2, (o + o0) / 2 + 0.015, y1 - 0.035, y1, e - u0, o - o0 + 0.03, L.band);
  }
  const up = (key: 'polished' | 'concrete', u0: number, u1: number, o0: number, o1: number, y: number, c: THREE.Color) => { const q = [w.at(u0, o1), w.at(u1, o1), w.at(u1, o0), w.at(u0, o0)]; kit.buf(key, q[0][0], q[0][1]).flatPoly(q, y, c, 0.5); };
  up('polished', a, b, -d, 0.12, B + 0.004, L.floor);
  for (let u = 1.0; u < e - 0.7; u += 1.12) up('polished', u, u + 0.62, 0.3, 0.6, B + 0.006, L.tile);
  { // access ramp along the plinth, its landing at the corner
    const p = (t: number, o: number) => ww.at(W - t, o), g = kit.buf('concrete', p(4, 1)[0], p(4, 1)[1]), sl = Math.hypot(1, B / rl), t2 = rt + rl;
    const P = (t: number, o: number, y: number): P3 => { const q = p(t, o); return [q[0], y, q[1]]; };
    quad3(g, [P(rt, 0, B), P(rt, rw, B), P(t2, rw, 0.01), P(t2, 0, 0.01)], [-ww.t[0] * (B / rl) / sl, 1 / sl, -ww.t[1] * (B / rl) / sl], C.step);
    quad3(g, [P(rt, rw, 0), P(t2, rw, 0), P(t2, rw, 0.01), P(rt, rw, B)], [ww.n[0], 0, ww.n[1]], C.nosing);
    const top = [p(0, 0), p(rt, 0), p(rt, rw), w.at(edge(LAND), LAND), w.at(edge(LAND), 0)]; g.flatPoly(top, B + 0.002, L.band, 0.5);
    for (const h of [0.62, 0.76]) kit.buf('metal', p(3, 0.1)[0], p(3, 0.1)[1]).beam(P(rt + 0.1, 0.09, B - 0.01 + h - 0.2), P(rt + 5.4, 0.09, B - (B * 5.4) / rl + h - 0.2), 0.035, 0.035, C.rail);
    for (let t = 0.4; t < 5.4; t += 1.2) { const q = P(rt + t, 0.05, B - (B * t) / rl + 0.42); kit.box('metal', q[0], q[1] + 0.07, q[2], 0.03, 0.2, 0.08, ww.rot, C.rail); }
    kit.collision.addPolygon([p(0, 0), p(rt, 0), p(rt, rw), w.at(edge(LAND), LAND), w.at(e, LAND), w.at(e, 0)], B, 'concrete', 'f:landing');
    kit.collision.addRamp([p(rt, 0), p(rt, rw), p(t2, rw), p(t2, 0)], p(t2, rw / 2), p(rt, rw / 2), 0, B, 'concrete', 'f:ramp');
  }
  kit.collision.addRamp([w.at(edge(front), front), w.at(e, front), w.at(e, LAND), w.at(edge(LAND), LAND)], w.at(m, front), w.at(m, LAND), 0, B, 'concrete', 'f:steps');
  kit.collision.addPolygon([w.at(a, 0), w.at(b, 0), w.at(b, -d), w.at(a, -d)], B, 'concrete', 'f:lobby');
  const s0 = m + 1.35, g = kit.buf('plaster', w.at(m, -d)[0], w.at(m, -d)[1]);
  g.wallQuad(w.at(a, -d), w.at(s0, -d), B, H, L.wall, 0.5);
  w.side(a, 0, -d, 0, H, 1); w.side(b, 0, -d, 0, H, -1); w.plain(0, a, 0, H);
  g.flatPoly([w.at(a), w.at(b), w.at(b, -d), w.at(a, -d)], H, C.ceil, 0.4, true);
  for (const o of [-1, -2]) w.box('plaster', m, o, H - 0.02, H + 0.3, b - a, 0.25, C.ceil);
  // the pier under the board, 0.9 m deep
  w.box('plaster', m, -0.55, B, H, 0.45, 0.9, C.cream); kit.collision.addPolygon([w.at(m - 0.23, -0.1), w.at(m + 0.23, -0.1), w.at(m + 0.23, -1), w.at(m - 0.23, -1)], H, 'concrete', 'f:pier', B);
  // left: door with a dark frame, name plate, bins, a white table along the pier
  w.box('dark', a + 0.95, -d + 0.03, B, B + 2.32, 1.45, 0.06, C.dark); w.box('paint', a + 0.95, -d + 0.07, B + 0.04, B + 2.24, 1.22, 0.05, L.door); w.box('metal', a + 1.42, -d + 0.11, B + 1.0, B + 1.14, 0.03, 0.05, C.rail);
  w.box('dark', a + 2.45, -d + 0.02, B + 2.3, B + 2.48, 0.7, 0.03, C.dark);
  w.box('paint', (a + m) / 2 + 0.9, -d + 0.01, B, B + 0.12, m - a - 1.75, 0.02, L.riser);
  for (const u of [m - 1.45, m - 0.95]) { const q = w.at(u, -d + 0.34), k = kit.buf('paint', q[0], q[1]); k.cylinder(q[0], B, q[1], 0.2, 0.56, 12, L.bin, false); k.cylinder(q[0], B + 0.56, q[1], 0.215, 0.1, 12, C.dark); w.box('white', u, -d + 0.55, B + 0.2, B + 0.4, 0.2, 0.02, L.top); }
  w.box('paint', m - 0.52, -1.35, B + 0.72, B + 0.76, 0.5, 1.6, L.top); for (const u of [m - 0.73, m - 0.31]) for (const o of [-0.6, -2.1]) w.box('paint', u, o, B, B + 0.72, 0.045, 0.045, L.top);
  kit.collision.addPolygon([w.at(m - 1.7, -d + 0.6), w.at(m - 0.28, -d + 0.6), w.at(m - 0.28, -d), w.at(m - 1.7, -d)], 0.8, 'metal', 'f:bins', B); kit.collision.addPolygon([w.at(m - 0.77, -0.55), w.at(m - 0.27, -0.55), w.at(m - 0.27, -d), w.at(m - 0.77, -d)], 0.76, 'wood', 'f:table', B);
  // right: a dark leaf, then the stair straight up into the dark behind a collapsible gate
  w.box('dark', m + 0.72, -d + 0.04, B, H - 0.4, 0.95, 0.06, C.dark);
  const nS = 13, r = 0.158, tr = 0.28, back = -d - nS * tr - 0.2, sm = (s0 + b) / 2, sw = b - s0, c = w.at(sm, -d - 2), q = kit.buf('plaster', c[0], c[1]), dim = L.wall.clone().multiplyScalar(0.5);
  for (let i = 0; i < nS; i++) { const o = -d - i * tr; w.box('concrete', sm, o - tr / 2, B, B + (i + 1) * r - 0.03, sw, tr, C.well); w.box('concrete', sm, o - tr / 2 + 0.012, B + (i + 1) * r - 0.03, B + (i + 1) * r, sw, tr + 0.024, C.flight); }
  q.wallQuad(w.at(s0, -d), w.at(s0, back), B, H + 1.6, dim, 0.5); q.wallQuad(w.at(b, back), w.at(b, -d), B, H + 1.6, dim, 0.5); q.wallQuad(w.at(s0, back), w.at(b, back), B, H + 1.6, C.well, 0.5);
  q.wallQuad(w.at(b, -d - 0.02), w.at(s0, -d - 0.02), H, H + 1.6, C.well, 0.5); q.flatPoly([w.at(s0, -d), w.at(b, -d), w.at(b, back), w.at(s0, back)], H + 1.6, C.well, 0.5, true);
  const bar = kit.buf('metal', c[0], c[1]), V = (u: number, y: number): P3 => { const v = w.at(u, -d + 0.05); return [v[0], y, v[1]]; }, gt = B + 2.45;
  bar.beam(V(s0 + 0.12, B + 0.02), V(s0 + 0.12, H - 0.46), 0.035, 0.05, C.flight); // hand rail post of the stair
  { const h0 = w.at(s0 + 0.12, -d - 0.1), h1 = w.at(s0 + 0.12, back + 0.3); bar.beam([h0[0], B + 0.95, h0[1]], [h1[0], B + 0.95 + (nS - 1) * r, h1[1]], 0.05, 0.05, C.flight); }
  const iron = col('#4c4a46'), nb = 15, gp = sw / nb;
  for (let k = 0; k <= nb; k++) bar.beam(V(s0 + k * gp, B + 0.02), V(s0 + k * gp, gt), 0.018, 0.022, iron);
  for (const y of [B + 0.15, B + 0.85, B + 1.55]) for (let k = 0; k < nb; k++) { bar.beam(V(s0 + k * gp, y), V(s0 + (k + 1) * gp, y + 0.6), 0.012, 0.01, iron); bar.beam(V(s0 + k * gp, y + 0.6), V(s0 + (k + 1) * gp, y), 0.012, 0.01, iron); }
  w.box('metal', sm, -d + 0.05, gt, gt + 0.05, sw, 0.05, iron); w.box('plaster', sm, -d + 0.02, gt + 0.05, H, sw, 0.1, C.back); w.box('metal', sm, -d + 0.09, B + 1.05, B + 1.13, 0.07, 0.03, col('#b08d3c'));
  { const v = w.at(b - 0.45, -d + 0.55); FURNITURE.push({ name: 'chair', x: v[0], y: B, z: v[1], yaw: Math.atan2(-w.t[0], -w.t[1]), pitch: 0, roll: 0, shadow: true }); } // the guard's chair, its back to the column
  // a tube on the ceiling of either half, lit at night
  for (const u of [(a + m) / 2 - 0.1, (m + b) / 2 + 0.1]) { w.box('metal', u, -1.5, H - 0.075, H - 0.02, 1.26, 0.09, C.white); w.box('emissive', u, -1.5, H - 0.105, H - 0.075, 1.2, 0.045, col('#f4f6ff')); const q = w.at(u, -1.3); kit.lampPoints.push(new THREE.Vector3(q[0], H - 0.3, q[1])); }
  { const v = w.at(m, 0.05); kit.signQuad(signs.west.fblock, v[0], H + 0.22, v[1], 1.2, 0.56, w.n[0], w.n[1], true); }
  for (const [v, u, y] of [[w, 2.0, H + 0.95], [ww, W - 0.45, H + 0.75]] as [BayWall, number, number][]) { v.box('metal', u, 0.06, y + 0.06, y + 0.12, 0.04, 0.14, C.rail); v.box('white', u, 0.2, y - 0.02, y + 0.07, 0.09, 0.24, C.white); } // cameras
  for (const [y, h] of [[1.95, 0.5], [2.6, 0.42], [3.15, 0.42]]) { w.box('dark', b + 0.5, 0.02, y, y + h, 0.36, 0.05, C.dark); w.box('white', b + 0.5, 0.047, y + 0.045, y + h - 0.045, 0.27, 0.006, col('#8f8b80')); for (let k = 0; k < 4; k++) w.box('dark', b + 0.48 + (k % 2) * 0.02, 0.051, y + h - 0.1 - k * 0.06, y + h - 0.085 - k * 0.06, 0.2 - (k % 3) * 0.04, 0.004, C.pane); } // framed notices on the first column
}

/** White parapet over the lower yard (painted since 2025), on along the ramp at its south end, with old boards leaning on it (2024 walk 19:18). */
function court(ctx: ShellCtx): void {
  const { kit } = ctx, P = F_COURT.parapet, R = [P[P.length - 1], ...F_COURT.ramp], paint = col('#e6e3da'), cope = col('#d2cdc2');
  const run = (Q: V2[], h: number) => {
    for (let i = 1; i < Q.length; i++) {
      const a = Q[i - 1], b = Q[i];
      kit.segBox('white', a, b, 0, h, 0.24, paint, 0, 0.1, 0.5); kit.segBox('white', a, b, h, h + 0.07, 0.32, cope, 0, 0.14, 0.5);
      kit.collision.addSegment(a, b, 0.28, h + 0.07, 'concrete', 'wall');
    }
  };
  run(P, 1.0); run(R, 0.85);
  { // expansion joints of the concrete along the wings, every 4.2 m square to the wall, and its edge against the pavers
    const [, , nw, el, sw, s1, mid] = F_COURT.slab, n0 = F_COURT.slab[0], jc = col('#4a453f'), g = kit.buf('concrete', el[0] - 6, el[1] - 12);
    const strip = (p: V2, q: V2, wd: number) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / L) * wd, nz = ((q[0] - p[0]) / L) * wd; g.flatPoly([[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]], 0.075, jc, 0.5); };
    for (const [p, q, side] of [[nw, el, 1], [el, sw, 1]] as [V2, V2, number][]) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / L, dz = (q[1] - p[1]) / L;
      for (let u = p === nw ? 1.2 : 5.4; u < L - (p === nw ? 4.4 : 1); u += 4.2) { const a: V2 = [p[0] + dx * u, p[1] + dz * u]; strip(a, [a[0] - dz * 5.95 * side, a[1] + dx * 5.95 * side], 0.018); }
    }
    strip(n0, mid, 0.02); strip(mid, s1, 0.02); strip(el, mid, 0.018);
  }
  const [a, b] = P, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], rot = Math.atan2(-t[1], t[0]);
  for (const [s, w, h, c] of [[21.2, 1.5, 0.95, '#9a7c4e'], [19.6, 1.3, 1.05, '#b9a888'], [17.7, 1.7, 0.9, '#c8bca4']] as [number, number, number, string][]) kit.box('wood', a[0] + t[0] * s - t[1] * -0.3, h / 2 + 0.05, a[1] + t[1] * s + t[0] * -0.3, w, h, 0.05, rot, col(c), 0.5);
}
