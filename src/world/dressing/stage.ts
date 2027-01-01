import type * as THREE from 'three';
import type { StaticCollision } from '../../sim/Collision';
import { distToSegment, pointInPoly } from '../geom';
import { AREAS, ORR, ROADS, type V2, southFloorY } from '../layout';
import { liftY } from '../terrain';
import type { Lights } from '../vehicleParts';
import { inTheWay } from './clear';
import { CLOTH, type PutOpts, type SetDresser } from './kit';
import { warmLight } from './warm';

/** Places a vehicle through Props.ts (LOD, collision, overlap checks). False when there is no room. */
export type PlaceVehicle = (name: string, x: number, z: number, yaw: number, o?: { color?: THREE.ColorRepresentation; roll?: number; pitch?: number; force?: boolean; margin?: number; y?: number; steer?: number; lid?: number; flat?: number; lights?: Lights }) => boolean;

const PAINTED = new Set(['backpack', 'duffel', 'trolley', 'helmet', 'slippers', 'shoe', 'clothes', 'mat_roll', 'blankets']);
const HELMET = [0x17181b, 0xb01c1c, 0xe8e8e4, 0x1f3f8f, 0x7d8288];

/** A local frame: put things relative to a spot. +z is the spot's front. */
export interface Frame { put(name: string, lx: number, lz: number, yaw?: number, o?: PutOpts): void; at(lx: number, lz: number): V2; yaw: number }

/** SetDresser plus the vocabulary the zones are written in. Outdoor floors (y undefined) sit on road, paving or lawn. */
export class Stage {
  /** vehicles that found no room (dev log) */
  noRoom: string[] = [];
  constructor(readonly d: SetDresser, private place: PlaceVehicle, readonly col: StaticCollision) {}
  veh: PlaceVehicle = (name, x, z, yaw, o) => {
    const long = name.startsWith('bus') ? 5.6 : name === 'auto' ? 1.3 : 2.1;
    const free = o?.force || [-1, -0.5, 0, 0.5, 1].every((f) => !inTheWay(x + Math.sin(yaw) * long * f, liftY(x, z), z + Math.cos(yaw) * long * f, name.startsWith('bus') ? 1.3 : 0.9));
    const ok = free && this.place(name, x, z, yaw, o); if (!ok) this.noRoom.push(`${name}@${x.toFixed(1)},${z.toFixed(1)}`); return ok; };
  R = (): number => this.d.R();
  pick = <T>(a: readonly T[]): T => a[Math.floor(this.R() * a.length)];
  span = (a: number, b: number): number => a + (b - a) * this.R();
  turn = (): number => this.R() * Math.PI * 2;

  /** Height of the drawn ground above the authored y = 0 outdoors. */
  ground(x: number, z: number): number {
    const t = (x - ORR.origin[0]) * ORR.dir[0] + (z - ORR.origin[1]) * ORR.dir[1];
    const dx = x - ORR.origin[0] - ORR.dir[0] * t, dz = z - ORR.origin[1] - ORR.dir[1] * t;
    if (Math.hypot(dx, dz) < ORR.serviceOffset + ORR.serviceWidth / 2) return 0.062;
    for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) if (distToSegment(x, z, r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1]) < r.width / 2) return 0.062;
    for (const a of AREAS) if (a.kind === 'lawn' && pointInPoly(x, z, a.poly)) return 0.04;
    return 0.05 + southFloorY(x, z);
  }

  put(name: string, x: number, z: number, yaw = 0, o: PutOpts = {}): void {
    if (o.color === undefined && PAINTED.has(name)) o = { ...o, color: this.pick(name === 'helmet' ? HELMET : CLOTH) };
    this.d.put(name, x, z, yaw, o.y === undefined ? { ...o, y: this.ground(x, z) } : o);
  }
  decal(key: Parameters<SetDresser['decal']>[0], x: number, z: number, yaw: number, sx: number, sz: number, o: Parameters<SetDresser['decal']>[6] = {}): void {
    this.d.decal(key, x, z, yaw, sx, sz, o.y === undefined ? { ...o, y: this.ground(x, z) } : o);
  }

  frame(x: number, z: number, yaw: number, y?: number): Frame {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (lx: number, lz: number): V2 => [x + lx * c + lz * s, z - lx * s + lz * c];
    return { at, yaw, put: (n, lx, lz, ly = 0, o = {}) => { const [px, pz] = at(lx, lz); this.put(n, px, pz, yaw + ly, { y, ...o }); } };
  }

  /** n random pieces in a disc; dropped things land close to each other, so the radius is drawn towards the middle. */
  scatter(names: readonly string[], x: number, z: number, r: number, n: number, o: PutOpts = {}): void {
    for (let i = 0; i < n; i++) {
      const a = this.turn(), q = r * this.R() ** 0.7;
      const px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, name = this.pick(names), yaw = this.turn(), y = o.y ?? this.ground(px, pz), up = Math.max(0, liftY(px, pz, y)), g = this.col.groundAt(px, pz, up + y + 0.32) - up;
      if (o.y !== undefined && o.y > 0.5 && g < y - 0.2) continue; // over a stairwell or past the edge of a floor
      this.put(name, px, pz, yaw, g > y + 0.03 ? { ...o, y: g } : o); // on the footpath, not in it
    }
  }
  /** Bamboo pole of a banner. */
  pole(x: number, z: number, h: number, y?: number): void { this.put('bamboo', x, z, 0, { y, scale: h, solid: false }); this.col.addCircle(x, z, 0.06, h, 'wood', 'prop', y ?? 0); }
  /** What people drop when they run. */
  belongings(x: number, z: number, r: number, n: number, y?: number): void {
    this.scatter(['backpack', 'slippers', 'shoe', 'books', 'clothes', 'bottle', 'papers_b', 'backpack', 'helmet', 'slippers', 'cans'], x, z, r, n, { y });
  }
  cans(x: number, z: number, r: number, n: number, y?: number): void {
    this.scatter(['cans', 'cans', 'can', 'carton', 'carton_open'], x, z, r, n, { y });
  }
  papers(x: number, z: number, r: number, n: number, y?: number): void {
    this.scatter(['papers_a', 'papers_b', 'papers_a', 'newspaper', 'books'], x, z, r, n, { y });
  }
  /** A body with its stain. */
  body(kind: 'sheet' | 'blanket' | 'bag', x: number, z: number, yaw: number, y?: number, stain = 0.75): void {
    if (stain > 0) this.decal(this.R() < 0.5 ? 'blood_pool' : 'blood_splat0', x + this.span(-0.2, 0.2), z + this.span(-0.2, 0.2), this.turn(), this.span(1.1, 1.7), this.span(1.0, 1.5), { y, alpha: stain });
    this.put(`body_${kind}`, x, z, yaw, { y, shadow: 0.7 });
  }
  /** Something was dragged along these points. */
  trail(pts: V2[], w = 0.7, y?: number, alpha = 0.8, steps = false): void {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), yaw = Math.atan2(-dz, dx);
      const n = Math.max(1, Math.round(len / 1.9)), l = len / n;
      for (let k = 0; k < n; k++) {
        const f = (k + 0.5) / n;
        this.decal(steps ? 'blood_steps' : 'blood_drag', ax + dx * f, az + dz * f, yaw, l * 1.14, w, { y, alpha: alpha * this.span(0.8, 1) });
      }
    }
  }
  /** Chairs left where they fell. */
  fallenChairs(name: string, x: number, z: number, r: number, n: number, y?: number, o: PutOpts = {}): void {
    for (let i = 0; i < n; i++) {
      const a = this.turn(), q = r * Math.sqrt(this.R()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, k = this.R();
      const fy = y ?? this.ground(px, pz);
      if (k < 0.45) this.put(name, px, pz, this.turn(), { ...o, y: fy + 0.22, pitch: -Math.PI / 2 - 0.12, shadow: false });
      else if (k < 0.8) this.put(name, px, pz, this.turn(), { ...o, y: fy + 0.215, roll: Math.PI / 2, shadow: false });
      else this.put(name, px, pz, this.turn(), { ...o, y: fy });
    }
  }
  /** Candles on the floor or a table, with their glow. */
  candles(x: number, z: number, y: number, floorY = y): void {
    this.put('candles', x, z, this.turn(), { y });
    this.d.decal('glow', x, z, 0, 2.0, 2.0, { y: floorY, alpha: 0.3, color: 0xffa24d });
    warmLight(x, y + 0.4, z, 2.6, 4.5, 0xff9a48, 1);
  }
  /** A lamp somebody left burning outdoors: seen from afar after dark, it leads from one yard to the next. */
  beacon(x: number, z: number, y = 0): void {
    if (y < 0.3) { this.put('crate', x, z, this.turn(), { y }); y += 0.31; }
    this.put('lantern', x, z, this.turn(), { y, scale: 1.2 });
    warmLight(x, y + 0.3, z, 11, 10, 0xffae62, 0.25);
  }
  lantern(x: number, z: number, y: number, floorY = y): void {
    this.put('lantern', x, z, this.turn(), { y });
    this.d.decal('glow', x, z, 0, 2.6, 2.6, { y: floorY, alpha: 0.25, color: 0xffb060 });
    warmLight(x, y + 0.34, z, 5, 6.5, 0xffae62, 0.35);
  }
}
