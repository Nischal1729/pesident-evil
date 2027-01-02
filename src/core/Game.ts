import type { GameEvents } from './Events';
import * as THREE from 'three';
import { drawnFloor } from '../world/drawnFloor';
import { lean } from '../render/lean';
import { flatUniforms, splitPrograms } from '../render/programs';
import { LOOSE } from '../world/loose';
import { LayeredNav } from '../sim/LayeredNav';
import { Assets } from './Assets';
import { AudioBridge } from './AudioBridge';
import { Engine } from './Engine';
import { emptyInput, Input, type PlayerInput } from './Input';
import { loadHighScore, loadSettings, QUALITY, saveHighScore, saveSettings, type QualityProfile, type Settings } from './Settings';
import { loadProfile, saveProfile } from './Profile';
import { wakeInterval } from './wakeTimer';
import { CoopClient, CoopHost, type Member } from '../net/Coop';
import { normalizeCode } from '../net/Net';
import type { CtrlMsg, StartSurvivor } from '../net/protocol';
import { CampusBuilder, type CampusBuild } from '../world/Campus';
import { loadWorldTextures, worldUniforms } from '../world/materials';
import { Sky } from '../world/Sky';
import { Flashlights } from '../render/Flashlights';
import { TreeSystem } from '../world/trees';
import { GATES, STATIONS } from '../world/layout';
import type { V3 } from '../sim/shared';
import { Post } from '../render/Post';
import { CameraRig } from '../render/CameraRig';
import { CharacterManager, WeaponModels } from '../render/Characters';
import { Physics } from '../render/phys/Physics';
import { lookColors } from '../render/GlbCharacters';
import { GlbCharacterLibrary } from '../render/GlbCharacters';
import { GrenadeView } from '../render/Grenades';
import { gateInward, stationY, World } from '../sim/World';
import { applyTerrain, setTerrainEnabled, terrainY } from '../world/terrain';
import type { Look, Survivor } from '../sim/actors';
import { CAM_VIEWS } from '../sim/aim';
import { WEAPONS, type WeaponId } from '../sim/weapons';
import { DIFFICULTIES, keepCheckpoint, keepRun, loadCampaign, saveCampaign, type Difficulty } from './Save';
import type { FxLike } from '../render/fxTypes';
import { StoryView } from '../render/StoryView';
import { TrickView } from '../render/TrickView';
import { addDoorPrisms } from '../sim/doors';
import { knockSounds } from './knocks';
import { addLiftPrisms } from '../sim/lift';
import { LiftView } from '../world/lift';
import { RideView } from '../render/RideView';
import { collectParked } from '../world/parked';
import { RIDE } from '../sim/ride/tuning';
import { CHAPTERS, setupWorld } from '../sim/campaign/chapters';
import { BUS_HALF } from '../sim/bus';
import { NightShift } from '../sim/campaign/night';
import { Campaign, type Checkpoint } from '../sim/campaign/run';
import { gradeSheet } from '../sim/campaign/grades';
import { TITLE } from '../story/title';
import { Cutscenes } from '../story/Cutscenes';
import { Lips } from '../story/lips';
import { StoryOverlay } from '../story/overlay';
import { Hud } from '../ui/Hud';
import { Menu, type BoardRow, type MenuScreen } from '../ui/Menu';
import { frame as renderFrame } from '../render/frame';
import { operaSlide } from '../world/gjb/operaArt';
import { watchForUpdate } from './update';

type GameState = 'loading' | 'menu' | 'playing' | 'paused' | 'gameover';

export interface StartOptions { mode: 'endless' | 'campaign'; difficulty?: Difficulty; chapter?: number; save?: Checkpoint; /** deaths in a row at the same checkpoint: they hit a little less hard */ mercy?: number }

// Optional modules produced by parallel work streams (loaded if present)
const fxModules = import.meta.glob('../render/Fx.ts');
const propModules = import.meta.glob('../world/Props.ts');

const SQUAD: { name: string; voice: 'male' | 'female'; weapon: 'rifle' | 'smg' | 'shotgun' | 'pistol'; acc: number; look: Look }[] = [
  { name: 'Rahul (CSE, 3rd yr)', voice: 'male', weapon: 'rifle', acc: 0.82, look: { body: 'male', skin: '#8d5a3b', hair: '#1f1712', shirt: '#2f5d9b', pants: '#2b3a55', shoes: '#222222', accessory: '#2d59a8', seed: 21 } },
  { name: 'Ananya (ECE, 2nd yr)', voice: 'female', weapon: 'smg', acc: 0.74, look: { body: 'female', skin: '#b77b52', hair: '#0e0c0b', shirt: '#b3261e', pants: '#f0e6d2', shoes: '#6b4a2e', accessory: '#2d59a8', seed: 33 } },
  { name: 'Manjunath (Security)', voice: 'male', weapon: 'shotgun', acc: 0.66, look: { body: 'male', skin: '#6b3f28', hair: '#161210', shirt: '#26324f', pants: '#1f2430', shoes: '#111111', accessory: '#1d2f6f', seed: 45 } },
];

const _gateY = new THREE.Vector3(0, 1, 0);
const _gateX = new THREE.Vector3(1, 0, 0);
const _gateZ = new THREE.Vector3();
const _gateQ = new THREE.Quaternion();
const _camO = new THREE.Vector3();
const _menuTo = new THREE.Vector3();
const MENU_ENV = { power: 1, fog: 0, rain: 0 };

export class Game {
  engine!: Engine;
  settings: Settings = loadSettings();
  q: QualityProfile = QUALITY[this.settings.quality];
  assets = new Assets();
  sky!: Sky;
  private torches!: Flashlights;
  campus!: CampusBuild;
  post!: Post;
  rig!: CameraRig;
  chars!: CharacterManager;
  physics!: Physics;
  grenades!: GrenadeView;
  story!: StoryView;
  tricks!: TrickView;
  private lift!: LiftView;
  private rideView!: RideView;
  private doorPrisms = new Map<string, number[]>();
  private campaign: Campaign | null = null;
  /** what the running (or last) game was started with, for "try again" */
  private lastStart: StartOptions = { mode: 'endless' };
  weapons = new WeaponModels();
  charLib = new GlbCharacterLibrary();
  hud!: Hud;
  menu!: Menu;
  input!: Input;
  audio = new AudioBridge();
  fx: FxLike | null = null;
  world: World | null = null;
  state: GameState = 'loading';
  private acc = 0;
  private readonly fixed = 1 / 60;
  private last = performance.now();
  private inputs = new Map<number, PlayerInput>();
  private pin = emptyInput();
  private menuT = 0;
  private detach: (() => void)[] = [];
  private gateAnim = new Map<string, number>();
  /** how far each wing stands open for people who are let in (GateState.ajar) */
  private gateAjar = new Map<string, number[]>();
  /** Walkable ramps/stairs/podiums/decks with layered navigation (see World.levels). ?flat falls back to the old flat sim. */
  readonly multiLevel = !new URLSearchParams(location.search).has('flat');
  private lastTod = -1;
  private stationMarkers: THREE.InstancedMesh | null = null;
  private clickHint: HTMLElement | null = null;
  /** the player's name + character look (character screen) */
  profile = loadProfile();
  /** co-op session (hosting or joined), null in solo */
  coop: CoopHost | CoopClient | null = null;
  private joinCode = '';
  private rafId = 0;
  private hiddenTicker: (() => void) | null = null;
  private clientStatus = '';
  private joinFailures = 0;
  private preview: { root: THREE.Object3D; mixer: THREE.AnimationMixer; key: string } | null = null;

  async boot(): Promise<void> {
    Object.assign(window, { game: this, drawnFloor });
    const ui = document.getElementById('ui')!;
    this.engine = new Engine(document.getElementById('app')!, this.q, this.settings.fov);
    this.assets.maxAnisotropy = Math.min(8, this.engine.renderer.capabilities.getMaxAnisotropy());
    this.menu = new Menu(ui, this.settings, {
      onPlay: (o) => this.startGame(o),
      onResume: () => this.resume(),
      onQuitToMenu: () => this.quitToMenu(),
      onRestart: () => {
        if (this.coop?.role === 'host') { const again = this.retryOptions(); this.teardownWorld(); this.startCoopGame(again); return; }
        const again = this.retryOptions();
        this.quitToMenu(); this.startGame(again);
      },
      onSettings: (s) => this.applySettings(s),
      onProfile: (p) => { saveProfile(p); this.updatePreview(); },
      onScreen: (sc) => this.onMenuScreen(sc),
      onHost: () => this.hostRoom(),
      onJoin: (code) => this.joinRoom(code),
      onStartCoop: (o) => this.startCoopGame(o),
      onCloseNote: () => this.closeNote(),
      onLeaveRoom: () => this.leaveRoom(),
    }, this.profile);
    this.menu.show('loading');
    this.hud = new Hud(ui);
    this.overlay = new StoryOverlay(ui, this.hud.element);
    this.engine.renderer.domElement.addEventListener('webglcontextlost', () => { void lean.restore(); });
    this.input = new Input(this.engine.renderer.domElement);
    this.input.onPause = () => { if (this.state === 'playing') this.pause(); else if (this.state === 'paused' && this.menu.current === 'pause') this.resume(); };
    this.input.onLockChange = (locked) => {
      if (!locked && this.state === 'playing') this.pause();
      if (this.clickHint) this.clickHint.style.display = locked || this.state !== 'playing' ? 'none' : 'block';
    };
    this.engine.renderer.domElement.addEventListener('click', () => { if (this.state === 'playing' && !this.input.locked) this.input.requestLock(); });
    window.addEventListener('keydown', (e) => {
      if (this.state !== 'playing' || !this.world) return;
      if (e.code === 'KeyN' && this.coop?.role !== 'client') this.world.skipPrep();
      if (e.code === 'KeyC') this.rig.shoulderSide *= -1;
      if (e.code === 'KeyZ') this.rig.view = (this.rig.view + 1) % CAM_VIEWS.length;
    });
    watchForUpdate(() => this.menu.setNewer());
    this.applySettings(this.settings, false);

    let stage = 'Loading textures';
    this.assets.onProgress = (d, t) => this.menu.setProgress(Math.min(0.6, (d / Math.max(1, t)) * 0.6), `${stage}…`);
    const tex = await loadWorldTextures(this.assets);
    stage = 'Loading models';
    await this.weapons.load(this.assets);
    await this.charLib.load(this.assets);
    this.menu.setProgress(0.62, 'Building the campus…');
    await nextFrame();
    setTerrainEnabled(this.multiLevel); // the legacy flat sim (?flat) keeps the whole campus at y = 0
    const trees = new TreeSystem(tex.bark);
    const builder = new CampusBuilder(tex, trees, this.q);
    this.campus = builder.build();
    for (const [id, g] of this.campus.gates) this.gateBase(id, g.panels);
    this.engine.scene.add(this.campus.group);
    this.engine.scene.onBeforeRender = (r, _s, cam) => this.campus.plants.update(r as THREE.WebGLRenderer, cam);
    this.menu.setProgress(0.75, 'Dressing the set…');
    await nextFrame();
    const propLoader = Object.values(propModules)[0];
    let propsGroup: THREE.Object3D | null = null;
    if (propLoader) {
      try {
        const mod = (await propLoader()) as { buildProps?: (...a: unknown[]) => Promise<{ group: THREE.Group }> };
        if (mod.buildProps) {
          const pb = await mod.buildProps(this.assets, this.campus.collision, { quality: this.q, medianPts: builder.medianPts });
          this.engine.scene.add(pb.group);
          propsGroup = pb.group;
        }
      } catch (err) { console.warn('[props] failed, continuing without', err); }
    }
    // lift the flat-authored campus onto its terrain (the slope from the main gate down to GJB), before any nav graph
    const ts = applyTerrain({ roots: [this.campus.group, ...(propsGroup ? [propsGroup] : [])], collision: this.campus.collision, hooks: [trees], edgeGroup: this.campus.group });
    if (ts.ms) console.info(`[terrain] lifted ${ts.meshes} meshes (${ts.verts} verts, +${ts.added} from subdivision) in ${ts.ms} ms`);
    for (const [, g] of this.campus.gates) g.panels.forEach((p, i) => g.closedPos[i].copy(p.position)); // gates slide from where they now stand
    this.doorPrisms = addDoorPrisms(this.campus.collision);
    addLiftPrisms(this.campus.collision);
    this.menu.setProgress(0.85, 'Lighting…');
    this.sky = new Sky(this.engine.renderer, this.engine.scene, this.q.shadowMapSize, this.q.shadowDistance, { low: 4, medium: 6, high: 8, ultra: 10 }[this.settings.quality], { low: 0.35, medium: 0.42, high: 0.5, ultra: 0.6 }[this.settings.quality]);
    this.sky.setTime(0.02);
    this.sky.onLightning = (delay, strength) => this.audio.place.lightning(delay, strength);
    this.torches = new Flashlights(this.engine.scene, this.q);
    this.post = new Post(this.engine.renderer, this.engine.scene, this.engine.camera, this.q);
    this.engine.onResize = (w, h) => this.post.setSize(w, h);
    this.engine.resize();
    this.rig = new CameraRig(this.engine.camera, this.campus.collision);
    this.rig.baseFov = this.settings.fov;
    this.chars = new CharacterManager(this.engine.scene, this.weapons, this.q, this.charLib);
    this.physics = new Physics(this.engine.scene, this.campus.collision, this.q);
    this.physics.muzzleOf = (id) => this.chars.view(id)?.muzzle ?? null;
    this.chars.physics = this.physics;
    this.grenades = new GrenadeView(this.engine.scene);
    this.story = new StoryView(this.engine.scene);
    this.story.floor = (x, z, y) => this.physics.floor(x, z, y);
    this.tricks = new TrickView(this.engine.scene);
    this.lift = new LiftView(this.engine.scene);
    this.tricks.build();
    this.rideView = new RideView(this.engine.scene);
    await this.rideView.load(this.assets, this.q);
    collectParked(this.engine.scene, this.rideView.group);
    await this.story.load(this.assets);
    this.story.bus = propsGroup?.userData.heroBus ?? null; // the finale drives the bus that stands in the bay
    this.scenes = new Cutscenes({ scene: this.engine.scene, assets: this.assets, lib: this.charLib, chars: this.chars, sky: this.sky, post: this.post, overlay: this.overlay, later: () => [this.stationMarkers] });
    void this.scenes.preload();
    const fxLoader = Object.values(fxModules)[0];
    if (fxLoader) {
      try {
        const mod = (await fxLoader()) as { Fx?: new (s: THREE.Scene, c: THREE.Camera, q: QualityProfile) => FxLike };
        if (mod.Fx) this.fx = new mod.Fx(this.engine.scene, this.engine.camera, this.q);
      } catch (err) { console.warn('[fx] failed, continuing without', err); }
    }
    this.buildStationMarkers();
    this.menu.setProgress(0.95, 'Warming up shaders…');
    this.menuCamera(0);
    await this.warmShaders();
    this.menu.setProgress(1, 'Ready');
    this.state = 'menu';
    this.menu.show('main');
    for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, this.startAudio, { once: true, capture: true });
    if (navigator.userActivation?.hasBeenActive) this.startAudio(); // somebody clicked while it loaded
    (window as unknown as { game: Game }).game = this;
    this.last = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
    // a co-op host keeps simulating (and streaming to its players) while its tab is hidden, where rAF stops
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.keepRun(); this.updateHiddenTicker(); });
    addEventListener('pagehide', () => this.keepRun());
  }

  private scenes: Cutscenes | null = null;
  private lips = new Lips(this.audio.audio.voices2, this.audio.voDurations);
  private overlay!: StoryOverlay;
  private frame = (t: number): void => { this.rafId = 0; this.loop(t); };

  private updateHiddenTicker(): void {
    const want = document.hidden && this.coop?.role === 'host' && !!this.world;
    if (want && !this.hiddenTicker) {
      this.hiddenTicker = wakeInterval(16, () => { if (document.hidden) this.loop(performance.now()); });
    } else if (!want && this.hiddenTicker) {
      this.hiddenTicker();
      this.hiddenTicker = null;
      this.last = performance.now();
    }
  }

  /**
   * Compile every program play will need before the first frame. A program's cache key includes the output colour
   * space of the bound render target, and the scene is only ever drawn into the composer's buffers, so compile with
   * one of them bound. Stand-ins cover what only exists in play (characters, the transparent corpse-fade copy of
   * their material, weapons, pickups). compile() skips the shadow-depth and outline variants, so one frame is also
   * drawn with frustum culling off and the stand-in outlined: every object reaches every pass once. A second frame
   * covers the shadow-depth variants built after an outline frame. The renderer draws shadows before it sets up the
   * frame's lights, so their key carries the light count of the previous render, and the outline mask pass renders
   * only the selection layer, which holds no lights. The stand-in materials are never disposed: their programs stay
   * referenced after the last corpse's private material is disposed, so the next death does not recompile.
   */
  private async warmShaders(): Promise<void> {
    const { renderer, scene, camera } = this.engine;
    const warm = new THREE.Group();
    if (this.charLib.ready) {
      for (const corpse of [false, true]) {
        const { root, mesh } = this.charLib.instantiate('male', this.charLib.variant('male', {}));
        if (corpse) {
          const m = (mesh.material as THREE.Material).clone();
          m.transparent = true;
          m.depthWrite = false;
          mesh.material = m;
        }
        warm.add(root);
      }
    }
    for (const id of Object.keys(WEAPONS) as WeaponId[]) warm.add(this.weapons.create(id));
    for (const o of this.story.samples()) warm.add(o);
    // far below the ground, so the warm-up frame shows nothing extra
    warm.position.y = -1000;
    warm.traverse((o) => { o.castShadow = true; });
    scene.add(warm);
    this.grenades.prewarm(true);
    this.physics.prewarm(true);
    this.tricks.prewarm(true);
    splitPrograms(scene);
    lean.gl = renderer.getContext() as WebGL2RenderingContext;
    for (const t of LOOSE) for (const p of [...t.pieces, t.shade]) if (p?.home.mesh) lean.watch(p.home.mesh.geometry, ['position', 'normal', 'index']); // loose things are put back into these
    renderer.setRenderTarget(this.post.composer.inputBuffer);
    // hand every program to the driver at once, then wait without blocking the page (KHR_parallel_shader_compile)
    const compiled = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await Promise.all([compiled, this.post.compileAsync()]);
    const culled: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    this.sky.follow(camera.position);
    this.sky.prepare(camera);
    this.post.render(0, 0);
    this.post.render(0, 0);
    for (const o of culled) o.frustumCulled = true;
    warm.removeFromParent();
    this.grenades.prewarm(false);
    this.physics.prewarm(false);
    this.tricks.prewarm(false);
  }

  // -----------------------------------------------------------------------------------------------
  private applySettings(s: Settings, persist = true): void {
    this.settings = s;
    if (persist) saveSettings(s);
    this.input.sensitivity = s.sensitivity;
    this.input.invertY = s.invertY;
    if (this.rig) this.rig.baseFov = s.fov;
    this.hud.showFps = s.showFps;
    this.hud.showHints = s.hints;
    if (this.chars) this.chars.highlight = s.outlines ? 1 : 0;
    if (this.audio.ready) {
      this.audio.audio.setMasterVolume(s.masterVolume);
      this.audio.audio.setMusicVolume(s.musicVolume);
      this.audio.audio.setSfxVolume(s.sfxVolume);
      this.audio.audio.setVoiceVolume(s.npcVoices ? 1 : 0);
    }
  }

  /** The sounds start with the first click or key, so that the menu has its music. */
  private startAudio = (): void => {
    if (!this.audio.ready) this.audio.init().then(() => this.applySettings(this.settings, false)).catch((e) => console.warn('[audio] init failed', e));
  };

  /** A fresh World for solo, co-op host or co-op client (a client only mirrors the host's). */
  private prepareWorld(role: 'solo' | 'host' | 'client', difficulty: number, mode: 'endless' | 'campaign' = 'endless', danger = 1): World {
    this.startAudio();
    this.clearPreview();
    // reset collision state of gates (in case of restart)
    for (const [, g] of this.campus.gates) g.prismIds.forEach((id) => this.campus.collision.setPrismEnabled(id, true));
    const world = new World(this.campus.collision, { maxZombies: this.q.maxZombies, difficulty, multiLevel: this.multiLevel, role, mode, danger });
    const gp = new Map<string, number[]>();
    for (const [id, g] of this.campus.gates) gp.set(id, g.prismIds);
    world.init(gp, this.doorPrisms);
    if (!drawnFloor.ready && world.nav instanceof LayeredNav && world.nav.g) { const r = drawnFloor.build(this.engine.scene, world.nav.g, (x, z, y) => this.campus.collision.groundAt(x, z, y)); console.info(`[floor] ${r.raised} of ${r.nodes} cells drawn higher than walked on, ${r.ms} ms`); }
    return world;
  }

  /** Hook a prepared World (players added) up to the camera, input, HUD, audio and FX, and start playing. */
  private enterWorld(world: World): void {
    this.world = world;
    const me = world.player;
    this.input.yaw = me?.yaw ?? 0;
    this.input.pitch = -0.05;
    this.input.resetRecoil();
    this.acc = 0;
    this.detach.push(this.audio.attach(world));
    this.detach.push(this.lips.attach(world));
    this.hud.coop = this.coop ? { rtt: (id) => (this.coop?.role === 'host' ? this.coop.rttOf(id) : this.coop?.rtt.get(id)) } : null;
    this.hud.attach(world);
    this.attachFx(world);
    world.events.on('gameOver', (e) => this.onGameOver(e.wave));
    world.events.on('ending', (e) => this.onEnding(e));
    world.events.on('note', (e) => { if (e.playerId === world.localPlayerId) this.hud.openNote(e.id); });
    if (world.role === 'client') {
      world.events.on('civil', (e) => { if (e.gone) world.removeSurvivor(e.id); else if (!world.survivors.some((q) => q.id === e.id)) world.addMirrorSurvivor(e.id, 'npc', e.name, e.voice, e.look).civil = true; });
      world.events.on('shove', (e) => { const p = world.player; if (p && e.playerId === p.id) { p.shoveX += e.x; p.shoveZ += e.z; } });
    }
    world.events.on('rattle', (e) => { if (e.playerId === world.localPlayerId) this.rig.addShake(e.strength); });
    world.events.on('playerDamaged', (e) => {
      if (e.playerId !== world.localPlayerId) return;
      this.rig.addShake(Math.min(0.6, e.amount / 40));
      this.post.hit(Math.min(1, e.amount / 30));
    });
    // the floor map and the panes have been read from it: the campus' geometry may leave the memory (not the models loose things are made from)
    const models = new Set<unknown>(LOOSE.flatMap((t) => t.pieces.map((p) => p.geo)));
    lean.release(this.engine.scene.children.filter((o) => o.name === 'campus' || o.name === 'props'), (m) => models.has(m.geometry));
    this.hud.show(true);
    this.menu.show('none');
    this.state = 'playing';
    this.input.requestLock();
    if (!this.clickHint) {
      this.clickHint = document.createElement('div');
      this.clickHint.className = 'click-to-play';
      this.clickHint.textContent = 'Click to capture the mouse';
      document.getElementById('ui')!.append(this.clickHint);
    }
    this.clickHint.style.display = 'none';
    this.updateHiddenTicker();
  }

  /** Solo: the campaign (from a chapter or the saved checkpoint) or the endless Night Shift. */
  private async startGame(o: StartOptions = { mode: 'endless' }): Promise<void> {
    this.lastStart = o;
    const diff = DIFFICULTIES[o.difficulty ?? 'core'];
    const world = this.prepareWorld('solo', diff.count, o.mode, diff.danger * (1 - 0.1 * Math.min(3, o.mercy ?? 0)));
    world.addPlayer(this.profile.name, this.profile.look);
    SQUAD.forEach((m, i) => world.addNpc(m.name, m.voice, m.look, m.weapon, i, m.acc));
    this.menu.coopRole = null;
    this.enterWorld(world);
    world.startGame();
    this.startScript(world, o);
  }

  /** Give the World its script: the campaign or the Night Shift extras (host and solo only). */
  private startScript(world: World, o: StartOptions): void {
    this.campaign = null;
    if (o.mode === 'endless') { world.script = new NightShift(world); return; }
    const c = new Campaign(world, CHAPTERS, setupWorld);
    c.ctx.durations = this.audio.voDurations;
    c.onCheckpoint = (cp) => keepCheckpoint(cp, o.difficulty ?? 'core');
    c.onEnd = () => saveCampaign({ checkpoint: null });
    world.script = c;
    this.campaign = c;
    c.start(o.chapter ?? o.save?.chapter ?? 0, o.save);
  }

  /** The clock of the run goes on over lost tries and over leaving in the middle of a chapter, and whoever was found stays found. */
  private keepRun(): void { const c = this.campaign, w = this.world; if (c && w?.script === c) keepRun(c.chapter, { time: c.playTime, rescued: w.shared.rescued, notes: w.shared.notes, flags: c.ctx.flags }); }

  /** "Try again" goes back to the last checkpoint of the same campaign, or a fresh endless night. */
  private failedAt = '';
  private retryOptions(): StartOptions {
    if (this.lastStart.mode === 'endless') return this.lastStart;
    this.keepRun();
    const s = loadCampaign(), at = JSON.stringify([s.checkpoint?.chapter, s.checkpoint?.flags]);
    const mercy = this.world?.state === 'gameover' ? (at === this.failedAt ? (this.lastStart.mercy ?? 0) + 1 : 1) : 0;
    this.failedAt = at;
    return { mode: 'campaign', difficulty: this.lastStart.difficulty, save: s.checkpoint ?? undefined, mercy };
  }

  private closeNote(): void { this.hud.closeNote(); }

  // -----------------------------------------------------------------------------------------------
  // Co-op
  // -----------------------------------------------------------------------------------------------
  private hostRoom(): void {
    this.leaveRoom(false);
    this.joinFailures = 0;
    const host = new CoopHost(this.profile, {
      onReady: () => this.refreshLobby(),
      onStatus: (st) => {
        this.refreshLobby();
        if (this.world) this.hud.message(st ? 'Matchmaking server lost — reconnecting (players in the game are fine)' : 'Matchmaking server back: new players can join', st ? 'warn' : 'info');
      },
      onRoster: () => this.refreshLobby(),
      onJoinFailed: () => {
        this.joinFailures++;
        this.refreshLobby();
        if (this.world) this.hud.message("A player couldn't connect: no network path between you. They can try again; it is easier once somebody else is in the room", 'warn');
      },
      onError: (msg) => { this.leaveRoom(false); this.menu.coopFailed(msg); },
      onJoinInGame: (m) => this.hostAddMember(m),
      onLeaveInGame: (m) => {
        const gone = this.world?.survivors.find((q) => q.id === m.survivorId); if (gone) this.campaign?.farewell(gone);
        this.world?.removeSurvivor(m.survivorId);
        this.inputs.delete(m.survivorId);
        this.hud.message(`${m.profile.name} left the game.`, 'info');
        this.retuneDifficulty();
      },
    });
    this.coop = host;
    this.refreshLobby();
  }

  private joinRoom(code: string): void {
    this.leaveRoom(false);
    this.joinCode = normalizeCode(code);
    const fail = (msg: string) => { this.leaveRoom(false); this.menu.coopFailed(msg); };
    this.clientStatus = '';
    this.coop = new CoopClient(this.joinCode, this.profile, {
      onRoster: () => this.refreshLobby(),
      onStatus: (st) => { this.clientStatus = st; this.refreshLobby(); },
      onStart: (msg) => this.clientStart(msg),
      onJoin: (ss) => { this.world?.addMirrorSurvivor(ss.id, ss.kind, ss.name, ss.voice, ss.look); if (this.world) this.hud.message(`${ss.name} joined the game.`, 'info'); },
      onLeave: (id) => {
        const s = this.world?.survivors.find((q) => q.id === id);
        if (s) this.hud.message(`${s.name} left the game.`, 'info');
        this.world?.removeSurvivor(id);
      },
      onEnd: (reason) => fail(reason),
    }, fail);
    this.refreshLobby();
  }

  private refreshLobby(): void {
    const c = this.coop;
    if (!c) { this.menu.setLobby(null); return; }
    const failed = this.joinFailures ? ` · ${this.joinFailures} join attempt${this.joinFailures > 1 ? 's' : ''} couldn't connect (no network path between you; they can try again, and it is easier once somebody else is in the room)` : '';
    if (c.role === 'host') this.menu.setLobby({ role: 'host', code: c.code, players: c.roster(), status: (c.net.status || (c.code ? 'Share the code with your friends, then press Start.' : 'Contacting the matchmaking server…')) + failed, inGame: c.inGame });
    else this.menu.setLobby({ role: 'client', code: this.joinCode, players: c.roster, status: c.link ? (this.clientStatus.startsWith('Connected') ? this.clientStatus : '') : this.clientStatus || 'Connecting…', inGame: false });
  }

  /** Co-op has no AI squad: zombie strength follows the head count (coopDifficulty). */
  private retuneDifficulty(): void {
    const w = this.world;
    if (!w || this.coop?.role !== 'host') return;
    const d = coopDifficulty(w.survivors.filter((q) => q.kind === 'player').length);
    w.opts.difficulty = d.count * DIFFICULTIES[this.lastStart.difficulty ?? 'core'].count;
    w.opts.hpDifficulty = d.hp;
  }

  private startCoopGame(o: StartOptions = { mode: 'endless' }): void {
    this.lastStart = o;
    const diff = DIFFICULTIES[o.difficulty ?? 'core'];
    const host = this.coop;
    if (!host || host.role !== 'host' || !host.code) return;
    const n = 1 + host.members.size;
    const d = coopDifficulty(n);
    const world = this.prepareWorld('host', d.count * diff.count, o.mode, diff.danger * (1 - 0.1 * Math.min(3, o.mercy ?? 0)));
    world.opts.hpDifficulty = d.hp;
    const entry = (s: Survivor, peer?: string): StartSurvivor => ({ id: s.id, kind: s.kind === 'npc' ? 'npc' : 'player', name: s.name, look: s.look, voice: s.voice, peer });
    const list: StartSurvivor[] = [entry(world.addPlayer(this.profile.name, this.profile.look), 'host')];
    for (const m of host.members.values()) {
      const s = world.addPlayer(m.profile.name, m.profile.look);
      m.survivorId = s.id;
      list.push(entry(s, m.peer));
    }
    host.beginGame(world, list, d.count, this.q.maxZombies);
    this.menu.coopRole = 'host';
    this.enterWorld(world);
    world.startGame();
    this.startScript(world, o);
  }

  private hostAddMember(m: Member): StartSurvivor | null {
    const w = this.world;
    if (!w) return null;
    const s = w.addPlayer(m.profile.name, m.profile.look);
    w.placeNearTeam(s);
    // someone joining late shouldn't start with a pistol against a night this far along
    if (this.campaign?.welcome(s)) { /* they were here before */ } else if (w.heat > 1.2) { w.giveWeapon(s, 'smg'); w.points.set(s.id, 500 + Math.round(w.heat * 500)); }
    this.retuneDifficulty();
    this.hud.message(`${s.name} joined the game.`, 'info');
    return { id: s.id, kind: 'player', name: s.name, look: s.look, voice: s.voice, peer: m.peer };
  }

  private clientStart(msg: Extract<CtrlMsg, { t: 'start' }>): void {
    const client = this.coop;
    if (!client || client.role !== 'client') return;
    if (this.world) this.teardownWorld();
    const world = this.prepareWorld('client', msg.difficulty, msg.mode);
    for (const ss of msg.survivors) world.addMirrorSurvivor(ss.id, ss.kind, ss.name, ss.voice, ss.look).civil = ss.kind === 'npc';
    world.localPlayerId = msg.yourId;
    client.beginGame(world);
    this.menu.coopRole = 'client';
    this.enterWorld(world);
  }

  /** Leave co-op entirely (close the room when hosting). */
  private leaveRoom(showMenu = true): void {
    const inGame = !!this.world;
    if (this.world) this.teardownWorld();
    this.coop?.destroy();
    this.coop = null;
    this.menu.coopRole = null;
    this.menu.setLobby(null);
    this.updateHiddenTicker();
    if (inGame || showMenu) { this.state = 'menu'; this.hud.show(false); this.input.exitLock(); }
    if (showMenu) this.menu.show('main');
  }

  private attachFx(world: World): void {
    if (this.fx) this.fx.probe = world.collision;
    this.physics.attach(world);
    this.physics.onRest = (x, y, z, s) => this.fx?.bloodPool?.(new THREE.Vector3(x, y, z), (0.8 + Math.random() * 0.5) * s);
    this.physics.loose.onKnock = this.physics.toppled.onKnock = knockSounds(this.audio.audio);
    this.physics.onDrip = (x, y, z, size, several) => this.fx?.drip?.(x, y, z, size, several);
    this.detach.push(() => this.physics.detach());
    const ev = world.events;
    const off: (() => void)[] = [];
    const muzzleWorld = new THREE.Vector3();
    const dir = new THREE.Vector3();
    this.physics.loose.onChip = (x, y, z, nx, ny, nz, w) => { const c = w.tint ?? [0.35, 0.38, 0.45]; if (!w.brittle) this.fx?.chip?.(x, y, z, nx, ny, nz, w.wet ? 'water' : w.chip ?? 'p', c[0], c[1], c[2]); };
    this.physics.loose.onBreak = (x, y, z, h, dx, dy, dz, kind) => this.fx?.shatter?.(x, y, z, h, dx, dy, dz, kind === 'china');
    let lastRecoilT = -1; // a shotgun trigger pull emits several local 'shot' events in one tick; kick once
    off.push(ev.on('shot', (e) => {
      // a co-op client drew its own shots already (World.predictShot): skip the host's echo of them
      if (world.role === 'client' && e.shooterId === world.localPlayerId && !e.predicted) return;
      // recoil moves the aim, so it must not depend on the FX module having loaded
      if (e.shooterId === world.localPlayerId && (e.predicted || world.time !== lastRecoilT)) {
        lastRecoilT = world.time;
        this.input.addRecoil(WEAPONS[e.weapon as keyof typeof WEAPONS]?.recoil ?? 0.02, world.player!.aiming);
      }
      if (!this.fx) return;
      const v = this.chars.view(e.shooterId);
      if (v?.muzzle) v.muzzle.getWorldPosition(muzzleWorld); else muzzleWorld.copy(e.origin);
      dir.copy(e.end).sub(muzzleWorld).normalize();
      this.fx.muzzleFlash(muzzleWorld, dir, e.weapon);
      this.fx.tracer(muzzleWorld, e.end, e.weapon === 'shotgun' ? 0.6 : 1);
    }));
    off.push(ev.on('impact', (e) => {
      const q = this.physics.panes, a = e.point, b = e.normal;
      if (e.surface !== 'flesh' && q.at(a.x, a.y, a.z, b.x, b.y, b.z)) this.fx?.impact(q.p, q.n, 'glass'); else this.fx?.impact(a, b, e.surface);
    }));
    off.push(ev.on('hit', (e) => {
      if (!this.fx || e.surface !== 'flesh') return;
      const d = e.normal.clone().negate();
      const shooter = world.survivors.find((s) => s.id === e.attackerId);
      if (e.damage < 4) return; // fire and gas ticks
      if (shooter?.def.kind === 'melee') this.fx.melee?.(e.point, d) ?? this.fx.blood(e.point, d, 1.5, false);
      else this.fx.blood(e.point, d, e.headshot ? 1.6 : 1, e.headshot);
    }));
    off.push(ev.on('death', (e) => { if (e.gib) this.fx?.gib?.(e.position.clone().setY(e.position.y + 1.6), new THREE.Vector3(Math.random() - 0.5, 0.6, Math.random() - 0.5).normalize()); }));
    off.push(ev.on('lob', (e) => { if (e.kind === 'acid') this.fx?.acidSpit?.(e.from, e.to, e.dur); else (this.fx?.molotov ?? this.fx?.acidSpit)?.call(this.fx, e.from, e.to, e.dur); }));
    off.push(ev.on('arc', (e) => this.fx?.arc?.(e.points)));
    off.push(ev.on('heal', (e) => this.fx?.heal?.(e.position)));
    off.push(ev.on('special', (e) => {
      const near = e.position.distanceTo(this.engine.camera.position);
      if (e.act === 'slam') { this.fx?.shockwave?.(e.position, e.type === 'proctor' ? 6 : 4.5); this.rig.addShake(THREE.MathUtils.clamp(0.9 - near / 22, 0, 0.8)); }
      else if (e.act === 'burst') { this.fx?.burst?.(e.position.clone().setY(e.position.y + 0.8), e.position.y); this.rig.addShake(THREE.MathUtils.clamp(0.8 - near / 20, 0, 0.7)); }
      else if (e.act === 'scream') this.rig.addShake(THREE.MathUtils.clamp(0.35 - near / 60, 0, 0.3));
      else if (e.act === 'helmet' || e.act === 'trip') this.fx?.sparks?.(e.position.clone().setY(e.position.y + 1.6), new THREE.Vector3(0, 1, 0));
      else if (e.act === 'appear') this.rig.addShake(THREE.MathUtils.clamp(0.5 - near / 80, 0.1, 0.4));
    }));
    off.push(ev.on('gateHit', (e) => this.fx?.gateHit?.(e.position.clone().setY(e.position.y + 1.2))));
    off.push(ev.on('grenadeExplode', (e) => {
      this.fx?.explosion?.(e.position, e.floorY);
      // shake by distance from the camera: a jolt up close, a rumble across the quad
      const d = e.position.distanceTo(this.engine.camera.position);
      this.rig.addShake(THREE.MathUtils.clamp(1.15 - d / 28, 0, 1.1));
    }));
    this.detach.push(() => off.forEach((o) => o()));
  }

  /** The bus is through the gate: let the last lines play, then hand out the grades. */
  private onEnding(e: GameEvents['ending']): void {
    const w = this.world;
    const me = w?.player;
    if (!w || !me) return;
    for (const [id, heads, downs] of e.marks) { const p = w.survivors.find((s) => s.id === id); if (p) { p.headshots = heads; p.downs = downs; } }
    const sheet = gradeSheet(w, me, e.time || w.time, this.campaign?.ctx.flags.from ?? 0);
    if (this.coop?.role !== 'client') {
      const best = loadCampaign().best;
      saveCampaign({ checkpoint: null, best: !best || sheet.sgpa > best.sgpa ? { sgpa: sheet.sgpa, time: sheet.time, grade: sheet.grade } : best });
    }
    this.overlay.curtain = true; this.hud.show(false);
    setTimeout(() => {
      if (this.world !== w) return;
      this.state = 'gameover';
      this.input.exitLock();
      this.overlay.off();
      this.menu.ending(sheet);
    }, 1600);
  }

  private onGameOver(wave: number): void {
    this.keepRun();
    const w = this.world;
    const me = w?.player;
    if (!w || !me) return;
    const kills = me.kills;
    let board: BoardRow[] | null = null;
    let points = w.points.get(me.id) ?? 0;
    if (this.coop) {
      points = w.score.get(me.id) ?? 0;
      board = w.survivors.filter((s) => s.kind === 'player')
        .map((s) => ({ name: s.name, score: w.score.get(s.id) ?? 0, kills: s.kills, you: s.id === me.id, color: s.look.shirt }))
        .sort((a, b) => b.score - a.score || b.kills - a.kills);
    } else if (w.mode === 'endless') {
      const hs = loadHighScore();
      if (!hs || wave > hs.wave || (wave === hs.wave && points > hs.points)) saveHighScore({ wave, kills, points });
    }
    setTimeout(() => {
      if (this.world !== w) return;
      this.state = 'gameover';
      this.input.exitLock();
      this.hud.show(false);
      this.menu.gameOver(wave, kills, points, board, w.mode === 'campaign' ? w.shared.chapterTitle : null);
    }, 2500);
  }

  private pause(): void {
    this.state = 'paused';
    this.input.exitLock();
    this.menu.show('pause');
  }

  private resume(): void {
    this.menu.show('none');
    this.state = 'playing';
    this.input.requestLock();
    this.last = performance.now();
  }

  /** Pause-menu / game-over "quit": solo returns to the menu; in co-op it leaves (or, hosting, closes) the room. */
  private quitToMenu(): void {
    if (this.coop) { this.leaveRoom(); return; }
    this.teardownWorld();
    this.hud.show(false);
    this.state = 'menu';
    this.input.exitLock();
    this.menu.show('main');
  }

  /** Drop the current World and everything hooked to it (views, listeners, pickups, gate poses). */
  private teardownWorld(): void {
    this.keepRun();
    this.coop?.endGame();
    this.detach.forEach((d) => d());
    this.detach = [];
    if (this.world) {
      this.world.nav && (this.world as unknown as { nav: { worker?: Worker } }).nav;
    }
    this.world = null;
    this.chars.sync({ survivors: [], zombies: [] } as unknown as World, 1, 0, this.engine.camera.position);
    this.grenades.update(null, 1, 0);
    this.tricks.reset();
    this.rideView.reset();
    this.story.reset(this.fx);
    this.scenes?.end(this.engine.camera);
    this.overlay.off();
    this.campaign = null;
    // restore gates visually
    this.gateAjar.clear();
    for (const [id] of this.campus.gates) {
      this.poseGate(id, 0);
      this.gateAnim.set(id, 0);
    }
    this.inputs.clear();
    this.updateHiddenTicker();
  }

  // -----------------------------------------------------------------------------------------------
  private loop = (now: number = performance.now()): void => {
    // the rAF timestamp is the frame's start time; performance.now() here would add the callback's scheduling
    // jitter to dt, and with it to the fixed-step count and the interpolation alpha. `last` can be a later
    // performance.now() (boot, resume), hence the clamp at 0. Direct calls without a timestamp (the cinematic
    // capture tool steps the game with a fake performance.now) fall back to the clock.
    const dt = Math.min(0.1, Math.max(0, now - this.last) / 1000);
    this.last = now;
    worldUniforms.uTime.value += dt;
    const e = this.engine;
    e.renderer.info.reset();
    const w = this.world;
    const host = this.coop?.role === 'host' ? this.coop : null;
    const client = this.coop?.role === 'client' ? this.coop : null;
    // co-op can't pause: behind the pause menu the game keeps running (with no input from this player)
    const ticking = this.state === 'playing' || (!!this.coop && this.state === 'paused');
    const headless = document.hidden || lean.busy; // hidden co-op host: simulate and stream, draw nothing
    if (w && (ticking || this.state === 'gameover')) {
      if (ticking) {
        this.acc += dt;
        this.input.updateRecoil(dt);
        let first = true;
        let steps = 0;
        while (this.acc >= this.fixed && steps < 5) {
          this.input.sample(this.pin, first);
          if (!this.input.locked || this.state !== 'playing') { this.pin.fire = false; this.pin.aim = false; this.pin.moveX = this.pin.moveZ = 0; }
          if (this.pin.interactPressed && this.hud.noteOpen) { this.hud.closeNote(); this.pin.interactPressed = this.pin.interact = false; }
          if (this.pin.command && !this.coop) w.toggleNpcMode(); // co-op has no AI squad
          // aim from where this frame's render camera will be: the last frame's rig offset moved to the player's
          // position at the start of this tick, plus the share of the tick's movement the interpolated render shows
          // (all of it for a tick that isn't the frame's last; none after the 5-step clamp zeroes acc)
          const rest = this.acc - this.fixed;
          this.pin.camAlpha = steps === 4 ? 0 : rest < this.fixed ? rest / this.fixed : 1;
          this.rig.aimOrigin(w.player!.pos, this.pin.yaw, this.pin.pitch, _camO);
          this.pin.camX = _camO.x; this.pin.camY = _camO.y; this.pin.camZ = _camO.z;
          if (client) {
            // our own movement runs here (no lag); the host takes the pose, everything else comes back in snapshots
            if (client.ready) {
              w.predictLocal(this.fixed, this.pin);
              w.predictShot(this.fixed, this.pin);
              client.sendInput(this.pin, w.player!, !!w.player!.mantle);
            }
          } else {
            this.inputs.set(w.localPlayerId, this.pin);
            host?.fillInputs(this.inputs);
            w.update(this.fixed, this.inputs);
            host?.afterTick(w);
          }
          this.pin.command = false;
          first = false;
          this.acc -= this.fixed;
          steps++;
        }
        if (steps === 5) this.acc = 0;
      } else if (!client) {
        w.update(dt, new Map());
        host?.afterTick(w);
      }
      client?.interpolate(dt);
    }
    if (headless) { if (!this.rafId) this.rafId = requestAnimationFrame(this.frame); return; }
    if (w && (ticking || this.state === 'gameover')) {
      const alpha = this.acc / this.fixed;
      const me = w.player!;
      // co-op: while dead, watch a living teammate until the wave ends
      const p = me.alive || !this.coop ? me : (w.survivors.find((s) => s.kind === 'player' && s.alive) ?? me);
      const cs = e.renderer.domElement.style;
      if (cs.opacity !== '1') cs.opacity = '1'; // the title fades between its shots
      this.lips.update(dt, w, this.chars);
      this.scenes?.title(null, 0, 0, e.camera);
      this.scenes?.prepare(w, dt, e.camera.position);
      this.overlay.decide(w);
      this.rideView.update(dt, alpha, w, this.physics, this.fx);
      this.chars.sync(w, alpha, dt, e.camera.position);
      this.physics.update(dt, e.camera.position);
      this.grenades.update(w, alpha, dt);
      this.story.update(dt, w, e.camera, this.fx);
      this.tricks.update(dt, alpha, w, e.camera, this.fx);
      const jolt = this.lift.update(w, dt, e.camera, p.pos, w.env.power);
      if (jolt) this.rig.addShake(jolt);
      const pp = new THREE.Vector3().lerpVectors(p.prev, p.pos, p === me ? alpha : 1);
      this.rideCamera(dt, w, me);
      const sprinting = this.pin.sprint && this.pin.moveZ > 0 && Math.hypot(p.vel.x, p.vel.z) > 5;
      this.rig.blocks.length = 0;
      if (w.bus?.active) this.rig.blocks.push({ x: w.bus.x, y: w.bus.y, z: w.bus.z, yaw: w.bus.yaw, len: BUS_HALF.l * 2, wide: BUS_HALF.w * 2, high: 3.1 });
      for (const id in w.shared.things) { const th = w.shared.things[id]; if (th.prop === 'door_barricade' && th.state !== 'done') this.rig.blocks.push({ x: th.pos[0], y: th.pos[1], z: th.pos[2], yaw: th.yaw, len: 0.9, wide: th.w ?? 2.2, high: 1.6 }); }
      this.rig.update(dt, pp, this.input.yaw, this.input.pitch, p === me && p.aiming && !p.downed, sprinting, p.downed);
      const film = this.scenes?.active ? this.scenes : null;
      this.chars.focus = film ? null : this.rig.focus;
      if (film) film.camera(e.camera, w); else this.scenes?.restore(e.camera);
      this.torches.update(w, e.camera, dt, alpha);
      this.updateGates(dt, w);
      this.audio.update(dt, w, e.camera);
      this.hud.update(dt, w, e.camera, this.input.yaw);
      this.sky.follow(film ? film.target : pp);
      this.setTime(film ? film.tod(w.timeOfDay) : w.timeOfDay);
      this.sky.setEnvironment(film ? film.env(w.env) : w.env, dt);
      this.fx?.update(dt);
      this.sky.prepare(this.engine.camera);
      { // where they are drawn (between two steps of the rules), and whether anything about them moves
        const at = this.chars.view(me.id)?.root.position ?? me.pos, h = me.anim, still = h.speed < 0.15 && h.fireT > 0.5 && h.hitT > 0.5 && !h.reloading && h.meleeP < 0 && h.switchP < 0 && !h.airborne && Math.abs(me.yaw - me.prevYaw) < 0.002;
        renderFrame.body.set(at.x, at.y, at.z, me.alive && p === me && !film ? (still ? 2 : 1) : 0);
      }
      this.post.render(dt, me.alive ? THREE.MathUtils.clamp(1 - me.health / 40, 0, 1) : p !== me ? 0.35 : 1);
    } else {
      this.menuT += dt;
      if (this.preview) { this.scenes?.title(null, 0, dt, this.engine.camera); this.previewCamera(); this.engine.renderer.domElement.style.opacity = '1'; } else this.menuCamera(this.menuT, dt);
      this.sky.follow(this.engine.camera.position);
      this.setTime(this.preview ? 0.06 : this.menuTod);
      this.sky.setEnvironment(MENU_ENV, dt);
      this.torches.update(null, this.engine.camera, dt);
      this.fx?.update(dt);
      this.sky.prepare(this.engine.camera);
      this.post.render(dt, 0);
    }
    flatUniforms(e.renderer);
    this.audio.music(dt, this.state, w);
    operaSlide.n = this.world?.shared.slide ?? 0;
    for (const u of this.campus.updatables) u(dt, this.lastTod);
    this.pulseStations();
    this.preview?.mixer.update(dt);
    if (!this.rafId) this.rafId = requestAnimationFrame(this.frame);
  };

  /** On a machine the view turns with it and looks into the bend, unless the mouse is being used; the rest is up to the rig. */
  private rideCamera(dt: number, w: World, me: Survivor): void {
    const r = w.rides.of(me), C = RIDE.cam, i = this.input;
    this.rig.ride = r ? 0.001 + Math.min(1, r.m.speed / C.full) : 0;
    this.post.rush = this.rig.rush * C.rush;
    const B = r?.m.spec.body, a = me.anim.mount?.seat ?? 0, at = B?.seats[a]; this.rig.back = B?.camBack ?? 0; this.rig.high = B?.camUp ?? 0;
    if (!r || !at) this.rig.shift.set(0, 0, 0); else { const s = Math.sin(r.m.yaw), c = Math.cos(r.m.yaw); this.rig.shift.set(-c * at[0] + s * at[1], 0, s * at[0] + c * at[1]); }
    if (!r) { this.rideYaw = NaN; return; }
    this.rig.tilt = r.m.lean; this.rig.rough = r.m.air > 0.03 ? 0 : C.rough[r.m.ground] * Math.min(1, r.m.speed / C.full) * 1.1 + (r.m.slip ? 0.0016 : 0);
    if (r.m.thump > 1.6 || r.m.bump > 2) this.rig.addShake(Math.min(0.5, Math.max(r.m.thump - 1, (r.m.bump - 1.2) * 0.6) * 0.07));
    const m = r.m, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    if (Number.isNaN(this.rideYaw)) { this.rideYaw = m.yaw; i.sinceLook = 0.6; }
    const turned = wrap(m.yaw - this.rideYaw); this.rideYaw = m.yaw;
    if (me.aiming || me.sinceFire < 1 || i.sinceLook < C.after || m.v < -0.2) return;
    const k = Math.min(1, dt * C.follow) * Math.min(1, m.speed / 2.5) * Math.min(1, i.sinceLook - C.after);
    const want = m.yaw - m.bend * C.into;
    i.yaw += turned * Math.min(1, k * 8) * 0.5 + wrap(want - i.yaw) * k;
    i.pitch += (C.pitch + m.pitch * 0.5 - i.pitch) * k * 0.5;
  }
  private rideYaw = NaN;

  /** Debug/testing: advance the simulation synchronously (works in background tabs). */
  debugStep(seconds: number, input?: Partial<PlayerInput>): void {
    const w = this.world;
    if (!w) return;
    const steps = Math.round(seconds / this.fixed);
    const pin = { ...emptyInput(), yaw: this.input.yaw, pitch: this.input.pitch, ...input };
    for (let i = 0; i < steps; i++) {
      this.inputs.set(w.localPlayerId, pin);
      w.update(this.fixed, this.inputs);
      pin.reload = pin.jump = pin.melee = pin.interactPressed = pin.grenade = false;
      pin.weaponSlot = -1;
    }
  }

  private setTime(t: number): void {
    if (Math.abs(t - this.lastTod) < 0.002) return;
    this.lastTod = t;
    this.sky.setTime(t);
    // time-of-day exposure (dusk/night lift) at 60% of the keyframe curve: keeps the mood, keeps nights readable
    this.post.setExposure(1 + (this.sky.exposure - 1) * 0.6);
    this.post.setNight(worldUniforms.uNight.value);
    this.fx?.setNight?.(worldUniforms.uNight.value);
  }

  // -----------------------------------------------------------------------------------------------
  // Character screen: the chosen look, standing on the entry road in front of a fixed camera
  // -----------------------------------------------------------------------------------------------
  private static readonly PREVIEW_AT = new THREE.Vector3(124.5, 0, -118.5);

  private onMenuScreen(sc: MenuScreen): void {
    if (sc === 'character') this.updatePreview();
    else this.clearPreview();
  }

  private clearPreview(): void {
    if (!this.preview) return;
    this.preview.mixer.stopAllAction();
    this.preview.root.removeFromParent();
    this.preview = null;
  }

  private updatePreview(): void {
    if (this.menu.current !== 'character' || !this.charLib.ready) return;
    const look = this.profile.look;
    const key = look.body;
    const geo = this.charLib.variant(key, lookColors(look, false));
    const prev = this.preview;
    if (prev && prev.key === key) {
      prev.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).geometry = geo; });
      return;
    }
    this.clearPreview();
    const { root, template } = this.charLib.instantiate(key, geo);
    const holder = new THREE.Group();
    holder.add(root);
    const at = Game.PREVIEW_AT;
    holder.position.set(at.x, this.multiLevel ? terrainY(at.x, at.z) : 0, at.z);
    holder.rotation.y = 0.35;
    holder.scale.setScalar((key === 'female' ? 1.62 : 1.75) / Math.max(0.1, template.height));
    holder.traverse((o) => { o.castShadow = true; });
    const mixer = new THREE.AnimationMixer(root);
    const idle = template.clips.get('Idle') ?? [...template.clips.values()][0];
    if (idle) mixer.clipAction(idle).play();
    this.engine.scene.add(holder);
    this.preview = { root: holder, mixer, key };
  }

  private previewCamera(): void {
    const cam = this.engine.camera;
    const at = this.preview!.root.position;
    // the menu panel covers the left of the screen: frame the body at ~45% right of centre, whatever the aspect
    if (Math.abs(cam.fov - 40) > 0.1) { cam.fov = 40; cam.updateProjectionMatrix(); }
    const d = 3.8;
    const off = Math.tan(THREE.MathUtils.degToRad(20)) * d * cam.aspect * 0.45;
    cam.position.set(at.x - off, at.y + 1.35, at.z + d);
    cam.lookAt(at.x - off, at.y + 1.0, at.z);
  }

  /** Behind the title: four slow moves over the campus at the hour the story starts, with a dip to black between them. */
  private menuCamera(t: number, dt = 0): void {
    const cam = this.engine.camera, T = 17, k = Math.floor(t / T) % TITLE.length, f = (t % T) / T, m = TITLE[k];
    cam.position.set(m.a[0], m.a[1], m.a[2]).lerp(_menuTo.set(m.b[0], m.b[1], m.b[2]), f);
    cam.lookAt(m.at[0], m.at[1], m.at[2]);
    if (Math.abs(cam.fov - m.fov) > 0.1) { cam.fov = m.fov; cam.updateProjectionMatrix(); }
    this.menuTod = m.tod + f * 0.02;
    cam.updateMatrixWorld();
    this.scenes?.title(m, f * T, dt, cam);
    const e = Math.min(1, Math.min(f * T, T - f * T) / 0.9);
    this.engine.renderer.domElement.style.opacity = String(Math.round(Math.max(t < 1 ? 1 : 0.02, e) * 50) / 50);
  }
  private menuTod = 0.36;

  /** Base (closed) orientation of every gate leaf, captured once at boot: the animation always starts from it. */
  private gateBaseQuat = new Map<string, THREE.Quaternion[]>();

  private gateBase(id: string, panels: THREE.Object3D[]): THREE.Quaternion[] {
    let q = this.gateBaseQuat.get(id);
    if (!q) this.gateBaseQuat.set(id, (q = panels.map((p) => p.quaternion.clone())));
    return q;
  }

  /** Pose the gate leaves from scratch: cur 0 = shut, 1 = knocked flat toward the campus. */
  private poseGate(id: string, cur: number, shake = 0): void {
    const vis = this.campus.gates.get(id);
    const def = GATES.find((g) => g.id === id);
    if (!vis || !def) return;
    const base = this.gateBase(id, vis.panels);
    const [ix, iz] = gateInward(def.a, def.b);
    vis.panels.forEach((panel, i) => {
      const open = id === 'main' ? this.scenes?.gate ?? null : null;
      if (open !== null) { // (a scene has it open, or being shut: both halves of a wing swing in round their post)
        const post = i < 2 ? def.a : def.b, away = Math.hypot(vis.closedPos[i].x - post[0], vis.closedPos[i].z - post[1]), q = open * 1.5, ux = (def.b[0] - def.a[0]) * (i < 2 ? 1 : -1), uz = (def.b[1] - def.a[1]) * (i < 2 ? 1 : -1), l = Math.hypot(ux, uz);
        const cx = (ux / l) * Math.cos(q) + ix * Math.sin(q), cz = (uz / l) * Math.cos(q) + iz * Math.sin(q);
        panel.position.set(post[0] + cx * away, vis.closedPos[i].y, post[1] + cz * away);
        panel.quaternion.copy(base[i]).premultiply(_gateQ.setFromAxisAngle(_gateY, Math.atan2(ux, uz) * -1 + Math.atan2(cx, cz))); return;
      }
      if (vis.pose) { // (a wing that is held open for somebody folds back far enough for one or two people)
        const q = this.gateAjar.get(id)?.[i < 2 ? 0 : 1] ?? 0;
        vis.pose(panel, i, Math.max(cur, 0.72 * q * q * (3 - 2 * q)), base[i], vis.closedPos[i]); panel.position.x += shake; return;
      }
      const fall = cur * (Math.PI / 2 - 0.05) * (i % 2 ? 1 : 0.92);
      // the leaf's local +Z after its base yaw decides which way a +X tilt topples it; always topple inward
      _gateZ.set(0, 0, 1).applyQuaternion(base[i]);
      const sign = _gateZ.x * ix + _gateZ.z * iz >= 0 ? 1 : -1;
      panel.quaternion.copy(base[i]).multiply(_gateQ.setFromAxisAngle(_gateX, sign * fall));
      panel.position.copy(vis.closedPos[i]);
      panel.position.x += ix * (Math.sin(fall) * 1.1) + shake;
      panel.position.z += iz * (Math.sin(fall) * 1.1);
    });
  }

  private updateGates(dt: number, w: World): void {
    for (const g of w.gates) {
      const target = g.broken ? 1 : 0;
      let cur = this.gateAnim.get(g.id) ?? 0;
      cur += (target - cur) * Math.min(1, dt * (g.broken ? 3 : 5));
      if (Math.abs(target - cur) < 1e-3) cur = target;
      this.gateAnim.set(g.id, cur);
      const wings = this.gateAjar.get(g.id) ?? [0, 0];
      this.gateAjar.set(g.id, wings);
      for (const k of [0, 1]) wings[k] = Math.min(1, Math.max(0, wings[k] + dt * (g.ajar & (1 << k) ? 1.1 : -1.1)));
      const shake = !g.broken && w.time - g.lastHitT < 0.15 ? (Math.random() - 0.5) * 0.04 : 0;
      this.poseGate(g.id, cur, shake);
    }
  }

  private buildStationMarkers(): void {
    // a pool of light on the floor, not a painted ring: it says "here" and still belongs to the place
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    for (const [k, a] of [[0, 0.55], [0.35, 0.34], [0.62, 0.15], [0.84, 0.04], [1, 0]]) gr.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const geo = new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const mesh = new THREE.InstancedMesh(geo, mat, STATIONS.length);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    STATIONS.forEach((s, i) => {
      m4.makeTranslation(s.pos[0], (this.multiLevel ? stationY(s) : 0) + 0.03, s.pos[1]);
      mesh.setMatrixAt(i, m4);
      col.set(s.kind === 'ammo' ? 0xf2b233 : s.kind === 'health' ? 0xe5484d : s.kind === 'grenade' ? 0xb8c46a : 0xd8e6c0).multiplyScalar(0.8);
      mesh.setColorAt(i, col);
    });
    mesh.frustumCulled = false;
    this.engine.scene.add(mesh);
    this.stationMarkers = mesh;
  }

  private pulseStations(): void {
    if (!this.stationMarkers) return;
    const m = this.stationMarkers.material as THREE.MeshBasicMaterial;
    m.opacity = 0.5 + Math.sin(performance.now() * 0.0025) * 0.12;
  }
}

/**
 * Co-op zombie scaling for n players (no AI squad). Solo's team is the player + 3 AI, so a wave's total zombie health
 * (count × health) is n / 4 of solo's, split between more zombies (f^0.6) and tougher ones (f^0.4).
 */
export function coopDifficulty(n: number): { count: number; hp: number } {
  const f = Math.max(1, n) / 4;
  return { count: Math.pow(f, 0.6), hp: Math.pow(f, 0.4) };
}

function nextFrame(): Promise<void> {
  // rAF never fires in hidden tabs; fall back to a timeout so loading still completes
  return new Promise((r) => {
    let done = false;
    const fin = () => { if (!done) { done = true; r(); } };
    requestAnimationFrame(fin);
    setTimeout(fin, 50);
  });
}
