/** Is there room for a machine, and what does it look like there? --at "x,z[,y];x,z…" ; prints the floor, the free spot, parked ones near by; a picture of each. */
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, opt }) {
  const files = [];
  for (const s of opt.at.split(';')) {
    const [x, z, y] = s.split(',').map(Number);
    t.log(s, JSON.stringify(await t.evaluate((x, z, y) => {
      const { w } = window.R, c = w.collision, h = y ?? 99, g = c.groundAt(x, z, h), p = w.rides.room(x, z, Number.isFinite(y) ? y : g);
      const q = p ?? [x, g, z]; window.T.cam = [q[0] + 4.2, q[1] + 2.6, q[2] + 4.2, q[0], q[1] + 0.5, q[2], 62];
      const n = window.R.g.nav ? 0 : w.nav.isBlocked(q[0], q[2], q[1]);
      if (window.R.mk === undefined) window.R.mk = w.rides.list[0];
      const m = window.R.mk.m; m.place(q[0], q[1], q[2], 0.6);
      return { ground: +g.toFixed(2), spot: p?.map((v) => +v.toFixed(2)), nav: n, parked: w.rides.near?.(q[0], q[2], 8)?.length };
    }, x, z, Number.isFinite(y) ? y : undefined)));
    await t.evaluate(() => window.T.step(3, 0)); files.push(await t.shot(`at_${s.replace(/[^0-9-]+/g, '_')}`, 0));
  }
  sheet(files, path.join(t.outDir, 'places.jpg'), 4, 640);
}
