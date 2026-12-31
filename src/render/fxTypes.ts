import type * as THREE from 'three';

/** The effects module as the rest of the game sees it; everything past the basics is optional. */
export interface FxLike {
  /** floor and wall heights for marks and pools (World.collision) */
  probe?: unknown;
  burst?(pos: THREE.Vector3, floorY?: number): void;
  muzzleFlash(pos: THREE.Vector3, dir: THREE.Vector3, weapon: string): void;
  tracer(from: THREE.Vector3, to: THREE.Vector3, strength?: number): void;
  impact(point: THREE.Vector3, normal: THREE.Vector3, surface: string): void;
  blood(point: THREE.Vector3, dir: THREE.Vector3, amount?: number, headshot?: boolean): void;
  bloodPool?(pos: THREE.Vector3, scale?: number): void;
  melee?(point: THREE.Vector3, dir: THREE.Vector3): void;
  gateHit?(point: THREE.Vector3): void;
  explosion?(pos: THREE.Vector3, floorY?: number): void;
  shellEject?(pos: THREE.Vector3, right: THREE.Vector3, weapon: string): void;
  gib?(point: THREE.Vector3, dir: THREE.Vector3): void;
  acidSpit?(from: THREE.Vector3, to: THREE.Vector3, dur: number): void;
  acidPool?(id: number, pos: THREE.Vector3, radius: number): void;
  gas?(id: number, pos: THREE.Vector3, radius: number): void;
  fire?(id: number, pos: THREE.Vector3, radius: number): void;
  clearArea?(id: number): void;
  arc?(points: THREE.Vector3[]): void;
  sparks?(point: THREE.Vector3, dir: THREE.Vector3): void;
  smokeColumn?(pos: THREE.Vector3, amount?: number): void;
  heal?(pos: THREE.Vector3): void;
  shockwave?(pos: THREE.Vector3, radius: number): void;
  molotov?(from: THREE.Vector3, to: THREE.Vector3, dur: number): void;
  update(dt: number): void;
  setNight?(n: number): void;
}
