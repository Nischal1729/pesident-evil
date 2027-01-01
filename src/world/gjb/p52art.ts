/**
 * Pictures and shining surfaces of PESU 52 (gjb/pesu52.ts), all painted here, none taken from a photo:
 *  - glass table tops, one for each number: a field of colour, a picture band with a line about what one does at that age, the number in a corner
 *    (the real ones tell of famous people at the age of the table's number; ours name nobody);
 *  - printed shades of the drum lamps; light boxes round the columns (an elephant's head, a pierced screen with a wheel), posters, frosted bands with words;
 *  - floor, ceiling, table tops and dark panes that show the coloured lamps: the ray from the eye is turned over at the surface and looked up in
 *    a small plan of all lamps, so nothing is drawn twice.
 */
import * as THREE from 'three';
import { hash2 } from '../geom';
import type { DetailKey, WorldKit } from '../kit';
import type { V2 } from '../layout';
import { injectWorldLighting, mainsPowered, worldUniforms } from '../materials';

type G2 = CanvasRenderingContext2D;
export type UV4 = [number, number, number, number];
export const TOP = 'p52top' as DetailKey, LAMP = 'p52lamp' as DetailKey, LIT = 'p52lit' as DetailKey, FILM = 'p52film' as DetailKey, GLOW = 'p52glow' as DetailKey, CEIL = 'p52ceil' as DetailKey, FLOOR = 'p52floor' as DetailKey, PANE = 'p52pane' as DetailKey, BEAMS = 'p52beam' as DetailKey, WOOD = 'p52wood' as DetailKey, WHITE = 'p52white' as DetailKey;
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';

// ------------------------------------------------------------------------------------------------ table tops and lamp shades (2048 × 2048)
const TW = 512, TH = 232, S1 = 2048, SHADE_Y = TH * 8;
const LINES: [number, string, string][] = [
  [1, 'AT 1, THE FIRST STEP. THEN THE FIRST FALL.', 'THEN THE SECOND STEP.'], [3, 'AT 3, ONE ASKS WHY, ALL DAY LONG.', 'KEEP ASKING.'], [4, 'AT 4, A TOWER OF BLOCKS REACHES THE LAMP.', 'IT FALLS. BUILD AGAIN.'], [5, 'AT 5, THE RADIO COMES APART.', 'TWO SCREWS ARE LEFT OVER. IT STILL PLAYS.'],
  [7, 'AT 7, THE BICYCLE LOSES ITS SMALL WHEELS.', 'SO DOES THE KNEE.'], [8, 'AT 8, A KITE OVER EVERY ROOF', 'IN THE STREET.'], [10, 'AT 10, THE FIRST PROGRAM PRINTS ONE WORD.', 'IT IS SPELT WRONG.'], [12, 'AT 12, A TELESCOPE MADE OF TWO LENSES', 'AND A DRAINPIPE FINDS SATURN.'],
  [13, 'AT 13, A PAPER PLANE STAYS UP', 'FOR NINETEEN SECONDS.'], [15, 'AT 15, THE BOAT LEAKS.', 'THE NEXT ONE DOES NOT.'], [16, 'AT 16, SIX STRINGS, THREE CHORDS', 'AND ONE VERY PATIENT NEIGHBOUR.'], [17, 'AT 17, THE WINNING GOAL', 'IN THE LAST MINUTE OF THE SCHOOL FINAL.'],
  [18, 'AT 18, THE TRAIN TO A CITY', 'WHERE NOBODY KNOWS YOUR NAME.'], [19, 'AT 19, A ROBOT CROSSES THE TABLE.', 'IT WAS MEANT TO STOP.'], [20, 'AT 20, THE FIRST NIGHT WITHOUT SLEEP', 'FOR SOMETHING THAT WORKS AT DAWN.'], [21, 'AT 21, FOUR FRIENDS, ONE GARAGE,', 'ONE EXTENSION CORD.'],
  [22, 'AT 22, A BRIDGE OF MATCHSTICKS', 'CARRIES THE WHOLE CLASS.'], [24, 'AT 24, THE PAPER IS TURNED DOWN.', 'THE IDEA IS NOT.'], [25, 'AT 25, THE SUMMIT. THEN THE VIEW', 'OF A HIGHER ONE.'], [27, 'AT 27, THE SHOP OPENS WITH', 'ONE CUSTOMER: MOTHER.'],
  [29, 'AT 29, CHECK, AND CHECK AGAIN.', 'THEN MATE.'], [30, 'AT 30, THE ROCKET LEAVES THE PAD', 'AT THE FOURTH TRY.'], [32, 'AT 32, A HOUSE THAT STAYS COOL', 'WITHOUT A PLUG.'], [34, 'AT 34, THE FIRST PAGE', 'OF THE BOOK.'],
  [36, 'AT 36, BACK TO THE CLASSROOM,', 'ON THE OTHER SIDE OF THE DESK.'], [38, 'AT 38, THE TREE ONE PLANTED', 'GIVES SHADE.'], [40, 'AT 40, LEARNS TO SWIM.', 'CROSSES THE LAKE.'], [42, 'AT 42, THE ANSWER.', 'NOW FOR THE QUESTION.'],
  [45, 'AT 45, THE OLD ENGINE RUNS', 'ON SUNLIGHT.'], [48, 'AT 48, THE MARATHON.', 'LAST, AND VERY HAPPY.'], [50, 'AT 50, THE FIRST LINE OF CODE.', 'ASKS A CHILD FOR HELP.'], [52, 'AT 52, STARTS SOMETHING NEW.', 'WHICH IS WHY WE ARE HERE.'],
];
/** the thirty-two numbers, in the order of the tables */
export const NUMBERS = LINES.map((l) => l[0]);
const MOTIF = [13, 3, 4, 10, 5, 8, 7, 2, 9, 11, 6, 1, 12, 7, 2, 10, 14, 3, 0, 4, 15, 9, 8, 3, 3, 14, 11, 2, 10, 13, 7, 0];
/** the glass from below: slate blue, teal, pale blue-grey, red, crimson, dusty pink, grey, copper, sand (film and photos) */
const TINT = ['#33424f', '#7fa3ad', '#a9c0c4', '#33424f', '#a83544', '#5f6a70', '#b9a184', '#7fa3ad', '#cbb1b3', '#4b5f72', '#c9392c', '#33424f', '#8d5a43', '#a9c0c4', '#5f6a70', '#7fa3ad'];

const disc = (g: G2, x: number, y: number, r: number): void => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const path = (g: G2, pts: V2[], close = true): void => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) { g.closePath(); g.fill(); } else g.stroke(); };
/** One picture, `w` × `h`: light shapes before a dark ground, as in a printed black-and-white photo. */
function motif(g: G2, n: number, w: number, h: number, s: number): void {
  const L = '#e8e6de', M = '#9a9c98', D = '#1d2023', r = (k: number) => hash2(s * 7.1 + k, n * 3.3 + k * 0.7), cx = w * 0.62, cy = h * 0.5; g.fillStyle = L; g.strokeStyle = L; g.lineWidth = 3; g.lineJoin = g.lineCap = 'round';
  const hills = (y: number, a: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 40; i++) { const x = (i / 40) * w; g.lineTo(x, y + Math.sin(i * 0.31 + s) * a + Math.sin(i * 0.83 + s * 2) * a * 0.45); } g.lineTo(w, h); g.fill(); };
  if (n === 0) { // summit
    hills(h * 0.6, 7, '#3a3e42'); g.fillStyle = M; path(g, [[w * 0.3, h], [cx, h * 0.14], [w * 0.95, h]]); g.fillStyle = L; path(g, [[cx - 24, h * 0.42], [cx, h * 0.14], [cx + 26, h * 0.42], [cx + 12, h * 0.36], [cx + 2, h * 0.48], [cx - 10, h * 0.36]]); g.lineWidth = 2; path(g, [[cx, h * 0.14], [cx, -2]], false); g.fillStyle = L; path(g, [[cx, 0], [cx + 16, 5], [cx, 10]]);
  } else if (n === 1) { // goal
    g.fillStyle = '#4a4f4a'; g.fillRect(0, h * 0.74, w, h); g.lineWidth = 4; path(g, [[w * 0.42, h * 0.76], [w * 0.42, h * 0.16], [w * 0.94, h * 0.16], [w * 0.94, h * 0.76]], false); g.lineWidth = 0.8; g.globalAlpha = 0.6; for (let i = 1; i < 16; i++) path(g, [[w * (0.42 + 0.0325 * i), h * 0.16], [w * (0.42 + 0.0325 * i), h * 0.74]], false); for (let i = 1; i < 7; i++) path(g, [[w * 0.42, h * (0.16 + 0.083 * i)], [w * 0.94, h * (0.16 + 0.083 * i)]], false); g.globalAlpha = 1;
    g.fillStyle = L; disc(g, w * 0.78, h * 0.36, 11); g.fillStyle = D; for (let i = 0; i < 5; i++) disc(g, w * 0.78 + Math.cos(i * 1.257) * 8, h * 0.36 + Math.sin(i * 1.257) * 8, 2.4); disc(g, w * 0.78, h * 0.36, 3);
  } else if (n === 2) { // night sky with a ringed planet
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + 0.7 * r(i); disc(g, r(i + 200) * w, r(i + 400) * h, 0.5 + r(i + 90) * 1.1); } g.globalAlpha = 1; g.fillStyle = L; disc(g, cx, cy, 17); g.save(); g.translate(cx, cy); g.rotate(-0.35); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 36, 9, 0, -0.5, Math.PI + 0.5); g.stroke(); g.restore(); g.fillStyle = M; disc(g, w * 0.22, h * 0.7, 6);
  } else if (n === 3) { // open book, leaves rising from it
    g.fillStyle = L; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(cx, h * 0.86); g.quadraticCurveTo(cx + e * 30, h * 0.66, cx + e * 72, h * 0.78); g.lineTo(cx + e * 72, h * 0.44); g.quadraticCurveTo(cx + e * 30, h * 0.34, cx, h * 0.54); g.fill(); } g.strokeStyle = D; g.lineWidth = 1.4; for (const e of [-1, 1]) for (let i = 0; i < 4; i++) path(g, [[cx + e * 12, h * (0.57 + i * 0.06)], [cx + e * 62, h * (0.51 + i * 0.06)]], false); g.fillStyle = M; for (let i = 0; i < 9; i++) { g.save(); g.translate(w * (0.1 + 0.4 * r(i)), h * (0.1 + 0.7 * r(i + 30))); g.rotate(r(i + 60) * 6); g.fillRect(-7, -5, 14, 10); g.restore(); }
  } else if (n === 4) { // blocks, a lamp over them
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6 - j; i++) { g.fillStyle = ['#e8e6de', '#9a9c98', '#6d7174'][(i + j * 2) % 3]; g.fillRect(cx - 60 + i * 20 + j * 10, h - 16 - j * 16, 19, 15); } g.fillStyle = L; g.globalAlpha = 0.25; path(g, [[w * 0.2, 14], [w * 0.05, h], [w * 0.42, h]]); g.globalAlpha = 1; path(g, [[w * 0.17, 4], [w * 0.23, 4], [w * 0.26, 16], [w * 0.14, 16]]);
  } else if (n === 5) { // bicycle
    g.lineWidth = 2.6; for (const e of [-1, 1]) { g.beginPath(); g.arc(cx + e * 34, h * 0.64, 21, 0, 7); g.stroke(); g.lineWidth = 0.7; for (let i = 0; i < 12; i++) path(g, [[cx + e * 34, h * 0.64], [cx + e * 34 + 20 * Math.cos(i * 0.524), h * 0.64 + 20 * Math.sin(i * 0.524)]], false); g.lineWidth = 2.6; } path(g, [[cx - 34, h * 0.64], [cx - 14, h * 0.34], [cx + 22, h * 0.34], [cx - 2, h * 0.66], [cx - 34, h * 0.64]], false); path(g, [[cx - 2, h * 0.66], [cx - 18, h * 0.26]], false); path(g, [[cx - 26, h * 0.26], [cx - 10, h * 0.26]], false); path(g, [[cx + 34, h * 0.64], [cx + 20, h * 0.2], [cx + 32, h * 0.18]], false); g.fillStyle = '#4a4e50'; g.fillRect(0, h * 0.88, w, h);
  } else if (n === 6) { // strings and a sound hole
    g.fillStyle = '#6a5f55'; g.fillRect(0, 0, w, h); g.fillStyle = D; disc(g, cx, cy, 34); g.strokeStyle = M; g.lineWidth = 2; for (const q of [38, 42]) { g.beginPath(); g.arc(cx, cy, q, 0, 7); g.stroke(); } g.strokeStyle = L; for (let i = 0; i < 6; i++) { g.lineWidth = 2.2 - i * 0.25; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * (0.2 + i * 0.12) + Math.sin((x / w) * 3.14) * Math.sin(x * 0.5 + i) * 2.4); g.stroke(); }
  } else if (n === 7) { // brackets, a small robot
    g.font = `700 ${Math.round(h * 0.8)}px "Courier New", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('{', w * 0.16, cy); g.fillText('}', w * 0.44, cy); g.font = `700 ${Math.round(h * 0.2)}px "Courier New", monospace`; g.textAlign = 'left'; ['while (true)', '  try();', '  again();'].forEach((t, i) => g.fillText(t, w * 0.2, h * (0.28 + i * 0.22)));
    const x = w * 0.78; g.fillRect(x - 20, h * 0.18, 40, 26); g.fillRect(x - 24, h * 0.5, 48, 26); g.fillRect(x - 17, h * 0.8, 10, 18); g.fillRect(x + 7, h * 0.8, 10, 18); g.fillRect(x - 1.5, h * 0.04, 3, 12); g.fillStyle = D; disc(g, x - 9, h * 0.32, 4.5); disc(g, x + 9, h * 0.32, 4.5); g.fillRect(x - 14, h * 0.58, 28, 4);
  } else if (n === 8) { // kites over roofs
    hills(h * 0.86, 2, '#3a3e42'); g.fillStyle = '#50565a'; for (let i = 0; i < 9; i++) path(g, [[i * w / 8 - 24, h], [i * w / 8, h * (0.7 + 0.1 * r(i))], [i * w / 8 + 24, h]]); for (const [x, y, q] of [[0.3, 0.28, 13], [0.62, 0.2, 17], [0.85, 0.42, 10], [0.47, 0.5, 8]]) { g.fillStyle = L; path(g, [[w * x, h * y - q], [w * x + q * 0.8, h * y], [w * x, h * y + q * 1.3], [w * x - q * 0.8, h * y]]); g.lineWidth = 1; g.beginPath(); g.moveTo(w * x, h * y + q * 1.3); g.bezierCurveTo(w * x - 20, h * y + 30, w * x + 20, h * y + 36, w * x - 10, h); g.stroke(); }
  } else if (n === 9) { // rocket or paper plane, by what it is for
    if (s === 21) { g.save(); g.translate(cx, cy); g.rotate(0.9); g.fillStyle = L; g.beginPath(); g.ellipse(0, 0, 11, 38, 0, 0, 7); g.fill(); path(g, [[-10, 14], [-24, 34], [-8, 30]]); path(g, [[10, 14], [24, 34], [8, 30]]); g.fillStyle = D; disc(g, 0, -10, 5); g.restore(); for (let i = 0; i < 26; i++) { g.globalAlpha = 0.25 + 0.3 * r(i); g.fillStyle = L; disc(g, cx - 34 - i * 7 * r(i + 9), cy + 26 + r(i + 40) * 22, 5 + r(i + 70) * 8); } g.globalAlpha = 1; } else { g.fillStyle = L; path(g, [[w * 0.4, h * 0.42], [w * 0.9, h * 0.16], [w * 0.62, h * 0.72]]); g.fillStyle = M; path(g, [[w * 0.55, h * 0.56], [w * 0.9, h * 0.16], [w * 0.57, h * 0.86]]); g.setLineDash([5, 6]); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, h * 0.9); g.bezierCurveTo(w * 0.15, h * 0.2, w * 0.25, h * 0.9, w * 0.42, h * 0.56); g.stroke(); g.setLineDash([]); }
  } else if (n === 10) { // radio, or cogs
    g.fillStyle = L; g.fillRect(cx - 52, h * 0.3, 104, h * 0.56); g.fillStyle = D; disc(g, cx - 24, h * 0.58, 18); g.fillStyle = M; for (let i = 0; i < 24; i++) disc(g, cx - 24 + Math.cos(i * 2.4) * Math.sqrt(i) * 3.2, h * 0.58 + Math.sin(i * 2.4) * Math.sqrt(i) * 3.2, 1.3); g.fillStyle = D; g.fillRect(cx + 6, h * 0.4, 38, 12); disc(g, cx + 14, h * 0.7, 6); disc(g, cx + 34, h * 0.7, 6); g.lineWidth = 2; path(g, [[cx + 40, h * 0.3], [cx + 64, 2]], false); for (let i = 0; i < 5; i++) { g.save(); g.translate(w * (0.06 + 0.07 * i), h * (0.3 + 0.5 * r(i))); g.rotate(r(i + 5) * 6); g.fillStyle = M; g.fillRect(-7, -1.5, 14, 3); g.fillRect(-9, -4, 4, 8); g.restore(); }
  } else if (n === 11) { // sail on a lake
    g.fillStyle = '#43484c'; g.fillRect(0, h * 0.66, w, h); g.fillStyle = L; path(g, [[cx + 2, h * 0.06], [cx + 2, h * 0.62], [cx + 44, h * 0.62]]); g.fillStyle = M; path(g, [[cx - 3, h * 0.16], [cx - 3, h * 0.62], [cx - 30, h * 0.62]]); g.fillStyle = L; path(g, [[cx - 38, h * 0.66], [cx + 50, h * 0.66], [cx + 36, h * 0.78], [cx - 26, h * 0.78]]); g.lineWidth = 1.2; g.globalAlpha = 0.6; for (let i = 0; i < 16; i++) { const x = r(i) * w, y = h * (0.72 + 0.26 * r(i + 20)); path(g, [[x, y], [x + 12 + 20 * r(i + 50), y]], false); } g.globalAlpha = 1;
  } else if (n === 12) { // train over a viaduct
    g.fillStyle = '#50565a'; g.fillRect(0, h * 0.56, w, 7); for (let i = 0; i < 9; i++) g.fillRect(i * w / 8 - 4, h * 0.56, 8, h); g.fillStyle = L; for (let i = 0; i < 4; i++) g.fillRect(w * 0.2 + i * 58, h * 0.3, 54, h * 0.24); path(g, [[w * 0.2 + 232, h * 0.3], [w * 0.2 + 250, h * 0.3], [w * 0.2 + 268, h * 0.54], [w * 0.2 + 232, h * 0.54]]); g.fillStyle = D; for (let i = 0; i < 16; i++) g.fillRect(w * 0.2 + 5 + i * 14.5, h * 0.35, 9, 7);
  } else if (n === 13) { // steps
    g.fillStyle = M; for (let i = 0; i < 9; i++) g.fillRect(w * 0.2 + i * w * 0.085, h - (i + 1) * h * 0.1, w, h); g.fillStyle = L; for (let i = 0; i < 8; i++) { g.save(); g.translate(w * 0.24 + i * w * 0.085, h - (i + 1) * h * 0.1 - 5); g.rotate(1.1); g.beginPath(); g.ellipse(0, i % 2 ? 2.5 : -2.5, 5, 2.6, 0, 0, 7); g.fill(); g.restore(); }
  } else if (n === 14) { // tree, or a bridge of sticks
    if (s === 25) { g.fillStyle = L; g.fillRect(cx - 4, h * 0.5, 8, h * 0.4); for (let i = 0; i < 26; i++) { g.fillStyle = i % 3 ? L : M; disc(g, cx + (r(i) - 0.5) * 84, h * 0.34 + (r(i + 30) - 0.5) * 44, 9 + 7 * r(i + 60)); } g.fillStyle = '#4a4e50'; g.fillRect(0, h * 0.88, w, h); } else { g.lineWidth = 2; const y0 = h * 0.72; for (let i = 0; i < 11; i++) { const x = w * (0.06 + i * 0.085), up = h * 0.5 * Math.sin((i / 10) * 3.14); path(g, [[x, y0], [x, y0 - up]], false); if (i < 10) { const u2 = h * 0.5 * Math.sin(((i + 1) / 10) * 3.14); path(g, [[x, y0 - up], [x + w * 0.085, y0 - u2]], false); path(g, [[x, y0], [x + w * 0.085, y0 - u2]], false); } } g.lineWidth = 4; path(g, [[0, y0], [w, y0]], false); }
  } else { // chess
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#c9c7be' : '#33373a'; g.fillRect((i * w) / 16, h * (0.78 + j * 0.11), w / 16, h * 0.11); } for (const [x, k, c] of [[0.3, 0.8, M], [0.55, 1, L], [0.72, 0.62, M], [0.88, 0.8, L]] as [number, number, string][]) { g.fillStyle = c; const X = w * x, b = h * 0.78, q = h * 0.6 * k; path(g, [[X - q * 0.24, b], [X - q * 0.1, b - q * 0.3], [X - q * 0.09, b - q * 0.7], [X + q * 0.09, b - q * 0.7], [X + q * 0.1, b - q * 0.3], [X + q * 0.24, b]]); disc(g, X, b - q * 0.8, q * 0.15); g.fillRect(X - q * 0.19, b - q * 0.68, q * 0.38, q * 0.07); if (k === 1) { g.fillRect(X - 1.5, b - q * 1.12, 3, q * 0.2); g.fillRect(X - 5, b - q * 1.06, 10, 3); } }
  }
}
function tableTop(g: G2, i: number): void {
  const [no, a, b] = LINES[i], base = new THREE.Color(TINT[i % TINT.length]), pale = (base.r + base.g + base.b) / 3 > 0.28, ink = pale ? '#2c3a44' : '#eef0ee', px = 26, py = 98, pw = 352, ph = 96;
  g.fillStyle = TINT[i % TINT.length]; g.fillRect(0, 0, TW, TH); const k = g.createLinearGradient(0, 0, TW, TH); k.addColorStop(0, 'rgba(255,255,255,0.10)'); k.addColorStop(1, 'rgba(0,0,0,0.10)'); g.fillStyle = k; g.fillRect(0, 0, TW, TH);
  g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip(); g.translate(px, py); const q = g.createLinearGradient(0, 0, 0, ph); q.addColorStop(0, '#4c5154'); q.addColorStop(1, '#17191b'); g.fillStyle = q; g.fillRect(0, 0, pw, ph); motif(g, MOTIF[i], pw, ph, i);
  // grain of a cheap print
  for (let n = 0; n < 900; n++) { g.fillStyle = hash2(n, i) > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)'; g.fillRect(hash2(n * 1.3, i + 9) * pw, hash2(n * 2.1, i + 5) * ph, 1.6, 1.6); }
  if (i % 4 > 1) { g.globalCompositeOperation = 'multiply'; g.fillStyle = ['#e8c9a8', '#b9d2dd'][i % 2]; g.fillRect(0, 0, pw, ph); g.globalCompositeOperation = 'source-over'; } g.restore();
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 14px ${SANS}`; g.fillStyle = ink; g.fillText(a, px, 206, 400); g.fillText(b, px, 222, 400);
  g.font = `900 84px ${SANS}`; g.textAlign = 'right'; g.fillText(String(no), TW - 20, 52); g.font = `800 25px ${SANS}`; g.fillText('PESU', TW - 50, 204); g.fillStyle = pale ? '#b3451f' : '#f0884e'; g.fillText('52', TW - 20, 204);
}
/** Shades: what is printed on them repeats round the drum. */
const SHADES: [string, string, string][] = [['#f4ead2', '#e2b04a', '#7c6a4c'], ['#f7d23c', '#2c2a26', '#e0641c'], ['#b9ead6', '#1f7a66', '#ffffff'], ['#2e8fe0', '#ffffff', '#0e3c7c'], ['#e8432e', '#ffe2b8', '#7c1410'], ['#f6a7c1', '#8a2a55', '#ffffff'], ['#f5862a', '#fff0cf', '#8a2f0c'], ['#7fd8ee', '#14506a', '#ffffff']];
/** colour a shade throws on what shines */
export const SHADE_COLOR = ['#ffe9bd', '#ffd34a', '#bdf3dc', '#4aa6ff', '#ff5a3c', '#ffb3cc', '#ff9440', '#92e4f8'];
function shade(g: G2, i: number): void {
  const [a, b, c] = SHADES[i]; g.fillStyle = a; g.fillRect(0, 0, 512, 96);
  for (let k = 0; k < 8; k++) {
    const x = k * 64, r = (n: number) => hash2(k * 3.7 + n, i * 5.1 + n); g.fillStyle = b;
    if (i % 4 === 0) { for (let n = 0; n < 3; n++) { g.beginPath(); g.ellipse(x + 12 + n * 18, 50 + 10 * r(n), 7, 20 + 10 * r(n + 4), 0.2, 0, 7); g.fill(); } g.fillStyle = c; disc(g, x + 48, 24, 7); } // figures in a row
    else if (i % 4 === 1) { g.fillRect(x + 6, 60 - 30 * r(1), 16, 60); g.fillRect(x + 26, 60 - 44 * r(2), 12, 70); g.fillRect(x + 42, 60 - 20 * r(3), 16, 60); g.fillStyle = c; disc(g, x + 34, 18, 6 + 6 * r(5)); } // roofs
    else if (i % 4 === 2) { for (let n = 0; n < 5; n++) { g.beginPath(); g.ellipse(x + 32 + Math.cos(n * 1.257) * 13, 48 + Math.sin(n * 1.257) * 13, 11, 6, n * 1.257, 0, 7); g.fill(); } g.fillStyle = c; disc(g, x + 32, 48, 7); } // flowers
    else { g.font = `900 46px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('52?!&+*#'[k], x + 32, 50); g.fillStyle = c; g.fillRect(x + 4, 84, 56, 4); } // signs
  }
  const q = g.createLinearGradient(0, 0, 0, 96); q.addColorStop(0, 'rgba(60,40,20,0.35)'); q.addColorStop(0.35, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,0.35)'); g.fillStyle = q; g.fillRect(0, 0, 512, 96);
}
const uv = (S: number, x: number, y: number, w: number, h: number, e = 1): UV4 => [(x + e) / S, 1 - (y + h - e) / S, (x + w - e) / S, 1 - (y + e) / S];
export const topUV = (i: number): UV4 => uv(S1, (i % 4) * TW, Math.floor((i % 32) / 4) * TH, TW, TH);
export const shadeUV = (i: number): UV4 => uv(S1, (i % 4) * 512, SHADE_Y + Math.floor((i % 8) / 4) * 96, 512, 96);

// ------------------------------------------------------------------------------------------------ light boxes, posters, film (1024 × 1024)
const S2 = 1024;
export const ELEPHANT = uv(S2, 0, 0, 384, 768), JALI = uv(S2, 384, 0, 384, 768), MIRROR_NAME: UV4 = ((q: UV4): UV4 => [q[2], q[1], q[0], q[3]])(uv(S2, 0, 944, 512, 80));
export const posterUV = (i: number): UV4 => uv(S2, 768 + (i % 2) * 128, Math.floor((i % 8) / 2) * 192, 128, 192, 2), plateUV = (i: number): UV4 => uv(S2, 512 + i * 80, 944, 80, 80);
/** A stretch of the frosted band, `len` metres from metre `at` on (5.2 m long, 0.9 m high). */
export const frostUV = (at: number, len: number): UV4 => [at / 5.2, 1 - 942 / S2, (at + len) / 5.2, 1 - 770 / S2];
function elephant(g: G2): void {
  const k = g.createLinearGradient(0, 0, 0, 768); k.addColorStop(0, '#fffdf6'); k.addColorStop(1, '#fff6e4'); g.fillStyle = k; g.fillRect(0, 0, 384, 768);
  // small birds and seeds scattered over the sheet
  g.fillStyle = '#3a3430'; for (let i = 0; i < 26; i++) { const x = 24 + hash2(i, 3) * 336, y = 20 + hash2(i, 8) * 728; if (y > 210 && y < 620 && x > 20 && x < 364) continue; g.save(); g.translate(x, y); g.rotate(hash2(i, 5) * 6); path(g, [[-8, 0], [0, -4], [8, 1], [0, 3]]); g.restore(); }
  const O = ['#f08a2c', '#e35a26', '#c93a24', '#f6b548', '#8f2318'], half = (f: () => void) => { for (const e of [1, -1]) { g.save(); g.translate(192, 250); g.scale(e * 1.32, 1.32); f(); g.restore(); } };
  const ear = (q: number) => { g.beginPath(); g.moveTo(40 + 8 * q, 24 + 6 * q); g.bezierCurveTo(70, -26 + 26 * q, 136 - 20 * q, -18 + 22 * q, 134 - 22 * q, 44); g.bezierCurveTo(133 - 22 * q, 96 - 18 * q, 104 - 8 * q, 130 - 24 * q, 78, 124 - 22 * q); g.bezierCurveTo(62, 120 - 18 * q, 54, 104 - 8 * q, 46 + 6 * q, 84); g.closePath(); };
  half(() => { g.fillStyle = O[0]; ear(0); g.fill(); g.strokeStyle = O[4]; g.lineWidth = 2.4; g.stroke(); g.fillStyle = O[1]; ear(0.5); g.fill(); g.fillStyle = O[3]; ear(1); g.fill(); g.fillStyle = O[2]; ear(1.5); g.fill(); g.fillStyle = '#fff3d6'; for (let i = 0; i < 13; i++) { const a = -2.0 + i * 0.3; disc(g, 88 + Math.cos(a) * 43, 50 + Math.sin(a) * 56, 2.6); } g.fillStyle = O[3]; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(86 + 6 * i, 40 + 9 * i, 9, 3.4, 0.6 + i * 0.2, 0, 7); g.fill(); } });
  // head, trunk
  half(() => { g.fillStyle = O[1]; g.beginPath(); g.moveTo(0, -12); g.bezierCurveTo(26, -14, 48, 4, 50, 34); g.bezierCurveTo(52, 66, 42, 84, 33, 104); g.bezierCurveTo(25, 124, 22, 150, 21, 176); g.lineTo(0, 176); g.closePath(); g.fill(); });
  g.save(); g.translate(192, 250); g.scale(1.32, 1.32); g.fillStyle = O[1]; g.beginPath(); g.moveTo(-21.5, 174); g.bezierCurveTo(-20, 214, -14, 240, 8, 252); g.bezierCurveTo(34, 264, 56, 246, 52, 226); g.bezierCurveTo(49, 212, 34, 210, 30, 221); g.bezierCurveTo(28, 230, 20, 228, 17, 216); g.bezierCurveTo(14, 200, 19, 190, 21.5, 174); g.closePath(); g.fill();
  g.strokeStyle = O[4]; g.lineWidth = 2; for (let i = 0; i < 15; i++) { const y = 92 + i * 9.5, q = Math.max(13, 34 - i * 1.6); g.beginPath(); g.moveTo(-q + (i > 9 ? 2 : 0), y); g.quadraticCurveTo(0, y + 7, q - (i > 9 ? 2 : 0), y); g.stroke(); } g.restore();
  half(() => { // tusk, eye, painted brow
    g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(24, 118); g.bezierCurveTo(30, 150, 48, 160, 66, 146); g.bezierCurveTo(52, 148, 42, 136, 40, 112); g.closePath(); g.fill(); g.strokeStyle = O[4]; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#fff3d6'; g.beginPath(); g.ellipse(31, 62, 9, 5.5, 0.35, 0, 7); g.fill(); g.fillStyle = '#2b1510'; disc(g, 31, 62, 3.6); g.strokeStyle = O[3]; g.lineWidth = 2.4; g.beginPath(); g.arc(31, 64, 15, 3.5, 5.6); g.stroke(); g.fillStyle = O[3]; for (let i = 0; i < 6; i++) disc(g, 44 - i * 1.4, 26 + i * 9, 2.2); });
  g.save(); g.translate(192, 250); g.scale(1.32, 1.32); for (const [q, c] of [[26, O[2]], [19, O[3]], [12, O[4]], [6, '#fff3d6']] as [number, string][]) { g.fillStyle = c; for (let i = 0; i < 8; i++) { g.save(); g.translate(0, 26); g.rotate(i * 0.785); g.beginPath(); g.ellipse(0, -q * 0.62, q * 0.26, q * 0.62, 0, 0, 7); g.fill(); g.restore(); } disc(g, 0, 26, q * 0.34); } g.restore();
}
function jali(g: G2): void {
  g.fillStyle = '#fffefa'; g.fillRect(0, 0, 384, 768); g.fillStyle = '#1f2124';
  const star = (x: number, y: number, r: number) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927, q = i % 2 ? r * 0.55 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
  for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { const x = 24 + i * 48, y = 24 + j * 48; if (j > 4 && j < 11) continue; star(x, y, 19); if (i < 7 && j < 15 && j !== 4) { g.save(); g.translate(x + 24, y + 24); g.rotate(0.785); g.fillRect(-6, -6, 12, 12); g.restore(); } }
  g.strokeStyle = '#c93a24'; g.lineWidth = 7; g.beginPath(); g.arc(192, 384, 84, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(192, 384, 68, 0, 7); g.stroke(); for (let i = 0; i < 24; i++) { const a = i * 0.2618; path(g, [[192 + Math.cos(a) * 14, 384 + Math.sin(a) * 14], [192 + Math.cos(a) * 82, 384 + Math.sin(a) * 82]], false); } g.fillStyle = '#c93a24'; disc(g, 192, 384, 15);
}
function poster(g: G2, i: number): void {
  const P = [['#1f2f6b', '#f3c13a', '#ffffff'], ['#d9432f', '#ffe9c9', '#1d1d1f'], ['#137a6c', '#ffffff', '#f6a12e'], ['#f2e6cf', '#b23a5c', '#2b2f33'], ['#2a1d3f', '#57c7e8', '#f26aa0'], ['#f0b429', '#1d2a4a', '#ffffff'], ['#e9edf0', '#2673b8', '#d9432f'], ['#26302b', '#9ccf5a', '#f4f0e2']][i], T = [['BUILD', 'IT'], ['ASK', 'WHY'], ['LESS', 'TALK'], ['GROW', 'SLOW'], ['NIGHT', 'SHIFT'], ['LOUD', 'IDEAS'], ['DRAW', 'FIRST'], ['PLANT', 'MORE']][i], w = 128, h = 192;
  g.fillStyle = P[0]; g.fillRect(0, 0, w, h); g.fillStyle = P[1];
  if (i % 4 === 0) { for (let k = 0; k < 9; k++) { g.save(); g.translate(64, 118); g.rotate(k * 0.698); g.fillRect(-5, 12, 10, 50); g.restore(); } g.fillStyle = P[2]; disc(g, 64, 118, 20); }
  else if (i % 4 === 1) { for (let k = 5; k > 0; k--) { g.fillStyle = k % 2 ? P[1] : P[2]; disc(g, 64, 122, k * 11); } }
  else if (i % 4 === 2) { for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? P[1] : P[2]; path(g, [[10 + k * 27, 182], [10 + k * 27, 150 - k * 22], [32 + k * 27, 140 - k * 22], [32 + k * 27, 182]]); } }
  else { g.fillRect(60, 100, 8, 82); for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? P[1] : P[2]; g.beginPath(); g.ellipse(64 + (k % 2 ? 22 : -22), 106 + k * 11, 22, 8, k % 2 ? -0.5 : 0.5, 0, 7); g.fill(); } }
  g.fillStyle = P[2]; g.font = `900 33px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(T[0], 9, 26, 112); g.fillStyle = P[1]; g.fillText(T[1], 9, 58, 112);
}
function film(g: G2): void {
  // a band of thin frosted strokes, words set in it now and then, white on the glass or cut out of a dark slip
  for (let j = 0; j < 26; j++) for (let x = -hash2(j, 2) * 60; x < 1024;) { const l = 30 + 150 * hash2(x, j), gap = hash2(x + 3, j) < 0.35 ? 10 + 60 * hash2(x + 5, j) : 3, edge = Math.min(j, 25 - j); if (hash2(x + 9, j) < 0.35 + edge * 0.12) { g.fillStyle = `rgba(238,242,240,${0.5 + 0.35 * hash2(x + 1, j)})`; g.fillRect(x, 772 + j * 6.5, l, 4.6); } x += l + gap; }
  g.font = `600 15px ${SANS}`; g.textAlign = 'left'; g.textBaseline = 'middle'; const W = ['mindful', 'commit;', 'believe;', 'curious', 'try again', 'listen;', 'be kind', 'debug', 'dream;', 'patient'];
  W.forEach((t, i) => { const x = 20 + i * 101 + 30 * hash2(i, 1), y = 790 + Math.floor(hash2(i, 4) * 20) * 6.5, w = g.measureText(t).width + 10; g.fillStyle = i % 2 ? '#1d2124' : '#f4f6f5'; g.fillRect(x, y - 9, w, 18); g.fillStyle = i % 2 ? '#f4f6f5' : '#2b3034'; g.fillText(t, x + 5, y + 1); });
  // the room's name on the long window, to be read from its other side
  g.fillStyle = '#2f4fb4'; g.font = `900 66px ${SANS}`; g.fillText('PESU', 92, 986); g.fillText('52', 300, 986); g.strokeStyle = '#2f4fb4'; g.lineWidth = 7; g.beginPath(); g.arc(44, 984, 33, 0, 7); g.stroke();
  for (let i = 0; i < 6; i++) { const x = 512 + i * 80; g.fillStyle = '#17191b'; g.fillRect(x, 944, 80, 80); g.fillStyle = '#e9e7e0'; for (let k = 0; k < 7; k++) for (let m = 0; m < 2; m++) if (hash2(k + i, m + 3) > 0.35) path(g, [[x + 6 + k * 10, 950 + m * 9], [x + 14 + k * 10, 950 + m * 9], [x + 10 + k * 10, 957 + m * 9]]); g.font = `800 38px ${SANS}`; g.textAlign = 'center'; g.fillText(`0${i + 1}`, x + 40, 998); g.textAlign = 'left'; }
}

// ------------------------------------------------------------------------------------------------ surfaces that show the lamps
/** the part of the plan that the picture of the lamps covers: x0, z0, width, depth */
const BOX: UV4 = [22, -109, 42, 33];
interface Sheen { /** world heights at which the ray looks for lamps */ h: number[]; /** strength; level of the plan's mip maps: how blurred */ k: number; blur: number; /** joints: pitch along x and z, half width, how dark */ joint?: [number, number, number, number]; /** light of its own, in parts of its colour */ glow?: number; rough?: number }
function shining(m: THREE.MeshStandardMaterial, id: string, plan: THREE.Texture, o: Sheen): THREE.MeshStandardMaterial {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), j = o.joint ?? [1, 1, 0, 0], n = o.h.length;
  const q = new THREE.Vector4(o.k, o.blur, o.glow ?? 0, o.rough ?? -1);
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer); Object.assign(shader.uniforms, { uPlan: { value: plan }, uPlanBox: { value: new THREE.Vector4(...BOX) }, uShH: { value: o.h }, uShJ: { value: new THREE.Vector4(...j) }, uShQ: { value: q }, uShP: worldUniforms.uPower });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vShW;').replace('#include <project_vertex>', '#include <project_vertex>\nvShW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec3 vShW; uniform sampler2D uPlan; uniform vec4 uPlanBox, uShJ, uShQ; uniform float uShH[${n}], uShP;
float shLine(float u, float p, float w) { float d = abs(fract(u / p + 0.5) - 0.5) * p, f = fwidth(u); return (1.0 - smoothstep(w, w + f, d)) * min(1.0, 2.5 * w / (w + f)); }
void main() {`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 sN = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz), sV = normalize(vShW - cameraPosition), sR = reflect(sV, sN), sL = vec3(0.0);
  if (uShJ.w > 0.0) diffuseColor.rgb *= 1.0 - uShJ.w * max(shLine(vShW.x, uShJ.x, uShJ.z), shLine(vShW.z, uShJ.y, uShJ.z));
  if (uShQ.w >= 0.0) roughnessFactor = uShQ.w;
  for (int i = 0; i < ${n}; i++) {
    float t = (uShH[i] - vShW.y) / (abs(sR.y) < 1e-3 ? 1e-3 : sR.y); vec2 p = (vShW.xz + sR.xz * t - uPlanBox.xy) / uPlanBox.zw;
    if (t > 0.0 && t < 60.0 && p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) sL = max(sL, textureLod(uPlan, vec2(p.x, 1.0 - p.y), uShQ.y).rgb);
  }
  totalEmissiveRadiance += (sL * uShQ.x * (0.045 + 0.955 * pow(1.0 - min(1.0, abs(dot(sV, sN))), 5.0)) + diffuseColor.rgb * uShQ.z) * uShP;
}`);
  };
  m.customProgramCacheKey = () => `${key()}_p52${id}`;
  return m;
}

const texture = (w: number, h: number, draw: (g: G2) => void, clamp = true): THREE.CanvasTexture => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (clamp) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
};
/** All of the room's own materials; `lamps`: x, z, which shade; `y`: the room's floor, `lo`, `hi`: lower and upper edge of the shades over it; `glow`: other things that shine [x, z, width, depth, colour]. */
export function artMaterials(kit: WorldKit, lamps: [number, number, number][], y: number, lo: number, hi: number, glow: [number, number, number, number, string][]): void {
  if (kit.mats.has(TOP)) return;
  const one = texture(S1, S1, (g) => {
    for (let i = 0; i < 32; i++) { g.save(); g.translate((i % 4) * TW, Math.floor(i / 4) * TH); g.beginPath(); g.rect(0, 0, TW, TH); g.clip(); tableTop(g, i); g.restore(); }
    for (let i = 0; i < 8; i++) { g.save(); g.translate((i % 4) * 512, SHADE_Y + Math.floor(i / 4) * 96); g.beginPath(); g.rect(0, 0, 512, 96); g.clip(); shade(g, i); g.restore(); }
  });
  const two = texture(S2, S2, (g) => { elephant(g); g.save(); g.translate(384, 0); jali(g); g.restore(); for (let i = 0; i < 8; i++) { g.save(); g.translate(768 + (i % 2) * 128, Math.floor(i / 2) * 192); g.beginPath(); g.rect(0, 0, 128, 192); g.clip(); poster(g, i); g.restore(); } film(g); });
  const K = 24, plan = texture(BOX[2] * K, BOX[3] * K, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, BOX[2] * K, BOX[3] * K); for (const [x, z, w, d, c] of glow) { g.fillStyle = c; g.fillRect((x - BOX[0]) * K, (z - BOX[1]) * K, w * K, d * K); } for (const [x, z, s] of lamps) { g.fillStyle = SHADE_COLOR[s]; disc(g, (x - BOX[0]) * K, (z - BOX[1]) * K, 0.31 * K); } });
  const kitOne = (k: DetailKey): THREE.MeshStandardMaterial => { const s = kit.material(k) as THREE.MeshStandardMaterial, m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.customProgramCacheKey = s.customProgramCacheKey; return m; };
  const mid = y + (lo + hi) / 2, glass = new THREE.MeshStandardMaterial({ map: one, roughness: 0.16, envMapIntensity: 0.35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); glass.onBeforeCompile = (shader) => injectWorldLighting(shader); glass.customProgramCacheKey = () => 'p52glass';
  kit.mats.set(TOP, shining(glass, 'top', plan, { h: [y + lo], k: 8, blur: 1.6 }));
  kit.mats.set(LAMP, mainsPowered(new THREE.MeshBasicMaterial({ map: one, color: new THREE.Color(1.55, 1.5, 1.42) })));
  kit.mats.set(LIT, mainsPowered(new THREE.MeshBasicMaterial({ map: two, color: new THREE.Color(1.22, 1.2, 1.14) })));
  kit.mats.set(FILM, new THREE.MeshStandardMaterial({ map: two, transparent: true, roughness: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  kit.mats.set(GLOW, mainsPowered(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.9, 1.9, 1.9) })));
  kit.mats.set(FLOOR, shining(kitOne('paint'), 'floor', plan, { h: [1.3, 1.5, 1.72, 1.95, 2.2, 2.5, 2.85, 3.3].map((v) => y + v), k: 7, blur: 4.3, joint: [0.8, 0.8, 0.0022, 0.42], rough: 0.24 }));
  kit.mats.set(CEIL, shining(kitOne('paint'), 'ceil', plan, { h: [-0.75, -0.48, -0.22, 0.02, 0.22, 0.38].map((v) => mid + v), k: 4, blur: 4, joint: [3.05, 0.305, 0.004, 0.34], glow: 0.26, rough: 0.34 }));
  kit.mats.set(BEAMS, shining(kitOne('paint'), 'beam', plan, { h: [mid], k: 2, blur: 3, glow: 0.3, rough: 0.5 }));
  kit.mats.set(WOOD, shining(kitOne('wood'), 'wood', plan, { h: [mid], k: 0, blur: 3, glow: 0.14 }));
  kit.mats.set(WHITE, shining(kitOne('white'), 'white', plan, { h: [mid], k: 0, blur: 3, glow: 0.17 }));
  kit.mats.set(PANE, shining(kitOne('paint'), 'pane', plan, { h: Array.from({ length: 9 }, (_, i) => y + lo + ((hi - lo) * (i + 0.5)) / 9), k: 13, blur: 0.8, rough: 0.5 }));
}
