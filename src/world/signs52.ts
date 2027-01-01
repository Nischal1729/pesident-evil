import type { SignAtlas } from './kit';

type UV = [number, number, number, number];
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif', HAND = '"Marker Felt", "Comic Sans MS", "Segoe Print", cursive';

/** Signs of the hackathon room over GJB's admission hall (gjb/pesu52.ts) and of the meeting rooms beside it. All of it is ours. */
export interface Signs52 { /** the room's name, letters for a white wall / plate over its door */ name: UV; plate: UV; /** screens with code */ code: UV[]; clock: UV; teams: UV; /** sketches on white boards */ boards: UV[]; meet: UV[]; /** number of a meeting room in the frosted band of its pane; sheet of the brochure stand */ nums: UV[]; sheet: UV; coffee: UV; menu: UV; snacks: UV }

export function drawSigns52(A: SignAtlas): Signs52 {
  const text = (g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, c: string, weight = '700', face = SANS) => { g.font = `${weight} ${size}px ${face}`; g.fillStyle = c; g.fillText(t, x, y); };
  const left = (g: CanvasRenderingContext2D) => { g.textAlign = 'left'; g.textBaseline = 'middle'; }, mid = (g: CanvasRenderingContext2D) => { g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const arrow = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => { const a = Math.atan2(y1 - y0, x1 - x0); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); for (const s of [0.5, -0.5]) { g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a + s) * 12, y1 - Math.sin(a + s) * 12); } g.stroke(); };
  const name = A.add(500, 108, (g, w, h) => {
    g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, w, h); left(g); text(g, 'PESU', 10, h / 2 + 4, 104, '#22262b', '800'); text(g, '52', 340, h / 2 + 4, 104, '#d9531e', '800');
  });
  const plate = A.add(408, 72, (g, w, h) => {
    g.fillStyle = '#22262b'; g.fillRect(0, 0, w, h); left(g); text(g, 'PESU', 70, 28, 34, '#f2f2ee', '800'); text(g, '52', 170, 28, 34, '#f0703a', '800'); text(g, 'Project space  ·  Exam Centre', 70, 56, 17, '#c9cdd0', '600');
    g.lineWidth = 6; g.strokeStyle = '#f0703a'; arrow(g, 20, 52, 48, 20);
  });
  const clock = A.add(420, 190, (g, w, h) => {
    g.fillStyle = '#0c0e10'; g.fillRect(0, 0, w, h); mid(g); text(g, 'CODE FREEZE IN', w / 2, 30, 24, '#8fd3e8', '600'); text(g, '00:00:00', w / 2, 98, 86, '#ff5a36', '800', '"Courier New", monospace'); text(g, 'Demos at 9 AM. Nobody came.', w / 2, 162, 20, '#9aa2a6', '600');
  });
  const teams = A.add(560, 300, (g, w, h) => {
    g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9531e'; g.fillRect(0, 0, w, 44); left(g); text(g, '52-HOUR HACK: TEAMS', 16, 24, 24, '#ffffff', '800');
    const rows = [['1', 'Two Idlis', 'bus tracker', 'bus not found'], ['2', 'Null Pointers', 'queue camera', 'queue moved'], ['3', 'Semicolon;', 'night mode', 'power cut'], ['4', 'Backbenchers', 'nap planner', 'still asleep'], ['5', 'Merge Conflict', 'quiz bot', '2 left, 1 talks'], ['6', 'Last Bench AI', 'zombie filter', 'works. sadly']];
    rows.forEach((r, i) => { const y = 72 + i * 38; if (i % 2) { g.fillStyle = '#e6e4dd'; g.fillRect(0, y - 19, w, 38); } [14, 46, 226, 388].forEach((x, k) => text(g, r[k], x, y, 20, k === 3 ? '#b3261e' : '#2a2e33', k === 1 ? '800' : '600')); });
  });
  const boards = [0, 1, 2].map((v) => A.add(480, 200, (g, w, h) => {
    g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, w, h); left(g); g.lineCap = 'round'; g.lineWidth = 3; const B = '#1d4fa3', R = '#c6302a', K = '#23272b', box = (x: number, y: number, a: number, b: number, t: string, c = B) => { g.strokeStyle = c; g.strokeRect(x, y, a, b); g.textAlign = 'center'; text(g, t, x + a / 2, y + b / 2 + 2, 16, c, '600', HAND); g.textAlign = 'left'; };
    if (v === 0) {
      box(20, 24, 96, 44, 'camera'); box(180, 24, 96, 44, 'model'); box(340, 24, 116, 44, 'is it human?'); g.strokeStyle = K; arrow(g, 120, 46, 174, 46); arrow(g, 280, 46, 334, 46);
      arrow(g, 372, 72, 330, 112); arrow(g, 420, 72, 436, 112); text(g, 'yes: open', 278, 128, 17, B, '600', HAND); text(g, 'no: RUN', 404, 128, 17, R, '600', HAND);
      text(g, 'accuracy 97 %', 20, 104, 18, K, '600', HAND); text(g, '(3 % ate the tester)', 20, 130, 18, R, '600', HAND); text(g, 'to do: demo, slides, door', 20, 172, 18, K, '600', HAND);
    } else if (v === 1) {
      text(g, 'PLAN', 20, 24, 24, B, '700', HAND); ['1  barricade the lounge door', '2  charge everything', '3  ask the exam side to be quiet', '4  sleep in turns'].forEach((t, i) => text(g, t, 20, 58 + i * 30, 18, K, '600', HAND));
      g.strokeStyle = R; g.beginPath(); g.moveTo(16, 148); g.lineTo(150, 148); g.stroke(); text(g, 'nobody slept', 170, 150, 18, R, '600', HAND);
      g.strokeStyle = B; g.strokeRect(330, 30, 120, 86); g.strokeRect(330, 116, 50, 46); text(g, 'us', 372, 74, 20, B, '600', HAND); text(g, 'them', 404, 176, 18, R, '600', HAND); g.strokeStyle = R; arrow(g, 424, 162, 408, 122); text(g, 'stairs', 336, 180, 15, K, '600', HAND);
    } else {
      g.strokeStyle = K; arrow(g, 40, 170, 40, 24); arrow(g, 40, 170, 440, 170); g.strokeStyle = B; g.beginPath(); g.moveTo(40, 60); g.bezierCurveTo(160, 66, 220, 120, 420, 160); g.stroke(); g.strokeStyle = R; g.beginPath(); g.moveTo(40, 164); g.bezierCurveTo(200, 160, 260, 110, 420, 34); g.stroke();
      text(g, 'bugs left', 60, 46, 18, B, '600', HAND); text(g, 'energy drinks', 300, 30, 18, R, '600', HAND); text(g, 'hour 52', 386, 188, 15, K, '600', HAND); g.strokeStyle = K; g.beginPath(); g.arc(262, 118, 14, 0, 7); g.stroke(); text(g, 'we are here', 200, 92, 16, K, '600', HAND);
    }
  }));
  const meet = [1, 2, 3, 4, 5, 6].map((k) => A.add(150, 46, (g, w, h) => { g.fillStyle = '#2b2f33'; g.fillRect(0, 0, w, h); left(g); text(g, `Meeting Room ${k}`, 9, h / 2 + 1, 17, '#eceae4', '600'); }));
  // the coffee counter in the admission hall (gjb/coffee.ts): an invented name
  const coffee = A.add(400, 90, (g, w, h) => {
    g.fillStyle = '#1d2a4a'; g.fillRect(0, 0, w, h); left(g); text(g, 'third cup', 96, 38, 46, '#f6efe0', '700', '"Georgia", serif'); text(g, 'COFFEE  ·  TEA  ·  BUNS', 98, 74, 16, '#e0b48a', '700');
    g.strokeStyle = '#e0b48a'; g.lineWidth = 6; g.beginPath(); g.moveTo(22, 36); g.lineTo(28, 72); g.lineTo(58, 72); g.lineTo(64, 36); g.closePath(); g.stroke(); g.beginPath(); g.arc(68, 50, 10, -1.3, 1.4); g.stroke(); g.lineWidth = 4; for (const x of [34, 44, 54]) { g.beginPath(); g.moveTo(x, 27); g.quadraticCurveTo(x - 6, 20, x, 13); g.stroke(); }
  });
  const menu = A.add(360, 150, (g, w, h) => {
    g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); left(g); const P = '#f0ebe0', O = '#e0a468';
    [['Filter coffee', '20'], ['Cappuccino', '60'], ['Cold coffee', '70'], ['Masala tea', '15']].forEach(([t, p], i) => { text(g, t, 14, 26 + i * 32, 18, P, '600'); text(g, p, 142, 26 + i * 32, 18, O, '700'); });
    [['Butter bun', '25'], ['Veg puff', '30'], ['Brownie', '55'], ['Third cup', 'free']].forEach(([t, p], i) => { text(g, t, 196, 26 + i * 32, 18, P, '600'); text(g, p, 312, 26 + i * 32, 18, O, '700'); });
  });
  const snacks = A.add(390, 120, (g, w, h) => {
    g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); mid(g);
    ['BROWNIE', 'VEG PUFF', 'BUTTER BUN'].forEach((t, i) => {
      const x = i * 130, c = x + 65; g.fillStyle = '#26282b'; g.fillRect(x + 4, 4, 122, h - 8); text(g, t, c, 22, 17, '#f0ebe0', '800'); g.fillStyle = '#e9e5da'; g.beginPath(); g.ellipse(c, 84, 50, 17, 0, 0, 7); g.fill(); g.fillStyle = '#cfcabd'; g.beginPath(); g.ellipse(c, 82, 36, 11, 0, 0, 7); g.fill();
      if (i === 0) { g.fillStyle = '#3c2114'; g.beginPath(); g.moveTo(c - 26, 78); g.lineTo(c + 4, 88); g.lineTo(c + 4, 64); g.lineTo(c - 26, 55); g.fill(); g.fillStyle = '#54301d'; g.beginPath(); g.moveTo(c + 4, 88); g.lineTo(c + 28, 76); g.lineTo(c + 28, 54); g.lineTo(c + 4, 64); g.fill(); g.fillStyle = '#6b4128'; g.beginPath(); g.moveTo(c - 26, 55); g.lineTo(c + 4, 64); g.lineTo(c + 28, 54); g.lineTo(c - 2, 47); g.fill(); }
      else if (i === 1) { g.fillStyle = '#c98b3f'; g.beginPath(); g.moveTo(c - 32, 84); g.lineTo(c + 30, 84); g.lineTo(c + 2, 46); g.fill(); g.strokeStyle = '#8f5a22'; g.lineWidth = 2; for (const k of [0.3, 0.55, 0.8]) { g.beginPath(); g.moveTo(c + 2 - 34 * k, 46 + 38 * k); g.lineTo(c + 2 + 28 * k, 46 + 38 * k); g.stroke(); } }
      else { g.fillStyle = '#b9702d'; g.beginPath(); g.ellipse(c, 74, 30, 23, 0, Math.PI, 0); g.fill(); g.fillStyle = '#f3dc8c'; g.fillRect(c - 30, 73, 60, 5); g.fillStyle = '#a5622a'; g.beginPath(); g.ellipse(c, 78, 30, 9, 0, 0, Math.PI); g.fill(); g.fillStyle = 'rgba(255,240,210,.5)'; g.beginPath(); g.ellipse(c - 9, 61, 10, 5, -0.4, 0, 7); g.fill(); }
    });
  });
  const code = [0, 1].map((v) => A.add(256, 144, (g, w, h) => {
    g.fillStyle = '#14171c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e232b'; g.fillRect(0, 0, w, 13); g.fillRect(0, 13, 42, h); let s = 7 + v * 31; const r = () => (s = (s * 73 + 41) % 997) / 997, C = ['#7fb2e5', '#c8d0d8', '#d99a66', '#8cc084', '#b48ad0'];
    for (let k = 0; k < 8; k++) { g.fillStyle = '#56606c'; g.fillRect(6, 21 + k * 9, 14 + r() * 18, 3); }
    for (let k = 0, d = 0; k < 14; k++) { d = Math.max(0, Math.min(3, d + Math.round(r() * 2.4 - 1.2))); let x = 52 + d * 12; for (let q = 0; q < 1 + r() * 4; q++) { const l = 10 + r() * 34; if (x + l > w - 6) break; g.fillStyle = C[Math.floor(r() * 5)]; g.fillRect(x, 19 + k * 8, l, 3.4); x += l + 5; } }
    g.fillStyle = v ? '#4a1d1c' : '#1d3a2a'; g.fillRect(42, h - 15, w, 15); left(g); text(g, v ? '1 test failed: is_human()' : 'build passed', 49, h - 7, 9, v ? '#ff9a86' : '#9be0b0', '600');
  }));
  const nums = Array.from({ length: 6 }, (_, k) => A.add(60, 38, (g, w, h) => { g.fillStyle = '#aab5b2'; g.fillRect(0, 0, w, h); mid(g); text(g, String(k + 1).padStart(2, '0'), w / 2, h / 2 + 2, 30, '#22292b', '700'); }));
  const sheet = A.add(96, 90, (g, w, h) => {
    g.fillStyle = '#f1f0ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#22262b'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, 46, 27, 0, 7); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(w / 2, 46, 17, 0, 7); g.stroke();
    g.fillStyle = '#22262b'; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 9 : 15; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r, 46 + Math.sin(a) * r); g.lineTo(w / 2 + Math.cos(a + 0.5) * 4, 46 + Math.sin(a + 0.5) * 4); g.lineTo(w / 2 + Math.cos(a - 0.5) * 4, 46 + Math.sin(a - 0.5) * 4); g.fill(); } g.fillRect(12, 7, 50, 4); g.fillRect(12, 81, 72, 3);
  });
  return { name, plate, code, clock, teams, boards, meet, nums, sheet, coffee, menu, snacks };
}
