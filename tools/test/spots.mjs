/**
 * Checks every campaign position: solid floor at that height, and somewhere within reach (the use distance) that a
 * player can walk to from the main gate. Also every area's walkable floor and the bus route's clearance.
 */
export default async (t) => {
  await t.start({ hud: false, game: { mode: 'endless' } });
  const out = await t.evaluate(async () => {
    const { CAMPAIGN_SPOTS: S } = await import('/src/sim/campaign/spots.ts');
    const { P } = await import('/src/sim/campaign/places.ts');
    const { AREAS } = await import('/src/sim/campaign/chapters.ts');
    const w = game.world, nav = w.nav;
    for (const g of w.gates) nav.setGateClosed(g.index, false);
    // the field spreads from the player, who stands at the gate
    const done = async () => { nav.request('player', [{ x: 128, y: 3.2, z: -126 }], 1e6); for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 25)); } };
    await done();
    const list = [];
    const walk = (v, name) => {
      if (Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number')) { list.push([name, v, 1.9]); return; }
      if (v && v.pos) { list.push([name, v.pos, name.includes('search') || name.includes('notes') ? 1.6 : 1.9]); return; }
      if (Array.isArray(v)) v.forEach((q, i) => walk(q, `${name}[${i}]`));
      else if (v && typeof v === 'object' && v.x0 === undefined) for (const k in v) walk(v[k], name ? `${name}.${k}` : k);
    };
    walk(S, 'S'); walk(P, 'P');
    // the two-wheelers that can be ridden, and what they want (sim/ride/tuning.ts)
    const { GARAGE } = await import('/src/sim/ride/tuning.ts'), { terrainY } = await import('/src/world/terrain.ts');
    for (const [n, g] of [['waves', GARAGE.waves], ...Object.entries(GARAGE.campaign)]) for (const q of [...g.posts, ...g.sources]) list.push([`ride.${n}.${q.id}`, [q.x, q.y ?? terrainY(q.x, q.z), q.z], 1.3]);
    S.hallSeats.forEach(([x, z], i) => list.push([`S.hallSeats[${i}]`, [x, S.hallY, z], 1.2]));
    const bad = [];
    for (const [name, p, r] of list) {
      let best = null, bd = 9;
      for (let a = 0; a < 16; a++) for (const d of [0.4, 0.8, 1.2, 1.6, 1.9]) {
        if (d > r) continue;
        const x = p[0] + Math.cos(a * Math.PI / 8) * d, z = p[2] + Math.sin(a * Math.PI / 8) * d;
        const y = nav.surfaceY(x, z, p[1]);
        if (y === null || Math.abs(y - p[1]) > 1.4) continue;
        const c = nav.cost('player', x, z, y);
        if (!(c < 60000)) continue;
        const e = Math.abs(y - p[1]) * 3 + d * 0.3; if (e < bd) { bd = e; best = [y, c]; }
      }
      const inWall = w.collision.blockedAt ? w.collision.blockedAt(p[0], p[2], p[1]) : undefined;
      const sy = nav.surfaceY(p[0], p[2], p[1]);
      if (!best) {
        let sug = null, sd = 1e9;
        for (let dx = -14; dx <= 14; dx += 0.5) for (let dz = -14; dz <= 14; dz += 0.5) { const x = p[0] + dx, z = p[2] + dz, y = nav.surfaceY(x, z, p[1]); if (y === null || Math.abs(y - p[1]) > 1.6 || !(nav.cost('player', x, z, y) < 60000)) continue; const d = Math.hypot(dx, dz) + Math.abs(y - p[1]) * 2; if (d < sd) { sd = d; sug = [x, y, z]; } }
        bad.push(`UNREACHABLE ${name} ${p.map((n) => n.toFixed(1))} surf ${sy?.toFixed?.(2)} nearest ${sug?.map((n) => n.toFixed(2))}`);
      }
      else if (Math.abs(best[0] - p[1]) > 0.35) bad.push(`height ${name} ${p.map((n) => n.toFixed(2))} floor ${best[0].toFixed(2)}`);
      void inWall;
    }
    const areas = AREAS.map((a) => {
      let ok = 0, n = 0; const ym = (a.y0 + a.y1) / 2;
      for (let x = a.x0 + 0.5; x < a.x1; x += 2) for (let z = a.z0 + 0.5; z < a.z1; z += 2) {
        n++;
        for (const y of [a.y0 + 0.4, ym, a.y1 - 0.4]) { const s = nav.surfaceY(x, z, y); if (s !== null && s >= a.y0 && s <= a.y1 && nav.cost('player', x, z, s) < 60000) { ok++; break; } }
      }
      return `${a.id} ${ok}/${n}`;
    });
    const b = w.bus, bus = [];
    for (let s = 0; s < b.length; s += 1.5) {
      b.place(s); const c = Math.cos(b.yaw), sn = Math.sin(b.yaw);
      for (const [f, d] of [[5, 1.2], [5, -1.2], [0, 1.2], [0, -1.2], [-5, 1.2], [-5, -1.2]]) {
        const x = b.x - sn * f + c * d, z = b.z - c * f - sn * d;
        const y = nav.surfaceY(x, z, b.y);
        if (y === null || Math.abs(y - b.y) > 0.8 || nav.isBlocked(x, z, b.y)) { bus.push(`s=${s.toFixed(0)} (${x.toFixed(1)},${z.toFixed(1)}) y ${y?.toFixed?.(2)} bus ${b.y.toFixed(2)}`); break; }
      }
    }
    const map = [];
    for (let z = -146; z <= -94; z += 1) { let l = String(z).padStart(5) + ' '; for (let x = 84; x <= 176; x += 1) { let ch = '#'; for (const y of [0, 1.6, 3.2]) { const q = nav.surfaceY(x, z, y); if (q !== null && Math.abs(q - y) < 0.95 && !nav.isBlocked(x, z, y)) { ch = q < 0.6 ? '.' : q < 2.6 ? '-' : '='; break; } } l += ch; } map.push(l); }
    return { map, n: list.length, bad, areas, bus, len: b.length };
  });
  t.log(`${out.n} positions, ${out.bad.length} problems`); for (const b of out.bad) t.log('  ' + b);
  if (process.env.MAP) for (const l of out.map) t.log(l);
  t.log('areas (walkable share): ' + out.areas.join(' · '));
  t.log(`bus route ${out.len.toFixed(0)} m, blocked samples: ${out.bus.length}`); for (const b of out.bus.slice(0, 40)) t.log('  ' + b);
};
