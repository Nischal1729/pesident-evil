import * as THREE from 'three';
import { getMaterialDetail, injectWorldLighting } from '../materials';
import { surfUniforms } from './common';

/**
 * Stains baked at load: dried blood, handprints, scorch marks, soot, mud, footprints, tyre marks. Everything queued
 * with addGroundDecal() / addWallDecal() before Campus has finished building ends up in ONE mesh (one draw call).
 * Coordinates are the flat-authored ones (y = 0 on the ground): the terrain pass lifts the mesh with everything else.
 * Masks: tools/surfaces/build_stains.py → textures/surf/stains.webp (R coverage, G thickness, B breakup).
 */
const TILES = {
  pool: [0, 0, 256, 256], pool2: [256, 0, 256, 256], splat: [512, 0, 256, 256], scorch: [768, 0, 256, 256],
  drag: [0, 256, 512, 128], drag2: [0, 384, 512, 128], steps: [512, 256, 512, 128], tyre: [512, 384, 512, 128],
  hand: [0, 512, 256, 256], handsmear: [256, 512, 256, 512], hand2: [0, 768, 256, 256], drips: [512, 512, 256, 512],
  soot: [768, 512, 256, 256], mud: [768, 768, 256, 256],
} as const;
export type StainKind = keyof typeof TILES;
/** Linear albedo of the thin film; thick parts go to a third of it. [r, g, b, wetness 0..1] */
const TINT: Record<string, [number, number, number, number]> = {
  blood: [0.078, 0.021, 0.014, 0.35], soot: [0.018, 0.0165, 0.0155, 0], mud: [0.15, 0.11, 0.072, 0], rubber: [0.02, 0.02, 0.021, 0.1], rust: [0.15, 0.066, 0.036, 0],
};
const TINT_OF: Partial<Record<StainKind, string>> = { scorch: 'soot', soot: 'soot', mud: 'mud', tyre: 'rubber' };
export interface StainOpts { /** height above the ground (floors, plinths) */ y?: number; alpha?: number; /** stretch across the long side */ aspect?: number; tint?: 'blood' | 'soot' | 'mud' | 'rubber' | 'rust' }

interface Buf { pos: number[]; nrm: number[]; uv: number[]; col: number[]; wet: number[]; idx: number[]; /** what the day itself left: blood and soot (drawn last, so that a scene of the morning can leave it out) */ late: number[] }
const fresh = (): Buf => ({ pos: [], nrm: [], uv: [], col: [], wet: [], idx: [], late: [] });
let q = fresh();

function patch(kind: StainKind, o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, n: THREE.Vector3, w: number, h: number, cell: number, opt: StainOpts): void {
  const [tx, ty, tw, th] = TILES[kind], t = TINT[opt.tint ?? TINT_OF[kind] ?? 'blood'];
  const to = t === TINT.blood || t === TINT.soot ? q.late : q.idx;
  const nx = Math.max(1, Math.ceil(w / cell)), ny = Math.max(1, Math.ceil(h / cell)), base = q.pos.length / 3;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const a = (i / nx - 0.5) * w, b = (j / ny - 0.5) * h;
    q.pos.push(o.x + u.x * a + v.x * b, o.y + u.y * a + v.y * b, o.z + u.z * a + v.z * b);
    q.nrm.push(n.x, n.y, n.z);
    q.uv.push((tx + 1 + (i / nx) * (tw - 2)) / 1024, 1 - (ty + th - 1 - (j / ny) * (th - 2)) / 1024);
    q.col.push(t[0], t[1], t[2], opt.alpha ?? 0.9); q.wet.push(t[3]);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + nx + 1; to.push(a, a + 1, b + 1, a, b + 1, b); }
}

/** Stain on the floor, `size` metres along its long side, turned by `rot` (0: the long side runs along +x). */
export function addGroundDecal(kind: StainKind, x: number, z: number, size: number, rot = 0, o: StainOpts = {}): void {
  const [, , tw, th] = TILES[kind], c = Math.cos(rot), s = Math.sin(rot);
  patch(kind, new THREE.Vector3(x, o.y === undefined ? 0.068 : o.y + 0.012, z), new THREE.Vector3(c, 0, s), new THREE.Vector3(s, 0, -c), new THREE.Vector3(0, 1, 0), tw >= th ? size : (size * tw) / th, (tw >= th ? (size * th) / tw : size) * (o.aspect ?? 1), 0.8, o);
}

/** Curved tyre mark on the road: part of a circle round (cx, cz) from angle a0 to a1, `w` metres wide, fading at both ends. */
export function addTyreArc(cx: number, cz: number, r: number, a0: number, a1: number, w = 0.17, alpha = 0.5): void {
  const [tx, ty, tw, th] = TILES.tyre, t = TINT.rubber, n = Math.max(3, Math.ceil((Math.abs(a1 - a0) * r) / 0.45)), base = q.pos.length / 3;
  for (let i = 0; i <= n; i++) for (const e of [0, 1]) {
    const f = i / n, a = a0 + (a1 - a0) * f, R = r + (e - 0.5) * w;
    q.pos.push(cx + Math.cos(a) * R, 0.0685, cz + Math.sin(a) * R); q.nrm.push(0, 1, 0);
    q.uv.push((tx + 2 + f * (tw - 4)) / 1024, 1 - (ty + th * (0.2 + 0.6 * e)) / 1024);
    q.col.push(t[0], t[1], t[2], alpha * Math.min(1, 5 * f, 5 * (1 - f))); q.wet.push(t[3]);
  }
  const up = a1 > a0;
  for (let i = 0; i < n; i++) { const a = base + i * 2; if (up) q.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else q.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}

/** Stain on a wall or pane: (x, y, z) its centre on the surface, (nx, nz) the outward normal, `size` its height, `roll` turns it in the wall's plane. */
export function addWallDecal(kind: StainKind, x: number, y: number, z: number, nx: number, nz: number, size: number, roll = 0, o: StainOpts = {}): void {
  const [, , tw, th] = TILES[kind], l = Math.hypot(nx, nz) || 1, n = new THREE.Vector3(nx / l, 0, nz / l), c = Math.cos(roll), s = Math.sin(roll);
  const rx = new THREE.Vector3(n.z, 0, -n.x), up = new THREE.Vector3(0, 1, 0);
  const u = rx.clone().multiplyScalar(c).addScaledVector(up, s), v = up.clone().multiplyScalar(c).addScaledVector(rx, -s);
  patch(kind, new THREE.Vector3(x + n.x * 0.014, y, z + n.z * 0.014), u, v, n, ((size * tw) / th) * (o.aspect ?? 1), size, 4, o);
}

/** One mesh of everything queued so far; empties the queue. Null when there is nothing. */
export function buildStains(map: THREE.Texture): THREE.Mesh | null {
  const b = q; q = fresh();
  if (!b.idx.length && !b.late.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 4));
  g.setAttribute('aWet', new THREE.Float32BufferAttribute(b.wet, 1));
  g.setIndex([...b.idx, ...b.late]);
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, metalness: 0, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10 });
  m.name = 'decal:stains';
  const hi = getMaterialDetail() > 0;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uSfNoise = surfUniforms.uSfNoise;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWet; varying float vWet; varying vec2 vStP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWet = aWet; vStP = position.xz + position.y * vec2(0.7, 0.4);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWet; varying vec2 vStP; uniform sampler2D uSfNoise; float stR;')
      .replace('#include <map_fragment>', `vec3 stT = texture2D(map, vMapUv).rgb; float stC = stT.r;${hi ? ' stC *= 0.72 + 0.5 * texture2D(uSfNoise, vStP / 0.83).r + 0.2 * (stT.b - 0.5);' : ''}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vColor.rgb * mix(1.25, 0.34, stT.g); diffuseColor.a = clamp(vColor.a * stC, 0.0, 1.0); if (diffuseColor.a < 0.012) discard;\nstR = mix(0.92, 0.42, vWet * smoothstep(0.25, 0.7, stT.g));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = stR;');
    injectWorldLighting(shader);
  };
  m.customProgramCacheKey = () => `surf_stains${hi ? 1 : 0}`;
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'decal:stains'; mesh.userData.clean = b.idx.length; mesh.receiveShadow = true; mesh.castShadow = false;
  mesh.renderOrder = 3; // after the panes it may sit on
  return mesh;
}
