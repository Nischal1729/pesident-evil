/**
 * Three and four wheels (--kind auto|car): can it be wedged for good, does a crowd stop it, can one always get out, what does a
 * blind driver do to it. --tries 60
 */
export default async function ({ t, kind, opt }) {
  const js = (f, ...a) => t.evaluate(f, ...a);
  // a driver without eyes: full throttle with the wheel held over, from places all over the campus; then half a minute of W/S to get out
  const R = await js(async (tries) => {
    const { terrainY } = await import('/src/world/terrain.ts'), { ROADS } = await import('/src/world/layout.ts'), { w, r, p, keys, ev } = window.R, C = w.collision, one = (v) => +v.toFixed(1);
    w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((s) => s.kind === 'player')); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, out = { tries: 0, freed: 0, shut: [], left: [], door: [], far: 0, under: 0, tilt: 0, nan: 0, hurt: 0 };
    const spots = ROADS.flatMap((q) => q.pts.map((a) => [a[0], a[1]])), said = []; const say = w.events.on('message', (e) => said.push(e.text));
    for (let n = 0; n < tries; n++) {
      const [x, z] = spots[Math.floor(rnd() * spots.length)], y = C.groundAt(x, z, terrainY(x, z) + 0.6); if (C.blockedBand(x, z, r.m.spec.body.long, y + 0.35, y + 1.6)) continue;
      window.R.put(x, z, rnd() * 6.28, y + 0.5); out.tries++; p.health = 100; r.on = true;
      for (let k = 0; k < 8; k++) { const a = rnd(); Object.assign(keys, { w: 1, s: 0, a: a < 0.33 ? 1 : 0, d: a > 0.66 ? 1 : 0, space: 0 }); window.R.fast(60); out.tilt = Math.max(out.tilt, Math.abs(r.m.lean)); }
      p.health = 100; r.hp = 100; r.fuel = 200; const m = r.m; if (!Number.isFinite(m.x + m.y + m.z + m.yaw)) { out.nan++; break; }
      out.under = Math.min(out.under, m.y - C.groundAt(m.x, m.z, m.y + 0.6)); out.far = Math.max(out.far, Math.hypot(m.x, m.z));
      // out again: back and forth, as somebody would who sees a wall
      const x0 = m.x, z0 = m.z; let ok = false, secs = 0; said.length = 0;
      for (let k = 0; k < 20 && !ok; k++) { Object.assign(keys, [{ w: 0, s: 1, a: 0, d: 0 }, { w: 1, s: 0, a: 0, d: 1 }, { w: 0, s: 1, a: 1, d: 0 }, { w: 1, s: 0, a: 0, d: 0 }, { w: 0, s: 1, a: 0, d: 1 }][k % 5]); for (let q = 0; q < 90 && !ok; q++) { window.R.fast(1); secs += 1 / 60; ok = Math.hypot(m.x - x0, m.z - z0) > 4; } }
      if (said.some((q) => /rock it free/.test(q))) out.freed++; if (!ok) out.left.push([one(x0), one(m.y), one(z0), 'from', Math.round(x), Math.round(z), 'now', one(m.x), one(m.y), one(m.z)]); else if (secs > 8) out.shut.push([one(x0), one(z0), one(secs)]);
      // and the door
      Object.assign(keys, { w: 0, s: 0, a: 0, d: 0, space: 1 }); window.R.fast(90); keys.space = 0; const at = [one(m.x), one(m.y), one(m.z)]; w.rides.dismount(p); const g = C.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5); if (Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < 0.5 || C.blockedBand(p.pos.x, p.pos.z, 0.25, g + 0.46, g + 1.7)) out.door.push(at);
    }
    return out;
  }, Number(opt.tries ?? 60));
  t.log('blind driver', JSON.stringify(R));
  // through a crowd: n infected on 25 m of road, from a start at speed and from a stand in the middle of them
  for (const [n, from, name] of [[14, 20, 'crowd ahead, at speed'], [30, 20, 'thick crowd ahead'], [18, 0, 'from a stand in the middle of them']]) {
    const o = await js(async (n, from) => {
      const { w, r, p, keys } = window.R; for (const z of w.zombies) z.alive = false; w.zombies.length = 0; window.R.put(140, -128, Math.PI / 2); r.on = true; p.health = 100; w.time += 5; const m = r.m;
      for (let i = 0; i < n; i++) { const z = from ? w.spawnAt('walker', 140 - from - (i % 10) * 2.2, 3.2, -128 + ((i * 7) % 5 - 2) * 0.9) : w.spawnAt('walker', 140 + Math.cos(i * 6.28 / n) * (2.6 + i % 3), 3.2, -128 + Math.sin(i * 6.28 / n) * (1.9 + i % 3)); z.target = p.id; }
      let low = 99, secs = 0, grab = 0; keys.w = from ? 1 : 0; if (!from) window.R.fast(60); keys.w = 1;
      for (; secs < 9 && m.x > 104; secs += 1 / 60) { window.R.fast(1); if (secs > 1.5) low = Math.min(low, m.v * 3.6); grab = Math.max(grab, r.grab ?? 0); if (!p.rideId) break; }
      keys.w = 0; const s = { secs: +secs.toFixed(1), in: !!p.rideId, slowest: Math.round(low), end: Math.round(m.v * 3.6), down: w.zombies.filter((z) => !z.alive).length, hp: Math.round(p.health), car: Math.round(r.hp), x: +m.x.toFixed(0) }; for (const z of w.zombies) z.alive = false; w.zombies.length = 0; return s;
    }, n, from);
    t.log(name.padEnd(36), JSON.stringify(o));
  }
  // standing still: how long until they drag the driver out
  t.log('standing, eight around it'.padEnd(36), JSON.stringify(await js(async () => { const { w, r, p } = window.R; window.R.put(130, -128, Math.PI / 2); p.health = 100; for (let i = 0; i < 8; i++) { const z = w.spawnAt('walker', 130 + Math.cos(i * 0.785) * 3.4, 3.2, -128 + Math.sin(i * 0.785) * 2.8); z.target = p.id; } let s = 0; for (; s < 20 && p.rideId; s += 1 / 60) window.R.fast(1); const o = { out: !p.rideId, after: +s.toFixed(1), hp: Math.round(p.health), at: [+(p.pos.x - r.m.x).toFixed(1), +(p.pos.z - r.m.z).toFixed(1)] }; for (const z of w.zombies) z.alive = false; w.zombies.length = 0; return o; })));
  // dry: pushed on foot
  t.log('pushed by hand'.padEnd(36), JSON.stringify(await js(async () => { const { w, r, p } = window.R; window.R.put(130, -128, Math.PI / 2); r.fuel = 0; r.need.length = 0; r.checked = true; r.on = false; w.rides.dismount(p); window.R.fast(30); const m = r.m, x = m.x; p.pos.set(m.x + m.spec.body.long + 0.5, m.y, m.z); p.prev.copy(p.pos); const o = w.rides.offer(p), said = o?.text; let n = 0; for (; n < 6; n++) { const q = w.rides.offer(p); if (q?.act !== 'push') break; w.rides.use(p, q); window.R.fast(45); p.pos.x = m.x + m.spec.body.long + 0.5; } return { said, times: n, moved: +(x - m.x).toFixed(1) }; })));
}
