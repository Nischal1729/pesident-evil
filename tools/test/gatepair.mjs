/**
 * Divya and Arjun at the shut main gate (chapter 1), once for every choice: whoever is let in has to get in, the gate has to open for
 * them and shut again, and nobody else may come through meanwhile. PICK=0 both, 1 only her, 2 nobody; none: all three. SHOTS=1: pictures.
 */
export default async (t) => {
  await t.ready();
  const picks = process.env.PICK ? [+process.env.PICK] : [0, 1, 2];
  let bad = 0;
  for (const pick of picks) {
    await t.start({ hud: true, freeze: true, game: { mode: 'campaign', chapter: 0, difficulty: 'core' } });
    await t.evaluate(() => {
      const w = game.world, inp = new Map(); window.GP = { log: [], t0: 0, out: new Set() };
      GP.find = (n) => w.survivors.find((s) => s.civil && s.name === n);
      GP.g = w.gates[0]; GP.mid = [(GP.g.a[0] + GP.g.b[0]) / 2, (GP.g.a[1] + GP.g.b[1]) / 2];
      GP.deep = (s) => +((s.pos.x - GP.mid[0]) * GP.g.inward[0] + (s.pos.z - GP.mid[1]) * GP.g.inward[1]).toFixed(2);
      // the wave before it, without a fight: every infected falls over as it comes, the gate stays whole
      for (let i = 0; i < 60 * 240 && !GP.find('Divya'); i++) {
        if (w.shared.scene && !w.shared.scene.skips.includes(w.player.id)) w.shared.scene.skips.push(w.player.id);
        for (const z of w.zombies) if (z.alive) w.damageZombie(z, 9999, null, z.pos.clone(), z.pos.clone().set(1, 0, 0), false, null, 'grenade');
        w.player.health = 100; GP.g.hp = GP.g.maxHp; w.update(1 / 60, inp);
      }
      const p = w.player; p.pos.set(GP.mid[0] + GP.g.inward[0] * 6.5, 3.2, GP.mid[1] + 1.8); p.snapshotPrev(); p.teleportSeq++;
      game.input.yaw = p.yaw = p.aimYaw = Math.atan2(GP.g.inward[0], GP.g.inward[1]); game.input.pitch = -0.04;
    });
    const look = () => t.evaluate((pick) => {
      const w = game.world, ch = w.shared.choice, D = GP.find('Divya'), A = GP.find('Arjun');
      if (ch) ch.votes[w.player.id] = pick;
      return { t: +w.time.toFixed(1), ajar: GP.g.ajar, broken: GP.g.broken, d: D && GP.deep(D), at: D && [+D.pos.x.toFixed(1), +D.pos.z.toFixed(1), D.route.length], a: A && GP.deep(A), inside: w.zombies.filter((z) => z.alive && GP.deep(z) > 0 && GP.deep(z) < 12).map((z) => z.type), goal: w.shared.objectives.filter((o) => !o.done).map((o) => o.id).join() };
    }, pick);
    const seen = [];
    let chosen = 0;
    for (let i = 0; i < 130; i++) {
      const q = await look(); seen.push(q);
      if (/Hear|gate_two/.test(q.goal) === false && !q.at && i > 20) break;
      if (q.ajar) chosen ||= i;
      if (process.env.SHOTS && chosen && i < chosen + 14) await t.shot(`pair${pick}_${String(i - chosen).padStart(2, '0')}`, 1);
      await t.evaluate((n) => { const w = game.world; for (let k = 0; k < n; k++) { w.player.health = 100; T.step(1); } }, 30);
    }
    const open = seen.filter((q) => q.ajar).length * 0.5, inD = Math.max(...seen.map((q) => q.d ?? -99)), inA = Math.max(...seen.map((q) => q.a ?? -99)), last = seen.at(-1), runner = seen.some((q) => q.inside.includes('runner'));
    const ok = pick === 2 ? !open && inD < 0 && inA < 0 : open > 1 && open < 9 && inD > 8 && (pick === 0 ? inA > 3.5 && runner : inA < 0) && !seen.at(-1).ajar;
    if (!ok) bad++;
    t.log(`choice ${pick}: gate open ${open} s, Divya ${inD} m inside, Arjun ${inA} m, turned inside ${runner}, she ends ${last.at ? 'still at ' + last.at : 'gone'} ${last.t - seen[0].t | 0} s later  ${ok ? 'ok' : 'BAD'}`);
    if (process.env.LOG) for (const q of seen) t.log(JSON.stringify(q));
  }
  t.log(bad ? `${bad} BAD` : 'ALL OK');
};
