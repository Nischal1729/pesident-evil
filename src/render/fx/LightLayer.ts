import * as THREE from 'three';
import { PARTICLE_LIGHTS, type SharedParticleUniforms } from './ParticleLayer';
import type { DepthGrab } from './DepthGrab';

/**
 * Lights cast by effects (muzzle flashes, fires, blasts, lightning, acid) without a single THREE light: scene lights cost
 * every lit pixel of the campus all the time, even at intensity 0. Each light here is a sphere volume; its shader rebuilds
 * the surface under every pixel from the depth copy and brightens what is already on screen (dst * (1 + light)), relative
 * to the ambient light of the moment, so a flash is strong at night and faint in the sun. One draw call, only while
 * something glows. The strongest few also light the smoke and dust (particle uniforms).
 */

interface L {
  on: boolean; id: number;
  x: number; y: number; z: number; range: number;
  r: number; g: number; b: number;
  /** irradiance at 1 m */
  power: number;
  t: number; attack: number; dur: number;
  /** 0 pulse (eases out over dur), 1 persistent until released */
  hold: boolean; flicker: number; seed: number; fade: number;
  now: number; score: number;
}

const MAX = 40;
const SHOWN = [4, 6, 10, 14];

const vert = /* glsl */ `
attribute vec4 lA; // world position, range
attribute vec3 lB; // colour * power
varying vec4 vPos; // view-space position, range
varying vec3 vCol;
varying vec3 vRay;
void main() {
  vPos = vec4((viewMatrix * vec4(lA.xyz, 1.0)).xyz, lA.w);
  vCol = lB;
  vec4 mv = viewMatrix * vec4(lA.xyz + position * lA.w * 1.06, 1.0);
  vRay = mv.xyz;
  gl_Position = projectionMatrix * mv;
  gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);  // never clipped by the far plane
}`;

const frag = /* glsl */ `
uniform sampler2D uDepth;
uniform vec4 uDepthInfo;
uniform float uAmb;      // irradiance the surfaces get anyway
varying vec4 vPos;
varying vec3 vCol;
varying vec3 vRay;
void main() {
  float z = texture2D(uDepth, gl_FragCoord.xy * uDepthInfo.xy).r;
  float n = uDepthInfo.z, f = uDepthInfo.w;
  float sceneZ = (n * f) / ((f - n) * z - f);
  vec3 P = vRay * (sceneZ / vRay.z);
  vec3 N = cross(dFdx(P), dFdy(P));
  vec3 l = vPos.xyz - P;
  float d2 = dot(l, l);
  float x = d2 / (vPos.w * vPos.w);
  if (x >= 1.0 || z >= 0.99999) discard;
  N *= inversesqrt(max(dot(N, N), 1e-12));
  float nl = dot(N, l) * inversesqrt(d2 + 1e-4);
  nl = clamp(nl * 0.75 + 0.25, 0.0, 1.0);                       // wrapped: hides the facets and edges of depth normals
  float att = (1.0 - x) * (1.0 - x) / (0.35 + d2);
  vec3 e = vCol * (att * nl / uAmb);
  gl_FragColor = vec4(e / (1.0 + dot(e, vec3(0.3333)) * 0.045), 1.0);  // compress: lit lamps and signs stay below white-out
}`;

export class LightLayer {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private lights: L[] = [];
  private a: THREE.InstancedBufferAttribute;
  private b: THREE.InstancedBufferAttribute;
  private shown: number;
  private order: L[] = [];
  readonly uAmb = { value: 1 };
  live = 0;

  constructor(tier: number, private shared: SharedParticleUniforms, depth: DepthGrab) {
    this.shown = SHOWN[tier];
    for (let i = 0; i < MAX; i++) this.lights.push({ on: false, id: 0, x: 0, y: 0, z: 0, range: 1, r: 1, g: 1, b: 1, power: 0, t: 0, attack: 0, dur: 1, hold: false, flicker: 0, seed: i * 1.7, fade: 1, now: 0, score: 0 });
    const ico = new THREE.IcosahedronGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', ico.getAttribute('position'));
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.shown * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(this.shown * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    geo.setAttribute('lA', this.a);
    geo.setAttribute('lB', this.b);
    geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      name: 'fx-lights', vertexShader: vert, fragmentShader: frag,
      uniforms: { uDepth: shared.uDepth, uDepthInfo: shared.uDepthInfo, uAmb: this.uAmb },
      side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'fx-lights';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
    this.mesh.userData.treatAsOpaque = true;
    this.mesh.onBeforeRender = (r, _s, c) => {
      const ok = depth.grab(r, c);
      shared.uSoft.value = ok ? 1 : 0;
      shared.uDepth.value = depth.texture;
      shared.uDepthInfo.value = depth.info;
      if (!ok) geo.instanceCount = 0; // nothing to light without depth
    };
  }

  private slot(): L {
    let best = this.lights[0];
    for (const l of this.lights) {
      if (!l.on) return l;
      if (!l.hold && l.now < best.now) best = l;
    }
    return best;
  }

  /** A short pulse of light. `power` = irradiance at 1 m (the noon sun is about 4). */
  pulse(x: number, y: number, z: number, range: number, power: number, r: number, g: number, b: number, dur: number, attack = 0): void {
    const l = this.slot();
    l.on = true; l.id = 0; l.hold = false; l.x = x; l.y = y; l.z = z; l.range = range; l.power = power; l.r = r; l.g = g; l.b = b;
    l.t = 0; l.dur = dur; l.attack = attack; l.flicker = 0; l.fade = 1; l.now = attack > 0 ? 0 : power;
  }

  /** A light that stays until release(id). */
  hold(id: number, x: number, y: number, z: number, range: number, power: number, r: number, g: number, b: number, flicker: number): void {
    let l = this.lights.find((q) => q.on && q.hold && q.id === id);
    l ??= this.slot();
    l.on = true; l.id = id; l.hold = true; l.x = x; l.y = y; l.z = z; l.range = range; l.power = power; l.r = r; l.g = g; l.b = b;
    l.t = 0; l.dur = 1; l.attack = 0.25; l.flicker = flicker; l.fade = 1; l.now = 0;
  }

  release(id: number, fade = 0.8): void {
    for (const l of this.lights) if (l.on && l.hold && l.id === id) { l.hold = false; l.t = 0; l.attack = 0; l.dur = fade; l.power = l.now; l.flicker = 0; }
  }

  update(dt: number, time: number, cam: THREE.Vector3): void {
    let n = 0;
    const o = this.order;
    o.length = 0;
    for (const l of this.lights) {
      if (!l.on) continue;
      l.t += dt;
      let k: number;
      if (l.hold) k = Math.min(1, l.t / l.attack);
      else if (l.t < l.attack) k = l.t / l.attack;
      else {
        const u = (l.t - l.attack) / l.dur;
        if (u >= 1) { l.on = false; continue; }
        k = (1 - u) * (1 - u);
      }
      if (l.flicker > 0) {
        const s = time * 9 + l.seed * 10;
        k *= 1 - l.flicker * (0.5 + 0.28 * Math.sin(s) + 0.22 * Math.sin(s * 2.37 + 1.3) + 0.18 * Math.sin(s * 5.1));
      }
      l.now = l.power * k;
      const d2 = (l.x - cam.x) ** 2 + (l.y - cam.y) ** 2 + (l.z - cam.z) ** 2;
      l.score = (l.now * l.range) / (40 + d2);
      o.push(l);
    }
    if (o.length > 1) o.sort(byScore);
    n = Math.min(o.length, this.shown);
    const A = this.a.array as Float32Array, B = this.b.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const l = o[i];
      A[i * 4] = l.x; A[i * 4 + 1] = l.y; A[i * 4 + 2] = l.z; A[i * 4 + 3] = l.range;
      B[i * 3] = l.r * l.now; B[i * 3 + 1] = l.g * l.now; B[i * 3 + 2] = l.b * l.now;
    }
    for (let i = 0; i < PARTICLE_LIGHTS; i++) {
      const p = this.shared.uLPos.value[i], c = this.shared.uLCol.value[i];
      if (i < n) { const l = o[i]; p.set(l.x, l.y, l.z, l.range); c.setRGB(l.r * l.now * 0.3, l.g * l.now * 0.3, l.b * l.now * 0.3); }
      else { p.set(0, -1e4, 0, 1); c.setRGB(0, 0, 0); }
    }
    if (n > 0) { this.a.needsUpdate = true; this.b.needsUpdate = true; }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.live = n;
  }

  clear(): void {
    for (const l of this.lights) l.on = false;
    this.mesh.visible = false;
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

const byScore = (p: L, q: L): number => q.score - p.score;
