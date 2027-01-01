import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { col, type DetailKey, type WorldKit } from './kit';
import { hallAt, hallPoly, SOUTH, type V2 } from './layout';
import { collideWallWith, wallWith, windowIn, type Opening } from './openings';
import { quad3, type P3 } from './shapes';

/**
 * The open "Seating Area in front of G-Block": a dark polished floor with rows of white tables and red chairs under a
 * hipped sheet roof on slim posts, daylight through a louvred lantern in the middle, two gridded windows in the west wall,
 * chest-high white parapets along the lane and a low broad wall round the forecourt. East of it a second, brown roof covers
 * the notch towards Tech Park. Sources: 2021 walk (cWKYL 8:32-8:41, camera fit), March 2024 walk (ZyeL 20:59), satellite.
 * The north side and the notch are only seen from afar: their walls are kept plain.
 */
const C = {
  white: col('#dedcd6'), top: col('#e6e4de'), foot: col('#4a4b4c'), inner: col('#8d8580'), north: col('#8f918f'), dado: col('#24303f'), floor: col('#2f3234'), grout: col('#3c3f41'),
  post: col('#d6d5d0'), grey: col('#a5a6a3'), pipe: col('#c3c4c1'), sheet: col('#b3b6b5'), under: col('#dfe3e6'), purlin: col('#b0b3b3'), slat: col('#e6dcc0'), lantern: col('#b8a88f'), porch: col('#8b6b5c'), porchIn: col('#c4bfb9'), black: col('#1d1f21'),
  red: col('#c81f2a'), table: col('#d9d8d2'), frame: col('#3a3d40'), drum: col('#2a62a6'), conc: col('#a3a097'), terra: col('#8f4438'),
};

/** Four-metre seat unit: a white top on a steel spine with three moulded red shells on either side, long side along z. */
function seatUnit(): THREE.BufferGeometry {
  const g = new GeoBuffer({ color: true }), F = C.frame;
  g.box(0, 0.745, 0, 0.72, 0.035, 1.9, 0, C.table); g.box(0, 0.37, 0, 0.06, 0.06, 1.7, 0, F);
  for (const z of [-0.66, 0.66]) { g.box(0, 0.37, z, 0.07, 0.7, 0.07, 0, F); g.box(0, 0.025, z, 1.24, 0.045, 0.06, 0, F); g.box(0, 0.71, z, 0.6, 0.04, 0.06, 0, F); }
  const rows = [[0.55, 0.42, 0.33], [0.6, 0.436, 0.41], [0.88, 0.418, 0.43], [0.95, 0.47, 0.44], [0.98, 0.64, 0.43], [0.995, 0.76, 0.37], [1.0, 0.8, 0.27]];
  for (const side of [-1, 1]) for (const z of [-0.62, 0, 0.62]) {
    g.box(side * 0.41, 0.37, z, 0.78, 0.04, 0.045, 0, F);
    const V = (q: number, e: number): P3 => { const [o, h, w] = rows[q], rim = Math.abs(e) > 0.9; return [side * (o - (rim && q > 2 ? 0.035 : 0)), h + (rim && q < 3 ? 0.028 : 0), z + (e * w) / 2]; };
    for (let q = 0; q + 1 < rows.length; q++) for (const [a, b] of [[-1, -0.7], [-0.7, 0.7], [0.7, 1]] as V2[]) {
      const P = [V(q, a), V(q, b), V(q + 1, b), V(q + 1, a)], n = new THREE.Vector3().subVectors(new THREE.Vector3(...P[1]), new THREE.Vector3(...P[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...P[3]), new THREE.Vector3(...P[0]))).normalize();
      quad3(g, P, [n.x, n.y, n.z], C.red); quad3(g, P, [-n.x, -n.y, -n.z], C.red);
    }
  }
  return g.toGeometry();
}

export function buildSeatingHall(kit: WorldKit): void {
  const H = SOUTH.hall, W = H.w, D = H.d, E = H.eave, [lu0, lv0, lu1, lv1, ly, le] = H.lantern, K = kit.collision, P = hallAt, rot = -H.th;
  const seg = (k: DetailKey, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, t: number, c: THREE.Color) => kit.segBox(k, P(u0, v0), P(u1, v1), y0, y1, t, c, 0, 0, 0.5);
  const box = (k: DetailKey, u: number, v: number, y0: number, y1: number, du: number, dv: number, c: THREE.Color) => { const p = P(u, v); kit.box(k, p[0], (y0 + y1) / 2, p[1], du, y1 - y0, dv, rot, c, 0.5); };
  const p3 = (u: number, v: number, y: number): P3 => { const p = P(u, v); return [p[0], y, p[1]]; };
  const round = (u: number, v: number, y0: number, y1: number, r: number, c: THREE.Color, solid = true) => { const p = P(u, v); kit.buf('paint', p[0], p[1]).cylinder(p[0], y0, p[1], r, y1 - y0, 12, c); if (solid) K.addCircle(p[0], p[1], r + 0.03, y1 - y0, 'metal', 'post', y0); };

  // ---------------------------------------------------------------- floor
  const floor = [...hallPoly(0.2, 0.05, W, D)], fl = kit.buf('polished', floor[0][0], floor[0][1]);
  fl.flatPoly(floor, 0.078, C.floor, 0.5); fl.flatPoly([[-35.95, 12.95], [-32.4, 13.4], [-32.4, 8.6], [-30.1, 8.6], [-30.1, 4.55], [-35.95, 4.55]], 0.077, C.floor, 0.5); // runs on into the notch court

  // ---------------------------------------------------------------- lane side: parapets with a ledge, posts and rain pipes on them
  const parapet = (u0: number, u1: number, ends: [boolean, boolean]) => {
    box('white', (u0 + u1) / 2, 0.15, 0, 1.12, u1 - u0, 0.3, C.white); box('white', (u0 + u1) / 2, 0.385, 0, 1.29, u1 - u0, 0.17, C.white);
    for (const [on, u] of [[ends[0], u0 + 0.08], [ends[1], u1 - 0.08]] as [boolean, number][]) if (on) box('white', u, 0.235, 0, 1.29, 0.162, 0.472, C.top);
    box('white', (u0 + u1) / 2, 0.235, 0, 0.11, u1 - u0 + 0.02, 0.5, C.foot);
    const q = hallPoly(u0, 0, u1, 0.47); K.addPolygon(q, 1.25, 'concrete', 'wall');
  };
  parapet(0, 9.76, [false, true]); parapet(12.84, 19.3, [true, true]);
  for (const u of [8.96, 15.23]) {
    round(u, 0.17, 1.1, E - 0.1, 0.075, C.post);
    const a = p3(u - 0.03, 0.02, 3.06), b = p3(u - 0.26, -0.12, 3.06), g = kit.buf('paint', a[0], a[2]); // swan neck and pipe, clipped to the parapet
    g.beam([a[0], 3.3, a[2]], a, 0.1, 0.1, C.pipe); g.beam(a, b, 0.1, 0.1, C.pipe); round(u - 0.26, -0.12, 0.04, 3.1, 0.055, C.pipe, false);
    for (const y of [0.7, 1.7, 2.7]) box('metal', u - 0.26, -0.07, y, y + 0.03, 0.15, 0.14, C.grey);
  }
  // white block-course wall over the west parapet, a slim corner post beside it, a grey jamb where the opening starts
  box('white', 2.6, 0.12, 1.12, E - 0.14, 4.4, 0.2, C.white); for (let k = 1; k < 11; k++) box('dark', 2.6, 0.018, 1.12 + k * 0.215, 1.132 + k * 0.215, 4.4, 0.012, col('#8f8f8a'));
  box('plaster', 2.6, 0.235, 1.29, E - 0.14, 4.4, 0.05, C.inner); box('white', 4.87, 0.15, 1.12, E - 0.14, 0.16, 0.26, C.grey); round(0.12, 0.1, 1.1, E - 0.1, 0.06, C.post);
  K.addPolygon(hallPoly(0.35, 0, 4.95, 0.3), E - 1.2, 'concrete', 'wall', 1.12);

  // ---------------------------------------------------------------- west wall with two gridded windows, north wall, the skin on Tech Park's side
  const wA = P(0.39, 0.2), wB = P(0.39, D), wins: Opening[] = [{ s0: 3.7, s1: 7.1, y0: 1.26, y1: 3.38 }, { s0: 14.9, s1: 18.4, y0: 1.26, y1: 3.38 }];
  wallWith(kit, 'white', P(0.3, 0.2), P(0.3, D), 0, E - 0.1, 0.14, wins, C.white); wallWith(kit, 'plaster', P(0.44, 0.2), P(0.44, D - 0.1), 0, E - 0.1, 0.14, wins, C.inner); collideWallWith(kit, wA, wB, 0, E, 0.32, wins);
  for (const w of wins) { const at = (v: number) => P(0.4, 0.2 + v); windowIn(kit, at(w.s0), at(w.s1), w.y0, w.y1, 0, { frame: C.top, w: 0.06, d: 0.09, nx: 3, ny: 3, pane: false }); box('white', 0.4, 0.2 + (w.s0 + w.s1) / 2, w.y0 - 0.05, w.y0, 0.4, w.s1 - w.s0 + 0.1, C.top); }
  seg('plaster', 0.3, D - 0.05, W, D - 0.05, 0, E - 0.1, 0.14, C.north); seg('concrete', 0.2, D + 0.09, W, D + 0.09, 0, E - 0.1, 0.14, C.conc); K.addPolygon(hallPoly(0.2, D - 0.15, W, D + 0.2), E, 'concrete', 'wall');
  kit.segBox('plaster', [-36.12, -6.9], [-36.12, 4.4], 0, E, 0.16, C.north, 0, 0, 0.5);
  { // dark dado and the bench in front of it along the west and north walls
    seg('paint', 0.53, 0.5, 0.53, D - 0.2, 0, 1.0, 0.03, C.dado); seg('paint', 0.5, D - 0.14, W - 0.2, D - 0.14, 0, 1.0, 0.03, C.dado); kit.segBox('paint', [-36.22, -6.8], [-36.22, 4.4], 0, 1.0, 0.03, C.dado);
    box('paint', 0.78, D / 2, 0, 0.44, 0.48, D - 1.4, C.dado); box('polished', 0.79, D / 2, 0.44, 0.48, 0.52, D - 1.4, C.grout); K.addPolygon(hallPoly(0.5, 0.7, 1.05, D - 0.7), 0.46, 'concrete', 'bench');
  }
  // forecourt: a low broad wall, lower at its west end; it carries the porch's corner post
  { const o: V2[] = [P(12.5, -3.1), P(16.2, -2.57), P(20.5, -1.95), [-35.3, 12.9]], n: V2[] = [P(12.4, -2.38), P(16.1, -1.85), [-35.99, 16.38], [-36.02, 12.9]], w = kit.buf('white', o[2][0], o[2][1]);
    const solid = (q: V2[], y0: number, y1: number, c: THREE.Color, top: boolean) => { let a = 0; q.forEach((p, i) => { const r = q[(i + 1) % q.length]; a += p[0] * r[1] - r[0] * p[1]; }); const p = a > 0 ? q.slice().reverse() : q; p.forEach((b, i) => w.wallQuad(b, p[(i + 1) % p.length], y0, y1, c, 0.5)); if (top) w.flatPoly(p, y1, C.top, 0.5); };
    for (const [q, t] of [[[o[0], o[1], n[1], n[0]], 0.5], [[o[1], o[2], o[3], n[3], n[2], n[1]], 0.68]] as [V2[], number][]) { solid(q, 0, t, C.white, true); if (t < 0.6) K.addPolygon(q, t, 'concrete', 'planter'); }
    K.addPolygon([o[1], o[2], n[2], n[1]], 0.68, 'concrete', 'planter'); K.addPolygon([o[2], [-34.4, 16.05], [-34.5, 13.9], o[3], n[3], n[2]], 0.9, 'concrete', 'parapet'); /* side leg, post and wash trough are one obstacle: walkers got wedged between them */ }

  // ---------------------------------------------------------------- roof: four slopes from the eaves up to the lantern
  const Q = hallPoly(-0.5, -0.55, W, D + 0.4), yt = E + 0.05, L = [[lu0, lv0], [lu1, lv0], [lu1, lv1], [lu0, lv1]] as V2[], O = [[-0.5, -0.55], [W, -0.55], [W, D + 0.4], [-0.5, D + 0.4]] as V2[];
  const sheet = kit.buf('metal', Q[0][0], Q[0][1]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, o0 = O[i], o1 = O[j], l0 = L[i], l1 = L[j], f = [p3(o0[0], o0[1], yt), p3(o1[0], o1[1], yt), p3(l1[0], l1[1], ly + 0.1), p3(l0[0], l0[1], ly + 0.1)];
    quad3(sheet, f, [0, 1, 0], C.sheet); quad3(sheet, f.map(([x, y, z]) => [x, y - 0.05, z] as P3), [0, -1, 0], C.under);
    const at = (s: number, t: number, dy: number): P3 => { const a = [o0[0] + (o1[0] - o0[0]) * s, o0[1] + (o1[1] - o0[1]) * s], b = [l0[0] + (l1[0] - l0[0]) * s, l0[1] + (l1[1] - l0[1]) * s]; return p3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, yt + (ly + 0.1 - yt) * t + dy); };
    for (const t of [0.05, 0.27, 0.5, 0.73, 0.96]) sheet.beam(at(0, t, -0.1), at(1, t, -0.1), 0.06, 0.09, C.purlin); // purlins
    sheet.beam(at(0, 0, -0.17), at(0, 1, -0.17), 0.1, 0.13, C.purlin); for (const s of [0.34, 0.67]) sheet.beam(at(s, 0, -0.17), at(s, 1, -0.17), 0.08, 0.12, C.purlin); // hips and rafters
    const n = Math.round(Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) / 1.0); for (let k = 1; k < n; k++) sheet.beam(at(k / n, 0, 0.012), at(k / n, 1, 0.012), 0.05, 0.03, C.sheet.clone().multiplyScalar(0.9)); // seams on top
    if (i !== 1) { const a = P(...o0), b = P(...o1); kit.segBox('paint', a, b, E - 0.2, E + 0.08, 0.05, C.top); kit.segBox('metal', a, b, E - 0.22, E - 0.19, 0.16, C.grey, 0.08); }
  }
  // lantern: four grey posts, cream louvres all round, a small hipped sheet roof
  for (const [u, v] of L) round(u, v, 0, ly + 0.05, 0.075, C.grey);
  for (let i = 0; i < 4; i++) {
    const a = P(...L[i]), b = P(...L[(i + 1) % 4]), len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = kit.buf('paint', a[0], a[1]), nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len, n = Math.round(len / 1.1);
    for (let k = 0; k < 12; k++) { const y = ly + 0.06 + k * 0.137; quad3(g, [[a[0] + nx * 0.05, y, a[1] + nz * 0.05], [b[0] + nx * 0.05, y, b[1] + nz * 0.05], [b[0] - nx * 0.04, y + 0.125, b[1] - nz * 0.04], [a[0] - nx * 0.04, y + 0.125, a[1] - nz * 0.04]], [nx, 0.9, nz], C.slat); quad3(g, [[a[0] + nx * 0.05, y - 0.008, a[1] + nz * 0.05], [b[0] + nx * 0.05, y - 0.008, b[1] + nz * 0.05], [b[0] - nx * 0.04, y + 0.117, b[1] - nz * 0.04], [a[0] - nx * 0.04, y + 0.117, a[1] - nz * 0.04]], [-nx, -0.9, -nz], C.slat); }
    for (let k = 0; k <= n; k++) { const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; g.box(x, (ly + le) / 2, z, 0.06, le - ly, 0.06, rot, C.slat); }
    kit.segBox('paint', a, b, ly - 0.06, ly + 0.06, 0.12, C.purlin); kit.segBox('paint', a, b, le - 0.03, le + 0.05, 0.1, C.slat);
  }
  { const o = 0.6, R = [[lu0 - o, lv0 - o], [lu1 + o, lv0 - o], [lu1 + o, lv1 + o], [lu0 - o, lv1 + o]] as V2[], um = (lu0 + lu1) / 2, vm = (lv0 + lv1) / 2, top = le + 1.35, g = kit.buf('metal', P(um, vm)[0], P(um, vm)[1]);
    for (let i = 0; i < 4; i++) { const a = R[i], b = R[(i + 1) % 4], A = p3(a[0], a[1], le), B = p3(b[0], b[1], le), T = p3(um, vm, top), nn = new THREE.Vector3((A[0] + B[0]) / 2 - T[0], 3.2, (A[2] + B[2]) / 2 - T[2]).normalize();
      for (const s of [1, -1]) { const d = s > 0 ? 0 : -0.04, c = s > 0 ? C.lantern : C.slat, id = [A, B, T].map((p) => g.vert(p[0], p[1] + d, p[2], nn.x * s, nn.y * s, nn.z * s, p[0], p[2], c)), up = (B[2] - A[2]) * (T[0] - A[0]) - (B[0] - A[0]) * (T[2] - A[2]) > 0; if (up === (s > 0)) g.tri(id[0], id[1], id[2]); else g.tri(id[0], id[2], id[1]); }
      for (let k = 1; k < 9; k++) { const t = k / 9, m = 1 - Math.abs(2 * t - 1), q: P3 = [A[0] + (B[0] - A[0]) * t, le + 0.02, A[2] + (B[2] - A[2]) * t], r: P3 = [q[0] + (T[0] - (A[0] + B[0]) / 2) * m, le + 0.02 + (top - le) * m, q[2] + (T[2] - (A[2] + B[2]) / 2) * m]; g.beam(q, r, 0.09, 0.05, C.lantern.clone().multiplyScalar(0.88)); }
      kit.segBox('metal', [A[0], A[2]], [B[0], B[2]], le - 0.07, le + 0.02, 0.05, C.slat); } }

  // ---------------------------------------------------------------- porch over the notch court: brown hipped sheet rising towards Tech Park
  { const x0 = -35.7, x1 = -30.05, z0 = 4.55, z1 = 15.85, y0 = E + 0.13, s = 0.27, g = kit.buf('metal', x0, z1), yr = y0 + (x1 - x0) * s, zh = z1 - (x1 - x0), yv = (x: number, z: number) => y0 + s * Math.min(x - x0, z1 - z);
    const faces: P3[][] = [[[x0, y0, z1], [x0, y0, z0], [x1, yr, z0], [x1, yr, zh]], [[x0, y0, z1], [x1, y0, z1], [x1, yr, zh], [x1, yr, zh]]];
    faces.forEach((f, i) => { quad3(g, f, i ? [0, 1, 0.23] : [-0.23, 1, 0], C.porch); quad3(g, f.map(([x, y, z]) => [x, y - 0.05, z] as P3), i ? [0, -1, -0.23] : [0.23, -1, 0], C.porchIn); });
    for (let z = z0 + 0.4; z < z1 - 0.3; z += 0.55) { const xe = Math.min(x1, x0 + (z1 - z)); g.beam([x0, y0 + 0.02, z], [xe, yv(xe, z) + 0.02, z], 0.08, 0.05, C.porch.clone().multiplyScalar(0.86)); }
    for (let x = x0 + 0.4; x < x1; x += 0.55) g.beam([x, y0 + 0.02, z1], [x, yv(x, z1 - (x - x0)) + 0.02, z1 - (x - x0)], 0.08, 0.05, C.porch.clone().multiplyScalar(0.86));
    g.beam([x0, y0 - 0.13, z1], [x1, yr - 0.13, zh], 0.1, 0.14, C.purlin); for (const t of [0.25, 0.5, 0.75]) { const x = x0 + (x1 - x0) * t, z = z1 - (x - x0), y = yv(x, z) - 0.1; g.beam([x, y, z0], [x, y, z], 0.06, 0.09, C.grey); g.beam([x, y, z], [x1, y, z], 0.06, 0.09, C.grey); }
    kit.segBox('paint', [x0, z1], [x1, z1], y0 - 0.2, y0 + 0.06, 0.05, C.top); kit.segBox('paint', [x0, z0], [x0, z1], y0 - 0.2, y0 + 0.06, 0.05, C.top);
    for (const [x, z, y] of [[-34.95, 15.3, 0.68], [-33.25, 13.13, 0], [-35.75, 13.15, 0.68], [-35.75, 8.4, 0]] as [number, number, number][]) { kit.buf('paint', x, z).cylinder(x, y, z, 0.075, yv(Math.max(x, x0), z) - 0.12 - y, 12, C.post); K.addCircle(x, z, 0.1, 3.4 - y, 'metal', 'post', y); }
    for (const [x, z] of [[-35.5, 12.98]] as V2[]) { kit.buf('paint', x, z).cylinder(x, 0.68, z, 0.055, 2.75, 10, C.pipe); }
    // low white walls that keep the court apart from the lane and from the path's foot
    for (const [a, b] of [[[-35.3, 13.13], [-32.55, 13.5]], [[-32.55, 13.5], [-32.5, 8.6]]] as [V2, V2][]) { kit.segBox('white', a, b, 0, 0.8, 0.2, C.white, 0, 0.1, 0.5); K.addSegment(a, b, 0.22, 0.8, 'concrete', 'planter'); }
  }

  // ---------------------------------------------------------------- tables: four rows, a clear way along the east side
  const set = kit.instSet('hallSeats', () => ({ geo: seatUnit(), mat: kit.material('metal') }));
  const askew: Record<string, [number, number, number]> = { '1.3': [0.35, 0.1, 0.22], '2.5': [-0.2, 0.25, -0.35], '3.1': [0.5, -0.2, 0.5], '0.6': [0.1, 0.2, 0.12] };
  [2.75, 5.55, 10.6, 13.3].forEach((u, r) => { for (let k = 0; k < 8; k++) {
    const v = (r > 1 ? 4.7 : 2.5) + k * (r > 1 ? 2.3 : 2.5); if ((r === 3 && k === 6) || (r === 1 && k === 0)) continue; // two are gone
    const [du, dv, a] = askew[`${r}.${k}`] ?? [0, 0, 0], p = P(u + du, v + dv); kit.addInst(set, new THREE.Vector3(p[0], 0.078, p[1]), rot + a, 1);
    const c = Math.cos(rot + a), s = Math.sin(rot + a), q = ([[-0.95, -0.95], [0.95, -0.95], [0.95, 0.95], [-0.95, 0.95]] as V2[]).map(([x, z]) => [p[0] + x * c + z * s, p[1] - x * s + z * c] as V2); K.addPolygon(q, 0.78, 'metal', 'prop');
  } });

  // ---------------------------------------------------------------- lamps, drum, wash trough, lane details
  for (const [u, v] of [[4.2, 5], [4.2, 12], [4.2, 19], [11.4, 3.2], [11.4, 18.8], [17.6, 5], [17.6, 12], [17.6, 19]] as V2[]) { box('metal', u, v, 3.36, 3.42, 1.24, 0.09, C.top); box('emissive', u, v, 3.33, 3.36, 1.18, 0.045, col('#f4f6ff')); const p = P(u, v); kit.buf('metal', p[0], p[1]).cylinder(p[0], 3.42, p[1], 0.01, 0.35, 4, C.black); }
  for (const [u, v] of [[4.2, 8], [12, 4.5], [13.5, 17.5]] as V2[]) kit.lampPoints.push(new THREE.Vector3(P(u, v)[0], 3.2, P(u, v)[1]));
  kit.lampPoints.push(new THREE.Vector3(-33.2, 3.3, 9.5)); kit.box('emissive', -33.2, 3.55, 9.5, 1.18, 0.03, 0.05, 0, col('#f4f6ff')); kit.box('metal', -33.2, 3.6, 9.5, 1.24, 0.06, 0.09, 0, C.top); for (const x of [-33.65, -32.75]) kit.box('metal', x, 3.95, 9.5, 0.012, 0.7, 0.012, 0, C.top); // on two wires from the sheets
  { const x = -45.44, z = 16.96, g = kit.buf('paint', x, z); g.cylinder(x, 0.05, z, 0.215, 0.6, 14, C.drum, false); for (const y of [0.24, 0.45, 0.63]) g.cylinder(x, y, z, 0.228, 0.03, 14, C.drum, false); kit.buf('dark', x, z).cylinder(x, 0.5, z, 0.2, 0.02, 14, C.black); K.addCircle(x, z, 0.24, 0.66, 'metal', 'prop'); }
  { const a: V2 = [-34.62, 16.0], b: V2 = [-34.72, 13.95], g = kit.buf('metal', a[0], a[1]), r = 0.17, bk = C.black; // black wash trough on four legs
    kit.segBox('metal', a, b, 0.74, 0.77, 0.36, bk); for (const o of [-r, r]) kit.segBox('metal', a, b, 0.77, 0.9, 0.025, bk, o); for (const p of [a, b]) kit.box('metal', p[0], 0.82, p[1], 0.36, 0.16, 0.025, 0.05, bk);
    for (const p of [a, b]) for (const o of [-r, r]) { g.box(p[0] + o, 0.38, p[1], 0.04, 0.76, 0.04, 0, bk); g.box(p[0] + o, 0.02, p[1], 0.07, 0.03, 0.07, 0, bk); } g.beam([a[0] + r, 0.16, a[1]], [b[0] + r, 0.16, b[1]], 0.03, 0.03, bk); g.beam([a[0] - r, 0.16, a[1]], [b[0] - r, 0.16, b[1]], 0.03, 0.03, bk); K.addSegment(a, b, 0.4, 0.9, 'metal', 'wall'); }
  const dk = kit.buf('concrete', -48, 20); // broken manhole rings and a patched trench in the lane
  for (const [x, z, r] of [[-45.9, 20.5, 0.34], [-48.9, 20.7, 0.28], [-52.4, 20.9, 0.25]]) { const ring = (k: number, y: number, c: THREE.Color) => dk.flatPoly(Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2, q = r * k * (0.86 + 0.2 * Math.abs(Math.sin(i * 2.3 + x))); return [x + Math.cos(a) * q * 1.25, z + Math.sin(a) * q] as V2; }), y, c, 0.5); ring(0.86, 0.077, col('#5a544b')); ring(0.62, 0.08, col('#15120f')); }
  dk.flatPoly([[-47.3, 18.92], [-51.2, 19.24], [-56.4, 19.4], [-56.4, 19.62], [-51.2, 19.46], [-47.2, 19.12]], 0.077, col('#4d4942'), 0.5);
}
