import * as THREE from 'three';

/**
 * State shared by the lighting systems each frame. Sky, FarShadow, LightGrid, LightPool and Flashlights write it;
 * Post (volumetrics, grade) and the patched shader chunks read it. Plain data, no allocations per frame.
 */

/** Maximum pooled dynamic lights (constant, so shader programs never depend on how many are in use). */
export const DYN_MAX = 8;

/** Colour grade: AgX tone curve + a CDL "look" per time of day (Sky keyframes). */
export interface Grade {
  exposure: number;
  /** slope / offset / power per channel, applied after the AgX curve */
  slope: THREE.Vector3;
  offset: THREE.Vector3;
  power: THREE.Vector3;
  saturation: number;
  /** split tone, multiplied into shadows / highlights */
  shadow: THREE.Vector3;
  high: THREE.Vector3;
  bloom: number;
  vignette: number;
}

export const frame = {
  time: 0,
  /** Frame counter and whether temporal AA averages per-frame noise (set by Post). */
  no: 0,
  taa: false,
  /** Directional light (sun or moon) with its near shadow map. */
  sun: null as THREE.DirectionalLight | null,
  /** Cached whole-campus shadow map of the static world (depth compare texture) and world → uv matrix. */
  farShadow: { tex: null as THREE.Texture | null, matrix: new THREE.Matrix4(), on: 0 },
  /** The local player's flashlight. */
  flash: null as THREE.SpotLight | null,
  /** Pooled lights, 3 vec4 each: (pos, 1/r²), (colour, cone offset), (cone dir × scale, −). */
  dyn: new Float32Array(DYN_MAX * 12),
  dynCount: 0,
  /** Baked light volumes (LightGrid): world → uvw. */
  grid: { tex: null as THREE.Data3DTexture | null, min: new THREE.Vector3(), inv: new THREE.Vector3(1, 1, 1), on: 0 },
  /** Volumetric light: scattering density near the ground, height falloff, base height, extra ground mist. */
  vol: {
    density: 0.004, falloff: 0.06, base: 0, mist: 0.0, mistFalloff: 0.5,
    sun: new THREE.Color(), sunPhase: 0.6,
    lampWarm: new THREE.Color(), lampCool: new THREE.Color(),
  },
  grade: {
    exposure: 1, slope: new THREE.Vector3(1, 1, 1), offset: new THREE.Vector3(), power: new THREE.Vector3(1, 1, 1), saturation: 1,
    shadow: new THREE.Vector3(1, 1, 1), high: new THREE.Vector3(1, 1, 1), bloom: 1, vignette: 0.4,
  } as Grade,
  /** 0 dry … 1 raining (screen-space reflections and lens drops). */
  rain: 0,
  night: 0,
  /** Average radiance of the open sky as the reflections see it. */
  sky: new THREE.Color(),
  /** 1 while the camera is in a closed hall without windows (gjb/opera.ts): no outdoor haze between its walls. */
  sealed: 0,
  /** The local player's feet as drawn this frame, w = 1 while there is one (temporal AA: Post.ts). */
  body: new THREE.Vector4(),
  /** Lightning flash brightness this frame. */
  flashSky: 0,
};

/** Fog parameters shared by every material (see shaderPatches.ts for the layout). */
export const ATM_VEC4 = 6;
export const atm = new Float32Array(ATM_VEC4 * 4);

/** Bound where a shadow map does not exist (yet): WebGL rejects a draw whose shadow sampler has an ordinary texture. */
export const blankShadow = new THREE.DepthTexture(1, 1);
blankShadow.compareFunction = THREE.LessEqualCompare;
blankShadow.needsUpdate = true;
