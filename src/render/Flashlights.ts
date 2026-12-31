import * as THREE from 'three';
import type { QualityProfile } from '../core/Settings';
import type { World } from '../sim/World';
import { frame } from './frame';
import { lightPool } from './LightPool';

/**
 * Torches. The local player's is a real spot light with shadows, seen in the haze (Post marches it) and with the beam
 * profile of shaderPatches.ts; everybody else's is a cone from the light pool. The spot light exists from the start and
 * only its intensity changes, so switching it on compiles nothing.
 */
const WARM = new THREE.Color(1.0, 0.93, 0.8);
const POWER = 330; // candela on the axis

export class Flashlights {
  readonly light: THREE.SpotLight;
  private on = 0;
  private t = 0;
  private yaw = 0;
  private pitch = 0;
  private fresh = true;
  private readonly dir = new THREE.Vector3();
  private readonly pos = new THREE.Vector3();

  constructor(scene: THREE.Scene, q: QualityProfile) {
    const l = this.light = new THREE.SpotLight(WARM, 0, 48, 0.5, 1, 1.7);
    l.castShadow = (q.materialDetail ?? 2) > 0;
    l.shadow.mapSize.setScalar((q.materialDetail ?? 2) > 1 ? 1024 : 512);
    l.shadow.camera.near = 0.25;
    l.shadow.bias = -0.0012;
    l.shadow.normalBias = 0.02;
    l.shadow.radius = 1.6;
    l.shadow.autoUpdate = false;
    l.shadow.needsUpdate = true; // the map must exist before the first lit draw, or WebGL rejects the shadow sampler
    scene.add(l, l.target);
    lightPool.limit = q.dynamicLights;
    frame.flash = l;
  }

  /** Once per frame, after the characters and the camera have moved and before Sky.prepare. */
  update(world: World | null, _camera: THREE.Camera, dt: number): void {
    this.t += dt;
    const me = world?.player ?? null, l = this.light;
    const want = me && me.flashlight && me.alive && !me.downed ? 1 : 0;
    this.on = want ? Math.min(1, this.on + dt * 14) : Math.max(0, this.on - dt * 18);
    if (me && this.on > 0) {
      // the hand lags a little behind the eyes and trembles; a touch more when running
      const k = this.fresh ? 1 : 1 - Math.exp(-dt * 15), run = Math.min(1, Math.hypot(me.vel.x, me.vel.z) / 6), t = this.t;
      let d = me.aimYaw - this.yaw;
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      this.yaw += d * k; this.pitch += (me.aimPitch - this.pitch) * k;
      this.fresh = false;
      const a = 0.004 + 0.016 * run;
      this.aim(this.yaw + Math.sin(t * 1.7) * a + Math.sin(t * (4 + 7 * run)) * a * 0.6, this.pitch + Math.sin(t * 1.3 + 1) * a + Math.sin(t * (5 + 9 * run) + 2) * a * 0.7);
      this.place(me.pos, 1.42);
      l.position.copy(this.pos);
      l.target.position.copy(this.pos).addScaledVector(this.dir, 10);
      l.updateMatrixWorld(); l.target.updateMatrixWorld();
    } else this.fresh = true;
    // a tired battery: a rare dip
    const dip = Math.sin(this.t * 0.61) * Math.sin(this.t * 0.37) > 0.93 ? 0.72 + 0.28 * Math.sin(this.t * 61) : 1;
    l.intensity = POWER * this.on * dip;
    l.shadow.autoUpdate = this.on > 0;
    if (!world) return;
    for (const s of world.survivors) {
      if (s === me || !s.flashlight || !s.alive || s.downed) continue;
      this.aim(s.aimYaw, s.aimPitch);
      this.place(s.pos, 1.42);
      lightPool.request(this.pos, WARM, 95, 26, 1, this.dir, 0.42);
    }
  }

  private aim(yaw: number, pitch: number): void {
    const c = Math.cos(pitch);
    this.dir.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
  }
  /** Beside the head of the gun: clear of the body, so it doesn't shadow its own beam. */
  private place(p: THREE.Vector3, h: number): void {
    const d = this.dir, n = Math.hypot(d.x, d.z) || 1;
    this.pos.set(p.x + d.x * 0.55 - (d.z / n) * 0.16, p.y + h + d.y * 0.4, p.z + d.z * 0.55 + (d.x / n) * 0.16);
  }

  dispose(): void { this.light.removeFromParent(); this.light.target.removeFromParent(); this.light.dispose(); if (frame.flash === this.light) frame.flash = null; }
}
