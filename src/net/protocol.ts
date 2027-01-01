import * as THREE from 'three';
import type { GameEvents } from '../core/Events';
import type { Look } from '../sim/actors';
import { WEAPONS, type WeaponId } from '../sim/weapons';
import type { RideReport, RideSnap } from '../sim/ride/net';
import type { Route } from './ice';
import type { Version } from './version';

/**
 * Co-op wire format. Two channels per peer:
 * - reliable (PeerJS data connection, raw): JSON control messages and batched game events;
 * - fast (a negotiated unordered RTCDataChannel with no retransmits): binary world snapshots (host → client, ~20 Hz)
 *   and binary player inputs (client → host, 30 Hz). A lost packet is simply superseded by the next one, so every
 *   one-shot action in an input travels as a wrapping press counter rather than a flag.
 */
export const PROTOCOL = 10;
export const MAX_PLAYERS = 10;

export interface Profile { name: string; look: Look }

export interface RosterEntry { peer: string; name: string; look: Look; host: boolean; /** how this player's link to the host is routed */ route?: Route }

export interface StartSurvivor { id: number; kind: 'player' | 'npc'; name: string; look: Look; voice: 'male' | 'female'; peer?: string }

/** Reliable-channel messages. */
export type CtrlMsg =
  | { t: 'hello'; v: number; ver?: Version; profile: Profile }
  | { t: 'roster'; players: RosterEntry[]; inGame: boolean }
  | { t: 'reject'; reason: string }
  | { t: 'start'; yourId: number; difficulty: number; maxZombies: number; mode: 'endless' | 'campaign'; survivors: StartSurvivor[] }
  | { t: 'join'; survivor: StartSurvivor }
  | { t: 'leave'; id: number }
  | { t: 'ev'; s: string[]; e: unknown[][] }
  /** changed parts of World.shared (all of it for someone who just joined): plain keys, and things by id (null = gone) */
  | { t: 'sh'; k: Record<string, unknown>; th: Record<string, unknown>; full?: boolean }
  /** client → host: what a driver's own computer has decided about the machine (ride/net.ts) */
  | { t: 'ride'; q: RideReport[] }
  | { t: 'ping'; c: number }
  | { t: 'pong'; c: number }
  | { t: 'rtt'; ms: Record<number, number> }
  /** to a player in the room: pass on the data of this peer, who cannot reach the host (Net.ts) */
  | { t: 'bridge'; to: string }
  | { t: 'end'; reason: string };

// ------------------------------------------------------------------------------------------------ events
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * One tick's events, without repeating field names: each distinct (type, fields) shape gets a signature
 * ("shot|shooterId,weapon,@origin,@end,hitSurface", '@' marking a Vector3) and every event is [signature index,
 * ...values]. Numbers go to cm (FX, sound and HUD positions). About a third of the plain JSON before compression.
 */
export class EventBatch {
  sigs: string[] = [];
  e: unknown[][] = [];
  private idx = new Map<string, number>();

  get size(): number { return this.e.length; }

  add(type: string, payload: object): void {
    let sig = type + '|';
    const row: unknown[] = [0];
    for (const [k, v] of Object.entries(payload)) {
      if (v && (v as THREE.Vector3).isVector3) { const q = v as THREE.Vector3; sig += '@' + k + ','; row.push([r2(q.x), r2(q.y), r2(q.z)]); }
      else { sig += k + ','; row.push(typeof v === 'number' ? r2(v) : v); }
    }
    let i = this.idx.get(sig);
    if (i === undefined) { i = this.sigs.length; this.sigs.push(sig); this.idx.set(sig, i); }
    row[0] = i;
    this.e.push(row);
  }

  message(): Extract<CtrlMsg, { t: 'ev' }> { return { t: 'ev', s: this.sigs, e: this.e }; }
}

/** Expand a received batch back into (type, payload) pairs with THREE.Vector3 fields. */
export function* decodeEvents(m: Extract<CtrlMsg, { t: 'ev' }>): Generator<[keyof GameEvents, GameEvents[keyof GameEvents]]> {
  const shapes = m.s.map((sig) => {
    const [type, fields] = sig.split('|');
    return { type: type as keyof GameEvents, keys: fields.split(',').filter(Boolean).map((k) => (k[0] === '@' ? { k: k.slice(1), v: true } : { k, v: false })) };
  });
  for (const row of m.e) {
    const sh = shapes[row[0] as number];
    if (!sh) continue;
    const out: Record<string, unknown> = {};
    sh.keys.forEach(({ k, v }, j) => {
      const val = row[j + 1];
      out[k] = v && Array.isArray(val) ? new THREE.Vector3(val[0], val[1], val[2]) : val;
    });
    yield [sh.type, out as unknown as GameEvents[keyof GameEvents]];
  }
}

// ------------------------------------------------------------------------------------------------ compression
/** Deflate (CompressionStream, where the browser has it): snapshots shrink ~40%, event batches ~70%. */
export const canCompress = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pipe(data: BufferSource | string, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(t)).arrayBuffer());
}

/** [type byte][deflated payload] */
export async function pack(type: number, data: BufferSource | string): Promise<ArrayBuffer> {
  const z = await pipe(data, new CompressionStream('deflate-raw'));
  const out = new Uint8Array(z.byteLength + 1);
  out[0] = type;
  out.set(z, 1);
  return out.buffer;
}

export async function unpack(buf: ArrayBuffer): Promise<Uint8Array> {
  return pipe(new Uint8Array(buf, 1), new DecompressionStream('deflate-raw'));
}

// ------------------------------------------------------------------------------------------------ binary helpers
export const MSG_SNAPSHOT = 1;
export const MSG_INPUT = 2;
/** a deflated snapshot (fast channel) */
export const MSG_SNAPSHOT_Z = 3;
/** a deflated event batch, JSON inside (reliable channel, in order with control messages) */
export const MSG_EVENTS_Z = 4;

const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const weaponIndex = (id: WeaponId | null) => (id ? WEAPON_IDS.indexOf(id) : 255);
export const weaponAt = (i: number): WeaponId | null => (i === 255 ? null : WEAPON_IDS[i] ?? null);

export const ZTYPES = ['walker', 'runner', 'brute', 'crawler', 'spitter', 'screamer', 'bloater', 'riot', 'proctor'] as const;
export const ZSTATES = ['chase', 'attack', 'gate', 'dead', 'stagger'] as const;
export const ZACTS = ['none', 'idle', 'wander', 'eat', 'sit', 'rise', 'scream', 'spit', 'slam', 'charge', 'stagger', 'write', 'answer', 'kneel', 'seat'] as const;
export const HAZARDS = ['acid', 'gas', 'fire'] as const;
export const PICKUPS = ['ammo', 'health', 'scrap'] as const;
export const DSTATES = ['intro', 'prep', 'active', 'gameover'] as const;

/** Growable little-endian writer. */
export class Writer {
  buf = new ArrayBuffer(4096);
  dv = new DataView(this.buf);
  o = 0;
  reset(): this { this.o = 0; return this; }
  private need(n: number): void {
    if (this.o + n <= this.buf.byteLength) return;
    const nb = new ArrayBuffer(Math.max(this.buf.byteLength * 2, this.o + n));
    new Uint8Array(nb).set(new Uint8Array(this.buf, 0, this.o));
    this.buf = nb;
    this.dv = new DataView(nb);
  }
  u8(v: number): void { this.need(1); this.dv.setUint8(this.o, v); this.o += 1; }
  i8(v: number): void { this.need(1); this.dv.setInt8(this.o, Math.max(-127, Math.min(127, Math.round(v)))); this.o += 1; }
  u16(v: number): void { this.need(2); this.dv.setUint16(this.o, Math.max(0, Math.min(65535, Math.round(v))), true); this.o += 2; }
  i16(v: number): void { this.need(2); this.dv.setInt16(this.o, Math.max(-32767, Math.min(32767, Math.round(v))), true); this.o += 2; }
  u32(v: number): void { this.need(4); this.dv.setUint32(this.o, v >>> 0, true); this.o += 4; }
  i32(v: number): void { this.need(4); this.dv.setInt32(this.o, Math.round(v), true); this.o += 4; }
  f32(v: number): void { this.need(4); this.dv.setFloat32(this.o, v, true); this.o += 4; }
  /** unit fraction 0..1 as a byte; 255 encodes "none" (-1) */
  frac(v: number): void { this.u8(v < 0 ? 255 : Math.min(254, Math.round(v * 254))); }
  /** seconds as 1/30 s steps, saturating at 8.5 s */
  secs(v: number): void { this.u8(Math.min(255, Math.max(0, v * 30))); }
  bytes(): ArrayBuffer { return this.buf.slice(0, this.o); }
}

export class Reader {
  dv: DataView;
  o = 0;
  constructor(buf: ArrayBuffer) { this.dv = new DataView(buf); }
  u8(): number { return this.dv.getUint8(this.o++); }
  i8(): number { return this.dv.getInt8(this.o++); }
  u16(): number { const v = this.dv.getUint16(this.o, true); this.o += 2; return v; }
  i16(): number { const v = this.dv.getInt16(this.o, true); this.o += 2; return v; }
  u32(): number { const v = this.dv.getUint32(this.o, true); this.o += 4; return v; }
  i32(): number { const v = this.dv.getInt32(this.o, true); this.o += 4; return v; }
  f32(): number { const v = this.dv.getFloat32(this.o, true); this.o += 4; return v; }
  frac(): number { const v = this.u8(); return v === 255 ? -1 : v / 254; }
  secs(): number { const v = this.u8(); return v >= 255 ? 99 : v / 30; }
}

/** Wrap an angle to (-π, π] for 16-bit transport. */
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ------------------------------------------------------------------------------------------------ two-wheelers
/** 33 bytes: in snapshots and in the packets of whoever drives one */
export function writeRide(w: Writer, q: RideSnap): void {
  w.u8(q.id);
  w.u8((q.on ? 1 : 0) | (q.kick ? 2 : 0) | (q.horn ? 4 : 0) | (q.locked ? 8 : 0) | (q.air ? 16 : 0) | (q.lie < 0 ? 32 : q.lie > 0 ? 64 : 0));
  w.f32(q.x); w.f32(q.y); w.f32(q.z); w.i16(wrapAngle(q.yaw) * 10000); w.i16(q.vx * 400); w.i16(q.vz * 400);
  w.i8(q.lean * 90); w.i8(q.pitch * 90); w.i8(q.steer * 120); w.i8(q.slip * 80); w.u8(q.throttle * 250); w.u8(q.brake * 250); w.u8(q.rpm * 250); w.u8(q.gear);
  w.u16(q.fuel * 50); w.u8(q.hp * 2.5); w.frac(Math.min(1, Math.max(0, q.grab)));
}
export function readRide(r: Reader): RideSnap {
  const id = r.u8(), f = r.u8(), x = r.f32(), y = r.f32(), z = r.f32(), yaw = r.i16() / 10000, vx = r.i16() / 400, vz = r.i16() / 400;
  const lean = r.i8() / 90, pitch = r.i8() / 90, steer = r.i8() / 120, slip = r.i8() / 80, throttle = r.u8() / 250, brake = r.u8() / 250, rpm = r.u8() / 250, gear = r.u8(), fuel = r.u16() / 50, hp = r.u8() / 2.5, grab = r.frac();
  return { id, x, y, z, yaw, vx, vz, lean, pitch, steer, slip, throttle, brake, rpm, gear, fuel, hp, grab, on: !!(f & 1), kick: !!(f & 2), horn: !!(f & 4), locked: !!(f & 8), air: !!(f & 16), lie: f & 32 ? -1 : f & 64 ? 1 : 0 };
}

// ------------------------------------------------------------------------------------------------ input packet
/** Wrapping press counters: the host applies (new − old) & 255 presses, so a lost packet loses nothing. */
export interface InputCounters { fire: number; reload: number; interact: number; melee: number; command: number; slot: number; scroll: number; jump: number; land: number; grenade: number; torch: number; heal: number; swap: number; shout: number; dodge: number }
export const newCounters = (): InputCounters => ({ fire: 0, reload: 0, interact: 0, melee: 0, command: 0, slot: 0, scroll: 0, jump: 0, land: 0, grenade: 0, torch: 0, heal: 0, swap: 0, dodge: 0, shout: 0 });

export interface InputPacket {
  seq: number;
  px: number; py: number; pz: number; vx: number; vy: number; vz: number; pyaw: number;
  yaw: number; pitch: number; camX: number; camY: number; camZ: number;
  moveX: number; moveZ: number;
  fire: boolean; aim: boolean; sprint: boolean; interact: boolean; grounded: boolean; climb: boolean; tumbling: boolean;
  /** the machine this player drives */
  ride: RideSnap | null;
  c: InputCounters;
  reloadAt: number; // reload progress at the last press of R, as the player saw it (-1 = none)
  slot: number; // last requested weapon slot
  scrollSum: number; // cumulative wheel steps (wrapping int8)
  fallTotal: number; // cumulative fall damage (wrapping u16)
  tele: number; // the host teleport this pose already reflects (wrapping u8): older poses must not undo a respawn
}

export function writeInput(w: Writer, p: InputPacket): ArrayBuffer {
  w.reset();
  w.u8(MSG_INPUT);
  w.u32(p.seq);
  for (const v of [p.px, p.py, p.pz, p.vx, p.vy, p.vz, p.pyaw, p.yaw, p.pitch, p.camX, p.camY, p.camZ]) w.f32(v);
  w.i8(p.moveX * 127); w.i8(p.moveZ * 127);
  w.u8((p.fire ? 1 : 0) | (p.aim ? 2 : 0) | (p.sprint ? 4 : 0) | (p.interact ? 8 : 0) | (p.grounded ? 16 : 0) | (p.climb ? 32 : 0) | (p.tumbling ? 64 : 0) | (p.ride ? 128 : 0));
  const c = p.c;
  for (const v of [c.fire, c.reload, c.interact, c.melee, c.command, c.slot, c.scroll, c.jump, c.land, c.grenade, c.torch, c.heal, c.swap, c.dodge, c.shout]) w.u8(v & 255);
  w.frac(p.reloadAt);
  w.i8(p.slot);
  w.u8(p.scrollSum & 255);
  w.u16(p.fallTotal & 65535);
  w.u8(p.tele & 255);
  if (p.ride) writeRide(w, p.ride);
  return w.bytes();
}

export function readInput(r: Reader): InputPacket {
  const seq = r.u32();
  const f = Array.from({ length: 12 }, () => r.f32());
  const moveX = r.i8() / 127, moveZ = r.i8() / 127;
  const fl = r.u8();
  const cs = Array.from({ length: 15 }, () => r.u8());
  const reloadAt = r.frac();
  const slot = r.i8();
  const scrollSum = r.u8();
  const fallTotal = r.u16();
  const tele = r.u8();
  const ride = fl & 128 ? readRide(r) : null;
  return {
    seq, px: f[0], py: f[1], pz: f[2], vx: f[3], vy: f[4], vz: f[5], pyaw: f[6], yaw: f[7], pitch: f[8], camX: f[9], camY: f[10], camZ: f[11],
    moveX, moveZ, fire: !!(fl & 1), aim: !!(fl & 2), sprint: !!(fl & 4), interact: !!(fl & 8), grounded: !!(fl & 16), climb: !!(fl & 32), tumbling: !!(fl & 64), ride,
    c: { fire: cs[0], reload: cs[1], interact: cs[2], melee: cs[3], command: cs[4], slot: cs[5], scroll: cs[6], jump: cs[7], land: cs[8], grenade: cs[9], torch: cs[10], heal: cs[11], swap: cs[12], dodge: cs[13], shout: cs[14] },
    reloadAt, slot, scrollSum, fallTotal, tele,
  };
}
