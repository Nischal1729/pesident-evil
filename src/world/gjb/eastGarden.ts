import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash2, pointInPoly, rng, scatterInPolygon } from '../geom';
import { col, type DetailKey, type WorldKit } from '../kit';
import { arecaClump, cycad, GRASS_TINT, MAROON_LEAF, mixedBed, PURPLE_HEART, sapling, tuftSet } from '../landscape';
import { EAST_YARD, GARDEN, PARKING, pkAt, pkUV, type V2 } from '../layout';
import type { TreeSpecies } from '../trees';

/**
 * The garden between GJB's promenade and the 2-wheeler parking, and what stands behind F-Block. Everything is given in the parking's frame
 * (layout.ts GARDEN, pkAt). Sources: GJB tour 1:06–1:32 (pool court, north garden with the reading figure, lawn with the white wall),
 * 2025 tour 15:10–15:14 (the whole south half from the stair: three rows of black granite planters with speckled granite seats, the worn
 * path, the palm bed), satellite 2026 (dense crowns on the north third, bare lawn, rows of trees across the south end, red annexe
 * beside F-Block's tower, sheds). Kinds of trees are read off the films as far as they can be told apart.
 */
const at = pkAt, A = PARKING.a, G = GARDEN;
const BLACK = col('#202224'), SPECK = col('#bdbab3'), SOIL = col('#5d4532'), BED = col('#574c33'), KERB = col('#a19e97'), F_TERRA = col('#794839'); // (fblock.ts C.terra)

export function buildEastGarden(kit: WorldKit): void {
  const c = kit.collision, r = rng(8121);
  const box = (key: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, color: THREE.Color, uv = 0.5, yaw = 0) => { const p = at(u, v); kit.box(key, p[0], y, p[1], su, sy, sv, A + yaw, color, uv); };
  const R = (u0: number, v0: number, u1: number, v1: number): V2[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const solid = (key: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, color: THREE.Color, tag = 'planter') => { box(key, (u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0, color); c.addPolygon(R(u0, v0, u1, v1), y1 - y0, 'concrete', tag, y0); };
  const tree = (sp: TreeSpecies, u: number, v: number, s: number, pit = 0) => { const [x, z] = at(u, v); if (c.blocked(x, z, 0.3)) return; if (pit) soilPit(kit, u, v, pit); sapling(kit, x, z, sp, s); };
  const shrub = (u: number, v: number, y: number, s: number, tint?: THREE.Color) => { const p = at(u, v); cycad(kit, p[0], y, p[1], s, tint); };
  const kerb = (a: V2, b: V2, h = 0.14) => kit.segBox('stone', a, b, 0, h, 0.16, KERB, 0, 0.02);

  // ---------------------------------------------------------------- kerbs round the lawns
  kerb(at(G.e, G.lawnN), at(G.e, G.cross[0])); kerb(at(G.e, G.cross[1]), at(G.e, G.lawnS)); kerb(at(G.w, G.lawnS), at(G.e, G.lawnS)); kerb(at(G.w, G.cross[1]), at(G.e, G.cross[1])); kerb(at(G.w, G.cross[0]), at(G.e, G.cross[0])); kerb([104.1, -101.25], at(G.e, G.lawnN));

  // ---------------------------------------------------------------- pool court: a planted strip with a row of young trees south of the pool (1:06–1:10)
  { const u0 = -13.4, u1 = -4.2, v0 = 6.1, v1 = 7.2; kit.buf('stone', ...at(-9, 6.6)).flatPoly(R(u0, v0, u1, v1), 0.12, SOIL, 2); for (const [a, b] of [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]] as [V2, V2][]) kerb(at(...a), at(...b), 0.18);
    const set = tuftSet(kit, false); for (let u = u0 + 0.3; u < u1; u += 0.5) { const p = at(u, 6.65 + (r() - 0.5) * 0.5); kit.addInst(set, new THREE.Vector3(p[0], 0.1, p[1]), r() * 6.28, new THREE.Vector3(0.5, 0.42, 0.5), GRASS_TINT); }
    for (const [u, k] of [[-12.4, 0], [-10.1, 1], [-7.7, 2], [-5.4, 0]]) tree(k === 1 ? 'champa' : k === 2 ? 'maroon' : 'sapling', u, 6.65, 1.5 + r() * 0.4); }

  // ---------------------------------------------------------------- north garden: trees close together, shrubs under them, a small paved court with black blocks
  const [cu0, cv0, cu1, cv1] = G.court, north: V2[] = [[104.9, -100], at(G.e - 1.1, G.lawnN + 1.3), at(G.e - 1.1, G.cross[0] - 2.4), at(G.w + 1.4, G.cross[0] - 2.4), [98.4, -90], [98.4, -92.6], [104.6, -92.8]];
  const keep: [number, number, number][] = [[104, -84, 2.2], [100, -80, 2.2], [101.2, -96, 2]]; // where people come out or something lies (campaign/spots.ts)
  const clear = (x: number, z: number, m: number) => { const [u, v] = pkUV(x, z); return (u > cu0 - m && u < cu1 + m && v > cv0 - m && v < cv1 + m) || (Math.abs(v - (cv0 + cv1) / 2) < 0.9 + m * 0.3 && u > cu1) || keep.some((k) => Math.hypot(x - k[0], z - k[1]) < k[2]); };
  const inShot = (x: number, z: number) => { const t = Math.max(0, Math.min(1, ((x - 121.5) * -16.5 + (z + 88) * 34) / 1428)); return Math.hypot(x - 121.5 + 16.5 * t, z + 88 - 34 * t) < 3.4; }; // a scene looks down on the lawn from the parking's roof (scenes.ts)
  for (const [x, z] of scatterInPolygon(north, 26, 3.7, 411, (x, z) => clear(x, z, 1.1) || inShot(x, z) || c.blocked(x, z, 0.5))) {
    const k = r(), [u, v] = pkUV(x, z);
    tree(k < 0.66 ? 'sapling' : k < 0.78 ? 'frangipani' : k < 0.92 ? 'champa' : 'maroon', u, v, k < 0.66 ? 1.6 + r() * 0.7 : k < 0.78 ? 1.1 + r() * 0.3 : 1.3 + r() * 0.5); // (young trees only: a grown one is four times the triangles)
  }
  for (const [x, z] of scatterInPolygon(north, 62, 1.7, 412, (x, z) => clear(x, z, 0.5) || c.blocked(x, z, 0.4))) { const k = r(); cycad(kit, x, 0.05, z, 0.6 + r() * 0.75, k < 0.14 ? MAROON_LEAF : k < 0.2 ? PURPLE_HEART : undefined); }
  kit.buf('granite', ...at((cu0 + cu1) / 2, (cv0 + cv1) / 2)).flatPoly(R(cu0, cv0, cu1, cv1), 0.075, col('#aaa396'), 1); kit.buf('granite', ...at(-5.6, (cv0 + cv1) / 2)).flatPoly(R(cu1, (cv0 + cv1) / 2 - 0.8, G.e, (cv0 + cv1) / 2 + 0.8), 0.075, col('#aaa396'), 1);
  for (const [a, b] of [[[cu0, cv0], [cu1, cv0]], [[cu1, cv1], [cu0, cv1]], [[cu0, cv1], [cu0, cv0]]] as [V2, V2][]) kerb(at(...a), at(...b), 0.16);
  planter(kit, cu0 + 0.3, cv0 - 1.5, cu0 + 3.4, cv0 - 0.15, 0.55, 1); planter(kit, cu1 - 3.2, cv1 + 0.15, cu1 - 0.2, cv1 + 1.5, 0.55, 2);
  solid('polished', cu0 + 0.5, cv1 - 0.75, cu0 + 3.0, cv1 - 0.1, 0, 0.44, BLACK, 'bench'); solid('flamed', cu1 - 2.8, cv0 + 0.1, cu1 - 0.3, cv0 + 0.7, 0, 0.42, SPECK, 'bench');

  // the south edge of the north garden (1:26): low walls of speckled granite with black blocks, the reading figure on the western one
  const wv = G.cross[0] - 1.35;
  for (const [u0, u1] of [[-22.6, -13.6], [-11.2, -5.4]]) { solid('flamed', u0, wv, u1, wv + 0.5, 0, 0.5, SPECK); box('flamed', (u0 + u1) / 2, 0.53, wv + 0.25, u1 - u0 + 0.06, 0.06, 0.58, col('#b5b2ab')); mixedBed(kit, R(u0 + 0.2, wv - 1.5, u1 - 0.2, wv - 0.05), 0.06, Math.round(u0 * -7), 0.8, 0.5); }
  solid('polished', -21.9, wv - 1.5, -18.6, wv + 0.1, 0, 0.86, BLACK); solid('polished', -18.6, wv - 1.1, -16.4, wv + 0.05, 0, 0.62, BLACK); solid('polished', -14.5, wv - 0.9, -13.5, wv + 0.62, 0, 1.0, BLACK); solid('polished', -9.6, wv - 1.5, -6.9, wv + 0.02, 0, 0.72, BLACK);
  { const p = at(-20.4, wv - 0.7); kit.addInst(kit.instSet('readerStatue', () => ({ geo: readerGeometry(), mat: new THREE.MeshStandardMaterial({ color: 0x1d1f20, roughness: 0.5, metalness: 0.25 }) })), new THREE.Vector3(p[0], 0.86, p[1]), A + 0.35, 1.06); c.addCircle(p[0], p[1], 0.5, 1.15, 'concrete', 'prop', 0.86); }

  // ---------------------------------------------------------------- the lawn: young trees in square pits along the promenade, a few maroon ones; trees behind the white wall
  for (const [u, v, sp, s] of [[-21.5, 44, 'maroon', 1.5], [-21.3, 49.6, 'sapling', 1.0], [-21.4, 57.5, 'sapling', 1.2], [-21.3, 63.8, 'maroon', 1.4], [-21.3, 69.5, 'champa', 1.3], [-21.2, 75.6, 'sapling', 1.9], [-16.2, 70.8, 'sapling', 1.3], [-12.0, 74.2, 'sapling', 1.9]] as [number, number, TreeSpecies, number][]) tree(sp, u, v, s, 1.0);
  for (const [v, sp, s] of [[41.8, 'frangipani', 1.5], [45.6, 'sapling', 1.7], [49.6, 'sapling', 1.45], [54.2, 'champa', 1.5], [58.6, 'sapling', 2.0], [64.0, 'sapling', 1.6], [71.2, 'sapling', 2.0]] as [number, TreeSpecies, number][]) tree(sp, -5.0 + (r() - 0.5) * 0.5, v, s);
  box('paint', -22.5, 0.62, 52.4, 0.42, 1.0, 0.62, col('#b99633')); for (let k = 0; k < 4; k++) box('dark', -22.72, 0.72 + k * 0.1, 52.4, 0.01, 0.03, 0.42, col('#4a3c18')); box('concrete', -22.5, 0.08, 52.4, 0.6, 0.16, 0.8, KERB); c.addPolygon(R(-22.75, 52.05, -22.25, 52.75), 1.12, 'metal', 'prop'); // yellow cable box (1:17)
  for (const [u, v] of [[-19.2, 47.2], [-15.2, 60.6]]) { box('dark', u, 0.06, v, 0.62, 0.02, 0.62, col('#15110d')); for (const s of [-1, 1]) { box('concrete', u + s * 0.38, 0.07, v, 0.14, 0.14, 0.9, KERB); box('concrete', u, 0.07, v + s * 0.38, 0.9, 0.14, 0.14, KERB); } } // open inspection chambers

  // ---------------------------------------------------------------- trees and shrubs at the lawn's south end
  const south = R(G.w + 1, 77.4, G.e - 0.9, G.lawnS - 0.8), lane = (x: number, z: number) => { const u = pkUV(x, z)[0]; return Math.abs(u + 10.2) < 1.5; }; // (a way through, where the satellite shows a gap)
  for (const [x, z] of scatterInPolygon(south, 10, 4.1, 413, (x, z) => lane(x, z) || c.blocked(x, z, 0.5))) { const [u, v] = pkUV(x, z), k = r(); tree(k < 0.7 ? 'sapling' : k < 0.87 ? 'champa' : 'frangipani', u, v, k < 0.7 ? 1.2 + r() * 0.6 : 1.3); }
  for (const [x, z] of scatterInPolygon(south, 38, 1.7, 414, (x, z) => lane(x, z) || c.blocked(x, z, 0.4))) cycad(kit, x, 0.05, z, 0.6 + r() * 0.7, r() < 0.15 ? MAROON_LEAF : undefined);

  // ---------------------------------------------------------------- three rows of beds: black granite walls that step in and out, a speckled seat in every recess
  G.rows.forEach(([v0, v1], row) => { bedRow(kit, G.w + 0.8, -11.6, v0, v1, row); bedRow(kit, -9.2, -4.3, v0, v1, row + 7); });
  box('paint', G.w + 9.6, 0.47, 109.1, 1.7, 0.05, 0.6, col('#a8332c')); // a red board left on a seat (15:11)
  // strip of soil before the worn path, small round trees in it
  for (let u = G.w + 1.4, i = 0; u < -2; u += 3.3, i++) tree(i % 3 === 1 ? 'sapling' : 'champa', u, 111.5, i % 3 === 1 ? 0.8 : 1.0 + r() * 0.4);
  for (let u = G.w + 0.6; u < -1.4; u += 0.75) if (r() < 0.6) shrub(u, 111.5 + (r() - 0.5) * 0.9, 0.05, 0.35 + r() * 0.35);
  // foot of the screen: shrubs and canes where the rods stand
  for (let k = 1; k < PARKING.screen.n; k += 2) { const v0 = PARKING.screen.v0 + k * PARKING.screen.w; if (v0 + 4 > PARKING.westDoors[1][0] && v0 < PARKING.westDoors[1][1]) continue; for (let i = 0; i < 5; i++) shrub(-0.98 - r() * 0.2, v0 + 0.5 + i * 0.8, 0.05, 0.4 + r() * 0.45); }
  // the palm bed's low cream wall and the slabs stacked at its west end (15:13)
  { const g = [at(-21.4, 116.2), at(-21.4, 117.6)]; for (let i = 0; i < 5; i++) kit.box('stone', g[0][0] + 0.2 + hash2(i, 2) * 0.1, 0.06 + i * 0.1, g[0][1] + 0.35, 1.5, 0.09, 0.62, A + hash2(i, 5) * 0.2, col(i % 2 ? '#8f8a80' : '#77736b'), 0.5); c.addCircle(g[0][0] + 0.2, g[0][1] + 0.35, 0.7, 0.55, 'concrete', 'prop'); }

  { kit.addTree('ficus', 159.5, -2, 1.15, false); } // the big dark one behind the second bay (15:11)
  // more palms and ferns in the bed under F-Block's north wall (15:11: they hide its foot; the bed itself and the first palms: fblock.ts)
  { const a = [104.17, 8.26], b = [115.65, 6.62], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], on = (s: number, o: number): V2 => [a[0] + t[0] * s + t[1] * o, a[1] + t[1] * s - t[0] * o];
    for (const [s, o, h] of [[2.6, 1.0, 2.6], [4.7, 1.3, 2.2], [6.6, 0.9, 2.9], [8.4, 1.3, 2.4], [10.4, 1.0, 2.7]]) { const p = on(s, o); arecaClump(kit, p[0], 0.12, p[1], h); }
    for (let s = 0.8; s < 11; s += 0.62) { const p = on(s, 1.75 + r() * 0.3); cycad(kit, p[0], 0.14, p[1], 0.35 + r() * 0.35); } }

  // trees on the neighbours' higher ground beyond the lane (satellite: a closed canopy from the walkway to z −50)
  for (const [u, v, sp, s] of [[20.4, 8, 'copperpod', 0.95], [22.5, 17, 'neem', 1.2], [20.8, 26, 'rain', 0.7], [22.8, 35, 'copperpod', 1.05], [20.8, 43, 'neem', 1.15], [21.4, 53, 'rain', 0.66]] as [number, number, TreeSpecies, number][]) { const p = at(u, v); kit.addTree(sp, p[0], p[1], s, false); }
  backYard(kit);
}

/** A long bed between two aisles (2025 tour 15:10): its black granite wall jogs by a seat's depth every 3 m or so, Z-fashion, and speckled granite seats fill the recesses. */
function bedRow(kit: WorldKit, u0: number, u1: number, v0: number, v1: number, seed: number): void {
  const n = Math.max(1, Math.round((u1 - u0) / 3.1)), L = (u1 - u0) / n, jog = 0.66, t = 0.46, h = 0.72, c = kit.collision;
  const block = (key: DetailKey, a: number, b: number, d: number, e: number, y: number, color: THREE.Color) => { const p = at((a + b) / 2, (d + e) / 2); kit.box(key, p[0], y / 2, p[1], b - a, y, e - d, A, color, 0.5); };
  const nIn = (i: number) => (i + seed) % 2 === 1, sIn = (i: number) => (i + seed) % 2 === 0, N = (i: number) => v0 + (nIn(i) ? jog : 0), S = (i: number) => v1 - (sIn(i) ? jog : 0);
  const north: V2[] = [], south: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = u0 + i * L, b = a + L, yn = nIn(i) ? 0.56 : h, ys = sIn(i) ? 0.56 : h; // (lower behind the seats)
    block('polished', a, b, N(i), N(i) + (nIn(i) ? 0.24 : t), yn, BLACK); block('polished', a, b, S(i) - (sIn(i) ? 0.24 : t), S(i), ys, BLACK);
    if (i) { block('polished', a - t / 2, a + t / 2, v0 + 0.01, v0 + jog + t, h - 0.02, BLACK); block('polished', a - t / 2, a + t / 2, v1 - jog - t, v1 - 0.01, h - 0.02, BLACK); }
    c.addPolygon([at(a, N(i)), at(b, N(i)), at(b, S(i)), at(a, S(i))], h, 'concrete', 'planter');
    for (const [inn, d, e] of [[nIn(i), v0 + 0.03, v0 + jog], [sIn(i), v1 - jog, v1 - 0.03]] as [boolean, number, number][]) if (inn) { const p = a + (i ? t / 2 : 0), q = b - (i < n - 1 ? t / 2 : 0); block('flamed', p, q, d, e, 0.43, SPECK); c.addPolygon([at(p, d), at(q, d), at(q, e), at(p, e)], 0.43, 'concrete', 'bench'); }
    north.push(at(a, N(i) + t), at(b, N(i) + t)); south.push(at(a, S(i) - t), at(b, S(i) - t));
    const k = hash2(seed * 5 + i, 3), p = at((a + b) / 2 + (k - 0.5) * 1.2, (N(i) + S(i)) / 2); // small trees, one in two bays
    if (k < 0.62) sapling(kit, p[0], p[1], k < 0.34 ? 'champa' : 'sapling', k < 0.34 ? 0.9 + k : 0.5 + k * 0.45, false);
  }
  for (const [a, b, i] of [[u0, u0 + t, 0], [u1 - t, u1, n - 1]]) block('polished', a, b, N(i) + 0.01, S(i) - 0.01, h - 0.01, BLACK);
  const bed = [...north, ...south.reverse()]; kit.buf('stone', bed[0][0], bed[0][1]).flatPoly(bed, 0.3, BED, 2); mixedBed(kit, bed, 0.3, seed + 300, 0.74, 0.92);
}

/** Open box of black granite, soil in it, planted. */
function planter(kit: WorldKit, u0: number, v0: number, u1: number, v1: number, h: number, seed: number): void {
  const t = 0.16, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, box = (u: number, v: number, su: number, sv: number) => { const p = at(u, v); kit.box('polished', p[0], h / 2, p[1], su, h, sv, A, BLACK, 0.5); };
  box(um, v0 + t / 2, u1 - u0, t); box(um, v1 - t / 2, u1 - u0, t); box(u0 + t / 2, vm, t, v1 - v0 - 2 * t); box(u1 - t / 2, vm, t, v1 - v0 - 2 * t);
  const q = [at(u0 + t, v0 + t), at(u1 - t, v0 + t), at(u1 - t, v1 - t), at(u0 + t, v1 - t)];
  kit.buf('stone', q[0][0], q[0][1]).flatPoly(q, h - 0.12, SOIL, 2); mixedBed(kit, q, h - 0.12, seed + 300, 0.62, 0.46);
  kit.collision.addPolygon([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], h, 'concrete', 'planter');
}

function soilPit(kit: WorldKit, u: number, v: number, s: number): void {
  const h = s / 2, q = [at(u - h, v - h), at(u + h, v - h), at(u + h, v + h), at(u - h, v + h)];
  kit.buf('stone', q[0][0], q[0][1]).flatPoly(q, 0.062, col('#6b4a33'), 1.5); for (let i = 0; i < 4; i++) kit.segBox('stone', q[i], q[(i + 1) % 4], 0, 0.1, 0.09, KERB, 0, 0.045);
}

/** Cross-legged figure bent over an open book, cut from dark stone; about 1.1 m high, facing +z. */
function readerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const ell = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) => parts.push(new THREE.SphereGeometry(1, 9, 6).applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))));
  const limb = (a: [number, number, number], b: [number, number, number], ra: number, rb: number) => { const A3 = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A3), l = d.length(); parts.push(new THREE.CylinderGeometry(rb, ra, l, 7, 1, true).applyMatrix4(m.compose(A3.clone().addScaledVector(d, 0.5), q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)))); ell(...a, ra, ra, ra); ell(...b, rb, rb, rb); };
  ell(0, 0.17, -0.06, 0.25, 0.17, 0.21); ell(0, 0.48, -0.04, 0.2, 0.32, 0.14, 0.16); ell(0, 0.68, 0.0, 0.23, 0.13, 0.13, 0.2); limb([0, 0.74, 0.03], [0, 0.86, 0.08], 0.06, 0.055); ell(0, 0.97, 0.12, 0.1, 0.13, 0.115, 0.35); ell(0, 1.0, 0.07, 0.108, 0.11, 0.11);
  for (const s of [-1, 1]) { limb([s * 0.14, 0.14, 0.02], [s * 0.44, 0.13, 0.26], 0.105, 0.08); limb([s * 0.44, 0.13, 0.26], [-s * 0.06, 0.08, 0.38], 0.075, 0.055); ell(-s * 0.14, 0.07, 0.4, 0.1, 0.045, 0.055, 0, s * 0.3); limb([s * 0.22, 0.7, 0.0], [s * 0.3, 0.44, 0.1], 0.062, 0.05); limb([s * 0.3, 0.44, 0.1], [s * 0.12, 0.37, 0.3], 0.048, 0.038); parts.push(new THREE.BoxGeometry(0.17, 0.02, 0.24).applyMatrix4(m.compose(new THREE.Vector3(s * 0.083, 0.41, 0.33), q.setFromEuler(new THREE.Euler(0.5, 0, s * 0.22)), new THREE.Vector3(1, 1, 1)))); }
  return mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
}

/** What stands south and east of the parking: F-Block's annexe, the sheds across the parking's end, the blue shed in the yard. */
function backYard(kit: WorldKit): void {
  const c = kit.collision, Y = EAST_YARD;
  const walls = (key: DetailKey, poly: V2[], y0: number, y1: number, color: THREE.Color, skip: number[] = []) => poly.forEach((a, i) => { if (!skip.includes(i)) kit.segBox(key, a, poly[(i + 1) % poly.length], y0, y1, 0.2, color, 0.1, 0, 0.5); });
  /** point on edge i of a polygon, s metres from its start, o metres out of it */
  const on = (poly: V2[], i: number, s: number, o: number): { p: V2; yaw: number } => { const a = poly[i], b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t: V2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { p: [a[0] + t[0] * s + t[1] * o, a[1] + t[1] * s - t[0] * o], yaw: Math.atan2(-t[1], t[0]) }; };
  // annexe of F-Block: terracotta like the tower's foot, a flat red-brown roof with a low parapet, grilled windows, a steel door
  { const P = Y.annexe, H = Y.annexeH, terra = F_TERRA, frame = col('#3a2f2b');
    walls('paint', P, 0, H + 0.4, terra, [3, 4, 5]); walls('concrete', P, H + 0.4, H + 0.48, col('#c9b8a4'), [3, 4, 5]); walls('paint', P, 0, 0.46, col('#6e453f'), [3, 4, 5]);
    kit.buf('concrete', P[0][0], P[0][1]).flatPoly(P, H, col('#6b3a30'), 0.5); c.addPolygon(P, H + 0.4, 'concrete', 'bld:f_annexe');
    for (const [i, s, kind] of [[0, 2.2, 1], [0, 5.9, 1], [1, 3, 1], [1, 7.4, 0], [1, 11.6, 1], [1, 16, 1], [1, 20, 1]] as [number, number, number][]) { const q = (o: number) => on(P, i, s, o); const put = (key: DetailKey, o: number, y: number, w: number, h: number, d: number, k: THREE.Color) => { const e = q(o); kit.box(key, e.p[0], y, e.p[1], w, h, d, e.yaw, k, 0.5); };
      if (kind) { put('paint', 0.01, 1.9, 1.35, 1.1, 0.06, frame); put('glass', 0.03, 1.9, 1.2, 0.95, 0.06, col('#1a2126')); for (let k = -3; k <= 3; k++) put('dark', 0.08, 1.9, 0.02, 1.0, 0.02, frame); put('concrete', 0.14, 2.52, 1.6, 0.08, 0.35, terra); for (const e of [-0.4, 0, 0.4]) { const z = on(P, i, s + e, 0.08); kit.box('dark', z.p[0], 1.9, z.p[1], 0.03, 1.0, 0.03, z.yaw, frame); } }
      else { put('metal', 0.02, 1.08, 1.1, 2.16, 0.07, col('#6e7a78')); put('concrete', 0.3, 0.06, 1.6, 0.12, 0.7, col('#8d897f')); put('concrete', 0.3, 2.4, 1.6, 0.08, 0.7, terra); } } }
  // sheds: rendered walls, sheet roofs that fall to the south, a shutter to the lane
  const sheet = [col('#a9adb0'), col('#8f9296'), col('#c0c2c0')];
  Y.sheds.forEach((P, i) => { const h = Y.shedH[i]; walls('plaster', P, 0, h, col(['#c9bfa6', '#b9b2a2', '#cfc7b4'][i])); c.addPolygon(P, h + 0.2, 'concrete', 'bld:shed'); roofSheet(kit, P, h + 0.34, h - 0.05, sheet[i]); });
  { const P = Y.sheds[0], s = on(P, 3, 4.2, 0.03); kit.box('metal', s.p[0], 1.15, s.p[1], 2.6, 2.3, 0.08, s.yaw, col('#7d8a86')); for (let k = 0; k < 11; k++) { const e = on(P, 3, 4.2, 0.08); kit.box('metal', e.p[0], 0.12 + k * 0.21, e.p[1], 2.5, 0.03, 0.03, e.yaw, col('#5f6b67')); } const w = on(P, 2, 3.6, 0.02); kit.box('paint', w.p[0], 1.8, w.p[1], 1.2, 0.9, 0.06, w.yaw, col('#3a2f2b')); kit.box('glass', w.p[0], 1.8, w.p[1] + 0.03, 1.05, 0.76, 0.06, w.yaw, col('#1a2126')); }
  { const P = Y.blue, h = Y.blueH; walls('plaster', P, 0, h, col('#c4bca8')); c.addPolygon(P, h + 0.2, 'concrete', 'bld:shed'); roofSheet(kit, P, h + 0.5, h, col('#4a6f9e')); for (const s of [2.6, 7.2]) { const e = on(P, 3, s, 0.03); kit.box('metal', e.p[0], 1.2, e.p[1], 2.8, 2.4, 0.08, e.yaw, col('#5c7a92')); for (let k = 0; k < 11; k++) { const q = on(P, 3, s, 0.08); kit.box('metal', q.p[0], 0.12 + k * 0.215, q.p[1], 2.7, 0.03, 0.03, q.yaw, col('#47606f')); } } }
  // growth in the yard's corners
  for (const [x, z, sp, s] of [[135.3, 43.2, 'neem', 0.7], [132.6, 55.0, 'rain', 0.42], [126.9, 22.6, 'sapling', 1.6]] as [number, number, TreeSpecies, number][]) sapling(kit, x, z, sp, s);
  for (const [x, z] of [[136.0, 44.6], [134.3, 48.4], [130.6, 57.4], [136.2, 23.4]]) arecaClump(kit, x, 0.03, z, 1.1);
  const r = rng(77); for (let i = 0; i < 46; i++) { const a = Y.wall[i % 3], b = Y.wall[(i % 3) + 1], f = r(), x = a[0] + (b[0] - a[0]) * f - 0.5 - r() * 0.5, z = a[1] + (b[1] - a[1]) * f; if (!c.blocked(x, z, 0.1) && !pointInPoly(x, z, Y.blue)) cycad(kit, x, 0.03, z, 0.3 + r() * 0.5); }
}

/** Corrugated sheet laid over a quadrilateral, `y0` high along its first edge, `y1` along the third, with ribs. */
function roofSheet(kit: WorldKit, P: V2[], y0: number, y1: number, color: THREE.Color): void {
  const g = kit.buf('metal', P[0][0], P[0][1]), o = 0.35, L = (a: V2, b: V2, f: number): V2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], d = (a: V2, b: V2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ew = o / d(P[0], P[1]), es = o / d(P[0], P[3]), c = (s: number, t: number): [number, number, number] => { const p = L(L(P[0], P[1], s), L(P[3], P[2], s), t); return [p[0], y0 + (y1 - y0) * t, p[1]]; };
  const a = c(-ew, 0), b = c(1 + ew, 0), e = c(1 + ew, 1 + es), f = c(-ew, 1 + es), ny = 0.99;
  for (const s of [1, -1]) { const i = [a, b, e, f].map((p) => g.vert(p[0], p[1] + (s > 0 ? 0.03 : 0), p[2], 0, ny * s, 0, p[0], p[2], color)); if (s > 0) g.quad(i[0], i[3], i[2], i[1]); else g.quad(i[0], i[1], i[2], i[3]); }
  const n = Math.round(d(P[0], P[1]) / 0.42); for (let k = 0; k <= n; k++) { const p = c(k / n, 0), q = c(k / n, 1 + es); g.beam([p[0], p[1] + 0.05, p[2]], [q[0], q[1] + 0.05, q[2]], 0.06, 0.04, color.clone().multiplyScalar(k % 2 ? 0.86 : 1.06)); }
}
