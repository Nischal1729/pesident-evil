import { builtInGpu } from '../core/autoQuality';
import { HAIR_COLORS, PANTS_COLORS, SHIRT_COLORS, SHOE_COLORS, SKIN_TONES } from '../core/Profile';
import { loadHighScore, type Quality, type Settings } from '../core/Settings';
import { chapterStart, DIFFICULTIES, loadCampaign, type Difficulty } from '../core/Save';
import type { StartOptions } from '../core/Game';
import { CHAPTER_LIST, RESCUE_NAMES } from '../sim/campaign/list';
import type { GradeSheet } from '../sim/campaign/grades';
import { GUIDE } from './hints';
import { iceConfig } from '../net/ice';
import { checkNetwork, describeNetwork } from '../net/netcheck';
import { MAX_PLAYERS, type Profile, type RosterEntry } from '../net/protocol';
import { VERSION_TEXT } from '../net/version';

export type MenuScreen = 'loading' | 'main' | 'pause' | 'settings' | 'controls' | 'gameover' | 'character' | 'coop' | 'lobby' | 'campaign' | 'ending' | 'none';

export interface MenuCallbacks {
  onPlay: (o: StartOptions) => void;
  onResume: () => void;
  onQuitToMenu: () => void;
  onRestart: () => void;
  onSettings: (s: Settings) => void;
  onProfile: (p: Profile) => void;
  onScreen: (s: MenuScreen) => void;
  onHost: () => void;
  onJoin: (code: string) => void;
  onStartCoop: (o: StartOptions) => void;
  onCloseNote: () => void;
  onLeaveRoom: () => void;
}

/** What the lobby screen shows (set by Game). */
export interface LobbyView {
  role: 'host' | 'client';
  code: string;
  players: RosterEntry[];
  status: string;
  inGame: boolean;
}

/** One leaderboard row (co-op game over). */
export interface BoardRow { name: string; score: number; kills: number; you: boolean; color: string }

const CONTROLS: [string, string][] = [
  ['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump, climb'], ['Space + A / S / D', 'Dodge'], ['Left / right mouse', 'Fire / aim'], ['R', 'Reload (again in the marked band: faster)'],
  ['V', 'Bat shove'], ['G', 'Throw'], ['B', 'Swap grenade / Molotov / can'], ['H', 'Heal'], ['E', 'Use, revive, repair, search'], ['E near the Proctor', 'Show your ID card'], ['F', 'Torch'],
  ['1 – 4, wheel', 'Weapons'], ['X', 'Squad: hold / follow (solo)'], ['C', 'Swap shoulder'], ['T', 'Shout "Attendance!"'], ['Z', 'Camera distance'], ['N', 'Start the next wave (Night Shift)'], ['On a two-wheeler', 'W / S throttle and brake, A / D steer, Space rear brake, J horn, X companion behind, E on and off'], ['Esc', 'Menu'],
];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const TIPS = [
  'The ones standing about in the dark have not noticed you. Walk past, or make the first shot count.',
  'Bullets pass through the bars of the main gate.',
  'A Screamer calls everyone within earshot. Shoot it first.',
  'Never let a Bloater reach you. Always let it reach them.',
  'Riot helmets come off. Then aim for the head.',
  'Your health closes up to the next quarter by itself. Tulsi does the rest.',
  'Kills close together multiply points: ×1.5, ×2, ×3.',
  'Scrap comes from searching and from the special ones. The workbench turns it into better guns.',
  'Space while stepping sideways dodges anything, for half a second.',
  'The sirens on campus pull every infected in earshot. They take two minutes to charge.',
  'Someone may be knocking behind a barricade. They remember who opened it.',
  'The Proctor cannot turn while he charges. Stand in front of a wall, then step aside.',
  'Leave your bags at the library entrance. Search everyone else\'s.',
  'Shout "Attendance!" (T) and every hand in earshot goes up. Each time a little shorter.',
  'They cannot walk past a free can. Throw it where you do not want to be.',
  'Press R again when the marker is in the band. The first rounds hit harder.',
  'Do not shoot near a parked car. Or do, from far away.',
  'When the bell rings they all go to class. Check whose class is where you are going.',
  'Attendance is counted per chapter. The grade sheet at the end forgets nothing.',
  'There is a ten minute grace period in the first hour. The infected have not heard of it.',
];

export class Menu {
  root = document.createElement('div');
  private screen: MenuScreen = 'none';
  /** there is a newer build on the server than the one in this tab */
  private newer = false;
  private prev: MenuScreen = 'main';
  private progress = 0;
  private progressLabel = '';
  private goStats = { wave: 0, kills: 0, points: 0 };
  private board: BoardRow[] | null = null;
  private lobby: LobbyView | null = null;
  private joinCode = '';
  private coopError = '';
  /** what kind of network the player is in (net/netcheck.ts) */
  private netLine = '';
  private async askNetwork(): Promise<void> {
    const [n, ice] = await Promise.all([checkNetwork(), iceConfig()]), line = describeNetwork(n, ice.relay);
    if (line === this.netLine) return;
    this.netLine = line;
    if (this.screen !== 'coop') return;
    const f = this.root.querySelector<HTMLInputElement>('[data-p="code"]'), had = f === document.activeElement, v = f?.value ?? ''; // (somebody may be typing the code)
    this.render();
    const q = this.root.querySelector<HTMLInputElement>('[data-p="code"]');
    if (q) { q.value = v; if (had) q.focus(); }
  }
  private diff: Difficulty = loadCampaign().difficulty;
  /** co-op host: which game the Start button starts */
  private coopMode: 'campaign' | 'endless' = 'campaign';
  private sheet: GradeSheet | null = null;
  private fell: string | null = null;
  /** co-op game running: pause and game-over offer leaving instead of restarting */
  coopRole: 'host' | 'client' | null = null;

  constructor(parent: HTMLElement, private settings: Settings, private cb: MenuCallbacks, private profile: Profile) {
    this.root.className = 'menu';
    const fit = () => { this.root.style.setProperty('zoom', String(Math.round(Math.max(0.62, Math.min(1.4, innerWidth / 1280, innerHeight / 780)) * 100) / 100)); };
    fit();
    addEventListener('resize', fit);
    parent.append(this.root);
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('input', (e) => this.onInput(e));
    this.root.addEventListener('change', (e) => this.onInput(e));
    this.root.addEventListener('keydown', (e) => {
      const t = e.target as HTMLInputElement;
      if (e.key !== 'Enter') return;
      if (t.dataset.p === 'code') (this.root.querySelector('button[data-a="join"]') as HTMLButtonElement | null)?.click();
      else if (t.dataset.p === 'name') t.blur();
    });
  }

  get current(): MenuScreen { return this.screen; }

  show(s: MenuScreen): void {
    if (s !== 'settings' && s !== 'controls') this.prev = s;
    this.screen = s;
    this.render();
    if (s === 'coop') void this.askNetwork();
    this.cb.onScreen(s);
  }

  setLobby(v: LobbyView | null): void {
    this.lobby = v;
    if (this.screen === 'lobby') this.render();
  }

  coopFailed(msg: string): void {
    this.coopError = msg;
    this.lobby = null;
    this.show('coop');
  }

  setProgress(f: number, label: string): void {
    this.progress = f;
    this.progressLabel = label;
    if (this.screen === 'loading') {
      const bar = this.root.querySelector('.m-progress > div') as HTMLElement | null;
      const lab = this.root.querySelector('.m-progress-label') as HTMLElement | null;
      if (bar) bar.style.width = `${Math.round(f * 100)}%`;
      if (lab) lab.textContent = label;
    }
  }

  setNewer(): void { this.newer = true; if (this.screen === 'main') this.show('main'); }
  ending(sheet: GradeSheet): void { this.sheet = sheet; this.show('ending'); }

  /** `chapter`: the campaign chapter it ended in (null: endless waves). */
  gameOver(wave: number, kills: number, points: number, board: BoardRow[] | null = null, chapter: string | null = null): void {
    this.goStats = { wave, kills, points };
    this.fell = chapter;
    this.board = board;
    this.show('gameover');
  }

  private title(): string {
    return `<div class="m-title"><h1><span>Pes</span>ident<br>Evil</h1></div>`;
  }

  private diffRow(): string {
    return `<div class="m-row"><span>Difficulty</span><div class="m-seg">${(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => `<button data-diff="${d}" class="${d === this.diff ? 'on' : ''}">${DIFFICULTIES[d].name}</button>`).join('')}</div></div><div class="m-note">${DIFFICULTIES[this.diff].text}</div>`;
  }

  /** Host's lobby: which game to start. */
  private coopModeRows(): string {
    const cp = loadCampaign().checkpoint;
    return `<div class="m-row"><span>Game</span><div class="m-seg"><button data-mode="campaign" class="${this.coopMode === 'campaign' ? 'on' : ''}">Campaign</button><button data-mode="endless" class="${this.coopMode === 'endless' ? 'on' : ''}">Night Shift</button></div></div>${this.diffRow()}${this.coopMode === 'campaign' && cp ? `<label class="m-check"><input type="checkbox" data-p="cont" ${this.coopContinue ? 'checked' : ''}> Continue from chapter ${cp.chapter + 1}: ${CHAPTER_LIST[cp.chapter]?.title ?? ''}</label>` : ''}`;
  }
  private coopContinue = true;

  private render(): void {
    const s = this.settings;
    const hs = loadHighScore();
    let html = '';
    switch (this.screen) {
      case 'none': html = ''; break;
      case 'loading':
        html = `<div class="m-panel m-center">${this.title()}
          <div class="m-progress"><div style="width:${Math.round(this.progress * 100)}%"></div></div>
          <div class="m-progress-label">${this.progressLabel}</div>
          <div class="m-tip">${TIPS[Math.floor(Math.random() * TIPS.length)]}</div></div>`;
        break;
      case 'main': {
        const c = loadCampaign();
        const cp = c.checkpoint;
        html = `<div class="m-panel m-left m-main">${this.title()}
          ${this.newer ? '<button data-a="reload" class="m-newer">A newer version of the game is out. Reload</button>' : ''}
          <p class="m-blurb">Ring Road campus, Bengaluru. The free energy drink was a mistake. One college bus still runs, and it leaves before sunrise.</p>
          <nav>
            ${cp ? `<button data-a="continue" class="primary">Continue<small>Chapter ${cp.chapter + 1}: ${CHAPTER_LIST[cp.chapter]?.title ?? ''}</small></button>` : ''}
            <button data-a="campaign" class="${cp ? '' : 'primary'}">Campaign<small>${cp ? 'New run, or pick a chapter' : 'The Last Bus, about 2 hours, saved as you go'}</small></button>
            <button data-a="endless">Night Shift<small>${hs ? `Endless. Best: wave ${hs.wave}, ${hs.kills} kills` : 'Endless waves at the main gate'}</small></button>
            <button data-a="coop">Play with friends<small>Either mode, up to ${MAX_PLAYERS}, no account</small></button>
          </nav>
          <div class="m-row2"><button data-a="character">Character</button><button data-a="settings">Settings</button><button data-a="controls">Controls</button></div>
          ${c.best ? `<div class="m-hs">Campaign best: SGPA ${c.best.sgpa.toFixed(2)}</div>` : ''}
          <div class="m-foot">${VERSION_TEXT}. A fan game, not affiliated with PES University. Map data © OpenStreetMap contributors.
            Music by Scott Buckley, Abhishek Chaudhary, Kevin MacLeod, Josh Woodward and Broke For Free.
            <a href="https://github.com/Nischal1729/pesident-evil#credits-and-licences" target="_blank" rel="noopener">All credits and licences</a></div></div>`;
        break;
      }
      case 'campaign': {
        const c = loadCampaign();
        // what a chapter picked here begins with
        const had = (i: number): string => { const q = chapterStart(i); return q ? `Your run: ${q.rescued.length} rescued, ${q.kills} kills, ${Math.round(q.time / 60)} min` : 'No run kept here: starts with the usual kit'; };
        html = `<div class="m-panel m-left"><h2>The Last Bus</h2>
          ${this.diffRow()}
          <div class="m-chapters">${CHAPTER_LIST.map((ch, i) => `<button data-ch="${i}" ${i <= c.unlocked ? '' : 'disabled'}><b>${i + 1}</b><span>${ch.title}<small>${i <= c.unlocked ? ch.text : 'Not reached yet'}</small>${i && i <= c.unlocked ? `<small class="had">${had(i)}</small>` : ''}</span></button>`).join('')}</div>
          <div class="m-row2"><button data-a="back-main">Back</button></div></div>`;
        break;
      }
      case 'ending': {
        const g = this.sheet;
        if (!g) break;
        const secs = Math.round(g.time), hrs = Math.floor(secs / 3600), t = `${hrs ? `${hrs} h ` : ''}${Math.floor(secs / 60) % 60} min ${secs % 60} s`;
        const names = (ids: string[]): string => ids.map((r) => RESCUE_NAMES[r] ?? r).join(', '), absent = new Map<string, string[]>();
        for (const [id, where] of g.missing) absent.set(where, [...(absent.get(where) ?? []), id]);
        html = `<div class="m-panel m-center m-sheet"><div class="sheet">
          <header><b>End Semester Survival Assessment</b><span>Provisional grade sheet · December session</span></header>
          <dl><dt>Name</dt><dd>${esc(g.name)}</dd><dt>Duration</dt><dd>${t}${g.from ? `<i>, from chapter ${g.from} on</i>` : ''}</dd><dt>Rescued</dt><dd>${g.rescued.length ? names(g.rescued) : 'nobody'}</dd>${absent.size ? `<dt>Absent</dt><dd>${[...absent].map(([where, ids]) => `${names(ids)}<small>${where}</small>`).join('')}</dd>` : ''}</dl>
          <table><tr><th>Code</th><th>Course</th><th>Credits</th><th>Grade</th></tr>${g.rows.map((r) => `<tr><td>${r.code}</td><td>${r.title}<small>${r.detail}</small></td><td>${r.credits}</td><td><b>${r.grade}</b></td></tr>`).join('')}</table>
          <div class="sg"><span>SGPA</span><b>${g.sgpa.toFixed(2)}</b></div><p>${g.line}</p>
          ${g.team.length > 1 ? `<div class="tm">${g.team.map((q) => `<span class="${q.you ? 'you' : ''}">${esc(q.name)}: ${q.kills} kills, down ${q.downs}×</span>`).join('')}</div>` : ''}
          <footer>${g.sgpa >= 5 ? 'PASS' : 'NC'}</footer></div>
          <div class="m-buttons"><button data-a="quit" class="primary">${this.coopRole ? 'Leave the room' : 'Main menu'}</button></div></div>`;
        break;
      }
      case 'pause':
        html = `<div class="m-panel m-center"><h2>${this.coopRole ? 'Menu' : 'Paused'}</h2>${this.coopRole ? '<div class="m-note">Co-op: the game keeps running while this menu is open.</div>' : ''}<div class="m-buttons">
          <button data-a="resume" class="primary">Resume</button><button data-a="settings">Settings</button>
          <button data-a="controls">Controls</button><button data-a="quit">${this.coopRole === 'host' ? 'End game for everyone' : this.coopRole ? 'Leave game' : 'Quit to menu'}</button></div></div>`;
        break;
      case 'gameover': {
        const g = this.goStats;
        const board = this.board ? `<table class="m-board">${this.board.map((r, i) => `<tr class="${r.you ? 'you' : ''}"><td>${i + 1}</td><td><i style="background:${r.color}"></i>${esc(r.name)}</td><td>${r.score.toLocaleString('en-IN')}</td><td>${r.kills} kills</td></tr>`).join('')}</table>` : '';
        const buttons = this.coopRole === 'host' ? `<button data-a="restart" class="primary">${this.fell ? 'Restart the chapter' : 'Play again'}</button><button data-a="quit">Close room</button>`
          : this.coopRole === 'client' ? '<div class="m-note">Waiting for the host to start another game…</div><button data-a="quit">Leave room</button>'
            : `<button data-a="restart" class="primary">${this.fell ? 'Restart the chapter' : 'Try again'}</button><button data-a="quit">Main menu</button>`;
        html = `<div class="m-panel m-center m-go"><h2>${this.coopRole ? 'The campus fell' : this.fell ? 'Back exam' : "You didn't make it"}</h2>${this.fell ? `<p>Chapter ${g.wave}: ${this.fell}. You keep everything you had when it began.</p>` : ''}
          <div class="m-stats">${this.fell ? '' : `<div><b>${g.wave}</b><span>waves</span></div>`}<div><b>${g.kills}</b><span>kills</span></div><div><b>${g.points.toLocaleString('en-IN')}</b><span>${this.coopRole ? 'score' : 'points'}</span></div></div>
          ${board}
          ${hs && !this.coopRole && !this.fell ? `<div class="m-hs">Best: wave ${hs.wave} · ${hs.kills} kills</div>` : ''}
          <div class="m-buttons">${buttons}</div></div>`;
        break;
      }
      case 'character': {
        const p = this.profile, L = p.look;
        const row = (key: string, label: string, list: string[], cur: string) =>
          `<div class="m-row"><span>${label}</span><div class="m-sw">${list.map((c) => `<button data-sw="${key}" data-c="${c}" class="${c === cur ? 'on' : ''}" style="background:${c}" aria-label="${label} ${c}"></button>`).join('')}</div></div>`;
        html = `<div class="m-panel m-left m-char"><h2>Your character</h2>
          <div class="m-form">
            <label>Name <input type="text" data-p="name" maxlength="16" value="${esc(p.name)}" spellcheck="false"></label>
            <div class="m-row"><span>Body</span><div class="m-seg"><button data-body="male" class="${L.body === 'male' ? 'on' : ''}">Male</button><button data-body="female" class="${L.body === 'female' ? 'on' : ''}">Female</button></div></div>
            ${row('skin', 'Skin', SKIN_TONES, L.skin)}
            ${row('hair', 'Hair', HAIR_COLORS, L.hair)}
            ${row('shirt', 'T-shirt', SHIRT_COLORS, L.shirt)}
            ${row('pants', 'Trousers', PANTS_COLORS, L.pants)}
            ${row('shoes', 'Shoes', SHOE_COLORS, L.shoes)}
            <div class="m-note">Your name shows over your head and on the leaderboard in co-op.</div>
          </div>
          <div class="m-buttons"><button data-a="back-main" class="primary">Done</button></div></div>`;
        break;
      }
      case 'coop':
        html = `<div class="m-panel m-left"><h2>Co-op</h2>
          <p class="m-blurb">One player hosts and shares a room code; up to ${MAX_PLAYERS} can play. The host's browser runs the game, so the host should have the steadiest connection and machine. Friends join from anywhere — it works peer to peer, no account needed.</p>
          ${this.coopError ? `<div class="m-err">${esc(this.coopError)}</div>` : ''}
          <div class="m-buttons">
            <button data-a="host" class="primary">Host a room</button>
            <div class="m-join"><input type="text" data-p="code" maxlength="5" placeholder="CODE" value="${esc(this.joinCode)}" spellcheck="false" autocomplete="off"><button data-a="join">Join</button></div>
            <button data-a="back-main">Back</button>
          </div>
          ${this.netLine ? `<div class="m-note">${esc(this.netLine)}</div>` : ''}
          <div class="m-note">Playing as <b>${esc(this.profile.name)}</b> — change it under Character.</div></div>`;
        break;
      case 'lobby': {
        const v = this.lobby;
        if (!v) { html = '<div class="m-panel m-center"><h2>Connecting…</h2></div>'; break; }
        const n = v.players.length;
        const f = Math.max(1, n) / 4;
        html = `<div class="m-panel m-left"><h2>${v.role === 'host' ? 'Your room' : 'Room'}</h2>
          <div class="m-code">${v.code ? `<span>ROOM CODE</span><b>${esc(v.code)}</b>${v.role === 'host' ? '<button data-a="copy">Copy</button>' : ''}` : '<span>Opening a room…</span>'}</div>
          <div class="m-players">${v.players.map((pl) => `<div><i style="background:${pl.look.shirt}"></i>${esc(pl.name)}${pl.host ? ' <em>host</em>' : ''}${pl.route === 'relay' ? ' <small>via relay</small>' : pl.route === 'friend' ? ' <small>via a friend</small>' : pl.route === 'direct' ? ' <small>direct</small>' : ''}</div>`).join('')}</div>
          <div class="m-note">${n} / ${MAX_PLAYERS} players · no AI squad in co-op · zombies ×${Math.pow(f, 0.6).toFixed(2)}, health ×${Math.pow(f, 0.4).toFixed(2)} of solo</div>
          ${v.status ? `<div class="m-note">${esc(v.status)}</div>` : ''}
          ${v.role === 'host' ? this.coopModeRows() : ''}
          <div class="m-buttons">
            ${v.role === 'host' ? `<button data-a="start-coop" class="primary" ${v.code ? '' : 'disabled'}>Start game</button>` : `<div class="m-note">${v.inGame ? 'Game in progress — joining…' : 'Waiting for the host to start…'}</div>`}
            <button data-a="leave-room">${v.role === 'host' ? 'Close room' : 'Leave'}</button>
          </div></div>`;
        break;
      }
      case 'controls':
        html = `<div class="m-panel m-center"><h2>Controls</h2><table class="m-controls">${CONTROLS.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</table>
          <h3>Good to remember</h3><dl class="m-guide">${GUIDE.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
          <div class="m-buttons"><button data-a="back" class="primary">Back</button></div></div>`;
        break;
      case 'settings': {
        const chip = builtInGpu(), q = (v: Quality) => `<option value="${v}" ${s.quality === v ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`;
        html = `<div class="m-panel m-center"><h2>Settings</h2><div class="m-form">
          <label>Graphics quality <select data-s="quality">${q('low')}${q('medium')}${q('high')}${q('ultra')}</select></label>
          ${chip ? `<div class="m-note">The picture comes from ${esc(chip)}, the graphics inside the processor. Does this computer have a second graphics card (NVIDIA, Radeon RX)? Then: Windows Settings, System, Display, Graphics, add your browser, "High performance", and start the browser again.</div>` : ''}
          <label>Mouse sensitivity <input type="range" min="0.2" max="3" step="0.05" data-s="sensitivity" value="${s.sensitivity}"><output>${s.sensitivity.toFixed(2)}</output></label>
          <label>Field of view <input type="range" min="50" max="85" step="1" data-s="fov" value="${s.fov}"><output>${s.fov}</output></label>
          <label>Invert Y <input type="checkbox" data-s="invertY" ${s.invertY ? 'checked' : ''}></label>
          <label>Master volume <input type="range" min="0" max="1" step="0.01" data-s="masterVolume" value="${s.masterVolume}"><output>${Math.round(s.masterVolume * 100)}</output></label>
          <label>Music volume <input type="range" min="0" max="1" step="0.01" data-s="musicVolume" value="${s.musicVolume}"><output>${Math.round(s.musicVolume * 100)}</output></label>
          <label>Effects volume <input type="range" min="0" max="1" step="0.01" data-s="sfxVolume" value="${s.sfxVolume}"><output>${Math.round(s.sfxVolume * 100)}</output></label>
          <label>Hints on screen: what to do now <input type="checkbox" data-s="hints" ${s.hints ? 'checked' : ''}></label>
          <label>Squad calls during fights <input type="checkbox" data-s="npcVoices" ${s.npcVoices ? 'checked' : ''}></label>
          <label>Glowing edge on the infected (easier to see) <input type="checkbox" data-s="outlines" ${s.outlines ? 'checked' : ''}></label>
          <label>Show FPS <input type="checkbox" data-s="showFps" ${s.showFps ? 'checked' : ''}></label>
          <div class="m-note">Quality changes to shadows/AO apply on next load.</div>
          </div><div class="m-buttons"><button data-a="back" class="primary">Back</button></div></div>`;
        break;
      }
    }
    this.root.innerHTML = html;
    this.root.style.display = this.screen === 'none' ? 'none' : '';
    this.root.classList.toggle('dim', !['main', 'loading', 'character', 'coop', 'lobby', 'campaign'].includes(this.screen));
  }

  private onClick(e: Event): void {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b) return;
    if (b.dataset.sw) {
      (this.profile.look as unknown as Record<string, string>)[b.dataset.sw] = b.dataset.c!;
      this.cb.onProfile(this.profile);
      this.render();
      return;
    }
    if (b.dataset.body) {
      this.profile.look.body = b.dataset.body === 'female' ? 'female' : 'male';
      this.cb.onProfile(this.profile);
      this.render();
      return;
    }
    if (b.dataset.diff) { this.diff = b.dataset.diff as Difficulty; this.render(); return; }
    if (b.dataset.mode) { this.coopMode = b.dataset.mode as 'campaign' | 'endless'; this.render(); return; }
    if (b.dataset.ch) { const i = Number(b.dataset.ch); this.cb.onPlay({ mode: 'campaign', difficulty: this.diff, chapter: i, save: chapterStart(i) }); return; }
    switch (b.dataset.a) {
      case 'continue': { const c = loadCampaign(); if (c.checkpoint) this.cb.onPlay({ mode: 'campaign', difficulty: c.difficulty, save: c.checkpoint }); break; }
      case 'reload': location.reload(); break;
      case 'campaign': this.show('campaign'); break;
      case 'endless': this.cb.onPlay({ mode: 'endless' }); break;
      case 'character': this.show('character'); break;
      case 'coop': this.coopError = ''; this.show('coop'); break;
      case 'back-main': this.show('main'); break;
      case 'host': this.coopError = ''; this.lobby = null; this.show('lobby'); this.cb.onHost(); break;
      case 'join': {
        const code = this.joinCode.trim();
        if (code.length < 5) { this.coopError = 'Enter the 5-letter room code.'; this.render(); break; }
        this.coopError = ''; this.lobby = null; this.show('lobby'); this.cb.onJoin(code);
        break;
      }
      case 'start-coop': this.cb.onStartCoop({ mode: this.coopMode, difficulty: this.diff, save: this.coopMode === 'campaign' && this.coopContinue ? loadCampaign().checkpoint ?? undefined : undefined }); break;
      case 'leave-room': this.cb.onLeaveRoom(); break;
      case 'copy': if (this.lobby?.code) navigator.clipboard?.writeText(this.lobby.code).catch(() => {}); b.textContent = 'Copied'; break;
      case 'resume': this.cb.onResume(); break;
      case 'settings': this.show('settings'); this.screen = 'settings'; break;
      case 'controls': this.show('controls'); break;
      case 'back': this.show(this.prev); break;
      case 'quit': this.cb.onQuitToMenu(); break;
      case 'restart': this.cb.onRestart(); break;
    }
  }

  private onInput(e: Event): void {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    if (t.dataset.p === 'name') {
      this.profile.name = t.value.replace(/[<>&"]/g, '').slice(0, 16);
      if (e.type === 'change') { this.profile.name = this.profile.name.trim() || 'Student'; t.value = this.profile.name; }
      this.cb.onProfile(this.profile);
      return;
    }
    if (t.dataset.p === 'cont') { this.coopContinue = (t as HTMLInputElement).checked; return; }
    if (t.dataset.p === 'code') {
      this.joinCode = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      t.value = this.joinCode;
      return;
    }
    const key = t.dataset.s as keyof Settings | undefined;
    if (!key) return;
    const s = this.settings as unknown as Record<string, unknown>;
    if (t instanceof HTMLInputElement && t.type === 'checkbox') s[key] = t.checked;
    else if (t instanceof HTMLInputElement && t.type === 'range') {
      s[key] = Number(t.value);
      const out = t.nextElementSibling as HTMLOutputElement | null;
      if (out) out.textContent = key.includes('Volume') ? String(Math.round(Number(t.value) * 100)) : key === 'fov' ? t.value : Number(t.value).toFixed(2);
    } else s[key] = t.value;
    this.cb.onSettings(this.settings);
  }
}
