import * as THREE from 'three';
import { blankShadow, DYN_MAX, frame } from './frame';
import { CLOUD_FIELD_GLSL } from './sky/weather';
import { GRID_GLSL } from './post/shaders';

/**
 * Lighting shared by every MeshStandardMaterial (injected through materials.ts `injectWorldLighting`):
 *  - ambient light from the sky × baked sky visibility (LightGrid), with the bright side of the sky and ground bounce
 *  - street lamps and ceiling lights from the same grid, diffuse and specular
 *  - up to DYN_MAX pooled dynamic lights (LightPool)
 *  - far sun/moon shadows outside the per-frame shadow map, cloud shadows
 *  - rain-soaked ground with puddles where the sky can see it
 * All parameters live in one array uniform, so the programs never change and one write updates every material.
 */
/** [0] warm lamp colour, wetness · [1] ceiling light colour, time · [2] sky glow colour, cloud cover (< 0 = off) ·
 *  [3] sky glow direction, far shadow on · [4] direction to the light, night · [5] rim light colour, dynamic light count */
export const wl = new Float32Array(6 * 4);

const gridMin = new THREE.Vector4();
const gridInv = new THREE.Vector4();
const none3D = new THREE.Data3DTexture(new Uint8Array([128, 255, 128, 255, 0, 128, 128, 0]), 1, 1, 2);
none3D.needsUpdate = true;

export const worldLightUniforms = {
  uWl: { value: wl },
  uGrid: { value: none3D as THREE.Texture },
  uGridMin: { value: gridMin },
  uGridInv: { value: gridInv },
  uFarSh: { value: blankShadow as THREE.Texture },
  uFarM: { value: new THREE.Matrix4() },
  uCloudTex: { value: null as THREE.Texture | null },
  uDyn: { value: frame.dyn },
};

/** Copies this frame's grid / shadow / light-pool state into the uniforms (Sky calls it once per frame). */
export function syncWorldLight(): void {
  const g = frame.grid, U = worldLightUniforms;
  if (g.tex) {
    U.uGrid.value = g.tex;
    gridMin.set(g.min.x, g.min.y, g.min.z, g.on);
    gridInv.set(g.inv.x, g.inv.y, g.inv.z, 0.5 / ((g.tex.image as { depth: number }).depth / 2));
  }
  const f = frame.farShadow;
  if (f.tex) U.uFarSh.value = f.tex;
  U.uFarM.value.copy(f.matrix);
  wl[15] = f.on;
  wl[23] = frame.dynCount;
}

const PARS = /* glsl */ `
#define WL 1
uniform vec4 uWl[ 6 ];
${GRID_GLSL}
uniform highp sampler2DShadow uFarSh; uniform mat4 uFarM;
uniform sampler2D uCloudTex;
uniform vec4 uDyn[ ${DYN_MAX * 3} ];
${CLOUD_FIELD_GLSL}
vec4 wlV = vec4( 0.0, 1.0, 0.0, 1.0 ); // sky visibility here: B, A
vec3 wlWorldPos() { return ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz; }
/** Fades the grid out at its border (open air beyond). */
float wlInside( vec3 p ) { vec3 q = abs( ( p - uGridMin.xyz ) * uGridInv.xyz - 0.5 ); return uGridMin.w * clamp( ( 0.5 - max( q.x, q.z ) ) * 24.0, 0.0, 1.0 ) * clamp( ( 0.56 - q.y ) * 16.0, 0.0, 1.0 ); }
void wlVisAt( vec3 p, vec3 n ) {
  vec4 g = gridTap( p + n * 1.05, 0.0 );
  wlV = mix( vec4( 0.0, 1.0, 0.0, 1.0 ), vec4( g.rgb * 2.0 - 1.0, g.a ), wlInside( p ) );
}
/** Visible fraction of the sky around direction d. */
float wlSkyTo( vec3 d ) { return clamp( ( 0.5 * wlV.a + 0.75 * dot( wlV.xyz, d ) ) * 1.15 - 0.05, 0.0, 1.0 ); }
float wlHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float wlNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( wlHash( i ), wlHash( i + vec2( 1, 0 ) ), f.x ), mix( wlHash( i + vec2( 0, 1 ) ), wlHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
/** Sun / moon light arriving at p beyond the near shadow map: campus-wide shadow map and moving cloud shadows. */
float wlFarShadow( vec3 p, vec3 n ) {
  if ( uWl[ 3 ].w < 0.5 ) return 1.0;
  vec3 q = ( uFarM * vec4( p + n * 0.22, 1.0 ) ).xyz;
  vec2 e = abs( q.xy - 0.5 );
  if ( max( e.x, e.y ) > 0.497 || q.z > 1.0 ) return 1.0;
  float t = 0.75 / float( textureSize( uFarSh, 0 ).x );
  return 0.25 * ( textureLod( uFarSh, vec3( q.xy + vec2( t, t * 0.4 ), q.z - 0.0005 ), 0.0 ) + textureLod( uFarSh, vec3( q.xy + vec2( - t * 0.4, t ), q.z - 0.0005 ), 0.0 )
    + textureLod( uFarSh, vec3( q.xy + vec2( - t, - t * 0.4 ), q.z - 0.0005 ), 0.0 ) + textureLod( uFarSh, vec3( q.xy + vec2( t * 0.4, - t ), q.z - 0.0005 ), 0.0 ) );
}
float wlClouds( vec3 p ) {
  if ( uWl[ 2 ].w < 0.0 ) return 1.0;
  vec2 q = ( p.xz + uWl[ 4 ].xz * ( ( 1600.0 - p.y ) / max( uWl[ 4 ].y, 0.1 ) ) ) * 0.001 + vec2( 0.016, 0.006 ) * uWl[ 1 ].w;
  float d = cloudField( uCloudTex, q, uWl[ 2 ].w ) - textureLod( uCloudTex, q * 0.42, 0.0 ).b * 0.4;
  return 1.0 - 0.72 * smoothstep( 0.05, 0.6, d );
}
/** A cheap GGX lobe for lights that only exist in the grid or the pool. */
float wlSpec( vec3 n, vec3 v, vec3 l, float rough ) {
  vec3 h = normalize( v + l );
  float a = max( rough * rough, 0.045 ), a2 = a * a, nh = clamp( dot( n, h ), 0.0, 1.0 ), d = nh * nh * ( a2 - 1.0 ) + 1.0, lh = clamp( dot( l, h ), 0.1, 1.0 );
  return a2 / ( 4.0 * d * d * max( 0.1, lh * lh ) * ( rough * 4.0 + 2.0 ) );
}
`;

const WET = /* glsl */ `
vec3 wlP = wlWorldPos();
vec3 wlGN = transformNormalByInverseViewMatrix( nonPerturbedNormal, viewMatrix );
wlVisAt( wlP, wlGN );
if ( uWl[ 0 ].w > 0.001 ) {
  float wet = uWl[ 0 ].w * smoothstep( 0.3, 0.75, 0.5 * wlV.a + 0.75 * wlV.y );
  float flat_ = smoothstep( 0.75, 0.96, wlGN.y );
  float nz = wlNoise( wlP.xz * 0.31 ) * 0.62 + wlNoise( wlP.xz * 1.13 ) * 0.26 + wlNoise( wlP.xz * 4.7 ) * 0.12;
  float pud = smoothstep( 0.66 - 0.16 * wet, 0.74 - 0.14 * wet, nz ) * flat_ * smoothstep( 0.35, 0.8, wet );
  float damp = wet * mix( 0.35, 1.0, flat_ );
  diffuseColor.rgb *= mix( 1.0, 0.52, damp ) * mix( 1.0, 0.7, pud );
  roughnessFactor = mix( roughnessFactor, min( roughnessFactor, 0.34 ), damp );
  roughnessFactor = mix( roughnessFactor, 0.05, pud );
  // rain rings on the puddles
  vec2 rc = floor( wlP.xz * 3.0 ), rf = fract( wlP.xz * 3.0 ) - 0.5;
  float rh = wlHash( rc ), rt = fract( uWl[ 1 ].w * ( 0.9 + rh * 0.7 ) + rh * 7.0 ), rd = length( rf ) - rt * 0.45;
  float ring = sin( clamp( rd * 40.0, - 3.14, 3.14 ) ) * ( 1.0 - rt ) * smoothstep( 0.35, 0.7, wet ) * step( length( rf ), 0.5 );
  vec3 upN = normalize( vec3( rf * ring * 0.55, 1.0 ).xzy );
  normal = normalize( mix( normal, ( viewMatrix * vec4( upN, 0.0 ) ).xyz, max( pud, damp * flat_ * 0.35 ) ) );
}
`;

/** Replaces three's hemisphere light: E = sky·visibility + bright side of the sky + ground bounce. */
const AMBIENT = /* glsl */ `
{
  vec3 n = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  float e = clamp( 0.5 * ( wlV.a + dot( wlV.xyz, n ) ), 0.0, 1.0 );
  float open = wlV.a * ( 2.0 - wlV.a );
  vec3 sky = hemisphereLights[ i ].skyColor, gnd = hemisphereLights[ i ].groundColor;
  irradiance += sky * ( e + 0.018 );
  irradiance += gnd * ( ( 0.5 - 0.5 * n.y ) * open + 0.12 * wlV.a );
  float side = 0.5 + 0.5 * dot( n, uWl[ 3 ].xyz );
  irradiance += uWl[ 2 ].rgb * ( side * side * wlSkyTo( uWl[ 3 ].xyz ) );
}
`;

const LIGHTS = /* glsl */ `
#if defined( RE_IndirectDiffuse )
{
  vec3 n = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  vec3 v = normalize( cameraPosition - wlP );
  vec3 wlS = vec3( 0.0 );
  // street lamps and ceiling lights
  if ( uGridMin.w > 0.5 && uWl[ 0 ].x + uWl[ 1 ].x > 0.001 ) {
    vec4 g = gridTap( wlP + wlGN * 0.8, 1.0 );
    float e = g.r * g.r * 4.0;
    if ( e > 0.0015 ) {
      e *= wlInside( wlP );
      vec2 h = g.gb * 2.0 - 1.0;
      vec3 l = normalize( vec3( h.x, sqrt( max( 1.0 - dot( h, h ), 0.02 ) ), h.y ) );
      vec3 c = mix( uWl[ 0 ].rgb, uWl[ 1 ].rgb, g.a ) * e;
      float nl = dot( n, l );
      irradiance += c * ( max( nl, 0.0 ) * 0.86 + 0.14 * ( 0.6 - 0.4 * n.y ) );
      wlS += c * ( clamp( nl * 4.0, 0.0, 1.0 ) * wlSpec( n, v, l, material.roughness ) );
    }
  }
  // pooled lights
  int cnt = int( uWl[ 5 ].w + 0.5 );
  for ( int i = 0; i < ${DYN_MAX}; i ++ ) {
    if ( i >= cnt ) break;
    vec4 a = uDyn[ i * 3 ];
    vec3 l = a.xyz - wlP;
    float d2 = dot( l, l ), w = clamp( 1.0 - d2 * a.w, 0.0, 1.0 );
    if ( w <= 0.0 ) continue;
    vec4 c = uDyn[ i * 3 + 1 ], d = uDyn[ i * 3 + 2 ];
    l *= inversesqrt( d2 + 1e-4 );
    float k = w * w / ( d2 + 0.35 );
    if ( dot( d.xyz, d.xyz ) > 0.0 ) { float q = clamp( dot( l, d.xyz ) + c.w, 0.0, 1.0 ); k *= q * q * ( 0.35 + 0.9 * q * q ); }
    float nl = dot( n, l );
    irradiance += c.rgb * ( k * ( max( nl, 0.0 ) * 0.92 + 0.08 ) );
    wlS += c.rgb * ( k * clamp( nl * 4.0, 0.0, 1.0 ) * wlSpec( n, v, l, material.roughness ) );
  }
  reflectedLight.directSpecular += wlS * material.specularColor;
  #if defined( USE_FOG )
    // a cool edge on people at night, so silhouettes separate from the dark
    if ( vFogV.w > 0.5 ) { float f = 1.0 - clamp( dot( n, v ), 0.0, 1.0 ); irradiance += uWl[ 5 ].rgb * ( f * f * f * ( 0.4 + 0.6 * wlV.a ) ); }
  #endif
  // reflections of the sky do not reach indoors
  #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    float so = wlSkyTo( reflect( - v, n ) );
    radiance *= mix( so * so, 1.0, 0.03 );
    #ifdef USE_CLEARCOAT
      clearcoatRadiance *= so;
    #endif
  #endif
}
#endif
`;

const NEAR_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
const SHADOWS = /* glsl */ `
{
  vec2 e = abs( vDirectionalShadowCoord[ i ].xy - 0.5 );
  float m = smoothstep( 0.44, 0.495, max( e.x, e.y ) ), s = 1.0;
  if ( m < 1.0 && receiveShadow ) s = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
  if ( m > 0.0 ) s = mix( s, wlFarShadow( wlP, wlGN ), m );
  if ( s > 0.0 ) s *= wlClouds( wlP );
  directLight.color *= s;
}
`;

let warned = false;
/** The whole edit of a MeshStandard/Physical fragment shader. */
export function patchWorldLight(shader: THREE.WebGLProgramParametersWithUniforms): boolean {
  let fs = shader.fragmentShader;
  if (fs.includes('#define WL 1') || !fs.includes('#include <lights_fragment_end>')) return false;
  Object.assign(shader.uniforms, worldLightUniforms);
  if (fs.includes('#include <lights_fragment_begin>')) {
    let b = THREE.ShaderChunk.lights_fragment_begin;
    const hemi = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
    if (!warned && (!b.includes(NEAR_SHADOW) || !b.includes(hemi))) { warned = true; console.warn('[light] three\'s light chunk changed: far shadows / ambient visibility not applied'); }
    b = b.replace(NEAR_SHADOW, SHADOWS).replace(hemi, AMBIENT);
    fs = fs.replace('#include <lights_fragment_begin>', b);
  }
  fs = fs.replace('#include <common>', `#include <common>\n${PARS}`);
  if (fs.includes('float roughnessFactor') || fs.includes('#include <roughnessmap_fragment>')) fs = fs.replace('#include <emissivemap_fragment>', `${WET}\n#include <emissivemap_fragment>`);
  fs = fs.replace('#include <lights_fragment_end>', `${LIGHTS}\n#include <lights_fragment_end>`);
  shader.fragmentShader = fs;
  return true;
}
