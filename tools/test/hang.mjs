/**
 * Finds places where the infected get stuck: N walkers start at random reachable spots all over the campus and walk to a player
 * who stands still and cannot be hurt. Counted are those that have not moved half a metre in the last ten seconds and have not arrived.
 *   SEED=7 N=600 SECS=100 node tools/test/run.mjs tools/test/hang.mjs --quality low
 */
export const options = { size: '320x180' };
export default async (t) => {
  await t.ready(); await t.evaluate((s) => { globalThis.__seed = s; }, Number(process.env.SEED ?? 7)); await t.start({ freeze: false, game: { mode: 'endless' } });
  const r = await t.evaluate(async ([N, SECS]) => {
    const L = await import('/src/world/layout.ts'), w = game.world, p = w.player, nav = w.nav, g = nav.g, n = g.nodeY.length, out = [], inp = new Map(), places = {};
    nav.worker?.terminate(); nav.worker = null; for (const k of nav.busy.keys()) nav.busy.set(k, false);
    w.survivors.splice(0, w.survivors.length, p); w.director.update = () => {}; w.lift.update = () => {}; // (nobody takes the stairs by magic here)
    const be = (s, d, y) => { const [x, z] = L.bePt(s, d); return [x, y, z]; };
    const T = { start: p.pos.toArray(), 'BE 13th floor': be(20, 22, L.BE_TOP.y), 'BE ground floor': be(5, 12, L.BE_LEVELS.G), quad: [37, 6, -56], 'behind GJB': [20, 0.1, 50] }; let all = 0, hung = 0, seed = globalThis.__seed * 7919; const rnd = () => { let v = seed = (seed + 0x6D2B79F5) | 0; v = Math.imul(v ^ (v >>> 15), v | 1); v ^= v + Math.imul(v ^ (v >>> 7), v | 61); return ((v ^ (v >>> 14)) >>> 0) / 4294967296; };
    for (const k in T) {
      const a = T[k], y = nav.surfaceY(a[0], a[2], a[1] + 0.3); if (y === null) { out.push(`${k}: no floor there`); continue; }
      const hold = () => { p.pos.set(a[0], y, a[2]); p.vel.set(0, 0, 0); p.health = 1e4; p.downed = false; w.toSpawn = 0; w.waveT = 99; };
      hold(); w.zombies.length = 0; for (let i = 0; i < 60; i++) { hold(); w.update(1 / 60, inp); } w.zombies.length = 0;
      const f = nav.field('zombie'), ms = [], used = new Set(); for (let q = 0; q < 2e5 && ms.length < N; q++) { const i = Math.floor(rnd() * n); if (g.nodeThin[i] || g.nodeGate[i] >= 0 || f[i] > 1400 || f[i] < 60 || used.has(i)) continue; used.add(i); // (one to a place: a pile would burst through walls)
        const m = w.spawnAt('walker', g.nodeX[i], g.nodeY[i], g.nodeZ[i]); m.alerted = true; m.dormant = false; m.at = [m.pos.x, m.pos.z]; m.t0 = 0; ms.push(m); }
      const keep = () => { w.zombies.length = 0; for (const m of ms) if (!m.done) { m.health = 1e3; m.alive = true; m.speed = 1.6; w.zombies.push(m); } };
      for (let i = 0; i < SECS * 60; i++) { hold(); keep(); w.update(1 / 60, inp); for (const m of ms) { if (m.done) continue; if (Math.hypot(m.pos.x - a[0], m.pos.z - a[2]) < 3 && Math.abs(m.pos.y - y) < 1.5) { m.done = 1; continue; } if (Math.hypot(m.pos.x - m.at[0], m.pos.z - m.at[1]) > 0.5) { m.at = [m.pos.x, m.pos.z]; m.t0 = i; } } if (i % 600 === 0) await new Promise((q) => setTimeout(q, 0)); }
      const h = ms.filter((m) => !m.done && SECS * 60 - m.t0 > 600 && m.state !== 'gate' && !m.dormant); all += ms.length; hung += h.length; out.push(`${k}: ${ms.length} walkers, ${ms.filter((m) => m.done).length} arrived, ${h.length} stand still, ${ms.filter((m) => m.dormant).length} gave up`);
      for (const m of h) { const q = `${m.pos.x.toFixed(1)}, ${m.pos.y.toFixed(1)}, ${m.pos.z.toFixed(1)}`; places[q] = (places[q] ?? 0) + 1; }
    }
    out.push(`${hung} of ${all} stand still`); for (const [q, c] of Object.entries(places).sort((a, b) => b[1] - a[1]).slice(0, 24)) out.push(`  ${c} x (${q})`);
    return out;
  }, [Number(process.env.N ?? 600), Number(process.env.SECS ?? 100)]);
  for (const q of r) t.log(q);
};
