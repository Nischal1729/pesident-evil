/** Which props stand within 1.5 m of a place: --at "x,z;x,z" */
export default async function ({ t, opt }) {
  (await t.evaluate(async (at) => {
    const { LOOSE } = await import('/src/world/loose.ts'), all = [];
    window.game.engine.scene.traverse((o) => { if (o.positions && o.name) for (const p of o.positions()) all.push([o.name, ...p]); });
    for (const l of LOOSE) { const e = l.m.elements; all.push(['loose:' + l.name, +e[12].toFixed(1), +e[13].toFixed(2), +e[14].toFixed(1)]); }
    return at.split(';').map((s) => { const [x, z] = s.split(',').map(Number); return s + ': ' + all.filter((p) => Math.hypot(p[1] - x, p[3] - z) < 2.2).map((p) => p.join(' ')).join(' | '); });
  }, opt.at)).forEach((l) => t.log(l));
}
