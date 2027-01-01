import path from 'node:path';
import { tap, record } from '../audio-tap.mjs';
import { load, picture, rms, SR } from '../../audio/dsp.mjs';
/** Records (muted, never played) what a ride sounds like in the game and prints levels next to a gunshot, a step and a groan. */
export default async function ({ t, put, kind, opt }) {
  await tap(t);
  const A = (fn, a) => t.evaluate(fn, a), wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
  await A((all) => {
    const A = window.game.audio.audio; if (!all) { A.ambVol.gain.value = 0; A.setMusicVolume(0); A.ambVol.gain.setValueAtTime(0, 0); }
    // the harness holds the frame loop: run it by the clock
    let last = performance.now(); setInterval(() => { const now = performance.now(), n = Math.min(6, Math.round((now - last) / 1000 * 60)); if (n > 0) { last = now; window.T.step(n); } }, 20);
  }, !!opt.all);
  const db = (x) => (20 * Math.log10(x + 1e-9)).toFixed(0), out = [];
  const take = async (name, fn, tail = 0.4) => { const f = await record(t, `${kind}_${name}`, fn, tail), file = /\S+\.wav/.exec(String(f))?.[0] ?? path.join(t.outDir, `${kind}_${name}.wav`), x = load(file); let top = 0; for (let i = 0; i + 3528 < x.length; i += 1764) top = Math.max(top, rms(x, i, i + 3528)); out.push(`${name.padEnd(8)} mean ${db(rms(x))} loudest 80 ms ${db(top)}  each 0.5 s: ${Array.from({ length: Math.floor(x.length / SR * 2) }, (_, i) => db(rms(x, i * SR / 2, (i + 1) * SR / 2))).join(' ')}`); picture(x, file.replace('.wav', '.png'), { n: 2048, h: 300, lo: 40 }); return file; };
  const keys = (k) => A((k) => Object.assign(window.R.keys, { w: 0, s: 0, a: 0, d: 0, space: 0 }, k), k);
  // things everybody knows, for comparison
  await A(async () => { const G = window.game.audio; await G.rides.load(); });
  await take('pistol', () => A(() => window.game.audio.audio.play('pistol', { volume: 0.9 })));
  await take('steps', async () => { for (let i = 0; i < 4; i++) { await A(() => window.game.audio.audio.play('step_concrete')); await wait(0.3); } });
  await take('groan', () => A(() => { const q = window.R.p.pos; window.game.audio.audio.play('z_groan', { position: { x: q.x + 4, y: q.y + 1.5, z: q.z } }); }), 1.2);
  await A(() => { const r = window.R.r; window.R.p.pos.set(r.m.x + 0.75 * Math.cos(r.m.yaw), r.m.y, r.m.z - 0.75 * Math.sin(r.m.yaw)); });
  await take('start', async () => { await A(() => { window.R.keys.ep = 1; }); await wait(4); });
  await take('horn', async () => { await A(() => { window.R.keys.horn = 1; }); await wait(0.5); await A(() => { window.R.keys.horn = 0; }); await wait(0.5); });
  await put(118, -127, 1.45); await A(() => { window.R.r.on = true; });
  await take('pull', async () => { await keys({ w: 1 }); await wait(3.2); await keys({ space: 1, d: 0 }); await wait(1.4); await keys({ s: 1 }); await wait(0.8); await keys({}); });
  // another one that comes by: the ear stays, the machine is sent past
  await A(() => { const { w, r, p } = window.R; w.rides.dismount(p, true); p.pos.set(95, p.pos.y, -119); w.rides.update = w.rides.settle = () => {}; r.m.lie = 0; });
  await take('pass', async () => { await A(() => { const r = window.R.r, A = window.game.audio.audio; let x = 55, last = performance.now(); const ear = A.setListener.bind(A); A.setListener = (_, f, u) => ear({ x: 90, y: r.m.y + 1.6, z: -119 }, f, u); window.R.fly = setInterval(() => { const now = performance.now(), dt = (now - last) / 1000; last = now; x += 20 * dt; r.m.x = r.m.px = x; r.m.z = r.m.pz = -124; r.m.vx = 20; r.m.vz = 0; r.m.v = 20; r.m.rpm = 0.7; r.m.throttle = 1; r.on = true; }, 8); }); await wait(4); await A(() => { clearInterval(window.R.fly); }); });
  t.log(out.join('\n')); t.log(JSON.stringify(await A(() => ({ stats: window.game.audio.audio.stats, run: window.game.audio.rides.running, sent: Array.from(window.game.audio.rides.sent[0]) }))));
}
