/**
 * Dressing that hangs in the air or sinks into a floor: every put() is compared with the collision surface under it.
 * Things on furniture without collision show up too, so read the list, it is not a pass / fail test.
 *   node tools/test/run.mjs tools/test/floaters.mjs [--box x0,z0,x1,z1]
 */
export const options = { size: '640x360' };
export default async (t, opt) => {
  await t.start();
  const r = await t.evaluate(async (box) => {
    const { liftY } = await import('/src/world/terrain.ts'), { PUTS } = await import('/src/world/dressing/kit.ts'), C = window.game.world.collision, out = [];
    for (const [n, x, y, z] of PUTS) {
      if (box && (x < box[0] || z < box[1] || x > box[2] || z > box[3])) continue;
      const w = y + liftY(x, z, y), at = (h) => Math.max(...[[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].map(([a, b]) => C.groundAt(x + a, z + b, h))), under = at(w + 0.1), over = at(w + 0.45);
      if (w - under > 0.22) out.push(`${n} ${x.toFixed(1)},${w.toFixed(2)},${z.toFixed(1)} hangs ${(w - under).toFixed(2)}`); else if (over - w > 0.12) out.push(`${n} ${x.toFixed(1)},${w.toFixed(2)},${z.toFixed(1)} sunk ${(over - w).toFixed(2)}`);
    }
    return { n: PUTS.length, out };
  }, opt.box?.split(',').map(Number));
  t.log(`${r.n} items, ${r.out.length} to look at\n` + r.out.join('\n'));
};
