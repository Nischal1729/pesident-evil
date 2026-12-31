/**
 * Music in the world: the campus radio on small loudspeakers (the lounge, the food counter, an auto's stereo, the monitor by
 * Meera's booth), and the fest stage, where somebody left the backing track running. The station is one broadcast: it goes on
 * whether anybody listens or not, songs with a pause between them, and every set plays the same moment of it.
 */
import { CAMPAIGN_SPOTS as S } from '../sim/campaign/spots';
import type { World } from '../sim/World';
import { DRESSING_ANCHORS } from '../world/dressing/anchors';
import { AUTOS } from '../world/hot';
import type { AudioManager, P3 } from './AudioManager';
import { type Library, Stream } from './stream';

interface Station { songs: string[]; /** seconds between them */ gap: number; stream: Stream | null; song: string; /** highpass, lowpass, the ring of the box */ tone: [number, number, number]; input: GainNode | null; end: AudioNode | null; until: number }
interface Set { st: Station; at: P3; /** linear, at arm's length */ level: number; /** heard up to here */ reach: number; /** needs the mains */ mains: boolean; id: string; gain: GainNode | null; wall: BiquadFilterNode | null; pan: PannerNode | null; now: number }

const at = (id: string): P3 | null => { const q = DRESSING_ANCHORS.search.find((s) => s.id === id); return q ? { x: q.pos[0], y: q.pos[1] + 1.1, z: q.pos[2] } : null; };
const station = (songs: string[], gap: number, tone: Station['tone']): Station => ({ songs, gap, stream: null, song: '', tone, input: null, end: null, until: 0 });

export class Radio {
  private air = station(['air_tu', 'air_owl', 'air_main', 'air_once', 'air_3am', 'air_beparvah'], 38, [280, 4300, 6]);
  private stage = station(['stage'], 50, [95, 7500, 2]);
  private sets: Set[] = [];
  private clock = 0;
  private tick = 0;
  private hush = 1;
  /** how loud it is at the ear, 0..1 */
  heard = 0;

  constructor(private a: AudioManager, private lib: Library) { setInterval(() => { this.air.stream?.pump(); this.stage.stream?.pump(); }, 250); }

  /** where the sets stand, once the world is built */
  private place(w: World): void {
    const put = (id: string, st: Station, p: P3 | null, level: number, reach: number, mains: boolean): void => { if (p) this.sets.push({ id, st, at: p, level, reach, mains, gain: null, wall: null, pan: null, now: 0 }); };
    const chai = S.loungeSpots.perks[2].pos, booth = S.booth.pos;
    put('lounge', this.air, { x: chai[0], y: chai[1] + 1.2, z: chai[2] }, 0.65, 24, false);
    put('counter', this.air, at('s_thindies') ?? { x: S.night.perks[0].pos[0], y: 1.2, z: S.night.perks[0].pos[2] }, 0.9, 30, true);
    put('booth', this.air, { x: booth[0], y: booth[1] + 2, z: booth[2] }, 0.65, 16, true);
    put('stage', this.stage, at('s_audi_stage'), 1, 46, true);
    // the first auto inside the main gate
    const g = w.gates.find((q) => q.id === 'main') ?? w.gates[0], from = (q: P3): [number, number] => [q.x - (g.a[0] + g.b[0]) / 2, q.z - (g.a[1] + g.b[1]) / 2];
    const inside = g ? AUTOS.filter((q) => { const [x, z] = from(q); return x * g.inward[0] + z * g.inward[1] > 15; }) : [], best = inside.sort((p, q) => Math.hypot(...from(p)) - Math.hypot(...from(q)))[0] ?? null;
    put('auto', this.air, best, 0.75, 28, false);
  }

  update(dt: number, w: World, quiet: boolean): void {
    const ctx = this.a.context;
    if (!ctx || ctx.state !== 'running') return;
    if (!this.sets.length) this.place(w);
    this.clock += dt; this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = 0.12;
    const l = this.a.listener, t = ctx.currentTime, sh = w.shared, near = w.zombies.reduce((n, z) => n + (z.alive && !z.dormant && Math.hypot(z.pos.x - l.x, z.pos.z - l.z) < 14 ? 1 : 0), 0);
    // speech first, then a fight, then the score
    const aim = quiet ? 0 : (this.a.voices2.speaking ? 0.45 : 1) * (near > 3 ? 0.4 : 1);
    this.hush += (aim - this.hush) * (aim < this.hush ? 0.25 : 0.06);
    if (this.hush < 0.01 && !aim) this.hush = 0;
    // the stage has current once the breakers of the block are in, until Meera takes the desk; after that the monitor by her booth plays
    const stage = sh.mode !== 'campaign' || (sh.chapter === 3 && sh.things.breaker2?.state === 'done' && (sh.things.av_desk?.state ?? 'ready') === 'ready');
    const live = (s: Set): boolean => (!s.mains || w.env.power > 0.5) && (s.id === 'stage' ? stage : s.id === 'booth' ? !stage : true);
    this.heard = 0;
    for (const st of [this.air, this.stage]) {
      let any = false;
      for (const s of this.sets) if (s.st === st) {
        const d = Math.hypot(s.at.x - l.x, s.at.y - l.y, s.at.z - l.z), dy = Math.abs(s.at.y - l.y), k = live(s) && d < s.reach && dy < 6 ? (2.5 / Math.max(2.5, d)) * Math.min(1, (1 - d / s.reach) * 3) : 0;
        const wall = k > 0 && this.a.wall(s.at, s.id === 'auto' ? 2.4 : 0.8), g = s.level * k * this.hush * (wall ? 0.4 : 1);
        if (g > 0.002) { any = true; this.wire(ctx, s); }
        if (s.gain) {
          s.gain.gain.setTargetAtTime(g, t, g < s.now ? 0.15 : 0.35); s.now = g;
          s.wall!.frequency.setTargetAtTime(wall ? 900 : Math.min(st.tone[1], 14000 / (1 + d / 20)), t, 0.2);
        }
        if (st.stream?.started) this.heard = Math.max(this.heard, g / 0.8);
      }
      if (any) st.until = t + 3;
      this.run(ctx, st, t);
    }
  }

  /** Tune in to the moment the broadcast has got to; switch off a little after nobody is near. */
  private run(ctx: AudioContext, st: Station, t: number): void {
    if (st.stream && (st.stream.ended || t > st.until)) { st.stream.stop(0.3); st.stream = null; }
    if (st.stream || t > st.until || !st.input) return;
    const P = this.lib.pieces;
    if (!P[st.songs[0]]) { void this.lib.index().catch(() => undefined); return; }
    let x = this.clock % st.songs.reduce((n, s) => n + P[s].s + st.gap, 0);
    for (const s of st.songs) {
      if (x < P[s].s) {
        if (P[s].s - x < 3) return;
        st.stream = new Stream(ctx, this.lib, s, x, null, st.input); st.stream.level(1, x > 1 ? 0.6 : 0.05); st.song = s;
        return;
      }
      x -= P[s].s + st.gap;
      if (x < 0) return; // the pause between two songs
    }
  }

  private wire(ctx: AudioContext, s: Set): void {
    const st = s.st;
    if (!st.input) {
      const f = (type: BiquadFilterType, hz: number, db = 0, q = 0.7): BiquadFilterNode => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.gain.value = db; n.Q.value = q; return n; };
      st.input = ctx.createGain();
      const end = f('peaking', 1500, st.tone[2], 1.1);
      st.input.connect(f('highpass', st.tone[0])).connect(f('lowpass', st.tone[1])).connect(end);
      st.end = end;
    }
    if (s.gain) return;
    s.gain = ctx.createGain(); s.gain.gain.value = 0;
    s.wall = ctx.createBiquadFilter(); s.wall.type = 'lowpass'; s.wall.frequency.value = st.tone[1];
    s.pan = ctx.createPanner(); s.pan.panningModel = 'HRTF'; s.pan.distanceModel = 'linear'; s.pan.rolloffFactor = 0;
    s.pan.positionX.value = s.at.x; s.pan.positionY.value = s.at.y; s.pan.positionZ.value = s.at.z;
    st.end!.connect(s.gain).connect(s.wall).connect(s.pan);
    this.a.musicAt(s.pan, s.wall, st === this.stage ? 'hall' : 'room', st === this.stage ? 0.5 : 0.2);
  }

  /** the song on the air, if one is heard (tests) */
  get playing(): string | null { const s = [this.air, this.stage].find((q) => q.stream?.started && this.sets.some((p) => p.st === q && p.now > 0.01)); return s ? s.song : null; }
  get where(): { id: string; at: P3; now: number }[] { return this.sets.map((s) => ({ id: s.id, at: s.at, now: s.now })); }
  stop(): void {
    for (const st of [this.air, this.stage]) { st.stream?.stop(0.3); st.stream = null; st.until = 0; }
    for (const s of this.sets) { s.gain?.disconnect(); s.wall?.disconnect(); s.pan?.disconnect(); }
    for (const st of [this.air, this.stage]) st.end?.disconnect();
    this.sets = []; this.heard = 0; this.clock = 0;
  }
}
