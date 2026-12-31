import type { Survivor, Zombie } from './actors';
import { isSpecial } from './enemies';
import type { DamageCause, World } from './World';

/**
 * Assignments: something small to try before the next bell (campaign, once the timetable runs) or before the wave is over
 * (Night Shift, on the waves without a quiz). Handed in on time they pay points and scrap, and more the longer the
 * streak; a missed one only breaks the streak. Everybody works on the same one together.
 */
interface Kill { z: Zombie; by: Survivor; head: boolean; melee: boolean; cause: DamageCause; unaware: boolean; answering: boolean }
interface Def { id: string; title: string; text: (n: number) => string; of: number; /** counts single players' work, so more players need more */ team: boolean; kill?: (k: Kill) => boolean; ok?: (w: World) => boolean }
const plural = (n: number, one: string, more: string): string => `${n} ${n === 1 ? one : more}`;
const DEFS: Def[] = [
  { id: 'heads', title: 'Anatomy practical', text: (n) => plural(n, 'headshot', 'headshots'), of: 6, team: true, kill: (k) => k.head && !k.melee },
  { id: 'bat', title: 'Sports credit', text: (n) => `${n} with the bat`, of: 4, team: true, kill: (k) => k.melee },
  { id: 'roll', title: 'Attendance shortage', text: (n) => `Shout (T), then put down ${n} while they answer`, of: 3, team: true, kill: (k) => k.answering },
  { id: 'quiet', title: 'Silent reading', text: (n) => `${n} that never noticed you`, of: 3, team: true, kill: (k) => k.unaware && k.cause === 'weapon', ok: (w) => w.mode === 'campaign' },
  { id: 'blast', title: 'Lab demonstration', text: (n) => `${n} with one blast or one fire`, of: 3, team: false },
  { id: 'chain', title: 'Group study', text: (n) => `A chain of ${n}`, of: 7, team: false },
  { id: 'reload', title: 'Lab record', text: (n) => `${n} clean reloads`, of: 4, team: true },
  { id: 'dodge', title: 'Yoga credit', text: (n) => `Sidestep ${plural(n, 'grab', 'grabs')} at the last moment`, of: 2, team: true },
  { id: 'viva', title: 'Viva voce', text: (n) => `${n} who took it further than the rest`, of: 2, team: true, kill: (k) => isSpecial(k.z.type) },
  { id: 'can', title: 'Canteen duty', text: (n) => `Get ${n} round one can`, of: 5, team: false, ok: (w) => w.players.some((p) => p.cans > 0) },
];

export class Assignments {
  private def: Def | null = null;
  private n = 0;
  private streak = 0;
  private recent: string[] = [];
  private sentT = 0;
  private dirty = false;
  private burst = { t: -9, n: 0 };

  constructor(private w: World) {}

  /** Hand out a new one (ends the running one unsubmitted). */
  next(): void {
    const w = this.w;
    this.close(true);
    const pool = DEFS.filter((d) => !this.recent.includes(d.id) && (d.ok?.(w) ?? true));
    this.def = pool[Math.floor(w.rand() * pool.length)];
    this.recent = [...this.recent, this.def.id].slice(-5);
    this.n = 0;
    this.publish(true);
    w.events.emit('assignment', { id: this.def.id, state: 'new', title: this.def.title });
  }

  /** The bell: whatever is not done now is not accepted. */
  close(missed: boolean): void {
    const w = this.w, d = this.def;
    this.def = null;
    if (!w.shared.task) return;
    const done = w.shared.task.done;
    w.shared.task = null;
    w.touch();
    if (d && !done && missed) { this.streak = 0; w.events.emit('assignment', { id: d.id, state: 'late', title: d.title }); }
  }

  private get goal(): number { const d = this.def!; return d.team ? Math.ceil(d.of * (1 + 0.4 * (this.w.players.length - 1))) : d.of; }

  private publish(now: boolean): void {
    const w = this.w, d = this.def;
    if (!d) return;
    if (!now && w.time - this.sentT < 0.4) { this.dirty = true; return; }
    this.sentT = w.time;
    this.dirty = false;
    const of = this.goal;
    w.shared.task = { id: d.id, title: d.title, text: d.text(of), n: Math.min(of, Math.floor(this.n)), of, done: this.n >= of };
    w.touch();
  }

  private progress(n: number): void {
    const w = this.w, d = this.def;
    if (!d || w.shared.task?.done || n <= this.n) return;
    this.n = n;
    const done = n >= this.goal;
    this.publish(done);
    if (!done) return;
    const pay = 300 + 100 * Math.min(4, this.streak++);
    w.shared.submitted++;
    for (const p of w.players) { w.addPoints(p, pay, `Submitted: ${d.title}`); p.scrap += 2; }
    w.events.emit('assignment', { id: d.id, state: 'done', title: d.title });
  }

  // ---- what happened
  kill(k: Kill): void {
    const d = this.def, w = this.w;
    if (!d || k.by.kind !== 'player') return;
    if (d.kill?.(k)) this.progress(this.n + 1);
    if (d.id === 'chain') this.progress(k.by.chain);
    if (d.id === 'blast' && k.cause !== 'weapon') {
      this.burst.n = w.time - this.burst.t < 2.5 ? this.burst.n + 1 : 1;
      this.burst.t = w.time;
      this.progress(this.burst.n);
    }
  }
  did(id: 'reload' | 'dodge'): void { if (this.def?.id === id) this.progress(this.n + 1); }

  update(): void {
    const w = this.w;
    if (!this.def) return;
    if (this.def.id === 'can') for (const L of w.shared.lures) if (L.kind === 'can') { let n = 0; for (const z of w.zombies) if (z.lured && z.anim.act === 'eat') n++; this.progress(n); }
    if (this.dirty && w.time - this.sentT > 0.4) this.publish(true);
  }
}
