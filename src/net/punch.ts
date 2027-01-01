/**
 * Getting through a strict router without a relay. Such a router (carrier-grade or symmetric NAT) gives a socket a new public
 * port for every partner, so the ports the STUN servers report are not the one a friend would have to knock at. They are its
 * neighbours, though: most routers count upwards, the rest pick from a small block. So when a partner's ports differ from one
 * server to the next, we knock at the likely ones too. One hit is enough: our knock opens our own router for that port, and the
 * partner's next packet comes through. Each try of NetClient is a fresh pair of sockets, hence a fresh throw of the dice.
 */
const MAX = 64;

/** Likely public ports of a socket seen at `ports` (in that order). */
export function guessPorts(ports: number[], rand: () => number = Math.random): number[] {
  if (new Set(ports).size < 2) return []; // the same port for everybody: nothing to guess
  const out = new Set<number>(), add = (p: number): void => { if (p >= 1024 && p <= 65535 && !ports.includes(p) && out.size < MAX) out.add(p); };
  const top = Math.max(...ports), low = Math.min(...ports), last = ports[ports.length - 1], step = last - ports[ports.length - 2];
  if (top - low <= 256) { // it counts
    if (Math.abs(step) > 1) for (let k = 1; k <= 12; k++) add(last + step * k);
    for (let k = 1; k <= 40; k++) add(top + k);
    for (let k = 1; out.size < MAX && k < 40; k++) add(low - k);
  } else { // it throws dice, mostly within one block of ports per customer
    const wide = top - low < 4096, a = wide ? Math.max(1024, low - 512) : 1024, b = wide ? Math.min(65535, top + 512) : 65535;
    for (let i = 0; i < MAX * 3 && out.size < MAX; i++) add(Math.floor(a + rand() * (b - a)));
  }
  return [...out];
}

/** Lets a connection try the likely ports of its partner as well as the ones it is told. Call before its candidates arrive. */
export function widen(pc: RTCPeerConnection | null | undefined): void {
  if (!pc) return;
  const add = pc.addIceCandidate.bind(pc), seen = new Map<string, number[]>(), tried = new Set<string>();
  pc.addIceCandidate = (async (c?: RTCIceCandidateInit | null): Promise<void> => {
    await add(c ?? undefined);
    const f = c?.candidate?.split(' ');
    if (!c || !f || f[7] !== 'srflx' || f[2].toLowerCase() !== 'udp' || f[4].includes(':')) return;
    const ports = seen.get(f[4]) ?? [], port = Number(f[5]);
    if (!ports.includes(port)) ports.push(port);
    seen.set(f[4], ports);
    for (const p of guessPorts(ports)) {
      const key = `${f[4]}:${p}`;
      if (tried.has(key) || tried.size >= MAX * 2) continue;
      tried.add(key);
      const g = [...f]; g[0] = `candidate:${4000000 + p}`; g[3] = String(Math.max(1, Number(f[3]) - 65536)); g[5] = String(p);
      add({ ...JSON.parse(JSON.stringify(c)) as RTCIceCandidateInit, candidate: g.join(' ') }).catch(() => { /* a guess */ });
    }
  }) as RTCPeerConnection['addIceCandidate'];
}
