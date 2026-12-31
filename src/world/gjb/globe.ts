import * as THREE from 'three';
import type { V2 } from '../layout';

/**
 * The gold globe on its green granite plinth (March 2026 walk cFQA 3:01–3:06, 2025 tour 4:00–4:04): a lattice of thin
 * tubes every ten degrees, the continents as gold plates, a ring tilted round it, and the letters PES as flat plates over
 * the Atlantic. Africa and Europe face the garden path, the letters face the road and MRD. One mesh, a lighter one far away.
 */
const R = 1.45;
/** Longitude that faces the direction (cos t, sin t) in plan is LON0 − t: Africa towards the path. */
const LON0 = 57.6;

// coarse outlines [longitude, latitude], degrees
const LAND: number[][] = [
  [-168, 66, -156, 71, -125, 70, -110, 73, -85, 70, -80, 63, -94, 59, -82, 52, -78, 60, -65, 58, -55, 52, -66, 45, -75, 38, -81, 31, -80, 25, -84, 30, -97, 27, -97, 20, -88, 21, -87, 15, -83, 9, -79, 8, -92, 14, -105, 20, -113, 29, -117, 33, -124, 41, -124, 48, -134, 57, -150, 60, -164, 55, -158, 59, -166, 62],
  [-55, 60, -45, 60, -22, 70, -20, 79, -35, 82, -58, 80, -68, 77, -54, 70],
  [-79, 8, -72, 12, -60, 9, -50, 0, -35, -6, -39, -18, -48, -27, -57, -36, -65, -42, -68, -53, -74, -52, -73, -37, -70, -18, -81, -5],
  [-17, 15, -16, 24, -6, 35, 10, 37, 20, 32, 33, 31, 43, 12, 51, 12, 40, -4, 40, -15, 35, -24, 27, -34, 18, -34, 12, -17, 13, -5, 9, 4, -8, 5],
  [-10, 37, -9, 43, -1, 44, -4, 48, 2, 51, 8, 54, 10, 58, 5, 60, 12, 65, 20, 70, 30, 71, 42, 67, 55, 69, 70, 73, 80, 73, 105, 78, 115, 74, 140, 73, 160, 70, 179, 69, 178, 63, 163, 60, 162, 56, 156, 51, 155, 59, 142, 59, 136, 54, 141, 47, 130, 43, 128, 36, 126, 35, 125, 40, 118, 39, 122, 31, 118, 24, 108, 21, 109, 12, 105, 9, 100, 13, 103, 2, 98, 9, 97, 17, 91, 22, 87, 20, 80, 14, 78, 8, 73, 18, 70, 22, 62, 25, 56, 27, 50, 30, 51, 25, 56, 25, 59, 22, 52, 16, 43, 13, 39, 21, 34, 28, 36, 36, 27, 37, 27, 41, 41, 41, 39, 46, 31, 46, 28, 42, 23, 38, 19, 42, 13, 45, 18, 40, 16, 38, 10, 44, 3, 43, -1, 37, -6, 36],
  [-6, 50, 1, 51, 0, 53, -3, 58, -6, 57, -3, 54], [130, 32, 136, 34, 141, 36, 142, 43, 145, 44, 140, 42, 137, 37], [44, -25, 47, -25, 50, -15, 46, -16],
  [114, -22, 122, -18, 131, -12, 136, -12, 140, -17, 142, -11, 146, -19, 153, -26, 150, -37, 141, -38, 136, -34, 130, -32, 116, -35],
  [109, 1, 117, 7, 118, 1, 115, -4, 110, -3], [95, 5, 104, -2, 105, -6, 101, -3], [131, -1, 141, -3, 150, -10, 143, -9, 138, -8], [167, -46, 174, -41, 178, -38, 173, -36, 171, -43],
];
/** Strokes of P, E, S as rectangles [x0, y0, x1, y1] in a 3 × 5 cell. */
const LETTERS: [number, number, number, number][][] = [
  [[0, 0, 0.9, 5], [0.9, 4.1, 3, 5], [0.9, 2, 3, 2.9], [2.1, 2.9, 3, 4.1]],
  [[0, 0, 0.9, 5], [0.9, 4.1, 3, 5], [0.9, 2.05, 2.6, 2.95], [0.9, 0, 3, 0.9]],
  [[0, 4.1, 3, 5], [0, 2.95, 0.9, 4.1], [0, 2.05, 3, 2.95], [2.1, 0.9, 3, 2.05], [0, 0, 3, 0.9]],
];

/** One convex-window cut of a polygon (Sutherland–Hodgman), axis 0 = longitude, 1 = latitude. */
function cut(p: V2[], axis: 0 | 1, at: number, keepAbove: boolean): V2[] {
  const inside = (q: V2) => (keepAbove ? q[axis] >= at : q[axis] <= at), out: V2[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], ia = inside(a);
    if (ia) out.push(a);
    if (ia !== inside(b)) { const t = (at - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return out;
}

function geometry(step: number, seg: number, sides: number, tube: number): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], idx: number[] = [];
  const at = (lon: number, lat: number, r: number): THREE.Vector3 => {
    const t = ((LON0 - lon) * Math.PI) / 180, p = (lat * Math.PI) / 180;
    return new THREE.Vector3(Math.cos(t) * Math.cos(p), Math.sin(p), Math.sin(t) * Math.cos(p)).multiplyScalar(r);
  };
  const vert = (p: THREE.Vector3, n: THREE.Vector3): number => { pos.push(p.x, p.y, p.z); nrm.push(n.x, n.y, n.z); return pos.length / 3 - 1; };
  /** A tube through the points, `up` = the outward direction there. */
  const run = (pts: THREE.Vector3[], r: number): void => {
    let prev: number[] = [];
    pts.forEach((p, i) => {
      const d = (pts[i + 1] ?? p).clone().sub(pts[i - 1] ?? p).normalize(), u = p.clone().normalize(), s = d.clone().cross(u).normalize(), ring: number[] = [];
      for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2 + Math.PI / 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)); ring.push(vert(p.clone().addScaledVector(n, r), n)); }
      if (prev.length) for (let k = 0; k < sides; k++) { const k1 = (k + 1) % sides; idx.push(prev[k], prev[k1], ring[k1], prev[k], ring[k1], ring[k]); }
      prev = ring;
    });
  };
  for (let lon = 0; lon < 360; lon += step) run(Array.from({ length: seg + 1 }, (_, i) => at(lon, -86 + (172 * i) / seg, R)), tube);
  for (let lat = -80; lat <= 80; lat += step) { const n = Math.max(12, Math.round(2 * seg * Math.cos((lat * Math.PI) / 180) + 8)); run(Array.from({ length: n + 1 }, (_, i) => at((360 * i) / n, lat, R)), tube); }
  // the tilted ring, highest over Africa
  run(Array.from({ length: 2 * seg + 1 }, (_, i) => { const l = (360 * i) / (2 * seg); return at(l, Math.atan(Math.tan((21 * Math.PI) / 180) * Math.cos(((l - 5) * Math.PI) / 180)) * (180 / Math.PI), R * 1.045); }), tube * 1.9);
  /** A flat piece of plate on the sphere. */
  const plate = (p: V2[], r: number): void => {
    const c = p.map((q) => new THREE.Vector2(q[0], q[1])), v = p.map((q) => { const w = at(q[0], q[1], r); return vert(w, w.clone().normalize()); });
    for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(c, [])) idx.push(v[a], v[b], v[d]);
  };
  const CELL = 10;
  for (const flat of LAND) {
    const p: V2[] = Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]);
    const lo = [0, 1].map((k) => Math.floor(Math.min(...p.map((q) => q[k])) / CELL) * CELL), hi = [0, 1].map((k) => Math.max(...p.map((q) => q[k])));
    for (let x = lo[0]; x < hi[0]; x += CELL) {
      const col = cut(cut(p, 0, x, true), 0, x + CELL, false);
      if (col.length > 2) for (let y = lo[1]; y < hi[1]; y += CELL) { const q = cut(cut(col, 1, y, true), 1, y + CELL, false); if (q.length > 2) plate(q, R + tube * 0.6); }
    }
  }
  // letters: half a metre high, standing a little proud of the lattice
  const k = 3.9;
  LETTERS.forEach((l, i) => { for (const [x0, y0, x1, y1] of l) { const X = -66 + i * 15.2, Y = 1; plate([[X + x0 * k, Y + y0 * k], [X + x1 * k, Y + y0 * k], [X + x1 * k, Y + y1 * k], [X + x0 * k, Y + y1 * k]], R * 1.075); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** The globe standing on y (top of the plinth); the plinth is the caller's. */
export function goldGlobe(x: number, y: number, z: number): THREE.LOD {
  const mat = new THREE.MeshStandardMaterial({ color: 0xc99a45, metalness: 0.8, roughness: 0.36, side: THREE.DoubleSide });
  const lod = new THREE.LOD();
  [geometry(10, 18, 4, 0.016), geometry(20, 12, 3, 0.03)].forEach((g, i) => {
    const m = new THREE.Mesh(g, mat);
    m.name = `gjb:globe${i}`; m.userData.noTerrain = true; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
    lod.addLevel(m, i * 38, 0.08);
  });
  lod.name = 'gjb:globe'; lod.userData.noTerrain = true;
  lod.position.set(x, y + R - 0.02, z); lod.updateMatrix(); lod.matrixAutoUpdate = false;
  return lod;
}
