/**
 * Plays the campaign with a bot, without drawing. CH=0..4 picks the chapter, GOD=1 keeps the bot alive, SKILL=0.6..1.4.
 *   CH=1 node tools/test/run.mjs tools/test/play.mjs --quality low
 * HUMAN=1 plays like a person (slower, looks one way at a time), the measure for how hard the game is.
 * MARK=lab,air,bus goes on from the middle of the chapter, those parts being done.
 */
export default async (t) => {
  const ch = Number(process.env.CH ?? 0), god = !!process.env.GOD, skill = Number(process.env.SKILL ?? 1), mode = process.env.MODE ?? 'campaign';
  await t.ready();
  if (process.env.SEED) await t.evaluate((s) => { globalThis.__seed = s; }, Number(process.env.SEED));
  const difficulty = process.env.DIFF ?? 'core', done = (process.env.MARK ?? '').split(',').filter(Boolean);
  const save = done.length ? { chapter: ch, flags: Object.fromEntries(done.map((k) => [`mid_${k}`, 1])), points: 1500, score: 1500, kills: 50, scrap: 6, perks: [], weapons: [{ id: 'pistol', mag: 15, reserve: 60, tier: 1 }], grenades: 2, molotovs: 1, heals: 2, selfRevive: true, rescued: [], notes: [], time: 1200, difficulty } : undefined;
  await t.start({ freeze: false, game: { mode, chapter: ch, difficulty, save } });
  const r = await t.evaluate(async ({ god, skill, until, maxTime, ch, choice, watch, human, heat }) => {
    const { play } = await import('/tools/test/bot-page.ts');
    const w = game.world;
    // what a player would carry by then
    const p = w.player;
    if (ch >= 2) { w.giveWeapon(p, 'smg'); w.points.set(p.id, 1500); p.scrap = 6; }
    if (ch >= 3) { w.giveWeapon(p, 'rifle', 2); p.perks = ['dosa']; p.maxHealth = p.health = 150; p.heals = 3; w.points.set(p.id, 2500); }
    if (ch >= 3 && w.script.ctx) { w.script.ctx.flags.serum = 1; w.boss.weakened = true; p.selfRevive = true; }
    if (heat) w.heat = heat; // (whoever walks in from the chapter before brings its heat along)
    return play(w, { god, skill, until, maxTime, choice, watch, human });
  }, { god, skill, until: process.env.ALL ? '' : 'chapter', maxTime: Number(process.env.MAX ?? 1100), ch, choice: Number(process.env.PICK ?? 0), watch: !!process.env.WATCH, human: !!process.env.HUMAN, heat: Number(process.env.HEAT ?? 0) });
  for (const l of r.log) t.log(l);
  const s = r.stats;
  if (r.fights.length) { // the fight in the Quad: how full it was, what of, and for how long alone
    const F = r.fights, max = (k) => Math.max(...F.map((f) => f[k] ?? 0)), avg = (k) => +(F.reduce((n, f) => n + (f[k] ?? 0), 0) / F.length).toFixed(1);
    if (process.env.FIGHT) F.forEach((f, i) => { if (i % 10 === 0) t.log('F ' + JSON.stringify(f)); });
    t.log('FIGHT ' + JSON.stringify({ secs: F.length, all: [avg('all'), max('all')], near: [avg('near'), max('near')], special: [avg('special'), max('special')], spitter: [avg('spitter'), max('spitter')], bloater: [avg('bloater'), max('bloater')], riot: [avg('riot'), max('riot')], acid: [avg('acid'), max('acid')], alone: F.filter((f) => !f.squad).length, silentNear: +(F.filter((f) => f.silence).reduce((n, f) => n + f.near, 0) / Math.max(1, F.filter((f) => f.silence).length)).toFixed(1), bossLeft: F[F.length - 1].boss }));
  }
  t.log(JSON.stringify({ chapter: ch + 1, time: Math.round(s.time), kills: s.kills, byType: s.byType, dmg: Math.round(s.dmg), downs: s.downs, deaths: s.deaths, minHp: Math.round(s.minHp), shots: s.shots, avgAwake: +(s.alive / s.n).toFixed(1), peak: s.peak, stuck: s.stuck, realMs: Math.round(r.ms), msPerTick: +(r.ms / s.n).toFixed(2) }));
};
