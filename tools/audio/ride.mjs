/**
 * The sounds of the vehicles: cuts single explosions, kicks, horns and scraping metal out of the recordings, writes
 * public/audio/ride.bin + ride.json, and measures what src/audio/rideCore.ts makes of them. Nothing is ever played.
 *
 *   node tools/audio/ride.mjs --raw media/_downloads/fs           build the pack (and add its uses to docs/AUDIO_CREDITS.md)
 *   node tools/audio/ride.mjs --hear media/out/snd                render test drives to wav + pictures, print their levels
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SR, db, load, peak, picture, rms, source, thirds } from './dsp.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const OUT = path.join(ROOT, 'public/audio');

/** which explosions: recording, seconds, firings per second at both ends, longest piece, how many to keep */
const GRAINS = {
  // an auto rickshaw standing with its engine on, two metres away: every explosion is heard to its end
  idle: { parts: [[353664, 87.5, 96, 8.3, 8]], most: 0.112, keep: 22, hp: 55, hs: -1 },
  // one that pulls away at full throttle
  pull: { parts: [[261065, 9, 12.1, 31, 59], [261065, 7, 8.6, 31, 45]], most: 0.034, least: 0.019, keep: 40, hp: 70, same: 1.75, own: 0.55 },
  // a 350 single that pulls away, from across the street: the treble the street took comes back
  thump: { parts: [[451461, 2.75, 4.3, 12, 14], [451461, 4.65, 6.6, 13, 13.5]], most: 0.072, keep: 26, hp: 42, hs: 9, same: 1.45, own: 0.55 },
};
const CLIPS = {
  // the lever and the turns of the crank it gives
  kick: [[261065, 1.765, 2.52, { hp: 70, fo: 0.2 }], [261065, 2.55, 3.28, { hp: 70, fo: 0.15 }]],
  horn_scooter: [[451321, 0.945, 1.42, { hp: 220, fo: 0.08 }]],
  horn_bike: [[451319, 0.082, 0.74, { hp: 260, fo: 0.05 }]],
  horn_big: [[451320, 2.49, 3.16, { hp: 180, fo: 0.06 }]],
};
const SCRAPE = [[203139, 1.28, 1.7], [203139, 2.36, 2.62], [203139, 2.84, 3.12], [203139, 3.34, 3.56], [203139, 3.87, 4.02], [383828, 1.72, 2.1], [383828, 2.3, 2.75]];
export const USED = { 353664: 'ride engines (idle)', 261065: 'ride engines (pull), kick', 451461: 'ride engines (thump)', 451321: 'horn_scooter', 451319: 'horn_bike', 451320: 'horn_big', 203139: 'scrape', 383828: 'scrape' };

function hp(x, f, n = 2) { const k = Math.exp((-2 * Math.PI * f) / SR); let y = x; for (; n; n--) { const o = new Float64Array(x.length); let a = 0, p = 0; for (let i = 0; i < x.length; i++) { a = k * (a + y[i] - p); p = y[i]; o[i] = a; } y = o; } return y; }
function shelf(x, f, g) { const k = 1 - Math.exp((-2 * Math.PI * f) / SR), y = new Float64Array(x.length); let l = 0; for (let i = 0; i < x.length; i++) { l += k * (x[i] - l); y[i] = l + (x[i] - l) * db(g); } return y; }
/** where each explosion begins: a jump of the level near the place where the next one is due */
export function explosions(x, f0, f1) {
  const e = new Float64Array(x.length), k = 1 / (0.0012 * SR), w = Math.round(0.003 * SR); let s = 0;
  for (let i = 0; i < x.length; i++) { s += (Math.abs(x[i]) - s) * k; e[i] = s; }
  const on = (i) => Math.log((e[i + w] + 1e-5) / (e[i - 2] + 1e-5)) + 0.6 * Math.log(e[i + w] + 1e-5), out = []; let T = SR / f0, best = -99, at = 0;
  for (let i = w; i < T * 1.2; i += 4) if (on(i) > best) { best = on(i); at = i; }
  while (at + T * 1.5 < x.length) {
    out.push(at); T = 0.6 * T + (0.4 * SR) / (f0 + ((f1 - f0) * at) / x.length); let b = -99, n = 0;
    for (let i = Math.round(at + T * 0.72); i < at + T * 1.3 && i + w < x.length; i += 2) { const v = on(i) - (1.2 * Math.abs(i - at - T)) / T; if (v > b) { b = v; n = i; } }
    T = 0.7 * T + 0.3 * (n - at); at = n;
  }
  return out;
}
function grains(raw, S) {
  const all = [];
  for (const [id, a, b, f0, f1] of S.parts) {
    let x = hp(load(source(raw, id), a, b), S.hp); if (S.hs) x = shelf(x, 900, S.hs);
    const on = explosions(x, f0, f1), pre = Math.round(0.0016 * SR);
    on.slice(0, -1).forEach((o, i) => {
      const L = Math.min(on[i + 1] - o - 20, Math.round(S.most * SR)); if (L < (S.least ?? 0.04) * SR || o < pre) return;
      const g = x.slice(o - pre, o + L), fo = Math.round(L * 0.45); for (let j = 0; j < pre; j++) g[j] *= j / pre; for (let j = 0; j < fo; j++) g[g.length - 1 - j] *= (j / fo) ** 1.3;
      all.push({ g, e: rms(g, 0, Math.min(g.length, Math.round(0.018 * SR))), head: peak(g.slice(0, Math.round(0.008 * SR))), tail: rms(g, Math.round(g.length * 0.6)) });
    });
  }
  // the clear ones: loud at the start against what is left at the end; then levelled, with a third of their own differences kept
  const e = all.map((q) => q.e).sort((p, q) => p - q)[all.length >> 1];
  const best = all.filter((q) => q.e > e * 0.45 && q.e < e * 2.6).sort((p, q) => q.head / q.tail - p.head / p.tail).slice(0, S.keep).map((q) => q.g.map((v) => (v / q.e) * (q.e / e) ** 0.33 * 0.2));
  return together(best, S.same ?? 1.35, S.own ?? 0.75);
}
/**
 * An engine has a pitch because its explosions are alike. Cut by their loudness they start up to a millisecond apart, which
 * would turn the pitch into noise: here each is moved to where it fits the mean of all best, and what they have in common is
 * made stronger (`same`) than what each has of its own (`own`).
 */
function together(list, same, own) {
  const L = Math.max(...list.map((g) => g.length)), M = Math.round(0.0025 * SR); let mean = Float64Array.from({ length: L }, (_, i) => list[0][i] ?? 0), at = list.map(() => 0);
  const low = (x) => { let a = 0, b = 0; return x.map((v) => { a += 0.16 * (v - a); b += 0.16 * (a - b); return b; }); }, soft = list.map(low);
  for (let round = 0; round < 8; round++) {
    const m = low(mean), N = Math.round(0.02 * SR);
    at = soft.map((g) => { let b = -1e9, k = 0; for (let d = -M; d <= M; d++) { let s = 0, e = 1e-9; for (let i = 0; i < N; i++) { const v = g[i + d] ?? 0; s += v * m[i]; e += v * v; } s /= Math.sqrt(e); if (s > b) { b = s; k = d; } } return k; });
    mean = new Float64Array(L); const n = new Float64Array(L); list.forEach((g, q) => { for (let i = 0; i < L; i++) { const v = g[i + at[q]]; if (v !== undefined) { mean[i] += v; n[i]++; } } }); mean = mean.map((v, i) => v / Math.max(1, n[i], list.length * 0.35));
  }
  const share = rms(mean, 0, 900) / Math.sqrt(list.reduce((s, g) => s + rms(g, 0, 900) ** 2, 0) / list.length);
  console.log('   alike:', share.toFixed(2), 'moved by', at.map((d) => ((d / SR) * 1000).toFixed(1)).join(' '));
  return list.map((g, q) => { const o = new Float64Array(g.length); for (let i = 0; i < o.length; i++) { const v = g[i + at[q]] ?? 0, m = mean[i] ?? 0; o[i] = m * same + (v - m) * own; } const fi = 60, fo = Math.round(g.length * 0.3); for (let i = 0; i < fi; i++) o[i] *= i / fi; for (let i = 0; i < fo; i++) o[o.length - 1 - i] *= i / fo; return o; });
}
const mp3 = (x, kb) => { mkdirSync(path.join(ROOT, 'media/scratch'), { recursive: true }); const f = path.join(ROOT, 'media/scratch/ride.mp3'); execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', kb + 'k', '-write_xing', '0', '-id3v2_version', '0', '-bitexact', f], { input: Buffer.from(Float32Array.from(x).buffer) }); return readFileSync(f); };
/** level of the loudest 80 ms as the other packs have it */
function loud(x) { const y = hp(x, 120, 1), n = Math.min(y.length, Math.round(0.08 * SR)); let s = 0, m = 0; for (let i = 0; i < y.length; i++) { s += y[i] ** 2 - (i >= n ? y[i - n] ** 2 : 0); if (i >= n - 1) m = Math.max(m, s); } return Math.sqrt(m / n) + 1e-9; }
const level = (x, lufs) => { const g = db(lufs) / loud(x); return x.map((v) => { const y = v * g, a = Math.abs(y); return a < 0.7 ? y : Math.sign(y) * (0.7 + 0.23 * Math.tanh((a - 0.7) / 0.23)); }); };

function build(raw) {
  const blob = [], clips = {}, at = {}; let n = 0;
  const add = (name, x, kb) => { const b = mp3(x, kb); (clips[name] ??= []).push([n, b.length, +(x.length / SR).toFixed(3), 0.0251]); blob.push(b); n += b.length; return b.length; };
  const row = (name, list, kb) => {
    const gap = Math.round(0.006 * SR), lead = Math.round(0.02 * SR), x = new Float64Array(lead + list.reduce((s, g) => s + g.length + gap, 0)); let p = lead; at[name] = [];
    x[0] = 0.5; x[1] = -0.5; // a tick to find the beginning by, whatever the decoder puts in front
    for (const g of list) { x.set(g, p); at[name].push([p - 0, g.length]); p += g.length + gap; }
    console.log(name, list.length, 'pieces', (x.length / SR).toFixed(2), 's', (add('grain_' + name, x, kb) / 1024).toFixed(1), 'KB, peak', peak(x).toFixed(2));
  };
  for (const [k, S] of Object.entries(GRAINS)) row(k, grains(raw, S), 96);
  row('scrape', SCRAPE.flatMap(([id, a, b]) => {
    // pieces of 0.15 s, all equally loud
    const x = hp(load(source(raw, id), a, b), 260), L = Math.round(0.15 * SR), o = [];
    for (let i = 0; i + L <= x.length; i += Math.round(L * 0.8)) { const g = x.slice(i, i + L), e = rms(g); o.push(g.map((v, j) => (v / e) * 0.11 * Math.min(1, j / 900) * Math.min(1, (L - j) / 2400))); }
    return o;
  }), 80);
  for (const [k, list] of Object.entries(CLIPS)) for (const [id, a, b, o] of list) { let x = hp(load(source(raw, id), a, b), o.hp); const fo = Math.round(o.fo * SR), fi = 90; x = x.map((v, i) => v * Math.min(1, i / fi) * Math.min(1, (x.length - i) / fo)); console.log(k, (x.length / SR).toFixed(2), 's', (add(k, level(x, -16), 80) / 1024).toFixed(1), 'KB'); }
  const all = Buffer.concat(blob), v = createHash('sha1').update(all).digest('hex').slice(0, 10);
  writeFileSync(path.join(OUT, 'ride.bin'), all); writeFileSync(path.join(OUT, 'ride.json'), JSON.stringify({ v, clips, grains: at }));
  console.log('ride pack', (all.length / 1024).toFixed(0), 'KB');
  const md = path.join(ROOT, 'docs/AUDIO_CREDITS.md'); let t = readFileSync(md, 'utf8');
  for (const [id, use] of Object.entries(USED)) t = t.split('\n').map((l) => (l.includes(`/s/${id}/)`) && !l.includes(use) ? l.replace(/ \|$/, `, ${use} |`) : l)).join('\n');
  writeFileSync(md, t);
  writeFileSync(path.join(ROOT, 'tools/audio/ride_used.json'), JSON.stringify(USED, null, 1) + '\n');
}

/** how much of it is a tone while the revs change: each explosion against the next one, best match within a quarter of the distance (firings per second f0…f1), in the bands 60-400, 400-1500, 1500-5000 Hz */
export function pitch(label, x, f0, f1) {
  const bp = (lo, hi) => { let l = 0, l2 = 0, h = 0, h2 = 0; const a = 1 - Math.exp((-2 * Math.PI * hi) / SR), b = 1 - Math.exp((-2 * Math.PI * lo) / SR); return Float64Array.from(x, (v) => { l += a * (v - l); l2 += a * (l - l2); h += b * (l2 - h); h2 += b * (l2 - h - h2); return l2 - h - h2; }); };
  const o = [], Y = [[60, 400], [400, 1500], [1500, 5000]].map(([lo, hi]) => bp(lo, hi)), sum = [0, 0, 0]; let n = 0;
  for (let t = 400; t + (SR / Math.min(f0, f1)) * 2.4 < x.length; ) {
    const T = SR / (f0 + ((f1 - f0) * t) / x.length), w = Math.round(T * 0.95); let k = T;
    Y.forEach((y, b) => { let best = -1; const r = b ? 0.03 : 0.25, from = Math.round(k * (1 - r)), to = k * (1 + r); let at = from; for (let L = from; L < to; L++) { let s = 0, p = 1e-12, q = 1e-12; for (let i = t; i < t + w; i += 2) { s += y[i] * y[i + L]; p += y[i] ** 2; q += y[i + L] ** 2; } s /= Math.sqrt(p * q); if (s > best) { best = s; at = L; } } if (!b) k = at; sum[b] += best; });
    n++; t += Math.round(k);
  }
  console.log('   alike', label.padEnd(26), sum.map((v) => (v / n).toFixed(2)).join(' '));
}

/** the pack as the game sees it: decoded, cut by the tick in front */
export function unpack() {
  const J = JSON.parse(readFileSync(path.join(OUT, 'ride.json'), 'utf8')), bin = readFileSync(path.join(OUT, 'ride.bin')), sets = {};
  for (const k of Object.keys(J.grains)) { const [o, l] = J.clips['grain_' + k][0], f = path.join(ROOT, 'media/scratch/ride_in.mp3'); writeFileSync(f, bin.subarray(o, o + l)); const x = load(f); let i = 0; while (Math.abs(x[i]) < 0.12) i++; sets[k] = { data: Float32Array.from(x.subarray(i)), at: J.grains[k] }; }
  return { sets, J, bin };
}
export async function core() { const m = await import(path.join(ROOT, 'src/audio/rideCore.ts')); return m; }

async function hear(out) {
  mkdirSync(out, { recursive: true });
  const { sets } = unpack(), { rideCore, P, VOICE_OF, GROUND_OF } = await core();
  const run = (name, secs, fn) => {
    const C = rideCore(SR, sets), B = 128, x = new Float32Array(Math.round((secs * SR) / B) * B), f = new Float32Array(B), t0 = performance.now();
    for (let i = 0; i < x.length; i += B) { if (!((i / B) % 6)) { const q = fn(i / SR), p = new Float64Array(P.n); p[P.doppler] = 1; for (const [k, v] of Object.entries(q)) p[P[k]] = v; C.set(0, p); } C.render(0, f); x.set(f, i); }
    const ms = performance.now() - t0;
    if (name.startsWith('engine')) for (const [l, a, b] of [['idle', 0.3, 1.9], ['pull', 7, 7.9]]) { const K = { scooter: [13.5, 58], motorcycle: [10.5, 70], fast: [10.8, 72], classic: [7.6, 45], auto: [11.6, 50], car: [6.9, 48] }[name.slice(7)], f = (q) => K[0] + (K[1] - K[0]) * (fn(q).rpm ?? 0); pitch(name + ' ' + l, x.subarray(a * SR, b * SR), f(a), f(b)); }
    picture(Float64Array.from(x), `${out}/${name}.png`, { n: 2048, h: 300, lo: 40, hi: 14000 });
    const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.max(-1, Math.min(1, v)) * 32767, 44 + i * 2)); writeFileSync(`${out}/${name}.wav`, b);
    const lv = []; for (let s = 0; s + 0.5 <= secs; s += 0.5) lv.push((20 * Math.log10(rms(x, Math.round(s * SR), Math.round((s + 0.5) * SR)) + 1e-9)).toFixed(0));
    console.log(name.padEnd(14), 'peak', peak(x).toFixed(2), 'level/0.5 s', lv.join(' '), `| ${(ms / secs / 10).toFixed(2)} % of a core`); return x;
  };
  const only = arg('only', '');
  if (arg('raw')) for (const [id, a, b, f0, f1] of [[353664, 88, 90, 8.2, 8.2], [261065, 9, 9.9, 31, 36], [261065, 11.3, 12.1, 54, 59], [261065, 8.1, 8.6, 41, 52], [451461, 3, 4.3, 12.5, 14], [451461, 5, 6.3, 13.7, 13]]) pitch(`recording ${id} ${a}`, hp(load(source(path.resolve(arg('raw')), id), a, b), 45), f0, f1);
  for (const k of Object.keys(VOICE_OF)) if (!only || only.includes(k)) {
    const gears = { scooter: [], motorcycle: [1.1, 2.4, 4.2], fast: [1, 2, 3.2, 4.6], classic: [1.3, 3, 5], auto: [0.9, 2.1, 3.7], car: [1, 2.3, 4] }[k] ?? [];
    const x = run('engine_' + k, 11, (t) => {
      // idle 2 s, a full pull through the gears for 6 s, shut throttle for 2 s, idle
      if (t < 2) return { on: 1, rpm: 0, load: 0, kind: VOICE_OF[k] };
      if (t < 8) { const s = t - 2, g = gears.filter((q) => s > q).length, a = g ? gears[g - 1] : 0, b = gears[g] ?? 6.4, r = gears.length ? (g ? 0.5 : 0.08) + (0.98 - (g ? 0.5 : 0.08)) * ((s - a) / (b - a)) ** 0.8 : 0.45 + 0.55 * (1 - Math.exp(-s / 2.2)), cut = g && s - a < 0.12; return { on: 1, rpm: r, load: cut ? 0 : 1, kind: VOICE_OF[k] }; }
      if (t < 10) return { on: 1, rpm: 0.9 * (1 - (t - 8) / 2), load: 0, kind: VOICE_OF[k] };
      return { on: 1, rpm: 0, load: 0, kind: VOICE_OF[k] };
    });
    for (const [l, a, b] of [['idle', 0.2, 2], ['pull', 6, 8], ['shut', 8.2, 9.2]]) console.log('   ', l.padEnd(5), thirds(Float64Array.from(x.subarray(a * SR, b * SR))).map((q) => q.join(':')).join(' '));
  }
  if (!only || only.includes('ground')) {
    run('wind', 8, (t) => ({ wind: 1, v: Math.min(36, t * 6), ground: 3 }));
    run('tyres', 12, (t) => ({ v: 20, ground: Math.floor(t / 2) }));
    run('tyres_slow', 12, (t) => ({ v: 6, ground: Math.floor(t / 2) }));
    run('wet', 4, (t) => ({ v: 20, ground: 0, wet: t > 2 ? 1 : 0 }));
    run('skid', 8, (t) => ({ v: Math.max(0, 18 * (1 - (t % 2) / 1.8)), ground: [0, 2, 4, 5][Math.floor(t / 2)], skid: t % 2 > 0.1 && t % 2 < 1.7 ? 1 : 0 }));
    run('scrape', 3, (t) => ({ v: 12, scrape: t > 0.3 && t < 2.2 ? 1 : 0 }));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (arg('raw')) build(path.resolve(arg('raw')));
  if (arg('hear')) await hear(path.resolve(arg('hear')));
  if (!existsSync(path.join(OUT, 'ride.json'))) console.log('no pack yet: --raw <dir>');
}
