/**
 * Music, used sparingly: five short pieces, streamed, each heard once and followed by a long silence. An ordinary fight has
 * none; there the infected are the sound. Credits: docs/AUDIO_CREDITS.md.
 */
import type { MusicMood } from '../sim/shared';
import type { AudioManager } from './AudioManager';

type Piece = 'morning' | 'night' | 'invigilator' | 'booth' | 'dawn';
interface Cue { piece: Piece; /** linear level */ level: number; /** silence after it before it may come back */ rest: number; fadeIn: number }

const BASE = `${import.meta.env.BASE_URL}audio/music/`;
const CUES: Partial<Record<MusicMood | 'opening', Cue>> = {
  opening: { piece: 'morning', level: 0.5, rest: 1e9, fadeIn: 1.5 },
  explore: { piece: 'night', level: 0.42, rest: 420, fadeIn: 9 },
  tension: { piece: 'night', level: 0.55, rest: 420, fadeIn: 6 },
  boss: { piece: 'invigilator', level: 0.7, rest: 45, fadeIn: 4 },
  safe: { piece: 'booth', level: 0.5, rest: 600, fadeIn: 4 },
  finale: { piece: 'dawn', level: 0.85, rest: 200, fadeIn: 5 },
};

interface Playing { piece: Piece; cue: Cue; el: HTMLAudioElement; src: MediaElementAudioSourceNode; gain: GainNode; dying: boolean }

export class Score {
  private now: Playing | null = null;
  private free = new Map<Piece, number>();
  private mood: string = 'none';
  private hold = 0;
  started: Piece[] = [];
  constructor(private a: AudioManager) {}

  /** `night` keeps the dark piece out of the daylight; `opening` is the quiet morning before anything has happened. */
  update(dt: number, mood: MusicMood, night: boolean, opening: boolean): void {
    const ctx = this.a.context;
    if (!ctx || !this.a.isReady) return;
    const m = opening ? 'opening' : mood;
    if (m !== this.mood) { this.mood = m; this.hold = m === 'boss' || m === 'finale' || m === 'opening' ? 0.5 : 6; } // a short visit to a mood starts nothing
    if (this.hold > 0) { this.hold -= dt; if (this.hold > 0 && this.now && !this.now.dying && this.keeps(m)) return; }
    const cue = CUES[m as keyof typeof CUES];
    if (this.now && !this.now.dying && this.now.piece !== cue?.piece && !(m === 'tension' || m === 'explore' ? false : this.keeps(m))) this.fade(this.now, m === 'horde' ? 2.5 : 4);
    if (!cue || this.now || this.hold > 0) return;
    if (cue.piece === 'night' && !night) return;
    if (ctx.currentTime < (this.free.get(cue.piece) ?? 0)) return;
    this.start(cue);
  }
  /** the booth and the dawn are allowed to finish */
  private keeps(m: string): boolean { return !!this.now && m !== 'horde' && m !== 'boss' && m !== 'none' && (this.now.piece === 'booth' || this.now.piece === 'dawn'); }

  private start(cue: Cue): void {
    const ctx = this.a.context!, el = new Audio(`${BASE}${cue.piece}.mp3`);
    el.preload = 'auto';
    const src = ctx.createMediaElementSource(el), gain = ctx.createGain(), p: Playing = { piece: cue.piece, cue, el, src, gain, dying: false };
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.setTargetAtTime(cue.level, ctx.currentTime, cue.fadeIn / 3);
    src.connect(gain).connect(this.a.buses.music);
    this.now = p; this.started.push(cue.piece);
    this.free.set(cue.piece, 1e12);
    el.addEventListener('ended', () => this.end(p));
    el.addEventListener('error', () => this.end(p, 60));
    void el.play().catch(() => this.end(p, 20));
  }
  private fade(p: Playing, secs: number): void {
    const t = this.a.context!.currentTime;
    p.dying = true;
    p.gain.gain.cancelScheduledValues(t); p.gain.gain.setTargetAtTime(0, t, secs / 3);
    setTimeout(() => this.end(p), secs * 1000 + 200);
  }
  private end(p: Playing, wait?: number): void {
    if (this.now !== p) return;
    p.el.pause(); p.el.removeAttribute('src'); p.el.load();
    p.src.disconnect(); p.gain.disconnect();
    this.free.set(p.piece, (this.a.context?.currentTime ?? 0) + (wait ?? p.cue.rest));
    this.now = null;
  }
  /** what is heard now */
  get playing(): string | null { return this.now && !this.now.dying ? this.now.piece : null; }
  stop(): void { if (this.now) this.end(this.now, 5); this.mood = 'none'; }
}
