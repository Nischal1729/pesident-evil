/**
 * The two high-tension lines that cross the campus near the main gate, over the entry road and the 2-wheeler parking.
 * Lattice pylons with three cross-arms a side, three wires a circuit and an earth wire on top.
 * Sources: March 2026 walk 0:28…0:45 (wires over the entry road; at 0:43 both southern pylons beside F-Block, positions and
 * heights from a camera fit on F-Block and GJB: about ±5 m) and the 2025 tour 2:16…2:18 (the pylon on the Ring Road). Not seen
 * in any source: the eastern line's northern pylon and everything beyond these four.
 *
 * Everything is one mesh of ribbons that turn to the camera. A ribbon never gets thinner than about a pixel: past that
 * distance it fades instead, so hair-thin wires do not break up or shimmer.
 */
import * as THREE from 'three';
import { worldUniforms } from './materials';
import { orrPoint, type V2 } from './layout';
import type { WorldKit } from './kit';

interface Pylon { at: V2; top: number; arms: [number, number][] /* height, half width */ }
interface Line { pylons: Pylon[]; sag: number }

const type1 = { top: 34.2, arms: [[28.4, 2.7], [25.2, 2.7], [22.0, 2.95]] as [number, number][] };
const type2 = { top: 30.6, arms: [[27.6, 2.7], [24.6, 2.8], [21.6, 3.0]] as [number, number][] };
const ringA = orrPoint(3, 16), ringB = orrPoint(14.7, 16); // on the Ring Road's far verge (the metro works fill the median)
const LINES: Line[] = [
  { sag: 5.2, pylons: [{ at: [90, -455], ...type1 }, { at: ringA, ...type2 }, { at: [133, 26], ...type1 }, { at: [153, 250], ...type1 }] },
  { sag: 5.6, pylons: [{ at: [100.5, -460], ...type1 }, { at: ringB, ...type2 }, { at: [146, 78], ...type2 }, { at: [165, 300], ...type2 }] },
];

const VERT = /* glsl */ `
in vec3 aDir; in vec4 aS; // side, radius, tone, across coordinate is taken from side
uniform float uH;
out vec3 vC; // offset in pixels, half width in pixels, alpha
out float vTone;
void main() {
  vec4 p = viewMatrix * vec4( position, 1.0 );
  vec3 d = mat3( viewMatrix ) * aDir, s = cross( d, p.xyz );
  s /= max( length( s ), 1e-5 );
  float px = max( -p.z, 0.05 ) * 2.0 / ( projectionMatrix[1][1] * uH ); // one pixel in metres here
  float r = max( aS.y, 0.62 * px ), w = r + 0.6 * px;
  p.xyz += s * aS.x * w;
  vC = vec3( aS.x * w / px, r / px, min( aS.y / r, 1.0 ) * exp( p.z / 900.0 ) );
  vTone = aS.z;
  gl_Position = projectionMatrix * p;
}`;
const FRAG = /* glsl */ `
in vec3 vC; in float vTone;
uniform float uNight; uniform vec3 uSky;
out vec4 o;
void main() {
  float a = clamp( vC.y + 0.5 - abs( vC.x ), 0.0, 1.0 ) * vC.z;
  if ( a < 0.004 ) discard;
  o = vec4( mix( uSky, uSky * 0.05, uNight ) * vTone, a );
}`;

/** Lines that always face the camera; `tone` darkens the sky colour. */
export class Ribbons {
  pos: number[] = []; dir: number[] = []; s: number[] = []; idx: number[] = [];
  seg(a: THREE.Vector3, b: THREE.Vector3, r: number, tone: number): void {
    const d = b.clone().sub(a).normalize(), n = this.pos.length / 3;
    for (const [p, side] of [[a, -1], [a, 1], [b, 1], [b, -1]] as [THREE.Vector3, number][]) { this.pos.push(p.x, p.y, p.z); this.dir.push(d.x, d.y, d.z); this.s.push(side, r, tone, 0); }
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
}

/** One lattice pylon; `ax` is the unit vector along its arms. Returns the wire ends: three left, three right, the top. */
function pylon(R: Ribbons, p: Pylon, ax: V2): THREE.Vector3[] {
  const [x, z] = p.at, { top, arms } = p, T = 0.85, bz: V2 = [-ax[1], ax[0]];
  const waist = arms[2][0] - 1.4, half = (y: number) => (y < waist ? 2.3 + ((0.62 - 2.3) * y) / waist : y < arms[0][0] + 0.6 ? 0.62 : 0.62 * Math.max(0.05, (top - y) / (top - arms[0][0] - 0.6)));
  const c = (y: number, i: number): THREE.Vector3 => { const h = half(y), u = i === 0 || i === 3 ? -h : h, v = i < 2 ? -h : h; return new THREE.Vector3(x + ax[0] * u + bz[0] * v, y, z + ax[1] * u + bz[1] * v); };
  const ys = [0];
  for (let y = 0; y < waist - 1; ) { y = Math.min(waist, y + Math.max(1.7, half(y) * 1.75)); if (waist - y < 1) y = waist; ys.push(y); }
  for (let y = waist + 1.4; y < arms[0][0] + 0.7; y += 1.55) ys.push(y);
  ys.push(top);
  for (let k = 1; k < ys.length; k++) {
    const a = ys[k - 1], b = ys[k];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      R.seg(c(a, i), c(b, i), 0.075, T);
      if (k === ys.length - 1) continue;
      R.seg(c(a, i), c(b, j), 0.04, T); R.seg(c(a, j), c(b, i), 0.04, T);
      R.seg(c(b, i), c(b, j), 0.04, T);
    }
  }
  const ends: THREE.Vector3[] = [];
  for (const s of [-1, 1]) for (const [y, w] of arms) {
    const tip = new THREE.Vector3(x + ax[0] * s * w, y, z + ax[1] * s * w), e = tip.clone().setY(y - 1.35);
    for (const v of [0, 1]) { const i = s < 0 ? (v ? 3 : 0) : v ? 2 : 1; R.seg(c(y, i), tip, 0.05, T); R.seg(c(y + 0.95, i), tip, 0.045, T); }
    R.seg(tip, e, 0.075, 0.45); // insulator string
    ends.push(e);
  }
  ends.push(new THREE.Vector3(x, top, z));
  return ends;
}

/** `more` adds the street wires and masts of the neighbourhood (city/pocket.ts) to the same draw call. */
export function buildPowerLines(kit: WorldKit, more?: (R: Ribbons) => void): THREE.Mesh {
  const R = new Ribbons();
  more?.(R);
  for (const L of LINES) {
    const P = L.pylons, ends = P.map((p, i) => {
      const a = P[Math.max(0, i - 1)].at, b = P[Math.min(P.length - 1, i + 1)].at, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return pylon(R, p, [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]);
    });
    for (let i = 1; i < P.length; i++) for (let w = 0; w < 7; w++) {
      const a = ends[i - 1][w], b = ends[i][w], n = 18, sag = w === 6 ? L.sag * 0.75 : L.sag * (1 + 0.03 * ((w * 5) % 3));
      const at = (f: number) => a.clone().lerp(b, f).setY(a.y + (b.y - a.y) * f - 4 * sag * f * (1 - f));
      for (let k = 0; k < n; k++) R.seg(at(k / n), at((k + 1) / n), w === 6 ? 0.012 : 0.018, 0.5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(R.pos, 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(R.dir, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(R.s, 4));
  g.setIndex(R.idx);
  const u = { uH: { value: 1080 }, uNight: worldUniforms.uNight, uSky: { value: new THREE.Color(0.16, 0.17, 0.185) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ name: 'powerline', glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  const size = new THREE.Vector2();
  m.onBeforeRender = (r) => { const t = r.getRenderTarget(); u.uH.value = t ? t.height : r.getDrawingBufferSize(size).y; };
  m.name = 'powerline'; m.userData.noTerrain = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.renderOrder = 2;
  for (const L of LINES) for (const p of L.pylons.slice(1, 3)) {
    const [x, z] = p.at;
    kit.box('concrete', x, 0.2, z, 5.6, 0.5, 5.6, 0, new THREE.Color('#a29c92'));
    kit.collision.addPolygon([[x - 2.8, z - 2.8], [x + 2.8, z - 2.8], [x + 2.8, z + 2.8], [x - 2.8, z + 2.8]], 8, 'metal', 'pylon');
  }
  return m;
}
