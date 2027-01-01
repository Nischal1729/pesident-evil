import * as THREE from 'three';
import { GeoBuffer } from './buildings';
import { SignAtlas, type WorldKit } from './kit';
import { worldUniforms } from './materials';

type UV = [number, number, number, number];
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif', HAND = '"Marker Felt", "Comic Sans MS", "Segoe Print", cursive';
const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif';

/**
 * Signs inside the boys' hostel (hostelRooms.ts) and the canteen of the food court (canteen.ts), after the hostel film of 2021. What they
 * say is ours where the film shows a company's or a person's name.
 */
export interface HostelSigns {
  mess: UV; /** the blocks behind the hostel, arrow down */ blocks: UV; stair: UV; exit: UV; /** rules on a long banner */ banner: UV; /** numbers over the doors, 001 … 006 */ doors: UV[]; /** under a door's number */ rooms: UV[]; medic: UV;
  /** printed lists on a board 1.8 × 1.25 */ lists: UV[]; hand: UV; waste: UV; clock: UV; /** poster of a plate of food */ meal: UV; /** menu of the week on a screen */ tv: UV; water: UV;
  /** canteen: price list, hand-written sheet, self service, no smoking, name over the counter */ prices: UV; note: UV; self: UV; smoke: UV; canteen: UV;
}

/** A sheet of its own (the campus's common one is full): the signs of one room are two meshes that are drawn with the room. */
let sheet: { uv: HostelSigns; matte: THREE.Material; glow: THREE.Material } | null = null;
/** The kit with `signQuad` led to this sheet; `meshes` go into the room's group once everything is hung up. */
export function hostelSigns(kit: WorldKit): { k: WorldKit; S: HostelSigns; meshes: () => THREE.Mesh[] } {
  if (!sheet) {
    const A = new SignAtlas(1024, 1152), uv = draw(A); A.pack(); const map = new THREE.CanvasTexture(A.canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const o = { map, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const glow = new THREE.MeshStandardMaterial({ ...o, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 }); kit.updatables.push(() => { glow.emissiveIntensity = 0.75 * worldUniforms.uPower.value; }); sheet = { uv, matte: new THREE.MeshStandardMaterial(o), glow };
  }
  const { uv, matte, glow } = sheet, k = Object.create(kit) as WorldKit, m = new GeoBuffer(), g = new GeoBuffer(); k.signMatte = m; k.signGlow = g;
  return { k, S: uv, meshes: () => ([[m, matte, 'signs:room'], [g, glow, 'signs:roomglow']] as const).filter(([b]) => b.vertexCount).map(([b, mat, name]) => { const q = new THREE.Mesh(b.toGeometry(), mat); q.name = name; q.receiveShadow = true; q.matrixAutoUpdate = false; q.updateMatrix(); return q; }) };
}

function draw(A: SignAtlas): HostelSigns {
  type G = CanvasRenderingContext2D;
  const mid = (g: G) => { g.textAlign = 'center'; g.textBaseline = 'middle'; }, left = (g: G) => { g.textAlign = 'left'; g.textBaseline = 'middle'; };
  const text = (g: G, t: string, x: number, y: number, size: number, c: string, weight = '700', face = SANS, maxW = 1e9) => { g.font = `${weight} ${size}px ${face}`; while (g.measureText(t).width > maxW && size > 7) { size -= 1; g.font = `${weight} ${size}px ${face}`; } g.fillStyle = c; g.fillText(t, x, y); };
  const down = (g: G, x: number, y0: number, y1: number, w: number, c: string) => { g.fillStyle = c; g.fillRect(x - w / 2, y0, w, y1 - y0 - w * 1.4); g.beginPath(); g.moveTo(x - w * 1.3, y1 - w * 1.9); g.lineTo(x + w * 1.3, y1 - w * 1.9); g.lineTo(x, y1); g.fill(); };
  const plate = (w: number, h: number, bg: string, c: string, rows: [string, number, number, string?][]) => A.add(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); mid(g); for (const [t, y, s, f] of rows) text(g, t, W / 2, H * y, H * s, c, '700', f ?? SANS, W * 0.92); });
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  /** A typed sheet: heading, lines, sometimes a table. */
  const page = (g: G, x: number, y: number, w: number, h: number, table = false) => {
    g.fillStyle = '#f5f5f1'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(60,60,60,.25)'; g.lineWidth = 0.7; g.strokeRect(x, y, w, h); g.fillStyle = '#3a3c40'; g.fillRect(x + w * 0.2, y + h * 0.06, w * 0.6, 2); g.fillStyle = 'rgba(50,52,58,.62)';
    if (table) { g.strokeStyle = 'rgba(50,52,58,.5)'; for (let k = 0; k <= 9; k++) { g.beginPath(); g.moveTo(x + w * 0.08, y + h * (0.16 + k * 0.08)); g.lineTo(x + w * 0.92, y + h * (0.16 + k * 0.08)); g.stroke(); if (k < 9) for (const q of [0.12, 0.36, 0.7]) g.fillRect(x + w * q, y + h * (0.19 + k * 0.08), w * (0.1 + r() * 0.12), 1.3); } for (const q of [0.08, 0.32, 0.66, 0.92]) { g.beginPath(); g.moveTo(x + w * q, y + h * 0.16); g.lineTo(x + w * q, y + h * 0.88); g.stroke(); } }
    else for (let k = 0; k < 15; k++) g.fillRect(x + w * 0.1, y + h * (0.15 + k * 0.05), w * (k % 5 === 4 ? 0.35 : 0.62 + r() * 0.18), 1.2);
  };
  return {
    mess: A.add(640, 128, (g, w, h) => { // yellow board with a tumbler of mango juice, white plate at the right (1:12)
      const x1 = 452, gr = g.createLinearGradient(0, 0, x1, 0); gr.addColorStop(0, '#f3c421'); gr.addColorStop(0.55, '#f0b51c'); gr.addColorStop(1, '#dd7a1b'); g.fillStyle = gr; g.fillRect(0, 0, x1, h); mid(g);
      for (const [x, y, q, a] of [[58, 66, 40, 0.3], [112, 84, 26, -0.5]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#e98a1d'; g.beginPath(); g.ellipse(0, 0, q, q * 0.74, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,226,120,.55)'; g.beginPath(); g.ellipse(-q * 0.3, -q * 0.25, q * 0.34, q * 0.2, 0, 0, 7); g.fill(); g.fillStyle = '#4c8a34'; g.beginPath(); g.ellipse(q * 0.6, -q * 0.7, q * 0.42, q * 0.15, -0.5, 0, 7); g.fill(); g.restore(); }
      text(g, 'MANGO SEASON', 258, 50, 38, '#b3261e', '900', SANS, 230); text(g, 'fresh at the counter, till it is over', 258, 86, 15, '#5a2a12', '600');
      g.fillStyle = 'rgba(255,244,214,.92)'; g.beginPath(); g.moveTo(394, 20); g.lineTo(438, 20); g.lineTo(430, 112); g.lineTo(402, 112); g.fill(); g.fillStyle = '#eb9a22'; g.beginPath(); g.moveTo(396, 38); g.lineTo(436, 38); g.lineTo(429, 109); g.lineTo(403, 109); g.fill();
      g.fillStyle = '#e9e8e2'; g.fillRect(x1, 0, w - x1, h); text(g, 'ಹಾಸ್ಟೆಲ್ ಮೆಸ್', (x1 + w) / 2, 30, 27, '#22262b', '700', KN, 170); text(g, 'PES', (x1 + w) / 2, 66, 30, '#22262b', '800'); text(g, 'HOSTEL MESS', (x1 + w) / 2, 98, 24, '#22262b', '800', SANS, 170);
    }),
    blocks: A.add(300, 172, (g, w, h) => { g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); left(g); for (const [i, a, b] of [[0, 'IT', '-BLOCK'], [1, 'MESS', '-BLOCK'], [2, 'MM', '-BLOCK'], [3, 'NB  &', 'NBX']] as const) { text(g, a, 16, 30 + i * 37, 30, '#f1f1ee', '800'); text(g, b, 112, 30 + i * 37, 30, '#f1f1ee', '800'); } down(g, 262, 14, 156, 16, '#f1f1ee'); }),
    stair: A.add(300, 74, (g, w, h) => { g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); g.fillStyle = '#8c8c88'; g.fillRect(117, 0, 3, h); mid(g); text(g, 'SALOON', 68, 20, 19, '#f1f1ee', '800'); text(g, 'TIMINGS', 68, 40, 10, '#f1f1ee'); text(g, '6.30 am to 9.30 pm', 68, 55, 9, '#f1f1ee'); down(g, 18, 12, 64, 7, '#f1f1ee'); text(g, 'READING ROOM', 220, 19, 17, '#f1f1ee', '800'); text(g, '&', 220, 37, 14, '#f1f1ee', '800'); text(g, 'LAUNDRY', 220, 56, 17, '#f1f1ee', '800'); down(g, 138, 12, 64, 7, '#f1f1ee'); }),
    exit: A.add(104, 50, (g, w, h) => { g.fillStyle = '#0f7a43'; g.fillRect(0, 0, w, h); g.fillStyle = '#eef3ee'; g.fillRect(8, 10, 30, 30); g.fillStyle = '#0f7a43'; g.beginPath(); g.moveTo(12, 25); g.lineTo(22, 15); g.lineTo(22, 21); g.lineTo(34, 21); g.lineTo(34, 29); g.lineTo(22, 29); g.lineTo(22, 35); g.fill(); mid(g); text(g, 'FIRE', 71, 17, 18, '#eef3ee', '800'); text(g, 'EXIT', 71, 36, 18, '#eef3ee', '800'); }),
    banner: A.add(190, 500, (g, w, h) => {
      g.fillStyle = '#e8eaea'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9b93a'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 62); g.quadraticCurveTo(w / 2, 104, 0, 62); g.fill(); mid(g); text(g, 'HOSTEL', w / 2, 30, 30, '#8c1f1c', '900'); text(g, 'LIVING TOGETHER', w / 2, 58, 14, '#5b2a12', '800');
      const L = ['Carry your card.', 'Back by half past nine.', 'Lights low after eleven.', 'Keep the corridors clear.', 'Turn the tap off.', 'Waste no food.', 'Ask before you borrow.', 'Tell the warden if ill.']; left(g);
      L.forEach((t, i) => { const y = 124 + i * 43; text(g, `${i + 1}`, 14, y, 19, i % 2 ? '#1e4f93' : '#b3261e', '900'); text(g, t, 36, y - 4, 14, '#23262b', '800', SANS, 146); g.fillStyle = 'rgba(40,44,52,.5)'; g.fillRect(36, y + 8, 128 - (i % 3) * 22, 1.6); g.fillRect(36, y + 14, 96 + (i % 4) * 9, 1.6); }); g.fillStyle = '#1e4f93'; g.fillRect(0, h - 26, w, 26); mid(g); text(g, 'WARDEN · GROUND FLOOR', w / 2, h - 12, 12, '#eef2f5', '800');
    }),
    doors: ['001', '002', '003', '004', '005', '006'].map((t) => plate(64, 26, '#d9d6cb', '#22262b', [[t, 0.56, 0.8]])),
    rooms: [['WARDEN'], ['OFFICE'], ['SICK ROOM', '24 hours'], ['STORE'], ['DINING OFFICE']].map(([t, u]) => A.add(160, 44, (g, w, h) => { g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h); mid(g); text(g, t, w / 2, u ? 15 : h / 2 + 1, 20, '#eeeeea', '700', SANS, w - 14); if (u) text(g, u, w / 2, 33, 11, '#c9cac6', '600'); })),
    medic: A.add(70, 158, (g, w, h) => { g.fillStyle = '#e9e7e0'; g.fillRect(0, 0, w, 78); g.fillStyle = '#c8252c'; g.fillRect(27, 12, 16, 54); g.fillRect(8, 31, 54, 16); for (const [y, t] of [[82, 'OUT OF HOURS'], [121, 'RING THE BELL']] as const) { g.fillStyle = '#1b1c1f'; g.fillRect(0, y, w, h > y ? 36 : 0); mid(g); text(g, t, w / 2, y + 14, 9, '#eeeeea', '700', SANS, w - 6); g.fillStyle = 'rgba(238,238,234,.6)'; g.fillRect(10, y + 24, 50, 1.5); g.fillRect(16, y + 29, 38, 1.5); } }),
    lists: [0, 1, 2].map((k) => A.add(270, 188, (g, w, h) => { g.fillStyle = k === 2 ? '#e4e6e5' : '#dfe1e2'; g.fillRect(0, 0, w, h); if (k === 0) { for (let i = 0; i < 4; i++) { page(g, 10 + i * 46, 12, 44, 62, true); page(g, 12 + i * 50, 86, 48, 66, i % 2 === 0); } } else if (k === 1) for (const [x, y] of [[8, 14], [58, 16], [128, 12], [178, 15]]) page(g, x, y, 47, 66); else { page(g, 196, 20, 40, 56); page(g, 150, 24, 40, 56, true); left(g); text(g, 'Lists for the new rooms:', 14, 26, 11, '#2a3f9c', '600', HAND); text(g, 'see the warden, desk 2', 14, 42, 11, '#2a3f9c', '600', HAND); text(g, 'bring photo + card', 14, 64, 11, '#b3261e', '600', HAND); } })),
    hand: plate(132, 30, '#17181b', '#f1f1ee', [['HAND WASH', 0.55, 0.68]]),
    waste: plate(120, 50, '#17181b', '#f1f1ee', [['DO NOT', 0.3, 0.38], ['WASTE FOOD', 0.72, 0.38]]),
    clock: A.add(96, 96, (g, w, h) => {
      g.fillStyle = '#4b2c1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ecebe5'; g.beginPath(); g.arc(48, 48, 36, 0, 7); g.fill(); g.strokeStyle = '#22262b'; for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; g.lineWidth = k % 3 ? 2 : 4; g.beginPath(); g.moveTo(48 + Math.cos(a) * 30, 48 + Math.sin(a) * 30); g.lineTo(48 + Math.cos(a) * 34, 48 + Math.sin(a) * 34); g.stroke(); }
      for (const [a, l, t] of [[-1.05, 18, 4], [2.62, 27, 2.6]]) { g.lineWidth = t; g.beginPath(); g.moveTo(48, 48); g.lineTo(48 + Math.cos(a) * l, 48 + Math.sin(a) * l); g.stroke(); } g.fillStyle = '#22262b'; g.beginPath(); g.arc(48, 48, 3, 0, 7); g.fill();
    }),
    meal: A.add(190, 250, (g, w, h) => { // plate of a meal seen from above, on black (the poster by the kitchen door, 1:14)
      g.fillStyle = '#1c1512'; g.fillRect(0, 0, w, h); g.save(); g.translate(w * 0.5, h * 0.62); g.fillStyle = '#b9bdbf'; g.beginPath(); g.arc(0, 0, 84, 0, 7); g.fill(); g.fillStyle = '#8f9496'; g.beginPath(); g.arc(0, 0, 76, 0, 7); g.fill();
      g.fillStyle = '#f0ead8'; g.beginPath(); g.ellipse(-8, 12, 34, 28, 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(160,140,100,.5)'; g.lineWidth = 1; for (let k = 0; k < 40; k++) { const a = r() * 6.28, q = r() * 26, x = -8 + Math.cos(a) * q, y = 12 + Math.sin(a) * q * 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 2); g.stroke(); }
      for (const [x, y, c] of [[-46, -28, '#b5541c'], [-12, -48, '#d6a12c'], [30, -42, '#6f8a2f'], [52, -8, '#8c2f1a'], [44, 32, '#ece6d6']] as const) { g.fillStyle = '#d5d8d9'; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); } g.fillStyle = '#c98b45'; g.beginPath(); g.ellipse(8, 54, 34, 12, -0.15, 0, 7); g.fill(); g.fillStyle = '#4c8a34'; for (const [x, y] of [[-30, 44], [-22, 50], [-36, 50]]) { g.beginPath(); g.ellipse(x, y, 9, 4, x, 0, 7); g.fill(); } g.restore();
      mid(g); g.fillStyle = '#c8252c'; g.fillRect(w - 52, 0, 40, 46); text(g, 'EAT', w - 32, 16, 15, '#fff6e4', '900'); text(g, 'WELL', w - 32, 32, 12, '#fff6e4', '900'); text(g, 'Take what you eat.', 68, 26, 14, '#f2e7d2', '600', HAND, 120); text(g, 'Eat what you take.', 68, 46, 14, '#f2e7d2', '600', HAND, 120);
    }),
    tv: A.add(224, 126, (g, w, h) => { g.fillStyle = '#1577ae'; g.fillRect(0, 0, w, h); g.fillStyle = '#0d5c8c'; g.fillRect(0, 0, w, 26); mid(g); text(g, 'MESS No. 1  ·  TODAY', w / 2, 14, 14, '#eaf6fb', '800'); left(g); [['Breakfast', 'idli, vada, chutney'], ['Lunch', 'rice, sambar, palya'], ['Snacks', 'tea, biscuits'], ['Dinner', 'not served']].forEach(([a, b], i) => { text(g, a, 12, 44 + i * 21, 12, '#ffe59a', '800'); text(g, b, 92, 44 + i * 21, 12, i === 3 ? '#ffb3a6' : '#eaf6fb', '600'); }); }),
    water: plate(150, 34, '#1e5ea8', '#eef4f8', [['DRINKING WATER', 0.55, 0.56]]),
    prices: A.add(250, 190, (g, w, h) => { g.fillStyle = '#8c2420'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2ead6'; g.fillRect(6, 34, w - 12, h - 40); mid(g); text(g, 'PRICE LIST', w / 2, 18, 20, '#f6ecd2', '900'); const P: [string, string][] = [['Veg puff', '25'], ['Egg puff', '30'], ['Samosa', '20'], ['Masala dosa', '50'], ['Lemon rice', '40'], ['Noodles', '60'], ['Tea', '15'], ['Coffee', '20'], ['Lime soda', '30'], ['Fruit bowl', '45'], ['Curd rice', '40'], ['Bun butter', '25']]; P.forEach(([t, p], i) => { const x = 14 + (i % 2) * 120, y = 50 + Math.floor(i / 2) * 23; left(g); text(g, t, x, y, 13, '#2b1d14', '700'); g.textAlign = 'right'; text(g, p, x + 106, y, 13, '#8c2420', '800'); }); }),
    note: A.add(120, 160, (g, w, h) => { g.fillStyle = '#f3f1e6'; g.fillRect(0, 0, w, h); left(g); ['TODAY', 'Lemon rice', 'Curd rice', 'Chapati, kurma', 'Noodles', '', 'NO CHANGE,', 'pay exact please'].forEach((t, i) => text(g, t, 10, 16 + i * 19, i ? 13 : 16, i > 5 ? '#b3261e' : '#22318c', '600', HAND, 104)); }),
    self: plate(190, 40, '#1f7a46', '#f2f4ee', [['SELF SERVICE', 0.55, 0.6]]),
    smoke: A.add(96, 96, (g, w, h) => { g.fillStyle = '#eeece4'; g.fillRect(0, 0, w, h); g.fillStyle = '#22262b'; g.fillRect(24, 38, 40, 9); g.fillStyle = '#c87a2a'; g.fillRect(64, 38, 9, 9); g.strokeStyle = '#c8252c'; g.lineWidth = 7; g.beginPath(); g.arc(48, 42, 31, 0, 7); g.moveTo(26, 20); g.lineTo(70, 64); g.stroke(); mid(g); text(g, 'NO SMOKING', 48, 86, 12, '#c8252c', '800'); }),
    canteen: A.add(420, 76, (g, w, h) => { g.fillStyle = '#8f2c22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c64a'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); mid(g); text(g, 'ಕ್ಯಾಂಟೀನ್', 84, h / 2 + 2, 30, '#f6e9c8', '700', KN, 140); text(g, 'CANTEEN', 272, h / 2 + 3, 44, '#f6e9c8', '900', SANS, 240); }),
  };
}
