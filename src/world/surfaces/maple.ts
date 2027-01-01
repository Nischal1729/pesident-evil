import * as THREE from 'three';
import { injectWorldLighting } from '../materials';

/**
 * Maple floor of the sports hall (2025 tour 7:46–7:56): strips 65 mm wide laid across the hall, glued up from short pieces of 20–70 cm in
 * tones from cream to honey, a few brown ones among them, under a satin lacquer. One drawn tile, UVs in metres with u along the strips.
 */
const W = 6, N = 48, H = N * 0.065, S = 1024;
const rnd = (a: number, b: number, c = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const TONES = [[241, 217, 158], [235, 205, 138], [230, 197, 128], [238, 211, 149], [222, 187, 117], [210, 172, 103]].map((c) => c.map((v) => v / 255));

let tex: THREE.DataTexture | null = null;
function bake(): THREE.DataTexture {
  if (tex) return tex;
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < N; i++) {
    const ends: number[] = [], o = W * rnd(i, 4.1); let s = 0; while (s < W - 0.25) { const l = 0.2 + 0.5 * rnd(i, ends.length, 2); s += l; ends.push(s); } const k = W / s;
    for (let px = 0; px < S; px++) {
      const x = (((px + 0.5) / S) * W - o + W) % W, j = ends.findIndex((e) => x < e * k), q = i * 31 + j, t = rnd(q, 1.7), c = TONES[t < 0.26 ? 0 : t < 0.5 ? 1 : t < 0.7 ? 2 : t < 0.86 ? 3 : t < 0.96 ? 4 : 5], seam = Math.min(Math.abs(x - (ends[j - 1] ?? 0) * k), Math.abs(x - ends[j] * k)) < 0.0035 ? 0.84 : 1;
      for (let py = Math.floor((i * S) / N); py < Math.floor(((i + 1) * S) / N); py++) {
        const v = (((py + 0.5) / S) * N) % 1, joint = v < 0.05 ? 0.86 : 1, grain = 0.965 + 0.05 * rnd(Math.floor(x * 9 + q), Math.floor(v * 11), 5) + 0.02 * Math.sin(v * 21 + q * 3 + Math.sin(x * 5 + q)), m = (0.96 + 0.08 * rnd(q, 8.2)) * grain * Math.min(seam, joint), a = (py * S + px) * 4;
        for (let e = 0; e < 3; e++) d[a + e] = Math.round(Math.min(1, c[e] * m) * 255); d[a + 3] = 255;
      }
    }
  }
  tex = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, S, S); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1 / W, 1 / H); tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true;
  return tex;
}

export function mapleMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: bake(), vertexColors: true, roughness: 0.3, metalness: 0, envMapIntensity: 0.6 });
  m.onBeforeCompile = (shader) => injectWorldLighting(shader);
  m.customProgramCacheKey = () => 'kit_maple';
  return m;
}
