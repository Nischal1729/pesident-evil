import * as THREE from 'three';
import { furnitureGeometry } from '../world/furniture/kit';
import { furnitureMaterial } from '../world/furniture/material';
import type { Model } from '../world/furniture/mesh';

/** Small things that only a close shot needs (PropDef kit 'made'). Origin on the table, front +z. */

/** Battery radio, 25 × 15.5 × 6.5 cm: louvred speaker, lit dial, two knobs, carrying handle, aerial pulled out. */
function radio(m: Model): void {
  m.mat('plastic', '#7d2f22', { touch: 0.5 }).box(0, 0.082, 0, 0.25, 0.148, 0.062, { r: 0.011 });
  m.mat('plastic', '#d8ccb0', { touch: 0.6 }).box(0, 0.082, 0.029, 0.238, 0.136, 0.01, { r: 0.006 });
  m.mat('plastic', '#1a1715').box(-0.045, 0.072, 0.0325, 0.132, 0.102, 0.006, { r: 0.004 });
  m.mat('plastic', '#c9bd9f', { touch: 0.5 }); for (let i = 0; i < 15; i++) m.box(-0.045, 0.0275 + i * 0.00636, 0.0358, 0.126, 0.0028, 0.0035, { r: 0.0008 });
  m.mat('chrome', '#b9a77e').box(-0.045, 0.1245, 0.0362, 0.134, 0.0022, 0.0022, { r: 0.0008 });
  m.mat('gloss', '#0b0a09').box(0, 0.1375, 0.0336, 0.226, 0.0185, 0.0016, { r: 0.0006 });
  for (const y of [0.093, 0.043]) m.at([0.07, y, 0.034], () => {
    m.mat('plastic', '#2a2522').lathe([[0.0195, 0], [0.019, 0.003], [0.0165, 0.004]], 32); m.mat('plastic', '#3b332d', { touch: 0.9 }).lathe([[0.0152, 0.003], [0.0146, 0.0165], [0.013, 0.0185], [0, 0.0187]], 36);
    m.mat('chrome', '#b9a77e').at([0, 0.0187, 0], () => m.box(0.0085, 0, 0, 0.007, 0.0008, 0.0016, { r: 0 }));
  }, 0, 90);
  m.mat('chrome', '#a7a9aa', { touch: 0.8 }).tube([[-0.112, 0.15, 0], [-0.112, 0.183, 0], [-0.1, 0.191, 0], [0.1, 0.191, 0], [0.112, 0.183, 0], [0.112, 0.15, 0]], 0.0034, { bend: 0.01, n: 10 });
  m.mat('plastic', '#211d1a', { touch: 0.9 }).tube([[-0.06, 0.191, 0], [0.06, 0.191, 0]], 0.0066, { n: 12 });
  m.mat('chrome', '#c6c9cb').tube([[-0.108, 0.15, -0.024], [-0.15, 0.3, -0.03]], 0.0029, { n: 8 }); m.tube([[-0.15, 0.3, -0.03], [-0.196, 0.465, -0.036]], 0.0019, { n: 8 }); m.at([-0.1965, 0.467, -0.036], () => m.lathe([[0, -0.004], [0.0036, -0.002], [0.0036, 0.002], [0, 0.004]], 12));
  m.mat('rubber', '#17181a'); for (const x of [-0.09, 0.09]) m.box(x, 0.004, 0.005, 0.03, 0.008, 0.03, { r: 0.002 });
}
/** One dose: an amber glass vial, 4.4 cm, rubber stopper under a crimped cap. */
function vial(m: Model): void {
  m.mat('gloss', '#7a3a0c').lathe([[0, 0.0005], [0.0095, 0.0006], [0.0112, 0.002], [0.0113, 0.027], [0.0103, 0.0305], [0.0066, 0.0335], [0.0062, 0.0365], [0.0078, 0.0375]], 40);
  m.mat('steel', '#c3c6c9').lathe([[0.0079, 0.0365], [0.0083, 0.0372], [0.0083, 0.0432], [0.0076, 0.044], [0.0036, 0.0441]], 36); m.mat('rubber', '#7c8a92').lathe([[0.0036, 0.0441], [0.0034, 0.0443], [0, 0.0443]], 20);
  m.mat('plastic', '#e9e5da'); for (let i = 0; i < 15; i++) m.at([0, 0.0155, 0], () => m.box(0, 0, 0.01138, 0.0031, 0.0165, 0.0003, { r: 0 }), -98 + i * 14);
  m.mat('plastic', '#2c3e78'); for (let i = 0; i < 5; i++) m.at([0, 0.0192 - (i % 2) * 0.004, 0], () => m.box(0, 0, 0.01158, 0.0032, 0.0014, 0.0002, { r: 0 }), -28 + i * 14);
}

/** A can of Smriti Plus for a close shot: shoulders, rim, ring pull; the print is a skin of its own (made). 12.2 cm, origin in the middle. */
function labelcan(m: Model): void {
  m.mat('steel', '#c9ced1', { touch: 0.4 }).lathe([[0, -0.0575], [0.0225, -0.0565], [0.0245, -0.0605], [0.0262, -0.0595], [0.0325, -0.051], [0.0326, 0.047], [0.0285, 0.0555], [0.0272, 0.0585], [0.0268, 0.0605], [0.0258, 0.0602], [0.0255, 0.0575], [0, 0.0572]], 56);
  m.mat('chrome', '#d5dadd').at([0, 0.0582, 0.004], () => { m.box(0, 0, 0, 0.0125, 0.0009, 0.0195, { r: 0.0004 }); m.box(0, 0.0006, -0.0095, 0.0062, 0.0012, 0.0062, { r: 0.0005 }); });
}
/** The print round the can: the umbrella and the name on one side, what nobody reads on the other. */
function canPrint(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d')!, teal = '#0e8f8a', deep = '#0a6c6a', white = '#f3f5f0', F = '"Barlow Condensed","Arial Narrow",sans-serif';
  x.fillStyle = teal; x.fillRect(0, 0, 2048, 1024); x.fillStyle = deep; x.fillRect(0, 0, 2048, 60); x.fillRect(0, 964, 2048, 60);
  x.textAlign = 'center';
  const front = (X: number): void => {
    x.fillStyle = white; x.beginPath(); x.arc(X, 330, 168, Math.PI, 0); for (let i = 0; i < 4; i++) x.arc(X + 126 - i * 84, 330, 42, 0, Math.PI, true); x.fill();
    x.fillRect(X - 7, 330, 14, 150); x.lineWidth = 14; x.strokeStyle = white; x.beginPath(); x.arc(X - 28, 480, 28, 0, Math.PI); x.stroke();
    x.font = `800 210px ${F}`; x.fillText('SMRITI+', X, 720); x.font = `600 74px ${F}`; x.fillText('NEVER FORGET AGAIN', X, 816); x.font = `500 46px ${F}`; x.fillText('Memory drink  ·  250 ml', X, 890);
  };
  front(512);
  const X = 1536; x.fillStyle = white; x.fillRect(X - 400, 150, 800, 724);
  x.fillStyle = '#12181b'; x.font = `600 50px ${F}`; x.fillText('FREE SAMPLE. NOT FOR SALE.', X, 226); x.fillRect(X - 350, 256, 700, 5);
  x.fillStyle = '#b3241b'; x.font = `800 104px ${F}`; x.fillText('WARNING', X, 370);
  x.fillStyle = '#12181b'; x.font = `800 142px ${F}`; x.fillText('MAY CAUSE', X, 520); x.fillText('THIRST', X, 660);
  x.fillRect(X - 350, 704, 700, 5); x.font = `500 40px ${F}`; x.fillText('Keep cool. Shake well. Do not exceed one can a day.', X, 764); x.fillText('Chhatri Life Sciences, Bengaluru', X, 820);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const MADE: Record<string, (m: Model) => void> = { radio, vial, labelcan }, geos = new Map<string, THREE.BufferGeometry>();
/** a thing by name; the lit dial is its own little mesh */
export function made(name: string): THREE.Object3D | null {
  const f = MADE[name]; if (!f) return null;
  let g = geos.get(name); if (!g) geos.set(name, (g = furnitureGeometry(f)));
  const o = new THREE.Group(), q = new THREE.Mesh(g, furnitureMaterial()); q.castShadow = q.receiveShadow = true; o.add(q);
  if (name === 'labelcan') {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0328, 0.0328, 0.096, 64, 1, true), new THREE.MeshStandardMaterial({ map: canPrint(), roughness: 0.32, metalness: 0.25 }));
    s.position.y = -0.002; s.rotation.y = 1.72; s.castShadow = s.receiveShadow = true; o.add(s);
  }
  if (name === 'radio') {
    const c = document.createElement('canvas'); c.width = 904; c.height = 64; const x = c.getContext('2d')!;
    x.fillStyle = '#1a0d04'; x.fillRect(0, 0, 904, 64); x.fillStyle = '#ffb65c'; x.font = '600 26px "Barlow Condensed",sans-serif'; x.textAlign = 'center';
    for (let i = 0; i <= 50; i++) { const X = 40 + i * 16.5; x.fillRect(X, i % 5 ? 46 : 38, 2, i % 5 ? 10 : 18); if (i % 10 === 0) x.fillText(String(88 + i * 0.4), X, 29); }
    x.fillStyle = '#ff3a1c'; x.fillRect(40 + 6 * 16.5 - 2, 6, 5, 54);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.222, 0.0158), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(3.4, 3.0, 2.5) })); d.position.set(0, 0.1375, 0.0346); o.add(d);
  }
  return o;
}
