import * as THREE from 'three';
import { pieceAt } from './dressing/furniture';
import { BayWall, parapetFace, roofPiece, type ShellCtx, type Zone } from './bayfacade';
import { GeoBuffer } from './buildings';
import { polyCentroid, rng } from './geom';
import { col, type DetailKey, type WorldKit } from './kit';
import { BUILDINGS, MRD_EXIT, MRD_FRONT, MRD_LV, MRD_NE, MRD_SE, MRD_TOP, mrdAt, type V2 } from './layout';
import { DIP_FOOT } from './dip';
import { cycad, mixedBed } from './landscape';
import { placed } from './raise';
import { outwardNormal, pottedPlant, quad3, type P3 } from './shapes';
import { tube } from './mrdParts';
import type { SignUVs } from './signs';
import { roofWithHoles } from './southBlocks';
import { coated } from './surfaces/detail';

/**
 * Prof. MRD Block, outside, as finished in March 2026 (tour cFQAKKwyeWY): white-grey render, no navy, no sign box.
 *  east   2:58–3:20  dark portal under a deep plain canopy, a mirror-glass panel between perforated fins, a railed terrace
 *                    deck with the PES panel; two towers with splayed inner faces, each with an angular canopy over a
 *                    dark glass corner and a railed notch above it; white marble steps, light-green trees at both ends
 *  south  2:58       terracotta window frame towards PES University Rd
 *  theatre 3:16–3:32 (and August 2021, cWKYL-ruQ_E 2:25): stone plinth and bay, ribbon grilles, two outside stairs,
 *                    MCA door, large dark glazing, condensers
 *  west   5:55–6:20  tall plain auditorium wall, brown stores, dark pavilion on grey granite terraces at the corner
 * The north side has no recent source: plain wall with strip windows.
 * Heights are fitted (layout.ts MRD_TOP); (s, o) = metres along the front (north +) and out from it.
 */
const K = {
  white: col('#d3dde9'), soffit: col('#b9bcc2'), shade: col('#cfccc6'), grey: col('#5c6167'), dark: col('#23272b'), black: col('#17191b'), glass: col('#1b2328'), slate: col('#474e56'), terra: col('#8a4a3a'),
  marble: col('#e6e4e0'), tread: col('#8f9395'), granite: col('#8d9294'), graniteDark: col('#4d5358'), kiosk: col('#262b2c'), kioskGreen: col('#2f4a40'), store: col('#7b6a5b'), soil: col('#5c3d2c'), steel: col('#8b8f92'), rubble: col('#a39c90'), rail: col('#2d3238'),
};
/** Solar-control glass: blue in the panel over the entrance, dark at the tower corners. */
const MIRROR = coated(col('#bcd6ee')), MIRROR_DARK = coated(col('#4c5a62')), PANE = coated(col('#4a5454')), PANE_LIGHT = coated(col('#8c9c9a')), BLIND = col('#b3c1b6');
let marble: THREE.CanvasTexture | null = null;
/** The marble sheet, shared by the forecourt's steps and the halls inside. */
export function marbleSheet(): THREE.CanvasTexture { return (marble ??= marbleTexture()); }
/** White marble with grey veins and foot stains (upper half), grey tread granite (lower quarter); 2.4 m a side. */
function marbleTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(1905);
  c.width = c.height = S;
  g.fillStyle = '#f5f2ec'; g.fillRect(0, 0, S, S / 2);
  g.fillStyle = '#9b9e9e'; g.fillRect(0, S / 2, S, S / 2);
  g.save(); g.beginPath(); g.rect(0, 0, S, S / 2); g.clip();
  for (let i = 0; i < 90; i++) { const x = r() * S, y = (r() * S) / 2, q = 20 + r() * 90, f = g.createRadialGradient(x, y, 0, x, y, q), a = 0.05 + r() * 0.1; f.addColorStop(0, r() < 0.6 ? `rgba(150,146,138,${a})` : `rgba(255,252,246,${a * 2})`); f.addColorStop(1, 'rgba(200,196,190,0)'); g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 64; i++) { // veins: soft grey streaks all leaning one way, a thin darker line in some
    let x = r() * S, y = (r() * S) / 2, a = -0.75 + r() * 0.35; const l = 6 + r() * 16, p = [[x, y]], tone = `${104 + r() * 34},${106 + r() * 32},${106 + r() * 30}`;
    for (let k = 0; k < l; k++) { a += (r() - 0.5) * 0.24 - (a + 0.6) * 0.06; x += Math.cos(a) * 17; y += Math.sin(a) * 17; p.push([x, y]); }
    g.lineCap = g.lineJoin = 'round';
    const line = (w: number, o: number): void => { g.strokeStyle = `rgba(${tone},${o})`; g.lineWidth = w; g.beginPath(); p.forEach(([u, v], k) => { if (k) g.lineTo(u, v); else g.moveTo(u, v); }); g.stroke(); };
    const w = 5 + r() * r() * 34; line(w * 1.9, 0.035); line(w * 1.2, 0.045); line(w * 0.6, 0.07); if (r() < 0.45) line(0.8 + r() * 1.6, 0.16 + r() * 0.16);
  }
  g.restore();
  for (let i = 0; i < 26000; i++) { const y = S / 2 + (r() * S) / 2, v = r() < 0.5 ? 60 : 200; g.fillStyle = `rgba(${v},${v},${v + 4},${0.08 + r() * 0.16})`; g.fillRect(r() * S, y, 1 + r() * 2, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
/** Thin-coursed split stone, light grey with dark joints; 2.4 m a side. */
function coursedTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas'), g = c.getContext('2d')!, r = rng(3316);
  c.width = c.height = S; g.fillStyle = '#4d483f'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S;) {
    const h = Math.min(S - y, 26 + r() * 34); let x = -r() * 200; const x0 = x;
    while (x < S + x0) {
      const w = 60 + r() * 210, v = 128 + r() * 62, t = r() * 16, px = x + 2, py = y + 2 + r() * 2, pw = Math.min(w, S + x0 - x) - 4 - r() * 3, ph = h - 4 - r() * 4;
      for (const d of [0, S]) {
        const f = g.createLinearGradient(0, py, 0, py + ph); f.addColorStop(0, `rgb(${v + 30},${v + 26},${v + 16 - t})`); f.addColorStop(0.3, `rgb(${v + 4},${v},${v - 9 - t})`); f.addColorStop(1, `rgb(${v - 52},${v - 56},${v - 62 - t})`);
        g.fillStyle = f; g.beginPath(); g.roundRect(px + d, py, Math.max(4, pw), ph, 5); g.fill();
      }
      x += w;
    }
    y += h;
  }
  for (let i = 0; i < 30000; i++) { const v = r() < 0.55 ? 50 : 225; g.fillStyle = `rgba(${v},${v - 3},${v - 9},${0.05 + r() * 0.16})`; g.fillRect(r() * S, r() * S, 1 + r() * 4, 1 + r() * 2); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
const SEED = 61, FH = 4, fac = { floorH: FH, top: 60, seed: -SEED, dy: 2.2 - FH };
const O = (s: number, o: number): V2 => mrdAt(s, -o);
/** Window zones, one per storey over the forecourt level (floor lines 2.2, 6.2, 10.2, 14.2). */
const zone = (f: number, sill = 0.95, h = 1.9): Zone => ({ y0: 2.2 + f * FH + sill, y1: 2.2 + f * FH + sill + h });
const F0 = MRD_LV.f0, FR = MRD_TOP.front, MN = MRD_TOP.main;
const y3 = (p: V2, y: number): P3 => [p[0], y, p[1]];

/** Dark patterned railings, one mesh for the whole block. */
class Rails {
  private g = new GeoBuffer();
  constructor(private kit: WorldKit) {}
  run(pts: V2[], y: number, h = 1.0): void {
    const m = this.kit.buf('metal', pts[0][0], pts[0][1]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.05) continue;
      this.panel(y3(a, y + 0.08), y3(b, y + 0.08), h - 0.1);
      m.beam(y3(a, y + h), y3(b, y + h), 0.06, 0.05, K.rail);
      m.beam(y3(a, y + 0.08), y3(b, y + 0.08), 0.04, 0.04, K.rail);
      const n = Math.max(1, Math.round(l / 1.9));
      for (let k = 0; k <= n; k++) m.box(a[0] + ((b[0] - a[0]) * k) / n, y + h / 2, a[1] + ((b[1] - a[1]) * k) / n, 0.05, h, 0.05, 0, K.rail);
    }
  }
  /** Rail between two foot points at different heights (stairs). */
  slope(a: P3, b: P3, h = 0.95): void {
    const m = this.kit.buf('metal', a[0], a[2]), up = (p: P3, d: number): P3 => [p[0], p[1] + d, p[2]];
    this.panel(up(a, 0.1), up(b, 0.1), h - 0.1);
    m.beam(up(a, h), up(b, h), 0.06, 0.05, K.rail);
    m.beam(up(a, 0.1), up(b, 0.1), 0.04, 0.04, K.rail);
    for (const p of [a, b]) m.box(p[0], p[1] + h / 2, p[2], 0.05, h, 0.05, 0, K.rail);
  }
  private panel(a: P3, b: P3, h: number): void {
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l, u = Math.max(0.5, Math.round((l / h) * 1.7) / 2), g = this.g;
    g.quad(g.vert(a[0], a[1], a[2], nx, 0, nz, 0, 0), g.vert(b[0], b[1], b[2], nx, 0, nz, u, 0), g.vert(b[0], b[1] + h, b[2], nx, 0, nz, u, 1), g.vert(a[0], a[1] + h, a[2], nx, 0, nz, 0, 1));
  }
  build(): void {
    // woven pattern (3:14 and 3:35): cells with three upright bars and cells with bars across, by turns, three rows; a gap under the handrail
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const g = cv.getContext('2d')!, c = 64, top = 34, rh = (256 - top - 4) / 3; g.fillStyle = '#343a41';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      const x = i * c, y = top + j * rh;
      if ((i + j) % 2) for (const f of [0, 0.5, 1]) g.fillRect(x + f * c - 5, y - 4, 10, rh + 8); else for (const f of [0, 0.5, 1]) g.fillRect(x - 5, y + f * rh - 5, c + 10, 10);
    }
    g.fillRect(0, top - 5, 256, 10); g.fillRect(0, 246, 256, 10);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    const m = new THREE.Mesh(this.g.toGeometry(), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.3 }));
    m.name = 'mrd:rails'; m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    this.kit.group.add(m);
  }
}

export function buildMRDShell(ctx: ShellCtx, signs: SignUVs): void {
  const rails = new Rails(ctx.kit);
  entrance(ctx, signs, rails);
  tower(ctx, rails, 1);
  placed(() => tower(ctx, rails, -1)); // (PES University Rd falls along it: world/dip.ts)
  mainWing(ctx, signs, rails);
  auditorium(ctx);
  westCorner(ctx.kit, signs);
  northYard(ctx);
  const face = (uv: SignUVs['wheel'], a: number, t: number, y: number, w: number, h: number): void => { const p = mrdAt(a, t); ctx.kit.signQuad(uv, p[0], y, p[1], w, h, 0.85581, 0.51729, false); };
  face(signs.festBanner, -7.05, 58.6, 10.3, 11, 1.1); for (const y of [MRD_LV.f0, MRD_LV.f1, MRD_LV.f2]) face(signs.hallPlate, -5.4, 38.05, y + 3.0, 1.2, 0.43); // auditorium: over the stage, over its doors
  rails.build();
}

const wall = (ctx: ShellCtx, a: V2, b: V2, style: 'mrd' | 'mrdHall' = 'mrd') => new BayWall(ctx, a, b, style, fac);
/** Evenly spaced strips. */
const row = (n: number, u0: number, u1: number, w: number): [number, number][] => Array.from({ length: n }, (_, k) => { const c = u0 + ((u1 - u0) * (k + 0.5)) / n; return [c - w / 2, c + w / 2] as [number, number]; });
/** Dark frame with glass and a grid of mullions, standing `out` in front of the wall. */
function glazing(w: BayWall, u0: number, u1: number, y0: number, y1: number, out: number, nu: number, ny: number, frame = 0.1, c = K.dark, glass = PANE): void {
  const u = (u0 + u1) / 2, W = u1 - u0;
  w.box('glass', u, out, y0, y1, W, 0.05, glass);
  for (const e of [u0 + frame / 2, u1 - frame / 2]) w.box('metal', e, out + 0.04, y0, y1, frame, 0.12, c);
  for (const y of [y0, y1 - frame]) w.box('metal', u, out + 0.04, y, y + frame, W, 0.12, c);
  for (let k = 1; k < nu; k++) w.box('metal', u0 + (W * k) / nu, out + 0.04, y0, y1, 0.05, 0.07, c);
  for (let k = 1; k < ny; k++) { const y = y0 + ((y1 - y0) * k) / ny; w.box('metal', u, out + 0.04, y - 0.025, y + 0.025, W, 0.07, c); }
}
/** Wide office window towards the theatre: three lights under a low transom, blinds behind the glass on the ground floor. */
function pane(w: BayWall, a: number, b: number, z: Zone, blinds: boolean): void {
  const n = Math.max(1, Math.round((b - a) / 1.5)), ty = z.y1 - 0.62;
  glazing(w, a, b, z.y0, z.y1, 0.03, n, 1, 0.07, K.grey, PANE_LIGHT); if (blinds) w.box('paint', (a + b) / 2, 0.05, z.y0, ty, b - a, 0.04, BLIND); w.box('metal', (a + b) / 2, 0.07, ty, ty + 0.05, b - a, 0.07, K.grey);
}
/** Prism from a section (points: `o` out from the wall, height y) with its own span a…b along the wall at every point. */
function blade(kit: WorldKit, at: (u: number, o: number) => V2, sec: { o: number; y: number; a: number; b: number }[], colors: THREE.Color[], ends = true): void {
  const c = at((sec[0].a + sec[0].b) / 2, sec[1].o), buf = kit.buf('stone', c[0], c[1]), N = sec.length;
  const P = (q: { o: number; y: number }, u: number): P3 => y3(at(u, q.o), q.y), V = (p: P3) => new THREE.Vector3(...p);
  const z = at(0, 0), od = at(0, 1), ud = at(1, 0), mo = sec.reduce((s, r) => s + r.o / N, 0), my = sec.reduce((s, r) => s + r.y / N, 0);
  sec.forEach((p, i) => {
    const q = sec[(i + 1) % N], pts = [P(p, p.a), P(p, p.b), P(q, q.b), P(q, q.a)], n = V(pts[1]).sub(V(pts[0])).cross(V(pts[3]).sub(V(pts[0])));
    if (n.lengthSq() < 1e-8) return;
    n.normalize();
    const out = (p.o + q.o) / 2 - mo; // the normal points away from the middle of the section
    if (n.x * (od[0] - z[0]) * out + n.z * (od[1] - z[1]) * out + n.y * ((p.y + q.y) / 2 - my) < 0) n.negate();
    quad3(buf, pts, [n.x, n.y, n.z], colors[i % colors.length]);
  });
  if (!ends) return;
  for (const side of ['a', 'b'] as const) {
    const pts = sec.map((p) => P(p, p[side])), s = side === 'a' ? -1 : 1;
    for (let i = 1; i + 1 < N; i++) quad3(buf, [pts[0], pts[i], pts[i + 1], pts[i + 1]], [(ud[0] - z[0]) * s, 0, (ud[1] - z[1]) * s], colors[0]);
  }
}
/** White coping and the inside face of a low parapet along a wall. */
function cope(ctx: ShellCtx, w: BayWall, top: number, par: number, u0 = 0, u1 = w.len): void {
  w.box('white', (u0 + u1) / 2, -0.1, par - 0.02, par + 0.07, u1 - u0 + 0.06, 0.34, K.white);
  parapetFace(ctx, w.at(u1, -0.26), w.at(u0, -0.26), top, par, SEED);
}
const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion();
const tank = (ctx: ShellCtx, x: number, y: number, z: number) => { ctx.tanks.push(M4.compose(new THREE.Vector3(x, y + 0.25, z), Q0, new THREE.Vector3(0.75, 1.4, 0.75)).clone()); };
/** Split-AC condenser on a wall. */
function ac(w: BayWall, u: number, y: number): void {
  const q = w.at(u, 0); pieceAt('ac_outdoor', q[0], y, q[1], Math.atan2(w.n[0], w.n[1]));
}

// ============================================================================================== entrance
function entrance(ctx: ShellCtx, signs: SignUVs, rails: Rails): void {
  const { kit } = ctx, C = kit.collision, R = MRD_FRONT.recess, S0 = MRD_FRONT.steps;
  const w = wall(ctx, O(-R, 0), O(R, 0)), U = (s: number) => s + R; // u of a point s on the façade line
  const mid = O(0, 0), rot = w.rot, n = w.n;

  // ---------------------------------------------------------------- steps: 13 marble risers with grey treads (counted at 3:10) up to the marble forecourt
  const FO = 4.0, risers = 13, rise = F0 / risers, tread = 0.351, run = risers * tread;
  const r = rng(77);
  {
    const g = new GeoBuffer({ color: true }), one = new THREE.Color(1, 1, 1);
    /** Slab of the atlas: white marble in the upper half, grey tread granite in the lower quarter; every slab its own cut. */
    const slab = (pts: P3[], nr: P3, long: number, deep: number, marble: boolean): void => {
      const u0 = r() * 0.6, v0 = marble ? 0.5 + r() * Math.max(0, 0.49 - deep / 2.4) : 0.01 + r() * Math.max(0, 0.23 - deep / 2.4), u1 = u0 + long / 2.4, v1 = v0 + deep / 2.4;
      const cc = one.clone().multiplyScalar(0.93 + r() * 0.1), uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      const q = pts.map((p, i) => g.vert(p[0], p[1], p[2], nr[0], nr[1], nr[2], uv[i][0], uv[i][1], cc));
      const v3 = (p: P3) => new THREE.Vector3(...p), up = v3(pts[1]).sub(v3(pts[0])).cross(v3(pts[2]).sub(v3(pts[0]))).dot(v3(nr)) > 0;
      if (up) g.quad(q[0], q[1], q[2], q[3]); else g.quad(q[0], q[3], q[2], q[1]);
    };
    const split = (o: number): number[] => { const c = [-S0]; let s = -S0 + 0.7 + ((o * 7.3) % 1) * 0.9; while (s < S0 - 0.5) { c.push(s); s += 1.35 + r() * 0.35; } c.push(S0); return c; };
    for (let i = 0; i < risers; i++) {
      const y0 = i * rise, y1 = y0 + rise, o = FO + (risers - i) * tread, c = split(i + 1);
      for (let k = 0; k + 1 < c.length; k++) {
        const [a, q] = [c[k], c[k + 1] - 0.006];
        slab([y3(O(q, o), y0), y3(O(a, o), y0), y3(O(a, o), y1), y3(O(q, o), y1)], [n[0], 0, n[1]], q - a, rise, true);
        const top = i === risers - 1, yt = y1 + (top ? 0.004 : 0); // the last one is the forecourt's marble edge
        slab([y3(O(q, o + 0.02), yt), y3(O(a, o + 0.02), yt), y3(O(a, o - tread + (top ? 0.026 : 0)), yt), y3(O(q, o - tread + (top ? 0.026 : 0)), yt)], [0, 1, 0], q - a, tread, top);
      }
    }
    for (let j = 0; j < 6; j++) for (let k = 0, c = split(j + 20); k + 1 < c.length; k++) { const o1 = FO + 0.02 - j * 0.67, o0 = o1 - 0.664, [a, q] = [c[k], c[k + 1] - 0.006]; slab([y3(O(q, o1), F0 + 0.004), y3(O(a, o1), F0 + 0.004), y3(O(a, o0), F0 + 0.004), y3(O(q, o0), F0 + 0.004)], [0, 1, 0], q - a, 0.664, true); }
    const m = new THREE.Mesh(g.toGeometry(), new THREE.MeshStandardMaterial({ map: marbleSheet(), vertexColors: true, roughness: 0.46, metalness: 0, envMapIntensity: 0.8 }));
    m.name = 'mrd:steps'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    kit.group.add(m);
    // body under the slabs (joints, ends, shadow)
    const body = (o0: number, o1: number, y: number): void => { const c = O(0, (o0 + o1) / 2); kit.box('concrete', c[0], y / 2, c[1], S0 * 2 - 0.01, y, o1 - o0, rot, K.shade, 0.5); };
    body(0, FO, F0 - 0.006);
    for (let i = 0; i < risers; i++) body(FO + (risers - 1 - i) * tread + 0.001, FO + (risers - i) * tread - 0.012, (i + 1) * rise - 0.006);
  }
  C.addPolygon([O(-S0, 0), O(S0, 0), O(S0, FO), O(-S0, FO)], F0, 'concrete', 'mrd:forecourt');
  C.addRamp([O(-S0, FO), O(S0, FO), O(S0, FO + run), O(-S0, FO + run)], O(0, FO + run), O(0, FO), 0, F0, 'concrete', 'mrd:steps');
  for (const e of [-1, 1]) { // black rail down each end, then the planted wedge between the steps and the tower
    rails.slope(y3(O(e * (S0 - 0.12), FO - 0.1), F0), y3(O(e * (S0 - 0.12), FO + run - 0.1), 0.12));
    const bed: V2[] = [O(e * S0, 2.72), O(e * 14.2, 7.9), O(e * 13.2, FO + run), O(e * S0, FO + run)];
    for (let i = 0; i < 4; i++) kit.segBox('stone', bed[i], bed[(i + 1) % 4], 0, 0.55, 0.22, K.granite, 0, 0.1, 0.5);
    kit.buf('stone', bed[0][0], bed[0][1]).flatPoly(bed, 0.5, K.soil, 2);
    C.addPolygon(bed, 0.55, 'concrete', 'mrd:planter');
    // on the south side only small ones by the steps: the GJB landing's founders' wall stands beside this bed (March 2026 walk 2:56)
    for (const [ts, to, k] of e > 0 ? [[12.0, 7.0, 0.8], [10.9, 5.0, 0.5], [11.0, 8.1, 0.52], [13.1, 8.5, 0.6]] : [[9.6, 8.0, 0.55], [10.6, 5.0, 0.4]]) { const t = O(e * ts, to); kit.addTree('ficus', t[0], t[1], k); } // full down to the bed
    for (let i = 0; i < 18; i++) { const o = 5 + r() * 3.2, lim = Math.min(3.6, R + o * 0.89 - S0 - 1.1); if (lim < 0.5) continue; const q = O(e * (S0 + 0.45 + r() * lim), o), s = r(); if (i % 9 === 4) kit.addPlant('duranta', q[0], 0.48, q[1], 1.15 + s * 0.35); else if (i % 3) kit.addPlant('iresine', q[0], 0.48, q[1], 1.05 + s * 0.4); else cycad(kit, q[0], 0.5, q[1], 0.8 + s * 0.7); } // (2025 walk 3:16: a purple hedge with a golden ball)
  }

  // ---------------------------------------------------------------- portal: dark frame round the frameless panes (panes and doors: mrdInterior.ts mrdGlazing)
  const PW = MRD_FRONT.portal, PT = 5.65;
  w.plain(0, U(-PW), 0, 7.8); w.plain(U(PW), w.len, 0, 7.8); w.plain(U(-PW), U(PW), PT, 7.8);
  for (const e of [-1, 1]) w.box('metal', U(e * (PW - 0.17)), 0.08, F0, PT, 0.34, 0.5, K.dark);
  w.box('metal', U(0), 0.08, PT - 0.62, PT, PW * 2, 0.5, K.dark);
  for (let k = 0; k < 40; k++) w.box('metal', U(-PW + 0.55 + (k * (PW * 2 - 1.1)) / 39), 0.345, PT - 0.54, PT - 0.1, 0.05, 0.03, K.slate);

  // ---------------------------------------------------------------- canopy: soffit rises to a leaning fascia
  blade(kit, O, [{ o: 0, y: PT, a: -R, b: R }, { o: 2.5, y: 6.0, a: -R - 2.2, b: R + 2.2 }, { o: 3.3, y: 6.85, a: -R - 2.9, b: R + 2.9 }, { o: 0, y: 7.0, a: -R, b: R }], [K.soffit, K.white, K.white, K.white]);
  C.addPolygon([O(-R, 0), O(R, 0), O(R + 2.9, 3.3), O(-R - 2.9, 3.3)], 1.3, 'concrete', 'mrd:canopy', 5.7);
  for (const s of [-3.4, 3.4]) { const p = O(s, 1.9); kit.box('metal', p[0], 5.78, p[1], 0.12, 0.3, 0.12, rot, K.black); }
  for (const s of [-6, -2, 2, 6]) { const p = O(s, 1.2); kit.box('emissive', p[0], 5.8, p[1], 0.26, 0.03, 0.26, rot, col('#ffffff')); }

  // ---------------------------------------------------------------- mirror glass between perforated fins, then the deck
  // the glass stands 0.8 m back, its fins splay out to the portal's width; the slab over it is thin and shallow
  const GW = 5.95, GT = 12.3, GO = -0.75, DK = 6.95;
  kit.buf('glass', mid[0], mid[1]).wallQuad(O(-GW, GO), O(GW, GO), DK, GT, MIRROR, 0.5, true);
  for (let k = 0; k <= 12; k++) w.box('metal', U(-GW + (GW * 2 * k) / 12), GO + 0.01, DK, GT, 0.025, 0.03, K.slate);
  for (const y of [8.25, 9.6, 10.95]) w.box('metal', U(0), GO + 0.01, y, y + 0.025, GW * 2, 0.03, K.slate);
  w.box('metal', U(0), GO + 0.06, GT - 0.16, GT, GW * 2, 0.12, K.dark);
  for (const e of [-1, 1]) {
    const f = e > 0 ? wall(ctx, O(GW, GO), O(PW, 0.02)) : wall(ctx, O(-PW, 0.02), O(-GW, GO));
    f.box('metal', f.len / 2, -0.03, DK, GT, f.len, 0.06, K.slate);
    for (let k = 0; k < 6; k++) for (let j = 0; j < 17; j++) if ((k + j) % 2) f.box('metal', (f.len * (k + 0.5)) / 6, 0.015, DK + 0.1 + j * 0.3, DK + 0.32 + j * 0.3, f.len / 6 - 0.05, 0.02, K.grey);
  }
  w.plain(0, U(-PW), DK - 0.1, GT + 0.1); w.plain(U(PW), w.len, DK - 0.1, GT + 0.1);
  w.flat(U(-PW), U(PW), GO, 0.02, DK, true); w.flat(U(-PW), U(PW), GO, 0.02, GT, false);
  blade(kit, O, [{ o: 0, y: GT - 0.02, a: -R, b: R }, { o: 1.3, y: 12.5, a: -R - 1.1, b: R + 1.1 }, { o: 1.8, y: FR + 0.02, a: -R - 1.6, b: R + 1.6 }, { o: 0, y: FR + 0.02, a: -R, b: R }], [K.soffit, K.white, col('#a5a49f'), K.white], false);
  C.addPolygon([O(-R, 0), O(R, 0), O(R + 1.6, 1.8), O(-R - 1.6, 1.8)], FR - GT, 'concrete', 'mrd:bridge', GT);
  rails.run([O(-R - 1.35, 1.66), O(R + 1.35, 1.66)], FR);
  roofPiece(ctx, [O(-13.1, 0), O(13.1, 0), O(12.9, -2.1), O(-14.1, -2.1)], FR, SEED);
  { // the PES panel on the terrace beside the north tower (178–182 s)
    const p = O(5.4, 1.2), q = O(5.4, 1.27);
    kit.box('white', p[0], FR + 1.35, p[1], 5.4, 1.9, 0.12, rot, K.white, 0.5); kit.signQuad(signs.pesPanel, q[0], FR + 1.35, q[1], 5.2, 1.75, n[0], n[1], true);
    for (const s of [3.2, 7.6]) { const e = O(s, 1.1); kit.box('metal', e[0], FR + 0.25, e[1], 0.08, 0.5, 0.08, rot, K.dark); }
  }
}

// ============================================================================================== towers
/** Entrance tower: north (e = 1) or south (e = −1), mirrored about the entrance axis. */
function tower(ctx: ShellCtx, rails: Rails, e: 1 | -1): void {
  const { kit } = ctx, P = e > 0 ? MRD_NE : MRD_SE, C = kit.collision;
  const [inner, tip, road] = e > 0 ? [P[0], P[1], P[2]] : [P[6], P[5], P[4]];
  const edge = (a: V2, b: V2) => (e > 0 ? wall(ctx, a, b) : wall(ctx, b, a));
  // ---------------------------------------------------------------- splayed face: rounded window, dark glass corner, notch over it. m() maps metres from its inner end
  const w = edge(inner, tip), L = w.len, m = (a: number, b: number): [number, number] => (e > 0 ? [a, b] : [L - b, L - a]);
  const CY = 6.5, [n0, n1] = m(L - 3.0, L - 0.35), N0 = 8.1, N1 = 10.5, ND = 1.5;
  w.plain(0, L, 0, N0); w.plain(0, L, N1, FR); w.plain(0, n0, N0, N1); w.plain(n1, L, N0, N1);
  w.side(n0, 0, -ND, N0, N1, 1); w.side(n1, 0, -ND, N0, N1, -1); w.flat(n0, n1, 0, -ND, N0, true); w.flat(n0, n1, 0, -ND, N1, false); w.plain(n0, n1, N0, N1, -ND);
  w.box('glass', (n0 + n1) / 2, -ND + 0.04, N0, N1 - 0.1, (n1 - n0) * 0.6, 0.05, PANE);
  rails.run([w.at(n0 + 0.04, -0.06), w.at(n1 - 0.04, -0.06)], N0, 1.0);
  { // window with rounded corners
    const [a, b] = m(0.45, 2.7), y0 = F0 + 0.1, y1 = F0 + 3.3, rr = 0.3, u = (a + b) / 2, cb = kit.buf('metal', w.at(u)[0], w.at(u)[1]);
    w.box('metal', u, 0.03, y0, y1, b - a - rr * 2, 0.12, K.dark); w.box('metal', u, 0.03, y0 + rr, y1 - rr, b - a, 0.12, K.dark);
    for (const [cu, cy, a0] of [[b - rr, y1 - rr, 0], [a + rr, y1 - rr, 1], [a + rr, y0 + rr, 2], [b - rr, y0 + rr, 3]] as number[][]) for (let k = 0; k < 4; k++) {
      const q = (t: number): P3 => y3(w.at(cu + Math.cos(t) * rr, 0.09), cy + Math.sin(t) * rr), t0 = ((a0 + k / 4) * Math.PI) / 2, t1 = ((a0 + (k + 1) / 4) * Math.PI) / 2;
      quad3(cb, [y3(w.at(cu, 0.09), cy), q(t0), q(t1), q(t1)], [w.n[0], 0, w.n[1]], K.dark);
    }
    w.box('glass', u, 0.1, y0 + 0.14, y1 - 0.14, b - a - 0.28, 0.03, PANE);
    for (let k = 1; k < 4; k++) w.box('metal', a + ((b - a) * k) / 4, 0.12, y0 + 0.14, y1 - 0.14, 0.045, 0.03, K.dark);
    for (let k = 1; k < 5; k++) { const y = y0 + ((y1 - y0) * k) / 5; w.box('metal', u, 0.12, y - 0.02, y + 0.02, b - a - 0.28, 0.03, K.dark); }
  }
  const v = edge(tip, road), VL = v.len, mv = (a: number, b: number): [number, number] => (e > 0 ? [a, b] : [VL - b, VL - a]);
  v.plain(0, VL, 0, FR);
  // dark reflective glass round the corner, up to the canopy
  const gw = 2.5, gv = 2.2;
  glazing(w, ...m(L - gw, L + 0.06), 0.5, CY, 0.05, 2, 4, 0.06, K.black, MIRROR_DARK);
  glazing(v, ...mv(-0.06, gv), 0.5, CY, 0.05, 2, 4, 0.06, K.black, MIRROR_DARK);
  for (const [q, [a, b]] of [[w, m(L - gw - 0.25, L - gw)], [v, mv(gv, gv + 0.25)]] as [BayWall, [number, number]][]) q.box('metal', (a + b) / 2, 0.05, 0.4, CY, b - a, 0.16, K.slate);
  { // angular canopy round the prow: sloped underside, thin edge
    const D = 1.7, ua = e > 0 ? L - 3.5 : 3.5, vb = e > 0 ? 3.2 : VL - 3.2, a0 = w.at(ua), a1 = w.at(ua, D * 0.75), b0 = v.at(vb), b1 = v.at(vb, D * 0.75);
    const k = 1 + w.n[0] * v.n[0] + w.n[1] * v.n[1], c1: V2 = [tip[0] + ((w.n[0] + v.n[0]) / k) * D, tip[1] + ((w.n[1] + v.n[1]) / k) * D];
    const b = kit.buf('stone', tip[0], tip[1]), yo = 7.0, yt = 7.5, yi = CY - 0.05, l = 1 / Math.hypot(0.35, 1);
    for (const [q, p0, p1, q0, q1] of [[w, a0, tip, a1, c1], [v, tip, b0, c1, b1]] as [BayWall, V2, V2, V2, V2][]) {
      quad3(b, [y3(p0, yi), y3(p1, yi), y3(q1, yo), y3(q0, yo)], [q.n[0] * 0.35 * l, -l, q.n[1] * 0.35 * l], K.soffit);
      quad3(b, [y3(q0, yo), y3(q1, yo), y3(q1, yt), y3(q0, yt)], [q.n[0], 0, q.n[1]], K.white);
      quad3(b, [y3(p0, yt + 0.12), y3(p1, yt + 0.12), y3(q1, yt), y3(q0, yt)], [0, 1, 0], K.white);
    }
    for (const [p, q, t, s] of [[a0, a1, w.t, -e], [b0, b1, v.t, e]] as [V2, V2, V2, number][]) quad3(b, [y3(p, yi), y3(q, yo), y3(q, yt), y3(p, yt + 0.12)], [t[0] * s, 0, t[1] * s], K.white);
    C.addPolygon([a0, tip, b0, b1, c1, a1], 1.0, 'concrete', 'mrd:canopy', CY);
  }
  // ---------------------------------------------------------------- the other faces
  /** Window in a deep projecting frame with blades across it. */
  const big = (q: BayWall, u0: number, u1: number, y0: number, y1: number, c: THREE.Color, dep: number) => {
    const u = (u0 + u1) / 2, t = 0.38;
    q.box('stone', u, dep / 2, y0 - t, y0, u1 - u0 + 2 * t, dep, c); q.box('stone', u, dep / 2, y1, y1 + t, u1 - u0 + 2 * t, dep, c);
    for (const s of [u0 - t / 2, u1 + t / 2]) q.box('stone', s, dep / 2, y0, y1, t, dep, c);
    glazing(q, u0, u1, y0, y1, 0.05, Math.round((u1 - u0) / 1.5), 3, 0.08);
    for (let k = 1; k < 9; k++) { const y = y0 + ((y1 - y0) * k) / 9; q.box('metal', u, 0.3, y - 0.03, y + 0.03, u1 - u0, 0.16, K.grey); }
  };
  const Z0 = zone(0), Z1 = zone(1), Z2 = zone(2, 0.7);
  if (e > 0) {
    const short = wall(ctx, P[2], P[3]); short.plain(0, short.len, 0, FR);
    const east = wall(ctx, P[3], P[4]), st = row(4, 1, east.len - 0.6, 1.5);
    east.field(0, east.len, 0, FR, st, [Z0]); for (const [a, b] of st) east.strip(a, b, Z0, 0.25, null);
    big(east, 1.3, 10.4, 6.4, 12.2, K.slate, 0.75); east.pipe(east.len - 0.8, 0, FR);
    for (const [a, b, k] of [[P[4], P[5], 4], [P[5], P[6], 2]] as [V2, V2, number][]) {
      const q = wall(ctx, a, b), s = row(k, 0.4, q.len - 0.4, 1.6);
      q.field(0, q.len, 0, FR, s, [Z0, Z1, Z2]); for (const [c, d] of s) for (const z of [Z0, Z1, Z2]) q.strip(c, d, z, 0.25, null);
      q.pipe(0.5, 0, FR);
    }
    for (const [x, z] of [[68, -172], [70.5, -173]] as V2[]) tank(ctx, x, FR, z);
  } else {
    const south = wall(ctx, P[3], P[4]), st = row(6, 1, south.len - 1.6, 1.5).filter((s) => s[1] < 3.6 || s[0] > 13.5);
    south.field(0, south.len, 0, FR, st, [Z0, Z1]); for (const [a, b] of st) for (const z of [Z0, Z1]) south.strip(a, b, z, 0.25, null);
    big(south, 4.6, 12.6, 5.4, 12.2, K.terra, 0.8);
    glazing(south, 5, 12.2, 0.9, 3.6, 0.04, 5, 2, 0.08);
    south.pipe(3.9, 0, FR); south.pipe(south.len - 3.2, 0, FR);
    for (const [a, b, k] of [[P[1], P[2], 1], [P[2], P[3], 3]] as [V2, V2, number][]) { // towards the theatre: big dark panes, condensers under some
      const q = wall(ctx, a, b), s = row(k, 0.15, q.len - 0.15, (q.len - 0.3) / k - 0.55);
      q.plain(0, q.len, 0, FR);
      s.forEach(([c, d], i) => { [zone(0, 0, 2.9), zone(1, 0.35, 2.55), zone(2, 0.35, 2.3)].forEach((z, f) => pane(q, c, d, z, f === 0)); for (const f of [1, 2]) if ((f + i) % 2) ac(q, c + 0.6, 1.95 + f * FH); });
    }
    for (const [x, z] of [[48, -132], [50, -131.4]] as V2[]) tank(ctx, x, FR, z);
    // foot of granite slabs down to the falling pavement
    for (const [a, b] of [[P[3], P[4]], [P[4], P[5]]]) { const q = wall(ctx, a, b), l = q.len; q.box('flamed', l / 2, 0.05, DIP_FOOT, 0.2, l + 0.1, 0.12, K.granite); q.box('polished', l / 2, 0.06, 0.2, 0.26, l + 0.14, 0.17, K.graniteDark); q.box('dark', l / 2, 0.05, -1.3, -1.288, l + 0.1, 0.128, K.grey); for (let s = 1.5; s < l; s += 1.5) q.box('dark', s, 0.05, DIP_FOOT, 0.2, 0.012, 0.128, K.grey); }
  }
  // ---------------------------------------------------------------- roof: patterned rail round the edge, condensers behind the splayed face
  roofWithHoles(ctx, P.slice(), [], FR, SEED + 1);
  const ring = e > 0 ? P.slice(0, 7) : P.slice(1, 7), ctr = polyCentroid(P);
  rails.run(ring.map(([x, z]) => { const l = Math.hypot(ctr[0] - x, ctr[1] - z); return [x + ((ctr[0] - x) / l) * 0.28, z + ((ctr[1] - z) / l) * 0.28] as V2; }), FR + 0.12);
  for (let i = 0; i + 1 < ring.length; i++) { const q = wall(ctx, ring[i], ring[i + 1]); q.box('white', q.len / 2, -0.12, FR - 0.02, FR + 0.12, q.len + 0.1, 0.36, K.white); }
  for (let k = 0; k < 5; k++) { const p = w.at((L * (k + 0.5)) / 5, -1.6), f = w.at((L * (k + 0.5)) / 5, -1.425); kit.box('white', p[0], FR + 0.42, p[1], 0.86, 0.72, 0.34, w.rot, K.shade, 0.5); kit.box('dark', f[0], FR + 0.44, f[1], 0.5, 0.5, 0.01, w.rot, K.black); }
}

// ============================================================================================== central wings
function mainWing(ctx: ShellCtx, signs: SignUVs, rails: Rails): void {
  const { kit } = ctx, par = MN + 0.6, T = MRD_LV.f0; // T = the theatre plaza along the south-west face, level with the ground floor
  const Zn = [zone(0), zone(1), zone(2), zone(3, 0.6, 1.9)], Zg = [zone(0, 0.5, 2.4), zone(1, 0.5, 2.4), zone(2, 0.5, 2.4), zone(3, 0.4, 2.1)];
  const strips = (w: BayWall, n: number, sw: number, y0: number, zs: Zone[]) => { const s = row(n, 0.4, w.len - 0.4, sw); w.field(0, w.len, y0, par, s, zs); for (const [a, b] of s) for (const z of zs) w.strip(a, b, z, 0.25, null); cope(ctx, w, MN, par); };
  // over the terrace: glazed doors, set behind the rail
  const back = wall(ctx, O(-14.13, -2.1), O(13.06, -2.1));
  back.plain(0, back.len, FR, par); cope(ctx, back, MN, par);
  for (const u of [5, 10.4, 15.8]) glazing(back, u - 1.9, u + 1.9, FR + 0.1, FR + 2.9, 0.03, 3, 2, 0.08);
  // north-east and south returns over the towers, north face (no recent source: plain with strips)
  strips(wall(ctx, [71.66, -162.81], [59.3, -169.6]), 4, 1.6, FR, [Zn[3]]);
  strips(wall(ctx, [43.6, -141], [57.59, -139.54]), 4, 1.6, FR, [Zn[3]]);
  const north = wall(ctx, [59.3, -169.6], [34.8, -180.9]); strips(north, 7, 1.6, 0, Zn); north.pipe(1, 0, par); north.pipe(14.5, 0, par); ac(north, 5.4, 5.9); ac(north, 12.7, 9.9); ac(north, 20, 5.9);
  strips(wall(ctx, [34.8, -180.9], [31.1, -183.2]), 1, 1.6, 0, Zn);

  // ---------------------------------------------------------------- theatre side
  // u along the wall from its west corner, o out from it. Positions from the angles in cWKYL-ruQ_E 2:32 (stage, August 2021)
  // on the wall line; what is new or changed since from gjb_tour 11:56–12:02 (2024/25) and cFQAKKwyeWY 3:14–3:20 (March 2026)
  const D0 = mrdAt(-20.95, 22), D1 = mrdAt(-20.602, 19), w = wall(ctx, [15, -154], D0), L = w.len, C = kit.collision, at = (u: number, o: number) => w.at(u, o);
  const TR = T + 3.2, V0 = 12.4, V1 = 20.2, VD = 2.5, SD = 2.15, ML0 = 10.1, WB = T + 2.65; // terrace on the projecting bay, the bay, its depth, the stair's, start of its half landing, foot of the white band
  w.plain(0, L, 0, par); cope(ctx, w, MN, par);
  const bars = (q: BayWall, u0: number, u1: number, y0: number, y1: number, curtain = 0) => {
    q.box('dark', (u0 + u1) / 2, 0.02, y0, y1, u1 - u0, 0.06, K.black); if (curtain) q.box('plaster', u0 + curtain / 2 + 0.1, 0.055, y0 + 0.05, y1 - 0.05, curtain, 0.01, col('#b9ad93'));
    for (let y = y0 + 0.1; y < y1; y += 0.115) q.box('metal', (u0 + u1) / 2, 0.09, y, y + 0.022, u1 - u0, 0.022, K.steel);
  };
  const sg = new GeoBuffer({ color: true });
  const stone = (a: V2, b: V2, n: number[], y0: number, y1: number, seed: number, tone = new THREE.Color(1, 1, 1)) => quad3(sg, [y3(a, y0), y3(b, y0), y3(b, y1), y3(a, y1)], [n[0], 0, n[1]], tone.clone().multiplyScalar(0.95 + (seed % 5) * 0.02), 1 / 2.4);
  // west corner: dark recess under the overhanging wall, then stone with grilles under the balcony
  w.box('dark', 1.75, 0.02, T, T + 2.25, 3.1, 0.05, K.black); w.pipe(3.5, T + 2.2, par);
  stone(w.at(3.6, 0.1), w.at(V0, 0.1), w.n, T, T + 2.65, 811, new THREE.Color(0.42, 0.36, 0.31)); // dark brown stone behind the condensers
  bars(w, 4.2, 4.95, T + 1.0, T + 2.5); w.box('dark', 6.75, 0.2, T + 0.9, T + 2.65, 2.1, 0.06, K.black);
  { // balcony on a round column, level with the door and the terrace; nine steps down in front of the door to a half landing, then a broad flight to the plaza (3:33–3:36)
    const A = TR, ML = T + 1.76, slab = (u0: number, u1: number, o0: number, o1: number, y: number, h: number) => w.box('concrete', (u0 + u1) / 2, (o0 + o1) / 2, y - h, y, u1 - u0, o1 - o0, K.white);
    slab(4.2, 6.6, 0, SD, A, 0.26); slab(6.6, V0, 0, 0.95, A, 0.26); slab(ML0, V0, 0.95, SD, ML, 0.24);
    const cp = w.at(5.6, 1.7); kit.buf('white', cp[0], cp[1]).cylinder(cp[0], T, cp[1], 0.17, A - T - 0.25, 14, K.white);
    const n = 9, run = (ML0 - 6.6) / n, rs = (A - ML) / n, tread = col('#5d6266');
    for (let k = 0; k < n; k++) { const y = A - (k + 1) * rs, u = 6.6 + run * (k + 0.5); w.box('concrete', u, (0.95 + SD) / 2, y - 0.3, y - 0.025, run + 0.01, SD - 0.95, K.white); w.box('granite', u - 0.01, (0.95 + SD) / 2, y - 0.03, y, run + 0.03, SD - 0.93, tread); }
    const n2 = 11, run2 = 0.29, rs2 = (ML - T) / n2, F = (n2 - 1) * run2;
    for (let k = 0; k < n2 - 1; k++) { const y = ML - (k + 1) * rs2, o = SD + run2 * (k + 0.5); w.box('concrete', (ML0 + V0) / 2 + 0.05, o, Math.max(T, y - 0.5), y - 0.025, V0 - ML0 - 0.1, run2 + 0.01, K.white); w.box('granite', (ML0 + V0) / 2 + 0.05, o + 0.015, y - 0.03, y, V0 - ML0 - 0.06, run2 + 0.03, tread); }
    const e0 = ML0 + 0.05, e1 = V0 - 0.03;
    C.addRamp([w.at(e0, SD - 0.02), w.at(e1, SD - 0.02), w.at(e1, SD + F), w.at(e0, SD + F)], w.at((e0 + e1) / 2, SD + F), w.at((e0 + e1) / 2, SD), T, ML, 'concrete', 'stair');
    C.addPolygon([w.at(ML0, 0.95), w.at(V0, 0.95), w.at(V0, SD), w.at(ML0, SD)], ML - T, 'concrete', 'landing', T);
    C.addPolygon([w.at(4.2, 0), w.at(V0, 0), w.at(V0, 0.95), w.at(4.2, 0.95)], A - T + 1.1, 'concrete', 'mrd:solid', T); C.addPolygon([w.at(4.2, 0.95), w.at(ML0, 0.95), w.at(ML0, SD), w.at(4.2, SD)], A - T + 1.1, 'concrete', 'mrd:solid', T); // the upper flight is chained off
    for (const u of [e0 + 0.02, e1 - 0.02]) { rails.slope(y3(w.at(u, SD), ML), y3(w.at(u, SD + F), T + 0.05)); C.addSegment(w.at(u, SD), w.at(u, SD + F * 0.7), 0.08, ML - T + 1, 'metal', 'mrd:rail', T); }
    rails.run([w.at(4.25, 0.1), w.at(4.25, SD - 0.06), w.at(6.6, SD - 0.06)], A); rails.slope(y3(w.at(6.6, SD - 0.06), A), y3(w.at(ML0, SD - 0.06), ML)); rails.run([w.at(6.7, 0.98), w.at(V0, 0.98)], A);
    { const m = kit.buf('metal', w.at(ML0)[0], w.at(ML0)[1]), a = w.at(ML0 + 0.03, 1.0), b = w.at(ML0 + 0.03, SD - 0.06); for (let k = 0; k < 6; k++) { const g = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, ML + 0.95 - 0.5 * t * (1 - t), a[1] + (b[1] - a[1]) * t]; m.beam(g(k / 6), g((k + 1) / 6), 0.035, 0.035, K.steel); } }
    // double door under a sloping sheet canopy
    w.box('metal', 8.65, 0.04, TR, TR + 2.35, 1.95, 0.12, K.dark); for (const u of [8.18, 9.12]) w.box('metal', u, 0.1, TR + 0.06, TR + 2.25, 0.88, 0.04, col('#1c1f24')); for (const u of [8.56, 8.74]) w.box('metal', u, 0.16, TR + 0.7, TR + 1.7, 0.035, 0.05, K.steel);
    blade(kit, at, [{ o: 0, y: TR + 2.95, a: 7.2, b: 10.1 }, { o: 1.15, y: TR + 2.55, a: 7.2, b: 10.1 }, { o: 1.15, y: TR + 2.62, a: 7.2, b: 10.1 }, { o: 0, y: TR + 3.03, a: 7.2, b: 10.1 }], [col('#8e7a55'), col('#5b4a33'), K.white, K.white]);
    for (const [u, o] of [[4.7, 1.7], [6.1, 1.8]]) { const p = w.at(u, o); kit.buf('stone', p[0], p[1]).cylinder(p[0], A, p[1], 0.17, 0.3, 9, col('#7c4b38')); cycad(kit, p[0], A + 0.3, p[1], 1.05); }
    // three large condensers under the balcony
    for (const u of [6.6, 8.1, 9.6]) { const o = SD + 0.75; w.box('white', u, o, T + 0.08, T + 1.5, 1.05, 0.42, col('#dfe1e1')); for (const f of [0.43, 1.1]) { const p = w.at(u - 0.12, o + 0.216); kit.signQuad(signs.acFan, p[0], T + f, p[1], 0.62, 0.62, w.n[0], w.n[1], false); } w.box('paint', u + 0.42, o + 0.215, T + 1.24, T + 1.36, 0.13, 0.01, col('#2f63a8')); }
    C.addPolygon([w.at(6.0, SD), w.at(10.0, SD), w.at(10.0, SD + 1), w.at(6.0, SD + 1)], 1.5, 'metal', 'mrd:solid', T);
  }
  { // projecting bay: stone foot, ribbon window behind bars, white band, railed terrace level with the door
    const f = wall(ctx, w.at(V0, VD), w.at(V1, VD)), wl = wall(ctx, w.at(V0, 0), w.at(V0, VD)), er = wall(ctx, w.at(V1, VD), w.at(V1, 0)), W = f.len;
    for (const q of [f, wl, er]) { q.plain(0, q.len, T - 0.1, TR + 0.85); q.box('white', q.len / 2, -0.06, TR + 0.85, TR + 0.92, q.len + 0.1, 0.26, K.white); q.box('white', q.len / 2, 0.03, WB, WB + 0.05, q.len, 0.08, K.shade); }
    stone(f.at(0, 0.08), f.at(W, 0.08), f.n, T, T + 1.2, 820); stone(f.at(0, 0.08), f.at(0.6, 0.08), f.n, T + 1.2, WB, 821); stone(f.at(W - 2.1, 0.08), f.at(W, 0.08), f.n, T + 1.2, WB, 822);
    stone(wl.at(0, 0.08), wl.at(VD, 0.08), wl.n, T, T + 1.2, 823); stone(wl.at(0, 0.08), wl.at(0.7, 0.08), wl.n, T + 1.2, WB, 824); stone(wl.at(1.6, 0.08), wl.at(VD, 0.08), wl.n, T + 1.2, WB, 825); stone(er.at(0, 0.08), er.at(VD, 0.08), er.n, T, WB, 826);
    bars(f, 0.6, W - 2.1, T + 1.2, WB, 0.95); bars(wl, 0.7, 1.6, T + 1.2, WB);
    w.flat(V0, V1, 0, VD, TR, true);
    C.addPolygon([w.at(V0, 0), w.at(V1, 0), w.at(V1, VD), w.at(V0, VD)], TR - T + 1.35, 'concrete', 'mrd:solid', T);
    rails.run([w.at(V0 + 0.05, 1.0), w.at(V0 + 0.05, VD - 0.1), w.at(V1 - 0.1, VD - 0.1), w.at(V1 - 0.1, 0.05)], TR + 0.9, 0.5);
    // over it: a thin folded roof on pipes, a white box, a brown hood and a bent beam, no windows
    for (const [a, b, y] of [[10.4, 12.7, 9.35], [12.7, 15.9, 9.2], [15.9, 19.8, 9.3]]) { w.box('white', (a + b) / 2, 0.6, y, y + 0.1, b - a, 1.2, K.white); w.box('dark', (a + b) / 2, 1.18, y - 0.07, y + 0.03, b - a, 0.05, col('#4b4238')); }
    for (const u of [10.5, 12.7, 15.9, 19.5]) w.box('metal', u, 1.1, u < V0 ? TR + 0.85 : TR + 0.9, 9.3, 0.05, 0.05, K.grey);
    w.box('white', 12.0, 0.4, 6.2, 7.9, 1.9, 0.8, K.white);
    blade(kit, at, [{ o: 0, y: 7.0, a: 12.95, b: 14.6 }, { o: 1.0, y: 7.55, a: 12.95, b: 14.3 }, { o: 1.0, y: 7.7, a: 12.95, b: 14.3 }, { o: 0, y: 7.95, a: 12.95, b: 14.6 }], [col('#6d5a45'), col('#5b4a33'), K.white, K.white]);
    const bb = kit.buf('stone', w.at(17)[0], w.at(17)[1]); for (let k = 0; k < 6; k++) { const g = (t: number): P3 => y3(w.at(15.95 + 2.7 * t, 0.8), 7.45 - 0.2 * Math.sin(Math.PI * t)); bb.beam(g(k / 6), g((k + 1) / 6), 0.1, 0.24, col('#5f4c39')); }
    w.box('dark', 16.4, 0.02, 7.7, 8.7, 0.12, 0.04, K.black);
  }
  { const m = new THREE.Mesh(sg.toGeometry(), new THREE.MeshStandardMaterial({ map: coursedTexture(), vertexColors: true, roughness: 0.95, metalness: 0 })); m.name = 'mrd:coursed'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); kit.group.add(m); }
  { // stair along the bay to the first-floor landing beside the MCA door, sheet panels under it; pots on its steps, its foot chained
    const o0 = VD + 0.2, o1 = o0 + 1.4, u0 = 13.7, u1 = 21.0, n = 26, run = (u1 - u0) / n, F1 = MRD_LV.f1, rs = (F1 - T) / n, sheet = col('#a3a28d');
    for (let k = 0; k < n; k++) { const y = T + (k + 1) * rs; w.box('concrete', u0 + run * (k + 0.5), (o0 + o1) / 2, Math.max(T, y - 0.34), y, run + 0.01, o1 - o0, k % 2 ? K.shade : K.white); }
    w.box('concrete', (u1 + L) / 2, o1 / 2, F1 - 0.24, F1, L - u1, o1, K.white);
    for (let u = 17.6; u < L - 0.1; u += 0.62) { const h = u < u1 ? T + (Math.floor((u - u0) / run) - 1) * rs - 0.3 : F1 - 0.24; w.box('metal', u + 0.31, o1 - 0.12, T, h, 0.625, 0.05, sheet.clone().multiplyScalar(0.92 + ((u * 7) % 1) * 0.12)); }
    { const s = wall(ctx, w.at(L - 0.06, o1), w.at(L - 0.06, 0)); s.box('metal', s.len / 2, 0, T, F1 - 0.24, s.len, 0.05, sheet); }
    rails.slope(y3(w.at(u0, o1 - 0.06), T + 0.1), y3(w.at(u1, o1 - 0.06), F1)); rails.slope(y3(w.at(u0, o0 + 0.06), T + 0.1), y3(w.at(u1, o0 + 0.06), F1)); rails.run([w.at(u1, o1 - 0.06), w.at(L - 0.1, o1 - 0.06), w.at(L - 0.1, 0.08)], F1);
    for (let k = 1; k < n; k += 2) { const p = w.at(u0 + run * (k + 0.5), o1 - 0.3); pottedPlant(kit, p[0], T + (k + 1) * rs, p[1], 0.5); }
    rails.run([w.at(u0 - 0.05, o0), w.at(u0 - 0.05, o1)], T);
    C.addPolygon([w.at(u0 - 0.1, VD), w.at(L, VD), w.at(L, o1), w.at(u0 - 0.1, o1)], F1 - T + 1, 'concrete', 'mrd:solid', T); C.addPolygon([w.at(V1, 0), w.at(L, 0), w.at(L, VD), w.at(V1, VD)], F1 - T + 1, 'concrete', 'mrd:solid', T);
    for (const y of [F1, F1 + FH]) { w.box('dark', 22.9, 0.03, y, y + 2.5, 1.15, 0.08, K.black); for (let k = 0; k < 16; k++) w.box('metal', 22.9, 0.09, y + 0.1 + k * 0.15, y + 0.14 + k * 0.15, 1.1, 0.05, K.grey); }
    w.vent(21.2, 21.8, 8.3, 0.45, 0.03, 3); ac(w, 21.4, 11.4);
  }
  // over the ground-floor door (its wall up to the 2nd floor belongs to the interior), the name plate beside it
  const door = wall(ctx, D0, D1), dl = door.len; door.plain(0, dl, MRD_LV.u2, par); cope(ctx, door, MN, par);
  for (const z of Zg.slice(2)) pane(door, 0.5, dl - 0.5, z, false);
  { const p = door.at(dl / 2, 0.08); door.box('dark', dl / 2, 0.03, T + 3.0, T + 4.0, 2.4, 0.08, col('#33262d')); kit.signQuad(signs.mcaSign, p[0], T + 3.5, p[1], 2.3, 0.94, door.n[0], door.n[1], true); }
  for (const [a, b] of [[D1, mrdAt(-20.176, 15.3)], [mrdAt(-20.176, 15.3), [43.6, -141]]] as [V2, V2][]) {
    // (the window bay of the atrium stands behind the longer one: its wall up to the 2nd floor belongs to the interior)
    const q = wall(ctx, a, b), bay = q.len > 2; q.plain(0, q.len, bay ? MRD_LV.u2 : 0, par); cope(ctx, q, MN, par);
    if (bay) for (const z of Zg.slice(2)) pane(q, 0.35, q.len - 0.35, z, false);
  }

  // ---------------------------------------------------------------- roof: open over the atrium, two long upstands with angular slabs at their ends (satellite 2026)
  const A = MRD_LV.atrium, hole: V2[] = [mrdAt(A.s0, A.t0), mrdAt(A.s1, A.t0), mrdAt(A.s1, A.t1), mrdAt(A.s0, A.t1)];
  const outline: V2[] = [[71.66, -162.81], [59.3, -169.6], [34.8, -180.9], [31.1, -183.2], [33, -172], [28, -158], [15, -154], D0, D1, mrdAt(-20.176, 15.3), [43.6, -141], [57.59, -139.54]];
  roofWithHoles(ctx, outline, [hole], MN, SEED + 2);
  for (const [t, s0, s1] of [[13.6, -15, 10], [35.2, -3.4, 8.6]]) {
    kit.segBox('white', mrdAt(s0, t), mrdAt(s1, t), MN, MN + 1.1, 1.2, K.white, 0, 0, 0.5);
    for (const [s, k] of [[s0, -1], [s1, 1]] as V2[]) { const p = [mrdAt(s, t - 1.7), mrdAt(s + k * 2, t), mrdAt(s, t + 1.7), mrdAt(s - k * 1.4, t)]; kit.buf('white', p[0][0], p[0][1]).flatPoly(p, MN + 1.35, K.white, 0.5); for (let i = 0; i < 4; i++) kit.segBox('white', p[i], p[(i + 1) % 4], MN + 1.0, MN + 1.35, 0.12, K.white, 0, 0, 0.5); }
  }
  for (const [x, z] of [[47, -171], [49, -171.8], [30, -160], [31.6, -159.6]] as V2[]) tank(ctx, x, MN, z);
}

// ============================================================================================== auditorium
/** Tall plain hall: vertical ribs, a few louvres high up, pipes; low faceted roof (satellite). */
function auditorium(ctx: ShellCtx): void {
  const { kit } = ctx, P = BUILDINGS.find((b) => b.id === 'mrd')!.poly, H = MRD_TOP.aud, beige = col('#b3b4b2'), RIB = col('#c3c5c5');
  P.forEach((a, i) => {
    if (i === 5 || i === 6) return; // against the central wings
    const b = P[(i + 1) % P.length], n = outwardNormal(P, a, b), w0 = wall(ctx, a, b, 'mrdHall'), w = w0.n[0] * n[0] + w0.n[1] * n[1] > 0 ? w0 : wall(ctx, b, a, 'mrdHall');
    w.box('plaster', w.len / 2, 0.1, H - 0.5, H, w.len + 0.2, 0.24, RIB);
    if (i === MRD_EXIT.wall) { // the fire exit: steel double doors folded back against the wall, a slab over them
      const m = w.len / 2, e = MRD_EXIT.half, f = MRD_LV.f0, h = f + MRD_EXIT.h, C = kit.collision, L = 1.7, n = 11, run = 0.3, half = e + 0.35, conc = col('#a5a39c'), end = L + (n - 1) * run;
      w.plain(0, m - e, 0, H); w.plain(m + e, w.len, 0, H); w.plain(m - e, m + e, h, H); w.plain(m - e, m + e, 0, f);
      for (const q of [-1, 1]) { w.box('metal', m + q * (e + 0.56), 0.07, f + 0.03, h - 0.03, 1.1, 0.05, col('#4a5560')); w.box('metal', m + q * (e + 0.56), 0.12, f + 1.0, f + 1.06, 0.8, 0.04, K.grey); w.box('metal', m + q * (e + 0.03), 0.02, f, h + 0.05, 0.08, 0.12, K.dark); }
      w.box('white', m, 0.6, h + 0.2, h + 0.34, 3.4, 1.2, RIB);
      // the hall lies at the level of the atrium: a landing and a flight of concrete steps down to the yard, steel rails on both sides
      w.box('concrete', m, L / 2, 0, f, half * 2, L, conc);
      for (let k = 1; k < n; k++) { const y = f - (f * k) / n, o = L + (k - 0.5) * run; w.box('concrete', m, o, 0, y, half * 2, run, conc); w.box('concrete', m, o + run / 2 - 0.02, y - 0.03, y + 0.004, half * 2, 0.045, col('#c9c36a')); }
      const quad = (u0: number, o0: number, u1: number, o1: number): V2[] => [w.at(u0, o0), w.at(u1, o0), w.at(u1, o1), w.at(u0, o1)];
      C.addPolygon(quad(m - half, -0.3, m + half, L), f, 'concrete', 'landing'); C.addRamp(quad(m - half, L, m + half, end + run), w.at(m, L), w.at(m, end + run), f, 0.02, 'concrete', 'ramp');
      const c = w.at(m, L), mb = kit.buf('metal', c[0], c[1]), Q = (u: number, o: number, y: number): P3 => { const p = w.at(u, o); return [p[0], y, p[1]]; }, rail = col('#4d5358');
      for (const q of [-1, 1]) {
        const u = m + q * (half - 0.06);
        for (const y of [1.0, 0.55]) { mb.beam(Q(u, 0.1, f + y), Q(u, L, f + y), 0.05, 0.05, rail); mb.beam(Q(u, L, f + y), Q(u, end, f / n + y), 0.05, 0.05, rail); }
        for (const [o, y] of [[0.12, f], [L, f], [(L + end) / 2, f / 2 + 0.1], [end, f / n]]) mb.beam(Q(u, o, y), Q(u, o, y + 1.0), 0.05, 0.05, rail);
        C.addPolygon(quad(u - 0.06, 0, u + 0.06, L), 1.05, 'metal', 'mrd:rail', f); for (let k = 0; k < 4; k++) { const o = L + ((end - L) * k) / 4; C.addPolygon(quad(u - 0.06, o, u + 0.06, o + (end - L) / 4), 1.5, 'metal', 'mrd:rail', f * (1 - (k + 1) / 4)); }
      }
      return;
    }
    w.plain(0, w.len, 0, H);
    if (w.len < 6) return;
    const k = Math.max(1, Math.round(w.len / 4.4));
    for (let j = 0; j <= k; j++) w.box('plaster', Math.min(w.len - 0.25, Math.max(0.25, (w.len * j) / k)), 0.1, 0, H - 0.5, 0.5, 0.2, RIB);
    for (let j = 0; j < k; j++) { const c = (w.len * (j + 0.5)) / k; w.box('plaster', c, 0.03, 4.4, 7.6, w.len / k - 1, 0.06, beige); w.vent(c - 1.1, c + 1.1, 13.4, 1.1, 0.02, 5); if ((i + j) % 2) w.vent(c - 0.8, c + 0.8, 8.6, 0.8, 0.02, 4); }
    w.pipe(w.len * 0.5 + 0.4, 0, H);
  });
  const c = polyCentroid(P), ey = H + 0.25, ry = H + 2.9, rb = kit.buf('metal', c[0], c[1]), rc = col('#a9a69e'), V = (p: P3) => new THREE.Vector3(...p);
  const eave = P.map(([x, z]) => [c[0] + (x - c[0]) * 1.03, c[1] + (z - c[1]) * 1.03] as V2), ridge = P.map(([x, z]) => [c[0] + (x - c[0]) * 0.3, c[1] + (z - c[1]) * 0.24] as V2);
  eave.forEach((a, i) => {
    const j = (i + 1) % eave.length, pts: P3[] = [y3(a, ey), y3(eave[j], ey), y3(ridge[j], ry), y3(ridge[i], ry)], n = V(pts[1]).sub(V(pts[0])).cross(V(pts[3]).sub(V(pts[0]))).normalize();
    if (n.y < 0) n.negate();
    quad3(rb, pts, [n.x, n.y, n.z], rc.clone().multiplyScalar(0.92 + (i % 4) * 0.045));
    quad3(rb, [y3(P[i], H - 0.02), y3(P[j], H - 0.02), y3(eave[j], ey - 0.12), y3(a, ey - 0.12)], [0, -1, 0], K.grey);
    kit.segBox('metal', a, eave[j], ey - 0.14, ey + 0.02, 0.08, K.shade);
    // standing seams of the sheets, from the ridge down to the eave, and a flashing along the hip
    const mix3 = (p: P3, q: P3, t: number): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + 0.02, p[2] + (q[2] - p[2]) * t], k = Math.max(2, Math.round(V(pts[0]).distanceTo(V(pts[1])) / 1.1));
    for (let q = 1; q < k; q++) tube(rb, mix3(pts[0], pts[1], q / k), mix3(pts[3], pts[2], q / k), 0.03, rc.clone().multiplyScalar(0.78 + ((q * 7) % 5) * 0.03), 3);
    for (const [p, q] of [[pts[0], pts[3]], [pts[3], pts[2]]]) tube(rb, mix3(p, q, 0), mix3(p, q, 1), 0.07, rc.clone().multiplyScalar(1.1), 4);
  });
  rb.flatPoly(ridge, ry, rc.clone().multiplyScalar(1.03), 2);
}

// ============================================================================================== north-west corner
/**
 * Corner opposite the BE block (tour March 2026, 6:00–6:20): three grey granite terraces with planters and steps between
 * them, the dark pavilion with the wheel stone, a dark planter wall and the row of brown stores up to the portico.
 */
function westCorner(kit: WorldKit, signs: SignUVs): void {
  const C = kit.collision, r = rng(911), X0 = 3.4, Z0 = -201.6, Z1 = -186.6, h = 0.5;
  const rect = (x0: number, z0: number, x1: number, z1: number): V2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const box = (k: DetailKey, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, c: THREE.Color) => kit.box(k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, c, 0.5);
  /** The auditorium's north-west wall bounds the terraces on the south-east. */
  const back = (x: number) => (x < 9.2 ? -179.8 - ((x - 2) / 7.2) * 2.6 : -182.4 - ((x - 9.2) / 12) * 4.6) + 0.05; // right up to the wall: no slot to fall into
  // ---------------------------------------------------------------- terraces, rising to the east; steps where the planters stop
  const flights: V2[] = [[-199.4, -196.8], [-193.4, -190.4]], pave = K.granite.clone().multiplyScalar(1.1);
  for (let k = 0; k < 3; k++) {
    const x0 = X0 + 2 + k * 2.7, y = (k + 1) * h, top: V2[] = [[x0, Z0], [19.5, Z0], [19.5, back(19.5)], ...(x0 < 9.2 ? [[9.2, back(9.2)] as V2] : []), [x0, back(x0)]];
    C.addPolygon(top, y, 'concrete', 'mrd:planter');
    kit.buf('granite', x0, Z0).flatPoly(k === 2 ? top : [[x0, Z0], [x0 + 2.7, Z0], [x0 + 2.7, back(x0 + 2.7)], [x0, back(x0)]], y, pave, 1.4);
    box('granite', x0 - 0.12, Z0, x0 + 0.12, back(x0), 0, y, K.granite); box('granite', x0 - 0.1, Z0 - 0.12, 19.5, Z0 + 0.12, 0, y + 0.02, K.granite);
    let z = Z0;
    for (const f of [...flights, [Z1, Z1] as V2]) { // planters between the flights, on the edge of each terrace
      if (f[0] - z > 0.8) {
        box('granite', x0 - 0.15, z + 0.05, x0 + 1.15, f[0] - 0.05, y - h, y + 0.42, K.granite.clone().multiplyScalar(0.95 + r() * 0.1)); box('stone', x0 + 0.05, z + 0.25, x0 + 0.95, f[0] - 0.25, y + 0.38, y + 0.43, K.soil);
        C.addPolygon(rect(x0 - 0.15, z + 0.05, x0 + 1.15, f[0] - 0.05), y + 0.42, 'concrete', 'mrd:planter');
        for (let q = z + 0.6; q < f[0] - 0.4; q += 0.62) cycad(kit, x0 + 0.5 + (r() - 0.5) * 0.3, y + 0.4, q, 0.6 + r() * 0.4, r() < 0.25 ? new THREE.Color(1.35, 1.4, 0.6) : undefined);
      }
      z = f[1];
    }
    for (const [a, b] of flights) {
      for (let j = 0; j < 3; j++) box('granite', x0 - 1.05 + j * 0.35, a, x0 + 0.05, b, y - h, y - h + ((j + 1) * h) / 3, K.granite.clone().multiplyScalar(1.02 + j * 0.05));
      C.addRamp([[x0 - 1.05, a], [x0 + 0.05, a], [x0 + 0.05, b], [x0 - 1.05, b]], [x0 - 1.05, (a + b) / 2], [x0 + 0.05, (a + b) / 2], y - h, y, 'concrete', 'mrd:steps');
    }
  }
  box('granite', 19.38, Z0 - 0.1, 19.52, back(19.5), 0, 3 * h - 0.004, K.granite); // east end, towards the portico
  // flower bed and a young tree in front of the steps, by the kerb
  box('stone', X0 - 0.9, -197.4, X0 + 0.7, -192.6, 0, 0.16, K.soil); for (let k = 0; k < 16; k++) cycad(kit, X0 - 0.7 + r() * 1.2, 0.12, -197.2 + r() * 4.4, 0.32 + r() * 0.2, col('#6b3a56').multiplyScalar(1.6));
  kit.addTree('sapling', X0, -195, 0.8);
  // ---------------------------------------------------------------- pavilion: dark steel and glass on the top terrace, a flat roof reaching out over its front
  const Y = 3 * h, px0 = 12.4, px1 = 18.6, pz0 = -194.4, pz1 = -189.4;
  box('dark', px0, pz0, px1, pz1, Y, Y + 0.12, K.graniteDark); box('dark', px0 + 0.15, pz0 + 0.15, px1 - 0.15, pz1 - 0.15, Y + 0.1, Y + 2.9, K.kiosk);
  box('glass', px0 + 0.08, pz0 + 0.8, px0 + 0.14, pz1 - 1.6, Y + 0.25, Y + 2.6, coated(col('#33413c'))); for (let z = pz0 + 0.8; z <= pz1 - 1.5; z += 0.65) box('metal', px0 + 0.02, z - 0.03, px0 + 0.1, z + 0.03, Y + 0.2, Y + 2.65, K.black);
  box('metal', px0 - 1.5, pz0 - 0.5, px1 + 0.3, pz1 + 0.5, Y + 2.95, Y + 3.2, K.kiosk); box('metal', px0 - 1.45, pz0 - 0.45, px1 + 0.2, pz1 + 0.4, Y + 2.9, Y + 2.95, K.kioskGreen);
  for (const z of [pz0 - 0.2, pz1 + 0.2]) box('metal', px0 - 1.35, z - 0.05, px0 - 1.25, z + 0.05, Y, Y + 2.95, K.black);
  C.addPolygon(rect(px0, pz0, px1, pz1), 3.2, 'metal', 'mrd:pavilion', Y);
  { // wheel stone at its front corner
    const sx = px0 - 1.9, sz = pz1 - 0.9; box('granite', sx - 0.18, sz - 0.75, sx + 0.18, sz + 0.75, Y, Y + 2.1, K.granite.clone().multiplyScalar(0.85));
    kit.signQuad(signs.wheel, sx - 0.19, Y + 1.25, sz, 1.05, 1.05, -1, 0, false); C.addPolygon(rect(sx - 0.18, sz - 0.75, sx + 0.18, sz + 0.75), 2.1, 'concrete', 'prop', Y);
  }
  // ---------------------------------------------------------------- dark planter wall south of the steps, then the stores
  box('stone', 1.9, -186.5, 3.5, -181.3, 0, 1.25, K.graniteDark); box('stone', 2.1, -186.3, 3.3, -181.5, 1.2, 1.27, K.soil); C.addPolygon(rect(1.9, -186.5, 3.5, -181.3), 1.25, 'concrete', 'mrd:planter');
  for (let k = 0; k < 9; k++) cycad(kit, 2.7 + (r() - 0.5) * 0.5, 1.22, -186 + k * 0.55, 0.9 + r() * 0.5);
  kit.addTree('ficus', 22.6, -197.8, 1.5); kit.addTree('rain', 2.4, -186.3, 0.78); // the big ones stand behind the pavilion and in the dark planter
  const s = new Lean([2.0, -180.4], [2.75, -169.4]), D = 1.7;
  s.put(kit, 'plaster', s.len / 2, D / 2, 0, 2.7, s.len, D, K.store); s.put(kit, 'metal', s.len / 2, D / 2 + 0.2, 2.7, 2.78, s.len + 0.4, D + 0.6, K.steel);
  for (let k = 0; k < 6; k++) {
    const u = 0.95 + k * 1.82, shut = k % 3 !== 1;
    s.put(kit, 'dark', u, D + 0.02, 0.06, 2.12, 1.2, 0.05, shut ? col('#5a4437') : K.black); s.put(kit, 'plaster', u, D + 0.05, 2.16, 2.3, 1.4, 0.12, K.shade);
    if (shut) for (let j = 0; j < 7; j++) s.put(kit, 'metal', u, D + 0.055, 0.2 + j * 0.27, 0.23 + j * 0.27, 1.16, 0.02, col('#6d5646'));
  }
  C.addPolygon([s.at(0, 0), s.at(s.len, 0), s.at(s.len, D + 0.05), s.at(0, D + 0.05)], 2.75, 'concrete', 'foodpoint');
}
/**
 * The yard between the wings and the loop road. The satellite (2026) has a green strip along the auditorium, a lean-to with a
 * maroon roof in the corner and one tree in front of the wall; doors, meters and pipes on them are plausible, no walk shows them.
 */
function northYard(ctx: ShellCtx): void {
  const { kit } = ctx, C = kit.collision, w = wall(ctx, [59.3, -169.6], [34.8, -180.9]), U0 = 14.2, U1 = 23.6, D = 3.5, yA = 3.35, yB = 2.75, maroon = col('#6e2f2a'), under = col('#54504d');
  { // green strip, kerbed, along the auditorium up to the fire exit
    const b: V2[] = [[20.1, -186.75], [21.2, -187.1], [25.8, -185.9], [29.0, -187.4], [28.2, -189.5], [25.5, -188.2], [21.3, -189.3], [20.1, -188.95]];
    for (let i = 0; i < b.length; i++) kit.segBox('stone', b[i], b[(i + 1) % b.length], 0, 0.22, 0.14, K.shade, 0, 0.05, 0.5);
    kit.buf('stone', b[0][0], b[0][1]).flatPoly(b, 0.16, K.soil, 2); mixedBed(kit, b, 0.16, 77, 1.5, 0.5); C.addPolygon(b, 0.3, 'ground', 'mrd:bed');
  }
  { // lean-to: plastered store and pump room under a maroon sheet roof
    const m = (U0 + U1) / 2, c = w.at(m, D / 2), g = kit.buf('metal', c[0], c[1]), Q = (u: number, o: number, y: number): P3 => { const p = w.at(u, o); return [p[0], y, p[1]]; };
    w.box('plaster', m, D / 2, 0, yB - 0.02, U1 - U0, D, K.store); 
    w.box('plaster', m, D + 0.02, 0, 0.35, U1 - U0 + 0.04, 0.06, K.shade);
    for (let k = 0, n = 34; k < n; k++) {
      const a = U0 - 0.35 + ((U1 - U0 + 0.7) * k) / n, b = U0 - 0.35 + ((U1 - U0 + 0.7) * (k + 1)) / n, y0 = k % 2 ? 0.05 : 0, y1 = 0.05 - y0, P = [Q(a, 0.02, yA + y0), Q(b, 0.02, yA + y1), Q(b, D + 0.65, yB + y1), Q(a, D + 0.65, yB + y0)];
      for (const ny of [1, -1]) { const i = P.map((p) => g.vert(p[0], p[1], p[2], 0, ny, 0, p[0], p[2], ny > 0 ? maroon : under)); if (ny > 0) g.quad(i[0], i[1], i[2], i[3]); else g.quad(i[0], i[3], i[2], i[1]); }
    }
    { const pb = kit.buf('plaster', c[0], c[1]); for (const [u, e] of [[U0, -1], [U1, 1]]) quad3(pb, [Q(u, 0, yB - 0.03), Q(u, D, yB - 0.03), Q(u, D, yB + 0.03), Q(u, 0, yA)], [w.t[0] * e, 0, w.t[1] * e], K.store, 0.5); } // gables under the slope
    for (const u of [U0 + 0.4, m, U1 - 0.4]) g.beam(Q(u, D, yB - 0.42), Q(u, D + 0.6, yB - 0.03), 0.05, 0.05, K.dark);
    // two steel doors with louvres, a window with bars, the meter board, a tap with its bucket stand
    for (const [u, wd, c2] of [[U0 + 1.5, 1.1, '#4f5f55'], [U1 - 2.2, 2.0, '#565b62']] as const) {
      w.box('dark', u, D + 0.03, 0.05, 2.2, wd + 0.14, 0.05, K.black); w.box('metal', u, D + 0.06, 0.07, 2.14, wd, 0.05, col(c2));
      if (wd > 1.5) w.box('dark', u, D + 0.09, 0.1, 2.1, 0.02, 0.02, K.black);
      for (let j = 0; j < 6; j++) for (const s of wd > 1.5 ? [-0.5, 0.5] : [0]) w.box('metal', u + s, D + 0.095, 1.5 + j * 0.085, 1.545 + j * 0.085, 0.7, 0.03, col(c2).multiplyScalar(0.7));
      w.box('stone', u, D + 0.35, 0, 0.1, wd + 0.5, 0.7, K.shade);
    }
    { const Y = Math.atan2(w.n[0], w.n[1]), on = (n: string, u: number, o: number, y: number) => { const q = w.at(u, o); pieceAt(n, q[0], y, q[1], Y); }; on('window_slide~1.2~0.9~9', m - 0.1, D + 0.005, 1.6); on('box_meter~0.6~0.65~0.2~1~1.2', U0 + 2.9, D, 1.2); on('door_lever~-1', U0 + 1.5 + 0.41, D + 0.085, 1.03); on('door_lever~-1', U1 - 2.2 + 0.1, D + 0.085, 1.03); }
    w.box('metal', U0 + 3.1, D + 0.04, 1.85, yB, 0.04, 0.04, K.grey);
    C.addPolygon([w.at(U0, 0), w.at(U1, 0), w.at(U1, D), w.at(U0, D)], yB, 'concrete', 'wall');
  }
  // the one tree out here, in a square of kerbstones
  const t = w.at(7.6, 7.6); for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) kit.segBox('stone', [t[0] + a[0], t[1] + a[1]], [t[0] + b[0], t[1] + b[1]], 0, 0.2, 0.14, K.shade, 0, 0.05, 0.5);
  kit.buf('stone', t[0], t[1]).flatPoly([[t[0] - 1, t[1] - 1], [t[0] + 1, t[1] - 1], [t[0] + 1, t[1] + 1], [t[0] - 1, t[1] + 1]], 0.14, K.soil, 2); kit.addTree('copperpod', t[0], t[1], 1.05);
}

/** Boxes along a line a → b, `o` metres to its left. */
class Lean {
  readonly len: number; private t: V2; private n: V2; private rot: number;
  constructor(private a: V2, b: V2) { this.len = Math.hypot(b[0] - a[0], b[1] - a[1]); this.t = [(b[0] - a[0]) / this.len, (b[1] - a[1]) / this.len]; this.n = [-this.t[1], this.t[0]]; this.rot = Math.atan2(-this.t[1], this.t[0]); }
  at(u: number, o: number): V2 { return [this.a[0] + this.t[0] * u + this.n[0] * o, this.a[1] + this.t[1] * u + this.n[1] * o]; }
  put(kit: WorldKit, k: DetailKey, u: number, o: number, y0: number, y1: number, w: number, d: number, c: THREE.Color): void { const p = this.at(u, o); kit.box(k, p[0], (y0 + y1) / 2, p[1], w, y1 - y0, d, this.rot, c, 0.5); }
}
