import * as THREE from 'three';
import { furnitureGeometry } from './furniture/kit';
import { furnitureMaterial } from './furniture/material';
import { distToSegment, hash2, pointInPoly, polylineToStrip, rng, samplePolyline, scatterInPolygon, signedArea } from './geom';
import { col, type DetailKey, type WorldKit } from './kit';
import { AREAS, BED_WRECKS, BUILDINGS, EAST_PLAZA, loopKerbX, LOW_WALLS, PARKING, PATHS, ROADS, type V2 } from './layout';
import { buildThinkerPlace, nearThinker } from './thinker';
import type { TreeSpecies } from './trees';
import { potMix, RED_SOIL, redBed } from './vegetation/garden/choose';
import { broadleafGeometry, foliageMaterial, fountainGrassGeometry, frondShrubGeometry, grassMoundGeometry, hedgeCardGeometry, heliconiaGeometry, leafyShrubGeometry } from './vegetation/shrubs';

// ------------------------------------------------------------------------------------------------ small reusable pieces

/** Black cube planter with a cycad / dracaena (instanced) + collision. */
export function planterCube(kit: WorldKit, x: number, z: number, size = 0.8, y = 0): void {
  const s = kit.instSet('planterCube', () => ({ geo: furnitureGeometry('planter_cube'), mat: furnitureMaterial() }));
  kit.addInst(s, new THREE.Vector3(x, y, z), Math.floor(hash2(x, z) * 4) * Math.PI / 2 + (hash2(z, x) - 0.5) * 0.05, size);
  const h = hash2(x * 5.3 + 1, z * 3.1), key = h < 0.3 ? 'cycad' : h < 0.5 ? 'agave' : h < 0.68 ? 'fern' : h < 0.84 ? 'cordyline' : 'dumbcane';
  kit.addPlant(key, x, y + size - 0.03, z, (key === 'agave' ? 1.15 : key === 'fern' ? 1.1 : 0.85) * (0.9 + hash2(x * 3, z * 7) * 0.3));
  kit.collision.addCircle(x, z, size * 0.66, y + size, 'concrete', 'planter');
}

/** Leaf tint for a shrub clump (mostly greens, a few yellow-green / dark). */
function shrubTint(h: number): THREE.Color {
  const b = 0.82 + h * 0.3;
  return h < 0.12 ? new THREE.Color(1.15, 1.2, 0.7) : new THREE.Color(b * (0.95 + h * 0.1), b, b * (1.05 - h * 0.15));
}

/** Purple heart (Tradescantia pallida) / maroon ground-cover tint for cycad(). */
export const PURPLE_HEART = new THREE.Color(1.9, 0.5, 1.6);
/** Maroon Iresine / Acalypha ground-cover tint. */
export const MAROON_LEAF = new THREE.Color(1.8, 0.42, 0.45);

/** Whether the shrub at a spot is the rounded leafy one rather than fronds. */
const isLeafy = (x: number, z: number): boolean => hash2(x * 5.3 + 1, z * 3.1) < 0.35;

/**
 * Shrub clump (instanced): cycad / fern / dracaena fronds, or (about a third, by position hash) a rounded leafy
 * shrub, so planted beds read as mixed planting. `tint` multiplies the leaf colour (e.g. PURPLE_HEART).
 */
export function cycad(kit: WorldKit, x: number, y: number, z: number, scale = 1, tint?: THREE.Color, fronds = false): void {
  const h = hash2(x * 11, z * 5);
  const leafy = !fronds && isLeafy(x, z);
  const s = leafy
    ? kit.instSet('shrubLeafy', () => ({ geo: leafyShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }))
    : kit.instSet('cycad', () => ({ geo: frondShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }));
  kit.addInst(s, new THREE.Vector3(x, y, z), h * Math.PI * 2, scale * (leafy ? 0.95 : 1), tint ?? shrubTint(h));
}

/**
 * A hedge / shrub box along a segment: an inset core box (hedge texture) wrapped in instanced leaf-cluster cards on
 * the top and both sides, so the silhouette is leafy rather than boxy. key: 'hedge' green, 'lime' golden-lime,
 * 'murraya' dark green with white flowers.
 */
export function hedgeBox(kit: WorldKit, key: DetailKey, a: V2, b: V2, y0: number, y1: number, thick: number): void {
  const set = kit.instSet('hedgeFluff', () => ({ geo: hedgeCardGeometry(), mat: foliageMaterial('hedge'), cast: false, colored: true }));
  if (redBed(a[0] + 0.3, a[1])) { looseRow(kit, a, b, y0, y1, thick); return; }
  // the core is only the shade between the leaves
  const shade = col(key === 'lime' ? '#8f9a4c' : '#6d7d5c').multiplyScalar(0.3 + hash2(a[0], a[1]) * 0.04);
  kit.segBox('hedge', a, b, y0, y1 - 0.06, thick * 0.8, shade, 0, -0.06, 0.5);
  kit.segBox('hedge', a, b, y1 - 0.12, y1 + 0.04, thick * 0.6, shade, 0, -0.3, 0.5);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 0.05) return;
  const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
  const base = key === 'lime' ? new THREE.Color(0.98, 1.02, 0.5) : key === 'murraya' ? new THREE.Color(0.95, 1.02, 0.95) : new THREE.Color(0.8, 0.92, 0.8);
  const r = rng(Math.floor(a[0] * 131 + a[1] * 17 + y0 * 7) >>> 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), zAxis = new THREE.Vector3(), xAxis = new THREE.Vector3(), yAxis = new THREE.Vector3();
  const card = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, size: number) => {
    zAxis.set(nx + (r() - 0.5) * 1.1, ny + (r() - 0.5) * 0.9, nz + (r() - 0.5) * 1.1).normalize();
    xAxis.set(0, 1, 0).cross(zAxis);
    if (xAxis.lengthSq() < 1e-3) xAxis.set(dx, 0, dz);
    xAxis.normalize();
    yAxis.crossVectors(zAxis, xAxis);
    m.makeBasis(xAxis, yAxis, zAxis);
    q.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * Math.PI * 2));
    m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(size, size, size));
    kit.addInstMatrix(set, m.clone(), base.clone().multiplyScalar(0.88 + r() * 0.24));
  };
  const rows = Math.max(1, Math.round(thick / 0.45));
  for (let s = 0.15; s <= L - 0.1; s += 0.36) {
    for (let k = 0; k < rows; k++) {
      const o = ((k + 0.5) / rows - 0.5) * thick * 0.8 + (r() - 0.5) * 0.12;
      const t = s + (r() - 0.5) * 0.15;
      card(a[0] + dx * t - dz * o, y1 + 0.06 + r() * 0.1, a[1] + dz * t + dx * o, 0, 1, 0, 0.5 + r() * 0.2);
    }
  }
  const vr = Math.max(1, Math.round((y1 - y0) / 0.42));
  for (const side of [-1, 1]) {
    for (let s = 0.2; s <= L - 0.1; s += 0.4) {
      for (let k = 0; k < vr; k++) {
        const y = y0 + ((k + 0.65) / vr) * (y1 - y0) + (r() - 0.5) * 0.08;
        const t = s + (r() - 0.5) * 0.15;
        const o = side * (thick * 0.42 + 0.06 + r() * 0.08);
        card(a[0] + dx * t - dz * o, y, a[1] + dz * t + dx * o, -dz * side, 0.55, dx * side, 0.5 + r() * 0.18);
      }
    }
  }
  const er = Math.max(1, Math.round(thick / 0.34));
  for (const [p, s] of [[a, -1], [b, 1]] as [V2, number][]) { // the two ends
    for (let i = 0; i < er; i++) for (let k = 0; k < vr; k++) {
      const o = ((i + 0.5) / er - 0.5) * thick * 0.85 + (r() - 0.5) * 0.08, y = y0 + ((k + 0.65) / vr) * (y1 - y0) + (r() - 0.5) * 0.08, e = s * (0.02 + r() * 0.06);
      card(p[0] + dx * e - dz * o, y, p[1] + dz * e + dx * o, dx * s, 0.55, dz * s, 0.46 + r() * 0.16);
    }
  }
}

/** Unclipped bushes with red flowers where a hedge was asked for (March 2026 walk 3:02: both rows right of the garden path). */
function looseRow(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, thick: number): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, r = rng(Math.floor(a[0] * 31 - a[1] * 57) >>> 0);
  for (let s = 0.2; s < L; s += 0.52) for (const o of [-0.24, 0.24]) {
    const t = s + (o > 0 ? 0.26 : 0) + (r() - 0.5) * 0.2, k = ((y1 - y0) / 0.9) * (0.95 + r() * 0.35);
    if (t < L) kit.addPlant('firebush', a[0] + dx * t - dz * o * thick, y0 - 0.02, a[1] + dz * t + dx * o * thick, k, { yaw: r() * 6.28 });
  }
}

/**
 * Creepers standing proud of a green-mesh screen: instanced leaf sprays on the `side` face (+1 = left of a → b), hung
 * thickest at the foot and thinning upward. `on(s)` tells where the mesh panels are (s = metres from a).
 */
export function creepers(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, side: number, off: number, on: (s: number) => boolean): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz * side, nz = dx * side;
  const r = rng(Math.floor(Math.abs(a[0] * 91 + a[1] * 37 + y0 * 11)) + 5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let s = 0.2; s < L - 0.1; s += 0.34) {
    if (!on(s)) continue;
    const reach = 0.5 + 0.32 * Math.sin(s * 0.9 + a[0]) + 0.22 * Math.sin(s * 2.3) + 0.35 * r(); // how high this strand climbs
    for (let h = 0.15; h < y1 - y0 - 0.1; h += 0.34) {
      const t = h / (y1 - y0);
      if (r() < 0.12 + 0.75 * THREE.MathUtils.smoothstep(t, reach - 0.25, reach + 0.3)) continue;
      const d = off + 0.04 + r() * 0.14 * (1.1 - t), sp = s + (r() - 0.5) * 0.3, size = (0.34 + r() * 0.3) * 1.75;
      z.set(nx + (r() - 0.5) * 0.7, 0.15 + (r() - 0.4) * 0.5, nz + (r() - 0.5) * 0.7).normalize();
      x.set(0, 1, 0).cross(z).normalize(); y.crossVectors(z, x);
      m.makeBasis(x, y, z);
      q.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(Z, r() * 6.28));
      const k = (0.62 + r() * 0.5) * (0.75 + 0.35 * t);
      kit.addLeaves('vine', Math.floor(s * 7 + h * 13), m.compose(new THREE.Vector3(a[0] + dx * sp + nx * d, y0 + h + (r() - 0.5) * 0.2, a[1] + dz * sp + nz * d), q, new THREE.Vector3(size, size, size)).clone(), new THREE.Color(k * (1 + r() * 0.25), k * 1.1, k));
    }
  }
}

/**
 * Plants hanging over an edge (roof planters, decks): leaf sprays on the left side of a → b, thick at the top edge `y`
 * and thinning over `drop` metres. `on(s)` tells where they grow (metres from a).
 */
export function hangingPlants(kit: WorldKit, a: V2, b: V2, y: number, drop: number, seed: number, on: (s: number) => boolean = () => true): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz, nz = dx;
  const r = rng(seed * 977 + 13), m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(), x = new THREE.Vector3(), u = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let s = 0.12; s < L; s += 0.26) {
    if (!on(s)) continue;
    const reach = drop * (0.35 + 0.35 * Math.abs(Math.sin(s * 1.7 + seed)) + 0.3 * r());
    for (let h = -0.05; h < reach; h += 0.27) {
      const k = h / drop, sp = s + (r() - 0.5) * 0.25, d = 0.05 + r() * 0.16, size = (0.44 + r() * 0.24) * (1.05 - k * 0.4) * 1.6;
      z.set(nx + (r() - 0.5) * 1.1, 0.35 + (r() - 0.5) * 0.8, nz + (r() - 0.5) * 1.1).normalize();
      x.set(0, 1, 0).cross(z).normalize(); u.crossVectors(z, x);
      m.makeBasis(x, u, z);
      q.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.PI + (r() - 0.5) * 2.4)); // (they hang)
      const c = 0.76 + r() * 0.42;
      kit.addLeaves('vine', Math.floor(s * 7 + h * 13), m.compose(new THREE.Vector3(a[0] + dx * sp + nx * d, y - h + (r() - 0.5) * 0.14, a[1] + dz * sp + nz * d), q, new THREE.Vector3(size, size, size)).clone(), new THREE.Color(c * (1 + r() * 0.25), c * 1.08, c));
    }
  }
}

/** Tree through the campus tree hook. */
export function sapling(kit: WorldKit, x: number, z: number, sp: TreeSpecies = 'sapling', scale = 1, collide = true): void {
  kit.addTree(sp, x, z, scale, collide);
}

/** Areca clump growing from the ground, `h` metres tall (instanced fronds). */
export function arecaClump(kit: WorldKit, x: number, y: number, z: number, h: number): void {
  const set = kit.instSet('cycad', () => ({ geo: frondShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true })), q = hash2(x * 7.7, z * 3.3);
  for (let i = 0; i < 5; i++) { const a = q * 6 + i * 2.4, t = 0.7 + ((q * 7 + i * 0.37) % 1) * 0.5, f = i / 4; kit.addInst(set, new THREE.Vector3(x + Math.cos(a) * 0.22, y + f * h * 0.36, z + Math.sin(a) * 0.22), a, new THREE.Vector3(h * (0.95 - f * 0.2), h * (0.62 + f * 0.24), h * (0.95 - f * 0.2)), new THREE.Color(1.05 * t, 1.12 * t, 0.62 * t)); }
}

/** Norfolk pine: straight stem with flat tiers of branches that get shorter to the top (instanced rosettes). */
export function norfolkPine(kit: WorldKit, x: number, z: number, h: number): void {
  const g = kit.buf('concrete', x, z), bark = col('#6a5d50'), n = Math.round(h * 1.15), set = kit.instSet('cycad', () => ({ geo: frondShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }));
  for (let i = 0; i < 2; i++) g.cylinder(x, (h * i) / 2, z, 0.26 - i * 0.12, h / 2, 8, bark, false, 0.14 - i * 0.12);
  for (let i = 0; i < n; i++) { const f = i / (n - 1), y = 3 + (h - 3) * f, r = 2.9 * Math.pow(1 - f, 0.8) + 0.35, t = 0.55 + hash2(i, h) * 0.2; kit.addInst(set, new THREE.Vector3(x, y - 0.05 * r, z), i * 2.4, new THREE.Vector3(r * 1.3, r * 0.42, r * 1.3), new THREE.Color(0.72 * t, 0.95 * t, 0.7 * t)); }
  kit.collision.addCircle(x, z, 0.28, h, 'wood', 'tree');
}

/** Mixed planting that fills a bed: low at the edge, up to `tall` metres in the middle; ferns, broad leaves, canes, shrubs. Instanced, no collision. */
export function mixedBed(kit: WorldKit, poly: V2[], y: number, seed: number, tall = 1.1, step = 0.44): void {
  const leaf = (key: 'broad' | 'shrub', name: string, geo: () => THREE.BufferGeometry) => kit.instSet(name, () => ({ geo: geo(), mat: foliageMaterial(key), cast: false, colored: true }));
  const big = leaf('broad', 'broadleaf', broadleafGeometry), cane = leaf('broad', 'heliconia', heliconiaGeometry), frond = leaf('shrub', 'cycad', frondShrubGeometry), bush = leaf('shrub', 'shrubLeafy', leafyShrubGeometry), r = rng(seed * 131 + 7), n = Math.ceil(Math.abs(signedArea(poly)) / (step * step) / 0.7);
  for (const [x, z] of scatterInPolygon(poly, n, step, seed)) {
    let d = 9; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; d = Math.min(d, distToSegment(x, z, a[0], a[1], b[0], b[1])); }
    if (d < 0.14) continue;
    const h = tall * Math.min(1, 0.45 + d * 0.6) * (0.75 + r() * 0.5), k = r(), t = 0.78 + r() * 0.44, g = (a: number, b: number, c: number) => new THREE.Color(a * t, b * t, c * t), at = new THREE.Vector3(x, y - 0.03, z), yaw = r() * 6.28;
    if (k < 0.34) kit.addInst(big, at, yaw, new THREE.Vector3(h * 1.05, h * 1.15, h * 1.05), k < 0.12 ? g(0.05, 0.105, 0.04) : g(0.085, 0.18, 0.035));
    else if (k < 0.46 && d > 0.5) kit.addInst(cane, at, yaw, new THREE.Vector3(0.9, h * 1.3, 0.9), g(0.1, 0.2, 0.05));
    else if (k < 0.8) kit.addInst(frond, at, yaw, new THREE.Vector3(h * 1.05, h * 1.2, h * 1.05), k > 0.74 ? g(1.35, 1.3, 0.6) : g(1.05, 1.08, 0.78));
    else kit.addInst(bush, at, yaw, new THREE.Vector3(0.75, h, 0.75), k > 0.93 ? g(1.5, 1.2, 0.45) : g(1, 1.05, 0.8));
  }
}

/** Dense heliconia / ginger planting between a and b on dark soil at height y, 1.2–1.9 m tall (2026 tour 8:32, GJB plaza edge). */
export function heliconiaRow(kit: WorldKit, a: V2, b: V2, y: number, thick: number, tall = 1.5): void {
  const set = kit.instSet('heliconia', () => ({ geo: heliconiaGeometry(), mat: foliageMaterial('broad'), cast: false, colored: true }));
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, r = rng(Math.floor(a[0] * 97 + b[1] * 31) >>> 0), rows = Math.max(1, Math.round(thick / 0.34));
  kit.segBox('dark', a, b, y - 0.06, y, thick, col('#4a3224'));
  for (let k = 0; k < rows; k++) for (let s = 0.2 + r() * 0.15; s < L - 0.1; s += 0.4) {
    const o = ((k + 0.5) / rows - 0.5) * thick * 0.82 + (r() - 0.5) * 0.1, h = tall * (0.78 + r() * 0.5), w = 0.95 + r() * 0.5;
    kit.addInst(set, new THREE.Vector3(a[0] + dx * s - dz * o, y - 0.02, a[1] + dz * s + dx * o), r() * 6.28, new THREE.Vector3(w, h, w), new THREE.Color(0.17 + r() * 0.07, 0.27, 0.075).multiplyScalar(0.65 + r() * 0.65));
  }
}

// ------------------------------------------------------------------------------------------------ fountain grass

/** Fountain-grass mound (instanced; leaf atlas + wind), in flower or plain green. */
export function tuftSet(kit: WorldKit, plumes = true) {
  return kit.instSet(plumes ? 'grassTuft' : 'grassGreen', () => ({ geo: fountainGrassGeometry(plumes), mat: foliageMaterial('grass'), cast: false, colored: true }));
}

/** Raised bed strip along a polyline (offset sideways) filled with fountain-grass tufts. */
function grassBed(kit: WorldKit, pts: V2[], offset: number, width: number, seed: number, opts: { kerb?: boolean; avoid?: (x: number, z: number) => boolean; tint?: 'straw' | 'purple' | 'green' } = {}): void {
  const shifted = samplePolyline(pts, 1.5, offset, 0).map((s) => s.p);
  if (shifted.length < 2) return;
  const { left, right } = polylineToStrip(shifted, width);
  const bedPoly: V2[] = [...left, ...right.slice().reverse()];
  const mulch = col(RED_SOIL);
  kit.buf('stone', shifted[0][0], shifted[0][1]).flatPoly(bedPoly, 0.07, mulch, 2);
  litterOn(kit, bedPoly, 0.072, seed);
  if (opts.kerb !== false) {
    for (const side of [left, right]) for (let i = 1; i < side.length; i++) kit.segBox('stone', side[i - 1], side[i], 0, 0.28, 0.16, col('#9d9b96'), 0, 0.02);
  }
  const set = tuftSet(kit);
  const r = rng(seed);
  const area = polylineLen(shifted) * width;
  const n = Math.floor(area / 0.55);
  for (let i = 0; i < n; i++) {
    const f = r(), s = (r() - 0.5) * (width - 0.4);
    const p = along(shifted, f);
    const x = p.p[0] - p.d[1] * s, z = p.p[1] + p.d[0] * s;
    if (opts.avoid && opts.avoid(x, z)) continue;
    if (kit.collision.blocked(x, z, 0.2)) continue;
    const h = 0.7 + r() * 0.6;
    const tint = opts.tint === 'purple' ? new THREE.Color(1.25, 0.62, 0.95) : opts.tint === 'green' ? new THREE.Color(0.8, 1.0, 0.75) : new THREE.Color(0.86, 0.82, 0.74).multiplyScalar(0.85 + r() * 0.3);
    const w = 0.75 + r() * 0.35;
    kit.addInst(set, new THREE.Vector3(x, 0.05, z), r() * Math.PI * 2, new THREE.Vector3(w, h, w * (0.9 + r() * 0.2)), tint);
  }
}

/** Under one of the cars that ran into the bed. */
const underWreck = (x: number, z: number): boolean => BED_WRECKS.some(([cx, cz, a]) => { const dx = x - cx, dz = z - cz; return Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < 2.35 && Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < 1.05; });

/**
 * Planted strip between a path and a road: from the path's stone edge (`inner` metres off its centreline, on `side`) out
 * to the back of the road kerb or `max` metres, whichever comes first. Dense fountain grass, 2 rows and more.
 */
function bedToRoad(kit: WorldKit, pts: V2[], side: 1 | -1, inner: number, max: number, seed: number, on: (x: number, z: number) => boolean): void {
  const set = tuftSet(kit), r = rng(seed), mulch = col(RED_SOIL);
  const rows = samplePolyline(pts, 1.0, 0, 0).map((s) => {
    const n: V2 = [-s.dir[1] * side, s.dir[0] * side];
    let d = inner; while (d < inner + max && !inRoad(s.p[0] + n[0] * (d + 0.1), s.p[1] + n[1] * (d + 0.1), 0.2)) d += 0.1;
    const at = (o: number): V2 => [s.p[0] + n[0] * o, s.p[1] + n[1] * o];
    return { a: at(inner + 0.1), b: at(d), w: d - inner, at };
  });
  // samplePolyline's lateral sign: make sure rows run to the wanted side (positive = the offset used by the paths' beds)
  for (let i = 1; i < rows.length; i++) {
    const p = rows[i - 1], q = rows[i];
    if (!on(q.a[0], q.a[1]) || !on(p.a[0], p.a[1])) continue;
    kit.segBox('stone', p.a, q.a, 0, 0.2, 0.14, col('#a5a39d'), 0, 0.02);
    if (p.w < 0.35 && q.w < 0.35) continue;
    kit.buf('stone', p.a[0], p.a[1]).flatPoly([p.a, q.a, q.b, p.b], 0.07, mulch, 2);
    if (i % 2) litterOn(kit, [p.a, q.a, q.b, p.b], 0.072, seed + i);
    const w = (p.w + q.w) / 2, n = Math.max(2, Math.round(w / 0.5));
    for (let k = 0; k < n; k++) {
      const f = r(), o = inner + 0.32 + r() * Math.max(0.05, w - 0.55), a = p.at(o), b = q.at(o), x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      if (underWreck(x, z)) continue;
      if (kit.collision.blocked(x, z, 0.15)) continue;
      const h = 0.8 + r() * 0.65, ww = 0.8 + r() * 0.45;
      kit.addInst(set, new THREE.Vector3(x, 0.05, z), r() * Math.PI * 2, new THREE.Vector3(ww, h, ww * (0.9 + r() * 0.2)), GRASS_TINT.clone().multiplyScalar(0.85 + r() * 0.3));
    }
  }
}

/** Blades grey-green, plumes cream (the tint multiplies both). */
export const GRASS_TINT = new THREE.Color(0.84, 0.84, 1.15);
/**
 * Clipped dark-maroon hedge block as in the entry road's south bed (March 2026 walk 0:44): dense small leaves over a nearly
 * black core, edges rounded, a few shoots standing out of the top.
 */
function maroonHedge(kit: WorldKit, a: V2, b: V2, y0: number, y1: number, thick: number): void {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, H = y1 - y0, r = rng(Math.floor(a[0] * 131 + a[1] * 17) >>> 0), core = col('#1d1019');
  kit.segBox('stone', a, b, y0, y1 - 0.24, thick - 0.34, core, 0, -0.2); kit.segBox('stone', a, b, y1 - 0.26, y1 - 0.14, thick - 0.52, core, 0, -0.32);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), roll = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1);
  /** a card at (s along, o across, h up) facing (ns, no, nh), pulled in where the block's edges are rounded */
  const card = (s: number, o: number, h: number, ns: number, no: number, nh: number, size: number) => {
    const es = Math.max(0, Math.abs(s / L - 0.5) * 2 * L - (L - 0.36)) / 0.36, eo = Math.max(0, Math.abs(o) * 2 - (thick - 0.36)) / 0.36, eh = Math.max(0, h - (H - 0.2)) / 0.2, k = Math.min(1, Math.max(es * eo, es * eh, eo * eh)) * 0.09;
    s += s < L / 2 ? k * es : -k * es; o -= Math.sign(o) * k * eo; h -= k * eh;
    Z.set(ns + (r() - 0.5) * 1.2, nh + (r() - 0.2) * 0.9, no + (r() - 0.5) * 1.2).normalize(); Z.set(dx * Z.x - dz * Z.z, Z.y, dz * Z.x + dx * Z.z);
    X.set(0, 1, 0).cross(Z); if (X.lengthSq() < 1e-3) X.set(dx, 0, dz); X.normalize(); Y.crossVectors(Z, X);
    q.setFromRotationMatrix(m.makeBasis(X, Y, Z)).multiply(roll.setFromAxisAngle(zAxis, r() * Math.PI * 2));
    const deep = 0.62 + 0.38 * Math.min(1, h / (H * 0.7)), v = (0.72 + r() * 0.4) * deep, red = r();
    kit.addLeaves('hedgePurple', Math.floor(s * 17 + h * 29 + red * 5), m.compose(new THREE.Vector3(a[0] + dx * s - dz * o, y0 + h, a[1] + dz * s + dx * o), q, new THREE.Vector3(size, size, size)).clone(), new THREE.Color(0.84 + red * 0.24, 0.7 + red * 0.1, 1 - red * 0.16).multiplyScalar(v));
  };
  const step = 0.27, half = thick / 2 - 0.1, size = () => 0.72 + r() * 0.2, j = () => (r() - 0.5) * 0.1;
  for (let h = 0.08; h < H - 0.03; h += step) {
    for (let s = 0.05; s < L; s += step) for (const e of [-1, 1]) card(s + j(), e * (half + r() * 0.05), h + j() * 0.6, 0, e, 0.25, size());
    for (let o = -half; o <= half; o += step) for (const e of [0, 1]) card(e ? L - 0.06 + r() * 0.05 : 0.06 - r() * 0.05, o + j(), h + j() * 0.6, e ? 1 : -1, 0, 0.25, size());
  }
  for (let s = 0.05; s < L; s += step) for (let o = -half; o <= half; o += step) card(s + j(), o + j(), H - 0.05 + r() * 0.05 + (r() < 0.06 ? 0.07 : 0), 0, 0, 1, size());
}

/**
 * South bed of the entry road (2026 tour 0:30–0:45): separate round mounds of green fountain grass every metre or so on bare
 * soil behind the painted kerb, now and then a clipped maroon hedge block. `half` = half the walkway behind it.
 */
function entrySouthBed(kit: WorldKit, pts: V2[], half: number): void {
  const set = kit.instSet('grassMound', () => ({ geo: grassMoundGeometry(), mat: foliageMaterial('grass'), cast: false, colored: true })), r = rng(13), soil = col(RED_SOIL);
  const at = (x: number): { z0: number; z1: number } => { const z1 = walkPathZ(pts, x) - half - 0.1; let z0 = z1; while (z0 > z1 - 2.6 && !inRoad(x, z0 - 0.1, 0.2)) z0 -= 0.1; return { z0, z1 }; };
  const hedges: V2[] = [[108.2, 110.4], [121.5, 124.6], [133.4, 135.6], [145.6, 148.0]]; // east of x 149.6 it is paved up to the kerb
  let p = at(104.6);
  for (let x = 105.6; x <= 149.7; x += 1) {
    const q = at(x), w = Math.min(p.z1 - p.z0, q.z1 - q.z0);
    kit.segBox('stone', [x - 1, p.z1], [x, q.z1], 0, 0.2, 0.14, col('#a5a39d'), 0, 0.02);
    if (w > 0.35) { kit.buf('stone', x, q.z1).flatPoly([[x - 1, p.z0], [x, q.z0], [x, q.z1], [x - 1, p.z1]], 0.07, soil, 2); litterOn(kit, [[x - 1, p.z0], [x, q.z0], [x, q.z1], [x - 1, p.z1]], 0.072, 400 + Math.floor(x)); }
    p = q;
  }
  for (const [x0, x1] of hedges) {
    const a = at(x0), b = at(x1), w = Math.min(1.1, a.z1 - a.z0 - 0.5);
    if (w < 0.4) continue;
    maroonHedge(kit, [x0, (a.z0 + a.z1) / 2], [x1, (b.z0 + b.z1) / 2], 0.05, 0.95, w);
  }
  for (let x = 105.4; x < 149.0; x += 1.0 + r() * 0.65) {
    const b = at(x), w = b.z1 - b.z0;
    if (w < 0.6 || hedges.some((h) => x > h[0] - 0.5 && x < h[1] + 0.5)) continue;
    const zc = b.z0 + 0.45 + r() * Math.max(0, w - 0.9), size = 0.98 + r() * 0.4;
    if (kit.collision.blocked(x, zc, 0.2)) continue;
    kit.addInst(set, new THREE.Vector3(x, 0.05, zc), r() * 6.28, new THREE.Vector3(size, size * (0.85 + r() * 0.25), size), new THREE.Color(0.86, 0.8, 1.2).multiplyScalar(0.66 + r() * 0.24));
  }
}

/**
 * Raised bed between the entry walkway and the wall over the pool court (2026 tour 0:36–0:45): a low pale granite wall whose top
 * falls less than the road, behind it Terminalia mantaly with level tiers, in turn yellow-green and rosy, over mixed shrubs.
 */
function mantalyBed(kit: WorldKit, pts: V2[], half: number): void {
  const W = PARKING.retainingWall, x0 = W.x0 + 0.2, x1 = W.x1 - 0.2, zb = W.z - 0.2, n = 12, stone = col('#bdbab3'), cope = col('#a9a7a1'), soil = col(RED_SOIL).multiplyScalar(0.9);
  const zf = (x: number) => walkPathZ(pts, x) + half + 0.2, top = (x: number) => 0.78 + ((x1 - x) / (x1 - x0)) * 0.34;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, h = top((a + b) / 2);
    kit.segBox('flamed', [a, zf(a)], [b, zf(b)], 0, h, 0.26, stone, -0.13, 0, 1);
    kit.segBox('flamed', [a, zf(a)], [b, zf(b)], h, h + 0.05, 0.34, cope, -0.13, 0.002, 1);
    kit.buf('stone', a, zb).flatPoly([[a, zf(a) + 0.2], [b, zf(b) + 0.2], [b, zb], [a, zb]], h - 0.08, soil, 1.5);
    kit.collision.addPolygon([[a, zf(a)], [b, zf(b)], [b, zb], [a, zb]], h, 'concrete', 'planter');
  }
  for (const x of [x0, x1]) { kit.segBox('flamed', [x, zf(x)], [x, zb], 0, top(x), 0.26, stone, 0, 0, 1); kit.segBox('flamed', [x, zf(x)], [x, zb], top(x), top(x) + 0.05, 0.34, cope, 0, 0, 1); }
  const r = rng(236);
  for (let k = 0; k < 5; k++) { const x = x0 + 1.5 + k * 3.0; kit.addTree('cloud', x, (zf(x) + zb) / 2 + (k % 2 ? 0.35 : -0.2), 0.52 + r() * 0.1, false, k % 2 ? new THREE.Color(1.3, 0.78, 0.8) : new THREE.Color(1.08, 0.98, 0.72)); }
  for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.62) {
    const y = top(x) - 0.1, m = r();
    cycad(kit, x, y, zf(x) + 0.55 + r() * 0.3, 0.55 + r() * 0.4, m < 0.2 ? MAROON_LEAF : m < 0.32 ? PURPLE_HEART : undefined);
    cycad(kit, x + 0.3, y, zb - 0.6 - r() * 0.9, 0.9 + r() * 0.6, r() < 0.2 ? MAROON_LEAF : undefined);
  }
  heliconiaRow(kit, [x0 + 0.4, zb - 0.45], [x0 + 3.4, zb - 0.45], top(x0) - 0.12, 0.7, 1.4);
}

function polylineLen(p: V2[]): number { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; }
function along(p: V2[], f: number): { p: V2; d: V2 } {
  const L = polylineLen(p) * f;
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (acc + l >= L || i === p.length - 1) {
      const t = l > 0 ? Math.min(1, (L - acc) / l) : 0;
      return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d: [(b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)] };
    }
    acc += l;
  }
  return { p: p[0], d: [1, 0] };
}

const inRoad = (x: number, z: number, pad = 0.5) => ROADS.some((r) => {
  for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < r.width / 2 + pad) return true;
  }
  return false;
});

// ------------------------------------------------------------------------------------------------ landscape builder

/** Fallen leaves and seedlings on the soil of a bed. */
function litterOn(kit: WorldKit, poly: V2[], y: number, seed: number): void {
  for (const [x, z] of scatterInPolygon(poly, Math.ceil(Math.abs(signedArea(poly)) * 1.1), 0.75, seed)) kit.addPlant('litter', x, y, z, 0.8 + hash2(x * 7, z * 7) * 0.4);
}

/**
 * The garden between the plaza and MRD's road (walks of 2025/26, 2:56–4:01): red earth under the purple edging along the kerb and
 * between the rows of green straps, umbrella grass at the road, purple ground cover under the frangipani. The beds and most of
 * their plants are gjb/eastplaza.ts'.
 */
function mrdGarden(kit: WorldKit): void {
  const s = EAST_PLAZA.slope, r = rng(611), strip = (o0: number, o1: number, z0: number, z1: number, y: number, seed: number) => {
    for (let z = z0; z < z1 - 0.01; z += 1.2) { const e = Math.min(z1, z + 1.2), k0 = loopKerbX(z), k1 = loopKerbX(e); kit.buf('stone', k0, z).flatPoly([[k0 + o0, z], [k0 + o1, z], [k1 + o1, e], [k1 + o0, e]], y, col(RED_SOIL).multiplyScalar(0.94 + r() * 0.12), 2); }
    const a = loopKerbX(z0), b = loopKerbX(z1); litterOn(kit, [[a + o0, z0], [a + o1, z0], [b + o1, z1], [b + o0, z1]], y, seed);
  };
  strip(0.2, 1.1, -151.9, -137.5, 0.072, 21);
  for (const z of [-151.9, -137.5]) { const k = loopKerbX(z); kit.segBox('stone', [k + 0.2, z], [k + 1.16, z], 0, 0.1, 0.1, col('#a5a39d')); }
  { const a: V2 = [loopKerbX(-151.9) + 1.14, -151.9], b: V2 = [loopKerbX(-137.5) + 1.14, -137.5]; kit.segBox('stone', a, b, 0, 0.1, 0.1, col('#a5a39d')); }
  strip(s.low + 0.16, s.low + 3.1, -151.8, -137.7, 0.07, 22); strip(s.low + 3.3, s.low + 5.3, -151.8, -137.7, 0.07, 23);
  for (const [x, z, k] of [[95.7, -152.0, 1.75], [94.7, -151.7, 1.6], [96.3, -151.5, 1.5], [95.2, -151.1, 1.8]]) kit.addPlant('ginger', x, 0.06, z, k, { v: 1 }); // the tall one where the garden path ends (March 2026 walk 3:04)
  for (const z of [-150.9, -149.6, -144.2, -139.6]) kit.addPlant('papyrus', loopKerbX(z) + s.low + 0.55 + r() * 0.3, 0.06, z, 0.9 + r() * 0.25);
  for (const [x, z] of scatterInPolygon([[99.4, -151.3], [101, -151.3], [101, -137.5], [99.4, -137.5]], 34, 0.5, 24)) kit.addPlant('iresine', x, 0.06, z, 0.8 + r() * 0.35);
  litterOn(kit, [[99.3, -151.6], [102.2, -151.6], [102.2, -137.2], [99.3, -137.2]], 0.078, 25); litterOn(kit, [[88.8, -139.2], [106, -139.2], [106, -136.9], [88.8, -136.9]], 0.078, 26);
  litterOn(kit, [[111, -140.8], [118.4, -141.1], [118.4, -143.2], [112.8, -144.2]], 0.078, 27); litterOn(kit, [[112.8, -144.6], [114.5, -144.6], [114.5, -157.8], [112.8, -157.8]], 0.078, 28);
}

export function buildLandscape(kit: WorldKit): void {
  mrdGarden(kit);
  const path = (id: string) => PATHS.find((p) => p.id === id)!;
  const promenade = path('pes_lawn_promenade');
  const walkway = path('entry_south_walkway');
  // PES Lawn promenade: fountain-grass beds both sides (granite kerbs), granite block benches are props
  grassBed(kit, promenade.pts, promenade.width / 2 + 1.5, 2.6, 11, { avoid: (x, z) => inRoad(x, z, 0.3) });
  bedToRoad(kit, promenade.pts, -1, promenade.width / 2, 4.2, 12, (x) => x > 104 && x < 151.5);
  // entry south walkway (2026 tour 1920, GJB tour 0:24–0:36): fountain grass with maroon / purple-heart clumps between the
  // road kerb and the walkway (positive samplePolyline offsets are north of this east→west path), and on the other side a
  // raised grey concrete trough (charcoal coping) planted with fountain grass, broken for the 2-wheeler parking's north
  // entry strip; the mesh shelter stands behind its east run
  entrySouthBed(kit, walkway.pts, walkway.width / 2);
  mantalyBed(kit, walkway.pts, walkway.width / 2);
  const troughRuns: [number, number][] = [[138.5, 147.6]];
  const tufts = tuftSet(kit, false);
  for (const [x0, x1] of troughRuns) {
    const zo = walkway.width / 2 + 0.62;
    const a: V2 = [x0, walkPathZ(walkway.pts, x0) + zo], b: V2 = [x1, walkPathZ(walkway.pts, x1) + zo];
    kit.segBox('stone', a, b, 0, 0.5, 1.05, col('#9f9c96'), 0, 0.02);
    kit.segBox('stone', a, b, 0.5, 0.56, 1.15, col('#3c3e40'));
    kit.segBox('stone', a, b, 0.56, 0.58, 0.8, col(RED_SOIL));
    kit.collision.addSegment(a, b, 1.05, 0.56, 'concrete', 'planter');
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    const r = rng(Math.floor(x0 * 13));
    for (let s = 0.35; s < L - 0.3; s += 0.42) {
      const o = (r() - 0.5) * 0.45, t = s + (r() - 0.5) * 0.2;
      const h = 0.75 + r() * 0.55, w = 0.7 + r() * 0.3;
      kit.addInst(tufts, new THREE.Vector3(a[0] + dx * t - dz * o, 0.56, a[1] + dz * t + dx * o), r() * Math.PI * 2, new THREE.Vector3(w, h, w), GRASS_TINT.clone().multiplyScalar(0.85 + r() * 0.25));
    }
  }
  // the trough ends at the parking's yard in a thick block of washed granite chips, at the road in a planted granite tub (tour 2026 19:12, GJB tour 0:31)
  {
    const zo = walkway.width / 2 + 0.62, za = walkPathZ(walkway.pts, 137.5) + zo, ze = walkPathZ(walkway.pts, 148.3) + zo;
    kit.segBox('flamed', [136.6, za - 0.02], [138.5, za + 0.2], 0, 1.12, 1.1, col('#b9b6ae'), 0, 0, 1); kit.segBox('flamed', [136.6, za - 0.02], [138.5, za + 0.2], 1.12, 1.17, 1.18, col('#8f8d87'), 0, 0.01, 1);
    kit.collision.addSegment([136.6, za], [138.5, za + 0.18], 1.1, 1.17, 'concrete', 'planter');
    kit.buf('granite', 148.3, ze).cylinder(148.3, 0, ze, 0.58, 0.72, 20, col('#8f8b84')); kit.buf('stone', 148.3, ze).cylinder(148.3, 0.7, ze, 0.5, 0.03, 16, col(RED_SOIL));
    for (let k = 0; k < 7; k++) cycad(kit, 148.3 + Math.cos(k * 2.4) * 0.14 * Math.sqrt(k), 0.7, ze + Math.sin(k * 2.4) * 0.14 * Math.sqrt(k), 0.55 + (k % 3) * 0.12);
    kit.collision.addCircle(148.3, ze, 0.56, 0.75, 'concrete', 'planter');
  }
  // entry-road north verge: grass bed between the road and the promenade
  // (covered by the promenade's south bed)

  // the steel trench drain running N–S across the promenade just east of the ramp foot (2025 tour 2:08); the plaza itself
  // is in gjb/eastplaza.ts
  kit.box('dark', 112.6, 0.072, -137.06, 0.34, 0.02, 6.44, 0, col('#2f3133')); for (let z = -140.12; z < -133.95; z += 0.16) /* from kerb to kerb */ kit.box('metal', 112.6, 0.084, z, 0.3, 0.006, 0.05, 0, col('#6b6e70'));
  buildThinkerPlace(kit);
  pesLawnUnderstorey(kit);

  // east lawn: low grey concrete kerb along the promenade edge
  const east = path('east_promenade');
  {
    const { right } = polylineToStrip(east.pts, east.width + 0.3);
    { const [a, b] = right, f = (-93.8 - a[1]) / (b[1] - a[1]); if (f < 1) right[0] = [a[0] + (b[0] - a[0]) * f, -93.8]; else right.shift(); } // the bus bay (north of z -94) stays open
    for (let i = 1; i < right.length; i++) kit.segBox('stone', right[i - 1], right[i], 0, 0.14, 0.25, col('#9a9892'));
  }

  // white low walls in front of the corten boundary
  for (const w of LOW_WALLS) {
    kit.buf('paint', w.a[0], w.a[1]).rakedBox(w.a, w.b, 0.35, [0, 0], [w.height, w.height], col('#ffffff'), 0.5); // smooth white, earth splashed up its foot (GJB tour 1:22)
    kit.segBox('paint', w.a, w.b, 0, 0.14, 0.36, col('#b8a98f'), 0, 0.005);
    kit.collision.addSegment(w.a, w.b, 0.4, w.height, 'concrete', 'wall');
  }

  shelters(kit);
  forecourtPlanters(kit);
}

// ------------------------------------------------------------------------------------------------ PES Lawn understorey
/**
 * The PES Lawn is a planted garden grove under a dense tree canopy (Google satellite), not an open lawn: shrub clumps
 * under the trees (Campus.placeTrees fills the canopy), kept off the promenade beds, the terrace and the lawn path.
 */
function pesLawnUnderstorey(kit: WorldKit): void {
  const lawn = AREAS.find((a) => a.id === 'pes_lawn');
  const prom = PATHS.find((p) => p.id === 'pes_lawn_promenade');
  if (!lawn || !prom) return;
  const T = EAST_PLAZA.stair;
  const skip = (x: number, z: number): boolean => {
    if (x > T.x0 - 1.6 && x < T.x1 + 1.6 && z > T.zEnd - 1) return true;
    if (prom.pts.some((_, i) => i > 0 && distSeg(x, z, prom.pts[i - 1], prom.pts[i]) < 8.5)) return true;
    return nearThinker(x, z, 0.9) || kit.collision.blocked(x, z, 0.6);
  };
  const r = rng(4077);
  for (const [x, z] of scatterInPolygon(lawn.poly, 170, 1.6, 4078, skip)) {
    const tint = r() < 0.15 ? MAROON_LEAF : undefined;
    cycad(kit, x, 0.05, z, 1.0 + r() * 0.9, tint);
  }
}

function distSeg(x: number, z: number, a: V2, b: V2): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
}

function walkPathZ(pts: V2[], x: number): number {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if ((x <= a[0] && x >= b[0]) || (x >= a[0] && x <= b[0])) return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0] || 1));
  }
  return pts[pts.length - 1][1];
}

// ------------------------------------------------------------------------------------------------ sheds and shelters
function shelters(kit: WorldKit): void {
  const white = col('#f1f1ee'), steel = col('#6f757b');
  // (the old single-storey bike canopy is replaced by the 2-level 2-wheeler parking, src/world/gjb/parking.ts)
  // steel mesh shelter on a raised plinth near the gate walkway (2026 tour 1920, GJB tour 2:02): a light cage of white
  // square-tube posts and rails with chain-link panels, a flat sheet roof with a white fascia
  {
    const x0 = 143.2, x1 = 150.4, z0 = -113.75, z1 = -111.1, h = 3.3, P0 = 0.85;
    const frame = col('#dcdedf');
    // the plinth stands 85 cm over the small road: lime wash gone yellow and black with damp, a cement coping
    kit.box('plaster', (x0 + x1) / 2, P0 / 2 - 0.02, (z0 + z1) / 2, x1 - x0 + 0.1, P0 - 0.04, z1 - z0 + 0.1, 0, col('#d9c9a0'), 0.6); kit.box('concrete', (x0 + x1) / 2, P0 - 0.03, (z0 + z1) / 2, x1 - x0 + 0.16, 0.06, z1 - z0 + 0.16, 0, col('#a9a59c'));
    kit.box('metal', (x0 + x1) / 2, h + 0.03, (z0 + z1) / 2, x1 - x0 + 0.6, 0.06, z1 - z0 + 0.6, 0, col('#b9bdc0'));
    for (const z of [z0 - 0.3, z1 + 0.3]) kit.box('metal', (x0 + x1) / 2, h - 0.05, z, x1 - x0 + 0.6, 0.22, 0.05, 0, frame);
    for (const x of [x0 - 0.3, x1 + 0.3]) kit.box('metal', x, h - 0.05, (z0 + z1) / 2, 0.05, 0.22, z1 - z0 + 0.6, 0, frame);
    for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) for (const z of [z0, z1]) kit.box('metal', x, (h + P0) / 2, z, 0.08, h - P0, 0.08, 0, frame);
    for (const z of [(z0 + z1) / 2]) kit.box('metal', x0, (h + P0) / 2, z, 0.08, h - P0, 0.08, 0, frame);
    for (const y of [P0 + 0.05, P0 + 1.25, h - 0.12]) {
      for (const z of [z0, z1]) kit.box('metal', (x0 + x1) / 2, y, z, x1 - x0, 0.05, 0.05, 0, frame);
      kit.box('metal', x0, y, (z0 + z1) / 2, 0.05, 0.05, z1 - z0, 0, frame);
    }
    const mesh = kit.instSet('chainLink', () => {
      const g = new THREE.PlaneGeometry(1, 1);
      const tex = chainLinkTexture();
      const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5, color: 0xb8bcc0 });
      return { geo: g, mat: m, cast: true };
    });
    for (const [cx, cz, w, rot] of [[(x0 + x1) / 2, z0, x1 - x0, 0], [(x0 + x1) / 2, z1, x1 - x0, 0], [x0, (z0 + z1) / 2, z1 - z0, Math.PI / 2]] as number[][]) {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, P0 + 0.65, cz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(w, 1.2, 1));
      kit.addInstMatrix(mesh, m);
    }
    kit.collision.addPolygon([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h, 'metal', 'shelter');
  }
  // (the food point's hall and its flat roof: southBlocks.ts)
}

function chainLinkTexture(): THREE.CanvasTexture {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, S, S);
  g.strokeStyle = 'rgba(214,218,222,1)'; g.lineWidth = 1.2;
  for (let k = -S; k < S * 2; k += 8) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + S, S); g.stroke(); g.beginPath(); g.moveTo(k + S, 0); g.lineTo(k, S); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 2);
  return t;
}

// ------------------------------------------------------------------------------------------------ east forecourt planters
function forecourtPlanters(kit: WorldKit): void {
  for (const [x, z, w, d] of [[102.9, -111.4, 4, 1.4], [103.0, -104, 4, 1.4], [103.1, -96.5, 4, 1.4]] as number[][]) {
    kit.box('stone', x, 0.45, z, d, 0.9, w, 0, col('#a4a19b'));
    for (const s of [-1, 1]) { kit.box('stone', x + (s * (d - 0.1)) / 2, 0.92, z, 0.2, 0.05, w + 0.1, 0, col('#3c3e40')); kit.box('stone', x, 0.92, z + (s * (w - 0.1)) / 2, d - 0.3, 0.05, 0.2, 0, col('#3c3e40')); }
    kit.buf('dark', x, z).flatPoly([[x - d / 2 + 0.1, z - w / 2 + 0.1], [x + d / 2 - 0.1, z - w / 2 + 0.1], [x + d / 2 - 0.1, z + w / 2 - 0.1], [x - d / 2 + 0.1, z + w / 2 - 0.1]], 0.908, col('#43372b'), 1.5);
    mixedBed(kit, [[x - d / 2 + 0.08, z - w / 2 + 0.08], [x + d / 2 - 0.08, z - w / 2 + 0.08], [x + d / 2 - 0.08, z + w / 2 - 0.08], [x - d / 2 + 0.08, z + w / 2 - 0.08]], 0.9, Math.round(x * 7 - z), 0.95, 0.4);
    kit.collision.addPolygon([[x - d / 2, z - w / 2], [x + d / 2, z - w / 2], [x + d / 2, z + w / 2], [x - d / 2, z + w / 2]], 0.9, 'concrete', 'planter');
  }
}
