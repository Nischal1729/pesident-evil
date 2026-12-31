/**
 * Hands on every weapon, close up: idle, sprint, aim, fire, and three moments of the reload, from the left and from the right.
 *   GUNS=rifle,pistol STATES=idle,aim LOOK=f WEAR=1 node tools/test/run.mjs tools/test/hands.mjs --out media/shots/hands --size 640x480
 * One picture per weapon, state and side: <gun>_<state>_<l|r>.jpg. The state is forced on the view; the simulation stands still.
 */
export default async (t) => {
  const env = process.env, guns = (env.GUNS ?? 'pistol,revolver,smg,rifle,shotgun,lmg,crossbow,arcgun,bat').split(','), states = (env.STATES ?? 'idle,run,aim,fire,rel1,rel2,rel3').split(',');
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: 0, difficulty: 'core' } });
  await t.evaluate(({ f, wear, at }) => {
    const w = game.world, p = w.player; w.script.update = () => {}; w.shared.scene = null; w.zombies.length = 0; w.spawnZombie = () => null;
    p.look = f ? { body: 'female', skin: '#a36a45', hair: '#0e0c0b', shirt: '#4aa3b5', pants: '#2b3a55', shoes: '#f2f2f2', accessory: '#2d59a8', seed: 1 } : { body: 'male', skin: '#8d5a3b', hair: '#1f1712', shirt: '#b9b6a8', pants: '#2b3a55', shoes: '#222222', accessory: '#2d59a8', seed: 1 };
    const m = game.chars; m.views.get(p.id)?.dispose(); m.views.delete(p.id);
    p.pos.set(at[0], w.collision.groundAt(at[0], at[1], 3), at[1]); p.prev.copy(p.pos); p.yaw = p.prevYaw = p.aimYaw = 0;
    window.FORCE = {}; const s = m.sync.bind(m);
    m.sync = (a, b, dt, c) => { const an = p.anim, old = { ...an }; Object.assign(an, window.FORCE); m.focus = null; s(a, b, dt, c); Object.assign(an, old); };
    window.wear = () => { const v = m.views.get(p.id); if (wear && !v.skin.pack) { v.skin.pack = new (v.skin.hair.constructor)('#5b2f2c'); v.writeSkin(); } return v; };
  }, { f: env.LOOK === 'f', wear: !!env.WEAR, at: (env.AT ?? '112,-66').split(',').map(Number) });
  const S = { idle: {}, run: { speed: 6.3, localX: 0, localZ: 1, fireT: 9 }, aim: { aiming: true, fireT: 9 }, fire: { aiming: true, fireT: 0.04 }, rel1: { reloading: true, reloadP: 0.18 }, rel2: { reloading: true, reloadP: 0.4 }, rel3: { reloading: true, reloadP: 0.66 } };
  for (const g of guns) {
    await t.evaluate((g) => { const w = game.world; w.giveWeapon(w.player, g); }, g);
    for (const st of states) {
      const c = await t.evaluate((F) => { window.FORCE = { fireT: 9, speed: 0, aiming: false, reloading: false, ...F }; T.step(45); const v = window.wear(), o = v.weaponObject; o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; return [e[12], e[13], e[14], game.world.player.pos.y]; }, S[st]);
      // the character looks along -Z: its left is -X
      for (const [side, x, z] of [['l', -0.62, -0.62], ['r', 0.72, -0.35], ...(env.WIDE ? [['w', -1.25, 0.10], ['v', 0.35, 1.45], ['h', -0.75, 0.85]] : [])]) {
        await t.cam(side === 'h' ? [c[0] + x, c[1] + 0.55, c[2] + z, c[0] - 0.05, c[1] + 0.12, c[2] + 0.25, +(env.FOV ?? 42)] : [c[0] + x, c[1] + 0.18, c[2] + z, c[0], c[1] - 0.01, c[2] - 0.10, +(env.FOV ?? 42)]);
        await t.shot(`${g}_${st}_${side}`, 4);
      }
    }
  }
};
