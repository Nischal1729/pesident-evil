/**
 * Finds surfaces that lie in the same plane and face the same way (they flicker against each other on screen): every
 * static triangle of the campus is sampled on a world grid, and two different surfaces in one spot within TOL are reported.
 *   node tools/test/run.mjs tools/test/zfight.mjs [--quality high]      STEP=0.4 grid in metres, TOL=0.0003 m, TOP=20 places, FAMS=50 families
 */
export const options = { query: 'keepgeo' }; // (it reads the geometry after the start)
export default async (t) => {
  await t.start({ hud: false, freeze: true });
  const r = await t.evaluate(({ STEP, TOP, TOL }) => {
    const g = window.game, V = g.engine.scene.position.constructor, M4 = g.engine.scene.matrixWorld.constructor;
    g.engine.scene.updateMatrixWorld(true);
    const SIZE = 1 << 25, k1 = new Int32Array(SIZE), who = new Int32Array(SIZE), dd = new Float32Array(SIZE), cc = new Int32Array(SIZE), names = [], hits = new Map();
    let samples = 0, tris = 0;
    const A = new V(), B = new V(), C = new V(), E = new V(), F = new V(), N = new V(), col = g.world.collision, off = 0.137;
    const skip = (o, m) => !m || m.transparent || m.polygonOffset || m.alphaTest > 0 || m.isShaderMaterial || m.depthWrite === false || !m.visible || /decal|label|lamp|glow|emissive|leaf|grass|foliage|water|poster/i.test(`${o.name} ${m.name}`);
    const add = (o, m, mw, id) => {
      const geo = o.geometry, p = geo.attributes.position, ix = geo.index, c = m.vertexColors ? geo.attributes.color : null, n = ix ? ix.count : p.count, dbl = m.side === 2;
      for (let i = 0; i + 2 < n; i += 3) {
        const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, q = ix ? ix.getX(i + 2) : i + 2;
        A.fromBufferAttribute(p, a).applyMatrix4(mw); B.fromBufferAttribute(p, b).applyMatrix4(mw); C.fromBufferAttribute(p, q).applyMatrix4(mw);
        E.subVectors(B, A); F.subVectors(C, A); N.crossVectors(E, F); const ar = N.length(); if (ar < 0.03) continue; N.divideScalar(ar); tris++;
        const nx = Math.round(N.x * 60), ny = Math.round(N.y * 60), nz = Math.round(N.z * 60), ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
        const w = ay >= ax && ay >= az ? 1 : ax >= az ? 0 : 2, U = w === 0 ? 'z' : 'x', W = w === 1 ? 'z' : 'y', D = w === 0 ? 'x' : w === 1 ? 'y' : 'z';
        const au = A[U], av = A[W], bu = B[U], bv = B[W], cu = C[U], cv = C[W], det = (bv - cv) * (au - cu) + (cu - bu) * (av - cv); if (Math.abs(det) < 1e-6) continue;
        const u0 = Math.ceil((Math.min(au, bu, cu) - off) / STEP), u1 = Math.floor((Math.max(au, bu, cu) - off) / STEP), v0 = Math.ceil((Math.min(av, bv, cv) - off) / STEP), v1 = Math.floor((Math.max(av, bv, cv) - off) / STEP);
        const tint = c ? (Math.round(c.getX(a) * 24) << 16) | (Math.round(c.getY(a) * 24) << 8) | Math.round(c.getZ(a) * 24) : 0;
        for (let iu = u0; iu <= u1; iu++) for (let iv = v0; iv <= v1; iv++) {
          const u = iu * STEP + off, v = iv * STEP + off, l1 = ((bv - cv) * (u - cu) + (cu - bu) * (v - cv)) / det, l2 = ((cv - av) * (u - cu) + (au - cu) * (v - cv)) / det, l3 = 1 - l1 - l2;
          if (l1 < 0.001 || l2 < 0.001 || l3 < 0.001) continue;
          const d = l1 * A[D] + l2 * B[D] + l3 * C[D]; samples++;
          for (let db = -1; db <= 1; db++) {
            const bin = Math.round(d / 0.012) + db; let h = Math.imul(nx + 61, 73856093) ^ Math.imul(ny + 61, 19349663) ^ Math.imul(nz + 61, 83492791) ^ Math.imul(iu, 2654435761 | 0) ^ Math.imul(iv, 1597334677) ^ Math.imul(bin, 805306457) ^ w; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; const key = h | 1;
            let s = (h >>> 0) % SIZE, tries = 0;
            while (who[s] !== 0 && tries++ < 24) {
              if (k1[s] === key && Math.abs(dd[s] - d) < TOL && (who[s] !== id + 1 || (cc[s] !== tint && (Math.abs((cc[s] >> 16) - (tint >> 16)) > 1 || Math.abs(((cc[s] >> 8) & 255) - ((tint >> 8) & 255)) > 1)))) {
                const P = { x: 0, y: 0, z: 0 }; P[U] = u; P[W] = v; P[D] = d;
                const pair = [names[who[s] - 1], names[id]].sort().join('  ~  '), cell = `${pair}|${nx},${ny},${nz}|${Math.round(P.x / 6)},${Math.round(P.y / 6)},${Math.round(P.z / 6)}`;
                // room in front of it? otherwise nobody can see it
                const f = 0.12, hit = col.raycast(P.x + N.x * f, P.y + N.y * f, P.z + N.z * f, N.x, N.y, N.z, 0.7);
                const e = hits.get(cell) ?? { pair, n: 0, open: 0, x: 0, y: 0, z: 0, N: [N.x.toFixed(1), N.y.toFixed(1), N.z.toFixed(1)].join(',') }; e.n++; if (!hit) { e.open++; e.x += P.x; e.y += P.y; e.z += P.z; } hits.set(cell, e); tries = 99; break;
              }
              s = (s + 1) % SIZE;
            }
            if (db === 0) { let q2 = (h >>> 0) % SIZE, k = 0; while (who[q2] !== 0 && k++ < 24) q2 = (q2 + 1) % SIZE; if (who[q2] === 0) { k1[q2] = key; who[q2] = id + 1; dd[q2] = d; cc[q2] = tint; } }
            if (tries === 99) break;
          }
        }
      }
    };
    const im = new M4();
    g.engine.scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isBatchedMesh) return; let p = o, on = true, top = ''; while (p) { if (!p.visible) on = false; if (/characters|story|cutscene|sky|warm/i.test(p.name)) on = false; if (p.name && p.parent) top = p.name; p = p.parent; } if (!on) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (skip(o, m)) return;
      const id = names.length; names.push(`${top}/${(o.name || m.name || m.type).replace(/\|[-\d|]+$/, '')}`);
      if (o.isInstancedMesh) { if (o.count > 1500 || (o.geometry.index ?? o.geometry.attributes.position).count > 6000) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); add(o, m, im.clone().premultiply(o.matrixWorld), id); } }
      else add(o, m, o.matrixWorld, id);
    });
    const list = [...hits.values()].filter((e) => e.open > 0).sort((a, b) => b.open - a.open), area = STEP * STEP;
    const fam = new Map(); for (const e of list) { const y = e.y / e.open, inner = Math.abs(e.x / e.open - 60) < 160 && Math.abs(e.z / e.open + 60) < 170 && !(e.N.split(',')[1] < -0.5 && y < 0.05); if (!inner) continue; const k = `${e.pair} ${Math.abs(e.N.split(',')[1]) > 0.7 ? (e.N.split(',')[1] > 0 ? 'top' : 'under') : 'side'}`; const q = fam.get(k) ?? { n: 0, a: 0, at: [] }; q.n++; q.a += e.open * area; if (q.at.length < 5) q.at.push(`(${(e.x / e.open).toFixed(1)}, ${y.toFixed(2)}, ${(e.z / e.open).toFixed(1)})`); fam.set(k, q); }
    const fams = [...fam].sort((a, b) => b[1].a - a[1].a).map(([k, q]) => `${q.a.toFixed(1).padStart(6)} m2 ${String(q.n).padStart(4)} places  ${k}  ${q.at.join(' ')}`);
    return { fams, samples, tris, found: list.length, area: Math.round(list.reduce((n, e) => n + e.open, 0) * area), lines: list.slice(0, TOP).map((e) => `${(e.open * area).toFixed(1).padStart(6)} m2 at (${(e.x / e.open).toFixed(1)}, ${(e.y / e.open).toFixed(2)}, ${(e.z / e.open).toFixed(1)}) n ${e.N}  ${e.pair}`) };
  }, { TOL: +(process.env.TOL ?? 0.0003), STEP: +(process.env.STEP ?? 0.4), TOP: +(process.env.TOP ?? 20) });
  t.log(`triangles ${r.tris}, samples ${r.samples}, places ${r.found}, open area ${r.area} m2`); t.log('-- on the campus, by pair of surfaces'); r.fams.slice(0, +(process.env.FAMS ?? 50)).forEach((l) => t.log(l)); t.log('-- largest places'); r.lines.forEach((l) => t.log(l));
};
