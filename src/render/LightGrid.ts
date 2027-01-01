import * as THREE from 'three';
import { frame } from './frame';
import { Pass, target, u } from './post/pass';
import { GRID_HI, GRID_HI_GLSL, GRID_HI_LAYER, GRID_MID, GRID_MID_LAYER } from './post/shaders';
import { StaticScene } from './StaticScene';

/**
 * Indirect light: a 1 m grid over the campus, computed on the GPU at load time from the real geometry (nothing to bake
 * or ship, and it can never be out of date).
 *
 *  layer 0  sky visibility as a first-order function of direction: rgb = B·0.5+0.5, a = A.
 *           Light from a uniform sky on a surface with normal n is 0.5·(A + B·n): 1 on open ground, 0.5 on an open
 *           wall, near 0 deep inside a room, and directional at doors, windows and under arcades.
 *  layer 1  lamps: r = √irradiance, g/b = horizontal direction to the light, a = 0 street lamp … 1 ceiling light.
 *
 * The sky part accumulates one shadow map per direction, the lamp part one small shadow map per lamp or light cluster,
 * so walls and floors block light properly. A coarse version exists before the first frame; the rest is spread over
 * the following frames.
 *
 * The layers inside the solid part of the BE block carry its 13th floor, GRID_HI m higher, and its 12th (post/shaders.ts).
 */
export const GRID_MIN = new THREE.Vector3(-75, -9.5, -220);
const NX = 280, NY = 34, NZ = 340, COLS = 6, ROWS = 6; // (COLS · ROWS ≥ NY)
const AW = NX * COLS, AH = NZ * ROWS;
const DIRS = 80;
const LAMP_R = 17, HALL_R = 20;
/** World box of the 12th and 13th floor: min x, y, z, max x, y, z. */
const HI = [-60, 40, -194, -4, 58, -126], HI_FLOOR = 46.05;

const VOX = /* glsl */ `
${GRID_HI_GLSL}
const ivec3 N = ivec3( ${NX}, ${NY}, ${NZ} );
const vec3 GMIN = vec3( ${GRID_MIN.x.toFixed(1)}, ${GRID_MIN.y.toFixed(1)}, ${GRID_MIN.z.toFixed(1)} );
/** World position of the voxel drawn at this atlas pixel; w = 0 on unused tiles. */
vec4 voxel( vec2 frag ) {
  ivec2 p = ivec2( frag ), t = p / N.xz, q = p - t * N.xz;
  int y = t.y * ${COLS} + t.x;
  vec3 c = GMIN + vec3( q.x, y, q.y ) + 0.5;
  if ( y >= ${GRID_HI_LAYER} ) { vec2 f = gridHi( c.xz ); if ( y >= ${GRID_MID_LAYER} && gridMidIn( f ) ) c.y += ${GRID_MID.toFixed(1)}; else if ( gridHiIn( f ) ) c.y += ${GRID_HI.toFixed(1)}; }
  return vec4( c, y < N.y ? 1.0 : 0.0 );
}`;

const SKY_FRAG = /* glsl */ `
uniform highp sampler2DShadow tD; uniform mat4 uM; uniform vec3 uDir; uniform vec3 uJ; uniform float uW;
out vec4 o;
${VOX}
void main() {
  vec4 v = voxel( gl_FragCoord.xy );
  vec3 s = ( uM * vec4( v.xyz + uJ, 1.0 ) ).xyz;
  o = vec4( uDir * 2.0, 1.0 ) * ( textureLod( tD, vec3( s.xy, s.z - 0.0004 ), 0.0 ) * uW * v.w );
}`;

/** One lamp: a quad per grid slice it can reach, additive. */
const LAMP_VERT = /* glsl */ `
precision highp sampler2DShadow;
uniform vec4 uL; // position, radius
uniform vec4 uP; uniform mat4 uM; uniform sampler2DShadow tD;
in vec3 position;
flat out vec4 vA; // radius, peak distance², cone exponent, hall 0..1
void main() {
  vA = vec4( uL.w, uP.y, 1.1, 0.0 );
  if ( uP.z > 0.5 ) { // ceiling light: how far down is the floor? High halls get stronger, narrower house lights
    float hh = 2.4;
    for ( int i = 0; i < 14; i++ ) {
      float d = 2.4 + float( i ) * 0.9, lit = 0.0;
      for ( int j = 0; j < 4; j++ ) {
        vec4 s = uM * vec4( uL.xyz + vec3( ( j & 1 ) == 0 ? -0.8 : 0.8, -d, j < 2 ? -0.8 : 0.8 ), 1.0 );
        lit += textureLod( tD, vec3( s.xy / s.w, s.z / s.w - 0.0006 ), 0.0 );
      }
      if ( lit < 1.9 ) break;
      hh = d + 0.45;
    }
    float tall = smoothstep( 4.5, 9.0, hh );
    // garage and porch tubes (warm) are far apart: wider and stronger
    float w = 1.0 - uP.w;
    vA = vec4( clamp( hh * 1.75, 9.0 + 5.0 * w, uL.w ), 2.2 * max( hh / 2.9, 1.0 ) * ( 1.0 + 1.6 * tall ) * ( 1.0 + 0.5 * w ), mix( 1.0, 5.0, tall ), tall );
  }
  float R = vA.x;
  float y = position.z, cy = ${GRID_MIN.y.toFixed(1)} + y + 0.5;
  if ( uL.y > 40.0 ) cy = y > ${GRID_MID_LAYER - 0.5} ? cy + ${GRID_MID.toFixed(1)} : y > ${GRID_HI_LAYER - 0.5} ? cy + ${GRID_HI.toFixed(1)} : - 99.0;
  bool on = y < ${NY}.0 && cy < uL.y + 1.5 && cy > uL.y - R;
  vec2 c = uL.xz - vec2( ${GRID_MIN.x.toFixed(1)}, ${GRID_MIN.z.toFixed(1)} );
  vec2 lo = clamp( c - R, vec2( 0.0 ), vec2( ${NX}.0, ${NZ}.0 ) ), hi = clamp( c + R, vec2( 0.0 ), vec2( ${NX}.0, ${NZ}.0 ) );
  vec2 q = floor( mix( lo, hi, position.xy ) ) + vec2( mod( y, ${COLS}.0 ), floor( y / ${COLS}.0 ) ) * vec2( ${NX}.0, ${NZ}.0 );
  gl_Position = on ? vec4( q / vec2( ${AW}.0, ${AH}.0 ) * 2.0 - 1.0, 0.0, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
}`;
const LAMP_FRAG = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform sampler2DShadow tD; uniform mat4 uM; uniform vec4 uL; uniform vec4 uP; // strength, peak distance², wide panel, ceiling light
flat in vec4 vA;
out vec4 o;
${VOX}
void main() {
  vec4 v = voxel( gl_FragCoord.xy );
  vec3 d = uL.xyz - v.xyz;
  float d2 = dot( d, d ), l = sqrt( d2 );
  vec3 n = d / max( l, 0.01 );
  float vis = 0.0;
  for ( int i = 0; i < 4; i++ ) { // four sub-positions: soft edges, less aliasing on the 1 m grid
    vec3 p = v.xyz + vec3( i == 0 || i == 3 ? 0.28 : -0.28, i < 2 ? 0.2 : -0.2, i == 1 || i == 3 ? 0.28 : -0.28 );
    vec4 s = uM * vec4( p, 1.0 );
    vis += s.w > 0.05 ? textureLod( tD, vec3( s.xy / s.w, s.z / s.w - 0.0006 ), 0.0 ) : ( uP.z > 0.5 && d2 < 4.0 && d.y > -0.35 ? 1.0 : 0.0 ); // nothing through the slab above it
  }
  float cut = clamp( 1.0 - d2 / ( vA.x * vA.x ), 0.0, 1.0 ), up = clamp( n.y, 0.0, 1.0 );
  float cone = uP.z > 0.5 ? mix( 0.35, 0.06, vA.w ) + mix( 0.65, 0.94, vA.w ) * pow( up, vA.z ) : pow( up, 1.1 );
  float e = uP.x * vA.y / ( d2 + 0.6 ) * cone * cut * cut * vis * 0.25;
  o = vec4( e, n.x * e, n.z * e, ( uP.z > 0.5 ? mix( max( uP.w, 0.25 ), 0.9, vA.w ) : 0.0 ) * e ); // house lights are a little warmer; > 0: indoors
}`;

const COPY_FRAG = /* glsl */ `
uniform highp sampler2D tA; uniform int uY; uniform int uLamp; uniform float uScale;
out vec4 o;
void main() {
  ivec2 p = ivec2( gl_FragCoord.xy ) + ivec2( uY % ${COLS}, uY / ${COLS} ) * ivec2( ${NX}, ${NZ} );
  vec4 c = texelFetch( tA, p, 0 );
  if ( uLamp == 0 ) {
    c *= uScale;
    // light that has bounced: what enters a half-closed place meets walls again and again (sum of 0.55^n of the closed share)
    o = vec4( c.rgb * 0.5 + 0.5, c.a / ( 1.0 - 0.55 * ( 1.0 - min( c.a, 1.0 ) ) ) );
  }
  else o = c.r > 1e-4 ? vec4( sqrt( min( c.r / 4.0, 1.0 ) ), c.gb / c.r * 0.5 + 0.5, c.a / c.r ) : vec4( 0.0, 0.5, 0.5, 0.0 );
}`;

const fib = (i: number, n: number, out: THREE.Vector3): THREE.Vector3 => {
  // stratified over the upper hemisphere, a hair above the horizon
  const y = (i + 0.5) / n * 0.97 + 0.02, a = i * 2.399963, r = Math.sqrt(1 - y * y);
  return out.set(Math.cos(a) * r, y, Math.sin(a) * r);
};

/** An indoor light without a visible panel (stage floods …). k: strength, 1 = a normal ceiling panel. */
export interface RoomLamp { x: number; y: number; z: number; k: number }

export class LightGrid {
  private tex: THREE.WebGL3DRenderTarget;
  private skyA: THREE.WebGLRenderTarget | null;
  private lampA: THREE.WebGLRenderTarget | null;
  private depth: THREE.WebGLRenderTarget | null;
  private small: THREE.WebGLRenderTarget | null;
  private pSky = new Pass('gridSky', SKY_FRAG, { tD: u<THREE.Texture | null>(null), uM: u(new THREE.Matrix4()), uDir: u(new THREE.Vector3()), uJ: u(new THREE.Vector3()), uW: u(1 / 64) }, {}, THREE.CustomBlending);
  private pCopy = new Pass('gridCopy', COPY_FRAG, { tA: u<THREE.Texture | null>(null), uY: u(0), uLamp: u(0), uScale: u(1) });
  private lampMat: THREE.RawShaderMaterial;
  private lampScene = new THREE.Scene();
  private ortho = new THREE.OrthographicCamera();
  private persp = new THREE.PerspectiveCamera(156, 1, 0.12, LAMP_R + 1);
  private readonly bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  private jobs: { pos: THREE.Vector3; k: number; room: boolean; warm: boolean }[];
  private dirI = 0;
  private lampI = 0;
  private order: number[] = [];
  done = false;
  /** Total CPU time spent (ms), for profiling. */
  cpuMs = 0;

  constructor(private renderer: THREE.WebGLRenderer, private world: StaticScene, lamps: { x: number; y: number; z: number }[], rooms: readonly RoomLamp[] = []) {
    this.tex = new THREE.WebGL3DRenderTarget(NX, NZ, NY * 2, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false });
    const t = this.tex.texture;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    this.skyA = target(AW, AH, { name: 'gridSky', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.lampA = target(AW, AH, { name: 'gridLamp', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const mk = (s: number) => {
      const r = target(s, s, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: true, name: 'gridDepth' });
      const d = new THREE.DepthTexture(s, s, THREE.UnsignedIntType);
      d.compareFunction = THREE.LessEqualCompare;
      d.minFilter = d.magFilter = THREE.LinearFilter;
      r.depthTexture = d;
      return r;
    };
    this.depth = mk(1536);
    this.small = mk(512);
    const b = this.pSky.mat;
    b.blendSrc = b.blendDst = b.blendSrcAlpha = b.blendDstAlpha = THREE.OneFactor;
    this.lampMat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: LAMP_VERT, fragmentShader: LAMP_FRAG, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { tD: { value: this.small.depthTexture }, uM: { value: new THREE.Matrix4() }, uL: { value: new THREE.Vector4() }, uP: { value: new THREE.Vector4() } },
    });
    const g = new THREE.BufferGeometry(), v: number[] = [];
    for (let y = 0; y < NY; y++) for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) v.push(a, c, y);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const q = new THREE.Mesh(g, this.lampMat);
    q.frustumCulled = false;
    this.lampScene.add(q);

    const inBox = (x: number, y: number, z: number) => x > GRID_MIN.x - 8 && x < GRID_MIN.x + NX + 8 && z > GRID_MIN.z - 8 && z < GRID_MIN.z + NZ + 8 && ((y > GRID_MIN.y && y < GRID_MIN.y + NY + 6) || (y > HI[1] && y < HI[4] && x > HI[0] && x < HI[3] && z > HI[2] && z < HI[5]));
    this.jobs = lamps.filter((p) => inBox(p.x, p.y, p.z)).map((p) => ({ pos: new THREE.Vector3(p.x, p.y, p.z), k: 1, room: false, warm: true }));
    const poles = this.jobs.map((j) => j.pos);
    for (const e of world.emitters) if (inBox(e.pos.x, e.pos.y, e.pos.z) && !(e.street && poles.some((p) => p.distanceToSquared(e.pos) < 9))) this.jobs.push({ pos: e.pos.clone(), k: Math.min(1.6, Math.sqrt(e.area / 0.6)), room: true, warm: e.street });
    for (const l of rooms) this.jobs.push({ pos: new THREE.Vector3(l.x, l.y, l.z), k: l.k, room: true, warm: false });
    for (const m of [...world.outer, ...world.inner]) this.boxes.push(m, StaticScene.bounds(m));
    for (let i = 0; i < DIRS; i++) this.order.push((i * 31) % DIRS); // any prefix covers the hemisphere evenly
    const gr = frame.grid;
    gr.tex = t as unknown as THREE.Data3DTexture;
    gr.min.copy(GRID_MIN);
    gr.inv.set(1 / NX, 1 / NY, 1 / NZ);
    const r = renderer, prev = r.getRenderTarget();
    r.setRenderTarget(this.skyA); r.setClearColor(0, 0); r.clear();
    r.setRenderTarget(this.lampA); r.clear();
    r.setRenderTarget(prev);
  }

  /**
   * Works for about `budget` ms of CPU time and at most `lamps` lights, the ones nearest to `eye` first, so neither the
   * main thread nor a small GPU notices.
   */
  update(budget: number, lamps = 6, eye?: THREE.Vector3): void {
    if (this.done) return;
    if (eye && this.lampI < this.jobs.length && (this.sinceSort = (this.sinceSort + 1) % 30) === 1) {
      const rest = this.jobs.splice(this.lampI); // (runs a few times in all, only while the grid is being filled)
      rest.sort((a, b) => a.pos.distanceToSquared(eye) - b.pos.distanceToSquared(eye));
      this.jobs.push(...rest);
    }
    let left = lamps; // (a direction of the sky draws the whole campus: as much as four lamps)
    const t0 = performance.now(), r = this.renderer;
    const prev = r.getRenderTarget(), auto = r.autoClear;
    r.autoClear = false;
    const first = this.dirI === 0;
    let resolve = first;
    do {
      if (!first && left <= 0) break;
      if (this.dirI < DIRS && (first || this.dirI < 40 || this.lampI >= this.jobs.length)) { this.sky(this.order[this.dirI++]); left -= 4; }
      else if (this.lampI < this.jobs.length) { this.lamp(this.jobs[this.lampI++]); left--; }
      if (this.dirI >= DIRS && this.lampI >= this.jobs.length) { this.done = resolve = true; break; }
    } while (performance.now() - t0 < budget);
    if (resolve || (this.sinceResolve += 1) > 20) { this.sinceResolve = 0; this.resolve(); }
    r.setRenderTarget(prev);
    r.autoClear = auto;
    this.cpuMs += performance.now() - t0;
    if (this.done) { // free the work buffers
      for (const t of [this.skyA, this.lampA, this.depth, this.small]) { t?.depthTexture?.dispose(); t?.dispose(); }
      this.skyA = this.lampA = this.depth = this.small = null;
      this.boxes.length = 0;
      this.pSky.dispose(); this.pCopy.dispose(); this.lampMat.dispose();
    }
  }
  private sinceResolve = 0;
  private sinceSort = 0;
  private readonly boxes: (THREE.Mesh | THREE.Box3)[] = [];

  private readonly d = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private sky(i: number): void {
    const { renderer: r, ortho: c, d } = this;
    fib(i, DIRS, d);
    // fit the box of the grid (and 60 m of buildings towards the light) as seen from this direction
    c.position.set(GRID_MIN.x + NX / 2, GRID_MIN.y + NY / 2, GRID_MIN.z + NZ / 2).addScaledVector(d, 700);
    c.up.set(0, 1, 0);
    if (d.y > 0.99) c.up.set(0, 0, 1);
    c.lookAt(this.c.copy(c.position).addScaledVector(d, -700));
    c.updateMatrixWorld();
    let hx = 0, hy = 0;
    for (let k = 0; k < 8; k++) {
      this.c.set(GRID_MIN.x + (k & 1 ? NX : 0), GRID_MIN.y + (k & 2 ? NY : 0), GRID_MIN.z + (k & 4 ? NZ : 0)).applyMatrix4(c.matrixWorldInverse);
      hx = Math.max(hx, Math.abs(this.c.x)); hy = Math.max(hy, Math.abs(this.c.y));
      this.c.set(HI[k & 1 ? 3 : 0], HI[k & 2 ? 4 : 1], HI[k & 4 ? 5 : 2]).applyMatrix4(c.matrixWorldInverse);
      hx = Math.max(hx, Math.abs(this.c.x)); hy = Math.max(hy, Math.abs(this.c.y));
    }
    c.left = -hx; c.right = hx; c.top = hy; c.bottom = -hy; c.near = 1; c.far = 1400;
    c.updateProjectionMatrix();
    this.draw(this.depth!, c);
    const p = this.pSky.u;
    p.tD.value = this.depth!.depthTexture;
    (p.uM.value as THREE.Matrix4).multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse);
    (p.uDir.value as THREE.Vector3).copy(d);
    (p.uJ.value as THREE.Vector3).set(((i * 0.7549) % 1) - 0.5, ((i * 0.5698) % 1) - 0.5, ((i * 0.3472) % 1) - 0.5).multiplyScalar(0.6);
    this.pSky.render(r, this.skyA);
  }

  private lamp(j: LightGrid['jobs'][number]): void {
    const c = this.persp, r = this.renderer;
    c.position.copy(j.pos);
    c.position.y -= j.room ? 0.12 : 0.35;
    c.up.set(0, 0, 1);
    c.lookAt(this.c.copy(c.position).setY(c.position.y - 1));
    c.far = (j.room ? HALL_R : LAMP_R) + 2;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.draw(this.small!, c, j.room ? HALL_R : LAMP_R);
    const p = this.lampMat.uniforms;
    (p.uM.value as THREE.Matrix4).multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse);
    (p.uL.value as THREE.Vector4).set(j.pos.x, j.pos.y, j.pos.z, j.room ? HALL_R : LAMP_R);
    const hh = Math.max(2.6, Math.min(j.pos.y - 1 - (j.pos.y > HI_FLOOR ? HI_FLOOR : 0), 6)); // a street lamp gives irradiance 1 a metre above the ground below it
    (p.uP.value as THREE.Vector4).set(j.k * (j.room ? 0.55 : 1), j.room ? 2.2 : hh * hh, j.room ? 1 : 0, j.warm ? 0 : 1);
    r.setRenderTarget(this.lampA);
    r.render(this.lampScene, c);
  }

  private draw(rt: THREE.WebGLRenderTarget, cam: THREE.Camera, reach = 0): void {
    const w = this.world, r = this.renderer;
    for (let i = 0; i < this.boxes.length; i += 2) {
      const b = this.boxes[i + 1] as THREE.Box3;
      (this.boxes[i] as THREE.Mesh).visible = !reach || (b.min.y < cam.position.y && b.distanceToPoint(cam.position) < reach);
    }
    r.setRenderTarget(rt);
    r.clear(false, true, false);
    r.render(w.scene, cam);
  }

  /** Copies the accumulation atlases into the 3D texture the shaders sample. */
  private resolve(): void {
    const r = this.renderer, p = this.pCopy.u;
    for (let l = 0; l < 2; l++) {
      p.tA.value = (l ? this.lampA! : this.skyA!).texture;
      p.uLamp.value = l;
      p.uScale.value = 64 / Math.max(1, this.dirI);
      for (let y = 0; y < NY; y++) {
        p.uY.value = y;
        r.setRenderTarget(this.tex, y + l * NY);
        this.pCopy.draw(r);
      }
    }
    frame.grid.on = 1;
  }
}
