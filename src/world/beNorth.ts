import { Color, Vector3 } from 'three';
import type * as THREE from 'three';
import type { ShellCtx } from './bayfacade';
import { FURNITURE } from './dressing/furniture';
import { quad3 } from './shapes';
import { rng } from './geom';
import { earthKey } from './heaps';
import { col } from './kit';
import { tuftSet } from './landscape';
import { BE_NORTH, BE_SHELL, bePt, type V2 } from './layout';
import { addGroundDecal } from './surfaces/stains';
import { foliageMaterial, leafyShrubGeometry } from './vegetation/shrubs';

/**
 * BE's north-east corner and the drive behind the block, after the pan at 5:35–5:55 of the March 2026 walk (six frames
 * fitted to BE's own windows, 1.2–3.3 px; reference/BE_NOTES.md): the long retaining wall on the far side of the drive,
 * bare concrete with a top that falls to the west, yellow-green paint in the middle, streaked grey further east with
 * dark glazed stalls along its foot; the white drain ledge round BE's pink footpath; the drain and ledge along the ramp.
 * The ramp climbs about 2.5 m towards the MRD block; the game's ground is flat here.
 */
const N = BE_NORTH, WALL_T = 0.4;
const C = {
  bare: col('#cdbb98'), bareDk: col('#a8987a'), lime: col('#c6cd8c'), grey: col('#cfccc3'), cope: col('#55524c'), foot: col('#8f897d'), strip: col('#c9c4b8'),
  ledge: col('#d9d8d2'), lid: col('#8b8b87'), red: col('#7d1a1c'), frame: col('#1d2022'), panel: col('#4d5351'), panel2: col('#75857a'), post: col('#b8ab8c'),
  yellow: col('#d9a21c'), wood: col('#8a7657'), dark: col('#1b1a18'),
};

export function buildBENorth(ctx: ShellCtx): void {
  const { kit } = ctx, K = kit.collision;
  // ---------------------------------------------------------------- the retaining wall
  const pts = N.wall, pos: number[] = [0];
  for (let i = 1; i < pts.length; i++) pos.push(pos[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az, ah] = pts[i], [bx, bz, bh] = pts[i + 1], len = pos[i + 1] - pos[i], ux = (bx - ax) / len, uz = (bz - az) / len, n = Math.max(1, Math.round(len / 2.4));
    const at = (u: number, o = 0): V2 => [ax + ux * u - uz * o, az + uz * u + ux * o], top = (u: number) => ah + ((bh - ah) * u) / len;
    const face = kit.buf(i === 0 ? 'concrete' : 'plaster', (ax + bx) / 2, (az + bz) / 2), mt = kit.buf('metal', (ax + bx) / 2, (az + bz) / 2);
    for (let k = 0; k < n; k++) {
      const u0 = (len * k) / n, u1 = (len * (k + 1)) / n, xm = ax + ux * ((u0 + u1) / 2), t0 = top(u0), t1 = top(u1), base = xm < N.lime[0] ? C.bare : xm < N.lime[1] ? C.lime : C.grey;
      const tone = (q: number) => base.clone().multiplyScalar(0.93 + 0.13 * Math.abs(Math.sin((k + 1) * 12.9 + q * 4.7)));
      const [p, q, r, s] = [at(u0), at(u1), at(u0, -WALL_T), at(u1, -WALL_T)];
      // three lifts of formwork on the bare part, one sheet of paint elsewhere
      const lifts = base === C.bare ? [0, 1.25, 2.5, 3.75, 99] : [0, 99];
      for (let j = 0; j + 1 < lifts.length; j++) {
        const y0 = lifts[j], a1 = Math.min(lifts[j + 1], t0), b1 = Math.min(lifts[j + 1], t1);
        if (a1 - y0 < 0.02 && b1 - y0 < 0.02) break;
        quad3(face, [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], Math.max(b1, y0), q[1]], [p[0], Math.max(a1, y0), p[1]]], [-uz, 0, ux], tone(j), 0.5);
      }
      quad3(face, [[r[0], 0, r[1]], [s[0], 0, s[1]], [s[0], t1, s[1]], [r[0], t0, r[1]]], [uz, 0, -ux], base, 0.5);
      if (base === C.bare) { // joint lines between the lifts and sheets
        for (const y of lifts.slice(1, 4)) if (y < Math.min(t0, t1) - 0.1) mt.wallQuad(at(u0, 0.008), at(u1, 0.008), y - 0.015, y + 0.015, C.bareDk, 1);
        mt.wallQuad(at(u0, 0.008), at(u0 + 0.03, 0.008), 0, Math.min(t0, t1) - 0.05, C.bareDk, 1);
      }
      mt.beam([(p[0] + r[0]) / 2, t0 + 0.05, (p[1] + r[1]) / 2], [(q[0] + s[0]) / 2, t1 + 0.05, (q[1] + s[1]) / 2], WALL_T + 0.14, 0.1, C.cope);
    }
    // black run-off under the coping, heavier towards the MRD side: bands that fade downwards, each with its own length
    for (let u = 0.02, k = 0; u < len - 0.3; k++) {
      const w = 0.25 + 0.5 * Math.abs(Math.sin(k * 5.1 + i)), u1 = Math.min(len - 0.02, u + w), xm = ax + ux * u, heavy = xm > N.lime[1] ? 1 : xm > N.lime[0] ? 0.55 : 0.4;
      const run = (0.35 + 2.4 * Math.abs(Math.sin(k * 2.3 + i * 1.7)) ** 3) * (0.5 + 0.5 * heavy), tone = xm < N.lime[0] ? C.bare : xm < N.lime[1] ? C.lime : C.grey, ink = tone.clone().multiplyScalar(1 - 0.72 * heavy), mid = tone.clone().multiplyScalar(1 - 0.4 * heavy);
      const a = at(u, 0.005), b = at(u1, 0.005), ya = top(u), yb = top(u1), m = run * 0.35;
      const rows = [[ya, yb, ink], [ya - m, yb - m, mid], [ya - run, yb - run, tone]].map(([p, q, c]) => [face.vert(a[0], p as number, a[1], -uz, 0, ux, u * 0.5, (p as number) * 0.5, c as THREE.Color), face.vert(b[0], q as number, b[1], -uz, 0, ux, u1 * 0.5, (q as number) * 0.5, c as THREE.Color)]);
      for (let r = 0; r < 2; r++) face.quad(rows[r + 1][0], rows[r + 1][1], rows[r][1], rows[r][0]);
      u = u1;
    }
    K.addSegment(at(0, -WALL_T / 2), at(len, -WALL_T / 2), WALL_T, Math.max(ah, bh), 'concrete', 'wall');
    // a concrete strip with a low kerb along the foot of the bare stretch
    if (i === 0) kit.segBox('concrete', at(0, 0.35), at(len, 0.35), 0, 0.14, 0.7, C.strip);
    else if (ax >= N.stalls[1] - 1) kit.segBox('concrete', at(0, 0.1), at(len, 0.1), 0, 1.0, 0.2, C.foot);
  }
  // earth heaped between it and the ring road's wall: a rough bank with grass and bushes, no way in behind the wall
  {
    const B = N.bank, y1 = 2.1, r = rng(4711), tufts = tuftSet(kit, false), bush = kit.instSet('shrubLeafy', () => ({ geo: leafyShrubGeometry(), mat: foliageMaterial('shrub'), cast: false, colored: true }));
    type P3 = [number, number, number];
    const wave = (x: number, z: number) => Math.sin(x * 0.9 + z * 0.35) * Math.sin(z * 1.15 - x * 0.4) * 0.15 + Math.sin(x * 2.3 - z * 0.8) * Math.sin(z * 2.1 + x * 0.5) * 0.05;
    // one sheet with shared corners: points by place, smooth normals from the faces, colour from brown earth to thin grass
    const at3: P3[] = [], nor: P3[] = [], foot: number[] = [], id = new Map<string, number>(), tris: number[] = [];
    const put = (p: P3, edge = 1): number => { const k = p.map((v) => v.toFixed(2)).join(); let q = id.get(k); if (q === undefined) { q = at3.length; id.set(k, q); at3.push(p); nor.push([0, 0, 0]); foot.push(edge); } return q; };
    const tri = (a: number, b: number, c: number) => {
      if (a === b || b === c || a === c) return;
      const [p, q, s] = [at3[a], at3[b], at3[c]], u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [s[0] - p[0], s[1] - p[1], s[2] - p[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = n[1] >= 0 ? 1 : -1;
      tris.push(a, ...(up > 0 ? [b, c] : [c, b])); for (const i of [a, b, c]) for (let k = 0; k < 3; k++) nor[i][k] += n[k] * up;
    };
    const sheet = (rows: number[][]) => rows.slice(1).forEach((w, j) => w.slice(1).forEach((_, i) => { const o = rows[j]; tri(o[i], o[i + 1], w[i + 1]); tri(o[i], w[i + 1], w[i]); }));
    const S = [0.01, 0.16, 0.32, 0.5, 0.68, 0.85, 1], inner = (s: number) => Math.min(1, s * 6, (1 - s) * 6 + 0.25); // no waves where it meets the two walls
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], c = B[i], d = B[i + 1], n = Math.max(1, Math.round((pos[i + 1] - pos[i]) / 1.3)), P = (t: number, s: number): P3 => {
        const w = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], e = [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t], h = a[2] + (b[2] - a[2]) * t - 0.45, x = w[0] + (e[0] - w[0]) * s, z = w[1] + (e[1] - w[1]) * s;
        return [x, Math.max(0.3, h + (Math.min(h, y1) - h) * s ** 0.8 + wave(x, z) * inner(s)), z];
      };
      sheet(Array.from({ length: n + 1 }, (_, k) => S.map((s) => put(P(k / n, s)))));
      for (let k = 0; k < (pos[i + 1] - pos[i]) * 1.6; k++) { const p = P(r(), 0.06 + r() * 0.9), q = r(), v = new Vector3(p[0], p[1] - 0.05, p[2]); if (q < 0.16) { const h = 0.7 + r() * 0.9; kit.addInst(bush, v, r() * 6.28, new Vector3(h, h * 1.1, h), new Color(0.75, 0.95, 0.6).multiplyScalar(0.7 + r() * 0.4)); } else { const w = 0.7 + r() * 0.6; kit.addInst(tufts, v, r() * 6.28, new Vector3(w, 0.5 + r() * 0.5, w), new Color(1.35, 1.2, 0.7).multiplyScalar(0.7 + r() * 0.4)); } }
      K.addPolygon([[a[0], a[1]], [b[0], b[1]], d, c], Math.min(y1, Math.max(a[2], b[2]) - 0.45), 'ground', 'bank');
    }
    // its west end runs out in a slope, rounded off round the end of the wall
    {
      const a = pts[0], b = pts[1], c = B[0], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, h = a[2] - 0.45, F = [0, 0.12, 0.26, 0.42, 0.6, 0.8, 1];
      const top = (s: number): P3 => { const x = a[0] + (c[0] - a[0]) * s, z = a[1] + (c[1] - a[1]) * s; return [x, h + (Math.min(h, y1) - h) * s ** 0.8 + wave(x, z) * inner(s), z]; }; // = the bank's first row
      const end = (s: number): V2 => [a[0] - 3.2 + (c[0] - 0.2 - a[0]) * s - 0.35 * Math.sin(s * 9), a[1] - 0.6 + (c[1] + 0.4 - a[1]) * s];
      const slope = (t: P3, e: V2, f: number): P3 => { const x = t[0] + (e[0] - t[0]) * f, z = t[2] + (e[1] - t[2]) * f; return [x, 0.015 + (t[1] - 0.015) * (1 - f) ** 1.25 * (1 + 0.5 * f * (1 - f)) + wave(x, z) * 4 * f * (1 - f) * 0.6, z]; }; // a slumped foot
      sheet(F.map((f) => S.map((s) => put(f ? slope(top(s), end(s), f) : top(s), f === 1 ? 0 : 1))));
      const at = (u: number, o: number): V2 => [a[0] + ux * u - uz * o, a[1] + uz * u + ux * o], e0 = end(S[0]), t0 = Math.atan2(e0[1] - a[1], e0[0] - a[0]), tip = top(S[0]);
      // the nose: rays from the slope's edge round to the wall's face, shorter and shorter
      const face = Math.atan2(uz, ux), turn = ((face - t0) % 6.2832 + 6.2832) % 6.2832, way = turn - 6.2832 /* round by the road's side */, R0 = Math.hypot(e0[0] - a[0], e0[1] - a[1]), ray = (k: number): V2 => { const q = k / 9, t = t0 + way * q, R = R0 + (1.15 - R0) * Math.min(1, q * 1.5) ** 0.7; return k ? [a[0] + Math.cos(t) * R, a[1] + Math.sin(t) * R] : e0; };
      sheet(F.map((f) => Array.from({ length: 10 }, (_, k) => put(f ? slope(tip, ray(k), f) : tip, f === 1 ? 0 : 1))));
      for (let k = 0; k < 9; k++) { const e = ray(r() * 8), p = slope(tip, e, 0.25 + 0.6 * Math.sqrt(r())), w = 0.45 + r() * 0.45; kit.addInst(tufts, new Vector3(p[0], p[1] - 0.05, p[2]), r() * 6.28, new Vector3(w, 0.4 + r() * 0.35, w), new Color(1.3, 1.15, 0.7).multiplyScalar(0.7 + r() * 0.4)); }
      kit.buf('concrete', a[0], a[1]).wallQuad(at(0, -WALL_T), [a[0], a[1]], 0, a[2], C.bare, 0.5); // the wall's own end
      // one can step onto its foot, no further
      const q = (f: number): [V2, V2] => [0, 1].map((s) => { const t = top(s), e = end(s); return [t[0] + (e[0] - t[0]) * f, t[2] + (e[1] - t[2]) * f] as V2; }) as [V2, V2], [a0, c0] = q(0), [a1, c1] = q(0.72), [a2, c2] = q(1), mid = (p: V2, r1: V2): V2 => [(p[0] + r1[0]) / 2, (p[1] + r1[1]) / 2];
      K.addPolygon([a0, c0, c1, a1], 1.2, 'ground', 'bank'); K.addRamp([a1, c1, c2, a2], mid(a2, c2), mid(a1, c1), 0, 0.3, 'ground', 'bank');
      K.addPolygon([a0, ...[0, 2, 4, 6, 8, 9].map((k): V2 => { const e = ray(k); return [a[0] + (e[0] - a[0]) * 0.8, a[1] + (e[1] - a[1]) * 0.8]; })], 1.2, 'ground', 'bank');
    }
    {
      const g = kit.buf(earthKey(kit), 20, -212), brown = col('#7a664a'), green = col('#66683e'), t = new Color();
      const v = at3.map((p, i) => { const n = nor[i], l = Math.hypot(...n) || 1, m = Math.sin(p[0] * 0.42 + 1) * Math.sin(p[2] * 0.6 + p[0] * 0.15) + 0.35 * Math.sin(p[0] * 1.7 - p[2] * 1.3); t.copy(brown).lerp(green, Math.min(1, Math.max(0, 0.45 + m * 0.6)) * (foot[i] ? 1 : 0.3)).multiplyScalar(0.94 + 0.1 * Math.sin(p[0] * 3.1 + p[2] * 2.3)); return g.vert(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, foot[i], 0, t); });
      for (let i = 0; i < tris.length; i += 3) g.tri(v[tris[i]], v[tris[i + 1]], v[tris[i + 2]]);
    }
    for (let k = 0; k < 26; k++) { const t = r(), s = r(); kit.addInst(tufts, new Vector3(pts[0][0] + (B[0][0] - pts[0][0]) * t - s * 3, (1 - s) * 1.45, pts[0][1] + (B[0][1] - pts[0][1]) * t), r() * 6.28, new Vector3(1, 0.7, 1), new Color(1.3, 1.2, 0.7).multiplyScalar(0.7 + r() * 0.4)); }
  }
  for (const [x, z, size, rot, a] of [[1.5, -206.2, 5.5, 0.4, 0.4], [6.5, -207.8, 4.2, 1.7, 0.45], [12, -205.6, 6.5, 2.6, 0.36], [-3.4, -207.4, 4.4, 3.4, 0.4], [18.5, -207.6, 5.5, 0.9, 0.36], [-5.8, -204.4, 3.6, 5.1, 0.28]]) addGroundDecal('mud', x, z, size, rot, { y: 0.08, alpha: a, tint: 'rust' });
  // ---------------------------------------------------------------- dark glazed stalls along the wall's foot
  {
    const H = 3.9, D = 1.5, back = (x: number): V2 => { for (let i = 0; i + 1 < pts.length; i++) if (x <= pts[i + 1][0]) { const f = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); return [x, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; } return [x, pts[pts.length - 1][1]]; };
    const run: V2[] = [N.stalls[0], ...pts.map((p) => p[0]).filter((x) => x > N.stalls[0] && x < N.stalls[1]), N.stalls[1]].map((x) => { const b = back(x); return [b[0], b[1] + D]; });
    let bay = 0;
    run.slice(1).forEach((b, i) => {
      const a = run[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, n = Math.round(len / 1.55), at = (u: number, o = 0): V2 => [a[0] + ux * u - uz * o, a[1] + uz * u + ux * o];
      const gl = kit.buf('paint', a[0], a[1]), mt = kit.buf('metal', a[0], a[1]);
      for (let k = 0; k < n; k++, bay++) {
        const u0 = (len * k) / n, u1 = (len * (k + 1)) / n, door = bay % 5 === 3;
        gl.wallQuad(at(u0), at(u1), 0.12, H - 0.1, (bay % 9 < 2 ? C.panel2 : C.panel).clone().multiplyScalar(0.86 + 0.24 * Math.abs(Math.sin(bay * 5.3))), 0.5);
        mt.segBox(at(u0 - 0.035), at(u0 + 0.035), 0, H, 0.09, C.frame);
        if (door) { mt.segBox(at(u0), at(u1), 2.2, 2.27, 0.1, C.frame); mt.segBox(at((u0 + u1) / 2 - 0.02), at((u0 + u1) / 2 + 0.02), 0.1, 2.2, 0.1, C.frame); }
        if (bay % 12 === 1) kit.segBox('plaster', at(u0 - 0.16, 0.02), at(u0 + 0.16, 0.02), 0, H - 0.3, 0.2, C.post);
      }
      for (const y of [0.06, 2.62, H - 0.04]) mt.segBox(at(0), at(len), y - 0.05, y + 0.05, 0.1, C.frame);
      const r0 = back(a[0]), r1 = back(b[0]);
      kit.buf('metal', a[0], a[1]).flatPoly([a, b, r1, r0], H, C.cope, 1);
      K.addPolygon([a, b, r1, r0], H, 'metal', 'wall');
    });
    for (const x of N.stalls) { const b = back(x), f: V2 = [b[0], b[1] + D], east = x === N.stalls[1]; kit.buf('metal', x, b[1]).wallQuad(east ? f : b, east ? b : f, 0, H, C.frame, 1); }
  }
  // ---------------------------------------------------------------- BE's footpath: small pink pavers behind a white drain ledge
  {
    const { h, east, north, ledge } = N.walk, s0 = BE_SHELL.s0, sO = s0 - north, d1 = BE_SHELL.dN;
    const gr = kit.buf('white', bePt(s0, 0)[0], bePt(s0, 0)[1]); // (the pavers: AREAS be_walk_ne)
    gr.flatPoly([bePt(sO, -east), bePt(sO + ledge, -east), bePt(sO + ledge, d1), bePt(sO, d1)], h + 0.012, C.ledge, 0.5);
    gr.flatPoly([bePt(sO + ledge, -east), bePt(s0, -east), bePt(s0, -east + ledge), bePt(sO + ledge, -east + ledge)], h + 0.012, C.ledge, 0.5);
    gr.wallQuad(bePt(s0, -east), bePt(sO, -east), 0, h + 0.012, C.ledge, 0.5);
    gr.wallQuad(bePt(sO, -east), bePt(sO, d1), 0, h + 0.012, C.ledge, 0.5);
    gr.wallQuad(bePt(sO, d1), bePt(s0, d1), 0, h + 0.012, C.ledge, 0.5);
    for (let d = -1; d < d1 - 1; d += 3.1) kit.segBox('dark', bePt(sO - 0.005, d), bePt(sO - 0.005, d + 0.16), 0.02, h - 0.05, 0.02, C.dark); // drain mouths
    K.addPolygon([bePt(sO, -east), bePt(s0, -east), bePt(s0, d1), bePt(sO, d1)], h, 'concrete', 'be:walk');
    // concrete covers over the drain at the corner
    const c = bePt(sO + 0.62, -east + 0.72);
    kit.box('concrete', c[0], h + 0.02, c[1], 1.5, 0.06, 1.3, 0.05, C.lid); kit.box('dark', c[0], h + 0.052, c[1], 0.02, 0.006, 1.3, 0.05, C.dark);
    // red hose box on two legs
    const p = N.post; FURNITURE.push({ name: 'hosebox', x: p[0], y: h, z: p[1], yaw: Math.PI, pitch: 0, roll: 0, shadow: true }); K.addPolygon([[p[0] - 0.46, p[1] - 0.18], [p[0] + 0.46, p[1] - 0.18], [p[0] + 0.46, p[1] + 0.18], [p[0] - 0.46, p[1] + 0.18]], h + 1, 'metal', 'prop');
  }
  // ---------------------------------------------------------------- white footway on the terrace side of the link road; the drain ledge along the ramp
  {
    const f = N.footway, gr = kit.buf('white', f[0][0], f[0][1]);
    for (let i = 0; i + 1 < f.length; i++) {
      const a = f[i], b = f[i + 1], a2: V2 = [a[0] + 1.35, a[1]], b2: V2 = [b[0] + 1.35, b[1]];
      gr.flatPoly([a, b, b2, a2], 0.16, C.ledge, 0.5); gr.wallQuad(a, b, 0, 0.16, C.ledge, 0.5); gr.wallQuad(b2, a2, 0, 0.16, C.ledge, 0.5);
      if (!i) gr.wallQuad(a2, a, 0, 0.16, C.ledge, 0.5);
      if (i === f.length - 2) gr.wallQuad(b, b2, 0, 0.16, C.ledge, 0.5);
      K.addPolygon([a, b, b2, a2], 0.16, 'concrete', 'be:walk');
    }
    const [a, b] = N.drain, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, at = (u: number, o = 0): V2 => [a[0] + ux * u - uz * o, a[1] + uz * u + ux * o];
    kit.segBox('white', at(1.0), b, 0, 0.3, 0.95, C.ledge); kit.segBox('concrete', at(1.0, 0.58), at(L, 0.58), 0, 0.22, 0.24, C.foot);
    K.addSegment(a, b, 0.95, 0.3, 'concrete', 'be:walk');
    // its open end: the cover is off, a few planks lie across
    for (const o of [-0.42, 0.42]) kit.segBox('concrete', at(0, o), at(1.0, o), 0, 0.26, 0.12, C.foot);
    kit.buf('dark', a[0], a[1]).flatPoly([at(0, -0.36), at(1, -0.36), at(1, 0.36), at(0, 0.36)], 0.075, C.dark);
    for (const u of [0.08, 0.5, 0.86]) kit.segBox('wood', at(u, -0.5), at(u, 0.5), 0.26, 0.31, 0.13, C.wood);
    // yellow barricade beside it
    const [x, z] = N.barricade, m = kit.buf('metal', x, z);
    for (const o of [-0.7, 0.7]) { m.beam([x + o, 0, z], [x + o, 1.15, z], 0.05, 0.05, C.yellow); m.beam([x + o, 0.03, z - 0.3], [x + o, 0.03, z + 0.3], 0.05, 0.05, C.yellow); }
    for (const y of [0.28, 0.62, 1.12]) m.beam([x - 0.7, y, z], [x + 0.7, y, z], 0.05, 0.05, C.yellow);
    m.box(x, 0.87, z, 1.35, 0.42, 0.02, 0, C.yellow);
    K.addSegment([x - 0.7, z], [x + 0.7, z], 0.12, 1.15, 'metal', 'prop');
  }
}
