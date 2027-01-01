import { Vector3 } from 'three';
import type { World } from '../sim/World';
import { ENCORE_VOICES } from '../sim/campaign/encore';
import { SCRIPT, SPEAKERS, type Speaker } from '../sim/campaign/script';
import type { LineOptions, Treat } from './voices';
import { mouth } from './voices';

/** Who says a line through what, and from where. Everything not listed follows the speaker: radio people on the radio, the rest in person. */
const RADIO: Partial<Record<Speaker, Treat>> = { meera: 'radio', nasreen: 'phone', hegde: 'phone', kamath: 'phone', basavaraj: 'walkie', news: 'tv', pa: 'horn', invigilator: 'hall', proctor: 'proctor' };
/** before the transmitter is back she talks through a walkie-talkie from a drawer */
const WALKIE = new Set(['c2_dark', 'c2_plan', 'c2_can1', 'c2_can2', 'c2_loud']);
/** Irfan on the walkie-talkie they left him */
const TOWER = new Set(['ir_crowd', 'ir_crowd2', 'ir_big', 'ir_scream', 'ir_small']);
/** Mr. Hegde reading the prize list over the Opera House's loudspeakers */
const READ = new Set(['op_n1', 'op_n2', 'op_n3', 'op_n4', 'op_n5', 'op_n6', 'op_a1']);
const _s = new Vector3();
/** somebody behind a locked door */
const DOOR = new Set(['bus_hello', 'bus_door', 'leela_hi', 'shanta_hi', 'zoya_hi', 'kiran_hi']);
/** radio people who are in the room after all */
const HERE = new Set(['op_b4', 'yes_nasreen', 'yes_hegde', 'booth_who', 'booth_show', 'booth_back', 'yes_meera', 'end_sent', 'c4_kamath', 'bus_free', 'bus_batt', 'bus_got', 'c5_parts', 'c5_alive', 'c5_near', 'c5_block', 'c5_short', 'c5_wait', 'c5_in', 'c5_go', 'end_bus']);

export function lineOptions(world: World, id: string): LineOptions {
  const who = SCRIPT[id]?.who;
  if (!who) return {};
  const scene = world.shared.scene;
  const film = !!scene && !scene.live;
  if (READ.has(id)) return { treat: 'hall' };
  const seat = ENCORE_VOICES[id];
  if (seat) return { treat: 'hall', follow: () => { _s.set(seat[0], seat[1] + 1.55, seat[2]); return _s; } };
  if (who === 'infected') {
    // the nearest one standing about
    const p = world.player?.pos;
    let best = null, bd = 14;
    if (p) for (const z of world.zombies) if (z.alive && z.dormant) { const d = z.pos.distanceTo(p); if (d < bd) { bd = d; best = z; } }
    const z = best;
    return { treat: 'mutter', follow: z ? () => mouth(z.pos) : undefined };
  }
  if (WALKIE.has(id) || TOWER.has(id)) return { treat: 'walkie' };
  if (DOOR.has(id)) return { treat: 'door', follow: person(world, who) };
  const over = RADIO[who];
  if (over && !HERE.has(id)) {
    if (who !== 'proctor') return { treat: over };
    return { treat: 'proctor', follow: film ? undefined : proctor(world) };
  }
  return film ? { treat: 'film' } : { treat: 'dry', follow: person(world, who) };
}

function person(world: World, who: Speaker): LineOptions['follow'] {
  const name = SPEAKERS[who].name.replace(/ \(.*/, '');
  const s = world.survivors.find((q) => q.kind === 'npc' && q.active && (q.name === name || q.name.startsWith(name)));
  return s ? () => mouth(s.pos, s.downed ? 0.5 : 1.55) : undefined;
}

function proctor(world: World): LineOptions['follow'] {
  const z = world.zombies.find((q) => q.type === 'proctor' && q.alive);
  return z ? () => mouth(z.pos, 2) : undefined;
}
