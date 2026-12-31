/**
 * Frame cost at the owner's real setting: MacBook Pro 16" full screen (1728x1117 CSS px at dpr 2; High caps the pixel
 * ratio at 1.5 → 2592x1675). Back-to-back frames, each finished with a 1-pixel readback; median of several batches.
 *   node tools/test/run.mjs tools/test/perf.mjs [--quality high]
 */
export const options = { size: '1728x1117', dpr: 2, out: 'media/shots/perf' };
export default async (t) => {
  await t.start();
  return t.evaluate(() => {
    const g = window.game, w = g.world, r = g.engine.renderer, gl = r.getContext(), px = new Uint8Array(4);
    w.skipPrep(); w.stateT = 0.01; T.step(5);
    w.opts.maxZombies = 60; w.toSpawn = 0;
    for (let i = 0; i < 60; i++) w.spawnZombie();
    g.debugStep(8);
    // bring 40 of them to the player so the skinned bodies are on screen
    w.zombies.slice(0, 40).forEach((z, i) => { z.pos.set(w.player.pos.x + 8 + (i % 8) * 1.5, 3.2, w.player.pos.z - 5 + Math.floor(i / 8) * 2); z.prev.copy(z.pos); z.stunT = 999; });
    const batch = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) { T.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; };
    const med = (f) => { const a = Array.from({ length: 5 }, f).sort((x, y) => x - y); return +a[2].toFixed(2); };
    const V = { gate: [150, 5.2, -127, 180, 5, -132], entry: [150, 5, -128, 100, 4, -122], quad: [37, 8, -100, 37, 6, -50], lawn: [96, 3, -60, 128, 3, -80], mrd: [92, 5, -138, 62, 6, -152] };
    g.input.yaw = -Math.PI / 2; g.input.pitch = 0;
    const out = { buffer: `${r.domElement.width}x${r.domElement.height}`, ms: {}, fps: {}, calls: {}, ktris: {} };
    const run = (k) => { batch(12); out.ms[k] = med(() => batch(14)); out.fps[k] = Math.round(1000 / out.ms[k]); out.calls[k] = r.info.render.calls; out.ktris[k] = Math.round(r.info.render.triangles / 1000); };
    run('horde40');
    for (const k in V) { T.cam = V[k]; run(k); }
    w.timeOfDay = 1; g.lastTod = -1; T.cam = null; run('horde40_night');
    return out;
  });
};
