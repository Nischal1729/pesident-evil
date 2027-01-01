import type { SignAtlas } from './kit';

type UV = [number, number, number, number];
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif', KAN = '"Noto Sans Kannada", "Kannada Sangam MN", "Kannada MN", Tunga, sans-serif';

/** Signs of the hall with the oak columns (gjb/timberhall.ts): plates over the library's doors, the hours on its stand, notes on the closed stair and the glass. */
export interface SignsTimber { library: UV; issue: UV; hours: UV; closed: UV; note: UV; museum: UV }

export function drawTimberSigns(A: SignAtlas): SignsTimber {
  const text = (g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, c: string, weight = '700', face = SANS) => { g.font = `${weight} ${size}px ${face}`; g.fillStyle = c; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const plate = (k: string, e: string, w: number) => A.add(w, 56, (g, W, H) => { g.fillStyle = '#26306f'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; text(g, k, W / 2, 17, 17, '#f4f4f2', '600', KAN); text(g, e, W / 2, 40, 19, '#f4f4f2'); });
  const library = plate('ಕೇಂದ್ರ ಗ್ರಂಥಾಲಯ', 'Central Library', 190), issue = plate('ಪುಸ್ತಕ ವಿತರಣೆ', 'Issue / Return', 170), museum = plate('ಹಳೆಯ ಕಂಬಗಳು', 'Old Pillars of Karnataka', 260);
  const hours = A.add(300, 172, (g, w, h) => {
    g.fillStyle = '#eef0f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#26306f'; g.fillRect(0, 0, w, 32); g.textAlign = 'left'; text(g, 'Library hours', 12, 17, 18, '#ffffff');
    [['Monday to Friday', '8.00 – 21.00'], ['Saturday', '8.30 – 17.00'], ['Before the exams', 'all night']].forEach(([a, b], i) => { text(g, a, 12, 54 + i * 26, 15, '#2a2e33', '500'); text(g, b, 176, 54 + i * 26, 15, '#2a2e33', '700'); });
    g.fillStyle = '#b3261e'; g.fillRect(0, h - 38, w, 38); text(g, 'CLOSED. Stay inside. Stay quiet.', 12, h - 18, 16, '#ffffff');
  });
  const closed = A.add(220, 150, (g, w, h) => { g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; text(g, '2nd FLOOR', w / 2, 30, 26, '#b3261e', '800'); text(g, 'CLOSED', w / 2, 64, 34, '#b3261e', '800'); text(g, 'We locked it from above.', w / 2, 100, 15, '#2a2e33', '600'); text(g, 'Do not bang the gate.', w / 2, 124, 15, '#2a2e33', '600'); });
  const note = A.add(200, 130, (g, w, h) => { g.fillStyle = '#f4f1e4'; g.fillRect(0, 0, w, h); g.textAlign = 'left'; const H = '"Marker Felt", "Comic Sans MS", "Segoe Print", cursive'; ['31 of us in the', 'reading room.', 'Lights off after 7.', 'Please do not knock.'].forEach((t, i) => text(g, t, 14, 24 + i * 27, 19, i === 3 ? '#b3261e' : '#1d3f86', '600', H)); });
  return { library, issue, hours, closed, note, museum };
}
