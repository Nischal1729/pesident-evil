import * as THREE from 'three';
import { BE_LEVELS, bePt, GATES, GJB_AC, orrPoint, SPAWN_ZONES, STATIONS } from '../../world/layout';
import { terrainY } from '../../world/terrain';
import type { Survivor, Zombie, ZombieType } from '../actors';
import { wake } from '../enemies';
import type { Area } from '../director';
import { PERK_IDS, slotDef } from '../progress';
import type { Hint, Objective, V3 } from '../shared';
import { stationY, type World } from '../World';
import { CAMPAIGN_SPOTS as S } from './spots';
import { P } from './places';
import type { Chapter, Ctx, Gen } from './run';
import { NOTES, SCRIPT, SPEAKERS } from './script';
import { seatExam, Timetable, wakeAll } from './timetable';
import { CARS } from '../../world/hot';
import { encore, encoreQuad } from './encore';
import { thirteenth } from './thirteenth';
import { fireTrap, ammoBox, armoury, canCrate, kitSquad, lostFound, medPoint, perkCounter, RESCUES, rescue, riotCrate, searchSpot, siren, squadLocker, vestRail, workbench } from './services';

/** Residents per part of the campus (director.ts fills them when someone comes near). */
export const AREAS: Area[] = [
  { id: 'plaza', x0: 84, z0: -152, x1: 118, z1: -128, y0: -0.5, y1: 4, n: 7 },
  { id: 'forecourt', x0: 86, z0: -118, x1: 118, z1: -76, y0: -0.5, y1: 4, n: 8 },
  { id: 'lawn', x0: 92, z0: -76, x1: 119, z1: -8, y0: -0.5, y1: 1, n: 9 },
  { id: 'park_low', x0: 122, z0: -108, x1: 138, z1: 0, y0: -0.5, y1: 0.8, n: 8 },
  { id: 'park_up', x0: 122, z0: -108, x1: 138, z1: 0, y0: 2.8, y1: 3.8, n: 6 },
  { id: 'gjb_g', x0: 21, z0: -110, x1: 58, z1: -27, y0: -2.9, y1: -2.3, n: 10 },
  { id: 'gjb_low', x0: 26, z0: -88, x1: 50, z1: -35, y0: -9.2, y1: -8.6, n: 7 },
  { id: 'quad_n', x0: 18, z0: -110, x1: 58, z1: -62, y0: 5.6, y1: 6.6, n: 9 },
  { id: 'quad_s', x0: 18, z0: -62, x1: 58, z1: -17, y0: 5.6, y1: 6.6, n: 8 },
  { id: 'opera', x0: 27, z0: -5, x1: 58, z1: 32, y0: 5.6, y1: 7.4, n: 9, types: { walker: 9, runner: 0.6, screamer: 0.7 } },
  { id: 'opera_up', x0: 27, z0: 11, x1: 58, z1: 35, y0: 11.5, y1: 22, n: 4 },
  { id: 'audi1', x0: 25, z0: -6.4, x1: 41.6, z1: 27.6, y0: -0.3, y1: 2.9, n: 7, types: { walker: 9, runner: 0.6, screamer: 0.5 } },
  { id: 'p52', x0: 27, z0: -103, x1: 53, z1: -94, y0: 0.7, y1: 1.1, n: 7, types: { walker: 9, runner: 0.7, screamer: 0.5 } },
  { id: 'gym', x0: 7, z0: -106, x1: 55, z1: -89, y0: -6.3, y1: -5.9, n: 6, types: { walker: 8, runner: 1.4, screamer: 0.3 } },
  { id: 'gym_low', x0: 7, z0: -106, x1: 55, z1: -89, y0: -9.4, y1: -9.0, n: 7, types: { walker: 8, runner: 1.4, screamer: 0.3 } },
  { id: 'audi_lobby', x0: 20, z0: -16.8, x1: 58, z1: -7, y0: -0.3, y1: 2.9, n: 5 },
  { id: 'cafe', x0: 73, z0: -9, x1: 97, z1: 21, y0: -0.3, y1: 0.8, n: 6 },
  { id: 'foodhall', x0: 62, z0: -75, x1: 83, z1: -20, y0: 0.7, y1: 1.5, n: 7 },
  { id: 'mrd_l', x0: 48, z0: -166, x1: 74, z1: -140, y0: 1.4, y1: 2.4, n: 7 },
  { id: 'mrd_a', x0: 28, z0: -178, x1: 56, z1: -148, y0: 1.4, y1: 6.8, n: 8 },
  { id: 'aud', x0: 8, z0: -184, x1: 32, z1: -156, y0: 1.4, y1: 6.6, n: 10, types: { walker: 8, runner: 1, screamer: 0.8 } },
  { id: 'mrd_2', x0: 8, z0: -184, x1: 62, z1: -148, y0: 8.6, y1: 10.6, n: 5 },
  { id: 'oat', x0: 4, z0: -150, x1: 36, z1: -120, y0: -0.5, y1: 4, n: 5 },
  { id: 'be_g', x0: -53, z0: -198, x1: -11, z1: -118, y0: 0.3, y1: 1, n: 10 },
  { id: 'be_1', x0: -53, z0: -198, x1: -11, z1: -118, y0: 3.9, y1: 4.6, n: 9 },
  { id: 'be_2', x0: -53, z0: -198, x1: -11, z1: -118, y0: 7.7, y1: 8.4, n: 9 },
  { id: 'west_rd', x0: -62, z0: -118, x1: 18, z1: -100, y0: -1.8, y1: 1, n: 9 },
  { id: 'south_e', x0: 98, z0: -4, x1: 136, z1: 54, y0: -0.5, y1: 1, n: 7 },
  { id: 'south_m', x0: 20, z0: 40, x1: 100, z1: 62, y0: -0.5, y1: 1, n: 8 },
  { id: 'south_w', x0: -40, z0: 20, x1: 20, z1: 70, y0: -0.5, y1: 1, n: 10 },
  { id: 'hostel', x0: -30, z0: 72, x1: 78, z1: 138, y0: -0.5, y1: 1, n: 8 },
];

/** What lies round the Quad, above and below it. */
const ROUND_QUAD = ['quad_n', 'quad_s', 'opera', 'opera_up', 'gjb_g', 'gjb_low', 'audi1', 'audi_lobby', 'p52', 'foodhall', 'forecourt'];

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

/** Over the roof of the guard rooms beside the main gate: up behind the parapet, a moment on the edge, down on this side. */
const ROOF: V3[] = [[163.25, 6.8, -143], [163.9, 6.55, -135.2], [163.25, 6.8, -141.2], [163.9, 6.55, -136.6]];
function* overRoof(c: Ctx, count: number, every: number): Gen {
  const w = c.w;
  for (let i = 0; i < count; i++) {
    const [x, y, z] = ROOF[i % ROOF.length], q = z + (w.rand() - 0.5) * 0.7;
    const b = w.spawnAt(w.rand() < 0.4 ? 'runner' : 'walker', x + 2.4, y - 1.9, q, { yaw: Math.PI / 2 });
    b.alerted = true;
    b.mantle = { t: 0, dur: 1, fx: x + 2.4, fy: y - 1.9, fz: q, tx: x, ty: y, tz: q };
    c.spawn((function* (): Gen {
      yield () => !b.mantle;
      if (!b.alive) return;
      const gx = x - 2.1 - w.rand() * 0.6;
      b.mantle = { t: 0, dur: 0.6, fx: x, fy: y, fz: q, tx: gx, ty: terrainY(gx, q), tz: q };
    })());
    yield every * (0.6 + w.rand() * 0.8);
  }
}

/** A counted attack on the gate: the objective shows how many are left; it moves on with `leave` stragglers alive. */
function* gateWave(c: Ctx, o: Objective, total: number, every: number, types: Partial<Record<ZombieType, number>>, leave = 0): Gen {
  const w = c.w, mine = new Set<Zombie>();
  let sent = 0, killed = 0, strays = 0, last = w.time;
  while (sent < total || mine.size > leave) {
    if (sent < total && mine.size < 26) { const z = fromRoad(w, w.director.pick(types)); if (z) { z.siege = true; mine.add(z); sent++; } }
    for (const z of mine) if (!z.alive || !w.zombies.includes(z)) { mine.delete(z); killed++; last = w.time; }
    // one that found no way and gave up would hold up the wave for ever: it picks the scent up again, or another comes in its place
    for (const z of mine) if (z.dormant ? !z.lured && z.wakeT <= 0 : sent >= total && w.time - last > 40) {
      if (strays < 12 && !c.near([z.pos.x, z.pos.y, z.pos.z], 24, 9)) { strays++; last = w.time; mine.delete(z); w.zombies.splice(w.zombies.indexOf(z), 1); sent--; }
      else if (z.dormant) wake(w, z, 0.5 + w.rand());
    }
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
  riotCrate(c, 'opera_crate', S.operaCrate);
  const spots = S.rescues; // (everybody has their own place: the same after a reload, and somebody can say where)
  const shut = RESCUES.flatMap((r, i) => (!w.shared.rescued.includes(r.id) && spots[i] ? [{ id: r.id, at: spots[i] }] : []));
  for (const q of shut) c.spawn(rescue(c, RESCUES.find((r) => r.id === q.id)!, q.at, () => openServices(c)) as Gen);
  if (shut.length) c.spawn(knocking(c, shut));
  for (const p of w.players) w.shared.cards[p.id] ??= 1;
  if (c.flags.power) openServices(c);
  if (c.flags.sirens) S.sirens.forEach((s, i) => siren(c, `siren${i}`, s));
  kitSquad(c);
  c.spawn(banter(c));
}

/** The squad talks (solo only: they stay home in co-op), and the infected mutter the last thing they were doing. */
function* banter(c: Ctx): Gen {
  const w = c.w, seen = new Set<string>();
  const loops = ['sq_loop1', 'sq_loop2', 'sq_loop3'], small = c.shuffle(['sq_blue', 'sq_gully']);
  const horde = c.shuffle(['sq_horde1', 'sq_horde2', 'sq_horde3']);
  let mutters = c.shuffle(MUTTERS);
  const calls: Partial<Record<ZombieType, string>> = { screamer: 'sq_scream', bloater: 'sq_bloat', spitter: 'sq_spit', riot: 'sq_riot' };
  let next = 0, quiet = 0, hordes = 0, mutterAt = 0;
  /** the speaker must be standing near somebody who can hear it */
  const say = (id: string, gap: number, ...more: string[]): boolean => {
    const who = SPEAKERS[SCRIPT[id].who].name;
    const s = w.survivors.find((q) => q.kind === 'npc' && q.name.startsWith(who));
    if (c.engaged || !s?.active || !c.silent || !c.near([s.pos.x, s.pos.y, s.pos.z], 30, 8)) return false;
    c.say(id, ...more);
    next = w.time + gap;
    return true;
  };
  w.events.on('special', (e) => {
    if (e.type === 'proctor' && e.act === 'appear' && !w.boss.fight && w.time > next - 15 && say('sq_proctor', 30)) return;
    if (w.time >= next && e.act === 'horde' && hordes < horde.length && say(horde[hordes], 25)) hordes++;
  });
  for (;;) {
    yield 1;
    const b = w.shared.bell;
    if (b && b.until - w.time < 10.5 && b.until - w.time > 8 && c.hunters() > 9 && !seen.has('bell') && say('sq_bell', 15)) seen.add('bell');
    if (!c.engaged && w.time > mutterAt && c.silent && c.hunters() < 2) {
      const z = w.zombies.find((q) => q.alive && q.dormant && q.type === 'walker' && !!c.near([q.pos.x, q.pos.y, q.pos.z], 8, 1.5));
      if (z) { if (!mutters.length) mutters = c.shuffle(MUTTERS); c.say(mutters.pop()!); mutterAt = w.time + 28 + w.rand() * 20; continue; }
    }
    if (w.time < next) continue;
    for (const z of w.zombies) {
      const id = calls[z.type];
      if (id && !seen.has(z.type) && z.alive && !z.dormant && z.farLos && c.near([z.pos.x, z.pos.y, z.pos.z], 20, 3) && say(id, 20)) seen.add(z.type);
    }
    const p = w.player;
    quiet = c.hunters() === 0 && w.shared.chapter > 1 && p && !w.inSafeZone(p.pos.x, p.pos.y, p.pos.z) ? quiet + 1 : 0;
    if (quiet < 8) continue;
    if (loops.length && say(loops[0], 90, ...loops.slice(1))) { loops.length = 0; quiet = 0; }
    else if (!loops.length && small.length && say(small[0], 110)) { small.shift(); quiet = 0; }
  }
}
const MUTTERS = Object.keys(SCRIPT).filter((k) => k.startsWith('mu_'));
/** Is somebody of the squad here to say it? (Conversations between them are skipped in co-op.) */
const squad = (c: Ctx): boolean => c.w.survivors.some((s) => s.kind === 'npc' && !s.civil && s.alive);

const L_DIVYA = { body: 'female' as const, skin: '#8d5a3b', hair: '#161210', shirt: '#c98a9b', pants: '#2b3a55', shoes: '#f2f2f2', seed: 81 };
const L_ARJUN = { body: 'male' as const, skin: '#a36a45', hair: '#161210', shirt: '#7d8fa3', pants: '#3a3a3a', shoes: '#222222', seed: 82 };
const L_MEERA = { body: 'female' as const, skin: '#a36a45', hair: '#0e0c0b', shirt: '#d9b04a', pants: '#2d2d30', shoes: '#222222', seed: 83 };
/** People who made it, sitting about in the lounge: more of them as the night goes on. */
function lounge(c: Ctx, n: number): void {
  const w = c.w, y = S.loungeSpots.ammo.pos[1], have = w.survivors.filter((q) => q.civil && q.name === 'Student').length;
  // on the phone at the window, on the beds and round the table, in twos on the floor, at the other window
  const at: [number, number, number, string, number][] = [[66.58, -79.95, -Math.PI / 2, 'sitTableF', 0], [60.35, -77.6, 1.3, 'phoneF', 0], [68.22, -79.95, Math.PI / 2, 'sitTableM', 0], [63.15, -79.55, 0, 'lie', 0.16], [76.9, -81.9, 1.5, 'crouchTalkF', 0], [80.0, -81.6, -1.5, 'lookM', 0], [77.9, -81.8, -1.4, 'crouchF', 0], [70.3, -80.6, 2.6, 'hearSadM', 0]];
  const shirts = ['#3d6ea8', '#e8e4da', '#2f6b52', '#d9b04a', '#5a4b7c', '#e8e4da', '#c98a9b', '#1f2937'];
  for (let i = have; i < Math.min(n, at.length); i++) {
    const [x, z, yaw, act, h] = at[i], f = act.endsWith('F');
    w.addCivil('Student', f ? 'female' : 'male', { body: f ? 'female' : 'male', skin: ['#8d5a3b', '#a36a45', '#c68e62', '#6b3f28'][i % 4], hair: '#161210', shirt: shirts[i], pants: '#2b3a55', shoes: '#222222', seed: 90 + i, act }, [x, y + h, z], yaw);
  }
  residents(c);
}
/** After a scene in the lounge everybody is where the scene left them: round the table, and whoever was after them has lost them. */
function atTheTable(c: Ctx): void {
  const w = c.w, y = S.loungeSpots.ammo.pos[1], at: [number, number][] = [[67.3, -78.3], [69.4, -79.0], [65.6, -78.9], [69.6, -81.0], [66.4, -81.9], [71.2, -81.9], [64.9, -81.4], [73.0, -80.9], [74.9, -81.6], [68.3, -82.6], [76.9, -80.6], [70.4, -77.6]];
  let i = 0;
  for (const s of w.survivors) {
    if (s.civil || !s.alive || Math.hypot(s.pos.x - 70, s.pos.z + 80) > 26) continue;
    while (i < at.length && w.nav.isBlocked(at[i][0], at[i][1], y)) i++;
    if (i >= at.length) break;
    const [x, z] = at[i++];
    s.pos.set(x, w.collision.groundAt(x, z, y + 1), z); s.vel.set(0, 0, 0); s.vy = 0; s.mantle = null; s.teleportSeq++; s.snapshotPrev();
  }
  for (const z of w.zombies) if (z.alive && !z.dormant && Math.hypot(z.pos.x - 70, z.pos.z + 80) < 60 && !w.survivors.some((s) => s.alive && s.pos.distanceToSquared(z.pos) < 9)) w.loseInterest(z);
}
/** Whoever was brought in is there, next to what they do for everybody. */
export function residents(c: Ctx): void {
  const w = c.w, y = S.loungeSpots.ammo.pos[1], at: Record<string, [number, number, number, string]> = { leela: [64.1, -77.75, 2.9, 'noteF'], shanthamma: [63.0, -82.35, Math.PI, 'waitF'], zoya: [72.9, -82.5, 2.6, 'waitF'], kiran: [66.15, -77.75, Math.PI, 'workM'], divya: [64.45, -78.55, 2.4, 'crouchF'] };
  for (const r of [...RESCUES, { id: 'divya', name: 'Divya', voice: 'female' as const, look: L_DIVYA }]) {
    const a = at[r.id];
    if (!a || !w.shared.rescued.includes(r.id) || w.survivors.some((q) => q.civil && q.name === r.name && q.look.act)) continue;
    w.addCivil(r.name, r.voice, { ...r.look, act: a[3] }, [a[0], y, a[1]], a[2]);
  }
}
function gone(c: Ctx, s: Survivor): void { c.w.removeSurvivor(s.id); c.w.events.emit('civil', { id: s.id, gone: true, name: s.name, look: s.look, voice: s.voice }); }

/** Who is still shut in somewhere: one side goal with a line for each place, from the second chapter until the bell in the Quad. */
function* knocking(c: Ctx, shut: { id: string; at: { pos: V3; what?: string } }[]): Gen {
  const w = c.w, safe = (id: string) => w.shared.rescued.includes(id), over = () => w.boss.fight || w.shared.chapter > 4;
  yield () => w.shared.chapter > 1;
  yield 30;
  yield () => over() || (!c.engaged && c.silent && !w.shared.scene && c.hunters() < 4);
  const left = shut.filter((q) => !safe(q.id));
  if (!left.length || over()) return;
  const o = c.objective({ id: 'knocking', title: 'Somebody is knocking', detail: 'Hold [E] at the barricade, then fight off what the noise brings. Whoever you free helps in the lounge and gets on the bus', optional: true, count: [0, left.length], steps: left.map((q) => ({ text: q.at.what ?? '', at: q.at.pos })) });
  c.marks(o);
  while (left.some((q) => !safe(q.id))) {
    yield 0.5;
    if (over()) { c.drop(o); return; }
    left.forEach((q, i) => c.check(o, i, safe(q.id)));
    const n = left.filter((q) => safe(q.id)).length;
    if (o.count![0] !== n) c.update(o, { count: [n, left.length] });
  }
  c.finish(o);
}

/** What works in the lounge, given power and who has been rescued. */
function openServices(c: Ctx): void {
  const w = c.w, L = S.loungeSpots;
  if (!c.flags.power) return;
  const have = (id: string) => !!w.shared.things[id];
  if (!have('bench')) workbench(c, 'bench', L.workbench);
  if (!have('ammo_l')) ammoBox(c, 'ammo_l', L.ammo);
  if (!have('lf_in')) lostFound(c, 'lf_in', L.lostFound);
  if (!have('vest')) vestRail(c, 'vest', L.vest);
  if (!have('squad_kit')) squadLocker(c, 'squad_kit', L.lockers);
  PERK_IDS.forEach((k, i) => perkCounter(c, k, L.perks[i])); // re-made so a rescued cook changes the price
  residents(c);
  if (w.shared.rescued.includes('leela') && !have('med_l')) medPoint(c, 'med_l', L.med);
  if (w.shared.rescued.includes('zoya') && !have('arm_l')) armoury(c, 'arm_l', L.armoury);
}

// ------------------------------------------------------------------------------------------------ 1
/** Two people at the bars: one can answer, one can only repeat. */
function* stragglers(c: Ctx): Gen {
  const w = c.w, g = w.gates[mainGate], cx = (g.a[0] + g.b[0]) / 2, cz = (g.a[1] + g.b[1]) / 2, [ix, iz] = g.inward;
  const P3 = (along: number, side: number): V3 => { const x = cx + ix * along - iz * side, z = cz + iz * along + ix * side; return [x, terrainY(x, z), z]; };
  const yawIn = Math.atan2(-ix, -iz);
  const d = w.addCivil('Divya', 'female', L_DIVYA, P3(-24, 3), yawIn), a = w.addCivil('Arjun', 'male', L_ARJUN, P3(-26.5, 2.4), yawIn);
  w.walkCivil(d, [P3(-1.5, 0.7)], 3.6);
  w.walkCivil(a, [P3(-1.7, -0.8)], 3.3);
  const o = c.objective({ id: 'gate_two', title: 'Two people are running to the gate', detail: 'Hold your fire and listen. You decide who comes in', markers: [P.gate] });
  c.say('c1_more');
  yield () => !d.route.length && !a.route.length;
  d.yaw = a.yaw = yawIn;
  yield* c.speak('c1_srn', 'dv_srn', 'ar_late', 'c1_ask');
  const r = yield* c.choose('gate', 'Two people at the gate', [
    { label: 'Open it for both', text: 'She trusts him. You have heard him.' },
    { label: 'Open it only for Divya', text: 'She will have to leave him there.' },
    { label: 'Keep it shut', text: 'Nobody else gets hurt tonight. Nobody in here.' },
  ], 20, 1);
  if (r === 2) {
    c.drop(o);
    c.say('c1_shut');
    w.walkCivil(d, [P3(-9, 3), P3(-30, 6)], 3); w.walkCivil(a, [P3(-4, 0)], 0.6);
    yield 9;
    const at = a.pos.clone();
    gone(c, d); gone(c, a);
    w.spawnAt('walker', at.x, at.y, at.z);
    return;
  }
  c.flags.divya = 1;
  c.update(o, { title: 'Hear what Divya has to say', detail: 'Stay near the gate' });
  w.shared.rescued.push('divya');
  w.touch();
  const wayIn = [d, ...(r === 0 ? [a] : [])], deep = (s: Survivor): number => (s.pos.x - cx) * ix + (s.pos.z - cz) * iz;
  // the wing in front of her, or both, folds back; it is shut behind them before anybody says a word
  g.ajar = r === 0 ? 3 : 1;
  yield 0.8;
  w.walkCivil(d, [P3(1.8, 0.7), P3(5.2, 1.9)], 1.9);
  if (r === 0) w.walkCivil(a, [P3(1.8, -0.7), P3(4.1, -0.4)], 1.6);
  const t0 = w.time;
  yield () => wayIn.every((s) => deep(s) > 1.5) || w.time - t0 > 8;
  for (const s of wayIn) if (deep(s) < 1.5) { s.pos.set(...P3(1.8, s === d ? 0.7 : -0.7)); s.snapshotPrev(); }
  g.ajar = 0;
  if (r === 0) {
    yield 1.2;
    d.yaw = Math.atan2(d.pos.x - a.pos.x, d.pos.z - a.pos.z); // she looks round at him
    yield* c.speak('dv_thanks', 'ar_name');
    const at = a.pos.clone();
    gone(c, a);
    const z = w.spawnAt('runner', at.x, at.y, at.z, { yaw: a.yaw });
    z.maxHealth *= 3; z.health = z.maxHealth;
    for (const p of w.players) w.addPoints(p, 200, 'Opened the gate');
    yield () => !z.alive || !w.zombies.includes(z);
    yield 0.8;
    yield* c.speak('dv_new', 'dv_card');
  } else {
    yield 1.6;
    const at = a.pos.clone();
    gone(c, a);
    w.spawnAt('walker', at.x, at.y, at.z);
    yield* c.speak('dv_alone', 'dv_card');
  }
  c.drop(o);
  for (const p of w.players) w.shared.cards[p.id] = (w.shared.cards[p.id] ?? 0) + 1;
  c.tip('You got an ID card. When the Proctor walks up to you, stand still and hold E to show it.');
  w.touch();
  w.walkCivil(d, [P3(30, 5), P3(60, 12)], 2.6);
  c.spawn((function* (): Gen { yield () => !d.route.length || !c.near([d.pos.x, d.pos.y, d.pos.z], 32, 9); gone(c, d); })());
}

/** Where the drivers hide their diesel, for the list on the screen: what the set dressers call it → what a student would. */
const FUEL_AT: Record<string, string> = {
  fuel_bay: 'Bus bay, by the kerb', fuel_deck: 'Two-wheeler parking, east wall', fuel_thindies: 'Behind F-Block, last shed', fuel_entry: 'Entry road, behind the fest stalls', fuel_lawn: 'The lawn east of GJB', fuel_mrd: 'The road along MRD',
};
const BATTERY_AT = ['Next to the burnt car', 'The scrap corner behind the sheds', "Against F-Block's wall"];
/** How to behave in the exam hall; the line also warns when a head comes up (ui/hints.ts). */
const QUIET: Hint = { id: 'exam', title: 'An exam is going on', text: 'Creep: hold the right mouse button while you walk. Do not run, shoot or shout', tone: 'warn' };

/** Learning to hold a gate: a small crowd, a pause to repair and shop, a bigger one. */
function* twoSieges(c: Ctx): Gen {
  const w = c.w;
  yield 1;
  c.say('c1_hello', 'c1_rule', 'c1_walk', 'c1_rahul', 'c1_gate');
  const o1 = c.objective({ id: 'gate1', title: 'Hold the main gate', detail: 'Shoot them through the bars. At the gate, hold [E] to repair it', markers: [P.gate] });
  c.tip('Right mouse aims, left fires. Headshots pay more. Bullets pass through the gate bars.');
  c.spawn((function* (): Gen { yield 26; c.tip('R reloads. Press R once more in the light part of the ring: a quick, clean reload that hits harder.'); })());
  yield 14;
  c.mood('horde');
  w.squadShare = 0.5; // the first gate is yours to hold
  yield* gateWave(c, o1, Math.round(20 * n(c)), 0.55, OPENING, 0);
  w.squadShare = 1;
  c.finish(o1, 200);
  c.mood('tension');
  yield* stragglers(c);
  c.say('c1_repair');
  canCrate(c, 'cans0', S.cans[0]);
  c.say('c1_cans');
  c.spawn((function* (): Gen { yield 9; c.tip('Take cans at the stall. B picks what you throw, G throws it: the thirsty ones crowd round a can.'); })());
  const o2 = c.objective({ id: 'gate2', title: 'Get ready: a bigger group is coming', until: w.time + 24 });
  const shop = STATIONS.filter((s) => s.kind === 'weapon').sort((a, b) => Math.hypot(a.pos[0] - P.gate[0], a.pos[1] - P.gate[2]) - Math.hypot(b.pos[0] - P.gate[0], b.pos[1] - P.gate[2]))[0];
  c.marks(o2, { steps: [{ text: 'Repair the gate: hold [E] at it', at: P.gate }, { text: 'Buy a gun at the green ring: [E]', at: [shop.pos[0], stationY(shop), shop.pos[1]] }, { text: 'Take cans at the stall: [E]', at: S.cans[0].pos }] });
  const had = w.players.map((p) => p.weapons.length);
  c.spawn((function* (): Gen { while (o2.steps) { const g = w.gates[mainGate]; c.check(o2, 0, g.hp > g.maxHp * 0.96); if (w.players.some((p, i) => p.weapons.length > (had[i] ?? 1))) c.check(o2, 1); if (w.players.some((p) => p.cans > 0)) c.check(o2, 2); yield 0.4; } })());
  yield 24;
  c.update(o2, { title: 'Hold the main gate', detail: 'Keep moving: acid comes over the gate, and some are already inside', until: undefined, steps: undefined, markers: [P.gate] });
  c.mood('horde');
  // the bars only stop the ones outside
  c.spawn((function* (): Gen { yield 13; c.warn('Behind you! Some of them were already inside.'); w.director.horde(Math.round(16 * n(c)), new THREE.Vector3(P.gate[0], P.gate[1], P.gate[2]), { types: { walker: 5, runner: 3 }, every: 0.5 }); })());
  c.spawn((function* (): Gen { yield 25; c.warn('Over the guard room roof!'); c.shout('c1_roof'); yield* overRoof(c, Math.round(8 * n(c)), 1.1); })());
  // bars stop hands, not acid: whoever stands still behind them learns to move
  c.spawn((function* (): Gen {
    for (const [wait, k] of [[17, 1], [17, 2]]) {
      yield wait;
      for (let i = 0; i < Math.max(k, Math.round(k * n(c))); i++) { const z = fromRoad(w, 'spitter'); if (z) z.siege = true; }
      if (k && wait === 17) { c.warn('Spitters in the road!'); c.tip('Spitters throw acid over the gate. It lies burning where you stood: keep moving, and shoot them first.'); }
    }
  })());
  w.squadShare = 0.85;
  yield* gateWave(c, o2, Math.round(44 * n(c)), 0.3, { walker: 7, runner: 6, crawler: 1 }, 2);
  w.squadShare = 1;
  c.finish(o2, 300);
  c.mark('gate', P.spawn);
}

function* noEntry(c: Ctx): Gen {
  const w = c.w, again = c.marked('gate');
  if (!again) yield* c.cutscene('intro');
  c.mood('tension');
  w.timeOfDay = 0.04;
  w.env.power = 1; w.env.fog = 0.05; w.env.rain = 0;
  c.spawn(c.dayTo(0.3, 300));
  if (again) canCrate(c, 'cans0', S.cans[0]); else yield* twoSieges(c);
  // nothing holds what comes next
  yield 2;
  c.say('c1_brute');
  yield 4.5;
  const b = fromRoad(w, 'brute');
  for (let i = 0; i < 12; i++) fromRoad(w, i % 3 ? 'walker' : 'runner');
  const g = w.gates[mainGate], gx = (g.a[0] + g.b[0]) / 2, gz = (g.a[1] + g.b[1]) / 2;
  if (b) { const x = gx - g.inward[0] * 9, z = gz - g.inward[1] * 9; b.pos.set(x, terrainY(x, z), z); b.snapshotPrev(); b.speed = 3.2; }
  const t0 = w.time;
  yield () => g.broken || !b || !b.alive || Math.hypot(b.pos.x - gx, b.pos.z - gz) < 5.5 || w.time - t0 > 12;
  const fall = c.spawn(c.cutscene('gatefall'));
  yield 1.1;
  breakGate(w);
  yield () => fall.done;
  if (b?.alive) b.speed = 1.7;
  c.say('c1_run');
  const o3 = c.objective({ id: 'fallback', title: 'Fall back to the GJB lobby', detail: 'Do not fight here. Run with [Shift] and follow the marker', markers: [P.lobby] });
  c.warn('Sprint with Shift. Space while stepping sideways or back dodges.');
  c.spawn((function* (): Gen { for (let i = 0; i < 34 * n(c); i++) { if (c.hunters() < 28) fromRoad(w, w.director.pick({ walker: 5, runner: 4 })); yield 1; } })());
  // some have cut the corner across the plaza
  c.spawn((function* (): Gen { yield () => !!c.near([104, 0, -112], 22, 6); w.director.horde(Math.round(14 * n(c)), new THREE.Vector3(98, 0, -84), { types: { walker: 6, runner: 3, bloater: 0.6 } }); })());
  yield () => !!c.near(P.lobby, 9);
  c.finish(o3, 200);
  c.say('c1_lobby');
  const o4 = c.objective({ id: 'lounge', title: 'Climb to the student lounge', detail: 'Up the grand stair, then one more flight', markers: [P.lounge] });
  yield () => c.together(P.lounge, 12, 2);
  c.finish(o4, 200);
  c.mood('safe');
  lounge(c, 3);
  yield* c.cutscene('lounge', sitDown(c));
  atTheTable(c);
  yield 1.5;
}

/** The first time they sit down: what the lounge sounds like when nobody is at the door. */
export function* sitDown(c: Ctx): Gen {
  c.cue('in');
  yield 1.2;
  yield* c.speak('c1_lounge');
  yield 0.4;
  c.cue('water');
  yield 3.5;
  yield* c.speak('lo_water');
  yield 0.5;
  c.cue('gate');
  yield 1.3;
  yield* c.speak('lo_gate');
  yield 0.5;
  c.cue('out');
  yield 5.5;
}
/** Current for the first time since the evening: every socket has a phone in it. */
export function* sockets(c: Ctx): Gen {
  c.cue('phones');
  yield 3.6;
  c.cue('amma');
  yield 1.0;
  yield* c.speak('lo_amma');
  yield 0.8;
  c.cue('near');
  yield 3.4;
  c.cue('out');
  yield 5.2;
}

// ------------------------------------------------------------------------------------------------ 2
/** Two cans, from any two of four places. */
function* diesel(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'fuel', title: 'Find two cans of diesel', detail: 'Any two of these places will do', count: [0, 2] });
  w.director.running = true;
  w.director.relax(25);
  c.mood('explore');
  let cans = 0;
  const spots = c.shuffle(S.fuel).slice(0, 4);
  spots.forEach((s, i) => w.addThing({ id: `fuel${i}`, prop: 'fuel_can', ...s, label: 'Take the diesel', hold: 0.5, glow: true }, () => {
    if (cans >= 2) return false;
    cans++;
    c.check(o, i);
    c.update(o, { count: [cans, 2] });
    c.say(cans === 1 ? 'c2_can1' : 'c2_can2');
    for (const p of w.players) w.addPoints(p, 150, 'Diesel');
    w.removeThing(`fuel${i}`); if (cans >= 2) for (let k = 0; k < 4; k++) w.removeThing(`fuel${k}`);
    return true;
  }));
  c.spawn((function* (): Gen {
    yield () => c.silent && w.players.some((p) => p.active && CARS.some((k) => Math.abs(k.y - p.pos.y) < 2 && Math.hypot(k.x - p.pos.x, k.z - p.pos.z) < 7));
    if (squad(c)) c.say('c2_cars', 'c2_cars2');
    yield 7;
    c.tip('A shot, a punch or a grenade sets a car alarm off. Everything in earshot goes there first.');
  })());
  c.marks(o, { steps: spots.map((s) => ({ text: FUEL_AT[s.what ?? ''] ?? 'Somewhere on campus', at: s.pos })) });
  yield () => cans >= 2;
  c.finish(o, 300);
}

function* loadShedding(c: Ctx): Gen {
  const w = c.w, again = c.marked('diesel');
  c.mood('safe');
  w.heat = Math.max(w.heat, 0.8);
  w.timeOfDay = 0.5;
  breakGate(w);
  lounge(c, 3); // (the people of chapter 1, also for whoever starts here)
  c.spawn(c.dayTo(0.95, 330));
  c.spawn(c.weatherTo(0.35, 0, 60));
  yield 2;
  w.env.power = 0;
  w.touch();
  yield 1.2;
  if (!again) {
    yield* c.speak('c2_dark');
    c.say('c2_plan');
    if (squad(c)) c.say('c2_hum', 'c2_since', 'c2_sip');
    c.say('c2_torch');
  }
  for (const s of w.survivors) if (s.kind === 'npc' && !s.civil) s.flashlight = true;
  c.tip('F: torch. Infected standing about in the dark have not noticed you: walk, or put one down with a clean headshot.');
  if (!again) { yield* diesel(c); c.mark('diesel'); } else { w.director.running = true; w.director.relax(25); c.mood('explore'); }
  const o2 = c.objective({ id: 'gen', title: 'Start the generator', detail: 'Two-wheeler parking, lower level, far end', markers: [S.generator.pos] });
  yield* c.use({ id: 'generator', prop: 'generator', ...S.generator, label: 'Fill it and start it', hold: 4, r: 2.4 });
  c.setState('generator', 'busy');
  c.say('c2_start', 'c2_loud');
  c.update(o2, { title: 'Keep the generator running up', detail: 'Stay close. If it stalls, pull the cord', markers: [S.generator.pos] });
  w.director.running = false;
  yield 3;
  const put = fireTrap(c, 'trap_gen', S.genTrap.at, 'Light the spilled diesel at the way in', 400, S.genTrap.fire);
  c.tip('There is diesel on the floor where they come in. The spare can lights it: points well spent.');
  yield* c.hold(o2, S.generator.pos, 70, { tip: 'Stay close until the bar is full. The diesel at the way in can be lit once', r: 17, perWave: 11, gap: 11, types: { walker: 8, runner: 4, bloater: 0.8, crawler: 0.6 }, beat: (f) => c.setState('generator', 'busy', f), last: ['brute'], faults: [
    { at: 0.3, id: 'generator', title: 'It has stalled: pull the cord', label: 'Pull the cord', hold: 1.4, say: 'c2_stall' },
    { at: 0.72, id: 'generator', title: 'Stalled again: pull the cord', label: 'Pull harder', hold: 2, say: 'c2_stall2' },
  ] });
  c.setState('generator', 'done');
  put();
  c.finish(o2, 600);
  w.env.power = 1;
  c.flags.power = 1;
  w.touch();
  c.mood('explore');
  c.regroup();
  openServices(c);
  // the mains are back, and so is the college bell
  const tt = (w.timetable = new Timetable(w));
  tt.start(4, 999);
  for (let i = 0; i < 26; i++) {
    const x = 97 + w.rand() * 20, z = -76 + w.rand() * 44;
    if (!w.nav.isBlocked(x, z, 0)) w.spawnAt(w.rand() < 0.15 ? 'crawler' : 'walker', x, terrainY(x, z), z, { dormant: true, act: 'idle', area: 'lawn' });
  }
  const scene = c.spawn(c.cutscene('bell'));
  yield 1.6; // it stops them in mid run
  tt.ring(0);
  yield () => scene.done;
  c.say('bell_meera', 'bell_walk');
  c.tip('The bell clears the chase: when it rings, hunters forget you and walk to their next class. Top left shows where, and when.');
  c.say('c2_back');
  w.director.running = true;
  w.director.relax(50);
  const o3 = c.objective({ id: 'back', title: 'Back to the lounge', detail: 'The workbench, the food counters and the Lost & Found have power now', markers: [P.lounge] });
  yield () => c.together(P.lounge, 12, 2);
  c.finish(o3, 100);
  c.mood('safe');
  yield* c.cutscene('lights', sockets(c));
  atTheTable(c);
}

// ------------------------------------------------------------------------------------------------ 3
/** A point of BE's second floor. */
const beAt = (s: number, d: number): V3 => { const [x, z] = bePt(s, d); return [x, BE_LEVELS.F2, z]; };
/** The assistant's card, then a cold box from each floor. */
function* samples(c: Ctx, o: Objective): Gen {
  const w = c.w;
  yield () => !!c.near(S.beDoor.pos, 14);
  c.say('lab_hello', 'lab_card');
  let card = false;
  const a = S.beCard.pos;
  const z = w.spawnAt('spitter', a[0], a[1], a[2], { dormant: true, act: 'eat', area: 'be_assistant' });
  z.maxHealth *= 2; z.health = z.maxHealth; z.stays = true;
  c.track(o, () => (w.shared.things.id_card ? c.lying('id_card') : [w.zombies.includes(z) ? [z.pos.x, z.pos.y, z.pos.z] : a]), { title: "Bio Lab: get the assistant's ID card", detail: 'White coat, ground floor. Kill them and take the card they drop' });
  const drop = (at: V3) => w.addThing({ id: 'id_card', prop: 'id_card', pos: at, label: 'Take the ID card', glow: true }, () => { card = true; w.removeThing('id_card'); return true; });
  yield () => !z.alive || !w.zombies.includes(z);
  drop(z.pos.y > -1 && w.zombies.includes(z) ? [z.pos.x, z.pos.y, z.pos.z] : a);
  yield () => card;
  c.say('lab_got');
  let got = 0;
  S.samples.forEach((floor, i) => {
    const s = c.pickOne(floor);
    w.addThing({ id: `sample${i}`, prop: 'sample_case', ...s, label: 'Take the culture sample', hold: 1.2, glow: true }, (p) => {
      got++;
      c.check(o, i);
      c.say(`lab_s${got}`);
      c.update(o, { count: [got, 3] });
      w.noise(p.pos, 20);
      w.director.horde(Math.round((3 + got * 2) * n(c)), p.pos);
      w.removeThing(`sample${i}`);
      return true;
    });
  });
  c.marks(o, { title: 'Bio Lab: collect the culture samples', detail: 'A cold box on each floor, in any order. Taking one is loud', count: [0, 3], steps: ['Ground floor', '1st floor', '2nd floor'].map((text, i) => ({ text, at: w.shared.things[`sample${i}`].pos })) });
  yield () => got >= 3;
}

function* bioLab(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'lab', title: 'Bio Lab: reach the BE block', markers: [S.beDoor.pos] });
  if (!c.marked('samples')) { yield* samples(c, o); c.mark('samples'); }
  c.update(o, { title: 'Bio Lab: run the centrifuge', detail: 'In the lab on the 2nd floor. It is loud, so reload first', count: undefined, steps: undefined, markers: [S.centrifuge.pos] });
  yield* c.use({ id: 'centrifuge', prop: 'centrifuge', ...S.centrifuge, label: 'Load the samples and start it', hold: 2.5 });
  c.setState('centrifuge', 'busy');
  c.say('lab_spin');
  const put = fireTrap(c, 'trap_lab', { pos: beAt(21.6, 25.3), yaw: 1.2 }, 'Light the spirit at the two doors', 400, [[...beAt(24.2, 22.4), 1.7], [...beAt(27.9, 28), 1.7]]);
  yield* c.hold(o, S.centrifuge.pos, 60, { tip: 'Stay close until the bar is full. The spirit at the two doors can be lit once', r: 15, perWave: 8, gap: 12, types: { walker: 6, runner: 4, spitter: 0.6, crawler: 0.8 }, beat: (f) => c.setState('centrifuge', 'busy', f), last: ['riot', 'spitter', 'riot'], faults: [
    { at: 0.45, id: 'centrifuge', title: 'Out of balance: seat the tube again', label: 'Open the lid and seat the tube', hold: 1.8, say: 'lab_shake', after: 'lab_shake2' },
  ] });
  c.setState('centrifuge', 'done');
  put();
  c.say('lab_done');
  c.flags.serum = 1;
  for (const p of w.players) p.selfRevive = true;
  c.finish(o, 1000);
  c.say('lab_one');
  c.tip('Everyone has one free self-revive. The full dose is in your bag.');
  c.spawn((function* (): Gen { yield 45; c.say('lab_truth'); if (squad(c)) { yield 30; c.say('lab_sip', 'lab_sip2'); } })());
}

/**
 * The keys to the breakers are on the front table of an exam nobody ever ended. Walk in, take them and a pad of answer
 * sheets, and walk out again past thirty-five candidates. Now and then a hand goes up: bring that one a sheet before it
 * asks louder. True when the hall slept through it.
 */
function* examHall(c: Ctx, o: Objective): Generator<number | (() => boolean), boolean> {
  const w = c.w, A = GJB_AC.hall;
  const inside = (p: Survivor) => p.alive && Math.abs(p.pos.y - S.hallY) < 2 && p.pos.x > A[0] + 1.4 && p.pos.x < A[2] && p.pos.z > A[1] + 1.4 && p.pos.z < A[3]; // (a doorway is out)
  const cx = (A[0] + A[2]) / 2, cz = (A[1] + A[3]) / 2, about = (r: number, dy = Infinity) => w.players.some((p) => p.alive && Math.hypot(p.pos.x - cx, p.pos.z - cz) < r && Math.abs(p.pos.y - S.hallY) < dy);
  // They sit there whenever somebody is about, and only then: whoever passes by early, or goes off in the middle of it, finds the hall full again
  let sat: Zombie[] = [], over = false;
  c.spawn((function* (): Gen {
    while (!over) {
      yield () => over || about(48, 3.2);
      if (!over) sat = seatExam(w, S.hallSeats, S.hallFace, S.hallY);
      yield () => !about(75);
      for (const z of sat) if (z.dormant) { const i = w.zombies.indexOf(z); if (i >= 0) w.zombies.splice(i, 1); }
    }
  })());
  // through the bag room in the north or from the south stair
  yield () => sat.length > 0 && (!!c.near(S.hallBags.pos, 8, 2.5) || !!c.near(S.hallDoorFront.pos, 7, 2.5) || w.players.some(inside));
  w.director.clearHordes();
  w.director.relax(90);
  // whoever was still after the squad outside loses the scent: the hall is quiet
  for (const z of w.zombies) if (z.alive && !z.dormant && z.type !== 'proctor' && !w.players.some((p) => p.pos.distanceTo(z.pos) < 14)) w.loseInterest(z);
  c.mood('tension');
  c.say('air_exam');
  c.update(o, { title: 'On Air: take the keys from the front table', detail: 'At the far end, in front of the candidates', hint: QUIET, markers: [S.hallDesk.pos] });
  let keys = false, woke = false;
  w.addThing({ id: 'mrd_keys', prop: 'id_card', ...S.hallDesk, pos: [S.hallDesk.pos[0], S.hallDesk.pos[1] + 0.78, S.hallDesk.pos[2]], label: 'Take the keys and a pad of answer sheets', hold: 1.4, r: 1.9, glow: true }, () => { keys = true; w.removeThing('mrd_keys'); return true; });
  // (the squad holds its fire as long as somebody is there)
  const look = () => { w.hush = !woke && about(48); if (!woke && sat.some((z) => z.alive && !z.dormant)) woke = true; return woke; };
  if (w.boss.body) w.boss.driveOff();
  yield () => look() || keys;
  if (!woke) {
    c.say(w.boss.hunting ? 'air_keys2' : 'air_keys');
    c.update(o, { title: 'On Air: walk out again', detail: 'Through either door. If a hand goes up, bring that one an answer sheet', markers: [S.hallDoorBack.pos, S.hallDoorFront.pos] });
    yield 1.6;
    for (let k = 0; k < 3 && !look(); k++) {
      // somebody the squad has not passed yet, near enough to be seen
      const p = w.players.find((q) => inside(q));
      if (!p) break;
      const pool = sat.filter((z) => z.alive && z.dormant && z.anim.act !== 'answer' && z.pos.distanceTo(p.pos) > 3).sort((a, b) => Math.abs(a.pos.distanceTo(p.pos) - 7) - Math.abs(b.pos.distanceTo(p.pos) - 7));
      const z = pool[Math.floor(w.rand() * Math.min(3, pool.length))];
      if (!z) break;
      z.hand = true;
      let given = false;
      const until = w.time + (k ? 15 : 22);
      const id = `sheet${k}`;
      w.addThing({ id, prop: null, pos: [z.pos.x, z.pos.y + 0.9, z.pos.z], yaw: 0, label: 'Hand over an answer sheet', hold: 0.6, r: 1.7 }, (q) => { given = true; w.removeThing(id); w.addPoints(q, 150, 'Additional sheet'); return true; });
      c.shout(k ? 'air_sheet2' : 'air_sheet');
      if (!k) c.say('air_hand', 'air_give');
      const ask = c.objective({ id: 'sheet', title: 'Somebody wants another sheet', detail: 'Creep to the raised hand and hold [E] before they ask louder', until, optional: true, markers: [[z.pos.x, z.pos.y, z.pos.z]] });
      yield () => given || look() || w.time > until || !w.players.some((q) => inside(q));
      z.hand = false;
      if (!given) w.removeThing(id);
      c.drop(ask);
      if (!given && !woke && w.players.some((q) => inside(q))) { woke = true; break; }
      const next = w.time + 3 + w.rand() * 2;
      yield () => look() || !w.players.some((q) => inside(q)) || w.time > next;
    }
    yield () => look() || !w.players.some((q) => inside(q));
  }
  w.hush = false;
  over = true;
  c.update(o, { hint: undefined });
  if (woke) {
    c.shout('air_look');
    c.mood('horde');
    wakeAll(w, sat);
    if (!keys) { c.update(o, { title: 'On Air: take the keys from the front table', detail: 'They are awake now. Grab the keys and get out', markers: [S.hallDesk.pos] }); yield () => keys; }
    c.update(o, { title: 'On Air: get out of the hall', detail: 'They are awake now. Run', markers: [S.hallDoorBack.pos, S.hallDoorFront.pos] });
    yield () => !w.players.some((q) => inside(q));
  } else { c.say('air_quiet'); for (const p of w.players) w.addPoints(p, 750, 'Exam hall crossed'); }
  return !woke;
}

function* onAir(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'air', title: "On Air: the keys are in an exam", detail: "Assessment Centre: down the stairs at the end of the Quad's west colonnade", markers: [S.hallBags.pos] });
  if (!c.marked('keys')) { yield* examHall(c, o); c.mark('keys'); }
  c.update(o, { title: 'On Air: get into the MRD block', detail: undefined, markers: [S.mrdDoor.pos] });
  yield () => !!c.near(S.mrdDoor.pos, 13);
  c.mood('explore');
  c.say('air_hello');
  c.update(o, { title: 'On Air: throw the breakers in order', detail: 'In this order, or all three go off again', count: [0, 3], ordered: true, steps: [{ text: 'Lobby, behind the poster wall', at: S.breakers[0].pos }, { text: '1st floor gallery, up the stairs', at: S.breakers[1].pos }, { text: 'Atrium, back on the ground floor', at: S.breakers[2].pos }], markers: S.breakers.map((b) => b.pos) });
  let next = 0;
  S.breakers.forEach((s, i) => w.addThing({ id: `breaker${i}`, prop: 'breaker', ...s, label: ['Breaker: LOBBY', 'Breaker: 1ST FLOOR', 'Breaker: ATRIUM'][i], hold: 1 }, (p, t) => {
    if (i !== next) {
      next = 0;
      for (let k = 0; k < 3; k++) { const b = w.shared.things[`breaker${k}`]; b.state = 'ready'; b.label = ['Breaker: LOBBY', 'Breaker: 1ST FLOOR', 'Breaker: ATRIUM'][k]; }
      for (let k = 0; k < 3; k++) c.check(o, k, false);
      c.update(o, { count: [0, 3] });
      c.warn('Wrong order: all three are off again. Start in the lobby');
      c.shout('air_trip');
      w.events.emit('special', { id: 0, type: 'walker', act: 'trip', position: new THREE.Vector3(...t.pos) });
      w.noise(p.pos, 26);
      w.director.horde(Math.round(4 * n(c)), p.pos);
      return true;
    }
    next++;
    t.state = 'done'; t.label = '';
    c.check(o, i);
    c.update(o, { count: [next, 3] });
    return true;
  }));
  yield () => next >= 3;
  c.say('air_stage');
  c.update(o, { title: 'On Air: start the broadcast', detail: 'The desk on the auditorium stage. It is loud, so reload first', count: undefined, steps: undefined, ordered: undefined, markers: [S.avDesk.pos] });
  yield* c.use({ id: 'av_desk', prop: 'av_desk', ...S.avDesk, label: 'Go live', hold: 2.5, r: 2.3 });
  c.setState('av_desk', 'busy');
  c.say('air_live', 'air_hold');
  let came = false;
  const put = fireTrap(c, 'trap_av', { pos: [9.2, 2.8, -177.6], yaw: 0.4 }, 'Light the varnish on the stage steps', 500, [[9.1, 2.1, -166.2, 2.2], [18.9, 2.1, -182.4, 2.1], [14.4, 1.9, -174.0, 1.9]]);
  yield* c.hold(o, S.avDesk.pos, 65, {
    tip: 'Stay near the stage until the bar is full. The varnish on the steps can be lit once', r: 22, perWave: 10, gap: 12, types: { walker: 7, runner: 4, bloater: 0.8, spitter: 0.6 },
    faults: [{ at: 0.24, id: 'av_desk', title: 'Off the air: push the cable back in', label: 'Push the cable back in', hold: 1.2, say: 'air_cut', after: 'air_cut2' }],
    beat: (f) => {
      c.setState('av_desk', 'busy', f);
      if (!came && f > 0.5) { came = true; w.boss.startHunt(0.2); c.flags.met = 1; c.spawn((function* (): Gen { const t0 = w.time; yield () => !!w.boss.body || w.time - t0 > 6; if (w.boss.body) yield* c.cutscene('proctor'); else c.shout('air_proctor'); c.say('air_who'); })()); }
    },
  });
  c.setState('av_desk', 'done');
  put();
  w.boss.driveOff();
  c.say('air_done');
  c.finish(o, 1000);
  c.flags.sirens = 1;
  S.sirens.forEach((s, i) => siren(c, `siren${i}`, s));
}

/** Basavaraj, behind a blocked door. He leaves once nobody is near. */
function* storeDoor(c: Ctx, o: Objective): Gen {
  const w = c.w;
  yield () => !!c.near(S.store.pos, 13);
  c.say('bus_hello', 'bus_door');
  c.update(o, { title: 'Bus Pass: clear the blocked store door', detail: 'Hold [E] at the door. It is loud, so reload first' });
  yield* c.use({ id: 'store', prop: 'door_barricade', ...S.store, label: 'Drag the tables away', hold: 5, r: 2.5, w: 2.2 });
  const at = new THREE.Vector3(...S.store.pos);
  w.noise(at, 45);
  w.director.horde(Math.round(12 * n(c)), at, { types: { walker: 7, runner: 3, spitter: 0.8, bloater: 0.8 } });
  c.mood('horde');
  c.update(o, { title: 'Bus Pass: the noise brought company', detail: 'Keep them off the store until it is quiet' });
  yield 4;
  yield () => w.director.hordeLeft === 0 && c.hunters() < 4;
  c.mood('explore');
  const d = w.addCivil('Basavaraj', 'male', { body: 'male', skin: '#6b3f28', hair: '#4a4a4a', shirt: '#a48f5f', pants: '#8a764c', shoes: '#3a2a1c', seed: 61 }, S.store.pos, S.store.yaw);
  c.say('bus_free', 'bus_gas', 'bus_batt');
  c.spawn((function* (): Gen { yield () => !c.near(S.store.pos, 26, 30); w.removeSurvivor(d.id); w.events.emit('civil', { id: d.id, gone: true, name: d.name, look: d.look, voice: d.voice }); })());
}

function* busPass(c: Ctx): Gen {
  const w = c.w;
  const o = c.objective({ id: 'bus', title: 'Bus Pass: find Basavaraj', detail: 'Locked in the food court store', markers: [S.store.pos] });
  if (!c.marked('store')) { yield* storeDoor(c, o); c.mark('store'); }
  const spots = c.shuffle(S.battery);
  c.update(o, { title: 'Bus Pass: find the bus battery', detail: 'In the yard behind F-Block. It lies in one of these places', steps: S.battery.map((b, i) => ({ text: BATTERY_AT[i], at: b.pos })), markers: S.battery.map((b) => b.pos) });
  let got = false;
  w.addThing({ id: 'battery', prop: 'battery', ...spots[0], label: 'Take the battery', hold: 1, glow: true }, () => { got = true; w.removeThing('battery'); return true; });
  // a place somebody has looked at comes off the list
  c.spawn((function* (): Gen { while (!got) { S.battery.forEach((b, i) => { if (b !== spots[0] && c.near(b.pos, 4.5, 2)) c.check(o, i); }); yield 0.3; } })());
  yield () => got;
  c.say('bus_got');
  w.director.horde(Math.round(9 * n(c)), new THREE.Vector3(...spots[0].pos));
  c.update(o, { title: 'Bus Pass: bring the battery to the bay', detail: 'They heard you. Keep moving', steps: undefined, markers: [S.busBay.pos] });
  yield () => !!c.near(S.busBay.pos, 7);
  c.finish(o, 1000);
  c.flags.driver = 1;
}

/** The first crowd of the third chapter: somebody remembers what everyone here answers to. */
function* rollCall(c: Ctx): Gen {
  const w = c.w;
  let shouted = false;
  const off = w.events.on('shout', (e) => { if (e.answered) shouted = true; });
  const crowd = (p: Survivor) => w.zombies.filter((z) => z.alive && !z.exam && !z.lured && (z.type === 'walker' || z.type === 'runner' || z.type === 'crawler') && Math.abs(z.pos.y - p.pos.y) < 2.5 && z.pos.distanceTo(p.pos) < 13).length;
  yield () => shouted || (!w.hush && c.silent && w.players.some((p) => p.active && !w.inSafeZone(p.pos.x, p.pos.y, p.pos.z) && crowd(p) >= 5));
  if (!shouted) {
    const r = w.survivors.find((s) => s.kind === 'npc' && s.name.startsWith('Rahul') && s.active);
    if (r && squad(c)) {
      yield* c.speak('rc_ask');
      c.shout('rc_shout');
      yield 0.25;
      w.tricks.rollCall(r);
      yield 1.6;
      c.say('rc_wow', 'rc_end');
    } else yield* c.speak('rc_radio');
  }
  off();
  c.tip('T: shout "Attendance!" Whoever hears it stops, puts a hand up and answers. It takes a while before it works again.');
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
  w.boss.say = (id) => c.shout(id);
  if (!w.timetable) { w.timetable = new Timetable(w); w.timetable.start(1); }
  let done = ['lab', 'air', 'bus'].filter((k) => c.marked(k)).length;
  lounge(c, 4 + 2 * done);
  if (!done) { yield 2; c.say('c3_plan', 'c3_bus', 'c3_lab', 'c3_air'); } // the three jobs show up while they are explained
  else { w.heat += 0.9 * done; if (done < 3) w.boss.startHunt(70); }
  c.mood('explore');
  S.cans.forEach((s, i) => { if (!w.shared.things[`cans${i}`]) canCrate(c, `cans${i}`, s); });
  c.spawn(rollCall(c));
  const after = function* (id: string, g: Gen): Gen {
    yield g;
    done++;
    c.mark(id);
    c.regroup();
    w.heat += 0.9;
    w.director.refill(0.6);
    w.director.running = true;
    w.director.relax(45);
    c.mood('explore');
    if (done === 1) { lounge(c, 6); c.say('c3_two', 'hunt_first'); w.boss.startHunt(70); }
    if (done === 2) { lounge(c, 8); c.say('c3_one'); if (squad(c)) c.say('sq_you'); }
    supplyDrop(c);
  };
  c.spawn(thirteenth(c, () => done > 0));
  const last = function* (): Gen { // the fourth thing nobody signed up for
    yield () => done >= 2;
    yield 14;
    yield* encore(c);
    c.mark('encore');
    c.regroup();
    w.heat += 0.5;
    w.director.refill(0.5);
    c.mood('explore');
  };
  const open = ([['lab', bioLab], ['air', onAir], ['bus', busPass]] as const).filter(([k]) => !c.marked(k));
  yield c.all(...open.map(([k, f]) => after(k, f(c))), ...(c.marked('encore') ? [] : [last()]));
  const o = c.objective({ id: 'regroup', title: 'Regroup in the lounge', detail: 'Stock up. There is no coming back after this.', markers: [P.lounge] });
  yield () => c.together(P.lounge, 12, 2);
  c.finish(o, 200);
}

/** A crate somewhere out there: worth the walk. */
function supplyDrop(c: Ctx): void {
  const w = c.w, s = c.pickOne(S.drops), id = `drop${Math.floor(w.time)}`;
  const o = c.objective({ id, title: 'Supply crate dropped by the relief helicopter', detail: 'Full ammunition, grenades, tulsi and scrap', optional: true, markers: [s.pos] });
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
/** She is asked for a new sentence, and has one. */
export function* somethingNew(c: Ctx): Gen {
  c.cue('ask');
  yield 0.7;
  yield* c.speak('c4_new');
  c.mood('none');
  yield 1.7; // nobody breathes
  c.cue('flash');
  yield 2.2;
  c.cue('ten');
  yield 0.9;
  yield* c.speak('c4_ten');
  yield 0.5;
  c.cue('wall');
  c.spawn((function* (): Gen { yield 4.4; if (!c.w.sceneSkipped() && c.w.shared.scene?.id === 'night') c.cue('show'); })());
  yield* c.speak('c4_show');
  yield 0.7;
  yield* c.speak('c4_hard');
  yield 0.4;
  c.cue('faces');
  yield 2.6;
  c.cue('vial');
  c.spawn((function* (): Gen { yield 7.2; if (!c.w.sceneSkipped() && c.w.shared.scene?.id === 'night') c.cue('think'); })());
  yield* c.speak('c4_kamath');
  yield 0.6;
}

/** Meera repeats herself, and there is one full dose. */
function* oneDose(c: Ctx): Gen {
  const w = c.w;
  // she has started to repeat herself: the same recordings as in the first chapter
  const hear = c.objective({ id: 'hear', title: 'Get ready while Meera talks', detail: 'The Proctor is next', steps: [{ text: 'Workbench: better guns for scrap', at: S.loungeSpots.workbench.pos }, { text: 'Ammunition box', at: S.loungeSpots.ammo.pos }, { text: 'First aid', at: S.loungeSpots.med.pos }], markers: [S.loungeSpots.workbench.pos, S.loungeSpots.ammo.pos, S.loungeSpots.med.pos] });
  yield* c.speak('c4_ready');
  yield 1.2;
  yield* c.speak('c1_lobby', 'c4_there');
  yield 0.8;
  yield* c.speak('c1_hello');
  yield 1.2;
  yield* c.cutscene('night', somethingNew(c));
  c.finish(hear, 0);
  const pick = yield* c.choose('dose', 'One dose', [
    { label: 'Take it to Meera', text: 'She comes with you. The Proctor keeps his coat: your bullets do a third less to him.' },
    { label: 'Load it into your bullets', text: 'The Proctor can be hurt. Meera stays on air.' },
  ], 30, 1);
  c.mood('tension');
  if (pick === 0) {
    yield* c.speak('c4_mee');
    const o = c.objective({ id: 'booth', title: 'Take the dose to the radio booth', detail: 'Behind the stage of the MRD auditorium, up the right-hand steps', markers: [S.booth.pos] });
    w.director.running = true;
    w.director.relax(35);
    yield* c.use({ id: 'booth', prop: 'booth_door', ...S.booth, label: 'Knock: three, then two', hold: 1.6, r: 2.2 });
    yield* c.cutscene('booth');
    c.flags.meera = 1;
    w.shared.rescued.push('meera');
    c.finish(o, 1500);
    for (const p of w.players) { p.heals = 3; fillGuns(p); }
    c.tip('Meera is walking back to the lounge with the others. Ammunition and tulsi from the booth are yours.');
    w.director.running = false;
  } else {
    w.boss.weakened = true;
    yield* c.speak('c4_bul', 'c4_go');
  }
}

function* finalBell(c: Ctx): Gen {
  const w = c.w;
  c.mood('safe');
  w.heat = 2.8; // (the same whether one walks in from chapter 3 or starts here; it was 3.6 to 4.8, and the fight is enough)
  w.boss.reset();
  w.boss.say = (id) => c.shout(id);
  w.timeOfDay = 1.0;
  w.timetable?.stop();
  w.timetable = null;
  lounge(c, 8);
  c.spawn(c.weatherTo(0.55, 1, 25));
  w.director.running = false;
  if (c.marked('quad')) w.boss.weakened = !c.flags.meera;
  else { yield* oneDose(c); c.mark('quad'); }
  const o = c.objective({ id: 'quad', title: 'Face the Proctor in the Quad', detail: 'There are two crates with ammunition in there', markers: [S.quadIn.pos] });
  yield () => !!c.near(S.quadIn.pos, 16, 2.5);
  c.mood('boss');
  // nobody joins in by chance: who comes is called by him
  w.director.clearHordes();
  for (let i = w.zombies.length - 1; i >= 0; i--) { // (whoever followed the team in is gone when the picture cuts to him)
    const z = w.zombies[i];
    if (!z.alive || z.dormant || z.type === 'proctor') continue;
    if (w.players.some((p) => p.pos.distanceTo(z.pos) < 5)) w.loseInterest(z); else w.zombies.splice(i, 1);
  }
  w.director.close(...ROUND_QUAD);
  const b = w.boss.startFight(...S.quadBoss.pos), refuge = w.safeZones;
  w.safeZones = []; // no sitting it out in the lounge: he would stand at the door for ever
  yield* c.cutscene('showdown');
  c.warn('He has the keys to every room: the lounge will not keep him out');
  if (squad(c)) c.say('c4_quad');
  const him = (): V3[] => (w.boss.body ? [[w.boss.body.pos.x, w.boss.body.pos.y + 0.6, w.boss.body.pos.z]] : []);
  c.track(o, him, { title: 'End his exam', detail: undefined, ordered: true, steps: [{ text: 'Shoot him until he is on his knees' }, { text: 'Ring the brass bell before he gets up' }] });
  const crate = (i: number): void => void w.addThing({ id: `quad_crate${i}`, prop: 'supply_drop', ...S.quadCrates[i], label: 'Open the crate', hold: 1, glow: true }, (p) => {
    p.grenades = Math.max(p.grenades, 3); p.heals = Math.max(p.heals, 3);
    for (const q of w.players) fillGuns(q);
    w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'crate' });
    w.removeThing(`quad_crate${i}`);
    return true;
  });
  S.quadCrates.forEach((_, i) => crate(i));
  let over = false, half = false, told = false;
  w.boss.onDefeated = () => { over = true; w.safeZones = refuge; };
  w.boss.onPhase = () => { // another third done: whoever is out gets up again, and the crates are full
    if (w.survivors.some((s) => !s.civil && !s.active)) { c.regroup(); w.events.emit('message', { text: 'He stops to shout. Your people are back on their feet', kind: 'good' }); }
    S.quadCrates.forEach((_, i) => { if (!w.shared.things[`quad_crate${i}`]) crate(i); });
  };
  c.spawn(encoreQuad(c, () => over));
  const bell = c.thing({ id: 'hand_bell', prop: 'bell', ...S.handBell, label: '', state: 'ready', hold: 2.4, r: 2.4 }, () => {
    if (!w.boss.kneeling) return false;
    bell.state = 'busy'; bell.label = ''; bell.marker = false;
    w.events.emit('bell', { n: 0, zone: '' });
    w.boss.endExam();
    return true;
  });
  w.boss.onKneel = (secs) => {
    if (!told) { told = true; c.shout('c4_kneel'); c.say('c4_ring'); }
    c.check(o, 0);
    c.update(o, { title: 'Ring the brass bell', until: w.time + secs, markers: [S.handBell.pos] });
    bell.label = 'One long ring'; w.touch();
  };
  c.spawn((function* (): Gen { // nobody fights him with empty guns: another crate comes down at the far end of the Quad
    const dry = (p: Survivor): boolean => p.active && p.weapons.reduce((k, g) => k + g.mag + g.reserve, 0) < 45;
    for (let k = 0; !over; k++) {
      yield 4;
      if (over || w.boss.kneeling || S.quadCrates.some((_, i) => w.shared.things[`quad_crate${i}`]) || !w.players.some(dry)) continue;
      const at = w.boss.body?.pos, far = (q: V3): number => (at ? Math.hypot(q[0] - at.x, q[2] - at.z) : 0), i = far(S.quadCrates[0].pos) > far(S.quadCrates[1].pos) ? 0 : 1;
      crate(i);
      c.warn('Out of bullets? There is another crate in the Quad: look for the glow.');
      yield 20;
    }
  })());
  c.spawn((function* (): Gen { // the moment he is up again the bell is no use: back to the fight
    while (!over) {
      yield () => over || (!w.boss.kneeling && !!bell.label);
      if (over) return;
      bell.label = ''; bell.marker = false;
      c.check(o, 0, false);
      c.track(o, him, { title: 'End his exam', detail: 'He got up again: he does as long as nobody rings the bell', until: undefined });
    }
  })());
  c.spawn((function* (): Gen {
    const order = c.shuffle(['pr_time', 'pr_late', 'pr_leave', 'pr_srn']);
    let k = 0;
    while (!over) {
      yield 17;
      if (over) return;
      if (!w.boss.kneeling) {
        if (!w.shared.boss?.rule && c.silent) c.shout(half && k % 3 === 1 ? 'pr_ten' : order[k % order.length]);
        k++;
      }
    }
  })());
  yield () => { if (!half && b.health < b.maxHealth * 0.6) { half = true; c.say('c4_half'); } return over; };
  for (const z of w.zombies) if (z.alive && z !== b) w.loseInterest(z);
  w.director.clearHordes();
  w.director.open(...ROUND_QUAD);
  S.quadCrates.forEach((_, i) => w.removeThing(`quad_crate${i}`));
  c.mood('none');
  w.shared.objectives.forEach((q) => { if (q === o) q.until = undefined; });
  yield* c.cutscene('bossdown');
  bell.state = 'done';
  c.finish(o, 2500);
  c.regroup();
  yield 2;
}

// ------------------------------------------------------------------------------------------------ 5
/** The register: whoever was saved answers. */
export function* register(c: Ctx): Gen {
  const w = c.w, have = (id: string) => w.shared.rescued.includes(id), names = ['leela', 'shanthamma', 'zoya', 'kiran', 'irfan', 'divya', ...(have('nasreen') ? ['nasreen', 'hegde'] : [])];
  // (Mr. Hegde, when he stayed with his wife, is not missing: he is where he wants to be)
  const sat = have('nasreen') && !have('hegde'), all = 2 + names.length - (sat ? 1 : 0) + 6 + 1, here = 2 + names.filter(have).length + (have('six') ? 6 : 0) + (have('meera') ? 1 : 0);
  w.shared.attendance = [here, all]; // before the first word: whoever skips the scene still gets the count
  w.touch();
  yield 3.4;
  c.cue('reg');
  yield 0.8;
  yield* c.speak('end_reg');
  yield 0.5;
  yield* c.speak('roll_ananya');
  c.cue('front');
  yield* c.speak('yes_ananya', 'roll_rahul', 'yes_rahul');
  for (const id of names) {
    c.cue(id); // their face, or the empty seat by the window
    yield 0.35;
    yield* c.speak(`roll_${id}`);
    if (id === 'hegde' && sat) { yield 1.2; yield* c.speak('roll_hegde2'); yield 0.9; } else if (have(id)) { yield* c.speak(`yes_${id}`); yield 0.35; } else yield 2.1; // nobody answers
    if (id === 'shanthamma') { c.cue('guard'); yield 0.9; }
  }
  if (have('six')) { c.cue('six'); yield 0.3; yield* c.speak('roll_six', 'yes_six'); }
  c.cue('guard');
  yield 0.5;
  yield* c.speak('roll_meera');
  c.cue('meera');
  if (have('meera')) { yield 0.6; yield* c.speak('yes_meera'); c.cue('front'); yield* c.speak('end_know'); }
  else { yield 1.8; c.cue('radio'); yield 0.6; yield* c.speak('air_live'); yield 0.8; c.cue('front'); yield 0.5; yield* c.speak('end_radio'); }
  yield 0.8;
  c.cue('window');
  yield 0.4;
  yield* c.speak('end_sent');
  c.cue('front');
  yield* c.speak('end_full');
  c.cue('guard');
  yield 0.7;
  yield* c.speak(here === all ? 'end_yes' : here / all >= 0.85 ? 'end_most' : 'end_short');
  c.cue('aisle');
  yield 1.6;
  c.cue('driver');
  yield 0.6;
  yield* c.speak('end_bus');
  w.bus.hold = false;
  w.bus.leaving = true;
  yield 1.4;
  c.cue('away');
  yield 11;
}

/** The scene after the title card is ready but not in the game yet: whoever asked for it sees the film first. */
const MORNING_AFTER = false;

/** The same gate, the same light. Whoever was not saved is still on the radio: the recording goes out every morning. */
export function* theMorningAfter(c: Ctx): Gen {
  c.cue('gate');
  yield 6.2;
  c.cue('boy');
  yield 0.5;
  yield* c.speak('af_jeans');
  yield 0.5;
  c.cue('guard');
  yield 0.9;
  yield* c.speak('af_ask');
  yield 0.2;
  c.cue('boy');
  yield* c.speak('af_adi');
  yield 0.5;
  c.cue('once');
  yield 0.8;
  yield* c.speak('af_once');
  yield 0.6;
  c.cue('in');
  yield 1.0;
  yield* c.speak(c.w.shared.rescued.includes('meera') ? 'af_meera' : 'in_morning');
  yield 2.8;
}

function* attendance(c: Ctx): Gen {
  const w = c.w, bus = w.bus;
  w.heat = Math.max(w.heat, 4.2);
  breakGate(w);
  w.env.power = 1;
  w.timetable?.stop();
  w.timetable = null;
  w.timeOfDay = Math.max(1.05, w.timeOfDay);
  c.spawn(c.dayTo(1.5, 400));
  c.spawn(c.weatherTo(0.4, 0, 45));
  c.mood('tension');
  w.director.running = true;
  w.director.relax(20);
  bus.active = true;
  bus.running = false;
  bus.place(0);
  const again = c.marked('bus');
  if (!again) c.say(w.shared.rescued.includes('meera') ? 'c5_grey_a' : 'c5_grey_m');
  const o = c.objective({ id: 'bay', title: 'Get to the bus bay', markers: [S.busBay.pos] });
  if (!again) { yield () => !!c.near(S.busBay.pos, 12); c.say('c5_parts'); }
  c.mood('finale');
  let fitted = again ? 3 : 0;
  const names = ['Fit the battery', 'Replace the fuse box', 'Reconnect the air line'];
  c.marks(o, { title: 'Fit the bus parts', detail: 'Hold [E] at each one, in any order. In a team, one of you shoots', count: [0, 3], steps: names.map((text, i) => ({ text, at: S.busFit[i].pos })) });
  if (!again) S.busFit.forEach((s, i) => w.addThing({ id: `fit${i}`, prop: 'bus_toolbox', ...s, label: names[i], hold: 5, r: 2 }, (_p, t) => { fitted++; t.state = 'done'; t.label = ''; c.check(o, i); c.update(o, { count: [fitted, 3] }); return true; }));
  const siege = { on: true, pause: false }; // paused while the six run for the gate: that stand brings its own
  c.spawn((function* (): Gen {
    while (siege.on) {
      if (!siege.pause && c.hunters() < w.director.crowd(18)) w.director.horde(Math.round(8 * n(c)), new THREE.Vector3(bus.x, bus.y, bus.z), { types: { walker: 7, runner: 4, spitter: 0.7, bloater: 0.9, riot: 0.8, brute: 0.35 }, every: 0.4 });
      yield 11;
    }
  })());
  yield () => fitted >= 3;
  for (let i = 0; i < 3; i++) w.removeThing(`fit${i}`);
  bus.running = true;
  bus.hold = false;
  c.finish(o, again ? 0 : 800);
  c.mark('bus', S.busBay.pos);
  c.say('c5_alive', 'c5_near');
  const o2 = c.objective({ id: 'escort', title: 'Escort the bus out of the main gate', detail: 'Go ahead of it and tear the barricades down', ordered: true, steps: [{ text: 'First barricade' }, { text: 'Second barricade' }, { text: 'Out through the main gate' }], progress: 0, markers: [[bus.x, bus.y + 1, bus.z]] });
  // two barricades on the way
  const stops = [bus.length * 0.3, bus.length * 0.56];
  bus.blocks = [...stops];
  stops.forEach((s, i) => {
    const [x, z] = bus.at(s), [x2, z2] = bus.at(s + 1);
    w.addThing({ id: `block${i}`, prop: 'door_barricade', pos: [x, terrainY(x, z), z], yaw: Math.atan2(x2 - x, z2 - z), label: 'Tear the barricade down', hold: 4.5, r: 3.2, w: 6, marker: true }, (_p, t) => { bus.blocks = bus.blocks.filter((q) => q !== s); t.state = 'done'; t.label = ''; t.marker = false; c.check(o2, i); return true; });
  });
  let warned = 0;
  yield () => {
    const f = bus.s / bus.length;
    w.timeOfDay = Math.max(w.timeOfDay, 1.12 + 0.26 * f); // the sky goes grey behind the metro line
    if (!o2.progress || f - o2.progress > 0.01) c.update(o2, { progress: f, markers: [[bus.x, bus.y + 1, bus.z]] });
    const near = bus.blocks.find((q) => q > bus.s && q - bus.s < 8);
    if (near !== undefined && warned < 3 - bus.blocks.length) { warned++; c.shout('c5_block'); }
    return f > 0.72;
  };
  // the register is six names short
  const g = w.gates[mainGate], gx = (g.a[0] + g.b[0]) / 2, gz = (g.a[1] + g.b[1]) / 2;
  bus.hold = true;
  yield* c.speak('c5_short');
  const wait = (yield* c.choose('wait', 'Six people are running for the bus', [
    { label: 'Hold the gate for them', text: 'One minute with the gate wide open.' },
    { label: 'Go now', text: 'Twenty-three people are already sitting down.' },
  ], 14, 1)) === 0;
  if (wait) {
    c.say('c5_wait');
    c.update(o2, { title: 'Hold the open gate: six are coming', detail: 'Keep the road between the gate and the bus clear until all six are in', progress: 0, markers: [[gx, bus.y, gz]] });
    siege.pause = true;
    yield* runners(c, o2, bus);
    siege.pause = false;
    w.shared.rescued.push('six');
    c.say('c5_in');
  } else c.say('c5_go');
  bus.hold = false;
  c.update(o2, { title: 'Escort the bus out of the main gate', detail: 'Stay with it', progress: bus.s / bus.length, markers: [[bus.x, bus.y + 1, bus.z]] });
  if (!c.flags.divya) lostNumber(c, gx + g.inward[0] * -7, gz + g.inward[1] * -7);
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
  c.spawn(c.dayTo(1.54, 38)); // and the sun comes up while the register is read
  c.mood('finale');
  yield* c.cutscene('finale', register(c));
  c.mood('none');
  if (MORNING_AFTER) yield* c.cutscene('after', theMorningAfter(c));
  w.events.emit('ending', { won: true, time: c.playTime, rescued: w.shared.rescued.length, notes: w.shared.notes.length, marks: w.players.map((p) => [p.id, p.headshots, p.downs]) });
  yield 3;
}

/** Six people on the campus road with everything behind them. */
function* runners(c: Ctx, o: Objective, bus: World['bus']): Gen {
  const w = c.w, start = c.pickOne(S.hostelRoad), kids: Survivor[] = [];
  const since = new Map<Survivor, number>();
  let t = 0, last = w.time, k = 0, hordeT = 0;
  const LEN = 62;
  c.spawn((function* (): Gen { yield 24; yield* overRoof(c, Math.round(5 * n(c)), 1.8); })());
  yield () => {
    const dt = w.time - last;
    last = w.time;
    t += dt;
    hordeT -= dt;
    if (hordeT <= 0 && c.hunters() < w.director.crowd(16)) { hordeT = 10; w.director.horde(Math.round(8 * n(c)), new THREE.Vector3(bus.x, bus.y, bus.z), { types: { walker: 6, runner: 5, spitter: 0.7, riot: 0.6, brute: 0.25 }, every: 0.35 }); }
    if (k < 6 && t > 4 + k * 8.5) {
      const s = w.addCivil('Student', k % 2 ? 'female' : 'male', { body: k % 2 ? 'female' : 'male', skin: '#a36a45', hair: '#161210', shirt: ['#3d6ea8', '#a33b32', '#2f6b52', '#d9b04a', '#5a4b7c', '#e8e4da'][k], pants: '#2b3a55', shoes: '#f2f2f2', seed: 110 + k }, [start[0] + (k % 3), terrainY(start[0], start[2]), start[2]], 0);
      w.walkCivil(s, [[bus.x + Math.sin(bus.yaw) * 5.6 + Math.cos(bus.yaw) * 1.9, bus.y, bus.z + Math.cos(bus.yaw) * 5.6 - Math.sin(bus.yaw) * 1.9]], 4.4, true);
      since.set(s, w.time);
      kids.push(s);
      k++;
    }
    for (let i = kids.length - 1; i >= 0; i--) if (!kids[i].route.length || w.time - since.get(kids[i])! > 45) { gone(c, kids[i]); kids.splice(i, 1); }
    c.update(o, { progress: Math.min(1, t / LEN), count: [k - kids.length, 6] });
    return t >= LEN && !kids.length && k >= 6;
  };
  c.update(o, { count: undefined });
}

/** Whoever was left outside the gate is still there, saying her number. */
function lostNumber(c: Ctx, x: number, z: number): void {
  const w = c.w, y = terrainY(x, z), q = w.spawnAt('walker', x, y, z, { dormant: true, act: 'idle', area: 'divya' });
  q.stays = true;
  c.spawn((function* (): Gen { yield () => !!c.near([q.pos.x, q.pos.y, q.pos.z], 16, 4) || w.bus.s / w.bus.length > 0.8; c.shout('dv_lost'); c.say('dv_know'); })());
}

export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'No ID, No Entry', sub: '5:48 PM · Main gate', start: P.spawn, run: noEntry },
  { n: 2, title: 'Load Shedding', sub: '7:20 PM · No power', start: P.lounge, run: loadShedding },
  { n: 3, title: 'Open Electives', sub: '9:05 PM · The whole campus', start: P.lounge, run: electives },
  { n: 4, title: 'The Last Bell', sub: '1:30 AM · The Quad', start: P.lounge, run: finalBell },
  { n: 5, title: 'Attendance', sub: '5:10 AM · Bus bay', start: P.quadIn, run: attendance },
];
void orrPoint;
