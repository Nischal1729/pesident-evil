/**
 * The place: a college campus beside Bangalore's Ring Road, from a clear morning through a wet night to the next dawn.
 * Two or three long recordings lie under everything; over them single birds, horns, dogs and thunder come now and then
 * from somewhere definite. Sparse on purpose: what is heard all the time stops being heard, or starts to annoy.
 */
import { orrPoint } from '../world/layout';
import type { AudioManager, P3 } from './AudioManager';
import type { BedName, SoundName } from './sounds';

export interface PlaceState {
  /** World.timeOfDay: 0 morning, 0.5 dusk, 1 the middle of the night, 1.5 dawn */
  time: number;
  rain: number;
  power: number;
  /** infected close by, 0 … 1: birds fall silent and the city is not listened to */
  fear: number;
  /** a cutscene or menu: beds only */
  quiet: boolean;
}

const db = (v: number): number => Math.pow(10, v / 20);
const ramp = (x: number, a: number, b: number): number => Math.min(1, Math.max(0, (x - a) / (b - a)));

const FOOD: P3 = { x: -13, y: 2, z: 40 };

interface Bed { name: BedName; db: number; gain: GainNode | null; now: number; loading: boolean; srcs: AudioBufferSourceNode[]; idle: number }
type Where = 'tree' | 'sky' | 'yard' | 'road' | 'far' | 'wall' | 'food';
interface Voice { name: SoundName; where: Where; /** times a minute, by day / dusk and dawn / night */ rate: [number, number, number]; gap: number; vol?: number }

const VOICES: Voice[] = [
  { name: 'crow', where: 'tree', rate: [1.5, 1.8, 0.02], gap: 14 },
  { name: 'myna', where: 'tree', rate: [0.7, 0.8, 0], gap: 25 },
  { name: 'koel', where: 'tree', rate: [0.35, 0.8, 0.03], gap: 45 },
  { name: 'kite', where: 'sky', rate: [0.35, 0.1, 0], gap: 60 },
  { name: 'parakeet', where: 'sky', rate: [0.25, 0.9, 0], gap: 40 },
  { name: 'squirrel', where: 'tree', rate: [0.4, 0.1, 0], gap: 60 },
  { name: 'bulbul', where: 'tree', rate: [0.45, 0.7, 0], gap: 35 },
  { name: 'barbet', where: 'tree', rate: [0.4, 0.5, 0], gap: 60 },
  { name: 'broom', where: 'yard', rate: [0.12, 0.05, 0], gap: 150 },
  { name: 'lapwing', where: 'far', rate: [0.05, 0.15, 0.18], gap: 90 },
  { name: 'owlet', where: 'tree', rate: [0, 0.15, 0.4], gap: 55 },
  { name: 'gecko', where: 'wall', rate: [0, 0.15, 0.45], gap: 50 },
  { name: 'dogs', where: 'far', rate: [0.05, 0.25, 0.6], gap: 45 },
  { name: 'horn', where: 'road', rate: [2.2, 2.6, 0.5], gap: 7 },
  { name: 'auto', where: 'road', rate: [0.8, 0.8, 0.12], gap: 25 },
  { name: 'bus', where: 'road', rate: [0.5, 0.5, 0.05], gap: 40 },
  { name: 'bike', where: 'road', rate: [0.45, 0.5, 0.12], gap: 35 },
  { name: 'temple', where: 'far', rate: [0.04, 0.22, 0], gap: 150 },
  { name: 'ambulance', where: 'road', rate: [0.02, 0.05, 0.08], gap: 240 },
  { name: 'cooker', where: 'food', rate: [0.12, 0.12, 0], gap: 120 },
  { name: 'vessels', where: 'food', rate: [0.25, 0.25, 0.15], gap: 60 },
];

export class Place {
  private beds: Bed[] = ([['bed_day', -42], ['bed_dusk', -42], ['bed_night', -44], ['road', -47], ['fan', -50], ['rain_open', -35], ['rain_tin', -35], ['rain_leaf', -38]] as [BedName, number][])
    .map(([name, d]) => ({ name, db: d, gain: null, now: 0, loading: false, srcs: [], idle: 0 }));
  private outside: BiquadFilterNode | null = null;
  private inside: GainNode | null = null;
  private wait = new Map<SoundName, number>();
  private t = 0;
  private hush = 0;
  stats: Record<string, number> = {};

  constructor(private a: AudioManager) {}

  update(dt: number, s: PlaceState): void {
    const ctx = this.a.context;
    if (!ctx || !this.a.isReady) return;
    if (!this.outside) {
      this.outside = ctx.createBiquadFilter(); this.outside.type = 'lowpass'; this.outside.frequency.value = 18000; this.outside.Q.value = 0.3;
      this.outside.connect(this.a.buses.amb);
      this.inside = ctx.createGain(); this.inside.connect(this.a.buses.amb);
    }
    this.t -= dt;
    if (this.t > 0) return;
    const step = 0.25 - this.t; this.t = 0.25;
    const sp = this.a.space, indoor = sp.indoor, day = 1 - ramp(s.time, 0.3, 0.5) + ramp(s.time, 1.4, 1.5), night = ramp(s.time, 0.5, 0.7) * (1 - ramp(s.time, 1.25, 1.42)), dusk = Math.max(0, 1 - day - night);
    this.hush += (Math.max(s.fear, 0) - this.hush) * Math.min(1, step * 0.6);
    this.outside.frequency.setTargetAtTime(18000 * Math.pow(0.05, indoor), ctx.currentTime, 0.3);
    const dry = 1 - 0.7 * s.rain;
    const want: Partial<Record<BedName, number>> = {
      bed_day: day * dry, bed_dusk: dusk * dry * 0.9, bed_night: night * dry * (1 - 0.35 * indoor), road: (0.35 + 0.65 * Math.max(day, dusk)) * dry,
      fan: indoor * (s.power > 0.5 ? 1 : 0), rain_open: s.rain * (1 - 0.45 * sp.roofed), rain_tin: s.rain * indoor * (sp.height < 5 ? 1 : 0.5), rain_leaf: s.rain * (1 - indoor) * 0.8,
    };
    for (const b of this.beds) this.bed(b, (want[b.name] ?? 0) * (b.name.startsWith('bed') ? 1 - 0.4 * this.hush : 1), step);
    if (s.quiet) return;
    for (const v of VOICES) {
      let w = this.wait.get(v.name);
      if (w === undefined) this.wait.set(v.name, (w = v.gap * (0.2 + Math.random())));
      w -= step; this.wait.set(v.name, w);
      if (w > 0) continue;
      const animal = v.where === 'tree' || v.where === 'sky' || v.where === 'wall';
      const rate = (v.rate[0] * day + v.rate[1] * dusk + v.rate[2] * night) * (animal ? (1 - 0.85 * s.rain) * (1 - 0.9 * this.hush) : (1 - 0.4 * s.rain) * (1 - 0.6 * this.hush));
      if (Math.random() < (rate * step) / 60 * 1.6) { this.call(v); this.wait.set(v.name, v.gap); }
    }
  }

  /** Thunder for a flash: near ones crack, far ones roll. */
  lightning(delay: number, strength: number): void {
    this.a.play(strength > 0.55 ? 'thunder' : 'thunder_far', { delay, volume: (0.55 + 0.45 * strength) * (1 - 0.45 * this.a.space.indoor), pitch: 0.94 + Math.random() * 0.1 });
  }

  private call(v: Voice): void {
    const l = this.a.listener, r = Math.random() * Math.PI * 2, indoor = this.a.space.indoor;
    let p: P3, vol = v.vol ?? 1;
    if (v.where === 'tree') { const d = 9 + Math.random() * 26; p = { x: l.x + Math.cos(r) * d, y: 5 + Math.random() * 6, z: l.z + Math.sin(r) * d }; }
    else if (v.where === 'sky') { const d = 20 + Math.random() * 40; p = { x: l.x + Math.cos(r) * d, y: 30 + Math.random() * 25, z: l.z + Math.sin(r) * d }; }
    else if (v.where === 'yard') { const d = 20 + Math.random() * 14; p = { x: l.x + Math.cos(r) * d, y: l.y - 1, z: l.z + Math.sin(r) * d }; }
    else if (v.where === 'wall') { const d = 3 + Math.random() * 6; p = { x: l.x + Math.cos(r) * d, y: l.y + 1.2, z: l.z + Math.sin(r) * d }; }
    else if (v.where === 'food') { if (Math.hypot(FOOD.x - l.x, FOOD.z - l.z) > 45) return; p = FOOD; }
    else if (v.where === 'road') { const q = orrPoint(-160 + Math.random() * 340, Math.random() * 16 - 8); p = { x: q[0], y: 2, z: q[1] }; } // the Ring Road along the front
    else { const d = 80 + Math.random() * 60; p = { x: l.x + Math.cos(r) * d, y: 3, z: l.z + Math.sin(r) * d }; }
    if (indoor > 0.5 && v.where !== 'wall') vol *= 0.4;
    this.a.play(v.name, { position: p, volume: vol, open: v.where !== 'wall' && v.where !== 'food' });
    this.stats[v.name] = (this.stats[v.name] ?? 0) + 1;
  }

  /** A bed fades in when it is wanted and is dropped from memory a while after it is not. */
  private bed(b: Bed, k: number, step: number): void {
    const ctx = this.a.context!;
    if (k > 0.02 && !b.gain && !b.loading && this.a.bank.count(b.name)) {
      b.loading = true;
      void this.a.bank.take(b.name, 0).then((t) => {
        b.loading = false;
        if (!t || !this.a.context) return;
        const g = (b.gain = ctx.createGain()); g.gain.value = 0;
        g.connect(b.name === 'fan' || b.name === 'rain_tin' ? this.inside! : this.outside!);
        // the same recording twice, half its length apart, left and right: wide, and the ear finds no loop
        for (const side of [-1, 1]) {
          const s = ctx.createBufferSource(), p = ctx.createStereoPanner();
          s.buffer = t.buf; s.loop = true; s.loopStart = t.at; s.loopEnd = t.at + t.dur; s.playbackRate.value = side < 0 ? 1 : 0.985;
          p.pan.value = side * 0.75;
          s.connect(p).connect(g); s.start(0, t.at + (side < 0 ? 0 : t.dur / 2));
          b.srcs.push(s);
        }
      });
    }
    if (!b.gain) return;
    if (Math.abs(k - b.now) > 0.01) { b.now = k; b.gain.gain.setTargetAtTime(k * db(b.db + 24), ctx.currentTime, 1.4); }
    b.idle = k > 0.02 ? 0 : b.idle + step;
    if (b.idle > 12) { for (const s of b.srcs) { s.stop(); s.disconnect(); } b.srcs = []; b.gain.disconnect(); b.gain = null; b.now = 0; b.idle = 0; }
  }

  stop(): void { for (const b of this.beds) { for (const s of b.srcs) { try { s.stop(); } catch { /* never started */ } s.disconnect(); } b.srcs = []; b.gain?.disconnect(); b.gain = null; b.now = 0; } this.wait.clear(); }
  get playing(): string[] { return this.beds.filter((b) => b.gain && b.now > 0.02).map((b) => b.name); }
}
