/**
 * What a run keeps, through the real menu: Continue, leaving, reloading the page, the chapter list, a lost try, the grade sheet.
 *   node tools/test/run.mjs tools/test/saves.mjs --quality low --size 1280x900 --out media/out
 */
export default async (t) => {
  const bad = [], KEY = 'pesident-evil.campaign.v1', rescued = ['divya', 'leela', 'kiran', 'irfan', 'nasreen', 'hegde'];
  const check = (ok, what, got) => { t.log(ok ? 'ok ' : 'BAD', what, got === undefined ? '' : JSON.stringify(got)); if (!ok) bad.push(what); };
  const cp = { chapter: 3, flags: { mid_quad: 1, divya: 1, power: 1, serum: 1, driver: 1, met: 1, ch_gate: 1 }, rescued, notes: ['n01', 'n02'], perks: [], points: 9000, score: 20000, kills: 335, headshots: 120, downs: 2, scrap: 6, grenades: 2, molotovs: 0, heals: 2, selfRevive: true, time: 6000, difficulty: 'core', weapons: [{ id: 'pistol', mag: 15, reserve: 60, tier: 1 }, { id: 'rifle', mag: 30, reserve: 120, tier: 1 }] };
  const page = t.page, put = (v) => t.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, v]);
  const tap = async (sel) => { await page.waitForSelector(sel, { timeout: 20000 }); await t.evaluate((s) => document.querySelector(s).click(), sel); };
  const run = async () => { await page.waitForFunction(() => window.game.world?.script?.playTime > 0.3 || window.game.world?.script?.playTime > 5999, { polling: 100, timeout: 60000 }); return t.evaluate(() => { const w = game.world, c = w.script; return { ch: w.shared.chapter, kills: w.player.kills, rescued: [...w.shared.rescued], min: Math.round(c.playTime / 60), notes: w.shared.notes.length }; }); };
  const saved = () => t.evaluate((k) => { const c = JSON.parse(localStorage.getItem(k) ?? '{}'); return { ch: c.checkpoint?.chapter, kills: c.checkpoint?.kills, time: Math.round(c.checkpoint?.time ?? 0), rescued: c.checkpoint?.rescued?.length }; }, KEY);
  const all = (r) => r.kills >= 335 && rescued.every((q) => r.rescued.includes(q)) && r.min >= 100;
  const pass = (s) => t.evaluate((s) => { game.world.script.playTime += s; }, s); // time goes by
  const quit = async () => { await t.evaluate(() => { game.quitToMenu(); }); await page.waitForSelector('[data-a="campaign"]'); };
  const home = async () => { await page.reload({ waitUntil: 'domcontentloaded' }); await t.ready(); await page.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 100 }); };

  await t.ready(); await put({ checkpoint: cp, difficulty: 'core', unlocked: 3, best: null }); await home();
  await tap('[data-a="continue"]'); let r = await run(); check(all(r), 'Continue has everything', r);
  await pass(600); await quit(); let s = await saved(); check(s.time >= 6600, 'leaving keeps the clock', s);
  await home(); await tap('[data-a="continue"]'); r = await run(); check(all(r) && r.min >= 110, 'reload the page, Continue', r);
  await quit(); await tap('[data-a="campaign"]'); await tap('[data-ch="3"]'); r = await run(); check(all(r), 'the same chapter from the chapter list', r);
  s = await saved(); check(s.kills >= 335 && s.rescued === 6, 'and the save is still whole', s);
  await pass(300); await t.evaluate(() => { const w = game.world; for (const q of w.survivors) if (!q.civil) { q.selfRevive = false; q.health = 0; q.downed = true; q.bleedout = 0.01; } });
  await page.waitForSelector('[data-a="restart"]', { timeout: 30000 }); const before = (await saved()).time; await tap('[data-a="restart"]'); r = await run(); check(all(r) && before >= 6900, 'a lost try takes time too', { saved: before, ...r });
  const end = async (name) => { await t.evaluate(() => { const w = game.world; w.shared.attendance = [12, 17]; w.events.emit('ending', { won: true, time: w.script.playTime, rescued: 0, notes: 0, marks: [[w.player.id, w.player.headshots, w.player.downs]] }); }); await page.waitForSelector('.m-sheet .sheet', { timeout: 20000 }); await new Promise((q) => setTimeout(q, 800)); await page.screenshot({ path: `${t.outDir}/${name}.jpg`, type: 'jpeg', quality: 88 }); return t.evaluate(() => document.querySelector('.m-sheet .sheet').innerText); };
  let txt = await end('sheet_full'); check(/1 h 5[5-9] min/.test(txt) && /Zoya/.test(txt) && /store below the PIL/.test(txt) && /Mr\. Hegde/.test(txt) && /335 infected/.test(txt), 'grade sheet', txt.replace(/\s+/g, ' ').slice(0, 260));
  // the run is over: a chapter can still be played again with what one had
  await quit(); await tap('[data-a="campaign"]'); await new Promise((q) => setTimeout(q, 400)); await page.screenshot({ path: `${t.outDir}/chapters.jpg`, type: 'jpeg', quality: 88 }); await tap('[data-ch="3"]'); r = await run(); check(all(r), 'after the ending: back into chapter 4 with everybody', r);
  // somebody who was never there
  await quit(); await put({ checkpoint: null, difficulty: 'core', unlocked: 4, best: null }); await home(); await tap('[data-a="campaign"]'); await tap('[data-ch="3"]'); r = await run(); check(r.rescued.includes('divya') && r.rescued.includes('irfan') && !r.kills, 'a chapter never reached: the usual kit', r);
  await t.evaluate(() => { game.world.player.kills = 58; game.world.player.headshots = 17; }); await pass(840); txt = await end('sheet_part'); check(/from chapter 4/i.test(txt), 'the sheet says where the run began', txt.replace(/\s+/g, ' ').slice(0, 260));
  t.log(bad.length ? `FAILED ${bad.length}` : 'ALL OK');
};
