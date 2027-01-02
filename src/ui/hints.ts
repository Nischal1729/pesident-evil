import type { Survivor, Zombie, ZombieType } from '../sim/actors';
import type { Hint } from '../sim/shared';
import { SHOW } from '../sim/boss';
import { RIDE } from '../sim/ride/tuning';
import { ROLL } from '../sim/tricks';
import type { World } from '../sim/World';

/** What the player should do about what is happening right now, in one line at the top of the screen. [X] is drawn as a key. */
export type ShownHint = Hint & { /** 0..1 under the text */ bar?: number };

const SPECIAL: Partial<Record<ZombieType, [string, string]>> = {
  screamer: ['Screamer', 'Its scream calls everyone in earshot. Shoot it first, in the head'],
  spitter: ['Spitter', 'The acid burns where it lands. Keep moving and shoot it from far away'],
  bloater: ['Bloater', 'It bursts when it dies. Shoot it while it is still among the others, not next to you'],
  riot: ['Riot guard', 'Body shots hardly hurt. Shoot the helmet off, then the head, or get behind it'],
  brute: ['Brute', 'It charges in a straight line. Dodge sideways ([Space] with [A] or [D]), then shoot'],
};

/** The same things to read in peace: Controls, "Good to remember" (ui/Menu.ts). */
export const GUIDE: [string, string][] = [
  ['The Proctor, on campus', 'Do not run and do not shoot. Let him walk up and hold E: he takes one ID card and leaves. Without a card, walk away from him. If he is angry, run, or hurt him until he goes'],
  ['The Proctor, in the Quad', 'He calls exam rules. While one holds, the others stand still too. Keep it and he looks down to write: shoot then. When he charges, step aside in front of a wall. On his knees, ring the brass bell'],
  ['ID cards', 'Some of the infected still wear one. Yours are counted above your health'],
  ['The exam hall', 'Creep with the right mouse button held. When a head comes up, stand still until it goes down. No running, no shots'],
  ['The college bell', 'When it rings, those who are chasing you forget you and walk to class. The time is at the top left'],
  ['"Attendance!" (T)', `Everyone within ${ROLL.range} metres stops and puts a hand up for three seconds. Ready again after ${ROLL.cooldown} seconds`],
  ['Cans', 'B picks what you throw, G throws it. The infected crowd round a can, so throw it where you do not want them'],
  ['Parked cars', 'A shot or a grenade sets the alarm off, and everyone in earshot goes there first'],
  ['Gas cylinders, spilled diesel', 'One shot makes a cylinder hiss: get away from it. Diesel on the floor can be lit for points, once'],
  ['Standing in the dark', 'Those who stand about have not noticed you. Walk past, or put one down with a clean headshot'],
  ['Holding a place', 'The bar only fills while somebody stands close. When a machine stops, go to it and hold E'],
  ['Two-wheelers', 'W throttle, S brake, A and D steer, Space locks the rear wheel, J horn, E on and off. Fast, they knock the infected down; slow in a crowd, you are pulled off. Everyone hears the engine'],
  ['Green rings, scrap', 'A green ring sells a gun or ammunition for points. Scrap makes guns better at the workbench'],
];

const TIMES = 3; // each special one is explained this often, and no more

/** Reads only what co-op clients know too: the infected, the shared state, the player. */
export class Hints {
  private seen = new Map<string, { n: number; until: number; next: number }>();
  private lookT = 0;
  private now: ShownHint | null = null;
  private near: Zombie | null = null;

  reset(): void { this.seen.clear(); this.now = null; this.near = null; }

  /** For things that need saying a few times and then no more: true while it is on. */
  private few(key: string, t: number, on: boolean, hold = 6, pause = 50, times = TIMES): boolean {
    let s = this.seen.get(key);
    if (!s) { if (!on) return false; this.seen.set(key, (s = { n: 0, until: -1, next: -1 })); }
    if (t < s.until) return true;
    if (!on || t < s.next || s.n >= times) return false;
    s.n++; s.until = t + hold; s.next = t + pause;
    return true;
  }

  update(w: World, p: Survivor, all: boolean): ShownHint | null {
    if (w.time >= this.lookT || w.time < this.lookT - 1) { this.lookT = w.time + 0.15; this.now = this.pick(w, p, all); }
    const r = w.shared.boss?.rule;
    if (r && this.now?.id === 'rule') this.now.bar = Math.max(0, Math.min(1, (r.until - w.time) / (r.until - r.from)));
    return this.now;
  }

  private pick(w: World, p: Survivor, all: boolean): ShownHint | null {
    if (!p.alive || p.downed || w.shared.scene || w.shared.choice) return null;
    let him: Zombie | null = null;
    for (const z of w.zombies) if (z.type === 'proctor' && z.alive && !z.dormant) { him = z; break; }
    if (w.shared.boss) return him ? this.fight(w, him, all) : null;
    if (!all) return null;
    return (him ? this.hunted(w, p, him) : null) ?? this.riding(w, p) ?? this.goal(w, p) ?? this.friend(w, p) ?? this.special(w, p) ?? this.self(w, p);
  }

  private fight(w: World, z: Zombie, all: boolean): ShownHint | null {
    const rule = w.shared.boss!.rule, act = z.anim.act;
    if (rule) return { id: 'rule', title: rule.text, text: rule.id === 'silence' ? 'Do not shoot until the bar runs out. The others stand still too: walk clear of them' : 'Do not run until the bar runs out. The others stand still too: shoot', tone: 'danger' };
    if (!all) return null;
    if (act === 'kneel') return { id: 'kneel', title: 'He is on his knees', text: 'Ring the brass bell before he gets up: follow the marker, hold [E]', tone: 'good' };
    if (act === 'stagger') return { id: 'open', title: 'He is wide open', text: 'Shoot him now', tone: 'good' };
    if (act === 'charge') return { id: 'charge', title: 'He charges', text: 'Step aside: [Space] with [A] or [D]. If he runs into a wall he is wide open', tone: 'danger' };
    if (act === 'slam') return { id: 'slam', title: 'He strikes the ground', text: 'Get away from him', tone: 'danger' };
    if (act === 'scream') return { id: 'call', title: 'He calls the class', text: 'Nothing hurts him now. Clear the others', tone: 'warn' };
    return { id: 'fight', title: 'The Proctor', text: 'Shoot him and keep your distance. When he calls an exam rule, keep it', tone: 'info' };
  }

  private hunted(w: World, p: Survivor, z: Zombie): ShownHint | null {
    const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z), st = w.shared.proctor;
    if (!st || d > 48 || w.inSafeZone(p.pos.x, p.pos.y, p.pos.z)) return null;
    const title = `The Proctor is here, ${Math.round(d / 2) * 2} m`, cards = w.shared.cards[p.id] ?? 0;
    if (st.mood === 'leaves') return d < 26 ? { id: 'pr_go', title: 'The Proctor is leaving', text: 'Let him go. Do not shoot', tone: 'good' } : null;
    if (st.mood === 'angry') return { id: 'pr_mad', title: 'The Proctor is angry', text: 'Run. Dodge when he charges. He calms down after a while, or hurt him until he leaves', tone: 'danger' };
    const other = st.who && st.who !== p.id ? w.survivors.find((s) => s.id === st.who && s.kind === 'player' && s.alive) : undefined;
    if (other && d > SHOW.range) return { id: 'pr_other', title, text: `He is after ${other.name.split(' ')[0]}. Do not shoot and do not run`, tone: 'warn' };
    if (!cards) return { id: 'pr_none', title, text: 'You have no ID card. Walk away from him, do not run or shoot. Some of the infected still wear a card', tone: 'danger' };
    if (d < SHOW.range && Math.abs(z.pos.y - p.pos.y) < 1.6) return { id: 'pr_show', title: 'Show your ID card', text: 'Hold [E] and stand still. He takes it and leaves', tone: 'good' };
    return { id: 'pr_come', title, text: 'Do not run, do not shoot. Let him come to you, then hold [E] to show your ID card', tone: 'warn' };
  }

  /** What the running goal has to say (Objective.hint). */
  private goal(w: World, p: Survivor): ShownHint | null {
    for (const o of w.shared.objectives) {
      if (o.done || !o.hint) continue;
      if (o.hint.id === 'hush') { // the Opera House between two rounds of applause
        let up = 0;
        for (const z of w.zombies) if (z.alive && z.dormant && z.anim.act === 'seat' && z.anim.actP < 0.6) up = Math.max(up, z.anim.actP * 2);
        return up > 0.25 ? { id: 'hush', title: 'They are listening', text: 'Stand still. Do not shoot', tone: 'danger', bar: Math.min(1, up) } : o.hint;
      }
      if (o.hint.id !== 'exam') return o.hint;
      let up = -1; // (only for whoever is at the hall: the others are doing something else meanwhile)
      for (const z of w.zombies) if (z.alive && z.dormant && z.anim.act === 'write' && z.pos.distanceToSquared(p.pos) < 1000) up = Math.max(up, z.anim.actP, 0);
      if (up < 0) continue;
      return up > 0.2 ? { id: 'exam', title: 'Somebody is looking up', text: 'Stand still until the head goes down again', tone: 'danger', bar: Math.min(1, up) } : o.hint;
    }
    return null;
  }

  /** On or in a vehicle, or beside one that runs. */
  private riding(w: World, p: Survivor): ShownHint | null {
    const r = w.rides.of(p);
    if (!r) {
      let near = false, want = false;
      for (const q of w.rides.list) if (!q.seats[0] && !q.m.lie && Math.abs(q.m.y - p.pos.y) < 3 && Math.hypot(q.m.x - p.pos.x, q.m.z - p.pos.z) < 14) { if (q.need.length) want ||= !q.checked; else near ||= q.fuel > 0; }
      if (this.few('ride_see', w.time, near, 7, 90, 2)) return { id: 'ride_see', title: 'The key is in', text: 'That one starts. Walk up to it and press [E]. Yellow dots on the map are ones you can ride', tone: 'good' };
      if (this.few('ride_want', w.time, want, 7, 90, 2)) return { id: 'ride_want', title: 'That one could run', text: 'Hold [E] beside it to see what it lacks. The others are all finished', tone: 'info' };
      return null;
    }
    const car = !!r.m.spec.body;
    if (r.seats[0] !== p.id) return this.few('ride_back', w.time, true, 7, 300, 1) ? { id: 'ride_back', title: car ? 'Along for the ride' : 'On the back seat', text: `Shoot wherever you like. [E] gets you ${car ? 'out' : 'off'} when it stands`, tone: 'info' } : null;
    if (r.grab > 0.25) return { id: 'ride_grab', title: car ? 'They are dragging you out' : 'They are pulling you off', text: 'Open the throttle: [W]', tone: 'danger', bar: Math.min(1, r.grab) };
    if (!r.fuel) return { id: 'ride_dry', title: 'Out of petrol', text: '[E] gets you out. A bottle of petrol gets it going again: the drum is in the two-wheeler parking', tone: 'warn' };
    if (this.few('ride_low', w.time, r.fuel < r.m.spec.tank * RIDE.low, 6, 60, 2)) return { id: 'ride_low', title: 'Little petrol left', text: 'Follow the marker to the nearest petrol. Get off beside the drum and hold [E]', tone: 'warn' };
    if (this.few('ride_worn', w.time, r.hp < RIDE.wornAt, 6, 60, 2)) return { id: 'ride_worn', title: 'The machine is failing', text: 'Falls and collisions wear it down. Get out and hold [E] to repair it with 2 scrap', tone: 'warn' };
    if (car && this.few('drive', w.time, true, 9, 600, 2)) return { id: 'drive', title: 'Driving', text: '[W] throttle, [S] brake and reverse, [A] [D] steer, [Space] handbrake, [J] horn. ' + (w.role === 'solo' ? 'The squad gets in when it stands beside you, [X] sends them out. ' : 'Friends can get in beside you. ') + '[E] get out when it stands', tone: 'info' };
    if (!car && this.few('ride', w.time, true, 9, 600, 2)) return { id: 'ride', title: 'Riding', text: '[W] throttle, [S] brake, [A] [D] steer, [Space] rear brake for a slide, [J] horn, ' + (w.role === 'solo' ? '[X] companion on or off the back seat, ' : 'a friend can get on behind, ') + '[E] get off when it stands', tone: 'info' };
    return null;
  }

  private friend(w: World, p: Survivor): ShownHint | null {
    for (const s of w.survivors) {
      if (s === p || !s.alive || !s.downed || s.pos.distanceTo(p.pos) > 60) continue;
      return { id: 'down', title: `${s.name.split(' ')[0]} is down`, text: 'Follow the red marker and hold [E] to help them up', tone: 'danger' };
    }
    return null;
  }

  private special(w: World, p: Survivor): ShownHint | null {
    let best: Zombie | null = null, bd = 24;
    for (const z of w.zombies) {
      if (!z.alive || z.exam || !SPECIAL[z.type] || (z.dormant && z.type !== 'screamer') || Math.abs(z.pos.y - p.pos.y) > 3) continue;
      const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z);
      if (d < bd && (z === this.near || w.collision.los(p.pos.x, p.pos.y + 1.5, p.pos.z, z.pos.x, z.pos.y + 1.3, z.pos.z))) { bd = d; best = z; }
    }
    this.near = best;
    for (const type in SPECIAL) {
      const [title, text] = SPECIAL[type as ZombieType]!;
      if (this.few(type, w.time, best?.type === type, 7, 45)) return type === 'screamer' && best?.type === type && best.dormant
        ? { id: type, title, text: 'It has not noticed you. Stay away from it, or kill it with one shot to the head', tone: 'warn' } : { id: type, title, text, tone: 'warn' };
    }
    return null;
  }

  private self(w: World, p: Survivor): ShownHint | null {
    const gun = p.def.kind === 'gun';
    if (gun && p.slot.mag === 0 && p.slot.reserve === 0) {
      const k = p.weapons.findIndex((s, i) => i !== p.current && s.mag + s.reserve > 0);
      return { id: 'dry', title: 'No ammunition', text: k >= 0 ? `Take another gun: [${k + 1}]` : 'Refill at an ammunition box or a green ring. [V] hits with the bat', tone: 'warn' };
    }
    if (this.few('heal', w.time, p.health < p.maxHealth * 0.35 && p.heals > 0 && p.healT < 0, 5, 40, 4) && p.heals > 0) return { id: 'heal', title: 'Badly hurt', text: 'Get away from them and press [H]: it takes a moment', tone: 'warn' };
    let close = 0;
    for (const z of w.zombies) if (z.alive && !z.dormant && (z.type === 'walker' || z.type === 'runner' || z.type === 'crawler') && Math.abs(z.pos.y - p.pos.y) < 2 && Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 6) close++;
    if (this.few('shout', w.time, close >= 5 && p.sinceShout >= ROLL.cooldown, 4, 60, 4)) return { id: 'shout', title: 'Surrounded', text: '[T] shouts "Attendance!": they stop and answer for three seconds', tone: 'warn' };
    const g = w.gates.find((q) => q.id === 'main');
    if (g && !g.broken && g.hp < g.maxHp * 0.45 && Math.hypot(p.pos.x - (g.a[0] + g.b[0]) / 2, p.pos.z - (g.a[1] + g.b[1]) / 2) < 30) return { id: 'gate', title: 'The gate is giving way', text: 'Go up to it and hold [E] to repair it', tone: 'danger' };
    if (this.few('torch', w.time, w.env.power === 0 && !p.flashlight && w.time > 20, 6, 60, 2)) return { id: 'torch', title: 'No power', text: '[F] switches your torch on', tone: 'info' };
    return null;
  }
}
