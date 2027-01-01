/** Night: the head lamp of one's own machine (the torch's spot light) and of somebody else's (a cone from the pool), on the road and against a wall. */
export default async function ({ t, put, run, film, opt }) {
  await t.evaluate(() => { const g = window.game; g.world.timeOfDay = 1; g.lastTod = -1; window.T.step(30); });
  await t.evaluate(() => { const r = window.R.r; r.need.length = 0; r.known = r.checked = true; });
  await put(128, -126, 1.5); await t.evaluate(() => window.T.step(70)); // (put seats the player)
  const shot = async (n) => { await t.evaluate(() => { window.T.step(3); window.T.step(1, 0); }); await t.shot(n); };
  await shot('stand');
  const q = await t.evaluate(() => { const g = window.game, l = g.torches.light; return { on: window.R.r.on, k: +l.intensity.toFixed(0), at: l.position.toArray().map((v) => +v.toFixed(2)) }; });
  t.log('spot', JSON.stringify(q));
  if (opt.other) { // somebody else's, seen from outside
    await t.evaluate(() => { const { w, r } = window.R, o = w.rides.add('classic', r.m.x - 2, r.m.y, r.m.z + 2.4, r.m.yaw, { marked: true }); Object.defineProperty(o, 'on', { get: () => true, set: () => {} }); const m = o.m, f = [-Math.sin(m.yaw), -Math.cos(m.yaw)]; window.T.cam = [m.x - f[0] * 5 + f[1] * 3, m.y + 3, m.z - f[1] * 5 - f[0] * 3, m.x + f[0] * 6, m.y, m.z + f[1] * 6, 60];; });
    await shot('other');
  }
  await t.evaluate(() => { window.T.cam = null; });
  await film('road', { w: 1 }, 3, 0.5, 3);
  
}
