import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { SurfaceKind } from '../core/Events';
import type { QualityProfile } from '../core/Settings';
import { StaticCollision } from '../sim/Collision';
import { distToSegment, pointInPoly, polylineToStrip, rng, samplePolyline } from './geom';
import { BLOCK_VEHICLES, LANE_BAGS, POCKET_T, RING_BAGS } from './city/plan';
import { AREAS, BUILDINGS, BUS_AWAY, BUS_ROUTE, GATES, GJB_TIMBER, GLOBE_POS, GLOBE_Y, ORR, orrPoint, PLAYER_SPAWN, QUAD, ROADS, AUTO_STAND, SPAWN_ZONES, STATIONS, STEP_STACKS, type GateDef, type StationDef, type V2, BIKE_ROWS, NO_CARS } from './layout';
import { parkingSlots } from './gjb/parking';
import { injectWorldLighting } from './materials';
import { mirrorAround } from './surfaces/around';
import { closeDetail } from './surfaces/close';
import { platesFor } from './plates';
import { liftY } from './terrain';
import { groundTop } from './groundTop';
import { isGlass, lampCode, lampShader, lampsOf, leftOn, type Lights, MOVING, movingDepth, movingVertex, UNDER, underOf, underShade, underShadeMaterial, vehicleGlass } from './vehicleParts';
import { addTopple, KNOCK } from './topple';
import { shapeOf } from '../render/phys/rigid';
import { ROWS } from '../render/phys/toppled';
import { AUTOS, CARS, clearHot, hotKey } from './hot';
import { grenadeAssets } from '../render/Grenades';

import { dressCampus } from './dressing/dress';
import { stationAt } from './dressing/furniture';
import { vehicleLight, warmLight } from './dressing/warm';
import { createThinker } from './thinker';
import { createHeroBus, HERO_BUS, type HeroBus } from './dressing/heroBus';
import { atlasMaterial, loadKit, sharedMaterials } from './dressing/kit';
import { initObjectiveProps } from './objectiveProps';

/**
 * Prop dressing for the campus and the Outer Ring Road.
 *
 * Rendering: every prop GLB is flattened at load time into ONE vertex-coloured geometry (node transforms baked in).
 * Per-vertex roughness / metalness / emission / tint-mask live in a `pbr` vec4 attribute read by a single shared
 * MeshStandardMaterial, and recolourable `body` materials (car, scooter) take their paint from instance colours
 * (masked so tyres/glass stay put). So each prop type costs one InstancedMesh per region chunk (+1 for the metro
 * barrier's textured net), instead of one per glTF primitive (the GLBs have 3–13 primitives each).
 * Station furniture, displayed weapons and the construction pit are merged into one static mesh.
 *
 * Collision is deterministic (seeded, independent of quality) so a future co-op host/client agree on it.
 */
export interface PropsBuild {
  group: THREE.Group;
  stationAnchors: Map<string, THREE.Object3D>;
  /** the last college bus, parked in the bus bay with its engine flap open (drivable: move `object`) */
  heroBus: HeroBus | null;
}

const MODEL_DIR = `${import.meta.env.BASE_URL}models/`;
/**
 * Per prop type: [unused (old chunk size), shadow-casting distance m, draw distance m]. Every prop type is one
 * InstancedProp with per-instance distance bands (see lodLevels): full model with shadows up to the shadow distance,
 * without shadows up to LOD_DIST, then the `_lod` model, nothing past the draw distance. The low evening sun
 * stretches the shadow frustum ~400 m, so this keeps the shadow pass to props near the camera.
 */
/** distance (m, camera to instance) at which protos with a low-poly `_lod` model switch to it */
const LOD_DIST: Record<string, number> = { car: 38, car_sedan: 38, car_open: 38, car_burnt: 38, bus_burnt: 42, auto: 24, bike: 13, motorbike: 13, racer: 26, classic: 26, retro: 26, college_bus: 45, bus: 45, barricade: 30 };
/** distance at which protos with a `_mid` model (the same without small parts, simplified) switch to that one */
const MID_DIST: Record<string, number> = { car: 11, car_sedan: 11, car_open: 11, car_burnt: 11, bus_burnt: 19, auto: 10, college_bus: 19, bus: 19, bike: 5, motorbike: 5, racer: 8, classic: 8, retro: 8 };
const CHUNK: Record<string, [number, number, number]> = {
  // [cell m (unused), shadow-casting distance m, draw distance m]; LOD'd types cast shadows only from the full model
  // (shadow distance = LOD distance), so each costs two bands (≤ 2 draw calls + 1 shadow draw) when in view
  bike: [32, 13, 120], motorbike: [32, 13, 120], racer: [32, 26, 190], classic: [32, 26, 190], retro: [32, 26, 190], bench: [48, 35, 120], bin: [40, 25, 95], bin_wet: [40, 25, 95], chair: [40, 0, 80], cooler: [40, 25, 95], ammo: [40, 25, 110],
  w_shotgun: [40, 0, 45], w_smg: [40, 0, 45], w_rifle: [40, 0, 45],
  medkit: [40, 0, 80], table: [48, 35, 120], sandbags: [48, 50, 170], stackbags: [48, 20, 60], barricade: [48, 30, 170], metro: [64, 55, 240],
  car: [64, 38, 280], car_sedan: [64, 38, 280], car_open: [64, 38, 280], car_burnt: [64, 38, 280], bus_burnt: [96, 42, 420], auto: [64, 24, 240], bus: [96, 45, 420], college_bus: [96, 45, 380], globe: [128, 120, 420],
};
const CHUNK_DEFAULT: [number, number, number] = [96, 70, 250];
const HALF_PI = Math.PI / 2;
/** car_open: which side, how far the front doors stand open (tools/props/car.py, `variants`) */
const CAR_DOORS: [number, number][] = [[1, 62], [-1, 46]];
const DEG = Math.PI / 180;

/**
 * Keep every channel ≥ 28 % of the colour's mean. postprocessing's HueSaturationEffect (saturation > 0, as used in
 * Post.ts) only clamps the top, so strongly saturated colours (red chairs, blue bins, red paint) end up with negative
 * channels that turn into NaN/black at output. This floor is visually negligible and keeps props safe either way.
 */
function safeColor(c: THREE.Color): THREE.Color {
  const f = ((c.r + c.g + c.b) / 3) * 0.28;
  return c.setRGB(Math.max(c.r, f), Math.max(c.g, f), Math.max(c.b, f));
}

// ---------------------------------------------------------------------------------------------
// Shared "flat PBR" material: base colour from vertex colours, roughness/metalness/emission/tint-mask per vertex.
// ---------------------------------------------------------------------------------------------
function makeFlatMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.name = 'prop_flat';
  m.onBeforeCompile = (sh) => {
    closeDetail(sh); // first: it hooks into includes that are replaced below
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 pbr;\nvarying vec3 vPbr;')
      .replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, pbr.w );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr.xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPbr;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vPbr.z;');
    injectWorldLighting(sh); // street-lamp light map at night (materials.ts)
  };
  m.customProgramCacheKey = () => 'prop_flat_pbr_v3';
  return m;
}

type PBR4 = [number, number, number, number];
interface FlatSrc { geo: THREE.BufferGeometry; color?: THREE.Color; pbr?: PBR4; mat?: string }

/** Merge geometries into one indexed geometry with position/normal/color/pbr (constants fill missing attributes). */
function mergeFlat(src: FlatSrc[]): THREE.BufferGeometry {
  let nv = 0, ni = 0;
  for (const s of src) {
    const c = s.geo.attributes.position.count;
    nv += c;
    ni += s.geo.index ? s.geo.index.count : c;
  }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Float32Array(nv * 4);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const s of src) {
    const P = s.geo.attributes.position as THREE.BufferAttribute;
    const N = s.geo.attributes.normal as THREE.BufferAttribute | undefined;
    const C = s.geo.attributes.color as THREE.BufferAttribute | undefined;
    const R = s.geo.attributes.pbr as THREE.BufferAttribute | undefined;
    const cc = s.color ?? new THREE.Color(1, 1, 1);
    const pp = s.pbr ?? [0.8, 0, 0, 0];
    for (let i = 0; i < P.count; i++) {
      const o = (vo + i) * 3;
      pos[o] = P.getX(i); pos[o + 1] = P.getY(i); pos[o + 2] = P.getZ(i);
      if (N) { nrm[o] = N.getX(i); nrm[o + 1] = N.getY(i); nrm[o + 2] = N.getZ(i); } else nrm[o + 1] = 1;
      if (C) { col[o] = C.getX(i); col[o + 1] = C.getY(i); col[o + 2] = C.getZ(i); } else { col[o] = cc.r; col[o + 1] = cc.g; col[o + 2] = cc.b; }
      const q = (vo + i) * 4;
      if (R) { pbr[q] = R.getX(i); pbr[q + 1] = R.getY(i); pbr[q + 2] = R.getZ(i); pbr[q + 3] = R.getW(i); } else { pbr[q] = pp[0]; pbr[q + 1] = pp[1]; pbr[q + 2] = pp[2]; pbr[q + 3] = pp[3]; }
    }
    const I = s.geo.index;
    if (I) for (let i = 0; i < I.count; i++) idx[io++] = I.getX(i) + vo;
    else for (let i = 0; i < P.count; i++) idx[io++] = vo + i;
    vo += P.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Keep only triangles whose centroid passes `keep`; vertices are compacted. */
function filterTris(geo: THREE.BufferGeometry, keep: (cx: number, cy: number, cz: number) => boolean): THREE.BufferGeometry | null {
  const P = geo.attributes.position as THREE.BufferAttribute;
  const N = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const U = geo.attributes.uv as THREE.BufferAttribute | undefined;
  const I = geo.index;
  const n = I ? I.count : P.count;
  const remap = new Int32Array(P.count).fill(-1);
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let t = 0; t + 2 < n; t += 3) {
    const v = [I ? I.getX(t) : t, I ? I.getX(t + 1) : t + 1, I ? I.getX(t + 2) : t + 2];
    const cx = (P.getX(v[0]) + P.getX(v[1]) + P.getX(v[2])) / 3;
    const cy = (P.getY(v[0]) + P.getY(v[1]) + P.getY(v[2])) / 3;
    const cz = (P.getZ(v[0]) + P.getZ(v[1]) + P.getZ(v[2])) / 3;
    if (!keep(cx, cy, cz)) continue;
    for (const k of v) {
      if (remap[k] < 0) {
        remap[k] = pos.length / 3;
        pos.push(P.getX(k), P.getY(k), P.getZ(k));
        if (N) nrm.push(N.getX(k), N.getY(k), N.getZ(k));
        if (U) uv.push(U.getX(k), U.getY(k));
      }
      idx.push(remap[k]);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------------------------------------
// Textured props (tools/props/*.py): ONE material per prop with an albedo atlas whose alpha is the per-instance paint
// mask (car / scooter body), plus an ORM map (R = baked AO, G = roughness, B = metalness).
// ---------------------------------------------------------------------------------------------
function makeTexturedMaterial(src: THREE.MeshStandardMaterial, tinted: boolean, moving = '', lamps = ''): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: src.map, roughnessMap: src.roughnessMap, metalnessMap: src.metalnessMap, aoMap: src.aoMap, normalMap: src.normalMap,
    roughness: 1, metalness: 1, aoMapIntensity: 1,
  });
  m.name = `prop_tex:${src.name}`;
  if (src.normalMap) m.normalScale.copy(src.normalScale);
  if (m.map) m.map.anisotropy = Math.max(m.map.anisotropy, 4);
  if (tinted) {
    // instance colour multiplies only where the albedo alpha (paint mask) is set
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <color_fragment>',
        'float paintK = 0.0;\n#if defined( USE_COLOR )\n\tdiffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, sampledDiffuseColor.a );\n\tpaintK = smoothstep( 0.05, 0.3, sampledDiffuseColor.a );\n#endif\n\tdiffuseColor.a = 1.0;',
      ).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  // enamel under clear varnish mirrors more than bare plastic does
  material.specularColor *= 1.0 + 1.1 * paintK; material.specularColorBlended *= 1.0 + 1.1 * paintK;`);
      if (moving) movingVertex(sh, moving);
      if (lamps) lampShader(sh, lamps, 'sampledDiffuseColor.a');
      mirrorAround(sh, 'paintK * 1.4');
      injectWorldLighting(sh);
    };
    m.customProgramCacheKey = () => `prop_tex_tint_v9_${!!moving}_${!!lamps}`;
  } else {
    const enamel = /bus|rickshaw|car_|bike/.test(src.name); // smooth paint mirrors, everything else shows its grain
    m.onBeforeCompile = (sh) => { if (lamps) lampShader(sh, lamps, '0.0'); if (enamel) mirrorAround(sh, 'smoothstep( 0.5, 0.25, roughnessFactor ) * 1.2'); else closeDetail(sh); injectWorldLighting(sh); };
    m.customProgramCacheKey = () => `prop_tex_v5_${enamel}_${!!lamps}`;
  }
  return m;
}

/**
 * Fire-gutted version of a vehicle material: matt grey-black all over, the steel bare and rusting where it got hottest
 * (middle of the roof, bonnet and door skins), a little pale ash on what faces up. Soft transitions, no spots.
 */
function burntMaterial(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: src.map, aoMap: src.aoMap, normalMap: src.normalMap, roughness: 0.96, metalness: 0 });
  m.name = `${src.name}:burnt`;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBurn, vBurnN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBurn = position; vBurnN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vBurn, vBurnN;
float bh( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
float bn( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( bh( i ), bh( i + vec3( 1, 0, 0 ) ), f.x ), mix( bh( i + vec3( 0, 1, 0 ) ), bh( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( bh( i + vec3( 0, 0, 1 ) ), bh( i + vec3( 1, 0, 1 ) ), f.x ), mix( bh( i + vec3( 0, 1, 1 ) ), bh( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
      .replace('#include <color_fragment>', `
  vec3 bN = normalize( vBurnN );
  float bCloud = bn( vBurn * 1.3 + 3.0 ) * 0.55 + bn( vBurn * 3.1 ) * 0.27 + bn( vBurn * 8.0 ) * 0.18;
  float bGrain = bn( vBurn * 37.0 ) * 0.6 + bn( vBurn * 90.0 ) * 0.4;
  float bPaint = smoothstep( 0.10, 0.30, dot( diffuseColor.rgb, vec3( 0.33 ) ) );
  float bUp = smoothstep( 0.55, 0.9, bN.y ) * smoothstep( 0.95, 0.35, abs( vBurn.x ) );
  float bSide = smoothstep( 0.6, 0.9, abs( bN.x ) ) * smoothstep( 0.30, 0.52, vBurn.y ) * smoothstep( 0.98, 0.74, vBurn.y );
  float bRust = bPaint * smoothstep( 0.24, 0.86, max( bUp, bSide * 0.8 ) * 0.58 + ( bCloud - 0.5 ) * 1.2 );
  vec3 bSoot = mix( vec3( 0.022, 0.021, 0.021 ), vec3( 0.066, 0.063, 0.061 ), bCloud ) * ( 0.7 + 0.6 * bGrain );
  vec3 bOxide = mix( vec3( 0.075, 0.044, 0.031 ), vec3( 0.165, 0.088, 0.054 ), bn( vBurn * 6.0 + 11.0 ) ) * ( 0.65 + 0.7 * bGrain );
  vec3 bAsh = vec3( 0.21, 0.205, 0.20 ) * ( 0.7 + 0.6 * bGrain );
  vec3 burnt = mix( bSoot, bOxide, bRust * 0.88 );
  burnt = mix( burnt, bAsh, smoothstep( 0.4, 0.9, bN.y ) * smoothstep( 0.52, 0.72, bn( vBurn * 2.1 + 23.0 ) ) * 0.55 );
  diffuseColor = vec4( burnt * ( 0.6 + 0.4 * bPaint ), 1.0 );`);
    injectWorldLighting(sh);
  };
  m.customProgramCacheKey = () => 'prop_burnt_v2';
  return m;
}

/** Merge textured primitives into one geometry (position / normal / uv). */
function mergeTextured(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), st = geos.some((g) => g.attributes._st) ? new Float32Array(nv) : null;
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const g of geos) {
    const S = g.attributes._st as THREE.BufferAttribute | undefined;
    if (st && S) for (let i = 0; i < S.count; i++) st[vo + i] = S.getX(i);
    const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute | undefined, U = g.attributes.uv as THREE.BufferAttribute | undefined;
    for (let i = 0; i < P.count; i++) {
      const o = (vo + i) * 3;
      pos[o] = P.getX(i); pos[o + 1] = P.getY(i); pos[o + 2] = P.getZ(i);
      if (N) { nrm[o] = N.getX(i); nrm[o + 1] = N.getY(i); nrm[o + 2] = N.getZ(i); } else nrm[o + 1] = 1;
      if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo;
    else for (let i = 0; i < P.count; i++) idx[io++] = vo + i;
    vo += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (st) out.setAttribute('aSt', new THREE.BufferAttribute(st, 1)); // parts that turn (vehicleParts.ts)
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// ---------------------------------------------------------------------------------------------
// Prototypes (one per prop type)
// ---------------------------------------------------------------------------------------------
interface Part { name: string; geo: THREE.BufferGeometry; mat: THREE.Material; tinted: boolean }
interface Proto {
  name: string;
  parts: Part[];
  hull: Float32Array; // all vertex positions (for resting tilted props on the ground)
  box: THREE.Box3;
  shadow: 0 | 1 | 2; // 0 never, 1 only on high-res shadow maps, 2 always
  lodParts: Part[] | null; // low-poly version for distant instances (`<name>_lod.glb`, or a flat material subset)
  midParts?: Part[]; // simplified version for 10-40 m (`<name>_mid.glb`), same materials
}

interface LoadOpts {
  tint?: string | true; // flat GLBs: material recoloured per instance; textured GLBs: use the albedo-alpha paint mask
  palette?: Record<string, number>; // flat GLBs: material name → replacement base colour (sRGB hex)
  keep?: (mat: string, cx: number, cy: number, cz: number) => boolean;
  /** Mesh names to leave out (workbench tiers of the weapons). */
  skip?: RegExp;
  recentre?: boolean;
  shadow?: 0 | 1 | 2;
  far?: string[]; // flat GLBs: materials kept in the distant low-poly LOD
  lod?: string; // textured GLBs: URL of the `_lod.glb`
  mid?: string; // URL of the `_mid.glb`: geometry only, drawn with the full model's materials
  like?: string; // geometry-only GLB that wears the textures of this prop type
}

interface Collected { flat: FlatSrc[]; glass: THREE.BufferGeometry[]; tex: Map<THREE.Texture, { mat: THREE.MeshStandardMaterial; geos: THREE.BufferGeometry[] }> }

/** Copy with float positions and normals: baking a transform into quantised (16 bit, ±1) ones would clamp them to a cube. */
function floatGeo(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone();
  for (const k of ['position', 'normal']) {
    const a = g.attributes[k] as THREE.BufferAttribute | undefined;
    if (!a || a.array instanceof Float32Array) continue;
    const f = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
    g.setAttribute(k, new THREE.BufferAttribute(f, 3));
  }
  return g;
}

async function collectGltf(assets: Assets, url: string, o: LoadOpts): Promise<Collected | null> {
  const gltf = await assets.gltf(url);
  if (!gltf) return null;
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const flat: FlatSrc[] = [], glass: THREE.BufferGeometry[] = [];
  const tex: Collected['tex'] = new Map();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || o.skip?.test(mesh.name)) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    let geo: THREE.BufferGeometry | null = floatGeo(mesh.geometry);
    geo.applyMatrix4(mesh.matrixWorld); // bake the node transform
    if (o.keep) geo = filterTris(geo, (x, y, z) => o.keep!(mat.name, x, y, z));
    if (!geo) return;
    if (isGlass(mat) || mesh.name.endsWith('_glass')) { glass.push(geo); return; }
    if (mat.map || (o.like && geo.attributes.uv)) {
      const key = mat.map as THREE.Texture, e = tex.get(key) ?? { mat, geos: [] };
      e.geos.push(geo);
      tex.set(key, e);
      return;
    }
    const tint = typeof o.tint === 'string' && mat.name === o.tint;
    const color = safeColor(tint ? new THREE.Color(1, 1, 1) : o.palette?.[mat.name] !== undefined ? new THREE.Color(o.palette[mat.name]) : mat.color.clone());
    let emit = 0;
    const e = mat.emissive;
    if (e && Math.max(e.r, e.g, e.b) > 0) emit = (mat.emissiveIntensity ?? 1) * Math.max(e.r, e.g, e.b) / Math.max(1e-3, Math.max(color.r, color.g, color.b));
    flat.push({ geo, color, pbr: [mat.roughness ?? 0.8, mat.metalness ?? 0, emit, tint ? 1 : 0], mat: mat.name });
  });
  return flat.length || tex.size ? { flat, glass, tex } : null;
}

function partsOf(c: Collected, o: LoadOpts, flatMat: THREE.Material, name = ''): Part[] {
  const parts: Part[] = [];
  if (c.flat.length) parts.push({ name: 'flat', geo: mergeFlat(c.flat), mat: flatMat, tinted: o.tint !== undefined });
  for (const { mat, geos } of c.tex.values()) {
    const tinted = o.tint !== undefined;
    const geo = mergeTextured(geos);
    parts.push({ name: 'tex', geo, mat: makeTexturedMaterial(mat, tinted, geo.attributes.aSt && MOVING[name] ? name : '', lampsOf(name) ? name : ''), tinted });
  }
  if (c.glass.length) parts.push({ name: 'glass', geo: mergeTextured(c.glass), mat: vehicleGlass(!!MOVING[name]), tinted: false });
  return parts;
}

async function loadProto(assets: Assets, url: string, name: string, flatMat: THREE.Material, o: LoadOpts = {}): Promise<Proto | null> {
  const [c, cl, cm] = await Promise.all([collectGltf(assets, url, o), o.lod ? collectGltf(assets, o.lod, { ...o, keep: undefined }) : null, o.mid ? collectGltf(assets, o.mid, { ...o, like: name }) : null]);
  if (!c) return null;
  const geos = [...c.flat.map((f) => f.geo), ...[...c.tex.values()].flatMap((t) => t.geos)];
  if (o.recentre) {
    const b = new THREE.Box3();
    for (const g of geos) { g.computeBoundingBox(); b.union(g.boundingBox!); }
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    const lodGeos = cl ? [...cl.flat.map((f) => f.geo), ...[...cl.tex.values()].flatMap((t) => t.geos)] : [];
    for (const g of [...geos, ...lodGeos]) g.translate(-cx, -b.min.y, -cz);
  }
  const parts = partsOf(c, o, flatMat, name);
  let nv = 0;
  for (const g of geos) nv += g.attributes.position.count;
  const hull = new Float32Array(nv * 3);
  let k = 0;
  const box = new THREE.Box3();
  for (const g of geos) {
    const P = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < P.count; i++) { hull[k++] = P.getX(i); hull[k++] = P.getY(i); hull[k++] = P.getZ(i); }
    g.computeBoundingBox();
    box.union(g.boundingBox!);
  }
  let lodParts: Part[] | null = cl ? partsOf(cl, o, flatMat) : null;
  if (!lodParts && o.far) {
    const farSrc = c.flat.filter((f) => o.far!.includes(f.mat ?? ''));
    if (farSrc.length) lodParts = [{ name: 'flat', geo: mergeFlat(farSrc), mat: flatMat, tinted: o.tint !== undefined }];
  }
  const midGeo = cm && [...cm.tex.values()].flatMap((t) => t.geos);
  const midParts = midGeo?.length ? parts.map((p) => p.name === 'tex' ? { ...p, geo: mergeTextured(midGeo) } : p) : undefined;
  const pl = platesFor(name); // before the far version, which keeps the baked number
  if (pl) for (const q of [parts, midParts]) q?.push({ name: 'plates', ...pl, tinted: false });
  return { name, parts, hull, box, shadow: o.shadow ?? 2, lodParts, midParts };
}

// ---------------------------------------------------------------------------------------------
// Per-instance LOD instancing
// ---------------------------------------------------------------------------------------------
/** One LOD band: instances whose distance to the camera is ≤ maxDist (and > the previous band's) draw with `parts`. */
export interface LodLevel { parts: Part[]; maxDist: number; shadow: boolean; cull: boolean }

/** Bands for a proto: full model (shadowed / unshadowed), the `_mid` one if it has one, from lodDist the low-poly model, nothing past drawDist. */
function lodLevels(p: Proto, shadowDist: number, drawDist: number, lodDist: number): LodLevel[] {
  const out: LodLevel[] = [];
  const lod = p.lodParts ? Math.min(lodDist, drawDist) : drawDist;
  const mid = p.midParts ? Math.min(MID_DIST[p.name] ?? lod, lod) : lod, near = p.midParts ?? p.parts;
  if (mid < lod) out.push({ parts: p.parts, maxDist: mid, shadow: shadowDist > 0, cull: !shadowDist });
  if (shadowDist > 0) out.push({ parts: near, maxDist: Math.min(shadowDist, lod), shadow: true, cull: false });
  if (lod > shadowDist) out.push({ parts: near, maxDist: lod, shadow: false, cull: true });
  if (p.lodParts && drawDist > lod) {
    if (shadowDist > lod) out.push({ parts: p.lodParts, maxDist: shadowDist, shadow: true, cull: false });
    out.push({ parts: p.lodParts, maxDist: drawDist, shadow: false, cull: true });
  }
  return out;
}

let lodCamera: THREE.Camera | null = null;
const _frustum = new THREE.Frustum(), _pm = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _cv = new THREE.Vector3(), _cq = new THREE.Quaternion(), _sp = new THREE.Sphere();

/**
 * Instanced prop with per-instance LOD. Every instance is re-sorted into its distance band whenever the camera moves
 * (≥ 0.5 m or ≥ ~2°), so a row of scooters switches model bike by bike instead of chunk by chunk. Bands that don't
 * cast shadows are also frustum-culled per instance; shadow-casting bands keep off-screen instances so their shadows
 * don't pop. Cost: one InstancedMesh (draw call) per band and part, O(instances) CPU per camera move.
 * The update runs in updateMatrixWorld (before three.js uploads buffers), using the camera captured from the
 * previous frame's render, so no game-loop hook is needed.
 *
 *     const ip = new InstancedProp('bikes', levels, box, true); ip.addInstance(matrix, color); ...; ip.build(); scene.add(ip);
 */
export class InstancedProp extends THREE.Group {
  private mats: number[] = [];
  private cols: number[] = [];
  private sts: number[] = []; // steering and lid angle per instance (vehicleParts.ts, MOVING)
  private lit: number[] = []; // lamps per instance (vehicleParts.ts, lampCode)
  private matArr = new Float32Array(0);
  private colArr = new Float32Array(0);
  private cx: number[] = []; private cy: number[] = []; private cz: number[] = []; private cr: number[] = [];
  private bands: { def: LodLevel; meshes: THREE.InstancedMesh[] }[] = [];
  private built = false;
  private hidden = new Set<number>();
  private last = new Float64Array([NaN, 0, 0, 0, 0, 0, 0]);
  private bc = new THREE.Vector3();
  private br = 1;
  drawCalls = 0;

  constructor(name: string, private levels: LodLevel[], private box: THREE.Box3, private tinted: boolean) {
    super();
    this.name = name;
    box.getCenter(this.bc);
    this.br = Math.max(0.05, box.getSize(new THREE.Vector3()).length() / 2);
  }

  get instanceCount(): number { return this.cx.length; }

  addInstance(m: THREE.Matrix4, color?: THREE.Color | null, st?: readonly [number, number], lit = 0): void {
    const e = m.elements;
    this.lit.push(lit);
    for (let i = 0; i < 16; i++) this.mats.push(e[i]);
    const c = color ?? null;
    this.cols.push(c ? c.r : 1, c ? c.g : 1, c ? c.b : 1);
    this.sts.push(st ? st[0] : 0, st ? st[1] : 0);
    _cv.copy(this.bc).applyMatrix4(m);
    const s = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    this.cx.push(_cv.x); this.cy.push(_cv.y); this.cz.push(_cv.z); this.cr.push(this.br * s);
  }

  /**
   * Lift every instance by f(x, z) (the campus terrain, src/world/terrain.ts) and lean it to the slope under its
   * footprint; the bands rebuild from these matrices.
   */
  applyTerrain(lift: (x: number, z: number, y?: number) => number): void {
    const upright = /lamp|globe|metro|:w_/.test(this.name), half = _cv.clone().subVectors(this.box.max, this.box.min).multiplyScalar(0.36);
    const M = new THREE.Matrix4(), R = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
    for (let i = 0; i < this.cx.length; i++) {
      const o = i * 16, a = this.mats, x = a[o + 12], z = a[o + 14], f = (p: number, q: number) => lift(p, q, a[o + 13]), c = f(x, z);
      let dy = c;
      if (!upright) {
        // height differences along the two horizontal extents of the thing (steps and walls next to it do not count)
        n.set(0, 1, 0);
        for (const [e, h] of [[8, half.z], [0, half.x]] as const) {
          const l = Math.hypot(a[o + e], a[o + e + 2]);
          if (l < 0.3) continue; // stands on end
          const ux = a[o + e] / l, uz = a[o + e + 2] / l, p = f(x + ux * h, z + uz * h), m = f(x - ux * h, z - uz * h);
          const g = Math.abs(p - c) > 0.25 * h || Math.abs(m - c) > 0.25 * h ? 0 : (p - m) / (2 * h);
          n.x -= g * ux; n.z -= g * uz;
          if (g && e === 8) dy = Math.max((p + m) / 2, c - 0.02);
        }
        if (n.x || n.z) {
          M.fromArray(a, o); M.elements[12] = M.elements[13] = M.elements[14] = 0;
          M.premultiply(R.makeRotationFromQuaternion(q.setFromUnitVectors(up, n.normalize())));
          for (let k = 0; k < 12; k++) { a[o + k] = M.elements[k]; if (this.matArr.length) this.matArr[o + k] = M.elements[k]; }
        }
      }
      if (!dy) continue;
      a[o + 13] += dy;
      if (this.matArr.length) this.matArr[o + 13] += dy;
      this.cy[i] += dy;
    }
    this.last[0] = NaN;
    if (this.built) this.refresh(null, true);
  }

  /** Move, repaint or hide one of them after build(); drawn with the next frame. */
  setInstance(i: number, o: { m?: THREE.Matrix4; color?: readonly number[]; st?: readonly [number, number]; lit?: number; hide?: boolean }): void {
    if (o.hide !== undefined) { if (o.hide) this.hidden.add(i); else this.hidden.delete(i); }
    if (o.m) { const e = o.m.elements; this.matArr.set(e, i * 16); _cv.copy(this.bc).applyMatrix4(o.m); this.cx[i] = _cv.x; this.cy[i] = _cv.y; this.cz[i] = _cv.z; }
    if (o.color) this.colArr.set(o.color, i * 3);
    if (o.st) { this.sts[i * 2] = o.st[0]; this.sts[i * 2 + 1] = o.st[1]; }
    if (o.lit !== undefined) this.lit[i] = o.lit;
    this.last[0] = NaN;
  }
  matrixOf(i: number, out: THREE.Matrix4): THREE.Matrix4 { return out.fromArray(this.matArr, i * 16); }
  get count(): number { return this.matArr.length / 16; }

  /** World positions (instance origins) — debugging. */
  positions(): number[][] {
    const out: number[][] = [];
    for (let i = 0; i < this.cx.length; i++) out.push([+this.mats[i * 16 + 12].toFixed(1), +this.mats[i * 16 + 13].toFixed(2), +this.mats[i * 16 + 14].toFixed(1)]);
    return out;
  }

  build(): this {
    const n = this.cx.length;
    if (!n) return this;
    this.matArr = new Float32Array(this.mats);
    this.colArr = new Float32Array(this.cols);
    this.levels.forEach((def, li) => {
      const meshes = def.parts.map((p) => {
        let geo = p.geo;
        const turns = !!geo.attributes.aSt, lamps = p.name === 'tex' && !!lampsOf(this.name.replace('prop:', ''));
        if (turns || lamps) { // parts that turn, lamps: same buffers, own per-instance angles and states
          geo = new THREE.BufferGeometry();
          for (const [k, a] of Object.entries(p.geo.attributes)) geo.setAttribute(k, a);
          geo.setIndex(p.geo.index); geo.boundingBox = p.geo.boundingBox; geo.boundingSphere = p.geo.boundingSphere;
          if (turns) geo.setAttribute('iSt', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
          if (lamps) geo.setAttribute('iLamp', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
        }
        const im = new THREE.InstancedMesh(geo, p.mat, n);
        if (turns) im.customDepthMaterial = movingDepth(this.name.replace('prop:', ''));
        im.count = 0;
        im.castShadow = def.shadow && p.name !== 'glass' && p.name !== 'plates';
        if (p.name === 'glass') im.renderOrder = 1;
        im.receiveShadow = true;
        im.matrixAutoUpdate = false;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (this.tinted && p.tinted) {
          im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
          im.instanceColor.setUsage(THREE.DynamicDrawUsage);
        }
        im.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
        im.name = `${this.name}:L${li}:${p.name}`;
        super.add(im);
        return im;
      });
      this.bands.push({ def, meshes });
    });
    this.drawCalls = this.bands.reduce((a, b) => a + b.meshes.length, 0);
    // camera capture: a no-draw hook object in the render list
    const hook = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hook.geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    hook.geometry.setDrawRange(0, 0);
    hook.frustumCulled = false;
    hook.name = `${this.name}:lodhook`;
    hook.onBeforeRender = (_r, _s, cam) => { if ((cam as THREE.PerspectiveCamera).isPerspectiveCamera) lodCamera = cam; };
    super.add(hook);
    this.built = true;
    this.refresh(null);
    return this;
  }

  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    if (this.built) this.refresh(lodCamera);
  }

  /** Re-sort instances into bands for this camera (null = everything in the cheapest band, unculled). */
  refresh(cam: THREE.Camera | null, force = false): void {
    let px = 0, py = 0, pz = 0;
    if (cam) {
      cam.updateMatrixWorld();
      _cv.setFromMatrixPosition(cam.matrixWorld);
      cam.getWorldQuaternion(_cq);
      const L = this.last;
      const moved = Number.isNaN(L[0]) || (_cv.x - L[0]) ** 2 + (_cv.y - L[1]) ** 2 + (_cv.z - L[2]) ** 2 > 0.25;
      const turned = Math.abs(_cq.x * L[3] + _cq.y * L[4] + _cq.z * L[5] + _cq.w * L[6]) < 0.99985;
      if (!force && !moved && !turned) return;
      L[0] = _cv.x; L[1] = _cv.y; L[2] = _cv.z; L[3] = _cq.x; L[4] = _cq.y; L[5] = _cq.z; L[6] = _cq.w;
      // camera in this object's space (instances are stored relative to it)
      _inv.copy(this.matrixWorld).invert();
      _cv.applyMatrix4(_inv);
      px = _cv.x; py = _cv.y; pz = _cv.z;
      _pm.multiplyMatrices((cam as THREE.PerspectiveCamera).projectionMatrix, cam.matrixWorldInverse).multiply(this.matrixWorld);
      _frustum.setFromProjectionMatrix(_pm);
    }
    const nb = this.bands.length;
    const counts = new Array<number>(nb).fill(0);
    const mins = Array.from({ length: nb }, () => [Infinity, Infinity, Infinity]);
    const maxs = Array.from({ length: nb }, () => [-Infinity, -Infinity, -Infinity]);
    for (let i = 0; i < this.cx.length; i++) {
      if (this.hidden.size && this.hidden.has(i)) continue;
      let band = nb - 1;
      if (cam) {
        const d = Math.hypot(this.cx[i] - px, (this.cy[i] - py) * 0.5, this.cz[i] - pz) - this.cr[i] * 0.3;
        band = -1;
        for (let b = 0; b < nb; b++) if (d <= this.bands[b].def.maxDist) { band = b; break; }
        if (band < 0) continue;
        if (this.bands[band].def.cull) {
          _sp.center.set(this.cx[i], this.cy[i], this.cz[i]);
          _sp.radius = this.cr[i];
          if (!_frustum.intersectsSphere(_sp)) continue;
        }
      }
      const k = counts[band]++;
      for (const im of this.bands[band].meshes) {
        im.instanceMatrix.array.set(this.matArr.subarray(i * 16, i * 16 + 16), k * 16);
        if (im.instanceColor) im.instanceColor.array.set(this.colArr.subarray(i * 3, i * 3 + 3), k * 3);
        const st = im.geometry.attributes.iSt as THREE.InstancedBufferAttribute | undefined;
        if (st) st.setXY(k, this.sts[i * 2], this.sts[i * 2 + 1]);
        im.geometry.attributes.iLamp?.setX(k, this.lit[i]);
      }
      const mn = mins[band], mx = maxs[band], r = this.cr[i];
      mn[0] = Math.min(mn[0], this.cx[i] - r); mn[1] = Math.min(mn[1], this.cy[i] - r); mn[2] = Math.min(mn[2], this.cz[i] - r);
      mx[0] = Math.max(mx[0], this.cx[i] + r); mx[1] = Math.max(mx[1], this.cy[i] + r); mx[2] = Math.max(mx[2], this.cz[i] + r);
    }
    this.bands.forEach((b, bi) => {
      const n = counts[bi];
      for (const im of b.meshes) {
        // never touch .visible here: N8AO saves/restores visibility around its own scene renders, which also run this
        // update; an empty band is parked out of every frustum instead
        im.count = n;
        if (!n) { im.boundingSphere!.center.set(0, -1e6, 0); im.boundingSphere!.radius = 0; continue; }
        im.instanceMatrix.clearUpdateRanges();
        im.instanceMatrix.addUpdateRange(0, n * 16);
        im.instanceMatrix.needsUpdate = true;
        if (im.geometry.attributes.iSt) im.geometry.attributes.iSt.needsUpdate = true;
        if (im.geometry.attributes.iLamp) im.geometry.attributes.iLamp.needsUpdate = true;
        if (im.instanceColor) {
          im.instanceColor.clearUpdateRanges();
          im.instanceColor.addUpdateRange(0, n * 3);
          im.instanceColor.needsUpdate = true;
        }
        const mn = mins[bi], mx = maxs[bi];
        im.boundingSphere!.center.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
        im.boundingSphere!.radius = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2;
      }
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Procedural geometry builder (station furniture, pit, notice boards) — emits color + pbr attributes.
// ---------------------------------------------------------------------------------------------
class VBuilder {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; pbr: number[] = []; uv: number[] = []; idx: number[] = [];
  private c = new THREE.Color(1, 1, 1);
  private p: PBR4 = [0.8, 0, 0, 0];
  private xf: THREE.Matrix4 | null = null;
  private nm = new THREE.Matrix3();
  private v = new THREE.Vector3();
  private n = new THREE.Vector3();

  set(color: THREE.ColorRepresentation, rough = 0.8, metal = 0, emit = 0): this { safeColor(this.c.set(color)); this.p = [rough, metal, emit, 0]; return this; }
  transform(m: THREE.Matrix4 | null): this { this.xf = m; if (m) this.nm.getNormalMatrix(m); return this; }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, w = 0): number {
    this.v.set(x, y, z); this.n.set(nx, ny, nz);
    if (this.xf) { this.v.applyMatrix4(this.xf); this.n.applyMatrix3(this.nm).normalize(); }
    this.pos.push(this.v.x, this.v.y, this.v.z);
    this.nrm.push(this.n.x, this.n.y, this.n.z);
    this.col.push(this.c.r, this.c.g, this.c.b);
    this.pbr.push(...this.p);
    this.uv.push(u, w);
    return this.pos.length / 3 - 1;
  }

  /** Box centred at (cx,cy,cz) with size (sx,sy,sz), rotated `yaw` about Y. Optional face UV rect for +Z face. */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, yaw = 0, uvFront?: [number, number, number, number]): void {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const F: [number, number, number, [number, number, number][]][] = [
      [1, 0, 0, [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]],
      [-1, 0, 0, [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]],
      [0, 1, 0, [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]],
      [0, -1, 0, [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]],
      [0, 0, 1, [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]],
      [0, 0, -1, [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]],
    ];
    for (const [nx, ny, nz, vs] of F) {
      const front = nz === 1 && uvFront;
      const ids = vs.map(([x, y, z], i) => {
        const u = front ? (i === 1 || i === 2 ? uvFront![2] : uvFront![0]) : 0.001;
        const w = front ? (i >= 2 ? uvFront![3] : uvFront![1]) : 0.001;
        return this.vert(cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs, nx * cs + nz * sn, ny, -nx * sn + nz * cs, u, w);
      });
      this.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    }
  }

  cyl(cx: number, y0: number, cz: number, r: number, h: number, seg = 10): void {
    const base = this.pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      this.vert(cx + x * r, y0, cz + z * r, x, 0, z);
      this.vert(cx + x * r, y0 + h, cz + z * r, x, 0, z);
    }
    for (let i = 0; i < seg; i++) { const a = base + i * 2; this.idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }

  /** Lumpy mound (dug soil): rings of a smooth height field with a slumped foot. */
  mound(cx: number, cz: number, r: number, h: number, seed: number, seg = 28): void {
    const R = rng(seed), p = [R() * 6.283, R() * 6.283, R() * 6.283], T = [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1, 1.15];
    const rim = (a: number) => r * (1 + 0.1 * Math.sin(2 * a + p[0]) + 0.07 * Math.sin(3 * a + p[1]) + 0.04 * Math.sin(7 * a + p[2]));
    const H = (x: number, z: number) => {
      const d = Math.hypot(x, z), v = 1.06 - Math.sqrt(d * d + 0.02 * r * r) / rim(Math.atan2(z, x));
      return h * Math.max(0, 0.12 * Math.log(1 + Math.exp(v / 0.12)) - 0.02) + 0.03 * Math.sin(x * 4.1 + p[1]) * Math.sin(z * 4.7 + p[2]) * Math.min(1, Math.max(0, v * 4));
    };
    const id: number[][] = [], e = 0.06 * r;
    T.forEach((t, q) => {
      id.push([]);
      for (let i = 0; i < (q ? seg : 1); i++) {
        const a = (i / seg) * Math.PI * 2, k = rim(a) * t, x = Math.cos(a) * k, z = Math.sin(a) * k;
        const nx = (H(x - e, z) - H(x + e, z)) / (2 * e), nz = (H(x, z - e) - H(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
        id[q].push(this.vert(cx + x, q === T.length - 1 ? 0.02 : 0.02 + H(x, z), cz + z, nx / l, 1 / l, nz / l));
      }
    });
    for (let q = 1; q < T.length; q++) for (let i = 0; i < seg; i++) {
      const m = (i + 1) % seg, A = id[q - 1], B = id[q];
      if (q === 1) this.idx.push(A[0], B[m], B[i]); else this.idx.push(A[i], B[m], B[i], A[i], A[m], B[m]);
    }
  }

  /** Flat horizontal quad (decal-ish patch). */
  patch(cx: number, cz: number, sx: number, sz: number, yaw: number, y: number): void {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const ids = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as V2[]).map(([a, b]) => {
      const x = (a * sx) / 2, z = (b * sz) / 2;
      return this.vert(cx + x * cs + z * sn, y, cz - x * sn + z * cs, 0, 1, 0);
    });
    this.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }

  get empty(): boolean { return this.idx.length === 0; }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('pbr', new THREE.Float32BufferAttribute(this.pbr, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

function noticeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const g = c.getContext('2d')!;
  const R = rng(1234);
  g.fillStyle = '#9a7a52'; g.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${60 + R() * 60},${40 + R() * 40},20,${0.15 + R() * 0.2})`; g.fillRect(R() * 512, R() * 384, 2, 2); }
  g.fillStyle = '#1d2f6f'; g.fillRect(0, 0, 512, 54);
  g.fillStyle = '#f4f1e8'; g.font = '700 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NOTICE BOARD', 256, 28);
  const papers = ['#f7f4ea', '#fff6a8', '#d9ecff', '#ffd6d6', '#e2f5d8', '#f7f4ea'];
  for (let i = 0; i < 9; i++) {
    const w = 90 + R() * 60, h = 100 + R() * 70, x = 14 + (i % 4) * 124 + R() * 12, y = 66 + Math.floor(i / 4) * 150 + R() * 14;
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((R() - 0.5) * 0.12);
    g.fillStyle = papers[i % papers.length]; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = 'rgba(40,40,60,0.55)';
    for (let l = 0; l < 7; l++) g.fillRect(-w / 2 + 8, -h / 2 + 16 + l * 12, (w - 16) * (0.5 + R() * 0.5), 3);
    g.fillStyle = '#c0392b'; g.beginPath(); g.arc(0, -h / 2 + 6, 4, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // the evening it all went wrong
  g.save(); g.translate(380, 250); g.rotate(0.06);
  g.fillStyle = '#b3261e'; g.fillRect(-80, -52, 160, 104);
  g.fillStyle = '#fff'; g.font = '800 26px Arial, sans-serif'; g.fillText('EVACUATE', 0, -18);
  g.font = '600 15px Arial, sans-serif'; g.fillText('ASSEMBLE AT MAIN GATE', 0, 12); g.fillText('DO NOT ENTER B-BLOCK', 0, 34);
  g.restore();
  g.save(); g.translate(120, 300); g.rotate(-0.05);
  g.fillStyle = '#f7f4ea'; g.fillRect(-70, -50, 140, 100);
  g.fillStyle = '#111'; g.font = '800 22px Arial, sans-serif'; g.fillText('MISSING', 0, -26);
  g.fillStyle = '#888'; g.fillRect(-26, -12, 52, 44);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------------------------------------
// Small geometry helpers
// ---------------------------------------------------------------------------------------------
const yawTo = (dx: number, dz: number): number => Math.atan2(dx, dz);
/** local (lx, lz) in a frame at (x,z) rotated by yaw → world */
function local(x: number, z: number, yaw: number, lx: number, lz: number): V2 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}
function rectPoly(x: number, z: number, yaw: number, w: number, l: number): V2[] {
  return [local(x, z, yaw, -w / 2, -l / 2), local(x, z, yaw, w / 2, -l / 2), local(x, z, yaw, w / 2, l / 2), local(x, z, yaw, -w / 2, l / 2)];
}
function distToPoly(x: number, z: number, poly: V2[]): number {
  if (pointInPoly(x, z, poly)) return 0;
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    d = Math.min(d, distToSegment(x, z, a[0], a[1], b[0], b[1]));
  }
  return d;
}
function polyline(pts: V2[]): { at: (s: number) => { p: V2; d: V2 }; length: number } {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const length = L[L.length - 1];
  const at = (s: number) => {
    s = Math.max(0, Math.min(length, s));
    let i = 1;
    while (i < L.length - 1 && L[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const seg = L[i] - L[i - 1] || 1;
    const f = (s - L[i - 1]) / seg;
    const d: V2 = [(b[0] - a[0]) / seg, (b[1] - a[1]) / seg];
    return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] as V2, d };
  };
  return { at, length };
}

// ---------------------------------------------------------------------------------------------
// Placement
// ---------------------------------------------------------------------------------------------
interface Inst { m: THREE.Matrix4; x: number; z: number; color: THREE.Color | null; st?: [number, number]; lit?: number }
interface Foot { ox: number; oz: number; w: number; l: number; h: number; lift: number } // local footprint centre offset + size
interface Placed { x: number; z: number; yaw: number; cx: number; cz: number; w: number; l: number; h: number; y: number }
/** noClear: ignore gate throats + road corridors; laneOk: ignore only road corridors (gate throats still kept clear). */
interface FreeOpts { offRoad?: boolean; noClear?: boolean; laneOk?: boolean; noReserve?: boolean }
interface PlaceOpts extends FreeOpts {
  y?: number; pitch?: number; roll?: number; color?: THREE.ColorRepresentation; scale?: number;
  margin?: number; force?: boolean;
  /** vehicles: front wheel turned (radians, left +), engine lid up (radians), tyres gone flat on one side (1 left, -1 right) */
  steer?: number; lid?: number; flat?: number;
  /** vehicles: lamps somebody left on */
  lights?: Lights;
  solid?: { shape: 'rect' | 'circle' | 'seg'; surface: SurfaceKind; h?: number; pad?: number } | null;
}
interface Capsule { a: V2; b: V2; hw: number; minX: number; maxX: number; minZ: number; maxZ: number }

/** white, silver, maroon, dark blue, grey, then white, silver, brown-grey and black again: what the city's roads are really made of */
export const CAR_PAINT = [0xe9e9e6, 0xb9bdc2, 0x741618, 0x24385c, 0x5d6166, 0xe4e3dd, 0xa9adb1, 0x6f6459, 0x202226];
export const SCOOTER_PAINT = [0xe8e8e4, 0x17181b, 0x96201e, 0x25365a, 0x7d8288, 0x5b1a24, 0x3a3d41, 0xcfd0cc, 0x2f4a45];

/** canvas and paint of an auto, as the sun left them: multiplies the hood, less so the body */
const AUTO_FADE: [number, number, number][] = [[1, 1, 1], [1, 1.02, 1.5], [0.86, 0.83, 0.82], [1.02, 0.9, 0.7], [0.97, 0.97, 1.2], [0.8, 0.76, 0.72]];
/** half track and half wheelbase of what stands on wheels */
const WHEELS: Record<string, [number, number]> = { bike: [0, 0.62], car: [0.74, 1.2], car_open: [0.74, 1.2], car_burnt: [0.74, 1.2], auto: [0.56, 1.0], bus: [1.0, 2.9], bus_burnt: [1.0, 2.9], college_bus: [1.0, 2.9] };

class Dresser {
  group = new THREE.Group();
  anchors = new Map<string, THREE.Object3D>();
  private sets = new Map<string, Inst[]>();
  private occ = new StaticCollision(); // footprints of decor without collision (avoid prop-on-prop overlap)
  private reserved: { x: number; z: number; r: number }[] = [];
  private gateRects: V2[][] = [];
  private caps: Capsule[] = [];
  private spawnPts: V2[] = [];
  private staticSrc: FlatSrc[] = [];
  private boards = new VBuilder();
  private roadVehicles: { road: number; s: number; side: number }[] = [];
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  stats = { rejected: 0 };

  constructor(private protos: Map<string, Proto>, private col: StaticCollision, private flatMat: THREE.Material, private quality: QualityProfile) {
    this.group.name = 'props';
    this.buildClearZones();
  }

  // ------------------------------------------------------------------ clear zones / free tests
  private buildClearZones(): void {
    for (const g of GATES) {
      const f = gateFrame(g);
      const D = 6.5;
      this.gateRects.push([
        [g.a[0] - f.n[0] * D, g.a[1] - f.n[1] * D], [g.b[0] - f.n[0] * D, g.b[1] - f.n[1] * D],
        [g.b[0] + f.n[0] * D, g.b[1] + f.n[1] * D], [g.a[0] + f.n[0] * D, g.a[1] + f.n[1] * D],
      ]);
    }
    const addChain = (pts: V2[], hw: number) => {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        this.caps.push({ a, b, hw, minX: Math.min(a[0], b[0]) - hw, maxX: Math.max(a[0], b[0]) + hw, minZ: Math.min(a[1], b[1]) - hw, maxZ: Math.max(a[1], b[1]) + hw });
      }
    };
    for (const r of ROADS) {
      if (r.median) {
        const off = r.median / 2 + (r.width - r.median) / 4;
        const { left, right } = polylineToStrip(r.pts, off * 2);
        addChain(left, 1.0);
        addChain(right, 1.0);
      } else addChain(r.pts, Math.min(1.5, Math.max(0.5, r.width / 2 - 3.3)));
    }
    // ORR service roads keep a lane open
    for (const off of [ORR.serviceOffset, -ORR.serviceOffset]) addChain([orrPoint(-200, off), orrPoint(300, off)], 1.0);
    for (const z of SPAWN_ZONES) for (const p of z.pts) this.spawnPts.push(p);
  }

  inClear(x: number, z: number, r: number, roads = true): boolean {
    for (const rect of this.gateRects) if (distToPoly(x, z, rect) < r) return true;
    if (!roads) return false;
    for (const c of this.caps) {
      if (x + r < c.minX || x - r > c.maxX || z + r < c.minZ || z - r > c.maxZ) continue;
      if (distToSegment(x, z, c.a[0], c.a[1], c.b[0], c.b[1]) < c.hw + r) return true;
    }
    return false;
  }

  onRoad(x: number, z: number, r: number): boolean {
    for (const rd of ROADS) for (let i = 1; i < rd.pts.length; i++) {
      const a = rd.pts[i - 1], b = rd.pts[i];
      if (distToSegment(x, z, a[0], a[1], b[0], b[1]) < rd.width / 2 + r) return true;
    }
    return false;
  }

  free(x: number, z: number, r: number, o: FreeOpts = {}): boolean {
    if (this.col.blocked(x, z, r) || this.occ.blocked(x, z, r)) return false;
    if (!o.noReserve) for (const s of this.reserved) if ((x - s.x) ** 2 + (z - s.z) ** 2 < (s.r + r) ** 2) return false;
    for (const p of this.spawnPts) if ((x - p[0]) ** 2 + (z - p[1]) ** 2 < (3.5 + r) ** 2) return false;
    if (!o.noClear && this.inClear(x, z, r, !o.laneOk)) return false;
    if (o.offRoad && this.onRoad(x, z, r)) return false;
    return true;
  }

  /** Stadium test of an oriented w×l footprint centred at (x,z). */
  rectFree(x: number, z: number, yaw: number, w: number, l: number, margin: number, o: FreeOpts = {}): boolean {
    const long = Math.max(w, l), short = Math.min(w, l);
    const r = short / 2 + margin;
    const n = Math.max(1, Math.ceil((long - short) / (short * 0.7)) + 1);
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0 : (i / (n - 1) - 0.5) * (long - short);
      const [px, pz] = w >= l ? local(x, z, yaw, f, 0) : local(x, z, yaw, 0, f);
      if (!this.free(px, pz, r, o)) return false;
    }
    return true;
  }

  // ------------------------------------------------------------------ core add
  /** Footprint of a proto under a tilt (local frame, before yaw). */
  footprint(name: string, pitch = 0, roll = 0, scale = 1): Foot | null {
    const p = this.protos.get(name);
    if (!p) return null;
    if (!pitch && !roll) {
      const b = p.box;
      return { ox: ((b.min.x + b.max.x) / 2) * scale, oz: ((b.min.z + b.max.z) / 2) * scale, w: (b.max.x - b.min.x) * scale, l: (b.max.z - b.min.z) * scale, h: b.max.y * scale, lift: 0 };
    }
    this.e.set(pitch, 0, roll, 'YXZ');
    const m = new THREE.Matrix4().makeRotationFromEuler(this.e).elements;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const H = p.hull;
    for (let i = 0; i < H.length; i += 3) {
      const x = H[i], y = H[i + 1], z = H[i + 2];
      const X = m[0] * x + m[4] * y + m[8] * z, Y = m[1] * x + m[5] * y + m[9] * z, Z = m[2] * x + m[6] * y + m[10] * z;
      if (X < minX) minX = X; if (X > maxX) maxX = X;
      if (Y < minY) minY = Y; if (Y > maxY) maxY = Y;
      if (Z < minZ) minZ = Z; if (Z > maxZ) maxZ = Z;
    }
    return { ox: ((minX + maxX) / 2) * scale, oz: ((minZ + maxZ) / 2) * scale, w: (maxX - minX) * scale, l: (maxZ - minZ) * scale, h: (maxY - minY) * scale, lift: -minY * scale };
  }

  /**
   * Place a prop. Unless `force`, the footprint must be free. Registers collision per `solid`
   * (default: none) and decor footprints in the private occupancy map.
   */
  place(name: string, x: number, z: number, yaw: number, o: PlaceOpts = {}): Placed | null {
    const f = this.footprint(name, o.pitch, o.roll, o.scale);
    if (!f) return null;
    const [cx, cz] = local(x, z, yaw, f.ox, f.oz);
    if (!o.force && !this.rectFree(cx, cz, yaw, f.w, f.l, o.margin ?? 0.1, o)) { this.stats.rejected++; return null; }
    let y = (o.y ?? 0) + f.lift, pitch = o.pitch ?? 0, roll = o.roll ?? 0;
    const wheels = WHEELS[name], hash = (k: number) => Math.abs(Math.sin(x * 41.3 + z * 17.7 + k * 7.31) * 9301.7) % 1;
    let steer = (hash(2) - 0.5) * 0.9;
    const setName = this.variant(name, x, z), upright = wheels && !pitch && !roll;
    if (wheels && upright) { // each wheel stands on what is drawn under it
      const [hw, hl] = wheels, at = (lx: number, lz: number) => { const [px, pz] = local(x, z, yaw, lx, lz); return groundTop(px, pz); };
      if (o.y === undefined) {
        const a = at(0, hl), b = at(0, -hl), l = hw ? at(hw, 0) : 0, r = hw ? at(-hw, 0) : 0;
        y += (a + b) / 2; pitch = -Math.asin((a - b) / (2 * hl)); if (hw) roll = Math.asin((l - r) / (2 * hw));
      }
      // two-wheelers on the side stand lean to the left, the bar locked over; about a quarter stand up straight on the main stand
      const side = name === 'bike' && hash(3) > (setName === 'bike' ? 0.28 : 0.12);
      if (side) { roll -= setName === 'bike' ? 0.125 : 0.15; steer = 0.46 + hash(4) * 0.14; }
      else if (name === 'bike') steer = (hash(4) - 0.5) * 0.24;
      else if (name !== 'auto') steer = (hash(4) - 0.5) * (hash(5) < 0.7 ? 0.1 : 0.7);
      if (o.flat && hw) { const sink = 0.055; y -= sink / 2; roll -= Math.sign(o.flat) * Math.asin(sink / (2 * hw)); }
    }
    this.e.set(pitch, yaw, roll, 'YXZ');
    this.q.setFromEuler(this.e);
    const s = o.scale ?? 1;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.q, new THREE.Vector3(s, s, s));
    const list = this.sets.get(setName) ?? [];
    const faded = name === 'auto' && o.color === undefined ? AUTO_FADE[Math.floor(hash(1) * AUTO_FADE.length)] : null;
    list.push({ m, x, z, color: o.color !== undefined ? safeColor(new THREE.Color(o.color)) : faded && new THREE.Color(...faded), st: MOVING[setName] ? [o.steer ?? steer, o.lid ?? 0] : undefined, lit: lampCode(o.lights, hash(6)) });
    if (o.lights && upright) vehicleLight(setName, x, y, z, yaw, o.lights, hash(6));
    this.sets.set(setName, list);
    const P: Placed = { x, z, yaw, cx, cz, w: f.w, l: f.l, h: f.h + (o.y ?? 0), y };
    const sol = o.solid, p0 = this.col.prisms.length, c0 = this.col.cyls.length;
    if (name === 'auto' && !o.roll) AUTOS.push({ x: cx, y: liftY(cx, cz, y) + y + 1, z: cz });
    if (sol && (name === 'car' || name === 'car_open') && !o.pitch && !o.roll) CARS.push({ key: hotKey(x, z), x: cx, z: cz, y: liftY(cx, cz, y) + y, yaw, hw: f.w / 2, hl: f.l / 2, h: f.h });
    if (sol) {
      const h = sol.h ?? f.h, base = o.y ?? 0; // on an upper floor the shape starts at that floor
      const pad = sol.pad ?? 0;
      if (name === 'car_open') for (const [sd, deg] of CAR_DOORS) {
        const r = deg * DEG, w = 0.86;
        this.col.addSegment(local(x, z, yaw, sd * w, 0.735), local(x, z, yaw, sd * (w + 0.84 * Math.sin(r)), 0.735 - 0.84 * Math.cos(r)), 0.08, h, sol.surface, 'prop');
      }
      if (sol.shape === 'circle') this.col.addCircle(cx, cz, Math.max(f.w, f.l) / 2 + pad, h, sol.surface, 'prop', base);
      else if (sol.shape === 'rect') this.col.addPolygon(rectPoly(cx, cz, yaw, f.w + pad * 2, f.l + pad * 2), h, sol.surface, 'prop', base);
      else {
        const along = f.l >= f.w;
        const len = Math.max(f.w, f.l), th = Math.min(f.w, f.l) + pad * 2;
        const half = Math.max(0.01, len / 2 - th / 2);
        const a = along ? local(cx, cz, yaw, 0, -half) : local(cx, cz, yaw, -half, 0);
        const b = along ? local(cx, cz, yaw, 0, half) : local(cx, cz, yaw, half, 0);
        this.col.addSegment(a, b, th, h, sol.surface, 'prop', base);
      }
      if (KNOCK[setName] && !o.y) addTopple(this.col, p0, c0, KNOCK[setName].kg, setName, list.length - 1);
    } else {
      this.occ.addPolygon(rectPoly(cx, cz, yaw, f.w, f.l), Math.max(0.2, P.h), 'wood', 'decor');
    }
    return P;
  }

  /**
   * Visual variant of a placed prop (footprint and collision stay the base prop's): ~40 % of the parked scooters are
   * commuter motorcycles and ~40 % of the cars are sedans. Hashed from the position, so it is deterministic and
   * independent of placement order.
   */
  private variant(name: string, x: number, z: number): string {
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    if (name === 'bike' && h < 0.4 && this.protos.has('motorbike')) return 'motorbike';
    if (name === 'car' && h < 0.4 && this.protos.has('car_sedan')) return 'car_sedan';
    if (name === 'bin' && h < 0.45 && this.protos.has('bin_wet')) return 'bin_wet';
    return name;
  }

  addStatic(geo: THREE.BufferGeometry): void { this.staticSrc.push({ geo }); }

  // ------------------------------------------------------------------ finalize: instanced meshes
  finish(): void {
    const shadowsOn = this.quality.shadowMapSize > 0;
    const hiShadow = this.quality.shadowMapSize >= 4096;
    let calls = 0, instances = 0;
    const under = new Map<string, InstancedProp>();
    for (const [name, list] of this.sets) {
      const proto = this.protos.get(name);
      if (!proto || !list.length) continue;
      const [, shadowDist, dist] = CHUNK[name] ?? CHUNK_DEFAULT;
      const casts = shadowsOn && (proto.shadow === 2 || (proto.shadow === 1 && hiShadow)) && shadowDist > 0;
      const levels = lodLevels(proto, casts ? shadowDist : 0, dist, LOD_DIST[name] ?? Infinity);
      const ip = new InstancedProp(`prop:${name}`, levels, proto.box, proto.parts.some((p) => p.tinted));
      for (const it of list) ip.addInstance(it.m, it.color, it.st, it.lit);
      ip.build();
      if (KNOCK[name]) ROWS.set(name, { row: ip, shape: shapeOf(proto.parts.map((p) => ({ geo: p.geo, local: null }))) });
      this.group.add(ip);
      calls += ip.drawCalls;
      instances += list.length;
      const u = underOf(name);
      if (u) for (const it of list) {
        if (it.m.elements[5] < 0.97) continue; // lies on its side
        if (!under.has(u)) under.set(u, new InstancedProp(`under:${u}`, [{ parts: [{ name: 'under', geo: underShade(...UNDER[u]), mat: underShadeMaterial(), tinted: false }], maxDist: 110, shadow: false, cull: true }], proto.box, false));
        under.get(u)!.addInstance(it.m);
      }
    }
    for (const ip of under.values()) { this.group.add(ip.build()); calls++; }
    if (this.staticSrc.length) {
      const mesh = new THREE.Mesh(mergeFlat(this.staticSrc), this.flatMat);
      mesh.castShadow = shadowsOn; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'prop:static';
      this.group.add(mesh);
      calls++;
    }
    if (!this.boards.empty) {
      const mesh = new THREE.Mesh(this.boards.geometry(), new THREE.MeshStandardMaterial({ map: noticeTexture(), roughness: 0.85 }));
      mesh.castShadow = shadowsOn; mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'prop:noticeboards';
      this.group.add(mesh);
      calls++;
    }
    this.group.userData.stats = { meshes: calls, instances, rejected: this.stats.rejected, counts: Object.fromEntries([...this.sets].map(([k, v]) => [k, v.length])) };
  }

  // ==================================================================================================
  // Dressing passes
  // ==================================================================================================

  /**
   * Sandbag step stacks (layout STEP_STACKS): each tier is one flat collision box at its top bag layer, two bags deep,
   * so gate and wall tops are reached in ≤ 1.3 m climbs. Placed before the scatter passes, which then keep clear.
   */
  stepStacks(): void {
    const f = this.footprint('stackbags');
    if (!f) return;
    for (const st of STEP_STACKS) {
      const u: V2 = [-st.in[1], st.in[0]];
      const yaw = Math.atan2(-u[1], u[0]); // bag length (local X) along the wall
      st.layers.forEach((layers, k) => {
        const d0 = st.gap + k * 2 * f.l;
        for (let r = 0; r < 2; r++) for (let l = 0; l < layers; l++) {
          const d = d0 + f.l * (r + 0.5);
          this.place('stackbags', st.at[0] + st.in[0] * d, st.at[1] + st.in[1] * d, yaw + (((k * 7 + r * 3 + l) % 5) - 2) * 0.012, { force: true, y: l * 0.57 });
        }
        const dc = d0 + f.l;
        this.col.addPolygon(rectPoly(st.at[0] + st.in[0] * dc, st.at[1] + st.in[1] * dc, yaw, f.w, 2 * f.l), f.h + (layers - 1) * 0.57, 'ground', 'prop');
      });
    }
  }

  globe(): void {
    const [gx, gz] = GLOBE_POS;
    this.col.addCircle(gx, gz, 1.55, 3.4, 'metal', 'prop', GLOBE_Y); // (drawn by gjb/globe.ts)
    this.reserved.push({ x: gx, z: gz, r: 2.6 });
  }

  // ------------------------------------------------------------------ stations
  /**
   * Stations: STATIONS[].pos is where the player stands to interact; it is kept free (the nav grid cell stays open)
   * and the prop is set ~1.4 m behind it, front facing the player. The anchor sits above the prop.
   * A station with a floor height (StationDef.y: a storey, the MRD plinth, the parking deck) is fitted inside its own
   * storey: walls and furniture count only within head height of that floor, and the prop must stand on it.
   */
  stations(): void {
    const staticB = new VBuilder();
    const FOOT: Record<string, [number, number, number]> = { ammo: [1.95, 0.56, 1.4], health: [1.05, 0.8, 1.45], weapon: [1.42, 0.56, 1.45], repair: [1.25, 0.65, 1.4], grenade: [0.9, 0.56, 1.35] }; // w, depth, back
    for (const s of STATIONS) {
      let [x, z] = s.pos;
      const storey = s.y !== undefined;
      // floor in the flat-authored frame (applyTerrain lifts props, collision included, afterwards)
      const fy = storey ? s.y! - liftY(x, z, s.y) : 0;
      const blocked = storey ? (px: number, pz: number, r: number) => this.col.blockedBand(px, pz, r, fy + 0.1, fy + 1.9) : (px: number, pz: number, r: number) => this.col.blocked(px, pz, r);
      if (blocked(x, z, 0.4)) {
        const q = this.nudge(x, z, 0.45, blocked);
        if (q) {
          console.warn(`[props] station ${s.id} at (${x}, ${z}) is inside geometry; using (${q[0].toFixed(1)}, ${q[1].toFixed(1)})`);
          [x, z] = q;
        }
      }
      const yaw0 = s.face ?? this.faceAway(x, z, blocked);
      const [fw, fd, back0] = FOOT[s.kind] ?? FOOT.ammo;
      let px = x, pz = z, yaw = yaw0;
      let found = false;
      // behind the standing spot (as seen facing away from walls) first, then other directions; the prop always faces the spot
      search: for (const turn of [0, 0.5, -0.5, 1, -1, 1.57, -1.57, 2.2, -2.2, Math.PI]) {
        const yw = yaw0 + turn, fx = Math.sin(yw), fz = Math.cos(yw);
        for (const back of [back0, back0 - 0.15, back0 - 0.3]) {
          for (const side of [0, 0.6, -0.6]) {
            const cx = x - fx * back + fz * side, cz = z - fz * back - fx * side;
            const ok = storey ? this.storeyRectFree(cx, cz, yw, fw, fd, 0.05, fy) : this.rectFree(cx, cz, yw, fw, fd, 0.05, { noClear: true, noReserve: true });
            if (ok) { px = cx; pz = cz; yaw = yw; found = true; break search; }
          }
        }
      }
      if (!found) console.warn(`[props] station ${s.id}: no room behind the standing spot; prop placed on it`);
      let top = 1;
      if (s.kind === 'ammo') top = this.ammoStation(px, pz, yaw, fy);
      else if (s.kind === 'health') top = this.healthStation(px, pz, yaw, fy);
      else if (s.kind === 'weapon') top = this.weaponStation(s, px, pz, yaw, fy);
      else if (s.kind === 'grenade') top = this.grenadeStation(px, pz, yaw, fy);
      else top = this.repairStation(staticB, px, pz, yaw, fy);
      this.col.addPolygon(rectPoly(px, pz, yaw, fw, fd), s.kind === 'weapon' ? 2.0 : top + 0.05, (s.kind === 'weapon' && s.item === 'smg') || s.kind === 'ammo' || s.kind === 'grenade' ? 'wood' : 'metal', 'prop', fy);
      const anchor = new THREE.Object3D();
      anchor.name = `station:${s.id}`;
      anchor.position.set(px, fy + top + 0.45, pz);
      anchor.rotation.y = yaw;
      anchor.userData = { stationId: s.id, kind: s.kind, item: s.item ?? null, stand: [x, z] as V2 };
      anchor.updateMatrix();
      this.group.add(anchor);
      this.anchors.set(s.id, anchor);
      this.reserved.push({ x: px, z: pz, r: 1.2 }, { x, z, r: 1.1 });
    }
    if (!staticB.empty) this.addStatic(staticB.geometry());
  }

  private nudge(x: number, z: number, r: number, blocked = (px: number, pz: number, rr: number) => this.col.blocked(px, pz, rr)): V2 | null {
    for (let d = 0.3; d < 9; d += 0.3) {
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
        if (!blocked(px, pz, r)) return [px, pz];
      }
    }
    return null;
  }

  /**
   * rectFree for a footprint on a storey floor at fy: clear of every solid within head height of that floor (walls,
   * desks, benches, other stations) and standing on the floor, not over a stairwell or a drop.
   */
  private storeyRectFree(x: number, z: number, yaw: number, w: number, l: number, margin: number, fy: number): boolean {
    const long = Math.max(w, l), short = Math.min(w, l);
    const r = short / 2 + margin;
    const n = Math.max(1, Math.ceil((long - short) / (short * 0.7)) + 1);
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0 : (i / (n - 1) - 0.5) * (long - short);
      const [px, pz] = w >= l ? local(x, z, yaw, f, 0) : local(x, z, yaw, 0, f);
      if (this.col.blockedBand(px, pz, r, fy + 0.1, fy + 1.9)) return false;
    }
    for (const [sx, sz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0]] as V2[]) {
      const [px, pz] = local(x, z, yaw, sx * w, sz * l);
      if (Math.abs(this.col.groundAt(px, pz, fy + 0.3) - fy) > 0.15) return false;
    }
    return true;
  }

  /** Yaw that faces away from nearby walls, else toward the nearest road. */
  private faceAway(x: number, z: number, blocked = (px: number, pz: number, r: number) => this.col.blocked(px, pz, r)): number {
    let bx = 0, bz = 0;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
      for (const d of [1.0, 1.8, 2.8]) if (blocked(x + dx * d, z + dz * d, 0.15)) { bx += dx / d; bz += dz / d; }
    }
    if (Math.hypot(bx, bz) > 0.05) return yawTo(-bx, -bz);
    let best = Infinity, px = x, pz = z + 1;
    for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(qx - x, qz - z);
      if (d < best) { best = d; px = qx; pz = qz; }
    }
    return best < 40 && best > 0.3 ? yawTo(px - x, pz - z) : 0;
  }

  private ammoStation(x: number, z: number, yaw: number, fy = 0): number {
    const a = local(x, z, yaw, -0.47, 0.0);
    const c = local(x, z, yaw, 0.48, 0.02);
    this.place('ammo', a[0], a[1], yaw + 0.03, { force: true, y: fy });
    this.place('ammo', a[0] + 0.01, a[1] - 0.01, yaw - 0.1, { force: true, y: fy + 0.345 });
    this.place('ammo', c[0], c[1], yaw + 0.07, { force: true, y: fy });
    this.stationLantern(x, z, yaw, 0.62, -0.02, fy + 0.345);
    return 0.7;
  }

  /** The stations are lit after dark: somebody has kept them going. */
  private stationLantern(x: number, z: number, yaw: number, lx: number, lz: number, y: number): void {
    const p = local(x, z, yaw, lx, lz);
    stationAt('lantern', p[0], y, p[1], yaw + lx * 7);
    warmLight(p[0] + Math.sin(yaw) * 0.12, y + 0.28, p[1] + Math.cos(yaw) * 0.12, 2.6, 5, 0xffb469);
  }

  private healthStation(x: number, z: number, yaw: number, fy = 0): number {
    stationAt('medpost', x, fy, z, yaw);
    this.stationLantern(x, z, yaw, -0.36, 0.16, fy + 0.757);
    const k1 = local(x, z, yaw, -0.12, 0.05);
    this.place('medkit', k1[0], k1[1], yaw + 0.1, { force: true, y: fy + 0.767 });
    const k2 = local(x, z, yaw, 0.26, 0.08);
    this.place('medkit', k2[0], k2[1], yaw - 0.4, { force: true, y: fy + 0.767, pitch: -HALF_PI });
    return 1.9;
  }

  private weaponStation(s: StationDef, x: number, z: number, yaw: number, fy = 0): number {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, fy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    stationAt('armoury', x, fy, z, yaw, s.item === 'rifle' ? 0x6f7a4c : s.item === 'smg' ? 0xb7ad97 : 0x74879a);
    warmLight(x + Math.sin(yaw) * 0.45, fy + 1.75, z + Math.cos(yaw) * 0.45, 2.4, 3.6, 0xffd9a8);
    // the weapon, lying across the pegs, side profile toward the viewer
    const w = this.protos.get(`w_${s.item}`);
    if (w) {
      const c = w.box.getCenter(new THREE.Vector3());
      const mw = m.clone()
        .multiply(new THREE.Matrix4().makeTranslation(0, 1.33, -0.09))
        .multiply(new THREE.Matrix4().makeRotationY(-HALF_PI))
        .multiply(new THREE.Matrix4().makeScale(1.15, 1.15, 1.15))
        .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
      const list = this.sets.get(w.name) ?? [];
      list.push({ m: mw, x, z, color: null });
      this.sets.set(w.name, list);
    }
    return 2.0;
  }

  /** Open olive crate with a tray of eight frags on top (the game's own grenade model, merged into the static mesh). */
  private grenadeStation(x: number, z: number, yaw: number, fy = 0): number {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, fy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    stationAt('fragcrate', x, fy, z, yaw);
    const src = grenadeAssets().geometry;
    const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    let k = 0;
    for (const lz of [-0.1, 0.1]) for (const lx of [-0.27, -0.09, 0.09, 0.27]) {
      e.set(0, 0.7 + k * 1.9, 0);
      q.setFromEuler(e);
      p.set(lx, 0.415 + 0.0625, lz);
      const g = src.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().compose(p, q, one)));
      this.addStatic(g);
      k++;
    }
    return 0.56;
  }

  private repairStation(b: VBuilder, x: number, z: number, yaw: number, fy = 0): number {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, fy, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    b.transform(m);
    b.set(0x5a4632, 0.8, 0);
    b.box(0, 0.42, 0, 1.2, 0.06, 0.6);
    for (const [lx, lz] of [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]] as V2[]) b.box(lx, 0.2, lz, 0.06, 0.4, 0.06);
    b.set(0xb3261e, 0.45, 0.5);
    b.box(-0.2, 0.55, 0, 0.5, 0.2, 0.25);
    b.set(0x777c82, 0.35, 0.8);
    b.box(0.3, 0.47, 0.05, 0.3, 0.04, 0.05);
    b.transform(null);
    return 0.6;
  }

  // ------------------------------------------------------------------ main gate: inside "last line", outside forecourt
  /** Entry-road frame at the main gate: (a = metres inward from the gate line, o = lateral, + = right of inbound). */
  private gateRoadFrame(): { at: (a: number, o: number) => { x: number; z: number; face: number }; road: (typeof ROADS)[number]; laneFree: (x: number, z: number, yaw: number, w: number, l: number) => boolean } | null {
    const g = GATES.find((q) => q.id === 'main');
    const road = ROADS.find((r) => r.id === 'entry');
    if (!g || !road) return null;
    const f = gateFrame(g);
    const pl = polyline(road.pts);
    let sGate = 0, best = Infinity;
    for (let s = 0; s <= pl.length; s += 0.25) {
      const { p } = pl.at(s);
      const d = Math.abs((p[0] - f.mid[0]) * f.n[0] + (p[1] - f.mid[1]) * f.n[1]);
      if (d < best) { best = d; sGate = s; }
    }
    const { d: d0 } = pl.at(sGate);
    const sgn = d0[0] * f.n[0] + d0[1] * f.n[1] > 0 ? 1 : -1; // +s is inward?
    const at = (a: number, o: number) => {
      const { p, d } = pl.at(sGate + sgn * a);
      const Fx = -d[0] * sgn, Fz = -d[1] * sgn; // toward the gate
      const lx = -Fz, lz = Fx; // yaw(L) = yaw(F) − 90°, so +o is to the right when facing the gate
      return { x: p[0] + lx * o, z: p[1] + lz * o, face: yawTo(Fx, Fz) };
    };
    // protected band in each carriageway: everything between the divider-side scooter rows and the kerb
    const cw = (road.width - (road.median ?? 0)) / 2;
    const bandIn = (road.median ?? 0) / 2 + 2.0, bandOut = (road.median ?? 0) / 2 + cw;
    const mid = (bandIn + bandOut) / 2, bhw = (bandOut - bandIn) / 2;
    const { left, right } = polylineToStrip(road.pts, mid * 2);
    const laneFree = (x: number, z: number, yaw: number, w: number, l: number) => {
      const long = Math.max(w, l), short = Math.min(w, l);
      const n = Math.max(1, Math.ceil((long - short) / (short * 0.7)) + 1);
      for (let i = 0; i < n; i++) {
        const fo = n === 1 ? 0 : (i / (n - 1) - 0.5) * (long - short);
        const [px, pz] = w >= l ? local(x, z, yaw, fo, 0) : local(x, z, yaw, 0, fo);
        for (const line of [left, right]) for (let k = 1; k < line.length; k++) {
          if (distToSegment(px, pz, line[k - 1][0], line[k - 1][1], line[k][0], line[k][1]) < bhw + short / 2) return false;
        }
      }
      return true;
    };
    return { at, road, laneFree };
  }

  /**
   * "Last line" just inside the main gate: sandbag emplacements on both flanks (verge / walkway) facing the gate,
   * barricade wings and spent crates. Both carriageways stay open (protected band between the divider scooters
   * and the kerb is never touched). Each emplacement slides inward until it fits (the layout is still moving).
   */
  gateDefence(): void {
    const F = this.gateRoadFrame();
    if (!F) return;
    const hw = F.road.width / 2;
    const tryPiece = (name: string, a: number, o: number, yawOff: number, extra: PlaceOpts = {}, dry = false) => {
      const { x, z, face } = F.at(a, o);
      const yaw = face + yawOff;
      const fp = this.footprint(name, extra.pitch, extra.roll);
      if (!fp) return null;
      const [cx, cz] = local(x, z, yaw, fp.ox, fp.oz);
      if (!F.laneFree(cx, cz, yaw, fp.w, fp.l)) return null;
      if (dry) return this.rectFree(cx, cz, yaw, fp.w, fp.l, 0.02, { laneOk: true }) ? ({ x, z, yaw } as Placed) : null;
      return this.place(name, x, z, yaw, { margin: 0.02, laneOk: true, ...extra });
    };
    const bag = { shape: 'rect' as const, surface: 'ground' as SurfaceKind, pad: -0.05, h: 0.85 };
    // arc of bags around a centre, bulges toward the gate. Bags are validated one by one against the world
    // (dry run), then the passing ones are placed together (they overlap each other on purpose).
    const arcFits = (a0: number, o0: number, rad: number, angs: number[]) =>
      angs.filter((ang) => tryPiece('sandbags', a0 - Math.cos(ang * DEG) * rad, o0 + Math.sin(ang * DEG) * rad, -ang * DEG, {}, true));
    const emplace = (o0: number, angs: number[]) => {
      for (let a0 = 9; a0 <= 22; a0 += 1.5) {
        const ok = arcFits(a0, o0, 2.3, angs);
        if (ok.length < angs.length - 1 || !ok.includes(0)) continue;
        for (const ang of ok) {
          const { x, z, face } = F.at(a0 - Math.cos(ang * DEG) * 2.3, o0 + Math.sin(ang * DEG) * 2.3);
          const p = this.place('sandbags', x, z, face - ang * DEG, { force: true, solid: { ...bag, h: ang === 0 ? 1.6 : 0.7 } });
          if (p && ang === 0) for (const [y, a] of [[0.632, 0.02], [0.948, -0.02]]) this.place('sandbags', p.x, p.z, p.yaw + a, { y, force: true });
        }
        return a0;
      }
      return null;
    };
    const aN = emplace(-(hw + 2.2), [-50, 0, 50]);
    const aS = emplace(hw + 2.0, [-50, 0, 50]);
    // barricade wings dragged across the verges, one knocked flat in a gap of the scooter rows
    if (aN !== null) {
      tryPiece('barricade', aN + 4.5, -(hw + 1.6), 0.35, { solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: 0.05 } });
      tryPiece('ammo', aN + 2.6, -(hw + 2.3), 0.5, { solid: { shape: 'circle', surface: 'wood' } });
      tryPiece('ammo', aN + 3.1, -(hw + 1.6), -0.3, { solid: { shape: 'circle', surface: 'wood' } });
    }
    if (aS !== null) {
      tryPiece('barricade', aS + 4.2, hw + 1.5, -0.4, { solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: 0.05 } });
      tryPiece('ammo', aS + 2.7, hw + 2.1, 0.2, { solid: { shape: 'circle', surface: 'wood' } });
    }
    for (const [a, o, yo] of [[8, -(hw - 0.9), 1.45], [12.5, hw - 0.8, 1.7], [15, -(hw + 1.3), 0.8]] as [number, number, number][]) {
      tryPiece('barricade', a, o, yo, { pitch: HALF_PI - 0.06, solid: { shape: 'rect', surface: 'metal', h: 0.4 } });
    }
  }

  forecourt(): void {
    const g = GATES.find((q) => q.id === 'main');
    if (!g) return;
    const f = gateFrame(g);
    const R = rng(733);
    const P = (s: number, d: number): V2 => [f.mid[0] + f.u[0] * s + f.n[0] * d, f.mid[1] + f.u[1] * s + f.n[1] * d];
    const inYaw = yawTo(f.n[0], f.n[1]);
    const acrossYaw = inYaw + HALF_PI; // barricade length across the approach
    // the bus's way out stays open: `need` metres from its line (more on the footway side, where people walk beside it)
    const clear = (x: number, z: number, need: number) => BUS_ROUTE.every((q, i) => !i || distToSegment(x, z, BUS_ROUTE[i - 1][0], BUS_ROUTE[i - 1][1], q[0], q[1]) > need);
    // the auto stand: a loose line at the service road's edge (layout.ts AUTO_STAND), waiting for the college to let out
    for (const a of AUTO_STAND) {
      const [x, z] = orrPoint(a.t, a.off);
      if (clear(x, z, 2.7)) this.place('auto', x, z, yawTo(-ORR.dir[0], -ORR.dir[1]) + a.yaw, { margin: 0.05, steer: a.steer, lid: a.lid, flat: a.flat, solid: { shape: 'rect', surface: 'metal' } });
    }
    // scissor barricades in a loose, broken line ~11 m outside the gate, dragged apart in the middle
    for (let s = -f.len / 2 - 2; s <= f.len / 2 + 3; s += 2.7) {
      const d = -10.5 - R() * 1.6;
      const [x, z] = P(s + (R() - 0.5) * 0.5, d);
      const fallen = R() < 0.4;
      const yaw = acrossYaw + (R() - 0.5) * (fallen ? 1.6 : 0.3);
      if (!clear(x, z, 3.2)) continue;
      this.place('barricade', x, z, yaw, fallen
        ? { pitch: (R() < 0.5 ? -1 : 1) * (HALF_PI - 0.06), margin: 0.05, solid: { shape: 'rect', surface: 'metal', h: 0.4 } }
        : { margin: 0.05, solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: 0.05 } });
    }
    // more of them parked against the painted wall (March 2026 walk 0:22-0:26), and a few knocked around by the horde further out
    for (let i = 0; i < 5; i++) if (R() < 0.75) {
      const x = 188.6 + i * 2.6;
      this.place('barricade', x, -120.6 - (x - 184) * 0.0375 - 0.42, (R() - 0.5) * 0.12, { margin: 0.0, solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: 0.05 } });
    }
    for (let i = 0; i < 9; i++) {
      const [x, z] = P((R() - 0.5) * 18, -16 - R() * 18);
      if (!clear(x, z, 3.4)) continue;
      this.place('barricade', x, z, R() * Math.PI * 2, { pitch: -HALF_PI + 0.06, margin: 0.1, solid: { shape: 'rect', surface: 'metal', h: 0.4 } });
    }
  }

  // ------------------------------------------------------------------ entry boulevard median: angle-parked scooters
  /** Scooters angle-parked along a lane divider (`pts`). The 2026 entry road has none, so Campus passes no points. */
  medianScooters(pts: V2[]): void {
    if (pts.length < 2) return;
    const pl = polyline(pts);
    const road = ROADS.find((r) => r.id === 'entry');
    const mh = (road?.median ?? 2.4) / 2;
    const f = this.footprint('bike');
    if (!f) return;
    const a60 = 60 * DEG;
    const reach = (f.l / 2) * Math.sin(a60) + (f.w / 2) * Math.cos(a60);
    for (const side of [-1, 1]) {
      const R = rng(side > 0 ? 901 : 907);
      let s = 1.5 + R() * 3;
      while (s < pl.length - 1) {
        const n = 3 + Math.floor(R() * 7);
        for (let k = 0; k < n && s < pl.length - 0.8; k++) {
          const { p, d } = pl.at(s);
          const out: V2 = [-d[1] * side, d[0] * side];
          const fx = -out[0] * Math.sin(a60) + d[0] * Math.cos(a60) * side;
          const fz = -out[1] * Math.sin(a60) + d[1] * Math.cos(a60) * side;
          let yaw = yawTo(fx, fz) + (R() - 0.5) * 0.14;
          const off = mh + 0.08 + reach + (R() - 0.5) * 0.1;
          let x = p[0] + out[0] * off, z = p[1] + out[1] * off;
          const color = SCOOTER_PAINT[Math.floor(R() * SCOOTER_PAINT.length)];
          const fallen = k === n - 1 && R() < 0.4;
          if (fallen) {
            // toppled into the gap, falling toward +d
            x += d[0] * 0.5 + out[0] * 0.3; z += d[1] * 0.5 + out[1] * 0.3;
            const leftX = -Math.cos(yaw), leftZ = Math.sin(yaw);
            const roll = (leftX * d[0] + leftZ * d[1] > 0 ? 1 : -1) * (78 * DEG);
            yaw += (R() - 0.5) * 0.4;
            this.place('bike', x, z, yaw, { roll, color, margin: 0.0, laneOk: true, solid: { shape: 'rect', surface: 'metal', h: 0.6, pad: -0.1 } });
          } else {
            this.place('bike', x, z, yaw, { color, margin: -0.05, laneOk: true, solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: -0.2 } });
          }
          s += 1.1 + R() * 0.2;
        }
        s += R() < 0.25 ? 9 + R() * 7 : 3 + R() * 5;
      }
    }
  }

  // ------------------------------------------------------------------ cars around MRD / B-Block
  campusCars(): void {
    const near = BUILDINGS.filter((b) => b.id === 'mrd' || b.id === 'bblock');
    if (!near.length) return;
    const R = rng(1201);
    const fc = this.footprint('car');
    if (!fc) return;
    // perpendicular parking rows wherever a 4.6–10 m strip lies between a road and B-Block / MRD (≤ 11 per block)
    for (const bld of near) {
      let row = 0;
      ROADS.forEach((rd) => {
        if (rd.kind !== 'asphalt' || rd.id === 'entry') return;
        for (const side of [-1, 1]) {
          for (const smp of samplePolyline(rd.pts, 2.7, 0, 1.35)) {
            if (row >= 11) return;
            const nx = -smp.dir[1] * side, nz = smp.dir[0] * side;
            const off = rd.width / 2 + 0.35 + fc.l / 2;
            const x = smp.p[0] + nx * off, z = smp.p[1] + nz * off;
            if (distToPoly(x, z, bld.poly) > 9 || distToPoly(x + nx * (fc.l / 2 + 0.6), z + nz * (fc.l / 2 + 0.6), bld.poly) > 3.5) continue;
            if (R() < 0.18) continue; // empty bays
            const nose = R() < 0.8 ? 1 : -1; // mostly nose-in
            const yaw = yawTo(nx * nose, nz * nose) + (R() - 0.5) * (R() < 0.2 ? 0.5 : 0.08);
            if (NO_CARS.some((q) => pointInPoly(x, z, q))) { R(); continue; }
            if (this.place('car', x, z, yaw, { color: CAR_PAINT[Math.floor(R() * CAR_PAINT.length)], margin: 0.12, solid: { shape: 'rect', surface: 'metal' } })) row++;
          }
        }
      });
    }
    // college buses standing along the BE block's east side and at the head of the link road, nose south (2025/2026 walks)
    for (const [x, z, yo] of [[-3.3, -125.6, 0], [-4.1, -138.2, 0.02], [-6.95, -188, 0.02], [-21.2, -203.3, Math.PI / 2 + 0.022], [36, -204.6, -Math.PI / 2 - 0.42], [41, -198.9, -Math.PI / 2 - 0.42]] as [number, number, number][]) this.place('college_bus', x, z, yawTo(0.04, 1) + yo, { margin: 0.1, lights: x === -21.2 ? { head: true } : x === 41 ? { hazard: true } : undefined, laneOk: true, solid: { shape: 'rect', surface: 'metal' } });
    // parallel-parked / abandoned cars along the kerbs near the two blocks (never both sides at once)
    let n = 0;
    ROADS.forEach((rd, ri) => {
      if (rd.kind !== 'asphalt' || rd.id === 'entry') return;
      let prev = false;
      for (const smp of samplePolyline(rd.pts, 6.6, 0, 3.3)) {
        if (n >= 22) return;
        const dNear = Math.min(...near.map((b) => distToPoly(smp.p[0], smp.p[1], b.poly)));
        if (dNear > 30) { prev = false; continue; }
        const occupy = R() < (prev ? 0.55 : 0.22);
        prev = false;
        if (!occupy) continue;
        const sLen = this.alongRoad(ri, smp.p);
        for (const side of R() < 0.5 ? [1, -1] : [-1, 1]) {
          if (this.roadVehicles.some((v) => v.road === ri && v.side !== side && Math.abs(v.s - sLen) < 7)) continue;
          const nx = -smp.dir[1] * side, nz = smp.dir[0] * side;
          const askew = R() < 0.22;
          const off = rd.width / 2 - 0.2 - fc.w / 2 - (askew ? 0.35 : 0);
          const x = smp.p[0] + nx * off, z = smp.p[1] + nz * off;
          const heading = R() < 0.5 ? 0 : Math.PI;
          const yaw = yawTo(smp.dir[0], smp.dir[1]) + heading + (askew ? (R() - 0.5) * 0.7 : (R() - 0.5) * 0.06);
          const paint = CAR_PAINT[Math.floor(R() * CAR_PAINT.length)];
          if (NO_CARS.some((q) => pointInPoly(x, z, q))) continue;
          const p = this.place('car', x, z, yaw, { color: paint, margin: 0.1, lights: n % 6 === 1 ? { hazard: true } : n % 6 === 4 ? { head: true } : undefined, solid: { shape: 'rect', surface: 'metal' } });
          if (p) { this.roadVehicles.push({ road: ri, s: sLen, side }); n++; prev = true; break; }
        }
      }
    });
  }

  private alongRoad(ri: number, p: V2): number {
    const pts = ROADS[ri].pts;
    let best = Infinity, acc = 0, at = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (l * l)));
      const d = Math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]);
      if (d < best) { best = d; at = acc + t * l; }
      acc += l;
    }
    return at;
  }

  /** The last college bus, in the bay in front of GJB. */
  collegeBuses(): void {
    // it stands alone in the bay with its engine flap open (dressing/heroBus.ts); only its collision is made here
    {
      const { x, z, yaw } = HERO_BUS;
      this.col.addPolygon(rectPoly(x, z, yaw, 2.7, 10.9), 3.1, 'metal', 'hero_bus');
      const bi = ROADS.findIndex((r) => r.id === 'bus_bay');
      if (bi >= 0) this.roadVehicles.push({ road: bi, s: this.alongRoad(bi, [x, z]), side: 1 });
    }
  }

  // ------------------------------------------------------------------ Outer Ring Road
  orr(): void {
    const R = rng(515);
    const dirYaw = yawTo(ORR.dir[0], ORR.dir[1]);
    const halfMain = (ORR.width - ORR.median) / 2;
    const lanes = [0.5, 1.5, 2.5].map((k) => ORR.median / 2 + (halfMain / 3) * k);
    const at = (t: number, off: number) => orrPoint(t, off);
    const ends = [POCKET_T.west, POCKET_T.east], shutAt = (t: number, l = 4.5) => ends.some((e) => Math.abs(t - e) < l + 2.2);
    const heading = (off: number) => dirYaw + (off < 0 ? Math.PI : 0); // drive on the left: campus side heads WNW
    const car = (t: number, off: number, yaw: number, extra: PlaceOpts = {}) => {
      const [x, z] = at(t, off); if (shutAt(t)) return null;
      return this.place('car', x, z, yaw, { color: CAR_PAINT[Math.floor(R() * CAR_PAINT.length)], margin: 0.25, laneOk: true, lights: leftOn(x, z), solid: { shape: 'rect', surface: 'metal' }, ...extra });
    };
    const auto = (t: number, off: number, yaw: number, extra: PlaceOpts = {}) => {
      const [x, z] = at(t, off); if (shutAt(t, 3)) return null;
      return this.place('auto', x, z, yaw, { margin: 0.25, laneOk: true, lights: leftOn(x, z), solid: { shape: 'rect', surface: 'metal' }, ...extra });
    };

    // --- what closes the street at both ends and the back lane (city/pocket.ts has the solid part); first, so traffic keeps off it
    for (const v of BLOCK_VEHICLES) { const [x, z] = v.ring ? at(...v.ring) : v.at!; this.place(v.name, x, z, v.ring ? dirYaw + v.yaw : v.yaw, { force: true, color: v.color }); }
    for (const [a, b] of [...RING_BAGS.map(([p, q]): [V2, V2] => [at(...p), at(...q)]), ...LANE_BAGS]) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 2.42), yaw = yawTo(b[0] - a[0], b[1] - a[1]) + HALF_PI;
      for (let c = 0; c < 3; c++) for (let k = 0; k < n; k++) { const f = Math.min(1, (k + 0.5 + (c % 2 ? 0.24 : 0)) / n - (c % 2 && k === n - 1 ? 0.3 / n : 0)); this.place('sandbags', a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, yaw + ((k * 7 + c * 3) % 5 - 2) * 0.012, { force: true, y: c * 0.632 }); }
    }

    // --- Namma Metro works: a barricaded pit around the pier nearest the main gate (first, so it gets that pier)
    this.metroPit();

    // --- set piece: BMTC bus slewed across the campus-side carriageway, with its victims
    const busOff = -(ORR.median / 2 + halfMain * 0.55);
    for (const t of [88, 84, 92, 80, 96, 76, 100, 72, 104, 108]) {
      const yaw = heading(-1) + 0.72;
      const [x, z] = at(t, busOff);
      const bus = this.place('bus_burnt', x, z, yaw, { margin: 0.3, laneOk: true, solid: { shape: 'rect', surface: 'metal' } });
      if (!bus) continue;
      // car T-boned into its flank, another spun into its tail, an auto on its side by the nose
      const side = local(x, z, yaw, -(bus.w / 2 + 2.0), 1.6);
      const cyaw = yaw + HALF_PI + 0.25;
      this.place('car_burnt', side[0], side[1], cyaw, { color: CAR_PAINT[1], margin: 0.05, laneOk: true, force: false, solid: { shape: 'rect', surface: 'metal' } });
      const tail = local(x, z, yaw, 0.9, -(bus.l / 2 + 2.3));
      this.place('car', tail[0] + Math.sin(yaw + 0.5) * 0.4, tail[1] + Math.cos(yaw + 0.5) * 0.4, yaw + 0.5, { color: CAR_PAINT[2], margin: 0.05, laneOk: true, solid: { shape: 'rect', surface: 'metal' } });
      for (const [lx, lz, yo] of [[2.8, bus.l / 2 + 1.2, -1.1], [-3.2, bus.l / 2 - 1.0, 1.9], [bus.w / 2 + 1.6, -1.5, 0.4], [-(bus.w / 2 + 1.6), -3.5, 2.6]] as [number, number, number][]) {
        const nose = local(x, z, yaw, lx, lz);
        if (this.place('auto', nose[0], nose[1], yaw + yo, { roll: HALF_PI, margin: 0.05, laneOk: true, solid: { shape: 'rect', surface: 'metal' } })) break;
      }
      break;
    }
    // a second BMTC stalled on the far carriageway, doors-open look (just parked askew)
    for (const t of [150, 158, 142, 166, 134]) {
      const [x, z] = at(t, lanes[2] + 0.4);
      if (this.place('bus', x, z, heading(1) - 0.12, { margin: 0.3, laneOk: true, solid: { shape: 'rect', surface: 'metal' } })) break;
    }

    // --- scattered abandoned / crashed traffic on both carriageways
    // pile-ups: a knot of cars nose-to-tail at odd angles on each carriageway
    for (const [t0, side] of [[58, -1], [142, 1], [18, 1]] as [number, number][]) {
      for (let k = 0; k < 4; k++) {
        const off = side * (lanes[k % 3] + (R() - 0.5) * 0.8);
        const yaw = heading(off) + (R() - 0.5) * 1.5;
        if (R() < 0.75) car(t0 + k * 3.2 + R(), off, yaw, R() < 0.12 ? { roll: Math.PI } : {});
        else auto(t0 + k * 3.2 + R(), off, yaw, R() < 0.4 ? { roll: HALF_PI } : {});
      }
    }
    for (let t = -70; t < 290; t += t > 25 && t < 190 ? 5 + R() * 6 : 7 + R() * 8) {
      if (R() < 0.2) continue;
      const side = R() < 0.55 ? -1 : 1;
      const off = side * (lanes[Math.floor(R() * 3)] + (R() - 0.5) * 1.0);
      const crash = R();
      let yaw = heading(off) + (R() - 0.5) * (crash < 0.55 ? 0.22 : crash < 0.85 ? 0.7 : 2.0);
      if (R() < 0.02) yaw += Math.PI;
      if (R() < 0.72) {
        const flip = R() < 0.03;
        car(t, off, yaw, flip ? { roll: Math.PI } : {});
        // pile-up partner
        if (crash > 0.85) car(t + 5.2, off + (R() - 0.5) * 2, yaw + (R() - 0.5) * 1.2);
      } else {
        const tip = R() < 0.1;
        auto(t, off, yaw, tip ? { roll: (R() < 0.5 ? -1 : 1) * HALF_PI } : {});
      }
    }

    // --- two-wheelers and autos in front of the shops across the road: seen through the netting, out of reach
    for (let t = 22; t < 250; t += 1.05 + R() * 0.5) {
      if (R() < 0.12) { t += 3 + R() * 9; continue; }
      const [x, z] = at(t, 27.2 + (R() - 0.5) * 0.3); if (((t + 96.5) % 28.5) < 1) continue;
      if (R() < 0.05) { const [ax, az] = at(t + 1, 24.6); this.place('auto', ax, az, heading(1) + (R() - 0.5) * 0.1, { force: true }); }
      this.place('bike', x, z, heading(1) - HALF_PI + (R() < 0.85 ? 0.35 : -0.3) + (R() - 0.5) * 0.16, { force: true, color: SCOOTER_PAINT[Math.floor(R() * SCOOTER_PAINT.length)] });
    }

    // --- service roads: autos and cars left at the kerb
    const sKerb = ORR.serviceWidth / 2 - 0.25;
    for (let t = -40; t < 280; t += 8 + R() * 11) {
      if (R() < 0.35) continue;
      const far = R() < 0.35;
      const base = far ? -ORR.serviceOffset : ORR.serviceOffset; // campus side is negative
      const kerbSide = far ? 1 : -1; // outer kerb
      const isAuto = R() < 0.6;
      const fw = this.footprint(isAuto ? 'auto' : 'car')!;
      const off = base + kerbSide * (sKerb - fw.w / 2);
      { const [x, z] = at(t, off); if (BUS_AWAY.some((q, i) => i > 0 && distToSegment(x, z, BUS_AWAY[i - 1][0], BUS_AWAY[i - 1][1], q[0], q[1]) < 4.2)) { R(); continue; } }
      const yaw = heading(far ? 1 : -1) + (R() - 0.5) * 0.25;
      if (isAuto) auto(t, off, yaw, { noClear: false, margin: 0.15 });
      else car(t, off, yaw, { noClear: false, margin: 0.15 });
    }

  }

  private metroPit(): void {
    const main = GATES.find((g) => g.id === 'main');
    const gm: V2 = main ? [(main.a[0] + main.b[0]) / 2, (main.a[1] + main.b[1]) / 2] : orrPoint(100, -40);
    const piers = this.col.cyls.filter((c) => c.tag === 'pier').map((c) => ({ x: c.x, z: c.z, d: Math.hypot(c.x - gm[0], c.z - gm[1]) })).sort((a, b) => a.d - b.d);
    const dirYaw = yawTo(ORR.dir[0], ORR.dir[1]);
    const halfL = 6.6, halfW = 4.3;
    for (const pr of piers.slice(0, 6)) {
      // pit sits beside the pier, fence rectangle centred between
      const [cx, cz] = local(pr.x, pr.z, dirYaw, 0, 1.5);
      const ok = rectPoly(cx, cz, dirYaw, halfW * 2 + 1, halfL * 2 + 1).every(([x, z]) => this.free(x, z, 0.4, { laneOk: true }))
        && this.spawnPts.every((p) => Math.hypot(p[0] - cx, p[1] - cz) > halfL + 4);
      if (!ok) continue;
      // fence: metro barrier panels, feet inside
      const corners = rectPoly(cx, cz, dirYaw, halfW * 2, halfL * 2);
      for (let e = 0; e < 4; e++) {
        const a = corners[e], b = corners[(e + 1) % 4];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const n = Math.max(1, Math.round(len / 2.72));
        const ex = (b[0] - a[0]) / len, ez = (b[1] - a[1]) / len;
        // outward normal of this edge
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        let nx = -ez, nz = ex;
        if ((mx + nx - cx) ** 2 + (mz + nz - cz) ** 2 < (mx - cx) ** 2 + (mz - cz) ** 2) { nx = -nx; nz = -nz; }
        const yaw = yawTo(nx, nz); // panel +Z faces out
        for (let k = 0; k < n; k++) {
          if (e === 1 && k === 1) continue; // gap for the work crew... blocked below by a knocked panel
          const f = (k + 0.5) / n;
          this.place('metro', a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, yaw, { force: true });
        }
        this.col.addSegment(a, b, 0.45, 2.0, 'metal', 'prop');
      }
      // the missing panel lies flat just outside
      {
        const a = corners[1], b = corners[2];
        const ex = b[0] - a[0], ez = b[1] - a[1];
        const len = Math.hypot(ex, ez);
        const n = Math.max(1, Math.round(len / 2.72));
        const f = 1.5 / n;
        const [mx, mz] = [a[0] + ex * f, a[1] + ez * f];
        const out = yawTo(mx - cx, mz - cz);
        const [px, pz] = local(mx, mz, out, 0.3, 1.3);
        this.place('metro', px, pz, out + 0.3, { pitch: HALF_PI - 0.05, force: true });
      }
      // the fenced interior is solid for navigation (no sealed walkable pocket), low enough to shoot over
      this.col.addPolygon(rectPoly(cx, cz, dirYaw, halfW * 2 - 0.3, halfL * 2 - 0.3), 0.45, 'ground', 'prop');
      // pit: dark excavated soil, spoil heap, rebar cage
      const b = new VBuilder();
      const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, 0, cz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dirYaw), new THREE.Vector3(1, 1, 1));
      b.transform(m);
      b.set(0x3a2a1f, 0.95, 0);
      b.patch(0, 2.2, halfW * 2 - 0.8, 6.5, 0, 0.085);
      b.set(0x1c140f, 1, 0);
      b.patch(0, 2.6, halfW * 2 - 2.4, 4.2, 0, 0.09);
      b.set(0x7a5a3e, 1, 0);
      b.mound(-1.6, -3.4, 1.9, 1.3, 77);
      b.mound(1.9, -4.3, 1.2, 0.8, 78);
      b.set(0x6b3f2a, 0.6, 0.7);
      for (let i = 0; i < 6; i++) b.box(-1.2 + i * 0.45, 0.9, 5.2, 0.03, 1.8, 0.03);
      for (let j = 0; j < 3; j++) b.box(-0.08, 0.35 + j * 0.6, 5.2, 2.4, 0.03, 0.03);
      b.set(0xe0c070, 0.9, 0);
      b.box(2.4, 0.25, 0.5, 1.2, 0.5, 0.8); // cement bags
      b.box(2.45, 0.62, 0.45, 1.0, 0.24, 0.7);
      b.transform(null);
      this.addStatic(b.geometry());
      return;
    }
  }

  /** Step from (x,z) away from a wall along `away` until the prop fits. */
  private againstWall(name: string, x: number, z: number, yaw: number, away: V2, solid: PlaceOpts['solid'], steps = 16): Placed | null {
    for (let k = 0; k < steps; k++) {
      const p = this.place(name, x + away[0] * k * 0.12, z + away[1] * k * 0.12, yaw, { margin: 0.03, solid });
      if (p) return p;
    }
    return null;
  }

  // ------------------------------------------------------------------ GJB courtyard (Quad)
  courtyard(): void {
    // The Quad is on the GJBC 1st floor (GJB_L1 podium, reference/GJB_NOTES.md): its dressing is lifted to L1 and
    // forced (the podium prism fills the ground-floor footprint).
    const R = rng(1501);
    const y = QUAD.floorY;
    const minX = QUAD.minX - 4, maxX = QUAD.maxX + 4, minZ = QUAD.minZ, maxZ = QUAD.maxZ;
    const cx = (minX + maxX) / 2, w = maxX - minX;
    const deco = { y, force: true };
    // two rows of benches facing the middle of the Quad (kite-able lanes left between them and the arcades)
    for (const [x, yaw] of [[cx - w * 0.2, HALF_PI], [cx + w * 0.2, -HALF_PI]] as V2[]) {
      for (let z = minZ + 9; z < maxZ - 6; z += 9) {
        // none among the audience's chairs and the desks of the open-air exam (dressing/gjb.ts)
        const wob = (R() - 0.5) * 0.05, free = x > cx || (z > -82 && z < -53) || z > -28;
        if (free) this.place('bench', x, z, yaw + wob, { ...deco, solid: { shape: 'rect', surface: 'concrete' } });
        if (R() < 0.45) {
          const [bx, bz] = local(x, z, yaw, (R() < 0.5 ? -1 : 1) * 1.6, 0.1);
          const a = R() * 6; if (free) this.place('bin', bx, bz, a, { ...deco, solid: { shape: 'circle', surface: 'metal' } });
        }
      }
    }
    // water coolers against the arcade back walls, a bin rolling on the granite
    for (const [x, z, yaw] of [[minX + 0.45, GJB_TIMBER.hall[3] + 5.2, HALF_PI], [maxX - 0.45, (minZ + maxZ) / 2 + 9, -HALF_PI], [maxX - 0.45, minZ + 24, -HALF_PI]] as [number, number, number][]) {
      this.place('cooler', x, z, yaw, { ...deco, solid: { shape: 'rect', surface: 'metal' } });
    }
    this.place('bin', cx + 3.5, maxZ - 12, 1.1, { ...deco, roll: HALF_PI });
  }

  // ------------------------------------------------------------------ lawns: benches + bins
  lawns(): void {
    AREAS.forEach((a, ai) => {
      if (a.kind !== 'lawn' || /^(frangipani_garden|garden_bed|hy_|east_)/.test(a.id ?? '')) return; // planted beds: no benches or bins among the shrubs
      const R = rng(300 + ai * 7);
      const ring = [...a.poly, a.poly[0]];
      let placed = 0;
      for (const smp of samplePolyline(ring, 12.5, 0, 4 + R() * 4)) {
        if (placed >= 9) break;
        if (R() < 0.35) continue;
        let nx = -smp.dir[1], nz = smp.dir[0];
        if (!pointInPoly(smp.p[0] + nx * 1.5, smp.p[1] + nz * 1.5, a.poly)) { nx = -nx; nz = -nz; }
        if (!pointInPoly(smp.p[0] + nx * 1.5, smp.p[1] + nz * 1.5, a.poly)) continue;
        const x = smp.p[0] + nx * 1.05, z = smp.p[1] + nz * 1.05;
        const yaw = yawTo(-nx, -nz) + (R() - 0.5) * 0.06; // sit facing the path
        const p = this.place('bench', x, z, yaw, { margin: 0.25, offRoad: true, solid: { shape: 'rect', surface: 'concrete' } });
        if (!p) continue;
        placed++;
        if (R() < 0.55) {
          const [bx, bz] = local(x, z, yaw, (R() < 0.5 ? -1 : 1) * 1.6, 0.05);
          const tipped = R() < 0.15;
          this.place('bin', bx, bz, R() * 6, tipped ? { roll: HALF_PI, margin: 0.05, offRoad: true } : { margin: 0.05, offRoad: true, solid: { shape: 'circle', surface: 'metal' } });
        }
      }
    });
  }

  // ------------------------------------------------------------------ building entrances: bins + notice boards
  entrances(): void {
    const R = rng(1601);
    for (const b of BUILDINGS) {
      if (!b.sign || (b.base ?? 0) > 0) continue;
      const poly = b.poly;
      const a = poly[b.sign.edge % poly.length], c = poly[(b.sign.edge + 1) % poly.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 4) continue;
      const ux = dx / len, uz = dz / len;
      let nx = -uz, nz = ux;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, poly)) { nx = -nx; nz = -nz; }
      for (const sgn of [-1, 1]) {
        const along = sgn * Math.min(len * 0.3, 3.2);
        this.place('bin', mx + ux * along + nx * 1.4, mz + uz * along + nz * 1.4, R() * 6, { margin: 0.05, offRoad: true, solid: { shape: 'circle', surface: 'metal' } });
      }
      if (len > 12) {
        const along = Math.min(len * 0.35, 6.5);
        this.noticeBoard(mx + ux * along + nx * 1.1, mz + uz * along + nz * 1.1, yawTo(nx, nz));
      }
    }
  }

  private noticeBoard(x: number, z: number, yaw: number): boolean {
    const w = 1.5, h = 1.05;
    // occupancy check (thin footprint)
    if (!this.rectFree(x, z, yaw, w + 0.2, 0.3, 0.05, { offRoad: true })) return false;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    const posts = new VBuilder().transform(m);
    posts.set(0x3a3d42, 0.5, 0.5);
    posts.box(-w / 2 - 0.05, 1.0, 0, 0.07, 2.0, 0.07);
    posts.box(w / 2 + 0.05, 1.0, 0, 0.07, 2.0, 0.07);
    posts.set(0x5a3b22, 0.7, 0);
    posts.box(0, 2.08, -0.02, w + 0.3, 0.06, 0.28); // little rain hood
    posts.box(0, 0.93 + h / 2, -0.035, w + 0.08, h + 0.08, 0.05); // frame/back
    this.addStatic(posts.geometry());
    this.boards.transform(m).set(0xffffff, 0.85, 0);
    this.boards.box(0, 0.93 + h / 2, 0.0, w, h, 0.02, 0, [0, 0, 1, 1]);
    this.boards.transform(null);
    this.col.addSegment(local(x, z, yaw, -w / 2, 0), local(x, z, yaw, w / 2, 0), 0.25, 2.0, 'wood', 'prop');
    return true;
  }

  // ------------------------------------------------------------------ bikes near the bike shed and hostels
  bikeClusters(): void {
    const R = rng(1701);
    const paint = () => SCOOTER_PAINT[Math.floor(R() * SCOOTER_PAINT.length)];
    const bike = (x: number, z: number, yaw: number) =>
      this.place('bike', x, z, yaw + (R() - 0.5) * 0.16, { color: paint(), margin: -0.05, offRoad: true, solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: -0.2 } });
    // 2-wheeler parking along the east lawn, both levels (reference/GJB_NOTES.md §4; slots from gjb/parking.ts).
    // Ground floor: normal prop collision; upper deck: decor at the deck height (its row collision is registered by the parking).
    const dull = [0x1a1b1d, 0x232629, 0x3a3d41, 0x55585c, 0x8b8f93, 0xc9ccce], bikePaint = (): number => (R() < 0.6 ? dull[Math.floor(R() * dull.length)] : paint()); // mostly black and grey (GJB tour 0:41–0:47)
    for (const sl of parkingSlots()) {
      if (sl.y > 0) this.place('bike', sl.x, sl.z, sl.yaw + (R() - 0.5) * 0.12, { color: bikePaint(), y: sl.y, force: true });
      else this.place('bike', sl.x, sl.z, sl.yaw + (R() - 0.5) * 0.12, { color: bikePaint(), margin: -0.05, laneOk: true, solid: { shape: 'seg', surface: 'metal', h: 1.1, pad: -0.2 } });
    }
    // south yards: rows on the mess plinth's edge, along the IT block, under the blue shed and by the tech park (2024 walk)
    for (const [x, z, dx, dz, n, yaw] of BIKE_ROWS) for (let i = 0; i < n; i++) if (R() < 0.82) bike(x + dx * i, z + dz * i, yaw);
  }
}

function gateFrame(g: GateDef): { mid: V2; u: V2; n: V2; len: number } {
  const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1];
  const len = Math.hypot(dx, dz) || 1;
  const u: V2 = [dx / len, dz / len];
  const mid: V2 = [(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2];
  let n: V2 = [-u[1], u[0]];
  if ((PLAYER_SPAWN[0] - mid[0]) * n[0] + (PLAYER_SPAWN[1] - mid[1]) * n[1] < 0) n = [-n[0], -n[1]];
  return { mid, u, n, len };
}

// ---------------------------------------------------------------------------------------------
const P = (f: string) => `${MODEL_DIR}props/${f}.glb`;
const W = (f: string) => `${MODEL_DIR}weapons/${f}.glb`;
/** Prop types: name → [GLB url, load options]. Textured GLBs come from tools/props (see docs/ARCHITECTURE.md §Props). */
const PROP_DEFS: Record<string, [string, LoadOpts]> = {
  bike: [P('bike'), { tint: true, shadow: 1, lod: P('bike_lod'), mid: P('bike_mid') }],
  motorbike: [P('motorbike'), { tint: true, shadow: 1, lod: P('motorbike_lod'), mid: P('motorbike_mid') }],
  ...Object.fromEntries(['racer', 'classic', 'retro'].map((n) => [n, [P(n), { tint: true, shadow: 1, lod: P(`${n}_lod`), mid: P(`${n}_mid`) }] as [string, LoadOpts]])),
  car: [P('car_hatchback'), { tint: true, lod: P('car_hatchback_lod'), mid: P('car_hatchback_mid') }],
  car_sedan: [P('car_sedan'), { tint: true, lod: P('car_sedan_lod'), mid: P('car_sedan_mid') }],
  auto: [P('auto_rickshaw'), { tint: true, lod: P('auto_rickshaw_lod'), mid: P('auto_rickshaw_mid') }],
  bus: [P('bmtc_bus'), { lod: P('bmtc_bus_lod'), mid: P('bmtc_bus_mid') }],
  college_bus: [P('college_bus'), { lod: P('college_bus_lod'), mid: P('college_bus_mid') }],
  car_open: [P('car_open'), { tint: true, like: 'car', lod: P('car_hatchback_lod'), mid: P('car_open_mid') }],
  bus_burnt: [P('bmtc_bus'), { lod: P('bmtc_bus_lod'), mid: P('bmtc_bus_mid') }],
  car_burnt: [P('car_burnt'), { like: 'car', lod: P('car_hatchback_lod'), mid: P('car_burnt_mid') }],
  bench: [P('bench'), {}],
  table: [P('cafe_table_set'), {}],
  chair: [P('plastic_chair'), { shadow: 1 }],
  barricade: [P('folding_barricade'), { lod: P('folding_barricade_lod') }],
  metro: [P('metro_barrier'), {}],
  bin: ['kit', {}],
  bin_wet: ['kit', {}],
  cooler: [P('water_cooler'), { shadow: 1 }],
  ammo: [P('ammo_crate'), { shadow: 1 }],
  medkit: [P('medkit'), { shadow: 0 }],
  sandbags: ['kit', {}],
  // step-stack bags: the same model, own instancer with shorter shadow and draw distances (there is no `_lod`)
  stackbags: ['kit', {}],
  w_shotgun: [W('shotgun'), { skip: /^mk\d/ }],
  w_smg: [W('smg'), { skip: /^mk\d/ }],
  w_rifle: [W('rifle'), { skip: /^mk\d/ }],
};

let sharedFlat: THREE.MeshStandardMaterial | null = null;
const protoCache = new Map<string, Promise<Proto | null>>();
/** Props whose model comes from the dressing kit's atlas instead of a GLB of their own. */
const KIT_PROPS: Record<string, string[]> = { sandbags: ['sandbag_a', 'sandbag_b', 'sandbag_c'], stackbags: ['sandbag_a', 'sandbag_b', 'sandbag_c'], bin: ['bin_blue'], bin_wet: ['bin_green'] };
let sackMat: THREE.MeshStandardMaterial | null = null;
async function kitProto(assets: Assets, name: string): Promise<Proto | null> {
  const kit = await loadKit(assets, 'dress');
  const geos = KIT_PROPS[name].flatMap((n) => kit?.items.get(n)?.parts.filter((q) => q.kind === 'atlas').map((q) => q.geo) ?? []);
  if (!kit || !geos.length) return null;
  const wall = name.endsWith('bags'), geo = wall ? bagWall(geos) : geos.length === 1 ? geos[0] : mergeTextured(geos);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { name, parts: [{ name: 'tex', geo, mat: wall ? (sackMat ??= atlasMaterial(kit.mat, 'sacks', 4, true)) : kit.plain, tinted: false }], hull: new Float32Array(geo.attributes.position.array), box: geo.boundingBox!.clone(), shadow: wall ? 2 : 1, lodParts: null };
}
/** Four courses of filled bags, stretchers and headers in turn; every bag its own shade, dark where bags touch. */
function bagWall(src: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const R = rng(31), geos: THREE.BufferGeometry[] = [], cols: number[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), S = 0.158, one = new THREE.Vector3(1, 1, 1);
  const shades = [0xfff6e2, 0xf2e6cb, 0xe2d6b6, 0xd2c8ac, 0xf7eed8, 0xc4bd9e];
  for (let c = 0; c < 4; c++) for (let k = 0, across = c % 2 === 1, n = across ? 7 : 8; k < n; k++) {
    const x = across ? (k - 3) * 0.358 : ((k >> 1) - 1.5) * 0.635 + (c ? 0.05 : -0.02), z = across ? 0 : k % 2 ? 0.168 : -0.168;
    e.set((R() - 0.5) * 0.1, (across ? Math.PI / 2 : 0) + (R() < 0.5 ? Math.PI : 0) + (R() - 0.5) * 0.14, (R() - 0.5) * 0.07, 'YXZ');
    m.compose(new THREE.Vector3(x + (R() - 0.5) * 0.03, c * S + (R() - 0.5) * 0.008, z + (R() - 0.5) * 0.03), q.setFromEuler(e), one);
    const g = src[Math.floor(R() * src.length)].clone().applyMatrix4(m), P = g.attributes.position, N = g.attributes.normal, col = new THREE.Color(shades[Math.floor(R() * shades.length)]);
    for (let i = 0; i < P.count; i++) {
      const h = (P.getY(i) - c * S) / 0.17, inner = across ? 1 : Math.min(1, Math.abs(P.getZ(i)) / 0.2);
      const a = Math.min(1, 0.45 + 0.6 * h + 0.25 * Math.max(0, N.getY(i))) * (0.55 + 0.45 * inner);
      cols.push(Math.min(255, col.r * a * 255), Math.min(255, col.g * a * 255), Math.min(255, col.b * a * 255));
    }
    geos.push(g);
  }
  const g = mergeTextured(geos);
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(cols), 3, true));
  return g;
}

function getProto(assets: Assets, name: string): Promise<Proto | null> {
  let p = protoCache.get(name);
  if (!p) {
    const def = PROP_DEFS[name];
    sharedFlat ??= makeFlatMaterial();
    p = KIT_PROPS[name] ? kitProto(assets, name) : def ? loadProto(assets, def[0], name, sharedFlat, def[1]) : Promise.resolve(null);
    const like = def?.[1].like;
    if (like) p = p.then(async (q) => { // geometry only, on another prop's texture
      const src = (await getProto(assets, like))?.parts.find((x) => x.name === 'tex');
      if (!q || !src) return null;
      q.box = (await getProto(assets, like))!.box.clone(); // same footprint; open doors: see place()
      for (const x of [...q.parts, ...(q.midParts ?? [])]) if (x.name === 'tex') { x.mat = src.mat; x.tinted = src.tinted; }
      return q;
    });
    if (name.endsWith('_burnt')) p = p.then((q) => {
      if (!q) return q;
      const all = [q.parts, q.midParts ?? [], q.lodParts ?? []].map((l) => l.filter((x) => x.name !== 'glass')); // the panes burst
      const mats = new Map<THREE.Material, THREE.Material>();
      for (const x of all.flat()) { x.tinted = false; if (!mats.has(x.mat)) mats.set(x.mat, burntMaterial(x.mat as THREE.MeshStandardMaterial)); x.mat = mats.get(x.mat)!; }
      if (name === 'car_burnt') for (const x of all[2]) x.geo.translate(0, -0.1, 0); // it lies on its rims
      return { ...q, parts: all[0], midParts: q.midParts && all[1], lodParts: q.lodParts && all[2] };
    });
    protoCache.set(name, p);
  }
  return p;
}

/**
 * Public API for placing campus props outside Props.ts (e.g. the GJB two-wheeler parking). Returns an empty
 * InstancedProp with the same model, materials, LOD bands and shadow rules as the campus dressing; add instances, then
 * build() and add it to the scene. Collision is up to the caller (footprint: `ip.userData.box`, local metres,
 * origin at the base centre, facing +Z).
 *
 *   const ip = await createPropInstancer(assets, 'bike', quality);        // 'bike' = scooter, 'motorbike', 'car', ...
 *   ip?.addInstance(new THREE.Matrix4().compose(pos, quat, ONE), new THREE.Color(SCOOTER_PAINT[k]));
 *   ip?.build(); group.add(ip);
 */
export async function createPropInstancer(assets: Assets, name: string, quality: QualityProfile, o: { shadowDist?: number; drawDist?: number; lodDist?: number } = {}): Promise<InstancedProp | null> {
  const proto = await getProto(assets, name);
  if (!proto) return null;
  const [, sd, dd] = CHUNK[name] ?? CHUNK_DEFAULT;
  const shadowsOn = quality.shadowMapSize > 0, hiShadow = quality.shadowMapSize >= 4096;
  const casts = shadowsOn && (proto.shadow === 2 || (proto.shadow === 1 && hiShadow));
  const levels = lodLevels(proto, casts ? o.shadowDist ?? sd : 0, o.drawDist ?? dd, o.lodDist ?? LOD_DIST[name] ?? Infinity);
  const ip = new InstancedProp(`prop:${name}`, levels, proto.box, proto.parts.some((p) => p.tinted));
  ip.userData.box = proto.box.clone();
  return ip;
}

/**
 * Every prop model in a row (front row: full model, back row: its `_lod`), for props-viewer.html?showroom=1.
 * Tinted models get a paint colour so the paint mask can be checked.
 */
export async function buildShowroom(assets: Assets): Promise<{ group: THREE.Group; items: { name: string; x: number; tris: number; lodTris: number }[] }> {
  const names = Object.keys(PROP_DEFS).filter((n) => !n.startsWith('w_'));
  const protos = await Promise.all(names.map((n) => getProto(assets, n)));
  const group = new THREE.Group();
  group.name = 'showroom';
  const items: { name: string; x: number; tris: number; lodTris: number }[] = [];
  const tris = (parts: Part[]) => parts.reduce((a, q) => a + (q.geo.index ? q.geo.index.count : q.geo.attributes.position.count) / 3, 0);
  const paint = [0xa3161a, 0x1f4aa0, 0xe9e9e6, 0x5d6166];
  let x = 0;
  protos.forEach((p, i) => {
    if (!p) return;
    const w = p.box.max.x - p.box.min.x;
    x += w / 2;
    const put = (parts: Part[], z: number) => {
      for (const part of parts) {
        const m = new THREE.InstancedMesh(part.geo, part.mat, 1);
        m.setMatrixAt(0, new THREE.Matrix4().makeTranslation(x, 0, z));
        if (part.tinted) m.setColorAt(0, new THREE.Color(paint[i % paint.length]));
        m.castShadow = m.receiveShadow = part.name !== 'glass';
        if (part.name === 'glass') m.renderOrder = 1;
        m.name = `showroom:${p.name}:${part.name}`;
        group.add(m);
      }
    };
    put(p.parts, 0);
    if (p.lodParts) put(p.lodParts, -Math.max(4, (p.box.max.z - p.box.min.z) + 2));
    items.push({ name: p.name, x: +x.toFixed(2), tris: tris(p.parts), lodTris: p.lodParts ? tris(p.lodParts) : 0 });
    x += w / 2 + 1.2;
  });
  return { group, items };
}

export async function buildProps(assets: Assets, collision: StaticCollision, opts: { quality: QualityProfile; medianPts: V2[] }): Promise<PropsBuild> {
  const t0 = performance.now();
  clearHot();
  const names = Object.keys(PROP_DEFS);
  const loaded = await Promise.all(names.map((n) => getProto(assets, n)));
  const protos = new Map<string, Proto>();
  loaded.forEach((p, i) => { if (p) protos.set(names[i], p); });
  const flatMat = sharedFlat ?? makeFlatMaterial();

  const d = new Dresser(protos, collision, flatMat, opts.quality);
  // order matters: fixed anchors first, then set pieces, then scatter (each pass sees the previous ones' collision)
  d.globe();
  d.stations();
  d.stepStacks();
  d.gateDefence();
  d.forecourt();
  d.orr();
  d.medianScooters(opts.medianPts);
  d.collegeBuses();
  d.campusCars();
  d.courtyard();
  d.entrances();
  d.lawns();
  d.bikeClusters();
  // aftermath dressing (dressing/*.ts): merged kit props, decals, wrecks
  const set = await dressCampus(assets, collision, opts.quality, (name, x, z, yaw, o = {}) =>
    !!d.place(name, x, z, yaw, { margin: 0.1, laneOk: true, solid: { shape: 'rect', surface: 'metal' }, ...o }));
  d.finish();
  if (set) d.group.add(set);
  const busMat = protos.get('college_bus')?.parts[0]?.mat as THREE.MeshStandardMaterial | undefined;
  const heroBus = busMat ? await createHeroBus(assets, busMat, await sharedMaterials(assets), collision) : null;
  if (heroBus) d.group.add(heroBus.object);
  const thinker = await createThinker(assets);
  if (thinker) d.group.add(thinker);
  await initObjectiveProps(assets);
  const st = d.group.userData.stats as { meshes: number; instances: number; rejected: number; counts: Record<string, number> };
  console.log(`[props] ${st.instances} instances in ${st.meshes} meshes, ${d.anchors.size} stations, ${st.rejected} spots rejected, ${(performance.now() - t0).toFixed(0)} ms`, st.counts);
  d.group.userData.heroBus = heroBus;
  return { group: d.group, stationAnchors: d.anchors, heroBus };
}
