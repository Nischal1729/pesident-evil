/** How one is come by: where the special ones and their parts stand (a picture of each), what the rows answer, and one of them got going by hand with the screen as the player has it (--hud 1). */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, run, opt }) {
  t.log('live', JSON.stringify(await t.evaluate(() => window.R.w.rides.list.map((r) => [r.post?.id, r.kind, +r.m.x.toFixed(1), +r.m.y.toFixed(2), +r.m.z.toFixed(1), r.need.join('+') || 'ready', r.known, Math.round(r.fuel)]))));
  const files = [], at = await t.evaluate(() => { const { w } = window.R; return [...w.rides.list.filter((r) => r.post).map((r) => [r.post.id, r.m.x, r.m.y, r.m.z]), ...Object.values(w.shared.things).filter((q) => q.id.startsWith('ride_')).map((q) => [q.id, ...q.pos])]; });
  for (const [id, x, y, z] of at) {
    const near = id.startsWith('ride_') ? 1.5 : 3.1;
    await t.evaluate((x, y, z, d) => { const { w, p } = window.R, c = w.collision; let b = [d, d]; for (let a = 0; a < 16; a++) { const q = [Math.sin(a * 0.393 + 0.6) * d, Math.cos(a * 0.393 + 0.6) * d]; if (!c.blockedBand(x + q[0], z + q[1], 0.3, y + 0.4, y + 1.8) && !c.blockedBand(x + q[0] / 2, z + q[1] / 2, 0.2, y + 0.7, y + 1.8)) { b = q; break; } }
      p.pos.set(x + b[0] * 2, y, z + b[1] * 2); window.T.cam = [x + b[0], y + 1.25, z + b[1], x, y + 0.45, z, 55]; }, x, y, z, near);
    await t.evaluate(() => window.T.step(4, 0)); files.push(await t.shot(`st_${id}`, 0));
  }
  sheet(files, path.join(t.outDir, 'places.jpg'), 4, 640);
  t.log('rows', JSON.stringify(await t.evaluate(async () => {
    const { PARKED } = await import('/src/world/parked.ts'), g = window.R.w.rides.garage, n = {}, s = g.bag.seed; let same = 0;
    const a = PARKED.map((_, i) => g.why(i)[0]); a.forEach((q) => { n[q] = (n[q] ?? 0) + 1; }); g.bag.seed = s + 1; PARKED.forEach((_, i) => { if (g.why(i)[0] === a[i]) same++; }); g.bag.seed = s;
    return { count: PARKED.length, scooters: PARKED.filter((q) => q.kind === 'scooter').length, answers: n, sameWithOtherSeed: same };
  })));
  // by hand: the fast one, from the first look to the first metre
  const shots = [], say = async (n) => { t.log(n, JSON.stringify(await t.evaluate(() => { const { w, p } = window.R, i = w.getInteract(p); return { prompt: i.prompt?.text, can: i.prompt?.canAfford, bag: w.shared.garage, obj: w.shared.objectives.map((o) => [o.title, ...(o.steps ?? []).map((s) => (s.done ? '[x] ' : '[ ] ') + s.text)]), marks: w.shared.objectives.flatMap((o) => o.markers ?? []).map((m) => m.map(Math.round)) }; }))); };
  const stand = (x, z, y, yaw) => t.evaluate((x, z, y, yaw) => { const { w, p, g } = window.R; window.T.cam = null; p.pos.set(x, w.collision.groundAt(x, z, y), z); p.vel.set(0, 0, 0); g.input.yaw = yaw; g.input.pitch = -0.2; }, x, z, y, yaw);
  const shot = async (n) => { await t.evaluate(() => window.T.step(2, 0)); shots.push(await t.shot(`do_${n}`, 0)); };
  const e = async (secs) => { await run({ e: 1 }, secs, 9); await run({ e: 0 }, 0.1, 9); };
  await t.evaluate(() => { const o = window.R.w.events; o.on('message', (m) => window.R.ev.push(['msg', m.text])); });
  const thing = (id) => t.evaluate((id) => window.R.w.shared.things[id]?.pos, id), ride = await t.evaluate(() => { const r = window.R.w.rides.list.find((q) => q.post?.id === 'w3'); return [r.m.x, r.m.z, r.m.y, r.m.yaw]; });
  const beside = () => stand(ride[0] + 0.95 * Math.cos(ride[3]), ride[1] - 0.95 * Math.sin(ride[3]), ride[2] + 0.5, ride[3] + 1.2);
  await beside(); await run({}, 0.6, 9); await say('first look'); await shot('look');
  await e(0.7); await run({}, 0.7, 9); await say('looked over'); await shot('list');
  let q = await thing('ride_plug'); await stand(q[0] - 1, q[2] - 0.6, q[1] + 0.5, -1.2); await run({}, 0.5, 9); await say('at the plug'); await shot('plug'); await e(0.7);
  q = await thing('ride_drum'); await stand(q[0] - 1.1, q[2], q[1] + 0.5, -1.57); await run({}, 0.5, 9); await say('at the drum'); await shot('drum'); await e(1.4); await e(1.4); await say('two bottles');
  await beside(); await run({}, 0.6, 9); await say('back'); await shot('fit'); await e(1.8); await say('plug in'); await e(2); await run({}, 0.6, 9); await say('petrol in'); await shot('ready');
  await e(0.1); await run({}, 1.5, 9); t.log('riding', await t.evaluate(() => window.R.p.rideId), await t.evaluate(() => window.R.w.rides.of(window.R.p)?.on)); await run({ w: 1 }, 1.6, 9); await shot('ride');
  // a tap rides, holding fills
  await t.evaluate(() => { const { w, p } = window.R, r = w.rides.of(p); r.m.vx = r.m.vz = r.m.v = 0; r.fuel = 50; window.R.keys.ep = 1; }); await run({}, 0.6, 9); await say('half empty'); await e(2); await say('after holding');
  t.log('fuel', await t.evaluate(() => window.R.w.rides.list.find((q) => q.post?.id === 'w3').fuel), 'rider', await t.evaluate(() => window.R.p.rideId));
  // rows
  const row = await t.evaluate(async () => { const { PARKED } = await import('/src/world/parked.ts'), c = window.R.w.collision, out = []; for (const k of PARKED) { if (out.length > 3) break; const x = k.x + 0.95 * Math.cos(k.yaw), z = k.z - 0.95 * Math.sin(k.yaw); if (k.y > 2 && k.y < 4 && !c.blockedBand(x, z, 0.34, k.y + 0.5, k.y + 1.7) && !out.some((o) => Math.hypot(o[0] - x, o[1] - z) < 5)) out.push([x, z, k.y, k.yaw]); } return out; });
  for (const [i, k] of row.entries()) { await stand(k[0], k[1], k[2] + 0.5, k[3] + 1.2); await run({}, 0.3, 9); await say(`row ${i}`); if (!i) await shot('row'); await e(0.7); await run({}, 0.2, 9); await say(`row ${i} tried`); if (!i) await shot('reason'); }
  sheet(shots, path.join(t.outDir, 'do.jpg'), 3, 860);
}
