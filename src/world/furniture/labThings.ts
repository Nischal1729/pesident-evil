import { rrect, type Model, type P2, type P3 } from './mesh';

/**
 * Furniture kit (models.ts has the rules), the innovation labs at the south end of the two-wheeler parking. After the film of 2022
 * (reference/PARKING_PIL_NOTES.md §3): orange work chairs, black partition desks with worn edges, loose screens and towers, a six-armed
 * drone half built, the lamps of the lobby.
 */
const BLACK = '#1a1b1d', CHAR = '#2b2b2e', CREAM = '#d8d1c0';
/** Deterministic odds, the same near and far. */
const odd = (i: number, k = 0): number => { const s = Math.sin(i * 91.7 + k * 273.1) * 43758.5453; return s - Math.floor(s); };

/** Work chair: orange cushions in a charcoal shell, loop arms, rubber bellows round the gas spring, five feet on castors. */
function labChair(m: Model): void {
  m.mat('plastic', BLACK, { touch: 0.25 }); for (let i = 0; i < 5; i++) m.at([0, 0, 0], () => { m.bar([0, 0.1, 0.03], [0, 0.068, 0.27], 0.046, 0.03, { r: 0.009 }); m.at([0, 0.027, 0.27], () => { for (const s of [-1, 1]) m.at([s * 0.016, 0, 0], () => m.lathe([[0, -0.01], [0.025, -0.01], [0.027, 0], [0.025, 0.01], [0, 0.01]], 12), 0, 0, 90); }); m.box(0, 0.054, 0.268, 0.02, 0.03, 0.036, { r: 0.006 }); }, i * 72 + 25);
  const ribs: P2[] = [[0.044, 0.09], [0.044, 0.135]]; for (let i = 0; i < 9; i++) ribs.push([0.026, 0.142 + i * 0.028], [0.037, 0.156 + i * 0.028]); ribs.push([0.028, 0.4], [0.028, 0.425]);
  m.mat('rubber', '#17181a'); if (m.lod) m.lathe([[0.04, 0.09], [0.034, 0.16], [0.034, 0.42]], 10); else m.lathe(ribs, 14);
  m.mat('plastic', CHAR); m.at([0, 0.436, 0.01], () => m.plate(rrect(0.43, 0.42, 0.09, 5), -0.014, 0.016, { r: 0.008 }));
  m.mat('cloth', '#bf5a20', { tint: true }).cushion(0, 0.485, 0.01, 0.47, 0.078, 0.455, 0.036, 0.016, { touch: (x, z) => 0.9 - 1.3 * Math.hypot(x, z) });
  m.mat('plastic', CHAR).sweep([[-0.032, -0.007], [0.032, -0.007], [0.032, 0.007], [-0.032, 0.007]], [[0, 0.428, -0.06], [0, 0.424, -0.2], [0, 0.46, -0.262], [0, 0.56, -0.262], [0, 0.72, -0.281]], { r: 0.003 });
  // the back: a cushion in a shell a little smaller, so that from behind one sees charcoal with an orange rim
  m.at([0, 0.785, -0.25], () => {
    const pad = (w: number, h: number, r: number): P2[] => rrect(w, h, r, m.lod ? 3 : 7).map(([x, z]): P2 => [x * (1 - 0.22 * (z > 0 ? z : 0)), z]);
    m.mat('cloth', '#bf5a20', { tint: true }).plate(pad(0.445, 0.475, 0.11), -0.02, 0.022, { r: 0.013, touch: (x, z) => 0.85 - 1.2 * Math.hypot(x, z) }); m.plate(pad(0.33, 0.35, 0.09), 0.016, 0.029, { r: 0.011, touch: () => 0.8 });
    m.mat('plastic', CHAR, { touch: 0.5 }).plate(pad(0.415, 0.445, 0.1), -0.034, -0.016, { r: 0.008 });
  }, 0, 82);
  m.mat('plastic', BLACK, { touch: 0.75 }); for (const s of [-1, 1]) m.tube([[s * 0.19, 0.43, 0.13], [s * 0.272, 0.45, 0.15], [s * 0.285, 0.66, 0.13], [s * 0.285, 0.675, -0.06], [s * 0.277, 0.58, -0.17], [s * 0.19, 0.44, -0.14]], 0.0155, { bend: 0.06, n: 8 });
}

/** White power strip on a desk's skirt: two sockets and their switches, `p` 1 with a plug in it. */
function sockets(m: Model, p: boolean): void {
  m.mat('plastic', '#dcd8cc', { touch: 0.35 }).box(0, 0, 0.005, 0.25, 0.082, 0.011, { r: 0.004 }); if (m.lod) return;
  for (const x of [-0.06, 0.065]) { m.mat('plastic', '#3a3a3a'); for (const [a, b] of [[0, 0.015], [-0.011, -0.009], [0.011, -0.009]]) m.at([x + a, b, 0.0108], () => m.lathe([[0.0036, 0], [0, 0.0006]], 6), 0, 90); m.mat('plastic', '#efece2').box(x + 0.04, 0, 0.012, 0.014, 0.024, 0.006, { r: 0.002 }); }
  if (p) { m.mat('plastic', BLACK).at([-0.06, -0.002, 0.011], () => m.lathe([[0.019, 0], [0.019, 0.022], [0.012, 0.034], [0, 0.036]], 10), 0, 90); m.tube([[-0.06, -0.012, 0.036], [-0.058, -0.1, 0.05], [-0.09, -0.3, 0.03], [-0.07, -0.655, 0.05], [0.05, -0.655, 0.16]], 0.0035, { bend: 0.06, n: 5 }); }
}
/** Partition desk of black laminate, `L` long: a screen 1.17 m high down the middle, tops with worn edges on one side (`two` 0) or both, end panels as high as the screen, slab legs, sockets on the skirt. Who works at it sits at +z (and −z). */
function labDesk(m: Model, L = 4, two = 1, seed = 1): void {
  const D = 0.62, H = 0.752, P = 1.17, n = Math.max(1, Math.round(L / 1.25)), sides = two ? [0, 180] : [0], WOOD = '#8a6541';
  const mid = two ? 0 : -0.019; m.mat('lam', '#17181a', { touch: 0.35 }); m.box(0, (P + 0.05) / 2, mid, L - 0.07, P - 0.05, 0.036, { r: 0.004, grain: 'x' }); m.mat('lam', '#3a3632', { touch: 0.8 }).box(0, P + 0.003, mid, L - 0.07, 0.006, 0.034, { r: 0.002, grain: 'x' });
  const z0 = two ? -D - 0.03 : -0.04, z1 = D + 0.03;
  for (const s of [-1, 1]) { m.mat('lam', '#17181a', { touch: 0.3 }).box(s * (L / 2 - 0.018), P / 2 + 0.004, (z0 + z1) / 2, 0.036, P, z1 - z0, { r: 0.004, grain: 'z', touch: (_x, y) => (y < -0.4 ? 0.12 : 0.4) }); m.mat('ply', '#a8916f', { touch: 0.6 }).box(s * (L / 2 - 0.018), P + 0.006, (z0 + z1) / 2, 0.032, 0.006, z1 - z0 - 0.01, { r: 0.002, grain: 'z' }); }
  for (const a of sides) m.at([0, 0, 0], () => {
    const k0 = seed * 7 + a; m.mat('lam', '#1b1c1f', { touch: 0.62 }).box(0, H - 0.018, D / 2 + 0.018, L - 0.075, 0.036, D, { r: 0.005, grain: 'x', touch: (x, _y, z) => 0.5 + 0.45 * (odd(Math.round(x * 2.2), k0) - 0.35) + 0.15 * (z > 0.1 ? 1 : 0) });
    // the edge band is gone in places: bare board shows
    for (let x = -L / 2 + 0.1, i = 0; x < L / 2 - 0.3; i++) { const l = 0.2 + odd(i, k0) * 0.75, e = Math.min(x + l, L / 2 - 0.08); if (odd(i, k0 + 1) < 0.62) m.mat('ply', WOOD, { touch: 0.5 }).box((x + e) / 2, H - 0.014 - odd(i, k0 + 2) * 0.008, D + 0.0165, e - x, 0.012 + odd(i, k0 + 3) * 0.008, 0.006, { r: 0.002, grain: 'x' }); x = e + 0.05 + odd(i, k0 + 4) * 0.4; }
    m.mat('lam', '#151618', { touch: 0.25 }).box(0, H - 0.125, D - 0.12, L - 0.08, 0.18, 0.02, { r: 0.003, grain: 'x' });
    for (let i = 1; i < n; i++) { const x = -L / 2 + (L * i) / n; m.mat('lam', '#16171a', { touch: 0.2 }).at([x, 0, 0.02], () => m.box(0, (H - 0.036) / 2, D * 0.43, 0.032, H - 0.036, D * 0.84, { r: 0.003, grain: 'y', touch: (_x, y) => (y < -0.22 ? 0.1 : 0.35) })); }
    for (let i = 0; i < n; i++) { const c = -L / 2 + (L * (i + 0.5)) / n; for (const [q, o] of [[0, -0.27], [1, 0.27]]) if (odd(i * 2 + q, k0 + 5) < 0.8) m.at([c + o, H - 0.115, D - 0.108], () => sockets(m, odd(i * 2 + q, k0 + 6) < 0.4)); if (m.lod) continue; m.mat('plastic', '#8a5a30').at([c + 0.1, H - 0.001, 0.15], () => m.lathe([[0.034, 0], [0.034, 0.004], [0.026, 0.005], [0.024, 0.001], [0, 0.0005]], 16)); if (odd(i, k0 + 7) < 0.5) m.mat('plastic', '#b9b6ab').at([c - 0.35, 0.93, 0.0185], () => m.lathe([[0.03, 0], [0.03, 0.003], [0.022, 0.004], [0.02, 0.001], [0, 0.0005]], 16), 0, 90); }
  }, a);
}
/** Counter of the same make along a wall: black top with a worn edge on slab legs, `L` long, `d` deep. The wall is at z = −d/2. */
function labCounter(m: Model, L = 3, d = 0.6, seed = 1): void {
  const H = 0.752, n = Math.max(1, Math.round(L / 1.3)); m.mat('lam', '#1b1c1f', { touch: 0.6 }).box(0, H - 0.018, 0, L, 0.036, d, { r: 0.005, grain: 'x' }); for (let x = -L / 2 + 0.05, i = 0; x < L / 2 - 0.2; i++) { const l = 0.25 + odd(i, seed) * 0.8, e = Math.min(x + l, L / 2 - 0.02); if (odd(i, seed + 1) < 0.6) m.mat('ply', '#8a6541').box((x + e) / 2, H - 0.016, d / 2 - 0.0012, e - x, 0.014, 0.006, { r: 0.002, grain: 'x' }); x = e + 0.1 + odd(i, seed + 4) * 0.4; }
  m.mat('lam', '#16171a', { touch: 0.2 }); for (let i = 0; i <= n; i++) m.box(Math.min(L / 2 - 0.018, Math.max(-L / 2 + 0.018, -L / 2 + (L * i) / n)), (H - 0.036) / 2, -0.02, 0.034, H - 0.036, d - 0.08, { r: 0.003, grain: 'y' });
}

/** PC tower, its front to +z: black, drive bays and a badge; behind, the bare steel back with its fan, slots and sockets. */
function tower(m: Model, k = 0): void {
  const w = 0.178, h = k === 2 ? 0.34 : 0.415, d = 0.42, c = k === 1 ? '#3a3b3e' : BLACK; m.mat('paint', c, { touch: 0.35 }).box(0, h / 2 + 0.008, -0.006, w, h, d - 0.02, { r: 0.004, grain: 'y' }); m.mat('plastic', c, { touch: 0.45 }).box(0, h / 2 + 0.008, d / 2 - 0.012, w, h, 0.026, { r: 0.008, grain: 'y' });
  const z = d / 2 + 0.0012; m.mat('gloss', '#0c0d0f'); for (let i = 0; i < 2; i++) m.box(0, h - 0.045 - i * 0.05, z, w - 0.03, 0.04, 0.003, { r: 0.0012 }); m.mat('perf', '#101113').box(0, 0.11, z, w - 0.05, 0.13, 0.002, { r: 0 }); if (!m.lod) { m.mat('steel', '#a9adb0').box(0, h - 0.165, z, w - 0.03, 0.007, 0.003, { r: 0.001 }); m.mat('plastic', '#4f8fd6').box(0.045, h - 0.185, z, 0.006, 0.006, 0.003, { r: 0 }); }
  const b = -d / 2 + 0.002; m.mat('steel', '#8d9193', { touch: 0.35 }).box(0, h / 2 + 0.008, b, w - 0.008, h - 0.008, 0.008, { r: 0.002 }); m.mat('perf', '#26282a').at([-0.02, h * 0.66, b - 0.0045], () => m.lathe([[0.046, 0], [0.046, 0.002], [0, 0.002]], 18), 0, -90); m.mat('perf', '#2a2c2e').box(0, h - 0.055, b - 0.005, w - 0.05, 0.05, 0.002, { r: 0 });
  if (!m.lod) { for (let i = 0; i < 5; i++) m.mat('steel', '#5d6164').box(-0.01, 0.045 + i * 0.022, b - 0.005, 0.11, 0.013, 0.002, { r: 0.001 }); for (const [x, y, q] of [[0.055, h * 0.72, '#2c5fb0'], [0.055, h * 0.66, '#1c1d1f'], [0.055, h * 0.6, '#1c1d1f'], [0.055, h * 0.54, '#b8bcbf']] as [number, number, string][]) m.mat('plastic', q).box(x, y, b - 0.006, 0.026, 0.013, 0.006, { r: 0.001 }); m.mat('rubber', '#111'); for (const x of [-0.06, 0.06]) for (const q of [-0.15, 0.15]) m.box(x, 0.004, q, 0.022, 0.008, 0.022, { r: 0.002 }); }
}
/** Flat screen without a keyboard, `w` wide, its picture to +z; `k` 1 = taken off its foot (stands on its lower edge), 2 = an old one, nearly square. */
export function screen(m: Model, w = 0.52, k = 0): void {
  const h = w * (k === 2 ? 0.8 : 0.61), y = k === 1 ? h / 2 : 0.13 + h / 2, c = BLACK; m.mat('plastic', c, { touch: 0.55 }).box(0, y, -0.016, w, h, 0.022, { r: 0.006 }); m.at([0, y - 0.01, -0.034], () => m.cushion(0, 0, 0, w * 0.68, h * 0.62, 0.036, 0.017, 0));
  for (const [a, b, s, t] of [[0, h / 2 - 0.009, w, 0.018], [0, -h / 2 + 0.011, w, 0.022], [-w / 2 + 0.007, 0, 0.014, h], [w / 2 - 0.007, 0, 0.014, h]]) m.box(a, y + b, 0.0, s, t, 0.011, { r: 0.003 });
  m.mat('gloss', '#0b0c0e').box(0, y + 0.002, -0.004, w - 0.026, h - 0.036, 0.004, { r: 0 }); if (!m.lod) { m.mat('plastic', '#0e0f10'); for (let i = 0; i < 9; i++) m.box(-w * 0.24 + (i * w * 0.48) / 8, y + h * 0.37, -0.0275, 0.018, 0.03, 0.002, { r: 0 }); m.mat('lam', '#c9c7bd').box(0, y + 0.02, -0.0526, 0.07, 0.035, 0.001, { r: 0 }); m.mat('gloss', '#3f78c4').box(w * 0.43, y - h / 2 + 0.01, 0.006, 0.01, 0.003, 0.001, { r: 0 }); }
  if (k === 1) return; m.mat('plastic', c); m.at([0, 0.1, -0.05], () => m.box(0, 0, 0, 0.07, 0.19, 0.02, { r: 0.007 }), 0, -6); m.at([0, 0, -0.02], () => m.plate(rrect(0.25, 0.18, 0.05, 5), 0, 0.013, { r: 0.004 }));
}
/** Keyboard; the typist at +z. */
export function keyboard(m: Model): void { m.mat('plastic', '#1c1d20').at([0, 0, 0], () => { m.box(0, 0.01, 0, 0.445, 0.018, 0.145, { r: 0.005 }); m.mat('keys', '#2a2c30', { touch: 0.8 }).box(-0.045, 0.0215, 0, 0.3, 0.007, 0.112, { r: 0.002 }); m.box(0.155, 0.0215, 0, 0.096, 0.007, 0.112, { r: 0.002 }); }, 0, 3); }
/** `n` hard disks in a pile, not quite one over the other. */
function drives(m: Model, n = 5, seed = 1): void {
  for (let i = 0; i < n; i++) m.at([(odd(i, seed) - 0.5) * 0.02, i * 0.0275, (odd(i, seed + 1) - 0.5) * 0.016], () => { m.mat('steel', '#8c9194').box(0, 0.0135, 0, 0.102, 0.026, 0.147, { r: 0.003 }); m.mat('plastic', '#17331f').box(0, 0.002, -0.05, 0.09, 0.003, 0.045, { r: 0 }); if (i === n - 1) { m.mat('lam', '#dfe3e2').box(0, 0.0268, 0.012, 0.085, 0.001, 0.1, { r: 0 }); m.mat('lam', '#2e62b3').box(0, 0.0275, 0.045, 0.085, 0.001, 0.03, { r: 0 }); } }, (odd(i, seed + 2) - 0.5) * 16);
}
/** Brown box of corrugated board, `w` × `h` × `d`; `open` 1 with its flaps up. */
function carton(m: Model, w = 0.45, h = 0.32, d = 0.35, open = 0): void {
  const C = '#a07c52', t = 0.006; m.mat('ply', C, { touch: 0.35, tint: true }); for (const s of [-1, 1]) { m.box(0, h / 2, s * (d / 2 - t / 2), w, h, t, { r: 0.002, grain: 'x' }); m.box(s * (w / 2 - t / 2), h / 2, 0, t, h, d - t * 2, { r: 0.002, grain: 'z' }); } m.box(0, t, 0, w - t, t, d - t, { r: 0, grain: 'x' });
  if (!open) { for (const s of [-1, 1]) m.box(0, h + 0.002, s * (d / 4), w, t, d / 2 - 0.003, { r: 0.002, grain: 'x' }); m.mat('lam', '#b9945f', { touch: 0.7 }).box(0, h + 0.0058, 0, w + 0.001, 0.001, 0.05, { r: 0 }); for (const s of [-1, 1]) m.box(s * (w / 2 + 0.0006), h - 0.03, 0, 0.001, 0.07, 0.05, { r: 0 }); m.mat('lam', '#d8d4c6').box(w * 0.22, h * 0.58, d / 2 + 0.001, w * 0.28, h * 0.3, 0.001, { r: 0 }); return; }
  for (const s of [-1, 1]) { m.at([0, h - 0.002, s * (d / 2 - t / 2)], () => m.box(0, 0, s * d * 0.23, w - 0.01, t, d * 0.46, { r: 0.002, grain: 'x' }), 0, s * -(18 + 30 * odd(s + 2))); m.at([s * (w / 2 - t / 2), h - 0.002, 0], () => m.box(s * d * 0.22, 0, 0, d * 0.44, t, d - 0.02, { r: 0.002, grain: 'z' }), 0, 0, s * (34 - 50 * odd(s + 5))); }
}
/** Small laser printer, cream, paper in its tray; its front to +z. */
function printer(m: Model): void {
  m.mat('plastic', '#d5d0c2', { touch: 0.5 }).cushion(0, 0.135, -0.01, 0.4, 0.23, 0.35, 0.035, 0.004); m.box(0, 0.02, -0.01, 0.37, 0.04, 0.33, { r: 0.006 }); m.mat('plastic', '#57585a').box(0, 0.206, 0.168, 0.3, 0.02, 0.02, { r: 0.003 }); m.mat('plastic', '#c5bfae').at([0, 0.05, 0.17], () => m.box(0, 0, 0.055, 0.28, 0.008, 0.13, { r: 0.003 }), 0, 6); m.mat('lam', '#f2f1ec').at([0, 0.058, 0.17], () => m.box(0, 0.002, 0.045, 0.21, 0.008, 0.16, { r: 0.001 }), 0, 6);
  if (!m.lod) { m.mat('plastic', '#7fae6a').box(0.15, 0.2515, 0.11, 0.018, 0.004, 0.018, { r: 0.002 }); m.mat('plastic', '#57585a').box(0, 0.2515, -0.06, 0.24, 0.003, 0.12, { r: 0.001 }); }
}
/** Ceiling bracket of a projector that has been taken down: pole, box of sockets, leads hanging. Hangs from y = 0. */
function projectorMount(m: Model, drop = 0.42): void {
  m.hung = true; m.mat('paint', '#dad8d0').lathe([[0.05, -0.012], [0.05, 0], [0, 0]], 16); m.tube([[0, 0, 0], [0, -drop, 0]], 0.013, { n: 8 }); m.at([0, -drop - 0.035, 0], () => { m.box(0, 0, 0, 0.19, 0.075, 0.12, { r: 0.006 }); m.mat('steel', '#8f9496').box(0, -0.041, 0, 0.13, 0.006, 0.16, { r: 0.002 }); m.mat('plastic', '#2a2b2d'); for (const x of [-0.05, 0, 0.05]) m.box(x, 0.004, 0.061, 0.022, 0.03, 0.004, { r: 0.001 }); });
  const y = -drop - 0.07; m.mat('rubber', BLACK); m.tube([[-0.05, y, 0.03], [-0.13, y - 0.12, 0.04], [-0.08, y - 0.3, 0.02], [0.02, y - 0.14, 0.0], [0.05, y - 0.02, 0.02]], 0.0045, { bend: 0.08, n: 5 }); m.tube([[0.03, y, -0.02], [0.05, y - 0.2, -0.03], [0.035, y - 0.52, 0.0]], 0.004, { bend: 0.1, n: 5 }); m.tube([[0.0, y, 0.04], [0.09, y - 0.1, 0.05], [0.11, y - 0.36, 0.03]], 0.004, { bend: 0.08, n: 5 }); m.mat('plastic', '#2f4f9a').box(0.035, y - 0.545, 0, 0.034, 0.05, 0.014, { r: 0.003 }); m.mat('plastic', BLACK).box(0.11, y - 0.385, 0.03, 0.02, 0.05, 0.016, { r: 0.003 });
}
/** Lamp of the lobby (2022, 5:52): a finned grey housing over a shallow dish, on a hook `drop` below the ceiling at y = 0. */
function bayLamp(m: Model, drop = 0.16): void {
  m.hung = true; m.mat('steel', '#8d9194').tube([[0, 0, 0], [0, -drop * 0.55, 0], [0.018, -drop * 0.8, 0], [0, -drop - 0.01, 0]], 0.0045, { bend: 0.02, n: 6 }); m.mat('rubber', '#1b1c1e').tube([[0.05, 0, 0.01], [0.06, -drop * 0.4, 0.02], [0.03, -drop * 0.9, 0.01], [0.02, -drop - 0.02, 0]], 0.005, { bend: 0.05, n: 5 });
  m.at([0, -drop, 0], () => {
    m.mat('paint', '#787d80').lathe([[0, 0], [0.075, 0], [0.082, -0.008], [0.082, -0.05], [0.07, -0.056], [0.06, -0.056], [0.06, -0.15], [0.085, -0.158], [0.085, -0.172]], 22); if (!m.lod) for (let i = 0; i < 16; i++) m.at([0, -0.103, 0], () => m.box(0, 0, 0.07, 0.006, 0.094, 0.024, { r: 0.001 }), i * 22.5);
    m.mat('chrome', '#c3c7c8').lathe([[0.086, -0.166], [0.12, -0.176], [0.165, -0.2], [0.168, -0.206], [0.163, -0.206], [0.118, -0.184], [0.08, -0.176], [0, -0.174]], 26); m.mat('gloss', '#f4f1e2').lathe([[0.07, -0.174], [0.06, -0.19], [0.03, -0.199], [0, -0.2]], 16);
  });
}
/** Tall cream cabinet of the lab, 2.5 wide: a slot of glass with round ends in each outer door, small doors in two heights between them, oval handles. Front to +z. */
function labCabinet(m: Model, W = 2.5, h = 2.05, d = 0.45): void {
  m.mat('lam', CREAM, { touch: 0.4 }).box(0, h / 2 + 0.03, -0.012, W, h - 0.06, d - 0.03, { r: 0.004, grain: 'y' }); m.mat('plastic', '#2a2b2c').box(0, 0.03, -0.03, W - 0.04, 0.06, d - 0.08, { r: 0.003 });
  const z = d / 2 - 0.018, a = 0.44, mid = W / 2 - a; for (const s of [-1, 1]) { const x = s * (W / 2 - a / 2); m.mat('lam', CREAM, { touch: 0.45 }).box(x, h / 2 + 0.03, z, a - 0.008, h - 0.07, 0.02, { r: 0.004, grain: 'y' }); m.at([x + s * -0.06, h * 0.56, z + 0.0102], () => { m.mat('plastic', '#18191b').plate(rrect(0.14, h * 0.66, 0.068, 8), 0, 0.006, { r: 0.002 }); m.mat('gloss', '#59625f').plate(rrect(0.1, h * 0.66 - 0.04, 0.049, 8), 0.005, 0.0075, { r: 0.001 }); }, 0, 90); m.mat('chrome', '#b4b8ba').tube([[x - s * 0.17, 0.98, z + 0.01], [x - s * 0.17, 0.98, z + 0.035], [x - s * 0.17, 1.1, z + 0.035], [x - s * 0.17, 1.1, z + 0.01]], 0.006, { bend: 0.01, n: 7 }); }
  const n = Math.max(2, Math.round((mid * 2) / 0.42)), w = (mid * 2) / n; for (let i = 0; i < n; i++) { const x = -mid + (i + 0.5) * w; for (const [y0, y1, c, g] of [[0.07, 0.82, '#87918a', 0], [0.83, 1.28, '#87918a', 1], [1.29, 1.7, '#d4cfc1', 1], [1.71, h - 0.01, CREAM, 0]] as [number, number, string, number][]) { m.mat('lam', c, { touch: 0.5 }).box(x, (y0 + y1) / 2, z, w - 0.008, y1 - y0 - 0.008, 0.02, { r: 0.003 }); if (g) m.mat('gloss', '#565e5b').box(x, (y0 + y1) / 2, z + 0.0102, w - 0.07, y1 - y0 - 0.07, 0.002, { r: 0 }); } if (!m.lod) { m.mat('plastic', '#1c1d1f').at([x, h - 0.17, z + 0.0102], () => m.plate(rrect(0.05, 0.1, 0.024, 6), 0, 0.006, { r: 0.002 }), 0, 90); m.box(x + (i % 2 ? -1 : 1) * (w / 2 - 0.05), 0.72, z + 0.014, 0.018, 0.018, 0.016, { r: 0.004 }); } }
}
/** Window curtain pushed to one side, `h` long and `w` wide as it hangs: y = 0 is its rail, the wall is at z = 0. */
function curtain(m: Model, h = 1.8, w = 0.34, seed = 1): void {
  m.hung = true; m.mat('cloth', '#d99c7c', { tint: true }); const waist = (v: number): number => 1 - 0.3 * Math.exp(-(((v - 0.62) / 0.16) ** 2));
  m.sheet((u, v) => { const x = (u - 0.5) * w * waist(v) * (1 + 0.1 * v), f = u * 6.283 * 5.5 + odd(seed) * 6; return [x, -h * v, 0.07 + 0.032 * Math.sin(f + v * 1.1) * (0.75 + 0.35 * v) + 0.014 * Math.sin(f * 2.3 + v * 3 + seed)]; }, 56, 12, 0.003, { su: 1.3, sv: h, touch: (_u, v) => 0.5 - 0.2 * v });
}
/** Handling arm on its plate, 0.6 high: painted links with turned joints, a two-finger gripper over the work at +z. */
function robotArm(m: Model): void {
  const OR = '#d06a1e'; m.mat('steel', '#9a9ea0').box(0, 0.006, 0, 0.34, 0.012, 0.34, { r: 0.003 }); m.mat('paint', OR, { touch: 0.5 }).lathe([[0.095, 0.012], [0.095, 0.05], [0.075, 0.07], [0.07, 0.15], [0.06, 0.16], [0, 0.16]], 24);
  const joint = (p: P3, r: number, w: number): void => { m.mat('plastic', '#25272a').at(p, () => m.lathe([[0, -w / 2], [r * 0.9, -w / 2], [r, -w / 2 + 0.006], [r, w / 2 - 0.006], [r * 0.9, w / 2], [0, w / 2]], 20), 0, 0, 90); };
  const a: P3 = [0, 0.2, 0], b: P3 = [0, 0.5, -0.1], c: P3 = [0, 0.56, 0.2], d: P3 = [0, 0.4, 0.27]; joint(a, 0.058, 0.13); joint(b, 0.048, 0.11); joint(c, 0.034, 0.08); m.mat('paint', OR, { touch: 0.5 });
  for (const s of [-1, 1]) { m.bar([s * 0.045, a[1], a[2]], [s * 0.04, b[1], b[2]], 0.02, 0.085, { r: 0.008 }, [0, 0, 1]); } m.bar(b, c, 0.06, 0.07, { r: 0.016 }, [0, 1, 0]); m.mat('plastic', '#25272a').bar(c, d, 0.04, 0.045, { r: 0.01 }, [0, 0, 1]); m.mat('steel', '#b4b8ba'); for (const s of [-1, 1]) m.box(s * 0.022, d[1] - 0.03, d[2] + 0.014, 0.008, 0.07, 0.02, { r: 0.002 });
  m.mat('rubber', '#151618').tube([[0.05, 0.1, -0.06], [0.085, 0.3, -0.12], [0.06, 0.52, -0.15], [0.05, 0.6, 0.02], [0.03, 0.57, 0.18]], 0.008, { bend: 0.08, n: 6 });
}
/** Drone with six arms, half built (film 10:46): carbon plates, motors, blades, white foam and wiring on top, a green ducted fan in front. 0.7 across. */
function drone(m: Model): void {
  m.mat('plastic', '#17181a').plate(Array.from({ length: 6 }, (_, i): P2 => [Math.cos((i + 0.5) * 1.0472) * 0.11, Math.sin((i + 0.5) * 1.0472) * 0.11]), 0.1, 0.103, { r: 0.001 }); m.plate(Array.from({ length: 6 }, (_, i): P2 => [Math.cos((i + 0.5) * 1.0472) * 0.095, Math.sin((i + 0.5) * 1.0472) * 0.095]), 0.14, 0.143, { r: 0.001 });
  for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3 + 0.2, c = Math.cos(t), s = Math.sin(t), e: P3 = [c * 0.3, 0.12, s * 0.3]; m.mat('plastic', '#1d1e21').tube([[c * 0.06, 0.12, s * 0.06], e], 0.009, { n: 8 }); m.at([e[0], 0.128, e[2]], () => { m.mat('steel', '#6c7073').lathe([[0.016, 0], [0.017, 0.006], [0.017, 0.022], [0.012, 0.028], [0.003, 0.03], [0.003, 0.044], [0, 0.044]], 12); m.mat('plastic', '#c8752c').lathe([[0.0175, 0.007], [0.0175, 0.013]], 12); });
    if (i !== 4) m.at([e[0], 0.166, e[2]], () => { m.mat('plastic', i % 3 ? '#1b1c1e' : '#d9dad7'); for (const q of [0, 180]) m.at([0, 0, 0], () => m.at([0.065, 0, 0], () => m.plate([[-0.06, -0.008], [-0.01, -0.014], [0.05, -0.007], [0.056, 0], [0.04, 0.007], [-0.06, 0.006]], 0, 0.002, { r: 0.0006 }), 0, 9), q); }, odd(i, 3) * 180);
    m.mat('plastic', '#1b1c1e').tube([[c * 0.1, 0.1, s * 0.1], [c * 0.16, 0.05, s * 0.16], [c * 0.19, 0.005, s * 0.19]], 0.005, { bend: 0.02, n: 6 }); }
  m.mat('lam', '#dcdcd6'); for (const [x, z, r] of [[-0.05, -0.02, 20], [0.045, 0.01, -35], [0, -0.06, 75]]) m.at([x, 0.15, z], () => m.box(0, 0.004, 0, 0.13, 0.005, 0.05, { r: 0.001 }), r, 4); m.mat('plastic', '#245a35').box(0, 0.156, 0.02, 0.05, 0.006, 0.05, { r: 0.001 }); m.mat('plastic', '#2b57a5').box(0, 0.085, -0.01, 0.046, 0.032, 0.13, { r: 0.006 });
  const col = ['#c23a2c', '#1a1b1c', '#d3b22c', '#3a62b8']; for (let i = 0; i < 4; i++) m.mat('plastic', col[i]).tube([[0.02 - i * 0.012, 0.155, 0.03], [0.05 - i * 0.03, 0.19 + i * 0.008, -0.03], [-0.04 + i * 0.02, 0.165, -0.08], [-0.02 + i * 0.01, 0.105, -0.07]], 0.0025, { bend: 0.03, n: 5 });
  m.at([0, 0.085, 0.13], () => { m.mat('plastic', '#3aa14a'); const ring: P3[] = Array.from({ length: m.lod ? 10 : 24 }, (_, i) => { const t = (i / (m.lod ? 10 : 24)) * Math.PI * 2; return [Math.cos(t) * 0.07, Math.sin(t) * 0.07, 0]; }); m.tube(ring, 0.008, { closed: true, n: 8 }); m.at([0, 0, 0], () => m.lathe([[0.02, -0.01], [0.02, 0.01], [0, 0.012]], 12), 0, 90); for (let i = 0; i < 3; i++) m.at([0, 0, 0], () => m.at([0.042, 0, 0], () => m.box(0, 0, 0, 0.05, 0.022, 0.003, { r: 0.001 }), 0, 28), 0, 0, i * 120 + 15); }, 24);
}
/** Board on a wall in a broad black frame, nothing on it here (the builder lays the writing over it): the sheet is at z = 0, y = 0 its middle. */
function blackFrameBoard(m: Model, w = 4.8, h = 1.2): void {
  m.hung = true; m.mat('gloss', '#e9eae8').box(0, 0, -0.008, w, h, 0.014, { r: 0 }); m.mat('paint', '#141517', { touch: 0.5 }); for (const s of [-1, 1]) { m.box(0, s * (h / 2 + 0.018), -0.001, w + 0.072, 0.046, 0.028, { r: 0.004, grain: 'x' }); m.box(s * (w / 2 + 0.018), 0, -0.001, 0.046, h, 0.028, { r: 0.004, grain: 'y' }); } m.at([w * 0.18, -h / 2 - 0.02, 0.035], () => { m.box(0, 0, 0, 0.7, 0.006, 0.06, { r: 0.002 }); m.mat('plastic', '#2747a0').tube([[-0.1, 0.012, 0], [0.03, 0.012, 0.01]], 0.008); m.mat('plastic', '#1d1e20').tube([[0.1, 0.012, 0.01], [0.23, 0.012, -0.005]], 0.008); m.mat('cloth', '#5a5f68').box(-0.22, 0.017, 0, 0.11, 0.028, 0.045, { r: 0.006 }); });
}
/** Back plate of a big flat television, leaning or hung: pressed steel with ribs and holes, `w` wide. Back at z = 0. */
function panelBack(m: Model, w = 1.25, h = 0.72): void {
  m.mat('steel', '#b9b6ac', { touch: 0.4 }).plate(rrect(w, h, 0.03, 4).map(([x, z]): P2 => [x, z + h / 2]), 0, 0.018, { r: 0.005 }); m.at([0, 0, 0], () => { for (const [x, y, a, b] of [[0, h * 0.5, w * 0.34, h * 0.56], [-w * 0.33, h * 0.5, w * 0.2, h * 0.7], [w * 0.33, h * 0.5, w * 0.2, h * 0.7]]) m.at([x, 0.018, y], () => m.plate(rrect(a, b, 0.03, 4), 0, 0.008, { r: 0.004 })); m.mat('plastic', '#1b1c1e'); for (const [x, y] of [[-w * 0.33, h * 0.3], [w * 0.33, h * 0.72], [0, h * 0.4], [-w * 0.33, h * 0.75], [w * 0.33, h * 0.28]]) m.at([x, 0.026, y], () => m.lathe([[0.02, 0], [0, 0.0006]], 12)); });
}

export const LAB_THINGS: Record<string, (m: Model, a: number[]) => void> = {
  chair_lab: labChair, desk_lab: (m, a) => labDesk(m, a[0], a[1], a[2]), counter_lab: (m, a) => labCounter(m, a[0], a[1], a[2]), pc_tower: (m, a) => tower(m, a[0]), screen: (m, a) => screen(m, a[0], a[1]), keyboard, drives: (m, a) => drives(m, a[0], a[1]),
  carton: (m, a) => carton(m, a[0], a[1], a[2], a[3]), printer, projector_mount: (m, a) => projectorMount(m, a[0]), lamp_bay: (m, a) => bayLamp(m, a[0]), cabinet_lab: (m, a) => labCabinet(m, a[0], a[1], a[2]), curtain: (m, a) => curtain(m, a[0], a[1], a[2]),
  arm_robot: robotArm, drone, board_black: (m, a) => blackFrameBoard(m, a[0], a[1]), panel_back: (m, a) => panelBack(m, a[0], a[1]),
};
