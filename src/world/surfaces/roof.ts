import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting, type PBRSet } from '../materials';
import { SURF_PARS, surfUniforms } from './common';

/**
 * Flat terraces as seen from upper floors and the air. The finish differs per building (uv.x = its seed): lime-washed
 * screed, bare cement screed, terracotta weathering tiles or faded cream paint. On top: screed bays with joints, ponding
 * rings, algae where water stands along the parapets (site map R marks the building outline), patched membrane, and
 * run-off lines toward the edges. `painted`: for kit geometry (key 'roof'), cement screed in the vertex colour. uv.y = height above the terrace: 0 on the floor, > 0 on the parapet's inner face / cap.
 */
export function roofMaterial(set: PBRSet, painted = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: painted, roughness: 0.92, metalness: 0, normalMap: getMaterialDetail() > 0 ? set.normalMap : null });
  m.normalScale.setScalar(0.35);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRfW; varying vec3 vRfN; varying vec2 vRfU;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_NORMALMAP\n vNormalMapUv = abs(normal.y) > 0.5 ? position.xz / 2.6 : vec2(position.x + position.z, position.y) / 2.6;\n#endif')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRfW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRfN = normal; vRfU = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRfW; varying vec3 vRfN; varying vec2 vRfU; uniform sampler2D uSfWall;\n${SURF_PARS}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec2 w = vRfW.xz; float ht = ${painted ? 'vRfN.y > 0.5 ? 0.0 : 1.0' : 'vRfU.y'}, sd = ${painted ? '5.0' : 'floor(vRfU.x + 0.5)'}, k = ${painted ? '0.5' : 'sfHash(vec2(sd, 3.7))'}, k2 = sfHash(vec2(sd, 9.1));
  vec4 a = texture2D(uSfNoise, w / 23.0 + k2), b = texture2D(uSfNoise, w / 5.3 + k), d = texture2D(uSfNoise, w / 1.31);
  vec3 gr = texture2D(uSfGrunge, w / 6.1).rgb;
  vec3 lime = vec3(0.5, 0.485, 0.45), screed = vec3(0.3, 0.29, 0.27), cream = vec3(0.42, 0.375, 0.3);
  vec3 c = k < 0.42 ? lime : (k < 0.74 ? screed : (k < 0.88 ? cream : vec3(0.27, 0.15, 0.1)));
  ${painted ? 'c = vColor.rgb; screed = c * vec3(0.72, 0.73, 0.74);' : ''}
  c *= 0.9 + 0.2 * k2;
  if (ht < 0.01) {
    vec2 fw = fwidth(w);
    // the wash wears through to grey cement in traffic lanes and patches
    float worn = smoothstep(0.5, 0.78, a.r * 0.45 + b.g * 0.35 + d.a * 0.2);
    c = mix(c, screed * (0.85 + 0.3 * d.r), worn * (k < 0.74 ? 0.75 : 0.45));
    if (k >= 0.88) { // terracotta weathering course
      vec2 t = w / 0.3, id = floor(t), e = (0.5 - abs(fract(t) - 0.5)) * 0.3;
      c *= 0.72 + 0.55 * sfHash(id);
      c = mix(c, vec3(0.2, 0.18, 0.16), max(sfLine(e.x, 0.006, fw.x), sfLine(e.y, 0.006, fw.y)) * 0.7);
    } else { // screed bays
      vec2 t = w / 3.1 + k2 * 7.0, id = floor(t), e = (0.5 - abs(fract(t) - 0.5)) * 3.1;
      c *= 0.93 + 0.13 * sfHash(id + sd);
      c *= 1.0 - 0.42 * max(sfLine(e.x, 0.012, fw.x), sfLine(e.y, 0.012, fw.y));
    }
    // repaired strips of bitumen felt / waterproof paint
    vec2 pt = w / 7.3 + k * 11.0, pi = floor(pt), pf = fract(pt); vec4 h = sfHash4(pi + sd);
    if (h.x > 0.72) { vec2 q = abs(pf - 0.5 - (h.yz - 0.5) * 0.3) - vec2(0.1 + 0.22 * h.w, 0.07 + 0.1 * h.y); float in_ = smoothstep(0.012, -0.012, max(q.x, q.y) + (d.b - 0.5) * 0.02); c = mix(c, h.z > 0.55 ? vec3(0.09, 0.088, 0.085) * (0.8 + 0.6 * d.g) : lime * 0.95, in_ * 0.8); }
    // ponding: a dark damp centre and pale dried rings
    float pond = a.g * 0.6 + b.r * 0.4, ring = smoothstep(0.035, 0.0, abs(pond - 0.63)) + 0.5 * smoothstep(0.02, 0.0, abs(pond - 0.68));
    c = mix(c, c * vec3(0.52, 0.51, 0.47), smoothstep(0.61, 0.75, pond) * 0.75);
    c *= 1.0 - 0.28 * ring;
    // silt and black algae along the parapets, run-off lines pointing at them
    float edge = texture2D(uSfSite, (w - uSfSiteB.xy) * uSfSiteB.zw).r;
    c = mix(c, vec3(0.075, 0.075, 0.06), smoothstep(0.3, 0.95, edge * 0.8 + d.r * 0.25 + b.b * 0.2) * 0.62);
    c *= 1.0 - 0.3 * smoothstep(0.55, 0.95, gr.g) - 0.35 * smoothstep(0.45, 0.8, gr.r);
  } else {
    // parapet inside: damp from the floor, streaks from the coping; the cap collects dirt
    bool cap = vRfN.y > 0.5;
    float al = dot(w, normalize(vec2(vRfN.z, -vRfN.x) + 1e-4));
    float st = cap ? b.g : texture2D(uSfWall, vec2(al / 4.3, vRfW.y / 3.7)).b;
    c = mix(c, lime * 0.9, 0.5);
    c *= 1.0 - 0.55 * smoothstep(0.45, 0.95, st) - (cap ? 0.25 : 0.5 * smoothstep(0.35, 0.0, ht - 0.15 * d.r));
  }
  diffuseColor.rgb = c;
}`);
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `surf_roof2_${painted}`;
  return m;
}
