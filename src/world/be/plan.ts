import { BE_IN, BE_LEVELS, BE_LIFT, type V2 } from '../layout';

/**
 * Plan of the BE block's ground, first and second floor in the BE frame (s south, d west, metres), after the plan board
 * of the 11th floor (reference/TRUTH.md, reference/BE_NOTES.md §3): a lobby between two banks of three lifts, one long hall
 * with a void over its whole length, the block 1109 (orange towards the lobby) standing in the middle of it, rooms all
 * round and six stairs A–F. Walls are not listed: they stand wherever two different regions meet.
 */
export const FL = [BE_LEVELS.G, BE_LEVELS.F1, BE_LEVELS.F2];
export const TOP = BE_LEVELS.top;
export const FH = FL[1] - FL[0];
/** Ceilings above the floor: rooms under the slab, halls and galleries under a flat false ceiling; `HIGH` closes void and lobby. */
export const ROOM_H = 3.5, HALL_H = 2.85, HIGH = TOP - 0.2;
export const HEAD = 2.4;
/** Inner face of the west walls: north part, middle, south wing (they follow the shell, layout.ts). 1108 ends at WX, before the open balcony. */
const { dN: WN, dM: WM, dS: WS, sN: SN } = BE_IN, WX = WM - 1.0;

export type Rect = [number, number, number, number]; // s0, s1, d0, d1
export type RoomKind = 'class' | 'office' | 'lab' | 'exam' | 'bio' | 'seminar' | 'wc';
export interface Room { id: string; r: Rect[]; r1?: Rect[]; no: string; kind: [RoomKind, RoomKind, RoomKind] }

/** Void in the middle of the hall: on the ground floor only its middle part, open to the basement. */
export const VOID: Rect[] = [[-9, 8, 13.1, 21.05], [-22.6, 22.4, 13.1, 21.05], [-22.6, 22.4, 13.1, 21.05]];
export const LOBBY: Rect = [-6.2, 6.2, 1.6, 10.6];

export const ROOMS: Room[] = [
  { id: 'N1', no: '13', r: [[-38.9, -30.35, 1.1, 13.05]], kind: ['class', 'class', 'class'] },
  { id: 'N2', no: '14B', r: [[-25.9, -17.6, 1.1, 10.6]], kind: ['class', 'class', 'class'] },
  { id: 'N3', no: '14A', r: [[-17.6, -9.4, 1.1, 10.6]], kind: ['class', 'lab', 'class'] },
  { id: 'S1', no: '03', r: [[13.35, 17.75, 1.1, 10.6]], kind: ['office', 'office', 'office'] },
  { id: 'S2', no: '04', r: [[17.75, 25.9, 1.1, 10.6]], kind: ['class', 'class', 'class'] },
  { id: 'O5', no: '05', r: [[30.35, 38.9, 1.1, 21.15], [25.9, 30.35, 13.15, 21.15]], kind: ['office', 'office', 'office'] },
  { id: 'R6', no: '06', r: [[31.0, 38.9, 32.85, 42.5]], kind: ['class', 'class', 'class'] },
  { id: 'R8', no: '08', r: [[9.1, 26.45, 24.05, WX]], r1: [[9.1, 26.45, 24.05, WX], [9.1, 21.9, 21.05, 24.05]], kind: ['exam', 'lab', 'bio'] },
  { id: 'R9', no: '09', r: [[-6.3, 6.65, 21.05, 34.65]], kind: ['seminar', 'lab', 'seminar'] },
  { id: 'R10A', no: '10A', r: [[-17.2, -8.9, 24.05, WN]], kind: ['class', 'class', 'class'] },
  { id: 'R10B', no: '10B', r: [[-25.5, -17.2, 24.05, WN]], kind: ['class', 'class', 'class'] },
  { id: 'R11', no: '11', r: [[-38.9, -29.7, 21.05, WN]], kind: ['lab', 'class', 'lab'] },
  { id: 'R12', no: '12', r: [[-38.9, -25.4, 13.05, 21.05]], kind: ['lab', 'class', 'class'] },
  { id: 'WC', no: '', r: [[3.95, 9.1, 37.05, WM]], kind: ['wc', 'wc', 'wc'] },
];
export const room = (id: string): Room => ROOMS.find((r) => r.id === id)!;

/** Solid parts: lift banks, service lift, ducts and the closed rooms (stores, accessible WC, 1107). */
export const CORES: Rect[] = [
  [-9.4, -6.2, 1.6, 10.6], [6.2, 9.3, 1.6, 10.6], [31.0, 33.7, 27.5, 30.6], [SN, -0.45, 37.05, WM], [31.0, 38.9, 42.5, WS], [26.45, 31.0, 43.35, WM],
];

/**
 * Stairs: two lanes side by side between s0 and s1, treads along s. From the floor at d `at` the first flight climbs `dir`
 * (±1 along d) to a half landing `run` metres on, which reaches to `end`; the second comes back beside it.
 */
export interface Stair { id: string; s0: number; s1: number; at: number; dir: 1 | -1; end: number; up: 1 | -1 }
export const RUN = 4.0;
/** `up`: the side (+1 south, −1 north) of the flight that goes up from the floor. */
export const STAIRS: Stair[] = [
  { id: 'A', s0: 9.3, s1: 13.35, at: 6.9, dir: -1, end: 1.1, up: 1 },
  { id: 'B', s0: 25.9, s1: 30.35, at: 6.9, dir: -1, end: 1.1, up: -1 },
  { id: 'F', s0: -30.35, s1: -25.9, at: 6.9, dir: -1, end: 1.1, up: 1 },
  { id: 'C', s0: 26.45, s1: 31.0, at: 37.5, dir: 1, end: 43.35, up: 1 },
  { id: 'D', s0: -0.45, s1: 3.95, at: WM - 6.0, dir: 1, end: WM, up: -1 },
  { id: 'E', s0: -29.7, s1: -25.5, at: WN - 6.0, dir: 1, end: WN, up: -1 },
];
export const well = (t: Stair): Rect => [t.s0, t.s1, Math.min(t.at, t.end), Math.max(t.at, t.end)];
/** Timber flights across the void's north half: floor they start from, s range, d at the foot and at the head. */
export const TIMBER: { f: number; s0: number; s1: number; from: number; to: number }[] = [
  { f: 0, s0: -20.9, s1: -18.5, from: 21.05, to: 13.1 },
  { f: 1, s0: -16.1, s1: -13.7, from: 21.05, to: 13.1 },
];

const INSIDE: Rect[] = [[-38.9, 38.9, 1.1, WN], [SN, 38.9, WN, WM], [31.0, 38.9, WM, WS]];
const OUT: Rect[] = [[-11.2, 11.2, 1.1, 1.6], [9.1, 26.45, WX, WM]]; // behind the entrance wall; the open balcony behind 1108

export type Kind = 'none' | 'core' | 'lobby' | 'void' | 'well' | 'hall' | 'room';
export interface Region { kind: Kind; id: string }
const NONE: Region = { kind: 'none', id: '' }, CORE: Region = { kind: 'core', id: '' }, HALL: Region = { kind: 'hall', id: '' }, VOID_: Region = { kind: 'void', id: '' }, LOB: Region = { kind: 'lobby', id: '' };
const REG = new Map<string, Region>([...ROOMS.map((r) => [r.id, { kind: 'room', id: r.id }] as [string, Region]), ...STAIRS.map((t) => [t.id, { kind: 'well', id: t.id }] as [string, Region])]);
const inR = (q: Rect, s: number, d: number) => s > q[0] && s < q[1] && d > q[2] && d < q[3];

/** What is at (s, d) on floor f. */
export function at(f: number, s: number, d: number): Region {
  if (!INSIDE.some((q) => inR(q, s, d)) || OUT.some((q) => inR(q, s, d))) return NONE;
  if (CORES.some((q) => inR(q, s, d))) return CORE;
  for (const r of ROOMS) if (((f && r.r1) || r.r).some((q) => inR(q, s, d))) return REG.get(r.id)!;
  for (const t of STAIRS) if (inR(well(t), s, d)) return REG.get(t.id)!;
  if (inR(VOID[f], s, d)) return VOID_;
  if (inR(LOBBY, s, d)) return f ? LOB : HALL;
  return HALL;
}

const lines = (k: 0 | 2): number[] => {
  const v = new Set<number>();
  for (const q of [...INSIDE, ...OUT, ...CORES, ...VOID, LOBBY, ...ROOMS.flatMap((r) => [...r.r, ...(r.r1 ?? [])]), ...STAIRS.map(well)]) { v.add(q[k]); v.add(q[k + 1]); }
  return [...v].sort((a, b) => a - b);
};
const SL = lines(0), DL = lines(2);
const grid = [0, 1, 2].map((f) => SL.slice(1).map((s1, i) => DL.slice(1).map((d1, j) => at(f, (SL[i] + s1) / 2, (DL[j] + d1) / 2))));

/** Plan of floor f cut into rectangles over which `key` is the same ('' = left out). */
export function tiles(key: (r: Region, above: Region, below: Region) => string, f: number): { k: string; r: Rect }[] {
  const n = SL.length - 1, m = DL.length - 1, K = grid[f].map((c, i) => c.map((r, j) => key(r, grid[Math.min(f + 1, 2)][i][j], grid[Math.max(f - 1, 0)][i][j]))), done = K.map((c) => c.map(() => false));
  const out: { k: string; r: Rect }[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const k = K[i][j]; if (done[i][j] || !k) continue;
    let b = j; while (b + 1 < m && !done[i][b + 1] && K[i][b + 1] === k) b++;
    let a = i; grow: while (a + 1 < n) { for (let q = j; q <= b; q++) if (done[a + 1][q] || K[a + 1][q] !== k) break grow; a++; }
    for (let p = i; p <= a; p++) for (let q = j; q <= b; q++) done[p][q] = true;
    out.push({ k, r: [SL[i], SL[a + 1], DL[j], DL[b + 1]] });
  }
  return out;
}

/** Line where two regions meet, on one floor: along s at depth `at` (axis 's') or along d; `lo` lies towards smaller d / s. */
export interface Edge { axis: 's' | 'd'; at: number; a: number; b: number; lo: Region; hi: Region }
export function edges(f: number): Edge[] {
  const g = grid[f], n = SL.length - 1, m = DL.length - 1, out: Edge[] = [];
  const cell = (i: number, j: number) => (i < 0 || j < 0 || i >= n || j >= m ? NONE : g[i][j]);
  for (const axis of ['s', 'd'] as const) {
    const [N, M] = axis === 's' ? [m, n] : [n, m], [AT, U] = axis === 's' ? [DL, SL] : [SL, DL];
    for (let p = 0; p <= N; p++) {
      let run: Edge | null = null;
      for (let q = 0; q < M; q++) {
        const lo = axis === 's' ? cell(q, p - 1) : cell(p - 1, q), hi = axis === 's' ? cell(q, p) : cell(p, q);
        if (lo === hi) { run = null; continue; }
        if (run && run.lo === lo && run.hi === hi) run.b = U[q + 1]; else out.push((run = { axis, at: AT[p], a: U[q], b: U[q + 1], lo, hi }));
      }
    }
  }
  return out;
}

/** Openings in the walls. door: two timber leaves open into the room; shut: the same, closed; gap: no leaves; win: sliding window behind level bars, hatch: white barred window of an office; high: louvred window over the void; glazed: timber and glass screen; lift: the working lift's landing door (layout.ts BE_LIFT). */
export interface Opening { f: number[]; axis: 's' | 'd'; at: number; a: number; b: number; kind: 'door' | 'shut' | 'gap' | 'win' | 'hatch' | 'high' | 'glazed' | 'lift'; leaf?: ['flat' | 'side' | '', 'flat' | 'side' | ''] }
const ALL = [0, 1, 2], UP = [1, 2];
const o = (f: number[], axis: 's' | 'd', at: number, kind: Opening['kind'], a: number, b: number, leaf?: Opening['leaf']): Opening => ({ f, axis, at, a, b, kind, leaf });
export const OPENINGS: Opening[] = [
  o([0], 'd', 6.2, 'lift', BE_LIFT.door[0], BE_LIFT.door[1]),
  // east rooms, doors on the gallery
  o(ALL, 's', 10.6, 'door', -25.55, -23.55, ['side', 'flat']), o(ALL, 's', 10.6, 'win', -22.2, -20.4), o(ALL, 's', 10.6, 'win', -20.0, -18.2),
  o(ALL, 's', 10.6, 'door', -11.75, -9.75, ['flat', 'side']), o(ALL, 's', 10.6, 'win', -17.0, -15.2), o(ALL, 's', 10.6, 'win', -14.8, -13.0),
  o(ALL, 's', 10.6, 'door', 13.7, 15.7, ['side', '']), o(ALL, 's', 10.6, 'win', 16.05, 17.35),
  o(ALL, 's', 10.6, 'win', 18.2, 20.0), o(ALL, 's', 10.6, 'win', 20.4, 22.2), o(ALL, 's', 10.6, 'door', 23.55, 25.55, ['flat', 'side']),
  // the ends of the gallery: 1113 in the north, the timber and glass screen of the department office in the south
  o(ALL, 'd', -30.35, 'door', 10.85, 12.75, ['', 'side']), o(ALL, 'd', 30.35, 'glazed', 10.75, 13.0),
  // south end of the hall: barred window of the office
  o(ALL, 'd', 25.9, 'hatch', 17.3, 19.5), o(ALL, 's', 21.15, 'door', 32.0, 34.0, ['flat', 'flat']),
  // 1112, 1113, 1111
  o(ALL, 'd', -25.4, 'door', 13.4, 15.4, ['side', 'flat']), o(ALL, 'd', -25.4, 'win', 16.7, 18.5), o(ALL, 'd', -25.4, 'win', 18.8, 20.6),
  o(ALL, 's', 13.05, 'door', -36.6, -34.6, ['flat', 'flat']), o(ALL, 's', 21.05, 'door', -28.6, -26.6, ['flat', 'flat']),
  o(ALL, 'd', -29.7, 'door', 21.5, 23.5, ['side', 'flat']),
  // 1110
  o(ALL, 's', 24.05, 'door', -25.1, -23.1, ['side', 'flat']), o(ALL, 's', 24.05, 'win', -21.8, -20.0), o(ALL, 's', 24.05, 'win', -19.6, -17.8),
  o(ALL, 's', 24.05, 'door', -11.3, -9.3, ['flat', 'side']), o(ALL, 's', 24.05, 'win', -16.6, -14.8), o(ALL, 's', 24.05, 'win', -14.4, -12.6), o(ALL, 'd', -8.9, 'door', 31.4, 33.4, ['flat', 'flat']),
  // 1109
  o(ALL, 'd', -6.3, 'door', 26.0, 28.0, ['flat', 'flat']), o(ALL, 'd', 6.65, 'door', 26.0, 28.0, ['flat', 'flat']), o(ALL, 'd', -6.3, 'win', 30.0, 31.8), o(ALL, 'd', 6.65, 'win', 30.0, 31.8),
  // 1108
  o([0], 's', 24.05, 'door', 9.5, 11.5, ['side', 'flat']), o([0], 's', 24.05, 'win', 13.4, 15.4), o([0], 's', 24.05, 'win', 16.2, 18.2), o([0], 's', 24.05, 'win', 19.0, 21.0), o(ALL, 's', 24.05, 'door', 23.2, 25.2, ['', 'flat']),
  o(ALL, 'd', 9.1, 'door', 34.9, 36.8, ['flat', 'flat']), o(ALL, 'd', 26.45, 'door', 27.0, 29.0, ['flat', 'flat']),
  ...[10.1, 13.1, 16.1, 19.1].map((s) => o(UP, 's', 21.05, 'high', s, s + 1.9)),
  // 1106, toilets, and doors that stay shut: service lift, stores, accessible toilet, 1107
  o(ALL, 'd', 31.0, 'door', 33.4, 35.4, ['side', 'flat']), o(ALL, 's', 37.05, 'gap', 5.4, 7.4),
  o(ALL, 's', 37.05, 'shut', -7.9, -6.9), o(ALL, 's', 37.05, 'shut', -4.4, -2.4), o(ALL, 's', 42.5, 'shut', 34.2, 36.2),
];
/** Wall piece beside the orange wall at the foot of the void, with the red directory board (2021 tour 3:36). */
export const STUB = { at: 21.05, a: 6.65, b: 8.0 };
/** Square columns: [s, d, first floor it stands on, last]. Along the void in the north, under the wall of 1108 in the south. */
export const COLUMNS: [number, number, number, number][] = [
  [-9.35, 13.45, 0, 2], [-9.35, 20.7, 0, 2], [-22.25, 13.45, 0, 2], [-22.25, 20.7, 0, 2], [9.1, 21.35, 0, 0], [13.35, 21.05, 0, 0], [17.6, 21.05, 0, 0], [21.9, 21.35, 0, 0], [31.0, 24.2, 0, 2], [35.0, 27.0, 0, 2],
];
