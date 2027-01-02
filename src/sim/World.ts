import type { Timetable } from './campaign/timetable';
import * as THREE from 'three';
import { drawnFloor } from '../world/drawnFloor';
import { EventBus, type GameEvents, type SurfaceKind } from '../core/Events';
import type { PlayerInput } from '../core/Input';
import { GATES, NPC_SPAWNS, PLAYER_SPAWN, PLAYER_SPAWN_YAW, SPAWN_ZONES, STATIONS, WORLD_BOUNDS, type StationDef, type V2 } from '../world/layout';
import { distToSegment, rng } from '../world/geom';
import { terrainY } from '../world/terrain';
import { CAM, cameraPose, forwardFromYawPitch, rightFromYaw } from './aim';
import { CORPSE_FADE_DUR, CORPSE_FADE_START, SCENE_BODY, Survivor, Zombie, type Look, type ThrowKind, type ZombieType } from './actors';
import { AGENT_HEIGHT, CLIMB_MAX, isStair, STEP_UP, type StaticCollision } from './Collision';
import { INF } from './flowfield';
import { LayeredNav, NAV_RADIUS } from './LayeredNav';
import { NavGrid, type Nav } from './NavGrid';
import { GRENADE, newSlot, WEAPONS, type WeaponDef, type WeaponId } from './weapons';
import { Boss, SHOW } from './boss';
import { DOORS } from './doors';
import { Lift } from './lift';
import { Director } from './director';
import { ENEMIES, HELMET_HP, isSpecial, modifyDamage, onSpecialDeath, startScream, updateDormant, updateSpecial, wake } from './enemies';
import { Assignments } from './assignments';
import { Hazards } from './hazards';
import { CAN, Tricks } from './tricks';
import { AMMO_PRICE, CHAIN, chainMult, defOf, DODGE, HEAL, reloadZone, slotDef, STAMINA, staminaMax, VEST } from './progress';
import { Rides } from './ride/rides';
import { RIDE } from './ride/tuning';
import { Bus } from './bus';
import { newShared, type Objective, type Shared, type Thing, type V3 } from './shared';

/** What B cycles through. */
const THROWS: ThrowKind[] = ['grenade', 'molotov', 'can'];

export interface GateState {
  id: string;
  index: number;
  a: V2;
  b: V2;
  hp: number;
  maxHp: number;
  broken: boolean;
  prismIds: number[];
  activeFromWave: number;
  lastHitT: number;
  repairAcc?: number;
  /** Wings held open for people who are asked in (1: the one at `a`, 2: the one at `b`). Only they go through: for everybody else the gate stays shut. */
  ajar: number;
  /** Unit normal of the gate line pointing into the campus. */
  inward: V2;
}

/** HP fraction at which a broken gate stands back up (it closes as soon as the gateway is clear). */
export const GATE_CLOSE_FRAC = 0.35;

/** Unit normal of a gate line pointing into the campus (toward the player spawn). */
export function gateInward(a: V2, b: V2): V2 {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  let nx = -dz / l, nz = dx / l;
  if ((PLAYER_SPAWN[0] - a[0]) * nx + (PLAYER_SPAWN[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; }
  return [nx, nz];
}

export interface Pickup { id: number; kind: 'ammo' | 'health' | 'scrap'; pos: THREE.Vector3; ttl: number }

/**
 * A live frag grenade (plain numbers, so a co-op host can stream them as they are). (x, y, z) is its centre this
 * tick, (px, py, pz) last tick's for render interpolation; `rolling` = on a surface, rolling or at rest.
 */
export interface Grenade {
  id: number;
  ownerId: number;
  x: number; y: number; z: number;
  px: number; py: number; pz: number;
  vx: number; vy: number; vz: number;
  fuse: number;
  rolling: boolean;
  /** a can of Smriti Plus: bait, no blast */
  can?: boolean;
}

export type DirectorState = 'intro' | 'prep' | 'active' | 'gameover';

export interface NpcBrain {
  mode: 'follow' | 'hold';
  holdPos: THREE.Vector3;
  formation: THREE.Vector2;
  thinkT: number;
  targetId: number;
  reviveId: number;
  accuracy: number;
  reaction: number;
  burst: number;
  barkCd: Record<string, number>;
  strafeT: number;
  strafeDir: number;
  trailing: boolean;
  /** the player is in plain sight, on the same floor */
  sees: boolean;
  /** seconds without getting anywhere while the player is far off, and where that was */
  lost: number; lostX: number; lostZ: number;
  /** seconds left behind by a rider */
  away: number;
}

export interface InteractPrompt { text: string; progress: number; cost: number; canAfford: boolean }

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _room = new THREE.Vector3();
const _aimPivot = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _dir2 = { x: 0, z: 0, y: 0, thin: false };
const _hitRes = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, surface: 'ground' as SurfaceKind, tag: '' };

// Follow-mode trail: an NPC stands its ground until it falls too far behind, then walks to its formation slot.
const TRAIL_REPATH = 10; // m: start walking to the slot once this far from the player
const TRAIL_STOP = 6; // m: stop trailing once back within this range
const TRAIL_UNSEEN = [5, 3]; // m: both of them for an NPC that cannot see the player (round a corner, behind a wall, on another floor)
const NEAR_BEHIND = [7, 5, 9], FAR_BEHIND = [19, 16, 13, 10];
const NPC_RUN = 5.8; // m/s: far behind on foot (the player walks 4.1 and sprints 6.3)
const TRAIL_ARRIVE = 1.5; // m: or once the slot itself is reached
// Squad only engages what the player can plausibly see fighting near them (measured from the player).
const NPC_ENGAGE_RANGE = 30, NPC_DARK_RANGE = 14; // (with the mains off at night they only shoot at what they can make out)
const NPC_SELF_DEFENSE = 6; // m: always fight back against a zombie this close to the NPC itself (hold mode far from the player)
// Keep NPCs out of the player's crosshair: push sideways out of a corridor along the camera's forward ray.
const AIM_CLEAR_LEN = 30;
const AIM_CLEAR_R = 1.1;

export interface WorldOptions {
  maxZombies: number;
  /** scales how many zombies a wave sends */
  difficulty: number;
  /** scales zombie health and how hard each one hits the gate (default: difficulty) */
  hpDifficulty?: number;
  /** Multi-level movement + layered navigation (walk up ramps, stairs, podiums, decks). */
  multiLevel?: boolean;
  /**
   * 'solo' / 'host' run the whole simulation. A co-op 'client' only moves its own player (movePlayer, for zero-lag
   * movement) and takes everything else from the host's snapshots: no nav graph, no director, no damage.
   */
  role?: 'solo' | 'host' | 'client';
  /** endless waves, or the campaign (docs/DESIGN.md) */
  mode?: 'endless' | 'campaign';
  /** multiplies damage to survivors and special spawns (difficulty choice) */
  danger?: number;
  /** skip cutscenes (automatic play tests) */
  noScenes?: boolean;
}

/** A place infected never enter (the safe room). */
export interface SafeZone { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }
/** What happens when someone uses a Thing; return false to refuse (after telling the player why). */
export type ThingHandler = (p: Survivor, t: Thing) => boolean | void;

/** Anything that walks: survivors and zombies share the vertical state used in multi-level mode. */
type Walker = { pos: THREE.Vector3; prev: THREE.Vector3; radius: number; height: number; vy: number; grounded: boolean };

export type DamageCause = 'weapon' | 'grenade' | 'fire' | 'gas' | 'lpg' | 'ride';
/** How far a shot wakes dormant infected (m). */
const NOISE: Partial<Record<WeaponId, number>> = { pistol: 28, smg: 32, rifle: 40, shotgun: 42, revolver: 42, lmg: 45, crossbow: 5, arcgun: 24 };
const SPECIAL_NAMES: Partial<Record<ZombieType, string>> = { brute: 'Brute', spitter: 'Spitter', screamer: 'Silenced', bloater: 'Popped', riot: 'Riot guard', proctor: 'Exam over' };
const GRAVITY = 16;
/** Zombie HP per point earned from hits (a wave-1 walker: 20 points of hits + the kill bonus). */
const DAMAGE_PER_POINT = 5;
/** Falls higher than this hurt survivors. */
const SAFE_FALL = 4;
/** Nobody jumps or walks off an edge with a fall of more than this. */
const DEADLY_FALL = 8.8;
/** Seconds one timed climb (a rise of at most CLIMB_MAX) takes. */
const CLIMB_DUR: Record<'player' | 'npc' | ZombieType, number> = { player: 0.45, npc: 0.6, walker: 0.9, runner: 0.55, brute: 1.2, crawler: 1.4, spitter: 0.9, screamer: 0.7, bloater: 1.3, riot: 1.1, proctor: 0.9 };

/**
 * Authoritative game simulation. Rendering reads its state; audio/fx/UI listen to events.
 * Co-op later: run this on a host and feed remote players' PlayerInput into update().
 */
/** what people on campus call it */
const gateName = (id: string) => (id === 'west' ? 'back' : id);

/** How much room an infected takes up for a survivor: less when he stands there dazed. */
const bulk = (z: Zombie): number => (z.stunT > 1 ? z.radius * 0.6 : z.radius);
/** The Proctor on his knees is in nobody's way: he may have gone down in the only door, and the bell is outside. */
const passable = (z: Zombie): boolean => z.anim.act === 'kneel';

export class World {
  events = new EventBus<GameEvents>();
  nav: Nav;
  /** multi-level mode (see WorldOptions.multiLevel) */
  readonly levels: boolean;
  survivors: Survivor[] = [];
  zombies: Zombie[] = [];
  gates: GateState[] = [];
  pickups: Pickup[] = [];
  grenades: Grenade[] = [];
  brains = new Map<number, NpcBrain>();
  points = new Map<number, number>();
  /** Points earned over the whole game (spending doesn't lower it): the co-op leaderboard score. */
  score = new Map<number, number>();
  localPlayerId = 0;
  time = 0;
  /** 0 late afternoon · 0.3 sunset · 0.6 dusk · 1 night · 1.25 blue hour · 1.5 sunrise */
  timeOfDay = 0.02;
  /** campus power (0/1) and weather (0..1), read by the sky, lamps and materials */
  env = { power: 1, fog: 0, rain: 0 };
  /** objectives, usable things, doors, boss, music: slow plain state (shared.ts); call touch() after changing it */
  shared: Shared;
  readonly mode: 'endless' | 'campaign';
  hazards = new Hazards(this);
  tricks = new Tricks(this);
  assignments = new Assignments(this);
  boss = new Boss(this);
  director = new Director(this);
  bus = new Bus(this);
  lift = new Lift(this);
  rides = new Rides(this);
  /** the running campaign or endless extras (set by Game): ticked by the host */
  /** the college bell, once the campaign has started it */
  timetable: Timetable | null = null;
  /** the exam is on: the squad holds its fire */
  hush = false;
  script: { update(dt: number): void; onPlayerDead?(p: Survivor): void } | null = null;
  safeZones: SafeZone[] = [];
  /** how bad the night has become (0..6): horde sizes, special odds, health */
  heat = 0;
  /** endless: the running pop quiz's rule (campaign/night.ts) */
  quizRule = '';
  handlers = new Map<string, ThingHandler>();
  doorPrisms = new Map<string, number[]>();
  wave = 0;
  state: DirectorState = 'intro';
  stateT = 0;
  toSpawn = 0;
  spawnCd = 0;
  totalKills = 0;
  rand: () => number;
  private zSpatial: Int32Array;
  private zNext: Int32Array;
  private spW: number;
  private spH: number;
  private fieldT = 0;
  private reviveT = new Map<number, number>();
  private pickupId = 1;
  private pointFrac = new Map<number, number>();
  private tickN = 0;
  private grenadeId = 1;
  private waveMessageShown = new Set<string>();

  readonly role: 'solo' | 'host' | 'client';

  constructor(public collision: StaticCollision, public opts: WorldOptions) {
    const b = WORLD_BOUNDS;
    this.levels = !!opts.multiLevel;
    this.role = opts.role ?? 'solo';
    this.mode = opts.mode ?? 'endless';
    this.shared = newShared(this.mode);
    // every run is different; tests may pin the seed
    this.rand = rng((globalThis as { __seed?: number }).__seed ?? (Date.now() & 0xffffff));
    this.nav = this.levels ? new LayeredNav(b.minX, b.minZ, b.maxX, b.maxZ) : new NavGrid(b.minX, b.minZ, b.maxX, b.maxZ);
    this.spW = Math.ceil((b.maxX - b.minX) / 2);
    this.spH = Math.ceil((b.maxZ - b.minZ) / 2);
    this.zSpatial = new Int32Array(this.spW * this.spH);
    this.zNext = new Int32Array(512);
  }

  init(gatePrisms: Map<string, number[]>, doorPrisms = new Map<string, number[]>()): void {
    this.doorPrisms = doorPrisms;
    if (this.role !== 'client') this.nav.build(this.collision, GATES, DOORS); else if (this.levels) (this.nav as LayeredNav).map(this.collision, GATES, DOORS);
    if (this.nav instanceof LayeredNav) this.nav.region(0, 0, 0); // (divides the map now, 10 ms, not at somebody's first hop: see abyss)
    for (const d of DOORS) this.setDoor(d.id, false, true);
    if (this.role !== 'client') this.lift.reset();
    GATES.forEach((g, i) => {
      this.gates.push({ id: g.id, index: i, a: g.a, b: g.b, hp: g.hp, maxHp: g.hp, broken: false, prismIds: gatePrisms.get(g.id) ?? [], activeFromWave: g.activeFromWave, lastHitT: -99, ajar: 0, inward: gateInward(g.a, g.b) });
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------------------------
  addPlayer(name: string, look: Look): Survivor {
    const p = new Survivor('player', name, look.body === 'female' ? 'female' : 'male', look);
    // co-op: later players stand in a loose row beside the first (the spawn is on the road inside the gate)
    const k = this.survivors.filter((s) => s.kind === 'player').length;
    const [sx, sz] = [PLAYER_SPAWN[0] + (k ? [0, -1.6, 1.6, -3.2, 3.2, -4.8, 4.8, -2.4, 2.4, 0][k % 10] : 0), PLAYER_SPAWN[1] + (k ? (k % 2 ? 1.8 : -1.8) + (k > 4 ? 2.2 : 0) : 0)];
    p.pos.set(sx, terrainY(sx, sz), sz);
    p.teleportSeq = 1;
    p.yaw = PLAYER_SPAWN_YAW;
    p.health = p.maxHealth = 100;
    p.weapons = [newSlot('pistol'), newSlot('bat')];
    p.grenades = GRENADE.start;
    p.snapshotPrev();
    this.survivors.push(p);
    this.points.set(p.id, 500);
    if (!this.localPlayerId) this.localPlayerId = p.id;
    return p;
  }

  addNpc(name: string, voice: 'male' | 'female', look: Look, weapon: WeaponId, spawnIndex: number, accuracy: number): Survivor {
    const n = new Survivor('npc', name, voice, look);
    const sp = NPC_SPAWNS[spawnIndex % NPC_SPAWNS.length];
    n.pos.set(sp[0], terrainY(sp[0], sp[1]), sp[1]);
    n.yaw = PLAYER_SPAWN_YAW;
    n.health = n.maxHealth = 140;
    n.weapons = [newSlot(weapon), newSlot('bat')];
    n.infiniteReserve = true;
    n.snapshotPrev();
    this.survivors.push(n);
    const [right, back] = [[-2.3, 5.0], [2.3, 5.0], [0, 7.5]][spawnIndex % 3];
    this.brains.set(n.id, {
      mode: 'follow', holdPos: n.pos.clone(), formation: new THREE.Vector2(right, back),
      thinkT: this.rand() * 0.2, targetId: 0, reviveId: 0, accuracy, reaction: 0.25 + this.rand() * 0.2, burst: 0,
      barkCd: {}, strafeT: 0, strafeDir: 1, trailing: false, sees: true, away: 0, lost: 0, lostX: 0, lostZ: 0,
    });
    return n;
  }

  touch(): void { this.shared.v++; }

  /** Lock or open a doorway: collision, both flow fields, and the shared state the renderer draws the door from. */
  setDoor(id: string, locked: boolean, force = false): void {
    if (!force && !!this.shared.locked[id] === locked) return;
    this.shared.locked[id] = locked;
    for (const pid of this.doorPrisms.get(id) ?? []) this.collision.setPrismEnabled(pid, locked);
    if (this.role !== 'client' && this.levels) (this.nav as LayeredNav).setDoorLocked(DOORS.findIndex((d) => d.id === id), locked);
    this.touch();
  }

  /** Put a usable thing in the world. The handler runs on the host when a survivor uses it. */
  addThing(t: Partial<Thing> & Pick<Thing, 'id' | 'pos'>, handler?: ThingHandler): Thing {
    const th: Thing = { prop: null, yaw: 0, state: 'ready', p: 0, label: '', hold: 0, cost: 0, r: 1.9, ...t };
    this.shared.things[th.id] = th;
    if (handler) this.handlers.set(th.id, handler);
    this.touch();
    return th;
  }

  removeThing(id: string): void {
    if (!this.shared.things[id]) return;
    delete this.shared.things[id];
    this.handlers.delete(id);
    this.touch();
  }

  /** wave number the squad's aim is judged by (the campaign has none: use how far the night is) */
  get skillWave(): number { return this.mode === 'campaign' ? 1 + this.heat * 2 : this.wave; }
  get objectives(): Objective[] { return this.shared.objectives; }
  get players(): Survivor[] { return this.survivors.filter((s) => s.kind === 'player'); }

  /** when the Opera House claps: from, until (campaign/encore.ts) */
  applause: [number, number] = [-1, -1];
  /** Something loud: dormant infected within reach wake (less through floors). */
  noise(at: THREE.Vector3, radius: number, delay = 0.6): void {
    for (const z of this.zombies) {
      if (!z.dormant || !z.alive) continue;
      const d = Math.hypot(z.pos.x - at.x, z.pos.z - at.z) + Math.abs(z.pos.y - at.y) * 4;
      // the parents hear nothing over their own clapping; in between a shot turns heads, and the second or third one is too many
      if (z.anim.act === 'seat') { if (d < radius && !z.called && !z.kept && z.heed < 1 && (this.time < this.applause[0] || this.time > this.applause[1])) { z.heed = Math.min(1, z.heed + 0.42 * (1 - (0.6 * d) / radius)); const rel = Math.atan2(z.pos.x - at.x, z.pos.z - at.z) - z.yaw; z.anim.localX = Math.atan2(Math.sin(rel), Math.cos(rel)) / Math.PI; } continue; }
      if (z.exam && d < radius && !this.collision.los(at.x, at.y + 1.4, at.z, z.pos.x, z.pos.y + 1.1, z.pos.z)) continue; // the hall doors are thick
      if (d < radius) wake(this, z, delay * (0.4 + this.rand()) + d * 0.02);
    }
  }

  /** A horde from out-of-sight ground around a point (screams, set pieces). */
  callHorde(at: THREE.Vector3, n: number): void { this.director.horde(Math.round(n * this.opts.difficulty), at); }

  inSafeZone(x: number, y: number, z: number, pad = 0): boolean {
    for (const s of this.safeZones) if (x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad && y > s.y0 && y < s.y1) return true;
    return false;
  }

  /** A rescued person: visible, harmless, ignored by everyone. */
  addCivil(name: string, voice: 'male' | 'female', look: Look, pos: V3, yaw: number): Survivor {
    const s = new Survivor('npc', name, voice, look);
    s.civil = true;
    s.pos.set(...pos);
    s.yaw = yaw;
    s.weapons = [newSlot('bat')];
    s.health = s.maxHealth = 100;
    s.snapshotPrev();
    this.survivors.push(s);
    this.events.emit('civil', { id: s.id, gone: false, name, look, voice });
    return s;
  }

  /** Somebody who isn't fighting walks along points (straight lines, floor height followed), or finds the way to one point. */
  walkCivil(s: Survivor, path: V3[], speed = 1.5, find = false): void {
    s.route = path.map((p) => [...p] as V3); s.routeSpeed = speed; s.routeField = find;
    if (find && path.length) { const [x, y, z] = path[path.length - 1]; this.nav.request('class', [{ x, y, z }]); }
  }
  /** He or she has gone off somewhere safe. */
  removeCivil(s: Survivor): void { this.removeSurvivor(s.id); this.events.emit('civil', { id: s.id, gone: true, name: s.name, look: s.look, voice: s.voice }); }
  private get npcSight(): number { return this.mode === 'campaign' && this.env.power < 0.5 && this.timeOfDay > 0.45 && this.timeOfDay < 1.35 ? NPC_DARK_RANGE : NPC_ENGAGE_RANGE; }

  /** The squad leaves the shooting to a player who is doing fine, and hits hard when one is in trouble. */
  private squadK = 1;
  /** how much of the work the squad takes on in this part of the story */
  squadShare = 1;
  private pace(dt: number): void {
    const p = this.players[0];
    if (!p || this.mode !== 'campaign') { this.squadK = 1; return; }
    let near = 0;
    for (const z of this.zombies) if (z.alive && !z.dormant && Math.abs(z.pos.x - p.pos.x) < 4 && Math.abs(z.pos.z - p.pos.z) < 4 && Math.abs(z.pos.y - p.pos.y) < 2) near++;
    const k = this.squadShare * (p.downed || !p.alive || p.health < p.maxHealth * 0.5 || near >= 3 ? 1.3 : p.sinceDamage < 4 || near ? 1 : 0.65);
    this.squadK += (k - this.squadK) * Math.min(1, dt * (k > this.squadK ? 4 : 0.5));
  }
  private updateCivil(s: Survivor, dt: number): void {
    const p = s.route[0];
    let v = 0;
    if (p) {
      const dx = p[0] - s.pos.x, dz = p[2] - s.pos.z, d = Math.hypot(dx, dz), step = s.routeSpeed * dt;
      if (d <= step + 0.02) { s.route.shift(); }
      else {
        let ux = dx / d, uz = dz / d;
        if (s.routeField && d > 2.5) {
          _dir2.x = _dir2.z = 0;
          (this.nav as LayeredNav).descend('class', s.pos.x, s.pos.z, _dir2, s.pos.y);
          const l = Math.hypot(_dir2.x, _dir2.z);
          if (l > 0.01) { ux = _dir2.x / l; uz = _dir2.z / l; }
        }
        s.pos.x += ux * step; s.pos.z += uz * step;
        s.yaw = turnToward(s.yaw, Math.atan2(-ux, -uz), 7 * dt);
        v = s.routeSpeed;
      }
      const g = this.collision.groundAt(s.pos.x, s.pos.z, s.pos.y + 0.6);
      if (Number.isFinite(g)) s.pos.y += (g - s.pos.y) * Math.min(1, dt * 14);
    }
    s.vel.set(-Math.sin(s.yaw) * v, 0, -Math.cos(s.yaw) * v);
    s.anim.speed += (v - s.anim.speed) * Math.min(1, dt * 8);
    s.anim.localZ = 1; s.anim.localX = 0;
  }

  /** The bus (or anything heavy) rolls over an infected. */
  runOver(z: Zombie, dx: number, dz: number): void {
    const by = this.players.find((p) => p.active) ?? null;
    this.damageZombie(z, z.type === 'brute' ? 900 : 9999, by, _v.set(z.pos.x, z.pos.y + 0.9, z.pos.z), _v3.set(dx, 0.1, dz), false, null, 'grenade');
    this.events.emit('special', { id: z.id, type: z.type, act: 'runover', position: z.pos.clone() });
  }

  get player(): Survivor | undefined { return this.survivors.find((s) => s.id === this.localPlayerId); }

  /** Co-op client: a survivor as the host created it (same id); its state then comes from snapshots. */
  addMirrorSurvivor(id: number, kind: 'player' | 'npc', name: string, voice: 'male' | 'female', look: Look): Survivor {
    const s = new Survivor(kind, name, voice, look);
    s.id = id;
    s.weapons = [newSlot('pistol'), newSlot('bat')];
    s.health = s.maxHealth = kind === 'npc' ? 140 : 100;
    this.survivors.push(s);
    return s;
  }

  /** Co-op: a player left the game. */
  removeSurvivor(id: number): void {
    const i = this.survivors.findIndex((s) => s.id === id);
    if (i >= 0 && this.role !== 'client') { const s = this.survivors[i], r = this.rides.drives(s), v = r?.m.speed ?? 0; if (s.rideId) this.rides.dismount(s, true); if (r && v > 1) r.m.tip(Math.sign(r.m.lean) || 1); } // (gone while riding)
    if (i >= 0) this.survivors.splice(i, 1);
    this.brains.delete(id);
    this.reviveT.delete(id);
  }

  /** Co-op host: a player joining a game in progress appears beside a teammate. */
  placeNearTeam(p: Survivor): void {
    const mate = this.survivors.find((o) => o !== p && o.kind === 'player' && o.active);
    if (!mate) return;
    for (const [dx, dz] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2], [0, 1.6], [1.6, 0]]) {
      if (this.nav.isBlocked(mate.pos.x + dx, mate.pos.z + dz, mate.pos.y)) continue;
      p.pos.set(mate.pos.x + dx, mate.pos.y, mate.pos.z + dz);
      p.teleportSeq++;
      p.snapshotPrev();
      return;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Main tick
  // ---------------------------------------------------------------------------------------------
  update(dt: number, inputs: Map<number, PlayerInput>): void {
    this.time += dt;
    for (const s of this.survivors) s.snapshotPrev();
    for (const z of this.zombies) z.snapshotPrev();
    this.rides.snapshotPrev();
    const scene = this.shared.scene;
    if (scene) this.updateSkips(scene, inputs, dt);
    if (scene && !scene.live) { this.script?.update(dt); return; } // time stands still behind a cutscene

    if (this.mode === 'endless') this.updateDirector(dt);
    else this.updateCampaignState(dt);
    this.script?.update(dt);
    this.timetable?.update(dt);
    this.pace(dt);
    this.director.update(dt);
    this.boss.update(dt);
    this.bus.update(dt);
    this.lift.update(dt);
    this.updateFields(dt);
    this.rebuildSpatial();
    this.rides.update(dt);
    // survivors act one after another; the starting one rotates every tick, so when two players' shots would both
    // finish a zombie in the same tick, nobody (the host, the first to join) always gets the kill
    const ns = this.survivors.length;
    const first = ns ? this.tickN++ % ns : 0;
    for (let k = 0; k < ns; k++) {
      const s = this.survivors[(first + k) % ns];
      if (s.civil) { this.updateCivil(s, dt); continue; }
      if (!s.alive) continue;
      if (s.kind === 'player') this.updatePlayer(s, inputs.get(s.id), dt);
      else this.updateNpc(s, dt);
      this.updateSurvivorCommon(s, dt);
    }
    for (let i = 0; i < this.zombies.length; i++) this.updateZombie(this.zombies[i], i, dt);
    this.separate();
    this.rides.settle(dt);
    this.updateGrenades(dt);
    this.hazards.update(dt);
    this.tricks.update(dt);
    this.assignments.update();
    this.updateGateStates();
    this.updatePickups(dt);
    this.cleanupCorpses(dt);
    this.updateTimeOfDay(dt);
  }

  private skipHold = new Map<number, number>();
  /** Holding E asks to skip; the scene ends when every living player has asked. */
  private updateSkips(scene: NonNullable<World['shared']['scene']>, inputs: Map<number, PlayerInput>, dt: number): void {
    if (this.time - scene.t0 < dt * 1.5) this.skipHold.clear();
    for (const p of this.players) {
      const h = inputs.get(p.id)?.interact ? (this.skipHold.get(p.id) ?? 0) + dt : 0;
      this.skipHold.set(p.id, h);
      if (h > 0.6 && !scene.skips.includes(p.id)) { scene.skips.push(p.id); this.touch(); }
    }
  }
  sceneSkipped(): boolean { const s = this.shared.scene; return !!s && this.players.length > 0 && this.players.every((p) => !p.alive || s.skips.includes(p.id)); }

  // ---------------------------------------------------------------------------------------------
  // Director (waves)
  // ---------------------------------------------------------------------------------------------
  /** Campaign: the script runs the show; here only the end of it (everyone dead) and the prep/active flags the HUD reads. */
  private updateCampaignState(_dt: number): void {
    if (this.state === 'gameover' || this.state === 'intro') return;
    this.state = 'active';
    const p = this.player;
    if (p && this.survivors.every((s) => s.kind !== 'player' || !s.alive)) {
      this.state = 'gameover';
      this.events.emit('gameOver', { wave: this.shared.chapter, kills: p.kills, points: this.points.get(p.id) ?? 0 });
    }
  }

  private waveCount(w: number): number { return Math.round(7 + w * 4 + w * w * 0.45); }
  private maxAlive(w: number): number { return Math.min(this.opts.maxZombies, 10 + w * 5); }

  startGame(): void {
    this.state = this.mode === 'campaign' ? 'active' : 'prep';
    this.stateT = 25;
    if (this.role !== 'client') this.rides.deal();
    if (this.mode === 'endless') this.events.emit('message', { text: 'Classes are cancelled. Something is coming down the Ring Road. Hold the main gate!', kind: 'warn' });
  }

  skipPrep(): void {
    if (this.state === 'prep' && this.stateT > 3) this.stateT = 3;
  }

  private updateDirector(dt: number): void {
    if (this.state === 'intro' || this.state === 'gameover') return;
    this.stateT -= dt;
    if (this.state === 'prep') {
      const secs = Math.ceil(this.stateT);
      if (secs !== Math.ceil(this.stateT + dt)) this.events.emit('prepTick', { wave: this.wave + 1, secondsLeft: secs });
      if (this.stateT <= 0) this.startWave();
    } else if (this.state === 'active') {
      this.spawnCd -= dt;
      const alive = this.zombies.reduce((n, z) => n + (z.alive ? 1 : 0), 0);
      if (this.toSpawn > 0 && alive < this.maxAlive(this.wave) && this.spawnCd <= 0) {
        this.spawnZombie();
        this.spawnCd = Math.max(0.12, 1.1 - this.wave * 0.07) * (0.6 + this.rand() * 0.8);
      }
      if (this.toSpawn <= 0 && alive === 0) {
        this.events.emit('waveEnd', { wave: this.wave });
        for (const s of this.survivors) if (s.kind === 'player') this.addPoints(s, 250 + this.wave * 50, 'Wave survived');
        // revive everyone downed at wave end, top up NPC health; co-op players who died come back for the next wave
        for (const s of this.survivors) if (s.alive && s.downed) this.revive(s, 0);
        for (const s of this.survivors) if (s.kind === 'player' && !s.alive) this.respawnPlayer(s);
        this.state = 'prep';
        this.stateT = 22;
      }
    }
    // game over: every player is dead (co-op players who die sit out until the wave ends, then respawn)
    const p = this.player;
    if (p && (this.state as DirectorState) !== 'gameover' && this.survivors.every((s) => s.kind !== 'player' || !s.alive)) {
      this.state = 'gameover';
      this.events.emit('gameOver', { wave: this.wave, kills: p.kills, points: this.points.get(p.id) ?? 0 });
    }
  }

  private startWave(): void {
    this.wave++;
    this.heat = Math.min(6, (this.wave - 1) * 0.5);
    this.state = 'active';
    this.toSpawn = Math.round(this.waveCount(this.wave) * this.opts.difficulty);
    this.spawnCd = 1.5;
    this.events.emit('waveStart', { wave: this.wave, count: this.toSpawn });
    for (const g of this.gates) {
      if (g.activeFromWave === this.wave && g.id !== 'main' && !this.waveMessageShown.has(g.id)) {
        this.waveMessageShown.add(g.id);
        this.events.emit('message', { text: `They're coming round to the BACK GATE!`, kind: 'warn' });
      }
    }
    if (this.wave === 3) this.events.emit('message', { text: 'Runners! Some of them are sprinting now.', kind: 'warn' });
    if (this.wave === 5) this.events.emit('message', { text: 'Something big is coming… (Brute)', kind: 'warn' });
  }

  private pickZombieType(): ZombieType {
    const w = this.wave;
    const r = this.rand();
    if (this.quizRule === 'sprint' && r > 0.1) return 'runner';
    if (w >= 5 && r < Math.min(0.06, 0.02 + (w - 5) * 0.008)) return 'brute';
    if (w >= 3 && r > 0.955 - Math.min(0.09, (w - 3) * 0.012)) {
      const pool: ZombieType[] = w >= 6 ? ['spitter', 'bloater', 'riot', 'screamer'] : w >= 4 ? ['spitter', 'bloater'] : ['bloater'];
      return pool[Math.floor(this.rand() * pool.length)];
    }
    if (w >= 3 && r < Math.min(0.4, 0.1 + (w - 3) * 0.04) + 0.08) return 'runner';
    if (w >= 4 && r > 0.82 && r < 0.85) return 'crawler';
    return 'walker';
  }

  private spawnZombie(): void {
    const zones = SPAWN_ZONES.filter((z) => {
      const g = this.gates.find((gg) => gg.id === z.gate);
      return g && this.wave >= g.activeFromWave;
    });
    // the campus is 360 m long: most come by the gate that is nearer to somebody, the rest take the long way round
    const near = (z: (typeof SPAWN_ZONES)[number]) => Math.min(400, ...this.survivors.filter((p) => p.alive && p.kind === 'player').map((p) => Math.hypot(p.pos.x - z.pts[0][0], p.pos.z - z.pts[0][1])));
    const wt = zones.map((z) => 1 / (40 + near(z)) ** 1.5);
    let r = this.rand() * wt.reduce((q, v) => q + v, 0);
    const zone = zones[wt.findIndex((v) => (r -= v) <= 0)] ?? SPAWN_ZONES[0];
    let pos: V2 | null = null;
    for (let tries = 0; tries < 12; tries++) {
      const base = zone.pts[Math.floor(this.rand() * zone.pts.length)];
      const x = base[0] + (this.rand() - 0.5) * 8, z = base[1] + (this.rand() - 0.5) * 8;
      if (this.nav.isBlocked(x, z, terrainY(x, z))) continue;
      // (behind a wall from the point it was meant for, like the closed part of the cricket ground, it could stand for ever and the wave would not end)
      const off = Math.hypot(x - base[0], z - base[1]);
      if (off > 0.3 && this.collision.raycast(base[0], terrainY(base[0], base[1]) + 1, base[1], (x - base[0]) / off, 0, (z - base[1]) / off, off + 0.3)) continue;
      let tooClose = false;
      for (const s of this.survivors) if (s.alive && Math.hypot(s.pos.x - x, s.pos.z - z) < 22) tooClose = true;
      if (tooClose) continue;
      pos = [x, z];
      break;
    }
    if (!pos) return;
    this.spawnAt(this.pickZombieType(), pos[0], terrainY(pos[0], pos[1]), pos[1]);
    this.toSpawn--;
  }

  /** Health of a new infected of this type right now: base × progress × difficulty. */
  private hpScale(): number {
    const grow = this.mode === 'campaign' ? 1 + this.heat * 0.16 : 1 + (this.wave - 1) * 0.13;
    return grow * (this.opts.hpDifficulty ?? this.opts.difficulty);
  }

  /** Bring one infected into the world. `dormant` ones idle about until woken. */
  spawnAt(type: ZombieType, x: number, y: number, z: number, o: { dormant?: boolean; act?: Zombie['anim']['act']; area?: string; yaw?: number } = {}): Zombie {
    const d = ENEMIES[type];
    const q = new Zombie();
    q.type = type;
    q.variant = Math.floor(this.rand() * SCENE_BODY);
    q.speed = d.speed + this.rand() * d.speedVar + (type === 'walker' ? Math.min(0.8, (this.mode === 'campaign' ? this.heat * 1.6 : this.wave) * 0.06) : 0);
    q.maxHealth = d.hp * (type === 'proctor' ? 1 : this.hpScale());
    q.health = q.maxHealth;
    q.damage = Math.round(d.damage * (this.opts.danger ?? 1));
    q.scale = d.scale + this.rand() * d.scaleVar;
    q.radius = d.radius;
    q.height = d.height;
    q.pos.set(x, y, z);
    q.yaw = o.yaw ?? this.rand() * Math.PI * 2;
    q.snapshotPrev();
    q.groanT = 1 + this.rand() * 6;
    q.retargetT = this.rand() * 0.5;
    q.actCd = 1.5 + this.rand() * 2;
    if (type === 'riot') { q.anim.armor = 1; q.helmet = HELMET_HP * this.hpScale(); }
    if (o.dormant) {
      q.dormant = true;
      q.homeX = x; q.homeZ = z;
      q.wanderYaw = q.yaw;
      q.senseT = this.rand() * 0.4;
      q.anim.act = o.act ?? 'idle';
    }
    q.area = o.area ?? '';
    this.zombies.push(q);
    return q;
  }

  private updateTimeOfDay(dt: number): void {
    if (this.mode === 'campaign') return; // the story moves the clock
    const target = this.state === 'intro' ? 0.02 : Math.min(1, 0.03 + Math.max(0, this.wave - 0.4) * 0.11);
    this.timeOfDay += (target - this.timeOfDay) * Math.min(1, dt * 0.05);
  }

  private updateFields(dt: number): void {
    this.fieldT -= dt;
    if (this.fieldT > 0) return;
    this.fieldT = 0.3;
    const targets = this.survivors.filter((s) => s.alive && !s.civil && !this.inSafeZone(s.pos.x, s.pos.y, s.pos.z)).map((s) => ({ x: s.pos.x, y: s.pos.y, z: s.pos.z }));
    if (targets.length) this.nav.request('zombie', targets);
    const p = this.player;
    if (p && p.alive && this.brains.size) this.nav.request('player', [{ x: p.pos.x, y: p.pos.y, z: p.pos.z }], 12000); // the squad follows it
  }

  // ---------------------------------------------------------------------------------------------
  // Spatial hash for zombies
  // ---------------------------------------------------------------------------------------------
  private rebuildSpatial(): void {
    this.zSpatial.fill(-1);
    if (this.zNext.length < this.zombies.length) this.zNext = new Int32Array(this.zombies.length * 2);
    const b = WORLD_BOUNDS;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (!z.alive) continue;
      const cx = Math.floor((z.pos.x - b.minX) / 2), cz = Math.floor((z.pos.z - b.minZ) / 2);
      if (cx < 0 || cz < 0 || cx >= this.spW || cz >= this.spH) continue;
      const c = cz * this.spW + cx;
      this.zNext[i] = this.zSpatial[c];
      this.zSpatial[c] = i;
    }
  }

  forZombiesNear(x: number, z: number, r: number, fn: (zb: Zombie, i: number) => void): void {
    const b = WORLD_BOUNDS;
    const x0 = Math.max(0, Math.floor((x - r - b.minX) / 2)), x1 = Math.min(this.spW - 1, Math.floor((x + r - b.minX) / 2));
    const z0 = Math.max(0, Math.floor((z - r - b.minZ) / 2)), z1 = Math.min(this.spH - 1, Math.floor((z + r - b.minZ) / 2));
    for (let cz = z0; cz <= z1; cz++)
      for (let cx = x0; cx <= x1; cx++) {
        let i = this.zSpatial[cz * this.spW + cx];
        while (i >= 0) {
          fn(this.zombies[i], i);
          i = this.zNext[i];
        }
      }
  }

  private separate(): void {
    // zombie-zombie and zombie-survivor soft separation
    for (let i = 0; i < this.zombies.length; i++) {
      const a = this.zombies[i];
      if (!a.alive || a.mantle) continue;
      this.forZombiesNear(a.pos.x, a.pos.z, 1.2, (b, j) => {
        if (j <= i || !b.alive || b.mantle || Math.abs(b.pos.y - a.pos.y) > 1.2) return;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const nx = dx / d, nz = dz / d;
          a.pos.x -= nx * push; a.pos.z -= nz * push;
          b.pos.x += nx * push; b.pos.z += nz * push;
        }
      });
    }
    // a climbing body is on a scripted path and is left alone
    for (const s of this.survivors) {
      if (!s.alive || s.mantle || s.rideId) continue;
      this.rides.pushOut(s);
      this.forZombiesNear(s.pos.x, s.pos.z, 1.2, (z) => {
        if (!z.alive || z.mantle || passable(z) || Math.abs(z.pos.y - s.pos.y) > 1.2) return;
        const dx = s.pos.x - z.pos.x, dz = s.pos.z - z.pos.z;
        const min = s.radius + bulk(z);
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = min - d, give = z.stunT > 1 ? 0.15 : 0.6;
          // survivors get shoved more (zombies are relentless; one who stands there dazed is pushed aside instead)
          s.pos.x += (dx / d) * push * give; s.pos.z += (dz / d) * push * give;
          z.pos.x -= (dx / d) * push * (1 - give); z.pos.z -= (dz / d) * push * (1 - give);
        }
      });
      for (const o of this.survivors) {
        if (o === s || !o.alive || o.id < s.id || o.mantle || o.rideId || Math.abs(o.pos.y - s.pos.y) > 1.2) continue;
        const dx = o.pos.x - s.pos.x, dz = o.pos.z - s.pos.z;
        const min = s.radius + o.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          s.pos.x -= (dx / d) * push; s.pos.z -= (dz / d) * push;
          o.pos.x += (dx / d) * push; o.pos.z += (dz / d) * push;
        }
      }
      if (s.civil && this.gates.some((g) => g.ajar && distToSegment(s.pos.x, s.pos.z, g.a[0], g.a[1], g.b[0], g.b[1]) < s.radius + 0.9)) continue; // on the way in through a gate that is held open
      if (this.levels) {
        this.collision.resolveBody(s.pos, s.radius, s.pos.y, s.height);
        // after every move and push this tick: nobody leaves the campus over a wall, gate or the median
        this.collision.clampLip(s.pos, s.pos.y);
      } else this.collision.resolveCircle(s.pos, s.radius, s.pos.y + 0.3);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Multi-level movement
  // ---------------------------------------------------------------------------------------------
  /**
   * Collide a walker at its body height, then follow the ground: snap onto steps/ramps (up to STEP_UP up, a bit
   * more down), fall off ledges under gravity, bump heads on ceilings. Returns the fall height on landing (else 0).
   */
  moveBody(a: Walker, dt: number): number {
    const c = this.collision;
    c.resolveBody(a.pos, a.radius, a.pos.y, a.height);
    if (a.grounded) {
      const g = c.groundAt(a.pos.x, a.pos.z, a.pos.y + STEP_UP);
      if (a.pos.y - g <= 0.65) { a.pos.y = g; a.vy = 0; return 0; }
      a.grounded = false;
      a.vy = 0;
    }
    const y0 = a.pos.y;
    a.vy -= GRAVITY * dt;
    a.pos.y += a.vy * dt;
    if (a.vy > 0) {
      const ceil = c.ceilingAt(a.pos.x, a.pos.z, y0 + a.height - 0.05);
      if (a.pos.y + a.height > ceil) { a.pos.y = ceil - a.height; a.vy = 0; }
    }
    // on the way down the query reaches as high as resolveBody lets a body over a top, else one sinks into the solid under it
    const g = c.groundAt(a.pos.x, a.pos.z, Math.max(y0, a.pos.y) + (a.vy < 0 ? STEP_UP : 0.05));
    if (a.pos.y <= g) {
      const v = -a.vy;
      a.pos.y = g;
      a.vy = 0;
      a.grounded = true;
      return v > 0 ? (v * v) / (2 * GRAVITY) : 0;
    }
    return 0;
  }

  /**
   * A player's step from (ox, oz) to their present position ends at the edge of a deadly fall and of places that are not part of
   * the map: a railing can be hopped over, and behind it may be a shaft or the inside of a building nobody ever built. In the air
   * the edge is felt half a metre ahead, so that nobody comes to stand on the railing either.
   */
  keepIn(p: Pick<Survivor, 'pos' | 'vel' | 'grounded'>, ox: number, oz: number): void {
    const x = p.pos.x, z = p.pos.z, dx = x - ox, dz = z - oz, d = Math.hypot(dx, dz), y = p.pos.y;
    if (d < 1e-5) return;
    const k = p.grounded ? 0 : 0.55;
    const bad = (ax: number, az: number, ux: number, uz: number): boolean => {
      if (this.abyss(ax, y, az, ox, oz)) return true;
      for (let i = 0; k && i < 8; i++) { const vx = Math.cos(i * Math.PI / 4), vz = Math.sin(i * Math.PI / 4); if (vx * ux + vz * uz > 0.6 && this.abyss(ax + vx * k, y, az + vz * k, ox, oz)) return true; }
      return false;
    };
    if (!bad(x, z, dx / d, dz / d) || this.abyss(ox, y, oz, ox, oz)) return;
    // along the edge, if one of the two directions is clear
    if (Math.abs(dx) > 1e-5 && !bad(x, oz, Math.sign(dx), 0)) { p.pos.z = oz; p.vel.z = 0; return; }
    p.pos.x = ox; p.vel.x = 0;
    if (Math.abs(dz) > 1e-5 && !bad(ox, z, 0, Math.sign(dz))) return;
    p.pos.z = oz; p.vel.z = 0;
  }

  /** Does whoever goes from (ox, y, oz) over (x, z) fall to death or out of the map? */
  abyss(x: number, y: number, z: number, ox: number, oz: number): boolean {
    const g = this.collision.groundAt(x, z, y + 0.05), fall = y - g;
    if (fall < 2.6) return false;
    if (fall > DEADLY_FALL || !(this.nav instanceof LayeredNav)) return fall > DEADLY_FALL;
    const part = this.nav.region(x, g, z);
    return part < 0 || (part !== this.nav.region(PLAYER_SPAWN[0], terrainY(PLAYER_SPAWN[0], PLAYER_SPAWN[1]), PLAYER_SPAWN[1]) && part !== this.nav.region(ox, y, oz));
  }

  /** Horizontal collision for AI bodies (flat: legacy 2D push-out; levels: body collision + ground following). */
  collideWalker(a: Walker, dt: number): void {
    if (this.safeZones.length && a instanceof Zombie) {
      // the safe room's threshold: slide back out through the nearest side
      for (const q of this.safeZones) {
        if (a.pos.y < q.y0 || a.pos.y > q.y1 || a.pos.x < q.x0 || a.pos.x > q.x1 || a.pos.z < q.z0 || a.pos.z > q.z1) continue;
        const l = a.pos.x - q.x0, r = q.x1 - a.pos.x, u = a.pos.z - q.z0, d = q.z1 - a.pos.z, m = Math.min(l, r, u, d);
        if (m === l) a.pos.x = q.x0; else if (m === r) a.pos.x = q.x1; else if (m === u) a.pos.z = q.z0; else a.pos.z = q.z1;
      }
    }
    if (this.levels) { if (a instanceof Zombie && a.radius > NAV_RADIUS + 0.06) this.squeeze(a, dt); else this.moveBody(a, dt); }
    else this.collision.resolveCircle(a.pos, a.radius, 0.3);
  }

  /**
   * The walk map is drawn for people (NAV_RADIUS); the broad ones would push against the corner of a gap for ever. One that does not
   * get on turns its shoulder, ducks, and goes through with the size of a person, until there is room for all of it again.
   */
  private squeeze(z: Zombie, dt: number): void {
    const want = Math.hypot(z.pos.x - z.prev.x, z.pos.z - z.prev.z), r = z.radius, h = z.height;
    if (z.squeezing) { z.radius = NAV_RADIUS - 0.02; z.height = Math.min(h, AGENT_HEIGHT); }
    this.moveBody(z, dt);
    z.radius = r; z.height = h;
    const got = Math.hypot(z.pos.x - z.prev.x, z.pos.z - z.prev.z);
    z.stuckT = want > 0.4 * dt && got < want * 0.4 ? z.stuckT + dt : Math.max(0, z.stuckT - dt);
    if (!z.squeezing) z.squeezing = z.stuckT > 0.45;
    else if (z.stuckT < 0.2) { _room.copy(z.pos); if (!this.collision.resolveBody(_room, r, z.pos.y, h)) z.squeezing = false; }
  }

  /**
   * AI climb: a grounded body whose next step (nav node or chase target) is more than STEP_UP above its feet starts a
   * timed climb when ledgeAt finds a climbable top ahead along (dx, dz). The caller ignores its steering while it runs.
   */
  tryClimb(a: Survivor | Zombie, dx: number, dz: number, nextY: number, dur: number): boolean {
    if (!this.levels || !a.grounded || nextY <= a.pos.y + STEP_UP + 0.02) return false;
    const l = this.collision.ledgeAt(a.pos.x, a.pos.z, dx, dz, a.pos.y, a.radius);
    if (!l) return false;
    this.startClimb(a, l, dur);
    return true;
  }

  private startClimb(a: Survivor | Zombie, l: { x: number; y: number; z: number }, dur: number): void {
    a.mantle = { t: 0, dur, fx: a.pos.x, fy: a.pos.y, fz: a.pos.z, tx: l.x, ty: l.y, tz: l.z };
    a.vel.set(0, 0, 0);
    a.grounded = false;
  }

  /**
   * Where `n` should stand to get out of the player's aim corridor, measured from `from` (its post in hold mode, else
   * where it stands), or null when `from` is clear of the corridor or no spot beside it is safe. The near side is
   * tried first, then the far side; a spot must be walkable ground on the same level, not a boundary top, and in plain
   * sight, so the sidestep never walks into a wall, off a stack tier or wall top, or along a detour.
   */
  private aimSidestep(p: Survivor, from: THREE.Vector3, n: Survivor, out: THREE.Vector3): THREE.Vector3 | null {
    const ox = p.aimOrigin.x, oz = p.aimOrigin.z;
    const fx = -Math.sin(p.aimYaw), fz = -Math.cos(p.aimYaw);
    const rx = from.x - ox, rz = from.z - oz;
    if (rx * fx + rz * fz <= 0) return null;
    const d = distToSegment(from.x, from.z, ox, oz, ox + fx * AIM_CLEAR_LEN, oz + fz * AIM_CLEAR_LEN);
    if (d >= AIM_CLEAR_R) return null;
    // (−fz, fx) points to the side `from` is on when s0 = 1
    const s0 = fx * rz - fz * rx >= 0 ? 1 : -1;
    for (const s of [s0, -s0]) {
      const m = (AIM_CLEAR_R + 0.8 + (s === s0 ? -d : d)) * s;
      out.set(from.x - fz * m, n.pos.y, from.z + fx * m);
      if (this.canStepTo(n, out)) return out;
    }
    return null;
  }

  /** Can `n` walk straight to (to.x, to.z) and stand there on the level it is on? */
  private canStepTo(n: Survivor, to: THREE.Vector3): boolean {
    const y = n.pos.y;
    if (this.nav.isBlocked(to.x, to.z, y)) return false;
    if (this.levels) {
      if (Math.abs(this.collision.groundAt(to.x, to.z, y + STEP_UP) - y) > STEP_UP) return false;
      if (this.collision.lipTopAt(to.x, to.z, y + 0.05, y + CLIMB_MAX + 0.05)) return false;
    }
    // knee height catches planters and benches the body can't step over; gates count as solid (bars stop bodies)
    const c = this.collision;
    return c.los(n.pos.x, y + 0.5, n.pos.z, to.x, y + 0.5, to.z, true) && c.los(n.pos.x, y + 1.2, n.pos.z, to.x, y + 1.2, to.z, true);
  }

  /** Advance a timed climb: no collision or steering until it ends, grounded and at rest (a gate top is 0.5 m wide). */
  private stepClimb(a: Survivor | Zombie, dt: number): void {
    const m = a.mantle!;
    m.t += dt / m.dur;
    const t = Math.min(1, m.t), s = t * t * (3 - 2 * t);
    a.pos.set(m.fx + (m.tx - m.fx) * s, m.fy + (m.ty - m.fy) * Math.min(1, t * 1.6), m.fz + (m.tz - m.fz) * s);
    if (m.t >= 1) {
      a.mantle = null;
      a.grounded = true;
      a.vy = 0;
      a.vel.set(0, 0, 0);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Survivors: shared
  // ---------------------------------------------------------------------------------------------
  private updateSurvivorCommon(s: Survivor, dt: number): void {
    s.sinceDamage += dt;
    s.sinceFire += dt;
    s.sinceShout += dt;
    if (s.grace > 0) s.grace -= dt;
    s.fireCd -= dt;
    s.bloom = Math.max(0, s.bloom - dt * 2.2);
    const a = s.anim;
    a.fireT = s.sinceFire;
    a.hitT += dt;
    a.weapon = s.slot?.id ?? null;
    a.downed = s.downed;
    a.dead = !s.alive;
    const quick = s.perks.includes('noodles');
    // players' wounds only close up to the next quarter by themselves; healing items do the rest
    const healTo = s.kind === 'npc' ? s.maxHealth : Math.min(s.maxHealth, Math.ceil((s.health + 0.01) / (s.maxHealth / 4)) * (s.maxHealth / 4));
    if (!s.downed && s.sinceDamage > (quick ? 2.8 : 5) && s.health < healTo) s.health = Math.min(healTo, s.health + dt * (s.kind === 'npc' ? 6 : quick ? 15 : 9));
    s.chainT += dt;
    if (s.chainT > CHAIN.window) s.chain = 0;
    if (s.dodgeT >= 0) { s.dodgeT += dt / DODGE.dur; if (s.dodgeT >= 1) s.dodgeT = -1; }
    a.dodgeP = s.dodgeT;
    if (s.healT >= 0) {
      s.healT += dt / HEAL.dur;
      if (s.healT >= 1) {
        s.healT = -1;
        s.heals = Math.max(0, s.heals - 1);
        s.health = Math.min(s.maxHealth, s.health + HEAL.amount);
        this.events.emit('heal', { playerId: s.id, position: s.pos.clone() });
      }
    }
    a.healP = s.healT;
    a.tumbleP = s.tumbleT;
    if (s.downed && s.selfRevive && s.bleedout < 26.5) {
      s.selfRevive = false;
      this.revive(s, s.id);
      this.events.emit('message', { text: 'The antiserum burns through you. You are back up.', kind: 'good', to: s.id });
    }
    // reload progress
    if (s.reloadT >= 0) {
      const d = s.def;
      const prevP = s.reloadT / s.reloadDur;
      s.reloadT += dt;
      const p = s.reloadT / s.reloadDur;
      if (!d.perShell) {
        if (prevP < 0.3 && p >= 0.3) this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: 'magOut', position: s.pos });
        if (prevP < 0.7 && p >= 0.7) this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: 'magIn', position: s.pos });
      }
      if (p >= 1) {
        const slot = s.slot;
        if (d.perShell) {
          if (slot.reserve > 0 || s.infiniteReserve) {
            slot.mag++;
            if (!s.infiniteReserve) slot.reserve--;
            this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: 'magIn', position: s.pos });
          }
          if (slot.mag < d.mag && (slot.reserve > 0 || s.infiniteReserve)) s.reloadT = 0;
          else { s.reloadT = -1; this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: 'rack', position: s.pos }); }
        } else {
          const need = d.mag - slot.mag;
          const take = s.infiniteReserve ? need : Math.min(need, slot.reserve);
          slot.mag += take;
          if (!s.infiniteReserve) slot.reserve -= take;
          s.reloadT = -1;
          this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: 'end', position: s.pos });
        }
      }
    }
    a.reloading = s.reloadT >= 0;
    a.reloadP = s.reloadT >= 0 ? s.reloadT / s.reloadDur : 0;
    if (s.switchT >= 0) {
      s.switchT += dt / 0.4;
      if (s.switchT >= 1) s.switchT = -1;
    }
    a.switchP = s.switchT;
    // melee swing
    if (s.meleeT >= 0) {
      s.meleeT += dt / 0.7;
      if (!s.meleeDone && s.meleeT > 0.38) { s.meleeDone = true; this.meleeHit(s); }
      if (s.meleeT >= 1) s.meleeT = -1;
    }
    a.meleeP = s.meleeT;
    // grenade throw: the grenade leaves the hand part-way through (downed mid-throw cancels it, see damageSurvivor)
    if (s.throwT >= 0) {
      const before = s.throwT;
      s.throwT += dt / GRENADE.throwDur;
      if (before < GRENADE.releaseAt && s.throwT >= GRENADE.releaseAt && s.active) this.releaseGrenade(s);
      if (s.throwT >= 1) s.throwT = -1;
    }
    a.throwP = s.throwT;
    // downed / bleed-out
    if (s.downed) {
      if (!this.shared.scene) s.bleedout -= dt;
      if (s.bleedout <= 0) this.killSurvivor(s);
    }
    // footsteps
    const sp = Math.hypot(s.vel.x, s.vel.z);
    a.speed = sp;
    if (sp > 0.5 && s.grounded && !s.rideId && s.tumbleT < 0) {
      s.stepAcc += sp * dt;
      const stride = sp > 5 ? 1.8 : sp > 3 ? 1.5 : 1.0;
      if (s.stepAcc > stride) {
        s.stepAcc = 0;
        this.events.emit('footstep', { actorId: s.id, position: s.pos, surface: 'concrete', loud: sp > 5 });
      }
    }
    this.locoHints(s);
  }

  /** Locomotion hints for the animation layer: speed, velocity relative to facing (strafe blend), airborne. */
  private locoHints(s: Survivor): void {
    const a = s.anim;
    const sp = Math.hypot(s.vel.x, s.vel.z);
    a.speed = sp;
    const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    const fx = -sn, fz = -cs, rx = cs, rz = -sn;
    const ref = Math.max(1, sp);
    a.localZ = (s.vel.x * fx + s.vel.z * fz) / ref;
    a.localX = (s.vel.x * rx + s.vel.z * rz) / ref;
    a.airborne = !s.grounded;
    if (s.rideId) a.speed = a.localX = a.localZ = 0;
  }

  private startReload(s: Survivor): void {
    const d = s.def;
    if (d.kind !== 'gun' || s.reloadT >= 0 || s.throwT >= 0 || s.healT >= 0) return;
    if (s.slot.mag >= d.mag) return;
    if (s.slot.reserve <= 0 && !s.infiniteReserve) return;
    s.reloadT = 0;
    s.reloadTry = 0;
    s.hot = 0;
    s.reloadDur = d.reload / (s.perks.includes('coffee') ? 1.5 : 1);
    s.healT = -1;
    this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: 'start', position: s.pos });
    if (s.kind === 'npc') this.bark(s, 'reloading', 0.6);
  }

  /**
   * R again during a reload, at share `at` of it (a co-op client sends what it saw): inside the weapon's window the
   * magazine is home at once and hits harder, outside it the reload drags on. One try each.
   */
  private timeReload(s: Survivor, at: number): void {
    const d = s.def;
    if (d.perShell || s.reloadTry || at < 0.12 || s.reloadT / s.reloadDur > 0.93) return;
    const [a, b] = reloadZone(d.id);
    const ok = at >= a && at <= b;
    s.reloadTry = ok ? 1 : -1;
    if (ok) { s.reloadT = Math.max(s.reloadT, s.reloadDur * 0.94); s.hot = d.mag; if (s.kind === 'player') this.assignments.did('reload'); }
    else { const k = s.reloadT / s.reloadDur; s.reloadDur *= 1.35; s.reloadT = k * s.reloadDur; }
    this.events.emit('reload', { actorId: s.id, weapon: d.id, stage: ok ? 'clean' : 'fumble', position: s.pos });
  }

  private switchWeapon(s: Survivor, idx: number): void {
    if (idx < 0 || idx >= s.weapons.length || idx === s.current || s.throwT >= 0) return;
    s.hot = 0;
    s.current = idx;
    s.reloadT = -1;
    s.meleeT = -1;
    s.healT = -1;
    s.switchT = 0;
    this.events.emit('weaponSwitch', { actorId: s.id, weapon: s.slot.id });
  }

  // ---------------------------------------------------------------------------------------------
  // Player
  // ---------------------------------------------------------------------------------------------
  private updatePlayer(p: Survivor, input: PlayerInput | undefined, dt: number): void {
    if (!input) return;
    if (p.rideId) input = this.rides.hands(p, input);
    p.aimYaw = input.yaw;
    p.aimPitch = input.pitch;
    p.anim.aimPitch = input.pitch;
    const def = p.def;
    const wantsAim = input.aim && def.kind === 'gun';
    // aim origin/dir for this tick: the render camera when the client supplied one, else the sim's own camera pose.
    // Runs every tick (not just on fire) since the squad's aim-corridor check reads p.aimOrigin off the player.
    if (Number.isFinite(input.camX)) {
      p.aimOrigin.set(input.camX, input.camY, input.camZ);
      forwardFromYawPitch(input.yaw, input.pitch, _camDir);
    } else {
      cameraPose(p.pos, input.yaw, input.pitch, wantsAim ? 1 : 0, p.aimOrigin, _camDir);
    }
    if (p.downed) {
      p.vel.set(0, 0, 0);
      p.aiming = false;
      p.anim.aiming = false;
      // downed mid-climb or mid-air: drop to the floor instead of hanging on the ledge face out of revive reach
      p.mantle = null;
      if (this.levels) this.moveBody(p, dt);
      return;
    }
    // weapon switching
    const ch = this.shared.choice;
    if (ch && input.weaponSlot >= 0 && input.weaponSlot < ch.options.length) { ch.votes[p.id] = input.weaponSlot; this.touch(); }
    else if (input.weaponSlot >= 0) this.switchWeapon(p, input.weaponSlot);
    else if (input.weaponScroll) this.switchWeapon(p, (p.current + input.weaponScroll + p.weapons.length) % p.weapons.length);
    if (input.reload) { if (p.reloadT >= 0) this.timeReload(p, input.remote ? input.reloadAt : p.reloadT / p.reloadDur); else this.startReload(p); }
    if (input.shout) this.tricks.rollCall(p);
    // a shell-by-shell reload stops for a shot
    if (def.perShell && p.reloadT >= 0 && input.fire && !p.prevFire && p.slot.mag > 0) p.reloadT = -1;
    if (input.torch) p.flashlight = !p.flashlight;
    if (input.swapThrow) {
      const has = (k: ThrowKind) => this.throwCount(p, k) > 0;
      const i = THROWS.indexOf(p.throwKind);
      p.throwKind = [1, 2, 3].map((k) => THROWS[(i + k) % 3]).find(has) ?? THROWS[(i + 1) % 3];
    }
    if (input.heal && p.healT < 0) {
      if (p.heals <= 0) this.events.emit('message', { text: 'Nothing to heal with: search for tulsi or a medkit', kind: 'warn', to: p.id });
      else if (p.health < p.maxHealth && p.reloadT < 0 && p.meleeT < 0) { p.healT = 0; this.events.emit('used', { thing: 'heal', prop: 'heal', playerId: p.id, position: p.pos.clone() }); }
    }

    const sprinting = input.sprint && input.moveZ > 0.1 && !wantsAim && !input.fire && p.reloadT < 0 && p.healT < 0 && !p.winded;
    p.aiming = wantsAim;
    p.anim.aiming = wantsAim || (input.fire && def.kind === 'gun') || p.sinceFire < 0.8;

    if (input.remote) {
      // co-op: the player moved on their own machine; take the pose as given
      this.applyPose(p, input);
      if (input.tumbling) p.tumbleT = p.tumbleT < 0 ? 0 : Math.min(0.99, p.tumbleT + dt / RIDE.tumble); else p.tumbleT = -1;
      if (p.rideId) { this.rides.net.pose(p, input.ride, input.poseSeq, dt); const q = p.anim.mount; if (q) q.on = Math.min(1, q.on + dt / RIDE.mount); }
      if (input.pClimb) { p.prevFire = input.fire; return; }
    } else if (this.movePlayer(p, input, dt, sprinting, wantsAim)) {
      p.prevFire = input.fire;
      return;
    }

    // melee (bat equipped + fire, or quick melee key)
    if ((input.melee || (def.kind === 'melee' && input.fire && !p.prevFire)) && p.meleeT < 0 && p.switchT < 0 && p.throwT < 0) {
      p.meleeT = 0;
      p.meleeDone = false;
      p.reloadT = -1;
      p.healT = -1;
      p.stamina = Math.max(0, p.stamina - STAMINA.shove);
      p.sinceStamina = 0;
      this.events.emit('meleeSwing', { actorId: p.id, position: p.pos });
    }
    // shooting
    if (def.kind === 'gun' && input.fire && p.fireCd <= 0 && p.reloadT < 0 && p.switchT < 0 && p.meleeT < 0 && p.throwT < 0 && p.healT < 0 && p.dodgeT < 0) {
      const semiOk = def.auto || !p.prevFire;
      if (semiOk) {
        if (p.slot.mag <= 0) {
          if (!p.prevFire) { this.events.emit('dryFire', { actorId: p.id, position: p.pos }); this.startReload(p); }
          p.fireCd = 0.25;
          if (p.slot.reserve <= 0 && !p.prevFire) this.events.emit('message', { text: 'Out of ammo — find an ammo crate (E)', kind: 'warn', to: p.id });
        } else {
          _aimPivot.set(p.pos.x, p.pos.y + CAM.pivotY, p.pos.z);
          const aimPoint = this.aimPoint(p.aimOrigin, _camDir, 250, _v3, _aimPivot);
          const muzzle = this.muzzlePos(p, _v);
          this.fire(p, muzzle, aimPoint, wantsAim);
        }
      }
    }
    p.prevFire = input.fire;
    // grenade: G pulls the pin (cancelling a reload); updateSurvivorCommon lets it go along the aim part-way through
    if (input.grenade && p.throwT < 0) {
      if (!this.throwCount(p, p.throwKind)) p.throwKind = THROWS.find((k) => this.throwCount(p, k) > 0) ?? p.throwKind;
      if (!this.throwCount(p, p.throwKind)) this.events.emit('message', { text: 'Nothing to throw: grenade crates and searches restock you', kind: 'warn', to: p.id });
      else if (p.meleeT < 0 && p.switchT < 0) {
        p.throwT = 0;
        p.reloadT = -1;
        this.events.emit('grenadeThrow', { actorId: p.id, stage: 'pin', position: p.pos });
      }
    }

    // interaction
    this.handleInteract(p, input, dt);
  }

  /**
   * One tick of the player's own movement: climb, walk/sprint, jump or mantle, gravity, landing, facing. Returns true
   * while a climb runs (no firing or interaction that tick). A co-op client runs this alone for its local player.
   */
  private movePlayer(p: Survivor, input: PlayerInput, dt: number, sprinting: boolean, wantsAim: boolean): boolean {
    // mantle in progress: scripted climb, no collision, movement, firing or interaction
    if (p.tumbleT >= 0) { this.rides.tumble(p, dt); return true; }
    if (p.rideId) { this.rides.drive(p, input, dt); return p.tumbleT >= 0; }
    if (p.mantle) {
      this.stepClimb(p, dt);
      if (!p.mantle) { this.events.emit('land', { actorId: p.id, position: p.pos }); p.netLanded = true; }
      return true;
    }
    const def = p.def;

    // movement
    const f = forwardFromYawPitch(input.yaw, 0, _v);
    const r = rightFromYaw(input.yaw, _v2);
    let wx = r.x * input.moveX + f.x * input.moveZ;
    let wz = r.z * input.moveX + f.z * input.moveZ;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }
    // stamina: sprinting and dodging spend it, a short breather brings it back
    const smax = staminaMax(p);
    p.sinceStamina += dt;
    if (sprinting && wl > 0.1) { p.stamina -= STAMINA.sprint * dt; p.sinceStamina = 0; if (p.stamina <= 0) { p.stamina = 0; p.winded = true; } }
    else if (p.sinceStamina > STAMINA.delay) p.stamina = Math.min(smax, p.stamina + STAMINA.regen * (smax / STAMINA.max) * dt);
    if (p.winded && p.stamina > smax * 0.3) p.winded = false;
    if (input.dodge && p.grounded && p.dodgeT < 0 && p.throwT < 0 && wl > 0.1 && p.stamina >= STAMINA.dodge * 0.6) {
      p.dodgeT = 0;
      p.dodgeWX = wx / wl; p.dodgeWZ = wz / wl;
      p.stamina = Math.max(0, p.stamina - STAMINA.dodge);
      p.sinceStamina = 0;
      p.reloadT = -1;
      p.healT = -1;
      p.netDodged = true;
      this.events.emit('dodge', { actorId: p.id, position: p.pos });
    }
    if (p.dodgeT >= 0) {
      const sp = DODGE.speed * (1 - 0.75 * p.dodgeT * p.dodgeT);
      p.vel.x = p.dodgeWX * sp; p.vel.z = p.dodgeWZ * sp;
      const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
      p.anim.dodgeX = p.dodgeWX * cy - p.dodgeWZ * sy;
      p.anim.dodgeZ = -p.dodgeWX * sy - p.dodgeWZ * cy;
    } else {
      const speed = (sprinting ? 6.3 : wantsAim ? 2.3 : p.healT >= 0 ? 1.8 : 4.1) * def.moveMult;
      const accel = p.grounded ? 16 : 3;
      const k = Math.min(1, accel * dt);
      p.vel.x += (wx * speed - p.vel.x) * k;
      p.vel.z += (wz * speed - p.vel.z) * k;
    }
    // thrown about by a blow or a blast
    if (p.shoveX || p.shoveZ) {
      p.pos.x += p.shoveX * dt; p.pos.z += p.shoveZ * dt;
      const q = Math.max(0, 1 - dt * 5);
      p.shoveX *= q; p.shoveZ *= q;
      if (Math.abs(p.shoveX) + Math.abs(p.shoveZ) < 0.1) p.shoveX = p.shoveZ = 0;
    }
    // jump + gravity
    // jump: mantle onto a ledge ahead (move direction, else camera forward) when there is one, else a plain hop
    if (input.jump && p.grounded) {
      p.grounded = false;
      this.events.emit('jump', { actorId: p.id, position: p.pos });
      p.netJumped = true;
      const ml = Math.hypot(wx, wz);
      const l = this.levels ? this.collision.ledgeAt(p.pos.x, p.pos.z, ml > 0.1 ? wx / ml : f.x, ml > 0.1 ? wz / ml : f.z, p.pos.y, p.radius) : null;
      if (l) {
        this.startClimb(p, l, CLIMB_DUR.player);
        return true;
      }
      p.vy = 5.0;
    }
    if (this.levels) {
      const ox = p.pos.x, oz = p.pos.z;
      p.pos.x += p.vel.x * dt;
      p.pos.z += p.vel.z * dt;
      this.keepIn(p, ox, oz);
      const wasAir = !p.grounded;
      const fell = this.moveBody(p, dt);
      // (pushed out of a railing on its far side)
      if (this.abyss(p.pos.x, p.pos.y, p.pos.z, ox, oz) && !this.abyss(ox, p.pos.y, oz, ox, oz)) { p.pos.x = ox; p.pos.z = oz; }
      if (wasAir && p.grounded) {
        this.events.emit('land', { actorId: p.id, position: p.pos });
        p.netLanded = true;
        if (fell > SAFE_FALL) {
          const dmg = Math.round((fell - SAFE_FALL) * 14);
          if (this.role === 'client') p.pendingFall += dmg; // reported to the host, which applies it
          else this.damageSurvivor(p, dmg, null);
        }
      }
    } else {
      if (!p.grounded) {
        p.vy -= GRAVITY * dt;
        p.pos.y += p.vy * dt;
        if (p.pos.y <= 0) {
          p.pos.y = 0;
          p.grounded = true;
          this.events.emit('land', { actorId: p.id, position: p.pos });
          p.netLanded = true;
        }
      }
      p.pos.x += p.vel.x * dt;
      p.pos.z += p.vel.z * dt;
      this.collision.resolveCircle(p.pos, p.radius, p.pos.y + 0.3);
    }
    // the render camera follows the interpolated player, camAlpha of the way through this tick's movement
    p.aimOrigin.addScaledVector(_v3.subVectors(p.pos, p.prev), input.camAlpha);

    // facing: face the camera when aiming/shooting, otherwise the direction of travel
    const facingCam = p.anim.aiming || p.meleeT >= 0 || p.throwT >= 0;
    let targetYaw = p.yaw;
    if (facingCam) targetYaw = input.yaw;
    else if (Math.hypot(p.vel.x, p.vel.z) > 0.6) targetYaw = Math.atan2(-p.vel.x, -p.vel.z);
    p.yaw = turnToward(p.yaw, targetYaw, (facingCam ? 18 : 10) * dt);
    return false;
  }

  /** Co-op host: a remote player's pose as reported by their machine (plus the jump/land/fall they had there). */
  private applyPose(p: Survivor, input: PlayerInput): void {
    // a pose from before the client saw our last spawn/respawn would undo it: keep ours until it catches up
    if (input.poseTele !== (p.teleportSeq & 255)) { p.vel.set(0, 0, 0); return; }
    p.pos.set(input.px, input.py, input.pz);
    p.vel.set(input.vx, input.vy, input.vz);
    p.vy = input.vy;
    p.yaw = input.pyaw;
    p.grounded = input.pGrounded;
    p.mantle = null;
    if (input.jumped) this.events.emit('jump', { actorId: p.id, position: p.pos });
    if (input.dodge && p.dodgeT < 0) { p.dodgeT = 0; this.events.emit('dodge', { actorId: p.id, position: p.pos }); }
    if (input.landed) this.events.emit('land', { actorId: p.id, position: p.pos });
    if (input.fallDmg > 0) this.damageSurvivor(p, input.fallDmg, null);
  }

  private predFireCd = 0;
  private predPrevFire = false;

  /**
   * Co-op client: show our own shot (muzzle flash, tracer, sound, recoil) the tick the trigger is pulled instead of a
   * round trip later. Only a 'shot' event marked predicted; the host still decides hits, damage and ammo.
   */
  predictShot(dt: number, input: PlayerInput): void {
    const p = this.player;
    this.predFireCd -= dt;
    const pressed = input.fire && !this.predPrevFire;
    this.predPrevFire = input.fire;
    if (p?.rideId) input = this.rides.hands(p, input);
    if (!p || !p.active || p.mantle || !input.fire || this.predFireCd > 0) return;
    const d = p.def;
    if (d.kind !== 'gun' || p.reloadT >= 0 || p.switchT >= 0 || p.meleeT >= 0 || p.throwT >= 0 || p.slot.mag <= 0) return;
    if (!d.auto && !pressed) return;
    this.predFireCd = 60 / d.rpm;
    forwardFromYawPitch(input.yaw, input.pitch, _camDir);
    _fireOrigin.set(input.camX, input.camY, input.camZ);
    _aimPivot.set(p.pos.x, p.pos.y + CAM.pivotY, p.pos.z);
    const end = this.aimPoint(_fireOrigin, _camDir, 250, _v3, _aimPivot).clone();
    this.events.emit('shot', { shooterId: p.id, weapon: d.id, origin: this.muzzlePos(p, _v).clone(), end, hitSurface: null, predicted: true });
  }

  /** Co-op client: move the local player one fixed tick. Everything else comes from the host's snapshots. */
  predictLocal(dt: number, input: PlayerInput): void {
    const p = this.player;
    if (!p || !p.alive) return;
    p.snapshotPrev(); this.rides.net.step(dt);
    if (p.rideId) input = this.rides.hands(p, input);
    if (p.dodgeT >= 0) { p.dodgeT += dt / DODGE.dur; if (p.dodgeT >= 1) p.dodgeT = -1; }
    p.anim.dodgeP = p.dodgeT; p.anim.tumbleP = p.tumbleT;
    p.aimYaw = input.yaw;
    p.aimPitch = input.pitch;
    p.anim.aimPitch = input.pitch;
    const def = p.def;
    const wantsAim = input.aim && def.kind === 'gun';
    if (p.downed) {
      p.vel.set(0, 0, 0);
      p.aiming = false;
      p.anim.aiming = false;
      p.mantle = null;
      if (this.levels) this.moveBody(p, dt);
    } else {
      const sprinting = input.sprint && input.moveZ > 0.1 && !wantsAim && !input.fire && p.reloadT < 0 && p.healT < 0 && !p.winded;
      p.aiming = wantsAim;
      p.anim.aiming = wantsAim || (input.fire && def.kind === 'gun') || p.sinceFire < 0.8;
      this.movePlayer(p, input, dt, sprinting, wantsAim);
      if (input.melee && p.meleeT < 0) { p.stamina = Math.max(0, p.stamina - STAMINA.shove); p.sinceStamina = 0; }
      if (p.rideId) this.rides.settleOwn(p); else if (p.tumbleT < 0) { this.clientSeparate(p); this.bus.pushOut(p); this.rides.pushOut(p); }
    }
    this.locoHints(p);
  }

  /**
   * Co-op client: the host can't shove a player who moves on their own machine, so push our player out of the zombies
   * (and teammates) we're drawing, the share separate() would give a survivor, then back out of walls.
   */
  private clientSeparate(p: Survivor): void {
    if (p.mantle) return;
    const push = (x: number, z: number, y: number, r: number, k: number) => {
      if (Math.abs(y - p.pos.y) > 1.2) return;
      const dx = p.pos.x - x, dz = p.pos.z - z;
      const min = p.radius + r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 < 1e-6) return;
      const d = Math.sqrt(d2);
      p.pos.x += (dx / d) * (min - d) * k; p.pos.z += (dz / d) * (min - d) * k;
    };
    for (const z of this.zombies) if (z.alive && !passable(z)) push(z.pos.x, z.pos.z, z.pos.y, bulk(z), 0.6);
    for (const o of this.survivors) if (o !== p && o.alive) push(o.pos.x, o.pos.z, o.pos.y, o.radius, 0.5);
    if (this.levels) {
      this.collision.resolveBody(p.pos, p.radius, p.pos.y, p.height);
      this.collision.clampLip(p.pos, p.pos.y);
    } else this.collision.resolveCircle(p.pos, p.radius, p.pos.y + 0.3);
  }

  muzzlePos(s: Survivor, out: THREE.Vector3): THREE.Vector3 {
    const yaw = s.rideId ? s.aimYaw : s.yaw;
    const f = forwardFromYawPitch(yaw, 0, _muzF);
    const r = rightFromYaw(yaw, _dirR);
    const pistol = s.def.anim === 'pistol';
    return out.set(s.pos.x, s.pos.y + (pistol ? 1.42 : 1.38) - (s.rideId ? 0.08 : 0), s.pos.z).addScaledVector(r, pistol ? 0.18 : 0.22).addScaledVector(f, pistol ? 0.62 : 0.78);
  }

  /**
   * First thing the camera ray hits (static geometry or a zombie), or a far point.
   * `pivot` is the point near the player the ray should be judged from (e.g. the shoulder pivot): geometry or
   * zombies between `origin` and `pivot` are ignored, so a render camera sitting behind or beside the player
   * (far/high views, or one pulled through a wall) can't capture the aim on something in front of it.
   */
  aimPoint(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number, out: THREE.Vector3, pivot: THREE.Vector3): THREE.Vector3 {
    const tStart = Math.max(0, (pivot.x - origin.x) * dir.x + (pivot.y - origin.y) * dir.y + (pivot.z - origin.z) * dir.z);
    let best = maxDist;
    const h = this.collision.raycast(origin.x + dir.x * tStart, origin.y + dir.y * tStart, origin.z + dir.z * tStart, dir.x, dir.y, dir.z, maxDist - tStart, _hitRes, true);
    if (h) best = tStart + h.dist;
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const t = rayZombie(z, origin, dir, best);
      if (t && t.t < best && t.t >= tStart) best = t.t;
    }
    // don't aim at points behind/very close to the pivot (inside the shoulder zone)
    best = Math.max(best, tStart + 1.0);
    return out.copy(origin).addScaledVector(dir, best);
  }

  // ---------------------------------------------------------------------------------------------
  // Shooting
  // ---------------------------------------------------------------------------------------------
  /** Spread (rad) before the NPC accuracy/skill terms fire() adds on top: shared with playerSpread(). */
  private baseSpread(s: Survivor, aiming: boolean): number {
    const moving = Math.hypot(s.vel.x, s.vel.z) > 0.8;
    let spread = aiming ? s.def.spreadAim : s.def.spreadHip;
    spread *= (moving ? 1.5 : 1) * (1 + s.bloom) * (s.grounded ? 1 : 2);
    const ride = this.rides.drives(s); if (ride) spread *= RIDE.wobble * (1 + RIDE.wobbleV * ride.m.speed / ride.m.spec.top);
    return spread;
  }

  /**
   * Half-angle (rad) of the cone the local player's next shot is guaranteed to land within, for sizing the HUD
   * reticle: same bloom/moving/airborne terms fire() uses, scaled by perturb()'s worst case (its rand() floor of
   * 1e-6 caps the deviation any single pellet can get at spread * SPREAD_MAX).
   */
  playerSpread(): number {
    const p = this.player;
    if (!p || p.def.kind !== 'gun') return 0;
    return this.baseSpread(p, p.aiming) * SPREAD_MAX;
  }

  fire(s: Survivor, originIn: THREE.Vector3, target: THREE.Vector3, aiming: boolean): void {
    const d = s.def;
    const origin = _fireOrigin.copy(originIn); // callers pass scratch vectors; snapshot before tracing
    s.slot.mag--;
    s.hotShot = s.hot > 0;
    if (s.hot > 0) s.hot--;
    s.fireCd = 60 / d.rpm;
    s.sinceFire = 0;
    let spread = this.baseSpread(s, aiming);
    if (s.kind === 'npc') spread = spread * 1.2 + (1 - (this.brains.get(s.id)?.accuracy ?? 0.7)) * 0.05 + npcSkill(this.skillWave).spread;
    const dir = _fireDir.copy(target).sub(origin);
    const dist = dir.length();
    if (dist < 0.01) dir.set(-Math.sin(s.yaw), 0, -Math.cos(s.yaw));
    else dir.divideScalar(dist);
    // muzzle blocked by a wall right in front? shoot from slightly behind to avoid tunnelling
    let firstEnd: THREE.Vector3 | null = null;
    let firstSurface: SurfaceKind | null = null;
    for (let p = 0; p < Math.max(1, d.pellets); p++) {
      const pd = perturb(dir, spread, _pelletDir, this.rand);
      const res = d.id === 'arcgun' ? { end: origin.clone().addScaledVector(pd, 2), surface: null } : this.traceBullet(s, origin, pd, d);
      if (!firstEnd) { firstEnd = _endA.copy(res.end); firstSurface = res.surface; }
      else if (p < 4) this.events.emit('shot', { shooterId: s.id, weapon: d.id, origin: origin.clone(), end: res.end.clone(), hitSurface: res.surface });
    }
    if (d.id === 'arcgun') this.arcChain(s, origin, dir, d);
    this.noise(origin, NOISE[d.id] ?? 34);
    s.bloom = Math.min(1.6, s.bloom + (d.pellets > 1 ? 0.6 : 0.22));
    this.events.emit('shot', { shooterId: s.id, weapon: d.id, origin: origin.clone(), end: firstEnd!.clone(), hitSurface: firstSurface });
    if (s.slot.mag <= 0 && (s.slot.reserve > 0 || s.infiniteReserve) && s.kind === 'npc') this.startReload(s);
  }

  private traceBullet(s: Survivor, origin: THREE.Vector3, dir: THREE.Vector3, d: WeaponDef): { end: THREE.Vector3; surface: SurfaceKind | null } {
    const sh = this.collision.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, d.range, _hitRes, true);
    const maxT = sh ? sh.dist : d.range;
    // collect zombie hits
    _hits.length = 0;
    for (const z of this.zombies) {
      if (!z.alive) continue;
      // quick reject by distance to ray
      const t = rayZombie(z, origin, dir, maxT);
      if (t) _hits.push({ z, t: t.t, head: t.head });
    }
    _hits.sort((a, b) => a.t - b.t);
    const gas = s.kind === 'player' ? this.tricks.ray(origin, dir, maxT) : null;
    let pen = d.penetration + 1;
    let endT = maxT;
    let surface: SurfaceKind | null = sh ? sh.surface : null;
    for (const h of _hits) {
      if (pen <= 0) break;
      const fall = h.t > d.falloffStart ? Math.max(0.45, 1 - (h.t - d.falloffStart) / (d.range - d.falloffStart)) : 1;
      const dmg = d.damage * (h.head ? d.headMult : 1) * fall * (pen < d.penetration + 1 ? 0.7 : 1) * (s.kind === 'npc' ? npcSkill(this.skillWave).dmg * this.squadK : s.hotShot ? 1.25 : 1);
      const point = _hitPoint.copy(origin).addScaledVector(dir, h.t);
      this.damageZombie(h.z, dmg, s, point, dir, h.head, d);
      pen--;
      if (pen <= 0) { endT = h.t; surface = 'flesh'; }
    }
    if (gas && gas.t <= endT + 0.3) this.tricks.ignite(gas.b, s.id);
    if (surface === 'metal' && sh && sh.tag === 'prop' && s.kind === 'player') this.tricks.dent(sh.x, sh.z, sh.y);
    if (surface !== 'flesh' && sh) {
      this.events.emit('impact', { point: new THREE.Vector3(sh.x, sh.y, sh.z), normal: new THREE.Vector3(sh.nx, sh.ny, sh.nz), surface: sh.surface });
    }
    return { end: _endB.copy(origin).addScaledVector(dir, endT), surface };
  }

  /** The arc gun: the first body near the aim line, then on to its neighbours, weaker each jump. */
  private arcChain(s: Survivor, origin: THREE.Vector3, dir: THREE.Vector3, d: WeaponDef): void {
    let cur: Zombie | null = null, best = Infinity;
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const dx = z.pos.x - origin.x, dy = z.pos.y + 1.1 - origin.y, dz = z.pos.z - origin.z;
      const t = dx * dir.x + dy * dir.y + dz * dir.z;
      if (t < 0.3 || t > d.range) continue;
      const off = Math.hypot(dx - dir.x * t, dy - dir.y * t, dz - dir.z * t);
      if (off > 0.9 + t * 0.06 || t + off * 3 > best) continue;
      if (!this.collision.los(origin.x, origin.y, origin.z, z.pos.x, z.pos.y + 1.1, z.pos.z)) continue;
      best = t + off * 3; cur = z;
    }
    const pts = [origin.clone()];
    if (!cur) { pts.push(origin.clone().addScaledVector(dir, 9)); this.events.emit('arc', { points: pts }); return; }
    const hit = new Set<Zombie>();
    let dmg = d.damage;
    for (let n = 0; cur && n < 7; n++) {
      hit.add(cur);
      const at = new THREE.Vector3(cur.pos.x, cur.pos.y + 1.15 * cur.scale, cur.pos.z);
      const from = pts[pts.length - 1];
      pts.push(at);
      const v = at.clone().sub(from).normalize();
      const z0: Zombie = cur;
      this.damageZombie(z0, dmg, s, at, v, false, d);
      if (z0.type !== 'proctor') z0.stunT = Math.max(z0.stunT, 1.4);
      dmg *= 0.82;
      cur = null;
      let bd = 6.5;
      for (const z of this.zombies) {
        if (!z.alive || hit.has(z) || Math.abs(z.pos.y - z0.pos.y) > 2) continue;
        const q = Math.hypot(z.pos.x - z0.pos.x, z.pos.z - z0.pos.z);
        if (q < bd) { bd = q; cur = z; }
      }
    }
    this.events.emit('arc', { points: pts });
  }

  private meleeHit(s: Survivor): void {
    const bat = s.weapons.find((w) => w.id === 'bat');
    const d = bat ? slotDef(bat) : WEAPONS.bat;
    const spicy = s.perks.includes('bajji');
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
    let hits = 0;
    this.forZombiesNear(s.pos.x, s.pos.z, d.meleeRange! + 1, (z) => {
      if (!z.alive || hits >= 3 || Math.abs(z.pos.y - s.pos.y) > 1.2) return;
      const dx = z.pos.x - s.pos.x, dz = z.pos.z - s.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > d.meleeRange! + z.radius) return;
      const cos = (dx * fx + dz * fz) / (dist || 1);
      if (cos < Math.cos(d.meleeArc! / 2)) return;
      hits++;
      const head = this.rand() < 0.3;
      const point = _v.set(z.pos.x, z.pos.y + 1.3 * z.scale, z.pos.z);
      const dmg = d.damage * (spicy ? 2 : 1) * (z.stunT > 0.25 ? 1.7 : 1) * (head ? d.headMult : 1) * (s.kind === 'npc' ? npcSkill(this.skillWave).dmg * this.squadK : 1);
      if (spicy) { z.burnT = 3; z.lastHitBy = s.id; }
      this.damageZombie(z, dmg, s, point, _v3.set(dx / (dist || 1), 0, dz / (dist || 1)), head, d);
    });
    if (hits) this.noise(s.pos, 7);
    if (!hits && s.kind === 'player') for (const r of [0.8, 1.4]) if (this.tricks.dent(s.pos.x + fx * r, s.pos.z + fz * r, s.pos.y + 0.8)) break; // a whack on a bonnet
  }

  damageZombie(z: Zombie, dmg: number, by: Survivor | null, point: THREE.Vector3, dir: THREE.Vector3, head: boolean, d: WeaponDef | null, cause: DamageCause = 'weapon'): void {
    if (!z.alive || z.kept || (z.type === 'proctor' && this.boss.over)) return; // (kept: those who go on sitting in the Opera House, encore.ts)
    const def = ENEMIES[z.type];
    const unaware = z.dormant, answering = z.answerT > 0;
    if (answering) dmg *= 1.35;
    z.lured = 0;
    if (z.dormant) {
      // an unaware one takes a clean hit hard, and the rest of the room hears it
      if (by && head) dmg *= 1.6;
      z.wakeT = 0;
      z.dormant = false;
      z.anim.act = 'none';
      z.anim.actP = -1;
      if (z.type === 'screamer' && dmg < z.health) startScream(this, z);
    }
    if (this.quizRule === 'heads' && !head && cause === 'weapon' && d?.kind === 'gun') dmg *= 0.5;
    if (z.type === 'riot' || z.type === 'proctor') dmg = modifyDamage(this, z, dmg, dir, head, cause === 'grenade' || cause === 'lpg');
    const dealt = Math.min(dmg, Math.max(0, z.health)); // overkill earns nothing
    z.health -= dmg;
    z.anim.hitT = 0;
    z.anim.hitDirX = dir.x;
    z.anim.hitDirZ = dir.z;
    z.lastHitBy = by?.id ?? 0;
    z.alerted = true;
    if (by) z.targetId = by.id;
    this.events.emit('hit', { targetId: z.id, attackerId: by?.id ?? 0, damage: dmg, point: point.clone(), normal: dir.clone().negate(), headshot: head, surface: 'flesh' });
    if (d) {
      const stagger = d.stagger * def.poise;
      if (stagger > 0.2 || this.rand() < 0.3) {
        z.stunT = Math.max(z.stunT, stagger);
        if (z.state === 'attack') { z.attackT = -1; z.anim.attackP = -1; }
        if (z.actT >= 0 && z.anim.act !== 'stagger' && stagger > 0.3 && z.type !== 'proctor') { z.actT = -1; z.anim.act = 'none'; z.anim.actP = -1; }
      }
      const kb = d.knockback * def.poise;
      z.knock.x += dir.x * kb;
      z.knock.z += dir.z * kb;
      const k = z.knock.length(); // the pellets of one shot add up; see blast(): more than 3 would carry it through walls
      if (k > 3) z.knock.multiplyScalar(3 / k);
    }
    if (by && by.kind === 'player') this.addDamagePoints(by, z.type === 'proctor' ? dealt * 0.3 : dealt);
    if (z.health <= 0) this.killZombie(z, by, head, d, cause, unaware, answering);
  }

  private killZombie(z: Zombie, by: Survivor | null, head: boolean, d: WeaponDef | null, cause: DamageCause = 'weapon', unaware = false, answering = false): void {
    const def = ENEMIES[z.type];
    z.alive = false;
    z.dormant = false;
    z.anim.act = 'none';
    z.anim.actP = -1;
    const gib = head && d?.kind === 'gun' && d.damage * d.headMult * Math.max(1, d.pellets * 0.5) > 88 && z.type !== 'proctor';
    if (gib) z.anim.gib = 1;
    z.state = 'dead';
    z.deadT = 0;
    z.anim.dead = true;
    // Topple in the direction of the last hit: forward = the hit direction when it came from behind (a forward
    // stumble), forward = its opposite when hit from the front (a backward fall). Either way the corpse turns
    // at most 90 degrees to face `deathYaw` (see cleanupCorpses).
    const hx = z.anim.hitDirX, hz = z.anim.hitDirZ;
    const fx = -Math.sin(z.yaw), fz = -Math.cos(z.yaw);
    if (hx === 0 && hz === 0) { z.deathYaw = z.yaw; z.anim.deathVariant = 0; }
    else if (hx * fx + hz * fz > 0) { z.anim.deathVariant = 1; z.deathYaw = Math.atan2(-hx, -hz); }
    else { z.anim.deathVariant = 0; z.deathYaw = Math.atan2(hx, hz); }
    z.anim.attackP = -1;
    z.vel.set(0, 0, 0);
    // killed mid-climb: the corpse lies where the climb started, not in the air against the face
    if (z.mantle) { z.pos.set(z.mantle.fx, z.mantle.fy, z.mantle.fz); z.mantle = null; }
    this.totalKills++;
    if (by) {
      by.kills++;
      if (by.kind === 'player') {
        by.chain = by.chainT < CHAIN.window ? by.chain + 1 : 1;
        by.chainT = 0;
        if (head) by.headshots++;
        const mult = chainMult(by.chain) * (this.quizRule === 'sprint' || this.quizRule === 'grace' ? 2 : 1);
        const base = def.bounty + (head ? 40 : 0) + (d?.kind === 'melee' ? 30 : 0) + (answering ? 25 : 0);
        const label = isSpecial(z.type) ? SPECIAL_NAMES[z.type] ?? 'Kill' : answering ? 'Struck off the roll' : head ? 'Headshot' : d?.kind === 'melee' ? 'Sixer!' : cause === 'ride' ? 'Run over' : cause === 'grenade' ? 'Grenade kill' : cause === 'fire' ? 'Roasted' : cause === 'lpg' ? 'Gas' : 'Kill';
        this.addPoints(by, Math.round(base * mult), mult > 1 ? `${label} ×${mult}` : label);
        this.assignments.kill({ z, by, head, melee: d?.kind === 'melee', cause, unaware, answering });
        if (def.scrap) for (const q of this.survivors) if (q.kind === 'player') q.scrap += def.scrap;
      }
      else if (this.rand() < 0.12) this.bark(by, 'kill', 4);
    }
    this.events.emit('death', { id: z.id, kind: 'zombie', killerId: by?.id ?? 0, headshot: head, position: z.pos.clone(), gib });
    if (isSpecial(z.type)) onSpecialDeath(this, z, head);
    // drops
    const r = this.rand();
    if (r < 0.06) this.spawnPickup('ammo', z.pos);
    else if (r < 0.085) this.spawnPickup('health', z.pos);
    else if (r < 0.125) this.spawnPickup('scrap', z.pos);
    else if (r < 0.16 && this.mode === 'campaign' && z.type === 'walker' && by?.kind === 'player' && (this.shared.cards[by.id] ?? 0) < 3) {
      this.shared.cards[by.id] = (this.shared.cards[by.id] ?? 0) + 1;
      this.touch();
      this.events.emit('message', { text: 'An ID card. Hold E near the Proctor to show it: he only looks at the lanyard', kind: 'good', to: by.id });
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Damage to survivors
  // ---------------------------------------------------------------------------------------------
  /** Throw a survivor back (m/s); a co-op client hears about it and moves its own body. */
  shoveSurvivor(s: Survivor, dx: number, dz: number, v: number): void {
    if (s.rideId) return; // (they sit: nothing that would throw them when they get out, a minute later)
    s.shoveX += dx * v;
    s.shoveZ += dz * v;
    this.events.emit('shove', { playerId: s.id, x: dx * v, z: dz * v });
  }

  /** `quiet`: damage over time from standing in something (no hit direction, no flinch). */
  damageSurvivor(s: Survivor, amount: number, from: THREE.Vector3 | null, quiet = false): void {
    if (this.shared.scene) return; // nobody is hurt during a cutscene
    if (!s.alive || s.downed || s.civil || s.grace > 0 || (s.dodging && !quiet) || amount <= 0) return;
    if (s.kind === 'npc') amount *= this.boss.fight ? 0.35 : 0.55; // the squad should be company, not a burden
    else if (this.mode === 'campaign') this.director.hurt(amount);
    if (s.vest > 0 && !quiet) {
      const soak = Math.min(s.vest, amount * VEST.share);
      s.vest -= soak; amount -= soak;
      if (s.vest < 1) { s.vest = 0; this.events.emit('message', { text: 'Your vest is torn through', kind: 'warn', to: s.id }); }
    }
    // a real blow knocks the bandage out of your hand, a scratch sets you back a little, standing in acid does neither
    if (s.healT >= 0 && !quiet) s.healT = amount >= 9 ? -1 : Math.max(0, s.healT - 0.25);
    s.health -= amount;
    s.sinceDamage = 0;
    if (!quiet) s.anim.hitT = 0;
    let dir: THREE.Vector3 | null = null;
    if (from) {
      dir = new THREE.Vector3(from.x - s.pos.x, 0, from.z - s.pos.z).normalize();
      s.anim.hitDirX = dir.x;
      s.anim.hitDirZ = dir.z;
    }
    if (s.kind === 'player') this.events.emit('playerDamaged', { playerId: s.id, amount, fromDir: dir, health: Math.max(0, s.health) });
    else if (this.rand() < 0.35) this.bark(s, 'hurt', 3);
    if (s.health <= 0) {
      s.health = 0;
      s.downed = true;
      s.downs++;
      s.dodgeT = -1;
      s.bleedout = s.kind === 'player' ? 30 : 45;
      s.reloadT = -1;
      s.meleeT = -1;
      s.throwT = -1;
      s.vel.set(0, 0, 0);
      this.events.emit('downed', { id: s.id, kind: s.kind === 'player' ? 'player' : 'npc', position: s.pos.clone() });
      if (s.kind === 'npc') this.bark(s, 'downed', 0);
      else {
        const help = this.survivors.some((o) => o !== s && o.alive && !o.downed);
        this.events.emit('message', { text: help ? "You're down! Hold on, a friend can get you up." : s.selfRevive ? "You're down! Your second wind gets you up in a moment." : "You're down!", kind: 'warn', to: s.id });
      }
    }
  }

  private killSurvivor(s: Survivor): void {
    s.alive = false;
    s.downed = false;
    s.anim.dead = true;
    s.anim.downed = false;
    this.events.emit('death', { id: s.id, kind: s.kind === 'player' ? 'player' : 'npc', killerId: 0, headshot: false, position: s.pos.clone() });
    if (s.kind === 'npc') this.events.emit('message', { text: this.mode === 'campaign' ? `${s.name} is out cold. They'll catch up at the next objective.` : `${s.name} didn't make it.`, kind: 'warn' });
    else if (this.survivors.some((o) => o !== s && o.kind === 'player' && o.alive)) this.events.emit('message', { text: `${s.name} didn't make it. Back ${this.mode === 'campaign' ? 'when the next objective is done' : 'when this wave is cleared'}.`, kind: 'warn' });
    this.script?.onPlayerDead?.(s);
  }

  revive(s: Survivor, byId: number): void {
    s.downed = false;
    s.health = s.maxHealth * 0.5;
    s.grace = 1.8;
    s.reviveProgress = 0;
    s.sinceDamage = 0;
    this.events.emit('revived', { id: s.id, byId });
  }

  /** Co-op: a dead player comes back at the end of the wave beside a living teammate, with the starting loadout. */
  /** Put a squad mate who cannot get through on a clear spot behind the player, out of the picture. */
  private catchUp(n: Survivor, p: Survivor, far: readonly number[] = NEAR_BEHIND): boolean {
    for (const r of far) for (const da of [0, 0.5, -0.5, 1, -1]) {
      const a = p.aimYaw + da, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; // the view goes to (-sin, -cos)
      if (this.nav.isBlocked(x, z, p.pos.y) || Math.abs(this.collision.groundAt(x, z, p.pos.y + 1) - p.pos.y) > 1.2 || !this.collision.los(p.pos.x, p.pos.y + 1, p.pos.z, x, p.pos.y + 1, z)) continue;
      n.pos.set(x, this.collision.groundAt(x, z, p.pos.y + 1), z);
      n.vel.set(0, 0, 0); n.vy = 0; n.mantle = null; n.teleportSeq++; n.snapshotPrev();
      return true;
    }
    return false;
  }

  respawnPlayer(s: Survivor): void {
    const mate = this.survivors.find((o) => o !== s && o.kind === 'player' && o.active) ?? this.survivors.find((o) => o.active);
    let [x, z] = PLAYER_SPAWN, y = terrainY(x, z);
    if (mate && !this.nav.isBlocked(mate.pos.x + 1.2, mate.pos.z + 1.2, mate.pos.y)) [x, y, z] = [mate.pos.x + 1.2, mate.pos.y, mate.pos.z + 1.2];
    s.pos.set(x, y, z);
    s.vel.set(0, 0, 0);
    s.vy = 0;
    s.mantle = null;
    s.alive = true;
    s.downed = false;
    s.health = s.maxHealth;
    s.reviveProgress = 0;
    if (this.mode === 'endless') s.weapons = [newSlot('pistol'), newSlot('bat')];
    s.current = 0;
    s.throwT = s.dodgeT = s.healT = -1;
    s.reloadT = s.meleeT = s.switchT = -1;
    s.anim.dead = false;
    s.anim.deadT = 0;
    s.teleportSeq++;
    s.snapshotPrev();
    this.events.emit('revived', { id: s.id, byId: 0 });
    this.events.emit('message', { text: `${s.name} is back in the fight.`, kind: 'good' });
  }

  // ---------------------------------------------------------------------------------------------
  // Interactions: revive, stations, gate repair
  // ---------------------------------------------------------------------------------------------
  getInteract(p: Survivor): { kind: 'revive' | 'card' | 'thing' | 'station' | 'repair' | 'ride' | null; ride?: NonNullable<ReturnType<Rides['offer']>>; target?: Survivor; thing?: Thing; station?: StationDef; gate?: GateState; prompt: InteractPrompt | null } {
    if (!p.active || p.tumbleT >= 0) return { kind: null, prompt: null };
    if (p.rideId) return { kind: 'ride', prompt: null };
    for (const o of this.survivors) {
      if (o === p || !o.alive || !o.downed) continue;
      if (Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 2.0 && Math.abs(o.pos.y - p.pos.y) < 1.5) {
        return { kind: 'revive', target: o, prompt: { text: `Hold E to revive ${o.name}`, progress: o.reviveProgress, cost: 0, canAfford: true } };
      }
    }
    if (this.boss.asks(p)) {
      if (this.shared.cards[p.id]) return { kind: 'card', prompt: { text: 'Hold E to show your ID card', progress: p.useId === 'card' ? p.useP : 0, cost: 0, canAfford: true } };
      return { kind: null, prompt: { text: 'No ID card to show him. Walk away, do not run', progress: 0, cost: 0, canAfford: false } };
    }
    const pts = this.points.get(p.id) ?? 0;
    // the nearest usable thing, the one being used first
    let near: Thing | null = null, nd = Infinity;
    for (const id in this.shared.things) {
      const t = this.shared.things[id];
      if (t.state !== 'ready' || !t.label) continue;
      const d = Math.hypot(t.pos[0] - p.pos.x, t.pos[2] - p.pos.z);
      if (d > t.r || Math.abs(t.pos[1] - p.pos.y) > 1.7) continue;
      const w = p.useId === id ? d - 1 : d;
      if (w < nd) { nd = w; near = t; }
    }
    if (near) return { kind: 'thing', thing: near, prompt: { text: `${near.hold > 0 ? 'Hold E' : 'E'} · ${near.label}${near.cost ? ` (${near.cost})` : ''}`, progress: p.useId === near.id ? p.useP : 0, cost: near.cost, canAfford: pts >= near.cost } };
    const ride = this.rides.offer(p);
    const asks = (o: NonNullable<typeof ride>) => ({ kind: 'ride' as const, ride: o, prompt: o.text ? { text: o.text, progress: p.useId === 'ride' ? p.useP : 0, cost: 0, canAfford: o.can } : null });
    if (ride) return asks(ride);
    for (const st of STATIONS) {
      if (Math.hypot(st.pos[0] - p.pos.x, st.pos[1] - p.pos.z) > 2.0 || Math.abs(stationY(st) - p.pos.y) > 1.6) continue;
      let text = '';
      let cost = st.cost;
      if (st.kind === 'ammo') {
        cost = AMMO_PRICE[p.slot.id];
        text = p.def.kind === 'gun' ? `E · Refill ${p.def.name} (${cost})` : 'Hold a gun to refill it here';
      }
      else if (st.kind === 'health') text = `E · Patch up (${cost})`;
      else if (st.kind === 'grenade') text = `E · Grenades (${cost})`;
      else if (st.kind === 'weapon' && st.item) {
        const owned = p.has(st.item as WeaponId);
        if (owned) { cost = Math.round(AMMO_PRICE[st.item as WeaponId] * 0.6); text = `E · Full ${defOf(owned.id, owned.tier).name} load (${cost})`; }
        else text = `E · Buy ${WEAPONS[st.item as WeaponId].name} (${cost})`;
      }
      return { kind: 'station', station: st, prompt: { text, progress: 0, cost, canAfford: pts >= cost } };
    }
    for (const g of this.gates) {
      if (distToSegment(p.pos.x, p.pos.z, g.a[0], g.a[1], g.b[0], g.b[1]) > 3.2 || Math.abs(p.pos.y - terrainY(g.a[0], g.a[1])) > 1.5) continue;
      if (!g.broken && g.hp >= g.maxHp) continue;
      if (g.broken && !this.canRebuildGates) continue; // the story needs it open: the bus and the last six come through here
      // gates are rebuilt from the campus side only (so nobody locks themselves out)
      if ((p.pos.x - g.a[0]) * g.inward[0] + (p.pos.z - g.a[1]) * g.inward[1] < 0) {
        return { kind: null, prompt: { text: `Get back inside to repair the ${gateName(g.id)} gate`, progress: g.hp / g.maxHp, cost: 0, canAfford: false } };
      }
      const pct = Math.round((g.hp / g.maxHp) * 100);
      const text = !g.broken ? `Hold E to repair the ${gateName(g.id)} gate (${pct}%)`
        : g.hp >= g.maxHp * GATE_CLOSE_FRAC && this.gateBlocked(g) ? `Clear the gateway! Zombies are blocking the ${gateName(g.id)} gate (${pct}%)`
          : `Hold E to rebuild the ${gateName(g.id)} gate (${pct}%)`;
      return { kind: 'repair', gate: g, prompt: { text, progress: g.hp / g.maxHp, cost: 0, canAfford: true } };
    }
    const row = p.tumbleT < 0 && p.kind === 'player' ? this.rides.garage.row(p) : null;
    return row ? asks(row) : { kind: null, prompt: null };
  }

  private handleInteract(p: Survivor, input: PlayerInput, dt: number): void {
    const it = this.getInteract(p), had = p.useId === 'ride' ? p.useP : 0;
    p.anim.reviving = false;
    p.anim.show = false;
    if ((it.kind === 'thing' ? it.thing!.id : it.kind) !== p.useId || !input.interact) { p.useId = ''; p.useP = 0; }
    if (it.kind === 'ride') {
      const o = it.ride;
      if (!o) { if (input.interactPressed) this.rides.leave(p); }
      else if (!o.hold) { if (input.interactPressed) this.rides.use(p, o); }
      else if (o.tap && !input.interact && (input.interactPressed || (had > 0 && had * o.hold < 0.3))) this.rides.use(p, o, true);
      else if (input.interact) {
        p.useId = 'ride'; p.useP += dt / o.hold; p.anim.reviving = true; p.vel.multiplyScalar(0.2);
        if (p.useP >= 1) { p.useId = ''; p.useP = 0; this.rides.use(p, o); }
      }
    }
    if (it.kind === 'card' && input.interact) {
      p.useId = 'card';
      p.useP = Math.min(1, p.useP + dt / SHOW.time);
      p.anim.show = true;
      p.vel.multiplyScalar(0.2);
      this.boss.show(p);
    }
    if (it.kind === 'revive' && input.interact && it.target) {
      it.target.reviveProgress += dt / (p.perks.includes('noodles') ? 1.5 : 3.0);
      p.anim.reviving = true;
      p.vel.multiplyScalar(0.2);
      if (it.target.reviveProgress >= 1) {
        this.revive(it.target, p.id);
        this.addPoints(p, 100, 'Revive');
        p.revives++;
        this.bark(it.target, 'thanks', 0);
      }
    } else if (it.kind === 'thing' && it.thing) {
      const t = it.thing;
      if (t.hold <= 0) { if (input.interactPressed) this.useThing(p, t); }
      else if (input.interact) {
        p.useId = t.id;
        p.useP += dt / t.hold;
        p.anim.reviving = true;
        p.vel.multiplyScalar(0.2);
        if (p.useP >= 1) { p.useId = ''; p.useP = 0; this.useThing(p, t); }
      }
    } else if (it.kind === 'station' && input.interactPressed && it.station) {
      this.useStation(p, it.station, it.prompt!.cost);
    } else if (it.kind === 'repair' && input.interact && it.gate) {
      const g = it.gate;
      if (this.time - g.lastHitT < 0.8 && !g.broken) return; // can't repair while it's being bashed
      const before = g.hp;
      g.hp = Math.min(g.maxHp, g.hp + dt * 110);
      const gained = g.hp - before;
      g.repairAcc = (g.repairAcc ?? 0) + gained;
      if (g.repairAcc > 60) { g.repairAcc -= 60; this.addPoints(p, 10, 'Repair'); this.events.emit('gateRepaired', { hp: g.hp, maxHp: g.maxHp, position: p.pos.clone() }); }
    }
  }

  private useThing(p: Survivor, t: Thing): void {
    if ((this.points.get(p.id) ?? 0) < t.cost) { this.events.emit('message', { text: 'Not enough points', kind: 'warn', to: p.id }); return; }
    const cost = t.cost;
    if (this.handlers.get(t.id)?.(p, t) === false) return;
    if (cost) this.addPoints(p, -cost, '');
    this.events.emit('used', { thing: t.id, prop: t.prop ?? '', playerId: p.id, position: new THREE.Vector3(...t.pos) });
    this.touch();
  }

  /** Put a weapon in someone's hands: pistol + bat + two others; a third replaces the one held. */
  giveWeapon(p: Survivor, id: WeaponId, tier = 1): void {
    const owned = p.has(id);
    if (owned) { owned.tier = Math.max(owned.tier, tier); const d = slotDef(owned); owned.reserve = d.reserve; owned.mag = d.mag; }
    else {
      const primaries = p.weapons.filter((w) => w.id !== 'pistol' && w.id !== 'bat');
      if (primaries.length >= 2) {
        const cur = p.slot.id !== 'pistol' && p.slot.id !== 'bat' ? p.slot : primaries[0];
        p.weapons.splice(p.weapons.indexOf(cur), 1);
      }
      const slot = newSlot(id);
      slot.tier = tier;
      const d = slotDef(slot);
      slot.mag = d.mag; slot.reserve = d.reserve;
      p.weapons.splice(p.weapons.length - 1, 0, slot);
      p.current = p.weapons.findIndex((w) => w.id === id);
      p.reloadT = p.meleeT = -1;
      p.switchT = 0;
      this.events.emit('weaponSwitch', { actorId: p.id, weapon: id });
    }
    this.events.emit('pickup', { playerId: p.id, kind: 'weapon', item: id });
  }

  private useStation(p: Survivor, st: StationDef, cost: number): void {
    const pts = this.points.get(p.id) ?? 0;
    if (pts < cost) { this.events.emit('message', { text: 'Not enough points', kind: 'warn', to: p.id }); return; }
    if (st.kind === 'ammo') {
      const d = p.def;
      if (d.kind !== 'gun') { this.events.emit('message', { text: 'Take the gun you want to refill in hand', kind: 'info', to: p.id }); return; }
      if (p.slot.reserve >= d.reserve) { this.events.emit('message', { text: 'Ammo already full', kind: 'info', to: p.id }); return; }
      p.slot.reserve = d.reserve;
      this.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'crate' });
    } else if (st.kind === 'grenade') {
      if (p.grenades >= GRENADE.max) { this.events.emit('message', { text: 'Grenades already full', kind: 'info', to: p.id }); return; }
      p.grenades = GRENADE.max;
      this.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'grenades' });
    } else if (st.kind === 'health') {
      if (p.health >= p.maxHealth) { this.events.emit('message', { text: 'Already at full health', kind: 'info', to: p.id }); return; }
      p.health = p.maxHealth;
      this.events.emit('pickup', { playerId: p.id, kind: 'health', item: 'kit' });
    } else if (st.kind === 'weapon' && st.item) {
      this.giveWeapon(p, st.item as WeaponId);
    }
    this.addPoints(p, -cost, '');
  }

  /** Hits pay by damage dealt: one point per DAMAGE_PER_POINT HP (fractions carry over, so pellets add up). */
  private addDamagePoints(p: Survivor, dealt: number): void {
    const acc = (this.pointFrac.get(p.id) ?? 0) + dealt / DAMAGE_PER_POINT;
    const whole = Math.floor(acc);
    this.pointFrac.set(p.id, acc - whole);
    if (whole > 0) this.addPoints(p, whole, '');
  }

  addPoints(p: Survivor, amount: number, reason: string): void {
    const total = (this.points.get(p.id) ?? 0) + amount;
    this.points.set(p.id, total);
    if (amount > 0) this.score.set(p.id, (this.score.get(p.id) ?? 0) + amount); // the leaderboard counts points earned, not spent
    if (amount !== 0) this.events.emit('points', { playerId: p.id, amount, total, reason });
  }

  // ---------------------------------------------------------------------------------------------
  // Gates
  // ---------------------------------------------------------------------------------------------
  /** In the campaign a gate stays down once the first chapter has brought it down. */
  private get canRebuildGates(): boolean { return this.shared.chapter <= 1; }

  damageGate(g: GateState, amount: number, at: THREE.Vector3): void {
    if (g.broken) return;
    g.hp -= amount;
    g.lastHitT = this.time;
    this.events.emit('gateHit', { hp: Math.max(0, g.hp), maxHp: g.maxHp, position: at.clone() });
    if (g.hp <= 0) {
      g.hp = 0;
      g.broken = true;
      for (const id of g.prismIds) this.collision.setPrismEnabled(id, false);
      this.nav.setGateClosed(g.index, false);
      this.events.emit('gateBroken', { position: at.clone() });
      if (this.canRebuildGates) this.events.emit('message', { text: `The ${gateName(g.id)} gate is down! Fall back or rebuild it (hold E).`, kind: 'warn' });
    }
  }

  /** A living zombie standing in the gateway stops a rebuilt gate from standing back up. */
  private gateBlocked(g: GateState): boolean {
    for (const z of this.zombies) {
      if (!z.alive) continue;
      if (distToSegment(z.pos.x, z.pos.z, g.a[0], g.a[1], g.b[0], g.b[1]) < z.radius + 0.6) return true;
    }
    return false;
  }

  /**
   * Gate state machine (kept in one place so visuals, collision and nav always agree):
   * intact (hp > 0) = leaves shut, collision on, nobody passes (bullets still pass the bars) →
   * broken (hp hits 0) = leaves knocked flat, collision off, everyone passes →
   * rebuilt to GATE_CLOSE_FRAC from the campus side = leaves stand up as soon as no zombie is in the gateway.
   */
  private updateGateStates(): void {
    for (const g of this.gates) if (g.broken && g.hp >= g.maxHp * GATE_CLOSE_FRAC && !this.gateBlocked(g)) this.closeGate(g);
  }

  /** Co-op client: the host's gate went down or back up; match its collision (and step out of a closing gateway). */
  clientGateChanged(g: GateState, broken: boolean): void {
    g.broken = broken;
    for (const id of g.prismIds) this.collision.setPrismEnabled(id, !broken);
    const s = this.player;
    if (broken || !s?.alive) return;
    const d = (s.pos.x - g.a[0]) * g.inward[0] + (s.pos.z - g.a[1]) * g.inward[1];
    if (d < s.radius + 0.35 && distToSegment(s.pos.x, s.pos.z, g.a[0], g.a[1], g.b[0], g.b[1]) < s.radius + 0.6) {
      const push = s.radius + 0.4 - d;
      s.pos.x += g.inward[0] * push; s.pos.z += g.inward[1] * push;
      s.prev.copy(s.pos);
    }
  }

  private closeGate(g: GateState): void {
    g.broken = false;
    for (const id of g.prismIds) this.collision.setPrismEnabled(id, true);
    this.nav.setGateClosed(g.index, true);
    // survivors standing in the gateway are moved to the campus side of the leaves
    for (const s of this.survivors) {
      if (!s.alive) continue;
      const d = (s.pos.x - g.a[0]) * g.inward[0] + (s.pos.z - g.a[1]) * g.inward[1];
      if (d < s.radius + 0.35 && distToSegment(s.pos.x, s.pos.z, g.a[0], g.a[1], g.b[0], g.b[1]) < s.radius + 0.6) {
        const push = s.radius + 0.4 - d;
        s.pos.x += g.inward[0] * push; s.pos.z += g.inward[1] * push;
        s.prev.copy(s.pos);
      }
    }
    this.events.emit('gateRepaired', { hp: g.hp, maxHp: g.maxHp, position: new THREE.Vector3((g.a[0] + g.b[0]) / 2, 0, (g.a[1] + g.b[1]) / 2) });
    this.events.emit('message', { text: `The ${gateName(g.id)} gate is back up.`, kind: 'good' });
  }

  // ---------------------------------------------------------------------------------------------
  // Pickups
  // ---------------------------------------------------------------------------------------------
  spawnPickup(kind: Pickup['kind'], at: THREE.Vector3): void {
    // beside the body, not under it
    const a = this.pickupId * 2.4, x = at.x + Math.cos(a) * 0.65, z = at.z + Math.sin(a) * 0.65, clear = !this.nav.isBlocked(x, z, at.y);
    const px = clear ? x : at.x, pz = clear ? z : at.z;
    this.pickups.push({ id: this.pickupId++, kind, pos: new THREE.Vector3(px, this.levels ? this.collision.groundAt(px, pz, at.y + 0.8) : 0, pz), ttl: 30 });
  }

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.ttl -= dt;
      let taken = false;
      for (const s of this.survivors) {
        if (s.kind !== 'player' || !s.active) continue;
        if (Math.hypot(s.pos.x - pk.pos.x, s.pos.z - pk.pos.z) < 1.3 && Math.abs(s.pos.y - pk.pos.y) < 1.5) {
          if (pk.kind === 'health') {
            if (s.heals < HEAL.max) s.heals++;
            else if (s.health < s.maxHealth) s.health = Math.min(s.maxHealth, s.health + 45);
            else continue;
          } else if (pk.kind === 'scrap') {
            for (const q of this.survivors) if (q.kind === 'player') q.scrap += 1;
          } else {
            for (const w of s.weapons) {
              const d = slotDef(w);
              if (d.kind === 'gun') w.reserve = Math.min(d.reserve, w.reserve + Math.ceil(d.mag * 1.5));
            }
          }
          this.events.emit('pickup', { playerId: s.id, kind: pk.kind, item: 'drop' });
          taken = true;
          break;
        }
      }
      if (taken || pk.ttl <= 0) this.pickups.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Grenades
  // ---------------------------------------------------------------------------------------------
  /**
   * The grenade leaves `s`'s left hand on a ballistic arc that lands where the crosshair points (the same camera ray
   * as shooting, at most GRENADE.maxRange away): the flight time grows with distance, so near throws are flat and
   * far ones lob.
   */
  private releaseGrenade(s: Survivor): void {
    const bottle = s.throwKind === 'molotov' && s.molotovs > 0;
    const can = s.throwKind === 'can' && s.cans > 0;
    if (!bottle && !can && s.grenades <= 0) return;
    if (bottle) s.molotovs--; else if (can) s.cans--; else s.grenades--;
    const G = GRENADE, c = this.collision;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
    let hx = s.pos.x + fx * 0.35 - rx * 0.2, hy = s.pos.y + 1.72, hz = s.pos.z + fz * 0.35 - rz * 0.2;
    // pressed against a wall: the hand stays on the body's side of it
    const cx = s.pos.x, cy = s.pos.y + 1.4, cz = s.pos.z;
    const ex = hx - cx, ey = hy - cy, ez = hz - cz, el = Math.hypot(ex, ey, ez);
    const wall = c.raycast(cx, cy, cz, ex / el, ey / el, ez / el, el + G.r, _gHit, true);
    if (wall) {
      const t = Math.max(0, wall.dist - G.r - 0.02);
      hx = cx + (ex / el) * t; hy = cy + (ey / el) * t; hz = cz + (ez / el) * t;
    }
    const dir = forwardFromYawPitch(s.aimYaw, s.aimPitch, _gDir);
    _aimPivot.set(s.pos.x, s.pos.y + CAM.pivotY, s.pos.z);
    const tgt = this.aimPoint(s.aimOrigin, dir, G.maxRange + 4, _gTgt, _aimPivot);
    let tx = tgt.x - hx, ty = tgt.y - hy, tz = tgt.z - hz;
    const hd = Math.hypot(tx, tz);
    if (hd > G.maxRange) { tx *= G.maxRange / hd; tz *= G.maxRange / hd; }
    ty = Math.min(ty, 10);
    const d = Math.hypot(tx, ty, tz);
    const t = Math.min(1.6, Math.max(0.45, 0.4 + d / 22));
    if (bottle) {
      const lx = hx + tx, lz = hz + tz;
      const ly = this.levels ? this.collision.groundAt(lx, lz, hy + ty + 0.6) : 0;
      this.hazards.lob(_gPt.set(hx, hy, hz), new THREE.Vector3(lx, ly, lz), t, 'molotov', s.id);
      this.events.emit('grenadeThrow', { actorId: s.id, stage: 'release', position: s.pos });
      return;
    }
    this.grenades.push({
      id: this.grenadeId++, ownerId: s.id, x: hx, y: hy, z: hz, px: hx, py: hy, pz: hz,
      vx: tx / t, vy: ty / t + 0.5 * G.gravity * t, vz: tz / t, fuse: G.fuse, rolling: false, ...(can ? { can: true } : null),
    });
    this.events.emit('grenadeThrow', { actorId: s.id, stage: 'release', position: s.pos });
  }

  throwCount(p: Survivor, k: ThrowKind): number { return k === 'can' ? p.cans : k === 'molotov' ? p.molotovs : p.grenades; }

  private updateGrenades(dt: number): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.px = g.x; g.py = g.y; g.pz = g.z;
      g.fuse -= dt;
      if (g.fuse <= 0) {
        this.grenades.splice(i, 1);
        if (g.can) this.tricks.add('can', g.x, g.y, g.z, CAN.radius, CAN.time); else this.explodeGrenade(g);
        continue;
      }
      if (g.rolling) this.rollGrenade(g, dt);
      else this.flyGrenade(g, dt);
      if (g.y < -20) this.grenades.splice(i, 1);
    }
  }

  /**
   * Ballistic step against the static world (walls, floors, ceilings, props, the ground). Like bullets, grenades pass
   * the gate bars, so one can be rolled or lobbed onto the zombies bashing a gate.
   */
  private flyGrenade(g: Grenade, dt: number): void {
    const G = GRENADE;
    g.vy -= G.gravity * dt;
    const mx = g.vx * dt, my = g.vy * dt, mz = g.vz * dt;
    const len = Math.hypot(mx, my, mz);
    if (len < 1e-7) return;
    const dx = mx / len, dy = my / len, dz = mz / len;
    const h = this.collision.raycast(g.x, g.y, g.z, dx, dy, dz, len + G.r, _gHit, true);
    if (!h) { g.x += mx; g.y += my; g.z += mz; return; }
    // stop a radius short of the surface (plus a hair along its normal) and bounce
    const t = Math.max(0, h.dist - G.r);
    g.x += dx * t + h.nx * 0.005; g.y += dy * t + h.ny * 0.005; g.z += dz * t + h.nz * 0.005;
    const vn = g.vx * h.nx + g.vy * h.ny + g.vz * h.nz;
    if (vn >= 0) return;
    const tx = g.vx - h.nx * vn, ty = g.vy - h.ny * vn, tz = g.vz - h.nz * vn;
    const stair = h.ny > 0.6 && isStair(h.tag);
    if (stair) { // flights collide as slopes: it lands on a tread, and hops down from one to the next while it is on its way down
      const down = (g.vx * h.nx + g.vz * h.nz) / (Math.hypot(h.nx, h.nz) || 1);
      if (-g.vy > 2.2) this.events.emit('grenadeBounce', { id: g.id, position: new THREE.Vector3(g.x, g.y, g.z), speed: -g.vy, surface: h.surface });
      if (g.can) g.fuse = Math.min(g.fuse, 0.55);
      const keep = down > 0.3 ? 0.84 : 0.55;
      g.vx *= keep; g.vz *= keep;
      if (down > 0.3) { g.vy = Math.max(-g.vy * G.restitution, 1.05); g.vx += h.nx * 0.45; g.vz += h.nz * 0.45; }
      else { g.vy = -g.vy * G.restitution; if (g.vy < 0.7) { g.rolling = true; g.vy = 0; } }
      return;
    }
    const fr = h.ny > 0.6 ? G.floorFriction : G.wallFriction;
    g.vx = tx * fr - h.nx * vn * G.restitution;
    g.vy = ty * fr - h.ny * vn * G.restitution;
    g.vz = tz * fr - h.nz * vn * G.restitution;
    if (g.can) g.fuse = Math.min(g.fuse, 0.55); // it has landed: the smell gets out
    if (-vn > 2.2) this.events.emit('grenadeBounce', { id: g.id, position: new THREE.Vector3(g.x, g.y, g.z), speed: -vn, surface: h.surface });
    // a floor-like surface and little bounce left: settle into rolling
    if (h.ny > 0.6 && -vn * G.restitution < 1.1) {
      g.rolling = true;
      g.vy = 0;
    }
  }

  /** Roll along the surface underneath (slowing to rest), glance off walls, drop off edges back into flight. */
  private rollGrenade(g: Grenade, dt: number): void {
    const G = GRENADE, c = this.collision;
    // what it lies on pulls it downhill; the steeper, the less its lumps hold it back (on the flat it stops as it always did)
    const up = 0.25, s = c.raycast(g.x, g.y + up, g.z, 0, -1, 0, up + G.r + 0.3, _gHit, true);
    const steep = s && s.ny > 0.6 && !isStair(s.tag) ? Math.hypot(s.nx, s.nz) / s.ny : 0, hold = G.rollDecel * Math.max(0.12, 1 - steep * 5);
    if (s && steep > 0.02 && (Math.hypot(g.vx, g.vz) > 0.05 || G.gravity * steep > hold)) { g.vx += G.gravity * s.nx * s.ny * dt; g.vz += G.gravity * s.nz * s.ny * dt; }
    const sp = Math.hypot(g.vx, g.vz);
    if (sp > 1e-4) {
      const ns = Math.max(0, sp - hold * dt);
      g.vx *= ns / sp; g.vz *= ns / sp;
      const len = ns * dt;
      if (len > 1e-6) {
        const dx = g.vx / ns, dz = g.vz / ns;
        const h = c.raycast(g.x, g.y, g.z, dx, 0, dz, len + G.r, _gHit, true);
        if (h && h.ny < 0.5) {
          const t = Math.max(0, h.dist - G.r);
          g.x += dx * t + h.nx * 0.005; g.z += dz * t + h.nz * 0.005;
          const hn = Math.hypot(h.nx, h.nz) || 1, nx = h.nx / hn, nz = h.nz / hn;
          const vn = g.vx * nx + g.vz * nz;
          if (vn < 0) { g.vx -= nx * vn * (1 + G.restitution); g.vz -= nz * vn * (1 + G.restitution); }
        } else { g.x += g.vx * dt; g.z += g.vz * dt; }
      }
    }
    // stay on whatever is underneath: looked for from a little above, so it rolls up a ramp or stair flight (kerbs
    // and steps are faces the ray above stops at) and down small drops; nothing within reach: fall
    const f = c.raycast(g.x, g.y + up, g.z, 0, -1, 0, up + G.r + 0.3, _gHit, true);
    if (f && f.dist - up - G.r < 0.14) g.y = f.y + G.r + 0.002;
    else { g.rolling = false; g.vy = 0; }
  }

  /**
   * Blast: zombies within GRENADE.radius that the blast can reach (walls, floors and solid cover shield them; gate
   * bars don't) take heavy damage falling off with distance, are staggered and thrown back. Kills and points go to
   * the thrower like gun kills. Survivors and gates are never hurt.
   */
  private explodeGrenade(g: Grenade): void {
    this.blast({ x: g.x, y: g.y, z: g.z, radius: GRENADE.radius, damage: GRENADE.damage, owner: g.ownerId, cause: 'grenade', hurt: 0, id: g.id });
  }

  /** `hurt`: what a survivor standing on it would take (0: harmless to them). */
  blast(g: { x: number; y: number; z: number; radius: number; damage: number; owner: number; cause: 'grenade' | 'lpg'; hurt: number; id?: number }): void {
    const c = this.collision;
    const owner = this.findSurvivor(g.owner) ?? null;
    const cx = g.x, cy = g.y + 0.12, cz = g.z;
    const R = g.radius;
    const dmg0 = g.damage * (1 + Math.max(0, this.wave - 1) * 0.1);
    let kills = 0;
    if (g.hurt) for (const s of this.survivors) {
      const d = Math.hypot(s.pos.x - cx, s.pos.z - cz);
      if (!s.active || s.civil || d > R * 0.85 || Math.abs(s.pos.y - cy) > 2.6 || !c.los(cx, cy + 0.4, cz, s.pos.x, s.pos.y + 1.1, s.pos.z)) continue;
      const k = 1 - d / (R * 0.85);
      this.damageSurvivor(s, Math.round(g.hurt * (0.25 + 0.75 * k)), _gPt.set(cx, cy, cz));
      this.shoveSurvivor(s, (s.pos.x - cx) / (d || 1), (s.pos.z - cz) / (d || 1), 7 * k);
      this.events.emit('rattle', { playerId: s.id, strength: 0.5 + 0.5 * k });
    }
    this.forZombiesNear(cx, cz, R + 1, (z) => {
      if (!z.alive) return;
      const s = z.scale, crawl = z.type === 'crawler';
      const tx = z.pos.x, tz = z.pos.z, ty = z.pos.y + (crawl ? 0.3 : 1.0) * s;
      const dx = tx - cx, dy = ty - cy, dz = tz - cz;
      const d = Math.max(0, Math.hypot(dx, dy, dz) - z.radius);
      if (d > R) return;
      if (!c.los(cx, cy, cz, tx, ty, tz) && !c.los(cx, cy, cz, tx, z.pos.y + (crawl ? 0.15 : 1.55) * s, tz)) return;
      const k = Math.min(1, Math.max(0, (d - 1) / (R - 1)));
      const f = 0.1 + 0.9 * Math.pow(1 - k, 1.35);
      let hl = Math.hypot(dx, dz), hx = dx, hz = dz;
      if (hl < 0.05) { const a = this.rand() * Math.PI * 2; hx = Math.cos(a); hz = Math.sin(a); hl = 1; }
      const dir = _gDir.set(hx / hl, 0, hz / hl);
      // stagger and throw back (brutes barely budge)
      const brute = z.type === 'brute';
      const pz = z.type === 'proctor';
      if (!pz) z.stunT = Math.max(z.stunT, (brute ? 0.4 : 1.1) * f);
      if (z.attackT >= 0 && !pz) { z.attackT = -1; z.anim.attackP = -1; }
      // knock ≤ 3 moves a body ≤ 0.3 m in the first tick: less than its radius, so it can't be shoved through a wall
      const kb = 3 * f * (brute ? 0.2 : 1);
      z.knock.x += dir.x * kb; z.knock.z += dir.z * kb;
      this.damageZombie(z, dmg0 * f, owner, _gPt.set(tx, ty, tz), dir, false, null, g.cause);
      if (!z.alive) kills++;
    });
    this.noise(_gPt.set(g.x, g.y, g.z), 48);
    const fl = c.raycast(g.x, g.y, g.z, 0, -1, 0, 3, _gHit, true);
    const floorY = fl ? fl.y : g.y - GRENADE.r;
    this.events.emit('grenadeExplode', { id: g.id ?? 0, ownerId: g.owner, position: new THREE.Vector3(g.x, g.y, g.z), floorY, radius: R, kills, cause: g.cause });
    this.tricks.heat(g.x, g.y, g.z, R * 0.7, g.owner, 0.5);
    this.tricks.dent(g.x, g.z, g.y);
  }

  private cleanupCorpses(dt: number): void {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.alive) continue;
      z.deadT += dt;
      z.anim.deadT = z.deadT;
      if (z.deadT < 0.3) z.yaw = turnToward(z.yaw, z.deathYaw, 8 * dt);
      if (z.deadT > CORPSE_FADE_START + CORPSE_FADE_DUR) this.zombies.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Zombies
  // ---------------------------------------------------------------------------------------------
  findSurvivor(id: number): Survivor | undefined {
    for (const s of this.survivors) if (s.id === id) return s;
    return undefined;
  }

  /** Back to shuffling about where it stands. */
  loseInterest(z: Zombie): void {
    if (z.type === 'proctor') return;
    z.dormant = true;
    z.lostT = 0;
    z.attackT = -1;
    z.anim.attackP = -1;
    z.homeX = z.pos.x; z.homeZ = z.pos.z;
    z.wanderT = 0;
    z.senseT = 0.5;
    z.anim.act = 'wander';
    if (!z.area) z.area = 'lost';
  }

  /** Walk a zombie in a direction for one tick (special behaviours). */
  steer(z: Zombie, dx: number, dz: number, speed: number, dt: number): true {
    const k = Math.min(1, dt * 4);
    z.vel.x += (dx * speed - z.vel.x) * k;
    z.vel.z += (dz * speed - z.vel.z) * k;
    z.pos.x += z.vel.x * dt;
    z.pos.z += z.vel.z * dt;
    this.collideWalker(z, dt);
    const sp = Math.hypot(z.vel.x, z.vel.z);
    const t = this.findSurvivor(z.targetId);
    if (t) z.yaw = turnToward(z.yaw, Math.atan2(-(t.pos.x - z.pos.x), -(t.pos.z - z.pos.z)), 4 * dt);
    else if (sp > 0.15) z.yaw = turnToward(z.yaw, Math.atan2(-z.vel.x, -z.vel.z), 4 * dt);
    z.anim.speed = sp;
    z.anim.localZ = sp > 0.1 ? (z.vel.x * -Math.sin(z.yaw) + z.vel.z * -Math.cos(z.yaw)) / sp : 1;
    z.anim.localX = 0;
    return true;
  }

  private updateZombie(z: Zombie, _i: number, dt: number): void {
    if (!z.alive) return;
    const a = z.anim;
    a.hitT += dt;
    if (z.burnT > 0) {
      z.burnT -= dt;
      _v.set(z.pos.x, z.pos.y + 1, z.pos.z);
      this.damageZombie(z, 26 * dt, this.findSurvivor(z.lastHitBy) ?? null, _v, _up, false, null, 'fire');
      if (!z.alive) return;
    }
    if (z.answerT > 0 && this.tricks.answer(z, dt)) return;
    if (z.lured && this.tricks.follow(z, dt)) return;
    if (z.dormant) {
      z.pos.x += z.knock.x * dt * 6; z.pos.z += z.knock.z * dt * 6;
      z.knock.multiplyScalar(Math.max(0, 1 - dt * 7));
      if (updateDormant(this, z, dt)) return;
    }
    z.groanT -= dt;
    if (z.groanT <= 0) {
      z.groanT = 3 + this.rand() * 7;
      this.events.emit('zombieGroan', { id: z.id, position: z.pos, kind: z.type === 'runner' && !z.alerted ? 'scream' : this.rand() < 0.3 ? 'near' : 'groan' });
      if (z.type === 'runner') z.alerted = true;
    }
    if (z.mantle) {
      this.stepClimb(z, dt);
      // arms-forward lunge: the attack pose, driven by the climb's progress
      a.attackP = z.mantle ? z.mantle.t : -1;
      a.speed = 0;
      return;
    }
    // target selection
    z.retargetT -= dt;
    let target = this.findSurvivor(z.targetId);
    if (z.retargetT <= 0 || !target || !target.alive) {
      z.retargetT = 0.6 + this.rand() * 0.4;
      let best = Infinity;
      target = undefined;
      for (const s of this.survivors) {
        if (!s.alive || s.civil || this.inSafeZone(s.pos.x, s.pos.y, s.pos.z)) continue;
        // floors count: someone one storey up is further than someone across the room
        const d = Math.hypot(s.pos.x - z.pos.x, s.pos.z - z.pos.z) * (s.downed ? 1.6 : 1) + Math.abs(s.pos.y - z.pos.y) * 3;
        if (d < best) { best = d; target = s; }
      }
      z.targetId = target?.id ?? 0;
    }
    // knockback decay
    if (z.knock.lengthSq() > 1e-4) {
      z.pos.x += z.knock.x * dt * 6;
      z.pos.z += z.knock.z * dt * 6;
      z.knock.multiplyScalar(Math.max(0, 1 - dt * 7));
    }
    if (z.stunT > 0) {
      z.stunT -= dt;
      z.vel.multiplyScalar(Math.max(0, 1 - dt * 10));
      this.collideWalker(z, dt);
      a.speed = Math.hypot(z.vel.x, z.vel.z);
      return;
    }
    if (target && this.inSafeZone(target.pos.x, target.pos.y, target.pos.z)) target = undefined;
    if (z.type === 'proctor' ? this.boss.updateBody(z, target, dt) : (isSpecial(z.type) || z.actT >= 0) && updateSpecial(this, z, target, dt)) return;
    const def = ENEMIES[z.type];
    let desiredX = 0, desiredZ = 0;
    let wantSpeed = z.speed;
    if (target) {
      const dx = target.pos.x - z.pos.x, dz = target.pos.z - z.pos.z;
      const sameLevel = Math.abs(target.pos.y - z.pos.y) < 1.3;
      // a target on another floor is never "in reach"
      const dist = sameLevel ? Math.hypot(dx, dz) : Math.hypot(dx, dz) + 50;
      const reach = 0.95 + z.radius + def.reach;
      // attacking
      if (z.attackT >= 0) {
        const before = z.attackT;
        z.attackT += dt / def.attackDur;
        a.attackP = z.attackT;
        z.vel.multiplyScalar(Math.max(0, 1 - dt * 8));
        z.yaw = turnToward(z.yaw, Math.atan2(-dx, -dz), 6 * dt);
        if (z.attackT >= 0.5 && before < 0.5) {
          if (dist < reach + 0.55 && target.alive && !target.downed && !target.dodging) {
            this.damageSurvivor(target, z.damage * this.rides.cover(target), z.pos);
            if (z.type === 'brute' || z.type === 'proctor') { this.shoveSurvivor(target, dx / (dist || 1), dz / (dist || 1), z.type === 'proctor' ? 7 : 4.5); this.events.emit('rattle', { playerId: target.id, strength: 0.6 }); }
            this.events.emit('zombieAttack', { id: z.id, targetId: target.id, position: z.pos });
          } else if (target.dodging && target.kind === 'player' && dist < reach + 1.1) {
            // stepped aside at the last moment: it goes past, off balance
            z.attackT = -1; a.attackP = -1; z.attackCd = 1.2;
            z.stunT = Math.max(z.stunT, z.type === 'brute' ? 0.8 : 1.6);
            z.knock.x += (dx / (dist || 1)) * 1.6; z.knock.z += (dz / (dist || 1)) * 1.6;
            target.stamina = Math.min(staminaMax(target), target.stamina + 30);
            this.addPoints(target, 30, 'Sidestep');
            this.assignments.did('dodge');
            this.events.emit('special', { id: z.id, type: z.type, act: 'missed', position: z.pos.clone() });
            return;
          } else if (target.downed && dist < reach + 0.55 && this.rand() < 0.5) {
            target.bleedout -= 3;
          }
        }
        if (z.attackT >= 1) { z.attackT = -1; a.attackP = -1; z.attackCd = 0.25 + this.rand() * 0.35; }
        this.collideWalker(z, dt);
        a.speed = Math.hypot(z.vel.x, z.vel.z);
        return;
      }
      z.attackCd -= dt;
      if (dist < reach && z.attackCd <= 0 && !target.downed) {
        z.attackT = 0;
        a.attackP = 0;
        z.state = 'attack';
      } else if (dist < reach && target.downed) {
        // feed on downed survivors
        target.bleedout -= dt * 0.8;
        wantSpeed = 0;
      }
      // line of sight check (periodic)
      z.losT -= dt;
      if (z.losT <= 0) {
        z.losT = 0.35 + this.rand() * 0.2;
        // steering LOS: gate bars are see-through but not walk-through, so a closed gate sends it to the field (bash)
        z.hasLos = dist < 14 && this.collision.los(z.pos.x, z.pos.y + 1.2, z.pos.z, target.pos.x, target.pos.y + 1.2, target.pos.z, true);
        // seen over a parapet or a bench: the way there is not a straight line
        z.lowWall = z.hasLos && !this.collision.los(z.pos.x, z.pos.y + STEP_UP + 0.1, z.pos.z, target.pos.x, target.pos.y + STEP_UP + 0.1, target.pos.z, true);
      }
      // a straight line to the target that walks off an edge (a wall or gate top, a stack tier) follows the graph instead;
      // the probe runs 1.2 m ahead, since steering lags the heading by ~0.3 s
      const ledge = z.hasLos && dist > 0.1 && this.levels && ((this.nav as LayeredNav).thinAt(z.pos.x, z.pos.z, z.pos.y)
        || z.pos.y - this.collision.groundAt(z.pos.x + (dx / dist) * 1.2, z.pos.z + (dz / dist) * 1.2, z.pos.y + STEP_UP) > STEP_UP);
      const straight = z.hasLos && dist > 0.1 && !ledge;
      if (straight && z.lowWall && this.tryClimb(z, dx / dist, dz / dist, target.pos.y, CLIMB_DUR[z.type])) return;
      if (straight && !z.lowWall) {
        desiredX = dx / dist; desiredZ = dz / dist;
        z.state = 'chase';
        if (this.tryClimb(z, desiredX, desiredZ, target.pos.y, CLIMB_DUR[z.type])) return;
      } else {
        _dir2.y = -Infinity;
        const gi = this.nav.descend('zombie', z.pos.x, z.pos.z, _dir2, z.pos.y);
        if (gi === -2) {
          // no way to anyone (a locked door, the safe room): press on for a while, then lose interest
          desiredX = dx / (dist || 1); desiredZ = dz / (dist || 1);
          z.lostT += dt;
          if (z.lostT > 5) { this.loseInterest(z); return; }
        }
        else {
          z.lostT = 0;
          desiredX = _dir2.x; desiredZ = _dir2.z;
          if (this.tryClimb(z, desiredX, desiredZ, _dir2.y, CLIMB_DUR[z.type])) { z.state = 'chase'; return; }
        }
        // at a closed gate?
        const gate = gi >= 0 ? this.gates[gi] : null;
        if (gate && !gate.broken) {
          const gd = distToSegment(z.pos.x, z.pos.z, gate.a[0], gate.a[1], gate.b[0], gate.b[1]);
          if (gd < z.radius + 0.75) {
            z.state = 'gate';
            wantSpeed = 0;
            z.gateIdx = gi;
            // bash
            if (z.attackCd <= 0) {
              z.attackT = 0; a.attackP = 0;
              z.attackCd = 1.0 + this.rand() * 0.6;
              this.damageGate(gate, (z.type === 'brute' ? 45 : z.type === 'runner' ? 8 : 12) * (this.opts.hpDifficulty ?? this.opts.difficulty), z.pos);
            }
          } else z.state = 'chase';
        } else z.state = 'chase';
      }
    }
    if (!target) { z.lostT += dt; if (z.lostT > 1.5) { this.loseInterest(z); return; } }
    if (z.state === 'gate') wantSpeed = 0;
    const k = Math.min(1, dt * (z.type === 'runner' ? 5 : 3));
    z.vel.x += (desiredX * wantSpeed - z.vel.x) * k;
    z.vel.z += (desiredZ * wantSpeed - z.vel.z) * k;
    z.pos.x += z.vel.x * dt;
    z.pos.z += z.vel.z * dt;
    this.collideWalker(z, dt);
    const sp = Math.hypot(z.vel.x, z.vel.z);
    if (sp > 0.15) z.yaw = turnToward(z.yaw, Math.atan2(-z.vel.x, -z.vel.z), (z.type === 'runner' ? 8 : 4) * dt);
    else if (z.state === 'gate' && z.gateIdx >= 0) {
      const g = this.gates[z.gateIdx];
      const nx = -(g.b[1] - g.a[1]), nz = g.b[0] - g.a[0];
      const side = (z.pos.x - g.a[0]) * nx + (z.pos.z - g.a[1]) * nz > 0 ? -1 : 1;
      z.yaw = turnToward(z.yaw, Math.atan2(-nx * side, -nz * side), 5 * dt);
    }
    a.speed = sp;
    a.localZ = 1;
    a.localX = 0;
  }

  // ---------------------------------------------------------------------------------------------
  // NPC allies
  // ---------------------------------------------------------------------------------------------
  /** On the back seat: shoots at what the others would shoot at, in any direction a body can turn to. */
  private rideAlong(n: Survivor, b: NpcBrain, target: Zombie | undefined, dt: number): void {
    const r = this.rides.of(n), q = n.anim.mount; if (!r || !r.seats[0]) { this.rides.dismount(n); return; }
    if (q) q.on = Math.min(1, q.on + dt / RIDE.mount);
    const d = n.def; let aim = false;
    if (target && d.kind === 'gun') {
      const skill = npcSkill(this.skillWave), h = (target.type === 'crawler' ? 0.4 : 1.2) * target.scale, tx = target.pos.x - n.pos.x, tz = target.pos.z - n.pos.z, yaw = Math.atan2(-tx, -tz), dist = Math.hypot(tx, tz);
      if (Math.abs(angleDiff(r.m.yaw, yaw)) < RIDE.sideArm + 0.25 && dist < effectiveRange(d)) {
        aim = true; n.aimYaw = turnToward(n.aimYaw, yaw, 8 * dt); n.anim.aimPitch = Math.atan2(target.pos.y + h - (n.pos.y + 1.4), dist);
        if (Math.abs(angleDiff(n.aimYaw, yaw)) < 0.15 && n.fireCd <= 0 && n.reloadT < 0 && n.switchT < 0 && (q?.on ?? 1) >= 1) {
          if (n.slot.mag <= 0) this.startReload(n);
          else {
            if (b.burst <= 0) b.burst = d.auto ? 3 + Math.floor(this.rand() * 4) : 1;
            this.fire(n, this.muzzlePos(n, _v2), _v3.set(target.pos.x + target.vel.x * 0.1, target.pos.y + h, target.pos.z + target.vel.z * 0.1), true);
            n.fireCd = Math.max(n.fireCd, --b.burst <= 0 ? b.reaction + skill.reaction + this.rand() * 0.25 + (d.auto ? 0.2 : 0.3) : (60 / d.rpm) * 1.25);
          }
        }
      }
    }
    n.anim.aiming = aim;
    if (!aim) { n.aimYaw = turnToward(n.aimYaw, r.m.yaw, 4 * dt); n.anim.aimPitch = 0; }
  }

  /** Is this one of the squad told to come along (not to hold a place)? */
  follows(n: Survivor): boolean { return this.brains.get(n.id)?.mode === 'follow'; }

  toggleNpcMode(): 'follow' | 'hold' {
    const mine = this.player && this.rides.drives(this.player);
    if (mine) { this.rides.company(mine); return 'follow'; }
    let mode: 'follow' | 'hold' = 'hold';
    const first = [...this.brains.values()][0];
    if (first) mode = first.mode === 'follow' ? 'hold' : 'follow';
    for (const [id, b] of this.brains) {
      b.mode = mode;
      const n = this.findSurvivor(id);
      if (n) b.holdPos.copy(n.pos);
    }
    this.events.emit('message', { text: mode === 'hold' ? 'Squad: holding position' : 'Squad: following you', kind: 'info' });
    const any = this.survivors.find((s) => s.kind === 'npc' && s.active);
    if (any) this.bark(any, mode === 'hold' ? 'hold' : 'follow', 0);
    return mode;
  }

  bark(s: Survivor, category: string, cooldown: number): void {
    const b = this.brains.get(s.id);
    const t = this.time;
    if (b) {
      if ((b.barkCd[category] ?? -99) > t) return;
      b.barkCd[category] = t + Math.max(cooldown, 2);
    }
    this.events.emit('bark', { actorId: s.id, category, position: s.pos, voice: s.voice });
  }

  private updateNpc(n: Survivor, dt: number): void {
    const b = this.brains.get(n.id)!;
    const p = this.player;
    n.anim.reviving = false;
    if (n.downed) {
      n.vel.set(0, 0, 0);
      // downed mid-climb or mid-air: drop to the floor every tick, as the player does (one step of gravity would
      // leave the body hanging on the ledge face until revived)
      n.mantle = null;
      if (this.levels) this.moveBody(n, dt);
      return;
    }
    if (n.mantle) { this.stepClimb(n, dt); return; }
    b.thinkT -= dt;
    if (this.hush && b.thinkT > 0.05) b.targetId = 0;
    let target = b.targetId ? this.zombies.find((z) => z.id === b.targetId && z.alive) : undefined;
    if (b.thinkT <= 0) {
      b.thinkT = 0.15 + this.rand() * 0.08;
      // pick target: nearest visible zombie within range, prefer ones threatening the player
      let best = Infinity;
      let found: Zombie | undefined;
      let checks = 0;
      const cands: { z: Zombie; d: number }[] = [], sight = this.npcSight;
      for (const z of this.zombies) {
        if (!z.alive) continue;
        const d = Math.hypot(z.pos.x - n.pos.x, z.pos.z - n.pos.z);
        if (d > 75) continue;
        // the squad only engages what's near the player, not whatever an NPC can see 75 m off on its own
        const dp = p ? Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) : 0;
        if (p && dp > sight && d > NPC_SELF_DEFENSE) continue;
        if ((z.exam && z.dormant) || (this.hush && (z.dormant || (dp > 3 && d > 2.5)))) continue; // nobody shoots at people sitting an exam
        let score = d;
        if (p && dp < 4) score *= 0.5;
        cands.push({ z, d: score });
      }
      cands.sort((x, y) => x.d - y.d);
      for (const c of cands) {
        if (checks++ > 5) break;
        if (this.collision.los(n.pos.x, n.pos.y + 1.5, n.pos.z, c.z.pos.x, c.z.pos.y + 1.3, c.z.pos.z)) { found = c.z; best = c.d; break; }
      }
      if (found && found.id !== b.targetId && !target) this.bark(n, 'spotted', 12);
      target = found;
      b.targetId = found?.id ?? 0;
      void best;
      // revive duty
      b.reviveId = 0;
      for (const o of this.survivors) {
        if (o === n || !o.alive || !o.downed) continue;
        if (Math.hypot(o.pos.x - n.pos.x, o.pos.z - n.pos.z) > 35) continue;
        let danger = false;
        this.forZombiesNear(o.pos.x, o.pos.z, 3.5, (z) => { if (z.alive) danger = true; });
        if (!danger || o.kind === 'player') { b.reviveId = o.id; break; }
      }
      b.sees = !p || (Math.abs(p.pos.y - n.pos.y) < 2.2 && this.collision.los(n.pos.x, n.pos.y + 1.5, n.pos.z, p.pos.x, p.pos.y + 1.5, p.pos.z));
      // low ammo tactical reload
      if (!target && n.def.kind === 'gun' && n.slot.mag < n.def.mag * 0.5) this.startReload(n);
    }

    if (n.tumbleT >= 0) { this.rides.tumble(n, dt); return; }
    if (n.rideId) { this.rideAlong(n, b, target, dt); return; }

    // decide where to go
    const goal = _v.copy(n.pos);
    let urgent = false;
    let closing = false;
    let way = 0; // m still to walk to the player, as the corridors and stairs go
    const reviveT = b.reviveId ? this.findSurvivor(b.reviveId) : undefined;
    if (reviveT && reviveT.downed) {
      goal.copy(reviveT.pos);
      urgent = true;
    } else if (b.mode === 'follow' && p && p.alive) {
      // trail, don't shadow: stand put until too far behind, then walk to the slot; stop once close again.
      // Distance is along the player field, so a player up on a landing or podium is far from an NPC below it.
      // INF means the NPC is off the graph (hugging a wall or tree): use the straight line instead.
      const cost = this.nav.cost('player', n.pos.x, n.pos.z, n.pos.y, true);
      const distP = cost === INF ? Math.hypot(p.pos.x - n.pos.x, p.pos.z - n.pos.z) + 3 * Math.abs(p.pos.y - n.pos.y) : cost / 10;
      way = distP;
      if (!b.trailing && distP > (b.sees ? TRAIL_REPATH : TRAIL_UNSEEN[0])) b.trailing = true;
      // wedged somewhere far behind: they turn up again behind the player's back
      // left behind by somebody on two wheels: they run, and while nobody looks they have run a good part of it already
      if (distP < 24) b.away = 0; else if (this.rides.rodeOff(p) && (b.away += dt) > 5 && distP > RIDE.leave && Math.hypot(p.vel.x, p.vel.z) < 4.5 && !(target && Math.hypot(target.pos.x - n.pos.x, target.pos.z - n.pos.z) < 5)
        && (distP > 70 || !this.collision.los(p.pos.x, p.pos.y + 1.6, p.pos.z, n.pos.x, n.pos.y + 1.5, n.pos.z)) && this.catchUp(n, p, FAR_BEHIND)) { b.away = 0; b.trailing = true; }
      if (this.lift.nextTrip(n, p)) { if (this.catchUp(n, p)) b.lost = 0; } else if (distP < (b.trailing && !b.sees ? 8 : 24) || target || Math.hypot(n.pos.x - b.lostX, n.pos.z - b.lostZ) > 2) { b.lost = 0; b.lostX = n.pos.x; b.lostZ = n.pos.z; } else if ((b.lost += dt) > 9 && this.catchUp(n, p)) b.lost = 0;
      if (b.trailing) {
        const c = Math.cos(p.aimYaw), s = Math.sin(p.aimYaw);
        // formation offset rotated by camera yaw (x right, y back), so "behind" means behind the view
        goal.set(p.pos.x + c * b.formation.x + s * b.formation.y, p.pos.y, p.pos.z - s * b.formation.x + c * b.formation.y);
        if (this.nav.isBlocked(goal.x, goal.z, goal.y)) goal.copy(p.pos);
        if ((Math.hypot(goal.x - n.pos.x, goal.z - n.pos.z) < TRAIL_ARRIVE && Math.abs(goal.y - n.pos.y) < 1.5) || distP < (b.sees ? TRAIL_STOP : TRAIL_UNSEEN[1])) b.trailing = false;
      } else if (!target) {
        // not trailing: the NPC holds its ground (goal stays n.pos) while still fighting and kiting below, unless the
        // player is under attack by something this NPC can't see; then it closes in until it has line of sight
        this.forZombiesNear(p.pos.x, p.pos.z, 3.5, (z) => { if (z.alive) closing = true; });
        if (closing) goal.copy(p.pos);
      }
    } else {
      goal.copy(b.holdPos);
    }
    const follows = !urgent && b.mode === 'follow' && p && p.alive, hop = follows ? this.rides.backSeat(n, p) : null;
    if (hop === 'on') return;
    const seat = follows ? hop ?? this.lift.seat(n, p, b.trailing) : null;
    if (seat) goal.copy(seat);
    // push forward into weapon range of a visible target (leashed to the player / hold spot)
    if (!urgent && !seat && target && n.def.kind === 'gun') {
      const eff = effectiveRange(n.def);
      const tdx = target.pos.x - n.pos.x, tdz = target.pos.z - n.pos.z;
      const td = Math.hypot(tdx, tdz);
      if (td > eff) {
        const anchor = b.mode === 'follow' && p && p.alive ? p.pos : b.holdPos;
        const want = _v2.set(n.pos.x + (tdx / td) * (td - eff + 2), n.pos.y, n.pos.z + (tdz / td) * (td - eff + 2));
        const ax = want.x - anchor.x, az = want.z - anchor.z;
        const al = Math.hypot(ax, az);
        const leash = 16;
        if (al > leash) { want.x = anchor.x + (ax / al) * leash; want.z = anchor.z + (az / al) * leash; }
        if (!this.nav.isBlocked(want.x, want.z, want.y)) goal.copy(want);
      }
    }
    // stay out of the player's crosshair: if standing in the aim corridor ahead of the camera, sidestep out of it.
    // Not while closing in on an unseen attacker: its path to the player may cross the corridor, and the sidestep
    // would push it back every tick. Hold mode measures from its post, so it steps aside and returns once the aim
    // moves on instead of being herded along by a sweeping aim.
    let aimClear = false;
    if (!urgent && !closing && !seat && p && p.alive) {
      const side = this.aimSidestep(p, b.mode === 'hold' ? b.holdPos : n.pos, n, _v3);
      if (side) { goal.copy(side); aimClear = true; }
    }
    let mx = 0, mz = 0, speed = 0;
    const gdx = goal.x - n.pos.x, gdz = goal.z - n.pos.z;
    const gdist = Math.hypot(gdx, gdz);
    const followingPlayer = !urgent && b.mode === 'follow' && p && p.alive;
    const stopDist = seat ? 0.25 : urgent ? 1.1 : followingPlayer ? 1.4 : 0.8;
    if (gdist > stopDist || (aimClear && gdist > 0.2)) {
      // (up a stair the player can be three steps away and twenty metres to walk: the way counts)
      const left = followingPlayer && (seat ? this.lift.inside(p!.pos, this.lift.state.at) : b.trailing) ? Math.max(gdist, way - 2) : gdist;
      speed = hop ? 5.2 : gdist > 16 && followingPlayer && this.rides.rodeOff(p!) ? RIDE.chase : left > 13 && followingPlayer ? NPC_RUN : left > 9 || urgent ? 4.6 : left > 4 ? 3.4 : 2.2;
      _dir2.y = -Infinity;
      // a sidestep spot was checked walkable and in plain sight (aimSidestep): go straight there, never via the
      // player field, which leads back down the aim line
      const direct = aimClear || (gdist < 10 && Math.abs(goal.y - n.pos.y) < 0.6 && [0.5, 1.0].every((h) => this.collision.los(n.pos.x, n.pos.y + h, n.pos.z, goal.x, goal.y + h, goal.z))); // (nor over a bench)
      if (direct) { mx = gdx / gdist; mz = gdz / gdist; }
      else if ((followingPlayer || (urgent && reviveT === p)) && this.nav.descend('player', n.pos.x, n.pos.z, _dir2, n.pos.y) >= -1 && (_dir2.x || _dir2.z)) {
        mx = _dir2.x; mz = _dir2.z;
        // the squad climbs stack tiers but not onto a thin top (gate, wall): the tier below is as far as it goes
        if (_dir2.thin && _dir2.y > n.pos.y + STEP_UP + 0.02) speed = 0;
        else if (this.tryClimb(n, mx, mz, _dir2.y, CLIMB_DUR.npc)) return;
      } else { mx = gdx / gdist; mz = gdz / gdist; }
    }
    if (aimClear) speed = Math.max(speed, 3.0);
    if (this.hush) speed = Math.min(speed, 2.7); // nobody runs past an exam
    // kite away from close zombies
    let threatX = 0, threatZ = 0, threat = false;
    this.forZombiesNear(n.pos.x, n.pos.z, 3.6, (z) => {
      if (!z.alive) return;
      const dx = n.pos.x - z.pos.x, dz = n.pos.z - z.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < 3.4) { threat = true; threatX += dx / d / d; threatZ += dz / d / d; }
    });
    if (threat && !urgent) {
      const tl = Math.hypot(threatX, threatZ) || 1;
      mx = mx * 0.3 + (threatX / tl) * 0.9;
      mz = mz * 0.3 + (threatZ / tl) * 0.9;
      const ml = Math.hypot(mx, mz) || 1;
      mx /= ml; mz /= ml;
      speed = Math.max(speed, 3.2);
    }
    // gentle strafing while fighting in place
    if (target && speed < 0.1 && !urgent) {
      b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafeT = 1.5 + this.rand() * 2; b.strafeDir = this.rand() < 0.5 ? -1 : this.rand() < 0.5 ? 0 : 1; }
      const tx = target.pos.x - n.pos.x, tz = target.pos.z - n.pos.z;
      const tl = Math.hypot(tx, tz) || 1;
      mx = (-tz / tl) * b.strafeDir; mz = (tx / tl) * b.strafeDir;
      speed = b.strafeDir ? 1.0 : 0;
    }
    // the squad never steps or climbs onto the campus boundary (gate, compound wall and median tops): from a stack it
    // holds on the top tier, which is a plain step below a wall coping, so the climb rule alone doesn't stop it
    if (speed > 0 && this.levels && (mx || mz)) {
      const ml = Math.hypot(mx, mz), reach = n.radius + 0.35;
      if (this.collision.lipTopAt(n.pos.x + (mx / ml) * reach, n.pos.z + (mz / ml) * reach, n.pos.y + 0.05, n.pos.y + CLIMB_MAX + 0.05)) speed = 0;
    }
    const k = Math.min(1, dt * 10);
    n.vel.x += (mx * speed - n.vel.x) * k;
    n.vel.z += (mz * speed - n.vel.z) * k;
    n.pos.x += n.vel.x * dt;
    n.pos.z += n.vel.z * dt;
    this.collideWalker(n, dt);

    // revive
    if (reviveT && reviveT.downed && Math.hypot(reviveT.pos.x - n.pos.x, reviveT.pos.z - n.pos.z) < 1.6 && Math.abs(reviveT.pos.y - n.pos.y) < 1.5) {
      n.vel.multiplyScalar(0.1);
      n.anim.reviving = true;
      reviveT.reviveProgress += dt / 3.5;
      if (reviveT.reviveProgress >= 1) {
        this.revive(reviveT, n.id);
        this.bark(n, 'revive', 0);
      }
      return;
    }

    // facing + shooting
    let faceYaw = n.yaw;
    if (target) {
      const skill = npcSkill(this.skillWave);
      const aimY = target.type === 'crawler' ? 0.4 : (skill.head && b.accuracy > 0.8 && this.rand() < 0.35 ? 1.55 : 1.2) * target.scale;
      const tx = target.pos.x - n.pos.x, tz = target.pos.z - n.pos.z;
      faceYaw = Math.atan2(-tx, -tz);
      n.yaw = turnToward(n.yaw, faceYaw, 9 * dt);
      n.anim.aiming = true;
      n.anim.aimPitch = Math.atan2(target.pos.y + aimY - (n.pos.y + 1.45), Math.hypot(tx, tz));
      const aligned = Math.abs(angleDiff(n.yaw, faceYaw)) < 0.2;
      const d = n.def;
      // the player-radius cap is also applied at fire time: knockback can carry a target past it between thinks
      const tdist = Math.hypot(target.pos.x - n.pos.x, target.pos.z - n.pos.z);
      const inRange = tdist <= effectiveRange(d) + 4
        && (!p || tdist <= NPC_SELF_DEFENSE || Math.hypot(target.pos.x - p.pos.x, target.pos.z - p.pos.z) <= this.npcSight);
      if (d.kind === 'gun' && aligned && inRange && n.fireCd <= 0 && n.reloadT < 0 && n.switchT < 0) {
        if (n.slot.mag <= 0) this.startReload(n);
        else {
          // NPCs fire in short bursts with a reaction delay
          if (b.burst <= 0) b.burst = d.auto ? 3 + Math.floor(this.rand() * 4) : 1;
          const muzzle = this.muzzlePos(n, _v2);
          const lead = _v3.set(target.pos.x + target.vel.x * 0.1, target.pos.y + aimY, target.pos.z + target.vel.z * 0.1);
          this.fire(n, muzzle, lead, true);
          b.burst--;
          if (b.burst <= 0) n.fireCd = Math.max(n.fireCd, b.reaction + skill.reaction + this.rand() * 0.25 + (d.auto ? 0.15 : 0.2));
          else n.fireCd = Math.max(n.fireCd, 60 / d.rpm * 1.25);
        }
      }
      // close-quarters bat swing if swarmed and gun empty
      if (threat && n.slot.mag <= 0 && n.meleeT < 0) {
        n.meleeT = 0; n.meleeDone = false;
      }
    } else {
      n.anim.aiming = false;
      if (Math.hypot(n.vel.x, n.vel.z) > 0.5) faceYaw = Math.atan2(-n.vel.x, -n.vel.z);
      else if (p) faceYaw = p.yaw;
      n.yaw = turnToward(n.yaw, faceYaw, 6 * dt);
      n.anim.aimPitch = 0;
    }
    if (n.health < n.maxHealth * 0.35 && this.rand() < dt * 0.1) this.bark(n, 'hurt', 10);
  }
}

// ---------------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------------
const _dirR = new THREE.Vector3();
const _muzF = new THREE.Vector3();
const _fireOrigin = new THREE.Vector3();
const _hitPoint = new THREE.Vector3();
const _fireDir = new THREE.Vector3();
const _pelletDir = new THREE.Vector3();
const _endA = new THREE.Vector3();
const _endB = new THREE.Vector3();
const _hits: { z: Zombie; t: number; head: boolean }[] = [];
const _gHit = { dist: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, surface: 'ground' as SurfaceKind, tag: '' };
const _gDir = new THREE.Vector3();
const _gTgt = new THREE.Vector3();
const _gPt = new THREE.Vector3();

/** Floor height of a station: its own `y` (a floor inside a building) or the campus ground under it. */
export function stationY(st: StationDef): number {
  return st.y ?? terrainY(st.pos[0], st.pos[1]);
}

/** Distance an NPC is willing to engage at with a weapon. */
export function effectiveRange(d: WeaponDef): number {
  return d.kind === 'melee' ? 2 : Math.min(70, d.pellets > 1 ? d.range * 0.8 : d.range * 0.75);
}

/** Squad skill scales with wave: weak and spread-happy early, full effectiveness (the old flat 0.65 damage) by wave 5. */
type NpcSkill = Readonly<{ dmg: number; spread: number; reaction: number; head: boolean }>;
const NPC_SKILL_EARLY: NpcSkill = Object.freeze({ dmg: 0.40, spread: 0.035, reaction: 0.30, head: false });
const NPC_SKILL_MID: NpcSkill = Object.freeze({ dmg: 0.55, spread: 0.015, reaction: 0.10, head: true });
const NPC_SKILL_FULL: NpcSkill = Object.freeze({ dmg: 0.65, spread: 0, reaction: 0, head: true });
function npcSkill(wave: number): NpcSkill {
  return wave <= 2 ? NPC_SKILL_EARLY : wave <= 4 ? NPC_SKILL_MID : NPC_SKILL_FULL;
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function turnToward(cur: number, target: number, maxStep: number): number {
  const d = angleDiff(cur, target);
  if (Math.abs(d) <= maxStep) return target;
  return cur + Math.sign(d) * maxStep;
}

/** perturb()'s rand() is floored at 1e-6, so this is the largest multiple of `spread` it can ever deviate by. */
export const SPREAD_MAX = Math.sqrt(-2 * Math.log(1e-6)) * 0.5;

function perturb(dir: THREE.Vector3, spread: number, out: THREE.Vector3, rand: () => number): THREE.Vector3 {
  if (spread <= 0) return out.copy(dir);
  // random point in cone (gaussian-ish)
  const r = spread * Math.sqrt(-2 * Math.log(Math.max(1e-6, rand()))) * 0.5;
  const a = rand() * Math.PI * 2;
  // build orthonormal basis
  const up = Math.abs(dir.y) < 0.95 ? _up : _right;
  const u = _u.crossVectors(dir, up).normalize();
  const v = _w.crossVectors(dir, u).normalize();
  return out.copy(dir).addScaledVector(u, Math.cos(a) * Math.tan(r)).addScaledVector(v, Math.sin(a) * Math.tan(r)).normalize();
}
const _up = new THREE.Vector3(0, 1, 0);
const _right = new THREE.Vector3(1, 0, 0);
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();

/** Ray vs zombie hit volumes (head sphere + body capsule). Returns nearest t or null. */
export function rayZombie(z: Zombie, o: THREE.Vector3, d: THREE.Vector3, maxT: number): { t: number; head: boolean } | null {
  const s = z.scale, y = z.pos.y + drawnFloor.lift(z.pos.x, z.pos.y, z.pos.z);
  const crawl = z.type === 'crawler';
  // quick reject: distance from ray to zombie axis
  const px = z.pos.x - o.x, pz = z.pos.z - o.z;
  const hl2 = d.x * d.x + d.z * d.z;
  const tAxis = hl2 > 1e-6 ? (px * d.x + pz * d.z) / hl2 : 0;
  if (tAxis < -1 || tAxis > maxT + 1) return null;
  // head
  const fx = -Math.sin(z.yaw), fz = -Math.cos(z.yaw);
  const hx = z.pos.x + fx * 0.12 * s, hy = y + (crawl ? 0.45 : 1.58) * s, hz = z.pos.z + fz * 0.12 * s;
  const hr = 0.16 * s;
  let best: { t: number; head: boolean } | null = null;
  const th = raySphere(o, d, hx, hy, hz, hr);
  if (th !== null && th < maxT) best = { t: th, head: true };
  // body: approximate capsule with 3 spheres along the spine
  const bodyR = 0.3 * s;
  const ys = crawl ? [0.25, 0.3, 0.3] : [0.5, 0.9, 1.25];
  for (let i = 0; i < 3; i++) {
    const lean = crawl ? (i - 1) * 0.35 : (i * 0.05);
    const t = raySphere(o, d, z.pos.x + fx * lean * s, y + ys[i] * s, z.pos.z + fz * lean * s, crawl ? 0.28 * s : bodyR * (i === 0 ? 0.9 : 1));
    if (t !== null && t < maxT && (!best || t < best.t - 0.02)) best = { t, head: false };
  }
  return best;
}

function raySphere(o: THREE.Vector3, d: THREE.Vector3, cx: number, cy: number, cz: number, r: number): number | null {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
}
