import * as THREE from 'three';
import { furnitureGeometry } from './furniture/kit';
import { furnitureMaterial } from './furniture/material';
import { curve, type Model, type P3 } from './furniture/mesh';

/** What a two-wheeler lacks, as it lies about (sim/ride/garage.ts): a drum of petrol with its hand pump, a box of spark plugs, a helmet with the key in it. */
const TAU = Math.PI * 2;
const ring = (x: number, y: number, z: number, r: number, n = 20, tilt = 0): P3[] => Array.from({ length: n }, (_, i): P3 => { const a = (i / n) * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r * Math.sin(tilt), z + Math.sin(a) * r * Math.cos(tilt)]; });

function bottle(m: Model, x: number, z: number, full: number): void {
  m.at([x, 0, z], () => {
    m.mat('gloss', '#a8641a', { touch: 0.7 }).lathe([[0, 0.004], [0.034, 0.002], [0.039, 0.008], [0.0395, 0.05], [0.038, 0.056], [0.0395, 0.062], [0.0395, full]], 24);
    m.mat('gloss', '#c9cfcf', { touch: 0.7 }).lathe([[0.0395, full], [0.0395, 0.17], [0.036, 0.19], [0.0395, 0.205], [0.034, 0.232], [0.018, 0.262], [0.0135, 0.27], [0.0135, 0.284]], 24);
    m.mat('plastic', '#1f5fae').lathe([[0.0155, 0.276], [0.0155, 0.292], [0.014, 0.294], [0, 0.294]], 20);
  });
}

function drum(m: Model): void {
  const R = 0.286;
  m.mat('paint', '#a3221a', { touch: 0.42 }).lathe([[0.27, 0.012], [0.281, 0.002], [0.289, 0], [0.292, 0.006], [0.292, 0.018], [R, 0.026], [R, 0.275], [0.295, 0.287], [0.295, 0.303], [R, 0.315], [R, 0.36]], 44);
  m.mat('paint', '#d9d4c4', { touch: 0.4 }).lathe([[R, 0.36], [R, 0.5]], 44);
  m.mat('paint', '#a3221a', { touch: 0.42 }).lathe([[R, 0.5], [R, 0.555], [0.295, 0.567], [0.295, 0.583], [R, 0.595], [R, 0.852], [0.292, 0.86], [0.292, 0.874], [0.287, 0.88], [0.279, 0.877], [0.276, 0.862], [0.27, 0.857], [0, 0.859]], 44);
  // the sign on the white band: a flame-red square on its corner
  for (const a of [0, 120, 240]) m.at([0, 0.43, 0], () => m.at([0, 0, R + 0.0008], () => { m.mat('paint', '#c8321f').box(0, 0, 0, 0.082, 0.082, 0.0016, { r: 0 }); }, 0, 0, 45), a);
  // bung, and the hand pump in the other hole
  m.mat('steel', '#8d9193').at([-0.17, 0.857, 0.06], () => { m.lathe([[0.03, 0], [0.03, 0.008], [0.024, 0.011], [0, 0.011]], 20); m.box(0, 0.013, 0, 0.034, 0.008, 0.007, { r: 0.001 }); });
  m.at([0.13, 0.857, -0.02], () => {
    m.mat('steel', '#8d9193').lathe([[0.034, 0], [0.034, 0.014], [0.027, 0.018], [0.0175, 0.02], [0.0175, 0.27]], 22);
    m.mat('paint', '#2d5d48', { touch: 0.5 }).at([0, 0.33, -0.032], () => m.lathe([[0, 0], [0.062, 0], [0.071, 0.008], [0.071, 0.056], [0.062, 0.064], [0, 0.064]], 30), 0, 90);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.mat('steel', '#9a9ea0').at([Math.cos(a) * 0.058, 0.33 + Math.sin(a) * 0.058, 0.033], () => m.lathe([[0.007, 0], [0.007, 0.005], [0, 0.005]], 6), 0, 90); }
    m.mat('steel', '#9a9ea0').bar([0, 0.33, 0.048], [0.105, 0.395, 0.048], 0.016, 0.008, { r: 0.002 }); m.mat('plastic', '#1a1b1d').at([0.1, 0.392, 0.05], () => m.lathe([[0.012, 0], [0.014, 0.01], [0.014, 0.07], [0.01, 0.078], [0, 0.078]], 16), 0, 90);
    m.mat('steel', '#8d9193').tube([[-0.05, 0.345, 0], [-0.1, 0.35, 0], [-0.125, 0.335, 0], [-0.128, 0.3, 0]], 0.014, { bend: 0.03, n: 12 });
    const hose = [[-0.128, 0.31, 0], [-0.13, 0.2, 0.01], [-0.17, 0.09, 0.09], [-0.27, 0.05, 0.22], [-0.38, -0.05, 0.31], [-0.42, -0.3, 0.33], [-0.41, -0.6, 0.34], [-0.36, -0.79, 0.38], [-0.24, -0.825, 0.43], [-0.1, -0.825, 0.42]];
    m.mat('rubber', '#17181a').tube(Array.from({ length: 30 }, (_, i) => curve(hose, i / 29) as P3), 0.0125, { n: 10 });
  });
  bottle(m, 0.19, 0.33, 0.16); bottle(m, 0.09, 0.38, 0.1); bottle(m, 0.29, 0.27, 0.045);
  m.mat('plastic', '#d8a51e').at([-0.34, 0.001, 0.02], () => m.lathe([[0.012, 0.0], [0.013, 0.07], [0.075, 0.15], [0.078, 0.155], [0.074, 0.155], [0.011, 0.073], [0.009, 0]], 26)); // a funnel
}

function plug(m: Model): void { // standing on its thread, 7.6 cm
  m.mat('steel', '#8b8f91').lathe([[0, 0.002], [0.0055, 0.002], [0.0055, 0.016], [0.0075, 0.017], [0.0075, 0.02]], 14); m.lathe([[0.0112, 0.02], [0.0118, 0.022], [0.0118, 0.032], [0.0105, 0.034]], 6);
  m.mat('gloss', '#eceae2').lathe([[0.0082, 0.034], [0.0078, 0.038], [0.0066, 0.042], [0.007, 0.044], [0.0058, 0.047], [0.0062, 0.049], [0.005, 0.064], [0.004, 0.066]], 16);
  m.mat('steel', '#b9a25a').lathe([[0.0028, 0.066], [0.0036, 0.068], [0.0036, 0.074], [0.002, 0.076], [0, 0.076]], 12);
}
function plugBox(m: Model): void {
  m.mat('paint', '#1f4f86', { touch: 0.6 }).box(0, 0.026, 0, 0.36, 0.006, 0.19, { r: 0.001 });
  for (const z of [-0.094, 0.094]) m.box(0, 0.045, z, 0.36, 0.085, 0.0035, { r: 0.0012 }); for (const x of [-0.179, 0.179]) m.box(x, 0.045, 0, 0.0035, 0.085, 0.19, { r: 0.0012 }); m.box(-0.03, 0.04, 0, 0.0025, 0.07, 0.186, { r: 0.0008 });
  m.at([0, 0.088, -0.094], () => { m.box(0, 0.09, 0, 0.36, 0.18, 0.0035, { r: 0.0012 }); m.box(0, 0.09, 0.006, 0.34, 0.16, 0.002, { r: 0.0006 }); m.mat('steel', '#8b8f91').box(0, 0.172, 0.004, 0.05, 0.02, 0.006, { r: 0.001 }); }, 0, -18);
  m.mat('steel', '#8b8f91'); for (const x of [-0.12, 0.12]) m.at([x - 0.02, 0.088, -0.0965], () => m.lathe([[0, 0], [0.0035, 0], [0.0035, 0.04], [0, 0.04]], 10), 0, 0, -90);
  for (let i = 0; i < 4; i++) m.at([-0.15 + i * 0.03, 0.028, 0.045 - (i % 2) * 0.006], () => { m.mat('lam', i % 2 ? '#d7ded9' : '#e4e1d2', { touch: 0.6 }).box(0, 0.035, 0, 0.026, 0.068, 0.026, { r: 0.0008 }); m.mat('paint', '#c03a22').box(0, 0.045, 0, 0.0264, 0.02, 0.0264, { r: 0 }); }, i * 7 - 8);
  for (const [x, z, a] of [[-0.13, -0.03, 10], [-0.09, -0.04, -25], [-0.065, -0.02, 4]]) m.at([x, 0.041, z], () => plug(m), a, 86);
  // an open carton with its plug standing beside it, and a plug spanner
  m.at([0.05, 0.029, 0.03], () => plug(m)); m.at([0.085, 0.029, 0.045], () => plug(m));
  m.mat('steel', '#a4a8aa').at([0.14, 0.042, -0.07], () => { m.lathe([[0, 0], [0.0125, 0], [0.0125, 0.12], [0, 0.12]], 6); }, 0, 90); m.mat('cloth', '#7d2f25', { touch: 0.3 }).sheet((u, v) => [0.0 + u * 0.15, 0.032 + 0.009 * Math.sin(u * 9 + v * 4) * Math.sin(v * 7 + 1) + 0.006, -0.08 + v * 0.09], 14, 10, 0.002);
}

function helmetKey(m: Model): void {
  // the shell stands on its crown-side edge, face to the front: egg-shaped, the eye port left open, visor pushed up
  const shell = (k: number, turn = -1) => (u: number, v: number): P3 => { const a = turn * u * TAU, b = (-0.33 + v * 0.83) * Math.PI, c = Math.cos(b), x = Math.sin(a) * c, z = Math.cos(a) * c; return [x * 0.124 * k, 0.118 + Math.sin(b) * 0.132 * k, (z > 0 ? z * 0.158 : z * 0.147) * k]; };
  const port = (u: number, v: number): boolean => { const a = Math.abs(u < 0.5 ? u : 1 - u), b = -0.33 + v * 0.83; return a < 0.2 && b > -0.066 && b < 0.16; }; // (its edges run along the grid)
  m.mat('gloss', '#e0a91a', { touch: 0.62 }).sheet(shell(1, 1), 40, 22, 0.005, { one: true, hole: port, su: 0.7, sv: 0.35 });
  m.mat('cloth', '#26272a').sheet(shell(0.945), 40, 22, 0.0119, { hole: port, su: 0.7, sv: 0.35 });
  m.mat('cloth', '#1c1d20').sheet((u, v) => [Math.cos(u * TAU) * 0.112 * v, 0.052 + 0.006 * (1 - v) * Math.sin(u * 20), Math.sin(u * TAU) * 0.134 * v], 20, 3, 0.002, { one: true });
  m.mat('rubber', '#141517'); const p = (a: number, b: number): P3 => { const c = Math.cos(b * Math.PI), x = Math.sin(a) * c, z = Math.cos(a) * c; return [x * 0.125, 0.118 + Math.sin(b * Math.PI) * 0.133, z * 0.159]; };
  const rim: P3[] = []; for (let i = 0; i <= 12; i++) rim.push(p(-1.257 + (2.514 * i) / 12, -0.066)); for (let i = 0; i <= 12; i++) rim.push(p(1.257 - (2.514 * i) / 12, 0.1605)); m.tube(rim, 0.0056, { closed: true, n: 6 });
  m.mat('glass', '#20262b').sheet((u, v) => { const a = -(u - 0.5) * 2.7, b = (0.163 + v * 0.22) * Math.PI, c = Math.cos(b), q = 1.035; return [Math.sin(a) * c * 0.124 * q, 0.118 + Math.sin(b) * 0.132 * q, Math.cos(a) * c * 0.158 * q]; }, 26, 8, 0.0025);
  m.mat('plastic', '#1a1b1d'); for (const s of [-1, 1]) m.at([s * 0.122, 0.155, 0.02], () => m.lathe([[0.017, 0], [0.017, 0.008], [0.012, 0.011], [0, 0.011]], 18), 0, 0, -s * 90);
  m.mat('gloss', '#8c1f16').tube([[0, 0.25, -0.04], [0, 0.235, -0.085], [0, 0.19, -0.124], [0, 0.13, -0.1445], [0, 0.08, -0.137]], 0.006, { bend: 0.05, n: 8 });
  // the key: on a ring over the edge of the port, with a yellow flower for a tag
  m.mat('steel', '#c9cdcf').tube(ring(0.03, 0.088, 0.152, 0.016, 18, 1.2), 0.0013, { closed: true, n: 6 });
  m.at([0.03, 0.073, 0.162], () => { m.mat('steel', '#c2b072').box(0, -0.024, 0, 0.006, 0.034, 0.002, { r: 0.0004 }); m.mat('plastic', '#17181a').box(0, 0, 0, 0.022, 0.022, 0.006, { r: 0.0025 }); }, 0, -6, 10);
  m.at([0.052, 0.068, 0.16], () => { m.mat('plastic', '#f3efe0'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; m.at([Math.cos(a) * 0.0105, Math.sin(a) * 0.0105, 0], () => m.lathe([[0, 0], [0.0085, 0.0006], [0.0085, 0.0026], [0, 0.0034]], 12), 0, 90); } m.mat('plastic', '#eab521').lathe([[0, 0]], 4); m.at([0, 0, 0.001], () => m.lathe([[0.0055, 0], [0.0055, 0.0035], [0, 0.0048]], 12), 0, 90); }, 0, -6);
}

export const RIDE_THINGS: Record<string, (m: Model) => void> = { petrol_drum: drum, plug_box: plugBox, helmet_key: helmetKey };
export function rideThing(kind: string): THREE.Object3D {
  const o = new THREE.Group(), b = new THREE.Mesh(furnitureGeometry(RIDE_THINGS[kind]), furnitureMaterial()); b.castShadow = b.receiveShadow = true; o.add(b);
  if (kind === 'helmet_key') o.scale.setScalar(1.08);
  return o;
}
