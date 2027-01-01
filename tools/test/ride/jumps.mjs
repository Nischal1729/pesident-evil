/** Over the tops of slopes and off kerbs at several speeds: how long it flies, how high, how hard it comes down; and a film. */
export default async function ({ t, opt, film }) {
  const rows = await t.evaluate(() => {
    const { w, r, p, keys, ev } = window.R, out = [], C = w.collision;
    const spots = { 'down the entry road': [138, -128, Math.PI / 2, 60, 99], 'front ramp up': [106, -134.1, Math.PI / 2, 32, 4], 'up the dip': [34, -116.6, Math.PI / 2 - 0.13, 40, 1], 'front ramp down': [70, -134.1, -Math.PI / 2, 45, 7], 'kerb at 45 deg': [120, -127, Math.PI / 2 + 0.7, 14, 99] };
    for (const [name, [x, z, yaw, len, y]] of Object.entries(spots)) for (const v of [8, 14, 20, 25, 32]) {
      window.R.put(x, z, yaw, y); p.health = 100; ev.length = 0; r.m.vx = -Math.sin(yaw) * v; r.m.vz = -Math.cos(yaw) * v; keys.w = 1;
      let air = 0, best = 0, high = 0, n = 0, land = 0, dist = 0, x0 = 0, z0 = 0, pit = 0;
      while (n++ < 400 && p.rideId && Math.hypot(r.m.x - x, r.m.z - z) < len) { keys.w = r.m.v < v ? 1 : 0; keys.s = r.m.v > v + 1 ? 1 : 0; if (!r.m.air) { x0 = r.m.x; z0 = r.m.z; } window.R.fast(1); if (r.m.air > 0) { air = Math.max(air, r.m.air); dist = Math.max(dist, Math.hypot(r.m.x - x0, r.m.z - z0)); high = Math.max(high, r.m.y - C.groundAt(r.m.x, r.m.z, r.m.y + 0.1)); pit = Math.max(pit, Math.abs(r.m.pitch)); } land = Math.max(land, r.m.thump); }
      keys.w = keys.s = 0; out.push(`${name} ${(v * 3.6).toFixed(0)} km/h: air ${air.toFixed(2)} s, ${dist.toFixed(1)} m, ${high.toFixed(2)} m high, lands at ${land.toFixed(1)} m/s, pitch ${(pit * 57.3).toFixed(0)}° ${p.rideId ? '' : 'FELL ' + ev.map((e) => e.slice(1)).join(' ') + ` at ${r.m.x.toFixed(1)},${r.m.y.toFixed(1)},${r.m.z.toFixed(1)}`}`);
    }
    return out;
  });
  rows.forEach((r) => t.log(r));
  if (!opt.film) return;
  for (const [n, x, z, yaw, y, v] of [['crest', 134, -128, Math.PI / 2, 99, 24], ['ramp', 106, -134.1, Math.PI / 2, 4, 18], ['down', 72, -134.1, -Math.PI / 2, 7, 20]]) {
    await t.evaluate((x, z, yaw, y, v) => { const { g, r } = window.R; window.R.put(x, z, yaw, y); g.input.yaw = yaw; g.input.pitch = -0.1; g.input.sinceLook = 99; window.T.step(30); window.R.put(x, z, yaw, y); r.m.vx = -Math.sin(yaw) * v; r.m.vz = -Math.cos(yaw) * v; }, x, z, yaw, y, v);
    await film('jump_' + n, { w: 1 }, 1.8, 0.1);
  }
}
