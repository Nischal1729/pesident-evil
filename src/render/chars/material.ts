import * as THREE from 'three';
import { injectWorldLighting } from '../../world/materials';
import type { Body } from './bodies';
import type { PosePool } from './crowd';
import { B } from './rig';

/** Shared by every character material. */
export interface CharacterUniforms {
  uChNoise: { value: THREE.Texture };
  uChTime: { value: number };
  /** 0..1: strength of the readability rim on infected (0 = off; accessibility) */
  uChHighlight: { value: number };
  /** 0 day .. 1 night: eyeshine */
  uChNight: { value: number };
}

export function characterUniforms(): CharacterUniforms {
  return { uChNoise: { value: noiseTexture() }, uChTime: { value: 0 }, uChHighlight: { value: 0 }, uChNight: { value: 0 } };
}

/** Tileable 256² noise: R soft blotches, G veins, B splatter, A fine grain. */
function noiseTexture(): THREE.DataTexture {
  const S = 256, d = new Uint8Array(S * S * 4);
  let seed = 1234567;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (n: number): ((x: number, y: number) => number) => {
    const g = Float32Array.from({ length: n * n }, rnd);
    return (x, y) => {
      const u = (x / S) * n, v = (y / S) * n, i = Math.floor(u), j = Math.floor(v);
      let a = u - i, b = v - j;
      a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      const w = (k: number): number => ((k % n) + n) % n;
      const p = g[w(j) * n + w(i)], q = g[w(j) * n + w(i + 1)], r = g[w(j + 1) * n + w(i)], s = g[w(j + 1) * n + w(i + 1)];
      return (p + (q - p) * a) * (1 - b) + (r + (s - r) * a) * b;
    };
  };
  const f = [4, 8, 16, 32, 64].map(layer), warpX = layer(6), warpY = layer(6), v1 = layer(9), v2 = layer(21), v3 = layer(43), grain = layer(128);
  // splatter: droplets of many sizes
  const spl = new Float32Array(S * S);
  for (let k = 0; k < 260; k++) {
    const cx = rnd() * S, cy = rnd() * S, r = 1.2 + 15 * rnd() ** 5, st = 1 + rnd() * 1.4, an = rnd() * 6.28, ca = Math.cos(an), sa = Math.sin(an), R = Math.ceil(r * st + 2);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = (x * ca + y * sa) / st, w = -x * sa + y * ca, e = Math.max(0, 1 - Math.hypot(u, w) / r);
      const i = (((Math.floor(cy) + y) % S) + S) % S * S + (((Math.floor(cx) + x) % S) + S) % S;
      spl[i] = Math.max(spl[i], Math.min(1, e * 2.2));
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const b = f[0](x, y) * 0.4 + f[1](x, y) * 0.27 + f[2](x, y) * 0.17 + f[3](x, y) * 0.1 + f[4](x, y) * 0.06;
    const wx = x + (warpX(x, y) - 0.5) * 60, wy = y + (warpY(x, y) - 0.5) * 60;
    const rid = (q: (x: number, y: number) => number, k: number): number => Math.max(0, 1 - Math.abs(q(wx, wy) - 0.5) * k);
    const vein = Math.max(rid(v1, 22), rid(v2, 13) * 0.8, rid(v3, 9) * 0.5);
    d[i] = Math.min(255, Math.max(0, (b - 0.5) * 1.7 + 0.5) * 255);
    d[i + 1] = vein * 255;
    d[i + 2] = spl[y * S + x] * 255;
    d[i + 3] = grain(x, y) * 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const VPARS = (shadow: boolean): string => /* glsl */ `
attribute vec4 aJoint;
attribute vec4 aWeight;
attribute vec4 aRegion;
attribute float ${shadow ? 'aRowS' : 'aRow'};
uniform highp sampler2D uPose;
vec4 chB0, chB1, chB2;
vec4 chParam(int k) { return texelFetch(uPose, ivec2(CH_BONES * 3 + k, int(${shadow ? 'aRowS' : 'aRow'} + 0.5)), 0); }
void chSkin() {
  int row = int(${shadow ? 'aRowS' : 'aRow'} + 0.5);
  chB0 = chB1 = chB2 = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    float w = aWeight[i];
    if (w <= 0.0) break; // weights are sorted
    int c = int(aJoint[i] + 0.5) * 3;
    chB0 += w * texelFetch(uPose, ivec2(c, row), 0);
    chB1 += w * texelFetch(uPose, ivec2(c + 1, row), 0);
    chB2 += w * texelFetch(uPose, ivec2(c + 2, row), 0);
  }
}
`;

const VPARS_MAIN = /* glsl */ `
flat varying vec3 vChTint;
flat varying vec3 vChSkin;
flat varying vec4 vChFx;   // seed, grime, blood, wound
flat varying vec4 vChFx2;  // infection, eye glow, dissolve, highlight
flat varying vec4 vChFx3;  // region, see-through, pulse, flash
varying vec4 vChRest;      // bind-pose position, stump
`;

const VMAIN = /* glsl */ `
{
  int reg = int(aRegion.x + 0.5);
  vec4 p6 = chParam(6), p7 = chParam(7);
  vec4 tc = chParam(reg < 4 ? reg : reg == 4 ? 5 : reg == 8 ? 8 : reg == 9 ? 9 : 0);
  vec4 sk = chParam(4);
  vChTint = tc.rgb;
  vChSkin = sk.rgb;
  vChFx = vec4(chParam(0).a, chParam(1).a, chParam(2).a, chParam(3).a);
  vChFx2 = vec4(sk.a, chParam(5).a, p6.x, p6.y);
  vChFx3 = vec4(float(reg), p6.w, p7.y, p7.z);
  float head = 0.0;
  for (int i = 0; i < 4; i++) { int b = int(aJoint[i] + 0.5); if (b == ${B.Head} || b == ${B.Jaw}) head += aWeight[i]; }
  vChRest = vec4(position, head * p7.x);
}
`;

/** Riot helmets, backpacks and lanyards are part of the mesh and folded away when not worn. */
const VHIDE = /* glsl */ `if (aRegion.x > 6.5) {
  float worn = aRegion.x < 7.5 ? chParam(6).z : aRegion.x < 8.5 ? chParam(8).a : chParam(9).a;
  if (worn < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FPARS = /* glsl */ `
uniform sampler2D uChMask;
uniform sampler2D uChNoise;
uniform float uChTime, uChHighlight, uChNight;
uniform vec3 uChGlow;
flat varying vec3 vChTint;
flat varying vec3 vChSkin;
flat varying vec4 vChFx;
flat varying vec4 vChFx2;
flat varying vec4 vChFx3;
varying vec4 vChRest;
float chRough, chSkinM, chWetBlood;
vec3 chEmit;
vec3 chBump;
`;

const FMAP = /* glsl */ `
if (vChFx3.y > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * floor(mod(uChTime * 60.0, 16.0)), vec2(0.06711056, 0.00583715)))) < vChFx3.y) discard;
vec4 chT = texture2D( map, vMapUv );
#ifdef CH_ALPHA
if (chT.a < 0.42) discard;
#endif
vec4 chN = texture2D( normalMap, vNormalMapUv );
vec3 chM = texture2D( uChMask, vMapUv ).rgb;
chRough = chN.b;
chSkinM = chM.g;
chWetBlood = 0.0;
chEmit = vec3(0.0);
chBump = vec3(0.0);
// what is neither cloth nor skin keeps its own colour (prints, buttons, badges); the small error of the packed mask must
// not leak grey into black cloth or hair
float chRest = smoothstep(0.10, 0.55, 1.0 - chM.r - chM.g);
if (abs(vChFx3.x - 3.0) < 0.5) chRest = 0.0;
chM.rg *= (1.0 - chRest) / max(0.02, chM.r + chM.g);
vec3 chC = chT.rgb * (2.0 * (chM.r * vChTint + chM.g * vChSkin) + chRest);
#ifdef CH_INFECTED
{
  vec2 so = vChFx.x * vec2(0.373, 0.711);
  vec4 n1 = texture2D( uChNoise, vMapUv * 1.7 + so );
  vec4 n2 = texture2D( uChNoise, vMapUv * 6.3 + so.yx );
  float inf = vChFx2.x;
  bool eye = abs(vChFx3.x - 5.0) < 0.5;
  chC = mix(chC, max(chC, vChSkin * 0.66), chM.g * (1.0 - smoothstep(0.05, 0.25, inf))); // before it all: no bruised sockets, no dark lips
  // ---- dead skin: the warmth drains to an ashen, waxy grey, lividity pools, veins darken
  float l = dot(chC, vec3(0.2126, 0.7152, 0.0722));
  vec3 dead = mix(vec3(l) * vec3(1.06, 1.04, 0.90), chC, 0.42);
  dead = mix(dead, vec3(0.30, 0.285, 0.235) * (0.35 + l * 3.2), 0.42); // never darker than a body that has lost its blood
  float liv = smoothstep(0.48, 0.80, n1.r), ash = smoothstep(0.50, 0.22, n1.r);
  dead *= mix(vec3(1.0), vec3(0.66, 0.47, 0.55), liv * 0.7);
  dead = mix(dead, dead * vec3(0.94, 1.0, 0.70), ash * 0.6);
  float vein = smoothstep(0.35, 0.95, n2.g) * (0.25 + 0.75 * liv);
  dead = mix(dead, vec3(0.07, 0.045, 0.07), vein * 0.42);
  dead *= 0.84 + 0.32 * n2.a;
  chC = mix(chC, dead, chM.g * inf);
  chRough = mix(chRough, chRough * 0.9, chM.g * inf);
  // ---- dirt: heavier low on the legs, on knees and hems, never uniform
  float low = smoothstep(0.75, 0.0, vChRest.y);
  float g = vChFx.y;
  float dirt = smoothstep(0.95 - g * 0.75, 1.45 - g * 0.55, n1.r * 0.75 + n2.r * 0.45 + low * 0.45) * smoothstep(0.0, 0.12, g);
  chC = mix(chC, chC * vec3(0.40, 0.33, 0.25) + vec3(0.010, 0.0075, 0.0045), dirt * (eye ? 0.0 : 0.85));
  // ---- blood: a baked field (mouth, hands, bites, spatter) opened up by the amount, broken by noise.
  // It soaks: a wide brown stain, dark dried blood inside it, wet only where it is thickest
  vec4 n3 = texture2D( uChNoise, vMapUv * 15.0 + so );
  float f = chM.b + (n1.r - 0.5) * 0.36 + (n2.b - 0.35) * 0.22 + (n3.r - 0.5) * 0.20 + (n3.b - 0.3) * 0.10;
  float th = 1.04 - vChFx.z, nb = eye || vChFx.z <= 0.0 ? 0.0 : 1.0;
  float stain = smoothstep(th - 0.16, th + 0.10, f) * nb;
  float bl = smoothstep(th - 0.01, th + 0.16, f) * nb;
  float thick = smoothstep(th + 0.16, th + 0.50, f + (n3.g - 0.4) * 0.12) * nb;
  chC *= mix(vec3(1.0), vec3(0.62, 0.36, 0.28), stain * 0.8);
  vec3 bc = mix(vec3(0.055, 0.0105, 0.007), vec3(0.135, 0.006, 0.005), thick * (0.3 + 0.7 * n3.r));
  chC = mix(chC, bc, bl * (0.62 + 0.33 * thick));
  chRough = mix(chRough, mix(0.78, 0.24, thick), bl);
  chWetBlood = thick;
  // ---- open wounds where the field peaks: torn edge, raw flesh inside
  float wt = 1.66 - vChFx.w * 0.70;
  float w = smoothstep(wt, wt + 0.12, chM.b * 1.25 + (n2.r - 0.5) * 0.45 + (n3.r - 0.5) * 0.35) * nb;
  vec3 flesh = mix(vec3(0.10, 0.008, 0.009), vec3(0.30, 0.055, 0.045), n3.g * 0.7 + n2.g * 0.3) * (0.5 + 0.9 * n3.r);
  chC = mix(chC, flesh, w);
  chRough = mix(chRough, 0.27, w);
  float h = (chM.b * 0.6 + n2.r * 0.35 + n3.r * 0.3) * w * 1.5 + bl * n3.r * 0.12 - vein * chM.g * inf * 0.08;
  chBump = vec3(dFdx(h), dFdy(h), 0.0);
  // ---- clouded eyes that throw light back
  if (eye) {
    float iris = 1.0 - smoothstep(0.02, 0.20, dot(chT.rgb, vec3(0.333)));
    chC = mix(chC, mix(vec3(0.42, 0.40, 0.32), vec3(0.20, 0.20, 0.17), iris * 0.8), inf);
    chRough = 0.12;
    chEmit += uChGlow * inf * vChFx2.y * (0.10 + 0.90 * uChNight) * (0.55 + 0.45 * iris);
  }
  // ---- a shot-off head leaves a raw stump
  float st = smoothstep(0.25, 0.7, vChRest.w);
  chC = mix(chC, mix(vec3(0.20, 0.01, 0.01), vec3(0.45, 0.10, 0.07), n2.r * n2.g), st);
  chRough = mix(chRough, 0.22, st);
  #ifdef CH_GLOW
  float gl = abs(vChFx3.x - 3.0) < 0.5 && chSkinM < 0.4 ? 0.0 : clamp((1.0 - chT.a) * 2.0, 0.0, 1.0);
  float beat = 0.75 + 0.25 * sin(uChTime * 3.1 + vChFx.x * 6.0 + vChRest.y * 5.0);
  chC = mix(chC, uChGlow * 0.35 + vec3(0.05), gl * 0.7);
  chEmit += uChGlow * gl * gl * beat * (0.35 + 1.4 * vChFx3.z + 0.5 * uChNight);
  chRough = mix(chRough, 0.18, gl);
  #endif
  // ---- the corpse crumbles away
  if (vChFx2.z > 0.0) {
    float e = n1.r * 0.65 + n2.r * 0.35 - vChFx2.z * 1.15 + 0.08;
    if (e < 0.0) discard;
    chC *= smoothstep(0.0, 0.07, e);
  }
}
#endif
chC += vChFx3.w * vec3(0.35, 0.02, 0.01); // struck this instant
diffuseColor.rgb = chC;
`;

const FNORMAL = /* glsl */ `
vec3 mapN = vec3(chN.xy * 2.0 - 1.0, 0.0);
mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
mapN.xy *= normalScale;
normal = normalize( tbn * mapN );
#ifdef CH_INFECTED
{ // relief of wounds, blood and veins from the painted height
  vec3 dpx = dFdx(vViewPosition), dpy = dFdy(vViewPosition);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
  float det = dot(dpx, r1);
  vec3 gr = sign(det) * (chBump.x * r1 + chBump.y * r2);
  normal = normalize(abs(det) * normal + gr * 0.010);
}
#endif
`;

/** Rim light from the surroundings (outlines dark clothes against dark ground) and a little light through the skin. */
const FRIM = /* glsl */ `
{
  float nv = saturate(dot(normal, normalize(vViewPosition)));
  float rim = pow(1.0 - nv, 3.0);
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  float sky = 0.45 + 0.55 * dot(normal, up);
  vec3 amb = irradiance * RECIPROCAL_PI;
  reflectedLight.indirectDiffuse += amb * rim * (0.35 + 0.65 * sky) * ((abs(vChFx3.x - 3.0) < 0.5 ? 0.012 : 0.05) + diffuseColor.rgb * 1.4);
  reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.10, 0.97, 0.92), chSkinM);
  #ifdef CH_INFECTED
  totalEmissiveRadiance += vec3(1.0, 0.3, 0.1) * (0.55 * uChHighlight * smoothstep(0.2, 0.3, vChFx2.x) * (0.05 + pow(1.0 - nv, 1.6))); // "easier to see" option
  #endif
}
`;

function skinVertex(shader: THREE.WebGLProgramParametersWithUniforms, shadow: boolean): void {
  let vs = shader.vertexShader;
  vs = vs.replace('#include <common>', `#include <common>\n${VPARS(shadow)}${shadow ? '' : VPARS_MAIN}`);
  vs = vs.replace('#include <skinbase_vertex>', 'chSkin();');
  vs = vs.replace('#include <skinnormal_vertex>', 'objectNormal = vec3(dot(chB0.xyz, objectNormal), dot(chB1.xyz, objectNormal), dot(chB2.xyz, objectNormal));');
  vs = vs.replace('#include <skinning_vertex>', `transformed = vec3(dot(chB0, vec4(transformed, 1.0)), dot(chB1, vec4(transformed, 1.0)), dot(chB2, vec4(transformed, 1.0)));${shadow ? '' : VMAIN}`);
  const anchor = '#include <clipping_planes_vertex>';
  vs = vs.replace(anchor, `${VHIDE}\n${anchor}`);
  shader.vertexShader = vs;
}

const GLOW: Record<string, string> = { z_bloater: '#b6e23a', z_spitter: '#9be02c', z_proctor: '#ff4a1c' };

export function characterMaterial(b: Body, pool: PosePool, u: CharacterUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.nrm, roughness: 1, metalness: 0 });
  m.name = b.infected ? 'infected' : 'survivor';
  // hair cards are single planes
  if (b.alpha) m.side = THREE.DoubleSide;
  m.defines = { ...m.defines, CH_BONES: pool.bones };
  const glows = !!GLOW[b.id];
  m.defines.CH_INFECTED = 1; // everyone: people can be hurt and can turn
  if (glows) m.defines.CH_GLOW = 1;
  if (b.alpha) m.defines.CH_ALPHA = 1;
  const own = { uPose: { value: pool.tex }, uChMask: { value: b.mask }, uChGlow: { value: new THREE.Color(GLOW[b.id] ?? '#d9c98a') } };
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, u);
    skinVertex(shader, false);
    let fs = shader.fragmentShader;
    fs = fs.replace('#include <common>', `#include <common>\n${FPARS}`);
    fs = fs.replace('#include <map_fragment>', FMAP);
    fs = fs.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(chRough, 0.05, 1.0);');
    fs = fs.replace('#include <normal_fragment_maps>', FNORMAL);
    fs = fs.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += chEmit;\n#include <emissivemap_fragment>');
    fs = fs.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nif (abs(vChFx3.x - 3.0) < 0.5 && chSkinM < 0.5) { material.specularColorBlended *= 0.45; material.specularF90 = 0.35; } // hair: dull at grazing angles\nif (abs(vChFx3.x - 5.0) < 0.5) { material.specularColorBlended *= 0.4; material.specularF90 = 0.15; } // eyes: the lids keep most of the sky out`);
    fs = fs.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${FRIM}`);
    shader.fragmentShader = fs;
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `character|${b.alpha ? 'a' : ''}${glows ? 'g' : ''}|${pool.bones}`;
  return m;
}

export function characterDepth(_b: Body, pool: PosePool): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.defines = { ...(m.defines ?? {}), CH_BONES: pool.bones };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPose = { value: pool.tex };
    skinVertex(shader, true);
  };
  m.customProgramCacheKey = () => `character-depth|${pool.bones}`;
  return m;
}
