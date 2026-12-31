import * as THREE from 'three';
import { rng } from './geom';
import { injectWorldLighting } from './materials';

/**
 * Number plates that differ from vehicle to vehicle: a small printed sheet just before the plates baked into the models
 * (tools/props), drawn with the near and middle versions. The shader picks one of 32 invented numbers from the
 * instance's place on the ground, so front and rear agree and nothing has to be stored per vehicle.
 */
type Kind = 'car' | 'two' | 'auto';
interface Sheet { y: [number, number]; /** columns [x, z at the lower edge, z at the upper edge, x at the upper edge if it leans] from the reader's left to right */ cols: [number, number, number, number?][] }
const flat = (hw: number, y0: number, y1: number, z0: number, z1 = z0): Sheet => { const s = z0 > 0 ? 1 : -1; return { y: [y0, y1], cols: [[-hw * s, z0, z1], [hw * s, z0, z1]] }; };
const CAR_FRONT = flat(0.25, 0.4125, 0.5275, 1.958);
const SPOTS: Record<string, [Kind, Sheet[]]> = {
  car: ['car', [CAR_FRONT, flat(0.25, 0.7475, 0.8625, -1.879)]],
  car_open: ['car', [CAR_FRONT, flat(0.25, 0.7475, 0.8625, -1.879)]],
  car_sedan: ['car', [CAR_FRONT, flat(0.25, 0.7275, 0.8425, -2.042)]],
  bike: ['two', [flat(0.1, 0.3915, 0.4885, -0.984, -1.0082)]],
  motorbike: ['two', [flat(0.1, 0.4958, 0.5942, -0.9302, -0.9476)]],
  // the auto's front plate lies on the curved cowl
  auto: ['auto', [flat(0.15, 0.38, 0.53, -1.356), { y: [0.8, 0.935], cols: [[0.1732, 1.1013, 1.1167, 0.1782], [0.1994, 1.0977, 1.1135, 0.2047], [0.2255, 1.0942, 1.1104, 0.2313], [0.2517, 1.0904, 1.1065, 0.2578], [0.2778, 1.0835, 1.1007, 0.2843], [0.304, 1.0762, 1.0944, 0.3109], [0.3302, 1.0688, 1.0871, 0.3374], [0.3563, 1.0574, 1.0759, 0.364], [0.3825, 1.0471, 1.0644, 0.3905]] }]],
};
const COLS = 4, ROWS = 8;

function sheetGeo(sheets: Sheet[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const { y, cols } of sheets) {
    const s = cols[0][1] > 0 ? 1 : -1, base = pos.length / 3, w = cols[cols.length - 1][0] - cols[0][0];
    cols.forEach(([x, z0, z1, x1 = x], i) => {
      const a = cols[Math.max(0, i - 1)], b = cols[Math.min(cols.length - 1, i + 1)], n = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]).cross(new THREE.Vector3(x1 - x, y[1] - y[0], z1 - z0)).normalize();
      if (n.z * s < 0) n.negate();
      pos.push(x, y[0], z0, x1, y[1], z1); nor.push(n.x, n.y, n.z, n.x, n.y, n.z); uv.push((x - cols[0][0]) / w, 0, (x - cols[0][0]) / w, 1);
      if (i) { const k = base + i * 2; idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function printed(kind: Kind): THREE.CanvasTexture {
  const one = kind === 'car', w = one ? 256 : 160, h = one ? 60 : 80, c = document.createElement('canvas');
  c.width = w * COLS; c.height = h * ROWS;
  const g = c.getContext('2d')!, R = rng(kind.length * 971 + kind.charCodeAt(0)), L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', pick = (s: string) => s[Math.floor(R() * s.length)];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * w, y = Math.floor(i / COLS) * h;
    const cab = kind === 'auto' || (one && i % 11 === 5), ev = kind === 'two' && i % 13 === 4; // yellow: for hire, green: electric
    const paper = cab ? '#ecbf1d' : ev ? '#2c8a4a' : '#efefea', ink = ev ? '#f4f4ee' : '#131313';
    const rto = kind === 'auto' || R() < 0.86 ? 'KA ' + ['01', '02', '03', '04', '05', '05', '05', '41', '41', '50', '51', '53'][Math.floor(R() * 12)] : ['TN 09', 'TN 70', 'AP 39', 'KL 07', 'KA 09', 'KA 19', 'TS 08', 'MH 12'][Math.floor(R() * 8)];
    const abc = R() < 0.12 ? pick(L) : pick(L) + pick(L), no = String(Math.floor(R() * 9000) + 1000);
    g.fillStyle = paper; g.fillRect(x, y, w, h);
    g.strokeStyle = ink; g.lineWidth = 1.6; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    g.fillStyle = ink; g.font = `bold ${one ? 37 : 32}px "Arial Narrow", Arial, "Liberation Sans", sans-serif`;
    if (one) g.fillText(`${rto} ${abc} ${no}`, x + w / 2, y + h / 2 + 2, w - 18);
    else { g.fillText(`${rto} ${abc}`, x + w / 2, y + h * 0.29 + 1, w - 18); g.fillText(no, x + w / 2, y + h * 0.71 + 1, w - 18); }
    g.fillStyle = 'rgba(96,78,54,0.16)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + w * (0.1 + 0.8 * R()), y + h * (0.65 + R() * 0.2), w * 0.1 * R() + 6, h * 0.12, 0, 0, 6.3); g.fill(); } // road dust
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const cache = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material } | null>(), mats = new Map<Kind, THREE.Material>();
/** Geometry and material of the plates of a prop type, null when it has none. */
export function platesFor(name: string): { geo: THREE.BufferGeometry; mat: THREE.Material } | null {
  let p = cache.get(name);
  if (p !== undefined) return p;
  const s = SPOTS[name];
  if (!s) p = null;
  else {
    let mat = mats.get(s[0]);
    if (!mat) {
      const m = new THREE.MeshStandardMaterial({ map: printed(s[0]), roughness: 0.42, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      m.name = `plates_${s[0]}`;
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_INSTANCING
  vec2 pq = floor( instanceMatrix[3].xz * 4.0 + 0.5 );
  float pid = floor( fract( sin( dot( pq, vec2( 12.9898, 78.233 ) ) ) * 437.585 ) * ${(COLS * ROWS).toFixed(1)} );
  vMapUv = ( uv + vec2( mod( pid, ${COLS.toFixed(1)} ), floor( pid / ${COLS.toFixed(1)} ) ) ) / vec2( ${COLS.toFixed(1)}, ${ROWS.toFixed(1)} );
#endif`);
        injectWorldLighting(sh);
      };
      m.customProgramCacheKey = () => 'plates_v1';
      mats.set(s[0], mat = m);
    }
    p = { geo: sheetGeo(s[1]), mat };
  }
  cache.set(name, p);
  return p;
}
