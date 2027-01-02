/**
 * Does the squad keep up? Rides up in the BE block's lift with them, steps out, stands about, walks the 12th floor, the stairs, the 13th
 * and back into the lift; notes who is where. LOG=1: every half second. Fails when somebody stays in the cabin, is left standing far
 * behind or is missing from the ride down.
 */
export default async (t) => {
  await t.ready(); await t.evaluate((s) => { globalThis.__seed = s; }, Number(process.env.SEED ?? 7));
  await t.start({ freeze: false, game: { mode: 'campaign', chapter: 2, difficulty: 'core' } });
  const r = await t.evaluate(async (LOG) => {
    const L = await import('/src/world/layout.ts'), { Bot } = await import('/tools/test/bot-page.ts'), w = game.world, p = w.player, l = w.lift, Z = L.BE_TWELVE.y, Y = L.BE_TOP.y, G = L.BE_LIFT.stops[0].y, S = L.BE_TWELVE.stair, o = L.bePt(0, 0), log = [], bad = [];
    const inv = (v) => [(v.x - o[0]) * L.BE_FRAME.s[0] + (v.z - o[1]) * L.BE_FRAME.s[1], (v.x - o[0]) * L.BE_FRAME.d[0] + (v.z - o[1]) * L.BE_FRAME.d[1]];
    w.script.update = () => {}; w.shared.scene = null; w.env.power = 1; w.director.running = false;
    const squad = () => w.survivors.filter((q) => q.kind === 'npc' && !q.civil);
    const put = (q, s, d, y) => { const [x, z] = L.bePt(s, d); q.pos.set(x, y, z); q.vel.set(0, 0, 0); q.snapshotPrev(); q.teleportSeq++; };
    put(p, 2, 6.2, G); squad().forEach((q, i) => put(q, 0.5 - i * 0.3, 4.6 + i * 1.6, G));
    let aim = null, speed = 1, where = 'start'; const inp = new Map(), pin = game.input.sample({ moveX: 0, moveZ: 0, yaw: 0, pitch: 0, weaponSlot: -1, fire: false, aim: false, sprint: false, interact: false, interactPressed: false, jump: false, reload: false, melee: false, heal: false, dodge: false, torch: false, grenade: false }) ?? {};
    const st = {}; for (const q of squad()) st[q.name] = { cabin: 0, far: 0, farStill: 0, worst: 0, jumps: 0, x: q.pos.x, z: q.pos.z, seq: q.teleportSeq };
    const bot = new Bot(w, { skill: 1, god: true, maxTime: 9999 }); let to = null, count = 0; bot.goal = () => to;
    const tick = async (n) => { for (let i = 0; i < n; i++) { count++;
      for (const k in pin) if (typeof pin[k] === 'boolean') pin[k] = false; pin.moveX = 0; pin.moveZ = 0; pin.sprint = speed > 1;
      if (aim) { const [X, Q] = L.bePt(...aim); pin.moveZ = 1; pin.yaw = Math.atan2(-(X - p.pos.x), -(Q - p.pos.z)); pin.pitch = 0; }
      if (to) { bot.tick(1 / 60); bot.pin.sprint = speed > 1; } inp.set(w.localPlayerId, to ? bot.pin : pin); for (const z of w.zombies) if (z.alive) w.zombies.length = 0; p.health = 100; w.shared.scene = null; w.update(1 / 60, inp);
      if (count % 30 === 0) { await new Promise((q) => setTimeout(q, 45)); // (the way finding runs beside it)
        const outside = !l.inside(p.pos, l.state.at, 0.3), row = [];
        for (const q of squad()) { const m = st[q.name], d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) + 2 * Math.abs(q.pos.y - p.pos.y), moved = Math.hypot(q.pos.x - m.x, q.pos.z - m.z); m.x = q.pos.x; m.z = q.pos.z;
          if (q.teleportSeq !== m.seq) { m.seq = q.teleportSeq; if (l.state.phase !== 'run') m.jumps++; }
          const inCab = l.inside(q.pos, 1) && l.state.phase === 'open'; if (inCab && outside && where !== 'back to the lift') m.cabin += 0.5; if (d > 14) { m.far += 0.5; if (moved < 0.3) m.farStill += 0.5; } m.worst = Math.max(m.worst, +d.toFixed(0));
          const [s, e] = inv(q.pos); row.push(`${q.name.slice(0, 3)} ${s.toFixed(1)},${e.toFixed(1)},${(q.pos.y - Z).toFixed(1)}${inCab ? '*' : ''} ${d.toFixed(0)}m cost ${(() => { const c = w.nav.cost('player', q.pos.x, q.pos.z, q.pos.y); return c > 1e8 ? 'none' : (c / 10).toFixed(0); })()}${w.brains.get(q.id).trailing ? ' T' : ''}`); }
        if (LOG) { const [s, e] = inv(p.pos); log.push(`${w.time.toFixed(1)} ${where}: me ${s.toFixed(1)},${e.toFixed(1)},${(p.pos.y - Z).toFixed(1)} ${l.state.phase} | ${row.join(' | ')}`); } } } };
    // one leg: straight there, or (with a height) by the way the playtest bot finds
    const go = async (name, pts, run = 1) => { where = name; speed = run; for (const q of pts) { const [x, z] = L.bePt(q[0], q[1]); if (q.length > 2) to = { x, y: q[2], z, r: 0.6, key: name + q }; else aim = q; let i = 0; for (; i < 200; i++) { await tick(15); const [s, d] = inv(p.pos); if (Math.hypot(s - q[0], d - q[1]) < 0.9 && (q.length < 3 || Math.abs(p.pos.y - q[2]) < 1)) break; } if (i === 200) bad.push(`player stuck on the way: ${name} ${q} at ${inv(p.pos).map((v) => v.toFixed(1))}`); to = aim = null; } };
    const wait = async (name, s) => { where = name; aim = null; await tick(s * 60); };
    const sum = (k) => log.push(`-- ${k}: ` + squad().map((q) => { const m = st[q.name], out = `${q.name.split(' ')[0]} cabin ${m.cabin}s far ${m.far}s (still ${m.farStill}s) worst ${m.worst}m jumps ${m.jumps}`; if (m.cabin > 3 || m.farStill > 3 || m.worst > 22) bad.push(`${q.name.split(' ')[0]} does not keep up: ${k}`); Object.assign(m, { cabin: 0, far: 0, farStill: 0, worst: 0, jumps: 0 }); return out; }).join('; '));
    await wait('ground', 2); await go('into the lift', [[4.8, 6.2], [8.0, 6.2]]); l.go(1, 3.4); where = 'riding'; for (let i = 0; i < 60 && !(l.state.phase === 'open' && l.state.at === 1); i++) await tick(30);
    log.push('aboard: ' + squad().map((q) => `${q.name.split(' ')[0]} ${q.pos.y > Z - 1 ? 'up' : 'BELOW'}`).join(', ')); sum('ride');
    await go('out, 5 m', [[4.6, 6.2], [4.4, 9.4, Z]]); await wait('stands in the lobby', 6); sum('stepped out and stood there');
    await go('12th: to the stairs', [[27.0, 10.5, Z]]); await wait('at the stairs', 4); sum('12th floor');
    await go('up the stairs', [[29.2, 9.4, Y]]); await wait('on the 13th', 4); sum('stairs');
    await go('13th: to Irfan', [[...L.BE_TOP.who, Y]]); await wait('with Irfan', 5); sum('13th');
    await go('13th, back at a run', [[29.2, 9.4, Y]], 2); await wait('at the stair head', 4); sum('13th back, running');
    await go('down again', [[24.6, 11.9, Z]], 2); await wait('12th again', 3); sum('back down');
    await go('back to the lift', [[4.6, 6.2, Z], [8.0, 6.2]], 2); l.go(0, 3.4); where = 'back to the lift'; for (let i = 0; i < 70 && !(l.state.phase === 'open' && l.state.at === 0); i++) await tick(30);
    log.push('down: ' + squad().map((q) => `${q.name.split(' ')[0]} ${q.pos.y < Z - 10 ? 'with us' : 'LEFT UP THERE'}`).join(', ')); sum('ride down');
    if (squad().some((q) => q.pos.y > Z - 10)) bad.push('somebody missed the ride down');
    return { log, bad };
  }, !!process.env.LOG);
  for (const q of r.log) t.log(q); for (const q of r.bad) t.log('BAD', q); if (!r.bad.length) t.log('ALL OK');
};
