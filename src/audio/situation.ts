/** What is going on, in the terms of the score. The script sends moods (world.shared.music); scenes and objectives refine them. */
import { SCENES } from '../sim/campaign/scenes';
import type { World } from '../sim/World';

export type Situation = 'menu' | 'intro' | 'explore' | 'tension' | 'horde' | 'exam' | 'safe' | 'hunt' | 'fight' | 'booth' | 'escort' | 'ending' | 'credits' | 'death' | 'none';

/** the morning ends with the first shot of the news */
const NEWS = ((): number => { let t = 0; for (const s of SCENES.intro?.shots ?? []) { if (s.news) return t; t += s.d; } return 48.5; })();

export function situationOf(w: World): Situation {
  const sh = w.shared, scene = sh.scene, m = sh.music, on = (id: string): boolean => sh.objectives.some((o) => o.id === id && !o.done);
  if (scene) {
    if (scene.id === 'intro') return w.time - scene.t0 < NEWS ? 'intro' : 'none';
    if (scene.id === 'booth') return 'booth';
    if (scene.id === 'finale') return 'ending';
    if (scene.id === 'bossdown') return 'none';
  }
  if (m === 'boss' || (sh.boss && m !== 'none')) return 'fight';
  if (m === 'horde') return 'horde';
  if (m === 'finale') return on('escort') ? 'escort' : on('bay') ? 'horde' : 'ending';
  // the one dose: the script goes silent for it
  if (m === 'none') return sh.mode === 'campaign' && sh.chapter === 4 && !on('quad') ? 'booth' : 'none';
  if (m === 'tension' && on('air')) return 'exam';
  if (m === 'menu') return 'none';
  const p = w.player;
  if (p && w.zombies.some((z) => z.type === 'proctor' && z.alive && !z.dormant && z.pos.distanceTo(p.pos) < 38)) return 'hunt';
  return m;
}
/** 0, then 1 when the Proctor has lost four tenths of his health */
export const stageOf = (w: World): number => (w.shared.boss && w.shared.boss.hp < w.shared.boss.max * 0.6 ? 1 : 0);
