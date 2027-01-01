import { rrect, type Model, type P2 } from './mesh';
import { glide } from './parts';

/**
 * Class rooms, staff rooms and the exam centre of the Golden Jubilee Block (gjb/rooms.ts, gjb/examhalls.ts), after gjb_tour 8:33–9:14 and 11:26–11:46 and
 * TbxCjSdhUVk 6:50. Things on walls: back at z = 0, looking to +z; who works at a desk sits at −z and looks to +z.
 */
const OAK = '#c2a67a', BEAD = '#9a7448';
const knob = (m: Model, x: number, y: number, z: number, prof: P2[], n = 14): void => { m.at([x, y, z], () => m.lathe(prof, n), 0, 90); };
const rnd = (s: number, k: number): number => { const v = Math.sin(s * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Front of a class room: panel of pale oak with a cornice, green boards left and right of a white one in beaded frames, ledge with chalk and duster. `one`: a single white board. Middle at y = 0. */
function classBoards(m: Model, w = 7.4, h = 1.7, one = 0): void {
  m.hung = true; const bh = h - 0.34, y0 = -0.01, ww = one ? w - 0.16 : Math.min(2.3, w * 0.34), gw = (w - ww) / 2 - 0.11, yl = -h / 2 + 0.085;
  m.mat('veneer', OAK, { touch: 0.48 }).box(0, 0, 0.011, w, h, 0.022, { r: 0.003, grain: 'x' });
  m.box(0, h / 2 - 0.055, 0.032, w, 0.11, 0.05, { r: 0.006, grain: 'x' }); m.mat('wood', BEAD).box(0, h / 2 + 0.008, 0.036, w + 0.02, 0.02, 0.07, { r: 0.006, grain: 'x' });
  for (const [x, b, green] of (one ? [[0, ww, 0]] : [[0, ww, 0], [-(ww + gw) / 2 - 0.06, gw, 1], [(ww + gw) / 2 + 0.06, gw, 1]]) as [number, number, number][]) {
    if (green) m.mat('lam', '#2c5c48', { touch: 0.42 }); else m.mat('gloss', '#e9eae8', { touch: 0.5 });
    m.box(x, y0, 0.026, b, bh, 0.012, { r: 0 });
    m.mat('wood', BEAD, { touch: 0.5 }); for (const s of [-1, 1]) { m.box(x + s * (b / 2 + 0.011), y0, 0.032, 0.026, bh + 0.048, 0.03, { r: 0.006, grain: 'y' }); m.box(x, y0 + s * (bh / 2 + 0.011), 0.032, b, 0.026, 0.03, { r: 0.006, grain: 'x' }); }
  }
  m.mat('veneer', OAK, { touch: 0.7 }).box(0, yl, 0.07, w - 0.24, 0.02, 0.11, { r: 0.004, grain: 'x' }); m.box(0, yl + 0.015, 0.12, w - 0.24, 0.022, 0.012, { r: 0.004, grain: 'x' });
  if (m.lod) return;
  m.mat('steel', '#8d9093'); for (let i = 0, n = Math.round(w / 1.2); i < n; i++) m.box((i + 0.5 - n / 2) * (w - 0.5) / n, yl - 0.03, 0.05, 0.018, 0.04, 0.06, { r: 0.003 });
  m.mat('cloth', '#3a3d45').box(one ? 0.6 : -ww / 2 - 0.7, yl + 0.024, 0.075, 0.13, 0.028, 0.05, { r: 0.004 }); m.mat('wood', '#a9793f').box(one ? 0.6 : -ww / 2 - 0.7, yl + 0.046, 0.075, 0.13, 0.016, 0.048, { r: 0.004 });
  for (const [x, c, l] of [[-0.95, '#eeece6', 0.06], [-0.86, '#eeece6', 0.035], [1.05, '#e7c46b', 0.05], [1.2, '#eeece6', 0.065]] as [number, string, number][]) m.mat('clay', c).at([(one ? x : Math.sign(x) * (ww / 2 + Math.abs(x) * 0.5)), yl + 0.0155, 0.085], () => m.lathe([[0, 0], [0.005, 0], [0.005, l], [0, l]], 7), 0, 0, 90);
  for (const [x, c] of [[-0.3, '#1c1d1f'], [-0.12, '#b3262a'], [0.3, '#2a58a6']] as [number, string][]) m.mat('plastic', c).at([x, yl + 0.019, 0.08], () => m.lathe([[0, 0], [0.009, 0.002], [0.009, 0.1], [0.006, 0.104], [0.006, 0.125], [0, 0.126]], 9), 0, 0, 90);
}
/** Cork board with a timber frame and what people pin on it: sheets that lift off at the corners, each on its pin. */
function corkBoard(m: Model, w = 2.4, h = 1.1, seed = 1): void {
  m.hung = true; const f = 0.042;
  m.mat('cloth', '#a87a50', { tint: true, touch: 0.5 }).box(0, 0, 0.008, w, h, 0.016, { r: 0 });
  m.mat('wood', BEAD); for (const s of [-1, 1]) { m.box(0, s * (h / 2 + f / 2 - 0.008), 0.016, w + 2 * f - 0.016, f, 0.032, { r: 0.006, grain: 'x' }); m.box(s * (w / 2 + f / 2 - 0.008), 0, 0.016, f, h - 0.016, 0.031, { r: 0.006, grain: 'y' }); }
  const tone = ['#eeece3', '#e7d984', '#eeece3', '#dfaebb', '#a8c4da', '#eeece3', '#c3d7a3'], n = Math.max(3, Math.round(w * 3.4)), put: [number, number, number][] = [];
  for (let k = 0, t = 0; k < n && t < 60; t++) {
    const pw = 0.21, ph = rnd(seed, t + 90) < 0.25 ? 0.15 : 0.297, x = (rnd(seed, t) - 0.5) * (w - pw - 0.1), y = (rnd(seed, t + 40) - 0.5) * (h - ph - 0.1);
    if (put.some((q) => Math.abs(q[0] - x) < 0.23 && Math.abs(q[1] - y) < (ph + q[2]) / 2 + 0.02)) continue;
    put.push([x, y, ph]); const c = tone[k % tone.length], up = 0.008 + rnd(seed, k + 7) * 0.02, sd = rnd(seed, k + 3) < 0.5 ? -1 : 1;
    m.at([x, y, 0.0175], () => {
      m.mat('plastic', c, { touch: 0.1 }).sheet((u, v) => { const e = 1 - v, a = sd < 0 ? 1 - u : u; return [(u - 0.5) * pw, (v - 0.5) * ph, 0.001 + up * e * e * (0.35 + 0.65 * a * a)]; }, 3, 4, 0.0007);
      if (m.lod) return;
      m.mat('plastic', '#6d6f74', { touch: 0 }); const rows = Math.round(ph / 0.034); for (let i = 1; i < rows - 1; i++) { const v = 1 - i / rows, l = (i === 1 ? 0.55 : 0.62 + 0.24 * rnd(seed, k * 9 + i)) * pw, e = 1 - v; m.box(i === 1 ? 0 : (l - pw) / 2 + 0.018, (v - 0.5) * ph, 0.0017 + up * e * e * 0.72, l, i === 1 ? 0.01 : 0.0035, 0.0006, { r: 0 }); }
      m.mat('gloss', ['#b3262a', '#2a58a6', '#d8a928'][k % 3]); knob(m, 0, ph / 2 - 0.014, 0.001, [[0.0045, 0], [0.003, 0.004], [0.0055, 0.008], [0.005, 0.0105], [0, 0.011]], 8);
    }, 0, 0, (rnd(seed, k + 21) - 0.5) * 7);
    k++;
  }
}
/** Staff desk along x: laminate top with a dark edge, panel leg on one side, pedestal of three drawers on the other (`side` ±1), low front panel. */
function staffDesk(m: Model, w = 1.3, d = 0.7, side = 1): void {
  const h = 0.76, lam = '#b39878'; m.mat('lam', lam, { tint: true }).plate(rrect(w, d, 0.014, 3), h - 0.026, h, { r: 0.003, side: ['plastic', '#3e3229'], touch: (_x, z) => (z < 0 ? 0.85 : 0.45) });
  m.mat('lam', lam, { tint: true, touch: 0.3 }).box(-side * (w / 2 - 0.022), (h - 0.03) / 2 + 0.014, 0, 0.024, h - 0.058, d - 0.06, { r: 0.002, grain: 'y', touch: (_x, y) => 0.3 - y }); m.box(0, h - 0.22, d / 2 - 0.06, w - 0.07, 0.38, 0.018, { r: 0.002, grain: 'x' });
  m.mat('paint', '#8f959a', { touch: 0.35 }); const px = side * (w / 2 - 0.225), pz = -0.03; m.box(px, 0.385, pz, 0.4, 0.69, d - 0.14, { r: 0.004, grain: 'y' });
  const fz = pz - (d - 0.14) / 2; for (const [y, q] of [[0.63, 0.16], [0.46, 0.16], [0.215, 0.31]]) { m.mat('paint', '#9ca2a7', { touch: 0.5 }).box(px, y, fz - 0.007, 0.388, q, 0.016, { r: 0.003, grain: 'x' }); m.mat('steel', '#6f7579').box(px, y + q / 2 - 0.035, fz - 0.018, 0.13, 0.014, 0.014, { r: 0.004 }); }
  if (m.lod) return;
  knob(m, px + 0.15, 0.68, fz - 0.014, [[0.008, 0], [0.007, -0.003], [0, -0.003]], 10); m.mat('plastic', '#2a2c2f').at([-side * w * 0.2, h - 0.002, d / 2 - 0.08], () => m.lathe([[0.032, 0], [0.032, 0.004], [0.024, 0.005], [0.022, 0.001], [0, 0.001]], 18));
  for (const z of [-1, 1]) { glide(m, -side * (w / 2 - 0.022), z * (d / 2 - 0.08)); glide(m, px + 0.15, pz + z * (d / 2 - 0.12)); glide(m, px - 0.15, pz + z * (d / 2 - 0.12)); }
}
/** Low partition along x: cloth panels in an aluminium frame, feet, a notice pinned to it. Front +z. */
function partition(m: Model, l = 0.8, h = 1.3, seed = 1): void {
  const T = 0.045, n = Math.max(1, Math.round(l / 1.25)); m.mat('cloth', '#7d8a93', { tint: true, touch: 0.45 });
  for (let i = 0; i < n; i++) m.box((i + 0.5 - n / 2) * (l / n), h / 2 + 0.05, 0, l / n - 0.03, h - 0.13, T - 0.012, { r: 0.008, grain: 'y' });
  m.mat('steel', '#a8adb0', { touch: 0.6 }); for (let i = 0; i <= n; i++) m.box((i - n / 2) * (l / n) + (i === 0 ? 0.0125 : i === n ? -0.0125 : 0), h / 2 + 0.005, 0, 0.025, h - 0.02, T, { r: 0.005, grain: 'y' }); m.box(0, h - 0.008, 0, l, 0.018, T + 0.004, { r: 0.006, grain: 'x' }); m.box(0, 0.1, 0, l - 0.03, 0.03, T - 0.004, { r: 0.003, grain: 'x' });
  if (m.lod) return;
  for (let i = 0; i <= n; i++) { const x = (i - n / 2) * (l / n) + (i === 0 ? 0.0125 : i === n ? -0.0125 : 0); m.mat('plastic', '#3a3d40').box(x, 0.012, 0, 0.03, 0.02, 0.17, { r: 0.005, grain: 'z' }); }
  for (let k = 0; k < 2; k++) { const s = rnd(seed, k) < 0.5 ? 1 : -1; m.at([(rnd(seed, k + 4) - 0.5) * (l - 0.35), h * 0.78 - k * 0.05, s * (T / 2 - 0.0035)], () => { m.mat('plastic', k ? '#e7d984' : '#eeece3').box(0, 0, 0.0008, k ? 0.076 : 0.15, k ? 0.076 : 0.2, 0.0012, { r: 0 }); m.mat('plastic', '#6d6f74'); for (let i = 0; i < (k ? 2 : 5); i++) m.box(-0.006, (k ? 0.016 : 0.066) - i * 0.03, 0.0017, k ? 0.05 : 0.11 - (i % 2) * 0.02, 0.0035, 0.0006, { r: 0 }); }, s > 0 ? 0 : 180, 0, (rnd(seed, k + 9) - 0.5) * 8); }
}
/** Meeting table along x: veneered top, its long sides bowed, on two slab legs; flap for cables in the middle. */
function meetTable(m: Model, l = 2.4, w = 1.1): void {
  const N = m.lod ? 4 : 12, e = w * 0.4, side: P2[] = Array.from({ length: N + 1 }, (_, i) => { const t = i / N * 2 - 1; return [t * l / 2, e + (w / 2 - e) * (1 - t * t)]; });
  m.mat('veneer', '#7d5638', { tint: true }).plate([...side, ...side.map(([x, z]): P2 => [-x, -z])], 0.735, 0.766, { r: 0.005, grain: 'x', side: ['wood', '#4f3623'], touch: (x, z) => 0.35 + 0.5 * Math.min(1, Math.abs(z) / (w / 2)) * (Math.abs(x) / l < 0.42 ? 1 : 0.6) });
  for (const s of [-1, 1]) { m.mat('veneer', '#5e412c', { touch: 0.35 }).box(s * (l / 2 - 0.42), 0.385, 0, 0.06, 0.7, w * 0.58, { r: 0.006, grain: 'y', touch: (_x, y) => 0.3 - y * 0.6 }); m.mat('steel', '#8d9296', { touch: 0.3 }).box(s * (l / 2 - 0.42), 0.018, 0, 0.1, 0.035, w * 0.64, { r: 0.006, grain: 'z' }); }
  m.mat('veneer', '#5e412c').box(0, 0.52, 0, l - 0.86, 0.3, 0.03, { r: 0.004, grain: 'x' });
  if (m.lod) return;
  m.mat('steel', '#4a4e52').box(0, 0.767, 0, 0.3, 0.005, 0.12, { r: 0.002, grain: 'x', touch: 0.8 }); m.mat('plastic', '#17181a').box(0, 0.7699, 0.0, 0.27, 0.0008, 0.004, { r: 0 }); m.box(0, 0.7699, 0.052, 0.05, 0.0008, 0.012, { r: 0 });
}
/** Square café table, `h` high: rounded laminate top with a dark edge, steel column on a cast plate. */
function squareTable(m: Model, s = 1.1, h = 0.76): void {
  m.mat('lam', '#bfa27a', { tint: true }).plate(rrect(s, s, 0.05, m.lod ? 2 : 5), h - 0.028, h, { r: 0.004, side: ['plastic', '#3e3229'], touch: (x, z) => 0.5 + 0.35 * Math.min(1, Math.max(Math.abs(x), Math.abs(z)) / (s / 2)) });
  m.mat('paint', '#2c2f33', { touch: 0.4 }); for (const r of [0, 90]) m.at([0, h - 0.038, 0], () => m.box(0, 0, 0, s * 0.62, 0.02, 0.05, { r: 0.004, grain: 'x' }), r); m.at([0, 0, 0], () => m.lathe([[0.038, 0.025], [0.038, h - 0.07], [0.07, h - 0.048]], m.lod ? 20 : 18));
  m.plate(rrect(0.6, 0.6, 0.03, 3), 0.006, 0.024, { r: 0.006, touch: (x, z) => (Math.max(Math.abs(x), Math.abs(z)) > 0.22 ? 1 : 0.85) }); m.at([0, 0.02, 0], () => m.lathe([[0.075, 0], [0.07, 0.014], [0.04, 0.022]], 18)); for (const x of [-1, 1]) for (const z of [-1, 1]) glide(m, x * 0.26, z * 0.26, 0.016, 0.008);
}
/** One bay of a row of exam cubicles, `p` wide along x: back panel at z = 0, oak side walls 1.25 m high with a rounded front edge, desk between; the row's last bay (`last`) has both walls. */
function cubicle(m: Model, p = 1.25, last = 0): void {
  const D = 0.64, H = 1.25, R = 0.09, T = 0.032, seg = m.lod ? 2 : 7, O = '#c8ae84', arc: P2[] = Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * Math.PI / 2; return [H - R + R * Math.cos(a), -D + R - R * Math.sin(a)]; });
  m.mat('veneer', O, { touch: 0.48 }).box(0, (H + 0.06) / 2 + 0.01, 0, p, H - 0.04, 0.03, { r: 0.002, grain: 'x' });
  for (const s of last ? [-1, 1] : [-1]) { m.mat('veneer', O); m.at([s * p / 2, 0, 0], () => m.plate([[0.03, 0.013], [H, 0.013], ...arc, [0.03, -D]], -T / 2, T / 2, { r: 0.004, grain: 'x', side: ['wood', '#a98d63'], touch: (_y, z) => (z < -0.5 ? 0.7 : 0.48) }), 0, 0, 90); if (!m.lod) { m.mat('plastic', '#2a2c2f').box(s * p / 2, 0.016, -0.06, 0.03, 0.03, 0.05, { r: 0.004 }); m.box(s * p / 2, 0.016, -D + 0.08, 0.03, 0.03, 0.05, { r: 0.004 }); } }
  m.mat('veneer', O, { touch: 0.6 }).box(0, 0.743, -0.3, p - T, 0.028, 0.56, { r: 0.004, grain: 'x', touch: (_x, _y, z) => (z < -0.1 ? 0.7 : 0.48) }); m.mat('veneer', O, { touch: 0.45 }).box(0, 0.68, -0.04, p - T, 0.1, 0.018, { r: 0.002, grain: 'x' });
  if (m.lod) return;
  m.mat('plastic', '#2a2c2f').at([p * 0.28, 0.756, -0.1], () => m.lathe([[0.03, 0], [0.03, 0.004], [0.022, 0.005], [0.02, 0.001], [0, 0.001]], 16)); m.mat('steel', '#8d9296'); for (const s of [-1, 1]) m.box(s * (p / 2 - T / 2 - 0.02), 0.716, -0.34, 0.04, 0.026, 0.2, { r: 0.002 });
  m.mat('gloss', '#e9e9e4').box(0, 1.12, -0.0156, 0.12, 0.06, 0.0016, { r: 0 }); m.mat('plastic', '#23262b'); m.box(0, 1.128, -0.0168, 0.05, 0.022, 0.0008, { r: 0 }); m.box(0, 1.103, -0.0168, 0.08, 0.004, 0.0008, { r: 0 });
}
/** Open rack of slotted steel for bags, one bay `w` wide, back at z = 0: shelves with folded edges (their tops at 0.14, 0.78, 1.42, 1.94), braces behind, feet. */
function bagRack(m: Model, w = 2, d = 0.46): void {
  const G = '#868d92', S = '#9aa1a5', H = 1.96; m.mat('paint', G, { touch: 0.45 });
  for (const s of [-1, 1]) for (const [z, q] of [[0.022, 1], [d - 0.022, -1]]) { m.box(s * (w / 2 - 0.0012), H / 2 + 0.004, z, 0.0028, H - 0.008, 0.04, { r: 0, grain: 'y' }); m.box(s * (w / 2 - 0.02), H / 2 + 0.004, z - q * 0.0195, 0.038, H - 0.008, 0.0028, { r: 0, grain: 'y' }); m.mat('plastic', '#232528').box(s * (w / 2 - 0.018), 0.008, z, 0.046, 0.016, 0.046, { r: 0.003 }); m.mat('paint', G, { touch: 0.45 }); }
  for (const y of [0.14, 0.78, 1.42, 1.94]) { m.mat('paint', S, { touch: 0.55 }).box(0, y - 0.002, d / 2, w - 0.008, 0.004, d - 0.05, { r: 0, grain: 'x' }); for (const z of [0.026, d - 0.026]) m.box(0, y - 0.018, z, w - 0.008, 0.036, 0.004, { r: m.lod ? 0 : 0.001, grain: 'x', touch: 0.75 }); if (!m.lod) for (const x of [-w / 6, w / 6]) m.box(x, y - 0.014, d / 2, 0.03, 0.02, d - 0.06, { r: 0 }); }
  m.mat('steel', '#7c8286'); m.bar([-w / 2 + 0.03, 0.2, 0.004], [w / 2 - 0.03, 1.38, 0.004], 0.003, 0.022); m.bar([w / 2 - 0.03, 0.2, 0.0075], [-w / 2 + 0.03, 1.38, 0.0075], 0.003, 0.022);
  if (m.lod) return;
  m.mat('plastic', '#3b4044'); for (const s of [-1, 1]) for (let y = 0.1; y < H - 0.05; y += 0.1) m.box(s * (w / 2 - 0.021), y, d - 0.0008, 0.009, 0.022, 0.001, { r: 0 });
  m.mat('steel', '#c2c6c8'); for (const s of [-1, 1]) for (const y of [0.13, 0.77, 1.41, 1.93]) knob(m, s * (w / 2 - 0.02), y - 0.012, d, [[0.007, 0], [0.006, 0.004], [0, 0.005]], 6);
}
/** Low bookcase with its back at z = 0, `w` × `h`: two fixed shelves, books of all sizes that stand in groups, the last of a group leaning, a few lying on top. */
function lowBookcase(m: Model, w = 1.3, h = 0.91, d = 0.36, seed = 1): void {
  const T = 0.022, W = '#4a3429', inner = w - 2 * T, rows = [0.085, 0.085 + (h - 0.11) / 3, 0.085 + ((h - 0.11) * 2) / 3], gap = (h - 0.11) / 3 - T;
  m.mat('veneer', W, { tint: true, touch: 0.45 }); for (const s of [-1, 1]) m.box(s * (w / 2 - T / 2), h / 2 - T / 2, d / 2, T, h - T, d, { r: 0.002, grain: 'y', touch: (_x, y) => 0.4 - y * 0.3 });
  m.box(0, h - T / 2, d / 2 + 0.004, w + 0.012, T, d + 0.012, { r: 0.004, grain: 'x', touch: 0.75 }); for (const y of rows) m.box(0, y - T / 2, d / 2 - 0.004, inner, T, d - 0.014, { r: 0.002, grain: 'x', touch: 0.6 });
  m.mat('veneer', '#3a281f').box(0, h / 2, 0.005, inner, h - 0.05, 0.008, { r: 0, grain: 'x' }); m.box(0, 0.032, d - 0.05, inner, 0.064, 0.018, { r: 0, grain: 'x', touch: 0.15 });
  const tone = ['#7c2b24', '#2f4f63', '#b08f45', '#c9c3b2', '#3f5a41', '#54324f', '#23262c', '#a3552d', '#5d7f95'];
  const book = (t: number, hh: number, b: number, c: string): void => { // spine at z = b, stands on y = 0 from x = 0
    m.mat('lam', c, { touch: 0.55 }); if (m.lod) { m.box(t / 2, hh / 2, b / 2, t, hh, b, { r: 0 }); return; }
    for (const x of [0.0012, t - 0.0012]) m.box(x, hh / 2, b / 2, 0.0024, hh, b - 0.004, { r: 0, grain: 'y' }); m.box(t / 2, hh / 2, b - 0.002, t, hh, 0.006, { r: 0.002, grain: 'y', touch: 0.8 });
    m.mat('plastic', '#d9d2bf', { touch: 0.5 }).box(t / 2, hh / 2, b / 2 - 0.004, t - 0.005, hh - 0.007, b - 0.012, { r: 0 }); m.mat('plastic', c === '#c9c3b2' ? '#4a4d52' : '#d8cfb4').box(t / 2, hh * 0.72, b + 0.0012, t * 0.62, hh * 0.2, 0.0005, { r: 0 });
  };
  rows.forEach((y, r) => {
    let x = -inner / 2 + 0.004, k = r * 40; const end = inner / 2 - 0.07;
    while (x < end) {
      const t = 0.016 + 0.03 * rnd(seed, k), hh = Math.min(gap - 0.015, 0.175 + 0.075 * rnd(seed, k + 200)), b = 0.14 + 0.05 * rnd(seed, k + 400), lean = rnd(seed, k + 600) < 0.16; k++;
      if (x + t + (lean ? hh * 0.24 : 0) > inner / 2 - 0.004) break;
      if (lean) m.at([x + hh * 0.225, y, 0.09 + 0.02 * rnd(seed, k)], () => book(t, hh * 0.95, b, tone[(k * 5 + r) % tone.length]), 0, 0, 13); else m.at([x, y, 0.09 + 0.02 * rnd(seed, k)], () => book(t, hh, b, tone[(k * 5 + r) % tone.length]));
      x += t + 0.0008 + (lean ? hh * 0.235 : 0) + (rnd(seed, k + 800) < 0.09 ? 0.12 : 0);
    }
  });
  for (let i = 0, y = h; i < 3; i++) { const t = 0.022 + 0.014 * rnd(seed, i + 950); m.at([w * 0.24 + 0.1, y, 0.1], () => m.at([0, 0, 0], () => book(t, 0.235 - i * 0.012, 0.165, tone[(i * 4 + 3) % tone.length]), (i - 1) * 7, 0, 90)); y += t; }
}

export const SCHOOL: Record<string, (m: Model, a: number[]) => void> = {
  boards_class: (m, a) => classBoards(m, a[0], a[1], a[2]), board_cork: (m, a) => corkBoard(m, a[0], a[1], a[2]), desk_staff: (m, a) => staffDesk(m, a[0], a[1], a[2]), partition: (m, a) => partition(m, a[0], a[1], a[2]),
  table_meet: (m, a) => meetTable(m, a[0], a[1]), table_square: (m, a) => squareTable(m, a[0], a[1]), cubicle: (m, a) => cubicle(m, a[0], a[1]), rack_bags: (m, a) => bagRack(m, a[0], a[1]), bookcase_low: (m, a) => lowBookcase(m, a[0], a[1], a[2], a[3]),
};
