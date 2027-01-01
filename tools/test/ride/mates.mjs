/** Companions: who gets on behind, what the others do when somebody rides off, and that they are all there again in the end. */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, run, film }) {
  const say = (n) => t.evaluate((n) => { const { w, p } = window.R; const a = w.survivors.filter((s) => s.kind === 'npc').map((s) => `${s.name.split(' ')[0]} ${Math.hypot(s.pos.x - p.pos.x, s.pos.z - p.pos.z).toFixed(0)} m${s.rideId ? ' BEHIND' : ''}${s.downed ? ' down' : ''}`); return `${n} t ${w.time.toFixed(1)} at ${p.pos.x.toFixed(0)},${p.pos.z.toFixed(0)} ${(Math.hypot(p.vel.x, p.vel.z) * 3.6).toFixed(0)} km/h: ${a.join(', ')}`; }, n).then((s) => t.log(s));
  await t.evaluate(() => { const { w, p, r } = window.R; p.pos.set(r.m.x + 1, r.m.y, r.m.z + 1); w.survivors.filter((s) => s.kind === 'npc').forEach((s, i) => { s.pos.set(r.m.x - 2 + i * 2, r.m.y, r.m.z + 3); s.vel.set(0, 0, 0); }); window.R.g.input.yaw = r.m.yaw; });
  await t.evaluate(() => { const o = window.R.w.events; window.shots = 0; o.on('shot', (e) => { const s = window.R.w.survivors.find((q) => q.id === e.shooterId); if (s?.rideId && s.kind === 'npc') window.shots++; }); window.jump = []; });
  await t.evaluate(() => window.R.on()); await say('on'); for (let i = 0; i < 4; i++) { await run({}, 0.5, 9); await say(`wait ${i}`); }
  // some company on the road, so that there is something to shoot at
  await t.evaluate(() => { const { w, r } = window.R; window.T.cam = null; for (let i = 0; i < 5; i++) { const z = w.spawnAt('walker', r.m.x - 16 - i * 4, r.m.y, r.m.z + (i % 2 ? 3 : -3)); z.dormant = false; } });
  await t.evaluate(() => { const { g, r } = window.R; window.T.cam = null; window.side = () => { const m = r.m; window.T.cam = [m.x + Math.cos(m.yaw) * 2.6 - Math.sin(m.yaw) * 1.6, m.y + 1.4, m.z - Math.sin(m.yaw) * 2.6 - Math.cos(m.yaw) * 1.6, m.x, m.y + 0.9, m.z, 55]; }; window.side(); });
  const files = []; for (let i = 0; i < 8; i++) { await run({ w: i < 5 ? 0.6 : 0, s: i < 5 ? 0 : 0.5 }, 0.4, 9); await t.evaluate(() => { window.side(); window.T.step(1, 0); }); files.push(await t.shot(`mate_${i}`, 0)); }
  sheet(files, path.join(t.outDir, 'mates.jpg'), 4, 640); t.log('shots from the back seat', await t.evaluate(() => window.shots)); await say('after the fight');
  // far away: put the machine at the other end, look how they come (jumps are counted)
  await t.evaluate(() => { const { w, r } = window.R; w.zombies.length = 0; window.seq = w.survivors.map((s) => s.teleportSeq); });
  for (const [x, z] of [[90, -170], [-60, -190]]) {
    await t.evaluate((x, z) => { const { w, r, p } = window.R, y = w.collision.groundAt(x, z, 20); r.m.place(x, y, z, 1.5); w.rides.seat(r); window.T.cam = null; }, x, z);
    for (let i = 0; i < 7; i++) { await run({}, i < 2 ? 2 : 5, 99); await say(`stands at ${x},${z}`); }
    t.log('jumps', await t.evaluate(() => window.R.w.survivors.map((s, i) => s.teleportSeq - window.seq[i]).join(' ')));
  }
  await t.evaluate(() => { window.R.w.toggleNpcMode(); }); await run({}, 0.5, 9); await say('C: alone'); await t.evaluate(() => { window.R.w.toggleNpcMode(); }); await run({}, 2, 9); await say('C again');
  await t.evaluate(() => { window.R.keys.ep = 1; }); await run({}, 0.5, 9); await say('off');
  // a fall with somebody behind
  await t.evaluate(() => { const { w, r, p } = window.R; w.rides.mount(p, r, 0); p.anim.mount.on = 1; }); await run({}, 2, 9); await say('on again');
  await t.evaluate(() => { const { w, r } = window.R; r.m.vx = -Math.sin(r.m.yaw) * 12; r.m.vz = -Math.cos(r.m.yaw) * 12; r.m.v = 12; w.rides.throwOff(r, { kind: 'slip', v: 9, nx: 0, nz: 0 }); });
  for (let i = 0; i < 3; i++) { await run({}, 0.8, 9); await say(`fall ${i}`); } t.log('health', await t.evaluate(() => window.R.w.survivors.map((s) => `${s.name} ${Math.round(s.health)} tumble ${s.tumbleT.toFixed(2)}`).join(', ')));
}
