/**
 * Finds floors that are drawn higher or lower than people walk: at every cell of the walk map (1 m, all storeys) the collision
 * ground is compared with the drawn faces that look up. "sunk": something flat is drawn 3 to 50 cm above the soles; "afloat":
 * nothing is drawn within 6 cm of them, the next face is lower. Furniture and loose things make single cells, so places count from MIN cells.
 *   node tools/test/run.mjs tools/test/sink.mjs --quality low        TOP=60 MIN=4  BOX=x0,x1,z0,z1
 */
export const options = { size: '320x180', query: 'keepgeo' }; // (it reads the geometry after the start)
export default async (t) => {
  await t.start({ hud: false, freeze: true, game: { mode: 'endless' } });
  const r = await t.evaluate(({ TOP, MIN, BOX, UP }) => {
    const G = window.game, S = G.engine.scene, V = S.position.constructor, M4 = S.matrixWorld.constructor, nav = G.world.nav, g = nav.g, n = g.nodeY.length, SL = g.nbr.length / n, col = G.world.collision;
    S.updateMatrixWorld(true); const FLOOR = window.drawnFloor; // (figures are already drawn on the sheet: world/drawnFloor.ts)
    const pl = G.world.player.pos, far = new Uint8Array(n), q0 = [nav.nodeAt(pl.x, pl.y, pl.z, true)]; far[q0[0]] = 1;
    while (q0.length) { const i = q0.pop(); for (let k = 0; k < SL; k++) { const j = g.nbr[i * SL + k]; if (j >= 0 && !far[j]) { far[j] = 1; q0.push(j); } } }
    const grid = new Map(), key = (x, z) => Math.floor(x) * 4096 + Math.floor(z), Y = new Float32Array(n), up = new Float32Array(n).fill(99), upBy = new Int32Array(n), low = new Float32Array(n).fill(-99), lowBy = new Int32Array(n); let cells = 0;
    for (let i = 0; i < n; i++) { if (!far[i]) continue; const x = g.nodeX[i], z = g.nodeZ[i]; if (BOX && (x < BOX[0] || x > BOX[1] || z < BOX[2] || z > BOX[3])) continue; Y[i] = col.groundAt(x, z, g.nodeY[i] + 0.3); if (col.groundAt(x, z, Y[i] + 0.55) > Y[i] + 0.31) continue; /* inside a slab */ cells++; Y[i] += FLOOR ? FLOOR.lift(x, Y[i], z) : 0; const K = key(x, z); (grid.get(K) ?? grid.set(K, []).get(K)).push(i); }
    const names = [], a = new V(), b = new V(), c = new V(), u = new V(), v = new V(), N = new V(); let tris = 0;
    const tri = (id) => {
      u.subVectors(b, a); v.subVectors(c, a); N.crossVectors(u, v); const L = N.length(); if (L < 0.01 || Math.abs(N.y) / L < 0.85) return; tris++; // (either side: many floors are drawn from both)
      const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z), den = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z); if (Math.abs(den) < 1e-9) return;
      for (let ix = Math.floor(x0); ix <= Math.floor(x1); ix++) for (let iz = Math.floor(z0); iz <= Math.floor(z1); iz++) { const l = grid.get(ix * 4096 + iz); if (!l) continue;
        for (const i of l) { const x = g.nodeX[i], z = g.nodeZ[i], p = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / den, q = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / den; if (p < -1e-4 || q < -1e-4 || p + q > 1.0001) continue;
          const d = p * a.y + q * b.y + (1 - p - q) * c.y - Y[i]; if (d > UP && d < 0.5) { if (up[i] > 50 || d > up[i]) { up[i] = d; upBy[i] = id; } } else if (d <= UP && d > low[i]) { low[i] = d; lowBy[i] = id; } } }
    };
    const skip = (o, m) => !m || m.isShaderMaterial || m.colorWrite === false || m.visible === false || /leaf|leaves|grass|foliage|plant|tree|hedge|weed|curtain|halo|glow|beam|cone|dust|smoke|fire|palm|bush|creeper|ivy|marker|ring|shadow/i.test(`${o.name} ${m.name}`);
    const walk = (o, top) => {
      if (o.visible === false && /debug|helper/i.test(o.name)) return; if (/characters|story|cutscene|^sky|weapon|^fx|pickup|view/i.test(o.name)) return; const t2 = top || (o.name && o.parent?.parent ? o.name : '');
      if (o.isMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.geometry?.attributes.position) { const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!skip(o, m)) { const id = names.length; names.push(`${t2}/${(o.name || m.name || m.type).replace(/\|[-\d|]+$/, '')}`); const p = o.geometry.attributes.position, ix = o.geometry.index, cnt = ix ? ix.count : p.count, M = new M4();
          for (let k = 0; k < (o.isInstancedMesh ? Math.min(o.count, 4000) : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, M); M.premultiply(o.matrixWorld); } else M.copy(o.matrixWorld);
            for (let i = 0; i + 2 < cnt; i += 3) { a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(M); b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M); c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M); tri(id); } } } }
      if (o.isLOD) { if (o.levels[0]) walk(o.levels[0].object, t2); } else for (const q of o.children) walk(q, t2);
    };
    walk(S, '');
    const group = (ok, val, by) => { const P = new Map(); for (const l of grid.values()) for (const i of l) { if (!ok(i)) continue; const who = names[by[i]] ?? 'nothing', K = `${who}|${Math.round(g.nodeX[i] / 8)}|${Math.round(Y[i] / 2)}|${Math.round(g.nodeZ[i] / 8)}`, p = P.get(K) ?? { who, n: 0, x: 0, y: Y[i], z: 0, d: 0 }; p.n++; p.x += g.nodeX[i]; p.z += g.nodeZ[i]; p.d += val[i]; P.set(K, p); }
      const L = [...P.values()].filter((p) => p.n >= MIN).sort((p, q) => q.n - p.n); return { n: L.length, l: L.slice(0, TOP).map((p) => `${String(p.n).padStart(4)} cells  (${(p.x / p.n).toFixed(1)}, ${p.y.toFixed(2)}, ${(p.z / p.n).toFixed(1)})  ${((p.d / p.n) * 100).toFixed(0)} cm  ${p.who}`) }; };
    return { cells, tris, sunk: group((i) => up[i] < 50, up, upBy), afloat: group((i) => up[i] > 50 && low[i] < -0.06, low, lowBy) };
  }, { TOP: Number(process.env.TOP ?? 60), MIN: Number(process.env.MIN ?? 4), UP: Number(process.env.UP ?? 0.03), BOX: process.env.BOX ? process.env.BOX.split(',').map(Number) : null });
  t.log(`${r.cells} cells, ${r.tris} flat triangles: ${r.sunk.n} places where feet sink, ${r.afloat.n} where they float`); for (const l of r.sunk.l) t.log(l); t.log('--- afloat'); for (const l of r.afloat.l) t.log(l);
};
