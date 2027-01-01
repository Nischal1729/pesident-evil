import * as THREE from 'three';

/**
 * A light-weight copy of the static world (buildings, interiors, terrain, trees) made only of depth: flat list of
 * meshes that share the real geometry. The far shadow map and the light volumes render it from many directions
 * without walking the real scene graph or its level-of-detail logic.
 */
const VERT = /* glsl */ `
#ifdef ALPHA
  out vec2 vUv;
#endif
void main() {
  vec4 p = vec4( position, 1.0 );
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  #ifdef ALPHA
    vUv = uv;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`;
const FRAG = /* glsl */ `
out vec4 o;
#ifdef ALPHA
  in vec2 vUv; uniform sampler2D map;
#endif
void main() {
  #ifdef ALPHA
    if ( texture( map, vUv ).a < 0.4 ) discard;
  #endif
  o = vec4( 1.0 );
}`;

const depthMat = (alpha: THREE.Texture | null): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  name: alpha ? 'staticDepthAlpha' : 'staticDepth', glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
  uniforms: alpha ? { map: { value: alpha } } : {}, defines: alpha ? { ALPHA: 1 } : {},
  side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, fog: false, toneMapped: false,
});

/** Things that never block light: glass, decals, grass, lamps themselves. */
const SKIP = /glass|decal|blades|grass|hedgeFluff|shrub|cycad|coneLamp|impostor|lights|lamp|emissive|signs|nets|skylight|lodhook|far(Front|Wall|Glass)/i;

interface Cell { x: number; y: number; z: number; a: number; street: boolean }
export interface Emitter { pos: THREE.Vector3; area: number; street: boolean }

export class StaticScene {
  readonly scene = new THREE.Scene();
  /** Outdoor meshes (far shadows) and interior ones (light volumes only). */
  readonly outer: THREE.Mesh[] = [];
  readonly inner: THREE.Mesh[] = [];
  /** Ceiling panels and other always-lit surfaces, clustered to a few hundred points. */
  readonly emitters: Emitter[] = [];
  readonly box = new THREE.Box3();
  /** the same for instanced meshes (one material in two programs is worked out anew at every change, see programs.ts) */
  private many: THREE.ShaderMaterial;

  constructor(root: THREE.Scene) {
    this.scene.matrixWorldAutoUpdate = false;
    this.scene.matrixAutoUpdate = false;
    const mat = depthMat(null);
    this.many = depthMat(null);
    const cells = new Map<string, Cell>();
    const visit = (o: THREE.Object3D, inside: boolean): void => {
      if (o.name === 'trees') { this.trees(o); return; }
      const lod = o as THREE.LOD;
      if (lod.isLOD) { if (lod.levels[0]) visit(lod.levels[0].object, true); return; }
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) {
        const mm = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material & { alphaTest: number; emissive?: THREE.Color };
        // both faces cast: with back faces alone (the default) light slips through thin slabs and under walls that end at a plinth
        if (m.castShadow && mm.side === THREE.FrontSide && !mm.transparent && !(m as unknown as THREE.BatchedMesh).isBatchedMesh) mm.shadowSide = THREE.DoubleSide;
        if (/lights$|:lamp$|^emissive/.test(m.name) && !(m as THREE.InstancedMesh).isInstancedMesh) this.cluster(m, cells);
        else if (!mm.transparent && !mm.alphaTest && !SKIP.test(m.name) && !/^glass/.test(mm.name)) this.add(m, mat, inside || !m.castShadow && !/ground|terrain|road|kerb/.test(m.name));
      }
      for (const c of o.children) visit(c, inside);
    };
    for (const c of root.children) {
      if (c.name === 'campus' || c.name.startsWith('city') || c.userData.staticWorld) visit(c, false);
      else if (c.name === 'props') for (const p of c.children) if (p.name === 'prop:static') visit(p, false);
    }
    for (const c of cells.values()) if (c.a > 0.02) this.emitters.push({ pos: new THREE.Vector3(c.x / c.a, c.y / c.a, c.z / c.a), area: c.a, street: c.street });
  }

  private add(src: THREE.Mesh, mat: THREE.Material, inner: boolean): void {
    src.updateWorldMatrix(true, false);
    const im = src as THREE.InstancedMesh;
    let p: THREE.Mesh;
    if (im.isInstancedMesh) {
      const q = new THREE.InstancedMesh(im.geometry, this.many, im.count);
      q.instanceMatrix = im.instanceMatrix;
      p = q;
    } else p = new THREE.Mesh(src.geometry, mat);
    this.push(p, src.matrixWorld, inner);
  }

  private push(p: THREE.Mesh, world: THREE.Matrix4, inner: boolean): void {
    p.matrixAutoUpdate = false;
    p.matrixWorldAutoUpdate = false;
    p.matrixWorld.copy(world);
    p.matrix.copy(world);
    this.scene.add(p);
    (inner ? this.inner : this.outer).push(p);
    if (!inner) this.box.expandByObject(p);
  }

  /** World box of a depth proxy. */
  static bounds(m: THREE.Mesh): THREE.Box3 {
    const im = m as THREE.InstancedMesh, b = new THREE.Box3();
    if (im.isInstancedMesh) { if (!im.boundingBox) im.computeBoundingBox(); b.copy(im.boundingBox!); }
    else { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.copy(m.geometry.boundingBox!); }
    return b.applyMatrix4(m.matrixWorld);
  }

  /** Every tree at its middle level of detail, instanced per species variant (the game's own batch follows the camera). */
  private trees(group: THREE.Object3D): void {
    group.updateWorldMatrix(true, false);
    for (const c of group.children) {
      const b = c as THREE.BatchedMesh;
      if (!b.isBatchedMesh) continue;
      const leaves = /leaves/.test(b.name);
      const map = (b.material as THREE.MeshStandardMaterial).map;
      const m = leaves && map ? depthMat(map) : this.many;
      const by = new Map<number, THREE.Matrix4[]>();
      for (let i = 1; i < b.instanceCount; i += 2) { // TreeSystem adds (full, reduced) pairs
        const g = b.getGeometryIdAt(i);
        const l = by.get(g) ?? [];
        l.push(b.getMatrixAt(i, new THREE.Matrix4()));
        by.set(g, l);
      }
      for (const [g, list] of by) {
        const r = b.getGeometryRangeAt(g)!;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', b.geometry.attributes.position);
        if (leaves) geo.setAttribute('uv', b.geometry.attributes.uv);
        geo.setIndex(b.geometry.index);
        geo.setDrawRange(r.start, r.count);
        const q = new THREE.InstancedMesh(geo, m, list.length);
        list.forEach((x, i) => q.setMatrixAt(i, x));
        const bb = new THREE.Box3(), one = b.getBoundingBoxAt(g, new THREE.Box3())!, tmp = new THREE.Box3();
        for (const x of list) bb.union(tmp.copy(one).applyMatrix4(x));
        q.boundingBox = bb;
        q.boundingSphere = bb.getBoundingSphere(new THREE.Sphere());
        geo.boundingBox = one.clone(); geo.boundingSphere = one.getBoundingSphere(new THREE.Sphere());
        this.push(q, group.matrixWorld, false);
      }
    }
  }

  /** Light-emitting triangles gathered into ~2.5 m cells. */
  private cluster(m: THREE.Mesh, cells: Map<string, Cell>): void {
    const street = m.name.startsWith('emissive'); // outdoor fittings follow the street lamps
    m.updateWorldMatrix(true, false);
    const pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nrm = new THREE.Vector3(), e = new THREE.Vector3();
    const at = (k: number, v: THREE.Vector3) => v.fromBufferAttribute(pos, idx ? idx.getX(k) : k).applyMatrix4(m.matrixWorld);
    for (let k = 0; k < n; k += 3) {
      at(k, a); at(k + 1, b); at(k + 2, c);
      nrm.subVectors(b, a).cross(e.subVectors(c, a));
      const area = nrm.length() * 0.5;
      if (area < 1e-5) continue;
      nrm.normalize();
      const w = area * (nrm.y < -0.5 ? 1 : nrm.y > 0.5 ? 0 : 0.35); // ceilings light downwards, tubes sideways too
      if (w <= 0) continue;
      const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
      const key = `${Math.floor(x / 2.6)},${Math.floor(y / 1.5)},${Math.floor(z / 2.6)}`;
      let q = cells.get(key);
      if (!q) cells.set(key, (q = { x: 0, y: 0, z: 0, a: 0, street }));
      q.x += x * w; q.y += y * w; q.z += z * w; q.a += w;
    }
  }
}
