import * as THREE from 'three';

/** Set the largest bold font (≤ size) at which `text` fits in maxW. */
function fitFont(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: string, family: string): void {
  g.font = `${weight} ${size}px ${family}`;
  while (g.measureText(text).width > maxW && size > 8) { size -= 2; g.font = `${weight} ${size}px ${family}`; }
}

/** Seen through BE's classroom windows, soft as through dusty glass. Left half: flats behind the back wall; right half: trees and the next block. */
export function outsideTexture(): THREE.CanvasTexture {
  const W = 1024, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!; let seed = 91; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#dfe9f1'); sky.addColorStop(0.7, '#f3efe4'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.filter = 'blur(1.6px)';
  const block = (x: number, w: number, h: number, wall: string, win: string) => {
    g.fillStyle = wall; g.fillRect(x, H - h, w, h);
    for (let y = H - h + 9; y < H - 20; y += 17) { g.fillStyle = 'rgba(70,72,74,0.28)'; g.fillRect(x, y + 11, w, 2); for (let k = x + 6; k < x + w - 9; k += 15) if (r() < 0.85) { g.fillStyle = win; g.fillRect(k, y, 8, 9); } }
  };
  for (let x = 0; x < 512;) { const w = 46 + r() * 58; block(x, w, 92 + r() * 92, ['#d9d2c3', '#cfc4ae', '#d8d9d6', '#c9b49b'][Math.floor(r() * 4)], '#7d8488'); x += w + r() * 34; }
  block(560, 210, 150, '#dcdad3', '#6f7a80'); block(850, 190, 128, '#d6cfc2', '#6f7a80');
  // tree tops in front, then the painted wall
  const trees = (x0: number, x1: number, y0: number, n: number) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * r() * (H - y0), q = 7 + r() * 15; g.fillStyle = ['#5c7046', '#6d8150', '#4c5f3c', '#7f9160'][Math.floor(r() * 4)]; g.globalAlpha = 0.75; g.beginPath(); g.ellipse(x, y, q, q * 0.7, r(), 0, 7); g.fill(); } g.globalAlpha = 1; };
  trees(0, 512, 176, 170); trees(512, 1024, 122, 420);
  g.fillStyle = '#b9b0a2'; g.fillRect(0, H - 34, 512, 34); g.fillStyle = '#93705c'; g.fillRect(0, H - 34, 512, 4);
  g.filter = 'none'; g.fillStyle = 'rgba(244,242,234,0.3)'; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Canvas decals for the interior: frieze, department signs, directory boards, room plates, pin boards, class boards, screens. */
export function decalTexture(plates: string[]): { tex: THREE.CanvasTexture; uv: Record<string, [number, number, number, number]> } {
  const W = 2048, H = 2048;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';
  const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif';
  const HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
  const uv: Record<string, [number, number, number, number]> = {};
  const reg = (k: string, x: number, y: number, w: number, h: number) => { uv[k] = [x / W + 0.5 / W, 1 - (y + h) / H + 0.5 / H, (x + w) / W - 0.5 / W, 1 - y / H - 0.5 / H]; };
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  frieze();
  // department signs: crimson plate with a thin white border, Kannada over English, set left (2026 walk 4:08)
  const dept = (key: string, x: number, kn: string, en: string) => {
    g.fillStyle = '#b81f2b'; g.fillRect(x, 128, 512, 128); g.strokeStyle = '#e9d9d6'; g.lineWidth = 3; g.strokeRect(x + 3, 131, 506, 122);
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle';
    fitFont(g, kn, 470, 24, '600', KN); g.fillText(kn, x + 20, 162);
    g.font = `700 25px ${SANS}`; g.fillText('Department of', x + 20, 202);
    fitFont(g, en, 470, 27, '700', SANS); g.fillText(en, x + 20, 232);
    reg(key, x, 128, 512, 128);
  };
  dept('cse', 0, 'ಗಣಕಯಂತ್ರ ಮತ್ತು ವಿಜ್ಞಾನ ಇಂಜಿನಿಯರಿಂಗ್ ವಿಭಾಗ', 'Computer Science and Engineering');
  dept('ece', 512, 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್ ಮತ್ತು ಸಂವಹನ ಇಂಜಿನಿಯರಿಂಗ್ ವಿಭಾಗ', 'Electronics & Communication Engineering');
  notices();
  // floor numbers for the stair core (G / 1 / 2)
  ['G', '1', '2'].forEach((t, i) => {
    const x = i * 128, y = 384;
    g.fillStyle = '#f2f1ec'; g.fillRect(x, y, 128, 128);
    g.fillStyle = '#d8472b'; g.fillRect(x + 8, y + 8, 112, 112);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 84px ${SANS}`; g.fillText(t, x + 64, y + 70);
    reg(`floor${i}`, x, y, 128, 128);
  });
  // monitors: a log-in page, a half-written program, an exam portal that never came back, a lost connection
  {
    const scr = (k: number, bg: string) => { const x = 384 + k * 128; g.fillStyle = bg; g.fillRect(x, 384, 128, 72); reg(`screen${k}`, x, 384, 128, 72); g.textAlign = 'left'; g.textBaseline = 'middle'; return x; };
    let x = scr(0, '#1c3b5e'); g.fillStyle = '#f2f4f6'; g.fillRect(x + 38, 398, 52, 44); g.fillStyle = '#c9ced4'; g.fillRect(x + 43, 412, 42, 6); g.fillRect(x + 43, 422, 42, 6); g.fillStyle = '#e06a2c'; g.fillRect(x + 43, 432, 42, 6); g.fillStyle = '#33414f'; g.font = `700 7px ${SANS}`; g.fillText('CSE LAB', x + 47, 405);
    x = scr(1, '#1e2227'); ['#c586c0', '#9cdcfe', '#9cdcfe', '#ce9178', '#6a9955', '#dcdcaa', '#9cdcfe', '#c586c0', '#d4d4d4'].forEach((c, i) => { g.fillStyle = c; g.fillRect(x + 8 + ((i * 7) % 4) * 6, 390 + i * 7, 22 + ((i * 37) % 60), 2.4); }); g.fillStyle = '#2a2f36'; g.fillRect(x, 384, 6, 72);
    x = scr(2, '#f3f4f2'); g.fillStyle = '#8a1d28'; g.fillRect(x, 384, 128, 11); g.fillStyle = '#ffffff'; g.font = `700 7px ${SANS}`; g.fillText('ISA-2  ·  UE23CS', x + 6, 390); g.fillStyle = '#333'; g.font = `600 8px ${SANS}`; g.fillText('Time left  00:00', x + 32, 418); g.fillStyle = '#777'; g.font = `500 7px ${SANS}`; g.fillText('Saving your answers…', x + 28, 432);
    x = scr(3, '#0a1f7a'); g.fillStyle = '#ffffff'; g.font = `600 8px ${SANS}`; g.fillText('No connection to server', x + 20, 414); g.fillText('Retrying in 30 s', x + 34, 428);
    // the television over the lifts
    g.fillStyle = '#10131a'; g.fillRect(896, 384, 128, 72); g.fillStyle = '#d7dbe0'; g.font = `700 11px ${SANS}`; g.textAlign = 'center'; g.fillText('NO SIGNAL', 960, 420); reg('tv', 896, 384, 128, 72);
  }
  // pin boards: maroon felt in a white frame with student work in rows (2021 tour 4:03, 4:24), four different ones
  for (let v = 0; v < 4; v++) {
    const x0 = (v % 2) * 512, y0 = 512 + (v >> 1) * 256;
    seed = 31 + v * 977;
    g.fillStyle = v === 3 ? '#d4572a' : '#6b1a2b'; g.fillRect(x0, y0, 512, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; g.fillRect(x0 + r() * 510, y0 + r() * 254, 2, 1); }
    const cols = [7, 5, 6, 6][v], rows = [3, 2, 3, 3][v], cw = 492 / cols, ch = 236 / rows;
    for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
      if (r() < [0.04, 0.03, 0.06, 0.04][v]) continue;
      const w = cw * (0.78 + r() * (v === 3 ? 0.24 : 0.1)), h = ch * (0.78 + r() * (v === 3 ? 0.24 : 0.1)), x = x0 + 10 + c * cw + (cw - w) / 2, y = y0 + 10 + q * ch + (ch - h) / 2;
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((r() - 0.5) * 0.05); g.translate(-w / 2, -h / 2);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(2, 3, w, h);
      if (v === 0) { // black and white studies: one drawing in four panes, turned and inverted, on a white sheet (2021 tour 4:24)
        g.fillStyle = '#f3f1eb'; g.fillRect(0, 0, w, h); const t = Math.floor(r() * 4), pw = (w - 9) / 2, ph = (h - 13) / 2, k1 = 0.25 + r() * 0.5, k2 = 0.25 + r() * 0.5;
        for (let m = 0; m < 4; m++) {
          g.save(); g.translate(3 + (m % 2) * (pw + 3), 3 + (m >> 1) * (ph + 3)); g.beginPath(); g.rect(0, 0, pw, ph); g.clip(); const dark = m === 0 || m === 3, a = dark ? '#1a1a1d' : '#dcdad4', b = dark ? '#eceae4' : '#222226';
          g.fillStyle = a; g.fillRect(0, 0, pw, ph); g.fillStyle = g.strokeStyle = b; if (m % 2) { g.translate(pw, 0); g.scale(-1, 1); } if (m > 1) { g.translate(0, ph); g.scale(1, -1); }
          if (t === 0) { g.lineWidth = ph * 0.09; for (let q2 = 0; q2 < 5; q2++) { g.beginPath(); g.arc(pw * k1 * 0.4, ph, ph * (0.2 + q2 * 0.22), 0, 7); g.stroke(); } }
          else if (t === 1) { g.beginPath(); g.moveTo(0, ph * k1); g.bezierCurveTo(pw * 0.3, -ph * 0.3, pw * 0.6, ph * 1.2, pw, ph * k2); g.lineTo(pw, ph); g.lineTo(0, ph); g.fill(); g.fillStyle = a; g.beginPath(); g.arc(pw * k2, ph * 0.72, ph * 0.13, 0, 7); g.fill(); }
          else if (t === 2) for (let q2 = 0; q2 < 6; q2++) { g.beginPath(); g.moveTo(pw * k1, ph * k2); g.arc(pw * k1, ph * k2, pw * 1.5, q2 * 1.047, q2 * 1.047 + 0.52); g.fill(); }
          else { g.beginPath(); g.ellipse(pw * 0.5, ph * 0.55, pw * 0.17, ph * 0.4, 0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(pw * 0.3, ph * 0.4, pw * 0.12, ph * 0.28, -0.7, 0, 7); g.fill(); g.lineWidth = 1.5; g.beginPath(); g.moveTo(pw * 0.5, ph); g.lineTo(pw * k1, 0); g.stroke(); }
          g.restore();
        }
        g.fillStyle = '#77736a'; g.fillRect(3, h - 5, w * 0.35, 1.5);
      } else if (v === 1) { // drawing sheets: elevations and sketch perspectives
        g.fillStyle = '#efeadd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#55524c'; g.lineWidth = 1;
        const n = 3 + Math.floor(r() * 4); let bx0 = w * 0.1; for (let k = 0; k < n; k++) { const bw = (w * 0.8) / n, bh = h * (0.2 + r() * 0.45); g.strokeRect(bx0, h * 0.78 - bh, bw, bh); for (let m = 1; m < 4; m++) { g.beginPath(); g.moveTo(bx0, h * 0.78 - (bh * m) / 4); g.lineTo(bx0 + bw, h * 0.78 - (bh * m) / 4); g.stroke(); } bx0 += bw; }
        g.beginPath(); g.moveTo(w * 0.05, h * 0.78); g.lineTo(w * 0.95, h * 0.78); g.stroke(); g.fillStyle = ['#8fae7e', '#c98f5a', '#7f9db3'][Math.floor(r() * 3)]; g.globalAlpha = 0.6; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(w * (0.1 + r() * 0.8), h * 0.74, h * 0.07, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#77736a'; g.fillRect(w * 0.7, h * 0.88, w * 0.22, 2);
      } else if (v === 2) { // colour photographs and collages
        const p2 = [['#d9a13b', '#7c3f22'], ['#3f6f8f', '#c9d8e0'], ['#c44536', '#f0d9b5'], ['#4d7c57', '#e6e2c8'], ['#5b4a7a', '#d9b8d4']][Math.floor(r() * 5)];
        g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, w, h); g.fillStyle = p2[0]; g.fillRect(3, 3, w - 6, h * 0.62); g.fillStyle = p2[1]; g.beginPath(); g.arc(w * (0.3 + r() * 0.4), h * 0.4, h * 0.17, 0, 7); g.fill(); g.fillRect(3, h * 0.5, w - 6, h * 0.14); g.fillStyle = '#8b8b88'; for (let k = 0; k < 3; k++) g.fillRect(5, h * (0.72 + k * 0.09), w * (0.45 + r() * 0.4), 1.5);
      } else { // notices by the entrance
        g.fillStyle = ['#f7f5ee', '#f7f5ee', '#f2df3a', '#f3e2a6', '#dfeaf2'][Math.floor(r() * 5)]; g.fillRect(0, 0, w, h); g.fillStyle = '#8a1d28'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tt = ['TIMETABLE', 'HACKATHON', 'LOST & FOUND', 'ISA SEATING', 'BLOOD CAMP', 'BUS ROUTES', 'WORKSHOP', 'NOTICE'][(c * 2 + q) % 8]; fitFont(g, tt, w - 8, 10, '800', SANS); g.fillText(tt, w / 2, h * 0.14);
        g.fillStyle = '#6a6a6a'; for (let k = 0; k < 8; k++) g.fillRect(w * 0.1, h * (0.28 + k * 0.08), w * (0.45 + r() * 0.35), 2);
      }
      g.restore();
      g.fillStyle = '#d8dce0'; g.beginPath(); g.arc(x + w / 2, y + 3, 2, 0, 7); g.fill();
    }
    reg(`pin${v}`, x0, y0, 512, 256);
  }
  // class boards: green, white, green in a timber frame, three lectures (2026 walk 4:22)
  const board = (v: number, left: string[], mid: string[], right: string[]) => {
    const y = 1024 + v * 170;
    g.fillStyle = '#b9823f'; g.fillRect(0, y, 1024, 170);
    for (const x of [8, 674]) { g.fillStyle = '#2d5e49'; g.fillRect(x, y + 8, 342, 154); g.fillStyle = 'rgba(255,255,255,0.05)'; seed = 5 + v + x; for (let k = 0; k < 26; k++) { g.beginPath(); g.ellipse(x + r() * 340, y + 10 + r() * 150, 30 + r() * 40, 5 + r() * 9, -0.25, 0, 7); g.fill(); } }
    g.fillStyle = '#eceff0'; g.fillRect(358, y + 8, 308, 154);
    const put = (x: number, lines: string[], c: string, sz: number, w: number) => { g.save(); g.beginPath(); g.rect(x - 6, y + 8, w, 154); g.clip(); g.fillStyle = c; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; lines.forEach((t, i) => { g.font = `${i ? 500 : 700} ${i ? sz : sz + 3}px ${HAND}`; g.fillText(t, x + (i % 3), y + 34 + i * (sz + 6)); }); g.restore(); };
    put(24, left, 'rgba(240,241,232,0.86)', 18, 326); put(372, mid, '#27408b', 17, 294); put(690, right, 'rgba(240,241,232,0.86)', 18, 326);
    reg(`board${v}`, 0, y, 1024, 170);
  };
  board(0, ['Unit 3 — Deadlock', '1. mutual exclusion', '2. hold and wait', '3. no pre-emption', '4. circular wait'], ['P1 → R1 → P2 → R2 → P1', 'break any ONE of the four', 'and the cycle is gone', '(this is on Monday)'], ['Ostrich algorithm:', 'pretend there is', 'no problem.', '— used by most systems']);
  board(1, ['Graphs — BFS', 'queue ← start', 'while queue not empty:', '  u ← pop;  visit u', '  push unseen nbrs'], ['Spread from one node:', 'day 1: 1   day 2: 4', 'day 3: 16  day 4: 64', 'who is NOT reachable?'], ['H.W. 6.2, 6.4, 6.7', 'Quiz: Monday 8:45', '', 'pls clean the board']);
  board(2, ['Signals — sampling', 'fs ≥ 2 fmax', 'else: aliasing', 'x(nT) = x(t)|t=nT'], ['STAIRS WEST = CLEAR', 'lifts are NOT safe', 'we went UP. 9 people.', 'Tue 6:10 pm'], ['Find the period:', 'x[n] = cos(0.4πn)', 'N = 5  ✓']);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { tex, uv };

  // ---- the rest of the sheet
  function notices(): void {
    // room plates: orange-red, white number and name; the grey ones are the black enamel signs of toilets and stairs
    const dark = plates.filter((t) => t[0] === '#'), up = plates.filter((t) => t[0] !== '#');
    up.forEach((t, i) => {
      const w = 96, h = 136, x = 1024 + (i % 10) * 102, y = 256 + Math.floor(i / 10) * 142, [num, ...rest] = t.split(' ');
      g.fillStyle = '#d9541f'; g.fillRect(x, y, w, h); g.fillStyle = '#cf5a3c'; g.fillRect(x, y, w, 72); g.fillStyle = '#8d3a22'; g.fillRect(x, y + 32, w, 2); g.fillRect(x, y + 72, w, 2); g.fillStyle = '#c9ccce'; g.fillRect(x, y, 2, h); g.fillRect(x + w - 2, y, 2, h);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 26px ${SANS}`; g.fillText(num, x + w / 2, y + 17); rest.forEach((q, k) => { fitFont(g, q, w - 10, 15, '700', SANS); g.fillText(q, x + w / 2, y + (rest.length > 1 ? 45 : 53) + k * 17); });
      reg(t, x, y, w, h);
    });
    dark.forEach((t, i) => {
      const w = 160, h = 80, x = 1024 + (i % 6) * 170, y = 256 + Math.ceil(up.length / 10) * 142 + Math.floor(i / 6) * 84;
      g.fillStyle = '#202226'; g.fillRect(x, y, w, h); g.strokeStyle = '#6a6d72'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, t.slice(1), w - 18, 28, '700', SANS); g.fillText(t.slice(1), x + w / 2, y + 41); reg(t, x, y, w, h);
    });
    // red directory boards beside the lifts and the orange wall, one per floor
    const KNF = ['ನೆಲ ಮಹಡಿ', 'ಮೊದಲ ಮಹಡಿ', 'ಎರಡನೇ ಮಹಡಿ'];
    [['GROUND FLOOR', 'G01  Research lab', 'G04  Class room', 'G05  CSE office', 'G06  Class room', 'G08  Exam hall', 'G09  Seminar hall', 'G10  Class rooms', 'G11  Lab', 'G13  Class room', 'Toilets', 'Lift to 13'],
      ['FIRST FLOOR', '103  Staff room', '104  Class room', '105  Faculty', '108  Computer lab', '109  Electronics lab', '110  Class rooms', '111  Class room', '112  Class room', '114  Class room', 'Toilets', 'Stairs only'],
      ['SECOND FLOOR', '203  Staff room', '204  Class room', '205  Faculty', '208  Bio lab', '209  Seminar hall', '210  Class rooms', '211  Lab', '212  Class room', '214  Class room', 'Toilets', 'Stairs only']].forEach((l, i) => {
      if (!i) {
        const x = 1024, y = 1060, w = 250, h = 400;
        g.fillStyle = '#b3202c'; g.fillRect(x, y, w, h); g.strokeStyle = '#e7cfcc'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
        g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
        l.forEach((t, k) => { g.font = `${k ? 500 : 800} ${k ? 20 : 25}px ${SANS}`; g.fillText(t, x + 18, y + 34 + k * 31); if (k) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 14, y + 17 + k * 31, w - 28, 1); g.fillStyle = '#ffffff'; } });
        reg('dirP', x, y, w, h);
      }
      const [x, y] = [[1024, 2], [1530, 2], [1280, 1060]][i], w = 500, h = 250;
      g.fillStyle = '#b81f2b'; g.fillRect(x, y, w, h); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      fitFont(g, KNF[i], 190, 27, '700', KN); g.fillText(KNF[i], x + 20, y + 40); fitFont(g, l[0], 190, 27, '800', SANS); g.fillText(l[0], x + 20, y + 78);
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(x + 20, y + 102, 120, 3); g.fillStyle = '#ffffff'; g.font = `600 17px ${SANS}`; g.fillText(['You are here:', 'You are here:', 'You are here:'][i], x + 20, y + 130); g.fillText('BE block, east side', x + 20, y + 152);
      l.slice(1).forEach((t, k) => { const [a, ...b] = t.split('  '), yy = y + 22 + k * 20.6; g.font = `700 16px ${SANS}`; g.fillText(b.length ? a : '', x + 262, yy); g.font = `500 16px ${SANS}`; g.fillText(b.length ? b.join(' ') : a, x + 312, yy); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 262, yy + 10, w - 282, 1); g.fillStyle = '#ffffff'; });
      reg(`dir${i}`, x, y, w, h);
    });
    // the placement cell's roll-up banner: a photograph over yellow (2026 walk 4:08)
    { const x = 0, y = 0, w = 200, h = 472, k0 = 1; g.save(); g.translate(1400, 1574); g.scale(k0, k0); g.fillStyle = '#f2cf1d'; g.fillRect(x, y, w, h); g.fillStyle = '#5a1f2a'; g.fillRect(x, y, w, 190); seed = 77;
      for (let k = 0; k < 9; k++) { const px = x + 16 + (k % 5) * 40 + r() * 8, py = y + 74 + (k > 4 ? 44 : 0) + r() * 10; g.fillStyle = ['#3c4f78', '#a33b35', '#d8d4c9', '#4f7358', '#28303a'][Math.floor(r() * 5)]; g.beginPath(); g.ellipse(px, py + 42, 21, 30, 0, 0, 7); g.fill(); g.fillStyle = ['#b98560', '#8d5e41', '#a8734e'][k % 3]; g.beginPath(); g.arc(px, py, 12, 0, 7); g.fill(); g.fillStyle = '#1c1613'; g.beginPath(); g.arc(px, py - 4, 12, Math.PI, 0); g.fill(); }
      g.fillStyle = '#ffffff'; g.fillRect(x, y + 190, w, 46); g.fillStyle = '#1d1d1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 15px ${SANS}`; g.fillText('CAREER GUIDANCE', x + w / 2, y + 206); g.font = `500 12px ${SANS}`; g.fillText('register at this desk', x + w / 2, y + 224);
      g.font = `800 25px ${SANS}`; [['APTITUDE', 'CODING'], ['RESUME', 'HIGHER'], ['GROUP', 'STUDIES'], ['TALK', 'ABROAD']].forEach(([a, c], k) => { fitFont(g, a, 88, 21, '800', SANS); g.fillText(a, x + 51, y + 272 + k * 44); fitFont(g, c, 88, 21, '800', SANS); g.fillText(c, x + 149, y + 272 + k * 44); });
      g.fillStyle = '#b81f2b'; g.fillRect(x, y + h - 28, w, 28); g.restore(); reg('rollup', 1400, 1574, w * k0, h * k0); }
    // televisions in the hall run the annual day's pictures and a garden in a loop (2026 walk 4:28); nobody has switched them off
    { const w = 252, h = 142, y = 1316; let x = 1280; seed = 41; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      const sky = g.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#f4f7fb'); sky.addColorStop(0.4, '#b9cfe6'); sky.addColorStop(1, '#4a5f86'); g.fillStyle = sky; g.fillRect(x, y, w, h); g.fillStyle = '#e9e2d4'; g.fillRect(x, y + 22, w, 20); g.fillStyle = '#7a2230'; for (let k = 0; k < 9; k++) g.fillRect(x + 8 + k * 28, y + 24, 15, 13);
      for (let q = 0; q < 9; q++) for (let k = 0; k < 30; k++) { const z = 0.5 + q * 0.16, px = x + ((k * 9.3 + q * 5 + r() * 4) % w), py = y + 46 + q * 11 + r() * 3; g.fillStyle = ['#23304f', '#f1f1ee', '#3b6fb0', '#2f8a6a', '#c9d6e6', '#a8434a'][Math.floor(r() * 6)]; g.beginPath(); g.ellipse(px, py + 6 * z, 4.6 * z, 6 * z, 0, 0, 7); g.fill(); g.fillStyle = ['#2a1d17', '#8a5c42', '#3a2a22'][Math.floor(r() * 3)]; g.beginPath(); g.arc(px, py, 2.6 * z, 0, 7); g.fill(); }
      g.restore(); reg('tvA', x, y, w, h); x = 1538; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#5fae2e'; g.fillRect(x, y, w, h);
      for (let k = 0; k < 420; k++) { g.fillStyle = ['#2f7d1e', '#8fd23f', '#c8ee63', '#1f5a18', '#57a52c', '#f2f7a4'][Math.floor(r() * 6)]; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 4 + r() * 13, 2 + r() * 6, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.restore(); reg('tvB', x, y, w, h); }
    // posters of student clubs
    ([['ROBOTICS', 'line follower race', '#14213d', '#fca311'], ['DANCE', 'auditions, Sat 4 pm', '#7b1e4b', '#ffd6e8'], ['QUIZ NIGHT', 'teams of three', '#f4f1e8', '#a3232f'], ['PHOTO WALK', 'bring any camera', '#1f4d3a', '#f2e9c9'], ['24 H CODE', 'pizza at 2 am', '#101418', '#6ee7a0'], ['OPEN MIC', 'songs, verse, nerves', '#d9532c', '#fff3dc'], ['CHESS', 'blitz, Block B', '#e9e4d6', '#1c1c1e'], ['DRAMA', 'we need a villain', '#2b1b3d', '#f6c453']] as const).forEach(([t, u, bg, fg], k) => {
      const x = 4 + k * 96, y = 257, w = 90, h = 126; seed = 900 + k * 37; g.fillStyle = bg; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = fg; g.globalAlpha = 0.85;
      if (k % 4 === 0) { for (let q = 0; q < 5; q++) g.fillRect(x + 12 + q * 14, y + 92 - q * 9 - r() * 10, 9, 20 + q * 9); } else if (k % 4 === 1) { for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(x + 45 + (r() - 0.5) * 40, y + 78 + (r() - 0.5) * 24, 8 + r() * 14, 0, 7); g.fill(); } } else if (k % 4 === 2) { g.font = `800 74px ${SANS}`; g.textAlign = 'center'; g.fillText(k === 2 ? '?' : '♞', x + 45, y + 80); } else { g.lineWidth = 5; g.strokeStyle = fg; g.strokeRect(x + 20, y + 62, 50, 34); g.beginPath(); g.arc(x + 45, y + 79, 11, 0, 7); g.stroke(); }
      g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, t, w - 10, 20, '800', SANS); g.fillText(t, x + w / 2, y + 20); fitFont(g, u, w - 10, 11, '500', SANS); g.fillText(u, x + w / 2, y + 38); g.restore(); reg(`club${k}`, x, y, w, h); });
    // exam notice, lift notice, fire-plan; a red dot-matrix display
    { const x = 1810, y = 1060; g.fillStyle = '#f6f4ec'; g.fillRect(x, y, 180, 254); g.fillStyle = '#8a1d28'; g.font = `800 24px ${SANS}`; g.textAlign = 'center'; g.fillText('ISA-2', x + 90, y + 30); g.fillStyle = '#222'; g.font = `700 17px ${SANS}`; g.fillText('SEATING PLAN', x + 90, y + 58); g.fillText('HALL G08', x + 90, y + 80); g.strokeStyle = '#555'; g.lineWidth = 1; for (let k = 0; k < 10; k++) { g.strokeRect(x + 16, y + 98 + k * 14, 148, 14); } for (const q of [60, 104]) g.strokeRect(x + q, y + 98, 0.5, 140); seed = 3; g.fillStyle = '#444'; for (let k = 0; k < 10; k++) for (const q of [22, 66, 110]) g.fillRect(x + q, y + 103 + k * 14, 18 + r() * 14, 3); reg('seating', x, y, 180, 254); }
    { const x = 1810, y = 1320; g.fillStyle = '#f8f6ef'; g.fillRect(x, y, 180, 130); g.fillStyle = '#1c1c1e'; g.font = `800 22px ${SANS}`; g.textAlign = 'center'; g.fillText('LIFT STOPS AT', x + 90, y + 32); g.fillStyle = '#b3202c'; g.font = `800 30px ${SANS}`; g.fillText('G and 13', x + 90, y + 68); g.fillStyle = '#1c1c1e'; g.fillText('ONLY', x + 90, y + 102); reg('liftnote', x, y, 180, 130); }
    for (const [k, t, c] of [['dotOn', 'G', '#ff3b26'], ['dotOff', '--', '#3c1512']] as const) { const x = 1024 + (k === 'dotOn' ? 0 : 110), y = 1470; g.fillStyle = '#0b0909'; g.fillRect(x, y, 100, 50); g.fillStyle = c; g.font = `800 38px "Courier New", monospace`; g.textAlign = 'center'; g.fillText(t, x + 50, y + 27); g.fillStyle = '#0b0909'; for (let q = 0; q < 100; q += 4) g.fillRect(x + q, y, 1, 50); for (let q = 0; q < 50; q += 4) g.fillRect(x, y + q, 100, 1); reg(k, x, y, 100, 50); }
    g.fillStyle = '#e9eef0'; g.fillRect(1700, 1470, 70, 100); g.fillStyle = '#c33'; g.fillRect(1704, 1474, 62, 12); g.fillStyle = '#5c6a70'; for (let k = 0; k < 8; k++) g.fillRect(1708, 1492 + k * 9, 30 + (k * 17) % 24, 3); reg('paper', 1700, 1470, 70, 100);
  }
  /** The frieze on the lobby gallery's edge (2021 tour 3:34): white with a black edge; map, marchers in one loose line, a wheel nearly as high as the band on a waving tricolour, the name. Two halves on the sheet. */
  function frieze(): void {
    const FW = 2688, FH = 250, HW = FW / 2;
    for (const k of [0, 1]) {
      const y = 1540 + k * 254; g.save(); g.beginPath(); g.rect(0, y, HW, FH); g.clip(); g.translate(-k * HW, y); march(FW, FH); g.restore(); reg(`frieze${k}`, 0, y, HW, FH);
    }
  }
  function march(FW: number, FH: number): void {
    const paper = '#f8f7f3', ink = '#2c2d31';
    g.fillStyle = paper; g.fillRect(0, 0, FW, FH); g.fillStyle = '#151619'; g.fillRect(0, 0, FW, 10); g.fillRect(0, FH - 10, FW, 10);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // footprints going up from the left
    g.fillStyle = '#1a1a1c'; for (let k = 0; k < 5; k++) { g.save(); g.translate(48 + k * 36, FH - 46 - k * 30 - (k % 2) * 10); g.rotate(0.9); g.beginPath(); g.ellipse(0, 5, 8, 13, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, -15, 10, 8, 0, 0, 7); g.fill(); for (let t = 0; t < 5; t++) { g.beginPath(); g.arc(-9 + t * 4.5, -26 - (t === 1 ? 2 : 0), 2.6, 0, 7); g.fill(); } g.restore(); }
    // the route of the march: a coast line, dots with names along it
    { seed = 11; g.strokeStyle = '#55565a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(300, 22); for (let k = 1; k < 16; k++) g.lineTo(300 + k * 3 + (r() - 0.5) * 22, 22 + k * 13.4); g.stroke();
      for (let k = 0; k < 15; k++) { const y = 26 + k * 13.6, x = 346 + k * 2.6; g.beginPath(); g.fillStyle = '#1c1c1e'; g.arc(x, y, 2.8, 0, 7); g.fill(); g.fillStyle = '#8b8c90'; g.fillRect(x + 9, y - 1.4, 24 + r() * 26, 2.8); } }
    // marchers, each one closed outline with a few loose folds. Lengths in units of a tenth of the body's height; x looks where the figure walks (left)
    type Q = [number, number];
    interface Pose { lean: number; arms: [Q, Q][]; legs: [Q, Q][]; dress: 'dhoti' | 'sari' | 'coat'; cap?: boolean; stick?: Q; h?: number }
    const figure = (x: number, o: Pose): void => {
      const u = (FH - 46) / 10 * (o.h ?? 1), base = FH - 20, j = () => (r() - 0.5) * 0.14, at = (a: number, b: number): Q => [x - a * u, base - b * u];
      const hip: Q = [0, 4.9], neck: Q = [o.lean, 8.1 - Math.abs(o.lean) * 0.28], head: Q = [neck[0] + 0.25 + o.lean * 0.22, neck[1] + 1.0 - Math.abs(o.lean) * 0.12];
      const parts: { p: Q[]; w: number; fill?: boolean }[] = [];
      for (const [k, f] of o.legs) { parts.push({ p: [hip, k, f], w: 0.62 }); parts.push({ p: [f, [f[0] + 0.72, f[1] - 0.06]], w: 0.34 }); }
      for (const [e, h] of o.arms) { parts.push({ p: [[neck[0], neck[1] - 0.45], e, h], w: 0.48 }); parts.push({ p: [h, [h[0] + 0.06, h[1] + 0.12]], w: 0.62 }); }
      const back = -0.85 + j(), front = 0.8 + j(), hem = o.dress === 'sari' ? 0.55 : o.dress === 'coat' ? 3.3 : 2.5, kn = o.legs.map(([k]) => k[0]), lo = Math.min(...kn, back) - 0.3, hi = Math.max(...kn, front) + 0.3;
      const body: Q[] = [[neck[0] - 0.55, neck[1]], [neck[0] * 0.5 - 1.0, 6.6], [back - 0.1, 4.9], [lo - 0.15, hem + 1.1], [lo + 0.1 + j(), hem], [(lo + hi) / 2 - 0.2, hem + 0.35 + j()], [hi - 0.1 + j(), hem - 0.1], [hi + 0.1, hem + 1.3], [front, 4.9], [neck[0] * 0.5 + 0.9, 6.5], [neck[0] + 0.5, neck[1]]];
      parts.push({ p: body, w: 0.2, fill: true }, { p: [neck, head], w: 0.45 });
      const curve = (p: Q[], closed = false) => { const q = p.map(([a, b]) => at(a, b)); g.beginPath(); if (closed) { const n = q.length, m = (a: Q, b: Q): Q => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.moveTo(...m(q[n - 1], q[0])); for (let k = 0; k < n; k++) g.quadraticCurveTo(...q[k], ...m(q[k], q[(k + 1) % n])); g.closePath(); } else if (q.length === 2) { g.moveTo(...q[0]); g.lineTo(...q[1]); } else { g.moveTo(...q[0]); g.lineTo((q[0][0] + q[1][0] * 3) / 4, (q[0][1] + q[1][1] * 3) / 4); g.quadraticCurveTo(...q[1], (q[2][0] + q[1][0] * 3) / 4, (q[2][1] + q[1][1] * 3) / 4); g.lineTo(...q[2]); } };
      if (o.stick) { g.strokeStyle = ink; g.lineWidth = 3.2; g.beginPath(); g.moveTo(...at(o.stick[0] - 0.25, o.stick[1] + 0.9)); g.lineTo(...at(o.stick[0] + 0.5, 0)); g.stroke(); }
      for (const pass of [0, 1]) { // all in ink a little wider, then all in paper: what is left is the outline
        g.strokeStyle = g.fillStyle = pass ? paper : ink;
        for (const q of parts) { curve(q.p, q.fill); if (q.fill) g.fill(); g.lineWidth = q.w * u + (pass ? 0 : 4.6); g.stroke(); }
        g.beginPath(); const c = at(...head); g.ellipse(c[0], c[1], 0.52 * u + (pass ? 0 : 2.3), 0.68 * u + (pass ? 0 : 2.3), o.lean * -0.25, 0, 7); g.fill();
      }
      g.strokeStyle = ink; g.lineWidth = 2;
      const fold = (a: Q, b: Q, c: Q) => { const p = at(...a), q = at(...b), t = at(...c); g.beginPath(); g.moveTo(...p); g.quadraticCurveTo(...q, ...t); g.stroke(); };
      if (o.dress !== 'coat') fold([neck[0] + 0.5, neck[1] - 0.1], [0.1, 6.6], [back + 0.1, 5.2]); // cloth over the shoulder
      fold([front - 0.1, 5.0], [0, 4.5 + j()], [back + 0.1, 4.95]);
      for (let k = 0; k < 4; k++) { const a = lo + 0.3 + ((hi - lo - 0.6) * (k + 0.5)) / 4; fold([a * 0.55 + j(), 4.5], [a + 0.25 + j() * 2, 3.6], [a + j(), hem + 0.5 + r() * 0.5]); }
      const c = at(...head);
      if (o.dress === 'sari') { g.beginPath(); g.moveTo(...at(head[0] + 0.15, head[1] + 0.85)); g.quadraticCurveTo(...at(head[0] - 1.0, head[1] + 0.4), ...at(neck[0] - 0.95, neck[1] - 1.2)); g.stroke(); }
      else if (o.cap) { g.beginPath(); g.ellipse(c[0] - 0.03 * u, c[1] - 0.48 * u, 0.62 * u, 0.24 * u, -0.12, 0, 7); g.fillStyle = paper; g.fill(); g.stroke(); }
      else { g.beginPath(); g.arc(c[0] + 0.05 * u, c[1] - 0.05 * u, 0.6 * u, 3.6, 5.6); g.stroke(); }
      if (o.dress !== 'sari' && r() < 0.6) { g.beginPath(); g.moveTo(c[0] - 0.42 * u, c[1] + 0.1 * u); g.lineTo(c[0] - 0.58 * u, c[1] + 0.2 * u); g.stroke(); }
    };
    seed = 23;
    const walk: [Q, Q][] = [[[0.9, 2.7], [1.35, 0.25]], [[-0.3, 2.6], [-1.5, 0.45]]], stride: [Q, Q][] = [[[1.35, 2.9], [2.0, 0.3]], [[-0.7, 2.5], [-2.3, 0.6]]], stand: [Q, Q][] = [[[0.35, 2.6], [0.4, 0.2]], [[-0.3, 2.6], [-0.5, 0.25]]], run: [Q, Q][] = [[[1.7, 3.5], [1.5, 1.1]], [[-0.9, 2.6], [-2.6, 1.5]]];
    const swing: [Q, Q] = [[-0.9, 6.2], [-0.6, 4.7]], fwd: [Q, Q] = [[1.0, 6.2], [1.9, 5.4]], fist: [Q, Q] = [[0.9, 8.9], [0.7, 10.3]], fistBack: [Q, Q] = [[-0.9, 8.7], [-1.0, 10.2]];
    ([[486, { lean: 0.9, arms: [[[1.3, 6.3], [2.0, 6.1]], swing], legs: stride, dress: 'dhoti', stick: [2.0, 6.1], h: 0.97 }],
      [606, { lean: 0.15, arms: [fwd], legs: stand, dress: 'sari', h: 0.9 }], [694, { lean: 0.2, arms: [swing], legs: walk, dress: 'coat', cap: true, h: 0.95 }], [762, { lean: 0.15, arms: [fwd, swing], legs: stride, dress: 'coat', cap: true }],
      [896, { lean: 0.35, arms: [fwd, [[-1.2, 6.5], [-1.9, 5.6]]], legs: stride, dress: 'dhoti', h: 0.94 }], [1008, { lean: 0.5, arms: [fistBack, fwd], legs: run, dress: 'dhoti', h: 0.84 }],
      [1122, { lean: 2.0, arms: [[[2.4, 5.2], [2.9, 4.4]]], legs: walk, dress: 'dhoti', stick: [2.9, 4.4], h: 0.9 }], [1214, { lean: 0.3, arms: [fist, [[-1.2, 6.2], [-1.6, 5.0]]], legs: stride, dress: 'dhoti', cap: true, h: 0.86 }],
      [1326, { lean: 1.1, arms: [[[1.5, 6.2], [2.3, 6.4]], swing], legs: stride, dress: 'dhoti', stick: [2.3, 6.4], h: 0.93 }], [1440, { lean: 0.2, arms: [fwd, [[-1.0, 6.3], [-1.7, 6.9]]], legs: walk, dress: 'sari', h: 0.92 }],
      [1524, { lean: 0.6, arms: [fist, [[-1.1, 6.0], [-1.9, 5.5]]], legs: run, dress: 'dhoti', h: 0.82 }], [1618, { lean: 0.25, arms: [swing, fwd], legs: walk, dress: 'coat', cap: true, h: 0.93 }]] as [number, Pose][]).forEach(([x, o]) => figure(x, o));
    // the ribbon in three colours waves in from the top left, passes behind the wheel and leaves at the bottom right
    const cx = 1846, cy = FH / 2, R = 92;
    g.save(); g.beginPath(); g.rect(0, 10, FW, FH - 20); g.clip();
    const band = (c: string, k: number) => { g.strokeStyle = c; g.lineWidth = 27; g.beginPath(); g.moveTo(cx - 262, -22 + k * 15); g.bezierCurveTo(cx - 168, 4 + k * 26, cx - 150, 24 + k * 20, cx - 92, 74 + k * 22); g.stroke(); g.beginPath(); g.moveTo(cx + 6, cy + 62 + k * 20); g.bezierCurveTo(cx + 84, cy + 26 + k * 24, cx + 156, cy + 22 + k * 22, cx + 232, FH - 24 + k * 26); g.stroke(); };
    band('#e9762b', -1); band('#f1f0ea', 0); band('#3f9a49', 1); g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 262, 8); g.bezierCurveTo(cx - 168, 46, cx - 150, 58, cx - 92, 110); g.stroke(); g.beginPath(); g.moveTo(cx + 40, cy + 100); g.bezierCurveTo(cx + 88, cy + 52, cx + 156, cy + 46, cx + 232, FH); g.stroke(); g.restore();
    g.fillStyle = paper; g.beginPath(); g.arc(cx, cy, R + 7, 0, 7); g.fill(); g.strokeStyle = '#4a4f66'; g.lineWidth = 12; g.beginPath(); g.arc(cx, cy, R - 4, 0, 7); g.stroke(); g.strokeStyle = '#9aa0b4'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R + 2, 0, 7); g.stroke();
    g.fillStyle = '#4a4f66'; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.moveTo(14, -1); g.lineTo(46, -4); g.lineTo(R - 9, -0.8); g.lineTo(R - 9, 0.8); g.lineTo(46, 4); g.lineTo(14, 1); g.fill(); g.restore(); } g.beginPath(); g.arc(cx, cy, 15, 0, 7); g.fill(); g.fillStyle = '#c9ccd6'; g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill();
    // 150 (a spinning wheel stands in its nought), the name over two lines, five lines of small print
    g.fillStyle = '#1b1c20'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `500 68px ${SANS}`; g.fillText('15', 2100, 74); g.strokeStyle = '#1b1c20'; g.lineWidth = 5; g.beginPath(); g.arc(2202, 72, 25, 0, 7); g.stroke(); g.lineWidth = 2; for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 8; g.beginPath(); g.moveTo(2202 - Math.cos(a) * 24, 72 - Math.sin(a) * 24); g.lineTo(2202 + Math.cos(a) * 24, 72 + Math.sin(a) * 24); g.stroke(); }
    g.font = `600 11px ${SANS}`; g.fillText('YEARS OF CELEBRATING', 2100, 116); g.font = `800 82px ${SANS}`; g.fillText('MAHATMA', 2240, 78); g.fillText('GANDHI', 2100, 172);
    seed = 5; g.fillStyle = '#4c4d52'; for (let k = 0; k < 6; k++) g.fillRect(2478, 138 + k * 13.5, 180 - r() * 34 - (k === 5 ? 80 : 0), 4.4);
  }
}
