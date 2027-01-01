import type { SignAtlas } from './kit';

type UV = [number, number, number, number];
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';

/** Signs of the GJB food hall (gjb/foodhall.ts). Counters have what they serve on them, no company's name. */
export interface FoodSigns { /** paper, plastic, compost */ bins: UV[]; /** counter 1, counter 2, tea, cakes */ boards: UV[]; /** menu, notice */ screen: UV[]; water: UV; easel: UV; title: UV }

export function drawFoodSigns(A: SignAtlas): FoodSigns {
  const fit = (g: CanvasRenderingContext2D, t: string, maxW: number, size: number, weight: string) => { g.font = `${weight} ${size}px ${SANS}`; while (g.measureText(t).width > maxW && size > 8) { size -= 1; g.font = `${weight} ${size}px ${SANS}`; } };
  const mid = (g: CanvasRenderingContext2D) => { g.textAlign = 'center'; g.textBaseline = 'middle'; };
  const bin = (bg: string, big: string, small: string, kind: number) => A.add(96, 192, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); mid(g); g.fillStyle = g.strokeStyle = '#f3f2ee'; g.lineWidth = 4;
    if (kind === 0) { g.fillRect(24, 22, 22, 30); g.fillRect(52, 28, 22, 28); g.fillRect(36, 58, 26, 20); }
    else if (kind === 1) { for (const x of [32, 62]) { g.fillRect(x - 10, 34, 20, 44); g.fillRect(x - 5, 20, 10, 12); } }
    else { g.fillStyle = '#e0a05a'; g.beginPath(); g.arc(w / 2, 50, 28, 0, 7); g.fill(); g.strokeStyle = '#f3e3c4'; g.stroke(); }
    g.fillStyle = g.strokeStyle = '#f3f2ee'; fit(g, big, w - 10, 20, '800'); g.fillText(big, w / 2, 102); fit(g, small, w - 10, 12, '600'); g.fillText(small, w / 2, 120);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 - Math.PI / 2, b = a + 1.5; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, 156, 17, a, b); g.stroke(); g.beginPath(); const x = w / 2 + Math.cos(b) * 17, y = 156 + Math.sin(b) * 17, t = b + Math.PI / 2; g.moveTo(x + Math.cos(t) * 9, y + Math.sin(t) * 9); g.lineTo(x + Math.cos(b) * 8, y + Math.sin(b) * 8); g.lineTo(x - Math.cos(b) * 8, y - Math.sin(b) * 8); g.fill(); }
  });
  const board = (a: string, b: string) => A.add(228, 96, (g, w, h) => {
    g.fillStyle = '#eceae4'; g.fillRect(0, 0, w, h); g.fillStyle = '#26292c'; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7); mid(g);
    fit(g, a, w - 20, 34, '800'); g.fillText(a, w / 2, b ? 40 : h / 2 + 1); if (b) { g.fillStyle = '#a8431f'; fit(g, b, w - 24, 17, '700'); g.fillText(b, w / 2, 70); }
  });
  const rows: [string, string][] = [['Masala dosa', '60'], ['Idli vada', '45'], ['Rice bath', '40'], ['Chapati curry', '50'], ['Veg meals', '80'], ['Filter coffee', '20']];
  const menu = A.add(320, 180, (g, w, h) => {
    g.fillStyle = '#241b14'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9702a'; g.fillRect(0, 0, w, 34); mid(g); g.fillStyle = '#fff6e4'; g.font = `800 20px ${SANS}`; g.fillText('TODAY AT THE COUNTERS', w / 2, 18);
    rows.forEach(([t, p], i) => { const y = 54 + i * 21; g.textAlign = 'left'; g.font = `600 16px ${SANS}`; g.fillStyle = '#f2e7d2'; g.fillText(t, 20, y); g.textAlign = 'right'; g.fillStyle = '#f5b942'; g.fillText(`Rs ${p}`, w - 20, y); });
  });
  const notice = A.add(320, 180, (g, w, h) => {
    g.fillStyle = '#8e1d1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6efe2'; g.fillRect(10, 10, w - 20, 40); mid(g); g.fillStyle = '#8e1d1a'; g.font = `800 25px ${SANS}`; g.fillText('CAMPUS NOTICE', w / 2, 31);
    g.fillStyle = '#f6efe2'; g.font = `700 22px ${SANS}`; g.fillText('Stay indoors.', w / 2, 76); g.fillText('Shut the doors.', w / 2, 104); g.fillText('Do not go near the sick.', w / 2, 132); g.font = `500 14px ${SANS}`; g.fillText('Yesterday 18:42 · no further message', w / 2, 162);
  });
  return {
    bins: [bin('#2a3f9c', 'PAPER', 'DRY AND CLEAN', 0), bin('#c03a34', 'PLASTIC', 'AND METAL', 1), bin('#2e7b43', 'WET WASTE', 'FOR COMPOST', 2)],
    boards: [board('SOUTH INDIAN', 'DOSA · IDLI · MEALS'), board('NORTH INDIAN', 'ROTI · CURRY · RICE'), board('TEA · COFFEE', ''), board('CAKES · JUICE', '')],
    screen: [menu, notice],
    water: A.add(228, 100, (g, w, h) => {
      g.fillStyle = '#f0f1ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e5ea8'; mid(g); g.beginPath(); g.moveTo(38, 18); g.quadraticCurveTo(66, 56, 54, 70); g.arc(38, 64, 19, 0.3, Math.PI - 0.3); g.quadraticCurveTo(10, 56, 38, 18); g.fill();
      fit(g, 'DRINKING', 140, 27, '800'); g.fillText('DRINKING', 146, 36); g.fillText('WATER', 146, 66);
    }),
    easel: A.add(168, 240, (g, w, h) => {
      g.fillStyle = '#f4ead6'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d2b1c'; g.fillRect(0, 0, w, 78); mid(g); g.fillStyle = '#f6e6c8'; fit(g, 'TIFFIN ROOM', w - 20, 28, '800'); g.fillText('TIFFIN ROOM', w / 2, 32); g.font = `600 13px ${SANS}`; g.fillText('at the end of the food hall', w / 2, 58);
      g.fillStyle = '#d98a2b'; g.beginPath(); g.arc(w / 2, 136, 42, 0, 7); g.fill(); g.fillStyle = '#f7f1e4'; g.beginPath(); g.arc(w / 2, 136, 34, 0, 7); g.fill(); g.fillStyle = '#c98b45'; g.beginPath(); g.ellipse(w / 2, 136, 28, 13, -0.4, 0, 7); g.fill(); g.fillStyle = '#5f8f3c'; g.beginPath(); g.arc(w / 2 + 14, 152, 8, 0, 7); g.fill();
      g.fillStyle = '#7d2b1c'; fit(g, 'NOW OPEN', w - 30, 27, '800'); g.fillText('NOW OPEN', w / 2, 206);
    }),
    title: A.add(480, 72, (g, w, h) => { g.fillStyle = '#c2622c'; mid(g); g.font = `800 58px ${SANS}`; g.fillText('FOOD COURT', w / 2, h / 2 + 3); }),
  };
}
