/**
 * BE block above the 11th floor: the way from the lift on the 12th up the stairs to the 13th and back on foot, every place
 * up there reachable both ways; then the errand with Irfan, played by the bot (ride, stairs, talk, the lift coming back).
 *   SEED=7 node tools/test/run.mjs tools/test/lift.mjs --quality low        WALK=1: only the walk · UP=1: already upstairs when the signal comes · MODE=endless: hold out up there for SECS
 */
export default async (t) => {
  const mode = process.env.MODE ?? 'campaign', seed = Number(process.env.SEED ?? 7), secs = Number(process.env.SECS ?? 240);
  await t.ready(); await t.evaluate((s) => { globalThis.__seed = s; }, seed);
  await t.start({ freeze: false, game: mode === 'endless' ? { mode } : { mode, chapter: 2, difficulty: process.env.DIFF ?? 'core' } });
  const walk = await t.evaluate(async () => {
    const L = await import('/src/world/layout.ts'), w = game.world, p = w.player, Z = L.BE_TWELVE.y, Y = L.BE_TOP.y, S = L.BE_TWELVE.stair, log = [], o = L.bePt(0, 0), nav = w.nav, g = nav.g;
    const inv = (x, z) => [(x - o[0]) * L.BE_FRAME.s[0] + (z - o[1]) * L.BE_FRAME.s[1], (x - o[0]) * L.BE_FRAME.d[0] + (z - o[1]) * L.BE_FRAME.d[1]];
    let aim = null; const old = game.input.sample; game.input.sample = (x) => { for (const k in x) if (typeof x[k] === 'boolean') x[k] = false; x.moveX = 0; x.moveZ = aim ? 1 : 0; if (aim) { const [X, Q] = L.bePt(...aim); x.yaw = game.input.yaw = Math.atan2(-(X - p.pos.x), -(Q - p.pos.z)); x.pitch = 0; } return x; };
    const [x, z] = L.bePt(5, 6.2); w.script && (w.shared.scene = null); p.pos.set(x, Z + 0.02, z); p.snapshotPrev();
    const inp = new Map(), pin = { ...game.input.sample({ moveX: 0, moveZ: 0, yaw: 0, pitch: 0, weaponSlot: -1, fire: false, aim: false, sprint: false, interact: false, interactPressed: false, jump: false, reload: false, melee: false, heal: false, dodge: false, torch: false, grenade: false }) };
    const go = (name, pts, y) => { for (const q of pts) { aim = q; let i = 0; for (; i < 900; i++) { game.input.sample(pin); inp.set(w.localPlayerId, pin); w.shared.scene = null; w.update(1 / 60, inp); w.zombies.length = 0; p.health = 100; const [s, d] = inv(p.pos.x, p.pos.z); if (Math.hypot(s - q[0], d - q[1]) < 0.4) break; } if (i === 900) { const [s, d] = inv(p.pos.x, p.pos.z); log.push([name, `stuck at s ${s.toFixed(1)} d ${d.toFixed(1)} y ${p.pos.y.toFixed(2)} before ${q}`]); return; } } log.push([name, Math.abs(p.pos.y - y) < 0.12 ? 'ok' : `y ${p.pos.y.toFixed(2)} instead of ${y}`]); };
    const a = S.s0 + 1.1, b = S.s1 - 1.1, m = (S.end + S.at - S.run) / 2;
    go('lift → stairs', [[4.8, 9], [5.2, 11.9], [24.6, 11.9], [27.6, 10.5], [a, S.at + 0.6]], Z); go('12 → 13', [[a, m], [b, m], [b, S.at + 1]], Y); go('13 → throne', [[28.6, 11], [28, 17.5], [24, 17.9]], Y); go('back down', [[28, 17.5], [28.6, 11], [b, S.at + 1], [b, m], [a, m], [a, S.at + 1]], Z); go('down to the shut flight', [[b, S.at + 0.6], [b, m]], L.BE_TOP.below[2]);
    game.input.sample = old;
    const bfs = (k0) => { const f = new Uint8Array(g.nodeY.length), q = [k0]; f[k0] = 1; while (q.length) { const k = q.pop(); for (let e = g.rStart[k]; e < g.rStart[k + 1]; e++) { const n = g.rList[e]; if (!f[n]) { f[n] = 1; q.push(n); } } } return f; };
    const node = (s, d, y) => { const [x, z] = L.bePt(s, d), q = nav.surfaceY(x, z, y); return q === null || Math.abs(q - y) > 0.8 ? -1 : nav.nodeAt(x, q, z, true); };
    const T = L.BE_TOP, P = { lift: [5, 6.2, Z], below: T.below, arrive: [...T.arrive, Y], who: [...T.who, Y], station: [...T.station.at, Y], bench: [...T.bench.at, Y] }; T.spawns.forEach((q, i) => (P[`spawn ${i}`] = [...q, Y])); T.loot.forEach((q, i) => (P[`loot ${i}`] = [...q, Y]));
    const F = Object.fromEntries(Object.entries(P).map(([k, q]) => [k, node(...q)])), R = Object.fromEntries(Object.entries(F).map(([k, n]) => [k, n < 0 ? null : bfs(n)]));
    for (const k in F) { const ok = F[k] >= 0 && R[k][F.lift] && R.lift[F[k]]; if (!ok) log.push([`nav ${k}`, F[k] < 0 ? 'no node' : 'not both ways']); }
    return log;
  });
  for (const [k, v] of walk) t.log(v === 'ok' ? 'ok   ' : 'FAIL ', k, v === 'ok' ? '' : v);
  if (process.env.WALK) return;
  const r = await t.evaluate(async ([mode, secs, up0]) => {
    const { Bot } = await import('/tools/test/bot-page.ts'), L = await import('/src/world/layout.ts'), { Lift } = await import('/src/sim/lift.ts'), w = game.world, p = w.player, l = w.lift, log = [], o = L.bePt(0, 0);
    const inv = (v) => [(v.x - o[0]) * L.BE_FRAME.s[0] + (v.z - o[1]) * L.BE_FRAME.s[1], (v.x - o[0]) * L.BE_FRAME.d[0] + (v.z - o[1]) * L.BE_FRAME.d[1]].map((q) => +q.toFixed(1));
    if (mode === 'campaign') { const { thirteenth } = await import('/src/sim/campaign/thirteenth.ts'); w.giveWeapon(p, 'smg'); w.script.ctx.spawn(thirteenth(w.script.ctx, () => true)); } else w.giveWeapon(p, 'rifle', 2);
    { const [x, z] = up0 ? L.bePt(28, 14) : L.bePt(2, 9); p.pos.set(x, up0 ? L.BE_TOP.y : L.BE_LEVELS.G, z); p.snapshotPrev(); }
    const b = new Bot(w, { skill: 1, god: true, maxTime: 9999 }); let phase = '', done = 0;
    const thing = (id) => { const q = w.shared.things[id]; return q?.label && { x: q.pos[0], y: q.pos[1], z: q.pos[2], r: 0.8, key: id + q.label, use: id }; };
    b.goal = () => {
      const ob = w.shared.objectives.find((q) => q.id === 'top' && !q.done), s = l.state;
      if (!Lift.top(p.pos)) { if (mode === 'campaign' && !ob) return null; if (s.phase !== 'open') return l.inside(p.pos, s.at) ? null : { x: p.pos.x, y: p.pos.y, z: p.pos.z, r: 9, key: 'wait' }; return thing(s.at ? 'lift_call_0' : 'lift_panel') || null; }
      if (s.phase !== 'open' && l.inside(p.pos, s.at)) return null;
      const m = mode === 'endless' ? [...L.bePt(28, 14), L.BE_TOP.y] : ob?.markers?.[0]; if (!m) return null;
      return mode === 'endless' ? { x: m[0], y: m[2], z: m[1], r: 1, key: 'hold' } : { x: m[0], y: m[1], z: m[2], r: 1.2, key: 'top' + ob.title };
    };
    const say = (q) => log.push(`${w.time.toFixed(0).padStart(4)}s ${q}`), seen = new Map(), hist = {}; let title = '', maxTop = 0, kills0 = 0;
    w.events.on('voice', (e) => { if (/^(top_|ir_)/.test(e.id ?? '')) say(`"${e.id}"`); }); w.events.on('message', (e) => say(`[${e.text}]`));
    const inp = new Map(), t0 = w.time; let up = 0, ended = 0, due = 0;
    { const go = b.goal; let wait = 0; b.goal = () => { const g = go(); if (g?.use === 'lift_panel' && l.inside(p.pos, 0) === false) return { ...g, use: undefined, r: 0.5 }; return g; }; void wait; }
    while (w.time - t0 < (mode === 'endless' ? 9999 : 700)) {
      for (let k = 0; k < 30; k++) { b.tick(1 / 60); inp.set(w.localPlayerId, b.pin); w.update(1 / 60, inp); }
      const ph = `${l.state.phase} ${l.state.at}>${l.state.to}`; if (ph !== phase) { phase = ph; say('lift ' + ph); }
      const ob = w.shared.objectives.find((q) => q.id === 'top'), h = ob ? `${ob.title}${ob.detail ? ' | ' + ob.detail : ''}${ob.done ? ' DONE' : ''}` : ''; if (h !== title) { title = h; say('OBJ ' + h + '  (me ' + inv(p.pos) + ' y ' + p.pos.y.toFixed(1) + ')'); }
      let n = 0; for (const z of w.zombies) { if (!z.alive || !Lift.top(z.pos)) continue; n++; const q = seen.get(z.id); if (!q) { const at = inv(z.pos), y = z.pos.y, k = y < 42 ? 'stairs below 12' : y < 45 ? (at[0] < 12 ? 'lift' : '12th floor') : at[0] > 25 && at[1] < 12 ? 'top of the stairs' : 'heads on 13'; hist[k] = (hist[k] ?? 0) + 1; seen.set(z.id, { k, t: w.time, y }); } else if (q.y < 45 && z.pos.y > 46 && !q.up) { q.up = w.time - q.t; } }
      if (mode === 'endless' && w.time > (due ?? 0)) { due = w.time + 20; const c = w.zombies.filter((z) => z.alive && !Lift.top(z.pos)); say(`wave ${w.wave} ${w.state}: ${n} up here, ${c.length} below (${c.slice(0, 6).map((z) => inv(z.pos).map(Math.round) + '/' + z.pos.y.toFixed(0)).join(' ')}), ${w.toSpawn} to come`); }
      maxTop = Math.max(maxTop, n); if (!up && Lift.top(p.pos)) { up = w.time; say('on the 12th floor'); }
      if (mode === 'endless' && up && w.time - up > secs) break;
      if (ob?.done && !ended) ended = w.time; if (ended && w.time - ended > 8) break;
      if (w.nav && Math.floor(w.time) % 10 === 0) await new Promise((q) => setTimeout(q, 0));
    }
    for (const z of w.zombies) if (z.alive && Lift.top(z.pos) && !z.dormant) { const k = w.nav.nodeAt(z.pos.x, z.pos.y, z.pos.z), q = { x: 0, z: 0, y: 0, thin: false }, r = w.nav.descend('zombie', z.pos.x, z.pos.z, q, z.pos.y); say(`LEFT ${z.type} ${z.state} at ${inv(z.pos)} y ${z.pos.y.toFixed(2)} node ${k} ${k >= 0 ? w.nav.g.nodeY[k].toFixed(2) : ''} way ${r} ${q.x.toFixed(2)},${q.z.toFixed(2)} v ${Math.hypot(z.vel.x, z.vel.z).toFixed(2)} ${JSON.stringify({ act: z.act, lostT: z.lostT, hp: z.health, grounded: z.grounded, alerted: z.alerted, target: z.targetId })}`); }
    const ups = [...seen.values()].filter((q) => q.up).map((q) => +q.up.toFixed(0)), stuck = w.zombies.filter((z) => z.alive && Lift.top(z.pos)).map((z) => [z.type, ...inv(z.pos), +z.pos.y.toFixed(1), z.dormant ? 'dormant' : 'awake']);
    return { log, first: hist, walkedUp: ups, maxTop, kills: b.stats.kills, dmg: Math.round(b.stats.dmg), left: stuck.slice(0, 10), squad: w.survivors.filter((q) => q.kind === 'npc').map((q) => [q.name, ...inv(q.pos), +q.pos.y.toFixed(1)]), stuckLog: b.log.filter((q) => /STUCK|NO ROUTE/.test(q)).slice(0, 8) };
  }, [mode, secs, !!process.env.UP]);
  for (const q of r.log) t.log(q); delete r.log; t.log(JSON.stringify(r));
};
