// Fires every gameplay event that has a sound through the real event bus and checks: a recording is found for each, nothing
// throws, lasting sounds stop when their cause is over, voices are freed, memory stays small. Muted; records nothing to disk
// unless --wav 1 is given.
import { tap, record } from './audio-tap.mjs';
export const options = { size: '640x360', quality: 'low' };
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

export default async (t, opt) => {
  await t.start({ tod: 0.1, game: { mode: 'campaign', chapter: 1 } });
  await tap(t);
  await t.evaluate(async () => {
    const G = window.game, A = G.audio.audio, W = G.world;
    W.script = null; W.shared.scene = null; W.shared.lures.length = 0; W.zombies.length = 0; A.voices2.stopAll();
    await A.bank.world();
    const p = W.player.pos, V3 = p.constructor;
    window.P = (x = 0, y = 0, z = 0) => new V3(p.x + x, p.y + y, p.z + z);
    window.fire = (type, e) => W.events.emit(type, e);
    // the ear at the player's head, wherever the camera is
    const ear = A.setListener.bind(A);
    A.setListener = (_, f, u) => { const q = W.player.pos; ear({ x: q.x, y: q.y + 1.6, z: q.z }, f, u); };
    setInterval(() => window.T.step(1, 1 / 30), 33); // the harness holds the frame loop; let it run
  });
  const me = await t.evaluate(() => window.game.world.localPlayerId);
  const N = { x: 0, y: 1, z: 0 };
  const list = [];
  const add = (label, type, body) => list.push([label, type, body]);
  for (const w of ['pistol', 'revolver', 'smg', 'rifle', 'shotgun', 'lmg', 'crossbow', 'arcgun']) {
    add(`shot ${w}`, 'shot', { shooterId: me, weapon: w, origin: [0, 1.5, 0], end: [0, 1, -20], hitSurface: null, predicted: true });
    for (const stage of ['start', 'magOut', 'magIn', 'end', 'rack', 'clean', 'fumble']) add(`reload ${w} ${stage}`, 'reload', { actorId: me, weapon: w, stage, position: [0, 0, 0] });
  }
  add('shot far', 'shot', { shooterId: 999, weapon: 'rifle', origin: [90, 2, 0], end: [0, 1, 0], hitSurface: null });
  for (const surface of ['concrete', 'metal', 'wood', 'ground', 'flesh']) add(`impact ${surface}`, 'impact', { point: [3, 1, 0], normal: N, surface });
  add('hit', 'hit', { targetId: 1, attackerId: me, damage: 20, point: [2, 1, 0], normal: N, headshot: false, surface: 'flesh' });
  add('headshot', 'hit', { targetId: 1, attackerId: me, damage: 20, point: [2, 1, 0], normal: N, headshot: true, surface: 'flesh' });
  add('death zombie', 'death', { id: 5, kind: 'zombie', killerId: me, headshot: false, position: [3, 0, 0] });
  add('death gib', 'death', { id: 5, kind: 'zombie', killerId: me, headshot: false, position: [3, 0, 0], gib: true });
  add('death player', 'death', { id: me, kind: 'player', killerId: 5, headshot: false, position: [0, 0, 0] });
  add('downed', 'downed', { id: me, kind: 'player', position: [0, 0, 0] });
  add('revived', 'revived', { id: me, byId: 2 });
  for (const kind of ['groan', 'near', 'scream']) add(`groan ${kind}`, 'zombieGroan', { id: 7, position: [5, 0, 2], kind });
  add('attack', 'zombieAttack', { id: 7, targetId: me, position: [1, 0, 1] });
  add('gate hit', 'gateHit', { hp: 5, maxHp: 9, position: [6, 0, 0] });
  add('gate broken', 'gateBroken', { position: [6, 0, 0] });
  add('gate repaired', 'gateRepaired', { hp: 5, maxHp: 9, position: [4, 0, 0] });
  add('wave start', 'waveStart', { wave: 2, count: 9 });
  add('prep tick', 'prepTick', { wave: 2, secondsLeft: 3 });
  for (const kind of ['ammo', 'health', 'weapon', 'scrap']) add(`pickup ${kind}`, 'pickup', { playerId: me, kind, item: 'x' });
  for (const [type, e] of [['weaponSwitch', { actorId: me, weapon: 'smg' }], ['meleeSwing', { actorId: me, position: [0, 0, 0] }], ['footstep', { actorId: me, position: [0, 0, 0], surface: 'concrete', loud: true }], ['jump', { actorId: me, position: [0, 0, 0] }], ['land', { actorId: me, position: [0, 0, 0] }], ['dryFire', { actorId: me, position: [0, 0, 0] }], ['dodge', { actorId: me, position: [0, 0, 0] }], ['playerDamaged', { playerId: me, amount: 12, fromDir: null, health: 70 }], ['heal', { playerId: me, position: [0, 0, 0] }], ['perk', { playerId: me, perk: 'x' }], ['upgrade', { playerId: me, weapon: 'smg', tier: 2 }], ['note', { id: 'x', playerId: me }], ['chapter', { n: 2, title: '', sub: '' }], ['objective', { id: 'x', title: '', state: 'done' }]]) add(type, type, e);
  for (const stage of ['pin', 'release']) add(`grenade ${stage}`, 'grenadeThrow', { actorId: me, stage, position: [0, 1, 0] });
  add('grenade bounce', 'grenadeBounce', { id: 1, position: [4, 0, 0], speed: 7, surface: 'concrete' });
  add('grenade', 'grenadeExplode', { id: 1, ownerId: me, position: [9, 0, 0], floorY: 0, radius: 5, kills: 0, cause: 'grenade' });
  add('cylinder', 'grenadeExplode', { id: 1, ownerId: me, position: [9, 0, 4], floorY: 0, radius: 5, kills: 0, cause: 'lpg' });
  add('blast far', 'grenadeExplode', { id: 1, ownerId: me, position: [95, 0, 4], floorY: 0, radius: 5, kills: 0 });
  add('arc', 'arc', { points: [[0, 1, 0], [3, 1, 0], [6, 1, 0]] });
  for (const kind of ['acid', 'molotov']) add(`lob ${kind}`, 'lob', { kind, from: [6, 1, 0], to: [1, 0, 0], dur: 0.6 });
  for (const act of ['scream', 'spit', 'charge', 'slam', 'burst', 'helmet', 'molotov', 'stagger', 'horde', 'trip', 'runover', 'hiss', 'missed', 'bang', 'paw']) add(`special ${act}`, 'special', { id: 7, type: 'walker', act, position: [4, 0, 1] });
  for (const act of ['appear', 'retreat', 'check', 'slam', 'kneel']) add(`proctor ${act}`, 'special', { id: 8, type: 'proctor', act, position: [6, 0, 1] });
  for (const n of [0, 1]) add(`bell ${n}`, 'bell', { n, zone: 'x' });
  for (const state of ['new', 'done', 'late']) add(`assignment ${state}`, 'assignment', { id: 'x', title: '', state });
  for (const kind of ['can', 'siren']) add(`lure ${kind}`, 'lure', { id: 1, kind, position: [5, 0, 0], secs: 2 });
  for (const prop of ['supply_drop', 'door_barricade', 'av_desk', 'workbench', 'siren', 'sample_case', 'note', 'medkit', 'lost_found', 'id_card', 'heal', 'generator', 'fuel_can', 'centrifuge', 'bus_toolbox', 'breaker', 'booth_door', 'battery', 'ammo_box', '', 'something_new']) add(`used ${prop || '(none)'}`, 'used', { thing: 'x', prop, playerId: me, position: [1, 0, 0] });

  const bad = [], heard = {};
  const run = async () => {
    for (const [label, type, body] of list) {
      const r = await t.evaluate(([type, body]) => {
        const A = window.game.audio.audio, G = window.game.audio, c0 = { ...A.counts };
        A.stopAll(0.01); G.times.clear(); A.recent.clear();
        const e = { ...body };
        for (const k of ['position', 'origin', 'end', 'point', 'from', 'to']) if (Array.isArray(e[k])) e[k] = window.P(...e[k]);
        if (e.normal) { const v = window.P(); v.set(0, 1, 0); e.normal = v; }
        if (e.points) e.points = e.points.map((q) => window.P(...q));
        const before = new Set(A.shots);
        try { window.fire(type, e); } catch (x) { return { error: String(x) }; }
        return { n: A.shots.filter((s) => !before.has(s)).map((s) => s.name), missing: A.counts.missing - c0.missing };
      }, [type, body]);
      heard[label] = r.n;
      if (r.error || r.missing || (!r.n?.length && label !== 'special hiss')) bad.push(`${label}: ${JSON.stringify(r)}`);
      await wait(opt.wav ? 0.6 : 0.05);
    }
  };
  if (opt.wav) t.log(await record(t, 'every_event', run, 2)); else await run();
  const out = [`${list.length} events, ${bad.length} without a sound`, ...bad];

  // lasting sounds start and stop with their cause
  const last = async (what) => { await wait(1.2); return `${what}: ${await t.evaluate(() => window.game.audio.sustained.join(' ') || 'none')}`; };
  await t.evaluate(() => {
    const W = window.game.world, p = W.player.pos;
    W.shared.lures.push(...['can', 'alarm', 'siren'].map((kind, i) => ({ id: 90 + i, kind, x: p.x + 4 + i, y: p.y, z: p.z, r: 5, from: W.time, until: W.time + 60 })));
    W.hazards.list.push({ id: 77, kind: 'fire', x: p.x - 4, y: p.y, z: p.z, r: 2, ttl: 60, age: 0, owner: 0 });
    W.shared.things.generator = { ...(W.shared.things.generator ?? {}), id: 'generator', prop: 'generator', pos: [p.x, p.y, p.z + 6], yaw: 0, state: 'busy', p: 0, label: '', hold: 0, cost: 0, r: 2 };
  });
  out.push(await last('everything on'));
  await t.evaluate(() => { const W = window.game.world; W.shared.lures.length = 0; W.hazards.list.length = 0; W.shared.things.generator.state = 'ready'; });
  out.push(await last('all over'));

  // roll call with recorded answers when there are any, throats when there are none
  out.push('roll call: ' + await t.evaluate(async () => {
    const G = window.game, W = G.world, A = G.audio.audio;
    W.zombies.length = 0; for (let i = 0; i < 5; i++) W.spawnAt('walker', W.player.pos.x + 3 + i, W.player.pos.y, W.player.pos.z + 2);
    const c = A.counts.played, v = A.voices2.stats.played;
    window.fire('shout', { playerId: W.localPlayerId, position: window.P(), voice: 'male', answered: 5, hall: 0 });
    await new Promise((r) => setTimeout(r, 2500));
    return `${A.voices2.stats.played - v} recorded voices, ${A.counts.played - c} other sounds`;
  }));

  // the place, at each hour and in the rain
  for (const [name, tod, rain] of [['morning', 0.05, 0], ['dusk', 0.5, 0], ['night', 1, 0], ['monsoon night', 1, 1]]) {
    out.push(`${name}: ` + await t.evaluate(async ([tod, rain]) => {
      const W = window.game.world, P = window.game.audio.place; W.zombies.length = 0; W.time = 0;
      Object.defineProperty(W, 'timeOfDay', { configurable: true, get: () => tod, set: () => {} }); W.env.rain = rain;
      for (let i = 0; i < 40; i++) { P.t = 0; P.update(0.01, { time: tod, rain, power: 1, fear: 0, quiet: false }); await new Promise((r) => setTimeout(r, 60)); }
      return P.playing.join(' ');
    }, [tod, rain]));
  }
  // music: which piece each mood starts, that a fight has none, and that nothing comes straight back
  const mood = async (m, tod, secs) => { await t.evaluate(([m, tod]) => { const W = window.game.world; W.shared.music = m; Object.defineProperty(W, 'timeOfDay', { configurable: true, get: () => tod, set: () => {} }); }, [m, tod]); await wait(secs); return `${m}@${tod}: ${await t.evaluate(() => { const S = window.game.audio.score; return `${S.playing ?? 'silence'}${S.now ? ` ${S.now.el.currentTime.toFixed(1)} s` : ''}`; })}`; };
  out.push('music  ' + [await mood('explore', 0.1, 8), await mood('explore', 1, 8), await mood('horde', 1, 4), await mood('explore', 1, 8), await mood('boss', 1, 5), await mood('safe', 1, 11), await mood('finale', 1.5, 8), await mood('none', 1, 6)].join(' | '));
  await t.evaluate(() => { const A = window.game.audio.audio; A.stopAll(); A.voices2.stopAll(); });
  await wait(1);
  out.push('at the end: ' + JSON.stringify(await t.evaluate(() => window.game.audio.audio.stats)));
  if (opt.names) out.push(JSON.stringify(heard));
  return out.join('\n');
};
