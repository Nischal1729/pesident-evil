import type { SignAtlas } from './kit';

type UV = [number, number, number, number];
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif', FAT = '"Impact", "Arial Narrow", "Helvetica Neue", sans-serif';

/** Signs of the gym under GJB's admission hall (gjb/gym.ts): laid out like the ones in gjb_tour 9:18–10:11, words our own. */
export interface SignsGym { /** letters on the navy wall behind the desk */ name: UV; /** the two big wall pictures, 4 : 2.9 */ words: UV; quote: UV; fit: UV; /** for the orange columns */ slogans: UV[]; /** for the white ones, upright word in a double line */ virtues: UV[]; rules: UV; /** the hall's banners, 1 : 4.6: orange, purple */ banners: UV[]; /** folding board of the admission hall, 16 : 9 */ board: UV }

export function drawSignsGym(atlas: SignAtlas): SignsGym {
  // k: canvas pixels per unit of the drawing; a breath of white behind it all, so that letters on clear ground keep clean edges
  const A = { add: (w: number, h: number, k: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) => atlas.add(Math.round(w * k), Math.round(h * k), (g) => { g.scale(k, k); g.fillStyle = 'rgba(255,255,255,.008)'; g.fillRect(0, 0, w, h); draw(g, w, h); }) };
  const text = (g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, c: string, weight = '700', face = SANS, max?: number) => { g.font = `${weight} ${size}px ${face}`; g.fillStyle = c; g.fillText(t, x, y, max); };
  const mid = (g: CanvasRenderingContext2D) => { g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const chevrons = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => { [['#f2f0ea', 0], ['#e0822a', 0.7]].forEach(([c, d]) => { g.strokeStyle = c as string; g.lineWidth = s * 0.28; g.beginPath(); const q = x + (d as number) * s; g.moveTo(q, y - s * 0.5); g.lineTo(q + s * 0.5, y); g.lineTo(q, y + s * 0.5); g.stroke(); }); };
  const back = (g: CanvasRenderingContext2D, w: number, h: number, a: number) => {
    const G = g.createLinearGradient(0, 0, w, h); G.addColorStop(0, '#2a2a2f'); G.addColorStop(0.55, '#1b1b1f'); G.addColorStop(1, '#121215'); g.fillStyle = G; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = (i * 137.5) % w, y = (i * 71.3) % h; g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.06)'; g.fillRect(x, y, 60 + (i % 7) * 14, 2); }
    g.save(); g.translate(w * a, 0); g.fillStyle = '#d9882f'; g.beginPath(); g.moveTo(70, 0); g.lineTo(128, 0); g.lineTo(-62, h); g.lineTo(-120, h); g.fill(); g.fillStyle = 'rgba(240,238,232,.9)'; g.beginPath(); g.moveTo(140, 0); g.lineTo(145, 0); g.lineTo(-45, h); g.lineTo(-50, h); g.fill(); g.fillStyle = 'rgba(217,136,47,.35)'; g.beginPath(); g.moveTo(20, 0); g.lineTo(52, 0); g.lineTo(-138, h); g.lineTo(-170, h); g.fill(); g.restore();
  };
  const plates = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { // the end of a loaded bar, close up
    for (const [k, c, d] of [[0, 1, '#0c0c0e'], [0.1, 0.97, '#232327'], [0.34, 0.86, '#0f0f11'], [0.42, 0.83, '#2b2b30'], [0.62, 0.62, '#111114']] as [number, number, string][]) { g.fillStyle = d; g.beginPath(); g.ellipse(x + k * r, y, r * 0.42 * c, r * c, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(190,195,205,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x + k * r, y, r * 0.42 * c, r * c, 0, 3.6, 5.6); g.stroke(); }
    const G = g.createLinearGradient(0, y - r * 0.1, 0, y + r * 0.1); G.addColorStop(0, '#e8ebee'); G.addColorStop(0.5, '#8f959b'); G.addColorStop(1, '#3a3d42'); g.fillStyle = G; g.fillRect(x + r * 0.62, y - r * 0.085, r * 1.05, r * 0.17); g.fillStyle = '#6c7177'; g.beginPath(); g.ellipse(x + r * 1.67, y, r * 0.035, r * 0.085, 0, 0, 7); g.fill();
  };
  const name = A.add(360, 190, 1, (g, w, h) => { mid(g); text(g, 'CAMPUS', w / 2, 34, 46, '#a8371c', '800', FAT); const G = g.createLinearGradient(0, 62, 0, 186); G.addColorStop(0, '#d9481c'); G.addColorStop(0.55, '#ee7423'); G.addColorStop(1, '#ffb13a'); g.font = `800 150px ${FAT}`; g.fillStyle = '#5c2412'; g.fillText('GYM', w / 2 + 4, 128); g.fillStyle = G; g.fillText('GYM', w / 2, 124); });
  const words = A.add(512, 372, 1.6, (g, w, h) => {
    back(g, w, h, 0.3); plates(g, 78, 190, 120); mid(g);
    const L: [string, number, number, number, string][] = [['CARDIO', 372, 92, 20, '#d9d6ce'], ['VITAMINS', 340, 114, 22, '#bdbab2'], ['ATTENDANCE', 372, 138, 26, '#efece4'], ['RUN', 268, 176, 40, '#efece4'], ['GYM', 356, 184, 82, '#ffffff'], ['SPORT', 450, 172, 28, '#d9d6ce'], ['FRUIT', 456, 200, 20, '#bdbab2'], ['SWEAT', 290, 232, 30, '#d9d6ce'], ['WELLNESS', 398, 234, 36, '#efece4'], ['LEG DAY', 318, 264, 24, '#bdbab2'], ['MOVE', 410, 264, 28, '#efece4'], ['SLEEP', 470, 262, 20, '#d9d6ce'], ['STRETCH', 352, 288, 22, '#d9d6ce'], ['REPEAT', 432, 288, 20, '#bdbab2']];
    for (const [t, x, y, s, c] of L) text(g, t, x, y, s, c, '800', FAT); chevrons(g, 446, 40, 20); chevrons(g, 220, 320, 20);
  });
  const quote = A.add(512, 372, 1.6, (g, w, h) => {
    back(g, w, h, 1.0); plates(g, 62, 200, 150); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.strokeStyle = '#e0822a'; g.lineWidth = 7; g.beginPath(); g.moveTo(214, 78); g.lineTo(262, 78); g.lineTo(262, 122); g.quadraticCurveTo(258, 152, 230, 158); g.lineTo(230, 126); g.lineTo(214, 126); g.closePath(); g.stroke();
    text(g, 'I DO NOT SKIP', 284, 96, 32, '#f2efe8', '800', FAT); g.fillStyle = '#e0822a'; g.fillRect(284, 118, 176, 26); text(g, 'LEG DAY. MOST DAYS', 291, 132, 20, '#1b1b1f', '800', FAT); text(g, 'I CALL IT', 284, 170, 46, '#f2efe8', '800', FAT); text(g, 'RESTING', 284, 216, 50, '#e0822a', '800', FAT); text(g, 'somebody on the bench press', 286, 250, 14, '#c9c6be', '500');
    chevrons(g, 176, 322, 26); chevrons(g, 300, 30, 18); text(g, 'CAMPUS GYM', 424, 32, 16, '#8e8c86', '700');
  });
  const fit = A.add(420, 250, 1.5, (g, w, h) => { back(g, w, h, 0.72); mid(g); g.save(); g.translate(168, 126); g.rotate(-0.1); g.lineWidth = 3; g.strokeStyle = '#ece9e2'; g.font = `800 96px ${FAT}`; g.strokeText('GET', -28, -46); text(g, 'FIT', 42, 50, 96, '#ece9e2', '800', FAT); g.restore(); chevrons(g, 352, 206, 22); });
  const slogans = [[['SLOW', 62], ['LAPS', 40], ['STILL BEAT', 24], ['NO', 84], ['LAPS', 40]], [['SWEAT', 52], ['NOW', 74], ['SUBMIT THE', 24], ['REPORT', 46], ['LATER', 52]]].map((L) => A.add(170, 290, 2, (g, w) => {
    mid(g); g.strokeStyle = 'rgba(176,84,24,.9)'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, 282); let y = 26; for (const [t, s] of L as [string, number][]) { y += s * 0.5; text(g, t, w / 2, y, s, '#f3efe6', '800', FAT, w - 30); y += s * 0.46; }
  }));
  const virtues = ['PATIENCE', 'OPTIMISM', 'DISCIPLINE'].map((t) => A.add(96, 300, 1.6, (g, w, h) => { g.strokeStyle = '#d9713a'; g.lineWidth = 3; for (const d of [5, 14]) { g.beginPath(); g.moveTo(w - 4, d); g.lineTo(d, d); g.lineTo(d, h); g.stroke(); } g.save(); g.translate(58, h / 2 + 8); g.rotate(Math.PI / 2); mid(g); text(g, t, 0, 0, 38, '#a9a9a7', '800', FAT); g.restore(); }));
  const rules = A.add(170, 220, 1.2, (g, w, h) => {
    g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0822a'; g.fillRect(0, 0, w, 34); g.textAlign = 'left'; g.textBaseline = 'middle'; text(g, 'HOUSE RULES', 10, 18, 20, '#1b1b1f', '800');
    ['Wipe the bench', 'Re-rack your weights', 'Shoes on', 'No chalk clouds', 'No biting'].forEach((t, i) => { text(g, `${i + 1}`, 10, 58 + i * 32, 17, '#e0822a', '800'); text(g, t, 30, 58 + i * 32, 16, i === 4 ? '#b3261e' : '#2a2e33', i === 4 ? '800' : '600'); });
  });
  /** an elephant's head from the front, 130 high, its brow at (x, y) */
  const elephant = (g: CanvasRenderingContext2D, x: number, y: number, k: number, skin: string) => {
    g.save(); g.translate(x, y); g.scale(k, k); g.lineJoin = 'round'; g.strokeStyle = '#2a2336'; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.fillStyle = '#efeaf0'; g.beginPath(); g.moveTo(s * 12, -36); g.bezierCurveTo(s * 32, -60, s * 46, -34, s * 42, -8); g.bezierCurveTo(s * 40, 14, s * 26, 24, s * 16, 12); g.closePath(); g.fill(); g.stroke(); g.fillStyle = skin; g.beginPath(); g.moveTo(s * 15, -30); g.bezierCurveTo(s * 28, -46, s * 37, -28, s * 34, -8); g.bezierCurveTo(s * 32, 8, s * 24, 15, s * 17, 6); g.closePath(); g.fill(); }
    g.fillStyle = skin; g.beginPath(); g.moveTo(-20, -34); g.bezierCurveTo(-14, -52, 14, -52, 20, -34); g.bezierCurveTo(25, -14, 20, 10, 12, 24); g.bezierCurveTo(9, 44, 10, 62, 16, 72); g.bezierCurveTo(12, 84, -4, 84, -6, 70); g.bezierCurveTo(-8, 54, -9, 40, -12, 24); g.bezierCurveTo(-20, 10, -25, -14, -20, -34); g.fill(); g.stroke();
    g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-8 + i * 0.5, 30 + i * 9); g.quadraticCurveTo(1, 34 + i * 9, 9 + i * 0.5, 30 + i * 9); g.stroke(); }
    for (const s of [-1, 1]) { g.fillStyle = '#f6f2ea'; g.beginPath(); g.moveTo(s * 12, 16); g.quadraticCurveTo(s * 20, 34, s * 30, 36); g.quadraticCurveTo(s * 26, 22, s * 18, 8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#1c1826'; g.beginPath(); g.ellipse(s * 11, -12, 3.2, 4.4, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(s * 5, -18); g.lineTo(s * 18, -24); g.stroke(); }
    g.restore();
  };
  const board = A.add(400, 226, 1.4, (g, w, h) => { // (416–430 of the tour: elephant, wheel, name, a gold bar under it)
    g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, w, h); elephant(g, 74, 92, 0.86, '#b9b6bd'); mid(g);
    g.translate(184, 104); for (const [r, c] of [[52, '#25305e'], [47, '#f4f3ef'], [43, '#d4572a'], [15, '#f4f3ef'], [11, '#25305e']] as [number, string][]) { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
    g.strokeStyle = '#f4f3ef'; g.lineWidth = 5; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; g.beginPath(); g.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); g.lineTo(Math.cos(a) * 43, Math.sin(a) * 43); g.stroke(); } g.translate(-184, -104);
    g.textAlign = 'left'; text(g, 'CAMPUS', 246, 86, 36, '#25305e', '800', SANS, 140); text(g, 'ADMISSIONS', 247, 116, 20, '#25305e', '700', SANS, 138); g.fillStyle = '#cf9a2c'; g.fillRect(150, 176, 234, 20); text(g, 'QUEUE STARTS HERE', 196, 187, 13, '#fbf8f0', '700');
  });
  const banners = [['#d9541f', '#4a3d78', '#8d86a0'], ['#3b2a72', '#8f83c4', '#c9c4d8']].map(([c, ink, skin]) => A.add(122, 560, 1, (g, w, h) => {
    g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.03)'; g.fillRect(0, (i * 97.3) % h, w, 3); }
    g.fillStyle = '#f1ece2'; for (const x of [21, w - 26]) g.fillRect(x, 0, 5, h - 74);
    mid(g); [['G', 46], ['O', 96], ['H', 318], ['E', 366], ['R', 414], ['D', 462]].forEach(([t, y]) => text(g, t as string, w / 2, y as number, 46, ink, '800', FAT)); text(g, 'CAMPUS GAMES', w / 2, h - 24, 15, '#f1ece2', '800');
    elephant(g, w / 2, 186, 1, skin);
  }));
  return { board, banners, name, words, quote, fit, slogans, virtues, rules };
}
