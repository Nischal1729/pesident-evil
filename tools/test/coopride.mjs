/**
 * Two-wheelers with two real players over the real connection: getting on, driving without lag, how smooth the other one sees
 * it, a player behind, infected, things knocked over, a fall, leaving while riding, joining late.
 *   node tools/test/run.mjs tools/test/coopride.mjs --out media/out/coopride [--pics 1] [--lag 70]   (lag: ms each way, with jitter and 2 % of the packets lost)
 */
export const options = { size: '960x540', quality: 'low', chromeArgs: ['--disable-features=WebRtcHideLocalIpsWithMdns'] };
export const loop = () => { window.requestAnimationFrame = () => 0; const g = window.game; let last = 0; setInterval(() => { const n = performance.now(); if (n - last > 14) { last = n; try { g.loop(n); } catch (e) { console.error(String(e.stack ?? e)); } } }, 8); };
export const arm = async (lag) => {
  if (+lag) { const c = window.game.coop, L = Object.getPrototypeOf(c.link ?? [...c.members.values()].find((m) => m.link).link); for (const k of ['sendText', 'sendBinary']) { const f = L[k]; L[k] = function (b) { const q = typeof b === 'string' ? b : b.slice(0); setTimeout(() => f.call(this, q), +lag); }; } const f = L.sendFast; L.sendFast = function (b) { if (Math.random() < 0.02) return; const q = b.slice(0); setTimeout(() => f.call(this, q), +lag + Math.random() * 20); }; }
  const g = window.game, w = g.world, K = window.K = { w: 0, s: 0, a: 0, d: 0, e: 0, ep: 0, space: 0, fire: 0, aim: 0, yaw: null, x: null };
  const { TOPPLE } = await import('/src/world/topple.ts'); window.TOPPLE = TOPPLE;
  Object.defineProperty(g.input, 'locked', { get: () => true, set: () => {} }); g.input.requestLock = () => {}; g.pause = () => {};
  const { emptyInput } = await import('/src/core/Input.ts');
  g.input.sample = (o) => { g.input.sinceLook += 1 / 60; Object.assign(o, emptyInput()); o.moveZ = K.w - K.s; o.moveX = K.d - K.a; if (K.to) window.pilot?.(o); o.brake = !!K.space; o.interact = !!K.e; o.interactPressed = !!K.ep; K.ep = 0; o.fire = !!K.fire; o.aim = !!K.aim; if (K.yaw !== null) g.input.yaw = K.yaw; o.yaw = g.input.yaw; o.pitch = g.input.pitch; return o; };
  window.REC = null; window.EV = []; w.events.on('ride', (e) => EV.push([Math.round(performance.now()), e.act, e.playerId, +e.v.toFixed(1)])); window.MSG = []; const m = g.hud.message.bind(g.hud); g.hud.message = (t, k) => { MSG.push(t); m(t, k); };
  // (a page behind another one draws nothing: the host's rows are taken from its ticks, with the time of the game)
  const host = w.role === 'host', O = host ? w : g.hud, up = (host ? w.update : g.hud.update).bind(O), note = (...a) => { up(...a); const R = window.REC; if (R) { const r = w.rides.list.find((q) => q.id === R.id), p = w.player, al = host ? 1 : g.acc / g.fixed, m = r.m; R.rows.push([host ? w.time * 1000 : performance.now() + performance.timeOrigin, m.px + (m.x - m.px) * al, m.pz + (m.z - m.pz) * al, m.speed, m.yaw, p.pos.x, p.pos.z, m.x, m.z]); } };
  if (host) w.update = note; else g.hud.update = note;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const info = () => { const w = window.game.world, p = w.player; return { me: p && [+p.pos.x.toFixed(2), +p.pos.y.toFixed(2), +p.pos.z.toFixed(2)], ride: p?.rideId, seat: p?.anim.mount?.seat, tumble: +(p?.tumbleT ?? 0).toFixed(2), hp: Math.round(p?.health ?? 0), rides: w.rides.list.map((r) => ({ id: r.id, k: r.kind, need: r.need.join('+'), x: +r.m.x.toFixed(2), z: +r.m.z.toFixed(2), v: +r.m.speed.toFixed(1), lie: r.m.lie, on: r.on, seats: r.seats.join('/'), fuel: +r.fuel.toFixed(0), hp: +r.hp.toFixed(0), known: r.known })), felled: w.shared.felled.length, down: window.TOPPLE?.filter((t) => t.down).length }; };
/** how far the drawn positions are from an even movement (mm), and the largest step back or jump */
export const smooth = (rows) => { let s = 0, n = 0, most = 0; for (let i = 2; i < rows.length - 2; i++) { const [a, b, c] = [rows[i - 2], rows[i], rows[i + 2]], k = (b[0] - a[0]) / (c[0] - a[0] || 1), e = Math.hypot(b[1] - a[1] - (c[1] - a[1]) * k, b[2] - a[2] - (c[2] - a[2]) * k); s += e; n++; most = Math.max(most, e); } return { frames: rows.length, mean_mm: Math.round((s / n) * 1000), most_mm: Math.round(most * 1000), top_kmh: Math.round(Math.max(...rows.map((r) => r[3])) * 3.6) }; };

export default async (t, opt = {}) => {
  let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; t.log(`${ok ? 'ok  ' : 'BAD '} ${what}`, typeof more === 'string' ? more : JSON.stringify(more)); };
  const open = async () => { const B = await t.browser.newPage(); B.setDefaultTimeout(180000); B.on('pageerror', (e) => t.errors.push(`client pageerror: ${e.message}`)); B.on('console', (m) => { if (m.type() === 'error') t.errors.push(`client: ${m.text()}`); }); await B.goto(t.url, { waitUntil: 'domcontentloaded' }); await B.waitForFunction(() => window.game?.menu?.current === 'main', { polling: 200 }); await B.evaluate(loop); return B; };
  const pic = async (n, p) => { if (!opt.pics) return; await p.bringToFront(); await sleep(500); await p.screenshot({ path: `${t.outDir}/${n}.jpg`, type: 'jpeg', quality: 85 }); };
  if (opt.pics) t.log('(pictures take time while somebody drives: what is measured while riding means nothing in this run)');
  await t.ready(); let B = await open(); await t.evaluate(loop); const H = t.page;
  await H.evaluate(() => window.game.hostRoom()); await H.waitForFunction(() => window.game.coop?.code, { polling: 100, timeout: 60000 });
  const code = await H.evaluate(() => window.game.coop.code), join = async (P, name) => { await P.evaluate((c, n) => { window.game.profile.name = n; window.game.joinRoom(c); }, code, name); };
  await join(B, 'Guest'); for (let i = 0; i < 60 && !(await H.evaluate(() => window.game.coop.members.size)); i++) await sleep(1000);
  await H.evaluate(() => { window.game.startCoopGame({ mode: 'endless', difficulty: 'core' }); const w = window.game.world; w.state = 'rest'; w.stateT = 1e9; });
  await B.waitForFunction(() => window.game.world?.player && window.game.coop.ready && window.game.world.rides.list.length, { polling: 100, timeout: 90000 });
  await H.evaluate(arm, opt.lag ?? 0); await B.evaluate(arm, opt.lag ?? 0); await sleep(1500);
  const a = await H.evaluate(info), b = await B.evaluate(info);
  check(JSON.stringify(a.rides.map((r) => [r.id, r.k, r.need, r.x.toFixed(1), r.z.toFixed(1)])) === JSON.stringify(b.rides.map((r) => [r.id, r.k, r.need, r.x.toFixed(1), r.z.toFixed(1)])), 'both have the same machines', b.rides.map((r) => `${r.k}:${r.need || 'ready'}`).join(' '));

  const beside = (P, id, side = 1) => P.evaluate((id, side) => { const w = window.game.world, m = w.rides.list.find((r) => r.id === id).m, p = w.player; p.pos.set(m.x + Math.cos(m.yaw) * 0.8 * side, m.y + 0.02, m.z - Math.sin(m.yaw) * 0.8 * side); p.prev.copy(p.pos); p.vel.set(0, 0, 0); }, id, side);
  const press = async (P, what, ok, ms = 4000) => { if (P === B) await there(); const t0 = Date.now(); await P.evaluate(() => { K.ep = 1; }); while (Date.now() - t0 < ms) { if (await P.evaluate(ok)) { check(true, what, `${Date.now() - t0} ms`); return true; } await sleep(15); } check(false, what, await P.evaluate(() => [window.MSG.slice(-3), window.game.world.getInteract?.(window.game.world.player)?.prompt])); return false; };
  const keys = (P, k) => P.evaluate((k) => Object.assign(window.K, { w: 0, s: 0, a: 0, d: 0, space: 0, to: null }, k), k);
  /** brakes, stands, gets off */
  const off = async (P) => {
    await keys(P, { s: 0.45 }); const on = (v) => P.evaluate((v) => { const w = window.game.world, r = w.rides.of(w.player); return !!r && r.m.speed > v; }, v), rides = () => P.evaluate(() => !!window.game.world.player.rideId);
    for (let i = 0; i < 80 && await on(0.6); i++) await sleep(100);
    await keys(P, {}); for (let k = 0; k < 4 && await rides(); k++) { await P.evaluate(() => { window.K.ep = 1; }); for (let i = 0; i < 20 && await rides(); i++) await sleep(60); }
    await sleep(300);
  };
  /** the host puts a machine somewhere (nobody on it) */
  const put = (id, x, z, yaw, y = 9) => H.evaluate((id, x, z, yaw, y) => { const w = window.game.world, r = w.rides.list.find((q) => q.id === id); r.m.place(x, w.collision.groundAt(x, z, y), z, yaw); r.m.lie = 0; r.m.lean = 0; r.fuel = 200; r.hp = 100; for (const z of w.zombies) z.alive = false; w.zombies.length = 0; for (const p of w.players) { p.health = p.maxHealth = 100; p.downed = false; } }, id, x, z, yaw, y).then(() => B.isClosed?.() ? null : B.waitForFunction((id, x, z) => { const m = window.game.world.rides.list.find((r) => r.id === id)?.m; return m && Math.hypot(m.x - x, m.z - z) < 0.2 && m.speed < 0.1; }, { polling: 20, timeout: 8000 }, id, x, z)).catch(() => t.log('(the guest does not see the machine where it was put)'));
  /** the host knows where the guest stands */
  const there = async () => { const [x, , z] = (await B.evaluate(info)).me; await H.waitForFunction((x, z) => { const p = window.game.world.players[1]; return p && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.3; }, { polling: 20, timeout: 8000 }, x, z).catch(() => t.log('(the host does not see the guest)')); };

  // ---- the guest drives
  const id = a.rides.find((r) => r.k === 'classic' && !r.need).id;
  await put(id, 118, -125.4, Math.PI / 2); await sleep(400); await beside(B, id); await sleep(350);
  await press(B, 'guest gets on', () => !!window.game.world.player.rideId);
  await B.waitForFunction((id) => window.game.world.rides.list.find((r) => r.id === id).on, { polling: 50, timeout: 6000 }, id).then(() => check(true, 'engine runs on the guest\'s side'), () => check(false, 'engine runs on the guest\'s side'));
  await sleep(500); check(await H.evaluate((id) => window.game.world.rides.list.find((r) => r.id === id).on, id), 'and on the host\'s');
  const rec = (P) => P.evaluate((id) => { window.REC = { id, rows: [] }; }, id), got = (P) => P.evaluate(() => { const r = window.REC.rows; window.REC = null; return r; });
  await rec(H); await rec(B); const d0 = await B.evaluate(() => { window.K.w = 1; return performance.now() + performance.timeOrigin; });
  await sleep(2600); await pic('guest_drives_seen_by_host', H); await keys(B, { s: 1 }); await sleep(1600); await keys(B, {});
  const rh = await got(H), rb = await got(B), first = rb.find((r) => r[0] > d0 && r[3] > 0.15);
  check(first && first[0] - d0 < 120, 'it answers the key on the guest\'s side', `${first ? Math.round(first[0] - d0) : '?'} ms`);
  const ms = smooth(rb.filter((r) => r[3] > 3)), sh = smooth(rh.filter((r) => r[3] > 3)); check(ms.mean_mm < 40, 'smooth on its own screen', ms); check(sh.mean_mm < 60 && sh.most_mm < 400, 'smooth on the other screen', sh);
  { let most = 0; for (const r of rh) { let d = 9; for (let i = 1; i < rb.length; i++) { const p = rb[i - 1], q = rb[i], L = Math.hypot(q[1] - p[1], q[2] - p[2]) || 1, k = Math.max(0, Math.min(1, ((r[1] - p[1]) * (q[1] - p[1]) + (r[2] - p[2]) * (q[2] - p[2])) / (L * L))); d = Math.min(d, Math.hypot(p[1] + (q[1] - p[1]) * k - r[1], p[2] + (q[2] - p[2]) * k - r[2])); } most = Math.max(most, d); } check(most < 0.35, 'the other one sees the same way', `off by ${most.toFixed(2)} m at most`); }
  await sleep(700); { const p = (await H.evaluate(info)).rides.find((r) => r.id === id), q = (await B.evaluate(info)).rides.find((r) => r.id === id); check(Math.hypot(p.x - q.x, p.z - q.z) < 0.15, 'same place when it stands', { host: [p.x, p.z], guest: [q.x, q.z], fuel: [p.fuel, q.fuel] }); }

  // ---- the host gets on behind, then they go
  await beside(H, id, -1); await sleep(200); await press(H, 'host gets on behind', () => window.game.world.player.anim.mount?.seat === 1);
  await sleep(600); check((await B.evaluate(info)).rides.find((r) => r.id === id).seats === '2/1' || (await B.evaluate((id) => window.game.world.rides.list.find((r) => r.id === id).seats.every(Boolean), id)), 'the guest sees somebody behind');
  await rec(H); await keys(B, { w: 1 }); await sleep(1500); await pic('guest_drives_host_behind', B); await pic('host_behind', H); const q1 = await H.evaluate(info); await keys(B, { s: 1 }); await sleep(1300); await keys(B, {}); const rp = await got(H);
  { let far = 0; for (const r of rp) far = Math.max(far, Math.hypot(r[5] - r[7], r[6] - r[8])); check(far < 0.6, 'whoever sits behind stays on the seat', `${far.toFixed(2)} m from its middle`); check(smooth(rp.filter((r) => r[3] > 3)).mean_mm < 60, 'and is carried smoothly', smooth(rp.filter((r) => r[3] > 3))); void q1; }
  await sleep(500); await press(H, 'host gets off again', () => !window.game.world.player.rideId);

  // ---- infected in front
  await put(id, 118, -125.4, Math.PI / 2); await sleep(100);
  await keys(B, {}); await off(B); await put(id, 118, -125.4, Math.PI / 2); await sleep(500); await beside(B, id); await sleep(300); await press(B, 'guest on again', () => !!window.game.world.player.rideId);
  await H.evaluate((id) => { const w = window.game.world, m = w.rides.list.find((r) => r.id === id).m; w.player.pos.set(125, 3.2, -130); window.ram = 0; w.events.on('ride', (e) => { if (e.act === 'ram') window.ram++; }); for (let i = 0; i < 5; i++) { const z = w.spawnAt('walker', m.x - 17 - i * 3.5, m.y, m.z + (i % 2 ? 0.15 : -0.15)); z.stunT = 99; } }, id);
  await sleep(1300); await B.evaluate(() => { window.ram = 0; window.game.world.events.on('ride', (e) => { if (e.act === 'ram') window.ram++; }); }); await keys(B, { w: 1 }); await sleep(3100); await pic('guest_ran_them_over', B); await keys(B, { s: 1 }); await sleep(1000); await keys(B, {});
  { const h = await H.evaluate(() => ({ ram: window.ram, down: window.game.world.zombies.filter((z) => !z.alive).length, kills: window.game.world.players.map((p) => p.kills).join('/') })), g = await B.evaluate(() => window.ram); check(h.ram >= 3 && g >= 3 && Math.abs(h.ram - g) <= 1, 'infected run over', { host: h, feltByGuest: g }); }

  // ---- something light in the way
  const way = await H.evaluate(() => { const w = window.game.world, C = w.collision; for (let i = 0; i < TOPPLE.length; i++) { const q = TOPPLE[i]; if (q.down || !q.set || Math.abs(C.groundAt(q.x, q.z, 99) - C.groundAt(q.x + 1, q.z, 99)) > 0.3) continue; const mine = [...q.prisms.map((k) => C.prisms[k]), ...q.cyls.map((k) => C.cyls[k])], y = (q.prisms.length ? C.prisms[q.prisms[0]] : C.cyls[q.cyls[0]]).base; for (const e of mine) e.enabled = false; let r = null; for (let k = 0; k < 16 && !r; k++) { const yaw = k * Math.PI / 8, s = Math.sin(yaw), c = Math.cos(yaw); let ok = true; for (let d = -14; ok && d < 7; d += 0.6) for (const o of [-0.45, 0, 0.45]) { const x = q.x - s * d + c * o, z = q.z - c * d - s * o; if (Math.abs(C.groundAt(x, z, y + 1) - y) > 0.25 || C.blockedBand(x, z, 0.35, y + 0.4, y + 1.5)) { ok = false; break; } } if (ok) r = [i, q.x + s * 11, q.z + c * 11, yaw, y]; } for (const e of mine) e.enabled = true; if (r) return r; } return null; });
  if (way) { await off(B); await put(id, way[1], way[2], way[3], way[4] + 1); await sleep(500); await beside(B, id); await sleep(300); await press(B, 'guest on again', () => !!window.game.world.player.rideId); await keys(B, { w: 1 }); await sleep(2600); await keys(B, { s: 1 }); await sleep(900); await keys(B, {}); const h = await H.evaluate((i) => [TOPPLE[i].down, window.game.world.shared.felled.includes(i)], way[0]), g = await B.evaluate((i) => TOPPLE[i].down, way[0]); check(h[0] && h[1] && g, 'what it knocks over is down for both', { host: h, guest: g }); } else t.log('(nothing light with room in front of it found)');

  // ---- the guest gets one going that lacks something
  { const fast = a.rides.find((r) => r.need).id, hold = async (ms) => { await there(); await B.evaluate(() => { window.K.e = 1; window.K.ep = 1; }); await sleep(ms); await B.evaluate(() => { window.K.e = 0; }); await sleep(250); }, go = async (P, id) => { await off(P); await beside(P, id); await sleep(300); };
    await go(B, fast); await hold(900);
    for (const g of ['plug', 'petrol']) { await B.evaluate((g) => { const w = window.game.world, t = Object.values(w.shared.things).find((t) => t.glow && (g === 'plug' ? /spark plug/i : /petrol/i).test(t.label)); if (!t) return; w.player.pos.set(t.pos[0] + 0.6, t.pos[1] + 0.05, t.pos[2] + 0.3); w.player.vel.set(0, 0, 0); window.game.input.yaw = Math.atan2(0.6, 0.3); }, g); await sleep(300); await hold(1700); }
    const bag = await B.evaluate(() => window.game.world.shared.garage); await go(B, fast); await hold(2100); await hold(2300);
    const n = (await H.evaluate(info)).rides.find((r) => r.id === fast), m = (await B.evaluate(info)).rides.find((r) => r.id === fast); check(!n.need && !m.need && m.fuel > 50, 'the guest gets the one going that lacks plug and petrol', { bag: [bag?.plug, bag?.petrol], host: n.need, guest: m.need, fuel: m.fuel, said: await B.evaluate(() => window.MSG.slice(-5)) }); }

  // ---- a fall, somebody behind
  await off(B); const wall = await H.evaluate(() => { const C = window.game.world.collision; for (const q of C.prisms) { if (!q.enabled || q.height < 2.5 || q.tag === 'terrain' || q.ramp) continue; for (let i = 0; i < q.n; i++) { const ax = q.pts[i * 2], az = q.pts[i * 2 + 1], j = (i + 1) % q.n, bx = q.pts[j * 2], bz = q.pts[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < 5 || Math.abs(ax) > 140 || Math.abs(az) > 190) continue; const mx = (ax + bx) / 2, mz = (az + bz) / 2; for (const g of [1, -1]) { const nx = (-(bz - az) / L) * g, nz = ((bx - ax) / L) * g, y = C.groundAt(mx + nx * 2, mz + nz * 2, 99); let ok = y > q.base - 0.3 && y < q.base + 0.6; for (let d = 1; ok && d < 25; d += 0.6) for (const o of [-0.5, 0, 0.5]) { const x = mx + nx * d + nz * o, z = mz + nz * d - nx * o; if (Math.abs(C.groundAt(x, z, y + 1) - y) > 0.15 || C.blockedBand(x, z, 0.4, y + 0.4, y + 1.6)) { ok = false; break; } } if (ok) return [mx + nx * 23, mz + nz * 23, Math.atan2(nx, nz), y]; } } } return null; }); t.log('wall', JSON.stringify(wall));
  await put(id, wall[0], wall[1], wall[2], wall[3] + 1); await sleep(500); await beside(B, id); await sleep(300); await press(B, 'guest on again', () => !!window.game.world.player.rideId); await beside(H, id, -1); await sleep(300); await press(H, 'host behind', () => window.game.world.player.anim.mount?.seat === 1); await sleep(700);
  const ev0 = await H.evaluate(() => { window.EV.length = 0; return performance.now() + performance.timeOrigin; }); void ev0; await B.evaluate(() => { window.EV.length = 0; window.fell = 0; const w = window.game.world; const iv = setInterval(() => { if (w.player.tumbleT >= 0 && !window.fell) { window.fell = performance.now() + performance.timeOrigin; clearInterval(iv); } }, 5); }); await H.evaluate(() => { window.fell = 0; window.gone = 0; const w = window.game.world, iv = setInterval(() => { if (w.player.tumbleT >= 0 && !window.fell) { window.fell = performance.now() + performance.timeOrigin; clearInterval(iv); } }, 5); });
  await keys(B, { w: 1 }); for (let i = 0; i < 60 && !(await B.evaluate(() => window.fell)); i++) await sleep(100); await pic('fall_guest', B); await sleep(300); const f = [await B.evaluate(() => window.fell), await H.evaluate(() => window.fell)]; await keys(B, {});
  check(f[0] && f[1], 'a fall throws both', f[0] && f[1] ? `the host ${Math.round(f[1] - f[0])} ms later` : f); await sleep(4200);
  { const h = await H.evaluate(info), g = await B.evaluate(info), p = h.rides.find((r) => r.id === id), q = g.rides.find((r) => r.id === id); const hp = await H.evaluate(() => window.game.world.players.map((s) => `${s.name} ${Math.round(s.health)} ride ${s.rideId} tumble ${s.tumbleT.toFixed(1)}`)); check(Math.hypot(p.x - q.x, p.z - q.z) < 0.1 && p.lie === q.lie && p.lie && !h.ride && !g.ride && h.tumble < 0 && g.tumble < 0, 'it lies in the same place, both are on their feet', { host: [p.x, p.z, p.lie], guest: [q.x, q.z, q.lie], hp, events: await H.evaluate(() => window.EV.map((e) => e[1]).join(' ')), guestEvents: await B.evaluate(() => window.EV.map((e) => e[1]).join(' ')) }); }
  await pic('after_the_fall', H);

  // ---- the guest picks it up, the host drives, the guest behind
  await B.evaluate((id) => { const w = window.game.world, m = w.rides.list.find((r) => r.id === id).m; w.player.pos.set(m.x + 0.9, m.y, m.z + 0.3); }, id); await sleep(300); await B.evaluate(() => { window.K.e = 1; window.K.ep = 1; }); await sleep(1500); await B.evaluate(() => { window.K.e = 0; }); check(!(await B.evaluate((id) => window.game.world.rides.list.find((r) => r.id === id).m.lie, id)), 'the guest picks it up');
  await put(id, 118, -125.4, Math.PI / 2); await sleep(400); await beside(H, id); await press(H, 'host drives', () => window.game.world.player.anim.mount?.seat === 0); await beside(B, id, -1); await sleep(400); await press(B, 'guest gets on behind', () => window.game.world.player.anim.mount?.seat === 1); await sleep(700);
  // (from the seat the guest shoots at one that stands beside the road)
  await H.evaluate((id) => { const w = window.game.world, m = w.rides.list.find((r) => r.id === id).m, c = Math.cos(m.yaw), s = Math.sin(m.yaw); for (const z of w.zombies) z.alive = false; w.zombies.length = 0; const z = window.Z = w.spawnAt('walker', m.x - s * 5 + c * 2, m.y, m.z - c * 5 - s * 2); z.stunT = 99; window.hp0 = z.health; }, id);
  await sleep(500); await B.evaluate(() => { const w = window.game.world, p = w.player, z = w.zombies.find((q) => q.alive), g = window.game; if (!z) return; const dx = z.pos.x - p.pos.x, dz = z.pos.z - p.pos.z; window.K.yaw = Math.atan2(-dx, -dz); g.input.pitch = -0.02; window.K.aim = 1; }); await sleep(700);
  for (let i = 0; i < 6; i++) { await B.evaluate(() => { const w = window.game.world, z = w.zombies.find((q) => q.alive), g = window.game, c = g.engine.camera.position; if (!z) return; const dx = z.pos.x - c.x, dz = z.pos.z - c.z, dy = z.pos.y + 1.15 - c.y; window.K.yaw = Math.atan2(-dx, -dz); g.input.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }); await sleep(150); } // (what the cross points at, from where the camera stands)
  for (let i = 0; i < 8; i++) { await B.evaluate(() => { window.K.fire = 1; }); await sleep(120); await B.evaluate(() => { window.K.fire = 0; }); await sleep(200); } await pic('guest_shoots_from_behind', B); await pic('seen_by_the_driver', H);
  check(await H.evaluate(() => window.Z.health < window.hp0), 'the guest shoots from the back seat', await H.evaluate(() => `${Math.round(window.hp0)} → ${Math.round(window.Z.health)}`)); await B.evaluate(() => { window.K.aim = 0; window.K.yaw = null; });
  await rec(B); await H.evaluate((n) => Object.assign(window.K, n), { w: 1 }); await sleep(2200); await pic('guest_behind', B); await keys(H, { s: 1 }); await sleep(1500); await keys(H, {});
  { const r = await got(B), s = smooth(r.filter((q) => q[3] > 3)); let far = 0; for (const q of r) far = Math.max(far, Math.hypot(q[5] - q[7], q[6] - q[8])); check(s.mean_mm < 60 && far < 0.6, 'the guest is carried smoothly', { ...s, far: +far.toFixed(2) }); }
  await sleep(300); await press(B, 'guest gets off', () => !window.game.world.player.rideId); await off(H);

  // ---- leaving while riding, joining late
  await put(id, 118, -125.4, Math.PI / 2); await sleep(400); await beside(B, id); await sleep(300); await press(B, 'guest on again', () => !!window.game.world.player.rideId); await keys(B, { w: 1 }); await sleep(2500); await B.close(); await sleep(1500); { const v = (await H.evaluate(info)).rides.find((r) => r.id === id).v; check(v < 0.5, 'gone without a word: it comes to a stop', `${v} m/s after 1.5 s`); } await sleep(6000);
  { const h = await H.evaluate(info), p = h.rides.find((r) => r.id === id); check(p.seats === '0/0' && p.v < 0.1 && !p.on, 'gone while riding: it is free for others', p); }
  await put(id, 118, -125.4, Math.PI / 2); await sleep(300); await beside(H, id); await press(H, 'host rides', () => window.game.world.player.anim.mount?.seat === 0);
  B = await open(); await join(B, 'Late'); await B.waitForFunction(() => window.game.world?.player && window.game.coop.ready && window.game.world.rides.list.length, { polling: 100, timeout: 120000 }); await B.evaluate(arm, opt.lag ?? 0); await sleep(2000);
  { const h = await H.evaluate(info), g = await B.evaluate(info); const p = h.rides.find((r) => r.id === id), q = g.rides.find((r) => r.id === id); check(q && q.seats === p.seats && Math.hypot(p.x - q.x, p.z - q.z) < 0.1 && g.down === h.down && g.rides.length === h.rides.length, 'whoever joins late finds everything as it is', { host: [p.seats, h.down], late: [q?.seats, g.down] }); await pic('late', B); }
  const late = a.rides.find((r) => r.id !== id && !r.need).id; await beside(B, late); await sleep(400); await press(B, 'and can ride', () => !!window.game.world.player.rideId); await keys(B, { w: 1 }); let v = 0; for (let i = 0; i < 80 && v < 3; i++) { await sleep(100); v = (await H.evaluate(info)).rides.find((r) => r.id === late).v; } check(v > 2, 'and drives off'); await pic('both_ride', H);
  t.log(bad ? `${bad} BAD` : 'ALL OK');
};
