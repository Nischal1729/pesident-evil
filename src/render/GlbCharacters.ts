import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import { CROWD_N, newAnim, SCENE_BODY, type Look, type Survivor, type Zombie } from '../sim/actors';
import type { WeaponModels } from './Characters';
import { loadBody, shrinkTextures, type Body } from './chars/bodies';
import { ClipSet } from './chars/clips';
import { CharBatch, Crowd } from './chars/crowd';
import { characterUniforms } from './chars/material';
import { FaceSet } from './chars/faces';
import { NALL } from './chars/rig';
import { SurvivorView } from './chars/survivor';
import { newSkin, type CharContext, type Skin } from './chars/view';

/**
 * Character bodies (Microsoft Rocketbox avatars, MIT, rebuilt by tools/characters) and how a `Look` or an infected's
 * `variant` turns into one of them. Bodies are drawn in instanced batches (chars/crowd.ts) from one pose texture.
 */
export type Region = 'skin' | 'hair' | 'shirt' | 'pants' | 'shoes' | 'accessory' | 'eyes' | 'other';
export type LookColors = Partial<Record<Region, THREE.Color>> & { look?: Look };

export const HEIGHT = { male: 1.75, female: 1.62 } as const;

const PEOPLE = { male: ['s_m1', 's_m2', 's_m3', 's_m4'], female: ['s_f1', 's_f2', 's_f3', 's_f4', 's_f5'] } as const;
const CROWD = ['z_polo', 'z_tee', 'z_track', 'z_shirt', 'z_denim', 'z_staff', 'z_office', 'z_lab_m', 'z_garden', 'z_cardi', 'z_blouse', 'z_top', 'z_teacher', 'z_lab_f', 'z_cook'];
const SPECIAL = { spitter: 'z_spitter', screamer: 'z_screamer', bloater: 'z_bloater', riot: 'z_riot', brute: 'z_brute', crawler: 'z_crawler', proctor: 'z_proctor' } as const;
const GUARD = 's_guard', ROLES = ['s_driver', 's_nurse', 's_aunty'];
/** the faces of Rahul and Ananya, who are always beside the player: nobody else's */
const SQUAD = new Set(['s_m4', 's_f2']);
/** first names of the cast -> bodies in order of preference */
const CAST: Record<string, string[]> = { Hegde: ['s_m1'], 'Mr.': ['s_m1'], Nasreen: ['s_f5', 's_f3'], Manjunath: [GUARD], Irfan: ['s_m3', 's_m1'], Ananya: ['s_f2', 's_f3'], Rahul: ['s_m4', 's_m1', 's_m2'], Meera: ['s_f4'], Sister: ['s_nurse'], Leela: ['s_nurse'], Shanthamma: ['s_aunty'], Zoya: ['s_f3'], Kiran: ['s_m2'], Divya: ['s_f1'], Basavaraj: ['s_driver'] };

export function lookColors(look: Look, _zombie: boolean): LookColors {
  const c = (h: string): THREE.Color => new THREE.Color(h);
  return { skin: c(look.skin), hair: c(look.hair), shirt: c(look.shirt), pants: c(look.pants), shoes: c(look.shoes), accessory: look.accessory ? c(look.accessory) : undefined, look };
}

const _grey = new THREE.Color();
const rnd = (seed: number, k: number): number => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Clothes of the crowd: what students and staff wear, faded and dulled. */
const SHIRTS = ['#3d5f8f', '#8f3a34', '#b9b6a8', '#4a6b4e', '#a88540', '#5d4874', '#2b2c30', '#6f2c36', '#4f7f88', '#9a6238', '#6d6f73', '#a86f82', '#cfcabb', '#3a4a3c', '#7f8f9c'];
const PANTS = ['#2c3850', '#20252f', '#3f4854', '#5a5142', '#74664e', '#2a2a2b', '#475264', '#8a7d64'];
const SHOES = ['#c9c6bd', '#1f1f20', '#5a4230', '#3c4a63', '#77706a'];
const SKINS = ['#8d5a3b', '#a36a45', '#b77b52', '#7a4a2f', '#c68c62', '#6b3f28'];
const PACKS = ['#23262b', '#2c3a52', '#4a4d50', '#5b2f2c', '#39492f', '#1f4a54', '#6b5a3e'];
const LANYARDS = ['#c4571c', '#23407a', '#8c1f24', '#1d5a45', '#2a2a2c'];
const HAIRS = ['#0d0b0a', '#14100d', '#1b1410', '#2b2320'];
/** bodies whose clothes say who they were: these stay close to their own colours */
/** what may be woven into whose shirt (Skin.pattern) */
const WOVEN: Record<string, number[]> = { z_shirt: [1, 0, 2, 3], z_office: [3, 0, 2], z_staff: [0, 3, 2], z_blouse: [2, 0, 1], z_teacher: [0, 4], z_top: [0, 4] };
/** a step through n that visits all of them before one comes again */
const stride = (n: number): number => { for (let s = Math.max(1, Math.round(n * 0.38)); ; s++) { let a = s, b = n; while (b) [a, b] = [b, a % b]; if (a === 1) return s; } };
const UNIFORM = new Set(['z_lab_m', 'z_lab_f', 'z_cook', 'z_spitter', 'z_riot', 'z_proctor', 'z_garden']);

export class GlbCharacterLibrary {
  ready = false;
  bodies = new Map<string, Body>();
  clips: ClipSet | null = null;
  readonly uniforms = characterUniforms();
  readonly crowd = new Crowd(this.uniforms, NALL);
  private crowdIds: string[] = [];
  private warmed = false;
  private tokens = new Map<string, THREE.BufferGeometry>();

  /** `shrink` 2 or 4: smaller textures for low-end machines. */
  async load(assets: Assets, shrink = 1): Promise<boolean> {
    const ids = [...PEOPLE.male, ...PEOPLE.female, GUARD, ...ROLES, ...CROWD, ...Object.values(SPECIAL)];
    const faces = FaceSet.load(`${import.meta.env.BASE_URL}models/characters/faces.bin?v=1`);
    const [clips, ...bodies] = await Promise.all([ClipSet.load(`${import.meta.env.BASE_URL}models/characters/clips.bin?v=2`), ...ids.map((id) => loadBody(assets, id, id.startsWith('s_') ? faces : null))]);
    this.clips = clips;
    for (const b of bodies) if (b) this.bodies.set(b.id, b);
    if (shrink > 1) await Promise.all([...this.bodies.values()].map((b) => shrinkTextures(b, shrink)));
    this.crowdIds = CROWD.filter((id) => this.bodies.has(id));
    this.ready = !!clips && (['male', 'female'] as const).some((k) => PEOPLE[k].some((id) => this.bodies.has(id)));
    return this.ready;
  }

  has(key: string): boolean { return key === 'male' || key === 'female' || this.bodies.has(key); }

  /**
   * The body for a look: `seed` picks among the outfits of that sex, the named cast keep their own (campus security wears
   * the guard's uniform). Bodies in `taken` are avoided while there is another, so that a squad never shares one.
   */
  bodyForLook(look: Look, name = '', taken?: Set<string>): Body {
    const has = (id: string): boolean => this.bodies.has(id), free = (id: string): boolean => !taken?.has(id);
    const cast = CAST[name.split(' ')[0]]?.filter(has);
    if (cast?.length) return this.bodies.get(cast[0])!; // always their own face, in scenes and in play
    const own = (PEOPLE[look.body] as readonly string[]).filter((id) => has(id) && !SQUAD.has(id)), l = own.length ? own : [...this.bodies.keys()].filter((id) => id.startsWith('s_'));
    const at = Math.abs(Math.floor(look.seed ?? 0)) % l.length;
    for (let i = 0; i < l.length; i++) { const id = l[(at + i) % l.length]; if (free(id)) return this.bodies.get(id)!; }
    return this.bodies.get(l[at])!;
  }

  skinForLook(look: Look, guard = false): Skin {
    const s = newSkin();
    s.skin.set(look.skin); s.hair.set(look.hair); s.shirt.set(look.shirt); s.pants.set(look.pants); s.shoes.set(look.shoes);
    s.skin.multiplyScalar(0.74); // the swatches are sRGB colours of a lit face
    const sl = s.skin.r * 0.21 + s.skin.g * 0.72 + s.skin.b * 0.07; if (sl < 0.12) s.skin.multiplyScalar((0.056 + sl * 0.533) / sl); // (no skin is as dark as the darkest swatches would make it)
    for (const c of [s.shirt, s.pants, s.shoes]) { const l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07; c.lerp(_grey.setRGB(l, l, l), 0.12).multiplyScalar(0.85); }
    s.hat.set(guard ? look.shirt : (look.accessory ?? look.pants));
    s.seed = ((look.seed ?? 0) * 0.137) % 1;
    s.age = look.marks?.age ?? 0; s.bindi = !!look.marks?.bindi; s.glasses = !!look.marks?.glasses;
    s.cut = look.marks?.cut ?? Math.floor(rnd(look.seed ?? 0, 5) * 12);
    if (look.body === 'female') s.trim = 0.3 * rnd(look.seed ?? 0, 6);
    if (!guard) {
      if (look.accessory) s.lanyard = new THREE.Color(look.accessory);
      if (rnd(look.seed ?? 0, 3) < 0.6) s.pack = new THREE.Color(PACKS[Math.floor(rnd(look.seed ?? 0, 4) * PACKS.length)]);
    }
    return s;
  }

  /** Standing height before the actor's own scale. */
  heightForZombie(z: Zombie, b: Body): number { return z.type === 'proctor' ? 2.33 : z.type === 'riot' ? 1.84 : b.female ? 1.66 : HEIGHT.male; }

  bodyForZombie(z: Zombie): Body {
    const sp = SPECIAL[z.type as keyof typeof SPECIAL];
    if (sp && this.bodies.has(sp)) return this.bodies.get(sp)!;
    if (z.variant >= SCENE_BODY) { const b = this.bodies.get(CROWD[(z.variant - SCENE_BODY) % CROWD_N]); if (b) return b; } // chosen for a scene (encore.ts)
    // numbers follow one another as they come: taken in turn, nobody stands beside a twin
    const n = this.crowdIds.length;
    if (n) return this.bodies.get(this.crowdIds[(Math.abs(z.id) * stride(n)) % n])!;
    return [...this.bodies.values()][0];
  }

  /** Clothes, dirt and wounds of one infected, from its number (body, shirt: no two alike in a row) and its `variant`. */
  skinForZombie(z: Zombie, b: Body): Skin {
    const s = newSkin(), v = z.variant, pick = (a: string[], k: number): string => a[Math.floor(rnd(v, k) * a.length) % a.length];
    const own = UNIFORM.has(b.id);
    const set = (c: THREE.Color, k: 'shirt' | 'pants' | 'shoes' | 'hat', pal: string[], q: number, turn = -1): void => {
      if ((own || (turn < 0 ? rnd(v, q) < 0.3 : turn % 4 === 3)) && b.avg[k]) c.copy(b.avg[k]!); else c.set(turn < 0 ? pick(pal, q + 1) : pal[(turn * 4 + b.id.charCodeAt(2) + b.id.length * 5) % pal.length]);
      const l = c.r * 0.21 + c.g * 0.72 + c.b * 0.07, dull = 0.22;
      c.setRGB(c.r + (l * 1.05 - c.r) * dull, c.g + (l - c.g) * dull, c.b + (l * 0.9 - c.b) * dull).multiplyScalar(0.6 + 0.3 * rnd(v, q + 2)); // faded, and grey with dust
    };
    const turn = Math.floor(Math.abs(z.id) / Math.max(1, this.crowdIds.length));
    set(s.shirt, 'shirt', SHIRTS, 31, turn); set(s.pants, 'pants', PANTS, 41); set(s.shoes, 'shoes', SHOES, 51); set(s.hat, 'hat', SHIRTS, 61);
    s.skin.set(pick(SKINS, 71));
    s.hair.set(pick(HAIRS, 81));
    s.seed = rnd(v, 91);
    s.cut = Math.floor(rnd(v, 82) * 12);
    if (b.female) s.trim = 0.4 * rnd(v, 83);
    const weaves = WOVEN[b.id];
    if (weaves) s.pattern = weaves[(turn + Math.floor(rnd(v, 84) * 1.5)) % weaves.length];
    s.grime = 0.25 + 0.6 * rnd(v, 92);
    s.blood = 0.34 + 0.4 * rnd(v, 93) ** 1.8;
    s.wound = 0.35 + 0.65 * rnd(v, 94);
    s.infection = 0.78 + 0.22 * rnd(v, 95);
    s.eyes = 1;
    if (z.type === 'walker' || z.type === 'runner') {
      if (rnd(v, 96) < (own ? 0.05 : 0.3)) s.pack = new THREE.Color(pick(PACKS, 97)).multiplyScalar(0.7);
      if (rnd(v, 98) < 0.45) s.lanyard = new THREE.Color(pick(LANYARDS, 99)).multiplyScalar(0.7);
    } else if (z.type === 'proctor') s.lanyard = new THREE.Color('#8c1f24');
    switch (z.type) {
      case 'runner': s.blood += 0.12; s.infection *= 0.9; break;
      case 'spitter': s.eyes = 0.8; s.skin.set('#b98a62'); break;
      case 'screamer': s.skin.set('#c29a78'); s.infection = 1; s.blood = 0.34; break;
      case 'brute': s.wound = 0.9; s.blood = 0.5; break;
      case 'proctor': s.shirt.set('#4a4c50'); s.pants.set('#1c1d20'); s.grime = 0.2; s.blood = 0.36; s.wound = 0.5; s.eyes = 1.6; break;
      case 'bloater': s.skin.set('#b08a68'); s.wound = 0.8; s.blood = 0.4; break;
      case 'crawler': s.blood = 0.72; s.wound = 0.95; s.grime = 0.8; break;
      default: break;
    }
    return s;
  }

  /** @deprecated kept for callers that recolour by swapping geometries: a token that carries the look. */
  variant(key: string, colors: LookColors, _seed = 0): THREE.BufferGeometry {
    const look = colors.look, id = `${key}|${look ? JSON.stringify(look) : ''}`;
    let g = this.tokens.get(id);
    if (!g) {
      if (this.tokens.size > 200) this.tokens.clear();
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      g.userData = { key, look };
      this.tokens.set(id, g);
    }
    return g;
  }

  /**
   * A body that animates itself, for the character screen: put `root` anywhere in the scene. Assigning another
   * `variant` geometry to `mesh` changes its look. The first call also carries one mesh of every character shader, so
   * that rendering it once compiles them all.
   */
  instantiate(key: string, geometry: THREE.BufferGeometry): { root: THREE.Object3D; mesh: THREE.SkinnedMesh; bones: Map<string, THREE.Bone>; template: { height: number; clips: Map<string, THREE.AnimationClip> } } {
    const root = new THREE.Group();
    const mesh = new PreviewMesh(this, root, key === 'female' ? 'female' : 'male', geometry);
    root.add(mesh);
    if (!this.warmed) {
      this.warmed = true;
      const row = this.crowd.infected.alloc();
      const done = new Set<string>();
      for (const b of this.bodies.values()) {
        const { mat, depth } = this.crowd.materials(b), k = mat.customProgramCacheKey();
        if (done.has(k)) continue;
        done.add(k);
        const w = new CharBatch(b, b.lods.length - 1, mat, depth);
        w.begin(); w.add(0); w.addShadow(0); w.end();
        root.add(w.mesh);
      }
      this.crowd.infected.release(row);
    }
    return { root, mesh: mesh as unknown as THREE.SkinnedMesh, bones: new Map(), template: { height: HEIGHT[key === 'female' ? 'female' : 'male'], clips: new Map([['Idle', new THREE.AnimationClip('Idle', 1, [])]]) } };
  }
}

/** The stand-in a preview is steered by (its geometry carries the look) and the body drawn for it. */
class PreviewMesh extends THREE.Mesh {
  readonly isSkinnedMesh = true;
  private token: THREE.BufferGeometry;
  private batch: CharBatch | null = null;
  private view: PreviewView | null = null;
  private last = 0;

  constructor(private lib: GlbCharacterLibrary, private holder: THREE.Group, private sex: 'male' | 'female', geometry: THREE.BufferGeometry) {
    super(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.token = geometry;
    this.name = 'preview';
    this.visible = false; // never drawn itself
    Object.defineProperty(this, 'geometry', { get: () => this.token, set: (g: THREE.BufferGeometry) => { this.token = g; this.build(); } });
    this.build();
  }

  private build(): void {
    this.batch?.dispose();
    this.view?.dispose();
    const look = (this.token.userData.look as Look | undefined) ?? { body: this.sex, skin: '#a36a45', hair: '#161210', shirt: '#2f5d9b', pants: '#2b3a55', shoes: '#222222', seed: 0 } as Look;
    const { lib } = this, b = lib.bodyForLook(look), { mat, depth } = lib.crowd.materials(b);
    this.view = new PreviewView(lib, b, lib.skinForLook(look), this.holder);
    const c = (this.batch = new CharBatch(b, 0, mat, depth));
    c.begin(); c.add(this.view.row); c.addShadow(this.view.row); c.end();
    c.mesh.matrixWorldAutoUpdate = false; // posed in world space
    this.holder.add(c.mesh);
    const shadow = c.mesh.onBeforeShadow;
    const tick = (): void => {
      const now = performance.now();
      if (now - this.last < 2) return;
      this.view!.tick(Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
      lib.crowd.people.commit();
    };
    c.mesh.onBeforeShadow = (...a) => { tick(); shadow.apply(c.mesh, a); };
    c.mesh.onBeforeRender = tick;
  }

}

class PreviewView extends SurvivorView {
  constructor(lib: GlbCharacterLibrary, b: Body, skin: Skin, private at: THREE.Object3D) {
    const v = (): THREE.Vector3 => new THREE.Vector3();
    const actor = { id: 0, kind: 'player', pos: v(), prev: v(), vel: v(), yaw: 0, prevYaw: 0, scale: 1, anim: newAnim(), mantle: null } as unknown as Survivor;
    const ctx: CharContext = { crowd: lib.crowd, clips: lib.clips!, ground: () => 0, focus: null, physics: null };
    super(actor, b, ctx, b.female ? HEIGHT.female : HEIGHT.male, skin, null as unknown as WeaponModels);
  }

  tick(dt: number): void {
    const m = this.at.matrixWorld.elements, p = this.actor.pos.set(m[12], m[13], m[14]);
    this.actor.prev.copy(p);
    this.actor.yaw = this.actor.prevYaw = Math.atan2(m[8], m[10]) - Math.PI;
    this.update(dt, 1, p, 100);
    this.trailHair(dt);
  }
}
