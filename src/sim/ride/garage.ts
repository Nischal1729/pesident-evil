import * as THREE from 'three';
import { PARKED, parkedAt } from '../../world/parked';
import { terrainY } from '../../world/terrain';
import type { Survivor } from '../actors';
import type { Objective, Step, V3 } from '../shared';
import type { World } from '../World';
import type { Offer, Ride, Rides } from './rides';
import { GARAGE, NEED_TEXT, RIDE, SPECS, type Need, type Post, type Source } from './tuning';

/** The team's bag, and the number that decides what is wrong with every ordinary one in the rows (the same for everybody). */
export interface GarageState { seed: number; petrol: number; plug: number; key: number; /** ordinary ones somebody has tried (by their place, Garage.key) */ tried: number[] }
const OB = 'ride_todo', FUEL = 'ride_fuel';
const list = (a: string[]): string => (a.length < 2 ? a[0] ?? '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const cap = (t: string): string => t[0].toUpperCase() + t.slice(1);

/**
 * How a two-wheeler is come by. A few special ones (tuning.ts GARAGE) can be ridden: some at once, some want petrol, a part or a
 * repair first; what is missing and where it lies stands in the list. The rest, the rows, is scenery that gives a reason.
 */
export class Garage {
  private sources: Source[] = [];
  private stock = new Map<string, number>();
  private back = new Map<string, number>();
  private flags: Record<string, number> | null = null;
  private tick = 0;
  /** the one whose list is shown */
  private todo = 0;

  constructor(private w: World, private rides: Rides) {}

get bag(): GarageState {
    const g = this.w.shared.garage; if (g) return g;
    const n = { seed: ((globalThis as { __seed?: number }).__seed ?? Date.now()) & 0xffffff, petrol: 0, plug: 0, key: 0, tried: [] };
    if (this.w.role !== 'client') this.w.shared.garage = n;
    return n;
  }
  private has(n: Need, p: Survivor): boolean { return n === 'cable' ? p.scrap >= RIDE.repair.scrap : this.bag[n] > 0; }
  name(r: Ride): string { return r.m.spec.name; }

  // ------------------------------------------------------------------------------------------------ putting them out
  waves(): void { void this.bag; this.put(GARAGE.waves.posts, GARAGE.waves.sources); }

  /** A chapter begins. What the team has got going before is there again; where they have no place they are gone. */
  chapter(n: number, flags: Record<string, number>): void {
    this.flags = flags; void this.bag;
    if (this.w.role === 'client') return;
    const def = GARAGE.campaign[n], R = this.rides;
    for (const s of this.sources) this.w.removeThing(s.id);
    this.sources = []; this.drop(OB); this.drop(FUEL);
    if (!def) { R.clear(); R.net.publish(true); return; }
    // (from one chapter to the next whoever sits on one stays on it)
    const have = new Set(R.list.map((r) => r.post?.id));
    this.put(def.posts.filter((q) => !have.has(q.id)), def.sources);
  }

  private put(posts: Post[], sources: Source[]): void {
    const R = this.rides, w = this.w;
    for (const q of posts) {
      const s = R.room(q.x, q.z, q.y ?? terrainY(q.x, q.z), SPECS[q.kind].body ? SPECS[q.kind].body!.long + 0.1 : 1.1); if (!s) { console.warn('[ride] no room', q.id); continue; }
      const done = !!this.flags?.[`ride_${q.id}`], ready = done || (!!q.easy && w.role === 'host'), need = ready ? [] : [...q.need], waves = w.mode === 'endless';
      const r = R.add(q.kind, s[0], s[1], s[2], q.yaw, { color: q.color, hp: q.hp, marked: waves, known: done || (waves && !need.length), checked: done, need, post: q });
      if (need.includes('petrol')) r.fuel = 0; else if (!waves) r.fuel = Math.min(r.m.spec.tank, RIDE.bottle);
    }
    this.sources = sources.filter((s) => s.gives === 'petrol' || R.list.some((r) => r.need.includes(s.gives as Need))); // (no key for one that has its key)
    for (const s of this.sources) { if (s.stock !== undefined) this.stock.set(s.id, s.stock); this.lay(s); }
    R.net.publish(true);
  }

  private lay(s: Source): void {
    const w = this.w, y = w.collision.groundAt(s.x, s.z, (s.y ?? terrainY(s.x, s.z)) + 0.7), at = s.gives;
    w.addThing({ id: s.id, prop: s.prop, pos: [s.x, y, s.z], yaw: s.yaw, label: this.label(s), hold: at === 'petrol' ? 1.2 : 0.5, r: 1.9, glow: true }, (p) => this.take(s, p));
  }
  private label(s: Source): string {
    if (s.gives === 'plug') return 'Take a spark plug'; if (s.gives === 'key') return 'Take the key out of the helmet';
    const r = this.thirsty(s); return r ? `Fill the ${this.name(r)}` : s.prop === 'fuel_can' ? 'Take the petrol' : 'Draw a bottle of petrol';
  }
  /** A machine standing beside a drum that could do with some. */
  private thirsty(s: Source): Ride | null { return s.again !== undefined || s.prop === 'fuel_can' ? null : this.rides.list.find((r) => r.checked && !r.need.some((n) => n !== 'petrol') && r.fuel < r.m.spec.tank * 0.9 && r.m.speed < 1 && Math.hypot(r.m.x - s.x, r.m.z - s.z) < GARAGE.beside && Math.abs(r.m.y - (s.y ?? r.m.y)) < 1.5) ?? null; }

  private take(s: Source, p: Survivor): boolean {
    const b = this.bag, w = this.w;
    if (s.gives !== 'petrol') {
      b[s.gives]++; w.removeThing(s.id);
      const r = this.rides.list.find((q) => q.need.includes(s.gives as Need));
      this.say(p, s.gives === 'key' ? 'A key with a jasmine flower on the ring' : `A spark plug, still in its box${r?.checked ? `. The ${this.name(r)} wants it` : ''}`, 'good'); this.sync(); return true;
    }
    const r = this.thirsty(s);
    if (r) { this.pour(r, r.m.spec.tank); this.say(p, `The ${this.name(r)} is full`, 'good'); }
    else { if (b.petrol >= GARAGE.bag) { this.say(p, `${GARAGE.bag} bottles is all you can carry`); return false; } b.petrol++; this.say(p, `A bottle of petrol (${b.petrol} of ${GARAGE.bag}). Hold E at a vehicle to pour it in`, 'good'); }
    const left = this.stock.get(s.id);
    if (left !== undefined) { this.stock.set(s.id, left - 1); if (left <= 1) { this.spent(s); return true; } }
    if (s.again) { this.spent(s); this.back.set(s.id, w.time + s.again); }
    this.sync(); return true;
  }
  private spent(s: Source): void { const t = this.w.shared.things[s.id]; if (!t) return; if (s.prop === 'fuel_can') { this.w.removeThing(s.id); return; } t.state = 'done'; t.label = ''; t.glow = false; this.w.touch(); }

  /** Petrol into a tank. */
  private pour(r: Ride, much: number): void {
    r.fuel = Math.min(r.m.spec.tank, r.fuel + much);
    this.met(r, 'petrol');
  }
  private met(r: Ride, n: Need): void {
    if (!r.need.includes(n)) return;
    r.need = r.need.filter((q) => q !== n);
    if (r.need.length) return;
    if (this.flags && r.post) this.flags[`ride_${r.post.id}`] = 1;
    if (this.todo === r.id) { const o = this.w.shared.objectives.find((q) => q.id === OB); if (o) this.w.events.emit('objective', { id: OB, title: o.title, state: 'done' }); this.todo = 0; }
  }

  // ------------------------------------------------------------------------------------------------ what one can do beside one
  private lacks(r: Ride): string { return list(r.need.map((n) => NEED_TEXT[n].lacks)); }

  offer(p: Survivor, r: Ride): Offer {
    const n = this.name(r), o = (text: string, act: Offer['act'], hold = 0, can = true, tap = false): Offer => ({ r, text, hold, seat: 0, act, can, tap });
    if (!r.checked && r.need.length) return o(`Hold E to look the ${n} over`, 'check', RIDE.tryHold);
    if (r.need.length) {
      const q = r.need.find((k) => this.has(k, p));
      if (q) return o(`Hold E to ${NEED_TEXT[q].fit}${q === 'cable' ? ` (${RIDE.repair.scrap} scrap)` : ''}`, 'fit', q === 'petrol' ? RIDE.fillHold : q === 'cable' ? RIDE.repair.hold : RIDE.fixHold);
      return o(`${cap(n)}: ${this.lacks(r)}${r.need[0] === 'cable' ? ` (${RIDE.repair.scrap} scrap mends it)` : ''}`, 'none', 0, false);
    }
    const bottle = this.bag.petrol > 0 && r.fuel + RIDE.bottle * 0.6 < r.m.spec.tank, mend = r.hp < RIDE.wornAt + 15 && p.scrap >= RIDE.repair.scrap;
    if (r.fuel <= 0) return bottle ? o('Hold E to fill the tank', 'fill', RIDE.fillHold) : o(`${cap(n)}: out of petrol`, 'none', 0, false);
    if (r.hp <= 0) return mend ? o(`Hold E to repair the ${n} (${RIDE.repair.scrap} scrap)`, 'mend', RIDE.repair.hold) : o(`${cap(n)}: broken. ${RIDE.repair.scrap} scrap mends it`, 'none', 0, false);
    const go = r.m.spec.body ? 'Drive' : 'Ride';
    if (bottle && r.fuel < r.m.spec.tank * 0.5) return o(`E · ${go} the ${n}, or hold to fill it up`, 'fill', RIDE.fillHold, true, true);
    if (mend) return o(`E · ${go} the ${n}, or hold to repair it (${RIDE.repair.scrap} scrap)`, 'mend', RIDE.repair.hold, true, true);
    return o(`E · ${go} the ${n}`, 'mount');
  }

  use(p: Survivor, o: Offer): void {
    const r = o.r, b = this.bag; if (!r) return;
    if (o.act === 'check') {
      r.checked = r.known = true; this.todo = r.id;
      this.rides.tell(r, 'try', r.need[0] === 'key' ? 0 : 2, p);
      this.say(p, `${cap(this.name(r))}: ${this.lacks(r)}. What to get is in your list`, 'warn');
    } else if (o.act === 'fit') {
      const q = r.need.find((k) => this.has(k, p)); if (!q) return;
      if (q === 'cable') p.scrap -= RIDE.repair.scrap; else b[q]--;
      if (q === 'petrol') this.pour(r, RIDE.bottle); else this.met(r, q);
      this.rides.tell(r, q === 'petrol' ? 'fill' : 'fix', 0, p);
      this.say(p, r.need.length ? `${NEED_TEXT[q].did}. Still: ${this.lacks(r)}` : `${NEED_TEXT[q].did}. The ${this.name(r)} is yours: E to ${r.m.spec.body ? 'drive' : 'ride'}`, 'good');
    } else if (o.act === 'fill') { b.petrol--; this.pour(r, RIDE.bottle); this.rides.tell(r, 'fill', 0, p); }
    else if (o.act === 'mend') { p.scrap -= RIDE.repair.scrap; r.hp = Math.min(100, r.hp + RIDE.repair.hp); this.rides.tell(r, 'fix', 0, p); this.say(p, `The ${this.name(r)} runs as it should again`, 'good'); }
    this.sync(); this.rides.net.publish(true);
  }

  // ------------------------------------------------------------------------------------------------ the rows
  /** What is wrong with an ordinary one: the same for the whole game and for everybody in it. */
  why(i: number): [string, number, number] {
    const k = PARKED[i], h = Math.sin(Math.round(k.x * 20) * 12.9898 + Math.round(k.z * 20) * 78.233 + this.bag.seed * 0.0137) * 43758.5453, W = GARAGE.why;
    let q = (h - Math.floor(h)) * W.reduce((a, b) => a + b[1], 0);
    for (const e of W) if ((q -= e[1]) <= 0) return e;
    return W[0];
  }
  private key(i: number): number { const k = PARKED[i]; return Math.round(k.x * 20) * 100003 + Math.round(k.z * 20); }
  row(p: Survivor): Offer | null {
    const i = parkedAt(p.pos.x, p.pos.y, p.pos.z, 1.15); if (i < 0) return null;
    const o = { r: null, seat: 0 as const, act: 'row' as const, row: i, tap: false };
    const t = this.bag.tried; if (t.includes(this.key(i))) return { ...o, text: this.why(i)[0], hold: 0, can: false };
    return { ...o, text: t.length < GARAGE.lesson ? `Hold E to try the ${PARKED[i].kind}` : '', hold: RIDE.tryHold, can: true };
  }
  tryRow(p: Survivor, i: number): void {
    const t = this.bag.tried; if (t.includes(this.key(i))) return;
    const k = PARKED[i], y = this.why(i); t.push(this.key(i)); this.w.touch();
    this.w.events.emit('ride', { id: 0, kind: k.kind, act: 'try', playerId: p.id, v: y[2], position: new THREE.Vector3(k.x, k.y + 0.5, k.z) });
    this.say(p, t.length === GARAGE.lesson ? `${y[0]}. The ordinary ones are all finished: look for one that stands out` : y[0]);
  }

  private say(p: Survivor, text: string, kind: 'info' | 'warn' | 'good' = 'info'): void { this.w.events.emit('message', { text, kind, to: p.id }); }

  // ------------------------------------------------------------------------------------------------ twice a second
  update(dt: number): void {
    if ((this.tick -= dt) > 0) return; this.tick = 0.5;
    if (!this.rides.list.length) return;
    const w = this.w;
    for (const r of this.rides.list) if (!r.known && w.players.some((p) => p.alive && Math.abs(p.pos.y - r.m.y) < 3 && Math.hypot(p.pos.x - r.m.x, p.pos.z - r.m.z) < GARAGE.seen)) { r.known = true; w.touch(); }
    for (const [id, t] of this.back) if (w.time > t) { this.back.delete(id); const s = this.sources.find((q) => q.id === id); if (s) this.lay(s); }
    for (const s of this.sources) { const t = w.shared.things[s.id]; if (!t?.label) continue; const l = this.label(s); if (l !== t.label) { t.label = l; w.touch(); } }
    this.sync();
  }

  /** The sources of something that have it now, the nearest first. */
  private from(n: Need, x: number, z: number): Source[] { return this.sources.filter((s) => s.gives === n && this.w.shared.things[s.id]?.label).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); }
  private spot(s: Source): V3 { return this.w.shared.things[s.id].pos; }

  /** The list: what the one looked over last still lacks; the way to petrol for somebody who runs dry. */
  private sync(): void {
    const w = this.w, p = w.players.find((q) => q.alive) ?? w.players[0]; if (!p) return;
    const r = this.rides.list.find((q) => q.id === this.todo && q.need.length);
    if (r) {
      const at: V3 = [r.m.x, r.m.y, r.m.z], steps: Step[] = [], rich = Math.max(...w.players.map((q) => q.scrap));
      let all = true;
      for (const n of r.need) {
        const T = NEED_TEXT[n];
        if (n === 'cable') { const ok = rich >= RIDE.repair.scrap; all &&= ok; steps.push({ text: `${RIDE.repair.scrap} scrap for the clutch cable: search the campus`, done: ok }); continue; }
        const ok = this.bag[n] > 0, s = this.from(n, at[0], at[2])[0]; all &&= ok;
        steps.push({ text: `${T.step}${ok ? '' : `: ${s ? s.where : 'there is none left'}`}`, done: ok, at: !ok && s ? this.spot(s) : undefined });
      }
      steps.push({ text: `Hold [E] at the ${this.name(r)}`, at: all ? at : undefined });
      this.show({ id: OB, title: `Get the ${this.name(r)} going`, optional: true, steps, markers: steps.filter((s) => s.at && !s.done).map((s) => s.at!) });
    } else { if (this.todo) this.todo = 0; this.drop(OB); }
    const dry = this.rides.list.find((q) => q.seats[0] && q.fuel < q.m.spec.tank * RIDE.low * 1.6 && w.players.some((o) => o.id === q.seats[0]));
    const s = dry ? this.from('petrol', dry.m.x, dry.m.z)[0] : undefined;
    if (dry && s) this.show({ id: FUEL, title: 'Petrol', detail: cap(s.where), optional: true, markers: [this.spot(s)] }); else this.drop(FUEL);
  }
  private show(o: Objective): void {
    const a = this.w.shared.objectives, i = a.findIndex((q) => q.id === o.id);
    if (i < 0) { a.push(o); this.w.events.emit('objective', { id: o.id, title: o.title, state: 'new' }); this.w.touch(); return; }
    if (JSON.stringify(a[i]) !== JSON.stringify(o)) { a[i] = o; this.w.touch(); }
  }
  private drop(id: string): void { const a = this.w.shared.objectives; if (!a.some((q) => q.id === id)) return; this.w.shared.objectives = a.filter((q) => q.id !== id); this.w.touch(); }
}
