import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { col, type WorldKit } from './kit';
import { FURNITURE } from './dressing/furniture';
import { buildBEBridge } from './beShell';
import { D, hq, P, P3at, rect, ROT, S, vqD, vqS, bx } from './be/frame';
import { buildBEInterior, type EntranceGlass } from './be/interior';
import { BE_NORTH, BE_LEVELS, BE_SHELL, type V2 } from './layout';
import { pottedPlant, quad3 } from './shapes';
import type { SignUVs } from './signs';

/**
 * B-Block = "BE block" (students' name; the 2021 campus tour's "Block BE" with "the 13th floor", the 2023 "BE BLOCK
 * TOUR") — see reference/BE_NOTES.md. 14 storeys of beige stone cladding with pilaster fins and a pink-grey stone base.
 *
 * The block has ONE centre on its east face: the buff-stone crest tower (deep portal-like recess under a solid head,
 * white roof sign) stands over the main entrance, and the portico deck over the B/MRD link road hangs off the tower's
 * base (satellite roof, tour key frames 0002 / 1406 / 1928, 2021 tour be21_0186…0198). Layout: BUILDINGS ids
 * bblock (notched footprint), bblock_tower (shaft with the recess), bblock_tower_head, bblock_core.
 *
 * This file builds, in the BE frame of layout.ts (s = south along the east facade, d = west into the block):
 *  - the two stacked steel-truss skybridges to the GJBC library, the crest sign, cornice / 10th-floor balcony bands;
 *  - the entrance: granite plinth + 3 steps, stone piers with louvres, the double-height spider-glass wall with the
 *    white "be BLOCK" logo, a stone lintel and louvred glazing up to the tower, the portico deck on four columns;
 *  - and calls src/world/be/, which builds the ground, first and second floor inside.
 */

// ------------------------------------------------------------------------------------------------ entrance
const L = BE_LEVELS;
/** The entrance bay under the tower: half-width and the plane of its stone, well behind the facade (camera fit of 3:47–3:52). */
const TOWER = { s: BE_SHELL.tower.s, d0: BE_SHELL.entryD };
const LOBBY = { s: 6.9, glass: BE_SHELL.entryD + 0.3 };

// palette (vertex colours = albedo)
const C = { stone: col('#d8c9b1'), pink: col('#b49b8b'), granite: col('#8f8d88') };

export function buildBBlockBits(kit: WorldKit, signs: SignUVs): void {
  // two open steel truss footbridges to the GJBC library: at the head of the stone base and at the 9th-floor balcony
  // (camera fit of the 14:02 frame: both land about two thirds along the south face)
  const bx0 = P(BE_SHELL.s1, 31.4), zN = bx0[1] + 0.1;
  buildBEBridge(kit, bx0[0], -101.0, zN, 2 * BE_SHELL.fh + 1.1);
  buildBEBridge(kit, bx0[0], -101.0, zN, 9 * BE_SHELL.fh + 0.4);

  // crest sign on the tower roof: a long white box standing in the middle of the roof, orange logo + red Kannada on both faces
  {
    const top = BE_SHELL.tower.top - 0.2, sc = 0;
    const q = P(sc, 0), b = kit.buf('plaster', q[0], q[1]);
    bx(b, sc - 7.4, sc + 7.4, 1.2, 2.7, top, top + 4.3, col('#ece4d2'), 0.5);
    const f = P(sc, 1.18), r = P(sc, 2.72);
    kit.signQuad(signs.bblockCrest, f[0], top + 2.3, f[1], 11.4, 3.8, -D[0], -D[1], true);
    kit.signQuad(signs.bblockCrest, r[0], top + 2.3, r[1], 11.4, 3.8, D[0], D[1], true);
  }
  buildBEInterior(kit, buildBEEntrance(kit, signs));
}

// ================================================================================================ entrance
function buildBEEntrance(kit: WorldKit, signs: SignUVs): EntranceGlass {
  const G = L.G;
  let glass: EntranceGlass = null!;
  const stone = C.stone, granite = C.granite;
  // the plinth reaches from the northern column past the lobby to the southern one; steps only between the columns
  const PL = { s0: -7.95, s1: 7.0, d0: -2.0 }, SP = { s0: -6.65, s1: 6.9 };
  const STEPS = { n: 3, tread: 0.4 };
  const dSteps = PL.d0 - STEPS.n * STEPS.tread;
  const paveC = col('#a9a8a3'), riserC = col('#5d5d5c');

  // ---------------------------------------------------------------- plinth (grey terrazzo) + 3 steps down to the drive
  const pb = kit.buf('polished', P(0, -2)[0], P(0, -2)[1]);
  hq(pb, PL.s0, PL.s1, PL.d0, LOBBY.glass, G, true, paveC, 0.5);
  vqD(pb, PL.s0, PL.d0, TOWER.d0, 0, G, -1, riserC);
  vqD(pb, PL.s1, PL.d0, TOWER.d0, 0, G, 1, riserC);
  vqS(pb, PL.d0, PL.s0, SP.s0, 0, G, -1, riserC);
  vqS(pb, PL.d0, SP.s1, PL.s1, 0, G, -1, riserC);
  for (let i = 0; i < STEPS.n; i++) {
    const yt = G - i * (G / STEPS.n), yb = G - (i + 1) * (G / STEPS.n), d0 = PL.d0 - i * STEPS.tread, d1 = d0 - STEPS.tread;
    vqS(pb, d0, SP.s0, SP.s1, yb, yt - 0.03, -1, riserC, 0.5); // dark riser under a pale nosing
    vqS(pb, d0 - 0.012, SP.s0, SP.s1, yt - 0.035, yt, -1, paveC.clone().multiplyScalar(1.15), 0.5);
    if (yb > 0.01) hq(pb, SP.s0, SP.s1, d1, d0, yb, true, paveC, 0.5);
    vqD(pb, SP.s0, d1, d0, 0, yb, -1, riserC);
    vqD(pb, SP.s1, d1, d0, 0, yb, 1, riserC);
  }
  kit.collision.addPolygon(rect(PL.s0, PL.s1, PL.d0, TOWER.d0), G, 'concrete', 'be:plinth');
  kit.collision.addRamp(rect(SP.s0, SP.s1, dSteps, PL.d0), P(0, dSteps), P(0, PL.d0), 0, G, 'concrete', 'be:steps');
  // black rubber matting along the foot of the steps, a short dark handrail at their north end
  hq(kit.buf('dark', P(0, -4)[0], P(0, -4)[1]), SP.s0, SP.s1, dSteps - 1.0, dSteps, 0.085, true, col('#2b2c2d'), 0.5);
  {
    const rb = kit.buf('metal', P(SP.s0, -3)[0], P(SP.s0, -3)[1]), dk = col('#2a2c2f'), hs = SP.s0 - 0.12;
    for (const h of [0.35, 0.62, 0.92]) rb.beam(P3at(hs, PL.d0 + 0.3, G + h), P3at(hs, dSteps - 0.15, h), 0.04, 0.04, dk);
    for (const [d, y] of [[PL.d0 + 0.3, G], [PL.d0 - 0.55, 0.24], [dSteps - 0.15, 0]]) bx(rb, hs - 0.025, hs + 0.025, d - 0.025, d + 0.025, y, y + 0.94, dk);
  }
  // raised paved walkway along the rest of the east face (2021 tour be21_0180 / 0190 / 0194): 0.3 m granite kerb,
  // potted palms against the wall, white ventilation boxes, a red hose cabinet. No trees against the facade.
  {
    const WH = BE_NORTH.walk.h, LG = BE_NORTH.walk.ledge, pink = col('#a58c80'), white = col('#d9d8d2'); void pink;
    const wb = kit.buf('granite', P(0, -1)[0], P(0, -1)[1]);
    const stoneB = kit.buf('stone', P(0, -1)[0], P(0, -1)[1]);
    for (const [s0, s1] of [[BE_SHELL.s0, PL.s0], [PL.s1, BE_SHELL.s1 - 0.1]] as V2[]) {
      // small pink pavers and a white drain ledge along the road (2026); round the north corner beNorth.ts goes on
      const WD = s1 < 0 ? -BE_NORTH.walk.east : -3.1;
      hq(kit.buf('concrete', P(s0, WD)[0], P(s0, WD)[1]), s0, s1, WD, WD + LG, WH + 0.012, true, white, 0.5); // the pavers: AREAS be_walk_*
      for (let s = s0 + 1.4; s < s1; s += 3.1) bx(kit.buf('dark', P(s, WD)[0], P(s, WD)[1]), s, s + 0.16, WD - 0.012, WD, 0.02, WH - 0.05, col('#1b1a18'));
      { // inside the entrance recess, beside the plinth
        const a = s1 < 0 ? -TOWER.s : s0, b = s1 < 0 ? s1 : TOWER.s;
        hq(wb, a, b, 0, TOWER.d0, WH, true, col('#a5a39d'), 0.5);
        kit.collision.addPolygon(rect(a, b, 0, TOWER.d0), WH, 'concrete', 'be:walk');
      }
      vqS(kit.buf('concrete', P(s0, WD)[0], P(s0, WD)[1]), WD, s0, s1, 0, WH + 0.012, -1, white);
      vqD(wb, s0, WD, 0, 0, WH, -1, white);
      vqD(wb, s1, WD, 0, 0, WH, 1, white);
      kit.collision.addPolygon(rect(s0, s1, WD, 0), WH, 'concrete', 'be:walk');
      const dir = s1 > 0 ? 1 : -1, start = dir > 0 ? s0 : s1;
      for (let k = 0; ; k++) {
        const s = start + dir * (1.0 + k * 1.5);
        if ((dir > 0 && s > s1 - 0.8) || (dir < 0 && s < s0 + 0.8)) break;
        const q = P(s, -0.45);
        if (k < (dir > 0 ? 2 : 1)) pottedPlant(kit, q[0], WH, q[1], 1.0, true); // (2026: a few pots by the entrance, none further along)
        if (dir > 0 && k % 6 === 4) { // ventilation box between the pots (the low white boxes with grilles)
          bx(stoneB, s - 0.7, s + 0.7, -1.75, -0.95, WH, WH + 0.5, col('#f1efea'), 0.5);
          bx(stoneB, s - 0.55, s + 0.55, -1.77, -1.74, WH + 0.1, WH + 0.35, col('#55585c'), 0.5);
          kit.collision.addPolygon(rect(s - 0.7, s + 0.7, -1.75, -0.95), WH + 0.5, 'concrete', 'prop', 0);
        }
      }
    }
    // red fire-hose cabinet on a post near the south end
    const hs = 30;
    { const q = P(hs, -1.8); FURNITURE.push({ name: 'hosebox', x: q[0], y: WH, z: q[1], yaw: Math.atan2(-D[0], -D[1]), pitch: 0, roll: 0, shadow: true }); kit.collision.addPolygon(rect(hs - 0.45, hs + 0.45, -1.97, -1.63), WH + 1, 'metal', 'prop', 0); }
  }
  // ---------------------------------------------------------------- stone piers either side of the glass, louvres, lintel, high windows
  // (2026 walk-through 3:46–3:52: a stone wall set just behind the facade; beside the glass two tall louvre panels one
  // over the other, a deep stone band over the glass and a second row of dark glazing between short piers above it)
  const TOP = BE_SHELL.deck.y; // the wall runs up to the deck
  const sb = kit.buf('stone', P(0, 0)[0], P(0, 0)[1]);
  const mb = kit.buf('metal', P(0, 0)[0], P(0, 0)[1]);
  const dkb = kit.buf('dark', P(0, 0)[0], P(0, 0)[1]);
  const stoneP = col('#cbb7a3'), GT = 7.7, WIN = [9.0, 11.65];
  const blades = (sc: number, hw: number, y0: number, y1: number): void => { // white louvre panel, close-set blades
    const lc = col('#d9d7d1'), f = 0.045;
    bx(dkb, sc - hw, sc + hw, TOWER.d0 - 0.015, TOWER.d0 + 0.02, y0, y1, col('#3f3e3c'));
    for (const x of [-hw, 0, hw]) bx(mb, sc + x - f, sc + x + f, TOWER.d0 - 0.08, TOWER.d0, y0, y1, lc);
    for (const y of [y0, y1]) bx(mb, sc - hw - f, sc + hw + f, TOWER.d0 - 0.08, TOWER.d0, y - f, y + f, lc);
    const n = Math.round((y1 - y0) / 0.125);
    for (let k = 1; k < n; k++) { // one sloping face each
      const y = y0 + ((y1 - y0) * k) / n;
      quad3(mb, [P3at(sc - hw, TOWER.d0 - 0.07, y - 0.05), P3at(sc + hw, TOWER.d0 - 0.07, y - 0.05), P3at(sc + hw, TOWER.d0 - 0.015, y + 0.045), P3at(sc - hw, TOWER.d0 - 0.015, y + 0.045)], [-D[0] * 0.9, 0.4, -D[1] * 0.9], lc);
    }
  };
  for (const sg of [-1, 1]) {
    const s0 = sg * LOBBY.s, s1 = sg * (TOWER.s - 0.02);
    bx(sb, s0, s1, TOWER.d0, LOBBY.glass, 0, TOP + 0.1, stoneP, 0.5);
    vqD(sb, sg * (TOWER.s - 0.01), 0, TOWER.d0, 0, TOP + 0.1, -sg, stoneP, 0.5); // side of the recess
    for (const [y0, y1] of [[0.65, 3.72], [4.65, 7.75], [WIN[0], WIN[1]]]) blades(sg * 9.0, 1.1, y0, y1);
    blades(sg * 6.08, 0.77, WIN[0], WIN[1]);
  }
  for (const sg of [-1, 1]) kit.collision.addPolygon(rect(Math.min(sg * (LOBBY.s - 0.4), sg * TOWER.s), Math.max(sg * (LOBBY.s - 0.4), sg * TOWER.s), TOWER.d0, LOBBY.glass), L.top, 'concrete', 'be:pier');
  bx(sb, -LOBBY.s, LOBBY.s, TOWER.d0, LOBBY.glass, GT, WIN[0], stoneP, 0.5);
  bx(sb, -LOBBY.s, LOBBY.s, TOWER.d0, LOBBY.glass, WIN[1], TOP + 0.1, stoneP, 0.5);
  bx(kit.buf('glass', P(0, 0)[0], P(0, 0)[1]), -LOBBY.s, LOBBY.s, TOWER.d0 + 0.18, TOWER.d0 + 0.26, WIN[0], WIN[1], col('#3a4244'));
  for (const s of [-5.25, -2.62, 0, 2.62, 5.25]) bx(mb, s - 0.025, s + 0.025, TOWER.d0 + 0.1, TOWER.d0 + 0.2, WIN[0], WIN[1], col('#3b3f43'));
  kit.collision.addPolygon(rect(-LOBBY.s, LOBBY.s, TOWER.d0, LOBBY.glass), TOP - GT, 'concrete', 'be:lintel', GT);

  // ---------------------------------------------------------------- frameless spider-glass wall with the auto-door opening + logo
  {
    const g0 = LOBBY.glass, gTop = GT, doorHalf = 1.6, sA = -LOBBY.s + 0.4, sB = LOBBY.s - 0.4;
    const gb = new GeoBuffer();
    const pane = (s0: number, s1: number, y0: number, y1: number) => gb.wallQuad(P(s0, g0), P(s1, g0), y0, y1, undefined, 1, true);
    pane(sA, -doorHalf, G, gTop);
    pane(doorHalf, sB, G, gTop);
    pane(-doorHalf, doorHalf, G + 2.9, gTop);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x141a1b, transparent: true, opacity: 0.34, roughness: 0.04, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
    glass = { buf: gb, mat: glassMat }; // (drawn by buildBEInterior, which shares the material)
    for (let s = sA; s <= sB + 0.01; s += (sB - sA) / 5) {
      for (const y of [G + 0.1, G + 3.1, gTop - 0.15]) {
        bx(mb, s - 0.14, s + 0.14, g0 - 0.05, g0 - 0.01, y - 0.02, y + 0.02, col('#c9ccd0'));
        bx(mb, s - 0.02, s + 0.02, g0 - 0.05, g0 - 0.01, y - 0.14, y + 0.14, col('#c9ccd0'));
      }
    }
    bx(mb, sA + 0.1, sB - 0.1, g0 - 0.1, g0, G + 2.9, G + 3.02, col('#b7babe')); // transom rail
    for (const sg of [-1, 1]) bx(mb, sg * doorHalf - 0.03, sg * doorHalf + 0.03, g0 - 0.04, g0 + 0.04, G, G + 2.9, col('#b7babe')); // jambs
    const lg = P(0, g0 - 0.02);
    kit.signQuad(signs.beLogo, lg[0], 4.75, lg[1], 1.75, 1.75, -D[0], -D[1], true);
    kit.collision.addSegment(P(sA, g0), P(-doorHalf, g0), 0.2, gTop, 'metal', 'be:glass');
    kit.collision.addSegment(P(doorHalf, g0), P(sB, g0), 0.2, gTop, 'metal', 'be:glass');
    // stone returns at the lobby-mouth corners
    for (const sg of [-1, 1]) bx(sb, sg * (LOBBY.s - 0.4), sg * LOBBY.s, g0 - 0.3, g0 + 0.9, G, gTop, stone, 0.5);
  }

  {
    // litter bins by the kerb
    for (const [x, z, c] of [[0.35, -171.2, '#2c5a42'], [0.4, -172.1, '#2c5a42'], [0.5, -173.2, '#c9a61f']] as [number, number, string][]) {
      kit.box('paint', x, 0.5, z, 0.58, 0.95, 0.58, 0.1, col(c)); kit.box('paint', x, 1.0, z, 0.66, 0.08, 0.66, 0.1, col(c).multiplyScalar(0.8));
      kit.collision.addCircle(x, z, 0.36, 1.0, 'metal', 'prop');
    }
  }
  { // worn dashed lane lines on the road south of the portico
    const lb = kit.buf('plaster', -1.5, -132);
    for (const [xa, xb] of [[-3.1, -1.9], [0.1, 1.2]]) for (let z = -150.4; z < -114; z += 3.1) {
      const f = (z + 150.4) / 36, x = xa + (xb - xa) * f, k = (xb - xa) / 36;
      lb.flatPoly([[x - 0.05, z], [x + 0.05, z], [x + 0.05 + k * 1.7, z + 1.7], [x - 0.05 + k * 1.7, z + 1.7]], 0.075, col('#b9b8b2'), 1);
    }
  }

  // ---------------------------------------------------------------- portico deck over the link road (four columns)
  // A thin flat slab 12.5 m over the road, 21 m wide and reaching 15 m out over the drive, symmetrical on the entrance; on
  // it a terrace behind a fretwork balustrade 1.5 m high (2026 walk-through: one frame from the theatre plaza, 216 s, and
  // one from the road, 229 s, fitted together, 1.25 px).
  const DK = BE_SHELL.deck, deckY = DK.y, deckT = DK.t;
  const deck: V2[] = [P(DK.sN, TOWER.d0 + 0.1), P(DK.sS, TOWER.d0 + 0.1), P(DK.sS, DK.dE), P(DK.sN, DK.dE)];
  {
    const db = kit.buf('stone', P(0, -6)[0], P(0, -6)[1]), lat = kit.buf('metal', P(0, -6)[0], P(0, -6)[1]);
    const white = col('#e4e1d9'), steel = col('#343a40');
    const edges: [V2, V2][] = [[deck[1], deck[2]], [deck[2], deck[3]], [deck[3], deck[0]]];
    for (const [a, c] of edges) db.segBox(a, c, deckY - 0.02, deckY + deckT, 0.3, white, 0, 0.1, 0.5);
    kit.buf('white', P(0, -6)[0], P(0, -6)[1]).flatPoly(deck, deckY, new THREE.Color(2.1, 2.06, 1.98), 2, true); // clean paint, lit from the paving below
    db.flatPoly(deck, deckY + deckT, col('#a9a59d'), 3);
    // the balustrade: posts every ~4.3 m, rails, and between them a basket weave of thin flat bars (cells of three bars,
    // upright and level by turns)
    for (const [a, c] of edges) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len, y0 = deckY + 0.22, ROWS = 4, y1 = y0 + 1.48;
      const q = (u: number): V2 => [a[0] + ux * u, a[1] + uz * u];
      for (const y of [y0, y1]) lat.segBox(a, c, y - 0.025, y + 0.025, 0.05, steel);
      const n = Math.max(1, Math.round(len / 4.3));
      for (let k = 0; k <= n; k++) { const p = q((len * k) / n); lat.box(p[0], (y0 + y1) / 2 - 0.05, p[1], 0.07, y1 - y0 + 0.2, 0.07, Math.atan2(-uz, ux), steel); }
      const m = Math.round(len / 0.37), cw = len / m, ch = (y1 - y0) / ROWS;
      for (let i = 0; i < m; i++) for (let r = 0; r < ROWS; r++) for (let b = 0; b < 3; b++) {
        const f = (b + 0.5) / 3;
        if ((i + r) % 2) lat.wallQuad(q((i + f) * cw - 0.014), q((i + f) * cw + 0.014), y0 + r * ch, y0 + (r + 1) * ch, steel, 1, true);
        else lat.wallQuad(q(i * cw), q((i + 1) * cw), y0 + (r + f) * ch - 0.014, y0 + (r + f) * ch + 0.014, steel, 1, true);
      }
      kit.collision.addSegment(a, c, 0.2, 1.5, 'metal', 'wall', deckY + deckT);
    }
    kit.collision.addPolygon(deck, deckT, 'concrete', 'be:portico', deckY);
  }
  const colAt: V2[] = [P(-7.3, -2.5), P(7.55, -2.5), P(-7.5, -12.8), P(7.8, -12.85)], CS = 4.62, NECK = deckY - 0.58;
  for (const cp of colAt) {
    // veined pink granite up to the lintel line, plain white above it a touch slimmer, a shadow groove and a short head
    // under the slab
    const wh = new THREE.Color(1.45, 1.45, 1.42);
    kit.box('stone', cp[0], CS / 2, cp[1], 1.26, CS, 1.14, ROT, C.pink, 0.5);
    kit.box('white', cp[0], (CS + NECK) / 2, cp[1], 1.2, NECK - CS, 1.08, ROT, wh, 0.5);
    kit.box('dark', cp[0], NECK + 0.03, cp[1], 1.0, 0.06, 0.88, ROT, col('#3b3a38'), 0.5);
    kit.box('white', cp[0], (NECK + 0.06 + deckY) / 2, cp[1], 1.08, deckY - NECK - 0.06, 0.96, ROT, wh, 0.5);
    for (const [ds, dd, w] of [[0.632, 0, 1.14], [-0.632, 0, 1.14], [0, 0.572, 1.26], [0, -0.572, 1.26]]) for (const y of [CS * 0.25, CS * 0.75]) { // veined slabs
      const nx = S[0] * Math.sign(ds) + D[0] * Math.sign(dd), nz = S[1] * Math.sign(ds) + D[1] * Math.sign(dd);
      kit.signQuad(signs.pinkGranite, cp[0] + S[0] * ds + D[0] * dd, y, cp[1] + S[1] * ds + D[1] * dd, w - 0.01, CS / 2 - 0.015, nx, nz, false);
    }
    const cs = Math.cos(ROT), sn = Math.sin(ROT);
    const k = (x: number, z: number): V2 => [cp[0] + x * cs + z * sn, cp[1] - x * sn + z * cs];
    kit.collision.addPolygon([k(-0.63, -0.57), k(0.63, -0.57), k(0.63, 0.57), k(-0.63, 0.57)], deckY, 'concrete', 'be:column');
  }
  return glass;
}
