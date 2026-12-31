// Records what the (muted) game would send to the speakers, as float samples, so it can be examined offline.
import { writeFileSync } from 'node:fs';
import path from 'node:path';

/** Put a recorder after the last node of the mix. Call once the game's AudioContext exists. */
export async function tap(t) {
  await t.page.waitForFunction(() => window.game.audio.ready, { polling: 200, timeout: 120000 });
  await t.evaluate(async () => {
    const A = window.game.audio.audio, ctx = A.context;
    await ctx.resume();
    const code = 'registerProcessor("tap",class extends AudioWorkletProcessor{process(i){const c=i[0];if(c&&c[0])this.port.postMessage([c[0].slice(),(c[1]||c[0]).slice()]);else this.port.postMessage(null);return true}})';
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const n = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 1, numberOfOutputs: 1 });
    A.getAnalyser().connect(n); n.connect(ctx.destination);
    window.TAP = { on: false, l: [], r: [], sr: ctx.sampleRate };
    n.port.onmessage = (e) => { const T = window.TAP; if (!T.on) return; const z = new Float32Array(128); T.l.push(e.data ? e.data[0] : z); T.r.push(e.data ? e.data[1] : z); };
  });
}

/** Record while `fn` runs plus `tail` seconds; writes a 16-bit stereo wav and returns its path. */
export async function record(t, name, fn, tail = 0.5) {
  await t.evaluate(() => { const T = window.TAP; T.l = []; T.r = []; T.on = true; });
  await fn();
  await new Promise((r) => setTimeout(r, tail * 1000));
  const { b64, sr } = await t.evaluate(() => {
    const T = window.TAP; T.on = false;
    const n = T.l.length * 128, out = new Int16Array(n * 2);
    T.l.forEach((a, k) => { const b = T.r[k]; for (let i = 0; i < 128; i++) { out[(k * 128 + i) * 2] = Math.max(-1, Math.min(1, a[i])) * 32767; out[(k * 128 + i) * 2 + 1] = Math.max(-1, Math.min(1, b[i])) * 32767; } });
    const u = new Uint8Array(out.buffer); let s = '';
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    T.l = []; T.r = [];
    return { b64: btoa(s), sr: T.sr };
  });
  const data = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  const f = path.join(t.outDir, `${name}.wav`);
  writeFileSync(f, Buffer.concat([h, data]));
  return f;
}
