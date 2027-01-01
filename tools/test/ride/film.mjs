/** What the player sees: strips every 0.25 s with the game's own camera. */
export default async function ({ t, run, show, put, film }) {
  await t.evaluate(() => { window.T.cam = null; });
  const look = (yaw) => t.evaluate((y) => { const i = window.R.g.input; i.yaw = y; i.pitch = -0.1; i.sinceLook = 99; }, yaw);
  await put(147, -128, Math.PI / 2); await look(Math.PI / 2); await run({}, 0.6);
  await film('start_and_bends', (s) => s < 2.5 ? { w: 1 } : s < 3.3 ? { w: 1, d: 1 } : s < 4.3 ? { w: 1, a: 1 } : s < 4.8 ? { w: 1, d: 1 } : { w: 1 }, 6);
  await put(130, -128, Math.PI / 2); await look(Math.PI / 2); await run({ w: 1 }, 2.2);
  await film('rear_brake_turn', (s) => s < 1.25 ? { space: 1, a: 1 } : { w: 1 }, 3);
  const mob = (list) => t.evaluate((list) => { const { w, r, p } = window.R; w.zombies.length = 0; w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((s) => s.kind === 'player')); p.health = 100; for (const [type, f, a] of list) { const s = Math.sin(r.m.yaw), c = Math.cos(r.m.yaw); const z = w.spawnAt(type, r.m.x - s * f + c * a, r.m.y, r.m.z - c * f - s * a); z.alerted = true; } }, list);
  await put(140, -128, Math.PI / 2); await look(Math.PI / 2); await run({ w: 1 }, 1.6); await mob([...Array(9)].map((_, i) => ['walker', 10 + (i % 5) * 1.3, ((i * 7) % 5) - 2]));
  await film('crowd', { w: 1 }, 3);
  await put(140, -128, Math.PI / 2); await look(Math.PI / 2); await run({ w: 1 }, 2.6); await mob([['brute', 10, 0]]); await film('brute', { w: 1 }, 3);
  await put(140, -128, Math.PI / 2); await look(Math.PI / 2); await mob([...Array(4)].map((_, i) => ['walker', 3 + i * 0.5, i - 1.5])); await film('pulled_off', {}, 4.5);
  await t.evaluate(() => { window.R.w.zombies.length = 0; window.R.p.health = 100; });
  await put(140, -128, Math.PI / 2); await look(Math.PI / 2); await run({}, 0.5); await t.evaluate(() => { window.R.keys.ep = 1; }); await film('off_and_on', (s) => { if (Math.abs(s - 1.5) < 0.01) t.evaluate(() => { window.R.keys.ep = 1; }); return {}; }, 3);
  // against a wall
  await put(118, -124, Math.PI); await look(Math.PI); show('run up', await run({ w: 1 }, 1.2));
  await film('wall', { w: 1 }, 3.5);
}
