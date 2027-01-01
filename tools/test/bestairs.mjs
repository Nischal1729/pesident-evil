/**
 * BE block inside: every stair up and down on both storeys (nav links inside the stairwell, and a player who walks it),
 * every doorway passable, every room reachable from the lobby, on all three floors.
 */
export default async (t) => {
  await t.start({ hud: false, game: { mode: 'endless' } });
  const out = await t.evaluate(async () => {
    const PL = await import('/src/world/be/plan.ts'), L = await import('/src/world/layout.ts');
    const g = game, w = g.world, n = w.nav, G = Object.values(n).find((v) => v?.nodeX), S = G.nbr.length / G.nodeX.length, log = [];
    const o = L.bePt(0, 0), inv = (x, z) => [(x - o[0]) * L.BE_FRAME.s[0] + (z - o[1]) * L.BE_FRAME.s[1], (x - o[0]) * L.BE_FRAME.d[0] + (z - o[1]) * L.BE_FRAME.d[1]];
    const node = (s, d, y, r = 0.9) => { let b = -1, bd = r; for (let i = 0; i < G.nodeX.length; i++) { if (Math.abs(G.nodeY[i] - y) > 0.1) continue; const [x, z] = L.bePt(s, d), q = Math.hypot(G.nodeX[i] - x, G.nodeZ[i] - z); if (q < bd) { bd = q; b = i; } } return b; };
    const reach = (a, ok) => { const seen = new Uint8Array(G.nodeX.length), q = [a]; seen[a] = 1; while (q.length) { const i = q.pop(); for (let k = 0; k < S; k++) { const m = G.nbr[i * S + k]; if (m >= 0 && !seen[m] && ok(m)) { seen[m] = 1; q.push(m); } } } return seen; };
    const box = (s0, s1, d0, d1) => (m) => { const [s, d] = inv(G.nodeX[m], G.nodeZ[m]); return s > s0 && s < s1 && d > d0 && d < d1; };
    // nav links through each stairwell
    for (const q of PL.STAIRS) for (let f = 0; f < 2; f++) {
      const W = PL.well(q), ok = box(W[0] - 0.3, W[1] + 0.3, Math.min(W[2], q.at - q.dir * 1.6) - 0.3, Math.max(W[3], q.at - q.dir * 1.6) + 0.3), mid = (q.s0 + q.s1) / 2;
      const a = node(mid, q.at - q.dir * 1.1, PL.FL[f], 1.3), b = node(mid, q.at - q.dir * 1.1, PL.FL[f + 1], 1.3);
      log.push([`nav ${q.id} ${f}>${f + 1}`, a >= 0 && b >= 0 && reach(a, ok)[b] === 1]); log.push([`nav ${q.id} ${f + 1}>${f}`, a >= 0 && b >= 0 && reach(b, ok)[a] === 1]);
    }
    // a player on foot
    const p = w.player; p.god = true; w.zombies.length = 0;
    let aim = null; g.input.sample = (x) => { for (const k in x) if (typeof x[k] === 'boolean') x[k] = false; x.moveX = 0; x.moveZ = aim ? 1 : 0; if (aim) { const [X, Z] = L.bePt(...aim), yaw = Math.atan2(-(X - p.pos.x), -(Z - p.pos.z)); x.yaw = g.input.yaw = yaw; x.pitch = 0; } return x; };
    const put = (s, d, y) => { const [x, z] = L.bePt(s, d); p.pos.set(x, y, z); p.vel?.set(0, 0, 0); p.snapshotPrev?.(); };
    const go = (pts) => { for (const q of pts) { aim = q; let i = 0; for (; i < 420; i++) { T.step(1); w.zombies.length = 0; p.health = 100; const [s, d] = inv(p.pos.x, p.pos.z); if (Math.hypot(s - q[0], d - q[1]) < 0.45) break; } if (i === 420) { const [s, d] = inv(p.pos.x, p.pos.z); return `stuck at s ${s.toFixed(1)} d ${d.toFixed(1)} y ${p.pos.y.toFixed(2)} on the way to ${q}`; } } aim = null; T.step(20); return p.pos.y; };
    for (const q of PL.STAIRS) {
      const a0 = q.s0 + 0.1, a1 = q.s1 - 0.1, m = (a0 + a1) / 2, up = q.up > 0 ? (m + a1) / 2 : (m + a0) / 2, dn = 2 * m - up, top = q.at + q.dir * PL.RUN, la = (top + q.end) / 2, out = q.at - q.dir * 1.1;
      for (let f = 0; f < 2; f++) {
        put(up, out, PL.FL[f] + 0.02); const r = go([[up, q.at + q.dir * 0.4], [up, la], [dn, la], [dn, out]]); log.push([`walk ${q.id} ${f}>${f + 1}`, typeof r === 'number' && Math.abs(r - PL.FL[f + 1]) < 0.1, typeof r === 'number' ? '' : r]);
        const e = go([[dn, la], [up, la], [up, out]]); log.push([`walk ${q.id} ${f + 1}>${f}`, typeof e === 'number' && Math.abs(e - PL.FL[f]) < 0.1, typeof e === 'number' ? '' : e]);
      }
    }
    // doorways: passable, and how wide the free way is at chest height
    const C = w.collision;
    let narrow = 9;
    for (const q of PL.OPENINGS) { if (!['door', 'gap', 'glazed'].includes(q.kind)) continue; for (const f of q.f) {
      const c = (q.a + q.b) / 2, P2 = (k) => (q.axis === 's' ? [c, q.at + k] : [q.at + k, c]), A = P2(-1.2), B = P2(1.2), a = node(...A, PL.FL[f], 1.1), b = node(...B, PL.FL[f], 1.1), r = 2.2, M = P2(0);
      const good = a >= 0 && b >= 0 && reach(a, box(M[0] - r, M[0] + r, M[1] - r, M[1] + r))[b] === 1; if (!good) log.push([`door f${f} ${q.axis} ${q.at} ${q.a}..${q.b}`, false]);
      const pt = (u) => (q.axis === 's' ? [[u, q.at - 0.5], [u, q.at + 0.5]] : [[q.at - 0.5, u], [q.at + 0.5, u]]); let run = 0, best = 0; for (let u = q.a - 0.3; u < q.b + 0.3; u += 0.05) { const [e, h] = pt(u).map(([s, d]) => L.bePt(s, d)), y = PL.FL[f] + 1; if (C.los(e[0], y, e[1], h[0], y, h[1])) { run += 0.05; best = Math.max(best, run); } else run = 0; }
      narrow = Math.min(narrow, best); if (best < 1.6) log.push([`door f${f} ${q.axis} ${q.at} ${q.a}..${q.b} only ${best.toFixed(2)} m`, false]);
    } }
    // rooms and halls from the lobby
    const all = reach(node(0, 9, PL.FL[0]), () => true), from = {}; let cells = 0, dead = [];
    for (let i = 0; i < G.nodeX.length; i++) { const [s, d] = inv(G.nodeX[i], G.nodeZ[i]), y = G.nodeY[i]; if (Math.abs(s) > 39 || d < 1 || d > 48 || y > 10) continue; const f = PL.FL.findIndex((v) => Math.abs(v - y) < 0.05); if (f < 0) continue; const q = PL.at(f, s, d); if (q.kind !== 'room' && q.kind !== 'hall') continue; cells++; const k = `${f} ${q.id || q.kind}`; (from[k] ??= [0, 0])[all[i] ? 0 : 1]++; if (!all[i]) dead.push([f, +s.toFixed(1), +d.toFixed(1)]); }
    return { log, narrow, cells, from, dead: dead.length, deadAt: dead.slice(0, 60) };
  });
  const bad = out.log.filter((l) => !l[1]);
  t.log(`${out.log.length} checks, ${bad.length} failed; narrowest doorway ${out.narrow.toFixed(2)} m; floor cells ${out.cells}, cut off ${out.dead}`);
  for (const b of bad) t.log('  FAIL', b[0], b[2] ?? '');
  t.log(Object.entries(out.from).map(([k, [a, b]]) => `${k}: ${a}${b ? ` (cut off ${b})` : ''}`).join(' · '));
  if (out.dead) t.log('cut off at [floor, s, d]:', JSON.stringify(out.deadAt));
};
