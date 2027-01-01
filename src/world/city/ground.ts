import * as THREE from 'three';
import cityJson from '../data/city.json';
import { GeoBuffer } from '../buildings';
import { polylineToStrip } from '../geom';
import { Chunked, col, type WorldKit } from '../kit';
import { ORR, TERRAIN, type V2 } from '../layout';
import { groundMaterial } from '../surfaces/ground';
import { terrainY } from '../terrain';
import { DRAIN, ORR_LINE, POCKET_T } from './plan';

/**
 * The ground of the neighbourhood (tools/city/build.mjs packs it from OpenStreetMap): a colour map for the soil, every
 * street, the Outer Ring Road and the metro viaduct over it, all the way into the haze. Built at its final height
 * (terrainY), so the whole group is left alone by applyTerrain.
 */
interface CityJson { near: number; houses: number[]; fix: Record<string, string>; roads: number[][]; open: number[][]; trees: number[] }
export const CITY = cityJson as unknown as CityJson;
const pts = (a: number[], from: number): V2[] => { const p: V2[] = []; for (let i = from; i < a.length; i += 2) p.push([a[i] / 10, a[i + 1] / 10]); return p; };

// ------------------------------------------------------------------------------------------------ soil map
const MAP = { x: 30, z: -40, size: 2048, n: 512 };
/** R scrub, G trodden dust between houses, B water. */
export function citySoil(): { map: THREE.Texture; b: THREE.Vector3 } {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, k = MAP.n / MAP.size;
  c.width = c.height = MAP.n;
  const line = (p: V2[]) => { g.beginPath(); p.forEach(([x, z], i) => { const u = (x - MAP.x) * k + MAP.n / 2, v = (z - MAP.z) * k + MAP.n / 2; if (i) g.lineTo(u, v); else g.moveTo(u, v); }); };
  g.fillStyle = 'rgb(20,215,0)'; g.fillRect(0, 0, MAP.n, MAP.n);
  for (const o of CITY.open) { line(pts(o, 1)); g.fillStyle = o[0] < 0 ? 'rgb(0,0,255)' : `rgb(${Math.min(255, 70 + o[0] * 18)},${Math.max(0, 150 - o[0] * 15)},0)`; g.fill(); }
  g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgb(0,0,255)'; g.lineWidth = (DRAIN.width - 2) * k; line(DRAIN.pts); g.stroke();
  for (const r of CITY.roads) { line(pts(r, 2)); g.strokeStyle = 'rgba(10,235,0,0.8)'; g.lineWidth = (r[0] / 10 + 5) * k; g.stroke(); } // trodden verges
  const t = new THREE.CanvasTexture(c);
  t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return { map: t, b: new THREE.Vector3(MAP.x, MAP.z, 1 / MAP.size) };
}

// ------------------------------------------------------------------------------------------------ draping
interface P { x: number; z: number; u: number; v: number }
/** Creases of the ground out here (terrain.ts): the slopes begin and end on lines of constant x or z. */
const CREASE: ['x' | 'z', number][] = [['x', TERRAIN.orrX0], ['x', TERRAIN.orrX1], ['z', -106.4], ['z', -40]];
/** Lay a convex polygon on the ground, `y` above it, cut where the slope changes. Up-facing. */
export function drape(b: GeoBuffer, poly: P[], y: number, c?: THREE.Color): void {
  let parts = [poly];
  if (poly.some((p) => p.x > TERRAIN.orrX0) && poly.some((p) => p.z < -40)) for (const [ax, at] of CREASE) {
    if (ax === 'x' && poly.every((p) => p.z > -100)) continue;
    const next: P[][] = [];
    for (const q of parts) {
      if (q.every((p) => p[ax] >= at) || q.every((p) => p[ax] <= at)) { next.push(q); continue; }
      for (const s of [1, -1]) {
        const o: P[] = [];
        q.forEach((p, i) => {
          const r = q[(i + 1) % q.length], dp = (p[ax] - at) * s, dr = (r[ax] - at) * s;
          if (dp >= 0) o.push(p);
          if (dp * dr < 0) { const f = dp / (dp - dr); o.push({ x: p.x + (r.x - p.x) * f, z: p.z + (r.z - p.z) * f, u: p.u + (r.u - p.u) * f, v: p.v + (r.v - p.v) * f }); }
        });
        if (o.length > 2) next.push(o);
      }
    }
    parts = next;
  }
  for (const q of parts) {
    let a = 0, mx = 0, mz = 0;
    q.forEach((p, i) => { const r = q[(i + 1) % q.length]; a += p.x * r.z - r.x * p.z; mx += p.x / q.length; mz += p.z / q.length; });
    // heights are read a hair inside the piece, so a corner on a crease belongs to this side of it
    const id = q.map((p) => b.vert(p.x, terrainY(p.x + (mx - p.x) * 1e-3, p.z + (mz - p.z) * 1e-3) + y, p.z, 0, 1, 0, p.u, p.v, c));
    for (let i = 1; i + 1 < id.length; i++) if (a > 0) b.tri(id[0], id[i + 1], id[i]); else b.tri(id[0], id[i], id[i + 1]);
  }
}
/** Ribbon along a line, u along it in widths, v across 0…1. */
export function ribbon(b: GeoBuffer, line: V2[], width: number, y: number, unit = width, c?: THREE.Color): void {
  const { left, right } = polylineToStrip(line, width);
  let s = 0;
  for (let i = 1; i < line.length; i++) {
    const l = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), u0 = s / unit, u1 = (s + l) / unit;
    drape(b, [{ x: left[i - 1][0], z: left[i - 1][1], u: u0, v: 1 }, { x: right[i - 1][0], z: right[i - 1][1], u: u0, v: 0 }, { x: right[i][0], z: right[i][1], u: u1, v: 0 }, { x: left[i][0], z: left[i][1], u: u1, v: 1 }], y, c);
    s += l;
  }
}

// ------------------------------------------------------------------------------------------------ the Ring Road's line
/** ORR_LINE with its corners rounded, and the distance along it; `s0` = distance at the origin of layout.ts ORR (t = 0). */
const PATH = (() => {
  const L = ORR_LINE as V2[], p: V2[] = [L[0]];
  for (let i = 1; i < L.length - 1; i++) {
    const [a, b, c] = [L[i - 1], L[i], L[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), ra = Math.min(la * 0.45, 34) / la, rc = Math.min(lc * 0.45, 34) / lc;
    const A: V2 = [b[0] + (a[0] - b[0]) * ra, b[1] + (a[1] - b[1]) * ra], C: V2 = [b[0] + (c[0] - b[0]) * rc, b[1] + (c[1] - b[1]) * rc];
    for (let k = 0; k <= 4; k++) { const f = k / 4, g = 1 - f; p.push([A[0] * g * g + 2 * b[0] * f * g + C[0] * f * f, A[1] * g * g + 2 * b[1] * f * g + C[1] * f * f]); }
  }
  p.push(L[L.length - 1]);
  const s = [0];
  for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const o = ORR.origin as V2;
  let s0 = 0;
  for (let i = 1; i < p.length; i++) if (p[i - 1][0] <= o[0] && p[i][0] > o[0]) s0 = s[i - 1] + Math.hypot(o[0] - p[i - 1][0], o[1] - p[i - 1][1]);
  return { p, s, s0, len: s[s.length - 1] };
})();
/** Point on the Ring Road `t` m along it from its origin (the same t as orrPoint on the straight), its direction, `off` m to the north-east. */
export function ringAt(t: number, off = 0): { p: V2; d: V2 } {
  const s = Math.max(0, Math.min(PATH.len, t + PATH.s0));
  let i = 1;
  while (i < PATH.s.length - 1 && PATH.s[i] < s) i++;
  const a = PATH.p[i - 1], b = PATH.p[i], l = PATH.s[i] - PATH.s[i - 1] || 1, f = (s - PATH.s[i - 1]) / l, d: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  return { p: [a[0] + (b[0] - a[0]) * f + d[1] * off, a[1] + (b[1] - a[1]) * f - d[0] * off], d };
}
export const RING_T: [number, number] = [-PATH.s0 + 4, PATH.len - PATH.s0 - 4];
/** The Ring Road's line `off` m to the north-east between two distances. */
export function ringLine(off: number, t0 = RING_T[0], t1 = RING_T[1]): V2[] {
  const out: V2[] = [ringAt(t0, off).p];
  PATH.s.forEach((s, i) => { const t = s - PATH.s0; if (t > t0 + 1 && t < t1 - 1) { const q = PATH.p[i], a = PATH.p[Math.max(0, i - 1)], b = PATH.p[Math.min(PATH.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); out.push([q[0] + ((b[1] - a[1]) / l) * off, q[1] - ((b[0] - a[0]) / l) * off]); } });
  out.push(ringAt(t1, off).p);
  return out;
}
/** Underside of the viaduct's girders: level past the campus, coming down slowly towards the interchange. */
const deckY = (t: number): number => TERRAIN.h + 12 - 2.4 * Math.min(1, Math.max(0, -t / 500));

// ------------------------------------------------------------------------------------------------ build
export function buildCityGround(group: THREE.Group, kit: WorldKit): void {
  const offset = (m: THREE.Material, f: number) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f; return m; };
  const add = (b: GeoBuffer, m: THREE.Material, name: string, cast = false): void => {
    if (!b.vertexCount) return;
    const mesh = new THREE.Mesh(b.toGeometry(), m);
    mesh.name = name; mesh.receiveShadow = true; mesh.castShadow = cast; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    group.add(mesh);
  };
  // --- streets
  const street = offset(groundMaterial('asphalt', { lanes: 2 }), -4), streets = new Chunked({}, 640);
  CITY.roads.forEach((r, i) => { const l = pts(r, 2); ribbon(streets.get('road', l[0][0], l[0][1]), l, r[0] / 10, 0.05 + r[1] * 0.012 + (i % 12) * 0.0009); });
  for (const [k, b] of streets.map) add(b, street, `city:${k}`);

  // --- Ring Road: two carriageways of three lanes, service roads, footpaths, kerbs, lane lines
  const half = (ORR.width - ORR.median) / 2, mid = ORR.median / 2 + half / 2, road = new GeoBuffer(), service = Math.abs(ORR.serviceOffset), paint = new GeoBuffer({ color: true }), walk = new GeoBuffer();
  for (const s of [1, -1]) {
    ribbon(road, ringLine(s * mid), half, 0.06);
    ribbon(road, ringLine(s * service, -420, 700), ORR.serviceWidth, 0.06);
    ribbon(walk, ringLine(s * (service + ORR.serviceWidth / 2 + 1.5), s > 0 ? -420 : 215, 700), 2.8, 0.16, 2.2);
  }
  add(road, offset(groundMaterial('asphalt', { lanes: 3, color: 0xe8e8ea }), -4), 'city:ring road');
  add(walk, offset(groundMaterial('interlock'), -2), 'city:footpath');
  const white = col('#d8d8d2'), yellow = col('#cfa42a');
  const mark = (t: number, off: number, l: number, w: number, c: THREE.Color) => {
    const { p, d } = ringAt(t, off), n: V2 = [-d[1], d[0]];
    drape(paint, [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map(([a, b]) => ({ x: p[0] + d[0] * a + n[0] * b, z: p[1] + d[1] * a + n[1] * b, u: a, v: b })), 0.072, c);
  };
  for (let t = -300; t < 460; t += 9) for (const s of [1, -1]) for (const lane of [1, 2]) mark(t, s * (ORR.median / 2 + (half / 3) * lane), 3, 0.14, white);
  for (const s of [1, -1]) for (let t = -300; t < 460; t += 20) { mark(t + 10, s * (ORR.median / 2 + 0.3), 20.02, 0.14, yellow); mark(t + 10, s * (ORR.width / 2 - 0.25), 20.02, 0.14, white); }
  add(paint, offset(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), -6), 'city:lane paint');

  // --- kerbs, the median's crash barrier outside the play area, the viaduct
  const near = new GeoBuffer({ color: true }), farB = new GeoBuffer({ color: true });
  const conc = col('#b3afa6'), dark = col('#8f8b84'), kerb = col('#a8a49b');
  const at3 = (t: number, off: number, y: number): [number, number, number] => { const { p } = ringAt(t, off); return [p[0], terrainY(p[0], p[1]) + y, p[1]]; };
  for (let t = -120; t < 330; t += 6) for (const s of [1, -1]) {
    for (const o of [ORR.median / 2 - 0.1, ORR.width / 2 + 0.1, service - ORR.serviceWidth / 2 - 0.1, service + ORR.serviceWidth / 2 + 0.1]) {
      if (s < 0 && o > ORR.width / 2 && t > 72 && t < 156 && !(o < service && t < 96)) continue; // the forecourt's mouth
      near.beam(at3(t, s * o, 0.08), at3(t + 6, s * o, 0.08), 0.2, 0.2, kerb);
    }
  }
  for (let t = -420; t < 640; t += 10) if (t < POCKET_T.west - 8 || t > POCKET_T.east + 2) { const b = Math.abs(t - 120) < 220 ? near : farB; b.beam(at3(t, 0, 0.22), at3(t + 10, 0, 0.22), 0.62, 0.5, conc); b.beam(at3(t, 0, 0.72), at3(t + 10, 0, 0.72), 0.26, 0.6, conc); }
  // U-girders on round piers with hammerheads, one span every 28 m
  const SEC: V2[] = [[-2.5, 0], [2.5, 0], [3.4, 0.55], [4.75, 1.75], [4.95, 3.05], [4.7, 3.05], [4.5, 2.0], [-4.5, 2.0], [-4.7, 3.05], [-4.95, 3.05], [-4.75, 1.75], [-3.4, 0.55]];
  const shade = SEC.map((a, i) => { const b = SEC[(i + 1) % SEC.length], up = -(b[0] - a[0]); return (up < -0.5 ? dark : conc).clone().multiplyScalar(up < -0.5 ? 0.86 : 1); });
  const t0 = Math.ceil(RING_T[0] / 28) * 28;
  for (let t = t0; t < RING_T[1] - 28; t += 28) {
    const b = Math.abs(t - 110) < 190 ? near : farB, { p, d } = ringAt(t), g = terrainY(p[0], p[1]), yd = deckY(t), rot = Math.atan2(-d[1], d[0]);
    b.cylinder(p[0], g, p[1], 0.95, yd - 1.7 - g, Math.abs(t - 110) < 190 ? 18 : 8, conc, false);
    b.cylinder(p[0], g, p[1], 1.5, 0.55, 14, dark);
    // hammerhead: narrow at the shaft, wide under the bearings
    for (const [y, h, w] of [[yd - 1.55, 0.5, 3.2], [yd - 1.05, 0.5, 5.0], [yd - 0.5, 0.62, 6.4]]) b.box(p[0], y + h / 2, p[1], 2.1, h, w, rot, conc, 0.5);
    const A = ringAt(t + 0.06), B = ringAt(t + 27.94), ya = yd + 0.12, yb = deckY(t + 28) + 0.12;
    const w = (q: { p: V2; d: V2 }, y: number, [o, h]: V2): [number, number, number] => [q.p[0] + q.d[1] * o, y + h, q.p[1] - q.d[0] * o];
    SEC.forEach((s, i) => {
      const e = SEC[(i + 1) % SEC.length], q = [w(A, ya, s), w(B, yb, s), w(B, yb, e), w(A, ya, e)], ex = e[0] - s[0], ey = e[1] - s[1], l = Math.hypot(ex, ey), no = ey / l, ny = -ex / l, nx = A.d[1] * no, nz = -A.d[0] * no; // section runs counter-clockwise seen along the line
      const id = q.map((v, k) => b.vert(v[0], v[1], v[2], nx, ny, nz, k === 1 || k === 2 ? 28 : 0, k > 1 ? l : 0, shade[i]));
      const cx = (q[1][1] - q[0][1]) * (q[3][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[3][1] - q[0][1]), cy = (q[1][2] - q[0][2]) * (q[3][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[3][2] - q[0][2]), cz = (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0]);
      if (cx * nx + cy * ny + cz * nz > 0) b.quad(id[0], id[1], id[2], id[3]); else b.quad(id[0], id[3], id[2], id[1]);
    });
    if (t > -20 && t < 260) { kit.collision.addCircle(p[0], p[1], 1.0, 12, 'concrete', 'pier'); kit.collision.addCircle(p[0], p[1], 1.5, 0.55, 'concrete', 'plinth'); }
  }
  const m = kit.material('concrete');
  add(near, m, 'viaduct:near', true);
  add(farB, m, 'city:viaduct');

  // --- walls of the drain
  const bank = new GeoBuffer({ color: true });
  for (const s of [1, -1]) { const l = polylineToStrip(DRAIN.pts as V2[], DRAIN.width)[s > 0 ? 'left' : 'right']; for (let i = 1; i < l.length; i++) bank.segBox(l[i - 1], l[i], -0.1, 0.7, 0.35, dark, 0, 0.1, 0.5); }
  add(bank, m, 'city:drain');
}
