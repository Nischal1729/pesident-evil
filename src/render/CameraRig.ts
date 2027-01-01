import * as THREE from 'three';
import { cameraPivot, cameraPose, CAM_VIEWS, forwardFromYawPitch, type CamView } from '../sim/aim';
import type { StaticCollision } from '../sim/Collision';
import { RIDE } from '../sim/ride/tuning';

const _desired = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pivot = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _side = new THREE.Vector3();
const _hit = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, surface: 'ground' as const, tag: '' };

/** Something the camera must stay out of that isn't in the static world: an upright box, `len` along its yaw. */
export interface CamBlock { x: number; y: number; z: number; yaw: number; len: number; wide: number; high: number }

/** Distance along a unit ray to the box grown by `m`, or Infinity (also when the ray starts inside). */
function rayBlock(b: CamBlock, o: THREE.Vector3, d: THREE.Vector3, m: number): number {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), x = o.x - b.x, z = o.z - b.z;
  const lo = [-b.len / 2 - m, -m, -b.wide / 2 - m], hi = [b.len / 2 + m, b.high + m, b.wide / 2 + m];
  const p = [-x * s - z * c, o.y - b.y, x * c - z * s], v = [-d.x * s - d.z * c, d.y, d.x * c - d.z * s];
  let t0 = -Infinity, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(v[i]) < 1e-6) { if (p[i] < lo[i] || p[i] > hi[i]) return Infinity; continue; }
    const a = (lo[i] - p[i]) / v[i], q = (hi[i] - p[i]) / v[i];
    t0 = Math.max(t0, Math.min(a, q)); t1 = Math.min(t1, Math.max(a, q));
  }
  return t1 < t0 || t0 < 0 ? Infinity : t0;
}

/** Over-the-shoulder third-person camera with collision pull-in, aim zoom, and shake. */
export class CameraRig {
  aimBlend = 0;
  /** moving or scripted things to stay out of; set by Game before update() */
  blocks: CamBlock[] = [];
  /** where the player's head is: whoever stands between it and the camera turns see-through */
  readonly focus = new THREE.Vector3();
  private shake = 0;
  private dist = 99;
  private t = 0;
  baseFov = 62;
  shoulderSide = 1;
  private shoulderS = 1;
  view = 0; // index into CAM_VIEWS, cycled with T
  private easedView: CamView = { ...CAM_VIEWS[0] };

  constructor(private camera: THREE.PerspectiveCamera, private collision: StaticCollision) {}

  /** 0..1: sits on a machine; and how fast that is, in shares of its top speed: the camera stands further back and sees more */
  ride = 0; private rideK = 0; private pace = 0;
  /** in a car or an auto: that much further back and higher than on two wheels; from the one it follows to the middle of the machine */
  back = 0; high = 0; readonly shift = new THREE.Vector3(); private backS = 0; private highS = 0;
  /** how rough the ground is under it, and how far it leans: a little of both is felt in the picture */
  rough = 0; tilt = 0; private tiltS = 0; private roughS = 0;
  /** 0..1 how much the edges of the picture rush by (Post.rush) */
  get rush(): number { return this.rideK * this.pace * this.pace; }
  private rideView: CamView = { dist: 0, shoulder: 0, up: 0 };

  addShake(a: number): void { this.shake = Math.min(1.2, this.shake + a); }

  private pivotY: number | null = null;
  // camera minus the update() target: its component along the view ray, and the remainder in the yaw frame
  private offAlong = NaN;
  private offRest = new THREE.Vector3();

  update(dt: number, target: THREE.Vector3, yaw: number, pitch: number, aiming: boolean, sprinting: boolean, downed: boolean): void {
    this.t += dt;
    this.aimBlend += ((aiming ? 1 : 0) - this.aimBlend) * Math.min(1, dt * 11);
    this.shoulderS += (this.shoulderSide - this.shoulderS) * Math.min(1, dt * 8);
    const tv = CAM_VIEWS[this.view];
    const ve = Math.min(1, dt * 6);
    this.easedView.dist += (tv.dist - this.easedView.dist) * ve;
    this.easedView.shoulder += (tv.shoulder - this.easedView.shoulder) * ve;
    this.easedView.up += (tv.up - this.easedView.up) * ve;
    this.rideK += ((this.ride > 0 ? 1 : 0) - this.rideK) * Math.min(1, dt * 3.5); this.pace += (Math.max(0, this.ride - 0.001) - this.pace) * Math.min(1, dt * 2.2);
    this.backS += (this.back - this.backS) * Math.min(1, dt * 3.5); this.highS += (this.high - this.highS) * Math.min(1, dt * 3.5);
    let view = this.easedView;
    if (this.rideK > 0.002) { const C = RIDE.cam, k = this.rideK; view = Object.assign(this.rideView, view); view.dist += (C.back + this.backS + C.backV * this.pace) * k; view.up += (C.up + this.highS + C.upV * this.pace) * k; view.shoulder *= 1 - 0.75 * k; }
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const tgt = _pivot.copy(target).add(this.shift);
    // smooth the pivot height so snapping up steps / onto ramps doesn't jolt the camera (jumps still read)
    if (this.pivotY === null || Math.abs(tgt.y - this.pivotY) > 3) this.pivotY = tgt.y;
    else this.pivotY += (tgt.y - this.pivotY) * Math.min(1, dt * 14);
    tgt.y = this.pivotY;
    if (downed) tgt.y -= 0.9;
    cameraPose(tgt, yaw, pitch, this.aimBlend * (1 - 0.55 * this.rideK), _desired, _dir, this.shoulderS, view);
    cameraPivot(tgt, yaw, this.aimBlend, _pivot, this.shoulderS, view);
    // collision pull-in (sphere-ish: test a few rays)
    const toCam = _desired.clone().sub(_pivot);
    const full = toCam.length();
    toCam.divideScalar(full);
    let allowed = full;
    const h = this.collision.raycast(_pivot.x, _pivot.y, _pivot.z, toCam.x, toCam.y, toCam.z, full + 0.3, _hit as any, true);
    if (h && h.tag !== 'ground') allowed = Math.max(0.35, h.dist - 0.3);
    for (const b of this.blocks) allowed = Math.min(allowed, Math.max(0.35, rayBlock(b, _pivot, toCam, 0.22)));
    this.focus.set(tgt.x, tgt.y + (downed ? 0.6 : 1.45), tgt.z);
    // ease out, snap in
    if (allowed < this.dist) this.dist = allowed;
    else this.dist += (allowed - this.dist) * Math.min(1, dt * 5);
    this.dist = Math.min(this.dist, full);
    this.camera.position.copy(_pivot).addScaledVector(toCam, this.dist);
    // a wall the view runs along is never hit head-on, yet cuts the near plane (its corners are 0.22 m out): keep clear of it
    _side.set(Math.cos(yaw), 0, -Math.sin(yaw));
    for (const [v, m] of [[_side, 0.24], [_up, 0.16]] as const) for (const sg of [1, -1]) {
      const c = this.camera.position, q = this.collision.raycast(c.x, c.y, c.z, v.x * sg, v.y * sg, v.z * sg, m, _hit as any, true);
      if (q && q.tag !== 'ground') c.addScaledVector(v, -sg * (m - q.dist));
    }
    const low = this.collision.baseAt(this.camera.position.x, this.camera.position.z) + 0.3;
    if (this.camera.position.y < low) this.camera.position.y = low;
    // shake
    if (this.shake > 0.001) {
      const s = this.shake * this.shake * 0.08;
      this.camera.position.x += Math.sin(this.t * 61) * s;
      this.camera.position.y += Math.sin(this.t * 47 + 1) * s;
    }
    let pj = 0, rj = 0;
    if (this.rideK > 0.002) {
      this.tiltS += (this.tilt - this.tiltS) * Math.min(1, dt * 5); this.roughS += (this.rough - this.roughS) * Math.min(1, dt * 9);
      const n = this.roughS * this.rideK, t = this.t;
      pj = n * (Math.sin(t * 71) * 0.6 + Math.sin(t * 43 + 2) * 0.4); rj = n * 0.8 * Math.sin(t * 57 + 1) - this.tiltS * RIDE.cam.tilt * this.rideK;
      this.camera.position.y += n * 1.2 * Math.sin(t * 64 + 0.5);
    } else this.tiltS = this.roughS = 0;
    this.camera.rotation.set(pitch + pj, yaw, rj, 'YXZ');
    forwardFromYawPitch(yaw, pitch, _dir);
    this.offAlong = _desired.subVectors(this.camera.position, target).dot(_dir);
    this.offRest.copy(_desired).addScaledVector(_dir, -this.offAlong).applyAxisAngle(_up, -yaw);
    const fov = this.baseFov * THREE.MathUtils.lerp(1, 0.72, this.aimBlend) + (sprinting ? 5 : 0) + RIDE.cam.fov * this.pace * this.rideK;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * The last update()'s camera offset re-applied to a target at `pos` with a new yaw/pitch: where the camera will
   * sit next frame if the rig state doesn't change. A yaw change is carried exactly. The orbit distance lies along
   * the view ray, so a pitch change moves the result off the view ray by only about
   * (camera height above target) * sin(pitch) * dPitch.
   * NaN before the first update().
   */
  aimOrigin(pos: THREE.Vector3, yaw: number, pitch: number, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.offRest).applyAxisAngle(_up, yaw).addScaledVector(forwardFromYawPitch(yaw, pitch, _dir), this.offAlong).add(pos);
  }
}
