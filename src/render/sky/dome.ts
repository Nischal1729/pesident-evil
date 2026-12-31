import { ATM_GLSL } from '../shaderPatches';

export const DOME_VERT = /* glsl */ `
out vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  gl_Position = p.xyww;
}`;

/** Sky as seen by the camera: photographed clouds, sun, moon and stars behind them, then the same height fog as the geometry. */
export const DOME_FRAG = /* glsl */ `
#define PI 3.14159265
${ATM_GLSL}
uniform sampler2D uWeather;
uniform sampler2D uSkyA; uniform sampler2D uSkyB; uniform sampler2D uSkyS;
uniform vec4 uSkyAp; uniform vec4 uSkyBp; uniform vec4 uSkyAg; uniform vec4 uSkyBg;
uniform vec3 uStorm; // storm gain
uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uSunCol;
uniform vec3 uGlow; uniform vec3 uFlash; uniform vec3 uFlashDir;
uniform float uNight; uniform float uTime; uniform float uOver; uniform float uCamAlt;
in vec3 vDir; out vec4 o;

const vec3 LUM = vec3( 0.2126, 0.7152, 0.0722 );
vec3 hash33( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }

/** Picture lookup in direction d (above the horizon). */
vec3 photo( sampler2D tex, vec3 d, float az, float mirror, float lod ) {
  float u = 0.5 + mirror * ( atan( d.x, - d.z ) - az ) / ( 2.0 * PI );
  float v = asin( clamp( d.y, 0.0, 1.0 ) ) / ( 0.5 * PI );
  vec2 sz = vec2( textureSize( tex, 0 ) );
  vec2 st = vec2( u, clamp( v, 0.5 / sz.y, 1.0 - 0.5 / sz.y ) ) * sz + 0.5, i = floor( st ), f = st - i; // smooth magnification
  f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  vec3 c = textureLod( tex, ( i + f - 0.5 ) / sz, lod ).rgb;
  return pow( c, vec3( 2.4 ) ) * 5.0;
}
/** The clouds creep along the wind: two copies of the picture drift and are swapped while the other one is on top. */
vec3 drift( sampler2D tex, vec3 d, float az, float mirror, float lod ) {
  vec2 q = d.xz / ( d.y + 0.25 ), w = vec2( 0.055, 0.02 ) * smoothstep( 0.0, 0.25, d.y );
  float a = fract( uTime / 90.0 ), b = fract( a + 0.5 ), m = abs( 1.0 - 2.0 * a );
  m = smoothstep( 0.25, 0.75, m );
  vec2 qa = q + w * ( a - 0.5 ), qb = q + w * ( b - 0.5 );
  vec3 c = vec3( 0.0 );
  if ( m < 1.0 ) c += ( 1.0 - m ) * photo( tex, normalize( vec3( qa.x * ( d.y + 0.25 ), d.y, qa.y * ( d.y + 0.25 ) ) ), az, mirror, lod );
  if ( m > 0.0 ) c += m * photo( tex, normalize( vec3( qb.x * ( d.y + 0.25 ), d.y, qb.y * ( d.y + 0.25 ) ) ), az, mirror, lod );
  return c;
}
vec3 look( vec3 c, float sat, float contrast ) {
  float L = max( dot( c, LUM ), 1e-4 );
  return max( mix( vec3( L ), c, sat ), 0.0 ) * pow( L, contrast - 1.0 );
}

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

void main() {
  vec3 d = normalize( vDir );
  float px = max( length( fwidth( d ) ), 1e-4 );
  float e = max( d.y, 0.0 );
  vec3 up = normalize( vec3( d.x, max( d.y, 0.0015 ), d.z ) );
  float lod = max( 0.0, log2( px * 652.0 ) );
  vec3 col = vec3( 0.0 );
  if ( d.y > -0.03 ) {
    float open = 0.0; // clear sky between the clouds: blue and not bright
    if ( uOver < 0.99 ) {
      if ( uSkyAg.w > 0.004 ) { vec3 c = drift( uSkyA, up, uSkyAp.x, uSkyAp.y, lod ); open += uSkyAg.w * smoothstep( 1.02, 1.3, c.b / max( c.r, 1e-3 ) ); col += uSkyAg.rgb * uSkyAg.w * look( c, uSkyAp.z, uSkyAp.w ); }
      if ( uSkyBg.w > 0.004 ) { vec3 c = drift( uSkyB, up, uSkyBp.x, uSkyBp.y, lod ); open += uSkyBg.w * smoothstep( 1.02, 1.3, c.b / max( c.r, 1e-3 ) ); col += uSkyBg.rgb * uSkyBg.w * look( c, uSkyBp.z, uSkyBp.w ); }
      if ( uNight > 0.5 ) col += ( stars( d, px ) * smoothstep( 0.08, 0.4, d.y ) * open + moon( d ) * ( 0.35 + 0.65 * open ) ) * ( uNight * 2.0 - 1.0 );
      float cd = clamp( dot( d, uSunDir ), 0.0, 1.0 ); // low sun behind thin cloud
      col += uSunCol * ( smoothstep( 0.99995, 0.99998, cd ) * 6.0 + pow( cd, 1500.0 ) * 0.5 + pow( cd, 90.0 ) * 0.06 );
    }
    if ( uOver > 0.004 ) col = mix( col, uStorm * look( drift( uSkyS, up, uSkyAp.x, 1.0, lod ), 0.7, 1.35 ), uOver );
    // glow of the city on low cloud; lightning inside the cloud deck
    col += uGlow * ( ( exp( -e * 9.0 ) * 0.8 + exp( -e * 2.5 ) * 0.2 ) * ( 0.65 + 0.35 * max( 0.0, -d.z ) ) * uNight );
    float fl = pow( max( dot( d, uFlashDir ), 0.0 ), 6.0 );
    col += uFlash * ( 0.12 + fl ) * ( 0.3 + 2.0 * dot( col, LUM ) / max( dot( uStorm, LUM ), 1e-3 ) );
  }
  // the haze layer the geometry sits in, out to the horizon
  vec3 h = vec3( d.x, e, d.z );
  float tau = atmTau( h * 9000.0, uCamAlt ) + uAtm[ 4 ].z * 3000.0 * exp( -e * 16.0 );
  float a = max( 1.0 - exp( -tau ), d.y > 0.0 ? exp( -d.y * 45.0 ) : 1.0 ); // the far ground has the same colour at the horizon
  col = mix( col, atmColor( h, 9000.0 ), a );
  o = vec4( col, 1.0 );
}`;
