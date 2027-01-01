/**
 * What the player sees at speed: strips with the game's own camera while the pilot rides, or while keys are held.
 *   --shots road,underpass,bends,grass,brake,tail,things,mob,wall   --v 30 (m/s)   --dt 0.1
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sheet } from './sheet.mjs';
export default async function ({ t, opt, put, run, kind }) {
  const want = (opt.shots ?? 'road,underpass,bends,brake,tail,things,mob,wall').split(','), dt = Number(opt.dt ?? 0.12), V = Number(opt.v ?? 30);
  await t.evaluate(() => { window.T.cam = null; const { w } = window.R; w.survivors.splice(0, w.survivors.length, ...w.survivors.filter((s) => s.kind === 'player')); });
  const start = async (x, z, yaw, v, y = 99) => {
    await put(x, z, yaw, y);
    await t.evaluate((yaw, v) => { const { g, r, p } = window.R, i = g.input; i.yaw = yaw; i.pitch = -0.13; i.sinceLook = 99; p.health = 100; window.R.pil = null; Object.assign(window.R.keys, { w: 0, s: 0, a: 0, d: 0, space: 0 }); window.T.step(40); }, yaw, v);
    await put(x, z, yaw, y);
    await t.evaluate((yaw, v) => { const m = window.R.r.m; m.vx = -Math.sin(yaw) * v; m.vz = -Math.cos(yaw) * v; window.R.g.rig.pace = Math.min(1, v / 27); }, yaw, v);
  };
  /** keys: an object, a function of time, or 'pilot' */
  const film = async (name, keys, secs, cols = 5, each = dt, w = 560) => {
    const dir = path.join(t.outDir, name); mkdirSync(dir, { recursive: true }); const files = [], log = [];
    for (let i = 0, n = Math.round(secs / each); i < n; i++) {
      const k = typeof keys === 'function' ? keys(i * each) : keys;
      const q = await t.evaluate((k, n) => {
        const R = window.R; if (k !== 'pilot') Object.assign(R.keys, { w: 0, s: 0, a: 0, d: 0, space: 0 }, k);
        for (let j = 0; j < n; j++) { if (k === 'pilot' && R.pil) R.pil.tick(R.keys); window.T.step(1); } window.T.step(1, 0);
        const m = R.r.m, h = R.g.rig.camera; return { d: window.game.engine.renderer.domElement.toDataURL('image/jpeg', 0.85), s: `${(i => i.toFixed(1))(m.x)},${m.z.toFixed(1)} ${(m.v * 3.6).toFixed(0)} km/h lean ${(m.lean * 57.3).toFixed(0)} slip ${(m.slip * 57.3).toFixed(0)} cam ${Math.hypot(h.position.x - m.x, h.position.z - m.z).toFixed(1)}/${(h.position.y - m.y).toFixed(2)} fov ${h.fov.toFixed(0)}${R.p.rideId ? '' : ' OFF'} things ${R.g.physics.loose.moving}` };
      }, k, Math.round(each * 60));
      const f = path.join(dir, `${String(i).padStart(3, '0')}.jpg`); writeFileSync(f, Buffer.from(q.d.split(',')[1], 'base64')); files.push(f); log.push(q.s);
    }
    sheet(files, path.join(t.outDir, `${name}.jpg`), cols, w); t.log(name + '\n   ' + log.join('\n   '));
  };
  const pilot = (route, top) => t.evaluate(async (route, top) => { const { Pilot, routes } = await import('/tools/test/ride/pilot.ts'), R = window.R, P = (await routes())[route]; R.pil = new Pilot(R.w, R.r, P, top); return P; }, route, top);
  /** the camera beside the machine: metres ahead, to the right, up; null: the game's own */
  const beside = (c) => t.evaluate((c) => { const T = window.T; if (!c) { T.cam = null; delete T.cam; T.cam = null; return; } Object.defineProperty(T, 'cam', { configurable: true, get: () => { const m = window.R.r.m, s = Math.sin(m.pyaw), k = Math.cos(m.pyaw), [f, r, u] = c; return [m.px - s * f + k * r, m.py + u, m.pz - k * f - s * r, m.px - s * 0.1, m.py + 0.75, m.pz - k * 0.1, 50]; }, set: () => Object.defineProperty(T, 'cam', { configurable: true, writable: true, value: null }) }); }, c);
  const W = Math.PI / 2;
  const shots = {
    road: async () => { await start(110, -125.4, W, V); await pilot('straight', V + 1); await film('road', 'pilot', 2.4); },
    underpass: async () => { await start(40, -115.6, W - 0.08, Math.min(V, 26), 3); await pilot('pesrd', V); await film('underpass', 'pilot', 2.4); },
bends: async () => { const P = await pilot('east', V), k = P.findIndex(([x, z]) => z < -138); const [a, b] = [P[k], P[k + 1]], yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])); await start(a[0], a[1], yaw, 12, 3); await t.evaluate(async (k, V) => { const { Pilot, routes } = await import('/tools/test/ride/pilot.ts'), R = window.R; R.pil = new Pilot(R.w, R.r, (await routes()).east.slice(k), V); }, k, V); await film('bends', 'pilot', 9.6, 7, 0.24, 420); },
    pose: async () => { for (const [n, c] of [['side', [0.3, 2.6, 0.9]], ['front', [3, 1.2, 1]]]) { await start(128, -126, W, V * 0.7); await beside(c); await film('pose_' + n, (s) => s < 0.7 ? { w: 1 } : s < 1.1 ? { w: 1, d: 1 } : s < 1.6 ? { w: 1, a: 1 } : { s: 1 }, 2.1, 4, 0.17, 640); await beside(null); } },
    brake: async () => { await start(126, -126.5, W, 30); await film('brake', (s) => s < 0.3 ? { w: 1 } : { s: 1 }, 2.2); },
    tail: async () => { await start(124, -126.5, W, 17); await film('tail', (s) => s < 0.3 ? { w: 1 } : s < 1.1 ? { space: 1, a: 1 } : { w: 1 }, 2.6); },
    things: async () => {
      const at = await t.evaluate((names) => { const L = window.R.g.physics.loose.items, R = window.R, C = window.R.w.collision, out = []; for (const i of L) { if (i.fixed || i.w.still || names && !names.includes(i.t.name)) continue; const g = C.groundAt(i.x, i.z, i.y + 0.3); if (Math.abs(i.y - g) > 1 || C.raycast(i.x, i.y + 0.6, i.z, 0, 1, 0, 30)) continue; for (let a = 0; a < 16; a++) { const y = a * Math.PI / 8, s = Math.sin(y), c = Math.cos(y); let ok = true; for (let d = -24; ok && d < 12; d += 0.7) for (const o of [-0.5, 0, 0.5]) { const x = i.x - s * d + c * o, z = i.z - c * d - s * o, h = C.groundAt(x, z, g + 2); if (R.w.rides.list.some((q) => Math.hypot(q.m.x - x, q.m.z - z) < 1.2) || Math.abs(h - g) > 1.3 || C.blockedBand(x, z, 0.35, h + 0.33, h + 1.5)) { ok = false; break; } }  if (ok) { let n = 0; for (const q of L) if (!q.fixed && Math.abs(q.y - g) < 1.2) { const f = -(q.x - i.x) * s - (q.z - i.z) * c, b = (q.x - i.x) * c - (q.z - i.z) * s; if (Math.abs(b) < 0.5 && f > -6 && f < 10) n++; } out.push([n, i.t.name, +i.x.toFixed(1), +i.z.toFixed(1), +y.toFixed(2), +g.toFixed(1)]); } } } return out.sort((a, b) => b[0] - a[0]).slice(0, 14); }, opt.names?.split(',') ?? null);
      t.log('things in free runs: ' + at.map((a) => a.join(' ')).join(' | '));
      let n = 0; const seen = []; for (const [, name, x, z, y, g] of at) { if (seen.some(([a, b]) => Math.hypot(a - x, b - z) < 6) || n > 1) continue; seen.push([x, z]); n++; await start(x + Math.sin(y) * 18, z + Math.cos(y) * 18, y, Math.min(V, 22), g + 2); await film(`things_${n}_${name}`, { w: 1 }, 1.9); }
    },
    scrape: async () => { await start(118, -125.5, W + 0.0, 22); await film('scrape', (s) => s < 0.35 ? { w: 1, a: 1 } : { w: 1 }, 2.4); },
    mob: async () => { await start(112, -126, W, V); await t.evaluate(() => { const { w, r } = window.R, s = Math.sin(r.m.yaw), c = Math.cos(r.m.yaw); w.zombies.length = 0; for (let i = 0; i < 9; i++) { const f = 14 + i * 4, a = ((i * 7) % 5 - 2) * 0.35, x = r.m.x - s * f + c * a, z = r.m.z - c * f - s * a; const q = w.spawnAt('walker', x, r.m.y, z); q.alerted = true; } window.R.n0 = w.zombies.length; }); t.log('infected: ' + (await t.evaluate(() => window.R.n0))); await film('mob', { w: 1 }, 1.9); await t.evaluate(() => { window.R.w.zombies.length = 0; }); },
  };
  for (const s of want) if (shots[s]) await shots[s]();
}
