/** What the player sees: strips every 0.25 s with the game's own camera. */
export default async function ({ t, run, show, put, film }) {
  await t.evaluate(() => { window.T.cam = null; });
  const look = (yaw) => t.evaluate((y) => { const i = window.R.g.input; i.yaw = y; i.pitch = -0.1; i.sinceLook = 99; }, yaw);
  await put(147, -128, Math.PI / 2); await look(Math.PI / 2); await run({}, 0.6);
  await film('start_and_bends', (s) => s < 2.5 ? { w: 1 } : s < 3.3 ? { w: 1, d: 1 } : s < 4.3 ? { w: 1, a: 1 } : s < 4.8 ? { w: 1, d: 1 } : { w: 1 }, 6);
  await put(130, -128, Math.PI / 2); await look(Math.PI / 2); await run({ w: 1 }, 2.2);
  await film('rear_brake_turn', (s) => s < 1.25 ? { space: 1, a: 1 } : { w: 1 }, 3);
  // against a wall
  await put(118, -124, Math.PI); await look(Math.PI); show('run up', await run({ w: 1 }, 1.2));
  await film('wall', { w: 1 }, 3.5);
}
