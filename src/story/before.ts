import * as THREE from 'three';

/** Props that only the day brought: bags of sand, barricades, burnt and abandoned vehicles. */
const LATER = /^prop:(stackbags|sandbags|barricade|bus_burnt|car_burnt|car_open|cooler)$|^station:|^dressing$|^story$|^tricks$|^rides$/;

/** The campus as it was in the morning: everything the outbreak left behind is put out of sight, and comes back after the scene. */
export class Before {
  private off: THREE.Object3D[] = [];
  private stains: THREE.Mesh | null = null;
  constructor(private scene: THREE.Scene, private extra: () => (THREE.Object3D | null)[]) {}

  set(on: boolean): void {
    if (on === this.off.length > 0) return;
    if (!on) {
      for (const o of this.off) o.visible = true;
      this.off = []; this.stains?.geometry.setDrawRange(0, Infinity); this.stains = null; return;
    }
    const hide = (o: THREE.Object3D | null): void => { if (o?.visible) { o.visible = false; this.off.push(o); } };
    this.extra().forEach(hide);
    for (const c of this.scene.children) {
      if (LATER.test(c.name)) { hide(c); continue; }
      if (c.name === 'props') for (const q of c.children) if (LATER.test(q.name)) hide(q);
      if (c.name === 'campus') c.traverse((q) => { if (q.name === 'decal:stains') this.stains = q as THREE.Mesh; });
    }
    this.stains?.geometry.setDrawRange(0, this.stains.userData.clean as number);
  }
}
