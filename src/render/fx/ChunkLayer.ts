import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Small solid bits: cartridge cases, chips, splinters, glass, scrap and gore. Real lit geometry in ONE draw call: every
 * instance carries all shapes and collapses the ones it is not. Flight, two bounces, the slide to a halt and the tumble
 * are solved in the vertex shader from the spawn state; nothing is simulated on the CPU.
 */

export const Chunk = { CASE: 0, HULL: 1, ROCK: 2, SPLINTER: 3, MEAT: 4, GLASS: 5, SCRAP: 6, BOLT: 7 } as const;

export class CSpec {
  px = 0; py = 0; pz = 0;
  vx = 0; vy = 0; vz = 0;
  life = 4;
  shape = 0;
  /** scale; the shapes are modelled at life size (cases) or unit size (chips) */
  size = 1;
  r = 1; g = 1; b = 1;
  floor = 0;
  spin = 20;
  /** share of the speed kept on a bounce */
  bounce = 0.4;
  delay = 0;
  rough = 0.6; metal = 0;
  /** > 0: fly straight along the velocity for this many metres and stick (bolts) */
  stick = 0;
  reset(): this {
    this.px = this.py = this.pz = this.vx = this.vy = this.vz = 0; this.life = 4; this.shape = 0; this.size = 1; this.r = this.g = this.b = 1;
    this.floor = 0; this.spin = 20; this.bounce = 0.4; this.delay = 0; this.rough = 0.6; this.metal = 0; this.stick = 0;
    return this;
  }
}

const STRIDE = 24;

function shapes(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const add = (g: THREE.BufferGeometry, id: number, color: (x: number, y: number, z: number) => [number, number, number]) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3), s = new Float32Array(n);
    const p = g.attributes.position;
    for (let i = 0; i < n; i++) { const q = color(p.getX(i), p.getY(i), p.getZ(i)); c.set(q, i * 3); s[i] = id; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.setAttribute('shape', new THREE.BufferAttribute(s, 1));
    parts.push(g);
  };
  const jag = (g: THREE.BufferGeometry, k: number) => {      // push the corners about; equal positions move together
    const p = g.attributes.position;
    const m = new Map<string, [number, number, number]>();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      let o = m.get(key);
      if (!o) { o = [(rnd() - 0.5) * k, (rnd() - 0.5) * k, (rnd() - 0.5) * k]; m.set(key, o); }
      p.setXYZ(i, p.getX(i) + o[0], p.getY(i) + o[1], p.getZ(i) + o[2]);
    }
    return g;
  };
  // the long axis of every shape is X (that is what comes to rest flat)
  const lathe = (pts: [number, number][], seg: number) => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);
  const white = (): [number, number, number] => [1, 1, 1];
  add(lathe([[0, -0.0095], [0.0049, -0.0095], [0.0049, -0.0085], [0.0042, -0.0080], [0.0049, -0.0070], [0.0047, 0.0095], [0.0036, 0.0088], [0.0034, -0.004]], 7), Chunk.CASE, white);
  add(lathe([[0, -0.030], [0.0112, -0.030], [0.0112, -0.028], [0.0101, -0.0275], [0.0101, -0.012], [0.0104, -0.0115], [0.0102, 0.034], [0.0080, 0.031], [0, 0.026]], 7), Chunk.HULL, (x) => (x < -0.0118 ? [0.78, 0.55, 0.22] : [0.45, 0.03, 0.025]));
  add(jag(new THREE.DodecahedronGeometry(0.5, 0).scale(1.2, 0.75, 0.9), 0.28), Chunk.ROCK, white);
  add(jag(new THREE.BoxGeometry(1, 0.085, 0.13, 2, 1, 1), 0.07), Chunk.SPLINTER, white);
  add(jag(new THREE.IcosahedronGeometry(0.5, 0).scale(1.25, 0.6, 0.85), 0.34), Chunk.MEAT, (x) => (x > 0.42 ? [2.2, 9, 8] : [1, 1, 1]));
  add(jag(new THREE.BoxGeometry(1, 0.045, 0.7), 0.42), Chunk.GLASS, white);
  add(jag(new THREE.BoxGeometry(1, 0.06, 0.55, 2, 1, 1), 0.22), Chunk.SCRAP, white);
  const bolt = mergeGeometries([
    new THREE.BoxGeometry(0.34, 0.008, 0.008).toNonIndexed(),
    new THREE.ConeGeometry(0.0075, 0.042, 4).rotateZ(-Math.PI / 2).translate(0.186, 0, 0).toNonIndexed(),
    new THREE.BoxGeometry(0.058, 0.034, 0.0016).translate(-0.135, 0, 0).toNonIndexed(),
    new THREE.BoxGeometry(0.058, 0.0016, 0.034).translate(-0.135, 0, 0).toNonIndexed(),
  ])!;
  bolt.translate(-0.17, 0, 0);
  add(bolt, Chunk.BOLT, (x) => (x > -0.02 ? [0.75, 0.77, 0.8] : x < -0.265 ? [0.9, 0.22, 0.03] : [0.05, 0.05, 0.055]));
  const geo = mergeGeometries(parts, false)!;
  return geo;
}

export class ChunkLayer {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshStandardMaterial>;
  readonly capacity: number;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private head = 0;
  private high = 0;
  private from = 0;
  private count = 0;
  private maxEnd = -1;

  constructor(capacity: number, uTime: { value: number }) {
    this.capacity = capacity;
    this.data = new Float32Array(capacity * STRIDE);
    for (let i = 0; i < capacity; i++) this.data[i * STRIDE + 3] = 1e9;
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    const src = shapes();
    const geo = new THREE.InstancedBufferGeometry();
    for (const k of ['position', 'normal', 'color', 'shape']) geo.setAttribute(k, src.getAttribute(k));
    ['cA', 'cB', 'cC', 'cD', 'cE', 'cF'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)));
    geo.instanceCount = 0;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
    mat.name = 'fx-chunks';
    mat.onBeforeCompile = (s) => {
      s.uniforms.uFxTime = uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', /* glsl */ `#include <common>
attribute float shape;
attribute vec4 cA; // pos, t0
attribute vec4 cB; // velocity, life
attribute vec4 cC; // tumble axis, spin
attribute vec4 cD; // rgb, size
attribute vec4 cE; // shape, floor, bounce, resting yaw
attribute vec4 cF; // roughness, metalness, stick distance, -
uniform float uFxTime;
varying vec2 vCRM;
mat3 cRot;
vec3 cPos;
float cScale;
mat3 axisAngle(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(a.x * a.x * k + c, a.x * a.y * k + a.z * s, a.x * a.z * k - a.y * s,
              a.x * a.y * k - a.z * s, a.y * a.y * k + c, a.y * a.z * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, a.z * a.z * k + c);
}
void solveChunk() {
  float age = uFxTime - cA.w;
  cScale = cD.w * step(0.0, age) * (1.0 - smoothstep(cB.w - 0.5, cB.w, age)) * step(abs(shape - cE.x), 0.5);
  cRot = mat3(1.0);
  cPos = cA.xyz;
  if (cScale <= 0.0) return;
  if (cF.z > 0.0) {                       // a bolt: straight, then stuck
    vec3 d = normalize(cB.xyz);
    cPos = cA.xyz + d * min(length(cB.xyz) * age, cF.z);
    vec3 up = abs(d.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 r = normalize(cross(up, d));
    cRot = mat3(d, cross(d, r), r);
    return;
  }
  const float G = 9.8;
  float fl = cE.y;
  float h = max(cA.y - fl, 0.0);
  float t1 = (cB.y + sqrt(cB.y * cB.y + 2.0 * G * h)) / G;     // first touchdown
  float e = cE.z;
  float vy1 = (G * t1 - cB.y) * e;
  float t2 = 2.0 * vy1 / G;
  float vy2 = vy1 * e;
  float t3 = 2.0 * vy2 / G;
  vec2 hv = cB.xz;
  float turn;
  if (age < t1) {
    cPos.xz += hv * age;
    cPos.y += cB.y * age - 0.5 * G * age * age;
    turn = age;
  } else {
    cPos.xz += hv * t1;
    float a = age - t1;
    turn = t1;
    vec2 h1 = hv * 0.55;
    if (a < t2) { cPos.xz += h1 * a; cPos.y = fl + vy1 * a - 0.5 * G * a * a; turn += a * 0.7; }
    else {
      cPos.xz += h1 * t2; turn += t2 * 0.7;
      a -= t2;
      vec2 h2 = h1 * 0.5;
      float ar = min(a, t3);
      cPos.xz += h2 * ar;
      cPos.y = fl + max(0.0, vy2 * ar - 0.5 * G * ar * ar);
      turn += ar * 0.5;
      // slide out
      float s = min(max(a - t3, 0.0), 0.35);
      cPos.xz += h2 * (s - s * s * 1.43);
    }
  }
  cRot = axisAngle(cC.xyz, cC.w * turn + cE.w);
  // settle flat: long axis level, thin side down
  float rest = smoothstep(t1 + t2 * 0.6, t1 + t2 + t3 + 0.12, age);
  if (rest > 0.0) {
    vec3 fx = vec3(cos(cE.w), 0.0, sin(cE.w));
    vec3 X = normalize(mix(cRot[0], fx, rest));
    vec3 Y = mix(cRot[1], vec3(0.0, 1.0, 0.0), rest);
    vec3 Z = normalize(cross(X, Y + vec3(1e-4, 0.0, 0.0)));
    cRot = mat3(X, cross(Z, X), Z);
  }
  cPos.y += cScale * (cE.x < 1.5 ? 0.006 : cE.x > 2.5 && cE.x < 3.5 ? 0.05 : 0.2);
}`)
        .replace('#include <beginnormal_vertex>', 'solveChunk();\nvec3 objectNormal = cRot * normal;')
        .replace('#include <begin_vertex>', 'vec3 transformed = cPos + cRot * (position * cScale);')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= cD.rgb;\nvCRM = cF.xy;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCRM;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCRM.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCRM.y;');
    };
    mat.customProgramCacheKey = () => 'fx-chunks-v1';
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'fx-chunks';
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  emit(s: CSpec): void {
    const i = this.head;
    this.head = (i + 1) % this.capacity;
    if (i + 1 > this.high) this.high = i + 1;
    if (this.count === 0) this.from = i;
    if (this.count < this.capacity) this.count++;
    const d = this.data, o = i * STRIDE;
    d[o] = s.px; d[o + 1] = s.py; d[o + 2] = s.pz; d[o + 3] = s.delay;
    d[o + 4] = s.vx; d[o + 5] = s.vy; d[o + 6] = s.vz; d[o + 7] = s.life;
    const a = Math.random() * 6.283, z = Math.random() * 2 - 1, q = Math.sqrt(1 - z * z);
    d[o + 8] = q * Math.cos(a); d[o + 9] = z; d[o + 10] = q * Math.sin(a); d[o + 11] = s.spin;
    d[o + 12] = s.r; d[o + 13] = s.g; d[o + 14] = s.b; d[o + 15] = s.size;
    d[o + 16] = s.shape; d[o + 17] = s.floor; d[o + 18] = s.bounce; d[o + 19] = Math.random() * 6.283;
    d[o + 20] = s.rough; d[o + 21] = s.metal; d[o + 22] = s.stick; d[o + 23] = 0;
  }

  flush(time: number): void {
    if (this.count > 0) {
      const d = this.data;
      let i = this.from;
      for (let c = 0; c < this.count; c++) {
        const o = i * STRIDE;
        d[o + 3] += time;
        const end = d[o + 3] + d[o + 7];
        if (end > this.maxEnd) this.maxEnd = end;
        i = i + 1 === this.capacity ? 0 : i + 1;
      }
      this.buffer.needsUpdate = true; // at most 20 kB
      this.count = 0;
      this.mesh.geometry.instanceCount = this.high;
    }
    this.mesh.visible = time < this.maxEnd;
    if (!this.mesh.visible && this.high > 0) { this.head = 0; this.high = 0; }
  }

  clear(): void {
    for (let i = 0; i < this.capacity; i++) this.data[i * STRIDE + 3] = 1e9;
    this.buffer.needsUpdate = true;
    this.count = 0; this.maxEnd = -1; this.head = 0; this.high = 0;
    this.mesh.visible = false;
  }

  countLive(time: number): number {
    let n = 0;
    for (let i = 0; i < this.high; i++) { const a = time - this.data[i * STRIDE + 3]; if (a >= 0 && a < this.data[i * STRIDE + 7]) n++; }
    return n;
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
