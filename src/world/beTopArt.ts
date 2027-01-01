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
  const W = 2048, H = 2048, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const at = (x: number, y: number, w: number, h: number, draw: (g: G, w: number, h: number) => void): DecalRect => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(g, w, h); g.restore();
    return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
  };
  const text = (c: G, t: string, x: number, y: number, px: number, color: string, font = `700 $px ${SANS}`, al: CanvasTextAlign = 'center', max = 1e4) => { c.fillStyle = color; c.textAlign = al; c.textBaseline = 'middle'; fit(c, t, max, px, font); c.fillText(t, x, y); };
  const plate = (x: number, y: number, w: number, h: number, t: string, bg: string, fg: string, sub = '') => at(x, y, w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); text(c, t, w / 2, sub ? h * 0.4 : h / 2 + 1, h * (sub ? 0.5 : 0.62), fg, undefined, undefined, w * 0.92); if (sub) text(c, sub, w / 2, h * 0.78, h * 0.22, fg, `500 $px ${SANS}`, undefined, w * 0.92); });

  // four letters: once as plain dark blocks (the depth), once with the galaxy on them
  const letters = (c: G, w: number, h: number) => {
    c.font = `900 200px "Arial Black", Arial, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = 7;
    'PESU'.split('').forEach((t, i) => { const m = c.measureText(t), bw = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, bh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, lw = w * 0.212, lh = h - 22; c.save(); c.translate(w * (0.125 + i * 0.25) - lw / 2, 11); c.scale(lw / bw, lh / bh); c.translate(m.actualBoundingBoxLeft, m.actualBoundingBoxAscent); c.strokeText(t, 0, 0); c.fillText(t, 0, 0); c.restore(); });
  };
  const pesuBack = at(0, 0, 1000, 250, (c, w, h) => { c.fillStyle = c.strokeStyle = '#0c100e'; letters(c, w, h); });
  const pesu = at(0, 250, 1000, 250, (c, w, h) => {
    c.fillStyle = c.strokeStyle = '#1b2a26'; letters(c, w, h); c.globalCompositeOperation = 'source-atop';
    const r = rand(11), blob = (x: number, y: number, q: number, t: string) => { const s = c.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, t); s.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = s; c.fillRect(0, 0, w, h); };
    for (let k = 0; k < 40; k++) blob(r() * w, r() * h, 40 + r() * 100, ['rgba(122,144,158,.55)', 'rgba(60,120,80,.3)', 'rgba(20,34,40,.5)', 'rgba(70,92,112,.34)'][k % 4]);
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
    else if (kind === 5) { for (const [k, q] of [[-30, 11], [-16, 14], [0, 16], [16, 13], [30, 11]]) { c.fillRect(k - 1.5, -6, 3, 15); c.globalAlpha = 0.5; for (let j = 0; j < 7; j++) { c.beginPath(); c.arc(k + Math.cos(j * 2.4) * q * 0.55, -12 + Math.sin(j * 2.4) * q * 0.5, q * 0.45, 0, 7); c.fill(); } c.globalAlpha = 0.85; } line(-42, 9, 42, 9); } // rain trees
    else if (kind === 7) { c.globalAlpha = 0.35; for (const [a, b, e] of [[-46, -18, 20], [-20, -28, 46], [4, -14, 48]]) { c.beginPath(); c.moveTo(a, 8); c.quadraticCurveTo((a + e) / 2, b * 2, e, 8); c.fill(); c.stroke(); } c.globalAlpha = 0.85; for (let k = 0; k < 9; k++) line(-40 + k * 10, 8, -36 + k * 10, 2 - (k % 3) * 4); } // hills
    else if (kind === 8) { c.fillRect(-26, -20, 7, 28); c.fillRect(19, -20, 7, 28); c.fillRect(-31, -27, 62, 7); c.beginPath(); c.arc(0, -27, 9, Math.PI, 0); c.fill(); c.beginPath(); c.arc(0, -4, 16, Math.PI, 0); c.stroke(); line(-16, -4, -16, 8); line(16, -4, 16, 8); } // gateway
    else if (kind === 9) { c.beginPath(); c.moveTo(-22, 2); c.lineTo(-20, -16); c.lineTo(8, -18); c.lineTo(20, -4); c.lineTo(22, 4); c.lineTo(-22, 4); c.closePath(); c.stroke(); c.globalAlpha = 0.5; c.fillRect(-20, -16, 28, 6); c.globalAlpha = 0.85; line(-22, -3, 20, -3); for (const k of [-13, 15]) { c.beginPath(); c.arc(k, 6, 5, 0, 7); c.fill(); } } // auto rickshaw
    else if (kind === 10) { line(-44, 8, 44, 8); for (let k = 0; k < 5; k++) line(-40 + k * 18, 8 + k, -22 + k * 18, 6 + k); c.beginPath(); c.moveTo(-20, 4); c.quadraticCurveTo(0, 14, 24, 4); c.closePath(); c.fill(); line(2, 4, 2, -24); c.beginPath(); c.moveTo(4, -22); c.lineTo(20, 0); c.lineTo(4, 0); c.closePath(); c.stroke(); } // boat on the lake
    else { c.fillRect(-9, -2, 18, 10); line(-13, 8, 13, 8); c.beginPath(); c.arc(12, 2, 4, -1.5, 1.5); c.stroke(); for (const k of [-4, 1, 5]) line(k, -5, k + 2, -10, k, -14); } // filter coffee
    c.restore();
  };
  const scribble = (c: G, r: () => number, x: number, y: number, w: number, n: number) => { c.fillStyle = 'rgba(50,52,48,.5)'; for (let k = 0; k < n; k++) for (let q = 0, l = w * (0.7 + r() * 0.3); q < l;) { const d = 2 + r() * 6; c.fillRect(x - w / 2 + q, y + k * 4, d, 1); q += d + 2; } };
  const city = at(0, 1540, 2048, 240, (c, w, h) => {
    c.fillStyle = '#d3d7d0'; c.fillRect(0, 0, w, h);
    const r = rand(5); for (let k = 0; k < 1400; k++) { c.fillStyle = `rgba(90,96,90,${r() * 0.06})`; c.fillRect(r() * w, r() * h, 2 + r() * 24, 1 + r() * 3); }
    // left half: two uneven rows of ink drawings with a few lines of writing under each; right half: smaller ones under the sentence
    const big: [string, number][] = [['Cricket Ground', 0], ['Bangalore Palace', 2], ['Namma Metro', 3], ['Basavanagudi', 4], ['Cubbon Park', 5], ['The Old Gate', 8], ['Vidhana Soudha', 1], ['Nandi Hills', 7], ['Town Hall', 1], ['Filter Coffee', 6], ['Lalbagh', 5], ['The High Court', 2]], small: [string, number][] = [['Ulsoor Lake', 10], ['Majestic', 3], ['Meter Haaki', 9], ['Malleshwaram', 4], ['Savandurga', 7], ['One By Two', 6], ['Hesaraghatta', 10], ['Sankey Tank', 5], ['Central Library', 1]];
    const draw = (x: number, y: number, k: number, q: number, t: string, ink = '#232523') => { const b = c.createRadialGradient(x, y, 4, x, y, 52 * q); b.addColorStop(0, 'rgba(60,62,58,.34)'); b.addColorStop(1, 'rgba(60,62,58,0)'); c.fillStyle = b; c.fillRect(x - 60 * q, y - 40 * q, 120 * q, 80 * q); sketch(c, x, y, q, k, ink); sketch(c, x + 1, y + 1, q, k, ink); text(c, t, x, y + 19 * q, 13, '#2c2e2a', `italic 700 $px ${SERIF}`, 'center', 150); scribble(c, r, x, y + 19 * q + 9, 74, 3); };
    for (let i = 0; i < 12; i++) draw(74 + (i % 6) * 142 + (r() - 0.5) * 30, (i < 6 ? 58 : 168) + (r() - 0.5) * 22, big[i][1], 1.15 + r() * 0.35, big[i][0]);
    c.save(); c.translate(1420, 46); c.rotate(0.012); text(c, 'A JOURNEY IS BEST MEASURED IN FRIENDS', 0, 0, 40, '#232523', `italic 600 $px ${SERIF}`, 'center', 980); text(c, 'RATHER THAN MILES', 420, 36, 24, '#232523', `italic 600 $px ${SERIF}`, 'center', 300); c.restore();
    for (let i = 0; i < 9; i++) draw(930 + i * 126 + (r() - 0.5) * 24, (i % 2 ? 190 : 122) + (r() - 0.5) * 8, small[i][1], 0.95 + r() * 0.3, small[i][0]);
    // the few spots of colour: a dancer's mask, a lamp, a flower seller, a bus
    { const x = 1620, y = 128; for (const [q, t] of [[30, '#a3272f'], [22, '#c9402f'], [13, '#e0a24a']] as [number, string][]) { c.fillStyle = t; c.beginPath(); c.ellipse(x, y, q * 0.8, q * 1.2, 0, 0, 7); c.fill(); } c.fillStyle = '#2f4f9a'; c.beginPath(); c.moveTo(x - 20, y - 30); c.lineTo(x, y - 54); c.lineTo(x + 20, y - 30); c.fill(); c.fillStyle = '#1c1c1c'; for (const e of [-6, 6]) c.fillRect(x + e - 2, y - 5, 4, 4); c.fillRect(x - 6, y + 8, 12, 2); }
    for (const [x, y, t] of [[560, 112, '#c96a2a'], [840, 196, '#b23a2c'], [1010, 206, '#3a78a8'], [1300, 176, '#c9802a'], [1950, 200, '#3a8a6a']] as [number, number, string][]) { c.fillStyle = t; c.globalAlpha = 0.8; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.fillRect(x - 10, y + 6, 20, 8); c.globalAlpha = 1; }
  });
  const world = at(0, 1790, 1240, 236, (c, w, h) => {
    const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2f86bb'); s.addColorStop(1, '#8cc4dd'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    const r = rand(23), tone = ['#f4e4c2', '#e5673d', '#f1b532', '#d9407a', '#3f6e3b', '#ffffff', '#274a78'];
    for (let k = 0; k < 60; k++) { c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(r() * w, r() * h, 20 + r() * 50, 4 + r() * 8, 0, 0, 7); c.fill(); }
    // three crowded rows of sights, each with a dark outline and a name
    const shape = (x: number, y: number, t: number, q: string) => {
      c.fillStyle = q; c.strokeStyle = '#1d3346'; c.lineWidth = 2; c.lineJoin = 'round'; const fs = () => { c.fill(); c.stroke(); }, box = (a: number, b: number, e: number, f: number) => { c.beginPath(); c.rect(x + a, y + b, e, f); fs(); };
      c.beginPath();
      if (t === 0) { c.moveTo(x - 32, y + 16); c.lineTo(x, y - 24); c.lineTo(x + 32, y + 16); c.closePath(); fs(); c.beginPath(); c.moveTo(x, y - 24); c.lineTo(x + 8, y + 16); c.stroke(); } // pyramid
      else if (t === 1) { c.moveTo(x - 14, y + 16); c.quadraticCurveTo(x - 2, y - 4, x, y - 38); c.quadraticCurveTo(x + 2, y - 4, x + 14, y + 16); c.lineTo(x + 7, y + 16); c.lineTo(x, y + 2); c.lineTo(x - 7, y + 16); c.closePath(); fs(); } // iron tower
      else if (t === 2) { for (const e of [-26, -10, 6, 22]) box(e - 2, -12, 7, 28); box(-34, -22, 68, 9); c.beginPath(); c.moveTo(x - 34, y - 22); c.lineTo(x, y - 34); c.lineTo(x + 34, y - 22); c.closePath(); fs(); } // temple front
      else if (t === 3) { box(-26, -4, 52, 20); c.beginPath(); c.arc(x, y - 4, 15, Math.PI, 0); c.closePath(); fs(); for (const e of [-33, 29]) box(e, -26, 4, 42); } // domed tomb
      else if (t === 4) { for (let j = 0; j < 4; j++) { c.beginPath(); c.moveTo(x - 32 + j * 16, y + 14); c.quadraticCurveTo(x - 24 + j * 16, y - 28, x - 6 + j * 16, y + 14); c.closePath(); fs(); } } // sails
      else if (t === 5) { c.moveTo(x - 38, y + 14); c.lineTo(x - 12, y - 18); c.lineTo(x + 4, y + 2); c.lineTo(x + 16, y - 10); c.lineTo(x + 38, y + 14); c.closePath(); fs(); } // mountains
      else if (t === 6) { for (let j = 0; j < 5; j++) { const a = (j / 5) * 6.283; c.beginPath(); c.arc(x + Math.cos(a) * 10, y + Math.sin(a) * 10, 9, 0, 7); fs(); } c.fillStyle = '#f1b532'; c.beginPath(); c.arc(x, y, 7, 0, 7); fs(); } // flower
      else { for (let j = 0; j < 4; j++) box(-24 + j * 5, 8 - j * 9, 48 - j * 10, 8); } // pagoda
    };
    for (let k = 0; k < 42; k++) { const row = Math.floor(k / 14), x = 48 + (k % 14) * 88 + (row % 2) * 30 + (r() - 0.5) * 12, y = 74 + row * 62 + (r() - 0.5) * 8; if (x > w - 30) continue; shape(x, y, [0, 1, 2, 3, 4, 5, 6, 7][Math.floor(r() * 8)], tone[Math.floor(r() * tone.length)]); c.fillStyle = 'rgba(18,40,62,.65)'; for (let q = -18; q < 16; q += 7) c.fillRect(x + q, y + 20, 5, 2); }
    c.fillStyle = '#16324c'; c.save(); c.translate(w * 0.5, 22); c.rotate(-0.012); text(c, 'IF NOT NOW, THEN WHEN?', 0, 0, 38, '#16324c', `900 italic $px ${SANS}`); c.restore();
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
  const noLift = at(1450, 790, 168, 120, (c, w, h) => { c.fillStyle = '#f1ecdc'; c.fillRect(0, 0, w, h); text(c, 'LIFT NOT WORKING', w / 2, 34, 22, '#a81c14', undefined, undefined, w * 0.9); text(c, 'Use the middle one', w / 2, 66, 15, '#22252a', `500 $px ${SANS}`); text(c, 'opposite', w / 2, 88, 15, '#22252a', `500 $px ${SANS}`); });
  const stairs = at(1630, 790, 190, 132, (c, w, h) => { c.fillStyle = '#b3201a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7f2e6'; c.fillRect(6, 6, w - 12, h - 12); text(c, 'STAIR CLOSED', w / 2, 38, 26, '#b3201a', undefined, undefined, w * 0.88); text(c, 'Gate locked after 6 pm', w / 2, 74, 15, '#22252a', `500 $px ${SANS}`); text(c, 'Key: security, ground floor', w / 2, 98, 13, '#22252a', `500 $px ${SANS}`, undefined, w * 0.9); });
  const menu = at(1850, 430, 190, 280, (c, w, h) => { c.fillStyle = '#20242a'; c.fillRect(0, 0, w, h); text(c, 'TODAY', w / 2, 30, 26, '#f2c14b'); ([['Idli vada', '40'], ['Masala dosa', '50'], ['Lemon rice', '40'], ['Puliyogare', '40'], ['Veg puff', '20'], ['Filter coffee', '15'], ['Chai', '12']]).forEach(([a, b], i) => { text(c, a, 14, 70 + i * 29, 17, '#f1efe6', `500 $px ${SANS}`, 'left'); text(c, b, w - 14, 70 + i * 29, 17, '#f1efe6', undefined, 'right'); }); });
  const doodles = Array.from({ length: 12 }, (_, i) => at((i % 12) * 84, 1290, 80, 80, (c) => {
    const r = rand(40 + i), tone = ['#b4486a', '#4a7fa8', '#c99a4a', '#5f8f68', '#75608a', '#3a444c']; c.fillStyle = '#eeeeea'; c.fillRect(0, 0, 80, 80); c.lineWidth = 2.6; c.lineCap = 'round';
    for (let k = 0; k < 5; k++) { c.strokeStyle = c.fillStyle = tone[Math.floor(r() * tone.length)]; const x = 20 + r() * 40, y = 20 + r() * 40, q = 4 + r() * 9; c.beginPath(); if ((i + k) % 4 === 0) { c.arc(x, y, q, 0, 7); c.fill(); } else if ((i + k) % 4 === 1) { c.moveTo(x - q, y); c.quadraticCurveTo(x, y - q * 2, x + q, y); c.stroke(); } else if ((i + k) % 4 === 2) { for (let j = 0; j < 5; j++) { const a = j * 1.257; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); } else { c.arc(x, y, q, 0.4, 5); c.stroke(); } }
  }));
  // leaves, cut out: a cycad's feather and a fan of palm blades (root on the left)
  const leaf = (c: G, x0: number, y0: number, x1: number, y1: number, w: number, t: string) => { const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; c.fillStyle = t; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx + nx, my + ny, x1, y1); c.quadraticCurveTo(mx - nx, my - ny, x0, y0); c.fill(); };
  const frond = at(1100, 1230, 420, 96, (c, w, h) => { const r = rand(77); for (let k = 0; k < 58; k++) { const f = 0.06 + 0.92 * (k / 58), l = (h * 0.5 - 2) * Math.min(1, 0.45 + f * 2.2) * Math.min(1, (1.03 - f) * 3.2), x = f * w; for (const e of [-1, 1]) leaf(c, x, h / 2, x + l * 0.55, h / 2 + e * l, 2.9, ['#2c5522', '#386529', '#25491d', '#447430'][Math.floor(r() * 4)]); } c.strokeStyle = '#8d9a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w * 0.96, h / 2); c.stroke(); });
  const fan = at(1530, 1230, 300, 200, (c, w, h) => { const r = rand(31); c.strokeStyle = '#5c7a35'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w * 0.34, h / 2); c.stroke(); for (let k = 0; k < 11; k++) { const a = -1.25 + 0.25 * k, l = w * 0.64 * (1 - 0.1 * Math.abs(a)); leaf(c, w * 0.32, h / 2, Math.min(w - 2, w * 0.32 + Math.cos(a) * l), h / 2 + Math.sin(a) * Math.min(l, h * 0.52), 10, ['#5f9a3e', '#4d8a34', '#71a948', '#438030'][Math.floor(r() * 4)]); } });
  // one stamped plate of the reading room's ceiling
  const stamp = at(1260, 1790, 120, 120, (c, w) => { c.fillStyle = '#e3dcc8'; c.fillRect(0, 0, w, w); const ring = (q: number, a: string, b: string) => { c.lineWidth = 3; c.strokeStyle = a; c.beginPath(); c.arc(w / 2 - 1, w / 2 - 1, q, 2.4, 5.5); c.stroke(); c.strokeStyle = b; c.beginPath(); c.arc(w / 2 + 1, w / 2 + 1, q, -0.8, 2.4); c.stroke(); }; c.strokeStyle = '#b9b09a'; c.lineWidth = 3; c.strokeRect(1, 1, w - 2, w - 2); c.strokeStyle = '#f4eee0'; c.strokeRect(5, 5, w - 10, w - 10); ring(36, '#f8f3e6', '#a79d86'); ring(25, '#a79d86', '#f8f3e6'); ring(11, '#f8f3e6', '#a79d86'); for (const e of [18, w - 18]) for (const f of [18, w - 18]) { c.fillStyle = '#b9b09a'; c.beginPath(); c.arc(e + 1, f + 1, 6, 0, 7); c.fill(); c.fillStyle = '#f4eee0'; c.beginPath(); c.arc(e - 1, f - 1, 5, 0, 7); c.fill(); } });
  const res = {
    doodles, frond, fan, stamp,
    pesu, pesuBack, city, world, throne, map, spiral, sac, fret, ovals, blue, clock, reading, quiet, noLift, stairs, menu,
    canteen: plate(0, 1060, 620, 72, 'SOL CANTEEN', '#23282e', '#f1efe6'), sol: plate(0, 1136, 620, 136, 'SOL SAC', '#173944', '#e9f2f0', 'student activity centre  ·  13th floor'),
    stand: plate(640, 1060, 330, 70, '1411  SOL STAND', '#16324c', '#ffffff'), faculty: plate(640, 1136, 330, 70, '1410  FACULTY ZONE', '#16324c', '#ffffff'), wc: plate(980, 1060, 260, 70, 'WASH ROOM', '#16324c', '#ffffff'), kitchen: plate(980, 1136, 260, 70, 'KITCHEN', '#16324c', '#ffffff'),
  };
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { ...res, tex };
}
