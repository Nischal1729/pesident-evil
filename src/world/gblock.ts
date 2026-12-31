import * as THREE from 'three';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { GeoBuffer } from './buildings';
import { col } from './kit';
import { G_BLOCK, gbPt, type V2 } from './layout';
import type { SignUVs } from './signs';

/**
 * Outside of G-Block, from the 2021 walk (mrdbe_cWKYL 8:40–9:02) and the newest aerial tile; see reference/G_NOTES.md.
 * Terracotta render over a grey granite plinth. Windows sit in tall recesses with cream panels between them and a
 * terracotta band over each head. In the middle of the east face the entrance: three dark granite steps into a recess
 * under a blue-grey slab, curtain glazing above it, and a narrower glazed bay on each side with boxed-out red louvres.
 */
const G = G_BLOCK, B = G.base, FH = G.fh, TOP = B + 5 * FH, PAR = G.top, R = 0.34; // R = depth of the window recesses
const C = {
  terra: col('#90524a'), cream: col('#cdbfa6'), granite: col('#7f8683'), blue: col('#8fa5c4'), ochre: col('#d99a34'), louvre: col('#8c3b46'),
  louvreD: col('#5e2730'), coping: col('#d3b6a4'), white: col('#e6e0d2'), lobby: new THREE.Color(1.7, 1.68, 1.6), step: col('#4a2f30'), nosing: col('#a7a6a4'), dark: col('#1d1f21'), sheet: col('#8d9aa5'), steel: col('#6c7276'),
};

export function buildGBlock(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, fac = { floorH: FH, top: PAR + 5, seed: 640, y0: B };
  const wall = (a: V2, b: V2) => new BayWall(ctx, a, b, 'gTower', fac);
  const north = wall(G.ne, G.nw), west = wall(G.nw, G.sw), south = wall(G.sw, G.se), east = wall(G.se, G.ne), L = east.len;
  const zone: Zone[] = [{ y0: B, y1: TOP - 0.2 }];

  // ---------------------------------------------------------------- terracotta walls with window columns
  /** One window column: the recess, cream panels between the windows, a terracotta band over each head. */
  const column = (w: BayWall, a: number, b: number): void => {
    w.strip(a, b, zone[0], R, null);
    for (let f = 0; f < 5; f++) {
      const y = B + f * FH, head = y + 2.27, next = f < 4 ? y + FH + 1.05 : zone[0].y1;
      if (f === 0) w.slab(a, b, -R, -R + 0.04, y, y + 1.05, C.cream, 'plaster');
      w.slab(a, b, -R, 0, head, head + 0.22, C.terra, 'plaster');
      w.slab(a, b, -R, -R + 0.04, head + 0.22, next, C.cream, 'plaster');
    }
  };
  const plinth = (w: BayWall, a: number, b: number): void => {
    w.box('granite', (a + b) / 2, 0.02, 0, B - 0.04, b - a + 0.1, 0.16, C.granite);
    w.box('granite', (a + b) / 2, 0.03, B - 0.04, B, b - a + 0.12, 0.2, C.nosing);
  };
  const face = (w: BayWall, cols: [number, number][], u0 = 0, u1 = w.len): void => {
    w.field(u0, u1, 0, PAR, cols, zone);
    for (const [a, b] of cols) column(w, a, b);
    plinth(w, u0, u1);
  };
  // north and south: two pairs of columns; west (not on any picture): the same rhythm repeated
  const ns = (len: number): [number, number][] => [[2, 4], [5.65, 7.65], [len - 7.65, len - 5.65], [len - 4, len - 2]];
  face(north, ns(north.len)); face(south, ns(south.len));
  face(west, [2.2, 5.9, 11.2, 14.9, L - 16.9, L - 13.2, L - 7.9, L - 4.2].map((u) => [u, u + 2]));
  const e1: [number, number][] = [[2.15, 3.65], [4.95, 6.45]], GB: [number, number] = [8.75, 11.45], EN: [number, number] = [12.55, 18.45];
  // (u runs north from the south-east corner; the face is symmetric about its middle)
  const mir = (r: [number, number]): [number, number] => [L - r[1], L - r[0]];
  face(east, e1, 0, GB[0]); face(east, e1.map(mir).reverse(), L - GB[0], L);
  for (const [a, b] of [[GB[1], EN[0]], [L - EN[0], L - GB[1]]]) { east.plain(a, b, 0, PAR); plinth(east, a, b); }
  const TB = B + 5 * FH - 0.6; // top of the glazing
  for (const [a, b] of [GB, mir(GB), EN]) { east.plain(a, b, TB, PAR); east.flat(a, b, 0, -0.3, TB, false); }

  // ---------------------------------------------------------------- glazed bays beside the entrance
  const f = 0.09;
  const bar = (u: number, y0: number, y1: number, w = f, out = -0.04, c = C.blue): void => east.box('paint', u, out, y0, y1, w, 0.12, c);
  const rail = (a: number, b: number, y: number, h = f, out = -0.04, c = C.blue): void => east.box('paint', (a + b) / 2, out, y - h / 2, y + h / 2, b - a, 0.12, c);
  /** Projecting box: ochre sides, blue-grey rim, ribbed red front. */
  const louvreBox = (a: number, b: number, y0: number, y1: number): void => {
    const u = (a + b) / 2, w = b - a, D = 0.62;
    east.box('paint', u, D / 2 - 0.05, y0, y1, w, D, C.ochre);
    for (const y of [y0, y1 - 0.08]) east.box('paint', u, D, y, y + 0.08, w + 0.04, 0.08, C.blue);
    for (const x of [a, b]) east.box('paint', x, D, y0, y1, 0.08, 0.08, C.blue);
    const n = Math.round(w / 0.1), g = kit.buf('metal', east.at(u, D)[0], east.at(u, D)[1]);
    for (let k = 0; k < n; k++) { const x = a + 0.05 + ((w - 0.1) * k) / n, s = (w - 0.1) / n; g.wallQuad(east.at(x, D - 0.01), east.at(x + s * 0.55, D + 0.03), y0 + 0.08, y1 - 0.08, C.louvre, 1, true); g.wallQuad(east.at(x + s * 0.55, D + 0.03), east.at(x + s, D - 0.01), y0 + 0.08, y1 - 0.08, C.louvreD, 1, true); }
  };
  const glass = (a: number, b: number, y0: number, y1: number, out = -0.1): void => east.box('glass', (a + b) / 2, out, y0, y1, b - a, 0.04, col('#4a5557'));
  for (const [k, [a, b]] of [mir(GB), GB].entries()) {
    const m = (a + b) / 2, w = b - a, n0 = a + w * 0.27, n1 = b - w * 0.27;
    glass(a, b, B, TB); plinth(east, a, b);
    east.side(a, 0, -0.12, B, TB, 1); east.side(b, 0, -0.12, B, TB, -1);
    for (const u of [a + 0.05, b - 0.05]) bar(u, B, TB, 0.12);
    rail(a, b, B + 0.05); rail(a, b, 4.15, 0.12);
    for (const u of [n0, n1]) bar(u, B, 4.15);
    rail(n0, n1, 3.1);
    // the ochre sash with the block's name in it
    rail(n0 - 0.06, n1 + 0.06, 1.62, 0.1, 0.03, C.ochre); rail(n0 - 0.06, n1 + 0.06, 2.72, 0.1, 0.03, C.ochre);
    for (const u of [n0, n1]) bar(u, 1.57, 2.77, 0.1, 0.03, C.ochre);
    if (k === 0) { const q = east.at(m, 0.0); kit.signQuad(signs.west.gblock, q[0], 2.17, q[1], 1.0, 0.73, east.n[0], east.n[1], false); }
    // above: two lights side by side, the boxes stepping up from one to the other
    bar(m, 4.15, TB);
    for (let y = 5.25, i = 0; y < TB - 0.5; y += 1.2, i++) rail(i % 3 === 1 ? m : a, i % 3 === 2 ? m : b, y);
    for (let i = 0; i < 4; i++) {
      const y = 5.5 + i * 3.3, s = i % 2 === 0;
      const near: [number, number] = k ? [m, b - 0.02] : [a + 0.02, m], far: [number, number] = k ? [a + 0.02, m] : [m, b - 0.02]; // near the entrance first
      louvreBox(...near, y, y + 1.25);
      if (y + 2.5 < TB) louvreBox(...far, y + 1.05, y + 2.3);
      if (s && y + 3 < TB) east.box('paint', m, 0.0, y + 2.4, y + 2.95, w - 0.2, 0.08, C.ochre);
    }
  }

  // ---------------------------------------------------------------- entrance bay
  {
    const [a, b] = EN, m = (a + b) / 2, D = 1.5, H = 3.75;
    // recess: cream cheeks and soffit, terracotta reveals, terrazzo landing, glass front with the lobby behind it
    for (const [u, s] of [[a, 1], [b, -1]] as [number, 1 | -1][]) {
      east.side(u, 0, -0.35, 0, H, s);
      const p = kit.buf('plaster', east.at(u)[0], east.at(u)[1]), q0 = east.at(u, -0.35), q1 = east.at(u, -D - 2.6);
      if (s > 0) p.wallQuad(q0, q1, 0, H, C.lobby, 0.5); else p.wallQuad(q1, q0, 0, H, C.lobby, 0.5);
    }
    east.box('plaster', m, -(D + 2.6) / 2, H, H + 0.1, b - a, D + 2.7, C.lobby);
    // steps: dark maroon granite risers, pale nosings
    for (let i = 0; i < 3; i++) {
      const y0 = (B * i) / 3, y1 = (B * (i + 1)) / 3, o = 0.08 - i * 0.36, back = i === 2 ? D + 2.6 : 1.4;
      east.box('polished', m, (o - back) / 2, y0, y1 - 0.035, b - a - 0.02, o + back, C.step);
      east.box('polished', m, (o + 0.02 - back) / 2, y1 - 0.035, y1, b - a - 0.02, o + back + 0.02, C.nosing);
    }
    const s0 = L - b, s1 = L - a; // back to gbPt's frame (s from the north-east corner)
    kit.collision.addRamp([gbPt(s0, 0.1), gbPt(s1, 0.1), gbPt(s1, -0.64), gbPt(s0, -0.64)], gbPt((s0 + s1) / 2, 0.1), gbPt((s0 + s1) / 2, -0.64), 0, B, 'concrete', 'g:steps');
    kit.collision.addPolygon([gbPt(s0, -0.64), gbPt(s1, -0.64), gbPt(s1, -1.62), gbPt(s0, -1.62)], B, 'concrete', 'g:landing');
    // lobby (not enterable): back wall with doorways and orange notice boards
    east.box('plaster', m, -D - 2.6, B, H, b - a, 0.05, C.lobby);
    for (const u of [a + 0.8, m, b - 0.8]) east.box('dark', u, -D - 2.55, B, B + (u === m ? 2.45 : 2.1), u === m ? 1.9 : 0.9, 0.05, C.dark);
    east.box('emissive', m, -D - 1.5, H - 0.05, H, 1.2, 0.3, col('#dfe6ea'));
    for (const u of [m - 1.75, m + 1.75]) { east.box('paint', u, -D - 2.5, B + 0.95, B + 1.95, 0.62, 0.06, col('#d2552a')); east.box('white', u, -D - 2.46, B + 1.25, B + 1.7, 0.3, 0.02, C.white); }
    { // clear glass: one see-through pane, so that the lobby reads through it
      const g = new GeoBuffer(); g.wallQuad(east.at(a, -D), east.at(b, -D), B, H - 0.05, undefined, 1, true);
      const gm = new THREE.Mesh(g.toGeometry(), new THREE.MeshStandardMaterial({ color: 0x51605e, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.25, depthWrite: false, side: THREE.DoubleSide }));
      gm.name = 'gblock:glass'; gm.matrixAutoUpdate = false; gm.updateMatrix(); kit.group.add(gm);
    }
    for (const u of [a + 1.5, b - 1.5]) east.box('metal', u, -D + 0.03, B, H - 0.05, 0.05, 0.05, C.steel);
    east.box('paint', m, -D + 0.1, B + 2.45, B + 2.62, b - a - 0.3, 0.16, col('#cfc8b8')); // sliding door gear
    // blue-grey slab over it
    east.box('paint', m, 0.22, H + 0.1, H + 0.36, b - a + 0.3, 0.62, C.blue);
    // glazing above: a big middle light in a heavier frame, two lights each side, repeated up the bay
    const y0 = H + 0.36, w = b - a, x0 = a + w * 0.28, x1 = b - w * 0.28, S = 3.5;
    glass(a, b, y0, TB);
    east.side(a, 0, -0.12, y0, TB, 1); east.side(b, 0, -0.12, y0, TB, -1);
    for (const u of [a + 0.05, b - 0.05]) bar(u, y0, TB, 0.12);
    for (let i = 0; i < 4; i++) {
      const y = y0 + i * S, t = Math.min(TB, y + S);
      for (const u of [x0, x1]) bar(u, y, t, 0.13, 0.02);
      rail(x0, x1, y + 0.07, 0.13, 0.02); rail(x0, x1, y + 2.35, 0.13, 0.02);
      rail(a, x0, y + 1.1); rail(x1, b, y + 1.1); rail(a, x0, y + 2.2); rail(x1, b, y + 2.2); rail(a, b, t - 0.05, 0.12);
      east.box('paint', m, -0.02, y + 2.45, t - 0.12, w - 0.2, 0.08, i % 2 ? C.ochre : C.cream);
    }
  }
  { // camera on a long arm by the north-east corner
    const u = L - 1.9, g = kit.buf('metal', east.at(u)[0], east.at(u)[1]), p = east.at(u - 0.6, 0.05), q = east.at(u + 1.2, 0.75);
    g.beam([p[0], 3.35, p[1]], [q[0], 3.45, q[1]], 0.03, 0.03, C.white); g.box(q[0], 3.5, q[1], 0.42, 0.13, 0.13, east.rot + 0.5, C.white);
  }

  // ---------------------------------------------------------------- roof: coping, solar fields, stair and tank room
  for (const w of [north, west, south, east]) {
    w.box('plaster', w.len / 2, -0.1, PAR, PAR + 0.12, w.len + 0.16, 0.46, C.coping);
    parapetFace(ctx, w.at(w.len, -0.28), w.at(0, -0.28), TOP, PAR, 640);
  }
  roofPiece(ctx, [G.nw, G.ne, G.se, G.sw], TOP, 640);
  const at = (s: number, d: number): V2 => gbPt(s, -d); // s south from the north edge, d west from the east face
  const rot = Math.atan2(-0.9983, 0.0584), W = north.len;
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.16));
  const panels = (s0: number, s1: number, d0: number, d1: number, rows: number): void => {
    const rs = (s1 - s0) / rows;
    for (let r = 0; r < rows; r++) for (let d = d0; d + 4 <= d1 + 0.01; d += 4.08) {
      const q = at(s0 + rs * (r + 0.5), d + 2);
      ctx.solar.push(new THREE.Matrix4().compose(new THREE.Vector3(q[0], TOP + 0.75, q[1]), tilt, new THREE.Vector3(rs - 0.45, 0.05, 4)));
    }
  };
  panels(0.9, 7.5, 1.2, 17.6, 3); panels(8.4, 13.2, 1.0, 9.4, 2); panels(17.3, 24.0, 0.8, 4.9, 3); panels(24.8, 30.2, 1.2, 17.6, 2);
  {
    const q = at(16, W - 3.9);
    kit.box('plaster', q[0], TOP + 1.5, q[1], 4.8, 3.0, 5.6, rot, C.coping, 0.5);
    kit.box('concrete', q[0], TOP + 3.08, q[1], 5.2, 0.16, 6.0, rot, col('#b9ab97'), 0.5);
    kit.collision.addPolygon([at(13.6, W - 6.7), at(18.4, W - 6.7), at(18.4, W - 1.1), at(13.6, W - 1.1)], 3, 'concrete', 'g:roof', TOP);
    for (const [s, d] of [[20.2, W - 6.4], [21.8, W - 6.4]]) { const t = at(s, d); ctx.tanks.push(new THREE.Matrix4().compose(new THREE.Vector3(t[0], TOP + 0.3, t[1]), new THREE.Quaternion(), new THREE.Vector3(0.75, 1.5, 0.75))); }
  }

  // ---------------------------------------------------------------- lean-to on the west side
  // high sheet roof on trusses over a one-storey room with a railed terrace, blue sheets closing the passage (8:41)
  {
    const w = west, D = 8.6, u0 = 0.2, u1 = 9.4, yA = 9.3, yB = 8.2, m = (u0 + u1) / 2;
    const g = kit.buf('metal', w.at(m, 4)[0], w.at(m, 4)[1]);
    const Q = (u: number, out: number, y: number): [number, number, number] => { const p = w.at(u, out); return [p[0], y, p[1]]; };
    for (let k = 0; k < 3; k++) { const a = Q(u0 - 0.4, k * 3 - 0.1, yA - k * 0.38), b = Q(u1 + 0.4, k * 3 - 0.1, yA - k * 0.38); g.beam(a, b, 0.08, 0.12, C.steel); }
    { // corrugated sheet, both sides
      const n = 24, sb = kit.buf('metal', w.at(m, 4)[0], w.at(m, 4)[1]);
      for (let k = 0; k < n; k++) {
        const a = u0 - 0.6 + ((u1 - u0 + 1.2) * k) / n, b = u0 - 0.6 + ((u1 - u0 + 1.2) * (k + 1)) / n, up = k % 2 ? 0.05 : 0;
        const P = [Q(a, 0, yA + 0.12 + up), Q(b, 0, yA + 0.12 + (0.05 - up)), Q(b, D, yB + 0.12 + (0.05 - up)), Q(a, D, yB + 0.12 + up)];
        for (const ny of [1, -1]) { const i = P.map((p) => sb.vert(p[0], p[1], p[2], 0, ny, 0, p[0], p[2], ny > 0 ? C.sheet : C.sheet.clone().multiplyScalar(0.55))); if (ny > 0) sb.quad(i[0], i[1], i[2], i[3]); else sb.quad(i[0], i[3], i[2], i[1]); }
      }
    }
    for (const u of [u0 + 0.3, m, u1 - 0.3]) { // trusses and posts
      g.beam(Q(u, 0, yA), Q(u, D, yB), 0.07, 0.07, C.steel); g.beam(Q(u, 0, yA - 0.7), Q(u, D - 0.2, yB - 0.1), 0.06, 0.06, C.steel);
      for (let k = 0; k < 7; k++) g.beam(Q(u, k * 1.2, yA - 0.7 + k * 0.085), Q(u, k * 1.2 + 0.6, yA - (k * 1.2 + 0.6) * 0.128), 0.035, 0.035, C.steel);
      const p = w.at(u, D - 0.4); kit.buf('paint', p[0], p[1]).cylinder(p[0], 0, p[1], 0.09, yB, 8, C.steel, false);
      kit.collision.addCircle(p[0], p[1], 0.12, yB, 'metal', 'g:post');
    }
    // the room, its barred window and door, ochre piers, the terrace rail
    w.box('plaster', m, 1.9, 0, 3.55, u1 - u0, 3.8, col('#dcd3bd'));
    w.box('concrete', m, 2.0, 3.55, 3.7, u1 - u0 + 0.2, 4.2, col('#b9ab97'));
    kit.collision.addPolygon([w.at(u0, 0), w.at(u1, 0), w.at(u1, 3.8), w.at(u0, 3.8)], 3.7, 'concrete', 'g:room');
    for (const u of [u0 + 0.25, m, u1 - 0.25]) w.box('paint', u, 3.95, 0, 5.9, 0.42, 0.42, C.ochre);
    for (const [u, k] of [[2.3, 0], [7.0, 1]]) { w.box('dark', u, 3.82, k ? 1.05 : 0, 2.2, k ? 1.5 : 1.0, 0.05, C.dark); }
    { const p = north.at(north.len + 1.9, 0.0), n = north.n; for (let k = 0; k < 7; k++) kit.box('metal', p[0] + n[0] * -0.18, 1.2 + k * 0.17, p[1] + n[1] * -0.18, 1.2, 0.02, 0.03, north.rot, C.dark); kit.box('dark', p[0] - n[0] * 0.17, 1.75, p[1] - n[1] * 0.17, 1.2, 1.15, 0.05, north.rot, C.dark); }
    for (const y of [4.05, 4.4, 4.75]) { g.beam(Q(u0, 3.95, y), Q(u1, 3.95, y), 0.04, 0.04, C.dark); g.beam(Q(u0, 0.1, y), Q(u0, 3.95, y), 0.04, 0.04, C.dark); }
    const c0 = w.at(0.1, 4.4), c1 = w.at(0.6, D + 0.3);
    kit.segBox('metal', c0, c1, 0.1, 1.95, 0.05, col('#2f74b8'));
    kit.collision.addSegment(c0, c1, 0.15, 1.95, 'metal', 'g:sheet');
  }
}
