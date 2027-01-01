/**
 * Finds walls that can be walked through: every step of the walk map (1 m, all storeys) is tested against the drawn triangles
 * that stand upright. A step that something crosses at knee, chest and head height is a wall without collision, or a way that
 * should not be there. Cloth, plants and things seen only from afar are left out; glass is listed by itself.
 *   node tools/test/run.mjs tools/test/hollow.mjs --quality low        TOP=80 places
 */
export const options = { size: '320x180', query: 'keepgeo' }; // (it reads the geometry after the start)
export default async (t) => {
  await t.start({ hud: false, freeze: true, game: { mode: 'endless' } });
  const r = await t.evaluate(({ TOP }) => {
    const G = window.game, S = G.engine.scene, V = S.position.constructor, M4 = S.matrixWorld.constructor, g = G.world.nav.g, n = g.nodeY.length, SL = g.nbr.length / n;
    S.updateMatrixWorld(true);
    // only where a player gets to from the start
    const pl = G.world.player.pos, far = new Uint8Array(n), q0 = [G.world.nav.nodeAt(pl.x, pl.y, pl.z, true)]; far[q0[0]] = 1; while (q0.length) { const i = q0.pop(); for (let k = 0; k < SL; k++) { const j = g.nbr[i * SL + k]; if (j >= 0 && !far[j]) { far[j] = 1; q0.push(j); } } }
    // steps, by the cell of their middle
    const E = [], grid = new Map(), key = (x, z) => Math.floor(x) * 4096 + Math.floor(z);
    for (let i = 0; i < n; i++) for (let k = 0; k < SL; k++) { const j = g.nbr[i * SL + k]; if (j < 0 || !far[i] || !far[j] || (j < i && g.nbr.subarray(j * SL, j * SL + SL).includes(i))) continue; const e = E.length / 2; E.push(i, j); const q = key((g.nodeX[i] + g.nodeX[j]) / 2, (g.nodeZ[i] + g.nodeZ[j]) / 2); let l = grid.get(q); if (!l) grid.set(q, (l = [])); l.push(e); }
    const H = [0.5, 1.05, 1.6], hit = new Map(), a = new V(), b = new V(), c = new V(), u = new V(), v = new V(), N = new V(); let tris = 0, names = [];
    const seg = (i, j, h) => { // does the step from node i to j cross the triangle at height h?
      const ox = g.nodeX[i], oy = g.nodeY[i] + h, oz = g.nodeZ[i], dx = g.nodeX[j] - ox, dy = g.nodeY[j] + h - oy, dz = g.nodeZ[j] - oz;
      const px = dy * v.z - dz * v.y, py = dz * v.x - dx * v.z, pz = dx * v.y - dy * v.x, det = u.x * px + u.y * py + u.z * pz; if (Math.abs(det) < 1e-9) return false;
      const tx = ox - a.x, ty = oy - a.y, tz = oz - a.z, U = (tx * px + ty * py + tz * pz) / det; if (U < 0 || U > 1) return false;
      const qx = ty * u.z - tz * u.y, qy = tz * u.x - tx * u.z, qz = tx * u.y - ty * u.x, W = (dx * qx + dy * qy + dz * qz) / det; if (W < 0 || U + W > 1) return false;
      const T = (v.x * qx + v.y * qy + v.z * qz) / det; return T > 0.02 && T < 0.98;
    };
    const tri = (id) => {
      u.subVectors(b, a); v.subVectors(c, a); N.crossVectors(u, v); const ar = N.length() / 2; if (ar < 0.02) return; if (Math.abs(N.y) / (2 * ar) > 0.35) return; tris++;
      const y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y); if (y1 - y0 < 0.12) return;
      // the triangle from above is nearly a line: along it, cell by cell
      const P = [a, b, c]; let m = -1, p = a, q = b; for (const [s, e] of [[0, 1], [1, 2], [2, 0]]) { const d = Math.hypot(P[s].x - P[e].x, P[s].z - P[e].z); if (d > m) { m = d; p = P[s]; q = P[e]; } }
      const seen = new Set(), st = Math.max(1, Math.ceil(m / 0.5));
      for (let k = 0; k <= st; k++) { const x = p.x + ((q.x - p.x) * k) / st, z = p.z + ((q.z - p.z) * k) / st; for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        const K = key(x + ix, z + iz); if (seen.has(K)) continue; seen.add(K); const l = grid.get(K); if (!l) continue;
        for (const e of l) { const i = E[e * 2], j = E[e * 2 + 1], lo = Math.min(g.nodeY[i], g.nodeY[j]); if (y1 < lo + 0.4 || y0 > lo + 2) continue;
          for (let h = 0; h < 3; h++) if (seg(i, j, H[h])) { const o = hit.get(e) ?? { m: 0, by: [0, 0, 0], nx: 0, nz: 0 }; o.m |= 1 << h; o.by[h] = id + 1; o.nx = N.x / (2 * ar); o.nz = N.z / (2 * ar); hit.set(e, o); } }
      } }
    };
    const glass = [], skip = (o, m) => !m || m.alphaTest > 0 || m.isShaderMaterial || m.colorWrite === false || /decal|leaf|leaves|grass|foliage|water|plant|tree|hedge|weed|curtain|halo|glow|beam|cone|dust|smoke|fire|signs|warm|palm|bush|creeper|ivy|tape|flag|bunting/i.test(`${o.name} ${m.name}`);
    const walk = (o, top) => {
      if (/characters|story|cutscene|^sky|weapon|^fx|pickup|view/i.test(o.name)) return; const t2 = top || (o.name && o.parent?.parent ? o.name : '');
      if (o.isMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.geometry?.attributes.position) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!skip(o, m)) {
          const id = names.length; names.push(`${t2}/${(o.name || m.name || m.type).replace(/\|[-\d|]+$/, '')}`); glass[id] = !!m.transparent || /glass/i.test(`${o.name} ${m.name}`);
          const p = o.geometry.attributes.position, ix = o.geometry.index, cnt = ix ? ix.count : p.count, M = new M4();
          for (let k = 0; k < (o.isInstancedMesh ? Math.min(o.count, 4000) : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, M); M.premultiply(o.matrixWorld); } else M.copy(o.matrixWorld);
            for (let i = 0; i + 2 < cnt; i += 3) { a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(M); b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M); c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M); tri(id); } }
        }
      }
      if (o.isLOD) { if (o.levels[0]) walk(o.levels[0].object, t2); } else for (const q of o.children) walk(q, t2);
    };
    walk(S, '');
    // neighbours through the same surface make one place
    const places = new Map();
    for (const [e, o] of hit) { if (o.m !== 7) continue; const i = E[e * 2], j = E[e * 2 + 1], x = (g.nodeX[i] + g.nodeX[j]) / 2, z = (g.nodeZ[i] + g.nodeZ[j]) / 2, y = g.nodeY[i], who = names[o.by[1] - 1], gl = o.by.every((q) => glass[q - 1]);
      const K = `${who}|${Math.round(x / 5)}|${Math.round(y / 2)}|${Math.round(z / 5)}`, p = places.get(K) ?? { who, gl, n: 0, x: 0, y, z: 0, nx: o.nx, nz: o.nz }; p.n++; p.x += x; p.z += z; places.set(K, p); }
    const L = [...places.values()].sort((p, q) => q.n - p.n), line = (p) => `${String(p.n).padStart(4)} steps  (${(p.x / p.n).toFixed(1)}, ${p.y.toFixed(1)}, ${(p.z / p.n).toFixed(1)})  facing ${p.nx.toFixed(1)},${p.nz.toFixed(1)}  ${p.who}`;
    return { steps: E.length / 2, tris, n: L.filter((p) => !p.gl).length, ng: L.filter((p) => p.gl).length, walls: L.filter((p) => !p.gl).slice(0, TOP).map(line), glass: L.filter((p) => p.gl).slice(0, TOP / 2).map(line) };
  }, { TOP: Number(process.env.TOP ?? 80) });
  t.log(`${r.steps} steps, ${r.tris} upright triangles: ${r.n} places with walls that can be walked through, ${r.ng} with glass`); for (const l of r.walls) t.log(l); t.log('--- glass'); for (const l of r.glass) t.log(l);
};
