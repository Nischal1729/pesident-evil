import * as THREE from 'three';
import { GeoBuffer, InteriorKit, PlanFrame } from './buildings';
import { col, type DetailKey, type WorldKit } from './kit';
import { chairAt } from './dressing/furniture';
import { BUILDINGS, MRD_DRUM, MRD_EXIT, MRD_FRAME, MRD_FRONT, MRD_LV, MRD_TOP, mrdOctagon, type V2 } from './layout';
import { worldUniforms } from './materials';
import { marbleSheet } from './mrdShell';
import { quad3, type P3 } from './shapes';

/**
 * Enterable interior of the Prof. MRD Block (reference/MRD_NOTES.md §5; campus tour 2026 4:10–5:28, 2021 tour 0:57,
 * 2025 tour 0:00–0:40). Everything is laid out in the MRD plan frame of layout.ts `mrdAt(s, t)` (s along the east
 * curtain wall, t into the building):
 *  - ground floor (MRD_LV.f0, the forecourt level): the lobby behind the east glazing ("education for the real world"
 *    wall between cream columns, PES photo-mosaic walls with black reception desks at both ends), a corridor with the
 *    administrative office, the passage into the atrium, the atrium hall (red chairs on black tables, yellow wall
 *    panels, navy lift core, white round columns round the void), and a level corridor to the door on
 *    the Open Air Theatre plaza;
 *  - a straight stair up to the 1st floor (MRD_LV.f1): the gallery round the void and a classroom;
 *  - the upper galleries (not walkable) round the void up to the octagonal skylight lantern on the roof.
 * The shells above (mrd_east from u1, the mrd_up_* pieces from u2) are regular BUILDINGS; the walls, floors, stairs and
 * furniture here are one distance-culled InteriorKit LOD (shared kit materials, no lights, no shadow casting).
 */
const F = new PlanFrame(MRD_FRAME.origin, MRD_FRAME.u, MRD_FRAME.n);
const L = MRD_LV;
const A = L.atrium;
const [CS, CT] = L.c;
const CULL = 95;

type UV = [number, number, number, number];

// palette (2026 tour frames): white marble floor with charcoal bands, cream walls and columns, yellow panels, navy cores
const MARBLE = col('#dddbd4'), BAND = col('#3a3c3e'), CREAM = col('#ece4d2'), COLUMN = col('#efe6cf'), YELLOW = col('#e0b22c');
const NAVY = col('#1f2b45'), BLACK = col('#1b1c1e'), DOOR = col('#1d1e21'), WHITE = col('#f1efe9'), SKIRT = col('#2a2b2d');
const CEIL = col('#f3f1ec'), INK = col('#17181a');

/**
 * The interior's signs on one small canvas (the shared sign atlas is full): the lobby's "education for the real world"
 * wall, the two photo-mosaic walls, the office plate and a classroom board. Each is drawn at its design size and scaled
 * into its slot; returns the UV rects.
 */
function drawMrdSigns(): { tex: THREE.CanvasTexture; edu: UV; pes: UV; compass: UV; admin: UV; board: UV; aud: UV; notes: UV[]; plates: UV[] } {
  const W = 1024, H = 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const cg = cv.getContext('2d')!;
  const slot = (x: number, y: number, w: number, h: number, dw: number, dh: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): UV => {
    cg.save(); cg.translate(x, y); cg.beginPath(); cg.rect(0, 0, w, h); cg.clip(); cg.scale(w / dw, h / dh);
    draw(cg, dw, dh);
    cg.restore();
    const hx = 0.5 / W, hy = 0.5 / H;
    return [x / W + hx, 1 - (y + h) / H + hy, (x + w) / W - hx, 1 - y / H - hy];
  };
  const edu = slot(0, 0, 768, 240, 1024, 320, (g, w, h) => {
    g.fillStyle = '#4c5660'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b9ccef'; g.font = 'bold 58px Arial, sans-serif'; g.textBaseline = 'top';
    g.fillText('education for the real world', 40, 22);
    const r = mulberry(7);
    // timeline cards, yellow "SPIRIT" discs, stat blocks and a globe
    for (let i = 0; i < 14; i++) {
      const x = 40 + i * 68 + (i > 6 ? 60 : 0), y = 110 + (i % 3) * 58;
      g.fillStyle = ['#f2c200', '#ffffff', '#c8342e', '#1b1c1e', '#8fc36b'][Math.floor(r() * 5)];
      g.fillRect(x, y, 44 + r() * 20, 30 + r() * 18);
    }
    g.fillStyle = '#f2c200';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(520 + (k % 2) * 26, 108 + k * 34, 15, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 6; k++) g.fillRect(600 + k * 22, 110, 14, 40);
    g.beginPath(); g.arc(880, 150, 42, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4c5660'; g.fillRect(846, 146, 68, 6); g.fillRect(876, 110, 6, 80);
    g.fillStyle = '#ffffff'; g.font = 'bold 20px Arial, sans-serif';
    g.fillText('PERSEVERANCE', 800, 206); g.fillText('EXCELLENCE', 800, 230); g.fillText('SERVICE', 800, 254);
    g.font = 'bold 22px Arial, sans-serif'; g.fillStyle = '#f2c200';
    ['1972', '1988', '2002', '2004', '2013'].forEach((t, i) => g.fillText(t, 60 + i * 150, 280));
  });
  const mosaic = (g: CanvasRenderingContext2D, w: number, h: number, seed: number) => {
    const r = mulberry(seed);
    const cell = 32;
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
      const v = 70 + Math.floor(r() * 150);
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, cell - 1, cell - 1);
      // a pale face / figure blob in most tiles (the photo mosaic)
      const f = 150 + Math.floor(r() * 90);
      g.fillStyle = `rgb(${f},${f},${f})`;
      g.beginPath(); g.arc(x + 10 + r() * 12, y + 10 + r() * 8, 5 + r() * 4, 0, Math.PI * 2); g.fill();
      g.fillRect(x + 6 + r() * 8, y + 20, 12 + r() * 8, 11);
    }
  };
  const pes = slot(0, 244, 256, 256, 448, 448, (g, w, h) => {
    mosaic(g, w, h, 11);
    g.fillStyle = '#233a8c'; g.font = 'bold 150px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PES', w / 2, h * 0.42);
    g.fillStyle = '#a3182a'; g.font = 'bold 50px Arial, sans-serif';
    g.fillText('UNIVERSITY', w / 2, h * 0.64);
  });
  const compass = slot(260, 244, 256, 256, 448, 448, (g, w, h) => {
    mosaic(g, w, h, 23);
    const cx = w / 2, cy = h / 2;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, big = k % 2 === 0, rr = big ? 120 : 80;
      g.fillStyle = big ? '#c8342e' : '#e8622a';
      g.beginPath(); g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      g.lineTo(cx + Math.cos(a + 0.35) * 42, cy + Math.sin(a + 0.35) * 42); g.lineTo(cx + Math.cos(a - 0.35) * 42, cy + Math.sin(a - 0.35) * 42); g.fill();
    }
    g.fillStyle = '#1f2b45'; g.beginPath(); g.arc(cx, cy, 58, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3f86c8'; g.beginPath(); g.arc(cx, cy, 38, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5aa05a'; g.fillRect(cx - 20, cy - 14, 18, 20); g.fillRect(cx + 4, cy - 4, 16, 22);
  });
  const admin = slot(520, 244, 256, 51, 320, 64, (g, w, h) => {
    g.fillStyle = '#111214'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 20px Arial, sans-serif'; g.fillText('ಆಡಳಿತ ಕಛೇರಿ', w / 2, h * 0.3);
    g.font = 'bold 22px Arial, sans-serif'; g.fillText('Administrative Office', w / 2, h * 0.72);
  });
  const board = slot(520, 300, 288, 96, 384, 128, (g, w, h) => {
    g.fillStyle = '#29423a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(235,240,235,0.75)'; g.lineWidth = 3; g.font = '22px "Comic Sans MS", cursive, sans-serif'; g.fillStyle = 'rgba(235,240,235,0.85)';
    g.fillText('UE23CS251 — Design & Analysis of Algorithms', 16, 36);
    g.fillText('T(n) = 2T(n/2) + O(n)  =>  O(n log n)', 16, 74);
    g.beginPath(); g.moveTo(16, 96); g.lineTo(300, 96); g.stroke();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const aud = slot(776, 0, 248, 50, 320, 64, (g, w, h) => {
    g.fillStyle = '#111214'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 20px Arial, sans-serif'; g.fillText('ಸಭಾಂಗಣ', w / 2, h * 0.3);
    g.font = 'bold 24px Arial, sans-serif'; g.fillText('Auditorium', w / 2, h * 0.72);
  });
  // two pinned-up notice boards: sheets on grey-green felt (their texts are made up)
  const notes = ([[776, 56, 248, 176, 5], [816, 300, 208, 148, 9]] as number[][]).map(([x, y, w, h, seed]) => slot(x, y, w, h, 496, 352, (g) => {
    const r = mulberry(seed), heads = ['TIMETABLE', 'CIRCULAR', 'HACKNIGHT', 'EXAM SEATING', 'LOST & FOUND', 'PLACEMENT TALK', 'CLUB TRYOUTS', 'HOSTEL NOTICE', 'WORKSHOP'], paper = ['#f7f5ee', '#f7f5ee', '#fbf3c8', '#dfeaf6', '#f6dede', '#f7f5ee'];
    g.fillStyle = '#7c8a7a'; g.fillRect(0, 0, 496, 352); for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,50,40,0.13)' : 'rgba(230,240,225,0.1)'; g.fillRect(r() * 496, r() * 352, 2, 2); }
    for (let i = 0; i < 9; i++) {
      const cx = 62 + (i % 5) * 94 + (i > 4 ? 34 : 0) + (r() - 0.5) * 16, cy = (i > 4 ? 262 : 92) + (r() - 0.5) * 14, a = 38 + r() * 6, b = 54 + r() * 10; if (r() < 0.12) continue;
      g.save(); g.translate(cx, cy); g.rotate((r() - 0.5) * 0.09); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-a + 3, -b + 4, a * 2, b * 2); g.fillStyle = paper[Math.floor(r() * 6)]; g.fillRect(-a, -b, a * 2, b * 2);
      g.fillStyle = r() < 0.35 ? '#a3232a' : '#20252c'; g.textAlign = 'center'; g.font = 'bold 10px Arial, sans-serif'; g.fillText(heads[(i + seed) % 9], 0, -b + 17); g.fillStyle = 'rgba(40,44,52,0.62)';
      if ((i + seed) % 9 === 0 || (i + seed) % 9 === 3) for (let q = 0; q < 6; q++) for (let c = 0; c < 5; c++) { g.strokeStyle = 'rgba(40,44,52,0.6)'; g.strokeRect(-a + 6 + c * ((a * 2 - 12) / 5), -b + 25 + q * 12, (a * 2 - 12) / 5, 12); if (r() < 0.7) g.fillRect(-a + 8 + c * ((a * 2 - 12) / 5), -b + 29 + q * 12, 9, 3); }
      else for (let q = 0; q < 8; q++) g.fillRect(-a + 7, -b + 28 + q * 9, (a * 2 - 14) * (0.55 + r() * 0.45), 2.6);
      g.fillStyle = r() < 0.5 ? '#c02a2a' : '#2a55b0'; g.beginPath(); g.arc(0, -b + 5, 3.4, 0, 6.3); g.fill(); g.restore();
    }
  }));
  // black plates over the office doors, as over the real ones (which rooms these are is made up)
  const plates = [['ಲೆಕ್ಕ ವಿಭಾಗ', 'Accounts Section'], ['ಪರೀಕ್ಷಾ ವಿಭಾಗ', 'Examination Section'], ['ಸೆಮಿನಾರ್ ಹಾಲ್', 'Seminar Hall 1'], ['ಸಿಬ್ಬಂದಿ ಕೊಠಡಿ', 'Staff Room'], ['ಗ್ರಂಥಾಲಯ', 'Reading Room'], ['ಪ್ರಯೋಗಾಲಯ', 'Language Lab']].map(([kn, en], i) => slot(520 + (i % 2) * 148, 400 + Math.floor(i / 2) * 36, 144, 33, 320, 74, (g, w, h) => {
    g.fillStyle = '#111214'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 25px Arial, sans-serif'; g.fillText(kn, w / 2, h * 0.3); g.font = 'bold 29px Arial, sans-serif'; g.fillText(en, w / 2, h * 0.72);
  }));
  tex.needsUpdate = true;
  return { tex, edu, pes, compass, admin, board, aud, notes, plates };
}

/** Sign quad (same layout as WorldKit.signQuad) into a local buffer: centre, size, facing (nx, nz). */
function signQuad(b: GeoBuffer, uv: UV, x: number, y: number, z: number, w: number, h: number, nx: number, nz: number): void {
  const l = Math.hypot(nx, nz) || 1;
  nx /= l; nz /= l;
  const rx = nz, rz = -nx;
  const c = (sx: number, sy: number): [number, number, number] => [x + rx * sx * w / 2, y + sy * h / 2, z + rz * sx * w / 2];
  const [u0, v0, u1, v1] = uv;
  const p0 = c(-1, -1), p1 = c(1, -1), p2 = c(1, 1), p3 = c(-1, 1);
  const i0 = b.vert(p0[0], p0[1], p0[2], nx, 0, nz, u0, v0), i1 = b.vert(p1[0], p1[1], p1[2], nx, 0, nz, u1, v0);
  const i2 = b.vert(p2[0], p2[1], p2[2], nx, 0, nz, u1, v1), i3 = b.vert(p3[0], p3[1], p3[2], nx, 0, nz, u0, v1);
  b.quad(i0, i1, i2, i3);
}


function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Wall occupying the frame rect s0..s1 × t0..t1 (it runs along its long side), openings measured from its start. */
/** The hand-built piece of the theatre façade, matched to the shell's white render. */
const OUTER = col('#dadde2').multiplyScalar(1.62);
function fwall(k: InteriorKit, key: DetailKey, s0: number, t0: number, s1: number, t1: number, y0: number, y1: number, c: THREE.Color, openings: [number, number, number, number][] = [], tag: string | null = 'mrd:wall'): void {
  if (s1 - s0 >= t1 - t0) k.wall(key, s0, t0, s1, t0, y0, y1, t1 - t0, c, openings, tag, -1);
  else k.wall(key, s0, t0, s0, t1, y0, y1, s1 - s0, c, openings, tag, 1);
}

/** Frame-aligned rectangle in plan (collision helper). */
const R = (s0: number, t0: number, s1: number, t1: number): V2[] => F.rect(s0, t0, s1, t1);

export function buildMrdInterior(kit: WorldKit): void {
  const k = new InteriorKit(kit, F);
  // walls + slabs cast shadows (keeps sunlight out from under the shells); furniture and fittings do not
  k.castKeys = new Set(['plaster']);
  const C = kit.collision;
  const { f0: F0, f1: F1, u1: U1, u2: U2 } = L;
  const { doors } = mrdGlazing(kit);
  mrdGlazingPanes(k, doors);
  const SG = drawMrdSigns();
  const sb = new GeoBuffer();

  // ================================================================ solids: floor podium, filled pockets, office block
  C.addPolygon(R(-12.7, 0, 12.5, 15.3), F0, 'concrete', 'mrd:floor');
  C.addPolygon(R(A.s0, A.t0, A.s1, A.t1), F0, 'concrete', 'mrd:floor');
  C.addPolygon(F.poly([[-12.7, 0], [-13.145, 0], [-20.122, 14.829], [-20.176, 15.3], [-12.7, 15.3]]), U1, 'concrete', 'mrd:solid');
  C.addPolygon(F.poly([[12.5, 0], [13.145, 0], [12.512, 15.3], [12.5, 15.3]]), U1, 'concrete', 'mrd:solid');
  C.addPolygon(R(-12.5, 8.8, -1.8, 15.3), U1 - F0, 'concrete', 'mrd:solid', F0);

  // ================================================================ lobby (t 0…8.6) behind the east glazing
  const yl = F0 + 0.006;
  // charcoal granite bands: one along the glazing, diagonals across the lobby (frames 4:12–4:20)
  k.fflat('polished', [[-12.5, 0.9], [12.3, 0.9], [12.3, 1.15], [-12.5, 1.15]], yl + 0.006, BAND, 2);
  for (const s of [-9, -3, 3, 9]) k.fflat('polished', [[s - 0.12, 1.15], [s + 0.12, 1.15], [s + 3.1, 8.6], [s + 2.86, 8.6]], yl + 0.006, BAND, 2);
  // end walls with the photo mosaics (north: PES UNIVERSITY letters, south: the compass emblem)
  fwall(k, 'plaster', 12.3, 0, 12.5, 8.8, F0, U1, CREAM);
  fwall(k, 'plaster', -12.7, 0, -12.5, 8.8, F0, U1, CREAM);
  // the towers stand in front of the lobby's ends: solid wall either side of the portal
  fwall(k, 'plaster', MRD_FRONT.portal - 0.3, 0.02, 12.3, 0.2, F0, U1, CREAM);
  fwall(k, 'plaster', -12.5, 0.02, -MRD_FRONT.portal + 0.3, 0.2, F0, U1, CREAM);
  const nL: V2 = [-F.u[0], -F.u[1]], nR: V2 = [F.u[0], F.u[1]];
  {
    const pn = F.at(12.28, 4.4), ps = F.at(-12.48, 4.4);
    signQuad(sb, SG.pes, pn[0], F0 + 2.05, pn[1], 4.4, 3.9, nL[0], nL[1]);
    signQuad(sb, SG.compass, ps[0], F0 + 2.05, ps[1], 4.4, 3.9, nR[0], nR[1]);
  }
  // back wall of the lobby: the passage (centre) and the administrative office door (north); dark doors, notice boards
  fwall(k, 'plaster', -12.5, 8.6, 12.3, 8.8, F0, U1, CREAM, [[10.9, 14.1, F0, F0 + 3.6], [17.3, 19.7, F0, F0 + 2.5]]);
  for (const s of [-10.0, -5.2]) { k.fbox('wood', s - 0.55, F0, 8.57, s + 0.55, F0 + 2.3, 8.6, DOOR, 0.5); k.fbox('metal', s + 0.35, F0 + 1.0, 8.55, s + 0.43, F0 + 1.1, 8.57, col('#b8bcc0')); }
  for (const s of [-8, 3.4, 9.6]) { k.fbox('wood', s - 0.7, F0 + 1.1, 8.56, s + 0.7, F0 + 2.1, 8.6, col('#7b5a3a'), 0.5); const p = F.at(s, 8.552); signQuad(sb, SG.notes[s > 0 && s < 5 ? 1 : 0], p[0], F0 + 1.6, p[1], 1.28, 0.9, -F.n[0], -F.n[1]); }
  // skirting along every lobby wall
  for (const [s0, t0, s1, t1] of [[-12.5, 8.56, 12.3, 8.6], [12.26, 0, 12.3, 8.6], [-12.5, 0, -12.46, 8.6]] as number[][]) k.fbox('polished', s0, F0, t0, s1, F0 + 0.12, t1, SKIRT);
  { const p = F.at(6.1, 8.585); signQuad(sb, SG.admin, p[0], F0 + 2.8, p[1], 1.6, 0.32, -F.n[0], -F.n[1]); }
  { const p = F.at(-5.4, A.t1 - 0.245); signQuad(sb, SG.aud, p[0], F0 + 3.05, p[1], 1.5, 0.3, -F.n[0], -F.n[1]); }
  // the "education for the real world" wall between cream columns, facing the doors
  k.fbox('plaster', -4.2, F0, 4.2, 4.2, F0 + 3.4, 4.5, col('#4c5660'), 0.5);
  k.fbox('polished', -4.25, F0, 4.18, 4.25, F0 + 0.12, 4.52, SKIRT);
  C.addPolygon(R(-4.2, 4.2, 4.2, 4.5), 3.4, 'concrete', 'mrd:wall', F0);
  { const p = F.at(0, 4.185); signQuad(sb, SG.edu, p[0], F0 + 1.75, p[1], 8.2, 2.56, -F.n[0], -F.n[1]); }
  for (const s of [-10.4, -6.2, 6.2, 10.4]) column(k, s, 4.35, F0, U1, 0.32);
  // black granite reception desks in front of both mosaics, black steel waiting benches
  // (desks run into the end walls and back to the skirting of the lobby's back wall: no player-sized gap is left behind
  // them that the navigation cannot reach; the 0.8 m slot at t 7.8…8.6 was one. Their fronts stop at t 5.95: at 5.6 the
  // floor between the south desk, the column and the end wall was a 1 m nav cell cut off from its neighbours.)
  for (const [s0, s1] of [[10.6, 12.3], [-12.5, -10.8]] as V2[]) {
    k.fbox('polished', s0, F0, 5.95, s1, F0 + 1.05, 8.56, BLACK, 0.5);
    k.fbox('polished', s0 - 0.05, F0 + 1.05, 5.9, s1 + 0.05, F0 + 1.1, 8.6, col('#2a2c2e'));
    C.addPolygon(R(s0, 5.95, s1, 8.6), 1.1, 'concrete', 'desk', F0);
  }
  bench(k, C, -8.0, 8.1, F0, 0);
  bench(k, C, 2.9, 8.1, F0, 0);
  // white ceiling under the mrd_east soffit (lobby, passage, office)
  k.fflat('plaster', [[-12.7, -0.12], [12.5, -0.12], [12.5, 15.3], [-12.7, 15.3]], U1 - 0.02, CEIL, 2, true);
  // ceiling light panels
  for (const s of [-9.6, -4.8, 0, 4.8, 9.6]) for (const t of [2.6, 6.6]) k.flight(s, U1 - 0.03, t, 1.2, 0.6);

  // ================================================================ passage (s ±1.6) and the administrative office
  fwall(k, 'plaster', -1.8, 8.8, -1.6, 15.3, F0, U1, CREAM);
  fwall(k, 'plaster', 1.6, 8.8, 1.8, 15.3, F0, U1, CREAM);
  k.fflat('polished', [[-0.12, 8.8], [0.12, 8.8], [0.12, 15.3], [-0.12, 15.3]], yl + 0.006, BAND, 2);
  for (const t of [10.2, 13.4]) { k.fbox('wood', -1.6, F0, t - 0.55, -1.57, F0 + 2.3, t + 0.55, DOOR, 0.5); k.flight(0, U1 - 0.03, t, 0.6, 1.2); }
  // office: s 1.8…12.3, t 8.8…15.1 (door from the lobby corridor)
  fwall(k, 'plaster', 1.8, 15.1, 12.3, 15.3, F0, U1, CREAM);
  fwall(k, 'plaster', 12.3, 8.8, 12.5, 15.1, F0, U1, CREAM);
  k.fflat('polished', [[1.8, 8.8], [12.3, 8.8], [12.3, 15.1], [1.8, 15.1]], yl, col('#d2cfc6'), 2);
  // one row of desks with ≥ 2 m walkways all round: the frame is turned ~59° to the 1 m nav grid, so a 1.8 m gap
  // between the desks, the counter and the cupboards left the corner behind them unreachable
  for (const [s, t] of [[4.7, 11.8], [8.0, 11.8]] as V2[]) desk(k, C, s, t, F0);
  for (let s = 2.4; s < 11.8; s += 1.0) k.fbox('metal', s, F0, 14.55, s + 0.9, F0 + 2.0, 15.1, col('#8d9096'));
  C.addPolygon(R(2.4, 14.55, 11.8, 15.1), 2.0, 'metal', 'prop', F0);
  // service counter against the east wall, run back to the lobby wall (a 0.8 m slot at t 8.8…9.6 was left behind it)
  k.fbox('wood', 11.0, F0, 8.8, 12.3, F0 + 1.05, 11.8, col('#6b4b33'), 0.5);
  C.addPolygon(R(11.0, 8.8, 12.3, 11.8), 1.05, 'wood', 'desk', F0);
  for (const s of [4, 8]) for (const t of [10.6, 13.4]) k.flight(s, U1 - 0.03, t, 1.2, 0.6);

  // ================================================================ atrium walls (ground + 1st floor)
  const at0 = A.t0, at1 = A.t1, as0 = A.s0, as1 = A.s1;
  fwall(k, 'plaster', as0 + 0.2, at0, as1 - 0.2, at0 + 0.2, F0, U2, CREAM, [[14.2, 17.4, F0, F0 + 3.6]]);
  fwall(k, 'plaster', as1 - 0.2, at0, as1, at1, F0, U2, CREAM);
  fwall(k, 'plaster', as0 + 0.2, at1 - 0.2, as1 - 0.2, at1, F0, U2, CREAM, [[9.2, 11.6, F0, F0 + 2.6]]); // auditorium doors (s −6.6…−4.2)
  // theatre side: the side door's corridor and, beside it, the window bay (tour 5:08), one wide opening on the first floor
  fwall(k, 'plaster', as0, at0, as0 + 0.2, at1, F0, F1, CREAM, [[0.45, 3.45, F0, F0 + 3.05], [3.9, 6.5, F0, F1]]);
  fwall(k, 'plaster', as0, at0, as0 + 0.2, at1, F1, U2, CREAM, [[0.45, 6.5, F1, U2 - 0.95]]);
  // lintel strip over the corridor opening on the ground floor
  k.fbox('plaster', as0, F0 + 3.4, 19.2, as0 + 0.2, U1, 21.8, CREAM, 0.5);
  const RB = U1 - 0.98; // foot of the black-framed window ribbon that runs round the hall under the ceiling (2025 video 0:14, tour 4:50)
  // skirting + yellow wall panels + navy pilasters (ground floor), doors and notice boards on both floors
  // (broken at the passage, the auditorium doors and the corridor opening: it ran across all three doorways)
  for (const [s0, s1] of [[as0 + 0.2, -1.6], [1.6, as1 - 0.2]] as V2[]) k.fbox('polished', s0, F0, at0 + 0.2, s1, F0 + 0.12, at0 + 0.24, SKIRT);
  for (const [s0, s1] of [[as0 + 0.2, -6.6], [-4.2, as1 - 0.2]] as V2[]) k.fbox('polished', s0, F0, at1 - 0.24, s1, F0 + 0.12, at1 - 0.2, SKIRT);
  k.fbox('polished', as1 - 0.24, F0, at0 + 0.2, as1 - 0.2, F0 + 0.12, at1 - 0.2, SKIRT);
  for (const [t0, t1] of [[18.75, 19.2], [21.8, at1 - 0.2]] as V2[]) k.fbox('polished', as0 + 0.2, F0, t0, as0 + 0.24, F0 + 0.12, t1, SKIRT);
  for (const [s0, s1] of [[-13.5, -8.5], [-3.6, 1.0], [3.0, 7.5]] as V2[]) k.fbox('plaster', s0, F0 + 0.12, at1 - 0.23, s1, RB, at1 - 0.2, YELLOW, 0.5);
  // the auditorium entrance (2021 tour 5bxHqmfj7bE 1:28: black double doors under a bilingual plate in a yellow wall)
  for (const [s0, s1] of [[-7.4, -6.6], [-4.2, -3.6]] as V2[]) k.fbox('plaster', s0, F0 + 0.12, at1 - 0.23, s1, RB, at1 - 0.2, YELLOW, 0.5);
  k.fbox('plaster', -7.4, F0 + 2.6, at1 - 0.23, -3.6, RB, at1 - 0.2, YELLOW, 0.5);
  for (const [s, dir] of [[-6.6, 1], [-4.2, -1]] as V2[]) k.fbox('wood', s, F0, at1 - 0.2 + 0.05, s + dir * 0.06, F0 + 2.5, at1 + 1.2, col('#141516'), 0.5);
  k.fbox('metal', -6.66, F0 + 2.55, at1 - 0.24, -4.14, F0 + 2.65, at1 - 0.18, col('#141516'));
  for (const [t0, t1] of [[23.5, 28.5]] as V2[]) k.fbox('plaster', as1 - 0.23, F0 + 0.12, t0, as1 - 0.2, RB, t1, YELLOW, 0.5);
  // navy pilasters (solid: they stand 0.3 m proud of the walls)
  for (const s of [-12.2, -1.4, 7.8]) {
    k.fbox('stone', s - 0.35, F0, at1 - 0.5, s + 0.35, U2, at1 - 0.2, NAVY, 0.5);
    C.addPolygon(R(s - 0.35, at1 - 0.5, s + 0.35, at1 - 0.2), U2 - F0, 'concrete', 'column', F0);
  }
  for (const t of [20.0, 26.0, 31.4]) {
    k.fbox('stone', as1 - 0.5, F0, t - 0.35, as1 - 0.2, U1, t + 0.35, NAVY, 0.5);
    C.addPolygon(R(as1 - 0.5, t - 0.35, as1 - 0.2, t + 0.35), U1 - F0, 'concrete', 'column', F0);
  }
  // black doors with a long steel handle and a plate over them, office windows with papers stuck behind the glass (2025 video 0:14–0:34, tour 4:36)
  const door = (q: number, y: number, plate: number, side = 1): void => {
    const t = side > 0 ? at1 - 0.2 : at0 + 0.2, d = -side, T = (o0: number, o1: number): V2 => (d > 0 ? [t + o0, t + o1] : [t - o1, t - o0]), b = (key: DetailKey, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color): void => { const [a0, a1] = T(o0, o1); k.fbox(key, s0, y0, a0, s1, y1, a1, c, 0.5); };
    b('metal', q - 0.62, q + 0.62, y, y + 2.62, 0, 0.05, INK); b('wood', q - 0.53, q + 0.53, y + 0.02, y + 2.18, 0.05, 0.075, col('#1c1d20')); b('dark', q - 0.53, q + 0.53, y + 2.24, y + 2.56, 0.05, 0.06, col('#2b3238'));
    b('metal', q + 0.16, q + 0.25, y + 0.55, y + 1.85, 0.075, 0.09, col('#8d959b')); b('metal', q - 0.42, q - 0.38, y + 0.95, y + 1.12, 0.075, 0.12, col('#c3c8cb'));
    const p = F.at(q, t + d * 0.034); k.fbox('metal', q - 0.42, y + 2.74, T(0, 0.03)[0], q + 0.42, y + 2.96, T(0, 0.03)[1], INK); signQuad(sb, SG.plates[plate], p[0], y + 2.85, p[1], 0.8, 0.19, F.n[0] * d, F.n[1] * d);
  };
  door(-9.8, F0, 0); door(4.8, F0, 1); door(-10.2, F1, 2); door(-6.0, F1, 3); door(-3.4, F1, 4, -1); door(5.4, F1, 5, -1);
  const pane = (s0: number, t0: number, s1: number, t1: number, y0: number, y1: number, seed: number): void => { // along s (t0 = t1) or along t: black frame, dark glass, sheets of paper inside it
    const alongS = Math.abs(s1 - s0) > Math.abs(t1 - t0), L = alongS ? s1 - s0 : t1 - t0, n = Math.max(1, Math.round(L / 0.62)), e = alongS ? (t0 > CT ? -1 : 1) : (s0 > CS ? -1 : 1);
    const bx = (key: DetailKey, a: number, b: number, y2: number, y3: number, o0: number, o1: number, c: THREE.Color): void => { const u = Math.min(e * o0, e * o1), v = Math.max(e * o0, e * o1); if (alongS) k.fbox(key, s0 + a, y2, t0 + u, s0 + b, y3, t0 + v, c, 0.5); else k.fbox(key, s0 + u, y2, t0 + a, s0 + v, y3, t0 + b, c, 0.5); };
    bx('metal', -0.05, L + 0.05, y0 - 0.05, y1 + 0.05, 0, 0.035, INK); bx('dark', 0, L, y0, y1, 0.035, 0.042, col('#2c353c'));
    for (let i = 0; i <= n; i++) bx('metal', Math.max(0, (L * i) / n - 0.025), Math.min(L, (L * i) / n + 0.025), y0, y1, 0.035, 0.06, INK);
    if (y1 - y0 > 1) { bx('metal', 0, L, y1 - 0.42, y1 - 0.37, 0.035, 0.06, INK); for (let i = 0; i < 3 + (seed % 3); i++) { const a = 0.12 + ((i * 0.31 + seed * 0.17) % (L - 0.4)), y = y0 + 0.1 + ((i * 7 + seed) % 3) * 0.3; bx('plaster', a, a + 0.21, y, y + 0.29, 0.042, 0.045, col('#e9e7df')); } }
  };
  pane(-8.95, at1 - 0.23, -7.7, at1 - 0.23, F0 + 0.95, F0 + 2.4, 2); pane(5.75, at1 - 0.23, 7.2, at1 - 0.23, F0 + 0.95, F0 + 2.4, 5); pane(-5.2, at1 - 0.2, -4.0, at1 - 0.2, F1 + 0.95, F1 + 2.4, 1); pane(-2.5, at0 + 0.2, -1.1, at0 + 0.2, F1 + 0.95, F1 + 2.4, 4);
  // the ribbon, broken at the pilasters, the lift core and the corridor
  for (const [y0, y1] of [[RB + 0.1, U1 - 0.12], [U2 - 0.85, U2 - 0.14]] as V2[]) {
    const up = y0 > F1;
    for (const [s0, s1] of [[as0 + 0.4, -12.7], [-11.7, -1.9], [-0.9, 7.3], [8.3, as1 - 0.4]] as V2[]) pane(s0, at1 - (up ? 0.2 : 0.2), s1, at1 - 0.2, y0, y1, 0);
    for (const [s0, s1] of [[as0 + 0.4, -1.9], [1.9, 6.8]] as V2[]) pane(s0, at0 + 0.2, s1, at0 + 0.2, y0, y1, 0);
    if (!up) for (const [t0, t1] of [[18.2, 19.5], [20.5, 25.5], [26.5, 30.9], [31.9, at1 - 0.4]] as V2[]) pane(as1 - 0.2, t0, as1 - 0.2, t1, y0, y1, 0);
    for (const [t0, t1] of (up ? [[at0 + 0.4, at1 - 0.4]] : [[at0 + 0.4, 18.9], [22.1, at1 - 0.4]]) as V2[]) pane(as0 + 0.2, t0, as0 + 0.2, t1, y0, y1, 0);
  }
  // notice boards on the east wall, clear of the lift core (to t 18.0) and the pilasters (t 20, 26, 31.4)
  for (const [t, y] of [[21.8, F0], [29.9, F0]] as V2[]) { k.fbox('wood', as1 - 0.23, y + 1.1, t - 0.8, as1 - 0.2, y + 2.1, t + 0.8, col('#7b5a3a'), 0.5); const p = F.at(as1 - 0.237, t); signQuad(sb, SG.notes[t < 25 ? 1 : 0], p[0], y + 1.6, p[1], 1.46, 0.88, -F.u[0], -F.u[1]); }
  // first floor: notice boards on the south and north walls, clear of the classroom, the stair rail and the doors
  for (const [q, side, v] of [[-7.4, 1, 0], [2.6, 1, 1], [-6.6, -1, 1], [3.2, -1, 0]] as number[][]) {
    const t = side > 0 ? at1 - 0.2 : at0 + 0.2, d = side > 0 ? -1 : 1, p = F.at(q, t + d * 0.037);
    k.fbox('wood', q - 0.72, F1 + 1.1, t, q + 0.72, F1 + 2.06, t + d * 0.03, col('#7b5a3a'), 0.5);
    signQuad(sb, SG.notes[v], p[0], F1 + 1.58, p[1], 1.32, 0.86, F.n[0] * d, F.n[1] * d);
  }
  // navy lift core in the NE corner (lift doors on both floors)
  k.fbox('stone', 7.0, F0, at0 + 0.2, as1 - 0.2, U2, 18.0, NAVY, 0.5);
  C.addPolygon(R(7.0, at0 + 0.2, as1 - 0.2, 18.0), U2 - F0, 'concrete', 'mrd:core', F0);
  for (const y of [F0, F1]) {
    k.fbox('metal', 6.97, y, 16.1, 7.0, y + 2.3, 17.5, col('#9aa0a6'));
    k.fbox('metal', 6.95, y, 16.78, 6.97, y + 2.3, 16.82, col('#2b2f33'));
    k.fbox('glass', 6.96, y + 2.5, 16.4, 7.0, y + 3.4, 17.2, col('#34424e'));
  }

  // ================================================================ atrium floors, void, columns
  const oct5 = mrdOctagon(L.voidR), ring = mrdOctagon(L.ringR);
  const hs = (as1 - as0) / 2, ht = (at1 - at0) / 2;
  const rel = (p: [number, number][]): [number, number][] => p.map(([a, b]) => [CS + a, CT + b]);
  marbleFloor(k, [[-12.7, 0, 12.5, 8.8], [-1.6, 8.8, 1.6, 15.3], [as0, at0, as1, at1], [-20.0, at0, as0, 18.9]], yl);
  // charcoal bands framing the space under the void (frame 5:02: dark bands with a white marble field)
  for (let i = 0; i < 8; i++) {
    const a = mrdOctagon(L.voidR + 0.3)[i], b = mrdOctagon(L.voidR + 0.3)[(i + 1) % 8], a2 = oct5[i], b2 = oct5[(i + 1) % 8];
    k.fflat('polished', [a2, b2, b, a], yl + 0.006, BAND, 2);
  }
  // 1st-floor slab: the atrium footprint minus the void (four pieces) minus the stairwell (south-west strip)
  const h5 = L.voidR * Math.tan(Math.PI / 8);
  const sw = { s0: -15.8, s1: -13.2, t0: 23.0, t1: 31.2 };
  const swr = { s0: sw.s0 - CS, s1: sw.s1 - CS, t0: sw.t0 - CT, t1: sw.t1 - CT };
  const slabs: [number, number][][] = [
    rel([[-hs, -ht], [-hs, swr.t0], [swr.s1, swr.t0], [swr.s1, swr.t1], [-hs, swr.t1], [-hs, ht], [-h5, L.voidR], [-L.voidR, h5], [-L.voidR, -h5], [-h5, -L.voidR]]),
    rel([[hs, ht], [hs, -ht], [h5, -L.voidR], [L.voidR, -h5], [L.voidR, h5], [h5, L.voidR]]),
    rel([[-hs, -ht], [-h5, -L.voidR], [h5, -L.voidR], [hs, -ht]]),
    rel([[hs, ht], [h5, L.voidR], [-h5, L.voidR], [-hs, ht]]),
    [[-16, 15.3], [-16, 22], [-20.95, 22], [-20.176, 15.3]], // over the window bay and the OAT-side corridor
  ];
  for (const p of slabs) {
    C.addPolygon(F.poly(p), F1 - U1, 'concrete', 'mrd:slab', U1);
    k.fflat('polished', p, F1 + 0.005, MARBLE, 2);
    k.fflat('plaster', p, U1, CEIL, 2, true);
  }
  // slab edge fascia round the void and the stairwell
  const edgeRun = (pts: [number, number][], y0: number, y1: number, closed: boolean) => {
    const g = k.b('plaster');
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
      const a = F.at(...pts[i]), b = F.at(...pts[(i + 1) % pts.length]);
      g.wallQuad(b, a, y0, y1, WHITE, 0.5, true);
    }
  };
  edgeRun(oct5, U1, F1, true);
  edgeRun([[sw.s1, sw.t0], [sw.s1, sw.t1]], U1, F1, false);
  edgeRun([[sw.s0, sw.t0], [sw.s1, sw.t0]], U1, F1, false);
  // parapets round the void (1st floor walkable; upper floors visual) + the round white columns at the void corners
  for (const y of [F1, L.f2, L.f3]) parapetRun(k, C, oct5, y, true, y === F1);
  for (const p of oct5) column(k, p[0], p[1], F0, L.roofU, 0.34, true);
  // upper galleries (2nd and 3rd floor): ring minus void slabs, visual + ceilings (not reachable)
  for (const [top, und] of [[L.f2, L.u2], [L.f3, L.u3]] as V2[]) {
    for (let i = 0; i < 8; i++) {
      const p = [ring[i], ring[(i + 1) % 8], oct5[(i + 1) % 8], oct5[i]];
      C.addPolygon(F.poly(p), top - und, 'concrete', 'mrd:gallery', und);
      k.fflat('polished', p, top + 0.005, col('#d8d6cf'), 2);
      k.fflat('plaster', p, und, CEIL, 2, true);
    }
    edgeRun(oct5, und, top, true);
    // gallery ceiling lights
    for (let i = 0; i < 8; i++) { const m = mid(ring[i], oct5[(i + 1) % 8]); k.flight(m[0], und - 0.03, m[1], 0.6, 0.6); }
  }
  const view = new GeoBuffer();
  // what one sees up there: white walls with a door or a window in each bay and the ribbon under the ceiling
  for (const [y, u] of [[L.f2, L.u3], [L.f3, L.roofU]] as V2[]) for (let i = 0; i < 8; i++) {
    const sh = (p: [number, number]): [number, number] => [CS + (p[0] - CS) * 0.992, CT + (p[1] - CT) * 0.992], a = F.at(...sh(ring[i])), b = F.at(...sh(ring[(i + 1) % 8])), len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, cc = F.at(CS, CT);
    let nx = -uz, nz = ux; if ((cc[0] - a[0]) * nx + (cc[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const rot = Math.atan2(-uz, ux), bx = (key: DetailKey, c: number, w: number, y0: number, y1: number, o: number, d: number, k2: THREE.Color): void => k.box(key, a[0] + ux * c + nx * o, (y0 + y1) / 2, a[1] + uz * c + nz * o, w, y1 - y0, d, rot, k2, 0.5);
    bx('plaster', len / 2, len, y, u, 0, 0.05, WHITE); bx('polished', len / 2, len, y, y + 0.12, 0.04, 0.05, SKIRT);
    bx('metal', len / 2, len - 0.5, u - 0.95, u - 0.15, 0.035, 0.05, INK); for (let q = 0; q < 8; q++) bx('dark', 0.25 + (len - 0.5) * ((q + 0.5) / 8), (len - 0.5) / 8 - 0.06, u - 0.89, u - 0.21, 0.065, 0.02, col('#2c353c'));
    if (i >= 5) { // towards the theatre: tall windows, the garden's trees a green blur behind them (tour 5:00); chairs stacked behind the rail
      const w0 = 0.55, w1 = len - 0.55, y0 = y + 0.65, y1 = u - 0.18, n = 4, q = (c: number, o: number): V2 => [a[0] + ux * c + nx * o, a[1] + uz * c + nz * o], A0 = q(w0, 0.075), B0 = q(w1, 0.075), f = i * 0.21 + (y > L.f2 ? 0.45 : 0);
      const id = ([[A0, y0, 0, 0], [B0, y0, 1, 0], [B0, y1, 1, 1], [A0, y1, 0, 1]] as [V2, number, number, number][]).map(([p, yy, g, h]) => view.vert(p[0], yy, p[1], nx, 0, nz, f + g * 0.5, h)); view.quad(id[0], id[1], id[2], id[3]); view.quad(id[0], id[3], id[2], id[1]);
      for (let m = 0; m <= n; m++) bx('metal', w0 + ((w1 - w0) * m) / n, m % n ? 0.05 : 0.08, y0, y1, 0.09, 0.06, INK); for (const yy of [y0, y0 + 0.75, (y0 + 0.75 + y1) / 2, y1]) bx('metal', len / 2, w1 - w0, yy - 0.03, yy + 0.03, 0.09, 0.06, INK);
      for (let m = 0; m < 6; m++) { const c = len * 0.5 - 1.5 + m * 0.58, tall = (m * 5 + i) % 3 ? 0 : 0.28; bx('dark', c, 0.46, y + 0.4 + tall, y + 0.46 + tall, 1.75, 0.44, col('#17181a')); bx('dark', c, 0.44, y + 0.62 + tall, y + 0.98 + tall, 1.54, 0.05, col('#17181a')); for (const e of [-0.2, 0.2]) bx('metal', c + e, 0.03, y, y + 0.9 + tall, 1.55, 0.03, col('#3b4045')); }
    }
    else if ((i + (y > L.f2 ? 1 : 0)) % 2) { bx('metal', len * 0.35, 1.16, y, y + 2.5, 0.04, 0.06, INK); bx('wood', len * 0.35, 1.0, y, y + 2.2, 0.08, 0.03, col('#1c1d20')); bx('metal', len * 0.35 + 0.2, 0.08, y + 0.5, y + 1.8, 0.1, 0.02, col('#8d959b')); }
    else { bx('metal', len * 0.5, 2.7, y + 0.95, y + 2.35, 0.035, 0.05, INK); for (let q = 0; q < 4; q++) bx('dark', len * 0.5 - 0.98 + q * 0.655, 0.58, y + 1.0, y + 2.3, 0.065, 0.02, col('#2c353c')); }
  }
  {
    const mat = new THREE.MeshStandardMaterial({ map: treesBlur(), emissiveMap: treesBlur(), emissive: 0xffffff, color: 0x30343a, roughness: 0.25, metalness: 0, polygonOffset: true, polygonOffsetFactor: 0.5, polygonOffsetUnits: 3 }), m = new THREE.Mesh(view.toGeometry(), mat);
    m.name = 'mrd:glassView'; m.matrixAutoUpdate = false; m.updateMatrix(); k.extras.push(m); kit.updatables.push(() => { mat.emissiveIntensity = 0.02 + 0.6 * (1 - worldUniforms.uNight.value) ** 2; });
  }
  { // the navy lift shaft that climbs the void (tour 5:00, 2025 video 0:03): two fins, steel doors at the foot, the glass car stuck between the floors
    const [s0, s1, t0, t1] = [0.75, 1.72, 23.45, 25.35], top = L.roofU;
    for (const [a, b] of [[t0, t0 + 0.34], [t1 - 0.34, t1]] as V2[]) k.fbox('stone', s0, F0, a, s1, top, b, NAVY, 0.5);
    k.fbox('dark', s1 - 0.12, F0, t0 + 0.34, s1 - 0.04, top, t1 - 0.34, col('#14181c')); for (const y of [F1, L.f2, L.f3]) k.fbox('stone', s0 + 0.04, y - 0.45, t0 + 0.34, s1, y - 0.1, t1 - 0.34, NAVY, 0.5);
    k.fbox('metal', s0 + 0.1, F0, t0 + 0.34, s0 + 0.16, F0 + 2.25, t1 - 0.34, col('#8b9196')); k.fbox('dark', s0 + 0.09, F0, 24.39, s0 + 0.1, F0 + 2.25, 24.41, INK); k.fbox('stone', s0 + 0.04, F0 + 2.25, t0 + 0.34, s0 + 0.2, F0 + 2.75, t1 - 0.34, NAVY, 0.5);
    k.fbox('metal', s0 - 0.02, F0 + 1.05, t0 + 0.13, s0, F0 + 1.3, t0 + 0.22, col('#c3c8cb'));
    const cy = F1 + 1.3; k.fbox('metal', s0 + 0.12, cy, t0 + 0.38, s1 - 0.14, cy + 0.12, t1 - 0.38, col('#6c7278')); k.fbox('metal', s0 + 0.12, cy + 2.2, t0 + 0.38, s1 - 0.14, cy + 2.32, t1 - 0.38, col('#6c7278')); k.fbox('metal', s1 - 0.18, cy + 0.12, t0 + 0.38, s1 - 0.14, cy + 2.2, t1 - 0.38, col('#a9afb3'));
    for (const t of [t0 + 0.4, 24.4, t1 - 0.4]) k.fbox('metal', s0 + 0.12, cy + 0.12, t - 0.02, s0 + 0.16, cy + 2.2, t + 0.02, col('#a9afb3')); k.fbox('metal', s0 + 0.13, cy + 1.0, t0 + 0.4, s0 + 0.16, cy + 1.05, t1 - 0.4, col('#c3c8cb'));
    for (const t of [23.95, 24.85]) k.fbox('metal', s0 + 0.5, cy + 2.3, t - 0.02, s0 + 0.54, top, t + 0.02, INK);
    C.addPolygon(R(s0, t0, s1, t1), top - F0, 'metal', 'mrd:core', F0);
  }
  // black wall fans with green hubs on the columns, four over the hall and four over the gallery, all tilted at the tables
  for (let i = 0; i < 8; i++) {
    const p = oct5[i], y = i % 2 ? F0 + 3.0 : F1 + 2.35, w = F.at(p[0], p[1]), cc = F.at(CS, CT), dl = Math.hypot(cc[0] - w[0], cc[1] - w[1]), dx = (cc[0] - w[0]) / dl, dz = (cc[1] - w[1]) / dl, cs = Math.cos(0.35), sn = Math.sin(0.35), m = k.b('metal');
    const c: P3 = [w[0] + dx * 0.72, y, w[1] + dz * 0.72], n: P3 = [dx * cs, -sn, dz * cs], e1: P3 = [-dz, 0, dx], e2: P3 = [dx * sn, cs, dz * sn], at = (a: number, r: number, o: number): P3 => [0, 1, 2].map((q) => c[q] + (e1[q] * Math.cos(a) + e2[q] * Math.sin(a)) * r + n[q] * o) as P3;
    m.beam([w[0] + dx * 0.3, y + 0.12, w[1] + dz * 0.3], at(0, 0, -0.16), 0.05, 0.05, INK); m.beam(at(0, 0, -0.18), at(0, 0, 0.0), 0.16, 0.16, INK); m.beam(at(0, 0, 0.0), at(0, 0, 0.12), 0.1, 0.1, col('#1f8a4c'));
    for (let q = 0; q < 14; q++) { const a = (q / 14) * Math.PI * 2, b = ((q + 1) / 14) * Math.PI * 2; m.beam(at(a, 0.33, 0.02), at(b, 0.33, 0.02), 0.018, 0.018, INK); if (q % 2) m.beam(at(a, 0.2, 0.08), at(b + 0.45, 0.2, 0.08), 0.008, 0.008, INK); m.beam(at(a, 0.05, 0.11), at(a, 0.33, 0.02), 0.007, 0.007, INK); }
    for (let q = 0; q < 3; q++) { const a = (q / 3) * Math.PI * 2 + i; m.beam(at(a, 0.05, 0.02), at(a + 0.25, 0.28, 0.02), 0.015, 0.17, col('#4b5258')); }
  }
  // 1st-floor ceiling under the mrd_up_* soffits (atrium footprint minus the ring) and over the corridor landing
  {
    const g = L.ringR, hg = g * Math.tan(Math.PI / 8);
    for (const p of [
      rel([[-hs, -ht], [-hs, ht], [-hg, g], [-g, hg], [-g, -hg], [-hg, -g]]), rel([[hs, ht], [hs, -ht], [hg, -g], [g, -hg], [g, hg], [hg, g]]),
      rel([[-hs, -ht], [-hg, -g], [hg, -g], [hs, -ht]]), rel([[hs, ht], [hg, g], [-hg, g], [-hs, ht]]),
      [[-16, 15.3], [-16, 22], [-20.95, 22], [-20.176, 15.3]] as [number, number][],
    ]) k.fflat('plaster', p, U2 - 0.02, CEIL, 2, true);
  }
  // roof round the lantern (ring minus void) — underside seen from the atrium, top seen from the air
  for (let i = 0; i < 8; i++) {
    const p = [ring[i], ring[(i + 1) % 8], oct5[(i + 1) % 8], oct5[i]];
    C.addPolygon(F.poly(p), L.roof - L.roofU, 'concrete', 'mrd:roof', L.roofU);
    k.fflat('plaster', p, L.roofU, CEIL, 2, true);
    kit.buf('concrete', F.at(CS, CT)[0], F.at(CS, CT)[1]).flatPoly(F.poly(p), L.roof, col('#b9b3a8'), 3);
  }
  edgeRun(oct5, L.roofU, L.roof, true);
  lantern(kit);

  // ================================================================ stair up to the 1st floor (south wall, rising +t)
  {
    const n = 29, run = (sw.t1 - sw.t0) / n, rise = (F1 - F0) / n;
    for (let i = 0; i < n; i++) {
      const t0 = sw.t0 + i * run, y = F0 + (i + 1) * rise;
      k.fbox('polished', sw.s0, F0 - 0.01, t0, sw.s1, y, t0 + run + 0.005, col('#e4e2dc'), 0.5);
      k.fbox('polished', sw.s0, y - 0.004, t0 - 0.004, sw.s1, y + 0.004, t0 + 0.03, BAND); // dark nosing
      k.fbox('plaster', sw.s1, F0, t0, sw.s1 + 0.015, y - 0.03, t0 + run, WHITE, 0.5); // painted side towards the hall
    }
    C.addRamp(R(sw.s0, sw.t0, sw.s1, sw.t1), F.at((sw.s0 + sw.s1) / 2, sw.t0), F.at((sw.s0 + sw.s1) / 2, sw.t1), F0, F1, 'concrete', 'mrd:stair');
    // black steel railing on the open side of the flight (collision in short pieces following the slope)
    const rs = sw.s1 - 0.06;
    const railC = col('#1e2023');
    const mb = k.b('metal');
    const p0 = F.at(rs, sw.t0), p1 = F.at(rs, sw.t1);
    mb.beam([p0[0], F0 + 1.0, p0[1]], [p1[0], F1 + 1.0, p1[1]], 0.05, 0.05, railC);
    mb.beam([p0[0], F0 + 0.5, p0[1]], [p1[0], F1 + 0.5, p1[1]], 0.03, 0.03, railC);
    for (let i = 0; i <= 8; i++) { const t = sw.t0 + ((sw.t1 - sw.t0) * i) / 8, y = F0 + ((F1 - F0) * i) / 8; k.fbox('metal', rs - 0.025, y, t - 0.025, rs + 0.025, y + 1.0, t + 0.025, railC); }
    for (let i = 0; i < 8; i++) {
      const ta = sw.t0 + ((sw.t1 - sw.t0) * i) / 8, tb = sw.t0 + ((sw.t1 - sw.t0) * (i + 1)) / 8, ya = F0 + ((F1 - F0) * i) / 8;
      C.addPolygon(R(rs - 0.06, ta, rs + 0.06, tb), 1.0 + (F1 - F0) / 8, 'metal', 'mrd:rail', ya);
    }
    // stair side (plaster stringer face towards the hall) is the steps' own side; white wall behind is the atrium wall
    // 1st-floor railings round the stairwell
    parapetRun(k, C, [[sw.s1 + 0.1, sw.t1], [sw.s1 + 0.1, sw.t0 - 0.1], [sw.s0, sw.t0 - 0.1]], F1, false, true, true);
  }

  // ================================================================ 1st floor: classroom on the north side of the gallery
  {
    const s0 = 4.4, s1 = as1 - 0.2, t0 = 18.5, t1 = 31.0;
    fwall(k, 'plaster', s0, t0, s0 + 0.2, t1, F1, U2, CREAM, [[1.0, 4.2, F1 + 1.0, F1 + 2.4], [5.1, 7.3, F1, F1 + 2.4], [8.3, 11.5, F1 + 1.0, F1 + 2.4]]);
    fwall(k, 'plaster', s0 + 0.2, t0, s1, t0 + 0.2, F1, U2, CREAM);
    fwall(k, 'plaster', s0 + 0.2, t1 - 0.2, s1, t1, F1, U2, CREAM);
    // black-framed windows onto the gallery (see-through) and the door frame
    for (const [a, b] of [[t0 + 1.0, t0 + 4.2], [t0 + 8.3, t0 + 11.5]] as V2[]) {
      k.fpane(s0 + 0.1, a, s0 + 0.1, b, F1 + 1.0, F1 + 2.4);
      for (let t = a; t <= b + 0.01; t += (b - a) / 3) k.fbox('metal', s0 + 0.06, F1 + 1.0, t - 0.03, s0 + 0.14, F1 + 2.4, t + 0.03, BLACK);
      k.fbox('metal', s0 + 0.06, F1 + 1.66, a, s0 + 0.14, F1 + 1.72, b, BLACK);
    }
    k.fbox('wood', s0 - 0.02, F1 + 2.39, t0 + 5.1, s0 + 0.22, F1 + 2.55, t0 + 7.3, DOOR, 0.5); // just below the lintel soffit
    // green board + teacher's desk on the far wall, desk-bench rows facing it
    // (the wooden frame stood 2.5 cm in front of the board and hid most of it)
    const bs = (s0 + 0.2 + s1) / 2;
    { const p = F.at(bs, t1 - 0.245); signQuad(sb, SG.board, p[0], F1 + 1.6, p[1], 3.6, 1.2, -F.n[0], -F.n[1]); }
    k.fbox('wood', bs - 1.95, F1 + 0.9, t1 - 0.24, bs + 1.95, F1 + 2.3, t1 - 0.2, col('#5a4632'), 0.5);
    // teacher's desk against the board wall; desk rows packed from the entry end (no player-sized gaps behind them)
    k.fbox('wood', 6.4, F1, t1 - 0.95, 8.4, F1 + 0.78, t1 - 0.2, col('#6b4b33'), 0.5);
    C.addPolygon(R(6.4, t1 - 0.95, 8.4, t1 - 0.2), 0.8, 'wood', 'desk', F1);
    for (let t = t0 + 0.95; t < t1 - 3.2; t += 1.45) deskBench(k, C, 7.9, t, F1);
    for (const t of [21.5, 25.5, 29.0]) k.flight(6.9, U2 - 0.03, t, 1.2, 0.6);
    // pin boards on the long wall and at the back
    for (const [t, v] of [[21.4, 1], [26.6, 0]] as V2[]) { k.fbox('wood', s1 - 0.03, F1 + 1.05, t - 0.8, s1, F1 + 2.05, t + 0.8, col('#7b5a3a'), 0.5); const p = F.at(s1 - 0.037, t); signQuad(sb, SG.notes[v], p[0], F1 + 1.55, p[1], 1.46, 0.88, -F.u[0], -F.u[1]); }
    { const q = 7.4; k.fbox('wood', q - 0.72, F1 + 1.1, t0 + 0.2, q + 0.72, F1 + 2.06, t0 + 0.23, col('#7b5a3a'), 0.5); const p = F.at(q, t0 + 0.237); signQuad(sb, SG.notes[0], p[0], F1 + 1.58, p[1], 1.32, 0.86, F.n[0], F.n[1]); }
  }
  // 1st floor gallery details: benches along the walls, a water dispenser, ceiling lights over the walkways
  bench(k, C, -8.5, at1 - 0.65, F1, 0);
  bench(k, C, 0.5, at1 - 0.65, F1, 0);
  waterCooler(k, C, -11.2, 33.0, F1);
  for (const [s, t] of [[-11.8, 17.0], [-3.2, 16.2], [4.0, 16.2], [-3.2, 32.6], [-11.8, 32.6], [-11.8, 24.5]] as V2[]) k.flight(s, U2 - 0.03, t, 1.0, 0.5);
  // ground-floor ceiling lights under the 1st-floor slab
  for (const [s, t] of [[-12.5, 17.5], [-3.2, 16.8], [5.2, 20.5], [7.8, 26.5], [5.2, 31.5], [-3.2, 32.0], [-12.0, 32.0], [-11.2, 27.0]] as V2[]) k.flight(s, U1 - 0.03, t, 1.2, 0.6);

  // ================================================================ atrium furniture: black tables with red chairs, benches, bins
  for (const [s, t] of [[-5.6, 21.6], [-0.6, 21.6], [-5.6, 27.2], [-0.6, 27.2], [4.4, 29.5], [4.4, 21.5], [-9.4, 18.3], [2.6, 32.0], [-7.6, 31.9]] as V2[]) tableSet(k, C, s, t, F0);
  bench(k, C, -12.0, at0 + 0.65, F0, 1);
  bench(k, C, 4.0, at0 + 0.65, F0, 1);
  for (const [s, t] of [[-16.6, 15.95], [8.9, 32.9]] as V2[]) { const p = F.at(s, t); k.box('plaster', p[0], F0 + 0.35, p[1], 0.45, 0.7, 0.45, F.rot, col('#2d59a8'), 0.5); C.addCircle(p[0], p[1], 0.26, 0.7, 'metal', 'prop', F0); }

  // ================================================================ corridor to the Open Air Theatre plaza
  {
    const cz0 = 19.0, cz1 = 22.0, sa = -16, W0 = 3.725, fa: [number, number] = [-20.176, 15.3], /* W0 = where the corridor starts on this wall */ fb: [number, number] = [-20.95, 22.0];
    const fs = (t: number) => fa[0] + (fb[0] - fa[0]) * ((t - fa[1]) / (fb[1] - fa[1])); // façade s at t
    // side walls from the ground to the upper floors
    k.wall('plaster', sa, cz0, fs(cz0), cz0, 0, F1, 0.2, CREAM, [], 'mrd:wall', 1);
    k.wall('plaster', sa, cz1, fs(cz1), cz1, 0, U2, 0.2, CREAM, [], 'mrd:wall', -1);
    // level floor: the theatre plaza outside is at the ground-floor level
    const floor: [number, number][] = [[sa, cz0 + 0.2], [sa, cz1 - 0.2], [fs(cz1 - 0.2), cz1 - 0.2], [fs(cz0 + 0.2), cz0 + 0.2]];
    C.addPolygon(F.poly(floor), F0, 'concrete', 'mrd:floor');
    k.fflat('granite', floor, F0 + 0.006, col('#a9a69f'), 2);
    k.flight(-18.2, U1 - 0.03, 20.5, 1.4, 0.6);
    k.flight(-18.4, U2 - 0.03, 20.5, 1.2, 0.6);
    // the façade round the door + the 1st-floor window (outer face flush with the extruded wings either side)
    const doorA: [number, number, number, number] = [W0 + 0.42, W0 + 2.62, F0, F0 + 2.6], big: [number, number, number, number][] = [[0.4, 3.35, F0 + 0.65, F0 + 3.55], [0.4, 3.35, F1 + 0.65, F1 + 3.2], [W0 + 0.25, W0 + 2.75, F1 + 0.65, F1 + 3.2]];
    k.wall('plaster', fa[0], fa[1], fb[0], fb[1], 0, F1, 0.3, OUTER, [big[0], doorA], 'mrd:wall', 1);
    k.wall('plaster', fa[0], fa[1], fb[0], fb[1], F1, U2, 0.3, OUTER, big.slice(1), 'mrd:wall', 1);
    // door frame, glass leaves parked open, navy canopy on the outside, window frame + glass
    const along = (d: number, o: number): V2 => { const a = F.at(...fa), b = F.at(...fb), l = Math.hypot(b[0] - a[0], b[1] - a[1]); const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; return [a[0] + ux * d + uz * o, a[1] + uz * d - ux * o]; };
    const fr = Math.atan2(-(F.at(...fb)[1] - F.at(...fa)[1]), F.at(...fb)[0] - F.at(...fa)[0]);
    for (const d of [doorA[0], doorA[1]]) { const p = along(d, 0.05); k.box('metal', p[0], F0 + 1.32, p[1], 0.1, 2.64, 0.2, fr, col('#2b2f33')); }
    { const p = along((doorA[0] + doorA[1]) / 2, 0.05); k.box('metal', p[0], F0 + 2.64, p[1], 2.3, 0.12, 0.2, fr, col('#2b2f33')); }
    // the tall windows (tour 5:08–5:16): black steel, three lights wide, a low bottom row; shut, the panes hold
    for (const [u0, u1, y0, y1] of big) {
      const m = (d: number, y: number, w: number, h: number, t = 0.1) => { const p = along(d, -0.12); k.box('metal', p[0], y, p[1], w, h, t, fr, BLACK); }, n = 3, rows = [y0 + 0.72, y0 + 0.72 + (y1 - y0 - 0.72) / 2];
      for (const d of [u0 + 0.04, u1 - 0.04]) m(d, (y0 + y1) / 2, 0.08, y1 - y0, 0.14); for (const y of [y0 + 0.04, y1 - 0.04]) m((u0 + u1) / 2, y, u1 - u0, 0.08, 0.14);
      for (let q = 1; q < n; q++) m(u0 + ((u1 - u0) * q) / n, (y0 + y1) / 2, 0.055, y1 - y0); for (const y of rows) m((u0 + u1) / 2, y, u1 - u0, 0.055);
      k.glass.wallQuad(along(u0, -0.12), along(u1, -0.12), y0, y1);
      C.addPolygon([along(u0, -0.08), along(u1, -0.08), along(u1, -0.16), along(u0, -0.16)], y1 - y0, 'metal', 'glazing', y0);
      { const p = along((u0 + u1) / 2, -0.24); k.box('polished', p[0], y0 + 0.015, p[1], u1 - u0 + 0.1, 0.03, 0.2, fr, SKIRT); }
    }
    // the bay: side wall, floor, black diamonds in the marble, a pin board on legs and a plant by the window, a bench
    k.wall('plaster', sa, at0, fa[0], at0, F0, U2, 0.2, CREAM, [], 'mrd:wall', -1);
    C.addPolygon(F.poly([[sa, at0], [sa, cz0 + 0.01], [fs(cz0), cz0 + 0.01], fa]), F0, 'concrete', 'mrd:floor');
    const dia = (s: number, t: number, r: number, c: THREE.Color) => k.fflat('polished', [[s - r, t], [s, t - r], [s + r, t], [s, t + r]], yl + 0.006, c, 2);
    dia(-17.0, 17.25, 0.85, BLACK); dia(-18.7, 17.25, 0.85, BLACK); dia(-17.85, 16.2, 0.24, col('#3d4a44')); dia(-17.85, 18.3, 0.24, col('#3d4a44'));
    k.fbox('polished', -19.9, F0, at0 + 0.2, sa, F0 + 0.12, at0 + 0.24, SKIRT); k.fbox('polished', -20.1, F0, cz0 - 0.04, sa, F0 + 0.12, cz0, SKIRT);
    k.fbox('wood', -18.9, F0 + 0.75, cz0 - 0.2, -17.5, F0 + 1.95, cz0 - 0.15, col('#a8713c'), 0.5); for (const s of [-18.8, -17.6]) { k.fbox('wood', s - 0.03, F0, cz0 - 0.22, s + 0.03, F0 + 2.0, cz0 - 0.14, col('#6d4526')); k.fbox('wood', s - 0.03, F0, cz0 - 0.42, s + 0.03, F0 + 0.05, cz0 - 0.02, col('#6d4526')); }
    { const p = F.at(-18.2, cz0 - 0.205); signQuad(sb, SG.notes[0], p[0], F0 + 1.36, p[1], 1.2, 0.86, -F.n[0], -F.n[1]); }
    bench(k, C, -18.2, at0 + 0.55, F1, 1);
    k.flight(-18.0, U1 - 0.03, 17.1, 1.2, 0.6); k.flight(-18.0, U2 - 0.03, 17.1, 1.2, 0.6); column(k, sa + 0.1, cz0 + 0.1, F1, U2, 0.24, true);
  }

  // ================================================================ far stand-in: opaque glass for the glazing, the OAT-side
  // facade (its plaster wall round the door and window belongs to the interior LOD, so the far level redraws the whole
  // wall: plaster, the door and the window, side by side on the outer face)
  const far = new THREE.Group();
  {
    const g = new GeoBuffer({ color: true }), pl = new GeoBuffer({ color: true });
    g.wallQuad(F.at(MRD_FRONT.portal, -0.12), F.at(-MRD_FRONT.portal, -0.12), F0, U1, col('#2a343d'), 1, true);
    const a = F.at(-20.176, 15.3), b = F.at(-20.95, 22.0), len = Math.hypot(b[0] - a[0], b[1] - a[1]), W0 = 3.725;
    const at = (d: number): V2 => [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len];
    const plaster = OUTER, door = col('#1c2024'), glass = col('#2a343d');
    const rect = (buf: GeoBuffer, x0: number, x1: number, y0: number, y1: number, c: THREE.Color) => buf.wallQuad(at(x0), at(x1), y0, y1, c, 1, true);
    // as the near wall: per storey the openings, plaster round them
    const holes = (y0: number, y1: number, ops: [number, number, number, number, THREE.Color][]) => {
      let d = 0; for (const [u0, u1, o0, o1, c] of ops) { rect(pl, d, u0, y0, y1, plaster); if (o0 > y0) rect(pl, u0, u1, y0, o0, plaster); rect(pl, u0, u1, o1, y1, plaster); rect(g, u0, u1, o0, o1, c); d = u1; } rect(pl, d, len, y0, y1, plaster);
    };
    holes(0, F1, [[0.4, 3.35, F0 + 0.65, F0 + 3.55, glass], [W0 + 0.42, W0 + 2.62, F0, F0 + 2.6, door]]);
    holes(F1, U2, [[0.4, 3.35, F1 + 0.65, F1 + 3.2, glass], [W0 + 0.25, W0 + 2.75, F1 + 0.65, F1 + 3.2, glass]]);
    for (const [buf, key, name] of [[g, 'glass', 'mrd:farFront'], [pl, 'plaster', 'mrd:farWall']] as const) {
      const m = new THREE.Mesh(buf.toGeometry(), kit.material(key));
      m.name = name; m.matrixAutoUpdate = false; m.updateMatrix();
      far.add(m);
    }
  }
  {
    const m = new THREE.Mesh(sb.toGeometry(), new THREE.MeshStandardMaterial({ map: SG.tex, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = 'mrd:signs'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
    k.extras.push(m);
  }
  k.build('interior:mrd', F.at(CS, 12), CULL, far);
  buildMrdAuditorium(kit);
}

/** The east portal (tour March 2026, 3:10): frameless panes between thin dark mullions, with two open doorways. */
export function mrdGlazing(kit: WorldKit): { doors: V2[] } {
  const { f0: F0, u1: U1 } = L;
  const tg = -0.12, PW = MRD_FRONT.portal - 0.3; // glass plane just outside the façade line; half width inside the frame
  const doors: V2[] = [[-1.2, 1.2], [3.7, 6.1]];
  const frame = col('#1e2226');
  const runs: V2[] = [];
  let a = -PW;
  for (const [d0, d1] of doors) { runs.push([a, d0]); a = d1; }
  runs.push([a, PW]);
  const mb = kit.buf('metal', F.origin[0], F.origin[1]);
  for (const [r0, r1] of runs) {
    const n = Math.max(1, Math.round((r1 - r0) / 1.35));
    for (let i = 0; i <= n; i++) { const s = r0 + ((r1 - r0) * i) / n, p = F.at(s, tg); mb.box(p[0], (F0 + U1) / 2, p[1], 0.045, U1 - F0, 0.09, F.rot, frame); }
    for (const y of [F0 + 0.05]) { const p = F.at((r0 + r1) / 2, tg); mb.box(p[0], y, p[1], r1 - r0, 0.1, 0.1, F.rot, frame); }
    kit.collision.addPolygon(R(r0, tg - 0.08, r1, tg + 0.08), U1 - F0, 'metal', 'glazing', F0);
  }
  for (const [d0, d1] of doors) {
    // door frames + transom panes above the open leaves; the leaves swing in against the reveals
    for (const s of [d0, d1]) { const p = F.at(s, tg); mb.box(p[0], (F0 + U1) / 2, p[1], 0.1, U1 - F0, 0.16, F.rot, frame); }
    const p = F.at((d0 + d1) / 2, tg); mb.box(p[0], F0 + 2.55, p[1], d1 - d0, 0.1, 0.16, F.rot, frame);
    // the glass leaves parked open against the reveals: a slim frame here, the pane in mrdGlazingPanes (the leaf was
    // one opaque near-black slab)
    for (const [s, dir] of [[d0, 1], [d1, -1]] as V2[]) {
      const sl = s + dir * 0.05;
      for (const t of [0.03, 1.07]) { const q = F.at(sl, t); mb.box(q[0], F0 + 1.2, q[1], 0.06, 2.3, 0.06, F.rot, frame); }
      for (const y of [F0 + 0.09, F0 + 2.31]) { const q = F.at(sl, 0.55); mb.box(q[0], y, q[1], 0.06, 0.08, 1.1, F.rot, frame); }
    }
  }
  return { doors };
}

/** See-through panes of the east glazing (inside the interior LOD, so they vanish with it; the far front replaces them). */
export function mrdGlazingPanes(k: InteriorKit, doors: V2[]): void {
  const { f0: F0, u1: U1 } = L;
  const tg = -0.12;
  let a = -MRD_FRONT.portal + 0.3;
  const runs: V2[] = [];
  for (const [d0, d1] of doors) { runs.push([a, d0]); a = d1; }
  runs.push([a, MRD_FRONT.portal - 0.3]);
  for (const [r0, r1] of runs) k.fpane(r0, tg, r1, tg, F0, U1);
  for (const [d0, d1] of doors) {
    k.fpane(d0, tg, d1, tg, F0 + 2.6, U1);
    for (const [s, dir] of [[d0, 1], [d1, -1]] as V2[]) k.fpane(s + dir * 0.05, 0.06, s + dir * 0.05, 1.04, F0 + 0.13, F0 + 2.27); // open leaves
  }
}

// ------------------------------------------------------------------------------------------------ pieces
function xyz(s: number, y: number, t: number): [number, number, number] { const p = F.at(s, t); return [p[0], y, p[1]]; }
function mid(a: [number, number], b: [number, number]): [number, number] { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }

/** Round column (cream plaster) with a dark skirting ring; collision cylinder. */
function column(k: InteriorKit, s: number, t: number, y0: number, y1: number, r: number, white = false): void {
  const p = F.at(s, t);
  k.b('plaster').cylinder(p[0], y0, p[1], r, y1 - y0, 14, white ? WHITE : COLUMN, false);
  k.b('polished').cylinder(p[0], y0, p[1], r + 0.02, 0.12, 14, SKIRT, false);
  k.kit.collision.addCircle(p[0], p[1], r, y1 - y0, 'concrete', 'column', y0);
}

/**
 * White parapet + black steel handrail along a polyline (frame coordinates) at floor y. `outward`: the parapet sits on
 * the side away from the atrium centre (void edges). Collision only when `solid`.
 */
function parapetRun(k: InteriorKit, C: WorldKit['collision'], pts: [number, number][], y: number, closed: boolean, solid: boolean, railOnly = false): void {
  const n = pts.length - (closed ? 0 : 1);
  const cen = F.at(CS, CT);
  for (let i = 0; i < n; i++) {
    const a = F.at(...pts[i]), b = F.at(...pts[(i + 1) % pts.length]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.05) continue;
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    let nx = -dz, nz = dx;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (closed && (mx - cen[0]) * nx + (mz - cen[1]) * nz < 0) { nx = -nx; nz = -nz; }
    const o = 0.1;
    const rot = Math.atan2(-dz, dx);
    if (!railOnly) k.box('plaster', mx + nx * o, y + 0.45, mz + nz * o, len + 0.2, 0.9, 0.2, rot, WHITE, 0.5);
    else for (let d = 0; d <= len + 0.01; d += Math.max(0.1, len / Math.max(1, Math.round(len / 0.12)))) k.box('metal', a[0] + dx * d, y + 0.5, a[1] + dz * d, 0.02, 1.0, 0.02, 0, col('#1e2023'));
    k.box('metal', mx + nx * o, y + (railOnly ? 1.02 : 1.0), mz + nz * o, len + 0.2, 0.06, 0.08, rot, col('#1e2023'));
    if (!railOnly) for (let d = 0; d <= len; d += 1.2) k.box('metal', a[0] + dx * d + nx * o, y + 0.95, a[1] + dz * d + nz * o, 0.04, 0.12, 0.04, 0, col('#1e2023'));
    if (solid) C.addPolygon([[a[0], a[1]], [b[0], b[1]], [b[0] + nx * 0.2, b[1] + nz * 0.2], [a[0] + nx * 0.2, a[1] + nz * 0.2]], 1.1, 'concrete', 'parapet', y);
  }
}

/** White marble slabs, 1.22 × 0.76 m, every one its own cut of the shared sheet (2025 video 0:14–0:34). Rectangles as s0, t0, s1, t1. */
function marbleFloor(k: InteriorKit, rects: [number, number, number, number][], y: number): void {
  const g = new GeoBuffer({ color: true }), r = mulberry(4242);
  for (const [s0, t0, s1, t1] of rects) {
    const n = Math.round((s1 - s0) / 1.22), m = Math.round((t1 - t0) / 0.76), ds = (s1 - s0) / n, dt = (t1 - t0) / m;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const u0 = r() * (1 - ds / 2.4), v0 = 0.505 + r() * (0.49 - dt / 2.4), fu = r() < 0.5 ? 1 : 0, fv = r() < 0.5 ? 1 : 0, c = new THREE.Color().setScalar(0.72 + r() * 0.07);
      const id = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const p = F.at(s0 + (i + a) * ds, t0 + (j + b) * dt); return g.vert(p[0], y, p[1], 0, 1, 0, u0 + ((a ^ fu) * ds) / 2.4, v0 + ((b ^ fv) * dt) / 2.4, c); });
      const A0 = F.at(s0, t0), B0 = F.at(s1, t0), D0 = F.at(s0, t1), up = (B0[0] - A0[0]) * (D0[1] - A0[1]) - (B0[1] - A0[1]) * (D0[0] - A0[0]) < 0;
      if (up) g.quad(id[0], id[1], id[2], id[3]); else g.quad(id[0], id[3], id[2], id[1]);
    }
  }
  const m = new THREE.Mesh(g.toGeometry(), new THREE.MeshStandardMaterial({ map: marbleSheet(), vertexColors: true, roughness: 0.24, metalness: 0, envMapIntensity: 0.8 }));
  m.name = 'mrd:marble'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); k.extras.push(m);
}

/** Black canteen table with six attached red plastic seats (tour 2026 frame 0449), long side along s. */
function tableSet(k: InteriorKit, C: WorldKit['collision'], s: number, t: number, y: number): void {
  const red = col('#c81f2a'), frame = col('#2a2c2f');
  k.fbox('polished', s - 0.95, y + 0.72, t - 0.42, s + 0.95, y + 0.76, t + 0.42, col('#141516'), 0.5);
  // steel tube frame: a spine under the top, two posts on feet, an arm to every seat
  k.fbox('metal', s - 0.86, y + 0.34, t - 0.03, s + 0.86, y + 0.4, t + 0.03, frame);
  for (const ds of [-0.66, 0.66]) { k.fbox('metal', s + ds - 0.035, y + 0.04, t - 0.035, s + ds + 0.035, y + 0.72, t + 0.035, frame); k.fbox('metal', s + ds - 0.03, y, t - 0.62, s + ds + 0.03, y + 0.045, t + 0.62, frame); k.fbox('metal', s + ds - 0.03, y + 0.68, t - 0.36, s + ds + 0.03, y + 0.72, t + 0.36, frame); }
  for (const side of [-1, 1]) for (const ds of [-0.62, 0, 0.62]) {
    const bx = (w: number, o0: number, o1: number, y0: number, y1: number, c: THREE.Color, key: DetailKey = 'plaster', at = 0): void => k.fbox(key, s + ds + at - w / 2, y + y0, t + side * Math.min(o0, o1), s + ds + at + w / 2, y + y1, t + side * Math.max(o0, o1), c, 0.5);
    bx(0.045, 0.02, 0.8, 0.35, 0.39, frame, 'metal'); bx(0.05, 0.74, 0.8, 0.36, 0.412, frame, 'metal');
    // moulded shell: a dished seat with raised sides that turns up into a rounded back (offset from the table, height, width per row)
    const rows = [[0.585, 0.42, 0.34], [0.62, 0.435, 0.41], [0.88, 0.418, 0.43], [0.94, 0.45, 0.44], [0.965, 0.58, 0.44], [0.985, 0.7, 0.41], [0.995, 0.775, 0.32], [1.0, 0.805, 0.18]];
    const V = (q: number, e: number): P3 => { const [o, h, w] = rows[q], rim = Math.abs(e) > 0.9 ? 1 : 0, up = q > 3 ? 0 : 0.028 * rim, fw = q > 3 ? 0.035 * rim : 0, p = F.at(s + ds + (e * w) / 2, t + side * (o - fw)); return [p[0], y + h + up, p[1]]; };
    for (let q = 0; q + 1 < rows.length; q++) for (const [e0, e1] of [[-1, -0.7], [-0.7, 0.7], [0.7, 1]] as V2[]) {
      const P = [V(q, e0), V(q, e1), V(q + 1, e1), V(q + 1, e0)], n = new THREE.Vector3(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]).cross(new THREE.Vector3(P[3][0] - P[0][0], P[3][1] - P[0][1], P[3][2] - P[0][2])).normalize();
      quad3(k.b('metal'), P, [n.x, n.y, n.z], red); quad3(k.b('metal'), P, [-n.x, -n.y, -n.z], red);
    }
  }
  C.addPolygon(R(s - 1.0, t - 1.0, s + 1.0, t + 1.0), 0.8, 'metal', 'prop', y);
}

/** Black steel three-seat waiting bench against a wall (seats along s). */
function bench(k: InteriorKit, C: WorldKit['collision'], s: number, t: number, y: number, flip: number): void {
  const c = col('#1e2124'), bk = flip ? -1 : 1; // backrest on the +t side (wall behind at +t), or −t when flipped
  k.fbox('metal', s - 0.95, y + 0.42, t - 0.25, s + 0.95, y + 0.47, t + 0.25, c);
  k.fbox('metal', s - 0.95, y + 0.47, t + bk * 0.22, s + 0.95, y + 0.85, t + bk * 0.27, c);
  for (const ds of [-0.85, 0.85]) k.fbox('metal', s + ds - 0.03, y, t - 0.22, s + ds + 0.03, y + 0.42, t + 0.22, c);
  C.addPolygon(R(s - 1.0, t - 0.3, s + 1.0, t + 0.3), 0.8, 'metal', 'prop', y);
}

/** Office desk + chair (grey laminate). */
function desk(k: InteriorKit, C: WorldKit['collision'], s: number, t: number, y: number): void {
  k.fbox('wood', s - 0.8, y + 0.72, t - 0.4, s + 0.8, y + 0.76, t + 0.4, col('#8a7a66'), 0.5);
  k.fbox('wood', s - 0.78, y, t + 0.3, s + 0.78, y + 0.72, t + 0.36, col('#6f6252'), 0.5);
  for (const ds of [-0.74, 0.74]) k.fbox('wood', s + ds - 0.03, y, t - 0.38, s + ds + 0.03, y + 0.72, t + 0.38, col('#6f6252'), 0.5);
  k.fbox('dark', s - 0.25, y + 0.9, t + 0.2, s + 0.25, y + 1.25, t + 0.24, col('#15171a')); // monitor
  { const p = F.at(s, t - 0.75), q = F.at(s, t); chairAt('chair', p[0], y, p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), 0.6); }
  C.addPolygon(R(s - 0.82, t - 0.42, s + 0.82, t + 0.42), 0.8, 'wood', 'desk', y);
}

/** Classroom desk-bench unit (timber top on a steel frame), seats three, faces +t. */
function deskBench(k: InteriorKit, C: WorldKit['collision'], s: number, t: number, y: number): void {
  const w = col('#9a6f45'), m = col('#3a3d41');
  k.fbox('wood', s - 0.9, y + 0.74, t + 0.05, s + 0.9, y + 0.78, t + 0.5, w, 0.5);
  k.fbox('wood', s - 0.9, y + 0.42, t - 0.45, s + 0.9, y + 0.46, t - 0.15, w, 0.5);
  k.fbox('wood', s - 0.9, y + 0.46, t + 0.46, s + 0.9, y + 0.74, t + 0.5, w, 0.5);
  for (const ds of [-0.85, 0.85]) k.fbox('metal', s + ds - 0.025, y, t - 0.45, s + ds + 0.025, y + 0.74, t + 0.5, m);
  C.addPolygon(R(s - 0.92, t - 0.5, s + 0.92, t + 0.55), 0.8, 'wood', 'prop', y);
}

function waterCooler(k: InteriorKit, C: WorldKit['collision'], s: number, t: number, y: number): void {
  k.fbox('plaster', s - 0.2, y, t - 0.2, s + 0.2, y + 1.0, t + 0.2, col('#e8e8e4'), 0.5);
  const p = F.at(s, t);
  k.b('glass').cylinder(p[0], y + 1.0, p[1], 0.16, 0.42, 10, col('#6fa0c8'));
  C.addCircle(p[0], p[1], 0.28, 1.4, 'metal', 'prop', y);
}

let blur: THREE.CanvasTexture | null = null;
/** What the upper galleries' windows look out on, seen from far below: sky over blurred tree tops. */
function treesBlur(): THREE.CanvasTexture {
  if (blur) return blur;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d')!, r = mulberry(77), sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#dfe7ec'); sky.addColorStop(0.6, '#d3ddd6'); sky.addColorStop(1, '#8fa27c'); g.fillStyle = sky; g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 260; i++) {
    const x = r() * 256, y = 128 - r() ** 1.5 * 96, rad = 5 + r() * 13, h = 78 + r() * 36, l = 24 + (1 - y / 128) * 26 + r() * 16; // lighter where the sky shines through the crowns
    for (const dx of [-256, 0, 256]) { const c = g.createRadialGradient(x + dx, y, 0, x + dx, y, rad); c.addColorStop(0, `hsla(${h},34%,${l}%,0.55)`); c.addColorStop(1, `hsla(${h},34%,${l}%,0)`); g.fillStyle = c; g.fillRect(x + dx - rad, y - rad, rad * 2, rad * 2); }
  }
  blur = new THREE.CanvasTexture(cv); blur.colorSpace = THREE.SRGBColorSpace; blur.wrapS = THREE.RepeatWrapping; return blur;
}

/** Octagonal skylight lantern on the atrium roof: glazed drum on a white frame + frosted pyramid glazing. */
function lantern(kit: WorldKit): void {
  const d = MRD_DRUM, oct = mrdOctagon(d.radius);
  const y0 = d.base, y1 = d.base + d.height, apex = y1 + 1.6;
  const c = F.at(CS, CT);
  const white = col('#eeeeea');
  const g = kit.buf('glass', c[0], c[1]);
  const fb = kit.buf('paint', c[0], c[1]);
  const pts = oct.map((p) => F.at(...p));
  for (let i = 0; i < 8; i++) {
    const a = pts[i], b = pts[(i + 1) % 8];
    g.wallQuad(b, a, y0 + 0.25, y1 - 0.12, col('#cfdce3'), 1, true);
    fb.beam([a[0], y0, a[1]], [a[0], y1, a[1]], 0.14, 0.14, white);
    fb.beam([a[0], y1, a[1]], [b[0], y1, b[1]], 0.16, 0.16, white);
    fb.beam([a[0], y0 + 0.12, a[1]], [b[0], y0 + 0.12, b[1]], 0.25, 0.25, white);
    fb.beam([a[0], y1, a[1]], [c[0], apex, c[1]], 0.1, 0.1, white);
  }
  // frosted pyramid panes (double-sided so they read from the atrium below)
  const pg = new GeoBuffer();
  for (let i = 0; i < 8; i++) {
    const a = pts[i], b = pts[(i + 1) % 8];
    const e1 = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]), e2 = new THREE.Vector3(c[0] - a[0], apex - y1, c[1] - a[1]);
    const n = new THREE.Vector3().crossVectors(e2, e1).normalize();
    if (n.y < 0) n.negate();
    const i0 = pg.vert(a[0], y1, a[1], n.x, n.y, n.z, 0, 0), i1 = pg.vert(b[0], y1, b[1], n.x, n.y, n.z, 1, 0), i2 = pg.vert(c[0], apex, c[1], n.x, n.y, n.z, 0.5, 1);
    pg.tri(i0, i1, i2); pg.tri(i0, i2, i1);
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2f4f5, emissive: new THREE.Color(0.55, 0.57, 0.58), roughness: 0.35, metalness: 0.0, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false });
  const m = new THREE.Mesh(pg.toGeometry(), mat);
  kit.updatables.push(() => { mat.emissiveIntensity = 0.03 + 0.97 * (1 - worldUniforms.uNight.value) ** 2; }); // it only passes on the daylight
  m.name = 'mrd:skylight'; m.renderOrder = 2; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix();
  kit.group.add(m);
  kit.collision.addPolygon(pts, apex - y0, 'concrete', 'mrd:lantern', y0);
}

// ================================================================================================ auditorium / indoor court
/**
 * The MRD auditorium (2021 tour cWKYL-ruQ_E 1:40–2:10 "The Auditorium – a complete inside view"; Wikimedia "PESIT
 * Auditorium" 2013): a multi-purpose hall with a raked bank of yellow seats at the entrance end, a red court floor with
 * basketball backboards on the side walls, a stage with yellow panels and a screen at the far end, magenta walls,
 * steel trusses with hanging banners. Entered from the atrium through the passage behind the "Auditorium" doors; the
 * seat tiers step down from the atrium level (MRD_LV.f0) to the hall floor at the ground. The 'mrd' building is a
 * walls-only shell; the hall walls, ceiling, roof collision and floor are built here (own distance-culled LOD).
 */
const AUD = { tier0: 38.7, tierD: 1.0, tiers: 6, rise: 0.3, stageT: 59, stageH: 1.0, ceil: 11.6, truss: 9.2, roofTop: MRD_TOP.aud, wall: 0.3, opening: [-18.6, 4.5] as V2, steps: [[-18.3, -14.4], [0.9, 4.2]] as V2[] };

/** World → MRD frame. */
function toLocal(p: V2): [number, number] {
  const rx = p[0] - F.origin[0], rz = p[1] - F.origin[1];
  return [rx * F.u[0] + rz * F.u[1], rx * F.n[0] + rz * F.n[1]];
}
/** Clip a plan polygon (frame coordinates) to the band t0 ≤ t ≤ t1 (Sutherland–Hodgman against two half-planes). */
function clipBand(poly: [number, number][], t0: number, t1: number): [number, number][] {
  const half = (pts: [number, number][], keep: (p: [number, number]) => number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const da = keep(a), db = keep(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const f = da / (da - db); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    }
    return out;
  };
  return half(half(poly, (p) => p[1] - t0), (p) => t1 - p[1]);
}
/** s range of a polygon (frame coordinates) at t (from a thin band). */
function spanAt(poly: [number, number][], t: number): [number, number] {
  const row = clipBand(poly, t - 0.01, t + 0.01);
  if (row.length < 2) return [0, 0];
  return [Math.min(...row.map((p) => p[0])), Math.max(...row.map((p) => p[0]))];
}
/** Inset a simple polygon (frame coordinates, any winding) by d. */
function inset(poly: [number, number][], d: number): [number, number][] {
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1; // CCW (s right, t up): the inward normal of a→b is the left normal
  const n = poly.length;
  const lines = poly.map((a, i) => {
    const b = poly[(i + 1) % n], dx = b[0] - a[0], dt = b[1] - a[1], l = Math.hypot(dx, dt) || 1;
    const nx = (-dt / l) * sgn, nt = (dx / l) * sgn;
    return { p: [a[0] + nx * d, a[1] + nt * d] as [number, number], d: [dx / l, dt / l] as [number, number] };
  });
  return poly.map((_, i) => {
    const L1 = lines[(i + n - 1) % n], L2 = lines[i];
    const den = L1.d[0] * L2.d[1] - L1.d[1] * L2.d[0];
    if (Math.abs(den) < 1e-6) return L2.p;
    const tt = ((L2.p[0] - L1.p[0]) * L2.d[1] - (L2.p[1] - L1.p[1]) * L2.d[0]) / den;
    return [L1.p[0] + L1.d[0] * tt, L1.p[1] + L1.d[1] * tt] as [number, number];
  });
}

/**
 * The hall. Colours and fittings from the only footage of its inside (August 2021, cWKYL-ruQ_E 2:05–2:22; nothing newer
 * was found in December 2026): red carpet, grey panels with dark pilasters under a white ledge, white walls above, the
 * magenta entrance end with the control room's window, blue-grey tiers with yellow shell chairs and black rails, a magenta
 * proscenium with the big white duct across it, orange stage walls round the screen, broad dark steps at the stage's end,
 * basketball boards folded on wall arms. The fire exit in the north-east wall is assumed (no source shows that wall).
 */
export function buildMrdAuditorium(kit: WorldKit): void {
  const bd = BUILDINGS.find((b) => b.id === 'mrd');
  if (!bd) return;
  const k = new InteriorKit(kit, F);
  k.castKeys = new Set(['plaster']);
  const C = kit.collision, F0 = L.f0, outline = bd.poly.map((p) => toLocal(p)), hall = inset(outline, AUD.wall);
  // the hall's walls are drawn from 3 cm inside the outline: their outer faces were coplanar with the shell's facade and
  // z-fought through it (magenta / yellow patches on the outside)
  const skin = inset(outline, 0.03), trim = inset(outline, 0.05), worldOut = bd.poly, n = outline.length;
  const MAG = col('#8f3a68'), CARPET = col('#8a3338'), STAGE = col('#5b4132'), ORANGE = col('#dc9128'), WHITE = col('#e9e6de'), PANEL = col('#7d827b');
  const PIL = col('#34373a'), BLACK = col('#1b1c1e'), SEATY = col('#e8b923'), STEEL = col('#3a3d42'), DOORC = col('#2a2b2d');

  // ---------------------------------------------------------------- floor, walls, ceiling, roof collision
  C.addPolygon(worldOut, 0.05, 'concrete', 'mrd:floor'); // also keeps the tree / prop scatter out of the hall
  k.fflat('plaster', hall, 0.06, CARPET, 1.2);
  const lerp = (a: [number, number], b: [number, number], f: number): [number, number] => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = outline[i], b = outline[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]), openings: [number, number, number, number][] = [];
    const entrance = i === 6, stage = (a[1] + b[1]) / 2 > 60, exit = i === MRD_EXIT.wall;
    if (entrance) { const along = (s: number) => ((a[0] - s) / (a[0] - b[0])) * len; openings.push([along(-4.2), along(-6.6), F0, F0 + 2.6]); }
    if (exit) openings.push([len / 2 - MRD_EXIT.half, len / 2 + MRD_EXIT.half, 0, MRD_EXIT.h]);
    const side = sideInward(outline, a, b), a2 = skin[i], b2 = skin[j], a3 = trim[i], b3 = trim[j];
    k.wall('plaster', a2[0], a2[1], b2[0], b2[1], 0, AUD.ceil, AUD.wall - 0.03, entrance ? MAG : stage ? ORANGE : WHITE, openings, null, side);
    wallCollision(C, a, b, 0, AUD.roofTop, AUD.wall, side, openings);
    k.wall('plaster', a3[0], a3[1], b3[0], b3[1], 0, 0.14, AUD.wall - 0.02, entrance || stage ? PIL : col('#2c3a6a'), openings, null, side);
    if (entrance) { // the control room's window beside the doors
      const p = lerp(a3, b3, 0.1), q = lerp(a3, b3, 0.27), p1 = lerp(a3, b3, 0.108), q1 = lerp(a3, b3, 0.262);
      k.wall('wood', p[0], p[1], q[0], q[1], F0 + 3.1, F0 + 4.7, AUD.wall + 0.02, col('#8a6a48'), [], null, side);
      k.wall('dark', p1[0], p1[1], q1[0], q1[1], F0 + 3.2, F0 + 4.6, AUD.wall + 0.035, col('#26303a'), [], null, side);
    } else if (stage) { // a band of grilles along the stage walls
      k.wall('dark', a3[0], a3[1], b3[0], b3[1], 5.0, 5.35, AUD.wall - 0.02, col('#6f6a5c'), [], null, side);
    } else { // grey panels between dark pilasters under a white ledge
      k.wall('plaster', a3[0], a3[1], b3[0], b3[1], 0.14, 3.5, AUD.wall - 0.02, PANEL, openings, null, side);
      k.wall('plaster', a3[0], a3[1], b3[0], b3[1], 3.5, 3.95, AUD.wall + 0.22, WHITE, [], null, side);
      k.wall('dark', a3[0], a3[1], b3[0], b3[1], 4.02, 4.24, AUD.wall - 0.02, col('#8f8f88'), [], null, side);
      const m = Math.max(1, Math.round(len / 3.6));
      for (let q = 0; q <= m; q++) { const f0 = Math.min(1 - 0.36 / len, Math.max(0, q / m - 0.18 / len)), p = lerp(a3, b3, f0), r = lerp(a3, b3, f0 + 0.36 / len); k.wall('plaster', p[0], p[1], r[0], r[1], 0.14, 3.5, AUD.wall + 0.1, PIL, [], null, side); }
    }
    if (i === 9 || i === 2) for (const f of i === 9 ? [0.2, 0.36] : [0.62]) { // windows with drawn curtains near the stage
      const p = lerp(a3, b3, f), q = lerp(a3, b3, f + (i === 9 ? 0.11 : 0.3));
      k.wall('plaster', p[0], p[1], q[0], q[1], 5.2, 7.4, AUD.wall - 0.01, col('#fbf6e4').multiplyScalar(1.25), [], null, side);
    }
    if (exit) { // lintel sign
      const p = lerp(a3, b3, 0.5 - 0.35 / len), q = lerp(a3, b3, 0.5 + 0.35 / len);
      k.wall('plaster', p[0], p[1], q[0], q[1], MRD_EXIT.h + 0.15, MRD_EXIT.h + 0.4, AUD.wall + 0.02, col('#1f8f4e').multiplyScalar(1.4), [], null, side);
    }
  }
  { // the side walls turn orange behind the proscenium
    const a = trim[9], b = trim[10], f = (AUD.stageT - a[1]) / (b[1] - a[1]), p = lerp(a, b, f);
    k.wall('plaster', p[0], p[1], b[0], b[1], AUD.stageH, 7, AUD.wall + 0.3, ORANGE, [], null, sideInward(outline, outline[9], outline[10]));
  }
  k.fflat('plaster', hall, AUD.ceil, col('#3b3d42'), 3, true);
  C.addPolygon(worldOut, AUD.roofTop - AUD.ceil, 'concrete', 'mrd:roof', AUD.ceil);

  // ---------------------------------------------------------------- steel trusses across the hall with high-bay lights
  const mb = k.b('metal'), P = (s: number, y: number, t: number): [number, number, number] => { const q = F.at(s, t); return [q[0], y, q[1]]; };
  const top = AUD.truss + 1.0, bot = AUD.truss;
  for (const t of [44.2, 48.6, 53, 57]) {
    const [r0, r1] = spanAt(hall, t), s0 = r0 + 0.1, s1 = r1 - 0.1;
    mb.beam(P(s0, top, t), P(s1, top, t), 0.16, 0.16, STEEL);
    mb.beam(P(s0, bot, t), P(s1, bot, t), 0.16, 0.16, STEEL);
    const m = Math.max(2, Math.round((s1 - s0) / 1.7));
    for (let j = 0; j < m; j++) {
      const sa = s0 + ((s1 - s0) * j) / m, sb = s0 + ((s1 - s0) * (j + 1)) / m;
      mb.beam(P(sa, j % 2 ? top : bot, t), P(sb, j % 2 ? bot : top, t), 0.07, 0.07, STEEL);
    }
    for (let s = s0 + 2.2; s < s1 - 1; s += 4.6) k.flight(s, bot - 0.12, t, 0.9, 0.5);
  }

  // ---------------------------------------------------------------- raked seat tiers from the atrium level down to the floor
  // The top landing runs 1.7 m in from tier0 (just inside the passage doorway, whose reveal reaches t 38.7…39.2) and
  // back to the hall's south corner (t ≈ 37), so the corner behind the landing is filled, not a pit. With tier0 at 36.9
  // the door opened straight onto the second tier and the rows ran into the passage wall.
  const tierT = (kk: number): [number, number] => [kk === 0 ? -1e3 : AUD.tier0 + 1.7 + (kk - 1) * AUD.tierD, AUD.tier0 + 1.7 + kk * AUD.tierD];
  for (let kk = 0; kk < AUD.tiers; kk++) {
    const [t0, t1] = tierT(kk), ty = F0 - kk * AUD.rise, band = clipBand(outline, t0, t1);
    if (band.length < 3) continue;
    C.addPolygon(F.poly(band), ty, 'concrete', 'mrd:tier');
    const vis = clipBand(hall, t0, t1);
    if (vis.length >= 3) k.fflat('concrete', vis, ty + 0.004, col('#6d7277'), 1.5);
    const [s0, s1] = spanAt(hall, t1);
    if (s1 - s0 < 1) continue;
    k.fbox('concrete', s0, ty - AUD.rise, t1 - 0.02, s1, ty, t1, col('#3d5088'), 0.5); // blue riser
    // a row of yellow shell chairs with the aisle on the entrance axis; none on the top landing. The row spans the hall
    // where the seat backs are (t1 − 0.9): the side walls close in towards t0, and a span taken at t1 put the end seats
    // through the walls.
    const [r0, r1] = spanAt(hall, t1 - 0.9);
    if (kk > 0) for (let s = r0 + 0.75; s < r1 - 0.65; s += 0.54) {
      if (Math.abs(s + 5.4) < 0.95) continue;
      const ts = t1 - 0.6;
      k.fbox('plaster', s - 0.22, ty + 0.41, ts - 0.2, s + 0.22, ty + 0.45, ts + 0.22, SEATY, 0.5);
      k.fbox('plaster', s - 0.2, ty + 0.47, ts - 0.27, s + 0.2, ty + 0.84, ts - 0.22, SEATY, 0.5);
      for (const e of [-0.19, 0.19]) k.fbox('metal', s + e - 0.012, ty, ts - 0.19, s + e + 0.012, ty + 0.41, ts + 0.17, BLACK);
    }
  }
  for (const [t, y] of [[AUD.tier0 + 1.62, F0], [AUD.tier0 + 1.7 + AUD.tierD * (AUD.tiers - 1) - 0.08, F0 - AUD.rise * (AUD.tiers - 1)]]) { // black rails: landing and lowest tier
    const [s0, s1] = spanAt(hall, t);
    for (const [a0, a1] of [[s0 + 0.2, -6.5], [-4.3, s1 - 0.2]] as V2[]) {
      if (a1 - a0 < 0.5) continue;
      for (const h of [1.0, 0.68, 0.36]) mb.beam(P(a0, y + h, t), P(a1, y + h, t), h > 0.9 ? 0.06 : 0.03, h > 0.9 ? 0.06 : 0.03, BLACK);
      for (let s = a0; s <= a1; s += 1.9) mb.beam(P(s, y, t), P(s, y + 1.0, t), 0.05, 0.05, BLACK);
    }
  }

  // ---------------------------------------------------------------- stage: proscenium, screen, a flight of steps at both ends
  {
    const T = AUD.stageT, H1 = AUD.stageH, st = clipBand(outline, T, 200), [s0, s1] = spanAt(hall, T), [o0, o1] = AUD.opening, HY = 6.9;
    C.addPolygon(F.poly(st), H1, 'concrete', 'landing'); // a tag that can be climbed: nobody stays stuck under the stage front
    k.fflat('wood', clipBand(hall, T, 200), H1 + 0.004, STAGE, 1);
    k.fbox('plaster', s0, 0, T - 0.03, s1, H1 - 0.01, T, col('#3a2420'), 0.5); // front, under the steps' top tread
    for (let s = -13.9; s < 0.4; s += 1.62) k.fbox('dark', s, 0.12, T - 0.05, s + 1.5, H1 - 0.14, T - 0.03, BLACK);
    k.fbox('plaster', s0, H1 - 0.06, T - 0.07, s1, H1 + 0.006, T + 0.02, col('#4a2d26'), 0.5);
    for (const [a, b] of [[s0, o0], [o1, s1]] as V2[]) { // piers
      k.fbox('plaster', a, 0, T - 0.32, b, AUD.ceil, T + 0.02, MAG, 0.5);
      C.addPolygon(R(a, T - 0.32, b, T + 0.02), AUD.ceil, 'concrete', 'mrd:wall');
    }
    k.fbox('plaster', o0, HY, T - 0.3, o1, AUD.ceil, T, MAG, 0.5);
    k.fbox('plaster', o0, HY - 0.75, T + 0.12, o1, HY + 0.1, T + 0.2, WHITE, 0.5); // white band behind the duct
    const m = 12, dr = 0.52, dy = HY + 0.32, dt = T - 0.72, white = k.b('plaster'); // the duct
    for (let q = 0; q < m; q++) {
      const a = (q / m) * Math.PI * 2, b = ((q + 1) / m) * Math.PI * 2, c = (a + b) / 2, nt = Math.cos(c), g = F.at(0, 0), h = F.at(0, nt);
      quad3(white, [P(o0 - 0.1, dy + Math.sin(a) * dr, dt + Math.cos(a) * dr), P(o1 + 0.1, dy + Math.sin(a) * dr, dt + Math.cos(a) * dr), P(o1 + 0.1, dy + Math.sin(b) * dr, dt + Math.cos(b) * dr), P(o0 - 0.1, dy + Math.sin(b) * dr, dt + Math.cos(b) * dr)], [h[0] - g[0], Math.sin(c), h[1] - g[1]], col('#efede8'));
    }
    for (const s of [o0 + 0.9, o1 - 0.9]) { // speakers hung in front of it
      k.fbox('dark', s - 0.32, HY - 0.35, T - 1.75, s + 0.32, HY + 0.45, T - 1.3, BLACK);
      for (const e of [-0.2, 0.2]) mb.beam(P(s + e, HY + 0.45, T - 1.5), P(s + e, AUD.ceil, T - 1.5), 0.015, 0.015, BLACK);
    }
    // orange centre wall with the screen (the back wall is a V: the hall is only s −13.5…−4.0 wide at t 66.5)
    k.fbox('plaster', -13.2, H1, 66.25, -4.5, 7.4, 66.45, ORANGE, 0.5);
    k.fbox('dark', -12.35, 2.35, 66.17, -5.45, 6.2, 66.25, BLACK); k.fbox('plaster', -12.25, 2.45, 66.12, -5.55, 6.1, 66.17, col('#eef0f0'), 0.5);
    k.fbox('plaster', -12.5, 6.2, 66.02, -5.3, 6.42, 66.25, col('#d8d8d4'), 0.5);
    // steps: four risers of 0.25 m, 0.45 m treads
    for (const [a, b] of AUD.steps) {
      const t0 = T - 3 * 0.45;
      for (let j = 0; j < 3; j++) { k.fbox('wood', a, 0, t0 + j * 0.45, b, (j + 1) * 0.25, T, col('#4b3027'), 0.5); k.fbox('plaster', a, (j + 1) * 0.25 - 0.03, t0 + j * 0.45 - 0.015, b, (j + 1) * 0.25 + 0.004, t0 + j * 0.45 + 0.05, col('#b9b2a4'), 0.5); }
      C.addRamp(R(a, t0 - 0.25, b, T), F.at((a + b) / 2, t0 - 0.25), F.at((a + b) / 2, T), 0, H1, 'concrete', 'mrd:stair');
      const e = a < -10 ? b - 0.05 : a + 0.05; // a rail on the open side
      mb.beam(P(e, 0.95, t0), P(e, H1 + 0.95, T), 0.05, 0.05, BLACK); mb.beam(P(e, 0, t0), P(e, 0.95, t0), 0.05, 0.05, BLACK); mb.beam(P(e, H1, T), P(e, H1 + 0.95, T), 0.05, 0.05, BLACK);
    }
    // set for the prizes: cups on a cloth-covered table beside the desk, the lectern, the brass lamp
    const gold = col('#d8a22a'), base = col('#241a14'), cup = (s: number, y: number, t: number, z: number): void => {
      const [x, zz] = F.at(s, t), b = k.b('metal'), sil = z < 0.8 ? col('#c9cbce') : gold;
      b.cylinder(x, y, zz, 0.075 * z, 0.09 * z, 10, base); b.cylinder(x, y + 0.09 * z, zz, 0.018 * z, 0.14 * z, 6, sil); b.cylinder(x, y + 0.23 * z, zz, 0.07 * z, 0.05 * z, 10, sil); b.cylinder(x, y + 0.28 * z, zz, 0.095 * z, 0.17 * z, 10, sil);
      for (const e of [-1, 1]) k.fbox('metal', s + e * 0.1 * z, y + 0.3 * z, t - 0.012, s + e * 0.14 * z, y + 0.42 * z, t + 0.012, sil);
    };
    k.fbox('plaster', -13.3, H1, 61.0, -11.7, H1 + 0.78, 61.7, col('#5a1f34'), 0.4); C.addPolygon(R(-13.3, 61, -11.7, 61.7), 0.78, 'wood', 'prop', H1);
    [[-13.05, 61.25, 0.9], [-12.72, 61.42, 1.35], [-12.3, 61.36, 1.7], [-11.95, 61.44, 1.2]].forEach(([s, t, z]) => cup(s, H1 + 0.78, t, z)); [[-12.85, 61.12], [-12.5, 61.14], [-12.1, 61.13]].forEach(([s, t]) => cup(s, H1 + 0.78, t, 0.6));
    k.fbox('wood', -3.95, H1, 59.75, -3.3, H1 + 1.08, 60.15, col('#8c5a34'), 0.5); k.fbox('wood', -4.02, H1 + 1.08, 59.7, -3.23, H1 + 1.12, 60.22, col('#7a4c2a'), 0.5); C.addPolygon(R(-3.95, 59.75, -3.3, 60.15), 1.12, 'wood', 'prop', H1);
    { const [x, z] = F.at(-1.6, 60.0), b = k.b('metal'), brass = col('#b98a2c'), mari = col('#e98a1c'), pl = k.b('plaster'); // lamp with marigolds
      pl.cylinder(x, H1, z, 0.36, 0.06, 14, mari); pl.cylinder(x, H1 + 0.06, z, 0.26, 0.04, 14, col('#f0c22c')); b.cylinder(x, H1 + 0.1, z, 0.17, 0.06, 12, brass); b.cylinder(x, H1 + 0.16, z, 0.03, 0.95, 8, brass);
      for (const y of [0.35, 0.6, 0.85]) b.cylinder(x, H1 + y, z, 0.055, 0.05, 8, brass);
      b.cylinder(x, H1 + 1.1, z, 0.15, 0.03, 12, brass); b.cylinder(x, H1 + 1.13, z, 0.02, 0.2, 6, brass); for (let q = 0; q < 6; q++) pl.cylinder(x, H1 + 0.3 + q * 0.12, z, 0.06, 0.07, 8, q % 2 ? mari : col('#f4e9d2')); C.addCircle(x, z, 0.2, 1.3, 'metal', 'prop', H1); }
  }

  // ---------------------------------------------------------------- basketball boards on wall arms, swung up over the carpet
  for (const [tc, dir] of [[51.4, 1], [54.6, -1]] as V2[]) {
    const [w0, w1] = spanAt(hall, tc), ws = dir > 0 ? w0 : w1, bs = ws + dir * 2.0;
    k.fbox('plaster', bs - 0.02, 3.75, tc - 0.9, bs + 0.02, 4.8, tc + 0.9, col('#dfe3e4'), 0.5);
    for (const [t0, t1, y0, y1] of [[-0.93, -0.87, 3.72, 4.83], [0.87, 0.93, 3.72, 4.83], [-0.9, 0.9, 3.72, 3.78], [-0.9, 0.9, 4.77, 4.83], [-0.3, 0.3, 4.28, 4.32], [-0.32, -0.28, 3.86, 4.3], [0.28, 0.32, 3.86, 4.3]]) k.fbox('metal', bs - 0.035, y0, tc + t0, bs + 0.035, y1, tc + t1, t1 - t0 > 0.55 && y0 > 4 && y0 < 4.5 || Math.abs(t0) < 0.4 ? col('#c8342e') : BLACK);
    const q = F.at(bs + dir * 0.42, tc); k.b('metal').cylinder(q[0], 3.88, q[1], 0.23, 0.03, 12, col('#e8622a'), false);
    for (const e of [-0.45, 0.45]) { mb.beam(P(ws, 3.7, tc + e * 1.8), P(bs, 3.85, tc + e), 0.06, 0.06, BLACK); mb.beam(P(ws, 4.9, tc + e * 1.8), P(bs, 4.65, tc + e), 0.06, 0.06, BLACK); }
  }

  // ---------------------------------------------------------------- passage from the atrium (between the central wings)
  {
    const pt0 = A.t1;
    // floor under the passage and the doorway reveal (follows the slanted hall wall; the old rectangle stuck out into
    // the hall beyond the wall at the west jamb)
    C.addPolygon(F.poly([[-6.6, pt0], [-4.2, pt0], [-4.2, 39.19], [-6.6, 38.7]]), F0, 'concrete', 'mrd:floor');
    k.fflat('polished', [[-6.6, pt0], [-4.2, pt0], [-4.2, 38.9], [-6.6, 38.4]], F0 + 0.006, MARBLE, 2);
    k.fflat('plaster', [[-6.6, pt0], [-4.2, pt0], [-4.2, 38.9], [-6.6, 38.4]], L.u1 - 0.02, CEIL, 2, true);
    // yellow linings inside the passage: on its outline they were coplanar with the central wings' facades and flickered
    k.fbox('plaster', -6.6, F0, pt0, -6.56, L.u1, 38.4, YELLOW, 0.5);
    k.fbox('plaster', -4.24, F0, pt0, -4.2, L.u1, 38.9, YELLOW, 0.5);
    k.fbox('plaster', -6.56, F0 + 2.6, 38.1, -4.24, L.u1, 38.3, YELLOW, 0.5); // over the black doors, which stand open against the sides
    for (const e of [-1, 1]) { const s = -5.4 + e * 1.13; k.fbox('wood', s - 0.025, F0 + 0.01, 37.05, s + 0.025, F0 + 2.55, 38.2, BLACK, 0.5); k.fbox('metal', s - e * 0.05 - 0.015, F0 + 0.7, 37.2, s - e * 0.05 + 0.015, F0 + 1.5, 37.24, col('#c9b487')); }
    k.flight(-5.4, L.u1 - 0.05, 36.2, 0.6, 1.2);
  }

  let cx = 0, cz = 0;
  for (const p of bd.poly) { cx += p[0]; cz += p[1]; }
  // the hall opens only to the atrium's passage and the fire exit, so it can be culled early; 60 m keeps it in view
  // through the passage and the auditorium doors from the atrium, the lobby and the forecourt
  k.build('interior:mrd_auditorium', [cx / n, cz / n], 60);
}

/** Which side (for InteriorKit.wall) points into the polygon for edge a→b (frame coordinates). */
function sideInward(poly: [number, number][], a: [number, number], b: [number, number]): number {
  let cs = 0, ct = 0;
  for (const p of poly) { cs += p[0]; ct += p[1]; }
  cs /= poly.length; ct /= poly.length;
  const pa = F.at(...a), pb = F.at(...b), c = F.at(cs, ct);
  const dx = pb[0] - pa[0], dz = pb[1] - pa[1];
  return (c[0] - (pa[0] + pb[0]) / 2) * -dz + (c[1] - (pa[1] + pb[1]) / 2) * dx > 0 ? 1 : -1;
}
/** Wall collision prisms along a→b (frame coordinates), `thick` to `side`, y0..y1, with rectangular openings. */
function wallCollision(C: WorldKit['collision'], a: [number, number], b: [number, number], y0: number, y1: number, thick: number, side: number, openings: [number, number, number, number][]): void {
  const pa = F.at(...a), pb = F.at(...b);
  const len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
  const dx = (pb[0] - pa[0]) / len, dz = (pb[1] - pa[1]) / len, nx = -dz * side, nz = dx * side;
  const at = (d: number, o: number): V2 => [pa[0] + dx * d + nx * o, pa[1] + dz * d + nz * o];
  const piece = (d0: number, d1: number, py0: number, py1: number) => { if (d1 - d0 > 0.01 && py1 - py0 > 0.01) C.addPolygon([at(d0, 0), at(d1, 0), at(d1, thick), at(d0, thick)], py1 - py0, 'concrete', 'mrd:wall', py0); };
  let d = 0;
  for (const [o0, o1, oy0, oy1] of openings) { piece(d, o0, y0, y1); piece(o0, o1, y0, oy0); piece(o0, o1, oy1, y1); d = o1; }
  piece(d, len, y0, y1);
}
