/** Rides straight on from a place (--from x,z,yaw,v,y) and says what threw it: the knock, and the solids there. */
export default async function ({ t, opt }) {
  for (const s of (opt.from ?? '110,-125.4,1.5708,30,1').split(';')) t.log(s + ' → ' + (await t.evaluate((a) => {
    const R = window.R, { w, r, p, keys } = R, C = w.collision, [x, z, yaw, v, y] = a.split(',').map(Number), out = []; w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((q) => q.kind === 'player'));
    const was = w.rides.throwOff.bind(w.rides); w.rides.throwOff = (q, k, why) => { const m = q.m; out.push(JSON.stringify({ k, why, at: [m.x, m.y, m.z].map((n) => +n.toFixed(2)), iv: [m.ivx, m.ivz].map((n) => +n.toFixed(1)) })); for (const e of [...C.prisms, ...C.cyls]) { const x0 = e.minX ?? e.x - e.r, x1 = e.maxX ?? e.x + e.r, z0 = e.minZ ?? e.z - e.r, z1 = e.maxZ ?? e.z + e.r; if (e.enabled !== false && x0 < m.x + 1.6 && x1 > m.x - 1.6 && z0 < m.z + 1.6 && z1 > m.z - 1.6) out.push(`${e.tag} [${x0.toFixed(2)}…${x1.toFixed(2)}, ${z0.toFixed(2)}…${z1.toFixed(2)}] ${(e.y0 ?? 0).toFixed(2)}…${(e.y1 ?? 0).toFixed(2)}`); } was(q, k, why); };
    R.put(x, z, yaw, y); r.m.vx = -Math.sin(yaw) * v; r.m.vz = -Math.cos(yaw) * v; keys.w = 1; for (let i = 0; i < 240 && p.rideId; i++) R.fast(1); w.rides.throwOff = was; return out.join('\n    ') || 'nothing for 4 s';
  }, s)));
}
