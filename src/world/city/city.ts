import * as THREE from 'three';
import type { WorldKit } from '../kit';
import { buildFarHouses, houses } from './farHouses';
import { buildCityGround, CITY } from './ground';
import { buildNearHouses, isNear } from './nearHouses';
import { buildPocket, CitySigns } from './pocket';
import type { TreeSpecies } from '../trees';

const SPECIES: TreeSpecies[] = ['rain', 'gulmohar', 'copperpod', 'neem', 'ashoka', 'palm'];

/**
 * Bengaluru around the campus: seen from the gates, the upper floors and the air, never entered beyond the two street
 * pockets (pocket.ts). Real streets and houses from OpenStreetMap with the gaps filled (tools/city/build.mjs). Built at
 * final height, so applyTerrain passes over the group; everything the player cannot reach has no collision.
 */
export function buildCity(kit: WorldKit): THREE.Group {
  const group = new THREE.Group();
  group.name = 'city'; group.userData.noTerrain = true;
  buildCityGround(group, kit);
  const all = houses();
  const signs = new CitySigns();
  buildNearHouses(group, kit, signs, all.filter(isNear));
  for (const o of buildPocket(kit, signs)) group.add(o);
  signs.finish(group);
  buildFarHouses(group, all.filter((h) => !isNear(h)));
  return group;
}
/** Street trees, groves and scrub of the neighbourhood: species, x, z, scale. */
export function cityTrees(): [TreeSpecies, number, number, number][] {
  const t = CITY.trees, out: [TreeSpecies, number, number, number][] = [];
  for (let i = 0; i < t.length; i += 4) out.push([SPECIES[t[i + 2]], t[i], t[i + 1], t[i + 3] / 100]);
  return out;
}
