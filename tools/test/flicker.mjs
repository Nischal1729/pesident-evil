/**
 * Finds what flickers on screen, at player height all over the campus.
 *   MODE=still  the camera creeps 1.5 mm a frame with the clock stopped: whatever jumps back and forth is two surfaces in one plane, shadow or AO noise
 *   MODE=walk   the camera walks at 4 m/s: a large part of the picture that changes at once in one frame is a lamp, a shadow or an object popping
 *   node tools/test/run.mjs tools/test/flicker.mjs --out media/r2/flicker     PART=0/4 a share of the places, N=160 places, TOD=0.05 | 0.9, QUAL as --quality
 */
export default async (t) => {
  const mode = process.env.MODE ?? 'still', [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number), N = Number(process.env.N ?? 160), tod = Number(process.env.TOD ?? 0.05);
  await t.start({ tod, hud: false, freeze: true });
  await t.step(200);
  await t.evaluate(() => {
    const g = game, W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    const grab = (out) => { x.drawImage(g.engine.renderer.domElement, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data; for (let i = 0, k = 0; i < d.length; i += 4, k++) out[k] = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; return out; };
    const col = g.world.collision;
    const far = (p, a) => col.raycast(p[0], p[1] + 1.65, p[2], Math.sin(a), 0, Math.cos(a), 30)?.dist ?? 30;
    globalThis.F = { W, H, grab, far, hit(cam, px, py) {
      const C = g.engine.camera, v = C.position.clone().set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(C).sub(C.position).normalize(), r = col.raycast(C.position.x, C.position.y, C.position.z, v.x, v.y, v.z, 120);
      const d = r?.dist ?? 120; return [C.position.x + v.x * d, C.position.y + v.y * d, C.position.z + v.z * d].map((q) => +q.toFixed(1));
    } };
  });
  const places = await t.evaluate(async ({ N }) => {
    const D = await import('/src/world/dressing/anchors.ts'), out = [], seen = [];
    const put = (p) => { if (seen.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 7 && Math.abs(q[1] - p[1]) < 2)) return; seen.push(p); out.push(p); };
    const walk = (o, d = 0) => { if (!o || d > 4) return; if (Array.isArray(o.pos) && o.pos.length === 3) put(o.pos); else for (const k in o) if (typeof o[k] === 'object') walk(o[k], d + 1); };
    walk({ ...D });
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), q = { x: 0, y: 0, z: 0 }, w = game.world;
    for (let i = 0; out.length < N && i < N * 30; i++) { const at = out[Math.floor(rnd() * out.length)]; if (w.nav.randomSpot(rnd, at[0], at[2], 6, 60, 400, 900, q)) put([q.x, q.y, q.z]); }
    return out.slice(0, N);
  }, { N });
  const mine = places.filter((_, i) => i % parts === part), found = [];
  for (const p of mine) {
    const r = await t.evaluate(({ p, mode }) => {
      const { W, H, grab, far, hit } = F, B = 15, bw = W / B, bh = H / B, out = [];
      let best = 0, bd = 0; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, d = far(p, a); if (d > bd) { bd = d; best = a; } }
      for (const a of mode === 'still' ? [best, best + 2.1] : [best]) {
        const dx = Math.sin(a), dz = Math.cos(a), y = p[1] + 1.65, room = far(p, a); if (room < 1.5) continue;
        const cam = (s, side) => [p[0] + dx * s - dz * side, y, p[2] + dz * s + dx * side, p[0] + dx * (s + 10) - dz * side, y - 0.9, p[2] + dz * (s + 10) + dx * side, 60];
        if (mode === 'still') {
          T.cam = cam(0, 0); T.step(3, 0);
          const f = []; for (let i = 0; i < 7; i++) { T.cam = cam(i * 0.0015, i * 0.0015); T.step(1, 0); f.push(grab(new Float32Array(W * H))); }
          const e = new Float32Array(bw * bh);
          for (let k = 0; k < W * H; k++) { let tv = 0; for (let i = 1; i < 7; i++) tv += Math.abs(f[i][k] - f[i - 1][k]); const j = tv - Math.abs(f[6][k] - f[0][k]); if (j > 24) e[Math.floor((k % W) / B) + bw * Math.floor(k / W / B)] += j / 24; }
          for (let b = 0; b < bw * bh; b++) if (e[b] > 14) out.push({ s: Math.round(e[b]), at: hit(T.cam, ((b % bw) + 0.5) * B, (Math.floor(b / bw) + 0.5) * B), cam: T.cam.map((q) => +q.toFixed(2)) });
        } else {
          const steps = Math.min(150, Math.floor((room - 1) / 0.066)); if (steps < 20) continue;
          T.cam = cam(0, 0); T.step(20);
          let prev = null, hist = []; const buf = [new Float32Array(W * H), new Float32Array(W * H)];
          for (let i = 0; i < steps; i++) {
            T.cam = cam(i * 0.066, 0); T.step(1);
            const f = grab(buf[i % 2]), m = new Float32Array(bw * bh);
            for (let k = 0; k < W * H; k++) m[Math.floor((k % W) / B) + bw * Math.floor(k / W / B)] += f[k] / (B * B);
            if (prev) {
              const d = m.map((v, b) => v - prev[b]);
              if (hist.length >= 4) {
                let n = 0, bx = 0, by = 0, sum = 0;
                for (let b = 0; b < bw * bh; b++) { const usual = hist.reduce((q, h) => q + Math.abs(h[b]), 0) / hist.length; if (Math.abs(d[b]) > 3.5 && Math.abs(d[b]) > usual * 5 + 1.5) { n++; bx += b % bw; by += Math.floor(b / bw); sum += d[b]; } }
                if (n >= 10) out.push({ s: n, lum: +(sum / n).toFixed(1), frame: i, at: hit(T.cam, (bx / n + 0.5) * B, (by / n + 0.5) * B), cam: T.cam.map((q) => +q.toFixed(2)) });
              }
              hist.push(d); if (hist.length > 6) hist.shift();
            }
            prev = m;
          }
        }
      }
      return out;
    }, { p, mode });
    found.push(...r);
  }
  // one line per place
  found.sort((a, b) => b.s - a.s);
  const top = [];
  for (const f of found) { const q = top.find((o) => Math.hypot(o.at[0] - f.at[0], o.at[1] - f.at[1], o.at[2] - f.at[2]) < (mode === 'still' ? 2.5 : 6)); if (q) q.n++; else top.push({ ...f, n: 1 }); }
  t.log(`flicker ${mode} tod ${tod}: ${mine.length} places, ${found.length} blocks, ${top.length} spots`);
  for (const f of top.slice(0, 40)) t.log(JSON.stringify(f));
};
