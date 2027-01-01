/** The red car of the wave mode, as a player gets it going: first look, the list, petrol from the drum, scrap for the cable, starter, away. Pictures with the screen (--hud 1). */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, run }) {
  const shots = [], say = async (n) => t.log(n.padEnd(14), JSON.stringify(await t.evaluate(() => { const { w, p } = window.R, r = w.rides.list.find((q) => q.kind === 'car'); return { prompt: w.getInteract(p).prompt?.text, need: r.need.join('+'), fuel: Math.round(r.fuel), petrol: w.shared.garage.petrol, scrap: w.shared.scrap ?? p.scrap, list: w.shared.objectives.flatMap((o) => [o.text, ...(o.items ?? []).map((i) => i.text ?? i)]).slice(0, 5), in: p.rideId === r.id, on: r.on, kmh: Math.round(r.m.v * 3.6) }; })));
  const shot = async (n) => { await t.evaluate(() => { window.T.cam = null; window.T.step(2, 0); }); shots.push(await t.shot(`cs_${n}`, 0)); }, e = async (s) => { await run({ e: 1 }, s, 9); await run({ e: 0 }, 0.2, 9); };
  const at = (dx, dz, yaw) => t.evaluate((dx, dz, yaw) => { const { w, p, g } = window.R, m = w.rides.list.find((q) => q.kind === 'car').m; p.pos.set(m.x + dx, m.y, m.z + dz); p.vel.set(0, 0, 0); g.input.yaw = yaw; g.input.pitch = -0.15; }, dx, dz, yaw);
  await t.evaluate(() => { const o = window.R.w.events; o.on('message', (m) => window.R.ev.push(['msg', m.text])); });
  await at(1.25, 0, 1.2); await run({}, 0.6, 9); await say('first look'); await shot('look'); await e(0.8); await run({}, 0.5, 9); await say('looked over'); await shot('list');
  const d = await t.evaluate(() => window.R.w.shared.things.ride_drum?.pos); await t.evaluate((d) => { const { w, p, g } = window.R; p.pos.set(d[0] - 1.1, w.collision.groundAt(d[0] - 1.1, d[2], d[1] + 0.5), d[2]); g.input.yaw = -1.57; }, d); await run({}, 0.5, 9); await say('at the drum'); await e(1.5);
  await at(1.25, 0, 1.2); await run({}, 0.5, 9); await say('with petrol'); await e(2.2); await say('poured in'); await t.evaluate(() => { const { w, p } = window.R; if (w.shared.scrap !== undefined) w.shared.scrap = 6; p.scrap = 6; }); await run({}, 0.3, 9); await e(await t.evaluate(async () => (await import('/src/sim/ride/tuning.ts')).RIDE.repair.hold) + 0.4); await run({}, 0.4, 9); await say('mended'); await shot('ready');
  await t.evaluate(() => { window.R.keys.ep = 1; }); await run({}, 1.7, 9); await say('in it'); await shot('in'); await run({ w: 1 }, 1.3, 9); await say('away'); await shot('away'); sheet(shots, path.join(t.outDir, 'carstart.jpg'), 3, 860);
}
