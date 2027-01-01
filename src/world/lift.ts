import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lightPool } from '../render/LightPool';
import { CABIN, LIFT, type LiftState } from '../sim/lift';
import type { World } from '../sim/World';
import { BE_FRAME, BE_LIFT, bePt } from './layout';
import { mainsPowered } from './materials';

/**
 * What the working lift of the BE block looks like (the rules are in sim/lift.ts): steel cabin, two pairs of leaves, a
 * panel whose middle floors are taped over, dot-matrix displays inside and at both landings. Everything is drawn from
 * the shared state and the world clock, so host and clients see the same ride. Local frame: x = s, z = d of the BE
 * frame, origin on the cabin floor in its middle; the doors are on the −x side.
 */
const MS = (CABIN.s0 + CABIN.s1) / 2, MD = (CABIN.d0 + CABIN.d1) / 2;
const X0 = CABIN.s0 - MS, X1 = CABIN.s1 - MS, Z0 = CABIN.d0 - MD, Z1 = CABIN.d1 - MD, H = CABIN.h;
const DZ0 = BE_LIFT.door[0] - MD, DZ1 = BE_LIFT.door[1] - MD, DH = BE_LIFT.doorH, LEAF = (DZ1 - DZ0) / 2;

const A = 1024; // atlas: panel, notices, plates
type R = [number, number, number, number];
const ART: Record<'panel' | 'stops' | 'menu' | 'fire' | 'plate', R> = {
  panel: [0, 0, 220, 900], stops: [240, 0, 380, 270], menu: [640, 0, 380, 540], fire: [240, 290, 380, 250], plate: [240, 560, 380, 130],
};

function art(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = A;
  const g = cv.getContext('2d')!;
  const sheet = ([x, y, w, h]: R, c: string) => {
    g.fillStyle = c; g.fillRect(x, y, w, h);
    const sh = g.createLinearGradient(x, y, x + w, y + h); sh.addColorStop(0, 'rgba(255,255,255,.10)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(60,40,10,.14)');
    g.fillStyle = sh; g.fillRect(x, y, w, h);
  };
  const text = (s: string, x: number, y: number, px: number, c: string, o: { b?: string; al?: CanvasTextAlign; rot?: number; f?: string } = {}) => {
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot);
    g.font = `${o.b ?? '600'} ${px}px ${o.f ?? 'Arial, Helvetica, sans-serif'}`; g.fillStyle = c; g.textAlign = o.al ?? 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore();
  };
  // the button panel: two columns of round buttons, G and 12 worn, the rest under brown tape
  {
    const [x, y, w, h] = ART.panel;
    const b = g.createLinearGradient(x, 0, x + w, 0); b.addColorStop(0, '#8d9193'); b.addColorStop(0.5, '#b4b8ba'); b.addColorStop(1, '#878b8d');
    g.fillStyle = b; g.fillRect(x, y, w, h);
    g.globalAlpha = 0.12; for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#fff' : '#000'; g.fillRect(x, y + (i * 37) % h, w, 1); } g.globalAlpha = 1;
    const label = ['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '', 'G'];
    label.forEach((t, i) => {
      if (!t) return;
      const cx = x + (i % 2 ? 152 : 68), cy = y + 130 + Math.floor(i / 2) * 84;
      const r = g.createRadialGradient(cx - 8, cy - 8, 3, cx, cy, 32); r.addColorStop(0, '#e6e8e9'); r.addColorStop(1, '#6e7274');
      g.fillStyle = '#303436'; g.beginPath(); g.arc(cx, cy, 35, 0, 7); g.fill();
      g.fillStyle = r; g.beginPath(); g.arc(cx, cy, 31, 0, 7); g.fill();
      text(t, cx, cy + 2, 30, i === 0 || i === 13 ? '#b3150c' : '#1b1d1e', { b: '700' });
    });
    for (const [k, dy, rot] of [[0, 0, -0.02], [1, 78, 0.03], [2, 160, -0.01], [3, 246, 0.02], [4, 330, -0.03], [5, 408, 0.015]] as const) {
      g.save(); g.translate(x + w / 2, y + 172 + dy); g.rotate(rot); g.globalAlpha = 0.93;
      g.fillStyle = k % 2 ? '#a9773c' : '#b08046'; g.fillRect(-104 + (k === 0 ? 62 : 0), -33, k === 5 ? 146 : k === 0 ? 146 : 208, 68);
      g.globalAlpha = 0.25; g.fillStyle = '#fff'; g.fillRect(-100, -26, 200, 5); g.fillStyle = '#000'; g.fillRect(-100, 20, 200, 3); g.restore();
    }
    text('G + 12 ONLY', x + w / 2, y + 420, 30, '#1c1408', { b: '700 italic', rot: -0.06, f: '"Comic Sans MS", "Marker Felt", cursive' });
    for (const [t, cx, c] of [['◄►', 60, '#1b1d1e'], ['►◄', 112, '#1b1d1e'], ['ALARM', 166, '#8c1206']] as const) {
      g.fillStyle = '#303436'; g.beginPath(); g.arc(x + cx, y + 762, 24, 0, 7); g.fill();
      g.fillStyle = t === 'ALARM' ? '#e7c21c' : '#cfd2d3'; g.beginPath(); g.arc(x + cx, y + 762, 21, 0, 7); g.fill();
      text(t, x + cx, y + 763, t === 'ALARM' ? 11 : 17, c, { b: '700' });
    }
    text('13 PERSONS  884 kg', x + w / 2, y + 838, 20, '#26292a', { b: '700' });
  }
  {
    const [x, y, w, h] = ART.stops; sheet(ART.stops, '#f1ead9');
    text('NOTICE', x + w / 2, y + 40, 36, '#a01810', { b: '800' });
    ['This lift stops at', 'GROUND and 12th only.', 'For all others, 13th also,', 'use the stairs. It is healthy.'].forEach((t, i) => text(t, x + w / 2, y + 92 + i * 36, i === 1 ? 29 : 25, '#1d1d1d', { b: i === 1 ? '800' : '500' }));
    text('Estate Office', x + w - 24, y + h - 24, 20, '#2a3b8a', { al: 'right', b: 'italic 500' });
  }
  {
    const [x, y, w, h] = ART.menu; sheet(ART.menu, '#fff6dc');
    g.fillStyle = '#b5301b'; g.fillRect(x, y, w, 96);
    text('13th FLOOR CANTEEN', x + w / 2, y + 36, 29, '#fff3d0', { b: '800' });
    text('one flight up. The view is free', x + w / 2, y + 71, 21, '#ffd98a', { b: 'italic 500' });
    ([['Masala dosa', '50'], ['Idli vada', '40'], ['Lemon rice', '40'], ['Maggi', '35'], ['Egg puff', '25'], ['Filter coffee', '15'], ['Chai', '12']] as const).forEach(([a, p], i) => {
      text(a, x + 28, y + 138 + i * 47, 27, '#2b2013', { al: 'left', b: '500' }); text(p, x + w - 28, y + 138 + i * 47, 27, '#2b2013', { al: 'right', b: '700' });
    });
    text('Last order 9 pm. Lift waits for nobody.', x + w / 2, y + h - 54, 19, '#7a3b1c', { b: 'italic 500' });
    text('UPI / card / exact change', x + w / 2, y + h - 26, 18, '#555', { b: '500' });
  }
  {
    const [x, y, w, h] = ART.fire; g.fillStyle = '#c3201a'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.fillRect(x + 8, y + 8, w - 16, h - 16);
    text('IN CASE OF FIRE', x + w / 2, y + 62, 38, '#c3201a', { b: '800' }); text('DO NOT USE THE LIFT', x + w / 2, y + 112, 31, '#1b1b1b', { b: '800' });
    text('ಬೆಂಕಿ ಬಿದ್ದಾಗ ಲಿಫ್ಟ್ ಬಳಸಬೇಡಿ', x + w / 2, y + 166, 25, '#1b1b1b', { b: '600' }); text('USE STAIRS', x + w / 2, y + 212, 28, '#c3201a', { b: '800' });
  }
  { const [x, y, w, h] = ART.plate; g.fillStyle = '#23282b'; g.fillRect(x, y, w, h); text('LIFT 2', x + w / 2, y + 46, 46, '#e9ecee', { b: '700' }); text('G · 12', x + w / 2, y + 96, 32, '#ffb648', { b: '700' }); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Brushed stainless steel, slightly smeared at hand height. */
function brushed(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 512;
  const g = cv.getContext('2d')!; g.fillStyle = '#c2c5c6'; g.fillRect(0, 0, 128, 512);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) { const v = r() > 0.5 ? 255 : 40; g.fillStyle = `rgba(${v},${v},${v},${0.012 + r() * 0.03})`; g.fillRect(r() * 128, r() * 512, 0.35 + r() * 0.5, 100 + r() * 400); }
  for (let i = 0; i < 26; i++) { const x = r() * 128, y = 250 + r() * 110, a = g.createRadialGradient(x, y, 0, x, y, 8 + r() * 20); a.addColorStop(0, `rgba(60,55,48,${0.05 + r() * 0.07})`); a.addColorStop(1, 'rgba(60,55,48,0)'); g.fillStyle = a; g.fillRect(x - 30, y - 30, 60, 60); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

const col = new THREE.Color();
/** A box with one colour, its edges taken off by up to 4 mm; UVs in metres (v up), for the brushed texture. */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c = 0xffffff): THREE.BufferGeometry {
  const g = new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, Math.min(0.004, 0.3 * Math.min(x1 - x0, y1 - y0, z1 - z0))).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, k = new Float32Array(p.count * 3);
  col.set(c);
  for (let i = 0; i < p.count; i++) {
    const up = Math.abs(n.getY(i)) > 0.5, a = up ? p.getX(i) : Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i);
    uv.setXY(i, a * 1.1 + 0.13, (up ? p.getZ(i) : p.getY(i)) * 0.4);
    k[i * 3] = col.r; k[i * 3 + 1] = col.g; k[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return g;
}
/** Push button: the round part of a picture (centre and radius in its pixels) raised by `h` over the plate it is printed on; same placing as pic(). */
function button(r: R, x: number, y: number, z: number, w: number, cx: number, cy: number, rad: number, h: number): THREE.BufferGeometry {
  const k = w / r[2], g = new THREE.LatheGeometry([[rad, 0], [rad * 0.97, h * 0.8], [rad * 0.88, h], [0, h * 0.86]].map(([a, b]) => new THREE.Vector2(a * (b === h * 0.86 ? 1 : k), b)), 22).rotateX(Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (r[0] + cx + p.getX(i) / k) / A, 1 - (r[1] + cy - p.getY(i) / k) / A);
  return g.rotateY(Math.PI).translate(x - (cx - r[2] / 2) * k, y + (r[3] / 2 - cy) * k, z);
}
/** An upright picture from the atlas: centre, width (height from the picture), facing `n` (a unit axis). */
function pic(r: R, x: number, y: number, z: number, w: number, n: [number, number], tilt = 0): THREE.BufferGeometry {
  const h = (w * r[3]) / r[2], g = new THREE.PlaneGeometry(w, h).rotateZ(tilt).rotateY(Math.atan2(n[0], n[1])).translate(x, y, z), uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, (r[0] + uv.getX(i) * r[2]) / A, 1 - (r[1] + (1 - uv.getY(i)) * r[3]) / A);
  return g;
}

/** 0…12: where the cabin is on its way (stuck for a while at 6 when it stalls). */
export function liftFloor(l: LiftState, now: number): number {
  if (l.phase !== 'run') return l.at ? 12 : 0;
  let t = now - l.t0;
  const from = l.to ? 0 : 1, k = LIFT.run * 0.46;
  if (l.stall && t > k) t = t < k + LIFT.stall ? k : t - LIFT.stall;
  const u = THREE.MathUtils.clamp(t / LIFT.run, 0, 1), e = u < 0.14 ? (u * u) / 0.2408 : u > 0.86 ? 1 - ((1 - u) * (1 - u)) / 0.2408 : (u - 0.07) / 0.86;
  return 12 * (from ? 1 - e : e);
}

export class LiftView {
  private cabin = new THREE.Group();
  private land = [new THREE.Group(), new THREE.Group()];
  private car: THREE.Mesh[] = [];
  private leaves: THREE.Mesh[][] = [[], []];
  private lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private screen: { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; key: string };
  private lampPos = new THREE.Vector3();
  private was = '';
  private t = 0;

  constructor(scene: THREE.Scene) {
    const steelTex = brushed(), atlas = art();
    const steel = new THREE.MeshStandardMaterial({ map: steelTex, vertexColors: true, metalness: 0.5, roughness: 0.4 });
    const paper = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.7, metalness: 0 });
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    this.screen = { cv, tex: new THREE.CanvasTexture(cv), key: '' };
    this.screen.tex.colorSpace = THREE.SRGBColorSpace;
    const led = mainsPowered(new THREE.MeshBasicMaterial({ map: this.screen.tex, color: new THREE.Color(1.5, 1.5, 1.5) }));
    const add = (to: THREE.Group, g: THREE.BufferGeometry[], m: THREE.Material) => { const o = new THREE.Mesh(mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q))), m); o.receiveShadow = true; to.add(o); return o; };
    const ST = 0xffffff, DK = 0x2a2d2f, FL = 0x54504a;
    // cabin: three steel panels a wall with dark joints, kick plate, rails, ceiling tray
    const c: THREE.BufferGeometry[] = [box(X0 - 0.1, X1, -0.04, 0.0, Z0, Z1, FL), box(X0 - 0.26, X0 - 0.02, -0.03, 0.004, DZ0, DZ1, 0xa9adaf)];
    for (let i = 0; i < 3; i++) {
      const a = Z0 + ((Z1 - Z0) * i) / 3, b = Z0 + ((Z1 - Z0) * (i + 1)) / 3, p = X0 + ((X1 - X0) * i) / 3, q = X0 + ((X1 - X0) * (i + 1)) / 3;
      c.push(box(X1 - 0.02, X1 + 0.02, 0.13, H, a + 0.006, b - 0.006, i === 1 ? 0xe2e4e5 : ST), box(p + 0.006, q - 0.006, 0.13, H, Z0 - 0.02, Z0 + 0.02, ST), box(p + 0.006, q - 0.006, 0.13, H, Z1 - 0.02, Z1 + 0.02, ST));
    }
    c.push(box(X1 - 0.005, X1 + 0.03, 0, H, Z0, Z1, DK), box(X0, X1, 0, H, Z0 - 0.03, Z0 + 0.005, DK), box(X0, X1, 0, H, Z1 - 0.005, Z1 + 0.03, DK));
    c.push(box(X1 - 0.032, X1 - 0.018, 0, 0.12, Z0, Z1, 0x6f7375), box(X0, X1, 0, 0.12, Z0 + 0.018, Z0 + 0.032, 0x6f7375), box(X0, X1, 0, 0.12, Z1 - 0.032, Z1 - 0.018, 0x6f7375));
    c.push(box(X0 - 0.02, X0 + 0.03, 0, H, Z0, DZ0, ST), box(X0 - 0.02, X0 + 0.03, 0, H, DZ1, Z1, ST), box(X0 - 0.02, X0 + 0.03, DH, H, DZ0, DZ1, ST));
    c.push(box(X0, X1, H - 0.03, H + 0.02, Z0, Z1, 0xd9dad8), box(X0 + 0.3, X1 - 0.3, H - 0.055, H - 0.028, Z0 + 0.28, Z1 - 0.28, 0xbfc2c3));
    for (const y of [0.9]) {
      const bar = (a: THREE.Vector3, b: THREE.Vector3) => { const g = new THREE.CylinderGeometry(0.018, 0.018, a.distanceTo(b), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); const k = new Float32Array(g.attributes.position.count * 3).fill(0.9); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); c.push(g); };
      bar(new THREE.Vector3(X1 - 0.08, y, Z0 + 0.2), new THREE.Vector3(X1 - 0.08, y, Z1 - 0.2));
      bar(new THREE.Vector3(X0 + 0.5, y, Z0 + 0.08), new THREE.Vector3(X1 - 0.2, y, Z0 + 0.08));
      for (const z of [Z0 + 0.35, 0, Z1 - 0.35]) bar(new THREE.Vector3(X1 - 0.08, y, z), new THREE.Vector3(X1, y, z));
      for (const x of [X0 + 0.65, X1 - 0.35]) bar(new THREE.Vector3(x, y, Z0 + 0.08), new THREE.Vector3(x, y, Z0));
    }
    // flanges where the rails meet the walls, trims of the lamps, grooves of the sill, screws of the panel's plate
    const tone = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => { const k = new Float32Array(g.attributes.position.count * 3); col.set(hex); for (let i = 0; i < k.length; i += 3) col.toArray(k, i); return g.setAttribute('color', new THREE.BufferAttribute(k, 3)); };
    for (const z of [Z0 + 0.35, 0, Z1 - 0.35]) c.push(tone(new THREE.CylinderGeometry(0.034, 0.038, 0.008, 18).rotateZ(Math.PI / 2).translate(X1 - 0.024, 0.9, z), 0xd4d6d7));
    for (const x of [X0 + 0.65, X1 - 0.35]) c.push(tone(new THREE.CylinderGeometry(0.034, 0.038, 0.008, 18).rotateX(Math.PI / 2).translate(x, 0.9, Z0 + 0.024), 0xd4d6d7));
    for (const z of [Z0 + 0.62, 0, Z1 - 0.62]) for (const x of [-0.5, 0.5]) c.push(tone(new THREE.TorusGeometry(0.103, 0.009, 6, 26).rotateX(Math.PI / 2).translate(x, H - 0.057, z), 0xe2e3e2));
    for (const x of [X0 - 0.2, X0 - 0.14, X0 - 0.08]) c.push(box(x, x + 0.012, 0.0035, 0.0045, DZ0, DZ1, 0x303335));
    for (const x of [X0 + 0.24, X0 + 0.5]) for (const y of [0.8, 2.0]) c.push(tone(new THREE.CylinderGeometry(0.006, 0.007, 0.003, 10).rotateX(Math.PI / 2).translate(x, y, Z1 - 0.046), 0x9a9ea0));
    c.push(box(X0 + 0.22, X0 + 0.52, 0.78, 2.02, Z1 - 0.045, Z1 - 0.02, 0xe8eaeb), box(X0 + 0.02, X0 + 0.05, DH + 0.01, H - 0.02, -0.2, 0.2, DK));
    add(this.cabin, c, steel);
    add(this.cabin, [
      pic(ART.panel, X0 + 0.37, 1.4, Z1 - 0.047, 0.29, [0, -1]), ...([[68, 130, 31], [152, 634, 31], [60, 762, 21], [112, 762, 21], [166, 762, 21]] as const).map(([a, b, r]) => button(ART.panel, X0 + 0.37, 1.4, Z1 - 0.047, 0.29, a, b, r, 0.007)), pic(ART.stops, X0 + 0.95, 1.62, Z1 - 0.024, 0.34, [0, -1], 0.02),
      pic(ART.menu, X1 - 0.024, 1.58, Z0 + 0.62, 0.42, [-1, 0], -0.012), pic(ART.fire, X0 + 1.5, 1.66, Z0 + 0.024, 0.34, [0, 1]),
    ], paper);
    const tubes: THREE.BufferGeometry[] = [];
    for (const z of [Z0 + 0.62, 0, Z1 - 0.62]) for (const x of [-0.5, 0.5]) tubes.push(new THREE.CircleGeometry(0.095, 20).rotateX(Math.PI / 2).translate(x, H - 0.058, z));
    add(this.cabin, tubes, this.lampMat);
    const scr = (x: number, y: number, z: number, n: [number, number], w: number) => { const g = new THREE.PlaneGeometry(w, w / 2).rotateY(Math.atan2(n[0], n[1])).translate(x, y, z); return g; };
    add(this.cabin, [scr(X0 + 0.052, DH + 0.075, 0, [1, 0], 0.13), scr(X0 + 0.37, 2.1, Z1 - 0.024, [0, -1], 0.2)], led);
    // leaves: a pair on the cabin, a pair at each landing
    const leaf = (z0: number, x: number) => mergeGeometries([box(x - 0.02, x + 0.02, 0.006, DH - 0.005, z0 + 0.002, z0 + LEAF - 0.002, ST), box(x - 0.024, x + 0.024, 0.006, DH - 0.005, z0 === DZ0 ? z0 + LEAF - 0.02 : z0 + 0.002, z0 === DZ0 ? z0 + LEAF - 0.002 : z0 + 0.02, 0x8b8f91)])!;
    for (const z0 of [DZ0, DZ0 + LEAF]) { const m = new THREE.Mesh(leaf(z0, X0 - 0.06), steel); this.cabin.add(m); this.car.push(m); }
    this.land.forEach((g, i) => {
      const x = BE_LIFT.s0 - MS + 0.03, f = BE_LIFT.s0 - MS - 0.2; // f: face of the lobby wall
      for (const z0 of [DZ0, DZ0 + LEAF]) { const m = new THREE.Mesh(leaf(z0, x), steel); g.add(m); this.leaves[i].push(m); }
      add(g, [
        box(f - 0.01, X0 - 0.262, -0.03, 0.0035, DZ0, DZ1, 0x9a9ea0), ...[0.05, 0.11].map((o) => box(f + o, f + o + 0.012, 0.003, 0.004, DZ0, DZ1, 0x303335)), // landing sill up to the cabin's
        box(f - 0.03, x + 0.03, 0, DH + 0.12, DZ0 - 0.1, DZ0, 0xdfe1e2), box(f - 0.03, x + 0.03, 0, DH + 0.12, DZ1, DZ1 + 0.1, 0xdfe1e2), box(f - 0.03, x + 0.03, DH, DH + 0.12, DZ0, DZ1, 0xdfe1e2),
        box(f - 0.02, f + 0.02, 1.02, 1.3, DZ1 + 0.2, DZ1 + 0.34, 0xe8eaeb), box(f - 0.03, f - 0.015, 1.12, 1.19, DZ1 + 0.235, DZ1 + 0.305, 0xc9a24a),
        box(f - 0.035, f + 0.02, DH + 0.2, DH + 0.46, -0.3, 0.3, DK),
      ], steel);
      add(g, [pic(ART.plate, f - 0.022, 1.72, DZ1 + 0.31, 0.24, [-1, 0]), pic(ART.stops, f - 0.022, 1.46, DZ1 + 0.31, 0.24, [-1, 0], 0.03)], paper);
      add(g, [scr(f - 0.037, DH + 0.33, 0, [-1, 0], 0.4)], led);
    });
    const [px, pz] = bePt(MS, MD), yaw = Math.atan2(-BE_FRAME.s[1], BE_FRAME.s[0]);
    for (const g of [this.cabin, ...this.land]) { g.position.set(px, 0, pz); g.rotation.y = yaw; scene.add(g); g.visible = false; }
    this.land.forEach((g, i) => { g.position.y = BE_LIFT.stops[i].y; });
  }

  private show(text: string): void {
    const s = this.screen; if (s.key === text) return; s.key = text;
    const g = s.cv.getContext('2d')!; g.fillStyle = '#140303'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ff3418'; g.font = '700 50px "Courier New", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 35);
    g.fillStyle = 'rgba(12,2,2,.55)'; for (let i = 0; i < 128; i += 4) g.fillRect(i, 0, 1.4, 64); for (let i = 0; i < 64; i += 4) g.fillRect(0, i, 128, 1.4);
    s.tex.needsUpdate = true;
  }

  /** Every frame; returns how hard the cabin jolts right now (0…1) for somebody inside it. */
  update(w: World, dt: number, cam: THREE.Camera, me: THREE.Vector3 | null, power: number): number {
    const l = w.shared.lift, now = w.time, t = now - l.t0, c = cam.position, dx = c.x - this.cabin.position.x, dz = c.z - this.cabin.position.z;
    this.t += dt;
    const near = dx * dx + dz * dz < 50 * 50, at = BE_LIFT.stops[l.at].y;
    this.cabin.visible = near && Math.abs(c.y - at) < 9;
    this.land.forEach((g, i) => { g.visible = near && Math.abs(c.y - BE_LIFT.stops[i].y) < 9; });
    if (!near) return 0;
    this.cabin.position.y = at;
    // leaves: 0 shut … 1 open
    const ease = (u: number) => { const v = THREE.MathUtils.clamp(u, 0, 1); return v * v * (3 - 2 * v); };
    const open = l.phase === 'open' ? 1 : l.phase === 'board' ? 1 - ease((t - LIFT.board) / LIFT.shut) : l.phase === 'arrive' ? ease(t / LIFT.arrive) : 0;
    const slide = (ms: THREE.Mesh[], o: number) => { ms[0].position.z = -o * (LEAF - 0.03); ms[1].position.z = o * (LEAF - 0.03); };
    slide(this.car, open);
    this.leaves.forEach((ms, i) => slide(ms, i === l.at ? open : 0));
    const fl = liftFloor(l, now), n = Math.round(fl), run = l.phase === 'run';
    this.show((n === 0 ? 'G' : String(n)) + (run ? (l.to ? '↑' : '↓') : ''));
    // the lights drop out while it hangs between two floors
    const k = LIFT.run * 0.46, hang = run && l.stall && t > k && t < k + LIFT.stall;
    const flick = hang ? (t < k + 0.5 || t > k + LIFT.stall - 0.9 ? (Math.sin(now * 47) + Math.sin(now * 31) > 0.3 ? 0.8 : 0.05) : 0.03) : run && Math.sin(now * 2.1) > 0.985 ? 0.6 : 1;
    const lit = flick * power;
    this.lampMat.color.setRGB(1.9 * lit + 0.03, 1.85 * lit + 0.03, 1.7 * lit + 0.03);
    if (this.cabin.visible && lit > 0.02) lightPool.request(this.lampPos.set(this.cabin.position.x, at + H - 0.35, this.cabin.position.z), 0xfff0d8, 11 * lit, 4.6, 2, undefined, 0, 0.15);
    const inside = me && Math.abs(me.y - at) < 2.5 && Math.abs((me.x - this.cabin.position.x) * BE_FRAME.s[0] + (me.z - this.cabin.position.z) * BE_FRAME.s[1]) < 1.6 && Math.abs((me.x - this.cabin.position.x) * BE_FRAME.d[0] + (me.z - this.cabin.position.z) * BE_FRAME.d[1]) < 1.6;
    const key = run ? (hang ? 'hang' : t < k ? 'go' : 'go2') : l.phase;
    let jolt = 0;
    if (key !== this.was) { if (inside) jolt = key === 'hang' ? 0.9 : key === 'go' || key === 'go2' ? 0.35 : key === 'arrive' ? 0.3 : 0; this.was = key; }
    if (inside && run && !hang) jolt = Math.max(jolt, dt * 1.9 + (Math.sin(now * 1.7) > 0.97 ? dt * 3 : 0));
    return jolt;
  }
}
