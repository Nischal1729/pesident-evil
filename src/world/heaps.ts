import * as THREE from 'three';
import type { V2 } from './layout';
import type { DetailKey, WorldKit } from './kit';
import { injectWorldLighting } from './materials';
import { rng } from './geom';

/**
 * Tipped heaps of building material: aggregate (20 mm crushed stone), sand and dug earth. Each heap is a height field made of
 * two to four cones at the angle of repose, run together, with a slumped foot that thins out into single stones on the ground.
 * All heaps of a kind share one material and one buffer per chunk; the grain comes from one generated texture.
 */

/** 1 m tile of crushed stone: R tone with dark gaps, GB normal xy, A a random number per stone (it decides where the edge breaks up). */
function stoneTexture(): THREE.DataTexture {
  const S = 512, N = 46, r = rng(5), cell = S / N, d = new Uint8Array(S * S * 4);
  const P = Array.from({ length: N * N }, () => [r(), r(), 0.62 + r() * 0.5, (r() - 0.5) * 1.1, (r() - 0.5) * 1.1, r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    let a = 9, b = 9, q = P[0], qx = 0, qy = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = P[((cy + j + N) % N) * N + ((cx + i + N) % N)], dx = cx + i + p[0] - x / cell, dy = cy + j + p[1] - y / cell;
      const e = Math.max(Math.abs(dx) * 0.75 + Math.abs(dy) * 0.55, Math.abs(dy)); // angular, not round
      if (e < a) { b = a; a = e; q = p; qx = dx; qy = dy; } else if (e < b) b = e;
    }
    const gap = Math.min(1, (b - a) * 3.2), i = (y * S + x) * 4;
    d[i] = Math.min(255, 255 * 0.72 * q[2] * (0.34 + 0.66 * gap));
    d[i + 1] = Math.max(0, Math.min(255, 127.5 + 127.5 * (q[3] * 0.6 - qx * (1 - gap) * 1.3)));
    d[i + 2] = Math.max(0, Math.min(255, 127.5 + 127.5 * (q[4] * 0.6 - qy * (1 - gap) * 1.3)));
    d[i + 3] = 255 * q[5];
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

let tex: THREE.DataTexture | null = null;
/** `size` metres per texture tile (1 = 20 mm stones), `lumps` share of coarse stones mixed in, `depth` how strongly the grain shows. */
function heapMaterial(size: number, lumps: number, depth: number): THREE.MeshStandardMaterial {
  tex ??= stoneTexture();
  // (the foot lies on roads that are drawn with a polygon offset of their own)
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -7 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uHeapTex: { value: tex }, uHeap: { value: new THREE.Vector3(1 / size, lumps, depth) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHeapP; varying float vHeapFoot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeapP = (modelMatrix * vec4(transformed, 1.0)).xyz; vHeapFoot = uv.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHeapTex; uniform vec3 uHeap; varying vec3 vHeapP; varying float vHeapFoot;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 hUv = vHeapP.xz * uHeap.x + vHeapP.yy * vec2(0.31, 0.17) * uHeap.x;
  vec4 hS = texture2D(uHeapTex, hUv), hL = texture2D(uHeapTex, vHeapP.xz * 0.37 + 0.31), hM = texture2D(uHeapTex, vHeapP.xz * 0.043);
  float hBig = step(1.0 - uHeap.y, hL.a);
  if (vHeapFoot < mix(hS.a, hL.a, 0.35) * 0.98 + 0.01) discard;
  float hTone = mix(1.0, hS.r * 1.62, uHeap.z);
  hTone = mix(hTone, hL.r * 1.55, hBig);
  diffuseColor.rgb *= hTone * (0.9 + 0.2 * hM.r);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec2 hN = mix((hS.gb - 0.5) * uHeap.z, hL.gb - 0.5, hBig) * 1.5; normal = normalize(normal + (viewMatrix * vec4(hN.x, 0.0, hN.y, 0.0)).xyz); }`);
    injectWorldLighting(sh);
  };
  m.customProgramCacheKey = () => 'heap';
  return m;
}

const smax = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

/** The kit key of the dug-earth material (uv.x of a vertex: 0 = the edge breaks up into crumbs there, 1 = whole). */
export function earthKey(kit: WorldKit): DetailKey {
  const key = 'heap_earth' as DetailKey; if (!kit.mats.has(key)) kit.mats.set(key, heapMaterial(0.42, 0.12, 0.62)); return key;
}

/** Low uneven heap of rubble, sand or earth (by its colour: greys are crushed stone), with loose stones and bricks round its foot. */
export function heap(kit: WorldKit, x: number, z: number, rad: number, h: number, c: THREE.Color, seed: number): void {
  const r = rng(seed), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl, THREE.SRGBColorSpace);
  const coarse = hsl.s < 0.1, sand = !coarse && hsl.s < 0.2, key = (coarse ? 'heap_stone' : sand ? 'heap_sand' : 'heap_earth') as DetailKey;
  if (!kit.mats.has(key)) kit.mats.set(key, coarse ? heapMaterial(1.0, 0.05, 1) : sand ? heapMaterial(0.3, 0.015, 0.5) : heapMaterial(0.42, 0.12, 0.62));
  // tipped loads: cones run together
  const n = 2 + Math.floor(r() * 2.4), dir = r() * 6.283, cones = Array.from({ length: n }, (_, i) => {
    const o = (i - (n - 1) / 2) * 0.34 + (r() - 0.5) * 0.1, s = (r() - 0.5) * 0.24, p = i === (n >> 1) ? 1 : 0.62 + r() * 0.3;
    return { x: (Math.cos(dir) * o - Math.sin(dir) * s) * rad, z: (Math.sin(dir) * o + Math.cos(dir) * s) * rad, p: p * h, R: rad * (0.46 + 0.22 * p) };
  });
  const ph = [r() * 6.283, r() * 6.283, r() * 6.283, r() * 6.283];
  const wob = (t: number): number => 1 + 0.085 * Math.sin(2 * t + ph[0]) + 0.06 * Math.sin(3 * t + ph[1]) + 0.045 * Math.sin(7 * t + ph[2]) + 0.03 * Math.sin(11 * t + ph[3]);
  const H = (px: number, pz: number): number => {
    let v = -1;
    for (const q of cones) {
      const dx = px - q.x, dz = pz - q.z, d = Math.hypot(dx, dz), t = Math.atan2(dz, dx);
      v = smax(v, q.p * (1 - (Math.sqrt(d * d + 0.012 * rad * rad) - 0.1 * rad) / (q.R * wob(t + q.x))), 0.16 * h);
    }
    const k = 0.13 * h, s = v > 3 * k ? v : k * Math.log(1 + Math.exp(v / k)); // slumped foot
    return s + (Math.sin(px * 2.3 + ph[0]) * Math.sin(pz * 2.7 + ph[1]) * 0.035 + Math.sin(px * 5.1 + ph[2]) * Math.sin(pz * 4.3 + ph[3]) * 0.02) * Math.min(1, s / (0.3 * h)) * Math.min(1, h);
  };
  const M = 44, T = [0, 0.09, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.89, 1.0, 1.12], b = kit.buf(key, x, z), id: number[][] = [], tint = new THREE.Color(), e = 0.05 * rad;
  T.forEach((t, q) => {
    id.push([]);
    for (let i = 0; i < (q ? M : 1); i++) {
      const a = (i / M) * Math.PI * 2 + q * 0.07, R = t * rad * (1 + (wob(a) - 1) * t * 1.3), px = Math.cos(a) * R, pz = Math.sin(a) * R, y = H(px, pz);
      const nx = (H(px - e, pz) - H(px + e, pz)) / (2 * e), nz = (H(px, pz - e) - H(px, pz + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
      const foot = q === T.length - 1 ? 0 : Math.min(1, y / (0.075 * h) - 0.3);
      tint.copy(c).multiplyScalar((0.86 + 0.16 * Math.min(1, y / h) + (r() - 0.5) * 0.07) * (coarse ? 1.02 : 1));
      id[q].push(b.vert(x + px, 0.012 + Math.max(0, q === T.length - 1 ? 0 : y - 0.02 * h), z + pz, nx / l, 1 / l, nz / l, Math.max(0, foot), 0, tint));
    }
  });
  for (let q = 1; q < T.length; q++) for (let i = 0; i < M; i++) {
    const m = (i + 1) % M, [A, B] = [id[q - 1], id[q]];
    if (q === 1) b.tri(A[0], B[m], B[i]); else { b.tri(A[i], B[m], B[i]); b.tri(A[i], A[m], B[m]); }
  }
  // what rolled down: angular stones, half sunk, and a few broken bricks
  const st = kit.buf('stone', x, z), stones = 9 + Math.floor(r() * 5);
  for (let k = 0; k < stones; k++) {
    const t = r() * 6.283, d = rad * (0.62 + r() * 0.62), s = 0.05 + r() * r() * 0.17, sx = x + Math.cos(t) * d, sz = z + Math.sin(t) * d, y0 = Math.max(0, H(Math.cos(t) * d, Math.sin(t) * d) - 0.02) + s * 0.25;
    rock(st, sx, y0, sz, s, r, tint.copy(c).lerp(new THREE.Color('#8d8a84'), coarse ? 0.3 : 0.45).multiplyScalar(0.8 + r() * 0.35));
  }
  for (let k = 0; k < 3; k++) if (r() < 0.75) {
    const t = r() * 6.283, d = rad * (0.95 + r() * 0.3), l = r() < 0.5 ? 0.22 : 0.12;
brick(st, x + Math.cos(t) * d, z + Math.sin(t) * d, l, r, new THREE.Color('#8a4a34').multiplyScalar(0.8 + r() * 0.35));
  }
  // one cannot walk through a tonne of stone: the part higher than the knee is solid
  if (h > 0.55) {
    const pts: V2[] = [];
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; let d = rad * 1.1; while (d > 0.2 && H(Math.cos(a) * d, Math.sin(a) * d) < 0.42) d -= 0.08; pts.push([x + Math.cos(a) * d, z + Math.sin(a) * d]); }
    kit.collision.addPolygon(pts, h * 0.72, 'ground', 'prop');
  }
}

/** Brick `l` long lying on the ground, one end broken off slantwise, its corners knocked. */
function brick(b: ReturnType<WorldKit['buf']>, x: number, z: number, l: number, r: () => number, c: THREE.Color): void {
  const yaw = r() * 3, cs = Math.cos(yaw), sn = Math.sin(yaw), e = () => (r() - 0.5) * 0.012, cut = (r() - 0.5) * 0.06;
  const P = [0, 1].flatMap((k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = (i * l) / 2 + e() + (i > 0 ? j * cut - k * (0.01 + r() * 0.03) : 0), w = j * 0.0525 + e(), y = -0.01 + k * (0.082 + e() * 0.5); return new THREE.Vector3(x + u * cs + w * sn, y, z - u * sn + w * cs); }));
  for (const [p, q, s, t] of [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) for (const f of [[p, q, s], [p, s, t]]) {
    const [A, B, C] = f.map((i) => P[i]), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), v = [A, B, C].map((o) => b.vert(o.x, o.y, o.z, n.x, n.y, n.z, o.x * 2, o.z * 2, c)); b.tri(v[0], v[1], v[2]);
  }
}

/** Broken stone: an irregular octahedron with cut corners, flat shaded (20 triangles). */
function rock(b: ReturnType<WorldKit['buf']>, x: number, y: number, z: number, s: number, r: () => number, c: THREE.Color): void {
  const g = new THREE.IcosahedronGeometry(1, 0).getAttribute('position'), seen = new Map<string, THREE.Vector3>(), yaw = r() * 3, sq = 0.55 + r() * 0.35, w = 0.7 + r() * 0.6;
  const P = Array.from({ length: g.count }, (_, i) => {
    const k = `${g.getX(i).toFixed(2)},${g.getY(i).toFixed(2)},${g.getZ(i).toFixed(2)}`;
    if (!seen.has(k)) { const f = s * (0.72 + r() * 0.5), px = g.getX(i) * f * w, pz = g.getZ(i) * f; seen.set(k, new THREE.Vector3(x + px * Math.cos(yaw) + pz * Math.sin(yaw), y + g.getY(i) * f * sq, z - px * Math.sin(yaw) + pz * Math.cos(yaw))); }
    return seen.get(k)!;
  });
  for (let i = 0; i < P.length; i += 3) {
    const [p, q, t] = [P[i], P[i + 1], P[i + 2]], nn = q.clone().sub(p).cross(t.clone().sub(p)).normalize();
    const v = [p, q, t].map((o) => b.vert(o.x, o.y, o.z, nn.x, nn.y, nn.z, o.x * 2, o.z * 2, c));
    b.tri(v[0], v[1], v[2]);
  }
}
