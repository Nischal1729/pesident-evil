/**
 * The east plaza in front of the Golden Jubilee Block: front ramp and L1 landing, founders' bench, the garden with the
 * pool, the garden path and its steps, the block with the gold globe, the granite stair with the white portal.
 * Sources: March 2026 walk (cFQAKKwyeWY) 2:46–2:58 landing, 2:58–3:04 garden path and globe; 2025 tour 2:02–2:56 ramp foot,
 * plaza, bench wall and stair, 4:00–4:08 garden, steps and garage from the MRD steps; GJB tour 1:30, 1:44–2:06; satellite 2026
 * for the plan. Not seen in any source: the inside of the garage, what the grey shutters in the portal close off, the stair
 * beside the porch beyond its first flight.
 * Everything inside the exclusion zones of terrain.ts is drawn at its real height, the beds at y = 0 (lifted later).
 */
import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { rng } from '../geom';
import { col, type DetailKey, type WorldKit } from '../kit';
import { cycad, GRASS_TINT, hangingPlants, hedgeBox, heliconiaRow, tuftSet } from '../landscape';
import { driveNorthZ, EAST_PLAZA, FRONT_RAMP, GJB_L1, GLOBE_POS, loopKerbX, slopeY, STAIR_SIDE, TERRAIN, type V2 } from '../layout';
import { quad3, type P3 } from '../shapes';
import { groundMaterial } from '../surfaces/ground';
import { goldGlobe } from './globe';
import { rect, segPoly } from './util';

const L1 = GJB_L1, H = TERRAIN.h, EP = EAST_PLAZA;
const WALL = col('#555d66'), NAVY = col('#4d5662'), CAP = col('#2c2e30'), WHITE = col('#ecebe6'), DARK = col('#3f4347'), GRANITE = col('#a9aaa6'), SOIL = col('#3d3226'), KERB = col('#b3a997');

export function buildEastPlaza(kit: WorldKit): void {
  ramp(kit);
  landing(kit);
  westStair(kit);
  globeBlock(kit);
  gardenSteps(kit);
  graniteStair(kit);
  pool(kit);
  beds(kit);
}

// ------------------------------------------------------------------------------------------------ helpers
/** Wall a → b whose bottom and top run straight from the heights at a to those at b. */
function raked(kit: WorldKit, key: DetailKey, a: V2, b: V2, thick: number, bot: [number, number], top: [number, number], c: THREE.Color, uv = 0.5): void {
  const [p, q, r, s] = segPoly(a, b, thick), g = kit.buf(key, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, n: P3 = [-uz, 0, ux], m: P3 = [uz, 0, -ux];
  const at = (v: V2, y: number): P3 => [v[0], y, v[1]];
  quad3(g, [at(p, bot[0]), at(q, bot[1]), at(q, top[1]), at(p, top[0])], m, c, uv);
  quad3(g, [at(s, bot[0]), at(r, bot[1]), at(r, top[1]), at(s, top[0])], n, c, uv);
  const k = (top[1] - top[0]) / l, up = new THREE.Vector3(-k * ux, 1, -k * uz).normalize();
  quad3(g, [at(p, top[0]), at(q, top[1]), at(r, top[1]), at(s, top[0])], [up.x, up.y, up.z], c, uv);
  quad3(g, [at(p, bot[0]), at(q, bot[1]), at(r, bot[1]), at(s, bot[0])], [0, -1, 0], c, uv);
  quad3(g, [at(p, bot[0]), at(s, bot[0]), at(s, top[0]), at(p, top[0])], [-ux, 0, -uz], c, uv);
  quad3(g, [at(q, bot[1]), at(r, bot[1]), at(r, top[1]), at(q, top[1])], [ux, 0, uz], c, uv);
}
/** Wall with a coping that oversails it on both sides. */
function capped(kit: WorldKit, a: V2, b: V2, thick: number, bot: [number, number], top: [number, number], c: THREE.Color, key: DetailKey = 'white', cap = CAP): void {
  raked(kit, key, a, b, thick, bot, top, c);
  raked(kit, 'polished', a, b, thick + 0.1, top, [top[0] + 0.06, top[1] + 0.06], cap);
}
function ellipsoid(b: GeoBuffer, c: P3, r: P3, k: THREE.Color, nu = 8, nv = 6): void {
  const id: number[][] = [];
  for (let i = 0; i <= nv; i++) {
    const t = (i / nv) * Math.PI, row: number[] = [];
    for (let j = 0; j <= nu; j++) {
      const p = (j / nu) * Math.PI * 2, n: P3 = [Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p)], v = new THREE.Vector3(n[0] / r[0], n[1] / r[1], n[2] / r[2]).normalize();
      row.push(b.vert(c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2], v.x, v.y, v.z, j / nu, i / nv, k));
    }
    id.push(row);
  }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) b.quad(id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]);
}
/** Bronze figure sitting on a bench, facing +x. */
function seated(kit: WorldKit, x: number, y: number, z: number, lean: number): void {
  const b = kit.buf('metal', x, z), k = col('#55585a');
  ellipsoid(b, [x, y + 0.36, z], [0.16, 0.34, 0.22], k); ellipsoid(b, [x + 0.02, y + 0.62, z], [0.14, 0.13, 0.25], k);
  ellipsoid(b, [x + 0.05, y + 0.9 + lean * 0.02, z + lean * 0.05], [0.115, 0.14, 0.1], k); b.cylinder(x + 0.03, y + 0.7, z, 0.06, 0.12, 8, k);
  for (const s of [-1, 1]) {
    b.beam([x, y + 0.1, z + s * 0.11], [x + 0.45, y + 0.12, z + s * 0.14], 0.17, 0.16, k); b.beam([x + 0.45, y + 0.14, z + s * 0.14], [x + 0.42, y - 0.42, z + s * 0.15], 0.13, 0.14, k); b.box(x + 0.5, y - 0.44, z + s * 0.15, 0.27, 0.09, 0.11, 0, k);
    const hand: P3 = s === lean ? [x + 0.34, y + 0.24, z + s * 0.3] : [x + 0.3, y + 0.22, z + s * 0.12];
    b.beam([x + 0.02, y + 0.62, z + s * 0.25], [x + 0.06, y + 0.32, z + s * 0.3], 0.1, 0.1, k); b.beam([x + 0.06, y + 0.32, z + s * 0.3], hand, 0.085, 0.085, k);
  }
}

// ------------------------------------------------------------------------------------------------ ramp + landing
const slope = (x: number): number => FRONT_RAMP.footY + ((L1 - FRONT_RAMP.footY) * (FRONT_RAMP.xFoot - x)) / (FRONT_RAMP.xFoot - FRONT_RAMP.xTop);
const LAND: V2[] = [[69.6, -137], [87.5, -137], [87.5, -131.6], [79.7, -128.2], [78, driveNorthZ(78)], [69.6, driveNorthZ(69.6)]];
/** The paving of ramp, landing and open deck in front of the porch: the grey slabs of the promenade, laid on L1. */
function ramp(kit: WorldKit): void {
  const { xFoot, xTop, z0, z1 } = FRONT_RAMP, C = kit.collision, zc = (z0 + z1) / 2;
  const pave = new GeoBuffer();
  { const k = (L1 - FRONT_RAMP.footY) / (xFoot - xTop), l = Math.hypot(1, k), n: P3 = [k / l, 1 / l, 0]; quad3(pave, [[xFoot, slope(xFoot) + 0.05, z0], [xFoot, slope(xFoot) + 0.05, z1], [xTop, L1 + 0.06, z1], [xTop, L1 + 0.06, z0]], n, undefined, 1 / 6); }
  pave.flatPoly(LAND, L1 + 0.06, undefined, 6);
  pave.flatPoly([[72.2, driveNorthZ(72.2)], [78, driveNorthZ(78)], [78, driveNorthZ(78) + 11.9], [72.2, driveNorthZ(72.2) + 11.9]], L1 + 0.06, undefined, 6);
  const mat = groundMaterial('grey'); mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -3;
  const m = new THREE.Mesh(pave.toGeometry(), mat);
  m.name = 'gjb:landing-paving'; m.receiveShadow = true; m.userData.noTerrain = true; m.matrixAutoUpdate = false; m.updateMatrix();
  kit.group.add(m);
  // parapets in one colour with a granite skirting and a tube handrail inside; the south one stands clear of a recess
  // with piers under the ramp's high end, the north one goes down to the drive and holds the garden's ground
  for (const s of [-1, 1] as const) {
    const z = s < 0 ? z0 - 0.15 : z1 + 0.15, zi = z - s * 0.16, zr = z - s * 0.27;
    capped(kit, [xTop, z], [xFoot, z], 0.3, s < 0 ? [-0.05, -0.05] : [slope(xTop) - 0.6, slope(xFoot) - 0.6], [slope(xTop) + 1.0, slope(xFoot) + 1.0], WALL);
    raked(kit, 'stone', [xTop, zi], [xFoot, zi], 0.04, [slope(xTop), slope(xFoot)], [slope(xTop) + 0.16, slope(xFoot) + 0.16], DARK);
    const b = kit.buf('metal', (xFoot + xTop) / 2, z), rail = col('#30353b'), y = (x: number) => slope(x) + 0.8;
    b.beam([xTop + 0.6, y(xTop + 0.6), zr], [xFoot - 0.6, y(xFoot - 0.6), zr], 0.05, 0.05, rail);
    for (let x = xTop + 1; x < xFoot; x += 2.6) b.beam([x, y(x), zr], [x, y(x) - 0.03, zi], 0.03, 0.03, rail);
    for (let k = 0; k < 5; k++) { const xa = xTop + ((xFoot - xTop) * k) / 5, xb = xTop + ((xFoot - xTop) * (k + 1)) / 5; C.addPolygon(segPoly([xa, z], [xb, z], 0.3), slope(xa) + 1.06, 'concrete', 'parapet'); }
    for (const x of [91.5, 97.5, 103.5]) kit.box('emissive', x, slope(x) + 0.34, z - s * 0.17, 0.24, 0.06, 0.03, 0, col('#ffffff'));
  }
  kit.segBox('white', [xTop + 0.02, z0 - 0.28], [xTop + 0.02, z1 - 1.22], -0.05, L1 - 0.48, 0.3, WALL); // closes the hollow under the ramp towards the drive
  raked(kit, 'stone', [xTop, z1 - 1.3], [105.5, z1 - 1.3], 0.2, [0, slopeY(105.5) - 0.2], [slope(xTop), slope(105.5)], DARK);
  kit.segBox('stone', [105.46, z1 - 1.35], [105.46, z1 - 0.02], slopeY(105.5) - 0.3, slope(105.5) - 0.04, 0.1, DARK); // the step between the two walls
  raked(kit, 'stone', [105.5, z1 - 0.1], [xFoot, z1 - 0.1], 0.3, [slopeY(105.5) - 0.2, slopeY(xFoot) - 0.2], [slope(105.5), slope(xFoot)], WALL);
  raked(kit, 'stone', [xTop, z1 - 0.65], [105.5, z1 - 0.65], 1.4, [slope(xTop) - 0.6, slope(105.5) - 0.6], [slope(xTop) - 0.05, slope(105.5) - 0.05], DARK);
  for (const x of [88.2, 92.6, 97, 101.4]) kit.box('white', x, (slopeY(x) + slope(x) - 0.5) / 2 - 0.1, z1 - 0.25, 0.45, slope(x) - slopeY(x) - 0.2, 0.6, 0, WALL);
  C.addRamp(rect(xTop, z0, xFoot, z1), [xFoot, zc], [xTop, zc], FRONT_RAMP.footY, L1, 'concrete', 'ramp');
}

function landing(kit: WorldKit): void {
  const C = kit.collision, c = kit.buf('stone', 80, -133), par = (a: V2, b: V2) => {
    capped(kit, a, b, 0.32, [L1 - 0.5, L1 - 0.5], [L1 + 1.02, L1 + 1.02], WALL);
    C.addPolygon(segPoly(a, b, 0.32), 1.58, 'concrete', 'parapet', L1 - 0.5);
  };
  c.flatPoly(LAND, L1 + 0.02, DARK, 3);
  c.flatPoly(LAND, L1 - 0.47, col('#4b4f53'), 3, true);
  C.addPolygon(LAND, 0.5, 'concrete', 'landing', L1 - 0.5);
  par([69.9, -137], [87.3, -137]); par([87.4, -131.75], [79.8, -128.35]);
  // the north parapet steps in at the head of the ramp: a square pier takes the jog
  for (const z of [-136.72, -131.75]) { kit.box('white', 87.5, L1 + 0.28, z, 0.5, 1.6, z < -134 ? 0.9 : 0.5, 0, WALL); kit.box('polished', 87.5, L1 + 1.11, z, 0.6, 0.07, z < -134 ? 1.0 : 0.6, 0, CAP); }
  C.addPolygon(rect(87.25, -137.17, 87.75, -136.3), 1.65, 'concrete', 'parapet', L1 - 0.5);
  // granite skirting along the parapets inside
  kit.segBox('stone', [70, -136.81], [87.2, -136.81], L1, L1 + 0.18, 0.05, DARK);
  // piers under the deck, off the loop road and its kerbs
  for (const [x, z] of [[79.6, -136.2], [86.6, -136.2], [81.2, -130.2], [86.6, -132.4]] as V2[]) {
    kit.box('polished', x, (L1 - 0.5) / 2, z, 0.9, L1 - 0.5, 0.9, 0, col('#b9b7b1'), 0.5);
    C.addCircle(x, z, 0.58, L1 - 0.5, 'concrete', 'column');
  }
  for (const [x, z] of [[72, -134.6], [77, -132.6], [83.5, -134]] as V2[]) kit.box('emissive', x, L1 - 0.5, z, 1.6, 0.05, 0.22, 0, col('#ffffff'));
  // the blue-grey wall with the founders on a granite bench, on a dark stepped plinth
  const wx = 69.75, za = -137.1, zb = -132.85;
  kit.box('white', wx, L1 + 1.0, (za + zb) / 2, 0.34, 3.0, zb - za, 0, NAVY, 0.5);
  C.addPolygon(rect(wx - 0.17, za, wx + 0.17, zb), 3.0, 'concrete', 'wall', L1 - 0.5);
  kit.box('polished', 70.85, L1 + 0.17, -134.62, 1.9, 0.26, 4.2, 0, col('#34373a'), 0.5);
  kit.box('polished', 70.7, L1 + 0.12, -134.55, 2.3, 0.16, 4.5, 0, col('#3d4144'), 0.5);
  C.addPolygon(rect(69.9, -136.8, 71.85, -132.4), 0.3, 'concrete', 'step', L1);
  kit.box('flamed', 70.45, L1 + 0.56, -134.75, 0.56, 0.52, 2.9, 0, col('#c9c8c4'), 1);
  C.addPolygon(rect(70.1, -136.2, 71.0, -133.3), 1.7, 'metal', 'statue', L1);
  seated(kit, 70.5, L1 + 0.84, -133.95, -1); seated(kit, 70.5, L1 + 0.84, -134.75, 1);
  kit.box('white', wx + 0.24, L1 + 2.2, -136.5, 0.16, 0.09, 0.26, 0, WHITE);
  kit.lampPoints.push(new THREE.Vector3(76, L1 + 3.4, -133.2));
}

/** Dark granite stair going up west between the porch's white wall and the founders' wall, towards the MRD Block. */
function westStair(kit: WorldKit): void {
  const C = kit.collision, x0 = 69.6, n = 9, tread = 0.3, rise = 1.5, x1 = x0 - n * tread, zw = (x: number) => driveNorthZ(x) - 0.82, zn = -132.75, top = L1 + rise, dark = [col('#474b4f'), col('#3b3f43')];
  for (let k = 0; k < n; k++) {
    const xa = x0 - k * tread, h = (rise * (k + 1)) / n, z0 = zw(xa);
    kit.box('granite', xa - tread / 2, L1 - 0.25 + h / 2, (z0 + zn) / 2, tread + 0.004, h + 0.5, z0 - zn, 0, dark[k % 2], 0.8);
    kit.box('stone', xa - 0.012, L1 + h - 0.02, (z0 + zn) / 2, 0.03, 0.045, z0 - zn, 0, col('#83868a'));
  }
  C.addRamp([[x1, zn], [x0, zn], [x0, zw(x0)], [x1, zw(x1)]], [x0, -130], [x1, -130], L1, top, 'concrete', 'stair', 0.5);
  const land: V2[] = [[x1, zn], [66.65, -131.65], [63.4, -130.75], [63.4, zw(63.4)], [x1, zw(x1)]];
  const b = kit.buf('granite', 66, -130);
  b.flatPoly(land, top, dark[0], 0.8); kit.buf('stone', 66, -130).flatPoly(land, L1 - 0.5, DARK, 2, true);
  C.addPolygon(land, rise + 0.5, 'concrete', 'landing', L1 - 0.5);
  kit.segBox('stone', [x1 + 0.05, zn], [66.65, -131.6], L1 - 0.5, top + 0.02, 0.1, DARK); kit.segBox('stone', [66.65, -131.6], [63.4, -130.7], L1 - 0.5, top + 0.02, 0.1, DARK);
  // side towards the road below, end of the landing with a planter
  raked(kit, 'white', [x1, zn - 0.12], [wallX, zn - 0.12], 0.24, [L1 - 0.5, L1 - 0.5], [top + 1.0, L1 + 1.6], NAVY);
  C.addPolygon(segPoly([x1, zn - 0.12], [wallX, zn - 0.12], 0.24), rise + 1.5, 'concrete', 'parapet', L1 - 0.5);
  kit.box('white', 63.5, top - 0.6, -129.3, 0.3, 3.2, 3.4, 0, WALL); C.addPolygon(rect(63.35, -131, 63.65, -127.6), 3.2, 'concrete', 'wall', top - 2.2);
  kit.segBox('white', [63.5, -127.65], [63.5, zw(63.5) + 0.2], L1 - 0.5, top + 1.0, 0.3, WALL);
  kit.box('stone', 64.05, top + 0.25, -129.3, 0.8, 0.5, 2.6, 0, DARK); C.addPolygon(rect(63.6, -130.6, 64.5, -128), 0.5, 'concrete', 'planter', top);
  heliconiaRow(kit, [64.05, -130.4], [64.05, -128.2], top + 0.5, 0.7, 1.4);
  kit.box('polished', 68.4, (L1 - 0.5) / 2, -128.9, 0.8, L1 - 0.5, 0.8, 0, col('#b9b7b1'), 0.5); C.addCircle(68.2, -128.9, 0.5, L1 - 0.5, 'concrete', 'column');
  // the porch's white wall, seen from the landing: blank, its top falling away to the west
  const a: V2 = [72.3, driveNorthZ(72.3) - 0.62], e: V2 = [61.8, driveNorthZ(61.8) - 0.62];
  raked(kit, 'white', a, e, 0.36, [L1 - 0.5, L1 - 0.5], [15.3, 14.25], WHITE);
  C.addPolygon(segPoly(a, e, 0.36), 9, 'concrete', 'wall', L1 - 0.5);
}
const wallX = 69.75;
/** Purple heart along the kerb: the leaf texture is green, so the tint has to push blue hard. */
const PURPLE = new THREE.Color(1.5, 0.3, 4.2), MAROON = new THREE.Color(1.05, 0.2, 1.0);

// ------------------------------------------------------------------------------------------------ globe block + garden steps
function globeBlock(kit: WorldKit): void {
  const { sw, se, ne, nw, top } = EP.block, C = kit.collision, L = Math.hypot(nw[0] - sw[0], nw[1] - sw[1]), u: V2 = [(nw[0] - sw[0]) / L, (nw[1] - sw[1]) / L], n: V2 = [-u[1], u[0]];
  const at = (s: number, o: number): V2 => [sw[0] + u[0] * s + n[0] * o, sw[1] + u[1] * s + n[1] * o], door = 3.7, s0 = 1.5, s1 = L - 0.5, green = col('#7fa78e');
  // white wall along the steps and round the corner, granite towards the plaza, green lintel over the garage
  kit.segBox('white', [sw[0], sw[1] - 0.18], [se[0], se[1] - 0.18], 0, top, 0.36, WHITE, 0, 0, 0.5);
  kit.segBox('white', at(0, 0.18), at(s0, 0.18), 0, top, 0.36, WHITE, 0, 0, 0.5); kit.segBox('white', at(s1, 0.18), at(L, 0.18), 0, top, 0.36, WHITE, 0, 0, 0.5);
  kit.segBox('white', at(s0, 0.2), at(s1, 0.2), door, top, 0.4, green, 0, 0, 0.5);
  kit.segBox('white', [nw[0], nw[1] + 0.15], [ne[0], ne[1] + 0.15], 0, top, 0.3, WHITE, 0, 0, 0.5);
  kit.box('flamed', se[0] - 0.1, (H - 0.3 + top) / 2, (se[1] + ne[1]) / 2, 0.24, top - H + 0.3, se[1] - ne[1], 0, col('#b2b0ab'), 1);
  for (const z of [-157.3, -159.4, -161.5, -163.6]) kit.box('dark', se[0] + 0.022, (H + top) / 2, z, 0.012, top - H, 0.014, 0, col('#5d5c59'));
  // planted top with a low kerb, creepers over the granite
  const roof: V2[] = [[sw[0] + 0.1, sw[1] - 0.1], [se[0], se[1] - 0.1], [ne[0], ne[1] + 0.1], [nw[0] + 0.1, nw[1] + 0.1]];
  kit.buf('stone', 94, -160).flatPoly(roof, top + 0.01, SOIL, 2);
  for (const [a, b] of [[sw, se], [se, ne], [sw, nw]] as [V2, V2][]) { const c: V2 = [94.6, -159.8], m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = 0.14 / Math.hypot(c[0] - m[0], c[1] - m[1]), d: V2 = [(c[0] - m[0]) * k, (c[1] - m[1]) * k]; kit.segBox('white', [a[0] + d[0], a[1] + d[1]], [b[0] + d[0], b[1] + d[1]], top, top + 0.12, 0.28, WHITE, 0, 0, 0.5); }
  hangingPlants(kit, [ne[0] + 0.03, ne[1]], [se[0] + 0.03, se[1] - 2.2], top + 0.1, 0.9, 31, (s) => Math.sin(s * 1.3) > -0.55);
  hedgeBox(kit, 'hedge', [ne[0] - 0.55, ne[1] + 0.6], [se[0] - 0.55, se[1] - 3.2], top, top + 0.55, 0.7);
  { const [gx, gz] = GLOBE_POS; kit.box('flamed', gx, top + 0.38, gz, 2.2, 0.78, 2.2, Math.atan2(0.54, 0.84), col('#6d957c'), 1); kit.group.add(goldGlobe(gx, top + 0.77, gz)); }
  const r = rng(61);
  for (let i = 0; i < 9; i++) cycad(kit, 95.2 + r() * 1.2, top, -163.6 + r() * 3.6, 0.7 + r() * 0.5);
  // garage: a shallow dark room between the face and the plaza's fill
  const back = 96.7, zn = nw[1] + 0.3, zs = sw[1] - 0.36, in0 = at(0.36 / 0.883, 0.36), room: V2[] = [at(0.4, 0.3), [back, zs], [back, zn], at(L - 0.35, 0.3)], conc = col('#8f8c86');
  kit.segBox('concrete', [back, zs], [back, zn], 0, door, 0.2, conc, 0, 0, 0.5); kit.segBox('concrete', [in0[0], zs - 0.03], [back, zs - 0.03], 0, door, 0.06, conc); kit.segBox('concrete', [nw[0], zn + 0.03], [back, zn + 0.03], 0, door, 0.06, conc);
  kit.buf('concrete', 94, -160).flatPoly(room, door, col('#77756f'), 2, true);
  kit.box('emissive', 94.6, door - 0.05, -159.6, 0.16, 0.06, 1.3, 0, col('#ffffff')); // (the light grid finds the panel itself)
  C.addPolygon([sw, se, ne, nw], top - door, 'concrete', 'wall', door);
  C.addPolygon(rect(back - 0.1, ne[1], se[0], se[1]), door, 'concrete', 'wall');
  C.addSegment([sw[0], sw[1] - 0.2], [se[0], se[1] - 0.2], 0.4, door, 'concrete', 'wall'); C.addSegment([nw[0], nw[1] + 0.15], [ne[0], ne[1] + 0.15], 0.3, door, 'concrete', 'wall');
  C.addSegment(at(0, 0.18), at(s0, 0.18), 0.36, door, 'concrete', 'wall'); C.addSegment(at(s1, 0.18), at(L, 0.18), 0.36, door, 'concrete', 'wall');
}

function gardenSteps(kit: WorldKit): void {
  const { x0, x1, n } = EP.steps, { z0, z1 } = EP.path, C = kit.collision, t = (x1 - x0) / n, zc = (z0 + z1) / 2, tone = [col('#b9b8b3'), col('#a8a7a2')];
  for (let k = 0; k < n; k++) { const h = (H * (k + 1)) / n; kit.box('granite', x0 + t * (k + 0.5), h / 2, zc, t + 0.004, h, z1 - z0, 0, tone[k % 2], 0.8); }
  C.addRamp(rect(x0, z0, x1, z1), [x0, zc], [x1, zc], 0, H, 'concrete', 'stair');
  // low granite cheek on the garden side: it holds the planted slope, which starts further down than the steps
  const g0 = loopKerbX(z1) + EP.slope.low - 0.3;
  raked(kit, 'flamed', [g0, z1 + 0.15], [x1, z1 + 0.15], 0.38, [0, 0], [0.3, H + 0.42], col('#c4c2bc'), 1);
  for (let k = 0; k < 6; k++) { const xa = g0 + ((x1 - g0) * k) / 6, xb = g0 + ((x1 - g0) * (k + 1)) / 6; C.addPolygon(rect(xa, z1, xb, z1 + 0.34), 0.3 + ((H + 0.12) * (k + 1)) / 6, 'concrete', 'wall'); }
}

// ------------------------------------------------------------------------------------------------ granite stair + portal
function graniteStair(kit: WorldKit): void {
  const S = EP.stair, C = kit.collision, xc = (S.x0 + S.x1) / 2, w = S.x1 - S.x0, tone = [col('#8f9492'), col('#9da19e')];
  let z = S.zFoot, y = H;
  const xs = [S.x0 - 0.25, S.x1 + 0.25];
  S.flights.forEach((n, f) => {
    const za = z, ya = y, zb = za - n * S.tread, yb = ya + n * S.riser, last = f === S.flights.length - 1, zr = last ? S.zEnd : zb - S.rest;
    for (let k = 0; k < n; k++) { const h = ya + S.riser * (k + 1); kit.box('granite', xc, h / 2, za - S.tread * (k + 0.5), w, h, S.tread + 0.004, 0, tone[k % 2], 0.8); }
    kit.box('granite', xc, yb / 2, (zb + zr) / 2, w, yb, zb - zr, 0, tone[1], 0.8);
    C.addRamp(rect(S.x0, zb, S.x1, za), [xc, za], [xc, zb], ya, yb, 'concrete', 'stair'); C.addPolygon(rect(S.x0, zr, S.x1, zb), yb, 'concrete', 'landing');
    for (const x of xs) {
      raked(kit, 'white', [x, za], [x, zb], 0.5, [0, 0], [ya + 0.75, yb + 0.75], WHITE); raked(kit, 'flamed', [x, za], [x, zb], 0.56, [ya + 0.75, yb + 0.75], [ya + 0.8, yb + 0.8], col('#c9c7c1'));
      if (!last) { raked(kit, 'white', [x, zb], [x, zr], 0.5, [0, 0], [yb + 0.75, yb + 0.75], WHITE); raked(kit, 'flamed', [x, zb], [x, zr], 0.56, [yb + 0.75, yb + 0.75], [yb + 0.8, yb + 0.8], col('#c9c7c1')); }
      C.addPolygon(rect(x - 0.25, last ? zb : zr, x + 0.25, za), yb + 0.8, 'concrete', 'wall');
    }
    z = zr; y = yb;
  });
  // the portal: a white box open to the plaza, grey roller shutters across the back
  const top = y, zF = S.zFoot - S.flights.reduce((s, n) => s + n * S.tread, 0) - S.rest * 3 + 0.9, zB = S.zEnd, zS = zB + 1.9, hi = top + 3.35, len = zF - zB;
  for (const x of xs) { kit.box('white', x, hi / 2, (zF + zB) / 2, 0.5, hi, len, 0, WHITE, 0.5); C.addPolygon(rect(x - 0.25, zB, x + 0.25, zF), hi, 'concrete', 'wall'); }
  kit.box('white', xc, hi + 0.27, (zF + zB) / 2, w + 1.0, 0.54, len, 0, WHITE, 0.5); C.addPolygon(rect(xs[0] - 0.25, zB, xs[1] + 0.25, zF), 0.54, 'concrete', 'roof', hi);
  kit.box('white', xc, hi / 2, zB + 0.12, w, hi, 0.24, 0, WHITE, 0.5);
  kit.box('metal', xc, (top + hi) / 2, zS, w, hi - top, 0.12, 0, col('#868b8b')); C.addPolygon(rect(S.x0, zB, S.x1, zS + 0.06), hi, 'metal', 'wall');
  for (let k = 1; k < 16; k++) kit.box('metal', xc, top + ((hi - top) * k) / 16, zS + 0.065, w, 0.02, 0.02, 0, col('#6d7272'));
  for (const f of [0.02, 0.35, 0.67, 0.98]) kit.box('metal', S.x0 + w * f, (top + hi) / 2, zS + 0.09, 0.09, hi - top, 0.08, 0, col('#3b3f42'));
  kit.box('metal', xc, top + 1.75, zS + 0.1, w, 0.1, 0.08, 0, col('#3b3f42'));
  kit.box('emissive', xc, hi - 0.03, zS + 1.6, 1.8, 0.05, 0.2, 0, col('#ffffff')); kit.lampPoints.push(new THREE.Vector3(xc, hi - 0.6, zS + 1.8));
}

// ------------------------------------------------------------------------------------------------ pool
function pool(kit: WorldKit): void {
  const { x0, x1, z0, z1 } = EP.pool, C = kit.collision, black = col('#26282a'), y = H + 0.3;
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]], [[x1, z0], [x1, z1]]] as [V2, V2][]) kit.segBox('polished', a, b, 0, y, 0.34, black, 0, 0.17, 0.5);
  // the end towards the road stands clear of the falling garden: the rim over a longer lower wall (tour 4:01)
  kit.segBox('polished', [x0, z0], [x0, z1], 0, y, 0.34, black, 0, 0.17, 0.5);
  kit.segBox('polished', [x0 - 0.42, z0 - 0.2], [x0 - 0.42, z1 + 0.2], 0, H - 0.34, 0.34, col('#33363a'), 0, 0, 0.5);
  kit.segBox('flamed', [x0 - 0.1, z0 + 0.3], [x0 - 0.1, z1 - 0.5], y, y + 0.05, 0.62, col('#8b8f8c'), 0, 0, 1);
  kit.box('polished', (x0 + x1) / 2, H + 0.08, (z0 + z1) / 2, x1 - x0, 0.1, z1 - z0, 0, col('#141516'));
  kit.box('polished', x1 - 1.7, H + 0.16, (z0 + z1) / 2 + 0.6, 0.5, 0.36, 4.6, 0, black, 0.5); // the slab standing in the water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.3, z1 - z0 - 0.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b2f36, roughness: 0.04, metalness: 0.85 }));
  water.position.set((x0 + x1) / 2, H + 0.21, (z0 + z1) / 2);
  water.receiveShadow = true; water.userData.noTerrain = true; water.name = 'plaza:pool'; water.matrixAutoUpdate = false; water.updateMatrix();
  kit.group.add(water);
  C.addPolygon(rect(x0 - 0.17, z0 - 0.17, x1 + 0.17, z1 + 0.17), y, 'concrete', 'fountain'); C.addPolygon(rect(x0 - 0.59, z0 - 0.2, x0 - 0.17, z1 + 0.2), H - 0.34, 'concrete', 'wall');
}

// ------------------------------------------------------------------------------------------------ beds (authored on flat ground)
function beds(kit: WorldKit): void {
  const C = kit.collision, r = rng(9021), tufts = tuftSet(kit), green = tuftSet(kit, false);
  const grass = (x: number, z: number, plume = true, s = 1, tint = GRASS_TINT) => {
    if (C.blocked(x, z, 0.15)) return;
    const h = (0.8 + r() * 0.5) * s, w = (0.95 + r() * 0.45) * s;
    kit.addInst(plume ? tufts : green, new THREE.Vector3(x, 0.05, z), r() * 6.28, new THREE.Vector3(w, h, w), tint.clone().multiplyScalar(0.85 + r() * 0.3));
  };
  const fill = (x0: number, z0: number, x1: number, z1: number, per: number, put: (x: number, z: number) => void) => { for (let i = 0; i < Math.round((x1 - x0) * (z1 - z0) * per); i++) put(x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)); };
  const edge = (pts: V2[]) => { for (let i = 1; i < pts.length; i++) kit.segBox('stone', pts[i - 1], pts[i], 0, 0.13, 0.14, KERB, 0, 0.07); };
  const soil = (poly: V2[]) => kit.buf('stone', poly[0][0], poly[0][1]).flatPoly(poly, 0.075, SOIL, 2);

  // long low granite bench along the plaza's west side, frangipani and big leaves behind it
  { const x = 102.75; kit.box('flamed', x, 0.23, -145.9, 0.95, 0.46, 10.6, 0, col('#a5aaa5'), 1); kit.box('flamed', x, 0.475, -145.9, 1.02, 0.05, 10.66, 0, col('#b5b9b3'), 1); C.addPolygon(rect(x - 0.48, -151.2, x + 0.48, -140.6), 0.5, 'concrete', 'bench'); }
  soil([[99.3, -151.6], [102.2, -151.6], [102.2, -137.2], [99.3, -137.2]]);
  for (const [x, z, s] of [[100.6, -150.2, 0.95], [100.2, -147.2, 1.05], [100.9, -144.2, 0.9], [99.8, -141.6, 1.0]] as [number, number, number][]) kit.addTree('frangipani', x, z, s, false);
  heliconiaRow(kit, [101.5, -149.4], [101.5, -141.2], 0.08, 0.9, 1.0);
  fill(99.5, -151.3, 101, -137.6, 0.9, (x, z) => cycad(kit, x, 0.05, z, 0.9 + r() * 0.7, r() < 0.15 ? MAROON : undefined));
  // the band north of the ramp: shrubs and trees as high as the landing, a grass corner towards the plaza
  soil([[88.6, -139.4], [106.6, -139.4], [106.6, -136.7], [88.6, -136.7]]);
  for (const [sp, x, z, s] of [['champa', 90.6, -138.2, 1.5], ['gulmohar', 94.6, -138.3, 0.55], ['copperpod', 99.2, -138.4, 0.62], ['champa', 103.2, -138.2, 1.25]] as ['champa' | 'gulmohar' | 'copperpod', number, number, number][]) kit.addTree(sp, x, z, s, false);
  fill(88.8, -139.3, 104.6, -137.9, 2.2, (x, z) => cycad(kit, x, 0.05, z, 1.1 + r() * 0.8));
  fill(103.6, -140.2, 107, -137, 1.7, (x, z) => { if (x + (z + 137) * 0.6 < 106.2) grass(x, z); });
  edge([[103.3, -140.5], [105.4, -140.5], [106.9, -138.4], [106.9, -136.7]]);
  // corner bed between the promenade and the plaza, beds along the plaza's east side
  { const p: V2[] = [[110.6, -140.4], [118.6, -140.9], [118.6, -143.4], [112.6, -144.4]]; soil(p); edge([...p, p[0]]); for (let i = 0; i < 44; i++) { const x = 111.4 + r() * 6.8, z = -143.4 + r() * 2.4; if (x - 111 > (-141 - z) * 0.7) grass(x, z, r() < 0.35); } kit.addTree('champa', 113.4, -142.6, 1.1, false); kit.addTree('champa', 116.6, -142.2, 0.85, false); }
  { const p: V2[] = [[112.6, -144.4], [114.6, -144.4], [114.6, -158], [112.6, -158]]; soil(p); edge([[112.6, -144.4], [112.6, -157.9]]); fill(112.9, -157.6, 114.4, -144.6, 1.8, (x, z) => (r() < 0.6 ? grass(x, z) : cycad(kit, x, 0.05, z, 1.1 + r() * 0.6))); }
  // garden path: fountain grass on its south, red ixora on its north, the granite bench end at the plaza
  soil([[97.2, -152.3], [102.2, -152.3], [102.2, -151.4], [97.2, -151.4]]); edge([[96.9, -152.3], [103.3, -152.3], [103.3, -151.3]]);
  for (let x = 97.2; x < 103; x += 0.42) for (const z of [-151.9, -151.3]) grass(x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.3, true, 1.15, new THREE.Color(1.12, 0.92, 0.72));
  edge([[97.4, -155.35], [102.8, -155.35], [102.8, -157.9]]);
  const red = kit.instSet('hedgeFluff', () => { throw new Error('hedgeFluff is made by hedgeBox'); }), RED = new THREE.Color(3.2, 0.22, 0.12), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [za, h, w] of [[-156.05, 0.85, 1.1], [-157.15, 1.15, 1.2]] as [number, number, number][]) {
    hedgeBox(kit, 'hedge', [97.8, za], [102.5, za], 0.05, h, w);
    for (let i = 0; i < 46; i++) { e.set((r() - 0.5) * 1.2, r() * 6.28, r() * 6.28); q.setFromEuler(e); const s = 0.1 + r() * 0.07; kit.addInstMatrix(red, new THREE.Matrix4().compose(new THREE.Vector3(97.8 + r() * 4.7, 0.35 + r() * (h - 0.25), za + w * 0.52 + r() * 0.1), q, new THREE.Vector3(s, s, s)), RED); }
  }
  // raised bed west of the granite stair behind a low concrete wall, the long white wall at its back; the same wall on the east
  { // (up to the stair's cheek wall, where its exclusion zone begins: terrain.ts EXCLUDE)
    const xe = EP.stair.x0 - STAIR_SIDE - 0.012;
    kit.segBox('concrete', [97.33, -158.1], [xe, -158.1], 0, 1.05, 0.24, col('#9c9a93'), 0, 0, 0.5);
    kit.box('stone', (97.35 + xe) / 2, 0.48, -161.3, xe - 97.35, 0.96, 6.2, 0, SOIL);
  }
  kit.box('white', 96.12, 1.63, -164.535, 0.26, 3.26, 0.3, 0, WHITE, 0.5); // between the lawn's retaining wall and the garage
  C.addPolygon(rect(97.3, -164.5, 102.9, -158), 1.0, 'concrete', 'planter');
  kit.segBox('white', [96.3, -164.88], [102.84, -164.88], 0, 3.5, 0.3, WHITE, 0, 0, 0.5); C.addSegment([96.3, -164.88], [102.84, -164.88], 0.3, 3.5, 'concrete', 'wall');
  fill(97.7, -164.2, 102.5, -158.5, 0.9, (x, z) => cycad(kit, x, 0.95, z, 0.9 + r() * 0.7)); hangingPlants(kit, [102.6, -158.23], [97.5, -158.23], 1.05, 0.7, 47, (s) => Math.sin(s * 2.1) > -0.2);
  kit.box('concrete', 111.7, 0.45, -158.6, 4.5, 0.9, 1.3, 0, col('#9c9a93'), 0.5); kit.box('stone', 111.7, 0.9, -158.6, 4.2, 0.05, 1.05, 0, SOIL);
  for (const [x, z, w, d] of [[111.7, -159.19, 4.5, 0.12], [111.7, -158.01, 4.5, 0.12], [109.51, -158.6, 0.12, 1.06], [113.89, -158.6, 0.12, 1.06]]) kit.box('concrete', x, 0.95, z, w, 0.1, d, 0, col('#9c9a93'), 0.5); // rim above the soil
  C.addPolygon(rect(109.45, -159.25, 113.95, -157.95), 0.95, 'concrete', 'planter');
  fill(109.7, -159, 113.7, -158.2, 2.2, (x, z) => cycad(kit, x, 0.92, z, 1.0 + r() * 0.7));
  kit.addTree('champa', 99.6, -156.9, 1.2, false); kit.addTree('copperpod', 98.6, -161.2, 0.42, false);
  // the garden falling to the loop road: purple edging at the path, lime and green rows, shrubs and frangipani on top
  const s = EP.slope;
  for (let z = -151.8; z < -137.6; z += 0.5) {
    const k = loopKerbX(z), j = () => (r() - 0.5) * 0.3, on = (x: number, f: (x: number, z: number) => void) => { const zz = z + j(); if (!C.blocked(x, zz, 0.2)) f(x, zz); };
    for (const o of [0.45, 0.85]) on(k + o + j() * 0.4, (x, zz) => cycad(kit, x, 0.05, zz, 0.42 + r() * 0.15, PURPLE));
    on(k + s.low + 0.3, (x, zz) => cycad(kit, x, 0.05, zz, 0.5 + r() * 0.2, r() < 0.5 ? new THREE.Color(1.3, 1.35, 0.6) : undefined));
    for (const o of [1.1, 1.9, 2.7]) on(k + s.low + o + j(), (x, zz) => cycad(kit, x, 0.05, zz, 0.75 + r() * 0.3, new THREE.Color(1.05, 1.2, 0.62)));
    on(k + s.low + 3.7 + j(), (x, zz) => cycad(kit, x, 0.05, zz, 0.7 + r() * 0.25, MAROON));
    for (const o of [4.8, 6.0, 7.2]) on(k + s.low + o + j(), (x, zz) => (r() < 0.35 ? grass(x, zz, false) : cycad(kit, x, 0.05, zz, 0.9 + r() * 0.5)));
  }
  for (const o of [s.low + 0.05, s.low + 3.2, s.low + 5.4]) { const a: V2 = [loopKerbX(-151.9) + o, -151.9], b: V2 = [loopKerbX(-137.6) + o, -137.6]; kit.segBox('stone', a, b, 0, 0.16, 0.18, KERB); }
  for (const [x, z, t] of [[93.6, -149.8, 0.95], [96.6, -149.0, 0.9], [88.6, -139.4, 0.9]] as [number, number, number][]) kit.addTree('frangipani', x, z, t, false);
  // grass between the ramp and the road
  for (let x = 88.6; x < 107; x += 0.55) grass(x + (r() - 0.5) * 0.3, -131.25 + (x - 88) * 0.004 - r() * 0.15, false, 0.8);
  edge([[88.2, -130.75], [98, -130.65], [107.4, -131.3]]);
}
