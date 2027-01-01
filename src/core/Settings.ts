import { detectQuality } from './autoQuality';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export interface Settings {
  quality: Quality;
  /** The preset `quality` was picked by the game (autoQuality.ts), not by the player. */
  autoQuality?: Quality | null;
  sensitivity: number;
  invertY: boolean;
  fov: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  npcVoices: boolean;
  /** one line at the top of the screen about what is happening and what to do */
  hints: boolean;
  showFps: boolean;
  /** Orange outline around live zombies (off by default: it breaks the horror look). */
  outlines: boolean;
}

export interface QualityProfile {
  name: Quality;
  /** Output pixels per CSS pixel (canvas size). */
  pixelRatio: number;
  /** Internal render size relative to the output; the temporal (or EASU) upscaler fills the gap. */
  renderScale: number;
  shadowMapSize: number;
  shadowDistance: number;
  /** Cached shadow map of the whole static campus (0 = none). */
  farShadowSize: number;
  /** Temporal anti-aliasing + upscaling; otherwise FXAA + edge-adaptive upscaling. */
  taa: boolean;
  sharpen: number;
  /** Ambient occlusion slices × steps per side (0 = off; baked sky visibility still applies). */
  aoSlices: number;
  aoSteps: number;
  /** Ray-marched light shaft steps (0 = analytic fog only). */
  volSteps: number;
  bloom: boolean;
  /** Tree / prop level-of-detail distance (the camera sees further, see Engine). */
  viewDistance: number;
  maxZombies: number;
  treeDensity: number;
  characterShadowDistance: number;
  animLodNear: number;
  /** March steps of the screen-space reflections on polished and wet floors (0 = off). */
  ssrSteps: number;
  dynamicLights: number;
  /** World material detail: 0 = flat glass / single-sample roads, 1 = interior-mapped windows, 2 = + furniture, full detail. */
  materialDetail?: number;
}

const DPR = window.devicePixelRatio || 1;
/** Output ratio `out` (capped by the display), internal size `inner` CSS-relative pixels per CSS pixel. */
const res = (out: number, inner: number): { pixelRatio: number; renderScale: number } => {
  const pixelRatio = Math.min(DPR, out);
  return { pixelRatio, renderScale: Math.min(1, inner / pixelRatio) };
};

export const QUALITY: Record<Quality, QualityProfile> = {
  low: { name: 'low', ...res(1.25, 0.75), shadowMapSize: 1024, shadowDistance: 40, farShadowSize: 1024, taa: false, sharpen: 0, aoSlices: 0, aoSteps: 0, volSteps: 0, ssrSteps: 0, bloom: true, viewDistance: 260, maxZombies: 35, treeDensity: 0.5, characterShadowDistance: 0, animLodNear: 15, dynamicLights: 2, materialDetail: 0 },
  medium: { name: 'medium', ...res(1.25, 0.9), shadowMapSize: 2048, shadowDistance: 50, farShadowSize: 2048, taa: true, sharpen: 0.7, aoSlices: 1, aoSteps: 4, volSteps: 8, ssrSteps: 16, bloom: true, viewDistance: 380, maxZombies: 50, treeDensity: 0.8, characterShadowDistance: 18, animLodNear: 25, dynamicLights: 4, materialDetail: 1 },
  high: { name: 'high', ...res(1.5, Math.max(1, Math.min(DPR, 1.5) * 0.8)), shadowMapSize: 3072, shadowDistance: 60, farShadowSize: 4096, taa: true, sharpen: 0.7, aoSlices: 2, aoSteps: 4, volSteps: 12, ssrSteps: 26, bloom: true, viewDistance: 500, maxZombies: 70, treeDensity: 1, characterShadowDistance: 30, animLodNear: 35, dynamicLights: 6, materialDetail: 2 },
  ultra: { name: 'ultra', ...res(2, Math.max(1, Math.min(DPR, 2) * 0.85)), shadowMapSize: 4096, shadowDistance: 75, farShadowSize: 4096, taa: true, sharpen: 0.6, aoSlices: 3, aoSteps: 5, volSteps: 16, ssrSteps: 36, bloom: true, viewDistance: 650, maxZombies: 90, treeDensity: 1, characterShadowDistance: 45, animLodNear: 50, dynamicLights: 8, materialDetail: 2 },
};

const DEFAULTS: Settings = {
  quality: 'high',
  sensitivity: 1,
  invertY: false,
  fov: 62,
  masterVolume: 0.8,
  musicVolume: 0.5,
  sfxVolume: 0.9,
  npcVoices: true,
  hints: true,
  showFps: false,
  outlines: false,
};

const KEY = 'pesident-evil.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = { ...DEFAULTS, ...JSON.parse(raw) } as Settings;
      // saves from before the automatic choice hold the old default, High, whether the player wanted it or not
      const old = s.autoQuality === undefined && s.quality === 'high' && !navigator.webdriver;
      if (!old && s.quality !== s.autoQuality && s.quality in QUALITY) { s.autoQuality = null; return s; } // the player's own choice
      s.quality = s.autoQuality = detectQuality().quality;
      return s;
    }
  } catch {
    /* storage unavailable */
  }
  const quality = detectQuality().quality;
  return { ...DEFAULTS, quality, autoQuality: quality };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

const HS_KEY = 'pesident-evil.highscore.v1';
export interface HighScore { wave: number; kills: number; points: number }

export function loadHighScore(): HighScore | null {
  try {
    const raw = localStorage.getItem(HS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveHighScore(h: HighScore): void {
  try {
    localStorage.setItem(HS_KEY, JSON.stringify(h));
  } catch {
    /* ignore */
  }
}
