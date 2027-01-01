import * as THREE from 'three';

/**
 * The campus' geometry needs to be in the page's memory only until the graphics card has it. Afterwards it is given to a worker
 * that packs it (to a quarter) and the numbers are let go of: some 160 MB. The packed copy is needed for one thing: when the
 * browser loses the graphics card (sleep, a driver that restarts), three.js sends everything again, so it is unpacked first.
 *
 * Nothing may read these arrays after release(): what does (loose things, the floor map, the panes, test tools) either runs
 * before, is left out by `keep`, or asks for a page with ?keepgeo.
 */
type Attr = THREE.BufferAttribute & { onCard?: boolean };
type Typed = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
interface Packed { attr: Attr; make: new (b: ArrayBuffer) => Typed; blob: Promise<Blob | null> }

// the renderer calls this for every array it has sent
THREE.BufferAttribute.prototype.onUploadCallback = function (this: Attr): void { this.onCard = true; };

const WORKER = `onmessage = async (e) => {
  const { id, b, back } = e.data;
  try {
    const s = new Blob([b]).stream().pipeThrough(back ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'));
    if (back) { const r = await new Response(s).arrayBuffer(); postMessage({ id, r }, [r]); } else postMessage({ id, r: await new Response(s).blob() });
  } catch (err) { postMessage({ id, r: null, b }, b instanceof ArrayBuffer ? [b] : []); }
};`;

class Lean {
  /** the arrays are on their way back: do not draw */
  busy = false;
  private packed: Packed[] = [];
  private worker: Worker | null = null;
  private wait = new Map<number, (d: { r: unknown; b?: ArrayBuffer }) => void>();
  private next = 0;
  /** bytes let go of */
  freed = 0;

  private ask(b: ArrayBuffer | Blob, back: boolean): Promise<{ r: unknown; b?: ArrayBuffer }> {
    if (!this.worker) {
      const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
      this.worker = new Worker(url);
      this.worker.onmessage = (e: MessageEvent<{ id: number; r: unknown; b?: ArrayBuffer }>) => { const f = this.wait.get(e.data.id); this.wait.delete(e.data.id); f?.(e.data); };
    }
    const id = this.next++;
    return new Promise((done) => { this.wait.set(id, done); this.worker!.postMessage({ id, b, back }, b instanceof ArrayBuffer ? [b] : []); });
  }

  /** Let go of the arrays of everything static under `roots` that the card has. May be called again for what was sent later. */
  release(roots: THREE.Object3D[], keep: (m: THREE.Mesh, name: string) => boolean): void {
    if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined' || /[?&]keepgeo\b/.test(location.search)) return;
    const kept = new Set<unknown>(), take = new Set<Attr>(), owners = new Map<ArrayBufferLike, number>();
    for (const r of roots) r.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.geometry?.attributes) return;
      const batch = (m as unknown as THREE.BatchedMesh).isBatchedMesh; // (it looks into its index at every draw)
      for (const [n, a] of [...Object.entries(m.geometry.attributes), ['index', m.geometry.index] as const]) {
        if (!a || (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
        if (batch || keep(m, n)) kept.add(a); else take.add(a as Attr);
      }
    });
    for (const a of take) if (a.array) owners.set(a.array.buffer, (owners.get(a.array.buffer) ?? 0) + 1);
    const strict = !!(window as unknown as { __strictGeo?: boolean }).__strictGeo;
    for (const a of take) {
      const A = a.array as Typed | null;
      if (!A || kept.has(a) || !a.onCard || a.usage !== THREE.StaticDrawUsage || A.byteLength < 2048 || A.byteLength !== A.buffer.byteLength || owners.get(A.buffer) !== 1 || !(A.buffer instanceof ArrayBuffer)) continue;
      const make = A.constructor as Packed['make'], p: Packed = { attr: a, make, blob: Promise.resolve(null) };
      this.freed += A.byteLength;
      p.blob = this.ask(A.buffer, false).then((d) => { // (could not be packed: take it back)
        if (d.r) return d.r as Blob;
        if (d.b) this.give(p, d.b);
        return null;
      });
      // in tests whoever reads it later is to stumble, in play it finds nothing
      (a as { array: unknown }).array = strict ? null : new make(new ArrayBuffer(0));
      this.packed.push(p);
    }
  }

  private give(p: Packed, b: ArrayBuffer): void { (p.attr as { array: unknown }).array = new p.make(b); }

  /** The graphics card was lost: everything back, before the renderer asks for it. */
  async restore(): Promise<void> {
    if (!this.packed.length || this.busy) return;
    this.busy = true;
    const L = this.packed; this.packed = []; this.freed = 0;
    await Promise.all(L.map(async (p) => {
      const z = await p.blob;
      p.attr.onCard = false;
      if (!z) return;
      const d = await this.ask(z, true);
      if (d.r) this.give(p, d.r as ArrayBuffer); else console.error('[lean] geometry could not be unpacked');
    }));
    this.busy = false;
  }
}
export const lean = new Lean();
