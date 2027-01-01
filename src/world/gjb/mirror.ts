import * as THREE from 'three';
import { worldUniforms } from '../materials';

/**
 * Polished stone floors that show the lamps over them (admission hall, tour 7:10–7:14: every line of light lies on the floor again,
 * wavering a little, broken at the joints). The mirror image is worked out in the floor's own shader: the ray goes up from the
 * stone to the height of the lamps, and what it meets there is a row of bright lines at known places. No extra drawing, no
 * dependence on what the picture happens to show (the screen-space reflections add walls and people).
 */
export interface Lines {
  /** the lines run along this axis, from a0 to a1 */ along: 'x' | 'z'; a0: number; a1: number;
  /** first line, distance to the next one, how many, half the width of one */ at: number; pitch?: number; n?: number; half: number;
  /** height of the lamps over the floor */ h: number;
}
const MAX = 6;
const PARS = /* glsl */ `
#define LM_N ${MAX}
uniform vec4 uLmA[LM_N], uLmB[LM_N]; uniform vec3 uLmK; uniform float uLmP;
float lmCov(float d, float w, float b) { return clamp(min(d + w, b) - max(d - w, -b), 0.0, 2.0 * b) / (2.0 * b); }
`;
const MAIN = /* glsl */ `
{
  vec3 lv = normalize(vKW - cameraPosition);
  if (kN.y > 0.9 && lv.y < -0.01) {
    // every slab lies a hair's breadth askew, and none is quite flat
    vec2 lp = vKW.xz, lc = lp / vec2(1.2, 0.6); lc.x += 0.5 * mod(floor(lc.y), 2.0);
    vec2 tilt = (sfHash4(floor(lc) + 3.0).xy - 0.5) * 0.9 + 0.55 * vec2(sin(lp.x * 3.7 + 2.1 * sin(lp.y * 2.3)), sin(lp.y * 4.3 + 1.7 * sin(lp.x * 2.9)));
    vec3 lr = reflect(lv, normalize(vec3(tilt.x * uLmK.x, 1.0, tilt.y * uLmK.x)));
    float sum = 0.0, blur = uLmK.y * (0.5 + 3.0 * roughnessFactor);
    for (int i = 0; i < LM_N; i++) {
      vec4 A = uLmA[i], B = uLmB[i]; if (A.w <= 0.0) break;
      float t = B.z / max(lr.y, 0.01); vec2 q = lp + lr.xz * t; if (B.w > 0.5) q = q.yx;
      float k = clamp(floor((q.x - A.x) / A.y + 0.5), 0.0, A.z), b = max(blur * t, 0.004 + 0.0016 * t * length(vKW - cameraPosition));
      sum += lmCov(q.x - A.x - k * A.y, A.w, b) * lmCov(q.y - 0.5 * (B.x + B.y), 0.5 * (B.y - B.x), b);
    }
    float fr = 0.045 + 0.955 * pow(1.0 + lv.y, 5.0);
    totalEmissiveRadiance += vec3(1.0, 0.975, 0.92) * min(sum, 1.0) * uLmK.z * fr * uLmP * smoothstep(0.62, 0.16, roughnessFactor);
  }
}
`;
const made = new Map<string, THREE.Material>();
/** `src` = a speckled stone of the kit (surfaces/detail.ts) on a floor; `k`: how uneven it lies, how dull it is, how bright the lamps are. */
export function lampMirror(src: THREE.Material, lines: Lines[], k: [number, number, number] = [0.0095, 0.0045, 11]): THREE.Material {
  const id = `${src.uuid}|${JSON.stringify(lines)}|${k}`, old = made.get(id); if (old) return old;
  if (lines.length > MAX) throw new Error(`lampMirror: ${lines.length} rows of lamps`);
  const A = Array.from({ length: MAX }, () => new THREE.Vector4()), B = Array.from({ length: MAX }, () => new THREE.Vector4());
  lines.forEach((l, i) => { A[i].set(l.at, l.pitch ?? 1, (l.n ?? 1) - 1, l.half); B[i].set(l.a0, l.a1, l.h, l.along === 'x' ? 1 : 0); });
  const m = src.clone();
  m.onBeforeCompile = (shader, renderer) => {
    src.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, { uLmA: { value: A }, uLmB: { value: B }, uLmK: { value: new THREE.Vector3(...k) }, uLmP: worldUniforms.uPower });
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${PARS}void main() {`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${MAIN}`);
  };
  m.customProgramCacheKey = () => `${src.customProgramCacheKey()}_lamps`;
  m.polygonOffset = true; m.polygonOffsetFactor = -0.5; m.polygonOffsetUnits = -2; // (much less than the other floors, util.ts: there is no ground under these, and seen from the steps below they would come through the walls)
  made.set(id, m);
  return m;
}
