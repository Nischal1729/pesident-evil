import * as THREE from 'three';
import { rng } from './geom';

/**
 * The two paintings on the gate building, drawn from the 2026 campus videos (gate walk of March 2026, monsoon tour):
 *  outer  the long relief wall along the forecourt, painted end to gate end: teal collage with the yellow bus and a
 *         crowd, ochre / rust panels with "2008" over a salmon field, then the dark green forest with pale lilac roots
 *         round the windows next to the pillar;
 *  inner  the campus-facing side of the tower: teal pixel tiles, compass rose round a globe between the windows, the
 *         three-line motto, and a frieze of graduates in greyscale along the foot.
 * One texture (one draw call) for both.
 */
type G = CanvasRenderingContext2D;
type UV = [number, number, number, number];
export const MURAL_W = 29.7, MURAL_H = 8.6; // metres of the outer wall
export const INNER_W = 8.9, INNER_H = 11.0;
const CW = 2048, OH = 600, IW = 728, IH = 900, CH = OH + 8 + IH;

export function muralTexture(): { tex: THREE.CanvasTexture; outer: UV; inner: UV } {
  const cv = document.createElement('canvas');
  cv.width = CW; cv.height = CH;
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  const clip = (x: number, y: number, w: number, h: number, f: (g: G, w: number, h: number) => void) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(g, w, h); g.restore(); };
  clip(0, 0, CW, OH, outer); brushwork(g, 0, 0, CW, OH, 30000, 5, 0.3);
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

function outer(g: G, W: number, H: number): void {
  const r = rng(2008), m = W / MURAL_W; // pixels per metre; x runs from the far (east) end to the gate pillar
  const X = (fromGate: number) => W - fromGate * m, Y = (y: number) => H - y * m;
  // ---- teal collage at the far end
  let bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#a3c3bf'); bg.addColorStop(0.55, '#6f9fa5'); bg.addColorStop(1, '#4e7f88');
  g.fillStyle = bg; g.fillRect(0, 0, X(19.4) + 4, H);
  for (let i = 0; i < 130; i++) { const s = 10 + r() * 34; g.fillStyle = ['rgba(214,238,236,0.45)', 'rgba(34,96,120,0.35)', 'rgba(110,190,200,0.5)', 'rgba(240,248,240,0.3)'][i % 4]; g.fillRect(Math.floor(r() * X(19.4) / 14) * 14, Math.floor(r() * H / 14) * 14, s, s); }
  // the yellow bus, front corner cut by the end of the wall
  { const x1 = X(25.6), y0 = Y(0.5), y1 = Y(6.0);
    g.fillStyle = '#cfae48'; g.beginPath(); g.moveTo(0, y1 + 30); g.quadraticCurveTo(x1 - 60, y1 - 16, x1, y1 + 50); g.lineTo(x1 + 18, y0); g.lineTo(0, y0); g.fill();
    g.fillStyle = '#20262c'; g.beginPath(); g.moveTo(0, y1 + 62); g.lineTo(x1 - 34, y1 + 58); g.quadraticCurveTo(x1 - 6, y1 + 120, x1 - 8, Y(2.9)); g.lineTo(0, Y(2.7)); g.fill();
    g.fillStyle = 'rgba(170,205,214,0.35)'; g.beginPath(); g.moveTo(24, y1 + 70); g.lineTo(90, y1 + 66); g.lineTo(40, Y(2.9)); g.lineTo(0, Y(2.9)); g.fill();
    g.strokeStyle = '#1d1d1f'; g.lineWidth = 7; for (const y of [2.2, 1.75]) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(x1 + 6, Y(y - 0.06)); g.stroke(); }
    g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(x1 - 40, Y(1.25), 22, 0, 7); g.fill(); g.strokeStyle = '#33291a'; g.lineWidth = 3; g.stroke(); }
  // the crowd
  const tops = ['#3d5876', '#a8705c', '#4f8f8a', '#c4ae84', '#6f4a58', '#d2d2c6', '#35606e', '#7f9f8c', '#4a7f9a'];
  for (let k = 0; k < 2; k++) for (let i = 0; i < (k ? 9 : 12); i++) person(g, X(25.0) + (i + r() * 0.8) * (k ? 44 : 33) + k * 9, Y(k ? 0.3 : 1.2) + r() * 16, m * (2.2 + r() * 0.9), ['#b98058', '#8e5a3a', '#d3a07a'][i % 3], tops[Math.floor(r() * tops.length)], ['#23304a', '#3b3b42', '#5a4a3a'][i % 3], r);
  for (let i = 0; i < 26; i++) { const x = X(24.5) + r() * (X(19.6) - X(24.5)), y = Y(3.4 + r() * 4.6), s = 14 + r() * 26; g.strokeStyle = `rgba(24,64,84,${0.35 + r() * 0.3})`; g.lineWidth = 2; g.strokeRect(x, y, s, s * (0.6 + r())); }
  // ---- ochre and rust panels over the salmon field
  const a = X(19.4), b = X(10.6), mid = X(15.4), foot = Y(3.75);
  bg = g.createLinearGradient(a, 0, mid, H); bg.addColorStop(0, '#a98452'); bg.addColorStop(1, '#8f7446'); g.fillStyle = bg; g.fillRect(a, 0, mid - a, H);
  bg = g.createLinearGradient(mid, 0, b, 0); bg.addColorStop(0, '#9c3f2d'); bg.addColorStop(0.6, '#a94934'); bg.addColorStop(1, '#8a4a38'); g.fillStyle = bg; g.fillRect(mid, 0, b - mid + 4, H);
  g.fillStyle = 'rgba(178,160,82,0.6)'; g.beginPath(); g.ellipse(a + 120, Y(4.7), 150, 60, 0.1, 0, 7); g.fill();
  g.fillStyle = 'rgba(214,176,110,0.45)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(a + 30 + r() * 250, Y(5 + r() * 3), 24 + r() * 60, 14 + r() * 40, r(), 0, 7); g.fill(); }
  // carved line figures on the rust panel
  g.strokeStyle = 'rgba(226,150,112,0.5)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = mid + 60 + i * 74, y = Y(5.0), h = 120 + r() * 26;
    g.beginPath(); g.arc(x, y - h, 13, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(x, y - h + 13); g.quadraticCurveTo(x + 10, y - h * 0.5, x - 4, y - h * 0.42); g.lineTo(x - 22, y); g.moveTo(x - 4, y - h * 0.42); g.lineTo(x + 24, y - 6); g.moveTo(x + 2, y - h * 0.8); g.quadraticCurveTo(x - 38, y - h * 0.86, x - 34, y - h * 1.1); g.moveTo(x + 2, y - h * 0.8); g.quadraticCurveTo(x + 40, y - h * 0.7, x + 36, y - h * 0.95); g.stroke();
  }
  // salmon field with darker roots creeping in from the tree
  bg = g.createLinearGradient(0, foot, 0, H); bg.addColorStop(0, '#cf9770'); bg.addColorStop(1, '#bb8463');
  g.fillStyle = bg; g.beginPath(); g.moveTo(a, foot - 16); g.quadraticCurveTo(mid, foot + 22, b + 8, foot - 8); g.lineTo(b + 8, H); g.lineTo(a, H); g.fill();
  // ---- forest by the gate
  const f0 = X(10.9), root = X(8.4);
  bg = g.createLinearGradient(f0, 0, W, H); bg.addColorStop(0, '#66907a'); bg.addColorStop(0.45, '#3f6f60'); bg.addColorStop(1, '#2f5a50');
  g.fillStyle = bg; g.beginPath(); g.moveTo(f0 + 26, 0); g.quadraticCurveTo(f0 - 24, H * 0.45, f0 + 6, H); g.lineTo(W, H); g.lineTo(W, 0); g.fill();
  // slanting fields of lighter green and ochre
  for (const [x, y, w, h, c] of [[9.6, 8.4, 2.6, 1.0, '#8a9a45'], [8.6, 6.9, 3.2, 1.1, '#5f8f4a'], [6.0, 8.2, 3.0, 0.9, '#3f7d58'], [5.8, 3.6, 3.4, 0.9, '#5a9a58'], [3.2, 2.1, 3.0, 0.8, '#3c7a4a'], [9.0, 1.4, 2.4, 0.8, '#497f46']] as [number, number, number, number, string][]) {
    g.fillStyle = c; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x - w), Y(y - 0.7)); g.lineTo(X(x - w), Y(y - 0.7 - h)); g.lineTo(X(x), Y(y - h)); g.fill(); g.globalAlpha = 1;
  }
  // the pale trunk and its roots
  const limb = (pts: number[][], w0: number, w1: number, c: string) => { for (let i = 1; i < pts.length; i++) { const t = i / (pts.length - 1); g.strokeStyle = c; g.lineWidth = w0 + (w1 - w0) * t; g.lineCap = 'round'; g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke(); } };
  const curve = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) => Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return [u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2]; });
  for (const [c, dx] of [['#8a6f68', 7], ['#d3b0a6', 0]] as [string, number][]) {
    limb(curve(root + dx, Y(8.8), root - 34 + dx, Y(5.4), root + 14 + dx, Y(3.0)), 62, 44, c);
    limb(curve(root + dx, Y(3.6), root - 40 + dx, Y(1.6), root - 150 + dx, Y(0.3)), 34, 8, c);
    limb(curve(root + 6 + dx, Y(3.2), root + 26 + dx, Y(1.5), root + 6 + dx, Y(0)), 36, 14, c);
    limb(curve(root + 12 + dx, Y(3.4), root + 90 + dx, Y(2.2), root + 150 + dx, Y(0.3)), 30, 7, c);
    limb(curve(root + 6 + dx, Y(4.6), root + 100 + dx, Y(4.4), root + 210 + dx, Y(5.4)), 24, 6, c);
    limb(curve(root - 8 + dx, Y(5.4), root - 90 + dx, Y(4.8), root - 170 + dx, Y(4.4)), 20, 5, c);
    limb(curve(root + dx, Y(7.0), root + 70 + dx, Y(7.6), root + 120 + dx, Y(8.7)), 26, 14, c);
  }
  for (let i = 0; i < 70; i++) { const x = X(10.8 * r()), y = Y(8.6 * r()), l = 40 + r() * 170; g.strokeStyle = ['rgba(120,164,178,0.5)', 'rgba(196,208,190,0.45)', 'rgba(38,84,92,0.5)', 'rgba(140,166,110,0.5)', 'rgba(182,140,120,0.4)'][i % 5]; g.lineWidth = 2 + r() * 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 50, y + l * 0.5, x + (r() - 0.5) * 40, y + l); g.stroke(); }
  // the dancer in a pale disc
  { const x = X(9.3), y = Y(4.3); g.translate(x, y); g.scale(1.5, 1.5); g.translate(-x, -y); g.fillStyle = 'rgba(232,190,172,0.8)'; g.beginPath(); g.ellipse(x, y, 40, 62, 0.15, 0, 7); g.fill(); g.fillStyle = '#eee8da'; g.beginPath(); g.moveTo(x - 8, y - 46); g.quadraticCurveTo(x + 24, y - 6, x - 10, y + 54); g.quadraticCurveTo(x - 24, y, x - 8, y - 46); g.fill(); g.fillStyle = '#4a2c22'; g.beginPath(); g.arc(x - 2, y - 52, 9, 0, 7); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
  // blue flowers hanging from the top edge, slim leaves
  for (let i = 0; i < 26; i++) { const x = X(11.6) + r() * m * 11, l = 20 + r() * 90; g.strokeStyle = 'rgba(52,84,120,0.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 8, l * 0.6, x - 4, l); g.stroke(); g.fillStyle = ['#5b8fc4', '#7fb0d6', '#3f6fae'][i % 3]; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x - 4 + (r() - 0.5) * 18, l + (r() - 0.5) * 16, 9, 4, r() * 3, 0, 7); g.fill(); } }
  for (let i = 0; i < 150; i++) { g.fillStyle = ['rgba(140,176,92,0.7)', 'rgba(26,66,48,0.7)', 'rgba(92,146,86,0.7)'][i % 3]; g.beginPath(); g.ellipse(X(10.4 * r()), Y(r() * 8.6), 5 + r() * 12, 2 + r() * 4, r() * 3, 0, 7); g.fill(); }
}

function lettering(g: G, W: number): void {
  const m = W / MURAL_W, X = (d: number) => W - d * m, Y = (y: number) => (MURAL_H - y) * m;
  g.save(); g.translate(X(18.3), Y(6.1)); g.rotate(0.06); g.font = '800 92px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; g.fillStyle = 'rgba(232,220,192,0.6)'; g.fillText('2008', 0, 0); g.restore();
  g.font = '700 17px "Helvetica Neue", Arial, sans-serif'; g.fillStyle = 'rgba(248,232,214,0.85)'; g.fillText('Community Development', X(10.6) - 214, Y(3.75) - 26);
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
