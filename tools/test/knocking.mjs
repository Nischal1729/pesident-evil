/**
 * "Somebody is knocking": the side goal for the four who shut themselves in. It comes up by itself, points at the real barricades, counts, whoever was freed
 * stays freed over a reload of the page, and it is gone once the last fight begins.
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
  let r = await ahead(240, '(w) => w.shared.objectives.some((o) => o.id === "knocking")'), g = await goal();
  check(r.ok && g?.count[1] === 4 && g.marks === 4 && g.steps.every((s) => s[0]), `comes up by itself, ${r.s} s into the chapter`, g);
  const at = await t.evaluate(() => { const w = game.world, o = w.shared.objectives.find((q) => q.id === 'knocking'); return o.markers.map((m) => Object.values(w.shared.things).some((q) => q.prop === 'door_barricade' && q.state === 'ready' && Math.hypot(q.pos[0] - m[0], q.pos[1] - m[1], q.pos[2] - m[2]) < 0.1)); });
  check(at.every(Boolean), 'every marker is a barricade one can open', at);
  await new Promise((q) => setTimeout(q, 1500)); await page.screenshot({ path: `${t.outDir}/knocking.jpg`, type: 'jpeg', quality: 88 });
  const free = async () => {
    const id = await t.evaluate(() => { const w = game.world, p = w.player, q = Object.values(w.shared.things).find((q) => q.prop === 'door_barricade' && q.state === 'ready'); p.pos.set(q.pos[0] + Math.sin(q.yaw) * 1.6, q.pos[1] + 0.05, q.pos[2] + Math.cos(q.yaw) * 1.6); p.vel.set(0, 0, 0); p.snapshotPrev(); p.teleportSeq++; w.handlers.get(q.id)(p); return q.id.slice(7); });
    const r = await ahead(120, `(w) => w.shared.rescued.includes("${id}")`); await ahead(1, '() => false'); return { id, ...r };
  };
  const one = await free(), two = await free(); g = await goal();
  check(one.ok && two.ok && g.count[0] === 2 && g.marks === 2 && g.steps.filter((s) => s[1]).length === 2, `freed ${one.id} (${one.s} s) and ${two.id} (${two.s} s)`, g);
  await home(); // closed in the middle of the chapter, no save point since
  await tap('[data-a="continue"]'); await playing();
  const now = await t.evaluate(() => [...game.world.shared.rescued]); check([one.id, two.id].every((q) => now.includes(q)), 'both still there after a reload', now);
  r = await ahead(240, '(w) => w.shared.objectives.some((o) => o.id === "knocking")'); g = await goal(); check(r.ok && g.count[1] === 2 && g.count[0] === 0, 'the goal asks for the other two', g);
  await free(); await free(); g = await goal(); check(!g || g.done, 'done when nobody is left', g);
  // the last chapter: there until he begins
  await t.evaluate(() => game.quitToMenu()); await tap('[data-a="campaign"]');
  await t.evaluate((k) => { const c = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...c, checkpoint: null, starts: [] })); }, KEY);
  await tap('[data-ch="3"]'); await playing();
  r = await ahead(120, '(w) => w.shared.objectives.some((o) => o.id === "knocking")'); check(r.ok, `chapter 4: there too, ${r.s} s in`);
  r = await ahead(60, '(w) => w.shared.objectives.some((o) => o.id === "quad")');
  await t.evaluate(() => { const p = game.world.player; p.pos.set(37, 6, -78); p.snapshotPrev(); p.teleportSeq++; });
  r = await ahead(60, '(w) => w.boss.fight && !w.shared.scene'); await ahead(2, '() => false'); check(r.ok && !await goal(), 'and gone in the fight', r);
  t.log(bad.length ? `FAILED ${bad.length}` : 'ALL OK');
};
