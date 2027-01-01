import type { ShotDef } from '../sim/campaign/scenes';
import type { Shared } from '../sim/shared';
import type { World } from '../sim/World';

const el = (cls: string): HTMLElement => { const e = document.createElement('div'); e.className = cls; return e; };
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Everything the story draws flat on the screen: film bars, titles, the news graphics, fades, and decisions. */
export class StoryOverlay {
  readonly root = el('story');
  private fade = el('story-fade');
  private title = el('story-title');
  private news = el('story-news');
  private skip = el('story-skip');
  private choice = el('story-choice');
  private last = '';
  private lastChoice = '';

  constructor(parent: HTMLElement, private hud: HTMLElement) {
    this.root.append(el('story-bar top'), el('story-bar bot'), this.news, this.title, this.fade, this.skip);
    parent.insertBefore(this.root, hud); // subtitles stay on top of the film bars
    parent.append(this.choice);
  }

  shot(sh: ShotDef, t: number, s: NonNullable<Shared['scene']>, w: World, _dt: number): void {
    this.root.classList.add('on');
    this.hud.classList.add('cine');
    const [fi, fo] = sh.fade ?? [0, 0];
    let k = sh.black ? 1 : 0;
    if (fi) k = Math.max(k, 1 - t / fi);
    if (fo) k = Math.max(k, 1 - (sh.d - t) / fo);
    this.fade.style.opacity = Math.max(0, Math.min(1, k)).toFixed(3);
    this.root.classList.toggle('tv', !!sh.news);
    this.root.classList.toggle('lost', !!sh.cut && sh.d - t < 0.5);
    const key = `${s.id}|${s.t0}|${sh.a.p.join()}`;
    if (key !== this.last) {
      this.last = key;
      this.title.innerHTML = sh.title ? `<b>${esc(sh.title[0])}</b>${sh.title[1] ? `<span>${esc(sh.title[1])}</span>` : ''}` : '';
      this.title.classList.remove('on');
      void this.title.offsetWidth;
      this.title.classList.toggle('on', !!sh.title);
      this.news.innerHTML = sh.news ? `<i>${esc(sh.news.tag)}</i><b>${esc(sh.news.head)}</b><span>${esc(sh.news.sub)}</span><small>CITY NEWS 24</small>` : '';
      this.news.classList.toggle('on', !!sh.news);
    }
    const n = w.players.length;
    const text = n > 1 ? `Hold <kbd>E</kbd> to skip${s.skips.length ? ` (${s.skips.length} of ${n})` : ''}` : 'Hold <kbd>E</kbd> to skip';
    if (this.skip.innerHTML !== text) this.skip.innerHTML = text;
  }

  /** The story is over: the picture stays black until the marks come. */
  curtain = false;

  sceneOff(): void {
    this.root.classList.remove('tv', 'lost'); this.root.classList.toggle('on', this.curtain);
    this.hud.classList.toggle('cine', this.curtain); if (this.curtain) { this.skip.innerHTML = ''; this.title.classList.remove('on'); }
    this.fade.style.opacity = this.curtain ? '1' : '0';
    this.last = '';
  }

  /** The decision on the table: number keys vote, the bar runs out. */
  decide(w: World): void {
    const c = w.shared.choice, me = w.localPlayerId;
    this.choice.classList.toggle('on', !!c);
    if (!c) { this.lastChoice = ''; return; }
    const names = (i: number): string => w.players.filter((p) => p.id !== me && c.votes[p.id] === i).map((p) => `<em>${esc(p.name)}</em>`).join('');
    const html = `<h3>${esc(c.title)}</h3><ol>${c.options.map((o, i) => `<li class="${c.votes[me] === i ? 'mine' : ''}"><kbd>${i + 1}</kbd><div><b>${esc(o.label)}</b><span>${esc(o.text)}</span>${names(i)}</div></li>`).join('')}</ol><div class="time"><i></i></div>`;
    if (html !== this.lastChoice) { this.lastChoice = html; this.choice.innerHTML = html; }
    const bar = this.choice.querySelector<HTMLElement>('.time i');
    if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, (c.until - w.time) / (c.until - c.t0))).toFixed(3)})`;
  }
  off(): void { this.curtain = false; this.sceneOff(); this.choice.classList.remove('on'); this.lastChoice = ''; }
}
