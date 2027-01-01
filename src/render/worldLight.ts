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
 *  [3] sky glow direction, far shadow on · [4] direction to the light, night · [5] rim light colour, dynamic light count ·
 *  [6] noise phase, 1 / near shadow width (1/m), tangent of the light's angular radius, temporal AA on */
export const wl = new Float32Array(8 * 4);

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
uniform vec4 uWl[ 8 ];
${GRID_GLSL}
uniform highp sampler2DShadow uFarSh; uniform mat4 uFarM;
uniform sampler2D uCloudTex;
uniform vec4 uDyn[ ${DYN_MAX * 3} ];
${CLOUD_FIELD_GLSL}
vec4 wlV = vec4( 0.0, 1.0, 0.0, 1.0 ); // sky visibility here: B, A
vec3 wlWorldPos() { return ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz; }
/** Fades the grid out at its border (open air beyond; gridTap does it itself round the BE block's top floors). */
float wlInside( vec3 p ) { if ( p.y > 44.5 || gridMid( p ) ) return uGridMin.w; vec3 r = ( p - uGridMin.xyz ) * uGridInv.xyz - 0.5, q = abs( r ); return uGridMin.w * clamp( ( 0.5 - max( q.x, q.z ) ) * 24.0, 0.0, 1.0 ) * clamp( ( 0.56 - r.y ) * 16.0, 0.0, 1.0 ); } // (below it, in GJB's sports hall, its lowest layer goes on)
void wlVisAt( vec3 p, vec3 n ) {
  vec4 g = gridTap( p + n * ( 1.05 + 0.5 * clamp( - 2.0 * n.y - 0.6, 0.0, 1.0 ) ), 0.0 ); // (undersides look further down: the sky must not come through a thin slab)
  if ( n.y < - 0.6 && p.y < 34.0 ) { // under a high deck hardly any sky gets through close by, in blotches: what is seen from further down counts too
    vec3 q = p + n * 4.1;
    vec4 h = 0.25 * ( gridTap( q + vec3( 1.9, 0.0, 0.8 ), 0.0 ) + gridTap( q + vec3( - 0.8, 0.0, 1.9 ), 0.0 ) + gridTap( q - vec3( 1.9, 0.0, 0.8 ), 0.0 ) + gridTap( q + vec3( 0.8, 0.0, - 1.9 ), 0.0 ) );
    g = mix( g, h, smoothstep( - 0.04, 0.08, h.a - g.a ) );
  }
  wlV = mix( vec4( 0.0, 1.0, 0.0, 1.0 ), vec4( g.rgb * 2.0 - 1.0, g.a ), wlInside( p ) );
}
/** Visible fraction of the sky around direction d. */
float wlSkyTo( vec3 d ) { return clamp( ( 0.5 * wlV.a + 0.75 * dot( wlV.xyz, d ) ) * 1.15 - 0.05, 0.0, 1.0 ); }
float wlHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float wlNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( wlHash( i ), wlHash( i + vec2( 1, 0 ) ), f.x ), mix( wlHash( i + vec2( 0, 1 ) ), wlHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float wlIgn( float o ) { return fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 5.588238 * o, vec2( 0.06711056, 0.00583715 ) ) ) ); }
/** Light space basis of the shadow maps (three's lookAt with y up). */
void wlBasis( out vec3 X, out vec3 Y ) { vec3 L = uWl[ 4 ].xyz; X = normalize( vec3( L.z, 0.0, - L.x ) ); Y = cross( L, X ); }
/**
 * Sun / moon light through the near shadow map. Every tap follows the receiver's plane, so a low sun gives no acne at a
 * small bias. With temporal AA the taps turn every frame and the penumbra widens with the distance to what casts it:
 * tap i only sees casters farther than d and lies at d × (angular radius), so a hit means "penumbra at least this wide".
 */
float wlNearShadow( sampler2DShadow map, vec3 c, vec3 n ) {
  if ( c.z >= 1.0 ) return 1.0;
  vec3 X, Y; wlBasis( X, Y );
  float nl = dot( n, uWl[ 4 ].xyz ), px = uWl[ 6 ].y;
  vec2 slope = vec2( dot( n, X ), dot( n, Y ) ) / max( abs( nl ), 0.16 ) * sign( nl );
  const float DR = 1.0 / 399.0;
  float texel = 1.0 / ( float( textureSize( map, 0 ).x ) * px );
  c.z -= ( 0.012 + texel * ( 0.7 + 1.1 * min( length( slope ), 6.0 ) ) ) * DR;
  float s = 0.0;
  if ( uWl[ 6 ].w > 0.5 ) {
    float phi = wlIgn( uWl[ 6 ].x ) * 6.2831853, rad = texel * 1.1;
    vec4 sc = vec4( cos( phi ), sin( phi ), 0.0, 0.0 );
    for ( int i = 0; i < 4; i ++ ) { // search
      float d = 1.6 * exp2( float( i ) * 1.35 ), q = d * uWl[ 6 ].z, a = float( i ) * 2.4;
      vec2 o = vec2( cos( a ) * sc.x - sin( a ) * sc.y, sin( a ) * sc.x + cos( a ) * sc.y ) * q;
      if ( textureLod( map, vec3( c.xy + o * px, c.z + ( dot( o, slope ) - d ) * DR ), 0.0 ) < 0.5 ) rad = max( rad, q );
    }
    for ( int i = 0; i < 6; i ++ ) {
      float a = float( i ) * 2.399963, q = sqrt( ( float( i ) + 0.5 ) / 6.0 ) * rad;
      vec2 o = vec2( cos( a ) * sc.x - sin( a ) * sc.y, sin( a ) * sc.x + cos( a ) * sc.y ) * q;
      s += textureLod( map, vec3( c.xy + o * px, c.z + dot( o, slope ) * DR ), 0.0 );
    }
    return s / 6.0;
  }
  for ( int i = 0; i < 4; i ++ ) {
    vec2 o = vec2( i < 2 ? - 0.6 : 0.6, ( i & 1 ) == 0 ? - 0.6 : 0.6 ) * texel;
    s += textureLod( map, vec3( c.xy + o * px, c.z + dot( o, slope ) * DR ), 0.0 );
  }
  return s * 0.25;
}
/** Sun / moon light arriving at p beyond the near shadow map: the campus-wide static map. */
float wlFarShadow( vec3 p, vec3 n ) {
  if ( uWl[ 3 ].w < 0.5 ) return 1.0;
  vec3 q = ( uFarM * vec4( p + n * 0.22, 1.0 ) ).xyz;
  vec2 e = abs( q.xy - 0.5 );
  if ( max( e.x, e.y ) > 0.497 || q.z > 1.0 ) return 1.0;
  float t = 1.0 / float( textureSize( uFarSh, 0 ).x ), phi = uWl[ 6 ].w > 0.5 ? wlIgn( uWl[ 6 ].x ) * 6.2831853 : 0.4, s = 0.0;
  for ( int i = 0; i < 4; i ++ ) {
    float a = phi + float( i ) * 2.399963, k = sqrt( ( float( i ) + 0.5 ) * 0.25 ) * 1.3 * t;
    s += textureLod( uFarSh, vec3( q.xy + vec2( cos( a ), sin( a ) ) * k, q.z - 0.00045 ), 0.0 );
  }
  return s * 0.25;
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
float wlFlat = smoothstep( 0.985, 0.998, wlGN.y ); // level floors can mirror the scene (screen-space reflections)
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
  vec2 rn = vec2( 0.0 );
  float rk = smoothstep( 0.35, 0.7, wet ) * flat_ * smoothstep( 14.0, 5.0, vViewPosition.z );
  if ( rk > 0.0 ) for ( int i = 0; i < 2; i ++ ) { // two layers of cells, each with one drop at a new place every cycle
    vec2 q = wlP.xz * ( i == 0 ? 5.3 : 7.9 ) + float( i ) * 0.37, rc = floor( q );
    float rh = wlHash( rc + float( i ) * 31.0 ), ph = uWl[ 1 ].w * ( 1.1 + rh * 0.8 ) + rh * 7.0, rt = fract( ph ), rs = wlHash( rc + floor( ph ) * 1.7 );
    vec2 rf = q - rc - 0.35 - 0.3 * vec2( rs, fract( rs * 17.3 ) );
    float rl = length( rf ), rd = ( rl - rt * 0.34 ) * 34.0;
    rn += rf / max( rl, 1e-3 ) * ( sin( clamp( rd, - 3.14, 3.14 ) ) * ( 1.0 - rt ) * ( 1.0 - rt ) * step( 0.35, rs ) );
  }
  vec3 upN = normalize( vec3( rn * rk * 0.16, 1.0 ).xzy );
  normal = normalize( mix( normal, ( viewMatrix * vec4( upN, 0.0 ) ).xyz, max( pud, damp * flat_ * 0.35 ) ) );
}
wlFlat *= smoothstep( 0.6, 0.06, roughnessFactor );
`;

/** Replaces three's hemisphere light: E = sky·visibility + bright side of the sky + ground bounce. */
const AMBIENT = /* glsl */ `
{
  vec3 n = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
  float e = clamp( 0.5 * ( wlV.a + dot( wlV.xyz, n ) ), 0.0, 1.0 );
  float open = wlV.a * ( 2.0 - wlV.a );
  vec3 sky = hemisphereLights[ i ].skyColor, gnd = hemisphereLights[ i ].groundColor;
  irradiance += sky * e + dot( sky, vec3( 0.3, 0.5, 0.2 ) ) * vec3( 0.86, 1.0, 1.24 ) * uWl[ 7 ].x; // [7].x: what eyes used to the dark still make out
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
      // garage and porch tubes (g.a = 0.25) burn by day too, when the street lamps are off ([4].w: night)
      vec3 c = ( uWl[ 0 ].rgb * ( 1.0 - g.a ) + uWl[ 1 ].rgb * min( g.a * ( 3.4 - 2.4 * uWl[ 4 ].w ), 1.0 ) ) * e;
      float nl = dot( n, l );
      // rooms pass light around between walls, floor and ceiling; street lamps have only the ground
      irradiance += c * ( max( nl, 0.0 ) * 0.84 + mix( 0.14 * ( 0.6 - 0.4 * n.y ), 0.34 - 0.06 * n.y, min( g.a * 4.0, 1.0 ) ) );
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
    wlS += c.rgb * ( d.w * k * clamp( nl * 4.0, 0.0, 1.0 ) * wlSpec( n, v, l, material.roughness ) );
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
  if ( m < 1.0 && receiveShadow ) s = wlNearShadow( directionalShadowMap[ i ], vDirectionalShadowCoord[ i ].xyz, wlGN );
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
  // opaque floors tell the reflection pass how smooth they are: alpha 1 … 0.5
  if (fs.includes('float wlFlat')) fs = fs.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef OPAQUE\n  if ( gl_FragColor.a > 0.99 ) gl_FragColor.a = 1.0 - 0.5 * wlFlat;\n#endif');
  shader.fragmentShader = fs;
  return true;
}
