import * as THREE from 'three';

/**
 * Everything printed inside the MRD block on one canvas: the lobby's "education for the real world" wall, the two
 * photo-mosaic walls, door plates, notice boards, poster boards, framed pictures, the library's sign and book spines.
 * Layout after the 2025 tour (4:13–4:34) and the 2021 one (1:37–2:08); every face, photo and text body is made up.
 */
export type UV = [number, number, number, number];
export interface MrdSigns {
  tex: THREE.CanvasTexture; edu: UV; pes: UV; compass: UV; reception: UV; admin: UV; aud: UV; library: UV; lift: UV; notes: UV[]; plates: UV[]; collage: UV[]; frames: UV[]; books: UV[]; label: UV; exit: UV; screen: UV;
}
type G = CanvasRenderingContext2D;
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SLAB = '"Rockwell", "Roboto Slab", "Bitstream Charter", "Georgia", serif', SANS = 'Arial, Helvetica, sans-serif';
const YEL = '#f0b41e', WHITE = '#f3f3f1';

/** A snapshot without colour: a crowd, a few people standing about, a face, a building, trees. Everybody in it is made up; kept soft, as seen from across a room. */
function snapshot(g: G, x: number, y: number, w: number, h: number, r: () => number): void {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const grey = (v: number, a = 1): string => `rgba(${v | 0},${(v * 0.985) | 0},${v | 0},${a})`, base = 110 + r() * 90, f = g.createLinearGradient(x + (r() - 0.5) * w, y, x + r() * w, y + h);
  f.addColorStop(0, grey(base + 35)); f.addColorStop(0.55, grey(base - 5)); f.addColorStop(1, grey(base - 40)); g.fillStyle = f; g.fillRect(x, y, w, h);
  const el = (cx: number, cy: number, a: number, b: number, c: string): void => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, a, b, 0, 0, 7); g.fill(); }, glow = (cx: number, cy: number, q: number, v: number, a: number): void => { const c = g.createRadialGradient(cx, cy, 0, cx, cy, q); c.addColorStop(0, grey(v, a)); c.addColorStop(1, grey(v, 0)); g.fillStyle = c; g.fillRect(cx - q, cy - q, q * 2, q * 2); };
  for (let i = 0; i < 4; i++) glow(x + r() * w, y + r() * h, w * (0.25 + r() * 0.4), r() < 0.5 ? 240 : 50, 0.35);
  const kind = r();
  if (kind < 0.34) { // rows of heads
    const rows = 3 + Math.floor(r() * 3); if (r() < 0.6) { g.fillStyle = grey(200 + r() * 50, 0.8); g.fillRect(x, y, w, h * 0.3); }
    for (let j = 0; j < rows; j++) { const q = h * (0.028 + j * 0.02), yy = y + h * (0.34 + (j / rows) * 0.6); for (let cx = x - q; cx < x + w + q; cx += q * (2.1 + r())) { const d = (r() - 0.5) * q, sh = 45 + r() * 170; el(cx, yy + q * 2.5 + d, q * 1.5, q * 1.7, grey(sh)); el(cx, yy + d, q * 0.8, q, grey(150 + r() * 60)); el(cx, yy - q * 0.4 + d, q * 0.84, q * 0.7, grey(28 + r() * 30)); } }
  } else if (kind < 0.58) { // people standing, head to foot
    g.fillStyle = grey(170 + r() * 60, 0.7); g.fillRect(x, y + h * 0.72, w, h * 0.3); const n = 1 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) { const cx = x + w * ((i + 0.5) / n + (r() - 0.5) * 0.12), t = h * (0.5 + r() * 0.16), y0 = y + h * (0.9 - r() * 0.05), q = t * 0.075, top = 40 + r() * 190, leg = 25 + r() * 60; g.fillStyle = grey(leg); g.fillRect(cx - q * 1.05, y0 - t * 0.48, q * 0.95, t * 0.48); g.fillRect(cx + q * 0.1, y0 - t * 0.48, q * 0.95, t * 0.48); el(cx, y0 - t * 0.63, q * 1.5, t * 0.19, grey(top)); el(cx, y0 - t * 0.9, q * 0.85, q * 1.15, grey(155 + r() * 50)); el(cx, y0 - t * 0.935, q * 0.95, q * 0.85, grey(26)); }
  } else if (kind < 0.76) { // one face, close and cut off by the edge: hair, light from one side, shadows for eyes and mouth
    const q = Math.min(w, h) * (0.27 + r() * 0.16), skin = 140 + r() * 75, hair = 18 + r() * 34, side = r() < 0.5 ? -1 : 1, long = r() < 0.5, soft = (cx: number, cy: number, sx: number, sy: number, v: number, a: number): void => { g.save(); g.translate(cx, cy); g.scale(1, sy / sx); glow(0, 0, sx, v, a); g.restore(); };
    g.save(); g.translate(x + w * (0.38 + r() * 0.24), y + h * (0.5 + r() * 0.1)); g.rotate((r() - 0.5) * 0.5);
    el(0, q * 2.35, q * 2, q * 1.25, grey(45 + r() * 170)); if (long) { el(side * q * 0.12, q * 0.35, q * 1.12, q * 1.75, grey(hair)); } else el(0, -q * 0.3, q * 0.9, q * 1.0, grey(hair));
    g.fillStyle = grey(skin - 45); g.fillRect(-q * 0.27, q * 0.55, q * 0.54, q * 0.8); el(side * q * 0.05, q * 0.08, q * 0.68, q * 0.93, grey(skin - 14)); soft(side * q * 0.3, q * 0.15, q * 0.6, q * 0.8, skin + 42, 0.8); soft(-side * q * 0.5, q * 0.2, q * 0.45, q * 0.9, 50, 0.45);
    for (const e of [-1, 1]) { soft(side * q * 0.06 + e * q * 0.29, -q * 0.08, q * 0.24, q * 0.12, 18, 0.95); soft(side * q * 0.06 + e * q * 0.29, -q * 0.27, q * 0.28, q * 0.07, 24, 0.85); } soft(side * q * 0.02, q * 0.24, q * 0.15, q * 0.1, 60, 0.6);
    if (r() < 0.55) { soft(side * q * 0.06, q * 0.5, q * 0.36, q * 0.14, 30, 0.9); el(side * q * 0.06, q * 0.48, q * 0.2, q * 0.055, grey(238)); } else soft(side * q * 0.06, q * 0.5, q * 0.3, q * 0.08, 40, 0.9); if (!long && r() < 0.45) soft(0, q * 0.72, q * 0.6, q * 0.38, 25, 0.65);
    g.save(); g.rotate(-side * 0.35); el(side * q * 0.1, -q * 0.8, q * (long ? 0.72 : 0.6), q * 0.34, grey(hair)); g.restore(); soft(side * q * 0.2, -q * 0.95, q * 0.4, q * 0.2, 130, 0.35);
    if (r() < 0.2) { g.strokeStyle = grey(20, 0.9); g.lineWidth = Math.max(1, q * 0.07); for (const e of [-1, 1]) g.strokeRect(side * q * 0.06 + e * q * 0.3 - q * 0.22, -q * 0.2, q * 0.44, q * 0.3); } g.restore();
  } else if (kind < 0.9) { // a building in perspective
    const o = r() * 0.3; g.fillStyle = grey(225, 0.9); g.fillRect(x, y, w, h * 0.4); for (let j = 0; j < 5; j++) { const a = y + h * (0.12 + j * 0.14), b = y + h * (0.3 + j * 0.095); g.fillStyle = grey(95 + (j % 2) * 75 + r() * 30); g.beginPath(); g.moveTo(x + w * o, a); g.lineTo(x + w, b); g.lineTo(x + w, b + h * 0.09); g.lineTo(x + w * o, a + h * 0.13); g.fill(); g.fillStyle = grey(45, 0.7); for (let i = 0; i < 6; i++) { const u = o + ((1 - o) * (i + 0.3)) / 6; g.fillRect(x + w * u, a + (b - a) * ((u - o) / (1 - o)) + h * 0.025, w * 0.05, h * 0.055); } } g.fillStyle = grey(140); g.fillRect(x, y + h * 0.8, w, h * 0.2);
  } else for (let i = 0; i < 26; i++) el(x + r() * w, y + h * (0.1 + r() * 0.6), w * (0.05 + r() * 0.1), h * (0.04 + r() * 0.09), grey(40 + r() * 130, 0.6)); // tree crowns
  g.restore();
}
/** Square photos edge to edge in eleven rows, now and then a wide one or four small ones; every print with its own exposure, so the wall reads as a patchwork. */
function mosaic(g: G, w: number, h: number, seed: number): void {
  const r = mulberry(seed), q = h / 11, K = 0.8, cv = document.createElement('canvas'); cv.width = Math.round(w * K); cv.height = Math.round(h * K); const c = cv.getContext('2d')!; c.scale(K, K); // (drawn small and blown up: no hard edges)
  const snap = (x: number, y: number, a: number, b: number): void => {
    snapshot(c, x, y, a, b, r); const k = r(), v = r(), dark = k < 0.3; c.save(); c.globalCompositeOperation = 'overlay'; c.fillStyle = dark ? `rgba(0,0,0,${0.2 + v * 0.45})` : `rgba(255,255,255,${0.15 + v * 0.65})`; c.fillRect(x, y, a, b);
    c.globalCompositeOperation = 'source-over'; const o = c.createLinearGradient(x + a * r(), y, x + a * r(), y + b); o.addColorStop(0, `rgba(250,250,250,${r() * 0.5})`); o.addColorStop(0.5, 'rgba(128,128,128,0)'); o.addColorStop(1, `rgba(12,12,14,${r() * 0.4})`); c.fillStyle = o; c.fillRect(x, y, a, b); c.restore();
  };
  for (let j = 0; j < 11; j++) for (let i = 0, n = Math.round(w / q), tw = w / n; i < n; i++) { const k = r(), x = i * tw, y = j * q; if (k > 0.9 && i + 1 < n) { snap(x, y, tw * 2, q); i++; } else if (k > 0.8) { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) snap(x + (a * tw) / 2, y + (b * q) / 2, tw / 2, q / 2); } else snap(x, y, tw, q); }
  { // blotches of light and dark of every size on top: what makes a print look photographed and not drawn
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'overlay'; for (let i = 0; i < 7000; i++) { const z = 1 + r() ** 3 * 9, x = r() * cv.width, y = r() * cv.height; c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${0.04 + r() * 0.18})` : `rgba(0,0,0,${0.04 + r() * 0.18})`; c.beginPath(); c.ellipse(x, y, z, z * (0.3 + r() * 0.7), r() * 3, 0, 7); c.fill(); }
  }
  g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, w, h); g.fillStyle = 'rgba(176,172,181,0.12)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(20,18,24,0.12)'; g.fillRect(r() * w, r() * h, 2, 2); }
}
/** A small outdoor photo: sky, a long building, a lawn. */
function housePhoto(g: G, x: number, y: number, w: number, h: number, c: [string, string, string], round = 0.12): void {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, [w * round, 0, w * round, 0]); g.clip();
  const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, c[0]); f.addColorStop(0.5, '#e9eef0'); g.fillStyle = f; g.fillRect(x, y, w, h);
  g.fillStyle = c[1]; g.fillRect(x + w * 0.08, y + h * 0.4, w * 0.84, h * 0.34); g.fillRect(x + w * 0.38, y + h * 0.3, w * 0.24, h * 0.2);
  g.fillStyle = 'rgba(30,40,52,0.72)'; for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) g.fillRect(x + w * (0.12 + i * 0.088), y + h * (0.46 + j * 0.13), w * 0.05, h * 0.07);
  g.fillStyle = c[2]; g.fillRect(x, y + h * 0.74, w, h * 0.3); g.restore();
}
const disc = (g: G, x: number, y: number, r: number, c: string): void => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const text = (g: G, t: string, x: number, y: number, font: string, c: string, align: CanvasTextAlign = 'left', max?: number): void => { g.font = font; g.fillStyle = c; g.textAlign = align; g.fillText(t, x, y, max); };

/** 8.4 × 3.35 m, 160 px / m. */
function eduWall(g: G): void {
  const W = 1344, H = 536, r = mulberry(7); g.textBaseline = 'alphabetic';
  g.fillStyle = '#5a6067'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, q = 40 + r() * 160, f = g.createRadialGradient(x, y, 0, x, y, q), v = r() < 0.5 ? '90,98,108' : '60,64,70'; f.addColorStop(0, `rgba(${v},0.10)`); f.addColorStop(1, `rgba(${v},0)`); g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'; g.fillRect(r() * W, r() * H, 2, 2); }
  const soft = (o = 4): void => { g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = o * 1.4; g.shadowOffsetX = o * 0.7; g.shadowOffsetY = o; }, flat = (): void => { g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0; };
  // title: raised lavender letters
  soft(5); g.save(); g.font = `bold 92px ${SLAB}`; g.textAlign = 'left'; const tw = g.measureText('education for the real world').width; g.translate(70, 116); g.scale(1200 / tw, 1); g.fillStyle = '#8c9cee'; g.fillText('education for the real world', 0, 0); g.restore(); flat();
  const small = (x: number, y: number, w: number, n: number, c = 'rgba(232,234,238,0.72)', lh = 7): void => { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(x, y + i * lh, w * (i === n - 1 ? 0.6 : 0.86 + r() * 0.14), 2.4); };
  const estd = (x: number, y: number, t: string, s = 22): void => { text(g, 'Estd', x, y, `bold ${s * 0.86}px ${SLAB}`, YEL); text(g, t, x + s * 2.25, y, `bold ${s}px ${SLAB}`, WHITE); };
  // 1973: trees and a statue's plinth
  soft(); housePhoto(g, 62, 172, 118, 92, ['#8fae8a', '#5d6a55', '#4a6a3c'], 0); flat(); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${30 + r() * 50},${60 + r() * 60},${30 + r() * 30},0.7)`; g.beginPath(); g.arc(66 + r() * 110, 178 + r() * 46, 4 + r() * 9, 0, 7); g.fill(); } g.fillStyle = '#8d8474'; g.fillRect(140, 200, 24, 62);
  estd(62, 292, '1973'); ['Peoples', 'Education', 'Society', 'PES'].forEach((t, i) => text(g, t, 196, 190 + i * 19, `bold 17px ${SLAB}`, WHITE)); small(196, 256, 70, 2);
  soft(3); disc(g, 96, 346, 26, '#d98e12'); disc(g, 96, 346, 22, YEL); flat(); disc(g, 96, 346, 13, '#8d5a10'); text(g, 'PES', 96, 350, `bold 11px ${SLAB}`, '#fbe7b0', 'center');
  soft(); housePhoto(g, 56, 392, 118, 82, ['#4f86c8', '#c8d2d8', '#3f9a44']); flat(); g.fillStyle = '#c53a2c'; g.fillRect(74, 458, 62, 14); estd(58, 502, '2011', 20); small(190, 410, 60, 4);
  // mortarboard, yellow card, mascot
  soft(3); g.fillStyle = YEL; g.beginPath(); g.moveTo(316, 198); g.lineTo(372, 172); g.lineTo(428, 198); g.lineTo(372, 222); g.fill(); g.fillRect(344, 212, 56, 20); g.fillRect(418, 200, 4, 34); flat(); text(g, 'Recognizing', 372, 196, `bold 9px ${SLAB}`, '#3a3020', 'center'); text(g, 'Talent', 372, 207, `bold 9px ${SLAB}`, '#3a3020', 'center');
  text(g, 'Scholarships', 446, 196, `bold 16px ${SLAB}`, WHITE); text(g, '& Rewards', 446, 215, `bold 16px ${SLAB}`, WHITE);
  soft(3); g.fillStyle = YEL; g.beginPath(); g.roundRect(196, 292, 126, 46, 4); g.fill(); g.beginPath(); g.moveTo(320, 300); g.lineTo(338, 315); g.lineTo(320, 330); g.fill(); flat(); small(206, 303, 106, 4, 'rgba(60,45,10,0.6)', 8);
  for (let i = 0; i < 4; i++) { disc(g, 212 + i * 33, 364, 14, i ? WHITE : YEL); g.fillStyle = '#26282b'; g.beginPath(); g.arc(212 + i * 33, 359, 3.4, 0, 7); g.fill(); g.fillRect(209 + i * 33, 362, 6, 11); } text(g, 'Go Mastodon', 198, 396, `bold 13px ${SLAB}`, WHITE);
  soft(3); g.fillStyle = '#a8231c'; g.beginPath(); g.roundRect(352, 268, 58, 22, 6); g.fill(); g.fillStyle = '#c8741a'; for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283; g.beginPath(); g.ellipse(381 + Math.cos(a) * 24, 322 + Math.sin(a) * 27, 10, 7, a, 0, 7); g.fill(); } g.fillStyle = YEL; g.beginPath(); g.ellipse(381, 322, 22, 26, 0, 0, 7); g.fill(); for (const q of [-17, 17]) disc(g, 381 + q, 300, 6, YEL); g.fillStyle = '#a8231c'; g.beginPath(); g.roundRect(354, 350, 54, 18, 8); g.fill(); flat(); text(g, 'PES', 381, 285, `bold 18px ${SLAB}`, YEL, 'center'); g.fillStyle = '#f6dfa0'; g.beginPath(); g.ellipse(381, 334, 11, 8, 0, 0, 7); g.fill(); for (const q of [-9, 9]) { disc(g, 381 + q, 317, 4, WHITE); disc(g, 381 + q, 318, 2.2, '#2a140c'); } g.fillStyle = '#5a2410'; g.beginPath(); g.moveTo(375, 328); g.lineTo(387, 328); g.lineTo(381, 335); g.fill(); g.strokeStyle = '#5a2410'; g.lineWidth = 1.6; g.beginPath(); g.arc(377, 336, 4, 0, 2.6); g.arc(385, 336, 4, 0.5, 3.14); g.stroke();
  // CORI: a pyramid of round badges and a brace
  text(g, 'CORI', 268, 426, `bold 19px ${SLAB}`, YEL); small(246, 434, 84, 1);
  for (const [j, n, x0] of [[0, 2, 368], [1, 4, 296], [2, 5, 258]]) for (let i = 0; i < n; i++) { const x = x0 + i * 36, y = 424 + j * 33; disc(g, x, y, 14, j === 2 && i === 4 ? YEL : WHITE); disc(g, x, y, 9.5, '#3a3f45'); g.fillStyle = WHITE; g.fillRect(x - 6, y - 1, 12, 2); }
  const brace = (x: number, y0: number, y1: number): void => { const m = (y0 + y1) / 2; g.strokeStyle = YEL; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + 8, y0, x + 8, y0 + 12); g.lineTo(x + 8, m - 7); g.quadraticCurveTo(x + 8, m, x + 15, m); g.quadraticCurveTo(x + 8, m, x + 8, m + 7); g.lineTo(x + 8, y1 - 12); g.quadraticCurveTo(x + 8, y1, x, y1); g.stroke(); };
  brace(448, 436, 496); text(g, 'PESSAT', 508, 420, `bold 20px ${SLAB}`, YEL); small(508, 430, 112, 3); small(486, 466, 130, 4);
  // the four faculties
  soft(); g.fillStyle = '#101113'; g.beginPath(); g.roundRect(458, 262, 132, 124, [4, 4, 22, 4]); g.fill(); flat(); ['#e8a51d', '#c8202f', '#1f58b8', '#3fa84c'].forEach((c, i) => disc(g, 480 + i * 29, 288, 11.5, c)); ['ENGINEERING', 'MEDICINE', 'MANAGEMENT', 'LIFE SCIENCES'].forEach((t, i) => text(g, t, 470, 324 + i * 17, `bold 14px ${SLAB}`, WHITE, 'left', 112));
  soft(); housePhoto(g, 612, 204, 84, 82, ['#8fb6dc', '#d07a34', '#c6b35a']); flat(); text(g, 'Estd', 704, 218, `bold 12px ${SLAB}`, YEL); text(g, '2014', 704, 235, `bold 15px ${SLAB}`, WHITE); ['PES Public School', 'Chittoor', 'Andhra Pradesh'].forEach((t, i) => text(g, t, 616, 306 + i * 14, `${i ? '' : 'bold '}12px ${SLAB}`, WHITE));
  soft(); g.fillStyle = '#e9e6df'; g.beginPath(); g.roundRect(604, 354, 134, 124, [4, 4, 22, 4]); g.fill(); flat(); g.fillStyle = YEL; g.font = `bold 26px ${SLAB}`; g.textAlign = 'center'; g.fillText('WWW', 690, 378); for (let i = 0; i < 4; i++) disc(g, 656 + i * 22, 390, 8.5, '#23262a'); housePhoto(g, 608, 408, 126, 66, ['#dfe6ea', '#7ea3a0', '#5c8a4e'], 0.1); estd(616, 506, '1988', 20);
  // SPIRIT
  ([['S', 'Student', 792, 208], ['P', 'Process', 824, 252], ['I', 'Identity', 784, 296], ['R', 'Research', 812, 344], ['I', 'Infrastructure', 776, 394], ['T', 'Teacher', 806, 446]] as [string, string, number, number][]).forEach(([c, t, x, y], i) => { const q = 28 + (i % 2) * 3; soft(3); disc(g, x, y, q, YEL); flat(); const left = i % 2 === 0 && i < 5, low = i === 5; text(g, c, low ? x : left ? x - q * 0.55 : x + q * 0.55, y + (low ? q * 0.82 : q * 0.42), `bold ${q * 1.2}px ${SLAB}`, '#15161a', 'center'); text(g, t, low ? x : left ? x + q * 0.34 : x - q * 0.34, low ? y - q * 0.4 : y + 3, `bold 7.5px ${SLAB}`, '#2a2414', 'center', q * 1.25); });
  // alumni
  soft(3); for (let i = 0; i < 6; i++) { const x = 868 + i * 21 + (i > 1 ? 4 : 0), t = [1, 0.96, 1.02, 1.0, 1.04, 0.98][i], y = 250, h = 62 * t; g.fillStyle = YEL; g.beginPath(); g.arc(x, y - h + 5, 5, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 6.5, y - h + 11, 13, h * 0.42, 5); g.fill(); g.beginPath(); g.moveTo(x - 5.5, y - h * 0.48); g.lineTo(x + 5.5, y - h * 0.48); g.lineTo(x + 4.5 + (i % 3) * 1.5, y); g.lineTo(x - 4.5 - (i % 2) * 2, y); g.fill(); } flat();
  text(g, '30000+ strong alumni', 862, 272, `bold 15px ${SLAB}`, WHITE, 'left', 146); small(862, 280, 130, 2);
  soft(); g.fillStyle = '#a81326'; g.fillRect(858, 308, 44, 112); g.fillStyle = '#121316'; g.fillRect(902, 342, 44, 78); g.fillStyle = '#1b1c20'; g.fillRect(946, 358, 52, 62); flat(); ([['50+', 'clubs &', 'activities', 863, 368], ['45+', 'academic', 'programs', 907, 374], ['20+', 'sports', 'activities', 951, 382]] as [string, string, string, number, number][]).forEach(([a, b, c, x, y]) => { text(g, a, x, y, `bold 17px ${SLAB}`, WHITE); text(g, b, x, y + 12, `bold 9px ${SLAB}`, WHITE, 'left', 37); text(g, c, x, y + 22, `bold 9px ${SLAB}`, WHITE, 'left', 37); });
  brace(868, 436, 500); soft(3); g.fillStyle = '#121316'; g.beginPath(); g.roundRect(892, 434, 58, 68, [3, 3, 12, 3]); g.fill(); flat(); text(g, 'Stay', 898, 454, `bold 17px ${SLAB}`, WHITE); ['Informed', 'Connected', 'Involved'].forEach((t, i) => text(g, t, 898, 468 + i * 11, `bold 9.5px ${SLAB}`, YEL, 'left', 49));
  for (let i = 0; i < 8; i++) { const x = 972 + (i % 4) * 32, y = 448 + Math.floor(i / 4) * 34; disc(g, x, y, 14, i === 3 ? '#e0951a' : WHITE); g.fillStyle = '#33373c'; if (i % 3 === 1 || i === 3 || i === 7) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { if (r() < 0.55) g.fillRect(x - 7 + a * 3, y - 7 + b * 3, 2.6, 2.6); } else { g.beginPath(); g.arc(x, y, 7, 0, 7); g.lineWidth = 2; g.strokeStyle = '#33373c'; g.stroke(); g.fillRect(x - 7, y - 1, 14, 2); } }
  // the medical college
  soft(6); g.fillStyle = '#9fdcc4'; g.beginPath(); g.roundRect(1018, 176, 158, 168, [22, 2, 22, 2]); g.fill(); flat(); g.save(); g.beginPath(); g.roundRect(1018, 176, 158, 168, [22, 2, 22, 2]); g.clip(); g.fillStyle = '#e4efe8'; g.fillRect(1018, 268, 158, 30); g.fillStyle = '#c9cfd0'; g.fillRect(1022, 286, 150, 22); g.fillStyle = '#b06a50'; g.fillRect(1072, 280, 50, 7); g.fillStyle = 'rgba(40,50,60,0.7)'; for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) g.fillRect(1026 + i * 8.1, 290 + j * 8, 4.6, 4); g.fillStyle = '#5fae3a'; g.fillRect(1018, 308, 158, 40); g.restore();
  text(g, 'Medical College', 1097, 208, `bold 17px ${SLAB}`, '#173a4c', 'center'); text(g, 'with an attached', 1097, 226, `15px ${SLAB}`, '#173a4c', 'center'); text(g, '750 Bed Hospital', 1097, 245, `bold 17px ${SLAB}`, '#173a4c', 'center'); text(g, 'Institute of Medical Sciences', 1097, 332, `bold 9px ${SLAB}`, '#12381a', 'center'); estd(1022, 372, '2002', 24);
  g.fillStyle = WHITE; g.fillRect(1022, 386, 76, 17); g.fillRect(1032, 408, 66, 17); text(g, '20,000+', 1094, 399, `10px ${SANS}`, '#30343a', 'right'); text(g, '2,000+', 1094, 421, `10px ${SANS}`, '#30343a', 'right'); text(g, 'Students', 1104, 399, `bold 11px ${SLAB}`, WHITE); text(g, 'Employees', 1104, 421, `bold 11px ${SLAB}`, WHITE);
  // globe and the three words
  text(g, 'Foreign Collaborations', 1188, 186, `bold 13px ${SLAB}`, WHITE, 'left', 128); small(1188, 192, 118, 1); soft(3); disc(g, 1248, 244, 42, YEL); flat(); g.fillStyle = '#4d5359'; for (const p of [[[-26, -18], [-6, -28], [2, -14], [-8, -4], [-16, 4], [-28, -6]], [[-10, 6], [2, 10], [0, 22], [-6, 30], [-12, 18]], [[8, -22], [26, -16], [32, 0], [22, 8], [16, 24], [8, 12], [4, 0], [12, -8]]]) { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(1248 + a, 244 + b) : g.moveTo(1248 + a, 244 + b))); g.fill(); }
  soft(3); ['PERSEVERANCE', 'EXCELLENCE', 'SERVICE'].forEach((t, i) => text(g, t, 1188, 322 + i * 26, `bold 19px ${SLAB}`, WHITE, 'left', 134)); flat();
  text(g, 'South Campus', 1108, 452, `bold 13px ${SLAB}`, WHITE, 'left', 88); small(1108, 462, 84, 4);
  soft(5); g.fillStyle = '#d9dccf'; g.beginPath(); g.roundRect(1204, 398, 116, 92, [18, 2, 18, 2]); g.fill(); flat(); g.fillStyle = '#6d2430'; g.beginPath(); g.moveTo(1214, 440); g.lineTo(1262, 410); g.lineTo(1312, 436); g.lineTo(1306, 470); g.lineTo(1258, 484); g.lineTo(1218, 466); g.fill(); g.fillStyle = '#9ab07e'; g.beginPath(); g.moveTo(1240, 444); g.lineTo(1262, 430); g.lineTo(1286, 443); g.lineTo(1262, 458); g.fill(); g.fillStyle = 'rgba(230,220,210,0.55)'; for (let i = 0; i < 11; i++) g.fillRect(1220 + i * 7.6, 462 + Math.sin(i) * 3, 3.4, 4); estd(1206, 514, '2004', 20);
  g.fillStyle = 'rgba(214,214,206,0.85)'; g.fillRect(548, 508, 34, 11); g.fillRect(806, 498, 34, 11); // sockets low on the wall
}

function notice(g: G, seed: number): void { // sheets on grey-green felt (their texts are made up)
  const r = mulberry(seed), heads = ['TIMETABLE', 'CIRCULAR', 'HACKNIGHT', 'EXAM SEATING', 'LOST & FOUND', 'PLACEMENT TALK', 'CLUB TRYOUTS', 'HOSTEL NOTICE', 'WORKSHOP'], paper = ['#f7f5ee', '#f7f5ee', '#fbf3c8', '#dfeaf6', '#f6dede', '#f7f5ee'];
  g.fillStyle = '#7c8a7a'; g.fillRect(0, 0, 496, 352); for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,50,40,0.13)' : 'rgba(230,240,225,0.1)'; g.fillRect(r() * 496, r() * 352, 2, 2); }
  for (let i = 0; i < 9; i++) {
    const cx = 62 + (i % 5) * 94 + (i > 4 ? 34 : 0) + (r() - 0.5) * 16, cy = (i > 4 ? 262 : 92) + (r() - 0.5) * 14, a = 38 + r() * 6, b = 54 + r() * 10; if (r() < 0.12) continue;
    g.save(); g.translate(cx, cy); g.rotate((r() - 0.5) * 0.09); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-a + 3, -b + 4, a * 2, b * 2); g.fillStyle = paper[Math.floor(r() * 6)]; g.fillRect(-a, -b, a * 2, b * 2);
    g.fillStyle = r() < 0.35 ? '#a3232a' : '#20252c'; g.textAlign = 'center'; g.font = `bold 10px ${SANS}`; g.fillText(heads[(i + seed) % 9], 0, -b + 17); g.fillStyle = 'rgba(40,44,52,0.62)';
    if ((i + seed) % 9 === 0 || (i + seed) % 9 === 3) for (let q = 0; q < 6; q++) for (let c = 0; c < 5; c++) { g.strokeStyle = 'rgba(40,44,52,0.6)'; g.strokeRect(-a + 6 + c * ((a * 2 - 12) / 5), -b + 25 + q * 12, (a * 2 - 12) / 5, 12); if (r() < 0.7) g.fillRect(-a + 8 + c * ((a * 2 - 12) / 5), -b + 29 + q * 12, 9, 3); }
    else for (let q = 0; q < 8; q++) g.fillRect(-a + 7, -b + 28 + q * 9, (a * 2 - 14) * (0.55 + r() * 0.45), 2.6);
    g.fillStyle = r() < 0.5 ? '#c02a2a' : '#2a55b0'; g.beginPath(); g.arc(0, -b + 5, 3.4, 0, 7); g.fill(); g.restore();
  }
}
/** A poster made of event snapshots round a title strip, as on the yellow walls. */
function collage(g: G, w: number, h: number, seed: number, title: string): void {
  const r = mulberry(seed), tone = ['rgba(190,120,80,0.34)', 'rgba(90,120,180,0.3)', 'rgba(170,60,90,0.3)', 'rgba(120,150,90,0.3)']; g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j++) { let x = 4; while (x < w - 20) { const q = Math.min(w - 4 - x, 40 + r() * 66), y = 4 + j * ((h - 8) / 4); if (j === 2 && x < w * 0.66 && x > w * 0.16) { x += q; continue; } snapshot(g, x, y, q - 3, (h - 8) / 4 - 3, r); g.fillStyle = tone[Math.floor(r() * 4)]; g.fillRect(x, y, q - 3, (h - 8) / 4 - 3); x += q; } }
  g.fillStyle = '#f4f1ea'; g.fillRect(w * 0.17, h * 0.51, w * 0.5, h * 0.22); g.textBaseline = 'middle'; text(g, title, w * 0.42, h * 0.59, `bold ${h * 0.085}px ${SANS}`, '#23262b', 'center'); g.fillStyle = 'rgba(40,40,46,0.55)'; for (let i = 0; i < 3; i++) g.fillRect(w * 0.22, h * (0.655 + i * 0.022), w * (0.4 - i * 0.05), 1.8);
}

let made: MrdSigns | null = null;
export function mrdSigns(): MrdSigns {
  if (made) return made;
  const W = 2048, H = 1152, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cg = cv.getContext('2d')!;
  const slot = (x: number, y: number, w: number, h: number, dw: number, dh: number, draw: (g: G, w: number, h: number) => void): UV => {
    cg.save(); cg.translate(x, y); cg.beginPath(); cg.rect(0, 0, w, h); cg.clip(); cg.scale(w / dw, h / dh); draw(cg, dw, dh); cg.restore();
    const hx = 0.5 / W, hy = 0.5 / H; return [x / W + hx, 1 - (y + h) / H + hy, (x + w) / W - hx, 1 - y / H - hy];
  };
  const edu = slot(0, 0, 1344, 536, 1344, 536, eduWall);
  const pes = slot(0, 540, 640, 528, 574, 528, (g, w, h) => {
    mosaic(g, w, h, 11); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 8; g.shadowOffsetX = 4; g.shadowOffsetY = 5;
    // the three letters as one piece (one shadow): broad strokes, hardly any gap between them
    const o = document.createElement('canvas'); o.width = w; o.height = h; const c = o.getContext('2d')!, H = 130; c.translate(w / 2 - 1.085 * H, h * 0.53 - H); c.scale(H, H); c.fillStyle = c.strokeStyle = '#1f2a86';
    c.fill(new Path2D('M0 0H.4C.62 0 .74 .11 .74 .31C.74 .52 .6 .63 .39 .63H.29V1H0Z M.29 .2V.43H.36C.43 .43 .46 .39 .46 .315C.46 .24 .43 .2 .36 .2Z'), 'evenodd'); c.translate(0.79, 0); c.fill(new Path2D('M0 0H.61V.21H.28V.39H.57V.595H.28V.79H.62V1H0Z')); c.translate(0.65, 0); c.lineWidth = 0.245; c.stroke(new Path2D('M.68 .16C.5 .09 .135 .07 .135 .29C.135 .5 .6 .45 .6 .705C.6 .93 .24 .91 .02 .815'));
    g.drawImage(o, 0, 0); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.save(); g.font = '400 200px "Gill Sans", "Gill Sans MT", "Lato", "Segoe UI", Arial, sans-serif'; const m = g.measureText('UNIVERSITY'); g.translate(w / 2, h * 0.625); g.scale(326 / m.width, 38 / m.actualBoundingBoxAscent); g.fillStyle = '#951c2c'; g.fillText('UNIVERSITY', 0, 0); g.restore();
  });
  const compass = slot(644, 540, 640, 528, 574, 528, (g, w, h) => {
    mosaic(g, w, h, 23); const cx = w / 2, cy = h * 0.49; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 8; g.shadowOffsetX = 4; g.shadowOffsetY = 4;
    disc(g, cx, cy, 92, '#1f2f63'); // points: dark red to the corners, orange upright, each with a light and a dark half
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, big = k % 2 === 0, rr = big ? 124 : 112, c = big ? ['#a3202c', '#7c1420'] : ['#d4603a', '#a8432a']; [-1, 1].forEach((e, i) => { g.fillStyle = c[i]; g.beginPath(); g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); g.lineTo(cx + Math.cos(a + e * 0.27) * 74, cy + Math.sin(a + e * 0.27) * 74); g.lineTo(cx + Math.cos(a) * 66, cy + Math.sin(a) * 66); g.fill(); }); g.shadowColor = 'transparent'; }
    disc(g, cx, cy, 72, '#1f2f63'); disc(g, cx, cy, 62, '#eef0f2'); disc(g, cx, cy, 50, '#16303f'); { const f = g.createRadialGradient(cx - 14, cy - 16, 4, cx, cy, 48); f.addColorStop(0, '#4f8ea6'); f.addColorStop(0.6, '#245a74'); f.addColorStop(1, '#10303f'); g.fillStyle = f; g.beginPath(); g.arc(cx, cy, 47, 0, 7); g.fill(); }
    g.fillStyle = '#a5794e'; for (const p of [[[-30, -24], [-8, -34], [0, -18], [-12, -6], [-20, 6], [-32, -6]], [[8, -26], [28, -18], [34, 2], [22, 12], [18, 28], [8, 14], [2, 0]], [[-12, 10], [2, 14], [-4, 34], [-12, 24]]]) { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(cx + a, cy + b) : g.moveTo(cx + a, cy + b))); g.fill(); }
  });
  const plate = (kn: string, en: string, emblem = false) => (g: G, w: number, h: number): void => {
    g.fillStyle = '#131416'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,204,208,0.5)'; g.lineWidth = 1.5; g.strokeRect(3, 3, w - 6, h - 6); g.textBaseline = 'middle'; const x = emblem ? w * 0.58 : w / 2;
    if (emblem) { disc(g, h * 0.52, h / 2, h * 0.34, '#e9e9e6'); disc(g, h * 0.52, h / 2, h * 0.27, '#2a3a72'); g.fillStyle = '#d4603a'; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; g.beginPath(); g.moveTo(h * 0.52 + Math.cos(a) * h * 0.25, h / 2 + Math.sin(a) * h * 0.25); g.lineTo(h * 0.52 + Math.cos(a + 1.2) * h * 0.07, h / 2 + Math.sin(a + 1.2) * h * 0.07); g.lineTo(h * 0.52 + Math.cos(a - 1.2) * h * 0.07, h / 2 + Math.sin(a - 1.2) * h * 0.07); g.fill(); } }
    let z = h * 0.34; do { g.font = `bold ${z}px ${SANS}`; z -= 1; } while (Math.max(g.measureText(kn).width, g.measureText(en).width) > w * (emblem ? 0.7 : 0.9)); g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.fillText(kn, x, h * 0.3); g.fillText(en, x, h * 0.72);
  };
  const X = 1348;
  const collages = [['CAMPUS WEEK', 31], ['ROBOTICS DAY', 47], ['SPORTS MEET', 63], ['OPEN LAB', 88]].map(([t, s], i) => slot(X + (i % 2) * 350, Math.floor(i / 2) * 226, 346, 222, 346, 222, (g, w, h) => collage(g, w, h, s as number, t as string)));
  const notes = [5, 9].map((s, i) => slot(X + i * 318, 452, 314, 222, 496, 352, (g) => notice(g, s)));
  const frames = [3, 8, 14, 21].map((s, i) => slot(X + i * 118, 678, 114, 152, 114, 152, (g, w, h) => { // framed prints: soft colour washes with a group in them
    const r = mulberry(s), c = [['#7c3a52', '#d9a38a'], ['#2f5f7c', '#b9d2cf'], ['#8a6a2f', '#e6d7a6'], ['#43506e', '#c9b6c4']][i]; g.fillStyle = '#efeae0'; g.fillRect(0, 0, w, h); const f = g.createLinearGradient(0, 12, w, h); f.addColorStop(0, c[0]); f.addColorStop(1, c[1]); g.fillStyle = f; g.fillRect(12, 12, w - 24, h - 24); g.globalAlpha = 0.55; snapshot(g, 12, 46, w - 24, h - 74, r); g.globalAlpha = 1; for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.1})`; g.beginPath(); g.arc(12 + r() * (w - 24), 12 + r() * (h - 24), 5 + r() * 18, 0, 7); g.fill(); }
  }));
  const reception = slot(X + 474, 678, 180, 62, 260, 90, plate('ಸ್ವಾಗತ', 'Reception')), admin = slot(X + 474, 744, 220, 62, 330, 93, plate('ಆಡಳಿತ ಕಛೇರಿ', 'Administrative Office'));
  const aud = slot(X, 834, 220, 62, 330, 93, plate('ಸಭಾಂಗಣ', 'Auditorium')), library = slot(X + 224, 834, 300, 92, 420, 129, plate('ಕೇಂದ್ರ ಗ್ರಂಥಾಲಯ', 'Central Library', true)), lift = slot(X + 528, 834, 120, 46, 200, 77, plate('ಲಿಫ್ಟ್', 'Lift')), exit = slot(X + 528, 884, 120, 42, 200, 70, (g, w, h) => { g.fillStyle = '#0f7a3a'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; text(g, 'ನಿರ್ಗಮನ  EXIT', w / 2, h / 2, `bold 27px ${SANS}`, '#eef7ee', 'center'); });
  const plates = [['ಲೆಕ್ಕ ವಿಭಾಗ', 'Accounts Section'], ['ಪರೀಕ್ಷಾ ವಿಭಾಗ', 'Examination Section'], ['ಸೆಮಿನಾರ್ ಹಾಲ್', 'Seminar Hall 1'], ['ಸಿಬ್ಬಂದಿ ಕೊಠಡಿ', 'Staff Room'], ['ಸಭಾ ಕೊಠಡಿ', 'Board Room'], ['ಪ್ರಯೋಗಾಲಯ', 'Language Lab'], ['ವಿಚಾರಣೆ', 'Enquiry'], ['ವಿದ್ಯಾರ್ಥಿ ವ್ಯವಹಾರ', 'Student Affairs']].map(([kn, en], i) => slot(X + (i % 4) * 166, 930 + Math.floor(i / 4) * 48, 162, 44, 320, 87, plate(kn, en)));
  // rows of books: two long shelves, one of them half empty
  const books = [0, 1].map((i) => slot(X, 1030 + i * 58, 690, 54, 690, 54, (g, w, h) => {
    const r = mulberry(91 + i), C = ['#a8453c', '#3f6491', '#e6e1d4', '#cfe0dc', '#e9e6de', '#8fb9b6', '#f0ede6', '#d8d2c2', '#2a3648', '#d98f7c', '#8fa9bd', '#e6d7a2']; g.fillStyle = '#121213'; g.fillRect(0, 0, w, h); let x = 2;
    while (x < w - 6) { if (r() < (i ? 0.1 : 0.03)) { x += 14 + r() * (i ? 46 : 20); continue; } const q = 4 + r() * 7.5, t = h * (0.66 + r() * 0.28), c = C[Math.floor(r() * 12)]; g.fillStyle = c; g.fillRect(x, h - t, q, t); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + q - 1, h - t, 1, t); g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(20,20,20,0.5)'; g.fillRect(x + 1, h - t * 0.8, q - 2.4, 2); g.fillRect(x + 1, h - t * 0.3, q - 2.4, 5); x += q + 0.4; }
  }));
  const label = slot(0, 1072, 300, 60, 300, 60, (g, w, h) => { g.fillStyle = '#16171a'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; text(g, 'REFERENCE SECTION', w / 2, h / 2 + 2, `bold 24px ${SANS}`, '#e8e6df', 'center'); });
  const screen = slot(304, 1072, 96, 60, 192, 120, (g, w, h) => { const f = g.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#16324a'); f.addColorStop(1, '#0c1826'); g.fillStyle = f; g.fillRect(0, 0, w, h); g.fillStyle = '#d8e4ea'; g.fillRect(14, 16, 110, 84); g.fillStyle = '#3c6f9a'; g.fillRect(14, 16, 110, 12); g.fillStyle = 'rgba(40,60,80,0.7)'; for (let i = 0; i < 6; i++) g.fillRect(22, 38 + i * 9, 90 - (i % 3) * 18, 3); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return (made = { tex, edu, pes, compass, reception, admin, aud, library, lift, notes, plates, collage: collages, frames, books, label, exit, screen });
}
