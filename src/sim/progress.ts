import type { Survivor } from './actors';
import { WEAPONS, type WeaponDef, type WeaponId, type WeaponSlot } from './weapons';

// ------------------------------------------------------------------------------------------------ perks
export type PerkId = 'coffee' | 'dosa' | 'chai' | 'noodles' | 'bajji';
export interface PerkDef { id: PerkId; name: string; text: string; cost: number; color: string; short: string }
export const PERKS: Record<PerkId, PerkDef> = {
  coffee: { id: 'coffee', name: 'Filter Coffee', short: 'FC', text: 'Reload half again as fast', cost: 2000, color: '#a5673f' },
  dosa: { id: 'dosa', name: 'Masala Dosa', short: 'MD', text: '+50 health', cost: 2500, color: '#e2a93b' },
  chai: { id: 'chai', name: 'Cutting Chai', short: 'CC', text: 'More stamina, back sooner', cost: 1500, color: '#c96f2c' },
  noodles: { id: 'noodles', name: 'Midnight Noodles', short: 'MN', text: 'Revive twice as fast, heal sooner', cost: 1500, color: '#e0c23a' },
  bajji: { id: 'bajji', name: 'Mirchi Bajji', short: 'MB', text: 'Bat and shove hit twice as hard and burn', cost: 2000, color: '#4c9a3a' },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
export const MAX_PERKS = 3;

// ------------------------------------------------------------------------------------------------ weapon tiers
/** Scrap to reach tier 2 and tier 3 at the workbench. */
export const TIER_COST = [0, 6, 14];
const TIER = [{ dmg: 1, mag: 1, reload: 1, spread: 1 }, { dmg: 1.35, mag: 1.25, reload: 0.88, spread: 0.85 }, { dmg: 1.85, mag: 1.5, reload: 0.75, spread: 0.7 }];
const TIER_NAMES: Partial<Record<WeaponId, [string, string]>> = {
  pistol: ['Backlog Clearer', 'Distinction'], smg: ['Rush Hour', 'Silk Board Junction'], rifle: ['Republic Day', 'Param Vir'], shotgun: ['Door Policy', 'No Entry After 9'],
  bat: ['Barbed Willow', 'Last Over'], revolver: ['Chief Warden', 'Disciplinary Committee'], lmg: ['Drum Roll', 'Grand Finale'], crossbow: ['v2.0 (tested)', 'Best Project Award'], arcgun: ['Overclocked', 'Load Shedder'],
};
const cache = new Map<string, WeaponDef>();

/** The effective numbers of a weapon at an upgrade tier (1..3). */
export function defOf(id: WeaponId, tier = 1): WeaponDef {
  if (tier <= 1) return WEAPONS[id];
  const key = `${id}${tier}`;
  let d = cache.get(key);
  if (!d) {
    const b = WEAPONS[id], t = TIER[tier - 1];
    d = {
      ...b, name: TIER_NAMES[id]?.[tier - 2] ?? `${b.name} Mk ${tier}`, damage: b.damage * t.dmg, mag: b.mag > 1 ? Math.round(b.mag * t.mag) : b.mag,
      reserve: Math.round(b.reserve * t.mag), reload: b.reload * t.reload, spreadHip: b.spreadHip * t.spread, spreadAim: b.spreadAim * t.spread,
      penetration: b.penetration + (tier === 3 ? 1 : 0),
    };
    cache.set(key, d);
  }
  return d;
}
export const slotDef = (s: WeaponSlot): WeaponDef => defOf(s.id, s.tier);

/** Points to refill the weapon in your hands at an ammo crate. */
export const AMMO_PRICE: Record<WeaponId, number> = { pistol: 80, smg: 250, rifle: 350, shotgun: 250, bat: 0, revolver: 300, lmg: 600, crossbow: 300, arcgun: 700 };

// ------------------------------------------------------------------------------------------------ stamina
/** The part of a reload (0..1) in which a second press of R seats the magazine at once: narrower on the heavier guns. */
const RELOAD_ZONE: Partial<Record<WeaponId, [number, number]>> = { pistol: [0.5, 0.67], smg: [0.44, 0.59], rifle: [0.52, 0.66], revolver: [0.58, 0.73], lmg: [0.64, 0.75], crossbow: [0.4, 0.56], arcgun: [0.46, 0.6] };
export const reloadZone = (id: WeaponId): [number, number] => RELOAD_ZONE[id] ?? [0.5, 0.64];

export const STAMINA = { max: 100, sprint: 11, dodge: 26, shove: 14, regen: 24, delay: 0.7 };
export const DODGE = { dur: 0.5, speed: 7.4, iframes: 0.7 };

export function staminaMax(s: Survivor): number { return STAMINA.max * (s.perks.includes('chai') ? 1.6 : 1); }

/** A security vest takes its share of every blow until it is worn through (it does nothing against acid, gas and fire). */
export const VEST = { max: 100, share: 0.55, cost: 1800 };
/** Points for the squad's next set of weapons. */
export const SQUAD_KIT = [1500, 3200];

/** Healing items a survivor can carry. */
export const HEAL = { max: 3, dur: 1.5, amount: 55 };
export const MOLOTOV_MAX = 3;

/** Kills within CHAIN.window seconds of each other raise the points multiplier. */
export const CHAIN = { window: 4, steps: [0, 5, 12, 22], mult: [1, 1.5, 2, 3] };
export function chainMult(n: number): number { let m = 1; CHAIN.steps.forEach((s, i) => { if (n >= s) m = CHAIN.mult[i]; }); return m; }
