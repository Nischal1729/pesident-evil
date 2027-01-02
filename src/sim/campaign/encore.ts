import * as THREE from 'three';
import { GJB_OPERA as O, operaAt } from '../../world/layout';
import { CROWD_N, SCENE_BODY, type Survivor, type Zombie } from '../actors';
import type { Hint, Objective, V3 } from '../shared';
import type { World } from '../World';
import { wake } from '../enemies';
import type { Ctx, Gen } from './run';

/**
 * "Encore": the Opera House during the parents' evening that never ended. The parents sit in the rows and clap, always the same
 * applause, always as long; between two rounds they listen. Nasreen (lights) and Mr. Hegde (a parent) are shut in the control
 * room at the top. He reads out the prize list: whose child is called stands up, and is done waiting. The last name on it is
 * his own daughter's, and her mother sits in row H.
 *
 * Rules of the hall (sim/enemies.ts applaud, World.noise): while they clap they hear nothing at all; in between, running near
 * them and shots turn heads until somebody gets up.
 */

/** one round of applause (the length of the recording), and the quiet after it */
const CLAP = 11.4, QUIET = 9;
const F = O.floor, N = 0;
const at = (s: number, t: number, h: number): V3 => { const [x, z] = operaAt(s, t); return [x, F + h, z]; };
/** Seat line of a row, A = 0 … P = 15: how far from the stage, how high (world/gjb/opera.ts STALLS). */
const line = (r: number): [number, number] => (r < 9 ? [3.1 + 0.95 * r, 0.0945 * (r + 1)] : [13.85 + 0.95 * (r - 9), 0.85 + 0.16 * (r - 8)]);
/** Seat `i` of the 22 in the middle (0 at s = −6), or of the side block on side `e`, counted from the aisle. */
const mid = (r: number, i: number): V3 => at(-6.16 + (i + 0.5) * 0.56, ...line(r));
const side = (r: number, i: number, e: number): V3 => { const w = r < 9 ? 4.15 + 0.12 * r : 5.35, n = Math.floor((w + 0.02) / 0.56); return at(e * (8.25 + (w - n * 0.56) / 2 + (i + 0.5) * 0.56), ...line(r)); };

/** bodies by their place in the crowd list (render/GlbCharacters.ts CROWD): a parents' evening, not a lecture */
const BODY = { polo: 0, shirt: 3, denim: 4, staff: 5, office: 6, cardi: 9, blouse: 10, top: 11, teacher: 12 };
const MEN = [BODY.office, BODY.shirt, BODY.staff, BODY.polo, BODY.office, BODY.denim], WOMEN = [BODY.cardi, BODY.blouse, BODY.top];

/** The list: seat of the one who gets up for each name, line by line. */
const CALLED: { at: V3; body: number }[] = [
  { at: mid(2, 6), body: BODY.office }, { at: mid(4, 16), body: BODY.top },
  { at: side(3, 2, 1), body: BODY.staff }, { at: mid(1, 13), body: BODY.cardi },
  { at: mid(5, 3), body: BODY.shirt }, { at: side(2, 2, -1), body: BODY.blouse },
];
/** Vasantha Hegde, row H, on the aisle; the seat beside her is his. Nobody else in the hall is dressed like her (BODY.teacher) */
const HER = mid(7, 21), HIS = mid(7, 20);
/** where each of them speaks from (audio/speakers.ts) */
export const ENCORE_VOICES: Record<string, V3> = { ...Object.fromEntries(CALLED.map((q, i) => [`op_y${i + 1}`, q.at])), op_a2: HER };

export const ENCORE = {
  /** the lobbies at its sides, east and west: where one comes in from the Quad's corner */
  foyers: [[68.8, F, -3.5], [15.8, F, -6]] as V3[],
  /** in front of the lobbies, where the Quad's colonnades end */
  outside: [[62, F, -15.6], [15.6, F, -17.4]] as V3[],
  /** just inside both side doors, on the cross aisle */
  doors: [at(14.6, 12.2, 0.85), at(-14.6, 12.2, 0.85)],
  lectern: at(-7.3, -4.6, 1),
  clicker: at(-7.3, -3.9, 2.05),
  booth: at(0, 25.4, 9.9),
  /** the porch at the Quad's south end, where the speaker hangs */
  porch: at(0, O.entry - 3.5, 0),
  her: HER,
};
const DEAF: Hint = { id: 'clap', title: 'They are clapping', text: 'They hear nothing now: run, shoot, do what you have to', tone: 'good' };
const HUSH: Hint = { id: 'hush', title: 'It is quiet', text: 'Walk. Do not run and do not shoot until they clap again', tone: 'warn' };

export const L_NASREEN = { body: 'female' as const, skin: '#a36a45', hair: '#120e0c', shirt: '#23262b', pants: '#2b2f38', shoes: '#e8e8e8', accessory: '#2d59a8', seed: 57, marks: { glasses: true, age: 0.2 } };
export const L_HEGDE = { body: 'male' as const, skin: '#8d5a3b', hair: '#6a6660', shirt: '#dfe3e6', pants: '#4a4238', shoes: '#2a1f18', seed: 64, marks: { glasses: true, age: 0.95 } };

const nearFoyer = (c: Ctx, r: number, dy: number): boolean => ENCORE.foyers.some((f) => !!c.near(f, r, dy));
/** At one of the side doors: on the way in that is inside, on the way out it is outside (nobody has to find the exact line). */
const atDoor = (p: Survivor): boolean => p.alive && ENCORE.doors.some((d) => Math.hypot(p.pos.x - d[0], p.pos.z - d[2]) < 2.2 && Math.abs(p.pos.y - d[1]) < 2);
const inHall = (p: Survivor): boolean => { const s = p.pos.x - O.cx, t = p.pos.z - O.edge; return p.alive && Math.abs(s) < O.half && t > -13 && t < 22.6 && p.pos.y < F + 3; };

/** What goes on in the hall while the scene lasts. */
class House {
  sat: Zombie[] = [];
  named: Zombie[] = [];
  her: Zombie;
  private next: number;
  private want = false;
  over = false;
  woken = 0;
  constructor(private c: Ctx, private o: Objective) {
    const w = c.w;
    // whoever wandered about in here sits down with the others
    w.director.close('opera', 'opera_up');
    const put = (p: V3, b: number, kept = false): Zombie => {
      const q = w.spawnAt('walker', p[0], p[1], p[2], { dormant: true, act: 'seat', area: 'encore', yaw: N + (w.rand() - 0.5) * 0.12 });
      q.exam = true; q.kept = kept; q.variant = SCENE_BODY + b + CROWD_N * Math.floor(w.rand() * 6);
      this.sat.push(q);
      return q;
    };
    this.named = CALLED.map((q) => put(q.at, q.body));
    this.her = put(HER, BODY.teacher, true);
    const taken = [...CALLED.map((q) => q.at), HER, HIS], free = (p: V3): boolean => !taken.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.5);
    // families: two to four next to each other, more of them towards the front
    const many = Math.min(40, Math.round(w.opts.maxZombies * 0.55));
    for (let k = 0; this.sat.length < many + 7 && k < 90; k++) {
      const r = Math.floor(w.rand() ** 1.35 * 13), n = 1 + Math.floor(w.rand() * 3.4), m = w.rand() < 0.68, e = w.rand() < 0.5 ? 1 : -1, i0 = Math.floor(w.rand() * (m ? 22 - n : 7 - n));
      const block = Array.from({ length: n }, (_, j) => (m ? mid(r, i0 + j) : side(r, i0 + j, e)));
      if (!block.every(free)) continue;
      block.forEach((p, j) => { taken.push(p); const list = (j + k) % 2 ? WOMEN : MEN; put(p, list[Math.floor(w.rand() * list.length)]); });
    }
    this.next = w.time + 1.5;
    c.spawn(this.rounds());
    c.spawn(this.watch());
  }
  get clapping(): boolean { return this.c.w.time < this.c.w.applause[1]; }
  get awake(): number { return this.sat.filter((z) => z.alive && !z.dormant).length; }
  /** Somebody gets a prize: they clap at once. */
  clap(): void { this.want = true; }
  /** Applause, quiet, applause … */
  private *rounds(): Gen {
    const w = this.c.w, hall = new THREE.Vector3(...at(0, 8, 1));
    while (!this.over) {
      yield () => this.over || this.want || w.time >= this.next;
      if (this.over) break;
      this.want = false;
      w.applause = [w.time + 0.25, w.time + CLAP];
      w.events.emit('special', { id: 0, type: 'house', act: 'applause', position: hall });
      w.hush = false;
      this.hint(DEAF);
      yield () => this.over || !this.clapping;
      if (this.over) break;
      w.hush = true;
      this.hint(HUSH);
      this.next = w.time + QUIET;
    }
    w.applause = [-1, -1];
  }
  /** it only matters to those who can be heard */
  private hint(h: Hint): void { if (!this.o.done) this.c.update(this.o, { hint: h }); }
  /** The Proctor has no business in here; and Nasreen says what she sees. */
  private *watch(): Gen {
    const w = this.c.w;
    let told = 0, loud = 0;
    while (!this.over) {
      yield 0.4;
      if (w.boss.body) w.boss.driveOff(); else w.boss.wait(25);
      const n = this.awake;
      if (n > told + 2) { told = n + 4; this.c.shout(this.woken++ ? 'op_loud' : 'op_wake'); loud = w.time + 20; }
      else if (w.time > loud && !this.clapping && this.c.silent && this.sat.some((z) => z.alive && z.dormant && z.heed > 0.55)) { loud = w.time + 30; this.c.shout('op_loud'); }
    }
  }
  /** The name of the child of seat `i` is read: a parent stands, those around forget what they heard. */
  call(i: number): boolean {
    const z = this.named[i];
    for (const q of this.sat) if (q.dormant) q.heed = 0;
    if (!z.alive || !z.dormant) return false;
    z.called = true;
    return true;
  }
  close(): void { this.over = true; this.c.w.hush = false; this.c.w.applause = [-1, -1]; }
}

export function* encore(c: Ctx): Gen {
  const w = c.w, squad = w.survivors.some((s) => s.kind === 'npc' && !s.civil && s.alive);
  yield () => c.silent && c.hunters() < 5;
  const o = c.objective({ id: 'encore', title: 'Encore: somebody is alive in the Opera House', detail: 'In through the lobby on either side of it, round the south corners of the Quad', markers: ENCORE.foyers });
  c.say('op_call', 'op_call2');
  if (squad) c.say('op_sq');
  yield () => nearFoyer(c, 46, 5);
  const house = new House(c, o);
  c.engaged = true;
  w.director.running = false;
  yield () => nearFoyer(c, 15, 3) || w.players.some(inHall);
  c.mood('tension');
  w.director.clearHordes();
  for (const z of w.zombies) if (z.alive && !z.dormant && z.type !== 'proctor' && !w.players.some((p) => p.pos.distanceTo(z.pos) < 12)) w.loseInterest(z);
  c.say('op_stop', 'op_deaf', 'op_who');
  c.update(o, { title: 'Encore: cross the hall to the stage', detail: 'Wait at a side door. Go when they clap', markers: ENCORE.doors });
  yield () => w.players.some((p) => inHall(p) || atDoor(p));
  c.update(o, { title: 'Encore: go up on the stage', detail: 'There is a lectern on the left', markers: [ENCORE.lectern] });
  yield () => !!c.near(ENCORE.lectern, 7, 2.5);

  // ---------------------------------------------------------------- the prize list
  c.say('op_slide', 'op_list', 'op_why');
  c.update(o, { title: 'Encore: show the prize list', detail: 'Mr. Hegde reads the names from the control room', count: [0, 3], ordered: true, markers: [ENCORE.clicker],
    steps: [{ text: 'Press for the next slide when it is quiet' }, { text: 'Shoot while they clap, not before' }, { text: 'Three slides, two names on each' }] });
  let pressed = false;
  const th = w.addThing({ id: 'op_clicker', prop: 'clicker', pos: ENCORE.clicker, yaw: 0, label: '', hold: 1, r: 2.1, marker: false }, () => { pressed = true; return true; });
  const ready = (on: boolean): void => { Object.assign(th, { state: on ? 'ready' : 'busy', label: on ? 'Next slide' : '', marker: on }); w.touch(); };
  const quiet = (): boolean => !house.clapping;
  for (let k = 0; k < 3; k++) {
    yield () => c.silent && quiet();
    pressed = false;
    ready(true);
    yield () => pressed;
    ready(false);
    w.shared.slide = k + 1;
    w.touch();
    for (let j = 0; j < 2; j++) {
      const i = k * 2 + j;
      if (j) yield () => quiet() && c.silent;
      yield 0.7;
      yield* c.speak(`op_n${i + 1}`);
      const up = house.call(i);
      yield 0.5;
      if (up) c.say(`op_y${i + 1}`);
      yield 0.8;
      house.clap();
      yield 1.2;
      if (i === 0 && up) c.say('op_up');
      if (j) { // the noise brings others in from the foyers
        if (!k) c.say('op_doors');
        w.director.horde(Math.round((4 + 2 * k) * (0.55 + 0.45 * w.players.length) * w.opts.difficulty), new THREE.Vector3(...ENCORE.lectern), { every: 0.7, types: { walker: 8, runner: 1.5 + k } });
      }
    }
    c.update(o, { count: [k + 1, 3] });
    for (const p of w.players) w.addPoints(p, 150, 'Prize giving');
  }
  const t0 = w.time;
  c.update(o, { title: 'Encore: keep the latecomers away', detail: 'Shoot while they clap', count: undefined, steps: undefined, ordered: undefined, markers: [ENCORE.lectern] });
  yield () => (c.hunters() === 0 && w.director.hordeLeft === 0 && w.time > t0 + 6) || w.time > t0 + 75;
  w.director.clearHordes();

  // ---------------------------------------------------------------- the last name
  c.update(o, { title: 'Encore: one name is left', detail: undefined });
  yield () => c.silent && quiet();
  c.mood('none');
  yield* c.speak('op_last');
  house.clap();
  yield* c.speak('op_last2', 'op_last3', 'op_last4');
  const r = yield* c.choose('encore', "One name is left on the list: Mr. Hegde's daughter", [
    { label: 'Let him read it', text: 'Her mother hears the name. He stays with her' },
    { label: 'Get him out first', text: 'He lives. Nobody ever calls row H' },
  ], 18);
  w.removeThing('op_clicker');
  for (const z of w.zombies) if (z.alive && !z.dormant && z.type !== 'proctor') w.loseInterest(z);
  if (r === 0) yield* stays(c, o, house); else yield* leaves(c, o, house);
  house.close();
  c.engaged = false;
  w.shared.rescued.push('nasreen');
  c.finish(o, r === 0 ? 700 : 500);
  for (const p of w.players) w.addPoints(p, 600, r === 0 ? 'Nobody got up' : 'Both out alive');
  w.director.running = true;
  w.director.relax(40);
  w.touch();
}

/** He reads it. Nobody in the hall wants anything any more. */
function* stays(c: Ctx, o: Objective, house: House): Gen {
  const w = c.w;
  house.close();
  w.hush = true;
  for (const z of house.sat) if (z.dormant) { z.heed = 0; z.kept = true; }
  c.update(o, { hint: undefined, markers: [], detail: undefined, title: 'Encore: the last name' });
  let him: Survivor | null = null;
  yield* c.cutscene('encore', (function* (): Gen {
    c.cue('led');
    yield 1;
    w.shared.slide = 4; w.touch();
    yield 1.4;
    c.cue('booth');
    yield* c.speak('op_a1');
    c.cue('her');
    yield 0.9;
    house.her.called = true;
    yield 2.4;
    yield* c.speak('op_a2');
    yield 0.6;
    c.cue('booth2');
    yield 0.4;
    yield* c.speak('op_a3');
    c.cue('aisle');
    him = w.addCivil('Mr. Hegde', 'male', L_HEGDE, at(7.2, 17.4, 1.5), N);
    w.walkCivil(him, [at(7.2, 13, 0.85), at(7.1, 9.5, 0.76)], 1.15);
    yield 2.2;
    yield* c.speak('op_a4');
    yield () => him!.route.length === 0 || !w.shared.scene;
    c.cue('two');
    house.her.called = false;
    const [x, y, z] = HIS;
    him.route = []; him.pos.set(x, y, z); him.snapshotPrev(); him.yaw = N; him.anim.aiming = true; // (sits)
    yield 2.2;
    yield* c.speak('op_a5');
    yield 2.4;
  })());
  // skipped or not, this is how it ends
  w.shared.slide = 4;
  house.her.called = false;
  if (!him) him = w.addCivil('Mr. Hegde', 'male', L_HEGDE, HIS, N);
  him.route = []; him.pos.set(...HIS); him.snapshotPrev(); him.yaw = N; him.anim.aiming = true;
  w.hush = false;
  c.mood('explore');
  c.say('op_stay');
  c.tip('Nasreen stays at the lights. In the Quad she will play the applause over the porch when it gets crowded: they all go and look');
  sitOn(c, house.sat, him);
}

/** They go on sitting there, harmless, for as long as anybody is about. */
function sitOn(c: Ctx, sat: Zombie[], him: Survivor | null): void {
  const w = c.w;
  c.spawn((function* (): Gen {
    yield 30;
    const mid0 = at(0, 9, 0);
    yield () => !c.near(mid0, 80, 30);
    for (const q of sat) if (q.alive && q.dormant) { const i = w.zombies.indexOf(q); if (i >= 0) w.zombies.splice(i, 1); }
    if (him) w.removeCivil(him);
  })());
}

/** He comes along. The list ends before row H, and now they want to know why. */
function* leaves(c: Ctx, o: Objective, house: House): Gen {
  const w = c.w, top = at(-7.2, 27.2, 9.9);
  w.shared.slide = 5;
  w.touch();
  yield* c.speak('op_b1');
  const she = w.addCivil('Nasreen', 'female', L_NASREEN, top, 0), he = w.addCivil('Mr. Hegde', 'male', L_HEGDE, [top[0] + 0.9, top[1], top[2] + 0.4], 0);
  w.walkCivil(she, [ENCORE.foyers[0], [62.5, F, -15]], 2.6, true);
  w.walkCivil(he, [[69.6, F, -1.5], [63.5, F, -16.5]], 2.5, true);
  house.close();
  w.hush = true;
  c.update(o, { title: 'Encore: get out of the hall', detail: 'They come down the stairs to the lobby on the east side. Meet them there', hint: undefined, markers: ENCORE.doors });
  c.say('op_b2', 'op_b3');
  yield 2.2;
  // row by row, from the back: the stage has a head start
  house.her.kept = false;
  const rows = house.sat.filter((z) => z.alive && z.dormant).sort((a, b) => a.pos.z - b.pos.z), woke = w.time;
  rows.forEach((z, i) => wake(w, z, 1 + (i / rows.length) * 11 + w.rand() * 1.5));
  w.hush = false;
  c.mood('horde');
  c.shout('op_wake');
  yield () => !w.players.some((p) => inHall(p) && !atDoor(p)) || w.time > woke + 75;
  c.update(o, { title: 'Encore: bring them out through the lobby', detail: 'To the Quad', markers: ENCORE.outside });
  const out = (p: Survivor): boolean => p.pos.z < O.edge + O.entry - 1.5;
  yield () => (w.players.filter((p) => p.active).every(out) && w.players.some((p) => p.active)) || w.time > woke + 90;
  { // on whichever side the squad came out, they are with them
    const all = w.players.filter((p) => p.active), e = all.length && all.reduce((a, p) => a + p.pos.x, 0) / all.length < O.cx ? 1 : 0, [x, , z] = ENCORE.outside[e];
    for (const s of [she, he]) { s.pos.set(x + (s === he ? 1.2 : 0), F, z); s.route = []; s.snapshotPrev(); }
  }
  c.say('op_b4');
  // the doors fall shut behind them: some are out, the others go on looking for the one who owes them a name
  const near = w.zombies.filter((z) => z.alive && !z.dormant && z.area === 'encore').sort((a, b) => a.pos.distanceTo(she.pos) - b.pos.distanceTo(she.pos));
  near.forEach((z, i) => { if (i >= 9 + 3 * w.players.length || !out(z as unknown as Survivor)) { const k = w.zombies.indexOf(z); if (k >= 0) w.zombies.splice(k, 1); } });
  w.walkCivil(she, [[37, F, -52], [37, F, -88]], 2.8, true);
  w.walkCivil(he, [[38.4, F, -52], [38.4, F, -88]], 2.7, true);
  yield () => c.hunters() < 2 || w.time > woke + 170;
  w.shared.rescued.push('hegde');
  c.mood('explore');
  c.tip('Mr. Hegde is out. The doors of the Opera House will not hold those parents for ever');
  c.spawn((function* (): Gen { yield () => !c.near([she.pos.x, she.pos.y, she.pos.z], 40, 30) || she.route.length === 0; yield 4; w.removeCivil(she); w.removeCivil(he); })());
}

/** What became of the Opera House, in the fight on the Quad right in front of it (chapters.ts finalBell). */
export function* encoreQuad(c: Ctx, over: () => boolean): Gen {
  const w = c.w, r = c.chose('encore');
  if (r < 0) return;
  w.director.close('opera', 'opera_up');
  yield 22;
  yield () => over() || c.silent;
  if (over()) return;
  const door = new THREE.Vector3(...ENCORE.porch);
  if (r === 1) {
    c.say('op_quad_full');
    w.director.horde(Math.round(9 * (0.6 + 0.4 * w.players.length) * w.opts.difficulty), door, { every: 0.9, types: { walker: 1 }, max: w.boss.crowd(16) });
    return;
  }
  c.say('op_quad_calm');
  for (let k = 0; !over(); k++) {
    yield 32;
    yield () => over() || (c.silent && !w.boss.kneeling && c.hunters() > 7);
    if (over()) return;
    c.say(k ? 'op_clap2' : 'op_clap1');
    yield 1.6;
    w.tricks.add('applause', door.x, door.y, door.z, 75, CLAP);
    yield 45;
  }
}
