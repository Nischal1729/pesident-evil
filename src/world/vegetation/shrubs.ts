import * as THREE from 'three';
import { rng } from '../geom';
import { CELL, cellUV, foliageTextures } from './atlas';
import { getMaterialDetail } from '../materials';
import { patchVegetation } from './shaders';

/**
 * Shrubs and ground cover built from the shared leaf atlas (one texture for all vegetation):
 *   fountainGrassGeometry  Pennisetum mound: arching blade strips + pale plumes
 *   frondShrubGeometry     cycad / fern / dracaena clump of arching fronds
 *   leafyShrubGeometry     rounded leafy shrub (murraya / ixora style)
 *   hedgeCardGeometry      one leaf-cluster card used to fluff hedge boxes
 * All geometries carry the `wind` attribute used by patchVegetation.
 */

class G {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; col: number[] = []; wnd: number[] = []; idx: number[] = [];
  /** Colour factor of the vertices added next. */
  dye: [number, number, number] = [1, 1, 1];
  v(p: THREE.Vector3, n: THREE.Vector3, u: number, w: number, c: number, fl: number, ph: number): number {
    if (c < 1) c = 0.94 * c ** 1.7; // little light reaches the heart of a plant
    this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.uv.push(u, w); this.col.push(c * this.dye[0], c * this.dye[1], c * this.dye[2]); this.wnd.push(0, 0, fl, ph);
    return this.pos.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number): void { this.idx.push(a, b, c, a, c, d); }
  geometry(swayH: number): THREE.BufferGeometry {
    for (let i = 0; i < this.pos.length / 3; i++) this.wnd[i * 4] = Math.min(1, Math.max(0, this.pos[i * 3 + 1]) / swayH) * 0.25;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('wind', new THREE.Float32BufferAttribute(this.wnd, 4));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

const UP = new THREE.Vector3(0, 1, 0);

/** An arching card strip from `base` along azimuth `az`: starts at elevation `elev` from vertical and droops. */
function arch(g: G, cell: number, base: THREE.Vector3, az: number, elev: number, L: number, W: number, droop: number, segs: number, ph: number, ao0 = 0.5, twist = 0): void {
  const [u0, v0, u1, v1] = cellUV(cell);
  const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  side.applyAxisAngle(dir, twist);
  let prev = -1;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const hx = L * Math.sin(elev) * t * (1 + 0.35 * t);
    const hy = L * (Math.cos(elev) * t - droop * t * t);
    const p = base.clone().addScaledVector(dir, hx).addScaledVector(UP, hy);
    const tan = dir.clone().multiplyScalar(Math.sin(elev) * (1 + 0.7 * t)).addScaledVector(UP, Math.cos(elev) - 2 * droop * t).normalize();
    const n = new THREE.Vector3().crossVectors(side, tan).normalize();
    if (n.y < 0) n.negate();
    n.lerp(UP, 0.45).normalize();
    const w = W * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)));
    const c = ao0 + (1 - ao0) * t;
    const v = v0 + (v1 - v0) * t;
    const a = g.v(p.clone().addScaledVector(side, -w / 2), n, u0, v, c, t, ph);
    g.v(p.clone().addScaledVector(side, w / 2), n, u1, v, c, t, ph);
    if (prev >= 0) g.quad(prev, prev + 1, a + 1, a);
    prev = a;
  }
}

/**
 * Fountain grass (Pennisetum setaceum) mound, unit height ≈ 1 m, radius ≈ 0.55 m: arching blades and, with `plumes`, a haze of
 * thin pale plumes on straight stems well above them (2026 tour 0:34–0:45: the beds along the entry road).
 */
export function fountainGrassGeometry(plumes = true): THREE.BufferGeometry {
  const g = new G();
  const r = rng(515);
  const n = plumes ? 7 : 10;
  for (let i = 0; i < n; i++) {
    const az = (i / n) * Math.PI * 2 + r() * 0.4;
    const base = new THREE.Vector3(Math.cos(az) * 0.06, 0, Math.sin(az) * 0.06);
    arch(g, CELL.fountainGrass, base, az, 0.16 + r() * 0.42, 1.0 + r() * 0.3, 0.62 + r() * 0.2, 0.22 + r() * 0.12, plumes ? 2 : 3, r(), 0.45);
  }
  if (plumes) plumeHeads(g, r, 17, 0.05, 0.86);
  return g.geometry(1.1);
}

/** `n` thin pale plumes on straight stems, spread over the mound; `footR` = radius they rise from, `h` = height of the neck. */
function plumeHeads(g: G, r: () => number, n: number, footR: number, h: number): void {
  // one flower head of the plume cell (atlas pixels, from its foot to its tip; tools/trees/plumes.py stalk 3) laid along a narrow card
  const [cu, cv, cu1] = cellUV(CELL.plume), S = (cu1 - cu) / 512, px = (x: number, y: number): [number, number] => [cu + x * S, cv + (512 - y) * S];
  // (foot, bend, tip: centre and half width across the head) and one solid spot for the stems
  const HEAD = [[315, 176, 8, 2], [334, 100, 14, 4], [357, 30, 6, 2]], stemUV = px(334, 102);
  g.dye = [1.42, 1.72, 2.2]; // the leaf shader's sky and through-light are yellow-green; plumes are pale straw to rose
  for (let k = 0; k < n; k++) {
    const az = k * 2.4 + r() * 0.6, el = 0.06 + 0.42 * Math.sqrt(k / n) + r() * 0.08, H = h + r() * 0.28, ph = r();
    const d = new THREE.Vector3(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az)), f = az + 1.57 + r(), side = new THREE.Vector3(Math.cos(f), 0, Math.sin(f));
    const foot = new THREE.Vector3(Math.cos(az) * footR, 0.25, Math.sin(az) * footR), neck = foot.clone().addScaledVector(d, H - 0.25), tip = neck.clone().addScaledVector(d, 0.2).add(new THREE.Vector3(Math.cos(az) * 0.07, -0.03, Math.sin(az) * 0.07));
    const nn = new THREE.Vector3(Math.cos(az) * 0.3, 1, Math.sin(az) * 0.3).normalize();
    const v = (p: THREE.Vector3, s: number, w: number, uv: [number, number], c: number, fl: number) => g.v(p.clone().addScaledVector(side, s * w), nn, uv[0], uv[1], c, fl, ph);
    const a0 = v(foot, -1, 0.0045, stemUV, 0.62, 0.2), a1 = v(foot, 1, 0.0045, stemUV, 0.62, 0.2), b1 = v(neck, 1, 0.0035, stemUV, 0.8, 0.8), b0 = v(neck, -1, 0.0035, stemUV, 0.8, 0.8);
    g.quad(a0, a1, b1, b0);
    let prev = -1;
    HEAD.forEach(([x, y, hx, hy], i) => {
      const p = i === 0 ? neck : i === 2 ? tip : neck.clone().lerp(tip, 0.5).addScaledVector(d, 0.012), w = [0.008, 0.0135, 0.006][i], c = 1.25 + i * 0.06;
      const l = v(p, -1, w, px(x - hx, y - hy), c, 0.8 + i * 0.1), m = v(p, 1, w, px(x + hx, y + hy), c, 0.8 + i * 0.1);
      if (prev >= 0) g.quad(prev, prev + 1, m, l);
      prev = l;
    });
  }
  g.dye = [1, 1, 1];
}

/**
 * Round mound of fine upright grass (March 2026 walk 0:40–0:46, the separate mounds behind the entry road's kerb): single thin
 * blades arching out of a wide foot, dark at the base and straw at the tips, a few pale plumes above. Height ≈ 0.95 m, radius ≈ 0.55 m.
 */
export function grassMoundGeometry(): THREE.BufferGeometry {
  const g = new G(), r = rng(929), [cu, cv, cu1] = cellUV(CELL.fountainGrass), S = (cu1 - cu) / 512, u = cu + 262 * S, v = cv + 40 * S; // one solid spot of the blade cell
  for (let i = 0; i < 250; i++) {
    const az = i * 2.39996 + r() * 0.5, k = Math.sqrt((i + 0.5) / 250), R = 0.24 * k, lean = 0.03 + 0.46 * k * k + r() * 0.13, L = (1.0 - 0.18 * k) * (0.78 + r() * 0.34), ph = r(), droop = 0.1 + 0.3 * k * r();
    const d = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), f = az + Math.PI / 2 + (r() - 0.5) * 1.8, side = new THREE.Vector3(Math.cos(f), 0, Math.sin(f)), w = 0.0065 + r() * 0.004, dry = r() < 0.16 ? 1 : r() * 0.35;
    const at = (t: number) => d.clone().multiplyScalar(R + L * Math.sin(lean) * t * (1 + 0.4 * t)).addScaledVector(UP, L * (Math.cos(lean) * t - droop * t * t));
    const row = (t: number, half: number, c: number, str: number) => { // str = how straw-coloured
      g.dye = [1 + str * 1.1, 1 + str * 0.45, 1 + str * 0.7];
      const n = d.clone().multiplyScalar(0.25 + 0.75 * k * t).addScaledVector(UP, 0.75).normalize(), q = at(t), a = g.v(q.clone().addScaledVector(side, -half), n, u, v, c, t, ph);
      return half ? (g.v(q.addScaledVector(side, half), n, u, v, c, t, ph), a) : a;
    };
    const a = row(0, w * 0.8, 0.22, 0), b = row(0.5, w, 0.8, dry * 0.4), c = row(1, 0, 1.15, 0.35 + dry * 0.65);
    g.quad(a, a + 1, b + 1, b); g.idx.push(b, b + 1, c);
  }
  g.dye = [1, 1, 1];
  plumeHeads(g, r, 9, 0.12, 0.8);
  return g.geometry(1.1);
}

/** Cycad / fern / dracaena clump: arching fronds, unit height ≈ 0.8 m. */
export function frondShrubGeometry(): THREE.BufferGeometry {
  const g = new G();
  const r = rng(616);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const az = (i / n) * Math.PI * 2 + r() * 0.5;
    arch(g, CELL.fern, new THREE.Vector3(Math.cos(az) * 0.04, 0.02, Math.sin(az) * 0.04), az, 0.45 + r() * 0.55, 0.7 + r() * 0.25, 0.42 + r() * 0.1, 0.25 + r() * 0.15, 3, r(), 0.4, (r() - 0.5) * 0.6);
  }
  arch(g, CELL.fern, new THREE.Vector3(0, 0.02, 0), r() * 6.28, 0.1, 0.75, 0.4, 0.1, 2, r(), 0.5);
  return g.geometry(0.8);
}

/** Heliconia / ginger clump: four leaning stems with long pointed leaves, height ≈ 1 m, radius ≈ 0.3 m. Solid leaves, no atlas. */
export function heliconiaGeometry(): THREE.BufferGeometry {
  const g = new G(), r = rng(929);
  const leaf = (base: THREE.Vector3, az: number, elev: number, L: number, W: number, ph: number) => {
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const at = (t: number) => base.clone().addScaledVector(dir, L * Math.sin(elev) * t).addScaledVector(UP, L * (Math.cos(elev) * t - 0.42 * t * t));
    let prev = -1;
    for (const [t, w] of [[0.05, 0.12], [0.5, 1], [1, 0.02]]) {
      const p = at(t), c = 0.62 + 0.5 * t, n = dir.clone().multiplyScalar(-0.35).addScaledVector(UP, 0.85).normalize();
      const a = g.v(p.clone().addScaledVector(side, (-w * W) / 2), n, 0, t, c * 0.85, t, ph);
      g.v(p.clone().addScaledVector(side, (w * W) / 2), n, 1, t, c, t, ph);
      if (prev >= 0) g.quad(prev, prev + 1, a + 1, a);
      prev = a;
    }
  };
  for (let i = 0; i < 4; i++) {
    const az = (i / 4) * 6.28 + r(), R = 0.06 + r() * 0.14, H = 0.62 + r() * 0.3, lean = 0.05 + r() * 0.12, ph = r();
    const foot = new THREE.Vector3(Math.cos(az) * R, 0, Math.sin(az) * R), top = foot.clone().add(new THREE.Vector3(Math.cos(az) * lean, H, Math.sin(az) * lean));
    const sd = new THREE.Vector3(-Math.sin(az), 0, Math.cos(az)).multiplyScalar(0.011), n = new THREE.Vector3(Math.cos(az), 0.3, Math.sin(az)).normalize();
    const a = g.v(foot.clone().sub(sd), n, 0, 0, 0.45, 0, ph); g.v(foot.clone().add(sd), n, 1, 0, 0.45, 0, ph); g.v(top.clone().add(sd), n, 1, 1, 0.8, 0.4, ph); g.v(top.clone().sub(sd), n, 0, 1, 0.8, 0.4, ph);
    g.quad(a, a + 1, a + 2, a + 3);
    for (let k = 0; k < 5; k++) { const f = 0.4 + (0.6 * k) / 4; leaf(foot.clone().lerp(top, f), az + k * 2.6 + r() * 0.8, k === 4 ? 0.3 : 0.6 + r() * 0.5, 0.42 + r() * 0.2, 0.07 + r() * 0.03, ph); }
  }
  return g.geometry(1);
}

/** Big-leaved clump (dumb cane, philodendron, peace lily): eleven oval leaves folded along a pale midrib round one stem, height ≈ 0.8 m, radius ≈ 0.5 m. Solid leaves, no atlas. */
export function broadleafGeometry(): THREE.BufferGeometry {
  const g = new G(), r = rng(1301), PROFILE = [[0, 0.08], [0.18, 0.72], [0.42, 1], [0.7, 0.74], [1, 0.02]];
  for (let i = 0; i < 11; i++) {
    const az = i * 2.4 + r() * 0.5, f = i / 10, elev = 1.35 - f * 0.95 + (r() - 0.5) * 0.25, L = 0.36 + r() * 0.12 - f * 0.05, W = 0.056 + r() * 0.014, ph = r();
    const dir = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), side = new THREE.Vector3(-dir.z, 0, dir.x), foot = new THREE.Vector3(dir.x * 0.02, 0.08 + f * 0.36, dir.z * 0.02);
    const at = (t: number) => foot.clone().addScaledVector(dir, (0.12 + L * t) * Math.sin(elev)).addScaledVector(UP, (0.12 + L * t) * Math.cos(elev) + 0.07 * Math.sin(t * 2.2) - 0.2 * t * t);
    let prev: number[] | null = null;
    for (const [t, w] of PROFILE) {
      const p = at(t), n = UP.clone().multiplyScalar(0.85).addScaledVector(dir, -0.2 + 0.5 * t), c = 0.6 + 0.35 * f + 0.15 * t;
      const e = (k: number) => g.v(p.clone().addScaledVector(side, k * w * W).addScaledVector(UP, w * W * 0.4), n.clone().addScaledVector(side, -k * 0.42).normalize(), 0.5 + k * 0.5 * w, t, c, t, ph);
      const row = [e(-1), g.v(p, n.clone().normalize(), 0.5, t, c, t, ph), e(1)];
      if (prev) { g.quad(prev[0], prev[1], row[1], row[0]); g.quad(prev[1], prev[2], row[2], row[1]); }
      prev = row;
    }
  }
  return g.geometry(1);
}

/** Rounded leafy shrub: overlapping cluster cards on a dome, unit radius ≈ 0.5 m, height ≈ 0.7 m. */
export function leafyShrubGeometry(): THREE.BufferGeometry {
  const g = new G();
  const r = rng(717);
  const [u0, v0, u1, v1] = cellUV(CELL.hedge);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const az = r() * Math.PI * 2, el = Math.acos(0.15 + r() * 0.85);
    const nrm = new THREE.Vector3(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az));
    const c = nrm.clone().multiply(new THREE.Vector3(0.42, 0.45, 0.42)).add(new THREE.Vector3(0, 0.3, 0));
    const side = new THREE.Vector3().crossVectors(nrm, new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()).normalize();
    const fwd = new THREE.Vector3().crossVectors(nrm, side).normalize();
    const s = 0.34 + r() * 0.12;
    const ao = 0.6 + 0.4 * (c.y / 0.75);
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => g.v(c.clone().addScaledVector(side, a * s).addScaledVector(fwd, b * s), nrm.clone().lerp(UP, 0.3).normalize(), a < 0 ? u0 : u1, b < 0 ? v0 : v1, ao, 0.6, r()));
    g.quad(ids[0], ids[1], ids[2], ids[3]);
  }
  return g.geometry(0.8);
}

/** Unit leaf-cluster card in the XY plane facing +Z (for hedge fluff). */
export function hedgeCardGeometry(): THREE.BufferGeometry {
  const g = new G();
  const [u0, v0, u1, v1] = cellUV(CELL.hedge);
  const n = new THREE.Vector3(0, 0.35, 1).normalize();
  const ids = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([a, b]) => g.v(new THREE.Vector3(a, b, 0), n, a < 0 ? u0 : u1, b < 0 ? v0 : v1, b < 0 ? 0.75 : 1, 0.35, 0));
  g.quad(ids[0], ids[1], ids[2], ids[3]);
  return g.geometry(1e6);
}

/** Veins of one big leaf (u across, v from foot to tip): pale midrib, side veins running up and out, dark uneven blade. */
function leafVeins(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'), r = rng(88); cv.width = 128; cv.height = 256;
  const g = cv.getContext('2d')!; g.fillStyle = '#c4c8bc'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 70; i++) { g.fillStyle = r() < 0.5 ? 'rgba(96,110,84,0.16)' : 'rgba(236,240,214,0.14)'; g.beginPath(); g.ellipse(r() * 128, r() * 256, 4 + r() * 14, 8 + r() * 26, 0, 0, 6.3); g.fill(); }
  for (let y = 270; y > -10; y -= 17) for (const e of [-1, 1]) {
    g.strokeStyle = 'rgba(74,88,62,0.34)'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, y + 4); g.quadraticCurveTo(64 + e * 34, y - 10, 64 + e * 66, y - 40); g.stroke();
    g.strokeStyle = 'rgba(246,250,226,0.42)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + e * 34, y - 14, 64 + e * 66, y - 44); g.stroke();
  }
  g.fillStyle = '#ffffff'; g.fillRect(61, 0, 6, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const mats = new Map<string, THREE.MeshStandardMaterial>();

/** Shared alpha-tested foliage material (leaf atlas, wind, translucency). */
export function foliageMaterial(key: 'grass' | 'shrub' | 'hedge' | 'maroon' | 'broad'): THREE.MeshStandardMaterial {
  let m = mats.get(key);
  if (m) return m;
  if (key === 'broad') { // solid leaves (heliconia): colour from the instance
    m = new THREE.MeshStandardMaterial({ map: leafVeins(), side: THREE.DoubleSide, vertexColors: true, roughness: 0.52, metalness: 0 });
    patchVegetation(m, { wind: true, leaf: true, trans: 0.4 });
    mats.set(key, m);
    return m;
  }
  const tex = foliageTextures();
  m = new THREE.MeshStandardMaterial({ map: tex.leaves, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: key === 'grass' ? 0.88 : 0.66, metalness: 0, normalMap: key !== 'grass' && getMaterialDetail() > 0 ? tex.leavesN : null });
  patchVegetation(m, { wind: true, leaf: true, trans: key === 'grass' ? 0.35 : 0.25 });
  if (key === 'maroon') { // red-leaved plants: only the light and dark of the green leaves, the colour comes from the instance
    const compile = m.onBeforeCompile, cacheKey = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) { compile.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('  diffuseColor *= sampledDiffuseColor;', '  sampledDiffuseColor.rgb = vec3( dot( sampledDiffuseColor.rgb, vec3( 0.4, 0.5, 0.1 ) ) );\n  diffuseColor *= sampledDiffuseColor;'); };
    m.customProgramCacheKey = function () { return `${cacheKey.call(this)}|maroon`; };
  }
  m.visible = tex.leavesLoaded;
  const mm = m;
  tex.ready.then(() => { mm.visible = true; });
  mats.set(key, m);
  return m;
}
