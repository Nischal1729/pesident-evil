import type * as THREE from 'three';

/**
 * Loose things: props of the set dresser that stand in nobody's way (no collision, not in the navigation). They are drawn
 * inside merged cells; this list says which vertices belong to which, so that render/phys/Loose.ts can take one out when it is
 * shot, kicked or blown over and put it back where it comes to lie. Looks only: every machine does it for itself.
 */

/** The merged mesh a part went into (filled in by SetDresser.build). */
export interface Home { mesh: THREE.Mesh | null; /** grow what the cell is culled by */ grow: ((x: number, y: number, z: number, r: number) => void) | null }
/** A run of vertices and indices in a merged mesh; `geo` is what they were made from, `local` its place within the item, `col` the colour it was painted with (see paint()); `far`: the simple version shown from afar in place of the others. */
export interface Piece { home: Home; geo: THREE.BufferGeometry; local: THREE.Matrix4 | null; v0: number; i0: number; col: number[]; far?: boolean }
export interface LooseThing { name: string; m: THREE.Matrix4; scale: number; pieces: Piece[]; shade: Piece | null; /** it stands in the way until something knocks it over: number in topple.ts */ topple?: number }

/** Vertex colours of a part: `c` for all of it, or the model's own (furniture), where `c` is what its tinted parts take (c[0] < 0: none) and a seed in c[3]. */
export function paint(g: THREE.BufferGeometry, c: number[]): Uint8Array {
  const own = g.attributes.fu ? (g.attributes.color.array as Uint8Array) : null, n = g.attributes.position.count, col = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const k = own && (c[0] < 0 || !own[i * 4 + 3]) ? own : null, o = k ? i * 4 : 0, t = k ?? c;
    col[i * 4] = t[o]; col[i * 4 + 1] = t[o + 1]; col[i * 4 + 2] = t[o + 2]; col[i * 4 + 3] = c[3];
  }
  return col;
}

export interface Weight {
  /** kilograms */
  kg: number;
  /** friction, bounce */
  f?: number; e?: number;
  /** mostly air between legs and arms: bodies sink into it instead of lying on its box */
  open?: boolean;
  /** walking into it does nothing */
  still?: boolean;
  /** what comes off when a bullet goes in: w wood, p plastic, c cloth or paper, m metal; the colour of it */
  chip?: string; tint?: [number, number, number];
  /** a bullet breaks it: what the bits are made of */
  brittle?: 'glass' | 'china';
  /** full of water: a bullet lets some of it out */
  wet?: boolean;
}
const CHIPS: Record<string, [string, number, number, number]> = {
  w: ['school_desk desk_exam desk table stool crate fragcrate lathi cricket carrom', 0.6, 0.44, 0.27], c: ['backpack duffel suitcase clothes books booklets newspaper carton carton_open cardbox shoe slippers mat_roll umbrella', 0.5, 0.4, 0.28],
  m: ['cans can plates bucket vessel vessel_tipped stove toolbox flightcase trolley cart handtruck iv_stand crutches lantern pc pc_on microscope wheelchair fan', 0.6, 0.6, 0.6],
};
export const WEIGHTS: Record<string, Weight> = {
  chair_fold: { kg: 4, open: true }, chair_stack: { kg: 4, open: true }, chair_oak: { kg: 6, open: true },
  chair: { kg: 4.5, open: true }, chair_orange: { kg: 3.2, open: true }, stool: { kg: 3.5, open: true }, school_desk: { kg: 16, open: true }, desk_exam: { kg: 14, open: true }, desk: { kg: 22, open: true }, table: { kg: 15, open: true },
  shoe: { kg: 0.4, f: 0.7, e: 0.15 }, slippers: { kg: 0.25, f: 0.7, e: 0.1 }, backpack: { kg: 3, f: 0.8, e: 0.05 }, duffel: { kg: 4, f: 0.8, e: 0.05 }, suitcase: { kg: 7, f: 0.6, e: 0.1 }, helmet: { kg: 1, f: 0.5, e: 0.35 }, clothes: { kg: 0.6, f: 0.9, e: 0, still: true },
  pc: { kg: 7, f: 0.6, e: 0.1, still: true }, pc_on: { kg: 7, f: 0.6, e: 0.1, still: true }, laptop: { kg: 1.6, e: 0.15 }, phones: { kg: 0.4, still: true }, books: { kg: 2.2, f: 0.6, e: 0.05 }, booklets: { kg: 0.8, e: 0.05 }, clipboard: { kg: 0.3, e: 0.1 }, newspaper: { kg: 0.12, f: 0.8, e: 0, still: true },
  cans: { kg: 0.5, f: 0.35, e: 0.35 }, can: { kg: 0.08, f: 0.35, e: 0.4 }, /* a litre of water in plastic; steel thalis and tumblers; only the laboratory's beakers are glass */ bottle: { kg: 0.7, f: 0.4, e: 0.25, wet: true }, plates: { kg: 1.6, f: 0.4, e: 0.2 }, glassware: { kg: 0.8, f: 0.4, e: 0.1, brittle: 'glass', still: true }, lantern: { kg: 0.9, e: 0.2 }, jug: { kg: 0.7, e: 0.3 },
  carton: { kg: 2, f: 0.55, e: 0.1 }, carton_open: { kg: 0.9, f: 0.55, e: 0.1 }, cardbox: { kg: 1.8, f: 0.55, e: 0.1 }, crate: { kg: 9, f: 0.55, e: 0.12 }, flightcase: { kg: 26, f: 0.5, e: 0.05, still: true }, toolbox: { kg: 7, e: 0.1 }, fragcrate: { kg: 12, e: 0.05 },
  cone: { kg: 2, f: 0.8, e: 0.25 }, wetfloor: { kg: 1.2, e: 0.15, open: true }, bucket: { kg: 0.9, f: 0.4, e: 0.3 }, biobin: { kg: 1.6, e: 0.2 }, trashbag: { kg: 2.5, f: 0.9, e: 0 }, watercan: { kg: 14, f: 0.6, e: 0.05 }, gallon: { kg: 10, e: 0.1 }, vessel: { kg: 5, f: 0.4, e: 0.15 }, vessel_tipped: { kg: 5, f: 0.4, e: 0.15 },
  standee: { kg: 3.5, open: true }, megaphone: { kg: 1.2, e: 0.2 }, microscope: { kg: 4.5, e: 0.05, still: true }, stove: { kg: 7, e: 0.05 }, mat_roll: { kg: 2, f: 0.8, e: 0.1 }, carrom: { kg: 6, e: 0.05 }, cricket: { kg: 2, e: 0.2 }, lathi: { kg: 0.8, e: 0.2 }, crutches: { kg: 1.5, e: 0.15 }, umbrella: { kg: 0.5, e: 0.1 },
  trolley: { kg: 20, f: 0.15, open: true }, cart: { kg: 30, f: 0.25, open: true, still: true }, handtruck: { kg: 11, open: true }, iv_stand: { kg: 4, open: true }, fan: { kg: 5, open: true }, dispenser: { kg: 12 }, wheelchair: { kg: 14, f: 0.15, open: true },
};

for (const k in CHIPS) for (const n of CHIPS[k][0].split(' ')) { const w = WEIGHTS[n]; if (w) { w.chip = k; w.tint = [CHIPS[k][1], CHIPS[k][2], CHIPS[k][3]]; } }

export const LOOSE: LooseThing[] = [];
