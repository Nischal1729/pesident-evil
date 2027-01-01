/**
 * The mixer. Every sound is a recording (tools/audio/build.py, docs/AUDIO_CREDITS.md); nothing is synthesised.
 *
 *   one-shots ─► air + wall filter ─► panner ─► sfx ─► duck ─► sfx volume ─► world filter ─┐
 *            └─► reverb of the place (open campus / room / hall, set by Space) ────────────┤
 *   place.ts (beds, birds, traffic, rain) ─► ambience ─► duck ─────────────────────────────┤
 *   ui ────────────────────────────────────────────────────────────────────────────────────┤
 *   score.ts, radio.ts (music) ─► music volume ─► duck ─► music filter ────────────────────┼─► master ─► glue ─► limiter
 *   voices.ts (recorded speech) ───────────────────────────────────────────────────────────┘
 */
import { Bank, type Take } from './bank';
import { SOUNDS, type Sound, type SoundName } from './sounds';
import { Space, type Solid } from './space';
import { type VoiceHost, Voices } from './voices';

export type { SoundName } from './sounds';
export type P3 = { x: number; y: number; z: number };

export interface PlayOptions {
  /** where it is; omit for a sound at the player's own body */
  position?: P3;
  /** linear, on top of the sound's own level */
  volume?: number;
  pitch?: number;
  /** seconds from now */
  delay?: number;
  loop?: boolean;
  fadeIn?: number;
  /** this take instead of the next one */
  take?: number;
  /** skip the check for a wall in between */
  open?: boolean;
}
/** A sound that is made and not played back (an engine): `put` says where it is, null for at the player's own body. */
export interface Live { put(p: P3 | null): void; open(on: boolean): void }
export interface Handle { readonly over: boolean; move(p: P3): void; volume(v: number, secs?: number): void; stop(fade?: number): void }

interface Shot { name: SoundName; S: Sound; src: AudioBufferSourceNode; gain: GainNode; nodes: AudioNode[]; pan: PannerNode | null; air: BiquadFilterNode | null; dist: GainNode | null; vol: number; eff: number; end: number; over: boolean; muffled: number }

const MAX_SHOTS = 40;
const db = (v: number): number => Math.pow(10, v / 20);
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const far = (d: number, S: Sound): number => { const r = S.ref ?? 2; return r / (r + (S.roll ?? 1) * Math.max(0, d - r)); };
const airHz = (d: number): number => clamp(21000 / (1 + d / 28), 1100, 19000);

export class AudioManager {
  bank!: Bank;
  readonly space = new Space();
  readonly voices2 = new Voices();
  /** the collision world, for walls between a sound and the ear */
  solid: Solid | null = null;
  autoSuspendOnHidden = true;

  private ctx: AudioContext | null = null;
  private job: Promise<void> | null = null;
  private live = false;
  private master!: GainNode; private analyser!: AnalyserNode;
  private sfx!: GainNode; private sfxVol!: GainNode; private uiVol!: GainNode; private ambVol!: GainNode; private musicVol!: GainNode; private voiceIn!: GainNode;
  private duckSfx!: GainNode; private duckAmb!: GainNode; private duckMusic!: GainNode; private blast!: GainNode;
  private world!: BiquadFilterNode; private musicTone!: BiquadFilterNode;
  private rev!: { out: GainNode; room: GainNode; hall: GainNode };
  /** what loudspeakers in the world send to the echo of a room and of a hall */
  private wet: GainNode[] = [];
  private shots: Shot[] = [];
  private decks = new Map<string, number[]>();
  private lastTake = new Map<string, number>();
  private recent = new Map<string, number>();
  private vol = { master: 0.9, sfx: 1, music: 0.6 };
  private l: P3 = { x: 0, y: 1.6, z: 0 };
  private low = 0;
  private beat = 0;
  private off: (() => void)[] = [];
  counts = { played: 0, culled: 0, stolen: 0, missing: 0, peakShots: 0 };

  // ------------------------------------------------------------------------------------------ start
  /** Must begin in a click or key press. Resolves when everything a fight needs is decoded. */
  init(onProgress?: (f: number, label: string) => void): Promise<void> {
    if (this.job) { void this.ctx?.resume().catch(() => undefined); return this.job; }
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const C = w.AudioContext ?? w.webkitAudioContext;
    if (!C) return Promise.reject(new Error('Web Audio is not supported'));
    let ctx: AudioContext;
    try { ctx = new C({ latencyHint: 'interactive' }); } catch (e) { return Promise.reject(e instanceof Error ? e : new Error(String(e))); }
    this.ctx = ctx;
    void ctx.resume().catch(() => undefined);
    this.bank = new Bank(ctx);
    this.wake();
    this.graph(ctx);
    this.job = this.bank.core((f) => onProgress?.(f, 'sounds')).then(() => { this.live = true; void this.bank.world(); });
    this.job.catch(() => { this.job = null; });
    return this.job;
  }
  get isReady(): boolean { return this.live; }
  get context(): AudioContext | null { return this.ctx; }
  /** Post-limiter tap, for meters and tests. */
  getAnalyser(): AnalyserNode | null { return this.ctx ? this.analyser : null; }

  private wake(): void {
    const up = (): void => { if (this.ctx && this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => undefined); };
    const vis = (): void => { if (!this.ctx || !this.autoSuspendOnHidden) return; void (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => undefined); };
    for (const t of ['pointerdown', 'keydown', 'touchend']) { window.addEventListener(t, up, true); this.off.push(() => window.removeEventListener(t, up, true)); }
    document.addEventListener('visibilitychange', vis);
    this.off.push(() => document.removeEventListener('visibilitychange', vis));
  }

  private graph(ctx: AudioContext): void {
    const g = (v = 1): GainNode => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const lp = (): BiquadFilterNode => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.5; return f; };
    const comp = (t: number, k: number, r: number, a: number, rel: number): DynamicsCompressorNode => { const c = ctx.createDynamicsCompressor(); c.threshold.value = t; c.knee.value = k; c.ratio.value = r; c.attack.value = a; c.release.value = rel; return c; };
    this.master = g(this.vol.master);
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048;
    const limiter = comp(-3, 0, 20, 0.001, 0.09);
    this.master.connect(comp(-14, 12, 2.2, 0.012, 0.2)).connect(limiter).connect(ctx.destination);
    limiter.connect(this.analyser);
    this.world = lp(); this.world.connect(this.master);
    this.sfx = g(); this.sfxVol = g(this.vol.sfx); this.duckSfx = g(); this.duckAmb = g(); this.duckMusic = g(); this.blast = g();
    this.sfx.connect(this.duckSfx).connect(this.sfxVol).connect(this.world);
    this.uiVol = g(this.vol.sfx); this.uiVol.connect(this.master);
    this.ambVol = g(this.vol.sfx); this.ambVol.connect(this.duckAmb).connect(this.blast).connect(this.world);
    this.musicTone = lp(); this.musicVol = g(this.vol.music);
    this.musicVol.connect(this.duckMusic).connect(this.musicTone).connect(this.master);
    this.voiceIn = g(); this.voiceIn.connect(this.master);
    // three places: blocks around a road or court, a classroom or corridor, a hall
    const verb = (secs: number, pre: number, bright: number, dark: number, early: [number, number][], ret: number): GainNode => {
      const i = g(), c = ctx.createConvolver(), r = g(ret);
      c.buffer = echo(ctx, secs, pre, bright, dark, early);
      i.connect(c).connect(r).connect(this.duckSfx);
      return i;
    };
    this.rev = {
      out: verb(1.5, 0.03, 4200, 700, [[0.031, 0.5], [0.052, 0.42], [0.083, 0.34], [0.121, 0.27], [0.176, 0.2], [0.24, 0.13]], 0.75),
      room: verb(0.7, 0.004, 6500, 1600, [[0.006, 0.6], [0.011, 0.5], [0.017, 0.42], [0.024, 0.35]], 0.8),
      hall: verb(2.3, 0.02, 5200, 1100, [[0.023, 0.4], [0.037, 0.36], [0.055, 0.3], [0.08, 0.24]], 0.85),
    };
    this.wet = [this.rev.room, this.rev.hall].map((r) => { const n = g(this.vol.music); n.connect(r); return n; });
    const host: VoiceHost = {
      ctx, voiceIn: this.voiceIn, reverb: this.rev, listener: () => this.l, indoor: () => this.space.indoor,
      duck: (k) => {
        const t = ctx.currentTime, tc = k > 0 ? 0.08 : 0.4;
        this.duckMusic.gain.setTargetAtTime(1 - 0.72 * k, t, tc);
        this.duckAmb.gain.setTargetAtTime(1 - 0.5 * k, t, tc);
        this.duckSfx.gain.setTargetAtTime(1 - 0.32 * k, t, tc);
      },
      noise: (kind) => this.bank.ready(kind === 'squelch' ? 'squelch' : 'static')[0]?.buf ?? null,
    };
    this.voices2.attach(host);
  }

  /** Where the place and the score plug in. */
  get buses(): { amb: AudioNode; music: AudioNode } { return { amb: this.ambVol, music: this.musicVol }; }

  // ------------------------------------------------------------------------------------------ one-shots
  /** The next take: every take is heard once before any comes back, and never the same one twice in a row. */
  private next(name: string, n: number): number {
    let d = this.decks.get(name);
    if (!d?.length) {
      const last = this.lastTake.get(name);
      d = Array.from({ length: n }, (_, i) => i);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
      if (n > 1 && d[n - 1] === last) [d[0], d[n - 1]] = [d[n - 1], d[0]];
      this.decks.set(name, d);
    }
    const k = d.pop()!;
    this.lastTake.set(name, k);
    return k;
  }

  play(name: SoundName, o: PlayOptions = {}): Handle | null {
    const ctx = this.ctx;
    if (!ctx || !this.live || ctx.state !== 'running') return null; // a stopped clock would pile everything up for later
    const S: Sound = SOUNDS[name], takes = this.bank.ready(name);
    if (takes.length) return this.shoot(name, S, takes[o.take ?? this.next(name, takes.length)] ?? takes[0], o);
    if (this.bank.count(name)) {
      // a clip of the world pack: decoded now if it is not yet, heard a moment later
      const at = ctx.currentTime + (o.delay ?? 0);
      void this.bank.take(name, o.take ?? this.next(name, this.bank.count(name))).then((t) => { if (t && this.ctx) this.shoot(name, S, t, { ...o, delay: Math.max(0, at - this.ctx.currentTime) }); });
      return null;
    }
    this.counts.missing++;
    return null;
  }

  private shoot(name: SoundName, S: Sound, take: Take, o: PlayOptions): Handle | null {
    const ctx = this.ctx!, now = ctx.currentTime, when = now + Math.max(0, o.delay ?? 0), p = o.position;
    if (S.gap && now - (this.recent.get(name) ?? -9) < S.gap && !o.loop) { this.counts.culled++; return null; }
    const d = p ? Math.hypot(p.x - this.l.x, p.y - this.l.y, p.z - this.l.z) : 0;
    const base = db(S.db + (Math.random() * 2 - 1) * (S.lev ?? 0)) * (o.volume ?? 1), eff = base * (p ? far(d, S) : 1);
    if (eff < 0.0035) { this.counts.culled++; return null; }
    if (!this.room(name, S, eff)) { this.counts.culled++; return null; }
    this.recent.set(name, now);
    const rate = clamp((o.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * (S.jit ?? 0)), 0.3, 3);
    const src = ctx.createBufferSource(), gain = ctx.createGain(), nodes: AudioNode[] = [gain];
    src.buffer = take.buf; src.playbackRate.value = rate;
    if (o.loop) { src.loop = true; src.loopStart = take.at; src.loopEnd = take.at + take.dur; }
    if (o.fadeIn) { gain.gain.setValueAtTime(0, when); gain.gain.linearRampToValueAtTime(base, when + o.fadeIn); } else gain.gain.value = base;
    src.connect(gain);
    const bus = S.bus === 'ui' ? this.uiVol : S.bus === 'amb' ? this.ambVol : this.sfx;
    const s: Shot = { name, S, src, gain, nodes, pan: null, air: null, dist: null, vol: base, eff, end: o.loop ? Infinity : when + take.dur / rate, over: false, muffled: 0 };
    let tail: AudioNode = gain;
    if (p) {
      s.air = ctx.createBiquadFilter(); s.air.type = 'lowpass'; s.air.Q.value = 0.4;
      s.dist = ctx.createGain(); s.pan = ctx.createPanner();
      s.pan.panningModel = d < 24 ? 'HRTF' : 'equalpower'; s.pan.distanceModel = 'linear'; s.pan.rolloffFactor = 0;
      nodes.push(s.air, s.dist, s.pan);
      if (!o.open && d > 1.5) s.muffled = this.blocked(p, d) ? 1 : 0;
      gain.connect(s.air).connect(s.dist).connect(s.pan).connect(bus);
      this.put(s, p, 0);
      tail = s.dist;
    } else gain.connect(bus);
    if (S.rev) {
      // near sounds are mostly direct, far ones mostly the place
      const wet = S.rev * (p ? Math.min(2.2, 1 / Math.sqrt(Math.max(0.2, far(d, S)))) : 1), sp = this.space, hall = sp.hall, room = Math.max(0, sp.indoor - hall), out = Math.max(0, 1 - sp.indoor) * (0.25 + 0.75 * sp.walls);
      for (const [k, v] of [['out', out], ['room', room], ['hall', hall]] as const) if (v * wet > 0.03) { const e = ctx.createGain(); e.gain.value = v * wet; tail.connect(e).connect(this.rev[k]); nodes.push(e); }
    }
    src.onended = () => { this.drop(s); src.disconnect(); for (const n of nodes) n.disconnect(); };
    if (o.loop) src.start(when, take.at + Math.random() * take.dur); else src.start(when, take.at, take.dur + 0.02);
    this.shots.push(s);
    this.counts.played++; this.counts.peakShots = Math.max(this.counts.peakShots, this.shots.length);
    return {
      get over() { return s.over; },
      move: (q) => { if (!s.over && s.pan) this.put(s, q, 0.05); },
      volume: (v, secs = 0.05) => { if (!s.over) { s.vol = db(S.db) * v; gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setTargetAtTime(s.vol, ctx.currentTime, secs / 3); } },
      stop: (fade = 0.08) => this.kill(s, fade),
    };
  }

  /** Brings an output of a node that makes sound into the world, with the distance, walls and echo every recording gets. */
  source(node: AudioNode, output: number, S: Sound): Live {
    const ctx = this.ctx!, g = (v: number): GainNode => { const n = ctx.createGain(); n.gain.value = v; return n; };
    const level = g(db(S.db)), own = g(0), air = ctx.createBiquadFilter(), dist = g(0), pan = ctx.createPanner(), echo = { out: g(0), room: g(0), hall: g(0) };
    air.type = 'lowpass'; air.Q.value = 0.4; pan.panningModel = 'equalpower'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0;
    level.connect(own).connect(this.sfx); level.connect(air).connect(dist).connect(pan).connect(this.sfx);
    for (const k of ['out', 'room', 'hall'] as const) { own.connect(echo[k]); dist.connect(echo[k]); echo[k].connect(this.rev[k]); }
    let on = false, look = 0, dull = 1;
    return {
      put: (p) => {
        const t = ctx.currentTime, sp = this.space, hall = sp.hall, room = Math.max(0, sp.indoor - hall), d = p ? Math.hypot(p.x - this.l.x, p.y - this.l.y, p.z - this.l.z) : 0, f = p ? far(d, S) : 1;
        own.gain.setTargetAtTime(p ? 0 : 1, t, 0.04);
        // walls are asked for five times a second
        if (p && --look <= 0) { look = 12; dull = d > 3 && this.blocked(p, d, 1.2) ? 0.5 : 1; }
        dist.gain.setTargetAtTime(p ? f * dull : 0, t, 0.05); air.frequency.setTargetAtTime(dull < 1 ? Math.min(1400, airHz(d)) : airHz(d), t, 0.06);
        if (p && pan.positionX) { pan.positionX.setTargetAtTime(p.x, t, 0.03); pan.positionY.setTargetAtTime(p.y, t, 0.03); pan.positionZ.setTargetAtTime(p.z, t, 0.03); } else if (p) (pan as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(p.x, p.y, p.z);
        const wet = (S.rev ?? 0) * (p ? Math.min(2.2, 1 / Math.sqrt(Math.max(0.2, f))) : 1);
        echo.out.gain.setTargetAtTime(wet * Math.max(0, 1 - sp.indoor) * (0.25 + 0.75 * sp.walls), t, 0.2); echo.room.gain.setTargetAtTime(wet * room, t, 0.2); echo.hall.gain.setTargetAtTime(wet * hall, t, 0.2);
      },
      open: (v) => { if (v === on) return; on = v; if (v) node.connect(level, output); else node.disconnect(level, output); },
    };
  }

  private put(s: Shot, p: P3, tc: number): void {
    const t = this.ctx!.currentTime, d = Math.hypot(p.x - this.l.x, p.y - this.l.y, p.z - this.l.z), k = s.pan!, g = far(d, s.S) * (s.muffled ? 0.55 : 1), hz = s.muffled ? Math.min(1500, airHz(d)) : airHz(d);
    s.eff = s.vol * g;
    if (tc) { s.dist!.gain.setTargetAtTime(g, t, tc); s.air!.frequency.setTargetAtTime(hz, t, tc); } else { s.dist!.gain.value = g; s.air!.frequency.value = hz; }
    if (k.positionX) { if (tc) { k.positionX.setTargetAtTime(p.x, t, tc); k.positionY.setTargetAtTime(p.y, t, tc); k.positionZ.setTargetAtTime(p.z, t, tc); } else { k.positionX.value = p.x; k.positionY.value = p.y; k.positionZ.value = p.z; } }
    else (k as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(p.x, p.y, p.z);
  }
  /** A loudspeaker in the world playing music: at the music volume, heard in its room. */
  musicAt(pan: AudioNode, dry: AudioNode, room: 'room' | 'hall', wet: number): void {
    const send = this.ctx!.createGain();
    send.gain.value = wet;
    pan.connect(this.musicVol); dry.connect(send).connect(this.wet[room === 'hall' ? 1 : 0]);
  }
  wall(p: P3, slack?: number): boolean { return this.blocked(p, Math.hypot(p.x - this.l.x, p.y - this.l.y, p.z - this.l.z), slack); }
  /** a wall between the ear and the sound; `slack` metres around the sound do not count */
  private blocked(p: P3, d: number, slack = 0.8): boolean {
    if (!this.solid || d > 70 || d < slack + 0.5) return false;
    const l = this.l, h = this.solid.raycast(l.x, l.y, l.z, (p.x - l.x) / d, (p.y + 0.6 - l.y) / d, (p.z - l.z) / d, d - slack);
    return !!h && h.dist < d - slack - 0.2;
  }

  /** Room for one more? The quietest, least important sound gives way. */
  private room(name: SoundName, S: Sound, eff: number): boolean {
    const now = this.ctx!.currentTime;
    for (let i = this.shots.length - 1; i >= 0; i--) if (this.shots[i].end + 1 < now) this.drop(this.shots[i]);
    const same = this.shots.filter((s) => s.name === name && s.end !== Infinity);
    if (same.length >= (S.max ?? 4)) { const v = same.reduce((a, b) => (b.eff < a.eff ? b : a)), left = (v.end - now) / 2; if (v.eff * Math.min(1, 0.4 + left) > eff) return false; this.kill(v, 0.03); this.counts.stolen++; }
    if (this.shots.length >= MAX_SHOTS) {
      const score = (q: Shot): number => (q.end === Infinity ? 99 : (q.S.prio ?? 5) * Math.sqrt(q.eff) * (q.end - now < 0.25 ? 0.4 : 1));
      const v = this.shots.reduce((a, b) => (score(b) < score(a) ? b : a));
      if (score(v) >= (S.prio ?? 5) * Math.sqrt(eff)) return false;
      this.kill(v, 0.03); this.counts.stolen++;
    }
    return true;
  }
  private kill(s: Shot, fade: number): void {
    if (s.over || !this.ctx) return;
    const t = this.ctx.currentTime;
    s.gain.gain.cancelScheduledValues(t); s.gain.gain.setTargetAtTime(0, t, Math.max(0.004, fade / 3));
    try { s.src.stop(t + fade + 0.02); } catch { /* already over */ }
    this.drop(s);
  }
  private drop(s: Shot): void { s.over = true; const i = this.shots.indexOf(s); if (i >= 0) this.shots.splice(i, 1); }
  stopAll(fade = 0.1): void { for (const s of [...this.shots]) this.kill(s, fade); }

  /** A shot or blast close by: for a moment the birds and the traffic are not heard. */
  duckPlace(k: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, g = this.blast.gain;
    g.cancelScheduledValues(t); g.setTargetAtTime(1 - 0.6 * clamp(k, 0, 1), t, 0.01); g.setTargetAtTime(1, t + 0.18, 0.5);
  }

  // ------------------------------------------------------------------------------------------ listener, health, volumes
  setListener(p: P3, f: P3, u: P3): void {
    this.l = { x: p.x, y: p.y, z: p.z };
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
    else { const o = l as unknown as { setPosition(x: number, y: number, z: number): void; setOrientation(...n: number[]): void }; o.setPosition(p.x, p.y, p.z); o.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
  }
  get listener(): P3 { return this.l; }

  /** 0 healthy … 1 nearly dead: the world grows dull and a heartbeat comes up under it. */
  setLowHealth(k: number): void {
    k = clamp(k, 0, 1);
    if (!this.ctx || Math.abs(k - this.low) < 0.01) return;
    this.low = k;
    const t = this.ctx.currentTime;
    this.world.frequency.setTargetAtTime(20000 * Math.pow(0.05, Math.pow(k, 1.3)), t, 0.3);
    this.musicTone.frequency.setTargetAtTime(20000 * Math.pow(0.12, k), t, 0.3);
  }
  setMasterVolume(v: number): void { this.vol.master = clamp(v, 0, 1.5); this.ramp(this.master, this.vol.master); }
  /** effects, interface and the sounds of the place */
  setSfxVolume(v: number): void { this.vol.sfx = clamp(v, 0, 1.5); for (const n of [this.sfxVol, this.uiVol, this.ambVol]) this.ramp(n, this.vol.sfx); }
  setMusicVolume(v: number): void { this.vol.music = clamp(v, 0, 1.5); this.ramp(this.musicVol, this.vol.music); for (const n of this.wet) this.ramp(n, this.vol.music); }
  /** the squad's calls; the story's lines always play */
  setVoiceVolume(v: number): void { this.voices2.callVolume = clamp(v, 0, 1); }
  private ramp(n: GainNode | undefined, v: number): void { if (this.ctx && n) n.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03); }

  // ------------------------------------------------------------------------------------------ per frame
  update(dt: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.live) return;
    if (this.solid) this.space.update(dt, this.solid, this.l.x, this.l.y, this.l.z);
    this.voices2.update();
    if (this.low > 0.15 && ctx.currentTime > this.beat) { this.play('heart', { volume: 0.3 + 0.7 * this.low }); this.beat = ctx.currentTime + 60 / (62 + 46 * this.low); }
  }

  get stats(): { ready: boolean; state: string; shots: number; clips: number; seconds: number; mb: number; fetched: number } & AudioManager['counts'] {
    const m = this.live ? this.bank.memory : { clips: 0, seconds: 0, mb: 0 };
    return { ready: this.live, state: this.ctx?.state ?? 'none', shots: this.shots.length, ...m, fetched: this.bank?.fetched ?? 0, ...this.counts };
  }

  dispose(): void {
    this.stopAll(0.02); this.voices2.stopAll();
    for (const f of this.off) f();
    this.off = [];
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null; this.live = false; this.job = null; this.shots = [];
  }
}

/** Impulse response of a place: a few first reflections, then a tail that loses its treble as it dies away. */
function echo(ctx: BaseAudioContext, secs: number, pre: number, bright: number, dark: number, early: [number, number][]): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(sr * (secs * 1.1 + pre)), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0, lp2 = 0, sum = 0;
    for (let i = Math.floor(pre * sr); i < n; i++) {
      const t = (i / sr - pre) / secs, k = 1 - Math.exp(-2 * Math.PI * (dark + (bright - dark) * Math.exp(-3 * t)) / sr);
      lp += k * (Math.random() * 2 - 1 - lp); lp2 += k * (lp - lp2);
      d[i] = lp2 * Math.exp(-6.9 * t) * Math.min(1, t * 40) * 0.5;
    }
    for (const [t, a] of early) { const at = Math.floor((t * (c ? 1.07 : 1)) * sr), w = Math.floor(sr * 0.0012); for (let j = 0; j < w && at + j < n; j++) d[at + j] += (Math.random() * 2 - 1) * a * 0.22 * (1 - j / w); }
    for (let i = 0; i < n; i++) sum += d[i] * d[i];
    const g = 1 / Math.sqrt(sum); // the same energy for every place
    for (let i = 0; i < n; i++) d[i] *= g;
  }
  return b;
}
