import type { Objective, V3 } from '../shared';
import type { World } from '../World';
import type { Ctx, Gen } from './run';

/** Somebody who has shut themselves in, behind the barricade `rescue_<id>` (services.ts). */
export interface Shut { id: string; at: { pos: V3; what?: string } }

/**
 * How one comes to know of them. Whoever passes within `r` metres hears something, and the squad says what; those nobody has come near are
 * called in one after another in the third chapter, by whoever would know. What is still open when the last evening begins is said at once.
 */
const LEADS: Record<string, { r: number; near: string[]; call: (w: World, squad: boolean) => string[] }> = {
  leela: { r: 30, near: ['kn_leela'], call: (_, squad) => (squad ? ['kn_g_leela'] : []) },
  shanthamma: { r: 24, near: ['kn_shanta'], call: () => ['kn_m_shanta'] },
  kiran: { r: 40, near: ['kn_kiran', 'kn_kiran2'], call: () => ['kn_m_kiran'] },
  zoya: { r: 30, near: ['kn_zoya'], call: (w) => [w.shared.rescued.includes('irfan') ? 'kn_i_zoya' : 'kn_m_zoya'] },
};
const ORDER = ['leela', 'shanthamma', 'kiran', 'zoya'];

/** One side goal with a line for each door that somebody has told of, from the second chapter until the bell in the Quad. */
export function* knocking(c: Ctx, shut: Shut[]): Gen {
  const w = c.w, safe = (q: Shut) => w.shared.rescued.includes(q.id), over = () => w.boss.fight || w.shared.chapter > 4;
  const squad = () => w.survivors.some((s) => s.kind === 'npc' && !s.civil && s.alive);
  /** nobody is talking, and no infected who hunts is within `r` metres (the campus is never empty: a pause in a fight must do near a door) */
  const quiet = (r: number) => !c.engaged && c.silent && !w.hush && !w.shared.scene
    && !w.zombies.some((z) => z.alive && !z.dormant && w.players.some((p) => p.alive && Math.hypot(p.pos.x - z.pos.x, p.pos.z - z.pos.z) < r && Math.abs(p.pos.y - z.pos.y) < 4));
  let o: Objective | null = null, told: Shut[] = [], goals = 0, calm = 0, next = 45, chapter = 0;
  const tell = (qs: Shut[]): void => {
    if (!qs.length) return;
    for (const q of qs) c.flags[`kn_${q.id}`] = 1;
    told.push(...qs);
    const p = { count: [told.filter(safe).length, told.length] as [number, number], steps: told.map((q) => ({ text: q.at.what ?? '', at: q.at.pos, done: safe(q) })) };
    if (o) { c.marks(o, p); c.tip(`Somebody is shut in: ${qs.map((q) => q.at.what).join(', ')}`); } else {
      o = c.objective({ id: goals++ ? `knocking${goals}` : 'knocking', title: 'Somebody is shut in', detail: 'Hold [E] at the barricade, then fight off what the noise brings. Whoever you free helps in the lounge and gets on the bus', optional: true, ...p });
      c.marks(o);
    }
  };
  yield () => w.shared.chapter > 1;
  yield 5;
  tell(shut.filter((q) => c.flags[`kn_${q.id}`] && !safe(q))); // known before the game was left
  for (;;) {
    yield 0.5;
    const goal = o as Objective | null;
    if (over()) { if (goal) c.drop(goal); return; }
    if (goal) {
      told.forEach((q, i) => c.check(goal, i, safe(q)));
      const n = told.filter(safe).length;
      if (goal.count![0] !== n) c.update(goal, { count: [n, told.length] });
      if (n === told.length) { c.finish(goal); o = null; told = []; }
    }
    if (shut.every(safe)) return;
    // (a door that is open already needs no lead)
    const open = ORDER.flatMap((id) => shut.filter((q) => q.id === id && !safe(q) && !c.flags[`kn_${id}`] && w.shared.things[`rescue_${id}`]?.state === 'ready'));
    if (!open.length || !quiet(7)) continue;
    if (w.shared.chapter !== chapter) { chapter = w.shared.chapter; calm = 0; next = 45; } // (let them say first what this chapter is about)
    calm += 0.5;
    if (w.shared.chapter > 3) {
      if (calm < 20 || !quiet(13)) continue;
      if (squad()) yield* c.speak('kn_last');
      tell(open);
      continue;
    }
    const here = open.find((q) => c.near(q.at.pos, LEADS[q.id].r, 7));
    // the two at the PIL are for whoever comes for the battery, and the hostel yard is for Irfan's eyes: nobody calls those in while that may still happen
    const jobs = ['lab', 'air', 'bus'].filter((k) => c.marked(k)).length;
    const call = open.find((q) => (q.id === 'leela' ? true : q.id === 'zoya' ? w.shared.rescued.includes('irfan') || jobs > 1 : c.marked('bus')));
    if (here ? calm < 2 : !call || w.shared.chapter < 3 || calm < next || !quiet(13)) continue;
    const q = here ?? call!, L = LEADS[q.id], lines = here ? (squad() ? L.near : []) : L.call(w, squad());
    calm = here ? -8 : 0; // (two in the same house: not in one breath)
    next = 75;
    if (lines.length) yield* c.speak(...lines);
    tell([q]);
  }
}
