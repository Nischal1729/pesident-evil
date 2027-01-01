import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting, textureMeanRGB, type PBRSet } from '../materials';
import { AROUND_PARS, aroundUniform } from './around';
import { SURF_PARS, surfUniforms } from './common';
import { RIM_COLOR, RIM_FRAG_PARS, RIM_NORMAL, RIM_VERT, RIM_VERT_PARS } from './rim';

/**
 * Weathered detail materials for vertex-coloured kit geometry (kit.ts). The vertex colour is the albedo; textures only
 * add grain. Weathering is evaluated in world space and works on any geometry:
 *   - run-off streaks below the top edge of every box / wall quad (GeoBuffer writes the attribute aRim.x = 1 + metres below
 *     the top edge; geometry without it, 0, gets none), drip marks elsewhere,
 *   - damp, algae and mud rising from the ground (ground height from the site map),
 *   - grime and scuffs on horizontal faces,
 *   - sheltered places (site map A) stay cleaner; indoors (aRim.x < 0, GeoBuffer `dry`) walls are clean roller-painted
 *     plaster, only scuffed a little at the foot and touched at hand height.
 *   render    plaster / stone cladding / satin paint: normalised texture grain
 *   chips     speckled granite, honed or polished (photographed, surf/chips.jpg): slabs with slight tone steps and thin joints on floors
 *   wood      photographed grain (surf/wood.jpg) along the length of every piece, UVs in metres (GeoBuffer `grain`): veneer,
 *             `boards` = laminate panels printed with knotty pine, `parquet` = lacquered strip floor
 */
export interface DetailOpts { key: string; kind: 'render' | 'chips' | 'wood'; roughness: number; normalScale?: number; roughVar?: number; dirt: number; grain?: number; env?: number; /** render only: 0..1, how much whites are dulled outdoors (1 = dusty old paint) */ dull?: number;
  /** render: cladding joints (stone panels); flaked paint and hairline cracks over grey plaster. chips: metres per texture repeat; share of the coarse black-and-white crystals. */
  joints?: number; chips?: number; /** faces between two ground levels: how far in front of the face (m) its ground height is read */ step?: number; /** wood: 'boards', 'parquet', 'block' = glued staves; chips: 'marble' = white slabs with grey veins (dark ones: pale flecks) */ board?: 'boards' | 'parquet' | 'marble' | 'block' }

const PARS = /* glsl */ `
varying float vKT; varying vec3 vKW; varying vec2 vKUv;
uniform vec4 uKit; // roughness variation, dirt, texture grain, joints (chips: metres per texture repeat, 0 = 1.3: crystals of about 1 cm)
uniform float uKitChips, uKitDull;
uniform sampler2D uSfWall; uniform sampler2D uSfPlace; uniform sampler2D uSfChips; uniform sampler2D uSfWood;
${SURF_PARS}
float kRough, kIn; vec3 kN, kBump;
`;

const MAIN = /* glsl */ `
{
  kN = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 P = vKW;
  float hz = smoothstep(0.55, 0.8, abs(kN.y));
  vec2 kT = normalize(vec2(kN.z, -kN.x) + vec2(1e-4, 0.0));
  float along = dot(P.xz, kT);
  vec2 sUv = (P.xz - uSfSiteB.xy) * uSfSiteB.zw;
  vec4 pl = texture2D(uSfPlace, sUv);
  if (sUv.x < 0.0 || sUv.y < 0.0 || sUv.x > 1.0 || sUv.y > 1.0) pl = vec4(0.0);
  #ifdef KIT_STEP
  pl.g = texture2D(uSfPlace, sUv + kN.xz * KIT_STEP * uSfSiteB.zw).g; // a wall between two levels: the ground in front of it
  #endif
  kIn = step(vKT, -0.5); kBump = vec3(0.0);
  float yg = P.y - pl.g * 3.4, outd = (1.0 - pl.a * 0.85) * (1.0 - kIn);
  vec4 n1 = texture2D(uSfNoise, P.xz / 13.0 + P.y * 0.043), n2 = texture2D(uSfNoise, mix(vec2(along, P.y), P.zx, step(0.5, hz)) / 3.7);
  float K = uKit.y;
  kRough = 1.0;
  #if KIT_KIND == 1
    // speckled granite: chip texture in the plane of the face; slabs with thin joints on the floors
    vec2 cp = hz > 0.5 ? P.xz : vec2(along, P.y);
    vec2 cx = dFdx(cp), cy = dFdy(cp);
    float cs = uKit.w > 0.0 ? uKit.w : 1.3;
    vec2 sz = vec2(1.2, 0.6);
    #ifdef KIT_MARBLE
    // every slab is its own cut of the sheet, half of them turned round
    sz = vec2(1.22, 0.76); vec2 mc = cp / sz; mc.x += 0.5 * mod(floor(mc.y), 2.0);
    vec4 mh = sfHash4(floor(mc) + 7.0); float mf = mh.z < 0.5 ? -1.0 : 1.0;
    float mr = textureGrad(uSfChips, vec2(cp.x * 0.8 - cp.y * 0.6, cp.x * 0.6 + cp.y * 0.8) * mf / 2.2 + mh.xy, vec2(cx.x * 0.8 - cx.y * 0.6, cx.x * 0.6 + cx.y * 0.8) / 2.2, vec2(cy.x * 0.8 - cy.y * 0.6, cy.x * 0.6 + cy.y * 0.8) / 2.2).b * 2.0;
    vec3 ch = vec3(0.6);
    { float dk = smoothstep(0.2, 0.08, vColor.g); diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.03, mr, 0.72), diffuseColor.rgb * 0.8 + vec3(0.03, 0.034, 0.032) * smoothstep(0.24, 0.6, 1.0 - mr), dk); }
    #else
    vec3 ch = texture2D(uSfChips, cp / cs).rgb;
    #if KIT_DETAIL > 0
    ch = mix(ch, texture2D(uSfChips, vec2(0.8 * cp.x - 0.6 * cp.y, 0.6 * cp.x + 0.8 * cp.y) / (cs * 0.806) + 0.31).rgb, step(0.5, n1.b));
    #endif
    diffuseColor.rgb *= mix(1.0, mix(ch.g, ch.r, uKitChips) * 2.0, uKit.z * (hz > 0.5 ? 0.8 : 1.0));
    #endif
    if (hz > 0.5) { diffuseColor.rgb *= vec3(0.76, 0.74, 0.7); kRough *= 1.7; }
    kRough *= 1.18 - 0.28 * min(ch.r * 1.6, 1.0); // dark mica is duller
    if (hz > 0.5) {
      vec2 c = cp / sz; c.x += 0.5 * mod(floor(c.y), 2.0);
      vec2 e = (0.5 - abs(fract(c) - 0.5)) * sz, fw = abs(cx) + abs(cy);
      float h = sfHash(floor(c));
      diffuseColor.rgb *= 0.94 + 0.12 * h;
      float j = max(mix(sfLine(e.x, 0.0015, fw.x), 0.0025, smoothstep(0.4, 1.0, fw.x)), mix(sfLine(e.y, 0.0015, fw.y), 0.005, smoothstep(0.3, 0.6, fw.y)));
      diffuseColor.rgb *= 1.0 - 0.55 * j; kRough *= 0.9 + 0.35 * h; kRough = mix(kRough, 4.0, j);
    }
  #elif KIT_KIND == 2
    // timber: the grain runs along v
    #if KIT_KIND == 2 && defined(KIT_BOARDS)
      // laminate panels of 0.62 x 2.44 m with a print of knotty pine, the rows shifted against each other, dark open joints
      vec2 wq = vKUv / vec2(0.62, 2.44); float wc = floor(wq.x); wq.y += fract(wc * 0.382);
      vec2 wi = vec2(wc, floor(wq.y)), we = (0.5 - abs(fract(wq) - 0.5)) * vec2(0.62, 2.44), wf = fwidth(vKUv);
      float wh = sfHash(wi + 17.0), wr = textureGrad(uSfWood, (vKUv + vec2(floor(wh * 16.0) * 0.1125, wh * 7.0)) / 1.8, dFdx(vKUv) / 1.8, dFdy(vKUv) / 1.8).r * 2.0;
      wr = mix(1.0, wr, uKit.z) * (0.93 + 0.14 * sfHash(wi + 3.0));
      wr *= 1.0 - 0.7 * max(mix(sfLine(we.x, 0.0018, wf.x), 0.006, smoothstep(0.1, 0.5, wf.x)), sfLine(we.y, 0.0018, wf.y));
    #elif defined(KIT_BLOCK)
      // staves of 11 x 52 cm glued up to a board, every one from another tree
      vec2 wq = vKUv / vec2(0.11, 0.52); float wc = floor(wq.x); wq.y += sfHash(vec2(wc, 3.0)) * 5.0;
      vec2 wi = vec2(wc, floor(wq.y)), we = (0.5 - abs(fract(wq) - 0.5)) * vec2(0.11, 0.52), wf = fwidth(vKUv);
      float wh = sfHash(wi + 17.0), wr = textureGrad(uSfWood, (vKUv + vec2(floor(wh * 16.0) * 0.1125, wh * 7.0)) / 1.1, dFdx(vKUv) / 1.1, dFdy(vKUv) / 1.1).g * 2.0;
      wr = mix(1.0, wr, uKit.z) * (0.8 + 0.34 * sfHash(wi + 3.0));
      wr *= 1.0 - 0.3 * max(sfLine(we.x, 0.0007, wf.x), sfLine(we.y, 0.0007, wf.y));
    #elif defined(KIT_PARQUET)
      float wr = mix(1.0, texture2D(uSfWood, vKUv / vec2(1.37, 2.6)).b * 2.0, uKit.z);
    #else
      float wr = mix(1.0, texture2D(uSfWood, vKUv / vec2(0.8, 1.5)).g * 2.0, uKit.z) * (0.93 + 0.14 * n2.g);
    #endif
    diffuseColor.rgb *= pow(vec3(wr), vec3(0.88, 1.04, 1.18)); // the dark of the grain is redder
    kRough *= 1.25 - 0.25 * min(wr, 1.6);
  #else
    diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb, kIn); // indoors: an even coat of paint
    diffuseColor.rgb *= 0.955 + 0.09 * (n1.a * 0.6 + n2.a * 0.4) * (1.0 - 0.5 * kIn) + 0.02 * kIn;
    // outdoor whites are dusty: compress albedo above 0.42 so nothing comes near 1
    { float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), t = 0.42 + max(l - 0.42, 0.0) * 0.42; diffuseColor.rgb *= mix(1.0, min(1.0, t / max(l, 1e-3)), mix((0.35 + 0.65 * outd) * uKitDull, 0.15, kIn)); }
    #if KIT_DETAIL > 0
    float wft = vKT > 0.5 ? vKT - 1.0 : 50.0;
    if (hz < 0.5 && uKit.w > 0.0 && wft < 49.0) {
      // stone cladding: 1.5 x 0.75 m panels in half bond, thin dark joints, a slight tone step per panel (cream stone only:
      // near-white walls in the same key are smooth render)
      vec2 jp = vec2(along / 1.5, wft / 0.75); float row = floor(jp.y); jp.x += 0.5 * mod(row, 2.0);
      vec2 je = (0.5 - abs(fract(jp) - 0.5)) * vec2(1.5, 0.75), jw = vec2(fwidth(along), fwidth(P.y));
      float jn = max(sfLine(je.x, 0.003, jw.x), wft > 0.2 ? sfLine(je.y, 0.003, jw.y) : 0.0);
      diffuseColor.rgb *= mix(1.0, (1.0 + (0.09 * sfHash(vec2(floor(jp.x), row)) - 0.05) * uKitDull) * (1.0 - 0.5 * jn), smoothstep(0.04, 0.09, vColor.r - vColor.b));
    }
    #ifdef KIT_JOINTS
    { // the dark grey pieces of this key (plinths, fascias, parapets) are flamed granite
      float dk = smoothstep(0.13, 0.09, dot(vColor.rgb, vec3(0.3333)));
      diffuseColor.rgb *= mix(1.0, texture2D(uSfChips, mix(vec2(along, P.y), P.xz, step(0.5, hz)) / 0.9).g * 2.0, dk * 0.9);
      K *= 1.0 - 0.7 * dk;
    }
    #endif
    vec4 n3 = texture2D(uSfNoise, mix(vec2(along, P.y), P.xz, step(0.5, hz)) / 0.83);
    { // indoors: the trowel's and the roller's marks
      vec2 kb = (n3.rg - 0.5) * 0.05 * kIn * smoothstep(0.03, 0.1, roughness - 0.4);
      kBump = hz > 0.5 ? vec3(kb.x, 0.0, kb.y) : vec3(kT.x * kb.x, kb.y, kT.y * kb.x);
      kRough *= 1.0 - 0.22 * kIn;
      // scuffs along the skirting, hands at the height of hands
      float ab = -vKT - 1.0;
      if (kIn > 0.5 && hz < 0.5 && ab < 2.0) {
        float sc = smoothstep(0.34, 0.0, ab) * smoothstep(0.35, 0.9, n3.b * 0.5 + n2.r * 0.5), ha = smoothstep(0.45, 0.0, abs(ab - 1.15)) * smoothstep(0.55, 0.95, n2.g * 0.7 + n3.a * 0.3);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.58, 0.52), clamp(sc * 0.6 + ha * 0.28, 0.0, 1.0) * (0.3 + 0.7 * step(0.1, vColor.g)));
        kRough *= 1.0 - 0.12 * ha;
      }
    }
    if (hz < 0.5 && uKitChips > 0.0) {
      // paint flaking off near the ground and along top edges, hairline cracks
      float low = smoothstep(1.1, 0.0, yg), topE = smoothstep(0.12, 0.0, wft), fl = smoothstep(0.77, 0.8, n2.g * 0.42 + n3.r * 0.42 + 0.31 * max(low, topE) - 0.05) * uKitChips * outd;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.255, 0.23) * (0.8 + 0.4 * n3.b), fl * 0.85);
      diffuseColor.rgb *= 1.0 - 0.26 * uKitChips * outd * smoothstep(0.5, 0.8, texture2D(uSfGrunge, vec2(along, P.y) / 5.3).r) * step(0.45, n1.r);
      kRough += fl * 0.4;
    }
    #endif
  #endif
  kRough *= 1.0 + (n2.r - 0.5) * 2.0 * uKit.x;
  #if KIT_DETAIL > 0
  if (K > 0.0) {
    if (hz < 0.5) {
      float ft = vKT > 0.5 ? vKT - 1.0 : 50.0;
      vec2 dp = vec2(dFdx(along), dFdy(along)), dq = vec2(dFdx(P.y), dFdy(P.y));
      float L = 1.5 + 1.8 * n1.r;
      float run = ft < L ? textureGrad(uSfWall, vec2(along / 4.7 + n1.b * 0.02, clamp(1.0 - ft / L, 0.01, 0.99)), vec2(dp.x / 4.7, -dq.x / L), vec2(dp.y / 4.7, -dq.y / L)).r : 0.0;
      run *= 0.35 + 0.85 * smoothstep(0.2, 0.75, n1.g);
      float drip = smoothstep(0.55, 0.95, textureGrad(uSfWall, vec2(along / 3.1, P.y / 4.3), vec2(dp.x / 3.1, dq.x / 4.3), vec2(dp.y / 3.1, dq.y / 4.3)).b) * smoothstep(0.4, 0.85, n1.a);
      float st = clamp((run * 1.1 + drip * 0.35) * outd * K, 0.0, 0.8);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.37, 0.38, 0.34), st);
      if (yg > -0.2 && yg < 2.0) {
        float bs = textureGrad(uSfWall, vec2(along / 4.1 + 0.37, clamp(yg / 1.5, 0.01, 0.99)), vec2(dp.x / 4.1, dq.x / 1.5), vec2(dp.y / 4.1, dq.y / 1.5)).g;
        float kb = K * mix(1.0, 0.5, pl.a) * (1.0 - kIn);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.42, 0.34), clamp(bs * kb * (0.4 + 0.9 * n1.r), 0.0, 0.8));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.225, 0.16, 0.11), smoothstep(0.35, 0.0, yg - 0.18 * n2.b) * 0.55 * kb);
      }
      kRough = mix(kRough, 1.6, st);
    } else if (kN.y > 0.0) {
      // tops and floors: trodden-in grime, puddle marks, scuffs
      vec3 gr = texture2D(uSfGrunge, P.xz / 6.3).rgb;
      float gm = smoothstep(0.45, 0.9, gr.g * 0.55 + n1.g * 0.45) * (0.4 + 0.6 * outd);
      diffuseColor.rgb *= 1.0 - 0.34 * K * gm;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.125), K * 0.3 * smoothstep(0.35, 0.8, texture2D(uSfSite, sUv).r * 0.8 + n2.r * 0.35) * outd);
      kRough *= 1.0 + K * (0.9 * gm + 0.5 * gr.b);
    } else diffuseColor.rgb *= 1.0 - 0.2 * K * outd * smoothstep(0.5, 0.9, n1.r); // damp patches on undersides, hardly any indoors
  }
  #endif
}`;

/** Arrises (rim.ts) by kind, render / chips / wood: width and wear. Plaster and paint chip unevenly, polished stone hardly at all. */
const RIM_WIDE = ['0.7 + 0.9 * textureLod(uSfNoise, vKW.xy * 1.7 + vKW.z * 1.3, rimL).g', '0.9', '1.0'], RIM_WEAR = ['0.5 * smoothstep(0.35, 0.8, textureLod(uSfNoise, vKW.zy * 2.3 + vKW.x, rimL).r)', '0.12', '0.1 + 0.5 * smoothstep(0.4, 0.8, textureLod(uSfNoise, vKW.xy * 1.9 + vKW.z * 2.1, rimL).r)'];

let wallSet: PBRSet | null = null;
export function setDetailRender(s: PBRSet | null): void { wallSet = s; }
/** Weathered painted render for wall geometry built outside a WorldKit (GeoBuffers with vertex colours). */
export function renderWallMaterial(): THREE.MeshStandardMaterial {
  return wallSet ? detailMaterial(wallSet, { key: 'plaster', kind: 'render', roughness: 0.9, normalScale: 0.7, dirt: 0.9, chips: 1, step: 2.2 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
}
export function detailMaterial(set: PBRSet, o: DetailOpts): THREE.MeshStandardMaterial {
  const useMap = o.kind === 'render' && !!set.map;
  const [r, g, b] = useMap ? textureMeanRGB(set.map, 0.45) : [1, 1, 1];
  const m = new THREE.MeshStandardMaterial({
    map: useMap ? set.map : null, normalMap: useMap ? set.normalMap : null, vertexColors: true,
    color: new THREE.Color(1 / Math.max(r, 0.02), 1 / Math.max(g, 0.02), 1 / Math.max(b, 0.02)).multiplyScalar(o.kind === 'chips' ? 0.84 : 1),
    roughness: o.roughness, metalness: 0, envMapIntensity: o.env ?? 1,
  });
  if (useMap && set.normalMap) m.normalScale.setScalar(o.normalScale ?? 0.5);
  const detail = getMaterialDetail(), kind = { render: 0, chips: 1, wood: 2 }[o.kind];
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms, { uKit: { value: new THREE.Vector4(o.roughVar ?? 0.15, o.dirt, o.grain ?? 1, o.joints ?? 0) }, uKitChips: { value: o.chips ?? 0 }, uKitDull: { value: o.dull ?? 1 } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying float vKT; varying vec3 vKW; varying vec2 vKUv;${RIM_VERT_PARS}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvKT = aRim.x; vKUv = uv;${detail > 0 ? RIM_VERT : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 kw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  kw = instanceMatrix * kw;
#endif
  vKW = (modelMatrix * kw).xyz; }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n#define KIT_KIND ${kind}\n#define KIT_DETAIL ${detail}\n${o.kind === 'render' && o.joints ? '#define KIT_JOINTS\n' : ''}${o.board ? `#define KIT_${o.board.toUpperCase()}\n` : ''}${o.step ? `#define KIT_STEP ${o.step.toFixed(2)}\n` : ''}${PARS}${detail > 0 ? RIM_FRAG_PARS : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${MAIN}${detail > 0 ? RIM_COLOR(RIM_WIDE[kind], RIM_WEAR[kind]) : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * kRough, 0.04, 1.0);');
    if (kind === 0 && detail > 0) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `vec3 kGeo = normal;
#include <normal_fragment_maps>
normal = normalize(mix(normal, kGeo, kIn * 0.75) + (viewMatrix * vec4(kBump, 0.0)).xyz);`);
    if (detail > 0) shader.fragmentShader = shader.fragmentShader.replace(kind === 0 ? '(viewMatrix * vec4(kBump, 0.0)).xyz);' : '#include <normal_fragment_maps>', (q) => q + RIM_NORMAL);
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `kit5_${kind}_${detail}_${useMap ? 1 : 0}_${o.step ?? 0}_${o.kind === 'render' && o.joints ? 1 : 0}_${o.board ?? ''}`;
  return m;
}

/** Painted kerb blocks (Campus.kerbStrip): black / white paint worn to concrete, chipped edges, tyre scuffs, mud at the foot. */
export function kerbMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.86 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKW; varying vec2 vKUv;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvKW = (modelMatrix * vec4(transformed, 1.0)).xyz; vKUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKW; varying vec2 vKUv;\n' + SURF_PARS + '\nfloat kWear;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ float id = floor(vKUv.x), f = fract(vKUv.x), odd = mod(id, 2.0), h = sfHash(vec2(id, floor(vKW.x * 0.02))), fw = fwidth(vKUv.x);
  float far = smoothstep(0.35, 1.0, fw);
  vec2 q = vec2(vKW.x + vKW.z, vKW.y * 2.0 + vKW.x - vKW.z);
  vec4 a = texture2D(uSfNoise, q / 0.71), b = texture2D(uSfNoise, q / 3.9), g = texture2D(uSfNoise, q / 0.17);
  vec3 conc = vec3(0.33, 0.315, 0.285) * (0.75 + 0.5 * g.r);
  float pt = mix(odd, 0.5, far);
  vec3 paint = mix(vec3(0.035, 0.034, 0.033), vec3(0.56, 0.54, 0.49), pt) * (0.85 + 0.3 * b.r);
  float je = min(f, 1.0 - f), top = smoothstep(0.7, 1.0, vKUv.y);
  // repainted every year: worn on the arris and at the joints, a few small flakes, dust from the road
  kWear = smoothstep(0.66, 0.78, a.g * 0.42 + b.g * 0.28 + g.b * 0.2 + 0.1 * smoothstep(0.06, 0.0, je) + 0.13 * (1.0 - abs(vKUv.y - 0.88) * 8.0) * step(abs(vKUv.y - 0.88), 0.125) + (h - 0.5) * 0.12);
  vec3 c = mix(paint, conc, kWear * 0.85);
  c = mix(c, vec3(0.035), smoothstep(0.78, 0.92, texture2D(uSfNoise, vec2(q.x / 2.3, vKW.y * 3.1)).r) * (1.0 - top) * 0.45); // tyre rub
  c = mix(c, vec3(0.2, 0.16, 0.12), 0.06 + smoothstep(0.34, 0.0, vKUv.y - 0.22 * a.r) * 0.5); // road dust, splashed at the foot
  c *= 1.0 - 0.16 * top * smoothstep(0.45, 0.8, b.b);
  c *= 1.0 - 0.75 * smoothstep(0.03, 0.012, je) * (1.0 - far);
  diffuseColor.rgb *= c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.62, 0.95, kWear);');
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => 'kit_kerb3';
  return m;
}

/** Kit glazing: tinted dielectric with run-off dust; the sky reflection fades out under roofs (site map A). */
/** Vertex colour of solar-control glass for the kit's 'glass' key: `c` tints a strong mirror image instead of a dark pane (the shader reads values above 1 as "coated"). */
export const coated = (c: THREE.Color): THREE.Color => new THREE.Color(c.r + 1, c.g + 1, c.b + 1);
export function kitGlassMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.05 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfUniforms, aroundUniform);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvKW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKW; uniform sampler2D uSfWall; uniform sampler2D uSfPlace;\n' + SURF_PARS + '\nfloat kDust, kIn, kCoat; vec3 kWave;\n' + AROUND_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
kCoat = step(1.0, min(vColor.r, min(vColor.g, vColor.b)));
if (kCoat > 0.5) diffuseColor.rgb -= 1.0;
{ vec2 gu = (vKW.xz - uSfSiteB.xy) * uSfSiteB.zw; vec4 gp = texture2D(uSfPlace, gu); kIn = gp.a;
  vec2 gt = vec2(dFdx(vKW.x), dFdx(vKW.z)); vec2 gq = vec2(dFdy(vKW.x), dFdy(vKW.z)); gt = dot(gt, gt) > dot(gq, gq) ? gt : gq; gt = abs(gt.x) > abs(gt.y) ? gt * sign(gt.x) : gt * sign(gt.y);
  vec2 gw = vec2(dot(vKW.xz, normalize(gt + vec2(1e-6))), vKW.y); // along the pane, whichever way it faces
  float dr = texture2D(uSfWall, gw / vec2(1.7, 2.6)).b, dn = texture2D(uSfNoise, gw / 3.1).g;
  // toughened panes are never quite flat: straight lines in the mirror image bend a little
  vec3 wv = texture2D(uSfNoise, gw / vec2(5.3, 3.7)).rgb - 0.5; kWave = vec3(wv.r, wv.b * 1.4, wv.g) * 0.008;
  kDust = clamp(smoothstep(0.3, 1.0, dr) * 0.045 + smoothstep(0.9, 0.0, vKW.y - gp.g * 3.4) * 0.25 * dn + dn * 0.05, 0.0, 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.28, 1.0, kCoat), vec3(0.3, 0.27, 0.22), kDust * mix(0.7, 0.35, kCoat)); }`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.82, kCoat);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += kDust * 0.5;')
      .replace('#include <lights_fragment_end>', `#if defined( RE_IndirectSpecular )
  radiance *= mix(mix(2.2, 0.55, kIn), 1.4, kCoat) * (1.0 - kDust);
  { vec3 kn = inverseTransformDirection(normal, viewMatrix), kr = reflect(normalize(vKW - cameraPosition), normalize(kn + kWave)); float kl = clamp(log2(max(length(fwidth(kr)) * 240.0, 1.0)), 0.0, 3.0);
    if (kCoat > 0.5) {
      vec4 k = kAround(vKW, kr, kn, kl); k.a *= 1.0 - 0.5 * kIn;
      #if NUM_HEMI_LIGHTS > 0
      vec3 amb = hemisphereLights[0].skyColor * 0.3183;
      #else
      vec3 amb = vec3(0.2);
      #endif
      #if NUM_DIR_LIGHTS > 0
      amb += directionalLights[0].color * 0.07;
      #endif
      radiance = mix(radiance, k.rgb * amb * (1.0 - kDust), k.a);
    } }
#endif
#include <lights_fragment_end>`);
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => 'kit_glass7';
  return m;
}
