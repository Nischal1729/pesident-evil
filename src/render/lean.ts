import * as THREE from 'three';

/**
 * The campus' geometry needs to be in the page's memory only until the graphics card has it. Afterwards it is given to a worker
 * that packs it (to a quarter) and the numbers are let go of: some 160 MB. The packed copy is needed for one thing: when the
 * browser loses the graphics card (sleep, a driver that restarts), three.js sends everything again, so it is unpacked first.
 *
 * Nothing may read these arrays after release(): what does (the floor map, the panes, test tools) either runs before, is left
 * out by `keep`, or asks for a page with ?keepgeo. Who only writes (loose things, into the merged props) does it with write().
 */
type Attr = THREE.BufferAttribute & { onCard?: boolean; isIndex?: boolean; /** written to while playing */ watched?: Watched };
/** its buffer on the card, the kind of numbers, and what was written since its array left (by offset) */
interface Watched { buf: WebGLBuffer | null; make: new (n: number) => Typed; since: Map<number, Typed> }
type Typed = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
interface Packed { attr: Attr; make: new (b: ArrayBuffer) => Typed; blob: Promise<Blob | null> }

// the renderer calls this for every array it has sent
THREE.BufferAttribute.prototype.onUploadCallback = function (this: Attr): void {
  this.onCard = true;
  const w = this.watched, gl = lean.gl;
  if (w && !w.buf && gl) w.buf = gl.getParameter(this.isIndex ? gl.ELEMENT_ARRAY_BUFFER_BINDING : gl.ARRAY_BUFFER_BINDING) as WebGLBuffer; // (it is still bound)
};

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
  gl: WebGL2RenderingContext | null = null;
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

  /** These will be written to with write(). Call before they are drawn for the first time. */
  watch(g: THREE.BufferGeometry, names: string[]): void {
    for (const n of names) {
      const a = (n === 'index' ? g.index : g.attributes[n]) as Attr | undefined;
      if (a && !a.watched) { a.watched = { buf: null, make: a.array.constructor as Watched['make'], since: new Map() }; a.isIndex = n === 'index'; }
    }
  }

  /** The first n of `from` into a watched attribute from element `at` on, whether its array is still here or not. */
  write(attr: THREE.BufferAttribute, at: number, from: ArrayLike<number>, n: number): void {
    const a = attr as Attr, A = a.array as Typed | null, w = a.watched;
    if (A?.length) { for (let i = 0; i < n; i++) A[at + i] = from[i]; a.addUpdateRange(at, n); a.needsUpdate = true; return; }
    if (!w) { console.error('[lean] written to without being watched'); return; }
    const d = new w.make(n), gl = this.gl;
    for (let i = 0; i < n; i++) d[i] = from[i];
    w.since.set(at, d);
    if (!w.buf || !gl) return;
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, w.buf); // (touches neither three.js' bindings nor a vertex array's index)
    gl.bufferSubData(gl.COPY_WRITE_BUFFER, at * d.BYTES_PER_ELEMENT, d);
    gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
  }

  /** Let go of the arrays of everything static under `roots` that the card has. May be called again for what was sent later. */
  release(roots: THREE.Object3D[], keep: (m: THREE.Mesh) => boolean): void {
    if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined' || /[?&]keepgeo\b/.test(location.search)) return;
    const kept = new Set<unknown>(), take = new Set<Attr>(), owners = new Map<ArrayBufferLike, number>();
    for (const r of roots) r.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.geometry?.attributes) return;
      const batch = (m as unknown as THREE.BatchedMesh).isBatchedMesh; // (it looks into its index at every draw)
      for (const a of [...Object.values(m.geometry.attributes), m.geometry.index]) {
        if (!a || (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
        if (batch || keep(m)) kept.add(a); else take.add(a as Attr);
      }
    });
    for (const a of take) if (a.array) owners.set(a.array.buffer, (owners.get(a.array.buffer) ?? 0) + 1);
    const strict = !!(window as unknown as { __strictGeo?: boolean }).__strictGeo;
    for (const a of take) {
      const A = a.array as Typed | null;
      if (!A || kept.has(a) || !a.onCard || a.updateRanges.length || (a.watched && !a.watched.buf) || a.usage !== THREE.StaticDrawUsage || A.byteLength < 2048 || A.byteLength !== A.buffer.byteLength || owners.get(A.buffer) !== 1 || !(A.buffer instanceof ArrayBuffer)) continue;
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

  private give(p: Packed, b: ArrayBuffer): void {
    const A = new p.make(b), w = p.attr.watched;
    if (w) { for (const [at, d] of w.since) A.set(d, at); w.since.clear(); w.buf = null; }
    (p.attr as { array: unknown }).array = A;
  }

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
