/**
 * Meshes whose matrix is frozen (matrixAutoUpdate off) but no longer fits their position / rotation / scale: they are drawn
 * somewhere else than the code says (the dark glass of GJB's side entrance once stood across the road like a wall).
 *   node tools/test/run.mjs tools/test/frozen.mjs
 */
export const options = { size: '320x200', quality: 'low', query: 'keepgeo' };
export default async (t) => {
  await t.ready(); await t.start({ freeze: true, hud: false, game: { mode: 'campaign', chapter: 3 } });
  const bad = await t.evaluate(() => {
    const out = []; let n = 0, f = 0;
    game.engine.scene.updateMatrixWorld?.(true);
    game.engine.scene.traverse((o) => {
      n++; if (o.matrixAutoUpdate) return; f++;
      const m = o.matrix.clone().compose(o.position, o.quaternion, o.scale).elements, e = o.matrix.elements;
      let d = 0; for (let i = 0; i < 16; i++) d = Math.max(d, Math.abs(m[i] - e[i]));
      const plain = o.position.lengthSq() === 0 && o.quaternion.w === 1 && o.scale.x === 1; // (matrix written by hand: nothing to compare with)
      if (d > 1e-3) out.push(`${plain ? 'by hand ' : 'WRONG   '} ${o.name || o.type} off by ${d.toFixed(2)}, at ${[e[12], e[13], e[14]].map((v) => v.toFixed(1))} instead of ${o.position.toArray().map((v) => v.toFixed(1))}`);
    });
    return { n, f, out };
  });
  const w = bad.out.filter((s) => s.startsWith('WRONG'));
  t.log(`${bad.n} objects, ${bad.f} frozen, ${w.length} problems, ${bad.out.length - w.length} placed by hand`); for (const s of w) t.log(s);
  const names = {}; for (const s of bad.out) if (!s.startsWith('WRONG')) { const k = s.slice(9).split(' off')[0]; names[k] = (names[k] ?? 0) + 1; } t.log(JSON.stringify(names).slice(0, 900));
};
