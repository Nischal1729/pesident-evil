import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { rng } from './geom';
import { surfUniforms } from './surfaces/common';
import { setFacadeRender } from './surfaces/facade';

const blackTex = new THREE.DataTexture(new Uint8Array([0, 128, 128, 255]), 1, 1);
blackTex.needsUpdate = true;

/** Shared uniforms driven by time of day (Sky sets uNight) and by the street-lamp light map. */
export const worldUniforms = {
  uNight: { value: 0 }, // 0 day … 1 full night (window lights, lamps)
  uTime: { value: 0 },
  uWind: { value: 1 },
  /** Street-lamp light map (R = sqrt irradiance, GB = direction to the lamps); see setLampLights(). */
  uLampMap: { value: blackTex as THREE.Texture },
  /** minX, minZ, 1/sizeX, 1/sizeZ of the lamp map in world metres. */
  uLampBounds: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** Overall street-lamp strength (the night ramp is applied in the shader from uNight). */
  uLampI: { value: 1 },
  uLampColor: { value: new THREE.Color(1.0, 0.83, 0.62) },
  /** 0 = dry (default, sunny) … 1 = soaked monsoon look (darker, glossy ground, puddles). */
  uWet: { value: 0 },
  /** Cloud shadows (set by Sky): the sky's cloud noise, cumulus coverage, direction to the light, on/off. */
  uCloudTex: { value: blackTex as THREE.Texture },
  uCloudCov: { value: 0 },
  uCloudDir: { value: new THREE.Vector3(0, 1, 0) },
  uCloudOn: { value: 0 },
};

export interface PBRSet { map: THREE.Texture | null; normalMap: THREE.Texture | null; arm: THREE.Texture | null }

/** World material detail level (QualityProfile.materialDetail): 0 low, 1 medium, 2 high. Set by Engine. */
let materialDetail = 2;
export function setMaterialDetail(level: number): void { materialDetail = Math.max(0, Math.min(2, Math.round(level))); }
export function getMaterialDetail(): number { return materialDetail; }

// optional monsoon look for testing / screenshots: ?wet=1 (or 0..1)
try {
  const wet = new URLSearchParams(location.search).get('wet');
  if (wet !== null) worldUniforms.uWet.value = Math.max(0, Math.min(1, wet === '' ? 0.8 : Number(wet) || 0.8));
} catch { /* no location (workers / tests) */ }

// -------------------------------------------------------------------------------------------------
// World lighting: street-lamp light map + optional wet ground, injected into every lit world material
// -------------------------------------------------------------------------------------------------

const WL_PARS = /* glsl */ `
uniform sampler2D uLampMap; uniform vec4 uLampBounds; uniform float uLampI; uniform vec3 uLampColor;
uniform float uWet; uniform float uWlNight;
uniform sampler2D uCloudTex; uniform float uCloudCov; uniform vec3 uCloudDir; uniform float uCloudOn; uniform float uWlTime;
// shadow of the sky's cumulus layer (same field as Sky.ts coverageAt(): km coordinates, wind drift, coverage threshold)
float wlCloudShadow(vec3 p) {
  if (uCloudOn < 0.5 || uCloudDir.y < 0.06) return 1.0;
  float t = (2200.0 - p.y) / uCloudDir.y;
  vec2 q = (p.xz + uCloudDir.xz * t) * 0.001 + vec2(0.016, 0.006) * uWlTime;
  float shape = texture2D(uCloudTex, q * 0.055).r * 0.6 + texture2D(uCloudTex, q * 0.15 + 0.37).g * 0.4;
  float thr = mix(0.78, 0.36, uCloudCov);
  float d = clamp((shape - thr) / (1.0 - thr) * 1.6, 0.0, 1.0);
  float ero = texture2D(uCloudTex, q * 0.42).b * 0.26;   // the clouds' eroded edges → dappled shadow borders
  d = clamp((d - ero) / (1.0 - ero), 0.0, 1.0);
  return 1.0 - smoothstep(0.02, 0.4, d) * 0.7;
}
float wlHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wlNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wlHash(i), wlHash(i + vec2(1, 0)), f.x), mix(wlHash(i + vec2(0, 1)), wlHash(i + vec2(1, 1)), f.x), f.y); }
vec3 wlWorldPos() { return ((vec4(-vViewPosition, 1.0) - viewMatrix[3]) * viewMatrix).xyz; }
// irradiance from the street lamps (pre-baked 2D light map; walls use the stored lamp direction)
vec3 wlLamp(vec3 p, vec3 n) {
  float ramp = smoothstep(0.3, 0.75, uWlNight) * uLampI;
  if (ramp <= 0.0) return vec3(0.0);
  vec4 s = texture2D(uLampMap, (p.xz - uLampBounds.xy) * uLampBounds.zw);
  float e = s.r * s.r * 2.0;
  vec2 dir = s.gb * 2.0 - 1.0;
  float side = 1.0 - abs(n.y);
  float facing = max(n.y, 0.0) + side * (0.15 + 0.6 * max(dot(n.xz, dir), 0.0));
  float hf = 1.0 - smoothstep(2.5, 10.0, p.y);
  return uLampColor * (ramp * 5.2 * e * facing * hf);
}`;

const WL_WET = /* glsl */ `
if (uWet > 0.001) {
  vec3 wlP = wlWorldPos();
  vec3 wlN = transformNormalByInverseViewMatrix(normal, viewMatrix);
  float wlFlat = smoothstep(0.6, 0.92, wlN.y) * (1.0 - smoothstep(0.35, 1.5, wlP.y));
  float wlNz = wlNoise(wlP.xz * 0.33) * 0.65 + wlNoise(wlP.xz * 1.37) * 0.35;
  float wlPud = smoothstep(0.6, 0.68, wlNz) * wlFlat * smoothstep(0.35, 0.85, uWet);
  float wlDamp = uWet * (0.8 * wlFlat + 0.3 * (1.0 - wlFlat));
  diffuseColor.rgb *= mix(1.0, 0.6, wlDamp) * mix(1.0, 0.85, wlPud);
  roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.35, wlDamp * wlFlat);
  roughnessFactor = mix(roughnessFactor, 0.02, wlPud);
  normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, wlPud));
}
`;

const WL_LAMP = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  irradiance += wlLamp(wlWorldPos(), transformNormalByInverseViewMatrix(geometryNormal, viewMatrix));
#endif
`;

/**
 * Adds street-lamp lighting (and the optional wet look) to a MeshStandard/Physical shader inside an
 * onBeforeCompile hook. Safe to call on shaders whose chunks were already edited: missing anchors are skipped.
 * Other modules with their own onBeforeCompile can call this at the end of their hook to get lamp light.
 */
export function injectWorldLighting(shader: THREE.WebGLProgramParametersWithUniforms): void {
  if (shader.fragmentShader.includes('wlLamp(')) return;
  if (!shader.fragmentShader.includes('#include <lights_fragment_end>')) return;
  Object.assign(shader.uniforms, {
    uLampMap: worldUniforms.uLampMap, uLampBounds: worldUniforms.uLampBounds, uLampI: worldUniforms.uLampI,
    uLampColor: worldUniforms.uLampColor, uWet: worldUniforms.uWet, uWlNight: worldUniforms.uNight,
    uCloudTex: worldUniforms.uCloudTex, uCloudCov: worldUniforms.uCloudCov, uCloudDir: worldUniforms.uCloudDir,
    uCloudOn: worldUniforms.uCloudOn, uWlTime: worldUniforms.uTime,
  });
  let fs = shader.fragmentShader;
  // cloud shadows dim the sun (directional light) only
  if (fs.includes('#include <lights_fragment_begin>')) {
    fs = fs.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
      'getDirectionalLightInfo( directionalLight, directLight );',
      'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= wlCloudShadow( wlWorldPos() );'));
  }
  fs = fs.replace('#include <common>', `#include <common>\n${WL_PARS}`);
  if (fs.includes('float roughnessFactor') && fs.includes('#include <emissivemap_fragment>')) fs = fs.replace('#include <emissivemap_fragment>', `${WL_WET}\n#include <emissivemap_fragment>`);
  fs = fs.replace('#include <lights_fragment_end>', `${WL_LAMP}\n#include <lights_fragment_end>`);
  shader.fragmentShader = fs;
}

let worldLightingInstalled = false;
/**
 * Installs injectWorldLighting as the default onBeforeCompile of every MeshStandardMaterial (and Physical),
 * so props, characters, trees without their own hook, etc. are lit by the street lamps at night.
 * Materials with their own hook replace it; the world builders in this file call injectWorldLighting themselves.
 */
export function installWorldLighting(): void {
  if (worldLightingInstalled) return;
  worldLightingInstalled = true;
  const proto = THREE.MeshStandardMaterial.prototype as THREE.MeshStandardMaterial;
  // (the default customProgramCacheKey is onBeforeCompile.toString(), so programs stay distinct per hook)
  proto.onBeforeCompile = function (shader: THREE.WebGLProgramParametersWithUniforms) { injectWorldLighting(shader); };
}
installWorldLighting();

/**
 * Street lamps → light map texture (0.5 m texels). `points` are the lamp heads (x, y = height, z).
 * Irradiance follows the cosine / inverse-square law of a point source at the head height, with a soft cutoff.
 */
let lampList: { x: number; y: number; z: number }[] = [];
/** Replace the street-lamp set (lamp heads: x, y = height, z) and rebuild the light map. */
export function setLampLights(points: { x: number; y: number; z: number }[]): void {
  lampList = points.map((p) => ({ x: p.x, y: p.y, z: p.z }));
  buildLampMap(lampList);
}
/** Add more light sources (e.g. prop lamps, wall lights) to the light map. */
export function addLampLights(points: { x: number; y: number; z: number }[]): void {
  lampList = lampList.concat(points.map((p) => ({ x: p.x, y: p.y, z: p.z })));
  buildLampMap(lampList);
}

function buildLampMap(points: { x: number; y: number; z: number }[], bounds = { minX: -140, minZ: -310, maxX: 280, maxZ: 170 }, texel = 0.5): void {
  const w = Math.ceil((bounds.maxX - bounds.minX) / texel), h = Math.ceil((bounds.maxZ - bounds.minZ) / texel);
  const E = new Float32Array(w * h), DX = new Float32Array(w * h), DZ = new Float32Array(w * h);
  const R = 16;
  for (const p of points) {
    const hh = Math.max(2.5, p.y);
    const s = hh * hh; // every lamp peaks at 1 under its head (a low wall light is as bright there as a pole light)
    const i0 = Math.max(0, Math.floor((p.x - R - bounds.minX) / texel)), i1 = Math.min(w - 1, Math.ceil((p.x + R - bounds.minX) / texel));
    const j0 = Math.max(0, Math.floor((p.z - R - bounds.minZ) / texel)), j1 = Math.min(h - 1, Math.ceil((p.z + R - bounds.minZ) / texel));
    for (let j = j0; j <= j1; j++) {
      const cz = bounds.minZ + (j + 0.5) * texel;
      for (let i = i0; i <= i1; i++) {
        const cx = bounds.minX + (i + 0.5) * texel;
        const dx = p.x - cx, dz = p.z - cz;
        const r2 = dx * dx + dz * dz;
        if (r2 > R * R) continue;
        const r = Math.sqrt(r2);
        const cut = 1 - THREE.MathUtils.smoothstep(r, R * 0.55, R);
        const e = Math.pow(s / (s + r2), 2.6) * cut; // ~cos^5 falloff (point source + cut-off optics), 1 at the foot
        const k = j * w + i;
        E[k] += e;
        DX[k] += (dx / (r + 0.3)) * e;
        DZ[k] += (dz / (r + 0.3)) * e;
      }
    }
  }
  const data = new Uint8Array(w * h * 4);
  for (let k = 0; k < w * h; k++) {
    const e = Math.min(1, E[k] * 0.5); // stores up to 2 overlapping lamps (decoded as r² * 2 in the shader)
    const l = Math.hypot(DX[k], DZ[k]) || 1;
    data[k * 4] = Math.round(Math.sqrt(e) * 255);
    data[k * 4 + 1] = Math.round((DX[k] / l * 0.5 + 0.5) * 255);
    data[k * 4 + 2] = Math.round((DZ[k] / l * 0.5 + 0.5) * 255);
    data[k * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  const old = worldUniforms.uLampMap.value;
  worldUniforms.uLampMap.value = tex;
  if (old !== blackTex) old.dispose();
  worldUniforms.uLampBounds.value.set(bounds.minX, bounds.minZ, 1 / (w * texel), 1 / (h * texel));
}

/** Mean linear RGB of a (loaded) sRGB colour texture, cached on userData. Used to normalise albedo. */
export function textureMeanRGB(tex: THREE.Texture | null, fallback = 0.45): [number, number, number] {
  if (!tex) return [fallback, fallback, fallback];
  if (Array.isArray(tex.userData.meanRGB)) return tex.userData.meanRGB as [number, number, number];
  let m: [number, number, number] = [fallback, fallback, fallback];
  try {
    const img = tex.image as CanvasImageSource & { width: number; height: number };
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const acc = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { acc[0] += lin(d[i]); acc[1] += lin(d[i + 1]); acc[2] += lin(d[i + 2]); }
    const n = d.length / 4;
    m = [acc[0] / n, acc[1] / n, acc[2] / n];
  } catch { /* image not readable: keep fallback */ }
  tex.userData.meanRGB = m;
  return m;
}

/** Mean linear luminance of a (loaded) sRGB colour texture. */
export function textureMean(tex: THREE.Texture | null, fallback = 0.45): number {
  const [r, g, b] = textureMeanRGB(tex, fallback);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Textured detail material for vertex-coloured kit geometry: the texture is normalised per channel so the vertex
 * colour is the real albedo and the texture only adds grain, plus a subtle world-space tone variation and lamp light.
 */
export function detailMaterial(set: PBRSet, o: { roughness: number; normalScale?: number; metalness?: number; macro?: number; roughVar?: number; key: string }): THREE.MeshStandardMaterial {
  const [r, g, b] = textureMeanRGB(set.map, 0.45);
  const m = new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap, vertexColors: true,
    color: new THREE.Color(1 / Math.max(r, 0.02), 1 / Math.max(g, 0.02), 1 / Math.max(b, 0.02)),
    roughness: o.roughness, metalness: o.metalness ?? 0,
  });
  if (set.normalMap) m.normalScale.setScalar(o.normalScale ?? 0.5);
  const macro = o.macro ?? 0.08, roughVar = o.roughVar ?? 0.15;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uDetMacro = { value: macro };
    shader.uniforms.uDetRough = { value: roughVar };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDetMacro; uniform float uDetRough; float detN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 dp = wlWorldPos();
  detN = wlNoise(dp.xz * 0.37 + dp.y * 0.21) * 0.6 + wlNoise(dp.xz * 1.9 - dp.y * 1.3) * 0.4;
  diffuseColor.rgb *= 1.0 + (detN - 0.5) * 2.0 * uDetMacro; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.0 + (detN - 0.5) * 2.0 * uDetRough), 0.02, 1.0);`);
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `detail_${o.key}`;
  return m;
}

/**
 * Injects world-space macro variation to break texture tiling on large surfaces.
 */
function addMacroVariation(mat: THREE.MeshStandardMaterial, strength: number, scale: number, tintB?: THREE.Color): void {
  const tint = tintB ?? new THREE.Color(0.82, 0.78, 0.72);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMacroStrength = { value: strength };
    shader.uniforms.uMacroScale = { value: scale };
    shader.uniforms.uMacroTint = { value: tint };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPosM;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldPosM = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWorldPosM;
uniform float uMacroStrength; uniform float uMacroScale; uniform vec3 uMacroTint;
float mhash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float mnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mhash(i),mhash(i+vec2(1,0)),f.x), mix(mhash(i+vec2(0,1)),mhash(i+vec2(1,1)),f.x), f.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{ vec2 wp = vWorldPosM.xz * uMacroScale;
  float n = mnoise(wp) * 0.6 + mnoise(wp * 3.7) * 0.3 + mnoise(wp * 11.0) * 0.1;
  diffuseColor.rgb *= mix(vec3(1.0), uMacroTint, smoothstep(0.35, 0.8, n) * uMacroStrength);
  diffuseColor.rgb *= 1.0 - (mnoise(wp * 23.0) - 0.5) * 0.12 * uMacroStrength; }`,
      );
    injectWorldLighting(shader);
  };
  mat.customProgramCacheKey = () => `macro_${strength}_${scale}_${mat.vertexColors ? 1 : 0}`;
}

export function pbrMaterial(set: PBRSet, opts: { color?: THREE.ColorRepresentation; roughness?: number; normalScale?: number; macro?: number; macroScale?: number; macroTint?: THREE.Color; metalness?: number; vertexColors?: boolean; map?: THREE.Texture | null } = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: opts.color ?? 0xffffff,
    map: opts.map !== undefined ? opts.map : set.map,
    normalMap: set.normalMap,
    roughnessMap: set.arm,
    metalnessMap: null,
    aoMap: set.arm,
    aoMapIntensity: 0.8,
    roughness: opts.roughness ?? 1,
    metalness: opts.metalness ?? 0,
    vertexColors: !!opts.vertexColors,
  });
  if (set.normalMap) m.normalScale.setScalar(opts.normalScale ?? 1);
  if (opts.macro) addMacroVariation(m, opts.macro, opts.macroScale ?? 0.05, opts.macroTint);
  return m;
}

// -------------------------------------------------------------------------------------------------
// Canvas textures
// -------------------------------------------------------------------------------------------------

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
function toTex(c: HTMLCanvasElement, opts: { srgb?: boolean; repeat?: boolean; aniso?: number } = {}): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opts.aniso ?? 8;
  return t;
}

export function signTexture(text: string, sub: string | undefined, color: string, width = 1024): THREE.CanvasTexture {
  const h = sub ? 256 : 160;
  const [c, g] = canvas(width, h);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = sub ? 110 : 120;
  g.font = `800 ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
  while (g.measureText(text).width > width * 0.95 && size > 20) { size -= 4; g.font = `800 ${size}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`; }
  g.fillText(text, width / 2, sub ? h * 0.36 : h / 2);
  if (sub) {
    let s2 = 58;
    g.font = `600 ${s2}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`;
    while (g.measureText(sub).width > width * 0.95 && s2 > 16) { s2 -= 2; g.font = `600 ${s2}px "Segoe UI", "Helvetica Neue", Arial, sans-serif`; }
    g.fillText(sub, width / 2, h * 0.78);
  }
  return toTex(c, { repeat: false });
}

/** Striped "barcode" pavers (600 x 300 mm, buff/grey, random charcoal runs). u runs along the path, v across. 6 m tile. */
export function barcodePaverTexture(): THREE.CanvasTexture {
  const S = 512, courses = 20, per = 10; // 20 courses of 0.3 m along u, 10 pavers of 0.6 m across v
  const [c, g] = canvas(S, S);
  const r = rng(515);
  const cw = S / courses, ph = S / per;
  const cols = ['#d9c4a4', '#d3bd9c', '#cdc9c1', '#c6c2ba', '#dcd0bc', '#a4a19c', '#b7b3ab'];
  g.fillStyle = '#8b877f'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < courses; i++) {
    const off = (i % 2) * ph * 0.5;
    const dark = r() < 0.22; // charcoal run a few pavers long
    const d0 = Math.floor(r() * per), dl = 2 + Math.floor(r() * 5);
    for (let k = -1; k < per; k++) {
      const y0 = k * ph + off;
      let col = cols[Math.floor(r() * cols.length)];
      const kk = (k + per) % per;
      if (dark && ((kk - d0 + per) % per) < dl) col = r() < 0.5 ? '#6e6e6c' : '#77756f';
      g.fillStyle = col;
      g.fillRect(i * cw + 1, y0 + 1, cw - 2, ph - 2);
      // subtle speckle
      for (let s = 0; s < 14; s++) { g.fillStyle = `rgba(0,0,0,${r() * 0.07})`; g.fillRect(i * cw + r() * cw, y0 + r() * ph, 2, 2); }
    }
  }
  return toTex(c);
}

/** Grey two-tone rectangular concrete pavers (300 x 150) with a darker border band. 6 m tile, laid along the path. */
export function greyPaverTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = canvas(S, S);
  const r = rng(616);
  g.fillStyle = '#8a8883'; g.fillRect(0, 0, S, S);
  const rows = 40, cols = 20; // 0.15 x 0.3 m over 6 m
  const rh = S / rows, cw = S / cols;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * cw * 0.5;
    for (let i = -1; i < cols; i++) {
      const band = j === 19 || j === 20;
      const v = band ? 150 + r() * 10 : (r() < 0.5 ? 178 : 188) + r() * 10;
      g.fillStyle = `rgb(${v},${v - 1},${v - 4})`;
      g.fillRect(i * cw + off + 0.8, j * rh + 0.8, cw - 1.6, rh - 1.6);
    }
  }
  return toTex(c);
}

/** Polished speckled granite (light grey, black + white specks), 2 m tile. Used with vertex colours for bands. */
export function speckleTexture(): THREE.CanvasTexture {
  const S = 512;
  const [c, g] = canvas(S, S);
  const r = rng(717);
  g.fillStyle = '#c9cac7'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 26000; i++) {
    const v = r();
    g.fillStyle = v < 0.45 ? `rgba(40,40,42,${0.35 + r() * 0.5})` : v < 0.8 ? `rgba(245,245,242,${0.4 + r() * 0.5})` : `rgba(150,140,130,${0.4 + r() * 0.4})`;
    const s = 1 + r() * 2.2;
    g.fillRect(r() * S, r() * S, s, s);
  }
  // slab joints (1 m)
  g.fillStyle = 'rgba(60,60,60,0.35)';
  for (let k = 0; k < 2; k++) { g.fillRect(k * S / 2, 0, 1.5, S); g.fillRect(0, k * S / 2, S, 1.5); }
  return toTex(c);
}

/** Alternating black & white kerb paint (0.5 m blocks): u = metres along kerb * 1 → one period per metre. */
export function kerbTexture(): THREE.CanvasTexture {
  // 1 m period along u (0.5 m black + 0.5 m white). v: 0 = foot of the road side, 0.5 = top face, 1 = foot of the far side
  const W = 256, H = 64;
  const [c, g] = canvas(W, H);
  const r = rng(929);
  g.fillStyle = '#1d1d1c'; g.fillRect(0, 0, W / 2, H);
  g.fillStyle = '#e9e7e0'; g.fillRect(W / 2, 0, W / 2, H);
  // paint wear, tyre scuffs and splashes
  for (let i = 0; i < 700; i++) {
    const x = r() * W, y = r() * H, white = x >= W / 2;
    g.fillStyle = white ? `rgba(70,64,56,${r() * 0.12})` : `rgba(150,146,140,${r() * 0.1})`;
    g.fillRect(x, y, 1 + r() * 5, 1 + r() * 2);
  }
  // grime creeping up from the road / soil at both feet, a little on the worn top face
  for (const [y0, dir] of [[0, 1], [H, -1]] as [number, number][]) {
    const grd = g.createLinearGradient(0, y0, 0, y0 + dir * H * 0.3);
    grd.addColorStop(0, 'rgba(58,50,42,0.55)'); grd.addColorStop(1, 'rgba(58,50,42,0)');
    g.fillStyle = grd; g.fillRect(0, dir > 0 ? 0 : H * 0.7, W, H * 0.3);
  }
  g.fillStyle = 'rgba(90,84,76,0.12)'; g.fillRect(0, H * 0.45, W, H * 0.1);
  // block joints
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(W / 2 - 1, 0, 2, H); g.fillRect(W - 1, 0, 1, H); g.fillRect(0, 0, 1, H);
  return toTex(c, { aniso: 8 });
}

/** Corten panels (3 m) alternating with dark-green mesh panels with creepers. 6 m x 3.2 m tile (u, v in metres/6, /3.2). */
export function cortenTexture(): THREE.CanvasTexture {
  const W = 512, H = 256;
  const [c, g] = canvas(W, H);
  const r = rng(818);
  // corten panel
  const rust = g.createLinearGradient(0, 0, 0, H);
  rust.addColorStop(0, '#83432a'); rust.addColorStop(1, '#6d3420');
  g.fillStyle = rust; g.fillRect(0, 0, W / 2, H);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,18,10' : '160,90,50'},${r() * 0.12})`; g.fillRect(r() * W / 2, r() * H, 1 + r() * 3, 1 + r() * 6); }
  // leaf-shaped perforations
  g.fillStyle = '#231a14';
  for (let k = 0; k < 7; k++) {
    const cx = W / 4, cy = 40 + k * 28;
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 10, cy, 14, 4, s * 0.5, 0, Math.PI * 2); g.fill(); }
  }
  g.fillRect(W / 4 - 1, 30, 2, 200);
  // green mesh panel + creepers
  g.fillStyle = '#26382a'; g.fillRect(W / 2, 0, W / 2, H);
  g.strokeStyle = 'rgba(90,110,90,0.5)'; g.lineWidth = 1;
  for (let x = W / 2; x < W; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 6) { g.beginPath(); g.moveTo(W / 2, y); g.lineTo(W, y); g.stroke(); }
  for (let i = 0; i < 900; i++) {
    const x = W / 2 + r() * W / 2, y = H * (0.25 + 0.75 * Math.sqrt(r()));
    g.fillStyle = ['#2f5a28', '#3f7030', '#4f8036', '#26461f'][Math.floor(r() * 4)];
    g.beginPath(); g.ellipse(x, y, 3 + r() * 4, 2 + r() * 2, r() * 3, 0, Math.PI * 2); g.fill();
  }
  // frame lines
  g.fillStyle = '#2a211b'; g.fillRect(0, 0, 3, H); g.fillRect(W / 2 - 2, 0, 4, H); g.fillRect(0, 0, W, 3);
  return toTex(c);
}

/** Green scaffold safety net (semi-transparent mesh). */
export function netTexture(): THREE.CanvasTexture {
  const S = 128;
  const [c, g] = canvas(S, S);
  g.clearRect(0, 0, S, S);
  g.fillStyle = 'rgba(46,112,70,0.62)'; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'destination-out';
  for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x + 2, y + 2, 5, 5); }
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(28,80,48,0.9)';
  for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 2);
  return toTex(c, { aniso: 4 });
}

/** Ornamental fountain-grass tuft card (alpha). */
export function grassTuftTexture(): THREE.CanvasTexture {
  const W = 256, H = 256;
  const [c, g] = canvas(W, H);
  const r = rng(919);
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  for (let i = 0; i < 140; i++) {
    const bx = W / 2 + (r() - 0.5) * 60;
    const ang = (r() - 0.5) * 1.5;
    const len = H * (0.55 + r() * 0.42);
    const tx = bx + Math.sin(ang) * len, ty = H - Math.cos(ang) * len;
    g.strokeStyle = ['#8f9a45', '#a7b25a', '#b6bd6c', '#7d8a3c', '#c2c07a'][Math.floor(r() * 5)];
    g.lineWidth = 2 + r() * 2;
    g.beginPath(); g.moveTo(bx, H); g.quadraticCurveTo(bx + Math.sin(ang) * len * 0.3, H - len * 0.6, tx, ty); g.stroke();
  }
  // feathery plumes
  for (let i = 0; i < 26; i++) {
    const x = W / 2 + (r() - 0.5) * 170, y = H * (0.05 + r() * 0.3);
    g.strokeStyle = `rgba(${200 + r() * 30},${190 + r() * 30},${150 + r() * 30},0.9)`;
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 16, y + 30 + r() * 20); g.stroke();
  }
  return toTex(c, { repeat: false, aniso: 4 });
}

/** Dense leafy hedge / shrub texture (tiling). Variant: 'green' | 'lime' | 'white' (murraya flowers). */
export function hedgeTexture(kind: 'green' | 'lime' | 'white' = 'green'): THREE.CanvasTexture {
  const S = 256;
  const [c, g] = canvas(S, S);
  const r = rng(kind === 'lime' ? 131 : kind === 'white' ? 141 : 121);
  const pal = kind === 'lime' ? ['#8fb12e', '#a6c33c', '#b9cf4a', '#6f8f22', '#c8d86a'] : ['#2f5a26', '#3c6c2e', '#4a7d36', '#244a1f', '#5a8c40'];
  g.fillStyle = kind === 'lime' ? '#5f7a1f' : '#223f1c'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = pal[Math.floor(r() * pal.length)];
    g.beginPath(); g.ellipse(r() * S, r() * S, 3 + r() * 5, 1.5 + r() * 2.5, r() * 3, 0, Math.PI * 2); g.fill();
  }
  if (kind === 'white') for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.8 ? '#f4f3ea' : '#e8e2b0'; g.beginPath(); g.arc(r() * S, r() * S, 1.5 + r() * 1.5, 0, Math.PI * 2); g.fill(); }
  return toTex(c, { aniso: 4 });
}

export function radialTexture(inner: string, outer: string, size = 128): THREE.CanvasTexture {
  const [c, g] = canvas(size, size);
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return toTex(c, { repeat: false });
}

export async function loadWorldTextures(assets: Assets) {
  const base = `${import.meta.env.BASE_URL}textures/`;
  const [stone, plaster, concrete, bark, stucco, granite, wood, concreteWall] = await Promise.all([
    assets.pbr('stone_wall_04'),
    assets.pbr('painted_plaster_wall'),
    assets.pbr('concrete_floor_02'),
    assets.pbr('bark_brown_02'),
    assets.pbr('white_stucco'), // fine painted render: facades, plaster / stone detail
    assets.pbr('granite_tile_03'), // speckled grey granite tiles: polished floors, honed steps / cladding
    assets.pbr('fine_grained_wood'), // soffits, column cladding, benches
    assets.pbr('concrete_wall_008'), // exposed concrete (metro piers, service structures)
  ]);
  // packed inputs of the weathered surfaces (src/world/surfaces/common.ts, tools/surfaces/build_ground.py)
  const [grain, conc, grunge, turf, wall, leafy, soil] = await Promise.all([
    ...['asphalt', 'concrete', 'grunge', 'turf', 'wall'].map((f) => assets.texture(`${base}surf/${f}.jpg`, { srgb: f === 'turf' })),
    assets.texture(`${base}leafy_grass/diff.jpg`, { srgb: true }), assets.texture(`${base}red_dirt_mud_01/diff.jpg`, { srgb: true }),
  ]);
  if (grain) surfUniforms.uSfGrain.value = grain;
  if (conc) surfUniforms.uSfConc.value = conc;
  if (grunge) surfUniforms.uSfGrunge.value = grunge;
  if (turf) surfUniforms.uSfTurf.value = turf;
  if (wall) surfUniforms.uSfWall.value = wall;
  if (leafy) surfUniforms.uSfLeafy.value = leafy;
  setFacadeRender(stucco);
  return { soil, stone, plaster, concrete, bark, stucco, granite, wood, concreteWall };
}
export type WorldTextures = Awaited<ReturnType<typeof loadWorldTextures>>;
