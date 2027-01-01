/**
 * PESU 52: the hackathon room over GJB's admission hall (layout GJB_P52, heights counted from its floor).
 *
 * Where: its door stands at the end of the meeting rooms' aisle, right beside the cafeteria's (owner); behind the glass over the parapets of both
 * stairs one looks into it (2025 tour 6:20–6:33), and a film made inside looks out through that glass at people on the stairs (ANMYt700YF0 5:15–5:35).
 * Look: that film, TbxCjSdhUVk 2:39–3:11, and seven photos of a class held in it: 52 tables of grey ash with a coloured glass top, a number, a
 * picture and what one does at that age; black mesh chairs; drum lamps with printed shades under a pale shining ceiling of long metal strips between
 * deep blue-grey beams, all of it mirrored in the floor, in the tables and in a long dark window with glowing orange reveals; columns
 * clad with light boxes (an elephant's head, a pierced screen with a wheel); a row of small rooms behind ash and honey-coloured frames, frosted
 * bands with words on the glass; screens on wheeled stands; white bars under a dark ceiling where the outer glass is.
 * Ours: the exact size and the number of tables (28 of the 52 find room), the windows to the courts, everything of the hackathon.
 */
import * as THREE from 'three';
import { hash2 } from '../geom';
import type { GeoBuffer } from '../buildings';
import { pieceAt } from '../dressing/furniture';
import { col, type DetailKey, type WorldKit } from '../kit';
import { GJB_G, GJB_L1, GJB_LOBBY, GJB_P52, type V2 } from '../layout';
import { raised } from '../raise';
import type { SignUVs } from '../signs';
import { G_COLS } from './admission';
import { darkGlass } from './eastglass';
import { Many, taskChairPlain } from './many';
import { artMaterials, BEAMS, CEIL, ELEPHANT, FILM, FLOOR, frostUV, GLOW, JALI, LAMP, LIT, MIRROR_NAME, PANE, plateUV, posterUV, shadeUV, TOP as GTOP, topUV, type UV4, WHITE, WOOD } from './p52art';
import { beanBag, pipe } from './seats';
import { U } from './undercroft';
import { GroupKit, rect } from './util';

type R4 = readonly [number, number, number, number];
const P = GJB_P52, Y = P.y, [X0, Z0, X1, Z1] = P.room, N = P.nook, B = P.bay, LK = P.link, K = P.hall, O = P.booths, [D0, D1] = P.door, W = P.west, CUT = P.cuts;
/** its ceiling; underside of the beams; underside of the Quad's floor (walls are solid up to there); upper edge of the glass to the stairs, of that to the courts */
const TOP = P.top, BEAM = P.beam, SOFFIT = GJB_L1 - GJB_G.slab - Y, LID = GJB_G.lid, HALL_LID = 3.0;
const WALL = col('#ebe9e3'), CREAM = col('#d6d0c2'), METAL = col('#d9d8d3'), BLUE = col('#a3a5a2'), ASH = col('#d3cabd'), ASH_D = col('#b3a99c'), PINE = col('#f0c184'), OAK = col('#c98a4b'), STEEL = col('#3b3f44'), BLACK = col('#15171a'), NIGHT = col('#20282f'), GRAN = col('#a39f97'), SOCKET = col('#f0efea');
const GLASS0 = 0.06, UZ = GJB_G.up.zs, FOOT = 'speckle' as DetailKey, FULL: UV4 = [0, 0, 1, 1];
/** glass: beside the lobby's stair (its line follows the parapet, nelobby.ts), over the granite beside the exam centre's; both ends of the vestibule (2025 tour 6:24–6:36, 6:47) */
const PANES: [V2, V2, number, number][] = [[[47.06, -108.33], [53.2, -108.82], Y + GLASS0, LID - 0.02], [[25.6, UZ + 0.07], [33.94, UZ + 0.07], Y + GLASS0, LID - 0.02], [[33.94, UZ + 0.07], [33.94, Z0], Y + GLASS0, LID - 0.02], [[47.06, Z0], [47.06, -108.33], Y + GLASS0, LID - 0.02]];
/** the long window in the north wall: face of the wall, of the glass, sill, head */
const NF = Z0 + 0.34, NG = Z0 + 0.03, N0 = 1.05, N1 = 2.6;
/** drum lamps: radius, lower edge, height of the printed part, of the dark cap over it */
const LR = 0.3, LY = 2.16, LH = 0.19, LC = 0.12;
/** windows and doors of the small rooms: half a frame's width, sill, head; their ceiling */
const PW = 0.05, H0 = 0.14, H1 = 2.56, LOW = 3.02;

/** x, z, which shade */
const LAMPS: [number, number, number][] = [
  ...P.tables.map(([x, z], i): [number, number, number] => [x + (hash2(i, 1) - 0.5) * 0.5, z + (hash2(i, 2) - 0.5) * 0.6, [0, 4, 0, 1, 3, 0, 7, 6, 0, 5, 1, 0, 2, 0, 3, 1][(i * 5) % 16]]),
  ...([[33.2, -99.4, 1], [37.0, -99.3, 0], [41.4, -99.5, 6], [45.0, -99.3, 0], [52.6, -99.2, 3], [24.4, -99.0, 0], [32.0, -94.7, 2], [40.4, -94.6, 0], [47.9, -94.8, 7], [56.4, -95.4, 1], [60.2, -92.6, 0], [55.5, -90.9, 5], [58.7, -81.7, 0], [55.4, -81.9, 7]] as [number, number, number][]),
  ...CUT.slice(1).map((x, i): [number, number, number] => [(CUT[i] + x) / 2, -91.5, [0, 4, 1, 0, 3, 0][i]]),
];

/** From here one sees through the clerestory into the courts: the rest of the time dark panes stand in it. */
export const seesCourts = (c: { x: number; y: number; z: number }): boolean => c.y > Y - 0.3 && c.y < GJB_L1 - 0.5 && ((c.x > 51.4 && c.x < 63.2 && c.z > -103.4 && c.z < K[3]) || (c.x > X0 && c.x < 52 && c.z > -97.2 && c.z < O[3]));

let chairs: Many;
export function buildPesu52(world: WorldKit, signs: SignUVs): void {
  chairs = new Many('chair_task', 5, 9, 0.6, taskChairPlain);
  artMaterials(world, LAMPS, Y, LY, LY + LH, [[P.niche[0], NF, P.niche[1] - P.niche[0], 0.5, '#ff7a22'], ...P.lit.map(([x, z]): [number, number, number, number, string] => [x - 0.6, z - 0.6, 1.2, 1.2, '#8a8478'])]);
  const g = new GroupKit(world), kit = g.pen();
  raised(Y, () => { shell(kit, g); niche(kit, g); booths(kit, g); courtGlass(kit, g); ways(kit, g, signs); columns(kit, g); P.tables.forEach((t, i) => table(kit, g, t, i)); for (const [x, z, s] of LAMPS) drum(g, x, z, s); fittings(kit, g, signs); });
  for (const [a, b, y0, y1] of PANES) { g.pane(a, b, y0, y1); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.5); for (let i = 1; i < n; i++) { const f = i / n; g.box('glass', a[0] + (b[0] - a[0]) * f, (y0 + y1) / 2, a[1] + (b[1] - a[1]) * f, 0.014, y1 - y0, 0.014, 0, col('#9fb0aa')); } } // (butt joints)
  for (const [x, z] of [[26.6, -99.4], [32.4, -100.6], [38.2, -98.2], [44.6, -100.4], [51.6, -99.4], [30.8, -104.8], [50.6, -105.4], [55.5, -93.4], [58.7, -86], [55.6, -80.4], [31.6, -91.5]]) world.lampPoints.push(new THREE.Vector3(x, Y + 2.1, z));
  const inside = (c: THREE.Vector3) => c.y > Y - 0.4 && c.y < GJB_L1 && c.x > 22 && c.x < 64 && c.z > -110 && (c.z < -91 || (c.z < O[3] + 0.1 && c.x < 52) || (c.x > 51.7 && c.x < K[2] + 0.1 && c.z < K[3] + 0.1));
  const shown = (c: THREE.Vector3) => inside(c)
    || (c.y < 5.2 && c.y > Y - 0.4 && c.x > 4 && c.x < 23 && c.z > -107 && c.z < -82) // (from the exam foyer)
    || (c.y < 5.2 && c.y > GJB_G.y - 0.4 && ((c.x > 57 && c.x < 70 && c.z > -101 && c.z < -88) || (c.x > 20 && c.x < 66 && c.z < -103.5 && c.z > -113.5))); // (from the lounge's aisle; from both stairs and the vestibule between them)
  const lod = g.build('interior:gjb_p52', [42, -96], 1e9, darkGlass(world, 'gk:farP52', [...PANES, [[X0 - 0.12, W.band[0]], [X0 - 0.12, W.band[1]], Y + W.sill, Y + W.head]]), shown), crowd = chairs.done(); (lod.levels[0].object as THREE.Group).add(crowd);
  // what stands in the windows to the courts while those are not drawn
  new GroupKit(world).build('interior:gjb_p52court', [42, -90], 1e9, darkGlass(world, 'gk:courtP52', [[[O[2], O[3] + 0.03], [O[0], O[3] + 0.03], Y + 0.9, Y + 2.6], [[K[0] - 0.03, K[3]], [K[0] - 0.03, O[3]], Y + 0.2, Y + HALL_LID]]), (c) => !shown(c) || seesCourts(c));
}

// ------------------------------------------------------------------------------------------------ helpers
/** A picture `w` × `h` upright before (x, y, z), seen from the side `n` (plan). */
function pic(G: GeoBuffer, uv: UV4, x: number, y: number, z: number, w: number, h: number, nx: number, nz: number, c?: THREE.Color): void {
  const rx = (nz * w) / 2, rz = (-nx * w) / 2, v = (s: number, t: number) => G.vert(x + rx * s, y + (h / 2) * t, z + rz * s, nx, 0, nz, s < 0 ? uv[0] : uv[2], t < 0 ? uv[1] : uv[3], c); G.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1));
}
/** Block between two corners with its arrises eased along `axis`. */
function soft(g: GroupKit, key: DetailKey, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, axis: 'x' | 'y' | 'z' = 'y', e = 0.006): void {
  g.b(key).softBox((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, c, 0.5, axis, e);
}

// ------------------------------------------------------------------------------------------------ shell
function shell(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, hall: R4 = [K[0], K[1], K[2] + 0.1, K[3]], mouth: R4 = [LK[2], D0, P.front, K[1]], plain: R4[] = [P.room, O, LK, hall, mouth];
  for (const r of [...plain, N, B]) { g.fb(FLOOR).flatPoly(rect(...r), 0.012, CREAM, 1); c.addPolygon(rect(...r), GJB_G.slab, 'concrete', 'floor', -GJB_G.slab); }
  for (const r of plain) g.b(CEIL).flatPoly(rect(...r), r === O ? LOW : TOP, METAL, 1, true); g.b(CEIL).flatPoly(rect(LK[2], D0, P.front, D1 + 0.35), 3.33, METAL, 1, true); // (lower under the ceiling of the aisle's rooms)
  // beams, their arrises eased; they cross at slightly different heights
  const beam = (x0: number, z0: number, x1: number, z1: number, y = BEAM) => soft(g, BEAMS, x0, x1, y, TOP + 0.03, z0, z1, BLUE, x1 - x0 > z1 - z0 ? 'x' : 'z', 0.014);
  beam(X0, -99.52, X1, -98.96); beam(X0, Z1 - 0.02, LK[2], Z1 + 0.34, BEAM - 0.01); for (const x of [28.6, 38.6, 48.9]) beam(x - 0.26, Z0, x + 0.26, Z1, BEAM + 0.012); beam(X1 - 0.2, LK[1], X1 + 0.2, Z1, BEAM + 0.012);
  beam(N[0], Z0 - 0.2, N[2], Z0 + 0.2, BEAM + 0.02); beam(B[0], Z0 - 0.2, X1, Z0 + 0.2, BEAM + 0.02); beam(56.84, Z1, 57.36, K[3], BEAM + 0.012); for (const z of [-88.9, -83.7, -78.4]) beam(K[0], z - 0.24, K[2], z + 0.24); beam(LK[2] - 0.2, D0, LK[2] + 0.2, D1 + 0.2, BEAM + 0.02); beam(LK[2], D1 + 0.1, K[2], D1 + 0.5, BEAM + 0.01);
  // where the outer glass is: white bars under a dark ceiling, light between them
  for (const [x0, z0, x1, z1] of [N, B]) {
    g.b('dark').flatPoly(rect(x0, z0, x1, z1), 3.42, col('#23262a'), 1, true); for (let x = x0 + 0.16; x < x1; x += 0.27) soft(g, 'paint', x - 0.03, x + 0.03, 3.05, 3.2, z0 + 0.03, z1 - 0.18, col('#eceae4'), 'z');
    for (const [a, b, d, e] of [[x0, z0 - 0.02, x1, z0 + 0.03], [x0 - 0.03, z0, x0 + 0.03, z1], [x1 - 0.03, z0, x1 + 0.03, z1]]) g.box('dark', (a + d) / 2, 3.24, (b + e) / 2, d - a, 0.42, e - b, 0, col('#3a4047'));
    for (const z of [z0 + 1.1, z0 + 2.15]) g.light((x0 + x1) / 2, 3.245, z, (x1 - x0) * 0.72, 0.02, 0.07);
  }
  // white walls on a foot of speckled granite (towards the vestibule and the stairs the granite is theirs)
  const wall = (a: V2, b: V2, side: number, y0 = 0, y1 = TOP, foot = 0.27) => { kit.segBox(WHITE, a, b, y0, y1, 0.05, WALL, 0, 0, 0.5); if (!y0 && foot) kit.segBox(FOOT, a, b, 0, foot, 0.03, GRAN, side * 0.033, 0, 1.2); };
  const solid = (x0: number, z0: number, x1: number, z1: number) => c.addPolygon(rect(x0, z0, x1, z1), SOFFIT, 'concrete', 'wall'), [q0, q1] = GJB_G.coreDoorG;
  kit.box('granite', (N[0] + N[2]) / 2, -0.1, (UZ + N[1]) / 2 + 0.06, N[2] - N[0], 0.2, N[1] - UZ + 0.1, 0, WALL, 0.5); // the floor's edge up to the wall over the exam centre's stair
  // west: the band of glass and the door to the exam foyer, whose side of this wall is in examway.ts
  const [b0, b1] = W.band, [d0, d1] = W.door, xw = X0 - 0.02, hd = 2.5;
  for (const [a, b, y0, y1] of [[Z0, b0, 0, TOP], [b1, d0, 0, TOP], [d1, Z1, 0, TOP], [b0, b1, 0, W.sill], [b0, b1, W.head, TOP], [d0, d1, hd, TOP]]) wall([xw, a], [xw, b], 1, y0, y1); wall([X0 - 0.1, Z0 - 0.02], [N[0], Z0 - 0.02], 1);
  for (const [a, b, y] of [[Z0 - 0.2, d0, 0], [d1, O[3] + 0.1, 0], [d0, d1, hd]]) c.addPolygon(rect(X0 - 0.3, a, X0, b), SOFFIT - y, 'concrete', 'wall', y);
  for (const z of [d0 + 0.05, d1 - 0.05]) soft(g, WOOD, X0 - 0.34, X0 + 0.06, 0, hd, z - 0.05, z + 0.05, PINE); soft(g, WOOD, X0 - 0.34, X0 + 0.06, hd - 0.09, hd + 0.01, d0, d1, PINE, 'z'); g.fb(FLOOR).flatPoly(rect(X0 - 0.24, d0, X0 + 0.01, d1), 0.0125, CREAM, 1);
  wall([N[0] - 0.03, N[1]], [N[0] - 0.03, N[3]], 1); wall([N[0], N[1] - 0.03], [N[2], N[1] - 0.03], -1, 0, GLASS0, 0);
  wall([B[2] + 0.03, B[1]], [B[2] + 0.03, Z0], -1); wall([X1 - 0.14, Z0], [X1 - 0.14, LK[1]], -1);
  const zs = LK[1] + 0.03; wall([X1, zs], [q0, zs], -1); wall([q1, zs], [LK[2], zs], -1); wall([q0, zs], [q1, zs], -1, 2.4); for (const x of [q0, q1]) soft(g, 'wood', x - 0.05, x + 0.05, 0, 2.44, zs - 0.05, zs + 0.05, PINE); soft(g, 'wood', q0, q1, 2.36, 2.45, zs - 0.05, zs + 0.05, PINE, 'x'); // (the door of stair S1)
  wall([LK[2] + 0.03, LK[1]], [LK[2] + 0.03, D0], -1); wall([LK[2], D0 - 0.03], [P.front, D0 - 0.03], 1);
  wall([K[2] + 0.03, D1], [K[2] + 0.03, K[3]], -1); wall([K[0], K[3] + 0.03], [K[2], K[3] + 0.03], -1); wall([K[0] - 0.03, K[1] + 0.05], [K[0] - 0.03, O[3]], 1);
  // (what is solid behind them where nothing else stands: the vestibule's upper half, the edge of the bay)
  solid(N[2], Z0 - 0.3, B[0], NF); solid(N[2], N[1] - 0.3, 34.2, Z0); solid(47, B[1], B[0], Z0); solid(N[0], N[1] - 0.3, N[2], N[1]); solid(X1, LK[1], q0, LK[1] + 0.06); solid(q1, LK[1], LK[2], LK[1] + 0.06); solid(B[2], -109.2, 54.1, LK[1]);
  solid(LK[2], LK[1], LK[2] + 0.1, D0); solid(LK[2], D0 - 0.08, P.front, D0); solid(K[2], D1, 63.3, K[3] + 0.1); solid(K[0] - 0.06, K[3], 63.3, K[3] + 0.3); solid(CUT[CUT.length - 1], Z1, K[0], O[3] + 0.06); solid(O[0], Z1, CUT[0], O[3] + 0.06);
}

// ------------------------------------------------------------------------------------------------ the long window with the orange light round it, the dark band in the west
function niche(kit: WorldKit, g: GroupKit): void {
  const [x0, x1] = P.niche, a = N[2], b = B[0], zm = (Z0 + NF) / 2, xm = (x0 + x1) / 2, ym = (N0 + N1) / 2, M = g.b(PANE);
  for (const [p, q, y0, y1] of [[a, x0, 0, TOP], [x1, b, 0, TOP], [x0, x1, 0, N0], [x0, x1, N1, TOP]]) kit.box(WHITE, (p + q) / 2, (y0 + y1) / 2, zm, q - p, y1 - y0, NF - Z0, 0, WALL, 0.5);
  kit.box(FOOT, (a + b) / 2, 0.135, NF + 0.008, b - a, 0.27, 0.03, 0, GRAN, 1.2);
  // the reveals glow, deepest at the glass
  const G = g.b(GLOW), hi = col('#ff8a2a'), lo = col('#f4560f'), q = (p: [number, number, number][], n: [number, number, number]) => { const v = p.map(([x, y, z]) => G.vert(x, y, z, ...n, 0, 0, z > zm ? hi : lo)); G.quad(v[0], v[1], v[2], v[3]); };
  q([[x0, N0 + 0.002, NG], [x0, N0 + 0.002, NF], [x1, N0 + 0.002, NF], [x1, N0 + 0.002, NG]], [0, 1, 0]); q([[x0, N1 - 0.002, NG], [x1, N1 - 0.002, NG], [x1, N1 - 0.002, NF], [x0, N1 - 0.002, NF]], [0, -1, 0]);
  q([[x0 + 0.002, N0, NG], [x0 + 0.002, N1, NG], [x0 + 0.002, N1, NF], [x0 + 0.002, N0, NF]], [1, 0, 0]); q([[x1 - 0.002, N0, NG], [x1 - 0.002, N0, NF], [x1 - 0.002, N1, NF], [x1 - 0.002, N1, NG]], [-1, 0, 0]);
  for (const y of [N0 - 0.03, N1 + 0.03]) G.box(xm, y, NF + 0.004, x1 - x0 + 0.12, 0.06, 0.008, 0, col('#d9500f'));
  // dark glass with two joints, the room's name on it as one reads it from the other side
  pic(M, FULL, xm, ym, NG, x1 - x0, N1 - N0, 0, 1, NIGHT); for (const f of [1 / 3, 2 / 3]) g.box('metal', x0 + (x1 - x0) * f, ym, NG + 0.004, 0.012, N1 - N0, 0.006, 0, col('#9aa4a8'));
  pic(g.b(FILM), MIRROR_NAME, x0 + 2.3, 1.62, NG + 0.006, 2.5, 0.39, 0, 1);
  // a black wheel at its east end, part of a machine nobody finished
  const wx = x1 - 0.66, wy = N0 + 0.68, wz = NG + 0.16, R = 0.52, I = g.b('metal'), at = (t: number, r: number): [number, number, number] => [wx + Math.cos(t) * r, wy + Math.sin(t) * r, wz];
  for (const [r, t] of [[R, 0.045], [R * 0.84, 0.018], [0.12, 0.035]]) pipe(I, Array.from({ length: 33 }, (_, i) => at((i / 32) * 6.28319, r)), t, BLACK, 7);
  for (let i = 0; i < 24; i++) { const t = (i / 24) * 6.28319; if (i % 4 === 0) I.beam(at(t, 0.1), at(t, R), 0.05, 0.03, BLACK); I.beam(at(t, R + 0.02), at(t, R + 0.1), 0.07, 0.05, BLACK); }
  // over it a dark bulkhead with slot outlets
  soft(g, BEAMS, a + 0.02, b - 0.02, 2.84, 3.56, NF, NF + 0.5, col('#5f6263'), 'x', 0.012);
  for (let x = a + 1.1; x < b - 0.9; x += 2.02) { g.box('dark', x, 3.18, NF + 0.502, 1.5, 0.2, 0.008, 0, BLACK); for (let k = -2; k <= 2; k++) g.box('paint', x, 3.18 + k * 0.04, NF + 0.512, 1.5, 0.014, 0.02, 0, col('#6b747c')); }
  // far wall: a wide band of glass in a pale frame; behind it the exam foyer (ANMYt700YF0 5:44; GJB tour 9:10 from the other side)
  const z0 = W.band[0] + 0.055, z1 = W.band[1] - 0.055, h0 = W.sill + 0.055, h1 = W.head - 0.055;
  for (const y of [h0, h1]) soft(g, WOOD, X0 - 0.08, X0 + 0.07, y - 0.045, y + 0.045, z0 - 0.045, z1 + 0.045, PINE, 'z'); for (let i = 0; i <= 3; i++) { const z = z0 + ((z1 - z0) * i) / 3; soft(g, WOOD, X0 - (i % 3 ? 0.05 : 0.08), X0 + 0.065, h0, h1, z - 0.04, z + 0.04, PINE); }
}

// ------------------------------------------------------------------------------------------------ the small rooms
function booths(kit: WorldKit, g: GroupKit): void {
  const c = kit.collision, z = Z1, zi = z + 0.12, zb = O[3], n = CUT.length - 1, ash = (x0: number, x1: number, y0: number, y1: number) => soft(g, WOOD, x0, x1, y0, y1, z - 0.02, zi, ASH, x1 - x0 > y1 - y0 ? 'x' : 'y', 0.004);
  /** frame of pine round an opening, its lower member only where there is a sill */
  const frame = (p: number, q: number, y0: number, y1: number) => { for (const x of [p, q]) soft(g, WOOD, x - PW, x + PW, y0, y1, z - 0.05, zi + 0.02, PINE); for (const y of y0 ? [y0, y1] : [y1]) soft(g, WOOD, p - PW, q + PW, y - PW, y + PW, z - 0.05, zi + 0.02, PINE, 'x'); };
  // the ends: a store in the west, a stump before the courts' corner in the east
  ash(O[0], CUT[0], 0, BEAM); ash(CUT[n], O[2], 0, BEAM);
  const sx = O[0] + 1.3; frame(sx - 0.5, sx + 0.5, 0, 2.3); soft(g, WOOD, sx - 0.45, sx + 0.45, 0.02, 2.25, z - 0.035, z - 0.02, ASH_D); g.box('metal', sx + 0.36, 1.05, z - 0.05, 0.02, 0.24, 0.03, 0, STEEL);
  for (let i = 0; i < n; i++) {
    const a = CUT[i], b = CUT[i + 1], open = i === P.open, L = b - a, flip = i % 2 === 1, span = (u0: number, u1: number): V2 => (flip ? [b - u1, b - u0] : [a + u0, a + u1]);
    // from one end: wide window, door, narrow window between piers; in the open one the second half is the way in
    const win = open ? [[0.3, 1.52]] : [[0.3, 1.72], [3.18, L - 0.3]], door = open ? [1.78, 3.86] : [1.98, 2.92], cuts = [0, ...win.flat(), ...door, L].sort((p, q) => p - q), [p, q] = span(door[0], door[1]), xm = (p + q) / 2, s = flip ? 1 : -1;
    for (let k = 0; k < cuts.length; k += 2) { const [u, v] = span(cuts[k], cuts[k + 1]); ash(u, v, 0, H1); } ash(a, b, H1, BEAM);
    win.forEach(([w0, w1], j) => { const [u, v] = span(w0, w1); ash(u, v, 0, H0); frame(u, v, H0, H1); g.pane([v, z + 0.05], [u, z + 0.05], H0, H1); pic(g.b(FILM), frostUV((i * 1.7 + j * 2.3) % 3.4, w1 - w0), (u + v) / 2, 1.06, z + 0.042, v - u - 2 * PW, 0.86, 0, -1); });
    frame(p, q, 0, H1);
    if (!open) { // shut: a narrow strip of black glass in it, a long handle
      soft(g, WOOD, p + PW, q - PW, 0.02, H1 - PW, z + 0.01, z + 0.05, ASH); g.box('dark', xm + s * 0.2, 1.3, z + 0.004, 0.13, 1.9, 0.014, 0, BLACK);
      g.box('metal', xm - s * 0.3, 1.06, z - 0.02, 0.022, 0.5, 0.03, 0, col('#b9bdbf')); for (const y of [0.86, 1.26]) g.box('metal', xm - s * 0.3, y, z, 0.018, 0.018, 0.05, 0, col('#b9bdbf'));
    }
    // black plate with the room's number on the pier beside the door
    const px = flip ? b - door[0] + 0.13 : a + door[0] - 0.13; g.box('dark', px, 1.72, z - 0.03, 0.18, 0.18, 0.014, 0, BLACK); pic(g.b(FILM), plateUV(i), px, 1.72, z - 0.0385, 0.17, 0.17, 0, -1);
    // inside: walls of grey ash, one wide window over the dark courts in a frame of pine, a table with chairs (TbxC 2:51)
    for (const x of [a + 0.03, b - 0.03]) if (open) for (let u = zi; u < zb - 0.1; u += (zb - zi) / 4) soft(g, WOOD, x - 0.03, x + 0.03, 0, LOW, u + 0.002, u + (zb - zi) / 4 - 0.002, ASH, 'y', 0.003); else kit.box(WHITE, x, LOW / 2, (zi + zb) / 2, 0.06, LOW, zb - zi, 0, WALL, 0.5);
    const w0 = a + 0.34, w1 = b - 0.34; for (const [x0, x1, y0, y1] of [[a, w0, 0, LOW], [w1, b, 0, LOW], [w0, w1, 0, 0.95], [w0, w1, 2.55, LOW]]) kit.box(WHITE, (x0 + x1) / 2, (y0 + y1) / 2, zb - 0.03, x1 - x0, y1 - y0, 0.1, 0, WALL, 0.5);
    g.pane([w1, zb - 0.02], [w0, zb - 0.02], 0.95, 2.55); for (const x of [w0, w1]) soft(g, WOOD, x - 0.035, x + 0.035, 0.95, 2.55, zb - 0.1, zb, PINE); for (const y of [0.95, 2.55]) soft(g, WOOD, w0 - 0.035, w1 + 0.035, y - 0.04, y + 0.04, zb - 0.11, zb, PINE, 'x');
    table(kit, g, [(a + b) / 2, -91.3, 1], open ? 4 : i * 3 + 10, open);
    if (!open) { c.addPolygon(rect(a, z - 0.03, b, zb + 0.06), SOFFIT, 'metal', 'glazing'); continue; }
    c.addPolygon(rect(a, z - 0.03, p, zi), SOFFIT, 'metal', 'glazing'); c.addPolygon(rect(q, z - 0.03, b, zi), SOFFIT, 'metal', 'glazing'); c.addPolygon(rect(p, z - 0.03, q, zi), SOFFIT - H1, 'wood', 'wall', H1);
    for (const x of [a, b]) c.addPolygon(rect(x - 0.06, z, x + 0.06, zb), SOFFIT, 'concrete', 'wall'); c.addPolygon(rect(a, zb - 0.08, b, zb + 0.06), SOFFIT, 'metal', 'glazing');
  }
  // columns of the hall below go up through the partitions
  for (const [x, zc] of G_COLS) if (zc > z) { kit.box(WHITE, x, LOW / 2, zc, 1.1, LOW, 1.1, 0, WALL, 0.5); c.addPolygon(rect(x - 0.55, zc - 0.55, x + 0.55, zc + 0.55), SOFFIT, 'concrete', 'column'); }
}

/** West side of the hall: the clerestory of the courts, pine posts on a kerb of granite, a white board over it. */
function courtGlass(kit: WorldKit, g: GroupKit): void {
  const x = K[0], z0 = O[3], z1 = K[3], n = 6; g.pane([x, z1], [x, z0], 0.3, HALL_LID); kit.box(FOOT, x + 0.02, 0.15, (z0 + z1) / 2, 0.16, 0.3, z1 - z0, 0, GRAN, 1.2); kit.box(WHITE, x, (HALL_LID + TOP) / 2, (z0 + z1) / 2, 0.1, TOP - HALL_LID, z1 - z0, 0, WALL, 0.5);
  for (let i = 0; i <= n; i++) { const z = z0 + 0.04 + ((z1 - z0 - 0.08) * i) / n; soft(g, WOOD, x - 0.03, x + 0.07, 0.3, HALL_LID, z - 0.04, z + 0.04, PINE); } for (const y of [0.33, 1.06, HALL_LID - 0.04]) soft(g, WOOD, x - 0.02, x + 0.06, y - 0.035, y + 0.035, z0, z1, PINE, 'z');
  kit.collision.addPolygon(rect(x - 0.06, z0, x + 0.08, z1), SOFFIT, 'metal', 'glazing');
}

// ------------------------------------------------------------------------------------------------ the two ways in
function ways(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, zm = (D0 + D1) / 2, w = D1 - D0, px = P.front, H = GJB_LOBBY.lounge.ceil - Y, hd = 2.6;
  // from the meeting rooms: a wide opening framed in pine in the aisle's west front
  kit.box(WHITE, px, (hd + H) / 2, zm, 0.1, H - hd, w, 0, WALL, 0.5); kit.box(WHITE, px - 0.1, (hd + TOP) / 2, zm, 0.1, TOP - hd, w, 0, WALL, 0.5); c.addPolygon(rect(px - 0.16, D0, px + 0.06, D1), SOFFIT - hd, 'concrete', 'wall', hd);
  for (const z of [D0 + 0.05, D1 - 0.05]) soft(g, WOOD, px - 0.19, px + 0.11, 0, hd, z - 0.05, z + 0.05, PINE); soft(g, WOOD, px - 0.19, px + 0.11, hd - 0.09, hd + 0.01, D0, D1, PINE, 'z');
  kit.signQuad(signs.s52.plate, px + 0.066, hd + 0.34, zm, 2.2, 0.39, 1, 0, true);
}

// ------------------------------------------------------------------------------------------------ columns
/** Lit columns: a foot of ash, light boxes in frames of pine on all four sides, white above. */
function columns(kit: WorldKit, g: GroupKit): void {
  const h = 0.64, y0 = 0.5, y1 = 2.82, d = h - 0.022;
  for (const [x, z] of P.lit) {
    soft(g, WOOD, x - h - 0.03, x + h + 0.03, 0, 0.4, z - h - 0.03, z + h + 0.03, ASH, 'y', 0.008); g.box(WHITE, x, (0.4 + TOP) / 2, z, 2 * h - 0.06, TOP - 0.4, 2 * h - 0.06, 0, WALL, 0.5);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pic(g.b(LIT), nx ? ELEPHANT : JALI, x + nx * d, (y0 + y1) / 2, z + nz * d, 2 * h - 0.1, y1 - y0, nx, nz); g.light(x + nx * (h - 0.05), 1.7, z + nz * (h - 0.05), nx ? 0.01 : 0.9, 1.8, nx ? 0.9 : 0.01); }
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) soft(g, WOOD, x + ex * h - 0.05, x + ex * h + 0.05, 0.4, y1 + 0.06, z + ez * h - 0.05, z + ez * h + 0.05, PINE, 'y', 0.008);
    for (const y of [y0 - 0.05, y1 + 0.05]) for (const e of [-1, 1]) { soft(g, WOOD, x - h, x + h, y - 0.05, y + 0.05, z + e * h - 0.035, z + e * h + 0.035, PINE, 'x', 0.008); soft(g, WOOD, x + e * h - 0.035, x + e * h + 0.035, y - 0.05, y + 0.05, z - h, z + h, PINE, 'z', 0.008); }
    kit.collision.addPolygon(rect(x - h - 0.05, z - h - 0.05, x + h + 0.05, z + h + 0.05), SOFFIT, 'wood', 'column');
  }
}

// ------------------------------------------------------------------------------------------------ tables and seats
const TL = 2.2, TW = 1.15, TH = 0.76;
/** One of the numbered tables: ends and aprons of grey ash, sockets in them, coloured glass on top; six black mesh chairs, not all where they belong. */
function table(kit: WorldKit, g: GroupKit, [x, z, along]: [number, number, number], i: number, solid = true): void {
  const box = (key: DetailKey, u: number, v: number, y: number, lu: number, lv: number, h: number, c: THREE.Color, e = 0) => { const q = [x + (along ? u : v), y, z + (along ? v : u), along ? lu : lv, h, along ? lv : lu] as const; if (e) g.b(key).softBox(...q, 0, c, 0.5, 'y', e); else g.box(key, ...q, 0, c, 0.5); };
  for (const e of [-1, 1]) {
    const u = e * (TL / 2 - 0.34); box('wood', e * (TL / 2 - 0.03), 0, 0.365, 0.05, TW - 0.04, 0.71, ASH, 0.005); box('wood', 0, e * (TW / 2 - 0.15), 0.625, TL - 0.12, 0.022, 0.17, ASH);
    box('paint', u, e * (TW / 2 - 0.136), 0.625, 0.25, 0.012, 0.095, SOCKET); for (const k of [-1, 0, 1]) box('dark', u + k * 0.066, e * (TW / 2 - 0.1295), 0.625, 0.03, 0.002, 0.03, STEEL);
  }
  box('wood', 0, 0, 0.732, TL, TW, 0.028, ASH_D, 0.006); box('paint', 0, 0, 0.751, TL - 0.01, TW - 0.01, 0.011, col('#587a72'), 0.003);
  // the picture on the glass: read from one long side or from the other
  const M = g.b(GTOP), f = hash2(i, 7) > 0.5 ? 1 : -1, uv = topUV(i), v = (a: number, b: number) => { const u = a * (TL / 2 - 0.008) * f, w = b * (TW / 2 - 0.008) * f; return M.vert(x + (along ? u : w), TH, z + (along ? -w : u), 0, 1, 0, a < 0 ? uv[0] : uv[2], b < 0 ? uv[1] : uv[3]); }; M.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1));
  for (const u of [-0.47, 0.8]) g.b('paint').cylinder(x + (along ? u : 0), TH, z + (along ? 0 : u), 0.034, 0.005, 12, SOCKET);
  if (solid) kit.collision.addPolygon(rect(x - (along ? TL : TW) / 2, z - (along ? TW : TL) / 2, x + (along ? TL : TW) / 2, z + (along ? TW : TL) / 2), TH, 'wood', 'desk');
  for (const e of [-1, 1]) for (let k = -1; k <= 1; k++) {
    const r = hash2(i * 3 + k, e + 5), u = k * 0.7 + (r - 0.5) * 0.12, d = TW / 2 + 0.2 + r * 0.24 + (r > 0.86 ? 0.45 : 0); if (r < 0.05) continue;
    chairs.put(x + (along ? u : e * d), 0.014, z + (along ? e * d : u), Math.atan2(along ? 0 : -e, along ? -e : 0) + (hash2(k + 8, i * 1.7 + e) - 0.5) * (r > 0.8 ? 2.6 : 0.5));
  }
}

// ------------------------------------------------------------------------------------------------ lamps, screens, what the teams brought
function drum(g: GroupKit, x: number, z: number, s: number): void {
  const n = 28, uv = shadeUV(s), L = g.b(LAMP), D = g.b('paint'), dark = col('#6a727a'), top = z > Z1 && x < O[2] ? LOW : TOP, a0 = hash2(x, z) * 6.28, y1 = LY + LH, p = (i: number): V2 => [Math.cos(a0 + (i / n) * 6.28319), Math.sin(a0 + (i / n) * 6.28319)];
  for (let i = 0; i < n; i++) { // the strip goes round twice
    const f = (i % (n / 2)) / (n / 2), v = (k: number, y: number, t: number) => { const [c, d] = p(k); return L.vert(x + c * LR, y, z + d * LR, c, 0, d, uv[2] + (uv[0] - uv[2]) * t, y > LY ? uv[3] : uv[1]); }; L.quad(v(i + 1, LY, f + 2 / n), v(i, LY, f), v(i, y1, f), v(i + 1, y1, f + 2 / n));
  }
  D.cylinder(x, y1, z, LR + 0.003, LC, n, dark, true); D.cylinder(x, y1 + LC, z, 0.045, 0.03, 12, dark, true); D.cylinder(x, y1 + LC, z, 0.011, top - y1 - LC, 8, dark, false); D.cylinder(x, top - 0.03, z, 0.05, 0.03, 12, dark, false);
  g.lights.flatPoly(Array.from({ length: n }, (_, i): V2 => [x + p(i)[0] * (LR - 0.004), z + p(i)[1] * (LR - 0.004)]), LY + 0.012, undefined, 1, true);
}
/** Wide flat screen on a black stand with castors; (nx, nz) the way it looks; on some a team's work is still there. */
function bigScreen(kit: WorldKit, g: GroupKit, x: number, z: number, nx: number, nz: number, uv: UV4 | null): void {
  const M = g.b('metal'), at = (u: number, d: number): V2 => [x + nz * u + nx * d, z - nx * u + nz * d], bar = (a: V2, ya: number, b: V2, yb: number, w: number, t: number) => M.beam([a[0], ya, a[1]], [b[0], yb, b[1]], w, t, BLACK), lx = Math.abs(nz), lz = Math.abs(nx), q = at(0, 0.02), s = at(0, 0.0265), a = at(-0.55, -0.4), b = at(0.55, 0.34);
  for (const e of [-1, 1]) { bar(at(e * 0.09, -0.06), 0.1, at(e * 0.09, -0.06), 1.62, 0.035, 0.035); bar(at(e * 0.48, -0.36), 0.1, at(e * 0.48, 0.3), 0.1, 0.05, 0.035); for (const d of [-0.34, 0.28]) { const w = at(e * 0.48, d); M.cylinder(w[0], 0.014, w[1], 0.032, 0.07, 10, BLACK); } } bar(at(-0.48, -0.06), 0.1, at(0.48, -0.06), 0.1, 0.05, 0.035);
  g.box('metal', q[0], 0.88, q[1], lx * 0.5 + lz * 0.26, 0.02, lz * 0.5 + lx * 0.26, 0, BLACK); g.b('dark').softBox(x, 1.5, z, lx * 1.34 + lz * 0.05, 0.79, lz * 1.34 + lx * 0.05, 0, BLACK, 1, 'y', 0.01);
  if (uv) kit.signQuad(uv, s[0], 1.51, s[1], 1.28, 0.72, nx, nz, true); else pic(g.b(PANE), FULL, s[0], 1.51, s[1], 1.28, 0.72, nx, nz, col('#0d1013'));
  kit.collision.addPolygon(rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])), 1.9, 'metal', 'prop');
}
function fittings(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const S = signs.s52, c = kit.collision, F = g.b(FILM), zs = K[3];
  bigScreen(kit, g, 44.7, -94.7, 0, -1, S.code[0]); bigScreen(kit, g, 34.9, -94.7, 0, -1, null); bigScreen(kit, g, 53.1, -98.2, -1, 0, S.code[1]); bigScreen(kit, g, 62.3, -78.2, -1, 0, S.code[0]);
  // white counter with an oak top where one comes in
  { const x0 = 60.5, x1 = 62.9, z0 = -90.75, z1 = -90.1; soft(g, 'paint', x0 + 0.04, x1 - 0.04, 0.08, 1.0, z0 + 0.03, z1 - 0.03, col('#efeeea'), 'y', 0.01); g.box('dark', (x0 + x1) / 2, 0.04, (z0 + z1) / 2, x1 - x0 - 0.2, 0.08, z1 - z0 - 0.16, 0, BLACK); soft(g, 'wood', x0, x1, 1.0, 1.045, z0, z1, OAK, 'x', 0.008); c.addPolygon(rect(x0, z0, x1, z1), 1.045, 'wood', 'desk'); pieceAt('computer', 61.9, 1.046, -90.4, 0); chairs.put(61.7, 0.014, -89.5, Math.PI + 0.5); }
  // bench along the east wall: what the teams built with
  { const x0 = 62.45, x1 = K[2], z0 = -86.2, z1 = -81.8; soft(g, 'wood', x0, x1, 0.78, 0.82, z0, z1, ASH, 'z'); for (const z of [z0 + 0.03, (z0 + z1) / 2, z1 - 0.03]) soft(g, 'wood', x0 + 0.05, x1, 0, 0.78, z - 0.025, z + 0.025, ASH_D); g.box('wood', x1 - 0.06, 0.55, (z0 + z1) / 2, 0.02, 0.4, z1 - z0, 0, ASH_D); c.addPolygon(rect(x0, z0, x1, z1), 0.82, 'wood', 'desk'); for (const z of [-85.5, -83.6]) pieceAt('printer3d', 62.8, 0.822, z, -Math.PI / 2); }
  // lockers and bean bags at the south end
  for (let i = 0; i < 6; i++) pieceAt(i === 4 ? 'locker~38' : 'locker', 59.2 + i * 0.602, 0, zs - 0.26, Math.PI, i % 3 ? 0x7d8a92 : 0xc4562a); c.addPolygon(rect(58.88, zs - 0.5, 62.55, zs), 1.9, 'metal', 'prop');
  const bag = ['#c4562a', '#3d5a80', '#6d7a46', '#a83a32'].map((k) => col(k)); for (const [x, z, a, k] of [[52.7, -76.95, 2.2, 0], [53.7, -77.1, 1.2, 1], [55.0, -76.95, 0.5, 2], [26.1, -104.1, 2.4, 3], [53.3, -103.9, 3.5, 0]]) beanBag(g, c, x, z, a, bag[k]);
  // white boards, the room's name, the teams, the clock
  const board = (x: number, y: number, z: number, w: number, k: number, nx: number, nz: number) => { pieceAt(`board_white~${w}~${(w * 0.4167).toFixed(3)}`, x + nx * 0.014, y, z + nz * 0.014, Math.atan2(nx, nz)); kit.signQuad(S.boards[k], x + nx * 0.0165, y, z + nz * 0.0165, w - 0.02, w * 0.4167 - 0.02, nx, nz, false); };
  board(56.9, 1.5, zs, 2.5, 1, 0, -1); board(K[2], 1.6, -84.0, 2.7, 0, -1, 0); board(X1 - 0.165, 1.5, -101.4, 2.5, 2, -1, 0);
  g.b('paint').softBox(53.6, 2.55, zs - 0.01, 2.6, 0.62, 0.03, 0, col('#e9e7e1'), 1, 'y', 0.006); kit.signQuad(S.name, 53.6, 2.55, zs - 0.027, 2.5, 0.54, 0, -1, true); kit.signQuad(S.name, X0 + 0.02, 2.82, (W.band[0] + W.band[1]) / 2, 1.5, 0.32, 1, 0, true);
  kit.signQuad(S.teams, K[0] + 0.03, 1.55, -91.5, 2.5, 1.34, 1, 0, false); g.box('metal', K[0] + 0.01, 1.55, -91.5, 0.03, 1.4, 2.56, 0, STEEL);
  g.box('dark', LK[2] - 0.02, 1.75, -95.85, 0.08, 1.16, 2.5, 0, U.BLACK); kit.signQuad(S.clock, LK[2] - 0.065, 1.75, -95.85, 2.36, 1.07, -1, 0, true);
  // posters without frames, hung by hand: where one comes in, on the bay's wall, over the lockers
  const sheet = (x: number, y: number, z: number, k: number, nx: number, nz: number) => pic(F, posterUV(k), x, y, z, 0.48, 0.72, nx, nz);
  for (const [x, y, k] of [[59.6, 1.9, 0], [60.3, 1.62, 3], [60.95, 2.02, 5], [61.7, 1.55, 6], [62.4, 1.92, 1]]) sheet(x, y, D0 + 0.004, k, 0, 1);
  for (const [z, y, k] of [[-107.6, 1.8, 2], [-106.9, 1.55, 7], [-106.2, 1.9, 4], [-105.4, 1.62, 0]]) sheet(B[2] - 0.002, y, z, k, -1, 0);
  for (const [x, y, k] of [[59.8, 2.5, 4], [60.8, 2.45, 7], [61.8, 2.55, 2]]) sheet(x, y, zs - 0.002, k, 0, -1); for (const [z, y, k] of [[-80.6, 1.75, 1], [-79.9, 1.5, 6]]) sheet(K[2] - 0.002, y, z, k, -1, 0);
  // white fans, black loudspeakers on the beams, a red bin
  for (const [x, z] of [[33.4, -97.9], [43.4, -97.9], [33.4, -101.0], [43.6, -101.3], [51.6, -97.9], [55.2, -86.3], [59.5, -81.2]]) pieceAt('fan_ceiling', x, TOP, z, hash2(x, z) * 6, undefined, false);
  for (const [x, z, a] of [[31.0, -99.52, Math.PI], [36.4, -98.96, 0], [44.4, -99.52, Math.PI], [52.2, -98.96, 0], [56.84, -86.0, -Math.PI / 2], [57.36, -80.6, Math.PI / 2]]) pieceAt('speaker_box~0.26~0.36~0.2', x, 3.53, z, a);
  const bx = 47.4, bz = -102.45, RED = col('#b3211d'); g.b('paint').cylinder(bx, 0.014, bz, 0.17, 0.62, 24, RED, false, 0.21); g.b('paint').cylinder(bx, 0.634, bz, 0.225, 0.05, 24, RED, true, 0.2); g.box('dark', bx, 0.56, bz + 0.2, 0.2, 0.09, 0.02, 0, BLACK); c.addCircle(bx, bz, 0.22, 0.7, 'wood', 'prop');
  // cables from the tables to the columns, taped down
  const T = g.fb('dark'); for (const [x0, z0, x1, z1] of [[33.4, -100.55, 29.35, -99.6], [43.2, -98.25, 48.2, -98.7], [57.1, -81.05, 57.1, -82.95], [39.8, -100.55, 40.0, -98.25]]) { const l = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / l) * 0.05, nz = ((x1 - x0) / l) * 0.05; T.flatPoly([[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]], 0.016, col('#2b2c2e'), 1); }
}
