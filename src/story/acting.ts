import * as THREE from 'three';
import { sample, type ClipSet } from '../render/chars/clips';
import { B, NALL, qframe, qmul, qrot, type Pose, type RigDef } from '../render/chars/rig';
import type { CastDef, Held } from '../sim/campaign/scenes';

/** What people in a scene do with their feet and hands: the ways they walk, the order of their gestures, the things they hold. */

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const soft = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t); };

/** Where somebody is `t` seconds into the shot. `gait`: 0 stands … 1 walks; `went`: metres so far. */
export interface Step { x: number; z: number; yaw: number; went: number; gait: number }
const _s: Step = { x: 0, z: 0, yaw: 0, went: 0, gait: 0 };
export function step(d: CastDef, t: number): Step {
  const way = d.path ?? (d.to ? [d.to] : []), o = _s;
  o.x = d.at[0]; o.z = d.at[2]; o.yaw = d.yaw ?? 0; o.went = 0; o.gait = 0;
  if (!way.length) return o;
  const P = [d.at, ...way], L: number[] = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
  const len = L[L.length - 1], v = d.speed ?? 1.3, tt = t - (d.go ?? 0), s = Math.min(len, Math.max(0, v * tt));
  const at = (q: number): [number, number] => { q = Math.min(len, Math.max(0, q)); let i = 1; while (i < P.length - 1 && q > L[i]) i++; const k = (q - L[i - 1]) / (L[i] - L[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][2] + (P[i][2] - P[i - 1][2]) * k]; };
  // bends are rounded: where one is, and where one looks, are means over a stretch of the way
  const r = P.length > 2 ? 0.45 : 0.05, a = at(s - r), b = at(s + r), m = at(s), dir = Math.atan2(b[0] - a[0], b[1] - a[1]);
  o.x = (a[0] + b[0] + 2 * m[0]) / 4; o.z = (a[1] + b[1] + 2 * m[1]) / 4; o.went = s;
  const on = d.go === undefined ? 1 : soft(tt / 0.45), off = d.run ? 1 : soft((len - s) / (v * 0.4) + 0.02);
  o.gait = s >= len ? 0 : on * off;
  const end = d.end ?? dir, away = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));
  o.yaw = d.go !== undefined && d.yaw !== undefined && tt < 0.6 ? d.yaw + away(dir - d.yaw) * soft(tt / 0.6) : s >= len || d.end !== undefined ? dir + away(end - dir) * soft((tt - (len - 0.3) / v) / 0.8) : dir;
  return o;
}

/** The gestures of `acts` one after the other, each blended in over the one before; `low`: only from the waist up (they walk). */
export function gestures(p: Pose, d: CastDef, t: number, clips: ClipSet, idle: string, w = 1, low = false): void {
  const A = d.acts!; let i = -1;
  while (i + 1 < A.length && t >= A[i + 1][0]) i++;
  const play = (k: number, w: number): void => {
    const a = A[k], c = clips.map.get(a?.[1] ?? idle) ?? clips.map.get(idle); if (!c) return;
    const at = a ? t - a[0] + (a[2] ?? (c.loop ? (d.t0 ?? 0) : 0)) : t + (d.t0 ?? 0);
    if (low) { sample(p, c, at, w, 0.895, B.Spine, B.RHand + 1); if (c.grip) for (const g of [0, 1]) p.grip[g] += (c.grip[g] - p.grip[g]) * w; } else sample(p, c, at, w, 0.895);
  };
  const k = i < 0 ? 1 : soft((t - A[i][0]) / (A[i][3] ?? 0.55));
  if (k < 1) play(i - 1, low ? w : 1);
  if (i >= 0) play(i, k * w); else if (!low) play(-1, 1);
}

/**
 * How a thing sits in a hand: its point `at` (in its own axes, metres) lies in the palm, its axis `f` along the fingers, `n` out of the
 * palm. `arm`: how the arm is bent for it while nothing else is being done with it: upper arm and forearm, radians.
 */
interface Hold { kit: 'dress' | 'room' | 'obj' | 'more' | 'made' | ''; item: string; at: [number, number, number]; f: [number, number, number]; n: [number, number, number]; grip: number; s?: number; deep: number; pl: number; arm?: [number, number, number, number, number, number] }
export const HOLDS: Record<Held, Hold> = {
  can: { kit: 'dress', item: 'can', at: [0, 0.06, 0], f: [1, 0, 0.1], n: [0, 0, 1], grip: 0.62, deep: 0.075, pl: 0.05, arm: [-0.35, 0, 0.1, -1.25, 0.2, 0] },
  label: { kit: 'made', item: 'labelcan', at: [0, 0.0, 0], f: [-1, 0, -0.1], n: [0, 0, 1], grip: 0.62, deep: 0.075, pl: 0.05, arm: [-0.72, 0.5, 0.12, -1.8, 0.35, 0] },
  bottle: { kit: 'more', item: 'bottle', at: [0, 0.038, -0.03], f: [1, 0, 0.1], n: [0, 1, 0], grip: 0.6, deep: 0.075, pl: 0.045, arm: [-0.3, 0, 0.1, -1.2, 0.2, 0] },
  phone: { kit: '', item: 'phone', at: [0, 0, 0], f: [0, 1, 0.15], n: [0, 0, 1], grip: 0.45, deep: 0.09, pl: 0.022 },
  card: { kit: 'obj', item: 'id_card', at: [0, 0, 0], f: [0, 1, 0], n: [0, 0, 1], grip: 0.5, deep: 0.13, pl: 0.02, arm: [-0.75, 0, 0.1, -1.15, 0.3, 0] },
  clipboard: { kit: 'room', item: 'clipboard', at: [0, 0, -0.13], f: [0.35, 0.1, 1], n: [0, 1, 0], grip: 0.35, deep: 0.09, pl: 0.03, arm: [-0.45, 0, 0.12, -1.35, 0.5, 0] },
  mic: { kit: '', item: 'mic', at: [0, 0, 0], f: [1, 0, 0.2], n: [0, 0, 1], grip: 0.75, deep: 0.08, pl: 0.035, arm: [-0.55, 0, 0.1, -2.05, 0.2, 0] },
};

const _q = new Float32Array(16), _v = new Float32Array(6), _y = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3();
/** Put the thing where the hand of a posed body is. (x, y, z), yaw and scale: where that body stands. */
export function carry(o: THREE.Object3D, what: Held, right: boolean, p: Pose, r: RigDef, x: number, y: number, z: number, yaw: number, scale: number): void {
  const H = HOLDS[what], J = r.J, b = right ? B.RHand : B.LHand, h = b * 3, m = (right ? B.RMiddle1 : B.LMiddle1) * 3, s = right ? 3 : 0;
  qframe(_q, 0, J[m] - J[h], J[m + 1] - J[h + 1], J[m + 2] - J[h + 2], r.palm[s], r.palm[s + 1], r.palm[s + 2]);
  qmul(_q, 4, p.D, b * 4, _q, 0);
  qframe(_q, 8, H.f[0], H.f[1], H.f[2], H.n[0], H.n[1], H.n[2]);
  _q[8] *= -1; _q[9] *= -1; _q[10] *= -1;
  qmul(_q, 12, _q, 4, _q, 8);
  qrot(_v, 0, _q, 4, H.deep, H.pl, 0);
  o.quaternion.set(_q[12], _q[13], _q[14], _q[15]);
  _p.set(...H.at).multiplyScalar(-(H.s ?? 1) / scale).applyQuaternion(o.quaternion).add(_up.set(p.P[h] + _v[0], p.P[h + 1] + _v[1], p.P[h + 2] + _v[2]));
  _up.set(0, 1, 0);
  const c = Math.cos(yaw), n = Math.sin(yaw);
  o.position.set(x + (c * _p.x + n * _p.z) * scale, y + _p.y * scale, z + (-n * _p.x + c * _p.z) * scale);
  o.quaternion.premultiply(_y.setFromAxisAngle(_up, yaw));
}
/** The arm that holds something and has nothing else to do. */
export function bendFor(p: Pose, what: Held, right: boolean, w = 1): void {
  const a = HOLDS[what].arm, g = right ? 1 : 0; p.grip[g] += (HOLDS[what].grip - p.grip[g]) * w; if (!a || w <= 0) return;
  const m = right ? 1 : -1;
  p.turn(right ? B.RArm : B.LArm, a[0] * w, a[1] * m * w, a[2] * m * w); p.turn(right ? B.RFore : B.LFore, a[3] * w, a[4] * m * w, a[5] * m * w);
}
void NALL;

/** Things without a model of their own. */
export function gadget(item: string): THREE.Object3D {
  const g = new THREE.Group(), mat = (c: number, rough: number, glow = 0, metal = 0): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: glow, emissiveIntensity: glow ? 1.1 : 0 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
  if (item === 'phone') {
    const s = new THREE.Shape(), w = 0.036, h = 0.076, r = 0.009;
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    add(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 5 }), mat(0x15171b, 0.35, 0, 0.4), 0, 0, -0.003);
    add(new THREE.PlaneGeometry(0.066, 0.142), mat(0x0b0d12, 0.12, 0x6f8fb8), 0, 0, 0.0046); // the screen: looks at its owner
    add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.0022, 14).rotateX(Math.PI / 2), mat(0x0a0a0c, 0.15, 0, 0.6), 0.022, 0.06, -0.0048);
  } else { // a hand microphone
    add(new THREE.CylinderGeometry(0.0135, 0.011, 0.15, 14), mat(0x17181b, 0.5), 0, -0.02, 0);
    add(new THREE.SphereGeometry(0.0235, 14, 10), mat(0x2a2c30, 0.75, 0, 0.5), 0, 0.072, 0);
  }
  return g;
}
