import type { Vector3 } from 'three';
import type { Look } from '../sim/actors';
import type { RideKind } from '../sim/ride/tuning';

export type SurfaceKind = 'flesh' | 'concrete' | 'metal' | 'wood' | 'ground';

export type RideAct = 'on' | 'off' | 'kick' | 'catch' | 'fail' | 'stop' | 'bump' | 'land' | 'crash' | 'ram' | 'grab' | 'dry' | 'lift' | 'try' | 'fill' | 'fix';
/** Gameplay events. Payloads are plain data so they can be networked later. */
export interface GameEvents {
  shot: { shooterId: number; weapon: string; origin: Vector3; end: Vector3; hitSurface: SurfaceKind | null; /** co-op client: drawn locally ahead of the host's */ predicted?: boolean };
  hit: { targetId: number; attackerId: number; damage: number; point: Vector3; normal: Vector3; headshot: boolean; surface: SurfaceKind };
  impact: { point: Vector3; normal: Vector3; surface: SurfaceKind };
  death: { id: number; kind: 'zombie' | 'npc' | 'player'; killerId: number; headshot: boolean; position: Vector3; gib?: boolean };
  downed: { id: number; kind: 'npc' | 'player'; position: Vector3 };
  revived: { id: number; byId: number };
  zombieAttack: { id: number; targetId: number; position: Vector3 };
  zombieGroan: { id: number; position: Vector3; kind: 'groan' | 'near' | 'scream' };
  gateHit: { hp: number; maxHp: number; position: Vector3 };
  gateBroken: { position: Vector3 };
  gateRepaired: { hp: number; maxHp: number; position: Vector3 };
  waveStart: { wave: number; count: number };
  waveEnd: { wave: number };
  prepTick: { wave: number; secondsLeft: number };
  points: { playerId: number; amount: number; total: number; reason: string };
  pickup: { playerId: number; kind: 'ammo' | 'health' | 'weapon' | 'scrap'; item: string };
  reload: { actorId: number; weapon: string; stage: 'start' | 'magOut' | 'magIn' | 'rack' | 'end' | /** R at the right moment, or not */ 'clean' | 'fumble'; position: Vector3 };
  weaponSwitch: { actorId: number; weapon: string };
  meleeSwing: { actorId: number; position: Vector3 };
  footstep: { actorId: number; position: Vector3; surface: 'concrete' | 'grass'; loud: boolean };
  bark: { actorId: number; category: string; position: Vector3; voice: 'male' | 'female' };
  message: { text: string; kind: 'info' | 'warn' | 'good'; /** only for this player (co-op); everyone when absent */ to?: number };
  playerDamaged: { playerId: number; amount: number; fromDir: Vector3 | null; health: number };
  gameOver: { wave: number; kills: number; points: number };
  /** a special infected did something worth hearing and seeing: scream, spit, slam, charge, burst, helmet, molotov, stagger, retreat, appear */
  /** something light (world/topple.ts, by number) was knocked over by what came with (vx, vz) m/s from `position` */
  topple: { i: number; vx: number; vz: number; position: Vector3 };
  special: { id: number; type: string; act: string; position: Vector3; /** run over by a two-wheeler: its speed */ vx?: number; vz?: number };
  /** "Attendance!": `answered` infected put a hand up, `hall` of them sitting an exam */
  shout: { playerId: number; position: Vector3; voice: 'male' | 'female'; answered: number; hall: number };
  /** something started or stopped drawing the infected */
  lure: { id: number; kind: 'can' | 'alarm' | 'siren' | 'applause'; position: Vector3; secs: number };
  lureEnd: { id: number; kind: 'can' | 'alarm' | 'siren' | 'applause' };
  /** a small task was set, handed in or missed */
  assignment: { id: string; title: string; state: 'new' | 'done' | 'late' };
  /** something in the air that lands as a hazard */
  lob: { kind: 'acid' | 'molotov'; from: Vector3; to: Vector3; dur: number };
  /** a blow threw this player back (a co-op client applies it to its own body) */
  shove: { playerId: number; x: number; z: number };
  /** shake this player's camera */
  rattle: { playerId: number; strength: number };
  /** play a story line and show its subtitle (campaign/script.ts) */
  voice: { id: string };
  /** the college bell: the infected walk to `zone` (n counts the periods; 0 = the long bell that ends an exam) */
  bell: { n: number; zone: string };
  chapter: { n: number; title: string; sub: string };
  objective: { id: string; title: string; state: 'new' | 'done' };
  /** a thing was used, opened or collected */
  used: { thing: string; prop: string; playerId: number; position: Vector3 };
  note: { id: string; playerId: number };
  /** a rescued person appeared or left (co-op clients mirror them) */
  civil: { id: number; gone: boolean; name: string; look: Look; voice: 'male' | 'female' };
  perk: { playerId: number; perk: string };
  upgrade: { playerId: number; weapon: string; tier: number };
  heal: { playerId: number; position: Vector3 };
  dodge: { actorId: number; position: Vector3 };
  arc: { points: Vector3[] };
  /** campaign finished: the numbers behind the grade sheet */
  /** `marks`: [player, headshots, times down], which a guest's own world does not count */
  ending: { won: boolean; time: number; rescued: number; notes: number; marks: [number, number, number][] };
  /** something happened with a two-wheeler: on, off, kick, catch (engine runs), fail, stop, bump, land, crash, ram, grab, dry; `v` how fast or hard */
  ride: { id: number; kind: RideKind; act: RideAct; playerId: number; v: number; position: Vector3 };
  jump: { actorId: number; position: Vector3 };
  dryFire: { actorId: number; position: Vector3 };
  land: { actorId: number; position: Vector3 };
  /** a survivor pulls the pin ('pin', start of the throw) and lets go ('release', the grenade is live in World.grenades) */
  grenadeThrow: { actorId: number; stage: 'pin' | 'release'; position: Vector3 };
  /** a flying grenade hits something hard enough to clatter */
  grenadeBounce: { id: number; position: Vector3; speed: number; surface: SurfaceKind };
  /** blast at `position` (the grenade's centre); `floorY` is the surface it lay on / over, `kills` zombies it killed */
  grenadeExplode: { id: number; ownerId: number; position: Vector3; floorY: number; radius: number; kills: number; cause?: 'grenade' | 'lpg' };
}

type Handler<T> = (payload: T) => void;

export class EventBus<E extends object = GameEvents> {
  private handlers = new Map<keyof E, Set<Handler<any>>>();
  /** Sees every emitted event (the co-op host forwards them to clients). */
  tap: (<K extends keyof E>(type: K, payload: E[K]) => void) | null = null;

  on<K extends keyof E>(type: K, fn: Handler<E[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(fn);
    return () => set!.delete(fn);
  }

  emit<K extends keyof E>(type: K, payload: E[K]): void {
    this.tap?.(type, payload);
    const set = this.handlers.get(type);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  clear(): void {
    this.handlers.clear();
  }
}
