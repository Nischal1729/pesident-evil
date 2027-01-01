/**
 * The recordings: two packs of MP3 clips (built by tools/audio/build.py) with an index that says where each clip starts.
 * `core` holds what a fight needs and is decoded before play; `world` holds the place (beds, birds, traffic, rain) and is
 * fetched while playing, each clip decoded when it is first wanted and dropped again when the memory limit is reached.
 */
type Clip = [offset: number, bytes: number, seconds: number, delay: number];
type Index = Record<string, Clip[]>;
type Pack = 'core' | 'world' | 'ride';
/** a decoded clip and where its sound starts and ends (MP3 adds a few silent milliseconds in front) */
export interface Take { buf: AudioBuffer; at: number; dur: number }

const BASE = `${import.meta.env.BASE_URL}audio/`;
const WORLD_LIMIT = 60e6;

export class Bank {
  private index: Record<Pack, Index> = { core: {}, world: {}, ride: {} };
  private bytes: Partial<Record<Pack, ArrayBuffer>> = {};
  private takes = new Map<string, Take[]>();
  private lazy = new Map<string, Promise<Take | null>>();
  private size = new Map<string, number>();
  private worldJob: Promise<void> | null = null;
  fetched = 0;

  constructor(private ctx: BaseAudioContext) {}

  private async pack(name: Pack): Promise<Record<string, unknown>> {
    // the index is always asked for afresh and names its pack: an old index never meets a new pack after an update
    const i = await fetch(`${BASE}${name}.json`, { cache: 'no-cache' });
    if (!i.ok) throw new Error(`audio index ${name}: ${i.status}`);
    const { v, clips, grains } = await i.json() as { v: string; clips: Index; grains?: Record<string, unknown> };
    const b = await fetch(`${BASE}${name}.bin?${v}`);
    if (!b.ok) throw new Error(`audio pack ${name}: ${b.status}`);
    this.index[name] = clips;
    const d = await b.arrayBuffer();
    this.bytes[name] = d; this.fetched += d.byteLength;
    return grains ?? {};
  }

  /** Everything a fight needs. Decoding runs off the main thread, a few clips at a time. */
  async core(onProgress?: (f: number) => void): Promise<void> {
    await this.pack('core');
    await this.all('core', onProgress);
  }
  /** A small pack for one thing (the vehicles), fetched when that is first met; returns what its index says besides. */
  async extra(name: 'ride'): Promise<Record<string, unknown>> { const more = await this.pack(name); await this.all(name); return more; }

  private async all(pack: Pack, onProgress?: (f: number) => void): Promise<void> {
    const jobs = Object.entries(this.index[pack]).flatMap(([n, cs]) => cs.map((c, k) => ({ n, k, c })));
    let next = 0, done = 0;
    const run = async (): Promise<void> => {
      for (let j = jobs[next++]; j; j = jobs[next++]) {
        const t = await this.decode(pack, j.c);
        if (t) { let l = this.takes.get(j.n); if (!l) this.takes.set(j.n, (l = [])); l[j.k] = t; }
        onProgress?.(++done / jobs.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, run));
    for (const [n, l] of this.takes) this.takes.set(n, l.filter(Boolean));
    delete this.bytes[pack];
  }
  /** The place. Safe to call again; failure only means a quieter campus. */
  world(): Promise<void> { return (this.worldJob ??= this.pack('world').then(() => undefined).catch((e) => { this.worldJob = null; console.warn('[audio]', e); })); }

  private async decode(pack: Pack, c: Clip): Promise<Take | null> {
    const b = this.bytes[pack];
    if (!b) return null;
    try {
      const buf = await this.ctx.decodeAudioData(b.slice(c[0], c[0] + c[1]));
      const at = lead(buf, c[3]);
      return { buf, at, dur: Math.min(c[2], buf.duration - at) };
    } catch (e) { console.warn('[audio] clip', e); return null; }
  }

  has(name: string): boolean { return !!this.takes.get(name)?.length || !!this.index.world[name]; }
  /** decoded and ready now */
  ready(name: string): Take[] { return this.takes.get(name) ?? []; }
  count(name: string): number { return this.takes.get(name)?.length ?? this.index.world[name]?.length ?? 0; }
  seconds(name: string, k: number): number { return this.index.world[name]?.[k]?.[2] ?? this.takes.get(name)?.[k]?.dur ?? 0; }

  /** One clip of the world pack. */
  take(name: string, k: number): Promise<Take | null> {
    const own = this.takes.get(name)?.[k];
    if (own) return Promise.resolve(own);
    const key = `${name}.${k}`, c = this.index.world[name]?.[k];
    if (!c) return Promise.resolve(null);
    let p = this.lazy.get(key);
    if (p) { this.lazy.delete(key); this.lazy.set(key, p); return p; }
    p = this.decode('world', c).then((t) => { if (t) { this.size.set(key, t.buf.length * t.buf.numberOfChannels * 4); this.trim(key); } return t; });
    this.lazy.set(key, p);
    return p;
  }
  private trim(keep: string): void {
    let sum = 0;
    for (const v of this.size.values()) sum += v;
    for (const k of this.lazy.keys()) { if (sum < WORLD_LIMIT) break; if (k === keep) continue; sum -= this.size.get(k) ?? 0; this.size.delete(k); this.lazy.delete(k); }
  }

  get memory(): { clips: number; seconds: number; mb: number } {
    let clips = 0, seconds = 0, b = 0;
    for (const l of this.takes.values()) for (const t of l) { clips++; seconds += t.buf.duration; b += t.buf.length * t.buf.numberOfChannels * 4; }
    for (const v of this.size.values()) { clips++; b += v; }
    return { clips, seconds, mb: b / 1048576 };
  }
}

/**
 * Where the recording begins behind the encoder's silent padding. `delay` is what the MP3 format adds; a browser that
 * already removed some of it shows sound earlier, so the first audible sample decides when it comes before that.
 */
function lead(b: AudioBuffer, delay: number): number {
  const d = b.getChannelData(0), end = Math.min(d.length, Math.ceil(delay * b.sampleRate));
  let top = 0;
  for (let i = 0; i < d.length; i += 3) { const v = Math.abs(d[i]); if (v > top) top = v; }
  let i = 0;
  while (i < end && Math.abs(d[i]) < top * 0.02) i++;
  return i >= end ? delay : Math.max(0, i / b.sampleRate - 0.002);
}
