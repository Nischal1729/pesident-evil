import * as THREE from 'three';
import { injectWorldLighting } from '../materials';

/**
 * Coursed split stone of the garden's walls on PES University Rd (2025 tour 6:36–6:42): flat grey and brown-grey stones 7–13 cm high and
 * 20–70 cm long with a broken face, close joints that lie in shadow. One drawn tile of twelve courses with its own relief, UVs in metres; the
 * vertex colour tints it (white = the stone as filmed in the shade).
 */
const W = 2.8, H = 1.2, SX = 1024, SY = 448;
const rnd = (a: number, b: number, c = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise(u: number, v: number, n: number, m: number, k: number): number {
  const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), r = (p: number, q: number) => rnd((p + n) % n, (q + m) % m, k);
  return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b;
}
/** courses: [from, to] in metres with the joints between their stones */
function courses(): { y0: number; y1: number; x: number[] }[] {
  const raw = Array.from({ length: 12 }, (_, i) => 0.08 + 0.065 * rnd(i, 3.1)), k = H / raw.reduce((a, b) => a + b, 0), out: { y0: number; y1: number; x: number[] }[] = [];
  let y = 0;
  raw.forEach((h, i) => {
    const w: number[] = []; let s = 0; for (let j = 0; s < W - 0.2; j++) { const l = 0.2 + 0.48 * rnd(i, j, 7) ** 1.4; w.push(l); s += l; }
    const q = W / s, o = W * rnd(i, 9.7); let x = o; out.push({ y0: y, y1: (y += h * k), x: w.map((l) => { const at = x; x += l * q; return at; }) });
  });
  return out;
}

let maps: { map: THREE.DataTexture; normal: THREE.DataTexture } | null = null;
function bake(): { map: THREE.DataTexture; normal: THREE.DataTexture } {
  if (maps) return maps;
  const C = courses(), h = new Float32Array(SX * SY), map = new Uint8Array(SX * SY * 4), nor = new Uint8Array(SX * SY * 4);
  for (let py = 0; py < SY; py++) {
    const v = (py + 0.5) / SY, y = v * H;
    for (let px = 0; px < SX; px++) {
      const u = (px + 0.5) / SX, big = noise(u, v, 28, 14, 1), mid = noise(u, v, 90, 44, 2), fine = noise(u, v, 300, 130, 3);
      // the joints wander a little
      const yy = (y + (noise(u, v, 34, 6, 4) - 0.5) * 0.012 + H) % H, xx = u * W + (noise(u, v, 12, 40, 5) - 0.5) * 0.014, r = C.findIndex((c) => yy >= c.y0 && yy < c.y1), c = C[r < 0 ? 0 : r];
      let k = 0, x0 = 0, x1 = 1; const n = c.x.length, e = (i: number) => (i < n ? c.x[i] : c.x[0] + W); for (const t of [xx, xx + W]) for (let i = 0; i < n; i++) if (t >= e(i) && t < e(i + 1)) { k = i; x0 = t - e(i); x1 = e(i + 1) - t; }
      const ed = Math.min(x0, x1, yy - c.y0, c.y1 - yy) + (mid - 0.5) * 0.008 + (fine - 0.5) * 0.004, s = Math.min(1, Math.max(0, (ed - 0.0025) / 0.011)), b = s * s * (3 - 2 * s), q = r * 13 + k;
      // broken face: a plane of its own, a few flat scars, grain
      const tilt = (rnd(q, 1) - 0.5) * (x0 - x1) * 0.035 + (rnd(q, 2) - 0.5) * (2 * yy - c.y0 - c.y1) * 0.16, scar = Math.round((big * 0.7 + mid * 0.3) * 5) / 5, i = py * SX + px;
      h[i] = b * (0.021 + 0.01 * rnd(q, 3) + tilt + scar * 0.012 + mid * 0.005) + fine * 0.0022;
      const g = (0.76 + 0.4 * rnd(q, 4)) * (0.86 + 0.16 * mid + 0.16 * fine) * (0.94 + 0.12 * scar), warm = rnd(q, 5), dirt = 0.12 + 0.08 * fine, rust = warm > 0.93 ? 1 : 0;
      const st = [0.165 + 0.03 * warm + 0.03 * rust, 0.158 + 0.018 * warm + 0.008 * rust, 0.152 + 0.002 * warm - 0.012 * rust];
      for (let m = 0; m < 3; m++) { const t = st[m] * g * b + dirt * [0.3, 0.27, 0.24][m] * (1 - b); map[i * 4 + m] = Math.round(Math.min(1, t) ** (1 / 2.2) * 255); } map[i * 4 + 3] = 255;
    }
  }
  const px = W / SX;
  for (let y = 0; y < SY; y++) for (let x = 0; x < SX; x++) {
    const at = (p: number, q: number) => h[((q + SY) % SY) * SX + ((p + SX) % SX)], dx = (at(x + 1, y) - at(x - 1, y)) / (2 * px), dy = (at(x, y + 1) - at(x, y - 1)) / (2 * px), l = Math.hypot(dx, dy, 1), i = (y * SX + x) * 4;
    nor[i] = Math.round((-dx / l * 0.5 + 0.5) * 255); nor[i + 1] = Math.round((-dy / l * 0.5 + 0.5) * 255); nor[i + 2] = Math.round((1 / l * 0.5 + 0.5) * 255); nor[i + 3] = 255;
  }
  const tex = (d: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, SX, SY); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / W, 1 / H); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  };
  return (maps = { map: tex(map, true), normal: tex(nor, false) });
}

export function coursedMaterial(): THREE.MeshStandardMaterial {
  const { map, normal } = bake(), m = new THREE.MeshStandardMaterial({ map, normalMap: normal, vertexColors: true, roughness: 0.93, metalness: 0 });
  m.onBeforeCompile = (shader) => injectWorldLighting(shader);
  m.customProgramCacheKey = () => 'kit_coursed';
  return m;
}
