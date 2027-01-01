/** Two-wheelers in the campaign: what stands where in each chapter, what is carried into the next, and that nobody is left on one where there are none. */
import path from 'node:path';
import { sheet } from './ride/sheet.mjs';
export const options = { size: '1280x720', quality: 'medium' };
export default async (t) => {
  const files = [];
  const look = () => t.evaluate(() => { const w = game.world, o = w.shared.things; return { chapter: w.shared.chapter, rides: w.rides.list.map((r) => [r.post?.id, r.kind, r.need.join('+') || 'ready', r.known, Math.round(r.fuel), +(r.m.cap * 3.6).toFixed(0), +r.m.x.toFixed(0), +r.m.z.toFixed(0), r.seats[0]]), things: Object.keys(o).filter((k) => k.startsWith('ride_')), goals: w.shared.objectives.map((q) => q.title), rider: w.player.rideId, flags: Object.entries(game.campaign.ctx.flags).filter(([k]) => k.startsWith('ride')) }; });
  await t.start({ tod: 0.2, hud: true, game: { mode: 'campaign', chapter: 0 } });
  const again = (i) => t.evaluate(async (i) => { await game.startGame({ mode: 'campaign', chapter: i }); game.world.timeOfDay = 0.4; }, i);
  for (const i of [0, 1, 2, 3, 4]) { if (i) await again(i); await t.step(5); t.log(`start ${i + 1}`, JSON.stringify(await look())); }
  await again(1); await t.step(5);
  for (const id of ['ride_key', 'ride_drum']) {
    await t.evaluate((id) => { const w = game.world; w.shared.scene = null; const q = w.shared.things[id].pos, c = w.collision; let b = [1.1, 1.1]; for (let a = 0; a < 16; a++) { const d = [Math.sin(a * 0.393) * 1.3, Math.cos(a * 0.393) * 1.3]; if (!c.blockedBand(q[0] + d[0], q[2] + d[1], 0.25, q[1] + 0.4, q[1] + 1.5)) { b = d; break; } } w.player.pos.set(q[0] + b[0], q[1], q[2] + b[1]); T.cam = [q[0] + b[0], q[1] + 0.85, q[2] + b[1], q[0], q[1] + 0.2, q[2], 42]; }, id);
    await t.evaluate(() => T.step(3, 0)); files.push(await t.shot(`story_${id}`, 0));
  }
  t.log('going', JSON.stringify(await t.evaluate(() => { const w = game.world, R = w.rides, p = w.player, r = R.list[0], g = R.garage, say = []; w.events.on('message', (m) => say.push(m.text)); const use = () => { const o = R.offer(p); say.push(`> ${o?.text}`); if (o && o.act !== 'none') R.use(p, o); };
    p.pos.set(r.m.x + 0.8 * Math.cos(r.m.yaw), r.m.y, r.m.z - 0.8 * Math.sin(r.m.yaw)); use(); use(); for (const id of ['ride_key', 'ride_drum']) { const q = w.shared.things[id]; w.useThing(p, q); } use(); use(); use(); return say; })));
  await t.evaluate(() => T.step(30)); t.log('on it', JSON.stringify(await look()));
  // into the next chapters without a break, still in the saddle
  for (const i of [2, 3]) { await t.evaluate((i) => { game.campaign.enter(i, false); game.world.shared.scene = null; T.step(20); }, i); t.log(`on to ${i + 1}`, JSON.stringify(await look())); }
  await t.evaluate(() => { const f = { ...game.campaign.ctx.flags }; window.F = f; }); t.log('flags', JSON.stringify(await t.evaluate(() => window.F)));
  sheet(files, path.join(t.outDir, 'story.jpg'), 2, 960);
};
