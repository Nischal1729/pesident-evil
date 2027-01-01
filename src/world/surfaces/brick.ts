import * as THREE from 'three';
import { injectWorldLighting } from '../materials';

/**
 * Facing brick indoors (the GJB food hall): running bond of 228 × 73 mm bricks with 12 mm joints raked out deep, so the joints
 * read as shadow lines. One drawn tile of 4 × 12 bricks, UVs in metres; the vertex colour is the brick's albedo.
 */
const W = 0.96, H = 1.02, NX = 4, NY = 12, S = 512;
const rnd = (a: number, b: number, c = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
/** smooth tiling noise, `n` cells per tile */
function noise(u: number, v: number, n: number, k: number): number {
  const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  const r = (p: number, q: number) => rnd((p + n) % n, (q + n) % n, k);
  return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b;
}

let maps: { map: THREE.DataTexture; normal: THREE.DataTexture } | null = null;
function bake(): { map: THREE.DataTexture; normal: THREE.DataTexture } {
  if (maps) return maps;
  const h = new Float32Array(S * S), map = new Uint8Array(S * S * 4), nor = new Uint8Array(S * S * 4);
  const jx = 0.012 / (W / NX) / 2, jy = 0.012 / (H / NY) / 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x + 0.5) / S, v = (y + 0.5) / S, row = Math.floor(v * NY), q = u * NX + (row % 2) * 0.5, cx = Math.floor(q) % NX;
    const fx = q - Math.floor(q), fy = v * NY - row, rough = noise(u, v, 64, 3) * 0.6 + noise(u, v, 128, 4) * 0.4;
    const ex = (Math.min(fx, 1 - fx) - jx) * (W / NX), ey = (Math.min(fy, 1 - fy) - jy) * (H / NY); // metres inside the brick's edge
    const e = Math.min(ex, ey) + (rough - 0.5) * 0.004, b = Math.min(1, Math.max(0, e / 0.005 + 0.5)), i = y * S + x;
    h[i] = b * (1 + (rough - 0.5) * 0.22 + (noise(u, v, 24, 5) - 0.5) * 0.2);
    const tone = 0.84 + 0.3 * rnd(cx, row, 1), spot = noise(u, v, 40, 6), dark = spot > 0.8 ? 1 - (spot - 0.8) * 1.6 : 1, t = tone * dark * (0.9 + 0.2 * rough), red = 1 + (rnd(cx, row, 2) - 0.5) * 0.14;
    const m = [0.3 + 0.08 * rough, 0.34 + 0.08 * rough, 0.4 + 0.1 * rough]; // joint: cement in the brick's own shadow
    [t * red, t, t * (2 - red)].forEach((c, k) => { map[i * 4 + k] = Math.round(Math.min(1, (m[k] + (c - m[k]) * b) * 0.86) * 255); });
    map[i * 4 + 3] = 255;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const at = (p: number, q: number) => h[((q + S) % S) * S + ((p + S) % S)], dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
    nor[i] = Math.round((-dx / l * 0.5 + 0.5) * 255); nor[i + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255); nor[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255); nor[i + 3] = 255;
  }
  const tex = (d: Uint8Array) => {
    const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / W, 1 / H);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  };
  return (maps = { map: tex(map), normal: tex(nor) });
}

export function brickMaterial(): THREE.MeshStandardMaterial {
  const { map, normal } = bake(), m = new THREE.MeshStandardMaterial({ map, normalMap: normal, vertexColors: true, roughness: 0.88, metalness: 0, color: new THREE.Color(1.16, 1.16, 1.16) });
  m.onBeforeCompile = (shader) => injectWorldLighting(shader);
  m.customProgramCacheKey = () => 'kit_brick';
  return m;
}
