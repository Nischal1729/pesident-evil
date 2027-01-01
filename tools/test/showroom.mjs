/**
 * Furniture kit on show: models of src/world/furniture put on the floor of a real hall, in its light, one after the other.
 *   ITEMS="chair,class_bench~2.4,…"  AT=x,y,z  D=1.6 distance from its edge  LOD=1 the far version  YAW=35 from where (degrees off its front)  H=0.5 camera height over its middle
 *   node tools/test/run.mjs tools/test/showroom.mjs --size 640x480 --out dir
 */
export default async (t) => {
  const { ITEMS = 'chair', AT = '', D = '1.1', LOD = '0', YAW = '35', H = '0.55', TOD = '0.1' } = process.env;
  await t.start({ tod: +TOD, hud: false, freeze: true, game: { mode: 'campaign', chapter: 3, difficulty: 'core' } });
  const at = AT.split(',').map(Number);
  await t.evaluate(async () => {
    const own = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/[^?]*\.ts/.test(n)).replace(/\/src\/.*/, '/src/world/furniture/'); // where the dev server keeps the sources
    window.__F = await import(own + 'kit.ts'); window.__T = await import((await (await fetch(own + 'mesh.ts')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1]);
    const w = window.game.world; w.script.update = () => {}; w.zombies.length = 0; for (const s of w.survivors) s.pos.set(0, -50, 0);
  });
  for (const [i, name] of ITEMS.split(',').entries()) for (const yaw of YAW.split(',')) {
    const r = await t.evaluate(([name, at, D, lod, yaw, H]) => {
      const T = window.__T, g = window.game, it = window.__F.furnitureKit().items.get(name); if (!it) return null;
      const t0 = performance.now(), geo = (lod ? it.far : it.parts)[0].geo; window.__m?.removeFromParent();
      const m = (window.__m = new T.Mesh(geo, window.__F.furnitureKit().mat)); m.castShadow = m.receiveShadow = true; const b = it.box, c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3());
      m.position.set(at[0], at[1] - Math.min(0, b.min.y), at[2]); g.engine.scene.add(m); m.updateMatrixWorld(true); c.add(m.position);
      const a = (yaw * Math.PI) / 180, R = Math.abs(Math.sin(a)) * s.x * 0.5 + Math.abs(Math.cos(a)) * s.z * 0.5 + D;
      return { cam: [c.x + Math.sin(a) * R, c.y + H, c.z + Math.cos(a) * R, c.x, c.y - s.y * 0.02, c.z, 52], tris: geo.index.count / 3, verts: geo.attributes.position.count, far: it.far[0].geo.index.count / 3, size: s.toArray().map((v) => +v.toFixed(2)), ms: performance.now() - t0 };
    }, [name, at, +D, +LOD, +yaw, +H]);
    if (!r) { console.log('no model', name); continue; }
    console.log(name, JSON.stringify({ tris: r.tris, verts: r.verts, far: r.far, size: r.size }));
    await t.cam(r.cam); await t.shot(`${String(i).padStart(2, '0')}_${name.replace(/~/g, '-')}${yaw === YAW.split(',')[0] ? '' : '_' + yaw}`, +(process.env.FR ?? 14) + (i ? 0 : 40));
  }
};
