// The music, checked without a loudspeaker (the browser is muted): are the windows of a piece sewn without a mark, do loops and
// the fight's second stage fall where they should, which piece does each situation start and what happens between them, is
// speech louder than the music, what do the radios do. --wav 1 also writes the seams as wav files.
import { tap } from './audio-tap.mjs';
import { writeFileSync } from 'node:fs';
export const options = { size: '640x360', quality: 'low' };

export default async (t, opt) => {
  const out = [];
  await t.start({ tod: 0.5, game: { mode: 'campaign', chapter: 1 } });
  await tap(t);
  await t.evaluate(async () => {
    const G = window.game, W = G.world, A = G.audio;
    W.script = null; W.shared.scene = null; W.shared.objectives = []; W.zombies.length = 0; A.audio.voices2.stopAll();
    window.realMusic = A.music.bind(A); A.music = () => {};
    A.score.stop(0.05); A.radio.stop(); A.radio.update = () => {};
    await A.score.lib.index();
    if (!A.score.bus) A.score.open(A.audio.context);
    window.wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
    /** play a piece from `from`, record it alone, and compare it with the file decoded in one go */
    window.compare = async (name, from, loop, secs, act) => {
      const S = A.score, ctx = A.audio.context, lib = S.lib;
      if (!window.StreamClass) { S.update(1, { situation: 'menu' }); S.update(1, { situation: 'menu' }); window.StreamClass = S.now.stream.constructor; S.stop(0.01); }
      const f = await lib.load(name), full = await ctx.decodeAudioData(f.bytes.slice().buffer), ref = full.getChannelData(0), sr = ctx.sampleRate;
      const tap = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 1, numberOfOutputs: 1 }), got = [];
      tap.port.onmessage = (e) => got.push(e.data ? e.data[0] : new Float32Array(128));
      const sink = ctx.createGain(); sink.gain.value = 0; tap.connect(sink).connect(ctx.destination);
      const s = new window.StreamClass(ctx, lib, name, from, loop, tap); s.out.gain.value = 1;
      const pump = setInterval(() => s.pump(), 250);
      const note = act ? await act(s, lib.pieces[name], ctx) : null;
      await window.wait(secs); clearInterval(pump); s.stop(0.01); await window.wait(0.2); tap.disconnect(); sink.disconnect();
      const x = new Float32Array(got.length * 128); got.forEach((a, i) => x.set(a, i * 128));
      // where each tenth of a second comes from: tracked from the last place, searched again after a jump
      const n = Math.floor(sr / 10), i0 = x.findIndex((v) => Math.abs(v) > 1e-5) + 2 * n, rows = [];
      const err = (i, j) => { let e = 0, p = 1e-9; for (let k = 0; k < n; k += 3) { const d = x[i + k] - ref[j + k]; e += d * d; p += ref[j + k] * ref[j + k]; } return e / p; };
      const near = (i, j, w, step) => { let b = [9, 0]; for (let q = Math.max(0, j - w); q <= Math.min(ref.length - n, j + w); q += step) { const e = err(i, q); if (e < b[0]) b = [e, q]; } return b; };
      let j = near(i0, Math.round((from + 0.2) * sr), 6000, 1)[1], jumps = [];
      const targets = [loop?.[0], lib.pieces[name].enter2, lib.pieces[name].out].filter((v) => v !== undefined);
      for (let i = i0; i + n < x.length - n * 3; i += n, j += n) {
        let e = err(i, j);
        if (e > 0.05 && i > i0) {
          let b = [9, 0];
          for (const g of targets) { const c = near(i + n, Math.round(g * sr) + n, 7000, 1); if (c[0] < b[0]) b = c; }
          if (b[0] < 0.05) { jumps.push([+((i - i0) / sr).toFixed(1), +(j / sr).toFixed(2), +((b[1] - n) / sr).toFixed(2)]); j = b[1] - n; continue; }
        }
        rows.push(e);
      }
      rows.sort((a, b) => a - b);
      let click = 0; for (let i = i0; i < x.length - n * 3; i++) click = Math.max(click, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
      let rough = 0; for (let i = 2; i < ref.length; i++) rough = Math.max(rough, Math.abs(ref[i] - 2 * ref[i - 1] + ref[i - 2]));
      return { name, seconds: +(x.length / sr).toFixed(1), median: +(10 * Math.log10(rows[rows.length >> 1])).toFixed(0), worst: +(10 * Math.log10(rows[rows.length - 1] ?? 1)).toFixed(0), jumps, click: +(click / rough).toFixed(2), note, wav: Array.from(new Int16Array(x.map((v) => v * 32767))) };
    };
  });
  const show = (r) => { if (opt.wav) { const d = Buffer.from(new Int16Array(r.wav).buffer), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(48000, 24); h.writeUInt32LE(96000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); writeFileSync(`${t.outDir}/seam-${r.name}${r.note ? '-stage' : ''}.wav`, Buffer.concat([h, d])); } delete r.wav; return `  ${r.name}: ${r.seconds} s heard; difference to the file ${r.median} dB (worst tenth ${r.worst} dB); jumps [heard s, from, to] ${JSON.stringify(r.jumps)}; sharpest edge ${r.click} of the file's own${r.note ? '; ' + r.note : ''}`; };
  out.push('seams');
  const P = await t.evaluate(() => window.game.audio.score.lib.pieces);
  for (const [n, p] of Object.entries(P)) if (p.loop) out.push(show(await t.evaluate(([n, p]) => window.compare(n, p.loop[1] - 8, p.loop, 14), [n, p])));
  out.push(show(await t.evaluate(() => window.compare('fight', 30, window.game.audio.score.lib.pieces.fight.loop, 9, async (s, m, ctx) => { while (!s.started) await window.wait(0.05); await window.wait(3); const at = s.nextBar(m.bar, 1.2); s.jump(m.enter2, m.loop2, at); return `asked to climb ${(at - ctx.currentTime).toFixed(2)} s ahead`; }))));

  // situations, the clock run fast
  out.push('situations');
  out.push(...await t.evaluate(async () => {
    const S = window.game.audio.score, lines = [];
    S.stop(0.05);
    const go = async (scene, secs, note = '') => {
      const was = S.started.length;
      for (let k = 0; k < secs * 2; k++) { S.update(0.5, scene); await window.wait(k % 8 ? 0 : 0.03); }
      await window.wait(0.7); S.update(0.01, scene);
      lines.push(`  ${JSON.stringify(scene).replace(/["{}]/g, '').replace('situation:', '')} ${secs} s${note}: ${S.playing ?? 'silence'}${S.playing ? ` at ${S.heard.toFixed(1)} s` : ''}  (started: ${S.started.slice(was).join(' ') || '-'})`);
    };
    await go({ situation: 'menu' }, 1); await go({ situation: 'intro' }, 3); await go({ situation: 'none' }, 1, ' (news)');
    await go({ situation: 'explore' }, 10); await go({ situation: 'explore' }, 20); await go({ situation: 'tension' }, 4, ' (short flip)'); await go({ situation: 'explore' }, 3); await go({ situation: 'tension' }, 9);
    await go({ situation: 'horde', turn: 0 }, 2); await window.wait(3); await go({ situation: 'tension' }, 1, ' (one second)'); await go({ situation: 'horde', turn: 0 }, 1); await go({ situation: 'tension' }, 5); await go({ situation: 'horde', turn: 0 }, 2, ' (resumed)');
    await go({ situation: 'explore', dark: true }, 40); await go({ situation: 'explore', dark: true, radio: true }, 2); await go({ situation: 'safe' }, 9); await go({ situation: 'exam' }, 2); await go({ situation: 'hunt' }, 9);
    await go({ situation: 'fight' }, 1); await window.wait(2); await go({ situation: 'fight', stage: 1 }, 1); await window.wait(3.5); await go({ situation: 'fight', stage: 1 }, 1, ' (after the climb)'); await go({ situation: 'none' }, 1, ' (he is down)'); await window.wait(4); await go({ situation: 'none' }, 1, ' (ending)');
    await go({ situation: 'booth' }, 2); await go({ situation: 'tension' }, 12, ' (it may finish)'); await go({ situation: 'escort' }, 2); await go({ situation: 'ending' }, 2); await go({ situation: 'credits' }, 5); await go({ situation: 'death' }, 2);
    S.stop(0.05); S.sting(); await window.wait(0.8); lines.push(`  chapter card: ${S.playing}`); S.stop(0.05);
    return lines;
  }));

  // the same through the real world state
  out.push('from the script\'s moods: ' + await t.evaluate(async () => {
    const G = window.game, W = G.world, S = G.audio.score, r = [], seen = (label) => r.push(`${label} → ${S.want}`);
    const set = (o) => { Object.assign(W.shared, { scene: null, boss: null, objectives: [], music: 'explore', chapter: 1, ...o }); window.realMusic(0.01, 'playing', W); };
    const ob = (id) => [{ id, title: '' }], sc = (id, ago = 1) => ({ id, t0: W.time - ago, live: true, skips: [] });
    set({ scene: sc('intro', 10) }); seen('intro at 10 s'); set({ scene: sc('intro', 48.6) }); seen('intro at 48.6 s'); set({ music: 'horde' }); seen('horde'); set({ music: 'safe' }); seen('safe'); set({ music: 'tension', objectives: ob('air'), chapter: 3 }); seen('tension + air');
    set({ music: 'none', chapter: 4 }); seen('none, chapter 4'); set({ music: 'boss', boss: { name: '', hp: 50, max: 100 }, chapter: 4 }); seen('boss'); set({ music: 'none', scene: sc('bossdown'), chapter: 4 }); seen('bossdown'); set({ music: 'finale', objectives: ob('bay') }); seen('finale + bay'); set({ music: 'finale', objectives: ob('escort') }); seen('finale + escort'); set({ music: 'finale', scene: sc('finale') }); seen('register');
    window.realMusic(0.01, 'menu', W); seen('menu'); W.events.emit('gameOver', { wave: 1, kills: 0, points: 0 }); window.realMusic(0.01, 'playing', W); seen('game over');
    S.stop(0.05); G.audio.end = null; set({});
    return r.join(', ');
  }));

  // the radios
  out.push('radios');
  out.push(...await t.evaluate(async () => {
    const G = window.game, W = G.world, R = G.audio.radio, A = G.audio.audio, lines = [], up = Object.getPrototypeOf(R).update.bind(R);
    A.setListener = (p) => { A.l = { x: p.x, y: p.y, z: p.z }; const l = A.context.listener; l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; };
    G.audio.update = () => {}; G.audio.place.update(0, { time: 0.5, rain: 0, power: 1, fear: 0, quiet: true });
    W.shared.chapter = 4; W.env.power = 1; W.zombies.length = 0;
    const L = { x: 0, y: 500, z: 0 }, stand = async (p, secs, quiet = false) => { A.setListener(p); for (let k = 0; k < secs * 20; k++) { up(0.05, W, quiet); await window.wait(0.05); } };
    await stand(L, 0.3);
    for (const s of R.where) {
      W.shared.mode = s.id === 'stage' ? 'endless' : 'campaign';
      const near = { x: s.at.x + 2.5, y: s.at.y + 0.4, z: s.at.z + 0.5 };
      await stand(near, 2.5); const a = R.heard, song = R.playing; await stand({ ...near, x: s.at.x + 12 }, 1.5); const b = R.heard; await stand(near, 1, true); await stand(near, 1.2, true); const c = R.heard;
      W.env.power = 0; await stand(near, 2); const d = R.heard; W.env.power = 1; await stand(L, 3.4);
      lines.push(`  ${s.id} (${[s.at.x, s.at.y, s.at.z].map((v) => v.toFixed(0)).join(', ')}): ${song}, level ${a.toFixed(2)} at 2.5 m, ${b.toFixed(2)} at 12 m, ${c.toFixed(2)} in a fight, ${d.toFixed(2)} without mains; gone after leaving: ${R.playing ?? 'yes'}`);
    }
    W.shared.mode = 'campaign';
    return lines;
  }));
  out.push('music fetched ' + await t.evaluate(() => (window.game.audio.score.lib.fetched / 1e6).toFixed(1)) + ' MB; ' + JSON.stringify(await t.evaluate(() => window.game.audio.audio.stats)));
  return out.join('\n');
};
