import * as THREE from 'three';
import type { V2 } from '../layout';
import { surfUniforms } from './common';

/**
 * Campus-wide surface map (common.ts uSfSite), rasterised once at load:
 *   R dirt that collects along kerbs, walls and building feet      G leaf litter under tree crowns
 *   B lawns, blurred (0.5 on the edge)                             A roofed-over ground (no litter, no rain stains)
 */
const TEXEL = 0.35;

export interface SiteInput {
  bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  /** Lines that hold dirt: polylines with a half-width (m) and a strength 0..1. */
  edges: { pts: V2[]; closed?: boolean; half: number; k: number }[];
  lawns: V2[][];
  roofs: V2[][];
  trees: { x: number; z: number; r: number; k: number }[];
  /** Paths cut out of the lawns, and the ground height (for the instanced ground cover). */
  paths: { pts: V2[]; width: number }[];
  height: (x: number, z: number) => number;
}

type F32 = Float32Array<ArrayBuffer>;
function blur(src: F32, w: number, h: number, r: number, passes = 2): F32 {
  let a = src, b = new Float32Array(w * h);
  const n = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      const o = y * w;
      for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { b[o + x] = s / n; s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
    }
    [a, b] = [b, a === src ? new Float32Array(w * h) : a];
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += a[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { b[y * w + x] = s / n; s += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x]; }
    }
    [a, b] = [b, a];
  }
  return a;
}

export function bakeSiteMap(o: SiteInput): void {
  const B = o.bounds, w = Math.ceil((B.maxX - B.minX) / TEXEL), h = Math.ceil((B.maxZ - B.minZ) / TEXEL);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const px = (x: number) => (x - B.minX) / TEXEL, pz = (z: number) => (z - B.minZ) / TEXEL;
  const path = (pts: V2[], closed: boolean) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
    if (closed) g.closePath();
  };
  const grab = (ch: number): F32 => {
    const d = g.getImageData(0, 0, w, h).data, f = new Float32Array(w * h);
    for (let i = 0; i < f.length; i++) f[i] = d[i * 4 + ch] / 255;
    return f;
  };
  const clear = () => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); };
  clear();
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const e of o.edges) {
    const v = Math.round(255 * e.k);
    g.strokeStyle = `rgb(${v},0,0)`; g.lineWidth = (2 * e.half) / TEXEL;
    path(e.pts, !!e.closed); g.stroke();
  }
  const dirt = blur(grab(0), w, h, 2);
  clear();
  g.fillStyle = '#fff';
  for (const p of o.lawns) { path(p, true); g.fill(); }
  const lawn = blur(grab(0), w, h, 1);
  clear();
  g.fillStyle = '#fff';
  for (const p of o.roofs) { path(p, true); g.fill(); }
  const roof = grab(0);
  clear();
  g.fillStyle = '#fff';
  for (const p of o.lawns) { path(p, true); g.fill(); }
  g.strokeStyle = '#000';
  for (const p of o.paths) { g.lineWidth = Math.max(1, (p.width - 0.55) / TEXEL); path(p.pts, false); g.stroke(); }
  const cover = blur(grab(0), w, h, 1, 1);
  const lit = new Float32Array(w * h);
  for (const t of o.trees) {
    const r = t.r * 1.25;
    const x0 = Math.max(0, Math.floor(px(t.x - r))), x1 = Math.min(w - 1, Math.ceil(px(t.x + r)));
    const y0 = Math.max(0, Math.floor(pz(t.z - r))), y1 = Math.min(h - 1, Math.ceil(pz(t.z + r)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) * TEXEL + B.minX - t.x, dz = (y + 0.5) * TEXEL + B.minZ - t.z;
      const d = Math.hypot(dx, dz) / r;
      if (d < 1) { const f = 1 - d * d, i = y * w + x; lit[i] = 1 - (1 - lit[i]) * (1 - t.k * f * f); }
    }
  }
  const out = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    out[i * 4] = Math.min(255, dirt[i] * 255);
    out[i * 4 + 1] = Math.min(255, lit[i] * (1 - roof[i]) * 255);
    out[i * 4 + 2] = Math.min(255, lawn[i] * 255);
    out[i * 4 + 3] = roof[i] * 255;
  }
  // vertex-shader map: lawn cover, ground height, weeds along walls and kerbs, roofed
  const pl = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    pl[i * 4] = cover[i] * 255;
    pl[i * 4 + 1] = Math.min(255, (o.height(B.minX + (x + 0.5) * TEXEL, B.minZ + (y + 0.5) * TEXEL) / 3.4) * 255 + 0.5);
    pl[i * 4 + 2] = Math.min(255, dirt[i] * 255);
    pl[i * 4 + 3] = roof[i] * 255;
  }
  const pt = new THREE.DataTexture(pl, w, h, THREE.RGBAFormat);
  pt.magFilter = pt.minFilter = THREE.LinearFilter; pt.needsUpdate = true;
  surfUniforms.uSfPlace.value.dispose();
  surfUniforms.uSfPlace.value = pt;
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  surfUniforms.uSfSite.value.dispose();
  surfUniforms.uSfSite.value = t;
  surfUniforms.uSfSiteB.value.set(B.minX, B.minZ, 1 / (w * TEXEL), 1 / (h * TEXEL));
}
