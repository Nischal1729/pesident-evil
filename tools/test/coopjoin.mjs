/**
 * Joining a room over the public broker, without playing: a host, a guest who reaches the host, and a guest whose own tries are
 * all cut off (as between two strict networks), whom the first guest has to help in. Also the guesses of punch.ts, and a wrong code.
 *   node tools/test/run.mjs tools/test/coopjoin.mjs --quality low
 */
// (pages of one headless browser can't look each other's .local name up: hand out plain addresses)
export const options = { size: '640x360', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
export default async (t) => {
  await t.ready();
  // pages in the background are not drawn: run their frames from a timer
  const awake = (p) => p.evaluate(() => { let id = 0, due = new Map(); window.requestAnimationFrame = (f) => { due.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => due.delete(i); setInterval(() => { const q = due; due = new Map(); for (const f of q.values()) f(performance.now()); }, 50); });
  const url = t.url, open = async (cut) => {
    const p = await t.browser.newPage();
    p.on('pageerror', (e) => t.log('pageerror', e.message));
    if (cut) await p.evaluateOnNewDocument(() => { // whatever this page calls itself finds no way out; being called works
      const offer = RTCPeerConnection.prototype.createOffer;
      RTCPeerConnection.prototype.createOffer = function (...a) { this.setConfiguration({ ...this.getConfiguration(), iceTransportPolicy: 'relay' }); return offer.apply(this, a); };
    });
    await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200, timeout: 60000 }); await awake(p);
    return p;
  };
  await awake(t.page);
  t.log('guesses', await t.evaluate(async () => {
    const { guessPorts } = await import('/src/net/punch.ts');
    return JSON.stringify({ same: guessPorts([4000]).length, counts: guessPorts([4000, 4002, 4004]).slice(0, 4), dice: guessPorts([20000, 20900]).length, far: guessPorts([2000, 60000]).length });
  }));
  t.log('widen', await t.evaluate(async () => { // the guesses are taken by the browser
    const { widen } = await import('/src/net/punch.ts'), a = new RTCPeerConnection(), b = new RTCPeerConnection();
    let bad = 0, n = 0; const real = b.addIceCandidate.bind(b); b.addIceCandidate = (c) => { n++; return real(c).catch((e) => { bad++; throw e; }); };
    widen(b); a.createDataChannel('x'); const cands = []; a.onicecandidate = (e) => e.candidate && cands.push(e.candidate);
    await a.setLocalDescription(await a.createOffer()); await b.setRemoteDescription(a.localDescription); await b.setLocalDescription(await b.createAnswer()); await new Promise((r) => setTimeout(r, 400));
    const u = a.localDescription.sdp.match(/a=ice-ufrag:(\S+)/)[1];
    for (const p of [41000, 41003]) await b.addIceCandidate({ candidate: `candidate:1 1 udp 1677729535 203.0.113.7 ${p} typ srflx raddr 0.0.0.0 rport 0 generation 0 ufrag ${u}`, sdpMid: '0', sdpMLineIndex: 0 });
    await new Promise((r) => setTimeout(r, 300)); a.close(); b.close();
    return `${n} candidates given, ${bad} refused`;
  }));
  t.log('network', await t.evaluate(async () => { const m = await import('/src/net/netcheck.ts'), n = await m.checkNetwork(); return JSON.stringify(n) + ' ' + m.describeNetwork(n, false); }));
  await t.evaluate(() => { window.game.profile.name = 'Host'; window.game.hostRoom(); });
  await t.page.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 30000 });
  const code = await t.evaluate(() => window.game.coop.code), [F, C] = await Promise.all([open(false), open(true)]);
  const roster = () => t.evaluate(() => window.game.coop.roster().map((m) => `${m.name}:${m.route ?? 'host'}`).join(' '));
  const join = async (p, name) => { const t0 = Date.now(); await p.evaluate((n, c) => { window.said = []; window.game.profile.name = n; window.game.joinRoom(c); const ok = window.game.coop.hooks; const f = ok.onStatus; ok.onStatus = (s) => { window.said.push(s); f(s); }; }, name, code);
    const r = await p.waitForFunction(() => (window.game.coop?.link ? 'in' : window.game.coop ? null : 'out'), { polling: 100, timeout: 60000 }).then((h) => h.jsonValue(), () => 'nothing');
    t.log(`${name}: ${r} after ${((Date.now() - t0) / 1000).toFixed(1)} s`, JSON.stringify(await p.evaluate(() => [...new Set(window.said)]))); return r; };
  let bad = 0;
  if (await join(F, 'Friend') !== 'in') bad++;
  await new Promise((r) => setTimeout(r, 1800));
  if (await join(C, 'Strict') !== 'in') bad++;
  await new Promise((r) => setTimeout(r, 2500));
  const who = await roster(); t.log('in the room:', who); if (!/Strict:friend/.test(who)) bad++;
  // does the game run through the friend?
  await t.evaluate(() => window.game.startCoopGame({ mode: 'endless', difficulty: 'core' }));
  const there = await C.waitForFunction(() => window.game.world?.player, { polling: 200, timeout: 40000 }).then(() => true, () => false);
  await new Promise((r) => setTimeout(r, 4000));
  const s = await C.evaluate(() => ({ survivors: window.game.world?.survivors.length, snaps: window.game.coop?.snaps?.length, seq: window.game.coop?.snaps?.at(-1)?.seq })); await new Promise((r) => setTimeout(r, 1500));
  const s2 = await C.evaluate(() => window.game.coop?.snaps?.at(-1)?.seq); t.log('Strict plays:', there, JSON.stringify(s), 'then', s2); if (!there || s.survivors !== 3 || !(s2 > s.seq)) bad++;
  t.log(bad ? `JOIN FAILED (${bad})` : 'JOIN OK');
};
