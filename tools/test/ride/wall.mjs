/** Into a long wall at several speeds and angles: when it scrapes along, when it throws the rider off. Wall: the long side of the ground-floor blocks. */
export default async function ({ t }) {
  const rows = await t.evaluate(() => {
    const { w, r, p, keys } = window.R, C = w.collision, out = [];
    // a long straight wall with flat ground before it: looked for, so that it stays true when the campus changes
    let best = null; for (const q of C.prisms) { if (!q.enabled || q.height < 2.5 || q.tag === 'terrain' || q.ramp) continue; for (let i = 0; i < q.n; i++) { const ax = q.pts[i * 2], az = q.pts[i * 2 + 1], j = (i + 1) % q.n, bx = q.pts[j * 2], bz = q.pts[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < 26 || Math.abs(ax) > 140 || Math.abs(az) > 200) continue; const ux = (bx - ax) / L, uz = (bz - az) / L; for (const sg of [1, -1]) { const nx = -uz * sg, nz = ux * sg; let ok = true, y = C.groundAt(ax + ux * 3 + nx, az + uz * 3 + nz, q.base + 1); for (let d = 2; ok && d < 25; d += 0.7) for (const o of [0.55, 2, 3.5, 5]) { const x = ax + ux * d + nx * o, z = az + uz * d + nz * o, g = C.groundAt(x, z, y + 1); if (Math.abs(g - y) > 0.4 || C.blockedBand(x, z, 0.25, g + 0.35, g + 1.4)) { ok = false; break; } } if (ok && (!best || L > best.L)) best = { L, ax, az, ux, uz, nx, nz, y, tag: q.tag }; } } }
    if (!best) return ['no wall found'];
    out.push(`wall ${best.tag} from ${best.ax.toFixed(1)},${best.az.toFixed(1)} along ${best.ux.toFixed(2)},${best.uz.toFixed(2)}, ${best.L.toFixed(0)} m, floor ${best.y.toFixed(2)}`);
    for (const deg of [5, 10, 20, 30, 45, 90]) for (const v of [5, 10, 16, 25, 33]) {
      const a = deg * Math.PI / 180, dx = best.ux * Math.cos(a) - best.nx * Math.sin(a), dz = best.uz * Math.cos(a) - best.nz * Math.sin(a), yaw = Math.atan2(-dx, -dz), back = 1.5, x = best.ax + best.ux * 6 + best.nx * (0.4 + Math.sin(a) * back), z = best.az + best.uz * 6 + best.nz * (0.4 + Math.sin(a) * back);
      window.R.put(x, z, yaw, best.y + 1); p.health = 100; r.m.vx = dx * v; r.m.vz = dz * v; Object.assign(keys, { w: 1, s: 0, a: 0, d: 0, space: 0 }); let low = 99; for (let i = 0; i < 40 && p.rideId; i++) { r.m.cap = Math.max(v, 1); window.R.fast(1); low = Math.min(low, r.m.speed); } r.m.cap = 99;
      out.push(`${deg}° at ${(v * 3.6).toFixed(0)} km/h: ${p.rideId ? `on, ${(low * 3.6).toFixed(0)} km/h left, turned ${(Math.abs(Math.atan2(Math.sin(r.m.yaw - yaw), Math.cos(r.m.yaw - yaw))) * 57.3).toFixed(0)}°` : `thrown off, −${100 - Math.round(p.health)} hp`}`);
      if (!p.rideId) for (let i = 0; i < 100; i++) window.R.fast(1);
    }
    return out;
  });
  rows.forEach((r) => t.log(r));
}
