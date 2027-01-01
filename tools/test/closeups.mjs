/**
 * Close-ups of things at arm's length, in their place and light: the camera goes round each one until nothing stands between.
 *   ITEMS=chair,desk_exam  the dresser's items by name (ALL=1: one of every kind)      AT="sofa:12.3,6,-40.2;rack:1,0,2,1.2"  a name and a place x,y,z(,size)
 *   SAVE=cams.json keeps the cameras it found, CAMS=cams.json takes them from there (the same pictures of another version)
 *   D=1.5 distance, N=1 pictures of each, NTH=0 which of its places      node tools/test/run.mjs tools/test/closeups.mjs --size 640x480 --out dir
 */
import { readFileSync, writeFileSync } from 'node:fs';
export const options = { query: 'keepgeo' }; // (it looks for a free view after the start)
export default async (t) => {
  const { ITEMS = '', AT = '', ALL = '', D = '1.5', N = '1', NTH = '0', TOD = '0.1', SAVE = '', CAMS = '' } = process.env, kept = [];
  await t.start({ tod: +TOD, hud: false, freeze: true, game: { mode: 'campaign', chapter: 3, difficulty: 'core' } });
  if (CAMS) {
    await t.evaluate(() => { const w = window.game.world; w.script.update = () => {}; w.zombies.length = 0; for (const s of w.survivors) s.pos.set(0, -50, 0); });
    await t.shot('_', 60); // (the exposure settles)
    for (const [name, c] of JSON.parse(readFileSync(CAMS, 'utf8'))) { await t.cam(c); await t.shot(name, 40); }
    return;
  }
  const list = await t.evaluate(async ([items, at, all, nth]) => {
    const url = (re) => performance.getEntriesByType('resource').map((e) => e.name).find((n) => re.test(n));
    window.__T = await import(url(/\/deps\/three\.js/));
    const w = window.game.world; w.script.update = () => {}; w.zombies.length = 0; for (const s of w.survivors) s.pos.set(0, -50, 0);
    const L = await import(url(/world\/terrain\.ts/)), K = await import(url(/dressing\/kit\.ts/)), by = new Map();
    for (const [n, x, y, z] of K.PUTS) { if (!by.has(n)) by.set(n, []); by.get(n).push([x, y + L.liftY(x, z, y), z]); } // noted on flat ground
    const want = all ? [...by.keys()].sort() : items.split(',').filter(Boolean), out = [];
    for (const n of want) { const p = by.get(n); if (p) out.push([n, ...p[Math.min(nth, p.length - 1)], 0.6]); }
    for (const s of at.split(';').filter(Boolean)) { const [n, c] = s.split(':'), [x, y, z, size = 0.8] = c.split(',').map(Number); out.push([n, x, y, z, size]); }
    return out;
  }, [ITEMS, AT, ALL, +NTH]);
  for (const [name, x, y, z, size] of list) {
    const cams = await t.evaluate(([x, y, z, size, D, N]) => {
      const T = window.__T, g = window.game, R = new T.Raycaster(), out = [], c = new T.Vector3(x, y + size * 0.5, z);
      const solid = []; g.engine.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && o.material && !o.material.transparent && o.geometry.boundingSphere && !/sky/i.test(o.name) && o.geometry.boundingSphere.center.y > -1000) { const s = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (s.center.distanceTo(c) < s.radius + D + 1) solid.push(o); } });
      for (let i = 0; i < 16; i++) {
        const a = 0.6 + (i * Math.PI * 2 * 5) / 16, d = D + size * 0.5, p = new T.Vector3(c.x + Math.sin(a) * d, c.y + 0.35 * D + 0.1, c.z + Math.cos(a) * d), dir = p.clone().sub(c), l = dir.length();
        R.set(p, dir.clone().negate().normalize()); R.far = l; const h = R.intersectObjects(solid, false)[0], free = h ? h.distance : l;
        out.push({ a, free: Math.min(free, l - size * 0.55), p: p.toArray() });
      }
      out.sort((p, q) => q.free - p.free || p.a - q.a);
      return { c: c.toArray(), p: out.slice(0, N).map((q) => q.p) };
    }, [x, y, z, size, +D, +N]);
    for (const [i, p] of cams.p.entries()) { kept.push([name + (i || ''), [...p, ...cams.c, 50]]); await t.cam(kept.at(-1)[1]); await t.shot(kept.at(-1)[0], kept.length > 1 ? 36 : 60); }
  }
  if (SAVE) writeFileSync(SAVE, JSON.stringify(kept));
};
