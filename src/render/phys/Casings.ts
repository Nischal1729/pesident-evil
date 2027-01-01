import * as THREE from 'three';
import type { StaticCollision } from '../../sim/Collision';
import { CN, CTAG, SolidSet, isStair, TQ } from './solids';
import { hyp } from './hyp';

/**
 * Spent cases: they fly out of the breech, ring on the floor, roll on and lie there until they fade. Each is a short rod;
 * once it has lost its bounce it lies on its side and rolls across its length only, turning a little because it tapers.
 */

export type CaseKind = 'small' | 'rifle' | 'hull';
/** half length and radius (m): 9 mm, 5.56 mm, 12 gauge, each a hair over life size so that it can be seen from behind the shoulder */
const SIZE: Record<CaseKind, [number, number]> = { small: [0.011, 0.0056], rifle: [0.0245, 0.0054], hull: [0.031, 0.0105] };
const KINDS: CaseKind[] = ['small', 'rifle', 'hull'];

interface Case {
  on: boolean; kind: number; slot: number; set: number;
  x: number; y: number; z: number; ox: number; oy: number; oz: number; vx: number; vy: number; vz: number;
  /** the rod's direction, the turn about it, and the tumble (axis times speed) */
  ax: number; ay: number; az: number; roll: number; wx: number; wy: number; wz: number; wr: number;
  state: 0 | 1 | 2; /** flying, rolling, still */
  nx: number; ny: number; nz: number; t: number; life: number; hits: number;
}

const H = 1 / 90;
const _m = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();

function caseGeometry(kind: CaseKind): THREE.BufferGeometry {
  const [h, r] = SIZE[kind];
  const pts: [number, number][] = kind === 'hull'
    ? [[0, -h], [r * 1.06, -h], [r * 1.06, -h * 0.93], [r * 0.98, -h * 0.9], [r * 0.98, -h * 0.42], [r, -h * 0.4], [r, h * 0.98], [r * 0.84, h], [r * 0.8, h * 0.9], [0, h * 0.2]]
    : kind === 'rifle' ? [[0, -h], [r, -h], [r, -h * 0.94], [r * 0.84, -h * 0.9], [r, -h * 0.84], [r * 0.95, h * 0.44], [r * 0.66, h * 0.62], [r * 0.65, h], [r * 0.5, h], [0, h * 0.5]]
      : [[0, -h], [r, -h], [r, -h * 0.86], [r * 0.84, -h * 0.78], [r, -h * 0.66], [r * 0.95, h], [r * 0.78, h], [r * 0.74, -h * 0.3], [0, -h * 0.35]];
  const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), kind === 'hull' ? 10 : 8);
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), inside = hyp(p.getX(i), p.getZ(i)) < r * 0.82 && y > -h * 0.9;
    const col = kind === 'hull' ? (y < -h * 0.41 ? [0.7, 0.5, 0.2] : inside ? [0.05, 0.03, 0.03] : [0.42, 0.035, 0.03]) : inside ? [0.1, 0.07, 0.04] : [0.95, 0.64, 0.24];
    c.set(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('uv');
  return g;
}

export class Casings {
  readonly group = new THREE.Group();
  private meshes: THREE.InstancedMesh[] = [];
  private list: Case[] = [];
  private sets: SolidSet[] = [];
  private setT: number[] = [0, 0, 0, 0];
  private head = 0;
  private live = 0;
  private acc = 0;
  private now = 0;
  private dirty = [false, false, false];
  /** it touched down: how hard (m/s) */
  onHit: ((x: number, y: number, z: number, v: number, kind: CaseKind) => void) | null = null;

  constructor(private cap: number, col: StaticCollision) {
    this.group.name = 'casings';
    const brass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.55 });
    const shell = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2 });
    brass.name = 'casing'; shell.name = 'casing-hull';
    for (const k of KINDS) {
      const m = new THREE.InstancedMesh(caseGeometry(k), k === 'hull' ? shell : brass, cap);
      m.name = `casing:${k}`; m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.meshes.push(m); this.group.add(m);
    }
    for (let i = 0; i < 4; i++) this.sets.push(new SolidSet(col));
  }

  setCollision(col: StaticCollision): void { this.sets = this.sets.map(() => new SolidSet(col)); this.clear(); }

  prewarm(on: boolean): void {
    for (const m of this.meshes) { m.count = on ? 1 : 0; m.visible = on; if (on) { m.setMatrixAt(0, _m.makeTranslation(0, -1000, 0)); m.instanceMatrix.needsUpdate = true; } }
  }

  clear(): void { this.list.length = 0; this.live = this.head = 0; for (const m of this.meshes) { m.count = 0; m.visible = false; } }

  /** (dx, dz): along the barrel */
  spawn(kind: CaseKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, dx: number, dz: number): void {
    const k = KINDS.indexOf(kind);
    let c = this.list[this.head];
    if (!c) this.list[this.head] = c = {} as Case;
    this.head = (this.head + 1) % this.cap;
    // solids near the shooter, shared by all cases that fall there
    let s = 0;
    for (let i = 0; i < 4; i++) { if (this.sets[i].holds(x, y, z, 0.6)) { s = i; break; } if (this.setT[i] < this.setT[s]) s = i; }
    this.setT[s] = this.now;
    const r = Math.random;
    Object.assign(c, {
      on: true, kind: k, set: s, slot: 0, x, y, z, ox: x, oy: y, oz: z, vx, vy, vz, ax: dx, ay: 0, az: dz, roll: 0,
      wx: (r() - 0.5) * 24, wy: (r() - 0.5) * 60, wz: (r() - 0.5) * 24, wr: 0, state: 0, nx: 0, ny: 1, nz: 0, t: 0, life: 14 + r() * 8, hits: 0,
    } satisfies Case);
  }

  update(dt: number): void {
    this.now += dt;
    const n = this.list.length;
    if (!n) return;
    this.acc = Math.min(this.acc + dt, 0.05);
    const steps = Math.floor(this.acc / H);
    this.acc -= steps * H;
    let any = false;
    for (let i = 0; i < n; i++) {
      const c = this.list[i];
      if (!c.on) continue;
      c.t += dt;
      if (c.t > c.life) { c.on = false; any = true; continue; }
      if (c.state === 2) { if (c.t > c.life - 1) any = true; continue; }
      any = true;
      for (let k = 0; k < steps; k++) this.step(c);
    }
    if (any || this.dirty[0]) this.write();
    this.dirty[0] = any;
  }

  private step(c: Case): void {
    const [h, r] = SIZE[KINDS[c.kind]], S = this.sets[c.set];
    c.ox = c.x; c.oy = c.y; c.oz = c.z;
    c.vy -= 9.8 * H;
    c.x += c.vx * H; c.y += c.vy * H; c.z += c.vz * H;
    if (c.y < -20) { c.on = false; return; }
    S.cover(c.x, c.y, c.z, 0.35, 2);
    // flying it reaches as far down as its slant lets it
    TQ[0] = c.x; TQ[1] = c.y; TQ[2] = c.z; TQ[3] = c.state ? r : r + h * 0.8 * Math.abs(c.ay); TQ[4] = c.ox; TQ[5] = c.oy; TQ[6] = c.oz;
    const n = S.touch();
    let floor = false;
    for (let i = 0; i < n; i++) {
      let nx = CN[i * 4], ny = CN[i * 4 + 1], nz = CN[i * 4 + 2]; const d = CN[i * 4 + 3];
      c.x += nx * d; c.y += ny * d; c.z += nz * d;
      const step = isStair(CTAG[i]);
      if (step && ny > 0.6) { nx = nz = 0; ny = 1; } // it lands on treads
      const vn = c.vx * nx + c.vy * ny + c.vz * nz;
      if (ny > 0.6) { floor = true; c.nx = nx; c.ny = ny; c.nz = nz; }
      if (vn >= 0) continue;
      const hard = -vn > 0.45;
      const e = hard ? 0.3 + Math.random() * 0.22 : 0, keep = c.state ? 1 : 0.72;
      c.vx = (c.vx - nx * vn) * keep - nx * vn * e; c.vy = (c.vy - ny * vn) * keep - ny * vn * e; c.vz = (c.vz - nz * vn) * keep - nz * vn * e;
      if (hard) {
        if (c.hits++ < 3) this.onHit?.(c.x, c.y, c.z, -vn, KINDS[c.kind]);
        // an end strikes first: it is thrown round
        const k = -vn * 9; c.wx = (Math.random() - 0.5) * k; c.wz = (Math.random() - 0.5) * k; c.wy = (Math.random() - 0.5) * k * 2.4;
        if (c.state) c.state = 0;
      } else if (ny > 0.6) {
        if (c.state === 0) { c.state = 1; c.wr = 0; }
      } else if (c.state === 1) { c.vx *= 0.4; c.vz *= 0.4; }
    }
    if (c.state === 1 && !floor) { if (c.vy < -0.6) c.state = 0; }
    if (c.state === 0) {
      const w = hyp(c.wx, c.wy, c.wz);
      if (w > 0.01) turn(c, c.wx / w, c.wy / w, c.wz / w, w * H);
      return;
    }
    // on its side: the long axis settles into the floor's plane
    let t = c.ax * c.nx + c.ay * c.ny + c.az * c.nz;
    const q = t * (1 - Math.exp(-28 * H));
    c.ax -= c.nx * q; c.ay -= c.ny * q; c.az -= c.nz * q;
    let l = 1 / (hyp(c.ax, c.ay, c.az) || 1); c.ax *= l; c.ay *= l; c.az *= l;
    const va = c.vx * c.ax + c.vy * c.ay + c.vz * c.az; // along it: it slides and stops
    let px = c.vx - c.ax * va, py = c.vy - c.ay * va, pz = c.vz - c.az * va; // across it: it rolls
    const vp = hyp(px, py, pz), sl = Math.max(0, 1 - (4.2 * H) / (Math.abs(va) || 1e-6)), ro = Math.max(0, 1 - (0.75 * H) / (vp || 1e-6));
    px *= ro; py *= ro; pz *= ro;
    c.vx = px + c.ax * va * sl; c.vy = py + c.ay * va * sl; c.vz = pz + c.az * va * sl;
    // which way it rolls: the tapered end goes round the other
    const s = Math.sign((c.ay * c.nz - c.az * c.ny) * px + (c.az * c.nx - c.ax * c.nz) * py + (c.ax * c.ny - c.ay * c.nx) * pz);
    c.wr = (-s * vp * ro) / r; c.roll += c.wr * H;
    c.wy *= 1 - 5 * H;
    turn(c, c.nx, c.ny, c.nz, (c.wy * 0.5 + s * vp * (c.kind === 2 ? 0.4 : 1.6)) * H);
    t = hyp(c.vx, c.vy, c.vz);
    if (floor && t < 0.07 && Math.abs(c.wy) < 0.8) { c.state = 2; c.vx = c.vy = c.vz = 0; }
  }

  private write(): void {
    const count = [0, 0, 0];
    for (const c of this.list) {
      if (!c.on) continue;
      const m = this.meshes[c.kind], k = Math.min(1, (c.life - c.t) * 1.2);
      _y.set(c.ax, c.ay, c.az);
      _x.set(c.nx, c.ny, c.nz); if (Math.abs(_x.dot(_y)) > 0.9) _x.set(1, 0, 0);
      _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z);
      const co = Math.cos(c.roll) * k, si = Math.sin(c.roll) * k, e = m.instanceMatrix.array as Float32Array, o = count[c.kind]++ * 16;
      e[o] = _x.x * co + _z.x * si; e[o + 1] = _x.y * co + _z.y * si; e[o + 2] = _x.z * co + _z.z * si; e[o + 3] = 0;
      e[o + 4] = _y.x * k; e[o + 5] = _y.y * k; e[o + 6] = _y.z * k; e[o + 7] = 0;
      e[o + 8] = _z.x * co - _x.x * si; e[o + 9] = _z.y * co - _x.y * si; e[o + 10] = _z.z * co - _x.z * si; e[o + 11] = 0;
      e[o + 12] = c.x; e[o + 13] = c.y; e[o + 14] = c.z; e[o + 15] = 1;
    }
    this.live = 0;
    for (let i = 0; i < 3; i++) {
      const m = this.meshes[i]; this.live += count[i];
      m.count = count[i]; m.visible = count[i] > 0;
      if (count[i]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, count[i] * 16); m.instanceMatrix.needsUpdate = true; }
    }
  }
}

/** Turn the rod about a unit axis. */
function turn(c: Case, x: number, y: number, z: number, a: number): void {
  const co = Math.cos(a), s = Math.sin(a), d = (c.ax * x + c.ay * y + c.az * z) * (1 - co);
  const ax = c.ax * co + (y * c.az - z * c.ay) * s + x * d, ay = c.ay * co + (z * c.ax - x * c.az) * s + y * d, az = c.az * co + (x * c.ay - y * c.ax) * s + z * d;
  const l = 1 / (hyp(ax, ay, az) || 1);
  c.ax = ax * l; c.ay = ay * l; c.az = az * l;
}
