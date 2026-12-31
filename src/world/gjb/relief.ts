/**
 * The elephant relief in the entrance hall (gjb/entrancehall.ts): a low-poly head on wires, half teal, half coral, in
 * front of a bronze lattice ring; sprays of small golden triangles, white and brown facets like hills at the foot, on an
 * ivory wall with raised hexagons, knots and zigzags.
 * Source: 2025 tour gjbx_uxqjCJBCP_g 9:41 and 9:51. All positions are pixels of the frame at 9:41, enlarged to
 * PX pixels per metre: x to the right, y down, the marble foot's edge at y = FOOT.
 */
import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { hash2 } from '../geom';
import { col } from '../kit';
import type { V2 } from '../layout';
import type { GroupKit } from './util';

type P3 = [number, number, number];
const PX = 203, LEFT = 130, FOOT = 1010, WIDTH = 1460 / PX;
const IVORY = col('#ddd2b9'), RAISED = col('#cabd9e'), DISC = col('#e6dfcb'), BRONZE = col('#77643f'), GOLD = col('#a9884a'), RIM = col('#3f362b'), WIRE = col('#4d4438'), PALEWIRE = col('#e6e2d6'), MARBLE = col('#a39e95');

/** `a` → `b`: the foot of the wall from left to right as seen from the hall, `y` = floor, `top` = ceiling. */
export function buildRelief(g: GroupKit, a: V2, b: V2, y: number, top: number): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz, nz = ux, s0 = (l - WIDTH) / 2, foot = 0.25;
  const B = g.b('paint'), M = g.b('metal');
  const at = ([px, py, d]: P3): P3 => { const u = s0 + (px - LEFT) / PX; return [a[0] + ux * u + nx * d, y + foot + (FOOT - py) / PX, a[1] + uz * u + nz * d]; };
  const tri = (p: P3, q: P3, r: P3, c: THREE.Color, buf: GeoBuffer = B) => {
    const [P, Q, R] = [at(p), at(q), at(r)], n = new THREE.Vector3(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]).cross(new THREE.Vector3(R[0] - P[0], R[1] - P[1], R[2] - P[2])).normalize(), back = n.x * nx + n.z * nz < 0;
    if (back) n.negate();
    const id = [P, Q, R].map((e) => buf.vert(e[0], e[1], e[2], n.x, n.y, n.z, 0, 0, c));
    if (back) buf.tri(id[0], id[2], id[1]); else buf.tri(id[0], id[1], id[2]);
  };
  const rod = (p: P3, q: P3, w: number, c: THREE.Color) => M.beam(at(p), at(q), w, w, c);
  const ceiling = FOOT - (top - y - foot - 0.24) * PX; // nothing above this line (the slats hang lower than the real ceiling)

  g.kit.segBox('white', a, b, y, top, 0.3, IVORY, -0.15, 0, 0.5);
  g.kit.segBox('polished', a, b, y, y + foot, 0.16, MARBLE, -0.02);

  // ---- the wall: hexagon edges above, woven knots at half height, zigzags below
  const ridge = (p: V2, q: V2) => { if (Math.min(p[1], q[1]) > ceiling) M.beam(at([p[0], p[1], 0.006]), at([q[0], q[1], 0.006]), 0.016, 0.02, RAISED); };
  const free = (px: number, py: number) => Math.hypot(px - 934, py - 397) > 500; // outside the ring
  for (let r = 0; r < 7; r++) for (let k = 0; k < 19; k++) {
    const hx = 160 + k * 78 + (r % 2) * 39, hy = -60 + r * 58;
    if (hx > 1575 || !free(hx, hy) || hash2(k, r * 3.1) < 0.3 || (r > 4 && hash2(k, r) < 0.6)) continue;
    ridge([hx - 26, hy - 15], [hx, hy - 30]); ridge([hx, hy - 30], [hx + 26, hy - 15]); if (hash2(k * 1.7, r) > 0.35) ridge([hx + 26, hy - 15], [hx + 26, hy + 18]);
  }
  for (const [cx, cy, e] of [[165, 285, 46], [250, 385, 56], [410, 510, 70], [215, 565, 78], [1475, 550, 50], [1512, 665, 56], [1545, 480, 34]]) for (const q of [0.3, 0.62, 1]) for (let i = 0; i < 4; i++) { // diagonal squares, their sides broken
    const c = (j: number): V2 => [cx + Math.cos((j * Math.PI) / 2) * e * q, cy + Math.sin((j * Math.PI) / 2) * e * q], p = c(i), r = c(i + 1), m = (t: number): V2 => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t];
    ridge(m(0.04), m(0.4)); ridge(m(0.6), m(0.96));
  }
  for (const [x0, y0, n] of [[335, 600, 3], [170, 690, 4], [205, 760, 3], [530, 870, 4], [590, 910, 3], [660, 905, 2], [760, 940, 3], [1290, 790, 4], [1250, 850, 3], [1210, 900, 2], [1330, 900, 3], [1150, 930, 2]]) for (let i = 0; i < n; i++) { const e = i % 2 ? -22 : 22, x = x0 + (i % 2 ? 22 : 0); ridge([x, y0 + i * 24], [x + e, y0 + i * 24 + 22]); }

  // ---- pale disc, black rim, lattice of bronze rods in its upper part and down its left side
  const RC: V2 = [934, 397], R = 480, on = (t: number, q: number, d: number): P3 => [RC[0] + Math.cos(t) * R * q, Math.max(ceiling, RC[1] - Math.sin(t) * R * q), d], TAU = Math.PI * 2;
  for (let i = 0; i < 48; i++) {
    const t0 = (i / 48) * TAU, t1 = ((i + 1) / 48) * TAU;
    tri([RC[0], RC[1], 0.008], on(t0, 1, 0.008), on(t1, 1, 0.008), DISC);
    if (t0 < 2.4 || t0 > 5.0) rod(on(t0, 1, 0.1), on(t1, 1, 0.1), 0.03, RIM);
  }
  const N = 17, node = (i: number, j: number): P3 => { const h = hash2(i * 3.7 + j, 5.1), t = -0.62 + ((i + (j % 2) * 0.5 + (h - 0.5) * 0.35) / (N - 1)) * 4.75; return on(t, [0.985, 0.82, 0.66, 0.5][j] + (j ? (hash2(i, j * 2.3) - 0.5) * 0.09 : 0), 0.1 + hash2(i, j * 7.7) * 0.14); };
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) {
    const p = node(i, j), c = p[0] < 760 && p[1] > 330 ? GOLD : BRONZE, inner = p[1] > 260 && p[0] > 560 && p[0] < 1240; // the head's place stays free
    if (inner && j === 3) continue;
    if (i + 1 < N) rod(p, node(i + 1, j), j ? 0.018 : 0.026, c);
    if (j < 3 && !(j === 2 && node(i, 3)[1] > 260)) { rod(p, node(i, j + 1), 0.018, c); const e = j % 2 ? i + 1 : i - 1; if (e >= 0 && e < N) rod(p, node(e, j + 1), 0.016, c); }
  }
  for (const o of [0.955, 0.925]) for (let i = 0; i < 9; i++) rod(on(2.35 + i * 0.16, o, 0.14), on(2.35 + (i + 1) * 0.16, o - 0.012, 0.16), 0.02, BRONZE); // several rims side by side on the left

  // ---- sprays: a wire cage along a path with golden triangles hung in it
  const golds = ['#a9713a', '#8f5a2c', '#b98645', '#c79a55', '#9c6632'].map(col);
  const spray = (path: V2[], d: number, pale = false) => {
    let prev: P3[] | null = null, k = 0;
    path.forEach((p, i) => {
      if (i === 0) return;
      const q = path[i - 1], L = Math.hypot(p[0] - q[0], p[1] - q[1]), n = Math.max(1, Math.round(L / 38));
      for (let e = 0; e < n; e++, k++) {
        const c: V2 = [q[0] + ((p[0] - q[0]) * e) / n, Math.max(ceiling + 20, q[1] + ((p[1] - q[1]) * e) / n)], sd = path[0][0] + k, w = 11 + hash2(sd, 1.1) * 13, ox = -(p[1] - q[1]) / L, oy = (p[0] - q[0]) / L;
        const ring: P3[] = [[c[0] + ox * w, c[1] + oy * w, d], [c[0] - ox * w, c[1] - oy * w, d + 0.02], [c[0] + (hash2(sd, 3.3) - 0.5) * 16, c[1] + (hash2(sd, 4.4) - 0.5) * 16, d + 0.11]];
        if (prev) {
          const v = prev; ring.forEach((f, j) => rod(v[j], f, 0.008, pale ? GOLD : WIRE)); rod(v[0], ring[1], 0.008, pale ? GOLD : WIRE);
          if (hash2(sd, 6.6) > 0.3) tri(v[k % 2], v[2], ring[(k + 1) % 2], pale ? golds[2 + (k % 2)] : golds[k % 5]);
        }
        rod(ring[0], ring[1], 0.008, WIRE); rod(ring[1], ring[2], 0.008, WIRE); prev = ring;
      }
    });
  };
  spray([[238, 150], [255, 190], [285, 265], [330, 318], [385, 322], [430, 300], [475, 335], [525, 360], [532, 450]], 0.16);
  spray([[140, 465], [210, 482], [265, 450], [315, 415], [375, 375], [440, 405], [495, 450], [530, 515], [575, 535], [510, 595], [600, 605], [680, 645]], 0.18);
  spray([[500, 275], [560, 290], [610, 300], [640, 340], [690, 370]], 0.2);
  spray([[615, 20], [640, 80], [612, 160], [604, 210], [612, 250], [640, 310]], 0.26);
  spray([[690, 0], [702, 100], [735, 200], [752, 255], [790, 315]], 0.26);
  spray([[880, 60], [905, 120], [940, 175], [1000, 60], [1035, 130], [1070, 190], [1055, 250]], 0.28);
  spray([[1290, 20], [1245, 150], [1225, 200], [1262, 220], [1305, 250], [1365, 305], [1410, 370], [1435, 430]], 0.22, true);
  spray([[1385, 380], [1345, 415], [1350, 470], [1320, 540], [1262, 580], [1218, 640]], 0.22, true);
  spray([[1380, 330], [1445, 350], [1490, 395], [1530, 420], [1585, 402]], 0.16);
  spray([[1455, 430], [1500, 490], [1558, 512]], 0.16);
  for (const [cx, cy, r] of [[415, 245, 52], [1482, 340, 34], [665, 40, 60]]) { // tangled balls of wire
    const v = Array.from({ length: 11 }, (_, i): P3 => { const t = i * 2.4, q = Math.sqrt((i + 0.5) / 11) * r; return [cx + Math.cos(t) * q, cy + Math.sin(t) * q * 0.85, 0.08 + hash2(i, cx) * 0.18]; });
    for (let i = 0; i < 11; i++) for (const e of [1, 3, 5]) rod(v[i], v[(i + e) % 11], 0.007, WIRE);
  }

  // ---- hills of folded facets: [tone, three points] with depths from a hash, so that neighbours share them
  const hill: Record<string, THREE.Color> = { w: col('#ece9e3'), l: col('#d8d5cf'), g: col('#bdb9b3'), b: col('#74502f'), d: col('#4e4038'), o: col('#b5894a'), t: col('#83766b') };
  const deep = (px: number, py: number): P3 => [px, py, 0.05 + hash2(px * 0.7, py * 0.3) * 0.2];
  const facets = (src: string) => src.split(' ').forEach((s) => { const n = s.slice(1).split(',').map(Number); tri(deep(n[0], n[1]), deep(n[2], n[3]), deep(n[4], n[5]), hill[s[0]]); });
  facets('b405,535,485,592,435,700 b405,535,435,700,405,690 l470,625,610,672,485,716 l470,625,485,716,437,700 d610,672,485,716,465,820 w610,672,605,775,520,860 l610,672,520,860,465,820 d612,672,672,740,605,775 b605,778,520,862,592,860 w605,778,638,845,590,900 '
    + 'l272,695,370,715,358,790 g272,695,358,790,240,785 w240,785,358,792,230,930 d358,792,320,965,230,930 l380,685,490,716,425,955 g380,685,425,955,320,965 w490,716,465,825,430,955 w225,930,320,965,165,965 g165,965,320,965,245,1026 g150,970,225,820,230,930 l320,965,425,955,460,1000 l320,965,460,1000,245,1026 '
    + 'g645,635,720,645,675,740 l645,635,675,740,612,672 o755,665,675,740,760,757 w755,665,832,690,760,757 g675,740,760,757,735,790 g605,775,675,740,675,820 w675,740,735,790,675,820 l675,820,735,790,705,835 '
    + 'g780,535,832,600,757,600 o757,600,832,600,825,685 w757,600,720,650,825,685 g780,535,900,600,832,600 l832,600,915,640,825,685 g825,685,915,640,918,720 g755,765,825,690,838,772 g755,765,838,772,750,850 w838,772,750,850,845,884 t838,772,918,800,845,884 l825,690,918,720,838,772 d875,742,905,725,918,800 g838,772,918,720,918,800');
  facets('l1300,592,1345,590,1325,678 l1345,590,1408,588,1410,660 w1345,590,1410,660,1325,678 o1280,640,1300,592,1325,678 g1250,652,1300,592,1280,640 w1250,652,1280,640,1325,678 g1250,652,1325,678,1265,720 l1265,720,1325,678,1330,748 b1255,732,1300,740,1290,770 t1325,678,1375,655,1360,705 w1325,678,1360,705,1330,748 l1360,705,1440,690,1385,745 w1375,655,1440,690,1360,705 o1408,588,1432,610,1410,660 '
    + 'l1330,748,1360,705,1395,795 t1385,745,1435,738,1395,795 d1430,738,1438,870,1420,870 t1440,738,1505,795,1480,835 w1505,795,1480,835,1500,850 l1440,738,1480,835,1440,870 o1335,830,1395,795,1342,862 w1365,838,1395,795,1395,870 l1395,797,1430,870,1395,870 w1440,870,1455,815,1485,885 l1455,815,1505,850,1485,885 g1380,875,1430,872,1395,980 o1430,880,1470,895,1425,975 '
    + 'w1470,895,1535,900,1515,930 w1470,895,1515,930,1485,980 l1425,978,1470,895,1485,980 b1515,930,1545,965,1510,985 d1535,900,1580,868,1560,922 l1505,855,1580,868,1535,900 g1545,935,1582,960,1545,985 g1355,985,1380,900,1395,980 w1190,640,1265,720,1205,775 l1190,640,1205,775,1160,722 g1190,640,1250,652,1265,720');

  // ---- the head: [px, py, depth]; teal to the left of the trunk, coral to the right; the left ear is mostly wire
  const p: Record<string, P3> = {
    a: [935, 318, 0.3], b: [975, 308, 0.5], c: [1060, 310, 0.6], d: [1112, 332, 0.6], e: [1175, 318, 0.45], f: [1240, 362, 0.3], g: [1270, 402, 0.2], h: [1262, 462, 0.2], i: [1205, 530, 0.35], j: [1195, 585, 0.35],
    k: [985, 352, 0.66], l: [1015, 352, 0.75], m: [1065, 360, 0.86], n: [1010, 402, 0.82], o: [1108, 378, 0.72], p: [1122, 385, 0.66], q: [1195, 410, 0.55], r: [1095, 440, 0.82], s: [1155, 450, 0.66], t: [1060, 455, 0.96], u: [1005, 520, 0.78], v: [920, 470, 0.25], w: [950, 560, 0.35], x: [1090, 510, 0.88], y: [1135, 545, 0.78], z: [1045, 575, 0.98],
    A: [905, 640, 0.25], B: [960, 625, 0.66], C: [1015, 650, 0.92], D: [1065, 620, 0.92], E: [1165, 600, 0.45], F: [1130, 650, 0.55], G: [925, 720, 0.25], H: [985, 740, 0.55], I: [1040, 750, 0.82], J: [1095, 740, 0.55], K: [1165, 700, 0.3], L: [935, 830, 0.25], M: [1000, 820, 0.45], N: [1055, 830, 0.66], O: [1120, 780, 0.34],
    P: [940, 945, 0.18], Q: [965, 968, 0.24], R: [1025, 966, 0.3], S: [1045, 870, 0.56], T: [1092, 937, 0.44], U: [1062, 942, 0.46], V: [1095, 850, 0.4],
    1: [880, 262, 0.3], 2: [785, 370, 0.22], 3: [745, 412, 0.18], 4: [800, 442, 0.24], 5: [895, 450, 0.3], 6: [812, 488, 0.2], 7: [848, 548, 0.2], 8: [915, 566, 0.28], 9: [878, 345, 0.3], 0: [912, 378, 0.34],
  };
  const tone: Record<string, THREE.Color> = { t: col('#5a9aa4'), l: col('#8dc1c9'), p: col('#bcd9da'), k: col('#25464c'), y: col('#c79a42'), c: col('#e2b2a2'), r: col('#a65a3e'), m: col('#6b2c2c'), w: col('#ecd9ac'), b: col('#87532f') };
  const seams = new Set<string>(), seam = (e: string, f: string) => { const id = e < f ? e + f : f + e; if (!seams.has(id)) { seams.add(id); rod(p[e], p[f], 0.012, PALEWIRE); } };
  for (const f of ('kabk kakn kanv tblk tbcl lcml ylmn tcdm ldom lmor lmtn pmrt ttnu knuv tuvw ytrx ptxz ltzu twuB luzC tuCB '
    + 'ydep ldpo cepq tefq yfgq bghq tqhs wpqs cpsr copr mhis crsx csyx lsiy cijy lxyz yyDz cyjE yyED cwBA tzDC cABG mBHG tBCH lCIH kCDI mDFI lDEF mEKF yFKJ bFJI '
    + 'cGHL rHML kHIM tINM yIJN cJON mJKO cLMQ rLQP rMRQ tMNS yMSR lSNV kSVT tSTU cNOV t234 p456 t678 t90' + '5').split(' ')) { tri(p[f[1]], p[f[2]], p[f[3]], tone[f[0]]); seam(f[1], f[2]); seam(f[2], f[3]); seam(f[3], f[1]); }
  for (const s of '12 1a 19 23 24 25 29 46 45 67 78 58 5v 56 57 9a 0a 09 05 8w 8v 1b'.split(' ')) seam(s[0], s[1]);
}
