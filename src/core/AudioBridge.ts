import * as THREE from 'three';
import { AudioManager, type PlayOptions, type P3, type SoundName } from '../audio/AudioManager';
import { BarkPicker } from '../audio/barks';
import { Crowd, throatOf, underfoot } from '../audio/crowd';
import { Place } from '../audio/place';
import { Radio } from '../audio/radio';
import { RideSound } from '../audio/rides';
import { Score } from '../audio/score';
import { situationOf, stageOf } from '../audio/situation';
import { lineOptions } from '../audio/speakers';
import { Sustain } from '../audio/sustain';
import { mouth } from '../audio/voices';
import { CAMPAIGN_SPOTS as SPOTS } from '../sim/campaign/spots';
import { DOORS } from '../sim/doors';
import { CABIN, LIFT } from '../sim/lift';
import { BE_LIFT, bePt } from '../world/layout';
import type { World } from '../sim/World';
import type { GameEvents } from './Events';

const GUNS: Record<string, SoundName> = { pistol: 'pistol', revolver: 'revolver', smg: 'smg', rifle: 'rifle', shotgun: 'shotgun', lmg: 'lmg', crossbow: 'crossbow', arcgun: 'arcgun' };
const SURFACE: Record<string, SoundName> = { concrete: 'hit_concrete', metal: 'hit_metal', wood: 'hit_wood', ground: 'hit_dirt', flesh: 'hit_flesh' };
/** what a used thing sounds like, by its prop; anything else is a small rummage */
const USED: Record<string, SoundName[]> = {
  supply_drop: ['wood', 'gear'], door_barricade: ['wood', 'hammer'], av_desk: ['breaker', 'ui_click'], workbench: ['toolbox'], siren: ['breaker'], sample_case: ['latch', 'steel'], note: ['paper'], medkit: ['medkit'],
  lost_found: ['toolbox', 'cloth'], id_card: ['keyring'], heal: ['bandage'], generator: ['pour', 'gen_start'], fuel_can: ['pour'], centrifuge: ['latch', 'breaker'], bus_toolbox: ['toolbox', 'steel'], breaker: ['breaker'],
  booth_door: ['door_metal'], bell: [], battery: ['steel', 'breaker'], ammo_box: ['ammo', 'latch'], petrol_drum: ['pour'], plug_box: ['toolbox'], helmet_key: ['keyring'],
};
const up = (p: P3, h: number): P3 => ({ x: p.x, y: p.y + h, z: p.z });

/** Maps gameplay events to sounds, and keeps the place, the bodies and the music going. */
export class AudioBridge {
  audio = new AudioManager();
  ready = false;
  /** lengths of the recorded lines (seconds), filled in when their manifest has loaded: the HUD and the script pace themselves with it */
  voDurations: Record<string, number> = {};
  place = new Place(this.audio);
  score = new Score(this.audio);
  radio = new Radio(this.audio, this.score.lib);
  private crowd = new Crowd(this.audio);
  private sustain = new Sustain(this.audio);
  readonly rides = new RideSound(this.audio);
  private manifest = this.audio.voices2.load(this.voDurations);
  private barks = new BarkPicker((id) => this.audio.voices2.has(id));
  private times = new Map<string, number>();
  private gas: { at: P3; until: number }[] = [];
  private t = 0;
  private asking = false;
  private shut = new Map<string, boolean>();
  private starting: Promise<void> | null = null;
  /** how the game ended, until the next one starts */
  private end: 'credits' | 'death' | null = null;

  /** Must first be called in a click or key press. */
  init(onProgress?: (f: number, label: string) => void): Promise<void> {
    this.starting ??= this.begin(onProgress);
    this.starting.catch(() => { this.starting = null; });
    return this.starting;
  }
  private async begin(onProgress?: (f: number, label: string) => void): Promise<void> {
    void this.manifest.then(() => this.audio.voices2.prefetchFrom('in_morning', 8, true));
    await this.audio.init(onProgress);
    document.addEventListener('click', (e) => { if ((e.target as Element | null)?.closest?.('button, select, input, [role=button]')) this.audio.play('ui_click'); }, true);
    this.ready = true;
  }

  /** At most one of these in `gap` seconds. */
  private free(key: string, gap: number): boolean {
    const now = performance.now() / 1000;
    if (now - (this.times.get(key) ?? -99) < gap) return false;
    this.times.set(key, now);
    return true;
  }

  attach(world: World): () => void {
    const ev = world.events, a = this.audio, V = a.voices2;
    const offs: (() => void)[] = [];
    const on = <K extends keyof GameEvents>(type: K, fn: (e: GameEvents[K]) => void): void => { offs.push(ev.on(type, (e) => { if (this.ready) fn(e); })); };
    const play = (n: SoundName, position?: P3, volume?: number, o: PlayOptions = {}) => a.play(n, { position, volume, ...o });
    const isLocal = (id: number) => id === world.localPlayerId;
    const who = (id: number) => world.survivors.find((s) => s.id === id);
    /** the player's own sounds are at the ear, anybody else's where they stand */
    const at = (id: number, p?: P3): P3 | undefined => (isLocal(id) ? undefined : p ?? who(id)?.pos);
    const throat = (n: SoundName, id: number, p: P3, volume = 1, delay = 0) => play(n, up(p, 1.5), volume, { pitch: throatOf(world.zombies.find((z) => z.id === id) ?? { id }), delay });
    /** the invigilator is calm: he neither groans nor snarls */
    const calm = (id: number): boolean => world.zombies.find((z) => z.id === id)?.type === 'proctor';
    const dist = (p: P3): number => Math.hypot(p.x - a.listener.x, p.y - a.listener.y, p.z - a.listener.z);
    a.solid = world.collision;
    this.crowd.clear(); this.shut.clear(); this.rides.clear(); this.end = null; this.score.stop(); this.radio.stop();

    // ------------------------------------------------------------------------------------------ guns
    on('shot', (e) => {
      const me = isLocal(e.shooterId);
      if (world.role === 'client' && me && !e.predicted) return; // played when predicted
      const n = GUNS[e.weapon] ?? 'pistol', d = dist(e.origin), loud = n !== 'crossbow' && n !== 'arcgun';
      if (loud && !me && d > 70) { play('far_shot', e.origin, 1, { open: true }); return; }
      play(n, me ? undefined : e.origin, me ? 0.9 : 1);
      if (!loud) return;
      a.duckPlace(me ? 0.8 : Math.max(0, 0.6 - d / 60));
      if (a.space.indoor < 0.45) play('tail', me ? undefined : e.origin, n === 'smg' || n === 'pistol' ? 0.6 : 1, { delay: 0.07 });
      if (me && n !== 'revolver') play(n === 'shotgun' ? 'shell_drop' : 'casing', undefined, 1, { delay: n === 'shotgun' ? 0.75 : 0.42 + Math.random() * 0.14 });
    });
    on('dryFire', (e) => play('dry', at(e.actorId, e.position)));
    on('impact', (e) => {
      if (!this.free('impact', 0.03)) return;
      play(SURFACE[e.surface] ?? 'hit_concrete', e.point);
      if ((e.surface === 'metal' || e.surface === 'concrete') && Math.random() < 0.05) play('ricochet', e.point);
    });
    on('hit', (e) => {
      const by = who(e.attackerId), bat = by?.slot?.id === 'bat';
      if (bat) play('bat_hit', e.point);
      else if (e.headshot && isLocal(e.attackerId)) play('hit_head', e.point);
      else play('hit_flesh', e.point);
      if (!e.headshot && Math.random() < (bat ? 0.5 : 0.2) && !calm(e.targetId)) throat('z_pain', e.targetId, e.point, 1, 0.06);
    });
    on('death', (e) => {
      if (e.kind === 'zombie') {
        if (e.gib) play('hit_flesh', e.position, 1.6, { pitch: 0.75 });
        else if (Math.random() < (e.headshot ? 0.12 : 0.6)) throat('z_death', e.id, e.position);
        play('fall', up(e.position, 0.2), 1, { delay: 0.4 + Math.random() * 0.25 });
      } else {
        play('fall', at(e.id, e.position), 1.2, { delay: 0.2 });
        if (isLocal(e.id)) play(world.player?.voice === 'female' ? 'hurt_f' : 'hurt_m', undefined, 1.2, { pitch: 0.92 });
      }
    });
    on('downed', (e) => { play('fall', at(e.id, e.position), 1.2, { delay: 0.15 }); if (isLocal(e.id)) play('gasp', undefined, 1.3, { delay: 0.9 }); });
    on('revived', (e) => { play('gasp', at(e.id), 1.2); play('cloth', at(e.id), 1.3, { delay: 0.3 }); });
    on('reload', (e) => {
      const p = at(e.actorId, e.position), w = e.weapon, tube = w === 'shotgun' || w === 'revolver' || w === 'crossbow';
      if (e.stage === 'start') play('handle', p);
      else if (e.stage === 'magOut') play('mag_out', p);
      else if (e.stage === 'magIn') play(w === 'lmg' ? 'belt' : tube ? 'shell_in' : 'mag_in', p);
      else if (e.stage === 'clean') play('clean', p);
      else if (e.stage === 'fumble') play('fumble', p);
      else if (this.free(`rack${e.actorId}`, 0.35)) play(w === 'shotgun' ? 'pump' : w === 'pistol' ? 'rack_pistol' : tube ? 'mag_in' : 'rack_rifle', p);
    });
    on('weaponSwitch', (e) => { if (isLocal(e.actorId)) { play('handle'); play('cloth', undefined, 0.8); } });
    on('meleeSwing', (e) => play('swing', at(e.actorId, e.position)));
    on('grenadeThrow', (e) => { if (e.stage === 'pin') play('pin', at(e.actorId, e.position)); else play('throw', at(e.actorId, e.position)); });
    on('grenadeBounce', (e) => play('bounce', e.position, THREE.MathUtils.clamp(e.speed / 9, 0.25, 1), { pitch: e.surface === 'metal' ? 1.12 : e.surface === 'wood' ? 0.86 : 1 }));
    on('grenadeExplode', (e) => {
      const d = dist(e.position);
      if (d > 75) play('far_boom', e.position, 1, { open: true });
      else play(e.cause === 'lpg' ? 'explode_gas' : 'explode', e.position, 1, { open: true });
      for (let i = 0; i < 3; i++) play('hit_dirt', { x: e.position.x + Math.random() * 8 - 4, y: e.floorY, z: e.position.z + Math.random() * 8 - 4 }, 0.7, { delay: 0.5 + Math.random() * 0.9 });
      a.duckPlace(Math.max(0, 1 - d / 80));
      this.gas = this.gas.filter((g) => Math.hypot(g.at.x - e.position.x, g.at.z - e.position.z) > 3);
    });
    on('arc', (e) => { for (const p of e.points.slice(1, 4)) play('arcgun', p, 0.35, { pitch: 1.15 }); });

    // ------------------------------------------------------------------------------------------ the infected
    on('zombieGroan', (e) => {
      const d = dist(e.position), near = d < 9;
      if (d > 45 || calm(e.id) || !this.free(near ? 'groanNear' : 'groan', near ? 0.35 : 0.8)) return;
      throat(e.kind === 'scream' ? 'z_scream' : e.kind === 'near' ? 'z_snarl' : near && Math.random() < 0.55 ? 'z_breath' : 'z_groan', e.id, e.position, e.kind === 'scream' ? 0.7 : 1);
    });
    on('zombieAttack', (e) => {
      if (calm(e.id)) { play('cane', up(e.position, 1)); return; }
      if (this.free('lunge', 0.45)) throat('z_attack', e.id, e.position);
      if (this.free('arm', 0.2)) play('swing', up(e.position, 1.2), 0.6, { pitch: 0.85 });
    });
    on('special', (e) => {
      const p = e.position, boss = e.type === 'proctor';
      switch (e.act) {
        case 'scream': throat('z_scream', e.id, p, 1.4); break;
        case 'spit': throat('z_retch', e.id, p); break;
        case 'charge': throat('z_attack', e.id, p, 1.3); break;
        case 'slam': play('slam', p); if (boss) play('cane', up(p, 1)); a.duckPlace(0.5); break;
        case 'burst': play('z_burst', p); break;
        case 'helmet': play('helmet', up(p, 1.6)); break;
        case 'molotov': play('smash', p); play('ignite', p, 1, { delay: 0.06 }); break;
        case 'stagger': if (!boss) throat('z_pain', e.id, p, 1.2); play('cloth', up(p, 1), 1.5); break;
        case 'appear': play(a.space.indoor > 0.5 ? 'door' : 'door_metal', p, 0.8); play('keys', up(p, 1), 1.4, { delay: 1.1 }); break;
        case 'retreat': play('keys', up(p, 1), 1.6); break;
        case 'check': play('cane', up(p, 1), 0.7); play('keys', up(p, 1), 1.2, { delay: 0.35 }); break;
        case 'kneel': play('fall', p, 1.5); play('cane', p, 1, { delay: 0.25 }); break;
        case 'horde': { const r = Math.random() * 6.283; play('z_horde', { x: p.x + Math.cos(r) * 42, y: p.y + 1.5, z: p.z + Math.sin(r) * 42 }, 1.3, { open: true }); break; }
        case 'trip': play('breaker', p, 1.5); play('arcgun', p, 0.6); break;
        case 'runover': play('bang', p, 1.4, { pitch: 0.8 }); play('fall', p, 1.3, { delay: 0.12 }); break;
        case 'hiss': this.gas.push({ at: up(p, 0), until: performance.now() / 1000 + 12 }); break;
        case 'missed': play('swing', up(p, 1.2), 1, { pitch: 0.8 }); throat('z_breath', e.id, p, 1.2, 0.25); break;
        case 'applause': play('applause', p); break; // (encore.ts)
        case 'bang': play('bang', up(p, 1)); break;
        case 'paw': play('paw', up(p, 0.6)); break;
      }
    });
    on('lob', (e) => {
      if (e.kind === 'acid') { play('z_retch', e.from); play('z_burst', e.to, 0.35, { delay: e.dur, pitch: 1.35 }); } else play('throw', e.from, 1.5);
    });
    on('gateHit', (e) => { if (this.free('gate', 0.16)) play('gate_hit', e.position); });
    on('gateBroken', (e) => { play('gate_break', e.position); play('z_horde', e.position, 1.2, { delay: 0.5 }); });
    on('gateRepaired', (e) => { play('hammer', e.position); if (Math.random() < 0.4) play('wood', e.position, 0.8, { delay: 0.18 }); });

    // ------------------------------------------------------------------------------------------ the players
    on('footstep', (e) => { const p = e.position; play(underfoot(world, p.x, p.y, p.z), at(e.actorId, p), (isLocal(e.actorId) ? 1 : 0.8) * (e.loud ? 1.5 : 1)); if (e.loud && isLocal(e.actorId)) play('cloth', undefined, 0.7); });
    on('ride', (e) => this.rides.act(e, isLocal(e.playerId)));
    on('jump', (e) => { if (isLocal(e.actorId)) play('cloth', undefined, 1.2); });
    on('land', (e) => play('land', at(e.actorId, e.position), 0.8));
    on('dodge', (e) => { play('swing', at(e.actorId, e.position), 0.5, { pitch: 0.75 }); play(underfoot(world, e.position.x, e.position.y, e.position.z), at(e.actorId, e.position), 1.6); });
    on('playerDamaged', (e) => { if (!isLocal(e.playerId)) return; play('blow', undefined, Math.min(1.2, 0.6 + e.amount / 40)); play(world.player?.voice === 'female' ? 'hurt_f' : 'hurt_m'); });
    on('pickup', (e) => play(e.kind === 'ammo' ? 'ammo' : e.kind === 'health' ? 'medkit' : 'gear', at(e.playerId), isLocal(e.playerId) ? 1 : 0.6));
    on('used', (e) => {
      const list = USED[e.prop] ?? (e.prop.startsWith('perk_') ? [] : ['cloth', 'gear'] as SoundName[]);
      const mine = e.prop === 'heal' || e.prop === 'note' || e.prop === 'id_card';
      list.forEach((n, i) => play(n, mine ? at(e.playerId, e.position) : e.position, 1, { delay: i * 0.38 }));
    });
    on('heal', (e) => { play('medkit', at(e.playerId, e.position), 0.6); if (isLocal(e.playerId)) play('gasp', undefined, 0.7, { delay: 0.5 }); });
    on('perk', (e) => play('gulp', at(e.playerId)));
    on('upgrade', (e) => { play('toolbox', at(e.playerId)); play('rack_rifle', at(e.playerId), 1, { delay: 0.9 }); });
    on('note', (e) => { if (isLocal(e.playerId)) play('ui_page', undefined, 1.2, { delay: 0.35 }); });

    // ------------------------------------------------------------------------------------------ the evening's timetable
    const bellAt = { x: SPOTS.handBell.pos[0], y: SPOTS.handBell.pos[1] + 4, z: SPOTS.handBell.pos[2] };
    on('bell', (e) => { if (e.n === 0) play('bell_long', bellAt, 1.2, { open: true }); else play('bell', bellAt, 1, { open: true }); });
    on('waveStart', () => { const l = a.listener, r = Math.random() * 6.283; play('z_horde', { x: l.x + Math.cos(r) * 50, y: l.y, z: l.z + Math.sin(r) * 50 }, 1, { open: true }); });
    on('prepTick', (e) => { if (e.secondsLeft <= 5 && e.secondsLeft > 0) play('ui_tick'); });
    ev.on('gameOver', () => { this.end = 'death'; });
    ev.on('ending', () => { this.end = 'credits'; });
    on('chapter', (e) => { if (e.n > 1) this.score.sting(); play('ui_page'); play('ui_stamp', undefined, 0.8, { delay: 0.6 }); });
    on('objective', (e) => { if (e.state === 'done') play('ui_page', undefined, 0.6); });
    on('assignment', (e) => { if (e.state === 'done') { play('ui_page', undefined, 0.8); play('ui_stamp', undefined, 1, { delay: 0.28 }); } else play('paper', undefined, e.state === 'new' ? 0.8 : 0.5, { pitch: e.state === 'new' ? 1 : 0.88 }); });

    // "Attendance!", a moment, and then those who still remember answer, raggedly
    on('shout', (e) => {
      const s = who(e.playerId), v = e.voice === 'female' ? 'player_f' : 'player_m', now = performance.now() / 1000;
      const id = this.barks.pick(v, 'attendance', now, false);
      if (id) void V.call(id, { treat: 'dry', max: 4, follow: () => (s ? mouth(s.pos) : null) });
      const near = world.zombies.filter((z) => z.alive && !z.mantle && (z.type === 'walker' || z.type === 'runner' || z.type === 'crawler')).map((z) => ({ z, d: z.pos.distanceTo(e.position) })).sort((p, q) => p.d - q.d).slice(0, Math.min(6, e.answered));
      const takes = Array.from({ length: 8 }, (_, i) => `b_infected_present_${i}`).filter((k) => V.has(k)).sort(() => Math.random() - 0.5);
      near.forEach(({ z, d }, i) => {
        const delay = 0.55 + d * 0.02 + Math.random() * (e.hall ? 0.35 : 0.7), k = takes[i % Math.max(1, takes.length)];
        if (k) void V.call(k, { treat: e.hall ? 'dry' : 'mutter', max: 8, delay, pitch: 0.94 + Math.random() * 0.1, volume: i ? 0.8 : 1, follow: () => mouth(z.pos, 1.5) });
        else throat('z_groan', z.id, z.pos, 1, delay);
      });
    });
    on('lure', (e) => { if (e.kind === 'can') { play('can_open', e.position); play('slurp', e.position, 1, { delay: 1.3 }); } else if (e.kind === 'siren') play('breaker', e.position); else if (e.kind === 'applause') play('applause', e.position, 1, { open: true }); });
    on('lureEnd', () => { this.t = 0; });

    // ------------------------------------------------------------------------------------------ speech
    // squad calls: recorded lines only. No recording, or heard too recently: nobody says anything
    const call = (actorId: number, category: string) => {
      const s = who(actorId);
      if (!s || s.kind !== 'npc' || !this.ready) return;
      const id = this.barks.pick(s.name.split(' ')[0].toLowerCase(), category, performance.now() / 1000, !!V.speaking);
      if (id) void V.call(id, { treat: 'dry', follow: () => mouth(s.pos, s.downed ? 0.5 : 1.55) });
    };
    const anyone = (category: string, after: number) => setTimeout(() => { const n = world.survivors.filter((s) => s.kind === 'npc' && s.active && !s.downed); if (n.length) call(n[Math.floor(Math.random() * n.length)].id, category); }, after);
    on('bark', (e) => call(e.actorId, e.category));
    on('waveStart', () => anyone('waveStart', 2500));
    on('waveEnd', () => anyone('waveClear', 1800));
    // recorded speech: one story channel; the mutters of the infected run beside it and never push a line aside
    offs.push(ev.on('voice', (e) => {
      const o = lineOptions(world, e.id);
      if (o.treat === 'mutter') { if (o.follow) void V.call(e.id, o); }
      else void V.line(e.id, o);
    }));
    offs.push(ev.on('chapter', (e) => V.prefetchFrom(['', 'c1_hello', 'c2_dark', 'c3_plan', 'c4_ready', 'c5_grey_m'][e.n] ?? '', 14, true)));
    return () => { offs.forEach((o) => o()); V.stopAll(); this.sustain.stop(); this.rides.clear(); this.score.stop(); this.radio.stop(); this.end = null; this.gas = []; };
  }

  /** Per frame: the ear, the place, bodies, lasting sounds, music. */
  update(dt: number, world: World, camera: THREE.Camera): void {
    if (!this.ready) return;
    const a = this.audio, sh = world.shared, p = world.player;
    a.setListener(camera.position, _f.set(0, 0, -1).applyQuaternion(camera.quaternion), _u.set(0, 1, 0).applyQuaternion(camera.quaternion));
    if (p) a.setLowHealth(p.alive && !p.downed ? THREE.MathUtils.clamp(1 - p.health / 45, 0, 1) : p.downed ? 0.8 : 0);
    let near = 0;
    if (p) for (const z of world.zombies) if (z.alive && !z.dormant && z.pos.distanceTo(p.pos) < 25) near++;
    const t = world.timeOfDay, film = !!sh.scene;
    this.place.update(dt, { time: t, rain: world.env.rain, power: world.env.power, fear: Math.min(1, near / 6), quiet: film });
    if (!film) this.crowd.update(dt, world);
    this.rides.update(dt, world, film);
    this.radio.update(dt, world, film || this.score.busy || !!this.end);
    if (!!sh.choice !== this.asking) { this.asking = !!sh.choice; if (this.asking) a.play('ui_page', { volume: 1.2 }); }
    this.t -= dt;
    if (this.t <= 0) { this.t = 0.25; this.lasting(world); }
    a.update(dt);
  }

  /** Every frame, in the menus too. */
  music(dt: number, state: string, w: World | null): void {
    const paused = state === 'paused';
    this.rides.rest(dt);
    if (state === 'loading' || !this.ready) return; // not before the volumes are set
    if (!w || state === 'menu') { this.score.update(dt, { situation: 'menu' }); return; }
    if (this.end && (this.end === 'death' || state === 'gameover')) { this.score.update(dt, { situation: this.end }); return; }
    this.score.update(dt, {
      situation: situationOf(w), stage: stageOf(w), dark: w.timeOfDay > 0.8 && w.timeOfDay < 1.42, paused, radio: this.radio.heard > 0.12,
      turn: w.mode === 'endless' ? w.wave - 1 : [0, 0, 1, 2, 0, 1][w.shared.chapter] ?? 0,
    });
  }

  /** Generators, sirens, alarms, leaking gas and fires, straight from the state of the world. */
  private lasting(w: World): void {
    const q = this.sustain, now = performance.now() / 1000, l = this.audio.listener, sh = w.shared, gen = sh.things.generator;
    q.begin();
    if (gen && (gen.state === 'busy' || gen.state === 'done')) q.hold('genset', 'genset', { x: gen.pos[0], y: gen.pos[1] + 0.8, z: gen.pos[2] }, 1, 1.5);
    for (const L of sh.lures) if (w.time < L.until && L.kind !== 'applause') q.hold(`lure${L.id}`, L.kind === 'can' ? 'can_hiss' : L.kind === 'alarm' ? 'alarm' : 'siren', { x: L.x, y: L.y + (L.kind === 'siren' ? 6 : 0.7), z: L.z }, 1, L.kind === 'siren' ? 1.2 : 0.1);
    this.gas = this.gas.filter((g) => now < g.until);
    this.gas.forEach((g) => q.hold(`gas${g.at.x.toFixed(1)},${g.at.z.toFixed(1)}`, 'gas', up(g.at, 0.4), 1, 0.05));
    const fires = w.hazards.list.filter((h) => h.kind === 'fire').map((h) => ({ h, d: Math.hypot(h.x - l.x, h.z - l.z) })).sort((x, y) => x.d - y.d).slice(0, 3);
    for (const { h } of fires) q.hold(`fire${h.id}`, 'fire', { x: h.x, y: h.y + 0.3, z: h.z }, 1, 0.8);
    this.liftSounds(w, q);
    q.end();
    // doors the story locks and opens, gates pushed shut again
    for (const d of DOORS) if (d.look !== 'lift') this.swings(d.id, !!sh.locked[d.id], d.a, d.b, d.y);
    for (const g of w.gates) { this.swings(g.id, !g.broken, g.a, g.b, 0, true); this.swings(`${g.id}:in`, !g.ajar, g.a, g.b, 2.5); }
  }

  private liftWas = '';
  /** the lift of the BE block: ding, doors, the hum of the ride, the jerk when it sticks */
  private liftSounds(w: World, q: Sustain): void {
    const l = w.shared.lift, t = w.time - l.t0, k = LIFT.run * 0.46, hang = l.phase === 'run' && l.stall && t > k && t < k + LIFT.stall;
    const key = l.phase === 'board' ? (t > LIFT.board ? 'shut' : 'wait') : l.phase === 'run' ? (hang ? 'hang' : t < k ? 'go' : 'on') : l.phase;
    const [x, z] = bePt(CABIN.s0 - 0.2, (CABIN.d0 + CABIN.d1) / 2), at = { x, y: BE_LIFT.stops[l.at].y + 1.6, z };
    if (this.liftWas && key !== this.liftWas) {
      if (key === 'arrive') { this.audio.play('lift_ding', { position: at }); this.audio.play('lift_open', { position: at, delay: 0.25 }); }
      else if (key === 'shut') this.audio.play('lift_shut', { position: at });
      else if (key === 'hang') this.audio.play('lift_thud', { position: at, volume: 1.2 });
      else if (key === 'on' && l.stall) this.audio.play('lift_thud', { position: at, volume: 0.6, pitch: 1.15 });
    }
    this.liftWas = key;
    if (key === 'go' || key === 'on') q.hold('lift', 'lift_run', at, 1, 0.5);
  }

  private swings(id: string, shut: boolean, a: readonly number[], b: readonly number[], y: number, gate = false): void {
    const was = this.shut.get(id);
    this.shut.set(id, shut);
    if (was === undefined || was === shut || (gate && !shut)) return; // a gate that breaks has its own sound
    const position = { x: (a[0] + b[0]) / 2, y: y + 1, z: (a[1] + b[1]) / 2 };
    this.audio.play('door_metal', { position, pitch: shut ? 0.92 : 1 });
    if (!gate) this.audio.play('latch', { position, delay: shut ? 1.2 : 0 });
  }

  /** what is going on for as long as it goes on (tests) */
  get sustained(): string[] { return this.sustain.keys; }
}
const _f = new THREE.Vector3(), _u = new THREE.Vector3();
