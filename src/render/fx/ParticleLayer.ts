import * as THREE from 'three';

/**
 * GPU-animated particle layer: one instanced quad per particle, ONE draw call per layer, one program for all layers.
 * Motion (drag, gravity, wind), size / alpha / colour over life, flipbook frames, rotation, the floor clamp and the
 * lighting of smoke are evaluated on the GPU from the spawn state, so the CPU only uploads the handful of slots written
 * this frame (ring buffer, FIFO overwrite when full). No per-frame work proportional to the particle count.
 *
 * Blending is premultiplied (ONE, ONE_MINUS_SRC_ALPHA): emissive sprites write alpha 0 (additive), fire and explosions
 * write both their glow and the soot around it, everything else is ordinary "over".
 */

/** Particle render modes (packed into aE.z together with the tile and the emissive flag). */
export const PMode = {
  /** camera-facing sprite, rotating */
  BILLBOARD: 0,
  /** ribbon from p - v*stretch to p (sparks, droplets) */
  STRETCH: 1,
  /** travelling streak along aB (tracers) */
  TRACER: 2,
  /** ribbon from p to p + aB, turned around its axis to face the camera (flames, muzzle tongues, spray, lightning) */
  AXIAL: 3,
} as const;

/** Simulated flipbooks (public/textures/fx/flip.webp, tools/fx). Tiles below 16 index the procedural atlas. */
export const FLIP = { EXPLOSION: 16, FIRE: 17, SMOKE: 18, BLOOD_A: 19, BLOOD_B: 20, BLOOD_C: 21, BLOOD_D: 22 } as const;

/** Mutable spawn description; reuse one instance (zero allocations per spawn). */
export class PSpec {
  px = 0; py = 0; pz = 0;
  vx = 0; vy = 0; vz = 0;
  life = 1;
  size0 = 0.1; size1 = 0.1;
  rot = 0; spin = 0;
  /** albedo when lit, HDR radiance when emissive */
  r = 1; g = 1; b = 1; a = 1;
  gravity = 0; drag = 0;
  tile = 0; mode: number = PMode.BILLBOARD;
  /** glows by itself (additive); otherwise lit by sun, sky and the nearest effect lights */
  emissive = false;
  /** STRETCH: seconds of motion blur; TRACER: streak length (m) */
  stretch = 0;
  fadeIn = 0; fadeOut = 0.6;
  /** emissive: 0..1, colour cools toward deep orange/red over life. FIRE / EXPLOSION tiles: ignored */
  heat = 0;
  /** lit sprites: how much direct sun / moon reaches this spot (0 shade .. 1) */
  sun = 0.6;
  /** TRACER: path length (m) */
  extra = 0;
  /** seconds before the particle appears; negative = already that old (pre-warmed columns) */
  delay = 0;
  /** floor under this particle (world y): droplets stop there, soft sprites fade into it (not TRACER) */
  floor = -1000;

  reset(): this {
    this.px = this.py = this.pz = 0;
    this.vx = this.vy = this.vz = 0;
    this.life = 1; this.size0 = this.size1 = 0.1; this.rot = this.spin = 0;
    this.r = this.g = this.b = this.a = 1;
    this.gravity = this.drag = 0; this.tile = 0; this.mode = PMode.BILLBOARD; this.stretch = 0; this.emissive = false;
    this.fadeIn = 0; this.fadeOut = 0.6; this.heat = 0; this.sun = 0.6; this.extra = 0; this.delay = 0; this.floor = -1000;
    return this;
  }
}

const STRIDE = 24;
export const PARTICLE_LIGHTS = 4;

const vert = /* glsl */ `
attribute vec4 aA; // spawn pos xyz, spawn time
attribute vec4 aB; // velocity xyz (axis for AXIAL), life
attribute vec4 aC; // size0, size1, rot0, spin
attribute vec4 aD; // rgb, alpha
attribute vec4 aE; // gravity, drag, tile + 64*mode + 512*emissive, stretch
attribute vec4 aF; // fadeIn, fadeOut, heat (emissive) / sun visibility (lit), extra (TRACER) / floor (other modes)
uniform float uTime;
uniform float uPixel;
uniform vec3 uWind;
uniform float uSoft;                       // 1: the scene depth is available
uniform vec3 uSunDir;                      // view space
uniform vec3 uSunCol;
uniform vec4 uLPos[${PARTICLE_LIGHTS}];    // world position, range
uniform vec3 uLCol[${PARTICLE_LIGHTS}];
varying vec4 vUv;                          // atlas uv; second flipbook frame
varying vec2 vQ;
varying vec4 vCol;
varying vec4 vK;                           // sheet (0 atlas, 1 smoke, 2 hot, 3 blood), frame mix, streak, emissive
varying vec3 vSoft;                        // height above the floor, floor fade height, depth fade distance
varying vec4 vKey;                         // direct light on this sprite: direction in sprite space, visibility
varying vec3 vFire;                        // light from effects
varying vec2 vFireDir;
varying float vZ;
#include <fog_pars_vertex>

vec4 flipCell(float tile, float f) {       // atlas uv origin and size of frame f (v up)
  vec2 o; vec2 c;
  if (tile < 16.5) { o = vec2(0.0); c = vec2(0.125); }
  else if (tile < 17.5) { o = vec2(0.0, 0.5); c = vec2(0.0625, 0.125); }
  else if (tile < 18.5) { o = vec2(0.5); c = vec2(0.0625); }
  else { o = vec2(0.5, 0.75 + (tile - 19.0) * 0.0625); c = vec2(0.0625); }
  vec2 k = o + vec2(mod(f, 8.0), floor(f / 8.0)) * c;
  return vec4(k.x, 1.0 - k.y - c.y, c);
}

void main() {
  float age = uTime - aA.w;
  float life = aB.w;
  float t = age / life;
  if (age < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

  float code = aE.z;
  float emis = floor(code / 512.0 + 0.001);
  code -= emis * 512.0;
  float mode = floor(code / 64.0 + 0.001);
  float tile = code - mode * 64.0;
  float sheet = tile < 15.5 ? 0.0 : tile < 17.5 ? 2.0 : tile < 18.5 ? 1.0 : 3.0;

  float k = aE.y;
  vec3 g = vec3(0.0, -aE.x, 0.0);
  float e = exp(-k * age);
  float dragInt = k > 1e-4 ? (1.0 - e) / k : age;
  vec3 p; vec3 v;
  if (k > 1e-4) {
    vec3 vt = g / k;
    if (aE.x < 0.0) vt += uWind;           // rising smoke leans with the wind
    p = aA.xyz + (aB.xyz - vt) * dragInt + vt * age;
    v = (aB.xyz - vt) * e + vt;
  } else {
    p = aA.xyz + aB.xyz * age + 0.5 * g * age * age;
    v = aB.xyz + g * age;
  }
  float te = 1.0 - (1.0 - t) * (1.0 - t);
  float size = mix(aC.x, aC.y, te);
  bool tracer = mode > 1.5 && mode < 2.5;
  float gy = tracer ? -1000.0 : aF.w;
  if (aE.x > 0.0 && mode < 1.5) {
    float fy = gy + size * 0.3;
    if (p.y < fy) { p.y = fy; v.y = 0.0; }
  }

  float alpha = aD.a;
  if (aF.x > 0.0) alpha *= smoothstep(0.0, aF.x, t);
  alpha *= 1.0 - smoothstep(aF.y, 1.0, t);
  vec3 col = aD.rgb;
  if (emis > 0.5 && sheet < 0.5) col *= mix(vec3(1.0), vec3(1.0, 0.3, 0.07), clamp(t * aF.z, 0.0, 1.0));

  vec2 q = position.xy + 0.5;
  vec3 mv;
  vec3 sx = vec3(1.0, 0.0, 0.0), sy = vec3(0.0, 1.0, 0.0);   // sprite axes in view space
  float streak = 0.0;
  vSoft = vec3(p.y - gy, 0.0, 0.0);
  float dist = -(viewMatrix * vec4(p, 1.0)).z;
  if (mode < 0.5) {
    float rot = aC.z + aC.w * dragInt;
    float c = cos(rot), s = sin(rot);
    sx = vec3(c, s, 0.0); sy = vec3(-s, c, 0.0);
    vec3 off = (sx * position.x + sy * position.y) * size;
    mv = (viewMatrix * vec4(p, 1.0)).xyz + off;
    // world-space height of this corner (camera right / up are the rows of the view matrix)
    vSoft.x += viewMatrix[1][0] * off.x + viewMatrix[1][1] * off.y;
    if (size > 0.12) { vSoft.y = min(size * 0.3, 0.35); vSoft.z = min(size * 0.35, 0.9); }
    // big puffs thin out right in front of the lens instead of filling the screen (and the fill rate)
    if (size > 0.45 && emis < 0.5) alpha *= smoothstep(0.35, min(2.4, 0.6 + size * 0.55), dist);
  } else {
    vec3 A; vec3 B; float caps = 1.0;
    if (mode < 1.5) {
      A = p - v * aE.w; B = p; streak = 1.0;
    } else if (tracer) {
      float spd = length(aB.xyz);
      vec3 dir = aB.xyz / max(spd, 1e-4);
      // starts fully extended at the muzzle, the head travels to the target, the tail catches up
      float dh = min(spd * age + aE.w, aF.w);
      float dt = min(spd * age, aF.w);
      A = aA.xyz + dir * dt; B = aA.xyz + dir * dh; streak = 1.0;
    } else {
      A = aA.xyz; B = aA.xyz + aB.xyz * (size / max(aC.x, 1e-4)); caps = 0.0;
      vSoft.x = mix(A.y, B.y, q.y) - gy;
      if (sheet > 0.5) vSoft.z = min(size * 0.3, 0.5);
      if (sheet > 1.5 && sheet < 2.5) alpha *= smoothstep(0.25, 1.1, dist);
    }
    vec3 a = (viewMatrix * vec4(A, 1.0)).xyz;
    vec3 b = (viewMatrix * vec4(B, 1.0)).xyz;
    vec3 mid = 0.5 * (a + b);
    vec3 toCam = normalize(-mid);
    vec3 d = b - a;
    vec3 dp = d - toCam * dot(d, toCam);
    float L = length(dp);
    vec3 along = L > 1e-5 ? dp / L : normalize(cross(toCam, vec3(0.0001, 1.0, 0.0)));
    vec3 side = normalize(cross(along, toCam));
    float w = size;
    // keep thin streaks at >= ~1.4 px wide and trade the extra width for alpha (no shimmer, no vanishing)
    float wMin = uPixel * max(-mid.z, 0.05) * 1.4;
    if (caps > 0.5 && w < wMin) { alpha *= w / wMin; w = wMin; }
    mv = mix(a, b, q.y) + along * (caps * w * 0.5 * (2.0 * q.y - 1.0)) + side * (position.x * w);
    sx = side; sy = along;
  }
  if (alpha < 0.003) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

  // texture coordinates
  float fmix = 0.0;
  if (sheet < 0.5) {
    vec2 cell = vec2(mod(tile, 4.0), floor(tile / 4.0));
    vUv = vec4((cell + q) / 4.0, 0.0, 0.0);
  } else {
    vec2 fq = q;
    float f;
    float n = 32.0;
    if (sheet > 2.5) {
      n = 8.0;
      f = min(te * 1.1, 0.999) * 7.0;
      if (mode > 2.5) { fq = q.yx; vec3 h = sx; sx = sy; sy = h; }      // spray sheets run along the axis
      if (aC.w < 0.0) fq.y = 1.0 - fq.y;
    } else if (tile < 16.5) f = t * 30.99;
    else if (tile < 17.5) { f = mod(age * 21.0 + aC.z * 32.0, 32.0); if (aC.w < 0.0) { fq.x = 1.0 - fq.x; sx = -sx; } }
    else f = t * 30.99;
    float f0 = floor(f);
    fmix = f - f0;
    vec4 c0 = flipCell(tile, f0);
    vec4 c1 = flipCell(tile, tile > 16.5 && tile < 17.5 ? mod(f0 + 1.0, 32.0) : min(f0 + 1.0, n - 1.0));
    fq = mix(vec2(0.006), vec2(0.994), fq);
    vUv = vec4(c0.xy + fq * c0.zw, c1.xy + fq * c1.zw);
  }

  // light
  vKey = vec4(dot(uSunDir, sx), dot(uSunDir, sy), dot(uSunDir, vec3(0.0, 0.0, 1.0)), emis > 0.5 ? 0.0 : aF.z);
  vFire = vec3(0.0); vFireDir = vec2(0.0);
  if (emis < 0.5) {
    vec3 fd = vec3(0.0);
    for (int i = 0; i < ${PARTICLE_LIGHTS}; i++) {
      vec3 l = uLPos[i].xyz - p;
      float d2 = dot(l, l);
      float r2 = uLPos[i].w * uLPos[i].w;
      if (d2 < r2) {
        float f = 1.0 - d2 / r2;
        vec3 c = uLCol[i] * (f * f / (0.6 + d2));
        vFire += c;
        fd += l * inversesqrt(d2 + 1e-4) * (c.r + c.g);
      }
    }
    vec3 fv = normalize((viewMatrix * vec4(fd + vec3(0.0, 1e-4, 0.0), 0.0)).xyz);
    vFireDir = vec2(dot(fv, sx), dot(fv, sy));
  }

  vQ = q;
  vCol = vec4(col, alpha);
  vK = vec4(sheet, fmix, streak, emis);
  vZ = mv.z;
  vec4 mvPosition = vec4(mv, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const frag = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uFlip;
uniform sampler2D uDepth;
uniform vec4 uDepthInfo;                   // 1/width, 1/height, near, far
uniform float uSoft;
uniform vec3 uSunCol;
uniform vec3 uSky;
uniform vec3 uGnd;
varying vec4 vUv;
varying vec2 vQ;
varying vec4 vCol;
varying vec4 vK;
varying vec3 vSoft;
varying vec4 vKey;
varying vec3 vFire;
varying vec2 vFireDir;
varying float vZ;
#include <fog_pars_fragment>

/** How bright the puff is when lit from d (sprite space), from its baked right / top / left lighting. */
float lit(vec3 m, vec3 d) {
  float av = (m.x + m.y + m.z) * 0.333;
  vec3 s = d * d;
  float x = d.x > 0.0 ? m.x : m.z;
  float y = d.y > 0.0 ? m.y : av * 0.75;
  return (x * s.x + y * s.y + av * (d.z > 0.0 ? 1.1 : 0.7) * s.z) / max(s.x + s.y + s.z, 1e-3);
}

void main() {
  float sheet = vK.x;
  vec4 tex;
  vec3 rgb;
  float a;
  float add = vK.w;
  if (sheet < 0.5) {
    tex = texture2D(uMap, vUv.xy);
    a = tex.a * vCol.a;
    a *= mix(1.0, mix(0.15, 1.0, vQ.y), vK.z);              // streaks: bright head, fading tail
    rgb = vCol.rgb * tex.rgb;
    if (add < 0.5) {
      vec2 n = vQ * 2.0 - 1.0;                              // round-ish shading for dust and drops
      float nz = sqrt(max(0.0, 1.0 - dot(n, n)));
      float kd = 0.42 + 0.58 * clamp(dot(vec3(n, nz), vKey.xyz), 0.0, 1.0);
      vec3 L = uSunCol * (vKey.w * kd * 0.85) + mix(uGnd, uSky, 0.5 + 0.35 * n.y) + vFire * (0.6 + 0.4 * dot(n, vFireDir));
      rgb *= L;
    }
  } else {
    tex = mix(texture2D(uFlip, vUv.xy), texture2D(uFlip, vUv.zw), vK.y);
    if (sheet < 1.5) {                                      // smoke
      vec3 m = tex.rgb * tex.rgb;
      a = tex.a * vCol.a;
      vec3 L = uSunCol * (vKey.w * lit(m, vKey.xyz)) + mix(uGnd, uSky, 0.25 + 0.75 * m.g) * (0.45 + 0.65 * m.g) + vFire * lit(m, vec3(vFireDir, 0.35));
      rgb = vCol.rgb * L;
    } else if (sheet < 2.5) {                               // fire, explosion: glow + the soot it carries
      float h = tex.r * tex.r * 1.7;
      vec3 glow = vec3(h * 2.7, pow(h, 1.75) * 1.35, pow(h, 3.2) * 0.55) * vCol.rgb;
      vec3 L = (uSunCol * 0.45 + uSky) * (tex.g * tex.g) * 0.8 + uGnd * 0.5;
      a = tex.a * vCol.a;
      rgb = vec3(0.085, 0.078, 0.072) * L * a + glow * vCol.a;
      add = 2.0;
    } else {                                                // blood
      a = tex.a * vCol.a;
      vec3 L = uSunCol * (vKey.w * 0.55) + mix(uGnd, uSky, 0.6) + vFire * 0.7;
      rgb = (vCol.rgb * (tex.r * 1.35) + vec3(tex.g * 0.16)) * L;
    }
  }
  float fade = 1.0;
  if (uSoft > 0.5) {
    if (vSoft.z > 0.0) {
      float z = texture2D(uDepth, gl_FragCoord.xy * uDepthInfo.xy).r;
      float n = uDepthInfo.z, f = uDepthInfo.w;
      float sceneZ = (n * f) / ((f - n) * z - f);
      fade = clamp((vZ - sceneZ) / vSoft.z, 0.0, 1.0);
      fade = fade * fade * (3.0 - 2.0 * fade);
    }
  } else if (vSoft.y > 0.0) fade = smoothstep(0.0, vSoft.y, vSoft.x);
  a *= fade;
  if (add > 1.5) rgb *= fade;
#ifdef USE_FOG
  #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  if (add < 0.5) rgb = mix(rgb, fogColor, fogFactor);
  else if (add < 1.5) rgb *= 1.0 - fogFactor;
  else rgb = rgb * (1.0 - fogFactor) + fogColor * (a * fogFactor);
#endif
  if (add < 0.5) gl_FragColor = vec4(rgb * a, a);
  else if (add < 1.5) gl_FragColor = vec4(rgb * a, 0.0);
  else gl_FragColor = vec4(rgb, a);
}
`;

export interface SharedParticleUniforms {
  uTime: { value: number };
  uPixel: { value: number };
  uWind: { value: THREE.Vector3 };
  uSoft: { value: number };
  uDepth: { value: THREE.Texture | null };
  uDepthInfo: { value: THREE.Vector4 };
  uSunDir: { value: THREE.Vector3 };
  uSunCol: { value: THREE.Color };
  uSky: { value: THREE.Color };
  uGnd: { value: THREE.Color };
  uLPos: { value: THREE.Vector4[] };
  uLCol: { value: THREE.Color[] };
  uFlip: { value: THREE.Texture };
  uMap: { value: THREE.Texture };
}

const _vp = new THREE.Vector4();

/** One material (one program) shared by every particle layer. */
export function makeParticleMaterial(shared: SharedParticleUniforms): THREE.ShaderMaterial {
  const uniforms: Record<string, THREE.IUniform> = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(shared as unknown as Record<string, THREE.IUniform>) };
  return new THREE.ShaderMaterial({
    name: 'fx-particles',
    vertexShader: vert,
    fragmentShader: frag,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

export class ParticleLayer {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly capacity: number;
  private data: Float32Array;
  private buffer: THREE.InstancedInterleavedBuffer;
  private head = 0;
  private highWater = 0;
  private dirtyStart = 0;
  private dirtyCount = 0;
  private maxEnd = -1;
  private fullUpload = false;
  // preallocated update-range records pushed straight into buffer.updateRanges (three clears the array after upload)
  private r0 = { start: 0, count: 0 };
  private r1 = { start: 0, count: 0 };

  constructor(capacity: number, material: THREE.ShaderMaterial, name: string, renderOrder: number, before: (r: THREE.WebGLRenderer, c: THREE.Camera) => void) {
    this.capacity = capacity;
    this.data = new Float32Array(capacity * STRIDE);
    // everything starts dead: spawn time far in the future
    for (let i = 0; i < capacity; i++) { this.data[i * STRIDE + 3] = 1e9; this.data[i * STRIDE + 7] = 1; }
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);

    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    const names = ['aA', 'aB', 'aC', 'aD', 'aE', 'aF'];
    for (let i = 0; i < names.length; i++) geo.setAttribute(names[i], new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    geo.instanceCount = 0;

    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    // N8AO: don't re-render these in its transparency passes (saves 2 draws/layer/frame)
    this.mesh.userData.treatAsOpaque = true;
    const pix = material.uniforms.uPixel;
    this.mesh.onBeforeRender = (renderer, _scene, camera) => {
      renderer.getCurrentViewport(_vp);
      const cam = camera as THREE.PerspectiveCamera;
      if (cam.isPerspectiveCamera && _vp.w > 0) pix.value = (2 * Math.tan(THREE.MathUtils.DEG2RAD * cam.fov * 0.5)) / (cam.zoom * _vp.w);
      before(renderer, camera);
    };
  }

  /** Write one particle. The time slot temporarily stores the delay; `flush` turns it into an absolute time. */
  emit(s: PSpec): void {
    const i = this.head;
    this.head = (i + 1) % this.capacity;
    if (i + 1 > this.highWater) this.highWater = i + 1;
    if (this.dirtyCount === 0) this.dirtyStart = i;
    if (this.dirtyCount < this.capacity) this.dirtyCount++;
    const d = this.data;
    const o = i * STRIDE;
    d[o] = s.px; d[o + 1] = s.py; d[o + 2] = s.pz; d[o + 3] = s.delay;
    d[o + 4] = s.vx; d[o + 5] = s.vy; d[o + 6] = s.vz; d[o + 7] = Math.max(1e-3, s.life);
    d[o + 8] = s.size0; d[o + 9] = s.size1; d[o + 10] = s.rot; d[o + 11] = s.spin;
    d[o + 12] = s.r; d[o + 13] = s.g; d[o + 14] = s.b; d[o + 15] = s.a;
    d[o + 16] = s.gravity; d[o + 17] = s.drag; d[o + 18] = s.tile + 64 * s.mode + (s.emissive ? 512 : 0); d[o + 19] = s.stretch;
    d[o + 20] = s.fadeIn; d[o + 21] = s.fadeOut; d[o + 22] = s.emissive ? s.heat : s.sun; d[o + 23] = s.mode === PMode.TRACER ? s.extra : s.floor;
  }

  /** Stamp spawn times for this frame's particles and queue the minimal GPU upload. */
  flush(time: number): void {
    const n = this.dirtyCount;
    if (n > 0) {
      const d = this.data;
      const cap = this.capacity;
      let idx = this.dirtyStart;
      for (let c = 0; c < n; c++) {
        const o = idx * STRIDE;
        d[o + 3] += time;
        const end = d[o + 3] + d[o + 7];
        if (end > this.maxEnd) this.maxEnd = end;
        idx = idx + 1 === cap ? 0 : idx + 1;
      }
      const start = this.dirtyStart;
      const ranges = this.buffer.updateRanges;
      // ranges still pending means no render consumed last frame's upload: send the whole buffer instead
      if (this.fullUpload || ranges.length > 0) this.buffer.clearUpdateRanges();
      else if (start + n <= cap) {
        this.r0.start = start * STRIDE; this.r0.count = n * STRIDE;
        ranges.push(this.r0);
      } else {
        this.r0.start = start * STRIDE; this.r0.count = (cap - start) * STRIDE;
        this.r1.start = 0; this.r1.count = (start + n - cap) * STRIDE;
        ranges.push(this.r0, this.r1);
      }
      this.buffer.needsUpdate = true;
      this.dirtyCount = 0;
      this.mesh.geometry.instanceCount = this.highWater;
    } else if (this.fullUpload) {
      this.buffer.clearUpdateRanges();
      this.buffer.needsUpdate = true;
    }
    this.fullUpload = false;
    this.mesh.visible = time < this.maxEnd;
    // after a quiet spell start over at slot 0, so the next small effect does not draw a full ring of dead quads
    if (!this.mesh.visible && this.highWater > 0) { this.head = 0; this.highWater = 0; }
  }

  /** Live particle count (CPU scan, for debug readouts only). */
  countLive(time: number): number {
    let n = 0;
    const d = this.data;
    for (let i = 0; i < this.highWater; i++) {
      const o = i * STRIDE;
      const age = time - d[o + 3];
      if (age >= -1e-4 && age < d[o + 7]) n++; // epsilon: spawn times are stored as float32
    }
    return n;
  }

  clear(): void {
    for (let i = 0; i < this.capacity; i++) this.data[i * STRIDE + 3] = 1e9;
    this.fullUpload = true;
    this.dirtyCount = 0;
    this.maxEnd = -1;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
