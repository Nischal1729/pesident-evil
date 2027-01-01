import * as THREE from 'three';
import type { Assets } from '../../core/Assets';
import type { QualityProfile } from '../../core/Settings';
import type { StaticCollision } from '../../sim/Collision';
import { furnitureKit } from '../furniture/kit';
import { FURNITURE } from './furniture';
import { loadKit, SetDresser, sharedMaterials, type Kit, type LabelKey } from './kit';
import { Stage, type PlaceVehicle } from './stage';
import { assessment } from './assessment';
import { audi } from './audi';
import { gym } from './gym';
import { inMeet, inP52, MEET, pesu52, ROOM as P52 } from './p52';
import { FOOD, foodHall, inFood } from './foodhall';
import { HOSTEL_HALL, hostelRooms, MESS } from './hostelRooms';
import { inHostelHall, inMess } from '../hostelRooms';
import { CANTEEN, canteenRoom } from './canteen';
import { inCanteen } from '../canteen';
import { timberHall } from './timber';
import { gjbGround, gjbQuad, roadWalk, safeRoom, gjbHall } from './gjb';
import { beBlock, mrd, theatre } from './halls';
import { beTopFloor } from './beTop';
import { operaHouse } from './opera';
import { gateAndRoad, ringRoad } from './outside';
import { parking, south } from './south';

/**
 * The aftermath: everything a few thousand people dropped, crashed, barricaded and covered up. One module per part of
 * the campus, plain code with positions, no simulation. Called by buildProps before its instancers are built, so that
 * vehicles go through the same LOD and overlap checks as the rest.
 */
export async function dressCampus(assets: Assets, col: StaticCollision, quality: QualityProfile, veh: PlaceVehicle): Promise<THREE.Group | null> {
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('nodress')) { FURNITURE.length = 0; return null; } // nav comparison (tools/test/anchors.mjs)
  const [more, dress, room, mats] = await Promise.all([loadKit(assets, 'more'), loadKit(assets, 'dress'), loadKit(assets, 'room'), sharedMaterials(assets)]);
  const kits = [furnitureKit(), more, dress, room].filter((k): k is Kit => !!k);
  if (!kits.length) return null;
  const d = new SetDresser(kits, mats, col, quality);
  const s = new Stage(d, veh, col);
  for (const [zone, indoor] of ZONES) { d.R = d.reseed(); d.indoor = indoor; zone(s); }
  for (const f of FURNITURE.splice(0)) if ((d.room = inP52(f.x, f.y, f.z) ? P52 : inMeet(f.x, f.y, f.z) ? MEET : inFood(f.x, f.y, f.z) ? FOOD : inMess(f.x, f.y, f.z) ? MESS : inHostelHall(f.x, f.y, f.z) ? HOSTEL_HALL : inCanteen(f.x, f.y, f.z) ? CANTEEN : null, d.indoor = !f.station && d.room !== FOOD && d.room !== MESS && d.room !== CANTEEN), f.name[0] === '#') d.poster(f.name.slice(1) as LabelKey, f.x, f.y, f.z, f.yaw, 0.21, 0.297, { pitch: f.pitch });
  else d.put(f.name, f.x, f.z, f.yaw, { y: f.y, pitch: f.pitch, roll: f.roll, shadow: f.shadow, color: f.color, force: true, solid: false, big: !!f.station });
  d.room = null;
  const g = d.build();
  if (import.meta.env.DEV && s.noRoom.length) console.log('[dressing] no room:', s.noRoom.join(' '));
  console.log('[dressing]', JSON.stringify(g.userData.stats));
  return g;
}
const ZONES: [(s: Stage) => void, boolean][] = [[gateAndRoad, false], [ringRoad, false], [gjbGround, true], [gjbQuad, false], [safeRoom, true], [mrd, true], [theatre, false], [beBlock, true], [beTopFloor, true], [parking, true], [south, false], [assessment, true], [roadWalk, false], [gjbHall, true], [foodHall, true], [timberHall, true], [hostelRooms, true], [canteenRoom, true], [operaHouse, true], [audi, true], [pesu52, true], [gym, true]];
