import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { pieceAt } from '../dressing/furniture';
import { col, type DetailKey, type WorldKit } from '../kit';
import { GJB_AUDI as A, GJB_G, GJB_L1, GJB_SOUTH, type V2 } from '../layout';
import { mainsPowered } from '../materials';
import { glowTexture, type OperaArt } from './operaArt';
import { dot, hash, OC, OperaKit, seal, sees, shade, type P3 } from './operaKit';
import { tube } from './sculpt';
import { SEAT_PITCH, seatField, type Seat } from './operaSeats';
import { carve, rect } from './util';

/**
 * "Audi 1A", one of the small halls on the ground floor (the owner: "the one with red/orange seats are smaller auditoriums in GJB
 * ground floor"), after the seat maker's film 3:09–4:47: one block of 23 leather seats a row between two stepped aisles, a cross
 * aisle with a railing of black fretwork, wood all round, frames of white light every 2.5 m, little bronze readers on the walls, a low
 * stage with a dark screen. It lies under the Opera House (layout.ts GJB_AUDI). The lobby in front of it, which halls 1B, 2A and 2B share, the
 * corridor to the yard and the stair up to the Opera House's foyer are ours: no picture of them was found (reference/GJB_PLAN.md).
 */
const W = A.half, WT = W + A.wall, C = A.ceil, H1 = 0.85, MID = A.mid, UP = A.up;
const PORTALS = [3.8, 6.4, 8.95, 11.55, 13.9, 16.4, 18.95, 21.5, 24.1];
const P = {
  wall: col('#a56f4f'), ceil: col('#8c5843'), back: col('#cc8a60'), dk: col('#3d2c22'), rib: col('#14110f'), bronze: col('#2c3833'), nose: col('#a9adad'),
  cream: col('#d8cfbd'), dado: col('#77736c'), floor: col('#b9b4a9'), band: col('#4a4c50'), corr: col('#c9c7bf'), corrLo: col('#77838a'), steel: col('#aeb2b5'),
};
const LEATHER = { seat: col('#b95d2e'), lt: col('#c86c3a'), dk: col('#5c2f1a'), shell: (k: number) => (k > 0.9 ? col('#b95d2e') : col('#1b1c1f')), arm: col('#d0a878'), crest: col('#c86c3a'), rim: col('#171b30') };
const sgn = [1, -1] as const;

export function buildAudi(kit: WorldKit, art: OperaArt): void {
  solids(kit);
  hall(kit, art);
  lobby(kit, art);
}

// ------------------------------------------------------------------------------------------------ what was solid ground below the Quad's level
function solids(kit: WorldKit): void {
  const c = kit.collision, L1 = GJB_L1, tag = 'bld:gjb_south', [lx0, lz0, lx1, lz1] = A.lobby, [sx0, , sx1, sz1] = A.spine, add = (p: V2[], h: number, y = 0) => c.addPolygon(p, h, 'concrete', tag, y), zb = A.edge - A.back, zs = A.edge - A.stage, x1 = A.cx + W;
  add([[19, -10], [lx0, -10], [lx0, lz1], [sx0, lz1], [sx0, 43.06], [20.4, 43.1], [18.5, 16]], L1); add([[sx0, sz1], [A.shutter[0], sz1], [A.shutter[0], 43.05], [sx0, 43.06]], L1);
  add([[x1, lz1], [lx1, lz1], [lx1, -10], [72, -10], [72, 22.2], [75, 22.2], [75, 39.2], [GJB_SOUTH.split, 39.2], [GJB_SOUTH.split, 42.32], [sx1, 43.0], [sx1, zs], [x1, zs]], L1);
  // walls round the hall with the side door and the two upper ones
  const [d0, d1] = [A.edge - A.side[1], A.edge - A.side[0]], U = [[A.cx - A.upper[1], A.cx - A.upper[0]], [A.cx + A.upper[0], A.cx + A.upper[1]]];
  for (const [a, b] of [[lz1, d0], [d1, zs]]) add(rect(sx1, a, A.cx - W, b), L1); add(rect(sx1, d0, A.cx - W, d1), L1 - 2.35, 2.35);
  add(rect(U[0][1], lz1, U[1][0], zb), L1); for (const [a, b] of U) { add(rect(a, lz1, b, zb), UP); add(rect(a, lz1, b, zb), L1 - UP - 2.35, UP + 2.35); }
  // the slab over all of it, open above the stair
  const S = A.stair, well = [S.open, S.z[0], S.head, S.z[1]];
  for (const r of [...carve([lx0, lz0, lx1, lz1], [well]), [sx0, lz1, x1, zs], [sx0, zs, sx1, 43.05]]) c.addPolygon(rect(r[0], r[1], r[2], r[3]), L1 - C - 0.1, 'concrete', 'landing', C + 0.1);
  c.addPolygon(rect(A.link[0], A.link[1], A.link[2], A.link[3]), L1 - 2.7, 'concrete', 'podium', 2.7);
}

// ------------------------------------------------------------------------------------------------ the hall
function hall(kit: WorldKit, art: OperaArt): void {
  const k = new OperaKit(kit, false, A), decal = new GeoBuffer(), exits = new GeoBuffer(), glow = new GeoBuffer(), lines = new GeoBuffer(), dots = new GeoBuffer(), halo = new GeoBuffer({ color: true }), TB = A.back, F = A.front, R = A.rear, SW = A.seats, seats: Seat[] = [];
  const SB0 = A.stage, X = (e: number, a: number, b: number): [number, number] => [Math.min(e * a, e * b), Math.max(e * a, e * b)];
  // ---- floor: flat in front, a slow rise in even low steps, the cross aisle, the steep rear block, the walkway along the back wall
  k.flat('polished', -W, W, 0, F.t, 0.035, OC.graniteDk);
  k.bx('granite', -W, W, 2.35, 2.75, 0, 0.039, P.nose);
  const row = (t: number, d: number, h: number, prev: number, n: number) => {
    k.solid(-SW, SW, t, t + d, 0, h, 'opera:tier'); k.bx('granite', -SW - 0.06, SW + 0.06, t, t + d, prev - 0.04, h, OC.tread); k.solid(-SW, SW, t, t + d, h - 0.02, h + 0.86, 'chair', 'wood');
    const c = Math.floor((SW * 2 + 0.02) / SEAT_PITCH), pad = (SW * 2 - c * SEAT_PITCH) / 2; for (let i = 0; i < c; i++) seats.push({ s: -SW + pad + (i + 0.5) * SEAT_PITCH, t: t + 0.6, h });
    for (const e of sgn) k.pic(decal, art.audiRows[n], e * (SW + 0.045), t + 0.62, h + 0.5, 0.11, 0.07, e, 0);
  };
  for (let i = 0; i < F.n; i++) row(F.t + i * F.d, F.d, F.rise * (i + 1), F.rise * i, i);
  for (let i = 0; i < R.n; i++) row(R.t + i * R.d, R.d, MID + R.rise * (i + 1), MID + R.rise * i, i + F.n);
  const tF = F.t + F.n * F.d, tR = R.t + R.n * R.d;
  k.solid(-W, W, tF, R.t, 0, MID, 'landing'); k.bx('polished', -W, W, tF, R.t + 0.02, MID - 0.1, MID + 0.003, OC.graniteDk); k.solid(-W, W, tR, TB, 0, UP, 'landing'); k.bx('polished', -W, W, tR - 0.02, TB, UP - 0.12, UP + 0.003, OC.graniteDk);
  for (const e of sgn) {
    const [s0, s1] = X(e, SW + 0.06, W);
    k.ramp(s0, s1, F.t, tF, 0, MID, Infinity); k.ramp(s0, s1, R.t, tR, MID, UP, Infinity);
    for (let i = 0; i < F.n; i++) { const t = F.t + i * F.d, h = F.rise * (i + 1); k.bx('polished', s0, s1, t, t + F.d, h - F.rise - 0.05, h + 0.002, OC.granite); k.bx('granite', s0, s1, t - 0.004, t + 0.34, h - 0.06, h + 0.008, P.nose); }
    for (let i = 0; i < R.n * 2; i++) { const t = R.t + (i * R.d) / 2, h = MID + ((i + 1) * R.rise) / 2; k.bx('polished', s0, s1, t, t + R.d / 2 + 0.01, h - R.rise, h, OC.granite); k.bx('granite', s0, s1, t - 0.004, t + 0.07, h - 0.05, h + 0.006, P.nose); }
  }
  // ---- railing of black fretwork along the front of the rear block
  { const t = R.t - 0.05, b = MID, B = (s0: number, s1: number, h0: number, h1: number) => k.bx('metal', s0, s1, t - 0.016, t + 0.016, b + h0, b + h1, P.rib), n = 12, w = (SW * 2) / n;
    B(-SW, SW, 0.84, 0.88); B(-SW, SW, 0.66, 0.685); B(-SW, SW, 0.08, 0.105);
    for (let i = 0; i <= n; i++) { const s = -SW + i * w; k.bx('metal', s - 0.022, s + 0.022, t - 0.022, t + 0.022, b, b + 0.88, P.rib); if (i === n) break; const m = s + w / 2; for (const q of [-0.2, 0.2]) { B(m + q - 0.012, m + q + 0.012, 0.1, 0.67); } for (const h of [0.26, 0.5]) B(m - 0.2, m + 0.2, h, h + 0.024); B(s, m - 0.2, 0.37, 0.394); B(m + 0.2, s + w, 0.37, 0.394); }
    k.kit.collision.addSegment(k.xz(-SW, t), k.xz(SW, t), 0.08, 0.95, 'metal', 'rail', MID); }

  // ---- walls and ceiling: fine upright boards; ribs with the frames of light
  const floorAt = (t: number) => (t < F.t ? 0 : t < tF ? (MID * (t - F.t)) / (tF - F.t) : t < R.t ? MID : t < tR ? MID + ((UP - MID) * (t - R.t)) / (tR - R.t) : UP);
  const cuts = [A.stage, 0, ...PORTALS, TB];
  for (const e of sgn) {
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1], b = cuts[i], n = 2 * Math.round((b - a) / 2.5) + 1, side = e > 0 && i === 2;
      for (let j = 0; j < n; j++) { const u = a + ((b - a) * j) / n, v = a + ((b - a) * (j + 1)) / n, c = shade(P.wall, 0.92 + 0.16 * hash(i * 7 + j, e)), put = (p: number, q: number, lo: number) => { if (q - p > 0.01) k.face('wood', [[e * W, p + 0.004, lo], [e * W, q - 0.004, lo], [e * W, q - 0.004, C], [e * W, p + 0.004, C]], [-e, 0, 0], c, 1); };
        if (side) { const [d0, d1] = A.side; put(u, Math.min(v, d0), 0); put(Math.max(u, d0), Math.min(v, d1), 2.35); put(Math.max(u, d1), v, 0); } else put(u, v, 0); }
    }
    k.face('dark', [[e * (W + 0.02), A.stage, 0], [e * (W + 0.02), A.side[0] * +(e > 0), 0], [e * (W + 0.02), A.side[0] * +(e > 0), C + 0.04], [e * (W + 0.02), A.stage, C + 0.04]], [-e, 0, 0], P.rib); k.face('dark', [[e * (W + 0.02), e > 0 ? A.side[1] : 0, 0], [e * (W + 0.02), TB, 0], [e * (W + 0.02), TB, C + 0.04], [e * (W + 0.02), e > 0 ? A.side[1] : 0, C + 0.04]], [-e, 0, 0], P.rib);
    if (e > 0) k.face('dark', [[W + 0.02, A.side[0] - 0.02, 2.36], [W + 0.02, A.side[1] + 0.02, 2.36], [W + 0.02, A.side[1] + 0.02, C + 0.04], [W + 0.02, A.side[0] - 0.02, C + 0.04]], [-1, 0, 0], P.rib);
    // steps of light beside the aisles
    for (let t = 2.9; t < TB - 1; t += 1.86) { const q = e * (W - 0.012), h = floorAt(t) + 0.34; square(dots, k, q, t, h, 0.05, -e); }
    // two closed doors at the cross aisle
    shut(k, e * W, (tF + R.t) / 2, MID, -e, 0, 1.7);
  }
  for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i]; for (let j = 0; j < 9; j++) { const s0 = -W + (j * 2 * W) / 9, s1 = -W + ((j + 1) * 2 * W) / 9; k.face('wood', [[s0 + 0.004, a, C], [s1 - 0.004, a, C], [s1 - 0.004, b, C], [s0 + 0.004, b, C]], [0, 0, -1], shade(P.ceil, 0.92 + 0.16 * hash(i, j)), 1); } }
  k.face('dark', [[-W - 0.06, A.stage, C + 0.02], [W + 0.06, A.stage, C + 0.02], [W + 0.06, TB, C + 0.02], [-W - 0.06, TB, C + 0.02]], [0, 0, -1], P.rib); k.face('dark', [[-W, A.stage - 0.02, H1], [W, A.stage - 0.02, H1], [W, A.stage - 0.02, C], [-W, A.stage - 0.02, C]], [0, 1, 0], P.rib);
  PORTALS.forEach((t, i) => {
    const dead = i === 4, D = 0.13, g = (q: P3[], n: P3) => { const id = q.map((w) => { const p = k.p(...w); return lines.vert(p[0], p[1], p[2], -n[0], n[2], -n[1], 0, 0); }); lines.quad(id[0], id[1], id[2], id[3]); lines.quad(id[3], id[2], id[1], id[0]); };
    for (const e of sgn) { k.bx('dark', ...X(e, W - D, W), t, t + 0.1, floorAt(t), C, P.rib); if (!dead) g([[e * (W - 0.07), t - 0.006, floorAt(t) + 0.05], [e * (W - 0.004), t - 0.006, floorAt(t) + 0.05], [e * (W - 0.004), t - 0.006, C - 0.004], [e * (W - 0.07), t - 0.006, C - 0.07]], [0, -1, 0]); }
    k.bx('dark', -W, W, t, t + 0.1, C - D, C, P.rib); if (!dead) g([[-W + 0.07, t - 0.006, C - 0.07], [W - 0.07, t - 0.006, C - 0.07], [W - 0.004, t - 0.006, C - 0.004], [-W + 0.004, t - 0.006, C - 0.004]], [0, -1, 0]);
    if (dead) return; // one frame in the film is dark as well
    const hc = new THREE.Color(0.2, 0.185, 0.17), L = 1.0, put = (q: P3[], U: [number, number][]) => { const id = q.map((w, j) => { const p = k.p(...w); return halo.vert(p[0], p[1], p[2], 0, 1, 0, U[j][0], U[j][1], hc); }); halo.quad(id[0], id[1], id[2], id[3]); halo.quad(id[3], id[2], id[1], id[0]); };
    for (const e of sgn) put([[e * (W - 0.012), t - L, floorAt(t)], [e * (W - 0.012), t, floorAt(t)], [e * (W - 0.012), t, C], [e * (W - 0.012), t - L, C]], [[0.004, 0], [0.25, 0], [0.25, 1], [0.004, 1]]);
    put([[-W, t - L, C - 0.012], [-W, t, C - 0.012], [W, t, C - 0.012], [W, t - L, C - 0.012]], [[0.004, 0], [0.25, 0], [0.25, 1], [0.004, 1]]);
  });
  const bays = [1.9, ...PORTALS.map((t, i) => (t + (PORTALS[i + 1] ?? TB)) / 2)]; for (const t of bays) for (const s of [-6.65, -4.75, -2.85, -0.95, 0.95, 2.85, 4.75, 6.65]) dot(dots, k, s, t, C - 0.014, 0.07);
  // the lamps nearest to a wall throw a cone of light on it
  { const hc = new THREE.Color(0.3, 0.235, 0.17), U = [[0.504, 1], [0.996, 1], [0.996, 0], [0.504, 0]], cone = (q: P3[]) => { const id = q.map((w, j) => { const p = k.p(...w); return halo.vert(p[0], p[1], p[2], 0, 1, 0, U[j][0], U[j][1], hc); }); halo.quad(id[0], id[1], id[2], id[3]); halo.quad(id[3], id[2], id[1], id[0]); };
    for (const e of sgn) for (const t of bays) { const q = e * (W - 0.014), h = floorAt(t) + 0.4, w = Math.min(1.15, t - 0.9); cone([[q, t - w, C], [q, t + w, C], [q, t + w, h], [q, t - w, h]]); }
    for (const s of [-5.6, -3.4, 3.4, 5.6, -1.2, 1.2]) cone([[s - 1.1, SB0 + 0.014, 4.95], [s + 1.1, SB0 + 0.014, 4.95], [s + 1.1, SB0 + 0.014, H1], [s - 1.1, SB0 + 0.014, H1]]); for (const e of sgn) cone([[e * 7.6 - 0.9, -1.288, C], [e * 7.6 + 0.9, -1.288, C], [e * 7.6 + 0.9, -1.288, H1], [e * 7.6 - 0.9, -1.288, H1]]); for (const s of [-4, -2, 0, 2, 4]) cone([[s - 1, TB - 0.014, C], [s + 1, TB - 0.014, C], [s + 1, TB - 0.014, UP], [s - 1, TB - 0.014, UP]]); }
  // small bronze figures reading on the walls, cameras
  for (const e of sgn) { [[5.2, 2.75], [7.6, 2.5], [10.3, 3.0], [12.7, 2.65]].forEach(([t, h], i) => reader(k, e, t, h, (i + (e > 0 ? 0 : 2)) % 4)); k.bx('plaster', ...X(e, W - 0.34, W - 0.06), 3.05, 3.17, 3.3, 3.42, OC.white); k.bx('metal', ...X(e, W - 0.1, W), 3.08, 3.14, 3.22, 3.34, OC.steel); }

  // ---- back wall: three panels, a monitor for the speaker, the upper doors
  const ops = sgn.map((e) => X(e, A.upper[0], A.upper[1]));
  k.bx('wood', ops[1][1], ops[0][0], TB, TB + 0.03, UP, C, P.wall); for (let s = -5; s < 5.5; s += 2.5) k.bx('dark', s, s + 0.02, TB - 0.006, TB, UP, C, P.dk); k.bx('dark', -1.05, 1.05, TB - 0.09, TB, UP + 1.25, UP + 2.35, OC.black); k.bx('metal', -1.09, 1.09, TB - 0.08, TB, UP + 1.21, UP + 2.39, OC.rail);
  for (const [i, [a, b]] of ops.entries()) { const e = i ? -1 : 1; k.bx('wood', a, b, TB, TB + 0.06, UP + 2.35, C, P.wall); k.bx('dark', a, b, TB, TB + 0.4, UP + 2.33, UP + 2.37, P.dk); k.bx('wood', ...X(e, A.upper[0] - 0.08, A.upper[0]), TB - 0.03, TB + 0.42, UP, UP + 2.4, P.dk); k.pic(exits, art.exit, (a + b) / 2, TB, UP + 2.53, 0.5, 0.21, 0, -1, 0.03); k.bx('polished', a, b, TB - 0.02, TB + 0.42, UP - 0.1, UP + 0.004, OC.graniteDk); }

  // ---- the stage: boards with a light edge, five low steps at both ends, piers with round corners, the beam over it, the screen
  const SB = A.stage; k.solid(-W, W, SB, 0, 0, H1, 'landing', 'wood'); k.flat('wood', -W, W, SB, 0, H1 + 0.004, shade(OC.oak, 0.92), false, 1); k.bx('dark', -W, W, -0.03, 0, 0, H1 - 0.16, P.rib); k.bx('wood', -W, W, -0.05, 0.05, H1 - 0.17, H1 + 0.006, OC.oak); for (const s of [-4.4, 0, 4.4]) k.bx('metal', s - 0.3, s + 0.3, -0.42, -0.2, H1 + 0.004, H1 + 0.011, col('#8a7440'));
  for (const e of sgn) {
    const [s0, s1] = X(e, SW + 0.06, W); k.ramp(s0, s1, 1.2, 0, 0, H1, Infinity); for (let i = 0; i < 5; i++) { k.bx('polished', s0, s1, 0, 1.2 - i * 0.24, i * 0.17, (i + 1) * 0.17, OC.graniteDk); k.bx('granite', s0, s1, 1.14 - i * 0.24, 1.205 - i * 0.24, (i + 1) * 0.17 - 0.04, (i + 1) * 0.17 + 0.005, P.nose); }
    k.bx('wood', ...X(e, 6.9, W), -2.3, -1.3, H1, C, P.back); k.tube('wood', e * 6.9, -1.8, 0.5, H1, C, P.back, 20); k.solid(...X(e, 6.4, W), -2.3, -1.3, H1, C);
    k.bx('wood', ...X(e, 7.0, 7.1), SB, -2.3, H1, C, P.back); k.solid(...X(e, 7.0, W), SB, -2.3, H1, C);
    { const q = k.p(e * 6.75, 0.375, 4.88); pieceAt(`speaker_hung~1.1~0.55~0.45~${(C - 4.88).toFixed(2)}`, q[0], q[1], q[2], A.turn > 0 ? 0 : Math.PI, undefined, false); } // loudspeaker on its ropes
  }
  k.bx('dark', ...X(-1, 6.96, 7.0), -4.9, -3.8, H1, H1 + 2.2, P.dk); // (a door behind the left pier)
  k.bx('wood', -W, W, -1.65, -1.3, 4.35, C, shade(P.back, 0.9)); k.solid(-W, W, -1.65, -1.3, 4.35, C); k.flat('wood', -7.0, 7.0, SB, -1.65, 4.95, P.ceil, true); k.face('dark', [[-5, -1.67, 4.4], [5, -1.67, 4.4], [5, -2.5, 4.9], [-5, -2.5, 4.9]], [0, 0, -1], P.rib);
  { const q: P3[] = [[-4.2, -1.9, 4.44], [4.2, -1.9, 4.44], [4.2, -2.06, 4.52], [-4.2, -2.06, 4.52]], id = q.map((w) => { const p = k.p(...w); return lines.vert(p[0], p[1], p[2], 0, -1, 0, 0, 0); }); lines.quad(id[0], id[1], id[2], id[3]); lines.quad(id[3], id[2], id[1], id[0]); }
  for (let i = 0; i < 10; i++) { const a = -7 + i * 1.4; k.face('wood', [[a + 0.004, SB, H1], [a + 1.396, SB, H1], [a + 1.396, SB, 4.95], [a + 0.004, SB, 4.95]], [0, 1, 0], shade(P.back, 0.95 + 0.1 * hash(i, 3)), 1); } k.solid(-W, W, SB - 0.4, SB, 0, C);
  k.bx('dark', -2.96, 2.96, SB, SB + 0.09, H1 + 0.86, H1 + 4.0 - 0.02, OC.black); k.pic(glow, art.doubts, 0, SB + 0.09, H1 + 2.42, 5.8, 3.06, 0, 1, 0.008);
  for (const s of [-2.4, 0.2, 2.8]) k.bx('plaster', s - 0.12, s + 0.12, SB, SB + 0.012, H1 + 0.22, H1 + 0.34, OC.white);
  { const q = k.p(4.7, -1.0, H1 + 0.004); pieceAt('lectern', q[0], q[1], q[2], A.turn > 0 ? 0 : Math.PI); k.solid(4.3, 5.1, -1.28, -0.72, H1, H1 + 1.1, 'prop', 'wood'); }
  { const q = k.p(-4.95, -2.0, H1 + 0.004); pieceAt('stage_block~1.3~0.6~0.55', q[0], q[1], q[2], 0); } k.solid(-5.6, -4.3, -2.3, -1.7, H1, H1 + 0.55, 'prop', 'wood');

  // ---- side door by the stage: open, its leaf against the wall of the corridor
  { const [d0, d1] = A.side; for (const t of [d0, d1]) k.bx('dark', W - 0.03, WT + 0.02, t - 0.05, t + 0.03, 0, 2.4, P.dk); k.bx('dark', W - 0.03, WT + 0.02, d0 - 0.05, d1 + 0.03, 2.32, 2.4, P.dk); k.pic(exits, art.exit, W, (d0 + d1) / 2, 2.6, 0.5, 0.21, -1, 0, 0.03); k.flat('polished', W, WT, d0, d1, 0.035, OC.graniteDk); }

  k.extras.push(seatField(seats, LEATHER, A, 'audi'));
  const add = adder(k, 'audi:'), off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  add(decal, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.7, ...off }), 'decal'); add(exits, new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), 'exit signs');
  add(glow, mainsPowered(new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.9, 0.9, 0.9), ...off })), 'screen signs'); add(dots, mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.62, 1.5) })), 'spot signs');
  add(lines, mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.2, 1.14) })), 'line signs'); add(halo, mainsPowered(new THREE.MeshBasicMaterial({ map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), 'halo signs', 2); // (no offset: at a flat angle it would shine through the frames)
  // drawn from inside, and from the lobby and the corridor only while one of its doors is in the picture
  const group = k.build('audi:hall', [A.cx, A.edge - 12], 1e4), near = group.levels[0].object, far = group.levels[1].object, z0 = A.edge - TB, z1 = A.edge - SB, door = new THREE.Box3(new THREE.Vector3(A.cx - WT, 0, A.edge - A.side[1]), new THREE.Vector3(A.cx - W, 2.4, A.edge - A.side[0])), ups = [new THREE.Box3(new THREE.Vector3(A.cx - W, UP, z0 - 0.4), new THREE.Vector3(A.cx - A.upper[0], UP + 2.4, z0)), new THREE.Box3(new THREE.Vector3(A.cx + A.upper[0], UP, z0 - 0.4), new THREE.Vector3(A.cx + W, UP + 2.4, z0))];
  group.update = (camera: THREE.Camera) => {
    const m = camera.matrixWorld.elements, x = m[12], y = m[13], z = m[14], low = y > -0.5 && y < C + 0.2, inside = low && x > A.cx - WT && x < A.cx + WT && z > z0 - 0.5 && z < z1 + 0.3;
    const v = inside || (low && x > A.spine[0] && x < A.cx - W && z > A.spine[1] && z < 43 && sees(camera, door)) || (low && x > A.lobby[0] && x < A.lobby[2] && z > A.lobby[1] && z <= z0 && ups.some((b) => sees(camera, b)));
    near.visible = v; far.visible = !v; seal(1, inside);
  };
}
/** Meshes with a material of their own beside the kit's. */
const adder = (k: OperaKit, name: string) => (g: GeoBuffer, mat: THREE.Material, n: string, order = 0): void => { if (!g.vertexCount) return; const m = new THREE.Mesh(g.toGeometry(), mat); m.name = name + n; m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = order; m.castShadow = false; m.receiveShadow = false; k.extras.push(m); };
/** A small square lamp on a side wall. */
function square(g: GeoBuffer, k: OperaKit, s: number, t: number, h: number, r: number, n: number): void {
  const id = ([[t - r, h - r], [t + r, h - r], [t + r, h + r], [t - r, h + r]] as V2[]).map(([u, v]) => { const p = k.p(s, u, v); return g.vert(p[0], p[1], p[2], -n, 0, 0, 0, 0); }); g.quad(id[0], id[1], id[2], id[3]); g.quad(id[3], id[2], id[1], id[0]);
}
/** A pair of closed doors on a wall, flush with its boards: (ns, nt) is the wall's front. */
function shut(k: OperaKit, s: number, t: number, h: number, ns: number, nt: number, w: number, c = P.dk, hh = 2.3): void {
  const B = (key: DetailKey, a: number, b: number, lo: number, hi: number, d: number, cc: THREE.Color) => (ns ? k.bx(key, Math.min(s, s + ns * d), Math.max(s, s + ns * d), t + a, t + b, h + lo, h + hi, cc) : k.bx(key, s + a, s + b, Math.min(t, t + nt * d), Math.max(t, t + nt * d), h + lo, h + hi, cc));
  B('dark', -w / 2 - 0.07, w / 2 + 0.07, 0, hh + 0.07, 0.03, P.rib); for (const e of sgn) { B('wood', e > 0 ? 0.008 : -w / 2, e > 0 ? w / 2 : -0.008, 0.01, hh, 0.05, c); const H = (o: number): V2 => (ns ? [s + ns * o, t + e * 0.13] : [s + e * 0.13, t + nt * o]), [u, v] = H(0.1); k.tube('metal', u, v, 0.014, h + 0.72, h + 1.58, OC.steel, 10); for (const y of [0.8, 1.5]) k.beam('metal', [...H(0.045), h + y], [...H(0.1), h + y], 0.016, 0.016, OC.steel); } // pull bars on two stays
}
/** A bronze figure, half a metre high, sitting on the wall with a book: limbs as tapered tubes. */
function reader(k: OperaKit, e: number, t: number, h: number, pose: number): void {
  const g = k.b('dark'), m = pose % 2 ? 1 : -1, q = (d: number, u: number, v: number): P3 => k.p(e * (W - d), t + m * u, h + v);
  const limb = (a: P3, b: P3, ra: number, rb: number, seg = 7) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), x = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), y = new THREE.Vector3().crossVectors(d, x), ring = (p: P3, r: number, f: number) => Array.from({ length: seg }, (_, i) => { const w = (i / seg) * 6.2832, n = x.clone().multiplyScalar(Math.cos(w)).addScaledVector(y, Math.sin(w)); return g.vert(p[0] + n.x * r + d.x * f, p[1] + n.y * r + d.y * f, p[2] + n.z * r + d.z * f, n.x, n.y, n.z, i / seg, 0, P.bronze); });
    const R = [ring(a, ra * 0.5, -ra * 0.7), ring(a, ra, 0), ring(b, rb, 0), ring(b, rb * 0.5, rb * 0.7)]; for (let r = 1; r < 4; r++) for (let i = 0; i < seg; i++) { const n = (i + 1) % seg; g.quad(R[r - 1][i], R[r - 1][n], R[r][n], R[r][i]); } for (const [c, f] of [[R[0], 1], [R[3], 0]] as [number[], number][]) for (let i = 1; i < seg - 1; i++) f ? g.tri(c[0], c[i + 1], c[i]) : g.tri(c[0], c[i], c[i + 1]);
  };
  const up = pose > 1, kn = up ? 0.22 : 0.035; // knees drawn up, or legs hanging down
  limb(q(0.03, -0.1, -0.02), q(0.03, 0.14, -0.02), 0.014, 0.014, 5); limb(q(0.1, -0.02, 0.05), q(0.115, -0.055, 0.17), 0.05, 0.038); limb(q(0.115, -0.055, 0.17), q(0.12, -0.045, 0.265), 0.04, 0.052); limb(q(0.12, -0.04, 0.29), q(0.125, -0.02, 0.33), 0.018, 0.018); limb(q(0.125, -0.012, 0.35), q(0.125, 0.0, 0.392), 0.032, 0.036, 8);
  for (const o of [-1, 1]) { const d = 0.1 + o * 0.042; limb(q(d, 0, 0.035), q(d + 0.008, 0.19, kn + 0.01), 0.036, 0.025); limb(q(d + 0.008, 0.19, kn + 0.01), q(d, up ? 0.15 : 0.215, up ? 0.01 : -0.19), 0.025, 0.015); limb(q(d, up ? 0.145 : 0.21, up ? 0.004 : -0.2), q(d, up ? 0.2 : 0.26, up ? 0.0 : -0.215), 0.014, 0.01, 5); limb(q(0.12 + o * 0.058, -0.045, 0.26), q(0.12 + o * 0.072, 0.035, 0.165), 0.021, 0.016); limb(q(0.12 + o * 0.072, 0.035, 0.165), q(0.12 + o * 0.03, 0.125, 0.235), 0.016, 0.011); }
  for (const o of [-1, 1]) { const a = q(0.12, 0.15, 0.215), b = q(0.12 + o * 0.06, 0.13, 0.225), c = q(0.12 + o * 0.06, 0.155, 0.3), d = q(0.12, 0.175, 0.29), c0 = shade(P.bronze, 1.5), id = [a, b, c, d].map((v) => g.vert(v[0], v[1], v[2], 0, 0.3, m, 0, 0, c0)); g.quad(id[0], id[1], id[2], id[3]); g.quad(id[3], id[2], id[1], id[0]); }
}

// ------------------------------------------------------------------------------------------------ lobby, service corridor, stair from the Opera House's foyer
function lobby(kit: WorldKit, art: OperaArt): void {
  const k = new OperaKit(kit, true, A), c = kit.collision, decal = new GeoBuffer(), exits = new GeoBuffer(), [x0, z0, x1, z1] = A.lobby, [p0, , p1] = A.spine, S = A.stair, L1 = GJB_L1, [nx0, nz0, nx1] = A.link, xa = A.cx - W, xb = A.cx + W;
  const B = (key: DetailKey, a: number, b: number, za: number, zb: number, y0: number, y1: number, cc: THREE.Color, uv = 0.5) => k.box(key, (a + b) / 2, (y0 + y1) / 2, (za + zb) / 2, Math.abs(b - a), y1 - y0, Math.abs(zb - za), 0, cc, uv), hit = (a: number, b: number, za: number, zb: number, y0: number, y1: number, tag = 'wall') => c.addPolygon(rect(Math.min(a, b), Math.min(za, zb), Math.max(a, b), Math.max(za, zb)), y1 - y0, 'concrete', tag, y0);
  const pic = (g: GeoBuffer, r: Parameters<OperaKit['pic']>[1], x: number, z: number, y: number, w: number, h: number, nx: number, nz: number, off = 0.012) => k.pic(g, r, A.cx - x, A.edge - z, y, w, h, -nx, -nz, off), door = (x: number, z: number, y: number, nx: number, nz: number, w = 1.8, cc = P.dk) => shut(k, A.cx - x, A.edge - z, y, -nx, -nz, w, cc), lamp = (x: number, y: number, z: number, w: number, l: number) => k.flight(A.cx - x, y, A.edge - z, w, l);
  // ---- floors and ceilings
  const fl = k.b('polished'); fl.flatPoly(rect(x0, z0, x1, z1), 0.035, P.floor, 1); for (const z of [z0 + 0.35, -14.9]) B('polished', x0 + 0.3, x1 - 0.3, z, z + 0.22, 0, 0.04, P.band); fl.flatPoly(rect(nx0, GJB_G.toAudi.z[1], nx1, z0), 0.035, P.floor, 1); fl.flatPoly(rect(p0, z1, p1, 42.6), 0.035, shade(P.floor, 0.82), 1); fl.flatPoly(rect(A.shutter[0], 42.6, 25, 43.06), 0.035, shade(P.floor, 0.8), 1);
  for (const r of carve([x0, z0, x1, z1], [[S.open, S.z[0], S.head, S.z[1]]])) k.b('plaster').flatPoly(rect(...r), C, P.cream, 2, true);
  k.b('plaster').flatPoly(rect(nx0, nz0, nx1, z0), 2.7, P.cream, 2, true); k.b('plaster').flatPoly(rect(p0, z1, p1, 43), 3.15, col('#a9aaa6'), 2, true);
  // ---- walls: grey stone to shoulder height, cream above; the halls' side in timber with two lines of light
  const wallX = (z: number, a: number, b: number, n: number, y0 = 0, lo = true) => { if (lo) { B('granite', a, b, z, z + n * 0.05, 0, 1.3, P.dado); B('polished', a, b, z, z + n * 0.065, 1.3, 1.36, P.band); } B('plaster', a, b, z, z + n * 0.03, lo ? 1.3 : y0, C, P.cream); }, wallZ = (x: number, a: number, b: number, n: number) => { B('granite', x, x + n * 0.05, a, b, 0, 1.3, P.dado); B('polished', x, x + n * 0.065, a, b, 1.3, 1.36, P.band); B('plaster', x, x + n * 0.03, a, b, 1.3, C, P.cream); };
  wallX(z0, x0, nx0, 1); wallX(z0, nx1, x1, 1); wallX(z0, nx0, nx1, 1, 2.7, false); wallZ(x0, z0, z1, 1); wallZ(x1, z0, z1, -1); wallX(z1, x0, p0, -1); wallX(z1, p0, p1, -1, 3.15, false);
  B('wood', p1, xa, z1 - 0.03, z1, 0, C, P.wall); B('wood', xa + 2.02, xb - 2.02, z1 - 0.03, z1, UP, C, P.wall); for (const [a, b] of [[xa, xa + 2.02], [xb - 2.02, xb]]) B('wood', a, b, z1 - 0.03, z1, UP + 2.35, C, P.wall); B('wood', xb, 47.6, z1 - 0.03, z1, UP, C, P.wall); for (let x = xa + 2.9; x < xb - 2.2; x += 1.22) B('dark', x, x + 0.02, z1 - 0.036, z1 - 0.03, UP, C, P.dk);
  for (const x of [xa, xb - 2.02]) { for (const q of [x - 0.05, x + 2.02]) B('dark', q, q + 0.05, z1 - 0.07, z1 + 0.4, UP, UP + 2.4, P.dk); B('dark', x, x + 2.02, z1 - 0.07, z1, UP + 2.35, UP + 2.42, P.dk); pic(decal, art.audi[0], x + 1.01, z1 - 0.07, UP + 2.6, 0.84, 0.34, 0, -1); }
  for (const [x, e] of [[xa, 1], [xb, -1]]) B('wood', x + e * 2.03, x + e * 2.95, z1 - 0.1, z1 - 0.04, UP + 0.01, UP + 2.32, P.dk); // leaves, folded back
  // ---- landing in front of the upper doors, the broad steps, railings
  const [a0, b0, a1, b1] = A.landing, [q0, r0, q1, r1] = A.steps;
  hit(a0, a1, b0, b1, 0, UP, 'landing'); B('polished', a0, a1, b0, b1, UP - 0.12, UP + 0.004, P.band); B('granite', a0, a1, b0 - 0.04, b0 + 0.1, 0, UP - 0.12, P.dado); B('granite', a1 - 0.1, a1 + 0.04, b0, b1, 0, UP - 0.12, P.dado); B('granite', a0 - 0.04, a0 + 0.1, b0, b1, 0, UP - 0.12, P.dado);
  c.addRamp(rect(q0, r0, q1, r1), [A.cx, r0], [A.cx, r1], 0, UP, 'concrete', 'stair', Infinity); { const n = 16, d = (r1 - r0) / n, h = UP / n; for (let i = 0; i < n; i++) { B('polished', q0, q1, r0 + i * d, r1, i * h - 0.01, (i + 1) * h, P.floor); B('polished', q0, q1, r0 + i * d - 0.006, r0 + i * d + 0.05, (i + 1) * h - 0.05, (i + 1) * h + 0.005, P.band); } }
  const W3 = (p: P3): P3 => [A.cx - p[0], A.edge - p[2], p[1]], rail = (pts: P3[]) => { for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.3)), at = (f: number, h: number): P3 => W3([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f + h, p[2] + (q[2] - p[2]) * f]); for (const h of [1.0, 0.55]) k.beam('dark', at(0, h), at(1, h), h > 0.9 ? 0.055 : 0.03, 0.05, OC.rail); for (let j = 0; j <= n; j++) k.beam('dark', at(j / n, 0), at(j / n, 1), 0.035, 0.035, OC.rail); const m = Math.max(1, Math.ceil(Math.abs(q[1] - p[1]) / 0.35)); for (let j = 0; j < m; j++) { const u = (f: number): P3 => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f], v = u(j / m), w = u((j + 1) / m); c.addSegment([v[0], v[2]], [w[0], w[2]], 0.08, 1.05 + Math.abs(w[1] - v[1]), 'metal', 'rail', Math.min(v[1], w[1])); } } };
  rail([[a0, UP, b1], [a0, UP, b0 + 0.05], [q0, UP, b0 + 0.05]]); rail([[q1, UP, b0 + 0.05], [a1, UP, b0 + 0.05], [a1, UP, b1]]); for (const x of [q0, q1]) rail([[x, 0, r0], [x, UP, r1]]);
  door(43.1, z1 - 0.03, UP, 0, -1, 1.7); pic(decal, art.audi[1], 43.1, z1 - 0.07, UP + 2.58, 0.84, 0.34, 0, -1); pic(decal, art.shutDoor, 44.3, z1 - 0.04, UP + 1.5, 0.3, 0.42, 0, -1);
  // ---- stair up to the foyer: closed below, a wall on its south side
  const n = 36, dx = (S.head - S.foot) / n, rise = L1 / n; c.addRamp(rect(S.foot, S.z[0], S.head, S.z[1]), [S.foot, -8.35], [S.head, -8.35], 0, L1, 'concrete', 'stair', Infinity); hit(S.head, x1, S.z[0], z1, 0, L1); hit(S.foot, x1, S.z[1], z1, 0, C + 0.1);
  for (let i = 0; i < n; i++) { const a = S.foot + i * dx; B('polished', a, a + dx + 0.01, S.z[0], S.z[1], Math.max(0, i * rise - 0.35), (i + 1) * rise, P.floor); B('polished', a - 0.006, a + 0.05, S.z[0], S.z[1], (i + 1) * rise - 0.045, (i + 1) * rise + 0.005, P.band); }
  k.b('plaster').tri(...tri3(k, [S.foot, 0.02, S.z[0] - 0.002], [S.head, 0.02, S.z[0] - 0.002], [S.head, L1 - 0.3, S.z[0] - 0.002], P.cream)); B('plaster', S.foot, S.head, S.z[1], z1, 0, C, P.cream); B('plaster', S.open, S.head, S.z[1], S.z[1] + 0.03, C, L1, P.cream); B('plaster', S.open, S.head, S.z[0] - 0.05, S.z[0], C, L1 - 0.02, P.cream); B('polished', S.open - 0.05, S.head, -9.72, S.z[0] + 0.004, L1 - 0.03, L1 + 0.05, OC.black); B('plaster', S.open - 0.03, S.open, S.z[0], S.z[1], C, L1, P.cream); B('plaster', S.head, x1, S.z[0], z1, 0, C, P.cream);
  rail([[S.foot, 0, S.z[0] + 0.05], [S.head, L1, S.z[0] + 0.05]]); for (const q of [1.0]) k.beam('dark', W3([S.foot, q, S.z[1] - 0.07]), W3([S.head, L1 + q, S.z[1] - 0.07]), 0.05, 0.05, OC.rail);
  pic(decal, art.name, 50.2, S.z[1] - 0.001, 4.55, 3.6, 0.54, 0, -1, 0.02);
  // ---- halls 2A and 2B: shut; store, notices, a desk, benches, columns, planters
  for (const [z, i] of [[-15.4, 2], [-12.2, 3]]) { door(x1 - 0.05, z, 0, -1, 0, 1.9); pic(decal, art.audi[i], x1 - 0.05, z, 2.62, 0.84, 0.34, -1, 0, 0.03); } pic(decal, art.shutDoor, x1 - 0.05, -13.8, 1.75, 0.42, 0.6, -1, 0, 0.03);
  door(50.4, z0 + 0.05, 0, 0, 1, 1.8, col('#5b636b')); pic(decal, art.hallStore, 50.4, z0 + 0.05, 2.52, 0.8, 0.2, 0, 1, 0.03); pic(decal, art.audiSheet, 28.0, z0 + 0.06, 1.85, 0.62, 0.87, 0, 1, 0.03); pic(decal, art.notice, 29.2, z0 + 0.06, 1.85, 0.6, 0.67, 0, 1, 0.03); [0, 1, 2].forEach((i) => pic(decal, art.posters[i], 32.5 + i * 1.5, z0 + 0.06, 1.95, 1.0, 1.43, 0, 1, 0.03));
  pic(decal, art.toCourts, 23, z0 + 0.03, 2.9, 1.1, 0.27, 0, 1, 0.02); pic(exits, art.exit, 22.6, z1 - 0.03, 3.4, 0.56, 0.235, 0, -1, 0.02); pic(decal, art.toYard, 22.6, z1 - 0.03, 3.78, 1.1, 0.27, 0, -1, 0.02);
  for (const [x, z] of [[27.0, -12.2], [39.4, -12.2], [46.0, -12.6]]) { k.tube('plaster', A.cx - x, A.edge - z, 0.34, 0, C, OC.white, 16); k.tube('polished', A.cx - x, A.edge - z, 0.4, 0, 0.9, OC.black, 16); c.addCircle(x, z, 0.4, C, 'concrete', 'column', 0); }
  for (const x of [38.5, 41.5, 54.2]) { pieceAt('seat_beam~3', x, 0.035, z0 + 0.5, 0, 0x9c4a24); hit(x - 0.92, x + 0.92, z0 + 0.1, z0 + 0.74, 0, 0.5, 'prop'); }
  pieceAt('desk_ask~2.6~0.8~0.745', 52.4, 0.035, -12.6, Math.PI); hit(51.1, 53.7, -13, -12.2, 0, 0.78, 'prop'); pic(decal, art.tickets, 52.4, -12.91, 0.45, 1.0, 0.26, 0, -1, 0.006);
  for (let x = 22; x < 58; x += 4) lamp(x, C - 0.02, -15.9, 1.2, 0.3); for (let x = 22; x < 47; x += 4) lamp(x, C - 0.02, -11.4, 1.2, 0.3); for (const x of [27, 33.2, 39.4, 43.4]) lamp(x, C - 0.02, -8.1, 1.2, 0.3); for (const x of [49.5, 54]) lamp(x, C - 0.02, -11.2, 1.2, 0.3); lamp(23, 2.68, -21.3, 0.3, 1.2);
  // ---- the way to the indoor courts: two-coloured walls
  const two = (x: number, a: number, b: number, e: number, top: number) => { B('plaster', x, x + e * 0.03, a, b, 0, 1.25, P.corrLo); B('plaster', x, x + e * 0.03, a, b, 1.25, top, P.corr); B('dark', x, x + e * 0.04, a, b, 0, 0.1, OC.rail); };
  two(nx0, nz0, z0, 1, 2.7); two(nx1, nz0, z0, -1, 2.7);
  // ---- service corridor to the yard: pipes, cable tray, closed doors, a shutter rolled up
  const [d0, d1] = [A.edge - A.side[1], A.edge - A.side[0]]; two(p0, z1, 42.6, 1, 3.15); two(p1, z1, d0 - 0.05, -1, 3.15); two(p1, d1 + 0.05, 42.6, -1, 3.15); B('plaster', p1 - 0.03, p1, d0 - 0.05, d1 + 0.05, 2.4, 3.15, P.corr); for (const z of [d0 - 0.06, d1 + 0.02]) B('dark', p1 - 0.06, p1 + 0.1, z, z + 0.05, 0, 2.42, P.dk); B('dark', p1 - 0.06, p1, d0 - 0.06, d1 + 0.07, 2.36, 2.43, P.dk);
  B('wood', p1 - 0.11, p1 - 0.05, d0 - 1.15, d0 - 0.1, 0.01, 2.3, P.dk); B('wood', p1 - 0.11, p1 - 0.05, d1 + 0.1, d1 + 1.15, 0.01, 2.3, P.dk); pic(decal, art.audi[0], p1 - 0.03, (d0 + d1) / 2, 2.66, 0.84, 0.34, -1, 0, 0.02);
  for (const [z, r] of [[2.4, art.hallStore], [11.5, art.switchRoom], [31.0, art.hallStore]] as const) { door(p0 + 0.03, z, 0, 1, 0, 1.5, col('#5b636b')); pic(decal, r, p0 + 0.03, z, 2.52, 0.8, 0.2, 1, 0, 0.03); }
  for (const [x, y, r] of [[p0 + 0.3, 2.92, 0.07], [p0 + 0.5, 2.95, 0.045], [p0 + 0.66, 2.95, 0.045]]) { const c0 = y > 2.94 ? col('#8e1f22') : P.steel; tube(k.b('dark'), [[x, y, z1 + 0.1], [x, y, 42.4]], r, r, c0, 10); for (let z = z1 + 1.2; z < 42; z += 2.9) { tube(k.b('dark'), [[x, y, z - 0.02], [x, y, z + 0.02]], r + 0.008, r + 0.008, OC.rail, 10); k.beam('dark', W3([x, y + r, z]), W3([x, 3.16, z]), 0.014, 0.014, OC.rail); } } // pipes on their clamps B('dark', p1 - 0.75, p1 - 0.35, z1 + 0.1, 42.4, 2.86, 2.9, P.steel);
  for (let z = -4; z < 42; z += 5.1) lamp((p0 + p1) / 2, 3.12, z, 0.16, 1.2);
  for (const z of [15.0, 36.5]) { pieceAt('cab_hose~0.7~0.85~0.22', p0 + 0.03, 0.9, z, Math.PI / 2, undefined, false); pic(exits, art.exit, p0 + 0.03, z + 1.4, 2.5, 0.5, 0.21, 1, 0, 0.02); }
  B('plaster', p0, A.shutter[0], 42.6, 42.68, 0, 3.15, P.corr); B('plaster', p0, 25.1, 42.58, 42.7, 2.35, 3.15, P.corr); B('plaster', p1, 25.06, 42.6, 42.95, 0, 2.5, P.corr); B('dark', A.shutter[0] - 0.05, 25.02, 42.68, 42.95, 1.98, 2.38, P.steel); for (const x of [A.shutter[0], p1]) B('dark', x - 0.03, x + 0.05, 42.66, 42.74, 0, 2.2, OC.rail); pic(exits, art.exit, 22.9, 42.58, 2.66, 0.56, 0.235, 0, -1, 0.02);

  const add = adder(k, 'audi:lobby '), off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  add(decal, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.7, ...off }), 'decal'); add(exits, new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), 'exit signs');
  const far = new THREE.Group(); { const g = new GeoBuffer({ color: true }); g.box(23.3, 1.1, 42.8, 3.3, 2.2, 0.04, 0, col('#191a1b')); const m = new THREE.Mesh(g.toGeometry(), kit.material('dark')); m.name = 'audi:shutter decal'; far.add(m); }
  const group = k.build('audi:lobby', [38, -12], 1e4, far), near = group.levels[0].object, box = (a: number, b: number, y0: number, y1: number, za: number, zb: number) => new THREE.Box3(new THREE.Vector3(a, y0, za), new THREE.Vector3(b, y1, zb));
  const yard = box(A.shutter[0], 25, 0, 2.35, 42.6, 43.1), north = box(nx0, nx1, GJB_G.y, 2.7, nz0 - 0.1, nz0 + 0.1), well = box(S.open, S.head, L1 - 1, L1, S.z[0], S.z[1]), up = [A.cx - W, A.cx + W], zu = A.edge - A.back;
  group.update = (camera: THREE.Camera) => {
    const m = camera.matrixWorld.elements, x = m[12], y = m[13], z = m[14], low = y > (z < z0 ? GJB_G.y - 0.5 : -0.5) && y < L1 - 0.3;
    const v = (low && ((z > nz0 - 0.3 && z < z1 + 0.5 && x > x0 - 0.3 && x < x1 + 0.3) || (x > p0 - 0.3 && x < p1 + 0.5 && z >= z1 && z < 43.2) || (x > up[0] - 0.5 && x < up[1] && z > zu && z < 28)))
      || (y >= L1 - 0.3 && y < 12 && x > 44 && x < 66 && z > -10.5 && z < 2 && sees(camera, well)) || (z > 43 && z < 95 && y < 16 && x > -10 && x < 60 && sees(camera, yard)) || (z <= nz0 && z > -66 && y > -8 && y < 5.5 && x > 16 && x < 60 && sees(camera, north));
    near.visible = v; far.visible = !v && z > 42.9 && y < 24;
  };
}
/** Three corners in the world as vertices of a triangle facing north. */
function tri3(k: OperaKit, a: P3, b: P3, c: P3, cc: THREE.Color): [number, number, number] { const g = k.b('plaster'), v = (p: P3) => g.vert(p[0], p[1], p[2], 0, 0, -1, p[0] * 0.5, p[1] * 0.5, cc); return [v(a), v(c), v(b)]; }
