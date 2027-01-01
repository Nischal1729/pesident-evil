/**
 * Heads from close up, as a film camera sees them: every person in a row of its own, seen from several sides, in daylight, by lamp light and at night.
 *   CAST=rahul,ananya,s_m1 VIEWS="front:8,quarter:42,side:88" LIGHTS=day,lamp,night MM=50 D=0.6 node tools/test/run.mjs tools/test/faces.mjs --out media/shots/faces
 * CAST    the named cast (rahul, ananya, manjunath, meera, divya, leela, shanthamma, zoya, kiran, kamath, basavaraj, irfan, nasreen, hegde) or body ids (s_*, z_*)
 * VIEWS   name:degrees round the head[:height of the camera above the eyes]
 * LIGHTS  day, shade, dusk, lamp (night with the scenes' film light), night
 * MM, D   lens (35 mm film: 24 mm high) and distance in metres
 * FACE    expressions `name=weight`, `+` mixes them: smile=0.7+blink=0.3; several separated by commas make a column each (with one view)
 * LOOK    x,y,z metres from the head where they look (x their left, z ahead);  SAY=line id, SAY_T=0.4,0.8: the mouth at these seconds of the recording, a column each (decoded, never played)
 * CELL    size of a picture on the sheet (400x500), SINGLE=1 also saves each picture
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
export const options = { size: '800x1000' };
export default async (t) => {
  const env = process.env, cast = (env.CAST ?? 'rahul,ananya,manjunath,meera').split(','), lights = (env.LIGHTS ?? 'day').split(','), mm = +(env.MM ?? 50), D = +(env.D ?? 0.6);
  const views = (env.VIEWS ?? 'front:8,quarter:42,side:88').split(',').map((v) => { const [n, a, h = 0] = v.split(':'); return [n, +a, +h]; }), faces = env.SAY ? (env.SAY_T ?? '0.5').split(',').map((q) => `t${q}`) : env.FACE ? env.FACE.split(',') : [''];
  const [cw, ch] = (env.CELL ?? '400x500').split('x').map(Number), fov = (2 * Math.atan(12 / mm) * 180) / Math.PI;
  const AT = { day: [112, -66], shade: [84, -84], dusk: [112, -66], lamp: [112, -66], night: [84, -84] }, TOD = { day: 0.1, shade: 0.1, dusk: 0.42, lamp: 1, night: 1 };
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: 0, difficulty: 'core' } });
  await t.evaluate(() => {
    const w = game.world; w.script.update = () => {}; w.shared.scene = null; w.zombies.length = 0; w.env.power = 1; w.env.fog = 0;
    game.chars.hideWorld = true;
  });
  const cols = views.length * faces.length;
  for (const light of lights) {
    const [x, z] = AT[light] ?? AT.day;
    await t.evaluate((tod) => { const w = game.world; w.timeOfDay = tod; if (w.shared) w.shared.timeOfDay = tod; game.lastTod = -1; }, TOD[light] ?? 0.1);
    await t.evaluate(async ({ cast, x, z, lamp, look, say, face0, still }) => {
      const C = await import('/src/story/Cutscenes.ts'), { lightPool } = await import('/src/render/LightPool.ts'), g = game, m = g.chars, lib = g.charLib, w = g.world, B = await import('/src/render/chars/rig.ts');
      const ctx = { ...m.context, focus: null, physics: null, ground: () => w.collision.groundAt(x, z, 3) };
      for (const v of window.LAB ?? []) v.dispose();
      const THREE = { Vector3: g.engine.camera.position.constructor };
      window.LAB = cast.map((id, i) => {
        let v;
        const def = { body: id, at: [x + i * 1.6, w.collision.groundAt(x, z, 3), z], yaw: 0, t0: i * 0.7, says: !!say };
        const make = C.castActor ?? ((c, k) => { const cs = new C.Cutscenes({ scene: { add() {} }, lib, chars: m }); return cs.actor(c, k, ctx); });
        if (id.startsWith('s_')) {
          const b = lib.bodies.get(id), look = { body: b.female ? 'female' : 'male', skin: ['#a36a45', '#8d5a3b', '#b77b52', '#c68e62', '#6b3f28'][i % 5], hair: '#14100e', shirt: '#7d8fa3', pants: '#2b3a55', shoes: '#222222', seed: i + 1 };
          v = new C.ActorView(def, b, ctx, b.female ? 1.62 : 1.75, lib.skinForLook(look, id === 's_guard'), -7000 - i);
        } else v = make(def, i, ctx, lib);
        return v;
      });
      m.extras = window.LAB; window.labT ??= 1; window.labLamp = lamp; window.labAt = 0;
      if (!window.labHook) {
        window.labHook = true;
        const s = m.sync.bind(m), L = new THREE.Vector3();
        m.sync = (a, al, dt, cp) => {
          window.labT += dt;
          for (const v of window.LAB) { if (window.labTrack) { window.labV.mouthAt(window.labTrack, window.labSay ?? 0, window.labM); v.face?.say(window.labM, 0.5); } v.at(still ? 2 + dt * 0 : window.labT, cp); }
          m.extras = window.LAB; m.hideWorld = true; s(a, al, dt, cp);
          if (window.labLamp) { // the scenes' film light (Cutscenes.light)
            const h = window.labHead(window.labAt), cam = g.engine.camera.position, dx = cam.x - h.x, dz = cam.z - h.z, d = Math.hypot(dx, dz) || 1, r = 1.1, c = Math.cos(0.95), q = Math.sin(0.95), ux = dx / d, uz = dz / d;
            lightPool.request(L.set(h.x + (ux * c - uz * q) * r, h.y + 0.55, h.z + (ux * q + uz * c) * r), 0xffc892, 2.2, r * 3.2, 3);
            lightPool.request(L.set(h.x - (ux * 0.9 + uz * 0.5) * r * 0.8, h.y + 0.5, h.z - (uz * 0.9 - ux * 0.5) * r * 0.8), 0x8fb6ff, 1.8, r * 3, 3);
          }
        };
      }
      // the middle between the eyes, in the world
      window.labHead = (i) => { const v = window.LAB[i], d = v.pool.data, o = v.pool.at(v.row) + B.B.Head * 12, e = v.body.eye, q = [0, e.y, e.z]; return { x: d[o] * q[0] + d[o + 1] * q[1] + d[o + 2] * q[2] + d[o + 3], y: d[o + 4] * q[0] + d[o + 5] * q[1] + d[o + 6] * q[2] + d[o + 7], z: d[o + 8] * q[0] + d[o + 9] * q[1] + d[o + 10] * q[2] + d[o + 11] }; };
      window.labDo = (i, face) => { const v = window.LAB[i], F = v.face; if (!F) return; if (face[0] === 't' && window.labTrack) { window.labSay = +face.slice(1); F.test?.(window.labFace); } else F.test?.(face); if (look) { const h = window.labHead(i); F.look(L2.set(h.x + look[0], h.y + look[1], h.z + look[2])); } };
      const L2 = new THREE.Vector3();
      if (say) {
        const V = (window.labV = await import('/src/audio/visemes.ts')), S = await import('/src/sim/campaign/script.ts'), K = await import('/src/audio/barks.ts');
        const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await fetch(`/audio/vo/${say}.mp3`)).arrayBuffer());
        window.labTrack = V.align(buf, (S.SCRIPT[say] ?? K.BARKS[say]).text); window.labM = new Float32Array(V.VISEMES.length); window.labFace = face0;
      }
    }, { cast, x, z, lamp: light === 'lamp', look: env.LOOK ? env.LOOK.split(',').map(Number) : null, say: env.SAY ?? '', face0: env.FACE ?? '', still: !env.MOVE });
    await t.evaluate(([w, h]) => { const c = (window.SHEET = document.createElement('canvas')); c.width = w; c.height = h; window.SCTX = c.getContext('2d'); window.SCTX.imageSmoothingQuality = 'high'; }, [cols * cw, cast.length * ch]);
    await t.evaluate(async () => { for (const v of window.LAB) v.body.skinMap?.want(0); await new Promise((r) => setTimeout(r, 1500)); }); // (the close-up skin)
    await t.step(3);
    for (let i = 0; i < cast.length; i++) for (let f = 0; f < faces.length; f++) for (let k = 0; k < views.length; k++) {
      const [n, deg, up] = views[k];
      await t.evaluate(({ i, deg, up, D, fov, first, face }) => {
        window.labAt = i; window.labDo(i, face); T.step(first ? 2 : 1);
        const h = window.labHead(i), a = (deg * Math.PI) / 180, y = h.y - 0.02;
        window.T.cam = [h.x + Math.sin(a) * D, y + up, h.z + Math.cos(a) * D, h.x - Math.sin(a) * 0.05, y, h.z - Math.cos(a) * 0.05 * Math.abs(Math.cos(a)) - 0.055 * Math.abs(Math.sin(a)), fov];
      }, { i, deg, up, D, fov, first: !k, face: faces[f] });
      await t.step(k || f ? 16 : i ? 30 : 60);
      const data = await t.evaluate(({ c, r, cw, ch, single, label }) => {
        T.step(1, 0);
        const e = game.engine.renderer.domElement, s = window.SCTX, q = Math.max(cw / e.width, ch / e.height), w = cw / q, h = ch / q;
        s.drawImage(e, (e.width - w) / 2, (e.height - h) / 2, w, h, c * cw, r * ch, cw, ch);
        if (label) { s.font = '600 15px Arial'; s.fillStyle = '#000a'; s.fillRect(c * cw, r * ch, s.measureText(label).width + 12, 22); s.fillStyle = '#fff'; s.fillText(label, c * cw + 6, r * ch + 16); }
        return single ? e.toDataURL('image/jpeg', 0.93) : '';
      }, { c: f * views.length + k, r: i, cw, ch, single: !!env.SINGLE, label: faces[f] ? `${cast[i]} ${faces[f]}` : k ? '' : cast[i] });
      if (data) writeFileSync(path.join(t.outDir, `${cast[i]}_${light}_${n}${faces.length > 1 ? f : ''}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
    }
    const d = await t.evaluate(() => window.SHEET.toDataURL('image/jpeg', 0.92));
    writeFileSync(path.join(t.outDir, `${env.NAME ?? 'sheet'}_${light}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  }
};
