/**
 * Recorded speech: the story channel, the infected's mutters and the short calls (barks, roll-call answers).
 *
 * The files are dry recordings (public/audio/vo/<id>.mp3, lengths in vo.json). Everything that makes a line sound like a
 * walkie-talkie, a hall or somebody behind a door happens here. Compressed files are fetched ahead in script order,
 * decoded just before they are needed and dropped after they were heard, so an hour of story costs a few megabytes.
 */
import type { Vector3 } from 'three';

type P3 = { x: number; y: number; z: number };

/** How a line reaches the player. */
export type Treat = 'dry' | 'film' | 'radio' | 'walkie' | 'phone' | 'tv' | 'horn' | 'hall' | 'door' | 'proctor' | 'mutter';

/** What the speech code needs from the mixer. */
export interface VoiceHost {
  ctx: AudioContext;
  /** straight to the voice volume (not muffled, not ducked) */
  voiceIn: AudioNode;
  /** reverbs: the open campus, a room or corridor, the big hall */
  reverb: { out: AudioNode; room: AudioNode; hall: AudioNode };
  /** where the listener is, and how enclosed that place is (0 open air … 1 indoors) */
  listener(): P3;
  indoor(): number;
  /** Lower music, ambience and effects while somebody speaks (0 … 1). */
  duck(amount: number): void;
  /** a short recorded noise under radio lines, when the bank has one */
  noise(kind: 'static' | 'squelch'): AudioBuffer | null;
}

export interface LineOptions {
  treat?: Treat;
  /** the speaker's mouth, asked for again while they talk; null = not in the world */
  follow?: () => P3 | null;
  volume?: number;
}

interface Playing { id: string; src: AudioBufferSourceNode; out: GainNode; nodes: AudioNode[]; panner: PannerNode | null; dist: GainNode | null; follow?: () => P3 | null; end: number; near: [number, number, number]; story: boolean; t0: number; rate: number; env: Float32Array }

const BASE = `${import.meta.env.BASE_URL}audio/`;
/** What a recording's loud parts may measure (RMS). Within these the file decides: a whisper is mastered lower than talk and a shout
 *  higher (tools/audio/pick.py), and that difference is half of the acting. Only what lies outside is brought back in. */
const QUIETEST = 0.06, LOUDEST = 0.15;
const KEEP_COMPRESSED = 48;

export class Voices {
  /** seconds per line, from the manifest */
  readonly durations: Record<string, number> = {};
  private order: string[] = [];
  private files = new Map<string, Promise<ArrayBuffer | null>>();
  private decoded = new Map<string, Promise<AudioBuffer | null>>();
  private story: Playing | null = null;
  private others: Playing[] = [];
  private token = 0;
  private queue: string[] = [];
  private fetching = 0;
  /** squad calls can be switched off in the settings; the story cannot */
  callVolume = 1;
  stats = { played: 0, missing: 0, late: 0, fetchedBytes: 0 };

  constructor(private host: VoiceHost | null = null) {}

  attach(host: VoiceHost): void { this.host = host; }

  /** Load the manifest (needs no AudioContext: the HUD and the script pace subtitles with it). */
  async load(into?: Record<string, number>): Promise<void> {
    try {
      const r = await fetch(`${BASE}vo.json`);
      if (!r.ok) return;
      const man = await r.json() as Record<string, number>;
      Object.assign(this.durations, man);
      if (into) Object.assign(into, man);
      this.order = Object.keys(man);
    } catch (e) { console.warn('[audio] no voice manifest', e); }
  }

  has(id: string): boolean { return this.durations[id] !== undefined; }

  // ------------------------------------------------------------------------------------------ files
  private file(id: string): Promise<ArrayBuffer | null> {
    let f = this.files.get(id);
    if (f) { this.files.delete(id); this.files.set(id, f); return f; }
    f = fetch(`${BASE}vo/${id}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) this.stats.fetchedBytes += b.byteLength; return b; }).catch(() => null);
    f.then((b) => { if (!b) this.files.delete(id); });
    this.files.set(id, f);
    for (const k of this.files.keys()) { if (this.files.size <= KEEP_COMPRESSED) break; if (k !== id) this.files.delete(k); }
    return f;
  }

  /** Fetch these soon, one or two at a time, without decoding. */
  prefetch(ids: string[]): void {
    for (const id of ids) if (this.has(id) && !this.files.has(id) && !this.queue.includes(id)) this.queue.push(id);
    this.pump();
  }
  private pump(): void {
    while (this.fetching < 2 && this.queue.length) {
      this.fetching++;
      this.file(this.queue.shift()!).finally(() => { this.fetching--; this.pump(); });
    }
  }
  /** The next `n` lines of the script after (or from) an id. */
  prefetchFrom(id: string, n: number, self = false): void {
    const i = this.order.indexOf(id);
    if (i >= 0) this.prefetch(this.order.slice(self ? i : i + 1, i + 1 + n));
  }

  private buffer(id: string): Promise<AudioBuffer | null> {
    let d = this.decoded.get(id);
    if (!d) {
      const ctx = this.host!.ctx;
      d = this.file(id).then((b) => (b ? ctx.decodeAudioData(b.slice(0)) : null)).catch(() => null);
      this.decoded.set(id, d);
      for (const k of this.decoded.keys()) { if (this.decoded.size <= 4) break; if (k !== id) this.decoded.delete(k); }
    }
    return d;
  }

  // ------------------------------------------------------------------------------------------ playing
  /** The story channel: one line at a time, a new one fades the last. */
  async line(id: string, o: LineOptions = {}): Promise<void> {
    const h = this.host, my = ++this.token;
    this.stop(0.09);
    if (!h || !this.has(id)) { this.stats.missing++; return; }
    const asked = performance.now();
    const buf = await this.buffer(id);
    if (my !== this.token) return;
    if (!buf) { this.stats.missing++; return; }
    if (performance.now() - asked > 1500) { this.stats.late++; return; } // the subtitle is long up: better silent than out of step
    const p = this.start(id, buf, o, true);
    this.story = p;
    this.decoded.delete(id);
    h.duck(o.treat === 'mutter' ? 0 : 1);
    this.prefetchFrom(id, 10);
    const i = this.order.indexOf(id);
    if (i >= 0 && i + 1 < this.order.length && this.files.has(this.order[i + 1])) void this.buffer(this.order[i + 1]);
  }

  /** Short lines beside the story: squad calls, mutters, roll-call answers. Silent when there is no recording. */
  async call(id: string, o: LineOptions & { delay?: number; pitch?: number; max?: number } = {}): Promise<boolean> {
    const h = this.host;
    if (!h || !this.has(id) || this.others.length >= (o.max ?? 3)) return false;
    const t = h.ctx.currentTime + (o.delay ?? 0);
    const buf = await this.buffer(id);
    if (!buf || this.others.length >= (o.max ?? 3) || h.ctx.currentTime - t > 0.9) return false;
    this.others.push(this.start(id, buf, o, false, Math.max(h.ctx.currentTime, t), o.pitch));
    return true;
  }

  /** Every line being heard: how far into the recording (seconds), the recording, how loud (0..1). */
  spoken(out: Map<string, { t: number; buf: AudioBuffer; loud: number }>): void {
    out.clear();
    const c = this.host?.ctx, now = (c?.currentTime ?? 0) - Math.min(0.3, c?.outputLatency || 0); // what the ear gets, not what was sent off
    for (const p of this.story ? [this.story, ...this.others] : this.others) { const t = (now - p.t0) * p.rate, i = Math.floor(t / ENV); if (i >= 0 && i < p.env.length && p.src.buffer) out.set(p.id, { t, buf: p.src.buffer, loud: p.env[i] }); }
  }

  get speaking(): string | null { return this.story ? this.story.id : null; }
  get active(): number { return this.others.length + (this.story ? 1 : 0); }

  stop(fade = 0.12): void {
    if (this.story) this.fade(this.story, fade);
    this.story = null;
    this.host?.duck(0);
  }
  stopAll(): void { this.token++; this.stop(); for (const p of this.others) this.fade(p, 0.12); }

  private fade(p: Playing, secs: number): void {
    const now = this.host!.ctx.currentTime;
    p.out.gain.cancelScheduledValues(now);
    p.out.gain.setTargetAtTime(0, now, secs / 3);
    try { p.src.stop(now + secs + 0.03); } catch { /* already over */ }
  }

  /** Move the speakers with their bodies. */
  update(): void {
    const h = this.host;
    if (!h) return;
    for (const p of this.story ? [this.story, ...this.others] : this.others) if (p.panner && p.follow) { const q = p.follow(); if (q) this.place(p, q, 0.06); }
  }

  private place(p: Playing, q: P3, tc: number): void {
    const l = this.host!.listener(), now = this.host!.ctx.currentTime, d = Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z);
    const [ref, fall, floor] = p.near, pn = p.panner!, g = Math.max(floor, ref / (ref + Math.max(0, d - ref) * fall));
    if (pn.positionX) { pn.positionX.setTargetAtTime(q.x, now, tc); pn.positionY.setTargetAtTime(q.y, now, tc); pn.positionZ.setTargetAtTime(q.z, now, tc); }
    else (pn as unknown as { setPosition(x: number, y: number, z: number): void }).setPosition(q.x, q.y, q.z);
    p.dist!.gain.setTargetAtTime(g, now, tc);
  }

  private start(id: string, buf: AudioBuffer, o: LineOptions, story: boolean, when = 0, pitch = 1): Playing {
    const h = this.host!, ctx = h.ctx, t = Math.max(ctx.currentTime, when), treat = o.treat ?? 'dry';
    const src = ctx.createBufferSource(), out = ctx.createGain(), nodes: AudioNode[] = [];
    src.buffer = buf;
    src.playbackRate.value = pitch;
    const lvl = ctx.createGain();
    const loud = loudRms(buf);
    lvl.gain.value = Math.min(LOUDEST, Math.max(QUIETEST, loud)) / loud;
    const keep = <T extends AudioNode>(n: T): T => { nodes.push(n); return n; };
    src.connect(keep(lvl));
    // ---- the way it was transmitted
    let end: AudioNode = lvl;
    const filt = (type: BiquadFilterType, f: number, q = 0.7, g = 0): void => { const b = keep(ctx.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; end = end.connect(b); };
    const gain = (v: number): GainNode => { const g = keep(ctx.createGain()); g.gain.value = v; end = end.connect(g); return g; };
    const squash = (thr: number, ratio: number, drive = 0): void => {
      const c = keep(ctx.createDynamicsCompressor());
      c.threshold.value = thr; c.ratio.value = ratio; c.knee.value = 8; c.attack.value = 0.004; c.release.value = 0.12;
      end = end.connect(c);
      if (!drive) return;
      const s = keep(ctx.createWaveShaper());
      s.curve = tanhCurve(drive); s.oversample = '2x';
      end = end.connect(s);
    };
    const send = (bus: AudioNode, amount: number): void => { const g = keep(ctx.createGain()); g.gain.value = amount; end.connect(g).connect(bus); };
    let noise = 0;
    switch (treat) {
      // FM: nearly the full range, a station compressor, no distortion. She must sound like a person in a good microphone
      case 'radio': filt('highpass', 90); filt('peaking', 220, 0.8, 1.5); filt('lowpass', 9500, 0.6); squash(-22, 2.5); gain(0.62); noise = 0.012; break;
      case 'walkie': filt('highpass', 240); filt('lowpass', 4800); filt('lowpass', 6000); filt('peaking', 420, 0.8, 2); filt('peaking', 1700, 0.8, 2); squash(-22, 2.5, 0.9); gain(0.46); noise = 0.035; break;
      case 'phone': filt('highpass', 220); filt('lowpass', 4600); filt('lowpass', 5600); filt('peaking', 380, 0.8, 2); squash(-21, 2.2); gain(0.54); noise = 0.015; break;
      case 'tv': filt('highpass', 170); filt('lowpass', 6200); squash(-24, 3); gain(0.5); send(h.reverb.room, 0.18); break;
      case 'horn': {
        // a tin horn loudspeaker on a pole: slaps back from the blocks around it
        filt('highpass', 420); filt('highpass', 420); filt('lowpass', 3600); filt('peaking', 1250, 1.4, 5); squash(-26, 4, 1.8); gain(0.33);
        const dry = end;
        for (const [d, g] of [[0.17, 0.24], [0.31, 0.13], [0.52, 0.07]] as const) { const dl = keep(ctx.createDelay(1)), dg = keep(ctx.createGain()); dl.delayTime.value = d; dg.gain.value = g; dry.connect(dl).connect(dg).connect(out); }
        send(h.reverb.out, 0.2); break;
      }
      case 'hall': gain(0.62); send(h.reverb.hall, 0.42); break;
      // a wooden door takes the top off, not the feeling: consonants and breath stay
      case 'door': filt('highshelf', 1100, 0.7, -7); filt('lowpass', 3800); filt('peaking', 260, 0.8, 2); gain(0.72); send(h.reverb.room, 0.25); break;
      case 'proctor': gain(0.75); send(h.reverb.hall, 0.3); break;
      case 'mutter': filt('highpass', 180); filt('highshelf', 3000, 0.7, 3); gain(0.5); send(h.indoor() > 0.5 ? h.reverb.room : h.reverb.out, 0.16); break;
      case 'film': send(h.reverb.room, 0.05); break;
      default: { const k = h.indoor(); send(k > 0.5 ? h.reverb.room : h.reverb.out, k > 0.5 ? 0.16 : 0.07); }
    }
    // ---- where it comes from
    const p: Playing = { id, src, out, nodes, panner: null, dist: null, follow: o.follow, end: t + buf.duration / src.playbackRate.value, near: treat === 'mutter' ? [1.6, 1, 0] : story ? [9, 0.4, 0.5] : [6, 0.8, 0], story, t0: t, rate: src.playbackRate.value, env: envelope(buf) };
    const at = o.follow?.();
    if (at) {
      p.dist = keep(ctx.createGain());
      p.panner = keep(ctx.createPanner());
      p.panner.panningModel = 'HRTF'; p.panner.distanceModel = 'linear'; p.panner.rolloffFactor = 0;
      end.connect(p.dist).connect(p.panner).connect(out);
      this.place(p, at, 0.001);
    } else end.connect(out);
    out.gain.value = (o.volume ?? 1) * (at && treat !== 'mutter' ? 1.35 : 1) * (story ? 1 : this.callVolume); // the panner spreads it over two ears
    out.connect(h.voiceIn);
    // ---- the carrier under it
    const hiss = noise ? h.noise('static') : null;
    let bed: AudioBufferSourceNode | null = null;
    if (hiss) {
      bed = ctx.createBufferSource(); bed.buffer = hiss; bed.loop = true;
      const g = keep(ctx.createGain());
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(noise, t + 0.03); g.gain.setValueAtTime(noise, p.end); g.gain.linearRampToValueAtTime(0, p.end + 0.12);
      bed.connect(g).connect(out); bed.start(t, Math.random() * Math.max(0, hiss.duration - 0.1)); bed.stop(p.end + 0.15);
      const sq = treat === 'walkie' ? h.noise('squelch') : null;
      if (sq) for (const at2 of [t - 0.02, p.end + 0.02]) { const s = ctx.createBufferSource(), sg = keep(ctx.createGain()); s.buffer = sq; sg.gain.value = 0.16; s.connect(sg).connect(h.voiceIn); s.start(Math.max(ctx.currentTime, at2)); }
    }
    src.onended = () => {
      if (this.story === p) { this.story = null; h.duck(0); }
      const i = this.others.indexOf(p);
      if (i >= 0) this.others.splice(i, 1);
      // let reverb sends and the carrier run out before cutting the wires
      setTimeout(() => { src.disconnect(); for (const n of nodes) n.disconnect(); out.disconnect(); bed?.disconnect(); }, 900);
    };
    src.start(t);
    this.stats.played++;
    return p;
  }
}

const curves = new Map<number, Float32Array<ArrayBuffer>>();
function tanhCurve(k: number): Float32Array<ArrayBuffer> {
  let c = curves.get(k);
  if (!c) { c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * k; c[i] = Math.tanh(x) / Math.tanh(k); } curves.set(k, c); }
  return c;
}

/** seconds per step of the loudness curve the mouths follow */
const ENV = 0.03;
function envelope(b: AudioBuffer): Float32Array {
  const d = b.getChannelData(0), n = Math.round(ENV * b.sampleRate), out = new Float32Array(Math.ceil(d.length / n));
  let top = 1e-4;
  for (let k = 0; k < out.length; k++) { let s = 0, c = 0; for (let i = k * n; i < Math.min(d.length, (k + 1) * n); i += 3) { s += d[i] * d[i]; c++; } out[k] = Math.sqrt(s / Math.max(1, c)); if (out[k] > top) top = out[k]; }
  for (let k = 0; k < out.length; k++) out[k] = Math.min(1, Math.max(0, out[k] / top - 0.05) * 1.35);
  return out;
}

/** RMS of the parts where somebody is actually speaking (quiet pauses must not make a line louder). */
function loudRms(b: AudioBuffer): number {
  const d = b.getChannelData(0), n = 1024, e: number[] = [];
  let top = 0;
  for (let i = 0; i + n <= d.length; i += n) { let s = 0; for (let j = i; j < i + n; j += 4) s += d[j] * d[j]; s /= n / 4; e.push(s); if (s > top) top = s; }
  let s = 0, k = 0;
  for (const v of e) if (v > top * 0.06) { s += v; k++; }
  return k ? Math.max(0.02, Math.sqrt(s / k)) : QUIETEST;
}

/** People, as positions at mouth height. */
export const mouth = (p: Vector3, up = 1.55): P3 => ({ x: p.x, y: p.y + up, z: p.z });
