/**
 * Round the campus on the keys: gate, entry road, loop road, round the blocks, back road, and the small road into the
 * parking. What comes out: speed along the way, falls and what was hit, places where it stood, wheels against the drawn
 * ground, and how even the ride is (jolts: jumps of the machine's height against the slope it is on).
 *   --route east,straight  --top 25 (m/s)  --trace 1
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
export default async function ({ t, opt, kind }) {
  // --bus 1: the numbers of the college bus on the same machine, to see whether it gets round at all
  if (opt.bus) await t.evaluate(() => { const m = window.R.r.m; m.spec = { ...m.spec, name: 'college bus', top: 18, pull: 3.2, turn: 8.2, half: 2.6, quick: 5, grip: 6, brake: 8, body: { ...m.spec.body, track: 1, wide: 1.25, long: 4.9, hull: [-3.6, -1.2, 1.2, 3.6].flatMap((f) => [[-0.1, f, 1.2], [0.1, f, 1.2]]), back: 2.5 } }; });
  const R = await t.evaluate(async (want, top) => {
    const D = await import('/src/world/drawnFloor.ts'), { terrainY } = await import('/src/world/terrain.ts'), { Pilot, routes } = await import('/tools/test/ride/pilot.ts');
    const { w, r, p, keys, ev } = window.R, out = {}, C = w.collision, one = (v) => +v.toFixed(1);
    w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((s) => s.kind === 'player'));
    for (const [name, pts] of Object.entries(await routes())) {
      if (want && !want.split(',').includes(name)) continue;
      const [a, b] = pts; window.R.put(a[0], a[1], Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), terrainY(a[0], a[1]) + 0.5); ev.length = 0; p.health = 100;
      const o = { m: 0, secs: 0, top: 0, falls: [], off: 0, air: 0, bumps: 0, slip: 0, jolts: [], end: null, trace: [] }, pil = new Pilot(w, r, pts, top); let n = 0, vy = 0;
      while (o.secs < 150 && !pil.there && pil.lost.length < 5) {
        const m = r.m, lost = pil.lost.length; pil.tick(keys);
        if (pil.lost.length > lost) window.R.put(pil.tx, pil.tz, m.yaw, m.y + 1.5);
        const y0 = m.y; window.R.fast(1); n++; o.secs += 1 / 60; o.m += Math.abs(m.v) / 60;
        if (!p.rideId) {
          const e = ev[ev.length - 1] ?? [], s = Math.sin(m.yaw), c = Math.cos(m.yaw), near = C.prisms.filter((q) => q.enabled && q.minX - 1.2 < m.x && q.maxX + 1.2 > m.x && q.minZ - 1.2 < m.z && q.maxZ + 1.2 > m.z && q.base < m.y + 1.2 && q.base + q.height > m.y + 0.3).map((q) => q.tag), cyl = (C.cyls ?? []).filter((q) => Math.hypot(q.x - m.x, q.z - m.z) < q.r + 1.2 && q.base < m.y + 1).map((q) => q.tag + ' r' + q.r);
          o.falls.push(`${one(m.x)},${one(m.y)},${one(m.z)} ${e[1]} ${e[2]} at ${Math.round(Math.hypot(m.ivx, m.ivz) * 3.6)} km/h −${100 - Math.round(p.health)} hp: ${[...new Set([...near, ...cyl])].slice(0, 5).join(' ')}`);
          window.R.put(m.x, m.z, Math.atan2(-(pil.tx - m.x), -(pil.tz - m.z)), m.y + 1); p.health = 100; if (o.falls.length > 12) break; continue;
        }
        const dy = (m.y - y0) * 60; if (Math.abs(dy - vy) > 1.3 && m.air === 0) o.jolts.push([one(m.x), one(m.z), one(dy - vy), Math.round(m.v * 3.6)]); vy = dy;
        o.top = Math.max(o.top, m.v); if (m.air > 0) o.air += 1 / 60; o.slip = Math.max(o.slip, Math.abs(m.slip));
        if (m.air === 0) { const h = D.drawnFloor.sheet(m.x, m.y, m.z); o.off = Math.max(o.off, h); }
        if (n % 60 === 0) o.trace.push([Math.round(m.x), Math.round(m.z), one(m.y), Math.round(m.v * 3.6)]);
      }
      const m = r.m; Object.assign(o, { end: pil.there ? 'there' : 'no', stood: pil.stood, lost: pil.lost, m: Math.round(o.m), secs: one(o.secs), avg: one((o.m / o.secs) * 3.6), top: one(o.top * 3.6), off: +o.off.toFixed(3), air: +o.air.toFixed(2), slip: Math.round(o.slip * 57.3), bumps: ev.filter((e) => e[1] === 'bump').length, hp: Math.round(r.hp), at: [one(m.x), one(m.y), one(m.z)] });
      out[name] = o;
    }
    return out;
  }, opt.route ?? '', Number(opt.top ?? 99));
  for (const [k, o] of Object.entries(R)) {
    const { trace, falls, jolts, ...q } = o; t.log(`${k}: ${JSON.stringify(q)}`); falls.forEach((f) => t.log('    fell ' + f)); if (jolts.length) t.log(`    ${jolts.length} jolts, e.g. ${jolts.slice(0, 8).map((j) => `(${j[0]},${j[1]}) ${j[2]} m/s at ${j[3]}`).join('  ')}`);
    if (opt.trace) t.log('   ' + trace.map((a) => `${a[0]},${a[1]} y${a[2]} ${a[3]}`).join(' | '));
  }
  writeFileSync(path.join(t.outDir, `loop_${kind}.json`), JSON.stringify(R));
}
