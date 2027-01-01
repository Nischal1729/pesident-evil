import * as THREE from 'three';
import { hash2 } from '../geom';
import type { UV } from '../mrdSigns';

/**
 * Everything written or printed in the labs and in the two-wheeler parking on one canvas: door signs, the two white boards, the notice board,
 * posters, paper notes, what the last screens show, the parking's plates. The drawings on the board are our own; the real one (film of 2022,
 * 13:19) is full of cartoons too.
 */
const W = 2048, H = 1024;
type Px = [number, number, number, number];
const PX = {
  board: [0, 0, 1536, 384], pil: [1536, 0, 512, 128], robotics: [1536, 128, 512, 128], team: [0, 384, 768, 384], notice: [768, 384, 455, 256], screen: [1223, 384, 465, 256],
  poster0: [768, 640, 135, 191], poster1: [904, 640, 135, 191], poster2: [1040, 640, 135, 191], poster3: [1176, 640, 135, 191], doorPoster: [1312, 640, 135, 191],
  hazard: [1448, 640, 220, 92], rules: [1448, 734, 220, 98], meeting: [1690, 640, 250, 84], exit: [1690, 726, 150, 62], bios: [1690, 384, 300, 168], code: [1690, 554, 140, 84], map: [1832, 554, 140, 84], fire: [1842, 726, 98, 62],
  twoWheel: [0, 770, 250, 160], speed: [252, 770, 160, 160], line: [414, 770, 250, 120], helmet: [0, 932, 412, 90], smoke: [414, 892, 250, 130],
} satisfies Record<string, Px>;
export type LabSign = keyof typeof PX;
/** Place of a sign on the sheet, half a pixel in from its edge. */
export const labUV = (k: LabSign): UV => { const [x, y, w, h] = PX[k]; return [(x + 0.5) / W, 1 - (y + h - 0.5) / H, (x + w - 0.5) / W, 1 - (y + 0.5) / H]; };

const BLUE = '#2747a0', RED = '#b8332c', GREEN = '#2f7a43', INK = '#25282c';
const SANS = '"Helvetica Neue", Arial, sans-serif', hand = (n: number): string => `${n}px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`;

let sheet: THREE.Texture | null = null;
export function labSheet(): THREE.Texture {
  if (sheet) return sheet;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d')!; x.textBaseline = 'middle'; x.lineJoin = x.lineCap = 'round';
  const text = (t: string, px: number, py: number, font: string, c: string, a = 0, al: CanvasTextAlign = 'left'): void => { x.save(); x.translate(px, py); x.rotate(a); x.font = font; x.fillStyle = c; x.textAlign = al; x.fillText(t, 0, 0); x.restore(); };
  const fit = (t: string, x0: number, y: number, w: number, size: number, c: string, al: CanvasTextAlign = 'left', weight = 700): void => { for (; size > 9; size--) { x.font = `${weight} ${size}px ${SANS}`; if (x.measureText(t).width <= w) break; } x.fillStyle = c; x.textAlign = al; x.fillText(t, x0, y); };
  const line = (c: string, w: number, ...p: number[]): void => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); for (let i = 0; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
  const arc = (c: string, w: number, cx: number, cy: number, r: number, s = 0, e = 7, k = 1): void => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.ellipse(cx, cy, r, r * k, 0, s, e); x.stroke(); };
  const on = (k: LabSign, f: (w: number, h: number) => void): void => { const [a, b, w, h] = PX[k]; x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); f(w, h); x.restore(); };
  const fill = (c: string, a: number, b: number, w: number, h: number): void => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const wiped = (w: number, h: number, n: number, s: number): void => { x.globalAlpha = 0.09; for (let i = 0; i < n; i++) { const a = hash2(i, s) * w, b = hash2(i, s + 1) * h; line('#5a6b86', 10 + hash2(i, s + 2) * 18, a, b, a + 60 + hash2(i, s + 3) * 150, b + (hash2(i, s + 4) - 0.5) * 40); } x.globalAlpha = 0.16; for (let i = 0; i < n; i++) { const a = hash2(i, s + 7) * w, b = hash2(i, s + 8) * h; line(INK, 1.5, a, b, a + 12 + hash2(i, s + 9) * 30, b + 4); } x.globalAlpha = 1; };

  // --- door signs as the game has them
  on('pil', (w, h) => { fill('#12284b', 0, 0, w, h); fill('#f28c28', 24, 34, 60, 60); fit('PES INNOVATION LAB', 100, 66, 396, 44, '#ffffff'); });
  on('robotics', (w, h) => {
    fill('#ffffff', 0, 0, w, h); x.fillStyle = '#0f7f8a'; x.fillRect(40, 44, 60, 48); x.fillRect(67, 26, 6, 18); x.beginPath(); x.arc(70, 24, 7, 0, 7); x.fill(); x.fillRect(32, 60, 6, 18); x.fillRect(102, 60, 6, 18);
    x.fillStyle = '#ffffff'; for (const ex of [56, 84]) { x.beginPath(); x.arc(ex, 62, 7, 0, 7); x.fill(); } x.fillRect(54, 78, 32, 5); fit('ROBOTICS INNOVATION LAB', 120, 66, 380, 40, '#1b1b1b');
  });

  // --- the long board (4.88 m): cartoons, the drone's wiring, sums, a list of jobs
  on('board', (w, h) => {
    fill('#eceeeb', 0, 0, w, h); wiped(w, h, 46, 1);
    // a horse that knows something
    line(INK, 4, 60, 350, 78, 250, 62, 200, 74, 128, 96, 62, 104, 34, 114, 62, 126, 30, 134, 66, 168, 118, 206, 168, 204, 196, 176, 206, 150, 190, 132, 196, 150, 250, 176, 352); x.fillStyle = INK; for (const [a, b] of [[128, 104], [146, 106]]) { x.beginPath(); x.ellipse(a, b, 6, 9, 0, 0, 7); x.fill(); } arc(INK, 3, 188, 184, 6); line(INK, 3, 166, 196, 182, 190, 192, 194); for (let i = 0; i < 7; i++) line(INK, 3, 92 - i * 3, 66 + i * 22, 66 - i * 2, 78 + i * 23); text('deploy?', 196, 128, hand(26), BLUE, -0.1);
    // the drone
    text('HEXA v3', 300, 40, hand(38), BLUE); line(BLUE, 3, 298, 62, 456, 59); const cx = 420, cy = 216;
    for (let k = 0; k < 6; k++) { const a = 0.52 + (k * Math.PI) / 3, ex = cx + Math.cos(a) * 112, ey = cy + Math.sin(a) * 100, c = k === 4 ? RED : INK; line(INK, 4, cx + Math.cos(a) * 34, cy + Math.sin(a) * 30, ex, ey); arc(c, 3, ex, ey, 32, 0, 7, 0.9); text(k === 4 ? 'M5 ?!' : `M${k + 1}`, ex, ey, hand(20), c, 0, 'center'); }
    x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(cx - 34, cy - 24, 68, 48); text('FC', cx, cy + 1, hand(26), GREEN, 0, 'center');
    text('11.1 V · 5200 mAh', 600, 44, hand(26), INK); text('22 A at hover', 600, 80, hand(26), INK); text('→ 14 min', 600, 122, hand(34), BLUE); line(BLUE, 3, 600, 144, 756, 141); text('minus payload 400 g', 600, 172, hand(22), INK); text('→ 9 min (!)', 600, 206, hand(30), RED);
    line(INK, 3, 612, 350, 612, 244); line(INK, 3, 612, 350, 812, 350); line(GREEN, 4, 616, 258, 652, 264, 692, 278, 732, 302, 772, 340); text('t', 818, 350, hand(20), INK); text('V', 596, 240, hand(20), INK);
    text('TO DO', 880, 40, hand(32), RED); ['solder ESC 5', 'GPS mast', 'props: buy 6 more', 'demo video', 'return soldering iron!!'].forEach((t, i) => { x.strokeStyle = INK; x.lineWidth = 2.5; x.strokeRect(882, 68 + i * 38, 18, 18); if (i === 1 || i === 3) line(GREEN, 4, 884, 76 + i * 38, 891, 86 + i * 38, 908, 62 + i * 38); text(t, 914, 78 + i * 38, hand(25), INK); });
    text('DO NOT RUB', 900, 306, hand(40), RED, -0.05); line(RED, 3, 892, 336, 1130, 322); line(RED, 3, 892, 342, 1130, 328);
    // a round cat asleep on a server, and three seniors in dark glasses
    line(INK, 3, 1162, 250, 1162, 350, 1250, 350, 1250, 250, 1162, 250); for (const y of [276, 302, 328]) line(INK, 2, 1170, y, 1242, y); x.fillStyle = GREEN; x.beginPath(); x.arc(1236, 264, 4, 0, 7); x.fill(); arc(INK, 4, 1206, 220, 36, 0, 7, 0.72); line(INK, 4, 1180, 204, 1178, 180, 1194, 194); line(INK, 4, 1208, 194, 1226, 182, 1226, 206); line(INK, 3, 1188, 218, 1196, 222, 1202, 217); line(INK, 3, 1212, 217, 1218, 222, 1226, 217); text('z z z', 1236, 166, hand(24), INK, -0.3); text('uptime 212 d', 1150, 368, hand(18), BLUE);
    [[1316, 1], [1400, 1.06], [1484, 0.97]].forEach(([a, k], i) => {
      const y = 60 + i * 8, s = k as number; line(BLUE, 4, a - 20 * s, y + 34, a - 24 * s, y + 6, a + 22 * s, y + 2, a + 21 * s, y + 34, a + 12 * s, y + 66, a - 10 * s, y + 66, a - 20 * s, y + 34); for (let j = 0; j < 6; j++) line(BLUE, 3, a - 20 * s + j * 8, y + 4, a - 22 * s + j * 8, y - 8 - (i === 1 ? 8 : 0)); x.fillStyle = BLUE; x.fillRect(a - 18 * s, y + 20, 15, 11); x.fillRect(a + 3, y + 20, 15, 11); line(BLUE, 3, a - 4, y + 23, a + 4, y + 23); line(BLUE, 3, a - 6, y + 52, a + 6, y + (i === 2 ? 46 : 54));
      line(BLUE, 4, a - 12, y + 68, a - 34, y + 92, a - 30, y + 190, a - 24, y + 262); line(BLUE, 4, a + 12, y + 68, a + 32, y + 94, a + 28, y + 192, a + 24, y + 262); line(BLUE, 4, a - 26, y + 120, a + 6, y + 142, a + 24, y + 118); });
    text('FINAL YEAR', 1400, 366, hand(26), BLUE, 0, 'center');
  });
  // --- the meeting room's board: a plan nobody will finish
  on('team', (w, h) => {
    fill('#e9ebe8', 0, 0, w, h); wiped(w, h, 24, 20); text('DEMO DAY', 30, 36, hand(36), RED); line(RED, 3, 28, 58, 196, 55);
    [['Mon', 'sensor box'], ['Tue', 'dashboard'], ['Wed', 'dry run, 4 pm'], ['Thu', 'posters'], ['Fri', 'guests!']].forEach(([d, t], i) => { text(d, 34, 92 + i * 38, hand(24), BLUE); text(t, 104, 92 + i * 38, hand(24), i === 4 ? RED : INK); line('#9aa3ad', 1.5, 30, 111 + i * 38, 280, 111 + i * 38); });
    const box = (a: number, b: number, t: string, c: string): void => { x.strokeStyle = c; x.lineWidth = 3; x.strokeRect(a - 52, b - 20, 104, 40); text(t, a, b, hand(21), c, 0, 'center'); }; box(400, 70, 'nodes', INK); box(570, 70, 'gateway', INK); box(570, 180, 'broker', GREEN); box(400, 180, 'app', BLUE); box(690, 180, 'db', INK);
    line(INK, 3, 454, 70, 516, 70); line(INK, 3, 506, 64, 516, 70, 506, 76); line(INK, 3, 570, 92, 570, 158); line(INK, 3, 564, 148, 570, 158, 576, 148); line(INK, 3, 516, 180, 454, 180); line(INK, 3, 464, 174, 454, 180, 464, 186); line(INK, 3, 624, 180, 636, 180);
    text('who has the key??', 360, 262, hand(28), RED, -0.04); text('stay inside. water in the cupboard.', 300, 318, hand(30), INK, -0.02); text('K + 4, since Friday', 420, 356, hand(24), INK, -0.02);
  });
  // --- cork with papers pinned on it
  on('notice', (w, h) => {
    fill('#a37a4c', 0, 0, w, h); for (let i = 0; i < 700; i++) { x.fillStyle = i % 2 ? 'rgba(70,42,20,0.35)' : 'rgba(214,176,124,0.4)'; x.fillRect(hash2(i, 11) * w, hash2(i, 12) * h, 2, 2); }
    const paper = (px: number, py: number, a: number, b: number, bg: string, head: string, t: number, hc = INK): void => { x.save(); x.translate(px, py); x.rotate(t); fill('rgba(30,18,8,0.35)', 3, 4, a, b); fill(bg, 0, 0, a, b); text(head, 8, 16, `bold 14px ${SANS}`, hc); x.fillStyle = 'rgba(40,42,46,0.6)'; for (let i = 0; i * 9 + 34 < b - 8; i++) x.fillRect(8, 30 + i * 9, (a - 18) * (0.55 + hash2(i + px + 512, py) * 0.45), 2.5); x.fillStyle = '#c23a30'; x.beginPath(); x.arc(a / 2, 5, 4, 0, 7); x.fill(); x.restore(); };
    paper(20, 20, 112, 148, '#f3f1e8', 'LAB TIMINGS', -0.02); paper(148, 14, 124, 92, '#f7e58e', 'LOST: PEN DRIVE', 0.03); paper(152, 122, 112, 118, '#f3f1e8', 'KEY REGISTER', -0.03); paper(288, 18, 146, 104, '#dfeaf3', 'WORKSHOP: ROS 2', 0.015, BLUE); paper(300, 138, 124, 100, '#f3f1e8', 'NO FOOD INSIDE', 0.035, RED); paper(34, 180, 96, 62, '#f2c9c4', 'TEAM NEEDED', 0.04);
  });
  on('screen', (w, h) => { fill('#0b0d10', 0, 0, w, h); text('NO SIGNAL', w / 2, h / 2, `bold 20px ${SANS}`, '#5d6a78', 0, 'center'); });
  // --- posters
  ([['#e9a92c', '#20242b', '36 HOURS', 'HACKATHON'], ['#c8413d', '#f6efe6', 'SEE LIKE', 'A MACHINE'], ['#2f86b3', '#f3f6f7', 'SENSORS', 'EVERYWHERE'], ['#4d9a57', '#f3f6ee', 'ROADSHOW', 'OPEN DAY']] as string[][]).forEach(([bg, fg, a, b], k) => on(`poster${k}` as LabSign, (w, h) => {
    fill(bg, 0, 0, w, h); text(a, 10, 24, `bold 20px ${SANS}`, fg); fit(b, 10, 46, w - 20, 17, fg); x.fillStyle = fg;
    if (k === 0) { arc(fg, 4, 68, 112, 38); line(fg, 5, 68, 112, 68, 84); line(fg, 5, 68, 112, 88, 122); }
    if (k === 1) { arc(fg, 4, 68, 112, 48, 0, 7, 0.55); x.fillStyle = fg; x.beginPath(); x.arc(68, 112, 15, 0, 7); x.fill(); for (const [u, v] of [[14, 74], [121, 74], [14, 150], [121, 150]]) { const du = u < 60 ? 16 : -16, dv = v < 100 ? 16 : -16; line(fg, 3, u + du, v, u, v, u, v + dv); } }
    if (k === 2) { const q = [[30, 86], [104, 80], [68, 112], [26, 142], [108, 140]]; for (let i = 0; i < 5; i++) if (i !== 2) line(fg, 2, q[i][0], q[i][1], q[2][0], q[2][1]); x.fillStyle = fg; for (const [u, v] of q) { x.beginPath(); x.arc(u, v, u === 68 ? 11 : 7, 0, 7); x.fill(); } }
    if (k === 3) { x.fillRect(40, 82, 56, 44); x.fillRect(65, 68, 6, 14); fill(bg, 51, 96, 10, 10); fill(bg, 75, 96, 10, 10); fill(fg, 48, 132, 40, 18); }
    x.globalAlpha = 0.8; fill(fg, 10, 164, 92, 3); fill(fg, 10, 172, 70, 3); x.globalAlpha = 1;
  }));
  // the black sheet on the lab's door
  on('doorPoster', (w, h) => { fill('#15161a', 0, 0, w, h); x.strokeStyle = '#d9d4c6'; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10); fit('SUMMER INTERNSHIP', w / 2, 24, w - 24, 14, '#f1ece0', 'center'); fit('RESULTS', w / 2, 46, w - 24, 20, '#e9b62b', 'center'); for (let i = 0; i < 9; i++) for (const s of [0, 1]) fill('rgba(241,236,224,0.75)', 16 + s * 56, 66 + i * 10, 26 + hash2(i, s + 3) * 20, 3); for (let i = 0; i < 5; i++) { x.fillStyle = '#e9b62b'; x.beginPath(); x.moveTo(20 + i * 20, 172); x.lineTo(30 + i * 20, 162); x.lineTo(40 + i * 20, 172); x.fill(); } });
  on('hazard', (w, h) => { fill('#e9e9e4', 0, 0, w, h); text('* HEALTH HAZARD *', w / 2, 30, hand(24), '#3d444d', -0.02, 'center'); text('DO NOT POWER OFF!!!', w / 2, 64, hand(22), '#3d444d', -0.02, 'center'); });
  on('rules', (w, h) => { fill('#e6e7e3', 0, 0, w, h); ['last one out:', '- fans off, lights off', '- lock the window', '- key to security'].forEach((t, i) => text(t, 12, 18 + i * 21, hand(18), '#59626d', -0.01)); });
  on('meeting', (w, h) => { fill('#a3262a', 0, 0, w, h); fill('#f4f1ea', 6, 6, w - 12, h - 12); x.fillStyle = '#a3262a'; for (const [a, r] of [[28, 6], [46, 8], [64, 6]]) { x.beginPath(); x.arc(a, 34, r, 0, 7); x.fill(); x.fillRect(a - r - 2, 44, r * 2 + 4, 12); } fill('#a3262a', 20, 58, 54, 5); fit('Project Group', 88, 32, 148, 24, '#4a4642'); fit('Meeting Room', 88, 58, 148, 19, '#6a655f', 'left', 500); });
  on('exit', (w, h) => { fill('#13894a', 0, 0, w, h); fit('EXIT', 20, h / 2 + 1, 70, 32, '#ffffff'); line('#ffffff', 5, 98, 31, 134, 31); line('#ffffff', 5, 122, 19, 134, 31, 122, 43); });
  on('fire', (w, h) => { fill('#b3221f', 0, 0, w, h); fit('FIRE', w / 2, 20, w - 20, 24, '#ffffff', 'center'); fit('break glass', w / 2, 44, w - 16, 14, '#ffffff', 'center', 500); });
  // --- the last screens
  on('bios', (w, h) => { fill('#10121f', 0, 0, w, h); x.globalAlpha = 0.92; ['Invalid configuration information - run SETUP.', 'Time-of-day not set - run SETUP.', '', 'To continue, press F1', 'To change settings, press F2', 'To run diagnostics, press F5'].forEach((t, i) => text(t, 18, 26 + i * 15, '11px Menlo, Consolas, monospace', '#dfe4ee')); x.globalAlpha = 1; });
  on('code', (w, h) => { fill('#1b1e27', 0, 0, w, h); const c = ['#7fb2e5', '#c9a66b', '#8fbf7f', '#c8ccd4']; for (let i = 0; i < 12; i++) fill(c[Math.floor(hash2(i, 5) * 4)], 8 + Math.floor(hash2(i, 6) * 3) * 8, 7 + i * 6, 20 + hash2(i, 7) * 80, 2.4); });
  on('map', (w, h) => { fill('#0d1a22', 0, 0, w, h); for (let i = 0; i < 9; i++) line('#1f4a5a', 1, 0, i * 11, w, i * 11); arc('#3fd0a0', 2, 70, 42, 26); arc('#3fd0a0', 1.5, 70, 42, 13); line('#3fd0a0', 2, 70, 42, 92, 26); x.fillStyle = '#ff5b4a'; for (const [a, b] of [[88, 52], [60, 24], [51, 58], [96, 40]]) { x.beginPath(); x.arc(a, b, 3, 0, 7); x.fill(); } });
  // --- the parking's plates
  on('twoWheel', (w, h) => { fill('#1f4f96', 0, 0, w, h); x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12); text('P', 46, 66, `bold 76px ${SANS}`, '#ffffff', 0, 'center'); fit('TWO-WHEELERS', 90, 48, 146, 24, '#ffffff'); fit('ONLY', 90, 80, 146, 26, '#ffffff'); fit('park in line · lock your handle', w / 2, 130, w - 30, 17, '#ffffff', 'center', 500); });
  on('speed', (w, h) => { fill('#f0efe9', 0, 0, w, h); arc('#c0262a', 14, w / 2, h / 2 - 8, 52); text('10', w / 2, h / 2 - 6, `bold 52px ${SANS}`, INK, 0, 'center'); text('km/h', w / 2, h - 16, `bold 15px ${SANS}`, INK, 0, 'center'); });
  on('line', (w, h) => { fill('#e9b62b', 0, 0, w, h); for (let i = -2; i < 12; i++) { x.fillStyle = '#1c1d1f'; x.beginPath(); x.moveTo(i * 26, h); x.lineTo(i * 26 + 13, h); x.lineTo(i * 26 + 33, h - 20); x.lineTo(i * 26 + 20, h - 20); x.fill(); } fit('MIND YOUR HEAD', w / 2, 34, w - 24, 28, INK, 'center'); fit('2.3 m', w / 2, 72, w - 24, 34, INK, 'center'); });
  on('helmet', (w, h) => { fill('#f2f0e9', 0, 0, w, h); fit('NO HELMET, NO ENTRY', w / 2, 32, w - 30, 32, '#a3262a', 'center'); fit('ಹೆಲ್ಮೆಟ್ ಕಡ್ಡಾಯ', w / 2, 68, w - 30, 26, INK, 'center'); });
  on('smoke', (w, h) => { fill('#f2f0e9', 0, 0, w, h); arc('#c0262a', 9, 62, 62, 42); line(INK, 9, 36, 66, 78, 66); line('#c0262a', 9, 33, 33, 91, 91); fit('NO SMOKING', 120, 50, 118, 22, '#a3262a'); fit('fuel store', 120, 78, 118, 18, INK, 'left', 500); });
  sheet = new THREE.CanvasTexture(cv); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4;
  return sheet;
}
/** One material for both meshes that show parts of the sheet. */
let mat: THREE.MeshStandardMaterial | null = null;
export function labSignMaterial(): THREE.MeshStandardMaterial { return (mat ??= new THREE.MeshStandardMaterial({ map: labSheet(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); }
