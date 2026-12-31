import type * as THREE from 'three';

/**
 * Workbench looks. Every weapon GLB carries its upgrade parts as hidden-by-default nodes whose names start with `mk2`
 * (tier 2 and up: `mk2`, `mk2_mag`) or `mk3` (tier 3: `mk3`, `mk3_slide`, `mk3_mag`; the last two hang under the moving
 * part they belong to). Tier 3 shows both sets.
 */
export function setWeaponTier<T extends THREE.Object3D>(weapon: T, tier: number): T {
  weapon.traverse((o) => {
    if (o.name.startsWith('mk2')) o.visible = tier >= 2;
    else if (o.name.startsWith('mk3')) o.visible = tier >= 3;
  });
  return weapon;
}
