// Posters, plates and labels hung with Dressing.poster() that have nothing behind them (within 0.2 m), and those with
// something in front. BOX=x0,z0,x1,z1 limits the area.
export const options = { size: '320x180', query: 'keepgeo' }; // (it reads the geometry after the start)
export default async (t) => { await t.start(); t.log(await t.evaluate(async (box) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n)), T = await import(url), { POSTERS } = await import('/src/world/dressing/kit.ts'), { liftY } = await import('/src/world/terrain.ts'), scene = window.game.engine.scene;
  scene.updateMatrixWorld(true);
  const solid = []; scene.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes?.position && !/decal|glass|glow|grid:cover|water|^dress:(label|lit):/.test(o.name)) solid.push(o); });
  const boxes = solid.map((o) => { let b; if (o.isInstancedMesh) { o.computeBoundingBox(); b = o.boundingBox; } else { o.geometry.computeBoundingBox(); b = o.geometry.boundingBox; } return b.clone().applyMatrix4(o.matrixWorld).expandByScalar(0.4); });
  const R = new T.Raycaster(), out = [], two = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const cast = (p, d, far) => { let best = Infinity; R.set(p, d); R.far = far; solid.forEach((o, i) => { if (!boxes[i].containsPoint(p)) return; const m = o.material; o.material = two; for (const h of R.intersectObject(o, false)) best = Math.min(best, h.distance); o.material = m; }); return best; };
  let n = 0;
  for (const [key, x, y, z, yaw, w, h] of POSTERS) {
    if (box && (x < box[0] || z < box[1] || x > box[2] || z > box[3])) continue; n++;
    const f = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), r = new T.Vector3(f.z, 0, -f.x), c = new T.Vector3(x, y + liftY(x, z, y), z); let held = 0, hid = 0;
    for (const [a, b] of [[0, 0], [-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) { const p = c.clone().addScaledVector(r, a * w).add(new T.Vector3(0, b * h, 0)); if (cast(p.clone().addScaledVector(f, 0.012), f.clone().negate(), 0.21) < Infinity) held++; if (cast(p.clone().addScaledVector(f, 0.012), f, 0.15) < Infinity) hid++; }
    if (held < 4 || hid > 2) out.push(`${key} ${x.toFixed(2)},${(y + liftY(x, z, y)).toFixed(2)},${z.toFixed(2)} yaw ${yaw.toFixed(2)}: ${held}/5 on a wall, ${hid}/5 covered`);
  }
  return `${n} posters, ${out.length} to look at\n` + out.join('\n');
}, process.env.BOX?.split(',').map(Number))); };
