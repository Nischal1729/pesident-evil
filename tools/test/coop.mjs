/**
 * Two real players over the real connection: one page hosts, another joins by room code, both are driven by the bot in
 * real time. Prints both sides every few seconds so that they can be compared.
 *   CH=2 SECS=240 GOD=1 LATE=1 node tools/test/run.mjs tools/test/coop.mjs --size 960x540 --quality low
 */
// (two pages of one headless browser can't look each other's .local name up: hand out plain addresses)
export const options = { size: '960x540', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
const drive = async ([god, watch]) => {
  const { Bot } = await import('/tools/test/bot-page.ts'); const g = window.game, w = g.world;
  const b = window.BOT = new Bot(w, { skill: 0.9, god, maxTime: 9999, watch });
  Object.defineProperty(g.input, 'locked', { get: () => true, set: () => {} });
  g.input.requestLock = () => {}; g.pause = () => {};
  g.input.sample = (out) => { if (god && w.role === 'host') for (const p of w.players) { p.health = p.maxHealth; if (p.downed) p.downed = false; } b.tick(1 / 60); Object.assign(out, b.pin); g.input.yaw = b.pin.yaw; g.input.pitch = b.pin.pitch; return out; };
  window.MSG = []; const m = g.hud.message.bind(g.hud); g.hud.message = (t, k) => { MSG.push(t); m(t, k); };
};
const state = () => { const g = window.game, w = g.world; if (!w) return null; const s = w.shared, p = w.player; return { t: +w.time.toFixed(0), st: g.state, ch: s.chapter, ob: s.objectives.filter((o) => !o.done).map((o) => o.title)[0] ?? '-', sc: s.scene?.id ?? '', vote: s.choice ? Object.keys(s.choice.votes).length : '', z: w.zombies.filter((z) => z.alive).length, hp: p ? Math.round(p.health) : '', kills: w.players.map((q) => q.kills ?? 0).join('/'), hidden: document.hidden, ps: w.players.map((q) => `${q.id}:${q.pos.x.toFixed(0)},${q.pos.y.toFixed(0)},${q.pos.z.toFixed(0)}${q.downed ? 'D' : ''}`).join(' '), things: Object.values(s.things).filter((q) => q.state === 'done').length, msg: window.MSG?.splice(0).slice(-3) }; };
export default async (t) => {
  const { CH = '0', SECS = '180', GOD = '', LATE = '', WATCH = '', MODE = 'campaign' } = process.env;
  const B = await t.browser.newPage(); B.setDefaultTimeout(180000);
  B.on('pageerror', (e) => t.errors.push(`client pageerror: ${e.message}`)); B.on('console', (m) => { if (m.type() === 'error') t.errors.push(`client: ${m.text()}`); });
  await B.goto(t.url, { waitUntil: 'domcontentloaded' });
  await t.ready(); await B.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200 });
  for (const p of [t.page, B]) await p.evaluate(() => { window.requestAnimationFrame = () => 0; const g = window.game; let last = 0; const ch = new MessageChannel(); setInterval(() => { const n = performance.now(); if (n - last > 14) { last = n; try { g.loop(n); } catch (e) { console.error(String(e.stack ?? e)); } } }, 8); void ch; });
  await t.evaluate(() => window.game.hostRoom());
  await t.page.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 30000 });
  const code = await t.evaluate(() => window.game.coop.code);
  await B.evaluate(() => { window.game.profile.name = 'Second'; });
  const join = async () => { await B.evaluate((c) => window.game.joinRoom(c), code); };
  if (!LATE) {
    await join();
    for (let i = 0; i < 45 && !(await t.evaluate(() => window.game.coop.members.size)); i++) { await new Promise((r) => setTimeout(r, 1000)); if (i % 6 === 5) t.log('waiting:', await t.evaluate(() => [window.game.joinFailures, window.game.coop?.net?.status, document.querySelector('#ui')?.innerText.slice(0, 160)]), await B.evaluate(() => [window.game.clientStatus, window.game.coop?.link?.state, document.querySelector('#ui')?.innerText.slice(0, 200)])); }
    if (!(await t.evaluate(() => window.game.coop.members.size))) throw new Error('nobody joined');
    t.log('joined the lobby');
  }
  await t.evaluate(([m, c]) => window.game.startCoopGame({ mode: m, chapter: c, difficulty: 'core' }), [MODE, +CH]);
  await t.evaluate(drive, [!!GOD, !!WATCH]);
  if (LATE) { await new Promise((r) => setTimeout(r, 15000)); await join(); }
  await B.waitForFunction(() => window.game.world?.player, { polling: 100, timeout: 60000 });
  await B.evaluate(drive, [!!GOD, !!WATCH]);
  t.log('both in the game');
  const t0 = Date.now(); let k = 0, out0 = 0;
  while ((Date.now() - t0) / 1000 < +SECS) {
    await new Promise((r) => setTimeout(r, 10000));
    const [a, b] = await Promise.all([t.evaluate(state), B.evaluate(state)]);
    const out = await t.evaluate(() => { let n = 0; for (const m of window.game.coop?.members?.values?.() ?? []) n += m.link?.bytesOut ?? 0; return n; });
    t.log(`H ${JSON.stringify(a)}\nC ${JSON.stringify(b)}  ${Math.round((out - out0) * 8 / 10000)} kbit/s`); out0 = out;
    if (k++ % 3 === 0) { for (const [n, p] of [['h', t.page], ['c', B]]) { await p.bringToFront(); await new Promise((r) => setTimeout(r, 600)); /* a hidden host doesn't draw */ await p.screenshot({ path: `${t.outDir}/${n}${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 }); } }
    if (!a || !b || a.st === 'gameover') break;
  }
};
