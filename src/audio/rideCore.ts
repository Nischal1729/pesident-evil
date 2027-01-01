/**
 * The sound of a vehicle, made while it is driven. An engine is a row of single explosions: each one here is a recording of
 * one (cut out of Indian motorcycles and auto rickshaws by tools/audio/ride.mjs), set off as often as the engine fires. So
 * the revs can do what they like without a loop or a seam, and every vehicle has its own voice by how many cylinders it has,
 * when they fire, which explosions it uses and how far its silencer lets them through. Tyres, wind and the scrape along a
 * wall are made here too, from noise and from the same kind of pieces.
 *
 * `rideCore` runs inside an audio worklet (rides.ts sends its source text there) and in Node (tools/audio/ride.mjs measures
 * it), so it may use nothing from outside itself.
 */
export type GrainSets = Record<string, { data: Float32Array; at: [start: number, length: number][] }>;
export interface Core { set(ch: number, p: ArrayLike<number>): void; render(ch: number, out: Float32Array): boolean }
/** what `set` takes, in this order */
export const P = { on: 0, rpm: 1, load: 2, kind: 3, doppler: 4, wind: 5, v: 6, ground: 7, wet: 8, skid: 9, scrape: 10, miss: 11, n: 12 } as const;
export const VOICE_OF: Record<string, number> = { scooter: 0, motorcycle: 1, fast: 2, classic: 3, retro: 0, auto: 4, car: 5 };
export const GROUND_OF: Record<string, number> = { asphalt: 0, concrete: 1, paver: 2, smooth: 3, grass: 4, soil: 5 };

export function rideCore(sr: number, sets: GrainSets): Core {
  // firings per second and cylinder at idle and at full revs (revs per minute / 120), when in a turn they fire, which explosions at
  // low and high revs [set, pitch, gain], silencer (Hz let through with a shut and an open throttle), strong first tone of the pipe
  // [Hz, share], belt or gear whine [times the firing rate, share], pops when the throttle is shut at high revs (chance per firing)
  const KINDS = [
    { idle: 13.5, red: 58, fire: [0], low: ['idle', 1.22, 0.8], high: ['pull', 1.12, 1], dark: [1100, 3000], pipe: [190, 0.5], whine: [17.3, 0.012], pops: 0, even: 0.6, gain: 1.02 },
    { idle: 10.5, red: 70, fire: [0], low: ['idle', 1, 0.85], high: ['pull', 1, 1.05], dark: [1900, 6800], pipe: [150, 0.8], whine: [23.7, 0.005], pops: 0.01, even: 0.5, gain: 1 },
    { idle: 10.8, red: 72, fire: [0, 0.375], low: ['thump', 1.18, 1], high: ['pull', 0.74, 0.9], dark: [1700, 8200], pipe: [118, 1.15], whine: [29.1, 0.006], pops: 0.06, even: 0.75, gain: 1 },
    { idle: 7.6, red: 45, fire: [0], low: ['thump', 1, 1.1], high: ['thump', 1.1, 1], dark: [1500, 4600], pipe: [96, 1.1], whine: [21, 0.003], pops: 0.035, even: 0.42, gain: 1.06 },
    // the auto: one cylinder in a tin box, its silencer hardly worth the name; the car: four, one after the other and well muffled
    { idle: 11.6, red: 50, fire: [0], low: ['idle', 0.86, 0.95], high: ['pull', 0.84, 1.05], dark: [1300, 4200], pipe: [172, 1.0], whine: [19.1, 0.011], pops: 0.012, even: 0.5, gain: 1.05 },
    { idle: 6.9, red: 48, fire: [0, 0.25, 0.5, 0.75], low: ['idle', 0.72, 0.42], high: ['pull', 0.62, 0.42], dark: [520, 2600], pipe: [88, 0.9], whine: [27.3, 0.004], pops: 0, even: 0.9, gain: 0.95 },
  ] as const;
  // tyres: noise between two frequencies, its level; every how many metres the ground has a joint and how hard; stones per metre
  const GROUNDS = [
    { lo: 170, hi: 1050, lev: 0.5, joint: 0, knock: 0, stones: 0.25, sq: 1 }, { lo: 150, hi: 850, lev: 0.5, joint: 3.2, knock: 0.9, stones: 0.12, sq: 0.95 },
    { lo: 130, hi: 1250, lev: 0.55, joint: 0.21, knock: 0.3, stones: 0.1, sq: 0.45 }, { lo: 260, hi: 1700, lev: 0.28, joint: 0.6, knock: 0.05, stones: 0, sq: 0.9 },
    { lo: 90, hi: 620, lev: 0.55, joint: 0, knock: 0, stones: 2.6, sq: 0 }, { lo: 80, hi: 800, lev: 0.6, joint: 0, knock: 0, stones: 4.5, sq: 0 },
  ];
  const V = 28, TAU = 2 * Math.PI;
  let seed = 90210;
  const rnd = (): number => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const lpk = (hz: number): number => 1 - Math.exp((-TAU * Math.min(hz, sr * 0.45)) / sr);
  /** `raw`: not part of the engine, so past its silencer */
  interface Voice { d: Float32Array | null; p: number; e: number; r: number; g: number; raw: boolean }
  const make = () => ({
    want: new Float64Array(12), now: new Float64Array(12), live: false, quiet: 0,
    v: Array.from({ length: V }, (): Voice => ({ d: null, p: 0, e: 0, r: 1, g: 0, raw: false })), next: 0,
    phase: 0, cyl: 0, last: [0, 0], lag: 0, strength: 1, whine: 0, puff: 0,
    lp1: 0, lp2: 0, dc: 0, pipe: [0, 0], kick: 0, gust: 0, gust2: 0, w1: 0, w2: 0, w3: 0, r1: 0, r2: 0, r3: 0, jolt: 0, joint: 0, jn: 0, stone: 0, sb: [0, 0], stoneHz: 0.2,
    sq: [0, 0], sqA: 0, wob: 0, wob2: 0, rough: 0, scr: 0, sl: 0, hiss: 0, spray: 0,
  });
  type Ch = ReturnType<typeof make>;
  const ch: Ch[] = [];

  const fire = (c: Ch, set: string, rate: number, gain: number, slot: number, raw = false): void => {
    const s = sets[set];
    if (!s || !s.at.length || gain < 0.002) return;
    let k = Math.floor(rnd() * s.at.length); if (k === c.last[slot]) k = (k + 1) % s.at.length; c.last[slot] = k;
    // the place of the quietest one still sounding
    let best = 0, q = 9;
    for (let i = 0; i < V; i++) { const o = c.v[i]; if (!o.d) { best = i; break; } const left = o.g * (1 - o.p / o.e); if (left < q) { q = left; best = i; } }
    const o = c.v[best]; o.d = s.data.subarray(s.at[k][0], s.at[k][0] + s.at[k][1]); o.p = 0; o.e = s.at[k][1] - 2; o.r = rate; o.g = gain; o.raw = raw;
  };

  const set = (i: number, p: ArrayLike<number>): void => {
    const c = (ch[i] ??= make());
    for (let k = 0; k < 12; k++) c.want[k] = p[k] || 0;
    if (!c.live) { for (let k = 0; k < 12; k++) c.now[k] = k === 0 || k >= 9 ? 0 : c.want[k]; c.live = true; }
    c.now[3] = c.want[3]; c.now[7] = c.want[7];
  };

  const render = (i: number, out: Float32Array): boolean => {
    const c = ch[i], n = out.length;
    if (!c || !c.live) { out.fill(0); return false; }
    const w = c.want, m = c.now, k1 = 1 - Math.exp(-n / sr / 0.022), k2 = 1 - Math.exp(-n / sr / 0.05);
    for (const k of [0, 1, 2, 4, 6]) m[k] += (w[k] - m[k]) * k1;
    for (const k of [5, 8, 9, 10, 11]) m[k] += (w[k] - m[k]) * k2;
    const K = KINDS[m[3] | 0] ?? KINDS[1], G = GROUNDS[m[7] | 0] ?? GROUNDS[0];
    const on = m[0], rpm = Math.max(0, Math.min(1.15, m[1])), load = Math.max(0, Math.min(1, m[2])), dop = m[4] || 1, v = Math.max(0, m[6]);
    const hz = (K.idle + (K.red - K.idle) * rpm) * dop, step = hz / sr, high = Math.max(0, Math.min(1, (rpm - 0.06) / 0.34)), mix = high * high * (3 - 2 * high);
    // louder with the throttle and the revs; many explosions on top of each other are not as loud as their sum
    const lev = on * K.gain * (0.54 + 0.46 * Math.pow(load, 0.8)) * (0.6 + 0.4 * rpm) * Math.pow(K.red / Math.max(K.idle, hz), 0.16);
    const cut = lpk((K.dark[0] + (K.dark[1] - K.dark[0]) * (0.72 * load + 0.28 * rpm)) * dop);
    const pf = 2 * Math.sin((Math.PI * Math.min(K.pipe[0] * (0.85 + 0.5 * rpm) * dop, 900)) / sr), pg = K.pipe[1] * (0.45 + 0.55 * load);
    const wk = v / 36, wl = m[5] * Math.min(1.3, wk * wk) * 0.62, wb = lpk(120 + 300 * wk), wh = lpk(500 + 2300 * wk), wd = lpk(260);
    const tv = Math.min(1.25, Math.pow(v / 24, 1.15)), tl = m[6] > 0.15 ? G.lev * tv * 0.3 : 0, rl = lpk(G.lo * (0.7 + 0.02 * v)), rh = lpk(G.hi * (0.6 + 0.024 * v)), wet = m[8] * Math.min(1, v / 14) * 0.085, hk = lpk(1500), ht = lpk(5200);
    const jn = G.joint ? v / G.joint / sr : 0, jt = G.joint ? 1.27 / Math.max(0.3, G.joint) : 0, sp = (G.stones * v) / sr, sk = m[9] * (0.35 + 0.65 * Math.min(1, v / 9)), sq = sk * G.sq * (1 - 0.6 * m[8]), dirt = sk * (1 - 0.72 * G.sq) * 0.32;
    const sf = ((560 + 20 * Math.min(v, 24)) * dop) / sr, sn = 2 * Math.sin(Math.PI * Math.min(0.2, sf)), sr1 = lpk(75), sr2 = lpk(5), scl = m[10];
    for (let s = 0; s < n; s++) {
      const a = rnd() * 2 - 1, b = rnd() * 2 - 1;
      let x = 0, y = 0;
      // ---- the engine
      if (on > 0.002) {
        c.phase += step * c.lag;
        const F = K.fire as readonly number[];
        if (c.phase >= (c.cyl < F.length ? F[c.cyl] : 1)) {
          if (c.cyl >= F.length) { c.phase -= 1; c.cyl = 0; }
          if (c.phase >= F[c.cyl]) {
            const idle = 1 - Math.min(1, rpm * 3.5), slack = (1 - K.even) * (0.05 + 0.31 * idle);
            // no two are alike; at idle one of ten is half asleep. `miss`: the petrol is running out
            c.strength += ((rnd() < 0.09 * idle ? 0.5 : 1) - slack + rnd() * 2 * slack - c.strength) * 0.8;
            c.lag = 1 + (rnd() - 0.5) * 2 * (0.004 + 0.034 * idle) * (1.4 - K.even);
            const g = rnd() < m[11] ? 0.06 : c.strength * (c.cyl ? 0.86 : 1), p = dop * (0.97 + 0.09 * rpm) * (1 + (rnd() - 0.5) * (0.004 + 0.03 * idle));
            fire(c, K.low[0], p * K.low[1], g * K.low[2] * Math.sqrt(1 - mix), 0);
            fire(c, K.high[0], p * K.high[1], g * K.high[2] * Math.sqrt(mix), 1);
            if (load < 0.12 && rpm > 0.42 && rnd() < K.pops) fire(c, 'thump', dop * (1.15 + 0.5 * rnd()), 1.6 + 2.4 * rnd(), 1);
            c.puff = g; c.kick = g;
            c.cyl++;
          }
        }
        c.puff *= 1 - 26 / sr; // the breath of the intake between two explosions
        c.whine += (hz * K.whine[0]) / sr; if (c.whine > 1) c.whine -= 1;
      }
      for (let q = 0; q < V; q++) { const o = c.v[q]; if (!o.d) continue; const j = o.p | 0, f = o.p - j, d = o.d; const z = (d[j] + (d[j + 1] - d[j]) * f) * o.g; if (o.raw) y += z; else x += z; o.p += o.r; if (o.p >= o.e) o.d = null; }
      if (on > 0.002) {
        x += b * c.puff * (0.03 + 0.07 * load * rpm);
        // the pipe rings with every push
        c.pipe[0] += pf * c.pipe[1]; c.pipe[1] += pf * (x * 0.5 - c.pipe[0] - 0.55 * c.pipe[1]); x += c.pipe[0] * pg;
        c.lp1 += cut * (x - c.lp1); c.lp2 += cut * (c.lp1 - c.lp2); x = 0.45 * c.lp1 + 0.55 * c.lp2;
        x += Math.sin(c.whine * TAU) * K.whine[1] * (0.3 + rpm) * 2;
        x *= lev * 1.5; x = x / (1 + Math.abs(x) * 0.55);
      } else { c.pipe[0] = c.pipe[1] = 0; c.lp1 = c.lp2 = 0; x = 0; }
      x += y;
      // ---- wind round the head: it comes in gusts
      if (wl > 0.0004) {
        c.gust += (a - c.gust) * 0.00012; c.gust2 += (b - c.gust2) * 0.0009;
        const g = Math.max(0.25, 1 + c.gust * 55 + c.gust2 * 12);
        c.w1 += wb * (a - c.w1); c.w2 += wb * (c.w1 - c.w2); c.w3 += wh * (b - c.w3); c.sl += wd * (c.w3 - c.sl);
        x += wl * g * (c.w2 * 3.1 + (c.w3 - c.sl) * 0.5 * g);
      }
      // ---- tyres on the ground
      if (tl > 0 || sk > 0.003) {
        c.r1 += rl * (b - c.r1); c.r2 += rh * (b - c.r2);
        let t = (c.r2 - c.r1) * tl * (1 + c.jolt * 2);
        if (jn) { const was = c.joint; c.joint += jn; if (c.joint >= 1) { c.joint -= 1; c.jolt += G.knock; } if (jt < 1 && was < jt && c.joint >= jt) c.jolt += G.knock * 0.8; c.r3 += 0.03 * (a * c.jolt - c.r3); t += c.r3 * tl * 5; c.jolt *= 1 - 75 / sr; }
        if (sp && rnd() < sp) { c.stone = (0.25 + 0.75 * rnd() * rnd()); c.stoneHz = 0.1 + 0.32 * rnd(); }
        c.stone *= 1 - 320 / sr; c.sb[0] += c.stoneHz * c.sb[1]; c.sb[1] += c.stoneHz * (a * c.stone - c.sb[0] - 0.5 * c.sb[1]); t += c.sb[0] * tl * 1.1;
        if (wet > 0.001) { c.spray += ht * (a - c.spray); c.hiss += hk * (c.spray - c.hiss); t += (c.spray - c.hiss) * wet; }
        x += t;
        if (sk > 0.003) {
          // rubber that sticks and slips: a tone with overtones that is never steady, over the noise of the scrub
          c.wob += sr2 * (a - c.wob); c.wob2 += sr1 * (b - c.wob2); c.rough += sr1 * (a - c.rough);
          const f = sf * (1 + c.wob * 2.6 + c.wob2 * 0.75), am = Math.max(0.1, 0.72 + c.rough * 9 + c.wob * 9);
          c.sq[0] += f; if (c.sq[0] > 1) c.sq[0] -= 1; c.sq[1] += f * 1.387; if (c.sq[1] > 1) c.sq[1] -= 1;
          const u = c.sq[0] * TAU, z = c.sq[1] * TAU;
          const tone = Math.sin(u) + 0.5 * Math.sin(2 * u + 0.6) + 0.27 * Math.sin(3 * u) + 0.15 * Math.sin(4 * u + 1) + 0.38 * Math.sin(z) + 0.18 * Math.sin(2 * z);
          c.scr += sn * c.sqA; c.sqA += sn * (b - c.scr - 0.32 * c.sqA);
          x += sq * (tone * am * 0.085 + c.scr * 0.05) + dirt * ((c.r2 - c.r1) * 1.6 + c.sb[0] * 0.7);
        }
      }
      c.dc += (x - c.dc) * 0.0035; out[s] = x - c.dc;
    }
    // ---- metal along a wall or over the ground: pieces of it, in no order
    if (scl > 0.01) { c.jn -= n / sr; if (c.jn <= 0) { fire(c, 'scrape', 0.82 + 0.45 * rnd() + 0.006 * v, scl * (0.5 + 0.5 * rnd()), 0, true); c.jn = 0.035 + 0.06 * rnd(); } }
    const busy = on > 0.002 || w[0] > 0 || wl > 0.0004 || tl > 0 || sk > 0.003 || scl > 0.01 || c.v.some((o) => o.d);
    c.quiet = busy ? 0 : c.quiet + n / sr;
    if (c.quiet > 0.3) c.live = false;
    return c.live;
  };
  return { set, render };
}
