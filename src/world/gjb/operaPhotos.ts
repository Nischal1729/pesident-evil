/** Photographs of evenings in the Opera House, as they hang framed in its corridors: nine scenes, drawn as a camera in row H saw them. */
type G = CanvasRenderingContext2D;
type Pt = [number, number];
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** One figure, `h` tall, feet at (x, y): joints as [x, y] in heights from the feet, mirrored by `dir`. */
interface Pose { lean?: number; arms: [Pt, Pt][]; legs: [Pt, Pt][]; crouch?: number }
const STAND: Pose = { arms: [[[-0.17, 0.62], [-0.16, 0.45]], [[0.17, 0.62], [0.16, 0.45]]], legs: [[[-0.05, 0.25], [-0.06, 0]], [[0.05, 0.25], [0.07, 0]]] };
const DANCE: Pose = { crouch: 0.1, arms: [[[-0.24, 0.74], [-0.42, 0.72]], [[0.16, 0.62], [0.05, 0.66]]], legs: [[[-0.2, 0.24], [-0.1, 0]], [[0.2, 0.24], [0.1, 0]]] };
const REACH: Pose = { lean: 0.03, arms: [[[0.15, 0.66], [0.3, 0.68]], [[0.14, 0.6], [0.28, 0.64]]], legs: STAND.legs };
const PLAY: Pose = { arms: [[[-0.2, 0.62], [-0.02, 0.56]], [[0.22, 0.64], [0.34, 0.72]]], legs: [[[-0.09, 0.25], [-0.13, 0]], [[0.09, 0.25], [0.12, 0]]] };

export function operaPhoto(c: G, w: number, h: number, n: number): void {
  const r = rand(91 + n * 17), floor = h * 0.7;
  const person = (x: number, y: number, s: number, P: Pose, cloth: string, o: { dir?: number; skirt?: string; gown?: boolean; cap?: boolean; hair?: string; skin?: string; rim?: string } = {}) => {
    const d = o.dir ?? 1, k = P.crouch ?? 0, L = P.lean ?? 0, at = (q: Pt): Pt => [x + d * q[0] * s, y - q[1] * s], limb = (a: Pt, b: Pt, e: Pt, t0: number, col: string) => { c.strokeStyle = col; c.lineWidth = t0 * s; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(...at(a)); c.lineTo(...at(b)); c.lineTo(...at(e)); c.stroke(); };
    const hip = 0.48 - k, sh = 0.81 - k, skin = o.skin ?? '#8d5a3a';
    c.save(); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + s * 0.06, y + s * 0.01, s * 0.2, s * 0.028, 0, 0, 7); c.fill();
    for (const [i, [a, b]] of P.legs.entries()) limb([(i ? 1 : -1) * 0.055, hip], [a[0], a[1] * (1 - k)], b, 0.085, o.skirt ?? '#1d2230');
    c.shadowColor = o.rim ?? 'rgba(255,214,150,.9)'; c.shadowBlur = s * 0.035; c.fillStyle = cloth;
    c.beginPath(); c.moveTo(...at([-0.125 + L, sh])); c.quadraticCurveTo(...at([L, sh + 0.045]), ...at([0.125 + L, sh])); c.lineTo(...at([0.1, hip])); if (o.gown || o.skirt) { c.lineTo(...at([o.gown ? 0.16 : 0.2 + k, o.gown ? 0.1 : 0.2])); c.quadraticCurveTo(...at([0, o.gown ? 0.07 : 0.14]), ...at([o.gown ? -0.16 : -0.2 - k, o.gown ? 0.1 : 0.2])); } c.lineTo(...at([-0.1, hip])); c.closePath(); c.fill(); c.shadowBlur = 0;
    for (const [i, [a, b]] of P.arms.entries()) { const e = (i ? 1 : -1) * 0.11 + L; limb([e, sh - 0.02], [a[0] + L, a[1] - k], [(a[0] + b[0]) / 2 + L, (a[1] + b[1]) / 2 - k], 0.062, cloth); limb([(a[0] + b[0]) / 2 + L, (a[1] + b[1]) / 2 - k], [b[0] + L, b[1] - k], [b[0] + L, b[1] - k], 0.045, skin); }
    const head = at([L * 1.3, sh + 0.11]); c.fillStyle = skin; c.fillRect(at([L, sh])[0] - s * 0.027, at([0, sh + 0.06])[1], s * 0.054, s * 0.07); c.beginPath(); c.ellipse(head[0], head[1], s * 0.052, s * 0.068, 0, 0, 7); c.fill();
    c.fillStyle = o.hair ?? '#15100d'; c.beginPath(); c.ellipse(head[0] - d * s * 0.008, head[1] - s * 0.018, s * 0.056, s * 0.056, 0, Math.PI * 0.95, Math.PI * 2.05); c.fill();
    if (o.cap) { c.fillStyle = '#14161d'; c.beginPath(); c.moveTo(head[0] - s * 0.1, head[1] - s * 0.05); c.lineTo(head[0], head[1] - s * 0.095); c.lineTo(head[0] + s * 0.1, head[1] - s * 0.05); c.lineTo(head[0], head[1] - s * 0.015); c.closePath(); c.fill(); c.strokeStyle = '#d8a83a'; c.lineWidth = s * 0.012; c.beginPath(); c.moveTo(head[0], head[1] - s * 0.055); c.lineTo(head[0] + d * s * 0.075, head[1] - s * 0.045); c.lineTo(head[0] + d * s * 0.078, head[1] + s * 0.02); c.stroke(); }
    c.restore();
  };
  const beam = (x0: number, x1: number, wd: number, col: string) => { const l = c.createLinearGradient(x0, 0, x1, floor); l.addColorStop(0, col); l.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'lighter'; c.fillStyle = l; c.beginPath(); c.moveTo(x0 - 3, 0); c.lineTo(x0 + 3, 0); c.lineTo(x1 + wd, floor + 14); c.lineTo(x1 - wd, floor + 14); c.fill(); c.globalCompositeOperation = 'source-over'; };
  const heads = (rows: number, y0: number, s: number, col: string) => { for (let q = 0; q < rows; q++) { const z = s * (1 + q * 0.5), y = y0 + q * s * 1.35; for (let x = (q % 2) * z * 0.7 - z; x < w + z; x += z * 1.45) { if (r() < 0.12) continue; const u = x + (r() - 0.5) * z * 0.4, v = y + (r() - 0.5) * z * 0.25; c.fillStyle = col; c.beginPath(); c.ellipse(u, v, z * 0.36, z * 0.45, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(u, v + z * 0.85, z * 0.68, z * 0.5, 0, Math.PI, 0); c.fill(); } } };
  const stage = (wall: [string, string], boards: [string, string], curtain?: string) => {
    let l = c.createRadialGradient(w / 2, h * 0.34, 10, w / 2, h * 0.4, w * 0.62); l.addColorStop(0, wall[0]); l.addColorStop(1, wall[1]); c.fillStyle = l; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 11) { c.fillStyle = `rgba(0,0,0,${0.04 + 0.1 * r()})`; c.fillRect(x, 0, 1.4, floor); }
    l = c.createLinearGradient(0, floor - h * 0.09, 0, h); l.addColorStop(0, boards[0]); l.addColorStop(1, boards[1]); c.fillStyle = l; c.fillRect(0, floor - h * 0.09, w, h);
    if (curtain) for (const e of [0, 1]) for (let i = 0; i < 7; i++) { const x = e ? w - i * 7 : i * 7 - 7, q = c.createLinearGradient(x, 0, x + 7, 0); q.addColorStop(0, '#0006'); q.addColorStop(0.5, curtain); q.addColorStop(1, '#0008'); c.fillStyle = curtain; c.fillRect(x, 0, 7.5, floor); c.fillStyle = q; c.fillRect(x, 0, 7.5, floor); }
  };
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  if (n === 0) { // classical dance, three in a row
    stage(['#7c3b1c', '#1c0a08'], ['#a8683a', '#2a140c'], '#5c1018'); beam(60, 84, 40, 'rgba(255,190,110,.4)'); beam(w - 60, w - 84, 40, 'rgba(255,190,110,.4)'); beam(w / 2, w / 2, 46, 'rgba(255,220,160,.45)');
    for (const [i, x] of [w * 0.25, w * 0.5, w * 0.75].entries()) { person(x, floor + (i === 1 ? 14 : 3), h * (i === 1 ? 0.52 : 0.46), DANCE, ['#c22a3c', '#e0a01f', '#1f7a53'][i], { dir: i === 2 ? -1 : 1, skirt: ['#e8b22c', '#b3202f', '#e8b22c'][i], skin: '#a46a42' }); }
  } else if (n === 1) { // strings: seated in a half circle, one stands
    stage(['#274a66', '#070d16'], ['#5b4a3a', '#14100d'], '#14264f'); for (const x of [0.2, 0.5, 0.8]) beam(w * x, w * x, 34, 'rgba(150,200,255,.35)');
    for (let i = 0; i < 5; i++) { const x = w * (0.17 + i * 0.165), y = floor + 6 + Math.abs(i - 2) * -3; person(x, y, h * 0.38, { ...PLAY, crouch: 0.12 }, i % 2 ? '#1b1d24' : '#23262f', { dir: i < 3 ? 1 : -1, rim: 'rgba(190,220,255,.9)' }); const e = i < 3 ? 1 : -1; c.save(); c.translate(x + e * 8, y - h * 0.235); c.rotate(-e * 0.5); c.fillStyle = '#7a3b16'; c.beginPath(); c.ellipse(-4, 0, 5, 3.6, 0, 0, 7); c.ellipse(3, 0, 4.2, 3.2, 0, 0, 7); c.fill(); c.fillStyle = '#22140c'; c.fillRect(5, -0.8, 13, 1.6); c.restore(); }
  } else if (n === 2) { // the degrees: gowns and caps
    stage(['#b98a4c', '#3c2413'], ['#b0854f', '#46301c'], '#22306a'); c.fillStyle = '#1d3d8c'; c.fillRect(w * 0.3, h * 0.1, w * 0.4, h * 0.16); c.fillStyle = '#f2b53c'; c.fillRect(w * 0.34, h * 0.14, w * 0.32, 4); c.fillStyle = '#fff'; c.fillRect(w * 0.37, h * 0.18, w * 0.26, 3);
    for (let q = 0; q < 2; q++) for (let i = 0; i < 9 - q; i++) person(w * (0.1 + q * 0.045 + i * 0.1), floor + q * 11, h * (0.37 + q * 0.03), STAND, q ? '#1c2136' : '#232a44', { gown: true, cap: true, skin: ['#8d5a3a', '#a46a42', '#6f4429'][(i + q) % 3], dir: i % 2 ? 1 : -1 });
  } else if (n === 3) { // the choir on its steps
    stage(['#3a2a72', '#0b0820'], ['#4a3b6b', '#120d22'], '#2b1550'); for (const x of [0.15, 0.38, 0.62, 0.85]) beam(w * x, w * (0.5 + (x - 0.5) * 0.6), 30, 'rgba(190,150,255,.4)');
    for (let q = 2; q >= 0; q--) { c.fillStyle = `rgb(${52 - q * 8},${42 - q * 6},${84 - q * 12})`; c.fillRect(w * 0.1, floor - q * 15, w * 0.8, 18); for (let i = 0; i < 10; i++) person(w * (0.15 + i * 0.078), floor - q * 15 + 2, h * 0.33, { ...STAND, arms: [[[-0.14, 0.6], [-0.02, 0.58]], [[0.14, 0.6], [0.02, 0.58]]] }, (i + q) % 2 ? '#e9e4d6' : '#d5563f', { skin: ['#8d5a3a', '#a46a42', '#6f4429'][(i * 2 + q) % 3], rim: 'rgba(230,200,255,.8)' }); }
    person(w * 0.5, floor + 24, h * 0.44, { arms: [[[-0.2, 0.72], [-0.3, 0.9]], [[0.2, 0.72], [0.3, 0.88]]], legs: STAND.legs }, '#14151c');
  } else if (n === 4) { // the lamp is lit
    stage(['#8a4a22', '#200d07'], ['#9a6a3c', '#2c180d'], '#6a1420'); const x = w * 0.5, y = floor + 8; beam(w / 2, w / 2, 60, 'rgba(255,200,120,.35)');
    c.fillStyle = '#c9962e'; c.fillRect(x - 3, y - h * 0.34, 6, h * 0.34); for (const [d, ww] of [[0, 20], [0.14, 9], [0.25, 11], [0.34, 15]]) { c.beginPath(); c.ellipse(x, y - h * d, ww, 4, 0, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const f = x - 12 + i * 6, l = c.createRadialGradient(f, y - h * 0.37, 0, f, y - h * 0.37, 15); l.addColorStop(0, 'rgba(255,230,150,.95)'); l.addColorStop(0.3, 'rgba(255,150,40,.5)'); l.addColorStop(1, 'rgba(255,90,0,0)'); c.fillStyle = l; c.fillRect(f - 15, y - h * 0.37 - 15, 30, 30); } c.globalCompositeOperation = 'source-over';
    person(w * 0.36, y + 4, h * 0.5, REACH, '#b03a5c', { skirt: '#8a2545', skin: '#a46a42' }); person(w * 0.65, y + 2, h * 0.53, REACH, '#ece7da', { dir: -1, hair: '#8b8780' }); person(w * 0.24, y - 6, h * 0.47, STAND, '#28407a'); person(w * 0.78, y - 6, h * 0.47, STAND, '#3d6b52', { skirt: '#2c5240', dir: -1 });
  } else if (n === 5) { // the band
    stage(['#54206e', '#0c0418'], ['#3a2450', '#0d0716']); for (const [a, b, q] of [[0.1, 0.34, 'rgba(255,60,160,.55)'], [0.3, 0.2, 'rgba(80,160,255,.5)'], [0.5, 0.52, 'rgba(255,90,190,.5)'], [0.72, 0.84, 'rgba(80,190,255,.5)'], [0.92, 0.66, 'rgba(255,60,160,.55)']] as [number, number, string][]) beam(w * a, w * b, 30, q);
    c.fillStyle = '#17131f'; for (const e of [0.06, 0.94]) c.fillRect(w * e - 16, floor - 66, 32, 68);
    c.fillStyle = '#cfd3da'; c.beginPath(); c.ellipse(w * 0.5, floor - 16, 17, 17, 0, 0, 7); c.fill(); c.fillStyle = '#d4496a'; c.beginPath(); c.ellipse(w * 0.5, floor - 16, 14, 14, 0, 0, 7); c.fill(); c.fillStyle = '#e0b84a'; for (const e of [-26, 26]) { c.beginPath(); c.ellipse(w * 0.5 + e, floor - 42, 12, 2.4, e * 0.008, 0, 7); c.fill(); }
    person(w * 0.5, floor - 8, h * 0.4, { arms: [[[-0.24, 0.66], [-0.2, 0.82]], [[0.24, 0.62], [0.22, 0.6]]], legs: STAND.legs, crouch: 0.06 }, '#1a1a20', { rim: 'rgba(255,120,210,.9)' });
    for (const [x, e] of [[0.27, 1], [0.74, -1]]) { person(w * x, floor + 12, h * 0.5, PLAY, e > 0 ? '#22242d' : '#7c1f2c', { dir: e, rim: 'rgba(130,190,255,.9)' }); c.save(); c.translate(w * x, floor + 12 - h * 0.27); c.rotate(-e * 0.42); c.fillStyle = e > 0 ? '#c9652a' : '#e6e1d4'; c.beginPath(); c.ellipse(-e * 5, 1, 11, 7.5, 0, 0, 7); c.fill(); c.fillStyle = '#2b1a10'; c.fillRect(e > 0 ? 4 : -34, -1.4, 30, 2.8); c.restore(); }
    person(w * 0.5, floor + 22, h * 0.54, { arms: [[[-0.16, 0.66], [-0.02, 0.84]], [[0.24, 0.8], [0.33, 0.98]]], legs: PLAY.legs }, '#f0ece2', { rim: 'rgba(255,255,255,.9)' }); heads(1, h * 0.93, 17, '#07050c');
  } else if (n === 6) { // the full house, seen from the stage
    const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#2b1710'); l.addColorStop(0.5, '#5a3220'); l.addColorStop(1, '#170c0a'); c.fillStyle = l; c.fillRect(0, 0, w, h);
    for (const [y, q] of [[h * 0.2, 7], [h * 0.42, 9]]) { for (let k = 0; k < 3; k++) for (let x = 6; x < w; x += q) { c.fillStyle = ['#9a6a4c', '#7c5138', '#b58462'][Math.floor(r() * 3)]; c.beginPath(); c.arc(x + r() * 2, y - 14 + k * 5, q * 0.27, 0, 7); c.fill(); } c.fillStyle = '#a47f6d'; c.beginPath(); c.moveTo(0, y - 2); c.quadraticCurveTo(w / 2, y + 14, w, y - 2); c.lineTo(w, y + 14); c.quadraticCurveTo(w / 2, y + 30, 0, y + 14); c.fill(); }
    for (let y = h * 0.58, q = 6; y < h * 1.02; y += q * 1.15, q *= 1.13) for (let x = r() * q; x < w + q; x += q * 1.5) { if (r() < 0.05) continue; c.fillStyle = ['#c8b9a2', '#8b2f3a', '#345078', '#5f7a4c', '#d6a33e', '#3a3a42', '#a04a6e'][Math.floor(r() * 7)]; c.beginPath(); c.ellipse(x, y + q * 0.8, q * 0.62, q * 0.55, 0, Math.PI, 0); c.fill(); c.fillStyle = ['#8d5a3a', '#a46a42', '#6f4429'][Math.floor(r() * 3)]; c.beginPath(); c.ellipse(x, y, q * 0.3, q * 0.37, 0, 0, 7); c.fill(); c.fillStyle = '#17110e'; c.beginPath(); c.ellipse(x, y - q * 0.1, q * 0.33, q * 0.32, 0, Math.PI, 0); c.fill(); }
    for (const [x, q] of [[0.05, '#ff3a52'], [0.17, '#68b4ff'], [0.83, '#ff3a52'], [0.95, '#68b4ff']] as [number, string][]) { c.fillStyle = q; c.shadowColor = q; c.shadowBlur = 9; c.fillRect(w * x - 1.6, h * 0.02, 3.2, h * 0.5); } c.shadowBlur = 0;
  } else if (n === 7) { // a prize
    stage(['#a8763e', '#2f1b10'], ['#b0854f', '#3a2616'], '#1c2a66'); beam(w / 2, w / 2, 66, 'rgba(255,225,170,.4)'); const y = floor + 12;
    person(w * 0.38, y, h * 0.52, REACH, '#2a2f3c', { hair: '#77726a' }); person(w * 0.61, y + 2, h * 0.49, REACH, '#d9932a', { dir: -1, skirt: '#8a1f46', skin: '#a46a42' }); person(w * 0.82, y - 5, h * 0.47, STAND, '#2e5d4a', { skirt: '#23483a', dir: -1 });
    const x = w * 0.495, t = y - h * 0.36; c.fillStyle = '#e8bf4a'; c.shadowColor = '#ffe9a8'; c.shadowBlur = 8; c.beginPath(); c.moveTo(x - 9, t - 16); c.quadraticCurveTo(x - 8, t, x, t + 2); c.quadraticCurveTo(x + 8, t, x + 9, t - 16); c.fill(); c.fillRect(x - 1.6, t, 3.2, 8); c.fillRect(x - 6, t + 7, 12, 4); c.shadowBlur = 0; c.strokeStyle = '#e8bf4a'; c.lineWidth = 1.6; for (const e of [-1, 1]) { c.beginPath(); c.arc(x + e * 9, t - 10, 4.4, 0, 7); c.stroke(); }
  } else { // yakshagana: the great headdress
    stage(['#2c5a4a', '#07120f'], ['#6a5236', '#17110a'], '#7a1822'); beam(w * 0.3, w * 0.46, 50, 'rgba(255,210,130,.45)'); beam(w * 0.75, w * 0.56, 50, 'rgba(255,170,90,.4)'); const x = w * 0.5, y = floor + 16, s = h * 0.56;
    person(w * 0.18, floor - 2, h * 0.34, { ...PLAY, crouch: 0.16 }, '#e9e4d6'); person(w * 0.84, floor - 2, h * 0.34, { ...PLAY, crouch: 0.16 }, '#d9a441', { dir: -1 });
    person(x, y, s, { crouch: 0.08, arms: [[[-0.28, 0.74], [-0.34, 0.95]], [[0.28, 0.66], [0.44, 0.7]]], legs: DANCE.legs }, '#b3202f', { skirt: '#e0a01f', skin: '#c98a3c' });
    const hx = x, hy = y - s * 0.86; for (const [q, col] of [[0.2, '#c8342c'], [0.165, '#f0c23c'], [0.13, '#1f6b46'], [0.095, '#f0c23c'], [0.065, '#c8342c']] as [number, string][]) { c.fillStyle = col; c.beginPath(); c.ellipse(hx, hy - s * 0.1, s * q * 0.95, s * q * 1.1, 0, 0, 7); c.fill(); } c.fillStyle = '#e8b25a'; c.beginPath(); c.ellipse(hx, hy + s * 0.03, s * 0.052, s * 0.064, 0, 0, 7); c.fill(); for (const e of [-1, 1]) { c.fillStyle = '#f0c23c'; c.beginPath(); c.ellipse(hx + e * s * 0.13, hy + s * 0.13, s * 0.05, s * 0.03, e * 0.4, 0, 7); c.fill(); }
  }
  if (n !== 5 && n !== 6) heads(1, h * 0.95, 15, 'rgba(10,6,6,.96)');
  // the lens: darker corners, grain
  const v = c.createRadialGradient(w / 2, h * 0.45, h * 0.35, w / 2, h / 2, w * 0.66); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; c.fillRect(r() * w, r() * h, 1.3, 1.3); }
}
