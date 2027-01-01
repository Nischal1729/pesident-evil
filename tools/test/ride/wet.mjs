import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { sheet } from './sheet.mjs';
/** Pictures of what the wheels throw up on wet ground and of the sparks along a wall. --tod 0.05 [--v 25] */
export default async function ({ t, put, opt }) {
  const files = [], v = +(opt.v ?? 18);
  const shot = async (name) => { const d = await t.evaluate(() => { window.T.step(1, 0); return window.game.engine.renderer.domElement.toDataURL('image/jpeg', 0.9); }); const f = path.join(t.outDir, name + '.jpg'); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); files.push(f); };
  const cam = (side, back, up, aim = 0.5, fov = 45) => t.evaluate((side, back, up, aim, fov) => { const m = window.R.r.m, s = Math.sin(m.yaw), c = Math.cos(m.yaw); window.T.cam = [m.x + c * side + s * back, m.y + up, m.z - s * side + c * back, m.x, m.y + aim, m.z, fov]; }, side, back, up, aim, fov);
  await t.evaluate(() => { const w = window.game.world; w.env.rain = 0.9; w.env.step = () => {}; });
  await t.step(120);
  for (const [name, side, back, up] of [['behind', 1.2, 3.6, 0.9], ['side', 3.6, 1.2, 0.7], ['own', null]]) {
    await put(94, -124, 1.5); await t.step(20); await t.evaluate((v) => { const { r } = window.R; r.on = true; r.m.vx = -Math.sin(r.m.yaw) * v; r.m.vz = -Math.cos(r.m.yaw) * v; window.R.keys.w = 1; }, v);
    for (let i = 0; i < 4; i++) { await t.evaluate(() => window.T.step(9)); if (side !== null) await cam(side, back, up); else await t.evaluate(() => { window.T.cam = null; }); await shot(`wet_${name}_${i}`); }
  }
  await t.evaluate(() => { window.game.world.env.rain = 0; });
  // along the wall wall.mjs found: a long one beside flat ground
  const W = await t.evaluate(() => { const { w } = window.R, C = w.collision; let best = null; for (const q of C.prisms) { if (!q.enabled || q.height < 2.5 || q.tag === 'terrain' || q.ramp) continue; for (let i = 0; i < q.n; i++) { const ax = q.pts[i * 2], az = q.pts[i * 2 + 1], j = (i + 1) % q.n, bx = q.pts[j * 2], bz = q.pts[j * 2 + 1], L = Math.hypot(bx - ax, bz - az); if (L < 14) continue; for (const sg of [1, -1]) { const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * sg, nz = ux * sg; let y = C.groundAt(ax + ux * 2 + nx * 1, az + uz * 2 + nz * 1, q.base + 1.2), ok = q.base < y + 0.3 && q.base + q.height > y + 1.5; for (let d = 1; d < L - 1 && ok; d += 1) for (const e of [0.6, 1.5, 2.6, 3.8]) { const x = ax + ux * d + nx * e, z = az + uz * d + nz * e, g = C.groundAt(x, z, y + 0.4); if (Math.abs(g - y) > 0.12 || C.blockedBand(x, z, 0.3, g + 0.3, g + 1.6)) { ok = false; break; } } if (ok && (!best || L > best.L)) best = { ax, az, ux, uz, nx, nz, L, y }; } } } return best; });
  if (W) for (const deg of [8, 14]) {
    const a = deg * Math.PI / 180, dx = W.ux * Math.cos(a) - W.nx * Math.sin(a), dz = W.uz * Math.cos(a) - W.nz * Math.sin(a), yaw = Math.atan2(-dx, -dz);
    await put(W.ax + W.ux * 3 + W.nx * 0.8, W.az + W.uz * 3 + W.nz * 0.8, yaw, W.y + 1);
    await t.evaluate((dx, dz, deg) => { const { r } = window.R; r.on = true; r.m.vx = dx * 18; r.m.vz = dz * 18; Object.assign(window.R.keys, { w: 1, a: 0, d: 0 }); window.R.hold = [dx, dz]; }, dx, dz, deg);
    for (let i = 0; i < 4; i++) {
      await t.evaluate((W) => { const { r, keys } = window.R; for (let k = 0; k < 5; k++) { const to = (r.m.x - W.ax) * W.nx + (r.m.z - W.az) * W.nz; r.m.vx -= W.nx * 1.2; r.m.vz -= W.nz * 1.2; window.T.step(1); } }, W);
      await t.evaluate((W) => { const m = window.R.r.m; window.T.cam = [m.x + W.nx * 2.6 - W.ux * 2.4, m.y + 1.1, m.z + W.nz * 2.6 - W.uz * 2.4, m.x + W.ux * 0.3, m.y + 0.6, m.z + W.uz * 0.3, 50]; }, W);
      await shot(`scrape_${deg}_${i}`);
    }
  }
  t.log('wall', JSON.stringify(W)); sheet(files, path.join(t.outDir, 'wet.jpg'), 4, 640);
}
