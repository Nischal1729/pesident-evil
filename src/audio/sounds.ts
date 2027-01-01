/**
 * How each recording is used. The build tool levels every clip to the same loudness, so `db` alone decides how loud a
 * sound is next to the others; `ref` is the distance in metres up to which it keeps that level, `roll` how fast it falls after.
 */
export interface Sound {
  db: number;
  ref?: number;
  roll?: number;
  /** random pitch and level spread (± part, ± dB) */
  jit?: number;
  lev?: number;
  /** at most this many at once, and at least this many seconds apart */
  max?: number;
  gap?: number;
  prio?: number;
  /** how much goes into the reverb of the place */
  rev?: number;
  bus?: 'ui' | 'amb';
}

const gun = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 5, roll: 0.55, jit: 0.025, lev: 0.8, max: 7, prio: 9, rev: 0.34, ...x });
const part = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 1.6, roll: 1.2, jit: 0.03, lev: 1, max: 4, prio: 6, rev: 0.08, ...x });
const hit = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 2.5, roll: 1, jit: 0.08, lev: 2, max: 5, prio: 4, rev: 0.16, gap: 0.02, ...x });
const step = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 1.6, roll: 1.3, jit: 0.06, lev: 2, max: 8, prio: 2, rev: 0.12, ...x });
const throat = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 2.6, roll: 0.95, jit: 0.07, lev: 1.5, max: 5, prio: 5, rev: 0.22, ...x });
const thing = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 3, roll: 1, jit: 0.03, lev: 1, max: 3, prio: 6, rev: 0.16, ...x });
const ui = (db: number, x: Partial<Sound> = {}): Sound => ({ db, jit: 0.02, lev: 1, max: 2, prio: 7, gap: 0.05, bus: 'ui', ...x });
const place = (db: number, x: Partial<Sound> = {}): Sound => ({ db, ref: 10, roll: 0.8, jit: 0.025, lev: 2, max: 3, prio: 1, rev: 0.12, bus: 'amb', ...x });

export const SOUNDS = {
  // ---- weapons: each from its own real gun
  pistol: gun(-8), revolver: gun(-5.5, { rev: 0.44 }), smg: gun(-10.5, { rev: 0.22, jit: 0.02 }), rifle: gun(-7.5, { rev: 0.36, jit: 0.02 }),
  shotgun: gun(-5, { rev: 0.46 }), lmg: gun(-8, { rev: 0.28, jit: 0.02 }), crossbow: gun(-15, { ref: 3, roll: 1, rev: 0.12 }), arcgun: gun(-10, { rev: 0.3 }),
  /** a shot's echo between the blocks, outdoors only */
  tail: { db: -17, ref: 12, roll: 0.4, jit: 0.04, lev: 1, max: 2, gap: 0.16, prio: 3, rev: 0.1 } as Sound,
  /** the same kinds of guns recorded from a long way off */
  far_shot: gun(-15, { ref: 30, roll: 0.7, max: 4, prio: 3, rev: 0.2 }), far_boom: gun(-9, { ref: 40, roll: 0.6, max: 2, rev: 0.2 }),
  dry: part(-21), mag_out: part(-19), mag_in: part(-17), rack_pistol: part(-18), rack_rifle: part(-17), pump: part(-15), shell_in: part(-19), belt: part(-17),
  /** a perfect reload: one firm seat; a fumbled one */
  clean: part(-13, { prio: 8 }), fumble: part(-18), handle: part(-24), casing: part(-31, { max: 4, gap: 0.05, prio: 1, jit: 0.08 }), shell_drop: part(-29, { max: 2, prio: 1 }),
  swing: part(-17, { max: 3, jit: 0.07 }), bat_hit: hit(-9, { prio: 7 }), pin: part(-20), throw: part(-21, { jit: 0.08 }), bounce: thing(-17, { jit: 0.08 }),
  explode: gun(-2, { ref: 9, roll: 0.5, max: 3, prio: 10, rev: 0.6 }), explode_gas: gun(-1, { ref: 10, roll: 0.5, max: 2, prio: 10, rev: 0.6 }), smash: thing(-12), ignite: thing(-10, { ref: 5 }),
  // ---- what bullets hit
  hit_concrete: hit(-19), hit_metal: hit(-20), hit_wood: hit(-18), hit_dirt: hit(-20), hit_flesh: hit(-17, { max: 4 }), hit_head: hit(-12, { prio: 7, max: 2 }),
  ricochet: hit(-25, { max: 1, gap: 1.2 }),
  // ---- feet
  step_concrete: step(-19), step_tile: step(-20), step_grass: step(-20), step_drag: step(-21, { max: 5, prio: 1 }), land: step(-15, { prio: 4 }), cloth: step(-28, { max: 2, gap: 0.3 }), fall: hit(-17, { max: 3, jit: 0.1, prio: 3 }),
  // ---- the infected: people, hoarse and tired
  z_groan: throat(-15), z_breath: throat(-17, { ref: 1.8, roll: 1.3, max: 4 }), z_snarl: throat(-12), z_attack: throat(-11, { prio: 7, max: 4 }), z_pain: throat(-14, { max: 3, gap: 0.12 }), z_death: throat(-13, { prio: 6 }),
  z_scream: throat(-10, { ref: 6, roll: 0.7, prio: 8, max: 2, gap: 0.4 }), z_retch: throat(-12, { prio: 7 }), z_burst: thing(-7, { ref: 5, prio: 8 }), z_horde: throat(-13, { ref: 14, roll: 0.6, max: 2, prio: 6 }), helmet: hit(-13, { prio: 7 }),
  // ---- the invigilator
  shoe: step(-13, { ref: 4, roll: 0.8, prio: 7, rev: 0.4, jit: 0.02 }), keys: step(-19, { ref: 3, prio: 6, rev: 0.25 }), cane: thing(-13, { ref: 5, prio: 8, rev: 0.4 }), slam: thing(-5, { ref: 7, roll: 0.7, prio: 9, rev: 0.45 }),
  // ---- the player
  hurt_m: part(-14, { max: 1, gap: 0.45, prio: 8, rev: 0.05 }), hurt_f: part(-15, { max: 1, gap: 0.45, prio: 8, rev: 0.05 }), blow: part(-13, { max: 2, gap: 0.1, prio: 7 }), heart: part(-17, { max: 2, prio: 9, jit: 0, lev: 0, rev: 0 }), gasp: part(-20, { max: 1, gap: 2 }),
  // ---- doors, gates, crates
  gate_hit: thing(-12, { ref: 5, roll: 0.75, max: 4, jit: 0.06, rev: 0.3 }), gate_break: thing(-4, { ref: 8, roll: 0.6, prio: 9, rev: 0.4 }), door: thing(-14, { rev: 0.25 }), door_metal: thing(-11, { ref: 4, rev: 0.3 }), hammer: thing(-15, { jit: 0.05 }), wood: thing(-16),
  bang: thing(-13, { ref: 5, jit: 0.08, gap: 0.12 }), paw: thing(-21, { jit: 0.1, gap: 0.2 }), latch: thing(-18),
  // ---- things picked up and used
  ammo: part(-19), gear: part(-19), medkit: part(-19), bandage: part(-18), paper: part(-19), keyring: part(-21), steel: thing(-19), gulp: part(-17), breaker: thing(-12, { rev: 0.3 }), pour: thing(-17), toolbox: thing(-17), squelch: thing(-20),
  // ---- vehicles (pack `ride`; engines, tyres and wind are made by rideCore.ts)
  kick: thing(-15, { ref: 3, jit: 0.04, prio: 7 }), horn_scooter: thing(-9, { ref: 9, roll: 0.55, jit: 0, lev: 0, max: 2, prio: 8, rev: 0.35 }), horn_bike: thing(-9, { ref: 10, roll: 0.55, jit: 0, lev: 0, max: 2, prio: 8, rev: 0.35 }), horn_big: thing(-8, { ref: 11, roll: 0.55, jit: 0, lev: 0, max: 2, prio: 8, rev: 0.35 }),
  // ---- the lift
  lift_ding: thing(-17, { jit: 0, ref: 3, rev: 0.25 }), lift_open: thing(-16, { jit: 0.02, ref: 3, rev: 0.25 }), lift_shut: thing(-12, { jit: 0.02, ref: 3, rev: 0.25 }), lift_run: thing(-17, { ref: 2.5, jit: 0, max: 1, prio: 7, rev: 0 }), lift_thud: thing(-9, { ref: 4, prio: 8, rev: 0.3 }),
  // ---- the interface: paper, a pen, a stamp. No beeps
  ui_click: ui(-27), ui_page: ui(-25), ui_stamp: ui(-16), ui_tick: ui(-25, { jit: 0 }),
  // ---- events in the place
  bell: { db: -8, ref: 22, roll: 0.45, jit: 0, lev: 0, max: 2, prio: 9, rev: 0.4 } as Sound, bell_long: { db: -6, ref: 30, roll: 0.35, jit: 0, lev: 0, max: 1, prio: 10, rev: 0.45 } as Sound,
  applause: { db: -9, ref: 16, roll: 0.55, jit: 0, lev: 0, max: 1, prio: 9, rev: 0.45 } as Sound,
  can_open: thing(-12, { ref: 4 }), slurp: thing(-17, { ref: 4, roll: 0.9 }), can_hiss: thing(-24, { ref: 3 }), alarm: thing(-13, { ref: 9, roll: 0.6, jit: 0, max: 2, prio: 8, rev: 0.35 }), siren: thing(-10, { ref: 25, roll: 0.45, jit: 0, max: 1, prio: 8, rev: 0.4 }), gas: thing(-15, { ref: 4, max: 2, prio: 8 }),
  genset: thing(-13, { ref: 5, roll: 0.75, jit: 0, max: 1, prio: 8, rev: 0.2 }), gen_start: thing(-10, { ref: 6, prio: 9 }), fire: thing(-17, { ref: 3.5, max: 3, prio: 5 }),
  // ---- Bangalore
  crow: place(-15), myna: place(-18), koel: place(-17, { ref: 14 }), kite: place(-18, { ref: 20 }), parakeet: place(-19), squirrel: place(-20, { ref: 7 }), bulbul: place(-19), barbet: place(-19, { ref: 16 }), lapwing: place(-18, { ref: 16 }), owlet: place(-17, { ref: 12 }), gecko: place(-19, { ref: 5, roll: 1 }), dogs: place(-18, { ref: 25, max: 2 }),
  horn: place(-19, { ref: 60, roll: 0.7, max: 2, rev: 0.25 }), auto: place(-20, { ref: 55, roll: 0.7, max: 2 }), bus: place(-20, { ref: 60, roll: 0.7, max: 2 }), bike: place(-20, { ref: 55, roll: 0.7, max: 2 }), temple: place(-20, { ref: 60, max: 1, rev: 0.3 }), ambulance: place(-23, { ref: 90, roll: 0.7, max: 1, rev: 0.3 }),
  cooker: place(-17, { ref: 6, max: 1 }), vessels: place(-18, { ref: 6, max: 2 }), broom: place(-21, { ref: 6, max: 1 }),
  thunder: { db: -9, jit: 0.05, lev: 2, max: 2, prio: 8, rev: 0, bus: 'amb' } as Sound, thunder_far: { db: -15, jit: 0.05, lev: 2, max: 2, prio: 6, rev: 0, bus: 'amb' } as Sound,
} satisfies Record<string, Sound>;

export type SoundName = keyof typeof SOUNDS;
/** looped beds of the world pack (levels are set by place.ts) */
export type BedName = 'bed_day' | 'bed_dusk' | 'bed_night' | 'road' | 'fan' | 'rain_open' | 'rain_tin' | 'rain_leaf';
