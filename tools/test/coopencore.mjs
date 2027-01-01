/**
 * "Encore" for two: one page hosts and one joins; both go through the Opera House. Pictures from both sides, and what the
 * guest has of the hall: seated people, slides, labels, the vote.   PICK=0|1 node tools/test/run.mjs tools/test/coopencore.mjs
 */
export const options = { size: '800x450', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
const save = { chapter: 2, flags: { mid_lab: 1, mid_air: 1, mid_bus: 1, divya: 1, power: 1 }, notes: [], rescued: [], perks: [], points: 1500, score: 1500, kills: 50, scrap: 6, weapons: [{ id: 'pistol', mag: 15, reserve: 60 }] };
const seen = () => { const w = window.game.world, s = w.shared, p = w.player; return { t: +w.time.toFixed(0), at: [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(1)), ob: s.objectives.filter((o) => !o.done).map((o) => o.title.slice(0, 46) + (o.count ? ` ${o.count}` : '')), slide: s.slide, seats: w.zombies.filter((z) => z.alive && z.anim.act === 'seat').length, up: w.zombies.filter((z) => z.alive && !z.dormant).length, click: s.things.op_clicker?.label, choice: s.choice ? Object.values(s.choice.votes) : null, scene: s.scene?.id, people: w.survivors.map((q) => q.name) }; };
export default async (t) => {
  const pick = +(process.env.PICK ?? 0), B = await t.browser.newPage(); B.setDefaultTimeout(180000);
  B.on('pageerror', (e) => t.errors.push(`client pageerror: ${e.message}`)); B.on('console', (m) => { if (m.type() === 'error') t.errors.push(`client: ${m.text()}`); });
  await B.goto(t.url, { waitUntil: 'domcontentloaded' });
  await t.ready(); await B.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200 });
  for (const p of [t.page, B]) await p.evaluate(() => { globalThis.encoreTest = true; window.requestAnimationFrame = () => 0; const g = window.game; g.pause = () => {}; let last = 0; setInterval(() => { const n = performance.now(); if (n - last > 15) { last = n; g.frame?.(n); } }, 16); });
  await t.evaluate(() => window.game.hostRoom()); await t.page.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 30000 });
  const code = await t.evaluate(() => window.game.coop.code); await B.evaluate((c) => { window.game.profile.name = 'Second'; window.game.joinRoom(c); }, code);
  await t.page.waitForFunction(() => window.game.coop.members.size, { polling: 200, timeout: 60000 }); t.log('joined');
  await t.evaluate((s) => window.game.startCoopGame({ mode: 'campaign', chapter: 2, difficulty: 'core', save: s }), save);
  await B.waitForFunction(() => window.game.world?.player, { polling: 100, timeout: 60000 });
  // everybody moves only themselves: the host the first, the guest the second
  const go = (pts) => Promise.all([t.page, B].map((q, i) => q.evaluate(([x, y, z]) => { const w = window.game.world, p = w.player; for (const k of w.players) k.health = k.maxHealth = 1e6; p.pos.set(x, w.nav.surfaceY(x, z, y) ?? y, z); p.prev.copy(p.pos); p.vel.set(0, 0, 0); }, pts[i])));
  const wait = (f, s = 90) => t.page.waitForFunction(f, { polling: 200, timeout: s * 1000 }).then(() => true, () => false);
  const both = async (name) => { await new Promise((r) => setTimeout(r, 700)); t.log(name, '\n H', JSON.stringify(await t.evaluate(seen)), '\n C', JSON.stringify(await B.evaluate(seen))); for (const [n, p] of [['h', t.page], ['c', B]]) { await p.bringToFront(); await new Promise((r) => setTimeout(r, 500)); await p.screenshot({ path: `${t.outDir}/enc_${name}_${n}.jpg`, type: 'jpeg', quality: 85 }); } };
  t.log('objective', await wait(() => window.game.world.shared.objectives.some((o) => o.id === 'encore')));
  await go([[42, 6, -14], [43, 6, -13]]); await new Promise((r) => setTimeout(r, 1500)); await go([[30, 6.8, 20.6], [31, 6.8, 20]]); t.log('quiet', await wait(() => !window.game.world.shared.talk, 60));
  await go([[35.2, 7, 4.2], [33.4, 7, 4.6]]); await B.evaluate(() => { window.game.input.yaw = Math.PI; });
  // the guest presses the clicker, through the real interaction; late comers are taken away
  await t.evaluate(() => { setInterval(() => { for (const z of window.game.world.zombies) if (z.alive && !z.dormant && z.type !== 'proctor') { z.health = 0; z.alive = false; } }, 1500); });
  for (let k = 0; k < 3; k++) {
    t.log('clicker ready', await wait(() => window.game.world.shared.things.op_clicker?.label, 90));
    await t.evaluate((k) => { const w = window.game.world, h = w.handlers.get('op_clicker'); h(w.players[k % w.players.length]); }, k);
    t.log('slide', await wait(`window.game.world.shared.slide === ${k + 1}`, 20)); await new Promise((r) => setTimeout(r, 2500)); await both(`slide${k + 1}`);
  }
  t.log('choice', await wait(() => window.game.world.shared.choice, 150)); await both('choice');
  await B.bringToFront(); await B.keyboard.press(pick ? 'Digit2' : 'Digit1'); await new Promise((r) => setTimeout(r, 800)); t.log('guest voted', JSON.stringify((await t.evaluate(seen)).choice));
  await t.evaluate((k) => { const w = window.game.world; if (w.shared.choice) { w.shared.choice.votes[w.player.id] = k; w.touch(); } }, pick);
  for (let k = 0; k < 4; k++) { await new Promise((r) => setTimeout(r, 7000)); await both(`end${k}`); }
  t.log('done', await wait(() => window.game.world.shared.objectives.every((o) => o.id !== 'encore' || o.done), 90)); await both('after');
};
