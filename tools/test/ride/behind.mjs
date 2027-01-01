/** The one behind: gun at rest, and shooting ahead, half ahead, to the side and back. Looked at from the right, from the front and from above. */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, put, run }) {
  await put(118, -125.4, Math.PI / 2);
  await t.evaluate(() => { const { w, r } = window.R; const n = w.survivors.find((s) => s.kind === 'npc'); for (const s of w.survivors) if (s.kind === 'npc' && s !== n) s.pos.set(150, s.pos.y, -128); w.rides.mount(n, r, 1); window.N = n; window.T.step(60); });
  const files = [], m = await t.evaluate(() => ({ x: window.R.r.m.x, y: window.R.r.m.y, z: window.R.r.m.z }));
  for (const a of [null, 0, 0.45, -0.45, 1.1, -1.3, 2.6]) {
    await t.evaluate((a) => { const { w, r } = window.R; w.zombies.length = 0; if (a === null) return; const yaw = r.m.yaw + a, z = w.spawnAt('walker', r.m.x - Math.sin(yaw) * 11, r.m.y, r.m.z - Math.cos(yaw) * 11); z.hp = z.maxHp = 1e6; z.stunT = 999; z.health = 1e6; }, a);
    for (const [k, c] of Object.entries({ right: [0, 1.5, -2.6], front: [-2.6, 1.7, -0.9], top: [0.6, 3.6, 0.4] })) {
      await t.evaluate((q) => { window.T.cam = [...q, 45]; }, [m.x + c[0], m.y + c[1], m.z + c[2], m.x + 0.2, m.y + 1.1, m.z]);
      await run({}, 0.7, 9); await t.evaluate(() => window.T.step(1, 0)); files.push(await t.shot(`behind_${a ?? 'rest'}_${k}`, 0));
    }
  }
  sheet(files, path.join(t.outDir, 'behind.jpg'), 3, 480);
}
