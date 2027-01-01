import { Vector3 } from 'three';
import { BARKS } from '../audio/barks';
import { align, mouthAt, spread, VISEMES, type Sound } from '../audio/visemes';
import type { Voices } from '../audio/voices';
import type { CharacterManager } from '../render/Characters';
import type { Mood } from '../render/chars/face';
import type { CharView } from '../render/chars/view';
import type { Survivor } from '../sim/actors';
import { SCRIPT, SPEAKERS } from '../sim/campaign/script';
import type { World } from '../sim/World';
import { ActorView } from './Cutscenes';

const first = (s: string): string => s.split(' ')[0].toLowerCase();
/** how a short call is meant: what the face does with it */
const TONE: Record<string, [Mood, number]> = { urgent: ['worried', 0.55], shouted: ['afraid', 0.6], tired: ['tired', 0.8], whispered: ['worried', 0.3] };
/** the faces they make in danger */
const NERVE: Record<string, [Mood, number]> = { rahul: ['afraid', 0.42], ananya: ['focused', 0.9], manjunath: ['stern', 0.85] };
const ME = 'player';

/**
 * Whoever speaks moves their lips with the recording (squad mates, the cast of a scene, the player's own calls), and outside of scenes the squad's faces live:
 * they look at who is speaking, at the infected that is close, at each other; they are afraid, hurt, tired.
 */
export class Lips {
  private now = new Map<string, { t: number; buf: AudioBuffer; loud: number }>();
  /** the sounds of the lines being spoken */
  private tracks = new Map<string, Sound[]>();
  private said: { id: string; t: number } | null = null;
  private mouth = new Float32Array(VISEMES.length);
  /** who is speaking at the moment: line and loudness, by name */
  private talks = new Map<string, { id: string; t: number; loud: number }>();
  private quiet = new Set<string>();
  private tick = 0;
  private looks = new Map<number, { at: Vector3; until: number }>();

  constructor(private voices: Voices, private durations: Record<string, number>) {}

  /** Returns the way to stop listening. */
  attach(world: World): () => void { this.said = null; this.tracks.clear(); this.looks.clear(); return world.events.on('voice', (e) => { this.said = { id: e.id, t: world.time }; }); }

  /** Before the characters are posed. */
  update(dt: number, world: World, chars: CharacterManager): void {
    this.voices.spoken(this.now);
    this.talks.clear();
    for (const [id, p] of this.now) {
      if (!this.tracks.has(id)) { const text = SCRIPT[id]?.text ?? BARKS[id]?.text ?? ''; this.tracks.set(id, text ? align(p.buf, text) : []); }
      const n = this.who(id);
      if (n) this.talks.set(n, { id, t: p.t, loud: p.loud });
    }
    // no sound running (yet): the words are on screen all the same
    if (!this.now.size && this.said) {
      const { id } = this.said, t = world.time - this.said.t, len = this.durations[id] ?? 0, n = this.who(id);
      if (t < len && n) { if (!this.tracks.has(id)) this.tracks.set(id, spread(SCRIPT[id]?.text ?? '', len)); this.talks.set(n, { id, t, loud: 0.5 }); } else this.said = null;
    }
    for (const id of this.tracks.keys()) if (!this.now.has(id) && this.said?.id !== id) this.tracks.delete(id);
    for (const s of world.survivors) { const v = chars.view(s.id); if (v) this.speak(v, s.id === world.player?.id ? ME : first(s.name)); }
    for (const v of chars.extras) if (v instanceof ActorView && v.def.says) this.speak(v, v.def.id ?? v.def.body);
    if ((this.tick -= dt) < 0) { this.tick = 0.2; this.live(world, chars); }
  }

  private who(id: string): string { const w = SCRIPT[id]?.who; return w ? first(SPEAKERS[w].name) : id.startsWith('b_player') ? ME : id.startsWith('b_') ? id.split('_')[1] : ''; }

  private speak(v: CharView, name: string): void {
    const q = this.talks.get(name), key = `${v.actor.id}`;
    if (!q) { if (this.quiet.delete(key)) { v.face?.say(null); v.mouth = 0; } return; }
    if (!this.quiet.has(key)) { const m = BARKS[q.id]?.mood, tone = m && TONE[m]; if (tone) v.face?.flash(tone[0], tone[1], 1.6); }
    this.quiet.add(key);
    mouthAt(this.tracks.get(q.id) ?? [], q.t + 0.03, this.mouth); // the lips follow with a little delay (Face.tick)
    if (v.face) v.face.say(this.mouth, q.loud); else v.mouth = Math.min(1, this.mouth[7] + this.mouth[8] * 0.7 + this.mouth[9] * 0.5 + this.mouth[10] * 0.8 + this.mouth[11] * 0.4);
  }

  /** Five times a second: where the squad looks and how it feels. Scenes do this for their cast themselves. */
  private live(world: World, chars: CharacterManager): void {
    const talker = world.survivors.find((s) => s.alive && this.talks.has(s.id === world.player?.id ? ME : first(s.name)));
    for (const s of world.survivors) {
      const v = chars.view(s.id), f = v?.face;
      if (!v || !f || v.distance > 16) continue;
      let l = this.looks.get(s.id);
      if (!l) this.looks.set(s.id, (l = { at: new Vector3(), until: 0 }));
      const near = danger(world, s), hurt = 1 - s.health / Math.max(1, s.maxHealth), mine = s.id === world.player?.id;
      // ---- eyes
      if (near) { l.at.set(near.pos.x, near.pos.y + 1.5, near.pos.z); f.look(l.at, mine ? 0 : 0.5); l.until = world.time + 0.8; } else if (talker && talker !== s && close(talker, s, 9)) { chars.view(talker.id)?.eyesAt(l.at); f.look(l.at, mine ? 0.15 : 0.55); l.until = world.time + 0.6; } else if (talker === s) {
        // whoever speaks looks at the others in turn
        if (world.time > l.until) { const o = world.survivors.filter((q) => q !== s && q.alive && close(q, s, 9)), q = o[Math.floor(Math.random() * o.length)]; l.until = world.time + 1.2 + Math.random() * 2; if (q) { chars.view(q.id)?.eyesAt(l.at); f.look(l.at, mine ? 0.15 : 0.5); } }
      } else if (world.time > l.until) {
        // now and then a glance at somebody close by
        const q = Math.random() < 0.12 ? world.survivors.find((o) => o !== s && o.alive && close(o, s, 5)) : undefined;
        if (q) { chars.view(q.id)?.eyesAt(l.at); f.look(l.at, mine ? 0 : 0.4); l.until = world.time + 1 + Math.random() * 1.8; } else f.look(null);
      }
      // ---- mood
      const [m, k]: [Mood, number] = s.downed ? ['pain', 0.7] : near ? NERVE[first(s.name)] ?? ['focused', 0.8] : hurt > 0.55 ? ['pain', 0.25 + (hurt - 0.55) * 0.6] : world.zombies.length ? ['worried', 0.25] : ['calm', 1];
      if (f.mood !== m || m === 'pain') f.set(m, k, near ? 0.35 : 1.4);
      f.sweat = Math.min(1, f.effort * 0.5 + (near ? 0.3 : 0.1));
      f.flush = hurt > 0.5 ? -(hurt - 0.5) : f.effort * 0.5;
    }
  }
}

const close = (a: Survivor, b: Survivor, r: number): boolean => a.pos.distanceToSquared(b.pos) < r * r;
function danger(w: World, s: Survivor): World['zombies'][number] | null {
  let best: World['zombies'][number] | null = null, d = 11 * 11;
  for (const z of w.zombies) { if (z.health <= 0) continue; const q = z.pos.distanceToSquared(s.pos); if (q < d && Math.abs(z.pos.y - s.pos.y) < 2.5) { d = q; best = z; } }
  return best;
}
