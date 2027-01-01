/** Close look at tyre marks, dust and smoke from the side. */
export default async function ({ t, put, run, opt }) {
  await put(124, -126.5, Math.PI / 2); await t.evaluate(() => { const m = window.R.r.m; m.vx = -17; window.T.cam = null; });
  await run({ w: 1 }, 0.3); await run({ space: 1, a: 1 }, 0.9);
  t.log(JSON.stringify(await t.evaluate(() => { const v = window.R.g.rideView, k = v.marks, g = k.mesh.geometry; return { n: k.n, head: k.head, vis: k.mesh.visible, t: k.t.value, range: g.drawRange, par: !!k.mesh.parent?.parent, pos: [...k.pos.slice(0, 12)].map((a) => +a.toFixed(2)), ink: [...k.ink.slice(0, 8)], my: window.R.r.m.y }; })));
  await t.evaluate(() => { const m = window.R.r.m; window.T.cam = [m.x + 3.2, m.y + 1.6, m.z + 2.4, m.x + 1, m.y + 0.2, m.z, 60]; });
  await t.shot?.('marks');
  t.log(JSON.stringify(await t.evaluate(() => { const v = window.R.g.rideView, k = v.marks, m = window.R.r.m, s = Math.sin(m.yaw), c = Math.cos(m.yaw), P = k.pos, i = (k.head - 1) * 12, j = i - 12, f = (a) => +a.toFixed(2); return { last: [...P.slice(i + 6, i + 9)].map(f), prev: [...P.slice(j + 6, j + 9)].map(f), ink: [...k.ink.slice((k.head - 1) * 16, k.head * 16)].map(f), w: [...v.wheels.values()][0].w.map((q) => [q.on, f(q.x), f(q.z), f(q.a)]), front: [f(m.x - s * m.spec.half), f(m.z - c * m.spec.half)], rear: [f(m.x + s * m.spec.half), f(m.z + c * m.spec.half)], m: [f(m.x), f(m.z), f(m.yaw), f(m.v), f(m.slip), f(m.air)] }; })));
}
