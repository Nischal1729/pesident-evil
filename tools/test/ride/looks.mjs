/** Pictures of the rider: getting on, standing, riding, leaning, from the side, front and behind. */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, run, put, opt, kind }) {
  const files = [], around = async (name, a, d = 2.6, h = 1.15, fov = 50) => {
    await t.evaluate((a, d, h, fov) => { const m = window.R.r.m, y = m.yaw + a; window.T.cam = [m.x - Math.sin(y) * d, m.y + h, m.z - Math.cos(y) * d, m.x, m.y + 0.8, m.z, fov]; }, a, d, h, fov);
    await t.evaluate(() => window.T.step(2, 0)); files.push(await t.shot(`look_${name}`, 0));
  };
  await t.evaluate(() => { const { r, p } = window.R; p.pos.set(r.m.x + 0.75 * Math.cos(r.m.yaw), r.m.y, r.m.z - 0.75 * Math.sin(r.m.yaw)); });
  await run({}, 0.5); await around('parked', 1.2, 3.4);
  await t.evaluate(() => { window.R.keys.ep = 1; }); for (const [n, s] of [['on1', 0.15], ['on2', 0.15], ['on3', 0.3]]) { await run({}, s, s); await around(n, 0.9, 3); }
  await put(140, -128, Math.PI / 2); await run({}, 1);
  await around('side', Math.PI / 2); await around('plate', Math.PI, 1.6, 0.9); await around('other', -Math.PI / 2); await around('front', 0.15); await around('back', Math.PI - 0.2);
  await run({ w: 1 }, 1.6); await around('go_side', Math.PI / 2); await around('go_34', 0.7); await around('hand', 0.95, 1.1, 1.35, 45);
  await run({ w: 1, a: 1 }, 0.7); await around('left_front', 0.1); await around('left_back', Math.PI, 1.8, 0.9); await around('left_side', -1.4);
  await t.evaluate(() => { window.R.g.input.yaw = window.R.r.m.yaw + 0.9; window.R.g.input.sinceLook = 0; window.R.keys.fire = 1; }); await run({ w: 1 }, 0.4); await around('shoot', 0.5); await around('shoot2', -1.2);
  await t.evaluate(() => { window.R.keys.fire = undefined; window.T.cam = null; });
  sheet(files, path.join(t.outDir, `looks_${kind}.jpg`), 4, 640);
}
