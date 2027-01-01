/**
 * The slow-changing part of a run: objectives, interactable things, doors, boss, music. Plain JSON, bumped by version:
 * the HUD, the prop renderer and the audio read it, and a co-op host sends it whole to its clients when it changes.
 */
import type { LiftState } from './lift';
import type { GarageState } from './ride/garage';
import type { RideCard } from './ride/net';

export type V3 = [number, number, number];

export interface Objective {
  id: string;
  title: string;
  detail?: string;
  count?: [number, number];
  /** 0..1 bar */
  progress?: number;
  /** World.time at which a countdown ends */
  until?: number;
  markers?: V3[];
  optional?: boolean;
  done?: boolean;
  /** its parts, ticked off one by one under the title; in order: numbered, and the numbers stand on the markers too */
  steps?: Step[];
  ordered?: boolean;
  /** one line at the top of the screen for as long as it holds (ui/hints.ts) */
  hint?: Hint;
}
export interface Step { text: string; done?: boolean; at?: V3 }
/** [X] in the text is drawn as a key */
export interface Hint { id: string; title: string; text: string; tone: 'danger' | 'warn' | 'good' | 'info' }

export type ThingState = 'off' | 'ready' | 'busy' | 'done';
/** Something in the world a survivor can use (E). `prop` is an objective prop kind (world/objectiveProps.ts). */
export interface Thing {
  id: string;
  prop: string | null;
  pos: V3;
  yaw: number;
  state: ThingState;
  /** progress of 'busy' */
  p: number;
  /** prompt when usable; empty = scenery */
  label: string;
  /** seconds E must be held (0 = a press) */
  hold: number;
  cost: number;
  /** use distance */
  r: number;
  /** shown on the HUD from afar */
  marker?: boolean;
  /** width for doors */
  w?: number;
  /** soft highlight so small pickups can be found in the dark */
  glow?: boolean;
}

export type MusicMood = 'none' | 'menu' | 'explore' | 'tension' | 'horde' | 'boss' | 'safe' | 'finale';

export interface Shared {
  v: number;
  mode: 'endless' | 'campaign';
  chapter: number;
  chapterTitle: string;
  objectives: Objective[];
  things: Record<string, Thing>;
  /** door id → locked */
  locked: Record<string, boolean>;
  boss: { name: string; hp: number; max: number; /** the exam rule he has just called: break it and he comes for you */ rule?: { id: 'silence' | 'still'; text: string; from: number; until: number } | null } | null;
  /** the Proctor walking about between the goals: what he is up to, and with whom */
  proctor: { mood: 'comes' | 'angry' | 'leaves'; who: number } | null;
  music: MusicMood;
  rescued: string[];
  notes: string[];
  /** endless: the running pop quiz */
  quiz: { title: string; text: string } | null;
  /** the cutscene on screen (campaign/scenes.ts): t0 is the World.time it began, skips the players who want to move on */
  scene: { id: string; t0: number; live: boolean; skips: number[]; /** the shot the script has called for, and when */ cue?: [string, number]; /** World.time it closes, for scenes without a fixed end */ end?: number } | null;
  /** a decision the players are making now: votes by player id */
  choice: Choice | null;
  /** decisions made so far: choice id → option */
  choices: Record<string, number>;
  /** the college timetable (campaign/timetable.ts): where the infected have class and when the next bell rings */
  bell: { n: number; zone: string; next: string; until: number; len: number; rang: number } | null;
  /** the register at the end: present, of everybody who could have been */
  attendance: [number, number] | null;
  /** what is drawing the infected right now (tricks.ts) */
  lures: Lure[];
  /** what the big screen of the Opera House shows (world/gjb/operaArt.ts SLIDES) */
  slide: number;
  /** cylinders gone up and car alarms run flat, by key (world/hot.ts) */
  spent: string[];
  /** cylinders about to go up */
  hissing: string[];
  /** the running assignment, and how many were handed in on time */
  task: { id: string; title: string; text: string; n: number; of: number; done: boolean } | null;
  submitted: number;
  /** the BE block's working lift (sim/lift.ts) */
  lift: LiftState;
  /** student ID cards by player id: the Proctor takes one instead of you */
  cards: Record<string, number>;
  /** petrol, keys and plugs the team carries (ride/garage.ts) */
  garage: GarageState | null;
  /** co-op: the two-wheelers one can ride (ride/net.ts), and what they have knocked over (world/topple.ts) */
  rides: RideCard[]; felled: number[];
}
export interface Lure { id: number; kind: 'can' | 'alarm' | 'siren' | 'applause'; x: number; y: number; z: number; /** how far it works */ r: number; from: number; until: number; /** a car: its heading and half sizes */ yaw?: number; hw?: number; hl?: number }
export interface Choice { id: string; title: string; options: { label: string; text: string }[]; votes: Record<string, number>; t0: number; until: number }

export function newShared(mode: Shared['mode']): Shared {
  return { v: 1, mode, chapter: 0, chapterTitle: '', objectives: [], things: {}, locked: {}, lift: { at: 0, to: 0, phase: 'open', t0: 0, stall: false }, boss: null, proctor: null, music: 'explore', rescued: [], notes: [], quiz: null, scene: null, choice: null, choices: {}, bell: null, attendance: null, lures: [], spent: [], hissing: [], task: null, submitted: 0, cards: {}, slide: 0, garage: null, rides: [], felled: [] };
}
