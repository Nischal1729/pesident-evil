import * as THREE from 'three';
import { Hints } from './hints';
import type { GameEvents } from '../core/Events';
import type { Survivor } from '../sim/actors';
import { NOTES, SCRIPT, SPEAKERS, lineSeconds } from '../sim/campaign/script';
import { RIDE } from '../sim/ride/tuning';
import { CHAIN, chainMult, defOf, HEAL, MOLOTOV_MAX, PERKS, slotDef, staminaMax, reloadZone, VEST } from '../sim/progress';
import { CAN, ROLL } from '../sim/tricks';
import type { Objective, V3 } from '../sim/shared';
import { SPREAD_MAX, type World } from '../sim/World';
import { GRENADE, WEAPONS, type WeaponId } from '../sim/weapons';
import { BUILDINGS, GATES, ROADS, STATIONS, WALLS, WORLD_BOUNDS, type V2 } from '../world/layout';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
/** Night Shift, before the first waves: what the time is for. */
const PREP = '<ol><li><i></i>Buy a gun at a green ring</li><li><i></i>Hold <kbd>E</kbd> at the main gate to repair it</li><li><i></i>Search what glows: scrap, tulsi, ID cards</li></ol>';
/** [E] becomes a drawn key. */
const keys = (t: string): string => esc(t).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>');
/** A goal's parts: what is done is ticked, and in a row that has an order the next one stands out. */
const steps = (o: Objective): string => {
  const next = o.ordered ? o.steps!.findIndex((s) => !s.done) : -1;
  return `<ol class="${o.ordered ? 'num' : ''}">${o.steps!.map((s, i) => `<li class="${s.done ? 'ok' : i === next ? 'now' : ''}"><i>${s.done ? '✓' : o.ordered ? i + 1 : ''}</i>${keys(s.text)}</li>`).join('')}</ol>`;
};
const MK_ORDER: Record<string, number> = { down: 0, foe: 0.5, main: 1, 'main more': 1.5, item: 2, opt: 3 };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Set only what changed: the HUD runs every frame, the DOM should not. */
const set = (e: HTMLElement, html: string): void => { const q = e as HTMLElement & { _h?: string }; if (q._h !== html) { q._h = html; e.innerHTML = html; } };
const show = (e: HTMLElement, on: boolean): void => { const v = on ? '' : 'none'; if (e.style.display !== v) e.style.display = v; };

const _plate = new THREE.Vector3();
const _mk = new THREE.Vector3();
const NADE_SVG = '<svg viewBox="0 0 12 17" aria-hidden="true"><ellipse cx="6" cy="11" rx="4.3" ry="5.2" fill="currentColor"/>'
  + '<rect x="4.3" y="3.2" width="3.4" height="2.8" rx="0.6" fill="currentColor"/><path d="M7.6 3.6 L10.4 10.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
  + '<circle cx="3.1" cy="3" r="1.7" fill="none" stroke="currentColor" stroke-width="0.9"/></svg>';
const BOTTLE_SVG = '<svg viewBox="0 0 12 17" aria-hidden="true"><path d="M4.4 5.4h3.2v2.2l1.6 2v5.6a1.2 1.2 0 0 1-1.2 1.2H4a1.2 1.2 0 0 1-1.2-1.2V9.6l1.6-2z" fill="currentColor"/><path d="M6 4.6C4.6 3.6 6.2 2.6 5.4 0.8 7.6 1.6 7.9 3.4 6.6 4.6z" fill="currentColor"/></svg>';
const CAN_SVG = '<svg viewBox="0 0 12 17" aria-hidden="true"><path d="M3.2 2h5.6l.9 1.6v10.8L8.8 16H3.2l-.9-1.6V3.6z" fill="currentColor"/><path d="M2.3 6.4h7.4v4.2H2.3z" fill="#14110c" opacity=".45"/></svg>';
const CARD_SVG = '<svg viewBox="0 0 17 12" aria-hidden="true"><path d="M1 1h15v10H1z" fill="currentColor"/><path d="M3 3h4v4H3zM8.5 3.4H14v1.2H8.5zM8.5 6H14v1.2H8.5zM3 8.4h8v1.1H3z" fill="#14110c" opacity=".6"/></svg>';
const LEAF_SVG = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M5.3 1h3.4v4.3H13v3.4H8.7V13H5.3V8.7H1V5.3h4.3z" fill="currentColor"/></svg>';

interface Marker { root: HTMLElement; dist: HTMLElement; arrow: HTMLElement; last: string }

/** Names on the small map [x, z]. */
const MAP_NAMES: [string, number, number][] = [
  ['Main gate', 157, -131], ['MRD Block', 38, -164], ['Admissions', 168, -116], ['BE Block', -22, -159], ['GJB', 74, -66], ['Library', -17, -64], ['Quad', 37, -52], ['Opera House', 42, 10],
  ['F Block', 110, 47], ['Hostel', 47, 77], ['Food court', -18, 40], ['Parking', 123, -61],
];

export class Hud {
  root = el('div', 'hud');
  private tracker = el('div', 'hud-track');
  private msgs = el('div', 'hud-msgs');
  private banner = el('div', 'hud-banner');
  private card = el('div', 'hud-card-chapter');
  private cross = el('div', 'hud-cross');
  private hitmark = el('div', 'hud-hitmark');
  private chain = el('div', 'hud-chain');
  private prompt = el('div', 'hud-prompt');
  private promptKey = el('i');
  private promptTxt = el('span');
  private weaponName = el('div', 'hud-weapon-name');
  private others = el('div', 'hud-weapon-others');
  private ammo = el('div', 'hud-ammo');
  private throws = el('div', 'hud-throws');
  private points = el('div', 'hud-points');
  private popups = el('div', 'hud-popups');
  private health = el('div', 'hud-health');
  private healthFill = el('div', 'hud-health-fill');
  private healthLag = el('div', 'hud-health-lag');
  private healthTxt = el('div', 'hud-health-txt');
  private stamina = el('div', 'hud-stamina');
  /** on a machine: how fast, petrol, what state it is in */
  private ride = el('div', 'hud-ride');
  private vest = el('div', 'hud-vest');
  private kit = el('div', 'hud-kit');
  private squad = el('div', 'hud-squad');
  private board = el('div', 'hud-board');
  private nameEl = el('div', 'hud-name');
  private plates = el('div', 'hud-plates');
  private plateEls = new Map<number, HTMLElement>();
  private markers = el('div', 'hud-markers');
  private markerEls: Marker[] = [];
  /** right and bottom edge of the task list, px (measured twice a second) */
  private panel: [number, number] | null = null;
  private lastBoard = '';
  /** co-op: set by Game (null in solo); ping in ms per survivor id when known */
  coop: { rtt: (id: number) => number | undefined } | null = null;
  private damageLayer = el('div', 'hud-damage');
  private vignette = el('div', 'hud-vignette');
  private bossBar = el('div', 'hud-boss');
  private bossLag = 1;
  private hint = el('div', 'hud-hint');
  private hints = new Hints();
  /** hints on (Settings); the rules the Proctor calls are always shown */
  showHints = true;
  private down = el('div', 'hud-down');
  private reload = el('div', 'hud-reload');
  private fps = el('div', 'hud-fps');
  private sub = el('div', 'hud-sub');
  private subT = 0;
  /** recorded line lengths (seconds), when the audio build has them */
  voDurations: Record<string, number> = {};
  private paper = el('div', 'hud-note');
  noteOpen = false;
  private noteAt = new THREE.Vector3();
  private minimap = el('canvas', 'hud-minimap') as HTMLCanvasElement;
  private mapBase: HTMLCanvasElement;
  private mctx: CanvasRenderingContext2D;
  private squadCards = new Map<number, HTMLElement>();
  private hitT = 0;
  private hitHead = false;
  private lag = 1;
  private fpsAcc = 0;
  private fpsN = 0;
  showFps = false;
  private offs: (() => void)[] = [];

  constructor(parent: HTMLElement) {
    // drawn for a window of 1440 x 860: smaller in a small one, so that nothing runs into anything, larger on a big screen
    const fit = () => { this.root.style.setProperty('zoom', String(Math.round(Math.max(0.66, Math.min(1.5, innerWidth / 1440, innerHeight / 860)) * 100) / 100)); };
    fit();
    addEventListener('resize', fit);
    this.offs.push(() => removeEventListener('resize', fit));
    this.root.append(
      this.vignette, this.damageLayer, this.markers, this.plates, this.tracker, this.msgs, this.banner, this.cross, this.hitmark, this.reload, this.chain,
      this.prompt, this.bossBar, this.hint, this.down, this.popups, this.squad, this.fps, this.sub, this.paper, this.card,
    );
    this.squad.append(this.board);
    this.prompt.append(this.promptKey, this.promptTxt);
    const wbox = el('div', 'hud-weapon');
    const row = el('div', 'hud-ammo-row');
    row.append(this.throws, this.ammo);
    wbox.append(this.others, this.weaponName, row, this.points);
    this.root.append(wbox);
    const vit = el('div', 'hud-vitals');
    this.health.append(this.healthLag, this.healthFill, el('div', 'hud-health-seg'));
    this.stamina.append(el('div'));
    this.vest.append(el('div'));
    const top = el('div', 'hud-vit-top');
    top.append(this.nameEl, this.healthTxt);
    vit.append(top, this.vest, this.health, this.stamina, this.kit);
    this.root.append(vit);
    this.ride.innerHTML = '<div><b>0</b><small>km/h</small></div><span>Petrol</span><i class="fuel"><u></u></i><span>Machine</span><i class="state"><u></u></i>';
    show(this.ride, false);
    this.root.append(this.ride);
    this.cross.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
    this.minimap.width = this.minimap.height = 220;
    this.root.append(this.minimap);
    this.mctx = this.minimap.getContext('2d')!;
    this.mapBase = this.buildMapBase();
    parent.append(this.root);
    this.root.style.display = 'none';
  }

  /** the element cutscenes blank out */
  get element(): HTMLElement { return this.root; }
  show(v: boolean): void { this.root.style.display = v ? '' : 'none'; if (!v) this.closeNote(); }

  attach(world: World): void {
    this.taskSince.clear(); this.taskId = '';
    this.offs.forEach((o) => o());
    this.offs = [];
    const ev = world.events;
    const mine = (id: number) => id === world.localPlayerId;
    const on = <K extends keyof GameEvents>(k: K, fn: (e: GameEvents[K]) => void) => this.offs.push(ev.on(k, fn));
    on('message', (e) => { if (!e.to || mine(e.to)) this.message(e.text, e.kind); });
    on('hit', (e) => { if (mine(e.attackerId) && e.damage >= 4) { this.hitT = 0.18; this.hitHead = e.headshot; } });
    on('death', (e) => { if (e.kind === 'zombie' && mine(e.killerId)) { this.hitT = 0.3; this.hitmark.classList.add('kill'); setTimeout(() => this.hitmark.classList.remove('kill'), 300); } });
    on('points', (e) => { if (mine(e.playerId) && e.reason) this.popup(`${e.amount > 0 ? '+' : ''}${e.amount} ${e.reason}`, e.amount > 0); });
    on('playerDamaged', (e) => { if (mine(e.playerId) && e.fromDir) this.damageFrom(e.fromDir); });
    on('waveStart', (e) => this.bannerShow(`Wave ${e.wave}`, e.wave === 1 ? 'Down the Ring Road, all at once. Hold the main gate.' : `${e.count} of them`));
    on('waveEnd', (e) => this.bannerShow(`Wave ${e.wave} survived`, 'Search, restock, repair the gate', 'good'));
    on('gateBroken', () => { if (world.mode === 'endless') this.bannerShow('The gate is down', 'Fall back and regroup', 'bad'); });
    on('grenadeExplode', (e) => { if (mine(e.ownerId) && e.kills >= 2) this.popup(`${e.kills} with one ${e.cause === 'lpg' ? 'cylinder' : 'grenade'}`, true); });
    on('pickup', (e) => { if (e.kind === 'weapon' && mine(e.playerId)) this.message(`${WEAPONS[e.item as WeaponId]?.name ?? e.item}`, 'good'); });
    on('downed', (e) => { const s = world.survivors.find((x) => x.id === e.id); if (s && !mine(s.id)) this.message(`${s.name} is down. Hold E beside them.`, 'warn'); });
    on('assignment', (e) => {
      if (e.state === 'done') this.bannerShow('Submitted', e.title, 'done');
      else if (e.state === 'late') this.message('Late submission. Not accepted.', 'warn');
    });
    on('shout', (e) => { if (mine(e.playerId)) this.popup(e.hall ? `${e.answered} present. They go on writing.` : e.answered ? `${e.answered} present` : 'Nobody answered', !!e.answered); });
    on('lure', (e) => { if (e.kind === 'alarm') this.popup('Car alarm: they all go and look', true); });
    on('objective', (e) => { if (e.state === 'done') this.bannerShow(e.title, 'Done', 'done'); });
    on('chapter', (e) => this.chapterCard(e.n, e.title, e.sub));
    on('voice', (e) => this.subtitle(e.id));
    this.lastBoard = '';
    this.sub.classList.remove('on');
    this.card.classList.remove('on');
    this.cardT = 0;
    this.root.classList.remove('carded');
    this.banner.classList.remove('show');
    this.msgs.innerHTML = '';
    this.closeNote();
    this.lag = 1;
    for (const [, pe] of this.plateEls) pe.remove();
    this.plateEls.clear();
    for (const [, c] of this.squadCards) c.remove();
    this.squadCards.clear();
  }

  message(text: string, kind: 'info' | 'warn' | 'good'): void {
    if (this.showHints && text === 'The Proctor is here') return; // (the banner says so, and what to do)
    for (const q of this.msgs.children) if ((q as HTMLElement).dataset.t === text && !q.classList.contains('fade')) return; // it says so already
    const m = el('div', `hud-msg ${kind}`);
    m.textContent = text;
    m.dataset.t = text;
    this.msgs.prepend(m);
    while (this.msgs.children.length > 4) this.msgs.lastChild?.remove();
    setTimeout(() => m.classList.add('fade'), 5200);
    setTimeout(() => m.remove(), 6000);
  }

  private popup(text: string, good: boolean): void {
    const p = el('div', `hud-popup ${good ? 'good' : 'bad'}`);
    p.textContent = text;
    this.popups.prepend(p);
    while (this.popups.children.length > 5) this.popups.lastChild?.remove();
    setTimeout(() => p.remove(), 1600);
  }

  private bannerShow(title: string, sub: string, kind: 'normal' | 'good' | 'bad' | 'done' = 'normal'): void {
    this.banner.className = `hud-banner show ${kind}`;
    this.banner.innerHTML = `<div class="t">${esc(title)}</div><div class="s">${esc(sub)}</div>`;
    clearTimeout((this.banner as any)._t);
    (this.banner as any)._t = setTimeout(() => this.banner.classList.remove('show'), kind === 'done' ? 2600 : 3800);
  }

  private cardT = 0;
  private cardArgs: [number, string, string] | null = null;
  private chapterCard(n: number, title: string, sub: string): void {
    this.cardT = 6.2;
    this.cardArgs = [n, title, sub];
    this.root.classList.add('carded');
    this.card.innerHTML = `<div class="bar top"></div><div class="bar bot"></div><div class="in"><small>Chapter ${n} of 5</small><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>`;
    this.card.classList.remove('on');
    void this.card.offsetWidth; // restart the animation
    this.card.classList.add('on');
    clearTimeout((this.card as any)._t);
    (this.card as any)._t = setTimeout(() => this.card.classList.remove('on'), 6500);
  }

  /** The line being spoken, with who says it. */
  subtitle(id: string): void {
    const l = SCRIPT[id];
    if (!l) return;
    const sp = SPEAKERS[l.who], text = esc(l.text.replace(/([.?!]) \.\.\. /g, '$1 ').replace(/ \.\.\. /g, '… ').replace(/\b(?:[A-Z] )+[A-Z]\b/g, (m) => m.replace(/ /g, ''))); // the script spells letters out for the voices: "I D card"
    this.sub.innerHTML = sp.name ? `<b style="color:${sp.color}">${esc(l.from === undefined ? sp.name : sp.name.replace(/ \(.*/, '') + (l.from && ` (${l.from})`))}</b>${text}` : `<i>${text}</i>`;
    this.sub.classList.add('on');
    this.subT = lineSeconds(id, this.voDurations[id]) + 0.5;
  }

  openNote(id: string): void {
    const n = NOTES[id];
    if (!n) return;
    this.paper.innerHTML = `<div class="sheet"><h3>${esc(n.title)}</h3><small>${esc(n.from)}</small><p>${esc(n.text).replace(/\n/g, '<br>')}</p><footer><kbd>E</kbd> put it away</footer></div>`;
    this.paper.classList.add('on');
    this.noteOpen = true;
    this.noteAt.set(NaN, 0, 0);
  }
  closeNote(): void { if (this.noteOpen) { this.noteOpen = false; this.paper.classList.remove('on'); } }

  private camYaw = 0;
  private damageFrom(dir: THREE.Vector3): void {
    const d = el('div', 'hud-dmg-arc');
    const a = Math.atan2(-dir.x, -dir.z) - this.camYaw; // relative to the camera: 0 = in front
    d.style.transform = `translate(-50%, -50%) rotate(${-a}rad)`;
    this.damageLayer.append(d);
    setTimeout(() => d.remove(), 900);
  }

  update(dt: number, world: World, cam: THREE.PerspectiveCamera, camYaw: number): void {
    // the chapter title has the screen to itself, and waits until a scene is over
    if (world.shared.scene) { if (this.cardT > 0) { this.cardT = -1; this.card.classList.remove('on'); this.root.classList.remove('carded'); } }
    else if (this.cardT < 0 && this.cardArgs) this.chapterCard(...this.cardArgs);
    else if (this.cardT > 0 && (this.cardT -= dt) <= 0) { this.cardT = 0; this.root.classList.remove('carded'); }
    this.camYaw = camYaw;
    const p = world.player;
    if (!p) return;
    this.updateTracker(world);
    this.updateWeapon(world, p);
    this.updateVitals(dt, p, world.shared.cards[p.id] ?? 0);
    this.updateRide(world, p);
    // crosshair & hitmarker: the gap blooms with the sim's next-shot spread (world.playerSpread()), but it is an
    // indicator, not the cone: SPREAD_MAX is divided back out and the old 420 px/rad scale kept, since the
    // worst-case bound drew the ring about 2.6x wider than where shots cluster
    const px = Math.round(6 + (world.playerSpread() / SPREAD_MAX) * 420);
    this.cross.style.setProperty('--gap', `${px}px`);
    this.cross.style.opacity = p.downed || p.def.kind !== 'gun' ? '0.25' : '1';
    this.hitT = Math.max(0, this.hitT - dt);
    this.hitmark.style.opacity = `${Math.min(1, this.hitT * 8)}`;
    this.hitmark.classList.toggle('head', this.hitHead);
    if (p.reloadT >= 0 && p.reloadDur > 0) {
      show(this.reload, true);
      this.reload.style.setProperty('--p', `${Math.min(1, p.reloadT / p.reloadDur) * 360}deg`);
      // the part of the ring in which a second R seats the magazine at once
      const z = p.def.perShell ? [0, 0] : reloadZone(p.def.id);
      this.reload.style.setProperty('--a', `${z[0] * 360}deg`);
      this.reload.style.setProperty('--b', `${z[1] * 360}deg`);
      const cls = p.reloadTry > 0 ? 'hud-reload ok' : p.reloadTry < 0 ? 'hud-reload bad' : 'hud-reload';
      if (this.reload.className !== cls) this.reload.className = cls;
    } else if (p.healT >= 0) { show(this.reload, true); this.reload.className = 'hud-reload'; this.reload.style.setProperty('--b', '0deg'); this.reload.style.setProperty('--a', '0deg'); this.reload.style.setProperty('--p', `${p.healT * 360}deg`); }
    else show(this.reload, false);
    // kill chain
    const mult = chainMult(p.chain);
    if (mult > 1 && p.chainT < CHAIN.window) {
      show(this.chain, true);
      set(this.chain, `<b>×${mult}</b><i></i>`);
      (this.chain.lastChild as HTMLElement).style.transform = `scaleX(${Math.max(0, 1 - p.chainT / CHAIN.window)})`;
    } else show(this.chain, false);
    // interaction prompt: the key, what it does, what it costs
    const it = world.getInteract(p);
    if (it.prompt && !this.noteOpen) {
      show(this.prompt, true);
      set(this.promptTxt, esc(it.prompt.text.replace(/^(Hold E to |E · |Hold E · |Hold E )/, '')) + (/^Hold/.test(it.prompt.text) ? '<small>hold</small>' : ''));
      this.prompt.classList.toggle('cant', !it.prompt.canAfford);
      this.prompt.style.setProperty('--p', `${Math.max(0, Math.min(1, it.prompt.progress)) * 360}deg`);
    } else show(this.prompt, false);
    // the big one
    const b = world.shared.boss;
    show(this.bossBar, !!b);
    if (b) {
      const f = Math.max(0, b.hp / b.max);
      this.bossLag += (f - this.bossLag) * Math.min(1, dt * (f < this.bossLag ? 1.2 : 20));
      set(this.bossBar, `<span>${esc(b.name)}</span><div><u></u><em></em></div>`);
      const bar = this.bossBar.lastChild as HTMLElement;
      (bar.firstChild as HTMLElement).style.transform = `scaleX(${this.bossLag})`;
      (bar.lastChild as HTMLElement).style.transform = `scaleX(${f})`;
    }
    const h = this.hints.update(world, p, this.showHints);
    const cls = h ? `hud-hint on ${h.tone}${b ? ' low' : ''}${h.bar !== undefined ? ' bar' : ''}` : 'hud-hint';
    if (this.hint.className !== cls) this.hint.className = cls;
    if (h) {
      set(this.hint, `<b>${esc(h.title)}</b><p>${keys(h.text)}</p><i></i>`);
      if (h.bar !== undefined) (this.hint.lastChild as HTMLElement).style.transform = `scaleX(${h.bar.toFixed(3)})`;
    }
    if (p.downed) {
      show(this.down, true);
      const helped = p.reviveProgress > 0.01;
      const s = Math.ceil(p.bleedout);
      set(this.down, `<div class="t">You're down</div><div class="s">${helped ? `Someone has you: ${Math.round(p.reviveProgress * 100)}%` : p.selfRevive ? 'The antiserum is working…' : `Hold on. ${s} s`}</div>`);
    } else show(this.down, false);
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.sub.classList.remove('on'); }
    if (this.noteOpen) {
      if (Number.isNaN(this.noteAt.x)) this.noteAt.copy(p.pos);
      else if (this.noteAt.distanceTo(p.pos) > 4 || p.sinceDamage < 0.1) this.closeNote();
    }
    this.updateMarkers(world, p, cam);
    this.updateSquad(world);
    this.updateBoard(world, p);
    this.updatePlates(world, cam);
    this.drawMinimap(world, p, camYaw);
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 0.5) {
      show(this.fps, this.showFps);
      this.fps.textContent = `${Math.round(this.fpsN / this.fpsAcc)} fps`;
      this.fpsAcc = 0; this.fpsN = 0;
    }
  }

  private taskSince = new Map<string, number>();
  private taskId = '';
  /** Top left: what to do now. Objectives in the campaign; the wave and any pop quiz in the Night Shift. */
  private updateTracker(world: World): void {
    const s = world.shared;
    let html = '';
    // one task is spelled out: the one whose marker is nearest (it stays until another is clearly nearer). The others are a line each; a new one says what it is for a while
    const me = world.player, far = (o: Objective): number => Math.min(...(o.markers ?? []).map((m) => (me ? Math.hypot(m[0] - me.pos.x, (m[1] - me.pos.y) * 3, m[2] - me.pos.z) : 0)), 1e4);
    const open = s.objectives.filter((o) => !o.done);
    for (const o of open) if (!this.taskSince.has(o.id)) this.taskSince.set(o.id, world.time);
    const mains = open.filter((o) => !o.optional), near = open.length > 2 ? [...open].sort((a, b) => far(a) - far(b))[0] : undefined, cur = open.find((o) => o.id === this.taskId);
    if (near && (!cur || far(near) < far(cur) * 0.7)) this.taskId = near.id;
    const full = (o: Objective): boolean => open.length <= 2 || o.id === this.taskId || (mains.length === 1 && o === mains[0]) || world.time - (this.taskSince.get(o.id) ?? 0) < 9;
    const ob = (o: Objective, main: boolean, same = 1) => {
      const left = o.until !== undefined ? Math.max(0, Math.ceil(o.until - world.time)) : -1;
      const tail = same > 1 ? `<em>×${same}</em>` : o.count ? `<em>${o.count[0]}/${o.count[1]}</em>` : left >= 0 ? `<em>${left} s</em>` : '';
      return `<div class="ob${main ? ' main' : ''}${o.optional ? ' opt' : ''}${o.done ? ' done' : ''}"><b>${esc(o.title)}${tail}</b>${o.detail && !o.done && full(o) ? `<p>${keys(o.detail)}</p>` : ''}${o.steps && !o.done && full(o) ? steps(o) : ''}${o.progress !== undefined && !o.done ? `<div class="pr"><i style="width:${Math.round(o.progress * 100)}%"></i></div>` : ''}</div>`;
    };
    if (world.mode === 'endless') {
      if (world.state === 'prep') {
        html = `<h2>${world.wave === 0 ? 'Get ready' : `Wave ${world.wave + 1} is coming`}</h2><p>${Math.max(0, Math.ceil(world.stateT))} s${world.role === 'client' ? '' : ' · <kbd>N</kbd> start now'}</p>${world.wave < 3 && this.showHints ? PREP : ''}`;
      } else if (world.state === 'active') {
        let alive = 0;
        for (const z of world.zombies) if (z.alive) alive++;
        html = `<h2>Wave ${world.wave}</h2><p>${alive + world.toSpawn} left</p>`;
      }
      if (s.quiz) html += `<div class="ob"><b>${esc(s.quiz.title)}</b><p>${esc(s.quiz.text)}</p></div>`;
      const g = world.gates.find((q) => q.id === 'main');
      if (g && world.time - g.lastHitT < 5) html += `<div class="ob"><b>Main gate</b><div class="pr bad"><i style="width:${Math.round((g.hp / g.maxHp) * 100)}%"></i></div></div>`;
      for (const o of s.objectives) html += ob(o, false);
    } else {
      const g = world.gates.find((q) => q.id === 'main');
      const gate = g && s.chapter === 1 && !g.broken && world.time - g.lastHitT < 6 ? `<div class="ob"><b>Main gate</b><div class="pr bad"><i style="width:${Math.round((g.hp / g.maxHp) * 100)}%"></i></div></div>` : '';
      // two supply crates on the ground are one line
      html = s.objectives.map((o, i, all) => {
        if (!o.optional || o.done) return ob(o, i === 0 && !o.optional);
        const twins = all.filter((q) => q.title === o.title && !q.done);
        return twins[0] === o ? ob(o, false, twins.length) : '';
      }).join('') + gate;
    }
    // where class is, and when the bell sends them to the next one
    const bell = s.bell;
    if (bell) {
      const left = Math.max(0, bell.until - world.time), since = world.time - bell.rang;
      html += `<div class="hud-bell ${since < 6 && bell.n > 1 ? 'rang' : left < 12 ? 'soon' : ''}"><b>Period ${bell.n}: they are in ${esc(bell.zone)}</b><span>${left > 900 ? 'The bell is off' : `Bell in ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}, then ${esc(bell.next)}`}</span></div>`;
    }
    const task = s.task;
    if (task) html += `<div class="ob task${task.done ? ' done' : ''}"><b>${esc(task.title)}<em>${task.done ? 'submitted' : `${task.n}/${task.of}`}</em></b>${task.done ? '' : `<p>${esc(task.text)}</p>`}</div>`;
    set(this.tracker, html);
  }

  private updateWeapon(world: World, p: Survivor): void {
    const slot = p.slot, def = p.def;
    const low = def.kind === 'gun' && slot.mag <= Math.ceil(def.mag * 0.25);
    set(this.ammo, def.kind === 'gun' ? `<b class="${low ? 'low' : p.hot > 0 ? 'hot' : ''}">${slot.mag}</b><span>${slot.reserve}</span>` : '');
    set(this.weaponName, `${esc(def.name)}${slot.tier > 1 ? `<i>${'<u></u>'.repeat(slot.tier - 1)}</i>` : ''}`);
    set(this.others, p.weapons.map((w, i) => (i === p.current ? '' : `<span><kbd>${i + 1}</kbd>${esc(defOf(w.id, w.tier).name)}</span>`)).join(''));
    const kind = p.throwKind;
    const icons = (n: number, max: number, svg: string) => { let h = ''; for (let i = 0; i < max; i++) h += `<i class="${i < n ? 'on' : ''}">${svg}</i>`; return h; };
    set(this.throws, `<div class="${kind === 'grenade' ? 'sel' : ''}">${icons(p.grenades, GRENADE.max, NADE_SVG)}</div>${p.molotovs || kind === 'molotov' ? `<div class="fire ${kind === 'molotov' ? 'sel' : ''}">${icons(p.molotovs, MOLOTOV_MAX, BOTTLE_SVG)}</div>` : ''}${p.cans || kind === 'can' ? `<div class="tin ${kind === 'can' ? 'sel' : ''}">${icons(p.cans, CAN.max, CAN_SVG)}</div>` : ''}`);
    set(this.points, `${(world.points.get(p.id) ?? 0).toLocaleString('en-IN')}<small>points</small>${p.scrap ? `<b>${p.scrap}<small>scrap</small></b>` : ''}`);
  }

  private updateRide(world: World, p: Survivor): void {
    const r = world.rides.of(p);
    show(this.ride, !!r);
    if (!r) return;
    const q = this.ride.children, v = Math.round(r.m.speed * 3.6), f = r.fuel / r.m.spec.tank, h = r.hp / 100;
    set(q[0].firstChild as HTMLElement, String(v));
    for (const [i, k, low] of [[2, f, RIDE.low], [4, h, 0.35]] as const) { const u = q[i].firstChild as HTMLElement; u.style.transform = `scaleX(${Math.max(0, Math.min(1, k)).toFixed(3)})`; u.classList.toggle('low', k < low); }
  }

  private updateVitals(dt: number, p: Survivor, cards: number): void {
    const hp = Math.max(0, p.health / p.maxHealth);
    this.lag = hp > this.lag ? hp : Math.max(hp, this.lag - dt * 0.45);
    this.healthFill.style.transform = `scaleX(${hp.toFixed(3)})`;
    this.healthLag.style.transform = `scaleX(${this.lag.toFixed(3)})`;
    this.healthFill.classList.toggle('low', hp < 0.35);
    set(this.healthTxt, `${Math.ceil(p.health)}`);
    this.vignette.style.opacity = `${(Math.max(0, (0.45 - hp) * 1.5) + (p.downed ? 0.6 : 0)).toFixed(2)}`;
    this.vest.style.display = p.vest > 0 ? '' : 'none';
    (this.vest.firstChild as HTMLElement).style.transform = `scaleX(${(p.vest / VEST.max).toFixed(3)})`;
    const st = p.stamina / staminaMax(p);
    (this.stamina.firstChild as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, st)).toFixed(3)})`;
    this.stamina.classList.toggle('tired', p.winded);
    this.stamina.style.opacity = st > 0.99 ? '0.25' : '1';
    let kit = '';
    for (let i = 0; i < HEAL.max; i++) kit += `<i class="heal${i < p.heals ? ' on' : ''}">${LEAF_SVG}</i>`;
    if (p.selfRevive) kit += '<b class="serum" title="Antiserum: one self-revive">AS</b>';
    for (const k of p.perks) kit += `<b style="--c:${PERKS[k].color}" title="${esc(PERKS[k].name)}: ${esc(PERKS[k].text)}">${PERKS[k].short}</b>`;
    const call = Math.min(1, p.sinceShout / ROLL.cooldown);
    kit += `<b class="call${call >= 1 ? ' on' : ''}" style="--k:${Math.round(call * 30) * 12}deg" title="Roll call: whoever hears it stops and answers"><s>T</s></b>`;
    if (cards) kit += `<span class="idc" title="ID cards: hold E near the Proctor to show one; he keeps it and leaves you alone">${CARD_SVG}${cards > 1 ? cards : ''}</span>`;
    set(this.kit, kit);
  }

  /** Objective markers: over the place when in view, on the edge of the screen when not. */
  private updateMarkers(world: World, p: Survivor, cam: THREE.PerspectiveCamera): void {
    const list: { at: V3; kind: string; label: string; of?: string; aside?: boolean }[] = [];
    let first = true;
    // several jobs at once ("Bio Lab: …", "Bus Pass: …"): each marker says which one it belongs to
    const jobs = world.shared.objectives.filter((o) => !o.done && !o.optional && o.markers?.length && o.title.includes(': ')).length > 1;
    // somebody who is busy at one place isn't told from every edge of the screen about the others: those stay on the map
    const reach = (m: V3): number => Math.hypot(m[0] - p.pos.x, m[1] - p.pos.y, m[2] - p.pos.z), busy = world.shared.objectives.find((o) => o.id === this.taskId && !o.done && !!o.markers?.some((m) => reach(m) < 32));
    for (const o of world.shared.objectives) if (!o.done) {
      const close = Math.min(...(o.markers ?? []).map(reach));
      const job = jobs && !o.optional && o.title.includes(': ') ? o.title.split(': ')[0] : '';
      for (const m of o.markers ?? []) {
        // parts to be done in order carry their number; only the next one is big
        const i = o.ordered && o.steps ? o.steps.findIndex((s) => s.at && Math.abs(s.at[0] - m[0]) + Math.abs(s.at[2] - m[2]) < 0.1) : -1;
        const later = i >= 0 && o.steps!.some((s, k) => k < i && !s.done);
        list.push({ at: m, kind: o.optional ? 'opt' : first && !later ? 'main' : 'main more', label: i >= 0 ? `${job ? `${job} ` : ''}${i + 1}.` : job, of: o.id, aside: (!!busy && o !== busy) || (o.optional && reach(m) > 60) || (!o.ordered && o !== busy && reach(m) > close + 0.1) });
      }
      if (!o.optional && o.markers?.length) first = false;
    }
    for (const id in world.shared.things) { const t = world.shared.things[id]; if (t.marker && t.state === 'ready') list.push({ at: t.pos, kind: 'item', label: '' }); }
    for (const s of world.survivors) if (s !== p && s.alive && s.downed) list.push({ at: [s.pos.x, s.pos.y - 0.6, s.pos.z], kind: 'down', label: s.name.split(' ')[0] });
    // he walks about between the goals: where he is, while he is near
    if (world.shared.proctor && this.showHints) for (const z of world.zombies) if (z.type === 'proctor' && z.alive && Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 48) list.push({ at: [z.pos.x, z.pos.y + 0.9, z.pos.z], kind: 'foe', label: 'Proctor' });
    if (p.downed) list.length = 0;
    list.sort((a, b) => MK_ORDER[a.kind] - MK_ORDER[b.kind]);
    if (this.fpsN === 0 || !this.panel) this.panel = [this.tracker.offsetLeft + this.tracker.offsetWidth, this.tracker.offsetTop + this.tracker.offsetHeight + 24];
    const placed: number[] = [];
    const W = this.root.clientWidth || innerWidth, H = this.root.clientHeight || innerHeight;
    let n = 0;
    for (const { at, kind, label, aside } of list) {
      const d = Math.hypot(at[0] - p.pos.x, at[1] - p.pos.y, at[2] - p.pos.z);
      if (d < 2.2 || n >= 12) continue;
      _mk.set(at[0], at[1] + 1.5, at[2]).applyMatrix4(cam.matrixWorldInverse);
      const behind = _mk.z > -0.1;
      if (behind) _mk.z = -0.1;
      _mk.applyMatrix4(cam.projectionMatrix);
      let x = _mk.x, y = _mk.y;
      if (behind) { const l = Math.hypot(x, y) || 1; x = (x / l) * 9; y = (y / l) * 9; }
      const ex = 0.86, ey = 0.74, k = Math.max(Math.abs(x) / ex, Math.abs(y) / ey);
      const off = k > 1;
      if (off && aside) continue;
      let m = this.markerEls[n];
      if (!m) {
        const root = el('div', 'hud-mk', '<i></i><span></span><u></u>');
        this.markers.append(root);
        m = { root, arrow: root.children[0] as HTMLElement, dist: root.children[1] as HTMLElement, last: '' };
        this.markerEls.push(m);
      }
      n++;
      if (off) { x /= k; y /= k; }
      const up = at[1] - p.pos.y;
      const floor = Math.abs(up) > 2.4 ? (up > 0 ? ' ↑' : ' ↓') : '';
      const txt = `${label ? `${label} ` : ''}${Math.round(d)} m${floor}`;
      const sig = `${kind}${off ? ' off' : ''}`;
      if (m.last !== sig) { m.last = sig; m.root.className = `hud-mk ${sig}`; }
      if (m.dist.textContent !== txt) m.dist.textContent = txt;
      let px = ((x + 1) / 2) * W, py = ((1 - y) / 2) * H;
      // not over the task list, and those on the edge of the screen stand one under the other
      const inPanel = px < this.panel[0] && py < this.panel[1], low = py > H - 272 && (px < 350 || px > W - 250), map = px > W - 250 && py < 250;
      if (off) {
        if (inPanel) py = this.panel[1]; else if (low) py = H - 290; else if (map) py = 262;
        for (let i = 0; i < placed.length; i += 2) if (Math.abs(placed[i] - px) < 56 && Math.abs(placed[i + 1] - py) < 36) { py = placed[i + 1] + 38; i = -2; }
        placed.push(px, py);
      }
      m.root.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      m.root.style.opacity = `${!off && (inPanel || low || map || Math.hypot(x, y) < 0.12) ? 0.35 : 1}`; // never over the crosshair
      show(m.root, true);
    }
    for (let i = n; i < this.markerEls.length; i++) show(this.markerEls[i].root, false);
  }

  /** Your name over the health bar; in co-op, the players ranked by score (points earned, spending doesn't count). */
  private updateBoard(world: World, me: Survivor): void {
    const nm = esc(me.name);
    if (this.nameEl.dataset.n !== nm) { this.nameEl.dataset.n = nm; this.nameEl.innerHTML = `<i style="background:${me.look.shirt}"></i>${nm}`; }
    if (!this.coop) { if (this.lastBoard) { this.board.innerHTML = ''; this.lastBoard = ''; } return; }
    const rows = world.survivors.filter((s) => s.kind === 'player')
      .map((s) => ({ s, score: world.score.get(s.id) ?? 0 }))
      .sort((a, b) => b.score - a.score || b.s.kills - a.s.kills);
    const html = `<div class="hdr"><span>#</span><span>PLAYER</span><span>SCORE</span><span>KILLS</span></div>` + rows.map(({ s, score }, i) => {
      const st = !s.alive ? '<em class="dead">DEAD</em>' : s.downed ? '<em class="down">DOWN</em>' : '';
      const ping = s.id === me.id ? undefined : this.coop!.rtt(s.id);
      return `<div class="row${s.id === me.id ? ' you' : ''}"><span>${i + 1}</span><span><i style="background:${s.look.shirt}"></i>${esc(s.name)}${st}${ping !== undefined ? `<small>${ping}ms</small>` : ''}</span><span>${score.toLocaleString('en-IN')}</span><span>${s.kills}</span></div>`;
    }).join('');
    if (html !== this.lastBoard) { this.board.innerHTML = html; this.lastBoard = html; }
  }

  /** Name + health over other players' heads (co-op). */
  private updatePlates(world: World, cam: THREE.PerspectiveCamera): void {
    const seen = new Set<number>();
    if (this.coop) {
      const w = this.root.clientWidth || innerWidth, h = this.root.clientHeight || innerHeight;
      for (const s of world.survivors) {
        if (s.kind !== 'player' || s.id === world.localPlayerId || !s.alive) continue;
        _plate.set(s.pos.x, s.pos.y + (s.downed ? 0.8 : 1.92), s.pos.z);
        const dist = _plate.distanceTo(cam.position);
        _plate.project(cam);
        if (_plate.z > 1 || dist > 90 || Math.abs(_plate.x) > 1.1 || Math.abs(_plate.y) > 1.1) continue;
        seen.add(s.id);
        let pe = this.plateEls.get(s.id);
        if (!pe) {
          pe = el('div', 'hud-plate', `<span></span><div><div></div></div>`);
          this.plates.append(pe);
          this.plateEls.set(s.id, pe);
        }
        (pe.firstChild as HTMLElement).textContent = s.downed ? `${s.name} — DOWN` : s.name;
        ((pe.lastChild as HTMLElement).firstChild as HTMLElement).style.width = `${Math.max(0, s.health / s.maxHealth) * 100}%`;
        pe.classList.toggle('down', s.downed);
        pe.style.transform = `translate(${((_plate.x + 1) / 2) * w}px, ${((1 - _plate.y) / 2) * h}px) translate(-50%, -100%) scale(${THREE.MathUtils.clamp(14 / Math.max(1, dist), 0.6, 1)})`;
      }
    }
    for (const [id, pe] of this.plateEls) if (!seen.has(id)) { pe.remove(); this.plateEls.delete(id); }
  }

  private updateSquad(world: World): void {
    const seen = new Set<number>();
    for (const s of world.survivors) {
      if (s.kind !== 'npc' || s.civil) continue;
      seen.add(s.id);
      let card = this.squadCards.get(s.id);
      if (!card) {
        card = el('div', 'hud-mate', `<span>${esc(s.name.split(' (')[0])}</span><em></em><div><i></i></div>`);
        this.squad.append(card);
        this.squadCards.set(s.id, card);
      }
      (card.lastChild!.firstChild as HTMLElement).style.transform = `scaleX(${Math.max(0, s.health / s.maxHealth).toFixed(3)})`;
      const st = !s.alive ? (world.mode === 'campaign' ? 'out cold' : 'gone') : s.downed ? `down, ${Math.ceil(s.bleedout)} s` : s.anim.reviving ? 'reviving' : world.brains.get(s.id)?.mode === 'hold' ? 'holding' : '';
      set(card.children[1] as HTMLElement, st);
      card.classList.toggle('down', s.downed);
      card.classList.toggle('dead', !s.alive);
    }
    for (const [id, c] of this.squadCards) if (!seen.has(id)) { c.remove(); this.squadCards.delete(id); }
  }

  // -------------------------------------------------------------------------------------------
  // Minimap
  // -------------------------------------------------------------------------------------------
  private buildMapBase(): HTMLCanvasElement {
    const b = WORLD_BOUNDS;
    const S = 2; // px per metre
    const c = document.createElement('canvas');
    c.width = (b.maxX - b.minX) * S;
    c.height = (b.maxZ - b.minZ) * S;
    const g = c.getContext('2d')!;
    const tx = (x: number) => (x - b.minX) * S, tz = (z: number) => (z - b.minZ) * S;
    g.fillStyle = 'rgba(20,24,28,0.9)';
    g.fillRect(0, 0, c.width, c.height);
    const poly = (pts: V2[], fill: string, stroke?: string) => {
      g.beginPath();
      pts.forEach(([x, z], i) => (i ? g.lineTo(tx(x), tz(z)) : g.moveTo(tx(x), tz(z))));
      g.closePath();
      g.fillStyle = fill; g.fill();
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
    };
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const r of ROADS) {
      g.strokeStyle = 'rgba(90,96,104,0.9)';
      g.lineWidth = r.width * S;
      g.beginPath();
      r.pts.forEach(([x, z], i) => (i ? g.lineTo(tx(x), tz(z)) : g.moveTo(tx(x), tz(z))));
      g.stroke();
    }
    for (const bd of BUILDINGS) poly(bd.poly, bd.base ? 'rgba(120,130,140,0.35)' : 'rgba(170,176,184,0.95)', 'rgba(40,40,40,0.8)');
    g.strokeStyle = 'rgba(210,190,150,0.9)';
    g.lineWidth = 2;
    for (const w of WALLS) { g.beginPath(); w.pts.forEach(([x, z], i) => (i ? g.lineTo(tx(x), tz(z)) : g.moveTo(tx(x), tz(z)))); g.stroke(); }
    for (const gt of GATES) { g.strokeStyle = '#ffb020'; g.lineWidth = 4; g.beginPath(); g.moveTo(tx(gt.a[0]), tz(gt.a[1])); g.lineTo(tx(gt.b[0]), tz(gt.b[1])); g.stroke(); }
    for (const st of STATIONS) {
      g.fillStyle = st.kind === 'ammo' ? '#f2b233' : st.kind === 'health' ? '#e5484d' : st.kind === 'grenade' ? '#b8c46a' : '#46c46e';
      g.beginPath(); g.arc(tx(st.pos[0]), tz(st.pos[1]), 4, 0, Math.PI * 2); g.fill();
    }
    return c;
  }

  private drawMinimap(world: World, p: Survivor, camYaw: number): void {
    const g = this.mctx;
    const W = this.minimap.width, H = this.minimap.height;
    const b = WORLD_BOUNDS;
    const S = 2, zoom = 0.8; // canvas px per metre on screen = S*zoom
    g.clearRect(0, 0, W, H);
    g.save();
    g.beginPath(); g.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); g.clip();
    g.translate(W / 2, H / 2);
    g.rotate(camYaw);
    g.scale(zoom, zoom);
    g.translate(-(p.pos.x - b.minX) * S, -(p.pos.z - b.minZ) * S);
    g.drawImage(this.mapBase, 0, 0);
    const tx = (x: number) => (x - b.minX) * S, tz = (z: number) => (z - b.minZ) * S;
    const eyes = world.shared.rescued.includes('irfan');
    for (const z of world.zombies) {
      if (!z.alive || (z.dormant && (!eyes || z.type === 'proctor'))) continue; // what hasn't noticed you isn't on the map either, unless Irfan is up there
      if (Math.abs(z.pos.x - p.pos.x) > 90 || Math.abs(z.pos.z - p.pos.z) > 90) continue;
      if (z.dormant) { g.strokeStyle = 'rgba(224,110,90,.75)'; g.lineWidth = 1.6; g.beginPath(); g.arc(tx(z.pos.x), tz(z.pos.z), 3, 0, Math.PI * 2); g.stroke(); continue; }
      if (z.type === 'proctor') { // a cross: nobody else on the map looks like that
        g.save(); g.translate(tx(z.pos.x), tz(z.pos.z)); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-9, -4, 18, 8); g.fillRect(-4, -9, 8, 18); g.fillStyle = '#d3241c'; g.fillRect(-7.5, -2.5, 15, 5); g.fillRect(-2.5, -7.5, 5, 15); g.restore();
        continue;
      }
      g.fillStyle = z.type === 'brute' ? '#ff3b3b' : '#e0443f';
      g.beginPath(); g.arc(tx(z.pos.x), tz(z.pos.z), z.type === 'brute' ? 5 : 3, 0, Math.PI * 2); g.fill();
    }
    for (const s of world.survivors) {
      if (!s.alive || s === p) continue;
      g.fillStyle = s.downed ? '#ffb020' : '#4fa3ff';
      g.beginPath(); g.arc(tx(s.pos.x), tz(s.pos.z), 4, 0, Math.PI * 2); g.fill();
    }
    // two-wheelers: a dot for one that runs, a ring for one that still lacks something
    g.fillStyle = g.strokeStyle = '#ffd24a'; g.lineWidth = 1.8;
    for (const r of world.rides.list) if (r.known && !r.seats[0]) { g.beginPath(); g.arc(tx(r.m.x), tz(r.m.z), 3.4, 0, Math.PI * 2); if (r.need.length || !r.fuel || !r.hp) g.stroke(); else g.fill(); }
    for (const id in world.shared.things) {
      const t = world.shared.things[id];
      if (!t.prop || t.state !== 'ready' || t.prop === 'note' || Math.hypot(t.pos[0] - p.pos.x, t.pos[2] - p.pos.z) > 40) continue;
      g.fillStyle = '#8fd0c4';
      g.fillRect(tx(t.pos[0]) - 3, tz(t.pos[2]) - 3, 6, 6);
    }
    if (world.bus.active) {
      const b2 = world.bus;
      g.save(); g.translate(tx(b2.x), tz(b2.z)); g.rotate(-b2.yaw); g.fillStyle = '#f0c93a'; g.fillRect(-3, -10, 6, 20); g.restore();
    }
    for (const o of world.shared.objectives) if (!o.done) for (const m of o.markers ?? []) {
      // off the map: pinned to its rim
      let mx = tx(m[0]) - tx(p.pos.x), mz = tz(m[2]) - tz(p.pos.z);
      const r = Math.hypot(mx, mz), R = (W / 2 - 12) / zoom;
      if (r > R) { mx *= R / r; mz *= R / r; }
      g.save(); g.translate(tx(p.pos.x) + mx, tz(p.pos.z) + mz); g.rotate(Math.PI / 4); g.fillStyle = o.optional ? '#8fd0c4' : '#ffc247'; g.fillRect(-5, -5, 10, 10); g.restore();
    }
    for (const L of world.shared.lures) {
      const k = (world.time * 1.4) % 1;
      g.strokeStyle = `rgba(255,176,32,${(1 - k) * 0.9})`; g.lineWidth = 3;
      g.beginPath(); g.arc(tx(L.x), tz(L.z), (3 + k * Math.min(L.r, 40)) * S, 0, Math.PI * 2); g.stroke();
    }
    for (const pk of world.pickups) {
      g.fillStyle = pk.kind === 'ammo' ? '#f2b233' : pk.kind === 'scrap' ? '#b9c0c6' : '#ff6b6b';
      g.fillRect(tx(pk.pos.x) - 2, tz(pk.pos.z) - 2, 4, 4);
    }
    g.restore();
    // what the blocks are called
    g.save();
    g.translate(W / 2, H / 2); g.beginPath(); g.arc(0, 0, W / 2 - 2, 0, Math.PI * 2); g.clip();
    g.font = "600 12.5px 'Barlow Condensed', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const cy = Math.cos(camYaw), sy = Math.sin(camYaw), K = S * zoom, put: [number, number, number][] = [];
    for (const [name, x, z] of [...MAP_NAMES].sort((a, b) => Math.hypot(a[1] - p.pos.x, a[2] - p.pos.z) - Math.hypot(b[1] - p.pos.x, b[2] - p.pos.z))) {
      const dx = (x - p.pos.x) * K, dz = (z - p.pos.z) * K, mx = dx * cy - dz * sy, mz = dx * sy + dz * cy;
      if (mx * mx + mz * mz > (W / 2 - 16) ** 2) continue;
      const half = g.measureText(name).width / 2 + 3;
      if (put.some(([a, b, h]) => Math.abs(a - mx) < h + half && Math.abs(b - mz) < 14)) continue; // the nearer block keeps its name
      put.push([mx, mz, half]);
      g.lineWidth = 3; g.strokeStyle = 'rgba(12,14,18,.85)'; g.strokeText(name, mx, mz); g.fillStyle = '#fff3d6'; g.fillText(name, mx, mz);
    }
    g.restore();
    // player arrow (always up)
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(W / 2, H / 2 - 8); g.lineTo(W / 2 + 6, H / 2 + 6); g.lineTo(W / 2, H / 2 + 2); g.lineTo(W / 2 - 6, H / 2 + 6); g.closePath(); g.fill();
    // north marker
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(camYaw);
    g.fillStyle = '#f2b233';
    g.font = "600 14px 'Barlow Condensed', sans-serif";
    g.textAlign = 'center';
    g.fillText('N', 0, -H / 2 + 16);
    g.restore();
  }
}
