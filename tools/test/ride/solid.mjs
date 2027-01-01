/** What is solid within 1.3 m of a place: --at "x,z;x,z" */
export default async function ({ t, opt }) {
  (await t.evaluate((at) => { const C = window.R.w.collision; return at.split(';').map((s) => { const [x, z] = s.split(',').map(Number), f = (v) => +v.toFixed(2); return s + ': ' + [...C.prisms.filter((q) => q.enabled && q.minX - 1.3 < x && q.maxX + 1.3 > x && q.minZ - 1.3 < z && q.maxZ + 1.3 > z && q.tag !== 'terrain').map((q) => `${q.tag}[${f(q.minX)}…${f(q.maxX)}, ${f(q.minZ)}…${f(q.maxZ)}] ${f(q.base)}+${f(q.height)}`), ...C.cyls.filter((q) => Math.hypot(q.x - x, q.z - z) < q.r + 1.3).map((q) => `${q.tag} r${f(q.r)} (${f(q.x)},${f(q.z)}) ${f(q.base)}+${f(q.height)}`)].join(' | '); }); }, opt.at)).forEach((l) => t.log(l));
}
