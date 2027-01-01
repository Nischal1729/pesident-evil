import { mainsPowered, worldUniforms } from './materials';
import * as THREE from 'three';
import type { SurfaceKind } from '../core/Events';
import type { StaticCollision } from '../sim/Collision';
import { GeoBuffer } from './buildings';
import { normalizeWinding } from './geom';
import { col, type DetailKey, type WorldKit } from './kit';
import { chairAt, FURNITURE, paperAt } from './dressing/furniture';
import { detailMaterial } from './surfaces/detail';
import { buildBEBridge } from './beShell';
import { BE_NORTH, BE_FRAME, BE_LEVELS, BE_SHELL, BE_WING, bePt, type V2 } from './layout';
import { pottedPlant, quad3, type P3 } from './shapes';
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
 *  - the enterable core (ground, 1st and 2nd floors): the triple-height lobby (lifts + TV, reception, the orange wall
 *    and the "Mahatma Gandhi" frieze over the mezzanine), the atrium with two floating timber stairs, galleries with
 *    black railings, CSE classrooms / labs / office off them, and a dog-leg stair core. Collision is registered the
 *    way it physically is (floors and slabs as prisms, flights as segmented ramps), so the nav graph links it all.
 *    The interior renders as one distance-culled LOD group (one mesh per shared material, no shadow casting).
 */

// ------------------------------------------------------------------------------------------------ frame helpers
const S = BE_FRAME.s, D = BE_FRAME.d;
const P = bePt;
const P3at = (s: number, d: number, y: number): P3 => { const q = P(s, d); return [q[0], y, q[1]]; };
/** GeoBuffer.box rotation: box local x runs along s, local z along d. */
const ROT = Math.atan2(-S[1], S[0]);
const NS: P3 = [S[0], 0, S[1]];
const ND: P3 = [D[0], 0, D[1]];
const NEG = (n: P3): P3 => [-n[0], -n[1], -n[2]];
const rect = (s0: number, s1: number, d0: number, d1: number): V2[] => [P(s0, d0), P(s1, d0), P(s1, d1), P(s0, d1)];

/** Box spanning s0..s1, d0..d1, y0..y1 in the BE frame. */
function bx(b: GeoBuffer, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, c?: THREE.Color, uv = 1): void {
  const q = P((s0 + s1) / 2, (d0 + d1) / 2);
  b.box(q[0], (y0 + y1) / 2, q[1], Math.abs(s1 - s0), y1 - y0, Math.abs(d1 - d0), ROT, c, uv);
}
/** Horizontal quad (floor facing up / ceiling facing down). */
function hq(b: GeoBuffer, s0: number, s1: number, d0: number, d1: number, y: number, up: boolean, c?: THREE.Color, uv = 0.5): void {
  quad3(b, [P3at(s0, d0, y), P3at(s1, d0, y), P3at(s1, d1, y), P3at(s0, d1, y)], [0, up ? 1 : -1, 0], c, uv);
}
/** Vertical quad on the line d = const (running along s), facing +d (face 1) or −d (face −1). */
function vqS(b: GeoBuffer, d: number, s0: number, s1: number, y0: number, y1: number, face: number, c?: THREE.Color, uv = 0.5): void {
  quad3(b, [P3at(s0, d, y0), P3at(s1, d, y0), P3at(s1, d, y1), P3at(s0, d, y1)], face > 0 ? ND : NEG(ND), c, uv);
}
/** Vertical quad on the line s = const (running along d), facing +s (face 1) or −s (face −1). */
function vqD(b: GeoBuffer, s: number, d0: number, d1: number, y0: number, y1: number, face: number, c?: THREE.Color, uv = 0.5): void {
  quad3(b, [P3at(s, d0, y0), P3at(s, d1, y0), P3at(s, d1, y1), P3at(s, d0, y1)], face > 0 ? NS : NEG(NS), c, uv);
}
function solid(c: StaticCollision, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, tag: string, surface: SurfaceKind = 'concrete'): void {
  c.addPolygon(rect(Math.min(s0, s1), Math.max(s0, s1), Math.min(d0, d1), Math.max(d0, d1)), y1 - y0, surface, tag, y0);
}
/**
 * Stair flight or ramp along `axis` from a0 (low end, y0) to a1 (high end, y1), c0..c1 across. Collided as `segs`
 * ramp prisms: each has its own flat underside `thick` below its low edge, so flights can stack in a stair core.
 */
function flight(c: StaticCollision, axis: 's' | 'd', a0: number, a1: number, c0: number, c1: number, y0: number, y1: number, tag: string, segs = 3, thick = 0.3): void {
  const cm = (c0 + c1) / 2;
  for (let k = 0; k < segs; k++) {
    const u0 = a0 + ((a1 - a0) * k) / segs, u1 = a0 + ((a1 - a0) * (k + 1)) / segs;
    const h0 = y0 + ((y1 - y0) * k) / segs, h1 = y0 + ((y1 - y0) * (k + 1)) / segs;
    const lo = Math.min(u0, u1), hi = Math.max(u0, u1);
    const poly = axis === 's' ? rect(lo, hi, c0, c1) : rect(c0, c1, lo, hi);
    c.addRamp(poly, axis === 's' ? P(u0, cm) : P(cm, u0), axis === 's' ? P(u1, cm) : P(cm, u1), h0, h1, 'concrete', tag, thick);
  }
}
/** Balustrade along a flight's edge (cross position `at`): a 0.2 m strip 1.1 m above the flight surface ('wall' tag). */
function flightRail(c: StaticCollision, axis: 's' | 'd', a0: number, a1: number, at: number, y0: number, y1: number, segs = 3): void {
  flight(c, axis, a0, a1, at - 0.1, at + 0.1, y0 + 1.1, y1 + 1.1, 'wall', segs, 1.45);
}
/** Straight balustrade / parapet on a floor ('wall' tag, so nothing stands on it). */
function rail(c: StaticCollision, a: [number, number], b: [number, number], floorY: number, h = 1.1): void {
  c.addSegment(P(a[0], a[1]), P(b[0], b[1]), 0.2, h, 'metal', 'wall', floorY);
}

// ------------------------------------------------------------------------------------------------ core plan
const L = BE_LEVELS;
const FLOORS = [L.G, L.F1, L.F2];
const SLAB = 0.3;
/** Visual ceiling per floor (the 2nd floor has a false ceiling under the solid block above). */
const CEIL = [L.F1 - SLAB, L.F2 - SLAB, L.top - 0.2];
const HEAD = 2.4; // doorway head height above the floor
/** The entrance bay under the tower: half-width and the plane of its stone, well behind the facade (camera fit of 3:47–3:52). */
const TOWER = { s: BE_SHELL.tower.s, d0: BE_SHELL.entryD };
const LOBBY = { s: 6.9, glass: BE_SHELL.entryD + 0.3, d1: 10 };
const MEZZ = 7.2; // front edge of the 1st/2nd-floor galleries over the lobby (they run back to d = 10)
const LC = { s: 3.4, d0: 10, d1: 12.6 }; // lift core behind the lobby
const HALL = { s: 7.6, d0: 10, d1: 27.6 };
const VOID = { s: 4.8, d0: 15, d1: 25 }; // atrium void through the 1st and 2nd floors
const ROOM = { s1: BE_WING, dm: 21, d1: 32 }; // room wings s ±7.6…±18.5 (layout.ts notch), partition at d 21
// doorways in the hall walls (s = ±7.6), every floor, 1 m from each room's front wall (the leaves fold back inside the
// room, clear of the partition at d 21)
const DOORS: [number, number][] = [[11, 13], [22.1, 24.1]];
const WINDOWS: [number, number][] = [[14.0, 16.2], [25.2, 27.2]]; // glazed panels onto the hall
const ST = { a: -2.5, b: 1.0, laneA: [27.6, 29.6] as [number, number], laneB: [29.8, 32] as [number, number], wc: 3.4 }; // stair core
const T1 = { s0: -4.8, s1: -2.4, d0: 16.7, d1: 25 }; // floating stair G → 1st (rises west), 2.4 m wide
const T2 = { s0: 2.4, s1: 4.8, d0: 15, d1: 25 }; // floating stair 1st → 2nd (rises east), 2.4 m wide
const LSTAIR = { s0: 4.5, s1: 6.9, d0: 3.0, d1: MEZZ }; // lobby stair G → mezzanine

// palette (vertex colours = albedo)
const C = {
  white: col('#eeece6'), ceiling: col('#f1f0ec'), floor: col('#90938e'), floorRoom: col('#a5a49f'), skirting: col('#26272a'),
  dado: col('#222326'), plum: col('#74544f'), top: col('#a48b75'), cream: col('#efe9dc'), trim: col('#c08a4c'), pvc: col('#eeeeea'), stone: col('#d8c9b1'), buff: col('#c9b394'), pink: col('#b49b8b'), granite: col('#8f8d88'),
  black: col('#1d1f22'), steel: col('#a9aeb3'), timber: col('#c08a4e'), timberDark: col('#8e5f33'), orange: col('#e08a1e'),
  door: col('#a8743f'), frame: col('#6b4a2c'), board: col('#27463a'), wood: col('#9a6a3e'), desk: col('#b98d5f'),
  legs: col('#3a3d41'), chair: col('#2e3238'), screen: col('#15181c'), maroon: col('#6d1f2a'), wave: col('#ece8e0'),
};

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
  buildBEEntrance(kit, signs);
  buildBEInterior(kit);
}

// ================================================================================================ entrance
function buildBEEntrance(kit: WorldKit, signs: SignUVs): void {
  const G = L.G;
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
      hq(kit.buf('white', P(s0, WD)[0], P(s0, WD)[1]), s0, s1, WD, WD + LG, WH + 0.012, true, white, 0.5); // the pavers: AREAS be_walk_*
      for (let s = s0 + 1.4; s < s1; s += 3.1) bx(kit.buf('dark', P(s, WD)[0], P(s, WD)[1]), s, s + 0.16, WD - 0.012, WD, 0.02, WH - 0.05, col('#1b1a18'));
      { // inside the entrance recess, beside the plinth
        const a = s1 < 0 ? -TOWER.s : s0, b = s1 < 0 ? s1 : TOWER.s;
        hq(wb, a, b, 0, TOWER.d0, WH, true, col('#a5a39d'), 0.5);
        kit.collision.addPolygon(rect(a, b, 0, TOWER.d0), WH, 'concrete', 'be:walk');
      }
      vqS(kit.buf('white', P(s0, WD)[0], P(s0, WD)[1]), WD, s0, s1, 0, WH + 0.012, -1, white);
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
  kit.collision.addPolygon(rect(-TOWER.s, -LOBBY.s, TOWER.d0, LOBBY.d1), L.top, 'concrete', 'be:pier');
  kit.collision.addPolygon(rect(LOBBY.s, TOWER.s, TOWER.d0, LOBBY.d1), L.top, 'concrete', 'be:pier');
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
    // (interior glazing is added into the same buffer by buildBEInterior via beGlass)
    beGlass = gb;
    beGlassMat = glassMat;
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
}

/** The lobby's spider-glass buffer (see-through); interior glazing joins it so it stays one draw call. */
let beGlass: GeoBuffer | null = null;
let beGlassMat: THREE.Material | null = null;

// ================================================================================================ interior
/** Always-on panels (tube lights, skylight diffusers, TV screens): unlit and slightly over-bright, vertex-tinted. */
function lampMaterial(): THREE.MeshBasicMaterial {
  return mainsPowered(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.45, 1.36), toneMapped: true }));
}

/** Set the largest bold font (≤ size) at which `text` fits in maxW. */
function fitFont(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: string, family: string): void {
  g.font = `${weight} ${size}px ${family}`;
  while (g.measureText(text).width > maxW && size > 8) { size -= 2; g.font = `${weight} ${size}px ${family}`; }
}

/** Canvas decals for the interior: frieze, department signs, pin boards, class boards, room plates, screens, the view outside. */
/** Seen through BE's classroom windows, soft as through dusty glass. Left half: flats behind the back wall; right half: trees and the next block. */
function outsideTexture(): THREE.CanvasTexture {
  const W = 1024, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!; let seed = 91; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#dfe9f1'); sky.addColorStop(0.7, '#f3efe4'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.filter = 'blur(1.6px)';
  const block = (x: number, w: number, h: number, wall: string, win: string) => {
    g.fillStyle = wall; g.fillRect(x, H - h, w, h);
    for (let y = H - h + 9; y < H - 20; y += 17) { g.fillStyle = 'rgba(70,72,74,0.28)'; g.fillRect(x, y + 11, w, 2); for (let k = x + 6; k < x + w - 9; k += 15) if (r() < 0.85) { g.fillStyle = win; g.fillRect(k, y, 8, 9); } }
  };
  for (let x = 0; x < 512;) { const w = 46 + r() * 58; block(x, w, 92 + r() * 92, ['#d9d2c3', '#cfc4ae', '#d8d9d6', '#c9b49b'][Math.floor(r() * 4)], '#7d8488'); x += w + r() * 34; }
  block(560, 210, 150, '#dcdad3', '#6f7a80'); block(850, 190, 128, '#d6cfc2', '#6f7a80');
  // tree tops in front, then the painted wall
  const trees = (x0: number, x1: number, y0: number, n: number) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * r() * (H - y0), q = 7 + r() * 15; g.fillStyle = ['#5c7046', '#6d8150', '#4c5f3c', '#7f9160'][Math.floor(r() * 4)]; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(x, y, q, q * 0.7, r(), 0, 7); g.fill(); } g.globalAlpha = 1; };
  trees(0, 512, 176, 170); trees(512, 1024, 122, 420);
  g.fillStyle = '#b9b0a2'; g.fillRect(0, H - 34, 512, 34); g.fillStyle = '#93705c'; g.fillRect(0, H - 34, 512, 4);
  g.filter = 'none'; g.fillStyle = 'rgba(244,242,234,0.3)'; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function decalTexture(): { tex: THREE.CanvasTexture; uv: Record<string, [number, number, number, number]> } {
  const W = 1024, H = 1536;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';
  const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif';
  const HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
  const uv: Record<string, [number, number, number, number]> = {};
  const reg = (k: string, x: number, y: number, w: number, h: number) => { uv[k] = [x / W + 0.5 / W, 1 - (y + h) / H + 0.5 / H, (x + w) / W - 0.5 / W, 1 - y / H - 0.5 / H]; };
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // Mahatma Gandhi frieze (white, grey line sketches of the Dandi march, chakra + tricolour swoosh, "150")
  {
    g.fillStyle = '#f7f6f2'; g.fillRect(0, 0, W, 128);
    seed = 7;
    g.strokeStyle = '#6d6d70'; g.lineWidth = 2; g.lineCap = 'round';
    // marchers in line, drawn with a pen: draped shawls and dhotis, bare shins, some with long staffs, a leader in front
    for (let i = 0; i < 21; i++) {
      const lead = i === 20, x = 26 + i * 31 + r() * 9 + (lead ? 12 : 0), base = 119, hh = (lead ? 96 : 74) + r() * 13, q = hh / 100, bow = 3 + r() * 5, st = (r() - 0.5) * 6;
      const pt = (a: number, b: number): [number, number] => [x + a * q, base - b * q];
      const line = (...p: [number, number][]) => { g.beginPath(); p.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
      g.lineWidth = lead ? 2.2 : 1.6; g.strokeStyle = '#5f5f63';
      const shawl: [number, number][] = [pt(-4 + bow, 84), pt(-15, 70), pt(-17, 34 + st), pt(14, 31), pt(17, 60), pt(8 + bow, 83)];
      g.fillStyle = ['#ecebe6', '#dddcd8', '#f7f6f2'][Math.floor(r() * 3)]; g.beginPath(); shawl.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); g.stroke();
      line(pt(-9, 62), pt(2, 34)); line(pt(-1, 70), pt(9, 36)); line(pt(8, 72), pt(-8, 48));
      line(pt(-13, 34), pt(-15 - st, 14), pt(-20 - st, 1), pt(-14 - st, 0)); line(pt(-3, 33), pt(-8 - st, 15)); // back leg
      line(pt(3, 32), pt(13 + st, 16), pt(12 + st, 1), pt(20 + st, 0)); line(pt(12, 32), pt(20 + st, 17)); // front leg
      g.beginPath(); g.ellipse(x + (4 + bow) * q, base - 93 * q, 6.4 * q, 8 * q, 0.15, 0, 7); g.fillStyle = '#f7f6f2'; g.fill(); g.stroke();
      if (r() < 0.35 && !lead) { g.fillStyle = '#8b8b8e'; g.beginPath(); g.ellipse(x + (3 + bow) * q, base - 99 * q, 8 * q, 4 * q, -0.1, 0, 7); g.fill(); } // cap or turban
      if (lead || i % 4 === 1) { line(pt(12, 58), pt(24, 60)); line(pt(26, 88), pt(22, 0)); }
    }
    const cx = 752, cy = 64;
    g.strokeStyle = '#ff9933'; g.lineWidth = 9; g.beginPath(); g.arc(cx - 30, cy + 70, 95, -1.9, -0.9); g.stroke();
    g.strokeStyle = '#138808'; g.beginPath(); g.arc(cx - 30, cy + 90, 95, -1.7, -0.8); g.stroke();
    g.strokeStyle = '#1b2a7a'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 34, 0, Math.PI * 2); g.stroke();
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34); g.stroke(); }
    g.fillStyle = '#2b2b2e'; g.textBaseline = 'middle'; g.textAlign = 'left';
    const tx = 806, tw = W - tx - 12;
    fitFont(g, 'MAHATMA', tw, 40, '800', SANS); g.fillText('MAHATMA', tx, 46);
    g.fillText('GANDHI', tx, 90);
    g.font = `700 22px ${SANS}`; g.fillText('150', tx, 16);
    reg('frieze', 0, 0, W, 128);
  }
  // department signs: crimson plate with a thin white border, Kannada over English, set left (2026 walk 4:08)
  const dept = (key: string, x: number, kn: string, en: string) => {
    g.fillStyle = '#b81f2b'; g.fillRect(x, 128, 512, 128); g.strokeStyle = '#e9d9d6'; g.lineWidth = 3; g.strokeRect(x + 3, 131, 506, 122);
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    fitFont(g, kn, 470, 24, '600', KN); g.fillText(kn, x + 20, 162);
    g.font = `700 25px ${SANS}`; g.fillText('Department of', x + 20, 202);
    fitFont(g, en, 470, 27, '700', SANS); g.fillText(en, x + 20, 232);
    reg(key, x, 128, 512, 128);
  };
  dept('cse', 0, 'ಗಣಕಯಂತ್ರ ಮತ್ತು ವಿಜ್ಞಾನ ಇಂಜಿನಿಯರಿಂಗ್ ವಿಭಾಗ', 'Computer Science and Engineering');
  dept('ece', 512, 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್ ಮತ್ತು ಸಂವಹನ ಇಂಜಿನಿಯರಿಂಗ್ ವಿಭಾಗ', 'Electronics & Communication Engineering');
  // room plates (orange-red, white text), 16 slots of 128 x 64
  const plates = ['G01 CSE OFFICE', 'G02 CLASSROOM', 'G03 CSE LAB 1', 'G04 CLASSROOM', '101 CLASSROOM', '102 CSE LAB 2', '103 CLASSROOM', '104 CLASSROOM', '201 CSE LAB 3', '202 CLASSROOM', '203 CSE LAB 4', '204 CLASSROOM', 'WC', 'LIFT', 'STAIRS', 'EXIT'];
  plates.forEach((t, i) => {
    const x = (i % 8) * 128, y = 256 + Math.floor(i / 8) * 64;
    g.fillStyle = i >= 12 ? '#2f3a40' : '#d8472b'; g.fillRect(x + 2, y + 2, 124, 60);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const [num, ...rest] = t.split(' ');
    if (rest.length) { g.font = `800 26px ${SANS}`; g.fillText(num, x + 64, y + 22); g.font = `600 14px ${SANS}`; g.fillText(rest.join(' '), x + 64, y + 46); }
    else { g.font = `800 28px ${SANS}`; g.fillText(num, x + 64, y + 33); }
    reg(`plate${i}`, x, y, 128, 64);
  });
  // floor numbers for the stair core (G / 1 / 2)
  ['G', '1', '2'].forEach((t, i) => {
    const x = i * 128, y = 384;
    g.fillStyle = '#f2f1ec'; g.fillRect(x, y, 128, 128);
    g.fillStyle = '#d8472b'; g.fillRect(x + 8, y + 8, 112, 112);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 84px ${SANS}`; g.fillText(t, x + 64, y + 70);
    reg(`floor${i}`, x, y, 128, 128);
  });
  // monitors: a log-in page, a half-written program, an exam portal that never came back, a lost connection
  {
    const scr = (k: number, bg: string) => { const x = 384 + k * 128; g.fillStyle = bg; g.fillRect(x, 384, 128, 72); reg(`screen${k}`, x, 384, 128, 72); g.textAlign = 'left'; g.textBaseline = 'middle'; return x; };
    let x = scr(0, '#1c3b5e'); g.fillStyle = '#f2f4f6'; g.fillRect(x + 38, 398, 52, 44); g.fillStyle = '#c9ced4'; g.fillRect(x + 43, 412, 42, 6); g.fillRect(x + 43, 422, 42, 6); g.fillStyle = '#e06a2c'; g.fillRect(x + 43, 432, 42, 6); g.fillStyle = '#33414f'; g.font = `700 7px ${SANS}`; g.fillText('CSE LAB', x + 47, 405);
    x = scr(1, '#1e2227'); ['#c586c0', '#9cdcfe', '#9cdcfe', '#ce9178', '#6a9955', '#dcdcaa', '#9cdcfe', '#c586c0', '#d4d4d4'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + 8 + ((i * 7) % 4) * 6, 390 + i * 7, 22 + ((i * 37) % 60), 2.4); }); g.fillStyle = '#2a2f36'; g.fillRect(x, 384, 6, 72);
    x = scr(2, '#f3f4f2'); g.fillStyle = '#8a1d28'; g.fillRect(x, 384, 128, 11); g.fillStyle = '#ffffff'; g.font = `700 7px ${SANS}`; g.fillText('ISA-2  ·  UE23CS', x + 6, 390); g.fillStyle = '#333'; g.font = `600 8px ${SANS}`; g.fillText('Time left  00:00', x + 32, 418); g.fillStyle = '#777'; g.font = `500 7px ${SANS}`; g.fillText('Saving your answers…', x + 28, 432);
    x = scr(3, '#0a1f7a'); g.fillStyle = '#ffffff'; g.font = `600 8px ${SANS}`; g.fillText('No connection to server', x + 20, 414); g.fillText('Retrying in 30 s', x + 34, 428);
    // the television over the lifts
    g.fillStyle = '#10131a'; g.fillRect(896, 384, 128, 72); g.fillStyle = '#d7dbe0'; g.font = `700 11px ${SANS}`; g.textAlign = 'center'; g.fillText('NO SIGNAL', 960, 420); reg('tv', 896, 384, 128, 72);
  }
  // pin boards: maroon felt in a white frame with student work in rows (2021 tour 4:03, 4:24), four different ones
  for (let v = 0; v < 4; v++) {
    const x0 = (v % 2) * 512, y0 = 512 + (v >> 1) * 256;
    seed = 31 + v * 977;
    g.fillStyle = v === 3 ? '#d4572a' : '#6b1a2b'; g.fillRect(x0, y0, 512, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; g.fillRect(x0 + r() * 510, y0 + r() * 254, 2, 1); }
    const cols = [7, 5, 6, 4][v], rows = [3, 2, 3, 2][v], cw = 492 / cols, ch = 236 / rows;
    for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
      if (r() < [0.12, 0.08, 0.2, 0.25][v]) continue;
      const w = cw * (0.78 + r() * 0.1), h = ch * (0.78 + r() * 0.1), x = x0 + 10 + c * cw + (cw - w) / 2, y = y0 + 10 + q * ch + (ch - h) / 2;
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((r() - 0.5) * 0.05); g.translate(-w / 2, -h / 2);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(2, 3, w, h);
      if (v === 0) { // poster studies in black, white and red
        const inv = r() < 0.5; g.fillStyle = inv ? '#17171a' : '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = inv ? '#f4f2ec' : '#17171a';
        const t = Math.floor(r() * 4);
        if (t === 0) { g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.3, 0, 7); g.fill(); g.fillStyle = '#b3272d'; g.fillRect(w * 0.2, h * 0.75, w * 0.6, h * 0.1); }
        else if (t === 1) for (let k = 0; k < 6; k++) g.fillRect(w * 0.12, h * (0.1 + k * 0.14), w * (0.3 + r() * 0.5), h * 0.07);
        else if (t === 2) { g.beginPath(); g.moveTo(w * 0.1, h * 0.9); g.lineTo(w * 0.5, h * 0.12); g.lineTo(w * 0.9, h * 0.9); g.fill(); }
        else { g.beginPath(); g.arc(w * 0.5, h, w * 0.45, Math.PI, 0); g.fill(); g.beginPath(); g.arc(w * 0.5, h * 0.4, w * 0.16, 0, 7); g.fill(); }
      } else if (v === 1) { // drawing sheets: elevations and sketch perspectives
        g.fillStyle = '#efeadd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#55524c'; g.lineWidth = 1;
        const n = 3 + Math.floor(r() * 4); let bx0 = w * 0.1; for (let k = 0; k < n; k++) { const bw = (w * 0.8) / n, bh = h * (0.2 + r() * 0.45); g.strokeRect(bx0, h * 0.78 - bh, bw, bh); for (let m = 1; m < 4; m++) { g.beginPath(); g.moveTo(bx0, h * 0.78 - (bh * m) / 4); g.lineTo(bx0 + bw, h * 0.78 - (bh * m) / 4); g.stroke(); } bx0 += bw; }
        g.beginPath(); g.moveTo(w * 0.05, h * 0.78); g.lineTo(w * 0.95, h * 0.78); g.stroke(); g.fillStyle = ['#8fae7e', '#c98f5a', '#7f9db3'][Math.floor(r() * 3)]; g.globalAlpha = 0.6; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(w * (0.1 + r() * 0.8), h * 0.74, h * 0.07, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#77736a'; g.fillRect(w * 0.7, h * 0.88, w * 0.22, 2);
      } else if (v === 2) { // colour photographs and collages
        const p2 = [['#d9a13b', '#7c3f22'], ['#3f6f8f', '#c9d8e0'], ['#c44536', '#f0d9b5'], ['#4d7c57', '#e6e2c8'], ['#5b4a7a', '#d9b8d4']][Math.floor(r() * 5)];
        g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, w, h); g.fillStyle = p2[0]; g.fillRect(3, 3, w - 6, h * 0.62); g.fillStyle = p2[1]; g.beginPath(); g.arc(w * (0.3 + r() * 0.4), h * 0.4, h * 0.17, 0, 7); g.fill(); g.fillRect(3, h * 0.5, w - 6, h * 0.14); g.fillStyle = '#8b8b88'; for (let k = 0; k < 3; k++) g.fillRect(5, h * (0.72 + k * 0.09), w * (0.45 + r() * 0.4), 1.5);
      } else { // notices by the entrance
        g.fillStyle = ['#f7f5ee', '#f3e2a6', '#dfeaf2'][Math.floor(r() * 3)]; g.fillRect(0, 0, w, h); g.fillStyle = '#8a1d28'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 13px ${SANS}`; g.fillText(['TIMETABLE', 'HACKATHON', 'LOST & FOUND', 'ISA SEATING', 'BLOOD CAMP', 'BUS ROUTES', 'WORKSHOP', 'NOTICE'][(c * 2 + q) % 8], w / 2, h * 0.14);
        g.fillStyle = '#6a6a6a'; for (let k = 0; k < 8; k++) g.fillRect(w * 0.1, h * (0.28 + k * 0.08), w * (0.45 + r() * 0.35), 2);
      }
      g.restore();
      g.fillStyle = '#d8dce0'; g.beginPath(); g.arc(x + w / 2, y + 3, 2, 0, 7); g.fill();
    }
    reg(`pin${v}`, x0, y0, 512, 256);
  }
  // class boards: green, white, green in a timber frame, three lectures (2026 walk 4:22)
  const board = (v: number, left: string[], mid: string[], right: string[]) => {
    const y = 1024 + v * 170;
    g.fillStyle = '#b9823f'; g.fillRect(0, y, 1024, 170);
    for (const x of [8, 674]) { g.fillStyle = '#2d5e49'; g.fillRect(x, y + 8, 342, 154); g.fillStyle = 'rgba(255,255,255,0.05)'; seed = 5 + v + x; for (let k = 0; k < 26; k++) { g.beginPath(); g.ellipse(x + r() * 340, y + 10 + r() * 150, 30 + r() * 40, 5 + r() * 9, -0.25, 0, 7); g.fill(); } }
    g.fillStyle = '#eceff0'; g.fillRect(358, y + 8, 308, 154);
    const put = (x: number, lines: string[], c: string, sz: number, w: number) => { g.save(); g.beginPath(); g.rect(x - 6, y + 8, w, 154); g.clip(); g.fillStyle = c; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; lines.forEach((t, i) => { g.font = `${i ? 500 : 700} ${i ? sz : sz + 3}px ${HAND}`; g.fillText(t, x + (i % 3), y + 34 + i * (sz + 6)); }); g.restore(); };
    put(24, left, 'rgba(240,241,232,0.86)', 18, 326); put(372, mid, '#27408b', 17, 294); put(690, right, 'rgba(240,241,232,0.86)', 18, 326);
    reg(`board${v}`, 0, y, 1024, 170);
  };
  board(0, ['Unit 3 — Deadlock', '1. mutual exclusion', '2. hold and wait', '3. no pre-emption', '4. circular wait'], ['P1 → R1 → P2 → R2 → P1', 'break any ONE of the four', 'and the cycle is gone', '(this is on Monday)'], ['Ostrich algorithm:', 'pretend there is', 'no problem.', '— used by most systems']);
  board(1, ['Graphs — BFS', 'queue ← start', 'while queue not empty:', '  u ← pop;  visit u', '  push unseen nbrs'], ['Spread from one node:', 'day 1: 1   day 2: 4', 'day 3: 16  day 4: 64', 'who is NOT reachable?'], ['H.W. 6.2, 6.4, 6.7', 'Quiz: Monday 8:45', '', 'pls clean the board']);
  board(2, ['Signals — sampling', 'fs ≥ 2 fmax', 'else: aliasing', 'x(nT) = x(t)|t=nT'], ['STAIRS WEST = CLEAR', 'lifts are NOT safe', 'we went UP. 9 people.', 'Tue 6:10 pm'], ['Find the period:', 'x[n] = cos(0.4πn)', 'N = 5  ✓']);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, uv };
}

function buildBEInterior(kit: WorldKit): void {
  const col_ = kit.collision;
  const bufs = new Map<string, GeoBuffer>();
  const B = (k: DetailKey | 'lamp' | 'decal' | 'screen' | 'day'): GeoBuffer => { let b = bufs.get(k); if (!b) bufs.set(k, (b = new GeoBuffer({ color: true }))); return b; };
  const glass = beGlass ?? new GeoBuffer();
  const { tex, uv } = decalTexture();

  /** Decal quad facing direction n (world, horizontal) centred at (s, d, y). */
  const decal = (key: string, s: number, d: number, y: number, w: number, h: number, n: P3, into: 'decal' | 'screen' = 'decal') => {
    const r = uv[key];
    if (!r) return;
    const b = B(into);
    const rx = n[2], rz = -n[0]; // right vector for a viewer looking along −n
    const q = P(s, d);
    const x = q[0] + n[0] * 0.012, z = q[1] + n[2] * 0.012;
    const i0 = b.vert(x - rx * w / 2, y - h / 2, z - rz * w / 2, n[0], 0, n[2], r[0], r[1]);
    const i1 = b.vert(x + rx * w / 2, y - h / 2, z + rz * w / 2, n[0], 0, n[2], r[2], r[1]);
    const i2 = b.vert(x + rx * w / 2, y + h / 2, z + rz * w / 2, n[0], 0, n[2], r[2], r[3]);
    const i3 = b.vert(x - rx * w / 2, y + h / 2, z - rz * w / 2, n[0], 0, n[2], r[0], r[3]);
    b.quad(i0, i1, i2, i3);
  };
  const tube = (s: number, d: number, y: number, alongS: boolean, len = 1.2) => {
    if (alongS) { bx(B('metal'), s - len / 2 - 0.03, s + len / 2 + 0.03, d - 0.07, d + 0.07, y - 0.05, y, C.white); bx(B('lamp'), s - len / 2, s + len / 2, d - 0.03, d + 0.03, y - 0.075, y - 0.045, C.white); }
    else { bx(B('metal'), s - 0.07, s + 0.07, d - len / 2 - 0.03, d + len / 2 + 0.03, y - 0.05, y, C.white); bx(B('lamp'), s - 0.03, s + 0.03, d - len / 2, d + len / 2, y - 0.075, y - 0.045, C.white); }
  };

  /**
   * BE's wall finish towards halls and lobby: white with a black skirting 0.3 m high and a thin black rail at 1 m (2021 and
   * 2026 walks). Along s at depth `at` (axis 's') or along d at position `at` (axis 'd'); `face` = side it shows to.
   */
  const trim = (axis: 's' | 'd', at: number, a: number, b: number, face: number, fy: number, rail2 = true) => {
    if (b - a < 0.05) return;
    const pt = B('paint');
    if (axis === 's') vqS(pt, at + face * 0.012, a, b, fy, fy + 0.3, face, C.skirting); else vqD(pt, at + face * 0.012, a, b, fy, fy + 0.3, face, C.skirting);
    if (!rail2) return;
    const o0 = Math.min(at, at + face * 0.03), o1 = Math.max(at, at + face * 0.03);
    if (axis === 's') bx(pt, a, b, o0, o1, fy + 1.0, fy + 1.045, C.dado); else bx(pt, o0, o1, a, b, fy + 1.0, fy + 1.045, C.dado);
  };
  /** Slim frame, lower lip and a dull sheen on a switched-off screen; the panel's front lies at `at` along s ('s': across d) or d. */
  const bezel = (axis: 's' | 'd', at: number, face: number, a: number, b: number, y0: number, y1: number) => {
    const m = B('metal'), fr = col('#3c4044'), lip = col('#24272a'), put = (u0: number, u1: number, v0: number, v1: number, out: number, c: THREE.Color) => { const p0 = Math.min(at, at + face * out), p1 = Math.max(at, at + face * out); if (axis === 's') bx(m, u0, u1, p0, p1, v0, v1, c); else bx(m, p0, p1, u0, u1, v0, v1, c); };
    put(a - 0.012, a + 0.014, y0, y1, 0.008, fr); put(b - 0.014, b + 0.012, y0, y1, 0.008, fr); put(a - 0.012, b + 0.012, y1 - 0.014, y1 + 0.012, 0.008, fr); put(a - 0.012, b + 0.012, y0 - 0.012, y0 + 0.035, 0.01, fr);
    put((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, y0 + 0.006, y0 + 0.018, 0.012, lip); put(a + 0.03, a + 0.036, y0 + 0.012, y0 + 0.018, 0.0125, col('#c0392b'));
  };
  /** Pin board in a white steel frame on castors, `half` wide each way along s or d; felt on both sides. */
  const boardStand = (axis: 's' | 'd', s: number, d: number, fy: number, a: string, b: string, half = 1.2) => {
    const fr = B('paint'), wh = col('#ebeae4'), h = half / 2;
    const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, c: THREE.Color) => axis === 's' ? bx(fr, s + u0, s + u1, d + v0, d + v1, y0, y1, c) : bx(fr, s + v0, s + v1, d + u0, d + u1, y0, y1, c);
    const y0 = fy + 0.78, y1 = y0 + h * 2 + 0.06;
    box(-half, half, -0.02, 0.02, y0, y1, wh);
    for (const u of [-half, half]) {
      box(u - 0.025, u + 0.025, -0.03, 0.03, fy + 0.1, y1 + 0.04, wh); box(u - 0.025, u + 0.025, -0.29, 0.29, fy + 0.08, fy + 0.13, wh);
      for (const v of [-0.26, 0.26]) box(u - 0.02, u + 0.02, v - 0.035, v + 0.035, fy, fy + 0.08, C.black);
    }
    box(-half, half, -0.02, 0.02, fy + 0.3, fy + 0.34, wh);
    const n = axis === 's' ? ND : NS, off = 0.022;
    for (const [k, sg] of [[a, 1], [b, -1]] as [string, number][]) decal(k, s + (axis === 'd' ? sg * off : 0), d + (axis === 's' ? sg * off : 0), (y0 + y1) / 2, half * 2 - 0.08, h * 2, sg > 0 ? n : NEG(n));
    if (axis === 's') solid(col_, s - half, s + half, d - 0.15, d + 0.15, fy, y1, 'be:board'); else solid(col_, s - 0.15, s + 0.15, d - half, d + half, fy, y1, 'be:board');
  };

  // ============================================================ collision: floors, slabs, cores, walls
  // ground floor: one podium prism under the whole core (the lobby and plinth tops meet at the glass line)
  col_.addPolygon([P(-LOBBY.s, TOWER.d0), P(-LOBBY.s, LOBBY.glass), P(-TOWER.s, LOBBY.glass), P(-TOWER.s, 10), P(-ROOM.s1, 10), P(-ROOM.s1, ROOM.d1), P(ROOM.s1, ROOM.d1), P(ROOM.s1, 10), P(TOWER.s, 10), P(TOWER.s, LOBBY.glass), P(LOBBY.s, LOBBY.glass), P(LOBBY.s, TOWER.d0)], L.G, 'concrete', 'be:floor');
  // lift core
  solid(col_, -LC.s, LC.s, LC.d0, LC.d1, L.G, L.top, 'be:core');
  // WC / service block beside the stair core
  solid(col_, ST.wc, HALL.s + 0.1, HALL.d1, ROOM.d1, L.G, L.top, 'be:core');
  // 1st / 2nd floor slabs (holes: the lobby void, the atrium void, the stair well)
  const slabRects: [number, number, number, number][] = [
    [-LOBBY.s, LOBBY.s, MEZZ, LOBBY.d1], // galleries over the lobby's back
    [-HALL.s, -LC.s, LC.d0, LC.d1], [LC.s, HALL.s, LC.d0, LC.d1], // passages beside the lift core
    [-HALL.s, HALL.s, LC.d1, VOID.d0], // east gallery
    [-HALL.s, -VOID.s, VOID.d0, VOID.d1], [VOID.s, HALL.s, VOID.d0, VOID.d1], // north / south galleries
    [-HALL.s, HALL.s, VOID.d1, HALL.d1], // west gallery
    [-ROOM.s1, -HALL.s, HALL.d0, ROOM.d1], [HALL.s, ROOM.s1, HALL.d0, ROOM.d1], // room wings
    [-HALL.s, ST.a, HALL.d1, ROOM.d1], // stair landing
  ];
  for (const fy of [L.F1, L.F2]) for (const [s0, s1, d0, d1] of slabRects) solid(col_, s0, s1, d0, d1, fy - SLAB, fy, 'be:slab');
  // walls between the hall and the room wings / stair core (s = ±7.6), with doorways on every floor
  const wallRun = (s: number, cuts: [number, number][], d0: number, d1: number) => {
    let a = d0;
    for (const [c0, c1] of [...cuts, [d1, d1] as [number, number]]) {
      if (c0 - a > 0.05) solid(col_, s - 0.1, s + 0.1, a, c0, L.G, L.top, 'be:wall');
      if (c1 > c0) for (let f = 0; f < 3; f++) solid(col_, s - 0.1, s + 0.1, c0, c1, FLOORS[f] + HEAD, f < 2 ? FLOORS[f + 1] - SLAB : L.top, 'be:wall');
      a = c1;
    }
  };
  for (const sg of [-1, 1]) {
    wallRun(sg * HALL.s, DOORS, HALL.d0, ROOM.d1);
    solid(col_, sg * (HALL.s + 0.1), sg * ROOM.s1, ROOM.dm - 0.1, ROOM.dm + 0.1, L.G, L.top, 'be:wall'); // room partition
  }
  // stair core: segmented flights (stack cleanly), mid landings, spine wall
  const [a0, a1] = ST.laneA, [b0, b1] = ST.laneB;
  flight(col_, 's', ST.a, ST.b, a0, a1, L.G, (L.G + L.F1) / 2, 'stair');
  flight(col_, 's', ST.b, ST.a, b0, b1, (L.G + L.F1) / 2, L.F1, 'stair');
  flight(col_, 's', ST.a, ST.b, a0, a1, L.F1, (L.F1 + L.F2) / 2, 'stair');
  flight(col_, 's', ST.b, ST.a, b0, b1, (L.F1 + L.F2) / 2, L.F2, 'stair');
  solid(col_, ST.b, ST.wc, a0, b1, (L.G + L.F1) / 2 - SLAB, (L.G + L.F1) / 2, 'landing');
  solid(col_, ST.b, ST.wc, a0, b1, (L.F1 + L.F2) / 2 - SLAB, (L.F1 + L.F2) / 2, 'landing');
  solid(col_, ST.a, ST.b - 0.4, a1, b0, L.G, L.top, 'be:wall'); // (stops short of the half landings: walkers cut the turn)
  for (const m of [(L.G + L.F1) / 2, (L.F1 + L.F2) / 2]) solid(col_, ST.b - 0.4, ST.b, a1, b0, m - SLAB, m, 'landing');
  solid(col_, ST.a, ST.wc, HALL.d1 - 0.12, HALL.d1, L.G, L.top, 'be:wall'); // wall between hall and stair (2026 walk 4:02–4:10); the way in is the landing at its north end
  rail(col_, [ST.a, a0], [ST.a, a1], L.F2);
  // floating timber stairs in the atrium + the lobby stair
  flight(col_, 'd', T1.d0, T1.d1, T1.s0, T1.s1, L.G, L.F1, 'stair');
  flight(col_, 'd', T2.d1, T2.d0, T2.s0, T2.s1, L.F1, L.F2, 'stair');
  flight(col_, 'd', LSTAIR.d0, LSTAIR.d1, LSTAIR.s0, LSTAIR.s1, L.G, L.F1, 'stair');
  flightRail(col_, 'd', T1.d0, T1.d1, T1.s1, L.G, L.F1);
  flightRail(col_, 'd', T2.d1, T2.d0, T2.s0, L.F1, L.F2);
  flightRail(col_, 'd', LSTAIR.d0, LSTAIR.d1, LSTAIR.s0, L.G, L.F1);
  // gallery balustrades round the voids
  rail(col_, [-LOBBY.s, MEZZ], [LSTAIR.s0, MEZZ], L.F1);
  rail(col_, [-LOBBY.s, MEZZ], [LOBBY.s, MEZZ], L.F2);
  for (const [f, fy] of [[1, L.F1], [2, L.F2]] as [number, number][]) {
    rail(col_, [-VOID.s, VOID.d0], [f === 2 ? T2.s0 : VOID.s, VOID.d0], fy);
    rail(col_, [f === 1 ? T1.s1 : -VOID.s, VOID.d1], [f === 1 ? T2.s0 : VOID.s, VOID.d1], fy);
    rail(col_, [-VOID.s, VOID.d0], [-VOID.s, VOID.d1], fy);
    rail(col_, [VOID.s, VOID.d0], [VOID.s, VOID.d1], fy);
  }

  // ============================================================ visuals: floors, ceilings, slab edges
  const flr = B('polished'), pl = B('plaster'), pt = B('paint');
  // ground floor finishes
  hq(flr, -LOBBY.s, LOBBY.s, LOBBY.glass, LOBBY.d1, L.G + 0.004, true, C.floor, 0.5);
  hq(flr, -HALL.s, HALL.s, HALL.d0, HALL.d1, L.G + 0.004, true, C.floor, 0.5);
  hq(flr, -HALL.s, ST.wc, HALL.d1, ROOM.d1, L.G + 0.004, true, C.floor, 0.5);
  for (const sg of [-1, 1]) hq(flr, sg * HALL.s, sg * ROOM.s1, HALL.d0, ROOM.d1, L.G + 0.004, true, C.floorRoom, 0.5);
  for (const fy of [L.F1, L.F2]) {
    for (const [s0, s1, d0, d1] of slabRects) {
      const room = Math.abs(s0) >= HALL.s - 0.01 && Math.abs(s1) >= HALL.s - 0.01 && Math.sign(s0) === Math.sign(s1) && Math.abs(s0 + s1) > 2 * HALL.s;
      hq(flr, s0, s1, d0, d1, fy + 0.004, true, room ? C.floorRoom : C.floor, 0.5);
      hq(pl, s0, s1, d0, d1, fy - SLAB, false, C.ceiling, 0.5);
    }
  }
  // 2nd-floor false ceiling over everything (lobby, atrium, stair well included)
  hq(pl, -LOBBY.s, LOBBY.s, LOBBY.glass, LOBBY.d1, CEIL[2], false, C.ceiling, 0.5);
  hq(pl, -HALL.s, HALL.s, HALL.d0, ROOM.d1, CEIL[2], false, C.ceiling, 0.5);
  for (const sg of [-1, 1]) hq(pl, sg * HALL.s, sg * ROOM.s1, HALL.d0, ROOM.d1, CEIL[2], false, C.ceiling, 0.5);
  // slab edges at the voids (thick white bands) + the frieze bulkhead over the lobby
  for (const fy of [L.F1, L.F2]) {
    const y0 = fy - SLAB - 0.15, y1 = fy + 0.12;
    vqS(pl, MEZZ, -LOBBY.s, LOBBY.s, y0, y1, -1, C.white);
    hq(pl, -LOBBY.s, LOBBY.s, MEZZ - 0.001, MEZZ, y0, false, C.white);
    vqS(pl, VOID.d0, -VOID.s, VOID.s, y0, y1, 1, C.white);
    vqS(pl, VOID.d1, -VOID.s, VOID.s, y0, y1, -1, C.white);
    vqD(pl, -VOID.s, VOID.d0, VOID.d1, y0, y1, 1, C.white);
    vqD(pl, VOID.s, VOID.d0, VOID.d1, y0, y1, -1, C.white);
    vqS(pl, HALL.d1, ST.a, ST.wc, y0, y1, 1, C.white);
    vqD(pl, ST.a, HALL.d1, ROOM.d1, y0, y1, 1, C.white);
  }
  vqS(pl, MEZZ, -LOBBY.s, LOBBY.s, 6.1, L.F2 - SLAB - 0.15, -1, C.white); // bulkhead carrying the frieze
  hq(pl, -LOBBY.s, LOBBY.s, MEZZ, MEZZ + 0.25, 6.1, false, C.white);
  vqS(pl, MEZZ + 0.25, -LOBBY.s, LOBBY.s, 6.1, L.F2 - SLAB, 1, C.white);
  // the frieze hangs on the edge of the first gallery, over the way in to the orange wall (2023 tour 3:00, 2026 walk 4:02)
  bx(pl, -LOBBY.s, LSTAIR.s0 - 0.1, MEZZ - 0.06, MEZZ, 3.05, 4.44, C.white);
  decal('frieze', (LSTAIR.s0 - 0.1 - LOBBY.s) / 2, MEZZ - 0.06, 3.745, 10.9, 1.36, NEG(ND));

  // ============================================================ walls (visual): lobby sides, jogs, lift core, hall walls, rooms
  // lobby side walls (faces of the solid piers' back strips), full height
  for (const sg of [-1, 1]) {
    vqD(pl, sg * LOBBY.s, LOBBY.glass, LOBBY.d1, L.G, CEIL[2], -sg, C.white);
    vqS(pl, LOBBY.d1, sg * LOBBY.s, sg * HALL.s, L.G, CEIL[2], 1, C.white); // jog into the hall
    vqS(pl, HALL.d0 + 0.02, sg * HALL.s, sg * ROOM.s1, L.G, CEIL[2], 1, C.white); // room wing east wall
    vqD(pl, sg * (ROOM.s1 - 0.02), HALL.d0, ROOM.d1, L.G, CEIL[2], -sg, C.white); // room wing outer wall
  }
  vqS(pl, ROOM.d1 - 0.02, -ROOM.s1, ROOM.s1, L.G, CEIL[2], -1, C.white); // west wall of the core
  // Hidden shadow casters 0.6 m inside the solid block, behind the core's west wall and the north wing's outer wall (the
  // sides the WNW sun comes from). The sun's constant depth bias (−0.0004 of the 399 m light frustum ≈ 0.16 m) let light
  // onto a thin strip of floor along the base of those walls: their caster, the `bblock` notch face, is only centimetres
  // from the floor there. Facing away from the sun, these land in the shadow map in front of that face; buried in the
  // block, they are never seen. (Dropping the global bias instead makes the double-sided tree foliage self-shadow.)
  {
    const q = P(0, ROOM.d1 + 0.6), hb = kit.buf('plaster', q[0], q[1]);
    vqS(hb, ROOM.d1 + 0.6, -ROOM.s1 - 0.7, ROOM.s1 + 0.7, 0, L.top + 0.1, -1);
    vqD(hb, -(ROOM.s1 + 0.6), HALL.d0 - 0.7, ROOM.d1 + 0.7, 0, L.top + 0.1, 1);
    vqD(hb, ROOM.s1 + 0.6, HALL.d0 - 0.7, ROOM.d1 + 0.7, 0, L.top + 0.1, -1); // the evening sun also comes from west-south-west, the moon from the south-east
    { const e = ROOM.s1 + 0.6, f = ROOM.d1 + 0.6, y = L.top + 0.05; // and a lid: the storeys above are drawn as single-sided faces, which let the sun down between wall and ceiling
      hb.flatPoly([P(-e, HALL.d0 - 0.6), P(e, HALL.d0 - 0.6), P(e, f), P(-e, f)], y, undefined, 0.5, true);
      hb.flatPoly([P(-8.9, 1.9), P(8.9, 1.9), P(8.9, HALL.d0 - 0.6), P(-8.9, HALL.d0 - 0.6)], y, undefined, 0.5, true); }
    for (const sg of [-1, 1]) vqS(hb, HALL.d0 - 0.6, sg < 0 ? -ROOM.s1 : LOBBY.s + 0.3, sg < 0 ? -LOBBY.s - 0.3 : ROOM.s1, 0, L.top, 1);
  }
  // lift core: granite-clad lift wall to the lobby at G, the orange wall above the mezzanine, plaster elsewhere
  {
    vqS(pl, LC.d0 - 0.01, -LC.s, LC.s, L.G, L.F1 - SLAB, -1, C.orange);
    for (const fy of FLOORS) { trim('s', LC.d0 - 0.01, -LC.s, LC.s, -1, fy, fy !== L.G); for (const sg of [-1, 1]) { trim('d', sg * (LC.s + 0.01), LC.d0, 10.55, sg, fy); trim('d', sg * (LC.s + 0.01), 12.05, LC.d1, sg, fy); } trim('s', LC.d1 + 0.01, -LC.s, LC.s, 1, fy); }
    vqS(pl, LC.d0 - 0.01, -LC.s, LC.s, L.F1, L.F2 - SLAB, -1, C.orange);
    vqS(pl, LC.d0 - 0.01, -LC.s, LC.s, L.F2, CEIL[2], -1, C.white);
    for (const sg of [-1, 1]) vqD(pl, sg * (LC.s + 0.01), LC.d0, LC.d1, L.G, CEIL[2], sg, C.white);
    // wave-pattern relief wall to the atrium (vertical wavy bronze ribs), full height
    vqS(pl, LC.d1 + 0.01, -LC.s, LC.s, L.G, CEIL[2], 1, C.white);
    bx(B('metal'), -LC.s + 0.2, LC.s - 0.2, LC.d1 + 0.01, LC.d1 + 0.05, L.G + 1.15, CEIL[2] - 0.5, col('#d6d2ca')); // crumpled silver ground of the relief
    // continuous wavy ribbons: sloped beams between points on a sine, the depth breathing with it (s23b_03)
    const wv = B('metal');
    for (let k = 0; k < 11; k++) {
      const s = -LC.s + 0.45 + k * ((2 * LC.s - 0.9) / 10);
      const pt = (y: number): P3 => P3at(s + Math.sin(y * 1.35 + k * 0.9) * 0.22, LC.d1 + 0.11 + 0.05 * Math.sin(y * 2.1 + k * 1.7), y);
      for (let y = L.G + 1.2; y < CEIL[2] - 1.0; y += 0.38) wv.beam(pt(y), pt(y + 0.4), 0.13, 0.05, C.wave);
    }
    // lift doors: two at G facing the lobby (TV between), two per upper floor in the passages beside the core
    const liftDoor = (s: number, d: number, fy: number, alongS: boolean) => {
      const mt = B('metal');
      if (alongS) { bx(mt, s - 0.7, s + 0.7, d - 0.04, d + 0.04, fy, fy + 2.3, col('#7b7f84')); bx(mt, s - 0.6, s + 0.6, d - 0.06, d + 0.06, fy, fy + 2.15, C.steel); bx(mt, s - 0.01, s + 0.01, d - 0.07, d + 0.07, fy, fy + 2.15, col('#6a6e73')); }
      else { bx(mt, s - 0.04, s + 0.04, d - 0.7, d + 0.7, fy, fy + 2.3, col('#7b7f84')); bx(mt, s - 0.06, s + 0.06, d - 0.6, d + 0.6, fy, fy + 2.15, C.steel); bx(mt, s - 0.07, s + 0.07, d - 0.01, d + 0.01, fy, fy + 2.15, col('#6a6e73')); }
    };
    for (const fy of [L.F1, L.F2]) for (const sg of [-1, 1]) liftDoor(sg * LC.s, (LC.d0 + LC.d1) / 2, fy, false);
  }
  // hall walls at s = ±7.6 with doorways (lintels), windows onto the hall between the doorways, door leaves
  for (const sg of [-1, 1]) {
    const s = sg * HALL.s;
    const hallN = sg < 0 ? 1 : -1; // hall-side facing
    const openings = [...DOORS.map(([a, b]) => ({ a, b, door: true })), ...WINDOWS.filter(([, b]) => sg < 0 || b <= HALL.d1).map(([a, b]) => ({ a, b, door: false }))].sort((x, y) => x.a - y.a);
    for (let f = 0; f < 3; f++) {
      const fy = FLOORS[f], cy = CEIL[f];
      let a = HALL.d0;
      for (const o of [...openings, { a: ROOM.d1, b: ROOM.d1, door: false }]) {
        if (o.a - a > 0.02) {
          bx(pl, s - 0.1, s + 0.1, a, o.a, fy, cy, C.white);
          // skirting + dado rail on the hall side (the stair core / WC block side has its own finishes)
          const e = Math.min(o.a, HALL.d1);
          if (e - a > 0.05) {
            trim('d', s - sg * 0.1, a, e, -sg, fy);
          }
        }
        if (o.b <= o.a) break;
        if (o.door) {
          bx(pl, s - 0.1, s + 0.1, o.a, o.b, fy + HEAD, cy, C.white); // lintel
          // frame: jambs and head 1 cm proud of the reveals and the lintel soffit (flush, they z-fought with them)
          const fr = B('wood');
          bx(fr, s - 0.13, s + 0.13, o.a - 0.06, o.a + 0.01, fy, fy + HEAD - 0.01, C.frame);
          bx(fr, s - 0.13, s + 0.13, o.b - 0.01, o.b + 0.06, fy, fy + HEAD - 0.01, C.frame);
          bx(fr, s - 0.13, s + 0.13, o.a - 0.06, o.b + 0.06, fy + HEAD - 0.01, fy + HEAD + 0.06, C.frame);
          // two leaves swung open into the room, against the wall
          const inS = sg * (HALL.s + 0.12);
          bx(fr, inS, inS + sg * 0.04, o.a - 0.95, o.a - 0.05, fy + 0.02, fy + HEAD - 0.05, C.door);
          bx(fr, inS, inS + sg * 0.04, o.b + 0.05, o.b + 0.95, fy + 0.02, fy + HEAD - 0.05, C.door);
          // each with a tall narrow vision panel and a steel handle (2021 tour 4:10)
          for (const [dd, hd] of [[o.a - 0.5, o.a - 0.85], [o.b + 0.5, o.b + 0.85]]) {
            for (const x of [inS - sg * 0.004, inS + sg * 0.044]) vqD(B('dark'), x, dd - 0.07, dd + 0.07, fy + 0.75, fy + 1.95, x === inS - sg * 0.004 ? -sg : sg, col('#4f5a60'));
            bx(B('metal'), inS + sg * 0.04, inS + sg * 0.085, hd - 0.02, hd + 0.02, fy + 0.95, fy + 1.15, C.steel);
          }
          const room = f * 4 + (sg < 0 ? 0 : 2) + (o.a > ROOM.dm ? 1 : 0);
          decal(`plate${room}`, s - sg * 0.11, o.b + 0.55, fy + 1.6, 0.5, 0.25, sg < 0 ? NS : NEG(NS));
        } else {
          // white sliding window of two panes behind level black bars, on a black sill in line with the rail (2026 walk 4:16)
          const Y0 = fy + 1.0, Y1 = fy + 2.35;
          bx(pl, s - 0.1, s + 0.1, o.a, o.b, fy, Y0, C.white);
          bx(pl, s - 0.1, s + 0.1, o.a, o.b, Y1, cy, C.white);
          vqD(pt, s - sg * 0.112, o.a, o.b, fy, fy + 0.3, hallN, C.skirting);
          bx(pt, s - 0.14, s + 0.14, o.a, o.b, Y0, Y0 + 0.045, C.dado);
          glass.wallQuad(P(s, o.a), P(s, o.b), Y0 + 0.05, Y1, undefined, 1, true);
          const fw = 0.055;
          for (const [a0, a1, y0, y1] of [[o.a, o.b, Y0 + 0.045, Y0 + 0.1], [o.a, o.b, Y1 - fw, Y1], [o.a, o.a + fw, Y0, Y1], [o.b - fw, o.b, Y0, Y1], [(o.a + o.b) / 2 - 0.045, (o.a + o.b) / 2 + 0.045, Y0, Y1]]) bx(pt, s - 0.06, s + 0.06, a0, a1, y0, y1, C.pvc);
          for (let y = Y0 + 0.24; y < Y1 - 0.1; y += 0.16) bx(B('metal'), s + sg * 0.05, s + sg * 0.066, o.a, o.b, y - 0.008, y + 0.008, C.black);
        }
        a = o.b;
      }
    }
    // room partition
    for (let f = 0; f < 3; f++) bx(pl, sg * (HALL.s + 0.1), sg * ROOM.s1, ROOM.dm - 0.1, ROOM.dm + 0.1, FLOORS[f], CEIL[f], C.white);
  }
  // department signs hung on the edge of the galleries at the far side of the hall, facing the way in (2026 walk 4:04)
  for (const [k, fy, sc] of [['cse', L.F1, 0.55], ['ece', L.F2, 0.55]] as [string, number, number][]) {
    bx(pt, sc - 1.72, sc + 1.72, VOID.d1 - 0.05, VOID.d1 - 0.001, fy - 0.88, fy - 0.02, col('#b81f2b'));
    decal(k, sc, VOID.d1 - 0.05, fy - 0.45, 3.4, 0.85, NEG(ND));
  }
  // square columns at the corners of the atrium, through all floors
  for (const s of [-5.06, 5.06]) for (const d of [14.74, 25.26]) {
    const h = 0.23;
    bx(pl, s - h, s + h, d - h, d + h, L.G, CEIL[2], C.white);
    for (const fy of FLOORS) { bx(pt, s - h - 0.012, s + h + 0.012, d - h - 0.012, d + h + 0.012, fy, fy + 0.3, C.skirting); bx(pt, s - h - 0.025, s + h + 0.025, d - h - 0.025, d + h + 0.025, fy + 1.0, fy + 1.045, C.dado); }
    solid(col_, s - h, s + h, d - h, d + h, L.G, L.top, 'be:column');
  }

  // ============================================================ stair core visuals
  {
    const fl = B('granite');
    const stepsAlong = (a0s: number, a1s: number, c0: number, c1: number, y0: number, y1: number) => {
      const n = Math.round((y1 - y0) / 0.175), run = (a1s - a0s) / n;
      for (let i = 0; i < n; i++) {
        const sA = a0s + run * i, sB = sA + run, yt = y0 + ((y1 - y0) * (i + 1)) / n;
        bx(fl, Math.min(sA, sB), Math.max(sA, sB), c0, c1, yt - 0.2, yt, col('#b7b4ad'), 0.5);
      }
      // sloped soffit plate under the flight
      const pA = P3at(a0s, (c0 + c1) / 2, y0 - 0.2), pB = P3at(a1s, (c0 + c1) / 2, y1 - 0.2);
      B('plaster').beam(pA, pB, c1 - c0, 0.12, C.ceiling); // the flight from below
    };
    const mid1 = (L.G + L.F1) / 2, mid2 = (L.F1 + L.F2) / 2;
    stepsAlong(ST.a, ST.b, a0, a1, L.G, mid1);
    stepsAlong(ST.b, ST.a, b0, b1, mid1, L.F1);
    stepsAlong(ST.a, ST.b, a0, a1, L.F1, mid2);
    stepsAlong(ST.b, ST.a, b0, b1, mid2, L.F2);
    for (const my of [mid1, mid2]) {
      hq(fl, ST.b, ST.wc, a0, b1, my + 0.003, true, col('#b7b4ad'));
      hq(pl, ST.b, ST.wc, a0, b1, my - SLAB, false, C.ceiling);
      vqS(pl, a0, ST.b, ST.wc, my - SLAB, my, -1, C.white);
    }
    // spine wall + handrails on the hall side of lane A
    bx(pl, ST.a, ST.b - 0.4, a1, b0, L.G, CEIL[2], C.white);
    for (const m of [mid1, mid2]) bx(pl, ST.b - 0.4, ST.b, a1, b0, m - SLAB, m + 0.002, C.white);
    const mt = B('metal');
    for (const [y0, y1] of [[L.G, mid1], [L.F1, mid2]]) {
      B('metal').beam(P3at(ST.a, a0 + 0.05, y0 + 1.0), P3at(ST.b, a0 + 0.05, y1 + 1.0), 0.05, 0.05, C.black);
      for (let k = 0; k <= 3; k++) { const s = ST.a + ((ST.b - ST.a) * k) / 3, y = y0 + ((y1 - y0) * k) / 3; bx(mt, s - 0.025, s + 0.025, a0 + 0.02, a0 + 0.08, y, y + 1.0, C.black); }
    }
    // 1st-floor parapet and 2nd-floor railings at the stair well
    const railLine = (sa: number, da: number, sb2: number, db: number, fy: number) => railVisual(B('metal'), sa, da, sb2, db, fy);
    railLine(ST.a, a0, ST.a, a1, L.F2);
    // WC block face with a closed door per floor, floor numbers on the landing wall
    vqS(pl, HALL.d1 - 0.01, ST.wc, HALL.s, L.G, CEIL[2], -1, C.white);
    vqD(pl, ST.wc - 0.01, a0, b1, L.G, CEIL[2], -1, C.white);
    for (const fy of FLOORS) { trim('s', HALL.d1 - 0.01, ST.wc, 4.95, -1, fy); trim('s', HALL.d1 - 0.01, 6.15, HALL.s, -1, fy); trim('d', -HALL.s + 0.1, HALL.d1, ROOM.d1, 1, fy); trim('s', ROOM.d1 - 0.02, -HALL.s, ST.a, -1, fy); trim('d', ST.a, a1, b0, -1, fy, false); }
    for (const m of [(L.G + L.F1) / 2, (L.F1 + L.F2) / 2]) {
      const a = ST.b + 0.35, b = ST.wc - 0.35, d = ROOM.d1 - 0.03, y0 = m + 1.75, y1 = m + 2.2, day = B('day'), u = 0.06 + m * 0.03;
      const c = ([[a, y0, 0, 0.45], [b, y0, 0.1, 0.45], [b, y1, 0.1, 0.55], [a, y1, 0, 0.55]] as const).map(([s, y, uu, vv]) => { const q = P(s, d); return day.vert(q[0], y, q[1], -D[0], 0, -D[1], u + uu, vv, C.white); });
      day.quad(c[1], c[0], c[3], c[2]);
      for (const [s0, s1, v0, v1] of [[a - 0.06, b + 0.06, y0 - 0.06, y0], [a - 0.06, b + 0.06, y1, y1 + 0.06], [a - 0.06, a, y0, y1], [b, b + 0.06, y0, y1]]) bx(B('paint'), s0, s1, d - 0.05, d, v0, v1, C.pvc);
      for (let k = 0; k < 4; k++) bx(B('metal'), a, b, d - 0.045, d - 0.01, y0 + 0.06 + k * 0.11, y0 + 0.075 + k * 0.11, C.pvc);
      decal('plate14', (ST.b + ST.wc) / 2, HALL.d1 + 0.012, m + 1.9, 0.5, 0.25, ND);
    }
    for (const [n, s, d, yaw] of [['cardbox', 2.9, 28.1, 0.2], ['carton', 2.85, 28.75, 1.1], ['cardbox', 2.95, 29.5, -0.3], ['bucket', 2.2, 28.0, 0.4], ['stool', 2.6, 30.5, 0.9], ['chair', 2.75, 31.2, 2.6]] as [string, number, number, number][]) { const q = P(s, d); FURNITURE.push({ name: n, x: q[0], y: L.G, z: q[1], yaw: ROT + yaw, pitch: 0, roll: 0, shadow: true }); }
    // the wall under the department signs hides the stair: a black TV, a white sliding window, a notice board (2026 walk 4:02–4:10)
    bx(pl, ST.a, ST.wc + 0.05, HALL.d1 - 0.12, HALL.d1, L.G, CEIL[2], C.white);
    for (let f = 0; f < 3; f++) {
      const fy = FLOORS[f], d = HALL.d1 - 0.12, pb = B('paint'), mt2 = B('metal');
      trim('s', d - 0.01, ST.a, ST.wc + 0.05, -1, fy); trim('d', ST.a - 0.01, d, HALL.d1, -1, fy);
      bx(mt2, 1.75, 2.95, d - 0.07, d, fy + 1.5, fy + 2.2, C.black); bezel('s', d - 0.07, -1, 1.75, 2.95, fy + 1.5, fy + 2.2);
      bx(mt2, -0.62, 1.12, d - 0.012, d, fy + 1.12, fy + 2.28, col(f === 1 ? '#6a6c68' : '#33393e')); bx(mt2, 0.25, 1.12, d - 0.016, d, fy + 1.12, fy + 2.28, col('#4b5054'));
      for (const [e0, e1, y0, y1] of [[-0.68, 1.18, 1.06, 1.12], [-0.68, 1.18, 2.28, 2.34], [-0.68, -0.62, 1.06, 2.34], [1.12, 1.18, 1.06, 2.34], [0.22, 0.28, 1.06, 2.34]]) bx(pb, e0, e1, d - 0.05, d, fy + y0, fy + y1, C.pvc);
      decal('plate14', -2.15, d - 0.002, fy + 2.52, 0.5, 0.25, NEG(ND));
      bx(pb, -2.3, -0.85, d - 0.03, d, fy + 1.1, fy + 2.3, C.pvc); decal(`pin${[3, 0, 2][f]}`, -1.575, d - 0.032, fy + 1.7, 1.38, 1.13, NEG(ND));
    }
    for (let f = 0; f < 3; f++) {
      const fy = FLOORS[f];
      bx(B('wood'), 5.0, 6.1, HALL.d1 - 0.05, HALL.d1, fy, fy + 2.2, C.door);
      decal('plate12', 5.55, HALL.d1 - 0.05, fy + 2.45, 0.44, 0.22, NEG(ND));
      decal(`floor${f}`, -HALL.s + 0.11, 30.4, fy + 1.9, 0.9, 0.9, NS);
      decal('plate14', -HALL.s + 0.11, 30.4, fy + 1.2, 0.5, 0.25, NS);
    }
  }

  // ============================================================ lobby
  {
    const G = L.G;
    // lobby stair to the mezzanine (granite treads on a white stringer) with a black balustrade
    const n = 20, run = (LSTAIR.d1 - LSTAIR.d0) / n;
    for (let i = 0; i < n; i++) {
      const d = LSTAIR.d0 + run * i, yt = G + ((L.F1 - G) * (i + 1)) / n;
      bx(B('granite'), LSTAIR.s0, LSTAIR.s1, d, d + run, yt - 0.18, yt, col('#b7b4ad'), 0.5);
    }
    B('plaster').beam(P3at((LSTAIR.s0 + LSTAIR.s1) / 2, LSTAIR.d0, G - 0.15), P3at((LSTAIR.s0 + LSTAIR.s1) / 2, LSTAIR.d1, L.F1 - 0.2), LSTAIR.s1 - LSTAIR.s0, 0.14, C.ceiling);
    sloped(B('metal'), LSTAIR.d0, LSTAIR.d1, LSTAIR.s0 + 0.04, G, L.F1);
    // lift bank on the north wall (2024 tour ZyeL_0500 / UOVu_0094): light-grey granite panels with dark joints, three
    // steel lifts, a dark granite band above them with a TV
    {
      const w = -LOBBY.s + 0.02, gr = B('granite'), mt = B('metal');
      vqD(gr, w, 1.6, 9.4, G, G + 2.7, 1, col('#b8b6b0'));
      vqD(gr, w + 0.01, 1.6, 9.4, G + 2.7, G + 3.35, 1, col('#3b3c3e'));
      for (const d of [2.7, 4.5, 6.3, 8.1]) bx(gr, w, w + 0.04, d - 0.08, d + 0.08, G, G + 2.7, col('#4a4b4d'));
      for (const d of [3.6, 5.4, 7.2]) {
        bx(mt, w, w + 0.05, d - 0.62, d + 0.62, G, G + 2.3, col('#7b7f84'));
        bx(mt, w, w + 0.07, d - 0.55, d + 0.55, G, G + 2.18, C.steel);
        bx(mt, w, w + 0.08, d - 0.01, d + 0.01, G, G + 2.18, col('#6a6e73'));
        decal('plate13', w + 0.01, d, G + 2.5, 0.36, 0.18, NS);
      }
      bx(B('dark'), w, w + 0.06, 4.75, 6.05, G + 2.6, G + 3.35, C.screen);
      decal('tv', w + 0.055, 5.4, G + 2.975, 1.2, 0.67, NS, 'screen');
    }
    // security desk, black benches, potted plants, entrance mat
    bx(B('wood'), 1.0, 3.0, 5.8, 6.4, G, G + 1.0, col('#cfae7c'));
    bx(B('wood'), 0.95, 3.05, 5.75, 6.45, G + 1.0, G + 1.05, C.timberDark);
    solid(col_, 0.95, 3.05, 5.75, 6.45, G, G + 1.05, 'prop', 'wood');
    // one long bench against the orange wall, a notice stand inside the doors (2026 walk 4:00)
    bx(B('dark'), -2.2, 2.2, 9.35, 9.85, G + 0.38, G + 0.46, C.chair); bx(B('metal'), -2.1, 2.1, 9.42, 9.8, G + 0.32, G + 0.38, C.legs);
    for (const x of [-2.0, -0.7, 0.7, 2.0]) bx(B('metal'), x - 0.03, x + 0.03, 9.42, 9.8, G, G + 0.32, C.legs);
    solid(col_, -2.2, 2.2, 9.35, 9.95, G, G + 0.46, 'prop', 'metal');
    boardStand('s', -2.4, 4.6, G, 'pin3', 'pin3', 1.0);
    bx(B('dark'), -1.4, 1.4, 1.75, 3.4, G + 0.003, G + 0.012, col('#3a3530'));
    // TV on the south wall, lobby ceiling panels (square LEDs) + downlights under the mezzanine
    for (const s of [-3.5, 0, 3.5]) for (const d of [2.2, 4.6]) bx(B('lamp'), s - 0.5, s + 0.5, d - 0.5, d + 0.5, CEIL[2] - 0.03, CEIL[2], C.white);
    for (const s of [-4.5, -1.5, 1.5, 4.5]) for (const fy of [L.F1, L.F2]) bx(B('lamp'), s - 0.12, s + 0.12, 8.5, 8.74, fy - SLAB - 0.02, fy - SLAB, C.white);
    // pin board + departmental notice on the lobby side walls
    kit.lampPoints.push(new THREE.Vector3(P(0, 4.5)[0], CEIL[2] - 0.6, P(0, 4.5)[1]));
    for (const [s, d] of [[-6.2, 9.3], [2.9, 9.3]] as V2[]) { const q = P(s, d); pottedPlant(kit, q[0], G, q[1], 1.15, true); }
    for (const sg of [-1, 1]) trim('d', sg * LOBBY.s, sg < 0 ? 9.4 : LOBBY.glass + 0.9, LOBBY.d1, -sg, G);
    for (const fy of [L.F1, L.F2]) for (const sg of [-1, 1]) trim('d', sg * LOBBY.s, MEZZ, LOBBY.d1, -sg, fy);
    // mezzanine / 2nd-floor gallery railings over the lobby
    railVisual(B('metal'), -LOBBY.s, MEZZ, LSTAIR.s0, MEZZ, L.F1);
    railVisual(B('metal'), -LOBBY.s, MEZZ, LOBBY.s, MEZZ, L.F2);
  }

  // ============================================================ atrium: floating timber stairs, railings, sculpture, TVs, boards
  {
    const timberFlight = (lo: number, hi: number, s0: number, s1: number, y0: number, y1: number) => {
      const n = Math.round((y1 - y0) / 0.175), run = (hi - lo) / n;
      const tb = B('wood');
      for (let i = 0; i < n; i++) {
        const d = lo + run * i, yt = y0 + ((y1 - y0) * (i + 1)) / n;
        bx(tb, s0 + 0.05, s1 - 0.05, Math.min(d, d + run), Math.max(d, d + run), yt - 0.06, yt, C.timber, 0.5);
      }
      // folded timber-clad plate + side cheeks (the stairs "float": no posts)
      const sm = (s0 + s1) / 2;
      tb.beam(P3at(sm, lo, y0 - 0.25), P3at(sm, hi, y1 - 0.25), s1 - s0, 0.38, C.timberDark);
      for (const s of [s0 + 0.03, s1 - 0.03]) tb.beam(P3at(s, lo, y0 + 0.02), P3at(s, hi, y1 + 0.02), 0.06, 0.5, C.timber);
    };
    timberFlight(T1.d0, T1.d1, T1.s0, T1.s1, L.G, L.F1);
    timberFlight(T2.d1, T2.d0, T2.s0, T2.s1, L.F1, L.F2);
    sloped(B('metal'), T1.d0, T1.d1, T1.s1 - 0.04, L.G, L.F1);
    sloped(B('metal'), T2.d1, T2.d0, T2.s0 + 0.04, L.F1, L.F2);
    sloped(B('metal'), T2.d1, T2.d0, T2.s1 - 0.04, L.F1, L.F2);
    for (const [f, fy] of [[1, L.F1], [2, L.F2]] as [number, number][]) {
      const m = B('metal');
      railVisual(m, -VOID.s, VOID.d0, f === 2 ? T2.s0 : VOID.s, VOID.d0, fy);
      railVisual(m, f === 1 ? T1.s1 : -VOID.s, VOID.d1, f === 1 ? T2.s0 : VOID.s, VOID.d1, fy);
      railVisual(m, -VOID.s, VOID.d0, -VOID.s, VOID.d1, fy);
      railVisual(m, VOID.s, VOID.d0, VOID.s, VOID.d1, fy);
    }
    // skylight diffusers over the atrium, tube lights along the galleries and the ground-floor hall
    for (const s of [-2.4, 0, 2.4]) for (const d of [16.5, 19, 21.5, 24]) bx(B('lamp'), s - 1.0, s + 1.0, d - 1.0, d + 1.0, CEIL[2] - 0.02, CEIL[2], col('#fdfcf6'));
    { const q = P(0, 20); kit.lampPoints.push(new THREE.Vector3(q[0], CEIL[2] - 0.6, q[1])); } // baked into the lamp light map (night)
    for (let f = 0; f < 3; f++) {
      const cy = CEIL[f];
      for (let d = 11.2; d < 27; d += 2.8) { tube(-6.2, d, cy, false); tube(6.2, d, cy, false); }
      for (let s = -3.6; s <= 3.6; s += 2.4) { tube(s, 13.8, cy, true); tube(s, 26.3, cy, true); }
      tube(-5, 29.6, cy, true); // stair landing
    }
    tube(2.4, 29.8, (L.G + L.F1) / 2 - SLAB, false); tube(2.4, 29.8, (L.F1 + L.F2) / 2 - SLAB, false); tube(2.4, 29.8, CEIL[2], false); // over the half landings
    // white stacked-block sculpture on the ground floor (key frame map11_297), a hanging TV over the void
    const sc = B('plaster');
    let y = L.G;
    for (let k = 0; k < 9; k++) {
      // blocks of white card, each turned a little (2021 tour 4:18)
      const w = 0.42 + ((k * 37) % 5) * 0.09, h = 0.3 + ((k * 13) % 4) * 0.08, off = ((k * 29) % 7 - 3) * 0.05, q = P(1.2 + off, 20 - off * 0.7), rot = ROT + ((k * 53) % 11 - 5) * 0.11;
      sc.box(q[0], y + h / 2, q[1], w, h, w * (0.8 + ((k * 17) % 4) * 0.1), rot, col('#f5f4f0'), 0.5);
      if (k % 2) { const q2 = P(1.2 + off + w * 0.45, 20 + w * 0.3); sc.box(q2[0], y + h * 0.7, q2[1], w * 0.4, h * 0.5, w * 0.45, rot + 0.5, col('#f0efea'), 0.5); }
      y += h;
    }
    bx(B('granite'), 0.7, 1.7, 19.5, 20.5, L.G, L.G + 0.25, col('#8d8a85'));
    col_.addCircle(P(1.2, 20)[0], P(1.2, 20)[1], 0.75, 3.8, 'concrete', 'be:sculpture', L.G);
    bx(B('metal'), -0.02, 0.02, 19.98, 20.02, 9.0, CEIL[2], C.black);
    bx(B('dark'), -1.1, 1.1, 19.9, 20.1, 8.2, 9.1, C.screen); bezel('s', 19.9, -1, -1.1, 1.1, 8.2, 9.1); bezel('s', 20.1, 1, -1.1, 1.1, 8.2, 9.1);
    // (dark: nobody has switched them on; more of them hang beside the windows)
    for (const [fy, sg] of [[L.G, -1], [L.F1, -1], [L.F1, 1], [L.F2, 1]] as V2[]) { bx(B('dark'), sg * (HALL.s - 0.15), sg * (HALL.s - 0.1), 20.0, 21.3, fy + 1.45, fy + 2.2, C.screen); bezel('d', sg * (HALL.s - 0.15), -sg, 20.0, 21.3, fy + 1.45, fy + 2.2); }
    // pin boards on castors with student work: against the walls between windows and doors, two more across the hall with a
    // table of white card models between them (2021 tour 4:24)
    boardStand('d', -7.08, 18.3, L.G, 'pin0', 'pin1'); boardStand('d', 7.08, 18.3, L.G, 'pin2', 'pin2');
    boardStand('s', 3.35, 16.3, L.G, 'pin1', 'pin2'); boardStand('s', 3.35, 21.6, L.G, 'pin0', 'pin1');
    boardStand('d', -7.08, 18.3, L.F1, 'pin1', 'pin2'); boardStand('d', 7.08, 18.3, L.F2, 'pin0', 'pin0');
    {
      const fr = B('paint'), wh = col('#efeee9'), [s0, s1, d0, d1] = [2.4, 4.2, 18.5, 19.4], ty = L.G + 0.76;
      bx(fr, s0, s1, d0, d1, ty - 0.03, ty, wh);
      for (const s of [s0 + 0.06, s1 - 0.06]) for (const d of [d0 + 0.06, d1 - 0.06]) bx(fr, s - 0.02, s + 0.02, d - 0.02, d + 0.02, L.G, ty - 0.03, wh);
      solid(col_, s0, s1, d0, d1, L.G, ty, 'prop', 'wood');
      for (const [s, d, w, l, h] of [[2.75, 18.8, 0.42, 0.3, 0.1], [2.7, 18.78, 0.2, 0.18, 0.26], [2.9, 18.95, 0.12, 0.2, 0.16], [3.35, 19.0, 0.36, 0.36, 0.05], [3.35, 19.0, 0.26, 0.26, 0.14], [3.35, 19.0, 0.15, 0.15, 0.24], [3.9, 18.85, 0.3, 0.42, 0.08], [3.85, 18.75, 0.08, 0.3, 0.2], [3.97, 18.95, 0.08, 0.2, 0.3]]) bx(fr, s - w / 2, s + w / 2, d - l / 2, d + l / 2, ty, ty + h, col('#f7f6f2'));
    }
    // long curved bench with a timber back facing the hall (2026 walk 4:03)
    for (let k = 0; k < 6; k++) {
      const s = -1.75 + k * 0.7, d = 24.15 + 0.045 * (s * s), rot = ROT - Math.atan(0.09 * s), q = P(s, d), b = P(s, d + 0.24);
      B('dark').box(q[0], L.G + 0.43, q[1], 0.72, 0.05, 0.46, rot, C.chair);
      B('wood').box(b[0], L.G + 0.68, b[1], 0.72, 0.3, 0.04, rot, C.timber);
      if (k % 2 === 0 || k === 5) { B('metal').box(q[0], L.G + 0.21, q[1], 0.05, 0.42, 0.4, rot, C.legs); B('metal').box(b[0], L.G + 0.5, b[1], 0.05, 0.4, 0.04, rot, C.legs); }
    }
    solid(col_, -2.1, 2.1, 23.92, 24.6, L.G, L.G + 0.84, 'prop', 'wood');
  }

  // ============================================================ rooms
  const kinds: ('office' | 'class' | 'lab')[] = ['office', 'class', 'lab', 'class', 'class', 'lab', 'class', 'class', 'lab', 'class', 'lab', 'class'];
  for (let f = 0; f < 3; f++) {
    for (const sg of [-1, 1]) {
      for (const half of [0, 1]) {
        const idx = f * 4 + (sg < 0 ? 0 : 2) + half;
        const sIn = sg * (HALL.s + 0.1), sOut = sg * (ROOM.s1 - 0.02);
        const dA = half === 0 ? HALL.d0 + 0.02 : ROOM.dm + 0.1, dB = half === 0 ? ROOM.dm - 0.1 : ROOM.d1 - 0.02;
        buildRoom(kinds[idx], FLOORS[f], CEIL[f], Math.min(sIn, sOut), Math.max(sIn, sOut), dA, dB, dA, sg); // board on the wall nearest the door
      }
    }
  }

  function buildRoom(kind: 'office' | 'class' | 'lab', fy: number, cy: number, s0: number, s1: number, d0: number, d1: number, front: number, sg: number): void {
    const sm = (s0 + s1) / 2, W = s1 - s0;
    const dir = front === d0 ? 1 : -1; // +d = away from the board
    const at = (k: number) => front + dir * k;
    const kitChair = (s: number, d: number, dFace: number) => { const p = P(s, d), q = P(s, dFace); chairAt('chair', p[0], fy + 0.004, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), 0.8); };
    // tube lights (3 rows) + ceiling fans
    for (const s of [sm - 3.6, sm, sm + 3.6]) for (const k of [2.2, 5.3, 8.4]) tube(s, at(k), cy, false);
    const fan = (s: number, d: number) => {
      const m = B('metal');
      bx(m, s - 0.02, s + 0.02, d - 0.02, d + 0.02, cy - 0.45, cy, C.white);
      bx(m, s - 0.1, s + 0.1, d - 0.1, d + 0.1, cy - 0.55, cy - 0.45, C.white);
      bx(m, s - 0.6, s + 0.6, d - 0.05, d + 0.05, cy - 0.52, cy - 0.5, col('#dcdad4'));
      bx(m, s - 0.05, s + 0.05, d - 0.6, d + 0.6, cy - 0.52, cy - 0.5, col('#dcdad4'));
    };
    if (kind !== 'lab') for (const k of [3.7, 6.9]) for (const s of [sm - 3.6, sm, sm + 3.6]) fan(s, at(k));
    // skirting round the room
    const pt = B('paint');
    vqS(pt, d0 + 0.01, s0, s1, fy, fy + 0.1, 1, C.skirting);
    vqS(pt, d1 - 0.01, s0, s1, fy, fy + 0.1, -1, C.skirting);
    const wallSide = sg < 0 ? s0 : s1; // outer wall
    const u = (x: number) => wallSide - sg * x; // x metres in from the outer wall towards the hall
    vqD(pt, wallSide - sg * 0.01, d0, d1, fy, fy + 0.1, -sg, C.skirting);
    const n: P3 = dir > 0 ? ND : NEG(ND);
    // windows in the outer wall: two sliding panes behind level bars in a timber surround (2021 tour 3:49, 2026 walk 4:20)
    const winAt: V2[] = kind === 'office' ? [[1.0, 3.2]] : [[2.3, 4.6], [6.5, 8.8]];
    for (const [k0, k1] of winAt) {
      const a = Math.min(at(k0), at(k1)), b = Math.max(at(k0), at(k1)), Y0 = fy + 1.15, Y1 = fy + 2.55, w = wallSide, fr = B('paint');
      const box = (key: GeoBuffer, x0: number, x1: number, e0: number, e1: number, y0: number, y1: number, c: THREE.Color) => bx(key, Math.min(w - sg * x0, w - sg * x1), Math.max(w - sg * x0, w - sg * x1), e0, e1, y0, y1, c);
      { // what lies outside: the north rooms look over the back drive, the south rooms at trees and the next block
        const day = B('day'), x = w - sg * 0.006, nn: P3 = sg > 0 ? NEG(NS) : NS, k = (Math.round(fy) * 0.37 + (d0 > 15 ? 0.21 : 0) + (k0 > 5 ? 0.115 : 0)) % 0.27, u0 = (sg < 0 ? 0 : 0.5) + 0.01 + k, v0 = 0.02 + fy * 0.026;
        const c = ([[a, Y0, sg > 0 ? 0 : 1, 0], [b, Y0, sg > 0 ? 1 : 0, 0], [b, Y1, sg > 0 ? 1 : 0, 1], [a, Y1, sg > 0 ? 0 : 1, 1]] as const).map(([d, y, uu, vv]) => { const q = P(x, d); return day.vert(q[0], y, q[1], nn[0], 0, nn[2], u0 + uu * 0.21, v0 + vv * 0.7, C.white); });
        if (sg < 0) day.quad(c[1], c[0], c[3], c[2]); else day.quad(c[0], c[1], c[2], c[3]);
      }
      for (const [e0, e1, y0, y1] of [[a - 0.07, b + 0.07, Y0 - 0.07, Y0], [a - 0.07, b + 0.07, Y1, Y1 + 0.07], [a - 0.07, a, Y0, Y1], [b, b + 0.07, Y0, Y1]]) box(B('wood'), 0, 0.05, e0, e1, y0, y1, C.trim);
      for (const [e0, e1, y0, y1] of [[a, b, Y0, Y0 + 0.05], [a, b, Y1 - 0.05, Y1], [a, a + 0.05, Y0, Y1], [b - 0.05, b, Y0, Y1], [(a + b) / 2 - 0.045, (a + b) / 2 + 0.045, Y0, Y1]]) box(fr, 0.006, 0.03, e0, e1, y0, y1, C.pvc);
      for (let y = Y0 + 0.16; y < Y1 - 0.08; y += 0.16) box(B('metal'), 0.034, 0.046, a, b, y - 0.006, y + 0.006, C.black);
    }
    if (kind === 'class') { // plum paint to 1.05 m under a timber line on all four walls
      const w = wallSide - sg * 0.012, y1 = fy + 1.05, tr = B('wood');
      vqD(pt, w, d0, d1, fy + 0.1, y1, -sg, C.plum); bx(tr, Math.min(w, w - sg * 0.02), Math.max(w, w - sg * 0.02), d0, d1, y1, y1 + 0.04, C.trim);
      for (const [dd, f] of [[d0, 1], [d1, -1]] as V2[]) { vqS(pt, dd + f * 0.012, s0, s1, fy + 0.1, y1, f, C.plum); bx(tr, s0, s1, Math.min(dd, dd + f * 0.03), Math.max(dd, dd + f * 0.03), y1, y1 + 0.04, C.trim); }
      const hw = sg * (HALL.s + 0.112); let e = d0;
      for (const [a, b] of [...DOORS.filter(([a]) => a > d0 && a < d1), [d1, d1] as V2]) { if (a - e > 0.1) { vqD(pt, hw, e, a - 0.06, fy + 0.1, Math.min(y1, fy + 1.0), sg, C.plum); } e = b + 0.06; }
    }
    // a pin board on the back wall
    { const bd = front === d0 ? d1 : d0, f = front === d0 ? -1 : 1, x = u(2.6);
      bx(B('paint'), x - 1.17, x + 1.17, Math.min(bd, bd + f * 0.03), Math.max(bd, bd + f * 0.03), fy + 1.15, fy + 2.35, C.pvc);
      decal(`pin${(Math.round(fy) + (sg < 0 ? 0 : 1) + (front === HALL.d0 + 0.02 ? 0 : 1)) % 3}`, x, bd + f * 0.032, fy + 1.75, 2.24, 1.1, f > 0 ? ND : NEG(ND)); }
    if (kind === 'class') {
      // green board with a wooden frame + chalk tray, teacher's desk and chair on a low dais
      bx(B('wood'), sm - 3.5, sm + 3.5, front + dir * 0.01, front + dir * 0.05, fy + 1.0, fy + 2.3, C.trim);
      decal(`board${(Math.round(fy) + (sg < 0 ? 0 : 1) + (front === HALL.d0 + 0.02 ? 0 : 2)) % 3}`, sm, front + dir * 0.05, fy + 1.65, 6.9, 1.2, n);
      bx(B('wood'), sm - 3.5, sm + 3.5, front + dir * 0.05, front + dir * 0.13, fy + 1.0, fy + 1.03, C.trim);
      bx(B('granite'), s0 + 0.2, s1 - 0.2, Math.min(front, at(1.6)), Math.max(front, at(1.6)), fy, fy + 0.15, col('#9c9a95'), 0.5);
      solid(col_, s0 + 0.2, s1 - 0.2, front, at(1.6), fy, fy + 0.15, 'be:dais');
      bx(B('wood'), u(0.8), u(2.2), Math.min(at(0.7), at(1.4)), Math.max(at(0.7), at(1.4)), fy + 0.15, fy + 0.93, col('#eceae4'));
      solid(col_, u(0.8), u(2.2), at(0.7), at(1.4), fy, fy + 0.93, 'prop', 'wood');
      // benches: three columns of 3-seater desk + bench units, 7 rows, the outer columns against the side walls and two
      // ~2.1 m aisles between them (BE classrooms). The doorway opens onto the clear strip between the dais and the
      // first row, which links both aisles.
      const cw = 2.0, edge = 0.3, aisle = (W - 2 * edge - 3 * cw) / 2;
      const colS: [number, number][] = [0, 1, 2].map((i) => { const x = edge + i * (cw + aisle); return [u(x), u(x + cw)]; });
      const room = Math.abs(d1 - d0) - 10.35, hs = (k: number) => { const q = Math.sin(k * 57.31 + fy * 11.7 + sg * 5.3 + front * 2.9) * 43758.5453; return q - Math.floor(q); };
      for (let r = 0; r < 7; r++) {
        const k0 = 3.2 + r * 1.02;
        colS.forEach(([a, b], ci) => {
          // nobody left them in line: small shifts between the rows; the front and back rows, with room beside them, were pushed away and turned
          const q0 = hs(r * 3 + ci), q1 = hs(r * 3 + ci + 40), q2 = hs(r * 3 + ci + 80), free = r === 6 && q0 < 0.75 ? Math.min(0.55, Math.max(0, room - 0.12)) : r === 0 && q0 < 0.5 ? -0.38 : 0;
          const push = free ? free * (0.35 + 0.65 * q1) : (q1 - 0.5) * 0.07, side = (q2 - 0.5) * 0.18, turn = free ? (q2 - 0.5) * 0.34 * Math.min(1, Math.abs(free) * 2) : (q0 - 0.5) * 0.05;
          const o = P((a + b) / 2, at(k0 + 0.45)), c0 = P((a + b) / 2 + side, at(k0 + 0.45 + push)), cs = Math.cos(turn), sn = Math.sin(turn);
          const place = (s: number, d: number): V2 => { const p = P(s, d), x = p[0] - o[0], z = p[1] - o[1]; return [c0[0] + x * cs + z * sn, c0[1] - x * sn + z * cs]; };
          const w = B('wood'), l = B('metal'), part = (g: GeoBuffer, s2: number, s3: number, k1: number, k2: number, y0: number, y1: number, c: THREE.Color) => { const p = place((s2 + s3) / 2, at(k0 + (k1 + k2) / 2)); g.box(p[0], fy + (y0 + y1) / 2, p[1], Math.abs(s3 - s2), y1 - y0, k2 - k1, ROT + turn, c); };
          part(w, a, b, 0, 0.45, 0.72, 0.77, C.top); // desk top
          part(w, a, b, 0.05, 0.1, 0.35, 0.72, C.top); // modesty panel
          part(w, a, b, 0.55, 0.85, 0.42, 0.46, C.top); // bench seat
          for (const s of [Math.min(a, b) + 0.18, Math.max(a, b) - 0.18]) { // white steel frames: a post under the desk, one under the seat, a foot
            const st = col('#d5d6d4'), leg = (k1: number, k2: number, y0: number, y1: number) => part(l, s - 0.025, s + 0.025, k1, k2, y0, y1, st);
            leg(0.18, 0.25, 0.04, 0.72); leg(0.66, 0.73, 0.04, 0.42); leg(0.02, 0.88, 0, 0.045); leg(0.25, 0.66, 0.36, 0.4);
          }
          col_.addPolygon([place(a, at(k0)), place(b, at(k0)), place(b, at(k0 + 0.85)), place(a, at(k0 + 0.85))], 0.77, 'wood', 'prop', fy);
          for (const f of [0.18, 0.5, 0.82]) { const p = place(a + (b - a) * f, at(k0 + 0.22)), q = place(a + (b - a) * f, at(k0 + 1)); paperAt(p[0], fy + 0.77, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), 0.35); }
        });
      }
    } else if (kind === 'lab') {
      // computer lab: two columns of benches (3 rows) with monitors and chairs, whiteboard at the front; a 2 m aisle
      // between the columns, a ≥ 1.9 m one along the door wall and 2 m between the rows (the 1 m nav grid routes
      // through all of them, so nobody has to climb a bench to reach a seat)
      bx(B('paint'), sm - 1.6, sm + 1.6, front + dir * 0.01, front + dir * 0.04, fy + 0.9, fy + 2.1, col('#f6f6f3'));
      bx(B('metal'), sm - 1.65, sm + 1.65, front + dir * 0.01, front + dir * 0.03, fy + 0.87, fy + 2.13, col('#9ea3a8'));
      const len = 3.3, xs = [0.25, 0.25 + len + 2.0], nMon = Math.round(len / 0.85);
      for (let r = 0; r < 3; r++) for (const x of xs) {
        const k0 = 2.0 + r * 2.75;
        const a = Math.min(u(x), u(x + len)), b = Math.max(u(x), u(x + len));
        bx(B('wood'), a, b, Math.min(at(k0), at(k0 + 0.75)), Math.max(at(k0), at(k0 + 0.75)), fy + 0.72, fy + 0.76, col('#d9d4c8'));
        bx(B('metal'), a + 0.05, b - 0.05, Math.min(at(k0 + 0.05), at(k0 + 0.7)), Math.max(at(k0 + 0.05), at(k0 + 0.7)), fy, fy + 0.72, col('#8a8e93'));
        solid(col_, a, b, at(k0), at(k0 + 0.75), fy, fy + 0.76, 'prop', 'metal');
        for (let i = 0; i < nMon; i++) {
          const s = a + ((i + 0.5) * len) / nMon;
          bx(B('dark'), s - 0.28, s + 0.28, Math.min(at(k0 + 0.2), at(k0 + 0.24)), Math.max(at(k0 + 0.2), at(k0 + 0.24)), fy + 0.86, fy + 1.2, C.screen);
          const on = (r * 7 + i * 5 + Math.round(x) * 3 + Math.round(fy)) % 11; // most of them asleep
          if (on < 4) decal(`screen${on}`, s, at(k0 + 0.24), fy + 1.03, 0.5, 0.28, n, 'screen');
          bx(B('dark'), s - 0.04, s + 0.04, Math.min(at(k0 + 0.15), at(k0 + 0.2)), Math.max(at(k0 + 0.15), at(k0 + 0.2)), fy + 0.76, fy + 0.86, C.screen);
          bx(B('dark'), s - 0.22, s + 0.22, Math.min(at(k0 + 0.35), at(k0 + 0.5)), Math.max(at(k0 + 0.35), at(k0 + 0.5)), fy + 0.76, fy + 0.78, C.screen);
          // chair
          kitChair(s, at(k0 + 1.2), at(k0));
        }
      }
      for (const x of xs) for (const k of [3.2, 7.6]) { const s = u(x + len / 2); bx(B('lamp'), s - 0.3, s + 0.3, Math.min(at(k), at(k + 0.6)), Math.max(at(k), at(k + 0.6)), cy - 0.02, cy, C.white); }
    } else {
      // CSE department office: service counter across the room, desks with monitors, steel cupboards
      // (the 1.9 m gap at the outer wall lets staff, and zombies, round the counter)
      const kc = 3.0, w = W - 0.12; // stops short of the hall wall, clear of the folded-back door leaf
      bx(B('plaster'), u(1.9), u(w), Math.min(at(kc), at(kc + 0.6)), Math.max(at(kc), at(kc + 0.6)), fy, fy + 1.05, col('#f0eee8'));
      bx(B('wood'), u(1.85), u(w), Math.min(at(kc - 0.05), at(kc + 0.65)), Math.max(at(kc - 0.05), at(kc + 0.65)), fy + 1.05, fy + 1.1, C.timberDark);
      solid(col_, u(1.85), u(w), at(kc - 0.05), at(kc + 0.65), fy, fy + 1.1, 'prop', 'wood');
      for (const [x, k] of [[3.0, 5.2], [5.4, 5.2], [7.8, 5.2], [3.0, 7.9], [5.4, 7.9], [7.8, 7.9]] as V2[]) {
        const s = u(x);
        bx(B('wood'), s - 0.8, s + 0.8, Math.min(at(k), at(k + 0.8)), Math.max(at(k), at(k + 0.8)), fy + 0.72, fy + 0.76, C.desk);
        bx(B('metal'), s - 0.75, s + 0.75, Math.min(at(k + 0.05), at(k + 0.75)), Math.max(at(k + 0.05), at(k + 0.75)), fy, fy + 0.72, col('#8a8e93'));
        solid(col_, s - 0.8, s + 0.8, at(k), at(k + 0.8), fy, fy + 0.76, 'prop', 'wood');
        bx(B('dark'), s - 0.28, s + 0.28, Math.min(at(k + 0.15), at(k + 0.2)), Math.max(at(k + 0.15), at(k + 0.2)), fy + 0.86, fy + 1.2, C.screen);
        kitChair(s, at(k + 1.2), at(k));
      }
      for (let k = 4.6; k < 9.8; k += 1.0) bx(B('metal'), u(0.02), u(0.52), Math.min(at(k), at(k + 0.95)), Math.max(at(k), at(k + 0.95)), fy, fy + 1.9, col('#b8bcc0'));
      solid(col_, u(0), u(0.55), at(4.6), at(9.85), fy, fy + 1.9, 'be:cupboard', 'metal');
    }
  }

  // ============================================================ assemble: one mesh per material in a distance-culled LOD
  const lamp = lampMaterial();
  const decalMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const screenMat = mainsPowered(new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.1, 1.1, 1.1), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // daylight behind the classroom windows (they give on the real building's outer walls, which stand further out here)
  // hall and galleries are ground and polished: lights and bright doors stand in them as long streaks (2026 walk 4:02, 4:28); the rooms are more trodden
  const floorMat = detailMaterial(kit.tex.stucco, { key: 'polished', kind: 'chips', roughness: 0.135, roughVar: 0.1, grain: 0.5, dirt: 0.2, env: 0.42 });
  { const compile = floorMat.onBeforeCompile, o = P(0, 0), n = P(1, 0);
    floorMat.onBeforeCompile = (sh, r) => {
      compile.call(floorMat, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('roughnessFactor = clamp(roughnessFactor * kRough', `roughnessFactor = clamp(roughnessFactor * kRough * (abs(dot(vKW.xz - vec2(${o[0].toFixed(3)}, ${o[1].toFixed(3)}), vec2(${(n[0] - o[0]).toFixed(4)}, ${(n[1] - o[1]).toFixed(4)}))) > ${HALL.s.toFixed(2)} ? 1.45 : 1.0)`);
    };
    const key = floorMat.customProgramCacheKey(); floorMat.customProgramCacheKey = () => key + '_be'; }
  const dayMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: outsideTexture() });
  let lastNight = -1;
  kit.updatables.push(() => { const n = worldUniforms.uNight.value; if (n !== lastNight) { lastNight = n; const k = (1 - n) ** 2; dayMat.color.setRGB(0.018 + 1.15 * k, 0.024 + 1.13 * k, 0.04 + 1.08 * k); } });
  const group = new THREE.Group();
  group.name = 'be:interior';
  const CAST = new Set(['plaster', 'polished', 'wood']); // walls, slabs and stairs: the shell outside is one-sided and lets the low sun through
  for (const [k, b] of bufs) {
    if (!b.vertexCount) continue;
    const mat = k === 'lamp' ? lamp : k === 'decal' ? decalMat : k === 'screen' ? screenMat : k === 'day' ? dayMat : k === 'polished' ? floorMat : kit.material(k);
    const m = new THREE.Mesh(b.toGeometry(), mat);
    m.castShadow = CAST.has(k); m.receiveShadow = !(m.material instanceof THREE.MeshBasicMaterial); m.matrixAutoUpdate = false; m.updateMatrix();
    m.name = `be:int:${k}`;
    group.add(m);
  }
  const lc = P(0, 16);
  const lod = new THREE.LOD();
  lod.name = 'be:interiorLOD';
  lod.position.set(lc[0], 0, lc[1]);
  group.position.set(-lc[0], 0, -lc[1]);
  lod.addLevel(group, 0);
  const far = new THREE.Object3D();
  lod.addLevel(far, 75);
  kit.group.add(lod);
  // see-through glazing (entrance wall + hall windows), always drawn: one transparent mesh
  if (glass.vertexCount && beGlassMat) {
    const gm = new THREE.Mesh(glass.toGeometry(), beGlassMat);
    gm.name = 'be:glass'; gm.renderOrder = 1; gm.receiveShadow = true; gm.matrixAutoUpdate = false; gm.updateMatrix();
    kit.group.add(gm);
  }
}

/** Black railing (posts every ~1.2 m, top rail + 3 bars) along a straight line on a floor. */
function railVisual(b: GeoBuffer, sa: number, da: number, sb: number, db: number, fy: number): void {
  const along = Math.abs(sb - sa) > Math.abs(db - da);
  const len = along ? Math.abs(sb - sa) : Math.abs(db - da);
  const n = Math.max(1, Math.round(len / 1.2));
  const [s0, s1] = [Math.min(sa, sb), Math.max(sa, sb)], [d0, d1] = [Math.min(da, db), Math.max(da, db)];
  const k = 0.025;
  for (const [y, t] of [[fy + 1.05, 0.05], [fy + 0.8, 0.02], [fy + 0.55, 0.02], [fy + 0.3, 0.02]]) {
    if (along) bx(b, s0, s1, da - t / 2, da + t / 2, y, y + t, C.black); else bx(b, sa - t / 2, sa + t / 2, d0, d1, y, y + t, C.black);
  }
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const s = along ? s0 + (s1 - s0) * f : sa, d = along ? da : d0 + (d1 - d0) * f;
    bx(b, s - k, s + k, d - k, d + k, fy, fy + 1.1, C.black);
  }
}

/** Sloped handrail + posts along a flight edge (cross position `at`). */
function sloped(b: GeoBuffer, lo: number, hi: number, at: number, y0: number, y1: number): void {
  b.beam(P3at(at, lo, y0 + 1.0), P3at(at, hi, y1 + 1.0), 0.05, 0.05, C.black);
  b.beam(P3at(at, lo, y0 + 0.55), P3at(at, hi, y1 + 0.55), 0.02, 0.02, C.black);
  const n = Math.max(2, Math.round(Math.abs(hi - lo) / 1.4));
  for (let i = 0; i <= n; i++) {
    const d = lo + ((hi - lo) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    bx(b, at - 0.025, at + 0.025, d - 0.025, d + 0.025, y, y + 1.0, C.black);
  }
}
