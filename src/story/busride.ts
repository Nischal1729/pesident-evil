import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CastDef } from '../sim/campaign/scenes';

/**
 * The inside of the last bus, for the end: it stands where the real one stands, so the sunrise that comes in through the
 * windscreen and the campus outside the windows are the real ones. Origin on the floor between the axles, nose +Z.
 */
const W = 1.17, H = 1.95, BACK = -4.8, FRONT = 4.95, SILL = 0.8, HEAD = 1.5;
/** floor above the road */
export const BUS_FLOOR = 0.92;
export const ROWS = [1.9, 1.12, 0.34, -0.44, -1.22, -2.0, -2.78, -3.56];

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true, wrap = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const rnd = (() => { let s = 7; return (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const SEAT: [number, number][] = [[0.9, 1], [0.47, 1], [-0.47, 1], [-0.9, 1]];

export function buildBusInside(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bus_inside';
  const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o });
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const m4 = new THREE.Matrix4(), e = new THREE.Euler();
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void => {
    const q = geo.index ? geo.toNonIndexed() : geo;
    q.applyMatrix4(m4.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z));
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m)!.push(q);
  };
  const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
  const tube = (l: number, r = 0.014): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, l, 10);
  // worn paint and laminate: hand prints low down, dust along the edges
  const wear = (base: string, spots: number, tint: string): THREE.CanvasTexture => canvas(512, 512, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < spots; i++) { const x = rnd() * 512, y = rnd() * 512, r = 8 + rnd() * 70, k = c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, tint); k.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.05 + rnd() * 0.1; c.fillStyle = k; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.globalAlpha = 0.16; c.strokeStyle = tint; for (let i = 0; i < spots * 0.7; i++) { const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3, l = 6 + rnd() * 34; c.lineWidth = 0.6 + rnd(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    c.globalAlpha = 1;
  }, true, true);
  const cream = std({ map: wear('#cfc5ab', 60, '#5b4a32'), roughness: 0.62 }), roof = std({ map: wear('#d8d2c0', 30, '#6d614a'), roughness: 0.7 });
  const steel = std({ color: 0xb9bcc0, metalness: 0.95, roughness: 0.32 }), dark = std({ color: 0x1b1c1f, roughness: 0.6 }), yellow = std({ color: 0xd99a1c, roughness: 0.5 });
  const rexine = canvas(256, 256, (c) => {
    c.fillStyle = '#23406f'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '10,18,36' : '120,150,200'},${0.05 + rnd() * 0.08})`; c.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 3); }
    c.strokeStyle = 'rgba(8,14,28,.75)'; c.lineWidth = 3; for (const x of [64, 128, 192]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); } c.strokeStyle = 'rgba(170,190,225,.25)'; c.lineWidth = 1.5; for (const x of [67, 131, 195]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }
  });
  const seatM = std({ map: rexine, roughness: 0.48 });
  const floorT = canvas(256, 1024, (c) => {
    c.fillStyle = '#3a3936'; c.fillRect(0, 0, 256, 1024); c.fillStyle = '#2c2b29'; for (let x = 78; x < 178; x += 9) c.fillRect(x, 0, 4, 1024);
    for (let i = 0; i < 260; i++) { const x = rnd() * 256, y = rnd() * 1024, r = 5 + rnd() * 40, k = c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, rnd() < 0.6 ? '#8a6a48' : '#1c1a18'); k.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.16; c.fillStyle = k; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  });
  const L = FRONT - BACK, mid = (FRONT + BACK) / 2;
  add(box(2 * W, 0.06, L), std({ map: floorT, roughness: 0.85 }), 0, -0.03, mid);
  // ---- the two sides: panel, sill, posts and the band over the windows; the door is in the left side at the front
  const DOOR = [3.05, 4.0];
  for (const s of [1, -1]) {
    const runs: [number, number][] = s > 0 ? [[BACK, DOOR[0]], [DOOR[1], FRONT]] : [[BACK, FRONT]];
    for (const [a, b] of runs) {
      add(box(0.05, SILL, b - a), cream, s * (W + 0.025), SILL / 2, (a + b) / 2);
      add(box(0.075, 0.03, b - a), steel, s * (W + 0.012), SILL + 0.012, (a + b) / 2);
      add(box(0.012, 0.05, b - a), dark, s * (W - 0.002), 0.11, (a + b) / 2);
    }
    add(box(0.05, 0.28, L), cream, s * (W + 0.025), HEAD + 0.14, mid);
    add(box(0.05, 0.3, L), roof, s * (W - 0.075), H - 0.06, mid, 0, 0, s * 0.85); // the coving
    for (let z = BACK; z <= FRONT + 0.01; z += (DOOR[0] - BACK) / 7) if (!(s > 0 && z > DOOR[0] + 0.1 && z < DOOR[1])) add(box(0.05, HEAD - SILL, 0.075), dark, s * (W + 0.025), (HEAD + SILL) / 2, Math.min(z, FRONT - 0.04));
    if (s > 0) add(box(0.05, HEAD, 0.06), steel, W + 0.02, HEAD / 2, DOOR[1]);
    // bars across the windows, as on every college bus
    for (const y of [0.93, 1.05, 1.17]) add(tube((s > 0 ? DOOR[0] : FRONT) - BACK, 0.0075), steel, s * (W + 0.045), y, ((s > 0 ? DOOR[0] : FRONT) + BACK) / 2, Math.PI / 2);
    // luggage rack
    const r0 = BACK + 0.1, r1 = s > 0 ? 2.9 : 2.6;
    for (const x of [0.06, 0.15, 0.24, 0.33]) add(tube(r1 - r0, x > 0.3 ? 0.013 : 0.008), steel, s * (W - x), 1.6 - (x > 0.3 ? -0.03 : 0), (r0 + r1) / 2, Math.PI / 2);
    for (let z = r0; z <= r1; z += 1.12) { add(box(0.34, 0.014, 0.025), steel, s * (W - 0.17), 1.585, z); add(tube(0.3, 0.008), steel, s * (W - 0.33), 1.76, z); }
    // rail to hold on to, with its straps
    add(tube(6.9, 0.015), steel, s * 0.27, 1.8, -0.7, Math.PI / 2);
    for (let z = -3.9; z < 2.6; z += 0.78) { add(box(0.022, 0.13, 0.004), dark, s * 0.27, 1.735, z + 0.2); add(new THREE.TorusGeometry(0.045, 0.007, 6, 18), yellow, s * 0.27, 1.63, z + 0.2, 0, Math.PI / 2 + 0.2 * Math.sin(z * 9), 0); }
  }
  // ---- roof
  add(box(2 * W - 0.3, 0.04, L), roof, 0, H + 0.02, mid);
  for (let z = BACK + 0.6; z < FRONT; z += 1.12) add(box(2 * W - 0.36, 0.012, 0.045), cream, 0, H - 0.004, z);
  add(box(0.14, 0.035, 1.15), std({ color: 0xf2efe4, roughness: 0.35 }), 0, H - 0.02, -0.6); add(box(0.14, 0.035, 1.15), std({ color: 0xf2efe4, roughness: 0.35 }), 0, H - 0.02, -3.2);
  // ---- the back wall with its window and the long bench
  add(box(2 * W, SILL + 0.1, 0.05), cream, 0, (SILL + 0.1) / 2, BACK - 0.02); add(box(2 * W, H - HEAD, 0.05), cream, 0, (H + HEAD) / 2, BACK - 0.02);
  for (const x of [-W, 0, W]) add(box(0.09, HEAD - SILL, 0.05), dark, x, (HEAD + SILL) / 2, BACK - 0.02);
  add(box(2 * W - 0.04, 0.11, 0.44), seatM, 0, 0.41, BACK + 0.42); add(box(2 * W - 0.04, 0.62, 0.09), seatM, 0, 0.76, BACK + 0.14, -0.14); add(box(2 * W - 0.04, 0.36, 0.4), dark, 0, 0.18, BACK + 0.4);
  // ---- seats
  const pad = (w: number, h: number, d: number): THREE.BufferGeometry => { // a cushion: soft edges
    const q = new THREE.BoxGeometry(w, h, d, 6, 4, 4), p = q.attributes.position, n = q.attributes.normal, r = 0.035, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); v.sub(c); if (v.lengthSq() > 1e-9) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r); } v.add(c); p.setXYZ(i, v.x, v.y, v.z); }
    return q;
  };
  for (const z of ROWS) {
    for (const [x] of SEAT) { add(pad(0.42, 0.11, 0.42), seatM, x, 0.42, z + 0.03); add(pad(0.41, 0.6, 0.085), seatM, x, 0.79, z - 0.215, -0.17); }
    for (const s of [1, -1]) {
      add(box(0.8, 0.025, 0.3), dark, s * 0.685, 0.345, z); for (const x of [0.36, 1.0]) add(tube(0.35, 0.016), steel, s * x, 0.175, z);
      add(box(0.83, 0.5, 0.012), dark, s * 0.685, 0.78, z - 0.268, -0.17); // back shell
      add(tube(0.62, 0.012), steel, s * 0.685, 1.15, z - 0.29, 0, 0, Math.PI / 2); for (const x of [0.375, 0.995]) add(tube(0.1, 0.012), steel, s * x, 1.105, z - 0.283, -0.17); // the bar the row behind holds
      add(new THREE.TorusGeometry(0.02, 0.012, 8, 10, Math.PI / 2), steel, s * 0.995, 1.15, z - 0.29);
    }
    if (Math.round((z + 4) * 10) % 2) for (const s of [1, -1]) add(tube(1.8, 0.015), steel, s * 0.27, 0.9, z - 0.3);
  }
  // ---- the driver's place: partition, wheel, dashboard, windscreen
  add(box(0.86, 0.92, 0.03), cream, -0.72, 0.46, 2.62); add(tube(0.9, 0.014), steel, -0.72, 1.0, 2.62, 0, 0, Math.PI / 2); add(tube(1.9, 0.017), steel, -0.28, 0.95, 2.62);
  add(box(0.5, 0.42, 0.46), dark, -0.62, 0.21, 3.46); add(pad(0.48, 0.12, 0.46), seatM, -0.62, 0.48, 3.46); add(pad(0.46, 0.62, 0.09), seatM, -0.62, 0.86, 3.2, -0.14);
  add(box(2 * W, 0.62, 0.3), dark, 0, 0.31, FRONT - 0.17); add(box(2 * W, 0.05, 0.52), dark, 0, 0.72, FRONT - 0.26, 0.1); add(box(0.75, 0.42, 0.75), dark, 0.05, 0.21, 4.2);
  add(tube(0.62, 0.022), dark, -0.62, 0.62, 4.28, 0.62); add(new THREE.TorusGeometry(0.225, 0.014, 10, 36), dark, -0.62, 0.89, 4.08, 0.62 - Math.PI / 2); add(tube(0.42, 0.011), dark, -0.62, 0.885, 4.085, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), dark, -0.62, 0.885, 4.09, 0.62);
  add(box(2 * W, H - 1.62, 0.06), cream, 0, (H + 1.62) / 2, FRONT); add(box(0.06, 0.95, 0.06), dark, 0, 1.2, FRONT); for (const s of [1, -1]) add(box(0.09, 0.95, 0.08), dark, s * (W - 0.02), 1.2, FRONT - 0.01);
  add(box(0.3, 0.09, 0.03), dark, -0.35, 1.6, FRONT - 0.14, -0.2); // mirror
  // a string of marigolds along the top of the windscreen, and the register on the guard's arm
  const orange = std({ color: 0xe8820c, roughness: 0.9 }), gold = std({ color: 0xf2b51c, roughness: 0.9 }), leaf = std({ color: 0x2f5a22, roughness: 0.8 });
  for (let i = 0; i <= 46; i++) { const u = i / 46, x = -W + 0.1 + u * (2 * W - 0.2), y = 1.6 - 0.1 * Math.abs(Math.sin(u * Math.PI * 4)); add(new THREE.IcosahedronGeometry(0.023 + 0.004 * rnd(), 1), i % 3 ? orange : gold, x, y, FRONT - 0.07, rnd() * 3, rnd() * 3); if (i % 11.5 < 1) add(box(0.02, 0.09, 0.004), leaf, x, y - 0.06, FRONT - 0.07, 0, 0, 0.2); }
  // ---- what is written up
  const sign = (w: number, h: number, x: number, y: number, z: number, ry: number, draw: (c: CanvasRenderingContext2D) => void, glow = 0): void => {
    const t = canvas(1024, Math.round((1024 * h) / w), draw), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, roughness: 0.5, ...(glow ? { color: 0x111111, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow } : {}) }));
    m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m);
  };
  const KN = '"Noto Sans Kannada","Kannada Sangam MN","Tunga","Nirmala UI",sans-serif';
  sign(0.62, 0.15, 0.55, 1.79, FRONT - 0.035, Math.PI, (c) => { c.fillStyle = '#b3201a'; c.fillRect(0, 0, 1024, 248); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 78px ${KN}`; c.fillText('ಚಾಲಕರೊಂದಿಗೆ ಮಾತನಾಡಬೇಡಿ', 512, 106, 960); c.font = '700 74px "Barlow Condensed",sans-serif'; c.fillText('DO NOT TALK TO THE DRIVER', 512, 204, 960); });
  sign(0.34, 0.13, -0.62, 1.79, FRONT - 0.035, Math.PI, (c) => { c.fillStyle = '#e8b13c'; c.fillRect(0, 0, 1024, 391); c.fillStyle = '#1c2a4a'; c.textAlign = 'center'; c.font = '900 190px "Barlow Condensed",sans-serif'; c.fillText('ROUTE 11', 512, 190); c.font = '700 110px "Barlow Condensed",sans-serif'; c.fillText('NICE ROAD VIA PES', 512, 330, 960); });
  add(box(0.27, 0.085, 0.13), dark, 0.03, 0.795, FRONT - 0.42); for (const x of [-0.085, 0.145]) add(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 16), steel, x, 0.793, FRONT - 0.49, Math.PI / 2);
  sign(0.17, 0.047, 0.03, 0.798, FRONT - 0.4865, Math.PI, (c) => { c.fillStyle = '#04110a'; c.fillRect(0, 0, 1024, 283); c.fillStyle = '#6dffb0'; c.font = '700 190px "Barlow Condensed",monospace'; c.fillText('90.4', 60, 205); c.font = '600 82px "Barlow Condensed",sans-serif'; c.fillText('FM   CAMPUS', 480, 130); c.fillRect(480, 170, 440, 10); c.fillRect(740, 150, 12, 50); }, 1.6); // the radio
  for (const [m, l] of parts) { const q = new THREE.Mesh(mergeGeometries(l), m); q.castShadow = q.receiveShadow = true; g.add(q); }
  // dusty glass: the low sun catches it
  const smear = canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); for (let i = 0; i < 130; i++) { const x = rnd() * 256, y = rnd() * 256, r = 6 + rnd() * 40, k = c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(255,240,215,.13)'); k.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = k; c.fillRect(x - r, y - r, r * 2, r * 2); } });
  const glass = std({ map: smear, transparent: true, depthWrite: false, roughness: 0.2, side: THREE.DoubleSide }), pane = (w: number, h: number, x: number, y: number, z: number, ry: number): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 3; g.add(m); };
  pane(2 * W, 0.92, 0, 1.18, FRONT, Math.PI); for (let i = 0; i < 7; i += 1) for (const s of [1, -1]) if ((i * 5 + (s > 0 ? 1 : 0)) % 3) pane(1.1, HEAD - SILL, s * (W + 0.02), (HEAD + SILL) / 2, BACK + 0.56 + i * 1.12, s * -Math.PI / 2);
  return g;
}

/** Who sits where: [seat, row]. `need`: only aboard when they were found. */
const at = (seat: number, row: number): [number, number, number] => [SEAT[seat][0], 0, ROWS[row]];
const one = (id: string, body: string, p: [number, number, number], t0: number, o: Partial<CastDef> = {}): CastDef => ({ id, body, at: p, clip: 'seat', float: true, t0, says: true, ...o });
export const PASSENGERS: CastDef[] = [
  one('manjunath', 'manjunath', [0.02, 0, 2.72], 1, { clip: 'register', yaw: Math.PI }),
  one('basavaraj', 'basavaraj', [-0.62, 0.06, 3.46], 2, { clip: 'driver' }),
  one('ananya', 'ananya', at(0, 0), 3), one('rahul', 'rahul', at(1, 0), 4),
  one('leela', 'leela', at(3, 0), 5, { need: 'leela' }), one('shanthamma', 'shanthamma', at(2, 1), 6, { need: 'shanthamma' }),
  one('zoya', 'zoya', at(0, 2), 7, { need: 'zoya' }), one('kiran', 'kiran', at(3, 2), 8, { need: 'kiran' }),
  one('divya', 'divya', at(1, 3), 9, { need: 'divya' }), one('meera', 'meera', at(3, 1), 10, { need: 'meera', wear: 'headphones' }),
  one('student', 'z_track', at(2, 5), 11, { need: 'six', infected: 0 }), one('six2', 'z_top', at(3, 5), 12, { need: 'six', infected: 0, says: false }), one('six3', 'z_polo', at(1, 5), 13, { need: 'six', infected: 0, says: false }),
  one('six4', 'z_cardi', at(0, 5), 14, { need: 'six', infected: 0, says: false }), one('six5', 'z_denim', at(2, 6), 15, { need: 'six', infected: 0, says: false }), one('six6', 'z_tee', at(1, 6), 16, { need: 'six', infected: 0, says: false }),
  one('p1', 'z_office', at(2, 3), 17, { infected: 0, says: false }), one('p2', 'z_blouse', at(3, 3), 18, { infected: 0, says: false }), one('p3', 'z_shirt', at(0, 4), 19, { infected: 0, says: false }), one('p4', 'z_teacher', at(3, 4), 20, { infected: 0, says: false }), one('p5', 'z_lab_m', at(2, 7), 21, { infected: 0, says: false }), one('p6', 'z_staff', at(0, 7), 22, { infected: 0, says: false }),
];

/** Who listens to what: cue → who looks up from their hands, and which way (radians, + = their left). */
export const HEED: Record<string, Record<string, [number, number]>> = {
  reg: { ananya: [0.8, -0.35], rahul: [0.8, -0.2] }, front: { ananya: [1, -0.3], rahul: [1, -0.22] }, leela: { leela: [1, 0.35] }, shanthamma: { shanthamma: [1, 0.25], meera: [0.7, 0.4] }, zoya: { zoya: [1, -0.35] }, kiran: { kiran: [1, 0.35] },
  divya: { divya: [1, -0.15] }, six: { student: [1, 0.1], six2: [1, 0.3], six3: [1, -0.1], six4: [1, -0.3], six5: [1, 0.15], six6: [1, -0.1] }, meera: { meera: [1, 0.35], ananya: [1, -1.2] }, driver: { basavaraj: [1, 0.55] },
  aisle: { ananya: [0.6, -0.3], rahul: [0.8, 0.5] },
};
