import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { col } from './kit';
import { F_BLOCK, type V2 } from './layout';
import type { SignUVs } from './signs';

/**
 * Outside of F-Block (Panini Block), from the campus tour (April 2025 or older, 15:11–15:37, seen from the Law terrace stair) and the March 2024
 * walk (19:10–19:58, seen from the hostel side); outline from OSM way 199315793, window rhythm of the east face from the
 * satellite photo. Eight storeys of 3.5 m round a paved court: two cream wings of open corridors (solid parapets, square
 * columns, doors behind) that meet at the inside corner, a terracotta tower at each outer end whose windows sit in tall
 * recesses with beige panels between them, a three-storey terracotta podium in front of the north tower, terracotta and
 * white outer faces with hooded window columns, a set-back top storey with a stair head at the corner.
 */
const F = F_BLOCK, FH = F.fh, TOP = F.floors * FH, PAR = TOP + 1.15, SEED = 512;
const C = {
  terra: col('#955b49'), terraDark: col('#72443a'), coping: col('#d9c7a4'), panel: col('#d3bf9c'), cream: col('#dcc8a8'), rail: col('#2b2826'),
  white: col('#e9e4d8'), wood: col('#4a2c1d'), dark: col('#1d1b1a'), slab: col('#c9b896'), soffit: col('#b8a684'),
};

export function buildFBlock(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, [nw, elbow, sw, ss, se, ne] = F.outline, fac = { floorH: FH, top: PAR + 5, seed: SEED };
  const wall = (a: V2, b: V2, style: 'fTower' | 'fWing' = 'fTower') => new BayWall(ctx, a, b, style, fac);
  const punched = (f0: number, f1: number, sill = 1.05, head = 2.25): Zone[] => Array.from({ length: f1 - f0 }, (_, i) => ({ y0: (f0 + i) * FH + sill, y1: (f0 + i) * FH + head }));

  /**
   * Terracotta face: small punched windows on the lower three floors, then window columns set back in one tall recess
   * from the 3rd to the 6th floor (window, projecting hood, beige panel, …), small windows again under the roof.
   */
  const towerFace = (w: BayWall, strips: [number, number][], lower: boolean, u0 = 0, u1 = w.len) => {
    const tall: Zone = { y0: 3 * FH + 0.95, y1: 6 * FH + 2.75 }, lowZ = lower ? punched(0, 3) : [], topZ = punched(7, 8, 1.15, 2.1);
    w.field(u0, u1, 0, PAR, strips, [...lowZ, tall, ...topZ]);
    for (const [a, b] of strips) {
      for (const z of [...lowZ, ...topZ]) w.strip(a, b, z, 0.32, null);
      w.strip(a, b, tall, 0.42, null);
      for (let f = 3; f < 7; f++) {
        const head = f * FH + 2.0; // the hood covers the top of the shader's window
        w.slab(a - 0.12, b + 0.12, -0.42, 0.08, head, head + 0.14, C.terraDark, 'plaster');
        if (f < 6) { // beige panel up to the next sill
          const p = w.at(a, -0.3), q = w.at(b, -0.3), y0 = head + 0.14, y1 = (f + 1) * FH + 0.86;
          kit.buf('plaster', p[0], p[1]).wallQuad(p, q, y0, y1, C.panel, 0.5);
          w.slab(a - 0.12, b + 0.12, -0.42, 0.06, y1, y1 + 0.13, C.terraDark, 'plaster');
        } else w.slab(a - 0.12, b + 0.12, -0.42, 0.06, head + 0.42, head + 0.54, C.terraDark, 'plaster');
      }
    }
    grooves(w, u0, u1);
  };
  /** Pairs of thin joint lines that run round the terracotta walls above the windows. */
  const grooves = (w: BayWall, u0: number, u1: number, floors = F.floors) => {
    const p = w.at(u0, 0.006), q = w.at(u1, 0.006), g = kit.buf('plaster', p[0], p[1]);
    for (let f = 0; f < floors; f++) if (f < 3 || f === 7) for (const y of [2.55, 2.75]) g.wallQuad(p, q, f * FH + y, f * FH + y + 0.03, C.terraDark, 0.5);
  };
  /** Pale string course and roof coping (terracotta fascia, thin cream coping). */
  const course = (w: BayWall, y: number, u0 = 0, u1 = w.len) => w.box('plaster', (u0 + u1) / 2, 0.02, y, y + 0.22, u1 - u0 + 0.1, 0.16, C.coping);
  const cornice = (w: BayWall, u0 = 0, u1 = w.len) => {
    w.box('plaster', (u0 + u1) / 2, 0.06, TOP + 0.55, PAR, u1 - u0 + 0.2, 0.24, C.terra);
    w.box('plaster', (u0 + u1) / 2, 0.04, PAR, PAR + 0.1, u1 - u0 + 0.3, 0.42, C.coping);
  };
  const row = (n: number, u0: number, u1: number, w: number): [number, number][] => Array.from({ length: n }, (_, k) => { const c = u0 + ((u1 - u0) * (k + 0.5)) / n; return [c - w / 2, c + w / 2] as [number, number]; });

  /**
   * Open-corridor wing between u0 and u1: parapet bands and columns on the wall line, corridor slabs, a back wall 2.3 m in
   * with doors and windows, a pipe rail over every parapet. `cols` = column positions (the ends included).
   */
  const corridors = (w: BayWall, cols: number[], stairBay: number) => {
    const D = 2.3, cw = 0.55, u0 = cols[0], u1 = cols[cols.length - 1], um = (u0 + u1) / 2;
    // parapet + edge-beam band of every storey as one quad each; columns fill the openings between them
    w.plain(u0, u1, 0, 1.05);
    for (let f = 0; f < F.floors; f++) {
      const a = f * FH + (f ? 1.2 : 1.05), b = (f + 1) * FH - 0.55;
      cols.forEach((c, i) => { const p = i === 0 ? c : c - cw / 2, q = i === cols.length - 1 ? c : c + cw / 2; w.plain(p, q, a, b); if (i < cols.length - 1) w.side(q, 0, -0.45, a, b, 1); if (i > 0) w.side(p, 0, -0.45, a, b, -1); });
      w.plain(u0, u1, b, f === F.floors - 1 ? TOP + 0.55 : b + 1.75);
      // top of the parapet, underside of the beam, corridor floor and ceiling
      w.slab(u0, u1, -0.16, -0.001, a - 0.02, a, C.cream, 'plaster');
      w.flat(u0, u1, -0.3, 0, b, false);
      const q = [w.at(u0, -0.3), w.at(u1, -0.3), w.at(u1, -D), w.at(u0, -D)];
      kit.buf('plaster', q[0][0], q[0][1]).flatPoly(q, (f + 1) * FH - 0.18, C.soffit, 0.4, true);
      if (f) kit.buf('concrete', q[0][0], q[0][1]).flatPoly(q, f * FH, C.slab, 0.4);
      w.box('metal', um, -0.1, a + 0.12, a + 0.17, u1 - u0, 0.05, C.rail);
      // doors in the back wall, one or two a bay; the stair bay stays a dark opening
      for (let i = 0; i + 1 < cols.length; i++) {
        if (i === stairBay) continue;
        const L = cols[i + 1] - cols[i], n = L > 7 ? 2 : 1;
        for (let k = 0; k < n; k++) { const u = cols[i] + (L * (k + 0.5)) / n + ((f * 7 + i * 3 + k) % 3 - 1) * 0.5; w.box('wood', u, -D + 0.04, f * FH, f * FH + 2.15, 1.05, 0.08, (f + k + i) % 4 ? C.wood : C.dark); }
      }
    }
    const back = new BayWall(ctx, w.at(u0, -D), w.at(u1, -D), 'fWing', fac), W = 3.1;
    const n = Math.floor(back.len / W), m = (back.len - n * W) / 2, wins: [number, number][] = [];
    for (let k = 0; k < n; k++) if (k % 2 === 0) wins.push([m + k * W + 0.6, m + k * W + 2.4]);
    back.field(0, back.len, 0, TOP, wins, punched(0, F.floors, 1.05, 2.25));
    for (const [a, b] of wins) for (const z of punched(0, F.floors, 1.05, 2.25)) back.strip(a, b, z, 0.06, null);
    // stair bay: dark well with the flights showing behind the parapets
    const s0 = cols[stairBay] + 0.35, s1 = cols[stairBay + 1] - 0.35, sm = (s0 + s1) / 2, p = w.at(sm, -D + 0.1), g = kit.buf('concrete', p[0], p[1]);
    w.box('dark', sm, -D + 0.05, 0, TOP, s1 - s0, 0.08, C.dark);
    for (let f = 0; f < F.floors - 1; f++) { const a = w.at(f % 2 ? s0 : s1, -D + 0.5), b = w.at(f % 2 ? s1 : s0, -D + 0.5); g.beam([a[0], f * FH + 0.1, a[1]], [b[0], (f + 1) * FH - 0.1, b[1]], 0.7, 0.28, C.slab); }
  };

  // ---------------------------------------------------------------- court side
  const west = wall(nw, elbow, 'fWing'), south = wall(elbow, sw, 'fWing'), Ltw = F.towerL, Lse = south.len - F.towerS;
  const tw = wall(nw, west.at(Ltw)), ts = wall(south.at(Lse), sw);
  corridors(west, [Ltw, Ltw + 9.6, Ltw + 19.8, west.len - 2.9, west.len], 1);
  corridors(south, [0, 1.2, 8.7, 16.8, Lse], 1);
  for (const [w, a, b] of [[west, Ltw, west.len], [south, 0, Lse]] as [BayWall, number, number][]) cornice(w, a, b);
  // projecting landing in front of the stair bay at the inside corner (2nd floor, on one column)
  {
    const y = 2 * FH, a = 1.2, b = 8.7, o = 1.5;
    south.box('concrete', (a + b) / 2, o / 2, y - 0.5, y, b - a, o, C.slab);
    south.box('plaster', (a + b) / 2, o - 0.08, y - 0.55, y + 1.2, b - a, 0.16, C.cream);
    for (const u of [a + 0.08, b - 0.08]) south.box('plaster', u, o / 2, y - 0.55, y + 1.2, 0.16, o, C.cream);
    south.box('plaster', b - 0.3, o - 0.35, 0, y - 0.5, 0.5, 0.5, C.cream);
    const c = south.at(b - 0.3, o - 0.35); kit.collision.addCircle(c[0], c[1], 0.36, y, 'concrete', 'column');
  }
  towerFace(tw, row(5, 0.5, Ltw - 0.3, 1.7), false); cornice(tw);
  towerFace(ts, row(4, 0.6, F.towerS - 0.4, 1.55), true); cornice(ts); course(ts, 3 * FH - 0.1);

  // ---------------------------------------------------------------- outer faces: west end, south, east, north
  const end = wall(sw, ss), out = wall(ss, se), east = wall(se, ne), north = wall(ne, nw);
  towerFace(end, row(5, 0.8, end.len - 0.8, 1.5), true); cornice(end); course(end, 3 * FH - 0.1);
  /** Outer face: window columns with white hoods between plain terracotta / white panels. */
  const outer = (w: BayWall, panels: [number, number, 't' | 'w', number][]) => {
    for (const [a, b, k, n] of panels) {
      const o = k === 'w' ? 0.22 : 0, z = punched(0, F.floors, 1.05, 2.25), st = n ? row(n, a, b, 1.5) : [], style = k === 'w' ? 'fWing' as const : 'fTower' as const;
      const g = new BayWall(ctx, w.a, w.b, style, fac);
      if (o) { g.side(a, 0, o, 0, PAR, -1); g.side(b, 0, o, 0, PAR, 1); }
      // window columns are cut storey by storey; the hood is a white slab with two cheeks standing proud of the wall
      let y = 0;
      for (const zz of z) { g.plain(a, b, y, zz.y0, o); let u = a; for (const [p, q] of st) { g.plain(u, p, zz.y0, zz.y1, o); u = q; } g.plain(u, b, zz.y0, zz.y1, o); y = zz.y1; }
      g.plain(a, b, y, PAR, o);
      for (const [p, q] of st) for (const zz of z) {
        g.strip(p, q, zz, 0.2 - o, null);
        g.slab(p - 0.15, q + 0.15, o, o + 0.45, zz.y1, zz.y1 + 0.1, C.white, 'plaster');
      }
    }
    cornice(w);
  };
  outer(out, [[0, 9.5, 't', 2], [9.5, 13, 'w', 0], [13, 30, 't', 4], [30, 36.5, 'w', 1], [36.5, 43, 't', 1], [43, out.len, 'w', 1]]);
  outer(east, [[0, 8.2, 'w', 1], [8.2, 23.8, 't', 5], [23.8, 29.6, 'w', 0], [29.6, 34.4, 't', 1], [34.4, east.len, 't', 5]]);
  east.box('dark', 26.6, 0.225, 0.4, TOP, 0.5, 0.02, C.dark);
  towerFace(north, row(4, 0.9, north.len - 0.5, 1.95), false); cornice(north);

  // ---------------------------------------------------------------- podium in front of the north tower
  {
    const q = F.podium, y = 3 * FH, pd = q.map((_, i) => wall(q[i], q[(i + 1) % q.length]));
    const P = punched(0, 3, 1.05, 2.25), lists: [number, number][][] = [[[2.2, 3.7], [5.6, 7.1], [9.1, 11.4], [13.2, 15.5]], row(7, 0.5, pd[1].len - 0.5, 1.5), [], [], [], row(2, 0.6, pd[5].len - 0.6, 1.5)];
    pd.forEach((w, i) => {
      if (i === 3 || i === 4) return; // against the tower
      if (i === 2) { w.plain(0, w.len, 0, y + 0.55); return; }
      w.field(0, w.len, 0, y + 0.55, lists[i], P);
      for (const [a, b] of lists[i]) for (const z of P) w.strip(a, b, z, 0.4, null);
      course(w, y + 0.55); grooves(w, 0, w.len, 3);
      parapetFace(ctx, w.at(w.len, -0.22), w.at(0, -0.22), y, y + 0.6, SEED);
      w.box('metal', w.len / 2, -0.1, y + 1.05, y + 1.09, w.len, 0.04, C.rail);
      for (let u = 0.4; u < w.len; u += 2.4) w.box('metal', u, -0.1, y + 0.7, y + 1.05, 0.04, 0.04, C.rail);
    });
    roofPiece(ctx, q, y, SEED);
  }

  // ---------------------------------------------------------------- roofs
  roofPiece(ctx, [nw, elbow, se, ne], TOP, SEED); roofPiece(ctx, [elbow, sw, ss, se], TOP, SEED + 9);
  const inner = (w: BayWall) => parapetFace(ctx, w.at(w.len, -0.2), w.at(0, -0.2), TOP, PAR, SEED);
  for (const w of [new BayWall(ctx, nw, elbow, 'fWing', fac), new BayWall(ctx, elbow, sw, 'fWing', fac), end, out, east, north]) inner(w);
  // set-back top storey along both wings, terracotta eaves; stair head and the white water tank near the corner
  const setBack = (w: BayWall, a: number, b: number, d0: number, d1: number, h: number, k = 5) => {
    const q = [w.at(a, -d0), w.at(b, -d0), w.at(b, -d1), w.at(a, -d1)];
    for (let i = 0; i < 4; i++) {
      const s = new BayWall(ctx, q[i], q[(i + 1) % 4], 'fWing', fac), st = i % 2 === 0 ? row(Math.max(1, Math.round(s.len / k)), 0.4, s.len - 0.4, 1.8) : [];
      const z: Zone = { y0: TOP + 1.05, y1: TOP + 2.25 };
      s.field(0, s.len, TOP, TOP + h, st, [z]);
      for (const [p, r] of st) s.strip(p, r, z, 0.15, null);
      s.box('plaster', s.len / 2, 0.2, TOP + h, TOP + h + 0.5, s.len + 0.8, 0.8, C.terra);
    }
    roofPiece(ctx, q, TOP + h + 0.42, SEED + 3);
    kit.collision.addPolygon(q, h, 'concrete', 'f:roof', TOP);
  };
  setBack(west, Ltw + 3, west.len - 5, 2.4, 11, 3);
  setBack(south, 7, 19.5, 2.4, 10, 3);
  { // stair head: two louvred stages
    const at = (u: number, d: number) => south.at(u, -d), q = at(3.2, 7);
    kit.box('plaster', q[0], TOP + 3.6, q[1], 6.4, 7.2, 5.4, south.rot, C.cream, 0.5);
    kit.box('plaster', q[0], TOP + 7.35, q[1], 7.0, 0.3, 6.0, south.rot, C.slab, 0.5);
    for (const y of [2.4, 4.6, 5.6]) for (const sg of [1, -1]) { const p = [q[0] + south.n[0] * 2.71 * sg, q[1] + south.n[1] * 2.71 * sg] as V2; kit.box('dark', p[0], TOP + y, p[1], 4.4, 0.5, 0.04, south.rot, C.dark); }
    kit.collision.addPolygon([at(0, 4.3), at(6.4, 4.3), at(6.4, 9.7), at(0, 9.7)], 7.4, 'concrete', 'f:roof', TOP);
    const t = at(-4, 11), b = kit.buf('plaster', t[0], t[1]);
    b.cylinder(t[0], TOP, t[1], 2.0, 2.6, 18, C.white, false); b.cylinder(t[0], TOP + 2.6, t[1], 1.5, 0.35, 18, C.white);
    for (const [u, d] of [[8, 13], [10, 13], [21, 12]]) { const s = at(u, d); ctx.tanks.push(new THREE.Matrix4().compose(new THREE.Vector3(s[0], TOP + 0.3, s[1]), new THREE.Quaternion(), new THREE.Vector3(0.75, 1.5, 0.75))); }
  }
  // two phone masts on the south tower and a dish by the stair head (2024 walk, tour)
  for (const u of [ts.len - 2.6, ts.len - 4.9]) {
    const p = ts.at(u, -4), g = kit.buf('metal', p[0], p[1]), grey = col('#b9bdc0');
    for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [0, 0.4]]) g.cylinder(p[0] + dx, TOP, p[1] + dz, 0.04, 4.2, 5, grey);
    for (let k = 0; k < 3; k++) { const a = (k * Math.PI * 2) / 3; g.box(p[0] + Math.cos(a) * 0.55, TOP + 3.6, p[1] + Math.sin(a) * 0.55, 0.28, 1.6, 0.12, -a, grey); }
  }

  // small blue board over the way in under the landing (2024 walk 19:16)
  { const q = south.at(4.9, 1.54); kit.signQuad(signs.west.fblock, q[0], 2 * FH + 0.3, q[1], 1.9, 0.6, south.n[0], south.n[1], true); }
  // collapsible steel gates across the ground-floor stair openings (closed), a door mat of granite in front
  for (const [w, a, b] of [[south, 1.5, 8.4], [west, Ltw + 9.9, Ltw + 19.5]] as [BayWall, number, number][]) {
    const g = kit.buf('metal', w.at(a)[0], w.at(a)[1]), n = Math.round((b - a) / 0.34);
    for (let k = 0; k < n; k++) for (const s of [0, 1]) { const p = w.at(a + ((b - a) * (k + s)) / n, -0.2), q = w.at(a + ((b - a) * (k + 1 - s)) / n, -0.2); g.beam([p[0], 1.05, p[1]], [q[0], FH - 0.55, q[1]], 0.025, 0.025, C.rail); }
  }
}
