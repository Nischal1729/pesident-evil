/**
 * Which mesh, material and colour stands at a place of a picture of surfaces.mjs:
 *   PICK="12_quad_wall:0.5,0.6;40_sheet_fence:0.3,0.5" node tools/test/run.mjs tools/test/pick.mjs      (x, y: 0..1 from the top left)
 */
import { VIEWS } from './surfaces.mjs';
export const options = { size: '320x180' };
export default async (t) => {
  await t.start({ game: { mode: 'campaign', chapter: 3, difficulty: 'core' } });
  const list = process.env.PICK.split(';').map((s) => { const [n, p] = s.split(':'), [x, y] = (p ?? '0.5,0.5').split(',').map(Number); return { v: VIEWS.find((q) => q[0].includes(n)), x, y }; });
  t.log(await t.evaluate(async (list) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n)), T = await import(url), scene = window.game.engine.scene, out = [];
    scene.updateMatrixWorld(true);
    const R = new T.Raycaster();
    for (const { v: [name, x, y, z, yaw, pitch, fov = 64], x: px, y: py } of list) {
      const cam = new T.PerspectiveCamera(fov, 16 / 9, 0.1, 400), c = Math.cos(pitch); cam.position.set(x, y + 1.62, z); cam.lookAt(x + Math.sin(yaw) * c, y + 1.62 + Math.sin(pitch), z + Math.cos(yaw) * c); cam.updateMatrixWorld(true);
      R.setFromCamera(new T.Vector2(px * 2 - 1, 1 - py * 2), cam); R.far = 120;
      const hits = []; scene.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position && !o.isSkinnedMesh && !/grid:cover|glow|decal/.test(o.name)) { try { for (const h of R.intersectObject(o, false)) hits.push(h); } catch { /* not for rays */ } } });
      hits.sort((a, b) => a.distance - b.distance);
      for (const h of hits.slice(0, 3)) { const q = h.object.geometry.attributes.color, f = h.face, k = q && f ? [q.getX(f.a), q.getY(f.a), q.getZ(f.a)].map((n) => n.toFixed(3)).join(' ') : '-'; const ft = h.object.geometry.attributes.aFT; out.push(`${name} ${h.distance.toFixed(2)} m  ${h.object.name || h.object.parent?.name}  ${h.object.material?.name || h.object.material?.type}  colour ${k} aFT ${ft ? ft.getX(f.a).toFixed(2) : '-'}  at ${h.point.toArray().map((n) => n.toFixed(2)).join(', ')}  n ${f?.normal.toArray().map((n) => n.toFixed(1)).join(' ')}`); }
    }
    return out.join('\n');
  }, list));
};
