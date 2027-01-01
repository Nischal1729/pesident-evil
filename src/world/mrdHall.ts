import * as THREE from 'three';
import { GeoBuffer, InteriorKit, PlanFrame } from './buildings';
import { col, type DetailKey, type WorldKit } from './kit';
import { BUILDINGS, MRD_EXIT, MRD_FRAME, MRD_HALL as H, MRD_LV as L, MRD_TOP, type V2 } from './layout';
import { worldUniforms } from './materials';
import { quad3, type P3 } from './shapes';

/**
 * The MRD auditorium: a flat hall, level with the atrium, with a raked balcony on the 1st and another on the 2nd floor over
 * its entrance end, and a stage across the far end. Sources (reference/MRD_NOTES.md §5):
 *  - 2023 dance evening (WsRxUyQqIiM 2:14–2:22, 4:12–4:30): both balconies full of people, indigo fronts, the magenta control
 *    room with its lit window, the box in front of it, the door at ground level right below;
 *  - 2021 tour (cWKYL-ruQ_E 1:40–2:22): black "Auditorium" doors in yellow walls, yellow shell chairs on blue-grey steps,
 *    grey panels under white ledges with grilles, curtained windows near the stage, red carpet, black plastic chairs;
 *  - 2013 photo (Wikimedia): the flat floor under the balcony, the steps beside the control room;
 *  - convocation of July 2026 (N_dYSLC2XUY 2:30:00): the stage after its rebuild, one LED wall over a dado of fluted pale oak.
 * Nothing newer than 2023 shows the seats: their colour after the rebuild is not known, they are kept as last seen.
 */
type Pt = [number, number];
const F = new PlanFrame(MRD_FRAME.origin, MRD_FRAME.u, MRD_FRAME.n);
const R = (s0: number, t0: number, s1: number, t1: number): V2[] => F.rect(s0, t0, s1, t1);
const P = (s: number, y: number, t: number): P3 => { const q = F.at(s, t); return [q[0], y, q[1]]; };

const BLACK = col('#1b1c1e'), INDIGO = col('#202b56'), MAG = col('#a83263'), WHITE = col('#e9e6de'), SOFFIT = col('#a9a8a4'), YELLOW = col('#e0b22c');
const OAK = col('#c9a478'), OAKD = col('#8f6b46'), FLOOR = col('#b98f62'), PANEL = col('#7d827b'), PIL = col('#34373a'), STEP = col('#6d7277'), RISER = col('#3d5088');
const CARPET = col('#762a2d'), STEEL = col('#3a3d42'), SEAT = col('#e6b424'), CEIL = col('#f3f1ec'), MARBLE = col('#dddbd4');

export interface Balcony { y: number; rise: number; rows: number; back: number; d: number; front: number; fas: [number, number]; sof: [number, number] }
/** Raked balconies: entered at the top of the rake from the gallery of their floor, rows step down to a walkway along the front. */
export const MRD_BALCONIES: Balcony[] = [
  { y: L.f1, rise: 0.28, rows: 5, back: 41, d: 0.9, front: 47.7, fas: [4.08, 4.98], sof: [5.72, 4.14] },
  { y: L.f2, rise: 0.32, rows: 4, back: 41, d: 0.9, front: 46.6, fas: [7.85, 9.12], sof: [9.62, 7.92] },
];
const AISLE: V2 = [-6.95, -3.95], ROOM = { s0: -10.7, s1: -7.25, t1: 41.9 };

/** World → MRD frame. */
function toLocal(p: V2): Pt { const x = p[0] - F.origin[0], z = p[1] - F.origin[1]; return [x * F.u[0] + z * F.u[1], x * F.n[0] + z * F.n[1]]; }
/** Clip a plan polygon (frame coordinates) to the band t0 ≤ t ≤ t1. */
function clipBand(poly: Pt[], t0: number, t1: number): Pt[] {
  const half = (pts: Pt[], keep: (p: Pt) => number): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], da = keep(a), db = keep(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const f = da / (da - db); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    }
    return out;
  };
  return half(half(poly, (p) => p[1] - t0), (p) => t1 - p[1]);
}
/** s range of a polygon (frame coordinates) at t. */
function spanAt(poly: Pt[], t: number): V2 {
  const row = clipBand(poly, t - 0.01, t + 0.01);
  return row.length < 2 ? [0, 0] : [Math.min(...row.map((p) => p[0])), Math.max(...row.map((p) => p[0]))];
}
/** Inset a simple polygon (frame coordinates, any winding) by d. */
function inset(poly: Pt[], d: number): Pt[] {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1, n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n], dx = b[0] - a[0], dt = b[1] - a[1], l = Math.hypot(dx, dt) || 1;
    return { p: [a[0] - (dt / l) * sgn * d, a[1] + (dx / l) * sgn * d] as Pt, d: [dx / l, dt / l] as Pt };
  });
  return poly.map((_, i) => {
    const a = lines[(i + n - 1) % n], b = lines[i], den = a.d[0] * b.d[1] - a.d[1] * b.d[0];
    if (Math.abs(den) < 1e-6) return b.p;
    const q = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / den;
    return [a.p[0] + a.d[0] * q, a.p[1] + a.d[1] * q] as Pt;
  });
}
/** Which side (for InteriorKit.wall) points into the polygon for edge a→b (frame coordinates). */
function sideInward(poly: Pt[], a: Pt, b: Pt): number {
  let cs = 0, ct = 0;
  for (const p of poly) { cs += p[0] / poly.length; ct += p[1] / poly.length; }
  const pa = F.at(...a), pb = F.at(...b), c = F.at(cs, ct), dx = pb[0] - pa[0], dz = pb[1] - pa[1];
  return (c[0] - (pa[0] + pb[0]) / 2) * -dz + (c[1] - (pa[1] + pb[1]) / 2) * dx > 0 ? 1 : -1;
}
/** Wall collision prisms along a→b (frame coordinates), `thick` to `side`, y0..y1, with one opening at most per run. */
function wallCollision(C: WorldKit['collision'], a: Pt, b: Pt, y0: number, y1: number, thick: number, side: number, openings: [number, number, number, number][]): void {
  const pa = F.at(...a), pb = F.at(...b), len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), dx = (pb[0] - pa[0]) / len, dz = (pb[1] - pa[1]) / len, nx = -dz * side, nz = dx * side;
  const at = (d: number, o: number): V2 => [pa[0] + dx * d + nx * o, pa[1] + dz * d + nz * o];
  const piece = (d0: number, d1: number, p0: number, p1: number) => { if (d1 - d0 > 0.01 && p1 - p0 > 0.01) C.addPolygon([at(d0, 0), at(d1, 0), at(d1, thick), at(d0, thick)], p1 - p0, 'concrete', 'mrd:wall', p0); };
  let d = 0;
  for (const [o0, o1, q0, q1] of openings) { piece(d, o0, y0, y1); piece(o0, o1, y0, q0); piece(o0, o1, q1, y1); d = o1; }
  piece(d, len, y0, y1);
}
const lerp = (a: Pt, b: Pt, f: number): Pt => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
const levelOf = (b: Balcony, k: number): number => b.y - k * b.rise;
/** t range of step k of a balcony (0 = the landing at the back, `rows` = the walkway along the front). */
const bandOf = (b: Balcony, k: number): V2 => [k ? b.back + (k - 1) * b.d : -1e3, k < b.rows ? b.back + k * b.d : b.front];

/** A plane that only slopes along t, seen from below. */
function soffit(k: InteriorKit, pts: Pt[], yOf: (t: number) => number, c: THREE.Color): void {
  const m = yOf(1) - yOf(0), l = Math.hypot(m, 1), n: P3 = [(m / l) * F.n[0], -1 / l, (m / l) * F.n[1]], g = k.b('plaster'), w = pts.map(([s, t]) => P(s, yOf(t), t));
  let area = 0; for (let i = 0; i < w.length; i++) { const a = w[i], b = w[(i + 1) % w.length]; area += a[0] * b[2] - b[0] * a[2]; }
  const id = w.map((p) => g.vert(p[0], p[1], p[2], n[0], n[1], n[2], p[0] * 0.5, p[2] * 0.5, c));
  for (let i = 1; i < id.length - 1; i++) area > 0 ? g.tri(id[0], id[i], id[i + 1]) : g.tri(id[0], id[i + 1], id[i]);
}

/** One moulded shell chair facing the stage (+t): a bent sheet with a grip hole in the back, on the row's beam. */
const SHELL: [number, number, number][] = [[0.25, 0.4, 0.38], [0.2, 0.44, 0.43], [0.04, 0.415, 0.45], [-0.11, 0.41, 0.45], [-0.18, 0.45, 0.45], [-0.215, 0.56, 0.45], [-0.25, 0.72, 0.44], [-0.28, 0.85, 0.36]];
function shellSeat(g: GeoBuffer, s: number, y: number, t: number, c: THREE.Color, hole: THREE.Color): void {
  const nrm = SHELL.map((_, i) => { const a = SHELL[Math.max(0, i - 1)], b = SHELL[Math.min(SHELL.length - 1, i + 1)], df = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(df, dh); return [dh / l, -df / l]; }); // (forward, up), the side one sits on
  for (const side of [1, -1]) {
    const id = SHELL.map(([f, h, w], i) => [-1, 1].map((e) => { const p = P(s + (e * w) / 2, y + h - (side < 0 ? 0.012 : 0), t + f), n = nrm[i]; return g.vert(p[0], p[1], p[2], F.n[0] * n[0] * side, n[1] * side, F.n[1] * n[0] * side, e * w, h, c); }));
    for (let i = 0; i < SHELL.length - 1; i++) side > 0 ? g.quad(id[i][0], id[i][1], id[i + 1][1], id[i + 1][0]) : g.quad(id[i][1], id[i][0], id[i + 1][0], id[i + 1][1]);
  }
  for (const side of [1, -1]) { // the grip hole
    const f = (h: number) => -0.25 - ((h - 0.72) / 0.13) * 0.03 + side * 0.006, pts: P3[] = [P(s - 0.09, y + 0.72, t + f(0.72)), P(s + 0.09, y + 0.72, t + f(0.72)), P(s + 0.075, y + 0.785, t + f(0.785)), P(s - 0.075, y + 0.785, t + f(0.785))];
    quad3(g, pts, [F.n[0] * side, 0, F.n[1] * side], hole);
  }
}

/** What the LED wall shows: the fest's title card, frozen, with a few dead panels and the switcher's message. */
function ledArt(): THREE.CanvasTexture {
  const w = 1160, h = 440, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!, bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#1b1450'); bg.addColorStop(0.45, '#6a1b66'); bg.addColorStop(0.75, '#c23a50'); bg.addColorStop(1, '#ea8a24'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  let a = 77; const r = () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return (a >>> 8) / 16777216; };
  g.globalAlpha = 0.16; g.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) { g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 26, 0, 6.3); g.fill(); }
  g.globalAlpha = 0.5; g.strokeStyle = '#ffd76a'; g.lineWidth = 3; for (let q = 0; q < 5; q++) { g.beginPath(); for (let x = 0; x <= w; x += 12) g.lineTo(x, h * 0.78 + Math.sin(x * 0.011 + q * 0.7) * (22 + q * 9) + q * 9); g.stroke(); }
  g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  g.font = '700 54px "Noto Sans Kannada", "Kannada Sangam MN", Arial, sans-serif'; g.fillText('ಕಾಲೇಜು ಉತ್ಸವ', w / 2, 88);
  g.font = '800 118px Arial, sans-serif'; g.fillText('COLLEGE FEST', w / 2, 192);
  g.fillStyle = '#ffe14d'; g.font = '800 46px Arial, sans-serif'; g.fillText('DAY TWO  ·  PRIZE CEREMONY  ·  5 PM', w / 2, 290);
  // panels of 0.5 m: seams, a handful out of order
  const cw = w / 24, ch = h / 9; for (const [i, j] of [[3, 7], [4, 7], [4, 8], [17, 1], [18, 1], [21, 6]]) { g.fillStyle = '#050507'; g.fillRect(i * cw, j * ch, cw, ch); }
  for (const [i, j, c] of [[10, 8, '#20e070'], [15, 3, '#3050ff']] as const) { g.fillStyle = c; g.fillRect(i * cw, j * ch, cw, ch); }
  g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1.5; for (let i = 1; i < 24; i++) { g.beginPath(); g.moveTo(i * cw, 0); g.lineTo(i * cw, h); g.stroke(); } for (let j = 1; j < 9; j++) { g.beginPath(); g.moveTo(0, j * ch); g.lineTo(w, j * ch); g.stroke(); }
  g.fillStyle = 'rgba(8,10,16,0.86)'; g.fillRect(w - 330, h - 84, 306, 60); g.fillStyle = '#e8edf5'; g.font = '600 26px Arial, sans-serif'; g.fillText('HDMI 2: no signal', w - 177, h - 53);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}

export function buildMrdAuditorium(kit: WorldKit): void {
  const bd = BUILDINGS.find((b) => b.id === 'mrd');
  if (!bd) return;
  const k = new InteriorKit(kit, F); k.castKeys = new Set(['plaster']);
  const C = kit.collision, F0 = L.f0, outline = bd.poly.map((p) => toLocal(p)), hall = inset(outline, H.wall), n = outline.length;
  // drawn from 3 cm inside the outline: the outer faces were coplanar with the shell's façade and z-fought through it
  const skin = inset(outline, 0.03), trim = inset(outline, 0.05), mb = k.b('metal'), H1 = F0 + H.stage, T = H.stageT, [o0, o1] = H.opening, HY = H1 + 5.9;
  /** A strip on the inner face of wall i: from fraction f0 to f1 of its length, y0..y1, standing `proud` m out of the plaster. */
  const strip = (i: number, f0: number, f1: number, y0: number, y1: number, proud: number, c: THREE.Color, key: DetailKey = 'plaster') => {
    const a = trim[i], b = trim[(i + 1) % n], p = lerp(a, b, f0), q = lerp(a, b, f1);
    k.wall(key, p[0], p[1], q[0], q[1], y0, y1, H.wall - 0.02 + proud, c, [], null, sideInward(outline, outline[i], outline[(i + 1) % n]));
  };
  /** Fluted oak on wall i between two values of t. */
  const fluted = (i: number, t0: number, t1: number, y0: number, y1: number, pitch = 0.16) => {
    const a = trim[i], b = trim[(i + 1) % n], at = (t: number) => Math.min(1, Math.max(0, (t - a[1]) / (b[1] - a[1]))), f0 = Math.min(at(t0), at(t1)), f1 = Math.max(at(t0), at(t1)), len = Math.hypot(b[0] - a[0], b[1] - a[1]) * (f1 - f0), m = Math.round(len / pitch);
    strip(i, f0, f1, y0, y1, 0.05, OAKD, 'wood');
    for (let q = 0; q < m; q++) strip(i, f0 + ((f1 - f0) * (q + 0.1)) / m, f0 + ((f1 - f0) * (q + 0.9)) / m, y0, y1, 0.085, OAK, 'wood');
  };

  // ---------------------------------------------------------------- floor, walls, ceiling, roof collision
  C.addPolygon(bd.poly, F0, 'concrete', 'mrd:floor'); // also keeps the tree / prop scatter out of the hall
  k.fflat('plaster', clipBand(hall, 0, T), F0 + 0.012, CARPET, 1.2);
  const doorAt = [[0, L.u1, F0], [L.u1, L.u2, L.f1], [L.u2, H.ceil, L.f2]];
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), side = sideInward(outline, a, b), a2 = skin[i], b2 = skin[(i + 1) % n], a3 = trim[i], b3 = trim[(i + 1) % n];
    if (i === 6) { // the entrance end: a door on each floor, one over the other
      const along = (s: number) => ((a[0] - s) / (a[0] - b[0])) * len;
      for (const [y0, y1, f] of doorAt) {
        const op: [number, number, number, number][] = [[along(H.door[1]), along(H.door[0]), f, f + 2.6]];
        k.wall('plaster', a2[0], a2[1], b2[0], b2[1], Math.max(y0, F0 - 0.05), y1, H.wall - 0.03, f > L.f1 ? WHITE : INDIGO, op, null, side);
        wallCollision(C, a, b, y0, f > L.f1 ? H.roofTop : y1, H.wall, side, op);
        k.wall('plaster', a3[0], a3[1], b3[0], b3[1], f, f + 0.14, H.wall - 0.02, PIL, op, null, side);
      }
      continue;
    }
    const exit = i === MRD_EXIT.wall, op: [number, number, number, number][] = exit ? [[len / 2 - MRD_EXIT.half, len / 2 + MRD_EXIT.half, F0, F0 + MRD_EXIT.h]] : [];
    k.wall('plaster', a2[0], a2[1], b2[0], b2[1], F0 - 0.05, H.ceil, H.wall - 0.03, WHITE, op, null, side);
    wallCollision(C, a, b, 0, H.roofTop, H.wall, side, op);
    k.wall('plaster', a3[0], a3[1], b3[0], b3[1], F0, F0 + 0.14, H.wall - 0.02, i === 5 || i === 7 ? PIL : col('#2c3a6a'), op, null, side);
    if (i === 5 || i === 7) { strip(i, 0, 1, F0 + 0.14, 4.06, 0, INDIGO); continue; } // under the lower balcony
    if (i === 10 || i === 0) continue; // behind the LED wall
    // grey panels between dark pilasters, a white ledge, a grille, a narrower ledge and grille, white wall above
    const mid = (a[1] + b[1]) / 2, g0 = i === 8 ? 0.28 : 0, g1 = i === 9 ? (T - a3[1]) / (b3[1] - a3[1]) : 1, f0 = i === 1 ? (T - a3[1]) / (b3[1] - a3[1]) : g0, runs = exit ? [[0, 0.5 - MRD_EXIT.half / len - 0.02], [0.5 + MRD_EXIT.half / len + 0.02, 1]] : [[i === 1 ? f0 : g0, g1]];
    if (i === 1) continue;
    for (const [r0, r1] of runs) { strip(i, r0, r1, F0 + 0.14, F0 + 3.2, 0, PANEL); }
    strip(i, g0, g1, F0 + 3.2, F0 + 3.62, 0.24, WHITE); strip(i, g0, g1, F0 + 3.7, F0 + 3.92, 0, col('#8f8f88'), 'dark');
    strip(i, g0, g1, F0 + 4.5, F0 + 4.72, 0.12, WHITE); strip(i, g0, g1, F0 + 4.8, F0 + 5.02, 0, col('#8f8f88'), 'dark');
    const rl = len * (g1 - g0), m = Math.max(1, Math.round(rl / 3.4));
    for (let q = 0; q <= m; q++) { const c = g0 + ((g1 - g0) * q) / m, w = 0.18 / len, e0 = Math.max(g0, Math.min(c - w, g1 - 2 * w)); if (exit && Math.abs(c - 0.5) < 0.35) continue; strip(i, e0, e0 + 2 * w, F0 + 0.14, F0 + 3.2, 0.1, PIL); }
    if (i === 9 || i === 2) for (const f of i === 9 ? [0.18, 0.37] : [0.55]) { // windows with drawn curtains near the stage
      const w = i === 9 ? 0.13 : 0.34; strip(i, f - 0.01, f + w + 0.01, F0 + 5.3, F0 + 7.7, 0.005, BLACK, 'metal');
      for (let q = 0; q < 8; q++) strip(i, f + (w * q) / 8, f + (w * (q + 1)) / 8, F0 + 5.36, F0 + 7.64, 0.012 + (q % 2) * 0.03, col('#fbf6e4').multiplyScalar(q % 2 ? 1.28 : 1.12));
    }
    if (i === 8) { // the closed doors to the terraces outside
      const c = 0.66, w = 1.2 / len; strip(i, c - w - 0.02, c + w + 0.02, F0, F0 + 2.55, 0.03, BLACK, 'metal'); for (const e of [-1, 1]) { const m0 = c + (e * w) / 2; strip(i, m0 - w / 2 + 0.003, m0 + w / 2 - 0.003, F0 + 0.02, F0 + 2.45, 0.06, col('#39424e'), 'metal'); strip(i, m0 - w * 0.38, m0 + w * 0.38, F0 + 1.0, F0 + 1.06, 0.1, col('#9aa0a6'), 'metal'); }
      strip(i, c - 0.06, c + 0.06, F0 + 2.68, F0 + 2.94, 0.04, col('#1f8f4e').multiplyScalar(1.4));
    }
    if (exit) strip(i, 0.5 - 0.35 / len, 0.5 + 0.35 / len, F0 + MRD_EXIT.h + 0.15, F0 + MRD_EXIT.h + 0.4, 0.04, col('#1f8f4e').multiplyScalar(1.4));
    void mid;
  }
  k.fflat('plaster', hall, H.ceil, col('#3b3d42'), 3, true);
  C.addPolygon(bd.poly, H.roofTop - H.ceil, 'concrete', 'mrd:roof', H.ceil);
  for (let t = 42; t < 58.5; t += 1.5) { const [s0, s1] = spanAt(hall, t); k.fbox('metal', s0, H.ceil - 0.14, t - 0.05, s1, H.ceil, t + 0.05, col('#4b4e54')); } // purlins under the metal deck

  // ---------------------------------------------------------------- trusses with the lamps, over the open floor and the balconies
  const bot = H.truss, top = bot + 1.05;
  for (const t of [43.2, 48.4, 52.6, 56.8]) {
    const [r0, r1] = spanAt(hall, t), s0 = r0 + 0.1, s1 = r1 - 0.1, m = Math.max(2, Math.round((s1 - s0) / 1.7));
    mb.beam(P(s0, top, t), P(s1, top, t), 0.14, 0.14, STEEL); mb.beam(P(s0, bot, t), P(s1, bot, t), 0.14, 0.14, STEEL);
    for (let j = 0; j < m; j++) { const sa = s0 + ((s1 - s0) * j) / m, sb = s0 + ((s1 - s0) * (j + 1)) / m; mb.beam(P(sa, j % 2 ? top : bot, t), P(sb, j % 2 ? bot : top, t), 0.06, 0.06, STEEL); }
    for (let s = s0 + 2.2; s < s1 - 1; s += 4.6) { k.flight(s, bot - 0.2, t, 0.8, 0.45); k.fbox('metal', s - 0.44, bot - 0.18, t - 0.26, s + 0.44, bot - 0.06, t + 0.26, BLACK); }
  }

  // ---------------------------------------------------------------- the two balconies
  const seats = k.b('plaster'), HOLE = col('#3a2c10');
  MRD_BALCONIES.forEach((b, lvl) => {
    const low = levelOf(b, b.rows), yS = (t: number) => b.sof[0] + ((b.sof[1] - b.sof[0]) * (t - b.back)) / (b.front - b.back), under = (t: number) => (t < b.back ? b.sof[0] : yS(t));
    for (let q = 0; q <= b.rows; q++) {
      const [t0, t1] = bandOf(b, q), y = levelOf(b, q), base = Math.max(y - 0.75, under(Math.min(t1, b.front)));
      const band = clipBand(outline, t0, t1); if (band.length < 3) continue;
      C.addPolygon(F.poly(band), y - base, 'concrete', 'mrd:tier', base);
      k.fflat('concrete', clipBand(hall, t0, t1), y + 0.004, STEP, 1.5);
      if (q === b.rows) continue;
      const [s0, s1] = spanAt(hall, t1);
      k.fbox('concrete', s0, y - b.rise, t1 - 0.02, s1, y, t1, RISER, 0.5);
      k.fbox('plaster', AISLE[0], y - b.rise, t1, AISLE[1], y - b.rise / 2, t1 + 0.42, STEP, 0.5); // the half step in the aisle
      k.fbox('plaster', AISLE[0], y - b.rise / 2 - 0.02, t1 + 0.38, AISLE[1], y - b.rise / 2 + 0.005, t1 + 0.43, col('#c9ccd0')); k.fbox('plaster', AISLE[0], y - 0.015, t1 - 0.05, AISLE[1], y + 0.01, t1 + 0.005, col('#c9ccd0'));
    }
    C.addRamp(R(AISLE[0], b.back, AISLE[1], b.back + b.rows * b.d), F.at(-5.4, b.back), F.at(-5.4, b.back + b.rows * b.d), b.y, low, 'concrete', 'mrd:stair', 0.3);
    soffit(k, clipBand(hall, 0, b.back), () => b.sof[0], SOFFIT); soffit(k, clipBand(hall, b.back, b.front), yS, SOFFIT);
    // indigo front with its rail
    const [f0, f1] = spanAt(hall, b.front);
    k.fbox('plaster', f0 - 0.1, b.fas[0], b.front - 0.02, f1 + 0.1, b.fas[1], b.front + 0.16, INDIGO, 0.5);
    k.fbox('plaster', f0, b.fas[1], b.front - 0.03, f1, b.fas[1] + 0.03, b.front + 0.19, col('#1d2856'));
    if (lvl) k.fbox('plaster', f0 - 0.3, yS(b.front - 1.9) - 0.42, b.front - 1.95, f1, yS(b.front - 1.9) + 0.02, b.front - 1.75, INDIGO, 0.5); // the beam behind it
    rails(s0r(f0), f1 - 0.05, b.front + 0.05, low, 1.05); C.addPolygon(R(f0, b.front - 0.06, f1, b.front + 0.16), b.fas[1] + 1.1 - b.fas[0], 'metal', 'mrd:rail', b.fas[0]);
    // the aisle's rails down both sides
    for (const s of [AISLE[0] + 0.06, AISLE[1] - 0.06]) {
      const t0 = b.back - 0.5, t1 = b.back + b.rows * b.d - 0.3, y0 = b.y, y1 = low + 0.3 * (b.rise / b.d);
      for (const h of [1.0, 0.7, 0.4]) { mb.beam(P(s, y0 + h, t0), P(s, y0 + h, b.back), h > 0.9 ? 0.05 : 0.025, h > 0.9 ? 0.05 : 0.025, BLACK); mb.beam(P(s, y0 + h, b.back), P(s, y1 + h, t1), h > 0.9 ? 0.05 : 0.025, h > 0.9 ? 0.05 : 0.025, BLACK); }
      for (let q = 0; q <= b.rows; q++) { const t = Math.min(t1, b.back + q * b.d), y = levelOf(b, q); mb.beam(P(s, y, t), P(s, y + 1.0, t), 0.045, 0.045, BLACK); }
      for (let q = 0; q < b.rows; q++) C.addPolygon(R(s - 0.05, b.back + q * b.d, s + 0.05, b.back + (q + 1) * b.d), 1.25, 'metal', 'mrd:rail', levelOf(b, q + 1));
    }
    // rows of yellow chairs on beams, one row per step and one behind the walkway
    for (let q = 0; q <= b.rows; q++) {
      const y = levelOf(b, q), ts = q ? b.back + (q - 1) * b.d + 0.36 : b.back - 0.42, [h0, h1] = spanAt(hall, ts - 0.3), wallT = (s: number) => 39.94 + (s - 0.92) * 0.2037 + H.wall;
      const runs: V2[] = [[h0 + 0.3, AISLE[0] - 0.15], [AISLE[1] + 0.15, h1 - 0.3]];
      for (const [a, z] of runs) {
        let s0 = a, s1 = z; if (!q) { if (a > -6) continue; s1 = Math.min(s1, ROOM.s0 - 0.5); } // behind the back row one walks along the wall; towards +s there is no room for it
        if (!lvl && ts < ROOM.t1 + 0.35 && s0 < ROOM.s0 && s1 > ROOM.s0) s1 = ROOM.s0 - 0.25;
        if (!q && wallT(s1) > ts - 1.5) s1 = Math.min(s1, 0.92 + (ts - 1.5 - 39.94 - H.wall) / 0.2037);
        const m = Math.floor((s1 - s0) / 0.52); if (m < 2) continue;
        const pad = (s1 - s0 - m * 0.52) / 2; s0 += pad; s1 -= pad;
        for (let j = 0; j < m; j++) shellSeat(seats, s0 + (j + 0.5) * 0.52, y, ts, SEAT, HOLE);
        k.fbox('metal', s0, y + 0.3, ts - 0.06, s1, y + 0.37, ts + 0.02, BLACK); for (let s = s0 + 0.5; s < s1; s += 2.08) { k.fbox('metal', s - 0.03, y, ts - 0.05, s + 0.03, y + 0.3, ts + 0.01, BLACK); k.fbox('metal', s - 0.03, y, ts - 0.26, s + 0.03, y + 0.04, ts + 0.2, BLACK); }
        C.addPolygon(R(s0, ts - 0.3, s1, ts + 0.26), 0.86, 'wood', 'chair', y);
      }
    }
    for (const s of [-20, -14, -1, 5]) for (const t of [lvl ? 43.4 : 44.4]) { const [q0, q1] = spanAt(hall, t); if (s > q0 + 1 && s < q1 - 1) k.flight(s, yS(t) - 0.06, t, 1.2, 0.3); }
  });
  function s0r(s: number): number { return s + 0.05; }
  /** Black pipe rail along s: four bars on posts. */
  function rails(s0: number, s1: number, t: number, y: number, h: number): void {
    for (const f of [1, 0.74, 0.48, 0.22]) mb.beam(P(s0, y + h * f, t), P(s1, y + h * f, t), f === 1 ? 0.055 : 0.028, f === 1 ? 0.055 : 0.028, BLACK);
    for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / Math.round((s1 - s0) / 1.8)) mb.beam(P(s, y, t), P(s, y + h, t), 0.05, 0.05, BLACK);
  }

  // ---------------------------------------------------------------- the control room between the balconies
  {
    const { s0, s1, t1 } = ROOM, y0 = L.f1, y1 = MRD_BALCONIES[1].sof[0], w0 = 7.45, w1 = 8.95, t0 = 37.9, c = col('#7d2049'), low = levelOf(MRD_BALCONIES[0], 1);
    const box = (key: DetailKey, a: number, b: number, d: number, e: number, f: number, g: number, cc: THREE.Color) => k.fbox(key, a, b, d, e, f, g, cc, 0.5);
    box('plaster', s0, low, t1 - 0.14, s1, w0, t1, MAG); box('plaster', s0, w1, t1 - 0.14, s1, y1 + 0.2, t1, MAG); // front: under and over the window
    box('plaster', s0, w0, t1 - 0.14, s0 + 0.3, w1, t1, MAG); box('plaster', s1 - 0.3, w0, t1 - 0.14, s1, w1, t1, MAG);
    box('plaster', s0, low, t0, s0 + 0.14, y1 + 0.2, t1 - 0.14, MAG); // far side
    box('plaster', s1 - 0.14, low, t0, s1, y1 + 0.2, 39.2, MAG); box('plaster', s1 - 0.14, y0 + 2.2, 39.2, s1, y1 + 0.2, 40.3, MAG); box('plaster', s1 - 0.14, low, 40.3, s1, w0, t1 - 0.14, MAG); box('plaster', s1 - 0.14, w1, 40.3, s1, y1 + 0.2, t1 - 0.14, MAG); // side with its door and a window
    box('wood', s1 - 0.1, y0, 39.2, s1 - 0.04, y0 + 2.2, 40.3, BLACK); box('metal', s1 - 0.04, y0 + 1.0, 40.1, s1 + 0.02, y0 + 1.06, 40.22, col('#b8bcc0'));
    for (const [a, b] of [[w0 - 0.06, w0], [w1, w1 + 0.06]]) { box('wood', s0 + 0.24, a, t1 - 0.02, s1 - 0.24, b, t1 + 0.05, OAKD); box('wood', s1 - 0.02, a, 40.5, s1 + 0.05, b, t1, OAKD); }
    for (const s of [s0 + 0.27, s1 - 0.27]) box('wood', s - 0.04, w0 - 0.06, t1 - 0.02, s + 0.04, w1 + 0.06, t1 + 0.05, OAKD);
    k.fpane(s0 + 0.3, t1 - 0.07, s1 - 0.3, t1 - 0.07, w0, w1); k.fpane(s1 - 0.07, 40.3, s1 - 0.07, t1 - 0.14, w0, w1);
    box('plaster', s0 + 0.14, y0, 38.6, s1 - 0.14, y1, 38.7, col('#d9dccb')); k.fflat('plaster', [[s0, 38.5], [s1, 38.5], [s1, t1], [s0, t1]], y0 + 0.02, STEP); k.fflat('plaster', [[s0, 38.5], [s1, 38.5], [s1, t1], [s0, t1]], y1 - 0.02, CEIL, 2, true);
    k.flight((s0 + s1) / 2, y1 - 0.05, 40.4, 1.2, 0.3);
    box('wood', s0 + 0.2, y0 + 1.1, t1 - 0.85, s1 - 0.2, y0 + 1.16, t1 - 0.18, OAKD); box('dark', s0 + 0.5, y0 + 1.16, t1 - 0.75, s0 + 1.6, y0 + 1.3, t1 - 0.3, BLACK); box('dark', s1 - 1.3, y0 + 1.16, t1 - 0.5, s1 - 0.75, y0 + 1.62, t1 - 0.46, BLACK); // mixer, screen
    C.addPolygon(R(s0, t0 - 0.6, s1, t1), y1 - low, 'concrete', 'mrd:wall', low); void c;
    // the box and the loudspeaker that hang off the balcony's front
    const fr = MRD_BALCONIES[0].front; box('plaster', -9.9, 4.55, fr + 0.16, -7.6, 5.95, fr + 0.75, MAG); box('dark', -9.75, 4.7, fr + 0.75, -7.75, 5.8, fr + 0.77, col('#6a1b3e')); C.addPolygon(R(-9.9, fr, -7.6, fr + 0.75), 1.4, 'concrete', 'mrd:wall', 4.55);
    for (const s of [-10.5, 2.4]) { box('dark', s - 0.28, 5.0, fr + 0.3, s + 0.28, 6.1, fr + 0.75, BLACK); box('metal', s - 0.03, 5.5, fr, s + 0.03, 5.6, fr + 0.3, STEEL); }
  }

  // ---------------------------------------------------------------- under the lower balcony: lit doorway, oak lining left and right of it
  {
    const t = (s: number) => 39.94 + (s - 0.92) * 0.2037 + H.wall, door = (s: number) => { const q = t(s) - 0.02; k.fbox('metal', s - 0.62, F0, q - 0.1, s + 0.62, F0 + 2.3, q + 0.16, BLACK); k.fbox('wood', s - 0.53, F0 + 0.02, q + 0.1, s + 0.53, F0 + 2.18, q + 0.19, col('#4b3322')); k.fbox('metal', s + 0.32, F0 + 1.0, q + 0.19, s + 0.44, F0 + 1.06, q + 0.25, col('#b8bcc0')); };
    for (const s of [-11.4, -1.0]) door(s);
    for (const s of [-15.5, -9, -1.5, 3]) k.flight(s, 4.72, 43.6, 1.2, 0.3);
  }

  // ---------------------------------------------------------------- stage: oak all round, the LED wall across the back
  {
    const st = clipBand(outline, T, 200), [s0, s1] = spanAt(hall, T), deep = clipBand(hall, T, H.ledT + 0.1);
    C.addPolygon(F.poly(st), H1, 'concrete', 'landing'); // a tag that can be climbed: nobody stays stuck under the stage front
    k.fflat('parquet', deep, H1 + 0.004, FLOOR, 1);
    k.fbox('plaster', s0, F0, T - 0.03, s1, H1 - 0.01, T, OAKD, 0.5);
    for (let s = H.steps[0][1] + 0.05; s < H.steps[1][0] - 0.1; s += 0.16) k.fbox('wood', s, F0 + 0.08, T - 0.055, s + 0.125, H1 - 0.08, T - 0.03, OAK); // fluted front
    k.fbox('wood', s0, H1 - 0.06, T - 0.08, s1, H1 + 0.006, T + 0.02, col('#a77c50'), 0.5);
    for (const [a, b] of [[s0, o0], [o1, s1]] as V2[]) { // piers and header of the proscenium
      k.fbox('wood', a, F0, T - 0.32, b, H.ceil, T + 0.02, OAKD, 0.5); C.addPolygon(R(a, T - 0.32, b, T + 0.02), H.ceil, 'concrete', 'mrd:wall');
      const m = Math.max(1, Math.round((b - a) / 0.2)); for (let q = 0; q < m; q++) k.fbox('wood', a + ((b - a) * (q + 0.1)) / m, F0 + 0.14, T - 0.35, a + ((b - a) * (q + 0.9)) / m, HY, T - 0.32, OAK, 0.5);
    }
    k.fbox('wood', s0, HY, T - 0.3, s1, H.ceil, T, OAKD, 0.5);
    for (let q = 0, m = 84; q < m; q++) k.fbox('wood', s0 + ((s1 - s0) * (q + 0.08)) / m, HY + 0.06, T - 0.33, s0 + ((s1 - s0) * (q + 0.92)) / m, H.ceil - 0.02, T - 0.3, OAK, 0.5);
    k.fbox('plaster', o0, HY - 0.12, T - 0.34, o1, HY + 0.06, T + 0.02, WHITE, 0.5);
    const m = 12, dr = 0.5, dy = HY + 0.55, dt = T - 0.9, white = k.b('plaster'); // the air duct across it (2021, 2023)
    for (let q = 0; q < m; q++) {
      const a = (q / m) * Math.PI * 2, b = ((q + 1) / m) * Math.PI * 2, c = (a + b) / 2, g = F.at(0, 0), h = F.at(0, Math.cos(c)), v = (s: number, x: number): P3 => P(s, dy + Math.sin(x) * dr, dt + Math.cos(x) * dr);
      quad3(white, [v(o0 - 0.1, a), v(o1 + 0.1, a), v(o1 + 0.1, b), v(o0 - 0.1, b)], [h[0] - g[0], Math.sin(c), h[1] - g[1]], col('#efede8'));
    }
    for (const s of [o0 + 0.9, o1 - 0.9]) { // loudspeakers hung in front of it
      k.fbox('dark', s - 0.32, HY - 0.5, T - 1.85, s + 0.32, HY + 0.4, T - 1.4, BLACK); for (const e of [-0.2, 0.2]) mb.beam(P(s + e, HY + 0.4, T - 1.6), P(s + e, H.ceil, T - 1.6), 0.015, 0.015, BLACK);
    }
    // the hall's own walls become the sides of the stage: fluted oak below, a frieze, white above
    for (const i of [9, 10, 1]) { fluted(i, T + 0.03, H.ledT, H1, H1 + 3.9); }
    for (const i of [9, 10, 1]) { const a = trim[i], b = trim[(i + 1) % n], at = (t: number) => Math.min(1, Math.max(0, (t - a[1]) / (b[1] - a[1]))), g0 = Math.min(at(T + 0.03), at(H.ledT)), g1 = Math.max(at(T + 0.03), at(H.ledT)); if (g1 - g0 > 0.01) { strip(i, g0, g1, H1 + 3.9, H1 + 4.05, 0.12, OAKD, 'wood'); strip(i, g0, g1, H1 + 4.3, H1 + 4.55, 0.02, col('#6f6a5c'), 'dark'); } }
    // LED wall (11.6 × 4.4 m) over the dado, oak round it, closed behind
    const [b0, b1] = spanAt(hall, H.ledT), lw = 11.6, lc = (b0 + b1) / 2 + 0.1, l0 = lc - lw / 2, l1 = lc + lw / 2, y0 = H1 + 0.95, y1 = y0 + 4.4, t = H.ledT;
    C.addPolygon(F.poly(clipBand(outline, t - 0.12, 200)), H.ceil - H1, 'concrete', 'mrd:wall', H1);
    k.fbox('wood', b0 - 0.2, H1, t, b1 + 0.2, HY + 1.6, t + 0.12, OAKD, 0.5);
    for (let s = b0; s < b1 - 0.06; s += 0.11) k.fbox('wood', s, H1, t - 0.035, s + 0.08, y0 - 0.06, t, OAK, 0.5); // the fluted dado
    k.fbox('wood', b0, y0 - 0.06, t - 0.08, b1, y0, t, OAK, 0.5);
    for (const [a, b] of [[b0, l0 - 0.08], [l1 + 0.08, b1]] as V2[]) { const q = Math.max(1, Math.round((b - a) / 0.16)); for (let j = 0; j < q; j++) k.fbox('wood', a + ((b - a) * (j + 0.1)) / q, y0, t - 0.035, a + ((b - a) * (j + 0.9)) / q, HY + 1.6, t, OAK, 0.5); }
    k.fbox('wood', l0 - 0.08, y1 + 0.08, t - 0.035, l1 + 0.08, HY + 1.6, t, OAK, 0.5);
    k.fbox('dark', l0 - 0.07, y0, t - 0.09, l1 + 0.07, y1 + 0.07, t - 0.005, BLACK);
    { const tex = ledArt(), g = new GeoBuffer(), nn: P3 = [-F.n[0], 0, -F.n[1]], uv = [[0, 0], [1, 0], [1, 1], [0, 1]], id = [P(l0, y0 + 0.03, t - 0.1), P(l1, y0 + 0.03, t - 0.1), P(l1, y1, t - 0.1), P(l0, y1, t - 0.1)].map((p, i) => g.vert(p[0], p[1], p[2], nn[0], nn[1], nn[2], uv[i][0], uv[i][1]));
      ledQuad(g, id, nn);
      const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1, color: 0x20222a, roughness: 0.6, metalness: 0 }), mesh = new THREE.Mesh(g.toGeometry(), mat);
      mesh.name = 'mrd:led'; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); k.extras.push(mesh); kit.updatables.push(() => { mat.emissiveIntensity = 0.55 + 0.75 * (1 - worldUniforms.uNight.value); });
    }
    // broad steps at both ends
    for (const [a, b] of H.steps) {
      const t0 = T - 3 * 0.45;
      for (let j = 0; j < 3; j++) { k.fbox('wood', a, F0, t0 + j * 0.45, b, F0 + (j + 1) * 0.25, T, col('#a77c50'), 0.5); k.fbox('plaster', a, F0 + (j + 1) * 0.25 - 0.03, t0 + j * 0.45 - 0.015, b, F0 + (j + 1) * 0.25 + 0.004, t0 + j * 0.45 + 0.05, col('#3d2c1e'), 0.5); }
      C.addRamp(R(a, t0 - 0.25, b, T), F.at((a + b) / 2, t0 - 0.25), F.at((a + b) / 2, T), F0, H1, 'concrete', 'mrd:stair');
      const e = a < -10 ? b - 0.05 : a + 0.05; mb.beam(P(e, F0 + 0.95, t0), P(e, H1 + 0.95, T), 0.05, 0.05, BLACK); mb.beam(P(e, F0, t0), P(e, F0 + 0.95, t0), 0.05, 0.05, BLACK); mb.beam(P(e, H1, T), P(e, H1 + 0.95, T), 0.05, 0.05, BLACK);
    }
    stageProps(k, C, H1);
  }

  // ---------------------------------------------------------------- basketball boards on wall arms, swung up over the carpet
  for (const [tc, dir] of [[50.9, 1], [54.4, -1]] as V2[]) {
    const [w0, w1] = spanAt(hall, tc), ws = dir > 0 ? w0 : w1, bs = ws + dir * 2.0, y = F0 + 3.7;
    k.fbox('plaster', bs - 0.02, y + 0.05, tc - 0.9, bs + 0.02, y + 1.1, tc + 0.9, col('#dfe3e4'), 0.5);
    for (const [t0, t1, a, b] of [[-0.93, -0.87, 0.02, 1.13], [0.87, 0.93, 0.02, 1.13], [-0.9, 0.9, 0.02, 0.08], [-0.9, 0.9, 1.07, 1.13], [-0.3, 0.3, 0.58, 0.62], [-0.32, -0.28, 0.16, 0.6], [0.28, 0.32, 0.16, 0.6]]) k.fbox('metal', bs - 0.035, y + a, tc + t0, bs + 0.035, y + b, tc + t1, col('#1f2328'));
    const q = F.at(bs + dir * 0.42, tc); mb.cylinder(q[0], y + 0.18, q[1], 0.23, 0.03, 12, col('#e8622a'), false);
    for (const e of [-0.45, 0.45]) { mb.beam(P(ws, y, tc + e * 1.8), P(bs, y + 0.15, tc + e), 0.06, 0.06, BLACK); mb.beam(P(ws, y + 1.2, tc + e * 1.8), P(bs, y + 0.95, tc + e), 0.06, 0.06, BLACK); }
  }

  // ---------------------------------------------------------------- the passage from the atrium, one on each floor
  const pt0 = L.atrium.t1, [d0, d1] = H.door, tw = (s: number) => 39.94 + (s - 0.92) * 0.2037;
  for (const [y, u] of [[F0, L.u1], [L.f1, L.u2], [L.f2, L.u3]]) {
    const poly: Pt[] = [[d0, pt0], [d1, pt0], [d1, tw(d1) + 0.3], [d0, tw(d0) + 0.3]], flat: Pt[] = [[d0, pt0], [d1, pt0], [d1, tw(d1) + 0.01], [d0, tw(d0) + 0.01]];
    C.addPolygon(F.poly(poly), y > F0 ? 0.35 : F0, 'concrete', 'mrd:floor', y > F0 ? y - 0.35 : 0);
    k.fflat('marble', flat, y + 0.006, MARBLE, 2); k.fflat('plaster', flat, u - 0.02, CEIL, 2, true);
    // linings 4 cm inside: on the outline they were coplanar with the central wings' façades and flickered
    k.fbox('plaster', d0, y, pt0, d0 + 0.04, u, 38.4, YELLOW, 0.5); k.fbox('plaster', d1 - 0.04, y, pt0, d1, u, 38.9, YELLOW, 0.5); k.fbox('plaster', d0 + 0.04, y + 2.6, 38.1, d1 - 0.04, u, 38.3, YELLOW, 0.5);
    for (const e of [-1, 1]) { const s = (d0 + d1) / 2 + e * 1.13; k.fbox('wood', s - 0.025, y + 0.01, 37.05, s + 0.025, y + 2.55, 38.2, BLACK, 0.5); k.fbox('metal', s - e * 0.05 - 0.015, y + 0.7, 37.2, s - e * 0.05 + 0.015, y + 1.5, 37.24, col('#c9b487')); }
    k.flight((d0 + d1) / 2, u - 0.05, 36.2, 0.6, 1.2);
  }

  let cx = 0, cz = 0; for (const p of bd.poly) { cx += p[0] / n; cz += p[1] / n; }
  // it opens only to the atrium and the fire exit, so it can be culled early; 60 m keeps it in view through the passage
  k.build('interior:mrd_auditorium', [cx, cz], 60);
  void MRD_TOP;
}

/** Quad p0..p3 with its front towards n. */
function ledQuad(g: GeoBuffer, id: number[], n: P3): void {
  const p = (i: number): P3 => [g.pos[id[i] * 3], g.pos[id[i] * 3 + 1], g.pos[id[i] * 3 + 2]], a = p(0), b = p(1), c = p(2), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const d = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  d > 0 ? g.quad(id[0], id[1], id[2], id[3]) : g.quad(id[3], id[2], id[1], id[0]);
}

/** Set for the prizes: cups on a cloth-covered table beside the desk, the oak lectern with blue letters, the brass lamp. */
function stageProps(k: InteriorKit, C: WorldKit['collision'], H1: number): void {
  const gold = col('#d8a22a'), base = col('#241a14'), cup = (s: number, y: number, t: number, z: number): void => {
    const [x, zz] = F.at(s, t), b = k.b('metal'), sil = z < 0.8 ? col('#c9cbce') : gold;
    b.cylinder(x, y, zz, 0.075 * z, 0.09 * z, 10, base); b.cylinder(x, y + 0.09 * z, zz, 0.018 * z, 0.14 * z, 6, sil); b.cylinder(x, y + 0.23 * z, zz, 0.07 * z, 0.05 * z, 10, sil); b.cylinder(x, y + 0.28 * z, zz, 0.095 * z, 0.17 * z, 10, sil);
    for (const e of [-1, 1]) k.fbox('metal', s + e * 0.1 * z, y + 0.3 * z, t - 0.012, s + e * 0.14 * z, y + 0.42 * z, t + 0.012, sil);
  };
  k.fbox('plaster', -13.3, H1, 61.0, -11.7, H1 + 0.78, 61.7, col('#5a1f34'), 0.4); C.addPolygon(R(-13.3, 61, -11.7, 61.7), 0.78, 'wood', 'prop', H1);
  [[-13.05, 61.25, 0.9], [-12.72, 61.42, 1.35], [-12.3, 61.36, 1.7], [-11.95, 61.44, 1.2]].forEach(([s, t, z]) => cup(s, H1 + 0.78, t, z)); [[-12.85, 61.12], [-12.5, 61.14], [-12.1, 61.13]].forEach(([s, t]) => cup(s, H1 + 0.78, t, 0.6));
  // the lectern (convocation 2026): pale oak, curved front, raised blue letters
  k.fbox('wood', -4.25, H1, 59.7, -3.05, H1 + 0.1, 60.25, OAKD, 0.5); k.fbox('wood', -4.1, H1 + 0.1, 59.78, -3.2, H1 + 1.02, 60.18, OAK, 0.5); k.fbox('wood', -4.28, H1 + 1.02, 59.62, -3.02, H1 + 1.1, 60.26, OAK, 0.5); C.addPolygon(R(-4.25, 59.65, -3.05, 60.25), 1.12, 'wood', 'prop', H1);
  const blue = col('#2b50c8'), bar = (s0: number, y0: number, s1: number, y1: number) => k.fbox('plaster', s0, H1 + y0, 59.74, s1, H1 + y1, 59.78, blue); // P E S U, read from the hall (s grows to the reader's right)
  let x = -3.98; for (const ch of ['P', 'E', 'S', 'U']) { const w = 0.14, a = x, b = x + w, q = 0.035; if (ch === 'P') { bar(a, 0.5, a + q, 0.78); bar(a, 0.745, b, 0.78); bar(a, 0.62, b, 0.655); bar(b - q, 0.62, b, 0.78); } if (ch === 'E') { bar(a, 0.5, a + q, 0.78); for (const y of [0.5, 0.62, 0.745]) bar(a, y, b, y + q); } if (ch === 'S') { for (const y of [0.5, 0.62, 0.745]) bar(a, y, b, y + q); bar(a, 0.62, a + q, 0.78); bar(b - q, 0.5, b, 0.655); } if (ch === 'U') { bar(a, 0.5, a + q, 0.78); bar(b - q, 0.5, b, 0.78); bar(a, 0.5, b, 0.535); } x += 0.2; }
  { const [x, z] = F.at(-1.6, 60.0), b = k.b('metal'), brass = col('#b98a2c'), mari = col('#e98a1c'), pl = k.b('plaster'); // lamp with marigolds
    pl.cylinder(x, H1, z, 0.36, 0.06, 14, mari); pl.cylinder(x, H1 + 0.06, z, 0.26, 0.04, 14, col('#f0c22c')); b.cylinder(x, H1 + 0.1, z, 0.17, 0.06, 12, brass); b.cylinder(x, H1 + 0.16, z, 0.03, 0.95, 8, brass);
    for (const y of [0.35, 0.6, 0.85]) b.cylinder(x, H1 + y, z, 0.055, 0.05, 8, brass);
    b.cylinder(x, H1 + 1.1, z, 0.15, 0.03, 12, brass); b.cylinder(x, H1 + 1.13, z, 0.02, 0.2, 6, brass); for (let q = 0; q < 6; q++) pl.cylinder(x, H1 + 0.3 + q * 0.12, z, 0.06, 0.07, 8, q % 2 ? mari : col('#f4e9d2')); C.addCircle(x, z, 0.2, 1.3, 'metal', 'prop', H1); }
}
