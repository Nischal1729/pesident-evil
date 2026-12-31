import * as THREE from 'three';
import { SCENES_BOOTH as AT } from '../sim/campaign/scenes';

/**
 * The radio booth behind the stage: a film set, only there while the camera is in it (far below the campus, where no daylight
 * comes). She sits at the origin and faces +Z. Everything she must not forget is written on the wall in front of her.
 */
const HAND = '"Bradley Hand","Segoe Print","Ink Free","Comic Sans MS",cursive';

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Acoustic foam: rows of little pyramids (colour and normals, one tile = 4 × 4 of them). */
function foam(): { map: THREE.Texture; normal: THREE.Texture } {
  const N = 256, n = 4, cell = N / n;
  const col = canvas(N, N, (g) => {
    const im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = ((x % cell) / cell) * 2 - 1, v = ((y % cell) / cell) * 2 - 1, h = 1 - Math.max(Math.abs(u), Math.abs(v)), r = Math.sin(x * 12.9 + y * 78.2) * 43758.5, s = 26 + 34 * h + (r - Math.floor(r)) * 9;
      const i = (y * N + x) * 4;
      im.data[i] = s; im.data[i + 1] = s * 1.02; im.data[i + 2] = s * 1.1; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  const nor = canvas(N, N, (g) => {
    const im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = ((x % cell) / cell) * 2 - 1, v = ((y % cell) / cell) * 2 - 1, side = Math.abs(u) > Math.abs(v);
      const nx = side ? Math.sign(u) * 0.62 : 0, ny = side ? 0 : -Math.sign(v) * 0.62, i = (y * N + x) * 4;
      im.data[i] = (nx * 0.5 + 0.5) * 255; im.data[i + 1] = (ny * 0.5 + 0.5) * 255; im.data[i + 2] = 226; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, false);
  for (const t of [col, nor]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { map: col, normal: nor };
}

/** What she tells herself: text, position on the wall (x, y), tilt, paper colour, size of the writing. */
const NOTES: [string, number, number, number, string, number][] = [
  ['YOU ARE\nMEERA.', 0.03, 1.5, -0.03, '#f6e27a', 56], ['8:10\none can.\nONE.', -0.24, 1.56, 0.05, '#f6e27a', 46], ['3 knocks,\nthen 2\n= friends', 0.3, 1.58, -0.06, '#f7a8b8', 42],
  ['Say YOU.\nNever WE.', -0.15, 1.34, -0.05, '#a9dce8', 46], ['you ALREADY\ntold them about\nthe bathroom', 0.14, 1.32, 0.07, '#f6e27a', 33], ['LOOPING?\n→ TRACK 2', 0.42, 1.36, 0.03, '#f7a8b8', 46],
  ['they leave\nbefore\nsunrise', -0.42, 1.42, -0.04, '#c9e8a0', 42], ["DON'T let\nthem come up", 0.56, 1.57, 0.05, '#f6e27a', 38], ['it was a\ngood show', -0.62, 1.55, 0.06, '#a9dce8', 44], ['drink WATER', 0.68, 1.37, -0.05, '#c9e8a0', 38],
];

export function buildBooth(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'booth';
  g.position.set(...AT);
  const f = foam();
  const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, to: THREE.Object3D = g): THREE.Mesh => {
    const q = new THREE.Mesh(geo, m);
    q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true;
    to.add(q);
    return q;
  };
  const W = 1.75, D = 1.45, H = 2.45, D0 = -1.6;
  // ---- the room
  const foamMat = (w: number, h: number): THREE.MeshStandardMaterial => { const a = f.map.clone(), b = f.normal.clone(); a.repeat.set(w / 0.4, h / 0.4); b.repeat.copy(a.repeat); return std({ map: a, normalMap: b, roughness: 0.96 }); };
  const wood = std({ color: 0x4a3222, roughness: 0.55 }), dark = std({ color: 0x15161a, roughness: 0.5 }), plaster = std({ color: 0x6d675c, roughness: 0.92 });
  const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
  add(box(2 * W, 0.1, D - D0), std({ color: 0x23252b, roughness: 1 }), 0, -0.05, (D + D0) / 2);
  add(box(2 * W, 0.1, D - D0), std({ color: 0x3a3834, roughness: 0.95 }), 0, H + 0.05, (D + D0) / 2);
  add(box(0.1, H, D - D0), foamMat(D - D0, H), W + 0.05, H / 2, (D + D0) / 2);
  add(box(0.1, H, D - D0), foamMat(D - D0, H), -W - 0.05, H / 2, (D + D0) / 2);
  add(box(2 * W, H, 0.1), foamMat(2 * W, H), 0, H / 2, D0 - 0.05);
  add(box(2 * W, 1.02, 0.1), plaster, 0, 0.51, D + 0.05);
  add(box(2 * W, 0.7, 0.1), plaster, 0, 1.37, D + 0.05);
  add(box(2 * W, H - 1.72, 0.1), foamMat(2 * W, 0.8), 0, 1.72 + (H - 1.72) / 2, D + 0.05);
  add(box(2 * W, 0.05, 0.16), wood, 0, 1.03, D - 0.02);
  // the door in the back corner, bolted
  add(box(0.86, 2.05, 0.05), wood, 1.05, 1.025, D0 + 0.03); add(box(0.96, 2.12, 0.03), dark, 1.05, 1.06, D0 + 0.012);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10), std({ color: 0x9a9a9a, metalness: 1, roughness: 0.35 }), 0.75, 1.15, D0 + 0.075, 0, 0, Math.PI / 2);
  // ---- on the wall
  const paper = (text: string, x: number, y: number, tilt: number, tint: string, size: number): void => {
    const t = canvas(256, 256, (c) => {
      const gr = c.createLinearGradient(0, 0, 60, 256); gr.addColorStop(0, tint); gr.addColorStop(1, '#ffffff'); c.fillStyle = tint; c.fillRect(0, 0, 256, 256); c.globalAlpha = 0.18; c.fillStyle = gr; c.fillRect(0, 0, 256, 256); c.globalAlpha = 1;
      c.fillStyle = '#1b2350'; c.font = `bold ${size}px ${HAND}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const L = text.split('\n'); L.forEach((s, i) => c.fillText(s, 128, 132 + (i - (L.length - 1) / 2) * size * 1.12, 240));
    });
    const m = add(new THREE.PlaneGeometry(0.17, 0.17, 1, 4), std({ map: t, roughness: 0.9, side: THREE.DoubleSide }), x, y, D - 0.006, 0, Math.PI, tilt);
    const p = m.geometry.attributes.position; // the lower edge curls off the wall
    for (let i = 0; i < p.count; i++) { const v = (0.085 - p.getY(i)) / 0.17; p.setZ(i, v * v * 0.022); }
    m.geometry.computeVertexNormals();
  };
  for (const n of NOTES) paper(...n);
  const poster = canvas(512, 720, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 720); k.addColorStop(0, '#26345e'); k.addColorStop(0.6, '#b8553a'); k.addColorStop(1, '#e9b45a'); c.fillStyle = k; c.fillRect(0, 0, 512, 720);
    c.fillStyle = '#f7ead0'; c.beginPath(); c.arc(256, 372, 118, 0, 7); c.fill(); c.fillStyle = '#26345e'; c.font = '900 92px "Barlow Condensed",Impact,sans-serif'; c.textAlign = 'center';
    c.fillText('90.4', 256, 404); c.fillStyle = '#f7ead0'; c.font = '800 74px "Barlow Condensed",Impact,sans-serif'; c.fillText("THE EIGHT O'CLOCK", 256, 120, 470); c.fillText('WITH MEERA', 256, 196, 470); c.font = '600 34px "Barlow Condensed",sans-serif'; c.fillText('EVERY DAY. NO REPEATS.', 256, 640);
  });
  add(new THREE.PlaneGeometry(0.5, 0.7), std({ map: poster, roughness: 0.75 }), -W + 0.004, 1.5, 0.1, 0, Math.PI / 2, 0.015);
  // ---- ON AIR
  const air = canvas(512, 192, (c) => { c.fillStyle = '#2a0504'; c.fillRect(0, 0, 512, 192); c.fillStyle = '#ff3b22'; c.font = '900 132px "Barlow Condensed",Impact,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff5a3c'; c.shadowBlur = 14; c.fillText('ON AIR', 256, 102); });
  add(box(0.5, 0.2, 0.07), dark, 0, 2.08, D - 0.04);
  const sign = add(new THREE.PlaneGeometry(0.46, 0.165), std({ map: air, emissiveMap: air, emissive: 0xffffff, emissiveIntensity: 1.3, roughness: 0.4 }), 0, 2.08, D - 0.077, 0, Math.PI, 0);
  sign.name = 'onair'; sign.castShadow = false;
  // ---- the mixing desk
  const top = canvas(1024, 512, (c) => {
    c.fillStyle = '#23262d'; c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 16; i++) {
      const x = 34 + i * 54; c.fillStyle = i % 2 ? '#262a31' : '#1f2228'; c.fillRect(x - 25, 0, 50, 512);
      for (let k = 0; k < 4; k++) { c.fillStyle = ['#c94b3a', '#4b8fd0', '#d9b64c', '#7fb069'][k]; c.beginPath(); c.arc(x, 40 + k * 46, 12, 0, 7); c.fill(); c.strokeStyle = '#eee'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 40 + k * 46); c.lineTo(x + Math.sin(i * 2 + k) * 11, 40 + k * 46 - Math.cos(i * 3 + k) * 11); c.stroke(); }
      c.fillStyle = '#08090b'; c.fillRect(x - 3, 250, 6, 220);
      c.strokeStyle = '#6b7079'; c.lineWidth = 1; for (let k = 0; k < 11; k++) { c.beginPath(); c.moveTo(x - 14, 256 + k * 20.8); c.lineTo(x - 7, 256 + k * 20.8); c.stroke(); }
      c.fillStyle = '#d8dadf'; c.fillRect(x - 11, 270 + ((i * 67) % 150), 22, 36); c.fillStyle = '#555'; c.fillRect(x - 11, 286 + ((i * 67) % 150), 22, 3);
    }
    c.fillStyle = '#15171b'; c.fillRect(884, 0, 140, 512);
  });
  const glow = canvas(1024, 512, (c) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 16; i++) { c.fillStyle = i % 5 === 1 ? '#ff4030' : '#36d060'; c.fillRect(44 + i * 54, 226, 9, 9); }
    for (const x of [910, 960]) for (let k = 0; k < 20; k++) { c.fillStyle = k < 3 ? '#401008' : k < 8 ? '#5a4a10' : '#3fe070'; c.fillRect(x, 20 + k * 22, 34, 14); }
  });
  const mix = new THREE.Group();
  mix.position.set(0.4, 0.75, 0.62); mix.rotation.y = Math.PI + 0.16;
  g.add(mix);
  add(box(0.72, 0.07, 0.42), dark, 0, 0.05, 0, 0.12, 0, 0, mix);
  add(new THREE.PlaneGeometry(0.7, 0.4), std({ map: top, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.5 }), 0, 0.0865, 0.004, -Math.PI / 2 + 0.12, 0, 0, mix);
  // ---- the microphone on its arm
  const steel = std({ color: 0x33363c, metalness: 0.8, roughness: 0.38 });
  const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number): void => { const l = a.distanceTo(b), m = add(new THREE.CylinderGeometry(r, r, l, 10), steel, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); };
  const base = new THREE.Vector3(-0.68, 0.76, 0.84), elbow = new THREE.Vector3(-0.55, 1.42, 0.86), head = new THREE.Vector3(-0.07, 1.24, 0.43);
  rod(base, elbow, 0.011); rod(elbow, head, 0.011);
  rod(base.clone().add(new THREE.Vector3(0.03, 0, 0)), elbow.clone().add(new THREE.Vector3(0.03, 0, 0)), 0.004);
  add(new THREE.SphereGeometry(0.022, 12, 10), steel, elbow.x, elbow.y, elbow.z);
  add(new THREE.CylinderGeometry(0.024, 0.024, 0.15, 18), dark, head.x + 0.005, head.y - 0.045, head.z - 0.035, 1.05, 0, 0);
  add(new THREE.SphereGeometry(0.041, 20, 14), std({ color: 0x24262a, roughness: 1 }), head.x + 0.005, head.y - 0.082, head.z - 0.103);
  add(new THREE.TorusGeometry(0.056, 0.004, 8, 28), steel, head.x + 0.005, head.y - 0.05, head.z - 0.045, 1.05 - Math.PI / 2, 0, 0);
  // ---- the computer: tonight's recording, and the jingle she plays when she catches herself
  const screen = canvas(1024, 600, (c) => {
    c.fillStyle = '#10141c'; c.fillRect(0, 0, 1024, 600); c.fillStyle = '#1b2230'; c.fillRect(0, 0, 1024, 54); c.fillStyle = '#c9d3e6'; c.font = '600 28px "Barlow Condensed",sans-serif'; c.fillText('CAMPUS RADIO 90.4   LIVE', 22, 37); c.fillStyle = '#ff4a38'; c.beginPath(); c.arc(980, 27, 11, 0, 7); c.fill();
    const track = (y: number, h: number, name: string, tint: string, seed: number): void => {
      c.fillStyle = '#182030'; c.fillRect(150, y, 850, h); c.fillStyle = '#9fb0cc'; c.font = '600 30px "Barlow Condensed",sans-serif'; c.fillText(name, 20, y + h / 2 + 10); c.fillStyle = tint;
      for (let i = 0; i < 212; i++) { const k = i % 71, a = Math.abs(Math.sin(k * 0.61 + seed) * Math.sin(k * 0.173 + seed * 2) + Math.sin(k * 1.9) * 0.25) * h * 0.46; c.fillRect(152 + i * 4, y + h / 2 - a, 3, a * 2 + 1); } // the same shape three times over
    };
    track(76, 190, 'TRACK 1', '#58c98a', 1); track(286, 110, 'TRACK 2', '#e0a94a', 2.3);
    c.fillStyle = '#e8eefb'; c.font = '700 92px "Barlow Condensed",sans-serif'; c.fillText('15:21:47', 24, 520); c.fillStyle = '#7f8ea8'; c.font = '500 30px "Barlow Condensed",sans-serif'; c.fillText('ON AIR SINCE 08:02', 380, 516); c.fillStyle = '#ff4a38'; c.fillRect(700, 60, 3, 350);
  });
  const pc = new THREE.Group();
  pc.position.set(-0.5, 0.75, 0.8); pc.rotation.y = Math.PI - 0.42;
  g.add(pc);
  add(box(0.6, 0.37, 0.03), dark, 0, 0.3, 0, -0.06, 0, 0, pc); add(box(0.05, 0.14, 0.03), dark, 0, 0.07, -0.02, 0, 0, 0, pc); add(box(0.24, 0.012, 0.17), dark, 0, 0.006, 0, 0, 0, 0, pc);
  add(new THREE.PlaneGeometry(0.57, 0.335), std({ color: 0x050505, emissiveMap: screen, emissive: 0xffffff, emissiveIntensity: 0.85, roughness: 0.25 }), 0, 0.3, 0.0165, -0.06, 0, 0, pc).castShadow = false;
  add(box(0.4, 0.018, 0.13), dark, 0.02, 0.01, 0.24, 0.03, 0.05, 0, pc);
  // ---- a lamp clipped to the desk
  add(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 8), steel, 0.7, 1.0, 0.86); add(new THREE.ConeGeometry(0.075, 0.1, 20, 1, true), std({ color: 0x7a1f1a, roughness: 0.4, side: THREE.DoubleSide }), 0.66, 1.24, 0.8, -0.5, 0, 0.35);
  add(new THREE.SphereGeometry(0.024, 12, 10), std({ color: 0xffffff, emissive: 0xffc27a, emissiveIntensity: 12 }), 0.65, 1.215, 0.785).castShadow = false;
  return g;
}

/** Studio headphones; the origin is the head joint. */
export function headphones(): THREE.Group {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.45 }), pad = new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.9 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.009, 8, 28, Math.PI), m);
  band.scale.set(1, 1.12, 1.8); band.position.y = 0.085;
  g.add(band);
  for (const s of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.024, 22), m), q = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.013, 8, 20), pad);
    c.rotation.z = Math.PI / 2; c.position.set(s * 0.097, 0.07, 0); q.rotation.y = Math.PI / 2; q.position.set(s * 0.084, 0.07, 0);
    g.add(c, q);
  }
  g.traverse((o) => { o.castShadow = true; });
  return g;
}
