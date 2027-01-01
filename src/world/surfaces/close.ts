import type * as THREE from 'three';
import { getMaterialDetail } from '../materials';
import { surfUniforms } from './common';

/**
 * Fine grain for props seen from arm's length, where their atlas runs out of texels: uneven tone, sheen and a hint of relief,
 * mapped from the model's own coordinates (the axis each face looks along). Fades out at 8 m; nothing at the lowest detail.
 * `weave`: woven sacking, threads of 4 mm with slubs. Call it first in onBeforeCompile, before its includes are replaced.
 */
export function closeDetail(sh: THREE.WebGLProgramParametersWithUniforms, weave = false): void {
  if (getMaterialDetail() < 1) return;
  sh.uniforms.uSfNoise = surfUniforms.uSfNoise;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vClP, vClN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClP = position; vClN = normal;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vClP, vClN; uniform sampler2D uSfNoise; float clR = 1.0; vec2 clN = vec2(0.0), clX, clY;')
    .replace('#include <color_fragment>', `#include <color_fragment>
{ float cf = 1.0 - smoothstep(${weave ? '7.0, 16.0' : '4.0, 8.0'}, vViewPosition.z); vec3 ca = abs(vClN), cx = dFdx(vClP), cy = dFdy(vClP);
  if (cf > 0.0) {
    int k = ca.y > max(ca.x, ca.z) ? 1 : (ca.x > ca.z ? 0 : 2);
    vec2 q = k == 1 ? vClP.xz : k == 0 ? vClP.zy : vClP.xy, qx = k == 1 ? cx.xz : k == 0 ? cx.zy : cx.xy, qy = k == 1 ? cy.xz : k == 0 ? cy.zy : cy.xy;
    vec4 a = textureGrad(uSfNoise, q / 0.11, qx / 0.11, qy / 0.11) - 0.5, b = textureGrad(uSfNoise, q / 0.47 + 0.3, qx / 0.47, qy / 0.47) - 0.5;
    float t = a.r * 0.13 + b.g * 0.16; vec2 n = a.ba * 0.07;
${weave ? `    vec2 s1 = vec2(0.34, 0.02), s2 = vec2(0.02, 0.34);
    float u1 = textureGrad(uSfNoise, q / s1, qx / s1, qy / s1).b - 0.5, u2 = textureGrad(uSfNoise, q / s2, qx / s2, qy / s2).b - 0.5;
    vec2 th = q * 785.4, fw = (abs(qx) + abs(qy)) * 785.4; float near = 1.0 - smoothstep(1.2, 3.0, max(fw.x, fw.y));
    float w = sin(th.x) * sin(th.y), hole = smoothstep(0.55, 1.0, max(cos(th.x * 0.5) * cos(th.x * 0.5), cos(th.y * 0.5) * cos(th.y * 0.5)));
    t += (u1 + u2) * 0.34 + near * (w * 0.12 - 0.16 * hole); n += vec2(u2, u1) * 0.22 + near * vec2(cos(th.x), cos(th.y)) * 0.1;` : ''}
    clR = 1.0 + (a.g * 0.3 + b.b * 0.34) * cf; clN = n * cf; clX = qx; clY = qy;
    diffuseColor.rgb *= 1.0 + t * cf;
  } }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * clR, 0.04, 1.0);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (dot(clN, clN) > 0.0) { // tangent frame from the same coordinates, as getTangentFrame does
  vec3 e0 = cross(dFdy(-vViewPosition), normal), e1 = cross(normal, dFdx(-vViewPosition)), T = e0 * clX.x + e1 * clY.x, B = e0 * clX.y + e1 * clY.y;
  float d = max(dot(T, T), dot(B, B)); if (d > 0.0) normal = normalize(normal + (T * clN.x + B * clN.y) * inversesqrt(d) * faceDirection * smoothstep(0.25, 0.7, roughnessFactor));
}`);
}
