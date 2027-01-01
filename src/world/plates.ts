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
const SPOTS: Record<string, [Kind, Sheet[], Sheet[]?]> = {
  car: ['car', [CAR_FRONT, flat(0.25, 0.7475, 0.8625, -1.879)]],
  car_open: ['car', [CAR_FRONT, flat(0.25, 0.7475, 0.8625, -1.879)]],
  car_sedan: ['car', [CAR_FRONT, flat(0.25, 0.7275, 0.8425, -2.042)]],
  bike: ['two', [flat(0.1, 0.3915, 0.4885, -0.984, -1.0082)]],
  motorbike: ['two', [flat(0.1, 0.4958, 0.5942, -0.9302, -0.9476)]],
  racer: ['two', [flat(0.1, 0.5508, 0.647, -0.9281, -0.9556)]],
  classic: ['two', [flat(0.1, 0.4283, 0.5261, -1.0198, -1.0406)]],
  retro: ['two', [flat(0.1, 0.3451, 0.4435, -0.8972, -0.9146)]],
  // the auto's front plate and the strip over its screen lie on the curved cowl (printed by tools/props/auto.py)
  auto: ['auto', [
    { y: [0.445, 0.565], cols: [[-0.352, -1.2625, -1.2625], [-0.588, -1.2625, -1.2625]] },
    { y: [0.7675, 0.8925], cols: [[0.0839, 1.0439, 1.0477, 0.094], [0.1196, 1.0414, 1.0454, 0.1317], [0.1569, 1.0374, 1.0417, 0.1704], [0.1954, 1.0312, 1.036, 0.21], [0.2349, 1.0226, 1.0279, 0.2502], [0.2751, 1.0109, 1.017, 0.2907], [0.3156, 0.9956, 1.0026, 0.3313]] },
  ], [
    { y: [0.955, 1.055], cols: [[0.4627, -1.2614, -1.2623], [0.3085, -1.2599, -1.2589], [0.1543, -1.2591, -1.2572], [0, -1.2603, -1.26], [-0.1542, -1.2616, -1.2627], [-0.3085, -1.2608, -1.261], [-0.4628, -1.2593, -1.2576]] },
    { y: [1.492, 1.556], cols: [[-0.4036, 0.8411, 0.8262, -0.3915], [-0.3353, 0.8606, 0.8427, -0.3256], [-0.2608, 0.8716, 0.8521, -0.2536], [-0.1819, 0.8772, 0.8568, -0.1773], [-0.098, 0.8792, 0.8586, -0.0959], [0, 0.8796, 0.8589, 0], [0.098, 0.8792, 0.8586, 0.0959], [0.1819, 0.8772, 0.8568, 0.1773], [0.2608, 0.8716, 0.8521, 0.2536], [0.3353, 0.8606, 0.8427, 0.3256], [0.4036, 0.8411, 0.8262, 0.3915]] },
  ]],
};
const COLS = 4, ROWS = 8, PLATE_STEP = 0.00002;
/** What is painted on the back of the hood (colour, words) and on the strip over the screen (paper, ink, words): one row per vehicle. */
const LETTERS: [string, string, string, string, string][] = [
  ['#9c1a1c', 'ಅಮ್ಮನ ಆಶೀರ್ವಾದ', '#173f8f', '#f6e9b8', 'ಶ್ರೀ ಗಣೇಶ ಪ್ರಸನ್ನ'], ['#1c3f8a', 'ನಮ್ಮ ಬೆಂಗಳೂರು', '#8f1518', '#f2c21a', 'ಜೈ ಕರ್ನಾಟಕ'],
  ['#12613a', 'ಹಸಿರೇ ಉಸಿರು', '#15171a', '#ffb21c', 'ಅನನ್ಯ  ★  ಆದಿತ್ಯ'], ['', '', '#0f5f3c', '#f4f0df', 'ಶುಭ ಪ್ರಯಾಣ'],
  ['#9c1a1c', 'ತಂದೆ ತಾಯಿ ಆಶೀರ್ವಾದ', '#c78a12', '#6d0f12', 'ಶ್ರೀ ಲಕ್ಷ್ಮೀ'], ['#1b1b1b', 'ನಿಧಾನವೇ ಪ್ರಧಾನ', '#2a1f63', '#ffd83a', 'ನಮ್ಮ ಆಟೋ'],
  ['#1c3f8a', 'ಜೈ ಕರ್ನಾಟಕ', '#a51c20', '#ffffff', 'ಮಯೂರ'], ['', '', '#173f8f', '#ffd83a', 'ಅಣ್ಣಯ್ಯ'],
];
const ROW = 80, BACK = 68, FRONT = 50, KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Nirmala UI", "Tunga", sans-serif';
const HIGH = ROWS * ROW + LETTERS.length * (BACK + FRONT);

function lettering(g: CanvasRenderingContext2D, w: number): void {
  const fit = (t: string, x: number, y: number, size: number, max: number) => {
    do g.font = `700 ${size}px ${KN}`; while (g.measureText(t).width > max && (size -= 2) > 12);
    g.fillText(t, x, y);
  };
  LETTERS.forEach(([ink, back, paper, front, strip], i) => {
    const y = ROWS * ROW + i * BACK, z = ROWS * ROW + LETTERS.length * BACK + i * FRONT;
    g.fillStyle = ink || '#000'; if (back) fit(back, w / 2, y + BACK * 0.52, 50, w - 30);
    g.fillStyle = paper; g.fillRect(0, z, w, FRONT); g.fillStyle = front; g.fillRect(0, z + 4, w, 2); g.fillRect(0, z + FRONT - 6, w, 2);
    fit(strip, w / 2, z + FRONT * 0.54, 33, w * 0.5);
  });
}

function sheetGeo(sheets: Sheet[], letters: Sheet[] = []): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const { y, cols } of [...sheets, ...letters]) {
    const u0 = letters.findIndex((l) => l.cols === cols) * 2 + 2; // 0: a plate, 2 and 4: lettering
    const s = cols[0][1] > 0 ? 1 : -1, base = pos.length / 3, w = cols[cols.length - 1][0] - cols[0][0];
    cols.forEach(([x, z0, z1, x1 = x], i) => {
      const a = cols[Math.max(0, i - 1)], b = cols[Math.min(cols.length - 1, i + 1)], n = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]).cross(new THREE.Vector3(x1 - x, y[1] - y[0], z1 - z0)).normalize();
      if (n.z * s < 0) n.negate();
      pos.push(x, y[0], z0, x1, y[1], z1); nor.push(n.x, n.y, n.z, n.x, n.y, n.z); uv.push(u0 + (x - cols[0][0]) / w, 0, u0 + (x - cols[0][0]) / w, 1);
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
  c.width = w * COLS; c.height = kind === 'auto' ? HIGH : h * ROWS;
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
  if (kind === 'auto') lettering(g, c.width);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** The number a vehicle at (x, z) has, and the size of its instance that says so once it is somewhere else. */
export const plateOf = (x: number, z: number): number => { const n = COLS * ROWS; return (((Math.floor(x * 4 + 0.5) * 37 + Math.floor(z * 4 + 0.5) * 101) % n) + n) % n; };
export const plateScale = (plate: number): number => 1 + (plate + 1) * PLATE_STEP;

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
      const auto = s[0] === 'auto';
      const m = new THREE.MeshStandardMaterial({ transparent: auto, alphaTest: auto ? 0.3 : 0, map: printed(s[0]), roughness: 0.42, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
      m.name = `plates_${s[0]}`;
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_INSTANCING
  vec2 pq = floor( instanceMatrix[3].xz * 4.0 + 0.5 );
  float pid = mod( pq.x * 37.0 + pq.y * 101.0, ${(COLS * ROWS).toFixed(1)} ), pk = floor( ( length( instanceMatrix[0].xyz ) - 1.0 ) / ${PLATE_STEP} + 0.5 );
  if ( pk > 0.5 && pk < ${(COLS * ROWS + 0.5).toFixed(1)} ) pid = pk - 1.0; // (one that moves about keeps its number: plateScale)
  ${auto ? `if ( uv.x > 1.5 ) { // lettering: one row each
    float pr = mod( pid, ${LETTERS.length.toFixed(1)} ), pf = step( 3.5, uv.x );
    float py = ${(ROWS * ROW).toFixed(1)} + mix( ${BACK.toFixed(1)} * pr, ${(LETTERS.length * BACK).toFixed(1)} + ${FRONT.toFixed(1)} * pr, pf ), ph = mix( ${BACK.toFixed(1)}, ${FRONT.toFixed(1)}, pf );
    vMapUv = vec2( uv.x - 2.0 - 2.0 * pf, 1.0 - ( py + ( 1.0 - uv.y ) * ph ) / ${HIGH.toFixed(1)} );
  } else ` : ''}{
    vec2 pc = ( uv + vec2( mod( pid, ${COLS.toFixed(1)} ), floor( pid / ${COLS.toFixed(1)} ) ) ) / vec2( ${COLS.toFixed(1)}, ${ROWS.toFixed(1)} );
    vMapUv = vec2( pc.x, 1.0 - ( 1.0 - pc.y ) * ${(auto ? (ROWS * ROW) / HIGH : 1).toFixed(6)} );
  }
#endif`);
        // plates throw a torch back, lettering does not
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_SPOT_LIGHTS > 0
  { IncidentLight torch; getSpotLightInfo( spotLights[ 0 ], geometryPosition, torch );
    if ( torch.visible${auto ? ` && vMapUv.y > ${(1 - (ROWS * ROW) / HIGH).toFixed(4)}` : ''} ) totalEmissiveRadiance += diffuseColor.rgb * ( 1.0 - exp( - 0.7 * max( torch.color.r, 0.0 ) ) ) * 0.7 * smoothstep( 0.1, 0.6, dot( normal, geometryViewDir ) ); }
#endif`);
        injectWorldLighting(sh);
      };
      m.customProgramCacheKey = () => `plates_v4_${auto}`;
      mats.set(s[0], mat = m);
    }
    p = { geo: sheetGeo(s[1], s[2]), mat };
  }
  cache.set(name, p);
  return p;
}
