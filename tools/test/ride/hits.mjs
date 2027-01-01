/** What it runs into: every ramp of the campus up and down, flights of steps, kerbs, walls slowly, the infected, a crowd, and on and off it. */
export default async function ({ t, run, show, put, film, opt }) {
  const js = (f, ...a) => t.evaluate(f, ...a);
  await js(() => { const w = window.R.w; w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((s) => s.kind === 'player')); });
  if (opt.at) { // --at x,z,yaw[,y]: one place, looked at closely
    const [x, z, yaw, y] = opt.at.split(',').map(Number);
    t.log(JSON.stringify(await js((x, z, yaw, y) => { const { r, p, keys, w } = window.R; window.R.put(x, z, yaw, y); const o = []; for (let i = 0; i < 480; i++) { keys.w = r.m.v < 3 ? 1 : 0; window.R.fast(1); if (i % 20 === 0) o.push([+r.m.x.toFixed(2), +r.m.y.toFixed(2), +r.m.z.toFixed(2), +r.m.v.toFixed(2), +(r.m.pitch * 57).toFixed(0), +r.m.wedged.toFixed(1), +r.m.bump.toFixed(1), +r.m.yaw.toFixed(2), w.collision.blockedBand(r.m.x - Math.sin(r.m.yaw) * 0.55, r.m.z - Math.cos(r.m.yaw) * 0.55, 0.3, r.m.y + 0.3, r.m.y + 1.6) ? 1 : 0]); if (!p.rideId) break; } return o; }, x, z, yaw, y ?? 99)));
    return;
  }
  // ---- ramps and steps
  const rows = await js(() => {
    const { w, r, p, keys, ev } = window.R, C = w.collision, out = [], hy = Math.hypot;
    for (const q of C.ramps) {
      const tag = C.prisms[q.prism].tag, stair = tag.endsWith('stair') || tag.endsWith('steps');
      const lo = q.y0 < q.y1 ? q.from : q.to, hi = q.y0 < q.y1 ? q.to : q.from, y0 = Math.min(q.y0, q.y1), y1 = Math.max(q.y0, q.y1), dx = hi[0] - lo[0], dz = hi[1] - lo[1], l = hy(dx, dz);
      if (y1 - y0 < 0.3) continue;
      const ux = dx / l, uz = dz / l; let wid = 0; { const a = q.poly.map((v) => v[0] * -uz + v[1] * ux); wid = Math.max(...a) - Math.min(...a); }
      if (wid < 1.1) continue;
      const res = [];
      for (const up of [1, 0]) {
        const s = up ? lo : hi, d = up ? 1 : -1, sx = s[0] - ux * d * 2.2, sz = s[1] - uz * d * 2.2, y = up ? y0 : y1;
        const g = C.groundAt(sx, sz, y + 0.5); if (Math.abs(g - y) > 0.6 || C.blockedBand(sx, sz, 0.35, g + 0.4, g + 1.6)) { res.push('no room'); continue; }
        window.R.put(sx, sz, Math.atan2(-ux * d, -uz * d), g + 0.3); p.health = 100; ev.length = 0;
        keys.w = 1; keys.s = keys.a = keys.d = keys.space = 0; let n = 0, top = 0;
        const e = up ? hi : lo; while (n < 900 && p.rideId && (e[0] - r.m.x) * ux * d + (e[1] - r.m.z) * uz * d > 0) { keys.w = r.m.v < (stair ? 3 : 6) ? 1 : 0; window.R.fast(1); n++; top = Math.max(top, r.m.v); }
        keys.w = 0;
        res.push(p.rideId ? (n >= 900 ? `STOPS after ${hy(r.m.x - s[0], r.m.z - s[1]).toFixed(1)} of ${l.toFixed(1)} m at y ${r.m.y.toFixed(2)}` : `ok ${(n / 60).toFixed(1)} s ${(top * 3.6).toFixed(0)} km/h`) : `FALLS ${ev.map((v) => v.slice(1)).join(' ')}`);
      }
      out.push(`${tag} (${lo.map((v) => v.toFixed(1))}>${hi.map((v) => v.toFixed(1))}) ${y0.toFixed(1)}→${y1.toFixed(1)} ${(Math.atan((y1 - y0) / l) * 57.3).toFixed(0)}° w ${wid.toFixed(1)}: up ${res[0]} | down ${res[1]}`);
    }
    return out;
  });
  const st = rows.filter((v) => /stair|steps/.test(v.split(' ')[0])), ra = rows.filter((v) => !st.includes(v));
  t.log('RAMPS'); ra.forEach((v) => t.log('  ' + v));
  t.log(`STEPS ${st.length}: up ${st.filter((v) => /up ok/.test(v)).length} ok (should be none), ${st.filter((v) => /up STOPS/.test(v)).length} stop, ${st.filter((v) => /up FALLS/.test(v)).length} fall, down ${st.filter((v) => /down ok/.test(v)).length} ok, ${st.filter((v) => /down FALLS/.test(v)).length} fall, ${st.filter((v) => /down STOPS/.test(v)).length} stop`);
  st.filter((v) => /up ok|down STOPS|down FALLS/.test(v)).slice(0, 14).forEach((v) => t.log('  ' + v));
  // ---- the infected
  const mob = (list) => js((list) => { const { w, r, p } = window.R; w.zombies.length = 0; p.health = 100; for (const [type, f, a] of list) { const s = Math.sin(r.m.yaw), c = Math.cos(r.m.yaw); const z = w.spawnAt(type, r.m.x - s * f + c * a, r.m.y, r.m.z - c * f - s * a); z.alerted = true; } }, list);
  const mark = async () => { const e = await js(() => { const a = window.R.ev.slice(); window.R.ev.length = 0; const { w, p, r } = window.R; return { ev: a.map((q) => q.slice(1).join(' ')), hp: Math.round(p.health), bike: Math.round(r.hp), rides: !!p.rideId, z: w.zombies.map((z) => `${z.type} ${z.alive ? Math.round(z.health) : 'dead'}`) }; }); t.log('   ', JSON.stringify(e)); };
  for (const [type, secs] of [['walker', 3], ['walker', 1.4], ['runner', 3], ['riot', 1.6], ['brute', 1.4], ['brute', 3]]) {
    await put(140, -128, Math.PI / 2); await run({ w: 1 }, secs); await mob([[type, 7, 0]]); await mark();
    show(`into a ${type}`, await run({ w: 1 }, 1.5, 0.5)); await mark();
  }
  await put(140, -128, Math.PI / 2); await run({ w: 1 }, 1.5); await mob([...Array(10)].map((_, i) => ['walker', 9 + (i % 5) * 1.1, ((i * 7) % 5) - 2])); show('into a crowd of ten', await run({ w: 1 }, 4, 0.5)); await mark();
  await put(140, -128, Math.PI / 2); await mob([...Array(5)].map((_, i) => ['walker', 3 + i * 0.5, i - 2])); show('standing, five come', await run({}, 6, 1)); await mark();
  await js(() => { window.R.w.zombies.length = 0; });
}
