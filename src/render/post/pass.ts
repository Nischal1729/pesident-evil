import * as THREE from 'three';
import { FS_VERT } from './shaders';

/** Full-screen passes: one shared triangle, one scene, no per-pass allocations. */
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const tri = new THREE.Mesh(geo);
tri.frustumCulled = false;
tri.matrixAutoUpdate = false;
const stage = new THREE.Scene();
stage.matrixAutoUpdate = false;
stage.matrixWorldAutoUpdate = false;
stage.add(tri);

export type U = Record<string, THREE.IUniform>;

export class Pass<T extends U = U> {
  mat: THREE.ShaderMaterial;
  constructor(name: string, frag: string, public u: T, defines: Record<string, string | number> = {}, blending: THREE.Blending = THREE.NoBlending) {
    this.mat = new THREE.ShaderMaterial({
      name, glslVersion: THREE.GLSL3, vertexShader: FS_VERT, fragmentShader: frag, uniforms: u, defines,
      // three draws NormalBlending without any blending unless the material is transparent (the eye's exposure jumped every frame)
      depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending, toneMapped: false, fog: false,
    });
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, clear = false): void {
    r.setRenderTarget(target);
    if (clear) r.clear();
    this.draw(r);
  }
  /** Draw into whatever target is bound. */
  draw(r: THREE.WebGLRenderer): void {
    tri.material = this.mat;
    r.render(stage, cam);
  }
  /** Start compiling without waiting (KHR_parallel_shader_compile). */
  compile(r: THREE.WebGLRenderer): Promise<unknown> {
    const m = new THREE.Mesh(geo, this.mat);
    m.frustumCulled = false;
    return r.compileAsync(m, cam);
  }
  dispose(): void { this.mat.dispose(); }
}

export const u = <V>(value: V): THREE.IUniform<V> => ({ value });

export function target(w: number, h: number, o: Partial<THREE.RenderTargetOptions> & { name?: string } = {}): THREE.WebGLRenderTarget {
  const t = new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o,
  });
  if (o.name) t.texture.name = o.name;
  return t;
}
