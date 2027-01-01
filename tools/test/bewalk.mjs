/**
 * N random standing points inside the BE block (ground, 1st, 2nd floor), walked with the bots' own steering to three places.
 * Prints where anyone hangs for 4 s: nearly always a door jamb that reaches a little into the 1 m nav cell of the doorway.
 * "no route" starts are tops and closed corners nobody can reach.
 *   N=400 SEED=7 node tools/test/run.mjs tools/test/bewalk.mjs --quality low
 */
export default async (t) => { await t.ready(); await t.start({ freeze: false, game: { mode: 'endless' } }); t.log(await t.evaluate(async ({ N, seed }) => {
  const L = await import('/src/world/layout.ts'), { LayeredNav } = await import('/src/sim/LayeredNav.ts'), w = game.world, C = w.collision, b = w.nav;
  const nav = new LayeredNav(b.minX, b.minZ, b.minX + b.w, b.minZ + b.h); nav.build(C, L.GATES ?? [], L.DOORS ?? []); (L.DOORS ?? []).forEach((d, k) => nav.setDoorLocked(k, false)); (L.GATES ?? []).forEach((_, k) => nav.setGateClosed(k, false));
  let q = seed; const rnd = () => ((q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), G = nav.g, out = [], sd = (x, z) => { const X = x + 10.455, Z = z + 159.5; return [X * 0.0625 + Z * 0.998, X * -0.998 + Z * 0.0625]; };
  const fl = [0.45, 4.25, 8.05], cand = []; for (let i = 0; i < G.nodeY.length; i++) { const [s, d] = sd(G.nodeX[i], G.nodeZ[i]); if (s > -39 && s < 39 && d > 1 && d < 48 && G.nodeY[i] < 9 && G.nodeY[i] > 0.4) cand.push(i); }
  const p = w.player, goals = { lobby: [...L.bePt(0, 4), 0.45], lab2: [...L.bePt(21.6, 25.3), 8.05], r11f1: [...L.bePt(-33, 27), 4.25] }, pin = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0 }, sample = game.input.sample({});
  p.god = true; const inputs = new Map(), base = {}; for (const k in sample) base[k] = typeof sample[k] === 'boolean' ? false : sample[k];
  const hang = {}; 
  for (const [name, [gx, gz, gy]] of Object.entries(goals)) {
    nav.request('zombie', [{ x: gx, y: gy, z: gz }], 1e6); for (let k = 0; k < 200 && nav.busy.get('zombie'); k++) await new Promise((r) => setTimeout(r, 10)); let ok = 0, bad = 0, no = 0, n = 0;
    for (let k = 0; k < N; k++) {
      const i = cand[Math.floor(rnd() * cand.length)], x = G.nodeX[i] + (rnd() - 0.5) * 0.9, z = G.nodeZ[i] + (rnd() - 0.5) * 0.9; n++;
      p.pos.set(x, G.nodeY[i] + 0.05, z); p.vel?.set?.(0, 0, 0); p.health = 100; let lx = x, lz = z, lt = 0, T = 0, res = 0; const o = { x: 0, z: 0, y: 0, thin: false };
      while (T < 90 && !res) { const r = nav.descend('zombie', p.pos.x, p.pos.z, o, p.pos.y); const i2 = { ...base }; if (Math.hypot(p.pos.x - gx, p.pos.z - gz) < 1.5 && Math.abs(p.pos.y - gy) < 1) { res = 1; break; } if (r === -2 && T > 1) { res = 3; break; }
        if (o.x || o.z) { i2.yaw = Math.atan2(-o.x, -o.z); i2.moveZ = 1; if (o.y - p.pos.y > 0.42 && p.grounded) i2.jump = true; } inputs.set(w.localPlayerId, i2); w.zombies.length = 0; p.health = 100; p.god = true; w.update(1 / 60, inputs); T += 1 / 60;
        if (Math.hypot(p.pos.x - lx, p.pos.z - lz) > 0.7) { lx = p.pos.x; lz = p.pos.z; lt = T; } else if (T - lt > 4) res = 2; }
      if (res === 1) ok++; else { const [s, d] = sd(p.pos.x, p.pos.z), key = `${res === 2 ? 'hang' : res === 3 ? 'no route' : 'slow'} s ${s.toFixed(1)} d ${d.toFixed(1)} y ${p.pos.y.toFixed(1)}`; hang[key] = (hang[key] ?? 0) + 1; bad++; }
    } out.push(`${name}: ${ok} of ${n} arrive`); }
  return out.join('\n') + '\n' + Object.entries(hang).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} x ${k}`).join('\n'); }, { N: +(process.env.N ?? 150), seed: +(process.env.SEED ?? 7) })); };
