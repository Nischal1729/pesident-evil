import * as THREE from 'three';
import { injectWorldLighting } from './materials';

/**
 * Window glass of vehicles: the `glass` material of the models in public/models/props (tools/props `Baker.glass`). One
 * dark tint for every pane; how much it hides comes per pane from uv.x (0.2 clear windscreen … 0.7 smoked quarter light),
 * more at a flat angle. Reflections stay at full strength however clear the pane is.
 */
let shared: THREE.MeshStandardMaterial | null = null;
export function vehicleGlass(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  const m = shared = new THREE.MeshStandardMaterial({ color: 0x0c1113, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true });
  m.name = 'vehicle_glass';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = uv.x;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPane;')
      .replace('#include <opaque_fragment>', `
  float paneF = pow( 1.0 - clamp( abs( dot( normal, normalize( vViewPosition ) ) ), 0.0, 1.0 ), 4.0 );
  float paneA = mix( vPane, 0.9, paneF );
  gl_FragColor = vec4( totalDiffuse * paneA + totalSpecular, paneA );`)
      .replace('#include <premultiplied_alpha_fragment>', '');
    injectWorldLighting(sh);
  };
  m.customProgramCacheKey = () => 'vehicle_glass_v1';
  return m;
}
export const isGlass = (m: THREE.Material): boolean => m.name.startsWith('glass');

/**
 * The dark patch under a vehicle: a soft-edged sheet just over the road, half width × half length in metres. The sky
 * hardly reaches the ground there, and neither the light grid nor the shadow map (sun only) knows about parked vehicles.
 */
export function underShade(hw: number, hl: number): THREE.BufferGeometry {
  // rings from the middle outwards: [metres beyond the body's outline, darkness]
  const out = Math.min(0.55, hw * 0.5), ring: [number, number][] = [[-0.34, 1], [-0.08, 0.72], [out * 0.35, 0.3], [out, 0]], n = 24;
  const pos = [0, 0.03, 0], col = [0, 0, 0, 1], idx: number[] = [];
  for (const [d, a] of ring) for (let k = 0; k < n; k++) {
    const t = ((k + 0.5) / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), r = 0.3 + Math.max(0, d); // a rectangle with round corners
    const f = 1 / Math.max(Math.abs(c), Math.abs(s)), x = c * f * (hw + d - r) + c * r, z = s * f * (hl + d - r) + s * r;
    pos.push(x, 0.03, z); col.push(0, 0, 0, a);
  }
  for (let k = 0; k < n; k++) {
    const q = (k + 1) % n;
    idx.push(0, 1 + q, 1 + k);
    for (let i = 0; i < ring.length - 1; i++) { const a = 1 + i * n + k, b = 1 + i * n + q; idx.push(a, b, a + n, b, b + n, a + n); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
/** the offset beats the one asphalt and pavers have against the ground (Campus.ts, -4) */
let shade: THREE.MeshBasicMaterial | null = null;
export const underShadeMaterial = (): THREE.MeshBasicMaterial => shade ??= Object.assign(new THREE.MeshBasicMaterial({ color: 0x000000, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -10 }), { name: 'under_shade' });
/** half width and length of the patch under each vehicle type */
export const UNDER: Record<string, [number, number]> = { car: [0.86, 1.95], auto: [0.62, 1.3], bus: [1.24, 5.3] };
export const underOf = (prop: string): string | null => prop.includes('bus') ? 'bus' : prop === 'auto' ? 'auto' : prop.startsWith('car') ? 'car' : null;

/**
 * Parts that stand differently from vehicle to vehicle: what turns with the handlebar and a lid that opens. The models mark
 * them per vertex (`_st`: 1 and 0.5, tools/props `moves`), each instance says how far (attribute `iSt`: steering, lid, in
 * radians); the vertex shader turns them, in the shadow too. [point, axis] in the model's metres.
 */
type Hinge = [THREE.Vector3Tuple, THREE.Vector3Tuple];
export const MOVING: Record<string, { steer: Hinge; lid?: Hinge }> = {
  auto: { steer: [[0, 0.62, 0.9], [0, 0.9063, -0.4226]], lid: [[0, 0.868, -1.248], [1, 0, 0]] },
};
const v3 = (v: THREE.Vector3Tuple): string => `vec3( ${v.map((q) => q.toFixed(4)).join(', ')} )`;
export function movingVertex(sh: THREE.WebGLProgramParametersWithUniforms, name: string): void {
  const m = MOVING[name]; if (!m) return;
  const turn = (p: string, v: string, at: boolean) => [[m.steer, 'aSt > 0.75', 'iSt.x'], ...(m.lid ? [[m.lid, 'aSt > 0.25 && aSt < 0.75', 'iSt.y']] : [])]
    .map(([h, on, a]) => `if ( ${on as string} ) ${v} = stTurn( ${p}${at ? ` - ${v3((h as Hinge)[0])}` : ''}, ${v3((h as Hinge)[1])}, ${a as string} )${at ? ` + ${v3((h as Hinge)[0])}` : ''};`).join('\n');
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
attribute float aSt; attribute vec2 iSt;
vec3 stTurn( vec3 p, vec3 ax, float a ) { float c = cos( a ), s = sin( a ); return p * c + cross( ax, p ) * s + ax * dot( ax, p ) * ( 1.0 - c ); }`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${turn('objectNormal', 'objectNormal', false)}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${turn('transformed', 'transformed', true)}`);
}
const depths = new Map<string, THREE.MeshDepthMaterial>();
export function movingDepth(name: string): THREE.MeshDepthMaterial {
  let m = depths.get(name);
  if (!m) {
    m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = (sh) => movingVertex(sh, name);
    m.customProgramCacheKey = () => `moving_depth_${name}`;
    depths.set(name, m);
  }
  return m;
}
