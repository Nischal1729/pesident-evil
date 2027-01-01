/** Sound files read, measured and drawn in Node (ffmpeg and ImageMagick do the formats). Nothing here plays anything. */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

export const SR = 44100;
export const db = (v) => 10 ** (v / 20);

/** mono samples of a file; of a raw recording by its id: load(source(dir, id)) */
export function load(file, a = 0, b = null) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status) throw new Error(String(r.stderr));
  const x = Float64Array.from(new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length >> 2));
  return x.slice(Math.round(a * SR), b === null ? undefined : Math.round(b * SR));
}
export function source(raw, id) { const d = path.join(raw, String(id)); return path.join(d, readdirSync(d).filter((f) => f !== 'meta.json' && !f.startsWith('.')).sort()[0]); }

/** in place, length a power of two */
export function fft(re, im, inv = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let L = 2; L <= n; L <<= 1) {
    const a = ((inv ? 2 : -2) * Math.PI) / L, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += L) {
      let c = 1, s = 0;
      for (let k = 0, h = L >> 1; k < h; k++) {
        const p = i + k, q = p + h, xr = re[q] * c - im[q] * s, xi = re[q] * s + im[q] * c;
        re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
        const t = c * wr - s * wi; s = c * wi + s * wr; c = t;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

/** mean power spectrum (Hann, half overlap) */
export function psd(x, n = 4096) {
  const P = new Float64Array(n / 2), w = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)); let k = 0;
  for (let i = 0; i + n <= x.length; i += n / 2, k++) { const re = new Float64Array(n), im = new Float64Array(n); for (let j = 0; j < n; j++) re[j] = x[i + j] * w[j]; fft(re, im); for (let j = 0; j < n / 2; j++) P[j] += re[j] ** 2 + im[j] ** 2; }
  return P.map((v) => v / Math.max(1, k) / (n * n * 0.1));
}
/** level in dB per third of an octave from 50 Hz, whole at 0 dB */
export function thirds(x, n = 4096) {
  const P = psd(x, n), out = []; let sum = 0;
  for (const v of P) sum += v;
  for (let f = 50; f < 16000; f *= 2 ** (1 / 3)) { let s = 0; for (let i = Math.max(1, Math.floor((f / 2 ** (1 / 6)) * n / SR)); i <= (f * 2 ** (1 / 6) * n) / SR; i++) s += P[i]; out.push([Math.round(f), +(10 * Math.log10(s / sum + 1e-12)).toFixed(1)]); }
  return out;
}
export const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
export const peak = (x) => { let m = 0; for (const v of x) if (Math.abs(v) > m) m = Math.abs(v); return m; };

/** spectrogram on a log frequency axis with the level curve under it; a line every second and at 100, 1000, 10 000 Hz */
export function picture(x, out, { w = 1400, h = 420, lo = 30, hi = 14000, range = 72, n = 4096 } = {}) {
  const H = h + 90, px = Buffer.alloc(w * H * 3), win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)), S = [], lev = []; let top = -200;
  for (let c = 0; c < w; c++) {
    const at = Math.round((c / w) * x.length) - n / 2, re = new Float64Array(n), im = new Float64Array(n); let e = 0;
    for (let j = 0; j < n; j++) { const v = x[at + j] ?? 0; re[j] = v * win[j]; }
    const m = Math.max(1, Math.round(x.length / w / 2)); for (let j = -m; j < m; j++) { const v = x[at + n / 2 + j] ?? 0; e = Math.max(e, Math.abs(v)); } lev.push(e);
    fft(re, im); const col = [];
    for (let r = 0; r < h; r++) { const f0 = lo * (hi / lo) ** (r / h), f1 = lo * (hi / lo) ** ((r + 1) / h), i0 = Math.round(f0 * n / SR), i1 = Math.max(i0 + 1, Math.round(f1 * n / SR)); let s = 0; for (let i = i0; i < i1; i++) s = Math.max(s, re[i] ** 2 + im[i] ** 2); const v = 10 * Math.log10(s + 1e-12); col.push(v); if (v > top) top = v; }
    S.push(col);
  }
  const set = (X, Y, r, g, b) => { const o = (Y * w + X) * 3; px[o] = r; px[o + 1] = g; px[o + 2] = b; };
  for (let c = 0; c < w; c++) {
    for (let r = 0; r < h; r++) { const k = Math.max(0, Math.min(1, 1 + (S[c][r] - top) / range)); set(c, h - 1 - r, 255 * Math.min(1, k * 1.9), 255 * Math.max(0, k * 1.7 - 0.55), 255 * (k < 0.5 ? k * 0.9 : Math.max(0, k * 2.6 - 1.7) + 0.1)); }
    const pk = Math.min(1, lev[c]); for (let r = 0; r < 84 * pk; r++) set(c, H - 1 - r, 120, 220, 160);
    for (const f of [100, 1000, 10000]) { const r = Math.floor((h * Math.log(f / lo)) / Math.log(hi / lo)); if (c % 8 < 2) set(c, h - 1 - r, 180, 180, 180); }
  }
  for (let s = 1; s < x.length / SR; s++) { const X = Math.floor((s * SR * w) / x.length); for (let r = 0; r < h; r += 6) set(X, r, 90, 140, 255); }
  execFileSync('magick', ['-size', `${w}x${H}`, '-depth', '8', 'rgb:-', out], { input: px, maxBuffer: 1 << 28 });
}
