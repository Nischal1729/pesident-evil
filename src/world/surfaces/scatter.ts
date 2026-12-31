import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting, worldUniforms } from '../materials';
import { WIND_DIR } from '../vegetation/shaders';
import { rng } from '../geom';
import { GRASS_TONE, surfUniforms } from './common';
import { uSfBlades } from './ground';

/**
 * Instanced ground cover that follows the camera: turf blades, weeds, fallen leaves. Every set is one draw call with
 * a fixed set of instances in a T × T tile, wrapped around the view in the vertex shader (positions stay fixed in the
 * world), placed on the ground height and masked by the site maps (site.ts), so there is no per-frame CPU work.
 * The tile is shifted ahead of the camera along the view, so few instances are spent behind it.
 */
type Kind = 'grass' | 'weed' | 'leaf';
interface SetSpec { kind: Kind; tile: number; near: number; far: number; count: number; geo: THREE.BufferGeometry; seed: number }

class Mesher {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; idx: number[] = [];
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, h: number, j: number, flex: number): number {
    const l = Math.hypot(nx, ny, nz) || 1;
    this.pos.push(x, y, z); this.nrm.push(nx / l, ny / l, nz / l); this.col.push(h, j, flex);
    return this.pos.length / 3 - 1;
  }
  geo(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('aCv', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** A tuft: `n` curved, tapered blades of `segs` segments within `rad`. */
function tuft(n: number, segs: number, rad: number, hgt: number, width: number, seed: number): THREE.BufferGeometry {
  const m = new Mesher(), r = rng(seed);
  for (let b = 0; b < n; b++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * rad, x0 = Math.cos(a) * d, z0 = Math.sin(a) * d;
    const yaw = r() * 6.283, h = hgt * (0.5 + 0.75 * r()), lean = h * (0.25 + 0.95 * r()), w = width * (0.7 + 0.6 * r()), j = r();
    const fx = Math.cos(yaw), fz = Math.sin(yaw), sx = -fz, sz = fx;
    let pl = -1, pr = -1;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, y = h * (t - 0.28 * t * t * (lean / h)), o = lean * t * t, hw = w * 0.5 * (1 - t * 0.55);
      const cx = x0 + fx * o, cz = z0 + fz * o, nx = -fx * 0.8, ny = 0.9, nz = -fz * 0.8;
      if (s === segs) { const tip = m.v(cx, y, cz, nx, ny, nz, 1, j, h * 10); m.idx.push(pl, pr, tip); break; }
      const l = m.v(cx - sx * hw, y, cz - sz * hw, nx - sx * 0.5, ny, nz - sz * 0.5, t, j, t * t * h * 10), rr = m.v(cx + sx * hw, y, cz + sz * hw, nx + sx * 0.5, ny, nz + sz * 0.5, t, j, t * t * h * 10);
      if (s) m.idx.push(pl, pr, rr, pl, rr, l);
      pl = l; pr = rr;
    }
  }
  return m.geo();
}

/** A weed: a rosette of broad folded leaves and a few taller stems with small leaves. */
function weed(seed: number): THREE.BufferGeometry {
  const m = new Mesher(), r = rng(seed);
  const leaf = (x: number, y: number, z: number, yaw: number, pitch: number, len: number, w: number, j: number) => {
    const fx = Math.cos(yaw), fz = Math.sin(yaw), sx = -fz, sz = fx, cp = Math.cos(pitch), sp = Math.sin(pitch);
    const at = (t: number, s: number): [number, number, number] => {
      const droop = -0.5 * len * t * t * 0.6;
      return [x + fx * cp * len * t + sx * s * w, y + sp * len * t + droop + Math.abs(s) * w * 0.55, z + fz * cp * len * t + sz * s * w];
    };
    const pts: [number, number][] = [[0, 0], [0.45, -0.5], [0.45, 0], [0.45, 0.5], [1, 0]];
    const id = pts.map(([t, s]) => { const p = at(t, s); return m.v(p[0], p[1], p[2], sx * -s * 1.2 - fx * sp, 1, sz * -s * 1.2 - fz * sp, 0.45 + 0.4 * t + 0.12 * Math.abs(s), j, (y + t * len) * 4); });
    m.idx.push(id[0], id[1], id[2], id[0], id[2], id[3], id[1], id[4], id[2], id[2], id[4], id[3]);
  };
  for (let i = 0; i < 7; i++) leaf(0, 0.01, 0, i * 0.9 + r() * 0.5, 0.35 + r() * 0.6, 0.1 + r() * 0.09, 0.035 + r() * 0.025, r());
  for (let s = 0; s < 3; s++) {
    const yaw = r() * 6.283, h = 0.16 + r() * 0.2, lx = Math.cos(yaw) * h * 0.4, lz = Math.sin(yaw) * h * 0.4, j = r();
    const a = m.v(-0.003, 0, 0, 0, 1, 0, 0.3, j, 0), b = m.v(0.003, 0, 0, 0, 1, 0, 0.3, j, 0), c = m.v(lx, h, lz, 0, 1, 0, 0.7, j, h * 5);
    m.idx.push(a, b, c);
    for (let k = 1; k <= 5; k++) { const t = 0.25 + k * 0.15; leaf(lx * t, h * t, lz * t, yaw + k * 2.4, 0.5, 0.05 + 0.03 * r(), 0.026, r()); }
  }
  return m.geo();
}

/** A fallen leaf: folded along the midrib, curled up at the ends. Unit length. */
function fallenLeaf(): THREE.BufferGeometry {
  const m = new Mesher();
  const T = [-0.5, -0.2, 0.15, 0.5], W = [0.0, 0.2, 0.19, 0.0], Y = [0.16, 0.02, 0.03, 0.2];
  const c: number[] = [], l: number[] = [], r: number[] = [];
  T.forEach((t, i) => {
    c.push(m.v(t, Y[i], 0, -t * 0.6, 1, 0, 0.35, 0.5, 0));
    if (W[i]) { l.push(m.v(t, Y[i] + 0.075, -W[i], -t * 0.6, 1, 0.5, 0.8, 0.5, 0)); r.push(m.v(t, Y[i] + 0.05, W[i], -t * 0.6, 1, -0.5, 0.7, 0.5, 0)); }
  });
  m.idx.push(c[0], c[1], l[0], c[0], r[0], c[1], l[0], c[1], c[2], l[0], c[2], l[1], c[1], r[0], r[1], c[1], r[1], c[2], l[1], c[2], c[3], c[2], r[1], c[3]);
  return m.geo();
}

const VERT_PARS = /* glsl */ `
attribute vec4 aIn; attribute vec3 aCv;
uniform float uScT; uniform vec2 uScR; uniform float uTime; uniform float uWind; uniform vec2 uScWind;
uniform sampler2D uSfNoise; uniform sampler2D uSfSite; uniform sampler2D uSfPlace; uniform vec4 uSfSiteB;
varying vec3 vScC; varying float vScH;
${GRASS_TONE}
vec3 scP; vec3 scN;
`;
const vertMain = (k: Kind) => /* glsl */ `
{
  vec2 cam = cameraPosition.xz, fwd = -vec2(viewMatrix[0][2], viewMatrix[2][2]);
  vec2 ce = cam + fwd * uScT * 0.3;
  vec2 cellv = (aIn.xy - ce) / uScT + 0.5;
  vec2 w = aIn.xy - floor(cellv) * uScT;
  vec4 h = fract(vec4(0.7549, 0.5698, 0.4386, 0.3819) * (aIn.w * 977.0 + dot(floor(cellv), vec2(13.7, 71.3))) + aIn.wzwz);
  vec2 sUv = (w - uSfSiteB.xy) * uSfSiteB.zw;
  scP = vec3(0.0, -50.0, 0.0); scN = vec3(0.0, 1.0, 0.0); vScC = vec3(0.0); vScH = aCv.x;
  float d2 = dot(w - cam, w - cam);
  if (d2 < uScR.y * uScR.y && all(greaterThan(sUv, vec2(0.0))) && all(lessThan(sUv, vec2(1.0)))) {
    vec4 pl = textureLod(uSfPlace, sUv, 0.0);
    float gy = pl.g * 3.4;
    float d = sqrt(d2 + pow(cameraPosition.y - gy, 2.0) * 0.6);
    float fade = 1.0 - smoothstep(uScR.y * 0.62, uScR.y, d);
    ${k === 'grass' ? /* glsl */ `
    float near = smoothstep(uScR.x * 0.7, uScR.x, d);
    vec4 st = textureLod(uSfSite, sUv, 0.0);
    vec4 gt = sfGrass(w, st.g, st.r);
    vec4 nz = textureLod(uSfNoise, w / 3.3, 0.0);
    // ragged edge: some tufts lean out over the kerb, few grow beyond it
    float cov = smoothstep(0.25, 0.8, pl.r + (h.y - 0.5) * 0.5);
    float on = step(h.x, cov * (1.0 - gt.a * 0.92)) * fade * near;
    if (on > 0.0) {
      float tall = 1.0 + 1.5 * smoothstep(0.8, 1.0, nz.g) * step(0.35, h.z) + 0.7 * smoothstep(0.35, 0.9, pl.b) * nz.r;
      float sc = (0.65 + 0.75 * h.w) * (0.75 + 0.5 * nz.a);
      float cs = cos(aIn.z), sn = sin(aIn.z);
      vec3 p = position * vec3(sc, sc * tall, sc) * vec3(mix(0.6, 1.0, on), on, mix(0.6, 1.0, on));
      // keep blades at least about a pixel wide
      p = vec3(cs * p.x + sn * p.z, p.y, cs * p.z - sn * p.x);
      scN = normalize(vec3(cs * normal.x + sn * normal.z, normal.y * 1.6, cs * normal.z - sn * normal.x));
      float gu = sin(uTime * 1.3 + w.x * 0.21 + w.y * 0.17) * 0.5 + 0.5;
      p.xz += uScWind * uWind * aCv.z * tall * (0.008 + 0.022 * gu + 0.01 * sin(uTime * 5.3 + w.x * 2.1 + w.y * 1.7 + h.x * 6.0));
      scP = vec3(w.x, gy + 0.035, w.y) + p;
      vec3 c = gt.rgb * (0.72 + 0.56 * fract(aCv.y * 7.0 + h.z));
      c = mix(c, vec3(0.3, 0.25, 0.115), step(0.86, fract(aCv.y * 13.0 + h.w)) * 0.75); // dead blades
      vScC = c * mix(0.42, 1.42, aCv.x);
    }` : k === 'weed' ? /* glsl */ `
    vec4 nz = textureLod(uSfNoise, w / 9.1, 0.0), n2 = textureLod(uSfNoise, w.yx / 2.3, 0.0);
    float edge = smoothstep(0.45, 0.85, pl.b) * smoothstep(0.52, 0.9, nz.g * 0.6 + n2.r * 0.4) * 0.9;
    float dens = max(pl.r * smoothstep(0.55, 0.95, nz.r) * 0.75, edge) * (1.0 - pl.a);
    float on = step(h.x, dens) * fade;
    if (on > 0.0) {
      float sc = (0.45 + 0.85 * h.y) * mix(0.7, 1.0, pl.r) * on, cs = cos(aIn.z), sn = sin(aIn.z);
      vec3 p = position * sc;
      p = vec3(cs * p.x + sn * p.z, p.y, cs * p.z - sn * p.x);
      scN = normalize(vec3(cs * normal.x + sn * normal.z, normal.y, cs * normal.z - sn * normal.x));
      p.xz += uScWind * uWind * aCv.z * 0.012 * sin(uTime * 2.3 + w.x + w.y * 1.3);
      scP = vec3(w.x, gy + 0.04, w.y) + p;
      vec3 c = mix(vec3(0.07, 0.13, 0.03), vec3(0.15, 0.17, 0.045), h.z);
      vScC = c * (0.75 + 0.5 * aCv.y) * mix(0.3, 1.25, aCv.x);
    }` : /* glsl */ `
    vec4 st = textureLod(uSfSite, sUv, 0.0);
    float nz = textureLod(uSfNoise, w / 7.7, 0.0).b;
    // swept into gutters and against walls, thickest where a crown is overhead; only scattered in the open
    float pile = textureLod(uSfNoise, w / 2.9 + 0.37, 0.0).r;
    float rim = smoothstep(0.35, 0.85, st.r) * mix(0.42, 1.0, smoothstep(0.0, 0.3, st.g)) * smoothstep(0.38, 0.62, pile * 0.6 + nz * 0.4) * 1.15;
    float dens = max(st.g * (0.12 + 0.6 * nz * nz), rim) * (1.0 - pl.a);
    float on = step(h.x, dens) * fade;
    if (on > 0.0) {
      float sc = mix(0.045, 0.115, h.y * h.y) * on, cs = cos(aIn.z), sn = sin(aIn.z);
      vec3 p = position * vec3(sc, sc * (0.5 + h.z), sc * (0.8 + 0.5 * h.w));
      p.y += pl.r * 0.03 * h.w + p.x * (h.w - 0.5) * 0.7;
      p = vec3(cs * p.x + sn * p.z, p.y, cs * p.z - sn * p.x);
      scN = normalize(vec3(cs * normal.x + sn * normal.z, normal.y, cs * normal.z - sn * normal.x));
      scP = vec3(w.x, gy + 0.062, w.y) + p;
      vec3 c = h.z < 0.55 ? mix(vec3(0.15, 0.08, 0.032), vec3(0.28, 0.165, 0.062), h.w) : (h.z < 0.86 ? mix(vec3(0.36, 0.25, 0.06), vec3(0.24, 0.19, 0.05), h.w) : vec3(0.11, 0.13, 0.035));
      vScC = c * mix(0.6, 1.15, aCv.x);
    }`}
  }
}
vec3 objectNormal = scN;
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(1.0, 0.0, 0.0);
#endif`;

function scatterMaterial(k: Kind, T: number, near: number, far: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: k === 'leaf' ? 0.75 : 0.85, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uScT: { value: T }, uScR: { value: new THREE.Vector2(near, far) }, uScWind: { value: WIND_DIR }, uTime: worldUniforms.uTime, uWind: worldUniforms.uWind,
      uSfNoise: surfUniforms.uSfNoise, uSfSite: surfUniforms.uSfSite, uSfPlace: surfUniforms.uSfPlace, uSfSiteB: surfUniforms.uSfSiteB,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', vertMain(k))
      .replace('#include <begin_vertex>', 'vec3 transformed = scP;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vScC; varying float vScH;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vScC;')
      // blades and leaves are lit from both sides with their upward normal, and glow a little against the light
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'))
      .replace('#include <lights_physical_pars_fragment>', /* glsl */ `#include <lights_physical_pars_fragment>
void RE_Direct_Sc( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  float back = pow( saturate( dot( geometryViewDir, - directLight.direction ) ), 3.0 );
  reflectedLight.directDiffuse += directLight.color * material.diffuseColor * back * vScH * ${k === 'leaf' ? '0.15' : '0.45'};
}
#undef RE_Direct
#define RE_Direct RE_Direct_Sc`);
    injectWorldLighting(shader);
  };
  mat.customProgramCacheKey = () => `scatter_${k}`;
  return mat;
}

function build(o: SetSpec): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  g.index = o.geo.index;
  for (const k of ['position', 'normal', 'aCv']) g.setAttribute(k, o.geo.getAttribute(k));
  const r = rng(o.seed), side = Math.ceil(Math.sqrt(o.count)), a = new Float32Array(o.count * 4);
  for (let i = 0; i < o.count; i++) {
    a[i * 4] = (((i % side) + r()) / side) * o.tile; a[i * 4 + 1] = ((Math.floor(i / side) + r()) / side) * o.tile;
    a[i * 4 + 2] = r() * 6.283; a[i * 4 + 3] = r();
  }
  g.setAttribute('aIn', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = o.count;
  const m = new THREE.Mesh(g, scatterMaterial(o.kind, o.tile, o.near, o.far));
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  m.name = `scatter:${o.kind}`;
  m.userData.noTerrain = true; // placed on the ground height in the shader
  return m;
}

/** Ground cover for the current material detail level (none on low). Call after bakeSiteMap(). */
export function buildGroundCover(): THREE.Mesh[] {
  const d = getMaterialDetail();
  uSfBlades.value = 0.01;
  if (d === 0) return [];
  const hi = d > 1;
  uSfBlades.value = hi ? 21 : 13;
  const out: THREE.Mesh[] = [];
  if (hi) {
    // close: fine curved blades; further out: fewer, wider ones
    out.push(build({ kind: 'grass', tile: 11, near: 0.01, far: 8.5, count: 9000, geo: tuft(9, 2, 0.09, 0.062, 0.0062, 5), seed: 1 }));
    out.push(build({ kind: 'grass', tile: 30, near: 5.5, far: 23, count: 15000, geo: tuft(7, 1, 0.2, 0.066, 0.017, 6), seed: 2 }));
  } else out.push(build({ kind: 'grass', tile: 18, near: 0.01, far: 14, count: 6500, geo: tuft(7, 1, 0.16, 0.066, 0.011, 6), seed: 2 }));
  out.push(build({ kind: 'weed', tile: 24, near: 0, far: 19, count: hi ? 1500 : 700, geo: weed(9), seed: 3 }));
  out.push(build({ kind: 'leaf', tile: 22, near: 0, far: 17, count: hi ? 6000 : 2500, geo: fallenLeaf(), seed: 4 }));
  return out;
}
