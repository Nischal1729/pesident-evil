import * as THREE from 'three';
import { GATES, orrPoint, SPAWN_ZONES } from '../../world/layout';
import { terrainY } from '../../world/terrain';
import type { Survivor, Zombie, ZombieType } from '../actors';
import type { Area } from '../director';
import { PERK_IDS, slotDef } from '../progress';
import type { Objective, V3 } from '../shared';
import type { World } from '../World';
import { CAMPAIGN_SPOTS as S } from './spots';
import { P } from './places';
import type { Chapter, Ctx, Gen } from './run';
import { NOTES, SCRIPT, SPEAKERS } from './script';
import { ammoBox, armoury, lostFound, medPoint, perkCounter, RESCUES, rescue, searchSpot, siren, workbench } from './services';

/** Residents per part of the campus (director.ts fills them when someone comes near). */
export const AREAS: Area[] = [
  { id: 'plaza', x0: 84, z0: -152, x1: 118, z1: -128, y0: -0.5, y1: 4, n: 7 },
  { id: 'forecourt', x0: 86, z0: -118, x1: 118, z1: -76, y0: -0.5, y1: 4, n: 8 },
  { id: 'lawn', x0: 92, z0: -76, x1: 119, z1: -8, y0: -0.5, y1: 1, n: 9 },
  { id: 'park_low', x0: 121, z0: -108, x1: 134, z1: -34, y0: -0.5, y1: 0.8, n: 8 },
  { id: 'park_up', x0: 121, z0: -108, x1: 134, z1: -34, y0: 2.8, y1: 3.8, n: 6 },
  { id: 'gjb_g', x0: 29, z0: -112, x1: 58, z1: -71, y0: -0.3, y1: 0.6, n: 10 },
  { id: 'quad_n', x0: 18, z0: -110, x1: 58, z1: -62, y0: 5.6, y1: 6.6, n: 9 },
  { id: 'quad_s', x0: 18, z0: -62, x1: 58, z1: -17, y0: 5.6, y1: 6.6, n: 8 },
  { id: 'cafe', x0: 73, z0: -9, x1: 97, z1: 21, y0: -0.3, y1: 0.8, n: 6 },
  { id: 'mrd_l', x0: 48, z0: -166, x1: 74, z1: -140, y0: 1.4, y1: 2.4, n: 7 },
  { id: 'mrd_a', x0: 28, z0: -178, x1: 56, z1: -148, y0: 1.4, y1: 6.8, n: 8 },
  { id: 'aud', x0: 8, z0: -184, x1: 32, z1: -156, y0: 0, y1: 6, n: 9, types: { walker: 8, runner: 1, screamer: 0.8 } },
  { id: 'oat', x0: 4, z0: -150, x1: 36, z1: -120, y0: -0.5, y1: 4, n: 5 },
  { id: 'be_g', x0: -44, z0: -180, x1: -11, z1: -139, y0: 0, y1: 1, n: 8 },
  { id: 'be_1', x0: -44, z0: -180, x1: -11, z1: -139, y0: 3.6, y1: 4.4, n: 7 },
  { id: 'be_2', x0: -44, z0: -180, x1: -11, z1: -139, y0: 7.1, y1: 7.9, n: 7 },
  { id: 'west_rd', x0: -62, z0: -118, x1: 18, z1: -100, y0: -0.5, y1: 1, n: 9 },
  { id: 'south_e', x0: 98, z0: -4, x1: 140, z1: 30, y0: -0.5, y1: 1, n: 7 },
  { id: 'south_m', x0: 20, z0: 40, x1: 100, z1: 62, y0: -0.5, y1: 1, n: 8 },
  { id: 'south_w', x0: -40, z0: 20, x1: 20, z1: 70, y0: -0.5, y1: 1, n: 10 },
  { id: 'hostel', x0: -30, z0: 72, x1: 78, z1: 138, y0: -0.5, y1: 1, n: 8 },
];

const OPENING: Partial<Record<ZombieType, number>> = { walker: 10, runner: 0.6, crawler: 0.5 };

/** One infected coming down the Ring Road towards the main gate. */
function fromRoad(w: World, type: ZombieType): Zombie | null {
  const pts = SPAWN_ZONES[0].pts;
  for (let k = 0; k < 10; k++) {
    const b = pts[Math.floor(w.rand() * pts.length)];
    const x = b[0] + (w.rand() - 0.5) * 8, z = b[1] + (w.rand() - 0.5) * 8, y = terrainY(x, z);
    if (!w.nav.isBlocked(x, z, y)) return w.spawnAt(type, x, y, z);
  }
  return null;
}

/** A counted attack on the gate: the objective shows how many are left; it moves on with `leave` stragglers alive. */
function* gateWave(c: Ctx, o: Objective, total: number, every: number, types: Partial<Record<ZombieType, number>>, leave = 0): Gen {
  const w = c.w, mine = new Set<Zombie>();
  let sent = 0, killed = 0;
  while (sent < total || mine.size > leave) {
    if (sent < total && mine.size < 26) { const z = fromRoad(w, w.director.pick(types)); if (z) { mine.add(z); sent++; } }
    for (const z of mine) if (!z.alive || !w.zombies.includes(z)) { mine.delete(z); killed++; }
    c.update(o, { count: [killed, total] });
    yield every * (0.6 + w.rand() * 0.8);
    if (sent >= total) yield 0.4;
  }
}

const n = (c: Ctx) => 0.55 + 0.45 * c.w.players.length;
const mainGate = GATES.findIndex((g) => g.id === 'main');
export function breakGate(w: World): void {
  const g = w.gates[mainGate];
  if (g && !g.broken) w.damageGate(g, g.hp + 1, new THREE.Vector3((g.a[0] + g.b[0]) / 2, terrainY(g.a[0], g.a[1]), (g.a[1] + g.b[1]) / 2));
}

/** Everything that exists whatever chapter a run starts at. */
export function setupWorld(c: Ctx): void {
  const w = c.w;
  w.director.setAreas(AREAS);
  w.safeZones = [S.lounge];
  for (const id of Object.keys(NOTES)) {
    const at = S.notes[id];
    if (!at || w.shared.notes.includes(id)) continue;
    w.addThing({ id: `note_${id}`, prop: 'note', pos: at.pos, yaw: at.yaw, label: `Read: ${NOTES[id].title}`, r: 1.7, glow: true }, (p) => {
      if (!w.shared.notes.includes(id)) { w.shared.notes.push(id); for (const q of w.players) w.addPoints(q, 100, 'File found'); }
      w.events.emit('note', { id, playerId: p.id });
      w.removeThing(`note_${id}`);
      return true;
    });
  }
  // a different two thirds of the search spots every run
  c.shuffle(S.search).slice(0, Math.ceil(S.search.length * 0.66)).forEach((s, i) => searchSpot(c, `search${i}`, s, s.what));
  lostFound(c, 'lf_out', c.pickOne(S.lostFound));
  const spots = c.shuffle(S.rescues);
  RESCUES.forEach((r, i) => { if (!w.shared.rescued.includes(r.id) && spots[i]) c.spawn(rescue(c, r, spots[i], () => openServices(c)) as Gen); });
  if (c.flags.power) openServices(c);
  c.spawn(banter(c));
}

/** The squad talks: warnings when something special turns up, and small talk when it is quiet. Solo only (they stay home in co-op). */
function* banter(c: Ctx): Gen {
  const w = c.w, seen = new Set<string>();
  const small = c.shuffle(['sq_quiet', 'sq_lift', 'sq_blue', 'sq_gully']);
  const horde = c.shuffle(['sq_horde1', 'sq_horde2', 'sq_horde3']);
  const calls: Partial<Record<ZombieType, string>> = { screamer: 'sq_scream', bloater: 'sq_bloat', spitter: 'sq_spit', riot: 'sq_riot' };
  let next = 0, quiet = 0, hordes = 0;
  /** the speaker must be standing near somebody who can hear it */
  const say = (id: string, gap: number): boolean => {
    const who = SPEAKERS[SCRIPT[id].who].name;
    const s = w.survivors.find((q) => q.kind === 'npc' && q.name === who);
    if (!s?.active || !c.silent || !c.near([s.pos.x, s.pos.y, s.pos.z], 30, 8)) return false;
    c.say(id);
    next = w.time + gap;
    return true;
  };
  w.events.on('special', (e) => {
    if (w.time < next) return;
    if (e.act === 'horde' && hordes < horde.length && say(horde[hordes], 25)) hordes++;
    if (e.type === 'proctor' && e.act === 'appear' && !seen.has('proctor') && say('sq_proctor', 30)) seen.add('proctor');
  });
  for (;;) {
    yield 1;
    if (w.time < next) continue;
    for (const z of w.zombies) {
      const id = calls[z.type];
      if (id && !seen.has(z.type) && z.alive && !z.dormant && z.farLos && c.near([z.pos.x, z.pos.y, z.pos.z], 20, 3) && say(id, 20)) seen.add(z.type);
    }
    const p = w.player;
    quiet = c.hunters() === 0 && w.director.phase === 'relax' && p && !w.inSafeZone(p.pos.x, p.pos.y, p.pos.z) ? quiet + 1 : 0;
    if (quiet > 9 && small.length && say(small[0], 100)) { small.shift(); quiet = 0; }
  }
}

/** What works in the lounge, given power and who has been rescued. */
function openServices(c: Ctx): void {
  const w = c.w, L = S.loungeSpots;
  if (!c.flags.power) return;
  const have = (id: string) => !!w.shared.things[id];
  if (!have('bench')) workbench(c, 'bench', L.workbench);
  if (!have('ammo_l')) ammoBox(c, 'ammo_l', L.ammo);
  if (!have('lf_in')) lostFound(c, 'lf_in', L.lostFound);
  PERK_IDS.forEach((k, i) => perkCounter(c, k, L.perks[i])); // re-made so a rescued cook changes the price
  if (w.shared.rescued.includes('leela') && !have('med_l')) medPoint(c, 'med_l', L.med);
  if (w.shared.rescued.includes('zoya') && !have('arm_l')) armoury(c, 'arm_l', L.armoury);
}

// ------------------------------------------------------------------------------------------------ 1
function* lastBell(c: Ctx): Gen {
  const w = c.w;
  c.mood('tension');
  w.timeOfDay = 0.04;
  w.env.power = 1; w.env.fog = 0.05; w.env.rain = 0;
  c.spawn(c.dayTo(0.3, 260));
  yield 2;
  c.say('pa_jingle', 'c1_hello', 'c1_brief', 'c1_rahul', 'c1_gate', 'c1_id');
  const o1 = c.objective({ id: 'gate1', title: 'Hold the main gate', markers: [P.gate] });
  c.tip('Right mouse aims, left fires. Headshots pay more. Bullets pass through the gate bars.');
  yield 9;
  c.mood('horde');
  yield* gateWave(c, o1, Math.round(14 * n(c)), 0.6, OPENING, 1);
  c.finish(o1, 200);
  c.mood('tension');
  c.say('c1_more', 'c1_repair');
  c.tip('Hold E at the gate to repair it. Press E at a green ring to buy a weapon.');
  const o2 = c.objective({ id: 'gate2', title: 'Get ready: a bigger group is coming', until: w.time + 18, markers: [P.gate] });
  yield 18;
  c.update(o2, { title: 'Hold the main gate', until: undefined });
  c.mood('horde');
  yield* gateWave(c, o2, Math.round(26 * n(c)), 0.4, { walker: 9, runner: 3.4, crawler: 0.8 }, 2);
  c.finish(o2, 300);
  // nothing holds what comes next
  yield 2.5;
  c.say('c1_brute');
  yield 5;
  const b = fromRoad(w, 'brute');
  for (let i = 0; i < 9; i++) fromRoad(w, i % 3 ? 'walker' : 'runner');
  const g = w.gates[mainGate];
  if (b) { b.pos.set(172, terrainY(172, -131), -131); b.snapshotPrev(); b.speed = 3.2; }
  const t0 = w.time;
  yield () => g.broken || !b || !b.alive || Math.hypot(b.pos.x - 164, b.pos.z + 131) < 5 || w.time - t0 > 14;
  breakGate(w);
  if (b?.alive) b.speed = 1.7;
  c.shout('c1_fall');
  c.say('c1_run');
  const o3 = c.objective({ id: 'fallback', title: 'Fall back to the GJB lobby', markers: [P.lobby] });
  c.warn('Sprint with Shift. Space while stepping sideways or back dodges.');
  const chase = c.spawn((function* (): Gen { for (let i = 0; i < 26 * n(c); i++) { if (c.hunters() < 24) fromRoad(w, w.director.pick({ walker: 6, runner: 3 })); yield 1.3; } })());
  void chase;
  yield () => !!c.near(P.lobby, 9);
  c.finish(o3, 200);
  c.say('c1_lobby');
  const o4 = c.objective({ id: 'lounge', title: 'Climb to the student lounge', detail: 'Up the grand stair, then one more flight', markers: [P.lounge] });
  yield () => c.together(P.lounge, 12, 2);
  c.finish(o4, 200);
  c.mood('safe');
  yield* c.speak('c1_lounge');
  yield 3;
}

// ------------------------------------------------------------------------------------------------ 2
function* loadShedding(c: Ctx): Gen {
  const w = c.w;
  c.mood('safe');
  w.heat = Math.max(w.heat, 0.8);
  w.timeOfDay = 0.5;
  breakGate(w);
  c.spawn(c.dayTo(0.95, 330));
  c.spawn(c.weatherTo(0.35, 0, 60));
  yield 2;
  w.env.power = 0;
  w.touch();
  yield 1.2;
  yield* c.speak('c2_dark', 'c2_plan');
  c.say('c2_rahul', 'c2_torch');
  for (const s of w.survivors) if (s.kind === 'npc' && !s.civil) s.flashlight = true;
  c.tip('F: torch. Infected standing about in the dark have not noticed you: walk, or put one down with a clean headshot.');
  const o = c.objective({ id: 'fuel', title: 'Find two cans of diesel', detail: 'The drivers hide them near the buses, the lawn wall, the parking and the food point', count: [0, 2] });
  w.director.running = true;
  w.director.relax(25);
  c.mood('explore');
  let cans = 0;
  const spots = c.shuffle(S.fuel).slice(0, 4);
  spots.forEach((s, i) => w.addThing({ id: `fuel${i}`, prop: 'fuel_can', ...s, label: 'Take the diesel', hold: 0.5, glow: true }, () => {
    if (cans >= 2) return false;
    cans++;
    c.update(o, { count: [cans, 2] });
    c.say(cans === 1 ? 'c2_can1' : 'c2_can2');
    for (const p of w.players) w.addPoints(p, 150, 'Diesel');
    w.removeThing(`fuel${i}`); if (cans >= 2) for (let k = 0; k < 4; k++) w.removeThing(`fuel${k}`);
    return true;
  }));
  // no luck for a while: show where one is
  c.spawn((function* (): Gen { yield 150; while (cans < 2) { const left = spots.map((_, i) => w.shared.things[`fuel${i}`]).filter(Boolean); if (left.length) c.update(o, { markers: [left[0].pos] }); yield 5; } })());
  yield () => cans >= 2;
  c.finish(o, 300);
  const o2 = c.objective({ id: 'gen', title: 'Start the generator', detail: 'Two-wheeler parking, lower level, far end', markers: [S.generator.pos] });
  yield* c.use({ id: 'generator', prop: 'generator', ...S.generator, label: 'Fill it and start it', hold: 4, r: 2.4 });
  c.setState('generator', 'busy');
  c.say('c2_start', 'c2_loud');
  c.update(o2, { title: 'Keep the generator running up', detail: undefined, markers: [S.generator.pos] });
  w.director.running = false;
  yield 3;
  yield* c.hold(o2, S.generator.pos, 70, { r: 17, perWave: 11, gap: 11, types: { walker: 8, runner: 4, bloater: 0.8, crawler: 0.6 }, beat: (f) => c.setState('generator', 'busy', f) });
  c.setState('generator', 'done');
  c.finish(o2, 600);
  w.env.power = 1;
  c.flags.power = 1;
  w.touch();
  c.mood('explore');
  c.regroup();
  c.say('c2_on', 'c2_back');
  openServices(c);
  w.director.running = true;
  w.director.relax(50);
  const o3 = c.objective({ id: 'back', title: 'Back to the lounge', detail: 'The workbench, the food counters and the Lost & Found have power now', markers: [P.lounge] });
  yield () => c.together(P.lounge, 12, 2);
  c.finish(o3, 100);
  c.mood('safe');
}

// ------------------------------------------------------------------------------------------------ 3
function* bioLab(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'lab', title: 'Bio Lab: reach the BE block', markers: [S.beDoor.pos] });
  yield () => !!c.near(S.beDoor.pos, 14);
  c.say('lab_hello', 'lab_card');
  c.update(o, { title: "Bio Lab: find the assistant's ID card", detail: 'White coat, ground floor', markers: [] });
  let card = false;
  const a = S.beCard.pos;
  const z = w.spawnAt('spitter', a[0], a[1], a[2], { dormant: true, act: 'eat', area: 'be_assistant' });
  z.maxHealth *= 2; z.health = z.maxHealth;
  const drop = (at: V3) => w.addThing({ id: 'id_card', prop: 'id_card', pos: at, label: 'Take the ID card', glow: true, marker: true }, () => { card = true; w.removeThing('id_card'); return true; });
  yield () => !z.alive || !w.zombies.includes(z);
  drop(z.pos.y > -1 && w.zombies.includes(z) ? [z.pos.x, z.pos.y, z.pos.z] : a);
  yield () => card;
  c.say('lab_got');
  c.update(o, { title: 'Bio Lab: collect the culture samples', detail: 'One cold box on each floor', count: [0, 3] });
  let got = 0;
  S.samples.forEach((floor, i) => {
    const s = c.pickOne(floor);
    w.addThing({ id: `sample${i}`, prop: 'sample_case', ...s, label: 'Take the culture sample', hold: 1.2, glow: true }, (p) => {
      got++;
      c.say(`lab_s${got}`);
      c.update(o, { count: [got, 3] });
      w.noise(p.pos, 20);
      w.director.horde(Math.round((3 + got * 2) * n(c)), p.pos);
      w.removeThing(`sample${i}`);
      return true;
    });
  });
  yield () => got >= 3;
  c.update(o, { title: 'Bio Lab: run the centrifuge', detail: '2nd floor lab', count: undefined, markers: [S.centrifuge.pos] });
  yield* c.use({ id: 'centrifuge', prop: 'centrifuge', ...S.centrifuge, label: 'Load the samples and start it', hold: 2.5 });
  c.setState('centrifuge', 'busy');
  c.say('lab_spin');
  yield* c.hold(o, S.centrifuge.pos, 60, { r: 15, perWave: 8, gap: 12, types: { walker: 6, runner: 4, spitter: 0.6, crawler: 0.8 }, beat: (f) => c.setState('centrifuge', 'busy', f) });
  c.setState('centrifuge', 'done');
  c.say('lab_done');
  w.boss.weakened = true;
  c.flags.serum = 1;
  for (const p of w.players) p.selfRevive = true;
  c.finish(o, 1000);
  c.tip('Antiserum: one free self-revive each, and your bullets hurt the Proctor.');
  c.spawn((function* (): Gen { yield 45; c.say('lab_truth'); })());
}

function* onAir(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'air', title: 'On Air: get into the MRD block', markers: [S.mrdDoor.pos] });
  yield () => !!c.near(S.mrdDoor.pos, 13);
  c.say('air_hello');
  c.update(o, { title: 'On Air: throw the breakers in order', detail: 'Lobby → 1st floor → atrium', count: [0, 3], markers: S.breakers.map((b) => b.pos) });
  let next = 0;
  S.breakers.forEach((s, i) => w.addThing({ id: `breaker${i}`, prop: 'breaker', ...s, label: ['Breaker: LOBBY', 'Breaker: 1ST FLOOR', 'Breaker: ATRIUM'][i], hold: 1 }, (p, t) => {
    if (i !== next) {
      next = 0;
      for (let k = 0; k < 3; k++) { const b = w.shared.things[`breaker${k}`]; b.state = 'ready'; b.label = ['Breaker: LOBBY', 'Breaker: 1ST FLOOR', 'Breaker: ATRIUM'][k]; }
      c.update(o, { count: [0, 3], markers: S.breakers.map((b) => b.pos) });
      c.shout('air_trip');
      w.events.emit('special', { id: 0, type: 'walker', act: 'trip', position: new THREE.Vector3(...t.pos) });
      w.noise(p.pos, 26);
      w.director.horde(Math.round(4 * n(c)), p.pos);
      return true;
    }
    next++;
    t.state = 'done'; t.label = '';
    c.update(o, { count: [next, 3], markers: S.breakers.filter((_, k) => k >= next).map((b) => b.pos) });
    return true;
  }));
  yield () => next >= 3;
  c.say('air_ready');
  c.update(o, { title: 'On Air: start the broadcast', detail: 'The desk on the auditorium stage', count: undefined, markers: [S.avDesk.pos] });
  yield* c.use({ id: 'av_desk', prop: 'av_desk', ...S.avDesk, label: 'Go live', hold: 2.5, r: 2.3 });
  c.setState('av_desk', 'busy');
  c.say('air_live', 'air_hold');
  let came = false;
  yield* c.hold(o, S.avDesk.pos, 65, {
    r: 22, perWave: 10, gap: 12, types: { walker: 7, runner: 4, bloater: 0.8, spitter: 0.6 },
    beat: (f) => {
      c.setState('av_desk', 'busy', f);
      if (!came && f > 0.5) { came = true; c.shout('air_proctor'); c.say('air_who'); w.boss.startHunt(0.2); c.flags.met = 1; }
    },
  });
  c.setState('av_desk', 'done');
  w.boss.driveOff();
  c.say('air_done');
  c.finish(o, 1000);
  c.flags.sirens = 1;
  S.sirens.forEach((s, i) => siren(c, `siren${i}`, s));
}

function* busPass(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'bus', title: 'Bus Pass: find Basavaraj', detail: 'Locked in the food court store', markers: [S.store.pos] });
  yield () => !!c.near(S.store.pos, 13);
  c.say('bus_hello', 'bus_door');
  c.update(o, { title: 'Bus Pass: clear the blocked store door', detail: undefined });
  yield* c.use({ id: 'store', prop: 'door_barricade', ...S.store, label: 'Drag the tables away', hold: 5, r: 2.5, w: 2.2 });
  const at = new THREE.Vector3(...S.store.pos);
  w.noise(at, 45);
  w.director.horde(Math.round(12 * n(c)), at, { types: { walker: 7, runner: 3, spitter: 0.8, bloater: 0.8 } });
  c.mood('horde');
  c.update(o, { title: 'Bus Pass: the noise brought company' });
  yield 4;
  yield () => w.director.hordeLeft === 0 && c.hunters() < 4;
  c.mood('explore');
  const d = w.addCivil('Basavaraj', 'male', { body: 'male', skin: '#6b3f28', hair: '#4a4a4a', shirt: '#c9b48a', pants: '#8a7a52', shoes: '#222222', seed: 61 }, S.store.pos, S.store.yaw);
  c.say('bus_free', 'bus_batt');
  const spots = c.shuffle(S.battery);
  c.update(o, { title: 'Bus Pass: find the bus battery', detail: 'Behind F-Block, or by the computing lab', markers: S.battery.map((b) => b.pos) });
  c.spawn((function* (): Gen { yield () => !c.near(S.store.pos, 26, 30); w.removeSurvivor(d.id); w.events.emit('civil', { id: d.id, gone: true, name: d.name, look: d.look, voice: d.voice }); })());
  let got = false;
  w.addThing({ id: 'battery', prop: 'battery', ...spots[0], label: 'Take the battery', hold: 1, glow: true }, () => { got = true; w.removeThing('battery'); return true; });
  yield () => got;
  c.say('bus_got');
  w.director.horde(Math.round(9 * n(c)), new THREE.Vector3(...spots[0].pos));
  c.update(o, { title: 'Bus Pass: bring the battery to the bay', detail: undefined, markers: [S.busBay.pos] });
  yield () => !!c.near(S.busBay.pos, 7);
  c.finish(o, 1000);
  c.flags.driver = 1;
}

function* electives(c: Ctx): Gen {
  const w = c.w;
  w.heat = Math.max(w.heat, 1.6);
  w.env.power = 1; c.flags.power = 1; openServices(c);
  w.timeOfDay = Math.max(w.timeOfDay, 0.95);
  w.director.refill(0.8);
  w.director.running = true;
  w.director.relax(40);
  c.spawn(c.weatherTo(0.45, 0, 90));
  yield* c.speak('c3_plan', 'c3_bus', 'c3_lab', 'c3_air');
  c.say('c3_any');
  c.mood('explore');
  let done = 0;
  const after = function* (g: Gen): Gen {
    yield g;
    done++;
    c.regroup();
    w.heat += 0.9;
    w.director.refill(0.6);
    w.director.running = true;
    w.director.relax(45);
    c.mood('explore');
    if (done === 1) { c.say('c3_two', 'hunt_first'); w.boss.startHunt(70); }
    if (done === 2) c.say('c3_one');
    supplyDrop(c);
  };
  yield c.all(after(bioLab(c)), after(onAir(c)), after(busPass(c)));
  const o = c.objective({ id: 'regroup', title: 'Regroup in the lounge', detail: 'Stock up. There is no coming back after this.', markers: [P.lounge] });
  yield () => c.together(P.lounge, 12, 2);
  c.finish(o, 200);
}

/** A crate somewhere out there: worth the walk. */
function supplyDrop(c: Ctx): void {
  const w = c.w, s = c.pickOne(S.drops), id = `drop${Math.floor(w.time)}`;
  const o = c.objective({ id, title: 'Supply crate dropped by the relief helicopter', optional: true, markers: [s.pos] });
  w.addThing({ id, prop: 'supply_drop', ...s, label: 'Open the supply crate', hold: 1.5, glow: true }, () => {
    for (const p of w.players) {
      p.grenades = 4; p.heals = 3; p.scrap += 4;
      fillGuns(p);
      w.addPoints(p, 400, 'Supplies');
    }
    c.finish(o);
    c.spawn((function* () { yield 8; w.removeThing(id); })());
    return true;
  });
}
function fillGuns(p: Survivor): void { for (const q of p.weapons) { const d = slotDef(q); if (d.kind === 'gun') { q.reserve = d.reserve; q.mag = d.mag; } } }

// ------------------------------------------------------------------------------------------------ 4
function* reEvaluation(c: Ctx): Gen {
  const w = c.w;
  c.mood('safe');
  w.heat = Math.max(w.heat, 3.6);
  w.boss.reset();
  w.boss.weakened = !!c.flags.serum;
  w.timeOfDay = 1.0;
  c.spawn(c.weatherTo(0.55, 1, 25));
  yield* c.speak('c4_ready', 'c4_quad');
  c.say('c4_kamath');
  const o = c.objective({ id: 'quad', title: 'Face the Proctor in the Quad', markers: [S.quadIn.pos] });
  w.director.running = false;
  yield () => !!c.near(S.quadIn.pos, 16, 2.5);
  c.shout('c4_bags');
  c.mood('boss');
  const b = w.boss.startFight(...S.quadBoss.pos);
  c.update(o, { title: 'Bring down the Proctor', detail: 'His coat stops most of it. Make him charge into a wall, then hit him while he reels', markers: [] });
  S.quadCrates.forEach((s, i) => w.addThing({ id: `quad_crate${i}`, prop: 'supply_drop', ...s, label: 'Open the crate', hold: 1, glow: true }, (p) => {
    p.grenades = Math.max(p.grenades, 3); p.heals = Math.max(p.heals, 2);
    for (const q of w.players) fillGuns(q);
    w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'crate' });
    w.removeThing(`quad_crate${i}`);
    return true;
  }));
  let dead = false, half = false;
  w.boss.onDefeated = () => { dead = true; };
  c.spawn((function* (): Gen {
    const lines = ['pr_talk', 'pr_time', 'pr_card', 'pr_late', 'pr_leave', 'pr_sheet', 'pr_srn'];
    let k = 0;
    const order = c.shuffle(lines);
    while (!dead) { yield 14; if (!dead) c.shout(half && k % 3 === 1 ? 'pr_ten' : order[k % order.length]); k++; }
  })());
  yield () => { if (!half && b.health < b.maxHealth * 0.6) { half = true; c.say('c4_half'); } return dead; };
  c.mood('tension');
  for (const z of w.zombies) if (z.alive && z.type !== 'proctor') z.stunT = 6;
  w.director.clearHordes();
  S.quadCrates.forEach((_, i) => w.removeThing(`quad_crate${i}`));
  c.finish(o, 2500);
  c.regroup();
  yield* c.speak('c4_dead', 'c4_rahul');
}

// ------------------------------------------------------------------------------------------------ 5
function* lastBus(c: Ctx): Gen {
  const w = c.w, bus = w.bus;
  w.heat = Math.max(w.heat, 4.2);
  breakGate(w);
  w.env.power = 1;
  w.timeOfDay = Math.max(1.05, w.timeOfDay);
  c.spawn(c.dayTo(1.5, 400));
  c.spawn(c.weatherTo(0.4, 0, 45));
  c.mood('tension');
  w.director.relax(20);
  bus.active = true;
  bus.running = false;
  bus.place(0);
  c.say('c5_grey');
  const o = c.objective({ id: 'bay', title: 'Get to the bus bay', markers: [S.busBay.pos] });
  yield () => !!c.near(S.busBay.pos, 12);
  c.say('c5_parts');
  c.mood('finale');
  let fitted = 0;
  c.update(o, { title: 'Fit the bus parts', count: [0, 3], markers: S.busFit.map((s) => s.pos) });
  const names = ['Fit the battery', 'Replace the fuse box', 'Reconnect the air line'];
  S.busFit.forEach((s, i) => w.addThing({ id: `fit${i}`, prop: 'bus_toolbox', ...s, label: names[i], hold: 5, r: 2 }, (_p, t) => { fitted++; t.state = 'done'; t.label = ''; c.update(o, { count: [fitted, 3], markers: S.busFit.filter((_, k) => w.shared.things[`fit${k}`]?.state !== 'done').map((q) => q.pos) }); return true; }));
  const siege = { on: true };
  c.spawn((function* (): Gen {
    while (siege.on) {
      if (c.hunters() < w.opts.maxZombies * 0.6) w.director.horde(Math.round(10 * n(c)), new THREE.Vector3(bus.x, bus.y, bus.z), { types: { walker: 7, runner: 4, spitter: 0.7, bloater: 0.9, riot: 0.8, brute: 0.35 }, every: 0.4 });
      yield 10;
    }
  })());
  yield () => fitted >= 3;
  for (let i = 0; i < 3; i++) w.removeThing(`fit${i}`);
  bus.running = true;
  c.finish(o, 800);
  c.say('c5_alive', 'c5_near');
  const o2 = c.objective({ id: 'escort', title: 'Escort the bus out of the main gate', progress: 0 });
  // two barricades on the way
  const stops = [bus.length * 0.3, bus.length * 0.56];
  bus.blocks = [...stops];
  stops.forEach((s, i) => {
    const [x, z] = bus.at(s), [x2, z2] = bus.at(s + 1);
    w.addThing({ id: `block${i}`, prop: 'door_barricade', pos: [x, terrainY(x, z), z], yaw: Math.atan2(x2 - x, z2 - z), label: 'Tear the barricade down', hold: 4.5, r: 3.2, w: 6 }, (_p, t) => { bus.blocks = bus.blocks.filter((q) => q !== s); t.state = 'done'; t.label = ''; return true; });
  });
  let warned = 0;
  yield () => {
    const f = bus.s / bus.length;
    if (!o2.progress || f - o2.progress > 0.01) c.update(o2, { progress: f, markers: [[bus.x, bus.y + 1, bus.z]] });
    const near = bus.blocks.find((q) => q > bus.s && q - bus.s < 8);
    if (near !== undefined && warned < 3 - bus.blocks.length) { warned++; c.shout('c5_block'); }
    return f > 0.72;
  };
  c.say('c5_gate');
  yield () => {
    const f = bus.s / bus.length;
    if (f - (o2.progress ?? 0) > 0.01) c.update(o2, { progress: f, markers: [[bus.x, bus.y + 1, bus.z]] });
    return f >= 0.985;
  };
  siege.on = false;
  w.director.clearHordes();
  w.director.running = false;
  c.finish(o2, 3000);
  c.regroup();
  w.timeOfDay = Math.max(w.timeOfDay, 1.42);
  c.mood('none');
  w.events.emit('ending', { won: true, time: 0, rescued: w.shared.rescued.length, notes: w.shared.notes.length });
  c.say('end_meera', 'end_rahul', 'end_bus');
  yield 14;
}

export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'Last Bell', sub: '5:48 PM · Main gate', start: P.spawn, run: lastBell },
  { n: 2, title: 'Load Shedding', sub: '7:20 PM · No power', start: P.lounge, run: loadShedding },
  { n: 3, title: 'Open Electives', sub: '9:05 PM · The whole campus', start: P.lounge, run: electives },
  { n: 4, title: 'Re-evaluation', sub: '1:30 AM · The Quad', start: P.lounge, run: reEvaluation },
  { n: 5, title: 'Last Bus', sub: '5:10 AM · Bus bay', start: P.quadIn, run: lastBus },
];
void SCRIPT; void orrPoint;
