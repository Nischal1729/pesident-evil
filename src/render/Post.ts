import * as THREE from 'three';
import { BlendFunction } from 'postprocessing';
import type { QualityProfile } from '../core/Settings';
import { noteTooSlow } from '../core/autoQuality';
import { DynamicResolution } from './DynamicResolution';
import { blankShadow, frame } from './frame';
import { Pass, target, u } from './post/pass';
import { DOF_FRAG, DOF_MIX_FRAG, SSR_FRAG, SSRBLUR_FRAG, SSRTIME_FRAG,
  BLOOM_DOWN0_FRAG, BLOOM_DOWN_FRAG, BLOOM_UP_FRAG, COMBINE_FRAG, EASU_FRAG, EYE_FRAG, FINAL_FRAG, FX_FRAG, FXAA_FRAG, FXBLUR_FRAG, HALFZ_FRAG, TAA_FRAG,
} from './post/shaders';

const BLOOM_LEVELS = 6;

/** Low-discrepancy sub-pixel offsets for the temporal resolve. */
function halton(i: number, b: number): number {
  let f = 1, r = 0;
  while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); }
  return r;
}

/** Procedural lens dirt: soft smudges, dust and a few fine scratches (greyscale, only visible through bloom). */
function lensDirt(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const g = c.getContext('2d')!;
  let s = 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'lighter';
  const blob = (x: number, y: number, r: number, a: number, ring: boolean) => {
    const k = g.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, `rgba(255,255,255,${ring ? a * 0.5 : a})`);
    k.addColorStop(ring ? 0.82 : 0.5, `rgba(255,255,255,${ring ? a : a * 0.45})`);
    k.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 26; i++) blob(rnd() * 512, rnd() * 288, 30 + rnd() * 80, 0.03 + rnd() * 0.05, false);
  for (let i = 0; i < 90; i++) blob(rnd() * 512, rnd() * 288, 2 + rnd() * rnd() * 14, 0.05 + rnd() * 0.16, true);
  for (let i = 0; i < 260; i++) blob(rnd() * 512, rnd() * 288, 0.8 + rnd() * 1.4, 0.15 + rnd() * 0.35, false);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

/** Mean brightness of the picture (log2) that needs no correction, by day and by night. */
const EYE_DAY = -2.7, EYE_NIGHT = -5.6;

/**
 * The frame after the scene is drawn: half-resolution ambient occlusion + light shafts, temporal anti-aliasing and
 * upscaling, bloom and the film-look pass. Low quality swaps the temporal part for FXAA + an edge-adaptive upscale.
 *
 *   scene (render scale, HDR + depth) → half depth → AO + volumetrics → blur → combine → TAAU → bloom → final
 */
export class Post {
  /** The target the scene is drawn into (Game compiles shader programs against it). */
  readonly composer: { inputBuffer: THREE.WebGLRenderTarget };
  readonly drs: DynamicResolution;
  private sceneRT: THREE.WebGLRenderTarget;
  private zRT: THREE.WebGLRenderTarget;
  private fxA: THREE.WebGLRenderTarget;
  private fxB: THREE.WebGLRenderTarget;
  private colRT: THREE.WebGLRenderTarget;
  private hist: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null;
  private ldr: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null;
  private bloomRT: THREE.WebGLRenderTarget[] = [];
  /** One texel: the exposure the eye has settled on (.r) and the brightness it saw (.g, log2). */
  readonly eyeRT = target(1, 1, { name: 'eye', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private pEye: Pass;
  private readonly eyePos = new THREE.Vector3(1e6, 0, 0);
  private W = 0; private H = 0; // output pixels
  private w = 0; private h = 0; // render pixels
  private frameNo = 0;
  private jitterN = 16;
  private reset = true;
  private prevBody = new THREE.Vector4();
  /** reflections averaged over time: two half-size targets in turns */
  private pSsrTime: Pass | null = null;
  private ssrHist: THREE.WebGLRenderTarget[] = [];
  private hitPulse = 0;
  /** how far the edges of the picture are drawn out towards the middle (riding fast) */
  rush = 0;
  private expo = 1;
  private prevVP = new THREE.Matrix4();
  private prevPos = new THREE.Vector3();
  private prevDir = new THREE.Vector3();
  private vp = new THREE.Matrix4();
  private dir = new THREE.Vector3();
  private proj = new THREE.Matrix4();
  private flDir = new THREE.Vector3();
  private savedColor = new THREE.Color();
  private readonly fxOn: boolean;

  private pZ = new Pass('halfZ', HALFZ_FRAG, { tDepth: u<THREE.Texture | null>(null), uNF: u(new THREE.Vector2()), uMax: u(new THREE.Vector2()) });
  private pFx: Pass;
  private pBlur = new Pass('fxBlur', FXBLUR_FRAG, { tFx: u<THREE.Texture | null>(null), tZ: u<THREE.Texture | null>(null), uDir: u(new THREE.Vector2()) });
  private pComb = new Pass('combine', COMBINE_FRAG, {
    tScene: u<THREE.Texture | null>(null), tDepth: u<THREE.Texture | null>(null), tFx: u<THREE.Texture | null>(null), tZ: u<THREE.Texture | null>(null),
    uHalf: u(new THREE.Vector4()), uNF: u(new THREE.Vector2()), uAoSun: u(0.55), tSsr: u<THREE.Texture | null>(null),
  });
  private pTaa: Pass | null = null;
  private pB0: Pass | null = null;
  private pBd: Pass | null = null;
  private pBu: Pass | null = null;
  private pFinal: Pass;
  private pFxaa: Pass | null = null;
  private pEasu: Pass | null = null;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private q: QualityProfile) {
    this.drs = new DynamicResolution(renderer);
    this.drs.onStuck = () => noteTooSlow(q.name);
    this.fxOn = q.aoSlices > 0 || q.volSteps > 0;
    const type = q.taa ? THREE.HalfFloatType : THREE.UnsignedInt101111Type;
    this.sceneRT = target(4, 4, { name: 'scene', type, format: q.taa ? THREE.RGBAFormat : THREE.RGBFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.sceneRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.composer = { inputBuffer: this.sceneRT };
    this.zRT = target(4, 4, { name: 'halfZ', type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.fxA = target(4, 4, { name: 'fxA' });
    this.fxB = target(4, 4, { name: 'fxB' });
    this.colRT = target(4, 4, { name: 'combined', type, format: q.taa ? THREE.RGBAFormat : THREE.RGBFormat });
    this.pFx = new Pass('fx', FX_FRAG, {
      tZ: u<THREE.Texture | null>(null), uRes: u(new THREE.Vector4()), uProj: u(new THREE.Vector4()), uCamW: u(new THREE.Matrix4()), uCam: u(new THREE.Vector3()),
      uNoise: u(new THREE.Vector2()), uAo: u(new THREE.Vector4(1.6, 64, 1.35, 90)), uPxPerM: u(1),
      tSunSh: u<THREE.Texture | null>(null), uSunM: u(new THREE.Matrix4()), uSunOn: u(new THREE.Vector4()),
      tFarSh: u<THREE.Texture | null>(null), uFarM: u(new THREE.Matrix4()),
      uSunDir: u(new THREE.Vector3()), uSunCol: u(new THREE.Color()), uSunPhase: u(0.6),
      uVol: u(new THREE.Vector4()), uMist: u(new THREE.Vector4()), uLampWarm: u(new THREE.Color()), uLampCool: u(new THREE.Color()),
      tFlSh: u<THREE.Texture | null>(null), uFlM: u(new THREE.Matrix4()), uFlPos: u(new THREE.Vector4()), uFlDir: u(new THREE.Vector4()), uFlCol: u(new THREE.Color()),
      uDyn: u(frame.dyn), uDynN: u(0),
      uGrid: u<THREE.Texture | null>(null), uGridMin: u(new THREE.Vector4()), uGridInv: u(new THREE.Vector4()),
    }, { AO_SLICES: q.aoSlices, AO_STEPS: Math.max(1, q.aoSteps), VOL_STEPS: q.volSteps, FL_STEPS: q.volSteps > 10 ? 6 : 4 });
    if (q.taa) {
      this.hist = [target(4, 4, { name: 'histA' }), target(4, 4, { name: 'histB' })];
      this.pTaa = new Pass('taa', TAA_FRAG, {
        tCur: u<THREE.Texture | null>(null), tDepth: u<THREE.Texture | null>(null), tHist: u<THREE.Texture | null>(null),
        uRes: u(new THREE.Vector4()), uOut: u(new THREE.Vector4()), uJit: u(new THREE.Vector2()), uReproj: u(new THREE.Matrix4()),
        uReset: u(1), uMinA: u(0.05), uKern: u(new THREE.Vector2(2.2, 0.25)), uInv: u(new THREE.Matrix4()), uBody: u(new THREE.Vector4()), uShift: u(new THREE.Vector4()),
      });
    } else {
      this.ldr = [target(4, 4, { name: 'ldrA', type: THREE.UnsignedByteType }), target(4, 4, { name: 'ldrB', type: THREE.UnsignedByteType })];
      this.pFxaa = new Pass('fxaa', FXAA_FRAG, { tSrc: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()) });
      this.pEasu = new Pass('easu', EASU_FRAG, { tSrc: u<THREE.Texture | null>(null), uIn: u(new THREE.Vector4()) });
    }
    const enc: Record<string, number> = q.taa ? { ENCODED: 1 } : {};
    if (q.bloom) {
      const t11 = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } as const;
      for (let i = 0; i < BLOOM_LEVELS; i++) this.bloomRT.push(target(4, 4, { name: `bloom${i}`, ...t11 }));
      this.pB0 = new Pass('bloom0', BLOOM_DOWN0_FRAG, { tSrc: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()), uThr: u(new THREE.Vector3(1.1, 0.5, 0.06)) }, enc);
      this.pBd = new Pass('bloomDown', BLOOM_DOWN_FRAG, { tSrc: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()) });
      this.pBu = new Pass('bloomUp', BLOOM_UP_FRAG, { tSrc: u<THREE.Texture | null>(null), uPx: u(new THREE.Vector2()), uW: u(1) }, {}, THREE.AdditiveBlending);
      this.pBu.mat.blending = THREE.CustomBlending;
      this.pBu.mat.blendSrc = THREE.OneFactor;
      this.pBu.mat.blendDst = THREE.OneFactor;
    }
    if (q.ssrSteps && this.fxOn && q.taa) {
      this.pSsr = new Pass('ssr', SSR_FRAG, {
        tScene: u<THREE.Texture | null>(null), tZ: u<THREE.Texture | null>(null), uRes: u(new THREE.Vector4()), uProj: u(new THREE.Vector4()), uCamW: u(new THREE.Matrix4()), uView: u(new THREE.Matrix4()),
        uP: u(new THREE.Vector4()), uNoise: u(new THREE.Vector2()), uSky: u(new THREE.Color()), uCam: u(new THREE.Vector3()), uGrid: u<THREE.Texture | null>(null), uGridMin: u(new THREE.Vector4()), uGridInv: u(new THREE.Vector4()),
      }, { SSR_STEPS: q.ssrSteps });
      this.pSsrBlur = new Pass('ssrBlur', SSRBLUR_FRAG, { tFx: u<THREE.Texture | null>(null), tZ: u<THREE.Texture | null>(null), uRes: u(new THREE.Vector4()), uNoise: u(0) });
      this.pSsrTime = new Pass('ssrTime', SSRTIME_FRAG, { tCur: u<THREE.Texture | null>(null), tHist: u<THREE.Texture | null>(null), tZ: u<THREE.Texture | null>(null), uRes: u(new THREE.Vector4()), uProj: u(new THREE.Vector4()), uPrev: u(new THREE.Matrix4()), uReset: u(1) });
      this.ssrHist = [target(4, 4, { name: 'ssrHistA' }), target(4, 4, { name: 'ssrHistB' })];
      this.ssrRT = target(4, 4, { name: 'ssr', minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.pComb.mat.defines.SSR = 1;
    }
    this.pFinal = new Pass('final', FINAL_FRAG, {
      tSrc: u<THREE.Texture | null>(null), tBloom: u<THREE.Texture | null>(null), tDirt: u<THREE.Texture | null>(q.bloom ? lensDirt() : null),
      uPx: u(new THREE.Vector2()), uAspect: u(1), uTime: u(0), uLens: u(new THREE.Vector4()), uFeel: u(new THREE.Vector4()), uRush: u(0), uExposure: u(1), tEye: u<THREE.Texture | null>(this.eyeRT.texture),
      uSlope: u(frame.grade.slope), uOffset: u(frame.grade.offset), uPower: u(frame.grade.power), uSat: u(1), uShadow: u(frame.grade.shadow), uHigh: u(frame.grade.high),
      uFade: u(new THREE.Vector3()),
    }, { ...enc, ...(q.bloom ? { BLOOM: 1 } : {}) });
    this.pEye = new Pass('eye', EYE_FRAG, { tSrc: u<THREE.Texture | null>(null), uEye: u(new THREE.Vector4()), uJit: u(new THREE.Vector2()) }, enc, THREE.NormalBlending);
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.resize(s.x, s.y);
  }

  /** Start compiling every post program in parallel (call early; the first render waits for whatever is left). */
  compileAsync(): Promise<unknown> {
    this.dofPasses();
    const all = [this.pDof, this.pDofMix, this.pSsr, this.pSsrBlur, this.pSsrTime, this.pZ, this.pFx, this.pBlur, this.pComb, this.pTaa, this.pB0, this.pBd, this.pBu, this.pEye, this.pFinal, this.pFxaa, this.pEasu].filter((p): p is Pass => !!p);
    // the colour space of the target is part of the program: only the last pass draws to the canvas
    const r = this.renderer, last = this.pEasu ?? this.pFxaa ?? this.pFinal, prev = r.getRenderTarget();
    const jobs = all.map((p) => { r.setRenderTarget(p === last ? null : this.sceneRT); return p.compile(r); });
    r.setRenderTarget(prev);
    return Promise.all(jobs);
  }

  /** CSS pixels (as the engine reports them). */
  setSize(_w: number, _h: number): void {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.resize(s.x, s.y);
  }

  private resize(W: number, H: number): void {
    const k = this.q.renderScale * this.drs.scale;
    const w = Math.max(320, Math.round(W * k)), h = Math.max(180, Math.round(H * k));
    const out = W !== this.W || H !== this.H;
    if (!out && w === this.w && h === this.h) return;
    this.W = W; this.H = H; this.w = w; this.h = h;
    this.sceneRT.setSize(w, h);
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2);
    if (this.fxOn) {
      this.colRT.setSize(w, h);
      this.zRT.setSize(hw, hh);
      this.fxA.setSize(hw, hh);
      this.fxB.setSize(hw, hh);
    }
    if (this.hist && out) { this.hist[0].setSize(W, H); this.hist[1].setSize(W, H); this.reset = true; }
    if (this.ldr) { this.ldr[0].setSize(w, h); this.ldr[1].setSize(w, h); }
    const bw = this.hist ? W : w, bh = this.hist ? H : h;
    this.bloomRT.forEach((t, i) => t.setSize(Math.max(2, bw >> (i + 1)), Math.max(2, bh >> (i + 1))));
    this.jitterN = Math.min(32, Math.max(8, Math.round(8 * (W / w) * (W / w))));
  }

  /** Extra exposure multiplier (1 = the time-of-day keyframe's own exposure). */
  setExposure(e: number): void { this.expo = e; }

  /** Red pulse and lens distortion when the player takes damage. */
  hit(strength: number): void { this.hitPulse = Math.min(1, this.hitPulse + strength); }

  /** Kept for callers of the old pipeline; the grade now follows Sky's keyframes (frame.grade). */
  setNight(_n: number): void { /* see frame.night */ }

  render(dt: number, lowHealth: number): void {
    const { renderer: r, camera: cam, q } = this;
    this.drs.begin();
    this.hitPulse = Math.max(0, this.hitPulse - dt * 2.5);
    this.frameNo++;
    frame.no = this.frameNo;
    frame.taa = !!this.pTaa;
    const j = this.pTaa ? (this.frameNo % this.jitterN) + 1 : 0;
    const jx = j ? halton(j, 2) - 0.5 : 0, jy = j ? halton(j, 3) - 0.5 : 0;

    // ---- scene, with a sub-pixel shift of the projection
    cam.updateMatrixWorld();
    this.proj.copy(cam.projectionMatrix);
    const pe = cam.projectionMatrix.elements;
    if (j) {
      pe[8] -= (2 * jx) / this.w;
      pe[9] -= (2 * jy) / this.h;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    const p20 = pe[8], p21 = pe[9];
    r.setRenderTarget(this.sceneRT);
    r.getClearColor(this.savedColor);
    const ca = r.getClearAlpha();
    r.setClearColor(0x000000, 1);
    r.clear();
    r.render(this.scene, cam);
    r.setClearColor(this.savedColor, ca);
    cam.projectionMatrix.copy(this.proj);
    cam.projectionMatrixInverse.copy(this.proj).invert();

    const auto = r.autoClear;
    r.autoClear = false;
    const nf = (o: THREE.IUniform) => (o.value as THREE.Vector2).set(cam.near, cam.far);
    let src: THREE.Texture = this.sceneRT.texture;

    // ---- half-resolution AO + light shafts
    if (this.fxOn) {
      const hw = this.zRT.width, hh = this.zRT.height;
      const z = this.pZ.u;
      z.tDepth.value = this.sceneRT.depthTexture; nf(z.uNF); (z.uMax.value as THREE.Vector2).set(this.w - 1, this.h - 1);
      this.pZ.render(r, this.zRT);
      this.fxUniforms(hw, hh, p20, p21);
      this.pFx.render(r, this.fxA);
      const b = this.pBlur.u;
      b.tZ.value = this.zRT.texture;
      b.tFx.value = this.fxA.texture; (b.uDir.value as THREE.Vector2).set(1 / hw, 0);
      this.pBlur.render(r, this.fxB);
      b.tFx.value = this.fxB.texture; (b.uDir.value as THREE.Vector2).set(0, 1 / hh);
      this.pBlur.render(r, this.fxA);
      if (this.pSsr) this.renderSsr(hw, hh, p20, p21);
      const c = this.pComb.u;
      c.tScene.value = this.sceneRT.texture; c.tDepth.value = this.sceneRT.depthTexture; c.tFx.value = this.fxA.texture; c.tZ.value = this.zRT.texture;
      (c.uHalf.value as THREE.Vector4).set(hw, hh, 1 / hw, 1 / hh); nf(c.uNF);
      this.pComb.render(r, this.colRT);
      src = this.colRT.texture;
    }

    // ---- temporal resolve to output resolution
    if (this.pTaa && this.hist) {
      const t = this.pTaa.u;
      this.vp.multiplyMatrices(this.proj, cam.matrixWorldInverse);
      cam.getWorldDirection(this.dir);
      const cut = this.reset || this.prevPos.distanceToSquared(cam.position) > 9 || this.prevDir.dot(this.dir) < 0.85;
      this.prevPos.copy(cam.position); this.prevDir.copy(this.dir);
      const m = t.uReproj.value as THREE.Matrix4;
      m.copy(this.vp).invert();
      (t.uInv.value as THREE.Matrix4).copy(m);
      { // the player's own step since the last frame
        const b = frame.body, B = t.uBody.value as THREE.Vector4, s = t.uShift.value as THREE.Vector4, on = b.w > 0 && this.prevBody.w > 0 && Math.hypot(b.x - this.prevBody.x, b.y - this.prevBody.y, b.z - this.prevBody.z) < 1;
        B.copy(b); B.w = on ? Math.min(b.w, this.prevBody.w) : 0; s.set(b.x - this.prevBody.x, b.y - this.prevBody.y, b.z - this.prevBody.z, 0).applyMatrix4(this.prevVP); this.prevBody.copy(b);
      }
      m.premultiply(this.prevVP);
      this.prevVP.copy(this.vp);
      t.tCur.value = src; t.tDepth.value = this.sceneRT.depthTexture; t.tHist.value = this.hist[0].texture;
      (t.uRes.value as THREE.Vector4).set(this.w, this.h, 1 / this.w, 1 / this.h);
      (t.uOut.value as THREE.Vector4).set(this.W, this.H, 1 / this.W, 1 / this.H);
      (t.uJit.value as THREE.Vector2).set(jx, jy);
      t.uReset.value = cut ? 1 : 0;
      this.reset = false;
      this.pTaa.render(r, this.hist[1]);
      this.hist.reverse();
      src = this.hist[0].texture;
    }

    if (this.dofFocus > 0) src = this.renderDof(src);

    // ---- the eye adapts: rooms open up by day, sunlit walls keep their detail; at night it hardly moves
    {
      const e = this.pEye.u, n = frame.night, L = THREE.MathUtils.lerp, jump = this.eyePos.distanceToSquared(cam.position) > 9;
      this.eyePos.copy(cam.position);
      e.tSrc.value = src;
      (e.uEye.value as THREE.Vector4).set(jump ? 1 : 1 - Math.exp(-dt * 1.7), L(EYE_DAY, EYE_NIGHT, n), L(-0.75, -0.2, n), L(1.75, 0.25, n));
      (e.uJit.value as THREE.Vector2).set(halton(this.frameNo % 32 + 1, 2), halton(this.frameNo % 32 + 1, 3));
      this.pEye.render(r, this.eyeRT);
    }

    // ---- bloom pyramid
    const f = this.pFinal.u;
    if (this.pB0 && this.pBd && this.pBu) {
      const B = this.bloomRT;
      const px = (o: THREE.IUniform, t: THREE.WebGLRenderTarget, k = 1) => (o.value as THREE.Vector2).set(k / t.width, k / t.height);
      this.pB0.u.tSrc.value = src;
      (this.pB0.u.uPx.value as THREE.Vector2).set(0.5 / B[0].width, 0.5 / B[0].height);
      this.pB0.render(r, B[0]);
      for (let i = 1; i < B.length; i++) {
        this.pBd.u.tSrc.value = B[i - 1].texture; px(this.pBd.u.uPx, B[i - 1]);
        this.pBd.render(r, B[i]);
      }
      for (let i = B.length - 1; i > 0; i--) {
        this.pBu.u.tSrc.value = B[i].texture; px(this.pBu.u.uPx, B[i], 0.5); this.pBu.u.uW.value = i > 3 ? 1.0 : 0.9;
        this.pBu.render(r, B[i - 1]);
      }
      f.tBloom.value = B[0].texture;
    }

    // ---- lens and film
    const g = frame.grade;
    f.tSrc.value = src;
    const W = this.hist ? this.W : this.w, H = this.hist ? this.H : this.h;
    (f.uPx.value as THREE.Vector2).set(1 / W, 1 / H);
    f.uAspect.value = W / H;
    f.uTime.value = frame.time % 600;
    f.uExposure.value = g.exposure * this.expo;
    f.uSat.value = g.saturation;
    (f.uLens.value as THREE.Vector4).set(g.bloom * 0.16, 1.4, this.hist ? q.sharpen : 0, this.hitPulse * 0.03 + lowHealth * 0.012);
    f.uRush.value = this.rush > 0.002 ? this.rush : 0;
    (f.uFeel.value as THREE.Vector4).set(this.hitPulse, lowHealth, g.vignette, q.taa ? 0.022 : 0.016);
    if (this.hist) this.pFinal.render(r, null);
    else if (this.ldr && this.pFxaa && this.pEasu) {
      this.pFinal.render(r, this.ldr[0]);
      this.pFxaa.u.tSrc.value = this.ldr[0].texture; (this.pFxaa.u.uPx.value as THREE.Vector2).set(1 / W, 1 / H);
      const up = this.W !== this.w;
      this.pFxaa.render(r, up ? this.ldr[1] : null);
      if (up) {
        this.pEasu.u.tSrc.value = this.ldr[1].texture; (this.pEasu.u.uIn.value as THREE.Vector4).set(W, H, 1 / W, 1 / H);
        this.pEasu.render(r, null);
      }
    }
    r.autoClear = auto;
    if (this.drs.end()) this.resize(this.W, this.H);
  }

  private fxUniforms(hw: number, hh: number, p20: number, p21: number): void {
    const v = this.pFx.u, cam = this.camera, e = this.proj.elements;
    v.tZ.value = this.zRT.texture;
    (v.uRes.value as THREE.Vector4).set(hw, hh, 1 / hw, 1 / hh);
    (v.uProj.value as THREE.Vector4).set(1 / e[0], 1 / e[5], p20, p21);
    (v.uCamW.value as THREE.Matrix4).copy(cam.matrixWorld);
    (v.uCam.value as THREE.Vector3).copy(cam.position);
    const n = this.pTaa ? this.frameNo % 16 : 0;
    (v.uNoise.value as THREE.Vector2).set(n, n * 0.7);
    v.uPxPerM.value = (hh * 0.5) * e[5];
    (v.uAo.value as THREE.Vector4).y = hh * 0.11;
    const sun = frame.sun, vol = frame.vol;
    const sh = sun?.castShadow ? sun.shadow.map?.depthTexture ?? null : null;
    v.tSunSh.value = sh ?? blankShadow;
    if (sun && sh) (v.uSunM.value as THREE.Matrix4).copy(sun.shadow.matrix);
    v.tFarSh.value = frame.farShadow.tex ?? blankShadow;
    (v.uFarM.value as THREE.Matrix4).copy(frame.farShadow.matrix);
    (v.uSunOn.value as THREE.Vector4).set(sh ? 1 : 0, frame.farShadow.on, 0, 0);
    if (sun) (v.uSunDir.value as THREE.Vector3).copy(sun.position).sub(sun.target.position).normalize();
    (v.uSunCol.value as THREE.Color).copy(vol.sun);
    v.uSunPhase.value = vol.sunPhase;
    (v.uVol.value as THREE.Vector4).set(vol.density, vol.falloff, vol.base, 75);
    (v.uMist.value as THREE.Vector4).set(vol.mist, vol.mistFalloff, 0, 0);
    (v.uLampWarm.value as THREE.Color).copy(vol.lampWarm);
    (v.uLampCool.value as THREE.Color).copy(vol.lampCool);
    const fl = frame.flash;
    const fs = fl && fl.intensity > 0 ? fl.shadow.map?.depthTexture ?? null : null;
    v.tFlSh.value = fs ?? blankShadow;
    (v.uFlPos.value as THREE.Vector4).w = 0;
    if (fl && fs) {
      (v.uFlM.value as THREE.Matrix4).copy(fl.shadow.matrix);
      (v.uFlPos.value as THREE.Vector4).set(fl.matrixWorld.elements[12], fl.matrixWorld.elements[13], fl.matrixWorld.elements[14], 1);
      this.flDir.setFromMatrixPosition(fl.target.matrixWorld);
      const p = v.uFlPos.value as THREE.Vector4;
      this.flDir.set(this.flDir.x - p.x, this.flDir.y - p.y, this.flDir.z - p.z).normalize();
      (v.uFlDir.value as THREE.Vector4).set(this.flDir.x, this.flDir.y, this.flDir.z, Math.cos(fl.angle));
      (v.uFlCol.value as THREE.Color).copy(fl.color).multiplyScalar(fl.intensity * 0.04);
    }
    v.uDynN.value = frame.dynCount;
    v.uGrid.value = frame.grid.tex;
    const gr = frame.grid;
    (v.uGridMin.value as THREE.Vector4).set(gr.min.x, gr.min.y, gr.min.z, gr.on);
    (v.uGridInv.value as THREE.Vector4).set(gr.inv.x, gr.inv.y, gr.inv.z, gr.tex ? 0.5 / (gr.tex.image.depth / 2) : 0);
  }

  private pSsr: Pass | null = null;
  private pSsrBlur: Pass | null = null;
  private ssrRT: THREE.WebGLRenderTarget | null = null;
  private renderSsr(hw: number, hh: number, p20: number, p21: number): void {
    const v = this.pSsr!.u, f = this.pFx.u, e = this.proj.elements, cam = this.camera, rt = this.ssrRT!;
    rt.setSize(hw, hh);
    v.tScene.value = this.sceneRT.texture; v.tZ.value = this.zRT.texture;
    (v.uP.value as THREE.Vector4).set(e[0], e[5], p20, p21);
    (v.uView.value as THREE.Matrix4).copy(cam.matrixWorldInverse);
    v.uRes.value = f.uRes.value; v.uProj.value = f.uProj.value; v.uCamW.value = f.uCamW.value; v.uNoise.value = f.uNoise.value; v.uCam.value = f.uCam.value;
    v.uGrid.value = f.uGrid.value; v.uGridMin.value = f.uGridMin.value; v.uGridInv.value = f.uGridInv.value;
    (v.uSky.value as THREE.Color).copy(frame.sky);
    this.pSsr!.render(this.renderer, rt);
    const b = this.pSsrBlur!.u;
    b.tFx.value = rt.texture; b.tZ.value = this.zRT.texture; b.uRes.value = f.uRes.value; b.uNoise.value = (f.uNoise.value as THREE.Vector2).x;
    this.pSsrBlur!.render(this.renderer, this.fxB); // free again after the AO blur
    const s = this.pSsrTime!.u, H = this.ssrHist, fresh = this.reset || H[1].width !== hw || H[1].height !== hh || this.prevPos.distanceToSquared(cam.position) > 9;
    for (const q of H) q.setSize(hw, hh);
    s.tCur.value = this.fxB.texture; s.tHist.value = H[0].texture; s.tZ.value = this.zRT.texture; s.uRes.value = f.uRes.value; s.uProj.value = f.uProj.value; s.uReset.value = fresh ? 1 : 0;
    (s.uPrev.value as THREE.Matrix4).multiplyMatrices(this.prevVP, cam.matrixWorld);
    this.pSsrTime!.render(this.renderer, H[1]); H.reverse();
    this.pComb.u.tSsr.value = H[0].texture;
  }

  private dofFocus = 0;
  private dofAmount = 1;
  private pDof: Pass | null = null;
  private pDofMix: Pass | null = null;
  private dofRT: THREE.WebGLRenderTarget[] = [];
  /**
   * Depth of field for cutscenes. `focus`: distance in metres along the view direction, null = off (then it costs
   * nothing). `amount`: 1 = a normal lens, 2 = strong. Cheap to call every frame, e.g. to pull focus.
   */
  setDof(focus: number | null, amount = 1): void { this.dofFocus = focus ?? 0; this.dofAmount = amount; }

  private dofPasses(): void {
    if (this.pDof) return;
    const enc: Record<string, number> = this.pTaa ? { ENCODED: 1 } : {}, t = () => u<THREE.Texture | null>(null);
    this.pDof = new Pass('dof', DOF_FRAG, { tSrc: t(), tDepth: t(), uNF: u(new THREE.Vector2()), uDof: u(new THREE.Vector4()) }, enc);
    this.pDofMix = new Pass('dofMix', DOF_MIX_FRAG, { tSrc: t(), tBlur: t(), uPx: u(new THREE.Vector2()) }, enc);
  }
  private renderDof(src: THREE.Texture): THREE.Texture {
    this.dofPasses();
    const r = this.renderer, W = this.hist ? this.W : this.w, H = this.hist ? this.H : this.h;
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
    if (!this.dofRT.length) this.dofRT = [target(hw, hh, { name: 'dof' }), target(W, H, { name: 'dofMix' })];
    this.dofRT[0].setSize(hw, hh); this.dofRT[1].setSize(W, H);
    const d = this.pDof!.u, m = this.pDofMix!.u, foc = this.dofFocus;
    d.tSrc.value = src; d.tDepth.value = this.sceneRT.depthTexture;
    (d.uNF.value as THREE.Vector2).set(this.camera.near, this.camera.far);
    (d.uDof.value as THREE.Vector4).set(foc, 0.011 * this.dofAmount * Math.min(1.6, 5 / Math.max(foc, 1.5)), 0.014 * this.dofAmount, W / H);
    this.pDof!.render(r, this.dofRT[0]);
    m.tSrc.value = src; m.tBlur.value = this.dofRT[0].texture; (m.uPx.value as THREE.Vector2).set(0.5 / hw, 0.5 / hh);
    this.pDofMix!.render(r, this.dofRT[1]);
    return this.dofRT[1].texture;
  }
}

export { BlendFunction };
