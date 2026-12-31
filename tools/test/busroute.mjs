/**
 * The bus route's ground, sampled every 20 cm: no step above 5 cm and no slope above about 1 in 8 under the bus or beside
 * it, nothing solid under the bus, and at least one side with nothing solid within 3 m of the centre line.
 */
export default async (t) => {
  await t.start({ hud: false, game: { mode: 'endless' } });
  const out = await t.evaluate(async () => {
    const w = game.world, C = w.collision, b = w.bus, bad = [], prof = [];
    for (const g of w.gates) for (const id of g.prismIds ?? []) C.setPrismEnabled(id, false);
    const isGate = (tag) => !tag.startsWith('gate:');
    const who = (x, z, y0, y1) => { for (const P of C.prisms) { if (!P.enabled || P.tag.startsWith('gate:') || P.base > y1 || P.base + P.height < y0) continue; if (x < P.minX - 0.3 || x > P.maxX + 0.3 || z < P.minZ - 0.3 || z > P.maxZ + 0.3) continue; if (C.blockedBand(x, z, 0.3, y0, y1, (tg) => tg === P.tag)) return `${P.tag || '-'}[${P.minX.toFixed(1)}..${P.maxX.toFixed(1)}, ${P.minZ.toFixed(1)}..${P.maxZ.toFixed(1)}]`; } for (const c of C.cyls) if (Math.hypot(c.x - x, c.z - z) < c.r + 0.3 && c.enabled && c.base < y1 && c.base + c.height > y0) return `${c.tag || 'cyl'}(${c.x.toFixed(1)},${c.z.toFixed(1)} r${c.r.toFixed(2)})`; return '?'; };
    const lanes = [-2.6, -2.1, -1.3, 0, 1.3, 2.1, 2.6], last = lanes.map(() => []);
    for (let s = 0; s < b.length; s += 0.2) {
      const p = b.at(s), q = b.at(Math.min(b.length, s + 0.3)), r = b.at(Math.max(0, s - 0.3)), dx = q[0] - r[0], dz = q[1] - r[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      const yc = C.groundAt(p[0], p[1], 5); let body = null; const side = { L: null, R: null };
      lanes.forEach((o, i) => {
        const x = p[0] + nx * o, z = p[1] + nz * o, y = C.groundAt(x, z, yc + 0.7), h = last[i];
        const hit = C.blockedBand(x, z, 0.3, y + 0.35, y + 1.7, isGate) ? who(x, z, y + 0.35, y + 1.7) : null;
        if (hit) { if (Math.abs(o) < 1.5) body ??= hit; else side[o < 0 ? 'L' : 'R'] ??= hit; }
        if (h.length && Math.abs(y - h[h.length - 1][1]) > 0.05 && Math.abs(o) < 1.5) bad.push([s, `step ${(y - h[h.length - 1][1]).toFixed(2)} at offset ${o} (${x.toFixed(1)},${z.toFixed(1)})`]);
        h.push([s, y]); if (h.length > 6) { const g = (y - h[h.length - 6][1]) / 1.0; if (Math.abs(g) > 0.135 && Math.abs(o) < 1.5) bad.push([s, `slope ${g.toFixed(3)} at offset ${o} (${x.toFixed(1)},${z.toFixed(1)})`]); }
      });
      if (body) bad.push([s, `solid under the bus: ${body}`]);
      if (side.L && side.R) bad.push([s, `no free side: L ${side.L} R ${side.R}`]);
      if (Math.round(s * 5) % 25 === 0) prof.push(`${s.toFixed(0)}:${p[0].toFixed(0)},${p[1].toFixed(0)}=${yc.toFixed(2)}`);
    }
    return { bad, prof, len: b.length };
  });
  t.log(`route ${out.len.toFixed(0)} m · ${out.prof.join(' ')}`);
  let lastM = '', n = 0;
  for (const [s, m] of out.bad) { const k = m.replace(/-?\d+\.\d+/g, ''); if (k === lastM && ++n > 1) continue; if (k !== lastM) n = 0; lastM = k; t.log(`  s=${s.toFixed(1)} ${m}`); }
  t.log(`${out.bad.length} problems`);
};
