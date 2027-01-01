import * as THREE from 'three';

/**
 * three.js keeps one shader program in mind per material. A material worn by plain and by instanced meshes (or by instanced ones
 * with and without their own colours) needs two, and at every change between them, several times a frame, it works out from
 * scratch which one: 100 KB of garbage in every frame and about 0.1 ms. So instanced meshes get a stand-in: an object that is the
 * same material in every respect (it reads through to it, later changes included) but counts as another one.
 */
type Inst = THREE.InstancedMesh & { customDepthMaterial?: THREE.Material };
const newId = (): number => (new THREE.Material() as unknown as { id: number }).id;

const stand = new Map<THREE.Material, Map<string, THREE.Material>>();
function standIn(m: THREE.Material, kind: string): THREE.Material {
  let by = stand.get(m);
  if (!by) stand.set(m, by = new Map());
  let s = by.get(kind);
  if (!s) {
    s = Object.create(m) as THREE.Material;
    Object.defineProperty(s, 'id', { value: newId() }); // (draws are sorted by it)
    by.set(kind, s);
  }
  return s;
}

const depth = new Map<string, THREE.MeshDepthMaterial>();

/** Call once, when the campus stands and before its shaders are made. */
export function splitPrograms(scene: THREE.Scene): void {
  for (const r of scene.children) r.traverse((o) => {
    const m = o as Inst;
    if (!m.isInstancedMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial, kind = m.instanceColor ? 'colour' : 'plain';
    // the shadow maps' own material likewise; what is cut out by its picture gets a private one from three.js already
    if (m.castShadow && !m.customDepthMaterial && !mat.alphaTest && !mat.alphaToCoverage && !mat.displacementMap) {
      let d = depth.get(kind);
      if (!d) { d = new THREE.MeshDepthMaterial(); d.name = `instancedDepth:${kind}`; depth.set(kind, d); }
      m.customDepthMaterial = d;
    }
    if (r.name === 'campus' || r.name === 'props') m.material = standIn(mat, kind); // (others change theirs while playing)
  });
}

/**
 * What three.js remembers of the last values of a uniform is an array that can hold anything (some hold true and false), so every
 * fraction written into it becomes an object of its own: 80 KB a frame. In an array that began with fractions they lie flat.
 * Cheap to call every frame: it only looks at programs that are new.
 */
interface Uni { addr?: WebGLUniformLocation; setValue?: (gl: WebGL2RenderingContext, v: unknown, t?: unknown) => void; type?: number; /** lists of values have one: they are flat already */ size?: number; cache?: unknown; seq?: Uni[] }
const FLAT: Record<number, number> = { 0x1406: 1, 0x8b50: 2, 0x8b51: 3, 0x8b52: 4, 0x8b5b: 9, 0x8b5c: 16 }; // float, vec2, vec3, vec4, mat3, mat4
const FRACTIONS = [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1];
const done = new WeakSet<object>();
let seen = 0, wait = 0;
/** Most of what is sent is matrices, two or three for every thing drawn: a setter that never sees anything else stays fast. */
const M = new Float32Array(16);
function matrices(u: Uni, last: number[]): void {
  const any = u.setValue!, at = u.addr!;
  u.setValue = function (gl, v, t) {
    const e = (v as THREE.Matrix4).elements;
    if (!e) { any.call(u, gl, v, t); return; }
    let same = true;
    for (let i = 0; i < 16; i++) { const x = e[i]; if (last[i] !== x) { last[i] = x; same = false; } M[i] = x; }
    if (!same) gl.uniformMatrix4fv(at, false, M);
  };
}
export function flatUniforms(renderer: THREE.WebGLRenderer): void {
  const L = renderer.info.programs as unknown as { getUniforms(): Uni; isReady(): boolean }[] | null;
  if (!L || (L.length === seen && wait === 0)) return;
  if (L.length !== seen) { seen = L.length; wait = 30; return; } // let them be drawn once: asking earlier would hold up the frame
  if (--wait) return;
  const visit = (u: Uni): void => {
    if (u.seq) { u.seq.forEach(visit); return; }
    const n = u.type === undefined || u.size !== undefined ? 0 : FLAT[u.type];
    if (n && Array.isArray(u.cache) && u.cache.length <= n) {
      const f = FRACTIONS.slice(0, n).fill(NaN); // (equal to nothing: not sent yet)
      if (u.cache.every((v) => typeof v === 'number')) u.cache.forEach((v, i) => { f[i] = v as number; });
      u.cache = f;
      if (u.type === 0x8b5c && u.setValue) matrices(u, f);
    }
  };
  for (const p of L) if (!done.has(p)) { if (!p.isReady()) { wait = 30; continue; } done.add(p); visit(p.getUniforms()); }
}
