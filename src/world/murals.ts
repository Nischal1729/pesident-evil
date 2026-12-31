import * as THREE from 'three';
import { rng } from './geom';

/**
 * The two paintings on the gate building, drawn from the 2026 campus videos (gate walk of March 2026, monsoon tour):
 *  outer  the long wall along the forecourt, from the gate outwards (March 2026 walk 0:20-0:27; metres measured in the
 *         stills): framed prints over the corner window, green terraces under a slanting roof line, a tall brown tree
 *         whose blue dragonflies drift over rust red, the ochre "2008" sheet, a yellow band, a patchwork tower full of
 *         doors and books, night blue with moons, teal, and a crowd in blues along the foot;
 *  inner  the campus-facing side of the tower: teal pixel tiles, compass rose round a globe between the windows, the
 *         three-line motto, and a frieze of graduates in greyscale along the foot.
 * One texture (one draw call) for both.
 */
type G = CanvasRenderingContext2D;
type UV = [number, number, number, number];
export const MURAL_W = 42.45, MURAL_H = 8.6; // metres of the outer wall
export const INNER_W = 8.9, INNER_H = 11.0;
const CW = 3072, OH = 622, IW = 728, IH = 900, CH = OH + 8 + IH;

export function muralTexture(): { tex: THREE.CanvasTexture; outer: UV; inner: UV } {
  const cv = document.createElement('canvas');
  cv.width = CW; cv.height = CH;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  const clip = (x: number, y: number, w: number, h: number, f: (g: G, w: number, h: number) => void) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(g, w, h); g.restore(); };
  clip(0, 0, CW, OH, outer); brushwork(g, 0, 0, CW, OH, 34000, 5, 0.34);
  clip(0, OH + 8, IW, IH, inner); brushwork(g, 0, OH + 8, IW, IH, 9000, 6, 0.12);
  clip(0, 0, CW, OH, (c, w, h) => { lettering(c, w); weather(c, w, h, 77); });
  clip(0, OH + 8, IW, IH, (c, w, h) => { motto(c, w, h); weather(c, w, h, 99); });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const uv = (x: number, y: number, w: number, h: number): UV => [(x + 0.5) / CW, 1 - (y + h - 0.5) / CH, (x + w - 0.5) / CW, 1 - (y + 0.5) / CH];
  return { tex, outer: uv(0, 0, CW, OH), inner: uv(0, OH + 8, IW, IH) };
}

/** Breaks flat areas into short overlapping dabs of their own colour (hand-painted wall), and greys the paint a little. */
function brushwork(g: G, x0: number, y0: number, W: number, H: number, n: number, seed: number, grey: number): void {
  const d = g.getImageData(x0, y0, W, H).data, r = rng(seed);
  g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip();
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, k = ((y | 0) * W + (x | 0)) * 4, v = 0.84 + r() * 0.34, w = (r() - 0.5) * 20;
    g.fillStyle = `rgb(${Math.min(255, d[k] * v + w) | 0},${Math.min(255, d[k + 1] * v) | 0},${Math.min(255, d[k + 2] * v - w) | 0})`;
    g.globalAlpha = 0.35 + r() * 0.4;
    const a = Math.sin(x * 0.011) + Math.cos(y * 0.017) + r() * 0.9, l = 6 + r() * 17, t = 2 + r() * 4;
    g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x0 + x, y0 + y); g.fillRect(-l / 2, -t / 2, l, t);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = grey; g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(x0, y0, W, H);
  g.restore();
}

/** Uneven brushwork and weather over a finished area. */
function weather(g: G, W: number, H: number, seed: number): void {
  const r = rng(seed);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,248,230,${0.02 + r() * 0.05})` : `rgba(30,24,18,${0.02 + r() * 0.05})`;
    g.beginPath(); g.ellipse(r() * W, r() * H, 6 + r() * 46, 3 + r() * 16, r() * 3, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 90; i++) { const x = r() * W, l = H * (0.08 + r() * 0.35), gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, `rgba(28,24,20,${0.08 + r() * 0.12})`); gr.addColorStop(1, 'rgba(28,24,20,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + r() * 7, l); }
}

function person(g: G, x: number, foot: number, h: number, skin: string, top: string, legs: string, r: () => number): void {
  const w = h * 0.12;
  g.strokeStyle = 'rgba(20,24,30,0.75)'; g.lineWidth = 1.6;
  g.fillStyle = legs; g.beginPath(); g.moveTo(x - w, foot); g.lineTo(x - w * 0.95, foot - h * 0.48); g.lineTo(x + w * 0.95, foot - h * 0.48); g.lineTo(x + w, foot); g.lineTo(x + w * 0.2, foot); g.lineTo(x, foot - h * 0.4); g.lineTo(x - w * 0.2, foot); g.fill(); g.stroke();
  g.fillStyle = top; g.beginPath(); g.moveTo(x - w * 1.15, foot - h * 0.45); g.quadraticCurveTo(x - w * 1.5, foot - h * 0.8, x - w * 0.5, foot - h * 0.84); g.lineTo(x + w * 0.5, foot - h * 0.84); g.quadraticCurveTo(x + w * 1.5, foot - h * 0.8, x + w * 1.15, foot - h * 0.45); g.closePath(); g.fill(); g.stroke();
  const lean = (r() - 0.5) * 3;
  g.fillStyle = skin; g.beginPath(); g.ellipse(x + lean, foot - h * 0.915, h * 0.055, h * 0.072, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#1b1a1e'; g.beginPath(); g.ellipse(x + lean, foot - h * 0.945, h * 0.06, h * 0.048, 0, Math.PI, Math.PI * 2); g.fill();
}

/** A dragonfly seen from above: body, two pairs of long wings. */
function dragonfly(g: G, x: number, y: number, s: number, a: number, c: string): void {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c;
  for (const [ang, l] of [[-0.11, 1.05], [0.12, 1], [Math.PI - 0.1, 0.95], [Math.PI + 0.13, 0.9]]) { g.save(); g.rotate(ang); g.beginPath(); g.ellipse(0, -s * 0.55 * l, s * 0.075, s * 0.52 * l, 0, 0, 7); g.fill(); g.restore(); }
  g.fillRect(-s * 0.36, -s * 0.045, s * 0.5, s * 0.09); g.beginPath(); g.arc(s * 0.16, 0, s * 0.09, 0, 7); g.fill();
  g.restore();
}

function outer(g: G, W: number, H: number): void {
  const r = rng(2008), m = W / MURAL_W; // pixels per metre; x runs from the far (east) end to the gate pillar
  const X = (fromGate: number) => W - fromGate * m, Y = (y: number) => H - y * m;
  type P = [number, number];
  const poly = (c: string | CanvasGradient, pts: P[], a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); pts.forEach(([d, y], i) => (i ? g.lineTo(X(d), Y(y)) : g.moveTo(X(d), Y(y)))); g.closePath(); g.fill(); g.globalAlpha = 1; };
  const line = (c: string, w: number, pts: P[]) => { g.strokeStyle = c; g.lineWidth = w * m; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([d, y], i) => (i ? g.lineTo(X(d), Y(y)) : g.moveTo(X(d), Y(y)))); g.stroke(); };
  const vert = (top: string, foot: string) => { const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, top); b.addColorStop(1, foot); return b; };
  const rect = (c: string | CanvasGradient, d0: number, d1: number, y0: number, y1: number, a = 1) => poly(c, [[d0, y0], [d1, y0], [d1, y1], [d0, y1]], a);
  const T = MURAL_H + 0.1;

  // ---- grounds, far end to gate
  rect(vert('#2f6c97', '#4a86a6'), 36.4, MURAL_W + 0.1, 0, T);
  rect(vert('#1f2d55', '#2c4670'), 29.6, 36.6, 0, T);
  rect(vert('#b98a3c', '#bf9346'), 19.6, 30.6, 0, T);
  rect(vert('#8d4632', '#a04a36'), 9.0, 19.7, 0, T);
  rect(vert('#b98740', '#bf8f47'), 1.3, 9.2, 4, T);

  // ---- teal end: large banded discs, tall figures washed into the blue
  for (let i = 0; i < 9; i++) rect(['#3b7ba3', '#2a6390', '#5d9cb6'][i % 3], 36.6 + r() * 5.4, 37 + r() * 5.4, r() * 3, 5 + r() * 3.6, 0.35);
  for (const [d, y, R] of [[39.0, 6.1, 0.95], [38.6, 3.9, 0.8], [41.3, 5.0, 0.7], [41.0, 7.5, 0.5]]) {
    g.save(); g.beginPath(); g.arc(X(d), Y(y), R * m, 0, 7); g.clip(); g.fillStyle = '#a9beb4'; g.fillRect(X(d) - R * m, Y(y) - R * m, 2 * R * m, 2 * R * m);
    for (let k = 0; k < 7; k++) { g.fillStyle = ['#6d938f', '#cdd8c8', '#7fa7a6', '#48757e'][k % 4]; g.fillRect(X(d) - R * m, Y(y) - R * m + r() * 2 * R * m, 2 * R * m, 3 + r() * 9); } g.restore();
  }
  // ---- night blue: moons, and a big pale disc with a lesson chalked on it
  const moon = (d: number, y: number, R: number) => {
    g.save(); g.beginPath(); g.arc(X(d), Y(y), R * m, 0, 7); g.clip(); g.fillStyle = '#a9a9a8'; g.fillRect(X(d) - R * m, Y(y) - R * m, 2 * R * m, 2 * R * m);
    for (let k = 0; k < 16; k++) { g.fillStyle = `rgba(${k % 2 ? '226,224,214' : '96,98,106'},${0.2 + r() * 0.35})`; g.beginPath(); g.ellipse(X(d) + (r() - 0.5) * 2 * R * m, Y(y) + (r() - 0.5) * 2 * R * m, 3 + r() * R * m * 0.42, 2 + r() * R * m * 0.25, r() * 3, 0, 7); g.fill(); } g.restore();
  };
  for (const [d, y, R] of [[35.7, 7.35, 0.5], [33.3, 7.65, 0.17], [31.2, 7.2, 0.46], [32.9, 7.0, 0.17], [33.2, 6.15, 0.55], [35.2, 5.7, 0.2], [33.8, 5.05, 0.32], [35.1, 4.4, 0.54], [32.1, 4.35, 0.19], [35.9, 3.95, 0.13], [30.4, 8.05, 0.2]]) moon(d, y, R);
  g.fillStyle = 'rgba(148,160,172,0.92)'; g.beginPath(); g.arc(X(33.7), Y(2.95), 1.12 * m, 0, 7); g.fill();
  line('#1d2436', 0.03, [[34.4, 2.9], [33.0, 2.86]]); line('#1d2436', 0.03, [[33.12, 2.95], [32.95, 2.86], [33.12, 2.78]]);
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, q = 0.25 + r() * 0.7, d = 33.7 + Math.cos(a) * q, y = 2.95 + Math.sin(a) * q * 0.85; line('rgba(38,46,66,0.75)', 0.018, [[d, y], [d - 0.06, y + 0.05], [d - 0.1, y - 0.04], [d - 0.2, y + 0.03]]); }

  // ---- patchwork tower: a shaded flank and a front of shut doors, shelves and round knobs
  poly('#6b7084', [[32.3, 0.6], [30.0, 0.6], [30.0, 7.5], [32.3, 6.5]]);
  for (let i = 0; i < 26; i++) { const d = 30.1 + r() * 1.7, y = 0.8 + r() * 5.2; rect(['#8d93a4', '#525a70', '#a8acb8', '#5f6680'][i % 4], d, Math.min(32.3, d + 0.4 + r() * 0.5), y, y + 0.4 + r() * 0.7, 0.75); }
  poly('#8b90a2', [[30.0, 0.6], [22.4, 0.6], [22.4, 7.0], [30.0, 7.5]]);
  for (let c = 0; c < 15; c++) for (let y = 3.3, k = 0; y < 6.6 - r() * 0.3; k++) {
    const h = 0.35 + r() * 0.75, d0 = 22.4 + c * 0.507; if (d0 > 28.2 && y > 5) { y += h; continue; }
    rect(['#e6e5e2', '#5d6378', '#a8a7b2', '#7a7f93', '#d8d6d8', '#4b526a', '#b9b3bb'][Math.floor(r() * 7)], d0 + 0.02, d0 + 0.49, y, Math.min(6.7, y + h - 0.03));
    if (r() < 0.55) { g.fillStyle = '#262b3d'; g.beginPath(); g.arc(X(d0 + 0.1 + r() * 0.3), Y(y + h * 0.5), 0.075 * m, 0, 7); g.fill(); }
    y += h;
  }
  for (let c = 0; c < 15; c++) rect(c % 2 ? '#59607a' : '#6d7288', 22.42 + c * 0.505, 22.88 + c * 0.505, 6.62 + c * 0.03, 6.92 + c * 0.03);
  for (const d of [24.3, 26.6, 29.2]) line('rgba(205,164,120,0.85)', 0.055, [[d, 0.7], [d, 6.9 + (d - 22.4) * 0.05]]);
  rect('#d5d3d0', 24.4, 29.2, 2.75, 3.2); for (let d = 24.5; d < 29.1; d += 0.07 + r() * 0.05) if (r() < 0.8) rect(['#3a4b74', '#8a4a3c', '#d6b25a', '#5b6f7c', '#2d3448'][Math.floor(r() * 5)], d, d + 0.055, 2.78, 2.98 + r() * 0.16); // the shelf
  rect('#555c72', 23.4, 24.3, 0.75, 2.9); line('#d9b98a', 0.04, [[23.4, 0.75], [23.4, 2.9], [24.3, 2.9]]); // an open door, ladder beside it
  line('#d7b15c', 0.045, [[22.7, 0.7], [22.9, 2.9]]); line('#d7b15c', 0.045, [[23.15, 0.7], [23.3, 2.9]]); for (let k = 0; k < 7; k++) line('#d7b15c', 0.035, [[22.72 + k * 0.03, 0.95 + k * 0.29], [23.17 + k * 0.02, 0.95 + k * 0.29]]);
  g.strokeStyle = 'rgba(212,176,84,0.9)'; g.lineWidth = 0.28 * m; g.beginPath(); g.arc(X(28.9), Y(5.0), 1.05 * m, -0.7, 1.35); g.stroke();
  { // a reader on a ledge high up, legs hanging, an open book for wings
    const x = X(28.4), y = Y(5.55), s = m * 1.15; rect('#c9c2b4', 27.6, 29.3, 5.42, 5.52);
    for (const k of [-1, 1]) { g.fillStyle = k < 0 ? '#cdbf9c' : '#b8a684'; g.beginPath(); g.moveTo(x, y - s * 0.32); g.quadraticCurveTo(x + k * s * 0.4, y - s * 1.0, x + k * s * 0.78, y - s * 0.72); g.lineTo(x + k * s * 0.62, y - s * 0.2); g.quadraticCurveTo(x + k * s * 0.3, y - s * 0.34, x, y - s * 0.08); g.fill(); }
    g.fillStyle = '#2c2f3f'; g.beginPath(); g.ellipse(x, y - s * 0.3, s * 0.17, s * 0.34, 0, 0, 7); g.fill(); g.fillStyle = '#8d5a3e'; g.beginPath(); g.arc(x, y - s * 0.74, s * 0.13, 0, 7); g.fill(); g.fillStyle = '#17181f'; g.beginPath(); g.arc(x, y - s * 0.79, s * 0.14, Math.PI, 0); g.fill();
    for (const k of [-0.09, 0.07]) { g.fillStyle = '#20232f'; g.fillRect(x + k * s - 3, y, 6, s * 0.62); g.fillRect(x + k * s - 4, y + s * 0.6, 11, 5); }
  }
  // blue petals running off the tower's edge into the yellow
  for (let i = 0; i < 34; i++) { g.fillStyle = ['#5a7fb4', '#6f97bf', '#486a9e'][i % 3]; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(X(22.5 - r() * r() * 2.6), Y(1.4 + r() * 5.4), 0.1 * m + r() * 7, 0.06 * m + r() * 6, r() * 3, 0, 7); g.fill(); g.globalAlpha = 1; }
  // steps under the crowd
  for (let k = 0; k < 5; k++) rect(k % 2 ? '#7f8798' : '#6a7288', 22.2, 32.6 - k * 0.2, k * 0.15, 0.15 + k * 0.15);

  // ---- rust field: the dark sheet with paper scraps, the ochre one with the year, a red shelf, the pink foot with the blocks
  const red = g.createLinearGradient(X(15.4), 0, X(10), 0); red.addColorStop(0, '#a93f30'); red.addColorStop(1, '#b5463a');
  rect('#8b3a2c', 18.0, 21.7, 2.2, 5.6); rect(red, 9.0, 15.3, 2.1, 5.3, 0.85); rect('#a08a4c', 15.2, 18.3, 3.1, 5.35);
  poly('#8f3a2d', [[9.0, 2.05], [23.9, 2.75], [23.9, 3.0], [9.0, 3.1]]);
  for (const [d, y, a] of [[20.9, 5.0, 0.5], [19.6, 4.1, -0.6], [21.1, 3.35, 0.1], [19.7, 2.85, 0.7], [18.8, 2.55, 0.1]]) { g.save(); g.translate(X(d), Y(y)); g.rotate(a); g.fillStyle = '#d9b395'; g.fillRect(-0.2 * m, -0.11 * m, 0.42 * m, 0.24 * m); g.restore(); }
  rect(vert('#c78d72', '#c48f74'), 10.0, 21.9, 0, 2.15);
  for (let i = 0; i < 60; i++) { g.fillStyle = ['rgba(228,184,156,0.5)', 'rgba(150,92,70,0.35)', 'rgba(120,140,160,0.35)'][i % 3]; g.beginPath(); g.ellipse(X(10.4 + r() * 11), Y(r() * 2.1), 6 + r() * 16, 5 + r() * 10, r() * 3, 0, 7); g.fill(); }
  // chalk figures reaching up on the red
  for (const [d, h] of [[13.9, 1.5], [12.6, 1.8], [11.6, 1.35]]) { const y = 2.9; line('rgba(232,170,140,0.6)', 0.04, [[d + 0.25, y], [d, y + h * 0.45], [d - 0.28, y]]); line('rgba(232,170,140,0.6)', 0.045, [[d, y + h * 0.45], [d - 0.04, y + h * 0.8]]); line('rgba(232,170,140,0.6)', 0.035, [[d + 0.4, y + h * 1.05], [d - 0.03, y + h * 0.72], [d - 0.36, y + h]]); g.strokeStyle = 'rgba(232,170,140,0.65)'; g.lineWidth = 3; g.beginPath(); g.arc(X(d - 0.05), Y(y + h * 0.93), 0.11 * m, 0, 7); g.stroke(); }

  // ---- green terraces under a slanting roof
  poly(vert('#2f5f56', '#356a4e'), [[10.4, 0], [-0.1, 0], [-0.1, 4.9], [1.3, 5.05], [9.4, 8.35], [10.2, 7.6]]);
  poly('#234a47', [[1.3, 5.05], [9.4, 8.35], [9.5, 7.35], [1.3, 4.5]]);
  line('#a9b98a', 0.1, [[9.2, 7.95], [1.4, 4.8]]); line('#8fa978', 0.07, [[8.6, 7.0], [2.4, 4.55]]);
  for (let k = 0; k < 12; k++) { const d = 1.8 + k * 0.62, y = 4.95 + k * 0.255; line('rgba(196,208,170,0.8)', 0.05, [[d, y], [d + 0.24, y - 0.42]]); }
  for (const [d, y, w, h, c] of [[8.6, 3.1, 2.2, 0.85, '#4d8a58'], [6.2, 3.5, 2.4, 0.8, '#3f7d52'], [3.6, 3.2, 2.2, 0.8, '#54905a'], [8.3, 1.7, 2.3, 0.95, '#2f6e58'], [5.2, 1.2, 1.7, 0.8, '#5f9a55'], [3.2, 1.8, 2.1, 0.95, '#3a7a50'], [7.0, 0.5, 2.0, 0.7, '#4d8a4e'], [2.4, 0.6, 2.2, 0.7, '#33705a'], [6.9, 5.2, 2.2, 0.8, '#7f9a52'], [4.6, 4.5, 2.0, 0.6, '#6b9156']] as [number, number, number, number, string][]) {
    const q: P[] = [[d, y], [d - w, y - 0.32], [d - w, y - 0.32 - h], [d, y - h]]; poly(c, q, 0.85); line('rgba(214,222,196,0.75)', 0.045, [q[3], q[0], q[1]]);
  }
  // the framed prints beside the corner of the gate house
  rect('#8b9a45', -0.1, 1.5, 3.6, T);
  for (const [d, y] of [[0.78, 7.4], [0.78, 6.05], [-0.05, 7.4], [-0.05, 6.05]]) { rect('#c6cfa0', d - 0.02, d + 0.66, y - 0.05, y + 1.1); rect('#2f5f8e', d + 0.05, d + 0.59, y + 0.02, y + 1.03); dragonfly(g, X(d + 0.32), Y(y + 0.55), m * 0.42, r() * 6, '#7fb4d6'); }

  // ---- the tree: flared foot, two-tone trunk, fan of pale branches, drops of light along the crown
  poly('#2d6552', [[11.8, 0], [10.9, 0.5], [10.2, 1.5], [9.6, 2.6], [8.6, 2.2], [7.6, 0.6], [7.0, 0]]);
  const trunk = (c: string, a: P[], b: P[]) => poly(c, [...a, ...b.reverse()]);
  trunk('#6e3b2d', [[10.9, 0.35], [10.1, 1.4], [9.9, 3], [9.95, 5], [10.3, 6.6]], [[7.9, 0.35], [8.8, 1.5], [9.0, 3], [8.95, 5], [8.9, 6.4]]);
  trunk('#96523c', [[10.3, 0.5], [9.8, 1.6], [9.7, 3], [9.7, 5], [9.9, 6.2]], [[9.0, 0.5], [9.25, 1.6], [9.35, 3], [9.35, 5], [9.3, 6.2]]);
  for (const o of [0, 0.32, 0.92]) line('rgba(226,170,150,0.8)', 0.035, [[8.0 + o * 2.4, 0.35], [8.85 + o, 1.6], [9.02 + o * 0.9, 3], [8.98 + o * 0.95, 5], [8.95 + o * 1.3, 6.3]]);
  for (let i = 0; i < 46; i++) {
    const a = -1.15 + (i / 45) * 2.35, L = 1.4 + r() * 1.7, d0 = 9.4 + (r() - 0.5) * 0.5, y0 = 4.7 + r() * 1.4, k = (r() - 0.5) * 0.5, right = a < 0;
    const mid: P = [d0 + Math.sin(a) * L * 0.5 + k, y0 + Math.cos(a) * L * 0.5], end: P = [d0 + Math.sin(a) * L * 1.15, Math.min(8.3, y0 + Math.cos(a) * L)];
    line(right ? (i % 2 ? '#dcb4b0' : '#cfd6bc') : i % 2 ? '#a8664c' : '#7c4433', right ? 0.045 : 0.05, [[d0, y0], mid, end]);
  }
  for (let i = 0; i < 120; i++) { const a = -1.3 + r() * 2.7, q = 2.2 + r() * 1.1, d = 9.7 + Math.sin(a) * q * 1.15, y = 5.1 + Math.cos(a) * q; if (y > 8.45) continue; g.fillStyle = d > 9.4 ? 'rgba(232,216,170,0.9)' : 'rgba(206,220,180,0.9)'; g.beginPath(); g.ellipse(X(d), Y(y), 0.045 * m, 0.1 * m, 0, 0, 7); g.fill(); }
  // dragonflies: thick around the crown, fewer the further they get
  for (let i = 0; i < 62; i++) { const d = i < 14 ? 2.2 + r() * 6 : 8.6 + r() ** 1.5 * 11.6, y = i < 14 ? 5.4 + d * 0.22 + r() * 0.9 : 4.2 + r() * 2.9; dragonfly(g, X(d), Y(y), m * (0.4 + r() * 0.42), (r() - 0.5) * 0.9 + (r() < 0.12 ? 1.4 : 0), ['#4c86a6', '#5f9cb4', '#3f7599', '#78aabb'][i % 4]); }
  // the dancer in a rose disc between the windows
  { const x = X(5.75), y = Y(2.55), s = 0.72 * m; g.fillStyle = '#d99f9c'; g.beginPath(); g.ellipse(x, y, s * 0.92, s * 1.12, 0, 0, 7); g.fill(); g.fillStyle = '#7d5f6a'; g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.55); g.quadraticCurveTo(x + s * 0.3, y, x + s * 0.55, y + s * 1.35); g.lineTo(x - s * 0.5, y + s * 1.2); g.quadraticCurveTo(x - s * 0.05, y + s * 0.2, x - s * 0.1, y - s * 0.55); g.fill(); g.beginPath(); g.arc(x - s * 0.12, y - s * 0.72, s * 0.15, 0, 7); g.fill(); g.strokeStyle = '#7d5f6a'; g.lineWidth = 0.06 * m; g.beginPath(); g.moveTo(x + s * 0.55, y - s * 0.75); g.quadraticCurveTo(x + s * 0.3, y - s * 0.3, x, y - s * 0.35); g.quadraticCurveTo(x - s * 0.4, y - s * 0.3, x - s * 0.62, y - s * 0.05); g.stroke(); }

  // ---- the crowd along the foot, all in blues: students with bags, a teacher, someone waving
  const skins = ['#8fb3c6', '#6d93ad', '#b7cdd6'], tops = ['#2d6fa6', '#3f8fb8', '#d2e0e4', '#27486f', '#5fa8c4', '#1f3558', '#8fb9c9'], legs = ['#22304f', '#2d4a72', '#1b2338', '#4d7b9c'];
  const folk = (d: number, foot: number, h: number) => { person(g, X(d), Y(foot), m * h, skins[Math.floor(r() * 3)], tops[Math.floor(r() * 7)], legs[Math.floor(r() * 4)], r); if (r() < 0.4) { g.fillStyle = '#31507c'; g.fillRect(X(d) - m * h * 0.17, Y(foot + h * 0.8), m * h * 0.11, m * h * 0.3); } };
  for (let i = 0; i < 13; i++) folk(36.8 + i * 0.46 + r() * 0.2, 0.9 + r() * 0.5, 2.6 + r() * 0.9);
  for (let i = 0; i < 10; i++) folk(36.9 + i * 0.6 + r() * 0.3, 0.05, 2.3 + r() * 0.6);
  for (const [d, y, h] of [[35.9, 0.9, 1.7], [35.3, 0.35, 1.9], [33.4, 0.1, 2.35], [32.6, 0.3, 2.0], [31.7, 0.15, 2.1], [28.7, 0.75, 1.75], [27.7, 0.75, 1.8], [26.9, 0.7, 1.6], [26.2, 0.75, 1.7], [25.5, 0.7, 1.75], [24.9, 0.7, 1.8], [28.9, 0.05, 1.3], [27.4, 0.05, 1.25], [26.4, 0.05, 1.3], [24.2, 0.05, 1.2], [23.0, 0.05, 1.1]]) folk(d, y, h);
  { const x = X(25.0), y = Y(1.95); g.strokeStyle = '#3f8fb8'; g.lineWidth = 0.09 * m; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.75 * m, y - 0.32 * m); g.stroke(); }
}

function lettering(g: G, W: number): void {
  const m = W / MURAL_W, X = (d: number) => W - d * m, Y = (y: number) => (MURAL_H - y) * m;
  const year = (t: string, d: number, y: number, size: number, c: string, rot = 0) => { g.save(); g.translate(X(d), Y(y)); g.rotate(rot); g.font = `800 ${Math.round(size * m)}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; g.fillStyle = c; g.fillText(t, 0, 0); g.restore(); };
  year('2008', 17.6, 3.85, 0.85, 'rgba(236,224,190,0.72)', 0.03); year('2012', 27.0, 4.75, 1.1, 'rgba(214,190,184,0.5)'); year('2003', 3.6, 2.35, 0.55, 'rgba(176,206,158,0.6)', 0.05);
  g.font = `700 ${Math.round(0.23 * m)}px "Helvetica Neue", Arial, sans-serif`; g.fillStyle = 'rgba(248,232,214,0.85)'; g.fillText('Community Development', X(13.6), Y(2.42));
}

function inner(g: G, W: number, H: number): void {
  const r = rng(1972), m = W / INNER_W;
  const Y = (y: number) => H - y * m;
  // teal wash, lighter upward, with loose clusters of pale and darker tiles
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#7fb9c2'); bg.addColorStop(0.45, '#5fa3b2'); bg.addColorStop(1, '#4b8fa6');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const t = 18;
  for (let y = 0; y < H; y += t) for (let x = 0; x < W; x += t) { const v = Math.sin(x * 0.017 + 1.3) * Math.sin(y * 0.021 + 0.4) + r() * 1.1; if (v > 1.32) { g.fillStyle = `rgba(206,232,234,${0.35 + r() * 0.4})`; g.fillRect(x, y, t - 1, t - 1); } else if (r() < 0.16) { g.fillStyle = r() < 0.5 ? 'rgba(48,120,146,0.45)' : 'rgba(136,196,206,0.45)'; g.fillRect(x, y, t - 1, t - 1); } }
  // compass rose round the globe
  const cx = W * 0.52, cy = Y(6.65), R = 0.98 * m;
  g.fillStyle = '#c4553c'; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.75, cy + Math.sin(a) * R * 1.75); g.lineTo(cx + Math.cos(a + 0.42) * R * 0.8, cy + Math.sin(a + 0.42) * R * 0.8); g.lineTo(cx + Math.cos(a - 0.42) * R * 0.8, cy + Math.sin(a - 0.42) * R * 0.8); g.fill(); }
  g.fillStyle = '#2b4a78'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.fillStyle = '#d6dfe0'; g.beginPath(); g.arc(cx, cy, R * 0.86, 0, 7); g.fill();
  g.fillStyle = '#c4553c'; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 - Math.PI / 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 1.02, cy + Math.sin(a) * R * 1.02); g.lineTo(cx + Math.cos(a + 0.3) * R * 0.6, cy + Math.sin(a + 0.3) * R * 0.6); g.lineTo(cx + Math.cos(a - 0.3) * R * 0.6, cy + Math.sin(a - 0.3) * R * 0.6); g.fill(); }
  g.save(); g.beginPath(); g.arc(cx, cy, R * 0.62, 0, 7); g.clip();
  g.fillStyle = '#2f7898'; g.fillRect(cx - R, cy - R, R * 2, R * 2);
  g.fillStyle = '#b8803c'; for (const [x, y, w, h, a] of [[-0.12, -0.2, 0.3, 0.2, 0.3], [0.2, -0.12, 0.26, 0.14, -0.2], [0.1, 0.12, 0.1, 0.24, 0.1], [-0.3, 0.1, 0.12, 0.2, 0.5], [0.36, 0.26, 0.14, 0.08, 0.3]]) { g.beginPath(); g.ellipse(cx + x * R, cy + y * R, w * R, h * R, a, 0, 7); g.fill(); }
  g.restore();
  // graduates, greyscale, close together, with gowns, stoles and caps
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (W / n) + (r() - 0.5) * 16, h = m * (2.75 + r() * 0.35), foot = Y(0.25), v = 48 + Math.floor(r() * 74), w = m * (0.4 + r() * 0.08);
    const c = (k: number) => `rgb(${v + k},${v + k + 2},${v + k + 6})`;
    g.fillStyle = c(0); g.beginPath(); g.moveTo(x - w * 1.05, foot); g.quadraticCurveTo(x - w * 0.95, foot - h * 0.5, x - w * 0.62, foot - h * 0.78); g.lineTo(x + w * 0.62, foot - h * 0.78); g.quadraticCurveTo(x + w * 0.95, foot - h * 0.5, x + w * 1.05, foot); g.fill();
    g.fillStyle = c(-26); g.beginPath(); g.moveTo(x - w * 0.5, foot); g.lineTo(x - w * 0.12, foot - h * 0.76); g.lineTo(x + w * 0.16, foot - h * 0.76); g.lineTo(x + w * 0.44, foot); g.fill();
    g.strokeStyle = c(58); g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x - w * 0.6 + k * w * 0.4, foot - h * 0.7); g.quadraticCurveTo(x - w * 0.8 + k * w * 0.5, foot - h * 0.35, x - w * 0.9 + k * w * 0.6, foot); g.stroke(); }
    if (i % 3 === 1) { g.fillStyle = c(84); for (let k = 0; k < 26; k++) { g.beginPath(); g.arc(x + (r() - 0.5) * w * 1.3, foot - h * (0.08 + r() * 0.6), 2.4, 0, 7); g.fill(); } }
    g.fillStyle = c(70); g.beginPath(); g.moveTo(x - w * 0.34, foot - h * 0.78); g.lineTo(x - w * 0.08, foot - h * 0.42); g.lineTo(x + w * 0.02, foot - h * 0.44); g.lineTo(x - w * 0.12, foot - h * 0.79); g.fill();
    const hy = foot - h * 0.865, hr = m * 0.17;
    g.fillStyle = `rgb(${172 - (i % 4) * 14},${170 - (i % 4) * 14},${168 - (i % 4) * 14})`; g.beginPath(); g.ellipse(x, hy, hr * 0.8, hr, 0, 0, 7); g.fill();
    g.fillStyle = '#26282c'; if (i % 2) { g.beginPath(); g.ellipse(x - hr * 0.1, hy + hr * 0.2, hr * 1.05, hr * 1.35, 0, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(x + hr * 0.7, hy); g.lineTo(x - hr * 0.8, hy); g.fill(); }
    g.fillStyle = '#141518'; g.beginPath(); g.moveTo(x - hr * 1.6, hy - hr * 0.95); g.lineTo(x + hr * 0.1, hy - hr * 1.5); g.lineTo(x + hr * 1.6, hy - hr * 0.95); g.lineTo(x, hy - hr * 0.5); g.fill();
    g.fillStyle = '#6f747b'; g.beginPath(); g.moveTo(x - hr * 0.2, hy + hr * 0.1); g.lineTo(x + hr * 0.3, hy + hr * 0.1); g.lineTo(x + hr * 0.1, hy + hr * 0.45); g.fill();
  }
}

function motto(g: G, W: number, H: number): void {
  const m = W / INNER_W;
  g.fillStyle = 'rgba(70,58,52,0.88)'; g.font = `600 ${Math.round(m * 0.36)}px "Rockwell", "Courier New", Georgia, serif`;
  ['Perseverance through Faith', 'Excellence through Dedication', 'Service through Humility'].forEach((s, i) => g.fillText(s, m * 0.3, H - 6.95 * m + i * m * 0.46));
}
