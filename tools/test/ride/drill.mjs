/** The same few manoeuvres every time: how it pulls, brakes, turns, slides, climbs a kerb and hits a wall. */
export default async function ({ t, run, show, put }) {
  t.log('stands at', JSON.stringify(await t.evaluate(() => window.R.w.rides.list.map((r) => [r.kind, r.m.x, r.m.y, r.m.z, r.m.yaw]))));
  await t.evaluate(() => window.R.on()); show('on it', await run({}, 0.5));
  // the entry road, westwards down the slope
  await put(140, -128, Math.PI / 2); show('full throttle', await run({ w: 1 }, 5)); show('both brakes', await run({ s: 1 }, 2, 0.25)); show('walk back', await run({ s: 1 }, 1.5)); 
  await put(140, -128, Math.PI / 2); await run({ w: 1 }, 2.5); show('bend at speed', await run({ w: 1, d: 1 }, 1.2, 0.2));
  await put(140, -128, Math.PI / 2); await run({ w: 1 }, 2.5); show('rear wheel locked in a bend', await run({ space: 1, a: 1 }, 1.4, 0.2)); show('and caught', await run({ w: 1 }, 1, 0.2));
  await put(140, -128, Math.PI / 2); await run({ w: 1 }, 1); show('circle', await run({ a: 1 }, 2, 0.4));
}
