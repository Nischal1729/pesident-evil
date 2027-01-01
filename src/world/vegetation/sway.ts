import * as THREE from 'three';
import { worldUniforms } from '../materials';

/**
 * What shakes plants and parked vehicles: explosions (a push outwards that arrives with the blast and swings out) and people who
 * wade through shrubs. All of it happens in the vertex shaders; here is only what they are told. Looks only, every machine for itself.
 */
const N = 3, FEET = 8;
export const swayUniforms = {
  /** place and time of the last explosions, and how hard they push (m) and how far (m) */
  uBlast: { value: Array.from({ length: N }, () => new THREE.Vector4(0, -999, 0, -99)) },
  uBlastV: { value: Array.from({ length: N }, () => new THREE.Vector2(0, 1)) },
  /** how many of them to look at: 0 as long as nothing has exploded lately */
  uBlastN: { value: 0 },
  /** people near the camera: feet and how wide they push (m); the last ones may be unused (0) */
  uFeet: { value: Array.from({ length: FEET }, () => new THREE.Vector4(0, -999, 0, 0)) },
  uFeetN: { value: 0 },
  uSwayT: worldUniforms.uTime,
};
let next = 0;
export function swayBlast(x: number, y: number, z: number, push: number, reach: number): void {
  swayUniforms.uBlast.value[next].set(x, y, z, worldUniforms.uTime.value);
  swayUniforms.uBlastV.value[next].set(push, reach);
  swayUniforms.uBlastN.value = N;
  next = (next + 1) % N;
}

interface Body { pos: THREE.Vector3; radius: number; alive: boolean }
const NEAR = 11;
/** Every frame: who stands close to the camera, and whether a blast still swings out; `most` 0 switches it off (Low). */
export function swayFeet(groups: readonly (readonly Body[])[], camX: number, camZ: number, most: number): void {
  const now = worldUniforms.uTime.value, B = swayUniforms.uBlast.value;
  let n = 0;
  for (const b of B) if (now >= b.w && now - b.w < 3.5) n = N;
  swayUniforms.uBlastN.value = n;
  n = 0;
  const F = swayUniforms.uFeet.value;
  for (const g of groups) for (const a of g) {
    if (n >= Math.min(most, FEET)) break;
    if (!a.alive || Math.abs(a.pos.x - camX) > NEAR || Math.abs(a.pos.z - camZ) > NEAR) continue;
    F[n++].set(a.pos.x, a.pos.y, a.pos.z, 0.3 + a.radius);
  }
  swayUniforms.uFeetN.value = n;
}

/** GLSL: `blastSway(world place)` in metres. `feet`: also `feetSway`. */
export const swayPars = (feet: boolean): string => /* glsl */ `
uniform vec4 uBlast[${N}]; uniform vec2 uBlastV[${N}]; uniform int uBlastN; uniform float uSwayT;
vec3 blastSway( vec3 w ) {
  vec3 d = vec3( 0.0 );
  for ( int i = 0; i < uBlastN; i ++ ) {
    vec3 q = w - uBlast[ i ].xyz; float r = length( q ), a = uSwayT - uBlast[ i ].w - r / 70.0;
    if ( a > 0.0 && a < 3.0 && r < uBlastV[ i ].y ) { float k = 1.0 - r / uBlastV[ i ].y; d += q / ( r + 0.4 ) * ( uBlastV[ i ].x * k * k * exp( - a * 1.9 ) * sin( min( a * 16.0, 1.5708 ) + max( 0.0, a - 0.0982 ) * 8.5 ) ); }
  }
  return d;
}
${feet ? /* glsl */ `uniform vec4 uFeet[${FEET}]; uniform int uFeetN;
vec3 feetSway( vec3 w ) {
  vec3 d = vec3( 0.0 );
  for ( int i = 0; i < uFeetN; i ++ ) {
    vec2 q = w.xz - uFeet[ i ].xz; float h = w.y - uFeet[ i ].y, r = length( q );
    if ( r < uFeet[ i ].w && h > 0.0 && h < 1.8 ) { float k = ( 1.0 - r / uFeet[ i ].w ) * smoothstep( 0.0, 0.45, h ); d += vec3( q.x / ( r + 0.05 ), - 0.45, q.y / ( r + 0.05 ) ) * ( k * 0.42 ); }
  }
  return d;
}` : ''}`;

/** GLSL for parked vehicles (instanced, in metres): the body rocks on its springs, the wheels stand. `vec3 rock(vec3 p)`. */
export const rockPars = /* glsl */ `
${swayPars(false)}
vec3 rock( vec3 p ) {
  #ifdef USE_INSTANCING
    vec2 t = ( blastSway( instanceMatrix[ 3 ].xyz + vec3( 0.0, 0.6, 0.0 ) ) * mat3( instanceMatrix ) ).xz * 0.075; // radians
    p.xz += t * max( 0.0, p.y - 0.4 );
    p.y -= dot( p.xz, t ) * smoothstep( 0.3, 0.62, p.y );
  #endif
  return p;
}
`;
