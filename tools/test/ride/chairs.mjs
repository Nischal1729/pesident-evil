/** What the first ride through the chairs of the Quad costs, frame by frame, and where. */
export default async function ({ t, put }) {
  await t.evaluate(() => {
    const g = window.R.g, S = window.S = { cur: {} };
    const w = (o, k, n) => { if (!o?.[k]) return; const f = o[k].bind(o); o[k] = (...a) => { const t0 = performance.now(); const r = f(...a); S.cur[n] = (S.cur[n] ?? 0) + performance.now() - t0; return r; }; };
    const L = g.physics.loose; w(g.world, 'update', 'sim'); w(g.physics, 'update', 'physics'); w(L, 'topple', 'topple'); w(L, 'loosen', 'loosen'); w(L, 'settle', 'settle'); w(L, 'meet', 'meet'); w(g.world.rides, 'sweep', 'sweep'); w(g.world.rides, 'update', 'rides.update'); w(g.world.rides, 'drive', 'drive'); w(L, 'tread', 'tread');
    w(g.audio ?? {}, 'play', 'audio'); w(g.world.events, 'emit', 'emit');
  });
  const go = async (x, z, yaw, v, y) => { await put(x, z, yaw, y); await t.evaluate((yaw, v) => { const { g, r, p, keys } = window.R; window.T.cam = null; g.input.yaw = yaw; p.health = 100; Object.assign(keys, { w: 1, s: 0, a: 0, d: 0, space: 0 }); r.m.vx = -Math.sin(yaw) * v; r.m.vz = -Math.cos(yaw) * v; r.m.v = v; r.on = true; if (p.anim.mount) p.anim.mount.on = 1; }, yaw, v); };
  for (let k = 0; k < 2; k++) {
    await go(34.6 + Math.sin(2.36) * 18, -86.7 + Math.cos(2.36) * 18, 2.36, 22, 8);
    const rows = await t.evaluate(() => { const S = window.S, out = []; for (let i = 0; i < 70; i++) { S.cur = {}; const t0 = performance.now(); window.T.step(1); out.push({ i, all: performance.now() - t0, ...S.cur }); } return out; });
    const sum = {}; for (const r of rows) for (const q in r) if (q !== 'i') sum[q] = (sum[q] ?? 0) + r[q];
    t.log(`pass ${k}: mean per frame`, Object.entries(sum).map(([a, b]) => `${a} ${(b / 70).toFixed(2)}`).join('  '));
    for (const r of rows.sort((a, b) => b.all - a.all).slice(0, 5)) t.log('  ', Object.entries(r).map(([a, b]) => `${a} ${a === 'i' ? b : b.toFixed(1)}`).join('  '));
  }
}
