/**
 * When the exam has ended the Proctor sits for good: shots beside him, a scream, somebody waking next to him, a grenade, the
 * roll call, somebody running past. Then the last chapter goes on for a while with a fight around him.
 *   node tools/test/run.mjs tools/test/seated.mjs --quality low --size 480x270
 */
export default async (t) => {
  const save = { chapter: 3, flags: { mid_quad: 1, divya: 1, power: 1 }, notes: [], rescued: [], perks: [], points: 1500, score: 1500, kills: 50, scrap: 6, grenades: 2, molotovs: 0, heals: 2, selfRevive: true, time: 1200, difficulty: 'core', weapons: [{ id: 'rifle', mag: 30, reserve: 120, tier: 1 }] };
  await t.start({ freeze: true, hud: false, game: { mode: 'campaign', chapter: 3, save } });
  const r = await t.evaluate(async () => {
    const w = game.world, p = w.player, { emptyInput } = await import('/src/core/Input.ts'), pin = emptyInput(), inp = new Map([[w.localPlayerId, pin]]), log = [], bad = [];
    const step = (s) => { for (let i = 0; i < s * 60; i++) { pin.interact = !!w.shared.scene; for (const q of w.players) { q.health = q.maxHealth; q.downed = false; } w.update(1 / 60, inp); } };
    const until = (f, s) => { for (let i = 0; i < s * 4 && !f(); i++) step(0.25); return f(); };
    until(() => w.shared.objectives.some((o) => o.id === 'quad'), 30);
    p.pos.set(37, 6, -78); p.snapshotPrev(); p.teleportSeq++;
    if (!until(() => w.boss.fight && !w.shared.scene, 30)) return { log, bad: ['the fight did not start'] };
    const him = w.boss.body;
    for (let k = 0; k < 40 && !w.boss.kneeling; k++) { him.health = Math.max(1, him.maxHealth * [0.67, 0.32, 0][Math.min(2, k)]); step(2.6); }
    w.handlers.get('hand_bell')(p);
    if (!until(() => w.shared.chapter === 5 && !w.shared.scene, 60)) return { log, bad: ['chapter 5 did not start'] };
    const at = him.pos.clone(), look = (what) => { const up = !him.dormant || him.wakeT > 0, m = him.pos.distanceTo(at); log.push(`${what}: ${up ? 'HE IS UP' : 'sits'}, moved ${m.toFixed(1)} m, asks for a card: ${w.boss.asks(p)}`); if (up || m > 0.5 || w.boss.asks(p)) bad.push(what); };
    p.pos.set(at.x + 2.5, at.y, at.z); p.snapshotPrev();
    step(1); look('standing beside him');
    w.noise(p.pos, 60, 0.3); step(2); look('a shot beside him');
    const z = w.spawnAt('walker', at.x + 1.5, at.y, at.z + 1, { dormant: true }); w.noise(z.pos, 5, 0.1); step(3); look('a neighbour wakes');
    w.tricks.rollCall(p); step(3); look('the roll call');
    w.damageZombie(him, 500, p, him.pos.clone(), at.clone().set(1, 0, 0), false, null, 'grenade'); step(2); look('a grenade');
    w.director.horde(10, at.clone()); step(25); look('25 s of fighting around him');
    p.pos.set(at.x + 30, at.y, at.z); step(10); look('everybody gone on');
    return { log, bad };
  });
  r.log.forEach((l) => t.log(l)); r.bad.forEach((b) => t.log('BAD', b)); if (!r.bad.length) t.log('ALL OK');
};
