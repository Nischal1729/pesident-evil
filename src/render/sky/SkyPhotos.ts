import * as THREE from 'three';

/**
 * Photographed skies (Poly Haven "puresky", CC0; prepared by tools/assets/sky.mjs): the upper hemisphere of an
 * equirectangular picture with the sun disc tamed, its bright side in the middle, average radiance 1.
 * Two neighbouring stages are cross-faded; only the pictures in use and the next one are kept on the GPU.
 */
export interface SkyStage {
  t: number;
  img: string;
  /** what the bright side of the picture is turned to; mirrored pictures don't look like the same sky twice */
  follow: 'sun' | 'moon'; mirror: 1 | -1;
  /** radiance multiplier: exposure and tint */
  gain: [number, number, number];
  saturation: number;
  /** >1 deepens the picture (day for night) */
  contrast: number;
}

export const STAGES: SkyStage[] = [
  { t: 0, img: 'day', follow: 'sun', mirror: 1, gain: [0.92, 0.93, 0.95], saturation: 1.1, contrast: 1.05 },
  { t: 0.15, img: 'golden', follow: 'sun', mirror: 1, gain: [0.62, 0.58, 0.55], saturation: 1.05, contrast: 1.05 },
  { t: 0.3, img: 'sunset', follow: 'sun', mirror: 1, gain: [0.33, 0.285, 0.29], saturation: 1.25, contrast: 1.25 },
  { t: 0.6, img: 'dusk', follow: 'sun', mirror: 1, gain: [0.075, 0.08, 0.11], saturation: 1.1, contrast: 1.1 },
  { t: 0.8, img: 'day', follow: 'moon', mirror: -1, gain: [0.0145, 0.02, 0.035], saturation: 0.55, contrast: 1.7 },
  { t: 1.1, img: 'day', follow: 'moon', mirror: -1, gain: [0.0135, 0.019, 0.034], saturation: 0.55, contrast: 1.7 },
  { t: 1.25, img: 'dusk', follow: 'sun', mirror: -1, gain: [0.055, 0.085, 0.13], saturation: 0.8, contrast: 1.1 },
  { t: 1.4, img: 'dawn', follow: 'sun', mirror: -1, gain: [0.2, 0.18, 0.21], saturation: 1.1, contrast: 1.1 },
  { t: 1.5, img: 'dawn', follow: 'sun', mirror: -1, gain: [0.5, 0.45, 0.42], saturation: 1.1, contrast: 1.05 },
];

export const LOOK_STAGE: Record<string, SkyStage> = {
  morning: { t: 0, img: 'morning', follow: 'sun', mirror: 1, gain: [0.74, 0.72, 0.68], saturation: 1.05, contrast: 1.1 },
};

const blank = new THREE.DataTexture(new Uint8Array([176, 180, 186, 255]), 1, 1); // ≈ average radiance until a picture arrives
blank.needsUpdate = true;

export class SkyPhotos {
  readonly uniforms = {
    uSkyA: { value: blank as THREE.Texture }, uSkyB: { value: blank as THREE.Texture }, uSkyS: { value: blank as THREE.Texture },
    /** azimuth of the bright side, mirror ±1, saturation, contrast */
    uSkyAp: { value: new THREE.Vector4(0, 1, 1, 1) }, uSkyBp: { value: new THREE.Vector4(0, 1, 1, 1) },
    uSkyAg: { value: new THREE.Vector4() }, uSkyBg: { value: new THREE.Vector4() }, // gain, weight
  };
  private readonly loaded = new Map<string, THREE.Texture | null>();
  /** Counts finished pictures, so the reflection map can be refreshed. */
  version = 0;

  constructor(private width: number) { this.need(STAGES[0].img); this.need(STAGES[1].img); }

  /** Resolves when the pictures asked for so far are ready. */
  private pending: Promise<unknown>[] = [];
  get ready(): Promise<unknown> { return Promise.all(this.pending); }

  private need(name: string): THREE.Texture | null {
    const have = this.loaded.get(name);
    if (have !== undefined) return have;
    this.loaded.set(name, null);
    const job = (async () => {
      const blob = await (await fetch(`${import.meta.env.BASE_URL}textures/sky/${name}.webp`)).blob();
      const opt: ImageBitmapOptions = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
      if (this.width < 4096) { opt.resizeWidth = this.width; opt.resizeHeight = this.width / 4; opt.resizeQuality = 'high'; }
      const tex = new THREE.Texture(await createImageBitmap(blob, opt) as unknown as HTMLImageElement);
      tex.flipY = false; // already flipped by the decoder
      tex.wrapS = THREE.RepeatWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.needsUpdate = true;
      this.loaded.set(name, tex);
      this.version++;
    })().catch((e) => { console.warn('[sky]', name, e); });
    this.pending.push(job);
    return null;
  }

  /** Chooses and weights the pictures for time t (or shows the picture of a fixed look). */
  update(t: number, sun: THREE.Vector3, moon: THREE.Vector3, storm: number, look: string | null = null): void {
    let i = 0;
    while (i < STAGES.length - 2 && t > STAGES[i + 1].t) i++;
    const L = look ? LOOK_STAGE[look] : null;
    const a = L ?? STAGES[i], b = L ?? STAGES[i + 1], next = STAGES[Math.min(i + 2, STAGES.length - 1)];
    const x = L ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))), f = x * x * (3 - 2 * x), U = this.uniforms;
    const ta = this.need(a.img), tb = this.need(b.img), ts = storm > 0 ? this.need('storm') : null;
    this.need(next.img);
    U.uSkyA.value = ta ?? tb ?? blank; U.uSkyB.value = tb ?? ta ?? blank; U.uSkyS.value = ts ?? blank;
    const set = (s: SkyStage, p: THREE.Vector4, g: THREE.Vector4, w: number) => {
      const d = s.follow === 'sun' ? sun : moon;
      p.set(Math.atan2(d.x, -d.z), s.mirror, s.saturation, s.contrast);
      g.set(s.gain[0], s.gain[1], s.gain[2], w);
    };
    set(a, U.uSkyAp.value, U.uSkyAg.value, 1 - f); set(b, U.uSkyBp.value, U.uSkyBg.value, f);
    for (const [name, tex] of this.loaded) {
      if (!tex || name === a.img || name === b.img || name === next.img || (name === 'storm' && storm > 0)) continue;
      (tex.image as ImageBitmap).close?.();
      tex.dispose();
      this.loaded.delete(name);
    }
  }
}
