import * as THREE from 'three';
import { atm, frame } from '../render/frame';
import { u } from '../render/post/pass';
import { SkyPhotos } from '../render/sky/SkyPhotos';
import { weatherMap } from '../render/sky/weather';
import { DOME_FRAG, DOME_VERT } from '../render/sky/dome';
import { FarShadow } from '../render/FarShadow';
import { LightGrid } from '../render/LightGrid';
import { Rain } from '../render/Rain';
import { StaticScene } from '../render/StaticScene';
import { syncWorldLight, wl, worldLightUniforms } from '../render/worldLight';
import { LOOKS, newKey, sampleKeys, sunAt, type Key, type LookName } from '../render/sky/keys';
import { GJB_AUDI, GJB_OPERA, MRD_LV, mrdAt, operaAt } from './layout';
import { lampLights, syncPower, worldUniforms } from './materials';
import { lightPool } from '../render/LightPool';
import { liftY } from './terrain';

const smooth = THREE.MathUtils.smoothstep;
const rad = THREE.MathUtils.degToRad;

/**
 * Sky, key light, ambient light, fog and colour grade for a time of day `t` (0 late afternoon … 1 night … 1.5 sunrise)
 * plus the weather and campus power of `world.env`.
 *
 *  - render/sky/keys.ts holds the colour script; Sky only interpolates it and adds weather on top.
 *  - The sky itself is photographed (render/sky/SkyPhotos.ts), turned so that its bright side faces our sun or moon.
 *  - The fog colours are part of the script, and the dome fades into the same fog, so the horizon is seamless.
 *  - `render/frame.ts` carries the values the post pipeline needs (volumetrics, grade).
 */
/** Indoor lights without a visible panel: floods over the auditorium stage (behind the proscenium header), the lantern over the MRD atrium, the Opera House's lamps. */
const ROOM_LIGHTS = [[-11.5, 61.5, 9.2, 4.2], [-7.5, 61.5, 9.2, 4.2], [-3.5, 61.5, 9.2, 4.2], [MRD_LV.c[0], MRD_LV.c[1], MRD_LV.f2 + 0.8, 4.2], [MRD_LV.c[0], MRD_LV.c[1] - 1.5, MRD_LV.f1 + 0.6, 2.2]].map(([s, t, y, k]) => { const p = mrdAt(s, t); return { x: p[0], y, z: p[1], k }; })
  .concat(GJB_OPERA.lamps.map(([s, t, h, k]) => { const p = operaAt(s, t); return { x: p[0], y: GJB_OPERA.floor + h, z: p[1], k }; }))
  .concat(GJB_AUDI.lamps.map(([s, t, h, k]) => ({ x: GJB_AUDI.cx - s, y: h, z: GJB_AUDI.edge - t, k })));

export class Sky {
  readonly mesh: THREE.Mesh;
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly fog: THREE.FogExp2;
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly photos: SkyPhotos;
  readonly key: Key = newKey();
  readonly sunDir = new THREE.Vector3(0, 1, 0);
  readonly moonDir = new THREE.Vector3(0.3, 0.62, 0.5).normalize();
  /** Direction to the light that casts the shadows (sun or moon; never lower than a few degrees). */
  readonly lightDir = new THREE.Vector3(0, 1, 0);
  /** Always 1: the exposure is part of the grade now (frame.grade.exposure). */
  readonly exposure = 1;
  /** Cumulus cover override (0..1); null = colour script. */
  cloudOverride: number | null = null;
  cloudShadows = true;
  /** Eased weather and power, 0..1. */
  rain = 0; mist = 0; power = 1;

  private readonly envScene = new THREE.Scene();
  private readonly pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envKey = -9;
  private envLum = 0;
  private readonly envGround = new THREE.MeshBasicMaterial({ color: 0x3a3028, fog: false });
  private readonly envCity = new THREE.MeshBasicMaterial({ color: 0x20242a, vertexColors: true, fog: false });
  private readonly envTree = new THREE.MeshBasicMaterial({ color: 0x1c2a18, fog: false });
  private shadowDistance = 60;
  private t = 0;
  private dirty = true;
  private photoVersion = -1;
  // power flicker
  private powerGoal = 1;
  private powerClock = 9;
  // lightning
  private flashT = 9; private flashWait = 6; private flashPower = 0;
  /** Called with the delay in seconds until the thunder when lightning strikes (for the audio side). */
  onLightning: ((delay: number, strength: number) => void) | null = null;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, shadowMapSize: number, shadowDistance: number, cloudQuality = 6, _lowResScale = 0.5) {
    this.photos = new SkyPhotos(cloudQuality <= 4 ? 2048 : 4096);
    const weather = weatherMap(renderer);
    worldLightUniforms.uCloudTex.value = weather;
    this.farSize = shadowMapSize >= 4096 ? 4096 : shadowMapSize >= 3072 ? 3072 : shadowMapSize >= 2048 ? 2048 : 1024;
    this.uniforms = {
      ...this.photos.uniforms, uWeather: u(weather), uStorm: u(new THREE.Color()),
      uSunDir: u(this.sunDir), uMoonDir: u(this.moonDir), uSunCol: u(new THREE.Color()),
      uGlow: u(new THREE.Color(0.042, 0.024, 0.0125)), uFlash: u(new THREE.Color(0, 0, 0)), uFlashDir: u(new THREE.Vector3(0, 0.5, -1).normalize()),
      uNight: worldUniforms.uNight, uTime: worldUniforms.uTime, uOver: u(0),
      uCamAlt: u(2), uAtm: { value: atm },
    };
    const dome = (defines: Record<string, number>) => new THREE.ShaderMaterial({
      name: 'sky', glslVersion: THREE.GLSL3, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, uniforms: this.uniforms, defines,
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), dome({}));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1e6; // after the opaque geometry: the depth test skips every covered pixel
    this.mesh.name = 'sky';
    scene.add(this.mesh);

    // reflections: the same dome over a dim ground and a ring of buildings and trees
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.mesh.material));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), this.envGround);
    ground.position.y = -2;
    this.envScene.add(ground, this.skylineRing());

    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = shadowMapSize > 0;
    this.sun.shadow.mapSize.set(shadowMapSize || 1024, shadowMapSize || 1024);
    this.sun.shadow.bias = 0; // see wlNearShadow: the bias follows the receiver's plane
    this.sun.shadow.normalBias = 0.02;
    this.setShadowDistance(shadowDistance);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.fog = new THREE.FogExp2(0x999999, 0.002);
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = this.fog;
    frame.sun = this.sun;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.updateEnv(); // whether a scene has reflections is part of every program: without this the warm-up compiled each one twice
  }

  setShadowDistance(d: number): void {
    this.shadowDistance = d;
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -d / 2; c.right = c.top = d / 2; c.near = 1; c.far = 400;
    c.updateProjectionMatrix();
    wl[25] = 1 / d;
  }

  /** Time of day. Cheap to call every frame. */
  setTime(t: number): void {
    if (Math.abs(t - this.t) > 0.03) this.envKey = -9;
    this.t = t;
    this.dirty = true;
  }

  /**
   * A fixed look outside the story's clock, for cutscenes: 'morning' = bright, dry, clean air, no horror grade.
   * null returns to the time of day and weather of the game. Switch it on a cut or under a fade: it applies at once.
   */
  setLook(look: LookName | null): void {
    if (look === this.look) return;
    this.look = look;
    this.envKey = -9;
    this.dirty = true;
    if (look) { this.rain = 0; this.mist = 0; this.power = 1; frame.flashSky = 0; worldUniforms.uPower.value = 1; }
    worldUniforms.uWet.value = look ? 0 : this.lastWet;
  }
  look: LookName | null = null;
  private lastWet = 0;

  /** Campus power and weather (docs/DESIGN.md contracts); changes are eased here. */
  setEnvironment(env: { power: number; fog: number; rain: number }, dt: number): void {
    if (this.look) { this.lastWet = Math.max(this.lastWet, env.rain > 0.3 ? 1 : 0); this.dirty = true; return; }
    const ease = (v: number, goal: number, s: number) => v + (goal - v) * (dt > 0.05 ? Math.min(1, dt * s * 3) : Math.min(1, dt * s));
    this.rain = ease(this.rain, env.rain, 0.35);
    this.mist = ease(this.mist, env.fog, 0.4);
    if (env.power !== this.powerGoal) { this.powerGoal = env.power; this.powerClock = 0; }
    this.powerClock += dt;
    this.power = this.flicker(this.powerClock, this.powerGoal);
    worldUniforms.uPower.value = this.power;
    const w = worldUniforms.uWet; // ground soaks quickly and dries slowly
    w.value += (env.rain - w.value) * Math.min(1, dt * (env.rain > w.value ? 0.22 : 0.03));
    this.lastWet = w.value;
    this.lightning(dt);
    this.dirty = true;
  }

  /** Mains coming back: a few false starts, then full. Going out: a couple of sags. */
  private flicker(c: number, goal: number): number {
    if (goal > 0.5) {
      if (c > 2.4) return goal;
      if (c < 0.12) return 0.7; if (c < 0.3) return 0; if (c < 0.36) return 0.9; if (c < 0.9) return 0.04;
      if (c < 1.0) return 0.8; if (c < 1.12) return 0.15; if (c < 1.3) return 0.6 + 0.4 * Math.sin(c * 90); if (c < 1.42) return 0.1;
      return 0.72 + 0.28 * smooth(c, 1.42, 2.4) + 0.06 * Math.sin(c * 70) * (1 - smooth(c, 1.6, 2.4));
    }
    if (c > 0.75) return goal;
    if (c < 0.08) return 0.35; if (c < 0.2) return 0.95; if (c < 0.27) return 0.1; if (c < 0.42) return 0.7;
    return 0.7 * (1 - smooth(c, 0.42, 0.75));
  }

  private lightning(dt: number): void {
    this.flashT += dt;
    if (this.rain > 0.55) {
      this.flashWait -= dt;
      if (this.flashWait <= 0) {
        this.flashWait = 7 + Math.random() * 16;
        this.flashT = 0;
        this.flashPower = 0.45 + Math.random() * 0.55;
        const a = Math.random() * Math.PI * 2;
        (this.uniforms.uFlashDir.value as THREE.Vector3).set(Math.cos(a), 0.25 + Math.random() * 0.5, Math.sin(a)).normalize();
        this.onLightning?.(0.6 + (1 - this.flashPower) * 5, this.flashPower);
      }
    }
    // two or three strokes within half a second
    const c = this.flashT;
    const s = (t0: number, w: number) => (c < t0 ? 0 : Math.exp(-(c - t0) / w));
    frame.flashSky = c > 1.2 ? 0 : this.flashPower * Math.min(1, s(0, 0.05) * 0.8 + s(0.11, 0.06) + s(0.32, 0.14) * 0.6);
  }

  /** Applies the colour script for the current time, weather and power. */
  private apply(): void {
    this.dirty = false;
    syncPower();
    const L = this.look ? LOOKS[this.look] : null;
    const k = L ? L.key : sampleKeys(this.t, this.key);
    const [el, az] = L ? L.sun : sunAt(this.t);
    const a = rad(az), e = rad(el);
    this.sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    const over = smooth(this.rain, 0.02, 0.7); // overcast
    const mist = this.mist, flash = frame.flashSky, night = k.night, U = this.uniforms;
    frame.night = night;
    frame.rain = this.rain;
    worldUniforms.uNight.value = night;

    // ---- key light
    const sunL = k.sun[0] + k.sun[1] + k.sun[2], moonL = k.moon[0] + k.moon[1] + k.moon[2];
    const useSun = sunL > moonL;
    const src = useSun ? k.sun : k.moon;
    const dim = (1 - 0.985 * over) * (1 - 0.6 * mist);
    this.sun.color.setRGB(src[0], src[1], src[2]).multiplyScalar(dim);
    this.lightDir.copy(useSun || (moonL === 0 && (L || this.t < 1.1)) ? this.sunDir : this.moonDir);
    if (!L && !useSun && moonL === 0 && this.t >= 1.1) this.lightDir.copy(this.sunDir);
    if (flash > 0.02) { // lightning takes over the shadow light for a few frames
      const f = flash * 3.2;
      this.sun.color.setRGB(src[0] * dim + 0.75 * f, src[1] * dim + 0.85 * f, src[2] * dim + f);
      if (flash > 0.25 && night > 0.4) this.lightDir.copy(U.uFlashDir.value as THREE.Vector3);
    }
    if (this.lightDir.y < 0.115) this.lightDir.y = 0.115;
    this.lightDir.normalize();

    // ---- ambient: open sky, ground bounce, glow on the sun's side
    const grey = over * 0.75;
    const lum = (v: readonly number[]) => v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
    const skyL = lum(k.sky) * (1 - 0.25 * over + 0.7 * over * night); // a lit city keeps low cloud from going black
    const mixG = (v: number, tint: number) => v * (1 - grey) + (skyL + lum(k.sun) * 0.025) * tint * grey;
    const fA = flash * 0.55;
    this.hemi.color.setRGB(mixG(k.sky[0], 0.92) + fA * 0.8, mixG(k.sky[1], 1.0) + fA * 0.9, mixG(k.sky[2], 1.14) + fA);
    this.hemi.groundColor.setRGB(k.bounce[0], k.bounce[1], k.bounce[2]).multiplyScalar(1 - 0.75 * over);
    this.hemi.intensity = Math.PI * 0.62;
    const W = worldUniforms;
    const gk = 1 - 0.85 * over;
    wl[8] = k.glow[0] * gk; wl[9] = k.glow[1] * gk; wl[10] = k.glow[2] * gk;
    this.tmp.set(this.sunDir.x, 0.25, this.sunDir.z).normalize();
    wl[12] = this.tmp.x; wl[13] = this.tmp.y; wl[14] = this.tmp.z;
    wl[28] = 0.018 + night * (0.06 + 0.22 * (1 - this.power)); // indoor floor

    // ---- fog. Mist and rain thicken it and pull its colour towards the ambient grey
    const fogL = lum(k.fog) * 0.8 + skyL * 0.25, w = Math.min(1, over * 0.75 + mist * 0.55);
    const fc = (v: number, tint: number) => (v * (1 - w) + fogL * tint * w) + flash * 0.12;
    atm[0] = k.haze[0] * (1 + 0.8 * over + 1.5 * mist); atm[1] = k.haze[1] * (1 - 0.35 * mist); atm[2] = 3; atm[3] = 1;
    atm[4] = fc(k.fog[0], 0.94); atm[5] = fc(k.fog[1], 1.0); atm[6] = fc(k.fog[2], 1.1); atm[7] = 0.985 * (1 - frame.sealed);
    const gl = (1 - 0.9 * over) * (1 - 0.45 * mist);
    atm[8] = k.fogSun[0] * gl; atm[9] = k.fogSun[1] * gl; atm[10] = k.fogSun[2] * gl; atm[11] = this.shaftsOn ? 60 : 4;
    const gd = moonL > 0 && !useSun ? this.moonDir : this.sunDir;
    atm[12] = gd.x; atm[13] = gd.y; atm[14] = gd.z; atm[15] = 14;
    atm[16] = k.haze[3] * 1.0 + mist * (0.009 + 0.012 * night) + over * 0.0012; atm[17] = 0.34 - 0.24 * mist; atm[18] = k.haze[2] * (1 + 1.2 * over + 2 * mist); atm[19] = 0;
    atm[20] = fc(k.fogUp[0], 0.8); atm[21] = fc(k.fogUp[1], 0.88); atm[22] = fc(k.fogUp[2], 1.0); atm[23] = 0;
    this.fog.color.setRGB(atm[4], atm[5], atm[6]); // sprites and custom shaders still read the plain fog
    this.fog.density = Math.sqrt(0.7) / Math.max(40, 1.1 / (atm[0] + atm[16] * 0.5 + atm[18]));

    // ---- volumetrics
    const v = frame.vol, sh = k.shafts[0];
    v.density = atm[0] * (1 - 0.7 * frame.sealed); v.falloff = atm[1]; v.base = atm[2]; v.mist = atm[16] * (1 - frame.sealed); v.mistFalloff = atm[17];
    v.sun.copy(this.sun.color).multiplyScalar(sh * 0.9 * (1 - 0.3 * mist));
    v.sunPhase = useSun ? 0.62 : 0.5;
    const lamp = smooth(night, 0.3, 0.75) * this.power * k.shafts[1];
    v.lampWarm.copy(W.uLampColor.value).multiplyScalar(lamp * 0.42);
    v.lampCool.setRGB(0.78, 0.9, 1.0).multiplyScalar(this.power * 0.12 * (0.35 + 0.65 * night));

    // ---- sky dome
    this.photos.update(this.t, this.sunDir, this.moonDir, this.rain, this.look);
    U.uOver.value = over;
    const cover = (this.cloudOverride ?? k.cover) * (1 - over) + over * 0.95;
    const low = smooth(-el, -20, -4) * smooth(el, -3, 0.5) * (1 - over); // a low sun shows through the haze
    (U.uSunCol.value as THREE.Color).setRGB(k.sun[0], k.sun[1], k.sun[2]).multiplyScalar(low * 0.35);
    const sg = skyL * 0.62;
    (U.uStorm.value as THREE.Color).setRGB(sg * 0.95, sg, sg * 1.07);
    (U.uFlash.value as THREE.Color).setRGB(0.55, 0.66, 0.9).multiplyScalar(flash * 1.3);
    wl[11] = this.cloudShadows && over < 0.5 && !(flash > 0.02) ? cover : -1;
    wl[16] = this.lightDir.x; wl[17] = this.lightDir.y; wl[18] = this.lightDir.z; wl[19] = night;
    // rim light on people: moonlight and skyglow from behind
    wl[20] = night * 0.16 + flash * 0.6; wl[21] = night * 0.21 + flash * 0.7; wl[22] = night * 0.31 + flash * 0.8;
    const lamps = smooth(night, 0.3, 0.75) * this.power * 9, lc = W.uLampColor.value;
    wl[0] = lc.r * lamps; wl[1] = lc.g * lamps; wl[2] = lc.b * lamps; wl[3] = W.uWet.value;
    const room = this.power * (3.1 + 0.7 * (1 - night)); // white walls and ceilings in lit rooms hold their own against the day outside
    wl[4] = 1.0 * room; wl[5] = 1.0 * room; wl[6] = 0.9 * room;

    // ---- grade
    const g = frame.grade;
    g.exposure = k.look[0] * (1 - 0.2 * over * (1 - night) + 0.25 * over * night) * (1 + 0.35 * night * (1 - this.power)); g.saturation = k.look[1] * (1 - 0.22 * over - 0.12 * mist); g.bloom = k.look[2]; g.vignette = k.look[3];
    g.slope.fromArray(k.slope); g.offset.fromArray(k.offset); g.power.fromArray(k.power); g.shadow.fromArray(k.lo); g.high.fromArray(k.hi);

    // ---- reflections
    const envId = this.t + over * 0.3 + (L ? 10 : 0);
    this.scene.environmentIntensity = k.env;
    frame.sky.copy(this.hemi.color).multiplyScalar(0.62 * k.env);
    // refiltered only when the sky has really changed; in between the old reflections follow its brightness
    const el2 = this.hemi.color, envL = Math.max(1e-4, el2.r * 0.3 + el2.g * 0.5 + el2.b * 0.2), ratio = envL / this.envLum;
    if (!(ratio > 0.84 && ratio < 1.19) || Math.abs(envId - this.envKey) > 0.2 || this.photoVersion !== this.photos.version) {
      this.envKey = envId; this.envLum = envL; this.photoVersion = this.photos.version;
      if (flash < 0.02 || !this.scene.environment) this.updateEnv(); else this.envLum = 0;
    } else this.scene.environmentIntensity *= ratio;
  }
  private readonly shaftsOn = true;

  private updateEnv(): void {
    const H = this.hemi, amb = H.groundColor, s = H.intensity / Math.PI;
    this.envGround.color.copy(amb).multiplyScalar(0.5).add(this.sun.color.clone().multiplyScalar(Math.max(this.lightDir.y, 0) * 0.08)).multiplyScalar(s);
    this.envCity.color.copy(H.color).multiplyScalar(0.3 * s);
    this.envTree.color.setRGB(0.05, 0.075, 0.04).multiplyScalar(s).multiply(H.color);
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 500, { size: this.farSize >= 4096 ? 256 : 128 });
    this.envRT?.dispose();
    this.envRT = rt;
    this.scene.environment = rt.texture;
  }

  /** Low ring of box buildings and blob trees around the env capture point (angular heights ≈ 2–14°). */
  private skylineRing(): THREE.Group {
    const g = new THREE.Group();
    const boxes: THREE.BufferGeometry[] = [];
    const trees: THREE.BufferGeometry[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const R = 70;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + rnd() * 0.05;
      const b = new THREE.BoxGeometry(6 + rnd() * 10, 3 + rnd() * rnd() * 16, 6).toNonIndexed();
      b.computeBoundingBox();
      b.translate(0, -b.boundingBox!.min.y - 2, 0).rotateY(-a).translate(Math.cos(a) * R, 0, Math.sin(a) * R);
      b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count * 3).fill(0.75 + rnd() * 0.5), 3));
      boxes.push(b);
      if (rnd() < 0.6) {
        const t = new THREE.IcosahedronGeometry(3 + rnd() * 3, 1);
        trees.push(t.scale(1, 0.8, 1).translate(Math.cos(a + 0.04) * (R - 8), 2 + rnd() * 3, Math.sin(a + 0.04) * (R - 8)));
      }
    }
    const merge = (list: THREE.BufferGeometry[], attrs: string[]): THREE.BufferGeometry => {
      const out = new THREE.BufferGeometry();
      for (const name of attrs) {
        const parts = list.map((geo) => geo.attributes[name].array as Float32Array);
        const arr = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
        let o = 0;
        for (const p of parts) { arr.set(p, o); o += p.length; }
        out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
      }
      return out;
    };
    g.add(new THREE.Mesh(merge(boxes, ['position', 'color']), this.envCity), new THREE.Mesh(merge(trees, ['position']), this.envTree));
    return g;
  }

  /** Once per frame after the camera has moved, before the scene is drawn. */
  prepare(camera: THREE.Camera): void {
    this.camera = camera;
    frame.time = worldUniforms.uTime.value;
    wl[7] = frame.time % 3600;
    wl[24] = frame.no % 16; wl[27] = frame.taa ? 1 : 0;
    wl[26] = 0.011 + 0.02 * Math.min(1, this.mist + this.rain) + 0.006 * frame.night; // hazier air, softer edge
    if (this.dirty || this.photoVersion !== this.photos.version) this.apply();
    lightPool.commit(camera);
    this.worldLight();
    this.rainFx?.update(camera as THREE.PerspectiveCamera, this.rain, this.hemi.color, this.sun.color);
    this.uniforms.uCamAlt.value = camera.position.y;
  }

  private world: StaticScene | null = null;
  private far: FarShadow | null = null;
  private grid: LightGrid | null = null;
  private pace = 12;
  private paceAt = 0;
  private paceSum = 0;
  private paceN = 0;
  private paceBest = 1e3;
  /**
   * Work on the light grid for this frame, in lamps. The card does it, so only the time between frames tells what it can
   * take: more every few frames, half as much as soon as the frames get a quarter longer than they were at their best.
   */
  private gridPace(): number {
    const now = performance.now(), dt = now - this.paceAt; this.paceAt = now;
    if (dt > 400) return this.pace; // the first frame, or the page was away
    this.paceSum += dt;
    if (++this.paceN < 5) return this.pace;
    const avg = this.paceSum / this.paceN; this.paceSum = this.paceN = 0;
    this.paceBest = Math.min(this.paceBest * 1.01, avg);
    this.pace = avg > Math.max(12, this.paceBest) * 1.25 ? Math.max(1, this.pace >> 1) : Math.min(16, this.pace + 1);
    return this.pace;
  }
  private rainFx: Rain | null = null;
  private readonly farSize: number;
  private readonly tmp = new THREE.Vector3();
  /** Light volumes and the campus-wide shadow map. Built from the scene on first use: the world must be complete by then. */
  private worldLight(): void {
    if (!this.world) {
      this.world = new StaticScene(this.scene);
      if (this.world.outer.length) {
        this.far = new FarShadow(this.renderer, this.world, this.farSize);
        const lamps = lampLights().map((p) => ({ x: p.x, y: p.y + liftY(p.x, p.z, p.y), z: p.z }));
        this.rainFx = new Rain(this.renderer, this.scene, this.world, this.farSize >= 4096 ? 2 : this.farSize >= 2048 ? 1 : 0);
        this.grid = new LightGrid(this.renderer, this.world, lamps, ROOM_LIGHTS);
      }
    }
    this.far?.update(this.lightDir);
    if (this.grid && !this.grid.done) this.grid.update(frame.grid.on ? 2.5 : 60, this.gridPace(), this.camera?.position);
    syncWorldLight();
  }

  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly focus = new THREE.Vector3();
  private camera: THREE.Camera | null = null;

  /** Keep the shadow frustum centred on the focus point, snapped to texels to avoid shimmering. */
  follow(focus: THREE.Vector3): void {
    if (this.dirty) this.apply();
    this.camera?.getWorldDirection(this.tmp); // most of what the map covers should be in front of the camera
    const lead = this.camera ? this.shadowDistance * 0.3 : 0;
    this.focus.set(focus.x + this.tmp.x * lead, focus.y, focus.z + this.tmp.z * lead);
    const texel = this.shadowDistance / this.sun.shadow.mapSize.x, dir = this.lightDir, { right, up, center } = this;
    right.set(0, 1, 0).cross(dir).normalize();
    up.crossVectors(dir, right).normalize();
    center.set(0, 0, 0).addScaledVector(right, Math.round(this.focus.dot(right) / texel) * texel).addScaledVector(up, Math.round(this.focus.dot(up) / texel) * texel).addScaledVector(dir, this.focus.dot(dir));
    this.sun.target.position.copy(center);
    this.sun.position.copy(center).addScaledVector(dir, 180);
    this.sun.target.updateMatrixWorld();
    this.mesh.position.copy(focus);
  }
}
