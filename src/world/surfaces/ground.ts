import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting } from '../materials';
import { GRASS_TONE, initSurfaceInputs, SURF_PARS, surfUniforms, tileColourMap } from './common';

/**
 * Weathered ground surfaces. One shader, one variant per kind, all laid out in world space (or along the path for
 * strips), so nothing tiles visibly:
 *   asphalt    pale dusty tarmac: two rotated grain samples, soft films of cement dust, faint wheel tracks, a few drips,
 *              rare fine cracks and repairs, sand along the kerbs. Strips use uv (s / width, 0..1 across); anything else is isotropic.
 *   plaza      600 × 300 "barcode" pavers in buff / grey / charcoal runs (uv × 6 m, u along the path)
 *   grey       400 × 200 two-grey concrete pavers with darker bands (uv × 6 m)
 *   interlock  zig-zag interlocking pavers (world space): the default campus ground
 *   slab       cast concrete with tarred expansion joints (world space)
 *   marble     green marble slabs (world space)
 *   lawn       uneven turf: dry and lush patches, bare spots, leafy ground under trees; darkens to thatch under the
 *              instanced blades (scatter.ts), which share its colour through sfGrass()
 *   soil       red Bengaluru earth with gravel, dry grass and weeds
 * Pavers: the colour of each unit comes from a one-texel-per-paver map sampled at the unit centre with the continuous
 * coordinate's gradients (sharp up close, mip + anisotropic filtering far away); joints are box-filtered per axis.
 * Every kind reads the site map: silt and moss near kerbs and walls, fallen leaves under trees, grass near lawns.
 */
export type GroundKind = 'asphalt' | 'plaza' | 'grey' | 'interlock' | 'slab' | 'marble' | 'soil' | 'lawn';
const KIND: Record<GroundKind, number> = { asphalt: 0, plaza: 1, grey: 2, interlock: 3, slab: 4, marble: 5, soil: 6, lawn: 7 };

const H = (hex: string) => new THREE.Color(hex);
const TILE_N = 64;
const tileMaps = new Map<GroundKind, THREE.Texture>();
function tileMap(kind: GroundKind): THREE.Texture {
  let t = tileMaps.get(kind);
  if (t) return t;
  const c = new THREE.Color();
  const jit = (base: THREE.Color, r: () => number, v: number, hue = 0.02) => { const k = 1 + (r() - 0.5) * 2 * v, h = (r() - 0.5) * 2 * hue; return c.setRGB(base.r * k * (1 + h), base.g * k, base.b * k * (1 - h)); };
  if (kind === 'plaza') {
    const pal = ['#bcae98', '#b3a48d', '#c2b6a2', '#b8a792', '#a9a59c', '#b2aea5', '#95938d'].map(H), dark = ['#66655f', '#706e68', '#5d5d5a'].map(H);
    // a course (y) carries a charcoal run a few pavers long now and then
    const runs: [number, number, number][] = [];
    const seedR = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5453; return s - Math.floor(s); };
    for (let y = 0; y < TILE_N; y++) runs.push([seedR(y) < 0.3 ? 1 : 0, Math.floor(seedR(y + 300) * TILE_N), 3 + Math.floor(seedR(y + 700) * 9)]);
    t = tileColourMap(TILE_N, 515, (x, y, r) => {
      const [on, d0, dl] = runs[y];
      if (on && ((x - d0 + TILE_N) % TILE_N) < dl && r() < 0.9) return jit(dark[Math.floor(r() * 3)], r, 0.1);
      return jit(pal[Math.floor(r() * pal.length)], r, 0.1);
    });
  } else if (kind === 'grey') {
    const a = H('#9d9a90'), b = H('#8c8a82'), d = H('#6c6b66');
    t = tileColourMap(TILE_N, 616, (x, y, r) => {
      if (y % 32 < 2 || x % 16 === 0) return jit(d, r, 0.1);
      return jit(r() < 0.55 ? a : b, r, 0.12, 0.03);
    });
  } else if (kind === 'interlock') {
    const pal = ['#878279', '#7d7971', '#8f8a80', '#847a6e'].map(H), red = H('#80594a');
    t = tileColourMap(TILE_N, 717, (x, y, r) => (r() < 0.012 ? jit(red, r, 0.15) : jit(pal[Math.floor(r() * 4)], r, 0.13, 0.03)));
  } else {
    const a = kind === 'marble' ? H('#55695f') : H('#8d8a83');
    t = tileColourMap(TILE_N, 818, (_x, _y, r) => jit(a, r, kind === 'marble' ? 0.16 : 0.09));
  }
  tileMaps.set(kind, t);
  return t;
}

/** Radius of the instanced blades around the camera (0: none); set by scatter.ts. */
export const uSfBlades = { value: 0.01 };

const PARS = /* glsl */ `
varying vec3 vSfW; varying vec2 vSfUv;
uniform sampler2D uSfTile; uniform sampler2D uSfSoil; uniform float uSfLanes; uniform float uSfBare;
${SURF_PARS}
uniform sampler2D uSfTurf; uniform sampler2D uSfLeafy; uniform float uSfBlades;
#ifdef SF_CITY
uniform sampler2D uSfCity; uniform vec3 uSfCityB;
#endif
${GRASS_TONE}
vec3 sfC; float sfR; vec2 sfN2; float sfOcc;
`;

const MAIN = /* glsl */ `
vec2 sfP = vSfW.xz;
vec2 sfDx = dFdx(sfP), sfDy = dFdy(sfP);
float sfPx = sqrt(max(dot(sfDx, sfDx), dot(sfDy, sfDy)));
float sfNear = 1.0 - smoothstep(0.02, 0.12, sfPx);
vec4 nL = texture2D(uSfNoise, sfP / 61.0), nM = texture2D(uSfNoise, sfP / 17.3 + 0.37), nS = texture2D(uSfNoise, sfP.yx / 4.1);
vec4 site = texture2D(uSfSite, (sfP - uSfSiteB.xy) * uSfSiteB.zw);
float sfLit = site.g;
sfN2 = vec2(0.0); sfOcc = 1.0;
#if SF_KIND == 0
  // ---------------------------------------------------------------- asphalt
  vec3 ga = texture2D(uSfGrain, sfP / 2.3).rgb; ga.gb -= 0.5;
  #if SF_DETAIL > 0
  { vec3 gb = texture2D(uSfGrain, vec2(0.8 * sfP.x - 0.6 * sfP.y, 0.6 * sfP.x + 0.8 * sfP.y) / 3.7 + 0.31).rgb; gb.gb -= 0.5;
    gb.gb = vec2(0.8 * gb.g + 0.6 * gb.b, 0.8 * gb.b - 0.6 * gb.g);
    ga = mix(ga, gb, smoothstep(0.35, 0.65, nM.b)); }
  #endif
  vec3 gr = texture2D(uSfGrunge, sfP / 9.7).rgb;
  float gl = ga.r;
  bool asLanes = vSfUv.y >= 0.0 && vSfUv.y <= 1.0;
  float across = asLanes ? vSfUv.y : 0.5;
  // pale grey, dusty tarmac (walks of 2024-26: about half as bright as the white kerbs), broad soft changes of tone
  float tone = nL.r * 0.55 + nM.r * 0.25 + gr.g * 0.2;
  sfC = mix(vec3(0.158, 0.156, 0.152), vec3(0.200, 0.197, 0.190), smoothstep(0.2, 0.8, tone)) * diffuse;
  sfC *= 0.3 + 1.4 * gl;
  sfR = 0.96; sfN2 = ga.gb * 0.9;
  // a film of cement dust, drawn out along the road, lies in the pores: the aggregate shows through its ragged edge
  vec2 rp = asLanes ? vSfUv * vec2(0.42, 1.15) + sfP / 900.0 : sfP / 9.0;
  vec4 nF = texture2D(uSfNoise, rp);
  float wv = nF.g * 0.42 + nL.g * 0.3 + nS.g * 0.16 + (gr.g - 0.42) * 0.42 + (0.5 - gl) * 0.22;
  // the first 60 m behind the main gate (tour 2025): thick pale dust along both sides with soft edges, the middle of the first
  // 18 m scrubbed dark by turning wheels as far as a joint straight across the road
  float gz = asLanes && sfP.y > -139.0 && sfP.y < -118.0 ? smoothstep(98.0, 110.0, sfP.x) : 0.0;
  if (gz > 0.0) {
    float mid = 1.0 - smoothstep(0.2, 0.42, abs(across - 0.5) + (nS.g - 0.5) * 0.22 + (nM.r - 0.5) * 0.16), scrub = mid * step(vSfUv.x, 1.5);
    wv += gz * (0.07 - 0.07 * mid) - 0.11 * scrub;
    sfC *= 1.0 - 0.14 * gz - 0.2 * scrub;
  }
  float film = smoothstep(0.46 - 0.03 * gz, 0.66 + 0.03 * gz, wv);
  sfC = mix(sfC, vec3(0.318, 0.308, 0.288) * (1.0 + 0.24 * gz) * diffuse * (0.78 + 0.44 * gl), film * (0.58 + 0.24 * gz));
  // wheel tracks are swept a little cleaner; a few small drips of oil between them
  float lane = fract(across * uSfLanes);
  float track = asLanes ? exp(-pow((lane - 0.28) / 0.1, 2.0)) + exp(-pow((lane - 0.74) / 0.1, 2.0)) : 0.0;
  sfC *= 1.0 - 0.09 * track * (0.4 + 0.6 * nM.a);
  float oil = asLanes ? exp(-pow((lane - 0.51) / 0.09, 2.0)) * 0.6 : 0.0;
  oil = (oil + 0.25 * smoothstep(0.6, 0.9, nM.a)) * smoothstep(0.7, 0.98, texture2D(uSfNoise, sfP / 1.9 + 0.11).g + (gl - 0.5) * 0.12);
  sfC *= 1.0 - 0.5 * oil;
  #if SF_DETAIL > 0
  float scuff = texture2D(uSfGrunge, sfP.yx / 27.0 + 0.2).b;
  sfC *= 1.0 - 0.14 * scuff;
  // cracks: fine ones, and only in a few stretches
  float ckMask = smoothstep(0.66, 0.84, nL.b);
  float ck = smoothstep(mix(0.97, 0.5, ckMask), mix(1.05, 0.8, ckMask), gr.r) * ckMask;
  sfC *= 1.0 - 0.42 * ck; sfN2 *= 1.0 - 0.5 * ck;
  // a repair now and then: a slightly darker, less dusty rectangle with a thin edge
  { vec2 pc = floor(sfP / vec2(7.9, 6.7)), pf = fract(sfP / vec2(7.9, 6.7)) * vec2(7.9, 6.7);
    vec4 ph = sfHash4(pc + 17.0);
    if (ph.x > 0.93) {
      vec2 hs = vec2(0.6 + 1.7 * ph.y, 0.4 + 1.1 * ph.z), ce = vec2(3.95, 3.35) + (ph.wz - 0.5) * 1.5;
      vec2 e = hs - abs(pf - ce) + (nS.rg - 0.5) * 0.1;
      float d = min(e.x, e.y), in_ = smoothstep(-0.03, 0.05, d);
      sfC = mix(sfC, vec3(0.128, 0.126, 0.122) * (0.5 + gl), in_ * (0.6 - 0.3 * film));
      sfC *= 1.0 - 0.3 * sfLine(abs(d), 0.02, sfPx);
    } }
  #endif
  // sand blown to the edges
  { float sand = smoothstep(0.12, 0.75, site.r + (nS.b - 0.5) * 0.4 + (nM.b - 0.5) * 0.3);
    sfC = mix(sfC, vec3(0.330, 0.292, 0.235) * (0.7 + 0.6 * gl), sand * 0.55); }
#elif SF_KIND <= 5
  // ---------------------------------------------------------------- unit paving
  #if SF_KIND == 1
    vec2 q = vSfUv.yx * 6.0; const vec2 sz = vec2(0.6, 0.3); const float shift = 0.5, jw = 0.006;
  #elif SF_KIND == 2
    vec2 q = vSfUv.yx * 6.0; const vec2 sz = vec2(0.4, 0.2); const float shift = 0.5, jw = 0.006;
  #elif SF_KIND == 3
    vec2 q = sfP; const vec2 sz = vec2(0.225, 0.1125); const float shift = 0.5, jw = 0.006;
  #elif SF_KIND == 4
    vec2 q = sfP; const vec2 sz = vec2(3.6, 3.0); const float shift = 0.0, jw = 0.018;
  #else
    vec2 q = sfP; const vec2 sz = vec2(1.2, 0.9); const float shift = 0.0, jw = 0.003;
  #endif
  vec2 qx = dFdx(q), qy = dFdy(q);
  vec2 fw = abs(qx) + abs(qy);
  vec2 qw = q;
  #if SF_KIND == 3 && SF_DETAIL > 0
    // zig-zag flanks
    qw += (abs(fract(q.yx / 0.075) - 0.5) - 0.25) * 0.05 * (1.0 - smoothstep(0.02, 0.06, fw.yx));
  #endif
  float row = floor(qw.y / sz.y);
  vec2 cell = vec2(qw.x / sz.x + shift * mod(row, 2.0), qw.y / sz.y);
  vec2 id = floor(cell), lp = (fract(cell) - 0.5) * sz;
  vec2 e2 = sz * 0.5 - abs(lp);
  float jj = max(mix(sfLine(e2.x, jw * 0.5, fw.x), jw / sz.x, smoothstep(0.35, 1.0, fw.x / sz.x)), mix(sfLine(e2.y, jw * 0.5, fw.y), jw / sz.y, smoothstep(0.35, 1.0, fw.y / sz.y)));
  #if SF_KIND == 4
    jj *= 1.0 - uSfBare; // cast in one go, no tarred joints
  #endif
  vec2 tuv = (id + 0.5) / ${TILE_N.toFixed(1)};
  vec2 tdx = qx / sz / ${TILE_N.toFixed(1)}, tdy = qy / sz / ${TILE_N.toFixed(1)};
  vec3 tile = textureGrad(uSfTile, tuv, tdx, tdy).rgb;
  vec3 tilt = textureGrad(uSfTilt, tuv * 0.5 + 0.13, tdx * 0.5, tdy * 0.5).rgb;
  vec3 gn = texture2D(uSfConc, sfP / 1.7 + tilt.b * 3.0).rgb; gn.gb -= 0.5;
  float gl = gn.r;
  vec3 gr = texture2D(uSfGrunge, sfP / 5.3 + tilt.r * 0.02).rgb;
  sfC = tile * diffuse;
  #if SF_KIND == 1
    // stretches of grey between the buff ones
    sfC = mix(sfC, vec3(dot(sfC, vec3(0.3, 0.5, 0.2))) * vec3(1.03, 1.0, 0.95), smoothstep(0.45, 0.7, nL.a) * 0.7);
  #endif
  sfC *= (0.86 + 0.28 * gl) * (0.83 + 0.34 * smoothstep(0.1, 0.9, nL.r * 0.45 + nM.r * 0.35 + gr.g * 0.2));
  sfR = 0.82; sfN2 = gn.gb * 0.8;
  #if SF_KIND == 5
    sfC *= 0.75 + 0.6 * smoothstep(0.3, 0.9, gr.g); sfC += vec3(0.1, 0.12, 0.11) * smoothstep(0.55, 0.9, texture2D(uSfGrunge, vec2(sfP.x + sfP.y * 0.6, sfP.y * 2.0) / 2.6 + tilt.b).r);
    sfR = 0.16 + 0.3 * smoothstep(0.5, 0.95, nM.r) + 0.1 * gr.g; sfN2 *= 0.12;
  #endif
  // each unit sits slightly out of level; its arrises are rounded
  float bev = 1.0 - smoothstep(0.004, 0.02, fw.x + fw.y);
  vec2 sl = vec2(0.0);
  #if SF_DETAIL > 0
    sl = (tilt.rg - 0.5) * (SF_KIND == 5 ? 0.012 : 0.06);
    #if SF_KIND != 5
      sl += sign(lp) * (1.0 - smoothstep(vec2(jw * 0.5), vec2(jw * 0.5 + 0.007), e2)) * 0.55 * bev;
    #endif
    { mat2 mp = mat2(sfDx, sfDy); float dt = mp[0][0] * mp[1][1] - mp[0][1] * mp[1][0];
      if (abs(dt) > 1e-12) { mat2 J = mat2(qx, qy) * inverse(mp); sfN2 += transpose(J) * sl; } }
  #endif
  // dirt packs into the joints and lies on the faces beside them; moss and grass near lawns, walls and shade
  float grow = clamp(site.b * 1.4 + site.r * 0.8 + sfLit * 0.5 - 0.25 + (nM.g - 0.5) * 0.9, 0.0, 1.0);
  float ed = min(e2.x, e2.y);
  float skirt = (1.0 - smoothstep(0.0, 0.03 + 0.05 * grow, ed)) * bev * (0.25 + 0.75 * nS.r);
  vec3 jc = mix(vec3(0.075, 0.062, 0.048), vec3(0.062, 0.085, 0.026), grow * smoothstep(0.35, 0.65, nS.g));
  sfC = mix(sfC, sfC * vec3(0.62, 0.55, 0.45), skirt * 0.6);
  #if SF_DETAIL > 0 && SF_KIND != 5
    // grass and moss swell out of some joints
    float tuft = smoothstep(0.5, 0.95, grow) * smoothstep(0.35, 0.8, nS.g);
    float gz = texture2D(uSfGrain, sfP / 0.55).r * 0.6 + texture2D(uSfGrain, sfP.yx / 1.3).r * 0.4;
    float tf = smoothstep(0.0, 0.25, tuft * (gz * 1.5 - 0.15) - ed / 0.045) * bev;
    jj = max(jj, tf); jc = mix(jc, vec3(0.07, 0.1, 0.028) * (0.4 + 1.3 * gz), tf); sl *= 1.0 - tf;
    // chipped corners and lost arrises filled with grit
    float chip = step(0.86, tilt.b) * (1.0 - smoothstep(0.02, 0.05, length(e2) + (gl - 0.5) * 0.05)) * bev;
    sfC = mix(sfC, vec3(0.13, 0.112, 0.088) * (0.6 + 0.8 * gl), chip);
  #endif
  sfC = mix(sfC, jc, jj * (SF_KIND == 5 ? 0.55 : 0.9)); sfR = mix(sfR, 0.95, jj);
  // stains: water marks, dark blotches, traffic grime
  float blot = smoothstep(0.55, 0.85, nM.a * 0.55 + gr.g * 0.45);
  sfC *= 1.0 - 0.3 * blot; sfC *= 1.0 - 0.28 * smoothstep(0.9, 0.97, nS.b * 0.45 + nM.b * 0.55);
  #if SF_KIND == 4
    float ck = smoothstep(mix(0.9, 0.4, smoothstep(0.55, 0.8, nL.b)), 1.0, texture2D(uSfGrunge, sfP / 7.9 + 0.4).r);
    sfC *= 1.0 - 0.65 * ck; sfC *= 1.0 - 0.22 * texture2D(uSfGrunge, sfP.yx / 23.0).b;
    sfN2.x += sin(sfP.y * 210.0) * 0.05 * (1.0 - smoothstep(0.004, 0.012, sfPx));
  #endif
#elif SF_KIND == 7
  // ---------------------------------------------------------------- lawn
  vec2 rp = vec2(0.8 * sfP.x - 0.6 * sfP.y, 0.6 * sfP.x + 0.8 * sfP.y);
  vec3 ta = texture2D(uSfTurf, sfP / 1.9).rgb;
  #if SF_DETAIL > 0
  ta = mix(ta, texture2D(uSfTurf, rp / 2.7 + 0.3).rgb, smoothstep(0.35, 0.65, nM.b));
  #endif
  vec4 gt = sfGrass(sfP, sfLit, site.r);
  vec3 trel = ta / vec3(0.1283, 0.1627, 0.0349);
  float gl = clamp(dot(trel, vec3(0.3, 0.6, 0.1)) * 0.5, 0.0, 1.0);
  sfC = gt.rgb * mix(vec3(dot(trel, vec3(0.333))), trel, 0.55);
  vec3 lf = mix(texture2D(uSfLeafy, sfP / 2.6).rgb, texture2D(uSfLeafy, rp / 3.7 + 0.6).rgb, smoothstep(0.35, 0.65, nM.r));
  float bare = clamp(gt.a * 1.5 - 0.35 + (gl - 0.5) * 0.9, 0.0, 1.0);
  sfC = mix(sfC, lf * vec3(0.72, 0.62, 0.52), bare);
  // darker thatch between the blades close to the camera
  float bd = distance(vSfW, cameraPosition);
  sfC *= mix(mix(0.62, 0.95, bare), 1.0, smoothstep(uSfBlades * 0.45, uSfBlades, bd));
  sfC *= 0.88 + 0.24 * nS.r;
  sfR = 0.97; vec3 gn = texture2D(uSfGrain, sfP / 1.3).rgb; sfN2 = (gn.gb - 0.5) * 1.4 + (nS.rg - 0.5) * 0.25;
  sfN2 *= sfNear;
#else
  // ---------------------------------------------------------------- soil
  vec3 sa = texture2D(uSfSoil, sfP / 3.1).rgb, sb = texture2D(uSfSoil, vec2(0.8 * sfP.x - 0.6 * sfP.y, 0.6 * sfP.x + 0.8 * sfP.y) / 5.3 + 0.4).rgb;
  sfC = mix(sa, sb, smoothstep(0.35, 0.65, nM.b)) * diffuse;
  vec3 gn = texture2D(uSfGrain, sfP / 2.9).rgb; float gl = gn.r;
  sfN2 = (gn.gb - 0.5) * 1.6;
  sfC *= 0.7 + 0.5 * nL.r; sfC = mix(sfC, vec3(dot(sfC, vec3(0.33))) * vec3(1.1, 0.98, 0.82), 0.35);
  sfR = 0.97;
  float gv = smoothstep(0.42, 0.62, nL.g * 0.5 + nM.g * 0.35 + nS.r * 0.15 + (gl - 0.5) * 0.4);
  #ifdef SF_CITY
  // the neighbourhood: scrub where the map is green, trodden grey dust with cement and litter between the houses, silt in the drains
  vec4 ct = texture2D(uSfCity, (sfP - uSfCityB.xy) * uSfCityB.z + 0.5);
  sfC = mix(sfC, vec3(0.262, 0.238, 0.205) * (0.62 + 0.76 * gl) * (0.8 + 0.4 * nM.r), ct.g * (0.72 + 0.28 * nS.g));
  gv = clamp(gv * 1.15 + ct.r * 0.75 - 0.35 + (nM.a - 0.5) * 0.5, 0.0, 1.0) * max(ct.r, 0.18 * (1.0 - ct.g));
  sfC = mix(sfC, vec3(0.052, 0.062, 0.045) * (0.7 + 0.6 * nM.r), ct.b); gv *= 1.0 - ct.b;
  sfR = mix(sfR, 0.35, ct.b); sfN2 *= 1.0 - 0.8 * ct.b;
  #endif
  sfC = mix(sfC, mix(vec3(0.17, 0.155, 0.062), vec3(0.085, 0.12, 0.034), nM.a) * (0.4 + 1.2 * gl), gv * 0.85 * (1.0 - uSfBare));
#endif
#if SF_KIND < 6
// ---- red silt washed against kerbs and walls, thin films elsewhere
float silt = clamp((site.r * 1.35 + (nM.b - 0.5) * 0.55 + (nS.r - 0.5) * 0.45 - 0.42) * 2.2, 0.0, 1.0) * smoothstep(0.02, 0.2, site.r);
silt = max(silt, 0.35 * smoothstep(0.7, 0.95, nL.b * 0.6 + nM.r * 0.4));
#if SF_KIND == 5
silt *= 0.35;
#endif
sfC = mix(sfC, vec3(0.205, 0.148, 0.098) * (0.55 + 0.9 * gl), silt * (SF_KIND == 0 ? 0.3 : 0.72) * (0.55 + 0.45 * gl));
sfR = mix(sfR, 0.97, silt); sfN2 *= 1.0 - 0.4 * silt;
#endif
#if SF_DETAIL > 0
// ---- fallen leaves: under trees, and blown against the kerbs
{ float dens = clamp(sfLit * (0.35 + 0.5 * nM.r) + smoothstep(0.35, 0.8, site.r) * 0.22 * smoothstep(0.4, 0.8, nM.g), 0.0, 0.8) * (1.0 - site.a);
  if (dens > 0.01) {
    vec4 l1 = sfLeaf(sfP, 0.095, dens, sfPx, sfN2);
    sfC = mix(sfC, l1.rgb, l1.a); sfR = mix(sfR, 0.8, l1.a);
    #if SF_DETAIL > 1
    vec4 l2 = sfLeaf(sfP.yx + 3.7, 0.142, dens * 0.8, sfPx, sfN2);
    sfC = mix(sfC, l2.rgb, l2.a); sfR = mix(sfR, 0.75, l2.a);
    #endif
  } }
#endif
diffuseColor.rgb = max(sfC, vec3(0.0));`;

export function groundMaterial(kind: GroundKind, o: { color?: THREE.ColorRepresentation; lanes?: number; soil?: THREE.Texture | null; /** slab: how far the joints are gone; soil: 0 = weeds and dry grass in patches, 1 = bare earth */ bare?: number; /** soil: map of the neighbourhood (city/ground.ts): R scrub, G trodden dust, B water; b = centre x, z, 1 / size */ city?: { map: THREE.Texture; b: THREE.Vector3 } } = {}): THREE.MeshStandardMaterial {
  initSurfaceInputs();
  const detail = getMaterialDetail();
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: 1, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms, {
      uSfTile: { value: kind === 'asphalt' || kind === 'soil' ? null : tileMap(kind) }, uSfLanes: { value: o.lanes ?? 2 }, uSfSoil: { value: o.soil ?? null }, uSfBare: { value: o.bare ?? 0 }, uSfBlades, ...(o.city ? { uSfCity: { value: o.city.map }, uSfCityB: { value: o.city.b } } : {}),
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSfW; varying vec2 vSfUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSfUv = uv;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSfW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n#define SF_KIND ${KIND[kind]}\n#define SF_DETAIL ${detail}\n${o.city ? '#define SF_CITY\n' : ''}${PARS}`)
      .replace('#include <map_fragment>', MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sfR, 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', `
{ vec2 g2 = clamp(sfN2, vec2(-0.8), vec2(0.8));
  normal = normalize(normal + (viewMatrix * vec4(g2.x, 0.0, g2.y, 0.0)).xyz); }`);
    // dust scatters light: no sheen across the road against the sun or under the lamps
    if (kind === 'asphalt') shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.4; material.specularColorBlended *= 0.4; material.specularF90 *= 0.3;');
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `ground_${kind}_${detail}${o.city ? '_city' : ''}`;
  return m;
}
