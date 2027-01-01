import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting, worldUniforms, type PBRSet } from './materials';
import { foliageTextures } from './vegetation/atlas';
import { bakeImpostors, impostorLod, impostorMaterial, impostorQuads, MAX_VARIANTS, type BakedImpostors, type ImpostorQuad } from './vegetation/impostor';
import { frame as view } from '../render/frame';
import { patchVegetation, vegTaa } from './vegetation/shaders';
import { generateTree, SPECIES_VARIANTS, TRUNK_R, type SpeciesKey, type TreeModel } from './vegetation/treeGen';

export type TreeSpecies = SpeciesKey;

// start fetching the vegetation atlases as soon as the world code loads (in parallel with the other textures)
foliageTextures();

/** Legacy wind for simple cards (height-based sway; still used by some small instanced plants). */
export function windify(mat: THREE.MeshStandardMaterial, amount: number): void {
  mat.onBeforeCompile = (shader) => {
    injectWorldLighting(shader);
    shader.uniforms.uTime = worldUniforms.uTime;
    shader.uniforms.uWind = worldUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 ip = vec3(0.0);
  #ifdef USE_INSTANCING
    ip = instanceMatrix[3].xyz;
  #endif
  #ifdef USE_BATCHING
    ip = batchingMatrix[3].xyz;
  #endif
  float h = max(transformed.y - 2.0, 0.0);
  float ph = ip.x * 0.13 + ip.z * 0.17;
  float sway = sin(uTime * 1.3 + ph) * 0.5 + sin(uTime * 2.7 + ph * 1.7 + transformed.x) * 0.25;
  transformed.x += sway * h * ${amount.toFixed(4)} * uWind;
  transformed.z += cos(uTime * 1.1 + ph) * h * ${(amount * 0.6).toFixed(4)} * uWind;
}`);
  };
  mat.customProgramCacheKey = () => `wind_${amount}`;
}

/** BatchedMesh that runs a per-frame hook (LOD selection) before its own per-instance culling. */
class VegBatch extends THREE.BatchedMesh {
  hook: ((renderer: THREE.WebGLRenderer, camera: THREE.Camera) => void) | null = null;
  override onBeforeRender(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry, material: THREE.Material, group: THREE.Group): void {
    if (scene && this.hook) this.hook(renderer, camera);
    super.onBeforeRender(renderer, scene, camera, geometry, material, group);
  }
}

interface Tree {
  sp: TreeSpecies;
  vi: number; // index into the generated variant list
  pos: THREE.Vector3; // crown centre
  m: THREE.Matrix4;
  size: number; // LOD size factor
  tint: THREE.Color;
  idA: number; idB: number; // pooled batch instances of lod0 / lod1 (-1 = none)
  fa: number; fb: number; // their fade codes
}

/** One tree for TreeSystem.addMany(). */
export interface TreePlacement { sp: TreeSpecies; x: number; z: number; scale?: number; rot?: number; y?: number; tint?: THREE.Color }

const frac = (v: number) => ((v % 1) + 1) % 1;

/** Crown radius in metres at scale 1, and how much leaf litter falls under it. */
export const CROWN: Record<TreeSpecies, [number, number]> = { rain: [8.6, 0.85], gulmohar: [6.6, 0.75], copperpod: [4.2, 0.8], neem: [4.2, 0.85], champa: [1.3, 0.4], ficus: [6.4, 0.9], shade: [6.8, 0.9], ashoka: [1.6, 0.5], cloud: [3.0, 0.45], sapling: [1.5, 0.4], maroon: [1.2, 0.45], frangipani: [2.1, 0.55], palm: [2.0, 0.2], royalpalm: [2.4, 0.15] };

/**
 * Trees: procedurally generated species variants (see vegetation/treeGen.ts), drawn as
 *   lod0 (near)  all wood + folded leaf cards
 *   lod1 (mid)   limbs + enlarged leaf cards
 *   impostor     baked camera-facing billboards (vegetation/impostor.ts)
 * with dithered cross-fades between levels. All trees share one bark and one leaf BatchedMesh plus one impostor
 * InstancedMesh → 3 draw calls + 2 per shadow cascade for any number of trees. Batch instances are pooled: only trees
 * inside the impostor distance hold one, and impostors are static on the GPU, so thousands of far trees are free.
 *
 *   const trees = new TreeSystem();
 *   trees.add('neem', x, z, scale, rot, y);     // or trees.addMany([{ sp, x, z, scale, rot, y }, ...])
 *   scene.add(trees.build({ viewDistance }));
 *   trees.addMany(cityTrees);                   // also works after build() (new species are generated and re-baked)
 */
export class TreeSystem {
  private trees: Tree[] = [];
  group = new THREE.Group();
  private barkMat: THREE.MeshStandardMaterial;
  private leafMat: THREE.MeshStandardMaterial;
  private barkDepth: THREE.MeshDepthMaterial;
  private leafDepth: THREE.MeshDepthMaterial;
  private bark?: VegBatch;
  private leaves?: VegBatch;
  private imp?: THREE.InstancedMesh;
  private impMat: THREE.MeshStandardMaterial | null = null;
  private impDirty = true;
  private baked: BakedImpostors | null = null;
  private bakeFailed = false;
  private index = new Map<string, number>();
  private variants: { sp: TreeSpecies; model: TreeModel; ids: number[][] }[] = [];
  private quads: ImpostorQuad[] = [];
  private free: number[] = [];
  private poolN = 0;
  private built = false;
  private r0 = 30;
  private r1 = 100;
  private lastCam = new THREE.Vector3(1e9, 0, 0);
  private lastFrame = -1;
  private framesSince = 0;
  private c4 = new THREE.Vector4();
  /** Generation / bake timings (ms) for profiling. */
  timings: Record<string, number> = {};

  constructor(bark?: PBRSet) {
    void bark;
    const tex = foliageTextures(), detail = getMaterialDetail();
    this.barkMat = new THREE.MeshStandardMaterial({ map: tex.bark, normalMap: tex.barkN, roughness: 0.92, metalness: 0, vertexColors: true });
    this.barkMat.normalScale.set(1.3, 1.3);
    patchVegetation(this.barkMat, { wind: true, fade: true, barkAtlas: true });
    this.leafMat = new THREE.MeshStandardMaterial({ map: tex.leaves, normalMap: detail > 0 ? tex.leavesN : null, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.62, metalness: 0 });
    this.leafMat.normalScale.set(0.8, 0.8);
    patchVegetation(this.leafMat, { wind: true, fade: true, leaf: true, trans: 0.5 });
    this.barkDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    patchVegetation(this.barkDepth, { wind: true, fade: true });
    this.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.leaves, alphaTest: 0.5, side: THREE.DoubleSide });
    patchVegetation(this.leafDepth, { wind: true, fade: true, leaf: true, depth: true });
    // hide until the atlases arrive (an unloaded texture samples opaque black)
    this.barkMat.visible = tex.barkLoaded;
    this.leafMat.visible = tex.leavesLoaded;
    tex.ready.then(() => { this.barkMat.visible = true; this.leafMat.visible = true; });
    this.group.name = 'trees';
    this.group.userData.noTerrain = true; // lifted through applyTerrain (the instances rebuild from the tree matrices)
  }

  /** Lift every tree by f(x, z) (the campus terrain, src/world/terrain.ts). */
  applyTerrain(f: (x: number, z: number, y?: number) => number): void {
    for (const t of this.trees) {
      const dy = f(t.m.elements[12], t.m.elements[14], t.m.elements[13]);
      if (!dy) continue;
      t.m.elements[13] += dy;
      t.pos.y += dy;
      this.release(t);
    }
    this.impDirty = true;
    this.lastCam.set(1e9, 0, 0); // force a full LOD pass
  }

  /** `y` lifts the tree onto a planter / terrace (default: ground). */
  add(species: TreeSpecies, x: number, z: number, scale = 1, rot = 0, y = 0, tint?: THREE.Color): void {
    this.addMany([{ sp: species, x, z, scale, rot, y, tint }]);
  }

  /** Add trees, before or after build(). Heights are final after applyTerrain(): pass world heights when calling later. */
  addMany(list: readonly TreePlacement[]): void {
    for (const { sp, x, z, scale = 1, rot = 0, y = 0, tint: dye } of list) {
      const j = frac(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453), j1 = frac(Math.sin(x * 3.1 + z * 1.7) * 9143.1), j2 = frac(Math.sin(x * 1.3 - z * 2.9) * 5417.7);
      const sxz = scale * (0.95 + j2 * 0.1), sy = scale * (0.9 + frac(x * 7.13 + z * 3.7) * 0.2);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(sxz, sy, sxz));
      const v = Math.floor(j * SPECIES_VARIANTS[sp]) % SPECIES_VARIANTS[sp], b = 0.88 + j1 * 0.22;
      const tint = new THREE.Color(b * (0.95 + j2 * 0.12), b, b * (1.04 - j2 * 0.1));
      if (dye) tint.multiply(dye);
      const t: Tree = { sp, vi: v, pos: new THREE.Vector3(x, y, z), m, size: 1, tint, idA: -1, idB: -1, fa: 0, fb: 0 };
      this.trees.push(t);
      if (this.built) this.settle(t);
    }
    if (this.built && list.length) this.finishBuild();
  }

  count(): number { return this.trees.length; }

  /** Crown footprints with a leaf-litter weight (for the ground's site map). */
  crowns(): { x: number; z: number; r: number; k: number }[] {
    return this.trees.filter((t) => t.m.elements[13] < 1.5).map((t) => { const s = t.m.getMaxScaleOnAxis(), e = t.m.elements; return { x: e[12], z: e[14], r: CROWN[t.sp][0] * s, k: CROWN[t.sp][1] }; });
  }

  trunkRadius(species: TreeSpecies, scale: number): number {
    return Math.max(0.12, TRUNK_R[species] * scale * 1.1);
  }

  /** LOD distances follow the quality profile's view distance (high 500 m → lod0 < 30 m, impostor > 100 m). */
  build(opts: { viewDistance?: number } = {}): THREE.Group {
    const vd = opts.viewDistance ?? 500, t0 = performance.now();
    this.r0 = vd * 0.06;
    this.r1 = vd * 0.2;
    impostorLod.uLodR.value = this.r1;
    if (!this.trees.length) return this.group;
    this.built = true;
    for (const t of this.trees) this.settle(t);
    this.finishBuild();
    this.timings.build = Math.round(performance.now() - t0);
    return this.group;
  }

  /** Resolve a tree's variant (generating it on first use) and its LOD size. */
  private settle(t: Tree): void {
    let v = t.vi, vi = this.index.get(`${t.sp}:${v}`);
    if (vi === undefined && this.variants.length >= MAX_VARIANTS) { for (v = 0; v < SPECIES_VARIANTS[t.sp] && vi === undefined; v++) vi = this.index.get(`${t.sp}:${v}`); vi ??= 0; }
    if (vi === undefined) {
      vi = this.variants.length;
      this.index.set(`${t.sp}:${v}`, vi);
      this.variants.push({ sp: t.sp, model: generateTree(t.sp, v), ids: [] });
    }
    t.vi = vi;
    const h = this.variants[vi].model.height * t.m.elements[5];
    t.size = 0.55 + 0.45 * THREE.MathUtils.clamp(h / 10, 0.4, 1.5);
    t.pos.y = t.m.elements[13] + h * 0.45;
  }

  /** (Re)create what depends on the variant list and the tree count. */
  private finishBuild(): void {
    const fresh = this.variants.filter((v) => !v.ids.length), pick = (m: TreeModel, lod: 0 | 1, k: 0 | 1) => (lod ? m.lod1 : m.lod0)[k ? 'leaves' : 'bark'];
    if (fresh.length) {
      for (const k of [0, 1] as const) {
        let nV = 0, nI = 0;
        for (const v of this.variants) for (const lod of [0, 1] as const) { const g = pick(v.model, lod, k); nV += g.attributes.position.count; nI += g.index!.count; }
        let bm = k ? this.leaves : this.bark;
        if (!bm) {
          bm = new VegBatch(96, nV, nI, k ? this.leafMat : this.barkMat);
          bm.customDepthMaterial = k ? this.leafDepth : this.barkDepth;
          bm.castShadow = bm.receiveShadow = true;
          bm.perObjectFrustumCulled = true;
          bm.sortObjects = false;
          bm.frustumCulled = false;
          bm.name = k ? 'trees:leaves' : 'trees:bark';
          bm.hook = (r, c) => this.update(r, c);
          if (k) this.leaves = bm; else this.bark = bm;
          this.group.add(bm);
        } else bm.setGeometrySize(nV, nI);
        for (const v of fresh) for (const lod of [0, 1] as const) v.ids[lod * 2 + k] = [bm.addGeometry(pick(v.model, lod, k))];
      }
      this.quads = impostorQuads(this.variants.map((v) => ({ lod: v.model.lod0 })));
      this.baked?.dispose();
      this.baked = null;
      this.bakeFailed = false;
    }
    // impostor billboards: one static instance per tree (material + atlas come from the first bake)
    if (this.imp) { this.group.remove(this.imp); this.imp.geometry.dispose(); this.imp.dispose(); }
    const n = this.trees.length, quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    quad.setAttribute('aImp', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    quad.setAttribute('aLod', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
    const imp = new THREE.InstancedMesh(quad, this.impMat ?? this.barkMat, n);
    imp.frustumCulled = false;
    imp.castShadow = false;
    imp.receiveShadow = true;
    imp.visible = false;
    imp.name = 'trees:impostors';
    this.imp = imp;
    this.group.add(imp);
    this.impDirty = true;
    this.lastCam.set(1e9, 0, 0);
  }

  private fillImpostors(): void {
    const imp = this.imp!, a = imp.geometry.attributes.aImp as THREE.InstancedBufferAttribute, l = imp.geometry.attributes.aLod as THREE.InstancedBufferAttribute;
    this.trees.forEach((t, i) => {
      const q = this.quads[t.vi];
      imp.setMatrixAt(i, t.m);
      imp.setColorAt(i, t.tint);
      a.setXYZW(i, q.w, q.h, q.y0, t.vi);
      l.setXY(i, t.size, t.pos.y - t.m.elements[13]);
    });
    imp.instanceMatrix.needsUpdate = a.needsUpdate = l.needsUpdate = true;
    if (imp.instanceColor) imp.instanceColor.needsUpdate = true;
    this.impDirty = false;
  }

  private bake(renderer: THREE.WebGLRenderer): void {
    const tex = foliageTextures(), t0 = performance.now(), size = getMaterialDetail() > 1 ? 3072 : 2048;
    try {
      this.baked = bakeImpostors(renderer, this.variants.map((v) => ({ lod: v.model.lod0 })), tex.leaves, tex.bark, size);
    } catch (e) {
      console.warn('[trees] impostor bake failed; using lod1 at all distances', e);
      this.bakeFailed = true;
      return;
    }
    const mat = impostorMaterial(this.baked.albedo, this.baked.normal, size);
    patchVegetation(mat, { leaf: true, trans: 0.4 });
    this.impMat?.dispose();
    this.impMat = mat;
    this.imp!.material = mat;
    this.timings.bake = Math.round(performance.now() - t0);
    this.lastCam.set(1e9, 0, 0); // force a full LOD pass
  }

  // ---- pooled batch instances (ids are the same in the bark and the leaf batch: both are driven in lockstep)

  private acquire(t: Tree, lod: 0 | 1): number {
    const bark = this.bark!, leaves = this.leaves!, ids = this.variants[t.vi].ids;
    let id = this.free.pop();
    if (id === undefined) {
      if (this.poolN >= bark.maxInstanceCount) { const n = Math.ceil(this.poolN * 1.6); bark.setInstanceCount(n); leaves.setInstanceCount(n); }
      id = bark.addInstance(ids[lod * 2][0]);
      leaves.addInstance(ids[lod * 2 + 1][0]);
      this.poolN++;
    } else { bark.setGeometryIdAt(id, ids[lod * 2][0]); leaves.setGeometryIdAt(id, ids[lod * 2 + 1][0]); }
    bark.setMatrixAt(id, t.m); leaves.setMatrixAt(id, t.m);
    bark.setVisibleAt(id, true); leaves.setVisibleAt(id, true);
    return id;
  }

  private setLod(t: Tree, lod: 0 | 1, on: boolean, fade: number): void {
    let id = lod ? t.idB : t.idA;
    if (!on) {
      if (id < 0) return;
      this.bark!.setVisibleAt(id, false); this.leaves!.setVisibleAt(id, false);
      this.free.push(id);
      id = -1;
    } else {
      const isNew = id < 0;
      if (isNew) id = this.acquire(t, lod);
      if (isNew || (lod ? t.fb : t.fa) !== fade) {
        this.c4.set(t.tint.r, t.tint.g, t.tint.b, fade);
        this.bark!.setColorAt(id, this.c4); this.leaves!.setColorAt(id, this.c4);
        if (lod) t.fb = fade; else t.fa = fade;
      }
    }
    if (lod) t.idB = id; else t.idA = id;
  }

  private release(t: Tree): void { if (this.built) { this.setLod(t, 0, false, 0); this.setLod(t, 1, false, 0); } }

  /** LOD selection (called from the batches' onBeforeRender with the rendering camera; runs when the camera moved). */
  private update(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    const frame = renderer.info.render.frame;
    if (frame === this.lastFrame) return;
    if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
    this.lastFrame = frame;
    vegTaa.value = view.taa ? 1 + (view.no % 16) : 0;
    const tex = foliageTextures();
    if (!this.baked && !this.bakeFailed && tex.leavesLoaded && tex.barkLoaded) this.bake(renderer);
    const useImp = !!this.baked;
    if (useImp && this.impDirty) this.fillImpostors();
    this.imp!.visible = useImp;
    const e = camera.matrixWorld.elements;
    const cx = e[12], cy = e[13], cz = e[14];
    this.framesSince++;
    const dx = cx - this.lastCam.x, dy = cy - this.lastCam.y, dz = cz - this.lastCam.z;
    if (dx * dx + dy * dy + dz * dz < 0.04 && this.framesSince < 20) return;
    this.framesSince = 0;
    this.lastCam.set(cx, cy, cz);
    impostorLod.uLodCam.value.set(cx, cy, cz);
    for (const t of this.trees) {
      const x = t.pos.x - cx, y = t.pos.y - cy, z = t.pos.z - cz, d2 = x * x + y * y + z * z, r0 = this.r0 * t.size, r1 = this.r1 * t.size;
      if (useImp && d2 > r1 * r1 * 1.09) { if (t.idA >= 0) this.setLod(t, 0, false, 0); if (t.idB >= 0) this.setLod(t, 1, false, 0); continue; }
      const d = Math.sqrt(d2), k0 = Math.min(1, Math.max(0, (d - r0 * 0.95) / (r0 * 0.1))), k1 = useImp ? Math.min(1, Math.max(0, (d - r1 * 0.96) / (r1 * 0.08))) : 0;
      const q0 = Math.round((1 - k0) * 64) / 64, q1 = Math.round((1 - k1) * 64) / 64;
      this.setLod(t, 0, k0 < 1, q0);
      this.setLod(t, 1, k0 > 0 && k1 < 1, k0 < 1 ? -1 - q0 : q1); // complement of lod0, then of the impostor
    }
  }
}
