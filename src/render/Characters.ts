import * as THREE from 'three';
import { setWeaponTier } from './weaponTiers';
import type { Assets } from '../core/Assets';
import type { QualityProfile } from '../core/Settings';
import type { Look, Survivor, Zombie } from '../sim/actors';
import type { World } from '../sim/World';
import { WEAPONS, type WeaponId } from '../sim/weapons';
import { worldUniforms } from '../world/materials';
import { frame } from './frame';
import { HEIGHT, type GlbCharacterLibrary } from './GlbCharacters';
import { SurvivorView } from './chars/survivor';
import { ZombieView } from './chars/zombie';
import type { CharContext, CharView } from './chars/view';
import type { Physics } from './phys/Physics';

/** Weapon GLBs (from tools/blender/weapons.py). Barrel −Z, origin at grip. */
export class WeaponModels {
  private src = new Map<WeaponId, THREE.Object3D>();
  async load(assets: Assets): Promise<void> {
    const ids = Object.keys(WEAPONS) as WeaponId[];
    await Promise.all(ids.map(async (id) => {
      const file = id === 'bat' ? 'cricket_bat' : id;
      const g = await assets.gltf(`${import.meta.env.BASE_URL}models/weapons/${file}.glb`);
      if (g) {
        g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = o.receiveShadow = true; } });
        this.src.set(id, g.scene);
      }
    }));
  }
  /** A weapon model showing the parts of its workbench tier (1..3); setWeaponTier() switches a live one. */
  create(id: WeaponId, tier = 1): THREE.Object3D {
    // until a weapon has its own model it borrows its nearest relative's
    const s = this.src.get(id) ?? this.src.get(({ revolver: 'pistol', lmg: 'rifle', crossbow: 'shotgun', arcgun: 'smg' } as Partial<Record<WeaponId, WeaponId>>)[id] ?? id);
    if (s) return setWeaponTier(s.clone(true), tier);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, id === 'pistol' ? 0.22 : 0.8), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    m.position.z = id === 'pistol' ? -0.08 : -0.3;
    const g = new THREE.Group();
    g.add(m);
    return g;
  }
  muzzleOf(obj: THREE.Object3D): THREE.Object3D | null {
    return obj.getObjectByName('muzzle') ?? null;
  }
}

const SHIRTS = ['#2f5d9b', '#b8382f', '#f2f2ee', '#3c7d4a', '#d9a441', '#6a3f8f', '#1d1d1f', '#8c1d2c', '#4aa3b5', '#c96f2c', '#7a7a7a', '#e37fa0'];
const PANTS = ['#2b3a55', '#1f2733', '#3d4a5c', '#50473a', '#6b5b43', '#262626', '#44546a'];
const SKINS = ['#8d5a3b', '#a36a45', '#b77b52', '#7a4a2f', '#c68c62', '#6b3f28'];
const HAIRS = ['#161210', '#1f1712', '#2b1d14', '#0e0c0b'];

export function randomStudentLook(seed: number, body?: 'male' | 'female'): Look {
  const r = (n: number) => Math.abs(Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1;
  const b = body ?? (r(1) < 0.4 ? 'female' : 'male');
  return {
    body: b,
    skin: SKINS[Math.floor(r(2) * SKINS.length)],
    hair: HAIRS[Math.floor(r(3) * HAIRS.length)],
    shirt: SHIRTS[Math.floor(r(4) * SHIRTS.length)],
    pants: b === 'female' && r(5) < 0.4 ? ['#d9c7a3', '#f0e6d2', '#3d4a5c'][Math.floor(r(6) * 3)] : PANTS[Math.floor(r(5) * PANTS.length)],
    shoes: ['#f2f2f2', '#222222', '#6b4a2e', '#3b5a8a'][Math.floor(r(7) * 4)],
    accessory: r(8) < 0.6 ? '#2d59a8' : undefined,
    seed,
  };
}

const _m = new THREE.Matrix4();
const _s = new THREE.Sphere();

/**
 * Keeps the drawn characters in step with the simulation: one view per actor (pose, weapon, effects), one instanced
 * draw per body and level of detail. Everything is posed in world space on the CPU and uploaded as one small texture.
 */
export class CharacterManager {
  views = new Map<number, SurvivorView | ZombieView>();
  group = new THREE.Group();
  private ctx: CharContext | null = null;
  private frustum = new THREE.Frustum();
  private seen = new Set<number>();
  /** cutscene cast, posed by src/story/Cutscenes.ts */
  extras: CharView[] = [];
  /** a cutscene shows its own cast only */
  hideWorld = false;
  get context(): CharContext | null { return this.ctx; }

  constructor(scene: THREE.Scene, private weapons: WeaponModels, private q: QualityProfile, private lib: GlbCharacterLibrary | null = null) {
    this.group.name = 'characters';
    scene.add(this.group);
    if (lib?.ready) {
      this.group.add(lib.crowd.group);
      this.ctx = { crowd: lib.crowd, clips: lib.clips!, ground: () => 0, focus: null, physics: null };
    }
  }

  setQuality(q: QualityProfile): void { this.q = q; }

  set physics(p: Physics | null) { if (this.ctx) this.ctx.physics = p; }
  /** 0..1: strength of the warm edge light on infected (Settings.outlines). */
  /** The player's head while the shoulder camera is on (null in cutscenes and menus): see CharContext.focus. */
  set focus(f: THREE.Vector3 | null) { if (this.ctx) this.ctx.focus = f; }
  set highlight(k: number) { if (this.lib) this.lib.uniforms.uChHighlight.value = k; }
  get highlight(): number { return this.lib?.uniforms.uChHighlight.value ?? 0; }

  private makeSurvivor(s: Survivor): SurvivorView {
    const lib = this.lib!, taken = new Set<string>();
    // players look as they chose; the rest of the squad takes a body nobody else has
    if (s.kind !== 'player') for (const v of this.views.values()) if (v instanceof SurvivorView) taken.add(v.body.id);
    const b = lib.bodyForLook(s.look, s.kind === 'player' ? '' : s.name, taken);
    return new SurvivorView(s, b, this.ctx!, b.female ? HEIGHT.female : HEIGHT.male, lib.skinForLook(s.look, b.id === 's_guard'), this.weapons);
  }

  private makeZombie(z: Zombie): ZombieView {
    const lib = this.lib!, b = lib.bodyForZombie(z);
    return new ZombieView(z, b, this.ctx!, lib.heightForZombie(z, b), lib.skinForZombie(z, b));
  }

  /** No game is on: only the cast of the title (Cutscenes.title). */
  still(dt: number): void {
    const { ctx, lib } = this; if (!ctx || !lib) return;
    lib.uniforms.uChTime.value = (lib.uniforms.uChTime.value + dt) % 1000; lib.uniforms.uChNight.value = worldUniforms.uNight.value; lib.uniforms.uChTaa.value = frame.taa ? 1 + (frame.no % 16) : 0;
    lib.crowd.begin();
    const cam = lib.crowd.camera; if (cam) this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const v of this.extras) this.draw(v, dt);
    lib.crowd.end();
  }

  sync(world: World, alpha: number, dt: number, camPos: THREE.Vector3): void {
    const ctx = this.ctx, lib = this.lib;
    if (!ctx || !lib) return;
    const q = this.q, near = q.animLodNear, crowd = lib.crowd, seen = this.seen;
    if (world.collision) { const c = world.collision; ctx.ground = (x, z, y) => c.groundAt(x, z, y); }
    lib.uniforms.uChTime.value = (lib.uniforms.uChTime.value + dt) % 1000;
    lib.uniforms.uChNight.value = worldUniforms.uNight.value;
    lib.uniforms.uChTaa.value = frame.taa ? 1 + (frame.no % 16) : 0;
    seen.clear();
    crowd.begin();
    const cam = crowd.camera;
    if (cam) this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const s of world.survivors) {
      seen.add(s.id);
      let v = this.views.get(s.id) as SurvivorView | undefined;
      if (!v) { v = this.makeSurvivor(s); this.views.set(s.id, v); this.group.add(v.root); }
      v.update(dt, alpha, camPos, near);
      if (!this.hideWorld) this.draw(v, dt);
    }
    for (const z of world.zombies) {
      seen.add(z.id);
      let v = this.views.get(z.id) as ZombieView | undefined;
      if (!v) { v = this.makeZombie(z); this.views.set(z.id, v); this.group.add(v.root); }
      v.update(dt, alpha, camPos, near);
      if (!this.hideWorld) this.draw(v, dt);
    }
    if (this.views.size > seen.size) for (const [id, v] of this.views) if (!seen.has(id)) { v.dispose(); this.views.delete(id); }
    // a long lens brings the cast of a scene closer than they stand
    const zoom = cam && this.extras.length ? Math.min(1, Math.max(0.25, Math.tan(((cam as THREE.PerspectiveCamera).fov * Math.PI) / 360) / 0.52)) : 1;
    for (const v of this.extras) this.draw(v, dt, zoom);
    crowd.end();
  }

  /** Put a character into the batch for its distance, and into the shadow pass when it is close. */
  private draw(v: CharView, dt: number, zoom = 1): void {
    if (v.row < 0 || v.dissolve >= 1) return;
    v.trailHair(dt);
    v.swingBags(dt);
    const crowd = this.lib!.crowd, d = v.distance * zoom, q = this.q, far = v.body.infected ? 1 : 1.5, k = (q.animLodNear / 30) * far;
    v.liven(dt, (8 * k) / zoom);
    // the camera is the last frame's: allow for a fast turn
    const p = v.root.position, f = v.fallen;
    if (f) _s.center.set(f.cx, f.cy, f.cz); else _s.center.set(p.x, p.y + 0.9 * v.scale, p.z);
    _s.radius = (f ? f.reach + 0.3 : v.radius) + d * 0.14;
    const seen = !crowd.camera || this.frustum.intersectsSphere(_s);
    const lod = d < 8 * k ? 0 : d < 21 * k ? 1 : 2;
    if (seen) crowd.batch(v.body, lod).add(v.row);
    if (d < q.characterShadowDistance) crowd.batch(v.body, d < 6 * k ? 1 : 2).addShadow(v.row);
  }

  view(id: number): SurvivorView | ZombieView | undefined { return this.views.get(id); }
}
