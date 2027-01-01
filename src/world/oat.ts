import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { pointInPoly, rng, scatterInPolygon } from './geom';
import { col, type WorldKit } from './kit';
import { DIP_FOOT, DIP_NORTH } from './dip';
import { creepers, cycad, heliconiaRow, mixedBed } from './landscape';
import { pesRdZ, roadDipY, type V2 } from './layout';
import { placed } from './raise';
import { arcPt, outwardNormal, pottedPlant, quad3, rubbleWall, type P3 } from './shapes';
import type { SignUVs } from './signs';
import { broadleafGeometry, foliageMaterial, frondShrubGeometry, heliconiaGeometry, leafyShrubGeometry } from './vegetation/shrubs';

/**
 * Open Air Theatre between the MRD block and PES University Rd (OSM: a quarter disc with its corner at the road junction).
 *
 * Sources: gjbx_cFQAKKwyeWY 3:14–3:38 (March 2026), gjb_tour 11:56–12:12 (2024/25), tour 6:36 (2025, from GJB's
 * colonnade), mrdbe_cWKYL-ruQ_E 2:28–2:52 (August 2021, from the stage).
 *  - eight wide concrete steps of about 0.22 m (the camera at chest height on the stage looks edge-on at the upper ones)
 *    go up from the stage ring to a flat plaza at MRD's ground-floor level, 1.8 m; nothing stands on their edge
 *  - the wall with the painted arches is at the BACK of the plaza and holds a planted bed; it runs on along the link road
 *  - a gate between two stone planters leads into the garden in front of MRD's MCA door; between dry stone planters steps come up from the road
 *  - statue planter with two trees at the west end of the steps, one big tree in the steps at the east end
 *  - new in 2026: the tall lamp post on a black round base, the dark green General Stores kiosk at the west end
 * PES University Rd falls along its south side (layout ROAD_DIP, world/dip.ts): the theatre and the way to it stay at 0 on a retaining wall, the garden's front
 * steps down to the road in terraces (tour 6:36–6:45: low coursed walls with planting one behind the other, a stair between them). Ours: how deep they are.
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
const STEPS = DIP_NORTH.stair, PATH = DIP_NORTH.path;
/** Edges of the terrace towards the roads, by name. */
const EDGE = { south: DIP_NORTH.garden, east: DIP_NORTH.east, west: [[2.6, -168.5], [2.65, -160.5], [3.5, -146.5], [4.6, -139.2]] as V2[] };

function terracePoly(): V2[] {
  const arc: V2[] = [];
  for (let i = 17; i >= 2; i--) arc.push(arcPt(C0, R_OUT, (i / 18) * Q));
  return [
    ...EDGE.south, STEPS.l[1], STEPS.r[1], ...EDGE.east,
    [40.9, -137.6], [43.6, -141.0], [39.8, -142.75], [37.0, -144.0], // MRD's south-east tower and the MCA door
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

/** Cast concrete floor (3:31–3:36): slabs of 1.2 m with thin joints, warm grey, damp and worn patches, cracks; 7.2 m a side. */
function slabTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(4711), k = S / 6;
  c.width = c.height = S;
  for (let i = 0; i < 36; i++) { const v = 172 + r() * 12; g.fillStyle = `rgb(${v},${v - 6},${v - 17})`; g.fillRect((i % 6) * k, Math.floor(i / 6) * k, k + 1, k + 1); }
  const blot = (n: number, q0: number, q1: number, rgb: string, a0: number, a1: number) => { for (let i = 0; i < n; i++) { const x = r() * S, y = r() * S, q = q0 + r() * r() * (q1 - q0), a = a0 + r() * (a1 - a0); for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { if (x + dx + q < 0 || x + dx - q > S || y + dy + q < 0 || y + dy - q > S) continue; const f = g.createRadialGradient(x + dx, y + dy, q * 0.2, x + dx, y + dy, q); f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(x + dx - q, y + dy - q, 2 * q, 2 * q); } } };
  blot(80, 30, 190, '92,86,75', 0.08, 0.3); for (let i = 0; i < 16; i++) { let x = r() * S, y = r() * S; for (let j = 0; j < 26; j++) { x = (x + (r() - 0.5) * 54 + S) % S; y = (y + (r() - 0.5) * 40 + S) % S; const q = 4 + r() * 15; g.fillStyle = `rgba(78,73,63,${0.05 + r() * 0.13})`; g.beginPath(); g.ellipse(x, y, q * (1 + r()), q * 0.7, r() * 3, 0, 6.3); g.fill(); } } blot(60, 20, 150, '205,200,188', 0.06, 0.2); blot(7, 18, 60, '140,100,66', 0.05, 0.16);
  for (let i = 0; i < 24000; i++) { const v = r() < 0.6 ? 90 : 215; g.fillStyle = `rgba(${v},${v - 4},${v - 10},${0.05 + r() * 0.12})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) for (const v of [0, 1]) { g.strokeStyle = 'rgba(84,77,66,0.5)'; g.lineWidth = 2; g.beginPath(); if (v) { g.moveTo(i * k + 2, 0); g.lineTo(i * k + 2, S); } else { g.moveTo(0, i * k + 2); g.lineTo(S, i * k + 2); } g.stroke(); }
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
    const g = new GeoBuffer({ color: true }), one = new THREE.Color(1, 1, 1), B = 9, E = 0.022;
    const face = (p: P3[], n: P3, u0: number, u1: number, v0: number, v1: number, q: number): void => {
      const c0 = one.clone().multiplyScalar(q), v = p.map((a, k) => g.vert(a[0], a[1], a[2], n[0], n[1], n[2], k === 1 || k === 2 ? u1 : u0, k > 1 ? v1 : v0, c0)), e = new THREE.Vector3(...p[1]).sub(new THREE.Vector3(...p[0])).cross(new THREE.Vector3(...p[2]).sub(new THREE.Vector3(...p[0])));
      if (e.x * n[0] + e.y * n[1] + e.z * n[2] > 0) g.quad(v[0], v[1], v[2], v[3]); else g.quad(v[0], v[3], v[2], v[1]);
    };
    for (let k = 0; k < tiers; k++) {
      const r0 = stageR + k * tread, r1 = r0 + tread, y0 = k * riser, y1 = y0 + riser, t1 = k < 6 ? ST.t : Q, n = Math.ceil((t1 * r1) / 1.1), band = (k % 3) / 6, o = r() * 5;
      for (let i = 0; i < n; i++) {
        const f = (t1 * i) / n, h = (t1 * (i + 1)) / n, m = (f + h) / 2, nx = -Math.cos(m), nz = Math.sin(m), u0 = o + (f * r0) / B, u1 = o + (h * r0) / B, q = 0.96 + r() * 0.06;
        face([P(r0 + E, f, y1), P(r0 + E, h, y1), P(r1, h, y1), P(r1, f, y1)], [0, 1, 0], u0, u1, 0.5 + band + 0.004, 0.5 + band + 1 / 6 - 0.004, q);
        face([P(r0, f, y0), P(r0, h, y0), P(r0, h, y1 - E), P(r0, f, y1 - E)], [nx, 0, nz], u0, u1, band + 0.004, band + 1 / 6 - 0.004, q);
        face([P(r0, f, y1 - E), P(r0, h, y1 - E), P(r0 + E, h, y1), P(r0 + E, f, y1)], [nx * 0.71, 0.71, nz * 0.71], u0, u1, 0.5 + band + 0.004, 0.5 + band + 0.012, q * 0.97); // the nosing, worn round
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
    const E = 0.02, inn: V2[] = [chordB, arcPt(c, platformR - E, 0), ...Array.from({ length: 13 }, (_, i) => arcPt(c, platformR - E, ((i + 1) / 14) * Q)), arcPt(c, platformR - E, Q), chordA];
    kit.buf('stone', c[0] + 5, c[1] - 5).flatPoly(inn, SH, col('#b5afa3'), 1.5);
    for (let i = 0; i < 14; i++) { const a = arcPt(c, platformR, (i / 14) * Q), b = arcPt(c, platformR, ((i + 1) / 14) * Q), m = ((i + 0.5) / 14) * Q; quad3(buf, [y3(a, 0), y3(b, 0), y3(b, SH - E), y3(a, SH - E)], [Math.cos(m), 0, -Math.sin(m)], riseC); quad3(buf, [y3(a, SH - E), y3(b, SH - E), y3(arcPt(c, platformR - E, ((i + 1) / 14) * Q), SH), y3(arcPt(c, platformR - E, (i / 14) * Q), SH)], [Math.cos(m) * 0.71, 0.71, -Math.sin(m) * 0.71], col('#b5afa3')); }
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
    const geo = g.toGeometry(), pos = geo.getAttribute('position'), uv = geo.getAttribute('uv'), q = Math.cos(0.5) / 7.2, w = Math.sin(0.5) / 7.2; // 7.2 m a side
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); uv.setXY(i, x * q - z * w, x * w + z * q); }
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: slabTexture(), vertexColors: true, roughness: 0.9, metalness: 0 }));
    m.name = 'oat:plaza'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    kit.group.add(m);
  }
  K.addPolygon(terr, T, 'concrete', 'oat:terrace');
  for (const [pts, seed] of [[EDGE.south, 400], [EDGE.east, 451]] as [V2[], number][]) for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], n = outwardNormal(terr, a, b), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    placed(() => rubbleWall(kit, a, b, n, 0, T + 0.5, seed + i * 17)); kit.segBox('stone', a, b, T + 0.5, T + 0.58, 0.56, coping, -0.24, 0.02, 0.5);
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
  const gw = gateHalf / wallR, pw = 1.9 / wallR, west = (63 * Math.PI) / 180, bedL = arcPts(west, gate + gw + pw);
  painted(bedL, 'planter');
  painted(arcPts(gate - gw - pw, (13 * Math.PI) / 180), 'planter', 2);
  painted([[4.82, -137.3], [4.82, -139.3], [3.72, -146.5], [3.1, -151.8]], 'oat:parapet', 1);
  kit.segBox('plaster', [4.69, -137.28], [4.69, -138.3], T - riser - 0.05, T, 0.24, white, 0, 0, 0.5); // (the last but one step is a riser lower than the parapet's foot)
  {
    const m = new THREE.Mesh(art.toGeometry(), new THREE.MeshStandardMaterial({ map: archTexture(), vertexColors: true, roughness: 0.86, metalness: 0 }));
    m.name = 'oat:arches'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    kit.group.add(m);
  }
  // the bed behind it, up to MRD's plinth and the outside stair; potted palms. (u, o) as in mrdShell.ts, theatre side
  {
    const uo = (u: number, o: number): V2 => [15 + 0.9104 * u - 0.4138 * o, -154 + 0.4138 * u + 0.9104 * o];
    const t1 = (53 * Math.PI) / 180, bed: V2[] = [...arcPts(west, t1, wallR + 0.2), uo(9.9, 3.9), uo(5.9, 3.9)], n = bed.length;
    kit.buf('dark', 18, -148).flatPoly(bed, T + 0.8, soil, 1);
    K.addPolygon(bed, 0.8, 'concrete', 'planter', T);
    for (const [a, b] of [[bed[n - 1], bed[0]], [bed[n - 3], bed[n - 2]], [bed[n - 2], bed[n - 1]]] as [V2, V2][]) kit.segBox('plaster', a, b, T, T + 0.86, 0.2, white, 0, 0.05, 0.5);
    for (const [x, z] of scatterInPolygon(bed, 26, 0.85, 17)) (r() < 0.6 ? pottedPlant(kit, x, T + 0.8, z, 0.7 + r() * 0.3) : cycad(kit, x, T + 0.76, z, 0.7 + r() * 0.5));
  }

  // ---------------------------------------------------------------- gate: two stone planters with rows of pots, then the garden
  for (const s of [-1, 1]) {
    const t = gate + s * (gw + pw / 2), p = arcPt(c, wallR + 0.35, t), h = 1.05, tx = -Math.sin(t), tz = -Math.cos(t), rot = Math.atan2(-tz, tx), w = 1.9, d = 1.35, nx = Math.cos(t), nz = -Math.sin(t);
    const at = (a: number, b: number): V2 => [p[0] + tx * a + nx * b, p[1] + tz * a + nz * b];
    for (const [a, b, n] of [[at(-w / 2, -d / 2), at(w / 2, -d / 2), [-nx, -nz]], [at(-w / 2, d / 2), at(w / 2, d / 2), [nx, nz]], [at(-w / 2, -d / 2), at(-w / 2, d / 2), [-tx, -tz]], [at(w / 2, -d / 2), at(w / 2, d / 2), [tx, tz]]] as [V2, V2, V2][]) rubbleWall(kit, a, b, n, T, T + h - 0.08, 700 + s * 3 + Math.round(a[0]), 0.3, 0.42);
    kit.box('stone', p[0], T + h, p[1], w + 0.16, 0.12, d + 0.16, rot, col('#a89f92'), 0.5); kit.box('dark', p[0], T + h + 0.065, p[1], w - 0.4, 0.012, d - 0.4, rot, col('#51382a'));
    K.addPolygon([at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2)], h + 0.06, 'concrete', 'planter', T);
    for (let k = 0; k < 6; k++) { const q = at(-0.75 + k * 0.3, (r() - 0.5) * 0.12); kit.buf('dark', q[0], q[1]).cylinder(q[0], T + h + 0.06, q[1], 0.12, 0.2, 8, col('#26282a')); cycad(kit, q[0], T + h + 0.24, q[1], 0.34 + r() * 0.1, new THREE.Color(0.9, 1.12, 0.8)); }
  }
  // the garden (3:14–3:21): planted chest-high on both sides of one narrow path, pots along its edges
  const paths: V2[][] = [
    [[25.2, -139.2], [28.6, -139.2], [30.7, -136.7], [33.6, -134.4], [35.9, -135.4], [37.7, -139.2], [38.2, -143.6]], // gate → MCA door
    [[35.0, -132.1], [34.9, -134.4]], // from the steps
    [[27.0, -139.6], [25.9, -142.4], [23.4, -145.2]], // to the broad steps
  ];
  const beds: V2[][] = [
    [[27.2, -143.9], [35.4, -140.5], [36.7, -140.9], [36.7, -139.4], [35.2, -136.4], [33.7, -135.5], [31.4, -137.5], [29.3, -140.0], [27.3, -141.6]],
    [[27.9, -136.9], [30.5, -132.4], [31.4, -127.6], [33.6, -126.7], [32.8, -130.6], [32.7, -133.0], [32.1, -134.3], [29.9, -136.2], [28.7, -137.6]],
    [[38.5, -126.7], [44.2, -127.1], [41.4, -135.6], [40.4, -137.7], [38.7, -138.6], [37.1, -134.6], [37.5, -131.2]],
  ];
  garden(kit, beds, paths, T + 0.07, soil);
  creepers(kit, [28.6, -143.4], [35.5, -140.62], T + 0.1, T + 2.5, 1, 0.16, (s) => s < 2.6 || s > 5.2);
  for (const [x, z] of [[41.55, -139.75], [40.75, -138.75]] as V2[]) { condenser(kit, [x, z], T, Math.atan2(-0.78, -0.62), [-0.783, -0.622], 1.3, signs?.acFan); K.addCircle(x, z, 0.5, 1.4, 'metal', 'prop', T); }
  for (const [x, z, k] of [[22.5, -143.1, 0.62], [30.9, -139.6, 0.85], [31.7, -133.6, 0.8]]) kit.addTree('champa', x, z, k); // Indian almonds in the photos: tiers of large leaves
  trunkVine(kit, 31.7, -133.6, T + 0.2, T + 3.0, 0.2, 34); trunkVine(kit, 30.9, -139.6, T + 0.2, T + 2.4, 0.2, 26);
  kit.addTree('palm', 32.3, -129.2, 0.6); kit.addTree('rain', 40.6, -128.6, 0.8);
  // hose left lying on the path
  { const b = kit.buf('metal', 28, -139); let a: P3 | null = null; for (let i = 0; i <= 74; i++) { const f = i / 74, w = f * Math.PI * 7, x = 26.6 + f * 6.6 + Math.sin(w) * 0.62, z = -140.1 - f * 0.4 + (f > 0.55 ? (f - 0.55) * 9 : 0) + Math.cos(w * 1.1) * 0.5, p: P3 = [x, T + 0.045, z]; if (a) b.beam(a, p, 0.032, 0.032, col('#8f949a')); a = p; } }

  placed(() => roadSide(kit, coping, soil));

  // ---------------------------------------------------------------- lamp post in front of the gate (March 2026): black round base, gilt column, green shaft
  {
    const p = arcPt(c, 22.6, gate - 0.03), b = kit.buf('polished', p[0], p[1]), g = kit.buf('metal', p[0], p[1]), gold = col('#a58a4e'), dk = col('#6f5a2c'), green = col('#5d7570');
    // measured against the presenter beside it (3:22): base 0.95 m across, gilt part 1.1 m high, shaft 0.2 m
    b.cylinder(p[0], T, p[1], 0.5, 0.2, 28, col('#2a2c2e')); b.cylinder(p[0], T + 0.2, p[1], 0.27, 0.09, 20, col('#34373a')); b.cylinder(p[0], T + 0.29, p[1], 0.23, 0.12, 20, col('#d8d3c6'));
    let y = T + 0.41;
    for (const [rr, h, k] of [[0.2, 0.05, 0], [0.165, 0.06, 1], [0.185, 0.07, 0], [0.135, 0.08, 1], [0.125, 0.2, 0], [0.155, 0.035, 1], [0.135, 0.15, 0], [0.16, 0.035, 1], [0.12, 0.12, 0], [0.145, 0.12, 0], [0.12, 0.035, 1], [0.105, 0.2, 0], [0.14, 0.04, 1], [0.165, 0.045, 0], [0.18, 0.03, 0]]) { g.cylinder(p[0], y, p[1], rr, h, 16, k ? dk : gold); y += h; }
    g.cylinder(p[0], y, p[1], 0.12, 0.3, 14, green); g.cylinder(p[0], y + 0.3, p[1], 0.14, 0.04, 14, green); g.cylinder(p[0], y + 0.34, p[1], 0.095, 5.4, 12, green); g.cylinder(p[0], y + 5.74, p[1], 0.14, 0.06, 12, green); g.cylinder(p[0], y + 5.8, p[1], 0.07, 0.2, 10, green);
    K.addCircle(p[0], p[1], 0.5, 0.2, 'concrete', 'planter', T); K.addCircle(p[0], p[1], 0.24, 7, 'metal', 'lamp', T);
    // its top is cut off in every frame: three opal globes with white shades on short arms, in keeping with the gilt column
    const h = y + 5.95, e = kit.buf('emissive', p[0], p[1]), w3 = kit.buf('white', p[0], p[1]);
    for (let i = 0; i < 3; i++) {
      const w = 0.4 + (i * Math.PI * 2) / 3, q = (o: number, yy: number): P3 => [p[0] + Math.cos(w) * o, yy, p[1] + Math.sin(w) * o];
      g.beam(q(0.05, h - 0.35), q(0.42, h - 0.2), 0.05, 0.05, green); g.beam(q(0.42, h - 0.22), q(0.5, h), 0.045, 0.045, green); const f = q(0.5, 0); g.cylinder(f[0], h, f[2], 0.09, 0.07, 10, gold);
      for (let k = 0; k < 6; k++) { const a0 = -1.2 + (k * 2.5) / 6, a1 = -1.2 + ((k + 1) * 2.5) / 6, R = 0.19; (k < 3 ? e : w3).cylinder(f[0], h + 0.25 + Math.sin(a0) * R, f[2], Math.cos(a0) * R, (Math.sin(a1) - Math.sin(a0)) * R + 0.001, 14, col('#f3efe4'), k === 5, Math.cos(a1) * R); }
    }
    kit.lampPoints.push(new THREE.Vector3(p[0], h + 0.1, p[1]));
  }

  // ---------------------------------------------------------------- General Stores: dark green kiosk with rolled-down shutters under a wide flat roof (March 2026)
  {
    const a: V2 = [12.6, -148.9], b: V2 = [19.0, -150.45], len = Math.hypot(b[0] - a[0], b[1] - a[1]), u: V2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], o: V2 = [-u[1], u[0]], rot = Math.atan2(-u[1], u[0]), D = 3.9, m: V2 = [(a[0] + b[0]) / 2 - o[0] * D / 2, (a[1] + b[1]) / 2 - o[1] * D / 2];
    const green = col('#26372f'), dark = col('#141a18'), f = (s: number, q: number): V2 => [a[0] + u[0] * s + o[0] * q, a[1] + u[1] * s + o[1] * q];
    kit.box('paint', m[0], T + 1.4, m[1], len, 2.8, D, rot, dark);
    { const q = f(len / 2 - 0.75, -D / 2 + 0.4); kit.box('paint', q[0], T + 3.0, q[1], len + 1.5, 0.46, D + 0.8, rot, green); kit.box('paint', q[0], T + 2.74, q[1], len + 0.9, 0.1, D + 0.3, rot, col('#3a4d44')); }
    for (let k = 0; k < 2; k++) for (let j = 0; j < 17; j++) { const p = f(len * (0.27 + k * 0.46), 0.02); kit.box('metal', p[0], T + 0.1 + j * 0.15, p[1], len * 0.42, 0.115, 0.06, rot, col('#1c2a25')); }
    for (const s of [0.05, len * 0.5, len - 0.05]) { const p = f(s, 0.03); kit.box('paint', p[0], T + 1.35, p[1], 0.24, 2.7, 0.12, rot, col('#1a211e')); }
    if (signs) { const p = f(0.6, 0.83); kit.signQuad(signs.generalStores, p[0], T + 3.0, p[1], 1.9, 0.36, o[0], o[1], false); }
    K.addPolygon([f(0, 0), f(len, 0), f(len, -D), f(0, -D)], 3.2, 'metal', 'building', T);
  }
}

/**
 * The side towards PES University Rd, which falls here (world/dip.ts): the retaining wall of the way along the theatre, the steps from its
 * end down to the road's pavement, the garden's front in two planted terraces of coursed stone, the long stair up between them.
 */
function roadSide(kit: WorldKit, coping: THREE.Color, soil: THREE.Color): void {
  const K = kit.collision, F = DIP_FOOT, lo = roadDipY(40), NOSE = col('#8b8982'), PAVE = col('#b4aea2'), RAIL = col('#2d2f32');
  const mix = (a: V2, b: V2, f: number): V2 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], solid = (p: V2[], y0: number, y1: number, tag: string) => K.addPolygon(p, y1 - y0, 'concrete', tag, y0);
  const rail = (a: V2, b: V2, ya: number, yb: number) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 1.5)), m = kit.buf('metal', a[0], a[1]), p = (f: number, h: number): P3 => { const q = mix(a, b, f); return [q[0], ya + (yb - ya) * f + h, q[1]]; }; for (const h of [0.98, 0.52]) m.beam(p(0, h), p(1, h), h > 0.9 ? 0.06 : 0.035, h > 0.9 ? 0.05 : 0.035, RAIL); for (let i = 0; i <= n; i++) m.beam(p(i / n, 0), p(i / n, 0.96), 0.045, 0.045, RAIL); };
  // the way along the theatre: a wall of coursed stone under it, a kerb and a railing on top; a kerb stone where the drop begins
  {
    const { x0, x1, z, back, foot } = PATH, yf = roadDipY(foot), n = 15, run = (foot - x1) / (n - 1), h = yf / n;
    rubbleWall(kit, [x0, z], [x1 + 0.02, z], [0, 1], F, 0.02, 611, 0.4, 0.6); kit.segBox('stone', [x0, z - 0.14], [x1, z - 0.14], 0, 0.14, 0.34, coping, 0, 0.02, 0.5);
    { const n = (x: number): V2 => [x, pesRdZ(x) - 4.07]; kit.segBox('stone', n(x0 - 3.6), n(x0), F, 0.04, 0.16, coping, 0, 0.05, 0.5); kit.segBox('stone', [x0 - 0.08, n(x0)[1] + 0.05], [x0 - 0.08, z - 0.2], F, 0.05, 0.18, coping, 0, 0, 0.5); }
    rail([x0 + 2.2, z - 0.14], [x1, z - 0.14], 0.12, 0.12); K.addSegment([x0 + 2.2, z - 0.14], [x1, z - 0.14], 0.2, 1.1, 'metal', 'oat:parapet');
    // its steps down east, a wall on the road side with the rail on it, the terrace's wall on the other
    for (let i = 0; i < n - 1; i++) { const a = x1 + run * i, y = h * (i + 1); kit.box('stone', a + run / 2, (F + y) / 2, (z + back) / 2, run + 0.004, y - F, z - back, 0, PAVE.clone().multiplyScalar(0.97 + (i % 2) * 0.05), 0.7); kit.box('stone', a + 0.03, y + 0.004, (z + back) / 2, 0.05, 0.01, z - back, 0, NOSE); }
    kit.box('stone', x1 - 0.05, (F + 0.045) / 2, (z + back) / 2, 0.11, 0.045 - F, z - back, 0, PAVE, 0.7); kit.box('stone', x1 - 0.14, 0.045, (z + back) / 2, 0.3, 0.02, z - back, 0, PAVE, 0.7); // the top riser and its granite edge in the paving
    K.addRamp([[x1, back], [foot, back], [foot, z], [x1, z]], [foot, z], [x1, z], yf, 0, 'concrete', 'stair');
    for (const [q, side] of [[z + 0.02, 1], [back - 0.02, -1]]) {
      const w = kit.buf('stone', x1, q); w.rakedBox([x1, q + side * 0.1], [foot + 0.1, q + side * 0.1], 0.22, [F, F], [0.24, yf + 0.24], col('#a39c8f')); w.rakedBox([x1, q + side * 0.1], [foot + 0.12, q + side * 0.1], 0.3, [0.24, yf + 0.24], [0.31, yf + 0.31], coping);
      if (side > 0) rail([x1, q + 0.1], [foot, q + 0.1], 0.2, yf + 0.2);
      for (let i = 0; i < 4; i++) { const f = i / 4, g = (i + 1) / 4, a = x1 + (foot - x1) * f, b = x1 + (foot - x1) * g; solid([[a, q], [b, q], [b, q + side * 0.22], [a, q + side * 0.22]], F, yf * f + (side > 0 ? 1.1 : 0.6), 'oat:parapet'); }
    }
  }
  // the end of the theatre's upper step, which looks out over the steps and the terraces
  { const a: V2 = [22.2, -121.62], b: V2 = [22.13, -122.9], c = EDGE.south[0]; for (const [p, q] of [[a, b], [b, c]]) { rubbleWall(kit, p, q, [0.997, 0.07], F, T + 0.5, 630, 0.3, 0.6); kit.segBox('stone', p, q, T + 0.5, T + 0.58, 0.36, coping, 0.14, 0.02, 0.5); solid([p, q, [q[0] - 0.3, q[1]], [p[0] - 0.3, p[1]]], T, T + 0.58, 'oat:parapet'); } }
  // the terraces: lines from the road up to the garden's edge
  const y1 = lo + 1.62, y2 = y1 + 1.64, L = STEPS.l, R = STEPS.r, onL = (z: number): V2 => mix(L[0], L[1], (z - L[0][1]) / (L[1][1] - L[0][1])), onR = (z: number): V2 => mix(R[0], R[1], (z - R[0][1]) / (R[1][1] - R[0][1]));
  const west: V2[][] = [[[22.2, -121.62], [25.5, -121.62], [30.2, -123.0], onL(-123.1)], [[22.14, -122.86], [26.0, -123.1], [30.2, -124.25], onL(-124.35)], [...EDGE.south.slice(0, 2), onL(-125.6)]];
  const east: V2[][] = [[onR(-123.1), [44.2, -124.0]], [onR(-124.35), [44.6, -125.0]], [onR(-125.6), EDGE.east[1]]];
  for (const [lines, s] of [[west, 1], [east, -1]] as [V2[][], number][]) for (const k of [0, 1]) {
    const front = lines[k], back = lines[k + 1], top = k ? y2 : y1, base = k ? y1 - 0.1 : F, poly: V2[] = [...front, ...back.slice().reverse()], wallT = 0.34;
    for (let i = 1; i < front.length; i++) { const a = front[i - 1], b = front[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: V2 = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; rubbleWall(kit, a, b, n, base, top + 0.1, 640 + k * 9 + i * 3 + s, wallT, 0.6); kit.segBox('stone', a, b, top + 0.1, top + 0.17, wallT + 0.08, coping, -wallT / 2 + 0.03, 0.03, 0.5); }
    // its end beside the stair, and (east) the one at MRD's corner
    const ends: [V2, V2, V2][] = [s > 0 ? [front[front.length - 1], back[back.length - 1], [0.98, -0.2]] : [front[0], back[0], [-0.98, 0.2]]]; if (s < 0) ends.push([front[1], back[1], [0.93, 0.37]]);
    for (const [a, b, n] of ends) { rubbleWall(kit, a, b, n, F, top + 0.1, 670 + k + s, wallT, 0.6); kit.segBox('stone', a, b, top + 0.1, top + 0.17, wallT + 0.08, coping, n[0] > 0 ? 0.14 : -0.14, 0.03, 0.5); }
    solid(poly, F, top + 0.16, 'oat:planter');
    kit.buf('dark', poly[0][0], poly[0][1]).flatPoly(poly, top + 0.015, soil, 1); mixedBed(kit, poly, top, 91 + k * 7 + s, 0.9, 0.46);
    for (let i = 1; i < front.length; i++) { const a = mix(front[i - 1], back[Math.min(i - 1, back.length - 1)], 0.62), b = mix(front[i], back[Math.min(i, back.length - 1)], 0.62); if (k) heliconiaRow(kit, a, b, top, 0.4, 1.1); else for (let q = 0.4; q < Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.3; q += 0.95) { const p = mix(a, b, q / Math.hypot(b[0] - a[0], b[1] - a[1])); cycad(kit, p[0], top - 0.03, p[1], 0.75 + ((q * 7.3) % 1) * 0.4); } }
  }
  // the stair: 15 steps, a landing, 14 steps, between the terraces' ends and cheeks of the same stone
  {
    const n1 = 15, n2 = 14, len = Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1]), lp = 1.25 / len, run = (1 - lp) / (n1 + n2 - 2), rise = (T - lo) / (n1 + n2), b = kit.buf('stone', 36, -126), quad = (f: number, g: number): V2[] => [mix(L[0], L[1], f), mix(R[0], R[1], f), mix(R[0], R[1], g), mix(L[0], L[1], g)], P3y = (p: V2, y: number): P3 => [p[0], y, p[1]];
    let f = 0, y = lo;
    for (let i = 0; i < n1 + n2; i++) {
      const d = i === n1 - 1 ? lp : i === n1 + n2 - 1 ? 0.02 : run, q = quad(f, f + d), y0 = y; y += rise;
      quad3(b, [P3y(q[0], y), P3y(q[1], y), P3y(q[2], y), P3y(q[3], y)], [0, 1, 0], PAVE.clone().multiplyScalar(0.96 + (i % 2) * 0.05), 0.7); quad3(b, [P3y(q[0], y0), P3y(q[1], y0), P3y(q[1], y), P3y(q[0], y)], [0.2, 0, 0.98], col('#8f8a80'), 0.7);
      b.beam(P3y(mix(q[0], q[3], 0.08), y + 0.004), P3y(mix(q[1], q[2], 0.08), y + 0.004), 0.05, 0.01, NOSE); f += d;
    }
    const fa = run * (n1 - 1), fb = fa + lp, ym = lo + rise * n1;
    K.addRamp(quad(0, fa), mix(L[0], R[0], 0.5), mix(mix(L[0], L[1], fa), mix(R[0], R[1], fa), 0.5), lo, ym, 'concrete', 'stair'); solid(quad(fa, fb), F, ym, 'landing');
    K.addRamp(quad(fb, 1), mix(mix(L[0], L[1], fb), mix(R[0], R[1], fb), 0.5), mix(L[1], R[1], 0.5), ym, T, 'concrete', 'stair');
    for (const [e, on, n] of [[L, onL, [0.98, -0.2]], [R, onR, [-0.98, 0.2]]] as [[V2, V2], typeof onL, V2][]) {
      const a = on(-125.55), q = e[1]; rubbleWall(kit, a, q, n, lo, T + 0.42, 690 + n[0], 0.34, 0.6); kit.segBox('stone', a, q, T + 0.42, T + 0.5, 0.42, coping, n[0] > 0 ? 0.14 : -0.14, 0.03, 0.5);
      solid([a, q, [q[0] - n[0] * 0.34, q[1]], [a[0] - n[0] * 0.34, a[1]]], T, T + 0.5, 'oat:parapet');
      // hand rail along the cheek
      const yAt = (g: number) => (g < fa ? lo + (ym - lo) * (g / fa) : g < fb ? ym : ym + ((T - ym) * (g - fb)) / (1 - fb)), pts = [0.02, fa, fb, 1].map((g): P3 => { const p = mix(e[0], e[1], g); return [p[0] + n[0] * 0.16, yAt(g) + 0.92, p[1] + n[1] * 0.16]; });
      for (let i = 1; i < 4; i++) kit.buf('metal', a[0], a[1]).beam(pts[i - 1], pts[i], 0.05, 0.05, RAIL);
      for (const g of [0.02, fa * 0.5, fa, fb, (1 + fb) / 2, 1]) { const p = mix(e[0], e[1], g), y = yAt(g); kit.buf('metal', a[0], a[1]).beam([p[0] + n[0] * 0.16, y, p[1] + n[1] * 0.16], [p[0] + n[0] * 0.16, y + 0.92, p[1] + n[1] * 0.16], 0.04, 0.04, RAIL); }
    }
  }
}

/**
 * Dense mixed planting: strap leaves and ferns at the path, big broad leaves behind them, tall stems and crotons at the
 * back, pots in a row along the path. Instanced, nobody collides with it (only the trees do).
 */
function garden(kit: WorldKit, beds: V2[][], paths: V2[][], y: number, soil: THREE.Color): void {
  const r = rng(4471), C = THREE.Color;
  const big = kit.instSet('broadleaf', () => ({ geo: broadleafGeometry(), mat: foliageMaterial('broad'), cast: false, colored: true })), cane = kit.instSet('heliconia', () => ({ geo: heliconiaGeometry(), mat: foliageMaterial('broad'), cast: false, colored: true }));
  const fronds = kit.instSet('cycad', () => ({ geo: frondShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true })), bush = kit.instSet('shrubLeafy', () => ({ geo: leafyShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }));
  const toPath = (x: number, z: number): number => { let m = 1e9; for (const p of paths) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], dx = b[0] - a[0], dz = b[1] - a[1], f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(a[0] + dx * f - x, a[1] + dz * f - z)); } return m - 0.95; };
  const put = (set: typeof big, x: number, z: number, h: number, w: number, c: THREE.Color, at = y - 0.04): void => kit.addInst(set, new THREE.Vector3(x, at, z), r() * 6.28, new THREE.Vector3(w, h, w), c.multiplyScalar(0.78 + r() * 0.44));
  const green = (): THREE.Color => new C(0.9 + r() * 0.35, 1.05, 0.75);
  beds.forEach((b, i) => {
    kit.buf('dark', b[0][0], b[0][1]).flatPoly(b, y, soil, 1);
    for (let k = 0; k < b.length; k++) kit.segBox('stone', b[k], b[(k + 1) % b.length], y - 0.07, y + 0.06, 0.14, col('#8f8a80'), 0, 0.04, 0.5);
    for (const [x, z] of scatterInPolygon(b, 420, 0.31, 90 + i)) {
      const d = toPath(x, z), k = r();
      if (d < 0.38) continue;
      if (d < 0.95) { if (k < 0.7) put(big, x, z, 0.5 + r() * 0.25, 0.7 + r() * 0.35, i === 2 ? new C(0.045, 0.095, 0.04) : new C(0.115, 0.225, 0.035)); else put(fronds, x, z, 0.5 + r() * 0.3, 0.6 + r() * 0.3, k > 0.86 ? new C(1.35, 1.3, 0.6) : green()); } // peace lilies, ferns
      else if (d < 1.8) { if (k < 0.62) put(big, x, z, 1.0 + r() * 0.6, 1.0 + r() * 0.45, k < 0.24 ? new C(0.045, 0.1, 0.04) : new C(0.075, 0.165, 0.035)); else if (k < 0.82) put(fronds, x, z, 0.9 + r() * 0.4, 1, green()); else put(bush, x, z, 0.8 + r() * 0.35, 0.75, k > 0.94 ? new C(1.5, 0.75, 0.4) : new C(1.45, 1.35, 0.5)); } // dumb cane, philodendron, ferns, crotons
      else if (k < 0.34) put(cane, x, z, 1.2 + r() * 0.7, 0.9 + r() * 0.4, k < 0.08 ? new C(0.13, 0.07, 0.055) : new C(0.1, 0.2, 0.05)); // dracaena, ginger
      else if (k < 0.62) put(big, x, z, 1.4 + r() * 0.8, 1.15 + r() * 0.5, new C(0.05, 0.12, 0.035));
      else if (k < 0.8) put(fronds, x, z, 1.2 + r() * 0.6, 1.2 + r() * 0.3, green()); else put(bush, x, z, 1.0 + r() * 0.5, 0.8, green());
    }
  });
  // pots along both edges of the paths, where a bed is beside them
  for (const p of paths) for (let i = 1; i < p.length; i++) for (const e of [-1, 1]) {
    const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (let s = 0.2; s < l; s += 0.42 + r() * 0.3) {
      const o = e * (1.02 + r() * 0.16), x = a[0] + dx * s - dz * o, z = a[1] + dz * s + dx * o, k = 0.5 + r() * 0.24, qx = x - dz * e * 0.6, qz = z + dx * e * 0.6;
      if (toPath(x, z) < 0 || !beds.some((q) => pointInPoly(x, z, q) || pointInPoly(qx, qz, q)) || r() < 0.12) continue;
      kit.buf('stone', x, z).cylinder(x, y - 0.07, z, 0.135 * k * 1.3, 0.36 * k, 12, col(r() < 0.8 ? '#8a5a45' : '#2a2c2e'), false, 0.19 * k * 1.3); kit.buf('stone', x, z).cylinder(x, y - 0.07 + 0.34 * k, z, 0.208 * k * 1.3, 0.06 * k, 12, col('#7d4f3c'));
      const at = y - 0.07 + 0.36 * k; if (r() < 0.65) put(big, x, z, 0.5 + r() * 0.3, 0.6 + r() * 0.3, new C(0.085, 0.185, 0.035), at); else put(fronds, x, z, 0.4 + r() * 0.2, 0.42 + r() * 0.15, green(), at);
    }
  }
}

/** Climber with big dark leaves round a trunk (the almond at the gate, 3:15–3:18). */
function trunkVine(kit: WorldKit, x: number, z: number, y0: number, y1: number, rad: number, n: number): void {
  const set = kit.instSet('broadleaf', () => ({ geo: broadleafGeometry(), mat: foliageMaterial('broad'), cast: false, colored: true })), r = rng(Math.floor(x * 31 - z * 17)), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const f = i / n, t = i * 2.4 + r(), d = new THREE.Vector3(Math.cos(t), 0.25 - r() * 0.5, Math.sin(t)).normalize(), k = (0.5 + r() * 0.3) * (1.1 - f * 0.4);
    kit.addInstMatrix(set, new THREE.Matrix4().compose(new THREE.Vector3(x + d.x * rad * 0.6, y0 + (y1 - y0) * f, z + d.z * rad * 0.6), new THREE.Quaternion().setFromUnitVectors(up, d), new THREE.Vector3(k * 1.3, k, k * 1.3)), new THREE.Color(0.05, 0.125, 0.04).multiplyScalar(0.7 + r() * 0.7));
  }
}

/** Large outdoor condenser: two fans one above the other. */
function condenser(kit: WorldKit, p: V2, y: number, rot: number, n: V2, h: number, fan?: SignUVs['acFan']): void {
  kit.box('white', p[0], y + 0.08 + h / 2, p[1], 1.0, h, 0.42, rot, col('#dfe1e1'), 0.5);
  if (fan) for (const f of [0.27, 0.73]) kit.signQuad(fan, p[0] + n[0] * 0.216, y + 0.08 + h * f, p[1] + n[1] * 0.216, 0.58, 0.58, n[0], n[1], false);
}

/** Bronze soldier with helmet, pack and rifle on a low block, half hidden under the trees (seen from the gate, 3:22; its face and badge are not known). */
function soldier(kit: WorldKit, x: number, y: number, z: number, yaw: number): void {
  kit.box('stone', x, y + 0.12, z, 0.8, 0.36, 0.8, yaw, col('#6f6a62'), 0.5);
  const parts: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0), v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const limb = (a: number[], b: number[], r0: number, r1: number) => { const d = v(b).sub(v(a)), g = new THREE.CylinderGeometry(r1, r0, d.length(), 9, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize())); const m = v(a).add(v(b)).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); parts.push(g); };
  const ball = (c: number[], sx: number, sy: number, sz: number) => { const g = new THREE.SphereGeometry(1, 12, 8); g.scale(sx, sy, sz); g.translate(c[0], c[1], c[2]); parts.push(g); };
  for (const e of [-1, 1]) {
    const f = e * 0.07;
    ball([e * 0.13, 0.05, f + 0.05], 0.06, 0.06, 0.15); limb([e * 0.13, 0.06, f], [e * 0.11, 0.5, f + 0.03], 0.055, 0.075); limb([e * 0.11, 0.48, f + 0.03], [e * 0.09, 0.95, 0], 0.08, 0.11);
    ball([e * 0.2, 1.42, 0], 0.085, 0.08, 0.09); const el = e > 0 ? [0.3, 1.14, 0.03] : [-0.29, 1.15, 0.07], ha = e > 0 ? [0.12, 1.06, 0.24] : [-0.05, 1.24, 0.27];
    limb([e * 0.21, 1.4, 0], el, 0.065, 0.055); limb(el, ha, 0.055, 0.04); ball(ha, 0.05, 0.05, 0.05);
  }
  ball([0, 0.95, 0], 0.18, 0.13, 0.135); limb([0, 0.95, 0], [0, 1.25, 0], 0.155, 0.19); ball([0, 1.3, 0], 0.215, 0.19, 0.14); limb([0, 1.42, 0], [0, 1.56, 0.01], 0.065, 0.06); // hips, trunk, neck
  ball([0, 1.63, 0.015], 0.082, 0.11, 0.095); ball([0, 1.695, 0], 0.125, 0.085, 0.14); limb([0, 1.685, 0], [0, 1.7, 0], 0.15, 0.14); ball([0, 1.24, -0.2], 0.16, 0.22, 0.1); // head, helmet, pack
  limb([0.24, 0.92, 0.2], [0.02, 1.14, 0.27], 0.035, 0.03); limb([0.02, 1.14, 0.27], [-0.34, 1.52, 0.24], 0.022, 0.012); // rifle across the chest
  const b = kit.buf('metal', x, z), c = col('#3a352c'), s = Math.sin(yaw), q = Math.cos(yaw);
  for (const g of parts) {
    const o = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.getIndex()!, at = b.vertexCount;
    for (let i = 0; i < o.count; i++) b.vert(x + q * o.getX(i) + s * o.getZ(i), y + 0.3 + o.getY(i), z - s * o.getX(i) + q * o.getZ(i), q * n.getX(i) + s * n.getZ(i), n.getY(i), -s * n.getX(i) + q * n.getZ(i), o.getX(i), o.getY(i), c);
    for (let i = 0; i < ix.count; i += 3) b.tri(at + ix.getX(i), at + ix.getX(i + 1), at + ix.getX(i + 2));
    g.dispose();
  }
}

/** Plan rectangle of thickness `t` centred on segment a→b. */
function segQuad(a: V2, b: V2, t: number): V2[] {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * t * 0.5, nz = (dx / l) * t * 0.5;
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
}
