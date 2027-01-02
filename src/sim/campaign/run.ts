import * as THREE from 'three';
import type { Survivor, ZombieType } from '../actors';
import type { Objective, Thing, V3 } from '../shared';
import type { ThingHandler, World } from '../World';
import { sceneLength, SCENES } from './scenes';
import { slotDef } from '../progress';
import { lineSeconds, SCRIPT } from './script';

/**
 * Chapters are generator functions run on the host: they read like a script. What a step may yield:
 *   nothing → next tick, a number → that many seconds, a function → until it returns true, a generator → run it.
 */
export type Step = void | number | (() => boolean) | Gen;
export type Gen = Generator<Step, any, unknown>;

class Task {
  private stack: Gen[];
  private wait = 0;
  private until: (() => boolean) | null = null;
  done = false;
  constructor(g: Gen) { this.stack = [g]; }
  tick(dt: number): boolean {
    if (this.done) return true;
    if (this.wait > 0) { this.wait -= dt; if (this.wait > 0) return false; }
    if (this.until) { if (!this.until()) return false; this.until = null; }
    // run on until something has to be waited for (bounded, so a script bug can't hang the game)
    for (let n = 0; n < 64; n++) {
      const top = this.stack[this.stack.length - 1];
      if (!top) { this.done = true; return true; }
      const r = top.next();
      if (r.done) { this.stack.pop(); continue; }
      const v = r.value;
      if (v === undefined) return false;
      if (typeof v === 'number') { this.wait = v; return false; }
      if (typeof v === 'function') { if (v()) continue; this.until = v; return false; }
      this.stack.push(v as Gen);
    }
    return false;
  }
}

export interface VoDurations { [id: string]: number }

/** What chapters use to talk to the world. */
export class Ctx {
  private bg: Task[] = [];
  private voiceQ: string[] = [];
  private voiceT = 0;
  durations: VoDurations = {};
  /** facts that persist between chapters (saved at checkpoints) */
  flags: Record<string, number> = {};

  constructor(public w: World) {}

  /** seconds this run has taken, all evenings together */
  playTime = 0;
  /** set by the campaign: writes the checkpoint */
  onSave: ((at?: V3) => void) | null = null;
  /** A point inside a chapter a run can go back to: `mid_<id>` stays set until the chapter is over. */
  mark(id: string, at?: V3): void {
    if (this.flags[`mid_${id}`]) return;
    this.flags[`mid_${id}`] = 1;
    this.onSave?.(at);
    this.tip('Progress saved');
  }
  marked(id: string): boolean { return !!this.flags[`mid_${id}`]; }

  tick(dt: number): void {
    this.voiceT -= dt;
    if (this.voiceT <= 0 && this.voiceQ.length) {
      const id = this.voiceQ.shift()!;
      this.voiceT = lineSeconds(id, this.durations[id]) + 0.35;
      this.w.events.emit('voice', { id });
    }
    for (let i = this.bg.length - 1; i >= 0; i--) if (this.bg[i].tick(dt)) this.bg.splice(i, 1);
  }
  reset(): void { this.bg.length = 0; this.voiceQ.length = 0; this.voiceT = 0; }

  // ---- time
  /** Run beside the main script (ambient events, trackers). */
  spawn(g: Gen): Task { const t = new Task(g); this.bg.push(t); return t; }
  *all(...gs: Gen[]): Gen { const ts = gs.map((g) => new Task(g)); let last = this.w.time; yield () => { const dt = this.w.time - last; last = this.w.time; let ok = true; for (const t of ts) if (!t.tick(dt)) ok = false; return ok; }; }

  // ---- voice
  /** Queue lines without waiting. */
  say(...ids: string[]): void { for (const id of ids) if (SCRIPT[id]) this.voiceQ.push(id); }
  /** Queue lines and wait until the last has been spoken. */
  *speak(...ids: string[]): Gen { this.say(...ids); yield () => !this.voiceQ.length && this.voiceT <= 0; }
  /** Nobody is talking or about to. */
  /** a scene that needs the room to itself is on: no small talk, no new errands */
  engaged = false;
  get silent(): boolean { return !this.voiceQ.length && this.voiceT <= 0; }
  /** Cut to a line now. */
  shout(id: string): void { this.voiceQ.unshift(id); this.voiceT = Math.min(this.voiceT, 0.05); }
  // ---- cutscenes and choices
  /** In a scene that plays to a script: cut to this shot. */
  cue(id: string): void { const s = this.w.shared.scene; if (s && s.cue?.[0] !== id) { s.cue = [id, this.w.time]; this.w.touch(); } }
  /** Play a cutscene and wait for its end (or until everyone skips it). With `script`, the last shot lasts until that is done. */
  *cutscene(id: string, script?: Gen): Gen {
    const w = this.w, def = SCENES[id];
    if (!def || w.opts.noScenes) { if (def) for (const [, l] of def.lines) if (def.live) this.voiceQ.push(l); if (script) yield script; return; }
    const t0 = w.time, len = sceneLength(id), lines = [...def.lines];
    this.voiceQ.length = 0; this.voiceT = 0;
    w.shared.scene = { id, t0, live: !!def.live, skips: [] };
    w.touch();
    const task = script ? new Task(script) : null;
    let last = w.time;
    yield () => {
      const t = w.time - t0;
      if (task) { task.tick(w.time - last); last = w.time; }
      while (lines.length && lines[0][0] <= t) w.events.emit('voice', { id: lines.shift()![1] });
      return task ? task.done || w.sceneSkipped() : t >= len || w.sceneSkipped();
    };
    w.shared.scene = null;
    w.touch();
  }
  /** Put a decision to the players; returns the option (majority, then the host's vote, then `def` when nobody chose). */
  *choose(id: string, title: string, options: { label: string; text: string }[], secs = 16, def = 0): Generator<Step, number, unknown> {
    const w = this.w, ch = { id, title, options, votes: {} as Record<string, number>, t0: w.time, until: w.time + secs };
    w.shared.choice = ch;
    w.touch();
    yield () => w.time >= ch.until || w.players.filter((p) => p.alive).every((p) => ch.votes[p.id] !== undefined);
    const tally = options.map((_, i) => Object.values(ch.votes).filter((v) => v === i).length), top = Math.max(...tally);
    const lead = tally.map((n, i) => (n === top ? i : -1)).filter((i) => i >= 0), mine = w.player ? ch.votes[w.player.id] : undefined;
    const r = !top ? def : lead.length === 1 ? lead[0] : mine !== undefined && lead.includes(mine) ? mine : lead[0];
    w.shared.choice = null;
    w.shared.choices[id] = r;
    this.flags[`ch_${id}`] = r + 1;
    w.touch();
    return r;
  }
  /** What was decided earlier (saved with the checkpoint); -1 when it never came up. */
  chose(id: string): number { return (this.flags[`ch_${id}`] ?? 0) - 1; }
  tip(text: string): void { this.w.events.emit('message', { text, kind: 'info' }); }
  warn(text: string): void { this.w.events.emit('message', { text, kind: 'warn' }); }

  // ---- objectives
  objective(o: Objective): Objective {
    this.w.shared.objectives.push(o);
    this.w.events.emit('objective', { id: o.id, title: o.title, state: 'new' });
    this.w.touch();
    return o;
  }
  update(o: Objective, p: Partial<Objective>): void { Object.assign(o, p); this.w.touch(); }
  /**
   * Keeps the goal's markers on things that come, go or walk about (`at` is asked twice a second), until the goal is done or gets
   * other markers by hand. Every goal has a marker at all times: "find it" without a place on the map only loses people.
   */
  track(o: Objective, at: () => V3[], p: Partial<Objective> = {}): void {
    const c = this;
    let mine = at();
    this.update(o, { ...p, markers: mine });
    this.spawn((function* () {
      while (!o.done && o.markers === mine) {
        yield 0.5;
        if (o.done || o.markers !== mine) return;
        const next = at();
        if (next.length !== mine.length || next.some((q, i) => Math.hypot(q[0] - mine[i][0], q[1] - mine[i][1], q[2] - mine[i][2]) > 0.7)) { mine = next; c.update(o, { markers: mine }); }
      }
    })());
  }
  /** Ticks a step off (or back on); steps that lie somewhere take their marker with them. */
  check(o: Objective, i: number, done = true): void {
    if (!o.steps?.[i] || !!o.steps[i].done === done) return;
    o.steps[i].done = done;
    this.marks(o);
  }
  /** The goal's markers are the steps still to do. */
  marks(o: Objective, p: Partial<Objective> = {}): void {
    Object.assign(o, p);
    if (o.steps?.some((s) => s.at)) o.markers = o.steps.filter((s) => s.at && !s.done).map((s) => s.at!);
    this.w.touch();
  }
  /** Where things lie that are still there to be taken. */
  lying(...ids: string[]): V3[] { return ids.map((id) => this.w.shared.things[id]).filter((t) => t && t.state === 'ready').map((t) => t.pos); }
  /** Take it off the list without ceremony. */
  drop(o: Objective): void { this.w.shared.objectives = this.w.shared.objectives.filter((q) => q !== o); this.w.touch(); }
  finish(o: Objective, points = 0): void {
    if (o.done) return;
    o.done = true;
    o.markers = [];
    o.until = undefined;
    o.progress = undefined;
    o.steps = undefined;
    o.hint = undefined;
    this.w.events.emit('objective', { id: o.id, title: o.title, state: 'done' });
    if (points) for (const p of this.w.players) this.w.addPoints(p, points, 'Objective');
    this.w.touch();
    const w = this.w;
    this.spawn((function* () { yield 6; w.shared.objectives = w.shared.objectives.filter((q) => q !== o); w.touch(); })());
  }

  // ---- things
  thing(t: Partial<Thing> & Pick<Thing, 'id' | 'pos'>, fn?: ThingHandler): Thing { return this.w.addThing(t, fn); }
  setState(id: string, state: Thing['state'], p = 0): void { const t = this.w.shared.things[id]; if (t) { t.state = state; t.p = p; this.w.touch(); } }
  /** Something to pick up or use once; the generator ends when somebody has. */
  *use(t: Partial<Thing> & Pick<Thing, 'id' | 'pos'>, after: 'remove' | 'done' = 'done'): Gen {
    let used: Survivor | null = null;
    this.thing(t, (p) => { used = p; });
    yield () => used !== null;
    if (after === 'remove') this.w.removeThing(t.id);
    else { const th = this.w.shared.things[t.id]; if (th) { th.state = 'done'; th.label = ''; th.marker = false; th.glow = false; this.w.touch(); } }
    return used;
  }

  // ---- people and places
  near(pos: V3, r: number, dy = 2): Survivor | undefined {
    return this.w.players.find((p) => p.active && Math.hypot(p.pos.x - pos[0], p.pos.z - pos[2]) < r && Math.abs(p.pos.y - pos[1]) < dy);
  }
  /** Everyone still standing is within r. */
  together(pos: V3, r: number, dy = 2.5): boolean {
    const a = this.w.players.filter((p) => p.active);
    return a.length > 0 && a.every((p) => Math.hypot(p.pos.x - pos[0], p.pos.z - pos[2]) < r && Math.abs(p.pos.y - pos[1]) < dy);
  }
  goto(o: Objective, pos: V3, r = 5): () => boolean { this.update(o, { markers: [pos] }); return () => !!this.near(pos, r); }
  hunters(): number { return this.w.director.hunters(); }

  // ---- fights
  /**
   * Hold a place for `seconds`: hordes keep coming at `perWave` infected every `gap` seconds; the clock only runs while
   * someone is within `r` of it. `beat` fires once per second with the share done. `faults`: at a share of the way the
   * machine stops, and the clock with it, until somebody goes to it and sets it right. Every wave is a little bigger and
   * faster than the one before; `last` comes on top when three quarters are done.
   */
  *hold(o: Objective, at: V3, seconds: number, h: { /** what to do meanwhile */ tip?: string; r: number; perWave: number; gap: number; types?: Partial<Record<ZombieType, number>>; beat?: (f: number) => void; faults?: Fault[]; last?: ZombieType[] }): Gen {
    const w = this.w, c = new THREE.Vector3(...at), faults = [...(h.faults ?? [])];
    let t = 0, waveT = 1, last = w.time, beat = 0, k = 0, fault: Fault | null = null, big = h.last;
    const n = w.players.length;
    w.shared.music = 'horde';
    yield () => {
      const dt = w.time - last;
      last = w.time;
      const present = !!this.near(at, h.r, 3.2);
      if (present && !fault) t += dt;
      if (faults.length && t >= faults[0].at * seconds) {
        const q = fault = faults.shift()!, th = w.shared.things[q.id];
        this.thing({ ...th, state: 'ready', label: q.label, hold: q.hold, marker: true, glow: true }, () => {
          fault = null;
          Object.assign(w.shared.things[q.id], { state: 'busy', label: '', marker: false, glow: false });
          for (const p of w.players) w.addPoints(p, 100, 'Running again');
          if (q.after) this.say(q.after);
          beat = 1;
          w.touch();
          return true;
        });
        this.warn(q.title);
        this.shout(q.say);
        beat = 1;
      }
      waveT -= dt;
      if (waveT <= 0 && this.hunters() < w.director.crowd(26)) {
        waveT = h.gap;
        const types = { ...h.types, runner: (h.types?.runner ?? 0) + Math.min(k, 6) * 0.8 };
        w.director.horde(Math.round(h.perWave * (1 + 0.12 * Math.min(k, 6)) * (0.55 + 0.45 * n) * w.opts.difficulty), c, { types, every: 0.4 });
        k++;
      }
      if (big && t > seconds * 0.74) { for (const type of big) w.director.horde(1, c, { types: { [type]: 1 } }); big = undefined; }
      beat += dt;
      if (beat >= 0.5) {
        beat = 0;
        const f = Math.min(1, t / seconds);
        this.update(o, { progress: f, detail: fault ? fault.title : h.tip ?? 'Stay close until the bar is full',
          hint: fault ? { id: 'fault', title: fault.title.split(':')[0], text: `Go to the marker and hold [E]: ${fault.label.toLowerCase()}`, tone: 'danger' } : present ? undefined : { id: 'away', title: 'Too far away', text: 'The bar only fills while somebody stands close. Go back to the marker', tone: 'danger' } });
        if (!fault) h.beat?.(f);
      }
      return t >= seconds;
    };
    w.director.clearHordes();
    // the noise has stopped: most of those still on their way lose the trail
    for (const z of w.zombies) if (z.alive && !z.dormant && !z.mantle && Math.hypot(z.pos.x - at[0], z.pos.z - at[2]) > 9 && w.rand() < 0.65) w.loseInterest(z);
    for (const p of w.players) if (p.alive && p.downed) w.revive(p, 0);
  }

  /** People who are out come back when something is achieved; the squad catches up. */
  regroup(): void {
    for (const s of this.w.survivors) {
      if (s.alive && s.downed) this.w.revive(s, 0);
      else if (!s.alive) this.w.respawnPlayer(s);
    }
  }
  mood(m: World['shared']['music']): void { if (this.w.shared.music !== m) { this.w.shared.music = m; this.w.touch(); } }

  /** Ease the clock to a time of day over some seconds. */
  *dayTo(t: number, seconds: number): Gen {
    const w = this.w, from = w.timeOfDay, t0 = w.time;
    yield () => { const f = Math.min(1, (w.time - t0) / seconds); w.timeOfDay = from + (t - from) * f; return f >= 1; };
  }
  *weatherTo(fog: number, rain: number, seconds: number): Gen {
    const w = this.w, f0 = w.env.fog, r0 = w.env.rain, t0 = w.time;
    yield () => { const f = Math.min(1, (w.time - t0) / seconds); w.env.fog = f0 + (fog - f0) * f; w.env.rain = r0 + (rain - r0) * f; return f >= 1; };
  }
  pickOne<T>(a: T[]): T { return a[Math.floor(this.w.rand() * a.length)]; }
  shuffle<T>(a: T[]): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(this.w.rand() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
}

/** A machine that stops part way through a hold: what the warning says, what the prompt says, who says what. */
export interface Fault { at: number; id: string; title: string; label: string; hold: number; say: string; after?: string }
export interface Chapter { n: number; title: string; sub: string; start: V3; run: (c: Ctx) => Gen; setup?: (c: Ctx) => void }

/** What one player has on them and has done. */
export interface Kit {
  points: number;
  score: number;
  kills: number;
  /** (missing in saves from before 2.0) */
  headshots?: number;
  downs?: number;
  scrap: number;
  perks: Survivor['perks'];
  weapons: Survivor['weapons'];
  grenades: number;
  molotovs: number;
  cans?: number;
  heals: number;
  selfRevive: boolean;
  vest?: number;
}

/** Where a run can go on from. The kit is the host's own; `team`: everybody else's, by name, also of those who were not there last time. */
export interface Checkpoint extends Kit {
  chapter: number;
  flags: Record<string, number>;
  team?: (Kit & { name: string })[];
  rescued: string[];
  notes: string[];
  time: number;
  difficulty?: string;
  /** where the team stands when a run goes on from the middle of a chapter */
  at?: V3;
}

/** Runs the chapters one after another; the host's World ticks it. */
export class Campaign {
  readonly ctx: Ctx;
  private main: Task | null = null;
  private index = -1;
  get chapter(): number { return this.index; }
  playTime = 0;
  onCheckpoint: ((c: Checkpoint) => void) | null = null;
  onEnd: (() => void) | null = null;
  /** co-op: what those had who are not here (any more) */
  private away: (Kit & { name: string })[] = [];

  constructor(private w: World, private chapters: Chapter[], private world: (c: Ctx) => void) { this.ctx = new Ctx(w); this.ctx.onSave = (at) => this.save(at); }

  /** Start at a chapter (0-based), optionally from a saved state. */
  start(i: number, save?: Checkpoint): void {
    if (save) {
      this.ctx.flags = { ...save.flags };
      this.playTime = save.time;
      this.w.shared.rescued = [...save.rescued];
      this.w.shared.notes = [...save.notes];
      for (const [k, v] of Object.entries(save.flags)) if (k.startsWith('ch_') && v) this.w.shared.choices[k.slice(3)] = v - 1;
      this.away = [...(save.team ?? [])];
      for (const p of this.w.players) if (p === this.w.player) this.equip(p, save); else if (!this.welcome(p) && i > 0) this.fair(p, i);
    }
    if (!save && i > 0) this.catchUp(i);
    this.world(this.ctx);
    this.enter(i, true, save?.at);
  }

  private equip(p: Survivor, k: Kit): void {
    this.w.points.set(p.id, k.points); this.w.score.set(p.id, k.score);
    p.kills = k.kills; p.scrap = k.scrap; p.perks = [...k.perks];
    p.headshots = k.headshots ?? Math.round(k.kills * 0.3); p.downs = k.downs ?? 0; // (an old save does not know: an ordinary share)
    // never back into a fight with empty guns
    p.weapons = k.weapons.map((q) => { const d = slotDef(q); return d.kind === 'gun' ? { ...q, mag: d.mag, reserve: Math.max(q.reserve, Math.round(d.reserve * 0.45)) } : { ...q }; }); p.current = 0;
    p.grenades = k.grenades; p.molotovs = k.molotovs; p.cans = k.cans ?? 0; p.heals = k.heals; p.selfRevive = k.selfRevive; p.vest = k.vest ?? 0;
    if (p.perks.includes('dosa')) p.health = p.maxHealth = 150;
  }
  private kit(p: Survivor): Kit {
    const w = this.w;
    return {
      points: w.points.get(p.id) ?? 0, score: w.score.get(p.id) ?? 0, kills: p.kills, headshots: p.headshots, downs: p.downs, scrap: p.scrap,
      perks: [...p.perks], weapons: p.weapons.map((q) => ({ ...q })), grenades: p.grenades, molotovs: p.molotovs, cans: p.cans, heals: p.heals, selfRevive: p.selfRevive, vest: p.vest,
    };
  }
  /** Co-op: somebody who was here before (an earlier evening, or until their line broke) gets back what they had. */
  welcome(p: Survivor): boolean {
    const i = this.away.findIndex((k) => k.name === p.name); if (i < 0) return false;
    this.equip(p, this.away.splice(i, 1)[0]); return true;
  }
  /** Co-op: they have left; what they had waits for them. */
  farewell(p: Survivor): void { this.away.push({ name: p.name, ...this.kit(p) }); if (this.away.length > 20) this.away.shift(); }

  /** A later chapter picked from the menu: what the night would have left everybody with by then. */
  private catchUp(i: number): void {
    const f = this.ctx.flags;
    f.from = i; // (the grade sheet asks for less of somebody who was there for a part of the night)
    f.divya = 1;
    this.w.shared.rescued.push('divya', ...(i >= 3 ? ['irfan'] : [])); // whom nobody can meet any more; the others still knock
    if (i >= 2) f.power = 1;
    if (i >= 3) f.serum = f.driver = f.sirens = f.met = 1;
    for (const p of this.w.players) this.fair(p, i);
  }
  private fair(p: Survivor, i: number): void {
    const w = this.w;
    w.points.set(p.id, [0, 900, 1800, 3500, 4000][i] ?? 4000);
    p.scrap = [0, 2, 4, 9, 10][i] ?? 10;
    p.heals = Math.max(p.heals, i >= 3 ? 2 : 1);
    p.cans = i >= 2 ? 2 : 0;
    p.selfRevive = i >= 3;
    w.giveWeapon(p, i >= 2 ? 'smg' : 'shotgun');
    if (i >= 3) w.giveWeapon(p, 'rifle', 1);
  }

  private enter(i: number, place: boolean, at?: V3): void {
    const c = this.chapters[i], w = this.w, start = at ?? c.start;
    if (!place) for (const k of Object.keys(this.ctx.flags)) if (k.startsWith('mid_')) delete this.ctx.flags[k];
    this.index = i;
    w.shared.chapter = c.n;
    w.shared.chapterTitle = c.title;
    if (place) {
      let k = 0;
      for (const s of w.survivors) { const a = k * 2.4, r = k ? 1.6 : 0; s.pos.set(start[0] + Math.cos(a) * r, start[1], start[2] + Math.sin(a) * r); s.vel.set(0, 0, 0); s.teleportSeq++; s.snapshotPrev(); k++; }
    }
    w.rides.garage.chapter(c.n, this.ctx.flags);
    c.setup?.(this.ctx);
    w.events.emit('chapter', { n: c.n, title: c.title, sub: c.sub });
    w.touch();
    this.save(at);
    this.main = new Task(c.run(this.ctx));
  }

  private save(at?: V3): void {
    const w = this.w, p = w.player;
    if (!p) return;
    const team = [...w.players.filter((q) => q !== p).map((q) => ({ name: q.name, ...this.kit(q) })), ...this.away];
    this.onCheckpoint?.({
      ...this.kit(p), chapter: this.index, flags: { ...this.ctx.flags }, ...(team.length ? { team } : null),
      rescued: [...w.shared.rescued], notes: [...w.shared.notes], time: this.playTime, at,
    });
  }

  update(dt: number): void {
    if (this.w.state === 'gameover') return;
    this.ctx.playTime = this.playTime += dt;
    this.ctx.tick(dt);
    if (this.main?.tick(dt)) {
      this.main = null;
      if (this.index + 1 < this.chapters.length) { this.ctx.regroup(); this.enter(this.index + 1, false); }
      else this.onEnd?.();
    }
  }
}
