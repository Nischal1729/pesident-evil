// Records what the (muted) game would send to the speakers in a few typical scenes, for measuring offline: levels, masking,
// tiring treble, loops that show. --only name,name to choose.
import { tap, record } from './audio-tap.mjs';
export const options = { size: '640x360', quality: 'low' };
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

/** where, hour, rain, seconds, what happens (runs in the page; `k` is the tick number, ten a second) */
const SCENES = {
  morning: { at: [104, 0, -60], tod: 0.05, rain: 0, secs: 40 },
  dusk: { at: [104, 0, -60], tod: 0.5, rain: 0, secs: 30 },
  night: { at: [104, 0, -60], tod: 1, rain: 0, secs: 40 },
  monsoon: { at: [104, 0, -60], tod: 1, rain: 1, secs: 25 },
  walk: { at: [104, 0, -60], tod: 1, rain: 0, secs: 15, walk: 1 },
  few: { at: [104, 0, -60], tod: 1, rain: 0, secs: 20, mob: 3 },
  fight: { at: [104, 0, -60], tod: 1, rain: 0, secs: 30, mob: 12, gun: 'rifle' },
  guns: { at: [104, 0, -60], tod: 0.3, rain: 0, secs: 34, range: 1 },
  talk: { at: [104, 0, -60], tod: 1, rain: 0, secs: 20, mob: 8, gun: 'smg', say: ['lab_hello', 'pr_card'] },
  boss: { at: [104, 0, -60], tod: 1, rain: 0, secs: 25, boss: 1 },
  // with music: `mood` as the script would set it, or a scene
  siege: { at: [104, 0, -60], tod: 1, rain: 0, secs: 34, mob: 12, gun: 'rifle', mood: 'horde', say: ['lab_hello', 'pr_card'] },
  siege2: { at: [104, 0, -60], tod: 1, rain: 0, secs: 25, mob: 12, gun: 'smg', mood: 'horde', chapter: 2 },
  siege3: { at: [104, 0, -60], tod: 1, rain: 0, secs: 25, mob: 12, gun: 'lmg', mood: 'horde', chapter: 3 },
  showdown: { at: [104, 0, -60], tod: 1, rain: 0, secs: 34, boss: 1, gun: 'rifle', mood: 'boss', say: ['pr_card', 'pr_late'] },
  opening: { at: [104, 0, -60], tod: 0.05, rain: 0, secs: 34, scene: 'intro', say: ['in_morning', 'in_exam'] },
  lounge: { at: 'lounge', tod: 0.6, rain: 0, secs: 34, mood: 'safe', say: ['c3_plan', 'lab_hello'] },
  auto: { at: 'auto', tod: 0.6, rain: 0, secs: 16, mood: 'none' },
};

export default async (t, opt) => {
  await t.start({ tod: 0.1, game: { mode: 'campaign', chapter: 1 } });
  await tap(t);
  await t.evaluate(async () => {
    const G = window.game, W = G.world, A = G.audio.audio;
    W.script = null; W.shared.scene = null; W.shared.music = 'horde'; W.zombies.length = 0; A.voices2.stopAll(); await A.bank.world();
    for (const s of [...W.survivors]) if (s.kind === 'npc') W.survivors.splice(W.survivors.indexOf(s), 1);
    W.damageSurvivor = () => {};
    setInterval(() => window.T.step(1, 1 / 30), 33);
    window.LOG = {};
    const play = A.play.bind(A);
    A.play = (n, o) => { const h = play(n, o); window.LOG[n] = (window.LOG[n] ?? 0) + 1; return h; };
  });
  const out = [];
  for (const [name, s] of Object.entries(SCENES)) {
    if (opt.only && !opt.only.split(',').includes(name)) continue;
    await t.evaluate((s) => {
      const G = window.game, W = G.world, A = G.audio.audio, p = W.player;
      A.stopAll(); W.zombies.length = 0;
      G.audio.score.stop(0.3); G.audio.radio.clock = 20;
      W.shared.music = s.mood ?? 'none'; W.shared.chapter = s.chapter ?? 1; W.shared.scene = s.scene ? { id: s.scene, t0: W.time + 6, live: true, skips: [], end: W.time + 90 } : null;
      if (typeof s.at === 'string') { if (!G.audio.radio.sets.length) G.audio.radio.place(W); const q = G.audio.radio.where.find((r) => r.id === s.at).at; s.at = [q.x + 2.2, q.y, q.z + 2.2]; }
      p.pos.set(...s.at); p.prev?.copy(p.pos); p.pos.y = W.collision.groundAt(s.at[0], s.at[2], s.at[1] || 6);
      Object.defineProperty(W, 'timeOfDay', { configurable: true, get: () => s.tod, set: () => {} });
      W.env.rain = s.rain;
      clearInterval(window.SCENE);
      const at = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
      if (s.boss) W.boss.startFight(at.x + 26, at.y, at.z + 4); else if (W.boss.fight) { W.boss.fight = false; W.boss.despawn(); }
      let k = 0;
      const guns = ['pistol', 'revolver', 'smg', 'rifle', 'shotgun', 'lmg', 'crossbow', 'arcgun'];
      const shoot = (weapon) => { const V = p.pos.constructor, o = p.pos.clone(); o.y += 1.5; const e = new V(o.x + 8, o.y - 1, o.z); W.events.emit('shot', { shooterId: W.localPlayerId, weapon, origin: o, end: e, hitSurface: 'concrete', predicted: true }); return e; };
      window.SCENE = setInterval(() => {
        k++;
        if (!s.walk) p.pos.set(at.x, p.pos.y, at.z);
        if (s.walk && k % 4 === 0) W.events.emit('footstep', { actorId: p.id, position: p.pos, surface: 'concrete', loud: k > 75 });
        if (s.mob && k % 5 === 1 && W.zombies.filter((z) => z.alive).length < s.mob) { const a = Math.random() * 6.28, d = 9 + Math.random() * 9; W.spawnAt(Math.random() < 0.25 ? 'runner' : 'walker', at.x + Math.cos(a) * d, at.y, at.z + Math.sin(a) * d); }
        if (s.gun && k % 26 < 7) {
          const e = shoot(s.gun), z = W.zombies.find((q) => q.alive && q.pos.distanceTo(p.pos) < 9);
          if (z && k % 26 === 6) W.damageZombie(z, 9999, p, z.pos.clone(), e.clone().set(1, 0, 0), Math.random() < 0.4, null);
          else if (z) W.events.emit('hit', { targetId: z.id, attackerId: p.id, damage: 9, point: z.pos.clone(), normal: e.clone().set(0, 1, 0), headshot: false, surface: 'flesh' });
          else W.events.emit('impact', { point: e, normal: e.clone().set(0, 1, 0), surface: 'concrete' });
        }
        if (s.gun && k % 78 === 60) for (const [i, stage] of ['magOut', 'magIn', 'end'].entries()) setTimeout(() => W.events.emit('reload', { actorId: p.id, weapon: s.gun, stage, position: p.pos }), i * 600);
        if (s.range && k % 4 === 0) { const q = k - 60, g = guns[Math.floor(q / 42)], n = Math.floor((q % 42) / 4); if (g && n < (g === 'shotgun' || g === 'revolver' || g === 'crossbow' ? 6 : 8) && (n % 2 === 0 || g === 'smg' || g === 'lmg' || g === 'rifle')) shoot(g); }
        if (s.say && (k === 80 || k === 200)) W.events.emit('voice', { id: s.say[k === 80 ? 0 : 1] });
        if (s.boss && k === 180) W.events.emit('special', { id: 1, type: 'proctor', act: 'slam', position: p.pos.clone() });
      }, 100);
    }, s);
    if (opt.solo) await t.evaluate(() => { if (window.SOLO) return; window.SOLO = true; const A = window.game.audio.audio; for (const n of [A.sfxVol, A.uiVol, A.ambVol, A.voiceIn]) { n.gain.cancelScheduledValues(0); n.gain.value = 0; Object.defineProperty(n.gain, 'setTargetAtTime', { value: () => {} }); } }); // the music alone
    await wait(6); // beds settle, the last scene's tails die
    await t.evaluate(() => { window.LOG = {}; });
    const f = await record(t, `${opt.solo ? 'solo' : 'scene'}_${name}`, () => wait(s.secs), 0);
    out.push(`${f} ${JSON.stringify(await t.evaluate(() => window.LOG))}`);
  }
  out.push(JSON.stringify(await t.evaluate(() => window.game.audio.audio.stats)));
  return out.join('\n');
};
