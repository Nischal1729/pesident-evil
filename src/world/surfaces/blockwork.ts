import * as THREE from 'three';
import { injectWorldLighting } from '../materials';

/**
 * Painted concrete blockwork (GJB's sports hall): running bond of 400 × 200 mm blocks under several coats of satin white, the joints
 * struck back about 6 mm and half filled with paint, so they read as thin soft lines. Seen close in SmHnHHxbpaE 17:41, whole walls in
 * tour 7:51. UVs count half metres like the kit's 'white' boxes (uv 0.5), so a wall changes from one to the other by its key alone.
 */
const W = 1.6, H = 0.8, NX = 4, NY = 4, SX = 1024, SY = 512;
const rnd = (a: number, b: number, c = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(u: number, v: number, n: number, m: number, k: number): number {
  const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), r = (p: number, q: number) => rnd((p + n) % n, (q + m) % m, k);
  return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b;
}

let maps: { map: THREE.DataTexture; normal: THREE.DataTexture } | null = null;
function bake(): { map: THREE.DataTexture; normal: THREE.DataTexture } {
  if (maps) return maps;
  const h = new Float32Array(SX * SY), map = new Uint8Array(SX * SY * 4), nor = new Uint8Array(SX * SY * 4);
  for (let y = 0; y < SY; y++) for (let x = 0; x < SX; x++) {
    const u = (x + 0.5) / SX, v = (y + 0.5) / SY, row = Math.floor(v * NY), q = u * NX + (row % 2) * 0.5, cx = Math.floor(q) % NX, fx = q - Math.floor(q), fy = v * NY - row;
    const fine = noise(u, v, 256, 128, 3) * 0.55 + noise(u, v, 96, 48, 4) * 0.45, wave = noise(u, v, 24, 12, 5);
    const ex = Math.min(fx, 1 - fx) * (W / NX), ey = Math.min(fy, 1 - fy) * (H / NY), e = Math.min(ex, ey * 1.05) + (fine - 0.5) * 0.0016, b = Math.min(1, Math.max(0, (e - 0.0022) / 0.0055)), s = b * b * (3 - 2 * b), i = y * SX + x;
    h[i] = s * (1 + (rnd(cx, row, 8) - 0.5) * 0.25) + (fine - 0.5) * 0.1 + (wave - 0.5) * 0.18;
    const t = (0.975 + 0.035 * (rnd(cx, row, 1) - 0.5) + 0.03 * (wave - 0.5) + 0.02 * (fine - 0.5)) * (0.66 + 0.34 * s), under = fy > 0.5 && ey < 0.016 ? 0.965 : 1; // (a little shade under the arris above the joint)
    for (let k = 0; k < 3; k++) map[i * 4 + k] = Math.round(Math.min(1, t * under * (1 - 0.012 * k * (1 - s))) * 255); map[i * 4 + 3] = 255;
  }
  for (let y = 0; y < SY; y++) for (let x = 0; x < SX; x++) {
    const at = (p: number, q: number) => h[((q + SY) % SY) * SX + ((p + SX) % SX)], dx = (at(x + 1, y) - at(x - 1, y)) * 1.7, dy = (at(x, y + 1) - at(x, y - 1)) * 1.7, l = Math.hypot(dx, dy, 1), i = (y * SX + x) * 4;
    nor[i] = Math.round((-dx / l * 0.5 + 0.5) * 255); nor[i + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255); nor[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255); nor[i + 3] = 255;
  }
  const tex = (d: Uint8Array) => {
    const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, SX, SY); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2 / W, 2 / H);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  };
  return (maps = { map: tex(map), normal: tex(nor) });
}

export function blockworkMaterial(): THREE.MeshStandardMaterial {
  const { map, normal } = bake(), m = new THREE.MeshStandardMaterial({ map, normalMap: normal, vertexColors: true, roughness: 0.62, metalness: 0 });
  m.onBeforeCompile = (shader) => injectWorldLighting(shader);
  m.customProgramCacheKey = () => 'kit_blockwork';
  return m;
}
