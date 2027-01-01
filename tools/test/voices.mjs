// Story voices: plays lines through the real event, checks they start, duck the rest, follow their speaker and free their nodes.
import { tap, record } from './audio-tap.mjs';
export const options = { size: '640x360', quality: 'low' };
export default async (t) => {
  await t.start({ tod: 0.05, game: { mode: 'campaign', chapter: 1 } });
  await tap(t);
  await t.evaluate(() => { const A = window.game.audio.audio; A.setSfxVolume(0); A.setMusicVolume(0); window.game.world.script = null; A.voices2.stopAll(); });
  const ids = ['c1_rule', 'c2_plan', 'lab_hello', 'pa_jingle', 'in_exam', 'bus_hello', 'c1_gate', 'c1_rahul', 'pr_card', 'in_news1'];
  const say = (id) => t.evaluate((i) => { window.game.world.events.emit('voice', { id: i }); }, id);
  const out = [];
  for (const id of ids) {
    const f = await record(t, id, async () => {
      await say(id);
      await t.page.waitForFunction(() => window.game.audio.audio.voices2.speaking, { polling: 30, timeout: 5000 });
      out.push(await t.evaluate((i) => { const V = window.game.audio.audio.voices2; return [i, V.speaking, V.story.panner ? 'from a place' : 'centre', +(V.story.src.buffer.duration.toFixed(2)), V.durations[i]]; }, id));
      await t.page.waitForFunction(() => !window.game.audio.audio.voices2.speaking, { polling: 50, timeout: 20000 });
    }, 1);
    t.log(f);
  }
  // cutting in: the first line must fade, only one may talk
  await say('c1_rule'); await new Promise((r) => setTimeout(r, 900)); await say('c1_fall'); await new Promise((r) => setTimeout(r, 400));
  out.push(await t.evaluate(() => { const V = window.game.audio.audio.voices2; return ['cut in', V.speaking, V.active]; }));
  await new Promise((r) => setTimeout(r, 6000));
  out.push(await t.evaluate(() => { const V = window.game.audio.audio.voices2; return ['end', V.active, V.decoded.size, V.files.size, V.stats]; }));
  // the player's own shout: every voice, twice
  const shout = await t.evaluate(async () => {
    const A = window.game.audio.audio, w = window.game.world, p = w.players?.[0] ?? w.survivors.find((q) => q.kind === 'player'), got = [], call = A.voices2.call.bind(A.voices2);
    A.voices2.call = async (id, o) => { const ok = await call(id, o); got.push([id, ok]); return ok; };
    for (const voice of ['male', 'female', 'male', 'female']) { w.events.emit('shout', { playerId: p.id, position: p.pos.clone(), voice, answered: 0, hall: false }); await new Promise((r) => setTimeout(r, 1900)); }
    A.voices2.call = call; return got.filter((g) => g[0].includes('attendance'));
  });
  out.push(['shout', ...shout]);
  return out.map((o) => JSON.stringify(o)).join('\n');
};
