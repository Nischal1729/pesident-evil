/**
 * Plays the campaign with a bot, without drawing. CH=0..4 picks the chapter, GOD=1 keeps the bot alive, SKILL=0.6..1.4.
 *   CH=1 node tools/test/run.mjs tools/test/play.mjs --quality low
 * MARK=lab,air,bus goes on from the middle of the chapter, those parts being done; ENCORE=1 opens the Opera House's scene while it is closed.
 */
export default async (t) => {
  const ch = Number(process.env.CH ?? 0), god = !!process.env.GOD, skill = Number(process.env.SKILL ?? 1), mode = process.env.MODE ?? 'campaign';
  await t.ready();
  if (process.env.SEED) await t.evaluate((s) => { globalThis.__seed = s; }, Number(process.env.SEED));
  if (process.env.ENCORE) await t.evaluate(() => { globalThis.encoreTest = true; });
  const difficulty = process.env.DIFF ?? 'core', done = (process.env.MARK ?? '').split(',').filter(Boolean);
  const save = done.length ? { chapter: ch, flags: Object.fromEntries(done.map((k) => [`mid_${k}`, 1])), points: 1500, score: 1500, kills: 50, scrap: 6, perks: [], weapons: [{ id: 'pistol', mag: 15, reserve: 60, tier: 1 }], grenades: 2, molotovs: 1, heals: 2, selfRevive: true, rescued: [], notes: [], time: 1200, difficulty } : undefined;
  await t.start({ freeze: false, game: { mode, chapter: ch, difficulty, save } });
  const r = await t.evaluate(async ({ god, skill, until, maxTime, ch, choice, watch }) => {
    const { play } = await import('/tools/test/bot-page.ts');
    const w = game.world;
    // what a player would carry by then
    const p = w.player;
    if (ch >= 2) { w.giveWeapon(p, 'smg'); w.points.set(p.id, 1500); p.scrap = 6; }
    if (ch >= 3) { w.giveWeapon(p, 'rifle', 2); p.perks = ['dosa']; p.maxHealth = p.health = 150; p.heals = 3; w.points.set(p.id, 2500); }
    if (ch >= 3 && w.script.ctx) { w.script.ctx.flags.serum = 1; w.boss.weakened = true; p.selfRevive = true; }
    return play(w, { god, skill, until, maxTime, choice, watch });
  }, { god, skill, until: process.env.ALL ? '' : 'chapter', maxTime: Number(process.env.MAX ?? 1100), ch, choice: Number(process.env.PICK ?? 0), watch: !!process.env.WATCH });
  for (const l of r.log) t.log(l);
  const s = r.stats;
  t.log(JSON.stringify({ chapter: ch + 1, time: Math.round(s.time), kills: s.kills, byType: s.byType, dmg: Math.round(s.dmg), downs: s.downs, deaths: s.deaths, minHp: Math.round(s.minHp), shots: s.shots, avgAwake: +(s.alive / s.n).toFixed(1), peak: s.peak, stuck: s.stuck, realMs: Math.round(r.ms), msPerTick: +(r.ms / s.n).toFixed(2) }));
};
