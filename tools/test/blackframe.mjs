import { writeFileSync, mkdirSync } from 'node:fs';
/**
 * A bot plays with the picture on, every drawn frame is measured, and frames that come out much darker than the ones
 * around them are reported with a picture and where the camera was.
 *   CH=0..4 | MODE=endless, SECS=70, FROM=seconds skipped without drawing, node tools/test/run.mjs tools/test/blackframe.mjs --out dir --size 640x360
 */
export default async (t) => {
  const ch = Number(process.env.CH ?? 0), mode = process.env.MODE ?? 'campaign', secs = Number(process.env.SECS ?? 60), from = Number(process.env.FROM ?? 0);
  await t.ready();
  if (process.env.SEED) await t.evaluate((s) => { globalThis.__seed = s; }, Number(process.env.SEED));
  await t.start({ tod: 0.05, hud: false, freeze: false, game: { mode, chapter: ch, difficulty: 'core' } });
  await t.evaluate(async ({ from }) => {
    const { Bot } = await import('/tools/test/bot-page.ts'), g = game, w = g.world, b = new Bot(w, { god: true, skill: 1, choice: 0 }), inputs = new Map();
    for (let i = 0; i < from * 60; i++) { b.tick(1 / 60); inputs.set(w.localPlayerId, b.pin); w.update(1 / 60, inputs); }
    g.input.sample = (pin) => { b.tick(1 / 60); Object.assign(pin, b.pin); g.input.yaw = b.pin.yaw; g.input.pitch = b.pin.pitch; };
    g.input.locked = true;
    const c = document.createElement('canvas'); c.width = 48; c.height = 27; const x = c.getContext('2d', { willReadFrequently: true });
    globalThis.B = { hist: [], bad: [], n: 0, pend: null,
      lum() { x.drawImage(g.engine.renderer.domElement, 0, 0, 48, 27); const d = x.getImageData(0, 0, 48, 27).data; let s = 0, z = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; s += v; if (v < 12) z++; } return [s / (48 * 27 * 3), z / (48 * 27)]; },
      run(n) {
        for (let i = 0; i < n; i++) {
          T.step(1); B.n++;
          const [l, z] = B.lum(), h = B.hist, C = g.engine.camera, prev = h.slice(-8), med = prev.map((q) => q.l).sort((a, b) => a - b)[prev.length >> 1] ?? l, zp = prev.length ? prev.reduce((a, q) => a + q.z, 0) / prev.length : z;
          const nan = !C.matrixWorld.elements.every(Number.isFinite);
          if (nan || (prev.length > 4 && med > 4 && (l < med * 0.5 || (z > zp + 0.35)))) { if (B.bad.length < 24) B.bad.push({ frame: B.n, time: +w.time.toFixed(2), lum: +l.toFixed(1), before: +med.toFixed(1), black: +z.toFixed(2), nan, scene: w.shared.scene?.id ?? '', cam: C.position.toArray().map((v) => +v.toFixed(2)), me: w.player.pos.toArray().map((v) => +v.toFixed(2)), alive: w.player.alive, downed: w.player.downed, aim: w.player.aiming, img: g.engine.renderer.domElement.toDataURL('image/jpeg', 0.7) }); }
          else h.push({ l, z });
          if (h.length > 10) h.shift();
          if (B.bad.length && B.bad.at(-1).frame === B.n - 6) { B.hist.length = 0; }
        }
        return [w.time, B.bad.length];
      } };
  }, { from });
  const t0 = Date.now(); let at = 0;
  for (let i = 0; i < secs * 60 && Date.now() - t0 < 115e3; i += 120) [at] = await t.evaluate(() => B.run(120));
  const bad = await t.evaluate(() => B.bad.splice(0)), n = await t.evaluate(() => B.n);
  const dir = process.env.DIR ?? 'media/r2/black'; mkdirSync(dir, { recursive: true });
  t.log(`${mode} ${ch}: ${n} frames drawn up to ${at.toFixed(0)} s, ${bad.length} dark ones`);
  for (const b of bad) { const f = `${dir}/${mode}${ch}_${b.frame}.jpg`; writeFileSync(f, Buffer.from(b.img.split(',')[1], 'base64')); delete b.img; t.log(JSON.stringify(b), f); }
};
