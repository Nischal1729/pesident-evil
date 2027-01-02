/**
 * The four who shut themselves in, and how one comes to know of them: the squad hears something near the door, or somebody calls it in. Each lead adds a line to
 * the side goal, its marker is a barricade one can open, whoever was freed stays freed over a reload of the page, and the goal is gone once the last fight begins.
 *   node tools/test/run.mjs tools/test/knocking.mjs --quality low --size 1280x800 --out media/out
 */
export default async (t) => {
  const bad = [], KEY = 'pesident-evil.campaign.v1', page = t.page;
  const check = (ok, what, got) => { t.log(ok ? 'ok ' : 'BAD', what, got === undefined ? '' : JSON.stringify(got)); if (!ok) bad.push(what); };
  const tap = async (sel) => { await page.waitForSelector(sel, { timeout: 20000 }); await t.evaluate((s) => document.querySelector(s).click(), sel); };
  const home = async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await t.ready(); await page.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 100 }); };
  const playing = () => page.waitForFunction(() => window.game.world?.script?.playTime > 0.3, { polling: 100, timeout: 60000 });
  const goal = () => t.evaluate(() => { const o = game.world.shared.objectives.find((q) => q.id === 'knocking'); return o ? { count: o.count, done: !!o.done, steps: o.steps?.map((s) => [s.text, !!s.done]), marks: o.markers?.length } : null; });
  // the world runs ahead until `stop`: nobody falls, and whoever comes is dealt with
  const ahead = (s, stop) => t.evaluate(async ([s, stop]) => {
    const w = game.world, { emptyInput } = await import('/src/core/Input.ts'), pin = emptyInput(), inp = new Map([[w.localPlayerId, pin]]), f = (0, eval)(stop); let n = 0;
    for (; n < s * 60 && !f(w); n++) {
      pin.interact = !!w.shared.scene;
      for (const q of w.survivors) { q.health = q.maxHealth; q.downed = false; }
      if (n % 30 === 0) for (const z of w.zombies) if (z.alive && !z.dormant && z.type !== 'proctor') w.damageZombie(z, 9999, w.player, z.pos.clone(), z.pos.clone().set(1, 0, 0), false, null, 'grenade');
      w.update(1 / 60, inp);
      if (n % 20 === 0) await new Promise((q) => setTimeout(q, 0)); // (the paths are worked out in a worker: it needs its turn)
    }
    return { ok: !!f(w), s: Math.round(n / 60) };
  }, [s, stop]);
  await t.ready();
  await t.evaluate((k) => localStorage.setItem(k, JSON.stringify({ checkpoint: null, difficulty: 'core', unlocked: 4, best: null })), KEY); await home();
  await tap('[data-a="campaign"]'); await tap('[data-ch="2"]'); await playing();
  check(!await goal(), 'not before there is time for it');
  const spoken = () => t.evaluate(() => (window.said ?? []).filter((q) => q.startsWith('kn_')));
  const hear = () => t.evaluate(() => { window.said = []; game.world.events.on('voice', (e) => window.said.push(e.id)); });
  const stand = (x, y, z) => t.evaluate(([x, y, z]) => { const w = game.world; for (const s of w.survivors) if (!s.civil) { s.pos.set(x + (s === w.player ? 0 : w.rand() * 2), y, z + w.rand()); s.vel.set(0, 0, 0); s.snapshotPrev(); s.teleportSeq++; } }, [x, y, z]);
  const has = (n) => `(w) => (w.shared.objectives.find((o) => o.id === "knocking")?.steps?.length ?? 0) >= ${n}`;
  await hear();
  let r = await ahead(300, has(1)), g = await goal(), L = await spoken();
  check(r.ok && g.steps.length === 1 && /First aid/.test(g.steps[0][0]) && L.join() === 'kn_g_leela', `one is called in by itself, ${r.s} s into the chapter`, { ...g, L });
  await stand(128.5, 0.1, 44); // the F-Block yard, where the batteries are
  r = await ahead(120, has(2)); g = await goal(); L = await spoken();
  check(r.ok && /Robotics/.test(g.steps[1][0]) && L.slice(1).join() === 'kn_kiran,kn_kiran2', `at the batteries, ${r.s} s: a drill upstairs`, { steps: g.steps, L });
  await stand(133, 0.1, 15); r = await ahead(120, has(3)); g = await goal(); L = await spoken();
  check(r.ok && /below the PIL/.test(g.steps[2][0]) && L[3] === 'kn_shanta', `nearer, ${r.s} s: steel on steel`, { steps: g.steps, L });
  const at = await t.evaluate(() => { const w = game.world, o = w.shared.objectives.find((q) => q.id === 'knocking'); return o.markers.map((m) => Object.values(w.shared.things).some((q) => q.prop === 'door_barricade' && q.state === 'ready' && Math.hypot(q.pos[0] - m[0], q.pos[1] - m[1], q.pos[2] - m[2]) < 0.1)); });
  check(at.length === 3 && at.every(Boolean), 'every marker is a barricade one can open', at);
  await new Promise((q) => setTimeout(q, 1500)); await page.screenshot({ path: `${t.outDir}/knocking.jpg`, type: 'jpeg', quality: 88 });
  await t.evaluate(() => { game.world.shared.rescued.push('irfan'); }); r = await ahead(300, has(4)); g = await goal(); L = await spoken();
  check(r.ok && /Hostel/.test(g.steps[3][0]) && L[4] === 'kn_i_zoya', `the last is seen from the roof, ${r.s} s later`, { steps: g.steps, L });
  const free = async () => {
    const id = await t.evaluate(() => { const w = game.world, p = w.player, q = Object.values(w.shared.things).find((q) => q.prop === 'door_barricade' && q.state === 'ready'); p.pos.set(q.pos[0] + Math.sin(q.yaw) * 1.6, q.pos[1] + 0.05, q.pos[2] + Math.cos(q.yaw) * 1.6); p.vel.set(0, 0, 0); p.snapshotPrev(); p.teleportSeq++; w.handlers.get(q.id)(p); return q.id.slice(7); });
    const r = await ahead(120, `(w) => w.shared.rescued.includes("${id}")`); await ahead(1, '() => false'); return { id, ...r };
  };
  const one = await free(), two = await free(); g = await goal();
  check(one.ok && two.ok && g.count[0] === 2 && g.marks === 2 && g.steps.filter((s) => s[1]).length === 2, `freed ${one.id} (${one.s} s) and ${two.id} (${two.s} s)`, g);
  await home(); // closed in the middle of the chapter, no save point since
  await tap('[data-a="continue"]'); await playing();
  const now = await t.evaluate(() => [...game.world.shared.rescued]); check([one.id, two.id].every((q) => now.includes(q)), 'both still there after a reload', now);
  await hear(); r = await ahead(20, has(1)); g = await goal(); L = await spoken();
  check(r.ok && g.steps.length === 2 && !L.length, `and the two one has heard of are on the list again after ${r.s} s, without a word`, { steps: g?.steps, L });
  await free(); await free(); g = await goal(); check(!g || g.done, 'done when the doors are open', g);
  // the last chapter: there until he begins
  await t.evaluate(() => game.quitToMenu()); await tap('[data-a="campaign"]');
  await t.evaluate((k) => { const c = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...c, checkpoint: null, starts: [] })); }, KEY);
  await tap('[data-ch="3"]'); await playing();
  await hear(); r = await ahead(150, has(1)); g = await goal(); L = await spoken(); check(r.ok && g.steps.length === 4 && L.join() === 'kn_last', `chapter 4: whoever is left, ${r.s} s in`, { steps: g?.steps, L });
  r = await ahead(60, '(w) => w.shared.objectives.some((o) => o.id === "quad")');
  await t.evaluate(() => { const p = game.world.player; p.pos.set(37, 6, -78); p.snapshotPrev(); p.teleportSeq++; });
  r = await ahead(60, '(w) => w.boss.fight && !w.shared.scene'); await ahead(2, '() => false'); check(r.ok && !await goal(), 'and gone in the fight', r);
  t.log(bad.length ? `FAILED ${bad.length}` : 'ALL OK');
};
