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
    const cols = [7, 5, 6, 4][v], rows = [3, 2, 3, 2][v], cw = 492 / cols, ch = 236 / rows;
    for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
      if (r() < [0.12, 0.08, 0.2, 0.25][v]) continue;
      const w = cw * (0.78 + r() * 0.1), h = ch * (0.78 + r() * 0.1), x = x0 + 10 + c * cw + (cw - w) / 2, y = y0 + 10 + q * ch + (ch - h) / 2;
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((r() - 0.5) * 0.05); g.translate(-w / 2, -h / 2);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(2, 3, w, h);
      if (v === 0) { // poster studies in black, white and red
        const inv = r() < 0.5; g.fillStyle = inv ? '#17171a' : '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = inv ? '#f4f2ec' : '#17171a';
        const t = Math.floor(r() * 4);
        if (t === 0) { g.beginPath(); g.arc(w / 2, h * 0.42, w * 0.3, 0, 7); g.fill(); g.fillStyle = '#b3272d'; g.fillRect(w * 0.2, h * 0.75, w * 0.6, h * 0.1); }
        else if (t === 1) for (let k = 0; k < 6; k++) g.fillRect(w * 0.12, h * (0.1 + k * 0.14), w * (0.3 + r() * 0.5), h * 0.07);
        else if (t === 2) { g.beginPath(); g.moveTo(w * 0.1, h * 0.9); g.lineTo(w * 0.5, h * 0.12); g.lineTo(w * 0.9, h * 0.9); g.fill(); }
        else { g.beginPath(); g.arc(w * 0.5, h, w * 0.45, Math.PI, 0); g.fill(); g.beginPath(); g.arc(w * 0.5, h * 0.4, w * 0.16, 0, 7); g.fill(); }
      } else if (v === 1) { // drawing sheets: elevations and sketch perspectives
        g.fillStyle = '#efeadd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#55524c'; g.lineWidth = 1;
        const n = 3 + Math.floor(r() * 4); let bx0 = w * 0.1; for (let k = 0; k < n; k++) { const bw = (w * 0.8) / n, bh = h * (0.2 + r() * 0.45); g.strokeRect(bx0, h * 0.78 - bh, bw, bh); for (let m = 1; m < 4; m++) { g.beginPath(); g.moveTo(bx0, h * 0.78 - (bh * m) / 4); g.lineTo(bx0 + bw, h * 0.78 - (bh * m) / 4); g.stroke(); } bx0 += bw; }
        g.beginPath(); g.moveTo(w * 0.05, h * 0.78); g.lineTo(w * 0.95, h * 0.78); g.stroke(); g.fillStyle = ['#8fae7e', '#c98f5a', '#7f9db3'][Math.floor(r() * 3)]; g.globalAlpha = 0.6; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(w * (0.1 + r() * 0.8), h * 0.74, h * 0.07, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#77736a'; g.fillRect(w * 0.7, h * 0.88, w * 0.22, 2);
      } else if (v === 2) { // colour photographs and collages
        const p2 = [['#d9a13b', '#7c3f22'], ['#3f6f8f', '#c9d8e0'], ['#c44536', '#f0d9b5'], ['#4d7c57', '#e6e2c8'], ['#5b4a7a', '#d9b8d4']][Math.floor(r() * 5)];
        g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, w, h); g.fillStyle = p2[0]; g.fillRect(3, 3, w - 6, h * 0.62); g.fillStyle = p2[1]; g.beginPath(); g.arc(w * (0.3 + r() * 0.4), h * 0.4, h * 0.17, 0, 7); g.fill(); g.fillRect(3, h * 0.5, w - 6, h * 0.14); g.fillStyle = '#8b8b88'; for (let k = 0; k < 3; k++) g.fillRect(5, h * (0.72 + k * 0.09), w * (0.45 + r() * 0.4), 1.5);
      } else { // notices by the entrance
        g.fillStyle = ['#f7f5ee', '#f3e2a6', '#dfeaf2'][Math.floor(r() * 3)]; g.fillRect(0, 0, w, h); g.fillStyle = '#8a1d28'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 13px ${SANS}`; g.fillText(['TIMETABLE', 'HACKATHON', 'LOST & FOUND', 'ISA SEATING', 'BLOOD CAMP', 'BUS ROUTES', 'WORKSHOP', 'NOTICE'][(c * 2 + q) % 8], w / 2, h * 0.14);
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
    const PW = 160, PH = 80;
    plates.forEach((t, i) => {
      const x = 1024 + (i % 6) * 170, y = 256 + Math.floor(i / 6) * (PH + 4), dark = t[0] === '#';
      g.fillStyle = dark ? '#202226' : '#e0532c'; g.fillRect(x, y, PW, PH); g.strokeStyle = dark ? '#6a6d72' : '#f0a184'; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, PW - 6, PH - 6);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const [num, ...rest] = (dark ? t.slice(1) : t).split(' ');
      if (rest.length && !dark) { g.font = `800 34px ${SANS}`; g.fillText(num, x + PW / 2, y + 28); fitFont(g, rest.join(' '), PW - 16, 17, '600', SANS); g.fillText(rest.join(' '), x + PW / 2, y + 60); }
      else { fitFont(g, [num, ...rest].join(' '), PW - 18, 28, '700', SANS); g.fillText([num, ...rest].join(' '), x + PW / 2, y + 41); }
      reg(t, x, y, PW, PH);
    });
    // red directory boards beside the lifts and the orange wall, one per floor
    [['GROUND FLOOR', 'G01  Staff room', 'G04  Class room', 'G05  CSE office', 'G06  Class room', 'G08  Exam hall', 'G09  Seminar hall', 'G10  Class rooms', 'G11  Lab', 'G13  Class room', 'Toilets', 'Lift to 13'],
      ['FIRST FLOOR', '103  Staff room', '104  Class room', '105  Faculty', '108  Computer lab', '109  Electronics lab', '110  Class rooms', '111  Class room', '112  Class room', '114  Class room', 'Toilets', 'Stairs only'],
      ['SECOND FLOOR', '203  Staff room', '204  Class room', '205  Faculty', '208  Bio lab', '209  Seminar hall', '210  Class rooms', '211  Lab', '212  Class room', '214  Class room', 'Toilets', 'Stairs only']].forEach((l, i) => {
      const x = 1024 + i * 260, y = 1060, w = 250, h = 400;
      g.fillStyle = '#b3202c'; g.fillRect(x, y, w, h); g.strokeStyle = '#e7cfcc'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      l.forEach((t, k) => { g.font = `${k ? 500 : 800} ${k ? 20 : 25}px ${SANS}`; g.fillText(t, x + 18, y + 34 + k * 31); if (k) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 14, y + 17 + k * 31, w - 28, 1); g.fillStyle = '#ffffff'; } });
      reg(`dir${i}`, x, y, w, h);
    });
    // the placement cell's roll-up banner: a photograph over yellow (2026 walk 4:08)
    { const x = 0, y = 0, w = 200, h = 472, k0 = 0.52; g.save(); g.translate(1900, 1799); g.scale(k0, k0); g.fillStyle = '#f2cf1d'; g.fillRect(x, y, w, h); g.fillStyle = '#5a1f2a'; g.fillRect(x, y, w, 190); seed = 77;
      for (let k = 0; k < 9; k++) { const px = x + 16 + (k % 5) * 40 + r() * 8, py = y + 74 + (k > 4 ? 44 : 0) + r() * 10; g.fillStyle = ['#3c4f78', '#a33b35', '#d8d4c9', '#4f7358', '#28303a'][Math.floor(r() * 5)]; g.beginPath(); g.ellipse(px, py + 42, 21, 30, 0, 0, 7); g.fill(); g.fillStyle = ['#b98560', '#8d5e41', '#a8734e'][k % 3]; g.beginPath(); g.arc(px, py, 12, 0, 7); g.fill(); g.fillStyle = '#1c1613'; g.beginPath(); g.arc(px, py - 4, 12, Math.PI, 0); g.fill(); }
      g.fillStyle = '#ffffff'; g.fillRect(x, y + 190, w, 46); g.fillStyle = '#1d1d1f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 15px ${SANS}`; g.fillText('CAREER GUIDANCE', x + w / 2, y + 206); g.font = `500 12px ${SANS}`; g.fillText('register at this desk', x + w / 2, y + 224);
      g.font = `800 25px ${SANS}`; [['APTITUDE', 'CODING'], ['RESUME', 'HIGHER'], ['GROUP', 'STUDIES'], ['TALK', 'ABROAD']].forEach(([a, c], k) => { fitFont(g, a, 88, 21, '800', SANS); g.fillText(a, x + 51, y + 272 + k * 44); fitFont(g, c, 88, 21, '800', SANS); g.fillText(c, x + 149, y + 272 + k * 44); });
      g.fillStyle = '#b81f2b'; g.fillRect(x, y + h - 28, w, 28); g.restore(); reg('rollup', 1900, 1799, w * k0, h * k0); }
    // exam notice, lift notice, fire-plan; a red dot-matrix display
    { const x = 1810, y = 1060; g.fillStyle = '#f6f4ec'; g.fillRect(x, y, 180, 254); g.fillStyle = '#8a1d28'; g.font = `800 24px ${SANS}`; g.textAlign = 'center'; g.fillText('ISA-2', x + 90, y + 30); g.fillStyle = '#222'; g.font = `700 17px ${SANS}`; g.fillText('SEATING PLAN', x + 90, y + 58); g.fillText('HALL G08', x + 90, y + 80); g.strokeStyle = '#555'; g.lineWidth = 1; for (let k = 0; k < 10; k++) { g.strokeRect(x + 16, y + 98 + k * 14, 148, 14); } for (const q of [60, 104]) g.strokeRect(x + q, y + 98, 0.5, 140); seed = 3; g.fillStyle = '#444'; for (let k = 0; k < 10; k++) for (const q of [22, 66, 110]) g.fillRect(x + q, y + 103 + k * 14, 18 + r() * 14, 3); reg('seating', x, y, 180, 254); }
    { const x = 1810, y = 1320; g.fillStyle = '#f8f6ef'; g.fillRect(x, y, 180, 130); g.fillStyle = '#1c1c1e'; g.font = `800 22px ${SANS}`; g.textAlign = 'center'; g.fillText('LIFT STOPS AT', x + 90, y + 32); g.fillStyle = '#b3202c'; g.font = `800 30px ${SANS}`; g.fillText('G and 13', x + 90, y + 68); g.fillStyle = '#1c1c1e'; g.fillText('ONLY', x + 90, y + 102); reg('liftnote', x, y, 180, 130); }
    for (const [k, t, c] of [['dotOn', 'G', '#ff3b26'], ['dotOff', '--', '#3c1512']] as const) { const x = 1024 + (k === 'dotOn' ? 0 : 110), y = 1470; g.fillStyle = '#0b0909'; g.fillRect(x, y, 100, 50); g.fillStyle = c; g.font = `800 38px "Courier New", monospace`; g.textAlign = 'center'; g.fillText(t, x + 50, y + 27); g.fillStyle = '#0b0909'; for (let q = 0; q < 100; q += 4) g.fillRect(x + q, y, 1, 50); for (let q = 0; q < 50; q += 4) g.fillRect(x, y + q, 100, 1); reg(k, x, y, 100, 50); }
    g.fillStyle = '#e9eef0'; g.fillRect(1250, 1470, 70, 100); g.fillStyle = '#c33'; g.fillRect(1254, 1474, 62, 12); g.fillStyle = '#5c6a70'; for (let k = 0; k < 8; k++) g.fillRect(1258, 1492 + k * 9, 30 + (k * 17) % 24, 3); reg('paper', 1250, 1470, 70, 100);
  }
  /** The frieze on the lobby gallery's edge (2021 tour 3:34): white with a black edge; map, walkers in thin line, wheel with the tricolour, the name. */
  function frieze(): void {
    const Y = 1620, FW = 2048, FH = 176;
    g.fillStyle = '#f8f7f3'; g.fillRect(0, Y, FW, FH); g.fillStyle = '#151619'; g.fillRect(0, Y, FW, 7); g.fillRect(0, Y + FH - 7, FW, 7);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // footprints going up from the left
    g.fillStyle = '#1a1a1c'; for (let k = 0; k < 4; k++) { const x = 40 + k * 34, y = Y + 140 - k * 22 - (k % 2) * 8; g.save(); g.translate(x, y); g.rotate(0.9); g.beginPath(); g.ellipse(0, 4, 6, 10, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, -12, 7.5, 7, 0, 0, 7); g.fill(); for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(-7 + q * 4.6, -21 - (q ? 1 : 0), 2, 0, 7); g.fill(); } g.restore(); }
    // the route of the march: a coast line with names, dots along it
    { const x = 222; seed = 11; g.strokeStyle = '#55565a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 8, Y + 16); for (let k = 1; k < 16; k++) g.lineTo(x + 8 + k * 2.2 + (r() - 0.5) * 16, Y + 16 + k * 9.2); g.stroke(); for (let k = 0; k < 15; k++) { g.beginPath(); g.arc(x + 42 + Math.sin(k) * 5 + k * 1.5, Y + 20 + k * 9.4, 2, 0, 7); g.fill(); g.fillStyle = '#77787c'; g.fillRect(x + 52 + Math.sin(k) * 5 + k * 1.5, Y + 19 + k * 9.4, 14 + r() * 24, 2); g.fillStyle = '#1a1a1c'; } g.font = `700 12px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('DANDI', x + 74, Y + 160); }
    // walkers in one thin line each: draped cloth, bare shins, staffs; the first one leads, bent a little forward
    seed = 23;
    for (let i = 0; i < 13; i++) {
      const lead = i === 0, x = 410 + i * 62 + (lead ? -16 : r() * 14), base = Y + FH - 14, q = (lead ? 1.42 : 1.22) + r() * 0.16, bow = lead ? 10 : 2 + r() * 6, st = (r() - 0.5) * 12, arm = r();
      const pt = (a: number, b: number): [number, number] => [x + a * q, base - b * q];
      const line = (...p: [number, number][]) => { g.beginPath(); p.forEach(([a, b], k) => { if (!k) g.moveTo(a, b); else { const [pa, pb] = p[k - 1]; g.quadraticCurveTo(pa + (r() - 0.5) * 5, pb, (pa + a) / 2, (pb + b) / 2); g.lineTo(a, b); } }); g.stroke(); };
      g.strokeStyle = '#2e2f33'; g.lineWidth = 1.7;
      line(pt(-4 + bow, 82), pt(-13, 68), pt(-15, 46), pt(-17, 27 + st * 0.3), pt(0, 24), pt(13, 28), pt(15, 52), pt(8 + bow, 81)); // cloth
      line(pt(-10, 66), pt(-2, 46), pt(8, 30)); line(pt(2 + bow * 0.5, 74), pt(8, 54), pt(4, 30)); line(pt(-12, 50), pt(-6, 36), pt(-10, 27)); // folds
      line(pt(-9, 27), pt(-12 - st, 13), pt(-16 - st, 2), pt(-9 - st, 1)); line(pt(-3, 26), pt(-6 - st, 12), pt(-9 - st, 1));
      line(pt(4, 26), pt(9 + st, 13), pt(8 + st, 2), pt(15 + st, 1)); line(pt(11, 28), pt(15 + st, 14), pt(13 + st, 2));
      if (arm < 0.3 && !lead) { line(pt(11, 72), pt(20, 86), pt(18, 100)); g.beginPath(); g.arc(...pt(18, 103), 3.4 * q, 0, 7); g.stroke(); } else line(pt(10, 70), pt(17, 56), pt(23, 60));
      g.fillStyle = '#f8f7f3'; g.beginPath(); g.ellipse(x + (2 + bow) * q, base - 91 * q, 6 * q, 7.6 * q, 0.15, 0, 7); g.fill(); g.stroke();
      if (!lead && r() < 0.5) { g.beginPath(); g.ellipse(x + (2 + bow) * q, base - 97 * q, 7.4 * q, 3.6 * q, -0.15, 0, 7); g.fill(); g.stroke(); } else if (lead) { g.beginPath(); g.arc(x + (4 + bow) * q, base - 90 * q, 2.2 * q, 0, 7); g.stroke(); }
      if (lead || i % 4 === 1) { g.lineWidth = 2.4; line(pt(24, 84), pt(22, 40), pt(21, 1)); }
    }
    // wheel with the tricolour ribbon behind it
    const cx = 1318, cy = Y + FH / 2, ribbon = (c: string, o0: number, up: number) => { g.strokeStyle = c; g.lineWidth = 17; g.beginPath(); g.moveTo(cx - 112, cy - 70 + o0); g.bezierCurveTo(cx - 70, cy - 78 + o0, cx - 60, cy - 10 + o0, cx - 4, cy - 6 + o0); g.bezierCurveTo(cx + 60, cy + o0, cx + 60, cy + 66 + o0 - up, cx + 118, cy + 52 + o0); g.stroke(); };
    g.save(); g.beginPath(); g.rect(0, Y + 7, FW, FH - 14); g.clip(); ribbon('#f08a2c', -18, 0); ribbon('#f4f3ee', 0, 0); ribbon('#4c9a45', 18, 0); g.restore();
    g.fillStyle = '#f8f7f3'; g.beginPath(); g.arc(cx, cy, 62, 0, 7); g.fill(); g.strokeStyle = '#3d4470'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 57, 0, 7); g.stroke(); g.lineWidth = 2.4;
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); g.lineTo(cx + Math.cos(a) * 53, cy + Math.sin(a) * 53); g.stroke(); } g.fillStyle = '#3d4470'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill();
    // 150, the name over two lines, five lines of small print
    g.fillStyle = '#1b1c20'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `500 52px ${SANS}`; g.fillText('150', 1476, Y + 52); g.font = `600 8px ${SANS}`; g.fillText('YEARS OF CELEBRATING', 1478, Y + 82);
    g.font = `800 66px ${SANS}`; g.fillText('MAHATMA', 1582, Y + 54); g.fillText('GANDHI', 1476, Y + 122);
    seed = 5; g.fillStyle = '#4c4d52'; for (let k = 0; k < 6; k++) g.fillRect(1764, Y + 98 + k * 9.5, 150 - r() * 26 - (k === 5 ? 60 : 0), 3.2);
    reg('frieze', 0, Y, FW, FH);
  }
}
