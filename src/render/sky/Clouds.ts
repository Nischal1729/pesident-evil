import * as THREE from 'three';
import { Pass, target, u } from '../post/pass';

/**
 * Volumetric clouds, ray-marched into a map of the upper hemisphere a few thousand texels per frame.
 *
 * The map keeps lighting terms, not colours: R = scattered key light (sun or moon), G = light from the sky above,
 * B = light from below (ground, city glow), A = opacity. The dome shader multiplies in the current colours, so dusk,
 * lightning and power cuts change the clouds at once although a full refresh takes about four seconds. Two finished maps
 * are cross-faded, each advected along the wind to "now", while a third one is being drawn.
 */
export const WEATHER_FRAG = /* glsl */ `
in vec2 vUv; out vec4 o;
vec2 grad( vec2 i ) { float h = fract( sin( dot( i, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ) * 6.2831853; return vec2( cos( h ), sin( h ) ); }
float pn( vec2 p, vec2 per ) {
  vec2 i = floor( p ), f = fract( p ), s = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  vec2 a = mod( i, per ), b = mod( i + 1.0, per );
  return mix( mix( dot( grad( a ), f ), dot( grad( vec2( b.x, a.y ) ), f - vec2( 1.0, 0.0 ) ), s.x ), mix( dot( grad( vec2( a.x, b.y ) ), f - vec2( 0.0, 1.0 ) ), dot( grad( b ), f - 1.0 ), s.x ), s.y );
}
float fbm( vec2 p, vec2 per, int oct ) {
  float s = 0.0, a = 0.5, n = 0.0;
  for ( int i = 0; i < 7; i++ ) { if ( i >= oct ) break; s += a * pn( p, per ); n += a; p *= 2.0; per *= 2.0; a *= 0.5; }
  return s / n;
}
float worley( vec2 p, vec2 per ) {
  vec2 i = floor( p ), f = fract( p ); float md = 1.0;
  for ( int k = 0; k < 9; k++ ) {
    vec2 q = vec2( float( k % 3 - 1 ), float( k / 3 - 1 ) ), c = mod( i + q, per );
    vec2 h = fract( sin( vec2( dot( c, vec2( 127.1, 311.7 ) ), dot( c, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 );
    vec2 r = q + h - f; md = min( md, dot( r, r ) );
  }
  return sqrt( md );
}
void main() {
  // R: cloud fields (km-scale cells), G: billows, B: fine fbm, A: cirrus streaks
  vec2 w = vUv + 0.02 * vec2( fbm( vUv * 5.0 + 3.0, vec2( 5.0 ), 3 ), fbm( vUv * 5.0 + 9.0, vec2( 5.0 ), 3 ) );
  float R = clamp( fbm( vUv * 4.0, vec2( 4.0 ), 6 ) * 1.15 + 0.5, 0.0, 1.0 );
  float g = worley( w * 7.0, vec2( 7.0 ) ) * 0.62 + worley( w * 15.0, vec2( 15.0 ) ) * 0.26 + worley( w * 31.0, vec2( 31.0 ) ) * 0.12;
  float B = clamp( fbm( vUv * 16.0, vec2( 16.0 ), 5 ) * 1.1 + 0.5, 0.0, 1.0 );
  vec2 cw = vec2( vUv.x * 3.0, vUv.y * 14.0 ) + 0.35 * fbm( vUv * 6.0, vec2( 6.0 ), 3 );
  float A = clamp( fbm( cw, vec2( 3.0, 14.0 ), 6 ) * 1.35 + 0.5, 0.0, 1.0 );
  o = vec4( R, clamp( 1.0 - g * 1.2, 0.0, 1.0 ), B, A );
}`;

/** One slice of the tiling 3D noise. R: Perlin–Worley shape, G: medium billows, B: fine billows, A: low Perlin. */
const NOISE3_FRAG = /* glsl */ `
uniform float uZ; in vec2 vUv; out vec4 o;
uvec3 h3( uvec3 v ) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 rnd( ivec3 c, int per ) { ivec3 m = ivec3( ( c.x % per + per ) % per, ( c.y % per + per ) % per, ( c.z % per + per ) % per ); return vec3( h3( uvec3( m ) + uvec3( per * 57 ) ) ) / 4294967295.0; }
float worley( vec3 p, int per ) {
  ivec3 i = ivec3( floor( p ) ); vec3 f = fract( p ); float md = 1.0;
  for ( int k = 0; k < 27; k++ ) { ivec3 q = ivec3( k % 3 - 1, ( k / 3 ) % 3 - 1, k / 9 - 1 ); vec3 r = vec3( q ) + rnd( i + q, per ) - f; md = min( md, dot( r, r ) ); }
  return 1.0 - clamp( sqrt( md ), 0.0, 1.0 );
}
float gr( ivec3 c, vec3 f, int per ) { return dot( rnd( c, per ) * 2.0 - 1.0, f ); }
float perlin( vec3 p, int per ) {
  ivec3 i = ivec3( floor( p ) ); vec3 f = fract( p ), s = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  float a = mix( gr( i, f, per ), gr( i + ivec3( 1, 0, 0 ), f - vec3( 1, 0, 0 ), per ), s.x );
  float b = mix( gr( i + ivec3( 0, 1, 0 ), f - vec3( 0, 1, 0 ), per ), gr( i + ivec3( 1, 1, 0 ), f - vec3( 1, 1, 0 ), per ), s.x );
  float c = mix( gr( i + ivec3( 0, 0, 1 ), f - vec3( 0, 0, 1 ), per ), gr( i + ivec3( 1, 0, 1 ), f - vec3( 1, 0, 1 ), per ), s.x );
  float d = mix( gr( i + ivec3( 0, 1, 1 ), f - vec3( 0, 1, 1 ), per ), gr( i + ivec3( 1, 1, 1 ), f - vec3( 1, 1, 1 ), per ), s.x );
  return mix( mix( a, b, s.y ), mix( c, d, s.y ), s.z );
}
void main() {
  vec3 p = vec3( vUv, uZ );
  float pf = 0.0, a = 0.55; int per = 4;
  for ( int i = 0; i < 4; i++ ) { pf += a * perlin( p * float( per ), per ); per *= 2; a *= 0.5; }
  pf = clamp( pf * 0.95 + 0.5, 0.0, 1.0 );
  float w1 = worley( p * 4.0, 4 ), w2 = worley( p * 8.0, 8 ), w3 = worley( p * 16.0, 16 ), w4 = worley( p * 30.0, 30 );
  float wf = w1 * 0.625 + w2 * 0.25 + w3 * 0.125;
  float pw = clamp( ( pf - ( wf - 1.0 ) ) / ( 2.0 - wf ), 0.0, 1.0 ); // Perlin remapped by Worley: connected billows
  pw = mix( pw, wf, 0.45 );
  o = vec4( pw, w2 * 0.6 + w3 * 0.4, w3 * 0.45 + w4 * 0.55, pf );
}`;

/** Shared by the map renderer and the ground cloud shadows (materials.ts keeps its own copy of cloudField). */
export const CLOUD_FIELD_GLSL = /* glsl */ `
/** Coverage 0..1 of the cumulus field above the point p (km, already moved by the wind). */
float cloudField( sampler2D tex, vec2 p, float cov ) {
  float a = textureLod( tex, p * 0.031, 0.0 ).r;
  float b = textureLod( tex, p * 0.083 + vec2( 0.37, 0.61 ), 0.0 ).g;
  float s = a * 0.55 + b * 0.45;
  float thr = mix( 0.74, 0.18, cov );
  return clamp( ( s - thr ) / 0.24, 0.0, 1.0 );
}
`;

export const HEMI_GLSL = /* glsl */ `
/** Hemisphere ↔ square (octahedral), with more texels towards the horizon. */
vec2 hemiEnc( vec3 d ) {
  d.y = max( d.y, 0.0 );
  vec2 p = d.xz / ( abs( d.x ) + d.y + abs( d.z ) );
  float r = abs( p.x ) + abs( p.y );
  p *= 0.55 + 0.45 * r;
  return vec2( p.x + p.y, p.x - p.y ) * 0.5 + 0.5;
}
vec3 hemiDec( vec2 uv ) {
  uv = uv * 2.0 - 1.0;
  vec2 p = vec2( uv.x + uv.y, uv.x - uv.y ) * 0.5;
  float s = abs( p.x ) + abs( p.y );
  float r = ( -0.55 + sqrt( 0.3025 + 1.8 * s ) ) / 0.9;
  p *= s > 1e-5 ? r / s : 1.0;
  return normalize( vec3( p.x, max( 1.0 - abs( p.x ) - abs( p.y ), 0.0 ), p.y ) );
}
`;

const MARCH_FRAG = /* glsl */ `
uniform sampler2D uWeather; uniform highp sampler3D uNoise3;
uniform vec4 uTile; uniform vec3 uKeyDir; uniform float uT; uniform vec4 uCov; // coverage, overcast 0..1, seed, cirrus
in vec2 vUv; out vec4 o;
#define PI 3.14159265
const float RG = 6360.9;
const vec2 WIND = vec2( 0.016, 0.006 ); // km/s
${CLOUD_FIELD_GLSL}
${HEMI_GLSL}
float bot() { return mix( 1.25, 0.95, uCov.y ); }
float top() { return mix( 3.1, 2.7, uCov.y ); }
float rs( float v, float a, float b ) { return clamp( ( v - a ) / ( b - a ), 0.0, 1.0 ); }
float field( vec2 q ) { return mix( cloudField( uWeather, q, uCov.x ), 1.0, uCov.y * 0.85 ); }
/** p: km, y = altitude. lod 0 = shape only, 1 = with eroded edges */
float dens( vec3 p, bool fine ) {
  float h = ( p.y - bot() ) / ( top() - bot() );
  if ( h <= 0.0 || h >= 1.0 ) return 0.0;
  vec2 q = p.xz + WIND * uT;
  float c = field( q );
  if ( c <= 0.01 ) return 0.0;
  // how tall this cloud grows: wide fields build towers, small ones stay flat pancakes
  float tallness = mix( 0.16 + 0.62 * c * c, 0.55, uCov.y );
  float ht = h / tallness;
  if ( ht >= 1.0 ) return 0.0;
  // flat base, body, rounded top
  float prof = smoothstep( 0.0, 0.05, h ) * ( 1.0 - ht * ht );
  vec4 n = textureLod( uNoise3, vec3( q.x, p.y * 1.25 + uT * 0.0012, q.y ) * 0.21, 0.0 );
  float shape = n.r * 0.72 + n.g * 0.28;
  float cc = c * prof;
  float d = rs( shape, 1.0 - cc * mix( 0.92, 1.0, uCov.y ), 1.0 );
  d *= smoothstep( 0.0, 0.25, c );
  if ( fine && d > 0.0 ) {
    vec4 m = textureLod( uNoise3, vec3( q.x + p.y * 0.3, p.y * 1.4 - uT * 0.002, q.y ) * 0.93 + 0.31, 0.0 );
    float e = m.g * 0.55 + m.b * 0.45;
    e = mix( 1.0 - e, e, clamp( h * 7.0, 0.0, 1.0 ) ); // ragged wisps under the base, billows above
    d = rs( d, ( 1.0 - e ) * 0.36 * ( 1.0 - d * 0.6 ), 1.0 );
  }
  return clamp( d * 1.6, 0.0, 1.0 );
}
float sph( vec3 ro, vec3 rd, float r ) { float b = dot( ro, rd ), d = b * b - dot( ro, ro ) + r * r; return -b + sqrt( max( d, 0.0 ) ); }
float hg( float c, float g ) { float g2 = g * g; return ( 1.0 - g2 ) / pow( 1.0 + g2 - 2.0 * g * c, 1.5 ); } // × 1/4π, normalised so isotropic = 1
float h12( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
void main() {
  vec3 rd = hemiDec( vUv * uTile.zw + uTile.xy );
  rd.y = max( rd.y, 0.004 ); rd = normalize( rd );
  vec3 ro = vec3( 0.0, RG, 0.0 );
  float t0 = sph( ro, rd, RG + bot() ), t1 = sph( ro, rd, RG + top() );
  float cosL = dot( rd, uKeyDir );
  float p0 = mix( hg( cosL, 0.72 ), hg( cosL, -0.22 ), 0.35 ), p1 = mix( hg( cosL, 0.36 ), hg( cosL, -0.12 ), 0.35 ), p2 = hg( cosL, 0.15 );
  float R = 0.0, G = 0.0, B = 0.0, T = 1.0;
  if ( t0 < 60.0 ) {
    t1 = min( t1, t0 + 9.0 );
    const int N = 44;
    float dt = ( t1 - t0 ) / float( N );
    float jit = h12( gl_FragCoord.xy + uCov.z );
    for ( int i = 0; i < N; i++ ) {
      float t = t0 + dt * ( float( i ) + jit );
      vec3 w = ro + rd * t;
      float alt = length( w ) - RG;
      vec3 p = vec3( w.x, alt, w.z );
      float d = dens( p, true );
      if ( d < 0.003 ) continue;
      float sig = d * 26.0;
      // optical depth towards the light: five widening taps
      float tau = dens( p + uKeyDir * 0.05, true ) * 0.09 + dens( p + uKeyDir * 0.14, false ) * 0.13 + dens( p + uKeyDir * 0.32, false ) * 0.26 + dens( p + uKeyDir * 0.7, false ) * 0.55 + dens( p + uKeyDir * 1.5, false ) * 0.9;
      tau *= 13.0;
      float key = exp( -tau ) * p0 + 0.55 * exp( -tau * 0.42 ) * p1 + 0.3 * exp( -tau * 0.16 ) * p2;
      float h = ( alt - bot() ) / ( top() - bot() );
      float powder = 1.0 - 0.65 * exp( -d * 9.0 );
      float up = dens( p + vec3( 0.0, 0.16, 0.0 ), false ) * 0.18 + dens( p + vec3( 0.0, 0.5, 0.0 ), false ) * 0.5;
      float sky = mix( 0.28, 1.0, exp( -up * 7.0 ) );
      float gnd = exp( -h * 4.5 ) * mix( 0.45, 1.0, exp( -( h * d ) * 6.0 ) );
      float a = 1.0 - exp( -sig * dt );
      float k = T * a;
      R += k * key * powder * 0.62; G += k * sky; B += k * gnd;
      T *= 1.0 - a;
      if ( T < 0.015 ) break;
    }
    T = clamp( ( T - 0.015 ) / 0.985, 0.0, 1.0 );
    float far = 1.0 - smoothstep( 34.0, 58.0, t0 );
    R *= far; G *= far; B *= far; T = mix( 1.0, T, far );
  }
  // cirrus behind: long combed streaks, 8 km up
  if ( rd.y > 0.03 && T > 0.02 ) {
    vec3 pc = ro + rd * sph( ro, rd, RG + 8.5 );
    vec2 q = pc.xz + WIND * uT * 2.0;
    float mask = smoothstep( 0.42, 0.72, textureLod( uWeather, q * 0.0052 + 0.8, 0.0 ).r );
    vec2 r = vec2( q.x * 0.92 + q.y * 0.39, q.y * 0.92 - q.x * 0.39 );
    float s = textureLod( uWeather, r * vec2( 0.018, 0.021 ), 0.0 ).a * 0.7 + textureLod( uWeather, r * vec2( 0.05, 0.062 ) + 0.4, 0.0 ).a * 0.3;
    float ci = smoothstep( 0.5, 0.95, s ) * mask * uCov.w * 0.5 * smoothstep( 0.03, 0.22, rd.y );
    R += T * ci * ( p1 * 0.75 + 0.3 ); G += T * ci * 0.8; T *= 1.0 - ci;
  }
  o = vec4( R, G, B, 1.0 - T );
}`;

const GRID = 16; // tiles per side

export class Clouds {
  readonly weather: THREE.WebGLRenderTarget;
  /** Previous and newest finished maps, their wind times and the cross-fade; read by the dome shader. */
  readonly uniforms = {
    uCloudA: u<THREE.Texture | null>(null), uCloudB: u<THREE.Texture | null>(null),
    uCloudT: u(new THREE.Vector4()), // now − tA, now − tB, blend A→B, −
  };
  private noise3: THREE.WebGL3DRenderTarget;
  private maps: THREE.WebGLRenderTarget[];
  private times = [0, 0, 0];
  private tile = 0;
  private dirty = true;
  private march: Pass;
  private keyDir = new THREE.Vector3(0, 1, 0);

  constructor(private renderer: THREE.WebGLRenderer, private size: number, noiseSize = 96) {
    this.weather = target(512, 512, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, name: 'weather' });
    this.noise3 = new THREE.WebGL3DRenderTarget(noiseSize, noiseSize, noiseSize, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false });
    const n = this.noise3.texture;
    n.minFilter = n.magFilter = THREE.LinearFilter;
    n.wrapS = n.wrapT = n.wrapR = THREE.RepeatWrapping;
    this.maps = [0, 1, 2].map((i) => target(size, size, { name: `clouds${i}` }));
    this.march = new Pass('clouds', MARCH_FRAG, {
      uWeather: u(this.weather.texture), uNoise3: u(this.noise3.texture), uTile: u(new THREE.Vector4(0, 0, 1, 1)), uKeyDir: u(this.keyDir), uT: u(0), uCov: u(new THREE.Vector4(0.45, 0, 0, 1)),
    });
    const wp = new Pass('weather', WEATHER_FRAG, {});
    const np = new Pass('noise3', NOISE3_FRAG, { uZ: u(0) });
    const prev = renderer.getRenderTarget();
    wp.render(renderer, this.weather);
    for (let z = 0; z < noiseSize; z++) {
      np.u.uZ.value = (z + 0.5) / noiseSize;
      renderer.setRenderTarget(this.noise3, z);
      np.draw(renderer);
    }
    renderer.setRenderTarget(prev);
    wp.dispose(); np.dispose();
  }

  /** Redraw everything on the next update (time jumped, weather changed abruptly). */
  invalidate(): void { this.dirty = true; }

  setKey(dir: THREE.Vector3): void { this.keyDir.copy(dir); }

  setCover(coverage: number, overcast: number, cirrus: number): void {
    const c = this.march.u.uCov.value as THREE.Vector4;
    c.x = coverage; c.y = overcast; c.w = cirrus;
  }

  /** Advance by one tile (or redraw the whole sky after a jump). */
  update(time: number): void {
    const r = this.renderer, m = this.march.u, tile = m.uTile.value as THREE.Vector4;
    const prev = r.getRenderTarget(), auto = r.autoClear;
    r.autoClear = false;
    if (this.dirty) {
      this.dirty = false;
      m.uT.value = time;
      (m.uCov.value as THREE.Vector4).z = 0;
      tile.set(0, 0, 1, 1);
      this.march.render(r, this.maps[0]);
      this.times[0] = this.times[1] = time;
      this.uniforms.uCloudA.value = this.uniforms.uCloudB.value = this.maps[0].texture;
      this.tile = 0;
    } else {
      if (this.tile === 0) { m.uT.value = time; this.times[2] = time; (m.uCov.value as THREE.Vector4).z += 7.3; }
      const n = GRID * GRID, k = (this.tile * 73) % n, s = this.size / GRID; // scattered order
      const x = k % GRID, y = Math.floor(k / GRID);
      tile.set(x / GRID, y / GRID, 1 / GRID, 1 / GRID);
      const t = this.maps[2];
      t.viewport.set(x * s, y * s, s, s);
      this.march.render(r, t);
      t.viewport.set(0, 0, this.size, this.size);
      if (++this.tile === n) {
        this.tile = 0;
        // the finished map becomes the newest; the previous newest fades out
        const [a, b, c] = this.maps;
        this.maps[0] = c; this.maps[1] = a; this.maps[2] = b;
        this.times[1] = this.times[0]; this.times[0] = this.times[2];
        this.uniforms.uCloudA.value = this.maps[1].texture;
        this.uniforms.uCloudB.value = this.maps[0].texture;
      }
    }
    r.setRenderTarget(prev);
    r.autoClear = auto;
    const f = this.tile / (GRID * GRID);
    (this.uniforms.uCloudT.value as THREE.Vector4).set(time - this.times[1], time - this.times[0], f, 0);
  }
}
