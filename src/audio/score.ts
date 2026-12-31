/**
 * The score: which piece plays when, how it comes in and how it leaves. Pieces and their artists: tools/audio/music.py and
 * docs/AUDIO_CREDITS.md. Walking about is mostly quiet; a piece passes now and then. A mood has to last before the calm music
 * follows it, a change into a fight falls on a bar line, and a piece that was interrupted goes on where it was.
 */
import type { AudioManager } from './AudioManager';
import type { Situation } from './situation';
import { Library, Stream } from './stream';

interface Cue {
  piece: string; /** linear */ level: number;
  /** seconds */
  fadeIn: number; fadeOut: number;
  /** silence before it, and after it has run out */
  wait?: number; rest?: number;
  loop?: boolean;
  /** comes at once and pushes anything aside */
  urgent?: boolean;
  /** calm moods let it finish */
  stay?: boolean;
}
const HORDE = ['horde_a', 'horde_b', 'horde_c'];
const CUES: Record<Exclude<Situation, 'none' | 'safe'>, Cue> = {
  menu: { piece: 'menu', level: 0.85, fadeIn: 0.5, fadeOut: 1.2, rest: 9, urgent: true },
  intro: { piece: 'intro', level: 1.1, fadeIn: 0.3, fadeOut: 0.05, rest: 1e9, urgent: true },
  explore: { piece: 'dusk', level: 0.38, fadeIn: 5, fadeOut: 5, wait: 25, rest: 210 },
  tension: { piece: 'tension', level: 0.46, fadeIn: 4, fadeOut: 4, wait: 3, rest: 100 },
  horde: { piece: 'horde_a', level: 1.0, fadeIn: 0.2, fadeOut: 5, loop: true, urgent: true },
  exam: { piece: 'exam', level: 0.55, fadeIn: 3, fadeOut: 2, loop: true, urgent: true },
  hunt: { piece: 'hunt', level: 0.6, fadeIn: 2.5, fadeOut: 5, loop: true },
  fight: { piece: 'fight', level: 1.2, fadeIn: 0.3, fadeOut: 2, loop: true, urgent: true },
  booth: { piece: 'booth', level: 0.65, fadeIn: 1.5, fadeOut: 4, rest: 40, urgent: true, stay: true },
  escort: { piece: 'escort', level: 1.05, fadeIn: 1, fadeOut: 4, loop: true, urgent: true },
  ending: { piece: 'ending', level: 1.05, fadeIn: 0.5, fadeOut: 4, rest: 1e9, urgent: true },
  credits: { piece: 'credits', level: 0.8, fadeIn: 0.5, fadeOut: 2, wait: 1.5, rest: 25, urgent: true },
  death: { piece: 'death', level: 0.75, fadeIn: 0.05, fadeOut: 1, rest: 1e9, urgent: true },
};
/** what will probably be wanted next, fetched while there is time */
const NEXT: Partial<Record<Situation, string[]>> = { menu: ['intro'], intro: ['tension', 'horde_a'], explore: ['tension'], hunt: ['fight'], exam: ['horde_c'], safe: ['horde_b'], booth: ['fight'], fight: ['horde_b'], horde: ['tension'], escort: ['ending'], ending: ['credits'] };
/** calm moods have to last this long before the music follows */
const SETTLE = 7;

export interface Scene {
  situation: Situation;
  /** the sun is down */
  dark?: boolean;
  /** 0 or 1: the second half of the fight */
  stage?: number;
  /** which of the three siege pieces */
  turn?: number;
  /** a radio close by is playing: no calm music on top of it */
  radio?: boolean;
  paused?: boolean;
}
interface Playing { sit: Situation; cue: Cue; stream: Stream; stage: number; /** leaving, or on its last bars */ done: boolean }

export class Score {
  readonly lib = new Library();
  private now: Playing | null = null;
  private clock = 0;
  private want: Situation = 'none';
  private since = 0;
  private free = new Map<string, number>();
  private left = new Map<string, { pos: number; t: number }>();
  private bus: GainNode | null = null;
  private tone!: BiquadFilterNode;
  private paused = false;
  /** what was started, in order (tests) */
  started: string[] = [];

  constructor(private a: AudioManager) { setInterval(() => this.now?.stream.pump(), 250); }

  private open(ctx: AudioContext): void {
    this.bus = ctx.createGain(); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.Q.value = 0.3;
    this.bus.connect(this.tone).connect(this.a.buses.music);
    void this.lib.index().catch(() => undefined);
  }

  update(dt: number, s: Scene): void {
    const ctx = this.a.context;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.bus) this.open(ctx);
    this.clock += dt;
    if (!!s.paused !== this.paused) {
      this.paused = !!s.paused;
      this.bus!.gain.setTargetAtTime(this.paused ? 0.5 : 1, ctx.currentTime, 0.15); this.tone.frequency.setTargetAtTime(this.paused ? 700 : 20000, ctx.currentTime, 0.15);
    }
    const w = s.situation, cue = this.cueOf(s);
    if (w !== this.want) { this.want = w; this.since = 0; if (NEXT[w]) void this.lib.index().then(() => { for (const n of NEXT[w]!) void this.lib.load(n).catch(() => undefined); }).catch(() => undefined); } else this.since += dt;
    let p = this.now;
    if (p?.stream.ended) { this.free.set(p.cue.piece, this.clock + (p.cue.rest ?? 20) * (0.8 + 0.4 * Math.random())); this.left.delete(p.cue.piece); this.now = p = null; }
    if (p && !p.done && p.sit === 'fight' && w === 'fight' && (s.stage ?? 0) > p.stage) this.climb(p);

    const settled = this.since >= (cue?.urgent ? 0.2 : p?.cue.urgent && !p.cue.stay ? 1.2 : SETTLE);
    let at = ctx.currentTime;
    if (p && !p.done && (p.cue.piece !== cue?.piece || (s.radio && !p.cue.urgent))) {
      if (p.sit === 'intro') this.leave(p, at, w === 'none' ? undefined : 0.8); // the news: cut off in the middle of a word
      else if (p.sit === 'fight' && w === 'none') this.finish(p);
      else if (s.radio && !p.cue.urgent) this.leave(p, at);
      else if (settled && !(p.cue.stay && !cue?.urgent)) {
        if (cue?.urgent && p.stream.started) at = p.stream.nextBar(this.lib.pieces[p.cue.piece]?.bar, 0.25);
        this.leave(p, at, cue?.urgent ? Math.min(2.5, p.cue.fadeOut) : undefined);
      } else return;
      p = this.now;
    }
    if (!cue || !settled || (p && (!p.done || !cue.urgent)) || (s.radio && !cue.urgent)) return;
    if (this.since < (cue.wait ?? 0) || this.clock < (this.free.get(cue.piece) ?? 0)) return;
    if (p?.done && p.sit === w) return;
    this.start(w, cue, at);
  }

  private cueOf(s: Scene): Cue | null {
    if (s.situation === 'none' || s.situation === 'safe') return null; // the lounge has a radio of its own
    const c = CUES[s.situation];
    if (s.situation === 'horde') return { ...c, piece: HORDE[(s.turn ?? 0) % 3] };
    if (s.situation === 'explore' && s.dark) return { ...c, piece: 'night' };
    return c;
  }

  private start(sit: Situation, cue: Cue, at: number): void {
    const m = this.lib.pieces[cue.piece];
    if (!m) return; // the index is still on its way
    const ctx = this.a.context!, was = this.left.get(cue.piece);
    // interrupted a moment ago: it goes on, from a bar line
    let from = was && this.clock - was.t < 100 ? was.pos : 0;
    if (from && m.bar) from = Math.max(0, m.bar[0] + Math.round((from - m.bar[0]) / m.bar[1]) * m.bar[1]);
    const stream = new Stream(ctx, this.lib, cue.piece, from, cue.loop ? m.loop : null, this.bus!, at);
    stream.level(cue.level, from ? Math.max(1, cue.fadeIn) : cue.fadeIn, Math.max(at, ctx.currentTime));
    this.now?.stream.stop(3, at);
    this.now = { sit, cue, stream, stage: 0, done: false };
    this.started.push(cue.piece);
  }
  private leave(p: Playing, at: number, secs = p.cue.fadeOut): void {
    if (p.stream.started && (p.cue.rest ?? 0) < 1e8) this.left.set(p.cue.piece, { pos: p.stream.heard(at), t: this.clock });
    if (!p.cue.urgent) this.free.set(p.cue.piece, this.clock + 45);
    p.stream.stop(secs, at); p.done = true;
    if (this.now === p) this.now = null;
  }
  /** the fight's second stage, on the next bar line */
  private climb(p: Playing): void {
    const m = this.lib.pieces[p.cue.piece];
    if (!p.stream.started || !m?.enter2) return;
    p.stage = 1;
    p.stream.jump(m.enter2, m.loop2, p.stream.nextBar(m.bar, 1.2));
  }
  /** he is down: the last bars of the piece, and its own ending */
  private finish(p: Playing): void {
    const m = this.lib.pieces[p.cue.piece];
    if (!m?.out || !p.stream.started) { this.leave(p, this.a.context!.currentTime); return; }
    p.done = true;
    p.stream.jump(m.out, null, p.stream.nextBar(m.bar, 1.2));
  }

  /** A chapter card: a few notes of the theme, unless something else is playing. */
  sting(): void {
    if (!this.a.context || !this.bus || (this.now && this.now.cue.urgent)) return;
    if (this.now) this.leave(this.now, this.a.context.currentTime, 2);
    void this.lib.index().then(() => { if (!this.now) { const cue: Cue = { piece: 'card', level: 0.7, fadeIn: 0.05, fadeOut: 1.5, rest: 5, stay: true }; this.start('none', cue, this.a.context!.currentTime); } }).catch(() => undefined);
  }

  /** what is heard now */
  get playing(): string | null { return this.now ? this.now.cue.piece : null; }
  get heard(): number { return this.now?.stream.heard() ?? 0; }
  /** something that a radio would only disturb */
  get busy(): boolean { return !!this.now && (this.now.cue.urgent === true || this.now.sit === 'hunt'); }
  /** a new game, or back to the menu */
  stop(secs = 0.6): void {
    if (this.now && this.a.context) this.leave(this.now, this.a.context.currentTime, secs);
    this.now = null; this.want = 'none'; this.since = 0; this.free.clear(); this.left.clear();
  }
}
