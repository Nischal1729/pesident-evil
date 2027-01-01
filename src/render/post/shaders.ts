import { DYN_MAX } from '../frame';
import { BE_FRAME } from '../../world/layout';

/**
 * Post-processing shaders (GLSL ES 3.0 through three's ShaderMaterial). Rules that keep Direct3D's compiler fast and
 * quiet: constant loop bounds, explicit LODs inside loops and branches (no gradients there), no big unrolls.
 */
export const FS_VERT = /* glsl */ `
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/** Baked light volume lookups: layer 0 = sky visibility (L1), layer 1 = lamps (see LightGrid.ts). */
const f2 = (v: readonly number[]) => `vec2( ${v.map((q) => q.toFixed(5)).join(', ')} )`;
/**
 * The light grid ends at y 24.5, the 13th floor of the BE block lies at 46. Between y 12.5 and 24.5 the block is solid, so the
 * grid's layers there carry the 13th floor instead: GRID_HI m higher, for points inside the block's outline.
 * The topmost four of them (54 m and up there, above every roof) carry the 12th floor where its rooms are, GRID_MID m higher.
 * gridHi: [s, d] in the BE frame (layout.ts). gridHiIn, gridMidIn: does the voxel at [s, d] belong to the 13th, the 12th floor?
 */
export const GRID_HI = 33, GRID_HI_LAYER = 22, GRID_MID = 21.5, GRID_MID_LAYER = 30; // (layers counted from LightGrid's GRID_MIN.y, -9.5)
export const GRID_HI_GLSL = /* glsl */ `
vec2 gridHi( vec2 p ) { p -= ${f2(BE_FRAME.origin)}; return vec2( dot( p, ${f2(BE_FRAME.s)} ), dot( p, ${f2(BE_FRAME.d)} ) ); }
bool gridHiIn( vec2 q ) { float a = abs( q.x ); return a < 31.0 && q.y > ( a < 4.2 ? 2.2 : a < 10.1 ? - 2.3 : 0.6 ) && q.y < ( q.x > - 9.7 ? 45.9 : 34.3 ); }
bool gridMidIn( vec2 q ) { return q.y > 0.3 && ( q.x > 25.0 && q.x < 31.5 && q.y < 14.2 || abs( q.x ) < 27.0 && q.y > 9.6 && q.y < 25.1 || q.x > - 7.2 && q.x < 9.8 && q.y < 10.8 ); } // (a metre into the solid round them)
`;
export const GRID_GLSL = GRID_HI_GLSL + /* glsl */ `
uniform highp sampler3D uGrid;
uniform vec4 uGridMin; // xyz world min, w on
uniform vec4 uGridInv; // xyz 1 / size, w half a texel in y (normalised)
vec4 gridAt( vec3 p, float layer ) { vec3 q = ( p - uGridMin.xyz ) * uGridInv.xyz; return textureLod( uGrid, vec3( q.x, q.z, ( clamp( q.y, uGridInv.w, 1.0 - uGridInv.w ) + layer ) * 0.5 ), 0.0 ); }
/** In the BE block's 12th floor or the voids below it (the 13th floor begins at 45.9)? */
bool gridMid( vec3 p ) { return p.y > 34.0 && p.y < 45.9 && gridMidIn( gridHi( p.xz ) ); }
vec4 gridTap( vec3 p, float layer ) {
  float hi = 1.0;
  vec4 stair = vec4( 0.0 ); float st = 0.0; // the open stairwell goes through both floors
  if ( p.y > 34.0 && p.y < 47.0 ) {
    vec2 f = gridHi( p.xz ); bool well = f.x > 25.0 && f.x < 31.5 && f.y > 0.3 && f.y < 7.2;
    if ( well || p.y < 45.9 && gridMidIn( f ) ) { // this side of the walls, room by room: lobby and lift, hall before the stair, round the voids
      if ( f.y < ( abs( f.x ) < 6.2 ? 10.8 : 10.55 ) && f.x < 9.8 && f.x > - 7.2 ) f = vec2( clamp( f.x, - 5.4, f.y > 4.9 && f.y < 7.5 ? 8.6 : 5.4 ), max( f.y, 2.4 ) );
      else if ( f.x > 24.0 && f.y < 13.15 ) f = vec2( clamp( f.x, f.y > 10.8 ? 24.0 : 26.6, 29.6 ), clamp( f.y, 1.9, 12.4 ) );
      else f = vec2( clamp( f.x, - 25.2, 25.2 ), clamp( f.y, 11.3, 23.3 ) );
      stair = gridAt( vec3( ${f2(BE_FRAME.origin)} + ${f2(BE_FRAME.s)} * f.x + ${f2(BE_FRAME.d)} * f.y, clamp( p.y, 42.5, 45.5 ) - ${GRID_MID.toFixed(1)} ).xzy, layer );
      st = well ? clamp( ( 47.0 - p.y ) / 1.5, 0.0, 1.0 ) : 1.0;
      if ( st >= 1.0 ) return stair;
    }
  }
  if ( p.y > 44.5 ) {
    vec2 f = gridHi( p.xz ); float a = abs( f.x ), e = min( f.y - ( a < 10.1 ? - 2.3 : 0.2 ), ( f.x > - 9.9 ? 46.02 : 34.5 ) - f.y );
    hi = a < 10.1 ? step( 0.0, e ) : clamp( min( e, 31.0 - a ) * 1.6, 0.0, 1.0 );
    if ( hi <= 0.0 ) return layer < 0.5 ? vec4( 0.5, 1.0, 0.5, 1.0 ) : vec4( 0.0, 0.5, 0.5, 0.0 );
    // under the thin roofs (corridors; passages, wash room, kitchen; the gallery and boxes of the hall; the hall) never read the layer above the ceiling
    if ( p.y < 48.98 && ( a > 25.0 && a < 30.6 || a < 9.3 && ( f.y > 34.7 || a > 6.1 && f.y > 24.1 || p.y < 48.4 && ( f.y < 4.6 || a > 6.1 && f.y < 10.6 ) ) ) ) p.y = min( p.y, 48.0 ); else if ( p.y < 52.5 && a < 9.3 && f.y > 5.0 ) p.y = min( p.y, 51.0 );
    // and stay on this side of the walls: two voxels apart, light would come through a 0.25 m wall (s of the walls: 9.22, 25.2, 30.35; the corridors open at d 13 or 16.3 … 24.4, the south one beside its stairs too)
    bool gap = f.y > ( f.x > 0.0 ? 12.5 : 15.8 ) && f.y < 24.9 || f.x > 0.0 && abs( f.y - 8.25 ) < 1.2;
    f.y = clamp( f.y, a < 5.2 ? 3.2 : a < 10.1 ? - 1.3 : 1.6, f.x > - 9.7 ? 44.8 : 33.3 );
    f.x = sign( f.x ) * ( f.y < 4.9 && a < 10.1 ? min( a, 9.2 ) : a < 9.3 ? min( a, 8.4 ) : a < 25.3 ? clamp( a, 10.3, gap ? 25.2 : 24.3 ) : clamp( a, gap ? 25.3 : 26.3, 29.5 ) );
    p = vec3( ${f2(BE_FRAME.origin)} + ${f2(BE_FRAME.s)} * f.x + ${f2(BE_FRAME.d)} * f.y, clamp( p.y - ${GRID_HI.toFixed(1)}, 14.0, 20.0 ) ).xzy; // (not into the layers of the 12th floor)
  }
  vec4 g = gridAt( p, layer );
  if ( st > 0.0 ) return mix( g, stair, st );
  return hi < 1.0 ? mix( layer < 0.5 ? vec4( 0.5, 1.0, 0.5, 1.0 ) : vec4( 0.0, 0.5, 0.5, 0.0 ), g, hi ) : g;
}
`;

const NOISE = /* glsl */ `
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
`;

/** Half-resolution linear depth: one texel of each 2×2 block, so every value has an exact position (see vpos). */
export const HALFZ_FRAG = /* glsl */ `
uniform highp sampler2D tDepth;
uniform vec2 uNF; // near, far
uniform ivec2 uMax;
out vec4 o;
void main() {
  float z = texelFetch( tDepth, min( ivec2( gl_FragCoord.xy ) * 2, uMax ), 0 ).r;
  o = vec4( uNF.x * uNF.y / ( uNF.y - z * ( uNF.y - uNF.x ) ), 0.0, 0.0, 1.0 );
}`;

/**
 * Half-resolution lighting effects in one pass. rgb = light scattered by the haze towards the camera (sun shafts through
 * the shadow maps, lamp glow from the baked volume, torch beams, pooled lights), a = ground-truth style ambient occlusion.
 */
export const FX_FRAG = /* glsl */ `
#define PI 3.14159265
uniform highp sampler2D tZ;
uniform vec4 uRes;   // w, h, 1/w, 1/h
uniform vec4 uProj;  // 1/P00, 1/P11, P20, P21
uniform mat4 uCamW;
uniform vec3 uCam;
uniform vec2 uNoise; // per-frame noise offset
uniform vec4 uAo;    // radius m, max radius px, strength, fade distance
uniform float uPxPerM; // half-res pixels per metre at 1 m
uniform highp sampler2DShadow tSunSh; uniform mat4 uSunM; uniform vec4 uSunOn; // x near on, y far on
uniform highp sampler2DShadow tFarSh; uniform mat4 uFarM;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uSunPhase;
uniform vec4 uVol;   // density, falloff, base, max distance
uniform vec4 uMist;  // density, falloff
uniform vec3 uLampWarm; uniform vec3 uLampCool;
uniform highp sampler2DShadow tFlSh; uniform mat4 uFlM; uniform vec4 uFlPos; uniform vec4 uFlDir; uniform vec3 uFlCol;
uniform vec4 uDyn[ ${DYN_MAX * 3} ];
uniform int uDynN;
${GRID_GLSL}
${NOISE}
in vec2 vUv;
out vec4 o;

/** View position of the half-res pixel centred at uv; its depth was read a quarter of a pixel towards the origin. */
vec3 vpos( vec2 uv, float z ) { return vec3( ( ( uv - 0.25 * uRes.zw ) * 2.0 - 1.0 + uProj.zw ) * uProj.xy * z, -z ); }
float zAt( vec2 uv ) { return textureLod( tZ, uv, 0.0 ).r; }

float acosF( float x ) { float a = abs( x ); float r = ( -0.156583 * a + PI * 0.5 ) * sqrt( max( 1.0 - a, 0.0 ) ); return x >= 0.0 ? r : PI - r; }

#if AO_SLICES > 0
float ambientOcclusion( float z, vec2 uv, vec3 P ) {
  // normal from depth: the smaller of the two one-sided differences on each axis
  vec3 r = vpos( uv + vec2( uRes.z, 0.0 ), zAt( uv + vec2( uRes.z, 0.0 ) ) ) - P;
  vec3 l = P - vpos( uv - vec2( uRes.z, 0.0 ), zAt( uv - vec2( uRes.z, 0.0 ) ) );
  vec3 t = vpos( uv + vec2( 0.0, uRes.w ), zAt( uv + vec2( 0.0, uRes.w ) ) ) - P;
  vec3 b = P - vpos( uv - vec2( 0.0, uRes.w ), zAt( uv - vec2( 0.0, uRes.w ) ) );
  vec3 dx = abs( r.z ) < abs( l.z ) ? r : l, dy = abs( t.z ) < abs( b.z ) ? t : b;
  vec3 N = normalize( cross( dx, dy ) );
  vec3 V = normalize( -P );
  float rad = clamp( uAo.x * uPxPerM / z, 3.0, uAo.y );
  float radM = rad * z / uPxPerM;
  float n1 = ign( gl_FragCoord.xy + uNoise * 5.588 ), n2 = fract( n1 * 7.31 + ign( gl_FragCoord.yx + 17.0 + uNoise ) );
  float vis = 0.0;
  for ( int s = 0; s < AO_SLICES; s++ ) {
    float phi = ( float( s ) + n1 ) * PI / float( AO_SLICES );
    vec2 dir = vec2( cos( phi ), sin( phi ) );
    vec3 dv = vec3( dir, 0.0 );
    vec3 ortho = dv - dot( dv, V ) * V;
    vec3 ax = normalize( cross( dv, V ) );
    vec3 pn = N - ax * dot( N, ax );
    float pl = max( length( pn ), 1e-4 );
    float cn = clamp( dot( pn, V ) / pl, 0.0, 1.0 );
    float n = sign( dot( ortho, pn ) ) * acosF( cn );
    float h0 = cos( n + PI * 0.5 ), h1 = cos( n - PI * 0.5 );
    float lo0 = h0, lo1 = h1;
    for ( int k = 0; k < AO_STEPS; k++ ) {
      float f = ( float( k ) + n2 ) / float( AO_STEPS );
      vec2 off = dir * ( f * f * rad + 1.2 ) * uRes.zw;
      vec2 ua = ( floor( ( uv + off ) * uRes.xy ) + 0.5 ) * uRes.zw, ub = ( floor( ( uv - off ) * uRes.xy ) + 0.5 ) * uRes.zw; // exact texels
      vec3 da = vpos( ua, zAt( ua ) ) - P, db = vpos( ub, zAt( ub ) ) - P;
      float la = length( da ), lb = length( db );
      float wa = clamp( 1.6 - 1.6 * la / radM, 0.0, 1.0 ), wb = clamp( 1.6 - 1.6 * lb / radM, 0.0, 1.0 );
      h0 = max( h0, mix( lo0, dot( da, V ) / la, wa ) );
      h1 = max( h1, mix( lo1, dot( db, V ) / lb, wb ) );
    }
    float a0 = -acosF( h1 ), a1 = acosF( h0 );
    float sn = sin( n );
    vis += pl * ( ( cn + 2.0 * a0 * sn - cos( 2.0 * a0 - n ) ) + ( cn + 2.0 * a1 * sn - cos( 2.0 * a1 - n ) ) ) * 0.25;
  }
  vis = clamp( vis / float( AO_SLICES ), 0.0, 1.0 );
  vis = pow( vis, uAo.z );
  return mix( vis, 1.0, smoothstep( uAo.w * 0.5, uAo.w, z ) );
}
#endif

float hg( float c, float g ) { float g2 = g * g; return ( 1.0 - g2 ) / ( 4.0 * PI * pow( 1.0 + g2 - 2.0 * g * c, 1.5 ) ); }
float densAt( float y ) { float h = max( y - uVol.z, -8.0 ); return uVol.x * exp( -uVol.y * h ) + uMist.x * exp( -uMist.y * h ); }

#if VOL_STEPS > 0
float sunVis( vec3 p ) {
  vec3 q = ( uSunM * vec4( p, 1.0 ) ).xyz;
  vec2 e = abs( q.xy - 0.5 );
  if ( uSunOn.x > 0.5 && max( e.x, e.y ) < 0.495 && q.z < 1.0 ) return textureLod( tSunSh, vec3( q.xy, q.z - 0.0006 ), 0.0 );
  if ( uSunOn.y < 0.5 ) return 1.0;
  q = ( uFarM * vec4( p, 1.0 ) ).xyz;
  e = abs( q.xy - 0.5 );
  return max( e.x, e.y ) < 0.5 && q.z < 1.0 ? textureLod( tFarSh, vec3( q.xy, q.z - 0.0008 ), 0.0 ) : 1.0;
}

vec3 scattering( float z, vec2 uv ) {
  vec3 rz = mat3( uCamW ) * vec3( ( uv * 2.0 - 1.0 + uProj.zw ) * uProj.xy, -1.0 ); // world ray per metre of view depth
  float len = length( rz );
  vec3 rd = rz / len;
  float n = ign( gl_FragCoord.xy + uNoise * 5.588 );
  float D = min( z * len, uVol.w );
  vec3 L = vec3( 0.0 );
  // sun / moon shafts and lamp glow: steps get longer with distance
  float ph = mix( 0.0796, hg( dot( rd, uSunDir ), uSunPhase ), 0.85 );
  vec3 sun = uSunCol * ph;
  bool sunOn = dot( uSunCol, vec3( 1.0 ) ) > 1e-4;
  bool lampOn = uGridMin.w > 0.5 && dot( uLampWarm + uLampCool, vec3( 1.0 ) ) > 1e-4;
  float T = 1.0;
  if ( sunOn || lampOn ) {
    float prev = 0.0;
    for ( int i = 0; i < VOL_STEPS; i++ ) {
      float a = float( i + 1 ) / float( VOL_STEPS );
      float t1 = D * a * ( 0.35 + 0.65 * a );
      float dt = t1 - prev;
      vec3 p = uCam + rd * ( prev + dt * n );
      prev = t1;
      float dens = densAt( p.y );
      vec3 S = vec3( 0.0 );
      if ( sunOn ) S += sun * sunVis( p );
      if ( lampOn ) {
        vec4 g = gridTap( p, 1.0 );
        S += mix( uLampWarm, uLampCool, g.a ) * ( g.r * g.r );
      }
      L += S * ( T * dens * dt );
      T *= exp( -dens * dt );
    }
  }
  // the player's torch: equi-angular samples along the ray (dense where the ray passes the lamp), shadowed
  if ( uFlPos.w > 0.0 ) {
    vec3 q = uFlPos.xyz - uCam;
    float b = dot( q, rd );
    float h = max( length( q - rd * b ), 0.06 );
    float A = atan( -b / h ), B = atan( ( min( D, 32.0 ) - b ) / h );
    float acc = 0.0;
    for ( int i = 0; i < FL_STEPS; i++ ) {
      float s = h * tan( mix( A, B, ( float( i ) + n ) / float( FL_STEPS ) ) );
      vec3 p = uCam + rd * ( b + s );
      vec3 v = p - uFlPos.xyz;
      float d2 = dot( v, v );
      float c = dot( v, uFlDir.xyz ) * inversesqrt( max( d2, 1e-6 ) );
      float k = clamp( ( c - uFlDir.w ) / ( 1.0 - uFlDir.w ), 0.0, 1.0 );
      if ( k > 0.0 ) {
        vec4 sc = uFlM * vec4( p, 1.0 );
        float vis = textureLod( tFlSh, vec3( sc.xy / sc.w, sc.z / sc.w - 0.0005 ), 0.0 );
        float k2 = k * k;
        acc += vis * ( k2 * ( 0.12 + 0.3 * k ) + k2 * k2 * k2 * 0.7 ) * ( densAt( p.y ) + 0.004 ) * d2 / ( d2 + 1.2 ); // no ball of light at the lamp
      }
    }
    L += uFlCol * ( acc * ( B - A ) / ( h * float( FL_STEPS ) ) );
  }
  // pooled lights: points have a closed form, cones take two samples
  for ( int i = 0; i < ${DYN_MAX}; i++ ) {
    if ( i >= uDynN ) break;
    vec4 a = uDyn[ i * 3 ], c = uDyn[ i * 3 + 1 ], d = uDyn[ i * 3 + 2 ];
    vec3 q = a.xyz - uCam;
    float b = dot( q, rd );
    vec3 hv = q - rd * b;
    float h2 = dot( hv, hv );
    float w = clamp( 1.0 - h2 * a.w, 0.0, 1.0 );
    if ( w <= 0.0 || d.w <= 0.0 ) continue;
    float R = sqrt( max( 1.0 / a.w - h2, 0.0 ) );
    float s0 = max( -b, -R ), s1 = min( D - b, R );
    if ( s1 <= s0 ) continue;
    float h = max( sqrt( h2 ), 0.12 );
    float A = atan( s0 / h ), B = atan( s1 / h );
    float f = 1.0;
    if ( dot( d.xyz, d.xyz ) > 0.0 ) {
      f = 0.0;
      for ( int j = 0; j < 3; j++ ) {
        vec3 v = uCam + rd * ( b + h * tan( mix( A, B, ( float( j ) + n ) / 3.0 ) ) ) - a.xyz;
        float k = clamp( dot( normalize( v ), -d.xyz ) + c.w, 0.0, 1.0 );
        f += k * k / 3.0;
      }
    }
    // (inside its reach a lamp would tint the whole view: the glow belongs to lamps seen from outside)
    L += c.rgb * ( f * w * w * ( B - A ) / h * ( min( densAt( a.y ), 0.007 ) + 0.002 ) * 0.09 * d.w * mix( 0.3, 1.0, smoothstep( 0.1, 0.9, dot( q, q ) * a.w ) ) );
  }
  return L;
}
#endif

void main() {
  float z = zAt( vUv );
  float ao = 1.0;
  vec3 L = vec3( 0.0 );
  #if AO_SLICES > 0
    if ( z < uAo.w ) ao = ambientOcclusion( z, vUv, vpos( vUv, z ) );
  #endif
  #if VOL_STEPS > 0
    L = scattering( z, vUv );
  #endif
  o = vec4( min( L, vec3( 60.0 ) ), ao );
}`;

/** Depth-aware blur (5 taps along uDir) of the half-resolution effects. */
export const FXBLUR_FRAG = /* glsl */ `
uniform sampler2D tFx; uniform highp sampler2D tZ; uniform vec2 uDir;
in vec2 vUv; out vec4 o;
void main() {
  float z = textureLod( tZ, vUv, 0.0 ).r;
  vec4 s = textureLod( tFx, vUv, 0.0 ) * 0.375; float w = 0.375;
  for ( int i = 0; i < 4; i++ ) {
    float k = i < 2 ? 1.0 : 2.0;
    vec2 uv = vUv + uDir * ( ( i & 1 ) == 0 ? k : -k );
    float zi = textureLod( tZ, uv, 0.0 ).r;
    float g = ( k < 1.5 ? 0.25 : 0.0625 ) * exp( -abs( zi - z ) / ( 0.04 * z + 0.02 ) );
    s += textureLod( tFx, uv, 0.0 ) * g; w += g;
  }
  o = s / w;
}`;

/** Scene × AO + scattered light, upsampling the half-resolution effects with depth weights. */
export const COMBINE_FRAG = /* glsl */ `
uniform sampler2D tScene; uniform highp sampler2D tDepth; uniform sampler2D tFx; uniform highp sampler2D tZ;
uniform vec4 uHalf; // w, h, 1/w, 1/h
uniform vec2 uNF; uniform float uAoSun;
#ifdef SSR
uniform sampler2D tSsr;
#endif
in vec2 vUv; out vec4 o;
void main() {
  ivec2 ip = ivec2( gl_FragCoord.xy );
  vec4 c = texelFetch( tScene, ip, 0 );
  float d = texelFetch( tDepth, ip, 0 ).r;
  float z = uNF.x * uNF.y / ( uNF.y - d * ( uNF.y - uNF.x ) );
  vec2 p = vUv * uHalf.xy - 0.25; vec2 f = fract( p ); ivec2 b = ivec2( floor( p ) ); ivec2 m = ivec2( uHalf.xy ) - 1;
  vec4 s = vec4( 0.0 ); float w = 0.0;
  for ( int i = 0; i < 4; i++ ) {
    ivec2 k = ivec2( i & 1, i >> 1 ); ivec2 q = clamp( b + k, ivec2( 0 ), m );
    float zi = texelFetch( tZ, q, 0 ).r;
    float g = ( k.x == 0 ? 1.0 - f.x : f.x ) * ( k.y == 0 ? 1.0 - f.y : f.y ) + 0.02;
    g /= 0.01 + abs( zi - z ) / z;
    s += texelFetch( tFx, q, 0 ) * g; w += g;
  }
  s /= w;
  vec3 col = max( c.rgb, 0.0 );
  // AO belongs to ambient light: let strong direct light keep most of its brightness
  float lum = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
  float ao = mix( s.a, 1.0, uAoSun * smoothstep( 0.25, 1.6, lum ) );
  col = col * ao + s.rgb;
  #ifdef SSR
    if ( c.a <= 1.0 && c.a > 0.49 ) {
      vec4 r = vec4( 0.0 ); float rw = 0.0;
      for ( int i = 0; i < 4; i++ ) { // nearest in depth again, and only from floor pixels
        ivec2 k = ivec2( i & 1, i >> 1 ), q = clamp( b + k, ivec2( 0 ), m );
        vec4 t = texelFetch( tSsr, q, 0 );
        float g = ( k.x == 0 ? 1.0 - f.x : f.x ) * ( k.y == 0 ? 1.0 - f.y : f.y ) + 0.01;
        g /= ( 0.01 + abs( texelFetch( tZ, q, 0 ).r - z ) / z );
        r += t * g; rw += g;
      }
      if ( rw > 0.0 ) { col = max( col + r.rgb / rw, col * 0.25 ); float m = clamp( r.a / rw - 1.0, 0.0, 1.0 ); if ( m > 0.06 ) c.a = 1.0 + 0.4 * m; }
    }
  #endif
  o = vec4( min( col, vec3( 400.0 ) ), c.a );
}`;

/**
 * Screen-space reflections on level floors, half resolution. The scene's alpha says how smooth the floor is; the mirror
 * plane is horizontal, so the ray is exact. What the ray hits replaces the sky the material has already reflected, so the
 * result is a difference: + what is there, − the sky it hides. a = 1 where the pixel is a floor, up to 2 where the image
 * is that of a character (temporal AA keeps less of it).
 */
export const SSR_FRAG = /* glsl */ `
uniform sampler2D tScene; uniform highp sampler2D tZ;
uniform vec4 uRes; uniform vec4 uProj; uniform mat4 uCamW; uniform mat4 uView; uniform vec4 uP; // P00, P11, P20, P21
uniform vec2 uNoise; uniform vec3 uSky; uniform vec3 uCam;
${GRID_GLSL}
in vec2 vUv; out vec4 o;
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
  o = vec4( 0.0 );
  ivec2 c = ivec2( gl_FragCoord.xy );
  // the grain of the stone changes per pixel: a mirror image follows the average polish of the slab
  float n1 = ign( gl_FragCoord.xy + uNoise * 5.588 ), n2 = ign( gl_FragCoord.yx + uNoise.yx * 3.7 + 11.0 );
  float own = texelFetch( tScene, c * 2, 0 ).a; if ( own < 0.49 || own > 0.997 ) return;
  // (over a wide flat ellipse that turns every frame: with a small fixed one, far floors glitter)
  float s = 0.0, sw = 0.0; ivec2 mx = ivec2( uRes.xy ) * 2 - 1;
  for ( int i = 0; i < 9; i++ ) {
    float t = n1 * 6.2831853 + float( i ) * 2.399963, r = sqrt( ( float( i ) + 0.5 ) / 9.0 );
    float a = texelFetch( tScene, clamp( c * 2 + ivec2( vec2( cos( t ) * 22.0, sin( t ) * 9.0 ) * r ), ivec2( 0 ), mx ), 0 ).a;
    if ( a > 0.49 && a <= 1.0 ) { s += ( 1.0 - a ) * 2.0; sw += 1.0; }
  }
  if ( sw < 1.0 ) return;
  s /= sw;
  if ( s < 0.01 ) return;
  o.a = 0.02 + s;
  float z = texelFetch( tZ, c, 0 ).r;
  if ( z > 70.0 || s < 0.03 ) return;
  vec3 P = vec3( ( ( vUv - 0.25 * uRes.zw ) * 2.0 - 1.0 + uProj.zw ) * uProj.xy * z, -z );
  vec3 wv = normalize( mat3( uCamW ) * P );
  float rough = mix( 0.3, 0.004, sqrt( s ) );
  float ph = n2 * 6.2831853, rr = rough * sqrt( n1 ) * 0.16; // most of the spread comes from the blur: random rays far apart leave glitter
  vec3 N = normalize( vec3( cos( ph ) * rr, 1.0, sin( ph ) * rr ) ); // rough floors spread the reflection, mostly up and down
  vec3 wr = reflect( wv, N );
  if ( wr.y < 0.005 ) wr.y = 0.005;
  float cosT = clamp( - wv.y, 0.0, 1.0 ), F = 0.05 + 0.95 * pow( 1.0 - cosT, 4.2 );
  F *= smoothstep( 0.0, 0.4, s ) * mix( 1.0, 0.6, rough * 3.3 );
  if ( F < 0.012 ) return;
  vec3 R = mat3( uView ) * wr;
  float L = min( 45.0, R.z > 0.0 ? ( z - 0.15 ) / R.z : 45.0 );
  float hit = 0.0, prev = 0.0; vec2 huv = vec2( 0.0 );
  vec3 rowY = vec3( uCamW[ 0 ].y, uCamW[ 1 ].y, uCamW[ 2 ].y ); float y0 = dot( rowY, P );
  for ( int i = 0; i < SSR_STEPS; i++ ) {
    float k = ( float( i ) + 0.3 + 0.7 * n1 ) / float( SSR_STEPS ), t = L * k * k * ( 0.35 + 0.65 * k );
    vec3 q = P + R * t;
    vec2 uv = ( vec2( uP.x * q.x, uP.y * q.y ) / - q.z - uP.zw ) * 0.5 + 0.5;
    if ( min( uv.x, uv.y ) < 0.0 || max( uv.x, uv.y ) > 1.0 ) break;
    float zs = textureLod( tZ, uv, 0.0 ).r, dz = - q.z - zs;
    // height of what is seen there above the mirror: the floor itself never counts as a hit
    float ys = dot( rowY, vec3( ( ( uv - 0.25 * uRes.zw ) * 2.0 - 1.0 + uProj.zw ) * uProj.xy * zs, -zs ) ) - y0;
    if ( dz > 0.0 && dz < 0.3 + ( t - prev ) * 1.5 && ys > 0.03 + 0.004 * zs ) {
      float lo = prev, hi = t;
      for ( int j = 0; j < 4; j++ ) {
        float m = 0.5 * ( lo + hi ); q = P + R * m;
        uv = ( vec2( uP.x * q.x, uP.y * q.y ) / - q.z - uP.zw ) * 0.5 + 0.5;
        if ( - q.z > textureLod( tZ, uv, 0.0 ).r ) hi = m; else lo = m;
      }
      huv = uv; hit = 1.0; break;
    }
    prev = t;
  }
  if ( hit < 0.5 ) return;
  vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.08 ), huv ) * smoothstep( vec2( 0.0 ), vec2( 0.08 ), 1.0 - huv );
  float conf = e.x * e.y;
  vec3 p = ( uCamW * vec4( P, 1.0 ) ).xyz;
  vec4 g = gridTap( p + vec3( 0.0, 1.05, 0.0 ), 0.0 );
  float so = uGridMin.w > 0.5 ? clamp( ( 0.5 * g.a + 0.75 * dot( g.rgb * 2.0 - 1.0, wr ) ) * 1.15 - 0.05, 0.0, 1.0 ) : 1.0;
  vec4 ht = textureLod( tScene, huv, 0.0 ); vec3 col = ht.rgb;
  if ( ht.a > 1.0 || ht.a < 0.49 ) o.a += 2.0; // the image of somebody: it moves on its own
  float cm = max( col.r, max( col.g, col.b ) ), lim = 0.6 + 8.0 * dot( uSky, vec3( 0.33 ) ); // small lamps would sparkle
  col *= min( 1.0, ( lim + 0.15 * max( cm - lim, 0.0 ) ) / max( cm, 1e-3 ) );
  o.rgb = ( col - uSky * ( so * so ) ) * ( F * conf );
}`;

/** Spreads the reflections by the roughness of the floor (12 taps, taller than wide as on real floors). Out: a = floor. */
export const SSRBLUR_FRAG = /* glsl */ `
uniform sampler2D tFx; uniform highp sampler2D tZ; uniform vec4 uRes; uniform float uNoise;
in vec2 vUv; out vec4 o;
void main() {
  vec4 c = texelFetch( tFx, ivec2( gl_FragCoord.xy ), 0 );
  o = vec4( 0.0 );
  if ( c.a <= 0.0 ) return;
  float z = texelFetch( tZ, ivec2( gl_FragCoord.xy ), 0 ).r;
  float s = clamp( c.a > 1.5 ? c.a - 2.0 : c.a, 0.0, 1.0 ), mv = step( 1.5, c.a ), R = mix( 15.0, 1.6, sqrt( s ) ) * uRes.y / 600.0;
  float ph = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + uNoise * 5.588, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
  #define EVEN( v ) ( ( v ) / ( 1.0 + 2.5 * max( abs( v.r ), max( abs( v.g ), abs( v.b ) ) ) ) ) // one bright ray does not outweigh the rest
  vec3 sum = EVEN( c.rgb ); float w = 1.0;
  for ( int i = 0; i < 16; i++ ) {
    float a = ph + float( i ) * 2.399963, r = R * sqrt( ( float( i ) + 0.7 ) / 16.0 );
    vec2 uv = vUv + vec2( cos( a ) * 0.7, sin( a ) * 1.5 ) * r * uRes.zw;
    vec4 t = textureLod( tFx, uv, 0.0 );
    float k = step( 0.001, t.a ) * smoothstep( 0.2, 0.02, abs( textureLod( tZ, uv, 0.0 ).r - z ) / z );
    sum += EVEN( t.rgb ) * k; w += k; mv += step( 1.5, t.a ) * k;
  }
  sum /= w;
  o = vec4( sum / max( 1.0 - 2.5 * max( abs( sum.r ), max( abs( sum.g ), abs( sum.b ) ) ), 0.05 ), 1.0 + mv / w );
}`;

/**
 * The reflections average themselves over time before they meet the picture: every frame shoots other rays, and what the big
 * resolve cannot hide of that is a grain on polished floors. History follows the floor and stays within what this frame sees around the spot.
 */
export const SSRTIME_FRAG = /* glsl */ `
uniform sampler2D tCur; uniform sampler2D tHist; uniform highp sampler2D tZ; uniform vec4 uRes; uniform vec4 uProj; uniform mat4 uPrev; uniform float uReset;
in vec2 vUv; out vec4 o;
void main() {
  ivec2 c = ivec2( gl_FragCoord.xy ), mx = ivec2( uRes.xy ) - 1;
  vec4 cur = texelFetch( tCur, c, 0 );
  o = cur;
  if ( cur.a <= 0.0 || uReset > 0.5 ) return;
  float z = texelFetch( tZ, c, 0 ).r;
  vec4 h = uPrev * vec4( ( ( vUv - 0.25 * uRes.zw ) * 2.0 - 1.0 + uProj.zw ) * uProj.xy * z, -z, 1.0 );
  vec2 uv = h.xy / h.w * 0.5 + 0.5 + 0.25 * uRes.zw;
  if ( h.w <= 0.0 || min( uv.x, uv.y ) < 0.0 || max( uv.x, uv.y ) > 1.0 ) return;
  vec4 old = textureLod( tHist, uv, 0.0 );
  if ( old.a < 0.9 ) return; // (no floor there, or its edge)
  vec3 m1 = vec3( 0.0 ), m2 = vec3( 0.0 ); float w = 0.0;
  for ( int i = 0; i < 9; i++ ) { vec4 t = texelFetch( tCur, clamp( c + ivec2( i % 3 - 1, i / 3 - 1 ) * 2, ivec2( 0 ), mx ), 0 ); float k = step( 0.5, t.a ); m1 += t.rgb * k; m2 += t.rgb * t.rgb * k; w += k; }
  m1 /= w; vec3 sd = sqrt( max( m2 / w - m1 * m1, 0.0 ) ) * 1.6 + 0.004;
  vec3 v = old.rgb - m1, q = abs( v / sd ); float ma = max( q.x, max( q.y, q.z ) );
  o.rgb = mix( m1 + v / max( ma, 1.0 ), cur.rgb, mix( 0.1, 0.5, clamp( cur.a - 1.0, 0.0, 1.0 ) ) );
  if ( !( dot( o.rgb, o.rgb ) < 1e6 ) ) o.rgb = cur.rgb;
}`;

/**
 * Temporal anti-aliasing and upscaling: jittered render-resolution frame → output resolution. Camera reprojection from
 * depth (closest of a cross, so silhouettes move with their object), variance clipping in YCoCg, Catmull-Rom history,
 * per-pixel sample count in alpha so new pixels converge fast. Skinned / additive pixels (alpha ≠ 1) keep little history and
 * leave a mark there (count < 0): whoever moves on uncovers a floor that starts afresh, otherwise copies of them stay behind.
 * The local player stands still on the screen while the world slides by, so their pixels move with them (uBody, uShift).
 */
export const TAA_FRAG = /* glsl */ `
uniform sampler2D tCur; uniform highp sampler2D tDepth; uniform sampler2D tHist;
uniform vec4 uRes; uniform vec4 uOut; uniform vec2 uJit; // jitter in render pixels
uniform mat4 uReproj; // unjittered clip now → clip last frame
uniform float uReset; uniform float uMinA; uniform vec2 uKern;
uniform mat4 uInv; uniform vec4 uBody; uniform vec4 uShift; // clip → world; the player's feet (w: 1 moving, 2 standing still); their step in last frame's clip space
in vec2 vUv; out vec4 o;
vec3 enc( vec3 c ) { c = max( c, 0.0 ); if ( !( c.r + c.g + c.b < 1e5 ) ) c = vec3( 0.0 ); c /= 1.0 + max( c.r, max( c.g, c.b ) ); return vec3( dot( c, vec3( 0.25, 0.5, 0.25 ) ), 0.5 * ( c.r - c.b ), dot( c, vec3( -0.25, 0.5, -0.25 ) ) ); }
vec3 dec( vec3 y ) { vec3 c = max( vec3( y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z ), 0.0 ); return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 1e-3 ); }
void main() {
  vec2 p = vUv * uRes.xy + uJit;
  vec2 c = floor( p );
  vec2 f = p - c - 0.5;
  ivec2 ic = ivec2( c ), mx = ivec2( uRes.xy ) - 1;
  vec3 m1 = vec3( 0.0 ), m2 = vec3( 0.0 ), s = vec3( 0.0 ), mn = vec3( 9.0 ), mxc = vec3( -9.0 );
  float w = 0.0, near = 0.0, react = 0.0, self = 0.0;
  float dz = 1.0; vec2 dp = vec2( 0.0 );
  for ( int i = 0; i < 9; i++ ) {
    ivec2 k = ivec2( i % 3 - 1, i / 3 - 1 );
    ivec2 q = clamp( ic + k, ivec2( 0 ), mx );
    vec4 t = texelFetch( tCur, q, 0 );
    vec3 y = enc( t.rgb );
    vec2 d = vec2( k ) - f;
    float g = exp( -dot( d, d ) * uKern.x );
    s += y * g; w += g; near = max( near, g );
    m1 += y; m2 += y * y;
    mn = min( mn, y ); mxc = max( mxc, y );
    float ra = t.a > 1.0 ? t.a - 1.0 : ( t.a < 0.49 ? 1.0 - t.a : 0.0 ); // 0.5 … 1 marks smooth floors
    react = max( react, ra * ( ( k.x == 0 || k.y == 0 ) ? 1.0 : 0.6 ) );
    if ( i == 4 ) self = ra;
    float z = texelFetch( tDepth, q, 0 ).r;
    if ( z < dz ) { dz = z; dp = vec2( k ); }
  }
  s /= w; m1 /= 9.0; m2 /= 9.0;
  react = min( react, 1.0 );
  // motion of the closest surface nearby, applied to this pixel
  vec2 uvD = ( c + 0.5 + dp - uJit ) * uRes.zw;
  vec4 ndc = vec4( uvD * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0 ), h = uReproj * ndc;
  float keep = 1.0, mine = 0.0; // (their own motion is known: more history, no crawling outline)
  if ( react > 0.3 && uBody.w > 0.5 ) { vec4 P = uInv * ndc; vec3 q = P.xyz / P.w - uBody.xyz; if ( q.y > 0.03 && q.y < 2.1 && dot( q.xz, q.xz ) < 0.95 ) { h -= uShift * P.w; if ( uBody.w > 1.5 ) keep = 0.25; else mine = 1.0; } }
  vec2 mv = h.xy / h.w * 0.5 + 0.5 - uvD;
  vec2 huv = vUv + mv;
  float inside = step( 0.0, huv.x ) * step( huv.x, 1.0 ) * step( 0.0, huv.y ) * step( huv.y, 1.0 ) * ( 1.0 - uReset );
  // Catmull-Rom history, 5 bilinear taps
  vec2 hp = huv * uOut.xy; vec2 tc = floor( hp - 0.5 ) + 0.5; vec2 hf = hp - tc;
  vec2 w0 = hf * ( -0.5 + hf * ( 1.0 - 0.5 * hf ) ), w1 = 1.0 + hf * hf * ( -2.5 + 1.5 * hf );
  vec2 w2 = hf * ( 0.5 + hf * ( 2.0 - 1.5 * hf ) ), w3 = hf * hf * ( -0.5 + 0.5 * hf );
  vec2 w12 = w1 + w2;
  vec2 t0 = ( tc - 1.0 ) * uOut.zw, t3 = ( tc + 2.0 ) * uOut.zw, t12 = ( tc + w2 / w12 ) * uOut.zw;
  vec4 hc = textureLod( tHist, t12, 0.0 );
  vec3 hs = hc.rgb * ( w12.x * w12.y );
  hs += textureLod( tHist, vec2( t0.x, t12.y ), 0.0 ).rgb * ( w0.x * w12.y ) + textureLod( tHist, vec2( t3.x, t12.y ), 0.0 ).rgb * ( w3.x * w12.y );
  hs += textureLod( tHist, vec2( t12.x, t0.y ), 0.0 ).rgb * ( w12.x * w0.y ) + textureLod( tHist, vec2( t12.x, t3.y ), 0.0 ).rgb * ( w12.x * w3.y );
  float hw = w12.x * w12.y + w0.x * w12.y + w3.x * w12.y + w12.x * w0.y + w12.x * w3.y;
  vec3 hist = hs / hw; // history is stored encoded (YCoCg, tone-compressed)
  // variance clip
  float vel = length( mv * uOut.xy );
  float gam = mix( 1.5, 1.0, clamp( vel * 0.1, 0.0, 1.0 ) ) * mix( 1.0, 0.6, react );
  vec3 sd = sqrt( max( m2 - m1 * m1, 0.0 ) ) * gam + 0.002;
  vec3 lo = max( m1 - sd, mn - 0.01 ), hi = min( m1 + sd, mxc + 0.01 );
  vec3 ctr = 0.5 * ( lo + hi ), ext = 0.5 * ( hi - lo ) + 1e-4;
  vec3 v = hist - ctr; vec3 av = abs( v / ext ); float ma = max( av.x, max( av.y, av.z ) );
  if ( ma > 1.0 ) hist = ctr + v / ma;
  // sample count: grows while the pixel is stable, drops when history had to be clipped hard
  float ha = texelFetch( tHist, clamp( ivec2( hp ), ivec2( 0 ), ivec2( uOut.xy ) - 1 ), 0 ).a, n = abs( ha ) * inside;
  n *= ma > 1.0 ? clamp( 1.6 / ma, 0.25, 1.0 ) : 1.0;
  if ( ha < 0.0 && react < 0.25 ) n = 0.0; // somebody stood here a frame ago
  float conf = mix( uKern.y, 1.0, near ); // how close a real sample landed to this output pixel
  float a = max( conf / ( n + conf ), uMinA * conf );
  a = mix( a, max( a, ha >= 0.0 && self > 0.25 ? 0.6 : 0.35 * keep ), react );
  if ( mine > 0.5 && ha < 0.0 && self < 0.25 ) a = max( a, 0.75 ); // (their edge has just left this pixel)
  a = inside > 0.5 ? a : 1.0;
  vec3 r = mix( hist, s, a );
  if ( !( dot( r, r ) < 100.0 ) ) r = vec3( 0.0 ); // never let a NaN into the history
  o = vec4( r, min( n + conf, 32.0 ) * ( self > 0.25 ? -1.0 : 1.0 ) );
}`;

/** Decodes the temporal history back to linear HDR (first bloom level reads it at half size). */
export const DEC_GLSL = /* glsl */ `
vec3 decT( vec3 y ) { vec3 c = max( vec3( y.x + y.y - y.z, y.x + y.z, y.x - y.y - y.z ), 0.0 ); return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 2.5e-3 ); }
`;

export const BLOOM_DOWN0_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uPx; uniform vec3 uThr; // threshold, knee, floor
${DEC_GLSL}
in vec2 vUv; out vec4 o;
vec3 g( vec2 k ) {
  vec3 c = textureLod( tSrc, vUv + k * uPx, 0.0 ).rgb;
  #ifdef ENCODED
    c = decT( c );
  #endif
  return min( c, vec3( 60.0 ) );
}
vec3 kar( vec3 c ) { return c / ( 1.0 + 0.4 * max( c.r, max( c.g, c.b ) ) ); }
void main() {
  // 13-tap box pyramid, each box weighted down when very bright (no fireflies)
  vec3 a = g( vec2( -2, -2 ) ), b = g( vec2( 0, -2 ) ), c = g( vec2( 2, -2 ) ), d = g( vec2( -1, -1 ) ), e = g( vec2( 1, -1 ) );
  vec3 f = g( vec2( -2, 0 ) ), h = g( vec2( 0, 0 ) ), i = g( vec2( 2, 0 ) ), j = g( vec2( -1, 1 ) ), k = g( vec2( 1, 1 ) );
  vec3 l = g( vec2( -2, 2 ) ), m = g( vec2( 0, 2 ) ), n = g( vec2( 2, 2 ) );
  vec3 s = kar( ( d + e + j + k ) * 0.25 ) * 0.5 + kar( ( a + b + f + h ) * 0.25 ) * 0.125 + kar( ( b + c + h + i ) * 0.25 ) * 0.125
    + kar( ( f + h + l + m ) * 0.25 ) * 0.125 + kar( ( h + i + m + n ) * 0.25 ) * 0.125;
  s /= max( 1.0 - 0.4 * max( s.r, max( s.g, s.b ) ), 0.05 );
  float lum = max( s.r, max( s.g, s.b ) );
  float q = clamp( lum - uThr.x + uThr.y, 0.0, 2.0 * uThr.y ); q = q * q / ( 4.0 * uThr.y + 1e-4 );
  o = vec4( s * max( max( q, lum - uThr.x ) / max( lum, 1e-4 ), uThr.z ), 1.0 );
}`;

export const BLOOM_DOWN_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uPx; in vec2 vUv; out vec4 o;
void main() {
  vec3 s = textureLod( tSrc, vUv, 0.0 ).rgb * 4.0;
  s += textureLod( tSrc, vUv + uPx, 0.0 ).rgb + textureLod( tSrc, vUv - uPx, 0.0 ).rgb;
  s += textureLod( tSrc, vUv + vec2( uPx.x, -uPx.y ), 0.0 ).rgb + textureLod( tSrc, vUv + vec2( -uPx.x, uPx.y ), 0.0 ).rgb;
  o = vec4( s * 0.125, 1.0 );
}`;

/** Tent upsample of the smaller level, added onto the next larger one by blending. */
export const BLOOM_UP_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uPx; uniform float uW; in vec2 vUv; out vec4 o;
void main() {
  vec3 s = textureLod( tSrc, vUv + vec2( -2.0 * uPx.x, 0.0 ), 0.0 ).rgb + textureLod( tSrc, vUv + vec2( 2.0 * uPx.x, 0.0 ), 0.0 ).rgb
    + textureLod( tSrc, vUv + vec2( 0.0, -2.0 * uPx.y ), 0.0 ).rgb + textureLod( tSrc, vUv + vec2( 0.0, 2.0 * uPx.y ), 0.0 ).rgb;
  s += 2.0 * ( textureLod( tSrc, vUv + uPx, 0.0 ).rgb + textureLod( tSrc, vUv - uPx, 0.0 ).rgb
    + textureLod( tSrc, vUv + vec2( uPx.x, -uPx.y ), 0.0 ).rgb + textureLod( tSrc, vUv + vec2( -uPx.x, uPx.y ), 0.0 ).rgb );
  o = vec4( s / 12.0 * uW, 1.0 );
}`;

/** Depth of field, half resolution: spiral gather where a tap counts only if its own blur reaches this pixel. a = blur radius. */
export const DOF_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform highp sampler2D tDepth;
uniform vec2 uNF; uniform vec4 uDof; // focus m, blur scale, max radius, aspect (radii in screen heights)
${DEC_GLSL}
in vec2 vUv; out vec4 o;
float coc( vec2 uv, out float z ) {
  float d = textureLod( tDepth, uv, 0.0 ).r; z = uNF.x * uNF.y / ( uNF.y - d * ( uNF.y - uNF.x ) );
  return min( abs( 1.0 - uDof.x / z ) * uDof.y, uDof.z );
}
vec3 rd( vec2 uv ) {
  vec3 c = textureLod( tSrc, uv, 0.0 ).rgb;
  #ifdef ENCODED
    c = decT( c );
  #endif
  return min( c, vec3( 30.0 ) );
}
void main() {
  float z0, r0 = coc( vUv, z0 );
  vec3 s = rd( vUv ); float w = 1.0, fg = 0.0;
  float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
  for ( int i = 1; i < 44; i++ ) {
    float r = sqrt( float( i ) / 43.0 ) * uDof.z, t = a + float( i ) * 2.399963, z;
    vec2 uv = vUv + vec2( cos( t ) / uDof.w, sin( t ) ) * r;
    float c = coc( uv, z );
    if ( z > z0 ) c = min( c, r0 * 2.0 ); // what is behind does not spill over what is in focus
    float k = smoothstep( r - 0.0012, r + 0.0012, c );
    s += mix( s / w, rd( uv ), k ); w += 1.0; fg += z < z0 - 0.05 ? k : 0.0;
  }
  o = vec4( s / w, max( r0, uDof.z * min( fg / 43.0 * 1.6, 1.0 ) ) ); // how much blurred foreground lies over this pixel, not just whether any does
}`;
export const DOF_MIX_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform sampler2D tBlur; uniform vec2 uPx;
in vec2 vUv; out vec4 o;
void main() {
  vec4 c = textureLod( tSrc, vUv, 0.0 );
  // a 3×3 tent (bilinear taps between the texels) takes out the pattern of the sample rotation
  vec4 b = 0.25 * textureLod( tBlur, vUv, 0.0 );
  for ( int i = 0; i < 4; i++ ) {
    vec2 k = vec2( i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0 ) * uPx;
    b += 0.0625 * textureLod( tBlur, vUv + k * 3.0, 0.0 ) + 0.125 * textureLod( tBlur, vUv + ( i < 2 ? vec2( k.x, 0.0 ) : vec2( 0.0, k.y ) ) * 2.4, 0.0 );
  }
  vec3 e = b.rgb;
  #ifdef ENCODED
    e /= 1.0 + max( e.r, max( e.g, e.b ) ); e = vec3( dot( e, vec3( 0.25, 0.5, 0.25 ) ), 0.5 * ( e.r - e.b ), dot( e, vec3( -0.25, 0.5, -0.25 ) ) );
  #endif
  o = vec4( mix( c.rgb, e, smoothstep( 0.0008, 0.003, b.a ) ), c.a );
}`;

/**
 * Lens + film: contrast-adaptive sharpening, bloom with lens dirt, exposure, AgX tone curve with a per-time-of-day
 * look, split toning, damage feedback, vignette, grain. Output is display-encoded.
 */
export const FINAL_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform sampler2D tBloom; uniform sampler2D tDirt;
uniform vec2 uPx; uniform float uAspect; uniform float uTime;
uniform vec4 uLens;   // bloom, dirt, sharpen, chroma
uniform vec4 uFeel;   // hit, low health, vignette, grain
uniform float uRush;  // speed: how far the edges are smeared along their way out of the picture
uniform float uExposure; uniform sampler2D tEye; // adapted exposure (EYE_FRAG)
uniform vec3 uSlope; uniform vec3 uOffset; uniform vec3 uPower; uniform float uSat; uniform vec3 uShadow; uniform vec3 uHigh;
uniform vec3 uFade;   // screen fade colour × amount (unused = 0)
${DEC_GLSL}
in vec2 vUv; out vec4 o;
vec3 rd( vec2 uv ) {
  vec3 c = textureLod( tSrc, uv, 0.0 ).rgb;
  #ifdef ENCODED
    c = decT( c );
  #endif
  return c;
}
vec3 cv( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
vec3 agxCurve( vec3 x ) {
  vec3 x2 = x * x, x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx( vec3 c ) {
  c = mat3( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 ) * max( c, 0.0 );
  c = clamp( ( log2( max( c, 1e-10 ) ) + 12.47393 ) / 16.5, 0.0, 1.0 );
  c = agxCurve( c );
  c = pow( max( c * uSlope + uOffset, 0.0 ), uPower );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = l + uSat * ( c - l );
  return mat3( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 ) * c;
}
float h12( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
void main() {
  vec2 q = vUv - 0.5;
  float r2 = dot( q * vec2( uAspect, 1.0 ), q * vec2( uAspect, 1.0 ) );
  vec3 c = rd( vUv );
  if ( uLens.w > 0.0 ) { // chromatic aberration on hits and at low health only
    vec2 k = q * r2 * uLens.w;
    c.r = rd( vUv + k ).r; c.b = rd( vUv - k ).b;
  }
  float fast = uRush * smoothstep( 0.1, 0.75, r2 );
  if ( fast > 0.0015 ) {
    float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    c = cv( c );
    for ( int i = 0; i < 6; i ++ ) c += cv( rd( vUv - q * fast * ( float( i ) + 0.4 + j ) * 0.34 ) );
    c /= 7.0; c = c / ( 1.0 - min( max( c.r, max( c.g, c.b ) ), 0.997 ) );
  } else
  // sharpening (CAS-like: weaker where contrast is already high), in tone-compressed space
  if ( uLens.z > 0.0 ) {
    vec3 e = cv( c ), n = cv( rd( vUv + vec2( 0.0, uPx.y ) ) ), s = cv( rd( vUv - vec2( 0.0, uPx.y ) ) ), l = cv( rd( vUv - vec2( uPx.x, 0.0 ) ) ), t = cv( rd( vUv + vec2( uPx.x, 0.0 ) ) );
    float mn = min( e.g, min( min( n.g, s.g ), min( l.g, t.g ) ) ), mx = max( e.g, max( max( n.g, s.g ), max( l.g, t.g ) ) );
    float amt = sqrt( clamp( min( mn, 1.0 - mx ) / max( mx, 1e-3 ), 0.0, 1.0 ) );
    float w = -amt * uLens.z * 0.2;
    vec3 sh = ( ( n + s + l + t ) * w + e ) / ( 1.0 + 4.0 * w );
    sh = clamp( sh, 0.0, 0.997 );
    c = sh / ( 1.0 - max( sh.r, max( sh.g, sh.b ) ) );
  }
  #ifdef BLOOM
    vec3 b = textureLod( tBloom, vUv, 0.0 ).rgb;
    c += b * uLens.x * ( 1.0 + uLens.y * textureLod( tDirt, vUv, 0.0 ).r );
  #endif
  float vig = 1.0 - uFeel.z * smoothstep( 0.18, 1.0, r2 );
  c *= uExposure * vig * texelFetch( tEye, ivec2( 0 ), 0 ).r;
  c = agx( c );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( uShadow, uHigh, smoothstep( 0.12, 0.72, l ) );
  // hurt: a red pulse from the edges; near death: colour drains, the edges close in with the heartbeat
  float edge = smoothstep( 0.12, 0.62, r2 );
  c = mix( c, vec3( l ) * vec3( 1.04, 0.94, 0.92 ), uFeel.y * 0.65 );
  float beat = 0.75 + 0.25 * sin( uTime * 5.2 ) * sin( uTime * 5.2 );
  c = mix( c, c * vec3( 0.55, 0.1, 0.08 ) + vec3( 0.06, 0.0, 0.0 ), clamp( edge * ( uFeel.x * 0.9 + uFeel.y * 0.75 * beat ), 0.0, 0.92 ) );
  // film grain: stronger in the shadows, never in highlights
  float g = h12( gl_FragCoord.xy + fract( uTime * 7.13 ) * 311.0 ) + h12( gl_FragCoord.yx + fract( uTime * 5.71 ) * 173.0 ) - 1.0;
  c += g * uFeel.w * ( 1.0 - 0.75 * clamp( l, 0.0, 1.0 ) );
  c = max( c, 0.0 );
  #ifdef ENCODED
    o = vec4( c, 1.0 );
  #else
    o = vec4( c, dot( c, vec3( 0.299, 0.587, 0.114 ) ) ); // luma for FXAA
  #endif
}`;

/**
 * The eye: one texel holding the exposure it has settled on. 192 taps of the picture (moved every frame) give its mean log
 * brightness, the middle counts more; blending with the texel's old value makes it take its time.
 */
export const EYE_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec4 uEye;  // share of the new value, brightness that needs no correction (log2), lowest and highest correction (log2)
uniform vec2 uJit;
${DEC_GLSL}
out vec4 o;
void main() {
  float s = 0.0, n = 0.0;
  for ( int y = 0; y < 12; y ++ ) for ( int x = 0; x < 16; x ++ ) {
    vec2 uv = ( vec2( x, y ) + uJit ) / vec2( 16.0, 12.0 ), q = uv - 0.5;
    vec3 c = textureLod( tSrc, uv, 0.0 ).rgb;
    #ifdef ENCODED
      c = decT( c );
    #endif
    float w = exp( -3.5 * dot( q, q ) );
    s += w * log2( clamp( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ), 5e-4, 6.0 ) ); n += w;
  }
  s /= n;
  o = vec4( exp2( clamp( 0.65 * ( uEye.y - s ), uEye.z, uEye.w ) ), s, 0.0, uEye.x );
}`;

/** FXAA (4 + 5 taps) on the display-encoded image with luma in alpha: the cheap path without temporal AA. */
export const FXAA_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uPx; in vec2 vUv; out vec4 o;
void main() {
  float nw = textureLod( tSrc, vUv + vec2( -1.0, -1.0 ) * uPx, 0.0 ).a, ne = textureLod( tSrc, vUv + vec2( 1.0, -1.0 ) * uPx, 0.0 ).a;
  float sw = textureLod( tSrc, vUv + vec2( -1.0, 1.0 ) * uPx, 0.0 ).a, se = textureLod( tSrc, vUv + vec2( 1.0, 1.0 ) * uPx, 0.0 ).a;
  vec4 m = textureLod( tSrc, vUv, 0.0 );
  float mn = min( m.a, min( min( nw, ne ), min( sw, se ) ) ), mx = max( m.a, max( max( nw, ne ), max( sw, se ) ) );
  if ( mx - mn < max( 0.04, mx * 0.1 ) ) { o = vec4( m.rgb, 1.0 ); return; }
  vec2 d = vec2( -( ( nw + ne ) - ( sw + se ) ), ( nw + sw ) - ( ne + se ) );
  float rc = max( ( nw + ne + sw + se ) * 0.03125, 0.0078125 );
  d = clamp( d / ( min( abs( d.x ), abs( d.y ) ) + rc ), -8.0, 8.0 ) * uPx;
  vec3 a = 0.5 * ( textureLod( tSrc, vUv - d / 6.0, 0.0 ).rgb + textureLod( tSrc, vUv + d / 6.0, 0.0 ).rgb );
  vec3 b = a * 0.5 + 0.25 * ( textureLod( tSrc, vUv - d * 0.5, 0.0 ).rgb + textureLod( tSrc, vUv + d * 0.5, 0.0 ).rgb );
  float l = dot( b, vec3( 0.299, 0.587, 0.114 ) );
  o = vec4( l < mn || l > mx ? a : b, 1.0 );
}`;

/** Edge-adaptive spatial upscale (after AMD FSR 1 EASU, MIT): 12 taps, a Lanczos-like kernel stretched along edges. */
export const EASU_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec4 uIn; // render w, h, 1/w, 1/h
in vec2 vUv; out vec4 o;
vec3 F( ivec2 p ) { return texelFetch( tSrc, clamp( p, ivec2( 0 ), ivec2( uIn.xy ) - 1 ), 0 ).rgb; }
float Y( vec3 c ) { return c.b * 0.5 + ( c.r * 0.5 + c.g ); }
void tap( inout vec3 aC, inout float aW, vec2 off, vec2 dir, vec2 len, float lob, float clp, vec3 c ) {
  vec2 v = vec2( dot( off, dir ), dot( off, vec2( -dir.y, dir.x ) ) ) * len;
  float d2 = min( dot( v, v ), clp );
  float wB = 0.4 * d2 - 1.0, wA = lob * d2 - 1.0;
  wB *= wB; wA *= wA; wB = 1.5625 * wB - 0.5625;
  float w = wB * wA; aC += c * w; aW += w;
}
void st( inout vec2 dir, inout float len, float w, float lA, float lB, float lC, float lD, float lE ) {
  float dX = lD - lB; dir.x += dX * w;
  float x = clamp( abs( dX ) / max( max( abs( lD - lC ), abs( lC - lB ) ), 1e-5 ), 0.0, 1.0 ); len += x * x * w;
  float dY = lE - lA; dir.y += dY * w;
  float y = clamp( abs( dY ) / max( max( abs( lE - lC ), abs( lC - lA ) ), 1e-5 ), 0.0, 1.0 ); len += y * y * w;
}
void main() {
  vec2 pp = vUv * uIn.xy - 0.5; vec2 fp = floor( pp ); pp -= fp; ivec2 i0 = ivec2( fp );
  vec3 b = F( i0 + ivec2( 0, -1 ) ), c = F( i0 + ivec2( 1, -1 ) ), e = F( i0 + ivec2( -1, 0 ) ), f = F( i0 ), g = F( i0 + ivec2( 1, 0 ) ), h = F( i0 + ivec2( 2, 0 ) );
  vec3 i = F( i0 + ivec2( -1, 1 ) ), j = F( i0 + ivec2( 0, 1 ) ), k = F( i0 + ivec2( 1, 1 ) ), l = F( i0 + ivec2( 2, 1 ) ), n = F( i0 + ivec2( 0, 2 ) ), q = F( i0 + ivec2( 1, 2 ) );
  float bL = Y( b ), cL = Y( c ), eL = Y( e ), fL = Y( f ), gL = Y( g ), hL = Y( h ), iL = Y( i ), jL = Y( j ), kL = Y( k ), lL = Y( l ), nL = Y( n ), oL = Y( q );
  vec2 dir = vec2( 0.0 ); float len = 0.0;
  st( dir, len, ( 1.0 - pp.x ) * ( 1.0 - pp.y ), bL, eL, fL, gL, jL );
  st( dir, len, pp.x * ( 1.0 - pp.y ), cL, fL, gL, hL, kL );
  st( dir, len, ( 1.0 - pp.x ) * pp.y, fL, iL, jL, kL, nL );
  st( dir, len, pp.x * pp.y, gL, jL, kL, lL, oL );
  float r = dot( dir, dir ); bool zro = r < 1.0 / 32768.0;
  dir = zro ? vec2( 1.0, 0.0 ) : dir * inversesqrt( r );
  len *= 0.5; len *= len;
  float stretch = 1.0 / max( abs( dir.x ), abs( dir.y ) );
  vec2 len2 = vec2( 1.0 + ( stretch - 1.0 ) * len, 1.0 - 0.5 * len );
  float lob = 0.5 - 0.29 * len, clp = 1.0 / lob;
  vec3 mn = min( min( f, g ), min( j, k ) ), mx = max( max( f, g ), max( j, k ) );
  vec3 aC = vec3( 0.0 ); float aW = 0.0;
  tap( aC, aW, vec2( 0, -1 ) - pp, dir, len2, lob, clp, b ); tap( aC, aW, vec2( 1, -1 ) - pp, dir, len2, lob, clp, c );
  tap( aC, aW, vec2( -1, 1 ) - pp, dir, len2, lob, clp, i ); tap( aC, aW, vec2( 0, 1 ) - pp, dir, len2, lob, clp, j );
  tap( aC, aW, vec2( 0, 0 ) - pp, dir, len2, lob, clp, f ); tap( aC, aW, vec2( -1, 0 ) - pp, dir, len2, lob, clp, e );
  tap( aC, aW, vec2( 1, 1 ) - pp, dir, len2, lob, clp, k ); tap( aC, aW, vec2( 2, 1 ) - pp, dir, len2, lob, clp, l );
  tap( aC, aW, vec2( 2, 0 ) - pp, dir, len2, lob, clp, h ); tap( aC, aW, vec2( 1, 0 ) - pp, dir, len2, lob, clp, g );
  tap( aC, aW, vec2( 1, 2 ) - pp, dir, len2, lob, clp, q ); tap( aC, aW, vec2( 0, 2 ) - pp, dir, len2, lob, clp, n );
  o = vec4( clamp( aC / aW, mn, mx ), 1.0 );
}`;
