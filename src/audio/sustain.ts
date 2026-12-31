/**
 * Sounds that last while something is so: a generator that runs, a siren that draws the infected, a fire. Asked for again
 * every quarter second; what is no longer asked for fades. So nothing can be left running, whatever event went missing.
 */
import type { AudioManager, Handle, P3 } from './AudioManager';
import type { SoundName } from './sounds';

export class Sustain {
  private on = new Map<string, { h: Handle | null; want: boolean; fade: number }>();
  constructor(private a: AudioManager) {}

  begin(): void { for (const s of this.on.values()) s.want = false; }
  /** this one goes on (or starts) */
  hold(key: string, name: SoundName, position: P3, volume = 1, fade = 0.4): void {
    let s = this.on.get(key);
    if (!s) this.on.set(key, (s = { h: null, want: true, fade }));
    s.want = true;
    // out of earshot the mixer declines, or takes it away for something louder: ask again
    if (!s.h || s.h.over) s.h = this.a.play(name, { position, volume, loop: true, fadeIn: 0.25 });
    else s.h.move(position);
  }
  end(): void { for (const [k, s] of this.on) if (!s.want) { s.h?.stop(s.fade); this.on.delete(k); } }
  stop(): void { this.begin(); this.end(); }
  get keys(): string[] { return [...this.on.entries()].filter(([, s]) => s.h && !s.h.over).map(([k]) => k); }
}
