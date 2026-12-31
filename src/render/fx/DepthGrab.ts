import * as THREE from 'three';

interface RtProps { __webglFramebuffer?: WebGLFramebuffer | WebGLFramebuffer[] }

/**
 * Copies the depth buffer of whatever target is being drawn into a texture, once per frame and only on frames where an
 * effect asks for it (from onBeforeRender, i.e. after the opaque scene). Soft particles and the effect lights read it.
 * A depth blit of the main buffer costs well under 0.1 ms.
 */
export class DepthGrab {
  readonly info = new THREE.Vector4(1, 1, 0.1, 1000);
  texture: THREE.DepthTexture | null = null;
  /** false when the source has no depth to copy (the effects fall back to their floor heights) */
  ok = false;
  private rt: THREE.WebGLRenderTarget | null = null;
  private fresh = false;
  private failed = false;

  /** Call once per frame before rendering. */
  invalidate(): void { this.fresh = false; }

  grab(renderer: THREE.WebGLRenderer, camera: THREE.Camera): boolean {
    if (this.fresh) return this.ok;
    this.fresh = true;
    this.ok = false;
    const src = renderer.getRenderTarget();
    if (this.failed || !src || !src.depthBuffer || src.samples > 0) return false;
    const w = src.width, h = src.height;
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      const d = new THREE.DepthTexture(w, h);
      // a depth blit needs identical formats on both sides
      if (src.depthTexture) { d.format = src.depthTexture.format; d.type = src.depthTexture.type; }
      d.name = 'fx-depth';
      this.rt = new THREE.WebGLRenderTarget(w, h, { depthTexture: d, depthBuffer: true, stencilBuffer: src.stencilBuffer, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
      this.texture = d;
      renderer.initRenderTarget(this.rt);
      renderer.setRenderTarget(src);
    }
    const props = renderer.properties as unknown as { get(o: object): RtProps };
    const from = props.get(src).__webglFramebuffer as WebGLFramebuffer | undefined;
    const to = props.get(this.rt).__webglFramebuffer as WebGLFramebuffer | undefined;
    if (!from || !to) return false;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // three believes the source is still bound: make that true again
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, from);
    const cam = camera as THREE.PerspectiveCamera;
    this.info.set(1 / w, 1 / h, cam.near, cam.far);
    this.ok = true;
    return true;
  }

  /** Give up on depth copies for good (debug / unsupported drivers). */
  disable(): void { this.failed = true; this.ok = false; }

  dispose(): void { this.rt?.dispose(); this.rt = null; this.texture = null; }
}
