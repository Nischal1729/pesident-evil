/**
 * The fight in the Quad for two: one page hosts and one joins, straight into the fight. His rules hold for the class on both
 * screens, whoever is out comes back with the next phase, and the bell ends it.
 *   BROKER=local node tools/test/run.mjs tools/test/coopboss.mjs --out media/out
 */
export const options = { size: '960x540', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
const save = { chapter: 3, flags: { mid_quad: 1, divya: 1, power: 1 }, notes: [], rescued: [], perks: [], points: 1500, score: 1500, kills: 50, scrap: 6, weapons: [{ id: 'rifle', mag: 30, reserve: 120, tier: 1 }] };
const crowd = async () => { // how far each of them goes in 0.8 s, as this screen has it
  const w = window.game.world, zs = w.zombies.filter((z) => z.alive && !z.dormant && z.type !== 'proctor'), a = zs.map((z) => z.pos.clone());
  await new Promise((r) => setTimeout(r, 800));
  const d = zs.map((z, i) => z.pos.distanceTo(a[i])), b = w.zombies.find((z) => z.type === 'proctor'); return { who: d.map((q, i) => [q, zs[i], a[i]]).filter((q) => q[0] > 0.15 && w.shared.boss?.rule).map(([q, z, p0]) => `${z.type} ${q.toFixed(2)} m (up ${(z.pos.y - p0.y).toFixed(2)}) ${b ? z.pos.distanceTo(b.pos).toFixed(0) : '?'} m from him stun ${z.stunT.toFixed(1)} state ${z.state} act ${z.anim.act} climb ${!!z.mantle}`), n: zs.length, moving: d.filter((q) => q > 0.15).length, rule: w.shared.boss?.rule?.id ?? '', hint: document.querySelector('#ui')?.innerText.match(/Do not (shoot|run) until[^\n]*/)?.[0] ?? '' };
};
export default async (t) => {
  const bad = [], check = (ok, what) => { t.log(ok ? 'ok ' : 'BAD', what); if (!ok) bad.push(what); };
  const B = await t.browser.newPage(); B.setDefaultTimeout(120000);
  B.on('pageerror', (e) => t.errors.push(`client pageerror: ${e.message}`));
  await B.goto(t.url, { waitUntil: 'domcontentloaded' });
  await t.ready(); await B.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200 });
  for (const p of [t.page, B]) await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; const g = window.game; g.pause = () => {}; let last = 0; setInterval(() => { const n = performance.now(); if (n - last > 15) { last = n; g.frame?.(n); } }, 16);
    const s = g.input.sample.bind(g.input); g.input.sample = (o) => { const r = s(o); if (g.world?.shared.scene) (r ?? o).interact = true; return r; }; // (skips the scenes)
  });
  await t.evaluate(() => window.game.hostRoom()); await t.page.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 30000 });
  await B.evaluate((c) => { window.game.profile.name = 'Second'; window.game.joinRoom(c); }, await t.evaluate(() => window.game.coop.code));
  await t.page.waitForFunction(() => window.game.coop.members.size, { polling: 200, timeout: 60000 }); t.log('joined');
  await t.evaluate((s) => window.game.startCoopGame({ mode: 'campaign', chapter: 3, difficulty: 'core', save: s }), save);
  await B.waitForFunction(() => window.game.world?.player, { polling: 100, timeout: 60000 });
  const wait = (f, s = 40, p = t.page) => p.waitForFunction(f, { polling: 100, timeout: s * 1000 }).then(() => true, () => false);
  await t.evaluate(() => { const w = window.game.world; setInterval(() => { for (const k of w.players) if (k.alive && !window.LET) { k.health = k.maxHealth; k.downed = false; } }, 50); });
  const quad = async () => { for (const [p, x] of [[t.page, 36], [B, 39]]) await p.evaluate((x) => { const p = window.game.world.player; p.pos.set(x, 6, -84); p.prev.copy(p.pos); window.game.input.yaw = Math.PI; }, x); };
  await wait(() => window.game.world.shared.objectives.some((o) => o.id === 'quad')); await new Promise((r) => setTimeout(r, 1200)); await quad();
  check(await wait(() => window.game.world.boss.fight && !window.game.world.shared.scene, 30), 'the fight is on'); await quad();
  // a crowd at once, tough enough to last
  await t.evaluate(() => { const w = window.game.world; for (let i = 0; i < 8; i++) { const z = w.spawnAt(i % 3 ? 'walker' : 'runner', 30 + (i % 4) * 4.5, 6, -62 - Math.floor(i / 4) * 3); z.health = z.maxHealth = 1e6; z.alerted = true; } });
  await new Promise((r) => setTimeout(r, 1500)); const c0 = await t.evaluate(crowd); check(c0.moving > 3, `before the rule they come: ${JSON.stringify(c0)}`);
  check(await wait(() => { const w = window.game.world, r = w.shared.boss?.rule; return r && r.id === 'silence' && w.time > r.from + 0.7; }), 'he asks for silence');
  const [h, c] = await Promise.all([t.evaluate(crowd), B.evaluate(crowd)]);
  check(h.n > 3 && !h.moving, `host: they stand still ${JSON.stringify(h)}`); check(c.n > 3 && !c.moving, `guest: they stand still ${JSON.stringify(c)}`);
  for (const [n, p] of [['h', t.page], ['c', B]]) { await p.bringToFront(); await p.screenshot({ path: `${t.outDir}/boss_${n}.jpg`, type: 'jpeg', quality: 85 }); }
  await wait(() => !window.game.world.shared.boss?.rule); await new Promise((r) => setTimeout(r, 3200)); const a = await t.evaluate(crowd); check(a.moving > 3, `after it they come again: ${JSON.stringify(a)}`);
  // the guest is out; a third of him later the guest is back
  await t.evaluate(() => { const w = window.game.world; window.LET = true; const q = w.players.find((p) => p.id !== w.localPlayerId); q.downed = true; w.killSurvivor(q); w.boss.body.health = w.boss.body.maxHealth * 0.67; });
  check(await wait(() => window.game.world.players.every((p) => p.alive && !p.downed), 8), 'whoever is out comes back with the next phase (host)'); check(await wait(() => window.game.world.player.alive, 8, B), 'and on their own screen');
  await t.evaluate(() => { window.LET = false; });
  await new Promise((r) => setTimeout(r, 2500)); await t.evaluate(() => { const b = window.game.world.boss.body; b.health = b.maxHealth * 0.3; });
  await new Promise((r) => setTimeout(r, 2800)); await t.evaluate(() => { window.game.world.boss.body.health = 1; });
  check(await wait(() => window.game.world.boss.kneeling, 10), 'he kneels');
  await t.evaluate(() => { const w = window.game.world; w.handlers.get('hand_bell')(w.player); });
  check(await wait(() => window.game.world.shared.chapter === 5, 40), 'the bell ends it: chapter 5'); check(await wait(() => window.game.world.shared.chapter === 5, 10, B), 'for the guest as well');
  t.log(bad.length ? `FAILED ${bad.length}` : 'ALL OK');
};
