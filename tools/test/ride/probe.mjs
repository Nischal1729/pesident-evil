/** Heights along a line and what stops a wheel there: --line x0,z0,x1,z1,y */
export default async function ({ t, opt }) {
  (await t.evaluate((l) => { const C = window.R.w.collision, [x0, z0, x1, z1, y] = l.split(',').map(Number), out = [], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.1); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n, g = C.groundAt(x, z, y), tag = C.groundTag, q = { x, y: 0, z }; C.resolveBody(q, 0.29, g + 0.3, 1); out.push(`${x.toFixed(1)},${z.toFixed(1)} g ${g.toFixed(2)} ${tag ?? ''} push ${(q.x - x).toFixed(2)},${(q.z - z).toFixed(2)}${window.R.w.abyss(x, g + 0.3, z, x0, z0) ? ' ABYSS' : ''}`); } return out; }, opt.line)).forEach((r) => t.log(r));
}
