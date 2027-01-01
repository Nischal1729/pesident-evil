import * as THREE from 'three';
import { frame } from '../render/frame';
import { injectWorldLighting } from './materials';
import { mirrorAround } from './surfaces/around';
import { rockPars, swayUniforms } from './vegetation/sway';

/**
 * Window glass of vehicles: the `glass` material of the models in public/models/props (tools/props `Baker.glass`). One
 * dark tint for every pane; how much it hides comes per pane from uv.x (0.2 clear windscreen … 0.7 smoked quarter light),
 * more at a flat angle. Reflections stay at full strength however clear the pane is.
 */
const glasses: (THREE.MeshStandardMaterial | undefined)[] = [];
/** `rocks`: of a vehicle light enough to rock on its springs when something explodes beside it (those in MOVING) */
export function vehicleGlass(rocks = false): THREE.MeshStandardMaterial {
  const have = glasses[+rocks];
  if (have) return have;
  const m = glasses[+rocks] = new THREE.MeshStandardMaterial({ color: 0x0c1113, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true });
  m.name = 'vehicle_glass';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = uv.x;');
    if (rocks) {
      Object.assign(sh.uniforms, swayUniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${rockPars}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = rock( transformed );');
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPane;')
      .replace('#include <opaque_fragment>', `
  float paneF = pow( 1.0 - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), 4.0 );
  float paneA = mix( vPane, 0.9, paneF );
  gl_FragColor = vec4( totalDiffuse * paneA + totalSpecular, paneA );`)
      .replace('#include <premultiplied_alpha_fragment>', '');
    mirrorAround(sh, '1.3');
    injectWorldLighting(sh);
  };
  m.customProgramCacheKey = () => `vehicle_glass_v3_${rocks}`;
  return m;
}
export const isGlass = (m: THREE.Material): boolean => m.name.startsWith('glass');

/**
 * The dark patch under a vehicle: a soft-edged sheet just over the road, half width × half length in metres. The sky
 * hardly reaches the ground there, and neither the light grid nor the shadow map (sun only) knows about parked vehicles.
 */
export function underShade(hw: number, hl: number): THREE.BufferGeometry {
  // rings from the middle outwards: [metres beyond the body's outline, darkness]
  const out = Math.min(0.55, hw * 0.5), ring: [number, number][] = [[-0.34, 1], [-0.08, 0.72], [out * 0.35, 0.3], [out, 0]], n = 24;
  const pos = [0, 0.03, 0], col = [0, 0, 0, 1], idx: number[] = [];
  for (const [d, a] of ring) for (let k = 0; k < n; k++) {
    const t = ((k + 0.5) / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), r = 0.3 + Math.max(0, d); // a rectangle with round corners
    const f = 1 / Math.max(Math.abs(c), Math.abs(s)), x = c * f * (hw + d - r) + c * r, z = s * f * (hl + d - r) + s * r;
    pos.push(x, 0.03, z); col.push(0, 0, 0, a);
  }
  for (let k = 0; k < n; k++) {
    const q = (k + 1) % n;
    idx.push(0, 1 + q, 1 + k);
    for (let i = 0; i < ring.length - 1; i++) { const a = 1 + i * n + k, b = 1 + i * n + q; idx.push(a, b, a + n, b, b + n, a + n); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
/** the offset beats the one asphalt and pavers have against the ground (Campus.ts, -4) */
let shade: THREE.MeshBasicMaterial | null = null;
export const underShadeMaterial = (): THREE.MeshBasicMaterial => shade ??= Object.assign(new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true /* flat: its two sides never lie over each other */, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -10 }), { name: 'under_shade' });
/** half width and length of the patch under each vehicle type */
export const UNDER: Record<string, [number, number]> = { car: [0.86, 1.95], auto: [0.62, 1.3], bus: [1.24, 5.3] };
export const underOf = (prop: string): string | null => prop.includes('bus') ? 'bus' : prop === 'auto' ? 'auto' : prop.startsWith('car') ? 'car' : null;

/**
 * Parts that stand differently from vehicle to vehicle: what turns with the handlebar and a lid that opens. The models mark
 * them per vertex (`_st`: 1 and 0.5, tools/props `moves`), each instance says how far (attribute `iSt`: steering, lid, in
 * radians); the vertex shader turns them, in the shadow too. [point, axis] in the model's metres.
 */
type Hinge = [THREE.Vector3Tuple, THREE.Vector3Tuple];
interface Moving { steer: Hinge; /** a pair of wheels: the point is mirrored to the vertex's side */ pair?: boolean; lid?: Hinge; /** two-wheelers have no lid: that angle turns the wheels (rideWheels). Front, rear: height and place of the axle, radius, half width */ wheels?: [THREE.Vector4Tuple, THREE.Vector4Tuple]; /** wheels that do not stand in the middle: from how far out (front, rear). Their angle comes with ROLLS on top, so that a lid can use the same number */ inner?: [number, number]; /** steering wheel: middle, axis, radius */ helm?: [THREE.Vector3Tuple, THREE.Vector3Tuple, number]; /** side stand: the box it is in (from, to), folded up about the first corner's height and place */ stand?: [THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector2Tuple] }
const CAR: Moving = { steer: [[0.72, 0.305, 1.18], [0, 1, 0]], pair: true, wheels: [[0.305, 1.18, 0.307, 0.9], [0.305, -1.27, 0.307, 0.9]], inner: [0.6, 0.6], helm: [[-0.36, 0.905, 0.335], [0, -0.4067, 0.9135], 0.205] };
export const MOVING: Record<string, Moving> = {
  auto: { steer: [[0, 0.62, 0.9], [0, 0.9063, -0.4226]], lid: [[0, 0.868, -1.248], [1, 0, 0]], wheels: [[0.203, 1.07, 0.2045, 0.07], [0.203, -0.93, 0.2045, 0.66]], inner: [0, 0.49] },
  bike: { steer: [[0, 0.6, 0.545], [0, 0.9761, -0.2174]], wheels: [[0.233, 0.63, 0.2345, 0.0505], [0.217, -0.63, 0.2195, 0.058]], stand: [[0.103, 0.01, -0.14], [0.25, 0.16, -0.01], [0.185, -0.03]] }, motorbike: { steer: [[0, 0.84, 0.425], [0, 0.9575, -0.2884]], wheels: [[0.3, 0.618, 0.3015, 0.0435], [0.3, -0.618, 0.3015, 0.05]], stand: [[0.103, 0.01, -0.19], [0.3, 0.228, -0.045], [0.215, -0.06]] },
  // the ones to ride (tools/props/heroes.py)
  racer: { steer: [[0, 0.84, 0.424], [0, 0.9135, -0.4067]], wheels: [[0.3, 0.705, 0.3015, 0.058], [0.312, -0.7, 0.3135, 0.0785]], stand: [[0.2, 0.01, -0.24], [0.3, 0.1, -0.14], [0.19, -0.09]] },
  classic: { steer: [[0, 0.84, 0.419], [0, 0.9135, -0.4067]], wheels: [[0.322, 0.69, 0.3235, 0.052], [0.316, -0.67, 0.3175, 0.064]], stand: [[0.2, 0.01, -0.2], [0.3, 0.1, -0.1], [0.225, -0.06]] },
  retro: { steer: [[0, 0.6, 0.478], [0, 0.9761, -0.2174]], wheels: [[0.226, 0.6, 0.2275, 0.0505], [0.226, -0.59, 0.2275, 0.0505]], stand: [[0.19, 0.01, -0.21], [0.28, 0.1, -0.12], [0.24, -0.095]] },
  car: CAR, car_sedan: CAR, car_open: CAR, car_burnt: CAR,
};
/** Both wheels' angles in the one number an instance has for them: the rear one in 256 steps, the front one exactly; 2048 more folds the stand. */
export const rideWheels = (front: number, rear: number, folded = false): number => { const T = Math.PI * 2, f = ((front % T) + T) % T, r = ((rear % T) + T) % T; return Math.min(255, Math.floor((r / T) * 256)) * 8 + f + (folded ? 2048 : 0); };
/** added to rideWheels for vehicles that have a lid or wheels at their sides */
export const ROLLS = 4096;
export function movingVertex(sh: THREE.WebGLProgramParametersWithUniforms, name: string): void {
  const m = MOVING[name]; if (!m) return;
  const v = (q: THREE.Vector3Tuple) => ({ value: new THREE.Vector3(...q) }), H = m.helm, lid = m.lid ?? [[0, 0, 0], [1, 0, 0]];
  Object.assign(sh.uniforms, { stP: v(m.steer[0]), stA: v(m.steer[1]), lidP: v(lid[0]), lidA: v(lid[1]), stPair: { value: m.pair ? 1 : 0 }, whI: { value: new THREE.Vector3(m.inner?.[0] ?? 0, m.inner?.[1] ?? 0, m.inner ? ROLLS : 0) }, hmP: { value: new THREE.Vector4(...(H?.[0] ?? [0, 0, 0]), H?.[2] ?? 0) }, hmA: v(H?.[1] ?? [0, 0, 1]), whF: { value: new THREE.Vector4(...(m.wheels?.[0] ?? [0, 0, 0, 0])) }, sdA: v(m.stand?.[0] ?? [9, 9, 9]), sdB: v(m.stand?.[1] ?? [9, 9, 9]), sdH: { value: new THREE.Vector2(...(m.stand?.[2] ?? [0, 0])) }, whR: { value: new THREE.Vector4(...(m.wheels?.[1] ?? [0, 0, 0, 0])) } }, swayUniforms);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute float aSt; attribute vec2 iSt;
uniform vec3 stP, stA, lidP, lidA, whI, hmA; uniform vec4 hmP; uniform float stPair; uniform vec4 whF, whR; uniform vec3 sdA, sdB; uniform vec2 sdH;
vec3 stTurn( vec3 p, vec3 ax, float a ) { float c = cos( a ), s = sin( a ); return p * c + cross( ax, p ) * s + ax * dot( ax, p ) * ( 1.0 - c ); }
vec3 whTurn( vec3 p, vec4 w, float a, float at, float inner ) {
  vec2 d = position.yz - w.xy;
  if ( dot( d, d ) > w.z * w.z || abs( position.x ) > w.w || abs( position.x ) < inner ) return p;
  vec3 o = at * vec3( 0.0, w.xy );
  return stTurn( p - o, vec3( 1.0, 0.0, 0.0 ), a ) + o;
}
vec3 stMove( vec3 p, float at ) {
  float wh = iSt.y - whI.z;
  if ( whF.z > 0.0 && wh > 0.0 ) p = aSt > 0.75 ? whTurn( p, whF, mod( wh, 8.0 ), at, whI.x ) : whTurn( p, whR, floor( mod( wh, 2048.0 ) / 8.0 ) * 0.0245437, at, whI.y );
  if ( hmP.w > 0.0 && wh > 0.0 && aSt < 0.25 ) { vec3 d = position - hmP.xyz; float h = dot( d, hmA ); if ( abs( h ) < 0.05 && dot( d, d ) - h * h < hmP.w * hmP.w ) { vec3 o = at * hmP.xyz; return stTurn( p - o, hmA, iSt.x * 2.3 ) + o; } }
  if ( whI.z < 1.0 && iSt.y >= 2048.0 && all( greaterThan( position, sdA ) ) && all( lessThan( position, sdB ) ) ) { vec3 o = at * vec3( 0.0, sdH ); return stTurn( p - o, vec3( 1.0, 0.0, 0.0 ), 1.35 ) + o; }
  if ( aSt > 0.75 ) { vec3 o = at * stP; if ( stPair > 0.5 && position.x < 0.0 ) o.x = - o.x; return stTurn( p - o, stA, iSt.x ) + o; }
  if ( aSt > 0.25 && wh <= 0.0 ) return stTurn( p - at * lidP, lidA, iSt.y ) + at * lidP;
  return p;
}
${rockPars}`)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = stMove( objectNormal, 0.0 );')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = rock( stMove( transformed, 1.0 ) );');
}
const depths = new Map<string, THREE.MeshDepthMaterial>();
export function movingDepth(name: string): THREE.MeshDepthMaterial {
  let m = depths.get(name);
  if (!m) {
    m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = (sh) => movingVertex(sh, name);
    m.customProgramCacheKey = () => 'moving_depth_v3';
    depths.set(name, m);
  }
  return m;
}

/**
 * Lamps and reflectors. The models carry no lamp parts of their own, everything is in one texture; the shader knows a lens by
 * its look (unpainted, glossy, pure red or amber) and a head lamp by its place besides. So every lens throws the player's
 * torch back, at every distance level, and a vehicle whose `lights` are on burns them: no extra meshes or draw calls.
 */
export interface Lights {
  /** head and tail lamps on a tired battery */
  head?: boolean;
  /** all winkers blink */
  hazard?: boolean;
  /** lamp in the roof, for an open door (only the light it gives, dressing/warm.ts) */
  cabin?: boolean;
}
export const BLINK = 1.35; // per second
/** Head lamps [x from, x to, y from, y to, z from] (x without sign) and where light leaves the vehicle [half width, height, front z, rear z]. */
export const LAMPS: Record<string, { box: readonly [number, number, number, number, number]; at: readonly [number, number, number, number] }> = {
  car: { box: [0.4, 0.95, 0.63, 0.84, 1.4], at: [0.62, 0.7, 2.1, -2.05] }, auto: { box: [0, 0.1, 0.4, 0.62, 1.2], at: [0, 0.55, 1.45, -1.45] },
  bus: { box: [0.78, 1.2, 0.96, 1.16, 4.6], at: [0.95, 1.05, 5.5, -5.6] },
  bike: { box: [0, 0.12, 0.88, 1.01, 0.5], at: [0, 0.95, 0.8, -1.1] }, motorbike: { box: [0, 0.12, 0.78, 0.96, 0.5], at: [0, 0.87, 0.85, -1.05] },
  racer: { box: [0, 0.082, 0.8, 0.98, 0.592], at: [0, 0.89, 0.8, -1] }, classic: { box: [0, 0.078, 0.835, 0.992, 0.566], at: [0, 0.92, 0.78, -1.15] }, retro: { box: [0, 0.064, 0.884, 1.012, 0.502], at: [0, 0.95, 0.72, -1.05] },
  lorry: { box: [0, 0, 0, 0, 99], at: [0.86, 1.13, 5.6, -5.8] }, // built in city/lorry.ts, its lenses are of the kit's 'battery' material
};
export const lampsOf = (name: string): string | null => name.endsWith('burnt') ? null : name.includes('bus') ? 'bus' : name.startsWith('car') ? 'car' : LAMPS[name] ? name : null;
/** What was left burning on a vehicle somebody ran from: about one in five blinks, one in ten has its head lamps on. From the place, so it never changes. */
export function leftOn(x: number, z: number, open = false): Lights | undefined {
  const h = Math.abs(Math.sin(x * 7.13 + z * 3.71) * 5417.3) % 1;
  return h < 0.2 ? { hazard: true, cabin: open } : h < 0.31 ? { head: true, cabin: open } : open ? { cabin: true } : undefined;
}
/** Dark enough to ride with the lamps on. */
export const lampTime = (tod: number): boolean => tod > 0.3 && tod < 1.45;
/** What the shader gets per instance: 1 head, 2 hazard, and the blinking's phase behind the point. */
export const lampCode = (l: Lights | undefined, phase: number): number => l ? (l.head ? 1 : 0) + (l.hazard ? 2 : 0) + Math.min(0.99, Math.max(0, phase)) : 0;
/** Brightness of a winker now, 0…1: the same curve in the shader below and for the light it throws (warm.ts). */
export const blink = (t: number, phase: number): number => { const f = (t * BLINK + phase) % 1, s = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (f - a) / (b - a))); return k * k * (3 - 2 * k); }; return s(0, 0.14) * (1 - s(0.48, 0.66)); };
const now = { get value() { return frame.time; } };
/** `paint`: GLSL for how much of the pixel is body paint (never a lens). Call after anything else that edits the vertex shader. */
export function lampShader(sh: THREE.WebGLProgramParametersWithUniforms, name: string, paint: string): void {
  const k = lampsOf(name); if (!k) return;
  const b = LAMPS[k].box;
  Object.assign(sh.uniforms, { uNow: now, lampA: { value: new THREE.Vector4(b[0], b[1], b[2], b[3]) }, lampZ: { value: b[4] } });
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute float iLamp; uniform float uNow; varying vec3 vLens; varying vec2 vLit;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
vLens = position;
float lf = fract( uNow * ${BLINK} + fract( iLamp ) );
vLit = vec2( mod( floor( iLamp ), 2.0 ), step( 2.0, iLamp ) * smoothstep( 0.0, 0.14, lf ) * ( 1.0 - smoothstep( 0.48, 0.66, lf ) ) );`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 lampA; uniform float lampZ; varying vec3 vLens; varying vec2 vLit;')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  {
    vec3 lc = diffuseColor.rgb; float lr = max( lc.r, 1e-3 );
    float gloss = smoothstep( 0.27, 0.19, roughnessFactor ) * ( 1.0 - ${paint} ), pure = gloss * smoothstep( 0.05, 0.12, lc.r ) * smoothstep( 0.16, 0.07, lc.b / lr );
    float gr = lc.g / lr, red = pure * smoothstep( 0.13, 0.07, gr ), amber = pure * smoothstep( 0.10, 0.15, gr ) * smoothstep( 0.38, 0.32, gr );
    float ax = abs( vLens.x ), head = step( lampZ, vLens.z ) * step( lampA.x, ax ) * step( ax, lampA.y ) * step( lampA.z, vLens.y ) * step( vLens.y, lampA.w ) * gloss * smoothstep( 0.25, 0.45, min( lc.r, lc.b ) );
    if ( red + amber + head > 0.01 ) {
      float ahead = clamp( dot( normal, geometryViewDir ), 0.0, 1.0 ), marker = step( abs( vLens.z ), lampZ ) * step( 3.0, lampZ ); // a bus's side lamps burn with the head lamps
      vec3 lensC = red * vec3( 1.0, 0.012, 0.004 ) + amber * vec3( 1.0, 0.27, 0.012 ) + head * vec3( 1.0, 0.86, 0.62 );
      float lit = ( red * step( vLens.z, 0.0 ) * ( 0.35 + 0.5 * ahead * ahead ) + amber * marker * 1.2 + head * ( 0.5 + 3.5 * ahead * ahead ) ) * vLit.x + amber * ( 1.0 - marker ) * 3.0 * vLit.y;
      #if NUM_SPOT_LIGHTS > 0
        IncidentLight torch; getSpotLightInfo( spotLights[ 0 ], geometryPosition, torch );
        if ( torch.visible ) lit += ( red + amber + head * 0.35 ) * ( 1.0 - exp( - 0.8 * max( torch.color.r, 0.0 ) ) ) * 1.3 * smoothstep( 0.1, 0.6, ahead );
      #endif
      totalEmissiveRadiance += lensC * lit;
    }
  }`);
}
