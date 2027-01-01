import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clicker, goalGeometry, goalScreen } from './furniture/goals';
import { furnitureGeometry } from './furniture/kit';
import { RIDE_THINGS, rideThing } from './rideThings';
import { furnitureMaterial, furnitureMaterialLit } from './furniture/material';
import { loadKit, sharedMaterials, type Kit, type KitPart, type SharedMats } from './dressing/kit';

/**
 * Interactive props of the campaign (docs/DESIGN.md "Objective props"): real size, origin on the floor, front +Z.
 * The models come from public/models/props/kit_obj.glb (tools/props/kit_obj.py). No real lights: lamps, signs and screens
 * are self-lit faces, plus an additive pool of light on the floor.
 *
 *     const gen = createObjectiveProp('generator');     // usable at once; the model appears when the kit has loaded
 *     scene.add(gen.object); gen.object.position.set(x, floorY, z);
 *     gen.setState?.('busy', 0.4);                      // on every change (p = progress of 'busy', 0…1)
 *     gen.update?.(dt);                                 // every frame while it is near
 *
 * The first setState() snaps (late joiners see an opened door open); later ones animate in update().
 * States: off = no power / not available, ready = can be used, busy = in progress, done = finished (doors: open).
 * Doors are 2.2 m wide and 2.4 m tall: set `object.scale.x = opening / 2.2`.
 */
export type ObjectiveState = 'off' | 'ready' | 'busy' | 'done';
export interface ObjectiveProp {
  object: THREE.Object3D;
  setState?(s: ObjectiveState, p: number): void;
  update?(dt: number): void;
}
export const OBJECTIVE_KINDS = [
  'generator', 'fuel_can', 'battery', 'breaker', 'centrifuge', 'sample_case', 'id_card', 'av_desk', 'radio', 'workbench',
  'perk_coffee', 'perk_dosa', 'perk_chai', 'perk_noodles', 'perk_bajji', 'lost_found', 'note', 'scrap_box', 'ammo_box', 'tulsi',
  'medkit', 'door_metal', 'door_barricade', 'door_chained', 'bus_toolbox', 'siren', 'supply_drop', 'bell', 'booth_door', 'can_crate', 'vest_rail', 'squad_locker', 'clicker', 'petrol_drum', 'plug_box', 'helmet_key',
] as const;
export type ObjectiveKind = (typeof OBJECTIVE_KINDS)[number];

let ready: { kit: Kit; mats: SharedMats } | null = null;
let dress: Kit | null = null, room: Kit | null = null;
let loading: Promise<void> | null = null;
/** Load the models (buildProps does this during the loading screen). */
export function initObjectiveProps(assets: Assets): Promise<void> {
  loading ??= Promise.all([loadKit(assets, 'obj'), sharedMaterials(assets), loadKit(assets, 'dress'), loadKit(assets, 'room')]).then(([kit, mats, d, r]) => { if (kit) ready = { kit, mats }; dress = d; room = r; });
  return loading;
}

interface Lamp { set(v: number): void; color(c: number): void }
interface Rig {
  t: number; dt: number; state: ObjectiveState; p: number;
  /** 0…1, eased towards 1 while `state` is done (or towards the given target with ease()) */
  ease(key: string, target: number, speed: number): number;
  part(name: string): THREE.Object3D;
  lamp(name: string): Lamp;
  /** floor pool of light and light falling on the prop itself, 0…1 */
  glow(v: number): void;
  /** the whole model, for shaking */
  body: THREE.Object3D;
}
type Behaviour = (r: Rig) => void;

const RED = 0xff2a14, AMBER = 0xffa21a, GREEN = 0x37ff5a, TEAL = 0x2bffd8, WARM = 0xffc070;
const NO = new THREE.Object3D();
const NOLAMP: Lamp = { set() {}, color() {} };
const wave = (t: number, hz: number) => 0.5 + 0.5 * Math.sin(t * hz * Math.PI * 2);
const blink = (t: number, hz: number) => (wave(t, hz) > 0.5 ? 1 : 0);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const shake = (r: Rig, a: number, hz = 31) => { r.body.position.set(Math.sin(r.t * hz * 6.1) * a, Math.abs(Math.sin(r.t * hz * 4.7)) * a, Math.sin(r.t * hz * 5.3 + 1) * a); };

const lid = (name: string, angle: number): Behaviour => (r) => {
  const o = r.ease('lid', r.state === 'done' ? 1 : r.state === 'busy' ? r.p : 0, 3.5);
  r.part(name).rotation.x = angle * smooth(o);
};
const perk = (front?: string): Behaviour => (r) => {
  const on = r.ease('on', r.state === 'off' ? 0 : 1, 2.5);
  // a tube that is just catching stutters
  const fl = on > 0.02 && on < 0.98 ? (hash(Math.floor(r.t * 22)) > 0.45 ? 1 : 0.15) : 1;
  const b = on * fl * (r.state === 'busy' ? 0.85 + 0.3 * wave(r.t, 5) : 1);
  r.lamp('sign').set(0.03 + 1.15 * b);
  r.lamp('bulbs').set(0.05 + 2.6 * b);
  if (front) r.lamp(front).set(0.03 + 1.0 * b);
  r.glow(0.55 * b);
  if (r.state === 'busy') shake(r, 0.0022, 17); else r.body.position.set(0, 0, 0);
};

const BEHAVE: Partial<Record<ObjectiveKind, Behaviour>> = {
  generator(r) {
    const run = r.ease('run', r.state === 'done' ? 1 : r.state === 'busy' ? 0.15 + 0.6 * r.p : 0, r.state === 'done' ? 0.6 : 0.9);
    r.part('fan').rotation.x += r.dt * run * 34;
    const cough = r.state === 'busy' ? (hash(Math.floor(r.t * 9)) > 0.4 ? 1 : 0.25) : 1;
    shake(r, run * cough * (r.state === 'busy' ? 0.0045 : 0.0016), 29);
    r.lamp('red').set(r.state === 'off' ? 2.4 : 0.04);
    r.lamp('amber').set(r.state === 'ready' ? 2.4 * wave(r.t, 0.8) : r.state === 'busy' ? 2.4 * blink(r.t, 4) : 0.04);
    r.lamp('green').set(r.state === 'done' ? 2.4 : 0.04);
    r.lamp('beacon').set(r.state === 'done' ? 0.4 + 3.2 * wave(r.t, 1.1) ** 3 : 0.05);
    r.lamp('screen_panel').set(r.state === 'off' ? 0.10 : r.state === 'busy' ? 0.35 + 0.5 * cough : 0.9);
    r.part('needle').rotation.z = 2.1 - 3.4 * clamp01(run * 0.8 + (r.state === 'busy' ? 0.05 * Math.sin(r.t * 13) : 0));
    r.glow(run * 0.35);
  },
  breaker(r) {
    const up = r.ease('up', r.state === 'done' ? 1 : r.state === 'busy' ? r.p : 0, 5);
    r.part('lever').rotation.z = 2.5 * (1 - smooth(up));
    const c = r.state === 'done' ? GREEN : r.state === 'busy' ? AMBER : RED;
    for (const [i, n] of ['p1', 'p2', 'p3'].entries()) {
      const l = r.lamp(n);
      l.color(c);
      l.set(r.state === 'off' ? 0.7 : r.state === 'busy' ? 2.6 * blink(r.t + i * 0.09, 4) : r.state === 'ready' ? 2.4 * (0.4 + 0.6 * wave(r.t, 0.9)) : 2.4);
    }
    r.glow(r.state === 'done' ? 0.18 : 0.1);
  },
  siren(r) {
    const s = r.ease('spin', r.state === 'done' ? 1 : r.state === 'busy' ? 0.2 + 0.6 * r.p : 0, 0.5);
    r.part('head').rotation.y += r.dt * s * 5.5;
    r.part('button').position.z = r.state === 'busy' || r.state === 'done' ? -0.012 : 0;
    r.lamp('beacon').set(s > 0.02 ? 0.3 + 5 * wave(r.t, 1.6) ** 4 : 0.04);
    r.lamp('green').set(r.state === 'off' ? 0.03 : r.state === 'ready' ? 2.2 * wave(r.t, 0.9) : 2.2);
    r.glow(s * 0.5 * wave(r.t, 1.6) ** 4);
  },
  /** p strikes the bell BELL_STRIKES times over a 'busy'; each blow kicks the disc, 'done' is the last long blow dying away. */
  bell(r) {
    const disc = r.part('disc'), mallet = r.part('mallet'), u = disc.userData as { amp?: number; hit?: number; was?: ObjectiveState; ph?: number };
    const beat = r.p * BELL_STRIKES, hit = r.state === 'busy' ? Math.floor(beat + 0.02) : 0;
    if (r.state === 'busy' && hit > (u.hit ?? 0)) { u.amp = 1; u.ph = 0; }
    if (r.state === 'done' && u.was && u.was !== 'done') { u.amp = 1; u.ph = 0; }
    if (r.state === 'ready' || r.state === 'off') u.amp = Math.min(u.amp ?? 0, 0.25);
    u.hit = hit; u.was = r.state;
    const a = (u.amp = (u.amp ?? 0) * Math.exp(-r.dt * (r.state === 'busy' ? 0.55 : 0.42)));
    const ph = (u.ph = (u.ph ?? 0) + r.dt);
    disc.rotation.set(-0.30 * a * Math.sin(ph * 4.1) - 0.012 * a * a * Math.sin(ph * 88), 0.16 * a * Math.sin(ph * 2.3), 0.02 * a * Math.sin(ph * 3.1));
    // the mallet leaves its hook, winds up and hits on every whole beat
    const held = smooth(r.ease('held', r.state === 'busy' ? 1 : 0, 4));
    const f = beat - Math.floor(beat), back = f < 0.12 ? f / 0.12 * 0.35 : f < 0.72 ? 0.35 + 0.65 * smooth((f - 0.12) / 0.6) : 1 - ((f - 0.72) / 0.28) ** 2;
    qTmp.copy(MALLET_HIT).multiply(qTurn.setFromAxisAngle(X_AXIS, -1.15 * back));
    mallet.quaternion.identity().slerp(qTmp, held);
    mallet.position.set(MALLET_GRIP[0] * held, MALLET_GRIP[1] * held, MALLET_GRIP[2] * held);
    const on = r.state === 'off' ? 0 : 1;
    r.lamp('bulb').set(0.04 + on * (4.5 + 3 * a));
    r.glow(on * (0.75 + 0.6 * a));
  },
  /** 'busy' knocks: three, then two. 'done' opens the leaf by 80 degrees. */
  booth_door(r) {
    const o = smooth(r.ease('open', r.state === 'done' ? 1 : 0, 0.75));
    let k = 0;
    if (r.state === 'busy') for (const at of KNOCKS) { const d = r.p - at; if (d >= 0 && d < 0.07) k = Math.max(k, 1 - d / 0.07); }
    r.part('leaf').rotation.y = -1.4 * o + 0.006 * k * Math.sin(r.t * 90);
    r.lamp('sign_onair').set(r.state === 'ready' || r.state === 'busy' ? 1.7 : 0.05);
    r.lamp('screen_window').set(r.state === 'off' ? 0.03 : 0.95 - 0.35 * k);
    r.lamp('seam').set(r.state === 'off' ? 0.02 : 0.55);
    r.glow(r.state === 'off' || r.state === 'done' ? 0 : 0.2);
  },
  centrifuge(r) {
    const open = r.ease('open', r.state === 'ready' || r.state === 'done' ? 1 : 0, 1.3);
    r.part('lid').rotation.x = -1.25 * smooth(open);
    const want = r.state === 'busy' ? clamp01(Math.min(r.p * 7, (1 - r.p) * 9 + 0.15)) : 0;
    const spin = r.ease('spin', want, 0.7);
    r.part('rotor').rotation.y += r.dt * spin * 60;
    shake(r, spin * 0.0011, 37);
    const st = r.lamp('status');
    st.color(r.state === 'done' ? GREEN : r.state === 'busy' ? AMBER : r.state === 'ready' ? TEAL : RED);
    st.set(r.state === 'off' ? 0.15 : r.state === 'busy' ? 2.4 * blink(r.t, 2) : 2.4);
    r.lamp('ring').set(r.state === 'done' ? 2.2 + 0.8 * wave(r.t, 0.7) : r.state === 'busy' ? 1.2 * wave(r.t, 2 + spin * 3) : r.state === 'ready' ? 0.9 : 0.02);
    r.lamp('screen_fuge').set(r.state === 'off' ? 0.02 : 1.1);
    r.glow(r.state === 'off' ? 0 : 0.14);
  },
  sample_case(r) {
    const o = r.ease('lid', r.state === 'ready' || r.state === 'busy' ? 1 : 0, 3);
    r.part('lid').rotation.x = -1.9 * smooth(o);
    r.lamp('vials').set(r.state === 'off' ? 0.1 : 0.7 + 1.1 * wave(r.t, 0.6));
    r.glow(o * 0.2);
  },
  lost_found(r) {
    const o = r.ease('lid', r.state === 'busy' ? 1 : r.state === 'done' ? 1 : 0, 2.4);
    r.part('lid').rotation.x = -1.75 * smooth(o);
    const on = r.state === 'off' ? 0 : 1;
    r.lamp('sign').set(0.04 + on * (1.05 + (r.state === 'busy' ? 0.5 * wave(r.t, 6) : 0)));
    r.lamp('bulbs').set(on ? 0.6 + 2.2 * wave(r.t, r.state === 'busy' ? 5 : 1.1) : 0.04);
    r.lamp('seam').set(on * (0.8 + 2.4 * wave(r.t, 0.55)) * (1 - smooth(o)));
    r.lamp('glow').set(on * (0.25 + o * (2.2 + 1.2 * wave(r.t, r.state === 'busy' ? 7 : 0.8))));
    if (r.state === 'busy') shake(r, 0.003, 13); else r.body.position.set(0, 0, 0);
    r.glow(on * (0.35 + 0.65 * o));
  },
  av_desk(r) {
    const on = r.ease('on', r.state === 'off' ? 0 : r.state === 'ready' ? 0.55 : 1, 2);
    const beat = r.state === 'off' ? 0 : 0.7 + 0.3 * hash(Math.floor(r.t * 14));
    r.lamp('screen_mix').set(0.02 + on * beat * 1.0);
    r.lamp('screen_wave').set(0.02 + on * 1.0);
    r.lamp('meter').set(0.03 + on * beat * 2.2);
    r.lamp('strip').set(0.02 + on * 1.4);
    r.lamp('sign_onair').set(r.state === 'done' ? 1.5 : r.state === 'busy' ? 0.1 + 1.4 * blink(r.t, 1.5) : 0.05);
    r.glow(on * 0.22);
  },
  radio(r) {
    const d = r.lamp('dial');
    d.color(r.state === 'done' ? GREEN : AMBER);
    d.set(r.state === 'off' ? 0.03 : r.state === 'busy' ? 0.4 + 2.4 * hash(Math.floor(r.t * 12)) : 1.8);
    r.glow(r.state === 'off' ? 0 : 0.12);
  },
  workbench(r) {
    const on = r.ease('on', r.state === 'off' ? 0 : 1, 4);
    r.lamp('bulb').set(0.05 + on * 4);
    r.glow(on * 0.4);
  },
  battery(r) { r.lamp('eye').set(r.state === 'off' ? 0.05 : r.state === 'ready' ? 0.6 + 2 * wave(r.t, 0.9) : 2.4); },
  tulsi(r) {
    const on = r.state === 'off' ? 0 : 1, f = 0.75 + 0.25 * Math.sin(r.t * 11) * Math.sin(r.t * 7.3);
    const l = r.lamp('flame');
    l.set(on * 5 * f);
    r.glow(on * 0.3 * f);
  },
  perk_coffee: perk(), perk_dosa: perk(), perk_chai: perk(), perk_bajji: perk(), perk_noodles: perk('screen_front'),
  ammo_box: lid('lid', -1.9), medkit: lid('lid', -1.85),
  supply_drop(r) {
    const o = r.ease('flap', r.state === 'done' ? 1 : 0, 2.2);
    const f = smooth(o) * 1.5;
    r.part('flap').rotation.x = f + (r.state === 'busy' ? 0.03 * r.p * Math.sin(r.t * 40) : 0) + (o > 0.9 && o < 1 ? -0.05 * Math.sin((o - 0.9) * 31) : 0);
    const flash = (r.t * 0.9) % 1 < 0.12 ? 1 : 0;
    r.lamp('strobe').set(r.state === 'ready' || r.state === 'busy' ? 0.2 + 9 * flash : 0.03);
    r.glow(r.state === 'ready' || r.state === 'busy' ? 0.7 * flash : 0);
  },
  door_metal(r) {
    const o = smooth(r.ease('open', r.state === 'done' ? 1 : 0, 0.9));
    const rat = r.state === 'busy' ? 0.02 * Math.sin(r.t * 47) * r.p : 0;
    r.part('left').rotation.y = 1.75 * o + Math.abs(rat);
    r.part('right').rotation.y = -1.75 * o - Math.abs(rat);
    r.lamp('red').set(r.state === 'done' ? 0.04 : r.state === 'busy' ? 2.6 * blink(r.t, 4) : 2.0);
    r.lamp('green').set(r.state === 'done' ? 2.2 : 0.04);
  },
  door_chained(r) {
    const f = r.ease('fall', r.state === 'done' ? 1 : 0, 2.4), o = smooth(r.ease('open', r.state === 'done' && f >= 1 ? 1 : 0, 0.85));
    const c = r.part('chain');
    c.position.set(0, 1.12 - 1.09 * f * f, 0.05 + 0.18 * f);
    c.rotation.set(-1.45 * f, 0.4 * f, 0.1 * f + (r.state === 'busy' ? 0.12 * Math.sin(r.t * 33) * r.p : 0));
    const k = 1 - 0.76 * o;
    for (const n of ['left', 'right']) { const g = r.part(n); g.scale.x = k; g.position.z = r.state === 'busy' ? 0.006 * Math.sin(r.t * 41) * r.p : 0; }
  },
  door_barricade(r) {
    const o = r.ease('open', r.state === 'done' ? 1 : 0, 0.75);
    PIECES.forEach((n, i) => {
      const g = r.part(n), b = (g.userData.base ??= g.position.clone()) as THREE.Vector3;
      const h1 = hash(i + 1), h2 = hash(i + 17), h3 = hash(i + 31), side = b.x === 0 ? (h1 > 0.5 ? 1 : -1) : Math.sign(b.x);
      // thrown out ballistically, comes to rest beside the opening
      const t = clamp01(o * 1.25 - h1 * 0.25), y0 = b.y, rest = 0.16 + h2 * 0.1;
      const y = Math.max(rest, y0 + (1.1 + h2) * t * 1.6 - 5.2 * t * t);
      const jig = r.state === 'busy' ? r.p * 0.02 : 0;
      g.position.set(b.x + side * (0.45 + 0.55 * h3) * smooth(t) + jig * Math.sin(r.t * 37 + i), y + jig * Math.abs(Math.sin(r.t * 29 + i * 2)), b.z + (h2 - 0.35) * 2.6 * smooth(t));
      const s = smooth(t);
      g.rotation.set((h1 - 0.5) * 2.4 * s, (h3 - 0.5) * 3 * s, side * -(0.6 + h2) * s);
    });
  },
};
const BELL_STRIKES = 6, KNOCKS = [0.08, 0.2, 0.32, 0.62, 0.74];
/** Mallet: grip offset from the hook, and the turn that puts its head flat on the middle of the disc. */
const X_AXIS = new THREE.Vector3(1, 0, 0), qTmp = new THREE.Quaternion(), qTurn = new THREE.Quaternion();
const MALLET_GRIP = [-0.13, -0.17, 0.28] as const;
const MALLET_HIT = (() => {
  const y = new THREE.Vector3(0.44 + MALLET_GRIP[0], 1.205 + MALLET_GRIP[1], 0.082 + MALLET_GRIP[2]).sub(new THREE.Vector3(0.01, 1.15, 0.078)).normalize(); // from the head up the handle
  const x = new THREE.Vector3().crossVectors(y, new THREE.Vector3(0, 0, 1)).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
})();
const PIECES = ['d1', 'd2', 'd3', 'd4', 'c1', 'c2', 'c3', 'c4', 'p1', 'p2', 'p3', 'p4'];
const LAMP_COLOR: Record<string, number> = { red: RED, amber: AMBER, green: GREEN, beacon: 0xff3a1a, eye: GREEN, vials: TEAL, ring: TEAL, bulbs: WARM, bulb: WARM, flame: 0xffa040, glow: 0xffd27a, seam: 0xffd27a, dial: AMBER, meter: GREEN, strip: 0x3aa0ff, strobe: 0xff5a2a,  status: RED, p1: RED, p2: RED, p3: RED };
/** Floor glow per kind: colour, size [x, z] m, offset towards the front. */
const GLOW: Partial<Record<ObjectiveKind, [number, number, number, number]>> = {
  generator: [0xffc27a, 3.4, 2.4, 0.9], breaker: [0xff8a5a, 1.8, 1.4, 0.7], siren: [0xff4a2a, 4.5, 4.5, 0], centrifuge: [0x4af0d8, 2.0, 1.6, 0.6], sample_case: [0x3affdc, 1.2, 1.0, 0.1],
  av_desk: [0x5aa8ff, 3.2, 2.2, 0.2], radio: [0xffb050, 1.6, 1.3, 0.4], workbench: [0xffc890, 3.0, 2.2, 0.4], tulsi: [0xffa860, 1.6, 1.4, 0.35], supply_drop: [0xff6a3a, 5, 5, 0.3], lost_found: [0xffcf7a, 3.4, 2.8, 0.7],
  bell: [0xffdcaa, 3.6, 2.8, 0.45], booth_door: [0xff8a70, 2.2, 1.6, 0.6],
  perk_coffee: [0xffc080, 3.0, 2.6, 0.7], perk_dosa: [0xffc850, 3.0, 2.6, 0.7], perk_chai: [0x90e8a0, 3.0, 2.6, 0.7], perk_noodles: [0x9a7aff, 2.8, 2.6, 0.8], perk_bajji: [0xff8a5a, 3.0, 2.6, 0.7],
};

class PropRig implements ObjectiveProp, Rig {
  object = new THREE.Group();
  body = new THREE.Group();
  t = Math.random() * 7;
  dt = 0;
  state: ObjectiveState = 'off';
  p = 0;
  private vals = new Map<string, number>();
  private parts = new Map<string, THREE.Object3D>();
  private lamps = new Map<string, Lamp>();
  private glowMat: THREE.MeshBasicMaterial | null = null;
  private litMat: THREE.MeshStandardMaterial | null = null;
  /** the same for parts from the furniture kit */
  private litFurn: THREE.MeshStandardMaterial | null = null;
  private snap = true;
  private touched = false;
  private built = false;
  private readonly behave: Behaviour | undefined;

  constructor(private kind: ObjectiveKind) {
    this.object.name = `objective:${kind}`;
    this.object.add(this.body);
    this.behave = BEHAVE[kind];
    if (ready) this.build(); else void loading?.then(() => { if (ready) this.build(); });
  }

  private build(): void {
    const { kit, mats } = ready!;
    const it = kit.items.get(this.kind);
    if (!it || this.built) return;
    this.built = true;
    const gl = GLOW[this.kind];
    if (gl) { // its own lamps also light the prop: albedo × lamp colour as emission
      this.litMat = kit.plain.clone();
      this.litMat.emissiveMap = this.litMat.map;
      this.litMat.emissive.set(gl[0]);
      this.litMat.emissiveIntensity = 0;
    }
    const own = goalGeometry(this.kind); // some have their plain parts from the furniture kit
    if (own && gl) { this.litFurn = furnitureMaterialLit(); this.litFurn.emissive.set(gl[0]); this.litFurn.emissiveIntensity = 0; }
    const mesh = (p: { geo: THREE.BufferGeometry; kind: KitPart['kind'] | 'furn' }, parent: THREE.Object3D) => {
      if (own && p.kind === 'atlas') return;
      const m = new THREE.Mesh(p.geo, p.kind === 'label' ? mats.label : p.kind === 'furn' ? this.litFurn ?? furnitureMaterial() : this.litMat ?? kit.plain);
      m.castShadow = p.kind === 'atlas' || p.kind === 'furn';
      m.receiveShadow = true;
      parent.add(m);
    };
    for (const p of it.parts) mesh(p, this.body);
    if (own) mesh({ geo: own.base, kind: 'furn' }, this.body);
    for (const mv of it.movers) {
      const g = new THREE.Group();
      g.name = mv.name;
      mv.pivot.decompose(g.position, g.quaternion, g.scale);
      for (const p of mv.parts) mesh(p, g);
      const mine = own?.parts.get(mv.name);
      if (mine) { mesh({ geo: mine, kind: 'furn' }, g); g.children[g.children.length - 1].position.copy(g.position).negate(); }
      // rotations are written on an inner group, so the pivot stays put
      const inner = new THREE.Group();
      while (g.children.length) inner.add(g.children[0]);
      g.add(inner);
      if (this.kind.startsWith('door_') && this.kind !== 'door_metal') { inner.position.copy(g.position); g.position.set(0, 0, 0); }
      this.body.add(g);
      this.parts.set(mv.name, inner);
    }
    if (this.kind === 'door_metal') { const s = this.parts.get('sign'), l = this.parts.get('left'); if (s?.parent && l) { s.parent.position.sub(l.parent!.position); l.add(s.parent); } }
    for (const l of it.lamps) {
      const printed = /^(sign|screen)/.test(l.name);
      const c = new THREE.Color(LAMP_COLOR[l.name] ?? 0xffffff);
      if (printed) {
        const m = mats.lit.clone();
        const to = goalScreen(this.kind), moved = to?.name === l.name ? l.geo.clone().translate(-to.from[0], -to.from[1], -to.from[2]).rotateX(to.rx).translate(...to.to) : l.geo;
        const q = new THREE.Mesh(moved, m), on = this.kind === 'booth_door' && l.name === 'screen_window' ? this.parts.get('leaf') : undefined;
        if (on) { q.position.copy(on.parent!.position).negate(); on.add(q); } else this.body.add(q);
        this.lamps.set(l.name, { set: (v) => { m.emissiveIntensity = v; }, color: () => {} });
      } else {
        const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide });
        let v = 1;
        this.body.add(new THREE.Mesh(own?.lamps.get(l.name) ?? l.geo, m));
        this.lamps.set(l.name, { set: (x) => { v = x; m.color.copy(c).multiplyScalar(Math.max(0.02, x)); }, color: (h) => { c.set(h); m.color.copy(c).multiplyScalar(Math.max(0.02, v)); } });
      }
    }
    const g = gl;
    if (g) {
      this.glowMat = mats.glow.clone();
      this.glowMat.vertexColors = false;
      this.glowMat.color.set(g[0]);
      const q = new THREE.Mesh(glowQuad(), this.glowMat);
      q.scale.set(g[1], 1, g[2]);
      q.position.set(0, 0.03, g[3]);
      q.renderOrder = 2;
      this.object.add(q);
    }
    this.object.userData.box = it.box.clone();
    this.behave?.(this);
  }

  ease(key: string, target: number, speed: number): number {
    let v = this.vals.get(key);
    if (v === undefined || this.snap) v = target;
    else v = v < target ? Math.min(target, v + speed * this.dt) : Math.max(target, v - speed * this.dt);
    this.vals.set(key, v);
    return v;
  }
  part(name: string): THREE.Object3D { return this.parts.get(name) ?? NO; }
  lamp(name: string): Lamp { return this.lamps.get(name) ?? NOLAMP; }
  glow(v: number): void { if (this.glowMat) this.glowMat.opacity = Math.min(1, v); for (const q of [this.litMat, this.litFurn]) if (q) q.emissiveIntensity = Math.min(1.6, v) * (this.kind === 'bell' ? 0.42 : 0.28); }

  setState(s: ObjectiveState, p: number): void {
    this.snap = !this.touched;
    this.touched = true;
    this.state = s;
    this.p = clamp01(p);
    if (this.built) { this.dt = 0; this.behave?.(this); }
    this.snap = false;
  }
  update(dt: number): void {
    if (!this.built || !this.behave) return;
    this.dt = Math.min(dt, 0.1);
    this.t += this.dt;
    this.snap = false;
    this.behave(this);
  }
}

let quad: THREE.BufferGeometry | null = null;
function glowQuad(): THREE.BufferGeometry {
  if (!quad) {
    const [x, y, w, h] = GLOW_UV;
    quad = new THREE.BufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5], 3));
    quad.setAttribute('uv', new THREE.Float32BufferAttribute([x, y + h, x + w, y + h, x + w, y, x, y], 2));
    quad.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
  }
  return quad;
}
import DECALS from './dressing/decals.json';
const GLOW_UV = (DECALS.glow as number[]).map((v) => v / 1024);

/** Everything under `g` that never moves on its own, as one mesh per material. */
function collapse(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), by = new Map<THREE.Material, THREE.BufferGeometry[]>(), m4 = new THREE.Matrix4();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld));
    if (m4.determinant() < 0) for (const a of Object.values(q.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const t = a.getComponent(i + 1, k); a.setComponent(i + 1, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, t); }
    by.set(m.material, [...(by.get(m.material) ?? []), q]);
  });
  const out = new THREE.Group();
  for (const [mat, list] of by) {
    const keep = Object.keys(list[0].attributes).filter((k) => list.every((q) => q.attributes[k]));
    for (const q of list) for (const k of Object.keys(q.attributes)) if (!keep.includes(k)) q.deleteAttribute(k);
    const geo = list.length > 1 ? mergeGeometries(list) : list[0];
    if (!geo) return g;
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; out.add(m);
  }
  return out;
}
/** Cartons of Smriti Plus, the top one open: made of the festival stall's own pieces. */
function canCrateProp(): ObjectiveProp {
  const object = new THREE.Group(), cans = new THREE.Group();
  const put = (item: string, to: THREE.Group, x: number, y: number, z: number, yaw: number, roll = 0) => {
    const it = dress?.items.get(item);
    if (!it || !ready) return;
    const g = new THREE.Group();
    for (const q of it.parts) { const m = new THREE.Mesh(q.geo, q.kind === 'label' ? ready.mats.label : dress!.plain); m.castShadow = m.receiveShadow = true; g.add(m); }
    g.position.set(x, y, z); g.rotation.set(0, yaw, roll, 'YXZ'); to.add(g);
  };
  put('carton', object, 0, 0, 0, 0.05); put('carton', object, 0.44, 0, 0.03, -0.12); put('carton_open', object, 0.05, 0.26, 0, -0.06);
  put('can', cans, -0.36, 0, 0.16, 0.4); put('can', cans, -0.3, 0, 0.3, 2); put('can', cans, 0.46, 0.26, 0.05, 1.1); put('can', cans, -0.2, 0.034, 0.42, 0.8, Math.PI / 2);
  const all = new THREE.Group(), loose = collapse(cans);
  all.add(collapse(object), loose);
  return { object: all, setState: (st) => { loose.visible = st !== 'done'; } };
}

/** One security vest on a hanger: two padded panels, shoulder straps, pouches, a name patch. Origin at the hanger's hook. */
let vestParts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] | null = null;
function vestModel(): THREE.Group {
  if (!vestParts) {
    const cloth = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.92 }), web = new THREE.MeshStandardMaterial({ color: 0x0f1319, roughness: 0.85 }), wire = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.9 });
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d')!; g.fillStyle = '#10151d'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#d8dce0'; g.font = '700 44px Barlow Condensed, Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SECURITY', 128, 35);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const patch = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    const o = new THREE.Shape(); // half a metre wide, neck and arm holes cut out of the outline
    o.moveTo(-0.24, -0.72); o.lineTo(0.24, -0.72); o.quadraticCurveTo(0.262, -0.55, 0.25, -0.42); o.quadraticCurveTo(0.17, -0.36, 0.175, -0.13); o.lineTo(0.085, -0.10); o.quadraticCurveTo(0.075, -0.24, 0, -0.245);
    o.quadraticCurveTo(-0.075, -0.24, -0.085, -0.10); o.lineTo(-0.175, -0.13); o.quadraticCurveTo(-0.17, -0.36, -0.25, -0.42); o.quadraticCurveTo(-0.262, -0.55, -0.24, -0.72);
    const panel = new THREE.ExtrudeGeometry(o, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3, curveSegments: 8 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => { const b = new THREE.BoxGeometry(w, h, d, 2, 2, 1); b.rotateY(ry); b.translate(x, y, z); return b; };
    const list: [THREE.BufferGeometry, THREE.Material][] = [[panel.clone().translate(0, 0, 0.045), cloth], [panel.clone().translate(0, 0, -0.075), cloth]];
    for (const x of [-0.13, 0.13]) list.push([box(0.085, 0.012, 0.15, x, -0.105, 0), web]);
    for (const x of [-0.245, 0.245]) for (const y of [-0.5, -0.62]) list.push([box(0.012, 0.045, 0.12, x, y, 0), web]);
    for (const [x, w] of [[-0.155, 0.1], [-0.04, 0.1], [0.11, 0.15]]) list.push([box(w, 0.13, 0.036, x, -0.61, 0.105), cloth], [box(w + 0.006, 0.05, 0.006, x, -0.565, 0.126), web]);
    for (const y of [-0.44, -0.48, -0.52]) list.push([box(0.42, 0.018, 0.006, 0, y, 0.084), web]);
    list.push([new THREE.PlaneGeometry(0.2, 0.05).translate(0, -0.33, 0.0845), patch]);
    list.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.16, -0.115], [-0.05, -0.06], [0, -0.045], [0.05, -0.06], [0.16, -0.115]].map(([x, y]) => new THREE.Vector3(x, y, 0))), 20, 0.004, 6), wire], [new THREE.TorusGeometry(0.02, 0.0035, 6, 14, Math.PI * 1.4).rotateZ(-0.6).translate(0, -0.022, 0), wire]);
    vestParts = list.map(([geo, mat]) => ({ geo, mat }));
  }
  const g = new THREE.Group();
  for (const q of vestParts) { const m = new THREE.Mesh(q.geo, q.mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}
/** A clothes rail on castors with the security office's vests. */
function vestRailProp(): ObjectiveProp {
  const object = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xa9afb5, roughness: 0.32, metalness: 0.9 }), rubber = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.8 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; object.add(m); };
  const W = 0.52, H = 1.52, up = new THREE.CylinderGeometry(0.013, 0.013, H - 0.08, 10), foot = new THREE.CylinderGeometry(0.013, 0.013, 0.5, 10).rotateX(Math.PI / 2), wheel = new THREE.CylinderGeometry(0.028, 0.028, 0.02, 14).rotateZ(Math.PI / 2);
  for (const x of [-W, W]) { add(up, steel, x, 0.06 + (H - 0.08) / 2, 0); add(foot, steel, x, 0.07, 0); for (const z of [-0.23, 0.23]) add(wheel, rubber, x, 0.028, z); }
  add(new THREE.CylinderGeometry(0.013, 0.013, W * 2 + 0.08, 10).rotateZ(Math.PI / 2), steel, 0, H, 0); add(new THREE.CylinderGeometry(0.009, 0.009, W * 2, 8).rotateZ(Math.PI / 2), steel, 0, 0.2, 0);
  // most hang sideways as on any rail, one is turned to the room
  for (const [x, yaw, tilt] of [[-0.40, 1.42, 0.02], [-0.27, 1.62, -0.03], [-0.13, 1.36, 0.02], [0.22, 0.16, 0]]) { const v = vestModel(); v.position.set(x, H + 0.012, 0); v.rotation.set(tilt, yaw, 0); object.add(v); }
  return { object: collapse(object) };
}
/** The security office's lockers, brought up here: riot kit in the open one. */
function squadLockerProp(): ObjectiveProp {
  const object = new THREE.Group(), it = room?.items.get('lockers');
  if (it && ready) for (const q of it.parts) { const m = new THREE.Mesh(q.geo, q.kind === 'label' ? ready.mats.label : room!.plain); m.castShadow = m.receiveShadow = true; object.add(m); }
  const v = vestModel(); v.position.set(0.305, 1.79, -0.02); v.scale.set(0.5, 0.9, 0.7); object.add(v);
  return { object: collapse(object) };
}

/** The remote for the slides, on the slanted top of the Opera House lectern (gjb/operaThings.ts) beside the speech. Origin 5 cm inside it, front to the seats. */
function clickerProp(): ObjectiveProp {
  const object = new THREE.Group(), lie = new THREE.Group(), body = new THREE.Mesh(furnitureGeometry(clicker), furnitureMaterial()), m = new THREE.MeshBasicMaterial(), led = new THREE.Mesh(new THREE.SphereGeometry(0.0016, 12, 8), m);
  body.castShadow = body.receiveShadow = true; led.position.set(0, 0.0164, 0.042); lie.add(body, led);
  lie.position.set(0.2, 0.0665 - 0.04 * 0.3, -0.04); lie.rotation.set(-Math.atan(0.3), 0.3, 0, 'XYZ'); object.add(lie);
  return { object, setState: (s) => { m.color.set(s === 'ready' ? GREEN : 0x2a0806).multiplyScalar(s === 'ready' ? 2.2 : 1); } };
}
export function createObjectiveProp(kind: ObjectiveKind | string): ObjectiveProp {
  if (kind === 'clicker') return clickerProp();
  if (kind in RIDE_THINGS) return { object: rideThing(kind) };
  if (kind === 'vest_rail') return vestRailProp();
  if (kind === 'squad_locker') return squadLockerProp();
  if (kind === 'can_crate') return canCrateProp();
  return new PropRig(kind as ObjectiveKind);
}
