import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { chainLink } from '../backGate';
import { rng } from '../geom';
import { col, SignAtlas, type WorldKit } from '../kit';
import { BACK_GATE, ORR, orrPoint, type V2 } from '../layout';
import { terrainY } from '../terrain';
import { nearPoles } from './wires';
import { LANE, LANE_BAGS, POCKET_T, RING_BAGS } from './plan';

const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif', EN = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
type UV = [number, number, number, number];

/** Boards of the neighbourhood: own small atlas; quads wait until it is packed. */
export class CitySigns {
  atlas = new SignAtlas(1024, 1536);
  private quads: { uv: UV; p: [number, number, number]; r: V2; w: number; h: number; lean: number }[] = [];
  /** A plate of text lines: [text, height of its centre 0…1, size 0…1, font]. */
  plate(w: number, h: number, bg: string, fg: string, lines: [string, number, number, ('kn' | 'en')?][], wear = 0.12): UV {
    return this.atlas.add(w, h, (g, W, H) => {
      if (bg !== 'none') { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [s, y, k, f] of lines) { let z = Math.round(H * k); do g.font = `700 ${z}px ${f === 'kn' ? KN : EN}`; while (g.measureText(s).width > W * 0.93 && --z > 8); g.fillText(s, W / 2, H * y); }
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#4a3a28'; g.globalAlpha = wear;
      for (let i = 0; i < 30; i++) g.fillRect((i * 97) % W, 0, 1 + (i % 4), H * (0.3 + ((i * 37) % 60) / 100));
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    });
  }
  /** Centre, facing (nx, nz), at its final height. */
  put(uv: UV, x: number, y: number, z: number, w: number, h: number, nx: number, nz: number): void { this.quads.push({ uv, p: [x, y, z], r: [nx, nz], w, h, lean: 0 }); }
  finish(group: THREE.Group): void {
    this.atlas.pack();
    const b = new GeoBuffer();
    for (const { uv: q, p, r: [nx, nz], w, h } of this.quads) {
      const id = ([[-1, -1, 0, 1], [1, -1, 2, 1], [1, 1, 2, 3], [-1, 1, 0, 3]] as const).map(([a, c, u, v]) => b.vert(p[0] + nz * a * w * 0.5, p[1] + c * h * 0.5, p[2] - nx * a * w * 0.5, nx, 0, nz, q[u], q[v]));
      b.quad(id[0], id[1], id[2], id[3]);
    }
    const tex = new THREE.CanvasTexture(this.atlas.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const m = new THREE.Mesh(b.toGeometry(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = 'signs:city'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m);
  }
}

/** Nothing gets over it, nobody stands on it: tag 'wall' (Collision.ts). */
const shut = (kit: WorldKit, a: V2, b: V2, th = 0.5, h = 3.8): void => { kit.collision.addSegment(a, b, th, h, 'metal', 'wall'); };
const lerp = (a: V2, b: V2, f: number): V2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

/** Corrugated sheets on poles, as every building site and road work in the city has them. The good side faces left of a → b. */
export function sheets(kit: WorldKit, a: V2, b: V2, h: number, colours: string[], seed = 1, collide = true): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 0.92)), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, r = rng(seed * 77 + 3), B = kit.buf('metal', a[0], a[1]), W = kit.buf('wood', a[0], a[1]), pole = col('#7a6248');
  const at = (s: number, o: number): V2 => [a[0] + ux * s + uz * o, a[1] + uz * s - ux * o];
  for (let k = 0; k < n; k++) {
    const s0 = (len * k) / n - 0.03, s1 = (len * (k + 1)) / n + 0.03, top = h + (r() - 0.5) * 0.16, lift = 0.03 + r() * 0.07, o = 0.02 * (k % 2), c = col(colours[Math.floor(r() * colours.length)]).multiplyScalar(0.82 + r() * 0.26), m = 12, tilt = (r() - 0.5) * 0.05;
    for (let j = 0; j < m; j++) for (const side of [1, -1]) {
      const p = at(s0 + ((s1 - s0) * j) / m, o + (j % 2 ? 0.035 : 0)), q = at(s0 + ((s1 - s0) * (j + 1)) / m, o + (j % 2 ? 0 : 0.035)), slope = (j % 2 ? 1 : -1) * 0.45, nx = (uz + ux * -slope) * side, nz = (-ux + uz * -slope) * side, rust = c.clone().lerp(col('#6a3a22'), r() < 0.2 ? 0.45 * r() : 0.04);
      const i0 = B.vert(p[0], lift + tilt * j * 0.1, p[1], nx, 0, nz, 0, 0, rust), i1 = B.vert(q[0], lift + tilt * j * 0.1, q[1], nx, 0, nz, 0.08, 0, rust), i2 = B.vert(q[0], top, q[1], nx, 0, nz, 0.08, h, c), i3 = B.vert(p[0], top, p[1], nx, 0, nz, 0, h, c);
      if (side > 0) B.quad(i0, i3, i2, i1); else B.quad(i0, i1, i2, i3);
    }
    if (k % 2 === 0 || k === n - 1) { const p = at(k === n - 1 ? len : s0, -0.09); W.cylinder(p[0], 0, p[1], 0.045, h + 0.25 + r() * 0.3, 6, pole); const q = at(s0, -1.1); if (k % 4 === 0) W.beam([q[0], 0, q[1]], [p[0], h * 0.75, p[1]], 0.07, 0.07, pole); }
  }
  for (const y of [0.5, h - 0.4]) { const p = at(0, -0.06), q = at(len, -0.06); W.beam([p[0], y, p[1]], [q[0], y, q[1]], 0.07, 0.07, pole); }
  if (collide) shut(kit, a, b);
}

/** Coil of razor wire lying on a wall or a row of bags. */
function razor(kit: WorldKit, a: V2, b: V2, y: number, rad = 0.3): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, B = kit.buf('metal', a[0], a[1]), c = col('#a9adb0'), N = Math.round(len / 0.24) * 9;
  const P = (i: number): [number, number, number] => { const t = (i / 9) * Math.PI * 2, s = (len * i) / N, k = rad * (1 + 0.12 * Math.sin(i * 0.37)); return [a[0] + ux * s - uz * Math.cos(t) * k, y + rad * 0.92 + Math.sin(t) * k, a[1] + uz * s + ux * Math.cos(t) * k]; };
  for (let i = 0; i < N; i++) B.beam(P(i), P(i + 1), 0.022, 0.012, c);
}

/** Container lorry, tail board first: (x, z) is its middle, yaw as for the props (0 drives to +z). */
export function lorry(kit: WorldKit, S: CitySigns, tail: UV, x: number, z: number, yaw: number, cab: string, box: string): void {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (u: number, v: number): V2 => [x + cs * u + sn * v, z - sn * u + cs * v];
  const b = (k: 'metal' | 'paint' | 'dark' | 'glass', u: number, y: number, v: number, su: number, sy: number, sv: number, c: THREE.Color) => { const [X, Z] = at(u, v); kit.box(k, X, y, Z, su, sy, sv, yaw, c, 0.5); };
  const C = col(box), dark = col('#1d1f21'), K = col(cab), L = 8.4, v0 = -5.3;
  b('metal', 0, 2.62, v0 + L / 2, 2.44, 2.6, L, C); // container with pressed ribs
  for (let k = 0; k < 28; k++) for (const s of [-1, 1]) b('metal', s * 1.235, 2.62, v0 + 0.2 + ((L - 0.4) * k) / 27, 0.05, 2.36, 0.13, C.clone().multiplyScalar(0.93 + 0.07 * (k % 2)));
  for (const s of [-1, 1]) { b('metal', s * 0.61, 2.62, v0 - 0.02, 1.16, 2.44, 0.05, C.clone().multiplyScalar(0.94)); for (const e of [0.25, 0.85]) b('metal', s * e, 2.62, v0 - 0.07, 0.04, 2.4, 0.04, col('#b9bcbd')); b('dark', s * 0.45, 1.05, v0 + 4.6, 0.12, 0.3, 11.2, dark); }
  b('paint', 0, 1.12, v0 - 0.08, 2.44, 0.34, 0.1, K); b('dark', 0, 0.62, v0 + 0.1, 2.3, 0.14, 0.12, dark);
  { const p = at(0, v0 - 0.14); S.put(tail, p[0], terrainY(p[0], p[1]) + 1.12, p[1], 2.3, 0.32, -sn, -cs); }
  // cab
  const cv = v0 + L + 1.25;
  b('paint', 0, 1.45, cv, 2.4, 1.5, 2.0, K); b('paint', 0, 2.72, cv - 0.1, 2.34, 1.1, 1.75, K); b('glass', 0, 2.62, cv + 0.8, 2.1, 0.75, 0.06, col('#1f2a30')); for (const s of [-1, 1]) { b('glass', s * 1.18, 2.6, cv, 0.04, 0.65, 1.0, col('#1f2a30')); b('paint', s * 0.8, 1.15, cv + 1.02, 0.34, 0.24, 0.05, col('#e8e6da')); }
  b('dark', 0, 1.35, cv + 1.02, 1.0, 0.5, 0.05, dark); b('dark', 0, 0.75, cv + 1.08, 2.4, 0.3, 0.14, dark); b('paint', 0, 3.4, cv + 0.5, 2.2, 0.28, 0.5, col('#e9c23a'));
  for (const [v, w] of [[v0 + 1.3, 0.5], [v0 + 2.5, 0.5], [cv - 0.1, 0.28]]) for (const s of [-1, 1]) {
    const B = kit.buf('dark', x, z), [px, pz] = at(s * (1.2 - w / 2), v), R = 0.5, ax: V2 = [cs * s, -sn * s];
    for (let k = 0; k < 14; k++) {
      const t = (k / 14) * Math.PI * 2, e = ((k + 1) / 14) * Math.PI * 2, q = (f: number, o: number, m = R): [number, number, number] => [px + sn * Math.cos(f) * m + ax[0] * o, R + Math.sin(f) * m, pz + cs * Math.cos(f) * m + ax[1] * o];
      const n = [sn * Math.cos(t), Math.sin(t), cs * Math.cos(t)], rim = col('#8a8d8f'), add = (P: [number, number, number][], N: number[], c: THREE.Color) => { const i = P.map((v3) => B.vert(v3[0], v3[1], v3[2], N[0], N[1], N[2], 0, 0, c)); B.quad(i[0], i[1], i[2], i[3]); B.quad(i[0], i[3], i[2], i[1]); };
      add([q(t, -w / 2), q(e, -w / 2), q(e, w / 2), q(t, w / 2)], n, dark); add([q(t, w / 2), q(e, w / 2), q(e, w / 2, 0.29), q(t, w / 2, 0.29)], [ax[0], 0, ax[1]], dark); add([q(t, w / 2 - 0.05, 0.29), q(e, w / 2 - 0.05, 0.29), q(e, w / 2 - 0.12, 0.02), q(t, w / 2 - 0.12, 0.02)], [ax[0], 0, ax[1]], rim);
    }
  }
  kit.collision.addPolygon([at(-1.25, v0 - 0.1), at(1.25, v0 - 0.1), at(1.25, cv + 1.1), at(-1.25, cv + 1.1)], 4.2, 'metal', 'wall');
}

/**
 * The street in front of the main gate and the lane at the back gate end at things people put there or left there; the
 * city goes on behind them. Everything here is solid at every quality level, whatever props load.
 */
export function buildPocket(kit: WorldKit, S: CitySigns): THREE.Object3D[] {
  const W = POCKET_T.west, E = POCKET_T.east, N = POCKET_T.north, P = (t: number, o: number): V2 => orrPoint(t, o), dirYaw = Math.atan2(ORR.dir[0], ORR.dir[1]), out: THREE.Object3D[] = [];
  const conc = col('#a8a398'), blue = ['#2f62a8', '#3a6cb0', '#2a5a9c'], green = ['#2f6f4c', '#3b7a55', '#5d8f6a'], tin = ['#8d979c', '#7d888e', '#a19a8c', '#6f8296'];
  const horn = S.plate(480, 68, '#1f3f8a', '#ffd83a', [['HORN OK PLEASE', 0.54, 0.82]]), closed = S.plate(330, 150, '#f3c41c', '#1a1a1a', [['ರಸ್ತೆ ಬಂದ್', 0.32, 0.42, 'kn'], ['ROAD CLOSED', 0.74, 0.36]]);
  const metro = S.plate(500, 110, '#f2f3f1', '#1f4f9c', [['ಮೆಟ್ರೋ ಕಾಮಗಾರಿ · ನಿಧಾನವಾಗಿ ಚಲಿಸಿ', 0.3, 0.38, 'kn'], ['METRO WORK IN PROGRESS · GO SLOW', 0.74, 0.3]]), bills = S.plate(460, 90, 'none', '#26323a', [['ಭಿತ್ತಿಪತ್ರ ಅಂಟಿಸಬಾರದು', 0.3, 0.42, 'kn'], ['STICK NO BILLS', 0.76, 0.38]]);
  const pipes = S.plate(500, 150, '#e8c22c', '#b0181c', [['ಹೊಂಗೆ ಪೈಪ್ಸ್', 0.32, 0.5, 'kn'], ['HONGE PIPES · STRONG FOR LIFE', 0.78, 0.26]], 0.3), classes = S.plate(500, 150, '#dfe6ea', '#123a8c', [['KOGILE TUTORIALS', 0.32, 0.42], ['8th STD TO DEGREE · MATHS · SCIENCE · KANNADA', 0.74, 0.2]], 0.3);
  const board = (uv: UV, a: V2, b: V2, f: number, y: number, w: number, h: number, o = 0.08) => { const p = lerp(a, b, f), l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; S.put(uv, p[0] + nx * o, terrainY(p[0], p[1]) + y, p[1] + nz * o, w, h, nx, nz); };

  // ---------------------------------------------------------------- Ring Road, far side: plinth and netting along the far kerb
  {
    const a = P(W - 14, N), b = P(E + 26, N), n = 10;
    for (let k = 0; k < n; k++) { const p = lerp(a, b, k / n), q = lerp(a, b, (k + 1) / n); kit.segBox('concrete', p, q, 0, 0.5, 0.3, conc, 0, 0, 0.5); chainLink(kit, p, q, 0.5, 2.3, col('#2c5a44'), 3.2); }
    // yellow and black blocks painted on the plinth
    const m = Math.floor((E - W) / 1.6); for (let k = 0; k < m; k++) { const p = P(W + k * 1.6 + 0.4, N - 0.16); kit.box('paint', p[0], 0.27, p[1], 0.03, 0.34, 0.8, dirYaw, col(k % 2 ? '#d9a81f' : '#1c1d1e')); }
    shut(kit, P(W - 1, N), P(E + 1, N), 0.4);
  }
  // ---------------------------------------------------------------- west end: two city buses across the carriageways, bags on the service road
  shut(kit, P(W, -27.6), P(W, -13.2), 1.0); shut(kit, P(W, -13.4), P(W, N), 2.2);
  sheets(kit, P(W + 0.3, -17.9), P(W + 0.7, -13.4), 2.2, green, 3, false); sheets(kit, P(W + 0.6, -2.7), P(W + 0.4, 2.7), 2.1, blue, 4, false);
  board(closed, P(W + 0.7, -13.4), P(W + 0.3, -17.9), 0.5, 1.35, 1.5, 0.68, -0.1);
  // the compound wall can be climbed (layout.ts STEP_STACKS): a coil across its top ends that walk level with the bags
  { const a = P(W - 1.6, 0), c: V2 = [150 - 107.2, -158.8 + 180.2], l = Math.hypot(c[0], c[1]), s = ((a[0] - 107.2) * c[0] + (a[1] + 180.2) * c[1]) / l + 13, p: V2 = [107.2 + (c[0] / l) * s, -180.2 + (c[1] / l) * s], q: V2 = [p[0] - (c[0] / l) * 3, p[1] - (c[1] / l) * 3];
    razor(kit, q, p, 2.62, 0.42); razor(kit, q, p, 3.2, 0.36); kit.collision.addSegment(q, p, 1.1, 2.4, 'metal', 'wall', 2.4); }
  // ---------------------------------------------------------------- east end: lorry, metro hoarding, bags; two sheet leaves on the service road
  shut(kit, P(E, -18.1), P(E, -13), 1.0); shut(kit, P(E, -13.2), P(E, -2.4), 2.4);
  { const [x, z] = P(E + 0.3, -7.6); lorry(kit, S, horn, x, z, dirYaw + Math.PI / 2 - 0.05, '#c7641c', '#7c3a2a'); }
  sheets(kit, P(E - 0.4, 13.2), P(E - 0.4, -2.7), 2.5, blue, 7); for (const f of [0.2, 0.55, 0.85]) board(metro, P(E - 0.4, 13.2), P(E - 0.4, -2.7), f, 1.65, 2.6, 0.57, 0.1);
  shut(kit, P(E, -28.6), P(E, -17.9), 0.6);
  sheets(kit, P(E, -25.9), P(E, -28.5), 2.4, tin, 9, false);
  { // the leaves stand on their own so the last bus can drive out (they open for it; nobody is on foot by then)
    const leaves: [THREE.Group, number][] = [];
    for (const [o, s] of [[-25.8, 1], [-18.2, -1]] as const) {
      const [x, z] = P(E, o), g = new THREE.Group(), b = new GeoBuffer({ color: true }), f = new GeoBuffer({ color: true }); g.position.set(x, terrainY(x, z), z); g.rotation.y = dirYaw;
      const L = 3.78 * s, yel = col('#d6a81e'), red = col('#b3221e'), wh = col('#e9e6dc');
      for (let k = 0; k < 24; k++) { const c = col(tin[(k >> 3) % 2]).multiplyScalar(0.9 + 0.1 * (k % 2)); b.box((L * (k + 0.5)) / 24, 1.25, (k % 2) * 0.03, 3.78 / 24, 2.1, 0.03, 0, c); }
      for (const y of [0.22, 1.25, 2.28]) b.box(L / 2, y, 0.05, 3.78, 0.08, 0.08, 0, yel); for (const u of [0.04, 0.5, 0.96]) b.box(L * u, 1.25, 0.05, 0.08, 2.1, 0.08, 0, yel);
      for (let k = 0; k < 8; k++) f.box((L * (k + 0.5)) / 8, 0.95, -0.03, 3.78 / 8, 0.24, 0.015, 0, k % 2 ? red : wh);
      for (const [q, key] of [[b, 'metal'], [f, 'paint']] as const) { const m = new THREE.Mesh(q.toGeometry(), kit.material(key)); m.name = 'pocket:leaf'; m.castShadow = m.receiveShadow = true; g.add(m); }
      g.name = 'pocket:gate'; g.userData.noTerrain = true; leaves.push([g, s]); out.push(g);
    }
    let bus: { position: THREE.Vector3 } | null | undefined, open = 0, wait = 0;
    kit.updatables.push((dt) => {
      if (!bus) { if ((wait -= dt) > 0) return; wait = 2; let r: THREE.Object3D = leaves[0][0]; while (r.parent) r = r.parent; r.traverse((o) => { if (o.userData.heroBus) bus = o.userData.heroBus.object; }); if (!bus) return; }
      const p = leaves[0][0].position, want = Math.hypot(bus.position.x - p.x, bus.position.z - p.z) < 42 && bus.position.x > 205 ? 1 : 0;
      if (open === want) return;
      open = want ? Math.min(1, open + dt * 0.7) : 0;
      for (const [g, s] of leaves) g.rotation.y = dirYaw - s * 1.75 * open * open * (3 - 2 * open);
    });
  }
  // ---------------------------------------------------------------- south side: old compound wall in front of the lanes, their mouths shut with sheets
  {
    const L: V2[] = [[212.8, -119.4], P(149.2, -29.4), P(156.6, -28.5), P(177, -28.5), P(186.6, -28.5), P(E + 0.4, -28.5)], wall = col('#c9bf9f');
    for (const i of [0, 2, 4]) {
      const a = L[i], b = L[i + 1], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.2));
      kit.segBox('plaster', a, b, -0.4, 2.35, 0.2, i === 2 ? wall : col('#b9b3a4'), 0, 0.1, 0.5); kit.segBox('concrete', a, b, 2.35, 2.45, 0.34, conc, 0, 0.12, 0.5);
      for (let k = 0; k <= n; k++) { const p = lerp(a, b, k / n); kit.box('plaster', p[0], 1.05, p[1], 0.34, 2.9, 0.34, dirYaw, wall.clone().multiplyScalar(0.95), 0.5); }
      shut(kit, a, b, 0.4);
    }
    board(pipes, L[2], L[3], 0.28, 1.3, 4.6, 1.38, 0.115); board(classes, L[2], L[3], 0.68, 1.3, 4.6, 1.38, 0.115); board(bills, L[0], L[1], 0.5, 1.5, 2.6, 0.5, 0.115); board(bills, L[4], L[5], 0.5, 1.5, 2.6, 0.5, 0.115);
    sheets(kit, L[1], L[2], 2.3, tin, 11); sheets(kit, L[3], L[4], 2.35, green, 13); board(closed, L[3], L[4], 0.5, 1.5, 2.0, 0.9, 0.1);
  }
  // ---------------------------------------------------------------- back gate: lane north and south, side street, the ground's drive
  {
    const z0 = LANE.north, z1 = LANE.south, G = BACK_GATE;
    lorry(kit, S, horn, -190.6, z0 - 0.6, Math.PI / 2 + 0.1, '#1d5a8a', '#5a6a4c'); shut(kit, [-198.2, z0], [-182.6, z0], 1.6);
    sheets(kit, [-198, z0 + 0.9], [-196.2, z0 + 0.8], 2.2, tin, 17, false); sheets(kit, [-184.9, z0 + 1.0], [-182.4, z0 + 1.0], 2.2, tin, 18, false);
    // street mouth between the houses; the gap beside the portal
    sheets(kit, [-183.2, -127.4], [-183.2, -137.0], 2.3, green, 19); board(closed, [-183.2, -127.4], [-183.2, -137.0], 0.5, 1.5, 1.8, 0.82, 0.1);
    for (const [a, b] of [[[-183.2, -137.1], [-183.2, z0 + 1.2]]] as [V2, V2][]) { kit.segBox('plaster', a, b, 0, 2.1, 0.22, col('#b7b09c'), 0, 0.1, 0.5); kit.segBox('concrete', a, b, 2.1, 2.2, 0.34, conc, 0, 0.12, 0.5); shut(kit, a, b); } // empty plot
{ const a: V2 = [-183.5, G.zN - G.legN + 0.2], b: V2 = [-182.1, -115.0]; kit.segBox('plaster', a, b, 0, 2.4, 0.2, col('#cfc8b4'), 0, 0.1, 0.5); shut(kit, a, b, 0.5); shut(kit, [-183.2, -127.5], [-181.0, -127.7], 0.4); sheets(kit, [-181.2, -127.7], [-183.2, -127.5], 2.3, green, 20, false); }
    // south end
    shut(kit, [-198.2, z1 - 0.5], [-185.4, z1 + 0.3], 1.0); chainLink(kit, [-185.6, -88], [-184.2, -88], 0.05, 2.2, col('#23272a'), 1.4); shut(kit, [-185.7, -88], [-184.1, -88], 0.3); shut(kit, [-185.6, -88], [-185.6, z1], 0.4);
    // cricket ground: the drive ends at its slatted gate, netting on both sides
    const D = LANE.drive, steel = col('#1f2533');
    for (const z of [-109.35, -104.05]) { chainLink(kit, [-198.2, z], [D, z], 0.05, 3.4, col('#23272a'), 3); shut(kit, [-198.2, z], [D, z], 0.3); }
    for (let k = 0; k < 11; k++) kit.box('metal', D, 0.22 + k * 0.2, -106.7, 0.05, 0.13, 5.2, 0, steel); for (const z of [-109.2, -106.75, -106.6, -104.2]) kit.box('metal', D + 0.04, 1.25, z, 0.09, 2.5, 0.09, 0, steel);
    kit.box('metal', D + 0.08, 1.2, -106.68, 0.08, 0.16, 0.3, 0, col('#b08d3a')); shut(kit, [D, -109.4], [D, -104], 0.4);
  }
  for (const [x, z] of nearPoles()) { kit.buf('concrete', x, z).cylinder(x, 0, z, 0.13, 8.9, 8, conc); kit.collision.addCircle(x, z, 0.16, 8.9, 'concrete', 'lamp'); }
  for (const [a, b] of RING_BAGS) razor(kit, P(...a), P(...b), 1.86);
  for (const [a, b] of LANE_BAGS) razor(kit, a, b, 1.86);
  return out;
}
