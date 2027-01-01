/** The parts close up, in daylight. */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t }) {
  const files = [];
  await t.evaluate(() => { const w = window.R.w, y = w.collision.groundAt(128, -126, 9); window.R.p.pos.set(122, y, -132); for (const q of w.survivors) if (q.kind === 'npc') q.pos.set(100, 0, -60); ['petrol_drum', 'plug_box', 'helmet_key'].forEach((prop, i) => w.addThing({ id: `t${i}`, prop, pos: [127 + i * 1.5, y, -126], yaw: 0 })); window.Y = y; window.R.r.m.place(140, y, -126, 0); });
  for (const [i, d, h, l, f] of [[0, 1.5, 1.35, 0.55, 48], [0, 1.0, 1.5, 0.9, 48], [1, 0.5, 0.45, 0.06, 45], [1, 0.3, 0.32, 0.03, 45], [2, 0.5, 0.32, 0.12, 40], [2, 0.24, 0.16, 0.08, 40]]) {
    await t.evaluate((i, d, h, l, f) => { const x = 127 + i * 1.5; window.T.cam = [x + d * 0.5, window.Y + h, -126 + d * 0.87, x, window.Y + l, -126, f]; window.T.step(4, 0); }, i, d, h, l, f);
    files.push(await t.shot(`th_${files.length}`, 0));
  }
  sheet(files, path.join(t.outDir, 'things.jpg'), 3, 860);
  t.log('triangles', JSON.stringify(await t.evaluate(async () => { const { rideThing } = await import('/src/world/rideThings.ts'); return ['petrol_drum', 'plug_box', 'helmet_key'].map((k) => { let n = 0; rideThing(k).traverse((o) => { if (o.geometry) n += o.geometry.index.count / 3; }); return [k, n]; }); })));
}
