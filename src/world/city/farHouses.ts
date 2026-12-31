import * as THREE from 'three';
import { rng } from '../geom';
import { worldUniforms } from '../materials';
import { terrainY } from '../terrain';
import { CITY } from './ground';

/** One house of the packed list: a rectangle whose front (local +z) looks at its street. */
export interface House { i: number; x: number; z: number; w: number; d: number; /** rotation about y, as three.js counts it */ rot: number; lv: number; kind: number; seed: number; near: boolean; color?: string }
export const HOUSE = { house: 0, tower: 1, shed: 2, shop: 3, big: 4 };
export function houses(): House[] {
  const h = CITY.houses, out: House[] = [];
  for (let i = 0, k = 0; i < h.length; i += 7, k++) out.push({ i: k, x: h[i] / 10, z: h[i + 1] / 10, w: h[i + 2] / 10, d: h[i + 3] / 10, rot: (h[i + 4] * Math.PI) / 1800, lv: Math.floor(h[i + 5] / 10), kind: h[i + 5] % 10, seed: h[i + 6], near: k < CITY.near, color: CITY.fix[k] });
  return out;
}
/** Render colours seen in the walks and on the satellite picture: mostly creams and whites, a pastel or a strong colour now and then. */
const WALLS = ['#e9e4d8', '#e2d6bd', '#efe9da', '#dcd3c2', '#e6d3a4', '#d9c9a8', '#cfd0c9', '#e7c9a9', '#dfb79c', '#d9b3aa', '#b9d0b6', '#b2c9d4', '#c9bfd6', '#d2a35f', '#c48a62', '#a9bf9d', '#b86a4e', '#8fb0bd', '#e3dcc6', '#d6d2c8'].map((c) => new THREE.Color(c));
const ACCENT = ['#7b3b33', '#a35a35', '#5d6a72', '#e8e4da', '#8a5a3c', '#3f5a52', '#c08a3a', '#6d3f52', '#c9c4b8', '#4b5f86'].map((c) => new THREE.Color(c));
export function houseColours(h: House): { wall: THREE.Color; accent: THREE.Color } {
  const r = rng(h.seed * 131 + 17), k = r() ** 1.35;
  return { wall: h.color ? new THREE.Color(h.color) : h.kind === HOUSE.tower ? new THREE.Color('#e6e3da') : WALLS[Math.floor(k * WALLS.length)].clone().multiplyScalar(0.92 + r() * 0.1), accent: ACCENT[Math.floor(r() * ACCENT.length)] };
}
export const FLOOR_H = 3.1;
export const houseTop = (h: House): number => (h.kind === HOUSE.shed ? 5.5 : h.lv * FLOOR_H);

const PARS = /* glsl */ `
varying vec3 vHu; // u, v on the face in metres; face: 0 front, 1 back, 2 sides, 3 roof
varying vec2 vHs; varying vec4 vHk; varying vec3 vHa;
float hh( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
/** share of a pixel of width w at x that lies between a and b */
float cov( float x, float a, float b, float w ) { return clamp( ( min( x + w * 0.5, b ) - max( x - w * 0.5, a ) ) / w, 0.0, 1.0 ); }
`;
const MAIN = /* glsl */ `
#include <color_fragment>
{
  float seed = vHk.z, face = vHk.w, night = 0.0; vec2 q = vHu.xy; vec3 wall = diffuseColor.rgb, c = wall;
  if ( vHk.x > 7.5 ) { // stair heads and water tanks
    c = wall * ( 0.8 + 0.25 * smoothstep( 0.0, vHs.y, q.y ) );
  } else if ( face > 2.5 ) { // terrace: screed, a pale parapet, its shadow, dark runs
    vec2 e = vHs * 0.5 - abs( q ); float ed = min( e.x, e.y ), k = hh( vec2( seed, 3.0 ) );
    c = k < 0.45 ? vec3( 0.40, 0.385, 0.355 ) : ( k < 0.8 ? vec3( 0.27, 0.26, 0.24 ) : ( k < 0.9 ? vec3( 0.25, 0.135, 0.09 ) : wall * 0.7 ) );
    c *= 0.86 + 0.28 * hh( floor( q / 2.6 ) + seed ); c *= mix( 0.62, 1.0, smoothstep( 0.2, 1.3, ed ) );
    c = mix( c, wall * 0.85, 1.0 - smoothstep( 0.18, 0.26, ed ) );
  } else {
    float W = face < 1.5 ? vHs.x : vHs.y, FH = 3.1, bays = max( 1.0, floor( ( W - 0.5 ) / 3.0 ) ), bw = W / bays;
    float a = ( q.x + W * 0.5 ) / bw, bay = clamp( floor( a ), 0.0, bays - 1.0 ), x = ( a - bay - 0.5 ) * bw, f = floor( q.y / FH ), y = q.y - f * FH;
    float wx = max( fwidth( q.x ), 1e-3 ), wy = max( fwidth( q.y ), 1e-3 ), far = smoothstep( 0.5, 1.6, max( wx, wy ) );
    bool top = q.y > vHk.y * FH - 0.02, shed = vHk.x == 2.0; float h = hh( vec2( bay + face * 7.0, f + seed ) ), hs = hh( vec2( seed, face + 1.0 ) );
    // party walls are often bare cement
    if ( face > 1.5 && hs < 0.4 ) c = mix( c, vec3( 0.33, 0.315, 0.29 ), 0.75 );
    if ( top || shed ) { c *= 0.96; }
    else {
      float balcBay = floor( hh( vec2( seed, 9.0 ) ) * bays );
      bool shop = vHk.x == 3.0 && f < 0.5 && face < 0.5, balc = face < 0.5 && f > 0.5 && ( bay == balcBay || ( hh( vec2( seed, 5.0 ) ) < 0.25 && bays > 2.5 ) );
      vec3 glass = vec3( 0.035, 0.042, 0.05 ) * ( 0.7 + 1.1 * h );
      if ( shop ) { // rolling shutters, one or two half open, a sign board over them
        float s = cov( x, -bw * 0.44, bw * 0.44, wx ) * cov( y, 0.25, 2.45, wy ); vec3 sh = h < 0.3 ? vec3( 0.10, 0.17, 0.27 ) : ( h < 0.55 ? vec3( 0.23, 0.24, 0.24 ) : ( h < 0.75 ? vec3( 0.09, 0.19, 0.14 ) : vec3( 0.26, 0.10, 0.07 ) ) );
        sh *= mix( 0.82 + 0.18 * step( 0.5, fract( y * 7.0 ) ), 0.91, clamp( wy * 9.0, 0.0, 1.0 ) );
        c = mix( c * 0.7, h > 0.9 ? glass : sh, s );
        float b = cov( y, 2.5, 3.1, wy ), hb = hh( vec2( bay, seed + 31.0 ) ); vec3 sg = hb < 0.25 ? vec3( 0.55, 0.05, 0.04 ) : ( hb < 0.45 ? vec3( 0.55, 0.42, 0.05 ) : ( hb < 0.65 ? vec3( 0.04, 0.14, 0.42 ) : ( hb < 0.8 ? vec3( 0.03, 0.25, 0.12 ) : vec3( 0.6 ) ) ) );
        float tx = step( 0.45, hh( floor( vec2( q.x * 4.0, seed ) ) ) ) * cov( y, 2.66, 2.94, wy ) * ( 1.0 - smoothstep( 0.05, 0.2, wx ) );
        c = mix( c, mix( sg, hb < 0.8 ? vec3( 0.8 ) : vec3( 0.3, 0.02, 0.02 ), tx * 0.8 ), b );
      } else if ( balc ) { // balcony: a dark opening behind a parapet in the second colour
        float o = cov( x, -bw * 0.42, bw * 0.42, wx ); c = mix( c, wall * 0.34, o * cov( y, 0.0, 2.45, wy ) );
        float d = cov( x, -0.9, 0.75, wx ) * cov( y, 0.1, 2.15, wy ); c = mix( c, glass, d ); night = d * step( 0.92, y );
        c = mix( c, h < 0.35 ? vec3( 0.07 ) : vHa * 0.9, o * cov( y, -0.02, 0.92, wy ) * ( h < 0.35 ? 0.45 : 1.0 ) );
      } else {
        float on = face > 1.5 ? step( 0.62, h ) : 1.0, hw = h > 0.8 ? 0.42 : 0.68, ybot = h > 0.8 ? 1.5 : 0.95;
        float win = cov( x, -hw, hw, wx ) * cov( y, ybot, 2.2, wy ) * on; c = mix( c, vec3( 0.42, 0.40, 0.37 ), cov( x, -hw - 0.07, hw + 0.07, wx ) * cov( y, ybot - 0.07, 2.27, wy ) * on );
        c = mix( c, glass, win * ( 0.72 + 0.28 * far ) );
        c *= 1.0 - 0.42 * on * cov( x, -hw - 0.25, hw + 0.25, wx ) * cov( y, 1.85, 2.3, wy ) * ( 1.0 - win ); c = mix( c, wall * 0.98, on * cov( x, -hw - 0.25, hw + 0.25, wx ) * cov( y, 2.3, 2.4, wy ) );
        night = win;
      }
      // slab edges, rain streaks below them
      c = mix( c, mix( vHa, wall, 0.5 ), ( 1.0 - cov( y, 0.12, 3.02, wy ) ) * ( face < 0.5 ? 0.8 : 0.25 ) );
    }
    float st = hh( vec2( floor( q.x * 2.2 ), seed ) ); c *= 1.0 - 0.16 * st * ( 1.0 - far ) * smoothstep( 1.4, 0.0, vHs.x * 0.0 + ( vHk.y * FH + 0.9 - q.y ) * 0.35 );
    // little sky reaches the foot of a narrow lane
    c *= mix( face < 0.5 ? 0.72 : 0.5, 1.0, smoothstep( 0.0, face < 0.5 ? 3.5 : 7.5, q.y ) );
  }
  // the evening: a third of the houses are dark, in the rest up to a third of the rooms are lit, by bulbs or by tubes
  float hn = hh( vec2( floor( seed * 7.0 ), 17.0 ) ), room = hh( vec2( floor( q.y / 3.1 ) * 3.7 + face, floor( q.x / 3.0 ) + seed ) );
  night *= step( 1.0 - 0.34 * smoothstep( 0.3, 1.0, hn ), room );
  diffuseColor.rgb = c; hLit = night * mix( vec3( 1.0, 0.56, 0.24 ), vec3( 0.72, 0.86, 1.0 ), step( 0.66, fract( room * 57.0 ) ) ) * ( 0.5 + fract( room * 31.0 ) );
}`;

function material(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = worldUniforms.uNight;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aHouse; attribute vec3 aAccent;\nvarying vec3 vHu; varying vec2 vHs; varying vec4 vHk; varying vec3 vHa;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 sz = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
  float face = normal.y > 0.5 ? 3.0 : ( normal.z > 0.5 ? 0.0 : ( normal.z < -0.5 ? 1.0 : 2.0 ) );
  vHu = vec3( face > 2.5 ? position.xz * sz.xz : vec2( ( face < 1.5 ? position.x * sz.x : position.z * sz.z ), position.y * sz.y - aHouse.w ), 0.0 );
  vHs = vec2( sz.x, sz.z ); if ( aHouse.x > 7.5 ) vHs.y = sz.y; vHk = vec4( aHouse.xyz, face ); vHa = aAccent; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNight; vec3 hLit = vec3( 0.0 );\n${PARS}`).replace('#include <color_fragment>', MAIN)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += hLit * uNight * 0.9;');
  };
  m.customProgramCacheKey = () => 'city_house';
  return m;
}

/** Houses beyond the first rows: boxes with their windows, shops, balconies and terraces painted by one shader. */
export function buildFarHouses(group: THREE.Group, list: House[]): void {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), idx = box.index!, keep: number[] = [];
  for (let i = 0; i < idx.count; i += 3) if (box.attributes.normal.getY(idx.getX(i)) > -0.5) keep.push(idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)); // no underside
  const mat = material(), cells = new Map<string, number[]>(), CELL = 520;
  // per instance: matrix 16, colour 3, kind / storeys / seed / depth under the ground 4, accent 3
  const put = (x: number, z: number, y: number, w: number, h: number, d: number, rot: number, c: THREE.Color, kind: number, lv: number, seed: number, sunk: number, a: THREE.Color) => {
    const k = `${Math.floor((x + 260) / CELL)}|${Math.floor((z + 260) / CELL)}`; let l = cells.get(k); if (!l) cells.set(k, (l = []));
    const cs = Math.cos(rot), sn = Math.sin(rot);
    l.push(w * cs, 0, -w * sn, 0, 0, h, 0, 0, d * sn, 0, d * cs, 0, x, y, z, 1, c.r, c.g, c.b, kind, lv, seed, sunk, a.r, a.g, a.b);
  };
  const black = new THREE.Color('#17181a');
  for (const h of list) {
    const { wall, accent } = houseColours(h), cs = Math.cos(h.rot), sn = Math.sin(h.rot), r = rng(h.seed * 977 + h.i), ys = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => { const u = (a * h.w) / 2, v = (b * h.d) / 2; return terrainY(h.x + cs * u + sn * v, h.z - sn * u + cs * v); });
    const lo = Math.min(...ys), g = Math.max(...ys), top = houseTop(h), par = h.kind === HOUSE.shed ? 0.1 : 0.9;
    put(h.x, h.z, lo - 0.2, h.w, top + par + g - lo + 0.2, h.d, h.rot, wall, h.kind, h.lv, h.seed, g - lo + 0.2, accent);
    if (h.kind === HOUSE.shed || Math.hypot(h.x - 30, h.z + 40) > 620) continue;
    const at = (u: number, v: number): [number, number] => [h.x + cs * u + sn * v, h.z - sn * u + cs * v], y = g + top + 0.02;
    if (h.lv > 1 && h.w > 5 && h.d > 5) { // stair head, a tank on it, another on the terrace
      const u = (r() < 0.5 ? -1 : 1) * (h.w / 2 - 1.7), v = (r() - 0.7) * (h.d / 2 - 1.8), p = at(u, v), hh = 2.5 + r() * 0.5;
      put(p[0], p[1], y, 2.8, hh, 3.2, h.rot, wall.clone().multiplyScalar(0.95), 8, 1, h.seed, 0, accent);
      if (r() < 0.75) put(p[0], p[1], y + hh, 1.35, 1.3, 1.35, h.rot + 0.4, r() < 0.8 ? black : wall, 9, 1, h.seed, 0, accent);
      if (r() < 0.45) { const q = at(-u * r(), -v); put(q[0], q[1], y, 1.3, 1.5, 1.3, h.rot + 0.7, black, 9, 1, h.seed, 0, accent); }
    }
  }
  for (const [k, l] of cells) {
    const n = l.length / 26, g = new THREE.BufferGeometry(), m = new Float32Array(n * 16), c = new Float32Array(n * 3), a = new Float32Array(n * 4), b = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const o = i * 26; for (let j = 0; j < 16; j++) m[i * 16 + j] = l[o + j]; for (let j = 0; j < 3; j++) { c[i * 3 + j] = l[o + 16 + j]; b[i * 3 + j] = l[o + 23 + j]; } for (let j = 0; j < 4; j++) a[i * 4 + j] = l[o + 19 + j]; }
    g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal); g.setAttribute('uv', box.attributes.uv); g.setIndex(keep);
    g.setAttribute('aHouse', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aAccent', new THREE.InstancedBufferAttribute(b, 3));
    const mesh = new THREE.InstancedMesh(g, mat, 0);
    mesh.count = n; mesh.instanceMatrix = new THREE.InstancedBufferAttribute(m, 16); mesh.instanceColor = new THREE.InstancedBufferAttribute(c, 3);
    mesh.computeBoundingSphere(); mesh.computeBoundingBox();
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.name = `city:houses|${k}`;
    group.add(mesh);
  }
}
