import type * as THREE from 'three';
import { LOOSE } from './loose';
import { TOPPLE } from './topple';

/**
 * Things on the campus that react to being shot, filled in while the world is built (the same on every machine, so a
 * co-op host and its clients agree on them) and used by sim/tricks.ts and render/TrickView.ts.
 */
export interface GasBottle {
  /** the same on every machine whatever the quality settings: made from the position */
  key: string;
  /** middle of the bottle */
  x: number; y: number; z: number;
  /** where it is drawn */
  m: THREE.Matrix4;
  /** its collision (StaticCollision.cyls index), -1 when it only lies about */
  cyl: number;
}
export interface ParkedCar { key: string; x: number; z: number; y: number; yaw: number; /** half width and length */ hw: number; hl: number; h: number }

export const GAS: GasBottle[] = [];
export const CARS: ParkedCar[] = [];
/** parked autos, for the one whose stereo is on (audio/radio.ts) */
export const AUTOS: { x: number; y: number; z: number }[] = [];
/** the cylinder's model (dressing/kit.ts fills it in with the first one put down) */
export const GAS_MODEL: { parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] } = { parts: [] };
export function clearHot(): void { GAS.length = 0; CARS.length = 0; AUTOS.length = 0; LOOSE.length = 0; TOPPLE.length = 0; GAS_MODEL.parts = []; }
export const hotKey = (x: number, z: number): string => `${Math.round(x * 5)}_${Math.round(z * 5)}`;
