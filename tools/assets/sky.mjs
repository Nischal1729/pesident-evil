/**
 * Photographed skies → game textures. Reads Radiance .hdr files (Poly Haven "puresky", CC0), keeps the upper hemisphere,
 * turns the brightest direction to the middle of the image, tames the sun disc (the game lights the scene itself),
 * scales the picture so that a flat ground would receive irradiance π, and writes a WebP with a 1/2.4 gamma (range 0..5).
 *
 *   node tools/assets/sky.mjs <in.hdr> <out.webp> [quality] [width]
 */
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [src, out, quality = '82', width = '4096'] = process.argv.slice(2);
const buf = readFileSync(src);
let p = 0;
const line = () => { let s = ''; while (buf[p] !== 10) s += String.fromCharCode(buf[p++]); p++; return s; };
let l; do l = line(); while (l !== '');
const [, h, , w] = line().split(' ').map(Number);
const H = h / 2; // upper hemisphere
const img = new Float32Array(w * H * 3), row = new Uint8Array(w * 4);
for (let y = 0; y < H; y++) {
  p += 4; // new RLE header: 2 2 hi lo
  for (let c = 0; c < 4; c++) for (let x = 0; x < w;) {
    let n = buf[p++];
    if (n > 128) { n -= 128; const v = buf[p++]; while (n--) row[c * w + x++] = v; } else while (n--) row[c * w + x++] = buf[p++];
  }
  for (let x = 0; x < w; x++) { const e = row[3 * w + x]; if (e) { const f = 2 ** (e - 136); for (let c = 0; c < 3; c++) img[(y * w + x) * 3 + c] = row[c * w + x] * f; } }
}
const lum = (i) => img[i] * 0.2126 + img[i + 1] * 0.7152 + img[i + 2] * 0.0722;
const elev = (y) => (1 - (y + 0.5) / H) * Math.PI / 2;
const mean = () => { // cosine-weighted average radiance = irradiance / π on flat ground
  const m = [0, 0, 0]; let W = 0;
  for (let y = 0; y < H; y += 2) { const e = elev(y), k = Math.sin(e) * Math.cos(e); for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 3; for (let c = 0; c < 3; c++) m[c] += img[i + c] * k; W += k; } }
  return m.map((v) => v / W);
};
// brightest direction on a coarse grid
const B = 32; let best = -1, bx = 0, by = 0;
for (let y = 0; y < H; y += B) for (let x = 0; x < w; x += B) { let s = 0; for (let j = 0; j < B; j += 4) for (let k = 0; k < B; k += 4) s += lum(((y + j) * w + x + k) * 3); if (s > best) { best = s; bx = x + B / 2; by = y + B / 2; } }
// clamp the sun softly: everything above 3.2× the average is compressed towards 5×
const m0 = mean(), L0 = m0[0] * 0.2126 + m0[1] * 0.7152 + m0[2] * 0.0722;
for (let k = 0; k < 2; k++) { // twice: the average drops once the disc is gone
  const a = mean(), A = a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722, knee = 3 * A, top = 4.8 * A;
  for (let i = 0; i < img.length; i += 3) { const L = lum(i); if (L > knee) { const t = knee + (top - knee) * (1 - Math.exp(-(L - knee) / (top - knee))), s = t / L; for (let c = 0; c < 3; c++) img[i + c] = t * 0.35 + 0.65 * img[i + c] * s; } }
}
const m = mean(), L = m[0] * 0.2126 + m[1] * 0.7152 + m[2] * 0.0722;
const W2 = Number(width), H2 = W2 / 4, sx = w / W2, sy = H / H2;
const rgb = Buffer.alloc(W2 * H2 * 3);
for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) for (let c = 0; c < 3; c++) {
  let s = 0, n = 0;
  for (let j = 0; j < sy; j++) for (let k = 0; k < sx; k++) { const X = (Math.floor(x * sx) + k + bx - w / 2 + 2 * w) % w, Y = Math.floor(y * sy) + j; s += img[(Y * w + X) * 3 + c]; n++; }
  rgb[(y * W2 + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(255 * Math.pow(Math.min(1, s / n / L / 5), 1 / 2.4))));
}
const tmp = out + '.ppm';
writeFileSync(tmp, Buffer.concat([Buffer.from(`P6\n${W2} ${H2}\n255\n`), rgb]));
execFileSync('cwebp', ['-quiet', '-q', quality, '-m', '6', '-sharp_yuv', tmp, '-o', out]);
if (!process.env.KEEP) rmSync(tmp);
console.log(`${src}: sun elevation ${(elev(by) * 180 / Math.PI).toFixed(1)}°, average radiance ${L0.toFixed(3)} → ${L.toFixed(3)}, colour ${m.map((v) => (v / L).toFixed(3)).join(' ')}, horizon ${[0, 1, 2].map((c) => { let s = 0; for (let x = 0; x < w; x += 4) s += img[((H - 20) * w + x) * 3 + c]; return (s / (w / 4) / L).toFixed(2); }).join(' ')}`);
