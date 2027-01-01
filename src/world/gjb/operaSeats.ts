import * as THREE from 'three';
import { furnitureGeometry } from '../furniture/kit';
import { furnitureMaterial } from '../furniture/material';
import { hallSeat } from '../furniture/things';
import { GJB_OPERA as O } from '../layout';
import { OC, shade, type HallAt } from './operaKit';

/**
 * The Opera House's seats (seat maker's film 0:46, 1:06–1:46): high blue backs with a rounded top, flat pleats and the orange
 * crest, tipped-up seats, pads of pale wood on the side panels. Local frame: front towards +z, floor at 0.
 */
const PITCH = 0.56;

/** Colours of a hall's seats: cloth or leather, its light and dark parts, the back shell from below to its top, arm pads, crest. */
export interface SeatLook { seat: THREE.Color; lt: THREE.Color; dk: THREE.Color; shell: (k: number) => THREE.Color; arm: THREE.Color; crest: THREE.Color; /** rim of the crest */ rim?: THREE.Color }
const BLUE: SeatLook = { seat: OC.seat, lt: OC.seatLt, dk: OC.seatDk, shell: (k) => shade(OC.seat, 0.72 + 0.3 * k), arm: OC.arm, crest: OC.crest };

const hex = (c: THREE.Color): string => `#${c.getHexString()}`;
/** Near and far seat from the furniture kit (furniture/things.ts): the far one sits inside the detailed one, so both may be drawn at once. */
const seatGeometry = (L: SeatLook, lod: 0 | 1): THREE.BufferGeometry => furnitureGeometry((m) => hallSeat(m, [L.seat, L.lt, L.dk, L.shell(0.5), L.arm, L.crest].map(hex), PITCH), lod);

export interface Seat { s: number; t: number; h: number }
const NEAR = 150, R = 8.5;
/** All seats as one far model, the nearest ones again in detail on top of it; the choice follows the camera. */
class SeatField extends THREE.LOD {
  private last = new THREE.Vector3(1e9, 0, 0);
  constructor(private at: THREE.Vector3[], private near: THREE.InstancedMesh, far: THREE.Object3D, private m: THREE.Matrix4) { super(); this.addLevel(far, 0); this.add(near); }
  override update(camera: THREE.Camera): void {
    const e = camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14];
    if (Math.abs(x - this.last.x) + Math.abs(y - this.last.y) + Math.abs(z - this.last.z) < 0.9) return;
    this.last.set(x, y, z);
    const list: [number, THREE.Vector3][] = [];
    for (const p of this.at) { const d = (p.x - x) ** 2 + ((p.y + 0.8 - y) * 1.3) ** 2 + (p.z - z) ** 2; if (d < R * R) list.push([d, p]); }
    if (list.length > NEAR) { list.sort((a, b) => a[0] - b[0]); list.length = NEAR; }
    list.forEach(([, p], i) => this.near.setMatrixAt(i, this.m.setPosition(p)));
    this.near.count = list.length; this.near.visible = list.length > 0; this.near.instanceMatrix.needsUpdate = true;
  }
}

export function seatField(seats: Seat[], look = BLUE, hall: HallAt = O, name = 'opera'): THREE.Object3D {
  const at = seats.map(({ s, t, h }) => { return new THREE.Vector3(hall.cx + hall.turn * s, hall.floor + h, hall.edge + hall.turn * t); });
  const far = new THREE.InstancedMesh(seatGeometry(look, 1), furnitureMaterial(false), at.length), near = new THREE.InstancedMesh(seatGeometry(look, 0), furnitureMaterial(), NEAR), m = new THREE.Matrix4().makeRotationY(hall.turn > 0 ? Math.PI : 0); // (the model looks towards +z)
  at.forEach((p, i) => far.setMatrixAt(i, m.setPosition(p)));
  far.computeBoundingSphere(); far.computeBoundingBox(); far.name = `${name}:seats`; near.name = `${name}:seats:near decal`; near.count = 0; near.frustumCulled = false; near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const q of [far, near]) { q.receiveShadow = true; q.castShadow = false; } // (receives: else the sun shines on them through the roof)
  const f = new SeatField(at, near, far, m); f.name = `${name}:seatfield`; return f;
}
export const SEAT_PITCH = PITCH;
