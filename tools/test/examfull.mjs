/**
 * The exam hall is full whenever somebody gets there, whatever they did before (chapter 3, "On Air").
 *   WAY=again  looks in early, goes off for a while, comes back        WAY=south  comes in by the south door, never past the bags
 *   WAY=leave  starts the scene, walks off without the keys, comes back. None: all three, one after the other.
 */
export const options = { size: '960x540', out: 'media/shots/examfull' };
export default async (t) => {
  let bad = 0;
  for (const way of process.env.WAY ? [process.env.WAY] : ['again', 'south', 'leave']) {
    await t.start({ freeze: true, hud: true, game: { mode: 'campaign', chapter: 2 } });
    const r = await t.evaluate((way) => {
      const w = window.game.world, p = w.player, inp = new Map(), run = (s) => { for (let i = 0; i < s * 60; i++) { p.health = p.maxHealth = 1e5; for (const z of w.zombies) if (z.alive && !z.dormant && !z.exam) w.damageZombie(z, 99999, null, z.pos.clone(), z.pos.clone().set(1, 0, 0), false, null, 'grenade'); if (w.shared.scene) for (const q of w.players) if (!w.shared.scene.skips.includes(q.id)) w.shared.scene.skips.push(q.id); w.update(1 / 60, inp); } };
      for (let i = 0; i < 120 && !w.shared.objectives.some((o) => o.id === 'air'); i++) run(1);
      const put = (x, z, up = 0.9) => { const y = w.nav.surfaceY(x, z, up); p.pos.set(x, y, z); p.prev.copy(p.pos); p.vel.set(0, 0, 0); };
      const seats = () => w.zombies.filter((z) => z.exam && z.alive && z.dormant).length, goal = () => w.shared.objectives.find((o) => o.id === 'air')?.title, o = [], say = (k) => o.push([k, p.pos.toArray().map((v) => +v.toFixed(1)).join(), seats(), goal(), w.hush]);
      say('start');
      if (way === 'again') { put(8, -86); run(2); say('looked in'); put(70, -80, 10.3); run(75); say('in the lounge'); put(8, -86); run(2); say('back in the foyer'); put(-20, -90); run(2); say('at the bags'); }
      if (way === 'leave') { put(-20, -90); run(2); say('at the bags'); put(70, -80, 10.3); run(75); say('in the lounge'); put(-20, -90); run(2); say('back at the bags'); }
      if (way === 'south') { put(-10, -54.2); run(1); say('south corridor'); put(-25.5, -54.4); run(1); say('at the south door'); }
      put(-25.5, way === 'south' ? -57.5 : -79); run(1); say('in the hall');
      const yaw = way === 'south' ? 0 : Math.PI; game.input.yaw = p.yaw = p.aimYaw = yaw; game.input.pitch = -0.1;
      return { o, full: seats(), goal: goal() };
    }, way);
    for (const q of r.o) t.log(`  ${way}: ${q[0].padEnd(18)} at ${q[1].padEnd(16)} ${String(q[2]).padStart(2)} sitting, goal "${q[3]}", hush ${q[4]}`);
    const ok = r.full > 25 && /front table/.test(r.goal ?? ''); if (!ok) bad++;
    t.log(`${way}: ${r.full} candidates in the hall, scene ${/front table/.test(r.goal ?? '') ? 'on' : 'NOT on'}  ${ok ? 'ok' : 'BAD'}`);
    await t.shot(`hall_${way}`, 3);
  }
  t.log(bad ? `${bad} BAD` : 'ALL OK');
};
