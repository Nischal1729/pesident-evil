import type { Checkpoint } from '../sim/campaign/run';

/** Campaign progress: one checkpoint per browser, written at the start of every chapter and at the marks inside the long ones (Ctx.mark). */
const KEY = 'pesident-evil.campaign.v1';

export type Difficulty = 'elective' | 'core' | 'honours';
export const DIFFICULTIES: Record<Difficulty, { name: string; text: string; count: number; danger: number }> = {
  elective: { name: 'Elective', text: 'Fewer of them, softer hits', count: 0.72, danger: 0.65 },
  core: { name: 'Core', text: 'As intended', count: 1, danger: 1 },
  honours: { name: 'Honours', text: 'More of them, and it hurts', count: 1.3, danger: 1.35 },
};

/** `?chapters` in the address opens every chapter, for reviewing and testing. */
const ALL_OPEN = new URLSearchParams(location.search).has('chapters');

export interface CampaignSave { checkpoint: Checkpoint | null; /** what the player had when each chapter began, by chapter (0-based): picking it again goes on from there */ starts?: (Checkpoint | null)[]; difficulty: Difficulty; /** furthest chapter reached (0-based): may be started directly */ unlocked: number; best: { sgpa: number; time: number; grade: string } | null }

export function loadCampaign(): CampaignSave {
  const none: CampaignSave = { checkpoint: null, difficulty: 'core', unlocked: 0, best: null };
  try { const raw = localStorage.getItem(KEY); const c: CampaignSave = raw ? { ...none, ...JSON.parse(raw) } : none; return ALL_OPEN ? { ...c, unlocked: 4 } : c; } catch { return none; }
}
export function saveCampaign(p: Partial<CampaignSave>): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadCampaign(), ...p })); } catch { /* storage unavailable */ }
}

const midway = (c: Checkpoint): boolean => Object.keys(c.flags).some((k) => k.startsWith('mid_'));
/** A new save point of the run; the one at the start of a chapter is also kept for the chapter list. */
export function keepCheckpoint(cp: Checkpoint, difficulty: Difficulty): void {
  const c = loadCampaign(), starts = [...(c.starts ?? [])];
  if (!midway(cp)) { while (starts.length < cp.chapter) starts.push(null); starts[cp.chapter] = cp; }
  saveCampaign({ checkpoint: cp, starts, difficulty, unlocked: Math.max(c.unlocked, cp.chapter) });
}
/** Whoever was let out of a locked room, or found at the torch, stays found whatever happens after; the others belong to a choice or a mission that is played again. */
const STAY = ['leela', 'shanthamma', 'zoya', 'kiran', 'irfan'];
/** What is not lost with a try, or by leaving between two save points: the time it took, the people found and the files read. */
export function keepRun(chapter: number, now: { time: number; rescued: string[]; notes: string[]; flags: Record<string, number> }): void {
  const c = loadCampaign(), cp = c.checkpoint;
  if (cp?.chapter !== chapter) return;
  const found = now.rescued.filter((r) => STAY.includes(r)), told = Object.fromEntries(Object.entries(now.flags).filter(([k]) => k.startsWith('kn_'))); // (and who one has heard of: sim/campaign/knocking.ts)
  const on = (q: Checkpoint): Checkpoint => ({ ...q, flags: { ...q.flags, ...told }, time: Math.max(q.time, now.time), rescued: [...new Set([...q.rescued, ...found])], notes: [...new Set([...q.notes, ...now.notes])] });
  saveCampaign({ checkpoint: on(cp), starts: c.starts?.map((q, i) => (q && i === chapter ? on(q) : q)) });
}
/** The player's own state at the start of a chapter, when they have been there (a save from before this was kept: what it has). */
export function chapterStart(i: number): Checkpoint | undefined {
  const c = loadCampaign(), cp = c.checkpoint;
  if (i < 1) return undefined; // (the first one is a new run)
  if (c.starts?.[i]) return c.starts[i]!;
  return cp?.chapter === i ? { ...cp, at: undefined, flags: Object.fromEntries(Object.entries(cp.flags).filter(([k]) => !k.startsWith('mid_'))) } : undefined;
}
