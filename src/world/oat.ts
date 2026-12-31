import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { rng, scatterInPolygon } from './geom';
import { col, type WorldKit } from './kit';
import { cycad, heliconiaRow } from './landscape';
import type { V2 } from './layout';
import { arcPt, outwardNormal, pottedPlant, quad3, rubbleWall, type P3 } from './shapes';
import type { SignUVs } from './signs';

/**
 * Open Air Theatre between the MRD block and PES University Rd (OSM: a quarter disc with its corner at the road junction).
 *
 * Sources: gjbx_cFQAKKwyeWY 3:14–3:38 (March 2026), gjb_tour 11:56–12:12 (2024/25), tour 6:36 (2025, from GJB's
 * colonnade), mrdbe_cWKYL-ruQ_E 2:28–2:52 (August 2021, from the stage).
 *  - eight wide concrete steps of about 0.22 m (the camera at chest height on the stage looks edge-on at the upper ones)
 *    go up from the stage ring to a flat plaza at MRD's ground-floor level, 1.8 m; nothing stands on their edge
 *  - the wall with the painted arches is at the BACK of the plaza and holds a planted bed; it runs on along the link road
 *  - a gate between two stone planters leads into the garden in front of MRD's MCA door; a paved ramp comes up from the road
 *  - statue planter with two trees at the west end of the steps, one big tree in the steps at the east end
 *  - new in 2026: the tall lamp post on a black round base, the dark green General Stores kiosk at the west end
 * Not known: the top of the lamp post (always cut off), how one gets from the kiosk to the link road (kept closed).
 */
export const OAT = {
  c: [4.6, -121.6] as V2,
  /** radius of the first riser, of the stage platform inside it, of the painted wall */
  stageR: 10, platformR: 7.8, wallR: 27.3,
  tiers: 8, tread: 0.95, riser: 0.225,
  /** the statue planter takes the west end of the lower steps (angle from east, radii) */
  statue: { t: (77 * Math.PI) / 180, r0: 10.6, rm: 13.0, r1: 15.7 },
  /** gate in the painted wall (angle), half width */
  gate: (40 * Math.PI) / 180, gateHalf: 1.3,
};
export const OAT_TOP = OAT.tiers * OAT.riser; // 1.8 m: plaza = MRD ground floor (MRD_LV.f0)
const R_OUT = OAT.stageR + OAT.tiers * OAT.tread; // 17.6
const T = OAT_TOP, C0 = OAT.c, Q = Math.PI / 2;
const RAMP = { l0: [36.0, -120.3] as V2, r0: [38.6, -120.3] as V2, l1: [33.9, -130.4] as V2, r1: [36.6, -131.0] as V2 };
/** Edges of the terrace towards the roads, by name. */
const EDGE = { south: [[22.2, -121.6], [30.2, -123.0], [35.42, -123.1]] as V2[], east: [[38.08, -123.1], [44.2, -124.0]] as V2[], west: [[2.6, -168.5], [2.65, -160.5], [3.5, -146.5], [4.6, -139.2]] as V2[] };

function terracePoly(): V2[] {
  const arc: V2[] = [];
  for (let i = 17; i >= 1; i--) arc.push(arcPt(C0, R_OUT, (i / 18) * Q));
  return [
    ...EDGE.south, RAMP.l1, RAMP.r1, ...EDGE.east,
    [45.0, -126.0], [40.9, -137.6], [43.6, -141.0], [39.8, -142.75], [37.0, -144.0], // MRD's south-east tower and the MCA door
    [15.0, -154.0], [9.2, -156.9], [2.8, -168.5], ...EDGE.west, ...arc,
  ];
}

const ARCHES = ['#1f9a68', '#17988f', '#1c6ca6', '#8d4f95', '#cf453c', '#e2633c', '#edba2e'];
/** Seven pointed arches on stained white plaster, 4.34 × 0.9 m. */
function archTexture(): THREE.CanvasTexture {
  const W = 1024, H = 212, c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(77);
  c.width = W; c.height = H;
  g.fillStyle = '#e6e2d8'; g.fillRect(0, 0, W, H);
  const w = W / 7;
  ARCHES.forEach((color, i) => {
    const x = (i + 0.5) * w, b = H - 4, top = 18, hw = w * 0.42;
    const arch = (k: number) => { g.beginPath(); g.moveTo(x - hw * k, b); g.bezierCurveTo(x - hw * k * 1.06, b - 95, x - hw * k * 0.62, top + 46 + (1 - k) * 40, x, top + (1 - k) * 70); g.bezierCurveTo(x + hw * k * 0.62, top + 46 + (1 - k) * 40, x + hw * k * 1.06, b - 95, x + hw * k, b); g.closePath(); };
    g.fillStyle = color; arch(1); g.fill();
    g.save(); arch(0.86); g.clip(); g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(x, 0, w, H); g.restore();
    g.strokeStyle = 'rgba(240,238,230,0.85)'; g.lineWidth = 4; arch(0.84); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.arc(x, b - 40, 12, 0, 6.3); g.stroke();
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(x + s * 10, b - 82 - k * 22); g.lineTo(x + s * (26 - k * 6), b - 98 - k * 24); g.stroke(); }
  });
  // paint worn at the foot, soot running down from the coping
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(222,218,208,${0.25 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * W, H - r() * r() * 70, 1 + r() * 7, 1 + r() * 3, 0, 0, 6.3); g.fill(); }
  for (let i = 0; i < 90; i++) { const x = r() * W, l = 14 + r() * r() * 110, q = 2 + r() * 12, f = g.createLinearGradient(0, 0, 0, l); f.addColorStop(0, `rgba(52,46,38,${0.25 + r() * 0.4})`); f.addColorStop(1, 'rgba(60,54,46,0)'); g.fillStyle = f; g.fillRect(x, 0, q, l); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** Cast concrete floor: slabs of 2.4 m with dark joints, damp patches, rust and cracks; 7.2 m a side. */
function slabTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(4711), k = S / 3;
  c.width = c.height = S;
  for (let i = 0; i < 9; i++) { const v = 172 + r() * 14; g.fillStyle = `rgb(${v},${v - 4},${v - 13})`; g.fillRect((i % 3) * k, Math.floor(i / 3) * k, k, k); }
  const blot = (n: number, q0: number, q1: number, rgb: string, a0: number, a1: number) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = q0 + r() * r() * (q1 - q0), a = a0 + r() * (a1 - a0); for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (x + dx + q < 0 || x + dx - q > S || y + dy + q < 0 || y + dy - q > S) continue; const f = g.createRadialGradient(x + dx, y + dy, q * 0.2, x + dx, y + dy, q); f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(x + dx - q, y + dy - q, 2 * q, 2 * q); } } };
  blot(80, 30, 190, '92,86,75', 0.08, 0.3); for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S; for (let j = 0; j < 26; j++) { x = (x + (r() - 0.5) * 54 + S) % S; y = (y + (r() - 0.5) * 40 + S) % S; const q = 4 + r() * 15; g.fillStyle = `rgba(78,73,63,${0.05 + r() * 0.13})`; g.beginPath(); g.ellipse(x, y, q * (1 + r()), q * 0.7, r() * 3, 0, 6.3); g.fill(); } } blot(60, 20, 150, '205,200,188', 0.06, 0.2); blot(7, 18, 60, '140,100,66', 0.05, 0.16);
  for (let i = 0; i < 24000; i++) { const v = r() < 0.6 ? 90 : 215; g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.05 + r() * 0.12})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) for (const v of [0, 1]) { g.strokeStyle = 'rgba(58,54,47,0.62)'; g.lineWidth = 3.4; g.beginPath(); if (v) { g.moveTo(i * k + 2, 0); g.lineTo(i * k + 2, S); } else { g.moveTo(0, i * k + 2); g.lineTo(S, i * k + 2); } g.stroke(); }
  g.strokeStyle = 'rgba(50,46,40,0.5)';
  for (let i = 0; i < 5; i++) { let x = 120 + r() * 780, y = 120 + r() * 780, a = r() * 6.3; g.lineWidth = 1 + r() * 1.4; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 16; j++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 13; y += Math.sin(a) * 13; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** Step concrete: three light tread bands in the upper half, three riser bands black, olive and rust with damp in the lower half. */
function stepTexture(): THREE.CanvasTexture {
  const W = 2048, H = 768, c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(828), b = H / 6;
  c.width = W; c.height = H;
  const spot = (x: number, y: number, rx: number, ry: number, rgb: string, a: number) => { for (const d of [-W, 0, W]) { if (x + d + rx < 0 || x + d - rx > W) continue; g.save(); g.translate(x + d, y); g.scale(1, ry / rx); const f = g.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx); f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore(); } };
  for (let k = 0; k < 6; k++) {
    const y = k * b, riser = k > 2;
    g.save(); g.beginPath(); g.rect(0, y, W, b); g.clip();
    g.fillStyle = riser ? '#8f887b' : '#b9b5ab'; g.fillRect(0, y, W, b);
    if (riser) {
      for (let i = 0; i < 46; i++) spot(r() * W, y + r() * b, 40 + r() * 190, 18 + r() * 60, r() < 0.55 ? '44,40,33' : r() < 0.55 ? '78,80,44' : '126,92,62', 0.18 + r() * 0.42);
      for (let i = 0; i < 260; i++) { const x = r() * W, l = b * (0.2 + r() * 0.8), f = g.createLinearGradient(0, y, 0, y + l); f.addColorStop(0, `rgba(40,37,30,${0.08 + r() * 0.3})`); f.addColorStop(1, 'rgba(40,37,30,0)'); g.fillStyle = f; g.fillRect(x, y, 2 + r() * 16, l); }
      for (let i = 0; i < 60; i++) spot(r() * W, y + r() * b, 6 + r() * 50, 4 + r() * 22, '188,182,168', 0.1 + r() * 0.3);
      g.fillStyle = 'rgba(196,192,182,0.75)'; g.fillRect(0, y, W, 9);
    } else {
      for (let i = 0; i < 30; i++) spot(r() * W, y + r() * b, 30 + r() * 170, 12 + r() * 50, r() < 0.6 ? '112,106,94' : '208,204,194', 0.06 + r() * 0.2);
      const f = g.createLinearGradient(0, y, 0, y + 34); f.addColorStop(0, 'rgba(62,57,48,0.5)'); f.addColorStop(1, 'rgba(62,57,48,0)'); g.fillStyle = f; g.fillRect(0, y, W, 34); // dirt against the next riser
      for (let x = 180; x < W; x += 512) { g.fillStyle = 'rgba(70,65,56,0.5)'; g.fillRect(x, y, 2.5, b); }
    }
    for (let i = 0; i < 9000; i++) { const v = r() < 0.6 ? 74 : 214; g.fillStyle = `rgba(${v},${v - 4},${v - 12},${0.05 + r() * 0.13})`; g.fillRect(r() * W, y + r() * b, 1 + r() * 2, 1 + r() * 2); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export function buildOAT(kit: WorldKit, signs?: SignUVs): void {
  const { stageR, platformR, wallR, tiers, tread, riser, statue: ST, gate, gateHalf } = OAT, c = C0, K = kit.collision;
  const buf = kit.buf('stone', c[0] + 10, c[1] - 10), r = rng(636);
  const riseC = col('#8a867d'), sideC = col('#949087'), white = col('#e4e0d6'), navy = col('#2b3570'), coping = col('#a5a197'), soil = col('#3f3026'), clay = col('#7c4b38');
  const P = (rr: number, t: number, y: number): P3 => { const p = arcPt(c, rr, t); return [p[0], y, p[1]]; };
  const sector = (r0: number, r1: number, t0: number, t1: number): V2[] => {
    const n = Math.max(2, Math.ceil(((t1 - t0) * r1) / 1.1)), a: V2[] = [], b: V2[] = [];
    for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; a.push(arcPt(c, r0, t)); b.push(arcPt(c, r1, t)); }
    return [...a, ...b.reverse()];
  };
  const y3 = (p: V2, y: number): P3 => [p[0], y, p[1]];

  // ---------------------------------------------------------------- the steps; the two upper ones run on past the statue planter
  {
    // tread concrete in the upper half of the texture (9 m × 1.1 m bands), grimy risers in the lower one
    const g = new GeoBuffer({ color: true }), one = new THREE.Color(1, 1, 1), B = 9;
    const face = (p: P3[], n: P3, u0: number, u1: number, v0: number, v1: number, q: number): void => {
      const c0 = one.clone().multiplyScalar(q), v = p.map((a, k) => g.vert(a[0], a[1], a[2], n[0], n[1], n[2], k === 1 || k === 2 ? u1 : u0, k > 1 ? v1 : v0, c0)), e = new THREE.Vector3(...p[1]).sub(new THREE.Vector3(...p[0])).cross(new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0])));
      if (e.x * n[0] + e.y * n[1] + e.z * n[2] > 0) g.quad(v[0], v[1], v[2], v[3]); else g.quad(v[0], v[3], v[2], v[1]);
    };
    for (let k = 0; k < tiers; k++) {
      const r0 = stageR + k * tread, r1 = r0 + tread, y0 = k * riser, y1 = y0 + riser, t1 = k < 6 ? ST.t : Q, n = Math.ceil((t1 * r1) / 1.1), band = (k % 3) / 6, o = r() * 5;
      for (let i = 0; i < n; i++) {
        const f = (t1 * i) / n, h = (t1 * (i + 1)) / n, m = (f + h) / 2, nx = -Math.cos(m), nz = Math.sin(m), u0 = o + (f * r0) / B, u1 = o + (h * r0) / B, q = 0.96 + r() * 0.06;
        face([P(r0, f, y1), P(r0, h, y1), P(r1, h, y1), P(r1, f, y1)], [0, 1, 0], u0, u1, 0.5 + band + 0.004, 0.5 + band + 1 / 6 - 0.004, q);
        face([P(r0, f, y0), P(r0, h, y0), P(r0, h, y1), P(r0, f, y1)], [nx, 0, nz], u0, u1, band + 0.004, band + 1 / 6 - 0.004, q);
      }
      for (const [t, e] of [[0, -1], [t1, 1]] as V2[]) quad3(buf, [P(r0, t, 0), P(r1, t, 0), P(r1, t, y1), P(r0, t, y1)], [-Math.sin(t) * e, 0, -Math.cos(t) * e], sideC);
      K.addPolygon(sector(r0, r1, 0, t1), k === 1 ? y1 + 0.02 : y1, 'concrete', 'oat:tier'); // over a step's height, else the ground under it stays walkable
    }
    const m = new THREE.Mesh(g.toGeometry(), new THREE.MeshStandardMaterial({ map: stepTexture(), vertexColors: true, roughness: 0.92, metalness: 0 }));
    m.name = 'oat:tiers'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    kit.group.add(m);
  }

  // ---------------------------------------------------------------- stage platform, painted panel on the navy wall that runs on both ways
  const chordA: V2 = [c[0], c[1] - 4.5], chordB: V2 = [c[0] + 4.5, c[1]], SH = 0.2; // under 0.25: the walk grid keeps one level there
  {
    const stage: V2[] = [chordB, arcPt(c, platformR, 0)];
    for (let i = 1; i < 14; i++) stage.push(arcPt(c, platformR, (i / 14) * Q));
    stage.push(arcPt(c, platformR, Q), chordA);
    kit.buf('stone', c[0] + 5, c[1] - 5).flatPoly(stage, SH, col('#b5afa3'), 1.5);
    for (let i = 0; i < 14; i++) { const a = arcPt(c, platformR, (i / 14) * Q), b = arcPt(c, platformR, ((i + 1) / 14) * Q), m = ((i + 0.5) / 14) * Q; quad3(buf, [y3(a, 0), y3(b, 0), y3(b, SH), y3(a, SH)], [Math.cos(m), 0, -Math.sin(m)], riseC); }
    K.addPolygon(stage, SH, 'concrete', 'landing');
    const mx = (chordA[0] + chordB[0]) / 2, mz = (chordA[1] + chordB[1]) / 2, len = Math.hypot(chordB[0] - chordA[0], chordB[1] - chordA[1]), rot = Math.atan2(-(chordB[1] - chordA[1]), chordB[0] - chordA[0]), n = Math.SQRT1_2;
    for (const [a, b] of [[[c[0] + 0.1, c[1] - 10.4], chordA], [chordA, chordB], [chordB, [c[0] + 10.2, c[1] - 0.1]]] as [V2, V2][]) {
      kit.segBox('paint', a, b, 0, 1.15, 0.26, navy, 0, 0.12); kit.segBox('stone', a, b, 1.15, 1.2, 0.32, coping, 0, 0.14, 0.5);
      K.addSegment(a, b, 0.3, 1.2, 'concrete', 'oat:mural');
    }
    kit.box('stone', mx - n * 0.02, 2.2, mz + n * 0.02, len - 0.5, 2.1, 0.14, rot, col('#e9e6df'), 0.5);
    if (signs) kit.signQuad(signs.oatMural, mx + n * 0.06, 2.2, mz - n * 0.06, len - 0.6, 2.0, n, -n, false);
    K.addSegment(chordA, chordB, 0.3, 3.2, 'concrete', 'oat:mural');
  }

  // ---------------------------------------------------------------- statue planter: a low bed towards the stage, a higher one behind it with the two trees
  for (const [r0, r1, h, seed] of [[ST.r0, ST.rm, 1.15, 5], [ST.rm, ST.r1, 1.95, 9]] as number[][]) {
    const p = sector(r0, r1, ST.t, Q);
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; kit.segBox('plaster', a, b, 0, h, 0.16, white, 0, 0.05, 0.5); }
    kit.buf('dark', p[0][0], p[0][1]).flatPoly(p, h - 0.08, soil, 1);
    K.addPolygon(p, h, 'concrete', 'oat:planter');
    for (const [x, z] of scatterInPolygon(p, 26, 0.55, seed)) cycad(kit, x, h - 0.1, z, 0.7 + r() * 0.55);
  }
  { const p = arcPt(c, 14.2, ST.t + 0.11); soldier(kit, p[0], 1.9, p[1], Math.PI * 0.85); }
  for (const t of [ST.t + 0.035, Q - 0.03]) { const p = arcPt(c, 14.5, t); kit.addTree('copperpod', p[0], p[1], 1.15); }

  // ---------------------------------------------------------------- the big tree at the east end, in a bed of creepers across two steps
  {
    const t0 = 0.16, t1 = 0.44, r0 = stageR + 3 * tread, r1 = stageR + 5 * tread, h = 5 * riser + 0.14, bed = sector(r0, r1, t0, t1);
    for (let i = 0; i < bed.length; i++) kit.segBox('stone', bed[i], bed[(i + 1) % bed.length], 0, h, 0.2, col('#9a8f7c'), 0, 0.08, 0.5);
    kit.buf('dark', bed[0][0], bed[0][1]).flatPoly(bed, h - 0.05, soil, 1);
    K.addPolygon(bed, h, 'concrete', 'oat:planter');
    for (const [x, z] of scatterInPolygon(bed, 40, 0.42, 31)) cycad(kit, x, h - 0.12, z, 0.45 + r() * 0.25, new THREE.Color(0.95, 1.15, 0.8));
    const p = arcPt(c, (r0 + r1) / 2, (t0 + t1) / 2); kit.addTree('copperpod', p[0], p[1], 1.4);
  }

  // ---------------------------------------------------------------- plaza floor and its outer faces
  const terr = terracePoly();
  {
    const g = new GeoBuffer({ color: true }), one = new THREE.Color(1, 1, 1);
    g.flatPoly(terr, T + 0.004, one, 1);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Q, b = ((i + 1) / 18) * Q, m = (a + b) / 2; quad3(g, [P(R_OUT, a, T - 0.06), P(R_OUT, b, T - 0.06), P(R_OUT, b, T + 0.004), P(R_OUT, a, T + 0.004)], [-Math.cos(m), 0, Math.sin(m)], one); }
    const geo = g.toGeometry(), pos = geo.getAttribute('position'), uv = geo.getAttribute('uv'), q = Math.cos(0.5) / 7.2, w = Math.sin(0.5) / 7.2;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); uv.setXY(i, x * q - z * w, x * w + z * q); }
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: slabTexture(), vertexColors: true, roughness: 0.9, metalness: 0 }));
    m.name = 'oat:plaza'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    kit.group.add(m);
  }
  K.addPolygon(terr, T, 'concrete', 'oat:terrace');
  for (const [pts, seed] of [[EDGE.south, 400], [EDGE.east, 451]] as [V2[], number][]) for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], n = outwardNormal(terr, a, b), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    rubbleWall(kit, a, b, n, 0, T + 0.5, seed + i * 17); kit.segBox('stone', a, b, T + 0.5, T + 0.58, 0.56, coping, -0.24, 0.02, 0.5);
    K.addPolygon(segQuad([a[0] - n[0] * 0.25, a[1] - n[1] * 0.25], [b[0] - n[0] * 0.25, b[1] - n[1] * 0.25], 0.5), 0.58, 'concrete', 'oat:parapet', T);
    for (let s = 0.7; s < len - 0.4; s += 0.8 + r() * 0.5) cycad(kit, a[0] + ((b[0] - a[0]) * s) / len - n[0] * 0.95, T, a[1] + ((b[1] - a[1]) * s) / len - n[1] * 0.95, 1.0 + r() * 0.6);
  }
  // towards the link road: small coursed stone south of z −160.5, plain plaster north of it (camera fit opposite the BE entrance)
  {
    const [w0, w1, w2, w3] = EDGE.west;
    rubbleWall(kit, w1, w2, [-0.998, 0.061], 0, T + 0.02, 468, 0.5, 0.52); rubbleWall(kit, w2, w3, [-0.988, -0.149], 0, T + 0.02, 469, 0.5, 0.52);
    kit.segBox('plaster', w0, w1, 0, T + 0.06, 0.3, col('#d8cfba'), -0.15, 0, 0.5);
    const rb = kit.buf('metal', 3, -157), dk = col('#2d2f32'), a = w0, b = w1, len = Math.hypot(b[0] - a[0], b[1] - a[1]), q = (u: number): V2 => [a[0] + ((b[0] - a[0]) * u) / len + 0.15, a[1] + ((b[1] - a[1]) * u) / len];
    for (const y of [0.15, 0.98]) rb.segBox(q(0), q(len), T + y, T + y + 0.04, 0.04, dk);
    for (let u = 0; u <= len; u += 0.16) rb.wallQuad(q(Math.max(0, u - 0.01)), q(u + 0.01), T + 0.06, T + 1.0, dk, 1, true);
    K.addSegment(q(0), q(len), 0.2, 0.95, 'metal', 'oat:parapet', T);
  }

  // ---------------------------------------------------------------- wall with the painted arches
  const art = new GeoBuffer({ color: true }), WH = 0.92, tile = 4.34;
  /** `pts`: the painted face, seen with the start on the left. */
  const painted = (pts: V2[], tag: string, u0 = 0): void => {
    let s = u0;
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: V2 = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], th = 0.26, back = (p: V2, o: number): V2 => [p[0] - n[0] * o, p[1] - n[1] * o];
      const v = [y3(a, T), y3(b, T), y3(b, T + WH), y3(a, T + WH)].map((p, k) => art.vert(p[0], p[1], p[2], n[0], 0, n[1], (k === 1 || k === 2 ? s + l : s) / tile, k > 1 ? 1 : 0));
      art.quad(v[0], v[1], v[2], v[3]);
      kit.segBox('plaster', back(a, th / 2 + 0.01), back(b, th / 2 + 0.01), T, T + WH, th - 0.02, white, 0, 0.01, 0.5);
      kit.segBox('stone', back(a, th / 2), back(b, th / 2), T + WH, T + WH + 0.07, th + 0.1, coping, 0, 0.03, 0.5);
      K.addPolygon(segQuad(back(a, th / 2), back(b, th / 2), th), WH + 0.07, 'concrete', tag, T);
      s += l;
    }
  };
  const arcPts = (t0: number, t1: number, rr = wallR): V2[] => { const n = Math.ceil((Math.abs(t1 - t0) * rr) / 1.5); return Array.from({ length: n + 1 }, (_, i) => arcPt(c, rr, t0 + ((t1 - t0) * i) / n)); };
  const gw = gateHalf / wallR, pw = 1.9 / wallR, west = (76 * Math.PI) / 180, bedL = arcPts(west, gate + gw + pw);
  painted(bedL, 'planter');
  painted(arcPts(gate - gw - pw, (13 * Math.PI) / 180), 'planter', 2);
  painted([[4.82, -137.3], [4.82, -139.3], [3.72, -146.5], [3.1, -151.8]], 'oat:parapet', 1);
  {
    const m = new THREE.Mesh(art.toGeometry(), new THREE.MeshStandardMaterial({ map: archTexture(), vertexColors: true, roughness: 0.86, metalness: 0 }));
    m.name = 'oat:arches'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    kit.group.add(m);
  }
  // the bed behind it, up to MRD's plinth and the outside stair; tanks in a wire cage, potted palms. (u, o) as in mrdShell.ts, theatre side
  {
    const uo = (u: number, o: number): V2 => [15 + 0.9104 * u - 0.4138 * o, -154 + 0.4138 * u + 0.9104 * o], rot = Math.atan2(-0.4138, 0.9104);
    const t1 = (53 * Math.PI) / 180, bed: V2[] = [...arcPts(west, t1, wallR + 0.2), uo(9.2, 1.5), uo(4.2, 0.4), uo(0.2, 0.4), [12.9, -154.3]], e = bed.findIndex((p) => p[0] === uo(9.2, 1.5)[0]);
    kit.buf('dark', 18, -148).flatPoly(bed, T + 0.8, soil, 1);
    K.addPolygon(bed, 0.8, 'concrete', 'planter', T);
    kit.segBox('plaster', bed[bed.length - 1], bedL[0], T, T + 0.9, 0.24, white, 0, 0.05, 0.5);
    kit.segBox('stone', bed[e - 1], bed[e], T, T + 0.86, 0.3, col('#8c877d'), 0, 0.05, 0.5);
    const cage = (x: number, z: number) => { const u = (x - 15) * 0.9104 + (z + 154) * 0.4138, o = -(x - 15) * 0.4138 + (z + 154) * 0.9104; return u > 5.6 && u < 9.3 && o > 2.1 && o < 4.7; };
    for (const [x, z] of scatterInPolygon(bed, 46, 1.05, 17, cage)) (r() < 0.55 ? pottedPlant(kit, x, T + 0.8, z, 0.75 + r() * 0.35) : cycad(kit, x, T + 0.76, z, 0.9 + r() * 0.6));
    const y0 = T + 0.8, h = 1.75, m = kit.buf('metal', 20, -148), bk = col('#26292b'), cs: V2[] = [uo(5.9, 2.4), uo(9.0, 2.4), uo(9.0, 4.4), uo(5.9, 4.4)];
    cs.forEach((p, i) => {
      const q = cs[(i + 1) % 4], mid: V2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      m.box(p[0], y0 + h / 2, p[1], 0.06, h, 0.06, rot, bk); if (i % 2 === 0) m.box(mid[0], y0 + h / 2, mid[1], 0.05, h, 0.05, rot, bk);
      for (const y of [0.05, h * 0.55, h]) m.beam([p[0], y0 + y, p[1]], [q[0], y0 + y, q[1]], 0.05, 0.05, bk);
    });
    for (const u of [6.75, 8.15]) { // blue-grey sectional tanks with a ribbed lid
      const p = uo(u, 3.4); kit.box('paint', p[0], y0 + 0.62, p[1], 1.3, 1.24, 1.5, rot, col('#9db4bd'), 0.5); kit.box('paint', p[0], y0 + 1.28, p[1], 1.36, 0.08, 1.56, rot, col('#b3c6cc'), 0.5);
      for (const f of [-0.42, 0, 0.42]) { const q = uo(u + f, 4.17); kit.box('paint', q[0], y0 + 0.62, q[1], 0.06, 1.2, 0.05, rot, col('#8aa2ac')); }
    }
    K.addPolygon(cs, 2.55, 'metal', 'mrd:solid', T);
  }

  // ---------------------------------------------------------------- gate: two stone planters with rows of pots, then the garden
  for (const s of [-1, 1]) {
    const t = gate + s * (gw + pw / 2), p = arcPt(c, wallR + 0.35, t), h = 1.05, tx = -Math.sin(t), tz = -Math.cos(t), rot = Math.atan2(-tz, tx), w = 1.9, d = 1.35, nx = Math.cos(t), nz = -Math.sin(t);
    const at = (a: number, b: number): V2 => [p[0] + tx * a + nx * b, p[1] + tz * a + nz * b];
    for (const [a, b, n] of [[at(-w / 2, -d / 2), at(w / 2, -d / 2), [-nx, -nz]], [at(-w / 2, d / 2), at(w / 2, d / 2), [nx, nz]], [at(-w / 2, -d / 2), at(-w / 2, d / 2), [-tx, -tz]], [at(w / 2, -d / 2), at(w / 2, d / 2), [tx, tz]]] as [V2, V2, V2][]) rubbleWall(kit, a, b, n, T, T + h - 0.08, 700 + s * 3 + Math.round(a[0]), 0.3, 0.42);
    kit.box('stone', p[0], T + h, p[1], w + 0.16, 0.12, d + 0.16, rot, col('#a89f92'), 0.5); kit.box('dark', p[0], T + h + 0.065, p[1], w - 0.4, 0.012, d - 0.4, rot, col('#51382a'));
    K.addPolygon([at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)], h + 0.06, 'concrete', 'planter', T);
    for (let k = 0; k < 4; k++) { const q = at(-0.68 + k * 0.45, (k % 2 ? 0.2 : -0.2)); kit.buf('dark', q[0], q[1]).cylinder(q[0], T + h + 0.06, q[1], 0.15, 0.24, 8, k % 3 ? col('#26282a') : clay); cycad(kit, q[0], T + h + 0.28, q[1], 0.42 + r() * 0.12, new THREE.Color(0.9, 1.12, 0.8)); }
  }
  const beds: V2[][] = [
    [[26.6, -142.6], [28.9, -145.6], [31.4, -143.6], [28.4, -141.4]],
    [[29.6, -138.9], [33.6, -142.3], [36.4, -141.2], [34.4, -135.4], [32.4, -135.0]],
    [[28.0, -136.7], [30.6, -132.4], [31.7, -127.4], [33.8, -125.0], [33.2, -130.6], [32.4, -132.4], [29.8, -137.2]],
    [[38.6, -124.9], [43.6, -125.4], [41.0, -133.4], [38.6, -132.6]],
  ];
  beds.forEach((b, i) => {
    kit.buf('dark', b[0][0], b[0][1]).flatPoly(b, T + 0.07, soil, 1);
    for (let k = 0; k < b.length; k++) kit.segBox('stone', b[k], b[(k + 1) % b.length], T, T + 0.1, 0.14, col('#8f8a80'), 0, 0.04, 0.5);
    for (const [x, z] of scatterInPolygon(b, 60, 0.62, 90 + i)) cycad(kit, x, T + 0.03, z, 0.75 + r() * r() * 1.15, r() < 0.25 ? new THREE.Color(1.25, 1.2, 0.55) : undefined);
    for (let k = 0; k < b.length; k++) { const p = b[k], q = b[(k + 1) % b.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let s = 0.4; s < l - 0.3; s += 0.62 + r() * 0.5) if (r() < 0.55) { const f = s / l; pottedPlant(kit, p[0] + (q[0] - p[0]) * f, T + 0.02, p[1] + (q[1] - p[1]) * f, 0.6 + r() * 0.25); } }
  });
  for (const [x, z] of [[41.55, -139.75], [40.75, -138.75]] as V2[]) { condenser(kit, [x, z], T, Math.atan2(-0.78, -0.62), [-0.783, -0.622], 1.3); K.addCircle(x, z, 0.5, 1.4, 'metal', 'prop', T); }
  heliconiaRow(kit, [30.4, -138.9], [34.2, -136.4], T + 0.1, 0.8, 0.55);
  for (const [x, z, k] of [[24.9, -142.9, 0.62], [30.9, -139.6, 0.85], [31.7, -133.6, 0.8]]) kit.addTree('champa', x, z, k); // Indian almonds in the photos: tiers of large leaves
  kit.addTree('palm', 32.3, -129.2, 0.6); kit.addTree('rain', 40.6, -128.6, 0.8);
  // hose left lying on the path
  { const b = kit.buf('metal', 28, -139); let a: P3 | null = null; for (let i = 0; i <= 74; i++) { const f = i / 74, w = f * Math.PI * 7, x = 26.6 + f * 6.6 + Math.sin(w) * 0.62, z = -140.1 - f * 0.4 + (f > 0.55 ? (f - 0.55) * 9 : 0) + Math.cos(w * 1.1) * 0.5, p: P3 = [x, T + 0.045, z]; if (a) b.beam(a, p, 0.032, 0.032, col('#8f949a')); a = p; } }

  // ---------------------------------------------------------------- ramp from PES University Rd, stone cheeks both sides
  {
    const { l0, r0, l1, r1 } = RAMP, n = 7, mix = (a: V2, b: V2, f: number): V2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], rb = kit.buf('stone', 36, -125), len = Math.hypot(l1[0] - l0[0], l1[1] - l0[1]);
    for (let i = 0; i < n; i++) { const f = i / n, g = (i + 1) / n; quad3(rb, [y3(mix(l0, l1, f), T * f + 0.02), y3(mix(r0, r1, f), T * f + 0.02), y3(mix(r0, r1, g), T * g + 0.02), y3(mix(l0, l1, g), T * g + 0.02)], [0, Math.cos(Math.atan(T / len)), Math.sin(Math.atan(T / len))], col('#b4aea2').multiplyScalar(0.96 + (i % 2) * 0.05), 1.5); }
    K.addRamp([l0, r0, r1, l1], mix(l0, r0, 0.5), mix(l1, r1, 0.5), 0, T, 'concrete', 'ramp');
    const e = 0.3; // the cheeks stand on the terrace side of the edge
    for (const [a, b, s] of [[mix(l0, l1, 0.277), l1, -1], [mix(r0, r1, 0.262), r1, 1]] as [V2, V2, number][]) {
      rubbleWall(kit, a, b, [-s * 0.98, s * 0.2], 0, T + 0.42, 520 + s, 0.4, 0.6);
      K.addPolygon(segQuad([a[0] + s * e / 2, a[1]], [b[0] + s * e / 2, b[1]], e), 0.42, 'concrete', 'oat:parapet', T);
    }
  }

  // ---------------------------------------------------------------- lamp post in front of the gate (March 2026): black round base, gilt column, green shaft
  {
    const p = arcPt(c, 22.6, gate - 0.03), b = kit.buf('polished', p[0], p[1]), g = kit.buf('metal', p[0], p[1]), gold = col('#a58a4e'), dk = col('#6f5a2c'), green = col('#5d7570');
    // measured against the presenter beside it (3:22): base 0.95 m across, gilt part 1.1 m high, shaft 0.2 m
    b.cylinder(p[0], T, p[1], 0.5, 0.2, 28, col('#2a2c2e')); b.cylinder(p[0], T + 0.2, p[1], 0.27, 0.09, 20, col('#34373a')); b.cylinder(p[0], T + 0.29, p[1], 0.23, 0.12, 20, col('#d8d3c6'));
    let y = T + 0.41;
    for (const [rr, h, k] of [[0.2, 0.05, 0], [0.165, 0.06, 1], [0.185, 0.07, 0], [0.135, 0.08, 1], [0.125, 0.2, 0], [0.155, 0.035, 1], [0.135, 0.15, 0], [0.16, 0.035, 1], [0.12, 0.12, 0], [0.145, 0.12, 0], [0.12, 0.035, 1], [0.105, 0.2, 0], [0.14, 0.04, 1], [0.165, 0.045, 0], [0.18, 0.03, 0]]) { g.cylinder(p[0], y, p[1], rr, h, 16, k ? dk : gold); y += h; }
    g.cylinder(p[0], y, p[1], 0.12, 0.3, 14, green); g.cylinder(p[0], y + 0.3, p[1], 0.14, 0.04, 14, green); g.cylinder(p[0], y + 0.34, p[1], 0.095, 5.4, 12, green); g.cylinder(p[0], y + 5.74, p[1], 0.14, 0.06, 12, green); g.cylinder(p[0], y + 5.8, p[1], 0.07, 0.2, 10, green);
    K.addCircle(p[0], p[1], 0.5, 0.2, 'concrete', 'planter', T); K.addCircle(p[0], p[1], 0.24, 7, 'metal', 'lamp', T);
  }

  // ---------------------------------------------------------------- General Stores: dark green kiosk with rolled-down shutters under a wide flat roof (March 2026)
  {
    const a: V2 = [3.7, -152.3], b: V2 = [9.2, -153.1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), u: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], o: V2 = [-u[1], u[0]], rot = Math.atan2(-u[1], u[0]), D = 3.6, m: V2 = [(a[0] + b[0]) / 2 - o[0] * D / 2, (a[1] + b[1]) / 2 - o[1] * D / 2];
    const green = col('#26372f'), dark = col('#141a18'), f = (s: number, q: number): V2 => [a[0] + u[0] * s + o[0] * q, a[1] + u[1] * s + o[1] * q];
    kit.box('paint', m[0], T + 1.4, m[1], len, 2.8, D, rot, dark);
    kit.box('paint', m[0] + o[0] * 0.45, T + 3.0, m[1] + o[1] * 0.45, len + 1.6, 0.46, D + 1.5, rot, green); kit.box('paint', m[0] + o[0] * 0.45, T + 2.74, m[1] + o[1] * 0.45, len + 0.9, 0.1, D + 0.8, rot, col('#3a4d44'));
    for (let k = 0; k < 2; k++) for (let j = 0; j < 17; j++) { const p = f(len * (0.27 + k * 0.46), 0.02); kit.box('metal', p[0], T + 0.1 + j * 0.15, p[1], len * 0.42, 0.115, 0.06, rot, col('#1c2a25')); }
    for (const s of [0.05, len * 0.5, len - 0.05]) { const p = f(s, 0.03); kit.box('paint', p[0], T + 1.35, p[1], 0.24, 2.7, 0.12, rot, col('#1a211e')); }
    if (signs) { const p = f(len * 0.42, 1.24); kit.signQuad(signs.generalStores, p[0], T + 3.0, p[1], 1.9, 0.36, o[0], o[1], false); }
    K.addPolygon([f(0, 0), f(len, 0), f(len, -D), f(0, -D)], 3.2, 'metal', 'building', T);
  }
}

/** Large outdoor condenser: two fans one above the other. */
function condenser(kit: WorldKit, p: V2, y: number, rot: number, n: V2, h: number): void {
  kit.box('white', p[0], y + 0.08 + h / 2, p[1], 1.0, h, 0.42, rot, col('#d9d9d4'), 0.5);
  for (const f of [0.28, 0.74]) { kit.box('dark', p[0] + n[0] * 0.215, y + 0.08 + h * f, p[1] + n[1] * 0.215, 0.52, 0.52, 0.01, rot, col('#5e6366')); kit.box('dark', p[0] + n[0] * 0.222, y + 0.08 + h * f, p[1] + n[1] * 0.222, 0.16, 0.16, 0.01, rot, col('#c9c9c4')); }
}

/** Bronze soldier with helmet, pack and rifle on a low block: a plain figure, it stands half hidden under the trees. */
function soldier(kit: WorldKit, x: number, y: number, z: number, yaw: number): void {
  const b = kit.buf('metal', x, z), c = col('#2e2a24'), s = Math.sin(yaw), q = Math.cos(yaw), at = (r: number, f: number): V2 => [x + q * r + s * f, z - s * r + q * f];
  kit.box('stone', x, y + 0.12, z, 0.8, 0.36, 0.8, yaw, col('#6f6a62'), 0.5); y += 0.3;
  for (const e of [-1, 1]) { const p = at(e * 0.11, e * 0.05); b.cylinder(p[0], y, p[1], 0.075, 0.5, 8, c); b.cylinder(p[0], y + 0.48, p[1], 0.095, 0.42, 8, c); kit.box('metal', p[0], y + 0.05, p[1], 0.12, 0.1, 0.28, yaw, c); }
  b.cylinder(x, y + 0.86, z, 0.17, 0.2, 10, c); b.cylinder(x, y + 1.04, z, 0.2, 0.4, 10, c); b.cylinder(x, y + 1.42, z, 0.065, 0.12, 8, c); b.cylinder(x, y + 1.5, z, 0.1, 0.17, 10, c); b.cylinder(x, y + 1.62, z, 0.15, 0.05, 12, c); b.cylinder(x, y + 1.66, z, 0.125, 0.09, 12, c);
  { const p = at(0, -0.25); kit.box('metal', p[0], y + 1.2, p[1], 0.34, 0.46, 0.2, yaw, c); }
  for (const e of [-1, 1]) { const a = at(e * 0.24, 0), m = at(e * 0.27, 0.06), h = at(e * 0.08, 0.27); b.beam([a[0], y + 1.38, a[1]], [m[0], y + 1.08, m[1]], 0.1, 0.1, c); b.beam([m[0], y + 1.08, m[1]], [h[0], y + 1.12, h[1]], 0.085, 0.085, c); }
  { const g0 = at(0.26, 0.24), g1 = at(-0.3, 0.3); b.beam([g0[0], y + 0.88, g0[1]], [g1[0], y + 1.44, g1[1]], 0.05, 0.05, c); }
}

/** Plan rectangle of thickness `t` centred on segment a→b. */
function segQuad(a: V2, b: V2, t: number): V2[] {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * t * 0.5, nz = (dx / l) * t * 0.5;
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
}
