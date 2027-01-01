import * as THREE from 'three';
import { frame } from './frame';
import { target } from './post/pass';
import { GRID_GLSL } from './post/shaders';
import type { StaticScene } from './StaticScene';
import { worldLightUniforms, wl } from './worldLight';

/**
 * Falling rain around the camera: streaks and ground splashes, all animated in the vertex shader. A small height map of
 * the static world, drawn from above whenever the camera has moved a few metres, stops drops at roofs and puts the
 * splashes on whatever they hit. Drops near lamps catch their light (LightGrid), and the torch lights those in its beam.
 */
const BOX = 26, TALL = 16; // metres around the camera
const MAP = 64, RES = 384, TOP = 70, DEEP = 90;

const COMMON = /* glsl */ `
uniform highp sampler2D uTop; uniform vec4 uTopM; // centre x, z, size, camera height
uniform float uTime; uniform float uRain; uniform vec4 uWl[ 8 ]; uniform vec3 uSky;
uniform vec4 uTorch; uniform vec4 uTorchD; // position + candela, direction + cosine
${GRID_GLSL}
vec4 h4( float n ) { vec4 p = fract( vec4( n ) * vec4( 0.1031, 0.1030, 0.0973, 0.1099 ) ); p += dot( p, p.wzxy + 33.33 ); return fract( ( p.xxyz + p.yzzw ) * p.zywx ); }
float ground( vec2 p ) {
  vec2 uv = vec2( p.x - uTopM.x, uTopM.y - p.y ) / uTopM.z + 0.5;
  if ( min( uv.x, uv.y ) < 0.0 || max( uv.x, uv.y ) > 1.0 ) return -99.0;
  return uTopM.w - textureLod( uTop, uv, 0.0 ).r * ${DEEP.toFixed(1)};
}
vec3 lightAt( vec3 p ) {
  vec3 l = uSky;
  vec3 q = abs( ( p - uGridMin.xyz ) * uGridInv.xyz - 0.5 );
  if ( uGridMin.w > 0.5 && max( q.x, max( p.y > 44.5 ? 0.0 : q.y, q.z ) ) < 0.49 ) { vec4 g = gridTap( p, 1.0 ); l += mix( uWl[ 0 ].rgb, uWl[ 1 ].rgb, g.a ) * ( g.r * g.r * 1.3 ); }
  if ( uTorch.w > 0.0 ) { vec3 v = p - uTorch.xyz; float d2 = dot( v, v ), k = clamp( ( dot( v, uTorchD.xyz ) * inversesqrt( d2 ) - uTorchD.w ) / ( 1.0 - uTorchD.w ), 0.0, 1.0 ); l += vec3( 1.0, 0.93, 0.8 ) * ( uTorch.w * k * k * 0.25 / ( d2 + 1.0 ) ); }
  return l;
}
`;

const STREAK_VERT = /* glsl */ `
${COMMON}
in float aId; uniform float uCount; uniform float uPx;
out vec4 vC; out float vU;
void main() {
  vec4 h = h4( aId + 0.5 );
  float speed = 8.5 + 3.0 * h.w;
  float y = fract( h.y - uTime * speed / ${TALL.toFixed(1)} );
  float cyc = floor( uTime * speed / ${TALL.toFixed(1)} + 1.0 - h.y );
  vec2 r = fract( h.xz + h4( cyc + aId * 3.7 ).xy );
  vec3 wind = vec3( 1.7, -speed, 0.8 );
  vec3 c = cameraPosition;
  vec3 p;
  p.xz = c.xz + ( fract( r - c.xz / ${BOX.toFixed(1)} ) - 0.5 ) * ${BOX.toFixed(1)};
  p.y = c.y - 6.0 + y * ${TALL.toFixed(1)};
  p.xz += wind.xz * ( 0.5 - y ) * 1.2;
  vec3 tail = - normalize( wind ) * ( 0.42 + 0.3 * h.w );
  vec3 view = p - c;
  float d = length( view );
  vec3 side = normalize( cross( view, wind ) );
  float w = max( 0.0022, d * uPx * 0.55 ); // never thinner than about a pixel
  vec3 wp = p + tail * position.y + side * ( position.x * w );
  float a = 0.0022 / w * smoothstep( 0.6, 4.0, d ) * smoothstep( ${(BOX / 2).toFixed(1)}, ${(BOX / 2 - 4).toFixed(1)}, max( abs( view.x ), abs( view.z ) ) );
  if ( aId >= uCount || p.y < ground( p.xz ) || uRain < 0.02 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); vC = vec4( 0.0 ); vU = 0.0; return; }
  vC = vec4( lightAt( p ) * a, a );
  vU = position.x;
  gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
}`;
const STREAK_FRAG = /* glsl */ `
in vec4 vC; in float vU; out vec4 o;
void main() { float k = 1.0 - vU * vU; o = vec4( vC.rgb * k, min( vC.a * 2.0, 0.6 ) * k ); }`;

const SPLASH_VERT = /* glsl */ `
${COMMON}
in float aId; uniform float uCount;
out vec4 vC; out vec3 vP;
void main() {
  vec4 h = h4( aId + 900.5 );
  float t = uTime * ( 2.4 + h.w ) + h.x * 9.0, cyc = floor( t ), life = fract( t );
  vec4 r = h4( cyc * 1.37 + aId * 5.1 );
  vec3 c = cameraPosition;
  vec2 q = ( fract( r.xy - c.xz / 18.0 ) - 0.5 ) * 18.0;
  vec3 p = vec3( c.x + q.x, 0.0, c.z + q.y );
  p.y = ground( p.xz );
  float s = ( 0.05 + 0.07 * r.z ) * ( 0.35 + 0.65 * sqrt( life ) ), d = length( p - c );
  if ( aId >= uCount || p.y < c.y - 12.0 || p.y > c.y + 2.0 || uRain < 0.05 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); vC = vec4( 0.0 ); vP = vec3( 0.0 ); return; }
  // a crown that faces the camera and stands on the ground
  vec3 side = normalize( vec3( c.z - p.z, 0.0, p.x - c.x ) );
  vec3 wp = p + side * ( position.x * s ) + vec3( 0.0, ( position.y * 0.9 + 0.06 ) * s + 0.012, 0.0 );
  vC = vec4( lightAt( p + vec3( 0.0, 0.3, 0.0 ) ) * ( ( 1.0 - life ) * 0.5 * smoothstep( 9.0, 5.0, max( abs( q.x ), abs( q.y ) ) ) ), life );
  vP = vec3( position.xy, r.w );
  gl_Position = projectionMatrix * viewMatrix * vec4( wp, 1.0 );
}`;
const SPLASH_FRAG = /* glsl */ `
in vec4 vC; in vec3 vP; out vec4 o;
void main() {
  float x = vP.x, y = vP.y, l = vC.a;
  float drops = smoothstep( 0.55, 1.0, sin( x * 9.0 + vP.z * 30.0 ) ) * smoothstep( 0.22, 0.0, abs( y - ( 0.25 + 1.5 * l * ( 1.0 - l ) * ( 1.0 - 0.4 * x * x ) ) ) );
  float ring = smoothstep( 0.1, 0.0, abs( y - 0.05 ) ) * smoothstep( 1.0, 0.7, abs( x ) ) * 0.7;
  float k = ( drops + ring ) * ( 1.0 - abs( x ) * 0.6 );
  o = vec4( vC.rgb * k, 0.4 * k );
}`;

export class Rain {
  private readonly streaks: THREE.Mesh;
  private readonly splashes: THREE.Mesh;
  private readonly rt: THREE.WebGLRenderTarget;
  private readonly cam = new THREE.OrthographicCamera(-MAP / 2, MAP / 2, MAP / 2, -MAP / 2, 0, DEEP);
  private readonly at = new THREE.Vector3(1e9, 0, 0);
  private readonly u: Record<string, THREE.IUniform>;
  private readonly tmp = new THREE.Vector3();
  private readonly maxStreaks: number;
  private readonly maxSplashes: number;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private world: StaticScene, level: number) {
    this.maxStreaks = [1200, 2600, 4200][level]; this.maxSplashes = [120, 320, 600][level];
    this.rt = target(RES, RES, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, name: 'rainTop' });
    this.rt.depthTexture = new THREE.DepthTexture(RES, RES, THREE.UnsignedIntType);
    this.cam.rotation.x = -Math.PI / 2;
    this.u = {
      uTop: { value: this.rt.depthTexture }, uTopM: { value: new THREE.Vector4(0, 0, MAP, TOP) }, uTime: { value: 0 }, uRain: { value: 0 }, uWl: { value: wl },
      uSky: { value: new THREE.Color() }, uTorch: { value: new THREE.Vector4() }, uTorchD: { value: new THREE.Vector4() },
      uGrid: worldLightUniforms.uGrid, uGridMin: worldLightUniforms.uGridMin, uGridInv: worldLightUniforms.uGridInv, uPx: { value: 0.001 },
    };
    const mk = (name: string, n: number, vs: string, fs: string, y0: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-1, y0, 0, 1, y0, 0, 1, 1, 0, -1, 1, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i), 1));
      g.instanceCount = n;
      const m = new THREE.ShaderMaterial({
        name, glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...this.u, uCount: { value: n } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, fog: false, toneMapped: false,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.name = name; mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1e6 + 10;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
      return mesh;
    };
    this.streaks = mk('rain', this.maxStreaks, STREAK_VERT, STREAK_FRAG, 0);
    this.splashes = mk('rainSplash', this.maxSplashes, SPLASH_VERT, SPLASH_FRAG, 0);
  }

  /** `sky`: irradiance of the open sky, what an unlit drop shows. */
  update(camera: THREE.PerspectiveCamera, amount: number, sky: THREE.Color, sun: THREE.Color): void {
    const on = amount > 0.02 || this.warm-- > 0; // drawn once while loading (invisibly), so the first shower compiles nothing
    this.streaks.visible = on; this.splashes.visible = on;
    if (!on) return;
    const U = this.u, p = camera.position;
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) > 9) this.drawTop(p);
    U.uTime.value = frame.time % 1000;
    U.uRain.value = amount;
    (U.uSky.value as THREE.Color).copy(sky).multiplyScalar(0.85).add(this.c.copy(sun).multiplyScalar(0.12));
    U.uPx.value = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 2 / 1080;
    (this.streaks.material as THREE.ShaderMaterial).uniforms.uCount.value = this.maxStreaks * Math.min(1, amount * 1.1);
    (this.splashes.material as THREE.ShaderMaterial).uniforms.uCount.value = this.maxSplashes * Math.min(1, amount * 1.1);
    const f = frame.flash, t = U.uTorch.value as THREE.Vector4;
    t.w = 0;
    if (f && f.intensity > 0) {
      t.set(f.position.x, f.position.y, f.position.z, f.intensity);
      this.tmp.copy(f.target.position).sub(f.position).normalize();
      (U.uTorchD.value as THREE.Vector4).set(this.tmp.x, this.tmp.y, this.tmp.z, Math.cos(f.angle));
    }
  }
  private warm = 2;
  private readonly c = new THREE.Color();

  private drawTop(p: THREE.Vector3): void {
    this.at.copy(p);
    const { renderer: r, world: w, cam } = this;
    cam.position.set(p.x, TOP, p.z);
    cam.updateMatrixWorld();
    (this.u.uTopM.value as THREE.Vector4).set(p.x, p.z, MAP, TOP);
    const prev = r.getRenderTarget();
    for (const m of w.outer) m.visible = true;
    for (const m of w.inner) m.visible = false;
    r.setRenderTarget(this.rt);
    r.clear(true, true, false);
    r.render(w.scene, cam);
    r.setRenderTarget(prev);
  }
}
