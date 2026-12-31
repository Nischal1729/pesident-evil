import type { SignAtlas } from './kit';

type UV = [number, number, number, number];
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';
const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif';

/** Signs of the west half of the campus (BE block, hostels, food court, courts). No real brands: the bank is generic. */
export type WestSign = 'bank' | 'atm' | 'danger' | 'stores' | 'foodCourt' | 'hostel' | 'pie' | 'gblock' | 'arches' | 'fblock' | 'boysHostel' | 'itBlock' | 'itArrow' | 'nbArrow' | 'nbx' | 'messBlock' | 'juice' | 'foodMural' | 'gateOut' | 'noEntry';

export function drawWestSigns(A: SignAtlas): Record<WestSign, UV> {
  const fit = (g: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: string, family = SANS) => {
    g.font = `${weight} ${size}px ${family}`;
    while (g.measureText(text).width > maxW && size > 8) { size -= 2; g.font = `${weight} ${size}px ${family}`; }
  };
  const plate = (w: number, h: number, bg: string, fg: string, lines: [string, number, number, string?][]) => A.add(w, h, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [t, y, s, fam] of lines) { fit(g, t, W * 0.92, H * s, '700', fam ?? SANS); g.fillText(t, W / 2, H * y); }
  });
  return {
    bank: A.add(900, 80, (g, w, h) => {
      g.fillStyle = '#1d3f7c'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2b32c'; g.fillRect(0, h - 9, w, 9);
      g.fillStyle = '#f4f5f7'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fit(g, 'ಕ್ಯಾಂಪಸ್ ಬ್ಯಾಂಕ್', w * 0.27, 40, '700', KN); g.fillText('ಕ್ಯಾಂಪಸ್ ಬ್ಯಾಂಕ್', w * 0.17, h * 0.47); g.fillText('ಕ್ಯಾಂಪಸ್ ಬ್ಯಾಂಕ್', w * 0.83, h * 0.47);
      fit(g, 'CAMPUS BANK', w * 0.32, 40, '700'); g.fillText('CAMPUS BANK', w * 0.5, h * 0.47);
    }),
    atm: A.add(120, 140, (g, w, h) => {
      g.fillStyle = '#1b63b4'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(8, h * 0.66, w - 16, 3);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 48px ${SANS}`; g.fillText('ATM', w / 2, h * 0.38); g.font = `700 17px ${SANS}`; g.fillText('24 HOURS', w / 2, h * 0.82);
    }),
    danger: A.add(150, 90, (g, w, h) => {
      g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b3261e'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6);
      g.fillStyle = '#b3261e'; g.fillRect(6, 6, w - 12, 30); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff'; g.font = `800 24px ${SANS}`; g.fillText('DANGER', w / 2, 22);
      g.fillStyle = '#22252a'; g.font = `700 16px ${SANS}`; g.fillText('TRANSFORMER', w / 2, 52); g.fillText('SUB STATION', w / 2, 72);
    }),
    stores: plate(300, 60, '#8e2430', '#f3ece0', [['GENERAL STORES', 0.52, 0.6]]),
    foodCourt: A.add(900, 110, (g, w, h) => { // the cartoon band over the food court's counters
      g.fillStyle = '#f7c531'; g.fillRect(0, 0, w, h);
      let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), pal = ['#e2482f', '#2f8f4e', '#ffffff', '#3d6fc4', '#8b3fa0'];
      for (let i = 0; i < 26; i++) {
        const x = r() * w, y = 14 + r() * (h - 28), q = 9 + r() * 13; if (x > w * 0.3 && x < w * 0.7) continue;
        g.fillStyle = pal[Math.floor(r() * pal.length)];
        if (i % 3 === 0) { g.beginPath(); g.arc(x, y, q, Math.PI, 0); g.fill(); g.fillStyle = '#7a4a22'; g.fillRect(x - q, y, q * 2, q * 0.35); g.fillStyle = '#2f8f4e'; g.fillRect(x - q, y + q * 0.35, q * 2, 3); }
        else if (i % 3 === 1) { g.fillRect(x - q * 0.5, y - q, q, q * 1.9); g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - q * 1.5, 3, q * 0.6); }
        else { g.beginPath(); g.arc(x, y, q * 0.8, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, q * 0.3, 0, 7); g.fill(); }
      }
      g.fillStyle = '#b3261e'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'FOOD COURT', w * 0.36, 70, '900'); g.fillText('FOOD COURT', w / 2, h / 2 + 3);
    }),
    hostel: plate(420, 90, '#23529b', '#f4f5f7', [['BOYS HOSTEL', 0.36, 0.46], ['ಬಾಲಕರ ವಿದ್ಯಾರ್ಥಿ ನಿಲಯ', 0.76, 0.28, KN]]),
    boysHostel: A.add(440, 172, (g, w, h) => { // the turquoise board over the hostel porch (2024, 2026)
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2f9fc0'); gr.addColorStop(1, '#1f7fa8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2f4f4'; g.fillRect(w / 2 - 25, 14, 50, 66); g.strokeStyle = '#2b6f9c'; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, 40, 15, 0, 7); g.stroke(); g.fillStyle = '#d7a52e'; g.beginPath(); g.arc(w / 2, 40, 7, 0, 7); g.fill();
      g.fillStyle = '#f6f7f5'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'PES BOYS HOSTEL', w * 0.9, 62, '800'); g.fillText('PES BOYS HOSTEL', w / 2, h * 0.72);
    }),
    itBlock: plate(180, 54, '#1d1e22', '#f1f1ee', [['IT - BLOCK', 0.54, 0.6]]),
    itArrow: plate(120, 76, '#1d1e22', '#f1f1ee', [['IT-BLOCK', 0.32, 0.36], ['→', 0.7, 0.44]]),
    nbArrow: plate(120, 58, '#1d1e22', '#f1f1ee', [['NB, NBX', 0.33, 0.4], ['←', 0.72, 0.5]]),
    nbx: plate(150, 38, '#1d1e22', '#f1f1ee', [['NBX - BLOCK', 0.54, 0.62]]),
    messBlock: plate(150, 36, '#1d1e22', '#f1f1ee', [['MESS - BLOCK', 0.54, 0.62]]),
    juice: A.add(760, 64, (g, w, h) => { // fruit fascia of the counter (no real brand)
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#e9c94a'); gr.addColorStop(0.4, '#e59a2c'); gr.addColorStop(1, '#8fa53a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      let s = 9; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), pal = ['#f0d35a', '#d9d86a', '#c94f2e', '#7a9a35', '#efe7c2', '#e07b2a'];
      for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, q = 7 + r() * 9; if (x > w * 0.14 && x < w * 0.4) continue; g.fillStyle = pal[Math.floor(r() * pal.length)]; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - q * 0.3, y - q * 0.3, q * 0.3, 0, 7); g.fill(); }
      g.fillStyle = '#f7f4e8'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'FRESH JUICE', w * 0.24, 44, '900'); g.fillText('FRESH JUICE', w * 0.27, h / 2 + 2);
    }),
    foodMural: A.add(1500, 124, (g, w, h) => { // white printed band over the counters: pencil sketches and lines of small print, long faded
      g.fillStyle = '#e9e6de'; g.fillRect(0, 0, w, h); let s = 17; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      g.lineWidth = 1.5; for (let i = 0; i < 34; i++) { const x = (i + r()) * (w / 34), y = h * (0.45 + r() * 0.4), q = 8 + r() * 13; g.strokeStyle = `rgba(90,88,84,${0.16 + r() * 0.26})`; g.beginPath(); g.arc(x, y - q, q * 0.45, 0, 7); g.moveTo(x, y - q * 0.5); g.lineTo(x - q * 0.2, y + q * 0.7); g.moveTo(x, y - q * 0.5); g.lineTo(x + q * 0.7, y); g.moveTo(x, y); g.lineTo(x + q * 0.4, y + q * 0.8); g.stroke(); }
      g.fillStyle = 'rgba(70,68,66,.5)'; for (const [x, y] of [[0.12, 0.2], [0.47, 0.16], [0.78, 0.24]]) for (let l = 0; l < 2; l++) { let u = w * x; for (let k = 0; k < 9; k++) { const q = 10 + r() * 34; g.fillRect(u, h * y + l * 14, q, 5); u += q + 7; } }
      const st = g.createLinearGradient(0, 0, 0, h); st.addColorStop(0, 'rgba(90,80,66,.22)'); st.addColorStop(0.3, 'rgba(90,80,66,0)'); g.fillStyle = st; g.fillRect(0, 0, w, h);
    }),
    pie: plate(300, 70, '#23272b', '#e9b52c', [['PIE R CUBE', 0.53, 0.62]]),
    gblock: A.add(260, 190, (g, w, h) => { // laminated sheet: blue border, black type, long red arrow (2021 walk)
      g.fillStyle = '#eef0f2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2c4796'; g.lineWidth = 7; g.strokeRect(9, 9, w - 18, h - 18);
      g.fillStyle = '#23262b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fit(g, 'G - Block', w * 0.6, h * 0.25, '700'); g.fillText('G - Block', w * 0.5, h * 0.27); fit(g, 'Dept. of S & H', w * 0.84, h * 0.22, '700'); g.fillText('Dept. of S & H', w * 0.5, h * 0.53);
      g.fillStyle = '#c33a4a'; g.beginPath(); for (const [x, y] of [[0.09, 0.79], [0.27, 0.69], [0.24, 0.755], [0.9, 0.74], [0.9, 0.84], [0.24, 0.825], [0.27, 0.89]]) g.lineTo(w * x, h * y); g.closePath(); g.fill();
    }),
    fblock: plate(220, 102, '#1f3f7a', '#f4f5f7', [['ಎಫ್ - ಬ್ಲಾಕ್', 0.3, 0.33, KN], ['F - BLOCK', 0.72, 0.36]]),
    gateOut: A.add(110, 90, (g, w, h) => { g.fillStyle = '#eceae3'; g.fillRect(0, 0, w, h); g.fillStyle = '#22262b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 24px ${KN}`; g.fillText('ಹೊರಗೆ', w / 2, 26); g.font = `800 34px ${SANS}`; g.fillText('OUT', w / 2, 63); }),
    noEntry: plate(200, 110, '#efece6', '#b3261e', [['STRICTLY', 0.2, 0.2], ['NO ENTRY FOR', 0.46, 0.2], ['VISITORS', 0.74, 0.24]]),
    // teardrop arches painted along the low walls of the open-air theatre (2026 walk-through 3:30): eight, repeated
    arches: A.add(1024, 128, (g, w, h) => {
      g.fillStyle = '#e8e6df'; g.fillRect(0, 0, w, h);
      const pal = ['#c0392b', '#e5a823', '#3f9b5c', '#1f7a78', '#7b3f8c', '#cf5a4a', '#dd8a2a', '#2c6f9b'], n = 8, p = w / n;
      for (let i = 0; i < n; i++) {
        const x = p * (i + 0.5), a = p * 0.36, y0 = h * 0.98, yt = h * 0.12;
        const drop = (k: number) => { g.beginPath(); g.moveTo(x, yt + (y0 - yt) * (1 - k) * 0.45); g.bezierCurveTo(x + a * k * 0.55, h * 0.36, x + a * k, h * 0.5, x + a * k, h * 0.74); g.lineTo(x + a * k * 0.82, y0); g.lineTo(x - a * k * 0.82, y0); g.lineTo(x - a * k, h * 0.74); g.bezierCurveTo(x - a * k, h * 0.5, x - a * k * 0.55, h * 0.36, x, yt + (y0 - yt) * (1 - k) * 0.45); g.closePath(); };
        g.fillStyle = pal[i]; drop(1); g.fill();
        g.strokeStyle = '#f1efe8'; g.lineWidth = 3; drop(0.74); g.stroke();
        g.lineWidth = 2.5; for (const dy of [0.42, 0.52]) { g.beginPath(); g.moveTo(x - 9, h * dy + 6); g.lineTo(x, h * dy); g.lineTo(x + 9, h * dy + 6); g.stroke(); }
        g.beginPath(); g.arc(x, h * 0.72, 7, 0, 7); g.stroke();
      }
    }),
  };
}
