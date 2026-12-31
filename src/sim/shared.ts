/**
 * The slow-changing part of a run: objectives, interactable things, doors, boss, music. Plain JSON, bumped by version:
 * the HUD, the prop renderer and the audio read it, and a co-op host sends it whole to its clients when it changes.
 */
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
}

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
  boss: { name: string; hp: number; max: number } | null;
  music: MusicMood;
  rescued: string[];
  notes: string[];
  /** endless: the running pop quiz */
  quiz: { title: string; text: string } | null;
}

export function newShared(mode: Shared['mode']): Shared {
  return { v: 1, mode, chapter: 0, chapterTitle: '', objectives: [], things: {}, locked: {}, boss: null, music: 'explore', rescued: [], notes: [], quiz: null };
}
