import { lerp, rrect, type Model, type P2, type P3 } from './mesh';
import { screw } from './parts';

/** Fifth part of the furniture kit (models.ts has the rules): what hangs and stands in the halls. On a wall: origin where it is screwed on, looking to +z. */
const TAU = Math.PI * 2, BLACK = '#1b1c1e';
/** Turned part that looks to +z from (x, y, z). */
const knob = (m: Model, x: number, y: number, z: number, prof: P2[], n = 14): void => { m.at([x, y, z], () => m.lathe(prof, n), 0, 90); };

/** Wall fan, 62 cm: wire guard, three twisted blades, green motor on a knuckle and an arm, pull cord. It looks down a little. */
function wallFan(m: Model, turn = 0): void {
  const GREEN = '#1f8a49', far = !!m.lod; m.hung = true;
  m.mat('plastic', GREEN).box(0, -0.16, 0.014, 0.13, 0.19, 0.028, { r: 0.012, touch: 0.4 }); m.mat('paint', BLACK).tube([[0, -0.2, 0.02], [0, -0.21, 0.13], [0, -0.13, 0.22], [0, 0.03, 0.27]], 0.0165, { bend: 0.07, n: far ? 6 : 14 });
  if (!far) { m.mat('steel', '#a9adb1'); for (const [x, y] of [[-0.045, -0.09], [0.045, -0.09], [-0.045, -0.23], [0.045, -0.23]] as P2[]) m.at([x, y, 0.028], () => screw(m, 0, 0, 0, 0.006), 0, 90); m.mat('plastic', BLACK); for (let i = 0; i < 4; i++) m.box(-0.033 + i * 0.022, -0.155, 0.03, 0.014, 0.011, 0.008, { r: 0.002 }); }
  m.at([0, 0.1, 0.42], () => {
    m.mat('plastic', GREEN, { touch: 0.5 }); knob(m, 0, 0, -0.2, [[0, 0], [0.045, 0.002], [0.07, 0.016], [0.078, 0.04], [0.078, 0.115], [0.07, 0.128], [0.045, 0.132]], far ? 10 : 30); m.mat('plastic', BLACK).box(0, -0.075, -0.15, 0.036, 0.05, 0.05, { r: 0.008 }); m.at([0.022, -0.085, -0.15], () => m.lathe([[0.016, 0], [0.016, 0.012], [0.012, 0.016], [0, 0.016]], far ? 6 : 14), 0, 0, -90);
    if (!far) { m.mat('plastic', '#15633a'); for (let i = 0; i < 12; i++) m.at([0, 0, -0.14], () => m.box(0, 0.0778, 0, 0.007, 0.002, 0.055, { r: 0 }), 0, 0, i * 30); }
    m.mat('plastic', '#33383d', { touch: 0.3 }); knob(m, 0, 0, -0.03, [[0.05, 0], [0.05, 0.05], [0.04, 0.062], [0, 0.066]], far ? 8 : 24);
    for (let i = 0; i < 3; i++) m.at([0, 0, 0], () => m.sheet((u, v) => { // broad blade, twisted, its leading edge swept
      const r = lerp(0.042, 0.272, v), w = 0.36 + 0.62 * Math.sin(Math.min(1, v * 1.25) * 1.45) - 0.34 * Math.max(0, v - 0.72) ** 1.2 * 3, a = (u - 0.5) * w * 1.15 + v * 0.34, z = (0.5 - u) * lerp(0.05, 0.034, v) + 0.006 * Math.sin(u * Math.PI);
      return [-Math.sin(a) * r, Math.cos(a) * r, z];
    }, far ? 3 : 9, far ? 2 : 8, 0.0022, { su: 0.16, sv: 0.24, one: false }), 0, 0, i * 120 + turn);
    // guard: two domes of wire and the band that clips them together
    m.mat('steel', '#2a2c2f'); const ring = (r: number, z: number, t: number, k: number): void => { m.tube(Array.from({ length: k }, (_, i): P3 => [Math.cos((i / k) * TAU) * r, Math.sin((i / k) * TAU) * r, z]), t, { closed: true, n: far ? 3 : 5 }); };
    ring(0.311, 0, 0.0065, far ? 16 : 44); for (const [r, z] of (far ? [[0.16, 0.078]] : [[0.115, 0.088], [0.205, 0.066], [0.272, 0.034], [0.2, -0.07]]) as P2[]) ring(r, z, 0.0021, far ? 12 : 36);
    const N = far ? 9 : 40; for (let i = 0; i < N; i++) m.at([0, 0, 0], () => m.tube(far ? [[0, 0.05, 0.095], [0, 0.2, 0.066], [0, 0.311, 0]] : [[0, 0.05, 0.095], [0, 0.13, 0.086], [0, 0.22, 0.06], [0, 0.285, 0.026], [0, 0.311, 0]], far ? 0.003 : 0.0015, { n: far ? 3 : 4 }), 0, 0, (i / N) * 360);
    const M = far ? 6 : 26; for (let i = 0; i < M; i++) m.at([0, 0, 0], () => m.tube([[0, 0.07, -0.085], [0, 0.2, -0.07], [0, 0.285, -0.035], [0, 0.311, 0]], far ? 0.003 : 0.0015, { n: far ? 3 : 4 }), 0, 0, (i / M) * 360 + 5);
    m.mat('plastic', GREEN); knob(m, 0, 0, 0.088, [[0.053, 0], [0.053, 0.008], [0.045, 0.014], [0, 0.017]], far ? 8 : 28); if (!far) m.mat('chrome', '#c9ccce').at([0, 0, 0.1055], () => m.plate(rrect(0.045, 0.014, 0.004, 3), 0, 0.0012, { r: 0.0004 }), 0, 90);
  }, 0, 18);
  if (!far) { m.mat('cloth', '#d8d5ca').tube([[0.03, -0.17, 0.03], [0.034, -0.25, 0.042], [0.033, -0.56, 0.036]], 0.0011, { bend: 0.02, n: 4 }); m.mat('plastic', '#e4e2da').at([0.033, -0.585, 0.036], () => m.lathe([[0, 0], [0.006, 0.004], [0.007, 0.014], [0.003, 0.026], [0, 0.027]], 12)); }
}

/** One marigold head: a flat tuft, its rim cut by the petals. */
function bloom(m: Model, p: P3, r: number, k: number): void { m.at(p, () => m.lathe(m.lod ? [[r * 0.7, -r * 0.4], [r, 0.05 * r], [0, r * 0.7]] : [[r * 0.5, -r * 0.55], [r * 0.9, -r * 0.3], [r, 0.06 * r], [r * 0.84, r * 0.4], [r * 0.5, r * 0.66], [0, r * 0.6]], m.lod ? 5 : 10), k * 47, 14 * Math.sin(k * 3.7), 14 * Math.cos(k * 2.3)); }
/** Brass lamp of five wicks as it stands on a stage, 1.43 m, a garland wound round its stem, in a ring of marigolds. */
function brassLamp(m: Model): void {
  const far = !!m.lod, n = far ? 10 : 36, OR = '#e07f12', YE = '#ecba1d', WH = '#f2ead6', rows: [number, number, string][] = far ? [[0.31, 12, OR], [0.21, 9, YE]] : [[0.342, 44, OR], [0.3, 38, OR], [0.258, 34, YE], [0.218, 28, YE], [0.186, 26, OR]];
  m.mat('leaf', '#35562a', { touch: 0.3 }).lathe([[0.372, 0], [0.37, 0.008], [0.16, 0.012]], far ? 12 : 40); let q = 0; for (const [r, k, c] of rows) { m.mat('cloth', c, { touch: 0.5 }); for (let i = 0; i < k; i++) { const a = ((i + (q % 2) * 0.5) / k) * TAU; bloom(m, [Math.cos(a) * r, 0.026 + 0.004 * Math.sin(i * 5.1 + r * 40), Math.sin(a) * r], r > 0.28 || far ? 0.025 * (far ? 2 : 1) : 0.0245, q++); } q++; }
  // turned in pieces: foot, stem with its knops, oil bowl, spire
  m.mat('chrome', '#d8a53c', { touch: 0.8 }).lathe([[0.168, 0.01], [0.17, 0.03], [0.163, 0.042], [0.15, 0.046], [0.142, 0.06], [0.118, 0.07], [0.098, 0.092], [0.064, 0.108], [0.046, 0.132], [0.034, 0.168], [0.03, 0.19]], n);
  for (const y of [0.19, 0.44, 0.69]) m.lathe([[0.024, y], [0.042, y + 0.012], [0.055, y + 0.03], [0.042, y + 0.048], [0.026, y + 0.058], [0.034, y + 0.068], [0.026, y + 0.078], [0.0195, y + 0.1], [0.018, y + 0.17], [0.0215, y + 0.235], [0.024, y + 0.25]], n);
  m.lathe([[0.024, 0.94], [0.046, 0.955], [0.05, 0.968], [0.03, 0.985], [0.022, 1.02], [0.03, 1.06], [0.06, 1.085], [0.1, 1.1]], n);
  const star = (a: number): number => 0.112 + 0.06 * Math.max(0, Math.cos(a * 2.5 + Math.PI / 4) ** 2) ** 2.2; // five lips for the wicks
  m.sheet((u, v) => { const a = -u * TAU, k = v < 0.5 ? v * 2 : 1, r = k * star(a); return [Math.cos(a) * r, 1.1 + 0.026 * k ** 3 * (v < 0.5 ? 1 : 1) + (v < 0.5 ? 0 : (v - 0.5) * 0.02), Math.sin(a) * r]; }, far ? 20 : 70, far ? 3 : 8, 0.0034, { su: 0.9, sv: 0.15 });
  m.lathe([[0.034, 1.1], [0.026, 1.118], [0.014, 1.13], [0.013, 1.17], [0.028, 1.186], [0.034, 1.204], [0.024, 1.222], [0.012, 1.234], [0.01, 1.262], [0.021, 1.276], [0.024, 1.292], [0.014, 1.312], [0.007, 1.352], [0.0045, 1.4], [0, 1.43]], far ? 8 : 26);
  if (!far) for (let i = 0; i < 5; i++) { const a = -((i + 0.0) * TAU) / 5 - TAU / 20 + Math.PI / 10 - Math.PI / 10; m.mat('cloth', '#d9cdb2').tube([[Math.cos(a) * 0.09, 1.113, Math.sin(a) * 0.09], [Math.cos(a) * 0.14, 1.124, Math.sin(a) * 0.14], [Math.cos(a) * 0.172, 1.142, Math.sin(a) * 0.172]], 0.0032, { n: 5 }); m.mat('cloth', '#1a1512').at([Math.cos(a) * 0.172, 1.142, Math.sin(a) * 0.172], () => m.lathe([[0.0034, 0], [0.0026, 0.007], [0, 0.009]], 6)); }
  // garland: wound down the stem in threes, two of orange and one of jasmine, its end hanging free
  const G = far ? 16 : 84; for (let i = 0; i < G; i++) { const t = i / (G - 1), a = t * TAU * 5.2, y = 0.98 - t * 0.74, r = 0.05 + 0.006 * Math.sin(i * 2.1); m.mat('cloth', i % 9 < 6 ? OR : WH, { touch: 0.5 }); bloom(m, [Math.cos(a) * r, y, Math.sin(a) * r], (i % 9 < 6 ? 0.0175 : 0.0145) * (far ? 1.9 : 1), i); }
}

/** Stage loudspeaker hung from two ropes of length `rope`: w × h × d, origin in the middle of its top, it looks to +z and a little down. */
function hungSpeaker(m: Model, w = 0.64, h = 0.9, d = 0.45, rope = 1): void {
  const far = !!m.lod, T = -4; m.hung = true;
  m.at([0, 0, 0], () => {
    m.mat('paint', '#1c1d1f', { touch: 0.45 }).at([0, -h, 0], () => m.plate([[-w * 0.33, -d / 2], [w * 0.33, -d / 2], [w / 2, d * 0.18], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, d * 0.18]], 0, h, { r: far ? 0 : 0.011 }));
    m.mat('perf', '#26282b').sheet((u, v) => [(u - 0.5) * (w - 0.05), -h + 0.03 + v * (h - 0.06), d / 2 + 0.004 + 0.014 * (1 - (2 * u - 1) ** 2)], far ? 2 : 10, far ? 1 : 3, 0.004, { su: w, sv: h }); if (far) return;
    m.mat('steel', '#8f9397').box(0, -h + 0.075, d / 2 + 0.021, 0.09, 0.022, 0.003, { r: 0.001 });
    for (const s of [-1, 1]) { m.mat('plastic', '#0d0e0f').at([s * (w / 2 + 0.0006), -h * 0.5, d * 0.34], () => m.plate(rrect(0.06, 0.17, 0.02, 3), -0.001, 0.001, { r: 0 }), 0, 0, 90); m.mat('rubber', '#2a2c2f', { touch: 0.9 }).tube([[s * w / 2, -h * 0.5 - 0.07, d * 0.34], [s * (w / 2 + 0.03), -h * 0.5 - 0.05, d * 0.34], [s * (w / 2 + 0.03), -h * 0.5 + 0.05, d * 0.34], [s * w / 2, -h * 0.5 + 0.07, d * 0.34]], 0.009, { bend: 0.02, n: 10 }); }
    m.mat('rubber', '#151617').tube([[0.05, -h * 0.72, -d / 2], [0.055, -h * 0.72, -d / 2 - 0.05], [0.06, -h * 0.4, -d / 2 - 0.045], [0.05, 0.02, -d / 2 - 0.02], [0.04, rope, -d / 2 + 0.1]], 0.007, { bend: 0.06, n: 7 });
  }, 0, -T);
  for (const s of [-1, 1]) for (const z of [-d * 0.28, d * 0.3]) { const x = s * w * 0.3; m.mat('steel', '#7d8286'); if (!far) { m.box(x, 0.004, z, 0.05, 0.008, 0.05, { r: 0.0015 }); m.tube([[x - 0.014, 0.008, z], [x - 0.016, 0.03, z], [x, 0.046, z], [x + 0.016, 0.03, z], [x + 0.014, 0.008, z]], 0.0042, { bend: 0.012, n: 7 }); } m.tube([[x, 0.04, z], [s * w * 0.3, rope, z * 0.2]], 0.0032, { n: far ? 3 : 6 }); }
}

/** P E S U in raised blue letters 28 cm high, 74 cm wide in all; origin below the middle, on the board they are screwed to. */
function letters(m: Model): void {
  const S: P2[] = [[-0.0175, 0], [0.0175, 0], [0.0175, 0.036], [-0.0175, 0.036]], h = 0.2625, b = 0.0175, w = 0.105, arc = (cx: number, cy: number, rx: number, ry: number, a: number, e: number, n = 9): P2[] => Array.from({ length: n }, (_, i) => { const t = lerp(a, e, i / (n - 1)) * Math.PI; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
  const mid = (h + b) / 2, q = (h - b) / 4, L: P2[][][] = [
    [[[0, 0], [0, h + 0.0175]], [[0, h], [w * 0.45, h], ...arc(w * 0.45, h - q, w * 0.55, q, 0.5, -0.5), [w * 0.45, h - 2 * q], [0, h - 2 * q]]],
    [[[0, 0], [0, h + 0.0175]], [[0, h], [w + 0.01, h]], [[0, mid], [w - 0.012, mid]], [[0, b], [w + 0.01, b]]],
    [[...arc(w / 2, h - q, w / 2, q, 0.12, 1.5, 13), ...arc(w / 2, b + q, w / 2, q, 0.5, -0.88, 13)]],
    [[[0, h + 0.0175], [0, b + w / 2], ...arc(w / 2, b + w / 2, w / 2, w / 2, 1, 2, 13), [w, b + w / 2], [w, h + 0.0175]]],
  ];
  m.hung = true; m.mat('gloss', '#2449b8', { touch: 0.5 }); L.forEach((strokes, i) => m.at([-0.3525 + i * 0.2, 0, 0], () => { for (const s of strokes) m.sweep(S, s.map(([x, y]): P3 => [x, 0, -y]), { cap: true, r: m.lod ? 0 : 0.003 }); }, 0, 90));
}

const DARK = '#4b2517';
/** Seat without legs: a board on the floor with a flat cushion, a low back of turned spindles leaning 12°. Whoever sits on it looks to +z. `k` 1: cushion of another cloth, slid forward. */
function floorSeat(m: Model, k = 0): void {
  const n = m.lod ? 6 : 12;
  m.mat('wood', DARK, { touch: 0.45 }).plate(rrect(0.46, 0.47, 0.03, m.lod ? 1 : 4), 0, 0.042, { r: m.lod ? 0 : 0.006, grain: 'x' });
  m.mat('cloth', k ? '#3c3f46' : '#5a2426', { touch: 0.35 }).at([k ? 0.012 : -0.004, 0.068, k ? 0.035 : 0.012], () => m.cushion(0, 0, 0, 0.415, 0.052, 0.41, 0.022, 0.011), k ? 4 : -2);
  m.at([0, 0.03, -0.2], () => {
    m.mat('wood', DARK, { touch: 0.6 }); for (const s of [-1, 1]) m.at([s * 0.2, 0, 0], () => m.lathe([[0.02, 0], [0.02, 0.09], [0.015, 0.1], [0.019, 0.115], [0.016, 0.2], [0.0185, 0.29], [0.014, 0.36], [0.0195, 0.375], [0.0195, 0.455], [0.012, 0.463], [0.0175, 0.482], [0.014, 0.5], [0, 0.507]], n));
    m.bar([-0.19, 0.095, 0], [0.19, 0.095, 0], 0.022, 0.036, { r: 0.004 });
    const arch: P2[] = [[-0.19, -0.385]]; for (let i = 0; i <= 10; i++) { const x = lerp(-0.19, 0.19, i / 10); arch.push([x, -(0.44 + 0.024 * Math.cos((x / 0.19) * (Math.PI / 2)))]); } arch.push([0.19, -0.385]); m.at([0, 0, 0], () => m.plate(arch, -0.011, 0.011, { r: m.lod ? 0 : 0.004, grain: 'x' }), 0, 90);
    for (let i = 0; i < 5; i++) m.at([(i - 2) * 0.064, 0.105, 0], () => m.lathe([[0.0075, 0], [0.0075, 0.035], [0.0115, 0.05], [0.0075, 0.066], [0.0095, 0.15], [0.0075, 0.225], [0.0115, 0.24], [0.0075, 0.255], [0.0075, 0.29]], m.lod ? 5 : 9));
  }, 0, -12);
}
/** Low table for people on the floor, 42 cm high: thick top with worn edges, apron, turned feet, a rail near the floor at both ends. */
function floorTable(m: Model, w: number, d: number): void {
  const H = 0.42, x = w / 2 - 0.07, z = d / 2 - 0.07; m.mat('wood', '#5b2f1d', { touch: 0.7 }).plate(rrect(w, d, 0.025, m.lod ? 1 : 4), H - 0.032, H, { r: m.lod ? 0 : 0.007, grain: 'x' });
  m.mat('wood', DARK, { touch: 0.4 }); for (const s of [-1, 1]) { m.box(0, H - 0.066, s * z, w - 0.18, 0.066, 0.022, { r: 0.003 }); m.box(s * x, H - 0.066, 0, 0.022, 0.066, d - 0.18, { r: 0.003 }); m.box(s * x, 0.085, 0, 0.026, 0.034, d - 0.18, { r: 0.004 }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { m.box(a * x, H - 0.072, b * z, 0.056, 0.08, 0.056, { r: 0.004 }); m.box(a * x, 0.088, b * z, 0.056, 0.07, 0.056, { r: 0.004 }); m.at([a * x, 0, b * z], () => m.lathe([[0.019, 0], [0.026, 0.012], [0.026, 0.028], [0.017, 0.042], [0.017, 0.055]], m.lod ? 6 : 14)); m.at([a * x, 0.12, b * z], () => m.lathe([[0.019, 0], [0.025, 0.014], [0.018, 0.03], [0.0215, 0.1], [0.018, 0.165], [0.025, 0.18], [0.019, 0.192], [0.019, 0.2]], m.lod ? 6 : 14)); }
}

export const HALLS: Record<string, (m: Model, a: number[]) => void> = { fan_wall: (m, a) => wallFan(m, a[0]), lamp_brass: brassLamp, letters_pesu: letters, seat_floor: (m, a) => floorSeat(m, a[0]), table_floor: (m, a) => floorTable(m, a[0], a[1]), speaker_hung: (m, a) => hungSpeaker(m, a[0], a[1], a[2], a[3]) };
