import * as THREE from 'three';
import type { Machine } from '../sim/ride/machine';
import type { Ground } from '../sim/ride/tuning';
import type { FxLike } from './fxTypes';

const MAX = 720, WIDE = [0.1, 0.135];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Where a wheel left its mark a moment ago: the next piece begins there. */
interface Trace { on: boolean; lx: number; ly: number; lz: number; rx: number; ry: number; rz: number; x: number; z: number; a: number }
const fresh = (): Trace => ({ on: false, lx: 0, ly: 0, lz: 0, rx: 0, ry: 0, rz: 0, x: 0, z: 0, a: 0 });

/**
 * Tyre marks: one mesh with a ring of quads, drawn in one call and only while there are any. Dark on asphalt, earth on grass; they
 * fade after about a minute.
 */
export class TyreMarks {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private pos = new Float32Array(MAX * 12); private ink = new Float32Array(MAX * 16);
  private head = 0; private n = 0; private t = { value: 0 }; private last = -99;

  constructor() {
    const g = new THREE.BufferGeometry(), ix = new Uint16Array(MAX * 6);
    for (let i = 0; i < MAX; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    /** strength, time it was made, soil or rubber, side (-1…1) */
    g.setAttribute('ink', new THREE.BufferAttribute(this.ink, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: this.t }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 ink; uniform float uT; varying vec3 vI; void main() { float age = uT - ink.y; vI = vec3( ink.x * ( 1.0 - smoothstep( 40.0, 70.0, age ) ), ink.z, ink.w ); vec4 p = modelViewMatrix * vec4( position, 1.0 ); vI.x *= 1.0 - smoothstep( 50.0, 90.0, -p.z ); gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec3 vI; void main() { float e = 1.0 - smoothstep( 0.6, 1.0, abs( vI.z ) ); gl_FragColor = vec4( mix( vec3( 0.0 ), vec3( 0.022, 0.014, 0.008 ), vI.y ), vI.x * e ); }`,
    });
    m.name = 'tyre_marks';
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'tyre_marks'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }

  tick(dt: number): void { this.t.value += dt; this.mesh.visible = this.n > 0 && this.t.value - this.last < 70; if (!this.mesh.visible) this.n = this.head = 0; }
  clear(): void { this.n = this.head = 0; this.mesh.geometry.setDrawRange(0, 0); }

  /** The wheel is at (x, y, z) now and marks the ground with strength a (0: not at all). */
  lay(w: Trace, x: number, y: number, z: number, a: number, soil: boolean, wide: number): void {
    const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz);
    if (a < 0.03 || d > 3) { w.on = false; w.x = x; w.z = z; w.a = 0; return; }
    if (d < 0.16) { if (!w.on) w.a = 0; return; }
    const nx = (-dz / d) * wide * 0.5, nz = (dx / d) * wide * 0.5, lx = x - nx, lz = z - nz, rx = x + nx, rz = z + nz;
    if (w.on) {
      const i = this.head, P = this.pos, I = this.ink, t = this.t.value, s = soil ? 1 : 0;
      P.set([w.lx, w.ly, w.lz, w.rx, w.ry, w.rz, lx, y, lz, rx, y, rz], i * 12);
      I.set([w.a, t, s, -1, w.a, t, s, 1, a, t, s, -1, a, t, s, 1], i * 16);
      this.head = (i + 1) % MAX; this.n = Math.min(MAX, Math.max(this.n, i + 1)); this.last = t;
      const g = this.mesh.geometry, p = g.attributes.position as THREE.BufferAttribute, k = g.attributes.ink as THREE.BufferAttribute;
      p.addUpdateRange(i * 12, 12); k.addUpdateRange(i * 16, 16); p.needsUpdate = k.needsUpdate = true;
      g.setDrawRange(0, this.n * 6); this.mesh.visible = true;
    }
    w.on = true; w.lx = lx; w.ly = y; w.lz = lz; w.rx = rx; w.ry = y; w.rz = rz; w.x = x; w.z = z; w.a = a;
  }
}

/** What one machine's wheels do to the ground and the air: marks, dust, smoke of a locked wheel, spray, leaves. */
export class WheelFx {
  private w = [fresh(), fresh(), fresh(), fresh()]; private dust = 0; private leaf = 0; private smoke = 0; private wasBump = 0;

  update(m: Machine, dt: number, wet: number, marks: TyreMarks, fx: FxLike | null, floor: (x: number, z: number, y: number) => number): void {
    const v = m.speed, s = Math.sin(m.yaw), c = Math.cos(m.yaw), soft = m.ground === 'grass' || m.ground === 'soil', slip = Math.abs(m.slip), air = m.air > 0.02 || m.lie !== 0;
    const slide = clamp((slip - 0.09) * 3, 0, 1), spin = m.throttle > 0.9 && m.v > 0.3 && m.v < m.spec.pull * 0.55 ? 1 : 0;
    const press = [m.brake > 0.7 && v > 5 ? 0.45 : 0, Math.max(m.locked && v > 1 ? 1 : 0, slide, spin * 0.55, m.brake > 0.7 && v > 5 ? 0.6 : 0)];
    const B = m.spec.body;
    for (let j = 0; j < (B ? 4 : 2); j++) { // (a body: front left, rear left, front right, rear right)
      const i = j % 2, e = i ? -m.spec.half : m.spec.half, o = B ? (j < 2 ? -1 : 1) * B.track : 0, x = m.x - s * e + c * o, z = m.z - c * e - s * o;
      let a = air ? 0 : Math.max(press[i], i ? 0 : slide * 0.5) * (soft ? 1 : 0.85) * (1 - wet * 0.6);
      if (soft && !air && v > 0.5) a = Math.max(a, 0.3);
      marks.lay(this.w[j], x, a > 0.03 ? floor(x, z, m.y + 0.35) + 0.012 : 0, z, a, soft, (B?.tyre ?? WIDE[i]) * (soft ? 1.3 : 1));
    }
    if (!fx?.wheel || air) return;
    const rx = m.x + s * m.spec.half, rz = m.z + c * m.spec.half, y = m.y + m.lift;
    // dust by the metre, more of it the faster and the softer
    this.dust += dt * v * (wet > 0.4 ? 3.2 : DUST[m.ground]) * clamp((v - 3) / 14, 0, 1);
    for (let k = 0; this.dust >= 1; k++) { this.dust -= 1; const u = Math.random() * dt; if (k < 4) fx.wheel(wet > 0.4 ? 'spray' : soft ? 'dirt' : 'dust', rx - m.vx * u, y, rz - m.vz * u, m.vx, m.vz, clamp(v / 22, 0.3, 1.4));
      if (wet > 0.4 && k === 1) fx.wheel('spray', m.x - s * m.spec.half * 0.7, y, m.z - c * m.spec.half * 0.7, m.vx, m.vz, clamp(v / 40, 0.2, 0.7)); }
    const burn = m.locked && v > 2 ? 1 : slide > 0.2 && v > 4 ? slide : spin && !soft ? 0.7 : 0;
    this.smoke = burn && wet < 0.4 ? this.smoke + dt * (14 + v * 3) * burn : 0;
    for (let k = 0; this.smoke >= 1; k++) { this.smoke -= 1; const u = Math.random() * dt; if (k < 3) fx.wheel(soft ? 'dirt' : 'smoke', rx - m.vx * u, y, rz - m.vz * u, m.vx, m.vz, 0.5 + burn * 0.5); }
    this.leaf += dt * v * (soft ? 0.22 : 0.1) * clamp((v - 6) / 12, 0, 1);
    if (this.leaf >= 1) { this.leaf = 0; fx.wheel('leaves', rx, y, rz, m.vx, m.vz, clamp(v / 20, 0.4, 1.4)); }
    // along a wall: the bar's end and the footrest throw sparks
    if (m.bump > 0.35 && v > 6 && this.wasBump <= 0) { this.wasBump = 0.07; const b = m.bumpX * c - m.bumpZ * s > 0 ? -1 : 1; fx.wheel('sparks', m.x + c * b * (B?.wide ?? 0.34), y + 0.55, m.z - s * b * (B?.wide ?? 0.34), m.vx, m.vz, clamp(v / 25, 0.3, 1)); }
    this.wasBump -= dt;
  }
}
const DUST: Record<Ground, number> = { asphalt: 0.3, concrete: 0.4, paver: 0.45, smooth: 0.05, grass: 0.5, soil: 1.5 };
