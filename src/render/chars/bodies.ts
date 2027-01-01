import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Assets } from '../../core/Assets';
import { RigDef } from './rig';
import { growHair } from './hair';
import { FaceMap } from './facemap';
import type { FaceGeo, FaceSet } from './faces';

/** Garment region of a vertex (tools/characters/build_bodies.py REG). */
export const REGION = { shirt: 0, pants: 1, shoes: 2, hair: 3, hat: 4, eye: 5, fixed: 6, armor: 7 } as const;

/** One character body: three levels of detail sharing one set of textures. */
export interface Body {
  id: string;
  infected: boolean;
  female: boolean;
  /** standing height in the bind pose (metres, before the game's scale) */
  height: number;
  rig: RigDef;
  lods: THREE.BufferGeometry[];
  tris: number[];
  map: THREE.Texture;
  nrm: THREE.Texture;
  mask: THREE.Texture;
  /** middle of the left eyeball in the bind pose metres: iris, pupil and lashes go there */
  eye: THREE.Vector3;
  /** the eyeball as a sphere: middle and radius */
  ball: THREE.Vector4;
  alpha: boolean;
  /** the movements of its face (people only) */
  face: FaceGeo | null;
  faces: FaceSet | null;
  /** its skin in close-up */
  skinMap: FaceMap | null;
  /** haircuts its mesh carries */
  cuts: number;
  /** average colours of the source clothing (what an untinted body looks like) */
  avg: Partial<Record<'shirt' | 'pants' | 'shoes' | 'hair' | 'hat' | 'skin', THREE.Color>>;
}

interface Meta { id: string; kind: string; female: boolean; height: number; alpha: boolean; avg: Record<string, string>; bind: number[][]; tris: number[] }

function plain(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number, Ctor: Uint8ArrayConstructor | Uint16ArrayConstructor | Int8ArrayConstructor, norm: boolean): THREE.BufferAttribute {
  // glTF attributes come padded to 4 bytes: rebuild tightly, keeping the small integer types
  const src = (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data.array : (a as THREE.BufferAttribute).array;
  const inter = a as THREE.InterleavedBufferAttribute;
  const stride = inter.isInterleavedBufferAttribute ? inter.data.stride : a.itemSize, off = inter.isInterleavedBufferAttribute ? inter.offset : 0;
  const pad = size === 3 ? 4 : size;
  const out = new Ctor(a.count * pad);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) out[i * pad + c] = src[i * stride + off + c];
  return new THREE.BufferAttribute(out, pad, norm);
}

const VER = 12;

function eyeOf(g: THREE.BufferGeometry): THREE.Vector3 {
  const p = g.getAttribute('position'), r = g.getAttribute('aRegion'), b = new THREE.Box3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) if (r.getX(i) === 5 && p.getX(i) > 0) b.expandByPoint(v.set(p.getX(i), p.getY(i), p.getZ(i)));
  return b.isEmpty() ? new THREE.Vector3(0.032, 9, 0) : b.getCenter(v);
}

/** The sphere through the points of the left eyeball (least squares). */
function ballOf(g: THREE.BufferGeometry): THREE.Vector4 {
  const p = g.getAttribute('position'), r = g.getAttribute('aRegion'), e = eyeOf(g), M = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);
  for (let i = 0; i < p.count; i++) {
    if (r.getX(i) !== 5 || p.getX(i) <= 0) continue;
    const x = (p.getX(i) - e.x) * 1000, y = (p.getY(i) - e.y) * 1000, z = (p.getZ(i) - e.z) * 1000, a = [2 * x, 2 * y, 2 * z, 1, x * x + y * y + z * z];
    for (let q = 0; q < 4; q++) for (let c = 0; c < 5; c++) M[q][c] += a[q] * a[c];
  }
  for (let c = 0; c < 4; c++) {
    const k = [0, 1, 2, 3].slice(c).reduce((a, b) => (Math.abs(M[b][c]) > Math.abs(M[a][c]) ? b : a), c); [M[c], M[k]] = [M[k], M[c]];
    if (Math.abs(M[c][c]) < 1e-9) return new THREE.Vector4(e.x, e.y, e.z - 0.0095, 0.016); // no eyes (visors, goggles)
    for (let q = 0; q < 4; q++) if (q !== c) { const f = M[q][c] / M[c][c]; for (let j = c; j < 5; j++) M[q][j] -= f * M[c][j]; }
  }
  const [x, y, z, w] = M.map((q, i) => q[4] / q[i]);
  return new THREE.Vector4(e.x + x / 1000, e.y + y / 1000, e.z + z / 1000, Math.sqrt(Math.max(1, w + x * x + y * y + z * z)) / 1000);
}

export async function loadBody(assets: Assets, id: string, faces: Promise<FaceSet | null> | null = null): Promise<Body | null> {
  const g: GLTF | null = await assets.gltf(`${import.meta.env.BASE_URL}models/characters/${id}.glb?v=${VER}`);
  if (!g) return null;
  const root = g.scene;
  const meta = root.userData as Meta;
  const lods: THREE.BufferGeometry[] = [];
  let mat: THREE.MeshStandardMaterial | null = null;
  for (let l = 0; l < 3; l++) {
    const o = root.getObjectByName(`lod${l}`) as THREE.Mesh | undefined;
    if (!o) break;
    mat = o.material as THREE.MeshStandardMaterial;
    const s = o.geometry, d = new THREE.BufferGeometry();
    const p = s.getAttribute('position'), pos = new Float32Array(p.count * 3), k = o.scale.x, t = o.position;
    for (let i = 0; i < p.count; i++) { pos[i * 3] = p.getX(i) * k + t.x; pos[i * 3 + 1] = p.getY(i) * k + t.y; pos[i * 3 + 2] = p.getZ(i) * k + t.z; }
    d.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    d.setAttribute('normal', plain(s.getAttribute('normal'), 3, Int8Array, true));
    d.setAttribute('uv', plain(s.getAttribute('uv'), 2, Uint16Array, true));
    d.setAttribute('aJoint', plain(s.getAttribute('skinIndex'), 4, Uint8Array, false));
    d.setAttribute('aWeight', plain(s.getAttribute('skinWeight'), 4, Uint8Array, true));
    const r = s.getAttribute('_region') ?? s.getAttribute('_REGION');
    d.setAttribute('aRegion', plain(r, 4, Uint8Array, false));
    d.setIndex(s.getIndex());
    lods.push(d);
  }
  if (!mat || !mat.map || !mat.normalMap || !mat.aoMap) { console.warn(`[characters] ${id}: incomplete body`); return null; }
  const map = mat.map, nrm = mat.normalMap, mask = mat.aoMap;
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, nrm, mask]) { t.anisotropy = t === mask ? 1 : 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.channel = 0; }
  const avg: Body['avg'] = {};
  for (const [r, h] of Object.entries(meta.avg)) avg[r as keyof Body['avg']] = new THREE.Color(h);
  const b: Body = { id, cuts: 1, infected: meta.kind === 'infected', female: meta.female, height: meta.height, rig: new RigDef(meta.bind), lods, tris: meta.tris, map, nrm, mask, eye: eyeOf(lods[0]), ball: ballOf(lods[0]), alpha: meta.alpha, avg, face: null, faces: null, skinMap: null };
  const own = lods[0].getAttribute('position').count;
  growHair(b);
  if (!b.infected && faces && (b.faces = await faces)) { b.face = b.faces.fit(id, b.lods, own, b.eye); if (b.face) b.skinMap = new FaceMap(`${import.meta.env.BASE_URL}models/characters/face_${id}.webp?v=1`, id); }
  return b;
}

/** Halve (or quarter) a body's textures before they are first uploaded (low / medium quality, small GPUs). */
export async function shrinkTextures(b: Body, factor: number): Promise<void> {
  if (factor <= 1) return;
  for (const t of [b.map, b.nrm, b.mask]) {
    const img = t.image as ImageBitmap;
    if (!img?.width || img.width <= 256) continue;
    try {
      const small = await createImageBitmap(img, { resizeWidth: Math.max(256, img.width / factor), resizeHeight: Math.max(256, img.height / factor), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      t.image = small;
      t.needsUpdate = true;
      img.close?.();
    } catch { /* keep the full size */ }
  }
}
