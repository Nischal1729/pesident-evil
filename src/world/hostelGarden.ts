import * as THREE from 'three';
import { BayWall, type ShellCtx } from './bayfacade';
import type { GeoBuffer } from './buildings';
import { distToSegment, hash2, pointInPoly, polyBounds, rng } from './geom';
import { col, type DetailKey, type WorldKit } from './kit';
import { tuftSet } from './landscape';
import { AREAS, SOUTH, type AreaDef, type V2 } from './layout';
import { quad3 } from './shapes';
import type { SignUVs } from './signs';
import { broadleafGeometry, foliageMaterial, frondShrubGeometry, heliconiaGeometry, leafyShrubGeometry } from './vegetation/shrubs';

/**
 * The garden between the hostel's IT block and the mess, and the court in front of the NB block, after the 2021 hostel
 * tour (1OVI1TlGEho): 2:06 the mess porch and stair, 2:11–2:22 beds and path to the west, 2:25–2:30 back to the east and
 * the pump house, 2:31–2:36 the paver yard, the gate and the way into the IT block, 4:43–4:47 the lawn of the NB court.
 * The ground itself (red earth, lawns, pavers) lies in AREAS `hy_*`.
 */
const K = {
  conc: col('#a09a8e'), concDark: col('#7d776c'), white: col('#e4e0d6'), cream: col('#e2d5bd'), slab: col('#d6cfc0'), stone: col('#8f938e'), stoneDark: col('#7b7f7b'), dark: col('#1b1a19'), glass: col('#14181a'),
  rail: col('#1d1e20'), terra: col('#875050'), terraDark: col('#6a3d3e'), tile: col('#8d4b3c'), pot: col('#8a4a38'), potDark: col('#3b3f3a'), rust: col('#6a4634'), blue: col('#22539c'), wood: col('#4a2f22'), frame: col('#cfc4ae'), cactus: col('#38512c'),
};
const ARECA = new THREE.Color(1.12, 1.3, 0.62), VARIEGATED = new THREE.Color(1.5, 1.6, 1.9), GRASS = new THREE.Color(0.82, 1.05, 0.62);

/** Height of the heaped earth of a bed above its edge. */
export function moundAt(a: AreaDef | undefined, x: number, z: number): number {
  if (!a?.mound) return 0;
  let d = 9; a.poly.forEach((p, i) => { const q = a.poly[(i + 1) % a.poly.length]; d = Math.min(d, distToSegment(x, z, p[0], p[1], q[0], q[1])); });
  const e = Math.min(1, d / 0.9), n = Math.sin(x * 1.7 + z * 0.9) * Math.sin(z * 2.3 - x * 0.6), f = hash2(Math.round(x * 2), Math.round(z * 2));
  return a.mound * e * e * (3 - 2 * e) * (0.62 + 0.3 * n + 0.2 * (f - 0.5));
}
/** Bed with an uneven surface: a half-metre grid, cut to the outline by pulling the outer points in. */
export function moundPoly(g: GeoBuffer, a: AreaDef, uv: number): void {
  const y = a.y ?? 0.04; g.flatPoly(a.poly, y, undefined, uv);
  if (!a.mound) return;
  const b = polyBounds(a.poly), S = 0.5, id = new Map<string, number>(), h = (x: number, z: number) => (pointInPoly(x, z, a.poly) ? moundAt(a, x, z) : -0.02);
  const v = (i: number, j: number) => { const k = `${i},${j}`; let q = id.get(k); if (q === undefined) { const x = b.minX + i * S, z = b.minZ + j * S, nx = h(x - 0.25, z) - h(x + 0.25, z), nz = h(x, z - 0.25) - h(x, z + 0.25), l = Math.hypot(nx, 0.5, nz); id.set(k, (q = g.vert(x, y + h(x, z), z, nx / l, 0.5 / l, nz / l, x / uv, -z / uv))); } return q; };
  for (let i = 0; b.minX + i * S < b.maxX; i++) for (let j = 0; b.minZ + j * S < b.maxZ; j++) {
    const x = b.minX + i * S, z = b.minZ + j * S; if (![[0, 0], [S, 0], [0, S], [S, S]].every(([p, q]) => pointInPoly(x + p, z + q, a.poly))) continue;
    g.quad(v(i, j + 1), v(i + 1, j + 1), v(i + 1, j), v(i, j));
  }
}

const area = (id: string) => AREAS.find((a) => a.id === id)!;
const earth = (id: string, x: number, z: number) => { const a = area(id); return (a.y ?? 0.04) + moundAt(a, x, z) - 0.02; };

/** Purple-leaved graptophyllum / croton: upright canes with long pointed leaves (the heliconia set, dyed), a lower ring of broad leaves. */
const croton = (kit: WorldKit, x: number, y: number, z: number, h: number) => {
  const cane = kit.instSet('heliconia', () => ({ geo: heliconiaGeometry(), mat: foliageMaterial('broad'), cast: false, colored: true })), low = kit.instSet('broadleaf', () => ({ geo: broadleafGeometry(), mat: foliageMaterial('broad'), cast: false, colored: true }));
  const c = (k: number) => new THREE.Color(0.15, 0.092, 0.185).multiplyScalar(k);
  for (let k = 0; k < 5; k++) { const a = k * 1.9 + x, r = k ? 0.3 * h : 0; kit.addInst(cane, new THREE.Vector3(x + Math.cos(a) * r, y, z + Math.sin(a) * r), a * 2, new THREE.Vector3(0.85 * h, h * (1.25 - k * 0.12), 0.85 * h), c(0.8 + hash2(k, x) * 0.5)); }
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + z; kit.addInst(low, new THREE.Vector3(x + Math.cos(a) * 0.24 * h, y, z + Math.sin(a) * 0.24 * h), a, new THREE.Vector3(1.0 * h, 1.0 * h, 1.0 * h), c(0.75 + hash2(x, k) * 0.45)); }
};
/** Rounded green bush. */
const leafy = (kit: WorldKit, x: number, y: number, z: number, h: number, c: THREE.Color) => {
  const s = kit.instSet('shrubLeafy', () => ({ geo: leafyShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true })), w = h * (0.85 + hash2(x, z) * 0.3);
  kit.addInst(s, new THREE.Vector3(x, y, z), hash2(z, x) * 6.28, new THREE.Vector3(w, h * 1.35, w), c.clone().multiplyScalar(0.8 + hash2(x * 3, z) * 0.4));
};
/** Fronds (cycad set), stretched upwards by `up`. */
const cycad3 = (kit: WorldKit, x: number, y: number, z: number, s: number, c: THREE.Color, up = 1) => {
  const set = kit.instSet('cycad', () => ({ geo: frondShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }));
  kit.addInst(set, new THREE.Vector3(x, y, z), hash2(x * 11, z * 5) * 6.28, new THREE.Vector3(s, s * up, s), c.clone().multiplyScalar(0.72 + hash2(x, z) * 0.4));
};
/** Areca clump growing out of the ground: three crowns of upright fronds on thin yellowish canes. */
const arecaClump = (kit: WorldKit, x: number, y: number, z: number, h: number) => {
  const g = kit.buf('plaster', x, z);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + x, r = 0.12 * h, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, t = h * (0.12 + k * 0.11);
    for (const e of [-0.05, 0.05]) g.beam([px + e, y, pz - e], [px + e * 1.6, y + t + 0.1, pz - e * 1.6], 0.035, 0.035, col('#8f9048'));
    cycad3(kit, px, y + t, pz, h * (0.72 - k * 0.06), ARECA, 1.45);
  }
};
const tuft = (kit: WorldKit, x: number, y: number, z: number, w: number, h: number, c: THREE.Color) => kit.addInst(tuftSet(kit, false), new THREE.Vector3(x, y, z), hash2(x, z) * 6.28, new THREE.Vector3(w, h, w), c.clone().multiplyScalar(0.8 + hash2(z, x) * 0.4));
/** Round pot with a plant: 0 areca, 1 croton, 2 variegated dracaena, 3 small leafy bush. */
const pot = (kit: WorldKit, x: number, z: number, kind: 0 | 1 | 2 | 3, y = 0.04, r = 0.22, c = K.pot) => {
  const g = kit.buf('stone', x, z), h = r * 1.7; g.cylinder(x, y, z, r * 0.7, h, 12, c, false, r * 0.98); g.cylinder(x, y + h, z, r * 1.08, 0.05, 12, c); g.cylinder(x, y + h + 0.03, z, r * 0.9, 0.03, 12, col('#3a2a20'));
  const t = y + h + 0.03; if (kind === 0) { cycad3(kit, x, t, z, r * 4.2, ARECA, 1.4); cycad3(kit, x + 0.05, t + 0.22, z - 0.04, r * 3.4, ARECA, 1.5); } else if (kind === 1) croton(kit, x, t, z, r * 2.8); else if (kind === 2) cycad3(kit, x, t, z, r * 3.6, VARIEGATED); else leafy(kit, x, t, z, r * 2.5, GRASS);
};
const drum = (kit: WorldKit, x: number, z: number, c: THREE.Color, y = 0.04, r = 0.27, h = 0.72) => { const g = kit.buf('paint', x, z); g.cylinder(x, y, z, r * 0.88, h, 14, c); g.cylinder(x, y + h - 0.05, z, r, 0.06, 14, c.clone().multiplyScalar(0.8)); g.cylinder(x, y + h - 0.02, z, r * 0.85, 0.035, 14, K.dark); kit.collision.addCircle(x, z, r, y + h, 'wood', 'prop'); };

/** Scattered planting of a bed. */
function plant(kit: WorldKit, id: string, seed: number, per: number, draw: (x: number, y: number, z: number, r: () => number) => void, avoid: (x: number, z: number) => boolean = () => false): void {
  const p = area(id).poly, b = polyBounds(p), r = rng(seed), n = Math.round((b.maxX - b.minX) * (b.maxZ - b.minZ) * per);
  for (let i = 0; i < n; i++) { const x = b.minX + r() * (b.maxX - b.minX), z = b.minZ + r() * (b.maxZ - b.minZ); if ([[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]].every(([u, w]) => pointInPoly(x + u, z + w, p)) && !avoid(x, z)) draw(x, earth(id, x, z), z, r); }
}

export function buildHostelGarden(ctx: ShellCtx, signs: SignUVs): void {
  const { kit } = ctx, fac = { floorH: 3.25, top: 60, seed: 61 }, W = signs.west;
  const kerb = (pts: V2[], h = 0.27, t = 0.16, c = K.conc) => { for (let i = 1; i < pts.length; i++) kit.segBox('concrete', pts[i - 1], pts[i], 0, h, t, c, 0, t / 2, 0.5); };
  const box = (k: DetailKey, x: number, z: number, y0: number, y1: number, w: number, d: number, c: THREE.Color, r = 0) => kit.box(k, x, (y0 + y1) / 2, z, w, y1 - y0, d, r, c, 0.5);

  // ---------------------------------------------------------------- the long bed along the IT block
  {
    kerb([[2.4, 79.5], [-4.2, 79.6], [-4.2, 81.3], [13.5, 81.0], [13.5, 76.2]].slice(1) as V2[]);
    kit.collision.addPolygon([[2.45, 76.3], [13.5, 76.1], [13.5, 81.0], [-4.2, 81.3], [-4.2, 79.5], [2.45, 79.4]], 0.2, 'ground', 'planter');
    const E = (x: number, z: number) => earth('hy_bed_it', x, z);
    // crotons and ferns round the first palm (2:12), arecas thickening towards the entrance (2:18–2:22)
    for (const [x, z, h] of [[8.4, 78.6, 1.15], [9.2, 78.2, 1.35], [7.7, 79.2, 0.9], [10.1, 78.9, 0.8], [5.0, 78.0, 1.0], [12.6, 77.6, 1.05]]) croton(kit, x, E(x, z), z, h);
    for (const [x, z, h] of [[-3.4, 80.5, 2.3], [-2.4, 80.2, 1.8], [-0.5, 80.6, 1.6], [0.8, 80.2, 2.1], [2.1, 80.6, 1.5], [3.6, 78.2, 1.9], [3.1, 79.9, 1.1], [5.6, 79.8, 0.9], [11.9, 79.6, 1.0], [12.8, 79.0, 1.3]]) arecaClump(kit, x, E(x, z), z, h);
    plant(kit, 'hy_bed_it', 31, 1.1, (x, y, z, r) => { const q = r(); if (q < 0.3) cycad3(kit, x, y, z, 0.45 + r() * 0.35, GRASS); else if (q < 0.42) { if (r() < 0.5) croton(kit, x, y, z, 0.4 + r() * 0.35); else leafy(kit, x, y, z, 0.4 + r() * 0.35, GRASS); } else tuft(kit, x, y, z, 0.4 + r() * 0.3, 0.25 + r() * 0.2, GRASS); }, (x, z) => x > 3.5 && z < 77.3);
    for (let x = 4.2; x < 13; x += 0.34) tuft(kit, x, 0.12, 80.66 - x * 0.012 + (hash2(x, 3) - 0.5) * 0.16, 0.5, 0.3, VARIEGATED); // striped lilies along the kerb
    // pots on a brick ledge at the wall's foot, the blue drum
    for (const [x, k] of [[6.2, 0], [7.4, 2], [10.4, 0], [11.6, 2]] as const) { box('concrete', x, 76.75, 0, 0.3, 0.85, 0.6, K.terra.clone().lerp(K.conc, 0.45)); pot(kit, x, 76.75, k, 0.3, 0.19); }
    drum(kit, 6.9, 80.4, K.blue, 0.1);
  }
  // ---------------------------------------------------------------- the trees between the two paths
  {
    kerb([[-4.4, 85.05], [2, 85.05], [8, 84.65], [13.25, 84.35], [13.25, 82.8]], 0.08, 0.12, K.concDark);
    plant(kit, 'hy_trees', 32, 0.9, (x, y, z, r) => { if (r() < 0.75) tuft(kit, x, y, z, 0.35 + r() * 0.35, 0.14 + r() * 0.16, GRASS); else cycad3(kit, x, y, z, 0.35 + r() * 0.2, GRASS); }, (x) => x > 2 && x < 9);
    // concrete box with a young tree in it, potted plants
    const [x, z] = [1.5, 84.0]; box('concrete', x, z, 0, 0.46, 1.5, 1.35, K.conc); box('dark', x, z, 0.44, 0.475, 1.2, 1.05, col('#4a3426')); kit.collision.addPolygon([[x - 0.75, z - 0.68], [x + 0.75, z - 0.68], [x + 0.75, z + 0.68], [x - 0.75, z + 0.68]], 0.46, 'concrete', 'planter'); kit.addTree('sapling', x, z, 0.9, false);
    for (const [px, pz, k] of [[12.4, 83.6, 3], [4.0, 83.9, 1], [-3.9, 83.6, 3], [-0.4, 83.4, 2]] as const) pot(kit, px, pz, k, 0.05, 0.25, px > 10 ? K.potDark : K.pot);
  }
  // ---------------------------------------------------------------- the strip before the mess: ledge, palm, yellow drum
  {
    kerb([[-7.5, 90.65], [-6.4, 88.95], [-4.4, 87.45], [-2.05, 87.05], [8.35, 86.85]], 0.1, 0.12, K.concDark); kit.segBox('concrete', [-2.0, 90.35], [8.6, 90.1], 0, 0.5, 0.62, K.conc, 0, 0, 0.5); kit.collision.addSegment([-2.0, 90.35], [8.6, 90.1], 0.62, 0.5, 'concrete', 'planter');
    plant(kit, 'hy_mess', 33, 0.5, (x, y, z, r) => { if (r() < 0.8) tuft(kit, x, y, z, 0.3 + r() * 0.3, 0.12 + r() * 0.14, GRASS); else leafy(kit, x, y, z, 0.35 + r() * 0.3, GRASS); });
    leafy(kit, 1.4, 0.06, 88.4, 1.2, GRASS); leafy(kit, 1.8, 0.06, 88.0, 0.9, GRASS); drum(kit, 6.0, 87.7, col('#b9b04a'), 0.05, 0.29, 0.7);
  }
  // ---------------------------------------------------------------- second mess: door, window, tiled awning over a slab, stair to the bridge
  {
    const [a, b, c, d] = SOUTH.cream.mess, w = new BayWall(ctx, a, b, 'hCream', fac), H = 3.3; // a NW, b NE, c SE, d SW: the front faces north
    const f = new BayWall(ctx, b, a, 'hCream', fac), e = new BayWall(ctx, c, b, 'hCream', fac), g = new BayWall(ctx, a, d, 'hCream', fac); void w;
    e.plain(0, e.len, 0, H + 0.2); g.plain(0, g.len, 0, H + 0.2);
    f.plain(0, 1.1, 0, H + 0.2); f.field(2.7, f.len, 0, H + 0.2, [[3.55, 5.25]], [{ y0: 0.95, y1: 2.15 }]); f.strip(3.55, 5.25, { y0: 0.95, y1: 2.15 }, 0.16, null); f.plain(1.1, 2.7, 2.4, H + 0.2); // u from the east corner
    f.side(1.1, 0, -0.5, 0, 2.4, 1); f.side(2.7, 0, -0.5, 0, 2.4, -1); f.box('dark', 1.9, -0.5, 0, 2.4, 1.6, 0.06, K.dark); f.box('wood', 1.2, -0.05, 0, 2.4, 0.1, 0.14, K.wood); f.box('wood', 2.6, -0.05, 0, 2.4, 0.1, 0.14, K.wood); f.box('wood', 1.9, -0.05, 2.3, 2.4, 1.5, 0.14, K.wood);
    for (const u of [1.55, 2.25]) f.box('wood', u, -0.4, 0.05, 2.3, 0.66, 0.05, K.wood);
    { const u = 4.4; f.box('white', u, 0.05, 0.86, 0.94, 1.9, 0.12, K.white); f.box('white', u, 0.2, 2.3, 2.38, 2.1, 0.45, K.white); }
    const at = (u: number, o: number, y: number) => { const p = f.at(u, o); return [p[0], y, p[1]] as [number, number, number]; }, L = f.len;
    // stone slabs of the porch, slab with a sloping underside, tiles up to the wall behind
    kit.buf('granite', a[0], a[1]).flatPoly([f.at(-0.1, 0), f.at(L * 0.72, 0), f.at(L * 0.72, 2.1), f.at(-0.1, 2.1)], 0.075, K.stone, 0.5); box('dark', f.at(1.9, 0.75)[0], f.at(1.9, 0.75)[1], 0.08, 0.1, 1.4, 0.8, col('#232527'), f.rot);
    const s = kit.buf('white', a[0], a[1]), t = kit.buf('stone', a[0], a[1]), o1 = 1.7;
    f.box('white', L / 2, o1 - 0.08, H - 0.1, H + 0.16, L + 0.3, 0.16, K.slab); quad3(s, [at(-0.15, 0, 2.75), at(L + 0.15, 0, 2.75), at(L + 0.15, o1, H - 0.1), at(-0.15, o1, H - 0.1)], [0, -1, 0], K.white.clone().multiplyScalar(1.3));
    const back = -4.1, yb = H + 2.0; quad3(t, [at(-0.15, o1 + 0.12, H + 0.12), at(L + 0.15, o1 + 0.12, H + 0.12), at(L + 0.15, back, yb), at(-0.15, back, yb)], [0, 0.94, 0.33], K.tile);
    for (let u = -0.05; u < L + 0.1; u += 0.24) t.beam(at(u, o1 + 0.16, H + 0.15), at(u, back, yb + 0.03), 0.13, 0.07, hash2(u, 2) < 0.3 ? K.terraDark : K.tile); // rows of pan tiles
    for (const u of [-0.15, L + 0.15]) { s.wallQuad(f.at(u, back), f.at(u, o1), H - 0.1, H + 0.16, K.slab, 0.5, true); const p = [at(u, o1, H + 0.14), at(u, back, H + 0.14), at(u, back, yb)]; const n = u < 0 ? 1 : -1, ids = p.map((q) => s.vert(q[0], q[1], q[2], n, 0, 0, q[2], q[1], K.white)); s.tri(ids[0], ids[1], ids[2]); s.tri(ids[0], ids[2], ids[1]); }
    kit.box('emissive', f.at(3.2, 0.7)[0], 2.93, f.at(3.2, 0.7)[1], 1.2, 0.05, 0.06, f.rot, col('#fff4dd'), 1); f.box('dark', 3.2, 0.7, 2.96, 3.04, 1.3, 0.1, K.dark);
    { const q = f.at(1.9, 0.03); kit.signQuad(W.messBlock, q[0], 2.68, q[1], 1.5, 0.36, f.n[0], f.n[1], false); }
    // bridge from the round stair tower: rails and a roof on the link, black gate below, the stair down to the porch
    const x0 = 20.2, z0 = 78.7, z1 = 85.4, y = 3.6, m = kit.buf('metal', x0, 80); kit.box('white', 23.7, 6.35, 82, 7.4, 0.22, 7.0, 0, K.white, 0.5);
    for (const z of [78.9, 82.1, 85.2]) for (const x of [20.4, 26.6]) box('white', x, z, y, 6.25, 0.24, 0.24, K.white);
    for (const h of [0.35, 0.65, 0.95]) { m.beam([x0 + 0.1, y + 0.4 + h, z0 + 0.1], [x0 + 0.1, y + 0.4 + h, 82.0], 0.04, 0.04, K.rail); m.beam([x0 + 0.1, y + 0.4 + h, z0 + 0.1], [27, y + 0.4 + h, z0 + 0.1], 0.04, 0.04, K.rail); }
    box('dark', x0 - 0.02, 80.6, 0.05, 2.5, 0.06, 2.4, K.dark); for (let z = 79.5; z < 81.8; z += 0.2) m.beam([x0 - 0.08, 0.05, z], [x0 - 0.08, 2.5, z], 0.03, 0.03, K.rail); for (const h of [0.1, 1.2, 2.45]) m.beam([x0 - 0.08, h, 79.4], [x0 - 0.08, h, 81.8], 0.05, 0.05, K.rail);
    const n = 21, X0 = 14.9, zs = 83.4, sw = 1.5; // steps along the mess wall, up to the bridge
    for (let k = 0; k < n; k++) { const x = X0 + ((x0 - X0) * (k + 0.5)) / n, h = (y * (k + 1)) / n; box('granite', x, zs, Math.max(0, h - 0.42), h, (x0 - X0) / n + 0.02, sw, k % 2 ? K.stone : K.stoneDark); }
    for (const e2 of [-1, 1]) { const z = zs + (e2 * sw) / 2; for (const h of [0.45, 0.9]) m.beam([X0, h, z], [x0, y + h, z], 0.045, 0.045, K.rail); for (let k = 0; k <= 6; k++) { const x = X0 + ((x0 - X0) * k) / 6, h = (y * k) / 6; m.beam([x, h, z], [x, h + 0.9, z], 0.04, 0.04, K.rail); } }
    { // the flight's white underside, its two cheeks up to the steps
      const g = kit.buf('white', X0, zs), x2 = X0 + 0.7, y2 = y - 0.45, up = 0.3;
      quad3(g, [[x2, 0.02, zs - sw / 2], [x0, y2, zs - sw / 2], [x0, y2, zs + sw / 2], [x2, 0.02, zs + sw / 2]], [0.5, -0.85, 0], K.white);
      for (const e2 of [-1, 1]) { const z = zs + e2 * (sw / 2 - 0.01); quad3(g, [[x2, 0.02, z], [x0, y2, z], [x0, y2 + up, z], [x2, 0.02 + up, z]], [0, 0, e2], K.white); }
    }
    kit.collision.addPolygon([[X0 + 0.1, zs - sw / 2], [x0, zs - sw / 2], [x0, zs + sw / 2], [X0 + 0.1, zs + sw / 2]], 4.4, 'concrete', 'wall'); void z1;
  }
  // ---------------------------------------------------------------- way into the IT block: cactus, pots, signs on the corner walls
  {
    for (const [x, z, n, h, y0] of [[-5.05, 77.05, 30, 2.35, 1.12], [-4.75, 79.0, 18, 2.0, 0.05]] as const) { // candelabra spurge: ribbed arms that bend out of the stem and go straight up
      const g = kit.buf('paint', x, z), arm = (p: [number, number, number], q: [number, number, number], s: number, c: THREE.Color) => { g.beam(p, q, s, s * 0.3, c); g.beam(p, q, s * 0.3, s, c); };
      arm([x, y0, z], [x, y0 + h, z], 0.12, K.cactus); for (let k = 0; k < n; k++) { const f = k / n, a = k * 2.4, y = y0 + h * (0.04 + f * 0.6), r = 0.09 + 0.17 * Math.sin(Math.PI * Math.min(1, 0.25 + f)) * (0.6 + ((k * 7) % 5) * 0.12), c = K.cactus.clone().multiplyScalar(0.8 + ((k * 7) % 5) * 0.1), e: [number, number, number] = [x + Math.cos(a) * r, y + 0.2, z + Math.sin(a) * r], tip = y0 + h * Math.min(0.97, 0.42 + f * 0.5 + ((k * 5) % 7) * 0.03); arm([x, y, z], e, 0.06, c); arm(e, [e[0] + Math.cos(a) * 0.05, tip, e[2] + Math.sin(a) * 0.05], 0.072, c); }
    }
    pot(kit, -5.2, 79.9, 0, 0.04, 0.3, K.potDark); pot(kit, -5.4, 78.3, 2, 0.04, 0.17); pot(kit, -4.9, 81.8, 0, 0.04, 0.3, K.potDark); drum(kit, -10.4, 82.05, col('#b02a45'));
    kit.buf('concrete', -11.8, 82).beam([-12.6, 0.2, 82.1], [-11.0, 0.2, 82.15], 0.3, 0.3, K.conc); // length of drain pipe
    kit.signQuad(W.itArrow, -9.46, 3.0, 79.6, 1.25, 0.8, 1, 0, false);
    // manhole with a pot on it in the middle of the paving
    box('concrete', -9.6, 85.4, 0, 0.1, 1.7, 1.2, K.conc); box('metal', -9.6, 85.4, 0.09, 0.115, 1.2, 0.8, K.concDark); pot(kit, -9.6, 85.4, 2, 0.11, 0.17);
  }
  // ---------------------------------------------------------------- court of the NB block
  {
    kit.signQuad(W.nbArrow, -16.44, 2.95, 88.6, 1.15, 0.55, 1, 0, false);
    for (const [x, z, k] of [[-16.0, 87.4, 2], [-15.9, 90.2, 3], [-15.8, 119.6, 1], [-6.2, 121.8, 3], [-13.0, 121.9, 1]] as const) pot(kit, x, z, k, 0.06, 0.2);
    // arecas in pots along the paver yard's edge, a few planted out
    for (const [x, z, h] of [[-7.7, 93.2, 1.9], [-7.6, 95.6, 1.3], [-7.6, 97.7, 1.2], [-7.6, 99.8, 1.25], [-7.5, 101.9, 1.1], [-7.4, 104.0, 1.3]]) { pot(kit, x, z, 0, 0.05, h > 1.5 ? 0.3 : 0.24); }
    leafy(kit, -8.0, 0.5, 92.6, 0.75, GRASS); plant(kit, 'hy_arecas', 34, 1.6, (x, y, z, r) => tuft(kit, x, y, z, 0.35 + r() * 0.3, 0.16 + r() * 0.16, GRASS));
    for (const [x, z] of [[-13.8, 93], [-12.6, 103], [-13.6, 113], [-6.4, 110]]) { box('concrete', x, z, 0.03, 0.14, 1.1, 0.9, K.conc); box('metal', x, z, 0.13, 0.15, 0.8, 0.6, K.rust); }
    for (const z of [92.5, 99, 107, 115]) { box('concrete', -15.9, z, 0, 0.1, 0.8, 1.5, K.conc); box('metal', -15.9, z, 0.095, 0.11, 0.55, 1.2, K.rust); }
    // pump house: red render, thick roof slab, louvres, a rusty rail and the sump cover beside it
    const P = SOUTH.cream.pump, H = 2.3, [x0, z0, x1, z1] = [P[0][0], P[0][1], P[2][0], P[2][1]], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    box('white', cx, cz, 0, H, x1 - x0, z1 - z0, K.terra); box('plaster', cx, cz, 0, 0.35, x1 - x0 + 0.05, z1 - z0 + 0.05, K.concDark); box('plaster', cx - 0.15, cz, H, H + 0.2, x1 - x0 + 0.7, z1 - z0 + 0.6, K.terraDark); pot(kit, -6.0, 89.9, 0, 0.06, 0.24); pot(kit, -3.0, 89.2, 3, 0.07, 0.2);
    for (const [x, z, w, d] of [[cx - 0.4, z0 - 0.02, 1.1, 0.05], [x0 - 0.02, cz, 0.05, 1.1]]) { box('dark', x, z, 1.35, 1.95, w, d, K.dark); for (let k = 0; k < 5; k++) box('dark', x, z, 1.4 + k * 0.12, 1.44 + k * 0.12, w + 0.04, d + 0.05, K.rail); }
    box('metal', x0 - 0.03, cz + 1.05, 0.05, 1.95, 0.06, 0.8, K.rust);
    const m = kit.buf('metal', -4, 90.8); for (const [p, q] of [[[-3.4, 0.6, 91.05], [-2.3, 0.6, 91.05]], [[-3.4, 0, 91.05], [-3.4, 0.6, 91.05]], [[-2.3, 0, 91.05], [-2.3, 0.6, 91.05]]] as [[number, number, number], [number, number, number]][]) m.beam(p, q, 0.05, 0.05, K.rust);
    box('concrete', -5.9, 95.4, 0.04, 0.2, 1.0, 1.0, K.conc); box('metal', -5.9, 95.4, 0.19, 0.22, 0.8, 0.8, K.rust); m.beam([-5.0, 2.55, 94.1], [-5.8, 0.25, 95.2], 0.14, 0.1, K.wood);
    // way into the NB / NBX wing: cream recess, dark doorway, the name plate
    const e = new BayWall(ctx, [-6.0, 122.5], [-12.4, 122.5], 'hCream', fac); e.box('white', 3.2, 0.06, 0, 2.75, 5.4, 0.12, K.cream); e.box('dark', 2.2, 0.14, 0, 2.35, 1.9, 0.06, K.dark); e.box('wood', 1.3, 0.16, 0, 2.35, 0.09, 0.08, K.wood); e.box('wood', 3.1, 0.16, 0, 2.35, 0.09, 0.08, K.wood); e.box('glass', 4.7, 0.14, 0.95, 2.2, 1.3, 0.06, K.glass); e.box('concrete', 3.2, 0.75, 2.8, 2.98, 6.0, 1.5, K.concDark); e.box('granite', 3.2, 0.7, 0, 0.12, 5.6, 1.4, K.stoneDark);
    { const q = e.at(3.2, 1.52); kit.signQuad(W.nbx, q[0], 2.89 + 0.24, q[1], 1.5, 0.38, e.n[0], e.n[1], true); }
  }
  // ---------------------------------------------------------------- gate at the west end of the lane, its leaf swung against the NB block
  {
    const x = -26.3; for (const z of [82.35, 85.6]) { box('plaster', x, z, 0, 2.5, 0.42, 0.42, K.terra); box('plaster', x, z, 2.5, 2.6, 0.54, 0.54, K.terraDark); kit.collision.addPolygon([[x - 0.21, z - 0.21], [x + 0.21, z - 0.21], [x + 0.21, z + 0.21], [x - 0.21, z + 0.21]], 2.6, 'concrete', 'wall'); }
    const g = kit.buf('metal', x, 85), a: V2 = [x + 0.25, 85.62], b: V2 = [x + 3.1, 85.5]; for (let k = 0; k < 10; k++) g.beam([a[0], 0.2 + k * 0.19, a[1]], [b[0], 0.2 + k * 0.19, b[1]], 0.03, 0.14, K.rail); for (const t of [0, 0.5, 1]) { const p = a[0] + (b[0] - a[0]) * t, q = a[1] + (b[1] - a[1]) * t; g.beam([p, 0.08, q - 0.03], [p, 2.05, q - 0.03], 0.06, 0.06, K.rail); }
    for (const t of [0, 0.33, 0.66, 1]) { const p = a[0] + (b[0] - a[0]) * t, q = a[1] + (b[1] - a[1]) * t; g.beam([p, 2.05, q], [p, 2.6, q - 0.22], 0.035, 0.035, K.rail); } for (const h of [2.2, 2.38, 2.56]) g.beam([a[0], h, a[1] - (h - 2.05) * 0.4], [b[0], h, b[1] - (h - 2.05) * 0.4], 0.012, 0.012, K.rust);
    kit.collision.addSegment(a, b, 0.1, 2.1, 'metal', 'railing');
    tuft(kit, -14.6, 0.08, 83.3, 0.6, 0.4, GRASS); tuft(kit, -17.9, 0.08, 83.2, 0.7, 0.4, GRASS);
  }
  // ---------------------------------------------------------------- treatment tanks behind G-Block: rails, walkway, ladder, pipes, blowers under a white sheet roof
  {
    const m = kit.buf('metal', -48, 72), top = 3.0;
    for (const [p, q] of [[[-44.6, 64.4], [-44.2, 81.7]], [[-51.4, 64.6], [-51.05, 81.8]]] as [V2, V2][]) { // rails along the long walls
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(L / 1.6), P = (t: number, h: number): [number, number, number] => [p[0] + (q[0] - p[0]) * t, h, p[1] + (q[1] - p[1]) * t];
      for (let k = 0; k <= n; k++) m.beam(P(k / n, top), P(k / n, top + 1), 0.045, 0.045, K.rust); for (const h of [0.52, 1]) m.beam(P(0, top + h), P(1, top + h), 0.04, 0.04, K.rust);
    }
    const lx = -43.95, lz = 74.0; for (const o of [-0.22, 0.22]) m.beam([lx, 0.05, lz + o], [lx, top + 1, lz + o], 0.05, 0.05, K.rust); for (let y = 0.35; y < top + 0.1; y += 0.3) m.beam([lx, y, lz - 0.22], [lx, y, lz + 0.22], 0.03, 0.03, K.rust);
    const pipe = (pts: [number, number, number][], d: number, c: THREE.Color) => { for (let i = 1; i < pts.length; i++) { m.beam(pts[i - 1], pts[i], d, d * 0.55, c); m.beam(pts[i - 1], pts[i], d * 0.55, d, c); m.beam(pts[i - 1], pts[i], d * 0.84, d * 0.84, c); } };
    pipe([[-44.1, 0.35, 66], [-43.9, 0.35, 82.6], [-44.6, 0.35, 83.7], [-47.2, 0.35, 84.0], [-47.6, 0.35, 84.7]], 0.16, K.blue); for (const [x, z] of [[-44.05, 68], [-44.02, 71.5], [-43.98, 76], [-43.93, 80.5], [-45.8, 83.85]]) box('concrete', x, z, 0, 0.27, 0.22, 0.22, K.conc); pipe([[-44.2, 2.5, 67], [-43.98, 2.5, 72.6], [-43.95, 0.3, 72.7]], 0.12, col('#a7a9a4')); pipe([[-47.5, 0.5, 84], [-47.5, 0.5, 82.1], [-47.5, 3.2, 82.1], [-47.4, 3.2, 81.4]], 0.14, col('#a7a9a4'));
    for (const z of [68.9, 76.4]) { m.cylinder(-43.98, 0.28, z, 0.05, 0.4, 6, K.rust); m.cylinder(-43.98, 0.66, z, 0.17, 0.035, 12, col('#a03a2e')); }
    // the roof: x −51.5…−43.6, z 83…87.4, low side to the south
    for (const [x, z] of [[-51.2, 83.3], [-47.5, 83.3], [-43.9, 83.3], [-51.2, 87.1], [-47.5, 87.1], [-43.9, 87.1]]) { m.beam([x, 0, z], [x, z < 85 ? 3.2 : 2.7, z], 0.09, 0.09, K.concDark); kit.collision.addCircle(x, z, 0.08, 2.8, 'metal', 'post'); }
    const rf = kit.buf('paint', -47.5, 85), y = (z: number) => 3.28 - (z - 83) * 0.13; quad3(rf, [[-51.6, y(83), 83], [-43.5, y(83), 83], [-43.5, y(87.5), 87.5], [-51.6, y(87.5), 87.5]], [0, 1, 0.13], K.white); quad3(rf, [[-51.6, y(83) - 0.03, 83], [-43.5, y(83) - 0.03, 83], [-43.5, y(87.5) - 0.03, 87.5], [-51.6, y(87.5) - 0.03, 87.5]], [0, -1, -0.13], K.concDark);
    for (const z of [83.2, 85.2, 87.3]) m.beam([-51.6, y(z) - 0.09, z], [-43.5, y(z) - 0.09, z], 0.06, 0.1, K.rust);
    for (const x of [-50.0, -47.9]) { box('concrete', x, 85.2, 0, 0.22, 1.5, 1.9, K.conc); box('paint', x - 0.25, 84.9, 0.22, 0.85, 0.65, 0.8, col('#3f6f95')); m.cylinder(x + 0.35, 0.22, 85.0, 0.2, 0.62, 12, K.pot, true, 0.27); box('metal', x, 85.7, 0.22, 0.7, 1.1, 0.35, K.concDark); kit.collision.addPolygon([[x - 0.75, 84.25], [x + 0.75, 84.25], [x + 0.75, 86.15], [x - 0.75, 86.15]], 0.9, 'metal', 'prop'); }
    { // control panel of the blowers on an angle-iron stand
      const c = col('#9b9c95'); for (const z of [84.82, 85.98]) for (const x of [-44.33, -44.07]) box('metal', x, z, 0, 0.52, 0.05, 0.05, K.concDark); box('paint', -44.2, 85.4, 0.5, 2.0, 0.35, 1.3, c); box('metal', -44.24, 85.4, 2.0, 2.05, 0.55, 1.4, c.clone().multiplyScalar(0.8));
      for (const z of [84.76, 85.4, 86.04]) box('dark', -44.38, z, 0.56, 1.94, 0.01, 0.012, K.dark); for (const z of [85.32, 85.48]) box('dark', -44.39, z, 1.2, 1.34, 0.03, 0.03, K.dark); for (const [z, h] of [[84.95, '#a8342a'], [85.1, '#3f7a45'], [85.6, '#c0a23a'], [85.75, '#a8342a']] as [number, string][]) box('paint', -44.385, z, 1.62, 1.67, 0.02, 0.05, col(h)); box('white', -44.385, 85.02, 1.72, 1.84, 0.01, 0.3, K.conc);
      for (const z of [85.1, 85.5, 85.8]) box('dark', -44.12, z, 0.02, 0.5, 0.05, 0.05, K.dark);
    } kit.collision.addPolygon([[-44.4, 84.7], [-44.0, 84.7], [-44.0, 86.1], [-44.4, 86.1]], 2.1, 'metal', 'prop');
    box('concrete', -45.2, 89.4, 0, 0.12, 7.0, 3.0, K.concDark);
    const r = rng(915); for (let i = 0; i < 260; i++) { const x = -69 + r() * 13, z = 63.4 + r() * 24.4, a = area('hy_scrub'); if (!pointInPoly(x, z, a.poly)) continue; const q = r(); if (q < 0.05) leafy(kit, x, 0.04, z, 0.7 + r() * 0.7, GRASS); else if (q < 0.1) cycad3(kit, x, 0.04, z, 0.7 + r() * 0.5, GRASS, 1.2); else tuft(kit, x, 0.03, z, 0.6 + r() * 0.6, 0.35 + r() * 0.45, q < 0.3 ? new THREE.Color(1.5, 1.25, 0.7) : GRASS); }
  }
  // ---------------------------------------------------------------- the two kerbed beds left in the yards (Y.beds): shrubs and grass on heaped earth
  for (const [bx, bz, a, b] of SOUTH.yard.beds) {
    const r = rng(Math.round(bx * 71 + bz * 13)), n = Math.round(a * b * 5.5);
    for (let i = 0; i < n; i++) { const x = bx + (r() * 2 - 1) * (a - 0.3), z = bz + (r() * 2 - 1) * (b - 0.3), q = r(); if (q < 0.1) croton(kit, x, 0.2, z, 0.6 + r() * 0.5); else if (q < 0.16) leafy(kit, x, 0.2, z, 0.5 + r() * 0.4, GRASS); else if (q < 0.3) arecaClump(kit, x, 0.18, z, 0.7 + r() * 0.6); else if (q < 0.45) cycad3(kit, x, 0.18, z, 0.5 + r() * 0.3, GRASS); else tuft(kit, x, 0.17, z, 0.45 + r() * 0.4, 0.22 + r() * 0.25, GRASS); }
  }
}
