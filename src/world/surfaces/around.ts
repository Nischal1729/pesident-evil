import * as THREE from 'three';

/**
 * Places from which the campus was photographed for the mirror image in coated glass (tools/surfaces/capture_around.mjs → surf/around.webp, one row each).
 * [x, y, z]: in the open, about 25 m in front of the large panes.
 */
export const AROUND: [number, number, number][] = [
  [113, 7, -58],   // promenade east of GJB
  [38, 13, -55],   // the Quad
  [-108, 9, -62],  // ground west of GJB
  [20, 13, -127],  // court between MRD and BE
  [102, 8, -126],  // drive from the gate
  [-10, 12, 19],   // behind the auditorium
];

const N = AROUND.length, f = (v: number): string => v.toFixed(5), blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
blank.needsUpdate = true;
/** surf/around.webp, set by initMaterials. */
export const aroundUniform = { uSfAround: { value: blank as THREE.Texture } };
/**
 * kAround(p, r, n): what a pane at p (facing n) sees along r. rgb = radiance as a share of the ambient light of the sky, a = 0 where the sky is open.
 * The pictures stand on a cylinder 48 m around their place. Two places fade into each other over a few metres.
 */
export const AROUND_PARS = /* glsl */ `
uniform sampler2D uSfAround;
vec4 kAround1(int i, vec3 c, vec3 p, vec3 r, float lod) {
  vec3 o = p - c; float a = max(dot(r.xz, r.xz), 0.004), b = dot(o.xz, r.xz), d = dot(o.xz, o.xz) - 2304.0, t = (-b + sqrt(max(b * b - a * d, 0.0))) / a;
  vec3 q = normalize(o + r * t); float e = clamp((degrees(asin(q.y)) + 10.0) / 72.0, 0.003, 0.997);
  vec4 k = textureLod(uSfAround, vec2(atan(q.x, q.z) / 6.2831853, (float(i) * 208.0 + 8.0 + e * 192.0) / ${f(N * 208)}), lod);
  k.rgb *= 2.0; k.a *= 1.0 - smoothstep(0.93, 0.99, e); return k;
}
vec4 kAround(vec3 p, vec3 r, vec3 n, float lod) {
  const vec3 C[${N}] = vec3[](${AROUND.map((c) => `vec3(${c.map(f).join(', ')})`).join(', ')});
  vec2 s = p.xz + n.xz * 28.0; int i0 = 0, i1 = 0; float d0 = 1e9, d1 = 1e9;
  for (int i = 0; i < ${N}; i++) { float d = distance(s, C[i].xz); if (d < d0) { d1 = d0; i1 = i0; d0 = d; i0 = i; } else if (d < d1) { d1 = d; i1 = i; } }
  vec4 k = kAround1(i0, C[i0], p, r, lod); float w = 0.5 - 0.5 * smoothstep(0.0, 5.0, d1 - d0);
  return w > 0.01 ? mix(k, kAround1(i1, C[i1], p, r, lod), w) : k;
}
`;
