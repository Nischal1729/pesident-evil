/**
 * Machines that stand still for a while (building the campus, compiling shaders, a busy laptop) must not throw anybody out: both are in
 * a game, the host freezes for FREEZE seconds, then the guest does; both still play. Then the host goes for good: the guest is told.
 *   node tools/test/run.mjs tools/test/coopfreeze.mjs --quality low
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
  const sleep = (s) => new Promise((ok) => setTimeout(ok, s * 1000)), F = +(process.env.FREEZE ?? 12);
  const both = async (what) => {
    await sleep(6);
    const [a, b] = await Promise.all([t.evaluate(state), B.evaluate(state)]);
    const said = await B.evaluate(() => MSG.filter((m) => /host/i.test(m)).length);
    t.log(`${what}: host ${a?.st} at ${a?.t} s with players ${a?.ps} | guest ${b?.st ?? 'OUT'} at ${b?.t} s, was told to wait ${said}x`);
    if (!b || !/2:/.test(a?.ps ?? '')) throw new Error(`${what}: the guest was thrown out (${await B.evaluate(() => document.body.innerText.match(/The host[^.]*\\.|Lost[^.]*\\./)?.[0])})`);
  };
  const freeze = (p) => p.evaluate((s) => { const e = performance.now() + s * 1000; while (performance.now() < e); }, F);
  await both('start');
  await freeze(t.page); await both(`host stood still for ${F} s`);
  await freeze(B); await both(`guest stood still for ${F} s`);
  const t0 = Date.now(); await t.page.goto('about:blank');
  await B.waitForFunction(() => !window.game.world, { polling: 500, timeout: 60000 });
  t.log(`host gone: the guest is back in the menu after ${((Date.now() - t0) / 1000).toFixed(1)} s`, await B.evaluate(() => document.body.innerText.match(/(The host (closed|stopped)|Lost connection)[^.]*\./)?.[0]));
};
