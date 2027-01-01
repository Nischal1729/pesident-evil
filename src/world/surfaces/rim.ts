import * as THREE from 'three';
import { getMaterialDetail } from '../materials';

/**
 * Rounded edges without triangles. Every box and beam that GeoBuffer writes carries where its edges are (attribute aRim), and
 * the shader lays a small arris along each free edge: the normal turns towards the neighbouring face, so the edge catches the
 * light as a real one does, and the paint or the veneer is a little worn there. Narrower than a pixel it fades to its share
 * of the pixel, so nothing glitters from afar.
 *
 * An edge is free when nothing continues behind it: where two boxes of one wall meet, where a leg stands in the floor slab
 * of the same material or a rail runs into its post, there is none (settleRims looks each edge up among the boxes of the buffer).
 *
 * aRim = (metres below the top edge as in detail.ts, width in 0.1 mm x 16 + four bits for the free edges, place on the face
 * from its middle along its two axes in metres), half floats: 8 bytes per vertex.
 */
export interface Solid { v0: number; n: number; c: number[]; ax: number[]; h: number[]; soft: boolean }

const CELL = 1, BIG = 300;
const key = (x: number, y: number, z: number): number => ((Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512) * 64 + Math.floor(y / CELL) + 8;

export function settleRims(pos: number[], nrm: number[], ft: number[], solids: Solid[]): THREE.BufferAttribute {
  const nv = pos.length / 3, out = new Uint16Array(nv * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < nv; i++) out[i * 4] = half(ft[i]);
  if (getMaterialDetail() === 0) return new THREE.Float16BufferAttribute(out, 4);
  const grid = new Map<number, number[]>(), big: number[] = [];
  solids.forEach((s, i) => {
    const r = [0, 1, 2].map((k) => Math.abs(s.ax[k]) * s.h[0] + Math.abs(s.ax[3 + k]) * s.h[1] + Math.abs(s.ax[6 + k]) * s.h[2] + 0.002);
    const lo = r.map((q, k) => Math.floor((s.c[k] - q) / CELL)), hi = r.map((q, k) => Math.floor((s.c[k] + q) / CELL));
    if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > BIG) { big.push(i); return; }
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
      const k = key((x + 0.5) * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL), l = grid.get(k);
      if (l) l.push(i); else grid.set(k, [i]);
    }
  });
  const within = (s: Solid, x: number, y: number, z: number): boolean => {
    const dx = x - s.c[0], dy = y - s.c[1], dz = z - s.c[2], a = s.ax, h = s.h;
    return Math.abs(dx * a[0] + dy * a[1] + dz * a[2]) < h[0] && Math.abs(dx * a[3] + dy * a[4] + dz * a[5]) < h[1] && Math.abs(dx * a[6] + dy * a[7] + dz * a[8]) < h[2];
  };
  const filled = (self: number, x: number, y: number, z: number): boolean => {
    for (const i of big) if (i !== self && within(solids[i], x, y, z)) return true;
    const l = grid.get(key(x, y, z));
    if (l) for (const i of l) if (i !== self && within(solids[i], x, y, z)) return true;
    return false;
  };
  solids.forEach((s, self) => {
    if (s.soft) return; // has real chamfers
    const a = s.ax, h = s.h, wide = Math.min(80, Math.max(12, Math.round(Math.min(h[0], h[1], h[2]) * 2 * 1200)));
    const codes = new Map<number, number>();
    for (let v = s.v0; v < s.v0 + s.n; v++) {
      const o = v * 3, nx = nrm[o], ny = nrm[o + 1], nz = nrm[o + 2];
      const d = [nx * a[0] + ny * a[1] + nz * a[2], nx * a[3] + ny * a[4] + nz * a[5], nx * a[6] + ny * a[7] + nz * a[8]];
      const f = Math.abs(d[0]) > 0.7 ? 0 : Math.abs(d[1]) > 0.7 ? 1 : 2, sg = d[f] > 0 ? 1 : -1, p = f === 0 ? 1 : 0, q = f === 2 ? 1 : 2, id = f * 2 + (sg > 0 ? 1 : 0);
      let code = codes.get(id);
      if (code === undefined) {
        const dep = sg * (h[f] - Math.min(0.005, h[f] * 0.5));
        let bits = 0;
        for (let e = 0; e < 4; e++) {
          const along = e < 2 ? q : p, across = e < 2 ? p : q, w = (e & 1 ? -1 : 1) * (h[across] + 0.01), long = h[along] > 0.75;
          let hit = 0;
          for (const t of long ? [-0.7, 0, 0.7] : [0]) {
            const u = t * h[along];
            if (filled(self, s.c[0] + a[f * 3] * dep + a[across * 3] * w + a[along * 3] * u, s.c[1] + a[f * 3 + 1] * dep + a[across * 3 + 1] * w + a[along * 3 + 1] * u, s.c[2] + a[f * 3 + 2] * dep + a[across * 3 + 2] * w + a[along * 3 + 2] * u)) hit++;
          }
          if (hit < (long ? 2 : 1)) bits |= 1 << e;
        }
        codes.set(id, (code = wide * 16 + bits));
      }
      const x = pos[o] - s.c[0], y = pos[o + 1] - s.c[1], z = pos[o + 2] - s.c[2];
      out[v * 4 + 1] = half(code);
      out[v * 4 + 2] = half(x * a[p * 3] + y * a[p * 3 + 1] + z * a[p * 3 + 2]);
      out[v * 4 + 3] = half(x * a[q * 3] + y * a[q * 3 + 1] + z * a[q * 3 + 2]);
    }
  });
  return new THREE.Float16BufferAttribute(out, 4);
}

export const RIM_VERT_PARS = /* glsl */ `
attribute vec4 aRim; varying vec4 vRim, vRimB;`;
export const RIM_VERT = /* glsl */ `
{ float rq = floor(aRim.y / 16.0 + 0.001), rf = aRim.y - 16.0 * rq;
  vRimB = rq * 1e-4 * step(0.5, mod(floor(vec4(rf, rf * 0.5, rf * 0.25, rf * 0.125) + 0.01), 2.0));
  vRim = vec4(aRim.zw, abs(aRim.zw)); }`;
export const RIM_FRAG_PARS = /* glsl */ `
varying vec4 vRim, vRimB; vec2 rimK = vec2(0.0), rimS, rimX, rimY;`;
/**
 * After the albedo is known: how far over the edge this pixel is, and the wear (rimWear = 0 … 1, how rough the material is
 * used). Hardly any pixel of a floor or a wall is near an edge, and only those do the work. `wide` (at most 1.6) and `wear` are worked out
 * inside the branch: textures there by textureLod(…, rimL), rimL = the level for about two tiles of 256 texels per metre.
 */
export const RIM_COLOR = (wide: string, wear: string): string => /* glsl */ `
{ rimX = dFdx(vRim.xy); rimY = dFdy(vRim.xy); rimS = vec2(vRim.x > 0.0 ? 1.0 : -1.0, vRim.y > 0.0 ? 1.0 : -1.0);
  vec2 rb = vec2(rimS.x > 0.0 ? vRimB.x : vRimB.y, rimS.y > 0.0 ? vRimB.z : vRimB.w), rw = max(abs(rimX) + abs(rimY), 1e-6), rg = vRim.zw - abs(vRim.xy);
  if (any(lessThan(rg, max(rb * 1.6, rw) * step(1e-5, rb)))) {
    float rimL = max(log2(max(rw.x, rw.y) * 512.0), 0.0); rb *= (${wide});
    rimK = clamp(1.0 - rg / max(rb, rw), 0.0, 1.0) * min(vec2(1.0), rb / rw) * step(1e-5, rb);
    float rl = dot(diffuseColor.rgb, vec3(0.3333)), rk = max(rimK.x, rimK.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 1.8 + 0.015, diffuseColor.rgb * 0.8, smoothstep(0.06, 0.4, rl)), rk * (${wear}));
  } }`;
export const RIM_NORMAL = /* glsl */ `
{ // (the derivatives are taken for every pixel: inside a branch they are undefined along its border)
  vec3 ra = dFdx(-vViewPosition), rc = dFdy(-vViewPosition);
  if (rimK.x + rimK.y > 0.0) {
    float det = rimX.x * rimY.y - rimX.y * rimY.x;
    det = abs(det) > 1e-12 ? 1.0 / det : 0.0;
    normal = normalize(normal + (ra * rimY.y - rc * rimX.y) * det * rimS.x * rimK.x + (rc * rimX.x - ra * rimY.x) * det * rimS.y * rimK.y);
  }
}`;

/** The same for materials that are not built by detail.ts: call it in onBeforeCompile before the world lighting. */
export function injectRim(shader: THREE.WebGLProgramParametersWithUniforms, wide = '1.0', wear = '0.35'): void {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${RIM_VERT_PARS}`).replace('#include <uv_vertex>', `#include <uv_vertex>${RIM_VERT}`);
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${RIM_FRAG_PARS}`)
    .replace('#include <color_fragment>', `#include <color_fragment>${RIM_COLOR(wide, wear)}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${RIM_NORMAL}`);
}
