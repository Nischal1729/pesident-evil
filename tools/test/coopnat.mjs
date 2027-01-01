/**
 * Two players, one behind a strict router (a new random public port for every partner) and one behind an ordinary home router
 * (one port, but nobody gets in at whom it has not knocked first), with no relay: the case of punch.ts. Both routers are played by
 * this script: every address the two pages send each other is replaced by one of ours, and we pass packets on by the rules.
 *   WHO=guest|host (who is strict)  BLOCK=1500 (ports the strict router picks from)  node tools/test/run.mjs tools/test/coopnat.mjs
 */
import dgram from 'node:dgram';
import os from 'node:os';
export const options = { size: '640x360', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
const IP = Object.values(os.networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal).address;
const bind = (port = 0) => new Promise((ok, no) => { const s = dgram.createSocket('udp4'); s.on('error', no); s.bind(port, IP, () => { s.removeAllListeners('error'); s.on('error', () => {}); ok(s); }); });
/** the name in a STUN request: "theirs:mine" (a security program on this computer may send the browser's packets from a port of its own, so ports do not tell who it is) */
const who = (m) => { if (m.length < 24 || m[0] !== 0 || m[1] !== 1) return ''; for (let i = 20; i + 4 <= m.length;) { const ty = m.readUInt16BE(i), n = m.readUInt16BE(i + 2); if (ty === 6) return m.toString('utf8', i + 4, i + 4 + n).split(':')[1]; i += 4 + n + ((4 - (n % 4)) % 4); } return ''; };
async function routers(block) {
  const base = Number(process.env.BASE ?? 41000), strict = new Map(), home = new Map(), real = new Map(), n = { guesses: new Set(), sockets: new Set(), in: 0, out: 0, dropped: 0, first: 0 };
  // the strict router's public ports: q -> { inside: port of its player's socket, to: the home router's public port }
  const flow = new Map(); // `${inside}>${P}` -> q
  for (let p = base; p < base + block; p++) { try { const s = await bind(p), e = { s, inside: 0, to: 0 }; strict.set(p, e); s.on('message', (m, r) => { // from the home player, who knocks at p
    const h = real.get(r.port) ?? home.get(who(m)); if (!h) return;
    real.set(r.port, h); h.port = r.port; n.first ||= Date.now();
    n.guesses.add(`${h.pub}>${p}`); h.knocked.add(p);
    if (e.inside && e.to === h.pub) { n.in++; h.s.send(m, e.inside, IP); }
  }); } catch { /* taken by another program */ } }
  const free = [...strict.keys()].sort(() => Math.random() - 0.5);
  return { n, close: () => { for (const e of strict.values()) e.s.close(); for (const h of home.values()) h.s.close(); },
    stun: () => [free[free.length - 1 - Math.floor(Math.random() * 50)], free[free.length - 51 - Math.floor(Math.random() * 50)]],
    async public(port, name) { let h = home.get(name); if (h) return h.pub; const s = await bind(); h = { s, port, pub: s.address().port, knocked: new Set() }; home.set(name, h);
      s.on('message', (m, r) => { // from the strict player's socket r.port, to the home router
        const k = `${r.port}>${h.pub}`; let q = flow.get(k); if (!q) { q = free.shift(); if (!q) return; flow.set(k, q); Object.assign(strict.get(q), { inside: r.port, to: h.pub }); n.sockets.add(r.port); }
        if (h.knocked.has(q)) { n.out++; strict.get(q).s.send(m, h.port, IP); } else n.dropped++;
      }); return h.pub; } };
}
export default async (t) => {
  const WHO = process.env.WHO ?? 'guest', R = await routers(Number(process.env.BLOCK ?? 1500)), B = await t.browser.newPage();
  B.on('pageerror', (e) => t.log('pageerror', e.message));
  await t.ready(); await B.goto(t.url, { waitUntil: 'domcontentloaded' }); await B.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200, timeout: 60000 });
  for (const [p, strict] of [[t.page, WHO === 'host'], [B, WHO === 'guest']]) {
    await p.exposeFunction('natAddress', async (port, name) => (strict ? R.stun() : [await R.public(port, name)]));
    await p.evaluate(async (strict, ip) => {
      let id = 0, due = new Map(); window.requestAnimationFrame = (f) => { due.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => due.delete(i); setInterval(() => { const q = due; due = new Map(); for (const f of q.values()) f(performance.now()); }, 50);
      (await import('/src/net/netcheck.ts')).assumeNetwork({ kind: strict ? 'strict' : 'open', v6: false });
      const send = WebSocket.prototype.send, mine = (c) => c.split(' ')[4] === ip; window.copies = 0;
      const P = window.RTCPeerConnection; window.RTCPeerConnection = class extends P { constructor(c) { super(c); window.copies++; (window.pcs ??= []).push(this); } };
      WebSocket.prototype.send = function (d) {
        let m; try { m = JSON.parse(d); } catch { return send.call(this, d); }
        if (m.type === 'OFFER' || m.type === 'ANSWER') { m.payload.sdp.sdp && (m.payload.sdp = { type: m.payload.sdp.type, sdp: m.payload.sdp.sdp.replace(/a=candidate:.*\r\n/g, '') }); return send.call(this, JSON.stringify(m)); }
        if (m.type !== 'CANDIDATE') return send.call(this, d);
        const c = m.payload.candidate; if (!/typ host/.test(c.candidate) || !/ udp /i.test(c.candidate) || !mine(c.candidate)) return; // (what the real servers say has no place here)
        const f = c.candidate.split(' ');
        void window.natAddress(Number(f[5]), /ufrag (\S+)/.exec(c.candidate)[1]).then((ports) => { for (const p of ports) send.call(this, JSON.stringify({ ...m, payload: { ...m.payload, candidate: { ...c, candidate: `candidate:${p} 1 udp 1677729535 ${ip} ${p} typ srflx raddr 0.0.0.0 rport 0 generation 0 ufrag ${/ufrag (\S+)/.exec(c.candidate)[1]}` } } })); });
      };
    }, strict, IP);
  }
  await t.evaluate(() => { window.game.profile.name = 'Host'; window.game.hostRoom(); });
  await t.page.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 30000 });
  const code = await t.evaluate(() => window.game.coop.code), t0 = Date.now();
  await B.evaluate((c) => { window.game.profile.name = 'Guest'; window.game.joinRoom(c); }, code);
  if (process.env.LOOK) { await new Promise((q) => setTimeout(q, 9000)); for (const [n, p] of [['host', t.page], ['guest', B]]) t.log(n, await p.evaluate(async () => { const out = []; for (const pc of window.pcs.slice(0, 2)) { const s = [...(await pc.getStats()).values()], k = {}; for (const q of s) if (q.type === 'candidate-pair') k[`${q.state} sent ${Math.min(9, q.requestsSent)} got ${Math.min(9, q.requestsReceived)}`] = (k[`${q.state} sent ${Math.min(9, q.requestsSent)} got ${Math.min(9, q.requestsReceived)}`] ?? 0) + 1;
    out.push(pc.iceConnectionState, pc.signalingState, JSON.stringify(k), 'local', s.filter((q) => q.type === 'local-candidate').map((q) => `${q.address}:${q.port}/${q.candidateType}`).join(' '), 'remote', s.filter((q) => q.type === 'remote-candidate').length, s.filter((q) => q.type === 'remote-candidate').slice(0, 4).map((q) => `${q.address}:${q.port}/${q.candidateType}`).join(' ')); } return out.join(' | '); })); }
  const r = await B.waitForFunction(() => (window.game.coop?.link ? 'in' : window.game.coop ? null : `out: ${window.game.menu.coopError}`), { polling: 100, timeout: 60000 }).then((h) => h.jsonValue(), () => 'nothing');
  await new Promise((q) => setTimeout(q, 2500));
  t.log(`${WHO} strict: ${r} after ${((Date.now() - t0 - 2500) / 1000).toFixed(1)} s; connections made: host ${await t.evaluate(() => window.copies)}, guest ${await B.evaluate(() => window.copies)}; sockets seen by the strict router ${R.n.sockets.size}, ports tried by the other side ${R.n.guesses.size}, packets in ${R.n.in}, out ${R.n.out}, dropped ${R.n.dropped}`);
  t.log('room:', await t.evaluate(() => window.game.coop.roster().map((m) => `${m.name}:${m.route ?? 'host'}`).join(' ')));
  if (r === 'in') { // and it plays
    await t.evaluate(() => window.game.startCoopGame({ mode: 'endless', difficulty: 'core' }));
    const there = await B.waitForFunction(() => window.game.world?.player && window.game.coop?.snaps?.length > 3, { polling: 200, timeout: 40000 }).then(() => true, () => false);
    t.log('the guest plays:', there, there && r === 'in' ? 'NAT OK' : 'NAT FAILED');
  } else t.log('NAT FAILED');
  R.close();
};
