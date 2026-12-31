import type { Voices } from '../audio/voices';
import type { CharacterManager } from '../render/Characters';
import { SCRIPT, SPEAKERS } from '../sim/campaign/script';
import type { World } from '../sim/World';
import { ActorView } from './Cutscenes';

const first = (s: string): string => s.split(' ')[0].toLowerCase();

/** Whoever speaks opens their mouth: squad mates and the cast of a cutscene follow the loudness of the recording. */
export class Lips {
  private levels = new Map<string, number>();
  private open = new Map<string, number>();
  private said: { id: string; t: number } | null = null;

  constructor(private voices: Voices, private durations: Record<string, number>) {}

  /** Returns the way to stop listening. */
  attach(world: World): () => void { this.said = null; return world.events.on('voice', (e) => { this.said = { id: e.id, t: world.time }; }); }

  /** Before the characters are posed. */
  update(dt: number, world: World, chars: CharacterManager): void {
    this.voices.levels(this.levels);
    // no sound running (yet): the words are on screen all the same
    if (!this.levels.size && this.said) {
      const t = world.time - this.said.t, len = this.durations[this.said.id] ?? 0;
      if (t < len) this.levels.set(this.said.id, Math.max(0, Math.sin(t * 17) * 0.5 + Math.sin(t * 27.3 + 1) * 0.35 + 0.1) * (Math.sin(t * 2.1 + 0.4) > -0.75 ? 1 : 0)); else this.said = null;
    }
    const want = new Map<string, number>();
    for (const [id, v] of this.levels) { const who = SCRIPT[id]?.who, n = who ? first(SPEAKERS[who].name) : id.startsWith('b_') ? id.split('_')[1] : ''; if (n) want.set(n, Math.max(want.get(n) ?? 0, v)); }
    for (const n of new Set([...want.keys(), ...this.open.keys()])) {
      const to = want.get(n) ?? 0, o = this.open.get(n) ?? 0, v = o + (to - o) * (1 - Math.exp(-dt * (to > o ? 32 : 18)));
      if (v < 0.005 && !to) this.open.delete(n); else this.open.set(n, v);
    }
    for (const s of world.survivors) if (s.kind === 'npc') { const v = chars.view(s.id); if (v) v.mouth = this.open.get(first(s.name)) ?? 0; }
    for (const v of chars.extras) if (v instanceof ActorView && v.def.says) v.mouth = this.open.get(v.def.id ?? v.def.body) ?? 0;
  }
}
