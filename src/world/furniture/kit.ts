import * as THREE from 'three';
import type { Kit, KitItem } from '../dressing/kit';
import { getMaterialDetail } from '../materials';
import { furnitureMaterial } from './material';
import { Model } from './mesh';
import { MODELS } from './models';

/**
 * The furniture kit: models built in code (models.ts) under one material, offered to the set dresser like the kits that come
 * from files. Models are made when first asked for; `name~a~b` passes sizes, so `class_bench~2.34` is its own model.
 * `far` is the same thing of few triangles; the dresser shows it beyond a dozen metres (always at the lowest quality).
 */
class Shelf extends Map<string, KitItem> {
  constructor(private kit: () => Kit) { super(); }
  override get(key: string): KitItem | undefined {
    const have = super.get(key); if (have) return have;
    const [name, ...a] = key.split('~'), f = MODELS[name]; if (!f) return undefined;
    const args = a.map(Number), make = (lod: 0 | 1): [THREE.BufferGeometry, boolean] => { const m = new Model(lod); f(m, args); return [m.finish(), m.hung]; }, [near, hung] = make(0), [far] = make(1);
    const it: KitItem = { name: key, hung, kit: this.kit(), parts: [{ geo: near, kind: 'atlas' }], far: [{ geo: far, kind: 'atlas' }], movers: [], lamps: [], box: near.boundingBox!.clone(), tris: near.index!.count / 3 };
    this.set(key, it);
    return it;
  }
}
/** One model as plain geometry, for sets that are instanced elsewhere (planters on the Quad, the halls' seats): use with furnitureMaterial(). Named models come as the far version at Low. */
export function furnitureGeometry(f: string | ((m: Model) => void), lod: 0 | 1 = 0): THREE.BufferGeometry {
  const m = new Model(typeof f === 'string' && getMaterialDetail() === 0 ? 1 : lod); if (typeof f === 'string') { const [n, ...a] = f.split('~'); MODELS[n](m, a.map(Number)); } else f(m);
  return m.finish();
}
let kit: Kit | null = null;
export function furnitureKit(): Kit {
  if (kit) return kit;
  const mat = furnitureMaterial(), k: Kit = { name: 'furn', items: new Map(), mat, plain: mat, farMat: furnitureMaterial(false) };
  k.items = new Shelf(() => k);
  return (kit = k);
}
