/**
 * The auto and the car with two real players: the guest drives and the host gets in, a wall (felt by both, nobody thrown out),
 * infected, the guest beside the host, companions nowhere, and getting out.
 *   node tools/test/run.mjs tools/test/coopcars.mjs --out media/out/coopcars [--pics 1] [--lag 60]
 */
import { arm, loop, smooth } from './coopride.mjs';
export const options = { size: '960x540', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async (t, opt = {}) => {
  let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; t.log(`${ok ? 'ok  ' : 'BAD '} ${what}`, typeof more === 'string' ? more : JSON.stringify(more)); };
  await t.ready(); const B = await t.browser.newPage(); B.setDefaultTimeout(180000); B.on('pageerror', (e) => t.errors.push(`client pageerror: ${e.message}`)); await B.goto(t.url, { waitUntil: 'domcontentloaded' }); await B.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200 });
  await B.evaluate(loop); await t.evaluate(loop); const H = t.page;
  await H.evaluate(() => window.game.hostRoom()); await H.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 60000 });
  await B.evaluate((c) => { window.game.profile.name = 'Guest'; window.game.joinRoom(c); }, await H.evaluate(() => window.game.coop.code)); for (let i = 0; i < 60 && !(await H.evaluate(() => window.game.coop.members.size)); i++) await sleep(1000);
  await H.evaluate(() => { window.game.startCoopGame({ mode: 'endless', difficulty: 'core' }); const w = window.game.world; w.state = 'rest'; w.stateT = 1e9; });
  await B.waitForFunction(() => window.game.world?.player && window.game.coop.ready && window.game.world.rides.list.length, { polling: 100, timeout: 90000 });
  for (const P of [H, B]) { await P.evaluate(arm, opt.lag ?? 0); await P.evaluate(() => { window.CARS = (kind) => { const w = window.game.world, r = w.rides.list.find((q) => q.kind === kind), p = w.player, m = r.m; return { ride: p.rideId === r.id, seat: p.anim.mount?.seat ?? -1, hp: Math.round(p.health), tumble: p.tumbleT, v: +(m.v * 3.6).toFixed(0), x: +m.x.toFixed(2), y: +m.y.toFixed(2), z: +m.z.toFixed(2), yaw: +m.yaw.toFixed(2), on: r.on, need: r.need.join(), fuel: Math.round(r.fuel), car: Math.round(r.hp), seats: r.seats.join('/'), p: [+p.pos.x.toFixed(2), +p.pos.z.toFixed(2)], off: +Math.hypot(p.pos.x - m.x, p.pos.z - m.z).toFixed(2) }; }; }); }
  await sleep(1500);
  const keys = (P, k) => P.evaluate((k) => Object.assign(window.K, { w: 0, s: 0, a: 0, d: 0, space: 0, to: null }, k), k), get = (P, k) => P.evaluate((k) => window.CARS(k), k);
  const pic = async (n, p) => { if (!opt.pics) return; await p.bringToFront(); await sleep(500); await p.screenshot({ path: `${t.outDir}/${n}.jpg`, type: 'jpeg', quality: 85 }); };
  for (const kind of ['auto', 'car']) {
    t.log(`---- ${kind}`);
    const put = (x, z, yaw, y = 9) => H.evaluate((kind, x, z, yaw, y) => { const w = window.game.world, r = w.rides.list.find((q) => q.kind === kind); r.need.length = 0; r.checked = r.known = true; r.m.place(x, w.collision.groundAt(x, z, y), z, yaw); r.fuel = 200; r.hp = 100; for (const z of w.zombies) z.alive = false; w.zombies.length = 0; for (const p of w.players) p.health = 100; }, kind, x, z, yaw, y);
    const beside = async (P, side, f = 0) => { const at = await P.evaluate((kind, side, f) => { const w = window.game.world, m = w.rides.list.find((r) => r.kind === kind).m, p = w.player, s = Math.sin(m.yaw), c = Math.cos(m.yaw), e = side * (m.size[1] + 0.45); p.pos.set(m.x + c * e - s * f, m.y + 0.02, m.z - s * e - c * f); p.prev.copy(p.pos); p.vel.set(0, 0, 0); return [p.pos.x, p.pos.z]; }, kind, side, f); if (P === B) await H.waitForFunction((x, z) => { const p = window.game.world.players[1]; return p && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.3; }, { polling: 20, timeout: 8000 }, ...at).catch(() => t.log('(the host does not see the guest)')); await sleep(250); };
    const press = async (P, what, ok) => { await P.evaluate(() => { window.K.ep = 1; }); for (let i = 0; i < 60; i++) { const g = await get(P, kind); if (ok(g)) { check(true, what, `${i * 50} ms, seat ${g.seat}`); return; } await sleep(50); } check(false, what, await P.evaluate(() => window.MSG.slice(-3))); };
    const rec = (P) => P.evaluate((k) => { const r = window.game.world.rides.list.find((q) => q.kind === k); window.REC = { id: r.id, rows: [] }; }, kind), rows = (P) => P.evaluate(() => { const r = window.REC.rows; window.REC = null; return r; });
    await put(140, -128, Math.PI / 2); await sleep(600);
    await beside(B, 1, 0.2); await press(B, 'the guest gets in to drive', (g) => g.ride && g.seat === 0); await sleep(900);
    await beside(H, -1, 0.1); await press(H, 'the host gets in beside', (g) => g.ride && g.seat > 0); await sleep(500);
    { const a = await get(H, kind), b = await get(B, kind); check(a.seats === b.seats && a.on && b.on, 'both see who sits where, the engine runs', `${a.seats} | ${b.seats}`); }
    await rec(H); await rec(B); await keys(B, { w: 1 }); await sleep(2400); await pic(`${kind}_guest_drives`, B); await pic(`${kind}_host_beside`, H); const go = await get(H, kind); await keys(B, { s: 1 }); await sleep(kind === 'car' ? 1100 : 900); await keys(B, {}); await sleep(900);
    { const a = smooth((await rows(H)).filter((r) => r[3] > 3)), b = smooth((await rows(B)).filter((r) => r[3] > 3)), p = await get(H, kind), q = await get(B, kind); check(go.v > 25, 'it goes', `${go.v} km/h on the host's side`); check(b.mean_mm < 40 && a.mean_mm < 60, 'smooth on both screens', { guest: b, host: a }); check(Math.hypot(p.x - q.x, p.z - q.z) < 0.2, 'same place when it stands', [p.x, q.x, p.z, q.z]); check(p.off < 1.6, 'the host sits in it', `${p.off} m from its middle`); }
    await H.evaluate((kind) => { const w = window.game.world, m = w.rides.list.find((r) => r.kind === kind).m; window.ram = 0; if (!window.counts) { window.counts = 1; w.events.on('ride', (e) => { if (e.act === 'ram') window.ram++; }); } void m; }, kind);
    await keys(B, {}); await B.evaluate((kind) => { const w = window.game.world, m = w.rides.list.find((r) => r.kind === kind).m; m.place(146, w.collision.groundAt(146, -128, 9), -128, Math.PI / 2); }, kind); await sleep(900); // (whoever drives says where it is)
    await H.evaluate((kind) => { const w = window.game.world, m = w.rides.list.find((r) => r.kind === kind).m; for (let i = 0; i < 6; i++) { const z = w.spawnAt('walker', m.x - Math.sin(m.yaw) * (14 + i * 3) + Math.cos(m.yaw) * (i % 3 - 1) * 0.5, m.y, m.z - Math.cos(m.yaw) * (14 + i * 3)); z.stunT = 99; } }, kind); await sleep(900);
    await keys(B, { w: 1 }); await sleep(3000); const v = await get(B, kind); await keys(B, { s: 1 }); await sleep(1100); await keys(B, {}); check(await H.evaluate(() => window.ram) >= 4, 'infected run over', `${await H.evaluate(() => window.ram)} of 6, still ${v.v} km/h`);
    // straight at a wall
    await sleep(900); await keys(B, { w: 0 }); const h0 = [(await get(H, kind)).hp, (await get(B, kind)).hp];
    const wall = await B.evaluate((kind) => { const w = window.game.world, m = w.rides.list.find((r) => r.kind === kind).m, C = w.collision, hit = {}; let best = null; for (let a = 0; a < 6.28; a += 0.1) { const s = Math.sin(a), c = Math.cos(a); if (!C.raycast(m.x, m.y + 0.9, m.z, -s, 0, -c, 40, hit, true)) continue; if (hit.dist > 14 && hit.dist < 38 && Math.abs(hit.nx * s + hit.nz * c) > 0.9 && (!best || hit.dist < best[1])) best = [a, hit.dist, hit.tag]; } if (best) { m.yaw = m.pyaw = best[0]; m.vx = -Math.sin(best[0]) * 13; m.vz = -Math.cos(best[0]) * 13; } return best; }, kind);
    await keys(B, { w: 1 }); await sleep(3200); await keys(B, {}); const a = await get(H, kind), b = await get(B, kind);
    check(a.ride && b.ride && a.tumble < 0 && b.tumble < 0, 'nobody is thrown out at a wall', { wall, v: b.v }); check(wall && (a.hp < h0[0] || a.car < 95) && Math.abs(a.hp - b.hp) < 2, 'but it costs (and people too, from 27 km/h straight on)', { before: h0, host: a.hp, guest: b.hp, car: [a.car, b.car] }); await pic(`${kind}_wall`, B);
    await keys(B, { s: 1 }); await sleep(1500); await keys(B, {}); await sleep(900); const c = await get(B, kind); check(Math.hypot(c.x - b.x, c.z - b.z) > 1, 'and it backs away again', `${Math.hypot(c.x - b.x, c.z - b.z).toFixed(1)} m`);
    await press(H, 'the host gets out', (g) => !g.ride); await sleep(400); await press(B, 'the guest gets out', (g) => !g.ride); await sleep(500);
    { const p = await get(H, kind), q = await get(B, kind); check(p.seats === q.seats && !/[1-9]/.test(p.seats) && !p.on, 'it stands empty', p.seats); check(p.off > 0.9 && q.off > 0.9, 'both stand beside it', [p.off, q.off]); }
    await put(140, -128, Math.PI / 2); await sleep(500); await beside(H, 1, 0.2); await press(H, 'the host drives', (g) => g.seat === 0); await sleep(700); await beside(B, -1, -0.8); await press(B, 'the guest gets in behind', (g) => g.ride && g.seat > 0);
    await keys(H, { w: 1, a: 0 }); await sleep(2000); await pic(`${kind}_guest_inside`, B); await keys(H, { s: 1 }); await sleep(1000); await keys(H, {}); await sleep(900); { const q = await get(B, kind); check(q.ride && q.off < 1.6, 'and is carried along', q); } await press(B, 'the guest gets out', (g) => !g.ride); await sleep(300); await press(H, 'the host gets out', (g) => !g.ride); await put(60, -124, Math.PI / 2); // (out of the way of the next)
  }
  t.log(bad ? `${bad} BAD` : 'ALL OK');
};
