import * as THREE from 'three';
import { operaPhoto } from './operaPhotos';

/** [u0, v bottom, u1, v top] in the atlas below. */
export type DecalRect = [number, number, number, number];
type G = CanvasRenderingContext2D;
const SANS = 'Arial, Helvetica, sans-serif', KAN = '"Noto Sans Kannada", "Kannada Sangam MN", "Nirmala UI", Arial, sans-serif';
const rand = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/**
 * Everything printed or painted in the Opera House, drawn here: the silver band round the stage with its medallions (seat
 * maker's film 1:16, 2:37), the slide on the LED wall, plates of doors and rows, posters, the passage's screens.
 */
export function operaDecals() {
  const W = 2048, H = 2048, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const at = (x: number, y: number, w: number, h: number, draw: (g: G, w: number, h: number) => void): DecalRect => {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); draw(g, w, h); g.restore();
    return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
  };
  const text = (c: G, t: string, x: number, y: number, px: number, color: string, o: { w?: number; al?: CanvasTextAlign; f?: string; max?: number } = {}) => {
    let s = px; do { c.font = `${o.w ?? 700} ${s}px ${o.f ?? SANS}`; s -= 1; } while (o.max && c.measureText(t).width > o.max && s > 6);
    c.fillStyle = color; c.textAlign = o.al ?? 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y);
  };

  // ---- the band: brushed silver, a fine lattice of rings, medallions; the name at its left end, in Kannada at the right
  const silver = (c: G, w: number, h: number, seed: number) => {
    const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#8d8a84'); l.addColorStop(0.5, '#b4b0a8'); l.addColorStop(1, '#85817a'); c.fillStyle = l; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(52,46,40,.34)'; c.lineWidth = 1.4; const r = rand(seed);
    for (let x = 0; x < w + 24; x += 22) for (let y = 0; y < h + 24; y += 22) { c.beginPath(); c.arc(x + ((y / 22) % 2) * 11, y, 9, 0, 7); c.stroke(); if (r() < 0.3) { c.beginPath(); c.arc(x + ((y / 22) % 2) * 11, y, 4, 0, 7); c.stroke(); } }
  };
  const medal = (c: G, x: number, y: number, q: number, kind: number) => {
    c.save(); c.translate(x, y); c.fillStyle = '#3d362f'; c.beginPath(); c.arc(0, 0, q, 0, 7); c.fill(); c.fillStyle = '#c3beb4'; c.beginPath(); c.arc(0, 0, q * 0.86, 0, 7); c.fill();
    c.fillStyle = c.strokeStyle = '#4a4138'; c.lineWidth = Math.max(1, q * 0.07); const n = [8, 12, 6, 16][kind % 4];
    for (let k = 0; k < n; k++) { c.save(); c.rotate((k / n) * Math.PI * 2); c.beginPath(); c.ellipse(0, -q * 0.52, q * 0.11, q * 0.27, 0, 0, 7); c.fill(); c.restore(); }
    c.beginPath(); c.arc(0, 0, q * 0.2, 0, 7); c.stroke(); c.restore();
  };
  const top = at(0, 0, 2048, 78, (c, w, h) => {
    silver(c, w, h, 5); const r = rand(23);
    for (let k = 0; k < 24; k++) { const x = 300 + k * 64 + r() * 18; if (Math.abs(x - w / 2) > 60 && x < w - 340) medal(c, x, h * (0.3 + r() * 0.42), 9 + r() * 11, k); }
    c.lineWidth = 9; c.strokeStyle = '#2d2722'; c.beginPath(); c.arc(w / 2, h / 2, 29, 0, 7); c.stroke(); medal(c, w / 2, h / 2, 21, 1);
    text(c, 'PESU', 22, h / 2 + 3, 72, '#231d18', { w: 900, al: 'left' }); text(c, 'ಪಿಇಎಸ್ ಯು', w - 26, h / 2 + 2, 52, '#231d18', { w: 700, al: 'right', f: KAN, max: 290 });
  });
  const side = at(0, 82, 78, 730, (c, w, h) => { silver(c, w, h, 9); const r = rand(71); for (let k = 0; k < 15; k++) medal(c, w * (0.3 + r() * 0.42), 24 + k * 48 + r() * 12, 9 + r() * 13, k); });

  // ---- plates
  const plate = (x: number, y: number, w: number, h: number, t: string, sub = '', bg = '#1f3f8f', fg = '#ffffff') => at(x, y, w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8); text(c, t, w / 2, sub ? h * 0.38 : h / 2 + 1, h * (sub ? 0.42 : 0.56), fg, { max: w - 24 }); if (sub) text(c, sub, w / 2, h * 0.74, h * 0.24, fg, { w: 400, max: w - 24 }); });
  const stallsL = plate(1104, 82, 300, 84, 'STALLS', 'rows A – P   ·   left'), stallsR = plate(1408, 82, 300, 84, 'STALLS', 'rows A – P   ·   right');
  const bal1 = plate(1104, 170, 300, 84, 'BALCONY 1', 'rows A – H'), bal2 = plate(1408, 170, 300, 84, 'BALCONY 2', 'rows A – F');
  const backstage = plate(1104, 258, 300, 66, 'BACKSTAGE', 'performers and crew only', '#3a3d42'), booth = plate(1408, 258, 300, 66, 'CONTROL ROOM', 'please knock. then wait.', '#3a3d42');
  const green = plate(1104, 328, 300, 66, 'GREEN ROOM', '', '#2d6b46'), stores = plate(1408, 328, 300, 66, 'STAGE STORES', '', '#3a3d42');
  const exit = at(1712, 82, 200, 84, (c, w, h) => { c.fillStyle = '#0f7a3c'; c.fillRect(0, 0, w, h); text(c, 'EXIT', w * 0.62, h / 2 + 2, 52, '#eafff1', { w: 800 }); c.fillStyle = '#eafff1'; c.beginPath(); c.moveTo(18, h / 2); c.lineTo(46, h / 2 - 20); c.lineTo(46, h / 2 - 8); c.lineTo(66, h / 2 - 8); c.lineTo(66, h / 2 + 8); c.lineTo(46, h / 2 + 8); c.lineTo(46, h / 2 + 20); c.fill(); });
  const name = at(1104, 398, 804, 120, (c, w, h) => { c.fillStyle = '#e9e4d8'; c.fillRect(0, 0, w, h); text(c, 'PESU OPERA HOUSE', w / 2, h * 0.42, 66, '#2a241c', { w: 800, max: w - 60 }); text(c, 'ಪಿಇಎಸ್ ಯು ಒಪೆರಾ ಹೌಸ್', w / 2, h * 0.8, 30, '#5b5040', { w: 600, f: KAN }); });
  const law = plate(1104, 522, 300, 78, 'WAITING ROOM', 'visitors · Faculty of Law', '#1f3f8f'), tickets = plate(1408, 522, 300, 78, 'PASSES', 'one per family member', '#8b1f26');
  const notice = at(1712, 170, 200, 224, (c, w, h) => { c.fillStyle = '#f3f0e6'; c.fillRect(0, 0, w, h); c.fillStyle = '#8b1f26'; c.fillRect(0, 0, w, 40); text(c, 'HOUSE RULES', w / 2, 21, 22, '#fff'); ['No food or drink', 'except the free cans.', '', 'Phones silent.', 'Nobody leaves before', 'the vote of thanks.', '', 'Lights stay dimmed', 'between items.'].forEach((t, i) => text(c, t, w / 2, 60 + i * 18, 15, '#2c2822', { w: 400 })); });

  // ---- posters in the foyers
  const poster = (x: number, n: number, a: string, b: string, t: string[], sub: string) => at(x, 820, 300, 430, (c, w, h) => {
    const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, a); l.addColorStop(1, b); c.fillStyle = l; c.fillRect(0, 0, w, h); const r = rand(40 + n); c.globalAlpha = 0.85;
    if (n === 0) { c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(w / 2, 170, 78, 0, 7); c.fill(); c.fillStyle = '#1d1030'; for (let k = 0; k < 5; k++) { const q = 60 + k * 45; c.beginPath(); c.arc(q, 216, 13, 0, 7); c.fill(); c.beginPath(); c.moveTo(q - 20, 300); c.lineTo(q, 226); c.lineTo(q + 20, 300); c.fill(); c.lineWidth = 5; c.strokeStyle = '#1d1030'; c.beginPath(); c.moveTo(q - 26, 200 + (k % 2) * 20); c.lineTo(q, 240); c.lineTo(q + 26, 190 + (k % 2) * 24); c.stroke(); } }
    else if (n === 1) { c.strokeStyle = '#fff'; c.lineWidth = 3; for (let k = 0; k < 6; k++) { c.beginPath(); for (let q = 0; q <= w; q += 6) c.lineTo(q, 180 + k * 15 + Math.sin(q * 0.03 + k * 0.5) * 30); c.stroke(); } c.fillStyle = '#fff'; for (let k = 0; k < 11; k++) { const q = 30 + r() * 240, e = 150 + r() * 130; c.beginPath(); c.ellipse(q, e, 9, 6.5, -0.4, 0, 7); c.fill(); c.fillRect(q + 6, e - 40, 3, 40); } }
    else if (n === 2) { c.fillStyle = '#efe7d2'; for (const k of [0, 1]) { c.save(); c.translate(105 + k * 92, 205); c.rotate(k ? 0.16 : -0.16); c.beginPath(); c.ellipse(0, 0, 46, 62, 0, 0, 7); c.fill(); c.fillStyle = '#26131a'; for (const e of [-17, 17]) { c.beginPath(); c.ellipse(e, -14, 9, 5, 0, 0, 7); c.fill(); } c.lineWidth = 6; c.strokeStyle = '#26131a'; c.beginPath(); k ? c.arc(0, 40, 20, Math.PI * 1.15, Math.PI * 1.85) : c.arc(0, 14, 20, Math.PI * 0.15, Math.PI * 0.85); c.stroke(); c.restore(); c.fillStyle = '#efe7d2'; } }
    else { c.fillStyle = '#ffffff'; for (let k = 0; k < 60; k++) c.fillRect(r() * w, 90 + r() * 220, 2, 2); c.strokeStyle = '#ffd94d'; c.lineWidth = 4; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(w / 2, 200, 40 + k * 24, 16 + k * 10, 0.5, 0, 7); c.stroke(); } }
    c.globalAlpha = 1; t.forEach((q, i) => text(c, q, w / 2, 40 + i * 34, 31, '#ffffff', { w: 900, max: w - 30 })); text(c, sub, w / 2, h - 46, 19, '#ffffff', { w: 600, max: w - 30 }); text(c, 'The Opera House, GJB', w / 2, h - 22, 14, 'rgba(255,255,255,.8)', { w: 400 });
  });
  const posters = [poster(84, 0, '#5b1d6e', '#c2352c', ['DANCE NIGHT'], 'eight crews, one stage · Friday, 6 pm'), poster(388, 1, '#0d3b66', '#1c7c7d', ['CHOIR AND', 'STRINGS'], 'the silent movement has been cut'), poster(692, 2, '#3b1420', '#7d2a2a', ['LATE ENTRY'], 'a street play, moved indoors'), poster(996, 3, '#141432', '#3b2a6b', ['ONE MORE', 'DOUBT, SIR'], 'short films · hall lights stay off')];
  // the passage's wall of screens: one picture over six of them, one dead
  const tv = at(1300, 820, 600, 250, (c, w, h) => { c.fillStyle = '#07090d'; c.fillRect(0, 0, w, h); const l = c.createLinearGradient(0, 0, w, 0); l.addColorStop(0, '#12306e'); l.addColorStop(1, '#0c1838'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { if (i === 2 && j === 1) continue; c.save(); c.beginPath(); c.rect(i * 200 + 4, j * 125 + 4, 192, 117); c.clip(); c.fillStyle = l; c.fillRect(0, 0, w, h); text(c, 'PARENTS\u2019 EVENING', 30, 70, 48, '#fff', { al: 'left', w: 800, max: 540 }); text(c, '→ this way to the Opera House', 32, 150, 34, '#ffd94d', { al: 'left', w: 600, max: 530 }); text(c, 'Welcome. Welcome. Welcome. Welcome.', 32, 204, 24, '#c9d6ff', { al: 'left', w: 400 }); c.restore(); } });
  const rows = Array.from({ length: 16 }, (_, k) => at(1300 + (k % 8) * 74, 1074 + (k >> 3) * 74, 70, 70, (c, w, h) => { c.fillStyle = '#d9d4c6'; c.beginPath(); c.arc(w / 2, h / 2, 33, 0, 7); c.fill(); text(c, String.fromCharCode(65 + k), w / 2, h / 2 + 2, 46, '#23262b', { w: 800 }); }));

  // ---- the small halls on the ground floor (gjb/audi.ts)
  const audi = ['1A', '1B', '2A', '2B'].map((n, i) => at(8 + i * 304, 1262, 296, 120, (c, w, h) => { c.fillStyle = '#23262b'; c.fillRect(0, 0, w, h); c.fillStyle = '#e06a30'; c.fillRect(0, 0, 14, h); text(c, 'AUDI', 84, h / 2 + 3, 44, '#e9e4d8', { w: 600 }); text(c, n, 208, h / 2 + 4, 84, '#ffffff', { w: 800 }); }));
  const audiWay = at(1232, 1262, 560, 120, (c, w, h) => { c.fillStyle = '#1f3f8f'; c.fillRect(0, 0, w, h); text(c, 'AUDI  1A · 1B · 2A · 2B', w / 2 + 34, 46, 40, '#fff', { max: w - 120 }); text(c, 'ground floor, down the stairs', w / 2 + 34, 90, 24, 'rgba(255,255,255,.85)', { w: 500 }); c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.moveTo(44, 26); c.lineTo(44, 92); c.moveTo(20, 66); c.lineTo(44, 94); c.lineTo(68, 66); c.stroke(); });
  const doubts = at(8, 1390, 800, 440, (c, w, h) => { c.fillStyle = '#0c1b40'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9562a'; c.fillRect(0, h - 26, w, 26); text(c, 'REVISION CLASS  ·  UNIT 5 OF 5', 40, 52, 30, 'rgba(255,255,255,.75)', { al: 'left', w: 600 }); for (let i = 0; i < 4; i++) text(c, 'Any doubts?', 40, 140 + i * 74, 70, `rgba(255,255,255,${1 - i * 0.22})`, { al: 'left', w: 800 }); text(c, 'slide 214 of 214', w - 30, h - 12, 18, '#1b0d04', { al: 'right', w: 700 }); });
  const audiSheet = at(820, 1390, 300, 420, (c, w, h) => { c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, w, h); text(c, 'HALL BOOKINGS', w / 2, 34, 28, '#1f3f8f', { w: 800 }); text(c, 'Audi 1A · this week', w / 2, 62, 17, '#555', { w: 500 }); ['Mon  orientation, batch 3', 'Tue  guest talk: sleep', 'Wed  quiz club, finals', 'Thu  revision class', 'Fri  revision class', 'Sat  revision class', 'Sun  revision class', '', 'Cancelled: none'].forEach((t, i) => text(c, t, 26, 104 + i * 32, 19, i > 3 ? '#8b1f26' : '#222', { al: 'left', w: 600 })); });
  const shutDoor = at(1130, 1390, 296, 420, (c, w, h) => { c.fillStyle = '#f6f3ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#8b1f26'; c.fillRect(0, 0, w, 86); text(c, 'DOOR LOCKED', w / 2, 45, 34, '#fff', { w: 800 }); ['Hall 1B is full.', 'Hall 2A is full.', 'Hall 2B is full.', '', 'They were full', 'yesterday as well.'].forEach((t, i) => text(c, t, w / 2, 138 + i * 40, 25, '#222', { w: 600 })); });
  const audiRows = Array.from({ length: 22 }, (_, k) => at(8 + k * 92, 1842, 88, 56, (c, w, h) => { c.fillStyle = '#17181b'; c.fillRect(0, 0, w, h); text(c, String.fromCharCode(65 + k), w / 2, h / 2 + 2, 40, '#d6d3ca', { w: 700 }); }));
  const switchRoom = plate(1440, 1390, 296, 72, 'SWITCH ROOM', 'authorised persons only', '#3a3d42'), hallStore = plate(1440, 1470, 296, 72, 'CHAIR STORE', '', '#3a3d42'), toYard = plate(1440, 1550, 296, 72, 'SERVICE EXIT', 'to the south yard', '#2d6b46'), toCourts = plate(1440, 1630, 296, 72, 'INDOOR COURTS', 'this way', '#1f3f8f');

  const photos = Array.from({ length: 9 }, (_, k) => at(86 + (k % 3) * 336, 86 + Math.floor(k / 3) * 242, 332, 238, (c, w, h) => operaPhoto(c, w, h, k)));

  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return { photos, map, top, side, stallsL, stallsR, bal1, bal2, backstage, booth, green, stores, exit, name, law, tickets, notice, posters, tv, rows, audi, audiRows, audiWay, doubts, audiSheet, shutDoor, switchRoom, hallStore, toYard, toCourts };
}
/**
 * What the big screen shows (shared.slide): 0 the slide it has shown all along, 1–3 the prize list, 4 the last name, 5 the end of
 * the show. A canvas of its own; `show(n)` paints another slide.
 */
export function operaWall(): { map: THREE.CanvasTexture; show(n: number): void } {
  const W = 1024, H = 524, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const text = (t: string, x: number, y: number, px: number, color: string, w = 700, al: CanvasTextAlign = 'left', max = 0) => { let s = px; do { c.font = `${w} ${s}px ${SANS}`; s -= 1; } while (max && c.measureText(t).width > max && s > 8); c.fillStyle = color; c.textAlign = al; c.textBaseline = 'middle'; c.fillText(t, x, y); };
  const PRIZES: [string, string][][] = [
    [['Best project, Civil', 'Tejas Kulkarni'], ['Full attendance, four years', 'Fathima Zahra']],
    [['University volleyball', "Joel D\u2019Souza"], ['Most improved', 'Sneha Gowda']],
    [['100 / 100, Engineering Mathematics', 'Harshith Rao'], ['Best singer', 'Lakshmi Iyer']],
    [['Best paper, third semester', 'Nisha Hegde']],
  ];
  let now = -1;
  const show = (n: number): void => {
    if (n === now) return;
    now = n;
    if (n === 5) { // the presenter's computer, after the last slide
      c.fillStyle = '#020204'; c.fillRect(0, 0, W, H); text('End of slide show, click to exit.', W / 2, 34, 22, '#c9ccd2', 400, 'center');
    } else {
      const b = c.createLinearGradient(0, 0, W, H); b.addColorStop(0, '#0b1f5c'); b.addColorStop(0.55, '#17409a'); b.addColorStop(1, '#0a1746'); c.fillStyle = b; c.fillRect(0, 0, W, H);
      c.globalAlpha = 0.13; c.strokeStyle = '#ffffff'; c.lineWidth = 2; for (let k = 0; k < 22; k++) { c.beginPath(); c.arc(W * 0.84, H * 0.2, 30 + k * 26, 0, 7); c.stroke(); } c.globalAlpha = 1;
      c.fillStyle = '#e8741e'; c.fillRect(0, H - 74, W, 74); c.fillStyle = '#f4f6fb'; c.fillRect(0, H - 80, W, 6);
      if (!n) {
        text('PARENTS\u2019 EVENING', 52, 104, 66, '#ffffff', 800); text('The Opera House \u00b7 gates close at 12:30', 54, 162, 30, '#c9d6ff', 400);
        text('PLEASE REMAIN SEATED', 52, 288, 76, '#ffd94d', 900, 'left', W - 110); text('until your row is called', 54, 350, 38, '#ffffff', 400);
        text('NOW CALLING: ROW \u2014\u2014', 52, H - 35, 40, '#1c1206', 800); text('slide 7 of 7', W - 30, H - 35, 24, '#3a2208', 400, 'right');
      } else {
        const L = PRIZES[n - 1]; text('PRIZES', 52, 78, 46, '#c9d6ff', 800); c.fillStyle = '#e8741e'; c.fillRect(54, 110, 120, 7);
        L.forEach(([what, who], i) => { const y = L.length > 1 ? 178 + i * 136 : 236; text(what, 54, y, 34, '#c9d6ff', 400, 'left', W - 120); text(who, 52, y + (L.length > 1 ? 56 : 78), L.length > 1 ? 62 : 92, '#ffd94d', 900, 'left', W - 110); });
        text('PARENTS\u2019 EVENING', 52, H - 35, 34, '#1c1206', 800); text(`prizes ${n} of 4`, W - 30, H - 35, 24, '#3a2208', 400, 'right');
      }
      const cw = W / 16, ch = H / 8; for (const [i, j] of [[13, 5], [14, 5], [14, 6], [3, 0]]) { c.fillStyle = '#04050a'; c.fillRect(i * cw, j * ch, cw, ch); } // dead panels
    }
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.4; for (let i = 1; i < 16; i++) { c.beginPath(); c.moveTo((i * W) / 16, 0); c.lineTo((i * W) / 16, H); c.stroke(); } for (let j = 1; j < 8; j++) { c.beginPath(); c.moveTo(0, (j * H) / 8); c.lineTo(W, (j * H) / 8); c.stroke(); }
    map.needsUpdate = true;
  };
  show(0);
  return { map, show };
}
/** Set by the game: the slide on the big screen. */
export const operaSlide = { n: 0 };

export type OperaArt = ReturnType<typeof operaDecals>;

/** Soft light on a wall: left half the glow beside a strip, right half the cone under a spot; added to what is behind it. */
export function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64);
  const l = g.createLinearGradient(0, 0, 64, 0); for (const [a, k] of [[0, 0], [0.25, 0.1], [0.42, 0.42], [0.5, 0.8], [0.58, 0.42], [0.75, 0.1], [1, 0]]) l.addColorStop(a, `rgb(${k * 255},${k * 255},${k * 255})`); g.fillStyle = l; g.fillRect(0, 0, 64, 64);
  const d = g.getImageData(64, 0, 64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = (y + 2) / 66, w = 0.1 + v * 0.38, e = Math.max(0, 1 - Math.pow(Math.abs(x / 63 - 0.5) / w, 2)), k = Math.pow(e, 1.5) * Math.pow(1 - v, 1.35) * Math.min(1, y / 5) * 255; const i = (y * 64 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = k; d.data[i + 3] = 255; } g.putImageData(d, 64, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
