import * as THREE from 'three';
import type { Assets } from '../../core/Assets';
import type { SurfaceKind } from '../../core/Events';
import type { QualityProfile } from '../../core/Settings';
import type { StaticCollision } from '../../sim/Collision';
import { rng } from '../geom';
import type { V2 } from '../layout';
import { getMaterialDetail, injectWorldLighting } from '../materials';
import { closeDetail } from '../surfaces/close';
import { liftY } from '../terrain';
import { GAS, GAS_MODEL, hotKey } from '../hot';
import { LOOSE, WEIGHTS, paint, type Home, type LooseThing, type Piece } from '../loose';
import { addTopple, HEAVY, KNOCK, TOPPLE } from '../topple';
import { inTheWay } from './clear';
import { EYE, WarmLights } from './warm';
import LABELS from './labels.json';
import DECALS from './decals.json';

/**
 * Prop kits and the set dresser.
 *
 * A kit (tools/props/kit_*.py → public/models/props/kit_*.glb) is a few dozen props that share ONE texture atlas
 * (albedo with a paint mask in alpha, ORM, normal). Printed things (signs, papers, screens) share a second atlas,
 * public/textures/dressing/labels.webp, and blood, oil, glass, contact shadows a third with alpha (decals.webp).
 *
 * SetDresser takes thousands of placements and merges them into spatial cells, so a cell costs one draw per kit it
 * uses, one for labels and one for decals, whatever its number of props. Cells beyond their draw distance are parked
 * out of every frustum (never through `.visible`: N8AO saves and restores visibility around its own renders).
 *
 * Node names in a kit: `<item>` / `<item>__L` static faces on the atlas / label atlas; `<item>__<part>` an empty at the
 * pivot of a moving part with children `…__A` / `…__L`; `<item>__<lamp>__E` an emissive face set.
 */
const DIR = import.meta.env.BASE_URL;
/** `more`: items made again later; it stands before the others in the dresser's list, so its version of a name wins. `furn`: built in code (world/furniture). */
export type KitName = 'dress' | 'room' | 'obj' | 'more' | 'furn';
export type LabelKey = keyof typeof LABELS;
export type DecalKey = keyof typeof DECALS;
const LABEL_SIZE = 2048, DECAL_SIZE = 1024;

/** UV rect of a label, v down as in glTF (the atlases are not flipped): [u0, v bottom, u1, v top]. */
export function labelUV(key: LabelKey): [number, number, number, number] {
  const [x, y, w, h] = LABELS[key] as number[];
  return [x / LABEL_SIZE, (y + h) / LABEL_SIZE, (x + w) / LABEL_SIZE, y / LABEL_SIZE];
}

export interface KitPart { geo: THREE.BufferGeometry; kind: 'atlas' | 'label' | 'lamp' }
export interface KitMover { name: string; pivot: THREE.Matrix4; parts: KitPart[] }
export interface KitItem { name: string; /** hangs on a wall or ceiling: no contact shadow under it */ hung?: boolean; kit: Kit; parts: KitPart[]; movers: KitMover[]; lamps: { name: string; geo: THREE.BufferGeometry }[]; box: THREE.Box3; tris: number; /** the same of few triangles, for far away (furniture) */ far?: KitPart[] }
/** `mat` reads paint from vertex colours (merged cells), `plain` is the same without them (single props). */
export interface Kit { name: KitName; items: Map<string, KitItem>; mat: THREE.MeshStandardMaterial; plain: THREE.MeshStandardMaterial; /** for the far versions */ farMat?: THREE.MeshStandardMaterial }

/** Plain float copy of a (possibly quantised) mesh geometry in the frame of `m`. */
function plain(src: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const P = src.attributes.position as THREE.BufferAttribute, N = src.attributes.normal as THREE.BufferAttribute, U = src.attributes.uv as THREE.BufferAttribute | undefined;
  const n = P.count, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(pos, i * 3);
    if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(nrm, i * 3); else nrm[i * 3 + 1] = 1;
    if (U) { uv[i * 2] = U.getX(i); uv[i * 2 + 1] = U.getY(i); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const I = src.index;
  const idx = n > 65535 ? new Uint32Array(I ? I.count : n) : new Uint16Array(I ? I.count : n);
  for (let i = 0; i < idx.length; i++) idx[i] = I ? I.getX(i) : i;
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Atlas material: vertex or instance colour multiplies only where the albedo alpha (paint mask) is set; vertex alpha 0 (PutOpts.repaint) recolours all of it by its lightness. */
export function atlasMaterial(src: THREE.MeshStandardMaterial, name: string, aniso: number, weave = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: src.map, normalMap: src.normalMap, aoMap: src.aoMap, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap,
    roughness: 1, metalness: 1, vertexColors: true, side: THREE.DoubleSide,
  });
  m.name = `kit:${name}`;
  for (const t of [src.map, src.normalMap]) if (t) t.anisotropy = aniso;
  m.onBeforeCompile = (sh) => {
    closeDetail(sh, weave); // first: the next line replaces an include it hooks into
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      '#if defined( USE_COLOR )\n\tdiffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, sampledDiffuseColor.a );\n#endif\n#if defined( USE_COLOR_ALPHA )\n\tdiffuseColor.rgb = mix( vColor.rgb * dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), diffuseColor.rgb, vColor.a );\n#endif\n\tdiffuseColor.a = 1.0;',
    );
    injectWorldLighting(sh);
  };
  m.customProgramCacheKey = () => `kit_atlas_v3_${weave}`;
  return m;
}

const kits = new Map<string, Promise<Kit | null>>();
export function loadKit(assets: Assets, name: KitName): Promise<Kit | null> {
  let p = kits.get(name);
  if (!p) { p = parseKit(assets, name); kits.set(name, p); }
  return p;
}
async function parseKit(assets: Assets, name: KitName): Promise<Kit | null> {
  const gltf = await assets.gltf(`${DIR}models/props/kit_${name}.glb`);
  if (!gltf) return null;
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  let src: THREE.MeshStandardMaterial | null = null;
  root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.map) src ??= m; });
  if (!src) return null;
  const mat = atlasMaterial(src, name, 4);
  const plainMat = new THREE.MeshStandardMaterial({ map: mat.map, normalMap: mat.normalMap, aoMap: mat.aoMap, roughnessMap: mat.roughnessMap, metalnessMap: mat.metalnessMap, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  plainMat.onBeforeCompile = (sh) => { closeDetail(sh); injectWorldLighting(sh); };
  plainMat.customProgramCacheKey = () => 'kit_plain_v3';
  plainMat.name = `kit:${name}:plain`;
  const kit: Kit = { name, items: new Map(), mat, plain: plainMat };
  const item = (n: string): KitItem => {
    let it = kit.items.get(n);
    if (!it) { it = { name: n, kit, parts: [], movers: [], lamps: [], box: new THREE.Box3(), tris: 0 }; kit.items.set(n, it); }
    return it;
  };
  // meshopt quantisation may push a mesh under an extra parent or give it a transform, so work from world matrices
  const pivotOf = (o: THREE.Object3D, base: string): THREE.Object3D | null => {
    for (let q: THREE.Object3D | null = o.parent; q && q !== root; q = q.parent) if (q.name === base) return q;
    return null;
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    let nm = mesh.name;
    if (!nm || !/^[a-z]/.test(nm)) nm = mesh.parent?.name ?? nm;
    const seg = nm.split('__');
    const it = item(seg[0]);
    const last = seg[seg.length - 1];
    if (last === 'E') {
      const geo = plain(mesh.geometry, mesh.matrixWorld);
      it.lamps.push({ name: seg[1], geo });
      it.box.union(geo.boundingBox!);
      return;
    }
    const kind: KitPart['kind'] = last === 'L' ? 'label' : 'atlas';
    if (seg.length >= 3) {
      const base = seg.slice(0, 2).join('__');
      const pv = pivotOf(mesh, base);
      const pivot = pv ? pv.matrixWorld.clone() : new THREE.Matrix4();
      const geo = plain(mesh.geometry, new THREE.Matrix4().copy(pivot).invert().multiply(mesh.matrixWorld));
      let mv = it.movers.find((q) => q.name === seg[1]);
      if (!mv) it.movers.push((mv = { name: seg[1], pivot, parts: [] }));
      mv.parts.push({ geo, kind });
      it.box.union(geo.boundingBox!.clone().applyMatrix4(pivot));
    } else {
      const geo = plain(mesh.geometry, mesh.matrixWorld);
      it.parts.push({ geo, kind });
      it.box.union(geo.boundingBox!);
    }
    it.tris += (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
  });
  return kit;
}

export interface SharedMats { label: THREE.MeshStandardMaterial; lit: THREE.MeshStandardMaterial; decal: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial; lamp: THREE.MeshBasicMaterial }
let shared: Promise<SharedMats> | null = null;
/** Materials of the label and decal atlases: `label` printed matter, `lit` the same but self-lit (signs, screens). */
export function sharedMaterials(assets: Assets): Promise<SharedMats> {
  shared ??= (async () => {
    const [lab, dec] = await Promise.all([
      assets.texture(`${DIR}textures/dressing/labels.webp`, { srgb: true, repeat: false }),
      assets.texture(`${DIR}textures/dressing/decals.webp`, { srgb: true, repeat: false }),
    ]);
    for (const t of [lab, dec]) if (t) { t.flipY = false; t.needsUpdate = true; }
    const label = new THREE.MeshStandardMaterial({ map: lab, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
    label.name = 'kit:labels';
    const lit = new THREE.MeshStandardMaterial({ map: lab, emissiveMap: lab, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.4, side: THREE.DoubleSide });
    lit.name = 'kit:labels_lit';
    const decal = new THREE.MeshStandardMaterial({ map: dec, roughness: 0.62, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexColors: true });
    decal.name = 'kit:decals';
    const glow = new THREE.MeshBasicMaterial({ map: dec, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexColors: true,
      // light on top of light; the picture's alpha stays as it is: it says how smooth a floor is, and with it raised the reflections broke off along the slabs in jagged patches
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    glow.name = 'kit:glow';
    const lamp = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    lamp.color.setScalar(3.2);
    lamp.name = 'kit:lamps';
    return { label, lit, decal, glow, lamp };
  })();
  return shared;
}

// ------------------------------------------------------------------------------------------------ set dresser
export type SolidSpec = 'box' | 'round' | { w?: number; l?: number; h?: number; pad?: number; round?: boolean; surface?: SurfaceKind } | false;
export interface PutOpts {
  y?: number; pitch?: number; roll?: number; scale?: number; color?: THREE.ColorRepresentation;
  /** `color` replaces the item's own colours, legs and all, instead of tinting its painted parts */
  repaint?: boolean;
  /** collision; the default comes from SOLID */
  solid?: SolidSpec;
  /** drawn far away and casting shadows (default from the size) */
  big?: boolean;
  /** contact shadow under it (default: every item wider than 0.3 m) */
  shadow?: boolean | number;
  /** place it even where something solid is */
  force?: boolean;
  /** may stand on the campaign's spots and on the bus route (clear.ts) */
  anywhere?: boolean;
  /** lamps, flames and screens out */
  unlit?: boolean;
  /** lie flat on sloping ground (default true) */
  tilt?: boolean;
}
export interface DecalOpts { y?: number; alpha?: number; color?: THREE.ColorRepresentation; pitch?: number; roll?: number; big?: boolean }

class Buf {
  pos: Float32Array[] = []; nrm: Int8Array[] = []; uv: Uint16Array[] = []; col: Uint8Array[] = []; fu: Uint8Array[] = []; idx: Uint32Array[] = [];
  nv = 0; ni = 0;
  home: Home = { mesh: null, grow: null };
  /** loose things in it, where they must be told when it joins another buffer */
  pieces: Piece[] = [];
  /** Takes over all of `b` (the far versions of its things); what it had itself is the first `ni` indices. */
  append(b: Buf): void {
    for (const p of b.pieces) { p.home = this.home; p.v0 += this.nv; p.i0 += this.ni; }
    for (const a of b.idx) for (let i = 0; i < a.length; i++) a[i] += this.nv;
    for (const k of ['pos', 'nrm', 'uv', 'col', 'fu', 'idx'] as const) (this[k] as unknown[]).push(...b[k]);
    this.nv += b.nv; this.ni += b.ni;
  }
  /** `c`: its colour, see paint() */
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, nm: THREE.Matrix3, c: number[]): void {
    const P = g.attributes.position.array as Float32Array, N = g.attributes.normal.array as Float32Array, U = g.attributes.uv.array as Float32Array, I = g.index!.array;
    const n = P.length / 3, pos = new Float32Array(P.length), nrm = new Int8Array(n * 4), uv = new Uint16Array(n * 2), col = paint(g, c);
    const e = m.elements, q = nm.elements;
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      pos[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      pos[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      pos[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const a = N[i * 3], b = N[i * 3 + 1], d = N[i * 3 + 2];
      const nx = q[0] * a + q[3] * b + q[6] * d, ny = q[1] * a + q[4] * b + q[7] * d, nz = q[2] * a + q[5] * b + q[8] * d, l = 127 / (Math.hypot(nx, ny, nz) || 1);
      nrm[i * 4] = Math.round(nx * l); nrm[i * 4 + 1] = Math.round(ny * l); nrm[i * 4 + 2] = Math.round(nz * l);
      uv[i * 2] = Math.round(Math.min(1, Math.max(0, U[i * 2])) * 65535); uv[i * 2 + 1] = Math.round(Math.min(1, Math.max(0, U[i * 2 + 1])) * 65535);
    }
    const idx = new Uint32Array(I.length);
    for (let i = 0; i < I.length; i++) idx[i] = I[i] + this.nv;
    this.pos.push(pos); this.nrm.push(nrm); this.uv.push(uv); this.col.push(col); this.idx.push(idx); if (g.attributes.fu) this.fu.push((g.attributes.fu.array as Uint8Array).slice());
    this.nv += n; this.ni += I.length;
  }
  geometry(): THREE.BufferGeometry {
    const join = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array | Uint32Array>(a: T[], out: T): T => { let o = 0; for (const x of a) { out.set(x, o); o += x.length; } return out; };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(join(this.pos, new Float32Array(this.nv * 3)), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(join(this.nrm, new Int8Array(this.nv * 4)), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(join(this.uv, new Uint16Array(this.nv * 2)), 2, true));
    g.setAttribute('color', new THREE.BufferAttribute(join(this.col, new Uint8Array(this.nv * 4)), 4, true));
    if (this.fu.length) g.setAttribute('fu', new THREE.BufferAttribute(join(this.fu, new Uint8Array(this.nv * 4)), 4, false));
    const I = join(this.idx, new Uint32Array(this.ni));
    g.setIndex(new THREE.BufferAttribute(this.nv > 65535 ? I : new Uint16Array(I), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const LAMP_RGB = [255, 186, 92, 255];
/** Metres at which furniture turns into its simple version (from the edge of its cell). */
const FURN_NEAR = 12;
type Layer = 'small' | 'big' | 'furn';
/** Where the camera must be for a closed room's things to be drawn: one box or several. */
export type Room = { id: string; boxes: THREE.Box3[] };
interface Cell { bufs: Map<string, Buf>; layer: Layer; indoor: boolean; room: Room | null }
interface CellMesh { mesh: THREE.Mesh; box: THREE.Box3; centre: THREE.Vector3; radius: number; cull: number; shadow: number;
  /** furniture: indices of the near version, which stand first, and of the far one; 0 near: there is none. Shadows come from the far one. */
  furn: { near: number; far: number; close: boolean; mats: [near: THREE.Material, far: THREE.Material] } | null; parked: boolean; room: Room | null }

/** Edge of a cell. Furniture: 16 m shows the near version of fewer things (22 → 16 m: −6 % triangles, +2 % draw calls); at Low there is none, so 22 m. */
const CELL: Record<Layer, number> = { small: 26, big: 44, furn: 16 };
/** Storeys: things on different floors must not share a mesh. */
const storey = (y: number, fine = false): number => (fine && y < -0.4 ? (y < -4 ? -2 : -1) : y < 3 ? 0 : y < 5.9 ? 1 : y < 10 ? 2 : fine ? 3 + Math.floor((y - 10) / 3.4) : 3);
const _m = new THREE.Matrix4(), _nm = new THREE.Matrix3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
const sRGB8 = (c: THREE.Color): number[] => [c.r * 255, c.g * 255, c.b * 255, 255].map((v) => Math.max(0, Math.min(255, Math.round(v))));

/** Colours for backpacks, clothes, shoes, helmets. */
export const CLOTH = [0x1d2a44, 0x7a1f24, 0x2d2d30, 0x3f5a3a, 0xb58b2f, 0x6b7f94, 0x8a4a6a, 0xd8d2c4, 0x24616b, 0xa5502b];

/** Everything placed, for tools/test/floaters.mjs (dev builds only). */
export const PUTS: [name: string, x: number, y: number, z: number, yaw: number, upright: boolean, item: KitItem][] = [];
/** Development only: every upright poster hung with poster(), for tools/test/posters.mjs. */
export const POSTERS: [string, number, number, number, number, number, number][] = [];

export class SetDresser {
  group = new THREE.Group();
  private cells = new Map<string, Cell>();
  private quads = new Map<string, THREE.BufferGeometry>();
  private meshes: CellMesh[] = [];
  readonly missing = new Set<string>();
  count = 0;
  R = rng(20260);
  /** what is placed now stands inside a building: nobody sees it from far away */
  indoor = false;
  /** what is placed now lies in this closed room (no windows): drawn only while the camera is in its boxes */
  room: Room | null = null;
  private seeds = 0;
  /** placements dropped because they were inside something solid */
  blocked: string[] = [];
  /** placements dropped because the campaign needs the room */
  kept: string[] = [];
  /** Fresh random sequence, so that editing one zone does not reshuffle the others. */
  reseed(): () => number { return rng(20260 + 977 * ++this.seeds); }

  constructor(private kitList: Kit[], private mats: SharedMats, private col: StaticCollision | null, private quality: QualityProfile, private o: { lift?: boolean } = {}) {
    this.group.name = 'dressing';
    this.group.userData.noTerrain = true; // lifted here, per item
  }

  item(name: string): KitItem | null {
    for (const k of this.kitList) { const it = k.items.get(name); if (it) return it; }
    return null;
  }

  private cell(layer: Layer, x: number, y: number, z: number): Cell {
    const s = layer === 'furn' && getMaterialDetail() === 0 ? 22 : CELL[layer], indoor = this.indoor;
    const key = `${layer}${indoor ? 'i' : ''}${this.room ? `:${this.room.id}` : ''}|${Math.floor(x / s)}|${Math.floor(z / s)}|${storey(y, layer === 'furn')}`;
    let c = this.cells.get(key);
    if (!c) { c = { bufs: new Map(), layer, indoor, room: this.room }; this.cells.set(key, c); }
    return c;
  }
  private buf(c: Cell, key: string): Buf { let b = c.bufs.get(key); if (!b) c.bufs.set(key, (b = new Buf())); return b; }

  /** World matrix of something authored on flat ground: lifted onto the terrain and tilted with it. */
  private matrix(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, scale: number, tilt: boolean): THREE.Matrix4 {
    const h = this.o.lift === false ? 0 : liftY(x, z, y);
    _e.set(pitch, yaw, roll, 'YXZ');
    _q.setFromEuler(_e);
    if (tilt && (h > 0 ? h < 3.19 : h < -0.01)) {
      const gx = (liftY(x + 0.3, z, y) - liftY(x - 0.3, z, y)) / 0.6, gz = (liftY(x, z + 0.3, y) - liftY(x, z - 0.3, y)) / 0.6;
      if (Math.abs(gx) < 0.35 && Math.abs(gz) < 0.35) { _v.set(-gx, 1, -gz).normalize(); _q.premultiply(_q2.setFromUnitVectors(_up, _v)); }
    }
    return _m.compose(_v.set(x, y + h, z), _q, _s.set(scale, scale, scale));
  }

  /** Place an item: (x, z) metres, yaw about +Y (0 faces +Z). */
  put(name: string, x: number, z: number, yaw = 0, o: PutOpts = {}): void {
    const it = this.item(name);
    if (!it) { this.missing.add(name); return; }
    const y = o.y ?? 0, s = o.scale ?? 1;
    if (this.col && !o.force) { // not inside walls, planters, parked bikes (thin floor things and things on tables pass)
      const cx = ((it.box.min.x + it.box.max.x) / 2) * s, cz = ((it.box.min.z + it.box.max.z) / 2) * s, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const flat = (it.box.max.y - it.box.min.y) * s < 0.07;
      if (!flat && !o.anywhere && inTheWay(x + cx * cs + cz * sn, y + (this.o.lift === false ? 0 : liftY(x, z, y)), z - cx * sn + cz * cs, Math.min(it.box.max.x - it.box.min.x, it.box.max.z - it.box.min.z) * s * 0.5)) { this.kept.push(`${name}@${x.toFixed(1)},${z.toFixed(1)}`); return; }
      if (this.col.blockedBand(x + cx * cs + cz * sn, z - cx * sn + cz * cs, 0.12, y + 0.14, y + 0.5, (t) => t !== 'terrain')) { this.blocked.push(`${name}@${x.toFixed(1)},${z.toFixed(1)}`); return; }
    }
    const size = it.box.getSize(_s.clone());
    const big = o.big ?? Math.max(size.x, size.y, size.z) * s > 0.95;
    const m = this.matrix(x, y, z, yaw, o.pitch ?? 0, o.roll ?? 0, s, o.tilt ?? true).clone();
    const nm = _nm.getNormalMatrix(m).clone();
    const c = sRGB8(o.color !== undefined ? _c.set(o.color) : _c.setRGB(1, 1, 1));
    if (o.repaint) c[3] = 0;
    const furn = it.kit.name === 'furn';
    if (furn) { // own colours unless the placement brings one (as written, not linear); a seed shifts the grain
      if (o.color !== undefined) { const h = _c.set(o.color).getHex(); c[0] = h >> 16; c[1] = (h >> 8) & 255; c[2] = h & 255; } else c[0] = -1;
      c[3] = Math.floor((Math.abs(Math.sin(x * 12.99 + z * 78.23 + y) * 43758.5) % 1) * 255);
    }
    const cell = this.cell(furn ? 'furn' : big ? 'big' : 'small', x, it.box.max.y < 0.05 ? y - 2.6 : y, z); // (a fan belongs to the floor under it)
    const solid = o.solid ?? SOLID[name] ?? false;
    const hot = name === 'lpg' && !!this.col, kg = (KNOCK[name] ?? WEIGHTS[name])?.kg ?? 99, light = solid !== false && !!this.col && !hot && kg < HEAVY && !this.room && !this.indoor;
    const loose: LooseThing | null = light || (solid === false && this.col && WEIGHTS[name]) ? { name, m, scale: s, pieces: [], shade: null } : null;
    const into = (b: Buf, geo: THREE.BufferGeometry, mm: THREE.Matrix4, nn: THREE.Matrix3, col: number[], local: THREE.Matrix4 | null = null, far = false): void => {
      if (loose) { const p: Piece = { home: b.home, geo, local, v0: b.nv, i0: b.ni, col, far }; loose.pieces.push(p); if (far) b.pieces.push(p); }
      b.add(geo, mm, nn, col);
    };
    const add = (parts: KitPart[], mm: THREE.Matrix4, nn: THREE.Matrix3, local: THREE.Matrix4 | null = null) => { for (const p of parts) into(this.buf(cell, p.kind === 'label' ? 'label' : it.kit.name), p.geo, mm, nn, c, local); };
    // gas cylinders can go up, so each one is its own object (render/TrickView.ts)
    if (hot) { if (!GAS_MODEL.parts.length) GAS_MODEL.parts = it.parts.map((p) => ({ geo: p.geo, mat: p.kind === 'label' ? this.mats.label : it.kit.plain })); }
    else if (!furn || this.quality.materialDetail !== 0) add(it.parts, m, nm);
    if (it.far) for (const p of it.far) into(this.buf(cell, 'furn:far'), p.geo, m, nm, c, null, true);
    for (const mv of it.movers) { const mm = m.clone().multiply(mv.pivot); add(mv.parts, mm, new THREE.Matrix3().getNormalMatrix(mm), mv.pivot); }
    if (it.lamps.length && !o.unlit) for (const l of it.lamps) {
      const screen = l.name.startsWith('screen');
      into(this.buf(cell, screen ? 'lit' : 'lamp'), l.geo, m, nm, screen ? [255, 255, 255, 255] : LAMP_RGB);
    }
    this.count++;
    if (import.meta.env.DEV) PUTS.push([name, x, y, z, yaw, !o.pitch && !o.roll, it]);
    const sh = it.hung ? false : o.shadow ?? (size.x * s > 0.3 && size.z * s > 0.3 && !o.pitch && !o.roll);
    if (sh !== false) {
      const k = typeof sh === 'number' ? sh : 0.55;
      const cx = ((it.box.min.x + it.box.max.x) / 2) * s, cz = ((it.box.min.z + it.box.max.z) / 2) * s, cs = Math.cos(yaw), sn = Math.sin(yaw);
      const q = this.decal('shadow_rect', x + cx * cs + cz * sn, z - cx * sn + cz * cs, yaw, size.x * s * 1.35 + 0.12, size.z * s * 1.35 + 0.12, { y, alpha: k, big: big && !furn });
      if (loose) loose.shade = q;
    }
    if (loose) LOOSE.push(loose);
    const n0 = this.col?.cyls.length ?? 0, p0 = this.col?.prisms.length ?? 0;
    if (solid !== false && this.col) this.solid(it, x, z, yaw, y, s, hot ? 'round' : solid);
    if (light && loose && addTopple(this.col!, p0, n0, kg, '', 0)) loose.topple = TOPPLE.length - 1;
    if (hot) {
      const mid = it.box.getCenter(_v).applyMatrix4(m);
      GAS.push({ key: hotKey(x, z), x: mid.x, y: mid.y, z: mid.z, m, cyl: this.col!.cyls.length > n0 ? n0 : -1 });
    }
  }

  private solid(it: KitItem, x: number, z: number, yaw: number, y: number, s: number, spec: Exclude<SolidSpec, false>): void {
    const o = typeof spec === 'string' ? {} : spec;
    const round = spec === 'round' || (typeof spec === 'object' && spec.round);
    const b = it.box, w = (o.w ?? b.max.x - b.min.x) * s + (o.pad ?? 0) * 2, l = (o.l ?? b.max.z - b.min.z) * s + (o.pad ?? 0) * 2, h = (o.h ?? b.max.y) * s;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), ox = ((b.min.x + b.max.x) / 2) * s, oz = ((b.min.z + b.max.z) / 2) * s;
    const at = (lx: number, lz: number): V2 => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    const surf = o.surface ?? 'metal';
    if (round) { const [cx, cz] = at(ox, oz); this.col!.addCircle(cx, cz, Math.max(w, l) / 2, h, surf, 'prop', y); }
    else this.col!.addPolygon([at(ox - w / 2, oz - l / 2), at(ox + w / 2, oz - l / 2), at(ox + w / 2, oz + l / 2), at(ox - w / 2, oz + l / 2)], h, surf, 'prop', y);
  }

  /** Raw geometry (label quads, custom shapes) in the frame of an authored position. */
  raw(kind: 'label' | KitName, geo: THREE.BufferGeometry, x: number, z: number, yaw = 0, o: { y?: number; pitch?: number; roll?: number; big?: boolean } = {}): void {
    const m = this.matrix(x, o.y ?? 0, z, yaw, o.pitch ?? 0, o.roll ?? 0, 1, false).clone();
    this.buf(this.cell(o.big ? 'big' : 'small', x, o.y ?? 0, z), kind).add(geo, m, new THREE.Matrix3().getNormalMatrix(m), [255, 255, 255, 255]);
  }

  /** A flat printed sheet (poster, sign, paper) w × h m, standing upright and facing +Z before yaw. */
  poster(key: LabelKey, x: number, y: number, z: number, yaw: number, w: number, h?: number, o: { pitch?: number; roll?: number; lit?: boolean; big?: boolean } = {}): void {
    const r = LABELS[key] as number[];
    const hh = h ?? (w * r[3]) / r[2];
    if (import.meta.env.DEV && Math.abs(o.pitch ?? 0) < 0.6) POSTERS.push([key, x, y, z, yaw, w, hh]);
    const geo = this.quad(`${key}|${w}|${hh}`, labelUV(key), w, hh, false);
    const m = this.matrix(x, y, z, yaw, o.pitch ?? 0, o.roll ?? 0, 1, false).clone();
    this.buf(this.cell(o.big ? 'big' : 'small', x, y, z), o.lit ? 'lit' : 'label').add(geo, m, new THREE.Matrix3().getNormalMatrix(m), [255, 255, 255, 255]);
  }

  /** Ground decal (sx along the decal's length) lying on the floor at y; pitch / roll turn it onto a wall. */
  decal(key: DecalKey, x: number, z: number, yaw: number, sx: number, sz: number, o: DecalOpts = {}): Piece {
    const [px, py, w, h] = DECALS[key] as number[];
    const uv: [number, number, number, number] = [px / DECAL_SIZE, (py + h) / DECAL_SIZE, (px + w) / DECAL_SIZE, py / DECAL_SIZE];
    const y = (o.y ?? 0) + 0.012;
    const geo = this.quad(`d:${key}|${sx.toFixed(2)}|${sz.toFixed(2)}`, uv, sx, sz, true);
    const m = this.matrix(x, y, z, yaw, o.pitch ?? 0, o.roll ?? 0, 1, true).clone();
    const c = sRGB8(o.color !== undefined ? _c.set(o.color) : _c.setRGB(1, 1, 1));
    c[3] = Math.round((o.alpha ?? 1) * 255);
    const b = this.buf(this.cell(o.big ? 'big' : 'small', x, y, z), key === 'glow' ? 'glow' : 'decal'), at: Piece = { home: b.home, geo, local: null, v0: b.nv, i0: b.ni, col: c };
    b.add(geo, m, new THREE.Matrix3().getNormalMatrix(m), c);
    return at;
  }

  private quad(key: string, uv: [number, number, number, number], w: number, h: number, flat: boolean): THREE.BufferGeometry {
    let g = this.quads.get(key);
    if (!g) {
      g = new THREE.BufferGeometry();
      const a = w / 2, b = h / 2;
      g.setAttribute('position', new THREE.Float32BufferAttribute(flat ? [-a, 0, b, a, 0, b, a, 0, -b, -a, 0, -b] : [-a, -b, 0, a, -b, 0, a, b, 0, -a, b, 0], 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(flat ? [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0] : [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      this.quads.set(key, g);
    }
    return g;
  }

  /** Build the cell meshes. Call once, after every put(). */
  build(): THREE.Group {
    const q = this.quality, low = q.materialDetail === 0, med = q.materialDetail === 1;
    const k = low ? 0.55 : med ? 0.8 : 1;
    const shadows = q.shadowMapSize > 0;
    let tris = 0;
    for (const [key, c] of this.cells) for (const [bk, b] of c.bufs) {
      let furn: CellMesh['furn'] = null;
      if (c.layer === 'furn' && bk.startsWith('furn')) {
        const far = c.bufs.get('furn:far')!, near = c.bufs.get('furn');
        if (near && bk === 'furn:far') continue; // goes with the near ones
        const k = this.kitList.find((x) => x.name === 'furn')!;
        furn = { near: near ? near.ni : 0, far: far.ni, close: !!near, mats: [k.mat, k.farMat ?? k.mat] };
        near?.append(far);
      }
      if (low && c.layer === 'small' && bk === 'decal') continue;
      const mat = bk === 'label' ? this.mats.label : bk === 'lit' ? this.mats.lit : bk === 'decal' ? this.mats.decal : bk === 'glow' ? this.mats.glow : bk === 'lamp' ? this.mats.lamp : this.kitList.find((x) => x.name === bk.split(':')[0])!.mat;
      const flat = bk === 'decal' || bk === 'glow';
      const geo = b.geometry();
      tris += b.ni / 3;
      const mesh = new THREE.Mesh(geo, furn && !furn.near ? furn.mats[1] : mat);
      mesh.name = `dress:${bk}:${key}`;
      mesh.matrixAutoUpdate = false;
      mesh.receiveShadow = !flat || bk === 'decal';
      mesh.renderOrder = bk === 'decal' ? 1 : bk === 'glow' ? 2 : 0;
      const box = geo.boundingBox!.clone(), bs = geo.boundingSphere!;
      mesh.geometry.boundingSphere = new THREE.Sphere(bs.center.clone(), bs.radius);
      const cell: CellMesh = {
        mesh, box, centre: bs.center.clone(), radius: bs.radius, parked: false, room: c.room,
        cull: furn ? (c.indoor ? 42 : 110) * Math.max(k, 0.7) : (c.indoor ? (c.layer === 'big' ? 40 : 24) : c.layer === 'big' ? (flat ? 70 : 170) : flat ? 34 : 42) * k,
        furn,
        shadow: shadows && !flat && bk !== 'lamp' && c.layer !== 'small' && !low ? (q.shadowMapSize >= 4096 ? 34 : 22) : 0,
      };
      this.meshes.push(cell);
      if (furn?.near) {
        const f = furn, g = geo;
        mesh.onBeforeShadow = () => g.setDrawRange(f.near, f.far);
        mesh.onAfterShadow = () => (f.close ? g.setDrawRange(0, f.near) : g.setDrawRange(f.near, f.far));
        g.setDrawRange(0, f.near);
      }
      b.home.mesh = mesh;
      b.home.grow = (x, y, z, r) => {
        cell.box.expandByPoint(_v.set(x - r, y - r, z - r)).expandByPoint(_v.set(x + r, y + r, z + r));
        cell.radius = Math.max(cell.radius, cell.centre.distanceTo(_v.set(x, y, z)) + r);
        if (cell.room && !cell.room.boxes.some((b) => b.containsPoint(_v))) cell.room = null; // something flew out of the room: to be seen from elsewhere too
        if (cell.parked) last.x = NaN; else mesh.geometry.boundingSphere!.radius = cell.radius; // (hidden: look again in the next picture)
      };
      this.group.add(mesh);
    }
    this.cells.clear();
    this.quads.clear();
    // cull by distance from the camera of the last perspective render (same trick as InstancedProp in Props.ts)
    const hook = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hook.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Array(9).fill(0), 3));
    hook.geometry.setDrawRange(0, 0);
    hook.frustumCulled = false;
    const last = new THREE.Vector3(NaN, 0, 0), p = new THREE.Vector3();
    hook.onBeforeRender = (_r, _sc, cam) => {
      if (!(cam as THREE.PerspectiveCamera).isPerspectiveCamera) return;
      p.setFromMatrixPosition(cam.matrixWorld);
      EYE.copy(p);
      if (p.distanceToSquared(last) < 1) return;
      last.copy(p);
      this.cull(p);
    };
    this.group.add(hook, new WarmLights());
    this.group.userData.stats = { items: this.count, meshes: this.meshes.length, tris: Math.round(tris) };
    if (import.meta.env.DEV && this.kept.length) console.log(`[dressing] ${this.kept.length} kept off campaign ground:`, this.kept.join(' '));
    if (import.meta.env.DEV && this.blocked.length) console.log(`[dressing] ${this.blocked.length} blocked:`, this.blocked.join(' '));
    if (this.missing.size) console.warn('[dressing] missing items:', [...this.missing].join(' '));
    return this.group;
  }

  private cull(p: THREE.Vector3): void {
    for (const c of this.meshes) {
      const d = c.box.distanceToPoint(p);
      let cull = c.cull;
      if (c.furn) {
        const other = c.box.min.y > p.y + 2 || c.box.max.y < p.y - 1.9, f = c.furn, close = f.near > 0 && !other && d < FURN_NEAR; // another floor is never close
        if (other) cull = Math.min(cull, 30);
        if (close !== f.close) { f.close = close; if (f.near) { c.mesh.material = f.mats[close ? 0 : 1]; if (close) c.mesh.geometry.setDrawRange(0, f.near); else c.mesh.geometry.setDrawRange(f.near, f.far); } }
      }
      const off = d > cull || (c.room !== null && !c.room.boxes.some((b) => b.containsPoint(p)));
      if (off !== c.parked) {
        c.parked = off;
        const s = c.mesh.geometry.boundingSphere!;
        if (off) { s.center.set(0, -1e6, 0); s.radius = 0; } else { s.center.copy(c.centre); s.radius = c.radius; }
      }
      const sh = d < c.shadow;
      if (c.mesh.castShadow !== sh) c.mesh.castShadow = sh;
    }
  }
}

/** Default collision per item; anything not listed is walked over. */
export const SOLID: Record<string, SolidSpec> = {
  stall_up: false, stall_fallen: { h: 1.1, pad: -0.15 }, stretcher: { h: 0.9 }, cot: { h: 0.45 }, speaker: 'box', police_barrier: { h: 1.05 },
  tyre: { round: true, surface: 'wood' }, barrel_red: 'round', barrel_blue: 'round', lpg: 'round', trashcan: 'round', wheelchair: { h: 0.9, pad: -0.1 }, small_gen: 'box',
  coveredcar: { h: 1.45, pad: -0.1 }, car_cover: { h: 1.45, pad: -0.06 }, pallet: { h: 0.15, surface: 'wood' },
};
