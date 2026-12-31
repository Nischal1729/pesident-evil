// Tree crowns that reach into buildings: depth in metres, worst first
export const options = { size: '320x180' };
export default async (t) => { await t.start(); t.log(await t.evaluate(async () => {
  const L = await import('/src/world/layout.ts'), G = await import('/src/world/geom.ts'), g = window.game; let T = null;
  T = g.campus.group.userData;
  const out = []; for (const c of T.crowns) for (const b of L.BUILDINGS) { if ((b.height ?? 9) < 4) continue; const P = b.poly; let d = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], q = P[(i + 1) % P.length]; d = Math.min(d, G.distToSegment(c.x, c.z, a[0], a[1], q[0], q[1])); } if (G.pointInPoly(c.x, c.z, P)) d = -d; const deep = c.r - d; if (deep > 0.9) out.push([deep, `${b.id} ${deep.toFixed(1)} m: tree ${c.x.toFixed(1)},${c.z.toFixed(1)} crown r ${c.r.toFixed(1)}`]); }
  return out.sort((a, b) => b[0] - a[0]).map((o) => o[1]).join('\n'); })); };
