// A cutscene as a film. Pictures: an even clock, one jpg per frame with everything the screen shows; sound: the same scene once in real time.
//   SC=intro PART=0 OF=4 FPS=30 node tools/test/run.mjs tools/test/film.mjs --size 1280x720 --quality high --out media/film/intro     (pictures, N runs at once)
//   scenes that a script leads (encore, finale): SCRIPT=register, one run, LEN seconds at most
//   SC=intro SOUND=1 node tools/test/run.mjs tools/test/film.mjs --size 320x180 --quality low --out media/film/intro                     (scene.wav)
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { tap, record } from './audio-tap.mjs';
const E = process.env, SC = E.SC ?? 'intro', FPS = +(E.FPS ?? 30);

/** the campaign's own script stands still; the scene is set by hand and its lines are sent when they are due */
const setup = async (a) => {
  const w = game.world, S = (await import('/src/sim/campaign/scenes.ts')).SCENES[a.SC];
  await new Promise((r) => { const q = setInterval(() => { if (game.charLib.clips.map.has('phoneM')) { clearInterval(q); r(); } }, 100); setTimeout(r, 10000); });
  w.script.update = () => {}; game.hud.subT = 0; game.hud.sub?.classList.remove('on'); w.env.power = a.POW; w.timeOfDay = a.TOD;
  for (const r of a.RES) w.shared.rescued.push(r);
  if (a.BOSS) { const [x, y, z] = a.BOSS, b = w.spawnAt('proctor', x, y, z, { yaw: Math.PI }); b.maxHealth = b.health = 9e4; w.boss.body = b; }
  window.SAID = []; w.events.on('voice', (e) => SAID.push(`${e.id}=${(w.time - (window.FILM?.t0 ?? w.shared.scene?.t0 ?? 0)).toFixed(3)}`)); // what was said when, for tools that lay sound and picture together
  if (a.SCRIPT) { // the real thing: the chapter's own generator speaks the lines and sets the cues
    const c = w.script.ctx, gen = (await import('/src/sim/campaign/chapters.ts'))[a.SCRIPT];
    window.FILM = { over: false, go() { c.reset(); const task = c.spawn(c.cutscene(a.SC, gen(c))); if (a.SCRIPT === 'register') { w.director.clearHordes(); w.director.running = false; for (const z of [...w.zombies]) z.health = 0; w.bus.active = w.bus.running = w.bus.hold = true; w.bus.place(w.bus.length * 0.985); w.timeOfDay = 1.42; c.spawn(c.dayTo(1.54, 38)); c.mood('finale'); } const t0 = w.time; this.t0 = t0; w.script.update = (dt) => { c.tick(dt); if (task.done) this.over = true; }; }, due() { return this.over ? 1e9 : w.time - this.t0; } };
    return a.LEN;
  }
  const lines = [...S.lines].sort((p, q) => p[0] - q[0]); let k = 0;
  window.FILM = { len: S.shots.reduce((n, q) => n + q.d, 0), go(at) { w.shared.scene = { id: a.SC, t0: w.time - at, live: false, skips: [] }; w.touch(); k = lines.findIndex((l) => l[0] >= at - 1e-3); if (k < 0) k = lines.length; },
    due() { const t = w.time - w.shared.scene.t0; while (k < lines.length && lines[k][0] <= t) w.events.emit('voice', { id: lines[k++][1] }); return t; } };
  return window.FILM.len;
};
export default async (t) => {
  const opt = { SC, SCRIPT: E.SCRIPT ?? '', LEN: +(E.LEN ?? 200), POW: +(E.POW ?? 1), TOD: +(E.TOD ?? 0.05), RES: (E.RES ?? '').split(',').filter(Boolean), BOSS: E.BOSS ? E.BOSS.split(',').map(Number) : null }, game = { mode: 'campaign', chapter: +(E.CH ?? 3), difficulty: 'core' };
  if (E.SOUND) {
    await t.ready();
    await t.evaluate(async (g) => { await window.game.startGame(g); const q = window.game; q.input.locked = true; q.input.requestLock = () => {}; q.pause = () => {}; window.game.world.updateTimeOfDay = () => {}; }, game);
    await tap(t);
    const len = await t.evaluate(setup, opt);
    await new Promise((r) => setTimeout(r, 11000));
    await record(t, 'scene', async () => { await t.evaluate((len) => new Promise((done) => { FILM.go(0); const q = setInterval(() => { if (FILM.due() >= len) { clearInterval(q); done(); } }, 8); }), len); }, 0.2);
    t.log('sound', len.toFixed(2), 's'); return;
  }
  await t.start({ hud: true, freeze: true, game });
  const len = await t.evaluate(setup, opt), N = Math.round(Math.min(len, +(E.END ?? 1e3)) * FPS), p = +(E.PART ?? 0), of = +(E.OF ?? 1), from = +(E.F0 ?? Math.floor(N * p / of)), to = +(E.F1 ?? Math.floor(N * (p + 1) / of));
  await t.evaluate(([at, f, ff]) => { // transitions and animations of the overlay run on the film's clock
    const seen = new Map(); window.TICK = (n) => { T.step(1, 1 / f); const over = FILM.due() > 1e8; for (const a of document.getAnimations()) { if (!seen.has(a)) seen.set(a, n); try { a.pause(); a.currentTime = (n - seen.get(a)) * 1000 / f; const e = a.effect.getComputedTiming().endTime; if (a.currentTime >= e) a.finish(); } catch {} } return over; };
    FILM.go(Math.max(0, at)); if (ff) { const r = game.post.render; game.post.render = () => {}; for (let i = 0; i < ff; i++) TICK(i - ff); game.post.render = r; } }, [Math.max(0, from / FPS - 0.5), FPS, opt.SCRIPT ? Math.max(0, from - 15) : 0]);
  const lead = Math.round(Math.min(0.5, from / FPS) * FPS);
  for (let i = -lead; i < to - from; i++) {
    if (await t.evaluate((n) => TICK(n), i)) { t.log('over at', i); break; }
    if (i >= 0) writeFileSync(path.join(t.outDir, `f${String(from + i).padStart(5, '0')}.jpg`), await t.page.screenshot({ type: 'jpeg', quality: 92 }));
  }
  t.log('frames', from, to); if (E.SAID) t.log(await t.evaluate(() => SAID.join(' ')));
};
