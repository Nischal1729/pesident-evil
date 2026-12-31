import { type Pose } from './rig';

/** One animation of the shared skeleton: `n` frames of `b` local rotations plus the hips position. */
export interface Clip {
  name: string;
  data: Int16Array;
  n: number;
  b: number;
  fps: number;
  loop: boolean;
  /** seconds */
  dur: number;
  /** body speed (m/s, male proportions) at which the planted feet do not slide */
  speed: number;
  /** phase (0..1) at which the left foot lands: gaits are blended in step */
  phase: number;
  /** how closed the left and right hand are (Pose.grip) */
  grip: number[] | null;
}

/** public/models/characters/clips.bin, written by tools/characters/clips.py. */
export class ClipSet {
  map = new Map<string, Clip>();
  bind: number[][] = [];

  static async load(url: string): Promise<ClipSet | null> {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(String(r.status));
      const buf = await r.arrayBuffer();
      const dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x4c434550) throw new Error('not a clip file');
      const len = dv.getUint32(4, true);
      const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len)).trim());
      const s = new ClipSet();
      s.bind = head.bind;
      const base = 8 + len;
      for (const [name, c] of Object.entries(head.clips as Record<string, { o: number; n: number; b: number; fps: number; loop: number; speed: number; phase?: number; grip?: number[] }>)) {
        const stride = c.b * 4 + 3;
        s.map.set(name, { name, data: new Int16Array(buf, base + c.o * 2, c.n * stride), n: c.n, b: c.b, fps: c.fps, loop: !!c.loop, dur: (c.n - 1) / c.fps, speed: c.speed, phase: c.phase ?? 0, grip: c.grip ?? null });
      }
      return s;
    } catch (e) {
      console.warn(`[characters] missing clips ${url}`, e);
      return null;
    }
  }

  get(name: string): Clip {
    const c = this.map.get(name);
    if (!c) throw new Error(`no clip ${name}`);
    return c;
  }
}

const K = 1 / 32767;

/**
 * Sample a clip at time t (seconds; wraps when it loops, clamps otherwise) into a pose, blended with weight w
 * (w = 1 replaces). `a`..`e` limits the bones; the hips position follows bone 0.
 */
export function sample(p: Pose, c: Clip, t: number, w: number, bindHip: number, a = 0, e = 41): void {
  if (w <= 0.0005) return;
  let f = t * c.fps;
  const last = c.n - 1;
  if (c.loop) { f %= last; if (f < 0) f += last; } else f = f < 0 ? 0 : f > last ? last : f;
  const i = Math.min(f | 0, last - 1), u = f - i, k1 = u * K, k0 = (1 - u) * K;
  const s = c.b * 4 + 3, d = c.data, o = i * s, L = p.L;
  const end = Math.min(e, c.b);
  for (let b = a; b < end; b++) {
    const j = b * 4, q = o + j, r = q + s;
    let x = d[q] * k0 + d[r] * k1, y = d[q + 1] * k0 + d[r + 1] * k1, z = d[q + 2] * k0 + d[r + 2] * k1, v = d[q + 3] * k0 + d[r + 3] * k1;
    if (w < 1) {
      const g = L[j] * x + L[j + 1] * y + L[j + 2] * z + L[j + 3] * v < 0 ? -w : w, h = 1 - w;
      x = L[j] * h + x * g; y = L[j + 1] * h + y * g; z = L[j + 2] * h + z * g; v = L[j + 3] * h + v * g;
    }
    const l = 1 / Math.sqrt(x * x + y * y + z * z + v * v);
    L[j] = x * l; L[j + 1] = y * l; L[j + 2] = z * l; L[j + 3] = v * l;
  }
  if (a === 0) {
    if (c.grip) { const G = p.grip; G[0] += (c.grip[0] - G[0]) * w; G[1] += (c.grip[1] - G[1]) * w; }
    const q = o + c.b * 4, r = q + s, H = p.hip;
    H[0] += ((d[q] * k0 + d[r] * k1) * 2 - H[0]) * w;
    H[1] += ((d[q + 1] * k0 + d[r + 1] * k1) * 2 - bindHip - H[1]) * w;
    H[2] += ((d[q + 2] * k0 + d[r + 2] * k1) * 2 - H[2]) * w;
  }
}
