import * as THREE from 'three';
import { rng } from '../geom';

/**
 * Shared inputs of the weathered-surface materials (ground.ts, walls, decals):
 *   uSfGrain   asphalt grain (R luminance, GB normal xy)            public/textures/surf/asphalt.jpg
 *   uSfConc    cast concrete / plaster grain (same packing)         public/textures/surf/concrete.jpg
 *   uSfGrunge  R crack network, G mottled stain, B scuffs           public/textures/surf/grunge.jpg
 *   uSfNoise   tiling fbm noise, 4 independent channels with a flat histogram (a threshold t covers a share 1 − t)
 *   uSfSite    campus map: R dirt along kerbs and walls, G leaf litter under trees, B lawn (blurred), A roofed-over
 * The textures are packed by tools/surfaces/*.py; the noise and the site map are generated at load.
 */
const flat = (r: number, g: number, b: number, a = 255): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
  t.needsUpdate = true;
  return t;
};

export const surfUniforms = {
  uSfGrain: { value: flat(128, 128, 128) as THREE.Texture },
  uSfConc: { value: flat(128, 128, 128) as THREE.Texture },
  uSfGrunge: { value: flat(0, 128, 0) as THREE.Texture },
  /** Walls: R run-off streaks from the top edge, G damp / splash from the bottom edge, B dust with drip marks. */
  uSfWall: { value: flat(0, 0, 128) as THREE.Texture },
  /** Timber, ratios (0.5 = mean), grain along v: R knotty pine boards 1.8 m, G veneer, B parquet strips (tools/surfaces/build_wood_granite.py). */
  uSfWood: { value: flat(128, 128, 128) as THREE.Texture },
  /** Granite, ratios: R black and white crystals, G finer and calmer, B veins of white marble (same script). */
  uSfChips: { value: flat(128, 128, 128) as THREE.Texture },
  uSfNoise: { value: null as THREE.Texture | null },
  uSfSite: { value: flat(0, 0, 0, 0) as THREE.Texture },
  /** minX, minZ, 1 / sizeX, 1 / sizeZ of the site map in world metres. */
  uSfSiteB: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** Same area for vertex shaders: R lawn cover (paths cut out), G ground height (0 … 3.4 m), B weeds along edges, A roofed. */
  uSfPlace: { value: flat(0, 0, 0, 0) as THREE.Texture },
  /** Turf and leafy ground under trees. */
  uSfTurf: { value: flat(108, 113, 53) as THREE.Texture },
  uSfLeafy: { value: flat(141, 122, 92) as THREE.Texture },
  /** Random per-tile tilt (xy) and value (z); mips fade to flat. */
  uSfTilt: { value: null as THREE.Texture | null },
};

/** Tiling value-noise fbm, equalised to a flat histogram. */
function fbmChannel(S: number, base: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(S * S);
  const r = rng(seed);
  let amp = 1;
  for (let o = 0; o < octaves; o++) {
    const n = base << o;
    if (n > S) break;
    const lat = new Float32Array(n * n);
    for (let i = 0; i < lat.length; i++) lat[i] = r();
    const k = n / S;
    for (let y = 0; y < S; y++) {
      const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      const ya = (y0 % n) * n, yb = ((y0 + 1) % n) * n;
      for (let x = 0; x < S; x++) {
        const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % n, xb = (x0 + 1) % n;
        const a = lat[ya + xa] + (lat[ya + xb] - lat[ya + xa]) * sx, b = lat[yb + xa] + (lat[yb + xb] - lat[yb + xa]) * sx;
        out[y * S + x] += (a + (b - a) * sy) * amp;
      }
    }
    amp *= 0.5;
  }
  // histogram equalisation through a sorted sample
  const sample = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) sample[i] = out[(i * 2654435761) % out.length >>> 0];
  sample.sort();
  for (let i = 0; i < out.length; i++) {
    let lo = 0, hi = 4095;
    const v = out[i];
    while (lo < hi) { const m = (lo + hi) >> 1; if (sample[m] < v) lo = m + 1; else hi = m; }
    out[i] = lo / 4095;
  }
  return out;
}

function mipTex(data: Uint8Array, w: number, h: number, aniso: number): THREE.DataTexture {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** Build the generated inputs once (noise, tilt). */
export function initSurfaceInputs(): void {
  if (surfUniforms.uSfNoise.value) return;
  const S = 256, ch = [fbmChannel(S, 8, 5, 11), fbmChannel(S, 8, 5, 23), fbmChannel(S, 16, 4, 37), fbmChannel(S, 4, 6, 53)];
  const d = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 4; c++) d[i * 4 + c] = Math.round(ch[c][i] * 255);
  surfUniforms.uSfNoise.value = mipTex(d, S, S, 4);
  const T = 128, r = rng(4711), td = new Uint8Array(T * T * 4);
  for (let i = 0; i < T * T; i++) {
    const a = r() * Math.PI * 2, m = Math.pow(r(), 1.6) * 127;
    td[i * 4] = 128 + Math.cos(a) * m; td[i * 4 + 1] = 128 + Math.sin(a) * m; td[i * 4 + 2] = r() * 255; td[i * 4 + 3] = 255;
  }
  surfUniforms.uSfTilt.value = mipTex(td, T, T, 8);
}

/** One texel per paver: colours drawn by `pick(ix, iy, r)`; sampled at the paver centre with explicit gradients. */
export function tileColourMap(n: number, seed: number, pick: (x: number, y: number, r: () => number) => THREE.Color): THREE.DataTexture {
  const r = rng(seed), d = new Uint8Array(n * n * 4);
  const c = new THREE.Color();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    c.copy(pick(x, y, r)).convertLinearToSRGB();
    const i = (y * n + x) * 4;
    d[i] = Math.round(Math.min(1, c.r) * 255); d[i + 1] = Math.round(Math.min(1, c.g) * 255); d[i + 2] = Math.round(Math.min(1, c.b) * 255); d[i + 3] = 255;
  }
  const t = mipTex(d, n, n, 8);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** GLSL shared by every weathered surface. */
export const SURF_PARS = /* glsl */ `
uniform sampler2D uSfGrain; uniform sampler2D uSfConc; uniform sampler2D uSfGrunge; uniform sampler2D uSfNoise; uniform sampler2D uSfTilt;
uniform sampler2D uSfSite; uniform vec4 uSfSiteB;
float sfHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec4 sfHash4(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
// share of the pixel (width w) covered by a line of half-width h at distance d (box filter); fades to the mean coverage
float sfLine(float d, float h, float w) { return clamp((h - d) / max(w, 1e-5) + 0.5, 0.0, 1.0); }
/** Scattered fallen leaves: one leaf per hashed cell of size s. Returns colour + coverage; slope goes to \`g\`. */
vec4 sfLeaf(vec2 p, float s, float dens, float px, inout vec2 g) {
  vec2 q = p / s, c = floor(q), f = fract(q) - 0.5;
  vec4 h = sfHash4(c + s * 71.0);
  float on = step(h.x, dens);
  f -= (h.yz - 0.5) * 0.42;
  float a = h.w * 6.2831853, cs = cos(a), sn = sin(a);
  f = vec2(cs * f.x + sn * f.y, cs * f.y - sn * f.x);
  float l = 0.27 + 0.12 * h.y, x = f.x / l;
  float d = abs(f.y + 0.05 * x * x) - (0.09 + 0.06 * h.z) * max(1.0 - x * x, 0.0) * (1.0 - 0.35 * x);
  float w = px / s;
  float cov = clamp(0.5 - d / max(w, 0.02), 0.0, 1.0) * on;
  float mean = dens * 0.055;
  cov = mix(cov, mean, smoothstep(0.25, 0.9, w));
  float k = fract(h.w * 7.31 + h.x * 3.7);
  vec3 col = k < 0.5 ? mix(vec3(0.17, 0.095, 0.038), vec3(0.27, 0.165, 0.06), h.y) : (k < 0.8 ? mix(vec3(0.33, 0.235, 0.06), vec3(0.24, 0.2, 0.055), h.z) : vec3(0.1, 0.055, 0.03));
  col *= 0.75 + 0.5 * smoothstep(0.0, 0.03, abs(f.y));
  g += vec2(cs, sn) * f.y * 2.2 * cov * (1.0 - smoothstep(0.1, 0.4, w));
  return vec4(col, cov);
}
`;

/** Shared by the lawn ground and the instanced blades, so both carry the same colour at the same spot. */
export const GRASS_TONE = /* glsl */ `
// rgb: turf colour at world xz; a: how thin the turf is (0 dense … 1 bare)
vec4 sfGrass(vec2 w, float litter, float edge) {
  vec4 a = textureLod(uSfNoise, w / 47.0, 0.0), b = textureLod(uSfNoise, w.yx / 11.3 + 0.21, 1.0);
  float dry = smoothstep(0.45, 0.95, a.r * 0.5 + b.g * 0.35 + b.b * 0.15);
  float lush = smoothstep(0.55, 0.95, a.b * 0.6 + b.a * 0.4);
  vec3 c = mix(vec3(0.108, 0.158, 0.036), vec3(0.235, 0.205, 0.08), dry * 0.7);
  c = mix(c, vec3(0.062, 0.125, 0.024), lush * 0.75);
  float thin = smoothstep(0.72, 0.98, b.r * 0.55 + a.g * 0.45) * 0.8;
  thin = max(thin, clamp(litter * 1.15 - 0.3 + (b.b - 0.5) * 0.7, 0.0, 0.85));
  thin = max(thin, edge * smoothstep(0.3, 0.8, b.r) * 0.8);
  return vec4(c * (0.85 + 0.3 * b.a), thin);
}
`;
