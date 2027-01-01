import { curve, rrect, type Model, type P2, type P3 } from './mesh';
import { screw } from './parts';

/**
 * Furniture kit (models.ts has the rules), the boys' hostel: entrance hall, mess and the canteen in the food court. After the hostel film of
 * 2021 (web_1OVI1TlGEho, 0:48–1:20): black linked chairs with loop arms, steel tables whose round stools hang on the legs, flap gates, long
 * dark tables with benches, white boards on black stands, serving counters behind glass. Clear sheets are not part of the models (the kit has
 * no clear material): the rooms hang them in (hostelRooms.ts, canteen.ts).
 */
const BLACK = '#17181a', INOX = '#b9bdbf', WALNUT = '#4a2a1c';

/** `n` seats of black perforated steel on one beam, round backs, loop arms of bent tube. */
function linked(m: Model, n = 3, pitch = 0.62): void {
  const L = n * pitch, S = [[0.235, 0.402], [0.225, 0.425], [0.12, 0.43], [-0.06, 0.41], [-0.16, 0.415], [-0.2, 0.45]], nv = m.lod ? 5 : 12;
  for (let i = 0; i < n; i++) m.at([(i + 0.5) * pitch - L / 2, 0, 0], () => {
    m.mat('perf', '#202225', { touch: 0.6 }); m.sheet((u, v) => { const [z, y] = curve(S, v), x = u * 2 - 1, w = 0.225 - 0.03 * (1 - v); return [-x * w, y + 0.008 * x ** 4, z]; }, 6, nv, 0.004, { su: 0.45, sv: 0.5, touch: () => 0.7 });
    // the round back: wide and low, its rim a tube that runs down to the beam
    const back = (u: number, v: number): P3 => { const a = Math.PI * (0.02 + 0.96 * u), r = 1 - v; return [-Math.cos(a) * 0.235 * (0.25 + 0.75 * r), 0.56 + Math.sin(a) * 0.29 * r, -0.245 - Math.sin(a) * 0.055 * r + 0.035 * Math.cos(a) ** 2]; };
    m.sheet(back, m.lod ? 8 : 18, 3, 0.004, { su: 0.7, sv: 0.25 });
    m.mat('paint', BLACK, { touch: 0.7 }); const rim: P3[] = Array.from({ length: m.lod ? 6 : 12 }, (_, k) => back(k / (m.lod ? 5 : 11), 0)); m.tube([[-0.2, 0.4, -0.15], [-0.225, 0.5, -0.215], ...rim, [0.225, 0.5, -0.215], [0.2, 0.4, -0.15]], 0.0105, { n: 7 });
    for (const s of [-1, 1]) m.tube([[s * 0.2, 0.395, 0.16], [s * 0.262, 0.44, 0.19], [s * 0.272, 0.6, 0.16], [s * 0.272, 0.645, 0.02], [s * 0.262, 0.62, -0.12], [s * 0.232, 0.6, -0.225]], 0.0105, { bend: 0.07, n: 7 });
    if (!m.lod) for (const s of [-1, 1]) m.bar([s * 0.12, 0.388, 0.14], [s * 0.12, 0.388, -0.12], 0.035, 0.008, { r: 0.002 });
  });
  m.mat('paint', BLACK).bar([-L / 2 + 0.04, 0.348, 0], [L / 2 - 0.04, 0.348, 0], 0.05, 0.075, { r: 0.006 });
  for (const x of n > 1 ? [-L / 2 + pitch * 0.5, L / 2 - pitch * 0.5] : [0]) {
    m.mat('paint', BLACK).bar([x, 0.03, 0], [x, 0.33, 0], 0.055, 0.055, { r: 0.007 }, [0, 0, 1]); m.bar([x, 0.032, -0.3], [x, 0.032, 0.3], 0.05, 0.036, { r: 0.008, touch: 0.1 });
    m.mat('plastic', '#d6d6d0'); for (const z of [-0.302, 0.302]) m.box(x, 0.03, z, 0.052, 0.04, 0.012, { r: 0.004 });
  }
}

/**
 * Steel mess table, `L` long: a brushed top on two black castings whose legs curve down like a spider's, a round stool on an arm beside each
 * and two more from the beam between them. `posts` uprights of planed timber for the clear sheets along the middle.
 */
function messTable(m: Model, L = 2.5, posts = 4): void {
  const D = 0.76, X = L / 2 - 0.42;
  m.mat('steel', INOX).box(0, 0.744, 0, L, 0.034, D, { r: 0.006, grain: 'x', touch: 0.8 }); m.mat('steel', '#7d8183').box(0, 0.72, 0, L - 0.06, 0.016, D - 0.06, { r: 0.002, grain: 'x' });
  m.mat('paint', BLACK, { touch: 0.4 }).bar([-X, 0.64, 0], [X, 0.64, 0], 0.05, 0.07, { r: 0.01 });
  for (const x of [-X, X]) {
    m.mat('paint', BLACK, { touch: 0.4 }).box(x, 0.685, 0, 0.1, 0.05, 0.3, { r: 0.012 }); m.box(x, 0.62, 0, 0.11, 0.09, 0.13, { r: 0.02 });
    for (const s of [-1, 1]) {
      m.sweep([[-0.028, -0.032], [0.028, -0.032], [0.028, 0.032], [-0.028, 0.032]], [[x, 0.63, s * 0.04], [x, 0.632, s * 0.16], [x, 0.56, s * 0.28], [x, 0.32, s * 0.37], [x, 0.0, s * 0.44]], { r: 0.008, touch: () => 0.25 });
      m.tube([[x, 0.6, s * 0.1], [x + 0.02, 0.5, s * 0.34], [x + 0.03, 0.42, s * 0.52], [x + 0.03, 0.43, s * 0.7]], 0.021, { bend: 0.09, n: 8 });
    }
  }
  for (const s of [-1, 1]) for (const x of [-X + 0.03, 0, X + 0.03]) m.at([x, 0, s * 0.72], () => {
    m.mat('steel', INOX, { touch: 0.9 }).lathe([[0, 0.452], [0.15, 0.452], [0.163, 0.457], [0.167, 0.466], [0.16, 0.474], [0.1, 0.471], [0, 0.469]], m.lod ? 12 : 26); m.mat('paint', BLACK).lathe([[0.055, 0.43], [0.06, 0.452], [0, 0.452]], 12); if (!m.lod) m.lathe([[0.02, 0.41], [0.03, 0.43], [0.055, 0.43]], 10);
  });
  for (const s of [-1, 1]) m.mat('paint', BLACK).tube([[0, 0.63, s * 0.02], [0, 0.5, s * 0.34], [0, 0.42, s * 0.52], [0, 0.43, s * 0.7]], 0.021, { bend: 0.09, n: 8 });
  for (let i = 0; i < posts; i++) { const x = -L / 2 + 0.16 + (i * (L - 0.32)) / Math.max(1, posts - 1); m.mat('wood', i % 3 === 2 ? '#8f8577' : '#c5ab7e', { touch: 0.6 }).box(x, 1.03, 0, 0.055, 0.54, 0.03, { r: 0.003, grain: 'y' }); if (!m.lod) { m.mat('steel', '#8b8e90'); m.box(x, 0.774, 0.021, 0.05, 0.026, 0.012, { r: 0.002 }); } }
}

/** Long table of the admissions: dark polished top on a frame of square tube, a rail for the feet. */
function longTable(m: Model, L = 1.8, D = 0.6, h = 0.76): void {
  m.mat('lam', WALNUT, { tint: true }).plate(rrect(L, D, 0.012, 3), h - 0.03, h, { r: 0.004, side: ['plastic', '#20120d'], touch: (_x, z) => 0.5 + 0.5 * Math.abs(z) });
  m.mat('paint', BLACK, { touch: 0.3 }); const x = L / 2 - 0.06, z = D / 2 - 0.05, t = 0.03;
  for (const a of [-1, 1]) { for (const b of [-1, 1]) m.box(a * x, (h - 0.03) / 2, b * z, t, h - 0.03, t, { r: 0.004, grain: 'y' }); m.box(a * x, h - 0.05, 0, t, t, 2 * z, { r: 0.004, grain: 'z' }); m.box(a * x, 0.14, 0, t, t, 2 * z, { r: 0.004, grain: 'z', touch: 0.1 }); }
  for (const b of [-1, 1]) m.box(0, h - 0.05, b * z, 2 * x, t, t, { r: 0.004, grain: 'x' }); m.box(0, 0.14, z, 2 * x, t, t, { r: 0.004, grain: 'x', touch: 0.1 });
}
/** Bench with a back board, `L` long: cream laminate on a black frame. Sits looking to +z. */
function backBench(m: Model, L = 1.6): void {
  m.mat('lam', '#d9c98c', { tint: true, touch: 0.8 }).box(0, 0.44, 0.02, L, 0.028, 0.34, { r: 0.006, grain: 'x' }); m.at([0, 0.76, -0.205], () => m.box(0, 0, 0, L, 0.2, 0.022, { r: 0.006, grain: 'x', touch: 0.7 }), 0, -8);
  m.mat('paint', BLACK, { touch: 0.3 }); for (const s of [-1, 1]) { const x = s * (L / 2 - 0.12); m.bar([x, 0, 0.15], [x, 0.425, 0.15], 0.03, 0.03, { r: 0.004 }, [0, 0, 1]); m.bar([x, 0, -0.14], [x, 0.42, -0.14], 0.03, 0.03, { r: 0.004 }, [0, 0, 1]); m.bar([x, 0.4, -0.145], [x, 0.84, -0.205], 0.026, 0.026, { r: 0.004 }, [0, 0, 1]); m.box(x, 0.412, 0.005, 0.03, 0.026, 0.3, { r: 0.003 }); m.box(x, 0.1, 0.005, 0.026, 0.026, 0.28, { r: 0.003 }); }
  m.box(0, 0.1, 0.005, L - 0.24, 0.026, 0.026, { r: 0.003 });
}

/** Cabinet of a flap gate, 1.2 long (z) and a metre high: pale steel, sloped top with a reader and a lamp, a rubber-edged flap of smoked sheet on the sides in `f` (1 = −x, 2 = +x, 3 = both). */
function flapGate(m: Model, f = 3): void {
  const c = '#b6b5ab', P: P2[] = [[-0.6, 0.02], [0.6, 0.02], [0.6, 0.86], [0.5, 0.985], [-0.5, 0.985], [-0.6, 0.86]];
  m.mat('steel', c, { touch: 0.5 }); m.at([0, 0, 0], () => m.at([0, 0, 0], () => m.plate(P.map(([z, y]): P2 => [y, z]), -0.13, 0.13, { r: 0.012 }), 0, 0, 90)); m.mat('plastic', '#1d1e20').box(0, 0.011, 0, 0.22, 0.022, 1.14, { r: 0.002, touch: 0.1 });
  for (const s of [-1, 1]) { m.mat('gloss', '#101113').at([0, 0.925, s * 0.552], () => m.box(0, 0, 0, 0.13, 0.1, 0.006, { r: 0.002 }), 0, s * -51); m.mat('plastic', s > 0 ? '#3aa657' : '#b8342c', { touch: 0.9 }).box(0, 0.989, s * 0.36, 0.05, 0.006, 0.05, { r: 0.002 }); m.mat('perf', '#55585a').box(0, 0.2, s * 0.602, 0.12, 0.1, 0.003, { r: 0 }); }
  if (!m.lod) { m.mat('steel', '#8b8b83'); for (const x of [-0.131, 0.131]) { m.box(x, 0.48, 0.34, 0.002, 0.62, 0.3, { r: 0 }); m.box(x, 0.48, -0.34, 0.002, 0.62, 0.3, { r: 0 }); } }
  for (const [b, s] of [[1, -1], [2, 1]]) { m.mat('rubber', '#141516').box(s * 0.133, 0.66, 0, 0.008, 0.5, 0.06, { r: 0.003 }); if (!(f & b)) continue; m.mat('plastic', '#8a2f2a', { touch: 0.8 }).at([s * 0.135, 0.66, 0], () => m.plate([[0, -0.22], [s * 0.2, -0.17], [s * 0.245, -0.1], [s * 0.245, 0.1], [s * 0.2, 0.17], [0, 0.22]].map(([x, z]): P2 => [x, z]), -0.01, 0.01, { r: 0.006 }), 0, 90); }
}

/** White board `w` × `h` on two black stands with cross feet, its lower edge `y` over the floor; two clips on the top. It looks to +z. */
function standBoard(m: Model, w = 1.8, h = 1.25, y = 0.78): void {
  m.mat('gloss', '#e6e8e6', { touch: 0.5 }).box(0, y + h / 2, 0, w, h, 0.012, { r: 0.001 }); m.mat('ply', '#a06a3c'); for (const s of [-1, 1]) { m.box(0, y + h / 2 + s * (h / 2 + 0.004), 0, w + 0.02, 0.012, 0.018, { r: 0.002, grain: 'x' }); m.box(s * (w / 2 + 0.004), y + h / 2, 0, 0.012, h, 0.018, { r: 0.002, grain: 'y' }); }
  for (const s of [-1, 1]) { const x = s * w * 0.3; m.mat('paint', BLACK, { touch: 0.4 }).box(x, (y + h) / 2 + 0.05, -0.028, 0.032, y + h + 0.1, 0.022, { r: 0.003, grain: 'y' }); m.bar([x, 0.05, -0.028], [x, 0.014, 0.24], 0.03, 0.02, { r: 0.004 }); m.bar([x, 0.05, -0.028], [x, 0.014, -0.27], 0.03, 0.02, { r: 0.004 }); for (const q of [-1, 1]) m.bar([x, 0.05, -0.028], [x + q * 0.2, 0.014, -0.028], 0.03, 0.02, { r: 0.004 }); m.box(x, y + h + 0.012, -0.004, 0.06, 0.034, 0.05, { r: 0.005 }); m.box(x, y - 0.012, -0.004, 0.06, 0.03, 0.05, { r: 0.005 }); }
}

/** Serving counter, `L` long, its front (black polished stone) to +z: steel top with sunk food pans, a rail for the trays, white steel uprights that carry the glass. */
function serveCounter(m: Model, L = 4): void {
  const front = '#17181b', frame = '#2a2c2f';
  m.mat('stone', front, { touch: 0.5 }).box(0, 0.43, 0.02, L, 0.86, 0.62, { r: 0.006, grain: 'x' }); m.mat('rubber', '#111213').box(0, 0.04, 0.0, L - 0.02, 0.08, 0.56, { r: 0.002 }); m.mat('steel', INOX).box(0, 0.877, 0, L + 0.02, 0.034, 0.72, { r: 0.01, grain: 'x', touch: 0.7 });
  if (!m.lod) { m.mat('stone', '#0c0d0e'); const k = Math.round(L / 1.0); for (let i = 1; i < k; i++) m.box(-L / 2 + (i * L) / k, 0.45, 0.331, 0.004, 0.8, 0.002, { r: 0 }); }
  const n = Math.max(1, Math.floor((L - 0.3) / 0.62)), s0 = -((n - 1) * 0.62) / 2, FOOD = ['#8f4f1d', '#c9a04a', '#d9d4c0', '#6f3a1a', '#4f5c26', '#b9b9ae'];
  for (let i = 0; i < n; i++) m.at([s0 + i * 0.62, 0.895, -0.06], () => { m.mat('steel', '#cdd1d2', { touch: 0.8 }); for (const s of [-1, 1]) { m.box(0, 0.004, s * 0.165, 0.54, 0.014, 0.03, { r: 0.004, grain: 'x' }); m.box(s * 0.255, 0.004, 0, 0.03, 0.014, 0.33, { r: 0.004, grain: 'z' }); } m.mat('steel', '#5f6365').box(0, -0.002, 0, 0.48, 0.006, 0.3, { r: 0 }); if (i % 4 !== 3) m.mat('soil', FOOD[i % 6], { touch: 0.6 }).cushion(0, 0.004, 0, 0.46, 0.012, 0.28, 0.005, 0.008); });
  m.mat('steel', '#c3c7c9'); for (const z of [0.42, 0.48, 0.54]) m.tube([[-L / 2 + 0.04, 0.8, z], [L / 2 - 0.04, 0.8, z]], 0.011, { n: 6 });
  const k = Math.max(1, Math.round(L / 1.15)); for (let i = 0; i <= k; i++) { const x = -L / 2 + 0.03 + (i * (L - 0.06)) / k; m.mat('steel', '#a9adaf').bar([x, 0.78, 0.33], [x, 0.785, 0.55], 0.014, 0.02, { r: 0.002 }); m.mat('paint', frame, { touch: 0.5 }).box(x, 1.13, 0.27, 0.03, 0.48, 0.03, { r: 0.004, grain: 'y' }); m.bar([x, 1.36, 0.28], [x, 1.43, -0.06], 0.026, 0.026, { r: 0.004 }, [0, 1, 0]); m.box(x, 1.16, -0.06, 0.026, 0.54, 0.026, { r: 0.004, grain: 'y' }); }
  for (const [y, z] of [[1.37, 0.27], [1.0, 0.27], [1.435, -0.06]]) m.box(0, y, z, L, 0.026, 0.026, { r: 0.004, grain: 'x' });
}
/** Canteen table with `n` red shells on either side, long side along x: a slab of brown granite on a black frame, the shells on a beam each side with white glides under its legs. */
function seatRow(m: Model, n = 4, pitch = 0.6): void {
  const L = n * pitch + 0.06, X = L / 2 - 0.36, Z = 0.76;
  m.mat('stone', '#4b3128', { touch: 0.8 }).plate(rrect(L, 0.74, 0.012, 3), 0.734, 0.762, { r: 0.005, grain: 'x', side: ['stone', '#3a251e'], touch: (_x, z) => 0.45 + 0.9 * Math.abs(z) });
  const P = (): Model => m.mat('paint', BLACK, { touch: 0.4 }); P(); for (const z of [-0.3, 0.3]) m.box(0, 0.716, z, L - 0.12, 0.035, 0.035, { r: 0.004, grain: 'x' });
  for (const x of [-X, X]) { P(); for (const z of [-0.2, 0.2]) m.box(x, 0.54, z, 0.045, 0.36, 0.045, { r: 0.005, grain: 'y' }); m.box(x, 0.716, 0, 0.045, 0.035, 0.6, { r: 0.004, grain: 'z' }); m.box(x, 0.35, 0, 0.05, 0.05, 2 * Z, { r: 0.006, grain: 'z', touch: 0.2 }); }
  for (const s of [-1, 1]) {
    P().box(0, 0.35, s * Z, L - 0.1, 0.05, 0.05, { r: 0.006, grain: 'x' });
    for (const x of [-X, X]) { P().box(x, 0.19, s * Z, 0.05, 0.3, 0.05, { r: 0.006, grain: 'y', touch: 0.2 }); m.mat('plastic', '#dfdfd8').at([x, 0, s * Z], () => m.lathe([[0, 0], [0.026, 0], [0.03, 0.006], [0.028, 0.03], [0.02, 0.045], [0, 0.045]], m.lod ? 8 : 14)); }
    for (let i = 0; i < n; i++) m.at([(i + 0.5) * pitch - (n * pitch) / 2, 0, s * Z], () => {
      const S = [[0.2, 0.395, 0.16], [0.17, 0.425, 0.195], [0.05, 0.428, 0.212], [-0.1, 0.418, 0.215], [-0.175, 0.44, 0.215], [-0.215, 0.52, 0.215], [-0.235, 0.64, 0.212], [-0.255, 0.755, 0.19], [-0.262, 0.795, 0.15], [-0.264, 0.806, 0.1]];
      m.mat('plastic', '#b51d27', { tint: true }); m.sheet((u, v) => { const [q, h, w] = curve(S, v), x = u * 2 - 1, k = Math.max(0, Math.abs(x) - 0.55) / 0.45, back = Math.min(1, Math.max(0, (v - 0.4) * 5)); return [-x * w, h + 0.03 * k * k * (1 - back), q + 0.04 * x * x * back]; }, m.lod ? 3 : 8, m.lod ? 5 : 13, 0.006, { su: 0.43, sv: 0.66, touch: (u, v) => (v < 0.5 ? 0.9 - Math.abs(u - 0.5) * 0.6 : 0.7) });
      P().box(0, 0.4, -0.02, 0.2, 0.014, 0.22, { r: 0.003 }); m.box(0, 0.385, 0, 0.09, 0.03, 0.09, { r: 0.004 });
    }, s > 0 ? 180 : 0);
  }
}
/** The canteen's long counter, front to +z: red-brown granite a metre high, the wells behind it lower, a frame of white square tube for the glass up to 1.76 with a brace back from every second post. */
function graniteCounter(m: Model, L = 5): void {
  const C = '#6d3c30', k = Math.max(2, Math.round(L / 1.25)), W = '#dedfda', FOOD = ['#8f4f1d', '#c9a04a', '#d9d4c0', '#6f3a1a', '#b9b9ae'];
  m.mat('stone', C, { touch: 0.5 }).box(0, 0.5, 0.25, L, 0.96, 0.16, { r: 0.004, grain: 'x' }); m.box(0, 0.995, 0.19, L + 0.01, 0.034, 0.36, { r: 0.008, grain: 'x', touch: 0.9 }); m.mat('rubber', '#1b1311').box(0, 0.03, 0.245, L - 0.01, 0.06, 0.14, { r: 0.002 });
  if (!m.lod) { m.mat('stone', '#3f221b'); for (let i = 1; i < k; i++) m.box(-L / 2 + (i * L) / k, 0.5, 0.331, 0.005, 0.9, 0.002, { r: 0 }); }
  m.mat('steel', INOX, { touch: 0.6 }).box(0, 0.845, -0.14, L, 0.03, 0.44, { r: 0.006, grain: 'x' }); m.mat('steel', '#8d9193').box(0, 0.42, -0.16, L - 0.04, 0.8, 0.36, { r: 0.004, grain: 'x' });
  const n = Math.floor((L - 0.3) / 0.66); for (let i = 0; i < n; i++) if (i % 5 !== 4) m.at([-((n - 1) * 0.66) / 2 + i * 0.66, 0.861, -0.14], () => { m.mat('steel', '#cdd1d2', { touch: 0.8 }); for (const s of [-1, 1]) { m.box(0, 0.004, s * 0.165, 0.54, 0.014, 0.03, { r: 0.004, grain: 'x' }); m.box(s * 0.255, 0.004, 0, 0.03, 0.014, 0.33, { r: 0.004, grain: 'z' }); } if (i % 3 === 2) m.mat('steel', '#c3c7c9').box(0, 0.016, 0, 0.5, 0.012, 0.32, { r: 0.005, grain: 'x' }); else m.mat('soil', FOOD[i % 5], { touch: 0.6 }).cushion(0, 0.006, 0, 0.46, 0.012, 0.28, 0.005, 0.008); });
  m.mat('paint', W, { touch: 0.5 }); for (let i = 0; i <= k; i++) { const x = -L / 2 + 0.02 + (i * (L - 0.04)) / k; m.box(x, 1.385, 0.06, 0.034, 0.75, 0.034, { r: 0.004, grain: 'y' }); m.box(x, 1.015, 0.06, 0.08, 0.008, 0.08, { r: 0.002 }); if (i % 2 === 0) m.bar([x, 1.74, 0.05], [x, 1.3, -0.33], 0.028, 0.028, { r: 0.003 }, [1, 0, 0]); }
  for (const y of [1.33, 1.745]) m.box(0, y, 0.06, L, 0.034, 0.034, { r: 0.004, grain: 'x' }); m.box(0, 1.3, -0.33, L, 0.026, 0.026, { r: 0.004, grain: 'x' }); for (const s of [-1, 1]) m.box(s * (L / 2 - 0.02), 1.08, -0.33, 0.026, 0.44, 0.026, { r: 0.004, grain: 'y' });
}
/** Twin tube fixture with a louvre, 1.25 long (x); its top at the origin, two rods up to the ceiling `r` above. The tubes are the room's lamps (canteen.ts). */
function louvreLamp(m: Model, r = 0.6): void {
  m.mat('paint', '#e9e9e4', { touch: 0.3 }).box(0, -0.014, 0, 1.25, 0.028, 0.16, { r: 0.006, grain: 'x' }); for (const s of [-1, 1]) { m.at([0, -0.05, s * 0.115], () => m.box(0, 0, 0, 1.25, 0.006, 0.12, { r: 0.002, grain: 'x' }), 0, s * 48); m.box(s * 0.62, -0.05, 0, 0.008, 0.08, 0.28, { r: 0.002 }); }
  m.mat('steel', '#c9cdcf'); const n = m.lod ? 5 : 13; for (let i = 0; i < n; i++) m.box(-0.56 + (i * 1.12) / (n - 1), -0.082, 0, 0.004, 0.026, 0.27, { r: 0 }); m.box(0, -0.082, 0, 1.22, 0.026, 0.004, { r: 0 }); m.mat('paint', '#e9e9e4'); for (const s of [-1, 1]) m.bar([s * 0.45, 0, 0], [s * 0.45, r, 0], 0.01, 0.01, { r: 0 }, [0, 0, 1]);
}
/** Leaf of a steel door, hinged at x = 0 and reaching to +x, `w` × `h`: two raised panels a side, a long pull, a kick plate. To be seen from both sides. */
function steelLeaf(m: Model, w = 0.93, h = 2.1): void {
  m.mat('paint', '#7d868a', { tint: true, touch: 0.4 }).box(w / 2, h / 2 + 0.01, 0, w, h - 0.02, 0.042, { r: 0.004, grain: 'y', touch: (x, y) => 0.4 + 0.4 * Math.exp(-((y + 0.05) ** 2) * 6) * (x > 0 ? 1 : 0.4) });
  for (const s of [-1, 1]) { m.mat('paint', '#727b7f', { tint: true }); for (const [y0, y1] of [[0.34, 0.96], [1.14, h - 0.14]]) m.box(w / 2, (y0 + y1) / 2, s * 0.023, w - 0.2, y1 - y0, 0.01, { r: 0.004, grain: 'y' }); m.mat('steel', '#a9adaf', { touch: 0.2 }).box(w / 2, 0.15, s * 0.0225, w - 0.06, 0.24, 0.005, { r: 0.002, grain: 'x' });
    m.mat('steel', INOX, { touch: 0.9 }).tube([[w - 0.09, 0.9, s * 0.02], [w - 0.09, 0.9, s * 0.06], [w - 0.09, 1.2, s * 0.06], [w - 0.09, 1.2, s * 0.02]], 0.009, { bend: 0.02, n: 7 }); }
  if (!m.lod) { m.mat('steel', '#8b8e90'); for (const y of [0.25, h / 2, h - 0.25]) m.at([0, y - 0.05, 0], () => m.lathe([[0.012, 0], [0.012, 0.1], [0, 0.1]], 10)); m.mat('steel', '#6f7375').box(w - 0.02, h - 0.3, 0.03, 0.02, 0.3, 0.014, { r: 0.002, grain: 'y' }); }
}
/** Inside of a window, `w` × `h`, its lower edge at the origin: black frame with a mullion, white flat bars across. The pane is the room's. */
function barWindow(m: Model, w = 1.6, h = 1.18): void {
  m.hung = true; m.mat('paint', '#1d1f21', { touch: 0.3 }); for (const s of [-1, 1]) { m.box(s * (w / 2 - 0.025), h / 2, 0, 0.05, h, 0.06, { r: 0.004, grain: 'y' }); m.box(0, h / 2 + s * (h / 2 - 0.025), 0, w - 0.1, 0.05, 0.06, { r: 0.004, grain: 'x' }); } m.box(0, h / 2, -0.008, 0.045, h - 0.1, 0.04, { r: 0.004, grain: 'y' });
  m.mat('paint', '#e4e5e0', { touch: 0.2 }); const n = Math.round((h - 0.1) / 0.125); for (let i = 1; i < n; i++) m.box(0, 0.05 + (i * (h - 0.1)) / n, 0.022, w - 0.1, 0.026, 0.007, { r: 0.0015, grain: 'x' }); for (const s of [-1, 1]) m.box((s * w) / 4, h / 2, 0.029, 0.022, h - 0.1, 0.006, { r: 0.0015, grain: 'y' });
}
/** Deep steel pot with two lugs and its lid, `r` wide, `h` high; `k` 1 without the lid, a ladle in it. */
function stockPot(m: Model, r = 0.2, h = 0.3, k = 0): void {
  m.mat('steel', '#b4b8b9', { touch: 0.5 }).lathe([[0, 0], [r * 0.94, 0], [r, 0.02], [r, h - 0.01], [r + 0.012, h], [r - 0.004, h], [r - 0.008, h * 0.72], [0, h * 0.72]], m.lod ? 14 : 30); for (const s of [-1, 1]) m.tube([[s * r, h * 0.78, -0.05], [s * (r + 0.045), h * 0.8, -0.03], [s * (r + 0.045), h * 0.8, 0.03], [s * r, h * 0.78, 0.05]], 0.007, { bend: 0.02, n: 6 });
  if (!k) { m.lathe([[r + 0.008, h + 0.002], [r + 0.004, h + 0.01], [r * 0.5, h + 0.03], [0, h + 0.034]], m.lod ? 14 : 30); m.mat('plastic', BLACK).at([0, h + 0.03, 0], () => m.lathe([[0.012, 0], [0.012, 0.012], [0.024, 0.02], [0.022, 0.032], [0, 0.034]], 12)); }
  else m.tube([[r * 0.3, h * 0.72, 0], [r * 0.8, h + 0.05, 0.02], [r * 1.15, h + 0.22, 0.03], [r * 1.22, h + 0.2, 0.03]], 0.007, { bend: 0.03, n: 6 });
}
/** Foot-operated stand for the hand rub: black frame, a bottle of pink liquid with its pump. */
function rubStand(m: Model): void {
  m.mat('paint', BLACK, { touch: 0.5 }).box(0, 0.012, 0, 0.3, 0.02, 0.3, { r: 0.005 }); m.box(0, 0.5, -0.06, 0.035, 0.98, 0.035, { r: 0.004, grain: 'y' }); m.box(0, 0.9, 0.02, 0.14, 0.014, 0.16, { r: 0.004 }); m.box(0, 1.14, 0.0, 0.03, 0.014, 0.16, { r: 0.003 }); m.bar([0, 0.03, 0.05], [0, 0.05, 0.19], 0.07, 0.012, { r: 0.004 });
  m.mat('gloss', '#c0508c', { touch: 0.8 }).at([0, 0.907, 0.03], () => m.lathe([[0, 0], [0.038, 0], [0.041, 0.01], [0.041, 0.12], [0.03, 0.15], [0.014, 0.16], [0, 0.16]], m.lod ? 10 : 20)); m.mat('plastic', '#e9e7df').at([0, 1.066, 0.03], () => m.lathe([[0.016, 0], [0.016, 0.02], [0.006, 0.024], [0.006, 0.055], [0.014, 0.06], [0.014, 0.072], [0, 0.073]], 12)); m.bar([0, 1.13, 0.03], [0, 1.122, 0.075], 0.012, 0.01, { r: 0.003 });
}
/** Tall steel refrigerator with two doors, one over the other and a plinth of slats; front to +z. */
function fridge(m: Model, w = 0.75, h = 1.95, d = 0.72): void {
  m.mat('steel', INOX, { touch: 0.5 }).box(0, h / 2 + 0.05, -0.02, w, h - 0.1, d - 0.05, { r: 0.008, grain: 'y' }); for (const [a, b] of [[0.14, 1.0], [1.02, h - 0.14]]) { m.box(0, (a + b) / 2, d / 2 - 0.03, w - 0.02, b - a, 0.045, { r: 0.012, grain: 'y', touch: 0.6 }); m.mat('plastic', '#2a2c2e').box(w / 2 - 0.07, a < 0.5 ? b - 0.14 : a + 0.14, d / 2, 0.028, 0.2, 0.022, { r: 0.006, touch: 0.9 }); m.mat('steel', INOX); }
  m.mat('plastic', '#1f2123').box(0, 0.08, d / 2 - 0.05, w - 0.04, 0.09, 0.02, { r: 0.002 }); if (!m.lod) { m.mat('steel', '#6e7274'); for (let i = 0; i < 4; i++) m.box(0, 0.05 + i * 0.02, d / 2 - 0.038, w - 0.1, 0.007, 0.006, { r: 0 }); } m.mat('gloss', '#101214').box(0, h - 0.06, d / 2 - 0.035, 0.16, 0.06, 0.01, { r: 0.002 }); m.mat('plastic', '#151618'); for (const a of [-1, 1]) for (const b of [-1, 1]) m.at([a * (w / 2 - 0.07), 0, b * (d / 2 - 0.1)], () => m.lathe([[0.02, 0], [0.02, 0.05], [0, 0.05]], 8));
}
/** Warm case on a counter, `w` wide: steel frame, three glass shelves with what is left of the snacks, a lamp in the roof; glass front to +z. */
function snackCase(m: Model, w = 0.7): void {
  m.mat('steel', INOX).box(0, 0.05, 0, w, 0.1, 0.4, { r: 0.006, grain: 'x' }); m.box(0, 0.665, 0, w, 0.05, 0.4, { r: 0.008, grain: 'x' }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * (w / 2 - 0.012), 0.37, b * 0.188, 0.022, 0.55, 0.022, { r: 0.003, grain: 'y' }); m.mat('steel', '#8f9496').box(0, 0.37, -0.19, w - 0.03, 0.54, 0.006, { r: 0 });
  for (const y of [0.11, 0.3, 0.48]) { m.mat('steel', '#9a9ea0').box(0, y, 0, w - 0.05, 0.008, 0.36, { r: 0.002, grain: 'x' }); m.mat('ply', '#b9843f', { touch: 0.7 }); const n = m.lod ? 2 : 5; for (let i = 0; i < n; i++) if ((i * 7 + Math.round(y * 50)) % 5 !== 2) m.at([-w / 2 + 0.1 + (i * (w - 0.2)) / (n - 1), y + 0.004, 0.05 - (i % 2) * 0.12], () => { if (y < 0.4) m.at([0, 0, 0], () => m.lathe([[0.05, 0], [0.052, 0.012], [0.03, 0.05], [0, 0.07]], m.lod ? 4 : 5), i * 31); else m.at([0, 0.02, 0], () => m.lathe([[0, -0.02], [0.03, -0.016], [0.04, 0], [0.03, 0.016], [0, 0.02]], 10)); }); }
  m.mat('gloss', '#ffe2a8').box(0, 0.634, 0.05, w - 0.16, 0.012, 0.05, { r: 0.002 }); if (!m.lod) for (const x of [-0.2, 0.2]) screw(m, x, 0.69, 0.1, 0.006);
}

/** Collapsible steel gate pulled across an opening `w` wide, `h` high: pairs of thin uprights, crossed flats between them, rails above and below, a padlock. */
function foldGate(m: Model, w = 2.7, h = 2.3): void {
  const n = Math.max(4, Math.round(w / 0.115)), p = w / n, C = '#33363a'; m.mat('paint', C, { touch: 0.4 });
  m.box(0, h + 0.02, 0, w + 0.06, 0.05, 0.06, { r: 0.004, grain: 'x' }); m.box(0, 0.008, 0, w + 0.06, 0.014, 0.05, { r: 0.002, grain: 'x', touch: 0.9 });
  for (let i = 0; i <= n; i++) { const x = -w / 2 + i * p; m.box(x, h / 2 + 0.01, 0, 0.012, h - 0.03, 0.022, { r: 0.002, grain: 'y', touch: (_x, y) => 0.3 + 0.5 * Math.exp(-((y + 0.1) ** 2) * 9) }); }
  const rows = m.lod ? 3 : Math.round(h / 0.34), dy = (h - 0.2) / rows; for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const x = -w / 2 + i * p, y = 0.1 + k * dy; m.bar([x, y, 0.014], [x + p, y + dy, 0.014], 0.003, 0.016, { r: 0 }); m.bar([x, y + dy, -0.014], [x + p, y, -0.014], 0.003, 0.016, { r: 0 }); }
  m.mat('chrome', '#a88c3e').box(w * 0.02, 1.02, 0.032, 0.05, 0.046, 0.018, { r: 0.004 }); m.mat('chrome', '#b9bdc0').tube([[w * 0.02 - 0.014, 1.04, 0.032], [w * 0.02 - 0.014, 1.075, 0.032], [w * 0.02 + 0.014, 1.075, 0.032], [w * 0.02 + 0.014, 1.04, 0.032]], 0.0035, { bend: 0.01, n: 6 });
}
/** Narrow steel table under a window, `L` long and 0.42 deep on thin tube legs, its back at z = 0; a turned-up edge, a rail for the feet. */
function wallTable(m: Model, L = 2.4): void {
  m.mat('steel', INOX, { touch: 0.8 }).box(0, 0.79, 0.21, L, 0.032, 0.42, { r: 0.006, grain: 'x' }); m.box(0, 0.825, 0.008, L, 0.05, 0.014, { r: 0.003, grain: 'x' }); m.mat('steel', '#8d9193').box(0, 0.768, 0.21, L - 0.05, 0.014, 0.36, { r: 0.002, grain: 'x' });
  const k = Math.max(1, Math.round(L / 1.25)); m.mat('chrome', '#a9aeb1'); for (let i = 0; i <= k; i++) { const x = -L / 2 + 0.07 + (i * (L - 0.14)) / k; for (const z of [0.05, 0.37]) { m.tube([[x, 0.02, z], [x, 0.765, z]], 0.0145, { n: 8, cap: false }); m.at([x, 0, z], () => m.lathe([[0.021, 0], [0.021, 0.022], [0.0145, 0.03]], 10)); } m.tube([[x, 0.2, 0.05], [x, 0.2, 0.37]], 0.011, { n: 7, cap: false }); }
  m.tube([[-L / 2 + 0.07, 0.2, 0.21], [L / 2 - 0.07, 0.2, 0.21]], 0.0125, { n: 7 });
}
/** `n` white uprights, `h` high, on a table or counter along x over `L`, each on a foot plate with two screws: they hold the clear sheets. */
function clearPosts(m: Model, L = 1.9, n = 3, h = 0.62): void {
  for (let i = 0; i < n; i++) { const x = -L / 2 + (i * L) / Math.max(1, n - 1); m.mat('paint', '#dcdcd6', { touch: 0.5 }).box(x, h / 2, 0, 0.026, h, 0.026, { r: 0.003, grain: 'y' }); m.box(x, 0.004, 0, 0.07, 0.008, 0.07, { r: 0.002 }); if (!m.lod) for (const s of [-0.025, 0.025]) { m.mat('chrome', '#b9bdc0').at([x + s, 0.008, 0], () => m.lathe([[0.006, 0], [0.005, 0.003], [0, 0.004]], 8)); m.mat('paint', '#dcdcd6'); } }
}
/** Front of a stall, `w` wide and `h` high: cream panels in black frames, a shelf along the opening with a barred pane behind, the door of it at the left. Its back at z = 0, dark inside. */
function kiosk(m: Model, w = 3.6, h = 3.0): void {
  const n = Math.max(2, Math.round(w / 0.92)), p = w / n, D = 0.06; m.mat('plastic', '#121417').box(0, h / 2, 0.012, w, h, 0.02, { r: 0 });
  m.mat('lam', '#d8cfb4', { touch: 0.6 }); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * p; m.box(x, 0.53, D, p - 0.05, 0.94, 0.02, { r: 0.002, grain: 'y' }); m.box(x, (2.06 + h) / 2, D, p - 0.05, h - 2.12, 0.02, { r: 0.002, grain: 'y' }); }
  m.mat('paint', BLACK, { touch: 0.3 }); for (let i = 0; i <= n; i++) m.box(-w / 2 + i * p, h / 2, D, 0.05, h, 0.05, { r: 0.004, grain: 'y' }); for (const y of [0.03, 1.02, 2.06, h - 0.025]) m.box(0, y, D + 0.001, w, 0.05, 0.05, { r: 0.004, grain: 'x' });
  m.mat('lam', '#3a2418').box(0, 1.066, D + 0.08, w - 0.04, 0.034, 0.34, { r: 0.008, grain: 'x', touch: 0.8 }); m.mat('glass', '#1a2023'); for (let i = 0; i < n; i++) if (i !== n - 1) m.box(-w / 2 + (i + 0.5) * p, 1.55, D - 0.012, p - 0.05, 0.95, 0.006, { r: 0 });
  m.mat('paint', '#4b4f52', { touch: 0.5 }); const L = -w / 2 + (n - 1) * p; for (let k = 0; k < 9; k++) m.box(L + 0.05 + (k * (p - 0.1)) / 8, 1.55, D, 0.012, 0.95, 0.012, { r: 0.002, grain: 'y' }); for (const y of [1.3, 1.78]) m.box(L + p / 2, y, D, p - 0.05, 0.012, 0.014, { r: 0.002, grain: 'x' });
  m.mat('chrome', '#b9bdc0'); m.box(-w / 2 + p - 0.1, 0.6, D + 0.018, 0.02, 0.14, 0.02, { r: 0.004 });
}
/** Brown flush door of a hostel room in its frame, closed: `w` × `h`, lever at `s` (1 = +x), `k` 1: two raised panels. Back of the frame at z = 0. */
function panelDoor(m: Model, w = 0.95, h = 2.1, s = 1, k = 1): void {
  const F = '#3f2114', L = '#5a301c'; m.mat('wood', F, { touch: 0.5 }); for (const e of [-1, 1]) m.box(e * (w / 2 + 0.04), (h + 0.08) / 2, 0.035, 0.08, h + 0.08, 0.07, { r: 0.005, grain: 'y' }); m.box(0, h + 0.04, 0.035, w, 0.08, 0.07, { r: 0.005, grain: 'x' });
  m.mat('plastic', '#0e0d0c').box(0, h / 2, 0.006, w, h, 0.01, { r: 0 }); m.mat('wood', L).box(0, h / 2 + 0.003, 0.028, w - 0.008, h - 0.012, 0.036, { r: 0.003, grain: 'y', touch: (_x, y) => 0.5 + 0.35 * Math.exp(-((y + 0.08) ** 2) * 8) - (y < -h * 0.42 ? 0.3 : 0) });
  if (k) { m.mat('wood', '#4c2816'); for (const [y0, y1] of [[0.16, 0.92], [1.12, h - 0.16]]) { const pw = w - 0.3, ph = y1 - y0, y = (y0 + y1) / 2; for (const e of [-1, 1]) { m.box(e * (pw / 2), y, 0.049, 0.026, ph + 0.026, 0.012, { r: 0.005, grain: 'y' }); m.box(0, y + e * (ph / 2), 0.049, pw - 0.026, 0.026, 0.012, { r: 0.005, grain: 'x' }); } m.mat('wood', L).box(0, y, 0.049, pw - 0.1, ph - 0.1, 0.01, { r: 0.005, grain: 'y' }); m.mat('wood', '#4c2816'); } }
  const x = s * (w / 2 - 0.07); m.mat('chrome', '#a98f4c', { touch: 0.9 }).box(x, 1.02, 0.049, 0.036, 0.2, 0.006, { r: 0.003 }); m.tube([[x, 1.05, 0.05], [x, 1.05, 0.092], [x - s * 0.02, 1.05, 0.1], [x - s * 0.11, 1.048, 0.1]], 0.008, { bend: 0.012, n: 8 }); m.mat('plastic', '#171716').box(x, 0.98, 0.0525, 0.007, 0.016, 0.001, { r: 0 });
  if (!m.lod) { m.mat('chrome', '#b9a05c'); for (const y of [0.25, 1.1, h - 0.22]) m.at([-s * (w / 2 - 0.002), y, 0.052], () => m.lathe([[0.007, 0], [0.007, 0.1]], 8)); }
}
/** Double door of painted steel in its frame, closed, `w` wide overall: two leaves with pressed panels, pull handles, a hasp with a padlock; `g` 1: barred panes at eye height. */
function pairDoor(m: Model, w = 1.9, h = 2.2, g = 0): void {
  m.mat('paint', '#4c5256', { tint: true, touch: 0.4 }); for (const e of [-1, 1]) m.box(e * (w / 2 + 0.03), (h + 0.06) / 2, 0.04, 0.06, h + 0.06, 0.08, { r: 0.004, grain: 'y' }); m.box(0, h + 0.03, 0.04, w, 0.06, 0.08, { r: 0.004, grain: 'x' }); m.mat('plastic', '#0f1011').box(0, h / 2, 0.006, w, h, 0.01, { r: 0 });
  for (const e of [-1, 1]) { const lw = w / 2 - 0.006, x = (e * w) / 4; m.mat('paint', '#6f767a', { tint: true }).box(x, h / 2 + 0.006, 0.03, lw, h - 0.016, 0.04, { r: 0.004, grain: 'y', touch: (_x, y) => 0.45 + 0.35 * Math.exp(-((y + 0.05) ** 2) * 6) });
    for (const [y0, y1] of g ? [[0.14, 0.98]] : [[0.14, 0.98], [1.16, h - 0.14]]) { m.box(x, (y0 + y1) / 2, 0.052, lw - 0.2, y1 - y0, 0.008, { r: 0.004, grain: 'y' }); m.box(x, (y0 + y1) / 2, 0.057, lw - 0.28, y1 - y0 - 0.08, 0.006, { r: 0.003, grain: 'y' }); }
    if (g) { m.mat('glass', '#151b1e').box(x, (1.2 + h - 0.16) / 2, 0.051, lw - 0.2, h - 1.36, 0.004, { r: 0 }); m.mat('paint', '#4c5256', { tint: true }); for (let i = 0; i < 5; i++) m.box(x - (lw - 0.24) / 2 + (i * (lw - 0.24)) / 4, (1.2 + h - 0.16) / 2, 0.058, 0.012, h - 1.36, 0.01, { r: 0.002, grain: 'y' }); }
    m.mat('chrome', '#a9aeb1', { touch: 0.9 }).tube([[e * 0.07, 0.92, 0.05], [e * 0.07, 0.92, 0.09], [e * 0.07, 1.1, 0.09], [e * 0.07, 1.1, 0.05]], 0.008, { bend: 0.015, n: 8 }); }
  m.mat('steel', '#7c8082').box(0, 1.22, 0.056, 0.17, 0.03, 0.008, { r: 0.002, touch: 0.8 }); m.mat('chrome', '#a88c3e').box(0.03, 1.16, 0.066, 0.05, 0.044, 0.018, { r: 0.004 }); m.mat('chrome', '#b9bdc0').tube([[0.018, 1.18, 0.066], [0.018, 1.212, 0.066], [0.042, 1.212, 0.066], [0.042, 1.18, 0.066]], 0.0034, { bend: 0.01, n: 6 });
}
/** Small high window of two dark louvred lights in a thin frame, `w` × `h`; origin at its middle, its back at z = 0. */
function darkVent(m: Model, w = 1.1, h = 0.5): void {
  m.hung = true; for (const e of [-1, 1]) { const x = (e * w) / 4, lw = w / 2 - 0.03; m.mat('plastic', '#0b0c0d').box(x, 0, 0.006, lw, h, 0.01, { r: 0 }); m.mat('wood', '#2c1a12'); for (const s of [-1, 1]) { m.box(x + (s * lw) / 2, 0, 0.018, 0.03, h + 0.03, 0.032, { r: 0.003, grain: 'y' }); m.box(x, (s * h) / 2, 0.018, lw, 0.03, 0.032, { r: 0.003, grain: 'x' }); } m.mat('glass', '#20272a'); for (let k = 0; k < 4; k++) m.at([x, -h / 2 + (k + 0.5) * (h / 4), 0.02], () => m.box(0, 0, 0, lw - 0.03, h / 4 - 0.01, 0.005, { r: 0 }), 0, -28); }
}
/** Notice board behind sliding glass, `w` × `h`, its lower edge at the origin: green cloth with a dozen sheets, aluminium frame, a lock. */
function glassBoard(m: Model, w = 1.2, h = 0.9): void {
  m.hung = true; m.mat('cloth', '#2f5a48').box(0, h / 2, 0.012, w, h, 0.012, { r: 0 }); m.mat('plastic', '#e9e9e4'); const n = Math.max(2, Math.floor(w / 0.27)); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) if ((i * 5 + j * 3) % 7 !== 4) { const x = -w / 2 + 0.15 + (i * (w - 0.3)) / (n - 1), y = h * (0.28 + j * 0.44) + ((i * 7 + j) % 3) * 0.012; m.at([x, y, 0.0195], () => m.box(0, 0, 0, 0.2, 0.28, 0.0015, { r: 0 }), 0, 0, ((i * 3 + j * 5) % 5) - 2); }
  m.mat('steel', '#a3a8aa'); for (const e of [-1, 1]) { m.box(e * (w / 2), h / 2, 0.028, 0.034, h + 0.034, 0.055, { r: 0.004, grain: 'y' }); m.box(0, h / 2 + (e * h) / 2, 0.028, w, 0.034, 0.055, { r: 0.004, grain: 'x' }); } m.box(0.012, h / 2, 0.046, 0.026, h - 0.03, 0.012, { r: 0.002, grain: 'y' }); m.mat('chrome', '#c9cdd0').at([0.012, h * 0.45, 0.052], () => m.lathe([[0.01, 0], [0.01, 0.01], [0, 0.011]], 10), 0, 90);
}

export const MESS_THINGS: Record<string, (m: Model, a: number[]) => void> = {
  linked: (m, a) => linked(m, a[0], a[1]), table_mess: (m, a) => messTable(m, a[0], a[1]), table_long: (m, a) => longTable(m, a[0], a[1], a[2]), bench_back: (m, a) => backBench(m, a[0]), gate_flap: (m, a) => flapGate(m, a[0]), board_rest: (m, a) => standBoard(m, a[0], a[1], a[2]),
  counter_serve: (m, a) => serveCounter(m, a[0]), counter_granite: (m, a) => graniteCounter(m, a[0]), seat_row: (m, a) => seatRow(m, a[0], a[1]), lamp_louvre: (m, a) => louvreLamp(m, a[0]), leaf_steel: (m, a) => steelLeaf(m, a[0], a[1]), window_bars: (m, a) => barWindow(m, a[0], a[1]), pot_stock: (m, a) => stockPot(m, a[0], a[1], a[2]), stand_rub: rubStand, fridge_steel: (m, a) => fridge(m, a[0], a[1], a[2]), case_snack: (m, a) => snackCase(m, a[0]),
  gate_fold: (m, a) => foldGate(m, a[0], a[1]), table_wall: (m, a) => wallTable(m, a[0]), posts_clear: (m, a) => clearPosts(m, a[0], a[1], a[2]), kiosk: (m, a) => kiosk(m, a[0], a[1]),
  door_panel: (m, a) => panelDoor(m, a[0], a[1], a[2]), door_pair: (m, a) => pairDoor(m, a[0], a[1], a[2]), vent_dark: (m, a) => darkVent(m, a[0], a[1]), board_glass: (m, a) => glassBoard(m, a[0], a[1]),
};
