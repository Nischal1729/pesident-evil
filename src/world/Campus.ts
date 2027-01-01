import * as THREE from 'three';
import { nearThinker } from './thinker';
import { buildPowerLines } from './powerline';
import { StaticCollision } from '../sim/Collision';
import { addLedges, addLedgesAt, extrudeBuilding, GeoBuffer, roofClutter } from './buildings';
import { distToSegment, frayed, hash2, normalizeWinding, pointInPoly, polyBounds, polyCentroid, polylineToStrip, rng, samplePolyline, scatterInPolygon } from './geom';
import { buildGJBC } from './gjbc';
import { Chunked, col, WorldKit } from './kit';
import { buildLandscape } from './landscape';
import {
  AREAS, BE_MAT, BUILDINGS, BUS_ROUTE, CAMPUS_BOUNDS, EAST_PLAZA, GJB_AUDI_ROOMS, GJB_PIT, GLOBE_POS, INTERIOR_ZONES, KERB_GAPS, MAIN_GATE_X, MRD_DRUM, NIGHT_LIGHTS, NO_TREE_ZONES, ORR, ORR_NORMAL, orrPoint, PATHS, QUAD, ROADS, SOUTH_WALL, WALLS, WEST_SHEETS, DRAIN_RAIL, YARD_LAMPS, BACK_WALL_N,
  type BuildingDef, type FacadeStyle, type V2,
  bePt, EAST_YARD, F_COURT, PARKING, pkAt, TERRAIN,
} from './layout';
import { getMaterialDetail, pbrMaterial, setLampLights, type WorldTextures } from './materials';
import { buildFacadeDetail } from './facadeDetail';
import { roofMaterial } from './surfaces/roof';
import { sheetMaterial } from './surfaces/sheet';
import { buildStains } from './surfaces/stains';
import { placeAftermath } from './aftermath';
import { facadeMaterial, FACADE_STYLES } from './surfaces/facade';
import { APRONS } from './groundTop';
import { groundMaterial } from './surfaces/ground';
import { buildGroundCover } from './surfaces/scatter';
import { bakeSiteMap } from './surfaces/site';
import { liftY } from './terrain';
import { drawSigns, type SignUVs } from './signs';
import { CROWN, TreeSystem, type TreeSpecies } from './trees';
import type { PlantField } from './vegetation/garden/field';
import { buildAdmissionHall } from './admissionHall';
import type { ShellCtx } from './bayfacade';
import { buildBackGate } from './backGate';
import { buildCity, cityTrees } from './city/city';
import { streetWires } from './city/wires';
import { CITY, citySoil } from './city/ground';
import { POCKET_T } from './city/plan';
import { buildHostel } from './hostel';
import { buildHostelRooms } from './hostelRooms';
import { buildCanteen } from './canteen';
import { moundAt, moundPoly } from './hostelGarden';
import { buildSouthBlocks } from './southBlocks';
import { buildMRDShell } from './mrdShell';
import { buildFBlock } from './fblock';
import { buildGBlock } from './gblock';
import { buildOpera } from './gjb/opera';
import { buildSouthHall } from './gjb/southhall';
import { buildBENorth } from './beNorth';
import { VOID as BE_VOID } from './be/plan';
import { buildBEShell, buildTransformerYard } from './beShell';
import { buildLandmarksAll, type GateVisual } from './landmarks';

const GX = MAIN_GATE_X;
/** The playable campus ground (inside the compound walls). The main gate line is the edge (GX,−120.6)→(GX,−145.7). */
/** Trees of the satellite picture that no film shows in detail: x, z, radius of the crown. */
const SAT_TREES: [number, number, number][] = [
  [146.9, -117.1, 4], [139.4, -113.4, 4.5], [133.1, -103.9, 4.5], [135.9, -96.4, 3], [136.4, -79.9, 4], [136.6, -60.4, 3], [146.1, -26.9, 2.4],
  [-9.6, 49.9, 6], [19.4, 50.4, 6], [9.9, 52.6, 4], [19.4, 59.4, 4], [-0.9, 51.4, 3], [-18.1, 52.1, 3], [-27.1, 48.4, 4], [-9.4, 32.9, 3], [-21.9, 12.1, 4], [-16.1, 16.9, 3],
  [2.4, 80.6, 4], [-5.6, 80.9, 3], [8.6, 81.1, 2.4], [-11.9, 79.6, 2.4], [-36.6, 82.6, 2.4], [49.1, 103.1, 5], [55.4, 106.9, 2.6], [17.4, 130.9, 5], [-60.4, -202.6, 2.4], [48.6, -184.9, 2.4],
];

export const CAMPUS_GROUND: V2[] = [
  [GX, -145.7], [GX - 1, -151.61], [150, -158.8], [107.2, -180.2], [70, -199], [42, -214], [26, -221], [-4, -220], [-46, -215], [-72, -205], [-72, -121.5], [-75.8, -121.5], [-75.8, -118.6], [-84.6, -118.6], [-84.6, -110.2], [-88.5, -110.2], ...BACK_WALL_N, [-183, -112.6], [-183, -101.4], [-172, -101.4], [-150, -101.2], [-135, -100.6], [-120, -99.8], [-100, -98.6], ...WEST_SHEETS, ...DRAIN_RAIL.slice(1), ...SOUTH_WALL.slice(1),
  // east side: F-Block's yard, round the sheds and the 2-wheeler parking, along its lane to the gate building
  [127.8, 62], ...EAST_YARD.wall.slice(1), pkAt(PARKING.w2, PARKING.v2), pkAt(PARKING.lane.u1 + 0.26, PARKING.v2), pkAt(PARKING.lane.u1 + 0.26, 1.4), [156.2, -110.8], [156.2, -120.5], [GX, -120.6],
];

export interface LampInfo { pos: THREE.Vector3; }

export interface CampusBuild {
  group: THREE.Group;
  collision: StaticCollision;
  lamps: LampInfo[];
  /**
   * Breakable gates. `panels` are the moving leaves (main gate: [OUT leaf (north lane), IN leaf (south lane)]),
   * `prismIds` their collision prisms (tag `gate:<id>`). `openOffset` is the unit direction along the gate line;
   * `openOffsets` (optional) gives a per-leaf slide vector (each leaf slides away from the median into its pillar).
   */
  gates: Map<string, GateVisual>;
  roadPolys: V2[][];
  lawnPolys: V2[][];
  updatables: ((dt: number, t: number) => void)[];
  /** shrubs, beds and pot plants: update() before every frame (Game.ts) */
  plants: PlantField;
}

/** Flat ground, left open over BE's basement (the void behind the lobby looks down into it, src/world/be/) and over GJB's sports hall dug out under the Quad. `o`: origin of the mesh. */
function openGroundGeometry(poly: V2[], y: number, uvScale: number, o: V2 = [0, 0], more: V2[][] = []): THREE.BufferGeometry {
  const [s0, s1, d0, d1] = BE_VOID[0], holes: V2[][] = [[bePt(s0, d0), bePt(s1, d0), bePt(s1, d1), bePt(s0, d1)], GJB_PIT.poly, ...more], b = new GeoBuffer(), v2 = (l: V2[]) => l.map(([x, z]) => new THREE.Vector2(x, z));
  const P = v2(poly), H = holes.map(v2); // triangulateShape wants the outline anticlockwise and the holes clockwise
  if (THREE.ShapeUtils.isClockWise(P)) P.reverse();
  for (const h of H) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
  const all = [P, ...H].flat();
  for (const p of all) b.vert(p.x - o[0], y, p.y - o[1], 0, 1, 0, p.x / uvScale, -p.y / uvScale);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(P, H)) { const up = (all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[j].y - all[i].y) * (all[k].x - all[i].x) < 0; if (up) b.tri(i, j, k); else b.tri(i, k, j); }
  return b.toGeometry();
}

/** Strip along a polyline as a flat ribbon (roads / paths). along=true: u runs along the path (metres/uvScale), v across. */
function addStrip(buf: GeoBuffer, pts: V2[], width: number, y: number, uvScale: number, along = false): V2[] {
  const { left, right } = polylineToStrip(pts, width);
  const base = buf.vertexCount;
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (along) {
      buf.vert(left[i][0], y, left[i][1], 0, 1, 0, s / uvScale, 0);
      buf.vert(right[i][0], y, right[i][1], 0, 1, 0, s / uvScale, width / uvScale);
    } else {
      buf.vert(left[i][0], y, left[i][1], 0, 1, 0, left[i][0] / uvScale, -left[i][1] / uvScale);
      buf.vert(right[i][0], y, right[i][1], 0, 1, 0, right[i][0] / uvScale, -right[i][1] / uvScale);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const a = base + i * 2;
    const l0 = left[i], r0 = right[i], r1 = right[i + 1];
    const cross = (r0[0] - l0[0]) * (r1[1] - l0[1]) - (r0[1] - l0[1]) * (r1[0] - l0[0]);
    if (cross < 0) buf.quad(a, a + 1, a + 3, a + 2); else buf.quad(a, a + 2, a + 3, a + 1);
  }
  return [...left, ...right.slice().reverse()];
}

export class CampusBuilder {
  private group = new THREE.Group();
  private collision = new StaticCollision();
  private lamps: LampInfo[] = [];
  private roadPolys: V2[][] = [];
  private lawnPolys: V2[][] = [];
  private gates: CampusBuild['gates'] = new Map();
  private kit!: WorldKit;
  private signs!: SignUVs;
  /** Points along an entry-road lane divider (angle-parked scooters). The 2026 entry road has no divider: stays empty. */
  medianPts: V2[] = [];

  constructor(private tex: WorldTextures, private trees: TreeSystem, private quality: { treeDensity: number; viewDistance: number }) {}

  /** Per-stage build timings (ms), for profiling. */
  timings: Record<string, number> = {};

  build(): CampusBuild {
    this.group.name = 'campus';
    let t = performance.now();
    const lap = (k: string) => { const n = performance.now(); this.timings[k] = Math.round(n - t); t = n; };
    this.kit = new WorldKit(this.group, this.collision, this.tex);
    this.kit.addTree = (sp, x, z, s, collide = true, tint) => this.addTree(sp, x, z, s, collide, tint, true);
    const bSigns = BUILDINGS.filter((b) => b.sign).map((b) => ({ id: b.id, text: b.sign!.text, sub: b.sign!.sub, color: b.sign!.color ?? '#1f2b45' }));
    this.signs = drawSigns(this.kit.atlas, bSigns);
    lap('signs');
    this.buildGround(); lap('ground');
    this.buildRoads(); lap('roads');
    this.buildBuildings(); lap('buildings');
    this.buildWalls(); lap('walls');
    buildLandmarksAll(this.kit, this.signs, this.gates); lap('landmarks');
    buildGJBC(this.kit, this.signs); lap('gjbc');
    buildLandscape(this.kit); lap('landscape');
    this.group.add(buildCity(this.kit)); lap('city');
    this.buildLamps(); lap('lamps');
    this.placeTrees(); lap('treePlacement');
    this.bakeSite(); lap('site');
    placeAftermath();
    const stains = this.tex.stains && buildStains(this.tex.stains);
    if (stains) this.group.add(stains);
    this.group.add(buildPowerLines(this.kit, streetWires));
    this.kit.flush(); lap('flush');
    this.group.add(this.kit.plants.build(this.quality.viewDistance)); lap('plants');
    if (import.meta.env.DEV) this.group.userData.crowns = this.trees.crowns(); // tools/test/treewall.mjs
    this.group.add(this.trees.build({ viewDistance: this.quality.viewDistance })); lap('trees');
    return { group: this.group, collision: this.collision, lamps: this.lamps, gates: this.gates, roadPolys: this.roadPolys, lawnPolys: this.lawnPolys, updatables: this.kit.updatables, plants: this.kit.plants };
  }

  // -----------------------------------------------------------------------------------------------
  private buildGround(): void {
    const t = this.tex;
    // outside: red Bengaluru earth
    const soilMat = groundMaterial('soil', { color: 0xd8c8b8, soil: t.soil, city: citySoil() });
    const size = 2400;
    const e = size / 2, soil = new THREE.Mesh(openGroundGeometry([[60 - e, -40 - e], [60 + e, -40 - e], [60 + e, -40 + e], [60 - e, -40 + e]], 0, 5, [60, -40]), soilMat);
    soil.position.set(60, 0, -40);
    soil.receiveShadow = true;
    soil.matrixAutoUpdate = false; soil.updateMatrix();
    // stays flat: src/world/terrain.ts covers the raised ground with its own soil surface in this material
    soil.name = 'ground:soil'; soil.userData.noTerrain = true; soil.userData.terrainOverlay = { y: 0, uv: 5 };
    soil.material.polygonOffset = true; soil.material.polygonOffsetFactor = 0.5; soil.material.polygonOffsetUnits = 2; // the lowest layer: anything laid on it wins
    this.group.add(soil);

    // campus paved ground (interlocking pavers)
    const paverMat = groundMaterial('interlock');
    paverMat.polygonOffset = true; paverMat.polygonOffsetFactor = -1; paverMat.polygonOffsetUnits = -1;
    const campus = new THREE.Mesh(openGroundGeometry(CAMPUS_GROUND, 0.02, 2.2, [0, 0], [GJB_AUDI_ROOMS]), paverMat);
    campus.receiveShadow = true;
    campus.matrixAutoUpdate = false; campus.updateMatrix();
    campus.name = 'ground:campus'; campus.userData.noTerrain = true; campus.userData.terrainOverlay = { poly: CAMPUS_GROUND, y: 0.02, uv: 2.2 };
    this.group.add(campus);

    const off = (m: THREE.Material, f: number) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f; return m; };
    const grassMat = off(groundMaterial('lawn'), -2);
    const grassEMat = off(groundMaterial('lawn', { color: new THREE.Color(1.5, 1.5, 0.95) }), -2); // the watered lawn before GJB is a brighter, yellower green than the rest (GJB tour 1:17–1:26)
    const concMat = off(groundMaterial('slab'), -2);
    const concOver = off(groundMaterial('slab', { color: new THREE.Color(1.22, 1.13, 0.99), bare: 0.85 }), -6); // poured over the road: sandy, unwashed
    const concBare = off(groundMaterial('slab', { color: new THREE.Color(1.16, 1.15, 1.12), bare: 0.95 }), -2); // yards of the hostels (2026): one grey surface, dusty
    const paver2 = off(groundMaterial('interlock', { color: 0xf2e6d6 }), -2);
    const pinkMat = off(groundMaterial('interlock', { color: new THREE.Color(1.75, 1.5, 1.42) }), -2); // small pinkish pavers, dusty
    const blockMat = off(groundMaterial('interlock', { color: new THREE.Color(1.5, 1.72, 1.98) }), -4); // grey concrete blocks
    const barcodeMat = off(groundMaterial('plaza'), -3);
    const greyMat = off(groundMaterial('grey'), -3);
    const buffMat = off(groundMaterial('grey', { color: new THREE.Color(1.5, 1.42, 1.28) }), -3);
    const beigeMat = off(groundMaterial('grey', { color: new THREE.Color(1.95, 1.72, 1.3) }), -3); // the garden's paths: cream concrete pavers (GJB tour 1:10, 2025 tour 15:10)
    const dugMat = off(groundMaterial('soil', { color: new THREE.Color(1.5, 1.72, 1.9), soil: t.soil, bare: 0.8 }), -2);
    const redMat = off(groundMaterial('soil', { color: new THREE.Color(1.22, 0.98, 0.86), soil: t.soil, bare: 0.62 }), -2); // the hostel's flower beds
    const marbleMat = off(groundMaterial('marble'), -2);
    const bufs = new Map<string, { buf: GeoBuffer; mat: THREE.Material }>();
    const get = (k: string, mat: THREE.Material) => { let e = bufs.get(k); if (!e) bufs.set(k, (e = { buf: new GeoBuffer(), mat })); return e.buf; };
    const pathIds = new Set(PATHS.map((p) => p.id));
    // what holds the edge of loose ground: a wall, a low parapet, a building's foot
    const lines = [...WALLS.map((w) => w.pts), F_COURT.parapet, F_COURT.ramp, ...BUILDINGS.filter((b) => (b.base ?? 0) < 0.5).map((b) => [...b.poly, b.poly[0]])];
    const firm = (x: number, z: number) => lines.some((l) => l.some((p, i) => i > 0 && distToSegment(x, z, l[i - 1][0], l[i - 1][1], p[0], p[1]) < 0.4));
    get('mat', off(new THREE.MeshStandardMaterial({ color: 0x2b2c2d, roughness: 0.92 }), -8)).flatPoly(BE_MAT, 0.085);
    for (const a of AREAS) {
      if (a.id && pathIds.has(a.id)) continue;
      switch (a.kind) {
        case 'lawn': { const east = !!a.id?.startsWith('east_'); const q = a.loose ? frayed(a.poly, firm) : a.poly; get(east ? 'lawnE' : 'lawn', east ? grassEMat : grassMat).flatPoly(q, a.y ?? 0.045, undefined, 3.5); this.lawnPolys.push(q); break; }
        case 'concrete':
          if (a.over) get('concOver', concOver).flatPoly(a.poly, 0.075, undefined, 4);
          else if (a.bare) get('concBare', concBare).flatPoly(a.poly, 0.04, undefined, 4);
          else get('conc', concMat).flatPoly(a.poly, 0.04, undefined, 4);
          break;
        case 'granite': this.kit.buf('polished', polyCentroid(a.poly)[0], polyCentroid(a.poly)[1]).flatPoly(a.poly, 0.045, col('#aeafab'), 2); break;
        case 'plaza': get('barcode', barcodeMat).flatPoly(a.poly, 0.05, undefined, 6); break;
        case 'greypaver': get('grey', greyMat).flatPoly(a.poly, 0.05, undefined, 6); break;
        case 'beigeslab': get('beige', beigeMat).flatPoly(a.poly, 0.05, undefined, 6); break;
        case 'buffpaver': get('buff', buffMat).flatPoly(a.poly, 0.05, undefined, 6); break;
        case 'blocks': get('blocks', blockMat).flatPoly(a.poly, 0.065, undefined, 2.2); break;
        case 'soil': get('soil', dugMat).flatPoly(a.loose ? frayed(a.poly, firm, 0.2, 0.12) : a.poly, a.loose ? 0.048 : 0.04, undefined, 4); break; // trodden and washed out over the paving
        case 'redsoil': moundPoly(get('redsoil', redMat), a, 4); break;
        case 'pinkpaver': get('pink', pinkMat).flatPoly(a.poly, a.y ?? 0.04, undefined, 2.2); break;
        case 'marble': get('marble', marbleMat).flatPoly(a.poly, 0.05, undefined, 2); break;
        default: get('paver', paver2).flatPoly(a.poly, a.y ?? 0.04, undefined, 2.2); break;
      }
    }
    // pedestrian paths: pavers laid across the path (u along)
    for (const p of PATHS) {
      if (p.surface === 'plaza') addStrip(get('barcodePath', barcodeMat), p.pts, p.width, 0.055, 6, true);
      else if (p.surface === 'greypaver') addStrip(get('greyPath', greyMat), p.pts, p.width, 0.055, 6, true);
      else if (p.surface === 'buffpaver') addStrip(get('buff', buffMat), p.pts, p.width, 0.055, 6, true);
      else addStrip(get('paverPath', paver2), p.pts, p.width, 0.05, 2.2);
    }
    for (const [k, e] of bufs) {
      const m = new THREE.Mesh(e.buf.toGeometry(), e.mat);
      m.receiveShadow = true; m.name = `ground:${k}`;
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
    }
  }

  /** Surface map for the weathered ground: dirt along kerbs / walls / building feet, litter under trees, lawns, roofs. */
  private bakeSite(): void {
    const edges: Parameters<typeof bakeSiteMap>[0]['edges'] = [];
    for (const r of ROADS) for (const s of [-1, 1]) edges.push({ pts: samplePolyline(r.pts, 2, s * (r.width / 2), 0).map((q) => q.p), half: 0.55, k: 1 });
    for (const p of PATHS) for (const s of [-1, 1]) edges.push({ pts: samplePolyline(p.pts, 2, s * (p.width / 2), 0).map((q) => q.p), half: 0.3, k: 0.75 });
    for (const w of WALLS) edges.push({ pts: w.pts, half: 1.0, k: 1 });
    const roofs: V2[][] = [GJB_AUDI_ROOMS, ...INTERIOR_ZONES];
    for (const b of BUILDINGS) {
      const base = b.base ?? 0;
      if (base < 0.5 || b.shell) edges.push({ pts: b.poly, closed: true, half: 0.7, k: 0.95 });
      if (base < 12) roofs.push(b.poly); // under roofs and inside: no litter, no weeds
    }
    for (const a of AREAS) edges.push({ pts: a.poly, closed: true, half: 0.25, k: 0.6 });
    const B = CAMPUS_BOUNDS;
    // asked a million times: look at the outline only inside its box
    const raised = AREAS.filter((a) => a.y).map((a) => ({ a, b: polyBounds(a.poly) }));
    const height = (x: number, z: number): number => {
      let y = 0, found = false, mound: (typeof AREAS)[number] | undefined;
      for (const { a, b } of raised) {
        if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ || (found && !a.mound) || !pointInPoly(x, z, a.poly)) continue;
        if (!found) { y = a.y ?? 0; found = true; }
        if (a.mound) { mound = a; break; }
      }
      return liftY(x, z, y) + y + moundAt(mound, x, z);
    };
    bakeSiteMap({ bounds: { minX: B.minX - 8, minZ: B.minZ - 30, maxX: B.maxX + 8, maxZ: B.maxZ + 8 }, edges, lawns: this.lawnPolys, roofs, trees: this.trees.crowns(), paths: PATHS, height });
    for (const m of buildGroundCover()) this.group.add(m);
  }

  // -----------------------------------------------------------------------------------------------
  private buildRoads(): void {
    const t = this.tex;
    // weathered pale asphalt; strips use along-road UVs (u = s / width, v = 0..1 across) for lane-aware wear
    const asphaltMat = groundMaterial('asphalt', { lanes: 2 });
    asphaltMat.polygonOffset = true; asphaltMat.polygonOffsetFactor = -4; asphaltMat.polygonOffsetUnits = -4;
    const asphalt = new Chunked({}, 256);
    const strips: V2[][] = [];
    ROADS.forEach((r, ri) => {
      const c = polyCentroid(r.pts);
      // 'paver' roads run over an area's paving: only their outline counts
      const strip = addStrip(r.kind === 'paver' ? new GeoBuffer() : asphalt.get('road', c[0], c[1]), r.pts, r.width, 0.058 + ri * 0.0004, r.width, true); // where two meet, the later one lies on top
      strips.push(strip);
      this.roadPolys.push(strip);
    });
    // the gate's apron (the curved planter and the low gate building stand on its north part, gate.ts) and the drive behind BE
    for (const ap of APRONS) { asphalt.get('road', ap[0][0], ap[0][1]).flatPoly(ap, 0.066, undefined, 6); strips.push(ap); this.roadPolys.push(ap); }
    // kerbs: alternating black & white 0.5 m blocks (textured strip), broken where another road crosses
    const inOther = (x: number, z: number, self: number) => strips.some((s, i) => i !== self && pointInPoly(x, z, s));
    ROADS.forEach((r, ri) => {
      if (!r.kerb) return;
      const own = (x: number, z: number) => r.pts.some((p, i) => i > 0 && distToSegment(x, z, r.pts[i - 1][0], r.pts[i - 1][1], p[0], p[1]) < r.width / 2 + 0.04); // the inner kerb of a sharp bend crosses itself
      for (const side of [-1, 1]) {
        const samples = samplePolyline(r.pts, 0.5, side * (r.width / 2 + 0.1), 0.25);
        let run: V2[] = [];
        let bare = false;
        const flush = () => { if (run.length > 1) this.kerbStrip(run, bare ? 'concrete' : 'kerb'); run = []; };
        for (const s of samples) {
          if (own(s.p[0], s.p[1]) || inOther(s.p[0], s.p[1], ri) || KERB_GAPS.some((g) => pointInPoly(s.p[0], s.p[1], g))) { flush(); continue; }
          const b = !!r.plainKerb && pointInPoly(s.p[0], s.p[1], r.plainKerb);
          if (b !== bare) { const last = run[run.length - 1]; flush(); bare = b; if (last) run.push(last); }
          run.push(s.p);
        }
        flush();
      }
    });
    asphalt.build(this.group, () => asphaltMat, { cast: false, receive: true });
  }

  /**
   * Black & white painted kerb along a polyline: separate precast blocks (one per 0.5 m) with a bevelled top edge, open
   * joints and a few millimetres of settlement each. uv = (block number + position in the block, height up the face);
   * paint, wear and chips come from kerbMaterial() (surfaces/detail.ts).
   */
  private kerbStrip(pts: V2[], key: 'kerb' | 'concrete' = 'kerb', h = 0.18): void {
    const buf = this.kit.buf(key, pts[0][0], pts[0][1]), white = col(key === 'kerb' ? '#ffffff' : '#a39d92'), hw = 0.1, J = 0.012;
    // profile across the kerb: [offset, height, normal across, normal up, v]
    const prof: [number, number, number, number, number][] = [[-hw, 0, -1, 0, 0], [-hw + 0.008, h - 0.035, -0.96, 0.28, 0.8], [-hw + 0.035, h, -0.28, 0.96, 1], [hw - 0.035, h, 0.28, 0.96, 1], [hw - 0.008, h - 0.035, 0.96, 0.28, 0.8], [hw, 0, 1, 0, 0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.02) continue;
      const tx = dx / l, tz = dz / l, nx = -tz, nz = tx, q = hash2(a[0] * 3.1, a[1] * 5.7), q2 = hash2(a[1] * 2.3, a[0] * 7.9);
      const dy0 = (q - 0.5) * 0.014, dy1 = dy0 + (q2 - 0.5) * 0.012, off = (q2 - 0.5) * 0.014, rows: number[] = [];
      for (const [s, dy, sink] of [[0, dy0, 0.035], [J, dy0, 0], [l - J, dy1, 0], [l, dy1, 0.035]] as [number, number, number][]) {
        rows.push(buf.vertexCount);
        for (const [o, y, on, up, v] of prof) {
          const w = o * (1 - sink * 1.6) + off, x = a[0] + tx * s + nx * w, z = a[1] + tz * s + nz * w;
          buf.vert(x, y ? y + dy - (sink ? sink * 0.55 : 0) : 0.0, z, nx * on, up, nz * on, i + s / l, v, white);
        }
      }
      for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) buf.quad(rows[r] + k, rows[r] + k + 1, rows[r + 1] + k + 1, rows[r + 1] + k);
      for (const end of [i === 0 ? -1 : 0, i === pts.length - 2 ? 1 : 0]) { // the run's first and last block show their end face
        if (!end) continue;
        const s = end < 0 ? 0.01 : l - 0.01, dy = end < 0 ? dy0 : dy1, v = prof.map(([o, y, , , h]) => buf.vert(a[0] + tx * s + nx * (o + off), y ? y + dy : 0, a[1] + tz * s + nz * (o + off), tx * end, 0, tz * end, i + 0.3 + (o + hw), h, white));
        for (let k = 1; k < 5; k++) end < 0 ? buf.tri(v[0], v[k + 1], v[k]) : buf.tri(v[0], v[k], v[k + 1]);
      }
    }
  }

  // -----------------------------------------------------------------------------------------------
  private buildBuildings(): void {
    const t = this.tex;
    const facades = new Chunked({ facade: true });
    const roofs = new Chunked({});
    const soffits = new Chunked({});
    const cabins = new Chunked({ color: true }, 256);
    const tanks: THREE.Matrix4[] = [];
    const solar: THREE.Matrix4[] = [];

    const buildOne = (b: BuildingDef, seed: number) => {
      const floorH = b.floorH ?? 3.7;
      const base = b.base ?? 0;
      const top = b.top ?? floorH * b.floors;
      const height = top - base;
      const parapet = b.roof?.parapet ?? (b.style === 'service' ? 0.6 : base > 0 && base < 10 && b.style !== 'gjbc' && b.style !== 'gjbcQuad' ? 0.6 : 1.1);
      const c = polyCentroid(b.poly);
      if (b.custom) { // outside built by its own module below
        if (b.collide !== false) this.collision.addPolygon(b.poly, height + (b.roof?.parapet ?? 1.1), 'concrete', `bld:${b.id}`, base);
        if (b.sign) this.buildingSign(b, top);
        return;
      }
      // shells: walls only, minus the listed (internal) edges, matched by their midpoints whatever the winding
      const edgeSet = (ids?: number[]) => {
        const mids = (ids ?? []).map((i) => { const a = b.poly[i], q = b.poly[(i + 1) % b.poly.length]; return [(a[0] + q[0]) / 2, (a[1] + q[1]) / 2]; });
        return mids.length ? (a: V2, q: V2) => mids.some(([mx, mz]) => Math.hypot((a[0] + q[0]) / 2 - mx, (a[1] + q[1]) / 2 - mz) < 0.02) : undefined;
      };
      const skipEdge = edgeSet(b.shell?.skip ?? b.skip), plainEdge = edgeSet(b.plain);
      extrudeBuilding(b.poly, { base, height, floorH, floors: b.floors, seed, parapet, bottom: base > 0 && !b.shell, roof: !b.shell, skipEdge }, facades.get(b.style, c[0], c[1]), roofs.get('roof', c[0], c[1]), soffits.get(b.soffit ?? 'grey', c[0], c[1]));
      if (b.shell) return; // the hand-built interior adds the roof, ledges and collision
      const ledge = this.kit.buf('stone', c[0], c[1]);
      // no ledges / bands on faces that front a neighbouring building or an enterable interior (they would poke through)
      const exposed = (a: V2, q: V2, nx: number, nz: number) => {
        if (plainEdge?.(a, q)) return false;
        const mx = (a[0] + q[0]) / 2 + nx * 0.3, mz = (a[1] + q[1]) / 2 + nz * 0.3;
        if (INTERIOR_ZONES.some((z) => pointInPoly(mx, mz, z))) return false;
        return !BUILDINGS.some((o) => o !== b && (o.base ?? 0) < top && (o.top ?? (o.floorH ?? 3.7) * o.floors) > base && pointInPoly(mx, mz, o.poly));
      };
      const floorYs = (n: number) => Array.from({ length: Math.max(0, n) }, (_, f) => base + (f + 1) * floorH);
      if (b.style === 'hostel') addLedgesAt(b.poly, floorYs(b.floors - 1), 0.45, 0.22, ledge, FACADE_STYLES.hostel.band, 2, exposed);
      else if (b.style === 'oldCream') addLedgesAt(b.poly, floorYs(b.floors - 1), 0.5, 0.15, ledge, col('#e6e1d8'), 2, exposed);
      const clear = (x: number, z: number, y: number) => !INTERIOR_ZONES.some((q) => pointInPoly(x, z, q)) && !BUILDINGS.some((q) => q !== b && (q.base ?? 0) < y && (q.top ?? (q.floorH ?? 3.7) * q.floors) > y && pointInPoly(x, z, q.poly));
      buildFacadeDetail(this.kit, b.poly, { style: b.style, base, top, floorH, seed, parapet, coping: true, exposed, clear });
      if (b.roof && (base === 0 || b.roof.tanks)) roofClutter(b.poly, top, seed, b.roof, tanks, solar, cabins.get('cabin', c[0], c[1]), col('#e2ddd2'));
      if (b.roof?.skylights) {
        for (const [sx, sz, sw, sd] of b.roof.skylights) {
          const skyBuf = roofs.get('skylight', sx, sz);
          for (let k = 0; k < Math.floor(sd / 2); k++) skyBuf.box(sx + sw / 2, top + 0.5, sz + k * 2 + 1, sw, 1.0, 1.7, 0, undefined, 0.5);
        }
      }
      if (b.collide !== false) this.collision.addPolygon(b.poly, height + parapet, 'concrete', `bld:${b.id}`, base);
      if (b.sign) this.buildingSign(b, top);
    };
    BUILDINGS.forEach((b, i) => buildOne(b, i * 17 + 3));
    const shell: ShellCtx = { kit: this.kit, facades, roofs, soffits, solar, tanks };
    buildBEShell(shell, this.signs);
    buildTransformerYard(this.kit, this.signs);
    buildFBlock(shell, this.signs);
    buildGBlock(shell, this.signs);
    buildSouthHall(shell);
    buildOpera(this.kit);
    buildBENorth(shell);
    buildBackGate(shell, this.signs);
    buildHostel(shell, this.signs); GeoBuffer.indoors(() => buildHostelRooms(this.kit, this.signs));
    buildSouthBlocks(shell, this.signs); GeoBuffer.indoors(() => buildCanteen(this.kit));
    buildMRDShell(shell, this.signs);
    buildAdmissionHall(this.kit); // enterable ground floor of the gate building (admission_g is its walls-only shell)
    // (the MRD atrium skylight lantern, MRD_DRUM, sits on the atrium roof and is built with the interior in mrd.ts)

    const styleMats = new Map<string, THREE.Material>();
    const matFor = (k: string): THREE.Material => {
      const key = k.replace(':glass', ''); // (strips of BE with rooms behind them: same look, a mesh of their own)
      let m = styleMats.get(key);
      if (!m) styleMats.set(key, (m = facadeMaterial(key as FacadeStyle | 'house', t.plaster)));
      // the plain shell gives way to whatever is built in the same plane (piers, bands, copings), which would flicker with it
      m.polygonOffset = true; m.polygonOffsetFactor = 0.5; m.polygonOffsetUnits = 3;
      return m;
    };
    facades.build(this.group, matFor, (k) => ({ cast: !k.endsWith(':glass'), receive: true }));
    const roofMat = roofMaterial(t.concrete);
    roofMat.polygonOffset = true; roofMat.polygonOffsetFactor = 0.75; roofMat.polygonOffsetUnits = 5;
    const skylightMat = new THREE.MeshStandardMaterial({ color: 0x2a3d4f, roughness: 0.1, metalness: 0.8 });
    roofs.build(this.group, (k) => (k === 'skylight' ? skylightMat : roofMat), { cast: true, receive: true });
    const soffitMats: Record<string, THREE.Material> = {
      wood: pbrMaterial(t.plaster, { color: 0x6b4a36, roughness: 0.6, normalScale: 0.2 }),
      red: pbrMaterial(t.plaster, { color: 0x7e4a34, roughness: 0.6, normalScale: 0.2 }),
      // board-formed concrete, no AO map, with a cool boost: a soffit faces down, so it only sees the warm ground half
      // of the hemisphere light (0.50, 0.42, 0.33) and the brown env ground; on the stained roof concrete
      // (concrete_floor_02, its ARM map as AO) that read dark brown (the Law terrace canopy). Reads light grey now.
      grey: pbrMaterial({ ...t.concreteWall, arm: null }, { color: new THREE.Color(1.9, 2.3, 3.6), roughness: 0.85, normalScale: 0.4 }),
    };
    soffits.build(this.group, (k) => soffitMats[k] ?? soffitMats.grey, { cast: false, receive: true });
    cabins.build(this.group, () => { const m = pbrMaterial(t.plaster, { roughness: 0.9 }); m.vertexColors = true; return m; }, { cast: true, receive: true });

    const tankGeo = new THREE.CylinderGeometry(1, 0.94, 1, 12, 1).translate(0, 0.5, 0);
    const tankMesh = new THREE.InstancedMesh(tankGeo, new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.55 }), tanks.length);
    tanks.forEach((m, i) => tankMesh.setMatrixAt(i, m));
    tankMesh.castShadow = true; tankMesh.receiveShadow = true;
    tankMesh.computeBoundingSphere();
    this.group.add(tankMesh);
    if (solar.length) {
      const solarMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x1b2a4a, roughness: 0.2, metalness: 0.7 }), solar.length);
      solar.forEach((m, i) => solarMesh.setMatrixAt(i, m));
      solarMesh.castShadow = true;
      solarMesh.computeBoundingSphere();
      this.group.add(solarMesh);
    }
  }

  private buildingSign(b: BuildingDef, top: number): void {
    const s = b.sign!;
    const uv = this.signs.building.get(b.id);
    if (!uv) return;
    const p = normalizeWinding(b.poly);
    const orig = b.poly;
    const oa = orig[s.edge % orig.length], ob = orig[(s.edge + 1) % orig.length];
    const mid: V2 = [(oa[0] + ob[0]) / 2, (oa[1] + ob[1]) / 2];
    let best = 0, bd = Infinity;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], c = p[(i + 1) % p.length];
      const d = Math.hypot((a[0] + c[0]) / 2 - mid[0], (a[1] + c[1]) / 2 - mid[1]);
      if (d < bd) { bd = d; best = i; }
    }
    const a = p[best], c = p[(best + 1) % p.length];
    const dx = c[0] - a[0], dz = c[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = -dz / len, nz = dx / len;
    const w = s.w ?? Math.min(len * 0.8, s.text.length * 1.0 + 2);
    const h = s.sub ? w * 0.25 : w * 0.17;
    const y = s.y ?? Math.max(top - h / 2 - 0.4, h / 2 + 2.6);
    const o = 0.06 + (s.offset ?? 0) * 0.1;
    this.kit.signQuad(uv, (a[0] + c[0]) / 2 + nx * o, y, (a[1] + c[1]) / 2 + nz * o, w, h, nx, nz, true);
  }

  // -----------------------------------------------------------------------------------------------
  private buildWalls(): void {
    const stoneMat = pbrMaterial(this.tex.stone, { macro: 0.3 });
    const plasterMat = pbrMaterial(this.tex.plaster, { color: 0xf2f0ea });
    const hoardMat = sheetMaterial({ color: '#2f6fa7', height: 3.2, bands: [[0.48, 0.74, '#e6e4de'], [-1, 0.48, '#d8a51f']] });
    const copingMat = pbrMaterial(this.tex.concrete, { color: 0xd8d4cc });
    const stone = new GeoBuffer(), plaster = new GeoBuffer(), hoard = new GeoBuffer(), coping = new GeoBuffer(), corten = new GeoBuffer({ color: true });
    for (const w of WALLS) {
      for (let i = 1; i < w.pts.length; i++) {
        const a = w.pts[i - 1], b = w.pts[i];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        const rot = Math.atan2(-dz, dx);
        const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
        if (w.kind === 'corten') {
          // rust panels + green mesh panels (texture), both faces, dark cap
          corten.wallQuad(a, b, 0, w.height, col('#ffffff'), 1, true);
          const nx = -dz / len, nz = dx / len;
          for (const s of [0.16, -0.16]) corten.wallQuad([a[0] + nx * s, a[1] + nz * s], [b[0] + nx * s, b[1] + nz * s], 0, w.height, col('#ffffff'), 1, true);
          this.kit.segBox('metal', a, b, w.height, w.height + 0.08, 0.4, col('#2a211b'));
          this.collision.addSegment(a, b, 0.4, w.height + 0.2, 'metal', 'wall');
          continue;
        }
        if (w.kind === 'fence' || w.kind === 'railing') { // see-through, drawn by their owners (backGate.ts, gblock.ts)
          for (let k = 0, n = Math.max(1, Math.ceil(len / 3)); k < n; k++) this.collision.addSegment([a[0] + (dx * k) / n, a[1] + (dz * k) / n], [a[0] + (dx * (k + 1)) / n, a[1] + (dz * (k + 1)) / n], 0.3, w.height + 0.2, 'metal', 'wall');
          continue;
        }
        const buf = w.kind === 'stone' ? stone : w.kind === 'hoarding' ? hoard : plaster;
        const th = w.kind === 'hoarding' ? 0.12 : 0.45;
        if (w.tint) this.kit.segBox('white', a, b, 0, w.height, th, col(w.tint), 0, 0, 0.33);
        else buf.box(cx, w.height / 2, cz, len + th, w.height, th, rot, undefined, w.kind === 'stone' ? 0.5 : w.kind === 'hoarding' ? 1 : 0.33);
        if (w.kind !== 'hoarding') coping.box(cx, w.height + 0.06, cz, len + 0.6, 0.12, 0.6, rot, undefined, 0.5);
        // collision in ≤ 3 m pieces, so each piece stands at the ground height where it is (src/world/terrain.ts lifts
        // prisms by their centre, and the Ring Road wall steps down where the raised PES Lawn ends)
        const pieces = Math.max(1, Math.ceil(len / 3));
        for (let k = 0; k < pieces; k++) {
          const pa: V2 = [a[0] + (dx * k) / pieces, a[1] + (dz * k) / pieces], pb: V2 = [a[0] + (dx * (k + 1)) / pieces, a[1] + (dz * (k + 1)) / pieces];
          if (w.kind === 'hoarding') this.collision.addSegment(pa, pb, 0.4, w.height + 0.2, 'metal', 'wall');
          else {
            // walkable top at the coping; WALLS run with the outside on the left, so (−dz, dx) is the outward normal
            const id = this.collision.addSegment(pa, pb, th, w.height + 0.12, 'concrete', 'boundary');
            this.collision.setLip(id, -dz / len, dx / len);
          }
        }
        if (w.kind === 'stone') {
          const n = Math.floor(len / 4);
          for (let k = 0; k <= n; k++) {
            const f = n ? k / n : 0;
            buf.box(a[0] + dx * f, w.height / 2 + 0.1, a[1] + dz * f, 0.7, w.height + 0.2, 0.7, rot, undefined, 0.5);
          }
          // a pier where the ground under the wall jumps to the raised level, and the wall with it
          const X = TERRAIN.orrX0, f = (X - 0.28 - a[0]) / dx;
          if (f > 0 && f < 1) { const z = a[1] + dz * f, h = TERRAIN.h + w.height + 0.16; buf.box(X - 0.28, h / 2, z, 0.54, h, 1.1, 0, undefined, 0.5); coping.box(X - 0.3, h + 0.05, z, 0.56, 0.1, 1.2, 0, undefined, 0.5); }
        }
      }
    }
    const cortenMat = this.kit.material('corten') as THREE.MeshStandardMaterial;
    cortenMat.map!.repeat.set(1 / 6, 1 / 3.2);
    for (const [buf, mat] of [[stone, stoneMat], [plaster, plasterMat], [hoard, hoardMat], [coping, copingMat], [corten, cortenMat]] as [GeoBuffer, THREE.Material][]) {
      if (!buf.vertexCount) continue;
      const m = new THREE.Mesh(buf.toGeometry(), mat);
      m.castShadow = true; m.receiveShadow = true;
      m.matrixAutoUpdate = false; m.updateMatrix();
      this.group.add(m);
    }
  }

  // -----------------------------------------------------------------------------------------------
  /** The mouth of the small road to the two-wheeler parking stays free of posts. */
  private onScooterRoad(x: number, z: number): boolean {
    const r = ROADS.find((q) => q.id === 'scooter_rd')!;
    return r.pts.some((p, i) => i > 0 && distToSegment(x, z, r.pts[i - 1][0], r.pts[i - 1][1], p[0], p[1]) < r.width / 2 + 0.5);
  }

  private buildLamps(): void {
    const pole = col('#3a3e43');
    const pools: THREE.Vector3[] = [];
    // pole and both arms have to stand over ground of one height: across an edge of the terrain the arms would be lifted without the pole
    const level = (x: number, z: number, dx: number, dz: number) => [-1.35, -0.6, 0.6, 1.4].every((d) => Math.abs(liftY(x + dx * d, z + dz * d) - liftY(x, z)) < 0.06);
    const place = (x: number, z: number, dirX: number, dirZ: number) => {
      if (!level(x, z, dirX, dirZ)) {
        const k = [0.8, -0.8, 1.6, -1.6, 2.4, -2.4].find((d) => level(x - dirZ * d, z + dirX * d, dirX, dirZ));
        if (k !== undefined) { x -= dirZ * k; z += dirX * k; } else if (level(x, z, -dirZ, dirX)) [dirX, dirZ] = [-dirZ, dirX];
      }
      if (this.collision.blocked(x, z, 0.45) || this.onScooterRoad(x, z) || this.underDeck(x, z, 0.3) || BUS_ROUTE.some((q, i) => i > 0 && distToSegment(x, z, BUS_ROUTE[i - 1][0], BUS_ROUTE[i - 1][1], q[0], q[1]) < 2.6)) return;
      const hx = x + dirX * 1.0, hz = z + dirZ * 1.0;
      lampPost(this.kit.buf('metal', x, z), x, z, dirX, dirZ, pole);
      this.kit.box('emissive', hx, 6.226, hz, 0.5, 0.012, 0.2, Math.atan2(-dirZ, dirX), col('#ffffff'));
      this.collision.addCircle(x, z, 0.12, 6.4, 'metal', 'lamp');
      const p = new THREE.Vector3(hx, 6.1, hz);
      this.lamps.push({ pos: p });
      pools.push(p);
    };
    for (const r of ROADS) {
      if (r.kind !== 'asphalt' || r.id === 'bus_bay') continue;
      for (const s of samplePolyline(r.pts, 24, r.width / 2 + 1.0, 6)) place(s.p[0], s.p[1], s.dir[1], -s.dir[0]);
    }
    for (const p of PATHS) {
      if (p.id === 'oat_footway') continue;
      const step = 20;
      const side = p.id === 'east_promenade' ? -1 : 1;
      for (const s of samplePolyline(p.pts, step, side * (p.width / 2 + 0.6), step / 2)) place(s.p[0], s.p[1], side * s.dir[1], -side * s.dir[0]);
    }
    for (let t = -80; t < 220; t += 30) {
      if (t === 130) continue; // the mouth of the gate's forecourt is open
      const p = orrPoint(t, ORR.serviceOffset - ORR.serviceWidth / 2 - 1.2);
      place(p[0], p[1], ORR_NORMAL[0], ORR_NORMAL[1]);
    }
    for (const [x, z, dx, dz] of YARD_LAMPS) place(x, z, dx, dz);
    for (const [x, z, dx, dz, floor = 0] of NIGHT_LIGHTS) {
      const y = floor + 4.7, hit = floor < 0 ? null : this.collision.raycast(x, y, z, -dx, 0, -dz, 2.6);
      if (!hit) { if (floor <= 0) place(x, z, dx, dz); continue; }
      // a flood lamp on a short bracket, turned with the wall it hangs on
      const n = Math.hypot(hit.nx, hit.nz) || 1, nx = hit.nx / n, nz = hit.nz / n, yaw = Math.atan2(-nz, nx);
      // B-Block's drawn wall stands behind its collision, the tech park's lowest floors in front of it
      const off = hit.tag === 'bld:bblock' ? -0.32 : !floor && hit.tag.startsWith('bld:gjb_techpark') ? 0.49 : 0, wx = hit.x + nx * off, wz = hit.z + nz * off;
      const b = this.kit.buf('metal', wx, wz), at = (d: number): [number, number] => [wx + nx * d, wz + nz * d];
      b.softBox(at(0.02)[0], y, at(0.02)[1], 0.04, 0.26, 0.16, yaw, pole, 0.5, 'y', 0.008); lampPipe(b, [[...at(0.03), y - 0.05], [...at(0.16), y + 0.1], [...at(0.3), y + 0.16], [...at(0.5), y + 0.165]].map(([p, q, h]) => [p, h, q]), [0.022, 0.022, 0.022, 0.022], 6, pole);
      lampHead(b, at(0.64)[0], y + 0.15, at(0.64)[1], nx, nz, 0.34, 0.42, 0.1, pole);
      this.kit.box('emissive', at(0.62)[0], y + 0.095, at(0.62)[1], 0.28, 0.02, 0.34, yaw, col('#ffffff'));
      const p = new THREE.Vector3(at(0.75)[0], y, at(0.75)[1]);
      this.lamps.push({ pos: p }); pools.push(p);
    }
    for (const p of this.kit.lampPoints) { this.lamps.push({ pos: p.clone() }); pools.push(p.clone()); }
    // lamp pools: baked into a world light map that every lit world material samples at night (materials.ts)
    setLampLights(pools);
  }

  // -----------------------------------------------------------------------------------------------
  /**
   * Tree: collision is always added (identical sim / nav at every quality level); only the visual instance is
   * thinned by `quality.treeDensity` (deterministic).
   */
  private addTree(sp: TreeSpecies, x: number, z: number, scale: number, collide = true, tint?: THREE.Color, planted = false): void { // collision and thinning follow `sp`
    if (this.crownInBe(x, z, scale)) return;
    scale = this.fitCrown(sp, x, z, scale, planted); if (!scale) return;
    if (collide) this.collision.addCircle(x, z, this.trees.trunkRadius(sp, scale), 4, 'wood', 'tree');
    const keep = sp === 'palm' || sp === 'cloud' || sp === 'frangipani' || sp === 'sapling' || sp === 'maroon' || sp === 'ficus' || sp === 'shade';
    if (!keep && hash2(x * 3.1, z * 2.7) > this.quality.treeDensity) return; // visual thinning only
    // the drawn species adds variety the layout does not name: neem among the copperpods, champa on the lawn, royal palms
    const h = hash2(z * 1.9, x * 5.3);
    const look: TreeSpecies = sp === 'copperpod' && h < 0.5 ? 'neem' : sp === 'rain' && h < 0.14 ? 'neem' : sp === 'sapling' && h < 0.4 ? 'champa' : sp === 'palm' && h < 0.3 ? 'royalpalm' : sp;
    this.trees.add(look, x, z, look === 'champa' ? scale * 1.1 : scale, hash2(x, z) * Math.PI * 2, this.treeBaseY(x, z), tint);
  }

  /** A crown grows no more than 0.9 m into a building: smaller beside a wall, and none where less than half would be left (0). */
  private fitCrown(sp: TreeSpecies, x: number, z: number, scale: number, planted: boolean): number {
    let d = Infinity;
    for (const b of BUILDINGS) {
      if ((b.top ?? b.floors * (b.floorH ?? 3.2)) < 4) continue;
      const P = b.poly, e = Math.min(...P.map((p, i) => { const q = P[(i + 1) % P.length]; return distToSegment(x, z, p[0], p[1], q[0], q[1]); }));
      d = Math.min(d, pointInPoly(x, z, P) ? -e : e);
    }
    const fit = (d + 0.9) / (CROWN[sp][0] * 1.05);
    return fit >= scale ? scale : fit >= scale * 0.5 ? fit : planted && d > 0 ? scale * 0.5 : 0;
  }

  /** BE is the one block with rooms behind its outer walls on every floor: no crown may reach through them. */
  private crownInBe(x: number, z: number, scale: number): boolean {
    const c = [[-18.5, 0], [18.5, 0], [18.5, 32], [-18.5, 32]].map(([s, d]) => bePt(s, d)); // (the entrance and a wing either side; fitCrown keeps the others out)
    return c.some((p, i) => { const q = c[(i + 1) % 4]; return distToSegment(x, z, p[0], p[1], q[0], q[1]) < 8.2 * scale + 0.4; });
  }

  /** Square soil pit with a thin concrete edge under a tree in a lawn or a paved yard (drawn just above either). */
  private treePit(x: number, z: number, s: number): void {
    const h = s / 2, b = this.kit.buf('stone', x, z);
    b.flatPoly([[x - h, z + h], [x + h, z + h], [x + h, z - h], [x - h, z - h]], 0.105, col('#5a4632'), 1.5);
    for (const [a, c] of [[[x - h, z - h], [x + h, z - h]], [[x + h, z - h], [x + h, z + h]], [[x + h, z + h], [x - h, z + h]], [[x - h, z + h], [x - h, z - h]]] as [V2, V2][]) {
      this.kit.segBox('stone', a, c, 0, 0.15, 0.13, col('#a9a7a1'), 0, 0.05);
    }
  }

  /** Trees planted in raised planters / on terraces stand on them: top of the solid (ground-based, ≤ 4 m) prism under the trunk. */
  private treeBaseY(x: number, z: number): number {
    let y = 0;
    for (const P of this.collision.prisms) {
      if (!P.enabled || P.base > 0.2 || P.height < 0.25 || P.height > 4) continue;
      if (x < P.minX || x > P.maxX || z < P.minZ || z > P.maxZ || P.tag === 'tree' || P.tag.startsWith('gate')) continue;
      let inside = false;
      for (let i = 0, j = P.n - 1; i < P.n; j = i++) {
        const xi = P.pts[i * 2], zi = P.pts[i * 2 + 1], xj = P.pts[j * 2], zj = P.pts[j * 2 + 1];
        if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      if (inside) y = Math.max(y, P.base + P.height);
    }
    return y;
  }

  /** 1 m raster of road / path clearance used by tree placement (built lazily once). */
  private clearRaster: { minX: number; minZ: number; w: number; h: number; d: Uint8Array } | null = null;
  private roadClear(x: number, z: number): boolean {
    if (!this.clearRaster) {
      const minX = -330, minZ = -460, w = 760, h = 760;
      const d = new Uint8Array(w * h);
      const mark = (pts: V2[], rad: number) => {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const n = Math.max(1, Math.ceil(len / 0.8));
          for (let k = 0; k <= n; k++) {
            const px = a[0] + (b[0] - a[0]) * (k / n), pz = a[1] + (b[1] - a[1]) * (k / n);
            const r = Math.ceil(rad);
            for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
              if (dx * dx + dz * dz > (rad + 0.5) * (rad + 0.5)) continue;
              const ix = Math.floor(px - minX) + dx, iz = Math.floor(pz - minZ) + dz;
              if (ix >= 0 && iz >= 0 && ix < w && iz < h) d[iz * w + ix] = 1;
            }
          }
        }
      };
      for (const r2 of ROADS) mark(r2.pts, r2.width / 2 + 1.2);
      for (const p of PATHS) mark(p.pts, p.width / 2 + 0.6);
      for (const r of CITY.roads) if (Math.abs(r[2]) < 4500) mark(Array.from({ length: (r.length - 2) / 2 }, (_, i): V2 => [r[2 + i * 2] / 10, r[3 + i * 2] / 10]), r[0] / 20 + 0.5);
      for (const off of [ORR.serviceOffset, -ORR.serviceOffset]) mark([orrPoint(-430, off), orrPoint(330, off)], ORR.serviceWidth / 2 + 0.5);
      for (const s of [1, -1]) mark([orrPoint(-430, s * (ORR.median / 2 + (ORR.width - ORR.median) / 4)), orrPoint(330, s * (ORR.median / 2 + (ORR.width - ORR.median) / 4))], (ORR.width - ORR.median) / 4 + 0.5);
      this.clearRaster = { minX, minZ, w, h, d };
    }
    const R = this.clearRaster;
    const ix = Math.floor(x - R.minX), iz = Math.floor(z - R.minZ);
    if (ix < 0 || iz < 0 || ix >= R.w || iz >= R.h) return true;
    return R.d[iz * R.w + ix] === 0;
  }

  private clearForTree(x: number, z: number, r: number): boolean {
    if (x > QUAD.minX - 5 && x < QUAD.maxX + 5 && z > -118 && z < QUAD.maxZ) return false;
    if (NO_TREE_ZONES.some((p) => pointInPoly(x, z, p))) return false; // GJB: 2-wheeler parking floor + pool
    if (Math.hypot(x - 4.6, z + 121.6) < 10) return false; // keep the Open Air Theatre stage clear (MRD/BE)
    if (!this.roadClear(x, z)) return false;
    if (this.collision.blocked(x, z, r)) return false;
    return true;
  }

  /** Scale of an automatically placed tree, small enough that its crown (4.6 m at scale 1) does not grow into a building beside it. */
  private roomFor(x: number, z: number, scale: number): number {
    let d = 9;
    for (const b of BUILDINGS) { if ((b.top ?? b.floors * (b.floorH ?? 3.6)) < 4 || (b.base ?? 0) > 6 || pointInPoly(x, z, b.poly)) continue; b.poly.forEach((p, i) => { const q = b.poly[(i + 1) % b.poly.length]; d = Math.min(d, distToSegment(x, z, p[0], p[1], q[0], q[1])); }); }
    return Math.min(scale, Math.max(0.45, (d + 0.5) / 4.6));
  }

  /** A deck, bridge or roof hangs between 2.5 and 9 m over (x, z) or within r of it. */
  private underDeck(x: number, z: number, r: number): boolean {
    return this.collision.prisms.some((P) => {
      if (!(P.base > 2.5 && P.base < 9 && P.height < 4 && x > P.minX - r && x < P.maxX + r && z > P.minZ - r && z < P.maxZ + r)) return false;
      const pts = Array.from({ length: P.n }, (_, i): V2 => [P.pts[i * 2], P.pts[i * 2 + 1]]);
      return pointInPoly(x, z, pts) || pts.some((p, i) => { const q = pts[(i + 1) % P.n]; return distToSegment(x, z, p[0], p[1], q[0], q[1]) < r; });
    });
  }

  private placeTrees(): void {
    const r = rng(4242);
    // avenue and edge trees also stay clear of decks and bridges overhead: their crowns came up through the porch floor
    const under = (x: number, z: number, r: number) => this.underDeck(x, z, r);
    const old = (x: number, z: number) => nearThinker(x, z, 2.2) || Math.hypot(x - GX + 8.5, z + 151.6) < 2.5; // the Thinker's place; the big one right of the gate stands there
    const tryTree = (sp: TreeSpecies, x: number, z: number, s: number, clear = 1.4) => { if (!old(x, z) && this.clearForTree(x, z, clear) && !under(x, z, 4.2 * s)) this.addTree(sp, x, z, this.roomFor(x, z, s)); };
    const cluster = (cx: number, cz: number, rad: number, n: number, pick: () => TreeSpecies, s0: number, s1: number, minD: number, seed: number) => {
      const poly: V2[] = [];
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; poly.push([cx + Math.cos(a) * rad, cz + Math.sin(a) * rad]); }
      for (const [x, z] of scatterInPolygon(poly, n, minD, seed, (x, z) => !this.clearForTree(x, z, 1.2) || !pointInPoly(x, z, CAMPUS_GROUND))) this.addTree(pick(), x, z, s0 + r() * (s1 - s0));
    };
    // yellow copperpods along the ring-road wall behind the PES Lawn
    for (const s of samplePolyline([[104, -176.5], [150, -154], [GX - 4, -149.6]], 9, 0, 4)) tryTree(r() < 0.75 ? 'copperpod' : 'rain', s.p[0] + (r() - 0.5), s.p[1] + (r() - 0.5), 0.85 + r() * 0.3);
    // big dense ficus at the gate (south side, over the shelter) and a rain tree by the north pillar
    this.addTree('ficus', 152.1, -112.5, 0.8);
    this.addTree('rain', GX - 6.6, -142.6, 0.85); // over the guard room (2026 videos, seen through the portal)
    this.addTree('rain', GX - 8.5, -151.6, 1.3); // the big old one right of the opening (crossed bearings, March 2026 walk 0:20, 0:21 and 0:24)
    // PES Lawn: a garden grove under an almost closed canopy (Google satellite), not an open lawn: mature rain trees,
    // copperpods, gulmohars and ashokas with a few frangipani and palms, kept off the plaza's granite stair
    // and the young trees along the promenade's north bed
    const pes = AREAS.find((a) => a.id === 'pes_lawn');
    const prom = PATHS.find((p) => p.id === 'pes_lawn_promenade');
    if (pes && prom) {
      const T = EAST_PLAZA.stair;
      const avoid = (x: number, z: number) => (x > T.x0 - 6 && x < T.x1 + 6 && z > T.zEnd - 3) || (x < 103.5 && z > -166.5)
        || prom.pts.some((_, i) => i > 0 && distToSegment(x, z, prom.pts[i - 1][0], prom.pts[i - 1][1], prom.pts[i][0], prom.pts[i][1]) < 5.2)
        || !this.clearForTree(x, z, 1.4) || !pointInPoly(x, z, CAMPUS_GROUND);
      const pick = (): TreeSpecies => { const v = r(); return v < 0.28 ? 'rain' : v < 0.4 ? 'copperpod' : v < 0.55 ? 'gulmohar' : v < 0.8 ? 'ashoka' : v < 0.92 ? 'frangipani' : 'palm'; };
      // the south edge stays low: MRD's front with its sign is seen over it from the gate (March 2026 walk 0:28)
      const low = (x: number, z: number) => x > 98 && x < 134 && z > -131.4 - (161 - x) * 0.37;
      for (const [x, z] of scatterInPolygon(pes.poly, 60, 4.8, 91, avoid)) { const sp = pick(), k = 0.72 + r() * 0.33; if (!low(x, z) && !old(x, z)) this.addTree(sp, x, z, k); }
    }
    // tiered "cloud" trees along the entry walkway (south side) and at the PES Lawn promenade
    // (try a few lateral offsets so planter walls / crossing paths don't knock whole stretches out)
    const tryAround = (sp: TreeSpecies, x: number, z: number, sc: number, clear: number, dz: number[]) => {
      for (const o of dz) if (this.clearForTree(x, z + o, clear)) { this.addTree(sp, x, z + o, sc); return; }
    };
    for (const s of samplePolyline([[122, -114.5], [144, -116.5]], 9, 0, 3)) tryAround('cloud', s.p[0], s.p[1], 0.9 + r() * 0.25, 0.8, [0, 1.6, 2.6, -4.3]);
    for (const s of samplePolyline([[122, -142.7], [160, -147]], 12, 0, 4)) if (!nearThinker(s.p[0], s.p[1], 1.2)) tryAround('cloud', s.p[0], s.p[1], 0.9 + r() * 0.2, 0.8, [0, -1.2, 1.2, -2.2]);
    // (the garden in front of the 2-wheeler parking: gjb/eastGarden.ts)
    // no trees along the B-Block's east face (2025/2026 walks); the MRD corner plants its own (mrdShell.ts)
    for (let z = -190; z <= -122; z += 11) { r(); r(); }
    // (the Open Air Theatre plants its own terrace / planter rain trees in oat.ts; its tiers stay clear)
    // remaining lawns
    for (const a of AREAS) {
      if (a.kind !== 'lawn' || ['pes_lawn', 'frangipani_garden', 'frangipani_garden_n', 'frangipani_garden_w', 'frangipani_garden_e', 'garden_bed_n', 'east_lawn', 'east_garden_n', 'oat_lawn', 'walkway_lawn'].includes(a.id ?? '') || a.id?.startsWith('hy_')) continue;
      for (const [x, z] of scatterInPolygon(a.poly, 6, 7, 100 + (a.id?.length ?? 3), (x, z) => !this.clearForTree(x, z, 1.5) || Math.hypot(x - GLOBE_POS[0], z - GLOBE_POS[1]) < 9)) this.addTree(r() < 0.5 ? 'rain' : 'copperpod', x, z, 0.75 + r() * 0.35);
    }
    // campus edges: trees inside the stone boundary walls (not along the ORR stretch by the gate)
    for (const w of WALLS.filter((w) => w.kind === 'stone')) {
      for (const s of samplePolyline(w.pts, 10, -2.4, 3)) {
        if (!pointInPoly(s.p[0], s.p[1], CAMPUS_GROUND) || !this.clearForTree(s.p[0], s.p[1], 1.2)) continue;
        this.addTree(r() < 0.6 ? 'copperpod' : 'rain', s.p[0], s.p[1], this.roomFor(s.p[0], s.p[1], 0.7 + r() * 0.3));
      }
      for (const s of samplePolyline(w.pts, 11, 3.5, 5)) {
        if (pointInPoly(s.p[0], s.p[1], CAMPUS_GROUND) || !this.clearForTree(s.p[0], s.p[1], 1.2)) continue;
        this.addTree(r() < 0.5 ? 'rain' : 'gulmohar', s.p[0], s.p[1], this.roomFor(s.p[0], s.p[1], 0.8 + r() * 0.3));
      }
    }
    // avenue trees along the service / loop roads
    for (const rd of ROADS) {
      if (!['mrd_loop', 'b_mrd_link', 'b_mrd_link_s'].includes(rd.id ?? '')) continue;
      for (const side of [-1, 1]) {
        for (const s of samplePolyline(rd.pts, 15, side * (rd.width / 2 + 2.6), 7 + (side > 0 ? 7 : 0))) {
          if (!pointInPoly(s.p[0], s.p[1], CAMPUS_GROUND)) continue;
          if ((rd.id?.startsWith('b_mrd') && s.p[0] < -4) || (s.p[0] < 22 && s.p[1] < -182 && s.p[0] > -4)) { r(); r(); r(); continue; } // nothing against the BE block, nor in front of the MRD corner's terraces
          tryTree(r() < 0.35 ? 'ashoka' : r() < 0.5 ? 'rain' : 'copperpod', s.p[0], s.p[1], 0.7 + r() * 0.35, 1.6);
        }
      }
    }
    // leaf cover read off the satellite picture where we had none (media tool canopy.py: x, z, radius): the gardens round the hostel, the gate shelter, the parking's east side
    for (const [x, z, q] of SAT_TREES) {
      const wide = q >= 4, sp: TreeSpecies = wide ? (x + z) % 2 > 0.6 ? 'rain' : 'shade' : x % 2 > 1 ? 'neem' : 'copperpod';
      const at = [[0, 0], [1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2], [2.2, 1.4], [-2.2, 1.4], [2.2, -1.4], [-2.2, -1.4], [3, 0], [-3, 0], [0, 3], [0, -3]].find(([a, b]) => this.clearForTree(x + a, z + b, 0.9) && !under(x + a, z + b, q) && !BUILDINGS.some((t) => pointInPoly(x + a, z + b, t.poly)));
      if (at) { this.addTree(sp, x + at[0], z + at[1], this.roomFor(x + at[0], z + at[1], (q + 0.6) / CROWN[sp][0]), true, undefined, true); this.treePit(x + at[0], z + at[1], wide ? 1.9 : 1.3); }
      else if (import.meta.env.DEV) console.info('[trees] no room for the tree at', x, z);
    }
    // the neighbourhood's trees stand where the packer put them; no trunks to run into out there
    // (but in front of the gate, where people walk between them)
    const verge = (x: number, z: number) => { const t = (x - ORR.origin[0]) * ORR.dir[0] + (z - ORR.origin[1]) * ORR.dir[1], o = (x - ORR.origin[0]) * ORR.dir[1] - (z - ORR.origin[1]) * ORR.dir[0]; return t > POCKET_T.west && t < POCKET_T.east && o > -28 && o < POCKET_T.north; };
    this.trees.addMany(cityTrees().filter(([sp, x, z, scale]) => { const v = verge(x, z); if (v) this.collision.addCircle(x, z, this.trees.trunkRadius(sp, scale), 4, 'wood', 'tree'); return v || hash2(x * 3.1, z * 2.7) <= this.quality.treeDensity; }).map(([sp, x, z, scale]) => ({ sp, x, z, scale, rot: hash2(x, z) * Math.PI * 2, y: 0 })));
    void polyBounds; void CAMPUS_BOUNDS;
  }
}

/** Round tube through `pts`, radius `r` at each of them. */
function lampPipe(b: GeoBuffer, pts: number[][], r: number[], n: number, c: THREE.Color): void {
  const sub = (p: number[], q: number[]) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], unit = (p: number[]) => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; }, cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let side: number[] | null = null, last = -1, run = 0;
  pts.forEach((p, i) => {
    const t = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), s0: number[] = side ?? (Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), d = s0[0] * t[0] + s0[1] * t[1] + s0[2] * t[2], s = unit([s0[0] - t[0] * d, s0[1] - t[1] * d, s0[2] - t[2] * d]), e = cross(t, s);
    side = s; if (i) run += Math.hypot(...(sub(p, pts[i - 1]) as [number, number, number])); let first = -1;
    for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), m = [s[0] * x + e[0] * y, s[1] * x + e[1] * y, s[2] * x + e[2] * y], v = b.vert(p[0] + m[0] * r[i], p[1] + m[1] * r[i], p[2] + m[2] * r[i], m[0], m[1], m[2], k / n, run, c); if (!k) first = v; }
    if (last >= 0) for (let k = 0; k < n; k++) b.quad(last + k, last + k + 1, first + k + 1, first + k);
    last = first;
  });
}
/** Lamp head of cast metal, `l` long in the direction (dx, dz), `w` wide, `h` high: a flat tray, its back drawn in and rounded; (x, y, z) is its middle. */
function lampHead(b: GeoBuffer, x: number, y: number, z: number, dx: number, dz: number, l: number, w: number, h: number, c: THREE.Color): void {
  const ring = (f: number, yy: number): [number, number, number][] => { const o: [number, number, number][] = []; for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (const [a, e] of su * sv > 0 ? [[1, 0.62], [0.82, 1]] : [[0.82, 1], [1, 0.62]]) { const u = (su * a * f * l) / 2, v = (sv * e * f * w) / 2; o.push([x + dx * u - dz * v, yy, z + dz * u + dx * v]); } return o; };
  const R = [ring(0.94, y - h / 2), ring(1, y - h / 2 + 0.008), ring(1, y - h * 0.1), ring(0.9, y + h * 0.28), ring(0.62, y + h / 2)];
  const face = (q: [number, number, number][], n: [number, number, number]) => { const p = q.map((v) => b.vert(v[0], v[1], v[2], n[0], n[1], n[2], v[0] + v[2], v[1], c)), [A, B, C] = q, k = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])], up = k[0] * n[0] + k[1] * n[1] + k[2] * n[2] > 0; for (let i = 1; i < p.length - 1; i++) if (up) b.tri(p[0], p[i], p[i + 1]); else b.tri(p[0], p[i + 1], p[i]); };
  for (let i = 1; i < R.length; i++) for (let k = 0; k < 8; k++) { const q = (k + 1) % 8, A = R[i - 1][k], B = R[i - 1][q], C = R[i][q], D = R[i][k], mx = (A[0] + B[0]) / 2 - x, mz = (A[2] + B[2]) / 2 - z, m = Math.hypot(mx, mz) || 1, up = [0, 0.1, 0.45, 1.5][i - 1], t = Math.hypot(1, up); face([A, B, C, D], [mx / m / t, up / t, mz / m / t]); }
  face(R[4], [0, 1, 0]); face(R[0], [0, -1, 0]);
}
/**
 * Lamp post of the campus roads, 6.4 m: tapering round pole on a foot plate with a door for the fuses, a curved arm with the lamp over the
 * road, a shorter one on the other side lower down, tilted up (2026 videos: all lamps from the gate to F-Block).
 */
function lampPost(b: GeoBuffer, x: number, z: number, dx: number, dz: number, c: THREE.Color, fine = getMaterialDetail() > 0): void {
  const n = fine ? 10 : 6, na = fine ? 6 : 4, P = (u: number, y: number, v = 0): number[] => [x + dx * u - dz * v, y, z + dz * u + dx * v], yaw = Math.atan2(-dz, dx);
  lampPipe(b, [P(0, 0), P(0, 0.9), P(0, 0.93), P(0, 3.6), P(0, 6.4), P(0, 6.43)], [0.095, 0.092, 0.078, 0.066, 0.054, 0.002], n, c);
  if (fine) { const d = P(-0.088, 0.55); b.box(x, 0.012, z, 0.34, 0.024, 0.34, yaw, c); b.box(d[0], d[1], d[2], 0.016, 0.34, 0.085, yaw, c); } // foot plate, door of the fuses
  lampPipe(b, [P(0.03, 6.0), P(0.16, 6.14), P(0.36, 6.25), P(0.6, 6.29), P(0.78, 6.29)], [0.032, 0.03, 0.028, 0.027, 0.027], na, c); lampHead(b, P(1.0, 0)[0], 6.285, P(1.0, 0)[2], dx, dz, 0.66, 0.28, 0.11, c);
  if (fine) for (const [y, r] of [[5.97, 0.067], [4.47, 0.076]]) lampPipe(b, [P(0, y), P(0, y + 0.09)], [r, r], n, c);
  lampPipe(b, [P(-0.03, 4.52), P(-0.3, 4.62), P(-0.68, 4.755)], [0.03, 0.028, 0.026], na, c);
  // the lower lamp: a flat head along its arm
  const k = 0.325, s = Math.sin(k), e = Math.cos(k), H = (u: number, h: number, v: number): [number, number, number] => { const p = P(-0.94 - u * e + h * s, 4.85 + u * s + h * e, v); return [p[0], p[1], p[2]]; };
  const S = [[-0.31, -0.028, 0.09], [-0.31, 0.02, 0.075], [-0.2, 0.05, 0.115], [0.24, 0.046, 0.125], [0.33, 0.014, 0.1], [0.33, -0.022, 0.1], [0.24, -0.032, 0.125]];
  for (let i = 0; i < S.length; i++) { const a = S[i], q = S[(i + 1) % S.length], n: number[] = [-(q[1] - a[1]), q[0] - a[0]], l = Math.hypot(n[0], n[1]) || 1, nu = n[0] / l, nh = n[1] / l, o = H(nu, nh, 0), w = H(0, 0, 0), N: [number, number, number] = [o[0] - w[0], o[1] - w[1], o[2] - w[2]], id = [H(a[0], a[1], -a[2]), H(a[0], a[1], a[2]), H(q[0], q[1], q[2]), H(q[0], q[1], -q[2])].map((v) => b.vert(v[0], v[1], v[2], N[0], N[1], N[2], v[0], v[1], c)); b.quad(id[0], id[1], id[2], id[3]); b.quad(id[3], id[2], id[1], id[0]); }
  for (const g of [1, -1]) { const N = P(0, 0, g), id = S.map(([u, h, v]) => { const p = H(u, h, g * v); return b.vert(p[0], p[1], p[2], N[0] - x, 0, N[2] - z, u, h, c); }); for (let i = 1; i < id.length - 1; i++) { b.tri(id[0], id[i], id[i + 1]); b.tri(id[0], id[i + 1], id[i]); } }
}
