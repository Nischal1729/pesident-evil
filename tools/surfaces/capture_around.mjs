/**
 * What coated glass mirrors: the campus itself, photographed in the game from the places of AROUND (src/world/surfaces/around.ts).
 *   node tools/test/run.mjs tools/surfaces/capture_around.mjs --size 1024x1024 --out media/around      then
 *   python -I tools/surfaces/build_around.py media/around
 * Writes one raw float strip per place: radiance as a share of the sky's ambient light, alpha 0 = open sky. No sun, so it suits every hour.
 */
import { writeFileSync } from 'node:fs';
export const options = { size: '1024x1024' };
const W = 4096, H = 384, LOW = -10, HIGH = 62;
export default async (t) => {
  const out = process.env.OUT ?? 'media/around';
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: 3, difficulty: 'core' } });
  await t.evaluate(() => { const w = window.game.world; w.script.update = () => {}; w.zombies.length = 0; for (const s of w.survivors) s.pos.set(0, -40, 300); });
  await t.tod(0.05); await t.step(30);
  const list = await t.evaluate(async () => (await import('/src/world/surfaces/around.ts')).AROUND);
  for (let i = 0; i < list.length; i++) {
    const [x, y, z] = list[i], acc = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, p = 0.36;
      await t.cam([x, y, z, x + Math.sin(a) * Math.cos(p) * 9, y + Math.sin(p) * 9, z + Math.cos(a) * Math.cos(p) * 9, 90]); await t.step(6);
      await t.evaluate(async (k) => {
        const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/deps\/three\.js/.test(n)), T = await import(url), { renderer: R, scene, camera } = window.game.engine, N = 1400;
        const rt = (window.__rt ??= new T.WebGLRenderTarget(N, N, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
        const hide = [], dir = []; let hemi = null;
        scene.traverse((o) => { if (/^sky$|powerline|player|hero|weapon|glow|rain/i.test(o.name) && o.visible) { hide.push(o); o.visible = false; } if (o.isDirectionalLight) { dir.push([o, o.intensity]); o.intensity = 0; } if (o.isHemisphereLight) hemi = o; });
        const bg = scene.background, cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), old = R.getRenderTarget(), ac = R.autoClear; scene.background = null; R.autoClear = true;
        const as = camera.aspect; camera.aspect = 1; camera.fov = 90; camera.updateProjectionMatrix();
        R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(scene, camera);
        const px = new Float32Array(N * N * 4); R.readRenderTargetPixels(rt, 0, 0, N, N, px);
        R.setRenderTarget(old); R.setClearColor(cc, ca); R.autoClear = ac; scene.background = bg; camera.aspect = as; camera.updateProjectionMatrix(); for (const o of hide) o.visible = true; for (const [o, v] of dir) o.intensity = v;
        const s = hemi.intensity / Math.PI, ref = [hemi.color.r * s, hemi.color.g * s, hemi.color.b * s];
        (window.__view ??= [])[k] = { px, ref, m: new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements.slice() , N, c: camera.position.toArray() };
      }, k);
    }
    acc.push(await t.evaluate(({ W, H, LOW, HIGH }) => {
      const o = new Uint8Array(W * H * 4), V = window.__view;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const a = ((i + 0.5) / W) * Math.PI * 2, e = (LOW + ((j + 0.5) / H) * (HIGH - LOW)) * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
        const v = V[Math.round(a / (Math.PI / 4)) % 8], m = v.m, p = v.c.map((q, n) => q + d[n] * 30), w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
        const X = Math.floor(((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * v.N), Y = Math.floor(((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * 0.5 + 0.5) * v.N), q = (Math.min(v.N - 1, Math.max(0, Y)) * v.N + Math.min(v.N - 1, Math.max(0, X))) * 4, k = (j * W + i) * 4;
        for (let n = 0; n < 3; n++) o[k + n] = Math.min(255, Math.pow(Math.max(0, v.px[q + n] / v.ref[n] / 2), 1 / 2.2) * 255 + 0.5);
        o[k + 3] = v.px[q + 3] > 0.02 ? 255 : 0;
      }
      let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768)); return btoa(s);
    }, { W, H, LOW, HIGH }));
    writeFileSync(`${out}/${i}.raw`, Buffer.from(acc[0], 'base64')); t.log(`${i}: ${list[i].join(', ')}`);
  }
};
