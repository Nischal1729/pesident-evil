import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import type { WorldKit } from '../kit';
import { GJB_OPERA as O, GJB_SOUTH, operaAt, type V2 } from '../layout';
import { mainsPowered } from '../materials';
import { buildAudi } from './audi';
import { buildOperaFoyer } from './operaFoyer';
import { glowTexture, operaDecals, operaSlide, operaWall } from './operaArt';
import { buildOperaSigns } from './operaSigns';
import { dot, hash, line, OC, OPERA_FRAME as F, OperaKit, seal, shade, type P3 } from './operaKit';
import { SEAT_PITCH, seatField, type Seat } from './operaSeats';

/**
 * The PESU Opera House: the great hall in GJB's windowless south block, on the Quad's level, right behind the Quad's south
 * end. Source: the seat maker's film of the finished hall (_IPMKYPIIUA 0:26–3:02); its sizes come from a joint fit of six frames
 * (f157, f117, g164, g176, g172, g136; most residuals below 6 px), and agree with the block of skylights on the roof: 31.8 m
 * wide, 43 m long, 19.4 m high. Stalls in two parts with a cross aisle, two balconies whose bulging fronts run on as side boxes
 * towards the stage, four strips of coloured light on each side wall, the silver band round the stage.
 * Kept to the walk map: aisles 2 m, boxes 2.3 m clear, a lane behind the last row of every tier (so each aisle leads on).
 * Not in any picture, made up: the foyers and stairs (operaFoyer.ts), the control room behind its window, the wings.
 */
const W = O.half, WT = W + O.wall, CEIL = 19.4;
const AISLE: V2 = [6.2, 8.2];

/** Stalls: rows of both parts. */
export const STALLS = { front: { t: 2.5, n: 9, d: 0.95, rise: 0.0945 }, rear: { t: 13.25, n: 7, d: 0.95, rise: 0.16 }, back: 22.6 };
/** A balcony: front line [s, t, top of the front] from the middle to the side wall; its floor, soffit and depth of the front along t. */
export interface Tier { lv: number; path: P3[]; floor: V2[]; soffit: V2[]; depth: V2[]; rows: { t: number; n: number; side: number; d: number; rise: number }; lane: number; wall: number; arm: number }
export const TIERS: Tier[] = [
  {
    lv: O.level[1], rows: { t: 17.1, n: 5, side: 8, d: 0.97, rise: 0.39 }, lane: 24.0, wall: 22.6, arm: 10.2,
    path: [[0, 14.0, 6.88], [3.5, 13.97, 6.88], [7, 13.75, 6.9], [9.6, 13.2, 6.98], [11.3, 12.25, 7.2], [12.3, 11.0, 7.46], [12.6, 9.6, 7.45], [12.5, 8.1, 7.0], [12.3, 6.6, 6.35], [12.2, 5.2, 5.98], [12.15, 3.6, 5.86], [12.2, 2.0, 5.88], [12.45, 0.6, 5.9], [13.1, -0.55, 5.92], [14.2, -1.05, 5.92], [W, -1.1, 5.92]],
    floor: [[5.3, 4.95], [10.2, O.level[1]]], soffit: [[-1.1, 3.75], [5.3, 3.8], [10.2, 5.0], [14, 5.03], [22.6, 5.3]], depth: [[10, 0.68], [13.2, 1.05]],
  },
  {
    lv: O.level[2], rows: { t: 22.3, n: 6, side: 6, d: 0.97, rise: 0.46 }, lane: 30.2, wall: 30.2, arm: 15.0,
    path: [[0, 19.2, 13.55], [3.5, 19.17, 13.55], [7, 18.95, 13.57], [9.8, 18.45, 13.7], [11.8, 17.7, 13.95], [12.9, 16.7, 14.18], [13.15, 15.5, 14.05], [13.0, 14.2, 13.5], [12.75, 12.9, 12.75], [12.65, 11.5, 12.25], [12.7, 10.2, 12.1], [13.1, 9.0, 12.1], [14.1, 8.3, 12.1], [W, 8.2, 12.1]],
    floor: [[10.9, 11.1], [15.0, O.level[2]]], soffit: [[8.2, 10.0], [11, 10.05], [15.6, 11.5], [19.2, 11.65], [24, 12.2], [32, 12.25]], depth: [[15, 0.66], [18.4, 1.05]],
  },
];
export const stageTop = 1.0;
const STAGE = { front: 10.9, steps: [10.9, 14.7] as V2, open: 13.8, back: -13.5, frame: -2.35 };

/** Every seat of the house, row by row, and the blocks they stand in [s0, s1, t0, t1, floor]. */
function rows(): { seats: Seat[]; blocks: [number, number, number, number, number][]; letters: [number, number, number, number][] } {
  const seats: Seat[] = [], blocks: [number, number, number, number, number][] = [], letters: [number, number, number, number][] = [];
  const row = (a: number, b: number, t: number, d: number, h: number) => {
    const n = Math.floor((b - a + 0.02) / SEAT_PITCH); if (n < 1) return; const pad = (b - a - n * SEAT_PITCH) / 2;
    for (let i = 0; i < n; i++) seats.push({ s: a + pad + (i + 0.5) * SEAT_PITCH, t: t + 0.6, h }); blocks.push([a, b, t, t + d, h]);
  };
  const both = (a: number, b: number, t: number, d: number, h: number) => { row(a, b, t, d, h); row(-b, -a, t, d, h); };
  let letter = 0;
  const S = STALLS;
  for (let k = 0; k < S.front.n; k++) { const t = S.front.t + k * S.front.d, h = S.front.rise * (k + 1); row(-6.16, 6.16, t, S.front.d, h); both(8.25, 12.4 + k * 0.12, t, S.front.d, h); letters.push([letter++, t, h, 0]); }
  for (let k = 0; k < S.rear.n; k++) { const t = S.rear.t + k * S.rear.d, h = O.level[0] + S.rear.rise * (k + 1); row(-6.16, 6.16, t, S.rear.d, h); both(8.25, 13.6, t, S.rear.d, h); letters.push([letter++, t, h, 0]); }
  TIERS.forEach((b, i) => { for (let k = 0; k < b.rows.side; k++) { const t = b.rows.t + k * b.rows.d, h = b.lv + b.rows.rise * (k + 1); if (k < b.rows.n) { row(-6.16, 6.16, t, b.rows.d, h); letters.push([k, t, h, i + 1]); } both(8.25, W - 0.05, t, b.rows.d, h); } });
  return { seats, blocks, letters };
}

/** Smooth line through the points of a front, `m` pieces between two of them. */
function smooth(pts: P3[], m: number): P3[] {
  const out: P3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i ? pts[i - 1] : ([-pts[1][0], pts[1][1], pts[1][2]] as P3), b = pts[i], c = pts[i + 1], d = pts[i + 2] ?? pts[i + 1];
    for (let j = 0; j < m; j++) { const u = j / m, q = (k: 0 | 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); out.push([q(0), q(1), q(2)]); }
  }
  out.push(pts[pts.length - 1]); return out;
}
/** Front line of a tier, resampled: point, direction away from the seats, inner edge. */
export function frontOf(b: Tier): { s: number; t: number; top: number; o: V2; d: number; in: V2 }[] {
  const p = smooth(b.path, 3);
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, o: V2 = i && i < p.length - 1 ? [(c[1] - a[1]) / l, -(c[0] - a[0]) / l] : [0, -1], d = line(b.depth, q[1]);
    return { s: q[0], t: q[1], top: q[2], o, d, in: [Math.min(W, q[0] - o[0] * d), q[1] - o[1] * d] };
  });
}

/** the LED wall and the monitors that repeat it: a picture of their own, since the slides change (operaArt.ts operaWall) */
let screens = new GeoBuffer();
const FULL: [number, number, number, number] = [0.002, 0.002, 0.998, 0.998];

export function buildOpera(kit: WorldKit): void {
  screens = new GeoBuffer();
  const k = new OperaKit(kit), art = operaDecals(), decal = new GeoBuffer(), glow = new GeoBuffer(), exits = new GeoBuffer(), halo = new GeoBuffer({ color: true }), strips = new GeoBuffer(), dots = new GeoBuffer();
  shellCollision(k);
  const all = rows();

  // ================================================================ stalls
  {
    const S = STALLS, lvF = (i: number) => S.front.rise * i, lvR = (i: number) => O.level[0] + S.rear.rise * i;
    const step = (t0: number, t1: number, h: number, prev: number, stripe: boolean) => {
      k.solid(-W, W, t0, t1, 0, h, 'opera:tier'); k.bx('polished', -W, W, t0, t1, prev - 0.06, h, OC.granite); if (stripe) for (const [a, b] of [[-W, -AISLE[1]], [-AISLE[0], AISLE[0]], [AISLE[1], W]] as V2[]) k.bx('granite', a, b, t0 - 0.003, t1, prev - 0.02, h + 0.004, OC.tread);
      if (stripe) for (const [a, b] of [[-AISLE[1], -AISLE[0]], [AISLE[0], AISLE[1]]] as V2[]) k.bx('polished', a + 0.03, b - 0.03, t0 - 0.004, t0 + 0.34, h - 0.06, h + 0.005, OC.pale);
    };
    k.flat('polished', -W, W, -0.05, S.front.t, 0.006, OC.granite);
    for (let i = 0; i < S.front.n; i++) step(S.front.t + i * S.front.d, S.front.t + (i + 1) * S.front.d, lvF(i + 1), lvF(i), true);
    const c0 = S.front.t + S.front.n * S.front.d; step(c0, S.rear.t, O.level[0], lvF(S.front.n), false);
    for (let i = 0; i < S.rear.n; i++) step(S.rear.t + i * S.rear.d, i === S.rear.n - 1 ? S.back : S.rear.t + (i + 1) * S.rear.d, lvR(i + 1), lvR(i), true);
    for (const t of [c0 + 0.1, S.rear.t - 0.4]) k.bx('polished', -W + 0.1, W - 0.1, t, t + 0.3, O.level[0] - 0.03, O.level[0] + 0.005, OC.pale); // the cross aisle's pale border lines
    for (const e of [-7, 7]) for (let t = 3; t < 19; t += 1.9) { const h = t < c0 ? lvF(Math.floor((t - S.front.t) / S.front.d) + 1) : t < S.rear.t ? O.level[0] : lvR(Math.floor((t - S.rear.t) / S.rear.d) + 1); dot(dots, k, e + 0.9, t, h + 0.012, 0.05, true); } // floor lights
    k.run('wood', 's', S.back, S.back + 0.3, -WT, WT, 0, 5.5, OC.wallDk); panels(k, 's', S.back - 0.01, -1, -W, W, lvR(7), 5.34);
  }

  // ================================================================ the two balconies
  TIERS.forEach((b, i) => balcony(k, b, i, dots));
  controlRoom(k, art, decal, glow);

  // ================================================================ seats
  for (const [s0, s1, t0, t1, h] of all.blocks) k.solid(s0, s1, t0, t1, h - 0.02, h + 0.86, 'chair', 'wood');
  k.extras.push(seatField(all.seats));
  for (const [n, t, h] of all.letters) for (const e of [-1, 1]) for (const s of [6.19, 8.22]) k.pic(decal, art.rows[n], e * s, t + 0.62, h + 0.5, 0.1, 0.1, s < 7 ? e : -e, 0);

  // ================================================================ side walls with the strips of light, rear wall, ceiling
  const doors: [number, number, number][] = [[0, 5.6, 0], [5.6, 12.4, 1], [12.4, O.lid, 2]];
  for (const e of [1, -1]) for (const [h0, h1, i] of doors) {
    const [a, b] = O.door[i], sill = O.level[i], gap: [number, number, number, number][] = [[a, b, sill, sill + 2.4]], end = i === 2 ? O.north : i ? 31.9 : STALLS.back;
    k.run('wood', 't', e * W, e * WT, STAGE.frame, end, h0, h1, OC.wallDk, gap);
    panels(k, 't', e * (W - 0.01), -e, STAGE.frame, i === 2 ? 30.2 : i ? 25 : STALLS.back, Math.max(h0, 0), Math.min(h1, CEIL), gap);
    k.bx('wood', e * (W - 0.05), e * (WT + 0.03), a - 0.1, a, sill, sill + 2.5, OC.seam); k.bx('wood', e * (W - 0.05), e * (WT + 0.03), b, b + 0.1, sill, sill + 2.5, OC.seam); k.bx('wood', e * (W - 0.05), e * (WT + 0.03), a - 0.1, b + 0.1, sill + 2.4, sill + 2.5, OC.seam);
    k.pic(exits, art.exit, e * W, (a + b) / 2, sill + 2.72, 0.56, 0.235, -e, 0, 0.03);
  }
  const strip: [number, number][] = [[5.2, 17.3], [10.4, 18.15], [15.45, 18.25], [20.4, 19.35]];
  for (const e of [1, -1]) strip.forEach(([t, h1], i) => {
    const s = e * (W - 0.02), q = (u: number, h: number): P3 => k.p(s, t + u, h), put = (g: GeoBuffer, u: number, h0: number, ha: number, off: number, uv: [number, number, number, number], c?: THREE.Color) => {
      const P = [q(-u, h0), q(u, h0), q(u, ha), q(-u, ha)].map((p) => [p[0] + e * off, p[1], p[2]] as P3), U = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], id = P.map((p, j) => g.vert(p[0], p[1], p[2], e, 0, 0, U[j][0], U[j][1], c)); e > 0 ? g.quad(id[0], id[1], id[2], id[3]) : g.quad(id[3], id[2], id[1], id[0]);
    };
    const v0 = i * 0.27 + (e > 0 ? 0 : 0.5);
    put(strips, 0.24, 0.02, h1, 0.05, [0, v0, 1, v0 + h1 / 16]); put(halo, 1.5, 0.02, h1, 0.035, [0.004, 0, 0.496, 1], new THREE.Color(0.055, 0.045, 0.09));
    for (const u of [-0.28, 0.28]) k.bx('wood', e * (W - 0.05), e * W, t + u - 0.03, t + u + 0.03, 0, h1, OC.seam);
  });
  ceiling(k, dots);
  for (const e of [-1, 1]) { k.bx('wood', e * 5.2, e * 6.05, 24.1, 24.75, b2(24.4) - 1, CEIL - 0.1, OC.bulb); k.solid(e * 5.2, e * 6.05, 24.1, 24.75, b2(24.4) - 1, CEIL, 'column'); } // the two columns of the upper balcony
  k.run('wood', 's', 30.2, 30.5, -WT, WT, 12.2, O.lid, OC.wallDk); panels(k, 's', 30.19, -1, -W, W, 15.7, CEIL);
  for (const e of [-11, 0, 11]) { k.bx('dark', e - 1.1, e + 1.1, 30.1, 30.2, 17.6, 18.15, OC.slot); for (let q = -1; q <= 1; q += 0.25) k.bx('metal', e + q - 0.02, e + q + 0.02, 30.07, 30.1, 17.6, 18.15, OC.rail); } // return air grilles
  for (const e of [-1, 1]) { const t0 = 6.4; k.bx('dark', e * (W - 0.03), e * W, t0, t0 + 2.6, 3.28, 3.58, OC.slot); for (let q = 0; q < 2.6; q += 0.2) k.bx('metal', e * (W - 0.05), e * (W - 0.02), t0 + q, t0 + q + 0.05, 3.28, 3.58, OC.seam); }

  stage(k, art, decal, glow, halo, dots);

  // ================================================================ meshes of their own
  const add = (g: GeoBuffer, mat: THREE.Material, name: string, order = 0) => { if (!g.vertexCount) return; const m = new THREE.Mesh(g.toGeometry(), mat); m.name = name; m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = order; m.castShadow = false; m.receiveShadow = false; k.extras.push(m); };
  const off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  add(decal, new THREE.MeshStandardMaterial({ map: art.map, roughness: 0.7, ...off }), 'opera:decal');
  const lit = mainsPowered(new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(1.05, 1.05, 1.05), ...off })); add(glow, lit, 'opera:glow signs');
  const wall = operaWall(); add(screens, mainsPowered(new THREE.MeshBasicMaterial({ map: wall.map, color: new THREE.Color(1.05, 1.05, 1.05), ...off })), 'opera:screen signs'); kit.updatables.push(() => wall.show(operaSlide.n));
  add(exits, new THREE.MeshBasicMaterial({ map: art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), 'opera:exit signs'); // (on batteries)
  add(dots, mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.62, 1.5) })), 'opera:spot signs');
  const bar = stripTexture(), sm = mainsPowered(new THREE.MeshBasicMaterial({ map: bar, color: new THREE.Color(0.3, 0.38, 0.46) })); add(strips, sm, 'opera:strip signs'); kit.updatables.push((dt) => { bar.offset.y = (bar.offset.y + dt * 0.012) % 1; });
  add(halo, mainsPowered(new THREE.MeshBasicMaterial({ map: glowTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...off })), 'opera:halo signs', 2);

  // (no windows: only from inside the ring of foyers does one see into the hall)
  const lo = operaAt(O.side + 0.5, O.north + 0.3), hi = operaAt(-O.side - 0.5, -14);
  const group = k.build('opera:hall', [O.cx, 8], 1e4), near = group.levels[0].object, far = group.levels[1].object;
  group.update = (camera: THREE.Camera) => { const m = camera.matrixWorld.elements, v = m[12] > lo[0] && m[12] < hi[0] && m[14] > lo[1] && m[14] < hi[1] && m[13] > O.floor - 0.5 && m[13] < O.floor + 20; near.visible = v; far.visible = !v; seal(0, v); };
  buildOperaFoyer(kit, art); buildOperaSigns(kit); buildAudi(kit, art);
}
const b2 = (t: number): number => { const r = TIERS[1].rows; return TIERS[1].lv + r.rise * Math.min(r.n, Math.floor((t - r.t) / r.d) + 1); };

/** The strips' colours, one over the other: red, magenta, pale blue; they wander slowly along the walls. */
function stripTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 256);
  for (const [a, q] of [[0, '#ff0010'], [0.3, '#ff0010'], [0.36, '#d8107a'], [0.42, '#4f9cff'], [0.72, '#66b4ff'], [0.78, '#9a2ce0'], [0.84, '#ff0010'], [1, '#ff0010']] as [number, string][]) l.addColorStop(a, q);
  g.fillStyle = l; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Upright boards on a wall: `along` 't' = a side wall at s = p, 's' = a cross wall at t = p; `n` its front along the other axis. */
function panels(k: OperaKit, along: 's' | 't', p: number, n: number, a0: number, a1: number, h0: number, h1: number, gaps: [number, number, number, number][] = [], base: THREE.Color = OC.wall, w = 1.22): void {
  const cuts = new Set<number>([a0, a1]); for (let a = Math.ceil(a0 / w) * w; a < a1; a += w) cuts.add(a); for (const g of gaps) { cuts.add(g[0]); cuts.add(g[1]); }
  const X = [...cuts].filter((x) => x >= a0 && x <= a1).sort((a, b) => a - b), at = (a: number, h: number): P3 => (along === 't' ? [p, a, h] : [a, p, h]), front: P3 = along === 't' ? [n, 0, 0] : [0, n, 0];
  for (let i = 1; i < X.length; i++) {
    const a = X[i - 1], b = X[i], c = shade(base, 0.9 + 0.2 * hash(Math.round(((a + b) / 2) / w) + 3, p)), g = gaps.find((q) => (a + b) / 2 > q[0] && (a + b) / 2 < q[1]), put = (lo: number, hi: number) => { if (hi - lo > 0.02) k.face('wood', [at(a + 0.006, lo), at(b - 0.006, lo), at(b - 0.006, hi), at(a + 0.006, hi)], front, c); };
    if (g) { put(h0, g[2]); put(g[3], h1); } else put(h0, h1);
  }
}

/** A balcony: floor and steps, the bulging front with its rail, the side boxes, the underside. */
function balcony(k: OperaKit, b: Tier, idx: number, dots: GeoBuffer): void {
  const C = k.kit.collision, R = b.rows, L = frontOf(b), hf = (t: number) => line(b.floor, t), hs = (t: number) => line(b.soffit, t), tip = b.path[b.path.length - 1][1], [stepLo, hLo] = b.floor[0];
  // ---- walkway behind the front, boxes along the walls
  const inner = L.filter((p) => p.in[1] >= b.arm - 1e-6), cut = (e: number): V2[] => { // inner edge from the middle to where the box begins
    const out: V2[] = inner.map((p) => [e * p.in[0], p.in[1]]), q = L.find((p) => p.in[1] < b.arm), a = inner[inner.length - 1]; if (q) { const f = (a.in[1] - b.arm) / (a.in[1] - q.in[1]); out.push([e * (a.in[0] + (q.in[0] - a.in[0]) * f), b.arm]); } return out;
  };
  const deck: V2[] = [...cut(-1).slice(1).reverse(), ...cut(1), [W, b.arm], [W, R.t], [-W, R.t], [-W, b.arm]];
  C.addPolygon(F.poly(deck), b.lv - hs(R.t) - 0.1, 'concrete', 'opera:tier', O.floor + hs(R.t) + 0.1);
  k.fflat('polished', deck, O.floor + b.lv + 0.004, OC.graniteDk, 2);
  const inAt = (t: number): number => { for (let i = 1; i < L.length; i++) if (L[i].in[1] <= t) { const p = L[i - 1].in, q = L[i].in, f = (p[1] - t) / (p[1] - q[1] || 1); return p[0] + (q[0] - p[0]) * f; } return W; };
  const end = tip + line(b.depth, tip);
  for (const e of [-1, 1]) {
    const edge = (t0: number, t1: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / n; return [e * inAt(t), t]; });
    const slope: V2[] = [...edge(b.arm, stepLo, 6), [e * W, stepLo], [e * W, b.arm]], flat: V2[] = [...edge(stepLo, end + 0.02, 10), [e * W, end], [e * W, stepLo]];
    C.addRamp(F.poly(slope), operaAt(0, b.arm), operaAt(0, stepLo), O.floor + b.lv, O.floor + hLo, 'concrete', 'stair', 0.5);
    C.addPolygon(F.poly(flat), hLo - hs(stepLo) - 0.1, 'concrete', 'opera:tier', O.floor + hs(stepLo) + 0.1);
    k.fflat('polished', flat, O.floor + hLo + 0.004, OC.graniteDk, 2);
    const n = Math.round((b.lv - hLo) / 0.165), dt = (b.arm - stepLo) / n, dh = (b.lv - hLo) / n;
    for (let i = 0; i < n; i++) { const t1 = b.arm - i * dt, t0 = t1 - dt, h = b.lv - dh * (i + 1), s0 = Math.max(inAt(t0), inAt(t1)) - 0.25; k.bx('polished', e * s0, e * (W - 0.01), t0, t1, h - 0.3, h + (i === n - 1 ? 0.002 : 0), OC.graniteDk); k.bx('polished', e * (s0 + 0.28), e * (W - 0.02), t1, t1 + 0.07, h + dh - 0.05, h + dh + 0.006, OC.pale); }
  }
  // ---- rows
  const aisles: [number, number][] = [[-AISLE[1], -AISLE[0]], [AISLE[0], AISLE[1]]], top = b.lv + R.n * R.rise, tEnd = R.t + R.n * R.d;
  for (let i = 0; i < R.side; i++) {
    const t0 = R.t + i * R.d, t1 = t0 + R.d, h = b.lv + R.rise * (i + 1), lo = Math.max(hs(t0) + 0.05, h - 1.2), mid = i < R.n;
    for (const [a, c] of (mid ? [[-W, -AISLE[1]], [-AISLE[0], AISLE[0]], [AISLE[1], W]] : [[-W, -AISLE[1]], [AISLE[1], W]]) as V2[]) { k.solid(a, c, t0, t1, lo, h, 'opera:tier'); k.bx('granite', a, c, t0, t1, h - R.rise - 0.08, h, OC.tread); }
  }
  for (const [a, c] of aisles) {
    k.ramp(a, c, R.t, tEnd, b.lv, top, 0.6);
    for (let i = 0; i < R.n * 2; i++) { const t0 = R.t + (i * R.d) / 2, h = b.lv + ((i + 1) * R.rise) / 2; k.bx('polished', a, c, t0, t0 + R.d / 2 + 0.02, h - R.rise / 2 - 0.1, h, OC.granite); k.bx('polished', a + 0.03, c - 0.03, t0 - 0.005, t0 + 0.2, h - 0.06, h + 0.005, OC.pale); if (i % 3 === 1) dot(dots, k, c - 0.12, t0 + 0.3, h + 0.012, 0.03, true); }
  }
  // the lane behind the last row
  const laneS = idx ? W : AISLE[1]; k.solid(-laneS, laneS, tEnd, b.lane + 0.3, hs(tEnd) + 0.1, top, 'opera:tier'); k.bx('polished', -laneS, laneS, tEnd - 0.01, b.lane, top - 0.12, top + 0.002, OC.graniteDk);
  if (!idx) for (const e of [-1, 1]) { // stepped walls between lane and the side blocks' last rows, their back wall
    for (let i = R.n; i < R.side; i++) { const t0 = R.t + i * R.d; k.run('wood', 't', e * AISLE[1], e * (AISLE[1] + 0.05), t0, Math.min(t0 + R.d, b.lane), top, b.lv + R.rise * (i + 1) + 0.9, OC.wallDk, [], false); }
    k.run('wood', 's', 24.86, 25.1, e > 0 ? AISLE[1] : -WT, e > 0 ? WT : -AISLE[1], 5.5, 12.25, OC.wallDk); panels(k, 's', 24.85, -1, e > 0 ? AISLE[1] + 0.2 : -W, e > 0 ? W : -AISLE[1] - 0.2, top + 1, 12.2);
  }
  // ---- the front: a smooth bulge of tan plaster, its timber back, the rail on swan-neck brackets
  for (const e of [1, -1]) {
    const sec = (p: (typeof L)[number]): P3[] => {
      const B = hs(Math.max(tip, p.in[1])), hh = p.top - B, q = (u: number, v: number): P3 => [e * Math.min(W, p.s - p.o[0] * p.d * u), p.t - p.o[1] * p.d * u, p.top - hh * v];
      return [q(1, 0.035), q(0.94, 0.004), q(0.72, 0.012), q(0.46, 0.05), q(0.24, 0.125), q(0.08, 0.25), q(0, 0.43), q(0.03, 0.6), q(0.14, 0.77), q(0.36, 0.91), q(0.66, 0.98), q(1, 1), q(1.3, 1)];
    };
    k.loft('paint', L.map(sec), e < 0, (i, j) => shade(OC.bulb, 0.95 + 0.07 * hash(Math.floor(i / 2), 3) - (j > 8 ? 0.4 : 0)));
    for (let i = 1; i < L.length; i++) {
      const p = L[i - 1], q = L[i], a: V2 = [e * p.in[0], p.in[1]], c: V2 = [e * q.in[0], q.in[1]], fa = hf(p.in[1]), fc = hf(q.in[1]), len = Math.hypot(a[0] - c[0], a[1] - c[1]); if (len < 0.02) continue;
      const nn: P3 = [-e * p.o[0], -p.o[1], 0]; k.face('wood', [[a[0], a[1], fa - 0.1], [c[0], c[1], fc - 0.1], [c[0], c[1], q.top - 0.05], [a[0], a[1], p.top - 0.05]], nn, shade(OC.rim, 0.92 + 0.16 * hash(i, 9)));
      const top1 = Math.max(p.top, q.top) + 0.42, lo = Math.min(fa, fc); C.addSegment(operaAt(...a), operaAt(...c), 0.16, top1 - lo + 0.1, 'wood', 'rail', O.floor + lo - 0.1);
      { const u = 0.5, x0: V2 = [e * (p.s - p.o[0] * p.d * u), p.t - p.o[1] * p.d * u], x1: V2 = [e * (q.s - q.o[0] * q.d * u), q.t - q.o[1] * q.d * u], B = Math.min(hs(p.t), hs(q.t)); C.addSegment(operaAt(...x0), operaAt(...x1), p.d * 0.8, Math.min(p.top, q.top) - B - 0.3, 'concrete', 'rail', O.floor + B + 0.15); }
      const r0: P3 = [a[0] + e * p.o[0] * 0.1, a[1] + p.o[1] * 0.1, p.top + 0.36], r1: P3 = [c[0] + e * q.o[0] * 0.1, c[1] + q.o[1] * 0.1, q.top + 0.36];
      k.beam('metal', r0, r1, 0.06, 0.05, OC.rail);
      if (i % 3 === 1 && i < L.length - 1) { const o = [e * p.o[0], p.o[1]], m = (u: number, h: number): P3 => [a[0] + o[0] * u, a[1] + o[1] * u, p.top + h]; const pts = [m(0.3, -0.01), m(0.34, 0.1), m(0.24, 0.19), m(0.1, 0.22), m(0.1, 0.36)]; for (let j = 1; j < pts.length; j++) k.beam('metal', pts[j - 1], pts[j], 0.032, 0.032, OC.rail); }
      if (i % 2 === 1) { const m: V2 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], h = (fa + fc) / 2 + 0.36, t: V2 = [(c[0] - a[0]) / len, (c[1] - a[1]) / len], nx = nn[0] * 0.014, nt = nn[1] * 0.014, y = (u: number, v: number): P3 => k.p(m[0] + t[0] * u + nx, m[1] + t[1] * u + nt, h + v), id = [y(-0.032, -0.022), y(0.032, -0.022), y(0.032, 0.022), y(-0.032, 0.022)].map((v) => dots.vert(v[0], v[1], v[2], 0, 0, 1, 0, 0)); dots.quad(id[0], id[1], id[2], id[3]); dots.quad(id[3], id[2], id[1], id[0]); }
    }
    // ---- underside of the boxes
    for (let t = end; t < b.arm + 4.2; t += 0.7) { const u = Math.min(b.arm + 4.2, t + 0.7), s0 = Math.min(W, inAt(t)), s1 = Math.min(W, inAt(u)); if (s1 > W - 0.05) continue; k.face('wood', [[e * (s0 - 0.25), t, hs(t) - 0.006], [e * (s1 - 0.25), u, hs(u) - 0.006], [e * W, u, hs(u) - 0.006], [e * W, t, hs(t) - 0.006]], [0, 0, -1], OC.ceil); }
  }
  // ---- underside of the seats: boards along s, lamps
  const u0 = L[0].in[1] - 0.25, uE = idx ? 30.2 : STALLS.back, mids = b.soffit.map((q) => q[0]).filter((t) => t > u0 && t < uE), T = [u0, ...mids, uE];
  for (let t = u0 + 1.3; t < uE; t += 1.3) T.push(t); T.sort((p, q) => p - q);
  for (let i = 1; i < T.length; i++) if (T[i] - T[i - 1] > 0.02) k.face('wood', [[-W, T[i - 1], hs(T[i - 1])], [W, T[i - 1], hs(T[i - 1])], [W, T[i], hs(T[i])], [-W, T[i], hs(T[i])]], [0, 0, -1], shade(OC.ceil, 0.84 + 0.1 * hash(i, idx)));
  // the corner between the curved front and the straight part
  for (const e of [1, -1]) { const c = L.filter((p) => p.in[1] <= u0 + 0.4 && p.in[1] >= b.arm + 3), poly: V2[] = [...c.map((p) => [e * (p.in[0] - p.o[0] * 0.25), p.in[1] - p.o[1] * 0.25] as V2), [e * W, b.arm + 3], [e * W, u0 + 0.5]]; if (c.length > 1) k.fflat('wood', poly, O.floor + hs(u0) - 0.004, OC.ceil, 2, true); }
  for (const t of idx ? [21.3, 23.4] : [16, 18.6, 21.2]) for (let s = -13.5; s <= 13.6; s += 2.7) dot(dots, k, s, t, hs(t) - 0.012, 0.055);
}

/** The control room behind its long window over the lower balcony's last row: reached up a stair from either aisle. */
function controlRoom(k: OperaKit, art: ReturnType<typeof operaDecals>, decal: GeoBuffer, glow: GeoBuffer): void {
  const b = TIERS[0], t0 = b.lane, t1 = t0 + 0.25, h0 = b.lv + b.rows.n * b.rows.rise, h1 = 9.9, hc = 12.15, [a0, a1] = AISLE, tS = 27.45, tB = 29.6, in0 = 6.0;
  const gaps: [number, number, number, number][] = [[-a1, -a0, h0, h0 + 2.3], [a0, a1, h0, h0 + 2.3], [-4.5, 4.5, 10.85, 11.65]];
  k.run('wood', 's', t0, t1, -a1 - 0.2, a1 + 0.2, 5.5, 12.3, OC.wallDk, gaps); panels(k, 's', t0 - 0.01, -1, -a1 - 0.2, a1 + 0.2, h0, 12.2, gaps);
  for (const [s0, s1, h, hh] of [[-4.56, 4.56, 10.79, 10.85], [-4.56, 4.56, 11.65, 11.71]]) k.bx('metal', s0, s1, t0 - 0.03, t1 + 0.02, h, hh, OC.rail); for (let s = -4.5; s <= 4.51; s += 1.5) k.bx('metal', s - 0.025, s + 0.025, t0, t1, 10.85, 11.65, OC.rail);
  k.fpane(-4.5, t0 + 0.12, 4.5, t0 + 0.12, O.floor + 10.85, O.floor + 11.65); k.kit.collision.addPolygon(F.rect(-4.5, t0 + 0.08, 4.5, t0 + 0.16), 0.8, 'concrete', 'glazing', O.floor + 10.85);
  for (const e of [-1, 1]) {
    k.ramp(e * a0, e * a1, t1, tS, h0, h1, 2.4); k.steps('polished', Math.min(e * a0, e * a1), Math.max(e * a0, e * a1), t1, tS, h0, h1, OC.granite, OC.pale);
    k.run('plaster', 't', e * a1, e * (a1 + 0.2), t1, tB + 0.25, 5.5, hc, OC.cream); k.run('plaster', 't', e * in0, e * a0, t1, tB + 0.25, 5.5, hc, OC.cream, [[tS + 0.05, tB - 0.1, h1, h1 + 2.1]]);
    k.bx('wood', e * (in0 - 0.02), e * (a0 + 0.02), tS, tS + 0.07, h1, h1 + 2.14, OC.seam); k.pic(decal, art.booth, e * (a0 + a1) / 2, t0, h0 + 2.5, 0.9, 0.2, 0, -1, 0.02);
    k.flight(e * (a0 + a1) / 2, O.floor + hc - 0.03, 28.5, 0.5, 0.5);
  }
  k.solid(-a1, a1, tS, tB, h1 - 0.3, h1, 'opera:tier'); k.solid(-in0, in0, t1, tS, h1 - 0.3, h1, 'opera:tier'); k.flat('plaster', -a1, a1, tS, tB, h1 + 0.004, col3('#5a5d60')); k.flat('plaster', -in0, in0, t1, tS, h1 + 0.004, col3('#5a5d60'));
  k.run('plaster', 's', tB, tB + 0.25, -a1, a1, 5.5, hc, OC.cream); k.flat('plaster', -a1, a1, t1, tB, hc, OC.white, true); k.bx('plaster', -in0, in0, t1, t1 + 0.012, h1, 10.85, OC.cream); k.solid(-a1 - 0.2, a1 + 0.2, t1, tB + 0.25, hc, hc + 0.1);
  // desks under the window: light and sound consoles, screens, chairs; racks along the back wall
  k.bx('wood', -5.2, 5.2, t1 + 0.1, t1 + 0.85, h1 + 0.72, h1 + 0.77, OC.oakDk); for (const s of [-5.1, -1.7, 1.7, 5.1]) k.bx('wood', s - 0.03, s + 0.03, t1 + 0.12, t1 + 0.8, h1, h1 + 0.72, OC.oakDk); k.solid(-5.2, 5.2, t1, t1 + 0.9, h1, h1 + 0.8, 'prop', 'wood');
  for (const [s, w] of [[-3.3, 1.9], [0.1, 1.3], [3.2, 1.6]]) { k.bx('dark', s - w / 2, s + w / 2, t1 + 0.2, t1 + 0.78, h1 + 0.77, h1 + 0.87, OC.black); for (let x = -w / 2 + 0.1; x < w / 2 - 0.06; x += 0.085) { k.bx('metal', s + x - 0.008, s + x + 0.008, t1 + 0.3, t1 + 0.6, h1 + 0.868, h1 + 0.874, OC.steel); k.bx('plaster', s + x - 0.014, s + x + 0.014, t1 + 0.36 + 0.18 * hash(x, s), t1 + 0.39 + 0.18 * hash(x, s), h1 + 0.874, h1 + 0.895, hash(x, 2) < 0.2 ? OC.red : OC.white); } }
  for (const s of [-1.5, 1.6, 4.5]) { k.bx('dark', s - 0.28, s + 0.28, t1 + 0.16, t1 + 0.2, h1 + 0.84, h1 + 1.2, OC.black); k.pic(screens, FULL, s, t1 + 0.2, h1 + 1.02, 0.52, 0.3, 0, 1, 0.006); k.bx('dark', s - 0.04, s + 0.04, t1 + 0.15, t1 + 0.24, h1 + 0.77, h1 + 0.85, OC.black); }
  for (let i = 0; i < 4; i++) { const s = -2.4 + i * 0.75; k.bx('dark', s, s + 0.6, tB - 0.75, tB - 0.05, h1, h1 + 1.75, OC.black); for (let j = 0; j < 8; j++) k.bx('metal', s + 0.05, s + 0.55, tB - 0.765, tB - 0.75, h1 + 0.12 + j * 0.2, h1 + 0.28 + j * 0.2, j % 3 === i % 3 ? OC.steel : OC.rail); } k.solid(-2.4, 0.45, tB - 0.8, tB, h1, h1 + 1.75, 'prop', 'metal');
  k.bx('plaster', 1.6, 3.6, tB - 0.5, tB - 0.05, h1, h1 + 0.9, OC.slateDk); k.solid(1.6, 3.6, tB - 0.5, tB, h1, h1 + 0.9, 'prop', 'metal');
  for (const s of [-3, 0.9]) k.flight(s, O.floor + hc - 0.03, 27.2, 1.1, 0.3);
}
const col3 = (h: string): THREE.Color => new THREE.Color(h);

/** The ceiling in three steps with dark slots between them, rows of small lamps. */
function ceiling(k: OperaKit, dots: GeoBuffer): void {
  const P: [number, number, number, number][] = [[1.15, 6.0, 16.95, 17.45], [6.5, 14.55, 17.95, 18.4], [15.2, 30.3, 18.75, CEIL]];
  const H = (t: number) => { const q = P.find((r) => t <= r[1]) ?? P[2]; return q[2] + ((q[3] - q[2]) * (t - q[0])) / (q[1] - q[0]); };
  for (const [t0, t1] of P) { const n = Math.round((t1 - t0) / 1.25); for (let i = 0; i < n; i++) { const a = t0 + ((t1 - t0) * i) / n, b = t0 + ((t1 - t0) * (i + 1)) / n; k.face('wood', [[-W, a, H(a)], [W, a, H(a)], [W, b - 0.008, H(b - 0.01)], [-W, b - 0.008, H(b - 0.01)]], [0, 0, -1], shade(OC.ceil, (t0 > 15 ? 0.42 : 1.5) * (0.94 + 0.12 * hash(i, t0)))); } }
  for (const [a, b] of [[6.0, 6.5], [14.55, 15.2]]) { k.flat('dark', -W, W, a - 0.3, b + 0.3, 19.3, OC.slot, true); for (const [t, n, lo] of [[a, 1, H(a - 0.01)], [b, -1, H(b + 0.01)]]) k.face('dark', [[-W, t, lo], [W, t, lo], [W, t, 19.3], [-W, t, 19.3]], [0, n, 0], OC.slot); for (let s = -12; s <= 12; s += 4) k.bx('metal', s - 0.16, s + 0.16, a + 0.12, a + 0.4, H(a - 0.1) + 0.25, H(a - 0.1) + 0.6, OC.rail); }
  for (const t of [3.2, 8.2, 10.6, 13.1, 17.3, 19.9, 22.5, 25.1, 27.7]) for (let s = -13.2; s <= 13.3; s += 2.4) dot(dots, k, s, t, H(t) - 0.015, 0.06);
  k.flat('dark', -WT, WT, -2.4, 30.5, O.lid - 0.05, OC.slot, true); k.face('dark', [[-W, 1.12, 16.9], [W, 1.12, 16.9], [W, 1.12, O.lid], [-W, 1.12, O.lid]], [0, 1, 0], OC.slot);
}

/** Stage, proscenium with the silver band, the shell of oak round the stage, curtain and LED wall, what stands on the stage. */
function stage(k: OperaKit, art: ReturnType<typeof operaDecals>, decal: GeoBuffer, glow: GeoBuffer, halo: GeoBuffer, dots: GeoBuffer): void {
  const H1 = stageTop, { front: sf, open, back: tb, frame: tf } = STAGE, [q0, q1] = STAGE.steps, C = k.kit.collision;
  // ---- the floor: boards along the front edge, a rounded nose, five dark steps at each end
  k.solid(-sf, sf, -2, 0, 0, H1, 'landing', 'wood'); k.solid(-W, W, -13.72, -2, 0, H1, 'landing', 'wood');
  for (let i = 0; i < 34; i++) { const t1 = -i * 0.4, t0 = t1 - 0.4, s = t1 > -2.05 && t0 > -2.05 ? sf : W; k.flat('wood', -s, s, Math.max(tb - 0.1, t0 + 0.004), t1, H1 + 0.004, shade(OC.oak, 0.93 + 0.14 * hash(i, 1)), false, 1); }
  k.bx('wood', -sf, sf, -0.06, 0, 0, H1 - 0.1, OC.oakDk);
  for (const e of [1, -1]) k.loft('wood', [0, sf].map((s) => Array.from({ length: 7 }, (_, j) => { const a = (j / 6) * Math.PI - Math.PI / 2; return [e * s, -0.02 + Math.cos(a) * 0.1, H1 - 0.09 - Math.sin(a) * 0.1] as P3; })), e > 0, () => OC.oakWall);
  for (let s = -8.4; s < 8.5; s += 2.4) k.bx('dark', s - 0.4, s + 0.4, -0.95, -0.72, H1 + 0.004, H1 + 0.012, OC.black); // floor pockets
  for (const e of [-1, 1]) {
    const a = e * q0, b = e * q1, s0 = Math.min(a, b), s1 = Math.max(a, b);
    for (let i = 0; i < 5; i++) { k.bx('polished', s0, s1, -2.02, -i * 0.4, i * 0.2 - (i ? 0.02 : 0), (i + 1) * 0.2, OC.graniteDk); k.bx('polished', s0 + 0.02, s1 - 0.02, -i * 0.4 - 0.05, -i * 0.4 + 0.005, (i + 1) * 0.2 - 0.04, (i + 1) * 0.2 + 0.005, OC.pale); }
    C.addRamp(F.rect(s0, 0.3, s1, -2), operaAt(0, 0.3), operaAt(0, -2), O.floor, O.floor + H1, 'concrete', 'stair', 0.45);
    k.solid(e * q1, e * W, tf, 0, 0, 3.4, 'wall'); k.bx('wood', e * q1, e * W, tf, 0, 0, 1.0, OC.wallDk); k.bx('dark', e * (q1 + 0.2), e * (W - 0.1), -1.5, -0.35, 1.0, 3.4, OC.black); for (let h = 1.2; h < 3.3; h += 0.55) k.bx('metal', e * (q1 + 0.28), e * (W - 0.18), -0.36, -0.33, h, h + 0.46, OC.rail); // loudspeakers
  }
  // ---- proscenium: piers and header, the band, lines of light along its edges
  for (const e of [-1, 1]) { k.solid(e * open, e * W, tf - 0.6, tf, 0, O.lid); k.bx('wood', e * open, e * W, tf - 0.6, tf, H1 - 0.1, 12.6, OC.wallDk); k.bx('wood', e * (open - 0.02), e * open, tf - 0.6, tf + 0.01, H1, 10.55, OC.oakDk); }
  k.solid(-open, open, tf - 0.6, tf, 10.55, O.lid); k.bx('wood', -open, open, tf - 0.6, tf, 10.55, 12.6, OC.wallDk);
  k.pic(decal, art.top, 0, tf, 11.925, 30.6, 1.15, 0, 1, 0.05); for (const e of [-1, 1]) k.pic(decal, art.side, e * 14.725, tf, (H1 + 11.35) / 2, 1.15, 11.35 - H1, 0, 1, 0.05);
  const gold = new GeoBuffer(), edge = (s0: number, s1: number, h0: number, h1: number) => { const a = k.p(s0, tf + 0.07, h0), b = k.p(s1, tf + 0.07, h1), id = [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]].map(([x, y]) => gold.vert(x, y, a[2], 0, 0, -1, 0, 0)); gold.quad(id[0], id[1], id[2], id[3]); gold.quad(id[3], id[2], id[1], id[0]); };
  const gl = new THREE.Color(0.34, 0.27, 0.18), put = (q: P3[], U: [number, number][]) => { const id = q.map((w, j) => { const p = k.p(...w); return halo.vert(p[0], p[1], p[2], 0, 0, -1, U[j][0], U[j][1], gl); }); halo.quad(id[0], id[1], id[2], id[3]); halo.quad(id[3], id[2], id[1], id[0]); };
  const rim = (s: number, h0: number, h1: number) => put([[s - 0.42, tf + 0.062, h0], [s + 0.42, tf + 0.062, h0], [s + 0.42, tf + 0.062, h1], [s - 0.42, tf + 0.062, h1]], [[0.004, 0], [0.496, 0], [0.496, 1], [0.004, 1]]), brow = (s0: number, s1: number, h: number) => put([[s0, tf + 0.062, h - 0.42], [s1, tf + 0.062, h - 0.42], [s1, tf + 0.062, h + 0.42], [s0, tf + 0.062, h + 0.42]], [[0.004, 0], [0.004, 1], [0.496, 1], [0.496, 0]]);
  for (const e of [-1, 1]) { edge(e * 14.1, e * 14.16, H1, 11.36); edge(e * 15.29, e * 15.35, H1, 12.55); rim(e * 14.13, H1, 11.35); rim(e * 15.32, H1, 12.5); } edge(-14.16, 14.16, 11.3, 11.36); edge(-15.35, 15.35, 12.49, 12.55); brow(-14.1, 14.1, 11.33); brow(-15.3, 15.3, 12.52);
  for (const e of [-1, 1]) k.bx('wood', e * 13.8, e * 14.12, tf, tf + 0.04, H1, 11.33, OC.oakDk); k.bx('wood', -14.12, 14.12, tf, tf + 0.04, 10.55, 11.33, OC.oakDk);
  // the wall over it leans forward up to a cornice with a golden line; fifteen spots light it
  for (let i = 0; i < 26; i++) { const s0 = -W + i * 1.2231, s1 = s0 + 1.215; k.face('wood', [[s0, tf + 0.02, 12.6], [s1, tf + 0.02, 12.6], [s1, 0.25, 16.05], [s0, 0.25, 16.05]], [0, 0.8, -0.5], shade(OC.wall, 0.9 + 0.2 * hash(i, 31))); }
  k.face('dark', [[-W, tf - 0.01, 12.62], [W, tf - 0.01, 12.62], [W, 0.2, 16.1], [-W, 0.2, 16.1]], [0, 0.8, -0.5], OC.slot); k.flat('wood', -W, W, 0.2, 1.0, 16.05, OC.wallDk, true); k.face('wood', [[-W, 1.0, 16.05], [W, 1.0, 16.05], [W, 1.0, 17.0], [-W, 1.0, 17.0]], [0, 1, 0], OC.wallDk); k.flat('wood', -W, W, 1.0, 1.2, 16.97, OC.wallDk, true);
  for (let i = 0; i < 15; i++) {
    const s = -14 + i * 2, c = k.p(s, 0.5, 15.6); k.b('metal').cylinder(c[0], c[1], c[2], 0.075, 0.42, 8, OC.rail); dot(dots, k, s, 0.5, 15.595, 0.07);
    const w = 0.8, pts: P3[] = [[s - w, -0.9, 14.35], [s + w, -0.9, 14.35], [s + w, 0.12, 15.72], [s - w, 0.12, 15.72]], P = pts.map((q) => k.p(q[0], q[1] + 0.02, q[2] - 0.02)), U = [[0.504, 0], [0.996, 0], [0.996, 1], [0.504, 1]], id = P.map((q, j) => halo.vert(q[0], q[1], q[2], 0, 0, -1, U[j][0], U[j][1], new THREE.Color(0.62, 0.5, 0.34))); halo.quad(id[0], id[1], id[2], id[3]); halo.quad(id[3], id[2], id[1], id[0]);
  }
  k.extras.push(goldLine(k, gold));
  // ---- the oak shell: splayed sides with a way out to the wings beside the frame, back wall, boards overhead with slots
  const A: V2 = [13.35, -4.95], B: V2 = [11.6, tb];
  for (const e of [-1, 1]) {
    const n = 8; for (let i = 0; i < n; i++) { const f = (x: number): V2 => [e * (A[0] + (B[0] - A[0]) * x), A[1] + (B[1] - A[1]) * x], p = f(i / n), q = f((i + 0.985) / n), c = shade(OC.oakWall, 0.9 + 0.2 * hash(i, e + 5)), h = 10.45 - 0.75 * (i / n); k.face('wood', [[p[0], p[1], H1], [q[0], q[1], H1], [q[0], q[1], h], [p[0], p[1], h]], [-e, 0.2, 0], c); }
    C.addSegment(operaAt(e * (A[0] + 0.1), A[1]), operaAt(e * (B[0] + 0.1), B[1]), 0.22, 9.5, 'wood', 'wall', O.floor + H1); k.bx('wood', e * A[0], e * (A[0] + 0.3), A[1] - 0.04, A[1] + 0.06, H1, 10.4, OC.oakDk);
    k.face('dark', [[e * (A[0] + 0.24), A[1], H1], [e * (B[0] + 0.24), B[1], H1], [e * (B[0] + 0.24), B[1], 9.7], [e * (A[0] + 0.24), A[1], 9.7]], [e, -0.2, 0], OC.slateDk); // its back, seen from the wings
    k.bx('wood', e * open, e * W, tf - 0.62, tf - 0.6, H1, 9.6, OC.slateDk); k.flat('dark', e > 0 ? 11.6 : -W, e > 0 ? W : -11.6, tb, tf - 0.6, 9.6, OC.slot, true);
  }
  k.bx('wood', -W, W, tb - 0.22, tb - 0.03, H1, 11.6, OC.oakDk); panels(k, 's', tb, 1, -11.6, 11.6, H1, 9.72, [], OC.oakWall, 1.45); k.solid(-WT, WT, tb - 0.22, tb, H1, O.lid);
  for (let i = 0; i < 6; i++) { const w = 27.4 / 6, s0 = -13.7 + i * w + 0.16, s1 = s0 + w - 0.32, m = 7; for (let j = 0; j < m; j++) { const f = (x: number) => tf - 0.6 + (tb - tf + 0.6) * x, a = j / m, b = (j + 1) / m, H = (x: number) => 10.5 - 0.8 * x + 0.1 * Math.sin(x * m * Math.PI); k.face('wood', [[s0, f(a), H(a)], [s1, f(a), H(a)], [s1, f(b) + 0.02, H(b)], [s0, f(b) + 0.02, H(b)]], [0, 0, -1], shade(OC.oakWall, 0.84 + 0.2 * hash(i, j))); } }
  k.flat('dark', -open, open, tb, tf - 0.6, 11.5, OC.slot, true); for (let i = 1; i < 6; i++) for (const t of [-5.2, -9.4]) { const s = -13.7 + (i * 27.4) / 6; dot(dots, k, s, t, 10.42, 0.11); k.bx('metal', s - 0.1, s + 0.1, t - 0.1, t + 0.1, 10.44, 10.8, OC.rail); }
  // ---- blue curtain, in front of it the LED wall on its feet
  { const m = 64, x = (i: number) => -6.4 + (12.8 * i) / m; for (let i = 0; i < m; i++) { const a = tb + 0.2 + (i % 2) * 0.1, b = tb + 0.2 + ((i + 1) % 2) * 0.1; k.face('plaster', [[x(i), a, 1.62], [x(i + 1), b, 1.62], [x(i + 1), b, 7.8], [x(i), a, 7.8]], [0, 1, 0], shade(OC.velvet, 0.8 + 0.4 * hash(i, 8))); } k.bx('metal', -6.6, 6.6, tb + 0.2, tb + 0.28, 7.78, 7.86, OC.rail); }
  { const t = tb + 1.1, h0 = H1 + 0.72, h1 = h0 + 4.0; k.bx('dark', -3.98, 3.98, t - 0.16, t, h0 - 0.06, h1 + 0.06, OC.black); k.pic(screens, FULL, 0, t, (h0 + h1) / 2, 7.84, 4.0, 0, 1, 0.02); for (let s = -3.8; s <= 3.9; s += 1.9) { k.bx('metal', s - 0.05, s + 0.05, t - 0.14, t - 0.04, H1, h0, OC.rail); k.beam('metal', [s, t - 0.9, H1 + 0.03], [s, t - 0.15, h0 + 1.6], 0.05, 0.05, OC.rail); k.bx('metal', s - 0.05, s + 0.05, t - 0.95, t + 0.3, H1, H1 + 0.05, OC.rail); } k.solid(-4, 4, t - 0.95, t + 0.05, H1, h1, 'prop', 'metal'); }
  // ---- what stands on the stage: lectern, a row of folding chairs on a strip of carpet (two of them on their backs), monitors
  k.flat('plaster', -9.2, 9.2, -8.4, -6.0, H1 + 0.016, OC.red, false, 1);
  { const p = k.piece(-7.3, -3.9, H1, 0); p('wood', 0, 0.05, 0, 0.86, 0.1, 0.56, OC.oakDk); p('wood', 0, 0.55, 0, 0.7, 0.9, 0.42, OC.oakWall); p('wood', 0, 1.05, -0.02, 0.84, 0.07, 0.56, OC.oak); p('metal', 0.2, 1.22, -0.1, 0.012, 0.3, 0.012, OC.rail); p('dark', 0.2, 1.38, -0.06, 0.03, 0.03, 0.09, OC.black); k.solid(-7.75, -6.85, -4.2, -3.6, H1, H1 + 1.1, 'prop', 'wood'); k.pic(decal, art.name, -7.3, -3.68, H1 + 0.66, 0.6, 0.13, 0, 1, 0.006); }
  for (let i = 0; i < 12; i++) { if (i === 5) continue; const s = -6.6 + i * 1.2, down = i === 3 || i === 8, q = k.piece(s, -7.2 + (down ? 0.5 : hash(i, 4) * 0.12), H1, Math.PI + (hash(i, 6) - 0.5) * (down ? 2 : 0.2)); // (they face the seats)
    if (down) { q('plaster', 0, 0.06, 0, 0.44, 0.05, 0.44, OC.slateDk); q('plaster', 0, 0.05, -0.42, 0.44, 0.04, 0.3, OC.slateDk); for (const x of [-0.21, 0.21]) q('metal', x, 0.03, -0.1, 0.025, 0.025, 0.95, OC.steel); continue; } q('plaster', 0, 0.45, 0, 0.44, 0.035, 0.42, OC.slateDk); q('plaster', 0, 0.76, -0.2, 0.44, 0.24, 0.03, OC.slateDk); for (const x of [-0.21, 0.21]) { q('metal', x, 0.44, -0.21, 0.025, 0.88, 0.025, OC.steel); q('metal', x, 0.22, 0.18, 0.025, 0.44, 0.025, OC.steel); } const w = operaAt(s, -7.2); C.addCircle(w[0], w[1], 0.27, 0.88, 'metal', 'prop', O.floor + H1); }
  for (const s of [-4.5, 4.5]) { const q = k.piece(s, -0.75, H1, Math.PI); q('dark', 0, 0.16, 0, 0.62, 0.32, 0.42, OC.black); q('metal', 0, 0.2, 0.215, 0.54, 0.22, 0.01, OC.rail); k.solid(s - 0.32, s + 0.32, -0.97, -0.53, H1, H1 + 0.32, 'prop', 'wood'); }
}
/** The golden line of light under the ceiling's front edge; the lit edges of the band are in `g` already. */
function goldLine(k: OperaKit, g: GeoBuffer): THREE.Mesh {
  const a = k.p(0, 1.06, 16.34); g.box(a[0], a[1], a[2], 29.5, 0.1, 0.08); const m = new THREE.Mesh(g.toGeometry(), mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.5, 0.16) }))); m.name = 'opera:gold signs'; return m;
}

/** The block is hollow between the podium and the slab over the hall: everything that is not a wall of its own below. */
function shellCollision(k: OperaKit): void {
  const c = k.kit.collision, S = GJB_SOUTH, y1 = O.floor + O.lid, side = O.side, tag = 'bld:gjb_south', X = (s: number) => O.cx - s, Z = (t: number) => O.edge - t;
  c.addPolygon(S.foot, S.roof - y1, 'concrete', tag, y1);
  const xE = X(-side), zN = Z(O.north), zS = Z(-13.72), xW = X(side), xB = X(O.back);
  c.addPolygon([[xE, -10], [72, -10], [72, 22.2], [75, 22.2], [75, 39.2], [xE, 39.2]], O.lid, 'concrete', tag, O.floor); // rooms east of the foyer: shut
  c.addPolygon([[xB - 0.3, zS], [xE, zS], [xE, 39.2], [S.split, 39.2], [S.split, 42.32], S.foot[7], [19.9, zS]], O.lid, 'concrete', tag, O.floor); // behind the stage: the open corridors of the south side
  c.addPolygon([[19, -10], [xW, zN], [xW, 20.4], [xB, 20.4], [xB, zS], [19.9, zS], S.foot[8]], O.lid, 'concrete', tag, O.floor); // the west wall
}
