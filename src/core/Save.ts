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

export interface CampaignSave { checkpoint: Checkpoint | null; difficulty: Difficulty; /** furthest chapter reached (0-based): may be started directly */ unlocked: number; best: { sgpa: number; time: number; grade: string } | null }

export function loadCampaign(): CampaignSave {
  const none: CampaignSave = { checkpoint: null, difficulty: 'core', unlocked: 0, best: null };
  try { const raw = localStorage.getItem(KEY); const c: CampaignSave = raw ? { ...none, ...JSON.parse(raw) } : none; return ALL_OPEN ? { ...c, unlocked: 4 } : c; } catch { return none; }
}
export function saveCampaign(p: Partial<CampaignSave>): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadCampaign(), ...p })); } catch { /* storage unavailable */ }
}
