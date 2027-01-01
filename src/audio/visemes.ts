/**
 * What a mouth does while a line is spoken. The words are known (the script), so they are turned into sounds by rule, and the sounds are laid on
 * the recording: hissing where it hisses, lips shut where the voice breaks off, vowels where it is loud (one pass of dynamic programming over
 * four bands of the sound). Worked out when a line starts (a few milliseconds), so a line that is recorded again never needs a new file.
 */
export const VISEMES = ['PP', 'FF', 'TH', 'DD', 'CH', 'SS', 'RR', 'aa', 'E', 'I', 'O', 'U'] as const;
export type Viseme = (typeof VISEMES)[number];

/** One sound: from, to (seconds), place in VISEMES (-1: nothing to see), how much of it */
export interface Sound { a: number; b: number; v: number; k: number; vowel: boolean }

/** How a sound is heard: vowel, voiced and soft, hiss, weak hiss, closure, silence */
type Kind = 'V' | 'N' | 'S' | 'F' | 'P' | '_';
/** sound → [viseme, second viseme of a glide, kind, usual length in ms, how far the mouth goes] */
const PH: Record<string, [Viseme | '', Viseme | '', Kind, number, number]> = {
  _: ['', '', '_', 120, 0],
  p: ['PP', '', 'P', 85, 1], b: ['PP', '', 'P', 70, 1], m: ['PP', '', 'N', 75, 1],
  f: ['FF', '', 'F', 95, 1], v: ['FF', '', 'F', 65, 0.9], T: ['TH', '', 'F', 75, 0.9], D: ['TH', '', 'N', 45, 0.7],
  t: ['DD', '', 'P', 70, 0.7], d: ['DD', '', 'P', 55, 0.7], n: ['DD', '', 'N', 60, 0.65], l: ['DD', '', 'N', 60, 0.8], k: ['DD', '', 'P', 80, 0.35], g: ['DD', '', 'P', 60, 0.35], N: ['DD', '', 'N', 70, 0.3], h: ['aa', '', 'F', 50, 0.3],
  C: ['CH', '', 'S', 110, 1], S: ['CH', '', 'S', 110, 1], J: ['CH', '', 'S', 80, 0.9], s: ['SS', '', 'S', 100, 0.9], z: ['SS', '', 'S', 75, 0.8],
  r: ['RR', '', 'N', 60, 0.8], w: ['U', '', 'N', 60, 1], y: ['I', '', 'N', 50, 0.8],
  a: ['aa', '', 'V', 130, 1], A: ['aa', '', 'V', 95, 0.8], '@': ['E', '', 'V', 55, 0.45], e: ['E', '', 'V', 90, 0.95], i: ['I', '', 'V', 70, 0.8], E: ['I', '', 'V', 110, 1], o: ['O', '', 'V', 110, 0.95], u: ['U', '', 'V', 75, 0.75], U: ['U', '', 'V', 120, 1],
  R: ['RR', '', 'V', 110, 0.9], '1': ['aa', 'I', 'V', 150, 1], '2': ['aa', 'U', 'V', 150, 1], '3': ['E', 'I', 'V', 130, 1], '4': ['O', 'U', 'V', 130, 1], '5': ['O', 'I', 'V', 150, 1],
};
/** words the rules get wrong and that are said all the time (and names) */
const WORDS: Record<string, string> = {
  the: 'D@', a: '@', i: '1', of: '@v', to: 'tu', do: 'dU', you: 'yU', your: 'yor', are: 'ar', was: 'woz', were: 'wR', is: 'iz', his: 'hiz', as: 'Az', has: 'hAz', one: 'wAn', once: 'wAns', two: 'tU', who: 'hU', what: 'wot', where: 'wer', there: 'Der', their: 'Der', they: 'D3', this: 'Dis', that: 'DAt', then: 'Den', than: 'DAn', them: 'Dem', these: 'DEz', those: 'D4z', with: 'wiD', other: 'ADR', mother: 'mADR', father: 'faDR', brother: 'brADR',
  have: 'hAv', give: 'giv', live: 'liv', come: 'kAm', some: 'sAm', done: 'dAn', none: 'nAn', love: 'lAv', said: 'sed', says: 'sez', people: 'pEp@l', door: 'dor', floor: 'flor', four: 'for', blood: 'blAd', could: 'kud', would: 'wud', should: 'Sud', know: 'n4', knew: 'nyU', now: 'n2', how: 'h2', down: 'd2n', town: 't2n', go: 'g4', no: 'n4', so: 's4', we: 'wE', he: 'hE', she: 'SE', me: 'mE', be: 'bE', my: 'm1', by: 'b1', eye: '1', eyes: '1z', any: 'enE', many: 'menE', only: '4nlE', again: '@gen', please: 'plEz', water: 'wotR', minute: 'minit', minutes: 'minits', hour: '2R', hours: '2Rz', put: 'put', full: 'ful', doctor: 'doktR', sir: 'sR', madam: 'mAdAm', okay: '4k3', undo: 'AndU', bye: 'b1', die: 'd1', dead: 'ded', head: 'hed', read: 'rEd', ready: 'redE', instead: 'insted', bread: 'bred', move: 'mUv', lose: 'lUz', whole: 'h4l', company: 'kAmp@nE', yes: 'yes', sure: 'Sor', woman: 'wum@n', women: 'wimin', busy: 'bizE', from: 'from', want: 'wont', laugh: 'laf', enough: 'inAf', through: 'TrU', though: 'D4', thought: 'Tot', listen: 'lis@n', answer: 'ansR', heart: 'hart', friend: 'frend', friends: 'frendz', college: 'koliJ', campus: 'kAmp@s', bus: 'bAs', sorry: 'sorE', everyone: 'evrEwAn', everybody: 'evrEbodE', nobody: 'n4b@dE', somebody: 'sAmb@dE', amma: 'Ama', appa: 'Apa', anna: 'Ana', akka: 'Aka', rahul: 'rahul', ananya: '@nAnya', manjunath: 'mAnjunat', meera: 'mEra', leela: 'lEla', kiran: 'kir@n', zoya: 'z5a', divya: 'divya', kamath: 'kamAt', shanthamma: 'SantAma', basavaraj: 'bAs@varaJ', irfan: 'irfan', nasreen: 'nasrEn', hegde: 'hegde', basavanna: 'bAs@vana', proctor: 'proktR', idea: '1dEa', eight: '3t', machine: 'm@SEn', machines: 'm@SEnz', girl: 'gRl', work: 'wRk', word: 'wRd', words: 'wRdz', world: 'wRld', early: 'RlE', heard: 'hRd', learn: 'lRn', great: 'gr3t', open: '4p@n', over: '4vR', both: 'b4T', most: 'm4st', old: '4ld', cold: 'k4ld', hold: 'h4ld', told: 't4ld',
};
/** spelling → sounds, longest first; `^` start of the word, `$` its end, `+` a consonant and e behind (long vowel) */
const RULES: [string, string][] = ([
  ['tion', 'S@n'], ['sion', 'J@n'], ['cious', 'S@s'], ['ture', 'CR'], ['ough', 'o'], ['augh', 'o'], ['ight', '1t'], ['eigh', '3'], ['igh', '1'], ['tch', 'C'], ['dge', 'J'], ['sch', 'sk'], ['ies$', 'Ez'], ['ied$', '1d'], ['ing$', 'iN'], ['ould', 'ud'],
  ['ear', 'Er'], ['eer', 'Er'], ['air', 'er'], ['are$', 'er'], ['ore$', 'or'], ['our', 'or'], ['oor', 'or'], ['ire$', '1r'], ['ure$', 'yor'], ['ed$', 'd'], ['es$', 'z'], ['le$', '@l'], ['ey$', 'E'],
  ['ch', 'C'], ['sh', 'S'], ['th', 'T'], ['ph', 'f'], ['wh', 'w'], ['ck', 'k'], ['ng', 'N'], ['qu', 'kw'], ['^kn', 'n'], ['^wr', 'r'], ['gh', ''], ['mb$', 'm'], ['bb', 'b'], ['cc', 'k'], ['dd', 'd'], ['ff', 'f'], ['gg', 'g'], ['ll', 'l'], ['mm', 'm'], ['nn', 'n'], ['pp', 'p'], ['rr', 'r'], ['ss', 's'], ['tt', 't'], ['zz', 'z'],
  ['ee', 'E'], ['ea', 'E'], ['oo', 'U'], ['ou', '2'], ['ow$', '4'], ['ow', '2'], ['oa', '4'], ['oi', '5'], ['oy', '5'], ['ai', '3'], ['ay', '3'], ['ei', '3'], ['ie', 'E'], ['au', 'o'], ['aw', 'o'], ['ew', 'yU'], ['ue', 'U'], ['ui', 'U'],
  ['ar', 'ar'], ['er', 'R'], ['ir', 'R'], ['ur', 'R'], ['or', 'or'], ['a+', '3'], ['e+', 'E'], ['i+', '1'], ['o+', '4'], ['u+', 'U'], ['e$', ''], ['y$', 'E'], ['o$', '4'], ['a$', '@'], ['i$', 'E'],
  ['ce', 's'], ['ci', 'si'], ['cy', 's1'], ['ge', 'J'], ['a', 'A'], ['b', 'b'], ['c', 'k'], ['d', 'd'], ['e', 'e'], ['f', 'f'], ['g', 'g'], ['h', 'h'], ['i', 'i'], ['j', 'J'], ['k', 'k'], ['l', 'l'], ['m', 'm'], ['n', 'n'], ['o', 'o'], ['p', 'p'], ['q', 'k'], ['r', 'r'], ['s$', 'z'], ['s', 's'], ['t', 't'], ['u', 'A'], ['v', 'v'], ['w', 'w'], ['x', 'ks'], ['^y', 'y'], ['y', 'i'], ['z', 'z'],
] as [string, string][]).sort((a, b) => b[0].replace(/[\^$+]/, '').length - a[0].replace(/[\^$+]/, '').length || +/[\^$+]/.test(b[0]) - +/[\^$+]/.test(a[0]));
const NUM = ['zEr4', 'wAn', 'tU', 'TrE', 'for', 'f1v', 'siks', 'sev@n', '3t', 'n1n'];
/** letters said one by one (PES, GJB, UPS) */
const LETTER: Record<string, string> = { A: '3', B: 'bE', C: 'sE', D: 'dE', E: 'E', F: 'ef', G: 'JE', H: '3C', I: '1', J: 'J3', K: 'k3', L: 'el', M: 'em', N: 'en', O: '4', P: 'pE', Q: 'kyU', R: 'ar', S: 'es', T: 'tE', U: 'yU', V: 'vE', W: 'dAb@lyU', X: 'eks', Y: 'w1', Z: 'zed' };

function word(raw: string): string {
  if (/^\d+$/.test(raw)) return [...raw].map((d) => NUM[+d]).join('');
  if (/^[A-Z]{2,4}$/.test(raw) && (raw.length < 4 || !/[AEIOU]/.test(raw)) && !['NO', 'GO', 'UP', 'THE', 'AND', 'NOT', 'YOU', 'RUN', 'OUT'].includes(raw)) return [...raw].map((c) => LETTER[c]).join('');
  let w = raw.toLowerCase(), tail = '';
  const cut = /^(.+?)'(s|m|re|ll|ve|d|t)$/.exec(w);
  if (cut) { w = cut[1]; tail = { s: 'z', m: 'm', re: 'r', ll: 'l', ve: 'v', d: 'd', t: 't' }[cut[2]]!; }
  w = w.replace(/[^a-z]/g, '');
  if (WORDS[w]) return WORDS[w] + tail;
  let out = '';
  for (let i = 0; i < w.length;) {
    let hit = false;
    for (const [pat, to] of RULES) {
      const start = pat[0] === '^', end = pat.endsWith('$'), long = pat.endsWith('+'), p = pat.replace(/[\^$+]/, '');
      if (!w.startsWith(p, i) || (start && i) || (end && i + p.length !== w.length)) continue;
      if (long && !/^[bcdfgklmnprstvz]e(s|d|r|ly)?$/.test(w.slice(i + 1))) continue;
      if (end && p === 'e' && !/[aeiouy]/.test(w.slice(0, i))) { out += 'E'; i++; hit = true; break; }
      out += to; i += p.length; hit = true; break;
    }
    if (!hit) i++;
  }
  return out + tail;
}

/** The sounds of a sentence; `_` a short gap between words that may be missing, `.` a pause. */
export function sounds(text: string): string {
  let s = '.';
  for (const m of text.matchAll(/[A-Za-z0-9']+|[.,;:!?…—-]+/g)) s += /[A-Za-z0-9]/.test(m[0]) ? `${word(m[0])}_` : '.';
  return s.replace(/[_.]*\.[_.]*/g, '.').replace(/_$/, '.').replace(/(.)\1/g, (q, c: string) => (c === '.' || c === '_' ? c : q)).replace(/[^.]/g, (c) => (PH[c] ? c : '')); // (a slip in the table is a silent sound, not an error)
}

const STEP = 0.0125;
/** Loudness and the share of hiss, every STEP seconds. */
function listen(d: Float32Array, rate: number): { e: Float32Array; h: Float32Array; n: number } {
  const n = Math.floor(d.length / (STEP * rate)), e = new Float32Array(n), h = new Float32Array(n), hop = STEP * rate;
  // one-pole filters: what is below ~900 Hz, and what is above ~3.6 kHz
  const k1 = 1 - Math.exp((-2 * Math.PI * 900) / rate), k2 = 1 - Math.exp((-2 * Math.PI * 3600) / rate);
  let a = 0, b = 0, c = 0, i = 0, top = 1e-7;
  for (let f = 0; f < n; f++) {
    let all = 0, lo = 0, hi = 0;
    for (const to = Math.min(d.length, Math.round((f + 1) * hop)); i < to; i++) { const x = d[i]; a += (x - a) * k1; b += (x - b) * k2; c += (x - b - c) * k2; const u = x - b - c * 0.5; all += x * x; lo += a * a; hi += u * u; }
    e[f] = all / hop; h[f] = hi / (hi + lo * 0.5 + 1e-9);
    if (e[f] > top) top = e[f];
  }
  for (let f = 0; f < n; f++) e[f] = Math.min(1, Math.max(0, 1 + (10 * Math.log10(e[f] / top + 1e-9) + 3) / 37)); // 1: loud, 0: 40 dB below the loudest
  return { e, h, n };
}

/** What a stretch of sound costs when it is taken for a kind (per step). */
const COST: Record<Kind, (e: number, h: number) => number> = {
  V: (e, h) => (1 - e) * 2.6 + Math.max(0, h - 0.35) * 3.2,
  N: (e, h) => Math.abs(e - 0.72) * 1.9 + h * 1.6,
  S: (e, h) => (1 - h) * 2.4 + Math.max(0, 0.35 - e) * 2,
  F: (e, h) => Math.abs(e - 0.45) * 1.5 + Math.max(0, 0.5 - h) * 0.8,
  P: (e) => Math.max(0, e - 0.12) * 1.9,
  _: (e) => e * 3.4,
};
const KINDS: Kind[] = ['V', 'N', 'S', 'F', 'P', '_'];

const put = (out: Sound[], p: string, a: number, b: number, loud: number): void => {
  const [v, v2, kind, , k] = PH[p], w = kind === 'V' ? k * (0.55 + 0.6 * loud) : k, vowel = kind === 'V';
  if (!v) return;
  if (v2) { const m = a + (b - a) * 0.55; out.push({ a, b: m, v: VISEMES.indexOf(v), k: w, vowel }, { a: m, b, v: VISEMES.indexOf(v2), k: w * 0.9, vowel }); } else out.push({ a, b, v: VISEMES.indexOf(v), k: w, vowel });
};

/** The sounds of a line laid on its recording. */
export function align(buf: { getChannelData(c: number): Float32Array; sampleRate: number; duration: number }, text: string): Sound[] {
  const { e, h, n } = listen(buf.getChannelData(0), buf.sampleRate), seq = [...sounds(text)], S = seq.length, out: Sound[] = [];
  if (S < 3 || n < 8) return out;
  const sum = KINDS.map((k) => { const s = new Float32Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + COST[k](e[i], h[i]); return s; });
  let quiet = 0;
  for (let i = 0; i < n; i++) if (e[i] < 0.12) quiet++;
  const usual = seq.reduce((a, p) => a + (p === '.' || p === '_' ? 0 : PH[p]?.[3] ?? 0), 0) / 1000, pace = Math.min(1.8, Math.max(0.55, ((n - quiet) * STEP) / Math.max(0.1, usual))); // how slowly they speak
  let D = new Float32Array(n + 1).fill(1e9), N = new Float32Array(n + 1);
  D[0] = 0;
  const from = new Int16Array(S * (n + 1)).fill(-1);
  for (let s = 0; s < S; s++) {
    const p = seq[s], F = from.subarray(s * (n + 1), (s + 1) * (n + 1));
    N.fill(1e9);
    if (p === '.' || p === '_') { // silence: as long as it likes, or not at all
      const q = sum[5], skip = p === '.' ? 0.6 : 0, open = p === '.' ? 0 : 0.5;
      let best = 1e9, at = 0;
      for (let t = 0; t <= n; t++) { if (D[t] + open - q[t] < best) { best = D[t] + open - q[t]; at = t; } N[t] = best + q[t]; F[t] = at; if (D[t] + skip <= N[t]) { N[t] = D[t] + skip; F[t] = t; } }
    } else {
      const [, , kind, ms] = PH[p], q = sum[KINDS.indexOf(kind)], L = (ms / 1000 / STEP) * pace, a = Math.max(1, Math.round(L * 0.35)), b = Math.max(a + 2, Math.round(L * 2.6)), pen = new Float32Array(b + 1);
      for (let d = a; d <= b; d++) pen[d] = Math.log(d / L) ** 2 * 1.5;
      for (let t = a; t <= n; t++) { let best = 1e9, at = -1; for (let d = a; d <= b && d <= t; d++) { const c = D[t - d] + q[t] - q[t - d] + pen[d]; if (c < best) { best = c; at = t - d; } } N[t] = best; F[t] = at; }
    }
    const x = D; D = N; N = x;
  }
  if (D[n] >= 1e8) return spread(text, buf.duration);
  for (let s = S - 1, t = n; s >= 0; s--) {
    const a = from[s * (n + 1) + t], p = seq[s];
    if (p !== '.' && p !== '_') { let l = 0; for (let i = a; i < t; i++) l = Math.max(l, e[i]); put(out, p, a * STEP, t * STEP, Math.max(0, (l - 0.45) / 0.55)); }
    t = a;
  }
  return out.reverse();
}

/** Without a recording: the sounds one after the other in the time the line has. */
export function spread(text: string, seconds: number): Sound[] {
  const seq = [...sounds(text)].filter((p) => p !== '_'), len = (p: string): number => (p === '.' ? 0.22 : (PH[p]?.[3] ?? 60) / 1000), all = seq.reduce((a, p) => a + len(p), 0) || 1, k = Math.min(1.3, seconds / all), out: Sound[] = [];
  let t = 0;
  for (const p of seq) { const d = len(p) * k; if (p !== '.') put(out, p, t, t + d, 0.6); t += d; }
  return out.sort((a, b) => a.a - b.a);
}

/** The mouth at second `t`: weights in VISEMES order. Lips are early for what they have to shape, and shut completely for p, b and m. */
export function mouthAt(s: Sound[], t: number, out: Float32Array): void {
  out.fill(0);
  let lo = 0, hi = s.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (s[m].b < t - 0.1) lo = m + 1; else hi = m; }
  let shut = 0, bite = 0, sum = 0;
  for (let i = lo; i < s.length && s[i].a < t + 0.14; i++) {
    const q = s[i], name = VISEMES[q.v], round = name === 'U' || name === 'O' || name === 'CH', inn = name === 'PP' ? 0.055 : round ? 0.12 : q.vowel ? 0.075 : 0.05, off = name === 'PP' ? 0.045 : q.vowel ? 0.085 : 0.05;
    const w = Math.min(1, Math.max(0, (t - q.a + inn) / inn), Math.max(0, (q.b + off - t) / off)), e = w * w * (3 - 2 * w) * q.k;
    if (e <= 0) continue;
    if (name === 'PP') shut = Math.max(shut, e); else if (name === 'FF') bite = Math.max(bite, e); else { out[q.v] = Math.max(out[q.v], e); }
  }
  for (let i = 0; i < out.length; i++) sum += out[i];
  const k = (1 - shut) * (1 - bite * 0.8) / Math.max(1, sum / 1.05);
  for (let i = 0; i < out.length; i++) out[i] *= k;
  out[0] = shut; out[1] = bite * (1 - shut);
}
