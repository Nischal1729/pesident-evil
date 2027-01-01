/**
 * Every number that decides how the vehicles feel and what they are good for, in one place. Lengths in metres, speeds in m/s
 * (× 3.6 = km/h), times in seconds, angles in radians. tools/test/ride.mjs measures what comes of them.
 */
export type RideKind = 'scooter' | 'motorcycle' | 'fast' | 'classic' | 'retro' | 'auto' | 'car';
/** the models in Props.ts: the two ordinary ones that stand in every row, the ones of their own (tools/props/heroes.py), the city's autos and cars */
export type RideProp = 'bike' | 'motorbike' | 'racer' | 'classic' | 'retro' | 'auto' | 'car';

/** What makes one with three or four wheels: it steers with the front wheels and rolls outwards, has a body people sit in, and never throws anybody off. */
export interface Body {
  /** half the distance of the wheels on one axle; half width and half length of the body */
  track: number; wide: number; long: number;
  /** circles that are kept out of everything solid: [to the right, ahead, radius] */
  hull: [number, number, number][];
  /** how far it rolls in a hard bend (rad); how fast it goes backwards */
  roll: number; back: number;
  /** seats: the driver's first. [to the right, ahead], in metres of the machine */
  seats: [number, number][];
  /** share of a blow that reaches whoever sits inside; how much longer it takes to drag the driver out */
  cover: number; hold: number;
  /** camera: that much further back, higher */
  camBack: number; camUp: number;
  /** tyre marks: how wide */
  tyre: number;
}
/** One type of vehicle. Two wheels lean (no `body`); everything else is shared. */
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
  body?: Body;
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
  // the auto: 58 km/h and no more, turns on the spot, leans out of every bend, room for three in the back; open at the sides
  auto: { name: 'auto', prop: 'auto', top: 16.1, pull: 6.6, fade: 1.8, gears: [4, 8, 12], shift: 0.14, half: 1, rf: 0.203, rr: 0.203, turn: 2.3, quick: 12, grip: 7.6, tank: 420, start: 0.7, stand: 0, lock: 0, tuck: 0, plough: 0.5, wear: 0.7, loud: 1.1,
    body: { track: 0.575, wide: 0.64, long: 1.33, hull: [[0, 1.0, 0.33], [0.3, 0.52, 0.34], [-0.3, 0.52, 0.34], [0.22, -0.15, 0.42], [-0.22, -0.15, 0.42], [0.24, -0.9, 0.4], [-0.24, -0.9, 0.4]], roll: 0.1, back: 3.2, seats: [[0, 0.22], [-0.36, -0.74], [0.36, -0.74], [0, -0.74]], cover: 0.6, hold: 2.4, camBack: 1.35, camUp: 0.35, tyre: 0.1 } },
  // the car: heavy, goes where it is pointed, and through a crowd; hard to get anybody out of
  car: { name: 'red hatchback', prop: 'car', top: 26.4, pull: 7.2, fade: 1.45, gears: [7, 13, 20], shift: 0.16, half: 1.225, rf: 0.305, rr: 0.305, turn: 3.6, quick: 10, grip: 8.4, tank: 420, start: 0.9, stand: 0, lock: 0, tuck: 0, plough: 0.28, wear: 0.45, loud: 0.9,
    body: { track: 0.755, wide: 0.86, long: 1.95, hull: [[0.42, 1.5, 0.43], [-0.42, 1.5, 0.43], [0, 0.95, 0.84], [0, 0.3, 0.86], [0, -0.35, 0.86], [0, -0.98, 0.85], [0.42, -1.5, 0.43], [-0.42, -1.5, 0.43]], roll: 0.045, back: 5.5, seats: [[0.36, 0.0], [-0.36, 0.0], [-0.38, -0.84], [0.38, -0.84]], cover: 0.4, hold: 4, camBack: 2.5, camUp: 0.55, tyre: 0.17 } },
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

  // ---- three and four wheels: a knock harder than `hard` hurts whoever sits inside (per m/s above it, at most) and wears the machine;
  // how long it has to be pushed against something before it is set back to where it last stood free; what a push on foot gives it
  car: { hard: 7.5, hurt: 3.2, most: 34, wear: 1.5, every: 0.4, stuck: 2.2, pen: 6, push: 1.9, roll: 1.5, crowd: 0.22, big: 0.38, runFrom: 2.6 },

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

  // ---- companions: from how near the nearest one comes to sit behind, how fast the others run after you, when somebody is left behind for good and turns
  // up again (path in metres, seconds since the ride), what a fall does to them (share)
  backFrom: 8, chase: 5.9, leave: 34, recent: 60, hurtMate: 0.4,

  // ---- noise: how far the infected hear it idling and at full throttle, how often; the horn
  hearIdle: 14, hearFull: 34, hearEvery: 1.1, hearKick: 20, horn: 46, hornEvery: 2.2,

  // ---- getting one
  /** seconds E is held: to try one, to pick one up that lies, to put a part in, to fill up; longest time a kick takes */
  tryHold: 0.5, liftHold: 0.8, fixHold: 1.6, fillHold: 1.8, kick: 0.75, /** until one sits (s) */ mount: 0.45,
  reach: 1.35,
  /** petrol: a bottle, in seconds at full throttle; what a marked one starts with (share of the tank) */
  bottle: 110, marked: 0.9,
  low: 0.15,
  /** health of the machine: parked ones that run start with a part of it; scrap and time for a repair, what it gives back */
  repair: { scrap: 2, hold: 2.5, hp: 60 },

  // ---- camera
  /** `full`: the speed at which the view is as wide as it gets; `tilt`: share of the machine's lean; `rough`: jitter (rad) at full speed by
   * ground; `upV`: lower the faster it goes; `rush`: blur towards the edges at full speed (share of the way from the middle) */
  cam: { full: 27, back: 1.35, backV: 0.5, up: 0.3, upV: -0.42, fov: 15, follow: 2.6, after: 1.1, into: 0.42, pitch: -0.13, tilt: 0.06, rush: 0.042, /** three and four wheels: how far the view turns into the bend */ bend: 0.3,
    rough: { asphalt: 0.0011, concrete: 0.0012, paver: 0.0021, smooth: 0.0004, grass: 0.0042, soil: 0.0046 } as Record<Ground, number> },
};
export type Ground = 'asphalt' | 'concrete' | 'paver' | 'smooth' | 'grass' | 'soil';

// ------------------------------------------------------------------------------------------------ who stands where, and what it lacks
/** What can be missing. 'cable' is mended with scrap, the others have to be found. */
export type Need = 'plug' | 'key' | 'cable' | 'petrol';
/** One of the special ones. `y`: floor to look for (left out: the ground outside). */
export interface Post { id: string; kind: RideKind; x: number; z: number; y?: number; yaw: number; color: [number, number, number]; need: Need[]; hp: number; /** ready at once when several play */ easy?: boolean }
/** Petrol, parts: where they lie, and how the list says it. */
export interface Source { id: string; gives: 'petrol' | 'plug' | 'key'; prop: string; x: number; z: number; y?: number; yaw: number; where: string; /** bottles in it (left out: never empty) */ stock?: number; /** seconds until it is there again */ again?: number }

const MAROON: [number, number, number] = [0.2, 0.012, 0.016], MINT: [number, number, number] = [0.2, 0.42, 0.36], ORANGE: [number, number, number] = [0.52, 0.1, 0.018], GREEN: [number, number, number] = [0.018, 0.075, 0.04], CREAM: [number, number, number] = [0.6, 0.49, 0.3], RED: [number, number, number] = [0.27, 0.008, 0.006], CLEAN: [number, number, number] = [1, 1, 1];
const DRUM: Source = { id: 'ride_drum', gives: 'petrol', prop: 'petrol_drum', x: 131.2, z: -84, y: 3.2, yaw: -1.57, where: 'drum in the two-wheeler parking' };
export const GARAGE: { bag: number; seen: number; beside: number; waves: { posts: Post[]; sources: Source[] }; campaign: Record<number, { posts: Post[]; sources: Source[] }>; lesson: number; why: [string, number, number][] } = {
  /** bottles the team can carry; from how near one is put on the map; how near a machine has to stand to a drum to be filled from it */
  bag: 3, seen: 18, beside: 4.5,
  /** two start at once by the gate. The fast one stands where everybody sees it and wants two things; the other two want one each */
  waves: {
    posts: [
      { id: 'w1', kind: 'classic', x: 123.2, z: -122.6, yaw: 1.45, color: MAROON, need: [], hp: 100 },
      { id: 'w2', kind: 'retro', x: 120.2, z: -122.3, yaw: 1.5, color: MINT, need: [], hp: 100 },
      { id: 'w3', kind: 'fast', x: 99, z: -60, yaw: 2.5, color: ORANGE, need: ['plug', 'petrol'], hp: 90 },
      { id: 'w4', kind: 'classic', x: -28, z: 59.5, yaw: -0.9, color: GREEN, need: ['petrol'], hp: 90, easy: true },
      { id: 'w5', kind: 'retro', x: 134, z: -60, y: 0, yaw: 0.6, color: CREAM, need: ['cable'], hp: 70, easy: true },
      // four or three wheels, for everybody at once: the auto by the gate has its key in it, the car in the bus bay wants petrol and a cable
      { id: 'w6', kind: 'auto', x: 128, z: -123.5, yaw: 1.5, color: CLEAN, need: [], hp: 100 },
      { id: 'w7', kind: 'car', x: 94.2, z: -103.4, yaw: 0, color: RED, need: ['petrol', 'cable'], hp: 90 },
    ],
    sources: [
      DRUM,
      { id: 'ride_can0', gives: 'petrol', prop: 'fuel_can', x: 93.2, z: -108.6, yaw: 1.57, where: 'bus bay, by the kerb', again: 120 },
      { id: 'ride_can1', gives: 'petrol', prop: 'fuel_can', x: 127.9, z: 17.6, yaw: -1.57, where: 'behind F-Block, last shed', again: 120 },
      { id: 'ride_can2', gives: 'petrol', prop: 'fuel_can', x: -9.6, z: 110.5, yaw: 3.14, where: 'hostel yard, end of the alley', again: 120 },
      { id: 'ride_plug', gives: 'plug', prop: 'plug_box', x: 132.6, z: 8.6, y: 3.2, yaw: 3.14, where: 'by the workbench in the PIL, the lab at the end of the two-wheeler parking' },
    ],
  },
  /** chapters 2 and 3 only: the first is the gate on foot, the fourth the Quad, the fifth a walk beside the bus. What was got going stays so */
  campaign: {
    2: {
      posts: [{ id: 'c1', kind: 'retro', x: 134, z: -60, y: 0, yaw: 0.6, color: CREAM, need: ['key', 'petrol'], hp: 70 }],
      sources: [{ ...DRUM, stock: 2 }, { id: 'ride_key', gives: 'key', prop: 'helmet_key', x: 101.2, z: -96, yaw: -1.57, where: 'in a helmet at the bus bay' }],
    },
    3: {
      posts: [
        { id: 'c1', kind: 'retro', x: 134, z: -60, y: 0, yaw: 0.6, color: CREAM, need: ['key', 'petrol'], hp: 70 },
        { id: 'c2', kind: 'classic', x: -28, z: 59.5, yaw: -0.9, color: GREEN, need: ['plug', 'petrol'], hp: 80 },
        { id: 'c3', kind: 'auto', x: 128, z: -123.5, yaw: 1.5, color: CLEAN, need: ['cable', 'petrol'], hp: 80 },
      ],
      sources: [
        { ...DRUM, stock: 4 }, { id: 'ride_can2', gives: 'petrol', prop: 'fuel_can', x: -9.6, z: 110.5, yaw: 3.14, where: 'hostel yard, end of the alley', stock: 1 },
        { id: 'ride_key', gives: 'key', prop: 'helmet_key', x: 101.2, z: -96, yaw: -1.57, where: 'in a helmet at the bus bay' },
        { id: 'ride_plug', gives: 'plug', prop: 'plug_box', x: 132.6, z: 8.6, y: 3.2, yaw: 3.14, where: 'by the workbench in the PIL, the lab at the end of the two-wheeler parking' },
      ],
    },
  },
  /** the ordinary ones in the rows are scenery for good. After `lesson` tries nothing is offered at them any more (E still gives the reason).
   * What is wrong: text, weight, what one hears (0 a locked handlebar, 1 a dead click, 2 it turns and does not fire) */
  lesson: 3,
  why: [['No key, and the steering is locked', 30, 0], ['No key', 24, 0], ['The battery is dead', 14, 1], ['The engine has seized', 12, 1], ['The fuel line is cut, the tank is dry', 9, 2], ['The carburettor is gone', 6, 2], ['The rear wheel is jammed', 5, 0]],
};
/** As it stands in the list, as it is got, as it is put in. */
export const NEED_TEXT: Record<Need, { lacks: string; step: string; fit: string; did: string }> = {
  plug: { lacks: 'no spark plug', step: 'Spark plug', fit: 'fit the spark plug', did: 'The plug is in' },
  key: { lacks: 'no key', step: 'The key', fit: 'try the key', did: 'The key fits' },
  cable: { lacks: 'the clutch cable has snapped', step: 'Clutch cable', fit: 'mend the clutch cable', did: 'The cable holds' },
  petrol: { lacks: 'no petrol', step: 'Petrol', fit: 'fill the tank', did: 'Petrol is in' },
};
