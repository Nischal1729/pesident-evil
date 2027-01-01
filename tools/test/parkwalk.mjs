/**
 * The parking with its labs and GJB's three lower storeys, walked with the bots' own steering. Prints where anyone hangs for 4 s or is left without a route.
 * Without N: from every cell of the parking that can be reached, to the PIL (finds closed aisles, windows without a body, pockets between scooters,
 * ceilings that throw somebody out). With N: N random places each, parking → GJB and GJB → labs.
 *   node tools/test/run.mjs tools/test/parkwalk.mjs --quality low          N=250 node tools/test/run.mjs tools/test/parkwalk.mjs --quality low
 */
export default async (t) => { await t.ready(); await t.start({ freeze: false, game: { mode: 'endless' } }); t.log(await t.evaluate(async ({ N, seed }) => {
  const L = await import('/src/world/layout.ts'), { LayeredNav } = await import('/src/sim/LayeredNav.ts'), w = game.world, C = w.collision, b = w.nav;
  const nav = new LayeredNav(b.minX, b.minZ, b.minX + b.w, b.minZ + b.h); nav.build(C, L.GATES ?? [], L.DOORS ?? []); (L.DOORS ?? []).forEach((d, k) => nav.setDoorLocked(k, false)); (L.GATES ?? []).forEach((_, k) => nav.setGateClosed(k, false));
  let q = seed; const rnd = () => ((q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), G = nav.g, n0 = G.nodeY.length, S = G.nbr.length / n0, out = [];
  const pk = (u, v, y) => { const p = L.pkAt(u, v); return [p[0], p[1], y]; }, seen = new Uint8Array(n0), s0 = nav.nodeAt(...(([x, z, y]) => [x, y, z])(pk(6.2, 60, 0)), true), st = [s0]; seen[s0] = 1; while (st.length) { const i = st.pop(); for (let d = 0; d < S; d++) { const m = G.nbr[i * S + d]; if (m >= 0 && !seen[m]) { seen[m] = 1; st.push(m); } } }
  const park = [], gjb = [], cut = { park: 0, gjb: 0 }; for (let i = 0; i < n0; i++) { const x = G.nodeX[i], z = G.nodeZ[i], y = G.nodeY[i], [u, v] = L.pkUV(x, z); if (u > 0.3 && u < 24.7 && v > 0.3 && v < 121.7 && y > -0.5 && y < 3.6) (seen[i] ? park.push(i) : cut.park++); else if (x > 4 && x < 77 && z > -112 && z < -19 && y > -9.5 && y < 1.4) (seen[i] ? gjb.push(i) : cut.gjb++); }
  out.push(`nodes joined to floor -1: parking ${park.length} (${cut.park} not), GJB lower storeys ${gjb.length} (${cut.gjb} not)`);
  const lv = {}; for (const i of gjb) { const k = Math.round(G.nodeY[i] * 10) / 10; lv[k] = (lv[k] ?? 0) + 1; } out.push('GJB levels reached: ' + Object.entries(lv).filter(([, c]) => c > 60).sort((a, c) => a[0] - c[0]).map(([k, c]) => `${k}: ${c}`).join(', '));
  const p = w.player, pin = game.input.sample({}), inputs = new Map(), base = {}; for (const k in pin) base[k] = typeof pin[k] === 'boolean' ? false : pin[k]; p.god = true; const hang = {};
  const near = ([x, z, y]) => { let b = -1, bd = 1e9; for (let i = 0; i < n0; i++) if (seen[i]) { const d = Math.hypot(G.nodeX[i] - x, (G.nodeY[i] - y) * 4, G.nodeZ[i] - z); if (d < bd) { bd = d; b = i; } } return [G.nodeX[b], G.nodeZ[b], G.nodeY[b]]; };
  const routes = [['parking → GJB lobby', park, [74.0, -101, 0.9]], ['parking → PIL', park, pk(6.5, 111.2, 3.2)], ['GJB → PIL', gjb, pk(6.5, 111.2, 3.2)], ['GJB → Robotics', gjb, pk(18, 117.2, 3.2)], ['GJB → floor -1 under the PIL', gjb, pk(6.2, 115.5, 0)], ['parking → GJB courts', park, [38, -50, -8.9]]];
  for (const [name, from, goal] of N ? routes : [['every cell of the parking → PIL', park, pk(6.5, 111.2, 3.2)]]) {
    const [gx, gz, gy] = near(goal); nav.request('zombie', [{ x: gx, y: gy, z: gz }], 1e6); for (let k = 0; k < 400 && nav.busy.get('zombie'); k++) await new Promise((r) => setTimeout(r, 10)); let ok = 0, n = 0;
    for (let k = 0; k < (N || from.length); k++) {
      const i = N ? from[Math.floor(rnd() * from.length)] : from[k], j = N ? 0.9 : 0; n++; p.pos.set(G.nodeX[i] + (rnd() - 0.5) * j, G.nodeY[i] + 0.05, G.nodeZ[i] + (rnd() - 0.5) * j); p.vel?.set?.(0, 0, 0); let lx = p.pos.x, lz = p.pos.z, lt = 0, T = 0, res = 0; const o = { x: 0, z: 0, y: 0, thin: false };
      while (T < 150 && !res) { const r = nav.descend('zombie', p.pos.x, p.pos.z, o, p.pos.y), i2 = { ...base }; if (Math.hypot(p.pos.x - gx, p.pos.z - gz) < 1.5 && Math.abs(p.pos.y - gy) < 1) { res = 1; break; } if (r === -2 && T > 1) { res = 3; break; }
        if (o.x || o.z) { i2.yaw = Math.atan2(-o.x, -o.z); i2.moveZ = 1; if (o.y - p.pos.y > 0.42 && p.grounded) i2.jump = true; } inputs.set(w.localPlayerId, i2); w.zombies.length = 0; p.health = 100; w.update(1 / 60, inputs); T += 1 / 60;
        if (Math.hypot(p.pos.x - lx, p.pos.z - lz) > 0.7) { lx = p.pos.x; lz = p.pos.z; lt = T; } else if (T - lt > 4) res = 2; }
      if (res === 1) ok++; else { const [u, v] = L.pkUV(p.pos.x, p.pos.z), key = `${name}: ${res === 2 ? 'hangs' : res === 3 ? 'no route' : 'slow'} at x ${p.pos.x.toFixed(1)} z ${p.pos.z.toFixed(1)} y ${p.pos.y.toFixed(1)}${u > -4 && u < 29 && v > -4 && v < 126 ? ` (u ${u.toFixed(1)} v ${v.toFixed(1)})` : ''}`; hang[key] = (hang[key] ?? 0) + 1; }
    } out.push(`${name}: ${ok} of ${n} arrive`); }
  return '\n' + out.join('\n') + '\n' + Object.entries(hang).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} x ${k}`).join('\n'); }, { N: +(process.env.N ?? 0), seed: +(process.env.SEED ?? 7) })); };
