/**
 * Things that lie on furniture (world/furniture) but not on its top: every item of the dresser, and every prop of the scenes, is compared
 * with the face that looks up under its middle. "sunk": the top is higher than the thing's foot, "over": lower. Read the list: a thing on a
 * shelf, a keyboard tray or a slope may be right.
 *   node tools/test/run.mjs tools/test/rests.mjs        TOL=0.012  REACH=0.14
 */
export const options = { size: '320x180', query: 'keepgeo' };
export default async (t) => {
  await t.start({ hud: false, freeze: true });
  const r = await t.evaluate(async ([TOL, REACH]) => {
    const { liftY } = await import('/src/world/terrain.ts'), { PUTS } = await import('/src/world/dressing/kit.ts'), { furnitureGeometry } = await import('/src/world/furniture/kit.ts'), { SCENES } = await import('/src/sim/campaign/scenes.ts');
    const D = window.__dresser, tops = new Map(), cell = new Map(), out = [], K = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
    const faces = (n) => { let f = tops.get(n); if (f) return f; f = []; tops.set(n, f); let g; try { g = furnitureGeometry(n, 0); } catch { return f; }
      const p = g.attributes.position, ix = g.index, N = ix ? ix.count : p.count; for (let i = 0; i < N; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const v = ix ? ix.getX(i + k) : i + k; return [p.getX(v), p.getY(v), p.getZ(v)]; }), nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (ny > 0.8 * Math.hypot(nx, ny, nz)) f.push([a, b, c]); } return f; };
    const at = (f, x, z) => { const o = []; for (const [a, b, c] of f) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]), u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) o.push(u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return o; };
    const all = PUTS.map(([n, x, y, z, yaw, up], i) => { let it = null; try { it = D.item(n); } catch { /* none */ } return { i, n, x, y: y + liftY(x, z, y), z, yaw, up, it, furn: it?.kit.name === 'furn' }; });
    for (const q of all) if (q.furn && q.up && !q.it.hung) { const b = q.it.box, R = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z); for (let a = Math.floor((q.x - R) / 3); a <= Math.floor((q.x + R) / 3); a++) for (let c = Math.floor((q.z - R) / 3); c <= Math.floor((q.z + R) / 3); c++) { const k = `${a},${c}`; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); } }
    const check = (what, x, y, z, self) => { let best = null; for (const q of cell.get(K(x, z)) ?? []) { if (q.i === self || q.y > y + 0.4 || q.y + q.it.box.max.y < y - 0.3) continue; const c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = x - q.x, dz = z - q.z, lx = dx * c - dz * s, lz = dx * s + dz * c, b = q.it.box; if (lx < b.min.x || lx > b.max.x || lz < b.min.z || lz > b.max.z) continue;
      for (const h of at(faces(q.n), lx, lz)) { const d = q.y + h - y; if (!best || Math.abs(d) < Math.abs(best.d)) best = { d, n: q.n, h }; } }
      if (best && Math.abs(best.d) > TOL && Math.abs(best.d) < REACH && best.h > 0.12) out.push(`${best.d > 0 ? 'sunk' : 'over'} ${(Math.abs(best.d) * 1000).toFixed(0)} mm  ${what} at ${x.toFixed(2)},${y.toFixed(3)},${z.toFixed(2)}  on ${best.n}`); };
    for (const q of all) { if (!q.up || !q.it || q.it.hung) continue; const b = q.it.box, c = Math.cos(q.yaw), s = Math.sin(q.yaw), mx = (b.min.x + b.max.x) / 2, mz = (b.min.z + b.max.z) / 2; if (b.max.y - b.min.y > 1.3) continue; check(q.n, q.x + mx * c + mz * s, q.y + b.min.y, q.z - mx * s + mz * c, q.i); }
    for (const [id, S] of Object.entries(SCENES)) { const seen = new Set(), walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); if (o.item && o.at && o.kit) { const k = o.item + o.at; if (!seen.has(k)) { seen.add(k); check(`scene ${id}: ${o.item}`, o.at[0], o.at[1] + liftY(o.at[0], o.at[2], o.at[1]), o.at[2], -1); } return; } Object.values(o).forEach(walk); }; walk(S); }
    return out.sort();
  }, [+(process.env.TOL ?? 0.012), +(process.env.REACH ?? 0.14)]);
  console.log(`${r.length} places\n` + r.join('\n'));
};
