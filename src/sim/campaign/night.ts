import { BE_TOP, bePt } from '../../world/layout';
import { Lift } from '../lift';
import { PERK_IDS, slotDef } from '../progress';
import type { World } from '../World';
import { Ctx } from './run';
import { ammoBox, canCrate, lostFound, perkCounter, riotCrate, searchSpot, siren, squadLocker, vestRail, workbench } from './services';
import { CAMPAIGN_SPOTS as S } from './spots';

/**
 * Pop quizzes: every second wave of the Night Shift asks something of the team for the length of the wave. Passing pays
 * points and scrap; failing costs nothing but pride.
 */
interface Quiz { id: string; title: string; text: string; from: number; begin?: (w: World) => void; end?: (w: World) => void }
const QUIZZES: Quiz[] = [
  { id: 'heads', title: 'Pop quiz: Anatomy', text: 'Body shots do half damage. Aim for the head.', from: 2 },
  { id: 'dark', title: 'Pop quiz: Load shedding', text: 'The power is out for this wave. Torches on.', from: 2, begin: (w) => { w.env.power = 0; }, end: (w) => { w.env.power = 1; } },
  { id: 'fog', title: 'Pop quiz: Visibility study', text: 'Fog from the lake. You will hear them first.', from: 3, begin: (w) => { w.env.fog = 0.85; }, end: (w) => { w.env.fog = 0.15; } },
  { id: 'grace', title: 'Pop quiz: Grace period', text: 'First hour rules: double points for 40 seconds, nothing extra after.', from: 2 },
  { id: 'sprint', title: 'Pop quiz: Sports day', text: 'They all run. Points are doubled.', from: 4 },
  { id: 'nodown', title: 'Pop quiz: Full attendance', text: 'Nobody goes down this wave: 800 points each.', from: 3 },
  { id: 'fire', title: 'Pop quiz: Fire drill', text: 'Everyone gets three Molotovs. Use them.', from: 4, begin: (w) => { for (const p of w.players) p.molotovs = 3; } },
];

/** Endless mode's extras: the shops and counters are open all over campus, and the quizzes. */
export class NightShift {
  readonly ctx: Ctx;
  private quiz: Quiz | null = null;
  private lastWave = 0;
  private downs = 0;
  private startT = 0;
  private recent: string[] = [];
  /** how long the team has been up on the 13th floor */
  private topT = 0;

  constructor(private w: World) {
    this.ctx = new Ctx(w);
    const c = this.ctx, N = S.night;
    w.shared.music = 'tension';
    workbench(c, 'bench', N.workbench);
    PERK_IDS.forEach((k, i) => perkCounter(c, k, N.perks[i]));
    const boxes = c.shuffle(S.lostFound);
    lostFound(c, 'lf_a', boxes[0]);
    ammoBox(c, 'ammo_n', N.ammo);
    vestRail(c, 'vest', N.vest);
    squadLocker(c, 'squad_kit', N.lockers);
    S.sirens.forEach((s, i) => siren(c, `siren${i}`, s));
    S.cans.forEach((s, i) => canCrate(c, `cans${i}`, s));
    this.restock();
  }

  /** Fresh things to find between waves. */
  private restock(): void {
    const w = this.w;
    for (const id of Object.keys(w.shared.things)) if (id.startsWith('search')) w.removeThing(id);
    // the 13th floor is worth the ride: the canteen's stores, and every third wave a full crate
    const up = ([s, d]: readonly number[]): [number, number, number] => { const [x, z] = bePt(s, d); return [x, BE_TOP.y, z]; };
    BE_TOP.loot.forEach((q, i) => searchSpot(this.ctx, `search${w.wave}_top${i}`, { pos: up(q), yaw: 0 }, ['Search the canteen store', 'Search the till', 'Search the cook\'s locker', 'Search the crates'][i % 4]));
    if (w.wave % 4 === 2) riotCrate(this.ctx, 'opera_crate', S.operaCrate);
    if (w.wave % 3 === 0) {
      const id = 'top_crate';
      w.removeThing(id);
      w.addThing({ id, prop: 'supply_drop', pos: up(BE_TOP.station.at), yaw: BE_TOP.station.yaw, label: 'Open the relief crate', hold: 1.5, glow: true, r: 2.2 }, () => {
        for (const p of w.players) { p.grenades = Math.max(p.grenades, 4); p.heals = 3; p.scrap += 3; for (const q of p.weapons) { const d = slotDef(q); if (d.kind === 'gun') { q.reserve = d.reserve; q.mag = d.mag; } } }
        w.events.emit('message', { text: 'Guns full, grenades, medkits and 3 scrap for everyone', kind: 'good' });
        w.removeThing(id);
        return true;
      });
    }
    this.ctx.shuffle(S.search).slice(0, 14).forEach((s, i) => searchSpot(this.ctx, `search${w.wave}_${i}`, s, s.what));
  }

  update(dt: number): void {
    const w = this.w;
    this.ctx.tick(dt);
    // whoever holds out up there gets visitors by lift as well as by the stairs
    if (w.state === 'active' && w.players.some((p) => p.alive && Lift.top(p.pos))) {
      this.topT += dt;
      if (this.topT > 42 && w.lift.state.phase === 'open') { if (w.lift.state.at === 1) w.lift.send(0); else if (w.lift.send(1, 5 + w.players.length)) this.topT = 0; }
    } else this.topT = 0;
    if (w.state === 'active' && w.wave !== this.lastWave) {
      this.lastWave = w.wave;
      this.startT = w.time;
      w.shared.music = 'horde';
      this.downs = w.players.reduce((n, p) => n + p.downs, 0);
      if (w.wave >= 2 && w.wave % 2 === 0) {
        const pool = QUIZZES.filter((q) => q.from <= w.wave && !this.recent.includes(q.id));
        this.quiz = this.ctx.pickOne(pool.length ? pool : QUIZZES);
        this.recent = [...this.recent, this.quiz.id].slice(-3);
        this.quiz.begin?.(w);
        w.shared.quiz = { title: this.quiz.title, text: this.quiz.text };
        w.events.emit('message', { text: this.quiz.text, kind: 'warn' });
      }
      else w.assignments.next();
      w.quizRule = this.quiz?.id ?? '';
      w.touch();
    } else if (w.quizRule === 'grace' && w.time - this.startT > 40) {
      w.quizRule = '';
      w.events.emit('message', { text: 'Grace period over. Attendance closed.', kind: 'info' });
    } else if (w.state === 'prep' && w.shared.music === 'horde') {
      w.shared.music = 'explore';
      w.assignments.close(true);
      const q = this.quiz;
      if (q) {
        q.end?.(w);
        const clean = q.id !== 'nodown' || w.players.reduce((n, p) => n + p.downs, 0) === this.downs;
        for (const p of w.players) { if (clean) w.addPoints(p, q.id === 'nodown' ? 800 : 400, 'Quiz passed'); p.scrap += clean ? 3 : 1; }
        w.events.emit('message', { text: clean ? 'Quiz passed: points and 3 scrap' : 'Quiz failed. Attempt recorded.', kind: clean ? 'good' : 'info' });
      } else for (const p of w.players) p.scrap += 1;
      this.quiz = null;
      w.quizRule = '';
      w.shared.quiz = null;
      this.restock();
      w.touch();
    }
  }
}
