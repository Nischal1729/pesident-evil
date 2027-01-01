import * as THREE from 'three';
import type { Assets } from '../../core/Assets';
import { injectWorldLighting } from '../materials';
import { liftY } from '../terrain';
import { UNDER, underShade, underShadeMaterial, vehicleGlass } from '../vehicleParts';
import type { StaticCollision } from '../../sim/Collision';
import type { SharedMats } from './kit';

/**
 * The last college bus: the campus bus in pieces (college_bus_hero.glb, tools/props/bus.py), with an engine flap that opens,
 * a folding door (open while it is parked, shut within the first metres), wheels that turn and head lamps. Origin between
 * the wheels on the ground, front +Z, 3.1 × 11.1 × 3.15 m.
 *
 * Built by buildProps, parked at HERO_BUS with its flap open: `propsBuild.heroBus` (also `group.userData.heroBus` of the
 * 'props' group). `drive()` moves it and drops its parked collision (prism tag `hero_bus`), `park()` puts it back.
 */
export interface HeroBus {
  object: THREE.Group;
  /** engine flap, 0 closed … 1 open */
  setHatch(v: number): void;
  /** head and tail lamps with their pools of light, 0…1 */
  setLights(v: number): void;
  /** distance rolled in metres (turns the wheels) */
  setRoll(metres: number): void;
  /** it left its place: move it (true world pose, nose along yaw); the parked collision goes on the first call */
  drive(x: number, y: number, z: number, yaw: number): void;
  /** back in the bay, flap open, solid again (new game) */
  park(): void;
  /** engine running: body shake, call every frame with a running time in s; 0 = off */
  shake(t: number): void;
}
/** where it is parked (authored x, z): exactly the pose of the campaign's bus at the start of its route (sim/bus.ts place(0)) */
export const HERO_BUS = { x: 98, z: -98.5, yaw: Math.PI };
const AXLE_R = 0.49;

export async function createHeroBus(assets: Assets, busMat: THREE.MeshStandardMaterial, mats: SharedMats, col?: StaticCollision): Promise<HeroBus | null> {
  const gltf = await assets.gltf(`${import.meta.env.BASE_URL}models/props/college_bus_hero.glb`);
  if (!gltf) return null;
  const object = new THREE.Group();
  object.name = 'hero_bus';
  object.userData.noTerrain = true;
  object.userData.dynamic = true; // it drives off: not sorted into cells with what stands still
  const body = new THREE.Group();
  object.add(body);
  const root = gltf.scene.clone(true);
  root.updateMatrixWorld(true);
  const mat = busMat.clone();
  mat.onBeforeCompile = (sh) => injectWorldLighting(sh);
  mat.customProgramCacheKey = () => 'hero_bus_v1';
  const nodes: Record<string, THREE.Object3D> = {};
  for (const n of ['body', 'hatch', 'engine', 'wheels_f', 'wheels_r', 'door_f', 'door_r', 'glass', 'glass_door_f', 'glass_door_r']) {
    const o = root.getObjectByName(n);
    if (!o) continue;
    // quantised meshes may sit under the named node with a transform of their own: keep the node's origin as pivot
    const pivot = new THREE.Group();
    pivot.name = n;
    const org = PIVOT[n] ?? [0, 0, 0], glass = n.startsWith('glass');
    pivot.position.set(org[0], org[1], org[2]);
    const inv = new THREE.Matrix4().makeTranslation(-org[0], -org[1], -org[2]);
    o.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      const k = new THREE.Mesh(m.geometry, glass ? vehicleGlass() : mat);
      k.matrixAutoUpdate = false;
      k.matrix.multiplyMatrices(inv, m.matrixWorld);
      if (glass) k.renderOrder = 1; else k.castShadow = k.receiveShadow = true;
      pivot.add(k);
    });
    nodes[n] = pivot;
    (n.startsWith('wheels') ? object : body).add(pivot);
  }
  // lamps: self-lit discs over the painted ones, and pools of light on the road
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const disc = new THREE.CircleGeometry(1, 14);
  const lamps = new THREE.Group();
  const put = (g: THREE.BufferGeometry, m: THREE.Material, r: number, s: number, [x, y, z, nx, nz]: number[]): void => {
    const l = new THREE.Mesh(g, m);
    l.position.set(s * (x + nx * 0.031), y, z + nz * 0.031); l.rotation.y = Math.atan2(s * nx, nz); l.scale.setScalar(r); lamps.add(l);
  };
  for (const s of [-1, 1]) { // where tools/props/bus.py puts the lenses: x, y, z, direction
    put(disc, lampMat, 0.053, s, [0.9, 1.045, 5.263, 0.28, 0.96]); put(disc, lampMat, 0.047, s, [1.055, 1.075, 5.198, 0.5, 0.87]);
    for (const y of [1.13, 0.79]) put(disc, tailMat, 0.044, s, [1.135, y, -5.332, 0.3, -0.95]);
  }
  lamps.visible = false;
  body.add(lamps);
  const poolMat = mats.glow.clone();
  poolMat.vertexColors = false; poolMat.color.set(0xffe2b0); poolMat.opacity = 0;
  const pool = new THREE.PlaneGeometry(1, 1);
  pool.rotateX(-Math.PI / 2);
  const uv = pool.attributes.uv as THREE.BufferAttribute, r = GLOW_UV();
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * r[2], r[1] + uv.getY(i) * r[3]);
  const pm = new THREE.Mesh(pool, poolMat);
  pm.position.set(0, 0.07, 10.2); pm.scale.set(8, 1, 11); pm.visible = false;
  object.add(pm, new THREE.Mesh(underShade(...UNDER.bus), underShadeMaterial()));
  const hatch = (v: number) => { if (nodes.hatch) nodes.hatch.rotation.x = -1.72 * Math.min(1, Math.max(0, v)); };
  // the two leaves of the door swing in from their outer edges
  const door = (v: number) => { for (const k of ['', 'glass_']) { const f = nodes[`${k}door_f`], r = nodes[`${k}door_r`]; if (f) f.rotation.y = 1.45 * v; if (r) r.rotation.y = -1.45 * v; } };
  hatch(1); door(1);
  let solid = true;
  const setSolid = (on: boolean) => { if (on !== solid) { solid = on; for (const p of col?.prisms ?? []) if (p.tag === 'hero_bus') col!.setPrismEnabled(p.id, on); } };
  const park = () => { object.position.set(HERO_BUS.x, liftY(HERO_BUS.x, HERO_BUS.z) + 0.06, HERO_BUS.z); object.rotation.y = HERO_BUS.yaw; hatch(1); door(1); setSolid(true); };
  park();
  return {
    object,
    setHatch: hatch,
    park,
    drive(x, y, z, yaw) { setSolid(false); object.position.set(x, y + 0.06, z); object.rotation.y = yaw; },
    setLights(v) {
      lampMat.color.setRGB(3.4 * v, 3.0 * v, 2.3 * v);
      tailMat.color.setRGB(2.2 * v, 0.06 * v, 0.03 * v);
      poolMat.opacity = 0.55 * v;
      lamps.visible = pm.visible = v > 0.01;
    },
    setRoll(m) { door(Math.max(0, 1 - Math.abs(m) / 1.5)); for (const n of ['wheels_f', 'wheels_r']) if (nodes[n]) nodes[n].rotation.x = m / AXLE_R; },
    shake(t) { body.position.set(t ? Math.sin(t * 71) * 0.004 : 0, t ? Math.sin(t * 93) * 0.005 : 0, 0); body.rotation.z = t ? Math.sin(t * 57) * 0.0012 : 0; },
  };
}
// Blender (x, y, z) → glTF (x, z, −y): hinges and axles, HINGE in tools/props/bus.py
const DOOR_FRONT: [number, number, number] = [1.215, 1.4, 4.708], DOOR_REAR: [number, number, number] = [1.215, 1.4, 3.932];
const PIVOT: Record<string, [number, number, number]> = { hatch: [0, 1.555, 5.27], wheels_f: [0, 0.49, 3.3], wheels_r: [0, 0.49, -2.1], door_f: DOOR_FRONT, glass_door_f: DOOR_FRONT, door_r: DOOR_REAR, glass_door_r: DOOR_REAR };
import DECALS from './decals.json';
function GLOW_UV(): [number, number, number, number] { const [x, y, w, h] = (DECALS as Record<string, number[]>).glow; return [x / 1024, y / 1024, w / 1024, h / 1024]; }
