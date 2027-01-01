import Peer, { type DataConnection } from 'peerjs';
import { wakeInterval } from '../core/wakeTimer';
import { iceConfig, routeOf, type Route } from './ice';
import { checkNetwork, type NetCheck } from './netcheck';
import type { CtrlMsg } from './protocol';
import { salvo, widen } from './punch';

/**
 * Peer-to-peer transport (PeerJS). The public PeerJS broker (0.peerjs.com) only introduces the browsers; game traffic
 * then flows directly between them over WebRTC. The host registers the peer id PREFIX + room code; clients connect to it.
 *
 * Some networks do not let two browsers reach each other at once, or at all. What is done about it, without any server of ours:
 * several connections are tried side by side, each with new sockets (NetClient); likely ports of a strict router are tried as
 * well (punch.ts); and when nothing opens, the host asks somebody who is already in the room to pass the data on ("bridge").
 */
const PREFIX = 'pesident-evil-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export function newRoomCode(): string {
  let c = '';
  const r = new Uint32Array(5);
  crypto.getRandomValues(r);
  for (const v of r) c += CODE_CHARS[v % CODE_CHARS.length];
  return c;
}
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

/** what a connection is asked for (PeerJS metadata): by somebody passing data on for `from`, or to somebody it is passed on to */
interface Meta { from?: string; bridge?: boolean }

/** A connection to one peer: the reliable PeerJS channel (JSON control + events) and an unreliable binary channel. */
export class Link {
  fast: RTCDataChannel | null = null;
  onCtrl: (m: CtrlMsg) => void = () => {};
  onBinary: (b: ArrayBuffer) => void = () => {};
  onClose: () => void = () => {};
  closed = false;
  bytesOut = 0;

  /** `id`: who is at the other end; `bridged`: a friend in the room passes the data on */
  constructor(public conn: DataConnection, public id = conn.peer, public bridged = false) {
    conn.on('data', (d: unknown) => {
      if (typeof d === 'string') {
        let m: CtrlMsg;
        try { m = JSON.parse(d) as CtrlMsg; } catch { return; }
        this.onCtrl(m);
      } else if (d instanceof ArrayBuffer) this.onBinary(d);
      else if (ArrayBuffer.isView(d)) this.onBinary(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer);
    });
    conn.on('close', () => this.close());
    conn.on('error', () => this.close());
  }

  /** How the data travels, once open. */
  route(): Promise<Route> { return this.bridged ? Promise.resolve('friend') : routeOf(this.conn.peerConnection); }

  /** Both ends create the same pre-negotiated channel on the connection's RTCPeerConnection (no extra signalling). */
  openFast(): void {
    const pc = this.conn.peerConnection;
    if (!pc) return;
    try {
      const ch = pc.createDataChannel('pe-fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
      ch.binaryType = 'arraybuffer';
      ch.onmessage = (e) => { if (e.data instanceof ArrayBuffer) this.onBinary(e.data); };
      this.fast = ch;
    } catch (e) {
      console.warn('[net] unreliable channel unavailable, using the reliable one', e);
    }
  }

  send(m: CtrlMsg): void { this.sendText(JSON.stringify(m)); }

  /** Binary over the reliable channel (compressed event batches, which must arrive, in order). */
  sendBinary(b: ArrayBuffer): void {
    if (this.closed || !this.conn.open) return;
    this.bytesOut += b.byteLength;
    this.conn.send(b);
  }

  /** An already-serialised control message (one encoding shared by every client). */
  sendText(s: string): void {
    if (this.closed || !this.conn.open) return;
    this.bytesOut += s.length;
    this.conn.send(s);
  }

  /** Snapshots / inputs: dropped rather than queued when the link is congested (the next one supersedes them). */
  sendFast(b: ArrayBuffer): void {
    if (this.closed) return;
    this.bytesOut += b.byteLength;
    const f = this.fast;
    if (f && f.readyState === 'open') { if (f.bufferedAmount < 256 * 1024) f.send(b); }
    else if (this.conn.open && (this.conn.dataChannel?.bufferedAmount ?? 0) < 256 * 1024) this.conn.send(b);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    try { this.fast?.close(); } catch { /* already closed */ }
    try { this.conn.close(); } catch { /* already closed */ }
    this.onClose();
  }
}

const describe = (e: { type?: string; message?: string }) =>
  e.type === 'peer-unavailable' ? 'Room not found — check the code.'
    : e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error' ? 'Could not reach the matchmaking server.'
      : e.type === 'browser-incompatible' ? 'This browser does not support WebRTC.'
        : e.message ?? String(e.type ?? e);

/** Shown when two browsers found each other but no network path opened between them. */
export function blockedMessage(relay: boolean, net?: NetCheck): string {
  if (relay) return "Couldn't connect to the host, even through the relay server. Try again, or try another network (a phone hotspot).";
  return `Couldn't reach the host: your network and the host's don't let two browsers connect (common on mobile data, Jio / Airtel fibre and campus Wi-Fi). ${
    net?.kind === 'strict' ? 'Yours is strict. ' : net?.kind === 'blocked' ? 'Yours blocks such connections: try a phone hotspot. ' : ''}It often works after a third friend has joined, because their game then passes the data on; or with both of you on the same Wi-Fi, or one of you on another network.`;
}

/**
 * Hosting: registers the room code and accepts connections. The registration must outlive a host who leaves the tab
 * in the background while friends get the code: PeerJS's own 5 s broker heartbeat runs on page timers, which a
 * hidden tab throttles to about once a minute, and the broker then forgets the room. So a worker-driven tick sends
 * our own heartbeat every 4 s and re-registers the same code whenever the broker link drops. Once the room is open,
 * broker trouble is never fatal: players already connected talk to us directly and stay.
 */
/** A page that closes says so: else the others wait for half a minute before they know. */
function byeOnLeave(bye: () => void): void { if (typeof addEventListener === 'function') addEventListener('pagehide', bye); }

export class NetHost {
  peer: Peer | null = null;
  code = '';
  /** '' when the room is registered, else what's happening (shown in the lobby) */
  status = '';
  onReady: (code: string) => void = () => {};
  onLink: (link: Link) => void = () => {};
  onError: (msg: string) => void = () => {};
  onStatus: (status: string) => void = () => {};
  /** somebody knocks, but no path has opened for a while: can a player in the room help? (true: one was asked) */
  onHard: (who: string) => boolean = () => false;
  /** a player's connection reached us but no network path opened (see blockedMessage) */
  onJoinFailed: () => void = () => {};
  /** who knocks: open = a path was found */
  private knocking = new Map<string, { open: boolean; since: number; asked: number; salvos: number }>();
  private net: NetCheck | null = null;
  private tries = 0;
  private opened = false;
  private stopped = false;
  private stopTick: (() => void) | null = null;
  constructor() { byeOnLeave(() => this.destroy()); }

  start(): void {
    void this.register(newRoomCode());
    this.stopTick ??= wakeInterval(4000, () => this.keepAlive());
  }

  private setStatus(s: string): void {
    if (s === this.status) return;
    this.status = s;
    this.onStatus(s);
  }

  private async register(code: string): Promise<void> {
    this.code = code;
    void checkNetwork().then((n) => { this.net = n; });
    const [ice, cert] = await Promise.all([iceConfig(), certificate()]);
    if (this.stopped) return;
    const peer = new Peer(PREFIX + code, { debug: 1, config: { iceServers: ice.servers, ...cert } });
    this.peer = peer;
    peer.on('open', () => {
      this.setStatus('');
      if (!this.opened) { this.opened = true; this.onReady(this.code); }
    });
    peer.on('connection', (conn) => this.knock(conn));
    peer.on('error', (e: { type?: string; message?: string }) => {
      if (e.type === 'peer-unavailable') return; // a client that vanished mid-handshake
      if (!this.opened) {
        // a brand-new room whose random code is taken: try another code
        if (e.type === 'unavailable-id' && this.tries++ < 4) { peer.destroy(); void this.register(newRoomCode()); return; }
        this.onError(describe(e));
        return;
      }
      // an open room keeps its code (friends already have it); keepAlive retries. 'unavailable-id' here means the
      // broker still holds our dropped session and frees it within about a minute.
      this.setStatus('Reconnecting to the matchmaking server… (players already in stay connected)');
    });
  }

  /** One of a guest's tries (there are several side by side), or a player passing on the data of a guest. */
  private knock(conn: DataConnection): void {
    widen(conn.peerConnection);
    const from = (conn.metadata as Meta | undefined)?.from, who = from ?? conn.peer, now = performance.now();
    let k = this.knocking.get(who);
    if (!k || now - k.since > 90_000) this.knocking.set(who, k = { open: false, since: now, asked: 0, salvos: 0 });
    const q = k;
    // behind a strict router ourselves: many sockets for one of their tries, and for another one some seconds later
    setTimeout(() => { if (!q.open && q.salvos < (performance.now() - q.since < 9000 ? 1 : 2) && this.net?.kind === 'strict' && conn.peerConnection && salvo(conn)) q.salvos++; }, 3000);
    conn.on('open', () => {
      q.open = true;
      const link = new Link(conn, who, !!from);
      link.openFast();
      this.onLink(link);
    });
  }

  /** Whoever has knocked for some seconds in vain gets help; after the last try the lobby hears that somebody did not get in. */
  private helpGuests(): void {
    const now = performance.now();
    for (const [who, k] of this.knocking) {
      const t = now - k.since;
      if (k.open) { if (t > 90_000) this.knocking.delete(who); continue; }
      if (t > JOIN_TIME + 4000) { this.knocking.delete(who); this.onJoinFailed(); continue; }
      if (t > 5000 && k.asked < 4 && t > 5000 + k.asked * 8000 && this.onHard(who)) k.asked++;
    }
  }

  /** Every 4 s, unthrottled: our own heartbeat on the broker socket, or a re-registration of the same code. */
  private keepAlive(): void {
    if (this.stopped || !this.opened) return;
    this.helpGuests();
    const p = this.peer;
    if (!p || p.destroyed) { void this.register(this.code); return; }
    if (p.disconnected) {
      this.setStatus('Reconnecting to the matchmaking server… (players already in stay connected)');
      try { p.reconnect(); } catch { /* a reconnect is already under way */ }
      return;
    }
    (p.socket as unknown as { send(m: object): void }).send({ type: 'HEARTBEAT' });
  }

  destroy(): void {
    this.stopped = true;
    this.stopTick?.();
    this.stopTick = null;
    this.peer?.destroy();
    this.peer = null;
  }
}

/** One certificate for all connections of a peer: the copies of punch.ts have to be indistinguishable. */
const certificate = async (): Promise<RTCConfiguration> => {
  try { return { certificates: [await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' } as AlgorithmIdentifier)] }; } catch { return {}; }
};

/** how long a guest keeps trying, and when it opens another pair of sockets */
const JOIN_TIME = 50_000, TRY_AT = [0, 1500, 3500, 6000, 9000, 12_500, 16_500, 21_000, 26_000, 31_000];

/**
 * Joining a room by its code. One try can fail for bad luck (see punch.ts), so there are several, started one after another and
 * left running side by side; the first that opens is taken, the rest are dropped. Meanwhile a friend who is in the room already
 * may call us to pass the data on. A room that does not answer is asked again: its host may be registering anew (NetHost).
 */
export class NetClient {
  peer: Peer | null = null;
  link: Link | null = null;
  onLink: (link: Link) => void = () => {};
  onError: (msg: string) => void = () => {};
  onStatus: (status: string) => void = () => {};
  private destroyed = false;
  private host = '';
  constructor() { byeOnLeave(() => this.destroy()); }
  private timers: number[] = [];
  private bridges: { close(): void }[] = [];

  async connect(code: string, attempt = 1): Promise<void> {
    this.host = PREFIX + normalizeCode(code);
    let net: NetCheck | undefined;
    void checkNetwork().then((n) => { net = n; });
    const [ice, cert] = await Promise.all([iceConfig(), certificate()]);
    if (this.destroyed) return;
    const peer = this.peer = new Peer({ debug: 1, config: { iceServers: ice.servers, ...cert } }), tries: DataConnection[] = [];
    let done = false, checking = false, missing = 0, n = 0;
    const end = (): void => { done = true; for (const t of this.timers) clearTimeout(t); this.timers = []; };
    const fail = (msg: string): void => { if (done) return; end(); peer.destroy(); if (!this.destroyed) this.onError(msg); };
    const later = (ms: number, f: () => void): void => { this.timers.push(window.setTimeout(() => { if (!done && !this.destroyed) f(); }, ms)); };
    const won = (conn: DataConnection, bridged: boolean): void => {
      if (done) { conn.close(); return; }
      end();
      for (const c of tries) if (c !== conn) c.close();
      const link = new Link(conn, conn.peer, bridged);
      link.openFast();
      this.link = link;
      this.onLink(link);
    };
    const knock = (): void => {
      if (peer.disconnected || peer.destroyed) return;
      const conn = peer.connect(this.host, { reliable: true, serialization: 'raw' });
      if (!conn) return;
      n++;
      widen(conn.peerConnection);
      tries.push(conn);
      conn.on('open', () => won(conn, false));
      conn.on('error', () => { /* this one did not work; the others go on */ });
      conn.on('iceStateChanged', (st: RTCIceConnectionState) => { if (st === 'checking') { checking = true; say(); } });
    };
    const say = (): void => { if (!done) this.onStatus(!checking ? 'Looking for the room…' : n < 4 ? 'Found the room. Connecting…' : `Found the room. No direct way yet, trying others (${n}/${TRY_AT.length})…`); };
    let begun = false;
    peer.on('open', () => {
      if (begun) return; // (back at the broker after a break)
      begun = true;
      for (const t of TRY_AT) later(t, () => { knock(); say(); });
      // a strict router: many sockets for the first try that got an answer, and later for another one
      const sent = new Set<DataConnection>();
      for (const [t, most] of [[3000, 1], [5000, 1], [9000, 2], [12_000, 2], [16_000, 2]]) later(t, () => {
        if (net?.kind === 'strict' && sent.size < most) for (const c of tries) if (!sent.has(c) && c.peerConnection && salvo(c)) { sent.add(c); break; }
      });
      later(JOIN_TIME, () => fail(checking ? blockedMessage(ice.relay, net) : 'The room did not answer. Ask the host whether it is still open, then try again.'));
    });
    // a friend in the room calls: they pass on what we and the host say to each other
    peer.on('connection', (conn) => {
      if (!(conn.metadata as Meta | undefined)?.bridge) { conn.close(); return; }
      widen(conn.peerConnection);
      conn.on('open', () => won(conn, true));
    });
    peer.on('error', (e: { type?: string; message?: string }) => {
      if (done) return;
      if (e.type === 'peer-unavailable') { // not registered: a wrong code, or its host is registering again right now
        if (++missing >= 4) fail('Room not found. Check the code, or ask the host to open a new room.');
      } else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') {
        if (begun) { try { peer.reconnect(); } catch { /* under way */ } return; }
        end(); peer.destroy();
        if (attempt >= 3) this.onError(describe(e)); else { this.onStatus(`The matchmaking server did not answer. Trying again (${attempt + 1}/3)…`); setTimeout(() => { if (!this.destroyed) void this.connect(code, attempt + 1); }, 2000); }
      } else if (e.type !== 'webrtc') fail(describe(e));
    });
  }

  /** The host asks: pass on the data of `who`, who cannot reach them. A line to each, and everything from one goes to the other. */
  bridge(who: string): void {
    const peer = this.peer;
    if (!peer || peer.destroyed || this.destroyed) return;
    const go = (): void => {
      const a = peer.connect(who, { reliable: true, serialization: 'raw', metadata: { bridge: true } satisfies Meta });
      if (!a) return;
      widen(a.peerConnection);
      const give = window.setTimeout(() => a.close(), 20_000);
      a.on('open', () => {
        clearTimeout(give);
        const b = peer.connect(this.host, { reliable: true, serialization: 'raw', metadata: { from: who } satisfies Meta });
        if (!b) { a.close(); return; }
        widen(b.peerConnection);
        this.bridges.push(pipe(a, b));
      });
      a.on('error', () => { /* they cannot reach us either */ });
    };
    if (peer.disconnected) { peer.once('open', go); try { peer.reconnect(); } catch { /* under way */ } } else go();
  }

  destroy(): void {
    this.destroyed = true;
    for (const t of this.timers) clearTimeout(t);
    for (const b of this.bridges) b.close();
    this.link?.close(); this.peer?.destroy(); this.peer = null; this.link = null;
  }
}

/** Joins two connections: both channels of each, unopened, unread. `a` is open, `b` still opening. */
function pipe(a: DataConnection, b: DataConnection): { close(): void } {
  const wait: unknown[] = [], A = new Link(a), B = new Link(b);
  let over = false;
  const close = (): void => { if (over) return; over = true; A.close(); B.close(); };
  A.onClose = B.onClose = close;
  a.removeAllListeners('data'); b.removeAllListeners('data');
  a.on('data', (d) => { if (b.open) b.send(d); else wait.push(d); });
  b.on('data', (d) => { if (a.open) a.send(d); });
  const fast = (from: Link, to: Link): void => { if (from.fast) from.fast.onmessage = (e) => { if (e.data instanceof ArrayBuffer) to.sendFast(e.data); }; };
  A.openFast(); fast(A, B);
  b.on('open', () => { B.openFast(); fast(B, A); for (const d of wait) b.send(d); wait.length = 0; });
  setTimeout(() => { if (!b.open) close(); }, 20_000);
  return { close };
}
