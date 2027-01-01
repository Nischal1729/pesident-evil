/**
 * What kind of network this player sits in, as far as a browser can find out: asks two STUN servers under which address they see
 * the same socket. The same port both times: others can be let in ('open'). Two different ports: the router gives every
 * partner a new one (mobile data, some fibre), so nobody can tell a friend where to knock ('strict'). No answer: UDP is shut.
 * Two strict networks never find each other without a relay (ice.ts); IPv6 on both sides does it too.
 */
export type NetKind = 'open' | 'strict' | 'blocked' | 'unknown';
export interface NetCheck { kind: NetKind; v6: boolean }

let last: { at: number; r: Promise<NetCheck> } | null = null;

export function checkNetwork(): Promise<NetCheck> {
  if (last && performance.now() - last.at < 3 * 60_000) return last.r;
  last = { at: performance.now(), r: probe() };
  return last.r;
}

/** For tests: takes this for granted. */
export function assumeNetwork(n: NetCheck): void { last = { at: Infinity, r: Promise.resolve(n) }; }

async function probe(): Promise<NetCheck> {
  let pc: RTCPeerConnection | null = null;
  try {
    pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] });
    const seen = new Set<string>();
    let hosts = 0, v6 = false;
    const done = new Promise<void>((ok) => {
      pc!.onicecandidate = (e) => {
        const c = e.candidate;
        if (!c) { ok(); return; }
        if (c.protocol && c.protocol !== 'udp') return;
        const six = !!c.address?.includes(':') && !/^(fe80|f[cd])/i.test(c.address);
        if (six) v6 = true;
        else if (c.type === 'host') hosts++;
        else if (c.type === 'srflx') seen.add(`${c.address}:${c.port}`);
      };
      setTimeout(ok, 5000);
    });
    pc.createDataChannel('check');
    await pc.setLocalDescription(await pc.createOffer());
    await done;
    return { kind: !seen.size ? (hosts ? 'blocked' : 'unknown') : seen.size > Math.max(1, hosts) ? 'strict' : 'open', v6 };
  } catch {
    return { kind: 'unknown', v6: false };
  } finally {
    pc?.close();
  }
}

/** One line for the co-op screen; `relay`: a relay server is set up, which makes the kind of network unimportant. */
export function describeNetwork(n: NetCheck, relay: boolean): string {
  if (n.kind === 'unknown') return '';
  if (relay) return 'Your network: fine. A relay server helps where a direct connection is not possible.';
  const six = n.v6 ? ' It has IPv6, so friends who have that too can still connect.' : '';
  return n.kind === 'open' ? 'Your network: open. You can host, and you can join.'
    : n.kind === 'strict' ? `Your network: strict (usual on mobile data and some fibre; a VPN or a company's security program does it too). Somebody whose network is open should host; joining may take a few tries.${six}`
      : `Your network blocks direct connections. Try another one, such as a phone hotspot.${six}`;
}
