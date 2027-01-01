import * as THREE from 'three';
import type { QualityProfile } from '../core/Settings';
import { ParticleLayer, PSpec, PMode, FLIP, PARTICLE_LIGHTS, makeParticleMaterial, type SharedParticleUniforms } from './fx/ParticleLayer';
import { DecalLayer, DSpec } from './fx/DecalLayer';
import { ChunkLayer, CSpec, Chunk } from './fx/ChunkLayer';
import { LightLayer } from './fx/LightLayer';
import { AreaLayer, Area } from './fx/AreaLayer';
import { DepthGrab } from './fx/DepthGrab';
import { makeDecalAtlas, makeParticleAtlas, PT, DT } from './fx/textures';
import { ThrownBottles } from './Grenades';

/**
 * Combat visual effects: muzzle flashes, tracers, impacts, blood and gore, explosions, fire, smoke, acid, gas, lightning.
 *
 * Rendering budget: at most 7 draw calls (decals, floor areas, effect lights, volumes, lit particles, glowing particles,
 * solid chunks), each hidden while empty. Everything moves on the GPU from its spawn state (see fx/*Layer.ts); spawning
 * writes a few floats into preallocated ring buffers and `update` uploads only the slots written that frame.
 * Effects cast light through LightLayer, never through THREE lights, so an idle Fx costs the scene nothing.
 * No allocations in `update` or any spawn method.
 *
 * Heights are world heights. Where something must land on a floor (blood, cases, drops), the floor comes from `probe`
 * (set it to the world's Collision); without one it is estimated from the point itself.
 */

/** The part of sim/Collision the effects use. */
export interface FxProbe {
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, out?: undefined, bullet?: boolean): { dist: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; surface: string } | null;
  groundAt(x: number, z: number, maxY: number): number;
}

interface FlashProfile { ball: number; flame: number; prongs: number; star: number; smoke: number; puff: number; light: number; sparks: number; tracer: number }

const FLASH: Record<string, FlashProfile> = {
  pistol: { ball: 0, flame: 0.26, prongs: 1, star: 0.3, smoke: 2, puff: 0.36, light: 0.8, sparks: 1, tracer: 0.6 },
  revolver: { ball: 0.7, flame: 0.52, prongs: 3, star: 0.52, smoke: 4, puff: 0.62, light: 1.5, sparks: 6, tracer: 0.9 },
  smg: { ball: 0, flame: 0.3, prongs: 2, star: 0.34, smoke: 1.5, puff: 0.36, light: 0.8, sparks: 1.5, tracer: 0.7 },
  rifle: { ball: 0, flame: 0.52, prongs: 4, star: 0.46, smoke: 2, puff: 0.5, light: 1.1, sparks: 3, tracer: 1 },
  lmg: { ball: 0.45, flame: 0.62, prongs: 5, star: 0.55, smoke: 2, puff: 0.6, light: 1.3, sparks: 4, tracer: 1.15 },
  shotgun: { ball: 1.0, flame: 0.85, prongs: 4, star: 0.68, smoke: 6, puff: 0.85, light: 1.9, sparks: 14, tracer: 0.45 },
};

// Tiered budgets, picked from QualityProfile.dynamicLights (2 low, 4 medium, 6 high, 8 ultra).
const LIT = [320, 700, 1200, 1600];
const GLOW = [320, 640, 1100, 1500];
const VOLUMES = [90, 180, 320, 440];
const CHUNKS = [40, 90, 170, 240];
const DECALS = [60, 130, 220, 300];
const DETAIL = [0.5, 0.75, 1, 1.15];
const DECAL_LIFE = [25, 35, 50, 70];
/** road and ground meshes sit up to ~6 cm above the collision floor the sim reports: decals stay above them */
const LIFT = 0.06;

const BLOOD = [0.085, 0.0042, 0.0034] as const;
const BLOOD_MIST = [0.13, 0.014, 0.012] as const;
const BLOOD_DECAL = [0.075, 0.0032, 0.0026] as const;
const BLOOD_POOL = [0.046, 0.002, 0.0017] as const;

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const chance = (p: number): boolean => Math.random() < p;
const TAU = Math.PI * 2;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _t1 = new THREE.Vector3();
const _t2 = new THREE.Vector3();
const _cam = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();
const _px = new THREE.Vector2();

type EmitterKind = 'fire' | 'gas' | 'acid' | 'column' | 'embers';
interface Emitter { on: boolean; id: number; kind: EmitterKind; x: number; y: number; z: number; r: number; h: number; t: number; a0: number; a1: number; a2: number; sun: number }
interface Later { at: number; kind: 0 | 1 | 2; x: number; y: number; z: number; dx: number; dz: number }

function dragY(t: number, y0: number, vy: number, g: number, k: number): number {
  const e = Math.exp(-k * t);
  return y0 - (g / k) * t + ((vy + g / k) * (1 - e)) / k;
}

export class Fx {
  /** Set to the world's collision: blood reaches the walls behind, cases and drops land on the right floor. */
  probe: FxProbe | null = null;
  /** Master multiplier on spawn counts (debug / perf tuning). */
  detail: number;
  /** slow drift of all rising smoke (m/s) */
  readonly wind = new THREE.Vector3(0.55, 0, 0.25);

  private time = 0;
  private far = 1;
  private tier: number;
  private bloom: boolean;
  private decalLife: number;
  private sun: THREE.DirectionalLight | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  private sunW = new THREE.Vector3(0, 1, 0);
  private day = 1;

  private vol: ParticleLayer;
  private alpha: ParticleLayer;
  private add: ParticleLayer;
  private decals: DecalLayer;
  private chunks: ChunkLayer;
  private lights: LightLayer;
  private areas: AreaLayer;
  private depth = new DepthGrab();
  private bottles: ThrownBottles;
  private mat: THREE.ShaderMaterial;
  private pTex: THREE.DataTexture;
  private dTex: THREE.DataTexture;
  private flip: THREE.Texture;
  private shared: SharedParticleUniforms;
  private p = new PSpec();
  private d = new DSpec();
  private c = new CSpec();

  private emitters: Emitter[] = [];
  private later: Later[] = [];
  private warm = 4;
  private lastMuzzle = new THREE.Vector3(0, -1e4, 0);
  private lastMuzzleT = -10;
  private lastWeapon = 'rifle';
  private lastHit = new THREE.Vector3(0, -1e4, 0);
  private shots = 0;
  private sunX = 1e9; private sunY = 0; private sunZ = 0; private sunT = -10; private sunV = 0.6;

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, quality: QualityProfile) {
    const dl = quality.dynamicLights;
    const tier = (this.tier = dl <= 2 ? 0 : dl <= 4 ? 1 : dl <= 6 ? 2 : 3);
    this.detail = DETAIL[tier];
    this.decalLife = DECAL_LIFE[tier];
    this.bloom = quality.bloom;

    // one-off procedural generation at init (~20 ms for 512, ~50-70 ms for 1024 cold)
    this.pTex = makeParticleAtlas(512);
    this.dTex = makeDecalAtlas(tier === 0 ? 512 : 1024);
    this.flip = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    this.flip.needsUpdate = true;

    this.shared = {
      uTime: { value: 0 },
      uPixel: { value: 0.001 },
      uWind: { value: this.wind },
      uSoft: { value: 0 },
      uDepth: { value: null },
      uDepthInfo: { value: this.depth.info },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(1.2, 1.1, 0.95) },
      uSky: { value: new THREE.Color(0.5, 0.52, 0.56) },
      uGnd: { value: new THREE.Color(0.25, 0.22, 0.18) },
      uLPos: { value: Array.from({ length: PARTICLE_LIGHTS }, () => new THREE.Vector4(0, -1e4, 0, 1)) },
      uLCol: { value: Array.from({ length: PARTICLE_LIGHTS }, () => new THREE.Color(0, 0, 0)) },
      uFlip: { value: this.flip },
      uMap: { value: this.pTex },
    };
    this.mat = makeParticleMaterial(this.shared);
    const before = (r: THREE.WebGLRenderer, c: THREE.Camera) => {
      const ok = this.depth.grab(r, c);
      this.shared.uSoft.value = ok ? 1 : 0;
      this.shared.uDepth.value = this.depth.texture;
      // size of a pixel at 1 m: keeps sparks, drops and tracers from falling between pixels
      r.getDrawingBufferSize(_px);
      this.shared.uPixel.value = 2 / ((c as THREE.PerspectiveCamera).projectionMatrix.elements[5] * Math.max(1, _px.y));
    };
    this.vol = new ParticleLayer(VOLUMES[tier], this.mat, 'fx-volumes', 9, before);
    this.alpha = new ParticleLayer(LIT[tier], this.mat, 'fx-lit', 10, before);
    this.add = new ParticleLayer(GLOW[tier], this.mat, 'fx-glow', 20, before);
    this.decals = new DecalLayer(DECALS[tier], this.dTex, this.shared.uTime);
    this.chunks = new ChunkLayer(CHUNKS[tier], this.shared.uTime);
    this.lights = new LightLayer(tier, this.shared, this.depth);
    this.areas = new AreaLayer(this.shared);
    this.bottles = new ThrownBottles(scene);
    scene.add(this.decals.mesh, this.chunks.mesh, this.areas.mesh, this.lights.mesh, this.vol.mesh, this.alpha.mesh, this.add.mesh);
    for (let i = 0; i < 40; i++) this.emitters.push({ on: false, id: -1, kind: 'fire', x: 0, y: 0, z: 0, r: 1, h: 0, t: 0, a0: 0, a1: 0, a2: 0, sun: 0.6 });
    for (let i = 0; i < 16; i++) this.later.push({ at: -1, kind: 0, x: 0, y: 0, z: 0, dx: 0, dz: 0 });
    this.warmUp();

    new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/fx/${tier <= 1 ? 'flip_low' : 'flip'}.webp`, (t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.name = 'fx-flip';
      this.flip.dispose();
      this.flip = this.shared.uFlip.value = t;
      this.warm = 4;
    }, undefined, () => console.warn('[fx] flipbooks missing: fire and smoke will be invisible'));
  }

  // ----------------------------------------------------------------------------------------------
  // shooting
  // ----------------------------------------------------------------------------------------------

  muzzleFlash(pos: THREE.Vector3, dir: THREE.Vector3, weapon: string): void {
    this.lastWeapon = weapon;
    this.lastMuzzle.copy(pos);
    this.lastMuzzleT = this.time;
    this.shots++;
    const lod = this.lod(pos);
    const x = pos.x, y = pos.y, z = pos.z, dx = dir.x, dy = dir.y, dz = dir.z;
    if (lod <= 0) return;
    if (weapon === 'crossbow') { // a puff of dust off the string
      this.puff(this.alpha, x, y, z, dx * 1.2, 0.2, dz * 1.2, 0.08, 0.4, 0.5, 0.5, 0.48, 0.45, 0.16, 5, -0.1);
      return;
    }
    if (weapon === 'arcgun') { this.arcFlash(x, y, z, dx, dy, dz, lod); return; }
    const f = FLASH[weapon] ?? FLASH.rifle;
    const p = this.p;
    const near = lod > 0.9;
    const sun = this.sunAt(x, y, z);
    // smoke first: it stays when the flash is gone
    const ns = this.count(f.smoke, lod);
    for (let i = 0; i < ns; i++) {
      const k = rand(0.05, 0.4), sp = rand(0.5, 2.4) * (1 + f.ball);
      this.puff(this.alpha, x + dx * k, y + dy * k, z + dz * k, dx * sp + rand(-0.2, 0.2), dy * sp + rand(0.05, 0.3), dz * sp + rand(-0.2, 0.2),
        f.puff * 0.25, f.puff * rand(0.9, 1.5), rand(0.9, 1.8), 0.62, 0.61, 0.59, rand(0.16, 0.3), 3, -0.22, -1000, sun);
    }
    const I = 1 + 0.25 * (1 - this.day);
    // glow around the muzzle
    p.reset(); p.emissive = true;
    p.px = x + dx * f.star * 0.3; p.py = y + dy * f.star * 0.3; p.pz = z + dz * f.star * 0.3;
    p.life = 0.055; p.size0 = f.star * (this.bloom ? 1.7 : 2.6); p.size1 = p.size0 * 1.25;
    p.r = 1.1 * I; p.g = 0.5 * I; p.b = 0.16 * I; p.a = 0.6; p.tile = PT.SOFT; p.fadeOut = 0.1;
    this.add.emit(p);
    // jets: one along the barrel, the rest through the slots of the flash hider
    const roll = rand(0, TAU);
    this.basis(dir);
    for (let i = 0; i < f.prongs; i++) {
      const len = f.flame * (i === 0 ? rand(0.85, 1.25) : rand(0.4, 0.75));
      const a = roll + (i / Math.max(1, f.prongs - 1)) * TAU, s = i === 0 ? 0.04 : rand(0.5, 0.95);
      const c = Math.cos(a) * s, q = Math.sin(a) * s;
      _v1.set(dx + _t1.x * c + _t2.x * q, dy + _t1.y * c + _t2.y * q, dz + _t1.z * c + _t2.z * q).normalize();
      p.reset(); p.emissive = true;
      p.px = x - dx * 0.02; p.py = y - dy * 0.02; p.pz = z - dz * 0.02;
      p.vx = _v1.x * len; p.vy = _v1.y * len; p.vz = _v1.z * len;
      p.mode = PMode.AXIAL;
      p.life = rand(0.034, 0.055);
      p.size0 = len * (i === 0 ? rand(0.4, 0.55) : rand(0.3, 0.42)); p.size1 = p.size0 * 1.2;
      const g = rand(3.4, 5) * I;
      p.r = g; p.g = g * 0.66; p.b = g * 0.34; p.a = 1;
      p.tile = i === 0 ? PT.FLAME_B : PT.FLAME_A; p.fadeOut = 0.35;
      this.add.emit(p);
    }
    // front star
    p.reset(); p.emissive = true;
    p.px = x + dx * f.star * 0.12; p.py = y + dy * f.star * 0.12; p.pz = z + dz * f.star * 0.12;
    p.life = rand(0.034, 0.05); p.size0 = f.star * rand(0.85, 1.15); p.size1 = p.size0 * 1.3; p.rot = rand(0, TAU);
    const g = rand(3.6, 5) * I;
    p.r = g; p.g = g * 0.74; p.b = g * 0.44; p.a = 1; p.tile = chance(0.5) ? PT.STAR_A : PT.STAR_B; p.fadeOut = 0.3;
    this.add.emit(p);
    // a rolling ball of burning powder for the big ones
    if (f.ball > 0 && near) {
      for (let i = 0; i < 2; i++) {
        p.reset(); p.emissive = true;
        const k = f.ball * (0.22 + i * 0.3);
        p.px = x + dx * k; p.py = y + dy * k; p.pz = z + dz * k;
        p.vx = dx * 3; p.vy = dy * 3 + 0.3; p.vz = dz * 3; p.drag = 8;
        p.life = rand(0.12, 0.17); p.size0 = f.ball * 0.9; p.size1 = f.ball * (1.5 - i * 0.35); p.rot = rand(0, TAU);
        p.r = p.g = p.b = 1.5 * I; p.a = 0.85; p.tile = FLIP.EXPLOSION; p.fadeOut = 0.35;
        this.add.emit(p);
      }
    }
    // burning powder grains
    const ng = this.count(f.sparks, lod);
    for (let i = 0; i < ng; i++) {
      this.cone(_v1, dir, 0.3);
      const sp = rand(9, 28);
      p.reset(); p.emissive = true;
      p.px = x; p.py = y; p.pz = z; p.vx = _v1.x * sp; p.vy = _v1.y * sp; p.vz = _v1.z * sp;
      p.mode = PMode.STRETCH; p.stretch = 0.012; p.drag = 6; p.gravity = 2;
      p.life = rand(0.07, 0.2); p.size0 = p.size1 = rand(0.007, 0.013);
      p.r = 7; p.g = 4; p.b = 1.5; p.heat = 0.8; p.tile = PT.SOFT; p.fadeOut = 0.4;
      this.add.emit(p);
    }
    if (lod > 0.5) this.lights.pulse(x + dx * 0.4, y + dy * 0.4 + 0.05, z + dz * 0.4, 7 + f.light * 2.6, 15 * f.light, 1, 0.56, 0.25, 0.075);
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3, strength = 1): void {
    if (this.lastWeapon === 'arcgun') return; // the arc itself is drawn by arc()
    _v1.subVectors(to, from);
    let dist = _v1.length();
    if (dist < 0.8 || this.lod(from) <= 0) return;
    _v1.multiplyScalar(1 / dist);
    if (this.lastWeapon === 'crossbow') { this.boltFlight(from, to, dist); return; }
    // start a little in front of the muzzle so the streak doesn't overlap the flash
    const skip = Math.min(0.6, dist * 0.2);
    dist -= skip;
    const f = FLASH[this.lastWeapon] ?? FLASH.rifle;
    // every third round is a tracer; the others are a glint
    const hot = this.lastWeapon === 'shotgun' ? 0.7 : this.shots % 3 === 0 ? 1.25 : 0.5;
    const L = Math.min(dist, THREE.MathUtils.clamp(dist * 0.28, 1.5, 9));
    const speed = THREE.MathUtils.clamp(dist / 0.07, 220, 900);
    const p = this.p;
    const x = from.x + _v1.x * skip, y = from.y + _v1.y * skip, z = from.z + _v1.z * skip;
    p.reset(); p.emissive = true;
    p.px = x; p.py = y; p.pz = z;
    p.vx = _v1.x * speed; p.vy = _v1.y * speed; p.vz = _v1.z * speed;
    p.mode = PMode.TRACER; p.stretch = L; p.extra = dist;
    p.life = Math.max(0.035, dist / speed);
    p.size0 = p.size1 = 0.016 + 0.008 * f.tracer;
    const I = 8 * strength * f.tracer * hot;
    p.r = I; p.g = I * 0.72; p.b = I * 0.36;
    p.tile = PT.SOFT; p.fadeOut = 0.85;
    this.add.emit(p);
    if (hot > 1 || !this.bloom) { // the wide soft skirt of a tracer
      p.size0 = p.size1 = 0.1; p.r = I * 0.1; p.g = I * 0.055; p.b = I * 0.02;
      this.add.emit(p);
    }
    // disturbed air
    if (hot > 1 && dist > 4) {
      p.reset();
      const k = Math.min(dist, 26);
      p.px = x; p.py = y; p.pz = z; p.vx = _v1.x * k; p.vy = _v1.y * k; p.vz = _v1.z * k;
      p.mode = PMode.AXIAL; p.life = 0.35; p.size0 = 0.03; p.size1 = 0.034; p.r = p.g = p.b = 0.7; p.a = 0.06; p.tile = PT.BEAM; p.fadeOut = 0.1;
      this.alpha.emit(p);
    }
  }

  shellEject(pos: THREE.Vector3, right: THREE.Vector3, weapon: string): void {
    if (weapon === 'revolver' || weapon === 'crossbow' || weapon === 'arcgun' || this.lod(pos) < 0.7) return;
    this.eject(pos.x, pos.y, pos.z, right.x, right.z, weapon === 'shotgun', 0, weapon === 'pistol' || weapon === 'smg' ? 1 : 1.55);
  }

  private eject(x: number, y: number, z: number, rx: number, rz: number, hull: boolean, delay: number, size = 1): void {
    const c = this.c.reset();
    const sp = rand(1.5, 2.8);
    c.px = x; c.py = y; c.pz = z;
    c.vx = rx * sp + rand(-0.35, 0.35); c.vy = rand(1.5, 2.7); c.vz = rz * sp + rand(-0.35, 0.35);
    c.shape = hull ? Chunk.HULL : Chunk.CASE; c.size = size * 1.15;
    c.floor = this.floorAt(x, y, z, 1.38) + LIFT;
    c.spin = rand(18, 34) * (chance(0.5) ? 1 : -1); c.bounce = rand(0.34, 0.5); c.delay = delay;
    c.life = rand(5, 9) + delay;
    if (hull) { c.rough = 0.42; c.metal = 0.1; } else { c.r = 0.86; c.g = 0.6; c.b = 0.24; c.rough = 0.28; c.metal = 1; }
    this.chunks.emit(c);
    if (delay === 0) this.puff(this.alpha, x, y, z, rx * 0.4, 0.4, rz * 0.4, 0.03, 0.16, 0.5, 0.6, 0.6, 0.6, 0.2, 3, -0.3);
  }

  /** The bolt itself, spinning off the rail and (when it hit something solid) standing in it afterwards. */
  private boltFlight(from: THREE.Vector3, to: THREE.Vector3, dist: number): void {
    const c = this.c.reset();
    const speed = 95;
    c.px = from.x; c.py = from.y; c.pz = from.z; c.vx = _v1.x * speed; c.vy = _v1.y * speed; c.vz = _v1.z * speed;
    c.shape = Chunk.BOLT; c.size = 1.1; c.rough = 0.45; c.metal = 0.3;
    c.stick = dist + 0.05;
    const solid = this.lastHit.distanceToSquared(to) < 0.05;
    c.life = solid ? 14 : dist / speed + 0.5;
    this.chunks.emit(c);
    const p = this.p.reset();
    p.px = from.x; p.py = from.y; p.pz = from.z; p.vx = _v1.x * speed; p.vy = _v1.y * speed; p.vz = _v1.z * speed;
    p.mode = PMode.TRACER; p.stretch = Math.min(2.5, dist * 0.5); p.extra = dist; p.life = Math.max(0.05, dist / speed);
    p.size0 = p.size1 = 0.03; p.r = p.g = p.b = 0.8; p.a = 0.22; p.tile = PT.SOFT; p.fadeOut = 0.9;
    this.alpha.emit(p);
  }

  // ----------------------------------------------------------------------------------------------
  // hits on things
  // ----------------------------------------------------------------------------------------------

  impact(point: THREE.Vector3, normal: THREE.Vector3, surface: string): void {
    if (surface === 'flesh') { this.blood(point, normal, 0.6, false); return; }
    this.lastHit.copy(point);
    const lod = this.lod(point);
    if (lod <= 0) return;
    const nx = normal.x, ny = normal.y, nz = normal.z;
    const x = point.x + nx * 0.02, y = point.y + ny * 0.02, z = point.z + nz * 0.02;
    const fl = (ny > 0.5 ? point.y : this.floorAt(x, y, z, 1.4)) + LIFT * 0.5;
    const sun = this.sunAt(x + nx * 0.2, y + ny * 0.2, z + nz * 0.2);
    const big = this.far * (this.lastWeapon === 'shotgun' ? 0.75 : this.lastWeapon === 'revolver' || this.lastWeapon === 'lmg' ? 1.25 : 1);
    switch (surface) {
      case 'metal': {
        this.glow(x, y, z, 0.34, 6, 1, 0.72, 0.4, 0.05);
        this.sparkBurst(x, y, z, normal, this.count(13, lod), 3, 11, 1.25, fl);
        this.puff(this.alpha, x, y, z, nx * 0.7, ny * 0.7 + 0.2, nz * 0.7, 0.06, 0.4 * big, 0.9, 0.4, 0.38, 0.36, 0.3, 3, -0.2, fl, sun);
        if (chance(0.4 * lod)) this.bits(Chunk.SCRAP, x, y, z, normal, 1, 0.012, 0.03, 0.55, 0.55, 0.55, 0.35, 1, 2, 6, 0.9, fl);
        this.mark(point, normal, DT.HOLE_METAL, rand(0.12, 0.16), 0.35, -2.6);
        if (chance(0.5)) this.lights.pulse(x + nx * 0.2, y + ny * 0.2, z + nz * 0.2, 2.6, 2.2, 1, 0.7, 0.35, 0.08);
        break;
      }
      case 'wood': {
        this.jet(x, y, z, normal, this.count(2, lod), 0.5, 0.38, 0.25, big, fl, sun);
        this.puff(this.alpha, x, y, z, nx * 0.8, ny * 0.8, nz * 0.8, 0.08, 0.6 * big, 1.1, 0.5, 0.41, 0.3, 0.4, 3, 0.1, fl, sun);
        this.bits(Chunk.SPLINTER, x, y, z, normal, this.count(7, lod), 0.05, 0.13, 0.62, 0.45, 0.27, 0.8, 0, 2, 6, 0.95, fl);
        this.mark(point, normal, DT.HOLE_WOOD, rand(0.2, 0.25), 0.8, -2.2, rand(-0.15, 0.15));
        break;
      }
      case 'glass': {
        this.glow(x, y, z, 0.16, 1.6, 0.8, 0.95, 1, 0.04);
        this.bits(Chunk.GLASS, x, y, z, normal, this.count(9, lod), 0.015, 0.055, 0.5, 0.62, 0.6, 0.06, 0.1, 1.5, 5, 1.1, fl);
        this.puff(this.alpha, x, y, z, nx, ny, nz, 0.05, 0.3 * big, 0.45, 0.75, 0.8, 0.8, 0.1, 3, 0.6, fl, sun);
        this.sparkle(x, y, z, normal, this.count(8, lod), fl, 0.8, 0.95, 1);
        this.mark(point, normal, DT.CRACK, rand(0.38, 0.75), 0.25, 0);
        break;
      }
      case 'ground': {
        // dirt plume: fast up, heavy, drops back
        const np = this.count(4, lod);
        for (let i = 0; i < np; i++) {
          this.cone(_v1, normal, 0.24);
          const sp = rand(2.2, 5.2), k = rand(0.75, 1.15);
          this.puff(this.alpha, x, y, z, _v1.x * sp, _v1.y * sp, _v1.z * sp, 0.08 * big, rand(0.35, 0.65) * big, rand(0.5, 0.95), 0.2 * k, 0.145 * k, 0.095 * k, 0.85, 2.6, 6, fl, sun);
        }
        this.puff(this.alpha, x, y, z, nx * 0.6, ny * 0.8, nz * 0.6, 0.12, 0.95 * big, 1.6, 0.36, 0.29, 0.21, 0.32, 2.5, -0.05, fl, sun);
        this.bits(Chunk.ROCK, x, y, z, normal, this.count(6, lod), 0.012, 0.036, 0.13, 0.095, 0.065, 0.95, 0, 2, 5.5, 0.5, fl);
        this.mark(point, normal, DT.SCUFF, rand(0.3, 0.42), 1, -1.2);
        break;
      }
      default: { // concrete, brick, plaster, stone
        this.glow(x, y, z, 0.15, 1.8, 1, 0.85, 0.6, 0.035);
        this.jet(x, y, z, normal, this.count(2, lod), 0.56, 0.54, 0.5, big, fl, sun);
        this.puff(this.alpha, x, y, z, nx * 1.1, ny * 1.1, nz * 1.1, 0.1, rand(0.75, 1.0) * big, rand(1.4, 2.1), 0.55, 0.53, 0.49, 0.44, 3.4, 0.12, fl, sun);
        this.puff(this.alpha, x, y, z, nx * 0.5 + rand(-0.4, 0.4), ny * 0.5 - 0.2, nz * 0.5 + rand(-0.4, 0.4), 0.1, 0.7 * big, 1.7, 0.5, 0.48, 0.45, 0.32, 3, 0.35, fl, sun);
        this.bits(Chunk.ROCK, x, y, z, normal, this.count(7, lod), 0.01, 0.034, 0.42, 0.41, 0.385, 0.95, 0, 2, 6.5, 0.8, fl);
        if (chance(0.35)) this.sparkBurst(x, y, z, normal, 2, 2, 6, 0.7, fl);
        this.mark(point, normal, chance(0.5) ? DT.HOLE_CONCRETE_A : DT.HOLE_CONCRETE_B, rand(0.22, 0.3), 0.95, -3);
      }
    }
  }

  /** A bullet in something that will move away: bits and dust of its colour, no hole. `kind`: w wood, p plastic or paint, c cloth or paper, m metal. */
  chip(x: number, y: number, z: number, nx: number, ny: number, nz: number, kind: string, r: number, g: number, b: number): void {
    const n = _v2.set(nx, ny, nz), lod = this.lod(n.set(x, y, z));
    n.set(nx, ny, nz);
    if (lod <= 0) return;
    const fl = this.floorAt(x, y, z, 1.4) + LIFT * 0.5, sun = this.sunAt(x + nx * 0.2, y + ny * 0.2, z + nz * 0.2);
    if (kind === 'water') { // a hole in a full bottle: a squirt and drops, and the floor gets wet
      for (let i = this.count(14, lod); i > 0; i--) {
        this.cone(_v1, n, 0.7);
        const p = this.p.reset(), v = rand(0.8, 3.4);
        p.px = x; p.py = y; p.pz = z; p.vx = _v1.x * v; p.vy = _v1.y * v + rand(0.3, 1.4); p.vz = _v1.z * v; p.gravity = 9.8; p.life = rand(0.35, 0.7); p.size0 = p.size1 = rand(0.01, 0.026);
        p.r = 0.6; p.g = 0.68; p.b = 0.74; p.a = 0.6; p.sun = sun; p.tile = PT.DROP; p.fadeOut = 0.8;
        this.alpha.emit(p);
      }
      this.puff(this.alpha, x, y, z, nx, ny + 0.3, nz, 0.05, 0.3, 0.35, 0.75, 0.8, 0.84, 0.25, 3, 0.9, fl, sun);
      return;
    }
    if (kind === 'm') { this.glow(x, y, z, 0.3, 5, 1, 0.72, 0.4, 0.05); this.sparkBurst(x, y, z, n, this.count(8, lod), 3, 9, 1.25, fl); }
    else if (kind === 'w') this.bits(Chunk.SPLINTER, x, y, z, n, this.count(6, lod), 0.04, 0.11, r, g, b, 0.8, 0, 2, 6, 0.95, fl, 7);
    else this.bits(Chunk.ROCK, x, y, z, n, this.count(kind === 'c' ? 4 : 6, lod), 0.01, 0.028, r, g, b, 0.7, 0, 1.5, kind === 'c' ? 2.5 : 5, 1, fl, 6);
    this.puff(this.alpha, x, y, z, nx * 0.8, ny * 0.8, nz * 0.8, 0.07, 0.5, 0.9, 0.3 + r * 0.4, 0.3 + g * 0.4, 0.3 + b * 0.4, kind === 'c' ? 0.4 : 0.28, 3, 0.1, fl, sun);
  }

  /** A bottle or a pile of plates goes to pieces: shards that fall and stay for a while. `h`: half its size, d: where it is thrown. */
  shatter(x: number, y: number, z: number, h: number, dx: number, dy: number, dz: number, china: boolean): void {
    const lod = this.lod(_v2.set(x, y, z));
    if (lod <= 0) return;
    const fl = this.floorAt(x, y, z, 1.6) + LIFT * 0.5, sun = this.sunAt(x, y + 0.2, z), l = Math.hypot(dx, dy, dz) || 1, n = new THREE.Vector3(dx / l, dy / l + 0.35, dz / l);
    for (let i = 0; i < 3; i++) {
      const u = (i - 1) * h * 0.7;
      if (china) this.bits(Chunk.ROCK, x, y + u, z, n, this.count(7, lod), 0.012, 0.045, 0.78, 0.77, 0.72, 0.3, 0, 0.8, 3.6, 1.5, fl, 22);
      else this.bits(Chunk.GLASS, x, y + u, z, n, this.count(8, lod), 0.01, 0.05, 0.42, 0.6, 0.5, 0.06, 0.1, 0.8, 4, 1.5, fl, 22);
    }
    this.glow(x, y, z, 0.2, 1.6, 0.8, 0.95, 1, 0.04);
    this.puff(this.alpha, x, y, z, n.x, n.y, n.z, 0.08, 0.5, 0.7, 0.75, 0.8, 0.8, 0.22, 3, 0.8, fl, sun);
    if (!china) this.sparkle(x, y, z, n, this.count(10, lod), fl, 0.8, 0.95, 1);
  }

  /** A hit on a body: a burst out of the far side, mist, drops that land, and spatter on whatever stands behind. */
  blood(point: THREE.Vector3, dir: THREE.Vector3, amount = 1, headshot = false): void {
    const lod = this.lod(point);
    if (lod <= 0) return;
    _v2.copy(dir);
    if (_v2.lengthSq() < 1e-6) _v2.set(0, 0, 1);
    _v2.normalize();
    const dx = _v2.x, dy = _v2.y, dz = _v2.z;
    const amt = amount * (headshot ? 1.5 : 1);
    const s = Math.sqrt(amt);
    const x = point.x, y = point.y, z = point.z;
    const fl = this.floorAt(x, y, z, headshot ? 1.62 : 1.15) + LIFT;
    const sun = this.sunAt(x, y + 0.2, z);
    const p = this.p;
    // the splash: through the body along the bullet, and a small one back at the shooter
    const len = rand(0.55, 0.85) * s;
    this.spray(x + dx * 0.08, y + dy * 0.08, z + dz * 0.08, dx, dy + 0.06, dz, len, rand(0.26, 0.36), chance(0.5) ? FLIP.BLOOD_A : FLIP.BLOOD_B, sun);
    if (lod > 0.8) this.spray(x - dx * 0.1, y - dy * 0.1, z - dz * 0.1, -dx, 0.25 - dy, -dz, len * 0.45, 0.2, FLIP.BLOOD_B, sun);
    p.reset();
    p.px = x; p.py = y; p.pz = z; p.vx = dx * 0.8; p.vy = dy * 0.8; p.vz = dz * 0.8; p.drag = 5; p.gravity = 2;
    p.life = rand(0.22, 0.32); p.size0 = 0.22 * s; p.size1 = rand(0.5, 0.7) * s; p.rot = rand(0, TAU); p.spin = chance(0.5) ? 0.01 : -0.01;
    p.r = BLOOD[0]; p.g = BLOOD[1]; p.b = BLOOD[2]; p.sun = sun; p.tile = chance(0.5) ? FLIP.BLOOD_C : FLIP.BLOOD_D; p.fadeOut = 0.55; p.floor = fl;
    this.alpha.emit(p);
    // mist hangs for a moment
    const nm = this.count(2.4 * amt, lod);
    for (let i = 0; i < nm; i++) {
      this.cone(_v1, _v2, 0.5);
      const sp = rand(0.8, 3.4), c = rand(0.8, 1.2);
      this.puff(this.alpha, x, y, z, _v1.x * sp, _v1.y * sp + 0.1, _v1.z * sp, 0.1 * s, rand(0.38, 0.66) * s, rand(0.4, 0.8) * (headshot ? 1.35 : 1),
        BLOOD_MIST[0] * c, BLOOD_MIST[1] * c, BLOOD_MIST[2] * c, rand(0.4, 0.62), 5, 0.9, fl, sun);
    }
    this.drops(x, y, z, _v2, this.count(9 * amt, lod), headshot ? 4 : 2, 1.8, 5.8, 0.55, fl, sun);
    if (headshot && lod > 0.6) this.bits(Chunk.MEAT, x, y, z, _v2, this.count(4, lod), 0.018, 0.045, 0.24, 0.02, 0.017, 0.25, 0, 2, 5, 0.6, fl);
    // spatter behind the target: the wall if one is close, else the floor
    if (chance(headshot ? 1 : Math.min(1, 0.7 * amount))) this.spatter(x, y, z, dx, dy, dz, rand(0.6, 1.0) * (headshot ? 1.4 : 1), fl);
  }

  /** A drop from somebody who bleeds (feet at height y), or a few. */
  drip(x: number, y: number, z: number, size: number, several: boolean): void {
    this.stain(x, this.floorAt(x, y + 0.35, z, 0.35) + LIFT, z, several ? DT.DROPS : DT.DROP_A, size, 0.1 + Math.random() * 0.1, false, Math.min(18, this.decalLife));
  }

  /** A pool spreading under a corpse. `pos` = the body on its floor. */
  bloodPool(pos: THREE.Vector3, scale = 1): void {
    const d = this.d.reset();
    d.px = pos.x; d.pz = pos.z;
    d.py = this.floorAt(pos.x, pos.y + 0.35, pos.z, 0.35) + LIFT;
    d.rot = rand(0, TAU);
    d.size = rand(1.25, 1.75) * scale;
    d.tile = chance(0.5) ? DT.POOL_A : DT.POOL_B;
    d.life = this.decalLife * 1.6;
    d.r = BLOOD_POOL[0]; d.g = BLOOD_POOL[1]; d.b = BLOOD_POOL[2];
    d.rough = 0.2; d.bump = 1.4;
    d.delay = 0.2; d.grow = 7; d.start = 0.05; d.fade = 6;
    this.decals.emit(d);
    for (let i = 0; i < 2; i++) this.stain(pos.x + rand(-0.6, 0.6), d.py, pos.z + rand(-0.6, 0.6), DT.DROPS, rand(0.3, 0.55), rand(0, 0.5));
  }

  /** Bat, boot or rifle butt. */
  melee(point: THREE.Vector3, dir: THREE.Vector3): void {
    this.blood(point, dir, 1.05, false);
    const lod = this.lod(point);
    if (lod <= 0) return;
    const sun = this.sunAt(point.x, point.y, point.z);
    for (let i = 0; i < 2; i++) { // dust and sweat knocked out of the clothes
      this.cone(_v1, dir, 1.2);
      const sp = rand(1, 2.4);
      this.puff(this.alpha, point.x, point.y, point.z, _v1.x * sp, _v1.y * sp, _v1.z * sp, 0.12, rand(0.5, 0.8), rand(0.35, 0.6), 0.45, 0.41, 0.36, 0.24, 6, -0.1, -1000, sun);
    }
    if (chance(0.5)) this.bits(Chunk.MEAT, point.x, point.y, point.z, dir, 1, 0.015, 0.03, 0.24, 0.02, 0.017, 0.25, 0, 2, 5, 0.7, this.floorAt(point.x, point.y, point.z, 1.2) + LIFT);
  }

  /** A head or a body coming apart: chunks, a cloud of blood, spatter all round. */
  gib(point: THREE.Vector3, dir: THREE.Vector3): void {
    const lod = this.lod(point);
    if (lod <= 0) return;
    const x = point.x, y = point.y, z = point.z;
    _v3.copy(dir).normalize();
    const dx = _v3.x, dy = _v3.y, dz = _v3.z;
    const fl = this.floorAt(x, y, z, 1.6) + LIFT;
    const sun = this.sunAt(x, y + 0.2, z);
    const p = this.p;
    for (let i = 0; i < 2; i++) {
      p.reset();
      p.px = x + dx * 0.1 * i; p.py = y + 0.05; p.pz = z + dz * 0.1 * i; p.vx = dx * 0.7; p.vy = 0.5; p.vz = dz * 0.7; p.drag = 4; p.gravity = 3;
      p.life = rand(0.32, 0.46); p.size0 = 0.32; p.size1 = rand(0.75, 1.0); p.rot = rand(0, TAU); p.spin = i ? 0.01 : -0.01;
      p.r = BLOOD[0]; p.g = BLOOD[1]; p.b = BLOOD[2]; p.sun = sun; p.tile = i ? FLIP.BLOOD_C : FLIP.BLOOD_D; p.fadeOut = 0.6; p.floor = fl;
      this.alpha.emit(p);
    }
    for (let i = 0; i < 4; i++) {
      const a = rand(0, TAU);
      this.spray(x, y, z, dx * 0.7 + Math.cos(a) * 0.6, dy * 0.5 + rand(0.1, 0.9), dz * 0.7 + Math.sin(a) * 0.6, rand(0.5, 0.8), rand(0.26, 0.36), chance(0.5) ? FLIP.BLOOD_A : FLIP.BLOOD_B, sun);
    }
    const nm = this.count(6, lod);
    for (let i = 0; i < nm; i++) {
      this.cone(_v1, _v3, 1.5);
      const sp = rand(0.6, 2.8), c = rand(0.8, 1.2);
      this.puff(this.alpha, x, y, z, _v1.x * sp, _v1.y * sp + 0.3, _v1.z * sp, 0.14, rand(0.4, 0.7), rand(0.5, 0.9), BLOOD_MIST[0] * c, BLOOD_MIST[1] * c, BLOOD_MIST[2] * c, rand(0.28, 0.42), 4.5, 0.8, fl, sun);
    }
    _v1.set(dx * 0.6, 0.75, dz * 0.6).normalize();
    _v2.copy(_v1);
    this.bits(Chunk.MEAT, x, y, z, _v2, this.count(9, lod), 0.03, 0.085, 0.25, 0.02, 0.016, 0.22, 0, 2, 6.5, 1.1, fl, 14);
    this.bits(Chunk.ROCK, x, y, z, _v2, this.count(3, lod), 0.02, 0.04, 0.62, 0.55, 0.44, 0.6, 0, 2, 6, 1.1, fl, 14); // bone
    this.drops(x, y, z, _v2, this.count(26, lod), 8, 1.5, 7, 1.25, fl, sun);
    this.spatter(x, y, z, dx, dy, dz, 1.6, fl);
    for (let i = 0; i < 3; i++) { const a = rand(0, TAU), r = rand(0.5, 1.5); this.stain(x + Math.cos(a) * r, fl, z + Math.sin(a) * r, chance(0.5) ? DT.SPLAT_BIG : DT.SPLAT_ROUND, rand(0.35, 0.75), rand(0.3, 0.55)); }
  }

  /** A bloater going off: a wet green-brown burst and a push of filth along the floor. The lingering cloud is gas(). */
  burst(pos: THREE.Vector3, floorY = pos.y - 0.8): void {
    const lod = Math.max(0.4, this.lod(pos));
    const x = pos.x, y = pos.y, z = pos.z, fl = floorY + LIFT;
    const sun = this.sunAt(x, y + 0.4, z);
    const p = this.p;
    for (let i = 0; i < 4; i++) {
      p.reset();
      p.px = x + rand(-0.2, 0.2); p.py = y + rand(0, 0.4); p.pz = z + rand(-0.2, 0.2); p.vy = 0.8; p.drag = 4; p.gravity = 3;
      p.life = rand(0.35, 0.5); p.size0 = 0.8; p.size1 = rand(2.2, 3.1); p.rot = rand(0, TAU); p.spin = i & 1 ? 0.01 : -0.01;
      if (i & 1) { p.r = 0.24; p.g = 0.26; p.b = 0.03; } else { p.r = BLOOD[0]; p.g = BLOOD[1]; p.b = BLOOD[2]; }
      p.sun = sun; p.tile = i < 2 ? FLIP.BLOOD_C : FLIP.BLOOD_D; p.fadeOut = 0.6; p.floor = fl;
      this.alpha.emit(p);
    }
    const nm = this.count(12, lod);
    for (let i = 0; i < nm; i++) {
      const a = (i / nm) * TAU + rand(-0.2, 0.2), sp = rand(2, 6);
      this.puff(this.alpha, x, y, z, Math.cos(a) * sp, rand(0, 2.2), Math.sin(a) * sp, 0.4, rand(1.4, 2.2), rand(0.9, 1.6), 0.3, 0.3, 0.09, rand(0.4, 0.6), 3.5, 0.2, fl, sun);
    }
    this.bits(Chunk.MEAT, x, y, z, _up, this.count(18, lod), 0.05, 0.14, 0.24, 0.045, 0.02, 0.2, 0, 3, 9, 1.3, fl, 16);
    this.drops(x, y, z, _up, this.count(30, lod), 8, 2, 8, 1.4, fl, sun);
    for (let i = 0; i < 6; i++) { const a = rand(0, TAU), r = rand(0.6, 3); this.stain(x + Math.cos(a) * r, fl, z + Math.sin(a) * r, i & 1 ? DT.SPLAT_BIG : DT.DROPS, rand(0.7, 1.5), rand(0.2, 0.5), i % 3 === 0); }
    this.stain(x, fl, z, DT.SPLAT_BIG, 2.6, 0.05, true);
    this.lights.pulse(x, y + 0.4, z, 7, 5, 0.55, 0.8, 0.15, 0.3);
  }

  gateHit(point: THREE.Vector3): void {
    const lod = this.lod(point);
    if (lod <= 0) return;
    const x = point.x, y = point.y, z = point.z, fl = this.floorAt(x, y, z, 1.2) + LIFT;
    _v2.set(rand(-0.5, 0.5), 0.6, rand(-0.5, 0.5)).normalize();
    this.glow(x, y, z, 0.35, 4, 1, 0.75, 0.45, 0.06);
    this.sparkBurst(x, y, z, _v2, this.count(14, lod), 2.5, 7.5, 1.4, fl);
    this.jet(x, y, z, _v2, 2, 0.45, 0.36, 0.27, this.far, fl, 0.6);
    this.bits(Chunk.SCRAP, x, y, z, _v2, this.count(3, lod), 0.015, 0.035, 0.35, 0.2, 0.12, 0.6, 0.7, 1.5, 4, 1.2, fl);
    if (lod > 0.55) this.lights.pulse(x, y + 0.2, z, 5, 5, 1, 0.7, 0.4, 0.09);
  }

  sparks(point: THREE.Vector3, dir: THREE.Vector3): void {
    const lod = this.lod(point);
    if (lod <= 0) return;
    const fl = this.floorAt(point.x, point.y, point.z, 1.6) + LIFT;
    this.glow(point.x, point.y, point.z, 0.4, 6, 1, 0.75, 0.42, 0.06);
    this.sparkBurst(point.x, point.y, point.z, dir, this.count(22, lod), 2, 9, 1.1, fl);
    this.lights.pulse(point.x, point.y, point.z, 4.5, 5, 1, 0.68, 0.34, 0.14);
  }

  // ----------------------------------------------------------------------------------------------
  // blasts
  // ----------------------------------------------------------------------------------------------

  /**
   * Frag / blast at `pos` on (or above) a floor at world height `floorY`: a white flash, a rolling fireball that turns to
   * soot, a dust ring racing over the ground, clods and sparks, smoke that hangs, a scorch mark.
   */
  explosion(pos: THREE.Vector3, floorY = pos.y - 0.1): void {
    const lod = Math.max(0.5, this.lod(pos));
    const p = this.p;
    const fl = floorY + LIFT * 0.5;
    const x = pos.x, y = Math.max(pos.y, floorY + 0.1), z = pos.z;
    const sun = this.sunAt(x, y + 1.5, z);
    // what hangs in the air for the next seconds
    const ns = this.count(7, lod);
    for (let i = 0; i < ns; i++) {
      const c = rand(0.1, 0.17), a = rand(0, TAU), r = rand(0.2, 1.4);
      this.puff(this.vol, x + Math.cos(a) * r, y + rand(0.8, 2.6), z + Math.sin(a) * r, Math.cos(a) * 0.9, rand(0.5, 1.6), Math.sin(a) * 0.9, 1.7, rand(3.4, 4.8), rand(3.6, 6), c, c * 0.96, c * 0.92, rand(0.4, 0.6), 0.9, -0.22, fl, sun, rand(0.25, 0.6), 0.2);
    }
    // dust ring
    const nr = this.count(22, lod);
    for (let i = 0; i < nr; i++) {
      const a = (i / nr) * TAU + rand(-0.3, 0.3), sp = rand(5, 15), k = rand(0.85, 1.1);
      this.puff(this.alpha, x + Math.cos(a) * 0.6, fl + 0.3, z + Math.sin(a) * 0.6, Math.cos(a) * sp, rand(0.2, 1.4), Math.sin(a) * sp, 1.1, rand(2.3, 3.5), rand(1.5, 2.8), 0.4 * k, 0.35 * k, 0.28 * k, 0.36, 3.4, -0.1, fl, sun, 0, 0.03);
    }
    // columns of dirt thrown up through the fireball
    const nj = this.count(6, lod);
    for (let i = 0; i < nj; i++) {
      this.cone(_v1, _up, 0.75);
      const sp = rand(9, 15);
      this.puff(this.alpha, x, fl + 0.2, z, _v1.x * sp, _v1.y * sp, _v1.z * sp, 0.3, rand(0.8, 1.3), rand(0.7, 1.2), 0.14, 0.11, 0.08, 0.9, 2.4, 9, fl, sun, 0, 0.02);
    }
    // the ball itself, two smaller rolls behind it
    for (let i = 0; i < 3; i++) {
      const s = i === 0 ? 5.8 : rand(3, 3.9), a = rand(0, TAU), r = i === 0 ? 0 : rand(0.7, 1.3);
      p.reset(); p.emissive = true;
      p.px = x + Math.cos(a) * r; p.py = fl + s * 0.36 + (i ? rand(0, 0.7) : 0); p.pz = z + Math.sin(a) * r;
      p.vy = 0.9; p.drag = 0.6;
      p.life = i === 0 ? 1.35 : rand(0.75, 1.1); p.size0 = s * 0.9; p.size1 = s * 1.12; p.rot = i === 0 ? rand(-0.25, 0.25) : rand(0, TAU); p.spin = rand(-0.12, 0.12);
      p.r = p.g = p.b = 2.1; p.a = 1; p.tile = FLIP.EXPLOSION; p.fadeOut = 0.72; p.delay = i * 0.045; p.floor = fl;
      this.add.emit(p);
    }
    this.glow(x, y + 0.6, z, 9, 2.6, 1, 0.66, 0.36, 0.13);
    this.glow(x, y + 0.3, z, 2.6, 9, 1, 0.92, 0.8, 0.05);
    this.sparkBurst(x, y + 0.3, z, _up, this.count(34, lod), 6, 19, 1.5, fl, 0.028);
    this.bits(Chunk.ROCK, x, y, z, _up, this.count(20, lod), 0.03, 0.1, 0.17, 0.14, 0.11, 0.95, 0, 5, 14, 1.25, fl, 6);
    this.bits(Chunk.SCRAP, x, y, z, _up, this.count(6, lod), 0.03, 0.08, 0.1, 0.1, 0.1, 0.5, 0.8, 6, 16, 1.3, fl, 6);
    // burning bits arcing out with a trail of smoke each
    const nt = this.count(4, lod);
    for (let i = 0; i < nt; i++) {
      this.cone(_v1, _up, 1.05);
      this.trail(x, y + 0.4, z, _v1.x * rand(6, 10), _v1.y * rand(8, 12), _v1.z * rand(6, 10), fl, sun);
    }
    this.areas.add(Area.SHOCK, x, floorY, z, 6.5, 0.55);
    const d = this.d.reset();
    d.px = x; d.py = floorY + LIFT + 0.005; d.pz = z;
    d.rot = rand(0, TAU); d.size = rand(3.4, 4.4); d.tile = DT.SCORCH;
    d.life = this.decalLife * 2; d.rough = 1; d.grow = 0.12; d.start = 0.3; d.fade = 6;
    this.decals.emit(d);
    // close by the flash is held back: it should light the place up, not blank the screen
    const near = Math.hypot(x - _cam.x, y - _cam.y, z - _cam.z);
    this.lights.pulse(x, y + 1.3, z, 24, 210 * THREE.MathUtils.clamp(0.22 + (near - 3) / 14, 0.22, 1), 1, 0.55, 0.24, 0.45);
    this.lights.pulse(x, y + 1.6, z, 9, 26, 1, 0.4, 0.12, 1.3);
  }

  /** A slam: the ground jumps in a ring. */
  shockwave(pos: THREE.Vector3, radius: number): void {
    const lod = Math.max(0.4, this.lod(pos));
    const x = pos.x, y = pos.y, z = pos.z, fl = y + LIFT;
    const sun = this.sunAt(x, y + 1, z);
    const n = this.count(12 + radius * 4, lod);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.12, 0.12), sp = radius * rand(1.6, 3.6), k = rand(0.85, 1.1);
      this.puff(this.alpha, x + Math.cos(a) * 0.5, fl + 0.15, z + Math.sin(a) * 0.5, Math.cos(a) * sp, rand(0.3, 1.6), Math.sin(a) * sp, 0.8, rand(1.8, 2.8), rand(0.9, 1.8), 0.44 * k, 0.4 * k, 0.34 * k, 0.34, 3.3, 0.3, fl, sun);
    }
    this.bits(Chunk.ROCK, x, y + 0.1, z, _up, this.count(18, lod), 0.03, 0.09, 0.32, 0.31, 0.29, 0.95, 0, 2.5, 7.5, 1.3, fl, 6);
    this.areas.add(Area.SHOCK, x, y, z, radius, 0.5);
    const d = this.d.reset();
    d.px = x; d.py = y + LIFT; d.pz = z; d.rot = rand(0, TAU); d.size = radius * 0.5; d.tile = DT.SCUFF; d.life = this.decalLife; d.rough = 1; d.bump = -2;
    this.decals.emit(d);
  }

  /** Behind the wheels of something that drives. */
  wheel(kind: 'dust' | 'dirt' | 'smoke' | 'spray' | 'leaves' | 'sparks', x: number, y: number, z: number, vx: number, vz: number, k: number): void {
    const lod = this.lod(_v2.set(x, y, z)); if (lod < 0.5) return;
    const sun = this.sunAt(x, y + 0.5, z), fl = y + LIFT, a = rand(-0.12, 0.12), b = rand(-0.12, 0.12), s = rand(0.8, 1.15);
    if (kind === 'dust') this.puff(this.alpha, x + a, y + 0.06, z + b, vx * 0.22 + a * 3, rand(0.1, 0.45), vz * 0.22 + b * 3, 0.14, rand(0.7, 1.25) * k, rand(0.6, 1.1), 0.36 * s, 0.32 * s, 0.27 * s, 0.13 + 0.07 * k, 2.2, -0.05, fl, sun);
    else if (kind === 'dirt') {
      this.puff(this.alpha, x + a, y + 0.06, z + b, vx * 0.15 + a * 3, rand(0.3, 0.9), vz * 0.15 + b * 3, 0.12, rand(0.6, 1.1) * k, rand(0.6, 1.1), 0.24 * s, 0.18 * s, 0.12 * s, 0.34, 2.4, 0.2, fl, sun);
      _v3.set(-vx, 9, -vz).normalize(); this.bits(Chunk.ROCK, x, y + 0.05, z, _v3, 1, 0.01, 0.03, 0.12, 0.085, 0.05, 1, 0, 1.5, 4.5, 0.6, fl, 2);
    } else if (kind === 'smoke') this.puff(this.alpha, x + a * 0.5, y + 0.05, z + b * 0.5, vx * rand(0.1, 0.4) + a * 4, rand(0.2, 0.7), vz * rand(0.1, 0.4) + b * 4, 0.22, rand(0.9, 1.7) * k, rand(0.7, 1.5), 0.6, 0.6, 0.62, 0.11 * k, 2.2, -0.25, fl, sun, 0, 0.12);
    else if (kind === 'spray') {
      // a wheel on wet ground: mist that hangs behind it and drops it flings up
      const p = this.p;
      for (let i = 0; i < 2; i++) {
        p.reset(); p.px = x + a - vx * 0.008 * i; p.py = y + 0.12; p.pz = z + b - vz * 0.008 * i; p.vx = vx * rand(0.1, 0.4) + a * 5; p.vy = rand(0.4, 1.6); p.vz = vz * rand(0.1, 0.4) + b * 5; p.size0 = 0.3; p.size1 = rand(1.3, 2.5) * k; p.life = rand(0.45, 0.9);
        p.r = 0.72 * s; p.g = 0.75 * s; p.b = 0.79 * s; p.a = 0.05 + 0.042 * k; p.drag = 2.2; p.gravity = 0.8; p.floor = fl; p.sun = sun; p.tile = PT.SOFT; p.fadeIn = 0.12; p.fadeOut = 0.25;
        this.alpha.emit(p);
      }
      for (let i = this.count(2, lod); i > 0; i--) {
        p.reset(); p.px = x + rand(-0.05, 0.05); p.py = y + rand(0.05, 0.3); p.pz = z + rand(-0.05, 0.05); p.vx = vx * rand(0.25, 0.7) + rand(-0.9, 0.9); p.vy = rand(1.2, 3.6) * (0.5 + 0.5 * k); p.vz = vz * rand(0.25, 0.7) + rand(-0.9, 0.9);
        p.gravity = 9.8; p.drag = 0.5; p.mode = PMode.STRETCH; p.stretch = 0.028; p.life = rand(0.3, 0.65); p.size0 = p.size1 = rand(0.01, 0.022); p.r = 0.66; p.g = 0.7; p.b = 0.75; p.a = 0.8; p.sun = sun; p.tile = PT.DROP; p.fadeOut = 0.9; p.floor = fl;
        this.alpha.emit(p);
      }
    } else if (kind === 'sparks') {
      const v = Math.hypot(vx, vz); _v3.set(vx, v * 0.14, vz).normalize();
      this.glow(x, y, z, 0.22, 3.5, 1, 0.62, 0.26, 0.05); this.sparkBurst(x, y, z, _v3, this.count(6 + 8 * k, lod), v * 0.3, v * 0.95, 0.34, fl, 0.02);
    }
    else for (let i = 0; i < 2; i++) {
      const p = this.p.reset(), dry = Math.random() < 0.65;
      p.px = x + rand(-0.4, 0.4); p.py = y + 0.05; p.pz = z + rand(-0.4, 0.4); p.vx = vx * rand(0.25, 0.5) + rand(-1, 1); p.vy = rand(1, 2.4); p.vz = vz * rand(0.25, 0.5) + rand(-1, 1);
      p.life = rand(1, 1.9); p.size0 = p.size1 = rand(0.05, 0.1); p.rot = Math.random() * TAU; p.spin = rand(-9, 9); p.gravity = 1.7; p.drag = 1.6; p.sun = sun; p.floor = fl; p.fadeOut = 0.2; p.tile = PT.CHIP;
      if (dry) { p.r = 0.24 * s; p.g = 0.15 * s; p.b = 0.05 * s; } else { p.r = 0.1 * s; p.g = 0.16 * s; p.b = 0.04 * s; }
      this.alpha.emit(p);
    }
  }

  /** Someone patched up: a soft ring on the floor and a few rising motes. */
  heal(pos: THREE.Vector3): void {
    if (this.lod(pos) <= 0) return;
    this.areas.add(Area.HEAL, pos.x, pos.y, pos.z, 1.25, 0.9);
    const p = this.p;
    const n = this.count(16, 1);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = rand(0.25, 0.6);
      p.reset(); p.emissive = true;
      p.px = pos.x + Math.cos(a) * r; p.py = pos.y + rand(0.1, 1); p.pz = pos.z + Math.sin(a) * r;
      p.vx = -Math.sin(a) * 0.5; p.vy = rand(0.6, 1.3); p.vz = Math.cos(a) * 0.5; p.drag = 0.8;
      p.life = rand(0.7, 1.3); p.size0 = 0.05; p.size1 = 0.02; p.r = 1.2; p.g = 6; p.b = 2.2; p.tile = PT.SOFT; p.fadeIn = 0.15; p.fadeOut = 0.5; p.delay = rand(0, 0.25);
      this.add.emit(p);
    }
    this.lights.pulse(pos.x, pos.y + 1, pos.z, 3.5, 1.6, 0.4, 1, 0.5, 0.8);
  }

  // ----------------------------------------------------------------------------------------------
  // lightning
  // ----------------------------------------------------------------------------------------------

  /** Chain lightning through `points` (the first may be the shooter's eye: it is replaced by the muzzle that just fired). */
  arc(points: THREE.Vector3[]): void {
    if (points.length < 2) return;
    const mz = this.time - this.lastMuzzleT < 0.15 && this.lastMuzzle.distanceToSquared(points[0]) < 9;
    for (let i = 0; i + 1 < points.length; i++) {
      const a = i === 0 && mz ? this.lastMuzzle : points[i], b = points[i + 1];
      const lod = this.lod(b);
      if (lod <= 0) continue;
      const strikes = this.tier === 0 ? 2 : 4;
      for (let s = 0; s < strikes; s++) this.bolt(a.x, a.y, a.z, b.x, b.y, b.z, i * 0.025 + s * 0.055, s === 0 ? 1.25 : 0.8, true);
      const end = i + 2 < points.length || points.length > 2 || !mz || a.distanceToSquared(b) < 60;
      if (end) {
        this.glow(b.x, b.y, b.z, 0.9, 3, 0.45, 0.75, 1.2, 0.16, i * 0.025);
        this.sparkBurst(b.x, b.y, b.z, _up, this.count(7, lod), 2, 6, 1.6, this.floorAt(b.x, b.y, b.z, 1.15) + LIFT, 0.012, true);
        this.lights.pulse(b.x, b.y + 0.2, b.z, 6.5, 16, 0.35, 0.65, 1, 0.26);
      }
    }
  }

  private arcFlash(x: number, y: number, z: number, dx: number, dy: number, dz: number, lod: number): void {
    this.glow(x, y, z, 0.8, 4.5, 0.4, 0.75, 1.3, 0.12);
    this.star(x + dx * 0.05, y + dy * 0.05, z + dz * 0.05, 0.6, 3.4, 0.5, 0.85, 1.4);
    const n = this.count(5, lod);
    for (let i = 0; i < n; i++) { // stray filaments around the coil
      this.cone(_v1, _up, 3.1);
      const r = rand(0.12, 0.3);
      this.bolt(x, y, z, x + _v1.x * r - dx * 0.1, y + _v1.y * r, z + _v1.z * r - dz * 0.1, rand(0, 0.14), 0.5, false);
    }
    this.puff(this.alpha, x, y, z, dx * 0.5, 0.4, dz * 0.5, 0.08, 0.5, 0.9, 0.55, 0.6, 0.68, 0.2, 3, -0.3);
    this.lights.pulse(x, y, z, 9, 20, 0.35, 0.65, 1, 0.16);
  }

  /** One jagged discharge: midpoint-displaced segments with a hot core and a wide halo. */
  private bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, delay: number, I: number, forks: boolean): void {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.02) return;
    const n = Math.max(2, Math.min(this.tier === 0 ? 9 : 18, Math.ceil(len / 0.42)));
    const amp = Math.min(0.42, 0.06 + len * 0.045);
    let px = ax, py = ay, pz = az;
    let wx = 0, wy = 0, wz = 0;
    const p = this.p;
    for (let i = 1; i <= n; i++) {
      const t = i / n, env = Math.sin(Math.PI * t);
      wx = wx * 0.55 + rand(-amp, amp); wy = wy * 0.55 + rand(-amp, amp); wz = wz * 0.55 + rand(-amp, amp);
      const x = ax + dx * t + wx * env, y = ay + dy * t + wy * env, z = az + dz * t + wz * env;
      const sx = x - px, sy = y - py, sz = z - pz;
      for (let k = 0; k < 2; k++) {
        p.reset(); p.emissive = true;
        p.px = px - sx * 0.08; p.py = py - sy * 0.08; p.pz = pz - sz * 0.08; p.vx = sx * 1.16; p.vy = sy * 1.16; p.vz = sz * 1.16;
        p.mode = PMode.AXIAL; p.life = 0.075; p.delay = delay; p.fadeOut = 0.2; p.tile = PT.BEAM;
        if (k === 0) { p.size0 = p.size1 = 0.034 * (0.5 + 0.5 * I); p.r = 6 * I; p.g = 10 * I; p.b = 16 * I; } else { p.size0 = p.size1 = 0.26; p.r = 0.12 * I; p.g = 0.34 * I; p.b = 0.95 * I; }
        this.add.emit(p);
      }
      if (forks && i < n && chance(0.22)) this.bolt(x, y, z, x + dx * 0.12 + rand(-0.5, 0.5), y + dy * 0.12 + rand(-0.6, 0.5), z + dz * 0.12 + rand(-0.5, 0.5), delay, I * 0.45, false);
      px = x; py = y; pz = z;
    }
  }

  // ----------------------------------------------------------------------------------------------
  // thrown things and things that stay
  // ----------------------------------------------------------------------------------------------

  /** A gob of acid from `from` to `to` in `dur` seconds (a ballistic arc). The pool itself is acidPool(). */
  acidSpit(from: THREE.Vector3, to: THREE.Vector3, dur: number): void {
    if (this.lod(from) <= 0 && this.lod(to) <= 0) return;
    const G = 9.8;
    const vx = (to.x - from.x) / dur, vz = (to.z - from.z) / dur, vy = (to.y - from.y) / dur + 0.5 * G * dur;
    const p = this.p;
    const sun = this.sunAt(from.x, from.y + 0.3, from.z);
    for (let i = 0; i < 3; i++) {
      p.reset();
      p.px = from.x; p.py = from.y; p.pz = from.z; p.vx = vx; p.vy = vy; p.vz = vz; p.gravity = G;
      p.life = dur; p.size0 = 0.34 - i * 0.07; p.size1 = 0.62 - i * 0.1; p.rot = rand(0, TAU); p.spin = rand(-3, 3); p.delay = i * 0.03;
      p.r = 0.36; p.g = 0.5; p.b = 0.05; p.sun = sun; p.tile = i & 1 ? FLIP.BLOOD_C : FLIP.BLOOD_D; p.fadeOut = 0.95;
      this.alpha.emit(p);
    }
    p.reset(); p.emissive = true; // a faint inner glow so it can be seen coming at night
    p.px = from.x; p.py = from.y; p.pz = from.z; p.vx = vx; p.vy = vy; p.vz = vz; p.gravity = G; p.life = dur;
    p.size0 = p.size1 = 0.5; p.r = 0.24; p.g = 0.42; p.b = 0.04; p.tile = PT.SOFT; p.fadeOut = 0.95;
    this.add.emit(p);
    const n = this.count(18, 1);
    for (let i = 0; i < n; i++) { // drips shed along the way
      const t = (i / n) * dur * 0.95;
      p.reset();
      p.px = from.x + vx * t; p.py = from.y + vy * t - 0.5 * G * t * t; p.pz = from.z + vz * t;
      p.vx = vx * 0.55 + rand(-0.6, 0.6); p.vy = (vy - G * t) * 0.55 + rand(-0.4, 0.6); p.vz = vz * 0.55 + rand(-0.6, 0.6); p.gravity = G; p.drag = 0.3;
      p.mode = PMode.STRETCH; p.stretch = 0.03; p.life = rand(0.35, 0.7); p.size0 = rand(0.018, 0.04); p.size1 = p.size0 * 0.7; p.delay = t; p.floor = Math.min(from.y, to.y) - 0.2;
      p.r = 0.3; p.g = 0.44; p.b = 0.04; p.sun = sun; p.tile = PT.DROP; p.fadeOut = 0.8;
      this.alpha.emit(p);
    }
    this.schedule(0, dur, to.x, to.y, to.z, vx, vz);
  }

  private acidSplash(x: number, y: number, z: number): void {
    const fl = y + LIFT, sun = this.sunAt(x, y + 0.5, z);
    const p = this.p;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + rand(-0.4, 0.4);
      this.spray(x, fl + 0.05, z, Math.cos(a), rand(0.5, 1.1), Math.sin(a), rand(0.7, 1.1), rand(0.3, 0.42), i & 1 ? FLIP.BLOOD_A : FLIP.BLOOD_B, sun, 0.34, 0.47, 0.05);
    }
    const n = this.count(14, 1);
    for (let i = 0; i < n; i++) {
      this.cone(_v1, _up, 1.2);
      const sp = rand(2, 5);
      p.reset();
      p.px = x; p.py = fl + 0.05; p.pz = z; p.vx = _v1.x * sp; p.vy = _v1.y * sp; p.vz = _v1.z * sp; p.gravity = 9.8; p.drag = 0.4;
      p.mode = PMode.STRETCH; p.stretch = 0.03; p.life = rand(0.4, 0.9); p.size0 = p.size1 = rand(0.015, 0.035); p.floor = fl; p.sun = sun;
      p.r = 0.3; p.g = 0.44; p.b = 0.04; p.tile = PT.DROP; p.fadeOut = 0.85;
      this.alpha.emit(p);
    }
    for (let i = 0; i < 3; i++) this.puff(this.alpha, x + rand(-0.4, 0.4), fl + 0.2, z + rand(-0.4, 0.4), rand(-0.4, 0.4), rand(0.5, 1.2), rand(-0.4, 0.4), 0.3, rand(1, 1.5), rand(1, 1.7), 0.46, 0.52, 0.24, 0.32, 1.6, -0.4, fl, sun);
    this.lights.pulse(x, y + 0.5, z, 4.5, 4, 0.5, 1, 0.15, 0.35);
  }

  /** A lit bottle tumbling from `from` to `to` in `dur` seconds, then breaking. The burning patch is fire(). */
  molotov(from: THREE.Vector3, to: THREE.Vector3, dur: number): void {
    this.bottles.throw(from, to, dur);
    this.schedule(1, dur, to.x, to.y, to.z, (to.x - from.x) / dur, (to.z - from.z) / dur);
  }

  private bottleBreak(x: number, y: number, z: number, dx: number, dz: number): void {
    const p = this.p;
    const fl = y + LIFT;
    _v2.set(dx * 0.08, 1, dz * 0.08).normalize();
    this.bits(Chunk.GLASS, x, y + 0.1, z, _v2, this.count(14, 1), 0.015, 0.06, 0.2, 0.11, 0.04, 0.08, 0, 2, 6, 1.2, fl, 9);
    for (let i = 0; i < 4; i++) {
      const s = rand(2, 3), a = rand(0, TAU), r = i === 0 ? 0 : rand(0.6, 1.3);
      p.reset(); p.emissive = true;
      p.px = x + Math.cos(a) * r + dx * 0.05; p.py = fl + s * 0.3; p.pz = z + Math.sin(a) * r + dz * 0.05; p.vy = 1.2; p.drag = 1;
      p.life = rand(0.6, 0.95); p.size0 = s * 0.8; p.size1 = s * 1.15; p.rot = rand(-0.5, 0.5); p.r = p.g = p.b = 1.7; p.tile = FLIP.EXPLOSION; p.fadeOut = 0.5; p.delay = i * 0.03; p.floor = fl;
      this.add.emit(p);
    }
    this.sparkBurst(x, y + 0.15, z, _up, this.count(18, 1), 2, 8, 1.3, fl);
    this.glow(x, y + 0.4, z, 3.5, 2.4, 1, 0.6, 0.25, 0.14);
    this.lights.pulse(x, y + 0.7, z, 14, 60, 1, 0.52, 0.2, 0.7);
  }

  /** A pool of spitter acid until clearArea(id). */
  acidPool(id: number, pos: THREE.Vector3, radius: number): void {
    const e = this.emitter('acid', id, pos, radius);
    e.t = 0;
    this.areas.add(Area.ACID, pos.x, pos.y, pos.z, radius, 60, id);
    this.lights.hold(id, pos.x, pos.y + 0.35, pos.z, radius * 2.1, 1.5, 0.5, 1, 0.14, 0.15);
  }

  /** A cloud of bloater gas until clearArea(id). */
  gas(id: number, pos: THREE.Vector3, radius: number): void {
    const e = this.emitter('gas', id, pos, radius);
    const n = this.count(9, 1);
    for (let i = 0; i < n; i++) this.gasPuff(e, 0);
  }

  /** Burning fuel (Molotov, wreck, bin) until clearArea(id). */
  fire(id: number, pos: THREE.Vector3, radius: number): void {
    const e = this.emitter('fire', id, pos, radius);
    this.areas.add(Area.FUEL, pos.x, pos.y, pos.z, radius, 1e5, id);
    this.lights.hold(id, pos.x, pos.y + 0.75 + radius * 0.12, pos.z, 5 + radius * 3.4, 9 + radius * 5, 1, 0.47, 0.16, 0.42);
    const d = this.d.reset();
    d.px = pos.x; d.py = pos.y + LIFT; d.pz = pos.z; d.rot = rand(0, TAU); d.size = radius * 2.1; d.tile = DT.SCORCH;
    d.life = 40 + this.decalLife; d.rough = 1; d.grow = 2.5; d.start = 0.3; d.fade = 8; d.opacity = 0.85;
    this.decals.emit(d);
    const n = this.flames(e);
    for (let i = 0; i < n; i++) this.flame(e, true);
  }

  /** Glowing embers drifting up from `pos` until clearArea(id). */
  embers(id: number, pos: THREE.Vector3, radius = 1): void { this.emitter('embers', id, pos, radius); }

  /**
   * Smoke rising from a fire: `smokeColumn(id, pos, height)` keeps a column standing until clearArea(id) (skyline, wrecks);
   * `smokeColumn(pos, amount)` is a single puff (exhaust).
   */
  smokeColumn(id: number, pos: THREE.Vector3, height?: number): void;
  smokeColumn(pos: THREE.Vector3, amount?: number): void;
  smokeColumn(a: number | THREE.Vector3, b?: THREE.Vector3 | number, c?: number): void {
    if (typeof a !== 'number') {
      const k = Math.min(2, (b as number | undefined) ?? 1);
      if (this.lod(a) <= 0) return;
      this.puff(this.alpha, a.x, a.y, a.z, rand(-0.2, 0.2), rand(0.4, 0.9), rand(-0.2, 0.2), 0.25 + 0.3 * k, 1 + 2 * k, rand(1.6, 2.6), 0.13, 0.13, 0.14, 0.25 + 0.3 * k, 1.2, -0.5, -1000, this.sunAt(a.x, a.y + 1, a.z));
      return;
    }
    const pos = b as THREE.Vector3;
    const e = this.emitter('column', a, pos, 1, c ?? 40);
    e.sun = 1;
    // it has been burning for a while: fill the column
    const life = this.columnLife(e.h), n = Math.ceil(life * this.columnRate());
    for (let i = 0; i < n; i++) this.columnPuff(e, -((i + Math.random() * 0.6) / n) * life);
  }

  /** End an acid pool, cloud, fire, column or ember source. */
  clearArea(id: number): void {
    for (const e of this.emitters) if (e.on && e.id === id) e.on = false;
    this.areas.end(id);
    this.lights.release(id);
  }

  private emitter(kind: EmitterKind, id: number, pos: THREE.Vector3, r: number, h = 0): Emitter {
    let s = this.emitters[0];
    for (const e of this.emitters) { if (e.on && e.id === id && e.kind === kind) { s = e; break; } if (!e.on) s = e; }
    s.on = true; s.id = id; s.kind = kind; s.x = pos.x; s.y = pos.y; s.z = pos.z; s.r = r; s.h = h; s.t = 0; s.a0 = s.a1 = s.a2 = 0;
    s.sun = this.sunAt(pos.x, pos.y + 1.5, pos.z);
    return s;
  }

  private flameN = 0;
  private flames(e: Emitter): number { return Math.max(3, Math.min([11, 18, 28, 36][this.tier], Math.round(e.r * e.r * 2.4 + 3))); }

  private flame(e: Emitter, first: boolean): void {
    // golden-angle steps: the flames always cover the whole patch, never bunch up on one side
    const i = ++this.flameN, a = i * 2.39996 + rand(-0.3, 0.3), u = Math.sqrt((i * 0.618034) % 1), r = u * e.r * 0.86;
    const h = (1.05 + 1.5 * (1 - u * 0.65)) * rand(0.75, 1.2) * Math.min(1.25, 0.55 + e.r * 0.25);
    const p = this.p.reset(); p.emissive = true;
    p.px = e.x + Math.cos(a) * r; p.py = e.y + 0.02 - h * 0.03; p.pz = e.z + Math.sin(a) * r;
    p.vx = this.wind.x * 0.25 * h + rand(-0.08, 0.08); p.vy = h; p.vz = this.wind.z * 0.25 * h + rand(-0.08, 0.08);
    p.mode = PMode.AXIAL; p.life = rand(0.9, 1.6);
    p.size0 = h * rand(0.55, 0.72); p.size1 = p.size0 * 1.12;
    p.rot = Math.random(); p.spin = chance(0.5) ? 1 : -1;
    const I = rand(1.5, 2.1); p.r = p.g = p.b = I; p.a = 0.95; p.tile = FLIP.FIRE; p.fadeIn = 0.22; p.fadeOut = 0.6; p.floor = e.y;
    if (first) p.delay = rand(0, 0.35) + u * 0.25;
    this.vol.emit(p);
  }

  private gasPuff(e: Emitter, delay: number): void {
    const a = rand(0, TAU), r = Math.sqrt(Math.random()) * e.r * 0.75, k = rand(0.85, 1.15);
    this.puff(this.vol, e.x + Math.cos(a) * r * 0.5, e.y + rand(0.3, 1.1), e.z + Math.sin(a) * r * 0.5, Math.cos(a + 0.9) * rand(0.3, 1), rand(0, 0.35), Math.sin(a + 0.9) * rand(0.3, 1),
      e.r * 0.45, e.r * rand(0.75, 1), rand(2.6, 4.2), 0.37 * k, 0.39 * k, 0.1 * k, rand(0.3, 0.44), 0.8, -0.03, e.y, e.sun, delay, 0.22);
  }

  private columnLife(h: number): number { return THREE.MathUtils.clamp(h / 3.4, 6, 26); }
  private columnRate(): number { return [0.5, 0.7, 0.95, 1.1][this.tier]; }

  private columnPuff(e: Emitter, delay: number): void {
    const life = this.columnLife(e.h), v = e.h / life, k = rand(0.8, 1.15), s = e.h * rand(0.3, 0.42);
    const p = this.p.reset();
    p.px = e.x + rand(-0.6, 0.6); p.py = e.y + 1; p.pz = e.z + rand(-0.6, 0.6);
    // drag 0.5 with buoyancy tuned to a steady climb
    p.drag = 0.5; p.gravity = -v * 0.5; p.vy = v * 1.3; p.vx = rand(-0.5, 0.5); p.vz = rand(-0.5, 0.5);
    p.life = life; p.size0 = Math.max(2.2, e.h * 0.09); p.size1 = s; p.rot = rand(0, TAU); p.spin = rand(-0.12, 0.12);
    p.r = 0.13 * k; p.g = 0.125 * k; p.b = 0.12 * k; p.a = 0.85; p.sun = 1; p.tile = FLIP.SMOKE; p.fadeIn = 0.03; p.fadeOut = 0.35; p.delay = delay;
    this.vol.emit(p);
  }

  private ember(x: number, y: number, z: number, r: number): void {
    const a = rand(0, TAU), q = Math.sqrt(Math.random()) * r;
    const p = this.p.reset(); p.emissive = true;
    p.px = x + Math.cos(a) * q; p.py = y + rand(0.1, 0.8); p.pz = z + Math.sin(a) * q;
    p.vx = rand(-0.7, 0.7); p.vy = rand(1.2, 3); p.vz = rand(-0.7, 0.7); p.drag = 0.5; p.gravity = -0.9;
    p.mode = PMode.STRETCH; p.stretch = 0.02; p.life = rand(0.9, 2.4); p.size0 = rand(0.01, 0.02); p.size1 = 0.006;
    p.r = 16; p.g = 6; p.b = 1.2; p.heat = 0.8; p.tile = PT.SOFT; p.fadeOut = 0.4;
    this.add.emit(p);
  }

  private runEmitters(dt: number): void {
    for (const e of this.emitters) {
      if (!e.on) continue;
      e.t += dt;
      _v1.set(e.x, e.y, e.z);
      const lod = e.kind === 'column' ? 1 : this.lod(_v1) * this.detailCap();
      if (lod <= 0) continue;
      switch (e.kind) {
        case 'fire': {
          e.a0 += (dt * this.flames(e) * lod) / 1.12;
          while (e.a0 >= 1) { e.a0--; this.flame(e, false); }
          e.a1 += dt * (1.1 + e.r * 0.55) * lod;
          while (e.a1 >= 1) {
            e.a1--;
            const a = rand(0, TAU), r = rand(0, e.r * 0.6), c = rand(0.07, 0.12);
            this.puff(this.vol, e.x + Math.cos(a) * r, e.y + rand(1.1, 1.8), e.z + Math.sin(a) * r, 0, rand(1.4, 2.2), 0, 0.7, 1.4 + e.r * rand(0.5, 0.8), rand(2, 3.4), c, c * 0.95, c * 0.9, rand(0.32, 0.5), 0.6, -1.2, -1000, e.sun, 0, 0.18);
          }
          e.a2 += dt * (4 + e.r * 3) * lod;
          while (e.a2 >= 1) { e.a2--; this.ember(e.x, e.y, e.z, e.r * 0.8); }
          break;
        }
        case 'gas': {
          e.a0 += (dt * 9 * lod) / 3.2;
          while (e.a0 >= 1) { e.a0--; this.gasPuff(e, 0); }
          break;
        }
        case 'acid': {
          e.a0 += dt * (2.2 + e.r * 2) * lod;
          while (e.a0 >= 1) { // bubbles popping
            e.a0--;
            const a = rand(0, TAU), r = Math.sqrt(Math.random()) * e.r * 0.8;
            const x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r;
            for (let i = 0; i < 2; i++) {
              const p = this.p.reset();
              p.px = x; p.py = e.y + LIFT; p.pz = z; p.vx = rand(-0.6, 0.6); p.vy = rand(1, 2.4); p.vz = rand(-0.6, 0.6); p.gravity = 9.8; p.floor = e.y + LIFT;
              p.life = 0.5; p.size0 = p.size1 = rand(0.012, 0.026); p.r = 0.36; p.g = 0.5; p.b = 0.05; p.sun = e.sun; p.tile = PT.DROP; p.fadeOut = 0.8;
              this.alpha.emit(p);
            }
          }
          e.a1 += dt * 1.3 * lod;
          while (e.a1 >= 1) {
            e.a1--;
            const a = rand(0, TAU), r = Math.sqrt(Math.random()) * e.r * 0.7;
            this.puff(this.vol, e.x + Math.cos(a) * r, e.y + 0.2, e.z + Math.sin(a) * r, 0, rand(0.3, 0.7), 0, 0.3, rand(0.9, 1.5), rand(1.6, 2.6), 0.42, 0.5, 0.2, rand(0.16, 0.28), 1, -0.35, e.y, e.sun, 0, 0.25);
          }
          break;
        }
        case 'embers': {
          e.a0 += dt * 7 * lod;
          while (e.a0 >= 1) { e.a0--; this.ember(e.x, e.y, e.z, e.r); }
          break;
        }
        case 'column': {
          e.a0 += dt * this.columnRate();
          while (e.a0 >= 1) { e.a0--; this.columnPuff(e, 0); }
        }
      }
    }
  }

  /** Several fires at once share the budget. */
  private detailCap(): number {
    let n = 0;
    for (const e of this.emitters) if (e.on && e.kind !== 'column' && e.kind !== 'embers') n++;
    return n <= 3 ? 1 : 3 / n;
  }

  private schedule(kind: 0 | 1, inS: number, x: number, y: number, z: number, dx: number, dz: number): void {
    let s = this.later[0];
    for (const l of this.later) if (l.at < 0) { s = l; break; }
    s.at = this.time + inS; s.kind = kind; s.x = x; s.y = y; s.z = z; s.dx = dx; s.dz = dz;
  }

  // ----------------------------------------------------------------------------------------------
  // frame
  // ----------------------------------------------------------------------------------------------

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    this.shared.uTime.value = t;
    this.depth.invalidate();
    _cam.setFromMatrixPosition(this.camera.matrixWorld);
    this.readLight();
    for (const l of this.later) {
      if (l.at < 0 || t < l.at) continue;
      l.at = -1;
      if (l.kind === 0) this.acidSplash(l.x, l.y, l.z); else this.bottleBreak(l.x, l.y, l.z, l.dx, l.dz);
    }
    this.bottles.update(dt, this.onBottle);
    if (dt > 0) this.runEmitters(dt);
    this.lights.update(dt, t, _cam);
    this.areas.update();
    this.vol.flush(t);
    this.alpha.flush(t);
    this.add.flush(t);
    this.decals.flush(t);
    this.chunks.flush(t);
    if (this.warm > 0) { this.warm--; this.warmUp(); }
  }

  private bottleAcc = 0;
  private bottleLit = 0;
  /** Flame trailing a bottle in flight. */
  private onBottle = (x: number, y: number, z: number, dt: number): void => {
    this.bottleAcc += dt * 45;
    while (this.bottleAcc >= 1) {
      this.bottleAcc--;
      const p = this.p.reset(); p.emissive = true;
      p.px = x + rand(-0.03, 0.03); p.py = y + rand(-0.02, 0.05); p.pz = z + rand(-0.03, 0.03); p.vx = rand(-0.3, 0.3); p.vy = rand(0.2, 0.9); p.vz = rand(-0.3, 0.3);
      p.life = rand(0.22, 0.4); p.size0 = 0.24; p.size1 = 0.42; p.rot = rand(0, TAU); p.r = p.g = p.b = 1.6; p.tile = FLIP.EXPLOSION; p.fadeOut = 0.3; p.fadeIn = 0.05;
      this.add.emit(p);
    }
    this.bottleLit += dt;
    if (this.bottleLit > 0.05) { this.bottleLit = 0; this.lights.pulse(x, y, z, 5, 5, 1, 0.5, 0.2, 0.12); }
  };

  /** Draw every layer once with nothing alive in it: shaders compile and textures upload before they are needed. */
  private warmUp(): void {
    for (const l of [this.vol, this.alpha, this.add, this.decals, this.chunks]) { l.mesh.visible = true; l.mesh.geometry.instanceCount = Math.max(1, l.mesh.geometry.instanceCount); }
    this.areas.mesh.visible = true;
    this.lights.mesh.visible = true;
  }

  /** Sun, sky and fog of the moment, straight from the scene's lights: smoke and dust sit in the same light as the campus. */
  private readLight(): void {
    if (!this.sun || !this.hemi) {
      for (const o of this.scene.children) {
        const l = o as THREE.DirectionalLight & THREE.HemisphereLight;
        if (l.isDirectionalLight && !this.sun) this.sun = l;
        else if (l.isHemisphereLight && !this.hemi) this.hemi = l;
      }
    }
    const s = this.shared;
    const fog = this.scene.fog as THREE.FogExp2 | null;
    const env = (this.scene.environmentIntensity ?? 1) * 0.55;
    if (this.sun) {
      this.sunW.copy(this.sun.position).sub(this.sun.target.position).normalize();
      s.uSunDir.value.copy(this.sunW).transformDirection((this.camera as THREE.PerspectiveCamera).matrixWorldInverse);
      s.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.visible ? this.sun.intensity / Math.PI : 0);
      this.areas.uSunW.value.copy(this.sunW);
    }
    if (this.hemi) {
      s.uSky.value.copy(this.hemi.color).multiplyScalar(this.hemi.intensity / Math.PI);
      s.uGnd.value.copy(this.hemi.groundColor).multiplyScalar(this.hemi.intensity / Math.PI);
    }
    if (fog) { _c.copy(fog.color).multiplyScalar(env); s.uSky.value.add(_c); _c.multiplyScalar(0.35); s.uGnd.value.add(_c); }
    // the lamp posts are painted light, not THREE lights: let blood and dust near them catch a little of it
    const lamp = 0.13 * (1 - Math.min(1, s.uSky.value.g / 0.4));
    s.uSky.value.r += lamp; s.uSky.value.g += lamp * 0.88; s.uSky.value.b += lamp * 0.7;
    s.uGnd.value.r += lamp * 0.6; s.uGnd.value.g += lamp * 0.52; s.uGnd.value.b += lamp * 0.42;
    const k = s.uSky.value, q = s.uSunCol.value;
    const amb = 0.3 * k.r + 0.6 * k.g + 0.1 * k.b, sl = 0.3 * q.r + 0.6 * q.g + 0.1 * q.b;
    this.day = Math.min(1, amb / 0.5);
    this.lights.uAmb.value = Math.max(0.1, Math.PI * (amb + sl * 0.5));
  }

  /** Kept for callers of the old API; the effects read the scene's lights themselves. */
  setNight(_n: number): void { /* see readLight */ }

  /** Remove everything, including areas. */
  clear(): void {
    this.vol.clear(); this.alpha.clear(); this.add.clear(); this.decals.clear(); this.chunks.clear(); this.lights.clear(); this.areas.clear(); this.bottles.clear();
    for (const e of this.emitters) e.on = false;
    for (const l of this.later) l.at = -1;
  }

  /** Debug readout (scans buffers; don't call every frame in production). */
  stats(): { particles: number; decals: number; chunks: number; lights: number; drawCalls: number; capacity: { particles: number; decals: number } } {
    const t = this.time;
    let calls = 0;
    for (const m of [this.vol, this.alpha, this.add, this.decals, this.chunks, this.lights, this.areas]) if (m.mesh.visible) calls++;
    return {
      particles: this.vol.countLive(t) + this.alpha.countLive(t) + this.add.countLive(t),
      decals: this.decals.countLive(t), chunks: this.chunks.countLive(t), lights: this.lights.live,
      drawCalls: calls,
      capacity: { particles: this.vol.capacity + this.alpha.capacity + this.add.capacity, decals: this.decals.capacity },
    };
  }

  dispose(): void {
    for (const l of [this.vol, this.alpha, this.add, this.decals, this.chunks, this.lights, this.areas]) l.dispose();
    this.bottles.dispose();
    this.mat.dispose();
    this.depth.dispose();
    this.pTex.dispose();
    this.dTex.dispose();
    this.flip.dispose();
  }

  // ----------------------------------------------------------------------------------------------
  // building blocks
  // ----------------------------------------------------------------------------------------------

  /** Distance LOD: 1 near, fades to ~0.3 by 120 m, 0 (skip) beyond 220 m. */
  private lod(p: THREE.Vector3): number {
    const d = _cam.distanceTo(p);
    // far impacts get bigger puffs so they still read at gameplay distance
    this.far = d < 10 ? 1 : Math.min(2, 1 + (d - 10) / 25);
    if (d < 30) return 1;
    if (d > 220) return 0;
    return d < 120 ? 1 - ((d - 30) / 90) * 0.7 : 0.3;
  }

  private count(n: number, lod: number): number {
    const x = n * this.detail * lod;
    const i = Math.floor(x);
    return i + (Math.random() < x - i ? 1 : 0);
  }

  /** Floor height under a point; without a probe the point is taken to be `above` metres over it. */
  private floorAt(x: number, y: number, z: number, above: number): number {
    if (!this.probe) return y - above;
    const g = this.probe.groundAt(x, z, y + 0.05);
    return g > y - 12 ? g : y - above;
  }

  /** Does the sun (or moon) reach this spot? One ray, reused for a moment around the same place. */
  private sunAt(x: number, y: number, z: number): number {
    if (!this.probe) return 0.6;
    const dx = x - this.sunX, dy = y - this.sunY, dz = z - this.sunZ;
    if (this.time - this.sunT < 0.5 && dx * dx + dy * dy + dz * dz < 1) return this.sunV;
    this.sunX = x; this.sunY = y; this.sunZ = z; this.sunT = this.time;
    const s = this.sunW;
    this.sunV = s.y < 0.02 ? 0 : this.probe.raycast(x + s.x * 0.15, y + s.y * 0.15, z + s.z * 0.15, s.x, s.y, s.z, 90, undefined, true) ? 0.06 : 0.9;
    return this.sunV;
  }

  private basis(axis: THREE.Vector3): void {
    const ax = axis.x, ay = axis.y, az = axis.z;
    if (Math.abs(ay) < 0.9) _t1.set(az, 0, -ax); else _t1.set(0, -az, ay);
    _t1.normalize();
    _t2.set(ay * _t1.z - az * _t1.y, az * _t1.x - ax * _t1.z, ax * _t1.y - ay * _t1.x);
  }

  /** Random direction within `angle` radians of `axis` (axis must be normalised-ish). */
  private cone(out: THREE.Vector3, axis: THREE.Vector3, angle: number): THREE.Vector3 {
    const ax = axis.x, ay = axis.y, az = axis.z;
    this.basis(axis);
    const cosA = 1 - Math.random() * (1 - Math.cos(angle));
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const phi = Math.random() * TAU;
    const c = Math.cos(phi) * sinA, s = Math.sin(phi) * sinA;
    out.set(ax * cosA + _t1.x * c + _t2.x * s, ay * cosA + _t1.y * c + _t2.y * s, az * cosA + _t1.z * c + _t2.z * s);
    return out.normalize();
  }

  /** Time until a drop from height `h` lands, with gravity g and linear drag k (bisection, no allocation). */
  private landTime(h: number, vy: number, g: number, k: number): number {
    if (h <= 0) return 0.05;
    let lo = 0, hi = 0.25;
    while (dragY(hi, h, vy, g, k) > 0 && hi < 4) hi *= 2;
    if (hi >= 4) return 4;
    for (let i = 0; i < 12; i++) {
      const m = (lo + hi) * 0.5;
      if (dragY(m, h, vy, g, k) > 0) lo = m; else hi = m;
    }
    return (lo + hi) * 0.5;
  }

  /** One lit smoke / dust sprite (simulated flipbook). */
  private puff(layer: ParticleLayer, x: number, y: number, z: number, vx: number, vy: number, vz: number, s0: number, s1: number, life: number,
    r: number, g: number, b: number, a: number, drag: number, gravity: number, floor = -1000, sun = 0.6, delay = 0, fadeIn = 0.05): void {
    const p = this.p.reset();
    p.px = x; p.py = y; p.pz = z; p.vx = vx; p.vy = vy; p.vz = vz;
    // the puff fills about two thirds of its tile
    p.size0 = s0 * 1.5; p.size1 = s1 * 1.5; p.life = life; p.rot = Math.random() * TAU; p.spin = rand(-0.5, 0.5);
    p.r = r; p.g = g; p.b = b; p.a = a; p.drag = drag; p.gravity = gravity; p.floor = floor; p.sun = sun; p.delay = delay;
    p.tile = FLIP.SMOKE; p.fadeIn = fadeIn; p.fadeOut = 0.3;
    layer.emit(p);
  }

  /** Quick narrow jets of dust along the normal. */
  private jet(x: number, y: number, z: number, n: THREE.Vector3, count: number, r: number, g: number, b: number, big: number, fl: number, sun: number): void {
    for (let i = 0; i < count; i++) {
      this.cone(_v1, n, 0.28);
      const sp = rand(3.5, 6.5);
      this.puff(this.alpha, x, y, z, _v1.x * sp, _v1.y * sp, _v1.z * sp, 0.04 * big, rand(0.28, 0.42) * big, rand(0.4, 0.7), r, g, b, 0.6, 6.5, 0.4, fl, sun, 0, 0.02);
    }
  }

  /** A sheet of liquid thrown along (dx,dy,dz). */
  private spray(x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, life: number, tile: number, sun: number, r: number = BLOOD[0], g: number = BLOOD[1], b: number = BLOOD[2]): void {
    const k = (len * 0.62) / Math.max(1e-3, Math.hypot(dx, dy, dz));
    const p = this.p.reset();
    p.px = x; p.py = y; p.pz = z; p.vx = dx * k; p.vy = dy * k; p.vz = dz * k;
    p.mode = PMode.AXIAL; p.life = life; p.size0 = len * 0.62; p.size1 = len * 1.05; p.spin = chance(0.5) ? 1 : -1;
    p.r = r; p.g = g; p.b = b; p.sun = sun; p.tile = tile; p.fadeOut = 0.6;
    this.alpha.emit(p);
  }

  /** Falling drops; up to `marks` of them leave a spot where they land. */
  private drops(x: number, y: number, z: number, dir: THREE.Vector3, n: number, marks: number, vmin: number, vmax: number, spread: number, fl: number, sun: number): void {
    const p = this.p, g = 9.8, k = 0.35;
    for (let i = 0; i < n; i++) {
      this.cone(_v1, dir, spread);
      const sp = rand(vmin, vmax);
      const vx = _v1.x * sp, vy = _v1.y * sp + rand(0.3, 1.5), vz = _v1.z * sp;
      const tl = this.landTime(y - fl, vy, g, k);
      const c = rand(0.8, 1.2);
      p.reset();
      p.px = x; p.py = y; p.pz = z; p.vx = vx; p.vy = vy; p.vz = vz; p.gravity = g; p.drag = k;
      p.mode = PMode.STRETCH; p.stretch = 0.034; p.life = Math.min(tl + 0.02, 2); p.floor = fl;
      p.size0 = p.size1 = i % 5 === 0 ? rand(0.026, 0.042) : rand(0.009, 0.022);
      p.r = BLOOD[0] * c; p.g = BLOOD[1] * c; p.b = BLOOD[2] * c; p.sun = sun; p.tile = PT.DROP; p.fadeOut = 0.97;
      this.alpha.emit(p);
      if (marks > 0 && tl < 2 && i % 3 === 0) {
        marks--;
        const h = (1 - Math.exp(-k * tl)) / k; // horizontal travel under drag
        this.stain(x + vx * h, fl, z + vz * h, chance(0.8) ? DT.DROP_A : DT.DROPS, rand(0.05, 0.16), tl);
      }
    }
  }

  /** Blood thrown past the target: onto the wall if there is one within reach, else in a streak along the floor. */
  private spatter(x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, fl: number): void {
    const hit = this.probe?.raycast(x + dx * 0.3, y + dy * 0.3, z + dz * 0.3, dx, dy, dz, 3.6, undefined, true);
    const d = this.d.reset();
    const c = rand(0.85, 1.15);
    d.r = BLOOD_DECAL[0] * c; d.g = BLOOD_DECAL[1] * c; d.b = BLOOD_DECAL[2] * c; d.rough = 0.27; d.bump = 1.1; d.life = this.decalLife; d.fade = 4; d.grow = 0.09; d.start = 0.35;
    if (hit && hit.ny < 0.6) {
      d.px = hit.x + hit.nx * 0.012; d.py = hit.y; d.pz = hit.z + hit.nz * 0.012; d.nx = hit.nx; d.ny = hit.ny; d.nz = hit.nz;
      d.tile = hit.dist < 1.4 ? DT.SPLAT_BIG : DT.DROPS; d.size = size * (0.75 + hit.dist * 0.22); d.rot = rand(0, TAU); d.delay = hit.dist / 11;
      this.decals.emit(d);
      if (size > 0.8) { d.tile = DT.SPLAT_ROUND; d.size = size * 0.4; d.px += rand(-0.2, 0.2) * Math.abs(hit.nz); d.pz += rand(-0.2, 0.2) * Math.abs(hit.nx); d.py += rand(-0.25, 0.25); this.decals.emit(d); }
      return;
    }
    let hx = dx, hz = dz;
    const hl = Math.hypot(hx, hz);
    if (hl < 0.2) { const a = rand(0, TAU); hx = Math.cos(a); hz = Math.sin(a); } else { hx /= hl; hz /= hl; }
    const back = rand(0.4, 1.25) * Math.min(1.7, 0.6 + (y - fl) * 0.55);
    d.px = x + hx * back; d.pz = z + hz * back; d.py = this.probe ? this.floorAt(d.px, y, d.pz, y - fl) + LIFT : fl;
    if (Math.abs(d.py - fl) > 1.5) return; // over an edge
    d.tile = chance(0.5) ? DT.SPRAY_A : DT.SPRAY_B; d.size = size * 1.1; d.rot = Math.atan2(hx, hz);
    d.delay = Math.sqrt((Math.max(0.05, y - fl) * 2) / 9.8) * 0.85;
    this.decals.emit(d);
  }

  /** A blood mark on a level floor at height y. */
  private stain(x: number, y: number, z: number, tile: number, size: number, delay: number, bile = false, life = this.decalLife): void {
    const d = this.d.reset();
    d.px = x; d.py = y; d.pz = z; d.rot = Math.random() * TAU; d.size = size; d.tile = tile; d.life = life; d.fade = 4;
    const c = rand(0.8, 1.15);
    if (bile) { d.r = 0.2 * c; d.g = 0.19 * c; d.b = 0.02; } else { d.r = BLOOD_DECAL[0] * c; d.g = BLOOD_DECAL[1] * c; d.b = BLOOD_DECAL[2] * c; }
    d.rough = 0.27; d.bump = 1.2; d.delay = delay; d.grow = 0.1; d.start = 0.35;
    this.decals.emit(d);
  }

  /** A bullet mark. */
  private mark(point: THREE.Vector3, normal: THREE.Vector3, tile: number, size: number, rough: number, bump: number, rot = Math.random() * TAU): void {
    const d = this.d.reset();
    d.px = point.x; d.py = point.y; d.pz = point.z; d.nx = normal.x; d.ny = normal.y; d.nz = normal.z;
    if (normal.y > 0.7) d.py += LIFT;
    d.rot = rot; d.size = size; d.tile = tile; d.life = this.decalLife; d.rough = rough; d.bump = bump; d.grow = 0.03; d.start = 0.6;
    this.decals.emit(d);
  }

  /** Solid bits thrown around `n`. */
  private bits(shape: number, x: number, y: number, z: number, n: THREE.Vector3, count: number, smin: number, smax: number, r: number, g: number, b: number, rough: number, metal: number,
    vmin: number, vmax: number, spread: number, floor: number, life = 4): void {
    const c = this.c;
    for (let i = 0; i < count; i++) {
      this.cone(_v1, n, spread);
      const sp = rand(vmin, vmax), k = rand(0.75, 1.2);
      c.reset();
      c.px = x; c.py = y; c.pz = z; c.vx = _v1.x * sp; c.vy = _v1.y * sp + rand(0.2, 1.2); c.vz = _v1.z * sp;
      c.shape = shape; c.size = smin + (smax - smin) * Math.random() ** 2; c.r = r * k; c.g = g * k; c.b = b * k; c.rough = rough; c.metal = metal;
      c.floor = floor; c.spin = rand(8, 30); c.bounce = shape === Chunk.MEAT ? 0.12 : rand(0.22, 0.42); c.life = life * rand(0.7, 1.3);
      this.chunks.emit(c);
    }
  }

  private glow(x: number, y: number, z: number, size: number, I: number, r: number, g: number, b: number, life: number, delay = 0): void {
    const p = this.p.reset(); p.emissive = true;
    p.px = x; p.py = y; p.pz = z; p.life = life; p.size0 = size * 0.7; p.size1 = size; p.rot = Math.random() * TAU;
    p.r = r * I; p.g = g * I; p.b = b * I; p.tile = PT.SOFT; p.fadeOut = 0.2; p.delay = delay;
    this.add.emit(p);
  }

  private star(x: number, y: number, z: number, size: number, I: number, r: number, g: number, b: number): void {
    const p = this.p.reset(); p.emissive = true;
    p.px = x; p.py = y; p.pz = z; p.life = 0.06; p.size0 = size; p.size1 = size * 1.3; p.rot = Math.random() * TAU;
    p.r = r * I; p.g = g * I; p.b = b * I; p.tile = PT.STAR_A; p.fadeOut = 0.3;
    this.add.emit(p);
  }

  private sparkBurst(x: number, y: number, z: number, n: THREE.Vector3, count: number, vmin: number, vmax: number, spread: number, floor: number, width = 0.02, blue = false): void {
    const p = this.p;
    for (let i = 0; i < count; i++) {
      this.cone(_v1, n, spread);
      const sp = vmin + (vmax - vmin) * Math.random() ** 1.6;
      p.reset(); p.emissive = true;
      p.px = x; p.py = y; p.pz = z; p.vx = _v1.x * sp; p.vy = _v1.y * sp + rand(0, 1.5); p.vz = _v1.z * sp;
      p.gravity = 9.8; p.drag = 1.3; p.mode = PMode.STRETCH; p.stretch = 0.035;
      p.life = rand(0.2, 0.85); p.size0 = width * rand(0.6, 1.2); p.size1 = p.size0 * 0.5;
      const I = rand(16, 34);
      if (blue) { p.r = I * 0.5; p.g = I * 0.8; p.b = I * 1.3; } else { p.r = I; p.g = I * 0.62; p.b = I * 0.24; p.heat = 1; }
      p.tile = PT.SOFT; p.fadeOut = 0.5; p.floor = floor;
      this.add.emit(p);
    }
  }

  /** Tiny glints (glass dust). */
  private sparkle(x: number, y: number, z: number, n: THREE.Vector3, count: number, floor: number, r: number, g: number, b: number): void {
    const p = this.p;
    for (let i = 0; i < count; i++) {
      this.cone(_v1, n, 1);
      const sp = rand(1, 4.5);
      p.reset(); p.emissive = true;
      p.px = x; p.py = y; p.pz = z; p.vx = _v1.x * sp; p.vy = _v1.y * sp + 0.5; p.vz = _v1.z * sp; p.gravity = 9.8; p.drag = 0.8;
      p.life = rand(0.3, 0.7); p.size0 = p.size1 = rand(0.008, 0.016); p.r = r * 1.6; p.g = g * 1.6; p.b = b * 1.6; p.tile = PT.SOFT; p.floor = floor;
      this.add.emit(p);
    }
  }

  /** A burning fragment: a bright head on an arc, with a string of dark puffs laid along its path. */
  private trail(x: number, y: number, z: number, vx: number, vy: number, vz: number, fl: number, sun: number): void {
    const p = this.p, g = 9.8;
    const tl = Math.min(1.4, (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0.1, y - fl))) / g);
    p.reset(); p.emissive = true;
    p.px = x; p.py = y; p.pz = z; p.vx = vx; p.vy = vy; p.vz = vz; p.gravity = g; p.mode = PMode.STRETCH; p.stretch = 0.02; p.life = tl;
    p.size0 = 0.08; p.size1 = 0.03; p.r = 9; p.g = 4.5; p.b = 1.2; p.heat = 0.7; p.tile = PT.SOFT; p.fadeOut = 0.7; p.floor = fl;
    this.add.emit(p);
    const n = this.count(9, 1);
    for (let i = 1; i <= n; i++) {
      const t = (i / n) * tl * 0.8, c = rand(0.1, 0.18);
      this.puff(this.alpha, x + vx * t, y + vy * t - 0.5 * g * t * t, z + vz * t, vx * 0.05, 0.2, vz * 0.05, 0.12, rand(0.35, 0.6), rand(0.8, 1.5), c, c * 0.95, c * 0.9, 0.55 * (1 - i / (n + 3)), 2, -0.3, fl, sun, t);
    }
  }
}

