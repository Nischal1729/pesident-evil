import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { rng } from '../geom';
import { Chunked, col, SignAtlas, type DetailKey, type WorldKit } from '../kit';
import { ORR, type V2 } from '../layout';
import { terrainY } from '../terrain';
import { FLOOR_H as FH, HOUSE, houseColours, houseTop, type House } from './farHouses';
import { LANE } from './plan';

const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif', EN = '"Arial Narrow", "Helvetica Neue", Arial, sans-serif';
/** Invented shops: Kannada line, English line, board colour, letter colour. */
const SHOPS: [string, string, string, string][] = [
  ['ಹೊಸ ಬೆಳಕು ಸ್ಟೋರ್ಸ್', 'HOSA BELAKU STORES', '#b3161b', '#fff3d0'], ['ಮಲ್ಲಿಗೆ ಟಿಫಿನ್ ರೂಮ್', 'MALLIGE TIFFIN ROOM', '#f2c21a', '#7c1010'],
  ['ಚಂದನ ಮೆಡಿಕಲ್ಸ್', 'CHANDANA MEDICALS', '#f4f5f2', '#0b7a3b'], ['ಸಂಪಿಗೆ ಹಾರ್ಡ್‌ವೇರ್ ಮತ್ತು ಪೇಂಟ್ಸ್', 'SAMPIGE HARDWARE & PAINTS', '#1c4aa0', '#ffffff'],
  ['ನವಿಲು ಮೊಬೈಲ್ಸ್', 'NAVILU MOBILES · RECHARGE · REPAIR', '#101418', '#39d0ff'], ['ತುಂಗಾ ಬೇಕರಿ', 'TUNGA BAKERY & SWEETS', '#8e1f5a', '#ffe9a8'],
  ['ದೊಡ್ಡಮರ ಆಟೋ ವರ್ಕ್ಸ್', 'DODDAMARA AUTO WORKS', '#e8e4d8', '#a01818'], ['ಅಂಬಾರಿ ಟೈಲರ್ಸ್', 'AMBARI TAILORS · LADIES & GENTS', '#0e6b5e', '#ffffff'],
  ['ಹೊಂಗೆ ಪ್ರಾವಿಷನ್ ಸ್ಟೋರ್', 'HONGE PROVISION STORE', '#e2701a', '#ffffff'], ['ಗಾಳಿಪಟ ಪ್ರಿಂಟ್ಸ್', 'GAALIPATA PRINTS & BINDING', '#ffffff', '#123a8c'],
  ['ಸಿಹಿ ಜ್ಯೂಸ್ ಸೆಂಟರ್', 'SIHI JUICE CENTRE', '#2f8f2a', '#fff6b0'], ['ಪಾರಿಜಾತ ಆಪ್ಟಿಕಲ್ಸ್', 'PARIJATHA OPTICALS', '#f6f6f6', '#5a1c86'],
  ['ಕೋಗಿಲೆ ಮ್ಯೂಸಿಕ್', 'KOGILE MUSIC CLASSES', '#5a2a86', '#ffffff'], ['ರಾಗಿ ಮನೆ', 'RAAGI MANE · MESS & CATERING', '#7a3f14', '#ffe7b8'],
  ['ಜೋಳಿಗೆ ಸ್ಟೇಷನರಿ', 'JOLIGE STATIONERY & GIFTS', '#d81f4c', '#ffffff'], ['ಬೆಳ್ಳಿ ಚುಕ್ಕಿ ಸಲೂನ್', 'BELLI CHUKKI SALOON', '#15171a', '#f1c24a'],
];
const inBox = (h: House, x: number, z: number, m: number): boolean => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.rot), s = Math.sin(h.rot); return Math.abs(dx * c - dz * s) < h.w / 2 + m && Math.abs(dx * s + dz * c) < h.d / 2 + m; };

/** Houses a player stands in front of: along the Ring Road by the main gate and along the lane by the back gate. */
export function isNear(h: House): boolean {
  if (!h.near || h.kind === HOUSE.tower) return false;
  const dx = h.x - ORR.origin[0], dz = h.z - ORR.origin[1], t = dx * ORR.dir[0] + dz * ORR.dir[1], o = dx * ORR.dir[1] - dz * ORR.dir[0];
  if (t > 15 && t < 262 && o > 24 && o < 48) return true;
  if (t > 138 && t < 250 && o < -26 && o > -52) return true;
  return h.x > LANE.x1 - 2 && h.x < LANE.x1 + 24 && h.z > -200 && h.z < -112;
}

/** Real geometry for the first rows: shops with shutters and boards, balconies, grilles, sunshades, stair heads, tanks, solar heaters. */
export function buildNearHouses(group: THREE.Group, kit: WorldKit, list: House[]): void {
  const B = new Chunked({ color: true }, 400), atlas = new SignAtlas(1024, 1024), signs = new GeoBuffer();
  const boards = SHOPS.map(([kn, en, bg, fg], i) => atlas.add(500, 104, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.globalAlpha = 0.6; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const put = (s: string, y: number, size: number, f: string) => { let z = size; do g.font = `700 ${z}px ${f}`; while (g.measureText(s).width > w - 34 && --z > 10); g.fillText(s, w / 2, y); };
    put(kn, h * 0.38, 46, KN); put(en, h * 0.76, 28, EN);
    g.globalAlpha = 0.1; g.fillStyle = '#3a2c1c'; for (let k = 0; k < 26; k++) g.fillRect(((k * 97 + i * 31) % w), 0, 1 + (k % 4), h * (0.3 + ((k * 37) % 60) / 100)); g.globalAlpha = 1;
  }));
  atlas.pack();
  const conc = col('#a5a097'), white = col('#e8e4da'), dark = col('#1b1d20'), glass = col('#2b363d'), steel = col('#8f9498'), brown = col('#5a3825'), black = col('#17181a');
  const SHUT = ['#3f5d86', '#6f767a', '#2f6b52', '#8a8f92', '#7a3126', '#4a6f8c'].map(col), CLOTH = ['#b4323a', '#e7e3d7', '#2f5fa0', '#d79a2a', '#4b8a57', '#7a3f8a', '#c96f8f'].map(col);
  for (const h of list) {
    const r = rng(h.seed * 613 + h.i * 7 + 5), { wall, accent } = houseColours(h), cs = Math.cos(h.rot), sn = Math.sin(h.rot), W = h.w, D = h.d, top = houseTop(h);
    const at = (u: number, v: number): V2 => [h.x + cs * u + sn * v, h.z - sn * u + cs * v];
    const ys = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => terrainY(...at((a * W) / 2, (b * D) / 2))), g = Math.max(...ys), lo = Math.min(...ys);
    const box = (k: DetailKey, u: number, y: number, v: number, su: number, sy: number, sv: number, c: THREE.Color) => { const [x, z] = at(u, v); B.get(k, h.x, h.z).box(x, g + y, z, su, sy, sv, h.rot, c, 0.5); };
    const shop = h.kind === HOUSE.shop, vf = D / 2, rec = shop ? 1.0 : 0, bays = Math.max(1, Math.floor((W - 0.4) / 3.1)), bw = W / bays, trim = r() < 0.5 ? accent : white;
    if (h.kind === HOUSE.shed) { // workshop under a tin roof
      box('plaster', 0, (top - 1.2 + lo - g) / 2, 0, W, top - 1.2 - lo + g, D, wall); box('metal', 0, top - 1.1, 0, W + 0.8, 0.12, D + 0.8, steel); box('metal', 0, 1.7, vf + 0.04, Math.min(4, W - 1), 3.2, 0.08, SHUT[h.seed % 6]);
      continue;
    }
    // body: the ground floor of a shop house stands back under the floors above
    box('plaster', 0, (FH + lo - g) / 2 - 0.1, -rec / 2, W, FH - lo + g + 0.2, D - rec, wall);
    if (h.lv > 1) box('plaster', 0, (FH + top) / 2, 0, W, top - FH, D, wall);
    // windows with a frame, grille and sunshade; doors
    const window = (u: number, y: number, w: number, hh: number, side: 0 | 1 | -1, grille: boolean) => {
      const o = (k: DetailKey, du: number, dy: number, dv: number, su: number, sy: number, sv: number, c: THREE.Color) => side ? box(k, side * (W / 2 + dv), y + dy, u + du, sv, sy, su, c) : box(k, u + du, y + dy, vf + dv, su, sy, sv, c);
      o('paint', 0, 0, 0.02, w + 0.14, hh + 0.14, 0.06, white); o('glass', 0, 0, 0.045, w, hh, 0.04, glass.clone().multiplyScalar(0.7 + r() * 0.7));
      for (let k = 1; k < 3; k++) o('paint', -w / 2 + (w * k) / 3, 0, 0.06, 0.05, hh, 0.04, white);
      if (grille) { for (let k = 0; k < 7; k++) o('dark', -w / 2 + (w * (k + 0.5)) / 7, 0, 0.12, 0.018, hh, 0.018, dark); for (const e of [-0.3, 0.3]) o('dark', 0, e * hh, 0.12, w, 0.025, 0.02, dark); }
      o('concrete', 0, hh / 2 + 0.16, 0.24, w + 0.5, 0.08, 0.52, trim); o('concrete', 0, -hh / 2 - 0.1, 0.08, w + 0.2, 0.06, 0.16, conc);
    };
    const free = (s: 1 | -1) => { const [x, z] = at(s * (W / 2 + 1.4), D * 0.2); return !list.some((q) => q !== h && inBox(q, x, z, 0)); };
    for (const s of [1, -1] as const) if (free(s)) for (let f = 0; f < h.lv; f++) for (const v of [-0.22, 0.24]) if (r() < 0.75) window(v * D, f * FH + 1.65, r() < 0.4 ? 0.6 : 1.05, r() < 0.4 ? 0.6 : 1.1, s, f === 0);
    const balc = 0.35 + r() * 0.4, wide = r() < 0.45, solid = r() < 0.5;
    for (let f = 0; f < h.lv; f++) {
      const y0 = f * FH;
      if (f > 0) box('concrete', 0, y0, 0.05, W + 0.08, 0.2, D + 0.06, trim);
      if (f === 0 && shop) continue;
      const open: number[] = [];
      for (let b = 0; b < bays; b++) {
        const u = -W / 2 + (b + 0.5) * bw;
        if (f > 0 && (wide || r() < balc)) { open.push(b); box('paint', u - 0.55, y0 + 1.13, vf + 0.02, 0.95, 2.1, 0.06, brown); window(u + 0.72, y0 + 1.55, 0.95, 1.15, 0, false); continue; }
        if (f === 0 && b === Math.floor(bays / 2)) { box('paint', u, 1.15, vf + 0.02, 1.15, 2.2, 0.07, brown); box('concrete', u, 0.08, vf + 0.5, 1.8, 0.2, 1.1, conc); box('concrete', u, 2.55, vf + 0.5, 2.0, 0.1, 1.0, trim); continue; }
        window(u, y0 + 1.6, Math.min(1.6, bw - 0.9), 1.25, 0, r() < 0.6);
        if (r() < 0.12) { box('white', u + bw / 2 - 0.5, y0 + 2.55, vf + 0.17, 0.8, 0.55, 0.32, white); box('dark', u + bw / 2 - 0.55, y0 + 2.55, vf + 0.335, 0.42, 0.42, 0.01, dark); }
      }
      // balconies: neighbouring bays run together; a parapet in the second colour or steel bars, washing on some
      for (let i = 0; i < open.length;) {
        let j = i; while (j + 1 < open.length && open[j + 1] === open[j] + 1) j++;
        const u0 = -W / 2 + open[i] * bw + 0.15, u1 = -W / 2 + (open[j] + 1) * bw - 0.15, um = (u0 + u1) / 2, w = u1 - u0, dep = 1.05;
        box('concrete', um, y0 + 0.02, vf + dep / 2, w, 0.16, dep, conc);
        if (solid) { box('plaster', um, y0 + 0.52, vf + dep - 0.06, w, 0.86, 0.1, accent); for (const e of [u0 + 0.05, u1 - 0.05]) box('plaster', e, y0 + 0.52, vf + dep / 2, 0.1, 0.86, dep, accent); box('concrete', um, y0 + 0.97, vf + dep - 0.06, w + 0.08, 0.06, 0.18, white); } else {
          box('dark', um, y0 + 1.0, vf + dep - 0.05, w, 0.05, 0.05, dark); for (const e of [u0 + 0.03, u1 - 0.03]) box('dark', e, y0 + 1.0, vf + dep / 2, 0.05, 0.05, dep, dark);
          const n = Math.round(w / 0.16); for (let k = 0; k <= n; k++) box('dark', u0 + (w * k) / n, y0 + 0.54, vf + dep - 0.05, 0.018, 0.9, 0.018, dark);
        }
        if (r() < 0.35) for (let k = 0, u = u0 + 0.4; u < u1 - 0.4 && k < 5; k++, u += 0.55 + r() * 0.3) box('paint', u, y0 + 1.75 - r() * 0.1, vf + dep - 0.2, 0.42 + r() * 0.12, 0.6 + r() * 0.3, 0.02, CLOTH[Math.floor(r() * 7)]);
        i = j + 1;
      }
    }
    if (shop) { // rolling shutters between pillars, a sign board over each, a step and now and then an awning
      box('concrete', 0, 0.09, vf - 0.3, W, 0.24, 1.7, conc);
      for (let b = 0; b <= bays; b++) box('plaster', Math.min(W / 2 - 0.16, Math.max(-W / 2 + 0.16, -W / 2 + b * bw)), FH / 2, vf - 0.5, 0.32, FH, 1.0, wall);
      let last = -1;
      for (let b = 0; b < bays; b++) {
        const u = -W / 2 + (b + 0.5) * bw, w = bw - 0.4, up = r() < 0.16 ? 1.3 : 0, c = SHUT[Math.floor(r() * 6)], v = vf - rec + 0.07;
        if (up) { box('dark', u, 1.4, v - 0.03, w, 2.4, 0.04, black); box('wood', u, 0.75, v + 0.25, w * 0.8, 0.95, 0.5, brown); }
        for (let k = 0; k < 12; k++) { const y = 0.32 + up + k * ((2.3 - up) / 12); box('metal', u, y, v + (k % 2) * 0.025, w, (2.3 - up) / 12, 0.05, c); }
        box('metal', u, 2.62, v + 0.12, w, 0.3, 0.3, steel);
        const two = bays > 1 && b + 1 < bays && r() < 0.4, sw = (two ? 2 : 1) * bw - 0.25, su = two ? u + bw / 2 : u;
        if (last < b) {
          let k = Math.floor(r() * SHOPS.length); if (r() < 0.06) k = -1;
          box('metal', su, FH - 0.02, vf + 0.12, sw, 0.86, 0.2, k < 0 ? steel : col(SHOPS[k][2]).multiplyScalar(0.8));
          if (k >= 0) { const a = at(su - sw / 2, vf + 0.225), e = at(su + sw / 2, vf + 0.225), q = boards[k], H = Math.min(0.8, sw * 0.208), y = g + FH - 0.02 - H / 2, i0 = signs.vert(a[0], y, a[1], sn, 0, cs, q[0], q[1]); signs.vert(e[0], y, e[1], sn, 0, cs, q[2], q[1]); signs.vert(e[0], y + H, e[1], sn, 0, cs, q[2], q[3]); signs.vert(a[0], y + H, a[1], sn, 0, cs, q[0], q[3]); signs.quad(i0, i0 + 1, i0 + 2, i0 + 3); }
          last = two ? b + 1 : b;
        }
        if (r() < 0.22) { const [x0, z0] = at(u - w / 2, vf + 0.15), [x1, z1] = at(u + w / 2, vf + 0.15), [x2, z2] = at(u + w / 2, vf + 1.7), [x3, z3] = at(u - w / 2, vf + 1.7), q = B.get('paint', h.x, h.z), cc = CLOTH[Math.floor(r() * 5)], n0: [number, number, number] = [sn * 0.4, 0.9, cs * 0.4]; const id = [[x0, 2.62, z0], [x1, 2.62, z1], [x2, 2.15, z2], [x3, 2.15, z3]].map(([x, y, z], i) => q.vert(x, g + y, z, ...n0, i === 1 || i === 2 ? w : 0, i > 1 ? 1.6 : 0, cc)); q.quad(id[0], id[3], id[2], id[1]); const jd = [[x0, 2.61, z0], [x1, 2.61, z1], [x2, 2.14, z2], [x3, 2.14, z3]].map(([x, y, z]) => q.vert(x, g + y, z, -n0[0], -n0[1], -n0[2], 0, 0, cc)); q.quad(jd[0], jd[1], jd[2], jd[3]); }
      }
    }
    // terrace: parapet, stair head, tanks on it, a solar water heater, dish, reinforcement left for the next floor
    for (const [u, v, su, sv] of [[0, vf - 0.07, W, 0.14], [0, -vf + 0.07, W, 0.14], [W / 2 - 0.07, 0, 0.14, D], [-W / 2 + 0.07, 0, 0.14, D]]) { box('plaster', u, top + 0.45, v, su, 0.9, sv, wall); box('concrete', u, top + 0.93, v, su + 0.08, 0.07, sv + 0.08, trim); }
    box('concrete', 0, top + 0.02, 0, W, 0.06, D, conc);
    const s = r() < 0.5 ? 1 : -1, su = s * (W / 2 - 1.75), sv = -vf + 2.2 + r() * Math.max(0, D - 6), [tx, tz] = at(su, sv);
    box('plaster', su, top + 1.35, sv, 3.0, 2.7, 3.4, wall.clone().multiplyScalar(0.96)); box('concrete', su, top + 2.75, sv, 3.3, 0.12, 3.7, trim); box('paint', su - s * 1.52, top + 1.05, sv + 0.6, 0.05, 2.0, 0.85, brown);
    const tank = r() < 0.75 ? black : r() < 0.5 ? white : col('#3a6ea8');
    { const b = B.get('paint', h.x, h.z); b.cylinder(tx, g + top + 2.8, tz, 0.62, 1.15, 12, tank); b.cylinder(tx, g + top + 3.95, tz, 0.24, 0.16, 8, tank); if (r() < 0.5) { const q = at(su + 0.2, sv + 1.25); b.cylinder(q[0], g + top + 2.8, q[1], 0.5, 0.95, 12, tank); } }
    if (r() < 0.55) { // solar water heater: a leaning black collector, the drum over its upper edge
      const u = -s * (W / 2 - 1.9), v = r() * 2 - 1; for (let k = 0; k < 6; k++) box('glass', u, top + 0.45 + k * 0.17, v + 0.7 - k * 0.26, 1.9, 0.06, 0.28, col('#10141c')); box('metal', u, top + 1.62, v - 0.85, 2.1, 0.5, 0.5, white); for (const e of [-0.9, 0.9]) box('metal', u + e, top + 0.7, v - 0.85, 0.05, 1.4, 0.05, steel);
    }
    if (r() < 0.4) for (const e of [-1, 1]) for (let k = 0; k < 4; k++) box('dark', e * (W / 2 - 0.3) + (k % 2) * 0.12, top + 1.5, vf - 0.3 + (k >> 1) * 0.12, 0.02, 1.2 + r() * 0.4, 0.02, col('#5a3626'));
    // down pipe
    { const u = (r() < 0.5 ? -1 : 1) * (W / 2 - 0.25); box('paint', u, FH + (top - FH) / 2, vf + 0.09, 0.1, top - FH, 0.1, r() < 0.5 ? white : steel); }
  }
  B.build(group, (k) => kit.material(k), (k) => ({ cast: k === 'plaster' || k === 'concrete', receive: true }));
  const tex = new THREE.CanvasTexture(atlas.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(signs.toGeometry(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 })); m.name = 'signs:city'; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m);
}
