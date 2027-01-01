/**
 * Getting through a strict router without a relay. Such a router (symmetric or carrier-grade NAT) gives a socket a new public port
 * for every partner, so the ports its STUN servers report are not the one a friend has to knock at, and the friend's own router
 * lets nobody in at whom it has not knocked. Two things are done about it; each side decides for itself which is its part:
 *
 * - `widen`, towards a partner who is strict: knock at likely ports as well. Some routers count upwards or stay within a small block
 *   of ports, which a few guesses find; otherwise a steady trickle of random ones.
 * - `salvo`, by the one who is strict when the partner is not: some dozens of sockets knock at the friend's one port, each of them
 *   behind a public port of its own. They are copies of one connection (same certificate, same passwords), so whichever the
 *   friend's guesses happen to hit is simply the connection. One match among sockets x guesses is enough (the birthday trick);
 *   within a block of 2000 ports that takes a second or two, over all 64 000 it is a matter of luck within the time a guest waits, so NetClient and NetHost do it twice.
 */
import type { DataConnection } from 'peerjs';

const FIRST = 64, RATE = 10, EVERY = 500, MOST = 800;
const CLONES = 96;

type Seen = Map<string, number[]>;
const strict = (seen: Seen): boolean => [...seen.values()].reduce((n, p) => n + p.length, 0) > 1;

/** Likely public ports of a socket seen at `ports` (in that order), the likeliest first. */
export function guessPorts(ports: number[], rand: () => number = Math.random, n = FIRST): number[] {
  const out = new Set<number>(), add = (p: number): void => { if (p >= 1024 && p <= 65535 && !ports.includes(p) && out.size < n) out.add(p); };
  const top = Math.max(...ports), low = Math.min(...ports), last = ports[ports.length - 1], step = ports.length > 1 ? last - ports[ports.length - 2] : 0;
  if (ports.length > 1 && top - low <= 256) { // it counts
    if (Math.abs(step) > 1) for (let k = 1; k <= 12; k++) add(last + step * k);
    for (let k = 1; k <= 40; k++) add(top + k);
    for (let k = 1; k < 40; k++) add(low - k);
  }
  const wide = ports.length > 1 && top - low < 4096; // it throws dice, within one block of ports per customer or over all
  const a = wide ? Math.max(1024, low - 512) : 1024, b = wide ? Math.min(65535, top + 512) : 65535;
  for (let i = 0; i < n * 3 && out.size < n; i++) add(Math.floor(a + rand() * (b - a)));
  return [...out];
}

/** The public addresses in a candidate line or an SDP. */
function addresses(text: string, seen: Seen = new Map()): Seen {
  for (const m of text.matchAll(/candidate:(\S+) 1 udp \d+ (\d+\.\d+\.\d+\.\d+) (\d+) typ srflx/gi)) {
    if (m[1].startsWith('77')) continue; // one of our guesses (widen)
    const p = seen.get(m[2]) ?? [], port = Number(m[3]);
    if (!p.includes(port)) p.push(port);
    seen.set(m[2], p);
  }
  return seen;
}

/** Lets a connection try the likely ports of a strict partner as well as the ones it is told. Call before its candidates arrive. */
export function widen(pc: RTCPeerConnection | null | undefined): void {
  if (!pc) return;
  const add = pc.addIceCandidate.bind(pc), seen: Seen = new Map(), tried = new Set<string>();
  let like: RTCIceCandidateInit | null = null, timer = 0;
  const knock = (ip: string, n: number): void => {
    for (const p of guessPorts(seen.get(ip)!, Math.random, n)) {
      const key = `${ip}:${p}`;
      if (!like || tried.has(key) || tried.size >= MOST) continue;
      tried.add(key);
      add({ ...like, candidate: `candidate:77${p} 1 udp 1000000 ${ip} ${p} typ srflx raddr 0.0.0.0 rport 0 generation 0${/ ufrag \S+/.exec(like.candidate!)?.[0] ?? ''}` }).catch(() => { /* a guess */ });
    }
  };
  const trickle = (): void => {
    if (pc.signalingState === 'closed' || !['new', 'checking'].includes(pc.iceConnectionState) || tried.size >= MOST) { clearInterval(timer); return; }
    const ips = [...seen.keys()];
    for (const ip of ips) knock(ip, Math.ceil(RATE / ips.length));
  };
  pc.addIceCandidate = (async (c?: RTCIceCandidateInit | null): Promise<void> => {
    await add(c ?? undefined);
    if (!c?.candidate) return;
    const before = JSON.stringify([...seen]);
    addresses(c.candidate, seen);
    if (JSON.stringify([...seen]) === before || !strict(seen)) return;
    like = JSON.parse(JSON.stringify(c)) as RTCIceCandidateInit;
    for (const [ip, ports] of seen) if (ports.length > 1) knock(ip, FIRST);
    timer ||= window.setInterval(trickle, EVERY);
  }) as RTCPeerConnection['addIceCandidate'];
}

/** the parts of PeerJS's connection that a copy has to take over */
interface Inner { peerConnection: RTCPeerConnection; dataChannel: RTCDataChannel | null; _initializeDataChannel(dc: RTCDataChannel): void }

/**
 * We are strict and `conn` has not opened: send its copies. Returns false when there is no point (the partner is strict as well, or
 * the two have not exchanged their descriptions yet). `hit` is called when one of them got through and has become the connection.
 */
export function salvo(conn: DataConnection, hit: () => void = () => {}): boolean {
  const c = conn as unknown as Inner, first = c.peerConnection, mine = first?.localDescription, theirs = first?.remoteDescription;
  if (!first || !mine || !theirs || first.signalingState !== 'stable') return false;
  const seen = addresses(theirs.sdp);
  if (!seen.size || strict(seen)) return false;
  const ufrag = /a=ice-ufrag:(.*)/.exec(mine.sdp)![1].trim(), pwd = /a=ice-pwd:(.*)/.exec(mine.sdp)![1].trim(), offering = mine.type === 'offer';
  const cfg = { ...first.getConfiguration(), iceServers: [] }, copies = new Set<RTCPeerConnection>(), t0 = performance.now();
  // our own guesses at the partner's ports have no place here
  const sdp = theirs.sdp.replace(/a=candidate:77\d+ .*\r\n/g, '');
  let done = false;
  const stop = (keep?: RTCPeerConnection): void => { done = true; clearInterval(timer); for (const p of copies) if (p !== keep) p.close(); copies.clear(); };
  const take = (pc: RTCPeerConnection, dc: RTCDataChannel | null): void => {
    if (done) return;
    stop(pc);
    const old = c.dataChannel;
    if (old) old.onopen = old.onclose = old.onmessage = null;
    first.onicecandidate = first.oniceconnectionstatechange = first.ondatachannel = null;
    c.peerConnection = pc;
    pc.oniceconnectionstatechange = () => { if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') conn.close(); };
    pc.ondatachannel = (e) => { if (e.channel.label !== 'pe-fast') c._initializeDataChannel(e.channel); };
    if (dc) c._initializeDataChannel(dc);
    first.close();
    hit();
  };
  const copy = async (): Promise<void> => {
    const pc = new RTCPeerConnection(cfg);
    copies.add(pc);
    pc.oniceconnectionstatechange = () => {
      const s = pc.iceConnectionState;
      if (s === 'connected' || s === 'completed') take(pc, dc);
      else if (s === 'failed') { pc.close(); copies.delete(pc); } // (the timer sends another)
    };
    const same = (d: RTCSessionDescriptionInit): RTCSessionDescriptionInit => ({ type: d.type, sdp: d.sdp!.replace(/a=ice-ufrag:.*/g, `a=ice-ufrag:${ufrag}`).replace(/a=ice-pwd:.*/g, `a=ice-pwd:${pwd}`) });
    let dc: RTCDataChannel | null = null;
    try {
      if (offering) {
        dc = pc.createDataChannel(conn.label, { ordered: conn.reliable });
        await pc.setLocalDescription(same(await pc.createOffer()));
        await pc.setRemoteDescription({ type: theirs.type, sdp });
      } else {
        await pc.setRemoteDescription({ type: theirs.type, sdp });
        await pc.setLocalDescription(same(await pc.createAnswer()));
      }
    } catch (e) { // (a browser that does not allow it: no copies then)
      if (!done) { console.warn('[net] no copies of the connection here', e); stop(); }
    }
  };
  // the original may fail or get through meanwhile; PeerJS must not close the connection for the former
  first.oniceconnectionstatechange = () => { const s = first.iceConnectionState; if (s === 'connected' || s === 'completed') stop(); };
  const timer = window.setInterval(() => {
    if (!conn.peerConnection || performance.now() - t0 > 48_000) { stop(); return; }
    for (let i = 0; i < 6 && copies.size < CLONES; i++) void copy();
  }, 60);
  return true;
}
