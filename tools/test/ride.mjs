/**
 * Rides over the campus without anybody at the keys: a route of points, steered by a simple pilot through the same keys a
 * player has. Logs speed, lean, falls, stuck places, height over the drawn ground, and takes film strips.
 *
 *   node tools/test/run.mjs tools/test/ride.mjs --out media/out/ride [--kind scooter] [--part loop|drill|all] [--strip 1]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sheet } from './ride/sheet.mjs';
export const options = { size: '960x540', quality: 'low' };

/** The round trip: gate, loop road round the blocks, back road, east road, the small road down into the parking. */
export const LOOP = {
  loop: [[118, -127], [100, -124.5], [88, -123.2], [74, -128], [74, -136], [80, -149], [89, -166], [90, -172], [80.4, -178], [67.3, -186.3], [39.5, -199.5], [24, -206], [-4, -205.5], [-38.4, -203], [-54, -200.5], [-62.6, -192], [-65, -178], [-66, -160]],
  parking: [[140, -127.5], [150, -127.5], [152, -123], [151.5, -119.2], [148.2, -116.5], [140, -114.6], [134.2, -113.6]],
};

export default async function (t, opt) {
  const kind = opt.kind ?? 'motorcycle', part = opt.part ?? 'drill';
  await t.start({ tod: 0.05, hud: !!opt.hud, game: { mode: 'endless' } });
  await t.evaluate((kind) => {
    const g = window.game, w = g.world; w.state = 'rest'; w.stateT = 1e9; w.zombies.length = 0;
    const p = w.player, r = w.rides.list.find((q) => q.kind === kind) ?? w.rides.add(kind, 128, w.collision.groundAt(128, -126, 9), -126, 1.5, { marked: true });
    window.R = { g, w, p, r, keys: { w: 0, s: 0, a: 0, d: 0, space: 0, e: 0 }, log: [], ev: [], tick: 0 };
    const sample = g.input.sample.bind(g.input);
    g.input.sample = (o, c) => { const k = window.R.keys; sample(o, c); o.moveZ = k.w - k.s; o.moveX = k.d - k.a; o.brake = !!k.space; o.horn = !!k.horn; o.interact = !!k.e; o.interactPressed = !!k.ep; k.ep = 0; if (k.fire !== undefined) o.fire = !!k.fire; o.jump = !!k.space && !p.rideId; return o; };
    w.events.on('ride', (e) => window.R.ev.push([+w.time.toFixed(2), e.act, +e.v.toFixed(1)]));
    for (const s of w.survivors) if (s.kind === 'npc') { s.pos.set(100, s.pos.y, -128); }
    /** the rules only, nothing drawn */
    window.R.fast = (n = 1) => { for (let i = 0; i < n; i++) { g.input.sample(g.pin, true); g.pin.camX = NaN; g.inputs.set(w.localPlayerId, g.pin); w.update(1 / 60, g.inputs); } };
    window.R.on = () => { const d = (r.m.spec.body?.wide ?? 0.3) + 0.45; r.need.length = 0; r.fuel ||= 200; r.checked = true; p.pos.set(r.m.x + d * Math.cos(r.m.yaw), r.m.y, r.m.z - d * Math.sin(r.m.yaw)); window.R.keys.ep = 1; window.T.step(70); };
    window.R.put = (x, z, yaw, y = 99) => { const gy = w.collision.groundAt(x, z, y); r.m.lie = 0; r.m.place(x, gy, z, yaw); r.m.lean = 0; r.hp = 100; r.fuel = 200; if (!p.rideId) { p.tumbleT = -1; p.health = 100; w.rides.mount(p, r, 0); p.anim.mount.on = 1; } r.on = true; };
    window.R.say = () => { const m = r.m; return { t: +w.time.toFixed(2), x: +m.x.toFixed(1), z: +m.z.toFixed(1), y: +m.y.toFixed(2), v: +m.v.toFixed(2), lean: +(m.lean * 57.3).toFixed(1), slip: +(m.slip * 57.3).toFixed(1), pitch: +(m.pitch * 57.3).toFixed(1), rpm: +m.rpm.toFixed(2), air: +m.air.toFixed(2), on: p.rideId, hp: Math.round(p.health), g: m.ground }; };
  }, kind);
  const run = (keys, secs, every = 0.5) => t.evaluate((keys, secs, every) => { Object.assign(window.R.keys, { w: 0, s: 0, a: 0, d: 0, space: 0 }, keys); const out = []; const n = Math.round(secs * 60), k = Math.round(every * 60); for (let i = 0; i < n; i++) { window.T.step(1); if ((i + 1) % k === 0) out.push(window.R.say()); } return out; }, keys, secs, every);
  const show = (name, rows) => { t.log(`-- ${name}`); for (const r of rows) t.log(`  ${r.t} x ${r.x} z ${r.z} y ${r.y} v ${(r.v * 3.6).toFixed(0)} km/h lean ${r.lean} slip ${r.slip} pitch ${r.pitch} air ${r.air} rpm ${r.rpm} ${r.on ? '' : 'OFF'} hp ${r.hp} ${r.g}`); };
  const put = (...a) => t.evaluate((a) => window.R.put(...a), a);

  /** film: a picture every `dt` seconds while keys are held, put together as one sheet */
  const film = async (name, keys, secs, dt = 0.25, cols = 6) => {
    const dir = path.join(t.outDir, name); mkdirSync(dir, { recursive: true });
    const files = [];
    for (let i = 0, n = Math.round(secs / dt); i < n; i++) {
      const k = typeof keys === 'function' ? keys(i * dt) : keys;
      await run(k, dt, dt);
      const d = await t.evaluate(() => { window.T.step(1, 0); return window.game.engine.renderer.domElement.toDataURL('image/jpeg', 0.85); });
      const f = path.join(dir, `${String(i).padStart(3, '0')}.jpg`); writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); files.push(f);
    }
    sheet(files, path.join(t.outDir, `${name}.jpg`), cols, 480);
  };
  const api = { t, run, show, put, film, opt, kind };
  const parts = await import('./ride/' + part + '.mjs');
  await parts.default(api);
  if (part !== 'loop') t.log('events', JSON.stringify(await t.evaluate(() => window.R.ev)));
}
