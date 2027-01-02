import type { Survivor } from '../actors';
import type { World } from '../World';
import { NOTES } from './script';

/** The end of the campaign, marked the way this campus marks everything. */
export interface GradeRow { code: string; title: string; credits: number; grade: string; points: number; detail: string }
export interface GradeSheet { name: string; rows: GradeRow[]; sgpa: number; grade: string; time: number; rescued: string[]; /** who did not answer, and where they can be found */ missing: [string, string][]; /** played from this chapter on (1-based), or 0 */ from: number; line: string; team: { name: string; kills: number; downs: number; you: boolean }[] }

const LETTERS: [number, string][] = [[10, 'S'], [9, 'A'], [8, 'B'], [7, 'C'], [6, 'D'], [5, 'E'], [0, 'F']];
const letter = (p: number): [string, number] => { for (const [v, l] of LETTERS) if (p >= v) return [l, v]; return ['F', 0]; };
/** 10 at `best`, 5 at `pass`, linear between and a little below. */
const score = (v: number, pass: number, best: number): number => Math.max(4, Math.min(10, Math.floor(5 + ((v - pass) / (best - pass)) * 5 + 1e-6)));

/** How much of the night is left when a chapter begins. */
const SHARE = [1, 0.84, 0.72, 0.22, 0.12];
const WHERE: [string, string][] = [
  ['divya', 'Let her in at the main gate, chapter 1'], ['leela', 'Shut in the first aid tent by the main gate'], ['shanthamma', 'Shut in the store below the PIL'], ['zoya', 'Shut in the hostel yard, at the end of the alley'], ['kiran', 'Shut in the Robotics lab above the PIL'],
  ['irfan', 'The torch on the 13th floor of BE, chapter 3'], ['meera', 'Take her the dose, chapter 4'], ['six', 'Hold the gate for them, chapter 5'],
];

export function gradeSheet(w: World, p: Survivor, time: number, from = 0): GradeSheet {
  const row = (code: string, title: string, credits: number, pts: number, detail: string): GradeRow => { const [g, gp] = letter(pts); return { code, title, credits, grade: g, points: gp, detail }; };
  const acc = p.kills ? p.headshots / p.kills : 0;
  const k = SHARE[from] ?? 1, have = w.shared.rescued, mins = time / 60; // (somebody who listens and looks around takes about two hours: a B)
  const rows = [
    row('UE25ZB501', 'Applied Pest Control', 4, score(p.kills, 60 * k, 320 * k), `${p.kills} infected put down`),
    row('UE25ZB502', 'Human Anatomy (Practical)', 4, score(acc, 0.12, 0.55), `${Math.round(acc * 100)}% headshots`),
    row('UE25ZB503', 'Occupational Safety', 4, score(-p.downs, -8, 0), p.downs ? `down ${p.downs} time${p.downs === 1 ? '' : 's'}` : 'never down'),
    row('UE25ZB504', 'Time Management', 3, score(-mins, -210 * k, -75 * k), `${Math.floor(mins)} min`),
    row('UE25ZB505', 'Attendance', 5, score((w.shared.attendance?.[0] ?? 0) / (w.shared.attendance?.[1] ?? 1), 0.45, 1), `${w.shared.attendance?.[0] ?? 0} of ${w.shared.attendance?.[1] ?? 0} present`),
    row('UE25ZB506', 'Library Studies', 2, score(w.shared.notes.length, 1, Object.keys(NOTES).length - 1), `${w.shared.notes.length} of ${Object.keys(NOTES).length} files`),
  ];
  const cr = rows.reduce((n, r) => n + r.credits, 0);
  const sgpa = Math.round((rows.reduce((n, r) => n + r.credits * r.points, 0) / cr) * 100) / 100;
  const line = sgpa >= 9.5 ? 'Distinction. Please apply for the invigilator vacancy.' : sgpa >= 8 ? 'First class. The bus is proud of you.' : sgpa >= 6.5 ? 'Passed. Barely anybody saw the third floor.' : 'Passed with grace marks. Attendance: present.';
  return {
    name: p.name, rows, sgpa, grade: letter(sgpa)[0], time, rescued: [...have], missing: WHERE.filter(([id]) => !have.includes(id)), from: from && from + 1, line,
    team: w.players.map((q) => ({ name: q.name, kills: q.kills, downs: q.downs, you: q === p })).sort((a, b) => b.kills - a.kills),
  };
}
