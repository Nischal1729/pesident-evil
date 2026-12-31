import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Assets } from '../core/Assets';

/** What the infected drop, hand-sized: a steel ammunition tin and the first-aid case. (The toolbox is an objective prop.) */
export class DropProps {
  private tin: THREE.Mesh;
  private kit: THREE.Object3D | null = null;

  constructor() {
    const part = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number): THREE.BufferGeometry => {
      const q = (g.index ? g.toNonIndexed() : g).translate(x, y, z), n = q.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3), p = q.attributes.position;
      q.deleteAttribute('uv');
      for (let i = 0; i < n; i++) { const wear = 0.86 + 0.14 * Math.sin(p.getX(i) * 61 + p.getY(i) * 97 + p.getZ(i) * 43); a.set([k.r * wear, k.g * wear, k.b * wear], i * 3); }
      q.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return q;
    };
    const olive = '#5d6440', dark = '#26282a', P: THREE.BufferGeometry[] = [
      part(new RoundedBoxGeometry(0.28, 0.135, 0.15, 2, 0.008), olive, 0, 0.0675, 0),
      part(new RoundedBoxGeometry(0.292, 0.028, 0.16, 2, 0.007), olive, 0, 0.148, 0),
      part(new THREE.BoxGeometry(0.05, 0.07, 0.008), dark, 0, 0.115, -0.081), part(new THREE.BoxGeometry(0.05, 0.07, 0.008), dark, 0, 0.115, 0.081),
      part(new THREE.TorusGeometry(0.045, 0.0045, 6, 12, Math.PI), dark, 0, 0.16, 0),
      // stencilled band and three lines of small print on both long sides
      ...[-1, 1].flatMap((s) => [
        part(new THREE.BoxGeometry(0.2, 0.016, 0.002), '#c9a93a', 0, 0.034, s * 0.0755),
        ...[0, 1, 2].map((i) => part(new THREE.BoxGeometry(0.07 - i * 0.014, 0.008, 0.002), '#c8c4a4', s * -0.075, 0.1 - i * 0.017, s * 0.0755)),
      ]),
    ];
    this.tin = new THREE.Mesh(mergeGeometries(P)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 }));
    this.tin.castShadow = this.tin.receiveShadow = true;
  }

  async load(assets: Assets): Promise<void> {
    const g = await assets.gltf(`${import.meta.env.BASE_URL}models/props/medkit.glb`);
    if (!g) return;
    this.kit = g.scene.clone(true);
    this.kit.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  }

  make(kind: 'ammo' | 'health'): THREE.Object3D | null {
    return kind === 'ammo' ? this.tin.clone() : this.kit?.clone(true) ?? null;
  }
}
