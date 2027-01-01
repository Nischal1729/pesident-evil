/**
 * People from fixed cameras: a row of bodies, seen from any side, at any hour.
 *   CAST="s_m1,s_m4" VIEWS="back:180:2:1.55;face:20:0.8:1.6" TODS=0.1,0.42,1 node tools/test/run.mjs tools/test/people.mjs --out media/shots/people
 * CAST   body ids (see tools/characters/bodies.py), or a name of the cast (rahul, ananya, meera …), or z_*#variant; `|` separates rows (a picture each)
 * VIEWS  name:degrees round the row (0 = from the front):metres:height looked at[:field of view[:height of the camera]]
 * AT     x,z where they stand (84,-84 is in the shade by the GJB arcade; 112,-66 in the open)
 * CLIP   what they do (idle), SEED their looks, GAP metres between them, POSE_T seconds into the clip, INFECT 0..1 (z_* only), CUT which haircut (-1 = none),
 *        WEAR=1 everybody wears a backpack and a lanyard, z_riot the helmet
 */
export default async (t) => {
  const env = process.env, rows = (env.CAST ?? 's_m1,s_m2,s_m4').split('|'), views = (env.VIEWS ?? 'back:180:2:1.5:40').split(';'), tods = (env.TODS ?? '0.1').split(',').map(Number);
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: 0, difficulty: 'core' } });
  const c = await t.evaluate(([x, z]) => {
    const w = game.world; w.script.update = () => {}; w.shared.scene = null; w.zombies.length = 0; w.env.power = 1;
    game.chars.hideWorld = true;
    return [x, w.collision.groundAt(x, z, 3), z];
  }, (env.AT ?? '84,-84').split(',').map(Number));
  for (const [r, row] of rows.entries()) {
    await t.evaluate(async ({ row, c, gap, clip, seed, inf, pt, cut, wear }) => {
      const { ActorView } = await import('/src/story/Cutscenes.ts');
      const g = game, m = g.chars, lib = g.charLib, ctx = { ...m.context, focus: null, ground: (x, z, y) => g.world.collision.groundAt(x, z, y) };
      const T0 = pt, SK = ['#a36a45', '#8d5a3b', '#b77b52', '#c68e62', '#6b3f28', '#7a4a2f'], SH = ['#7a3b8f', '#3c7d4a', '#b8382f', '#2f5d9b', '#d9a441', '#4aa3b5', '#7a7a7a', '#c96f2c', '#f2f2ee'];
      const CAST = { rahul: { body: 'male', skin: '#8d5a3b', hair: '#1f1712', shirt: '#2f5d9b', pants: '#2b3a55', shoes: '#222222', accessory: '#2d59a8', seed: 21 }, ananya: { body: 'female', skin: '#b77b52', hair: '#0e0c0b', shirt: '#b3261e', pants: '#f0e6d2', shoes: '#6b4a2e', accessory: '#2d59a8', seed: 33 },
        meera: { body: 'female', skin: '#86532f', hair: '#0e0c0b', shirt: '#d9b04a', pants: '#2d2d30', shoes: '#222222', seed: 83 }, manjunath: { body: 'male', skin: '#8d5a3b', hair: '#1f1712', shirt: '#6f7f95', pants: '#2b3345', shoes: '#1b1b1b', seed: 5 }, basavaraj: { body: 'male', skin: '#6b3f28', hair: '#4a4a4a', shirt: '#a48f5f', pants: '#8a764c', shoes: '#3a2a1c', seed: 6 },
        leela: { body: 'female', skin: '#a36a45', hair: '#0e0c0b', shirt: '#e8e6e0', pants: '#e8e6e0', shoes: '#f2f2f2', seed: 71 }, shanthamma: { body: 'female', skin: '#8d5a3b', hair: '#2a1d14', shirt: '#7a1f2b', pants: '#5b3a8c', shoes: '#6b4a2e', seed: 72 }, divya: { body: 'female', skin: '#a36a45', hair: '#0e0c0b', shirt: '#4a7f78', pants: '#2b3a55', shoes: '#4a3a2e', accessory: '#2d59a8', seed: 44 } };
      for (const v of window.LAB ?? []) v.dispose();
      const ids = row.split(','), dt = 1 / 60;
      window.LAB = ids.map((id, i) => {
        let body, skin, h;
        const [bid, vr] = id.split('#');
        if (bid.startsWith('z_')) {
          const type = { z_spitter: 'spitter', z_screamer: 'screamer', z_bloater: 'bloater', z_riot: 'riot', z_brute: 'brute', z_crawler: 'crawler', z_proctor: 'proctor' }[bid] ?? 'walker', z = { type, id: i + seed, variant: vr ? +vr : 37 + i * 13 + seed };
          body = bid === 'z_any' ? lib.bodyForZombie(z) : lib.bodies.get(bid);
          skin = lib.skinForZombie(z, body); h = lib.heightForZombie(z, body);
          if (inf >= 0) { skin.infection = inf; if (inf < 0.3) skin.blood = skin.wound = skin.eyes = skin.grime = 0; }
        } else {
          const k = i + seed, look = CAST[bid] ?? { body: bid[2] === 'f' ? 'female' : 'male', skin: SK[k % SK.length], hair: '#14100e', shirt: SH[k % SH.length], pants: ['#2b3a55', '#3a3a3a', '#6b6250', '#1f2430'][k % 4], shoes: k % 2 ? '#f2f2f2' : '#222222', seed: k + 1, accessory: k % 2 ? '#2d59a8' : undefined };
          body = lib.bodies.get(bid) ?? lib.bodyForLook(look, bid[0].toUpperCase() + bid.slice(1));
          skin = lib.skinForLook(look, body.id === 's_guard'); h = body.female ? 1.62 : 1.75;
        }
        if (cut !== '') skin.cut = +cut;
        if (wear) { const C = skin.hair.constructor; skin.pack ??= new C('#5b2f2c'); skin.lanyard ??= new C('#23407a'); }
        const v = new ActorView({ body: bid, at: [c[0] + (i - (ids.length - 1) / 2) * gap, c[1], c[2]], yaw: 0, clip: clip || undefined, t0: i * 0.7 }, body, ctx, h, skin, -5000 - i);
        if (bid === 'z_riot') v.armor = wear ? 1 : 0;
        return v;
      });
      m.extras = window.LAB;
      window.labT = T0;
      if (!window.labHook) { window.labHook = true; const s = m.sync.bind(m); m.sync = (w, a, dt, cp) => { window.labT += dt; for (const v of window.LAB) v.at(window.labT, cp); m.extras = window.LAB; m.hideWorld = true; s(w, a, dt, cp); }; }
      void dt;
    }, { row, c, gap: +(env.GAP ?? 0.62), clip: env.CLIP ?? '', seed: +(env.SEED ?? 0), inf: +(env.INFECT ?? -1), pt: +(env.POSE_T ?? 1), cut: env.CUT ?? '', wear: !!env.WEAR });
    for (const tod of tods) {
      await t.evaluate((x) => { const w = game.world; w.timeOfDay = x; if (w.shared) w.shared.timeOfDay = x; game.lastTod = -1; }, tod);
      for (const v of views) {
        const [n, deg, d, h, f = 40, ch] = v.split(':'), a = +deg * Math.PI / 180;
        await t.cam([c[0] + Math.sin(a) * +d, c[1] + (ch !== undefined ? +ch : +h + 0.08), c[2] + Math.cos(a) * +d, c[0], c[1] + +h, c[2], +f]);
        await t.shot([rows.length > 1 ? `r${r}` : '', n, tods.length > 1 ? tod : ''].filter((q) => q !== '').join('_'), +(env.F ?? 40));
      }
    }
  }
};
