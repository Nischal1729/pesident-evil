import * as THREE from 'three';
import FITS from '../../../tools/characters/facemap.json';

/**
 * Skin of a face at the resolution of a close-up (public/models/characters/face_<id>.webp, tools/characters/facemap.py): colour and hair above, normal,
 * roughness and the share it takes over from the body's atlas below. Fetched when somebody with this face comes near or plays in a scene; the
 * ones nobody has looked at for longest leave the memory again.
 */
export class FaceMap {
  /** how many stay in memory (11 MB each) */
  static keep = 7;
  private static folds: THREE.Texture | null = null;
  private static all: FaceMap[] = [];
  private static empty: THREE.DataTexture | null = null;
  /** folds of the skin that every face can show (face_lines.webp): with an expression, with age */
  static lines(url: string): THREE.Texture {
    if (!FaceMap.folds) {
      const t = (FaceMap.folds = new THREE.Texture());
      void fetch(url).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); const q = await texture(await r.blob()); t.copy(q); t.needsUpdate = true; }).catch((e) => console.warn('[characters] no folds', e));
    }
    return FaceMap.folds;
  }
  readonly uniforms: { uFaceMap: { value: THREE.Texture }; uFaceFit: { value: THREE.Vector4 }; uFaceOn: { value: number } };
  private state: 'none' | 'coming' | 'here' = 'none';
  private tries = 0;
  private seen = 0;

  constructor(private url: string, id: string) {
    const f = (FITS as unknown as Record<string, [number, number, number, number]>)[id];
    FaceMap.empty ??= new THREE.DataTexture(new Uint8Array(4), 1, 1);
    FaceMap.empty.needsUpdate = true;
    this.uniforms = { uFaceMap: { value: FaceMap.empty }, uFaceFit: { value: new THREE.Vector4(...(f ?? [0, -1, 0, -1])) }, uFaceOn: { value: 0 } };
    if (!f) this.tries = 9;
    FaceMap.all.push(this);
  }

  /** Somebody with this face is near: every frame. */
  want(dt: number): void {
    this.seen = performance.now();
    if (this.state === 'here') { const u = this.uniforms.uFaceOn; if (u.value < 1) u.value = Math.min(1, u.value + Math.max(dt, 0.004) * 4); return; }
    if (this.state === 'none' && this.tries < 3) void this.load();
  }

  private async load(): Promise<void> {
    this.state = 'coming'; this.tries++;
    try {
      const r = await fetch(this.url);
      if (!r.ok) throw new Error(String(r.status));
      const t = await texture(await r.blob());
      this.uniforms.uFaceMap.value = t;
      this.uniforms.uFaceOn.value = performance.now() - this.seen > 500 ? 1 : 0;
      this.state = 'here'; this.tries = 0;
      const here = FaceMap.all.filter((m) => m.state === 'here').sort((a, b) => a.seen - b.seen), now = performance.now();
      for (const m of here.slice(0, Math.max(0, here.length - FaceMap.keep))) if (now - m.seen > 5000) m.drop();
    } catch (e) { console.warn(`[characters] no face map ${this.url}`, e); this.state = 'none'; }
  }

  private drop(): void { this.uniforms.uFaceMap.value.dispose(); this.uniforms.uFaceMap.value = FaceMap.empty!; this.uniforms.uFaceOn.value = 0; this.state = 'none'; }
}

/** (the fourth channel is a value like the others, not how much of the picture is there) */
async function texture(b: Blob): Promise<THREE.Texture> {
  const t = new THREE.Texture(await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) as unknown as HTMLImageElement);
  t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}
