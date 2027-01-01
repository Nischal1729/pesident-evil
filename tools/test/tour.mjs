/**
 * The campaign as a player sees it: the bot of play.mjs plays on screen, with the real camera, HUD and cutscenes, SPEED times as fast,
 * and a picture is taken every GAP seconds of the story. For looking through.
 *   CH=2 SPEED=5 GAP=12 node tools/test/run.mjs tools/test/tour.mjs --size 1280x720 --out media/out/tour2
 * GOD=1 cannot die, SKILL=0.6..1.4, SEED=1, MARK=lab,air (as in play.mjs), FROM / MAX: seconds of the story to take pictures in, SKIP=1 skips cutscenes.
 */
export default async (t) => {
  const E = process.env, ch = +(E.CH ?? 0), gap = +(E.GAP ?? 12), from = +(E.FROM ?? 0), max = +(E.MAX ?? 1500), done = (E.MARK ?? '').split(',').filter(Boolean);
  await t.ready();
  if (E.SEED) await t.evaluate((s) => { globalThis.__seed = s; }, +E.SEED);
  const save = done.length ? { chapter: ch, flags: Object.fromEntries(done.map((k) => [`mid_${k}`, 1])), points: 1500, score: 1500, kills: 50, scrap: 6, perks: [], weapons: [{ id: 'pistol', mag: 15, reserve: 60, tier: 1 }], grenades: 2, molotovs: 1, heals: 2, squad: [] } : undefined;
  await t.evaluate((g) => window.game.startGame(g), { mode: 'campaign', chapter: ch, difficulty: E.DIFF ?? 'core', save });
  await t.evaluate(async (a) => {
    const { Bot } = await import('/tools/test/bot-page.ts');
    const g = game, w = g.world, p = w.player, N = { inputs: new Map() };
    if (a.ch >= 2) { w.giveWeapon(p, 'smg'); w.points.set(p.id, 1500); p.scrap = 6; }
    if (a.ch >= 3) { w.giveWeapon(p, 'rifle', 2); p.perks = ['dosa']; p.maxHealth = p.health = 150; p.heals = 3; w.points.set(p.id, 2500); }
    const b = new Bot(w, { god: a.god, skill: a.skill, maxTime: 1e9, watch: !a.skip, choice: a.pick });
    window.tour = { b, end: '', read: 0 };
    w.events.on('ending', () => { tour.end = 'ending'; });
    g.input.locked = true; g.input.requestLock = () => {}; g.pause = () => {};
    const start = w.shared.chapter;
    const fast = () => (w.time < a.from ? 14 : a.speed);
    g.input.sample = (pin) => {
      for (let k = 1; k < fast() && g.world === w && w.state !== 'gameover'; k++) { b.tick(1 / 60); N.inputs.set(w.localPlayerId, b.pin); w.update(1 / 60, N.inputs); }
      b.tick(1 / 60); Object.assign(pin, b.pin); g.input.yaw = b.pin.yaw; g.input.pitch = b.pin.pitch;
      if (w.shared.chapter !== start) tour.end ||= 'next chapter'; if (w.state === 'gameover') tour.end ||= 'GAME OVER';
    };
  }, { ch, god: !!E.GOD, skill: +(E.SKILL ?? 1), skip: !!E.SKIP, pick: +(E.PICK ?? 0), from, speed: +(E.SPEED ?? 5) });
  let next = from, n = 0, late = 0; const t0 = Date.now();
  while (late < 3 && Date.now() - t0 < 9 * 60e3) {
    const s = await t.evaluate(() => { const w = game.world, q = tour, lines = q.b.log.slice(q.read); q.read = q.b.log.length; const p = w?.player; return { time: w?.time ?? 1e9, end: q.end, lines, hp: Math.round(p?.health ?? 0), pos: p ? [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(0)).join(',') : '', scene: w?.shared.scene?.id ?? '' }; });
    for (const l of s.lines) t.log(l);
    if (s.end || s.time > max) late++;
    if (s.time >= next || s.end) { await t.page.screenshot({ path: `${t.outDir}/c${ch}_${String(Math.round(Math.min(s.time, 9999))).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 82 }); t.log(`-- ${Math.round(s.time)} s  hp ${s.hp}  at ${s.pos} ${s.scene}`); n++; next = Math.max(next + gap, s.time + gap * 0.5); } else await new Promise((r) => setTimeout(r, 120));
    if (s.end) { t.log(s.end); await new Promise((r) => setTimeout(r, 900)); }
  }
  t.log(n, 'pictures');
};
