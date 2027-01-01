/**
 * What is heard of the vehicles: the engines (rideCore.ts, run in an audio worklet), tyres, wind and scraping of the three
 * nearest, and the single sounds: starter, horn, gear lever, falls. Nothing is fetched or runs before somebody comes near one.
 */
import type { GameEvents } from '../core/Events';
import type { Ride } from '../sim/ride/rides';
import type { World } from '../sim/World';
import type { AudioManager, Live, P3 } from './AudioManager';
import { GROUND_OF, P, rideCore, VOICE_OF } from './rideCore';
import type { Sound, SoundName } from './sounds';

const CH = 3, NEAR = 75;
/** level of a whole vehicle: at full throttle some 7 dB under a gunshot, at idle about as loud as one's own steps */
const OWN: Sound = { db: -16, ref: 6, roll: 0.55, rev: 0.3 };
const HORNS: Record<string, [SoundName, number]> = { scooter: ['horn_scooter', 1], motorcycle: ['horn_bike', 1.06], fast: ['horn_big', 1.05], classic: ['horn_big', 0.92], retro: ['horn_scooter', 0.86], auto: ['horn_scooter', 0.74], car: ['horn_big', 1.22] };
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
/** what an engine does beside what its machine says: a start flares up, a failed one coughs, an empty tank splutters */
interface Turn { kind: 'flare' | 'cough' | 'dry'; t: number }

export class RideSound {
  private node: AudioWorkletNode | null = null;
  private job: Promise<void> | null = null;
  private out: Live[] = [];
  private on: (number | 0)[] = Array(CH).fill(0);
  private was = new Map<number, { gear: number; horn: number; x: number; z: number; rough: number }>();
  private turn = new Map<number, Turn>();
  private ear: P3 | null = null;
  private idle = 0;
  private stale = 0;
  private tick = 0;
  /** what was sent last, for tests */
  readonly sent: Float64Array[] = Array.from({ length: CH }, () => new Float64Array(P.n));

  constructor(private a: AudioManager) {}
  get running(): boolean { return !!this.node; }

  private load(): Promise<void> {
    return (this.job ??= (async () => {
      const ctx = this.a.context!, at = await this.a.bank.extra('ride') as Record<string, [number, number][]>;
      const sets: Record<string, { data: Float32Array; at: [number, number][] }> = {};
      for (const [k, list] of Object.entries(at)) {
        const t = this.a.bank.ready(`grain_${k}`)[0]; if (!t) continue;
        // the pieces are counted from a tick in front of them, at the rate they were cut with
        const d = t.buf.getChannelData(0), q = ctx.sampleRate / 44100; let i = 0; while (i < d.length && Math.abs(d[i]) < 0.12) i++;
        sets[k] = { data: d.slice(i), at: list.map(([s, l]) => [Math.round(s * q), Math.floor(l * q)]) };
      }
      const code = `const make=${rideCore.toString()};registerProcessor('ride',class extends AudioWorkletProcessor{constructor(o){super();this.c=make(sampleRate,o.processorOptions);this.port.onmessage=(e)=>{for(const q of e.data)this.c.set(q[0],q[1])}}process(i,o){for(let k=0;k<o.length;k++)this.c.render(k,o[k][0]);return true}})`;
      const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      const n = new AudioWorkletNode(ctx, 'ride', { numberOfInputs: 0, numberOfOutputs: CH, outputChannelCount: Array(CH).fill(1), processorOptions: sets });
      this.out = Array.from({ length: CH }, (_, i) => this.a.source(n, i, OWN));
      this.node = n;
    })().catch((e) => { console.warn('[audio] vehicles', e); }));
  }

  /** An event of a vehicle (Rides.tell). `p`: where, left out for the player's own. */
  act(e: GameEvents['ride'], own: boolean): void {
    void this.load();
    const a = this.a, v = e.v, p: P3 | undefined = own ? undefined : { x: e.position.x, y: e.position.y, z: e.position.z };
    const play = (n: SoundName, volume = 1, pitch = 1, delay = 0): void => { a.play(n, { position: p, volume, pitch, delay }); };
    const car = e.kind === 'car', body = car || e.kind === 'auto', big = e.kind === 'fast' || e.kind === 'classic' ? 0.88 : e.kind === 'scooter' || e.kind === 'retro' ? 1.12 : body ? 0.8 : 1;
    switch (e.act) {
      case 'on': if (car) { play('door_metal', 0.5, 1.25); play('bang', 0.45, 0.85, 0.3); play('cloth', 1, 1, 0.1); break; } play('cloth', 1.3); play('latch', 0.55, 1.25 * big, 0.32); break;
      case 'off': if (car) { play('latch', 0.6, 0.9); play('bang', 0.5, 0.8, 0.35); break; } play('latch', 0.55, 1.1 * big); play('cloth', 1.2, 1, 0.15); break;
      case 'kick': play('kick', body ? 0.8 : 1, big); if (car) { play('kick', 0.7, 0.9, 0.22); play('kick', 0.7, 0.96, 0.43); } break;
      case 'catch': this.turn.set(e.id, { kind: 'flare', t: 0 }); break;
      case 'fail': this.turn.set(e.id, { kind: 'cough', t: 0 }); break;
      case 'dry': this.turn.set(e.id, { kind: 'dry', t: 0 }); break;
      case 'bump': play('land', clamp(v / 5, 0.25, 1.1), 0.85 * big); if (v > 2.5) play('steel', clamp(v / 9, 0.2, 0.8), 0.9, 0.03); if (body && v > 5) { play('gate_hit', clamp(v / 14, 0.4, 1.1), 1.05, 0.01); if (v > 9) play('smash', 0.5, 1.2, 0.05); } break;
      case 'land': play('land', clamp(v / 5, 0.5, 1.4), 0.75); play('bang', clamp((v - 2) / 9, 0.1, 0.7), 0.72); play('steel', clamp(v / 12, 0.15, 0.7), 0.85, 0.05); break;
      case 'ram': play('blow', clamp(v / 12, 0.5, 1.2), 0.8); play('hit_flesh', clamp(v / 10, 0.6, 1.3), 0.75, 0.02); play('steel', clamp(v / 25, 0.1, 0.5), 1, 0.03); break;
      case 'crash': {
        const k = clamp(v / 12, 0.45, 1.25);
        play('bang', k * 1.2, 0.78); play('gate_hit', k, 1.1, 0.02); play('steel', k, 0.8, 0.06); play('steel', k * 0.7, 1.05, 0.3 + Math.random() * 0.2); play('fall', k, 0.9, 0.35);
        if (v > 8) { play('smash', 0.55, 1.25, 0.04); play('hit_metal', k, 0.8, 0.5); }
        break;
      }
      case 'grab': play('fall', 1.2, 0.9, 0.15); play('bang', 0.5, 0.9, 0.25); play('cloth', 1.5); break;
      case 'lift': play('steel', 0.45, 0.8); play('land', 0.5, 0.8, 0.3); play('cloth', 1.2); break;
      // v: what is wrong with it (tuning.ts GARAGE.why): a locked handlebar, a dead switch, a starter that turns for nothing
      case 'try':
        if (v < 1) { play('latch', 0.8, 0.9); play('steel', 0.3, 1.35, 0.1); play('latch', 0.7, 1.02, 0.27); }
        else if (v < 2) { play('dry', 0.8, 0.72); play('dry', 0.7, 0.76, 0.3); }
        else { play('kick', 0.9, big); play('kick', 0.75, big * 1.05, 0.62); }
        break;
      case 'fill': play('pour', 1.1); play('latch', 0.5, 1.3, 0.9); break;
      case 'fix': play('toolbox', 0.9); play('steel', 0.6, 1.1, 0.35); play('latch', 0.6, 1, 0.7); break;
      case 'stop': break;
    }
  }

  /** Every frame. `calm`: a scene plays, the camera is not behind the rider. */
  update(dt: number, w: World, calm: boolean): void {
    const ctx = this.a.context, l = this.a.listener; if (!ctx) return;
    this.stale = 0;
    const list = w.rides.list;
    if (!this.node) { if (list.some((r) => Math.hypot(r.m.x - l.x, r.m.z - l.z) < 30 && (r.on || r.marked || r.seats[0]))) void this.load(); this.ear = { ...l }; return; }
    const me = w.localPlayerId, h = Math.max(dt, 1e-3);
    // the ear moves too: what comes closer sounds higher
    const ex = this.ear ? clamp((l.x - this.ear.x) / h, -60, 60) : 0, ez = this.ear ? clamp((l.z - this.ear.z) / h, -60, 60) : 0;
    this.ear = { x: l.x, y: l.y, z: l.z };
    const heard = list.map((r) => ({ r, own: !calm && r.seats.includes(me), d: Math.hypot(r.m.x - l.x, r.m.y - l.y, r.m.z - l.z) }))
      .filter((q) => q.own || (q.d < NEAR && (q.r.on || q.r.m.speed > 0.4 || this.turn.has(q.r.id)))).sort((p, q) => (q.own ? 1 : 0) - (p.own ? 1 : 0) || p.d - q.d).slice(0, CH);
    // a vehicle keeps its channel as long as it is heard
    for (let i = 0; i < CH; i++) if (this.on[i] && !heard.some((q) => q.r.id === this.on[i])) { this.on[i] = 0; this.sent[i].fill(0); this.send(i); }
    for (const q of heard) if (!this.on.includes(q.r.id)) { const i = this.on.indexOf(0); if (i >= 0) this.on[i] = q.r.id; }
    for (const [id, t] of this.turn) { t.t += dt; if (t.t > 1.3) this.turn.delete(id); }
    this.tick++;
    for (const { r, own, d } of heard) {
      const i = this.on.indexOf(r.id); if (i < 0) continue;
      this.fill(this.sent[i], r, own, d, w, ex, ez, h);
      if (this.tick % 2 === 0) this.send(i);
      const at = own ? null : { x: r.m.x, y: r.m.y + 0.5, z: r.m.z };
      this.out[i].put(at);
      this.single(r, own, at);
    }
    // the worklet is only connected while there is something to hear
    this.idle = heard.length ? 0 : this.idle + dt;
    for (const o of this.out) o.open(this.idle < 1.5);
  }

  /** Every frame, in the menus too: a paused game holds its breath. */
  rest(dt: number): void { if (!this.node || this.stale > 0.2) return; this.stale += dt; if (this.stale > 0.2) for (let i = 0; i < CH; i++) this.node.port.postMessage([[i, Array(P.n).fill(0)]]); }

  private send(i: number): void { this.node!.port.postMessage([[i, Array.from(this.sent[i])]]); }

  private fill(s: Float64Array, r: Ride, own: boolean, d: number, w: World, ex: number, ez: number, h: number): void {
    const m = r.m, v = m.speed, t = this.turn.get(r.id), l = this.a.listener;
    let on = r.on ? 1 : 0, rpm = m.rpm, load = m.gear && m.rpm < 0.02 ? 0 : m.throttle, miss = r.on && r.fuel < 6 ? 0.35 : r.on && r.hp < 30 ? 0.12 : 0;
    if (t?.kind === 'flare') { const k = Math.max(0, 1 - t.t / 0.75); rpm = Math.max(rpm, 0.42 * Math.sin(Math.min(1, t.t / 0.16) * 1.57) * k); load = Math.max(load, 0.75 * k); miss = t.t < 0.25 ? 0.25 : miss; }
    else if (t?.kind === 'cough' && t.t < 0.42) { on = 0.8; rpm = 0.06; load = 0.35; miss = 0.45; }
    else if (t?.kind === 'dry' && t.t < 1.1) { on = 1 - t.t / 1.3; rpm = Math.max(0, m.rpm * (1 - t.t)); load = 0.2; miss = 0.35 + 0.5 * t.t; }
    s[P.on] = on; s[P.rpm] = rpm; s[P.load] = load; s[P.kind] = VOICE_OF[r.kind] ?? 1; s[P.miss] = miss;
    // closing speed between the two
    const nx = (m.x - l.x) / (d || 1), nz = (m.z - l.z) / (d || 1);
    s[P.doppler] = own ? 1 : clamp(343 / (343 + ((m.vx - ex) * nx + (m.vz - ez) * nz)), 0.84, 1.2);
    s[P.wind] = own && !this.a.space.roofed ? 1 : own ? 0.75 : 0;
    const down = m.air > 0.06 || !!m.lie;
    s[P.v] = down ? 0 : v; s[P.ground] = GROUND_OF[m.ground] ?? 0;
    s[P.wet] = w.env.rain > 0.3 && this.a.space.roofed < 0.5 && (m.ground !== 'grass' && m.ground !== 'soil') ? Math.min(1, w.env.rain) : 0;
    const was = this.was.get(r.id);
    // a wheel that slides, and one that spins at a start on full throttle
    s[P.skid] = down ? 0 : m.locked && v > 1 ? 1 : clamp((Math.abs(m.slip) - 0.14) * 3, 0, 1) * (v > 3 ? 1 : 0);
    const rub = m.lie ? clamp(v / 9, 0, 1) * (v > 0.5 ? 1 : 0) : m.bump > 0.35 && v > 4 ? clamp(0.3 + m.bump / 6, 0, 1) : 0;
    const rough = was ? Math.max(rub, was.rough - h * 7) : rub;
    s[P.scrape] = rough < 0.05 ? 0 : rough;
    if (was) was.rough = rough;
  }

  /** Horn and gear lever. */
  private single(r: Ride, own: boolean, at: P3 | null): void {
    let q = this.was.get(r.id); if (!q) this.was.set(r.id, (q = { gear: r.m.gear, horn: 0, x: 0, z: 0, rough: 0 }));
    const now = this.a.context!.currentTime, o = at ?? undefined;
    if (r.on && r.m.gear !== q.gear) this.a.play('latch', { position: o, volume: own ? 0.3 : 0.2, pitch: r.m.gear > q.gear ? 1.5 : 1.35 });
    q.gear = r.m.gear;
    if (!r.horn) q.horn = Math.min(q.horn, now);
    else if (now >= q.horn) { const [n, pitch] = HORNS[r.kind] ?? HORNS.motorcycle; this.a.play(n, { position: o, pitch, open: true }); q.horn = now + Math.max(0.42, this.a.bank.ready(n)[0]?.dur ?? 0.5) * 0.97; }
  }

  /** A new game: nothing is left running. */
  clear(): void { this.was.clear(); this.turn.clear(); this.on.fill(0); this.ear = null; if (this.node) for (let i = 0; i < CH; i++) { this.sent[i].fill(0); this.send(i); } }
}
