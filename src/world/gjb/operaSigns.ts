import * as THREE from 'three';
import { col, type WorldKit } from '../kit';
import { GJB_L1, GJB_OPERA_LOBBY as L } from '../layout';
import { worldUniforms } from '../materials';

/**
 * How one finds the Opera House from the Quad: the printed banner of the parents' evening between two columns of the porch, with
 * an arrow to the lobby on either side, a plate over the way into each of them, arrows on the corner columns and beside the porch's
 * shut door. Made up (no picture shows signs here); where the lobbies are is what the owner said.
 */
const SANS = "'Noto Sans', 'Helvetica Neue', Arial, sans-serif", KAN = "'Noto Sans Kannada', 'Kannada Sangam MN', 'Kannada MN', sans-serif";
type R = [number, number, number, number];

export function buildOperaSigns(kit: WorldKit): void {
  const W = 2048, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, text = (t: string, x: number, y: number, px: number, c: string, w = 800, f = SANS, al: CanvasTextAlign = 'center') => { g.font = `${w} ${px}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  // the banner: 2048 × 300
  const b = g.createLinearGradient(0, 0, W, 0); b.addColorStop(0, '#8f1d22'); b.addColorStop(0.5, '#b3272b'); b.addColorStop(1, '#8f1d22'); g.fillStyle = b; g.fillRect(0, 0, W, 300);
  g.fillStyle = '#f2c14e'; g.fillRect(0, 14, W, 7); g.fillRect(0, 279, W, 7);
  text('PARENTS\u2019 EVENING', W / 2, 92, 104, '#fff6df', 900); text('PESU OPERA HOUSE', W / 2, 186, 74, '#f2c14e', 800); text('ಪಿಇಎಸ್ ಯು ಒಪೆರಾ ಹೌಸ್', W / 2, 250, 40, '#fff6df', 600, KAN);
  for (const e of [-1, 1]) { // arrows to the doors
    const x = W / 2 + e * 800; g.fillStyle = '#fff6df'; g.beginPath(); g.moveTo(x + e * 130, 120); g.lineTo(x + e * 50, 62); g.lineTo(x + e * 50, 98); g.lineTo(x - e * 90, 98); g.lineTo(x - e * 90, 142); g.lineTo(x + e * 50, 142); g.lineTo(x + e * 50, 178); g.closePath(); g.fill();
    text('LOBBY', x, 224, 54, '#fff6df', 800);
  }
  // the plate: 1000 × 190, and the banner's white back
  g.fillStyle = '#12161c'; g.fillRect(0, 310, 1000, 190); g.strokeStyle = '#cfd6dd'; g.lineWidth = 6; g.strokeRect(12, 322, 976, 166);
  text('PESU OPERA HOUSE', 500, 388, 84, '#ffffff', 800); text('ಪಿಇಎಸ್ ಯು ಒಪೆರಾ ಹೌಸ್', 500, 455, 40, '#cfd6dd', 600, KAN);
  g.fillStyle = '#d9d5cb'; g.fillRect(1020, 310, 200, 190);
  // two finger plates, 400 × 190: the way to the lobby on the reader's left, on their right
  for (const [x0, e] of [[1230, -1], [1640, 1]]) {
    g.fillStyle = '#12161c'; g.fillRect(x0, 310, 400, 190); g.strokeStyle = '#cfd6dd'; g.lineWidth = 4; g.strokeRect(x0 + 8, 318, 384, 174); text('OPERA HOUSE', x0 + 200, 352, 46, '#ffffff', 800); text('ಒಪೆರಾ ಹೌಸ್', x0 + 200 - e * 60, 466, 30, '#cfd6dd', 600, KAN);
    const x = x0 + 200 + e * 20, y = 412; g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(x + e * 150, y); g.lineTo(x + e * 92, y - 34); g.lineTo(x + e * 92, y - 12); g.lineTo(x - e * 120, y - 12); g.lineTo(x - e * 120, y + 12); g.lineTo(x + e * 92, y + 12); g.lineTo(x + e * 92, y + 34); g.closePath(); g.fill();
  }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const uv = (x: number, y: number, w: number, h: number): R => [(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H], BAN = uv(0, 0, W, 300), PLATE = uv(0, 310, 1000, 190), BACK = uv(1040, 330, 160, 150), LEFT = uv(1230, 310, 400, 190), RIGHT = uv(1640, 310, 400, 190);

  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], idx: number[] = [];
  /** upright quad: middle, size, direction it faces; `sag` lets the lower edge hang through like cloth */
  const quad = (x: number, y: number, z: number, w: number, h: number, nx: number, nz: number, r: R, n = 1, sag = 0) => {
    const rx = nz, rz = -nx, o = pos.length / 3; // the reader's right
    for (let i = 0; i <= n; i++) { const u = i / n, a = (u - 0.5) * w, d = sag * Math.sin(u * Math.PI), wave = sag * 0.5 * Math.sin(u * 19); for (const v of [0, 1]) { pos.push(x + rx * a + nx * wave, y + (v - 0.5) * h - d, z + rz * a + nz * wave); nor.push(nx, 0, nz); uvs.push(r[0] + (r[2] - r[0]) * u, v ? r[3] : r[1]); } }
    for (let i = 0; i < n; i++) { const p = o + i * 2; idx.push(p, p + 2, p + 3, p, p + 3, p + 1); }
  };
  const y = GJB_L1, z = -15.02, mid = 39.5;
  quad(mid, y + 4.05, z, 11.2, 1.64, 0, -1, BAN, 24, 0.07); quad(mid, y + 4.05, z + 0.012, 11.2, 1.64, 0, 1, BACK, 24, 0.07);
  for (const e of [-1, 1]) for (const v of [-0.78, 0.78]) kit.box('dark', mid + e * 5.84, y + 4.05 + v, z + 0.03, 0.56, 0.014, 0.014, 0, col('#2a2622'));
  // over the way into the hall in the south-east corner; over the west lobby's front (towards the colonnade)
  const zm = (L.way[0] + L.way[1]) / 2, xm = (L.west.way[0] + L.west.way[1]) / 2;
  kit.box('dark', 58.7, y + 3.98, zm, 0.1, 0.74, 3.7, 0, col('#0d1014')); quad(58.645, y + 3.98, zm, 3.6, 0.68, -1, 0, PLATE);
  kit.box('dark', xm, y + 3.66, L.west.z0 - 0.47, 3.7, 0.74, 0.1, 0, col('#0d1014')); quad(xm, y + 3.66, L.west.z0 - 0.525, 3.6, 0.68, 0, -1, PLATE);
  // finger plates: on the porch's wall by the shut door and at its east end, and on both corner columns of the Quad, turned to who comes along the colonnades
  const finger = (x: number, h: number, zz: number, r: R, w = 1.5) => { kit.box('dark', x, h, zz + 0.03, w + 0.06, w * 0.475 + 0.06, 0.05, 0, col('#0d1014')); quad(x, h, zz - 0.002, w, w * 0.475, 0, -1, r); };
  finger(23.6, y + 1.75, -10.06, RIGHT); finger(56.4, y + 1.5, L.east.z0 - 0.06, LEFT); finger(20.45, y + 2.5, -16.78, RIGHT, 0.84); finger(54.55, y + 2.5, -16.78, LEFT, 0.84);

  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); G.setIndex(idx);
  const m = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0, roughness: 0.55 });
  kit.updatables.push(() => { m.emissiveIntensity = (0.05 + 0.5 * worldUniforms.uNight.value) * worldUniforms.uPower.value; });
  const mesh = new THREE.Mesh(G, m); mesh.name = 'opera:signs'; mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; kit.group.add(mesh);
}
