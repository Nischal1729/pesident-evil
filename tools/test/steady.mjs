/**
 * Does the brightness of a picture that stands still stay the same? Full-resolution mean of every frame, and the exposure the eye has settled on.
 *   node tools/test/run.mjs tools/test/steady.mjs --quality high      prints, per place: spread of the mean (%), the largest jump between two frames (%)
 */
const PLACES = [['gate', 0.05, [150, 4.9, -126, 120, 5, -122, 62]], ['quad', 0.05, [30, 7.7, -60, 46, 8, -84, 62]], ['lawn', 0.3, [110, 1.7, -60, 90, 4, -40, 62]], ['mrd', 0.9, [72, 1.7, -140, 50, 5, -160, 62]], ['lounge', 0.9, [72, 12, -84, 66, 11.6, -76, 62]], ['road', 0.9, [93, 1.7, -96, 110, 2, -80, 62]]];
export default async (t) => {
  await t.start({ tod: 0.05, hud: false, freeze: true });
  for (const [name, tod, cam] of PLACES) {
    await t.tod(tod); await t.cam(cam); await t.step(240);
    const r = await t.evaluate(() => {
      const g = game, gl = g.engine.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), R = g.engine.renderer, e = new Uint16Array(4), f = new Float32Array(4);
      const half = (h) => { const s = h & 0x8000 ? -1 : 1, x = (h >> 10) & 31, m = h & 1023; return x ? s * 2 ** (x - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); };
      const mean = [], eye = [], fx = [];
      for (let i = 0; i < 96; i++) {
        T.step(1); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); let s = 0; for (let k = 0; k < px.length; k += 4) s += 0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2]; mean.push(s / (W * H));
        R.state.reset(); R.readRenderTargetPixels(g.post.eyeRT, 0, 0, 1, 1, e); eye.push(half(e[0]));
      }
      return { mean, eye };
    });
    const stat = (a) => { const m = a.reduce((p, q) => p + q, 0) / a.length; let j = 0; for (let i = 1; i < a.length; i++) j = Math.max(j, Math.abs(a[i] - a[i - 1])); return `${m.toFixed(3)} spread ${(((Math.max(...a) - Math.min(...a)) / m) * 100).toFixed(2)}% jump ${((j / m) * 100).toFixed(2)}%`; };
    t.log(`${name.padEnd(7)} picture ${stat(r.mean)} | eye ${stat(r.eye)}`);
    if (process.env.SERIES) t.log(r.mean.slice(0, 40).map((v) => v.toFixed(2)).join(' '), '\n', r.eye.slice(0, 40).map((v) => v.toFixed(3)).join(' '));
  }
};
