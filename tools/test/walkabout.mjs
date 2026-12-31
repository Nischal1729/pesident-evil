/**
 * What a player sees, everywhere: spots spread evenly over all walkable ground and floors, at each one picture towards the
 * open and one of the nearest thing worth a look, at eye height. For looking through, not a pass / fail test.
 *   GAP=16 SEED=1 TOD=0.1 BOX=x0,z0,x1,z1 FROM=0 N=60 node tools/test/run.mjs tools/test/walkabout.mjs --size 960x540 --out dir
 */
export default async (t) => {
  const { GAP = '16', SEED = '1', TOD = '0.1', BOX = '', FROM = '0', N = '60', CH = '3', NEAR = '1' } = process.env;
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: +CH, difficulty: 'core' } });
  const spots = await t.evaluate(([gap, seed, tod, box]) => {
    const w = window.game.world, G = w.nav.g ?? w.nav.graph ?? w.nav; w.script.update = () => {}; w.shared.scene = null; w.zombies.length = 0; w.timeOfDay = tod; for (const s of w.survivors) s.pos.set(0, -40, 300);
    const g = Object.values(w.nav).find((v) => v?.nodeX) ?? G; const n = g.nodeX.length, B = box ? box.split(',').map(Number) : null;
    // only what can be reached on foot from the main gate
    const ok = new Uint8Array(n), S = g.nbr.length / n; let s0 = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(g.nodeX[i] - 150, (g.nodeY[i] - 3.2) * 3, g.nodeZ[i] + 131); if (d < bd) { bd = d; s0 = i; } }
    const q = [s0]; ok[s0] = 1; while (q.length) { const i = q.pop(); for (let d = 0; d < S; d++) { const m = g.nbr[i * S + d]; if (m >= 0 && !ok[m]) { ok[m] = 1; q.push(m); } } }
    let r = seed * 7919 + 1; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
    const order = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const out = [], C = w.collision;
    for (const i of order) {
      const x = g.nodeX[i], y = g.nodeY[i], z = g.nodeZ[i];
      if (!ok[i]) continue;
      if (B && (x < B[0] || z < B[1] || x > B[2] || z > B[3])) continue;
      if (out.some((o) => Math.hypot(o.x - x, (o.y - y) * 4, o.z - z) < gap)) continue;
      const e = y + 1.62, far = (a) => { for (let d = 1; d < 46; d += 1) if (!C.los(x, e, z, x + Math.sin(a) * d, e, z + Math.cos(a) * d)) return d; return 46; };
      const L = Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2 + rnd() * 0.3; return [a, far(a)]; }).sort((a, b) => b[1] - a[1]);
      const close = L.filter((q) => q[1] >= 2.5 && q[1] <= 9).sort((a, b) => a[1] - b[1])[0] ?? L[8];
      out.push({ x: +x.toFixed(1), y: +y.toFixed(2), z: +z.toFixed(1), a: L[Math.floor(rnd() * 3)][0], b: close[0] });
    }
    return out.sort((p, q) => Math.floor((p.x + 200) / 40) - Math.floor((q.x + 200) / 40) || p.z - q.z);
  }, [+GAP, +SEED, +TOD, BOX]);
  t.log(`${spots.length} spots`);
  for (let i = +FROM; i < Math.min(spots.length, +FROM + +N); i++) {
    const s = spots[i], name = `${String(i).padStart(3, '0')}`, e = s.y + 1.62;
    t.log(name, s.x, s.y, s.z, s.a.toFixed(2), s.b.toFixed(2));
    for (const [k, a, dip] of [['a', s.a, 0.03], ['b', s.b, 0.14]]) {
      if (k === 'b' && NEAR === '0') continue;
      await t.cam([s.x, e, s.z, s.x + Math.sin(a) * 5, e - dip * 5, s.z + Math.cos(a) * 5, 64]); await t.shot(name + k, k === 'a' ? 24 : 6);
    }
  }
};
