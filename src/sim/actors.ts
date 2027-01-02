import * as THREE from 'three';
import { slotDef, type PerkId } from './progress';
import type { Machine } from './ride/machine';
import type { WeaponDef, WeaponId, WeaponSlot } from './weapons';

export type ActorKind = 'player' | 'npc' | 'zombie';
export type ZombieType = 'walker' | 'runner' | 'brute' | 'crawler' | 'spitter' | 'screamer' | 'bloater' | 'riot' | 'proctor';
/** What a zombie is doing besides walking and hitting (drives its body and its sounds). */
/** `Zombie.variant` from here on names the body: SCENE_BODY + its place in the crowd list (of CROWD_N) + CROWD_N × 0…5 */
export const SCENE_BODY = 160, CROWD_N = 15;
export type ZombieAct = 'none' | 'idle' | 'wander' | 'eat' | 'sit' | 'rise' | 'scream' | 'spit' | 'slam' | 'charge' | 'stagger' | 'write' | 'answer' | 'kneel' | /** in the Opera House's rows (encore.ts) */ 'seat';

/** What the render layer needs to animate an actor. Plain data (networkable). */
export interface AnimHints {
  speed: number;
  localX: number; // strafe component of velocity relative to facing (-1..1)
  localZ: number; // forward component (-1..1)
  aiming: boolean;
  aimPitch: number;
  fireT: number; // seconds since last shot
  reloading: boolean;
  reloadP: number; // 0..1
  meleeP: number; // swing progress 0..1, -1 none
  switchP: number; // weapon switch progress 0..1, -1 none
  airborne: boolean;
  hitT: number; // seconds since last hit
  hitDirX: number;
  hitDirZ: number;
  dead: boolean;
  deadT: number;
  deathVariant: number;
  downed: boolean;
  reviving: boolean;
  attackP: number; // zombie attack progress 0..1, -1 none
  throwP: number; // grenade throw progress 0..1, -1 none
  weapon: WeaponId | null;
  wave: boolean; // friendly wave gesture
  show: boolean; // holding out an ID card
  act: ZombieAct;
  actP: number; // progress of `act` 0..1, -1 when it has none
  gib: number; // 0 intact, 1 the head is gone
  armor: number; // 0 none, 1 helmet still on (riot guard)
  dodgeP: number; // dodge progress 0..1, -1 none
  dodgeX: number; // dodge direction relative to facing (right +)
  dodgeZ: number; // (forward +)
  healP: number; // using a healing item 0..1, -1 none
  /** sits on this machine: 0 at the bars, 1 behind; `on` 0..1 while getting on */
  mount: { m: Machine; seat: number; on: number } | null;
  tumbleP: number; // thrown off a machine: rolling 0..1, -1 none
}

export function newAnim(): AnimHints {
  return {
    speed: 0, localX: 0, localZ: 0, aiming: false, aimPitch: 0, fireT: 99, reloading: false, reloadP: 0, meleeP: -1, switchP: -1,
    airborne: false, hitT: 99, hitDirX: 0, hitDirZ: 0, dead: false, deadT: 0, deathVariant: 0, downed: false, reviving: false, show: false,
    attackP: -1, throwP: -1, weapon: null, wave: false,
    act: 'none', actP: -1, gib: 0, armor: 0, dodgeP: -1, dodgeX: 0, dodgeZ: 0, healP: -1, mount: null, tumbleP: -1,
  };
}

let nextId = 1;

export class Actor {
  id = nextId++;
  pos = new THREE.Vector3();
  prev = new THREE.Vector3();
  vel = new THREE.Vector3();
  yaw = 0;
  prevYaw = 0;
  radius = 0.36;
  height = 1.75;
  scale = 1;
  health = 100;
  maxHealth = 100;
  alive = true;
  anim: AnimHints = newAnim();
  /** Timed climb onto a ledge (from f to t, progress t over dur seconds), or null. */
  mantle: { t: number; dur: number; fx: number; fy: number; fz: number; tx: number; ty: number; tz: number } | null = null;
  constructor(public kind: ActorKind) {}

  snapshotPrev(): void {
    this.prev.copy(this.pos);
    this.prevYaw = this.yaw;
  }
}

export type ThrowKind = 'grenade' | 'molotov' | 'can';

export interface Look {
  body: 'male' | 'female';
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
  accessory?: string;
  /** somebody who has settled down: the movement they are in while they stay where they are (render/chars/survivor.ts `settled`) */
  act?: string;
  seed: number;
  /** what makes a face this person's: folds of age (0..1), a bindi, glasses, which of the body's haircuts */
  marks?: { age?: number; bindi?: boolean; glasses?: boolean; cut?: number };
}

export class Survivor extends Actor {
  name: string;
  voice: 'male' | 'female';
  look: Look;
  weapons: WeaponSlot[] = [];
  current = 0;
  switchT = -1;
  fireCd = 0;
  reloadT = -1;
  reloadDur = 0;
  meleeT = -1;
  meleeDone = false;
  /** grenades carried, and the throw in progress (0..1 over GRENADE.throwDur, -1 none) */
  grenades = 0;
  throwT = -1;
  downed = false;
  bleedout = 0;
  reviveProgress = 0;
  reviverId = 0;
  sinceDamage = 99;
  sinceFire = 99;
  bloom = 0;
  aimYaw = 0;
  aimPitch = 0;
  aiming = false;
  aimOrigin = new THREE.Vector3();
  vy = 0;
  grounded = true;
  kills = 0;
  prevFire = false;
  infiniteReserve = false;
  /** torch on (drawn by the renderer) */
  flashlight = false;
  /** points a civilian still has to walk to (World.walkCivil) */
  route: [number, number, number][] = [];
  routeSpeed = 1.5;
  /** find the way there with the 'class' flow field instead of walking straight */
  routeField = false;
  stamina = 100;
  /** seconds since stamina was last spent */
  sinceStamina = 9;
  /** sprint is refused until some stamina is back */
  winded = false;
  /** dodge progress 0..1 (-1 none) and its world direction */
  dodgeT = -1;
  dodgeWX = 0;
  dodgeWZ = 0;
  /** shove from a blow or blast, decays quickly (m/s) */
  shoveX = 0;
  shoveZ = 0;
  perks: PerkId[] = [];
  /** what is left of a security vest (0..100) */
  vest = 0;
  scrap = 0;
  /** healing items and Molotovs carried; which throwable G uses */
  heals = 0;
  molotovs = 0;
  /** cans of Smriti Plus, thrown as bait */
  cans = 0;
  throwKind: ThrowKind = 'grenade';
  /** seconds since the last "Attendance!" */
  sinceShout = 99;
  /** seconds nobody can hurt them: just pulled back onto their feet */
  grace = 0;
  /** R during a reload: 0 not tried, 1 on time, -1 fumbled; rounds left that hit harder after a clean one */
  reloadTry = 0;
  hot = 0;
  /** the shot being fired is one of them */
  hotShot = false;
  healT = -1;
  /** the machine they sit on (ride/rides.ts, 0 none), and being thrown off one: progress 0..1, -1 none */
  rideId = 0;
  /** co-op: how often the host has changed this one's seat; the last time by a fall (ride/net.ts) */
  rideSeq = 0; rideThrown = false;
  tumbleT = -1;
  /** one self-revive (the antiserum) */
  selfRevive = false;
  /** using something that takes time (E held): thing id and progress 0..1 */
  useId = '';
  useP = 0;
  /** kill chain: kills in the current chain and seconds since the last one */
  chain = 0;
  chainT = 99;
  downs = 0;
  revives = 0;
  headshots = 0;
  stepAcc = 0;
  /** Co-op: bumped when the host moves this player (spawn, respawn), so the owning client snaps to it. */
  teleportSeq = 0;
  /** Co-op client bookkeeping for its local player, sent to the host with the next input: fall damage, jump, land. */
  pendingFall = 0;
  netJumped = false;
  netLanded = false;
  netDodged = false;
  /** someone the story rescued: stands about, never fights, is never hunted */
  civil = false;

  constructor(kind: 'player' | 'npc', name: string, voice: 'male' | 'female', look: Look) {
    super(kind);
    this.name = name;
    this.voice = voice;
    this.look = look;
  }

  get slot(): WeaponSlot { return this.weapons[this.current]; }
  /** numbers of the weapon in hand, upgrades included */
  get def(): WeaponDef { return slotDef(this.slot); }
  has(id: WeaponId): WeaponSlot | undefined { return this.weapons.find((w) => w.id === id); }
  get busy(): boolean { return this.reloadT >= 0 || this.switchT >= 0 || this.meleeT >= 0 || this.throwT >= 0; }
  get active(): boolean { return this.alive && !this.downed; }
  /** untouchable part of a dodge */
  get dodging(): boolean { return this.dodgeT >= 0 && this.dodgeT < 0.7; }
}

export type ZombieState = 'chase' | 'attack' | 'gate' | 'dead' | 'stagger';

export const CORPSE_FADE_START = 4.4; // 1.4 s ZombieDeathForward clip + 3 s lying
export const CORPSE_FADE_DUR = 1.0;

export class Zombie extends Actor {
  type: ZombieType = 'walker';
  state: ZombieState = 'chase';
  speed = 1.2;
  damage = 18;
  targetId = 0;
  retargetT = 0;
  losT = 0;
  hasLos = false;
  /** the target is in sight over something too high to step on */
  lowWall = false;
  attackT = -1;
  attackCd = 0;
  stunT = 0;
  deadT = 0;
  deathYaw = 0;
  gateIdx = -1;
  groanT = 0;
  variant = 0;
  knock = new THREE.Vector3();
  lastHitBy = 0;
  alerted = false;
  /** how long it has pushed against something without getting on, and whether it goes sideways through a gap (World.squeeze) */
  stuckT = 0;
  squeezing = false;
  /** multi-level vertical state */
  vy = 0;
  grounded = true;
  /** standing about until something wakes it (enemies.ts updateDormant) */
  dormant = false;
  senseT = 0;
  wakeT = 0;
  wanderT = 0;
  wanderYaw = 0;
  homeX = 0;
  homeZ = 0;
  /** special action in progress: 0..1 over actDur seconds (-1 none), its mark done, and the cooldown to the next */
  actT = -1;
  actDur = 1;
  actDone = false;
  actCd = 2;
  chargeX = 0;
  chargeZ = 0;
  chargeHit = 0;
  helmet = 0;
  burnT = 0;
  farLos = false;
  farLosT = 0;
  /** seconds without any route to a survivor */
  lostT = 0;
  /** walking to its next class after the bell: seconds left, and the pause before it sets off (campaign/timetable.ts) */
  commute = 0;
  commuteWait = 0;
  /** sitting the exam in the Assessment Centre: only running feet and shots disturb it */
  exam = false;
  /** the story needs it where it is: not cleared away while everybody is far off (director.ts cull) */
  stays = false;
  /** how far it has looked up from the paper: at 1 it gets up */
  heed = 0;
  /** part of a counted attack: it never settles down for good */
  siege = false;
  /** somebody read out their child's name: on their feet, done waiting (encore.ts) */
  called = false;
  /** waits for one name only: nothing else gets it up, nothing hurts it */
  kept = false;
  /** sitting the exam with a hand up: it wants another sheet */
  hand = false;
  /** drawn to something (tricks.ts): 1 from standing about, 2 from hunting; and its hammering on it */
  lured = 0;
  bang = 0;
  /** answering the roll: seconds left (more than ROLL.hold: has not sunk in yet), when it last did, which way it looks */
  answerT = 0;
  answeredAt = -99;
  callYaw = 0;
  /** came from the ambient population of this area ('' = a hunter) */
  area = '';
  constructor() {
    super('zombie');
  }

  /** Clear line to the target at any range, checked a few times a second. */
  hasLosFar(w: { time: number; collision: { los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean } }, t: Actor): boolean {
    if (w.time - this.farLosT > 0.4) {
      this.farLosT = w.time + (this.id % 7) * 0.02;
      this.farLos = w.collision.los(this.pos.x, this.pos.y + 1.6, this.pos.z, t.pos.x, t.pos.y + 1.2, t.pos.z);
    }
    return this.farLos;
  }
}
