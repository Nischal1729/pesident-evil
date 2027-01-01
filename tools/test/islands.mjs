/**
 * Finds things that hang in the air: the static scene is filled into 0.25 m cells, and every group of cells that is not
 * connected to the ground (by anything, walls and roofs included) is listed; then large undersides low over open ground
 * (a room, a slab or a step that stands out of its building with nothing solid below it).
 * Signs on thin wires, lamps and leaves show up too, so read the list, it is not a pass / fail test.
 *   node tools/test/run.mjs tools/test/islands.mjs --quality low [--box x0,z0,x1,z1]     TOP=60 places, MIN=6 cells
 */
export const options = { size: '640x360', query: 'keepgeo' }; // (it reads the geometry after the start)
export default async (t, opt) => {
  await t.start({ hud: false, game: { mode: 'endless' } });
  const box = opt.box?.split(',').map(Number) ?? [-92, -222, 166, 142];
  const r = await t.evaluate(async ({ box, TOP, MIN }) => {
    const { liftY } = await import('/src/world/terrain.ts'), { BUILDINGS, GJB_PIT } = await import('/src/world/layout.ts'), { pointInPoly } = await import('/src/world/geom.ts');
    const S = window.game.engine.scene, V = S.position.constructor, C = 0.25, X0 = box[0], Z0 = box[1], Y0 = -10, nx = Math.ceil((box[2] - X0) / C), nz = Math.ceil((box[3] - Z0) / C), ny = Math.ceil(70 / C);
    const bits = new Uint32Array(Math.ceil((nx * ny * nz) / 32)), owner = new Map(), names = [], id = (i, j, k) => (k * nx + i) * ny + j, has = (q) => (bits[q >>> 5] >>> (q & 31)) & 1;
    const a = new V(), b = new V(), c = new V(), n = new V(), e = new V(), f = new V(), low = new Map(); let M; S.updateMatrixWorld(true);
    const tri = (me) => {
      n.crossVectors(e.subVectors(b, a), f.subVectors(c, a)); const ar = n.length() / 2; if (!(ar > 1e-7)) return; n.divideScalar(ar * 2);
      const L = Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)), N = Math.min(4000, Math.max(1, Math.ceil(L / 0.18)));
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
        const u = i / N, v = j / N, x = a.x + (b.x - a.x) * u + (c.x - a.x) * v, y = a.y + (b.y - a.y) * u + (c.y - a.y) * v, z = a.z + (b.z - a.z) * u + (c.z - a.z) * v;
        const I = Math.floor((x - X0) / C), J = Math.floor((y - Y0) / C), K = Math.floor((z - Z0) / C); if (I < 0 || J < 0 || K < 0 || I >= nx || J >= ny || K >= nz) continue;
        const q = id(I, J, K); if (!has(q)) { bits[q >>> 5] |= 1 << (q & 31); owner.set(q, me); }
      }
      if (n.y < -0.9 && ar > 0.25) { const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3, h = (a.y + b.y + c.y) / 3 - liftY(x, z); if (h > 0.22 && h < 1.7 && x > X0 && x < box[2] && z > Z0 && z < box[3]) { const key = `${Math.round(x / 2)},${Math.round(z / 2)}`, o = low.get(key) ?? { ar: 0, x, z, h, me }; o.ar += ar; low.set(key, o); } }
    };
    S.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.geometry.attributes.position) return; let p = o, top = ''; while (p) { if (/characters|story|cutscene|sky|warm|fx|weapon|view|^props|preview/i.test(p.name) || (!p.visible && !p.parent?.isLOD)) return; if (p.parent === S || p.parent?.parent === S) top = p.name || top; p = p.parent; }
      names.push(`${top}/${(o.name || o.material?.name || o.type).replace(/\|[-\d|]+$/, '')}`); const me = names.length - 1, P = o.geometry.attributes.position, ix = o.geometry.index, m = ix ? ix.count : P.count;
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        M = o.matrixWorld.clone(); if (o.isInstancedMesh) { const q = M.clone(); o.getMatrixAt(k, q); M.multiply(q); }
        for (let i = 0; i + 2 < m; i += 3) { a.fromBufferAttribute(P, ix ? ix.getX(i) : i).applyMatrix4(M); b.fromBufferAttribute(P, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M); c.fromBufferAttribute(P, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M); tri(me); }
      }
    });
    // groups of touching cells
    const done = new Uint32Array(bits.length), out = [], st = []; let cells = 0;
    for (const q0 of owner.keys()) {
      if ((done[q0 >>> 5] >>> (q0 & 31)) & 1) continue;
      st.length = 0; st.push(q0); done[q0 >>> 5] |= 1 << (q0 & 31); let cnt = 0, root = false; const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], who = {};
      while (st.length) {
        const q = st.pop(), J = q % ny, r0 = (q - J) / ny, I = r0 % nx, K = (r0 - I) / nx; cnt++; cells++; if (cnt < 400) { const w = names[owner.get(q)]; who[w] = (who[w] ?? 0) + 1; }
        const x = X0 + (I + 0.5) * C, y = Y0 + J * C, z = Z0 + (K + 0.5) * C; B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.min(B[2], z); B[3] = Math.max(B[3], x); B[4] = Math.max(B[4], y + C); B[5] = Math.max(B[5], z);
        if (!root && y < liftY(x, z) + 0.12) root = true;
        for (let d = -1; d <= 1; d++) for (let e1 = -1; e1 <= 1; e1++) for (let g = -1; g <= 1; g++) { const i = I + d, j = J + e1, k = K + g; if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue; const s = id(i, j, k); if (has(s) && !((done[s >>> 5] >>> (s & 31)) & 1)) { done[s >>> 5] |= 1 << (s & 31); st.push(s); } }
      }
      if (!root && cnt >= MIN) out.push({ cnt, B, who: Object.entries(who).sort((p, q) => q[1] - p[1]).slice(0, 3).map((p) => p[0]).join(' + ') });
    }
    const W = window.game.world.collision, solid = (o) => { const g = liftY(o.x, o.z); return W.groundAt(o.x, o.z, g + o.h + 0.6) > g + 0.15 || W.blockedBand(o.x, o.z, 0.1, g + 0.05, g + o.h); }, inside = (x, z) => pointInPoly(x, z, GJB_PIT.poly) || BUILDINGS.some((q) => pointInPoly(x, z, q.poly));
    return { cells, out: out.sort((p, q) => q.cnt - p.cnt).slice(0, TOP).map((o) => `${String(o.cnt).padStart(6)} cells  (${o.B.slice(0, 3).map((v) => v.toFixed(1)).join(', ')}) … (${o.B.slice(3).map((v) => v.toFixed(1)).join(', ')})  ${o.who}`), n: out.length,
      low: [...low.values()].filter((o) => o.ar > 0.5 && !inside(o.x, o.z) && !solid(o)).sort((p, q) => q.ar - p.ar).slice(0, TOP).map((o) => `${o.ar.toFixed(1).padStart(6)} m2  at (${o.x.toFixed(1)}, ${o.h.toFixed(2)} over the ground, ${o.z.toFixed(1)})  ${names[o.me]}`) };
  }, { box, TOP: +(process.env.TOP ?? 60), MIN: +(process.env.MIN ?? 6) });
  t.log(`${r.cells} cells, ${r.n} groups in the air\n${r.out.join('\n')}\n\nlow undersides in the open\n${r.low.join('\n')}`);
};
