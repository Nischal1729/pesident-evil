import * as THREE from 'three';

/** [u0, v bottom, u1, v top] in the atlas below. */
export type DecalRect = [number, number, number, number];
type G = CanvasRenderingContext2D;
const SANS = 'Arial, Helvetica, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';

/** Small repeatable random numbers: the pictures are the same on every machine. */
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const fit = (g: G, t: string, w: number, px: number, font: string) => { let s = px; do { g.font = font.replace('$', String(s)); s -= 1; } while (g.measureText(t).width > w && s > 6); };

/**
 * Everything painted or printed on the BE block's 13th floor in one atlas (the originals: 2021 walk 5:08–6:58): the lit plan
 * of the floor, the galaxy letters, the sketches of Bengaluru, the world mural, the spiral of numbers, the mountains behind
 * the throne of pens, plates and notices. All drawn here.
 */
export function topDecals() {
  const W = 2048, H = 1536, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const at = (x: number, y: number, w: number, h: number, draw: (g: G, w: number, h: number) => void): DecalRect => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(g, w, h); g.restore();
    return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
  };
  const text = (c: G, t: string, x: number, y: number, px: number, color: string, font = `700 $px ${SANS}`, al: CanvasTextAlign = 'center', max = 1e4) => { c.fillStyle = color; c.textAlign = al; c.textBaseline = 'middle'; fit(c, t, max, px, font); c.fillText(t, x, y); };
  const plate = (x: number, y: number, w: number, h: number, t: string, bg: string, fg: string, sub = '') => at(x, y, w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); text(c, t, w / 2, sub ? h * 0.4 : h / 2 + 1, h * (sub ? 0.5 : 0.62), fg, undefined, undefined, w * 0.92); if (sub) text(c, sub, w / 2, h * 0.78, h * 0.22, fg, `500 $px ${SANS}`, undefined, w * 0.92); });

  // four letters: once as plain dark blocks (the depth), once with the galaxy on them
  const letters = (c: G, w: number, h: number) => { c.font = `900 ${h * 1.28}px "Arial Black", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 7; 'PESU'.split('').forEach((t, i) => { const x = w * (0.125 + i * 0.25); c.strokeText(t, x, h * 0.54, w * 0.205); c.fillText(t, x, h * 0.54, w * 0.205); }); };
  const pesuBack = at(0, 0, 1000, 250, (c, w, h) => { c.fillStyle = c.strokeStyle = '#0c100e'; letters(c, w, h); });
  const pesu = at(0, 250, 1000, 250, (c, w, h) => {
    c.fillStyle = c.strokeStyle = '#1b2a26'; letters(c, w, h); c.globalCompositeOperation = 'source-atop';
    const r = rand(11), blob = (x: number, y: number, q: number, t: string) => { const s = c.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, t); s.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h); };
    for (let k = 0; k < 40; k++) blob(r() * w, r() * h, 40 + r() * 100, ['rgba(112,136,150,.34)', 'rgba(60,120,80,.3)', 'rgba(20,34,40,.5)', 'rgba(70,92,112,.34)'][k % 4]);
    for (let k = 0; k < 16; k++) blob(w * 0.5 + r() * w * 0.24, r() * h, 24 + r() * 60, 'rgba(150,160,30,.36)'); // the S burns yellow
    for (const [x, y] of [[0.07, 0.3], [0.3, 0.2], [0.33, 0.72], [0.38, 0.84], [0.28, 0.5]]) blob(w * x, h * y, 46, 'rgba(70,210,110,.42)');
    c.strokeStyle = 'rgba(232,170,40,.85)'; c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(w * 0.56, h * 0.27, 10 + k * 11, 0.3 * k, 3.6 + 0.3 * k); c.stroke(); } blob(w * 0.56, h * 0.27, 34, 'rgba(240,180,60,.7)'); blob(w * 0.67, h * 0.2, 34, 'rgba(240,130,30,.85)');
    c.strokeStyle = 'rgba(190,170,180,.6)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(w * 0.82, h * 0.3, 8 + k * 8, 5 + k * 5, 0.5, 0.5 * k, 4 + 0.5 * k); c.stroke(); }
    for (let k = 0; k < 420; k++) { c.fillStyle = `rgba(240,246,220,${0.3 + r() * 0.7})`; const q = r() < 0.06 ? 3 : 1.4; c.fillRect(r() * w, r() * h, q, q); }
    for (const [x, y, q, t] of [[0.07, 0.68, 13, '#a8a83c'], [0.19, 0.74, 20, '#45576a'], [0.34, 0.2, 9, '#c8c040'], [0.56, 0.84, 13, '#d08a30'], [0.84, 0.76, 15, '#c98238'], [0.87, 0.88, 7, '#b8643a'], [0.78, 0.9, 5, '#d0d0c0']] as [number, number, number, string][]) { c.fillStyle = t; c.beginPath(); c.arc(w * x, h * y, q, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(w * x + q * 0.35, h * y + q * 0.2, q * 0.9, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'source-over';
  });

  // pencil sketches of the city, each with its name
  const sketch = (c: G, x: number, y: number, s: number, kind: number, ink: string) => {
    c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 1.6; c.globalAlpha = 0.85;
    const line = (...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    if (kind === 0) { for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(0, -14, 46 - k * 8, 17 - k * 3.4, 0, 0, 7); c.stroke(); } for (let k = -5; k < 6; k++) line(k * 8.6, 0 - Math.abs(k) * 1.4, k * 8.6, 8 - Math.abs(k) * 2); } // stadium
    else if (kind === 1) { line(-44, 8, 44, 8); line(-44, -4, 44, -4); for (let k = -5; k <= 5; k++) line(k * 8, -4, k * 8, 8); c.fillRect(-16, -12, 32, 8); c.beginPath(); c.arc(0, -12, 11, Math.PI, 0); c.fill(); line(0, -23, 0, -31); for (const k of [-36, 36]) { c.beginPath(); c.arc(k, -4, 5, Math.PI, 0); c.fill(); } } // domed assembly
    else if (kind === 2) { c.fillRect(-36, -8, 72, 16); for (const k of [-36, -12, 12, 36]) { c.fillRect(k - 5, -24, 10, 30); line(k - 6, -24, k, -33, k + 6, -24); } c.globalCompositeOperation = 'destination-out'; for (let k = -3; k < 4; k++) c.fillRect(k * 9 - 2, -2, 4, 7); c.globalCompositeOperation = 'source-over'; } // palace
    else if (kind === 3) { line(-46, 2, 46, -8); line(-46, 6, 46, -4); for (let k = -4; k <= 4; k++) line(k * 10, 2 - k, k * 10, 14); c.fillRect(-30, -12, 52, 9); } // metro on its viaduct
    else if (kind === 4) { for (let k = 0; k < 6; k++) { const q = 34 - k * 5.6; line(-q, 8 - k * 6, q, 8 - k * 6, q - 4, 2 - k * 6, -q + 4, 2 - k * 6, -q, 8 - k * 6); } c.beginPath(); c.arc(0, -30, 4, 0, 7); c.fill(); } // gopura
    else if (kind === 5) { for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(-34 + k * 8.5, -12 - (k % 3) * 5, 9, 0, 7); c.stroke(); } for (const k of [-20, 0, 20]) line(k, 10, k + 2, -6); } // rain trees
    else { c.fillRect(-9, -2, 18, 10); line(-13, 8, 13, 8); c.beginPath(); c.arc(12, 2, 4, -1.5, 1.5); c.stroke(); for (const k of [-4, 1, 5]) line(k, -5, k + 2, -10, k, -14); } // filter coffee
    c.restore();
  };
  const city = at(0, 500, 1560, 156, (c, w, h) => {
    c.fillStyle = '#d6dad4'; c.fillRect(0, 0, w, h);
    const r = rand(5); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(90,96,90,${r() * 0.07})`; c.fillRect(r() * w, r() * h, 2 + r() * 20, 1 + r() * 3); }
    ([['CRICKET GROUND', 0], ['VIDHANA SOUDHA', 1], ['BANGALORE PALACE', 2], ['NAMMA METRO', 3], ['BASAVANAGUDI', 4], ['CUBBON PARK', 5], ['FILTER COFFEE', 6], ['CENTRAL LIBRARY', 1], ['LALBAGH', 5], ['THE OLD TEMPLE', 4]] as [string, number][]).forEach(([t, k], i) => { const x = 78 + (i % 5) * 160, y = i < 5 ? 44 : 112; sketch(c, x, y, 0.95, k, '#2b2d2b'); text(c, t, x, y + 23, 12, '#33352f', `600 $px ${SERIF}`, 'center', 120); });
    text(c, 'A JOURNEY IS BEST MEASURED IN FRIENDS', 1170, 38, 31, '#33352f', `600 $px ${SERIF}`, 'center', 700); text(c, 'RATHER THAN MILES', 1170, 68, 22, '#33352f', `500 $px ${SERIF}`);
    for (let k = 0; k < 5; k++) sketch(c, 890 + k * 140, 118, 0.9, [3, 6, 2, 0, 4][k], ['#2b2d2b', '#9c3b2a', '#2b2d2b', '#3b6a86', '#2b2d2b'][k]);
  });
  const world = at(1000, 0, 1040, 170, (c, w, h) => {
    const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2f86bb'); s.addColorStop(1, '#8cc4dd'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    const r = rand(23), tone = ['#f4e4c2', '#e5673d', '#f1b532', '#d9407a', '#3f6e3b', '#ffffff', '#274a78'];
    for (let k = 0; k < 60; k++) { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 50, 4 + r() * 8, 0, 0, 7); c.fill(); }
    for (let k = 0; k < 24; k++) {
      const x = 40 + (k % 12) * 84 + (k > 11 ? 38 : 0), y = k < 12 ? 62 : 138, q = tone[Math.floor(r() * tone.length)]; c.fillStyle = q; c.strokeStyle = q; c.lineWidth = 3;
      const t = k % 6; c.beginPath();
      if (t === 0) { c.moveTo(x - 30, y + 16); c.lineTo(x, y - 24); c.lineTo(x + 30, y + 16); c.fill(); } // pyramid
      else if (t === 1) { c.moveTo(x - 12, y + 16); c.lineTo(x, y - 40); c.lineTo(x + 12, y + 16); c.stroke(); c.fillRect(x - 9, y - 4, 18, 4); } // iron tower
      else if (t === 2) { for (const e of [-24, -8, 8, 24]) c.fillRect(x + e - 3, y - 14, 6, 30); c.fillRect(x - 32, y - 22, 64, 8); } // gate
      else if (t === 3) { c.arc(x, y - 4, 16, Math.PI, 0); c.fill(); c.fillRect(x - 24, y - 4, 48, 20); for (const e of [-30, 30]) c.fillRect(x + e - 2, y - 26, 4, 42); } // domed tomb
      else if (t === 4) { for (let j = 0; j < 4; j++) { c.beginPath(); c.moveTo(x - 30 + j * 16, y + 14); c.quadraticCurveTo(x - 22 + j * 16, y - 26, x - 6 + j * 16, y + 14); c.fill(); } } // sails
      else { c.moveTo(x - 36, y + 14); c.lineTo(x - 12, y - 16); c.lineTo(x + 4, y + 2); c.lineTo(x + 16, y - 10); c.lineTo(x + 38, y + 14); c.fill(); } // mountains
    }
    c.fillStyle = '#16324c'; c.save(); c.translate(w * 0.5, 24); c.rotate(-0.02); text(c, 'IF NOT NOW, THEN WHEN?', 0, 0, 30, '#16324c', `900 italic $px ${SANS}`); c.restore();
  });

  // the wall behind the throne: a night sky over grey mountains, two golden pens
  const throne = at(1560, 170, 480, 250, (c, w, h) => {
    const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#173944'); s.addColorStop(0.7, '#3c6268'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    const r = rand(3); for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(255,255,255,${r() * 0.8})`; c.fillRect(r() * w, r() * h * 0.5, 1.4, 1.4); } c.strokeStyle = 'rgba(140,230,225,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(286, 28); c.lineTo(320, 14); c.moveTo(150, 40); c.lineTo(168, 33); c.stroke();
    for (const [c0, y0, a] of [['#8b9b99', 128, 34], ['#a9b4af', 152, 26]] as [string, number, number][]) { c.fillStyle = c0; c.beginPath(); c.moveTo(0, h); let y = y0; for (let x = 0; x <= w; x += 24) { y = y0 + Math.sin(x * 0.021 + a) * a * 0.9 + (r() - 0.5) * a; c.lineTo(x, y); } c.lineTo(w, h); c.fill(); }
    ['LIFE IS', 'COMING'].forEach((t, i) => text(c, t, 322, 74 + i * 42, 46, '#f3f3ee', `400 $px ${SERIF}`));
    for (const x of [26, 452]) { c.fillStyle = '#d9a92f'; c.fillRect(x - 4, 60, 8, 120); c.beginPath(); c.moveTo(x - 9, 180); c.lineTo(x + 9, 180); c.lineTo(x, 212); c.fill(); c.fillRect(x - 15, 84, 30, 5); c.fillRect(x - 3, 46, 6, 14); }
  });
  // the plan of the floor on a lit board, planets round it
  const map = at(1000, 170, 560, 320, (c, w, h) => {
    const s = c.createRadialGradient(w * 0.2, 0, 20, w * 0.4, h * 0.4, w * 0.8); s.addColorStop(0, '#1b5fd0'); s.addColorStop(1, '#06276f'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    const r = rand(9); for (let k = 0; k < 120; k++) { c.fillStyle = `rgba(190,220,255,${r() * 0.8})`; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 1.5, 0, 7); c.fill(); }
    for (const [x, y, q, t] of [[62, 14, 40, '#f4dd1f'], [226, 30, 15, '#e8de3e'], [420, 36, 30, '#d98b4e'], [500, 84, 20, '#e8e03a'], [306, 46, 12, '#c9302c'], [520, 30, 11, '#58bfe6']] as [number, number, number, string][]) { c.fillStyle = t; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }
    c.strokeStyle = '#e8d36a'; c.lineWidth = 3; c.beginPath(); c.ellipse(500, 84, 32, 9, 0.3, 0, 7); c.stroke();
    const ox = 250, oy = 276, k = 3.9, X = (q: number) => ox - q * k, R = (s0: number, s1: number, d0: number, d1: number) => c.strokeRect(X(s1), oy - d1 * k, (s1 - s0) * k, (d1 - d0) * k);
    c.strokeStyle = '#dff1ff'; c.lineWidth = 1.6; R(29.5, 39.5, 0, 46); R(-39.5, -29.5, 0, 33); R(9, 25, 24, 45); R(-9, 9, -2, 24); R(-6.3, 6.3, 24, 34.5); R(-25, -9, 24, 33.5); R(-25, -9, 1, 10.5); R(-9, 9, 37, 45); for (const d of [0, 3.4, 6.8]) { R(21, 25, d, d + 3.3); R(9, 13, d, d + 3.3); }
    c.fillStyle = 'rgba(230,243,255,.85)'; for (const [q, d] of [[27.3, 2], [27.3, 37], [-27.3, 2], [-27.3, 27]]) c.fillRect(X(q) - 6, oy - (d + 3.4) * k, 12, 10);
    ([['1407', 17, 34], ['1409', 0, 29], ['1410', -17, 29], ['1408', 0, 11], ['1411', -17, 5.5]] as [string, number, number][]).forEach(([t, q, d]) => text(c, t, X(q), oy - d * k, 11, '#ffffff'));
    text(c, 'SOL SAC', 486, 262, 30, '#ffffff', `800 $px ${SANS}`); text(c, '13th floor', 486, 288, 17, '#cfe6ff', `500 $px ${SANS}`); text(c, 'YOU ARE HERE', X(40.5), oy - 9 * k, 11, '#f4dd1f', undefined, 'right'); c.fillStyle = '#f4dd1f'; c.beginPath(); c.arc(X(27.4), oy - 9 * k, 3.4, 0, 7); c.fill();
  });

  // the spiral of numbers on the white wall
  const spiral = at(0, 656, 700, 400, (c, w, h) => {
    c.strokeStyle = '#15171a'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath();
    for (let t = 0; t <= 1; t += 0.004) { const a = Math.PI * 2.55 * t, q = 168 * Math.exp(-2.35 * t) + 7, x = 330 - Math.cos(a) * q * 0.86 + 62 * t, y = 226 - Math.sin(a) * q + 40 * t; if (t) c.lineTo(x, y); else { c.moveTo(x - 10, h - 42); c.lineTo(x, y); } }
    c.stroke();
    const tone = ['#c22a34', '#2a3b9c', '#1d1f22', '#2f8f8a', '#d9a92f'];
    for (let k = 0; k < 24; k++) { const a = -1.15 + k * 0.1, x = 330 + Math.cos(a) * 190, y = 212 + Math.sin(a) * 176; c.save(); c.translate(x, y); c.rotate(a); text(c, String([1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597, 2584, 4181, 6765, 10946, 17711, 28657, 46368][k]), 0, 0, 13, tone[k % 5], `800 $px ${SANS}`, 'left'); c.restore(); }
    c.save(); c.translate(70, 190); c.rotate(-Math.PI / 2); text(c, 'HOUSE OF SAC', 0, 0, 38, '#15171a', `900 $px ${SANS}`); c.restore();
    text(c, 'MATHEMATICS', 128, h - 24, 22, '#a51f2c', `800 $px ${SANS}`, 'left'); text(c, 'IS THE LANGUAGE OF THE UNIVERSE', 290, h - 24, 18, '#2a3b9c', `700 $px ${SANS}`, 'left');
  });
  const sac = at(700, 656, 420, 76, (c, w, h) => text(c, 'HOUSE OF SAC', w / 2, h / 2, 54, '#15171a', `900 $px ${SANS}`, 'center', w * 0.96));
  // fretwork of the gallery: one cell repeated, cut out
  const fret = at(700, 740, 256, 170, (c, w, h) => { c.strokeStyle = '#eef0ee'; c.lineWidth = 5; for (let x = 0; x <= w; x += 32) for (let y = 0; y <= h; y += 34) { c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x, y - 17); c.lineTo(x + 16, y); c.lineTo(x, y + 17); c.closePath(); c.stroke(); c.strokeRect(x - 6, y - 6, 12, 12); } });
  const ovals = at(960, 740, 256, 200, (c, w, h) => { c.strokeStyle = '#e6e4da'; c.lineWidth = 8; for (let k = -1; k < 5; k++) { c.beginPath(); c.ellipse(k * 64 + 32, h / 2, 30, h / 2 - 12, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(k * 64 + 64, h / 2, 18, h / 2 - 30, 0, 0, 7); c.stroke(); } for (const y of [6, h / 2, h - 6]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const blue = ['P', 'E', 'S', 'U'].map((t, i) => at(1220 + i * 80, 656, 76, 84, (c, w, h) => text(c, t, w / 2, h / 2 + 3, 80, '#2457b0', `900 $px ${SANS}`)));
  const clock = at(1560, 656, 128, 128, (c) => { c.fillStyle = '#16c26a'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#073a20'; c.lineWidth = 4; for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; c.beginPath(); c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); c.lineTo(64 + Math.cos(a) * 55, 64 + Math.sin(a) * 55); c.stroke(); } c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + 26, 64 + 12); c.moveTo(64, 64); c.lineTo(64 - 8, 64 - 42); c.stroke(); });
  const reading = plate(700, 950, 420, 72, 'silent reflections', '#15100d', '#cfc5ae');
  const quiet = [0, 1].map((i) => at(1220 + i * 110, 750, 100, 148, (c, w, h) => { c.fillStyle = i ? '#16324c' : '#e9e7e0'; c.fillRect(0, 0, w, h); c.fillStyle = i ? '#e9e7e0' : '#15171a'; if (!i) { c.beginPath(); c.moveTo(0, 50); c.bezierCurveTo(30, 20, 60, 80, w, 40); c.lineTo(w, 104); c.bezierCurveTo(60, 130, 40, 84, 0, 112); c.fill(); text(c, 'silent', w / 2, 74, 20, '#e9e7e0'); text(c, 'PHONES OFF', w / 2, 132, 12, '#15171a'); } else { text(c, 'READING ROOM', w / 2, 20, 12, '#ffffff', undefined, undefined, 90); for (let k = 0; k < 9; k++) c.fillRect(14, 40 + k * 11, 40 + ((k * 37) % 34), 3); } }));
  const noLift = at(1450, 750, 168, 120, (c, w, h) => { c.fillStyle = '#f1ecdc'; c.fillRect(0, 0, w, h); text(c, 'LIFT NOT WORKING', w / 2, 34, 22, '#a81c14', undefined, undefined, w * 0.9); text(c, 'Use the middle one', w / 2, 66, 15, '#22252a', `500 $px ${SANS}`); text(c, 'opposite', w / 2, 88, 15, '#22252a', `500 $px ${SANS}`); });
  const stairs = at(1630, 790, 190, 132, (c, w, h) => { c.fillStyle = '#b3201a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7f2e6'; c.fillRect(6, 6, w - 12, h - 12); text(c, 'STAIR CLOSED', w / 2, 38, 26, '#b3201a', undefined, undefined, w * 0.88); text(c, 'Gate locked after 6 pm', w / 2, 74, 15, '#22252a', `500 $px ${SANS}`); text(c, 'Key: security, ground floor', w / 2, 98, 13, '#22252a', `500 $px ${SANS}`, undefined, w * 0.9); });
  const menu = at(1850, 430, 190, 280, (c, w, h) => { c.fillStyle = '#20242a'; c.fillRect(0, 0, w, h); text(c, 'TODAY', w / 2, 30, 26, '#f2c14b'); ([['Idli vada', '40'], ['Masala dosa', '50'], ['Lemon rice', '40'], ['Puliyogare', '40'], ['Veg puff', '20'], ['Filter coffee', '15'], ['Chai', '12']]).forEach(([a, b], i) => { text(c, a, 14, 70 + i * 29, 17, '#f1efe6', `500 $px ${SANS}`, 'left'); text(c, b, w - 14, 70 + i * 29, 17, '#f1efe6', undefined, 'right'); }); });
  const doodles = Array.from({ length: 12 }, (_, i) => at((i % 12) * 84, 1290, 80, 80, (c) => {
    const r = rand(40 + i), tone = ['#b4486a', '#4a7fa8', '#c99a4a', '#5f8f68', '#75608a', '#3a444c']; c.fillStyle = '#eeeeea'; c.fillRect(0, 0, 80, 80); c.lineWidth = 2.6; c.lineCap = 'round';
    for (let k = 0; k < 5; k++) { c.strokeStyle = c.fillStyle = tone[Math.floor(r() * tone.length)]; const x = 20 + r() * 40, y = 20 + r() * 40, q = 4 + r() * 9; c.beginPath(); if ((i + k) % 4 === 0) { c.arc(x, y, q, 0, 7); c.fill(); } else if ((i + k) % 4 === 1) { c.moveTo(x - q, y); c.quadraticCurveTo(x, y - q * 2, x + q, y); c.stroke(); } else if ((i + k) % 4 === 2) { for (let j = 0; j < 5; j++) { const a = j * 1.257; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); } else { c.arc(x, y, q, 0.4, 5); c.stroke(); } }
  }));
  // leaves, cut out: a cycad's feather and a fan of palm blades (root on the left)
  const leaf = (c: G, x0: number, y0: number, x1: number, y1: number, w: number, t: string) => { const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; c.fillStyle = t; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx, my + ny, x1, y1); c.quadraticCurveTo(mx - nx, my - ny, x0, y0); c.fill(); };
  const frond = at(1100, 1230, 420, 96, (c, w, h) => { const r = rand(77); for (let k = 0; k < 58; k++) { const f = 0.06 + 0.92 * (k / 58), l = (h * 0.5 - 2) * Math.min(1, 0.45 + f * 2.2) * Math.min(1, (1.03 - f) * 3.2), x = f * w; for (const e of [-1, 1]) leaf(c, x, h / 2, x + l * 0.55, h / 2 + e * l, 2.9, ['#3c6a2c', '#4b7d34', '#335c27', '#5c8c3c'][Math.floor(r() * 4)]); } c.strokeStyle = '#8d9a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w * 0.96, h / 2); c.stroke(); });
  const fan = at(1530, 1230, 300, 200, (c, w, h) => { const r = rand(31); c.strokeStyle = '#5c7a35'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w * 0.34, h / 2); c.stroke(); for (let k = 0; k < 11; k++) { const a = -1.25 + 0.25 * k, l = w * 0.64 * (1 - 0.1 * Math.abs(a)); leaf(c, w * 0.32, h / 2, Math.min(w - 2, w * 0.32 + Math.cos(a) * l), h / 2 + Math.sin(a) * Math.min(l, h * 0.52), 10, ['#5f9a3e', '#4d8a34', '#71a948', '#438030'][Math.floor(r() * 4)]); } });
  const res = {
    doodles, frond, fan,
    pesu, pesuBack, city, world, throne, map, spiral, sac, fret, ovals, blue, clock, reading, quiet, noLift, stairs, menu,
    canteen: plate(0, 1060, 620, 72, 'SOL CANTEEN', '#23282e', '#f1efe6'), sol: plate(0, 1136, 620, 136, 'SOL SAC', '#173944', '#e9f2f0', 'student activity centre  ·  13th floor'),
    stand: plate(640, 1060, 330, 70, '1411  SOL STAND', '#16324c', '#ffffff'), faculty: plate(640, 1136, 330, 70, '1410  FACULTY ZONE', '#16324c', '#ffffff'), wc: plate(980, 1060, 260, 70, 'WASH ROOM', '#16324c', '#ffffff'), kitchen: plate(980, 1136, 260, 70, 'KITCHEN', '#16324c', '#ffffff'),
  };
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { ...res, tex };
}
