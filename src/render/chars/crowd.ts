import * as THREE from 'three';
import type { Body } from './bodies';
import { NCORE } from './rig';
import { FACE_TEXELS } from './faces';
import { characterMaterial, characterDepth, type CharacterUniforms } from './material';

/** Texels per character after its bone matrices: colours and effect parameters (see material.ts). */
export const PARAMS = 13;

/**
 * The poses of many characters in one float texture: one row per character, three texels (a 3x4 world matrix) per bone,
 * then PARAMS texels of per-character parameters. One upload per frame, whatever the number of characters.
 */
export class PosePool {
  readonly width: number;
  readonly data: Float32Array;
  readonly tex: THREE.DataTexture;
  private free: number[] = [];
  private top = 0;

  /** `extra`: texels after the parameters (people: their faces, see face.ts) */
  constructor(readonly bones: number, readonly rows: number, extra = 0) {
    this.width = bones * 3 + PARAMS + extra;
    this.data = new Float32Array(this.width * rows * 4);
    this.tex = new THREE.DataTexture(this.data, this.width, rows, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter;
    this.tex.generateMipmaps = false;
    this.tex.needsUpdate = true;
  }

  alloc(): number {
    const r = this.free.pop() ?? (this.top < this.rows ? this.top++ : -1);
    return r;
  }

  release(r: number): void { if (r >= 0) this.free.push(r); }

  /** Offset (in floats) of a row / of its parameters. */
  at(row: number): number { return row * this.width * 4; }
  paramsAt(row: number): number { return (row * this.width + this.bones * 3) * 4; }

  commit(): void {
    if (!this.top) return;
    // the whole texture in one call (~150 KB): three.js would upload partial ranges row by row
    this.tex.needsUpdate = true;
  }
}

const MAX = 128;

/** All instances of one body at one level of detail: a single draw call in the main pass and one in the shadow pass. */
export class CharBatch {
  mesh: THREE.Mesh;
  private rows = new Float32Array(MAX);
  private srows = new Float32Array(MAX);
  private aRow: THREE.InstancedBufferAttribute;
  private aRowS: THREE.InstancedBufferAttribute;
  private n = 0;
  private ns = 0;

  constructor(body: Body, lod: number, mat: THREE.Material, depth: THREE.Material) {
    const g = new THREE.InstancedBufferGeometry();
    const s = body.lods[lod];
    for (const k of Object.keys(s.attributes)) g.setAttribute(k, s.attributes[k]);
    g.setIndex(s.index);
    this.aRow = new THREE.InstancedBufferAttribute(this.rows, 1);
    this.aRowS = new THREE.InstancedBufferAttribute(this.srows, 1);
    this.aRow.setUsage(THREE.DynamicDrawUsage);
    this.aRowS.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aRow', this.aRow);
    g.setAttribute('aRowS', this.aRowS);
    g.instanceCount = 0;
    const m = (this.mesh = new THREE.Mesh(g, mat));
    m.name = `${body.id}.lod${lod}`;
    m.customDepthMaterial = depth;
    m.frustumCulled = false; // culled per character by the manager
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    // the shadow pass draws its own list of instances
    m.onBeforeShadow = () => { g.instanceCount = this.ns; };
    m.onAfterShadow = () => { g.instanceCount = this.n; };
    m.visible = false;
  }

  begin(): void { this.n = this.ns = 0; }
  add(row: number): void { if (this.n < MAX) this.rows[this.n++] = row; }
  addShadow(row: number): void { if (this.ns < MAX) this.srows[this.ns++] = row; }

  end(): void {
    const g = this.mesh.geometry as THREE.InstancedBufferGeometry;
    this.mesh.visible = this.n + this.ns > 0;
    if (!this.mesh.visible) return;
    g.instanceCount = this.n;
    this.mesh.castShadow = this.ns > 0;
    if (this.n) { this.aRow.clearUpdateRanges(); this.aRow.addUpdateRange(0, this.n); this.aRow.needsUpdate = true; }
    if (this.ns) { this.aRowS.clearUpdateRanges(); this.aRowS.addUpdateRange(0, this.ns); this.aRowS.needsUpdate = true; }
  }

  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}

/** Everything needed to draw characters of a set of bodies: pose textures, materials, batches. */
export class Crowd {
  readonly group = new THREE.Group();
  readonly infected = new PosePool(NCORE, 128);
  readonly people: PosePool;
  private batches = new Map<string, CharBatch[]>();
  private mats = new Map<string, { mat: THREE.Material; depth: THREE.Material }>();
  readonly uniforms: CharacterUniforms;
  /** the camera that last drew the characters */
  camera: THREE.Camera | null = null;

  constructor(uniforms: CharacterUniforms, peopleBones: number, peopleRows = 64) {
    this.uniforms = uniforms;
    this.people = new PosePool(peopleBones, peopleRows, FACE_TEXELS);
    this.group.name = 'characters';
    this.group.matrixAutoUpdate = false;
  }

  pool(b: Body): PosePool { return b.infected ? this.infected : this.people; }

  materials(b: Body): { mat: THREE.Material; depth: THREE.Material } {
    let m = this.mats.get(b.id);
    if (!m) {
      const pool = this.pool(b);
      this.mats.set(b.id, (m = { mat: characterMaterial(b, pool, this.uniforms), depth: characterDepth(b, pool) }));
    }
    return m;
  }

  batch(b: Body, lod: number): CharBatch {
    let l = this.batches.get(b.id);
    if (!l) {
      const { mat, depth } = this.materials(b);
      l = b.lods.map((_, i) => new CharBatch(b, i, mat, depth));
      this.batches.set(b.id, l);
      for (const x of l) { this.group.add(x.mesh); x.mesh.onBeforeRender = (_r, _s, cam) => { this.camera = cam; }; }
    }
    return l[Math.min(lod, l.length - 1)];
  }

  begin(): void { for (const l of this.batches.values()) for (const b of l) b.begin(); }
  end(): void {
    for (const l of this.batches.values()) for (const b of l) b.end();
    this.infected.commit();
    this.people.commit();
  }
}
