import type * as THREE from 'three';
import { col, type WorldKit } from './kit';
import { SOUTH, type V2 } from './layout';
import { pointInPoly } from './geom';
import { collideWallWith, wallWith, type Opening } from './openings';
import { GroupKit, gridCover } from './gjb/util';
import { darkGlass } from './gjb/eastglass';
import type { Lines } from './gjb/mirror';
import { pieceAt } from './dressing/furniture';
import { RoomLine } from './roomLine';
import { hostelSigns } from './signsHostel';

/**
 * The canteen on the ground floor of the food court block: round yellow columns, a long granite counter with glass before the kitchen, brown
 * tables with red shells. After campus_5bxHqmfj7bE 7:54-8:02, pil_OqWN0HilKQw 0:34-0:38 and pil_rG-Z_RyryiU 2:04-2:34. The film of 0:37 looks
 * north: three small windows, a steel double door and an open door stand in the east wall in the order in which the outside (southBlocks.ts,
 * measured) has them. There the open door is the store in which the bus driver waits (campaign), so here the steel door is the way in and the
 * store a closed box in the room. The second way out, in the south wall, is not in any film.
 *
 * `s` runs along the east wall from the north corner, `o` from its inner face into the room.
 */
export const CANTEEN_IN = {
  f: 0.12, sill: 1.1, head: 2.28, doorHead: 2.25,
  /** metres from the south end of the east wall: small windows, windows beside the store, the store's recess, the steel door */
  small: [[14.2, 15.85], [17.3, 18.95], [20.5, 22.15]] as V2[], south: [[1.95, 3.25], [4.05, 5.35]] as V2[], store: [6.2, 7.8] as V2, storeD: 1.5, door: [10.32, 12.28] as V2,
  /** windows of the north wall, metres from its east end (row() of southBlocks.ts) */ north: [[2.28, 3.88], [7.43, 9.03]] as V2[],
  /** door of the south wall, metres from its west end */ back: [5.0, 7.0] as V2,
};
const I = CANTEEN_IN, F = I.f, UP = 0.012, Y = F + UP, TC = 4.05, T = 0.25, OC = 2.9, RC = 0.36, OP = 7.5, OK0 = 6.6, OB = 8.9, S0 = 5.3, S1 = 14.9, S2 = 18.3;
const K = {
  cream: col('#efe1b6'), white: col('#efeee9'), beam: col('#e9e8e3'), ceil: col('#f2f1ed'), ochre: col('#d6982c'), base: col('#4a3026'), skirt: col('#4b352b'), floor: col('#6f7672'), inlay: col('#5a3a2f'), black: col('#1b1d1f'), steel: col('#8a9195'), rod: col('#dedfda'), mat: col('#26282a'), stone: col('#6c5a50'), pane: col('#20262a'),
};
const [SE, NE, NW, SW] = SOUTH.food.main;
/** The walls, each with the room on its left: east from the north, south from the east, west from the south, north from the west. */
const E = new RoomLine(NE, SE, T), S = new RoomLine(SE, SW, T), W = new RoomLine(SW, NW, T), N = new RoomLine(NW, NE, T), L = E.len;
const q = (s: number, o: number): V2 => E.at(s, o), box4 = (s0: number, s1: number, o0: number, o1: number): V2[] => [q(s0, o0), q(s1, o0), q(s1, o1), q(s0, o1)];
const ROOM: V2[] = [E.at(T), E.at(L - T), W.at(T), W.at(W.len - T)];
/** Inner walls: kitchen wall behind the counter, the block with the notice board, its two sides, the end of the kitchen. */
const BK = new RoomLine(q(S1, OB), q(S0, OB)), BF = new RoomLine(q(S2, OK0), q(S1, OK0)), BS = new RoomLine(q(S2, 11), q(S2, OK0)), BN = new RoomLine(q(S1, OK0), q(S1, OB)), KN = new RoomLine(q(S0, OK0), q(S0, 11)), KS = new RoomLine(q(S0 + 0.12, OB), q(S0 + 0.12, OK0));
const su = (a: V2): V2 => [L - a[1], L - a[0]], eWin = [...I.small, ...I.south].map(su), eDoor = su(I.door), store = su(I.store), nWin = I.north.map(([a, b]): V2 => [N.len - b, N.len - a]), sDoor: V2 = [S.len - I.back[1], S.len - I.back[0]];
export const inCanteen = (x: number, y: number, z: number): boolean => y > -0.2 && y < TC + 0.2 && pointInPoly(x, z, ROOM);
/** Point of the room, for its dressing (dressing/canteen.ts). */
export const canteenAt = (s: number, o: number): V2 => q(s, o);

export function buildCanteen(kit: WorldKit): void {
  const g = new GroupKit(kit), sg = hostelSigns(kit);
  solids(kit); shell(kit, g); openings(kit, g); ceiling(kit, g); counter(kit, g, sg); alongWalls(kit, g, sg); tables(kit, g);
  const win = (l: RoomLine, [a, b]: V2, y0: number, y1: number): [V2, V2, number, number] => [l.at(b, -0.12), l.at(a, -0.12), y0, y1];
  const far = darkGlass(kit, 'gk:farCanteen', [...eWin.map((w) => win(E, w, I.sill, I.head)), ...nWin.map((w) => win(N, w, I.sill, I.head)), win(E, eDoor, F, I.doorHead), win(S, sDoor, F, I.doorHead)]);
  const off = (l: RoomLine, x: number, z: number) => (x - l.a[0]) * l.n[0] + (z - l.a[1]) * l.n[1], along = (l: RoomLine, x: number, z: number) => (x - l.a[0]) * l.u[0] + (z - l.a[1]) * l.u[1];
  const lod = g.build('interior:canteen', q(12, 5), 1e9, far, ({ x, y, z }) => {
    if (y > 7 || y < -1) return false; if (off(E, x, z) > 0 && off(S, x, z) > 0 && off(W, x, z) > 0 && off(N, x, z) > 0) return y < TC + 0.2;
    const e = off(E, x, z), es = along(E, x, z), n = off(N, x, z), s = off(S, x, z), ss = along(S, x, z);
    return (e < 0.1 && e > -20 && es > -8 && es < L + 8) || (n < 0.1 && n > -12 && along(N, x, z) > -6 && along(N, x, z) < N.len + 8) || (s < 0.1 && s > -14 && ss > -2 && ss < S.len + 4);
  });
  (lod.levels[0].object as THREE.Group).add(...sg.meshes());
}

// ------------------------------------------------------------------------------------------------ what is solid
function solids(kit: WorldKit): void {
  const c = kit.collision, main = SOUTH.food.main, full = (p: V2[], h = TC) => c.addPolygon(p, h, 'concrete', 'wall');
  c.addPolygon(main, F, 'concrete', 'canteen:floor'); c.addPolygon(main, 7.1 - TC, 'concrete', 'bld:food_court', TC);
  full(box4(S1, S2, OK0, 11.1)); full(box4(S0, S1, OB, 11.1)); full(box4(S0, S0 + 0.12, OK0, OB)); full(box4(store[0] - 0.12, store[1] + 0.12, -T, I.storeD - T + 0.17)); full(box4(S0, S1, OK0, OK0 + 0.75), 1.8);
  for (const s of COLS) { const p = q(s, OC); c.addCircle(p[0], p[1], RC + 0.01, TC, 'concrete', 'wall'); }
}
const COLS = [4.2, 9.6, 15.0, 20.4], PIERS = [S0 + 0.28, 8.5, 11.7, S1 - 0.16];

// ------------------------------------------------------------------------------------------------ walls, floor
/** Outer wall behind the measured face: cream inside, drawn and solid, with its openings. */
function outer(kit: WorldKit, l: RoomLine, wins: V2[], doors: V2[], holes: V2[] = []): void {
  const e = 0.018, a = l.at(e, -0.1175), b = l.at(l.len - e, -0.1175), /* (its back 15 mm behind the measured face) */ op = (w: V2[], y0: number, y1: number): Opening[] => w.map(([s0, s1]) => ({ s0: s0 - e, s1: s1 - e, y0, y1 }));
  wallWith(kit, 'white', a, b, 0, TC + 0.1, 0.235, [...op(wins, I.sill, I.head), ...op(doors, F - 0.02, I.doorHead), ...op(holes.map(([p, r]): V2 => [p - 0.012, r + 0.012]), 0.1, I.doorHead + 0.012)], K.cream);
  collideWallWith(kit, l.at(0, -T / 2), l.at(l.len, -T / 2), 0, TC, T, op(doors, 0, I.doorHead)); for (const [s0, s1] of wins) kit.collision.addSegment(l.at(s0, -0.12), l.at(s1, -0.12), 0.1, I.head - I.sill, 'metal', 'glazing', I.sill);
}
function inner(kit: WorldKit, l: RoomLine, s0 = 0, s1 = l.len, t = 0.12): void { kit.segBox('white', l.at(s0, -t / 2), l.at(s1, -t / 2), 0, TC + 0.05, t, K.cream, 0, 0, 0.5); }
function shell(kit: WorldKit, g: GroupKit): void {
  outer(kit, E, eWin, [eDoor], [store]); outer(kit, S, [], [sDoor]); outer(kit, W, [], []); outer(kit, N, nWin, []);
  inner(kit, BK); inner(kit, BF, 0, BF.len); inner(kit, BS, 0, BS.len - 0.121); inner(kit, BN, 0.121, BN.len); inner(kit, KN, 0.0, KN.len);
  const D = I.storeD - T + 0.05, a = store[0] - 0.012, b = store[1] + 0.012, sw = (p: V2, r: V2) => kit.segBox('white', p, r, 0, TC + 0.05, 0.12, K.cream, 0, 0, 0.5); sw(q(a - 0.06, 0), q(a - 0.06, D + 0.12)); sw(q(b + 0.06, 0), q(b + 0.06, D + 0.12)); sw(q(a, D + 0.06), q(b, D + 0.06));
  const fl = g.fb('polished|canteen'), F4 = [q(0.1, -0.15), q(L - 0.1, -0.15), W.at(0.1, -0.15), W.at(W.len - 0.1, -0.15)]; fl.flatPoly(F4, Y, K.floor, 2); fl.flatPoly([E.at(eDoor[0], -T), E.at(eDoor[1], -T), E.at(eDoor[1], -0.15), E.at(eDoor[0], -0.15)], Y, K.floor, 2); fl.flatPoly([S.at(sDoor[0], -T), S.at(sDoor[1], -T), S.at(sDoor[1], -0.15), S.at(sDoor[0], -0.15)], Y, K.floor, 2);
  for (const s of [2.3, 6.1, 9.9, 13.6, 17.3, 21.2]) fl.flatPoly(box4(s - 0.8, s + 0.8, 4.35, 5.5), Y + 0.006, K.inlay, 2); // brown squares in the grey (0:37, 7:54)
  // stone skirting
  const sk = (l: RoomLine, runs: V2[]) => { for (const [p, r] of runs) g.seg('granite', l.at(p), l.at(r), F, F + 0.13, 0.024, K.skirt, 0.012); };
  sk(E, [[T, eDoor[0]], [eDoor[1], a - 0.12], [b + 0.12, L - T]]); sk(S, [[T, sDoor[0]], [sDoor[1], S.len - T]]); sk(W, [[T, 5.9], [W.len - 5.1, W.len - T]]); sk(N, [[T, N.len - T]]); sk(BF, [[0, BF.len]]); sk(BS, [[0.1, BS.len]]); sk(KN, [[0, KN.len - 0.1]]); sk(BK, [[0, BK.len]]);
  for (const [l, r] of [[new RoomLine(q(a - 0.12, 0), q(a - 0.12, D + 0.12)), D + 0.12], [new RoomLine(q(a - 0.12, D + 0.12), q(b + 0.12, D + 0.12)), b - a + 0.24], [new RoomLine(q(b + 0.12, D + 0.12), q(b + 0.12, 0)), D + 0.12]] as [RoomLine, number][]) { const m = l.at(r / 2, 0), i = pointInPoly(m[0] + l.n[0] * 0.3, m[1] + l.n[1] * 0.3, box4(a, b, 0, D)) ? -1 : 1; g.seg('granite', l.at(0, 0.012 * i), l.at(r, 0.012 * i), F, F + 0.13, 0.024, K.skirt); } // round the store
}

// ------------------------------------------------------------------------------------------------ doors and windows
const turn = (d: V2): number => Math.atan2(-d[1], d[0]); // yaw of a piece whose +x is to point along d
function openings(kit: WorldKit, g: GroupKit): void {
  for (const [l, ws] of [[E, eWin], [N, nWin]] as [RoomLine, V2[]][]) for (const [a, b] of ws) { const w = b - a, h = I.head - I.sill; l.piece(`window_bars~${w.toFixed(2)}~${h.toFixed(2)}`, (a + b) / 2, I.sill, -0.05, 0, undefined, false); g.pane(l.at(a, -0.11), l.at(b, -0.11), I.sill, I.head); g.seg('granite', l.at(a - 0.05, -0.02), l.at(b + 0.05, -0.02), I.sill - 0.03, I.sill, 0.12, K.base); }
  // steel frames; the east pair opens into the room, the south pair to the yard
  for (const [l, [a, b], d] of [[E, eDoor, 1], [S, sDoor, -1]] as [RoomLine, V2, 1 | -1][]) {
    const w = (b - a) / 2 - 0.07, h = I.doorHead - F - 0.07, dir: V2 = [l.n[0] * d, l.n[1] * d], o = d > 0 ? 0.02 : -T - 0.02;
    for (const s of [a + 0.03, b - 0.03]) kit.segBox('metal', l.at(s - 0.03, -T / 2), l.at(s + 0.03, -T / 2), F, I.doorHead, T + 0.02, K.steel); kit.segBox('metal', l.at(a, -T / 2), l.at(b, -T / 2), I.doorHead - 0.06, I.doorHead, T + 0.02, K.steel);
    for (const s of [a + 0.085, b - 0.085]) { const p = l.at(s, o), e = l.at(s, o + d * w); pieceAt(`leaf_steel~${w.toFixed(2)}~${h.toFixed(2)}`, p[0], Y, p[1], turn(dir)); kit.collision.addSegment(p, e, 0.06, 2.1, 'metal', 'door', F); }
    { const m = l.at((a + b) / 2, 0.75); g.box('dark', m[0], Y + 0.006, m[1], 1.5, 0.012, 0.8, l.rot, K.mat); }
  }
}

// ------------------------------------------------------------------------------------------------ ceiling: deep beams, louvred lamps, fans, the columns
function ceiling(kit: WorldKit, g: GroupKit): void {
  const out: V2[] = [q(0.02, -0.2), q(L - 0.02, -0.2), W.at(0.02, -0.2), W.at(W.len - 0.02, -0.2)], B = g.b('white');
  kit.buf('white', -17, 40).flatPoly(out, TC, K.white, 2, true); g.ceil.flatPoly(out, TC - 0.01, K.ceil, 2, true); gridCover(kit, SOUTH.food.main, 7.0);
  const main = (a: V2, b: V2) => B.segBox(a, b, TC - 0.46, TC - 0.008, 0.3, K.beam, 0, 0, 0.5), fine = (a: V2, b: V2) => B.segBox(a, b, TC - 0.3, TC - 0.006, 0.18, K.beam, 0, 0, 0.5), end = (s: number) => (s < S0 || s > S2 ? 10.9 : s > S1 ? OK0 : OB);
  for (const s of COLS) main(q(s, 0), q(s, end(s))); main(q(T, OC), q(L - T, OC)); main(q(S0, OP), q(S1, OP)); for (const s of [6.9, 12.3, 17.2, 22.5]) fine(q(s, s === 17.2 ? 1.4 : 0), q(s, end(s))); fine(q(T, 5.3), q(L - T, 5.3)); fine(q(T, 8.2), q(S0, 8.2)); fine(q(S2, 8.2), q(L - T, 8.2));
  for (const s of COLS) { const p = q(s, OC); g.b('paint').cylinder(p[0], F, p[1], RC, TC - F - 0.46, 32, K.ochre, false); g.b('granite').cylinder(p[0], F, p[1], RC + 0.014, 0.16, 32, K.base); }
  for (const s of PIERS) { const p = q(s, OP); g.box('white', p[0], (F + TC - 0.46) / 2, p[1], 0.3, TC - 0.46 - F, 0.26, E.rot, K.cream, 0.5); }
  // lamps hang across the room; the floor shows them in its polish
  const LY = TC - 0.56, rows: [number, number, number, number][] = [[2.2, 1.45, 5.55, 2], [13.6, 1.45, 5.5, 2], [5.55, 4.2, 5.4, 2], [16.1, 4.2, 5.4, 2], [2.4, 7.0, 0, 1], [21.2, 8.3, 0, 1]];
  const lamp = (s: number, o: number) => { const p = q(s, o), u = E.n; pieceAt(`lamp_louvre~${(TC - LY - 0.01).toFixed(2)}`, p[0], LY, p[1], E.rot + Math.PI / 2, undefined, false); for (const k of [-0.055, 0.055]) g.light(p[0] + E.u[0] * k, LY - 0.05, p[1] + E.u[1] * k, 1.14, 0.03, 0.034, turn(u)); };
  for (const [s, o, d, n] of rows) for (let k = 0; k < n; k++) lamp(s + k * d, o); for (const s of [7.0, 10.1, 13.2]) lamp(s, 8.2); lamp(10.95, 4.2); lamp(19.2, 7.6); lamp(2.4, 9.6);
  g.mirror.set('polished|canteen', rows.map(([s, o, d, n]): Lines => { const p = q(s, o); return { along: 'x', a0: p[0] - 0.57, a1: p[0] + 0.57, at: p[1], pitch: Math.max(1, d) * E.u[1], n, half: 0.05, h: LY - 0.05 - F }; }));
  for (const [s, o] of [[5.55, 1.45], [10.95, 1.45], [21.7, 1.45], [2.2, 4.2], [8.25, 4.2], [13.6, 4.2], [18.7, 4.2], [11.7, 8.2]]) { const p = q(s, o); pieceAt('fan_ceiling', p[0], TC - 0.02, p[1], s, undefined, false); }
}

// ------------------------------------------------------------------------------------------------ counter and kitchen
function counter(kit: WorldKit, g: GroupKit, sg: ReturnType<typeof hostelSigns>): void {
  const C = new RoomLine(q(S1, OK0 + 0.33), q(S0 + 0.12, OK0 + 0.33)), A = sg.S, n = 2, l = C.len / n; for (let i = 0; i < n; i++) C.piece(`counter_granite~${l.toFixed(2)}`, (i + 0.5) * l, Y); g.pane(C.at(0.03, 0.06), C.at(C.len - 0.03, 0.06), Y + 1.03, Y + 1.73);
  // on it: a pile of plates and trays, the till, snack cases; behind the glass pots
  const on = (name: string, s: number, o: number, y: number, t = 0, c?: number) => C.piece(name, s, Y + y, o, t, c); on('till', 0.75, -0.02, 1.013, Math.PI); for (const s of [2.3, 6.7]) on('plates_pile~16', s, 0.2, 1.013); on('trays_pile~10', 4.35, 0.18, 1.013, 0.1); on('case_snack~0.7', 1.75, -0.1, 0.862); for (const [s, r, h, k] of [[3.35, 0.19, 0.24, 1], [5.35, 0.2, 0.26, 0], [8.1, 0.17, 0.22, 1]]) on(`pot_stock~${r}~${h}~${k}`, s, -0.15, 0.862, s); for (let k = 0; k < 4; k++) on('jar', 8.75 + k * 0.17, -0.1, 0.862, k);
  C.sign(sg.k, A.note, 3.0, Y + 1.53, 0.26, 0.35, 0.082); C.sign(sg.k, A.self, 5.4, Y + 1.53, 0.9, 0.19, 0.082);
  // the wall behind it: two dark hatches, a door, racks, price list, the name (8:01)
  const hatch = (s: number, w: number) => { g.seg('glass', BK.at(s - w / 2), BK.at(s + w / 2), Y + 1.25, Y + 2.05, 0.014, K.pane, 0.012); for (const y of [1.25, 2.05]) g.seg('metal', BK.at(s - w / 2 - 0.03), BK.at(s + w / 2 + 0.03), Y + y - 0.03, Y + y + 0.03, 0.06, K.black, 0.03); for (let k = 0; k <= 3; k++) { const p = s - w / 2 + (k * w) / 3; g.seg('metal', BK.at(p - 0.025), BK.at(p + 0.025), Y + 1.25, Y + 2.05, 0.055, K.black, 0.03); } };
  hatch(1.55, 1.5); hatch(8.0, 1.5); BK.piece('door_pair~0.9~2.1', 3.35, Y, 0, 0, 0x8a8468, false); BK.piece('shelf_steel~1.3~1.9~4~0.36', 5.2, Y, 0.2); for (const k of [0, 1, 2, 3]) { const y = Y + 0.124 + (k * 1.74) / 3; if (k < 3) BK.piece(`goods~1.15~${k + 3}`, 5.2, y, 0.2); } BK.sign(sg.k, A.prices, 5.2, Y + 2.35, 0.86, 0.66); BK.sign(sg.k, A.canteen, 5.2, Y + 2.95, 2.3, 0.42, 0.03); BK.piece('board_cert~0.4~0.3', 6.55, Y + 1.5, 0, 0, undefined, false); BK.piece('ac_indoor~1.05', 8.0, Y + 2.5, 0, 0, undefined, false);
  BK.piece('counter_inox~1.4~0.45~0.87', 1.55, Y, 0.26); for (const [s, r, h] of [[1.2, 0.2, 0.28], [1.75, 0.17, 0.22]]) BK.piece(`pot_stock~${r}~${h}~0`, s, Y + 0.872, 0.26, s); BK.piece('counter_inox~1.5~0.45~0.87', 7.9, Y, 0.26); BK.piece('kettle', 7.5, Y + 0.872, 0.26, 0.6); for (let k = 0; k < 3; k++) BK.piece('jug_steel', 8.05 + k * 0.2, Y + 0.872, 0.26, k);
  BN.sign(sg.k, A.smoke, 1.1, Y + 2.3, 0.4, 0.4); KS.piece('door_panel~0.85~2.05~1~0', 1.15, Y, 0, 0, undefined, false); KN.piece('door_panel~0.85~2.05~1~0', 1.15, Y, 0, 0, undefined, false);
}

// ------------------------------------------------------------------------------------------------ along the walls
function alongWalls(kit: WorldKit, g: GroupKit, sg: ReturnType<typeof hostelSigns>): void {
  const A = sg.S, solid = (p: V2[], h: number, k: 'metal' | 'wood' = 'metal') => kit.collision.addPolygon(p, h, k, 'prop', F);
  // notice wall beside the counter: cooler, dark high window, white board (7:57-8:00)
  BF.piece('cooler', 0.4, Y, 0.2); solid(BF.rect(0.2, 0.6, 0, 0.42), 1.35); { const s0 = 0.95, s1 = 2.2, y0 = Y + 1.72, y1 = Y + 2.2; g.seg('glass', BF.at(s0), BF.at(s1), y0, y1, 0.014, K.pane, 0.012); for (const y of [y0, y1]) g.seg('metal', BF.at(s0 - 0.03), BF.at(s1 + 0.03), y - 0.03, y + 0.03, 0.06, K.black, 0.03); for (let k = 0; k <= 4; k++) { const s = s0 + ((s1 - s0) * k) / 4; g.seg('metal', BF.at(s - 0.02), BF.at(s + 0.02), y0, y1, 0.05, K.black, 0.028); } }
  BF.piece('board_white~0.8~0.95', 2.75, Y + 1.3, 0.01, 0, undefined, false); BF.piece('switch_panel', 3.28, Y + 1.35, 0, 0, undefined, false);
  // round the corner: the steel fridge, basins at the back
  BS.piece('fridge_steel~0.8~1.9~0.72', BS.len - 0.75, Y, 0.38); solid(BS.rect(BS.len - 1.2, BS.len - 0.3, 0, 0.78), 1.9); BS.piece('crate_plastic~0.44~0.32~0.24', BS.len - 1.55, Y, 0.3, 0.2, 0x3f6f8f);
  W.piece('wash_row~2.4~3', 3.1, Y, 0.014); W.piece('mirror_wall~2.4~0.75', 3.1, Y + 1.15, 0.014, 0, undefined, false); W.sign(sg.k, A.hand, 3.1, Y + 2.2, 0.7, 0.16); solid(W.rect(1.9, 4.3, 0, 0.58), 0.88);
  // north end: pin board, clock, poster, a bin; exits
  W.piece('pin_board~1.5~0.95', W.len - 2.6, Y + 1.6, 0.017, 0, undefined, false); { const s = N.len / 2, p = N.at(s, 0.015); g.box('wood', p[0], Y + 2.35, p[1], 0.38, 0.38, 0.03, N.rot, K.base); N.sign(sg.k, A.clock, s, Y + 2.35, 0.36, 0.36, 0.035); } KN.sign(sg.k, A.meal, 2.6, Y + 1.65, 0.8, 1.05); N.sign(sg.k, A.smoke, 1.0, Y + 1.9, 0.36, 0.36);
  for (const [l, [a, b]] of [[E, eDoor], [S, sDoor]] as [RoomLine, V2][]) l.sign(sg.k, A.exit, (a + b) / 2, Y + 2.42, 0.5, 0.24, 0.02, true);
  // beside the steel door: a low steel cabinet; pink bins at two columns; the store's closed door
  E.piece('counter_inox~0.9~0.5~0.87', eDoor[1] + 1.35, Y, 0.28); solid(E.rect(eDoor[1] + 0.88, eDoor[1] + 1.82, 0, 0.55), 0.87); for (const [s, o] of [[COLS[2] + 0.62, OC + 0.1], [COLS[0] - 0.62, OC + 0.1]]) { const p = q(s, o); pieceAt('bin_swing', p[0], Y, p[1], E.yaw, 0xc23a62); kit.collision.addCircle(p[0], p[1], 0.22, 0.75, 'metal', 'prop', F); }
  { const D = I.storeD - T + 0.17, l = new RoomLine(q(store[0] - 0.12, D), q(store[1] + 0.12, D)), m = (store[1] - store[0]) / 2 + 0.12; l.piece('door_panel~0.9~2.05~1~1', m, Y, 0, 0, undefined, false); l.sign(sg.k, A.rooms[3], m, Y + 2.34, 0.6, 0.165); }
}

// ------------------------------------------------------------------------------------------------ tables
/** Middle of every table, its long side along the hall. */
export const TABLES: V2[] = [[2.6, 1.42], [5.95, 1.42], [9.25, 1.42], [21.3, 1.42], [2.55, 5.0], [2.55, 9.0], [21.2, 7.75]];
function tables(kit: WorldKit, g: GroupKit): void {
  for (const [s, o] of TABLES) {
    const p = q(s, o), at = (a: number, b: number): V2 => q(s + a, o + b), y = Y + 0.762; pieceAt('seat_row~4', p[0], Y, p[1], E.yaw); pieceAt('posts_clear~1.8~4~0.52', p[0], y, p[1], E.yaw, undefined, false);
    g.pane(at(-1.18, 0), at(1.18, 0), y + 0.03, y + 0.5); for (const a of [-0.6, 0, 0.6]) g.pane(at(a, -0.33), at(a, 0.33), y + 0.03, y + 0.42);
    kit.collision.addPolygon([at(-1.24, -0.95), at(1.24, -0.95), at(1.24, 0.95), at(-1.24, 0.95)], 0.76, 'wood', 'prop', F);
  }
}
