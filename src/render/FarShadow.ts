import * as THREE from 'three';
import { frame } from './frame';
import { target } from './post/pass';
import type { StaticScene } from './StaticScene';

/**
 * One shadow map of the whole static campus and its surroundings, drawn from the sun or moon. The per-frame map only
 * covers the action (~60 m); this one gives every distant building and tree its shadow, and shades the haze. It is
 * redrawn when the light has moved, a slice of the meshes per frame into a back buffer, so no frame pays for it.
 */
const SLICES = 6;
const R = 460; // half extent around the campus centre, metres
const CX = 65, CZ = -60;

export class FarShadow {
  private maps: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  private cam = new THREE.OrthographicCamera(-R, R, R, -R, 1, 2400);
  private dir = new THREE.Vector3(0, 0, 0);
  private slice = -1;
  private groups: THREE.Mesh[][] = [];
  private matrix = new THREE.Matrix4();
  private readonly bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  constructor(private renderer: THREE.WebGLRenderer, private world: StaticScene, size: number) {
    const mk = () => {
      const t = target(size, size, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, name: 'farShadow' });
      const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
      d.compareFunction = THREE.LessEqualCompare;
      d.minFilter = d.magFilter = THREE.LinearFilter;
      t.depthTexture = d;
      return t;
    };
    this.maps = [mk(), mk()];
    const cost = (m: THREE.Mesh) => 400 + (m.geometry.drawRange.count === Infinity ? (m.geometry.index ?? m.geometry.attributes.position).count : m.geometry.drawRange.count) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1) / 3;
    const load = new Array<number>(SLICES).fill(0);
    for (let i = 0; i < SLICES; i++) this.groups.push([]);
    for (const m of [...world.outer].sort((a, b) => cost(b) - cost(a))) {
      const k = load.indexOf(Math.min(...load));
      this.groups[k].push(m); load[k] += cost(m);
    }
  }

  /** `dir`: direction to the light. `now`: finish in this frame (first use, time jumps). */
  update(dir: THREE.Vector3): void {
    const f = frame.farShadow;
    const jump = f.on === 0 || this.dir.dot(dir) < 0.995;
    if (this.slice < 0) {
      if (!jump && this.dir.dot(dir) > 0.999992) return; // ~0.23°
      this.dir.copy(dir);
      this.aim(dir);
      this.slice = 0;
    }
    const n = jump ? SLICES : 1;
    const { renderer: r, world: w } = this;
    const prev = r.getRenderTarget(), auto = r.autoClear;
    r.autoClear = false;
    r.setRenderTarget(this.maps[1]);
    if (this.slice === 0) r.clear(false, true, false);
    for (let k = 0; k < n && this.slice < SLICES; k++, this.slice++) {
      for (const m of w.outer) m.visible = false;
      for (const m of w.inner) m.visible = false;
      for (const m of this.groups[this.slice]) m.visible = true;
      r.render(w.scene, this.cam);
    }
    r.setRenderTarget(prev);
    r.autoClear = auto;
    if (this.slice >= SLICES) {
      this.slice = -1;
      this.maps.reverse();
      f.tex = this.maps[0].depthTexture;
      f.matrix.copy(this.matrix);
      f.on = 1;
    }
  }

  private aim(dir: THREE.Vector3): void {
    const c = this.cam;
    c.position.set(CX, 0, CZ).addScaledVector(dir, 1200);
    c.up.set(0, 1, 0);
    c.lookAt(CX, 0, CZ);
    // low sun: the ground is seen edge-on, so a flatter box wastes fewer texels
    const h = Math.min(R, R * dir.y + 70);
    c.top = h; c.bottom = -h; c.left = -R; c.right = R;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.matrix.multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
}
