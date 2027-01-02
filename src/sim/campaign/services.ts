import * as THREE from 'three';
import type { Look, Survivor, Zombie } from '../actors';
import { AMMO_PRICE, HEAL, MAX_PERKS, MOLOTOV_MAX, PERK_IDS, PERKS, slotDef, SQUAD_KIT, TIER_COST, VEST } from '../progress';
import { CAN } from '../tricks';
import type { V3 } from '../shared';
import { GRENADE, WEAPONS, type WeaponId } from '../weapons';
import type { World } from '../World';
import type { Ctx } from './run';

const tell = (w: World, p: Survivor, text: string, kind: 'info' | 'warn' | 'good' = 'warn') => w.events.emit('message', { text, kind, to: p.id });

export interface Spot { pos: V3; yaw: number }

/** Upgrade the weapon in hand for scrap. */
export function workbench(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'workbench', ...at, label: 'Workbench: upgrade the weapon in your hands (scrap)', hold: 1.1, r: 2.2 }, (p) => {
    const s = p.slot;
    if (s.tier >= 3) { tell(w, p, `${slotDef(s).name} can't get any better`, 'info'); return false; }
    const kiran = w.shared.rescued.includes('kiran');
    const cost = Math.max(1, Math.round(TIER_COST[s.tier] * (kiran ? 0.6 : 1)));
    if (p.scrap < cost) { tell(w, p, `Needs ${cost} scrap (you have ${p.scrap}). Search the campus, hunt the special ones`); return false; }
    p.scrap -= cost;
    s.tier++;
    const d = slotDef(s);
    s.mag = d.mag; s.reserve = d.reserve;
    w.events.emit('upgrade', { playerId: p.id, weapon: s.id, tier: s.tier });
    tell(w, p, `Upgraded: ${d.name}`, 'good');
    return true;
  });
}

export function perkCounter(c: Ctx, perk: (typeof PERK_IDS)[number], at: Spot): void {
  const w = c.w, d = PERKS[perk];
  const half = w.shared.rescued.includes('shanthamma');
  w.addThing({ id: `perk_${perk}`, prop: `perk_${perk}`, ...at, label: `${d.name}: ${d.text}`, cost: Math.round(d.cost * (half ? 0.5 : 1)), hold: 0.8, r: 2 }, (p) => {
    if (p.perks.includes(perk)) { tell(w, p, 'You already had one of those', 'info'); return false; }
    if (p.perks.length >= MAX_PERKS) { tell(w, p, `You're full: ${MAX_PERKS} is the limit`); return false; }
    p.perks.push(perk);
    if (perk === 'dosa') { p.maxHealth = 150; p.health = 150; }
    w.events.emit('perk', { playerId: p.id, perk });
    tell(w, p, `${d.name}. ${d.text}`, 'good');
    return true;
  });
}

export function ammoBox(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'ammo_box', ...at, label: 'Refill the gun in your hands', hold: 0.4 }, (p) => {
    const s = p.slot, d = slotDef(s);
    if (d.kind !== 'gun') { tell(w, p, 'Take the gun you want to refill in hand', 'info'); return false; }
    if (s.reserve >= d.reserve) { tell(w, p, 'Already full', 'info'); return false; }
    const cost = Math.max(20, Math.round(AMMO_PRICE[s.id] * 0.7 * (1 - s.reserve / d.reserve)));
    if ((w.points.get(p.id) ?? 0) < cost) { tell(w, p, `Costs ${cost} points`); return false; }
    w.addPoints(p, -cost, '');
    s.reserve = d.reserve;
    w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'crate' });
    return true;
  });
}

export function medPoint(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'medkit', ...at, label: 'Patch up and take a medkit', cost: 200, hold: 1 }, (p) => {
    if (p.health >= p.maxHealth && p.heals >= HEAL.max) { tell(w, p, 'You have all you can carry', 'info'); return false; }
    p.health = p.maxHealth;
    p.heals = Math.min(HEAL.max, p.heals + 1);
    w.events.emit('heal', { playerId: p.id, position: p.pos.clone() });
    return true;
  });
}

/** A security vest off the rail. */
export function vestRail(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'vest_rail', ...at, label: 'Security vest: takes half of every blow until it is worn through', cost: VEST.cost, hold: 1, r: 2 }, (p) => {
    if (p.vest >= VEST.max * 0.9) { tell(w, p, 'Yours is still good', 'info'); return false; }
    p.vest = VEST.max;
    w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'vest' });
    tell(w, p, 'It smells of naphthalene and duty.', 'good');
    return true;
  });
}

/** What the squad carries follows the level bought (flag `kit`). */
export function kitSquad(c: Ctx): void {
  for (const s of c.w.survivors) if (s.kind === 'npc' && !s.civil) { const q = s.weapons[0], d = slotDef(q); q.tier = Math.max(q.tier, 1 + (c.flags.kit ?? 0)); if (slotDef(q) !== d) q.mag = slotDef(q).mag; }
}
/** The security lockers: points buy the squad better weapons, twice. */
export function squadLocker(c: Ctx, id: string, at: Spot): void {
  const w = c.w, LABEL = 'Security lockers: better guns for the squad';
  if (!w.survivors.some((s) => s.kind === 'npc' && !s.civil)) return; // co-op has no squad
  const n = () => c.flags.kit ?? 0;
  w.addThing({ id, prop: 'squad_locker', ...at, label: n() < SQUAD_KIT.length ? LABEL : '', state: n() < SQUAD_KIT.length ? 'ready' : 'done', cost: SQUAD_KIT[n()] ?? 0, hold: 1, r: 2 }, (p, t) => {
    if (n() >= SQUAD_KIT.length) return false;
    c.flags.kit = n() + 1;
    kitSquad(c);
    w.events.emit('upgrade', { playerId: p.id, weapon: 'rifle', tier: c.flags.kit + 1 });
    tell(w, p, c.flags.kit === 1 ? 'The squad helps itself. Manjunath signs for everything.' : 'The good lockers. Even the padlock was upgraded.', 'good');
    if (n() >= SQUAD_KIT.length) { t.state = 'done'; t.label = ''; }
    t.cost = SQUAD_KIT[n()] ?? 0;
    return true;
  });
}

export function armoury(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'supply_drop', ...at, label: "Zoya's crate: grenades and bottles", cost: 150, hold: 0.6 }, (p) => {
    if (p.grenades >= GRENADE.max && p.molotovs >= MOLOTOV_MAX) { tell(w, p, 'Your pockets are full', 'info'); return false; }
    p.grenades = GRENADE.max;
    p.molotovs = MOLOTOV_MAX;
    w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'grenades' });
    return true;
  });
}

/**
 * Something that burns, laid where they have to come through. Points light it: `spots` are x, y, z and radius. It can be
 * lit again after `cool` seconds, for a third more each time. Returns a function that clears it away.
 */
export function fireTrap(c: Ctx, id: string, at: Spot, label: string, cost: number, spots: [number, number, number, number][], cool = 24): () => void {
  const w = c.w;
  let price = cost;
  w.addThing({ id, prop: 'fuel_can', ...at, label, cost, hold: 0.5, r: 2, glow: true }, (p, t) => {
    t.state = 'busy'; t.label = '';
    for (const [x, y, z, r] of spots) w.hazards.add('fire', x, y, z, r, 10, p.id);
    const at0 = new THREE.Vector3(spots[0][0], spots[0][1], spots[0][2]);
    w.noise(at0, 22, 1);
    w.events.emit('special', { id: 0, type: 'walker', act: 'molotov', position: at0 });
    price = Math.round(price * 1.34 / 50) * 50;
    c.spawn((function* () {
      yield cool;
      if (w.shared.things[id] !== t) return;
      t.state = 'ready'; t.label = label; t.cost = price;
      w.touch();
    })());
    return true;
  });
  return () => w.removeThing(id);
}

const BOX: [WeaponId, number][] = [['revolver', 18], ['lmg', 12], ['crossbow', 14], ['arcgun', 9], ['rifle', 14], ['shotgun', 13], ['smg', 13]];
/** Points for a random weapon; the cupboard rattles for a moment first. */
export function lostFound(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'lost_found', ...at, label: 'Lost & Found: something, for', cost: 950, hold: 0, r: 2.2 }, (p, t) => {
    t.state = 'busy';
    c.spawn((function* () {
      yield 2.4;
      const pool = BOX.filter(([k]) => !p.has(k));
      let r = w.rand() * pool.reduce((a, b) => a + b[1], 0), got: WeaponId = 'revolver';
      for (const [k, n] of pool) { r -= n; if (r <= 0) { got = k; break; } }
      if (p.alive) { w.giveWeapon(p, got); tell(w, p, `Somebody lost a ${WEAPONS[got].name}`, 'good'); }
      t.state = 'done';
      w.touch();
      yield 2;
      t.state = 'ready';
      w.touch();
    })());
    return true;
  });
}

/** An open carton of the stuff: free, as advertised. */
export function canCrate(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'can_crate', ...at, label: 'Take cans of Smriti Plus (do not drink)', hold: 0.5, r: 1.8, glow: true }, (p, t) => {
    if (p.cans >= CAN.max) { tell(w, p, 'Four cans is all your pockets hold', 'info'); return false; }
    p.cans = CAN.max;
    if (!p.grenades && !p.molotovs) p.throwKind = 'can';
    w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'can' });
    tell(w, p, 'Four cans. They are thirsty: throw one and they crowd round it (B swaps, G throws)', 'good');
    t.state = 'done'; t.label = ''; t.glow = false;
    // the stall never runs dry for long
    c.spawn((function* () { yield 75; t.state = 'ready'; t.label = 'Take cans of Smriti Plus (do not drink)'; t.glow = true; w.touch(); })());
    return true;
  });
}

/** A riot unit's crate, good for one visit: guns full, grenades and medkits for the whole team. */
export function riotCrate(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.removeThing(id);
  w.addThing({ id, prop: 'supply_drop', pos: at.pos, yaw: at.yaw, label: 'Open the riot unit\'s crate', hold: 1.5, glow: true, r: 2.2 }, () => {
    for (const p of w.players) { p.grenades = Math.max(p.grenades, 3); p.heals = Math.max(p.heals, 2); for (const q of p.weapons) { const d = slotDef(q); if (d.kind === 'gun') { q.reserve = d.reserve; q.mag = d.mag; } } }
    w.events.emit('message', { text: 'Guns full, grenades and medkits for everyone', kind: 'good' });
    w.removeThing(id);
    return true;
  });
}

/** Search spots: desks, lockers, bikes. What they hold depends a little on what the searcher lacks. */
export function searchSpot(c: Ctx, id: string, at: Spot, what = 'Search'): void {
  const w = c.w;
  w.addThing({ id, prop: null, ...at, label: what, hold: 0.9, r: 1.6, glow: true }, (p, t) => {
    const r = w.rand();
    if (p.heals === 0 && p.health < p.maxHealth * 0.6 && r < 0.45) give('heal');
    else if (r < 0.3) give('scrap');
    else if (r < 0.52) give('ammo');
    else if (r < 0.68) give('heal');
    else if (r < 0.8) give('grenade');
    else if (r < 0.88) give('molotov');
    else if (r < 0.96) give('can');
    else give('points');
    t.state = 'done'; t.label = ''; t.glow = false;
    function give(k: string): void {
      if (k === 'scrap') { const n = 1 + Math.floor(w.rand() * 3); for (const q of w.players) q.scrap += n; tell(w, p, `+${n} scrap`, 'good'); w.events.emit('pickup', { playerId: p.id, kind: 'scrap', item: 'search' }); }
      else if (k === 'heal') { if (p.heals < HEAL.max) { p.heals++; tell(w, p, 'Tulsi leaves (H to use)', 'good'); w.events.emit('pickup', { playerId: p.id, kind: 'health', item: 'search' }); } else give('scrap'); }
      else if (k === 'grenade') { if (p.grenades < GRENADE.max) { p.grenades++; tell(w, p, 'A grenade', 'good'); w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'grenades' }); } else give('ammo'); }
      else if (k === 'molotov') { if (p.molotovs < MOLOTOV_MAX) { p.molotovs++; tell(w, p, 'A Molotov (B swaps throwables)', 'good'); w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'grenades' }); } else give('scrap'); }
      else if (k === 'can') { if (p.cans < CAN.max) { p.cans = Math.min(CAN.max, p.cans + 2); tell(w, p, 'Two cans of Smriti Plus: throw one, they will all want it (B swaps)', 'good'); w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'can' }); } else give('scrap'); }
      else if (k === 'points') { w.addPoints(p, 150, 'Loose change'); }
      else { for (const s of p.weapons) { const d = slotDef(s); if (d.kind === 'gun') s.reserve = Math.min(d.reserve, s.reserve + Math.ceil(d.mag * 1.2)); } tell(w, p, 'Ammunition', 'good'); w.events.emit('pickup', { playerId: p.id, kind: 'ammo', item: 'search' }); }
    }
    return true;
  });
}

/** Roof sirens: every hunter within earshot goes to look at it, the Proctor leaves. */
export function siren(c: Ctx, id: string, at: Spot): void {
  const w = c.w;
  w.addThing({ id, prop: 'siren', ...at, label: 'Set off the siren (they all go and look)', hold: 0.8, r: 2.2 }, (_p, t) => {
    t.state = 'busy';
    c.spawn((function* () {
      w.boss.driveOff();
      w.tricks.add('siren', t.pos[0], t.pos[1], t.pos[2], 75, 20);
      yield 20;
      t.state = 'off';
      w.touch();
      yield 120;
      t.state = 'ready';
      w.touch();
    })());
    return true;
  });
}

export interface Rescue { id: 'leela' | 'shanthamma' | 'zoya' | 'kiran'; name: string; voice: 'male' | 'female'; look: Look; service: string }
export const RESCUES: Rescue[] = [
  { id: 'leela', name: 'Sister Leela', voice: 'female', look: { body: 'female', skin: '#a36a45', hair: '#0e0c0b', shirt: '#e8e6e0', pants: '#e8e6e0', shoes: '#f2f2f2', seed: 71, marks: { age: 0.25, bindi: true } }, service: 'a med point in the lounge' },
  { id: 'shanthamma', name: 'Shanthamma', voice: 'female', look: { body: 'female', skin: '#8d5a3b', hair: '#2a1d14', shirt: '#7a1f2b', pants: '#5b3a8c', shoes: '#6b4a2e', seed: 72, marks: { age: 0.6, bindi: true } }, service: 'the food counters at half price' },
  { id: 'zoya', name: 'Zoya (NCC)', voice: 'female', look: { body: 'female', skin: '#c68e62', hair: '#161210', shirt: '#4c5a35', pants: '#4c5a35', shoes: '#111111', seed: 73 }, service: 'grenades and Molotovs in the lounge' },
  { id: 'kiran', name: 'Kiran (robotics)', voice: 'male', look: { body: 'male', skin: '#8d5a3b', hair: '#161210', shirt: '#e2701f', pants: '#2b3a55', shoes: '#f2f2f2', seed: 74 }, service: 'cheaper weapon upgrades' },
];

/** Someone behind a barricade: break it down, fight off what the noise brings, and they make their own way to the lounge. */
export function* rescue(c: Ctx, r: Rescue, at: Spot, onSafe: () => void): Generator<any, any, unknown> {
  const w = c.w, id = `rescue_${r.id}`;
  let opened = false;
  w.addThing({ id, prop: 'door_barricade', ...at, label: `Someone is knocking: clear the barricade`, hold: 3, r: 2.4, w: 2.2 }, () => { opened = true; return true; });
  // they call out when somebody comes near
  // (not into the noise of a fight; Kiran only notices when the door is open)
  const hi = `${r.id === 'shanthamma' ? 'shanta' : r.id}_hi`;
  yield () => opened || (r.id !== 'kiran' && !!c.near(at.pos, 8) && c.hunters() < 4);
  if (r.id !== 'kiran') c.say(hi);
  yield () => opened;
  if (r.id === 'kiran') c.say(hi);
  c.setState(id, 'done');
  w.shared.things[id].label = '';
  const c3 = new THREE.Vector3(...at.pos);
  const inX = -Math.sin(at.yaw), inZ = -Math.cos(at.yaw);
  const who = w.addCivil(r.name, r.voice, r.look, [at.pos[0] + inX * 1.2, at.pos[1], at.pos[2] + inZ * 1.2], at.yaw);
  w.noise(c3, 40);
  const before = new Set(w.zombies), came = w.director.horde(Math.round((6 + w.heat * 1.5) * (0.6 + 0.4 * w.players.length)), c3), t0 = w.time;
  // (only those this noise brought count: somewhere on the campus somebody is always hunting; and it is over at some time, whoever still wants to come)
  let mine: Zombie[] = [];
  while (came.left > 0 && w.time < t0 + 75) { yield 0.5; mine = w.zombies.filter((z) => !before.has(z) && !z.dormant); }
  came.left = 0;
  const near = (r: number): number => w.zombies.reduce((k, z) => k + (z.alive && !z.dormant && Math.hypot(z.pos.x - c3.x, z.pos.z - c3.z) < r && Math.abs(z.pos.y - c3.y) < 5 ? 1 : 0), 0);
  yield () => (mine.filter((z) => z.alive && !z.dormant && w.zombies.includes(z)).length < 3 && near(14) < 3) || (w.time > t0 + 75 && near(12) === 0);
  c.say(`${r.id === 'shanthamma' ? 'shanta' : r.id}_ok`);
  w.shared.rescued.push(r.id);
  for (const p of w.players) w.addPoints(p, 500, 'Rescue');
  c.tip(`${r.name} is safe: ${r.service}`);
  w.touch();
  onSafe();
  // off to the lounge once nobody is looking
  yield () => !c.near(at.pos, 26, 30);
  w.removeSurvivor(who.id);
  w.events.emit('civil', { id: who.id, gone: true, name: r.name, look: r.look, voice: r.voice });
}
