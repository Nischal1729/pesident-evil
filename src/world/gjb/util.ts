import { mainsPowered, worldUniforms } from '../materials';
import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import type { DetailKey, WorldKit } from '../kit';
import type { StaticCollision } from '../../sim/Collision';
import { planterCube } from '../landscape';
import type { V2 } from '../layout';
import { lampMirror, type Lines } from './mirror';

/** Oriented rectangle along a→b (plan), `thick` wide, shifted `offset` along the left normal (-dz, dx). */
export function segPoly(a: V2, b: V2, thick: number, offset = 0): V2[] {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const nx = -dz / l, nz = dx / l;
  const o0 = offset - thick / 2, o1 = offset + thick / 2;
  return [[a[0] + nx * o0, a[1] + nz * o0], [b[0] + nx * o0, b[1] + nz * o0], [b[0] + nx * o1, b[1] + nz * o1], [a[0] + nx * o1, a[1] + nz * o1]];
}

export const rect = (x0: number, z0: number, x1: number, z1: number): V2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/**
 * Walking surface of a flight of `n` steps up from `from` (y0) to `to` (y1), the top of step i at y0 + (i + 1) rises: a slope through the middle
 * of the treads, so a foot is never more than half a rise off what is drawn.
 */
export function stairSlope(c: StaticCollision, poly: V2[], from: V2, to: V2, y0: number, y1: number, n: number, thickness = Infinity): void {
  const k = 1 - 0.5 / n; c.addRamp(poly, from, [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k], y0 + (y1 - y0) / n / 2, y1, 'concrete', 'stair', thickness);
}

/** The rest of a rectangle once the holes are taken out, as few rectangles as a plain sweep finds (they meet without gaps). */
export function carve([X0, Z0, X1, Z1]: readonly number[], holes: readonly (readonly number[])[]): [number, number, number, number][] {
  const cuts = (lo: number, hi: number, i: number, j: number) => [...new Set([lo, hi, ...holes.flatMap((h) => [h[i], h[j]])].filter((v) => v >= lo && v <= hi))].sort((a, b) => a - b);
  const xs = cuts(X0, X1, 0, 2), zs = cuts(Z0, Z1, 1, 3), out: [number, number, number, number][] = [];
  for (let j = 1; j < zs.length; j++) {
    const z = (zs[j - 1] + zs[j]) / 2;
    let from = -1;
    for (let i = 1; i <= xs.length; i++) {
      const x = i < xs.length ? (xs[i - 1] + xs[i]) / 2 : NaN, free = i < xs.length && !holes.some((h) => x > h[0] && x < h[2] && z > h[1] && z < h[3]);
      if (free && from < 0) from = i - 1;
      if (free || from < 0) continue;
      const r: [number, number, number, number] = [xs[from], zs[j - 1], xs[i - 1], zs[j]], up = out.find((q) => q[0] === r[0] && q[2] === r[2] && q[3] === r[1]);
      if (up) up[3] = r[3]; else out.push(r);
      from = -1;
    }
  }
  return out;
}

/**
 * Invisible cover for the light grid (render/LightGrid.ts) only: its sky test lets light 0.56 m into a surface, so under a
 * thin slab the 1 m cell below the ceiling counts as open sky and draws a bright band along the tops of the walls. A
 * cover well above the slab stops that. Never drawn, casts no sun shadow.
 */
export function gridCover(kit: WorldKit, poly: V2[], y: number): void {
  const g = new GeoBuffer(); g.flatPoly(poly, y, new THREE.Color(1, 1, 1), 1);
  const m = new THREE.Mesh(g.toGeometry(), new THREE.MeshBasicMaterial());
  m.name = 'grid:cover'; m.visible = false; m.castShadow = false; m.userData.noTerrain = true;
  kit.group.add(m);
}

/**
 * The rest of a floor that is only a sheet: its underside at y0 and its edges up to y1, so that nobody looks through it from below.
 * In the block's shell (a fit-out group's floor may be culled while its edge is still seen from outside).
 */
export function underFloor(kit: WorldKit, poly: V2[], y0: number, y1: number, c: THREE.Color, key: 'concrete' | 'granite' | 'white' = 'concrete', under = true): void {
  const n = poly.length, area = poly.reduce((s, p, i) => s + p[0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * p[1], 0), B = kit.buf(key, poly[0][0], poly[0][1]);
  if (under) B.flatPoly(poly, y0, c, 2, true);
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; if (area > 0) B.wallQuad(b, a, y0, y1, c, 0.5); else B.wallQuad(a, b, y0, y1, c, 0.5); }
}

/**
 * A planter cube standing on a raised floor (L1). landscape.ts `planterCube` registers its collision cylinder from the
 * ground up, which would plant a solid pillar through the enterable ground floor under the Quad; re-base it on `y`.
 */
export function raisedPlanter(kit: WorldKit, x: number, z: number, size: number, y: number): void {
  const col = kit.collision, n = col.cyls.length;
  planterCube(kit, x, z, size, y);
  for (let i = n; i < col.cyls.length; i++) { col.cyls[i].base = y; col.cyls[i].height = size; }
}

const _cam = new THREE.Vector3();
/** LOD whose detailed level is chosen by a predicate on the camera position (the renderer calls update() per frame). */
class ZoneLOD extends THREE.LOD {
  constructor(private pred: (cam: THREE.Vector3) => boolean) { super(); }
  override update(camera: THREE.Camera): void {
    if (this.levels.length < 2) return;
    _cam.setFromMatrixPosition(camera.matrixWorld);
    const vis = this.pred(_cam);
    this.levels[0].object.visible = vis;
    this.levels[1].object.visible = !vis;
  }
}

let hotMat: THREE.MeshBasicMaterial | null = null;
const hotMaterial = (): THREE.MeshBasicMaterial => (hotMat ??= mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.2, 9) })));
let dayMat: THREE.MeshBasicMaterial | null = null;
export function dayMaterial(kit: WorldKit): THREE.MeshBasicMaterial {
  if (dayMat) return dayMat;
  const m = (dayMat = new THREE.MeshBasicMaterial({ vertexColors: true }));
  kit.updatables.push(() => { const n = worldUniforms.uNight.value; m.color.setRGB(1.25 - 1.235 * n, 1.28 - 1.26 * n, 1.3 - 1.27 * n); });
  return m;
}
/** Always-on light panels (unlit, slightly over-bright so they read as lamps in daylight and bloom at night). */
let lightMat: THREE.MeshBasicMaterial | null = null;
export function interiorLightMaterial(): THREE.MeshBasicMaterial {
  return (lightMat ??= mainsPowered(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.44, 1.32), toneMapped: true })));
}
/**
 * White panel false ceilings in lit rooms. A down-facing surface only gets the brownish ground bounce of the sky light,
 * so the ceilings read tan; the light grid adds the light the tube lights throw up onto them.
 */
let ceilMat: THREE.MeshStandardMaterial | null = null;
let ceilHooked = false;
export function ceilingPanelMaterial(): THREE.MeshStandardMaterial {
  return (ceilMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, emissive: new THREE.Color(0, 0, 0) })); // lit by the light grid
}
/** See-through glazing for real openings (the kit's 'glass' key is opaque, facade-style). */
let clearGlass: THREE.MeshStandardMaterial | null = null;
export function clearGlassMaterial(): THREE.MeshStandardMaterial {
  return (clearGlass ??= new THREE.MeshStandardMaterial({ color: 0xaec2cc, roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
}

/**
 * Interior floors lie a few cm over the campus ground planes, which carry negative polygon offsets; far away and at a
 * grazing angle those offsets win and the pavers showed through. Floors therefore use a clone of the kit material (same
 * shader program: onBeforeCompile and the program cache key are shared) with a stronger offset.
 */
const floorMats = new WeakMap<THREE.Material, THREE.Material>();
function floorMaterial(src: THREE.Material): THREE.Material {
  let m = floorMats.get(src);
  if (!m) {
    m = src.clone();
    m.onBeforeCompile = src.onBeforeCompile;
    m.customProgramCacheKey = src.customProgramCacheKey;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -4;
    m.polygonOffsetUnits = -4;
    floorMats.set(src, m);
  }
  return m;
}

/**
 * Small merged-geometry builder for a self-contained group (interiors, the parking): one buffer per kit material key
 * plus floors, light panels and clear glass. `build()` returns a THREE.LOD that shows the detailed group near the camera
 * and `far` (optional cheap stand-in) beyond `cullDist`, so interiors cost nothing when the camera is away.
 */
export class GroupKit {
  bufs = new Map<string, GeoBuffer>();
  floors = new Map<string, GeoBuffer>();
  /** lamps that the floor of a key shows in its polish (mirror.ts) */
  mirror = new Map<string, Lines[]>();
  lights = new GeoBuffer();
  glass = new GeoBuffer();
  ceil = new GeoBuffer({ color: true });
  /** faces of floodlights, far brighter than a panel; windows on which the day stands, dark at night (vertex colour = how bright, 1 = the sky) */
  hot = new GeoBuffer();
  day = new GeoBuffer({ color: true });
  /** `coarse`: the same things again with few facets, no bevels and nothing solid, for a view from another storey (gymkit.ts Rig, courtkit.ts). */
  constructor(public kit: WorldKit, readonly coarse = false) {
    if (coarse) { this.kit = Object.create(kit) as WorldKit; this.kit.collision = Object.assign(Object.create(kit.collision), { addPolygon() {}, addRamp() {} }); }
  }
  b(key: DetailKey): GeoBuffer {
    let g = this.bufs.get(key);
    if (!g) this.bufs.set(key, (g = new GeoBuffer({ color: true, grain: (key as string) === 'p52wood' ? 'wood' : key }))); // (p52art.ts: the same timber, lit)
    return g;
  }
  /** Buffer for floors laid over the campus ground (drawn with a polygon offset, see floorMaterial). 'key|name' = the same stone under other lamps. */
  fb(key: DetailKey | `${DetailKey}|${string}`): GeoBuffer {
    let g = this.floors.get(key);
    if (!g) this.floors.set(key, (g = new GeoBuffer({ color: true, grain: key.split('|')[0] })));
    return g;
  }
  box(key: DetailKey, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rot = 0, c?: THREE.Color, uv = 1): void {
    this.b(key).box(cx, cy, cz, sx, sy, sz, rot, c, uv);
  }
  seg(key: DetailKey, a: V2, b: V2, y0: number, y1: number, thick: number, c?: THREE.Color, offset = 0, extend = 0, uv = 1): void {
    this.b(key).segBox(a, b, y0, y1, thick, c, offset, extend, uv);
  }
  light(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rot = 0): void {
    this.lights.box(cx, cy, cz, sx, sy, sz, rot);
  }
  /** The world kit with its boxes and buffers led into this group: for the shared builders (wall, flight, skin …) where all of a room is to be culled with it. */
  pen(): WorldKit {
    const k = Object.create(this.kit) as WorldKit;
    k.box = (key, cx, cy, cz, sx, sy, sz, rot, c, uv) => this.box(key, cx, cy, cz, sx, sy, sz, rot, c, uv);
    k.segBox = (key, a, b, y0, y1, t, c, off, ext, uv) => this.seg(key, a, b, y0, y1, t, c, off, ext, uv);
    k.buf = (key) => this.b(key);
    return k;
  }
  /** Vertical clear-glass pane along a→b from y0 to y1. */
  pane(a: V2, b: V2, y0: number, y1: number): void {
    this.glass.wallQuad(a, b, y0, y1);
  }
  meshes(receive = true, cast = false): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    const add = (geo: GeoBuffer, mat: THREE.Material, name: string, shadow: boolean) => {
      if (!geo.vertexCount) return;
      const m = new THREE.Mesh(geo.toGeometry(), mat);
      m.name = name;
      m.receiveShadow = shadow && receive;
      m.castShadow = shadow && cast;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      out.push(m);
    };
    for (const [k, g] of this.bufs) add(g, this.kit.material(k), `gk:${k}`, true);
    for (const [k, g] of this.floors) { const src = this.kit.material(k.split('|')[0]), lamps = this.mirror.get(k); add(g, lamps ? lampMirror(src, lamps) : floorMaterial(src), `gk:floor:${k}`, true); }
    if (this.ceil.vertexCount && !ceilHooked) { // the panels only glow as much as the tubes under them
      ceilHooked = true;
      const m = ceilingPanelMaterial();
      this.kit.updatables.push(() => { m.emissiveIntensity = worldUniforms.uPower.value * (0.42 - 0.16 * worldUniforms.uNight.value); });
    }
    add(this.ceil, ceilingPanelMaterial(), 'gk:ceil', true);
    add(this.lights, interiorLightMaterial(), 'gk:lights', false);
    add(this.hot, hotMaterial(), 'gk:hot', false);
    add(this.day, dayMaterial(this.kit), 'gk:day', false);
    const glass = this.glass.vertexCount ? this.glass : null;
    if (glass) {
      const m = new THREE.Mesh(glass.toGeometry(), clearGlassMaterial());
      m.name = 'gk:glass'; m.renderOrder = 3; m.receiveShadow = true; // (else the sun lies on panes deep indoors as a white haze)
      m.matrixAutoUpdate = false; m.updateMatrix();
      out.push(m);
    }
    return out;
  }
  /**
   * Distance-culled LOD at `center` (world geometry stays in world coordinates). With `visibleWhen`, the detailed group
   * is shown only while the predicate holds for the camera position instead (e.g. only on the ground storey near a wing).
   */
  build(name: string, center: V2, cullDist: number, far?: THREE.Object3D, visibleWhen?: (cam: THREE.Vector3) => boolean): THREE.LOD {
    const near = new THREE.Group();
    near.name = `${name}:near`;
    for (const m of this.meshes()) near.add(m);
    near.position.set(-center[0], 0, -center[1]);
    const lod = visibleWhen ? new ZoneLOD(visibleWhen) : new THREE.LOD();
    lod.name = name;
    lod.position.set(center[0], 0, center[1]);
    lod.addLevel(near, 0);
    const farObj = far ?? new THREE.Object3D();
    farObj.position.set(-center[0], 0, -center[1]);
    farObj.updateMatrix(); // (may be frozen already: then nobody else does it, and it hangs a building's length away)
    lod.addLevel(farObj, cullDist);
    this.kit.group.add(lod);
    return lod;
  }
}
