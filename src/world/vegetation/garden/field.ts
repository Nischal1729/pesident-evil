import * as THREE from 'three';
import { frame as view } from '../../../render/frame';
import { getMaterialDetail } from '../../materials';
import { bakeImpostors, impostorMaterial, impostorQuads, type ImpostorLod, type ImpostorQuad, type ImpostorRig, type ImpostorVariant } from '../impostor';
import { patchVegetation, vegTaa } from '../shaders';
import { gardenTextures } from './atlas';
import { PLANTS, plantGeometry, type PlantKey } from './plants';

/**
 * All garden plants of the campus (plants.ts), drawn in three forms that dissolve into each other:
 *   0 close: every leaf · 1 further off: fewer, larger pieces · then pictures of form 0 (one draw call for all of them)
 * Forms 0 and 1 are one instanced draw per kind of plant, filled every frame with what stands near the camera and in its view, all
 * in one material. Low has no form 0, one variant per plant and a shorter form 1.
 *
 *   field.add('lily', 2, matrix, tint) … field.build(viewDistance) → scene; update(renderer, camera) before every frame
 *
 * Plants are looks only: nothing collides with them, people part them (sway.ts).
 */
const CELL = 8, RIG: ImpostorRig = { frames: 5, grid: 15, minR: 0.05, minTop: 0.05, plant: true };

interface Kind { key: PlantKey; v: number; n: number; lod: [Form | null, Form | null] }
/** One instanced draw. */
interface Form { mesh: THREE.InstancedMesh; m: Float32Array; c: Float32Array; f: Float32Array; fade: THREE.InstancedBufferAttribute }
interface Cell { x: number; y: number; z: number; r: number; /** largest size factor in it */ s: number; from: number; to: number }

export class PlantField {
  readonly group = new THREE.Group();
  private raw: { k: number; m: THREE.Matrix4; c: THREE.Color }[] = [];
  private kinds: Kind[] = [];
  private forms: Form[] = [];
  private index = new Map<string, number>();
  private n = 0;
  // every plant, sorted by cell: matrix, tint, kind, size factor of its distances, height of its middle over its foot
  private mat!: Float32Array; private tint!: Float32Array; private kind!: Uint16Array; private size!: Float32Array; private mid!: Float32Array;
  private cells: Cell[] = [];
  private r0 = 0; private r1 = 20;
  private lod: ImpostorLod = { uLodCam: { value: new THREE.Vector3(1e9, 0, 0) }, uLodR: { value: 20 } };
  private far: THREE.InstancedMesh | null = null;
  private variants: ImpostorVariant[] = [];
  private quads: ImpostorQuad[] = [];
  private baked = false; private failed = false; private farDirty = true;
  private last = new Float32Array(17).fill(NaN);
  private warm = 3;
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private sphere = new THREE.Sphere();
  /** ms of the last build and bake (profiling) */
  timings: Record<string, number> = {};

  constructor() {
    this.group.name = 'plants';
    // the campus is built flat and lifted afterwards (terrain.ts calls this instead of moving the meshes)
    (this.group as THREE.Group & { applyTerrain?: (f: (x: number, z: number) => number) => void }).applyTerrain = (f) => this.lift(f);
    gardenTextures(); // start fetching
  }

  /** Plant one; before build(). `v` picks the variant (any whole number). The matrix is kept. */
  add(key: PlantKey, v: number, m: THREE.Matrix4, tint: THREE.Color): void {
    const P = PLANTS[key], low = getMaterialDetail() === 0;
    if (low && P.near) return;
    const w = low ? P.low ?? 0 : ((v % P.n) + P.n) % P.n, id = `${key}:${w}`;
    let k = this.index.get(id);
    if (k === undefined) { k = this.kinds.length; this.index.set(id, k); this.kinds.push({ key, v: w, n: 0, lod: [null, null] }); }
    this.kinds[k].n++;
    this.raw.push({ k, m, c: tint });
  }

  get count(): number { return this.n || this.raw.length; }

  build(viewDistance: number): THREE.Group {
    const t0 = performance.now(), low = getMaterialDetail() === 0, n = (this.n = this.raw.length);
    if (!n) return this.group;
    this.r0 = low ? 0 : viewDistance * 0.016;
    this.r1 = viewDistance * 0.056;
    this.lod.uLodR.value = this.r1;
    const at = (p: { m: THREE.Matrix4 }) => `${Math.floor(p.m.elements[12] / CELL)},${Math.floor(p.m.elements[14] / CELL)}`;
    const by = new Map<string, typeof this.raw>();
    for (const p of this.raw) { const k = at(p), l = by.get(k); if (l) l.push(p); else by.set(k, [p]); }
    this.mat = new Float32Array(n * 16); this.tint = new Float32Array(n * 3); this.kind = new Uint16Array(n); this.size = new Float32Array(n); this.mid = new Float32Array(n);
    let i = 0;
    for (const l of by.values()) {
      const from = i;
      for (const p of l) {
        const P = PLANTS[this.kinds[p.k].key], e = p.m.elements, sy = Math.hypot(e[4], e[5], e[6]), sx = Math.hypot(e[0], e[1], e[2]);
        p.m.toArray(this.mat, i * 16); p.c.toArray(this.tint, i * 3); this.kind[i] = p.k;
        this.size[i] = P.near ? 1.4 : P.patch ? 0.9 : THREE.MathUtils.clamp(Math.max(P.h * sy, P.r * sx * 1.3) / 0.9, 0.6, 2.6);
        this.mid[i] = P.patch ? 0 : P.h * sy * 0.45;
        i++;
      }
      this.cells.push({ x: 0, y: 0, z: 0, r: 0, s: 0, from, to: i });
    }
    this.raw = [];
    const tex = gardenTextures();
    const mat = new THREE.MeshStandardMaterial({ map: tex.map, normalMap: low ? null : tex.normal, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.7, metalness: 0 });
    mat.name = 'plants';
    patchVegetation(mat, { wind: true, fade: true, leaf: true, plant: true, trans: 0.5 });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.map, alphaTest: 0.5, side: THREE.DoubleSide });
    patchVegetation(depth, { wind: true, fade: true, leaf: true, plant: true, depth: true });
    mat.visible = tex.loaded; void tex.ready.then(() => { mat.visible = true; this.last[16] = NaN; });
    const shared = new Map<PlantKey, Form>();
    for (const k of this.kinds) {
      const P = PLANTS[k.key], g0 = plantGeometry(k.key, k.v, 0), none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
      this.variants.push({ lod: { bark: none, leaves: g0 } });
      for (const f of low ? [1] as const : P.near ? [0] as const : [0, 1] as const) {
        if (f && shared.has(k.key)) { k.lod[1] = shared.get(k.key)!; continue; }
        const n = f && P.alike ? this.kinds.reduce((s, q) => s + (q.key === k.key ? q.n : 0), 0) : k.n;
        const geo = f ? plantGeometry(k.key, k.v, 1) : g0, mesh = new THREE.InstancedMesh(geo, mat, n), fade = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
        geo.setAttribute('aFade', fade);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.name = `plants:shrub:${k.key}${k.v}:${f}`; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
        mesh.castShadow = !low && !P.near; mesh.receiveShadow = true; mesh.customDepthMaterial = depth;
        mesh.count = 0; mesh.visible = false;
        k.lod[f] = { mesh, m: mesh.instanceMatrix.array as Float32Array, c: mesh.instanceColor.array as Float32Array, f: fade.array as Float32Array, fade };
        this.forms.push(k.lod[f]!);
        if (f && P.alike) shared.set(k.key, k.lod[1]!);
        this.group.add(mesh);
      }
    }
    // (form 1 reaches a little lower or higher than form 0: flat pieces hang about their middle)
    this.quads = impostorQuads(this.variants, RIG);
    const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    quad.setAttribute('aImp', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
    quad.setAttribute('aLod', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2));
    const far = (this.far = new THREE.InstancedMesh(quad, mat, n));
    far.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    far.frustumCulled = false; far.castShadow = false; far.receiveShadow = true; far.visible = false; far.matrixAutoUpdate = false; far.name = 'plants:impostors';
    this.group.add(far);
    this.bounds();
    this.timings.build = Math.round(performance.now() - t0);
    return this.group;
  }

  private lift(f: (x: number, z: number) => number): void {
    const M = this.mat;
    for (let i = 0; i < this.n; i++) M[i * 16 + 13] += f(M[i * 16 + 12], M[i * 16 + 14]);
    if (this.n) this.bounds();
    this.farDirty = true;
    this.last[16] = NaN;
  }

  private bounds(): void {
    const M = this.mat;
    for (const c of this.cells) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, s = 0;
      for (let i = c.from; i < c.to; i++) { const x = M[i * 16 + 12], y = M[i * 16 + 13] + this.mid[i], z = M[i * 16 + 14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); s = Math.max(s, this.size[i]); }
      c.x = (x0 + x1) / 2; c.y = (y0 + y1) / 2; c.z = (z0 + z1) / 2; c.s = s; c.r = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2;
    }
  }

  private fillFar(): void {
    const far = this.far!, a = far.geometry.attributes.aImp as THREE.InstancedBufferAttribute, l = far.geometry.attributes.aLod as THREE.InstancedBufferAttribute;
    (far.instanceMatrix.array as Float32Array).set(this.mat); (far.instanceColor!.array as Float32Array).set(this.tint);
    for (let i = 0; i < this.n; i++) { const k = this.kind[i], q = this.quads[k], P = PLANTS[this.kinds[k].key]; a.setXYZW(i, P.near ? 0 : P.patch ? -q.w : q.w, P.near ? 0 : q.h, q.y0, k); l.setXY(i, this.size[i], this.mid[i]); }
    far.instanceMatrix.needsUpdate = far.instanceColor!.needsUpdate = a.needsUpdate = l.needsUpdate = true;
    this.farDirty = false;
  }

  private bake(renderer: THREE.WebGLRenderer): void {
    const t0 = performance.now(), size = RIG.grid * (getMaterialDetail() > 0 ? 128 : 72);
    try {
      const b = bakeImpostors(renderer, this.variants, gardenTextures().map, gardenTextures().map, size, RIG), mat = impostorMaterial(b.albedo, b.normal, size, RIG, this.lod);
      patchVegetation(mat, { leaf: true, trans: 0.42 });
      this.far!.material = mat;
      this.baked = true;
    } catch (e) { console.warn('[plants] no pictures for the distance; the near forms end there', e); this.failed = true; }
    this.timings.bake = Math.round(performance.now() - t0);
  }

  /** Choose what is drawn how; call with the camera that will draw the frame. */
  update(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (!this.n || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera || !gardenTextures().loaded) return;
    vegTaa.value = view.taa ? 1 + (view.no % 16) : 0;
    if (!this.baked && !this.failed) this.bake(renderer);
    if (this.baked && this.farDirty) this.fillFar();
    this.far!.visible = this.baked;
    const e = camera.matrixWorld.elements, L = this.last, fov = (camera as THREE.PerspectiveCamera).fov;
    let same = L[16] === fov && !this.warm;
    for (let i = 0; i < 16 && same; i++) if (Math.abs(L[i] - e[i]) > (i < 12 ? 2e-4 : 2e-3)) same = false;
    if (same) return;
    L.set(e); L[16] = fov;
    const cx = e[12], cy = e[13], cz = e[14], r0 = this.r0, r1 = this.r1, far = this.baked, M = this.mat, T = this.tint;
    this.lod.uLodCam.value.set(cx, cy, cz);
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), renderer.coordinateSystem);
    for (const f of this.forms) f.mesh.count = 0;
    const put = (i: number, f: Form, code: number): void => {
      const j = f.mesh.count++, a = i * 16, b = j * 16, m = f.m;
      for (let q = 0; q < 16; q++) m[b + q] = M[a + q];
      f.c[j * 3] = T[i * 3]; f.c[j * 3 + 1] = T[i * 3 + 1]; f.c[j * 3 + 2] = T[i * 3 + 2]; f.f[j] = code;
    };
    for (const c of this.cells) {
      const d = Math.hypot(c.x - cx, c.y - cy, c.z - cz);
      if (d - c.r > r1 * c.s * 1.05) continue;
      this.sphere.center.set(c.x, c.y, c.z); this.sphere.radius = c.r + 1.6; // (1.6: their own size, and shadows that fall into the picture)
      if (d > c.r + 2 && !this.frustum.intersectsSphere(this.sphere)) continue;
      for (let i = c.from; i < c.to; i++) {
        const a = i * 16, D = Math.hypot(M[a + 12] - cx, M[a + 13] + this.mid[i] - cy, M[a + 14] - cz), q0 = r0 * this.size[i], q1 = r1 * this.size[i];
        const k1 = far ? (D - q1 * 0.96) / (q1 * 0.08) : D > q1 ? 1 : 0;
        if (k1 >= 1) continue;
        const k = this.kinds[this.kind[i]].lod, k0 = q0 ? (D - q0 * 0.92) / (q0 * 0.16) : 1;
        if (k0 <= 0) { put(i, k[0]!, 1); continue; }
        const f0 = k0 >= 1 ? 0 : Math.round((1 - k0) * 64) / 64;
        if (k0 < 1) put(i, k[0]!, f0);
        if (k[1]) put(i, k[1], k0 < 1 ? -1 - f0 : k1 <= 0 ? 1 : Math.round((1 - k1) * 64) / 64);
      }
    }
    for (const f of this.forms) {
      const n = f.mesh.count;
      if (!n && this.warm) { f.m.fill(0, 0, 16); f.mesh.count = 1; } // (their shaders are made with the first frames)
      f.mesh.visible = f.mesh.count > 0;
      if (!f.mesh.visible) continue;
      const w = f.mesh.count;
      for (const [b, s] of [[f.mesh.instanceMatrix, 16], [f.mesh.instanceColor!, 3], [f.fade, 1]] as const) { b.clearUpdateRanges(); b.addUpdateRange(0, w * s); b.needsUpdate = true; }
    }
    if (this.warm) this.warm--;
  }
}
