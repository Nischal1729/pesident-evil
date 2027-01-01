/** The screen as the player has it, with the panel, the hint and the prompt: on foot beside it, riding, fallen. */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, run, put, kind }) {
  const files = [], shot = async (n) => files.push(await t.shot(`panel_${n}`, 1));
  await t.evaluate(() => { window.T.cam = null; const { r, p, g, w } = window.R; w.zombies.length = 0; p.pos.set(r.m.x + 1 * Math.cos(r.m.yaw), r.m.y, r.m.z - 1 * Math.sin(r.m.yaw)); g.input.yaw = r.m.yaw + 0.8; g.input.pitch = -0.1; });
  await run({}, 1); await shot('foot');
  await t.evaluate(() => { const { g, r } = window.R; g.input.yaw = Math.PI / 2; g.input.sinceLook = 99; }); await put(146, -128, Math.PI / 2); await run({ w: 1 }, 4); await shot('ride');
  await t.evaluate(() => { window.R.r.fuel = 20; window.R.r.hp = 24; }); await run({ w: 1 }, 1); await shot('low');
  await put(118, -124, Math.PI); await t.evaluate(() => { const { g } = window.R; g.input.yaw = Math.PI; }); await run({ w: 1 }, 3.5); await run({}, 1); await t.evaluate(() => { const { p, r } = window.R; p.pos.set(r.m.x + 0.9 * Math.cos(r.m.yaw), r.m.y, r.m.z - 0.9 * Math.sin(r.m.yaw)); }); await run({}, 0.5); await shot('fallen');
  sheet(files, path.join(t.outDir, `panel_${kind}.jpg`), 2, 960);
}
