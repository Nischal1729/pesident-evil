/**
 * Contact sheet of the combat effects in the real scene: every effect at a few moments of its life, on the raised entry
 * road (3.2 m up), then a real firefight through the simulation, then the frame cost of the effects.
 *   node tools/test/run.mjs tools/test/fx.mjs --size 800x450 --out media/shots/fx [--tod 1] [--only fire,gas] [--perf 1]
 */
export const options = { size: '800x450', out: 'media/shots/fx' };
const LIST = {
  flash: [[0, 2], (F, V, B) => { const m = V(0, 1.4, 1.5), d = V(0, 0, -1, 1); F.muzzleFlash(m, d, 'rifle'); F.tracer(m, V(0.3, 1.3, -30)); F.shellEject(V(0, 1.4, 1.8), V(1, 0, 0, 1), 'rifle'); }],
  shotgun: [[0, 4, 14], (F, V) => { const m = V(0, 1.4, 1.5), d = V(0, 0, -1, 1); F.muzzleFlash(m, d, 'shotgun'); for (let i = -2; i < 3; i++) F.tracer(m, V(i * 0.7, 1.2, -18), 0.6); }],
  impacts: [[1, 8, 30], (F, V) => { const n = V(0, 1, 0, 1); ['concrete', 'metal', 'wood', 'ground', 'glass'].forEach((s, i) => F.impact(V(-2.4 + i * 1.2, 0, 0), n, s)); }],
  blood: [[2, 8, 40], (F, V) => { const d = V(0.9, 0, -0.4, 1); F.blood(V(-1, 1.2, 0), d, 1, false); F.blood(V(0.8, 1.6, 0), d, 1.6, true); }],
  gib: [[2, 10, 60], (F, V) => F.gib(V(0, 1.6, 0), V(0.4, 0.6, -0.3, 1))],
  pool: [[30, 420], (F, V) => F.bloodPool(V(0, 0, 0), 1)],
  explosion: [[1, 5, 14, 40, 120], (F, V) => F.explosion(V(0, 0.1, -3), V(0, 0, 0).y)],
  fire: [[10, 90, 200], (F, V) => F.fire(901, V(0, 0, -2), 3.4)],
  gas: [[30, 150], (F, V) => F.gas(902, V(0, 0, -2), 3.6)],
  acid: [[24, 52, 56, 64], (F, V) => F.acidSpit(V(-3, 1.6, -6), V(0, 0, 0), 0.9)],
  acidpool: [[30, 120], (F, V) => F.acidPool(903, V(0, 0, 0), 1.9)],
  molotov: [[20, 53, 58, 70], (F, V) => F.molotov(V(-3, 1.6, 2), V(0, 0, -2), 0.85)],
  arc: [[1, 5, 12], (F, V) => { const m = V(-3, 1.4, 1.5); F.muzzleFlash(m, V(1, 0, -0.4, 1), 'arcgun'); F.arc([m, V(0, 1.2, -1), V(2, 1.2, -3), V(4, 1.2, -1)]); }],
  slam: [[2, 10, 30], (F, V) => F.shockwave(V(0, 0, -2), 6)],
  sparks: [[2, 10], (F, V) => F.sparks(V(0, 1.6, 0), V(0, 1, 0, 1))],
  heal: [[10, 30], (F, V) => F.heal(V(0, 0, 0))],
  column: [[30], (F, V) => F.smokeColumn(904, V(-20, 0, -60), 45)],
};
export default async (t, opt) => {
  const tod = Number(opt.tod ?? 0.05), tag = tod > 0.6 ? 'n' : 'd';
  await t.start({ tod });
  const at = await t.evaluate(() => {
    const g = window.game, p = g.world.player.pos;
    if (g.fx && !g.fx.probe) g.fx.probe = g.world.collision;
    window.T.step(30);
    const x = p.x + 8, z = p.z;
    return [x, g.world.collision.groundAt(x, z, p.y + 1.5), z];
  });
  t.log('origin', at.map((v) => +v.toFixed(2)).join(', '));
  if (!opt.perf) {
    const only = opt.only?.split(',');
    for (const k in LIST) {
      if (only && !only.includes(k)) continue;
      const [frames, fn] = LIST[k];
      const wide = ['explosion', 'fire', 'gas', 'molotov', 'slam', 'acid'].includes(k);
      const [x, y, z] = at;
      await t.cam(k === 'column' ? [x, y + 1.8, z + 6, x - 20, y + 16, z - 60, 60] : wide ? [x, y + 2.2, z + 5.2, x, y + 1.2, z - 2, 65] : [x, y + 1.9, z + 4.2, x, y + 0.8, z, 55]);
      await t.evaluate(() => { window.game.fx.clear(); window.T.step(3); });
      await t.page.evaluate(`(() => { const F = window.game.fx, P = window.game.world.player.pos; const V = (x, y, z, dir) => { const v = P.clone(); return dir ? v.set(x, y, z).normalize() : v.set(${x} + x, ${y} + y, ${z} + z); }; (${fn.toString()})(F, V); })()`);
      let n = 0;
      for (const f of frames) { if (f - n > 1) await t.step(f - n - 1); await t.shot(`${tag}_${k}_${String(f).padStart(3, '0')}`, 1); n = f; }
      await t.evaluate(() => { for (let i = 901; i < 905; i++) window.game.fx.clearArea(i); });
    }
  }
  if ((!opt.only || opt.only === 'fight') && !opt.perf) { // a firefight through the simulation itself
    await t.cam(null);
    const r = await t.evaluate(() => {
      const g = window.game, w = g.world, p = w.player;
      g.fx.clear();
      w.skipPrep(); w.stateT = 0.01; T.step(3);
      w.opts.maxZombies = 14; w.toSpawn = 0;
      for (let i = 0; i < 14; i++) w.spawnZombie();
      w.zombies.forEach((z, i) => { z.pos.set(p.pos.x + 7 + (i % 5) * 1.6, p.pos.y, p.pos.z - 3 + (i % 7)); z.prev.copy(z.pos); });
      g.input.yaw = -Math.PI / 2; g.input.pitch = 0;
      let shots = 0; w.events.on('shot', () => shots++);
      window.__shots = () => shots;
      return w.zombies.length;
    });
    t.log('zombies', r);
    for (let i = 0; i < 4; i++) {
      await t.evaluate(() => { const g = window.game; for (let k = 0; k < 22; k++) { g.input.mouse?.add?.(0); g.input.fire = true; g.input.buttons?.add?.(0); T.step(1); } });
      await t.shot(`${tag}_fight_${i}`, 1);
    }
    t.log('shots', await t.evaluate(() => window.__shots()), JSON.stringify(await t.evaluate(() => window.game.fx.stats())));
  }
  if (opt.perf) return t.evaluate(([x, y, z]) => { // A/B with the effects switched on and off in the same view
    const g = window.game, r = g.engine.renderer, gl = r.getContext(), px = new Uint8Array(4), F = g.fx, P = g.world.player.pos;
    const V = (a, b, c) => P.clone().set(x + a, y + b, z + c), N = P.clone().set(0, 1, 0), D = P.clone().set(0, 0, -1);
    T.cam = [x, y + 2.2, z + 5.2, x, y + 1.2, z - 2, 65];
    const batch = (n, f) => { const t0 = performance.now(); for (let i = 0; i < n; i++) { f?.(i); T.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; };
    const med = (f, n = 24) => { const a = Array.from({ length: 7 }, () => batch(n, f)).sort((p, q) => p - q); return +a[3].toFixed(2); };
    const out = { buffer: `${r.domElement.width}x${r.domElement.height}` };
    F.clear(); batch(40);
    out.idle = med();
    const shoot = (i) => { if (i % 6 === 0) { const m = V(0, 1.4, 1.5); F.muzzleFlash(m, D, 'rifle'); F.tracer(m, V(0.3, 1.3, -30)); F.shellEject(m, N, 'rifle'); F.impact(V(1, 0, -3), N, 'concrete'); F.blood(V(-1, 1.2, -2), D, 1, i % 12 === 0); } };
    out.firefight = med(shoot); out.idle2 = (F.clear(), batch(10), med());
    F.fire(901, V(0, 0, -2), 3.4); batch(120); out.oneFire = med(); F.clearArea(901); F.clear(); batch(10);
    F.gas(902, V(0, 0, -2), 3.6); batch(120); out.oneGas = med(); F.clearArea(902); F.clear(); batch(10);
    out.explosionPeak = +Math.max(...Array.from({ length: 3 }, () => { F.clear(); F.explosion(V(0, 0.1, -3), y); batch(3); return batch(20); })).toFixed(2);
    F.clear(); F.fire(901, V(-3, 0, -2), 3.4); F.gas(902, V(4, 0, -4), 3.6); F.smokeColumn(904, V(-20, 0, -60), 45); batch(120); F.explosion(V(0, 0.1, -5), y);
    out.everything = med(shoot); out.stats = F.stats();
    out.idle3 = (F.clear(), [901, 902, 904].forEach((i) => F.clearArea(i)), batch(20), med());
    return out;
  }, at);
};
