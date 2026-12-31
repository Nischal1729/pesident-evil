import * as THREE from 'three';
import { atm, ATM_VEC4 } from './frame';

/**
 * Global edits to three's shader chunks. Import this module before any material is compiled.
 *
 *  fog       exp² fog → analytic height fog (haze + ground mist) with the sun's glow, for every fogged material.
 *            Its parameters live in one Float32Array uniform: three clones uniform objects per material but copies
 *            typed arrays by reference, so writing `atm` updates every material at once.
 *  lights    point and spot lights skip the BRDF when they don't reach the pixel (idle pooled lights cost ~nothing).
 *  beam      spot lights get a torch-like beam profile (hot spot, soft body, faint spill ring).
 *  alpha     opaque skinned meshes write alpha 0: the temporal resolve trusts its history less there.
 *  IBL       the diffuse PMREM lookup is dropped; ambient light comes from the hemisphere × baked sky visibility.
 */

/**
 * uAtm layout: [0] haze density, haze falloff (1/m), haze base height, on
 *              [1] ambient fog colour, max opacity
 *              [2] sun glow colour, glow start distance (m; where the ray-marched light shafts end)
 *              [3] direction to the sun, glow exponent
 *              [4] mist density, mist falloff, uniform (aerial) density, −
 *              [5] colour looking up (zenith side), −
 */
export const ATM_GLSL = /* glsl */ `
uniform vec4 uAtm[ ${ATM_VEC4} ];
float atmLayer( float dens, float k, float y, float dy, float d ) {
  float e = clamp( k * dy, -30.0, 30.0 );
  float f = abs( e ) > 1e-3 ? ( 1.0 - exp( -e ) ) / e : 1.0;
  return dens * exp( -k * max( y, -8.0 ) ) * f * d;
}
/** Optical depth of haze and ground mist along the world-space offset v from the camera at height camY. */
float atmTau( vec3 v, float camY ) {
  float d = length( v ), y = camY - uAtm[ 0 ].z;
  return atmLayer( uAtm[ 0 ].x, uAtm[ 0 ].y, y, v.y, d ) + atmLayer( uAtm[ 4 ].x, uAtm[ 4 ].y, y, v.y, d );
}
vec3 atmColor( vec3 rd, float d ) {
  float c = clamp( dot( rd, uAtm[ 3 ].xyz ), 0.0, 1.0 );
  float glow = ( pow( c, uAtm[ 3 ].w ) + 0.25 * c * c ) * smoothstep( uAtm[ 2 ].w * 0.4, uAtm[ 2 ].w + 1.0, d );
  return mix( uAtm[ 1 ].rgb, uAtm[ 5 ].rgb, clamp( rd.y * 1.6, 0.0, 1.0 ) ) + uAtm[ 2 ].rgb * glow;
}
/** Fog at the world-space offset v from the camera: rgb = fog colour, a = opacity. */
vec4 atmFog( vec3 v, float camY ) {
  float d = length( v );
  float far = smoothstep( 330.0, 1050.0, d ); // the world ends in the haze of the horizon, never at an edge
  vec3 rd = v / max( d, 1e-3 );
  rd.y *= 1.0 - far; // looking down on it from the air, it still meets the sky at the horizon's colour
  return vec4( atmColor( rd, d ), max( ( 1.0 - exp( - atmTau( v, camY ) - uAtm[ 4 ].z * d ) ) * uAtm[ 1 ].w, far * ( 2.0 - far ) ) );
}
`;

let done = false;
export function installShaderPatches(): void {
  if (done) return;
  done = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  // ---- fog
  C.fog_pars_vertex = '#ifdef USE_FOG\n  varying float vFogDepth;\n  varying vec4 vFogV;\n#endif\n';
  C.fog_vertex = '#ifdef USE_FOG\n  vFogDepth = - mvPosition.z;\n  vFogV.xyz = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n  #ifdef USE_SKINNING\n    vFogV.w = 1.0;\n  #else\n    vFogV.w = 0.0;\n  #endif\n#endif\n';
  C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec4 vFogV; // xyz: world offset from the camera, w: 1 on skinned meshes
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
  ${ATM_GLSL}
#endif
`;
  C.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    vec4 fogC = uAtm[ 0 ].w > 0.5 ? atmFog( vFogV.xyz, cameraPosition.y ) : vec4( fogColor, 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth ) );
  #else
    vec4 fogC = vec4( fogColor, smoothstep( fogNear, fogFar, vFogDepth ) );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogC.rgb, fogC.a );
#endif
`;
  const shared = { value: atm as unknown };
  (THREE.UniformsLib.fog as Record<string, THREE.IUniform>).uAtm = shared as THREE.IUniform;
  for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms && 'fogColor' in lib.uniforms) lib.uniforms.uAtm = shared as THREE.IUniform;

  // ---- point / spot lights: skip the BRDF for lights that don't reach the pixel
  const re = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const parts = C.lights_fragment_begin.split(re);
  if (parts.length >= 5) C.lights_fragment_begin = parts[0] + `if ( directLight.visible ) ${re}` + parts[1] + `if ( directLight.visible ) ${re}` + parts.slice(2).join(re);
  else console.warn('[shaders] lights_fragment_begin changed: light early-out not applied');

  // ---- torch beam: bright core, soft body, a dim spill ring at the edge of the reflector
  C.lights_pars_begin = C.lights_pars_begin.replace('return smoothstep( coneCosine, penumbraCosine, angleCosine );', `
	float t = clamp( ( angleCosine - coneCosine ) / ( 1.0 - coneCosine ), 0.0, 1.0 );
	float body = smoothstep( 0.0, 0.55, t );
	float core = t * t * t; core *= core;
	float ring = smoothstep( 0.02, 0.1, t ) * ( 1.0 - smoothstep( 0.1, 0.2, t ) );
	return body * 0.3 + core * 0.9 + ring * 0.05;`);

  // ---- ambient: no diffuse PMREM lookup (one cube-UV fetch less per pixel)
  C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '');

  // ---- temporal resolve hint
  C.opaque_fragment = C.opaque_fragment.replace('diffuseColor.a = 1.0;', '#ifdef USE_FOG\ndiffuseColor.a = 1.0 - vFogV.w;\n#else\ndiffuseColor.a = 1.0;\n#endif');
}
installShaderPatches();
