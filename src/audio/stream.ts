/**
 * Music, played from short windows of an MP3 file. The files (tools/audio/music.py) are plain frames of one size, each of which
 * can be decoded without the ones before it. A few seconds at a time are decoded, off the main thread, and laid end to end on
 * the audio clock: a loop or a change on a bar line falls exactly where it should, and a piece takes 5 MB of memory, not 60.
 */
export interface Piece {
  v: string; /** seconds */ s: number;
  /** from..to sound alike and lie on the same beat; loop2 is the second stage of the fight */
  loop?: [number, number]; loop2?: [number, number]; enter2?: number;
  /** the real ending, for whoever gets there */
  out?: number;
  /** a bar line, and the length of a bar */
  bar?: [number, number];
}
interface Frames { bytes: Uint8Array; /** bytes and seconds of one frame */ size: number; secs: number; n: number }

const BASE = `${import.meta.env.BASE_URL}audio/music/`;
const WINDOW = 6, AHEAD = 3.5, PRE = 3, SEW = 0.01, JUMP = 0.05, LEAD = 0.03;
const RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

/** The files, fetched when they are first needed; the last few are kept (compressed, 1 to 2 MB each). */
export class Library {
  private list: Promise<Record<string, Piece>> | null = null;
  private files = new Map<string, Promise<Frames>>();
  fetched = 0;
  pieces: Record<string, Piece> = {};

  index(): Promise<Record<string, Piece>> {
    this.list ??= fetch(`${BASE}index.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(`music ${r.status}`); return r.json() as Promise<Record<string, Piece>>; }).then((p) => (this.pieces = p));
    this.list.catch(() => { this.list = null; });
    return this.list;
  }
  load(name: string): Promise<Frames> {
    let f = this.files.get(name);
    if (f) this.files.delete(name); // most recently used last
    else {
      f = this.index().then((p) => fetch(`${BASE}${name}.mp3?${p[name].v}`)).then((r) => { if (!r.ok) throw new Error(`${name} ${r.status}`); return r.arrayBuffer(); }).then((b) => { this.fetched += b.byteLength; return frames(new Uint8Array(b)); });
      f.catch(() => this.files.delete(name));
    }
    this.files.set(name, f);
    for (const k of this.files.keys()) { if (this.files.size <= 6) break; this.files.delete(k); }
    return f;
  }
}

function frames(bytes: Uint8Array): Frames {
  if (bytes[0] !== 0xff || (bytes[1] & 0xfe) !== 0xfa) throw new Error('not a plain MP3'); // MPEG-1 layer III, no tags
  const kb = RATES[bytes[2] >> 4], rate = [44100, 48000, 32000][(bytes[2] >> 2) & 3], size = (144000 * kb) / rate;
  return { bytes, size, secs: 1152 / rate, n: Math.floor(bytes.length / size) };
}

interface Part { src: AudioBufferSourceNode; gain: GainNode; /** place in the file, time on the clock, seconds */ pos: number; at: number; len: number }

/** One piece, being played. */
export class Stream {
  readonly out: GainNode;
  /** its last part has been laid down, or the file could not be had */
  private last = false;
  private parts: Part[] = [];
  private at = 0;
  private busy = false;
  private run = 0; // a jump makes what is still being decoded worthless
  private sharp = false; // the next part starts somewhere else than the last one ended
  private file: Frames | null = null;
  private over = false;
  loop: [number, number] | null;

  constructor(private ctx: BaseAudioContext, lib: Library, readonly name: string, private pos: number, loop: [number, number] | null | undefined, to: AudioNode, private when = 0) {
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(to);
    this.loop = loop ?? null;
    void lib.load(name).then((f) => { this.file = f; this.pump(); }).catch(() => { this.last = this.over = true; });
  }

  get ended(): boolean { return this.over || (this.last && !this.busy && !this.parts.length); }
  get started(): boolean { return this.parts.length > 0; }
  /** where in the file the ear is at time `t` */
  heard(t = this.ctx.currentTime): number {
    let p: Part | null = null;
    for (const q of this.parts) if (q.at <= t && (!p || q.at > p.at)) p = q;
    return p ? p.pos + Math.min(t - p.at, p.len) : this.parts[0]?.pos ?? this.pos;
  }
  /** the first bar line at least `lead` seconds from now */
  nextBar(bar: [number, number] | undefined, lead: number): number {
    const t = this.ctx.currentTime + lead;
    if (!bar || !this.started) return t;
    const into = (((this.heard(t) - bar[0]) % bar[1]) + bar[1]) % bar[1];
    return t + (into < 0.004 ? 0 : bar[1] - into);
  }

  /** To another place of the piece at time `t` (at least a second ahead, so that it can be decoded). */
  jump(to: number, loop: [number, number] | null | undefined, t: number): void {
    this.run++; this.busy = false; this.last = false;
    t -= LEAD; // the crossfade is over when the beat falls
    this.parts = this.parts.filter((p) => {
      if (p.at >= t) { p.src.onended = null; p.src.stop(); this.off(p); return false; }
      if (p.at + p.len > t) { const g = p.gain.gain; g.cancelScheduledValues(t); curve(g, t, false, JUMP); p.src.stop(t + JUMP + 0.01); p.len = t - p.at; }
      return true;
    });
    this.at = t; this.pos = to - LEAD; this.loop = loop ?? null; this.sharp = true;
    this.pump();
  }

  level(v: number, secs: number, at = this.ctx.currentTime): void { ramp(this.out.gain, v, secs, at); }
  /** Fade out from time `at` and be done. */
  stop(secs: number, at = this.ctx.currentTime): void {
    if (this.over) return;
    this.over = true; this.run++;
    ramp(this.out.gain, 0, secs, at);
    const end = at + secs + 0.05;
    for (const p of this.parts) { if (p.at < end) p.src.stop(end); else { p.src.onended = null; p.src.stop(); this.off(p); } }
    setTimeout(() => { for (const p of this.parts) this.off(p); this.parts = []; this.out.disconnect(); }, (end - this.ctx.currentTime) * 1000 + 400);
  }

  /** Lay down what the next seconds need. Called a few times a second. */
  pump(): void {
    const f = this.file, ctx = this.ctx;
    if (!f || this.busy || this.last || this.over) return;
    if (this.at && this.at > ctx.currentTime + AHEAD) return;
    const total = f.n * f.secs, stop = this.loop && this.pos < this.loop[1] - LEAD - 0.001 ? this.loop[1] - LEAD : total - 4 * f.secs, pos = this.pos, rest = stop - pos, len = rest > WINDOW + 1 ? WINDOW : rest > WINDOW ? rest / 2 : rest;
    if (len < 0.12) { this.last = true; return; }
    const a = Math.max(0, Math.floor(pos / f.secs) - PRE), b = Math.min(f.n, Math.ceil((pos + len + JUMP) / f.secs) + 4), run = this.run;
    this.busy = true;
    ctx.decodeAudioData(f.bytes.slice(a * f.size, b * f.size).buffer).then((buf) => {
      if (run !== this.run || this.over) return;
      this.busy = false;
      const now = ctx.currentTime, first = !this.at;
      if (this.at < now + 0.02) this.at = Math.max(now + 0.04, first ? this.when : 0); // late: a pause, never a skipped bar
      const jumps = !!this.loop && Math.abs(pos + len - (this.loop[1] - LEAD)) < 0.001, src = ctx.createBufferSource(), gain = ctx.createGain(), at = this.at, tail = jumps ? JUMP : SEW;
      src.buffer = buf; src.connect(gain).connect(this.out);
      curve(gain.gain, at, true, this.sharp ? JUMP : SEW, !this.sharp); curve(gain.gain, at + len, false, tail, !jumps);
      src.start(at, pos - a * f.secs, len + tail + 0.005);
      const p: Part = { src, gain, pos, at, len };
      src.onended = () => { this.off(p); this.parts = this.parts.filter((q) => q !== p); };
      this.parts.push(p);
      this.at += len; this.pos = jumps ? this.loop![0] - LEAD : pos + len; this.sharp = jumps;
      this.pump();
    }).catch(() => { if (run === this.run) { this.busy = false; this.last = true; } });
  }
  private off(p: Part): void { p.src.disconnect(); p.gain.disconnect(); }
}

/** Sewing one recording to itself needs a straight fade, two different places an equal-power one. */
function curve(g: AudioParam, at: number, up: boolean, secs: number, straight = false): void {
  const c = new Float32Array(17);
  for (let i = 0; i < 17; i++) { const k = up ? i / 16 : 1 - i / 16; c[i] = straight ? k : Math.sin((k * Math.PI) / 2); }
  if (up) g.setValueAtTime(0, 0);
  g.setValueCurveAtTime(c, at, secs);
}
function ramp(g: AudioParam, v: number, secs: number, at: number): void {
  g.cancelScheduledValues(at); g.setTargetAtTime(v, at, Math.max(0.005, secs / 4));
  if (v === 0) g.setValueAtTime(0, at + secs * 1.02 + 0.03);
}
