/**
 * PES University, Ring Road campus — hand-authored layout (2026 state, see reference/CAMPUS_NOTES.md).
 * Coordinates: metres, +X east, +Z south, origin = centroid of the OSM Golden Jubilee Block outline.
 * Footprints follow OpenStreetMap (© OpenStreetMap contributors, ODbL); the GJBC complex is split into
 * wings / arcade strips from the 2026 campus-tour video. Best-effort likeness, tuned for gameplay.
 */
import { polylineToStrip } from './geom';
import type { SpeciesKey as TreeKind } from './vegetation/treeGen';

export type V2 = [number, number];

export type FacadeStyle =
  | 'gjbc' // GJBC exterior: cream stone panels + dark ribbon glass + charcoal fascia, dark glazed 2-storey base
  | 'gjbcQuad' // GJBC courtyard faces: cream plaster, blue-grey ribbon glass, glass band at the top
  | 'gjbcCurtain' // GJBC south-east: dark glass curtain wall (fins added as geometry)
  | 'library' // GJBC NW library tower: white plaster, punched strip windows
  | 'mrd' // MRD block as finished in 2026: white-grey render, dark glass
  | 'bblock' // B-Block: beige plaster, pilasters, near-square windows, pink-grey stone base
  | 'bblockTop' // B-Block top storeys: the same walls with taller windows
  | 'bblockTower' // B-Block crest tower: buff stone, tiny square windows
  | 'nbRed' // hostel NB / NBX: rose-red render of the two lower storeys (southBlocks.ts)
  | 'fTower' // F-Block: terracotta render, small dark sliders in recesses built by fblock.ts
  | 'gTower' // G-Block: the same in its rosier terracotta (gblock.ts)
  | 'fWing' // F-Block wings: the same in cream
  | 'hWhite' // Boys Hostel: smooth white render, deep paired sliders (hostel.ts)
  | 'tech' // tech park: cream render, strip windows under the slabs
  | 'fcOchre' // food court: ochre render, dark sliders
  | 'hCream' // hostel annexes, IT block, food court: cream render, single windows in recesses
  | 'admin' // white plaster (gate / mural building, cabins)
  | 'oldCream' // generic old cream blocks
  | 'hostel' // cream/terracotta residential
  | 'service' // plain single storey (sheds)
  | 'mrdHall'; // MRD auditorium: the same render, never repainted

export interface BuildingDef {
  id: string;
  name: string;
  poly: V2[];
  floors: number;
  floorH?: number;
  /** y of the bottom (bridges / overhangs / arcade strips). Prisms with base > 1.5 m are walkable underneath. */
  base?: number;
  /** explicit top height (overrides floors * floorH) */
  top?: number;
  style: FacadeStyle;
  roof?: { tanks?: number; solar?: boolean; skylights?: [number, number, number, number][]; parapet?: number };
  collide?: boolean;
  /** 'soffit' tint for the underside of overhangs */
  soffit?: 'wood' | 'red' | 'grey';
  sign?: { text: string; sub?: string; edge: number; offset?: number; color?: string; /** height of the middle and width, instead of the size fitted under the roof */ y?: number; w?: number };
  /**
   * Walls only (facade, no roof, no collision): a hand-built interior provides the floors, ceilings, roof and collision.
   * `skip` lists edge indices (edge i = poly[i] → poly[i+1]) whose wall is left out (internal party walls, openings).
   */
  shell?: { skip?: number[] };
  /** Edges (see shell.skip) whose wall is left out of a building that is otherwise whole: rooms are built into it there. */
  skip?: number[];
  /** Edges (see shell.skip) without sills, grilles, pipes and AC units: painted or hand-built faces. */
  plain?: number[];
  /**
   * Hand-built outside (src/world/beShell.ts, fblock.ts, …): only the collision, the sign and the plan outline come from
   * this entry; walls, bands and roof are drawn by the block's own builder (Campus.buildBuildings).
   */
  custom?: boolean;
}

export interface RoadDef { pts: V2[]; width: number; kind: 'asphalt' | 'paver'; kerb?: boolean; /** kerb samples inside this polygon are bare concrete, not painted */ plainKerb?: V2[]; center?: boolean; median?: number; id?: string }
export type AreaKind = 'lawn' | 'redsoil' | 'paver' | 'concrete' | 'soil' | 'court' | 'granite' | 'plaza' | 'greypaver' | 'buffpaver' | 'marble' | 'bed' | 'blocks' | 'pinkpaver' | 'beigeslab';
export interface AreaDef { poly: V2[]; kind: AreaKind; id?: string; /** height of a raised lawn or pavement (its kerb is drawn by the owner) */ y?: number; /** concrete poured over a road */ over?: boolean; /** heaped earth: height of the mounds (m) */ mound?: number; /** concrete cast in one go: pale, dusty, no joints */ bare?: boolean; /** grass or earth without an edging: its outline is drawn frayed */ loose?: boolean }
export interface WallDef { pts: V2[]; height: number; kind: 'stone' | 'plaster' | 'hoarding' | 'railing' | 'corten' | 'lowwhite' | 'fence'; /** drawn in this colour on smooth plaster (back road) */ tint?: string }
export interface GateDef { id: string; a: V2; b: V2; hp: number; activeFromWave: number }
/** A doorway the campaign can lock (src/sim/doors.ts): the opening's end points on its floor at height y. */
export interface DoorDef { id: string; a: V2; b: V2; y: number; h?: number; look: 'metal' | 'barricade' | 'chained' | 'lift'; name: string }
/** Pedestrian paths (not driveable). `surface`: 'plaza' = striped "barcode" pavers, 'greypaver' = two-tone grey, 'buffpaver' = the same units in pale buff (GJB's promenade). */
export interface PathDef { id: string; pts: V2[]; width: number; surface: 'plaza' | 'greypaver' | 'buffpaver' | 'paver' }

// ---------------------------------------------------------------------------------------------
// Outer Ring Road geometry (diagonal along the north-east)
// ---------------------------------------------------------------------------------------------
export const ORR = {
  origin: [100, -215] as V2, // point on the main-carriageway centreline
  dir: [0.883, 0.469] as V2, // WNW → ESE
  width: 26, // both carriageways
  median: 5,
  serviceOffset: -22, // service road centreline offset along the normal (normal points NE)
  serviceWidth: 7.5,
};
export const ORR_NORMAL: V2 = [ORR.dir[1], -ORR.dir[0]]; // (0.469, -0.883) → points NE
export function orrPoint(t: number, offset = 0): V2 {
  return [
    ORR.origin[0] + ORR.dir[0] * t + ORR_NORMAL[0] * offset,
    ORR.origin[1] + ORR.dir[1] * t + ORR_NORMAL[1] * offset,
  ];
}

// ---------------------------------------------------------------------------------------------
// Key lines of the GJBC complex
// ---------------------------------------------------------------------------------------------
/** PES University Rd centreline, east (porte-cochère / drive-through) → the corner behind the library. 8 m wide. */
export const PES_RD: V2[] = [[86, -123.6], [72, -121.7], [55, -119.4], [38, -116.7], [20, -113.8], [11.3, -112.8], [0.1, -112.6], [-58, -108.6], [-75, -103.2]];
/** z of the PES Univ Rd centreline at x (linear interpolation along PES_RD). */
export function pesRdZ(x: number): number {
  const p = PES_RD;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    if ((x <= a[0] && x >= b[0]) || (x >= a[0] && x <= b[0])) {
      const f = (x - a[0]) / (b[0] - a[0] || 1);
      return a[1] + (b[1] - a[1]) * f;
    }
  }
  return x > p[0][0] ? p[0][1] : p[p.length - 1][1];
}
/** GJBC east facade line (OSM): x at a given z. */
export function gjbcEastX(z: number): number { return 82 + (12 * (z + 123)) / 161; }

/**
 * GJBC 1st floor ("L1") height. The front ramp lands on L1, and the Quad, the covered plaza, the inner court and the
 * Quad colonnades all sit on a solid podium at this height (reference/GJB_NOTES.md §1). PES University Rd, the
 * drive-through, the east promenade/forecourt and the enterable lobbies are on the ground floor (y = 0).
 */
export const GJB_L1 = 6.0;
/** The Quad (granite courtyard on the L1 podium) — colonnade column lines at x=20.45 / 54.55; columns stand on L1. */
export const QUAD = { minX: 20, maxX: 55, minZ: -95, maxZ: -15, arcade: 4, colSpacing: 4.5, colSize: 0.9, colHeight: 8.5, floorY: GJB_L1 };
/** Covered plaza at the Quad's north end (floor on L1): roofed (slab at L1 + 9 m) south part + open steel pergola strip on the north. */
export const COVERED_PLAZA = { minX: 20, maxX: 55, southZ: -95, roofY: GJB_L1 + 9, pergolaDepth: 5, verge: 1.5 };
/** z of the covered-plaza north parapet (planter + hedge on the L1 edge, above PES Univ Rd) at x. */
export function plazaParapetZ(x: number): number { return pesRdZ(x) + 4 + COVERED_PLAZA.verge; }
/** Drive-through: PES Univ Rd runs under the GJBC north-east L1 porch between these x (clear height 5.5 m, deck top = L1). */
export const DRIVE_THROUGH = { x0: 55, x1: 78, clear: 5.5, footpath: 2.5 };
/**
 * The L1 terrace over PES Univ Rd, west of the drive-through (gjb/roaddeck.ts): between plazaParapetZ and driveNorthZ.
 * `piers`: x of the supports on the north kerb (clear of the OAT stair and its footpath); `beams`: x of the pergola beams, top at `beamY`.
 */
export const ROAD_DECK = { x0: COVERED_PLAZA.minX, x1: DRIVE_THROUGH.x0, clear: 4.0, piers: [20.7, 27.4, 34.2, 40.9, 46.8, 52.6], beams: [23.8, 29.5, 35.1, 40.7, 46.3], beamY: GJB_L1 + 5.6 };
/** z of the drive-through footpath's south edge (= the building line) and of the porch's north edge at x. */
export function driveFootpathZ(x: number): number { return pesRdZ(x) + 4 + DRIVE_THROUGH.footpath; }
export function driveNorthZ(x: number): number { return pesRdZ(x) - 5.4; }
/** Arcade soffit on L1 (the Quad colonnade strips start here). */
export const GJB_ARCADE_TOP = GJB_L1 + 8.5;
/**
 * The east colonnade (gjb/eastface.ts), all offsets from the building line gjbcEastX. Piers every `pitch` m from the
 * corner pier at the drive-through (pierN…pierS) to `end`; the glass stands at glassO, the walkway floor at `floor`. The
 * porch fills the first bays (porchN…porchS, front at porchO). At the south end the stair runs from the promenade to the L1
 * terrace, a second flight to the landing at upperY; `upper0` is where the solid wall with the tall windows starts.
 * `arcade`: the covered way under that landing, in front of the cafeteria, and its openings to the promenade (centres).
 */
export const GJB_EAST = {
  pitch: 5.35, colZ: (k: number): number => -113.5 + 5.35 * k,
  pierN: -116.6, pierS: -113.3, end: 22,
  glassO: -2.5, floor: 0.9, soffit: 13.8, beam0: 13.45, beam1: 14.6,
  porchN: -114.4, porchS: -101.8, porchO: 4.2, porchTop: 6.0,
  stairFoot: -33.1, stairTop: -18.3, upperFoot: -15.6, upperTop: -9.8, upper0: -10.8, upperY: 8.25,
  arcade: { soffit: 5.3, w: 2.3, doors: [-6, 0, 6, 12, 18] },
};
/**
 * The entrance hall on the 1st floor behind the porch (gjb/entrancehall.ts): `back` = the glass screen to the red cafe south
 * of it. The colonnade's glazing is clear in front of it from s0 to s1, in front of the cafe from 0 to s0 and in front of the
 * entrance lobby's stair from `stair` to `porch` (metres along the glazing northwards from z = −84, on its mullions).
 */
export const GJB_HALL = { x0: 58.3, relief: 70.6, back: -95.35, step: 0.14, top: GJB_L1 + 7.3, front: { s0: 11.38, s1: 22.14, stair: 7.12, porch: 19.3 } };
/**
 * The entrance lobby on the ground floor in the north-east corner, behind the porch (gjb/nelobby.ts; plans: reference/GJB_PLAN.md).
 * Floor at the walkway's height. x0 = west wall with the portal (z range) to the way down to the vestibule (GJB_G.toLobby); z1 = south
 * wall beside the stair; `slat` = the walnut slat wall that faces the doors: [x of its face, z of its north end], past which the
 * lobby runs on west along the glass front of the admissions office. `stair` [x0, z foot, z head] rises south along the glazing
 * to the 1st floor, where its landing runs to z `landing`; `voidZ` = north edge of the opening over it. `doors`: open part of
 * the porch's glass front. `lounge`: the admissions lounge [x0, z0, z1] with its aisle (x), the gap in its glass front (x), its
 * west door (z) and the way to the food hall (x).
 */
export const GJB_LOBBY = {
  x0: 61.6, z1: -100.3, floor: 0.9, ceil: 4.62, portal: [-112.8, -109.9] as V2, doors: [-110.6, -107.5] as V2,
  slat: [71, -106.6] as V2,
  stair: [77.1, -101, -91] as [number, number, number], landing: -88, voidZ: -99.2, passage: 73.4,
  lounge: { x0: 59.2, z0: -106.6, z1: -91.2, ceil: 4.3, aisle: [63.2, 69.0] as V2, front: [64.6, 67.0] as V2, south: [66.5, 68.85] as V2 },
};
/**
 * The food hall on the ground floor behind the garden glazing, under the Assessment Centre (gjb/foodhall.ts; sources and what is
 * guessed: reference/GJB_PLAN.md). Long axis = z. `aisle` runs from the lounge's glass door to the south door; west of it the
 * tables and the piers `west` in front of a parapet, east of it the piers `east` (every 9 m) with, from north to south, counter 2,
 * the brick block with the wash room, the railed dining room towards the garden, the queue, counter 1 and the store block.
 * z1 = its south wall for now: `link` [x0, z0, x1, z1] goes on from there down `steps` to the south dining room.
 * North of z0 the real hall runs on to about z = −93.5: see northWall() in foodhall.ts.
 */
export const GJB_FOOD = {
  x0: 51.9, z0: -76, z1: -18.6, floor: 0.9, soffit: GJB_L1 - 0.4, aisle: [67.8, 72.1] as V2,
  east: { x: 72.55, z0: -74.75, dz: 9, n: 6 }, west: { x: 53.75, z0: -74.75, dz: 4.5, n: 11 }, pier: 0.9,
  /** rooms along the east side (z): counters with the staff passage behind them, blocks, the railed dining room, the queue */
  /** its north end beside the meeting rooms' aisle: west wall, end wall with the glass door, where the railed dining room along the garden begins */
  north: { x0: 63.3, z0: -91.1, zE: -89.45 },
  counter2: [-74.25, -66.25] as V2, block2: [-65.25, -56.65] as V2, dining: [-56.65, -43.5] as V2, queue: [-43.5, -39.2] as V2, counter1: [-38.25, -30.25] as V2, block1: [-29.25, -18.6] as V2,
  /** store in the south-west corner [x1, z0]; the south door (x); doors in the garden glazing (z) */
  store: [67.5, -25.6] as V2, door: [68.7, 71.3] as V2, glassDoors: [[-72.6, -70.4], [-42.5, -40.3]] as V2[],
  /** the hall lies over the east gallery of the sports hall; its west side is the clerestory of the courts: glass over a parapet down to this z, brick south of it (owner: they are seen from the cafeteria; SmHnHHxbpaE 16:33–16:35, ZyeLAVjgiYk 18:23–18:26) */
  court: -33.9,
  link: [66, -18.6, 76.8, -10.1] as [number, number, number, number], steps: [-14.2, -12.1] as V2, south: [73.5, 76.1] as V2,
};
/** Depth of the open gallery on top of the Quad colonnades (the upper floors stand back this far from the column line). */
export const GJB_GALLERY = 1.8;

/** Dropped kerbs: no kerb stones inside these. (The parking mouth of the library block; the garden steps.) */
export const KERB_GAPS: V2[][] = [
  [[-9, -112], [1.4, -113], [1.4, -103], [-9, -103]],
  // BE's north-east corner has drain ledges and a footway instead (BE_NORTH), the ramp no kerbs
  [[-50, -203.4], [-9.6, -203.4], [-6.4, -204], [-6, -166], [-11, -166], [-11, -197], [-50, -195]], [[-2.4, -204], [3.4, -204], [3.4, -181], [-1.4, -181]],
  [[-8, -212.5], [24, -214], [24, -201.5], [-8, -201.5]],
  [[84.4, -152.4], [87.4, -152.4], [94, -165], [90.6, -165]], // the steps and the garage below the gold globe
  [[35.8, -122.5], [38.8, -122.5], [38.8, -118.5], [35.8, -118.5]], // the foot of the ramp up to the MCA garden (oat.ts)
];

/**
 * The tall library block (gjb/library.ts): outline from the back road's corner along PES University Rd; sill of the first
 * window row, storey and window height, parapet of the open storey, underside of the top, roof; the parking mouth on the
 * road face (metres from the plaza end, height, depth); glass roof [x0, z0, x1, z1]; roof houses [x, z, sx, sz, h].
 */
export const GJB_LIB = {
  outline: [[-60, -99], [20, -106.6], [20, -95], [13, -95], [13, -40.5], [-43, -40.5], [-43, -17], [-56.5, -17]] as V2[],
  row1: 9.6, storey: 3.8, win: 1.26, parapet: 35.0, band: 37.9, roof: 45.8, setback: 2.4,
  mouth: { s0: 20.6, s1: 27, h: 2.9, d: 5.3 },
  /** street lamp with a sign on the walk west of the mouth */
  lamp: [-13.0, -105.0] as V2,
  skylight: [-30, -82, 1, -60] as [number, number, number, number],
  houses: [[-51, -88, 8, 5, 3.2], [-50, -66, 8, 5, 3.2], [2, -99, 8, 9, 3.4], [6, -48, 8, 7, 3.4]] as [number, number, number, number, number][],
};

const FS = driveFootpathZ; // south edge of the drive-through footpath
const E = gjbcEastX;
const L1 = GJB_L1;
const ARC = GJB_ARCADE_TOP;

/**
 * Outline of the L1 podium: everything under the Quad + its colonnades, the covered plaza and the inner court. Its top is
 * the L1 granite floor. The wings around it are regular BUILDINGS; its north face (PES Univ Rd, and under the NE porch),
 * its south face (Pie R Cube) and the stub under the north arcade are exposed at ground level (gjbc.ts podiumFaces).
 */
export const GJB_PODIUM: V2[] = [
  [20, plazaParapetZ(20)], [38, plazaParapetZ(38)], [55, plazaParapetZ(55)], [59, FS(59)], [59, -15], [20, -15], [20, -10],
  [19, -10], [18.5, 16], [18.6, 17.25], [-8, 17.6], [-8, -24], [16, -24], [16, -95], [20, -95],
];
/**
 * The ground floor under the covered plaza and the Quad (plans and sources: reference/GJB_PLAN.md; built by gjb/sideentry.ts,
 * gjb/admission.ts, gjb/sportshall.ts, gjb/ground.ts). Order of the levels after the owner: this storey (G) lies one full floor under
 * the lobby, the meeting rooms, the cafeteria, PESU 52 and the exam halls (G+1, `up1`), a little above the road, which falls along this front
 * (ROAD_DIP); under it, below the ground, the gym's floor (`low`) and the courts. Left (east) of the entrance's doors a stair goes up to the lobby and
 * the meeting rooms, right (west) of them one to the exam centre. South of the vestibule the
 * red wall with a stair down on either side, the admission hall round that opening with its counters in the east, and then the
 * galleries round the sports hall, whose court lies two storeys down (GJB_PIT). Between the two, one storey down (`low`), a foyer
 * at the north end and a passage at the south end; stands lead from them to the court. Rects are [x0, z0, x1, z1].
 */
const PPZ = plazaParapetZ;
export const GJB_G = {
  /** floor of this storey (the builders count from it: world/raise.ts) */
  y: -2.6,
  /** L1 slab thickness over the storey (soffit at GJB_L1 − slab); the same for the other floor slabs */
  slab: 0.3,
  /** floor of the storey over it (world height): lobby, meeting rooms, cafeteria, PESU 52, exam centre */
  up1: 0.9,
  /** ceiling over the vestibule and both its stairs, one level from end to end (2025 tour 6:20–6:33), and of the rooms of G+1 beside them (world height) */
  lid: 3.95,
  /** floors of the foyer / passage and of the court (world heights) */
  low: -6.1, court: -8.9,
  /**
   * The side entrance on PES University Rd (gjb/sideentry.ts). `glass`: x of the glazed front between its two piers; `doors`: the open
   * part of it, its posts on whole metres; `west`, `east`: where the plain road wall begins again; offsets from the road's south
   * kerb (pesRdZ + 4): of the wall to the west, of the glass, of the wall to the east, of the landing's edge, of the bed's; `steps`: x range of the
   * steps down to the road; `flush`: x where the falling pavement meets the landing
   */
  side: { west: 33.6, glass: [34.4, 46.4] as V2, doors: [38, 40, 42, 44] as number[], east: 47.2, oW: 1.5, oG: 3.0, oE: 2.5, edge: 1.3, bed: 0.15, steps: [43.4, 48.0] as V2, flush: 51 },
  /** x0, x1, south wall; the ways to the admission hall in its west and east wall (z) */
  vestibule: [34, 47, -103.6] as [number, number, number], west: [-105.7, -103.8] as V2, east: [-107, -104] as V2,
  /** the stair to the exam centre: x of its head and foot, south side, north parapet, south side of the leg behind its head, steps; behind its head the leg runs on west, `link.x` [its end, end of its open south side]: there it opens into the exam foyer (GJB_AC.cross). On G the shut grey door of the admission hall (z) and the north end of the galleries' west arm, `z1` */
  up: { x: [26.4, 33.8] as V2, zs: -106.8, zn: -109.15, leg: -106.2, n: 24 },
  link: { x: [20.6, 25.14] as V2, door: [-94, -92] as V2, z1: -91.6 },
  /** the stair to the lobby: x of its foot and head, z of its north and south edge, steps (both stairs: two flights of 12 with a landing, counted in the 2025 tour at 6:35); windows to the road beside it [x0, x1, sill, top], the sills step up with it */
  toLobby: { x: [47.6, 55] as V2, z: [-110.9, -108.5] as V2, n: 24 },
  panesW: [[21.0, 23.4, 1.85, 3.8], [24.3, 26.9, 1.85, 3.8], [28.0, 29.7, 0.65, 3.8], [30.1, 31.7, -0.5, 3.8], [32.1, 33.35, -1.6, 3.8]] as [number, number, number, number][],
  panes: [[47.9, 49.4, -0.5, 3.8], [49.8, 51.4, 0.65, 3.8], [51.8, 53.4, 1.85, 3.8], [53.8, 56.2, 1.85, 3.8], [56.6, 58.6, 1.85, 3.8]] as [number, number, number, number][],
  /** the red wall (x), outer sides of the stairs beside it (x), the landing with the gold tree (height over `y`), z of: head of those stairs, their foot, head and foot of the wide flight down to the foyer; south edge of the opening */
  red: [37.6, 43.4] as V2, sides: [35.4, 45.6] as V2, landY: -1.3, flight: [-103.4, -101, -99.7, -96.1] as [number, number, number, number], voidZ: -96.6,
  /** the admission hall: west wall, face of the counters, north wall (in the west `nw`, beside the stair), south edge (columns, then the red track) */
  hall: [22.8, 52.6, -107.4, -91.2] as [number, number, number, number], nw: -106,
  /** the sports hall: inner faces of its walls x0, x1; west wall of the galleries; parapets of the north and south gallery; the south wall; bays along it */
  pit: [25, 51] as V2, wallW: 20.25, rails: [-87.8, -35.4] as V2, south: -25.6, bays: 13, wallE: 59,
  /** the stands: back edge (at `low`) of the north and the south one, rows, depth and height of a row */
  stands: [-93.2, -30] as V2, rows: 6, rowD: 0.8, rowH: 0.4,
  /** the stair from the south passage to the gallery: x of its head, of its foot, z range (ours) */
  stairS: [26.4, 33.2, -27.6, -25.75] as [number, number, number, number],
  /** stair up to the small halls' lobby inside GJB_AUDI.link: its x, z of its foot and head, steps */
  toAudi: { x: [21.8, 24.2] as V2, z: [-25.2, -20.7] as V2, n: 15 },
  /** stair core S1 (outer rect), G → G+1 → L1, two flights a storey; its doors to the gallery and to PESU 52's end (x, in the south wall), its door to the covered plaza (z, in the west wall) */
  core: [54, -107.5, 59, -97.5] as [number, number, number, number],
  /** (door edges on whole metres: a jamb inside a walking cell holds a body that brushes along the wall) */
  coreDoorG: [55, 57.4] as V2, coreDoor: [-100.1, -97.7] as V2,
  coreLanding: 2.7,
  coreRun: 5.0,
  coreTop: GJB_L1 + 8.5,
  bounds: [20, -113.9, 59, -25.6] as [number, number, number, number],
  /** L1 slab over the storey (the stair core is open above its landings) */
  slabPoly: [[20, PPZ(20)], [38, PPZ(38)], [55, PPZ(55)], [59, FS(59)], [59, -107.5], [54, -107.5], [54, -97.5], [59, -97.5], [59, -25.6], [20, -25.6]] as V2[],
};
/**
 * PESU 52, the hackathon room on G+1 over the admission hall, between the meeting rooms (east) and the exam centre (west)
 * (gjb/pesu52.ts). Its door stands at the end of the meeting rooms' aisle beside the cafeteria's (owner); behind glass over the parapets of both stairs
 * one sees its tables and drum lamps (2025 tour 6:20–6:33), and a film of a hackathon in it looks out through the same glass (ANMYt700YF0 5:15–5:35).
 * `top`: its ceiling, `beam`: underside of the beams (over `y`). Rects are x0, z0, x1, z1: `room`; `booths`: the row of small meeting rooms on its
 * south side over the edge of the courts, `cuts` the partitions between them (x), `open` the one that stands open; `nook`, `bay`: the parts with
 * glass to the exam centre's and to the lobby's stair; `link`: past stair S1 to `hall`, the part beside the courts' clerestory. `door`: way in from
 * the aisle's west front (z, at x `front`); `west`: in the opposite wall, its way straight out to the exam foyer (`door`, z; owner) and a band of glass beside it (z, `sill`, `head`). `niche`: the long
 * window in the north wall (x). `tables`: middles of the numbered tables, 2.2 × 1.15 m; 1 = their long side along x, else along z
 */
export const GJB_P52 = {
  y: GJB_G.up1, top: 3.62, beam: 3.05, room: [22.9, -103.2, 54, -93.6] as [number, number, number, number], booths: [22.9, -93.6, 51.9, -89.35] as [number, number, number, number],
  cuts: [25.4, 29.53, 33.67, 38, 42.33, 46.47, 50.6], open: 1,
  nook: [25.4, -106.5, 33.88, -103.2] as [number, number, number, number], bay: [47.12, -108.25, 53.85, -103.2] as [number, number, number, number],
  link: [54, -97.35, 59, -93.6] as [number, number, number, number], hall: [51.9, -93.6, 63.1, -76.25] as [number, number, number, number], door: [-94.3, -91.5] as V2, front: 63.2,
  west: { door: [-96.1, -93.9] as V2, band: [-102.5, -96.9] as V2, sill: 1.02, head: 2.53 }, niche: [34.5, 46.7] as V2,
  tables: [
    ...[27.0, 30.2, 33.4, 36.6, 39.8, 43.0, 46.2, 51.4].map((x) => [x, -101.7, 0]), ...[26.2, 30.4, 33.6, 36.8, 40.0, 43.2, 46.4, 51.0].map((x) => [x, -97.1, 0]),
    [29.2, -105.45, 1], [32.2, -105.45, 1], [49.2, -105.9, 0], [52.1, -105.9, 0], [53.9, -87.7, 0], [57.1, -87.7, 0], [60.3, -87.7, 0], [53.9, -83.7, 0], [60.3, -83.7, 0], [53.9, -79.7, 0], [57.1, -79.7, 0], [60.3, -79.7, 0],
  ] as [number, number, number][],
  /** the lit columns */
  lit: [[28.6, -99.6], [48.9, -98.9], [57.1, -83.7]] as V2[],
};
/**
 * The gym under the admission hall, two storeys (gjb/gym.ts; gjb_tour 9:18–10:11, ZyeL 17:03–17:21): north of the sports hall's foyer, seen
 * through windows from it. `y` upper floor (the foyer's), `lo` lower floor, `slab` between them. `x`, `z`: outer walls, the west wing runs on
 * south to `wing` [its east side, its south wall]; `core`: the block under the red wall's stairs [x0, north side, x1], the lower floor runs on
 * beneath it; `edge`: north edge of the two openings; `land`: x of the landings at their outer ends, `landZ` south wall of those, `door` (z) from
 * the foyer's end walls; `stair`: z of both flights, length, steps; `win`: windows to the foyer, sill and head over `y`.
 */
export const GJB_GYM = {
  y: GJB_G.low, lo: -9.2, slab: 0.25, x: [6, 55.6] as V2, z: [-107, -96.4] as V2, wing: [20.4, -88] as V2, core: [35.16, -103.7, 45.84] as [number, number, number], edge: -100.4,
  land: [[20.4, 24.7], [51.3, 55.6]] as V2[], landZ: -93.3, door: [-96, -94] as V2, stair: { z: [-98.8, -96.4] as V2, run: 5.5, n: 18 },
  win: { x: [[25.5, 28.5], [28.9, 31.9], [32.3, 34.9], [46.1, 48.1], [48.5, 50.5]] as V2[], sill: 0.72, head: 2.72 },
};
/** z of a line `o` metres south of the road's south kerb. */
export function kerbZ(x: number, o = 0): number { return pesRdZ(x) + 4 + o; }
/** Rooms on the road level under the podium's south end, in one outline (GJB_AUDI): no pavers and no weeds in there. */
export const GJB_AUDI_ROOMS: V2[] = [[21.8, -25.3], [24.2, -25.3], [24.2, -17], [58.3, -17], [58.3, -6.9], [41.7, -6.9], [41.7, 27.8], [24.3, 27.8], [24.3, 42.6], [20.9, 42.6], [20.9, -6.9], [19.7, -6.9], [19.7, -17], [21.8, -17]];
/**
 * PES University Rd in front of GJB (owner; 2025 tour 6:42–6:45: kerb and vehicles tilt up to the east): from the lobby's corner it falls west
 * to just under the side entrance, whose floor lies one storey under the lobby's, runs level past it and comes up again to the junction by the BE block,
 * where everything stands at 0. `x`: foot of the climb in the west, both ends of the level stretch, head of the fall in the east. Shape of the ground: world/dip.ts.
 */
export const ROAD_DIP = { x: [1, 32, 46, 77] as [number, number, number, number], y: -3.1 };
/** Height of that road at x. */
export function roadDipY(x: number): number { const [a, b, c, d] = ROAD_DIP.x; return ROAD_DIP.y * Math.max(0, Math.min(1, (x - a) / (b - a), (d - x) / (d - c))); }
/** What is dug out below y = 0: outline of the whole hole in the campus ground, and its parts with their floors. */
export const GJB_PIT = ((): { poly: V2[]; parts: { poly: V2[]; y: number }[] } => {
  const G = GJB_G, Y = GJB_GYM, E = G.side, [x0, x1] = G.pit, [a, b] = G.sides, z0 = G.flight[3], z1 = G.south, top = G.flight[0], r = (p: number, q: number, s: number, t: number): V2[] => [[p, q], [s, q], [s, t], [p, t]];
  const [l0, l1] = G.toAudi.x, zl = G.toAudi.z[1], n = (x: number, o: number): V2 => [x, kerbZ(x, o)];
  // along the road: inner faces of the walls and of the glass front (gjb/admission.ts vestibuleWallZ)
  const poly: V2[] = [n(20, E.oW + 0.3), n(E.west, E.oW + 0.3), n(E.west + 0.01, E.oG + 0.25), n(38, E.oG + 0.25), n(E.east - 0.01, E.oG + 0.25), n(E.east, E.oE + 0.35), n(55, E.oE + 0.35), n(59, E.oE + 0.35), [59, z1], [l1, z1], [l1, zl], [l0, zl], [l0, z1], [20, z1]];
  return {
    poly,
    parts: [{ poly: [[Y.x[0], Y.z[0]], [Y.x[1], Y.z[0]], [Y.x[1], Y.z[1]], [Y.wing[0], Y.z[1]], [Y.wing[0], Y.wing[1]], [Y.x[0], Y.wing[1]]], y: Y.lo }, { poly: r(Y.land[0][0], Y.z[1], x0, Y.landZ), y: Y.y }, { poly: r(x1, Y.z[1], Y.land[1][1], Y.landZ), y: Y.y },
      { poly: r(x0, G.stands[0], x1, G.stands[1]), y: G.court }, { poly: r(x0, Y.z[1], x1, G.stands[0]), y: G.low }, { poly: r(x0, G.stands[1], x1, z1), y: G.low }, { poly: r(a, top, b, z0), y: G.low },
      { poly, y: G.y - G.slab }],
  };
})();
/** The closed parts of the podium (solid 0 → L1): everything but that storey. */
export const GJB_PODIUM_PARTS: V2[][] = [
  [[16, -89.6], [20, -89.6], [20, -25.6], [16, -25.6]], // (north of it, under the same floor: the exam foyer, gjb/examhalls.ts solids)
  // around the small halls' lobby and the way to it from the sports hall (gjb/audi.ts; GJB_AUDI.lobby, .link)
  [[21.8, -25.6], [21.8, -17], [19.7, -17], [19.7, -10], [19, -10], [18.5, 16], [18.6, 17.25], [-8, 17.6], [-8, -24], [16, -24], [16, -25.6]],
  [[24.2, -25.6], [59, -25.6], [59, -10], [58.3, -10], [58.3, -17], [24.2, -17]],
];
/** L1 granite floors (drawn at GJB_L1 by gjbc.ts). The covered plaza is notched round stair core S1. */
export const GJB_L1_FLOORS: { id: string; poly: V2[] }[] = [
  { id: 'quad', poly: [[16, -95], [59, -95], [59, -15], [16, -15]] },
  { id: 'covered_plaza', poly: [[20, PPZ(20)], [38, PPZ(38)], [55, PPZ(55)], [59, FS(59)], [59, -107.5], [54, -107.5], [54, -97.5], [59, -97.5], [59, -95], [20, -95]] },
  { id: 'inner_court', poly: [[-8, -24], [16, -24], [16, -15], [20, -15], [20, -10], [19, -10], [18.5, 16], [18.6, 17.25], [-8, 17.6]] },
];
/** GJBC 2nd floor (L2) in the east entrance block and the east wing (gjb/eastblock.ts): floor level and slab thickness. */
export const GJB_L2 = GJB_L1 + 4.3;
/**
 * Enterable GJBC interiors. Rect bounds; `front` = x of the glazed east front.
 * cafe: GJBC cafeteria under the Law terrace (G).
 * east: the red cafe on L1 (north to GJB_HALL.back) and the L2 lounge (gjb/eastblock.ts; x0 … front, z0 … z1), and the L2
 *   classrooms carved into the east wing (gjb_e1) north of it (`l2Rooms`).
 */
export const GJB_INTERIORS = {
  cafe: { x0: 72, z0: -10, z1: 22, ceil: 4.45 },
  east: { x0: 59, z0: -84, z1: -76, l2Rooms: [59, -93.2, 80.6, -84] as [number, number, number, number] },
};
/**
 * Assessment Centre: the ground floor of the tall library block (gjb/examhalls.ts), after the plan board in its foyer (GJB
 * tour 8:33, laid on the block's outline: reference/GJB_PLAN.md). Rects are [x0, z0, x1, z1] on wall centre lines. Foyer
 * with the lifts and a stair in the north-east → glazed double door → north corridor → west corridor → south corridor →
 * lifts and a second stair in the south-east; the east corridor closes the ring. Ours: the middle rooms N05, N07, N13 and N15 opened into one hall of single
 * desks (`hall`), and the bags on racks in N04 (`bags`). The other rooms are seen through their windows.
 * L1 over it: the landing behind the west colonnade's north end and the timber hall (GJB_TIMBER), into which the second stair comes up.
 */
export const GJB_AC = {
  /** underside of the slab under L1 (world height), ceilings of the rooms and of the hall (over the floor `y`) */
  top: GJB_L1 - 0.6, ceil: 3.05, hallCeil: 3.6,
  /** its floor: one storey over the side entrance, level with the lobby and the cafeteria (owner); all its own heights count from here (world/raise.ts) */
  y: GJB_G.up1,
  foyer: [-4, -90, 11, -82.6] as [number, number, number, number],
  /** the lifts' niche, and the way that runs past the foyer's open east end from the north stair to the south one */
  bay: [2.6, -95, 8.4, -90] as [number, number, number, number], corrE: [11, -98.6, 15.9, -51.2] as [number, number, number, number],
  /** east of that way the open foyer towards PESU 52 and the side entrance's stair (gjb/examway.ts) */
  cross: [15.9, -103, 22.7, -89.6] as [number, number, number, number],
  corrN: [-43.2, -85.5, -4, -82.6] as [number, number, number, number],
  corrW: [-43.2, -82.6, -40.2, -55.7] as [number, number, number, number],
  corrS: [-43.2, -55.7, 11, -52.8] as [number, number, number, number],
  /** in front of the south lifts */
  baySouth: [1.6, -52.8, 11, -51.2] as [number, number, number, number],
  n01: [-4, -82.6, 11, -69.3] as [number, number, number, number],
  n02: [-15, -98.6, -4, -85.5] as [number, number, number, number],
  n03: [-14.7, -82.6, -4, -69.3] as [number, number, number, number],
  n06: [-35, -98.6, -25, -85.5] as [number, number, number, number],
  n16: [-25, -52.8, -15, -41] as [number, number, number, number],
  n17: [-14.7, -69.3, -4, -55.7] as [number, number, number, number],
  bags: [-25, -98.6, -15, -85.5] as [number, number, number, number],
  hall: [-34.9, -82.6, -14.7, -55.7] as [number, number, number, number],
  /** hall doors: centre (x) + width, back in the north corridor, front (by the dais) in the south corridor; the bag room's door */
  back: [-24.5, 2.4] as V2, front: [-16.9, 2.0] as V2, bagDoor: [-21.9, 2.4] as V2,
  /** front edge and height of the invigilator's dais (against the south wall) */
  dais: [-29, -58.3, -19.6, -55.8, 0.2] as [number, number, number, number, number],
  /**
   * seats: files (x of the first, pitch, count), rows (z of the front row, pitch going back, count), occupied rows. The
   * nav grid has its nodes at .5 m: with these numbers one runs through the middle of every gap between two files.
   */
  seats: { x0: -30.5, dx: 2.0, files: 7, z0: -62.0, dz: -2.0, rows: 7, taken: 5 },
  /** inside faces of the stairs: the landings' end is +x (north) / −z (south); door widths and places in the code */
  stairN: [4.6, -102.9, 14.9, -98.7] as [number, number, number, number], stairS: [7.5, -51.1, 12.3, -41.4] as [number, number, number, number],
  /** L1: the landing north of the west colonnade and its door (x); the south stair comes up in the timber hall (GJB_TIMBER) */
  landing: [15, -103, 19.8, -95] as [number, number, number, number], landingDoor: [16.9, 19.1] as V2,
};
/**
 * L1 of the library block (gjb/timberhall.ts; sources: reference/GJB_PLAN.md "Yellow-column hall"): the two-storey hall with the
 * oak-clad columns, open to the Quad's west colonnade over its whole width; the library behind its glass front on the north
 * side; the museum's lobby behind the west end. Rects [x0, z0, x1, z1] on the inside faces. Ours: level with the colonnade (really
 * three steps up), about 10 m shorter than the real one, the upper storey only looked at.
 */
export const GJB_TIMBER = {
  hall: [-43.3, -75.6, 16, -51.2] as [number, number, number, number],
  /** the open middle ends here: x of the west gallery's edge, z of the south gallery's edge */
  nave: -36.3, gallery: -55.3,
  /** ceiling under the galleries and the library's, floor of the galleries, underside of the coffers, top of the storey */
  soffit: GJB_L1 + 3.2, deck: GJB_L1 + 4.2, ceil: GJB_L1 + 7.7, top: GJB_ARCADE_TOP,
  /** middle of the nave (z); the columns: x, and z of the free rows (a fourth stands in the library's glass) */
  axis: -65.75, cols: [11.6, 1.95, -7.7, -17.35, -27, -36.3], rows: [-70.25, -61.25, -56.75],
  museum: [-57.9, -71.75, -43.7, -59.75] as [number, number, number, number], museumTop: GJB_L1 + 5.2,
  /** the museum's garden window (z, heights), the glass between it and the hall (z) */
  window: [-69.28, -62.22] as V2, windowY: [GJB_L1 + 0.5, GJB_L1 + 5.1] as V2, portal: [-71.2, -60.3] as V2,
  lib: [-34, -92, 12.6, -76] as [number, number, number, number],
  /** the closed flight to the 2nd floor on the south wall: foot in the east */
  stair: [-29.4, -53.8, -20.4, -51.2] as [number, number, number, number],
};
/**
 * The campus slope (user, 2026-09-25): the ground falls from the main gate towards GJB. The entry corridor (road,
 * walkways, the 2-wheeler parking's yard), the gate forecourt, the PES Lawn and the Ring Road near the gate sit one
 * storey (`h`) above GJB level; the entry road, its walkways and the PES Lawn promenade descend to GJB level between
 * slopeX1 and slopeX0, and the Ring Road outside the campus between orrX1 and orrX0. Shapes and the lift of everything
 * standing on the raised ground: src/world/terrain.ts.
 */
export const TERRAIN = { h: 3.2, slopeX0: 92, slopeX1: 118, orrX0: 96, orrX1: 140 };
/** Raised-ground height on the entry-road slope at x (the ramp foot, the walkway ends). */
export function slopeY(x: number): number {
  return TERRAIN.h * Math.min(1, Math.max(0, (x - TERRAIN.slopeX0) / (TERRAIN.slopeX1 - TERRAIN.slopeX0)));
}
/**
 * The 2-wheeler parking (the owner's words in reference/TRUTH.md; satellite 2026 with the lean taken out; GJB tour 0:37–0:47; 2025 tour
 * 15:10–15:14): one straight building, 122 m long, along the whole east lawn from the entry walkway to beside F-Block, with the lawn between it and GJB. It stands
 * 3.9° off the grid, like the promenade and GJB's east face. Everything in it is given in its own frame, (u, v) = metres east / south of
 * the north-west corner (pkAt). The campus falls from the main gate to GJB, so the -1 floor lies level with the lawn (`low`) and the
 * ground floor level with the entry walkway (`road`); over the covered part is an empty roof (`roof`).
 *  - v 0 … yardV: open yard of the ground floor, straight off the walkway; v yardV … len covered;
 *  - east of it, outside the building, the vehicle lane to the -1 floor: from the walkway down along the green east wall to the middle;
 *  - from v2 on a second bay of the same width stands against the east side;
 *  - the south end holds the innovation labs (the owner's sketch): PIL across the west bay with its door in its east wall, in the east
 *    bay the lobby, open to the parking on its north side, the Robotics lab south of it and the stair down to the -1 floor east of it;
 *    from the stair's foot a corridor runs west below the PIL to an exit beside F-Block.
 */
export const PARKING = {
  o: [119.5, -111] as V2, a: 0.068,
  w: 12.4, len: 122, w2: 25, v2: 85,
  low: 0, road: TERRAIN.h, roof: TERRAIN.h + 3.2, slabT: 0.35,
  yardV: 17.6,
  /** lane: outer edge (face of the boundary wall), where it starts to fall, where it is down, the opening in the building's east wall */
  lane: { u1: 17, vTop: 2.4, vFoot: 52, door: [52.6, 58.6] as V2, vEnd: 59.4 },
  /** the lawn-side screen stands `off` in front of the building; its panels (v0, number, width): rusty steel sheets and green rods in turn */
  screen: { off: 0.55, v0: 18, n: 23, w: 96 / 23 },
  /** walk-in doors from the lawn into the -1 floor: in the green wall under the yard, and in a rod panel of the screen */
  westDoors: [[14.2, 17.0], [81.3, 84.1]] as V2[],
  labs: { v0: 107, uMid: 12.4, lobbyU1: 20.5, robV0: 114.2, corrV1: 117, exit: [114.5, 116.7] as V2, store: [118.4, 120.4] as V2 },
  /** reflecting pool at the north end of the east lawn, under the entry walkway's tall grey retaining wall */
  pool: { x0: 105, x1: 117.5, z0: -108.4, z1: -105.4 },
  retainingWall: { x0: 104, x1: 119.4, z: -110.4, h: 1.0 }, // parapet above the raised walkway (its face to the pool is terrain)
};
/** Point (u, v) of the parking's own frame on the map. */
export function pkAt(u: number, v: number): V2 {
  const c = Math.cos(PARKING.a), s = Math.sin(PARKING.a);
  return [+(PARKING.o[0] + c * u + s * v).toFixed(3), +(PARKING.o[1] - s * u + c * v).toFixed(3)];
}
/** Point of the map in the parking's frame. */
export function pkUV(x: number, z: number): V2 {
  const c = Math.cos(PARKING.a), s = Math.sin(PARKING.a), dx = x - PARKING.o[0], dz = z - PARKING.o[1];
  return [c * dx - s * dz, s * dx + c * dz];
}
/** Outline of the building; with the lane, the strip in front of the screen and the retaining edges round it. */
export const PARKING_FOOTPRINT: V2[] = [pkAt(0, 0), pkAt(PARKING.w, 0), pkAt(PARKING.w, PARKING.v2), pkAt(PARKING.w2, PARKING.v2), pkAt(PARKING.w2, PARKING.len), pkAt(0, PARKING.len)];
export const PARKING_SITE: V2[] = [pkAt(-0.8, -0.35), pkAt(PARKING.lane.u1 + 0.3, -0.35), pkAt(PARKING.lane.u1 + 0.3, PARKING.v2 - 0.3), pkAt(PARKING.w2 + 0.4, PARKING.v2 - 0.3), pkAt(PARKING.w2 + 0.4, PARKING.len + 0.4), pkAt(-0.8, PARKING.len + 0.4)];
/**
 * South of the parking (satellite 2026): a low row of sheds under grey sheets across its end, F-Block's red-roofed annexe against the
 * tower's east wall with a lane of about 3 m to the parking, a blue-roofed shed in the yard behind, and the wall to the houses.
 */
export const EAST_YARD = {
  sheds: [[pkAt(0.5, 122), pkAt(8.2, 122), pkAt(8.2, 130.4), pkAt(0.5, 130.4)], [pkAt(8.2, 122), pkAt(17, 122), pkAt(17, 130), pkAt(8.2, 130)], [pkAt(17, 122), pkAt(24.9, 122), pkAt(24.9, 129.2), pkAt(17, 129.2)]] as V2[][], shedH: [3.1, 2.7, 3.3],
  annexe: [[115.6, 6.72], [123.9, 5.5], [125.4, 27.9], [120.78, 28.2], [118.15, 12.66], [116.75, 12.86]] as V2[], annexeH: 3.5,
  blue: [[131.8, 29.8], [136.9, 29.8], [137.1, 39.8], [132.2, 39.8]] as V2[], blueH: 3.4,
  wall: [[128.6, 62.2], [133.9, 50.5], [137.2, 40], [136.9, 21.4], pkAt(8.6, 130.6), pkAt(25, 129.5), pkAt(25, 122.2)] as V2[],
};
/**
 * The garden between GJB's promenade and the parking, in the parking's frame (its rows run square to it: fit of the 2025 tour 15:12 on
 * F-Block, satellite 2026 with the lean taken out). u: w promenade kerb, e the kerb of the path along the screen; v from the north: pool
 * court, planted garden, cross path, open lawn, trees, then three rows of black granite planters with paved aisles between them,
 * a strip of soil and the worn concrete path to the way out of the parking, along F-Block's palm bed.
 */
export const GARDEN = {
  w: -23.3, e: -3.7, lawnN: 8.8, court: [-14.6, 21, -7.6, 25.6] as [number, number, number, number], cross: [37.6, 39.4] as V2, lawnS: 89.6,
  rows: [[92.2, 96.8], [100.3, 104.0], [107.2, 110.4]] as V2[], lane: [112.4, 115.6] as V2,
};
/**
 * The front ramp and the L1 landing at its top (gjb/eastplaza.ts; March 2026 walk 2:46–2:58, satellite 2026). The ramp
 * rises west from the plaza to the landing, a wide paved deck over the mouth of the MRD loop road: porch frame on its
 * south-west, a granite stair going up west beside it, the blue-grey wall with the founders' bench, a parapet along the
 * north, and on the south a parapet running slantwise from the ramp to the planter band over the drive-through.
 */
export const FRONT_RAMP = { xFoot: 107.5, xTop: 87.5, z0: -136.3, z1: -131.9, landing: { x0: 69.6, x1: 87.5, zN: -137 }, footY: TERRAIN.h };
/** East kerb of the MRD loop road beside the garden: x at z. */
export function loopKerbX(z: number): number { return 86.4 - (z + 154.2) * 0.531; }
/**
 * The east plaza (March 2026 walk 2:58–3:04, 2025 tour 2:02–4:04, satellite 2026): a paved strip at the level of the main
 * gate; west of it the garden with the pool falls in planted rows to the MRD loop road, crossed by a path that ends in
 * steps beside the block with the gold globe on top (a small garage towards the road); at its north end a long granite
 * stair climbs to a white portal.
 */
export const EAST_PLAZA = {
  strip: { x0: 103.3, x1: 114, zN: -158 },
  path: { z0: -155.2, z1: -152.4 },
  steps: { x0: 90.6, x1: 96.4, n: 20 },
  /** the garden's slope starts `low` m east of the kerb and reaches plaza level at `high` */
  slope: { low: 2.7, high: 10.9, zS: -137.2 },
  block: { sw: [90.3, -155.2] as V2, se: [97.3, -155.2] as V2, ne: [97.3, -164.4] as V2, nw: [95.2, -164.4] as V2, top: TERRAIN.h + 2 },
  pool: { x0: 92.5, x1: 99, z0: -146.7, z1: -139.6 },
  stair: { x0: 103.4, x1: 108.9, zFoot: -157.9, flights: [7, 7, 6, 6], riser: 0.1615, tread: 0.3, rest: 1.1, zEnd: -174.2 },
};
/** Outer face of the granite stair's side walls: the zone built at its raised height ends here (no face may lie within a centimetre of it). */
export const STAIR_SIDE = 0.536;
/** Kerbs and pavements where the footage shows no parked cars: the link road past the BE entrance, the bank corner. */
export const NO_CARS: V2[][] = [
  [[-50, -214], [54, -214], [54, -196], [5, -201.5], [5, -114], [-9, -114], [-12, -200], [-50, -198]], [[-76, -114], [-52, -114], [-52, -104.5], [-76, -103.4]],
  [[3, -113], [17, -113], [17, -102], [3, -102]],
];
/** Areas where the campus tree scatter must not put trees (the parking floor is walkable, so collision alone won't stop it). */
export const NO_TREE_ZONES: V2[][] = [
  // the parking with its lane and north entry strip; the yard behind it
  [pkAt(-1.2, -5), pkAt(PARKING.lane.u1 + 0.5, -5), pkAt(PARKING.lane.u1 + 0.5, PARKING.v2), pkAt(PARKING.w2 + 1, PARKING.v2), pkAt(PARKING.w2 + 1, PARKING.len + 9), pkAt(-3.5, PARKING.len + 9), pkAt(-3.5, 113)],
  // reflecting pool + its paved court and the retaining wall
  [[PARKING.retainingWall.x0, PARKING.retainingWall.z - 0.6], [PARKING.o[0], PARKING.retainingWall.z - 0.6], [PARKING.o[0], PARKING.pool.z1 + 1], [PARKING.retainingWall.x0, PARKING.pool.z1 + 1]],
];

// ---------------------------------------------------------------------------------------------
// B-Block ("BE block") frame (reference/BE_NOTES.md, src/world/bblock.ts). s runs south along the east facade line,
// d runs west into the block; (0, 0) is the entrance axis on the facade. The crest tower stands over the entrance.
// ---------------------------------------------------------------------------------------------
export const BE_FRAME = { origin: [-10.455, -159.5] as V2, s: [0.0625, 0.998] as V2, d: [-0.998, 0.0625] as V2 };
/** Plan point (x, z) at (s, d) in the BE frame. */
export function bePt(s: number, d: number): V2 {
  const f = BE_FRAME;
  return [f.origin[0] + f.s[0] * s + f.d[0] * d, f.origin[1] + f.s[1] * s + f.d[1] * d];
}
/**
 * Floor tops of BE's ground, first and second floor (the shell's 3.8 m storeys, so the rooms' windows stand behind the
 * shell's) and the underside of the solid block above them.
 */
export const BE_LEVELS = { G: 0.45, F1: 4.25, F2: 8.05, top: 11.55 };
/**
 * The outside of the BE block in its own frame (src/world/beShell.ts; reference/BE_NOTES.md §7: the 11th-floor plan
 * board, the satellite roof and a camera fit of three 2026 frames). The east face is mirrored about the entrance axis
 * (the owner: "symmetric about the middle"); `top` is also the floor of the 13th storey (beTop.ts). Outline: s0…s1 along the straight east face; the west
 * side steps from depth dN (north part, up to sm0) to dM (middle, up to sm1) to dS (south wing). Storeys are `fh` tall:
 * three in stone up to 3·fh, the balcony band at the 9th floor (band0…band1), roof slab `top`, parapet `par` with the
 * cornice from `corn0`. The entrance tower projects to d = d0 above the portico deck (y0) with a portal `slot` wide.
 */
export const BE_SHELL = {
  s0: -40, s1: 40, sm0: -9.8, sm1: 28.6, dN: 34.7, dM: 46.1, dS: 48.8,
  fh: 3.8, band0: 33.25, band1: 35.0, corn0: 45.1, top: 46.05, par: 47.6,
  tower: { s: 10.35, d0: -2.4, d1: 5.2, slot: 3.2, slotD: 3.6, y0: 12.7, head: 41.6, top: 54 },
  /** Portico deck over the link road: underside, edge thickness, its north and south sides (s) and its far edge (d). */
  deck: { y: 12.5, t: 0.4, sN: -10.5, sS: 10.7, dE: -15.1 },
  /** The entrance wall stands this far behind the facade line, between the tower's sides. */
  entryD: 1.3,
};
/** Inner face of the outer walls round BE's enterable floors, a little inside the panes of the shell: its west side (north part, middle, south wing) and the middle's north side. */
export const BE_IN = { s: 38.9, d0: 1.1, dN: BE_SHELL.dN - 0.75, dM: BE_SHELL.dM - 1.1, dS: BE_SHELL.dS - 0.75, sN: BE_SHELL.sm0 + 1.05, sS: 31.0 };
/** Plan of that space, from the entrance wall round by the north, west and south. */
export const BE_INNER: V2[] = [
  [-6.5, 1.6], [-11.2, 1.6], [-11.2, BE_IN.d0], [-BE_IN.s, BE_IN.d0], [-BE_IN.s, BE_IN.dN], [BE_IN.sN, BE_IN.dN], [BE_IN.sN, BE_IN.dM], [BE_IN.sS, BE_IN.dM], [BE_IN.sS, BE_IN.dS], [BE_IN.s, BE_IN.dS], [BE_IN.s, BE_IN.d0], [11.2, BE_IN.d0], [11.2, 1.6], [6.5, 1.6],
];

/**
 * The one lift of the BE block that still works (the middle one of the south bank, reference/TRUTH.md): it runs between the
 * ground floor and the 12th only (the owner: no lift goes to the 13th). The shaft (s0 … s1, d0 … d1, BE frame) stays free of
 * geometry at both stops, the wall at s0 has an opening (door, d range, `doorH` high) towards the lift lobby; cabin, leaves
 * and the ride are made by src/world/lift.ts.
 */
export const BE_LIFT = { s0: 6.3, s1: 9.2, d0: 4.75, d1: 7.65, door: [5.3, 7.1] as V2, doorH: 2.3, stops: [{ name: 'G', y: 0.45 }, { name: '12', y: BE_SHELL.top - BE_SHELL.fh }] };
/**
 * The 12th floor as far as one can walk it (src/world/beTwelve.ts): both lift landings round the open lobby, the gallery
 * along the void, the hall at the south-east stair; the plan is the one of the floors below (src/world/be/plan.ts).
 * Rectangles are [s0, s1, d0, d1]. `hall` and `high`: ceilings over the floor. The voids are open down to the 10th floor
 * (`low`); skylights (`shaft`, one in each glazed court of the 13th) bring daylight into them. `stair`: two lanes of a
 * dog-leg between s0 and s1, from the floor at d `at` to a half landing (`run` metres on, up to `end`) and back: the lane
 * towards −s goes up first, the other one arrives on the 13th floor. Down, it is open as far as the next half landing.
 * `shut`: the gallery's grille (s) and the south gallery's (d).
 */
export const BE_TWELVE = {
  y: BE_LIFT.stops[1].y, hall: 2.85, high: 3.5, eleven: BE_LIFT.stops[1].y - BE_SHELL.fh, low: BE_LIFT.stops[1].y - 2 * BE_SHELL.fh,
  lobby: [-6.1, 6.1, 1.6, 10.6], gap: 3.5, void: [-22.6, 22.4, 13.1, 21.05], ring: [-25.9, 25.9, 10.6, 24.05], stairHall: [25.9, 30.35, 6.9, 13.15],
  shaft: [9.7, 20.3, 15.4, 20.4],
  stair: { s0: 25.9, s1: 30.35, at: 6.9, end: 1.1, run: 4 },
  shut: { s: -6.3, d: 13.3 },
};
/**
 * The 13th floor (src/world/beTop.ts) after its own plan board, "SOL SAC", in the 2021 walk 5:08. All places are [s, d] in
 * the BE frame on the floor at `y` (bePt makes world x, z of them). One comes up to it by the stairs from the 12th floor
 * (`arrive`). Spawns: the dark ends in front of the locked stair heads (south-west, north-east, north-west, the one behind
 * the reading room), then the wash room and the study corner under the gallery; `below`: the half landing under the 12th
 * floor, on the stairs that are open. Loot: canteen store, till, cook's locker, crates of the SOL Stand. `who` hides behind
 * the canteen's counter. `view` is in world x, y, z: from the terrace between the gazebos over the plaza to the gate.
 */
export const BE_TOP = {
  y: BE_SHELL.top,
  arrive: [29.2, 7.6] as V2, below: [29.2, 2.0, BE_TWELVE.y - BE_SHELL.fh / 2] as [number, number, number],
  spawns: [[27.4, 34.6], [-27.4, 8.4], [-27.4, 24.8], [1.8, 39.2], [-6.4, 41.6], [-8.4, 0.2]] as V2[],
  loot: [[6.9, 44.6], [13.0, 41.8], [5.6, 39.2], [-21.4, 3.3]] as V2[],
  station: { at: [-4.4, 22.4] as V2, yaw: Math.PI / 2 + 0.0626 }, bench: { at: [4.4, 23.2] as V2, yaw: Math.PI / 2 + 0.0626 },
  who: [11, 44.3] as V2, whoYaw: 0.0626,
  view: { from: [bePt(17.6, 3.2)[0], BE_SHELL.top + 3.7, bePt(17.6, 3.2)[1]] as [number, number, number], to: [bePt(6, -90)[0], BE_SHELL.top - 24, bePt(6, -90)[1]] as [number, number, number] },
};

/**
 * Behind and beside BE's north-east corner (beNorth.ts; walk of March 2026, 5:35–5:55, checked against the west aerial with
 * its ground offset): the retaining wall [x, z, top] from west to east, where its paint starts and ends, the glazed stalls
 * along its foot, BE's footpath (width with the drain ledge), the white footway opposite, the drain ledge along the ramp.
 */
export const BE_NORTH = {
  wall: [[-37.5, -205.9, 2.0], [-17, -209.4, 4.7], [6, -211.7, 6.4], [21.4, -213.4, 6.5], [44, -202.0, 6.0], [70.4, -189.1, 5.0], [77.9, -195.2, 3.2]] as [number, number, number][], // the east end and its return: satellite 2025
  /** the ring road's side of the earth heaped behind it (inner face of the boundary wall) */
  bank: [[-42, -215.0], [-17, -217.2], [6, -219.9], [21.4, -220.2], [42.6, -213.1], [69.5, -198.6], [77.0, -194.9]] as [number, number][],
  lime: [-17, 5], stalls: [-15.5, 26.5],
  walk: { h: 0.2, east: 3.6, north: 2.35, ledge: 0.8 }, post: [-13.3, -201.25] as V2,
  footway: [[-1.2, -200.8], [-0.8, -197], [0.1, -190], [1.2, -184], [1.5, -181.2]] as V2[],
  drain: [[-1.0, -202.2], [22, -202.5]] as [V2, V2], barricade: [0.5, -203.4] as V2,
};

// ---------------------------------------------------------------------------------------------
// Buildings
// ---------------------------------------------------------------------------------------------
const GJ_H = 26.4; // 6 floors x 4.4 m
/**
 * G-Block (Dept. of Science and Humanities), src/world/gblock.ts: roof corners from the newest aerial tile corrected by the
 * offset of its low neighbours, within 2 m of OSM; three storeys, counted on the tile's south and east faces; bays from a joint fit of four 2021 frames (reference/G_NOTES.md).
 */
export const G_BLOCK = { nw: [-66.6, 31.6] as V2, ne: [-47.7, 30.8] as V2, se: [-45.89, 61.75] as V2, sw: [-64.79, 62.55] as V2, base: 0.65, fh: 3.6, floors: 3, top: 12.65 };
/** Plan point s metres south of G-Block's north-east corner along the east face, `out` metres in front of it. */
export function gbPt(s: number, out = 0): V2 { return [G_BLOCK.ne[0] + 0.0584 * s + 0.9983 * out, G_BLOCK.ne[1] + 0.9983 * s - 0.0584 * out]; }
/**
 * F-Block's outside (src/world/fblock.ts; reference/F_NOTES.md): plan and heights from a joint fit of four frames (2024 walk
 * 19:18 and 19:54, 2025 tour 15:34 and 15:35, 2026 walk 10:30; about 1 px) laid on the newest aerial tile. Corners
 * anticlockwise: NW, inside corner of the court, west end, SW, SE, the step in the east face, NE. `y0` is where the storey
 * lines start (0.48 m under the floors), `f0` the ground floor; `towerL` / `towerS` the terracotta towers' lengths along
 * the court; `lobby` the open bay under the landing (from, to, depth along the south wing). The podium stands 6.3 m in
 * front of the north tower, flush with it on the court side.
 */
export const F_BLOCK = {
  y0: 0.5, fh: 3.9, floors: 8, f0: 0.98, towerL: 16.3, towerS: 13.75, roof: 32.2, par: 33.4, lobby: [0.9, 8.08, 2.6] as [number, number, number],
  outline: [[105.36, 14.48], [113.15, 55.18], [78.44, 74.62], [84.9, 86.2], [129.9, 62.9], [124.7, 34.8], [122.1, 35.15], [118.25, 12.64]] as V2[],
  podium: [[115.65, 6.62], [104.17, 8.26], [105.36, 14.48], [116.85, 12.84]] as V2[],
};
/** Paved court in front of F-Block: the parapet over the lower yard (its south end turns along the ramp) and the pavers. */
export const F_COURT = {
  parapet: [[96.75, 22.2], [99.6, 47.4], [98.7, 49.9], [96.4, 51.6], [92.6, 53.4]] as V2[],
  /** the wall goes on beside the ramp and ends in a curve (2026 walk 10:30) */
  ramp: [[88.4, 54.3], [84, 54.6], [80.6, 55.3], [78, 56.7], [76.4, 58.6]] as V2[],
  /** 6 m of poured concrete along the wings (2026 walk 10:16–10:24), small pavers between it and the parapet (2024 walk 19:18) */
  slab: [[98.68, 11.5], [104.8, 11.5], [105.36, 14.48], [113.15, 55.18], [90.6, 67.9], [88.58, 62.01], [106.44, 52.01]] as V2[],
  paving: [[96.75, 11.5], [98.68, 11.5], [106.44, 52.01], [88.58, 62.01], [88.4, 61.5], [92.6, 53.4], [96.4, 51.6], [98.7, 49.9], [99.6, 47.4], [96.75, 22.2]] as V2[],
};
/** Point s metres along F-Block's south wing from the court's inside corner, `out` metres into the court. */
export function fbPt(s: number, out = 0): V2 { const [a, b] = [F_BLOCK.outline[1], F_BLOCK.outline[2]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l; return [a[0] + x * s - z * out, a[1] + z * s + x * out]; }

/** Points on the hostel's circle: `n` steps from a0 to a1 (degrees east of north) at radius r. */
export function hostelArc(r: number, a0: number, a1: number, n: number): V2[] {
  return Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + (n ? ((a1 - a0) * i) / n : 0)) * Math.PI) / 180; return [36.7 + Math.sin(a) * r, 85.5 - Math.cos(a) * r] as V2; });
}
/**
 * PES Boys Hostel (white complex), fitted to two frames of the 2026 tour (see hostel.ts): north bar, quarter-round corner
 * with galleries, east bar, the mess on the quarter circle in front. Levels: ground floor 5.15 m, then 3.085 m each.
 */
export const HOSTEL = {
  c: [36.7, 85.5] as V2, wallR: 25.2, eaveR: 28.9, plinthR: 31, fh: 3.085, f1: 5.15, top: 17.5, par: 18.3,
  north: [[35.94, 51.56], [26.94, 51.86], [27.8, 77.8]] as V2[], overhang: [[35.86, 48.95], [26.87, 49.25]] as V2[],
  east: [[74.36, 84.84], [74.68, 94.4], [48.6, 95.25]] as V2[],
  j1: [36.6, 71.2] as V2, j2: [52.35, 85.57] as V2,
  drum: Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = (t * Math.PI) / 2, r = 14.3 + 5.85 * t - 4.5 * t * t; return (i === 0 ? [36.6, 71.2] : i === 12 ? [52.35, 85.57] : [36.7 + Math.sin(a) * r, 85.5 - Math.cos(a) * r]) as V2; }),
  recess: [[52.35, 85.57], [46.45, 85.77], [36.71, 74.6], [36.6, 71.2]] as V2[],
  tower: [38.8, 86.3] as V2, towerR: 6,
  wingN: [[35.94, 51.56], [39.24, 51.45], [39.5, 60.45], [36.3, 60.4]] as V2[], wingE: [[62.0, 85.1], [62.2, 79.9], [69.6, 79.9], [69.7, 84.98]] as V2[],
};

/**
 * Plans of the south blocks (src/world/southBlocks.ts). IT block and food court: OSM outlines; NB / NBX and the cream block:
 * satellite with the roofs' lean taken out (0.35 m west and 0.33 m north per metre of height). The IT block's north front stands
 * 3 m south of the OSM outline and the food court's east wall 3.3 m east of it, both after the satellite and the March 2024 walk.
 */
export const SOUTH = {
  it: {
    fh: 3.3,
    poly: [[-39.0, 68.9], [-38.3, 68.9], [-38.0, 82.0], [-9.5, 81.4], [-9.6, 76.5], [-4.2, 76.4], [-4.2, 79.4], [2.4, 79.3], [2.4, 76.25], [13.6, 76.0], [13.3, 64.0], [14.9, 63.9], [14.8, 61.3], [6.4, 61.5], [6.4, 59.6], [3.0, 59.7], [3.0, 61.6], [-18.4, 62.0], [-18.3, 64.6], [-19.6, 64.7], [-19.7, 62.0], [-23.1, 62.1], [-23.1, 63.7], [-27.5, 63.8], [-27.5, 62.2], [-31.2, 62.3], [-31.1, 65.4], [-32.5, 65.4], [-32.5, 64.6], [-39.1, 64.7]] as V2[],
    courts: [[[-28.6, 66.6], [-11.6, 66.2], [-11.5, 72.2], [-28.5, 72.6]], [[-9.0, 66.1], [8.2, 65.7], [8.3, 71.7], [-8.9, 72.1]]] as V2[][],
  },
  cream: {
    fh: 3.25, floors: 4,
    poly: [[-2.1, 90.7], [14.7, 90.2], [14.6, 85.8], [27.5, 85.4], [28.5, 104.2], [40.4, 103.8], [40.8, 119.3], [-3.6, 120], [-4, 104.9], [-1.7, 104.8]] as V2[],
    low: [[[[20.2, 78.6], [27, 78.4], [27.4, 85.3], [20.4, 85.5]], 3.6], [[[31.4, 98.2], [40.2, 98], [40.4, 103.7], [31.6, 104]], 3.8]] as [V2[], number][],
    /** entrance room of the second mess under its tiled awning, and the pump house at the block's west corner (hostelGarden.ts) */
    mess: [[8.6, 86.1], [14.65, 85.9], [14.8, 90.1], [8.7, 90.4]] as V2[], pump: [[-4.9, 91.4], [-2.0, 91.4], [-2.0, 94.2], [-4.9, 94.2]] as V2[],
  },
  nb: { fh: 3.25, floors: 8, poly: [[-26.5, 86], [-16.5, 86], [-16.5, 122.5], [23.6, 122.5], [23.6, 133], [-26.5, 133]] as V2[] },
  food: { // SE, NE, NW, SW
    main: [[-11.45, 52.3], [-13.04, 28.2], [-24.33, 28.9], [-23.0, 53.0]] as V2[],
    low: [[-23.0, 53.0], [-24.33, 28.9], [-29.23, 29.2], [-27.9, 53.3]] as V2[],
    /** blank one-storey room that stands out at the south corner */
    annexe: [[-10.16, 50.9], [-9.94, 54.3], [-15.0, 54.65], [-15.15, 52.4], [-11.46, 52.2], [-11.55, 51.0]] as V2[],
    shed: [-33.2, 32, -30, 40] as [number, number, number, number],
  },
  /** the Pie R Cube: see PIE below */
  store: [[4.55, 50.0], [14.2, 49.53], [14.36, 53.05], [4.72, 53.53]] as V2[],
  tech: {
    fh: 3.6, /** a half basement carries four storeys: height of the first floor's storey line, roofs */ dy: 1.25, top: 16.5, topN: 13.0,
    /** the front stands 17.5 m from G-Block (camera fit of the 2021 walk, satellite); a covered notch court lies between it and the seating hall */
    main: [[-36, -24], [-27, -24], [-27, -26], [-8, -26], [-8, 12.5], [-30, 12.5], [-30, 4.5], [-36, 4.5]] as V2[],
    north: [[-33, -38], [-8, -38], [-8, -26], [-27, -26], [-27, -30], [-33, -30]] as V2[],
    sheet: [-25.5, -25.6, -8.4, -9] as [number, number, number, number],
    /** railed path along the front: from between the stair's west columns it rises on a stone kerb to the notch court (x0, x1, z kerb face, height) */
    path: [-17.1, -32.4, 15.4, 0.5] as [number, number, number, number], bed: [-23.6, 18.5, 1.95, 1.5] as [number, number, number, number], blocks: [-9.9, 17.6] as V2,
    trees: [['rain', -23.6, 18.5, 1.35], ['rain', -58.5, -13.5, 0.8], ['neem', -47.5, -13.4, 0.8], ['rain', -37.6, 32.5, 0.72], ['neem', -36.6, 41.5, 0.75]] as [TreeKind, number, number, number][], /** steel stair: x of the two west columns and the east one, z of the front columns */ stair: [-17.2, -15.5, -10.4, 15.5] as [number, number, number, number],
  },
  /**
   * "Seating Area in front of G-Block": open hall under a hipped steel roof with a louvred lantern, red chairs in rows.
   * Plan in its own frame (u east, v north from the outer south-west corner), measured with a joint camera fit of the 2021
   * walk (cWKYL 8:32–8:41); it still stands in March 2024 (ZyeL 20:59).
   */
  hall: { o: [-55.76, 15.86] as V2, th: -0.0293, w: 20.45, d: 22.3, eave: 3.62, lantern: [8.0, 7.05, 14.85, 14.1, 4.45, 6.15] as [number, number, number, number, number, number] },
  yard: {
    shed: [[74.42, 85.2], [77.9, 85.1], [78.2, 94.1], [74.7, 94.2]] as V2[], shedPosts: [[77.75, 85.3], [77.85, 88.2], [77.95, 91.1], [78.05, 93.95]] as V2[],
    kerbs: [[[43.8, 55.7], [46, 48.7], 8], [[24.6, 47.6], [33.5, 46.8], 9]] as [V2, V2, number][],
    terraWall: [[14.9, 61.2], [14.9, 57.9], [20.6, 57.7]] as V2[],
    gate: [[[20.75, 57.7], [-0.35, 0.94], 3], [[26.9, 57.4], [-1, 0.04], 3]] as [V2, V2, number][],
    gen: [11.9, 54.45, 0] as [number, number, number],
    beds: [[9.6, 59.3, 1.5, 1.2], [17.6, 72.5, 1.5, 6]] as [number, number, number, number][],
    trees: [['ficus', 9.6, 59.3, 0.5], ['palm', 14.9, 55.2, 0.85], ['palm', 17.4, 68, 0.9], ['palm', 17.8, 76, 0.75], ['neem', -2.6, 84.0, 0.6], ['palm', 6.4, 78.4, 0.95], ['palm', 11.2, 78.0, 0.85], ['palm', -1.6, 80.3, 0.8], ['palm', 9.6, 83.6, 0.8], ['palm', 5.2, 88.6, 0.7], ['palm', -17.6, 82.9, 1.0], ['palm', -15.0, 82.9, 0.9], ['palm', -11.4, 83.2, 0.95], ['ficus', 82.2, 88.2, 1.2], ['rain', 61.5, 102.4, 0.72], ['neem', -34, 88, 0.8], ['rain', -35.6, 97, 0.85], ['rain', -36, 46, 0.8], ['neem', -36.4, 38, 0.75], ['neem', -33.6, 54.5, 0.7], ['neem', -23, 57, 0.6], ['rain', -12.2, 57.6, 0.62], ['rain', -63.6, 70.5, 0.72], ['neem', -60.4, 78.6, 0.8], ['rain', -61.4, 85.2, 0.6], ['neem', -66.2, 65.4, 0.7], ['rain', 34, 126, 0.9], ['neem', -40, 97, 0.8], ['copperpod', -47.5, 96.5, 0.8], ['rain', -37.5, 104.6, 0.7], ['neem', 53, 111, 0.8], ['copperpod', 47.5, 117, 0.8], ['neem', 38.6, 125.2, 0.75]] as [TreeKind, number, number, number][],
/** treatment tanks behind G-Block (satellite 2025): six open cells; the first holds green water */
    tanks: [[[[-56.5, 64.6], [-51.6, 64.5], [-51.5, 68.3], [-56.4, 68.4]], 3.0], [[[-51.4, 64.5], [-44.6, 64.3], [-44.5, 68.1], [-51.3, 68.3]], 3.0], [[[-56.4, 68.6], [-51.5, 68.5], [-51.3, 77.6], [-56.2, 77.8]], 2.7], [[[-51.3, 68.5], [-44.5, 68.3], [-44.4, 71.9], [-51.2, 72.1]], 3.0], [[[-51.2, 72.3], [-44.4, 72.1], [-44.3, 75.5], [-51.1, 75.7]], 3.0], [[[-51.1, 75.9], [-44.3, 75.7], [-44.1, 81.8], [-51.0, 82.0]], 3.0]] as [V2[], number][],
    gratings: [[[-6, 58.9], [2.6, 58.7]], [[-41.8, 62], [-39.6, 62]]] as [V2, V2][],
  },
};
/**
 * Prof. MRD Block, heights (m) of the finished building: a camera fit of the March 2026 tour (190 s and 193 s, against the
 * steps' 0.15 m risers) puts the deck between the towers 11.2–11.6 m over the forecourt (1.8 m); the wings behind it stay
 * hidden from the foot of the steps, so they are no higher than ≈18 m; the auditorium leans further on both satellites.
 */
export const MRD_TOP = { front: 13.4, main: 17.6, aud: 18.4 };
/** Auditorium outline (OSM). */
const MRD_AUD: V2[] = [[2.0, -179.8], [9.2, -182.4], [21.2, -187.0], [25.8, -185.8], [30.2, -187.9], [31.1, -183.2], [33.0, -172.0], [28.0, -158.0], [15.0, -154.0], [9.2, -156.9], [2.8, -168.5]];
/** Fire exit of the auditorium, at the height of its floor, with steps down to the yard: a double door in the middle of edge `wall` of its outline (north-east; assumed, no source shows this wall). */
export const MRD_EXIT = { wall: 4, half: 1.2, h: 2.5 };
/**
 * The auditorium (plan frame mrdAt): floor level with the atrium, stage front and LED wall (t), ceiling, trusses, roof collision,
 * proscenium opening and stage steps (s ranges), the doors from the atrium's side (s range, the same on every floor).
 */
export const MRD_HALL = { stage: 1.0, stageT: 59, ledT: 64.2, ceil: 14.7, truss: 13.1, roofTop: MRD_TOP.aud, wall: 0.3, opening: [-18.6, 4.5] as V2, steps: [[-18.3, -14.4], [0.9, 4.2]] as V2[], door: [-6.6, -4.2] as V2 };
/** Terrace over the entrance: front corners on the façade line (north, south), then the back ones at t = 2.1. */
export const MRD_DECK: V2[] = [mrdAt(13.145, 0), mrdAt(-13.145, 0), [57.59, -139.54], [71.66, -162.81]];
/** Entrance towers: the inner face splays from beside the doors to the prow. Prows from the satellite tile of 2026, the inner corner from a camera solved on the stair risers (gjbx_cFQAKKwyeWY 3:10). */
export const MRD_FRONT = { recess: 7.15, steps: 9.6, portal: 6.85 };
/** The atrium's footprint, its void (see MRD_LV) and the two stairs beside the lift cores, mirrored about s = 0 (plan frame mrdAt; fitted to the 2025 tour, reference/MRD_NOTES.md §5). */
const MRD_ATRIUM = { s0: -16, s1: 10.3, t0: 15.3, t1: 33.5 }, MRD_VOID = { c: [0, 23.9] as [number, number], r: 6.4, half: 3.1, ring: 8.4 };
/** In s: foot and end of the flights, outer wall of the landings (north, south), front and back of the lift core; in t: the open well, first flight, lift core, second flight. */
export const MRD_STAIR = { foot: 7.0, end: 10.25, outN: 11.95, outS: 12.05, core: 8.15, coreEnd: 9.65, t0: 11.6, a0: 12.05, a1: 14.2, b0: 15.75, b1: 17.9 };
export const MRD_NE: V2[] = [mrdAt(MRD_FRONT.recess, 0), mrdAt(14.3, -8), [80.8, -163.9], [79.4, -167.0], [74.4, -180.3], [62.8, -176.0], [59.3, -169.6], mrdAt(13.145, 0)];
export const MRD_SE: V2[] = [mrdAt(-13.145, 0), [43.6, -141.0], [40.9, -137.6], [45.0, -126.0], [66.4, -131.7], [67.0, -135.9], mrdAt(-MRD_FRONT.recess, 0)];

/** Plan point of the seating hall's own frame (SOUTH.hall). */
export function hallAt(u: number, v: number): V2 { const { o, th } = SOUTH.hall, c = Math.cos(th), s = Math.sin(th); return [o[0] + u * c + v * s, o[1] + u * s - v * c]; }
export function hallPoly(u0: number, v0: number, u1: number, v1: number): V2[] { return [hallAt(u0, v0), hallAt(u1, v0), hallAt(u1, v1), hallAt(u0, v1)]; }

/**
 * GJB's south block (gjb/southhall.ts): the tall halls between the Quad and the hostel yard. Camera fits of the March 2024
 * walk plus the aerial's roof lean (reference/GJB_NOTES.md §14). `foot`: walls at the ground; `face`: line of the south wall
 * and of the windowless box that hangs over the recess east of `split`; `soffit` underside of that box, `box` its roof.
 */
export const GJB_SOUTH = {
  foot: [[19, -10], [72, -10], [72, 22.2], [75, 22.2], [75, 39.2], [48.7, 39.2], [48.7, 42.32], [20.4, 43.1], [18.5, 16]] as V2[],
  face: [[20.4, 43.1], [75, 41.6]] as [V2, V2], split: 48.7, recess: 39.2, back: 36.5,
  sill: 3.3, storey: 3.7, soffit: 9.0, box: 29.5, roof: 37.4, north: -12.6, x1: 75,
};

/**
 * The PESU Opera House in that block (gjb/opera.ts; sizes: joint fit of six frames of the seat maker's film, reference/GJB_PLAN.md):
 * own frame, s to the audience's right (east), t from the front edge of the stage towards the back rows (south), h above the
 * front stalls, whose floor is the Quad's. The stage stands towards the Quad and the rows rise towards the hostel (the owner,
 * 2027-01-01). Behind the stage runs the corridor both doors open on; side corridors lead past the stage to the cross aisle.
 */
export const GJB_OPERA = {
  cx: 42.5, edge: 8.4, turn: 1 as 1 | -1, floor: L1, /** half width of the hall; thickness of its side walls */ half: 15.9, wall: 0.3,
  /** outer face of the rooms beside the stage and of the ring's east side; of its west side, where the block grows narrower */ side: 23.2, west: 22.3,
  /** solid above the hall */ lid: 19.7, /** the corridor behind the stage: outer face of the porch's back wall, back of the stage */ entry: -18.4, stage: -13.72,
  /** outer face of the wall behind the back rows' foyer */ rear: 27.6,
  /** doors from the foyers: [t0, t1] per storey */ door: [[11.05, 13.25], [11.05, 13.25], [15.8, 17.95]] as [number, number][],
  /** floors of the stalls' cross aisle, of both balconies' walkways */ level: [0.85, 6.15, 13.0],
  /** lamps without a panel of their own [s, t, h, strength]: stage floods, house lamps, under both balconies, beside the strips */
  lamps: [
    [-8, -6, 9.6, 2.4], [0, -5, 9.6, 2.6], [8, -6, 9.6, 2.4], [-5, -10.5, 9, 1.9], [5, -10.5, 9, 1.9], [-8, 1, 14.5, 1.2], [8, 1, 14.5, 1.2],
    [-9, 4, 15.0, 0.8], [0, 4, 15.0, 0.8], [9, 4, 15.0, 0.8], [-9, 11, 15.8, 0.8], [0, 11, 15.8, 0.8], [9, 11, 15.8, 0.8], [-9, 20, 15.8, 0.5], [0, 20, 15.8, 0.5], [9, 20, 15.8, 0.5], [-9, 26.5, 17.0, 0.35], [9, 26.5, 17.0, 0.35],
    [-10.5, 18.3, 4.7, 0.7], [0, 18.3, 4.7, 0.7], [10.5, 18.3, 4.7, 0.7], [-10.5, 22.2, 11.3, 0.7], [0, 21.8, 11.3, 0.7], [10.5, 22.2, 11.3, 0.7],
    [-15, 5.2, 9, 0.8], [15, 5.2, 9, 0.8], [-15, 10.4, 4, 0.6], [15, 10.4, 4, 0.6], [-15, 15.4, 4, 0.6], [15, 15.4, 4, 0.6],
  ] as [number, number, number, number][],
};
export function operaAt(s: number, t: number): V2 { return [GJB_OPERA.cx + s, GJB_OPERA.edge + t]; }
/**
 * The two lobbies beside the Opera House (gjb/operaLobby.ts), in the world; the owner, 2027-01-01: no door towards the Quad, one goes
 * in from lobbies at its sides, which lie outside the edge that faces the Quad. East: film (tour 14:33-14:46), from the hall in the
 * Quad's south-east corner a lobby runs south along the house; west: mirrored, on the inner court. `doors`: z ranges of the double
 * doors in the house's side wall: to the corridor behind the stage, to the cross aisle, (east) to the foyer behind the back rows.
 */
export const GJB_OPERA_LOBBY = {
  h: 3.4, head: 2.72,
  /** way in from the colonnade (z) and out to the terrace of the east stair; the hall behind it */ way: [-19.6, -11.3] as V2, terrace: [-18.2, -15.7] as V2, hall: [-20, -10] as V2,
  east: { x0: 66, x1: 72, z0: -11.3, z1: 31.4, doors: [[-9.2, -6.8], [20, 22.4], [27.4, 29.8]] as V2[] },
  west: { x0: 12.6, x1: 18.4, z0: -14.7, z1: 16, doors: [[-9.2, -6.8], [2.6, 5]] as V2[], way: [14.1, 17.1] as V2, court: [4, 6.4] as V2 },
  /** the glazed waiting room behind the hall [x0, z0, x1, z1] */ wait: [80.8, -10, 86.6, -3.6] as const,
};

/**
 * "Audi 1A", one of the small halls on GJB's ground floor under the Opera House (gjb/audi.ts; sizes from the seat maker's film 3:09–4:47):
 * frame as in the Opera House but turned round (stage towards the hostel yard), heights above the road. In front of its back wall the lobby the small halls share; along its west
 * side a service corridor from there to the shutter in the south yard.
 */
export const GJB_AUDI = {
  cx: 33.2, edge: 21.6, turn: -1 as 1 | -1, floor: 0, /** half width */ half: 8.5, wall: 0.4, /** back wall, back of the stage */ back: 28.1, stage: -6.2, /** underside of the ceiling */ ceil: 5.4,
  seats: 6.44, front: { t: 3.3, n: 13, d: 0.92, rise: 0.075 }, rear: { t: 17.45, n: 9, d: 0.95, rise: 0.19 }, /** cross aisle, upper walkway */ mid: 0.975, up: 2.685,
  /** rooms in the world: [x0, z0, x1, z1] */ lobby: [19.7, -17, 58.3, -6.9] as const, link: [21.8, -25.6, 24.2, -17] as const, spine: [20.9, -6.9, 24.3, 42.6] as const,
  /** the shutter in the yard's wall */ shutter: [21.7, 24.3] as const, /** landing in front of the upper doors and the steps up to it */ landing: [24.7, -9.4, 44.6, -6.9] as const, steps: [28.9, -14.4, 37.5, -9.4] as const,
  /** stair down from the Opera House's foyer: z range, x of its foot and its head, from where on the foyer's floor is open */ stair: { z: [-9.6, -7.1] as const, foot: 47.6, head: 58.1, open: 53.0 },
  /** doors: side door by the stage [t0, t1]; upper doors |s| */ side: [1.3, 3.4] as const, upper: [6.48, 8.5] as const,
  lamps: [
[-3.5, -3, 4.2, 1.9], [3.5, -3, 4.2, 1.9], [0, -0.4, 4.6, 1.3], [-5, 5, 4.9, 0.95], [5, 5, 4.9, 0.95], [0, 10.2, 4.9, 1.05], [-5.5, 15.2, 4.9, 0.95], [5.5, 15.2, 4.9, 0.95], [0, 20.2, 4.9, 1.05], [-5, 25.6, 4.9, 0.85], [5, 25.6, 4.9, 0.85],
  ] as [number, number, number, number][],
};
export const BUILDINGS: BuildingDef[] = [
  // --- Golden Jubilee Block complex (GJBC) ---
  // the tall white library block, from the back road to the plaza's west end: outside and collision in gjb/library.ts
  { id: 'gjb_library', name: 'GJBC Central Library', style: 'library', floors: 12, floorH: GJB_LIB.storey, top: GJB_LIB.roof, custom: true, collide: false, roof: { parapet: 0 }, poly: GJB_LIB.outline },
  // the lower wing between it and the Quad
  // (the strip behind the Quad's west colonnade: L1 wall, rooms and collision in gjb/colonnades.ts and gjb/examhalls.ts)
  { id: 'gjb_west', name: 'GJBC West Wing', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: GJ_H, soffit: 'grey', poly: [[13, -95], [16, -95], [16, -24], [-8, -24], [-8, -40.5], [13, -40.5]] },
  { id: 'gjb_west_low', name: 'GJBC West Wing (lower floors)', style: 'gjbcQuad', floors: 3, floorH: ARC / 3, top: ARC, roof: { parapet: 0 }, poly: [[-8, -40.5], [16, -40.5], [16, -24], [-8, -24]] },
  // the upper floors over the Quad colonnades stand back GJB_GALLERY m behind the column line: the colonnade carries an
  // open gallery with a dark railing on top (gjbc.ts quad(); tour frames key_1150, uxqjCJBCP_g 11:33)
  { id: 'gjb_west_arc', name: 'GJBC Quad West Arcade (upper floors over the L1 colonnade)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: GJ_H, soffit: 'red', poly: [[16, -95], [20 - GJB_GALLERY, -95], [20 - GJB_GALLERY, -15], [16, -15]] },
  { id: 'gjb_west_s', name: 'GJBC West Wing (over the L1 inner court)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: GJ_H, soffit: 'red', poly: [[-8, -24], [16, -24], [16, -15], [-8, -15]] },
  { id: 'gjb_plaza_roof', name: 'GJBC Covered Plaza (upper floors)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: COVERED_PLAZA.roofY, top: GJ_H, soffit: 'wood', poly: [[20, -104.3], [38, -106.7], [55, -109.4], [55, -95], [20, -95]] },
  // (the north-east porch over the drive-through — L1 deck, roof and porte-cochère — is custom geometry in gjbc.ts)
  // east wing: solid cores behind the glass of the east colonnade; colonnade, porch, stair and every volume above
  // GJB_EAST.beam1 are hand-built (gjb/eastface.ts, eastupper.ts), the Quad side keeps the strips over its colonnade
  // collision is registered by gjb/eastblock.ts (solid except the L2 classrooms carved out of its south end)
  { id: 'gjb_e1', name: 'GJBC East Wing (north)', style: 'gjbc', floors: 6, floorH: 4.4, base: GJB_L2 - 0.35, top: GJB_EAST.beam1, collide: false, plain: [1], shell: { skip: [0, 2] }, poly: [[59, GJB_HALL.back], [E(GJB_HALL.back) - 2.5, GJB_HALL.back], [E(-84) - 2.5, -84], [59, -84]], roof: { parapet: 0 } },
  { id: 'gjb_e1_arc', name: 'GJBC Quad East Arcade (north)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: 25.4, soffit: 'red', poly: [[55, FS(55)], [59, FS(59)], [59, -84], [55 + GJB_GALLERY, -84], [55 + GJB_GALLERY, -95], [55, -95]] },
  // over the east entrance block: the office lounge (gjb/nelobby.ts), the red cafe on L1 and the L2 floor (gjb/eastblock.ts)
  // are hand-built below ARC, and the Quad's east colonnade runs on through under it
  { id: 'gjb_breezeway', name: 'GJBC Quad East Arcade (over the lobby block)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: 25.4, soffit: 'red', poly: [[55 + GJB_GALLERY, -84], [59, -84], [59, -76], [55 + GJB_GALLERY, -76]] },
  { id: 'gjb_east_top', name: 'GJBC East Entrance Block (roof of L2)', style: 'gjbc', floors: 1, base: ARC, top: GJB_EAST.beam1, soffit: 'grey', custom: true, roof: { parapet: 0 }, poly: [[59, -84], [E(-84) - 2.5, -84], [E(-76) - 2.5, -76], [59, -76]] },
  // (these two are hollow on L1: the Assessment Centre; walls, roof and collision in gjb/assessment.ts)
  { id: 'gjb_e2', name: 'GJBC East Wing (middle)', style: 'gjbc', floors: 6, floorH: 4.4, top: GJB_EAST.beam1, custom: true, collide: false, roof: { parapet: 0 }, poly: [[59, -76], [E(-76) - 2.5, -76], [E(-60) - 2.5, -60], [59, -60]] },
  { id: 'gjb_e3', name: 'GJBC East Wing (south)', style: 'gjbc', floors: 6, floorH: 4.4, top: GJB_EAST.beam1, custom: true, collide: false, roof: { parapet: 0 }, poly: [[59, -60], [E(-60) - 2.5, -60], [E(-10) - 2.5, -10], [59, -10]] },
  { id: 'gjb_e_arc_n', name: 'GJBC Quad East Arcade (middle)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: 25.4, soffit: 'red', poly: [[55 + GJB_GALLERY, -76], [59, -76], [59, -62.4], [55 + GJB_GALLERY, -62.4]] },
  { id: 'gjb_e_arc', name: 'GJBC Quad East Arcade (south)', style: 'gjbcQuad', floors: 6, floorH: 4.4, base: ARC, top: 27.8, soffit: 'red', poly: [[55 + GJB_GALLERY, -62.4], [59, -62.4], [59, -15], [55 + GJB_GALLERY, -15]] },
  // (the porch at the Quad's south end, in front of the Opera House: gjb/operaFront.ts)
  { id: 'gjb_quad_s', name: 'GJBC Quad South Porch', style: 'gjbcCurtain', floors: 2, floorH: 4.5, top: L1 + 9, custom: true, collide: false, roof: { parapet: 0 }, poly: [[20, -15], [59, -15], [59, -10], [20, -10]] },
  {
    id: 'gjb_south', name: 'GJBC South Block (halls under the skylights)', style: 'gjbc', floors: 8, floorH: 4.4,
    custom: true, collide: false, top: GJB_SOUTH.roof, roof: { parapet: 0 }, poly: GJB_SOUTH.foot, // (hollow: collision in gjb/opera.ts)
  },
  // the enterable G-floor cafeteria (gjb/interiors.ts, GJB_INTERIORS.cafe) sits under these two (base = its ceiling)
  { id: 'gjb_cafe_top', name: 'GJBC East Wing (over the cafeteria)', style: 'gjbc', floors: 4, floorH: 4.0, base: 4.5, top: GJB_EAST.beam1, soffit: 'grey', plain: [1], skip: [0], collide: false, roof: { parapet: 0 }, poly: [[72, -10], [E(-10) + 0.35, -10], [E(22) + 0.35, 22], [72, 22]] },
  // tech park / computing lab: five floors round a sheet-roofed atrium, a lower ochre terrace to the north with a notch
  // court beside it (both satellites, de-leaned; March 2024 walk ZyeL 20:53); walls in southBlocks.ts techPark()
  { id: 'gjb_techpark', name: 'GJBC Tech Park', style: 'tech', floors: 5, floorH: SOUTH.tech.fh, top: SOUTH.tech.top, custom: true, roof: { parapet: 0.9 }, poly: SOUTH.tech.main },
  { id: 'gjb_techpark_n', name: 'GJBC Tech Park (north terrace)', style: 'tech', floors: 4, floorH: SOUTH.tech.fh, top: SOUTH.tech.topN, custom: true, roof: { parapet: 0.9 }, poly: SOUTH.tech.north },
  // open seating hall west of it: walls, tables and roof in seatingHall.ts; this entry is its roof (collision, plan)
  { id: 'g_hall', name: 'Seating hall', style: 'service', floors: 1, base: 3.4, top: 3.7, custom: true, roof: { parapet: 0 }, poly: hallPoly(-0.5, -0.55, SOUTH.hall.w, SOUTH.hall.d + 0.4) },
  { id: 'g_hall_porch', name: 'Seating hall (porch)', style: 'service', floors: 1, base: 3.45, top: 3.75, custom: true, roof: { parapet: 0 }, poly: [[-35.7, 15.9], [-30, 15.7], [-30, 4.5], [-35.9, 4.5]] },
  // --- North of PES University Rd ---
  // Prof. MRD Block (Dr. M.R. Doreswamy Silver Jubilee Complex, OSM way 199316438), split into its wings. State of March
  // 2026 (tour cFQAKKwyeWY 2:55–3:20, 5:55–6:20): white render all round, two low towers with splayed inner faces either
  // side of the entrance, a railed terrace deck between them. Heights: MRD_TOP. All walls are drawn in mrdShell.ts from
  // these outlines, so the wings here only carry collision, roofs and the plan.
  // id 'mrd' is kept on the NW auditorium hall (Props looks it up): an enterable hall (mrdHall.ts)
  // whose walls, ceiling and collision are hand-built.
  { id: 'mrd', name: 'Prof. MRD Block — auditorium', style: 'mrd', floors: 4, floorH: 4.5, custom: true, collide: false, roof: { parapet: 0.3 }, poly: MRD_AUD },
  // The entrance block and the central wings are hollowed out for the enterable interior (src/world/mrdInterior.ts,
  // plan in the local frame of mrdAt(): lobby behind the east glazing, the atrium under the square skylight, the window
  // hall towards the Open Air Theatre). mrd_fan keeps the outer wings full height (C-shape round the atrium);
  // the atrium's 3rd floor are the four mrd_up_* pieces around the gallery ring (base = 3rd-floor slab underside).
  // (split by the passage from the atrium into the auditorium: local s −6.6…−4.2 from the atrium's west wall)
  { id: 'mrd_fan', name: 'Prof. MRD Block — central wings', style: 'mrd', floors: 4, floorH: 4, top: MRD_TOP.main, custom: true, roof: { parapet: 0.6 },
    poly: [[31.1, -183.2], [34.8, -180.9], [59.3, -169.6], mrdAt(12.512, 15.3), mrdAt(11.95, 15.3), mrdAt(11.95, 18.1), mrdAt(10.3, 18.1), mrdAt(10.3, 33.5), mrdAt(-4.2, 33.5), mrdAt(-4.2, 38.895), [33.0, -172.0]] },
  { id: 'mrd_fan_w', name: 'Prof. MRD Block — central wings (OAT side)', style: 'mrd', floors: 4, floorH: 4, top: MRD_TOP.main, custom: true, roof: { parapet: 0.6 },
    poly: [mrdAt(-6.6, 33.5), mrdAt(-16, 33.5), mrdAt(-16, 22), mrdAt(-20.95, 22), [15.0, -154.0], [28.0, -158.0], mrdAt(-6.6, 38.407)] },
  { id: 'mrd_fan_pass', name: 'Prof. MRD Block — over the auditorium passages', style: 'mrd', floors: 1, floorH: 3.75, base: 13.85, top: MRD_TOP.main, soffit: 'grey', roof: { parapet: 0 }, plain: [0, 1, 2, 3], poly: [mrdAt(-6.6, 33.5), mrdAt(-4.2, 33.5), mrdAt(-4.2, 38.895), mrdAt(-6.6, 38.407)] },
  { id: 'mrd_fan_s', name: 'Prof. MRD Block — over the window bay of the atrium', style: 'mrd', floors: 2, floorH: 4, base: 9.85, top: MRD_TOP.main, custom: true, roof: { parapet: 0.6 }, poly: [mrdAt(-20.176, 15.3), mrdAt(-16, 15.3), mrdAt(-16, 19), mrdAt(-20.602, 19)] },
  ...mrdUpperPieces(),
  // over the Central Library (1st floor), then the strip with the two stairs, open up to the 2nd floor's ceiling
  { id: 'mrd_east', name: 'Prof. MRD Block — east entrance block (Silver Jubilee Complex)', style: 'mrd', floors: 2, floorH: 4.0, base: 9.85, top: MRD_TOP.main, custom: true, roof: { parapet: 0.6 },
    poly: [mrdAt(12.665, MRD_STAIR.t0), MRD_DECK[3], MRD_DECK[2], mrdAt(-18.603, MRD_STAIR.t0)] },
  { id: 'mrd_east_st', name: 'Prof. MRD Block — over the stairs', style: 'mrd', floors: 1, floorH: 3.75, base: 13.85, top: MRD_TOP.main, custom: true, roof: { parapet: 0.6 },
    poly: [mrdAt(12.512, 15.3), mrdAt(12.665, MRD_STAIR.t0), mrdAt(-18.603, MRD_STAIR.t0), [43.6, -141.0], mrdAt(-20.176, 15.3)] },
  { id: 'mrd_deck', name: 'Prof. MRD Block — terrace over the entrance', style: 'mrd', floors: 2, floorH: 4.0, base: 5.85, top: MRD_TOP.front, custom: true, roof: { parapet: 0 }, poly: MRD_DECK },
  { id: 'mrd_ne', name: 'Prof. MRD Block — north-east tower', style: 'mrd', floors: 3, floorH: 4.4, top: MRD_TOP.front, custom: true, roof: { parapet: 1 }, poly: MRD_NE },
  { id: 'mrd_se', name: 'Prof. MRD Block — south-east tower', style: 'mrd', floors: 3, floorH: 4.4, top: MRD_TOP.front, custom: true, roof: { parapet: 1 }, poly: MRD_SE },
  // B-Block = "BE block" (reference/BE_NOTES.md). Outline from the block's 11th-floor plan board and the satellite roof
  // (BE_SHELL). The buff-stone entrance tower stands over the main door on the east face, entrance axis z ≈ −159.5. The
  // footprint is notched for the enterable core behind the entrance (lobby, atrium, G/1st/2nd-floor rooms, built in
  // src/world/bblock.ts); bblock_core covers the notch from BE_LEVELS.top to the 10th floor, src/world/beTwelve.ts from there to the roof. Walls, bands and roof are
  // hand-built (src/world/beShell.ts), so these entries only carry the collision and the plan.
  {
    id: 'bblock', name: 'B-Block (BE block)', style: 'bblock', floors: 12, floorH: BE_SHELL.fh, top: BE_SHELL.top, custom: true, roof: { parapet: 0 }, // (parapets and everything on the roof: beTop.ts)
    // a ring: the enterable floors stand open to the entrance, bblock_core closes them from above
    poly: [...([[BE_SHELL.s0, 0], [-BE_SHELL.tower.s, 0], [-BE_SHELL.tower.s, BE_SHELL.entryD], [-6.5, BE_SHELL.entryD], ...BE_INNER, [6.5, BE_SHELL.entryD], [BE_SHELL.tower.s, BE_SHELL.entryD], [BE_SHELL.tower.s, 0], [BE_SHELL.s1, 0],
      [BE_SHELL.s1, BE_SHELL.dS], [BE_SHELL.sm1, BE_SHELL.dS], [BE_SHELL.sm1, BE_SHELL.dM], [BE_SHELL.sm0, BE_SHELL.dM], [BE_SHELL.sm0, BE_SHELL.dN], [BE_SHELL.s0, BE_SHELL.dN]] as V2[]).map(([s, d]) => bePt(s, d))],
    sign: { text: 'BE BLOCK', sub: 'COMPUTER SCIENCE & ENGG', edge: 9, offset: 0.5, color: '#2f3a40' },
  },
  {
    id: 'bblock_tower', name: 'B-Block entrance tower', style: 'bblockTower', floors: 11, floorH: BE_SHELL.fh, base: BE_SHELL.tower.top - 0.75, top: BE_SHELL.tower.top, custom: true, roof: { parapet: 0 }, // (the roof only: the hall of the 13th floor reaches into the tower)
    poly: [bePt(-BE_SHELL.tower.s, BE_SHELL.tower.d0), bePt(BE_SHELL.tower.s, BE_SHELL.tower.d0), bePt(BE_SHELL.tower.s, BE_SHELL.tower.d1), bePt(-BE_SHELL.tower.s, BE_SHELL.tower.d1)],
  },
  {
    id: 'bblock_core', name: 'BE block (over the enterable core)', style: 'bblock', floors: 6, floorH: BE_SHELL.fh, base: BE_LEVELS.top, top: BE_TWELVE.low, custom: true, roof: { parapet: 0 },
    poly: ([[-BE_SHELL.tower.s, 0], ...BE_INNER.slice(2, -2), [BE_SHELL.tower.s, 0]] as V2[]).map(([s, d]) => bePt(s, d)),
  },
  // OSM "Admission Enquiry" (way 347418529), the white mural building the main gate's south pillar is built into. Its
  // ground floor is an enterable enquiry hall facing the entry walkway (src/world/admissionHall.ts): a walls-only shell
  // whose front between x 158.2 and 170.2 is hand-built glazing; solid blocks on top. Two heights (2026 videos): the
  // tower with the blue mural stands about a storey above the gate portal, the long relief-mural wing outside the gate
  // ends level with the portal's top.
  {
    id: 'admission', name: 'Admission Enquiry (gate mural tower)', style: 'admin', floors: 2, floorH: 3.5, base: 3.5, top: 10.5, roof: { parapet: 0.6 }, plain: [0, 1, 4],
    poly: [[156.2, -120.5], [158.2, -120.51], [170, -120.54], [170, -106.95], [156.2, -106.6]],
  },
  {
    id: 'admission_e', name: 'Admission Enquiry (relief mural wing)', style: 'admin', floors: 1, floorH: 4.7, base: 3.5, top: 8.2, roof: { parapet: 0.4 }, plain: [0],
    poly: [[170, -120.54], [184, -120.6], [184.1, -107.3], [170, -106.95]],
  },
  { id: 'admission_g', name: 'Admission Enquiry (ground floor)', style: 'admin', floors: 1, floorH: 3.5, top: 3.5, roof: { parapet: 0 }, shell: { skip: [1] }, poly: admissionPoly() },
  { id: 'gate_annex', name: 'Gate mural wing (outside)', style: 'admin', floors: 2, floorH: 4.1, roof: { parapet: 0.4 }, plain: [0], poly: [[184, -120.6], [212.6, -121.67], [212.8, -116.7], [200.1, -116.4], [184, -116.0]] },
  // F-Block (Panini Block, OSM way 199315793): an L round a paved court east of the Law terrace, eight storeys, with a
  // three-storey podium in front of its north tower (campus tour, April 2025 or older, 15:11–15:37; the 2011 Wikimedia photo is out of date).
  // Outside: src/world/fblock.ts (F_BLOCK below); these entries carry the collision and the sign.
  { id: 'fblock', name: 'F-Block (Panini Block)', style: 'fTower', floors: 8, floorH: F_BLOCK.fh, top: F_BLOCK.roof, custom: true, roof: { parapet: 1.2 },
    // the lobby under the landing is a notch in the south wing's court face
    poly: [...F_BLOCK.outline.slice(0, 2), fbPt(F_BLOCK.lobby[0]), fbPt(F_BLOCK.lobby[0], -F_BLOCK.lobby[2]), fbPt(F_BLOCK.lobby[1], -F_BLOCK.lobby[2]), fbPt(F_BLOCK.lobby[1]), ...F_BLOCK.outline.slice(2)] },
  { id: 'f_podium', name: 'F-Block (podium)', style: 'fTower', floors: 3, floorH: F_BLOCK.fh, top: F_BLOCK.y0 + 3 * F_BLOCK.fh + 0.48, custom: true, poly: F_BLOCK.podium, roof: { parapet: 0.9 } },
  {
    // outside: src/world/gblock.ts (the notch is the entrance recess in the middle of the east face)
    id: 'gblock', name: 'G-Block', style: 'gTower', floors: G_BLOCK.floors, floorH: G_BLOCK.fh, top: G_BLOCK.top, custom: true, roof: { parapet: 0 },
    poly: [G_BLOCK.nw, G_BLOCK.ne, gbPt(12.55), gbPt(12.55, -1.6), gbPt(18.45, -1.6), gbPt(18.45), G_BLOCK.se, G_BLOCK.sw],
  },
  // Boys Hostel, white complex: outside in src/world/hostel.ts; these entries carry the collision; the two with rooms on their ground floor have it from src/world/hostelRooms.ts
  { id: 'hostel1', name: 'PES Boys Hostel', style: 'hWhite', floors: 5, top: HOSTEL.top, custom: true, collide: false, roof: { parapet: 0.8 }, poly: [[36.18, 58.76], [27.18, 59.06], [27.8, 77.8], [48.6, 95.25], [74.68, 94.4], [74.36, 84.84], ...HOSTEL.drum.slice().reverse()] },
  { id: 'hostel1_n', name: 'PES Boys Hostel (over the porch)', style: 'hWhite', floors: 5, base: 4.5, top: HOSTEL.top, custom: true, roof: { parapet: 0.8 }, poly: [[35.86, 48.95], [26.87, 49.25], [27.18, 59.06], [36.18, 58.76]] },
  { id: 'hostel_mess', name: 'Hostel Mess', style: 'hWhite', floors: 1, top: 5.4, custom: true, collide: false, roof: { parapet: 1.7 }, poly: [...hostelArc(HOSTEL.wallR, 0, 88.8, 16), ...HOSTEL.drum.slice().reverse()] },
  { id: 'hostel_wing_n', name: 'Hostel Mess (porch wing)', style: 'hWhite', floors: 1, base: 3.95, top: 5.4, custom: true, roof: { parapet: 0.6 }, poly: HOSTEL.wingN },
  { id: 'hostel_wing_e', name: 'Hostel Mess (east wing)', style: 'hWhite', floors: 1, top: 5.4, custom: true, roof: { parapet: 0.6 }, poly: HOSTEL.wingE },
  // Rear hostels and food court: outsides in src/world/southBlocks.ts (plans in SOUTH), collision from here
  { id: 'hostel2', name: 'PES Boys Hostel (NB / NBX)', style: 'hCream', floors: 8, top: SOUTH.nb.floors * SOUTH.nb.fh, custom: true, roof: { parapet: 1 }, poly: SOUTH.nb.poly },
  { id: 'hostel3', name: 'PES Boys Hostel (cream block)', style: 'hCream', floors: 4, top: SOUTH.cream.floors * SOUTH.cream.fh, custom: true, roof: { parapet: 0.8 }, poly: SOUTH.cream.poly },
  ...SOUTH.cream.low.map(([poly, h], i): BuildingDef => ({ id: `hostel3_l${i}`, name: 'PES Boys Hostel (link)', style: 'hCream', floors: 1, top: h, custom: true, roof: { parapet: 0.4 }, poly })),
  { id: 'hostel3_mess', name: 'PES Boys Hostel (second mess)', style: 'hCream', floors: 1, top: 3.3, custom: true, roof: { parapet: 0.2 }, poly: SOUTH.cream.mess },
  { id: 'hostel3_pump', name: 'PES Boys Hostel (pump house)', style: 'hCream', floors: 1, top: 2.3, custom: true, roof: { parapet: 0.1 }, poly: SOUTH.cream.pump },
  // two-storey lab complex between the back road and the public road (OSM 199314274): drawn by backGate.ts
  { id: 'lab_complex', name: 'Mechanical Lab Complex', style: 'service', floors: 2, floorH: 3.4, custom: true, poly: [[-184.2, -87.4], [-175.4, -88.2], [-166.6, -88.9], [-162.2, -40.1], [-161.9, -32.4], [-134.3, -33.0], [-134.1, -25.0], [-183.9, -18.7]], roof: { parapet: 0 } },
  { id: 'hostel_it', name: 'PES Boys Hostel — IT Block', style: 'hCream', floors: 3, top: 3 * SOUTH.it.fh, custom: true, roof: { parapet: 0.95 }, poly: SOUTH.it.poly },
  { id: 'food_court', name: 'PES Food Court', style: 'fcOchre', floors: 2, top: 7.1, custom: true, collide: false, roof: { parapet: 0.6 }, poly: SOUTH.food.main },
  { id: 'food_court_s', name: 'PES Food Court (store)', style: 'fcOchre', floors: 1, top: 3.4, custom: true, roof: { parapet: 0.1 }, poly: SOUTH.food.annexe },
  { id: 'pie_store', name: 'Pie R Cube store', style: 'hCream', floors: 1, top: 4.7, custom: true, roof: { parapet: 0.3 }, poly: SOUTH.store },
  { id: 'food_court_w', name: 'PES Food Court (service)', style: 'fcOchre', floors: 1, top: 4.1, custom: true, roof: { parapet: 0.4 }, poly: SOUTH.food.low },
];

/**
 * MRD local plan frame (reference/MRD_NOTES.md §5): origin = midpoint of the east curtain-wall face (OSM V14 → V12),
 * s along that face (+ towards NNE), t into the building (+ towards WSW). Hoisted (plain numbers) so BUILDINGS can use it.
 */
export function mrdAt(s: number, t: number): V2 {
  return [66.7 + 0.51729 * s - 0.85581 * t, -150.55 - 0.85581 * s - 0.51729 * t];
}
/** Unit axes of the MRD frame (see mrdAt). */
export const MRD_FRAME = { origin: [66.7, -150.55] as V2, u: [0.51729, -0.85581] as V2, n: [-0.85581, -0.51729] as V2 };
/**
 * MRD interior levels (m): ground floor at the forecourt level, 1st and 2nd floor, the (not walkable) 3rd-floor gallery, roof.
 * `u*` = slab undersides. The atrium (local s −16…10.3, t 15.3…33.5) has its void centred at `c`: an octagon with apothem
 * `voidR`, whose sides parallel to s and t are 2 × `half` long (tour 2025 4:58: they are longer than the slanting ones);
 * `ringR` = walls of the 3rd-floor gallery. mrdUpperPieces() fill the atrium footprint minus that gallery from `u3` up.
 */
export const MRD_LV = {
  f0: 1.8, f1: 6.2, u1: 5.85, f2: 10.2, u2: 9.85, f3: 14.2, u3: 13.85, roof: MRD_TOP.main, roofU: MRD_TOP.main - 0.4,
  atrium: MRD_ATRIUM, c: MRD_VOID.c, voidR: MRD_VOID.r, ringR: MRD_VOID.ring,
};
/** Octagon (frame coordinates, sides parallel to s / t) with apothem r round the atrium's void, counter-clockwise from −t; its sides keep one distance from the void's edge. */
export function mrdOctagon(r: number): [number, number][] {
  const h = MRD_VOID.half + (r - MRD_VOID.r) * Math.tan(Math.PI / 8), [cs, ct] = MRD_VOID.c;
  return [[-h, -r], [h, -r], [r, -h], [r, h], [h, r], [-h, r], [-r, h], [-r, -h]].map(([a, b]) => [cs + a, ct + b] as [number, number]);
}
/** The 3rd-floor gallery's outline: the ring of mrdOctagon, cut off at the void's east edge, where the rooms come flush up to it. */
export function mrdGallery(): [number, number][] {
  const o = mrdOctagon(MRD_VOID.ring), e = MRD_VOID.c[1] - MRD_VOID.r, k = MRD_VOID.ring - MRD_VOID.r; // (the slanting sides run at 45°)
  return [[o[0][0] - k, e], [o[1][0] + k, e], o[2], o[3], o[4], o[5], o[6], o[7]];
}
/** The atrium's 3rd floor: the atrium footprint minus the gallery, as four extruded pieces. */
function mrdUpperPieces(): BuildingDef[] {
  const { s0, s1, t0, t1 } = MRD_ATRIUM, g = mrdGallery();
  const piece = (id: string, name: string, pts: [number, number][]): BuildingDef => ({
    id, name, style: 'oldCream', floors: 1, floorH: 3.75, base: 13.85, top: MRD_TOP.main, soffit: 'grey', roof: { parapet: 0 }, poly: pts.map(([a, b]) => mrdAt(a, b)),
  });
  return [
    piece('mrd_up_s', 'Prof. MRD Block — atrium upper floors (south)', [[s0, t0], [s0, t1], g[5], g[6], g[7], g[0], [g[0][0], t0]]),
    piece('mrd_up_n', 'Prof. MRD Block — atrium upper floors (north)', [[s1, t1], [s1, t0], [g[1][0], t0], g[1], g[2], g[3], g[4]]),
    piece('mrd_up_e', 'Prof. MRD Block — atrium upper floors (east)', [[g[0][0], t0], g[0], g[1], [g[1][0], t0]]),
    piece('mrd_up_w', 'Prof. MRD Block — atrium upper floors (west)', [[s1, t1], g[4], g[5], [s0, t1]]),
    // over the south end of the window hall (its façade below is hand-built round the door)
    { id: 'mrd_up_corr', name: 'Prof. MRD Block — over the OAT-side corridor', style: 'mrd', floors: 2, floorH: 4.0, base: 9.85, top: MRD_TOP.main, custom: true, roof: { parapet: 0.6 },
      poly: [mrdAt(-16, 19), mrdAt(-16, 22), mrdAt(-20.95, 22), [37.7, -143.7], mrdAt(-20.602, 19)] },
  ];
}
/**
 * Plan footprints of the enterable interiors (walls, floors, ceilings hand-built): the MRD lobby block, atrium, OAT-side
 * corridor with the window bay beside it and auditorium passage. Facade ledges are not drawn on building faces that front one of these.
 */
export const INTERIOR_ZONES: V2[][] = [
  [mrdAt(-13.145, 0), mrdAt(12.7, 0), mrdAt(12.5, 15.3), mrdAt(-20.176, 15.3)],
  [mrdAt(-16, 15.3), mrdAt(11.95, 15.3), mrdAt(11.95, 18.1), mrdAt(10.3, 18.1), mrdAt(10.3, 33.5), mrdAt(-16, 33.5)],
  [mrdAt(-16, 15.3), mrdAt(-16, 22), mrdAt(-20.95, 22), mrdAt(-20.176, 15.3)],
  [mrdAt(-6.6, 33.5), mrdAt(-4.2, 33.5), mrdAt(-4.2, 38.895), mrdAt(-6.6, 38.407)],
];
/** Admission Enquiry building outline (OSM), with extra vertices on the walkway face round the enquiry hall's glazed front. */
export function admissionPoly(): V2[] {
  return [[156.2, -120.5], [158.2, -120.51], [170.2, -120.54], [184, -120.6], [184.1, -107.3], [156.2, -106.6]];
}
/**
 * Square skylight over the MRD atrium (tour 2025 4:54–5:05: a glazed pyramid on a pinkish upstand with slots, about 8 m
 * wide; the satellites of 2026 show the same square). Built with the interior on the roof round it (`base` = MRD_LV.roof).
 */
export const MRD_DRUM = { center: mrdAt(...MRD_VOID.c), half: 3.9, base: MRD_TOP.main, height: 0.95 };

// ---------------------------------------------------------------------------------------------
// Gates (breakable). Zombies must break them; players can repair.
// The main gate is one opening with two leaves under the portal: no island, booth or barrier in the middle.
// ---------------------------------------------------------------------------------------------
/**
 * x of the main-gate line. Google satellite (z20/z21 tiles, reference/frames/campus/gsat_gate*.jpg), the user's Google
 * Maps screenshot and the GJB tour (0:00–0:30: the pedestrian door in the south pillar opens onto the walkway along the
 * mural tower's north face) put the portal at the WEST end of the "Admission Enquiry" block, its south pillar merged
 * with the mural building. The leaves close the portal's campus-side edge, 6 m behind its front.
 */
export const MAIN_GATE_X = 164;
const GX = MAIN_GATE_X;
/**
 * The back gate on M Srinivas Road (reference/BACK_NOTES.md: OSM road ends, March 2024 walk 23:49–24:06): a white
 * portal, flat beam on two splayed solid legs, across the opening zN … zS at x; built by backGate.ts.
 */
export const BACK_GATE = { x: -182, zN: -111.2, zS: -103.6, legN: 1.95, legS: 2.15, splay: 1.75, top: 5.2, beam: 0.8 };
/** The road between the library corner and the back gate, out onto the public road. */
export const BACK_RD: V2[] = [[-75, -103.2], [-92, -101.9], [-103, -102.6], [-120, -104], [-135, -104.9], [-155, -106], [-182, -107.4], [-191, -107.8]];
/** Line of the wall on its north side, from the end of the granite part to the portal (newest aerial tiles). */
export const BACK_WALL_N: V2[] = [[-88.5, -107.9], [-97, -108.2], [-103, -108.7], [-120, -109.7], [-135, -110.4], [-181.5, -112.6]];
export const GATES: GateDef[] = [
  { id: 'main', a: [GX, -133.6], b: [GX, -124.0], hp: 1500, activeFromWave: 1 },
  { id: 'west', a: [BACK_GATE.x, BACK_GATE.zN], b: [BACK_GATE.x, BACK_GATE.zS], hp: 900, activeFromWave: 4 },
];

/**
 * The white portal (gate walk of March 2026, monsoon tour 2026 0:19–0:24 / 19:10–19:52, GJB tour 0:06–0:33): a folded
 * plate 6.2 m deep and only 0.8 m thick, top 8.6 m, from the mural building to a thin leg that stands on a low white
 * building. The south pillar is a walk-through gate house (`pillar`), the opening for vehicles follows it (`opening`),
 * then a guard room with a planter roof (`guard`) and the low building (`low`). Built by gate.ts.
 */
export const MAIN_GATE_PORTAL = {
  x: GX, x0: GX - 0.4, x1: GX + 5.8, zN: -144.6, zS: -120.5, height: 8.6, under: 7.8, leg: 0.8,
  pillar: { z0: -124.0, z1: -120.5, boxX: GX + 6.15, boxZ: -123.72, boxH: 3.95 },
  opening: { z0: -133.6, z1: -124.0 },
  guard: { x0: GX + 0.1, x1: GX + 5.0, z0: -137.3, z1: -133.62, h: 2.6 },
  low: { x0: GX - 1, x1: GX + 10.6, z0: -145.8, z1: -140.1, h: 3.6 },
};

// ---------------------------------------------------------------------------------------------
// Compound walls (the play boundary). Gaps = gates.
// ---------------------------------------------------------------------------------------------
/** Campus boundary south of z = 45: along the drain, behind the hostels, back up to F-Block's south corner. */
export const SOUTH_WALL: V2[] = [[-74.3, 45], [-71.5, 54.5], [-68.6, 66], [-65.6, 77], [-61, 88.5], [-55, 95.5], [-47, 105.5], [-37, 112.5], [-33, 125], [-30.5, 138.5], [26, 138.5], [72.9, 101], [83.4, 92.4], [83.4, 84.2]];
/** Contractors' sheets behind the library, turning across the end of the lane beside the drain. */
export const WEST_SHEETS: V2[] = [[-84, -96.6], [-76, -95.6], [-76, -14], [-89.5, -4.5]];
/**
 * Campus boundary beside the drain, from the newest aerial tile (its ground is offset by (+2.2, -2.6) m) and the 2021 walk;
 * OSM's service lane past G-Block ends 2 m short of it at (-81.1, 24.4). Ends where SOUTH_WALL starts.
 */
export const DRAIN_RAIL: V2[] = [[-89.5, -4.5], [-88.1, 4.7], [-85.2, 13.4], [-83, 21.2], [-80.9, 28.4], [-80.2, 33], [-79.6, 41.6], [-76.6, 42.8], SOUTH_WALL[0]];
/** Raised bed of long grass between G-Block's lane and the lane along the drain (2021 walk 8:40). */
export const G_BED: V2[] = [[-61.6, 14.4], [-61.6, 23.2], [-62.0, 24.0], [-62.8, 24.5], [-72.4, 25.0], [-75.0, 24.2], [-76.6, 22.2], [-79.4, 14.4]];
export const WALLS: WallDef[] = [
  // along the Outer Ring Road: white plaster next to the gate (a short return from the low gate building to the
  // ring-road line, which runs along the service road's inner edge), then rough-dressed granite blocks
  { kind: 'plaster', height: 2.6, pts: [[GX, -145.7], [GX - 1, -151.61], [150, -158.8]] },
  { kind: 'stone', height: 2.5, pts: [[150, -158.8], [107.2, -180.2], [70, -199], [42, -214], [26, -221], [-4, -220], [-46, -215], [-72, -205]] },
  // west: behind the BE block, then along the north side of the back road (granite blocks, further on a high white
  // wall with the neighbours' houses right behind it) to the back gate
  { kind: 'stone', height: 2.5, pts: [[-72, -205], [-72, -121.5], [-75.8, -121.5], [-75.8, -118.6], [-84.6, -118.6], [-84.6, -110.2], [-88.5, -110.2], [-88.5, -107.9]] },
  { kind: 'plaster', tint: '#6f6a61', height: 3.0, pts: BACK_WALL_N.slice(0, 2) }, // granite blocks on its face: backGate.ts
  { kind: 'plaster', tint: '#f1f1ec', height: 2.8, pts: BACK_WALL_N.slice(1) },
  // south side of the back road: the low guard annexe, chain-link along the yard, sheets behind the library
  { kind: 'plaster', tint: '#eceae4', height: 3.0, pts: [[-181.5, -101.4], [-172, -101.4]] },
  { kind: 'fence', height: 3.4, pts: [[-172, -101.4], [-150, -101.2], [-135, -100.6], [-120, -99.8], [-100, -98.6], [-84, -96.6]] },
  { kind: 'hoarding', height: 3.2, pts: WEST_SHEETS },
  // along the drain past G-Block: dark mesh railing on a low concrete upstand (2021 walk 8:40), drawn by gblock.ts
  { kind: 'railing', height: 2.0, pts: DRAIN_RAIL },
  // south-west: old concrete wall along the drain, from its bend at (-70, 45) to the hostel annexe (satellite; 2021 tour
  // 5bxHqmfj7bE 10:20), then behind the hostels and along the apartments' grove to F-Block (OSM 687921106)
  { kind: 'plaster', tint: '#b3aea2', height: 2.6, pts: SOUTH_WALL.slice(0, 10) },
  { kind: 'stone', height: 2.5, pts: SOUTH_WALL.slice(9) },
  // east: from just inside F-Block's east corner (no gap to squeeze through) between its yard and the houses, round the sheds to the
  // parking, whose own east wall and lane wall (gjb/parking.ts) close the campus from there on; then from the lane to the gate building
  { kind: 'plaster', tint: '#b9b3a4', height: 2.7, pts: EAST_YARD.wall },
  { kind: 'plaster', height: 2.6, pts: [[pkAt(PARKING.lane.u1 + 0.6, 0)[0], -110.8], [156.2, -110.8]] }, // starts clear of the lane's wall, on the raised ground
];
/** White free-standing low walls on the east lawn, in front of the parking's corten face (not part of the boundary). */
export const LOW_WALLS: { a: V2; b: V2; height: number }[] = [
  // two lengths that overlap, the southern one set back and a little lower (GJB tour 1:22–1:26, 2025 tour 15:10)
  { a: [115.2, -71.2], b: [116.3, -57.4], height: 1.85 },
  { a: [116.75, -58.4], b: [117.6, -44], height: 1.65 },
];

// ---------------------------------------------------------------------------------------------
// Roads (inside campus) and paved/lawn areas
// ---------------------------------------------------------------------------------------------
/** Black rubber matting along the foot of the BE entrance's steps, a metre wide. */
export const BE_MAT: V2[] = [[-6.83, -152.81], [-5.83, -152.88], [-6.68, -166.4], [-7.68, -166.34]];
/** Round the BE block the kerbs are unpainted stone (2024 and 2025 footage). */
const BE_KERBS: V2[] = [[-70, -212], [4, -212], [4, -112.2], [-2.5, -112.2], [-62, -106.6], [-70, -106.6]];
export const ROADS: RoadDef[] = [
  // Entry road from the main gate, ~12 m, one undivided carriageway with black & white kerbs (2026 tour 0022 / 0530 /
  // 1952 and the GJB tour show no lane divider or scooter rows inside the gate; buses park along the south kerb). Its
  // south kerb runs straight out of the gate pillar.
  { id: 'entry', kind: 'asphalt', width: 12, kerb: true, pts: [[GX, -130.0], [GX - 5, -130.9], [150, -131], [130, -128], [110, -125.4], [96, -124.2], [86, -123.6]] },
  // PES University Rd: through the GJBC drive-through, along the covered plaza, between GJBC and B-Block, to the corner behind the library
  { id: 'pes_univ_rd', kind: 'asphalt', width: 8, kerb: true, plainKerb: BE_KERBS, pts: PES_RD },
  // from the library corner to the back gate and out onto the public road: worn concrete, no painted kerb
  { id: 'back_road', kind: 'asphalt', width: 7.6, pts: BACK_RD },
  // Loop road: MRD east entrance → round MRD and B-Block → back to PES University Rd
  { id: 'mrd_loop', kind: 'asphalt', width: 6, kerb: true, plainKerb: BE_KERBS, pts: [[72, -121.7], [72, -133], [77.5, -144.7], [80, -149], [92.1, -171.8], [80.4, -179.1], [67.3, -186.3], [39.5, -199.8], [24, -206.6], [9.3, -206.4], [-4, -205.9], [-15, -205.1], [-38.4, -203.1], [-54, -201.4], [-62.6, -193], [-65.4, -177.8], [-65.4, -116.2], [-64.8, -106.6]] },
  // Link road between B-Block and MRD
  // (interrupted by the brick-paved drop-off under the BE block's portico, area be_dropoff)
  { id: 'b_mrd_link', kind: 'asphalt', width: 8.6, kerb: true, plainKerb: BE_KERBS, pts: [[-4.95, -204.2], [-4.4, -190], [-3.1, -166.4]] },
  { id: 'b_mrd_link_s', kind: 'asphalt', width: 8.6, kerb: true, plainKerb: BE_KERBS, pts: [[-2.0, -150.8], [-0.5, -112.4]] },
  // Bus drop-off lane into the GJBC east forecourt (buses park on the pavers by the colonnade)
  { id: 'bus_bay', kind: 'paver', width: 8, pts: [[98.4, -120], [97.2, -111], [96.6, -104], [96.8, -94]] },
  // (the lanes south of GJBC and round the hostels are plain concrete yards without kerbs: AREAS south_yard)
  // The small road for the two-wheelers (owner; GJB tour 0:30–0:42, tour 2026 19:30–19:44): left off the entry road just inside the
  // gate, over the footpath at the mural's foot, then between the planted trough and the mesh shelter down to the parking's yard
  { id: 'scooter_rd', kind: 'asphalt', width: 3.4, pts: [[152.0, -125.6], [152.0, -121.5], [151.5, -119.2], [150.2, -117.6], [148.2, -116.5], [145, -115.6], [140, -114.6], [137, -114.05], [134.2, -113.6]] },
];

/**
 * The Pie R Cube, the granite terrace between the food court and the boys' hostel. Plan and heights come from a joint camera
 * fit of eight frames of the March 2024 walk (ZyeLAVjgiYk 20:27–20:49), its place on the map from the satellite. All points
 * are (u, v): metres east and north of the south-east corner of the main platform, in the terrace's own directions.
 * The lane beside it lies about 1.2 m lower. South of v = -5 the plan is 1.2 m shorter than measured, so the lane keeps its width.
 */
const PIE_UV = {
  base: [[-5.15, 7.05], [-5.15, 5.25], [-6.2, 5.25], [-6.35, -2.65], [-4.0, -2.65], [-4.0, -4.5], [-6.75, -4.5], [-6.45, -10.8], [0.5, -10.9], [0.5, -10.1], [2.3, -10.1], [2.3, -10.8], [3.7, -10.8], [3.7, -5.75], [15.4, -5.75], [15.4, 12.2], [4.75, 12.2], [4.75, 10.5], [3.05, 10.5], [3.05, 12.9], [2.0, 12.9], [2.0, 16.0], [-5.4, 16.0], [-5.4, 12.9]] as V2[],
  s: [[-6.1, -2.6], [-4.08, -2.6], [-4.08, 0], [-6.1, 0]] as V2[],
  main: [[-6.1, 0], [0, 0], [0, 5.55], [-3.3, 5.55], [-3.3, 3.7], [-6.0, 3.7]] as V2[],
  deck: [[0, 5.55], [0, 6.2], [1.44, 6.2], [1.44, 8.2], [2.05, 8.2], [2.05, 12.7], [-5.3, 12.7], [-5.05, 7.05], [-2.8, 7.05], [-2.8, 5.55]] as V2[],
  t1: [[1.44, -1.37], [2.0, -1.37], [2.5, -3.2], [2.92, -3.2], [2.92, 8.2], [1.44, 8.2]] as V2[],
  t2: [[0.39, -10.2], [0.39, -1.37], [2.0, -1.37], [2.5, -3.2], [2.92, -3.2], [2.92, 9.17], [4.9, 9.17], [4.9, -5.75], [3.7, -5.75], [3.7, -10.2]] as V2[],
  t3: [[4.9, -5.05], [4.9, -5.75], [13.2, -5.75], [13.2, 10.4], [4.72, 10.4], [4.72, 10.5], [3.05, 10.5], [3.05, 9.17], [4.9, 9.17]] as V2[],
  top: [[13.1, -5.75], [15.4, -5.75], [15.4, 12.2], [13.1, 12.2]] as V2[],
  /** soil behind the deck's back wall, where the old mango stands */
  bed: [[-5.3, 12.9], [2.0, 12.9], [2.0, 16.0], [-5.3, 16.0]] as V2[],
};
export const PIE = {
  /** heights of the floors; `bed`: soil behind the deck */
  y: { base: 1.2, sunk: 1.26, s: 1.36, main: 1.5, deck: 1.5, t1: 1.32, t2: 1.45, t3: 1.61, top: 2.06 },
  uv: PIE_UV,
  at: (u: number, v: number): V2 => [0.7 + u - 0.049 * v, 44.45 - v - 0.049 * u],
  /** flights down to the lane and the yard: [middle of the top step, middle of the foot, width, top height] */
  flights: [[[-4.0, -3.575], [-6.4, -3.575], 1.85, 1.2], [[-5.15, 6.15], [-7.55, 6.15], 1.8, 1.26], [[3.9, 10.5], [3.9, 13.5], 1.7, 1.61]] as [V2, V2, number, number][],
};
const PIE_FLOORS: [V2[], number][] = (['top', 't3', 'main', 'deck', 't2', 's', 't1', 'base'] as const).map((k) => [PIE_UV[k].map((p) => PIE.at(p[0], p[1])), PIE.y[k]]);
/** Height of the raised floors south of GJBC (Pie R Cube's granite steps, the mess plinth) above the yard. */
export function southFloorY(x: number, z: number): number {
  const inside = (p: V2[]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
  if (x > 36 && z < 86 && Math.hypot(x - HOSTEL.c[0], z - HOSTEL.c[1]) < HOSTEL.plinthR) return 0.16;
  if (x < -9.5 || x > 18.5 || z < 27 || z > 56.5) return 0;
  return PIE_FLOORS.find(([p]) => inside(p))?.[1] ?? 0;
}
/** Parked two-wheelers in the south yards: first bike, step to the next one, count, heading. */
export const BIKE_ROWS: [number, number, number, number, number, number][] = [
  [63.5, 65.2, 0.75, 0.8, 7, -2.36], [75.2, 84.6, 0.95, 0.5, 5, 2.68], [16.4, 58.6, 0.02, 1.05, 5, Math.PI / 2], [-27.6, 18.0, -1.25, 0.2, 5, 1.9], [-21.0, 16.9, 0.95, 0, 4, 0.2], [-31.6, 57.6, 1.05, -0.02, 5, 0], [-39.6, 47.2, 0.05, 1.05, 6, Math.PI / 2],
  // beside the small road from the gate: nosed to the boundary wall, one at the foot of the mural building
  [139.9, -111.98, 0.8, 0, 4, Math.PI], [155.7, -117.6, 0, 1.95, 2, 0.05],
];
/** Lamp posts of the south yards: position, direction of the arm. */
/** Cars that ran into the grass bed beside the entry road (x, z, yaw): dressing puts them there, the planting keeps clear of them. */
export const BED_WRECKS: [number, number, number][] = [[137.3, -134.6, -Math.PI / 2 - 0.35], [126.3, -134.8, -Math.PI / 2 + 0.5]];
export const YARD_LAMPS: [number, number, number, number][] = [[GJB_LIB.lamp[0], GJB_LIB.lamp[1], -0.095, -0.995], [-66, 23, 0, 1], [-61, 14, 0, 1], [-29.9, 27.2, 0, -1], [-36, 44, 1, 0], [-34.5, 88, -1, 0], [22, 47.5, 0, 1], [46, 45.2, 0, 1], [70, 56, -0.6, 0.8], [79.5, 80, -1, 0], [-8, 99, 1, 0], [52, 101, 0, 1], [-28.8, 108, -1, 0]];

/**
 * Lights for ground that lay far from every lamp post: a flood lamp on the wall behind the spot where that wall is tall
 * enough, else a post (x, z, direction away from the wall, floor above the ground; -1 = always a post, for walls whose
 * collision is taller than what is drawn). Found with a greedy cover over all
 * walkable open ground, 16 m a lamp; some corners stay dark on purpose.
 */
export const NIGHT_LIGHTS: [number, number, number, number, number?][] = [
  [247.5, -137.5, -0.71, -0.71], [-57.5, -16.5, -0.71, 0.71], [199.5, -160.5, 0, 1], [130.4, 41, 1, 0], [172.5, -174.5, -0.71, 0.71], [-184.5, -111.5, -0.71, 0.71, -1],
  [147.5, -188.5, -1, 0], [-33, -38.5, 0, -1], [-59.3, -48.5, -1, 0], [-45.5, -8.6, 0, -1], [18.5, 29.5, -1, 0], [44.5, -181.5, 0.71, -0.71],
  [-11.5, 39.1, 1, 0], [223.5, -147.5, 0, 1], [-0.5, -208.5, 0, 1], [97.5, 22.5, 0.71, 0.71], [-38.5, 82.5, -0.71, 0.71], [202.5, -122.5, 0, -1],
  [-79.5, 1.5, 0, 1], [-60.7, -76.5, -1, 0], [99.5, 61.5, -0.71, -0.71], [261.5, -114.5, -1, 0], [175.5, -146.5, 0.71, -0.71], [-6.5, -1.5, 1, 0, 6],
  [14.5, 76.5, 0.71, 0.71], [130.5, -167.2, -0.71, 0.71, -1], [24.5, 126, 1, 0], [40.5, -135.5, -1, 0], [-149.5, -109.5, 0, 1], [-111.5, -100.5, 0, -1],
  [75.5, 39.5, 0.71, 0.71], [-64.5, 76.5, 1, 0], [-11.5, -183.5, 1, 0], [-186.5, -88.5, -0.71, -0.71], [-7.71, -137.33, 1, 0],
  [-196.5, -133.5, 1, 0], [-79.5, 34.5, 1, 0], [17.5, 10.5, -1, 0, 6], [-35.5, -102.5, 0, -1], [127.5, 44.5, 1, 0], [135.8, 22.8, -0.71, 0.71],
  [-19.5, 133.5, 0, 1], [-48.5, 29.5, 0, -1], [109.5, -19.5, 0, 1], [117.5, -76.5, 0, 1], [108.5, -99.5, 0, 1], [-48.5, -177, -1, 0], [266.5, -140.5, -0.71, 0.71],
  [32.5, 89.5, -0.71, 0.71], [109.5, 41.5, -1, 0], [-2.5, 120.5, 0, 1], [-17.5, -49.5, 0, 1], [112.0, -156.6, -0.71, 0.71, -1],
  [-20.5, 61.4, 0, -1],
];

/**
 * Way of the last bus: from the bay up the entry road and out through the middle of the main gate onto the Ring Road.
 * Everything placed in the world keeps off it (tools/test/busroute.mjs checks ground and clearance).
 */
export const BUS_ROUTE: V2[] = [[98, -97], [98, -113], [98.4, -117.5], [100.6, -122], [105, -125.2], [112, -127], [128, -128.7], [140, -129.4], [152, -129.2], [160, -128.25], [168, -128.15], [178, -128.4], [190, -128.4], [204, -124.5]];

/** Where the last bus goes when it is out: along the service road, into the sunrise. */
export const BUS_AWAY: V2[] = [[214, -123.6], [226, -121.2], [240, -115.6], [262, -104], [300, -83.8], [350, -57.2], [400, -30.7]];
/** Paver strip that closes the gate's forecourt off from the service road (satellite 2026): planter tip to the painted wall. */
export const FORECOURT_STRIP: [V2, V2] = [[181.4, -137.3], [206.4, -124.2]];

/**
 * The auto stand outside the gate: along the service road and off it (ORR metres), turned out of line, front wheel, engine
 * lid, flat tyres. The second driver had his engine open when it began; the last pulled out and got no further.
 */
export const AUTO_STAND: { t: number; off: number; yaw: number; steer: number; lid?: number; flat?: number }[] = [
  { t: 116.4, off: -27.0, yaw: 0.05, steer: 0.34 }, { t: 120.1, off: -27.35, yaw: -0.04, steer: -0.12, lid: 1.25 }, { t: 124.9, off: -26.85, yaw: 0.10, steer: 0.52 },
  { t: 128.3, off: -27.15, yaw: 0.02, steer: 0.28 }, { t: 133.6, off: -25.1, yaw: -0.52, steer: -0.6, flat: -1 },
];
/** Sign post on the divider line of the entry road; the row of cones runs west from it, parallel to BUS_ROUTE. */
export const ENTRY_POST: V2 = [149.9, -132.55];
/** The cones; the first eight stand with a chain between them. */
export const ENTRY_CONES: V2[] = Array.from({ length: 13 }, (_, i) => { const x = 148.6 - i * 1.75; return [x, -132.6 + Math.max(0, 140 - x) * 0.055]; });

/** Pedestrian paths (strips are also exported as paved AREAS). */
export const PATHS: PathDef[] = [
  // PES Lawn promenade (striped "barcode" pavers, fountain-grass beds each side) → east plaza → ramp
  { id: 'pes_lawn_promenade', surface: 'plaza', width: 6, pts: [[GX - 11, -142.5], [150, -142], [130, -139], [112, -137], [107.6, -136.6]] },
  // south-side walkway along the entry road to the gate: along the mural tower's north face to the pedestrian door in
  // the south pillar
  { id: 'entry_south_walkway', surface: 'plaza', width: 3.5, pts: [[GX - 2, -122.2], [156, -122.2], [150, -121.3], [140, -119.3], [120, -117.1], [104, -115.6]] },
  // GJBC east promenade (grey two-tone pavers), forecourt → Law terrace stair → F-Block
  { id: 'east_promenade', surface: 'buffpaver', width: 9, pts: [[90.5, -113], [92, -95], [95, -60], [98.5, -10], [100.2, 11.6]] },
  // footway round the Open Air Theatre
  { id: 'oat_footway', surface: 'paver', width: 2.5, pts: [[37.6, -117.5], [37.3, -120.6]] },
];

const pathPoly = (p: PathDef): V2[] => { const s = polylineToStrip(p.pts, p.width); return [...s.left, ...s.right.slice().reverse()]; };

export const AREAS: AreaDef[] = [
  // PES Lawn (the big lawn between MRD and the ring road)
  { id: 'pes_lawn', kind: 'lawn', poly: [[96, -164.4], [103, -164.4], [103, -158], [114, -158], [114, -142.5], [130, -145], [150, -148], [GX - 3, -149.2], [GX - 3.5, -151.9], [150, -158.4], [107.2, -179.6], [96, -173.5]] },
  // the garden between the MRD loop road and the east plaza (gjb/eastplaza.ts), its tan path along the road's kerb, the
  // path past the globe with the apron below its steps, the garage's apron and the verge north of it
  // (four pieces round the pool: one sheet would lie over its water)
  { id: 'frangipani_garden', kind: 'lawn', poly: [[loopKerbX(-137.2) + 2.5, -137.2], [103.3, -137.2], [103.3, EAST_PLAZA.pool.z1], [loopKerbX(EAST_PLAZA.pool.z1) + 2.5, EAST_PLAZA.pool.z1]] },
  { id: 'garden_kerb_path', kind: 'paver', poly: [[loopKerbX(-137.2) + 1.1, -137.2], [loopKerbX(-137.2) + 2.5, -137.2], [loopKerbX(-152.4) + 2.5, -152.4], [loopKerbX(-152.4) + 1.1, -152.4]] },
  { id: 'garden_apron', kind: 'buffpaver', poly: [[loopKerbX(-152.4) + 0.2, -152.4], [EAST_PLAZA.steps.x0, -152.4], [EAST_PLAZA.steps.x0, -155.2], [loopKerbX(-155.2) + 0.2, -155.2]] },
  { id: 'garden_path', kind: 'buffpaver', poly: [[EAST_PLAZA.steps.x1, -152.4], [103.3, -152.4], [103.3, -155.2], [EAST_PLAZA.steps.x1, -155.2]] },
  { id: 'garden_bed_n', kind: 'lawn', poly: [[97.3, -155.2], [103.3, -155.2], [103.3, -158], [97.3, -158]] },
  { id: 'globe_garage', kind: 'concrete', poly: [[loopKerbX(-155.2) + 0.1, -155.2], [EAST_PLAZA.block.se[0], -155.2], [EAST_PLAZA.block.ne[0], -164.4], [loopKerbX(-164.4) + 0.1, -164.4]] },
  { id: 'loop_verge', kind: 'lawn', poly: [[loopKerbX(-164.4) + 0.4, -164.4], [96, -164.4], [96, -173.5], [93.8, -172.6]] },
  // east lawn (Student Lounge + garden) between GJBC's east promenade and the 2-wheeler parking: young trees, white low
  // walls; the reflecting pool at its north end, the parking's corten face on its east side (reference/GJB_NOTES.md §4)
  { id: 'east_lawn', kind: 'lawn', poly: [pkAt(GARDEN.w, GARDEN.cross[1]), pkAt(GARDEN.e, GARDEN.cross[1]), pkAt(GARDEN.e, GARDEN.lawnS), pkAt(GARDEN.w, GARDEN.lawnS)] },
  // 2-wheeler parking: the lower floor; the court round the pool; the strip between the entry walkway and the yard
  { id: 'parking_floor', kind: 'concrete', poly: PARKING_FOOTPRINT },
  { id: 'parking_apron', kind: 'beigeslab', poly: [[104, -110.6], [119.4, -110.6], pkAt(-0.5, 2), pkAt(-0.5, GARDEN.lawnN), [104, -101.25]] },
  { id: 'parking_entry', kind: 'concrete', poly: [[119.4, -115.3], [137, -117.2], pkAt(PARKING.lane.u1, 0), pkAt(0, 0)] },
  // concrete on both sides of the small road, paving from the gate pillar to where the beds start, the ficus's ground behind the shelter
  { id: 'scooter_strip', kind: 'concrete', poly: [[137, -117.2], [149.6, -119.35], [156.2, -120.44], [156.2, -115.4], [150.6, -114.3], [150.6, -110.6], [pkAt(PARKING.lane.u1, 0)[0], -110.6], pkAt(PARKING.lane.u1, 0)] },
  { id: 'gate_paving', kind: 'plaza', poly: [[149.4, -124.9], [159, -124.9], [163.5, -124.05], [163.5, -123.9], [156, -123.9], [149.4, -122.9]] },
  { id: 'shelter_soil', kind: 'soil', poly: [[150.6, -114.3], [156.2, -115.4], [156.2, -110.6], [150.6, -110.6]] },
  // Open Air Theatre lawn
  // Open Air Theatre ground (paved; tiers, stage, terrace are geometry in src/world/oat.ts). Kind is not lawn any more.
  { id: 'oat_lawn', kind: 'concrete', poly: [[4.0, -120.5], [3.7, -149.7], [12.5, -150.2], [21.4, -146.4], [27.6, -138.6], [31.5, -123.6], [10.4, -121.3]] },
  // planted corner between the BE block's north part and the west road (its middle and south wing stand further out)
  { id: 'bblock_lawn', kind: 'lawn', poly: [[-61.8, -171.5], [-60.4, -190], [-51.4, -199.2], [-48.9, -197.4], [-47.5, -197.0], [-45.7, -167.0], [-57.2, -166.3], [-59, -167.8]] },
  // the footway in front of the library's road face: long grey and beige slabs (2025 walk 19:35)
  { id: 'gjb_road_walk', kind: 'greypaver', poly: [[-60.2, -104.9], [-57.4, -104.6], [0.4, -108.6], [11.4, -108.8], [20, -109.8], [20, -106.6], [-60, -99]] },
  // the back road's verges: old concrete between the road and the walls
  { id: 'back_verge_n', kind: 'concrete', poly: [[-84.6, -110.2], [-84.6, -105.6], [-92, -105.5], [-103, -106.2], [-120, -107.6], [-135, -108.5], [-181.4, -111], [-181.4, -112.5], [-135, -110.3], [-120, -109.6], [-103, -108.6], [-97, -108.1], [-88.5, -107.8], [-88.5, -110.1]] },
  { id: 'back_verge_s', kind: 'concrete', poly: [[-181.4, -103.8], [-155, -102.4], [-135, -101.3], [-120, -100.4], [-103, -99], [-92, -98.3], [-75.8, -99.5], [-75.8, -95.6], [-84, -96.5], [-100, -98.5], [-120, -99.7], [-135, -100.5], [-150, -101.1], [-172, -101.3], [-181.4, -101.3]] },
  // public road outside the back gate: broken concrete up to the walls on both sides, and into the cricket ground's gate
  { id: 'back_cross_e', kind: 'concrete', poly: [[-187.6, -132], [-184, -132], [-184, -86], [-187.6, -86]] },
  { id: 'back_cross_w', kind: 'concrete', poly: [[-198.2, -150], [-194.4, -150], [-194.4, -60], [-198.2, -60]] },
  { id: 'back_cross_in', kind: 'concrete', poly: [[-214, -113], [-198, -110.4], [-198, -103.4], [-214, -102]] },
  // cleared yard west of the library (aerial tiles 2026): a grey concrete pad
  { id: 'back_yard', kind: 'concrete', poly: [[-157, -100.4], [-139, -100.9], [-101, -99.4], [-91, -96], [-88, -62], [-93, -46], [-155, -42]] },
  // the university's cricket ground beyond the public road (OSM 687910153), only seen from the gate and upper floors
  { id: 'cricket_ground', kind: 'lawn', poly: [[-208.0, -52.0], [-210.6, -33.8], [-218.3, -17.3], [-230.3, -4.3], [-245.3, 4.1], [-262.0, 7.0], [-278.7, 4.1], [-293.7, -4.3], [-305.7, -17.3], [-313.4, -33.8], [-316.0, -52.0], [-313.4, -70.2], [-305.7, -86.7], [-293.7, -99.7], [-278.7, -108.1], [-262.0, -111.0], [-245.3, -108.1], [-230.3, -99.7], [-218.3, -86.7], [-210.6, -70.2]] },
  // stone-paved strip along the BE block's west face (footpath) and round its north end
  { id: 'bblock_west_walk', kind: 'concrete', poly: [[-61.9, -168.6], [-57.0, -167.0], [-54.6, -128.1], [-57.3, -127.9], [-56.5, -116.4], [-56.5, -112.5], [-61.9, -112.5]] },
  { id: 'bblock_south_walk', kind: 'concrete', poly: [[-61.9, -112.6], [-56.6, -116.6], [-7.9, -119.7], [-4.6, -119.8], [-4.6, -116.0], [-57.5, -112.4], [-61.9, -111.0]] },
  // worn concrete from the west lane to the wall, round the transformer yard and in front of the library's rear
  { id: 'bblock_lane_w', kind: 'concrete', poly: [[-71.8, -204], [-68.3, -193], [-68.3, -107.4], [-76, -106.6], [-84.6, -105.8], [-84.6, -110], [-75.8, -110], [-75.8, -121.3], [-71.8, -121.3]] },
  // behind the library: bare earth and scrub up to the sheets (aerial tiles), a concrete apron at the wall's foot, a trodden red path at its south end
  { id: 'library_rear', kind: 'soil', loose: true, poly: [[-75.8, -99.3], [-62.7, -100.5], [-62.5, -96], [-58.7, -17.4], [-75.8, -20]] },
  { id: 'library_apron', kind: 'concrete', poly: [[-62.7, -100.5], [-60.4, -100.7], [-60.2, -96], [-56.4, -17], [-58.7, -17.4], [-62.5, -96]] },
  { id: 'hy_lib_n', kind: 'lawn', loose: true, y: 0.06, poly: [[-75.6, -96.5], [-71.2, -97.4], [-69.0, -90], [-70.2, -80], [-67.6, -71], [-69.6, -60], [-68.4, -51.5], [-75.6, -49.6]] },
  { id: 'hy_lib_s', kind: 'lawn', loose: true, y: 0.06, poly: [[-75.6, -44.4], [-67.0, -42.6], [-65.8, -34], [-68.2, -26], [-66.4, -20.6], [-75.6, -21.6]] },
  { id: 'bblock_north_walk', kind: 'concrete', poly: [[-49.5, -199.6], [-48.9, -197.0], [-12.9, -199.2], [-6.9, -199.4], [-6.9, -203.6], [-38, -201.8]] },
  // brick-paved drop-off between the BE entrance steps and the far kerb (2026 walk-through 3:49)
  { id: 'be_dropoff', kind: 'blocks', poly: [[-7.2, -166.6], [2.7, -166.0], [3.3, -150.6], [-6.4, -151.2]] },
  // drive apron east of B-Block along the link road (a raised walkway runs along the facade, bblock.ts; 2021 tour)
  { id: 'bblock_east_lawn', kind: 'concrete', poly: [[-6.5, -118], [-5.8, -148], [-8.5, -148], [-7.4, -118]] },
  // the concrete ramp behind the block, from the corner up to the MRD side (beNorth.ts)
  { id: 'be_walk_ne', kind: 'pinkpaver', y: BE_NORTH.walk.h, poly: [bePt(BE_SHELL.s0 - 1.55, -2.8), bePt(-7.6, -2.8), bePt(-7.6, 0), bePt(BE_SHELL.s0, 0), bePt(BE_SHELL.s0, BE_SHELL.dN), bePt(BE_SHELL.s0 - 1.55, BE_SHELL.dN)] },
  { id: 'be_walk_se', kind: 'pinkpaver', y: BE_NORTH.walk.h, poly: [bePt(7, -2.3), bePt(BE_SHELL.s1 - 0.1, -2.3), bePt(BE_SHELL.s1 - 0.1, 0), bePt(7, 0)] },
  { id: 'be_ramp', kind: 'concrete', over: true, poly: [[-9, -210.3], [6, -211.5], [21.4, -213.1], [44, -201.7], [52, -197.8], [48, -192.6], [24, -202.6], [-1.5, -202.4], [-1.9, -200.9], [-5.6, -199.6], [-9, -201.4]] },
  // (the Quad, the covered plaza and the inner court are granite floors on the L1 podium, drawn by gjbc.ts — see GJB_L1_FLOORS)
  // GJBC east forecourt (bus drop-off)
  { id: 'gjbc_east_forecourt', kind: 'buffpaver', poly: [[86.2, -117.2], [104, -115.3], [104, -94], [86.8, -94]] },
  // east plaza: the paved strip running north from the ramp's foot to the granite stair
  { id: 'east_plaza', kind: 'plaza', poly: [[103.3, -158], [114, -158], [114, -140], [118, -139.6], [118, -133.4], [107.5, -131.8], [107.5, -136.4], [103.3, -136.6]] },
  // the lane between G-Block's bed and the drain, up to the edge of the south yard; dug earth behind the tech park
  { id: 'drain_lane', kind: 'concrete', poly: [SOUTH_WALL[0], [-76.4, 41.5], [-77, 29.5], [-78, 20], [-76.6, 13], [-80, 5], [-83.4, -8.9], [-89.4, -4.6], [-88, 4.7], [-85.1, 13.4], [-82.9, 21.2], [-80.8, 28.4], [-80.1, 33], [-79.5, 41.6], [-76.6, 42.7]] },
  { id: 'west_dug', kind: 'soil', loose: true, poly: [[-75.9, -20], [-56.4, -17], [-57.5, -16], [-60, 8], [-76.6, 13], [-80, 5], [-83.4, -8.9], [-75.9, -14.1]] },
  { id: 'g_bed', kind: 'lawn', poly: G_BED, y: 0.27 },
  // everything between GJBC, F-Block and the south wall: cast concrete slabs (2024 and 2026 walks), no asphalt or kerbs
  { id: 'south_yard', kind: 'concrete', bare: true, poly: [[-74.3, 45], [-76.4, 41.5], [-77, 29.5], [-78, 20], [-76.6, 13], [-60, 8], [-57.5, -16], [-43, -16], [-43, -40.5], [-8, -40.5], [-8, 19], [18, 16.5], [20, 42.7], [48.7, 41.9], [48.7, 38.8], [57.5, 38.8], [57.5, 44.6], [62.4, 48.2], [69.5, 50.6], [73.2, 55.2], [75.4, 58.2], ...F_COURT.ramp.slice().reverse(), ...F_COURT.parapet.slice(1).reverse(), [104, 47], F_BLOCK.outline[1], F_BLOCK.outline[2], F_BLOCK.outline[3], ...SOUTH_WALL.slice(1).reverse().slice(1)] },
  // the unpaved yard between GJB's south block, the Law terrace and the wall round F-Block's court (2025 tour, 2026 walk)
  { id: 'gjb_yard', kind: 'soil', loose: true, poly: [[57.5, 38.8], [74.6, 38.8], [74.6, 21.8], [96.75, 21.8], ...F_COURT.parapet, ...F_COURT.ramp, [75.4, 58.2], [73.2, 55.2], [69.5, 50.6], [62.4, 48.2], [57.5, 44.6]] },
  // F-Block's court: the same large grey slabs with darker bands as the promenade (2024 walk 19:16–19:22)
  { id: 'f_court', kind: 'buffpaver', poly: F_COURT.paving },
  { id: 'f_court_slab', kind: 'concrete', bare: true, poly: F_COURT.slab },
  // outside forecourt (grey interlocking pavers) between the gate and the ORR service road
  { id: 'gate_forecourt', kind: 'concrete', poly: [[GX - 1, -151.4], [GX, -145.7], [GX, -120.6], [184, -120.8], [214, -122], [216, -122.4], [216, -128.4], [196, -139], [182, -146.6], [172, -148.8]] },
  // pedestrian path strips
  ...PATHS.map((p): AreaDef => ({ id: p.id, kind: p.surface === 'greypaver' ? 'greypaver' : p.surface === 'plaza' ? 'plaza' : 'paver', poly: pathPoly(p) })),
  // the rest of the frangipani garden round the pool (last, so that the seeds of the other areas stay the same)
  { id: 'frangipani_garden_n', kind: 'lawn', poly: [[loopKerbX(EAST_PLAZA.pool.z0) + 2.5, EAST_PLAZA.pool.z0], [103.3, EAST_PLAZA.pool.z0], [103.3, -152.4], [loopKerbX(-152.4) + 2.5, -152.4]] },
  // the hostel's garden between the IT block and the mess, the court in front of NB (2021 hostel tour 2:06–2:36 and 4:43), the
  // tree belts along the south wall (satellite); appended last for the same reason
  { id: 'hy_bed_it', kind: 'redsoil', y: 0.06, mound: 0.16, poly: [[2.5, 76.3], [13.4, 76.1], [13.4, 80.9], [-4.1, 81.2], [-4.1, 79.5], [2.5, 79.4]] },
  { id: 'hy_trees', kind: 'redsoil', y: 0.05, mound: 0.07, poly: [[-4.4, 83.2], [13.2, 82.8], [13.2, 84.3], [8, 84.6], [2, 85.0], [-4.4, 85.0]] },
  { id: 'hy_mess', kind: 'redsoil', y: 0.05, mound: 0.08, poly: [[-2.0, 87.1], [8.3, 86.9], [8.3, 89.8], [-1.9, 90.05], [-2.0, 91.35], [-7.5, 91.35], [-7.45, 90.7], [-6.35, 89.0], [-4.35, 87.5]] },
  { id: 'hy_arecas', kind: 'redsoil', y: 0.05, mound: 0.08, poly: [[-8.6, 91.4], [-7.5, 92.2], [-7.1, 98], [-6.9, 105.2], [-7.9, 105.2], [-8.3, 98]] },
  { id: 'hy_pavers', kind: 'paver', y: 0.06, poly: [[-7.5, 94.5], [-2.2, 94.5], [-1.9, 104.7], [-6.9, 104.7], [-7.1, 98]] },
  { id: 'hy_lawn_w', kind: 'lawn', y: 0.07, poly: [[-15.3, 88.2], [-12.6, 88.0], [-11.2, 90.5], [-10.5, 98], [-10.2, 110], [-10.2, 121.2], [-15.3, 121.2]] },
  { id: 'hy_lawn_e', kind: 'lawn', y: 0.07, poly: [[-7.9, 105.6], [-4.4, 105.6], [-4.1, 119.4], [-8.0, 121]] },
  { id: 'hy_lane', kind: 'lawn', y: 0.07, poly: [[-21.6, 82.2], [-13.4, 82.0], [-13.4, 83.6], [-21.6, 83.8]] },
  // the worn, dusty concrete of the garden's paths and of the junction before the IT block
  { id: 'hy_path_n', kind: 'concrete', over: true, poly: [[-4.3, 81.35], [13.6, 81.1], [20.1, 81.1], [20.1, 82.6], [13.2, 82.78], [-4.4, 83.18]] },
  { id: 'hy_path_s', kind: 'concrete', over: true, poly: [[-4.4, 85.08], [2, 85.08], [8, 84.68], [13.3, 84.38], [14.8, 84.38], [14.65, 85.9], [8.5, 86.1], [8.35, 86.85], [-2.05, 87.05], [-4.4, 87.42]] },
  { id: 'hy_junction', kind: 'concrete', over: true, poly: [[-4.35, 81.35], [-4.4, 87.42], [-6.4, 88.9], [-7.5, 90.6], [-8.65, 91.35], [-8.3, 98], [-7.95, 105.4], [-8.05, 121.1], [-10.15, 121.1], [-10.15, 110], [-10.45, 98], [-11.15, 90.5], [-12.55, 87.95], [-15.3, 88.1], [-16.4, 88.1], [-16.4, 86.0], [-21.6, 85.9], [-21.6, 83.85], [-13.35, 83.65], [-13.35, 81.6], [-9.5, 81.5], [-9.4, 77.8], [-4.3, 77.8]] },
  { id: 'hy_scrub', kind: 'lawn', loose: true, y: 0.05, poly: [[-69.3, 63.6], [-57.3, 63.2], [-57.0, 78.4], [-56.0, 82.4], [-55.8, 87.6], [-60.6, 88.2], [-64.9, 77.2]] },
  { id: 'hy_west', kind: 'lawn', loose: true, y: 0.05, poly: [[-58.6, 88.6], [-54.0, 87.8], [-50.6, 91.0], [-43.5, 91.0], [-37.5, 96], [-31.4, 105], [-30.4, 121], [-32.4, 121], [-36.0, 111.8], [-46.4, 104.6], [-54.4, 94.8]] },
  { id: 'hy_back', kind: 'lawn', loose: true, y: 0.05, poly: [[45.0, 99.6], [73.0, 99.0], [71.6, 101.0], [27.5, 136.4], [26.6, 134.8], [44.6, 121.6]] },
  { id: 'frangipani_garden_w', kind: 'lawn', poly: [[loopKerbX(EAST_PLAZA.pool.z1) + 2.5, EAST_PLAZA.pool.z1], [EAST_PLAZA.pool.x0, EAST_PLAZA.pool.z1], [EAST_PLAZA.pool.x0, EAST_PLAZA.pool.z0], [loopKerbX(EAST_PLAZA.pool.z0) + 2.5, EAST_PLAZA.pool.z0]] },
  { id: 'frangipani_garden_e', kind: 'lawn', poly: [[EAST_PLAZA.pool.x1, EAST_PLAZA.pool.z1], [103.3, EAST_PLAZA.pool.z1], [103.3, EAST_PLAZA.pool.z0], [EAST_PLAZA.pool.x1, EAST_PLAZA.pool.z0]] },
  // the garden before the parking (gjb/eastGarden.ts): its planted north part, the paths, the paved south end, the yard behind F-Block
  { id: 'east_garden_n', kind: 'lawn', poly: [[104, -101.25], pkAt(GARDEN.e, GARDEN.lawnN), pkAt(GARDEN.e, GARDEN.cross[0]), pkAt(GARDEN.w, GARDEN.cross[0]), [97.0, -90], [96.7, -94], [104, -94]] },
  { id: 'east_garden_path', kind: 'beigeslab', poly: [pkAt(GARDEN.e, GARDEN.lawnN), pkAt(-0.5, GARDEN.lawnN), pkAt(-0.5, GARDEN.lawnS), pkAt(GARDEN.e, GARDEN.lawnS)] },
  { id: 'east_garden_cross', kind: 'beigeslab', poly: [pkAt(GARDEN.w, GARDEN.cross[0]), pkAt(GARDEN.e, GARDEN.cross[0]), pkAt(GARDEN.e, GARDEN.cross[1]), pkAt(GARDEN.w, GARDEN.cross[1])] },
  { id: 'east_garden_s', kind: 'beigeslab', poly: [pkAt(GARDEN.w, GARDEN.lawnS), pkAt(-0.5, GARDEN.lawnS), pkAt(-0.5, 110.6), pkAt(GARDEN.w, 110.6)] },
  { id: 'hy_east_soil', kind: 'redsoil', y: 0.05, poly: [pkAt(GARDEN.w, 110.6), pkAt(-0.5, 110.6), pkAt(-0.5, GARDEN.lane[0]), pkAt(GARDEN.w, GARDEN.lane[0])] },
  { id: 'f_yard', kind: 'concrete', bare: true, poly: [pkAt(GARDEN.w, GARDEN.lane[0]), pkAt(0.05, GARDEN.lane[0]), pkAt(0.05, 122), pkAt(0.5, 122), pkAt(0.5, 130.4), pkAt(8.6, 130.5), [136.8, 21.4], [137.1, 40], [133.8, 50.5], [128.6, 62], [124.7, 34.8], [122.1, 35.15], [118.3, 12.7], [116.9, 12.8], [115.7, 6.7], [104.4, 8.2]] },
];

// ---------------------------------------------------------------------------------------------
// Gameplay anchors
// ---------------------------------------------------------------------------------------------
export const PLAYER_SPAWN: V2 = [128, -126];
export const PLAYER_SPAWN_YAW = -Math.PI / 2 - 0.05; // facing east toward the gate
export const NPC_SPAWNS: V2[] = [[122, -131], [124, -119.5], [116, -127]];
/** The gold PES armillary globe (drawn with its plinth by gjb/globe.ts, collision in Props.ts). */
export const GLOBE_POS: V2 = [94.3, -157.5];
/** Top of the granite block it stands on (EAST_PLAZA.block). */
export const GLOBE_Y = EAST_PLAZA.block.top;
/** The Pie R Cube fountain (OSM amenity=fountain x 12–15, z 25–28). The old PES Lawn fountain is gone: the lawn is a garden grove. */
export const FOUNTAIN_POS: V2 = [13.5, 26.5];
/**
 * Sandbag step stacks (placed by Props.ts) up onto gate and compound-wall tops, every rise ≤ CLIMB_MAX (1.3 m).
 * `at` lies on the gate / wall centreline, `in` is the inward unit normal, `gap` the clearance (m) from the centreline
 * to the first tier. Tiers run inward from there, each two bags deep; `layers` gives each tier's bag layers (0.57 m
 * pitch on a 0.69 m bag: 2 layers = 1.26 m, 4 layers = 2.40 m under the 2.62 / 2.72 m wall copings).
 */
export const STEP_STACKS: { id: string; at: V2; in: V2; gap: number; layers: number[] }[] = [
  { id: 'main_out', at: [GX, -132.6], in: [-1, 0], gap: 0.27, layers: [2] },
  { id: 'main_in', at: [GX, -125.15], in: [-1, 0], gap: 0.27, layers: [2] },
  { id: 'west', at: [BACK_GATE.x, -110.3], in: [1, 0], gap: 0.27, layers: [2] },
  { id: 'orr_plaster', at: [159.55, -153.89], in: [-0.4569, 0.8896], gap: 0.23, layers: [4, 2] },
  { id: 'orr_stone', at: [126.74, -170.43], in: [-0.4472, 0.8944], gap: 0.23, layers: [4, 2] },
];

/** Zombie spawn zones outside the walls, keyed by the gate they funnel into. */
export const SPAWN_ZONES: { gate: string; pts: V2[] }[] = [
  { gate: 'main', pts: [orrPoint(95, -12), orrPoint(120, -8), orrPoint(140, -4), orrPoint(160, 2), orrPoint(60, -10), orrPoint(75, 0), orrPoint(180, 6), orrPoint(110, 6)] },
  { gate: 'west', pts: [[-191, -122], [-191, -95], [-191, -132], [-191, -86], [-204, -106.8]] }, // on the public road and in the cricket ground's gate
];

/** Interactable stations (COD-style). */
export type StationKind = 'ammo' | 'health' | 'weapon' | 'repair' | 'grenade';
export interface StationDef {
  id: string; kind: StationKind; pos: V2; cost: number; item?: string; label: string;
  /** floor height (multi-level), default 0 */
  y?: number;
  /**
   * Which way the prop's front faces (yaw: toward (sin, cos)); the prop stands behind `pos`, opposite that way. Set it
   * in furnished rooms where the automatic choice (away from the nearest walls) could pick a desk; see propToward.
   */
  face?: number;
}
/** StationDef.face for a prop set between a standing spot and a point on the wall behind it. */
export function propToward(stand: V2, wall: V2): number {
  return Math.atan2(stand[0] - wall[0], stand[1] - wall[1]);
}
export const STATIONS: StationDef[] = [
  { id: 'ammo_gate', kind: 'ammo', pos: [150, -121], cost: 250, label: 'Ammo crate' },
  // entrance lobby, beside the glass front of the admissions office
  { id: 'ammo_court', kind: 'ammo', pos: [69.6, -107.7], y: GJB_LOBBY.floor, face: Math.PI, cost: 250, label: 'Ammo crate' },
  // the paved south end of the garden before the parking
  { id: 'ammo_food', kind: 'ammo', pos: pkAt(-15.2, 98.7), face: propToward(pkAt(-15.2, 98.7), pkAt(-15.2, 100.3)), cost: 250, label: 'Ammo crate' },
  { id: 'ammo_bblock', kind: 'ammo', pos: [-30, -116.9], cost: 250, label: 'Ammo crate' },
  { id: 'med_admission', kind: 'health', pos: [GX - 6.5, -122.3], cost: 400, label: 'First-aid kit' },
  // moved from the Quad (45.5, −78) into the enterable G-floor cafeteria; belongs back in the Quad's east arcade on L1 once levels land
  { id: 'med_court', kind: 'health', pos: [74.8, 4], cost: 400, label: 'First-aid kit' },
  { id: 'buy_shotgun', kind: 'weapon', item: 'shotgun', pos: [GX - 1.9, -141.6], face: -Math.PI / 2, cost: 1200, label: 'Security locker — Shotgun' },
  { id: 'buy_smg', kind: 'weapon', item: 'smg', pos: pkAt(-1.6, 106.2), face: propToward(pkAt(-1.6, 106.2), pkAt(0.2, 106.2)), cost: 1500, label: 'Canteen stash — SMG' },
  { id: 'buy_rifle', kind: 'weapon', item: 'rifle', pos: [50, -124.2], cost: 2500, label: 'NCC armoury — Rifle' },
  // inside the enterable interiors (`y` = the floor the player stands on; Props fits the prop within that storey)
  // admission / enquiry hall by the main gate: west wall by the entrance (floor slab 5 cm over the raised forecourt)
  { id: 'buy_smg_adm', kind: 'weapon', item: 'smg', pos: [158.1, -118.0], y: TERRAIN.h + 0.05, cost: 1500, label: 'Admissions office locker — SMG' },
  // 2-wheeler parking, PES Innovation Lab: past the desk rows
  { id: 'buy_rifle_pil', kind: 'weapon', item: 'rifle', pos: pkAt(3.5, 120.4), y: PARKING.road, face: propToward(pkAt(3.5, 120.4), pkAt(3.5, 122)), cost: 2500, label: 'Innovation Lab crate — Rifle' },
  // GJB admission hall: on the west wall, between the dark window and the door to the exam centre
  { id: 'buy_shotgun_gjb', kind: 'weapon', item: 'shotgun', pos: [22.1, -62.0], y: GJB_G.y, face: propToward([22.1, -62.0], [20.25, -62.0]), cost: 1200, label: 'Sports office cabinet — Shotgun' },
  // BE block 1st floor, computer lab 108: beside the board
  { id: 'buy_smg_be', kind: 'weapon', item: 'smg', pos: bePt(11.6, 42.4), y: BE_LEVELS.F1, face: propToward(bePt(11.6, 42.4), bePt(11.6, 44)), cost: 1500, label: 'BE lab store — SMG' },
  // MRD lobby: in the south waiting hall, against the wall of the offices
  { id: 'buy_shotgun_mrd', kind: 'weapon', item: 'shotgun', pos: mrdAt(-14.6, 7.3), y: MRD_LV.f0, face: propToward(mrdAt(-14.6, 7.3), mrdAt(-14.6, 9.1)), cost: 1200, label: 'MRD lobby strongbox — Shotgun' },
  // south / hostel side: at the north end of the food court's east front
  { id: 'buy_rifle_food', kind: 'weapon', item: 'rifle', pos: [-12.42, 29.2], face: propToward([-12.42, 29.2], [-10.5, 29.07]), cost: 2500, label: 'Food court storeroom — Rifle' },
  { id: 'ammo_be', kind: 'ammo', pos: bePt(10.7, 32.4), y: BE_LEVELS.F2, face: propToward(bePt(10.7, 32.4), bePt(9.2, 32.4)), cost: 250, label: 'Ammo crate' }, // BE 2nd floor, bio lab, north wall
  { id: 'ammo_gjb_l2', kind: 'ammo', pos: [76.5, -82.0], y: GJB_L2, cost: 250, label: 'Ammo crate' }, // GJBC L2 lounge, east of the classroom doors
  { id: 'ammo_mrd', kind: 'ammo', pos: mrdAt(11.2, 7.3), y: MRD_LV.f0, face: propToward(mrdAt(11.2, 7.3), mrdAt(11.2, 9.1)), cost: 250, label: 'Ammo crate' }, // MRD lobby, north waiting hall
  { id: 'med_huawei', kind: 'health', pos: pkAt(21.4, 115.4), y: PARKING.road, face: propToward(pkAt(21.4, 115.4), pkAt(21.4, 114.2)), cost: 400, label: 'First-aid kit' }, // parking: Robotics lab, by the stair wall
  // grenade crate (tops grenades up; ammo crates do too) at the back gate, which has no ammo crate within 60 m
  { id: 'nades_west', kind: 'grenade', pos: [-175.5, -103], face: propToward([-175.5, -103], [-175.5, -101.4]), cost: 200, label: 'Grenade crate' },
  { id: 'med_be', kind: 'health', pos: bePt(-17.6, 11.9), y: BE_LEVELS.G, face: propToward(bePt(-17.6, 11.9), bePt(-17.6, 10.7)), cost: 400, label: 'First-aid kit' }, // BE hall, between the class rooms' windows
];

/** Play-area bounds (for nav grid & culling). */
export const WORLD_BOUNDS = { minX: -212, maxX: 278, minZ: -228, maxZ: 146 };
export const CAMPUS_BOUNDS = { minX: -184, maxX: 214, minZ: -222, maxZ: 142 };
