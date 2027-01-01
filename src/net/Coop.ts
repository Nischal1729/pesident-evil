import { emptyInput, type PlayerInput } from '../core/Input';
import type { GameEvents } from '../core/Events';
import type { Survivor } from '../sim/actors';
import { fell } from '../world/topple';
import type { Shared, Thing } from '../sim/shared';
import type { World } from '../sim/World';
import type { Route } from './ice';
import { Link, NetClient, NetHost } from './Net';
import {
  canCompress, decodeEvents, EventBatch, MAX_PLAYERS, MSG_EVENTS_Z, MSG_INPUT, MSG_SNAPSHOT, MSG_SNAPSHOT_Z, newCounters, pack, PROTOCOL,
  readInput, Reader, unpack, writeInput, Writer,
  type CtrlMsg, type InputCounters, type InputPacket, type Profile, type RosterEntry, type StartSurvivor,
} from './protocol';
import { mismatch, VERSION } from './version';
import { ApplyCache, applySnapshot, readSnapshot, rideSnap, writeSnapshot, type Snapshot } from './snapshot';

/** Snapshot every SNAP_EVERY host ticks (60 Hz / 3 = 20 Hz); clients draw INTERP seconds behind the newest one. */
const SNAP_EVERY = 3;
const INTERP = 0.1;

export interface Member {
  link: Link;
  peer: string;
  profile: Profile;
  survivorId: number;
  last: InputPacket | null;
  primed: boolean;
  seen: InputCounters;
  route: Route;
  scroll: number;
  fall: number;
  pin: PlayerInput;
  rtt: number;
}

export interface HostHooks {
  onReady(code: string): void;
  /** the broker link (matchmaking) came or went: '' = fine */
  onStatus(status: string): void;
  onRoster(): void;
  onError(msg: string): void;
  /** a player's connection reached the host but no network path opened between them */
  onJoinFailed(): void;
  /** a client finished its handshake while a game runs: add their survivor and return it (or null to refuse) */
  onJoinInGame(m: Member): StartSurvivor | null;
  onLeaveInGame(m: Member): void;
}

/** Co-op host: owns the room, runs the real World, feeds remote inputs into it and streams it back out. */
export class CoopHost {
  readonly role = 'host';
  net = new NetHost();
  members = new Map<string, Member>();
  world: World | null = null;
  inGame = false;
  code = '';
  private pending = new EventBatch();
  /** reliable sends go out in order, even while an event batch is still being compressed */
  private out: Promise<void> = Promise.resolve();
  private w = new Writer();
  private tick = 0;
  private seq = 0;
  private pingT = 0;
  private start: Omit<Extract<CtrlMsg, { t: 'start' }>, 'yourId'> | null = null;
  private shared = new SharedDiff();

  constructor(public profile: Profile, private hooks: HostHooks) {
    this.net.onReady = (code) => { this.code = code; hooks.onReady(code); };
    this.net.onError = (msg) => hooks.onError(msg);
    this.net.onStatus = (s) => hooks.onStatus(s);
    this.net.onJoinFailed = () => hooks.onJoinFailed();
    this.net.onHard = (who) => this.askFriend(who);
    this.net.onLink = (link) => this.accept(link);
    this.net.start();
  }

  private helper = 0;
  /** Somebody cannot reach us: a player in the room who can passes their data on, each in turn. */
  private askFriend(who: string): boolean {
    const able = [...this.members.values()].filter((m) => !m.link.bridged && m.peer !== who);
    if (!able.length) return false;
    this.post(able[this.helper++ % able.length].link, { t: 'bridge', to: who });
    return true;
  }

  /** Send a control message in order with the (asynchronously compressed) event batches. */
  private post(link: Link, msg: CtrlMsg): void {
    this.out = this.out.then(() => link.send(msg));
  }

  private accept(link: Link): void {
    let m: Member | null = null;
    link.onCtrl = (msg) => {
      if (msg.t === 'hello' && !m) {
        const other = msg.v === PROTOCOL ? mismatch(VERSION, msg.ver) : mismatch({ ...VERSION, r: '' }, msg.ver);
        if (other) { link.send({ t: 'reject', reason: other }); setTimeout(() => link.close(), 500); return; }
        if (this.members.size + 1 >= MAX_PLAYERS) { link.send({ t: 'reject', reason: `The room is full (${MAX_PLAYERS} players).` }); setTimeout(() => link.close(), 500); return; }
        m = { link, peer: link.id, profile: sanitize(msg.profile), survivorId: 0, last: null, primed: false, seen: newCounters(), route: 'unknown', scroll: 0, fall: 0, pin: emptyInput(), rtt: 0 };
        this.members.set(m.peer, m);
        this.broadcastRoster();
        const mm = m;
        setTimeout(() => link.route().then((r) => { mm.route = r; if (this.members.get(mm.peer) === mm) this.broadcastRoster(); }), 1500);
        if (this.inGame && this.start) {
          const ss = this.hooks.onJoinInGame(m);
          if (ss) {
            m.survivorId = ss.id;
            this.start.survivors.push(ss);
            this.post(link, { ...this.start, yourId: ss.id });
            if (this.world) this.post(link, this.shared.full(this.world.shared));
            for (const o of this.members.values()) if (o !== m) this.post(o.link, { t: 'join', survivor: ss });
          }
        }
      } else if (msg.t === 'ride' && m && this.world && this.inGame && Array.isArray(msg.q)) { for (const q of msg.q.slice(0, 20)) this.world.rides.net.heard(m.survivorId, q); }
      else if (msg.t === 'pong' && m) m.rtt = Math.round(performance.now() - msg.c);
      else if (msg.t === 'ping') link.send({ t: 'pong', c: msg.c });
    };
    link.onBinary = (buf) => {
      if (!m || !buf.byteLength) return;
      const r = new Reader(buf);
      if (r.u8() !== MSG_INPUT) return;
      const p = readInput(r);
      if (m.last && ((p.seq - m.last.seq) | 0) <= 0) return; // late / duplicate (unordered channel)
      m.last = p;
    };
    link.onClose = () => {
      if (!m) return;
      this.members.delete(m.peer);
      this.broadcastRoster();
      if (this.inGame && m.survivorId) {
        this.hooks.onLeaveInGame(m);
        if (this.start) this.start.survivors = this.start.survivors.filter((s) => s.id !== m!.survivorId);
        for (const o of this.members.values()) this.post(o.link, { t: 'leave', id: m.survivorId });
      }
    };
  }

  roster(): RosterEntry[] {
    return [{ peer: 'host', name: this.profile.name, look: this.profile.look, host: true }, ...[...this.members.values()].map((m) => ({ peer: m.peer, name: m.profile.name, look: m.profile.look, host: false, route: m.route }))];
  }

  private broadcastRoster(): void {
    const msg: CtrlMsg = { t: 'roster', players: this.roster(), inGame: this.inGame };
    for (const m of this.members.values()) this.post(m.link, msg);
    this.hooks.onRoster();
  }

  /** The game begins: `survivors` lists everyone (humans + squad); each member already has its survivorId. */
  beginGame(world: World, survivors: StartSurvivor[], difficulty: number, maxZombies: number): void {
    this.shared = new SharedDiff();
    this.world = world;
    this.inGame = true;
    this.pending = new EventBatch();
    this.start = { t: 'start', difficulty, maxZombies, mode: world.mode, survivors };
    world.events.tap = (type, payload) => {
      if (type === 'civil' && this.start) {
        // someone rescued: players who join later must know them too
        const c = payload as unknown as { id: number; gone: boolean; name: string; look: StartSurvivor['look']; voice: 'male' | 'female' };
        this.start.survivors = this.start.survivors.filter((s) => s.id !== c.id);
        if (!c.gone) this.start.survivors.push({ id: c.id, kind: 'npc', name: c.name, look: c.look, voice: c.voice });
      }
      if (this.members.size) this.pending.add(type as string, payload as object);
    };
    for (const m of this.members.values()) {
      m.last = null;
      m.primed = false;
      if (m.survivorId) this.post(m.link, { ...this.start, yourId: m.survivorId });
    }
    this.broadcastRoster();
  }

  endGame(): void {
    if (this.world) this.world.events.tap = null;
    this.world = null;
    this.inGame = false;
    this.start = null;
    for (const m of this.members.values()) m.survivorId = 0;
    this.broadcastRoster();
  }

  /** Remote players' inputs for this host tick. One-shot actions come from counter deltas, so each fires once. */
  fillInputs(inputs: Map<number, PlayerInput>): void {
    for (const m of this.members.values()) {
      const p = m.last;
      if (!m.survivorId || !p) continue;
      if (!m.primed) { m.primed = true; m.seen = { ...p.c }; m.scroll = p.scrollSum; m.fall = p.fallTotal; }
      const d = (k: keyof InputCounters) => (p.c[k] - m.seen[k]) & 255;
      const pin = m.pin;
      pin.remote = true;
      pin.camAlpha = 0;
      pin.px = p.px; pin.py = p.py; pin.pz = p.pz; pin.vx = p.vx; pin.vy = p.vy; pin.vz = p.vz; pin.pyaw = p.pyaw;
      pin.poseTele = p.tele; pin.poseSeq = p.seq; pin.tumbling = p.tumbling; pin.ride = p.ride;
      pin.yaw = p.yaw; pin.pitch = p.pitch; pin.camX = p.camX; pin.camY = p.camY; pin.camZ = p.camZ;
      pin.moveX = p.moveX; pin.moveZ = p.moveZ;
      pin.fire = p.fire || d('fire') > 0;
      pin.aim = p.aim; pin.sprint = p.sprint; pin.interact = p.interact;
      pin.pGrounded = p.grounded; pin.pClimb = p.climb;
      pin.reload = d('reload') > 0;
      pin.interactPressed = d('interact') > 0;
      pin.melee = d('melee') > 0;
      pin.command = d('command') > 0;
      pin.grenade = d('grenade') > 0;
      pin.torch = (d('torch') & 1) > 0;
      pin.heal = d('heal') > 0;
      const sw = d('swap') % 3; // three kinds: a lost packet must not skip one
      pin.swapThrow = sw > 0;
      pin.shout = d('shout') > 0;
      pin.reloadAt = p.reloadAt;
      pin.dodge = d('dodge') > 0;
      pin.weaponSlot = d('slot') > 0 ? p.slot : -1;
      const sc = ((p.scrollSum - m.scroll + 128) & 255) - 128;
      pin.weaponScroll = sc > 0 ? 1 : sc < 0 ? -1 : 0;
      pin.jump = false;
      pin.jumped = d('jump') > 0;
      pin.landed = d('land') > 0;
      pin.fallDmg = (p.fallTotal - m.fall) & 65535;
      m.seen = { ...p.c };
      m.scroll = p.scrollSum;
      m.fall = p.fallTotal;
      inputs.set(m.survivorId, pin);
    }
  }

  /** After each host tick: snapshots at 20 Hz, events with them, pings every 2 s. */
  afterTick(world: World): void {
    if (++this.tick % SNAP_EVERY !== 0 || !this.members.size) return;
    const snap = writeSnapshot(this.w, world, ++this.seq);
    // one encoding (and one compression) of the tick's snapshot and events, shared by every client
    const ev = this.pending.size ? JSON.stringify(this.pending.message()) : null;
    this.pending = new EventBatch();
    const targets = [...this.members.values()].filter((m) => m.survivorId).map((m) => m.link);
    if (this.tick % 12 === 0) { const d = this.shared.diff(world.shared); if (d) for (const l of targets) this.post(l, d); }
    if (canCompress) {
      pack(MSG_SNAPSHOT_Z, snap).then((z) => { for (const l of targets) l.sendFast(z); }).catch(() => { for (const l of targets) l.sendFast(snap); });
      if (ev) {
        const zev = pack(MSG_EVENTS_Z, ev);
        this.out = this.out.then(() => zev).then((z) => { for (const l of targets) l.sendBinary(z); }, () => { for (const l of targets) l.sendText(ev); });
      }
    } else {
      for (const l of targets) l.sendFast(snap);
      if (ev) this.out = this.out.then(() => { for (const l of targets) l.sendText(ev); });
    }
    const now = performance.now();
    if (now - this.pingT > 2000) {
      this.pingT = now;
      const ms: Record<number, number> = {};
      for (const m of this.members.values()) { this.post(m.link, { t: 'ping', c: now }); if (m.survivorId) ms[m.survivorId] = m.rtt; }
      for (const m of this.members.values()) this.post(m.link, { t: 'rtt', ms });
    }
  }

  rttOf(survivorId: number): number | undefined {
    for (const m of this.members.values()) if (m.survivorId === survivorId) return m.rtt;
    return undefined;
  }

  destroy(): void {
    for (const m of this.members.values()) this.post(m.link, { t: 'end', reason: 'The host closed the room.' });
    const net = this.net;
    setTimeout(() => net.destroy(), 300);
    if (this.world) this.world.events.tap = null;
  }
}

/** how long a guest waits for a silent host (s): in the game, and before its first word. A closed connection is noticed at once, whatever these say. */
const HOST_QUIET = 25, HOST_LOADING = 120;

/** What changed in World.shared since the last send (compared as JSON, only when its version moved). */
class SharedDiff {
  private v = -1;
  private keys = new Map<string, string>();
  private things = new Map<string, string>();

  diff(s: Shared): Extract<CtrlMsg, { t: 'sh' }> | null {
    if (s.v === this.v) return null;
    this.v = s.v;
    const k: Record<string, unknown> = {}, th: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(s)) {
      if (key === 'things' || key === 'v') continue;
      const j = JSON.stringify(val);
      if (this.keys.get(key) !== j) { this.keys.set(key, j); k[key] = val; }
    }
    for (const [id, t] of Object.entries(s.things)) {
      const j = JSON.stringify(t);
      if (this.things.get(id) !== j) { this.things.set(id, j); th[id] = t; }
    }
    for (const id of [...this.things.keys()]) if (!s.things[id]) { this.things.delete(id); th[id] = null; }
    return Object.keys(k).length || Object.keys(th).length ? { t: 'sh', k, th } : null;
  }

  full(s: Shared): Extract<CtrlMsg, { t: 'sh' }> {
    const { things, v: _v, ...k } = s;
    void _v;
    return { t: 'sh', k, th: things, full: true };
  }
}

/** Client: merge the host's change into the mirror (doors also change what we can walk through). */
function applyShared(w: World, m: Extract<CtrlMsg, { t: 'sh' }>): void {
  const { locked, ...rest } = m.k as Partial<Shared>;
  Object.assign(w.shared, rest);
  if (m.full) w.shared.things = {};
  for (const [id, t] of Object.entries(m.th)) { if (t) w.shared.things[id] = t as Thing; else delete w.shared.things[id]; }
  for (const [id, l] of Object.entries(locked ?? {})) w.setDoor(id, l);
  if (rest.rides) w.rides.net.cards_(rest.rides);
  if (m.full) w.rides.net.felled(w.shared.felled);
  w.touch();
}

export interface ClientHooks {
  onRoster(players: RosterEntry[], inGame: boolean): void;
  /** connecting progress ('' once in) */
  onStatus(status: string): void;
  onStart(msg: Extract<CtrlMsg, { t: 'start' }>): void;
  onJoin(ss: StartSurvivor): void;
  onLeave(id: number): void;
  onEnd(reason: string): void;
}

/** Co-op client: mirrors the host's World, moves its own player locally and streams its inputs to the host. */
export class CoopClient {
  readonly role = 'client';
  net = new NetClient();
  link: Link | null = null;
  world: World | null = null;
  roster: RosterEntry[] = [];
  rtt = new Map<number, number>();
  private snaps: Snapshot[] = [];
  private renderT = -1;
  private w = new Writer();
  private seq = 0;
  private tickN = 0;
  private c = newCounters();
  private scrollSum = 0;
  private fallTotal = 0;
  private slot = -1;
  private reloadAt = -1;
  private prevFire = false;
  private tele = { seq: -1 };
  private cache = new ApplyCache();
  /**
   * Seconds without a word from the host, counted in drawn frames and not by the clock: when this page itself stands still (building
   * the campus, compiling shaders, a laptop that slept) what the host sent is waiting in line, and the host is not to blame.
   */
  private quiet = 0;
  private heard = false;
  private ended = false;
  /** reliable messages are handled in arrival order, compressed event batches included */
  private inQ: Promise<void> = Promise.resolve();

  constructor(code: string, private profile: Profile, private hooks: ClientHooks, onConnectError: (msg: string) => void) {
    this.net.onError = (msg) => { if (!this.link) onConnectError(msg); };
    this.net.onStatus = (s) => this.hooks.onStatus(s);
    this.net.onLink = (link) => {
      this.link = link;
      this.hooks.onStatus('');
      link.onCtrl = (m) => { this.quiet = 0; this.inQ = this.inQ.then(() => this.onCtrl(m)); };
      link.onBinary = (b) => this.onBinary(b);
      link.onClose = () => this.end('Lost connection to the host.');
      link.send({ t: 'hello', v: PROTOCOL, ver: VERSION, profile: this.profile });
      setTimeout(() => link.route().then((r) => { if (r !== 'unknown') this.hooks.onStatus(r === 'relay' ? 'Connected via the relay server.' : r === 'friend' ? 'Connected: a friend in the room passes your data on.' : 'Connected directly to the host.'); }), 1500);
    };
    this.net.connect(code);
  }

  private end(reason: string): void {
    if (this.ended) return;
    this.ended = true;
    this.hooks.onEnd(reason);
  }

  private onCtrl(m: CtrlMsg): void {
    switch (m.t) {
      case 'roster': this.roster = m.players; this.hooks.onRoster(m.players, m.inGame); break;
      case 'reject': this.end(m.reason); break;
      case 'start':
        try { this.hooks.onStart(m); } catch (e) { console.error('[net] the game did not start here', e); this.end('The game could not start on your side. Reload the page (Ctrl + Shift + R) and join again.'); }
        break;
      case 'join': this.hooks.onJoin(m.survivor); break;
      case 'leave': this.hooks.onLeave(m.id); break;
      case 'ping': this.link?.send({ t: 'pong', c: m.c }); break;
      case 'rtt': this.rtt = new Map(Object.entries(m.ms).map(([k, v]) => [Number(k), v])); break;
      case 'bridge': this.net.bridge(m.to); break;
      case 'end': this.end(m.reason); break;
      case 'sh': if (this.world) applyShared(this.world, m); break;
      case 'ev': {
        const w = this.world;
        if (!w) break;
        for (const [type, payload] of decodeEvents(m)) {
          // our own jumps and landings already played here (World.movePlayer)
          if ((type === 'jump' || type === 'land' || type === 'dodge') && (payload as { actorId: number }).actorId === w.localPlayerId) continue;
          if (type === 'ride') { const q = payload as GameEvents['ride']; if (w.rides.net.echo(q.act, q.playerId)) continue; }
          if (type === 'topple') fell(w.collision, (payload as GameEvents['topple']).i);
          w.events.emit(type, payload as never);
        }
        break;
      }
    }
  }

  private onBinary(b: ArrayBuffer): void {
    if (!b.byteLength) return;
    this.quiet = 0;
    const type = new Uint8Array(b, 0, 1)[0];
    if (type === MSG_EVENTS_Z) {
      const dec = unpack(b);
      this.inQ = this.inQ.then(() => dec).then((u) => this.onCtrl(JSON.parse(new TextDecoder().decode(u)) as CtrlMsg), (e) => console.warn('[net] bad event batch', e));
      return;
    }
    if (type === MSG_SNAPSHOT_Z) { unpack(b).then((u) => this.onSnapshot(u.buffer as ArrayBuffer), (e) => console.warn('[net] bad snapshot', e)); return; }
    this.onSnapshot(b);
  }

  private onSnapshot(b: ArrayBuffer): void {
    if (!this.world || !b.byteLength) return;
    const r = new Reader(b);
    if (r.u8() !== MSG_SNAPSHOT) return;
    const s = readSnapshot(r, performance.now());
    const last = this.snaps[this.snaps.length - 1];
    if (last && s.seq <= last.seq) return; // late (unordered channel)
    this.snaps.push(s);
    if (this.snaps.length > 12) this.snaps.shift();
    this.heard = true;
  }

  beginGame(world: World): void {
    this.world = world;
    this.snaps = [];
    this.renderT = -1;
    this.tele.seq = -1;
    this.cache = new ApplyCache();
    this.quiet = 0;
    this.heard = false;
  }

  endGame(): void { this.world = null; this.snaps = []; }

  /** The first snapshot has placed our player (until then the mirror doesn't know where anyone is). */
  get ready(): boolean { return this.tele.seq >= 0; }

  /** After the local prediction tick: count one-shot presses, send the pose + input at 30 Hz. */
  sendInput(pin: PlayerInput, p: Survivor, climbing: boolean): void {
    const c = this.c;
    if (pin.fire && !this.prevFire) c.fire++;
    this.prevFire = pin.fire;
    if (pin.reload) { c.reload++; this.reloadAt = p.reloadT >= 0 ? Math.min(1, p.reloadT / p.reloadDur) : -1; }
    if (pin.interactPressed) c.interact++;
    if (pin.melee) c.melee++;
    if (pin.command) c.command++;
    if (pin.grenade) c.grenade++;
    if (pin.torch) c.torch++;
    if (pin.heal) c.heal++;
    if (pin.swapThrow) c.swap++;
    if (pin.shout) c.shout++;
    if (p.netDodged) { c.dodge++; p.netDodged = false; }
    if (pin.weaponSlot >= 0) { c.slot++; this.slot = pin.weaponSlot; }
    if (pin.weaponScroll) this.scrollSum += pin.weaponScroll;
    if (p.netJumped) { c.jump++; p.netJumped = false; }
    if (p.netLanded) { c.land++; p.netLanded = false; }
    if (p.pendingFall) { this.fallTotal += p.pendingFall; p.pendingFall = 0; }
    const rides = this.world?.rides;
    if (rides?.net.out.length && this.link) this.link.send({ t: 'ride', q: rides.net.out.splice(0) });
    if (++this.tickN % 2 !== 0 || !this.link) return;
    const mine = rides?.drives(p);
    const cam = Number.isFinite(pin.camX);
    this.link.sendFast(writeInput(this.w, {
      seq: ++this.seq, px: p.pos.x, py: p.pos.y, pz: p.pos.z, vx: p.vel.x, vy: p.vy, vz: p.vel.z, pyaw: p.yaw,
      yaw: pin.yaw, pitch: pin.pitch, camX: cam ? pin.camX : p.pos.x, camY: cam ? pin.camY : p.pos.y + 1.6, camZ: cam ? pin.camZ : p.pos.z,
      moveX: pin.moveX, moveZ: pin.moveZ, fire: pin.fire, aim: pin.aim, sprint: pin.sprint, interact: pin.interact,
      grounded: p.grounded, climb: climbing, tumbling: p.tumbleT >= 0, ride: mine ? rideSnap(mine) : null, c, reloadAt: this.reloadAt, slot: this.slot, scrollSum: this.scrollSum, fallTotal: this.fallTotal,
      tele: Math.max(0, this.tele.seq),
    }));
  }

  /** Before drawing: write the host's state at (newest snapshot − INTERP) into the mirror World. */
  interpolate(dt: number): void {
    const w = this.world;
    if (!w) return;
    const was = this.quiet, limit = this.heard ? HOST_QUIET : HOST_LOADING;
    this.quiet += Math.min(dt, 0.1);
    if (this.quiet > limit) { this.end('The host stopped responding.'); return; }
    if (this.quiet > 5 && Math.floor(this.quiet / 5) > Math.floor(was / 5)) w.events.emit('message', { text: this.heard ? 'Nothing from the host for a moment. Hold on…' : 'The host is still loading the campus. Hold on…', kind: 'warn' });
    const n = this.snaps.length;
    if (!n) return;
    const latest = this.snaps[n - 1];
    const target = latest.time - INTERP;
    if (this.renderT < 0 || Math.abs(this.renderT - target) > 0.35) this.renderT = target;
    else this.renderT += dt + (target - this.renderT) * Math.min(1, dt * 2);
    let a: Snapshot | null = null;
    let b = latest;
    for (let i = 0; i < n; i++) {
      if (this.snaps[i].time >= this.renderT) { b = this.snaps[i]; a = i > 0 ? this.snaps[i - 1] : null; break; }
    }
    if (b === latest && latest.time < this.renderT) a = n > 1 ? this.snaps[n - 2] : null;
    const t = a ? Math.min(1, Math.max(0, (this.renderT - a.time) / Math.max(1e-4, b.time - a.time))) : 1;
    applySnapshot(w, a, b, t, this.tele, this.cache, dt);
  }

  destroy(): void { this.ended = true; this.net.destroy(); }
}

const COLOR = /^#[0-9a-f]{6}$/i;
/** Clamp what a peer tells us about itself. */
function sanitize(p: Profile): Profile {
  const L = p?.look ?? ({} as Profile['look']);
  const c = (v: unknown, d: string) => (typeof v === 'string' && COLOR.test(v) ? v : d);
  return {
    name: String(p?.name ?? 'Student').replace(/[<>&"]/g, '').trim().slice(0, 16) || 'Student',
    look: {
      body: L.body === 'female' ? 'female' : 'male', skin: c(L.skin, '#a36a45'), hair: c(L.hair, '#161210'), shirt: c(L.shirt, '#7a1f2b'),
      pants: c(L.pants, '#243044'), shoes: c(L.shoes, '#f2f2f2'), accessory: c(L.accessory, '#2d59a8'), seed: Number(L.seed) | 0,
    },
  };
}
export { sanitize as sanitizeProfile };
