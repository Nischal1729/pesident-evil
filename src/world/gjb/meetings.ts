/**
 * GJB, the floor of the entrance lobby: the aisle of the MEETING ROOMS behind the admissions office's glass front. Six rooms, three on each
 * side (owner); at its south end two doors side by side: the cafeteria's in the end wall, PESU 52's in the west front (owner; pesu52.ts).
 * White piers between tall panes and doors of dark glass in black frames, a band of white squares with the room's number on each pane, dark rooms
 * behind them; next to the lobby on the west a frosted door with bronze lines and one wide window with white blinds, opposite a glazed office;
 * pairs of black panels on the piers, a sunk ceiling field with a line of light round it, grilles in it, black linked chairs back to back.
 * Sources: 2024 walk ZyeLAVjgiYk 26:22–26:48, March 2026 walk cFQAKKwyeWY 6:42–6:49, 2025 tour 6:09–6:13. Ours: the tables inside.
 */
import * as THREE from 'three';
import { itemAt } from '../dressing/furniture';
import { col, type DetailKey, type WorldKit } from '../kit';
import { GJB_L1, GJB_LOBBY as N, GJB_P52, type V2 } from '../layout';
import type { SignUVs } from '../signs';
import { fx } from './eastglass';
import { ceilingBits } from './lobbykit';
import { C, ceiling, wall } from './rooms';
import { GroupKit, rect } from './util';

const F = N.floor, SOFFIT = GJB_L1 - 0.4, LX = 59, O = N.lounge, [SX, , SZ1] = N.stair, SL = N.slat[0], [AX0, AX1] = O.aisle, H = O.ceil, AM = (AX0 + AX1) / 2;
const BASE = col('#34373a'), FRAME = col('#15171a'), SOCKET = col('#e6e4de'), STEEL = col('#c4c8ca'), BRONZE = col('#9b6a45');
/** The panes' height, the height of the doors, the depth of a room. */
const HEAD = 2.62, DEEP = 3.9;

/** Squares of frosted film on glass, a band with a jagged edge above and below; one tile is 2.4 m square. */
function frost(kit: WorldKit): DetailKey {
  const key = 'frostband' as DetailKey;
  if (!kit.mats.has(key)) {
    const n = 32, s = 16, c = document.createElement('canvas'); c.width = c.height = n * s; const g = c.getContext('2d')!; g.fillStyle = '#ffffff';
    for (let i = 0; i < n; i++) {
      const r = (i * 73 + 11) % 97, q = (i * 41 + 5) % 31, lo = 11 - (q % 4) - (r > 76 ? 4 : r > 50 ? 2 : 0), hi = 20 + (q % 3) + (r < 9 ? 8 : r < 24 ? 4 : r < 40 ? 2 : 0);
      for (let j = lo; j < hi; j++) g.fillRect(i * s + 2, (n - 1 - j) * s + 2, s - 4, s - 4);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
    kit.mats.set(key, new THREE.MeshStandardMaterial({ map: t, color: 0xcfd8d6, transparent: true, opacity: 0.72, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  }
  return key;
}
/** That band on a pane from a to b (plan); `u` = where in the pattern it starts. */
export function frostBand(g: GroupKit, a: V2, b: V2, y: number, u: number): void {
  const B = g.b(frost(g.kit)), L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, S = 2.4;
  const v = (p: V2, h: number, s: number) => B.vert(p[0], y + h, p[1], nx, 0, nz, (u + s) / S, h / S), q = [v(a, 0, 0), v(b, 0, L), v(b, S, L), v(a, S, 0)]; B.quad(q[0], q[1], q[2], q[3]);
}

export function buildMeetings(kit: WorldKit, g: GroupKit, signs: SignUVs): void {
  const c = kit.collision, z0 = O.z0 + 0.16, z1 = O.z1, [dx0, dx1] = O.south, [p0] = GJB_P52.door, zo = -102.7, zn = N.z1 + 0.05;
  // solid plinth at the lobby's height
  for (const p of [rect(LX, O.z0, SX, z1), [[SX, SZ1], [fx(SZ1), SZ1], [fx(z1), z1], [SX, z1]] as V2[]]) c.addPolygon(p, F, 'concrete', 'floor');
  g.fb('speckle').flatPoly(rect(AX0, O.z0, AX1, z1), F + 0.012, col('#8f8d88'), 2);
  ceiling(kit, rect(O.x0, O.z0, AX1 + 0.1, z1), H, C.ceiling, g);
  // walls: west as far as the way into PESU 52 (gjb/pesu52.ts), south with the glass door to the food hall
  wall(kit, [LX + 0.1, N.z1], [LX + 0.1, p0], { y0: 0, top: SOFFIT, gk: g, dadoL: null, dadoR: null });
  wall(kit, [AX0 - 0.1, z1], [SX, z1], { y0: 0, top: SOFFIT, gk: g, openings: [{ at: (dx0 + dx1) / 2 - AX0 + 0.1, w: dx1 - dx0, h: F + 2.5, kind: 'open' }] }); // its brick side and the glass leaves: foodhall.ts
  // the rooms: down the east side and back up the west one; each side begins with an office
  const back = (n: number) => (n > 0 ? LX + 0.22 : Math.min(AX1 + DEEP, SX - 0.25));
  const cut = (a: number, b: number, n: number): V2[] => Array.from({ length: n }, (_, i): V2 => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]);
  const east = cut(zn, z1 - 0.1, 3), west = cut(zo, p0, 3).reverse();
  let no = 0;
  for (const [a, b] of east) room(kit, g, signs, AX1, -1, a, b, back(-1), ++no);
  for (const [a, b] of west) room(kit, g, signs, AX0, 1, a, b, back(1), ++no);
  office(kit, g, signs, z0, zo); glassOffice(kit, g, z0, zn);
  c.addPolygon(rect(LX + 0.2, z0, AX0 + 0.06, p0), SOFFIT, 'metal', 'glazing');
  c.addPolygon(rect(AX1 - 0.06, z0, SL, zn), SOFFIT, 'metal', 'glazing'); c.addPolygon(rect(AX1 - 0.06, zn, SX, z1), SOFFIT, 'metal', 'glazing');
  // linked chairs back to back down the middle on a strip of black squares, a brochure stand at their head
  const K = col('#1d1f21'), banks = [-101.6, -98.3];
  for (let z = -102.9; z < -96.9; z += 0.64) for (const s of [-1, 1]) g.fb('polished').flatPoly(rect(AM + s * 0.34 - 0.22, z, AM + s * 0.34 + 0.22, z + 0.44), F + 0.018, K, 1);
  for (const z of banks) { for (const s of [-1, 1]) itemAt('waiting~4', AM + s * 0.36, F + 0.012, z, (s * Math.PI) / 2, 0.02); c.addPolygon(rect(AM - 0.76, z - 1.25, AM + 0.76, z + 1.25), 0.95, 'metal', 'prop', F); }
  brochures(kit, g, signs, AM, -103.45);
  // ceiling: the field with its line of light, grilles in it, round lamps along the walls
  const t0 = z0 + 1.2, t1 = z1 - 1.5, tx0 = AX0 + 1.05, tx1 = AX1 - 1.05, W = C.white;
  for (const x of [tx0, tx1]) { g.light(x, H - 0.05, (t0 + t1) / 2, 0.09, 0.04, t1 - t0); kit.box('white', x + (x < AM ? -0.16 : 0.16), H - 0.08, (t0 + t1) / 2, 0.22, 0.16, t1 - t0 + 0.4, 0, W); }
  for (const z of [t0, t1]) { g.light(AM, H - 0.05, z, tx1 - tx0, 0.04, 0.09); kit.box('white', AM, H - 0.08, z + (z < -99 ? -0.16 : 0.16), tx1 - tx0 + 0.4, 0.16, 0.22, 0, W); }
  for (let i = 0, z = t0 + 1.7; z < t1 - 1; i++, z += 1.75) grille(g, AM + (i % 2 ? 0.95 : -0.95), z);
  const lamps: V2[] = []; for (let z = z0 + 1.3; z < z1 - 0.8; z += 2.15) lamps.push([AX0 + 0.5, z], [AX1 - 0.5, z]);
  ceilingBits(g, H, lamps, [[AM, -100.6], [AM, -94.9]], [[AM + 0.3, -102.4], [AM - 0.3, -96.7]]);
  for (const z of [-103.4, -98.6, -93.8]) kit.lampPoints.push(new THREE.Vector3(AM, H - 0.5, z));
  // end wall: the big screen, sockets low on the wall
  const zs = z1 - 0.1, sx = (AX0 + dx0) / 2 - 0.05; g.b('dark').softBox(sx, F + 1.72, zs - 0.03, 2.5, 1.45, 0.06, 0, col('#101214'), 1, 'z', 0.01); kit.box('stone', (AX0 + dx0) / 2, F + 0.17, zs - 0.02, dx0 - AX0, 0.34, 0.04, 0, BASE, 0.5);
  for (const x of [sx - 0.5, sx + 0.7]) g.box('paint', x, F + 0.2, zs - 0.045, 0.09, 0.09, 0.012, 0, SOCKET);
}

/** Opposite the blinds: two tall panes with the squares on them, dark behind. */
function glassOffice(kit: WorldKit, g: GroupKit, za: number, zb: number): void {
  const x = AX1, W0 = C.white, A: V2 = [za + 0.5, za + 2.5], B: V2 = [za + 3.1, za + 5.1], fr = (y0: number, y1: number, a: number, b: number) => g.box('metal', x - 0.01, F + (y0 + y1) / 2, (a + b) / 2, 0.11, y1 - y0, b - a, 0, FRAME);
  kit.box('white', x, F + (HEAD + H - F) / 2, (za + zb) / 2, 0.1, H - F - HEAD, zb - za, 0, W0); kit.box('stone', x, F + 0.17, (za + zb) / 2, 0.15, 0.36, zb - za, 0, BASE, 0.5);
  for (const [a, b] of [[za, A[0]], [A[1], B[0]], [B[1], zb]]) kit.box('white', x, F + HEAD / 2, (a + b) / 2, 0.1, HEAD, b - a, 0, W0);
  for (const [i, [a, b]] of [A, B].entries()) {
    for (const q of [a, (a + b) / 2 - 0.022, b - 0.045]) fr(0.36, HEAD, q, q + 0.045); fr(HEAD - 0.045, HEAD, a, b); fr(0.36, 0.405, a, b);
    g.pane([x, b], [x, a], F + 0.36, F + HEAD); frostBand(g, [x - 0.012, b - 0.05], [x - 0.012, a + 0.05], F + 0.05, 0.35 + i * 1.1);
  }
  panels(g, x - 0.05, -1, B[1] + 0.48);
  g.box('glass', x + 0.03, F + (0.36 + HEAD) / 2, (A[0] + B[1]) / 2, 0.02, HEAD - 0.36, B[1] - A[0], 0, col('#39424a')); // (the granite of the lobby's wall stands right behind)
}

/** One room: pane, door and pane between white piers on the side `n` of its rooms' wall at x; inside it lies dark, a table with chairs. */
function room(kit: WorldKit, g: GroupKit, signs: SignUVs, x: number, n: number, za: number, zb: number, xb: number, no: number): void {
  const L = zb - za, W0 = C.white, m = (za + zb) / 2, face = x + n * 0.05;
  const dw = 0.92, pw = Math.min(0.72, (L - 1.6) / 2), gap = (L - 2 * pw - dw) / 4, A: V2 = [za + gap, za + gap + pw], D: V2 = [A[1] + gap, A[1] + gap + dw], B: V2 = [D[1] + gap, D[1] + gap + pw];
  const open: [number, number, number][] = [[A[0], A[1], 0.36], [D[0], D[1], 0], [B[0], B[1], 0.36]];
  kit.box('white', x, F + (HEAD + H - F) / 2, m, 0.1, H - F - HEAD, L, 0, W0);
  let z = za; for (const [a, b] of [...open, [zb, zb]]) { if (a - z > 0.02) { kit.box('white', x, F + HEAD / 2, (z + a) / 2, 0.1, HEAD, a - z, 0, W0); } z = b; }
  for (const [a, b] of [[za, D[0]], [D[1], zb]]) { kit.box('stone', x, F + 0.17, (a + b) / 2, 0.15, 0.36, b - a, 0, BASE, 0.5); }
  const fr = (y0: number, y1: number, a: number, b: number) => g.box('metal', x + n * 0.01, F + (y0 + y1) / 2, (a + b) / 2, 0.11, y1 - y0, b - a, 0, FRAME);
  open.forEach(([a, b, y], i) => {
    for (const q of [a, b - 0.045]) fr(y, HEAD, q, q + 0.045); fr(HEAD - 0.045, HEAD, a, b); if (y) fr(y, y + 0.045, a, b);
    g.pane([x, a], [x, b], F + y, F + HEAD); frostBand(g, n > 0 ? [x + 0.012, a + 0.05] : [x - 0.012, b - 0.05], n > 0 ? [x + 0.012, b - 0.05] : [x - 0.012, a + 0.05], F + 0.05, (no * 0.525 + i * 0.975) % 2.4);
    if (i !== 1) return;
    const h = n > 0 ? D[1] - 0.14 : D[0] + 0.14; g.b('metal').beam([face + n * 0.055, F + 0.86, h], [face + n * 0.055, F + 1.4, h], 0.026, 0.026, STEEL); for (const q of [0.94, 1.32]) g.box('metal', face + n * 0.02, F + q, h, 0.07, 0.02, 0.02, 0, STEEL);
    fr(0, 0.07, a, b);
  });
  // number in the band of the first pane, a small plate over the door, now and then a pair of black panels on a pier, switches beside the door
  kit.signQuad(signs.s52.nums[no - 1], x + n * 0.02, F + 1.42, (A[0] + A[1]) / 2, 0.3, 0.19, n, 0, false);
  kit.signQuad(signs.s52.meet[no - 1], face + n * 0.008, F + HEAD + 0.14, (D[0] + D[1]) / 2, 0.52, 0.16, n, 0, false);
  if (no % 3 === 2) panels(g, face, n, (A[1] + D[0]) / 2);
  const sw = (D[1] + B[0]) / 2; g.box('paint', face + n * 0.006, F + 1.3, sw, 0.012, 0.09, 0.15, 0, SOCKET); g.box('paint', face + n * 0.012, F + 1.3, sw, 0.01, 0.055, 0.1, 0, col('#cfcdc6'));
  // inside
  const xi = x - n * 0.05, xm = (xi + xb) / 2, d = Math.abs(xb - xi), G = col('#8f9291');
  g.fb('polished').flatPoly(rect(Math.min(xi, xb), za, Math.max(xi, xb), zb), F + 0.01, col('#6d6f70'), 2); g.box('white', xm, F + 2.95, m, d, 0.04, L, 0, G, 0.5);
  g.box('white', xb, F + 1.48, m, 0.04, 2.96, L, 0, G, 0.5); for (const q of [za + 0.03, zb - 0.03]) g.box('white', xm, F + 1.48, q, d, 2.96, 0.04, 0, G, 0.5);
  if (d > 1.6) { const y = F + 0.012; itemAt('table_oak~1.9~0.85', xm, y, m, Math.PI / 2, 0.04); for (const q of [-0.5, 0.5]) for (const k of [-1, 1]) itemAt('chair_office', xm + k * 0.78, y, m + q, (-k * Math.PI) / 2, 0.5); }
}

/** The unit beside the lobby on the west: a frosted door with four bronze lines, light behind it; a wide window with its blinds down. */
function office(kit: WorldKit, g: GroupKit, signs: SignUVs, za: number, zb: number): void {
  const x = AX0, face = x + 0.05, D: V2 = [za + 0.28, za + 1.22], W: V2 = [za + 1.78, zb - 0.55], W0 = C.white, wall1 = (a: number, b: number, y0: number, y1: number) => kit.box('white', x, F + (y0 + y1) / 2, (a + b) / 2, 0.1, y1 - y0, b - a, 0, W0);
  wall1(za, zb, HEAD, H - F); wall1(za, D[0], 0, HEAD); wall1(D[1], W[0], 0, HEAD); wall1(W[1], zb, 0, HEAD); wall1(W[0], W[1], 0, 0.36);
  for (const [a, b] of [[za, D[0]], [D[1], zb]]) kit.box('stone', x, F + 0.17, (a + b) / 2, 0.15, 0.36, b - a, 0, BASE, 0.5);
  const fr = (y0: number, y1: number, a: number, b: number) => g.box('metal', x + 0.01, F + (y0 + y1) / 2, (a + b) / 2, 0.11, y1 - y0, b - a, 0, FRAME);
  for (const [[a, b], y] of [[D, 0], [W, 0.36]] as [V2, number][]) { for (const q of [a, b - 0.05]) fr(y, HEAD, q, q + 0.05); fr(HEAD - 0.05, HEAD, a, b); if (y) fr(y, y + 0.05, a, b); }
  // (light stands behind both: paint that glows a little)
  g.box('paint', x - 0.02, F + HEAD / 2, (D[0] + D[1]) / 2, 0.02, HEAD - 0.06, D[1] - D[0] - 0.08, 0, col('#d5ddd8')); for (let k = 0; k < 4; k++) g.box('metal', x - 0.006, F + 1.5 + k * 0.075, (D[0] + D[1]) / 2, 0.006, 0.022, D[1] - D[0] - 0.12, 0, BRONZE);
  g.b('metal').beam([face + 0.05, F + 0.86, D[1] - 0.15], [face + 0.05, F + 1.4, D[1] - 0.15], 0.026, 0.026, STEEL); for (const q of [0.94, 1.32]) g.box('metal', face + 0.015, F + q, D[1] - 0.15, 0.07, 0.02, 0.02, 0, STEEL);
  g.box('dark', x - 0.05, F + 1.5, (W[0] + W[1]) / 2, 0.02, 2.24, W[1] - W[0], 0, col('#30373a')); g.pane([x + 0.02, W[0]], [x + 0.02, W[1]], F + 0.36, F + HEAD);
  for (let y = 0.44; y < HEAD - 0.1; y += 0.05) g.b('paint').beam([x - 0.022, F + y, W[0] + 0.06], [x - 0.022, F + y, W[1] - 0.06], 0.012, 0.043, col('#dde1dc')); // the slats of the blinds
  g.box('paint', x - 0.02, F + HEAD - 0.09, (W[0] + W[1]) / 2, 0.045, 0.06, W[1] - W[0] - 0.1, 0, col('#dde1dc')); for (const q of [0.3, 0.7]) g.box('paint', x - 0.012, F + 1.5, W[0] + (W[1] - W[0]) * q, 0.004, 2.1, 0.018, 0, col('#c8cdc8'));
  const sw = (D[1] + W[0]) / 2; g.box('paint', face + 0.006, F + 1.3, sw, 0.012, 0.09, 0.2, 0, SOCKET); kit.signQuad(signs.officeName, face + 0.008, F + 2.1, sw, 0.46, 0.06, 1, 0, false);
  panels(g, face, 1, zb - 0.27); kit.lampPoints.push(new THREE.Vector3(61.2, H - 0.6, (za + zb) / 2));
}

/** Two flat black boxes, one over the edge of the other, on a pier (26:25, 26:32: what they are is not seen). */
function panels(g: GroupKit, face: number, n: number, z: number): void {
  const K = col('#17191b'); g.b('dark').softBox(face + n * 0.035, F + 1.72, z - 0.13, 0.05, 0.66, 0.36, 0, K, 1, 'x', 0.006); g.b('dark').softBox(face + n * 0.06, F + 1.98, z + 0.13, 0.05, 0.66, 0.34, 0, col('#1d2022'), 1, 'x', 0.006);
}

/** Long outlet of the air conditioning: a white frame, dark slits between its blades. */
function grille(g: GroupKit, x: number, z: number): void {
  const W = col('#e4e3de'); g.box('dark', x, H - 0.008, z, 0.4, 0.01, 0.98, 0, col('#26292b')); for (const s of [-1, 1]) { g.box('paint', x + s * 0.21, H - 0.016, z, 0.05, 0.026, 1.06, 0, W); g.box('paint', x, H - 0.016, z + s * 0.505, 0.42, 0.026, 0.05, 0, W); }
  for (let k = -3; k <= 3; k++) g.box('paint', x + k * 0.052, H - 0.016, z, 0.018, 0.02, 0.97, 0, W);
}

/** Stand of black wire with three trays, a sheet with a round mark in each, leaning back (26:25, 26:32). */
function brochures(kit: WorldKit, g: GroupKit, signs: SignUVs, x: number, z: number): void {
  const K = col('#17191b'), B = g.b('metal'), y = F + 0.012;
  for (const s of [-1, 1]) { B.beam([x + s * 0.2, y + 0.02, z - 0.16], [x + s * 0.2, y + 1.36, z + 0.16], 0.018, 0.018, K); B.beam([x + s * 0.2, y + 1.1, z + 0.1], [x + s * 0.2, y + 0.01, z + 0.3], 0.014, 0.014, K); B.beam([x + s * 0.2, y + 0.012, z - 0.2], [x + s * 0.2, y + 0.012, z + 0.32], 0.018, 0.018, K); }
  for (let k = 0; k < 3; k++) {
    const h = y + 0.16 + k * 0.4, q = z - 0.125 + k * 0.096; kit.signQuad(signs.s52.sheet, x, h + 0.19, q - 0.02, 0.33, 0.31, 0, -1, false); g.box('paint', x, h + 0.19, q - 0.012, 0.335, 0.315, 0.008, 0, col('#d9d8d2'));
    for (const [yy, d] of [[h, 0.05], [h + 0.07, 0.05], [h + 0.37, 0]]) B.beam([x - 0.2, yy, q - d], [x + 0.2, yy, q - d], 0.01, 0.01, K); for (const s of [-1, 1]) B.beam([x + s * 0.2, h, q - 0.05], [x + s * 0.2, h, q + 0.01], 0.01, 0.01, K);
  }
  kit.collision.addPolygon(rect(x - 0.24, z - 0.22, x + 0.24, z + 0.3), 1.3, 'metal', 'prop', F);
}
