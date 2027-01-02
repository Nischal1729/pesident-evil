import * as THREE from 'three';
import type { Survivor, Zombie, ZombieType } from './actors';
import { commute, crowdCover } from './campaign/timetable';
import type { World } from './World';

/** Base numbers per infected type; health and damage are scaled by the run's difficulty when one is spawned. */
export interface EnemyDef {
  speed: number;
  speedVar: number;
  hp: number;
  damage: number;
  scale: number;
  scaleVar: number;
  radius: number;
  height: number;
  /** seconds one melee attack takes, and reach added to the bodies' radii */
  attackDur: number;
  reach: number;
  /** how strongly hits stagger / push it (1 = a walker) */
  poise: number;
  /** points on top of the damage points */
  bounty: number;
  scrap: number;
}

export const ENEMIES: Record<ZombieType, EnemyDef> = {
  walker: { speed: 0.95, speedVar: 0.75, hp: 100, damage: 18, scale: 0.94, scaleVar: 0.12, radius: 0.36, height: 1.75, attackDur: 0.95, reach: 0, poise: 1, bounty: 50, scrap: 0 },
  runner: { speed: 4.4, speedVar: 0.9, hp: 75, damage: 14, scale: 0.95, scaleVar: 0.08, radius: 0.34, height: 1.72, attackDur: 0.7, reach: 0, poise: 1, bounty: 60, scrap: 0 },
  crawler: { speed: 1.0, speedVar: 0.2, hp: 60, damage: 12, scale: 1, scaleVar: 0, radius: 0.36, height: 0.6, attackDur: 0.95, reach: 0, poise: 1, bounty: 40, scrap: 0 },
  brute: { speed: 1.7, speedVar: 0.1, hp: 620, damage: 38, scale: 1.3, scaleVar: 0, radius: 0.55, height: 2.25, attackDur: 1.2, reach: 0.4, poise: 0.3, bounty: 200, scrap: 3 },
  spitter: { speed: 1.5, speedVar: 0.2, hp: 130, damage: 12, scale: 1.0, scaleVar: 0.05, radius: 0.38, height: 1.75, attackDur: 0.95, reach: 0, poise: 1, bounty: 100, scrap: 1 },
  screamer: { speed: 3.6, speedVar: 0.3, hp: 90, damage: 10, scale: 0.92, scaleVar: 0.04, radius: 0.34, height: 1.6, attackDur: 0.8, reach: 0, poise: 1.2, bounty: 120, scrap: 1 },
  bloater: { speed: 1.05, speedVar: 0.15, hp: 260, damage: 20, scale: 1.12, scaleVar: 0.06, radius: 0.55, height: 1.85, attackDur: 1.1, reach: 0.1, poise: 0.6, bounty: 100, scrap: 1 },
  riot: { speed: 1.5, speedVar: 0.2, hp: 260, damage: 24, scale: 1.04, scaleVar: 0.03, radius: 0.42, height: 1.85, attackDur: 1.0, reach: 0.1, poise: 0.45, bounty: 150, scrap: 2 },
  proctor: { speed: 2.0, speedVar: 0, hp: 9000, damage: 42, scale: 1.0, scaleVar: 0, radius: 0.62, height: 2.35, attackDur: 1.15, reach: 0.7, poise: 0, bounty: 2000, scrap: 10 },
};
export const HELMET_HP = 110;

export const isSpecial = (t: ZombieType): boolean => t !== 'walker' && t !== 'runner' && t !== 'crawler';

const _v = new THREE.Vector3();

/**
 * A dormant infected: standing, swaying, feeding or wandering until something wakes it (sight, noise, damage, a scream).
 * Returns true while it stays dormant (the hunting AI is skipped).
 */
export function updateDormant(w: World, z: Zombie, dt: number): boolean {
  if (!z.dormant) return false;
  const a = z.anim;
  if (z.exam) { if (z.type !== 'proctor' && z.wakeT <= 0) { if (a.act === 'seat') applaud(w, z, dt); else invigilate(w, z, dt); } }
  else if ((z.senseT -= dt) <= 0) {
    z.senseT = 0.3 + w.rand() * 0.25;
    const cover = z.commute > 0 && crowdCover(w);
    for (const s of w.survivors) {
      if (!s.alive || s.downed || s.civil) continue;
      const dx = s.pos.x - z.pos.x, dz = s.pos.z - z.pos.z, d = Math.hypot(dx, dz);
      if (d > 26 || Math.abs(s.pos.y - z.pos.y) > 2.2) continue;
      // hearing: running feet carry further than walking ones; a torch in the face counts as being seen
      const sp = Math.hypot(s.vel.x, s.vel.z);
      let range = sp > 5 ? 10 : sp > 0.5 ? 4.2 : 2.2;
      if (cover) {
        // busy with something else: only running, a torch in the face at arm's length, or being walked into
        if (d < (sp > 5 ? 11 : 0.75) && w.collision.los(z.pos.x, z.pos.y + 1.2, z.pos.z, s.pos.x, s.pos.y + 1.2, s.pos.z)) { wake(w, z, 0.15 + w.rand() * 0.5); break; }
        continue;
      }
      const facing = d > 0.01 ? (-Math.sin(z.yaw) * dx - Math.cos(z.yaw) * dz) / d : 1;
      const night = Math.min(1, Math.max(0, w.timeOfDay * 1.4 - 0.4));
      const sight = z.type === 'screamer' ? 7 : (s.flashlight ? 17 : 15 - night * 6);
      if (facing > 0.25) range = Math.max(range, sight);
      if (d < range && w.collision.los(z.pos.x, z.pos.y + 1.4, z.pos.z, s.pos.x, s.pos.y + 1.2, s.pos.z)) { wake(w, z, 0.15 + w.rand() * 0.5); break; }
    }
  }
  if (z.wakeT > 0) {
    z.wakeT -= dt;
    if (z.wakeT <= 0) { if (a.act === 'seat') { z.pos.y += SEAT_TOP; z.exam = false; } z.dormant = false; z.wakeT = 0; a.act = 'none'; a.actP = -1; z.retargetT = 0; onWoken(w, z); return false; }
  }
  if (z.commute > 0 && commute(w, z, dt)) return true;
  if (a.act === 'seat') return true; // (the row is solid: nobody is pushed out of a seat)
  // idle life
  z.vel.x *= Math.max(0, 1 - dt * 4);
  z.vel.z *= Math.max(0, 1 - dt * 4);
  if (a.act === 'wander') {
    z.wanderT -= dt;
    if (z.wanderT <= 0) { z.wanderT = 3 + w.rand() * 5; z.wanderYaw = z.yaw + (w.rand() - 0.5) * 2.4; }
    let d = z.wanderYaw - z.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    z.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * 0.9);
    const nx = z.pos.x - Math.sin(z.yaw) * 0.9, nz = z.pos.z - Math.cos(z.yaw) * 0.9;
    if (w.nav.isBlocked(nx, nz, z.pos.y) || Math.hypot(nx - z.homeX, nz - z.homeZ) > 6) { z.wanderYaw = Math.atan2(-(z.homeX - z.pos.x), -(z.homeZ - z.pos.z)); }
    else { z.vel.x = -Math.sin(z.yaw) * 0.55; z.vel.z = -Math.cos(z.yaw) * 0.55; z.pos.x += z.vel.x * dt; z.pos.z += z.vel.z * dt; }
  }
  w.collideWalker(z, dt);
  a.speed = Math.hypot(z.vel.x, z.vel.z);
  a.localZ = 1;
  if (!z.exam) a.localX = 0;
  return true;
}

/**
 * Sitting the exam: hurrying past makes a head come up and follow you, slowing down lets it sink back to the paper.
 * Running wakes them all quickly. anim.actP carries how far it has looked up, anim.localX (in half turns) where to.
 */
function invigilate(w: World, z: Zombie, dt: number): void {
  let up = 0;
  for (const s of w.players) { // (the squad knows how to behave)
    if (!s.alive) continue;
    const dx = s.pos.x - z.pos.x, dz = s.pos.z - z.pos.z, d = Math.hypot(dx, dz);
    if (d > 13 || Math.abs(s.pos.y - z.pos.y) > 2.2) continue;
    const sp = Math.hypot(s.vel.x, s.vel.z);
    const r = d < 0.75 ? 1 : sp > 5 ? 1.15 - d * 0.07 : sp > 2.8 && d < 2.8 ? 0.62 : 0;
    if (r > up) {
      up = r;
      const rel = Math.atan2(-dx, -dz) - z.yaw;
      z.anim.localX = Math.atan2(Math.sin(rel), Math.cos(rel)) / Math.PI;
    }
  }
  z.heed = Math.max(0, Math.min(1, z.heed + (up || -0.45) * dt));
  // a hand stays up until somebody brings a sheet (chapters.ts)
  if (z.hand) { z.anim.act = 'answer'; z.anim.actP = 0.5 + 0.04 * Math.sin(w.time * 2 + z.id); } else { if (z.anim.act === 'answer') z.anim.act = 'write'; z.anim.actP = z.heed; }
  if (z.heed >= 1) wake(w, z, 0.1);
}

/** The rows are solid up to the backs: who wakes in one comes up over the seats. */
const SEAT_TOP = 0.88;
/**
 * The parents in the Opera House (campaign/encore.ts). While they clap they hear nothing at all. In between they listen: steps
 * make heads turn, running and shots add up until one gets to its feet. anim.actP: 0 … 0.5 sitting, how far the head has
 * turned to you; 0.75 clapping; 1 standing because the name was called, and not interested in anything any more.
 */
function applaud(w: World, z: Zombie, dt: number): void {
  const a = z.anim, late = ((z.id * 0.618) % 1) * 1.1;
  // (a little forward, off the seat)
  const fz = z.homeZ + (z.called ? 0.2 : 0);
  z.pos.z += (fz - z.pos.z) * Math.min(1, dt * 2.5);
  if (z.called) { z.heed = 0; a.actP = 1; return; }
  if (w.time > w.applause[0] + late && w.time < w.applause[1] + late * 0.9) { z.heed = 0; a.actP = 0.75; a.localX = 0; return; }
  let up = 0;
  if (!z.kept) for (const s of w.players) {
    if (!s.alive) continue;
    const dx = s.pos.x - z.pos.x, dz = s.pos.z - z.pos.z, d = Math.hypot(dx, dz);
    if (d > 12 || Math.abs(s.pos.y - z.pos.y) > 3) continue;
    const sp = Math.hypot(s.vel.x, s.vel.z), r = sp > 5 ? 0.9 - d * 0.06 : sp > 2.8 ? 0.42 - d * 0.07 : 0;
    if (r > up || (z.heed > 0.1 && !up)) { up = Math.max(up, r); const rel = Math.atan2(-dx, -dz) - z.yaw; a.localX = Math.atan2(Math.sin(rel), Math.cos(rel)) / Math.PI; }
  }
  z.heed = Math.max(0, Math.min(1, z.heed + (up > 0 ? up : -0.13) * dt));
  a.actP = z.heed * 0.5;
  if (z.heed >= 1) wake(w, z, 0.1);
}

/** Start waking (a short, varied delay so a room doesn't turn as one). */
export function wake(w: World, z: Zombie, delay: number): void {
  if (!z.dormant || z.wakeT > 0 || z.type === 'proctor') return; // (the Proctor is only ever dormant when the exam has ended: he sits for good)
  z.commute = 0;
  z.wakeT = Math.max(0.05, delay + (z.anim.act === 'eat' || z.anim.act === 'sit' || z.anim.act === 'write' ? 0.5 : 0));
  if (w.rand() < 0.5) w.events.emit('zombieGroan', { id: z.id, position: z.pos, kind: 'near' });
}

function onWoken(w: World, z: Zombie): void {
  if (z.type === 'screamer') startScream(w, z);
  // one waking body stirs those close to it
  for (const o of w.zombies) if (o !== z && o.dormant && o.type !== 'screamer' && o.anim.act !== 'seat' && Math.hypot(o.pos.x - z.pos.x, o.pos.z - z.pos.z) < 5 && Math.abs(o.pos.y - z.pos.y) < 1.5) wake(w, o, 0.4 + w.rand() * 1.2);
}

export function startScream(w: World, z: Zombie): void {
  if (z.actT >= 0 || !z.alive || z.actCd > 0) return;
  z.dormant = false;
  begin(z, 'scream', 1.9);
  z.actCd = 16;
  w.events.emit('special', { id: z.id, type: z.type, act: 'scream', position: z.pos.clone() });
}

function begin(z: Zombie, act: Zombie['anim']['act'], dur: number): void {
  z.anim.act = act;
  z.anim.actP = 0;
  z.actT = 0;
  z.actDur = dur;
  z.actDone = false;
}

/**
 * Special behaviour of the hunting types. Returns true when it handled the tick's movement (the generic chase is skipped).
 */
export function updateSpecial(w: World, z: Zombie, target: Survivor | undefined, dt: number): boolean {
  const a = z.anim;
  z.actCd -= dt;
  if (z.actT >= 0) {
    z.actT += dt / z.actDur;
    a.actP = Math.min(1, z.actT);
    z.vel.x *= Math.max(0, 1 - dt * 8);
    z.vel.z *= Math.max(0, 1 - dt * 8);
    if (target && a.act !== 'stagger' && a.act !== 'kneel' && a.act !== 'charge') {
      const want = Math.atan2(-(target.pos.x - z.pos.x), -(target.pos.z - z.pos.z));
      const d = Math.atan2(Math.sin(want - z.yaw), Math.cos(want - z.yaw));
      z.yaw += Math.sign(d) * Math.min(Math.abs(d), dt * (z.type === 'proctor' ? 2.4 : 4));
    }
    const mark = a.act === 'spit' ? 0.55 : a.act === 'scream' ? 0.35 : a.act === 'slam' ? 0.52 : 2;
    if (!z.actDone && z.actT >= mark) {
      z.actDone = true;
      if (a.act === 'spit' && target) { if (z.type === 'proctor') volley(w, z, target); else spit(w, z, target); }
      else if (a.act === 'scream') scream(w, z);
      else if (a.act === 'slam') slam(w, z);
    }
    if (a.act === 'charge') chargeStep(w, z, dt);
    if (z.actT >= 1) { z.actT = -1; a.act = 'none'; a.actP = -1; }
    w.collideWalker(z, dt);
    a.speed = Math.hypot(z.vel.x, z.vel.z);
    return true;
  }
  if (!target) return false;
  const dx = target.pos.x - z.pos.x, dz = target.pos.z - z.pos.z, dy = target.pos.y - z.pos.y;
  const d = Math.hypot(dx, dz);
  if (z.type === 'spitter') {
    if (z.actCd <= 0 && d > 3.5 && d < 17 && Math.abs(dy) < 7 && z.hasLosFar(w, target)) { begin(z, 'spit', 1.25); z.actCd = 3.4 + w.rand() * 2.2; return true; }
    // keeps its distance once it can see you
    if (z.farLos && d < 7 && d > 1.6) return w.steer(z, -dx / d, -dz / d, z.speed, dt);
    if (z.farLos && d < 13 && d > 7) return w.steer(z, 0, 0, 0, dt);
    return false;
  }
  if (z.type === 'screamer') {
    if (z.actCd <= 0 && d < 24 && z.hasLosFar(w, target)) { startScream(w, z); return true; }
    return false;
  }
  if (z.type === 'bloater') {
    if (d < 1.7 + target.radius && Math.abs(dy) < 1.3) { w.damageZombie(z, z.health + 1, null, z.pos, _v.set(dx / (d || 1), 0, dz / (d || 1)), false, null); return true; }
    return false;
  }
  if (z.type === 'brute') {
    if (z.actCd <= 0 && d > 6 && d < 15 && Math.abs(dy) < 1 && z.hasLosFar(w, target)) { begin(z, 'charge', 1.7); z.actCd = 9 + w.rand() * 4; z.chargeX = dx / d; z.chargeZ = dz / d; z.chargeHit = 0; w.events.emit('special', { id: z.id, type: z.type, act: 'charge', position: z.pos.clone() }); return true; }
    return false;
  }
  return false;
}

/** Acid in an arc to where the target will roughly be; it lands as a pool (hazards.ts). */
function spit(w: World, z: Zombie, t: Survivor): void {
  const lead = 0.45;
  const tx = t.pos.x + t.vel.x * lead + (w.rand() - 0.5) * 0.8, tz = t.pos.z + t.vel.z * lead + (w.rand() - 0.5) * 0.8;
  const from = new THREE.Vector3(z.pos.x - Math.sin(z.yaw) * 0.4, z.pos.y + 1.5, z.pos.z - Math.cos(z.yaw) * 0.4);
  const d = Math.hypot(tx - from.x, tz - from.z);
  const dur = 0.45 + d * 0.045;
  w.hazards.lob(from, new THREE.Vector3(tx, w.collision.groundAt(tx, tz, t.pos.y + 0.8), tz), dur);
}

/** The Proctor's throw: a fan of three, so stepping sideways is not enough. */
function volley(w: World, z: Zombie, t: Survivor): void {
  const from = new THREE.Vector3(z.pos.x - Math.sin(z.yaw) * 0.5, z.pos.y + 1.9, z.pos.z - Math.cos(z.yaw) * 0.5);
  const dx = t.pos.x - from.x, dz = t.pos.z - from.z, d = Math.hypot(dx, dz) || 1;
  for (const k of [-1, 0, 1]) {
    const tx = t.pos.x + t.vel.x * 0.4 - (dz / d) * k * 2.9, tz = t.pos.z + t.vel.z * 0.4 + (dx / d) * k * 2.9;
    w.hazards.lob(from, new THREE.Vector3(tx, w.collision.groundAt(tx, tz, t.pos.y + 0.8), tz), 0.5 + d * 0.04);
  }
}

function scream(w: World, z: Zombie): void {
  w.noise(z.pos, 45, 1.2);
  w.callHorde(z.pos, 7 + Math.round(w.heat * 1.5));
  for (const s of w.survivors) if (s.alive && s.pos.distanceTo(z.pos) < 12) w.events.emit('rattle', { playerId: s.id, strength: 0.7 });
}

/** Ground slam: everyone near is hurt and thrown back. */
function slam(w: World, z: Zombie): void {
  const R = z.type === 'proctor' ? 5.2 : 3.6;
  w.events.emit('special', { id: z.id, type: z.type, act: 'slam', position: z.pos.clone() });
  for (const s of w.survivors) {
    if (!s.active || Math.abs(s.pos.y - z.pos.y) > 1.6) continue;
    const dx = s.pos.x - z.pos.x, dz = s.pos.z - z.pos.z, d = Math.hypot(dx, dz);
    if (d > R || s.dodging) continue;
    w.damageSurvivor(s, Math.round(z.damage * (1 - 0.6 * (d / R))), z.pos);
    w.shoveSurvivor(s, dx / (d || 1), dz / (d || 1), 7 * (1 - d / R) + 2);
    w.events.emit('rattle', { playerId: s.id, strength: 1 });
  }
}

function chargeStep(w: World, z: Zombie, dt: number): void {
  const sp = z.actT < 0.22 ? 0 : z.type === 'proctor' ? 8.5 : 7.2; // a tell before it goes
  z.yaw = Math.atan2(-z.chargeX, -z.chargeZ);
  if (sp <= 0) return;
  const px = z.pos.x, pz = z.pos.z;
  z.vel.set(z.chargeX * sp, 0, z.chargeZ * sp);
  z.pos.x += z.vel.x * dt;
  z.pos.z += z.vel.z * dt;
  w.collideWalker(z, dt);
  const moved = Math.hypot(z.pos.x - px, z.pos.z - pz);
  for (const s of w.survivors) {
    if (!s.active || s.id === z.chargeHit || Math.abs(s.pos.y - z.pos.y) > 1.4) continue;
    if (Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) < z.radius + s.radius + 0.35) {
      if (s.dodging) continue;
      z.chargeHit = s.id;
      w.damageSurvivor(s, Math.round(z.damage * 0.9), z.pos);
      w.shoveSurvivor(s, z.chargeX, z.chargeZ, 8);
      w.events.emit('rattle', { playerId: s.id, strength: 1 });
    }
  }
  // ran into a wall: stunned for a moment
  if (z.actT > 0.35 && moved < sp * dt * 0.35) {
    w.events.emit('special', { id: z.id, type: z.type, act: 'slam', position: z.pos.clone() });
    begin(z, 'stagger', 2.1);
  }
}

/** Damage after armour and special rules. */
export function modifyDamage(w: World, z: Zombie, dmg: number, dir: THREE.Vector3, head: boolean, blast: boolean): number {
  if (z.type === 'riot' && z.anim.armor) {
    if (blast) { z.helmet = 0; dropHelmet(w, z); return dmg * 0.7; }
    if (head) {
      z.helmet -= dmg;
      w.events.emit('impact', { point: _v.set(z.pos.x, z.pos.y + 1.7, z.pos.z).clone(), normal: dir.clone().negate(), surface: 'metal' });
      if (z.helmet <= 0) dropHelmet(w, z);
      return dmg * 0.08;
    }
    // the vest and shield side stop most of it; from behind the straps don't
    const facing = -Math.sin(z.yaw) * dir.x - Math.cos(z.yaw) * dir.z; // > 0: hit from behind
    return dmg * (facing > 0.3 ? 0.9 : 0.22);
  }
  if (z.type === 'proctor') return w.boss.modifyDamage(z, dmg, dir, head);
  return dmg;
}

function dropHelmet(w: World, z: Zombie): void {
  z.anim.armor = 0;
  z.stunT = Math.max(z.stunT, 0.7);
  w.events.emit('special', { id: z.id, type: z.type, act: 'helmet', position: z.pos.clone() });
}

/** What dying does beyond falling over. */
export function onSpecialDeath(w: World, z: Zombie, head: boolean): void {
  if (z.type === 'bloater') w.hazards.burst(z.pos, z.lastHitBy);
  if (z.type === 'screamer' && !head && z.actCd <= 0 && w.rand() < 0.35) scream(w, z);
}
