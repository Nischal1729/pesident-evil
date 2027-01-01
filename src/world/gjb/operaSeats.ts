import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { GJB_OPERA as O } from '../layout';
import { OC, shade, type HallAt } from './operaKit';

/**
 * The Opera House's seats (seat maker's film 0:46, 1:06–1:46): high blue backs with a rounded top, flat pleats and the orange
 * crest, tipped-up seats, pads of pale wood on the side panels. Local frame: front towards +z, floor at 0.
 */
const PITCH = 0.56;

/** A bent sheet: rows of [z, y, half width], facing +z (`side` 1) or −z. */
function sheet(g: GeoBuffer, rows: [number, number, number][], side: number, bulge: number, tint: (i: number) => THREE.Color, n = 4): void {
  const ids = rows.map(([z, y, w], i) => {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], dy = b[1] - a[1], dz = b[0] - a[0], l = Math.hypot(dy, dz) || 1;
    return Array.from({ length: n + 1 }, (_, k) => { const f = (k / n) * 2 - 1, q = 1 - Math.pow(Math.abs(f), 3); return g.vert(f * w, y + (i === rows.length - 1 ? 0.028 * (1 - f * f) : 0), z + side * bulge * q * (i === rows.length - 1 ? 0.4 : 1), f * 0.55 * side * side, ((-dz / l) * side), (dy / l) * side, f * w, y, tint(i)); });
  });
  for (let i = 1; i < ids.length; i++) for (let k = 0; k < n; k++) { const a = ids[i - 1][k], b = ids[i - 1][k + 1], c = ids[i][k + 1], d = ids[i][k]; side > 0 ? g.quad(a, b, c, d) : g.quad(b, a, d, c); }
}

/** Colours of a hall's seats: cloth or leather, its light and dark parts, the back shell from below to its top, arm pads, crest. */
export interface SeatLook { seat: THREE.Color; lt: THREE.Color; dk: THREE.Color; shell: (k: number) => THREE.Color; arm: THREE.Color; crest: THREE.Color; /** rim of the crest */ rim?: THREE.Color }
const BLUE: SeatLook = { seat: OC.seat, lt: OC.seatLt, dk: OC.seatDk, shell: (k) => shade(OC.seat, 0.72 + 0.3 * k), arm: OC.arm, crest: OC.crest };

function nearSeat(L: SeatLook): THREE.BufferGeometry {
  const g = new GeoBuffer({ color: true }), S = L.seat, D = shade(L.seat, 0.62);
  // back: pleats every 9 cm, a smooth head part, the top rolled over
  const front: [number, number, number][] = [[-0.05, 0.4, 0.235], [-0.07, 0.49, 0.24], [-0.072, 0.5, 0.24], [-0.09, 0.59, 0.243], [-0.092, 0.6, 0.243], [-0.108, 0.69, 0.245], [-0.11, 0.7, 0.245], [-0.126, 0.79, 0.245], [-0.128, 0.8, 0.245], [-0.145, 0.92, 0.243], [-0.16, 0.99, 0.225], [-0.185, 1.03, 0.19]];
  sheet(g, front, 1, 0.045, (i) => (i === 2 || i === 4 || i === 6 || i === 8 ? D : i > 8 ? L.lt : S), 6);
  sheet(g, [[-0.12, 0.38, 0.235], [-0.17, 0.7, 0.245], [-0.215, 0.95, 0.24], [-0.185, 1.03, 0.19]], -1, 0.03, (i) => L.shell(i / 3), 4);
  // edges between the two sheets
  for (const sg of [1, -1]) { const a: [number, number, number][] = [[-0.05, 0.4, 0.235], [-0.108, 0.69, 0.245], [-0.145, 0.92, 0.243], [-0.185, 1.03, 0.19]], b: [number, number, number][] = [[-0.12, 0.38, 0.235], [-0.17, 0.7, 0.245], [-0.215, 0.95, 0.24], [-0.186, 1.03, 0.19]]; for (let i = 1; i < 4; i++) { const id = [a[i - 1], b[i - 1], b[i], a[i]].map(([z, y, w]) => g.vert(w * sg, y, z, sg, 0.1, 0, 0, y, L.dk)); sg > 0 ? g.quad(id[0], id[1], id[2], id[3]) : g.quad(id[3], id[2], id[1], id[0]); } }
  // the crest
  { const r = 0.024, c = [0, 0.925, -0.0945], id = [g.vert(c[0], c[1], c[2], 0, 0.15, 1, 0, 0, L.crest)]; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI * 2; id.push(g.vert(Math.cos(a) * r, c[1] + Math.sin(a) * r * 1.15, c[2] - Math.sin(a) * r * 0.16, 0, 0.15, 1, 0, 0, L.rim ?? (k % 2 ? L.crest : shade(L.crest, 0.7)))); } for (let k = 1; k <= 8; k++) g.tri(id[0], id[k], id[k + 1]); }
  // the seat tipped up: blue pad towards the back, its dark tray towards the stage
  sheet(g, [[0.09, 0.3, 0.225], [0.17, 0.4, 0.228], [0.2, 0.52, 0.228], [0.175, 0.575, 0.222], [0.1, 0.57, 0.22]], 1, 0.02, (i) => (i > 1 ? S : L.dk), 4);
  sheet(g, [[0.06, 0.32, 0.222], [0.06, 0.45, 0.225], [0.1, 0.57, 0.22]], -1, 0.01, () => S, 3);
  for (const sg of [1, -1]) { const id = ([[0.09, 0.3], [0.06, 0.45], [0.1, 0.57], [0.175, 0.575], [0.2, 0.52], [0.17, 0.4]] as [number, number][]).map(([z, y]) => g.vert(0.224 * sg, y, z, sg, 0, 0, z, y, L.dk)); for (let k = 1; k < 5; k++) sg > 0 ? g.tri(id[0], id[k], id[k + 1]) : g.tri(id[0], id[k + 1], id[k]); }
  // one side panel with its pad and foot (the neighbour brings the other)
  g.box(-PITCH / 2, 0.46, 0.03, 0.034, 0.32, 0.3, 0, L.dk, 1, true); g.box(-PITCH / 2, 0.16, -0.01, 0.045, 0.32, 0.09, 0, OC.black, 1, true); g.box(-PITCH / 2, 0.012, 0.02, 0.06, 0.024, 0.26, 0, OC.black, 1, true);
  g.box(-PITCH / 2, 0.635, 0.05, 0.062, 0.034, 0.38, 0, L.arm, 1); g.box(-PITCH / 2, 0.632, 0.25, 0.05, 0.026, 0.04, 0, L.arm, 1);
  return g.toGeometry();
}
/** The same from afar: sits inside the detailed one, so both may be drawn at once. */
function farSeat(L: SeatLook): THREE.BufferGeometry {
  const g = new GeoBuffer({ color: true }), B: [number, number, number][] = [[-0.075, 0.42, 0.225], [-0.125, 0.78, 0.235], [-0.165, 0.975, 0.205]];
  sheet(g, B, 1, 0.01, (i) => (i > 1 ? L.lt : L.seat), 1); sheet(g, B.map(([z, y, w]) => [z - 0.03, y, w]), -1, 0, (i) => L.shell(i / 2), 1);
  sheet(g, [[0.1, 0.33, 0.21], [0.172, 0.5, 0.21], [0.11, 0.55, 0.205]], 1, 0, (i) => (i ? L.seat : L.dk), 1); sheet(g, [[0.075, 0.33, 0.21], [0.1, 0.54, 0.205]], -1, 0, () => L.seat, 1);
  g.box(-PITCH / 2, 0.63, 0.05, 0.05, 0.024, 0.34, 0, L.arm, 1, true); g.box(-PITCH / 2, 0.31, 0.02, 0.026, 0.6, 0.22, 0, L.dk, 1, true);
  return g.toGeometry();
}

export interface Seat { s: number; t: number; h: number }
const NEAR = 240, R = 11;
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
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }); // (leather-like cloth: a broad dull sheen)
  const at = seats.map(({ s, t, h }) => { return new THREE.Vector3(hall.cx + hall.turn * s, hall.floor + h, hall.edge + hall.turn * t); });
  const far = new THREE.InstancedMesh(farSeat(look), mat, at.length), near = new THREE.InstancedMesh(nearSeat(look), mat, NEAR), m = new THREE.Matrix4().makeRotationY(hall.turn > 0 ? Math.PI : 0); // (the model looks towards +z)
  at.forEach((p, i) => far.setMatrixAt(i, m.setPosition(p)));
  far.computeBoundingSphere(); far.computeBoundingBox(); far.name = `${name}:seats`; near.name = `${name}:seats:near decal`; near.count = 0; near.frustumCulled = false; near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const q of [far, near]) { q.receiveShadow = true; q.castShadow = false; } // (receives: else the sun shines on them through the roof)
  const f = new SeatField(at, near, far, m); f.name = `${name}:seatfield`; return f;
}
export const SEAT_PITCH = PITCH;
