/**
 * Round the campus on the keys: gate, entry road, loop road, round the blocks, back road, and the small road into the
 * parking. What comes out: speed along the way, falls, places where it stood, wheels against the drawn ground.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
export default async function ({ t, opt, kind }) {
  const R = await t.evaluate(async (want) => {
    const L = await import('/src/world/layout.ts'), D = await import('/src/world/drawnFloor.ts');
    const road = (id) => L.ROADS.find((r) => r.id === id).pts.map((p) => [...p]), rev = (a) => a.slice().reverse();
    const routes = {
      east: [[150, -128], ...road('entry').slice(2), [78, -123], ...road('mrd_loop')],
      link: [...rev(road('b_mrd_link')), [-3, -158], ...rev(road('b_mrd_link_s'))],
      pesrd: road('pes_univ_rd'), back: road('back_road'), scooter: [[140, -128], ...road('scooter_rd'), [133, -112], [131.5, -106]],
    };
    const { w, r, p, keys } = window.R, out = {};
    const hyp = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (const [name, pts] of Object.entries(routes)) {
      if (want && !want.split(',').includes(name)) continue;
      const a = pts[0], b = pts[1];
      window.R.put(a[0], a[1], Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), (await import('/src/world/terrain.ts')).terrainY(a[0], a[1]) + 0.5); window.R.ev.length = 0; p.health = 100;
      const o = { km: 0, secs: 0, top: 0, falls: [], stood: [], lost: [], off: [0, 0], air: 0, bumps: 0, slip: 0, end: null, trace: [] };
      let seg = 0, still = 0, n = 0, back = 0, tries = 0, dodge = 0, near = 99, acc = [0, 0, 0];
      while (o.secs < 150) {
        const m = r.m;
        while (seg < pts.length - 2 && hyp(pts[seg + 1][0] - m.x, pts[seg + 1][1] - m.z) < 3.5) seg++;
        // a point some way ahead on the line
        let q = seg, ax = pts[q][0], az = pts[q][1], dx = pts[q + 1][0] - ax, dz = pts[q + 1][1] - az, l = hyp(dx, dz) || 1, f = Math.max(0, Math.min(1, ((m.x - ax) * dx + (m.z - az) * dz) / (l * l))), left = 2.5 + Math.abs(m.v) * 0.45;
        if (f >= 1 && seg < pts.length - 2) seg++;
        let tx = ax + dx * f, tz = az + dz * f;
        while (left > 0) { const ex = pts[q + 1][0], ez = pts[q + 1][1], e = hyp(ex - tx, ez - tz); if (e >= left || q >= pts.length - 2) { const k = Math.min(1, left / (e || 1)); tx += (ex - tx) * k; tz += (ez - tz) * k; break; } left -= e; tx = ex; tz = ez; q++; }
        const err = wrap(Math.atan2(-(tx - m.x), -(tz - m.z)) - m.yaw), slow = Math.abs(err) > 0.5 ? 4 : Math.abs(err) > 0.25 ? 7 : 99;
        // like somebody with eyes: the way nearest to the wanted one that is free for the next second
        let go = err; const reach = 1.6 + Math.abs(m.v) * 0.9;
        const free = (q) => { const y = m.yaw + q; for (let d = 0.9; d < reach; d += 0.5) { const x = m.x - Math.sin(y) * d, z = m.z - Math.cos(y) * d; if (w.collision.blockedBand(x, z, 0.5, m.y + 0.35, m.y + 1.4)) return d; } return 99; };
        if (n % 4 === 0) { let best = -1; for (const o2 of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1]) { const fr = free(err + o2); if (fr > best + 0.6) { best = fr; dodge = o2; if (fr > 90) break; } } near = best; }
        go = wrap(err + dodge);
        const s = Math.max(-1, Math.min(1, -go * 3)), cap = Math.min(slow, near < 90 ? Math.max(1.5, near * 0.9) : 99); const on = Math.abs(s) > 0.15 && (Math.abs(s) > 0.8 || (n % 6) / 6 < Math.abs(s));
        keys.a = on && s < 0 ? 1 : 0; keys.d = on && s > 0 ? 1 : 0; keys.w = m.v < cap ? 1 : 0; keys.s = m.v > cap + 1.5 ? 1 : 0;
        if (back > 0) { back--; keys.w = 0; keys.s = 1; keys.a = s > 0 ? 1 : 0; keys.d = s > 0 ? 0 : 1; }
        else if (Math.abs(m.v) < 0.35 && o.secs > 2) { if (++still > 50) { still = 0; back = 130; tries++; if (tries === 1) o.stood.push([+m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1)]); if (tries > 4) { o.lost.push([+m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1)]); tries = 0; back = 0; window.R.put(tx, tz, Math.atan2(-(tx - m.x), -(tz - m.z)), m.y + 1.5); if (o.lost.length > 4) break; } } }
        else { still = 0; if (Math.abs(m.v) > 3) tries = 0; }
        window.R.fast(1); n++; o.secs += 1 / 60; o.km += Math.abs(m.v) / 60;
        if (!p.rideId) { o.falls.push([+m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1), ...(window.R.ev[window.R.ev.length - 1] ?? [])]); window.R.put(m.x, m.z, Math.atan2(-(tx - m.x), -(tz - m.z)), m.y + 1); p.health = 100; if (o.falls.length > 12) break; continue; }
        o.top = Math.max(o.top, m.v); if (m.air > 0) o.air += 1 / 60; o.slip = Math.max(o.slip, Math.abs(m.slip));
        if (m.air === 0) { const h = D.drawnFloor.sheet(m.x, m.y, m.z), d = h > 0 ? h : 0; acc[0] = Math.min(acc[0], d); acc[1] = Math.max(acc[1], d); if (Math.abs(d) > 0.04) acc[2]++; }
        if (n % 60 === 0) o.trace.push([+m.x.toFixed(0), +m.z.toFixed(0), +m.y.toFixed(1), Math.round(m.v * 3.6)]);
        if (hyp(pts[pts.length - 1][0] - m.x, pts[pts.length - 1][1] - m.z) < 4) { o.end = 'there'; break; }
      }
      o.off = acc.map((v) => +v.toFixed(3)); o.bumps = window.R.ev.filter((e) => e[1] === 'bump').length; o.hp = Math.round(r.hp);
      o.avg = +((o.km / o.secs) * 3.6).toFixed(1); o.top = +(o.top * 3.6).toFixed(1); o.slip = Math.round(o.slip * 57.3); o.km = Math.round(o.km); o.secs = +o.secs.toFixed(1); o.air = +o.air.toFixed(2); o.at = [+r.m.x.toFixed(1), +r.m.y.toFixed(1), +r.m.z.toFixed(1)];
      out[name] = o;
    }
    return out;
  }, opt.route ?? '');
  for (const [k, o] of Object.entries(R)) { const { trace, ...q } = o; t.log(`${k}: ${JSON.stringify(q)}`); if (opt.trace) t.log('   ' + trace.map((a) => `${a[0]},${a[1]} y${a[2]} ${a[3]}`).join(' | ')); }
  writeFileSync(path.join(t.outDir, `loop_${kind}.json`), JSON.stringify(R));
}
