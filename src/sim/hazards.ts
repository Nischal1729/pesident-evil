import * as THREE from 'three';
import type { Survivor } from './actors';
import type { World } from './World';

export type HazardKind = 'acid' | 'gas' | 'fire';
/** A dangerous patch of floor. Plain data: the co-op host streams the list, renderers and sounds follow it by id. */
export interface Hazard { id: number; kind: HazardKind; x: number; y: number; z: number; r: number; ttl: number; age: number; owner: number }
/** A blob of acid or a thrown bottle in the air. */
export interface Lob { id: number; kind: 'acid' | 'molotov'; fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; t: number; dur: number; owner: number }

const _dir = new THREE.Vector3();
const _pt = new THREE.Vector3();
/** Damage per second standing in it: survivors, infected. */
const DPS: Record<HazardKind, [number, number]> = { acid: [16, 0], gas: [11, 26], fire: [18, 95] };

export class Hazards {
  list: Hazard[] = [];
  lobs: Lob[] = [];
  private nextId = 1;
  private acc = 0;

  constructor(private w: World) {}

  clear(): void { this.list.length = 0; this.lobs.length = 0; }

  lob(from: THREE.Vector3, to: THREE.Vector3, dur: number, kind: Lob['kind'] = 'acid', owner = 0): void {
    this.lobs.push({ id: this.nextId++, kind, fx: from.x, fy: from.y, fz: from.z, tx: to.x, ty: to.y, tz: to.z, t: 0, dur, owner });
    this.w.events.emit('lob', { kind, from: from.clone(), to: to.clone(), dur });
  }

  add(kind: HazardKind, x: number, y: number, z: number, r: number, ttl: number, owner = 0): Hazard {
    const h: Hazard = { id: this.nextId++, kind, x, y, z, r, ttl, age: 0, owner };
    this.list.push(h);
    if (this.list.length > 40) this.list.shift();
    return h;
  }

  /** A bloater bursting: a shockwave of filth now, a cloud that lingers. */
  burst(at: THREE.Vector3, byId: number): void {
    const w = this.w;
    w.events.emit('special', { id: 0, type: 'bloater', act: 'burst', position: at.clone() });
    const by = w.survivors.find((s) => s.id === byId) ?? null;
    const R = 4.6;
    for (const s of w.survivors) {
      const d = Math.hypot(s.pos.x - at.x, s.pos.z - at.z);
      if (!s.active || d > R || Math.abs(s.pos.y - at.y) > 2) continue;
      w.damageSurvivor(s, Math.round(46 * (1 - 0.75 * (d / R))), at);
      w.shoveSurvivor(s, (s.pos.x - at.x) / (d || 1), (s.pos.z - at.z) / (d || 1), 5 * (1 - d / R));
      w.events.emit('rattle', { playerId: s.id, strength: 0.8 });
    }
    for (const z of [...w.zombies]) {
      if (!z.alive) continue;
      const d = Math.hypot(z.pos.x - at.x, z.pos.z - at.z);
      if (d > R + 0.6 || Math.abs(z.pos.y - at.y) > 2) continue;
      _dir.set((z.pos.x - at.x) / (d || 1), 0.2, (z.pos.z - at.z) / (d || 1));
      _pt.set(z.pos.x, z.pos.y + 1.1, z.pos.z);
      w.damageZombie(z, 260 * (1 - 0.6 * (d / R)), by, _pt, _dir, false, null, 'grenade');
    }
    this.add('gas', at.x, at.y, at.z, 3.6, 6.5, byId);
    w.noise(at, 28, 1);
  }

  update(dt: number): void {
    const w = this.w;
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      l.t += dt / l.dur;
      if (l.t < 1) continue;
      this.lobs.splice(i, 1);
      if (l.kind === 'acid') {
        this.add('acid', l.tx, l.ty, l.tz, 1.9, 6);
        for (const s of w.survivors) if (s.active && !s.dodging && Math.hypot(s.pos.x - l.tx, s.pos.z - l.tz) < 1.5 && Math.abs(s.pos.y - l.ty) < 1.6) w.damageSurvivor(s, 14, null);
      } else {
        this.add('fire', l.tx, l.ty, l.tz, 3.4, 9, l.owner);
        w.noise(new THREE.Vector3(l.tx, l.ty, l.tz), 22, 1);
        w.events.emit('special', { id: 0, type: 'walker', act: 'molotov', position: new THREE.Vector3(l.tx, l.ty, l.tz) });
      }
    }
    if (!this.list.length) return;
    this.acc += dt;
    const tick = this.acc >= 0.25;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.ttl -= dt;
      h.age += dt;
      if (h.ttl <= 0) this.list.splice(i, 1);
    }
    if (!tick) return;
    const step = this.acc;
    this.acc = 0;
    for (const h of this.list) {
      const r = h.r * Math.min(1, 0.35 + h.age * 1.6);
      const [ds, dz] = DPS[h.kind];
      const top = h.kind === 'gas' ? 2.2 : 1.1;
      for (const s of w.survivors) if (this.inside(h, r, top, s)) w.damageSurvivor(s, ds * step, null, true);
      if (!dz) continue;
      const by = w.survivors.find((s) => s.id === h.owner) ?? null;
      for (const z of w.zombies) {
        if (!z.alive || Math.hypot(z.pos.x - h.x, z.pos.z - h.z) > r + z.radius || Math.abs(z.pos.y - h.y) > top) continue;
        if (h.kind === 'fire') z.burnT = 3;
        _dir.set(0, 1, 0);
        _pt.set(z.pos.x, z.pos.y + 1, z.pos.z);
        w.damageZombie(z, dz * step, by, _pt, _dir, false, null, h.kind === 'fire' ? 'fire' : 'gas');
      }
    }
  }

  private inside(h: Hazard, r: number, top: number, s: Survivor): boolean {
    return s.active && !s.dodging && Math.hypot(s.pos.x - h.x, s.pos.z - h.z) < r && s.pos.y - h.y > -0.8 && s.pos.y - h.y < top;
  }
}
