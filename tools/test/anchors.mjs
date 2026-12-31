/**
 * Set dressing against the nav graph:  node tools/test/run.mjs tools/test/anchors.mjs
 *  1. every place that was reachable without the dressing still is (same world built with ?nodress=1);
 *  2. every anchor in src/world/dressing/anchors.ts stands on (or right next to) a reachable node, clear of solids;
 *  3. what closing each DOOR_ANCHORS opening would cut off.
 */
const reach = async () => {
  const w = window.game.world, nav = w.nav, g = nav.g, N = g.nodeY.length, SL = g.nbr.length / N;
  const p = w.player, s = nav.nodeAt(p.pos.x, p.pos.y, p.pos.z, true), seen = new Uint8Array(N), q = [s];
  seen[s] = 1;
  while (q.length) { const n = q.pop(); for (let d = 0; d < SL; d++) { const m = g.nbr[n * SL + d]; if (m >= 0 && !seen[m]) { seen[m] = 1; q.push(m); } } }
  const out = [];
  for (let n = 0; n < N; n++) if (seen[n]) out.push(g.nodeX[n], +g.nodeY[n].toFixed(1), g.nodeZ[n]);
  return out;
};
export default async (t) => {
  await t.page.goto(`${t.url}?nodress=1`, { waitUntil: 'domcontentloaded' });
  await t.start();
  const before = await t.evaluate(reach);
  await t.page.goto(t.url, { waitUntil: 'domcontentloaded' });
  await t.start();
  const after = await t.evaluate(reach);
  const near = new Map();
  for (let i = 0; i < after.length; i += 3) { const k = `${Math.round(after[i])},${Math.round(after[i + 2])}`; near.set(k, [...(near.get(k) ?? []), after[i + 1]]); }
  const lost = [];
  for (let i = 0; i < before.length; i += 3) {
    let ok = false;
    for (let dx = -2; dx <= 2 && !ok; dx++) for (let dz = -2; dz <= 2 && !ok; dz++) ok = (near.get(`${Math.round(before[i]) + dx},${Math.round(before[i + 2]) + dz}`) ?? []).some((y) => Math.abs(y - before[i + 1]) < 0.9);
    if (!ok) lost.push([before[i], before[i + 1], before[i + 2]]);
  }
  const groups = [];
  for (const p of lost) { const g = groups.find((q) => q.some((r) => Math.abs(r[0] - p[0]) + Math.abs(r[2] - p[2]) < 4 && Math.abs(r[1] - p[1]) < 1.5)); if (g) g.push(p); else groups.push([p]); }
  console.log(`reachable nodes: ${before.length / 3} without dressing, ${after.length / 3} with; ${lost.length} spots with nothing reachable within 2 m any more`);
  for (const g of groups) console.log('  lost', g.length, 'near', g[0].join(', '));
  const r = await t.evaluate(async () => {
    const A = await import('/src/world/dressing/anchors.ts');
    const G = window.game, w = G.world, nav = w.nav, g = nav.g, col = G.campus.collision, N = g.nodeY.length, SL = g.nbr.length / N;
    const s = nav.nodeAt(w.player.pos.x, w.player.pos.y, w.player.pos.z, true);
    const flood = (cut) => { const seen = new Uint8Array(N), q = [s]; seen[s] = 1; let c = 1; while (q.length) { const n = q.pop(); for (let d = 0; d < SL; d++) { const m = g.nbr[n * SL + d]; if (m < 0 || seen[m] || (cut && cut(n, m))) continue; seen[m] = 1; c++; q.push(m); } } return { seen, c }; };
    const base = flood(null), bad = [], list = [];
    const visit = (o) => { if (Array.isArray(o)) o.forEach(visit); else if (o?.pos) list.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(visit); };
    for (const [k, v] of Object.entries(A.DRESSING_ANCHORS)) if (k !== 'smoke') visit(v);
    const ids = new Set();
    for (const a of list) {
      if (ids.has(a.id)) bad.push(`${a.id}: duplicate id`); ids.add(a.id);
      const [x, y, z] = a.pos, front = [x + Math.sin(a.yaw) * 1.0, z + Math.cos(a.yaw) * 1.0];
      const hit = (px, pz, r) => { let best = 9; for (let i = Math.floor(px - r - 1 - nav.minX); i <= px + r + 1 - nav.minX; i++) for (let j = Math.floor(pz - r - 1 - nav.minZ); j <= pz + r + 1 - nav.minZ; j++) { if (i < 0 || j < 0 || i >= nav.w || j >= nav.h) continue; const c = j * nav.w + i; for (let n = g.cellStart[c]; n < g.cellStart[c + 1]; n++) if (base.seen[n] && Math.abs(g.nodeY[n] - y) < 0.7) best = Math.min(best, Math.hypot(g.nodeX[n] - px, g.nodeZ[n] - pz)); } return best; };
      const d = Math.min(hit(x, z, 1.5), hit(front[0], front[1], 1.0));
      const fy = col.groundAt(x, z, y + 0.6);
      const inside = col.blockedBand(x, z, 0.05, y + 0.5, y + 1.6);
      const msg = [];
      if (d > 1.15 && a.id !== 'bus') msg.push(`no reachable node near (${d.toFixed(1)} m)`);
      if (Math.abs(fy - y) > 0.12) msg.push(`floor is ${fy.toFixed(2)}, not ${y}`);
      if (inside && !['bus', 'store_door', 'safe_ammo'].includes(a.id)) msg.push('inside something solid');
      if (msg.length) bad.push(`${a.id} (${a.pos.join(', ')}): ${msg.join('; ')}`);
    }
    const cuts = {};
    const doors = A.DOOR_ANCHORS.map((d) => {
      const [ax, az] = d.a, [bx, bz] = d.b;
      const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
      const cut = (n, m) => { if (Math.abs(g.nodeY[n] - d.y) > 1.6) return false; const x1 = g.nodeX[n], z1 = g.nodeZ[n], x2 = g.nodeX[m], z2 = g.nodeZ[m]; return side(ax, az, bx, bz, x1, z1) * side(ax, az, bx, bz, x2, z2) <= 0 && side(x1, z1, x2, z2, ax, az) * side(x1, z1, x2, z2, bx, bz) <= 0; };
      cuts[d.id] = cut;
      const f = flood(cut); let used = 0;
      for (let n = 0; n < N; n++) if (base.seen[n]) for (let k = 0; k < SL; k++) { const m = g.nbr[n * SL + k]; if (m >= 0 && cut(n, m)) used++; }
      return `${d.id}: ${Math.hypot(bx - ax, bz - az).toFixed(1)} m, ${used} links cross it, closing it alone cuts off ${base.c - f.c} nodes`;
    });
    for (const set of [['mrd_lobby_a', 'mrd_lobby_b'], ['mrd_lobby_a', 'mrd_lobby_b', 'mrd_side'], ['gjb_lobby_w', 'corridor_b_road', 'core_s1'], ['gjb_lobby_w', 'corridor_b_road'], ['parking_w_n', 'parking_w_s'], ['parking_w_n', 'parking_w_s', 'parking_ramp'], ['parking_w_n', 'parking_w_s', 'parking_ramp', 'parking_w_store'], ['cafeteria_n', 'cafeteria_s']]) {
      if (set.some((k) => !cuts[k])) { doors.push(`(set ${set.join(' + ')}: no such door)`); continue; }
      doors.push(`set ${set.join(' + ')} cuts off ${base.c - flood((n, m) => set.some((k) => cuts[k](n, m))).c} nodes`);
    }
    return { n: list.length, bad, doors };
  });
  console.log(`${r.n} anchors, ${r.bad.length} problems`);
  for (const b of r.bad) console.log('  ' + b);
  for (const d of r.doors) console.log('door ' + d);
};
