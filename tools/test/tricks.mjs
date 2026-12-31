/**
 * The tricks of sim/tricks.ts in the running game: roll call, a can of Smriti Plus, a car alarm, a chain of gas cylinders,
 * a clean and a fumbled reload. Numbers in the log, pictures in the output folder.
 *   node tools/test/run.mjs tools/test/tricks.mjs --size 1280x720 --out media/shots/tricks
 */
export const options = { size: '1280x720', out: 'media/shots/tricks' };
export default async (t, opt) => {
  await t.start({ tod: Number(opt.tod ?? 0.35), hud: true });
  const hot = await t.evaluate(async () => { const h = await import('/src/world/hot.ts'); return { gas: h.GAS.map((g) => [+g.x.toFixed(1), +g.y.toFixed(1), +g.z.toFixed(1), g.cyl]), cars: h.CARS.length }; });
  t.log('cylinders', JSON.stringify(hot.gas), 'cars', hot.cars);
  // the flow fields come from a worker: let it answer between ticks
  const walk = async (n) => { for (let i = 0; i < n; i += 12) { await t.evaluate(() => { T.step(12); }); await t.page.waitForTimeout?.(25) ?? new Promise((r) => setTimeout(r, 25)); } };
  // everybody around the player, nobody else about
  const ring = (n, r0, dr) => t.evaluate(([n, r0, dr]) => {
    const g = window.game, w = g.world, p = w.player;
    w.skipPrep(); w.stateT = 0.01; T.step(2);
    w.toSpawn = 0; w.zombies.length = 0; p.health = p.maxHealth = 1e6;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, r = r0 + (i % 3) * dr, x = p.pos.x - 6 + Math.cos(a) * r * 0.8, z = p.pos.z + Math.sin(a) * r; const y = w.nav.surfaceY(x, z, p.pos.y + 0.3); if (y !== null) w.spawnAt(i % 5 === 4 ? 'runner' : 'walker', x, y, z); }
    T.step(4);
    return w.zombies.length;
  }, [n, r0, dr]);
  const see = (y = 0) => t.evaluate((y) => { const p = window.game.world.player.pos; return [p.x, p.y + y, p.z]; }, y);

  t.log('--- roll call', await ring(14, 7, 2));
  let r = await t.evaluate(() => { const g = window.game, w = g.world; let ev = null; const off = w.events.on('shout', (e) => { ev = { answered: e.answered, hall: e.hall }; }); g.input.latched.shout = true; T.step(2); w.player.sinceShout > 1 && w.tricks.rollCall(w.player); T.step(70); off(); return { ev, answering: w.zombies.filter((z) => z.anim.act === 'answer').length, near: Math.min(...w.zombies.map((z) => z.pos.distanceTo(w.player.pos))).toFixed(1) }; });
  t.log(JSON.stringify(r));
  let c = await see(); await t.cam([c[0] + 3.5, c[1] + 2.2, c[2] + 2.5, c[0] - 6, c[1] + 1, c[2], 60]); await t.shot('1_rollcall', 1);
  await t.cam(null); await t.shot('1_rollcall_hud', 1);
  r = await t.evaluate(() => { const w = window.game.world; T.step(200); return { stillAnswering: w.zombies.filter((z) => z.anim.act === 'answer').length }; });
  t.log(JSON.stringify(r));

  t.log('--- can', await ring(12, 11, 1.5));
  r = await t.evaluate(() => {
    const w = window.game.world, p = w.player; p.cans = 3; p.throwKind = 'can';
    const x = p.pos.x - 7, z = p.pos.z + 1;
    w.tricks.add('can', x, p.pos.y + 0.05, z, 14, 8);
    return [x, z];
  });
  await walk(260);
  r = await t.evaluate(([x, z]) => { const w = window.game.world; return { lured: w.zombies.filter((z) => z.lured).length, eating: w.zombies.filter((q) => q.anim.act === 'eat').length, at: w.zombies.filter((q) => Math.hypot(q.pos.x - x, q.pos.z - z) < 2.5).length }; }, r);
  t.log(JSON.stringify(r)); c = await see(); await t.cam([c[0] - 3, c[1] + 2.4, c[2] + 4.5, c[0] - 7, c[1] + 0.5, c[2] + 1, 55]); await t.shot('2_can', 1);

  t.log('--- gas');
  r = await t.evaluate(async () => {
    const { GAS } = await import('/src/world/hot.ts'); const w = window.game.world, p = w.player;
    const b = GAS.find((q) => q.x < 0) ?? GAS[0]; if (!b) return null;
    w.shared.lures.length = 0; w.zombies.length = 0;
    for (let i = 0; i < 8; i++) { const a = i * 0.785, x = b.x + Math.cos(a) * 3.2, z = b.z + Math.sin(a) * 3.2; const y = w.nav.surfaceY(x, z, b.y); if (y !== null && Math.abs(y - b.y) < 1.5) w.spawnAt('walker', x, y, z, { dormant: true, act: 'idle' }); }
    const y = w.nav.surfaceY(b.x + 9, b.z + 3, b.y) ?? b.y; w.placeSurvivor?.(p, b.x + 9, y, b.z + 3); p.pos.set(b.x + 9, y, b.z + 3); p.prev.copy(p.pos);
    const n = w.zombies.length; w.tricks.ignite(b, p.id); T.step(40);
    return { n, at: [b.x, b.y, b.z], hissing: w.shared.hissing.length };
  });
  t.log(JSON.stringify(r));
  if (r) {
    const [x, y, z] = r.at; await t.cam([x + 5.5, y + 1.6, z + 2.5, x, y + 0.4, z, 60]); await t.shot('3_gas_hiss', 1);
    const e = await t.evaluate(() => { const w = window.game.world; T.step(40); return 0; }); await t.shot('3_gas_blast', 1);
    r = await t.evaluate(() => { const w = window.game.world; T.step(120); return { alive: w.zombies.filter((z) => z.alive).length, spent: w.shared.spent.length, fires: w.hazards.list.length }; });
    t.log(JSON.stringify(r)); await t.shot('3_gas_after', 1);
  }
  t.log('--- car alarm');
  r = await t.evaluate(async () => {
    const { CARS } = await import('/src/world/hot.ts'); const w = window.game.world, p = w.player;
    let best = null, bd = 1e9; for (const c of CARS) { const d = Math.hypot(c.x - 110, c.z + 60); if (d < bd) { bd = d; best = c; } }
    if (!best) return null;
    w.zombies.length = 0; w.shared.lures.length = 0;
    for (let i = 0; i < 14; i++) { const a = i * 0.45, x = best.x + Math.cos(a) * (9 + i % 4 * 3), z = best.z + Math.sin(a) * (9 + i % 4 * 3); const y = w.nav.surfaceY(x, z, best.y); if (y !== null) w.spawnAt('walker', x, y, z); }
    const y = w.nav.surfaceY(best.x + 26, best.z, best.y) ?? best.y; p.pos.set(best.x + 26, y, best.z); p.prev.copy(p.pos);
    const ok = w.tricks.dent(best.x + Math.cos(best.yaw) * best.hw, best.z - Math.sin(best.yaw) * best.hw, best.y + 0.7);
    window.__car = best;
    return { ok };
  });
  await walk(420);
  r = await t.evaluate(() => { const w = window.game.world, best = window.__car;
    return { n: w.zombies.length, lured: w.zombies.filter((z) => z.lured).length, close: w.zombies.filter((z) => Math.hypot(z.pos.x - best.x, z.pos.z - best.z) < 4).length, at: [best.x, best.y, best.z] };
  });
  t.log(JSON.stringify(r));
  if (r) { const [x, y, z] = r.at; await t.cam([x + 6, y + 3, z + 5, x, y + 0.8, z, 60]); await t.shot('4_alarm', 1); }
  t.log('--- reload');
  r = await t.evaluate(() => {
    const w = window.game.world, p = w.player, out = [];
    for (const at of [0.58, 0.3]) {
      p.reloadT = -1; p.slot.mag = 1; p.slot.reserve = 90; let n = 0;
      window.game.input.latched.reload = true; T.step(2);
      while (p.reloadT >= 0 && p.reloadT / p.reloadDur < at && n++ < 400) T.step(1);
      window.game.input.latched.reload = true; T.step(2); const tr = p.reloadTry; let k = 0; while (p.reloadT >= 0 && k++ < 600) T.step(1);
      out.push({ weapon: p.def.id, at, try: tr, more: k, hot: p.hot, mag: p.slot.mag });
    }
    return out;
  });
  t.log(JSON.stringify(r));
  await t.evaluate(() => { const p = window.game.world.player; p.reloadT = -1; p.slot.mag = 1; window.game.input.latched.reload = true; T.step(24); }); await t.cam(null); await t.shot('5_reload', 1);
};
