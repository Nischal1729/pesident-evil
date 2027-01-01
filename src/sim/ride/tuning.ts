/**
 * Every number that decides how the vehicles feel and what they are good for, in one place. Lengths in metres, speeds in m/s
 * (× 3.6 = km/h), times in seconds, angles in radians. tools/test/ride.mjs measures what comes of them.
 */
export type RideKind = 'scooter' | 'motorcycle' | 'fast' | 'classic' | 'retro';
/** the models in Props.ts: the two ordinary ones that stand in every row, and the ones of their own (tools/props/heroes.py) */
export type RideProp = 'bike' | 'motorbike' | 'racer' | 'classic' | 'retro';

/** One type of vehicle. Three and four wheels will need their own `steering` (no lean) in machine.ts; the rest is shared. */
export interface RideSpec {
  /** what the player reads */
  name: string;
  /** the model in Props.ts */
  prop: RideProp;
  /** speed on the flat with one rider, and the pull at a standstill (m/s²) */
  top: number; pull: number;
  /** how the pull fades towards the top speed: a belt drive keeps pulling, a small engine with gears runs out */
  fade: number;
  /** speeds at which it changes gear (none: belt drive); while changing there is no pull */
  gears: number[]; shift: number;
  /** wheels: half the wheelbase, radius front and rear */
  half: number; rf: number; rr: number;
  /** slowest turning circle (radius), and how fast it follows the handlebar (1/s: a light one is quicker) */
  turn: number; quick: number;
  /** side acceleration it can lean into on dry asphalt */
  grip: number;
  /** tank, in seconds at full throttle; a third of that is used when it idles */
  tank: number;
  /** kicks needed when everything is in order: chance per kick */
  start: number;
  /** how far it leans on its side stand, how far the handlebar is turned there */
  stand: number; lock: number;
  /** how far the rider ducks behind the bars at speed (rad) */
  tuck: number;
  /** share of the usual speed it loses per infected run over, of the usual wear; how far it is heard (× RIDE.hear…) */
  plough: number; wear: number; loud: number;
}

export const SPECS: Record<RideKind, RideSpec> = {
  // 70, 90 and 130 km/h, the classic 100, the steel scooter 75. The campus is 300 m across, so the pull matters as much as the top: 60 km/h after 4.5, 3.2 and 2.3 s
  scooter: { name: 'scooter', prop: 'bike', top: 19.5, pull: 5.4, fade: 1.7, gears: [], shift: 0, half: 0.63, rf: 0.233, rr: 0.217, turn: 1.5, quick: 11.5, grip: 8.6, tank: 260, start: 0.75, stand: 0.125, lock: 0.5, tuck: 0.08, plough: 1.15, wear: 1.2, loud: 0.8 },
  motorcycle: { name: 'motorcycle', prop: 'motorbike', top: 24.6, pull: 7.4, fade: 1.5, gears: [6, 11.5, 17.5], shift: 0.13, half: 0.618, rf: 0.3, rr: 0.3, turn: 1.8, quick: 10.5, grip: 9, tank: 300, start: 0.6, stand: 0.15, lock: 0.42, tuck: 0.3, plough: 1, wear: 1, loud: 1 },
  // the quick one: a twin with open pipes; wants room, hates crowds, drinks
  fast: { name: 'Toofan 650', prop: 'racer', top: 36.2, pull: 10, fade: 1.6, gears: [9, 16, 23, 30], shift: 0.09, half: 0.7025, rf: 0.3, rr: 0.312, turn: 1.9, quick: 11, grip: 9.6, tank: 240, start: 0.6, stand: 0.112, lock: 0.42, tuck: 0.48, plough: 1.1, wear: 1.2, loud: 1.25 },
  // the heavy one: goes through a crowd like a cow through a hedge, turns when it feels like it, everybody hears it
  classic: { name: 'Sarathi 350', prop: 'classic', top: 27.5, pull: 7.8, fade: 1.35, gears: [7, 13, 19.5], shift: 0.16, half: 0.68, rf: 0.322, rr: 0.316, turn: 2.05, quick: 9.4, grip: 8.9, tank: 420, start: 0.55, stand: 0.112, lock: 0.42, tuck: 0.12, plough: 0.55, wear: 0.6, loud: 1.35 },
  // the friendly one: slips through everything, quiet, always starts
  retro: { name: 'Chameli scooter', prop: 'retro', top: 20.8, pull: 6.3, fade: 1.5, gears: [5.5, 10.5, 15.5], shift: 0.11, half: 0.595, rf: 0.226, rr: 0.226, turn: 1.4, quick: 12.5, grip: 8.7, tank: 300, start: 0.8, stand: 0.113, lock: 0.5, tuck: 0.08, plough: 1, wear: 0.9, loud: 0.75 },
};
/** In the campaign nothing is faster than this (65 km/h): its distances and its crowds are made for people on foot. */
export const CAMPAIGN_TOP = 18;

export const RIDE = {
  // ---- hands and feet
  /** how fast the keys become throttle, brake and lean (share per second): slow enough to have weight, quick enough to save you */
  throttleIn: 4.5, throttleOut: 8, brakeIn: 11, steerIn: 6.2, steerOut: 8.5,
  /** at top speed the steering comes in this much slower */
  steerCalm: 0.72,
  /** both brakes; the rear one alone (Space), which locks the wheel and lets the tail step out */
  brake: 14, rear: 6.2, slideGrip: 0.42, slideTurn: 1.15,
  /** rolling and engine braking when coasting: a + b × v; on soft ground on top of it */
  coast: 0.45, coastV: 0.085, soft: 1.5, softTop: 0.72,
  /** walking it backwards, and how long the brake has to be held at a standstill before it rolls back */
  back: 1.15, backPull: 1.6, backAfter: 0.28,
  /** pull with a passenger; with an engine that has had enough */
  two: 0.86, worn: 0.75, wornAt: 35,
  /** of the pull of the earth that a slope gives back or takes */
  slope: 0.75,

  // ---- leaning
  leanMax: 0.78, leanDamp: 0.86,
  /** faster than `holdFrom` the tyres hold better than real ones, up to 1 + `hold` times at `holdFull`: bends here are short, and a
   * machine that needs eighty metres to turn round is no fun */
  hold: 1.05, holdFrom: 5, holdFull: 21,
  /** below this speed it is steered by the handlebar, above by leaning */
  leanFrom: 2.2, leanFull: 4.2,
  /** sideways angle (rad) at which a slide is caught, and at which it throws you when faster than `slipV` for `slipT` */
  slipCatch: 0.62, slipFall: 1.05, slipV: 6.5, slipT: 0.3,

  // ---- ground
  grips: { asphalt: 1, concrete: 0.97, paver: 0.94, smooth: 0.84, grass: 0.6, soil: 0.56 } as Record<Ground, number>,
  /** wet ground takes this much of the grip */
  wet: 0.3,
  /** kerbs it climbs; what the front wheel leaves the edge with (share of the speed, at most); how hard a fall it takes (10.5: four metres down) */
  kerb: 0.3, popV: 0.11, pop: 2.2, gravity: 13, land: 10.5,
  /** faster than this it takes off at the top of a slope: with how much at most (m/s upwards), and over how many metres the slope has to go on */
  flyFrom: 7, fly: 5, flyOver: 1.1,
  /** what a kerb costs: share of the speed per metre of height at 5 m/s */
  kerbCost: 0.5,
  /** the steepest way up it takes; stairs only down */
  steep: 0.42,
  /** springs: stroke, pulse per second, damping */
  stroke: 0.055, spring: 2.5, springDamp: 0.34, dive: 0.045,

  // ---- falls: speed into the obstacle (not along it) that throws the rider, how quickly it turns to run along a wall (1/s), damage per m/s above `hurtFrom`, seconds on the ground
  crash: 6, crashV: 0.14, scrape: 15, hurtFrom: 4.6, hurt: 5, hurtMost: 68, tumble: 1.5,
  /** damage to the machine per m/s of a knock, per infected run over */
  knock: 2.2, runWear: 1.4,

  // ---- light things in the way (world/topple.ts): from this speed on they fly, and cost kg / (kg + `mass`) of it; damage to the machine per kg
  sweep: 4.2, mass: 230, sweepWear: 0.12,

  // ---- people in the way
  /** slowest speed at which an infected is run over, damage there and per m/s more */
  runFrom: 3.6, runHit: 35, runMore: 17,
  /** share of the speed each one costs; the big ones: at least this much, and above `bigFall` they throw you */
  runCost: 0.13, runCostV: 0.0036, bigCost: 0.75, bigFall: 6.8,
  /** they pull you off: below this speed, this many seconds × infected in reach; damage */
  grabV: 3.1, grabT: 1.5, grabReach: 1.65, grabHurt: 9,

  // ---- fighting from the seat
  /** how far to the side a rider can point a gun, how much worse, and worse again at top speed */
  sideArm: 2.05, wobble: 1.7, wobbleV: 1.1, reload: 1.35,

  // ---- noise: how far the infected hear it idling and at full throttle, how often; the horn
  hearIdle: 14, hearFull: 34, hearEvery: 1.1, hearKick: 20, horn: 46, hornEvery: 2.2,

  // ---- getting one
  /** seconds E is held: to try one, to pick one up that lies, to put a part in, to fill up; longest time a kick takes */
  tryHold: 0.5, liftHold: 0.8, fixHold: 1.6, fillHold: 1.8, kick: 0.75,
  reach: 1.35,
  /** petrol: a bottle, in seconds at full throttle; what a marked one starts with (share of the tank) */
  bottle: 110, marked: 0.9,
  low: 0.15,
  /** health of the machine: parked ones that run start with a part of it; scrap and time for a repair, what it gives back */
  repair: { scrap: 2, hold: 2.5, hp: 60 },

  // ---- camera
  /** `full`: the speed at which the view is as wide as it gets; `tilt`: share of the machine's lean; `rough`: jitter (rad) at full speed by
   * ground; `upV`: lower the faster it goes; `rush`: blur towards the edges at full speed (share of the way from the middle) */
  cam: { full: 27, back: 1.35, backV: 0.5, up: 0.3, upV: -0.42, fov: 15, follow: 2.6, after: 1.1, into: 0.42, pitch: -0.13, tilt: 0.06, rush: 0.042,
    rough: { asphalt: 0.0011, concrete: 0.0012, paver: 0.0021, smooth: 0.0004, grass: 0.0042, soil: 0.0046 } as Record<Ground, number> },
};
export type Ground = 'asphalt' | 'concrete' | 'paver' | 'smooth' | 'grass' | 'soil';
