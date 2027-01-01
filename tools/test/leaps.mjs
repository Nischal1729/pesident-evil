/**
 * Where a running jump takes a player somewhere they should not be: from every place one can walk to, in eight directions,
 * the real jump is simulated. Listed: TRAP (nobody gets out of there again: must be 0), landings outside the walkable map (behind a building's skin, in a shaft), and falls of
 * more than MAX metres.   node tools/test/run.mjs tools/test/leaps.mjs --quality low      MAX=7  BOX=x0,z0,x1,z1  ROWS=60   RAW=1 without the rule (World.keepIn)
 */
export const options = { size: '320x200', quality: 'low' };
export default async (t) => {
  await t.ready(); await t.start({ freeze: true, hud: false, game: { mode: 'campaign', chapter: 3 } });
  const r = await t.evaluate(async ([MAX, BOX, RAW]) => {
    const { bePt, BE_TWELVE: T } = await import('/src/world/layout.ts'), at = (s, d, y) => { const p = bePt(s, d); return [p[0], y, p[1]]; }; const w = game.world; w.script?.stop?.(); w.script = null; w.zombies.length = 0; w.director.running = false;
    const g = w.nav.g, C = w.collision, n = g.nodeY.length, S = g.nbr.length / n, seen = new Uint8Array(n), st = [], p = w.player;
    const home = w.nav.region(155, 3.2, -128), lost0 = [];
    for (const q of [[p.pos.x, p.pos.y, p.pos.z], [155, 3.2, -128], [75, 10.3, -80], [45, 6, -40], at(5, 6.2, T.y), at(-5, 6.2, T.y), at(28, 10, T.y)]) { const k = w.nav.nodeAt(q[0], q[1], q[2], true); const part = k < 0 ? -1 : w.nav.region(g.nodeX[k], g.nodeY[k], g.nodeZ[k]); if (part !== home && q[1] < 20) { lost0.push(q); continue; } if (k >= 0 && !seen[k]) { seen[k] = 1; st.push(k); } }
    while (st.length) { const k = st.pop(); for (let s = 0; s < S; s++) { const m = g.nbr[k * S + s]; if (m >= 0 && !seen[m]) { seen[m] = 1; st.push(m); } } }
    const near = (x, y, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = w.nav.nodeAt(x + i, y, z + j); if (k >= 0 && seen[k] && Math.abs(g.nodeY[k] - y) < 1) return true; } return false; };
    // can somebody who stands there walk, hop or climb back to where people walk?
    const back = (x0, y0, z0) => {
      const key = (x, y, z) => `${Math.round(x * 2)},${Math.round(y * 2)},${Math.round(z * 2)}`, seenB = new Set([key(x0, y0, z0)]), q = [[x0, y0, z0]];
      while (q.length && seenB.size < 900) {
        const [x, y, z] = q.shift(), k = w.nav.nodeAt(x, y, z); if (k >= 0 && seen[k] && Math.abs(g.nodeY[k] - y) < 0.4) return true;
        for (const [dx, dz] of D) for (const jump of [0, 1]) {
          const l = jump ? C.ledgeAt(x, z, dx, dz, y, p.radius) : null; b.pos.set(x, y, z); b.vy = jump ? 5 : 0; b.grounded = !jump;
          if (l) b.pos.set(l.x, l.y, l.z); else for (let i = 0; i < 90 && (i < 8 || !b.grounded); i++) { const ox = b.pos.x, oz = b.pos.z; if (i < 24) { b.pos.x += dx * 4 / 60; b.pos.z += dz * 4 / 60; } w.keepIn(b, ox, oz); w.moveBody(b, 1 / 60); C.clampLip(b.pos, b.pos.y); }
          const m = key(b.pos.x, b.pos.y, b.pos.z); if (!seenB.has(m)) { seenB.add(m); q.push([b.pos.x, b.pos.y, b.pos.z]); }
        }
      }
      return false;
    };
    const out = []; let tried = 0, reach = 0; const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    const b = { vel: p.vel.clone(), pos: p.pos.clone(), radius: p.radius, height: p.height, vy: 0, grounded: true }, known = new Map();
    const a = { vel: p.vel.clone(), pos: p.pos.clone(), radius: p.radius, height: p.height, vy: 0, grounded: true };
    for (let k = 0; k < n; k++) {
      if (!seen[k] || g.nodeThin[k] || g.nodeGate[k] >= 0) continue; reach++;
      const x = g.nodeX[k], y = g.nodeY[k], z = g.nodeZ[k]; if (BOX && (x < BOX[0] || z < BOX[1] || x > BOX[2] || z > BOX[3])) continue;
      a.pos.set(x, y, z); C.resolveBody(a.pos, a.radius, y, a.height); if (Math.hypot(a.pos.x - x, a.pos.z - z) > 0.6) continue; // (inside a wall)
      if (C.groundAt(x, z, y + 0.3) < y - 0.6) continue; // (the cell's middle lies beside the top one stands on)
      for (const [dx, dz] of D) {
        let low = false; for (const q of [1.2, 2, 3]) if (C.groundAt(x + dx * q, z + dz * q, y + 1.6) < y - 2) { low = true; break; }
        if (!low) continue; tried++;
        a.pos.set(x, y, z); a.vy = 5; a.grounded = false; let i = 0;
        for (; i < 300 && !a.grounded; i++) { const ox = a.pos.x, oz = a.pos.z; a.pos.x += dx * 5.6 / 60; a.pos.z += dz * 5.6 / 60; if (!RAW) w.keepIn(a, ox, oz); w.moveBody(a, 1 / 60); if (!RAW && w.abyss(a.pos.x, a.pos.y, a.pos.z, ox, oz) && !w.abyss(ox, a.pos.y, oz, ox, oz)) { a.pos.x = ox; a.pos.z = oz; } C.clampLip(a.pos, a.pos.y); }
        const fall = y - a.pos.y; if (fall < 1.5) continue;
        const lost = !near(a.pos.x, a.pos.y, a.pos.z); let trap = false; if (lost) { const m = `${Math.round(a.pos.x)},${Math.round(a.pos.y)},${Math.round(a.pos.z)}`; if (!known.has(m)) known.set(m, !back(a.pos.x, a.pos.y, a.pos.z)); trap = known.get(m); } if (lost || fall > MAX) out.push([trap ? 'TRAP' : lost ? 'OUT ' : 'deep', +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), +a.pos.x.toFixed(1), +a.pos.y.toFixed(1), +a.pos.z.toFixed(1)]);
      }
    }
    return { reach, tried, out, lost0 };
  }, [Number(process.env.MAX ?? 7), process.env.BOX?.split(',').map(Number) ?? null, !!process.env.RAW]);
  if (r.lost0.length) t.log(`starting points off the map: ${JSON.stringify(r.lost0)}`);
  const G = new Map(); for (const q of r.out) { const k = `${q[0]} floor ${q[2].toFixed(1)} about ${Math.round(q[1] / 8) * 8},${Math.round(q[3] / 8) * 8}`; const e = G.get(k) ?? { n: 0, q }; e.n++; G.set(k, e); }
  const L = [...G].sort((a, b) => Number(b[0][0] === 'T') - Number(a[0][0] === 'T') || b[1].n - a[1].n); t.log(`${r.reach} places, ${r.tried} jumps over an edge, ${r.out.filter((q) => q[0] === 'TRAP').length} trap one for good, ${r.out.filter((q) => q[0] === 'OUT ').length} end off the map with a way back, ${r.out.filter((q) => q[0] === 'deep').length} fall too deep; ${L.length} groups`);
  for (const [k, e] of L.slice(0, Number(process.env.ROWS ?? 60))) t.log(`${k}: ${e.n}x, e.g. (${e.q.slice(1, 4)}) -> (${e.q.slice(4)})`);
};
