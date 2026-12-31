import { ATM_GLSL } from '../shaderPatches';
import { ATMO, SAMPLE_TRANS } from './atmosphere';
import { HEMI_GLSL } from './Clouds';

export const DOME_VERT = /* glsl */ `
out vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  gl_Position = p.xyww;
}`;

/** Sky as seen by the camera: atmosphere, sun, moon, stars, cloud map, then the same height fog as the geometry. */
export const DOME_FRAG = /* glsl */ `
${ATMO}
${SAMPLE_TRANS}
${ATM_GLSL}
${HEMI_GLSL}
uniform sampler2D uView; uniform sampler2D uWeather;
uniform sampler2D uCloudA; uniform sampler2D uCloudB; uniform vec4 uCloudT;
uniform vec3 uSunDir; uniform vec3 uMoonDir;
uniform vec3 uClKey; uniform vec3 uClSky; uniform vec3 uClGnd; // cloud light: key, from above, from below
uniform vec3 uGlow; uniform vec3 uFlash; uniform vec3 uFlashDir;
uniform float uSkyScale; uniform float uSunDisc; uniform float uNight; uniform float uTime; uniform float uStars; uniform float uAdapt; uniform float uOver;
uniform float uCamAlt; uniform float uCloudPx;
in vec3 vDir; out vec4 o;

vec3 skyCompress( vec3 c ) { float L = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); return c / ( 1.0 + max( 0.0, L - 0.5 ) * 0.5 ); }
vec3 skyLut( vec3 d ) {
  float elev = asin( clamp( d.y, 0.0, 1.0 ) );
  float daz = abs( atan( d.z, d.x ) - atan( uSunDir.z, uSunDir.x ) );
  if ( daz > PI ) daz = 2.0 * PI - daz;
  return skyCompress( textureLod( uView, vec2( sqrt( daz / PI ), 0.5 + 0.5 * sqrt( elev / ( PI * 0.5 ) ) ), 0.0 ).rgb * uSkyScale ) * uAdapt;
}
vec3 hash33( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }

vec3 stars( vec3 d, float px ) {
  const float scale = 150.0;
  vec3 c = floor( d * scale ), h = hash33( c );
  if ( h.x > 0.014 ) return vec3( 0.0 );
  vec3 sd = normalize( c + 0.25 + 0.5 * hash33( c + 17.0 ) );
  float mag = pow( h.y, 12.0 ), rad = px * 0.9, dd = length( d - sd );
  float tw = 0.75 + 0.25 * sin( uTime * ( 2.0 + h.z * 5.0 ) + h.z * 40.0 );
  return mix( vec3( 0.72, 0.8, 1.0 ), vec3( 1.0, 0.86, 0.66 ), h.z ) * ( mag * tw * exp( -dd * dd / ( rad * rad ) ) * 3.0 );
}

vec3 moon( vec3 d ) {
  float cd = dot( d, uMoonDir );
  if ( cd < 0.9 ) return vec3( 0.0 );
  const float rad = 0.0085; // a little larger than life so it reads on screen
  vec3 right = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uMoonDir ) ), up = cross( uMoonDir, right );
  vec2 q = vec2( dot( d - uMoonDir, right ), dot( d - uMoonDir, up ) ) / rad;
  float r2 = dot( q, q );
  vec3 col = vec3( 0.55, 0.66, 0.9 ) * ( pow( cd, 2200.0 ) * 0.16 + pow( cd, 120.0 ) * 0.02 );
  if ( r2 < 1.0 ) {
    vec3 n = vec3( q, sqrt( 1.0 - r2 ) );
    float lit = smoothstep( -0.05, 0.15, dot( n, normalize( vec3( -0.55, 0.25, 0.8 ) ) ) );
    float maria = textureLod( uWeather, q * 0.16 + 0.61, 0.0 ).r;
    col += vec3( 1.0, 0.96, 0.88 ) * ( lit * mix( 0.95, 0.5, smoothstep( 0.45, 0.62, maria ) ) * 1.9 * smoothstep( 1.0, 0.9, r2 ) );
  }
  return col;
}

const vec2 WIND = vec2( 0.016, 0.006 );
/** Cloud map lookup moved along the wind by dt seconds; bicubic so magnified texels stay soft. */
vec4 cloudTap( sampler2D t, vec3 d, float dt ) {
  vec2 p = d.xz / max( d.y, 0.03 ) * 1.9 + WIND * dt;
  vec3 q = normalize( vec3( p.x, 1.9, p.y ) );
  q = normalize( mix( d, q, smoothstep( 0.03, 0.1, d.y ) ) );
  vec2 uv = hemiEnc( q ) * uCloudPx - 0.5;
  vec2 i = floor( uv ), f = uv - i;
  vec2 w0 = ( 1.0 - f ) * ( 1.0 - f ) * ( 1.0 - f ) / 6.0, w1 = ( 4.0 - 6.0 * f * f + 3.0 * f * f * f ) / 6.0;
  vec2 w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = ( i - 0.5 + w1 / g0 ) / uCloudPx, h1 = ( i + 1.5 + w3 / g1 ) / uCloudPx;
  return ( textureLod( t, h0, 0.0 ) * g0.x + textureLod( t, vec2( h1.x, h0.y ), 0.0 ) * g1.x ) * g0.y
    + ( textureLod( t, vec2( h0.x, h1.y ), 0.0 ) * g0.x + textureLod( t, h1, 0.0 ) * g1.x ) * g1.y;
}

void main() {
  vec3 d = normalize( vDir );
  float px = max( length( fwidth( d ) ), 1e-4 );
  float e = max( d.y, 0.0 );
  vec3 up = normalize( vec3( d.x, max( d.y, 0.0015 ), d.z ) );
  vec3 sky = skyLut( up );
  float moonUp = clamp( uMoonDir.y * 2.0, 0.0, 1.0 );
  sky += ( vec3( 0.0022, 0.0034, 0.0072 ) * ( 0.6 + 0.4 * moonUp ) + uGlow * ( exp( -e * 9.0 ) * 0.8 + exp( -e * 2.5 ) * 0.2 ) * ( 0.65 + 0.35 * max( 0.0, -d.z ) ) ) * uNight;
  vec4 c = vec4( 0.0 );
  #ifndef NO_CLOUDS
    if ( d.y > 0.0 ) c = mix( cloudTap( uCloudA, up, uCloudT.x ), cloudTap( uCloudB, up, uCloudT.y ), uCloudT.z );
  #endif
  // sharp things behind the clouds
  vec3 back = sky;
  float ang = acos( clamp( dot( d, uSunDir ), -1.0, 1.0 ) );
  const float SUN_R = 0.0062;
  if ( ang < SUN_R * 1.3 ) {
    float x = clamp( ang / SUN_R, 0.0, 1.0 );
    back += transmittance( R_GROUND + GROUND_ALT, d.y ) * ( uSunDisc * ( 1.0 - 0.55 * ( 1.0 - sqrt( max( 0.0, 1.0 - x * x ) ) ) ) * smoothstep( 1.3, 0.95, ang / SUN_R ) );
  }
  if ( uNight > 0.02 ) {
    float skyL = dot( sky, vec3( 0.2126, 0.7152, 0.0722 ) );
    #ifndef NO_CLOUDS
      back += stars( d, px ) * ( uStars * uNight * smoothstep( 0.08, 0.4, d.y ) * smoothstep( 0.06, 0.008, skyL ) );
    #endif
    back += moon( d ) * uNight;
  }
  // clouds: lit in the current colours, dissolving into the air with distance
  float dist = 1.6 / max( d.y, 0.02 );
  float hz = 1.0 - exp( -dist / 17.0 );
  float fl = pow( max( dot( d, uFlashDir ), 0.0 ), 6.0 );
  vec3 cl = uClKey * c.r + ( uClSky + uFlash * ( 0.25 + fl ) ) * c.g + ( uClGnd + uFlash * fl * 1.4 ) * c.b;
  cl = mix( cl, sky * c.a, hz * 0.85 );
  vec3 col = back * ( 1.0 - c.a ) + cl + uFlash * 0.05;
  // the haze layer the geometry sits in, out to the horizon
  vec3 h = vec3( d.x, e, d.z );
  float tau = atmTau( h * 9000.0, uCamAlt ) + uAtm[ 4 ].z * 4500.0 * exp( -e * 16.0 );
  float a = max( 1.0 - exp( -tau ), smoothstep( 0.0, -0.02, d.y ) );
  col = mix( col, atmColor( h, 9000.0 ), a );
  o = vec4( col, 1.0 );
}`;
