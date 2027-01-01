/**
 * "On Air", first half: the exam hall of the Assessment Centre. Walks a player in, takes the keys, serves the raised
 * hands, walks out. MODE=run runs through the hall instead (everybody must wake), MODE=late ignores the first hand.
 *   MODE=quiet node tools/test/run.mjs tools/test/exam.mjs --size 1280x720 --out media/shots/exam
 */
export const options = { size: '1280x720', out: 'media/shots/exam' };
export default async (t) => {
  const mode = process.env.MODE ?? 'quiet';
  await t.start({ freeze: true, hud: true, game: { mode: 'campaign', chapter: 2 } });
  t.log(await t.evaluate(() => {
    const w = window.game.world, p = w.player;
    p.health = p.maxHealth = 1e5;
    window.sees = []; w.events.on('objective', (e) => window.sees.push(e.title));
    // straight to the hall: the two other electives wait
    for (let i = 0; i < 7000 && !w.shared.objectives.some((o) => o.id === 'air'); i += 10) T.step(10);
    window.put = (x, y, z) => { p.pos.set(x, w.nav.surfaceY(x, z, y) ?? y, z); p.prev.copy(p.pos); p.vel.set(0, 0, 0); };
    // walk along a list of points at a given speed, like somebody aiming
    window.walk = (pts, v, stop) => {
      for (const [x, z] of pts) for (let k = 0; k < 4000; k++) {
        const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.15 || stop?.()) break;
        const s = Math.min(v / 60, d); p.pos.x += (dx / d) * s; p.pos.z += (dz / d) * s;
        T.step(1); p.vel.set((dx / d) * v, 0, (dz / d) * v);
      }
      p.vel.set(0, 0, 0);
    };
    window.put(-20, 1.65, -90); T.step(90); window.put(-25, 1.65, -84); T.step(60); // (past the bags first: the scene waits for somebody within 8 m of them)
    return { obj: w.shared.objectives.map((o) => o.title), exam: w.zombies.filter((z) => z.exam).length, squad: w.survivors.map((s) => [s.name, +s.pos.x.toFixed(1), +s.pos.z.toFixed(1)]) };
  }));
  await t.shot('0_lobby', 1);
  const look = () => t.evaluate(() => { const w = window.game.world, e = w.zombies.filter((z) => z.exam); return { up: +Math.max(0, ...e.map((z) => z.heed)).toFixed(2), awake: e.filter((z) => !z.dormant).length, hand: e.filter((z) => z.hand).length, hush: w.hush, obj: w.shared.objectives.map((o) => `${o.title}${o.until ? ` ${(o.until - w.time).toFixed(0)}s` : ''}`), points: w.points.get(w.player.id) }; });
  if (mode === 'run') { // with real keys: the length of the hall at a run, then the same at a walk (aiming)
    for (const aim of [true, false]) {
      t.log(aim ? 'walking' : 'running', await t.evaluate((aim) => {
        const g = window.game, w = g.world, p = w.player, i = g.input; window.put(-25.5, 1.65, -78.5); T.step(2);
        i.yaw = p.yaw = Math.PI; i.keys.add('KeyW'); if (aim) i.mouseButtons.add(2); else i.keys.add('ShiftLeft');
        const e = () => w.zombies.filter((z) => z.exam); let up = 0, sp = 0, first = -1;
        for (let k = 0; k < (aim ? 560 : 300); k++) { T.step(1); up = Math.max(up, ...e().map((z) => z.heed)); sp = Math.max(sp, Math.hypot(p.vel.x, p.vel.z)); if (first < 0 && e().some((z) => !z.dormant)) first = k; }
        i.keys.clear(); i.mouseButtons.clear();
        return { speed: +sp.toFixed(1), z: +p.pos.z.toFixed(1), up: +up.toFixed(2), awake: e().filter((z) => !z.dormant).length, firstAt: first };
      }, aim));
    }
    return;
  }
  const v = 2.3;
  await t.evaluate((v) => { window.walk([[-24.5, -84], [-24.5, -81], [-25.5, -77]], v); }, v);
  t.log('inside', await look()); await t.shot('1_inside', 1);
  await t.evaluate((v) => { window.walk([[-25.5, -66]], v); }, v);
  t.log('half way', await look()); await t.shot('2_between', 1);
  await t.evaluate((v) => { window.walk([[-25.5, -59.4], [-23.6, -58.9]], v); }, v);
  t.log('at the table', await look());
  await t.evaluate(() => { const g = window.game, w = g.world; T.step(5); window.prompt0 = JSON.stringify(w.shared.things.mrd_keys ?? null); }); await t.shot('3_table', 1);
  // hold E on the keys
  t.log(await t.evaluate(() => { const g = window.game, w = g.world; let n = 0; g.input.latched.interact = true; g.input.keys?.add?.('KeyE'); for (; n < 240 && w.shared.things.mrd_keys; n++) { g.input.latched.interact = true; T.step(1); } return { ticks: n, left: !!w.shared.things.mrd_keys, prompt: w.prompt ?? null, thing: window.prompt0 }; }));
  for (let k = 0; k < 3; k++) {
    const h = await t.evaluate(() => { const w = window.game.world; for (let i = 0; i < 600 && !w.zombies.some((z) => z.hand) && w.hush; i++) T.step(1); T.step(30); const z = w.zombies.find((q) => q.hand); return z ? [z.pos.x, z.pos.y, z.pos.z] : null; });
    t.log(`hand ${k}`, h && h.map((q) => +q.toFixed(1)), await look());
    if (!h) break;
    if (!k) { await t.cam([h[0] + 1.6, h[1] + 1.8, h[2] + 2.6, h[0], h[1] + 1.1, h[2], 55]); await t.shot('4_hand', 1); await t.cam(null); await t.shot('4_hand_hud', 1); }
    if (mode === 'late') { t.log('ignored', await t.evaluate(() => { const w = window.game.world; T.step(60 * 24); return w.zombies.filter((z) => z.exam && !z.dormant).length; }), await look()); break; }
    t.log(await t.evaluate(([h, v]) => {
      const w = window.game.world, p = w.player, g = window.game, ax = Math.round((h[0] + 25.5) / 2) * 2 - 25.5, x = Math.abs(ax - h[0]) > 0.9 ? ax : ax - 2 + (h[0] > ax ? 2 : 0);
      const near = [-29.5, -27.5, -25.5, -23.5, -21.5, -19.5].sort((a, b) => Math.abs(a - h[0]) - Math.abs(b - h[0]))[0];
      window.walk([[p.pos.x, -59.9], [near, -59.9], [near, h[2] + 0.5]], v);
      let n = 0; for (; n < 200 && Object.keys(w.shared.things).some((q) => q.startsWith('sheet')); n++) { g.input.latched.interact = true; g.input.keys?.add?.('KeyE'); T.step(1); }
      g.input.keys?.delete?.('KeyE');
      return { given: n, pos: [p.pos.x, p.pos.z].map((q) => +q.toFixed(1)), x };
    }, [h, v]));
  }
  await t.evaluate((v) => { const p = window.game.world.player; window.walk([[p.pos.x, -75.2], [-24.5, -77], [-24.5, -84]], v); T.step(60); }, v);
  t.log('outside', await look(), await t.evaluate(() => window.sees)); await t.shot('5_outside', 1);
};
