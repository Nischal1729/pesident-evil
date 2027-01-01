/**
 * How each hand closes round each weapon, worked out from the meshes and written to src/render/chars/grips.ts:
 *   node tools/test/run.mjs tools/test/grips.mjs --quality low
 * The palm is pressed on until it touches, then every finger joint closes until the flesh of the finger meets the metal. The right index
 * finger gets two poses: on the trigger, and straight along the frame. Run it again when a weapon model or a hand changes.
 * A new weapon needs a line in SPEC: where the grip is (metres, the weapon's own axes: barrel -Z), where the fingers point and where the palm
 * looks, and where the front of the trigger is.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const CRADLE = { f: [0.72, 0.12, -0.62], n: [-0.1, 1, 0], thumb: 1 }, POST = { f: [0.35, 0.05, -0.93], n: [0.93, 0, 0.35] };
const SPEC = {
  pistol: { r: { at: [0, 0.012, 0.004], f: [0, -0.34, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.034, -0.068], l: { at: [-0.012, -0.022, -0.02], f: [0.55, -0.35, -0.75], n: [1, 0, 0], over: true, thumb: 1 }, m: { at: [0, -0.030, 0.004], ...POST } },
  revolver: { r: { at: [0, 0, 0.002], f: [0, -0.34, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.012, -0.078], l: { at: [-0.012, -0.022, -0.02], f: [0.55, -0.35, -0.75], n: [1, 0, 0], over: true, thumb: 1 } },
  smg: { r: { at: [0, 0.032, 0.004], f: [0, -0.5, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.004, -0.078], l: { at: [0, 0.022, -0.19], ...CRADLE }, m: { at: [0, -0.12, -0.273], ...POST } },
  rifle: { r: { at: [0, 0, -0.004], f: [0, -0.38, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.026, -0.064], l: { at: [0, 0.066, -0.325], ...CRADLE }, m: { at: [0, -0.050, -0.163], ...POST } },
  shotgun: { r: { at: [0, 0.004, 0], f: [0, -0.5, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, -0.012, -0.072], l: { at: [0, -0.008, -0.42], ...CRADLE } },
  lmg: { r: { at: [0, 0, -0.004], f: [0, -0.38, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.024, -0.064], l: { at: [0, 0.016, -0.285], ...CRADLE }, m: { at: [0, -0.077, -0.148], ...CRADLE } },
  crossbow: { r: { at: [0, 0, -0.004], f: [0, -0.22, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.022, -0.058], l: { at: [0, 0, -0.22], ...POST } },
  arcgun: { r: { at: [0, 0, -0.004], f: [0, -0.14, -1], n: [-1, 0, 0], thumb: 1 }, trigger: [0, 0.032, -0.048], l: { at: [0, 0.008, -0.235], ...POST }, m: { at: [0, -0.112, -0.004], ...CRADLE } },
  bat: { r: { at: [0, 0, 0], f: [0.85, 0, -0.5], n: [0, -1, 0] }, l: { at: [0, 0, 0.12], f: [-0.85, 0, -0.5], n: [0, -1, 0] } },
};

export default async (t) => {
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: 0, difficulty: 'core' } });
  const only = (process.env.GUNS ?? '').split(',').filter(Boolean), out = {};
  // solved weapons are kept, so that GUNS=rifle does one of them again and leaves the others
  const keep = path.resolve(import.meta.dirname, '../characters/_build/grips.json');
  mkdirSync(path.dirname(keep), { recursive: true });
  for (const id of Object.keys(SPEC)) {
    if (only.length && !only.includes(id)) continue;
    const t0 = Date.now(), part = process.env.PART?.split(','), had = existsSync(keep) ? JSON.parse(readFileSync(keep, 'utf8'))[id] : null; // PART=m: only the hand on the magazine
    const [m, f] = [await t.evaluate(solve, [id, SPEC[id], ['s_m2'], part]), await t.evaluate(solve, [id, SPEC[id], ['s_f2'], part])]; // (a call may take five minutes at most)
    out[id] = Object.fromEntries(['r', 'l', 'm'].filter((k) => SPEC[id][k]).map((k) => [k, part && !part.includes(k) ? had[k] : [...m[k], ...f[k]]]));
    writeFileSync(keep, JSON.stringify({ ...(existsSync(keep) ? JSON.parse(readFileSync(keep, 'utf8')) : {}), [id]: out[id] }));
    for (const [k, v] of Object.entries(out[id])) for (const [i, g] of v.entries()) t.log(id, k, i ? 'f' : 'm', JSON.stringify(g.info), 'curl', g.q.map((x) => +x.toFixed(2)).join(' '));
    t.log('   ', ((Date.now() - t0) / 1000).toFixed(1), 's');
  }
  Object.assign(out, JSON.parse(readFileSync(keep, 'utf8')));
  const order = Object.keys(SPEC).filter((k) => out[k]);
  const n = (a) => `[${a.map((x) => +(+x).toFixed(3)).join(', ')}]`, one = (g) => `{ at: ${n(g.at)}, f: ${n(g.f)}, n: ${n(g.n)}, deep: ${+g.deep.toFixed(3)}, pl: ${+g.pl.toFixed(4)}, q: ${n(g.q)}${g.on ? `, on: ${n(g.on)}, off: ${n(g.off)}` : ''} }`;
  const text = `/** Written by tools/test/grips.mjs: how the hands close round each weapon, for a man's and a woman's hand. Do not edit. */
export interface Grip {
  /** point on the weapon the palm goes to; where the fingers point and where the palm looks (the weapon's axes, barrel -Z) */
  at: number[]; f: number[]; n: number[];
  /** the wrist sits this far behind the point, and the bones of the palm this far off it */
  deep: number; pl: number;
  /** bend of thumb, index and the other fingers (three joints each), then the thumb's turn across the palm, the index's to the side, and the thumb's */
  q: number[];
  /** the index finger on the trigger / along the frame: its three joints and its turn to the side */
  on?: number[]; off?: number[];
}
/** r: right hand on the grip, l: left hand on the fore-end, m: left hand on the magazine */
export const GRIPS: Record<string, { r: Grip[]; l: Grip[]; m?: Grip[] }> = {
${order.map((id) => [id, out[id]]).map(([id, g]) => `  ${id}: {\n    r: [${g.r.map(one).join(',\n      ')}],\n    l: [${g.l.map(one).join(',\n      ')}],\n${g.m ? `    m: [${g.m.map(one).join(',\n      ')}],\n` : ''}  },`).join('\n')}
};
`;
  writeFileSync(path.resolve(import.meta.dirname, '../../src/render/chars/grips.ts'), text);
};

/** Runs in the page. */
async function solve([id, spec, bodies, part]) {
  const { qmul, qrot, qaxis, qframe, B, PARENT } = await import('/src/render/chars/rig.ts');
  const m = game.chars, W = m.weapons ?? Object.values(m).find((x) => x && x.create && x.muzzleOf);
  // ---- the weapon's triangles in its own axes
  const o = W.create(id, 1); o.updateMatrixWorld(true);
  const inv = o.matrixWorld.clone().invert(), all = [], clip = []; // all of the weapon; its magazine alone
  o.traverse((n) => {
    let vis = true, inClip = false; for (let q = n; q; q = q.parent) { vis &&= q.visible; inClip ||= q.name === 'magazine'; }
    if (!n.isMesh || !vis) return;
    const a = n.geometry.attributes.position, ix = n.geometry.index, v = o.position.clone(), M = inv.clone().multiply(n.matrixWorld), N = ix ? ix.count : a.count;
    for (let i = 0; i < N; i++) { v.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(M); all.push(v.x, v.y, v.z); if (inClip) clip.push(v.x, v.y, v.z); }
  });
  const near = (T, c, r) => { const k = []; for (let i = 0; i < T.length; i += 9) { let l = 0; const e = [0, 1, 2].map((q) => { const lo = Math.min(T[i + q], T[i + 3 + q], T[i + 6 + q]), hi = Math.max(T[i + q], T[i + 3 + q], T[i + 6 + q]); return Math.max(lo - c[q], 0, c[q] - hi); }); l = Math.hypot(...e); if (l < r) for (let q = 0; q < 9; q++) k.push(T[i + q]); } return new Float64Array(k); };
  /** does the segment a-b go through a triangle */
  const cuts = (T, ax, ay, az, bx, by, bz) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (let i = 0; i < T.length; i += 9) {
      const e1x = T[i + 3] - T[i], e1y = T[i + 4] - T[i + 1], e1z = T[i + 5] - T[i + 2], e2x = T[i + 6] - T[i], e2y = T[i + 7] - T[i + 1], e2z = T[i + 8] - T[i + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-14) continue;
      const sx = ax - T[i], sy = ay - T[i + 1], sz = az - T[i + 2], u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const w = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (w > 0 && w < 1) return true;
    }
    return false;
  };
  const dist = (T, p) => { let b = 1; for (let i = 0; i < T.length; i += 9) { // to the nearest of a few points of each triangle
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0.5, 0], [0, 0.5], [0.5, 0.5], [0.33, 0.33]]) { const w = 1 - u - v; b = Math.min(b, Math.hypot(...[0, 1, 2].map((q) => T[i + q] * w + T[i + 3 + q] * u + T[i + 6 + q] * v - p[q]))); } } return b; };

  if (part && !part.includes('r') && !part.includes('l')) spec = { m: spec.m };
  const res = Object.fromEntries(['r', 'l', 'm'].filter((k) => spec[k]).map((k) => [k, []]));
  for (const bid of bodies) {
    const body = game.charLib.bodies.get(bid) ?? game.charLib.bodyForLook({ body: bid[2] === 'f' ? 'female' : 'male' }, bid[0].toUpperCase() + bid.slice(1)), r = body.rig, J = r.J, G = body.lods[0], P = G.attributes.position.array, N = G.attributes.normal, AJ = G.attributes.aJoint.array, AW = G.attributes.aWeight.array;
    let handTris = null;
    for (const side of Object.keys(res)) {
      const gun = side === 'm' && clip.length ? clip : all, right = side === 'r', S = spec[side], hand = right ? B.RHand : B.LHand, base = right ? B.RThumb1 : B.LThumb1, mid = base + 6, ps = right ? 3 : 0, palm = [r.palm[ps], r.palm[ps + 1], r.palm[ps + 2]];
      const slot = (j) => (j === hand ? 0 : j >= base && j < base + 9 ? j - base + 1 : -1);
      // ---- the flesh: points of the skin with their share of each bone, and the way into the finger
      const V = [], idx = new Map();
      for (let i = 0; i < P.length / 3; i++) {
        const w = new Float64Array(10); let s = 0;
        for (let k = 0; k < 4; k++) { const q = slot(AJ[i * 4 + k]); if (q >= 0) { w[q] += AW[i * 4 + k] / 255; s += AW[i * 4 + k] / 255; } }
        if (s < 0.5) continue;
        for (let k = 0; k < 10; k++) w[k] /= s;
        let g = 0; for (let k = 1; k < 10; k++) if (w[k] > w[g]) g = k;
        idx.set(i, V.length);
        V.push({ p: [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n: [N.getX(i), N.getY(i), N.getZ(i)], w, g });
      }
      const fdir = [0, 1, 2].map((c) => J[mid * 3 + c] - J[hand * 3 + c]), fl = Math.hypot(...fdir), fu = fdir.map((x) => x / fl);
      for (const v of V) v.palmar = v.n[0] * palm[0] + v.n[1] * palm[1] + v.n[2] * palm[2] > 0.35 && [0, 1, 2].reduce((s, c) => s + (v.p[c] - J[hand * 3 + c]) * fu[c], 0) > 0.03;
      // tips: the end of the last bone, on the side of the pad
      const tips = [0, 1, 2].map((f) => { const b = base + f * 3 + 2, d = [0, 1, 2].map((c) => J[b * 3 + c] - J[(b - 1) * 3 + c]), l = Math.hypot(...d), far = V.filter((v) => v.g === f * 3 + 3).map((v) => [0, 1, 2].reduce((s, c) => s + (v.p[c] - J[b * 3 + c]) * d[c] / l, 0)), len = Math.max(...far, 0.015); return { b, p: [0, 1, 2].map((c) => J[b * 3 + c] + (d[c] / l) * (len - 0.007) + palm[c] * 0.006) }; });
      const D = new Float32Array(40), X = new Float64Array(30), q = new Float32Array(32), tmp = new Float32Array(4);
      const pose = (g) => {
        const [fx, fy, fz] = g.f, [nx, ny, nz] = g.n;
        qframe(q, 0, fx, fy, fz, nx, ny, nz); qframe(q, 4, ...fdir, ...palm);
        q[4] *= -1; q[5] *= -1; q[6] *= -1; qmul(D, 0, q, 0, q, 4);
        qrot(tmp, 0, q, 0, 1, 0, 0); const F = [tmp[0], tmp[1], tmp[2]]; qrot(tmp, 0, q, 0, 0, 1, 0); const Np = [tmp[0], tmp[1], tmp[2]];
        for (let c = 0; c < 3; c++) X[c] = g.at[c] - F[c] * g.deep - Np[c] * g.pl;
        for (let k = 0; k < 9; k++) {
          const b = base + k, pa = PARENT[b], ps2 = pa === hand ? 0 : pa - base + 1, s = k + 1;
          qaxis(q, 8, r.curl[b * 3], r.curl[b * 3 + 1], r.curl[b * 3 + 2], g.q[k]);
          if (k === 0) { qaxis(q, 12, fu[0], fu[1], fu[2], g.q[9]); qmul(q, 16, q, 12, q, 8); qaxis(q, 12, palm[0], palm[1], palm[2], g.q[11]); qmul(q, 8, q, 12, q, 16); }
          if (k === 3) { qaxis(q, 12, palm[0], palm[1], palm[2], g.q[10]); qmul(q, 16, q, 12, q, 8); q.copyWithin(8, 16, 20); }
          qmul(D, s * 4, D, ps2 * 4, q, 8);
          qrot(tmp, 0, D, ps2 * 4, J[b * 3] - J[pa * 3], J[b * 3 + 1] - J[pa * 3 + 1], J[b * 3 + 2] - J[pa * 3 + 2]);
          for (let c = 0; c < 3; c++) X[s * 3 + c] = X[ps2 * 3 + c] + tmp[c];
        }
      };
      const at = (p, w) => { const o2 = [0, 0, 0]; for (let k = 0; k < 10; k++) { if (!w[k]) continue; const b = k ? base + k - 1 : hand; qrot(tmp, 0, D, k * 4, p[0] - J[b * 3], p[1] - J[b * 3 + 1], p[2] - J[b * 3 + 2]); for (let c = 0; c < 3; c++) o2[c] += w[k] * (X[k * 3 + c] + tmp[c]); } return o2; };
      const deepIn = 0.0065;
      const pierced = (T, set, most = 99, soft = 0.0012) => { let n = 0; for (const v of set) { const b = at(v.p.map((x, c) => x - v.n[c] * soft), v.w), a = at(v.p.map((x, c) => x - v.n[c] * deepIn), v.w); if (cuts(T, ...a, ...b) && ++n >= most) return n; } return n; };
      const tip = (f) => { const w = new Float64Array(10); w[f * 3 + 3] = 1; return at(tips[f].p, w); };
      const link = Array.from({ length: 10 }, (_, k) => V.filter((v) => v.g === k)), pads = link[0].filter((v) => v.palmar && v.w[1] + v.w[2] < 0.08); // without the ball of the thumb, which yields
      let T = near(gun, S.at, 0.17);
      if (S.over && handTris) { const all = new Float64Array(T.length + handTris.length); all.set(T); all.set(handTris, T.length); T = all; }

      /** bend a finger so that all of it lies against the weapon, without going in: every combination of its joints is tried, then the best refined */
      const mids = [0, 1, 2].map((f) => [0, 1, 2].map((k) => { const l = link[f * 3 + 1 + k].filter((v) => v.n[0] * palm[0] + v.n[1] * palm[1] + v.n[2] * palm[2] > 0.5); return l.filter((_, i) => i % Math.ceil(l.length / 5) === 0); }));
      const wrap = (g, f) => {
        const k0 = f * 3, all = [...link[k0 + 1], ...link[k0 + 2], ...link[k0 + 3]], Tn = near(T, at([0, 1, 2].map((c) => J[(base + k0 + 1) * 3 + c]), Float64Array.from({ length: 10 }, (_, k) => (k === 0 ? 1 : 0))), 0.085);
        let b = null;
        const tryIt = (x, y, z) => {
          g.q[k0] = x; g.q[k0 + 1] = y; g.q[k0 + 2] = z; pose(g);
          let e = 0;
          for (let k = 0; k < 3; k++) { let m = 0; for (const v of mids[f][k]) m += Math.min(0.03, dist(Tn, at(v.p, v.w))); e += (m / Math.max(1, mids[f][k].length)) * [0.6, 1, 1.4][k]; }
          if (b && e >= b.e) return;
          e += pierced(Tn, all, 40, 0.0025) * (0.055 / all.length);
          if (!b || e < b.e) b = { e, q: [x, y, z] };
        };
        for (let x = 0; x <= 1.31; x += 0.16) for (let y = 0.1; y <= 1.61; y += 0.25) for (const z of [0.15, 0.5, 0.9]) tryIt(x, y, z);
        for (const d of [0.08, 0.04]) { const [x, y, z] = b.q; for (const dx of [-d, 0, d]) for (const dy of [-d * 1.5, 0, d * 1.5]) for (const dz of [-d * 2, 0, d * 2]) tryIt(Math.max(-0.1, x + dx), Math.max(0, y + dy), Math.max(0, z + dz)); }
        [g.q[k0], g.q[k0 + 1], g.q[k0 + 2]] = b.q; pose(g);
        return b.e;
      };
      const gap = (f) => (dist(near(T, tip(f), 0.05), tip(f)));

      let best = null;
      const deeps = S.over ? [0.075, 0.085, 0.095] : [0.070, 0.078, 0.086, 0.094], lifts = right && spec.trigger ? [-0.03, -0.02, -0.01, 0, 0.01] : [0], tries = [];
      const ax = [S.n[1] * S.f[2] - S.n[2] * S.f[1], S.n[2] * S.f[0] - S.n[0] * S.f[2], S.n[0] * S.f[1] - S.n[1] * S.f[0]], al = Math.hypot(...ax) * (ax[1] < 0 ? -1 : 1);
      for (const deep of deeps) for (const lift of lifts) {
        const g = { at: S.at.map((x, c) => x + (ax[c] / al) * lift), f: S.f, n: S.n, deep, pl: 0.075, q: new Array(12).fill(0) };
        // open hand, palm on (it gives some millimetres)
        g.q[0] = -0.2; g.q[9] = 0;
        for (; g.pl > 0.018; g.pl -= 0.001) { pose(g); if (pierced(T, pads, 3, 0.0045) >= 3) break; }
        if (S.trigger ?? (right && spec.trigger)) g.pl = Math.min(0.030, Math.max(0.022, g.pl - 0.008)); // first touch, and the flesh gives
        
        const em = wrap(g, 2);
        const info = { pads: pads.length, deep, lift, pl: +g.pl.toFixed(3) };
        // thumb: wherever it can lie against the weapon without going into it, best on the far side
        let tb = null;
        const Tt = near(T, at([0, 1, 2].map((c) => J[(base + 1) * 3 + c]), Float64Array.from({ length: 10 }, (_, k) => (k === 0 ? 1 : 0))), 0.085), th = [...link[1], ...link[2], ...link[3]], far = S.thumb ?? 0;
        for (let op = -1.5; op <= 1.51; op += 0.3) for (const sw of [-0.4, 0, 0.4]) for (let a = -0.2; a <= 0.61; a += 0.2) for (const c of [0.05, 0.35, 0.7]) {
          g.q[9] = op; g.q[11] = sw; g.q[0] = a; g.q[1] = c; g.q[2] = c * 0.8; pose(g);
          const p = tip(0), side = far ? Math.max(0, far * p[0] + 0.004) : 0;
          const e0 = Math.max(0, dist(Tt, p) - 0.007) + side * 1.2 + (Math.abs(op) + Math.abs(sw) * 1.5 + Math.abs(a) * 0.5) * 0.003;
          if (tb && e0 >= tb.e) continue;
          const e = e0 + pierced(Tt, th, 9) * 0.004;
          if (!tb || e < tb.e) tb = { e, q: [a, c, c * 0.8], op, sw };
        }
        [g.q[0], g.q[1], g.q[2]] = tb.q; g.q[9] = tb.op; g.q[11] = tb.sw;
        info.thumb = +(tb.e * 1000).toFixed(1);
        if (!(right && spec.trigger)) wrap(g, 1);
        let e = tb.e * 0.5 + em + Math.abs(lift) * 0.10 + pierced(T, link[0], 30, 0.006) * 0.0008;
        info.wrap = +(em * 1000).toFixed(1);
        tries.push({ e, g: { ...g, q: g.q.slice() }, info });
      }
      tries.sort((a, b) => a.e - b.e);
      for (const t0 of tries.slice(0, right && spec.trigger ? 10 : 1)) {
        const g = t0.g, info = t0.info; let e = t0.e; pose(g);
        if (right && spec.trigger) {
          const reach = (target, T1) => { let b = null; const keep = g.q.slice(); for (let sp = -0.35; sp <= 0.36; sp += 0.1) for (let a = -0.3; a <= 1.2; a += 0.1) for (let c = 0; c <= 1.5; c += 0.125) for (const d of [0.1, 0.5, 0.9]) { g.q[3] = a; g.q[4] = c; g.q[5] = c * d; g.q[10] = sp; pose(g); const t3 = tip(1), l = Math.hypot(...t3.map((x, k) => x - target[k])); if (b && l + 0.0 >= b.e) continue; const hits = pierced(T1, [...link[4], ...link[5], ...link[6]], 6); const e2 = l + hits * 0.004 + Math.abs(sp) * 0.004; if (!b || e2 < b.e) b = { e: e2, l, hits, q: [a, c, c * d, sp] }; } g.q = keep; pose(g); return b; };
          // the trigger itself may be touched, the guard may not be cut
          const tg = spec.trigger, bare = []; for (let i = 0; i < T.length; i += 9) { const c = [0, 1, 2].map((k) => (T[i + k] + T[i + 3 + k] + T[i + 6 + k]) / 3); if (Math.hypot(c[1] - tg[1], c[2] - tg[2]) > 0.011 || Math.abs(c[0]) > 0.006) for (let k = 0; k < 9; k++) bare.push(T[i + k]); }
          const hot = reach([tg[0] + 0.002, tg[1], tg[2] - 0.005], near(new Float64Array(bare), tg, 0.08));
          let side2 = 0; for (let i = 0; i < T.length; i += 3) if (Math.abs(T[i + 1] - tg[1] - 0.028) < 0.012 && Math.abs(T[i + 2] - tg[2] + 0.02) < 0.03) side2 = Math.max(side2, T[i]);
          const cold = reach([side2 + 0.006, tg[1] + 0.026, tg[2] - 0.026], near(T, tg, 0.10));
          g.on = hot.q; g.off = cold.q; info.trigger = [+(hot.l * 1000).toFixed(1), hot.hits]; info.frame = [+(cold.l * 1000).toFixed(1), cold.hits];
          e += hot.e * 2 + cold.e * 0.2;
        }
        info.rest = +(gap(2) * 1000).toFixed(1);
        pose(g);
        info.cut = [pierced(T, V.filter((v) => v.g > 6)), pierced(T, V.filter((v) => v.g > 0 && v.g < 4)), pierced(T, V.filter((v) => v.g === 0))];
        info.e = +(e * 1000).toFixed(1);
        if (!best || e < best.e) best = { e, g: { ...g, q: g.q.slice(), info } };
      }
      res[side].push(best.g);
      if (right) { // its skin, for the hand that closes over it
        pose(best.g);
        const ix = G.index.array, out = [];
        for (let i = 0; i < ix.length; i += 3) if (idx.has(ix[i]) && idx.has(ix[i + 1]) && idx.has(ix[i + 2])) for (let k = 0; k < 3; k++) { const v = V[idx.get(ix[i + k])]; out.push(...at(v.p, v.w)); }
        handTris = new Float64Array(out);
      }
    }
  }
  return res;
}
