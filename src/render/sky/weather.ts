import * as THREE from 'three';
import { Pass, target } from '../post/pass';

/** Tiling noise behind the moving cloud shadows on the ground and the marks on the moon. R: cloud fields, G: billows, B: fine fbm. */
const WEATHER_FRAG = /* glsl */ `
in vec2 vUv; out vec4 o;
vec2 grad( vec2 i ) { float h = fract( sin( dot( i, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ) * 6.2831853; return vec2( cos( h ), sin( h ) ); }
float pn( vec2 p, vec2 per ) {
  vec2 i = floor( p ), f = fract( p ), s = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  vec2 a = mod( i, per ), b = mod( i + 1.0, per );
  return mix( mix( dot( grad( a ), f ), dot( grad( vec2( b.x, a.y ) ), f - vec2( 1.0, 0.0 ) ), s.x ), mix( dot( grad( vec2( a.x, b.y ) ), f - vec2( 0.0, 1.0 ) ), dot( grad( b ), f - 1.0 ), s.x ), s.y );
}
float fbm( vec2 p, vec2 per ) {
  float s = 0.0, a = 0.5;
  for ( int i = 0; i < 5; i++ ) { s += a * pn( p, per ); p *= 2.0; per *= 2.0; a *= 0.5; }
  return s;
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
  vec2 w = vUv + 0.02 * vec2( fbm( vUv * 5.0 + 3.0, vec2( 5.0 ) ), fbm( vUv * 5.0 + 9.0, vec2( 5.0 ) ) );
  float g = worley( w * 7.0, vec2( 7.0 ) ) * 0.62 + worley( w * 15.0, vec2( 15.0 ) ) * 0.26 + worley( w * 31.0, vec2( 31.0 ) ) * 0.12;
  o = vec4( clamp( fbm( vUv * 4.0, vec2( 4.0 ) ) * 1.18 + 0.5, 0.0, 1.0 ), clamp( 1.0 - g * 1.2, 0.0, 1.0 ), clamp( fbm( vUv * 16.0, vec2( 16.0 ) ) * 1.14 + 0.5, 0.0, 1.0 ), 1.0 );
}`;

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

export function weatherMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const rt = target(512, 512, { type: THREE.UnsignedByteType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, name: 'weather' });
  const p = new Pass('weather', WEATHER_FRAG, {}), prev = renderer.getRenderTarget();
  p.render(renderer, rt);
  renderer.setRenderTarget(prev);
  p.dispose();
  return rt.texture;
}
