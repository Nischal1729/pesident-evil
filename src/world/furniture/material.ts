import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting } from '../materials';
import { surfUniforms } from '../surfaces/common';
import { K, UV_M, type Kind } from './mesh';

/**
 * One material for all furniture of the kit, so that a room's chairs, desks and screens are one draw: every corner says
 * what it is made of (attribute `fu`: kind, ao, edge, touch) and the tables below say what that means. Patterns come from the
 * shared surface textures (wood, noise, grunge), none of its own.
 */
interface Look {
  rough: number; metal: number;
  /** relief of the fine grain, uneven tone */
  bump: number; mottle: number;
  /** share of wood figure, woven cloth, creases, stacked ply */
  wood?: number; weave?: number; crease?: number; ply?: number;
  /** what shows where an edge is worn, how much of it, how metallic it is */
  wear: string; worn: number; wornMetal?: number;
  /** coloured through: a worn edge is a paler shade of the piece's own colour (0 … 1) */
  through?: number;
  /** how well dust keeps to it */
  dust: number;
}
const LOOK: Record<Kind, Look> = {
  paint: { rough: 0.46, metal: 0, bump: 0.05, mottle: 0.065, wear: '#7d756b', worn: 0.6, wornMetal: 0.4, dust: 0.55 },
  chrome: { rough: 0.2, metal: 0.7, bump: 0.03, mottle: 0.1, wear: '#7a6a58', worn: 0.35, wornMetal: 0.5, dust: 0.4 },
  steel: { rough: 0.35, metal: 0.42, bump: 0.05, mottle: 0.06, wear: '#8d8f92', worn: 0.3, wornMetal: 0.6, dust: 0.45 },
  wood: { rough: 0.48, metal: 0, bump: 0.05, mottle: 0.14, wood: 1, wear: '#c2a27a', worn: 0.7, through: 0.45, dust: 0.45 },
  lam: { rough: 0.38, metal: 0, bump: 0.025, mottle: 0.06, wear: '#8a6a4a', worn: 0.28, through: 0.3, dust: 0.5 },
  plastic: { rough: 0.5, metal: 0, bump: 0.07, mottle: 0.08, wear: '#b9b4aa', worn: 0.25, through: 0.85, dust: 0.6 },
  cloth: { rough: 0.95, metal: 0, bump: 0.06, mottle: 0.16, weave: 1, wear: '#a79c8c', worn: 0.35, through: 0.6, dust: 0.5 },
  hide: { rough: 0.5, metal: 0, bump: 0.06, mottle: 0.1, crease: 1, wear: '#8d8271', worn: 0.4, through: 0.6, dust: 0.5 },
  rubber: { rough: 0.88, metal: 0, bump: 0.05, mottle: 0.12, wear: '#4a4846', worn: 0.3, through: 0.8, dust: 0.8 },
  ply: { rough: 0.7, metal: 0, bump: 0.03, mottle: 0.1, wood: 0.4, ply: 1, wear: '#a98a62', worn: 0.3, dust: 0.4 },
  leaf: { rough: 0.48, metal: 0, bump: 0.05, mottle: 0.22, wear: '#a9b063', worn: 0, dust: 0.3 },
  perf: { rough: 0.44, metal: 0, bump: 0.03, mottle: 0.08, wear: '#77706a', worn: 0.7, wornMetal: 0.7, dust: 0.45 },
  clay: { rough: 0.86, metal: 0, bump: 0.14, mottle: 0.28, wear: '#b98a70', worn: 0.5, through: 0.5, dust: 0.9 },
  soil: { rough: 0.98, metal: 0, bump: 0.5, mottle: 0.6, wear: '#5d4a3a', worn: 0, dust: 0 },
  gloss: { rough: 0.12, metal: 0, bump: 0.01, mottle: 0.03, wear: '#55585c', worn: 0.1, through: 0.8, dust: 0.9 },
  stone: { rough: 0.2, metal: 0, bump: 0.008, mottle: 0.1, wear: '#8a8782', worn: 0.15, through: 0.9, dust: 0.5 },
  glass: { rough: 0.06, metal: 0.1, bump: 0.004, mottle: 0.02, wear: '#55585c', worn: 0, dust: 0.16 },
  mirror: { rough: 0.05, metal: 0.55, bump: 0.002, mottle: 0.015, wear: '#4a4d50', worn: 0.1, dust: 0.1 },
  veneer: { rough: 0.4, metal: 0, bump: 0.03, mottle: 0.055, wood: 1, wear: '#8a5f42', worn: 0.24, through: 0.5, dust: 0.45 },
  brass: { rough: 0.33, metal: 0.72, bump: 0.05, mottle: 0.2, wear: '#a58c56', worn: 0.35, wornMetal: 0.8, dust: 0.5 },
  concrete: { rough: 0.93, metal: 0, bump: 0.08, mottle: 0.075, wear: '#b9b3a6', worn: 0.5, through: 0.6, dust: 0.8 },
  net: { rough: 0.52, metal: 0, bump: 0.04, mottle: 0.07, wear: '#b9b4aa', worn: 0.22, through: 0.85, dust: 0.5 },
  keys: { rough: 0.55, metal: 0, bump: 0.03, mottle: 0.05, wear: '#8d8f92', worn: 0.2, through: 0.8, dust: 0.7 },
};
const N = Object.keys(K).length, A: THREE.Vector4[] = [], B: THREE.Vector4[] = [], C: THREE.Vector4[] = [], D: THREE.Vector4[] = [];
for (const k of Object.keys(K) as Kind[]) {
  const l = LOOK[k], c = new THREE.Color(l.wear), i = K[k];
  A[i] = new THREE.Vector4(l.rough, l.metal, l.bump, l.mottle); B[i] = new THREE.Vector4(l.wood ?? 0, l.weave ?? 0, l.crease ?? 0, l.ply ?? 0);
  C[i] = new THREE.Vector4(c.r, c.g, c.b, l.worn); D[i] = new THREE.Vector4(l.wornMetal ?? 0, l.dust, l.through ?? 0, 0);
}

const VERT_PARS = `
attribute vec4 fu;
flat varying float vFuK; flat varying float vFuS; varying vec3 vFu; varying vec2 vFuQ;
`;
const FRAG_PARS = `
uniform vec4 uFuA[${N}], uFuB[${N}], uFuC[${N}], uFuD[${N}]; uniform sampler2D uSfNoise, uSfWood, uSfGrunge;
flat varying float vFuK; flat varying float vFuS; varying vec3 vFu; varying vec2 vFuQ;
float fuR = 0.5, fuM = 0.0, fuO = 1.0; vec2 fuN = vec2(0.0), fuX, fuY;
`;
const colour = (fine: boolean): string => `
{
  int k = int(vFuK + 0.5); vec4 A = uFuA[k], B = uFuB[k], C = uFuC[k], D = uFuD[k];
  vec3 c = pow(vColor.rgb, vec3(2.2)); float ao = vFu.x, edge = vFu.y, rub = max(vFu.z * 2.0 - 1.0, 0.0), dirt = max(1.0 - vFu.z * 2.0, 0.0);
  vec2 q = vFuQ, sd = vec2(vFuS, fract(vFuS * 7.13)) * 5.0; fuX = dFdx(q); fuY = dFdy(q);
  vec4 n = texture2D(uSfNoise, q / 0.43 + sd), wd = texture2D(uSfWood, vec2(q.x / 0.8, q.y / 1.5) + sd);
  ${fine ? `vec4 m = texture2D(uSfNoise, vec2(0.83 * q.x - 0.56 * q.y, 0.56 * q.x + 0.83 * q.y) / 0.19 + sd) - 0.5, g = texture2D(uSfGrunge, q / 0.77 + sd.yx);` : 'vec4 m = vec4(0.0), g = vec4(0.0, 0.5, 0.0, 0.0);'}
  float fw = length(fwidth(q));
  float fig = mix(1.0, wd.g * 2.0, B.x); c *= fig;
  fuR = A.x * (1.0 + (n.g - 0.5) * 0.3 + m.g * 0.3) + (fig - 1.0) * -0.25; fuM = A.y;
  c *= 1.0 + (n.r - 0.5) * A.w * 1.6 + m.r * A.w * 0.8;
  fuN = m.ba * A.z * 1.6;
  ${fine ? `
  if (B.y > 0.0) { // threads of 2.6 mm
    vec2 th = q * 1208.0; float nr = 1.0 - smoothstep(0.5, 1.5, fw * 1208.0), w = sin(th.x) * sin(th.y);
    c *= 1.0 + nr * w * 0.2 - 0.06; fuN += nr * vec2(cos(th.x) * sin(th.y), sin(th.x) * cos(th.y)) * 0.16;
  }
  if (B.z > 0.0) { // creases and pores of leather cloth
    float cr = abs(n.b - 0.5) * 2.0, l = 1.0 - smoothstep(0.0, 0.09, cr); c *= 1.0 - 0.16 * l; fuR += 0.16 * l; fuN += (vec2(n.a, n.r) - 0.5) * 0.14;
  }
  if (B.w > 0.0) { float nr = 1.0 - smoothstep(0.0006, 0.0022, fw); c *= 1.0 - 0.34 * mix(0.5, step(0.5, fract(q.x / 0.0032)), nr); }
  if (k == ${K.perf}) { // round holes, 5 mm every 9
    vec2 h = vec2(q.x, q.y); h.x += step(0.5, fract(q.y / 0.018)) * 0.0045; h = (fract(h / 0.009) - 0.5) * 0.009; float nr = 1.0 - smoothstep(0.003, 0.009, fw), d = length(h);
    float hole = mix(0.24, 1.0 - smoothstep(0.0022, 0.0022 + max(fw, 0.0004), d), nr) * (1.0 - smoothstep(0.35, 0.6, edge)); c *= 1.0 - 0.93 * hole; fuR = mix(fuR, 1.0, hole);
  }
  if (k == ${K.net}) { // moulded net: slots of 9 × 4 mm in staggered rows, a solid rim
    vec2 h = vec2(q.x + step(0.5, fract(q.y / 0.017)) * 0.0065, q.y); h = (fract(h / vec2(0.013, 0.0085)) - 0.5) * vec2(0.013, 0.0085); float nr = 1.0 - smoothstep(0.0028, 0.008, fw), d = length(vec2(max(abs(h.x) - 0.0022, 0.0), h.y));
    float hole = mix(0.3, 1.0 - smoothstep(0.002, 0.002 + max(fw, 0.0005), d), nr) * (1.0 - smoothstep(0.2, 0.5, edge)); c *= 1.0 - 0.9 * hole; fuR = mix(fuR, 1.0, hole); fuN += nr * (1.0 - hole) * normalize(h + 1e-5) * 0.12;
  }` : ''}
  ${fine ? '' : `if (k == ${K.net}) c *= 0.74; // (its holes, from afar)`}
  if (k == ${K.stone}) { // granite: crystals of a few millimetres, a slow drift between them
    c *= 0.86 + 0.28 * n.b;${fine ? `
    vec2 h = floor(q * 310.0), h2 = floor(vec2(q.x + q.y, q.x - q.y) * 170.0); float nr = 1.0 - smoothstep(0.0012, 0.005, fw), a = fract(sin(dot(h, vec2(12.9898, 78.233))) * 43758.5453), b = fract(sin(dot(h2, vec2(39.346, 11.135))) * 24634.6345);
    c = c * (1.0 + nr * (a - 0.5) * 0.5) + nr * vec3(0.06, 0.058, 0.055) * smoothstep(0.86, 1.0, b);` : ''}
  }
  if (k == ${K.keys}) { // keyboard: caps 17 mm of 19 mm
    vec2 h = abs(fract(q / 0.019) - 0.5) * 0.019; float nr = 1.0 - smoothstep(0.004, 0.012, fw), gap = mix(0.2, smoothstep(0.0072, 0.0072 + max(fw, 0.0006), max(h.x, h.y)), nr); c *= 1.0 - 0.8 * gap;
  }
  if (k == ${K.leaf}) { c = mix(c, C.rgb, smoothstep(0.72, 0.98, edge) * 0.55); c *= 0.8 + 0.4 * n.b; c = mix(c, vec3(0.33, 0.24, 0.09), smoothstep(0.9, 0.99, n.g) * 0.8); }
  // polish and grease where hands and trousers go; kicks, scuffs and dried mop water below
  fuR = mix(fuR, fuR * 0.72, rub * (0.5 + n.b * 0.5) * (1.0 - B.y)); c = mix(c, c * mix(vec3(0.74, 0.68, 0.6), vec3(1.16, 1.14, 1.1), step(0.5, B.y)), rub * smoothstep(0.35, 0.8, n.a * 0.7 + n.g * 0.3) * 0.5);
  float sc = smoothstep(0.35, 0.75, g.b + dirt * 0.25) * (0.22 + 0.6 * dirt) * (1.0 - A.y); c = mix(c, c * 0.55 + vec3(0.012), sc * (1.0 - B.y)); fuR = mix(fuR, 0.75, sc * 0.6);
  // paint and varnish gone from the edges
  float e = smoothstep(0.62, 1.0, edge * (0.1 + 0.9 * n.g + 0.16 * m.b) + rub * 0.1 + dirt * 0.12) * C.w * step(0.5, edge) * (k == ${K.leaf} ? 0.0 : 1.0);
  c = mix(c, mix(C.rgb, c * 1.5 + 0.018, D.z) * fig * (0.75 + 0.5 * n.a), e); fuM = mix(fuM, D.x, e); fuR = mix(fuR, 0.55, e * 0.7);
  // dust lies on what looks up and in the corners
  float up = dot(normalize(vNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)) * (gl_FrontFacing ? 1.0 : -1.0);
  float ds = D.y * (smoothstep(0.55, 1.0, up) * (0.13 + 0.07 * smoothstep(0.2, 1.0, n.b * 0.6 + n.r * 0.4)) * (1.0 - 0.85 * rub) + (1.0 - ao) * (0.16 + 0.2 * n.b) + dirt * 0.22 * n.g);
  c = mix(c, vec3(0.27, 0.235, 0.19), clamp(ds, 0.0, 0.7)); fuR = mix(fuR, 0.92, clamp(ds * 1.3, 0.0, 0.8)); fuM *= 1.0 - clamp(ds * 1.2, 0.0, 0.8);
  fuO = ao; diffuseColor.rgb = c * mix(0.5, 1.0, ao); diffuseColor.a = 1.0;
}
`;

const mats: (THREE.MeshStandardMaterial | undefined)[] = [];
/** `near`: threads, creases, scratches and relief too, which nobody can see from a few metres on. */
export function furnitureMaterial(near = true): THREE.MeshStandardMaterial {
  const fine = near && getMaterialDetail() > 0;
  return (mats[+fine] ??= make(fine));
}
/** One of its own for a thing that is lit by its own lamps: set `emissive` to their colour (it is multiplied by the thing's). */
export const furnitureMaterialLit = (): THREE.MeshStandardMaterial => make(getMaterialDetail() > 0);
function make(fine: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.name = fine ? 'kit:furn' : 'kit:furn:far';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFuA: { value: A }, uFuB: { value: B }, uFuC: { value: C }, uFuD: { value: D }, uSfNoise: surfUniforms.uSfNoise, uSfWood: surfUniforms.uSfWood, uSfGrunge: surfUniforms.uSfGrunge });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFuK = fu.x; vFuS = color.a; vFu = fu.yzw / 255.0; vFuQ = uv * ${UV_M.toFixed(1)};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${FRAG_PARS}`)
      .replace('#include <color_fragment>', colour(fine))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(fuR, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(fuM, 0.0, 1.0);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= fuO * fuO; reflectedLight.directSpecular *= 0.35 + 0.65 * fuO;');
    if (fine) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 e0 = cross(dFdy(-vViewPosition), normal), e1 = cross(normal, dFdx(-vViewPosition)), T = e0 * fuX.x + e1 * fuY.x, B = e0 * fuX.y + e1 * fuY.y;
  float d = max(dot(T, T), dot(B, B)); if (d > 0.0) normal = normalize(normal + (T * fuN.x + B * fuN.y) * inversesqrt(d) * faceDirection); }`);
    injectWorldLighting(sh);
  };
  m.customProgramCacheKey = () => `furn_v11_${fine}`;
  return m;
}
