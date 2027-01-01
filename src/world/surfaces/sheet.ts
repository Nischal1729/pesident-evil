import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting } from '../materials';
import { SURF_PARS, surfUniforms } from './common';

/**
 * Painted profiled steel sheets (site hoarding): ribs every 0.2 m, one-metre sheets that do not quite line up, screws on three
 * rails with a little rust running from them, rust along the foot, dust. UVs in metres (u along, v up from the foot).
 * Bands: [from, to, colour] in metres of height, painted over the sheet colour.
 */
export function sheetMaterial(o: { color: THREE.ColorRepresentation; height: number; bands?: [number, number, THREE.ColorRepresentation][] }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.5, metalness: 0 }), detail = getMaterialDetail();
  const v3 = (c: THREE.ColorRepresentation): string => { const q = new THREE.Color(c); return `vec3(${q.r.toFixed(4)}, ${q.g.toFixed(4)}, ${q.b.toFixed(4)})`; };
  const bands = (o.bands ?? []).map(([a, b, c]) => `diffuseColor.rgb = mix(diffuseColor.rgb, ${v3(c)}, smoothstep(${a.toFixed(2)} - shw.y, ${a.toFixed(2)} + shw.y, q.y) * (1.0 - smoothstep(${b.toFixed(2)} - shw.y, ${b.toFixed(2)} + shw.y, q.y)));`).join('\n');
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSh; varying vec3 vShN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSh = uv; vShN = mat3(modelMatrix) * normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vSh; varying vec3 vShN;\n${SURF_PARS}\nvec2 shT = vec2(0.0); float shR = 1.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (abs(vShN.y) < 0.5) {
  vec2 q = vSh, shw = fwidth(q) + 1e-4; float id = floor(q.x), far = smoothstep(0.35, 0.9, shw.x / 0.2), x = fract(q.x / 0.2), w = shw.x / 0.2 * 0.7 + 0.015;
  ${bands}
  float h = sfHash(vec2(id, 3.0)); vec4 n = texture2D(uSfNoise, vec2(q.x, q.y) / vec2(1.9, 2.7) + h);
  // the profile: up at 0.2 to 0.32 of the pitch, down at 0.68 to 0.8
  float up = smoothstep(0.2 - w, 0.2 + w, x) - smoothstep(0.32 - w, 0.32 + w, x), dn = smoothstep(0.68 - w, 0.68 + w, x) - smoothstep(0.8 - w, 0.8 + w, x);
  shT = vec2((dn - up) * 0.62 * (1.0 - far), 0.0) + vec2(h - 0.5, n.b - 0.5) * 0.05 + (n.rg - 0.5) * 0.09;
  float low = (1.0 - smoothstep(0.1, 0.3, x)) + smoothstep(0.7, 0.9, x); // the pans between the ribs hold the dirt
  diffuseColor.rgb *= (0.9 + 0.2 * h) * mix(1.0 - 0.16 * low - 0.34 * (up + dn), 0.86, far);
  // the lap of two sheets
  float lap = sfLine(min(fract(q.x), 1.0 - fract(q.x)), 0.002, shw.x); diffuseColor.rgb *= 1.0 - 0.55 * lap;
  // sun-bleached, dusty at the foot
  vec3 g = texture2D(uSfGrunge, q / 2.9 + h).rgb; float l = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * 1.15 + 0.02, 0.16 + 0.14 * n.a);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.25, 0.19), 0.5 * smoothstep(0.9 * n.r + 0.15, 0.0, q.y) + 0.1 * g.g);
  // rust: from the foot, and a short run under each screw
  #if ${detail} > 0
  float rr = smoothstep(0.86, 0.92, n.g * 0.56 + texture2D(uSfNoise, q / 0.43).r * 0.34 + 0.3 * smoothstep(0.4, 0.0, q.y));
  for (int i = 0; i < 3; i++) {
    vec2 s = vec2((fract(q.x / 0.2 + 0.5) - 0.5) * 0.2, q.y - (0.28 + ${((o.height - 0.5) / 2).toFixed(3)} * float(i)));
    float hs = sfHash(vec2(floor(q.x / 0.2 + 0.5), float(i) + id));
    float d = length(s); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.16, 0.165), (1.0 - smoothstep(0.006 - shw.y * 0.5, 0.006 + shw.y, d)) * (1.0 - far));
    rr = max(rr, step(0.55, hs) * (1.0 - smoothstep(0.004, 0.012 + shw.x, abs(s.x))) * step(s.y, 0.0) * smoothstep(-0.34 * hs, 0.0, s.y) * 0.7 * (1.0 - far));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.11, 0.05, 0.028), vec3(0.24, 0.115, 0.05), n.b), rr * 0.85); shR += rr * 0.9;
  #endif
  shR *= 0.75 + 0.5 * n.a + 0.3 * g.g;
}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 sn = normalize(vShN) * (gl_FrontFacing ? 1.0 : -1.0); normal = normalize(normal + (viewMatrix * vec4(sn.z * shT.x, shT.y, -sn.x * shT.x, 0.0)).xyz); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * shR, 0.2, 1.0);');
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `sheet1_${detail}_${bands.length}_${o.height}`;
  return m;
}
