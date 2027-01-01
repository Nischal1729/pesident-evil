/** The solid things that are light (world/topple.ts): how many and where; rides into some of each kind. --film 1 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, opt }) {
  const all = await t.evaluate(async () => { const { TOPPLE } = await import('/src/world/topple.ts'), { LOOSE } = await import('/src/world/loose.ts'), name = (i) => TOPPLE[i].set || LOOSE.find((q) => q.topple === i)?.name, by = {}; TOPPLE.forEach((q, i) => { (by[name(i)] ??= []).push(i); }); window.R.L = { TOPPLE, name }; return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v.length])); });
  t.log(JSON.stringify(all));
  const runs = await t.evaluate(() => {
    const { TOPPLE, name } = window.R.L, C = window.R.w.collision, out = {};
    TOPPLE.forEach((q, i) => {
      const n = name(i); if ((out[n]?.length ?? 0) > 2) return; const y = (q.prisms.length ? C.prisms[q.prisms[0]] : C.cyls[q.cyls[0]]).base, mine = new Set([...q.prisms.map((k) => C.prisms[k]), ...q.cyls.map((k) => C.cyls[k])]);
      for (const e of mine) e.enabled = false;
      for (let a = 0; a < 16; a++) { const yaw = a * Math.PI / 8, s = Math.sin(yaw), c = Math.cos(yaw); let ok = true; for (let d = -15; ok && d < 9; d += 0.6) for (const o of [-0.45, 0, 0.45]) { const x = q.x - s * d + c * o, z = q.z - c * d - s * o, h = C.groundAt(x, z, y + 1.5); if (Math.abs(h - y) > 1.2 || C.blockedBand(x, z, 0.3, h + 0.33, h + 1.5)) { ok = false; break; } } if (ok) { (out[n] ??= []).push([i, +q.x.toFixed(2), +q.z.toFixed(2), yaw, y]); break; } }
      for (const e of mine) e.enabled = true;
    });
    return out;
  });
  for (const [n, list] of Object.entries(runs)) for (const [i, x, z, yaw, y] of list) for (const v of [3, 8, 22]) {
    const r = await t.evaluate((i, x, z, yaw, y, v) => { const { w, r, p, keys } = window.R, T = window.R.L.TOPPLE[i]; window.R.put(x + Math.sin(yaw) * 9, z + Math.cos(yaw) * 9, yaw, y + 2); p.health = 100; Object.assign(keys, { w: 0, s: 0, a: 0, d: 0, space: 0 }); let low = 99; for (let k = 0; k < (v < 5 ? 300 : 90) && p.rideId; k++) { const m = r.m; if (m.v < v) keys.w = 1; else keys.w = 0; if (k < 2) { m.vx = -Math.sin(yaw) * v; m.vz = -Math.cos(yaw) * v; } window.R.fast(1); low = Math.min(low, m.v); } const o = { down: T.down, on: !!p.rideId, v: +low.toFixed(1), past: +((x - r.m.x) * Math.sin(yaw) + (z - r.m.z) * Math.cos(yaw)).toFixed(1) }; if (T.down) { T.down = false; for (const k of T.prisms) w.collision.prisms[k].enabled = true; for (const k of T.cyls) w.collision.cyls[k].enabled = true; } return o; }, i, x, z, yaw, y, v);
    t.log(`${n} (${x},${z}) at ${(v * 3.6).toFixed(0)} km/h: ${r.down ? 'flew' : 'stood'}, ${r.on ? 'still on' : 'FELL'}, slowest ${(r.v * 3.6).toFixed(0)}, ${r.past} m past`);
  }
  if (!opt.film) return;
  await t.evaluate(() => { window.T.cam = null; const { w } = window.R; w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((s) => s.kind === 'player')); });
  for (const n of opt.film === '1' ? ['barricade', 'bin', 'police_barrier', 'trashcan'] : opt.film.split(',')) {
    const a = runs[n]?.[0]; if (!a) continue; const [, x, z, yaw, y] = a, dir = path.join(t.outDir, n), files = []; mkdirSync(dir, { recursive: true });
    await t.evaluate((x, z, yaw, y) => { const { g, p, keys } = window.R, i = g.input; window.R.put(x + Math.sin(yaw) * 13, z + Math.cos(yaw) * 13, yaw, y + 2); p.health = 100; i.yaw = yaw; i.pitch = -0.13; i.sinceLook = 99; Object.assign(keys, { w: 0, s: 0 }); window.T.step(40); window.R.put(x + Math.sin(yaw) * 13, z + Math.cos(yaw) * 13, yaw, y + 2); const m = window.R.r.m; m.vx = -Math.sin(yaw) * 17; m.vz = -Math.cos(yaw) * 17; keys.w = 1; window.T.step(24); }, x, z, yaw, y);
    for (let i = 0; i < 12; i++) { const d = await t.evaluate(() => { window.T.step(5); window.T.step(1, 0); return window.game.engine.renderer.domElement.toDataURL('image/jpeg', 0.85); }); const f = path.join(dir, `${String(i).padStart(3, '0')}.jpg`); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); files.push(f); }
    sheet(files, path.join(t.outDir, `${n}.jpg`), 4, 560);
  }
}
