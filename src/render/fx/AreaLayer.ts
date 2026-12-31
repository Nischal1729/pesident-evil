import * as THREE from 'three';
import type { SharedParticleUniforms } from './ParticleLayer';

/**
 * Animated patches of floor drawn by a noise shader, ONE draw call: spitter acid (bubbling, wet, faintly glowing), burning
 * fuel, and the expanding rings of slams and heals. A record is written when a patch starts and when it is told to end.
 */
export const Area = { ACID: 0, FUEL: 1, SHOCK: 2, HEAL: 3 } as const;

const vert = /* glsl */ `
attribute vec4 pA; // centre, radius
attribute vec4 pB; // start, end, kind, seed
uniform float uTime;
varying vec2 vP;
varying vec4 vI;   // age, time left, kind, seed
varying float vR;
varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  float age = uTime - pB.x, left = pB.y - uTime;
  if (age < 0.0 || left <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vP = position.xy * 1.22;
  vR = pA.w;
  vI = vec4(age, left, pB.zw);
  vW = pA.xyz + vec3(vP.x * pA.w, 0.08, vP.y * pA.w);
  vec4 mvPosition = viewMatrix * vec4(vW, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const frag = /* glsl */ `
uniform sampler2D uNoise;
uniform float uTime;
uniform vec3 uSunW;
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uGnd;
varying vec2 vP;
varying vec4 vI;
varying float vR;
varying vec3 vW;
#include <fog_pars_fragment>
vec4 ns(vec2 p) { return texture2D(uNoise, p); }
float bubbles(vec2 p, float t, out float rim) {
  vec2 i = floor(p), f = fract(p);
  float b = 0.0; rim = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec4 h = ns((i + o + 0.5) / 64.0);
    float ph = fract(t * (0.25 + 0.5 * h.a) + h.b * 7.0);
    float r = 0.46 * smoothstep(0.0, 0.75, ph) * (0.35 + 0.65 * h.a);
    float d = length(o + 0.2 + 0.6 * h.rg - f);
    float on = step(ph, 0.93) * step(0.42, h.g);
    b = max(b, on * smoothstep(r, r * 0.2, d));
    rim = max(rim, on * smoothstep(0.075, 0.0, abs(d - r)) * step(0.05, r));
  }
  return b;
}
void main() {
  float r = length(vP);
  float age = vI.x, seed = vI.w;
  vec2 w = vW.xz;
  float a = 0.0;
  vec3 rgb = vec3(0.0);
  float endFade = smoothstep(0.0, 0.7, vI.y);
  if (vI.z < 0.5) {
    float e = ns(w * 0.16 + seed).r * 0.62 + ns(w * 0.45 - seed).g * 0.38;
    float grown = min(1.0, 0.35 + age * 1.6) * mix(0.72, 1.0, endFade);
    float d = grown - r + (e - 0.5) * 0.62;
    float m = smoothstep(0.0, 0.035, d);
    if (m <= 0.0) discard;
    vec2 q = w * 0.55;
    float t = uTime;
    float h1 = ns(q + vec2(t * 0.031, -t * 0.023)).r, h2 = ns(q * 2.1 - vec2(t * 0.043, t * 0.017)).g;
    float h = h1 * 0.65 + h2 * 0.35;
    float rim; float b = bubbles(w * 5.5, t, rim);
    float hx = ns(q + vec2(t * 0.031 + 0.012, -t * 0.023)).r - h1, hy = ns(q + vec2(t * 0.031, -t * 0.023 + 0.012)).r - h1;
    vec3 N = normalize(vec3(-hx * 5.0 + dFdx(b) * 0.0, 1.0, -hy * 5.0));
    vec3 V = normalize(cameraPosition - vW);
    vec3 H = normalize(uSunW + V);
    float spec = pow(max(dot(N, H), 0.0), 180.0) * 5.0 + pow(max(dot(N, H), 0.0), 24.0) * 0.12;
    float fr = 0.03 + 0.5 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    vec3 deep = vec3(0.045, 0.085, 0.004), light = vec3(0.34, 0.43, 0.035);
    vec3 alb = mix(deep, light, smoothstep(0.30, 0.72, h) * 0.75 + b * 0.35);
    float edge = 1.0 - smoothstep(0.0, 0.14, d);
    alb = mix(alb, vec3(0.52, 0.56, 0.20), edge * 0.55 + rim * 0.6);
    rgb = alb * (uSunCol * max(uSunW.y, 0.0) * 0.6 + uSky);
    rgb += alb * vec3(0.55, 1.0, 0.25) * (0.16 + 0.4 * smoothstep(0.45, 0.75, h) + rim * 0.3);   // it glows a little by itself
    rgb += uSunCol * spec + uSky * fr * 1.4;
    a = m * endFade * mix(0.97, 0.75, edge);
  } else if (vI.z < 1.5) {
    float grown = min(1.0, 0.35 + age * 1.6);
    float e = ns(w * 0.21 + seed).r;
    float d = grown - r + (e - 0.5) * 0.7;
    float m = smoothstep(0.0, 0.25, d) * endFade;
    if (m <= 0.0) discard;
    float t = uTime;
    float f1 = ns(w * 0.55 + vec2(t * 0.05, t * 0.11)).r;
    float f2 = ns(w * 1.35 - vec2(t * 0.17, t * 0.06)).g;
    float f = f1 * 0.55 + f2 * 0.55;
    float hot = smoothstep(0.52, 0.90, f) * m;
    float dim = clamp(uSky.g * 1.6, 0.22, 0.75);
    rgb = dim * vec3(1.25, 0.36, 0.05) * hot + dim * vec3(0.34, 0.045, 0.006) * smoothstep(0.36, 0.66, f) * m;   // a thin film: the flames standing on it do the talking
    a = m * 0.55 * (1.0 - hot);
    rgb += vec3(0.02, 0.017, 0.014) * uSky * a;
  } else if (vI.z < 2.5) {
    float k = age / (age + vI.y);
    float front = 1.0 - (1.0 - k) * (1.0 - k) * (1.0 - k);
    float n = ns(w * 0.35 + seed).r;
    float ring = smoothstep(0.20, 0.0, abs(r - front * (0.92 + 0.12 * n))) * (1.0 - k);
    a = ring * (0.35 + 0.65 * n) * 0.7;
    rgb = vec3(0.46, 0.42, 0.36) * (uSunCol * 0.4 + uSky) * a;
  } else {
    float k = age / (age + vI.y);
    float front = 1.0 - (1.0 - k) * (1.0 - k);
    float ring = smoothstep(0.10, 0.0, abs(r - front)) + smoothstep(1.0, 0.0, r / max(front, 0.01)) * 0.25;
    float fade = (1.0 - k) * (1.0 - k);
    rgb = vec3(0.30, 1.0, 0.45) * ring * fade * 1.4;
  }
  float fogFactor = 0.0;
#ifdef USE_FOG
  #ifdef FOG_EXP2
  fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  rgb = vI.z < 0.5 ? mix(rgb, fogColor, fogFactor) : rgb * (1.0 - fogFactor);
#endif
  gl_FragColor = vec4(vI.z < 0.5 ? rgb * a : rgb, a);
}`;

/** 64x64 RGBA value noise, tileable: R fbm, G finer fbm, B/A white-ish cells for the bubbles. */
function noiseTexture(): THREE.DataTexture {
  const S = 128;
  const d = new Uint8Array(S * S * 4);
  let s = 1234567;
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const layer = (cells: number): Float32Array => {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    const o = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = (x / S) * cells, fy = (y / S) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
      let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const at = (a: number, b: number) => g[((b + cells) % cells) * cells + ((a + cells) % cells)];
      o[y * S + x] = (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
    }
    return o;
  };
  const a = [layer(4), layer(8), layer(16), layer(32)], b = [layer(8), layer(16), layer(32), layer(64)];
  const fbm = (l: Float32Array[], i: number) => (l[0][i] * 0.5 + l[1][i] * 0.27 + l[2][i] * 0.15 + l[3][i] * 0.08);
  for (let i = 0; i < S * S; i++) {
    d[i * 4] = Math.max(0, Math.min(255, ((fbm(a, i) - 0.5) * 1.6 + 0.5) * 255)); d[i * 4 + 1] = Math.max(0, Math.min(255, ((fbm(b, i) - 0.5) * 1.6 + 0.5) * 255));
    const c = ((Math.floor(i / S) >> 1) * 64 + ((i % S) >> 1)) * 2654435761;
    d[i * 4 + 2] = (c >>> 8) & 255; d[i * 4 + 3] = (c >>> 17) & 255;
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.name = 'fx-noise';
  t.needsUpdate = true;
  return t;
}

const CAP = 48;

export class AreaLayer {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  private b = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  private ids = new Int32Array(CAP).fill(-1);
  private head = 0;
  private maxEnd = -1;
  private noise = noiseTexture();
  readonly uSunW = { value: new THREE.Vector3(0, 1, 0) };

  constructor(private shared: SharedParticleUniforms) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setAttribute('pA', this.a);
    geo.setAttribute('pB', this.b);
    geo.instanceCount = CAP;
    const mat = new THREE.ShaderMaterial({
      name: 'fx-areas', vertexShader: vert, fragmentShader: frag, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNoise: { value: this.noise }, uTime: shared.uTime, uSunW: this.uSunW,
        uSunCol: shared.uSunCol, uSky: shared.uSky, uGnd: shared.uGnd,
      },
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'fx-areas';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
    this.mesh.userData.treatAsOpaque = true;
  }

  add(kind: number, x: number, y: number, z: number, radius: number, dur: number, id = -1): void {
    const i = this.head;
    this.head = (i + 1) % CAP;
    const t = this.shared.uTime.value;
    this.a.setXYZW(i, x, y, z, radius);
    this.b.setXYZW(i, t, t + dur, kind, (id * 0.37 + i * 0.13) % 7);
    this.ids[i] = id;
    this.maxEnd = Math.max(this.maxEnd, t + dur);
    this.a.needsUpdate = this.b.needsUpdate = true;
  }

  end(id: number, fade = 0.7): void {
    const t = this.shared.uTime.value;
    for (let i = 0; i < CAP; i++) if (this.ids[i] === id) { this.b.setY(i, Math.min(this.b.getY(i), t + fade)); this.ids[i] = -1; this.b.needsUpdate = true; }
  }

  update(): void { this.mesh.visible = this.shared.uTime.value < this.maxEnd; }

  clear(): void { for (let i = 0; i < CAP; i++) this.b.setY(i, -1); this.b.needsUpdate = true; this.ids.fill(-1); this.maxEnd = -1; this.mesh.visible = false; }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.noise.dispose(); }
}
