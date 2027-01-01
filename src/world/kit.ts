import * as THREE from 'three';
import type { StaticCollision } from '../sim/Collision';
import { GeoBuffer } from './buildings';
import type { V2 } from './layout';
import { RAISE } from './raise';
import type { TreeSpecies } from './trees';
import { cortenTexture, getMaterialDetail, hedgeTexture, injectWorldLighting, worldUniforms, type WorldTextures } from './materials';
import { coursedMaterial } from './surfaces/coursed';
import { mapleMaterial } from './surfaces/maple';
import { blockworkMaterial } from './surfaces/blockwork';
import { brickMaterial } from './surfaces/brick';
import { detailMaterial, kerbMaterial, kitGlassMaterial } from './surfaces/detail';
import { injectRim } from './surfaces/rim';
import { roofMaterial } from './surfaces/roof';
import { fromLegacy, PLANT_SETS, shade } from './vegetation/garden/choose';
import { PlantField } from './vegetation/garden/field';
import type { PlantKey } from './vegetation/garden/plants';

export const CHUNK = 128;
const NO_SHAPE = { geo: new THREE.BufferGeometry(), mat: new THREE.Material(), cast: false, colored: true, receive: true };
/** Larger chunks for small, scattered detail (kerbs, lamps, fixtures) to keep draw calls down. */
export const DETAIL_CHUNK = 200;

/** Geometry buffers split by material key and spatial chunk (so far-away chunks are frustum culled). */
/** Pieces of masonry, concrete and stone whose arris is eased (GeoBuffer.softBox), and which edges: copings, kerbs, low walls and steps along their length, piers and blocks all round. */
const MASONRY = new Set<string>(['stone', 'clad', 'plaster', 'white', 'polished', 'granite', 'flamed', 'concrete']);
function easedEdges(key: string, sx: number, sy: number, sz: number, run: boolean): 'x' | 'y' | 'z' | null {
  if (!MASONRY.has(key)) return null;
  const L = Math.max(sx, sz), W = Math.min(sx, sz);
  if (W < 0.1 || sy < 0.05) return null;
  if (run) return sy <= 2.0 && L > 0.5 ? 'x' : null;
  if (L <= 1.9 && W >= 0.16 && sy >= 0.3) return 'y';
  return sy <= 1.7 && L > 0.5 && L > W * 1.3 && W < 1.6 ? (sx > sz ? 'x' : 'z') : null;
}

/** A plain vertex-coloured material whose boxes get their rounded edges. */
function rimmed(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  if (getMaterialDetail() === 0) return m;
  m.onBeforeCompile = (shader) => { injectRim(shader); injectWorldLighting(shader); };
  m.customProgramCacheKey = () => 'kit_rimmed2';
  return m;
}

export class Chunked {
  map = new Map<string, GeoBuffer>();
  constructor(private opts: { color?: boolean; facade?: boolean }, private chunk = CHUNK) {}
  get(key: string, x: number, z: number): GeoBuffer {
    const k = `${key}|${Math.floor(x / this.chunk)}|${Math.floor(z / this.chunk)}`;
    let b = this.map.get(k);
    if (!b) this.map.set(k, (b = new GeoBuffer({ ...this.opts, grain: key })));
    return b;
  }
  build(group: THREE.Group, matFor: (key: string) => THREE.Material, shadows: { cast: boolean; receive: boolean } | ((key: string) => { cast: boolean; receive: boolean })): number {
    let n = 0;
    for (const [k, buf] of this.map) {
      if (buf.vertexCount === 0) continue;
      const key = k.split('|')[0];
      const mesh = new THREE.Mesh(buf.toGeometry(), matFor(key));
      const s = typeof shadows === 'function' ? shadows(key) : shadows;
      mesh.castShadow = s.cast;
      mesh.receiveShadow = s.receive;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.name = k;
      group.add(mesh);
      n++;
    }
    return n;
  }
}

/**
 * Detail material keys. stone = cream stone / render cladding, plaster = rough painted render, white = well-kept smooth render (gate portal, GJB frames), metal = steel,
 * glass = tinted glazing (dielectric, reflective), wood = fine-grain timber / veneer, polished = polished granite
 * (floors, columns), granite = honed / flamed granite (steps, plinths, copings), concrete = exposed concrete,
 * paint = smooth satin paint (fascias, canopies, railings), dark = untextured matte (markings, voids).
 * mesh = galvanised chain-link netting (uv in metres, cut-out, both sides). brick = facing brick with raked joints (uv in metres).
 * coursed = low courses of split grey stone with their own relief (garden walls on PES University Rd).
 * maple = sports floor of short maple strips (uv in metres, u along the strips).
 * blockwork = concrete blocks painted white (uv as 'white': 0.5 per metre).
 * roof = flat roofs of bare screed: bays, puddle marks, patched felt.
 * boards = laminate panels printed with knotty pine (the GJB columns and soffits), parquet = lacquered strip floor.
 * marble = polished white slabs with grey veins (MRD).
 * terrazzo = polished floor of coarse granite chips, pebble = the same stone rough on piers (both: GJB food hall); finestone = fine-grained pale granite, polished (GJB side entrance);
 * speckle = black-and-white granite ground to a mirror (GJB admission hall, entrance lobby), salt = the same stone rough, on steps (the lobby's porch), butcher = boards glued up of short staves (its columns).
 * Vertex colours are the albedo for every key; textures only add grain.
 */
export type DetailKey = 'stone' | 'clad' | 'plaster' | 'white' | 'metal' | 'glass' | 'wood' | 'polished' | 'granite' | 'flamed' | 'concrete' | 'roof' | 'paint' | 'boards' | 'parquet' | 'marble' | 'hedge' | 'lime' | 'murraya' | 'corten' | 'kerb' | 'dark' | 'emissive' | 'battery' | 'mesh' | 'brick' | 'blockwork' | 'terrazzo' | 'finestone' | 'pebble' | 'coursed' | 'maple' | 'speckle' | 'salt' | 'butcher';

/** Keys whose texture needs real UVs: triangles with zero UV area get a world-space box projection in flush(). */
const PROJECT_KEYS = new Set(['stone', 'plaster', 'white', 'wood', 'boards', 'parquet', 'butcher', 'polished', 'granite', 'concrete', 'hedge', 'lime', 'murraya']);

/** Replace degenerate (zero-area) UVs with a world-space projection (1 UV unit per metre), leaving good UVs alone. */
function fixDegenerateUVs(b: GeoBuffer): void {
  const { pos, uv, idx } = b;
  const nv = pos.length / 3;
  const locked = new Uint8Array(nv);
  const bad: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], c = idx[t + 1], d = idx[t + 2];
    const area = (uv[c * 2] - uv[a * 2]) * (uv[d * 2 + 1] - uv[a * 2 + 1]) - (uv[d * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]);
    if (Math.abs(area) > 1e-9) { locked[a] = locked[c] = locked[d] = 1; } else bad.push(t);
  }
  for (const t of bad) {
    const ids = [idx[t], idx[t + 1], idx[t + 2]];
    const [a, c, d] = ids;
    const e1x = pos[c * 3] - pos[a * 3], e1y = pos[c * 3 + 1] - pos[a * 3 + 1], e1z = pos[c * 3 + 2] - pos[a * 3 + 2];
    const e2x = pos[d * 3] - pos[a * 3], e2y = pos[d * 3 + 1] - pos[a * 3 + 1], e2z = pos[d * 3 + 2] - pos[a * 3 + 2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const i of ids) {
      if (locked[i]) continue;
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (Math.abs(ny) > 0.7) { uv[i * 2] = x; uv[i * 2 + 1] = -z; }
      else { const hl = Math.hypot(nx, nz) || 1; uv[i * 2] = (x * -nz + z * nx) / hl; uv[i * 2 + 1] = y; }
    }
  }
}

interface InstSet { geo: THREE.BufferGeometry; mat: THREE.Material; mats: THREE.Matrix4[]; cols: THREE.Color[] | null; cast: boolean; receive: boolean; /** indices of those at their final heights (raise.ts `placed`) */ placed?: Set<number> }

/** Sign / mural atlas: one canvas, many signs, 2 draw calls (glowing signs + matte murals). Requests are packed on pack(). */
export class SignAtlas {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  private queue: { w: number; h: number; draw: (g: CanvasRenderingContext2D, w: number, h: number) => void; uv: [number, number, number, number] }[] = [];
  /** Rows of the canvas in use after pack(). */
  used = 0;
  constructor(readonly W = 2048, readonly H = 3072) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.W; this.canvas.height = this.H;
    this.g = this.canvas.getContext('2d')!;
  }
  /** Request a w x h pixel rectangle; returns a UV rect [u0,v0,u1,v1] that is filled in by pack(). */
  add(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): [number, number, number, number] {
    const uv: [number, number, number, number] = [0, 0, 0.001, 0.001];
    this.queue.push({ w, h, draw, uv });
    return uv;
  }
  /** Shelf-pack all requests (tallest first, each on the first shelf with room for it) and draw them. */
  pack(): void {
    const q = this.queue.slice().sort((a, b) => b.h - a.h || b.w - a.w);
    const shelves: { x: number; y: number; h: number }[] = [];
    let end = 0;
    this.g.clearRect(0, 0, this.W, this.H);
    for (const r of q) {
      let s = shelves.find((q) => q.h >= r.h && q.x + r.w <= this.W);
      if (!s) {
        if (end + r.h > this.H) { console.warn('[signs] atlas full'); continue; }
        shelves.push((s = { x: 0, y: end, h: r.h })); end += r.h + 4;
      }
      const x = s.x, y = s.y;
      this.g.save();
      this.g.translate(x, y);
      this.g.beginPath(); this.g.rect(0, 0, r.w, r.h); this.g.clip();
      r.draw(this.g, r.w, r.h);
      this.g.restore();
      s.x += r.w + 4;
      // UV: canvas y down → v up (flipY texture); inset half a texel
      const hx = 0.5 / this.W, hy = 0.5 / this.H;
      r.uv[0] = x / this.W + hx; r.uv[1] = 1 - (y + r.h) / this.H + hy; r.uv[2] = (x + r.w) / this.W - hx; r.uv[3] = 1 - y / this.H - hy;
    }
    this.queue = [];
    this.used = end;
  }
}

/**
 * Shared world-building kit: collision, chunked detail buffers with a handful of vertex-coloured materials,
 * instanced sets, and the sign atlas. Sub-builders (GJBC, landmarks, landscape) all add into this.
 */
export class WorldKit {
  detail = new Chunked({ color: true }, DETAIL_CHUNK);
  inst = new Map<string, InstSet>();
  atlas = new SignAtlas();
  signGlow = new GeoBuffer();
  signMatte = new GeoBuffer();
  mats = new Map<string, THREE.Material>();
  updatables: ((dt: number, t: number) => void)[] = [];
  /** Shrubs, beds, grasses, hedges and pot plants (vegetation/garden); built by the campus after flush(). */
  plants = new PlantField();
  /** Extra light positions (wall / column lights) that the campus exposes as LampInfo. */
  lampPoints: THREE.Vector3[] = [];
  /** Tree placement hook (set by the campus builder): species, x, z, scale, collide. */
  addTree: (sp: TreeSpecies, x: number, z: number, scale: number, collide?: boolean, tint?: THREE.Color) => void = () => {};

  constructor(public group: THREE.Group, public collision: StaticCollision, public tex: WorldTextures) {}

  /** Box into a detail buffer (chunk chosen by centre). */
  box(key: DetailKey, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rot = 0, c?: THREE.Color, uv = 1): void {
    const g = this.detail.get(key, cx, cz), s = easedEdges(key, sx, sy, sz, false);
    if (s) g.softBox(cx, cy, cz, sx, sy, sz, rot, c, uv, s, Math.min(s === 'y' ? 0.026 : 0.02, Math.min(sx, sy, sz) * 0.14)); else g.box(cx, cy, cz, sx, sy, sz, rot, c, uv);
  }
  segBox(key: DetailKey, a: V2, b: V2, y0: number, y1: number, thick: number, c?: THREE.Color, offset = 0, extend = 0, uv = 1): void {
    const g = this.detail.get(key, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len < 1e-4 || !easedEdges(key, len + extend, y1 - y0, thick, true)) { g.segBox(a, b, y0, y1, thick, c, offset, extend, uv); return; }
    g.softBox((a[0] + b[0]) / 2 - (dz / len) * offset, (y0 + y1) / 2, (a[1] + b[1]) / 2 + (dx / len) * offset, len + extend, y1 - y0, thick, Math.atan2(-dz, dx), c, uv, 'x', Math.min(0.02, Math.min(y1 - y0, thick) * 0.14));
  }
  buf(key: DetailKey, x: number, z: number): GeoBuffer { return this.detail.get(key, x, z); }

  /** Register / fetch an instanced set. */
  instSet(key: string, make: () => { geo: THREE.BufferGeometry; mat: THREE.Material; cast?: boolean; receive?: boolean; colored?: boolean }): InstSet {
    let s = this.inst.get(key);
    if (!s) {
      const m = PLANT_SETS.has(key) ? NO_SHAPE : make(); // (planting: flush() turns it into the plants of garden/)
      s = { geo: m.geo, mat: m.mat, mats: [], cols: m.colored ? [] : null, cast: m.cast ?? true, receive: m.receive ?? true };
      this.inst.set(key, s);
    }
    return s;
  }
  addInst(s: InstSet, pos: THREE.Vector3, rotY: number, scale: THREE.Vector3 | number, color?: THREE.Color): void {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const sc = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
    s.mats.push(new THREE.Matrix4().compose(RAISE.y ? pos.clone().setY(pos.y + RAISE.y) : pos, q, sc));
    if (RAISE.placed) (s.placed ??= new Set()).add(s.mats.length - 1);
    if (s.cols) s.cols.push(color ?? new THREE.Color(1, 1, 1));
  }
  addInstMatrix(s: InstSet, m: THREE.Matrix4, color?: THREE.Color): void {
    if (RAISE.y) m.elements[13] += RAISE.y;
    s.mats.push(m);
    if (RAISE.placed) (s.placed ??= new Set()).add(s.mats.length - 1);
    if (s.cols) s.cols.push(color ?? new THREE.Color(1, 1, 1));
  }

  /**
   * A garden plant by name (vegetation/garden/plants.ts) with its foot at (x, y, z). `size` 1 is its natural size; `v` = variant,
   * `yaw` by place when left out. Looks only: no collision.
   */
  addPlant(key: PlantKey, x: number, y: number, z: number, size: number | THREE.Vector3 = 1, o: { v?: number; yaw?: number; tint?: THREE.Color } = {}): void {
    const h = Math.abs(Math.sin(x * 91.7 + z * 47.3) * 9173.3) % 1, t = shade(x, z);
    if (o.tint) t.multiply(o.tint);
    this.plants.add(key, o.v ?? Math.floor(h * 64), new THREE.Matrix4().compose(new THREE.Vector3(x, y + RAISE.y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw ?? h * 6.283), typeof size === 'number' ? new THREE.Vector3(size, size, size) : size), t);
  }
  /** A leafy piece of a hedge or climber (plants with `patch`), 0.42 m square at size 1, lying on the plane of `m`. */
  addLeaves(key: PlantKey, v: number, m: THREE.Matrix4, tint: THREE.Color): void { if (RAISE.y) m.elements[13] += RAISE.y; this.plants.add(key, v, m, tint); }

  /** Quad textured from the sign atlas. centre (x,y,z), size w x h, facing direction (nx, nz); glow = lit at night. */
  signQuad(uv: [number, number, number, number], x: number, y: number, z: number, w: number, h: number, nx: number, nz: number, glow = true, rotZ = 0): void {
    const b = glow ? this.signGlow : this.signMatte;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l; nz /= l;
    // right vector for a viewer facing the sign (looking along -n): right = (nz, -nx)
    const rx = nz, rz = -nx;
    const cs = Math.cos(rotZ), sn = Math.sin(rotZ);
    const corner = (sx: number, sy: number): [number, number, number] => {
      const px = (sx * w) / 2, py = (sy * h) / 2;
      const lx = px * cs - py * sn, ly = px * sn + py * cs;
      return [x + rx * lx, y + ly, z + rz * lx];
    };
    const [u0, v0, u1, v1] = uv;
    const p0 = corner(-1, -1), p1 = corner(1, -1), p2 = corner(1, 1), p3 = corner(-1, 1);
    const i0 = b.vert(p0[0], p0[1], p0[2], nx, 0, nz, u0, v0);
    const i1 = b.vert(p1[0], p1[1], p1[2], nx, 0, nz, u1, v0);
    const i2 = b.vert(p2[0], p2[1], p2[2], nx, 0, nz, u1, v1);
    const i3 = b.vert(p3[0], p3[1], p3[2], nx, 0, nz, u0, v1);
    b.quad(i0, i1, i2, i3);
  }

  material(key: string): THREE.Material {
    let m = this.mats.get(key);
    if (m) return m;
    const t = this.tex;
    switch (key) {
      // textured keys: vertex colour = albedo (textures are normalised per channel and only add grain)
      case 'stone': m = detailMaterial(t.stucco, { key, kind: 'render', roughness: 0.8, normalScale: 0.35, dirt: 0.85, joints: 1 }); break;
      case 'clad': m = detailMaterial(t.stucco, { key, kind: 'render', roughness: 0.72, normalScale: 0.2, dirt: 0.16, joints: 1, dull: 0.45 }); break; // new cladding, hardly weathered (GJB's outside)
      case 'plaster': m = detailMaterial(t.stucco, { key, kind: 'render', roughness: 0.9, normalScale: 0.7, dirt: 0.9, chips: 1 }); break;
      case 'white': m = detailMaterial(t.stucco, { key, kind: 'render', roughness: 0.78, normalScale: 0.3, dirt: 0.2 }); break;
      case 'wood': m = detailMaterial(t.stucco, { key, kind: 'wood', roughness: 0.6, dirt: 0.25 }); break;
      case 'boards': m = detailMaterial(t.stucco, { key, kind: 'wood', roughness: 0.5, dirt: 0.12, board: 'boards' }); break;
      case 'parquet': m = detailMaterial(t.stucco, { key, kind: 'wood', roughness: 0.3, grain: 0.75, dirt: 0.2, env: 0.6, board: 'parquet' }); break;
      case 'polished': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.2, roughVar: 0.35, grain: 0.75, chips: 0.5, dirt: 0.5, env: 0.42 }); break;
      case 'marble': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.15, roughVar: 0.25, grain: 1, dirt: 0.25, env: 0.55, board: 'marble' }); break;
      case 'granite': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.62, roughVar: 0.15, grain: 0.6, chips: 1, joints: 1.7, dirt: 0.5 }); break;
      case 'flamed': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.7, roughVar: 0.12, grain: 0.85, chips: 0.4, dirt: 0.12, joints: 1 }); break; // new granite wall cladding
      case 'concrete': m = detailMaterial(t.concreteWall, { key, kind: 'render', roughness: 0.85, normalScale: 0.6, dirt: 0.9, chips: 0.4 }); break;
      case 'roof': m = roofMaterial(t.concreteWall, true); break;
      case 'metal': {
        const mm = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.48 });
        mm.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{ vec3 mp = wlWorldPos(); roughnessFactor *= 0.8 + 0.4 * wlNoise(mp.xz * 2.1 + mp.y * 1.7); }`);
          if (getMaterialDetail() > 0) injectRim(shader, '1.0', '0.15 + 0.5 * smoothstep(0.5, 0.8, wlNoise(wlWorldPos().xz * 9.0 + wlWorldPos().y * 7.0))');
          injectWorldLighting(shader);
        };
        mm.customProgramCacheKey = () => `kit_metal3_${getMaterialDetail() > 0}`;
        m = mm;
        break;
      }
      case 'paint': m = detailMaterial(t.stucco, { key, kind: 'render', roughness: 0.42, normalScale: 0.06, roughVar: 0.25, dirt: 0.4 }); break;
      case 'glass': m = kitGlassMaterial(); break;
      case 'dark': m = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.85 })); break;
      case 'hedge': case 'lime': case 'murraya': {
        const map = hedgeTexture(key === 'hedge' ? 'green' : key === 'lime' ? 'lime' : 'white');
        m = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(1.7, 1.7, 1.7), vertexColors: true, roughness: 0.9 });
        break;
      }
      case 'brick': m = brickMaterial(); break;
      case 'blockwork': m = blockworkMaterial(); break;
      case 'coursed': m = coursedMaterial(); break;
      case 'maple': m = mapleMaterial(); break;
      case 'finestone': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.2, roughVar: 0.25, grain: 0.8, chips: 0.36, dirt: 0.25, env: 0.5, joints: 1 }); break;
      case 'salt': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.66, roughVar: 0.15, grain: 1.35, chips: 1.25, dirt: 0.25, joints: 1.5 }); break;
      case 'speckle': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.055, roughVar: 0.15, grain: 1.6, chips: 1, dirt: 0.12, env: 0.55, joints: 1.5 }); break;
      case 'butcher': m = detailMaterial(t.stucco, { key, kind: 'wood', roughness: 0.42, grain: 0.7, dirt: 0.1, board: 'block' }); break;
      case 'terrazzo': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.15, roughVar: 0.3, grain: 1.1, chips: 1, dirt: 0.4, env: 0.5, joints: 2.3 }); break;
      case 'pebble': m = detailMaterial(t.stucco, { key, kind: 'chips', roughness: 0.6, roughVar: 0.12, grain: 1, chips: 1, dirt: 0.1, joints: 2.9 }); break;
      case 'corten': m = new THREE.MeshStandardMaterial({ map: cortenTexture(), vertexColors: true, roughness: 0.85, metalness: 0.15 }); break;
      case 'kerb': m = kerbMaterial(); break;
      case 'mesh': m = new THREE.MeshStandardMaterial({ map: nettingTexture(), alphaTest: 0.3, side: THREE.DoubleSide, vertexColors: true, metalness: 0.4, roughness: 0.55 }); break;
      case 'battery': m = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) }); break; // lamps with their own current, in their own colour: power cuts do not touch them
      case 'emissive': {
        const em = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x333333, emissive: new THREE.Color(1.0, 0.86, 0.62), emissiveIntensity: 0 });
        this.updatables.push(() => { em.emissiveIntensity = worldUniforms.uNight.value * 5 * worldUniforms.uPower.value; });
        m = em;
        break;
      }
      default: m = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    }
    this.mats.set(key, m);
    return m;
  }

  /** Flush detail buffers, instanced sets and signs into the group. */
  flush(): void {
    const noShadow = new Set(['kerb', 'emissive', 'battery']);
    for (const [k, buf] of this.detail.map) if (PROJECT_KEYS.has(k.split('|')[0])) fixDegenerateUVs(buf);
    this.detail.build(this.group, (k) => this.material(k), (k) => ({ cast: !noShadow.has(k), receive: true }));
    for (const [key, s] of this.inst) {
      if (!s.mats.length) continue;
      if (PLANT_SETS.has(key)) { s.mats.forEach((m, i) => { const p = fromLegacy(key, m, s.cols![i]); if (p) this.plants.add(p.key, p.v, p.m, p.tint); }); continue; }
      const mesh = new THREE.InstancedMesh(s.geo, s.mat, s.mats.length);
      s.mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      if (s.cols) s.cols.forEach((c, i) => mesh.setColorAt(i, c));
      mesh.castShadow = s.cast; mesh.receiveShadow = s.receive;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      mesh.name = `inst:${key}`; if (s.placed) mesh.userData.placed = s.placed;
      this.group.add(mesh);
    }
    const tex = new THREE.CanvasTexture(this.atlas.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    if (this.signGlow.vertexCount) {
      const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.35, roughness: 0.45, metalness: 0.05, emissive: new THREE.Color(0xffffff), emissiveMap: tex, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      this.updatables.push(() => { mat.emissiveIntensity = worldUniforms.uNight.value * 0.75 * worldUniforms.uPower.value; });
      const m = new THREE.Mesh(this.signGlow.toGeometry(), mat);
      m.name = 'signs:glow'; m.receiveShadow = true;
      this.group.add(m);
    }
    if (this.signMatte.vertexCount) {
      const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.35, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
      const m = new THREE.Mesh(this.signMatte.toGeometry(), mat);
      m.name = 'signs:matte'; m.receiveShadow = true;
      this.group.add(m);
    }
  }
}

/** Chain-link netting, 0.5 m of 50 mm diamonds per tile. */
function nettingTexture(): THREE.CanvasTexture {
  const S = 128, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = S;
  g.strokeStyle = '#ffffff'; g.lineWidth = 2.2;
  for (let k = -S; k < S * 2; k += S / 8) for (const d of [S, -S]) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + d, S); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 4;
  return t;
}

/** Colour helper */
export const col = (hex: string | number): THREE.Color => new THREE.Color(hex);
