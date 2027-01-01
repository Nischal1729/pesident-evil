import * as THREE from 'three';
import type { Assets } from '../core/Assets';
import type { CastDef } from '../sim/campaign/scenes';
import { loadKit } from '../world/dressing/kit';
import { busHandle, busRadio, busSeat } from '../world/furniture/busparts';
import { furnitureGeometry } from '../world/furniture/kit';
import { furnitureMaterial } from '../world/furniture/material';
import { injectWorldLighting } from '../world/materials';
import { isGlass, vehicleGlass } from '../world/vehicleParts';

/**
 * The inside of the last bus, for the end: it stands where the real one stands, so the sunrise that comes in through the
 * windscreen and the campus outside the windows are the real ones. Origin on the floor between the axles, nose +Z.
 */
/** floor above the road */
export const BUS_FLOOR = 0.92;
export const ROWS = [1.9, 1.12, 0.34, -0.44, -1.22, -2.0, -2.78, -3.56];

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true, wrap = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const rnd = (() => { let s = 7; return (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const SEAT: [number, number][] = [[0.9, 1], [0.47, 1], [-0.47, 1], [-0.9, 1]];

/** Every seat of the model: [x, z, height of its back]. */
const PLACES: [number, number, number][] = [...ROWS.flatMap((z) => SEAT.map(([x]): [number, number, number] => [x, z, 0.65])), ...[-0.96, -0.48, 0, 0.48, 0.96].map((x): [number, number, number] => [x, -4.85, 0.74]), [-0.62, 3.46, 0.74]];
/** The model's seats are rounded boxes: they leave it, with the bar hidden in their backs. busparts.ts has better ones. */
function unseat(geo: THREE.BufferGeometry, place: THREE.Matrix4): THREE.BufferGeometry {
  const p = geo.getAttribute('position'), ix = geo.getIndex(); if (!ix) return geo;
  const c = Math.cos(Math.PI / 18), s = Math.sin(Math.PI / 18), v = new THREE.Vector3(), in_ = new Uint32Array(p.count), e = 0.006; // bit per vertex: which seat (+1)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(place);
    for (let k = 0; k < PLACES.length; k++) {
      const [x, z, h] = PLACES[k], dx = v.x - x, dz = v.z - z; if (Math.abs(dx) > 0.214 + e || Math.abs(dz) > 0.5) continue;
      const a = dz + 0.205, b = v.y - 0.42, up = b * c - a * s, out = a * c + b * s; // in the frame of the leaning back
      if ((Math.abs(dz - 0.02) < 0.21 + e && Math.abs(v.y - 0.43) < 0.055 + e) || (up > -e && up < h + e && Math.abs(out) < 0.0425 + e)) { in_[i] = k + 1; break; }
    }
  }
  const keep: number[] = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), d = ix.getX(i + 2); if (!in_[a] || in_[a] !== in_[b] || in_[a] !== in_[d]) keep.push(a, b, d); }
  const g = geo.clone(); g.setIndex(keep); return g;
}

/** Bags on the racks: what, where, turned, colour. */
const LUGGAGE: [string, number, number, number, number][] = [['duffel', -0.99, 1.5, 1.5, 0x9c4a50], ['backpack', -1.0, 0.55, 1.9, 0x747e8c], ['backpack', 1.0, 2.5, -1.4, 0x869a6c], ['duffel', 1.0, 0.9, 1.65, 0x5c6678], ['backpack', -1.0, -1.0, 1.3, 0xc07a50], ['duffel', -0.99, -2.3, 1.55, 0x7c98b0], ['backpack', 1.0, -1.5, -1.8, 0x5f7cba], ['duffel', 1.0, -3.1, 1.6, 0xa8a686]];

/** The model: tools/props/bus.py `college_bus_ride`, the inside of the bus the squad has just been escorting. */
let model: Promise<THREE.Group | null> | null = null;
export function loadBusInside(assets: Assets): Promise<THREE.Group | null> {
  return model ??= assets.gltf(`${import.meta.env.BASE_URL}models/props/college_bus_ride.glb`).then((f) => {
    if (!f) return null;
    const g = new THREE.Group(), inner = f.scene.clone(true);
    inner.position.y = -BUS_FLOOR;
    let mat: THREE.MeshStandardMaterial | null = null;
    inner.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (isGlass(m.material as THREE.Material)) { m.material = vehicleGlass(); m.renderOrder = 1; return; }
      if (!mat) {
        mat = (m.material as THREE.MeshStandardMaterial).clone();
        mat.side = THREE.FrontSide;
        mat.onBeforeCompile = (sh) => injectWorldLighting(sh);
        mat.customProgramCacheKey = () => 'bus_inside_v1';
        for (const t of [mat.map, mat.roughnessMap]) if (t) t.anisotropy = 8;
      }
      m.updateWorldMatrix(true, false); m.geometry = unseat(m.geometry, m.matrixWorld);
      m.material = mat;
      m.castShadow = m.receiveShadow = true;
    });
    g.add(inner);
    return g;
  });
}

export function buildBusInside(assets: Assets): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bus_inside';
  void loadBusInside(assets).then((m) => { if (m) g.add(m); });
  const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, ...o });
  // ---- what is written up
  const sign = (w: number, h: number, x: number, y: number, z: number, ry: number, draw: (c: CanvasRenderingContext2D) => void, glow = 0): void => {
    const t = canvas(1024, Math.round((1024 * h) / w), draw), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: t, roughness: 0.5, ...(glow ? { color: 0x111111, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow } : {}) }));
    m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; g.add(m);
  };
  const KN = '"Noto Sans Kannada","Kannada Sangam MN","Tunga","Nirmala UI",sans-serif';
  // on the partition behind the driver, for the passengers
  sign(0.56, 0.14, -0.76, 0.74, 2.962, Math.PI, (c) => { c.fillStyle = '#b3201a'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 78px ${KN}`; c.fillText('ಚಾಲಕರೊಂದಿಗೆ ಮಾತನಾಡಬೇಡಿ', 512, 108, 960); c.font = '700 74px "Barlow Condensed",sans-serif'; c.fillText('DO NOT TALK TO THE DRIVER', 512, 206, 960); });
  sign(0.30, 0.13, -0.76, 0.56, 2.962, Math.PI, (c) => { c.fillStyle = '#e8b13c'; c.fillRect(0, 0, 1024, 444); c.fillStyle = '#1c2a4a'; c.textAlign = 'center'; c.font = '900 200px "Barlow Condensed",sans-serif'; c.fillText('ROUTE 11', 512, 210); c.font = '700 116px "Barlow Condensed",sans-serif'; c.fillText('NICE ROAD VIA PES', 512, 360, 960); });
  // ---- seats, a handle on the aisle corner of each pair, the radio on the tool box beside the driver
  const furn = furnitureMaterial(), set = (geo: THREE.BufferGeometry, at: [number, number, number, number][]): void => { const q = new THREE.InstancedMesh(geo, furn, at.length), e = new THREE.Object3D(); at.forEach(([x, y, z, yaw], i) => { e.position.set(x, y, z); e.rotation.y = yaw; e.updateMatrix(); q.setMatrixAt(i, e.matrix); }); q.castShadow = q.receiveShadow = true; q.computeBoundingSphere(); g.add(q); };
  for (const h of [0.65, 0.74]) set(furnitureGeometry((m) => busSeat(m, h)), PLACES.filter((p) => p[2] === h).map(([x, z], i) => [x, 0, z, 0.012 * Math.sin(i * 7.3)]));
  for (const e of [1, -1]) set(furnitureGeometry((m) => busHandle(m, 0.65, e)), ROWS.map((z) => [-e * 0.47, 0, z, 0]));
  set(furnitureGeometry(busRadio), [[0.03, 0.795, 4.53, Math.PI]]);
  // ---- what they have with them, on the racks
  void Promise.all([loadKit(assets, 'dress'), loadKit(assets, 'more')]).then((kits) => {
    const e = new THREE.Object3D(), c = new THREE.Color();
    for (const name of ['duffel', 'backpack']) for (const k of kits) {
      const it = k?.items.get(name), list = LUGGAGE.filter((l) => l[0] === name); if (!it) continue;
      for (const p of it.parts) if (p.kind !== 'label') { const geo = p.geo.clone(); geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(geo.getAttribute('position').count * 4).fill(255), 4, true)); const q = new THREE.InstancedMesh(geo, k!.mat, list.length); list.forEach(([, x, z, yaw, hex], i) => { e.position.set(x, 1.595 - it.box.min.y, z); e.rotation.y = yaw; e.updateMatrix(); q.setMatrixAt(i, e.matrix); q.setColorAt(i, c.set(hex)); }); q.castShadow = q.receiveShadow = true; q.computeBoundingSphere(); g.add(q); }
      break;
    }
  });
  sign(0.17, 0.047, 0.03, 0.798, 4.4635, Math.PI, (c) => { c.fillStyle = '#04110a'; c.fillRect(0, 0, 1024, 283); c.fillStyle = '#6dffb0'; c.font = '700 190px "Barlow Condensed",monospace'; c.fillText('90.4', 60, 205); c.font = '600 82px "Barlow Condensed",sans-serif'; c.fillText('FM   CAMPUS', 480, 130); c.fillRect(480, 170, 440, 10); c.fillRect(740, 150, 12, 50); }, 1.6);
  // ---- dust on the glass: the low sun catches it
  const smear = canvas(256, 256, (c) => { c.clearRect(0, 0, 256, 256); for (let i = 0; i < 130; i++) { const x = rnd() * 256, y = rnd() * 256, r = 6 + rnd() * 40, k = c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(255,240,215,.13)'); k.addColorStop(1, 'rgba(255,240,215,0)'); c.fillStyle = k; c.fillRect(x - r, y - r, r * 2, r * 2); } });
  const dust = std({ map: smear, transparent: true, depthWrite: false, roughness: 0.2, side: THREE.DoubleSide }), pane = (w: number, h: number, x: number, y: number, z: number, ry: number): void => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dust); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 3; g.add(m); };
  pane(1.9, 1.2, 0, 1.3, 5.02, Math.PI);
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) if ((i * 5 + (s > 0 ? 1 : 0)) % 3) pane(1.2, 1.15, s * 1.222, 1.4, -4.39 + i * 1.265, s * -Math.PI / 2);
  return g;
}

/** Who sits where: [seat, row]. `need`: only aboard when they were found. */
const at = (seat: number, row: number): [number, number, number] => [SEAT[seat][0], 0, ROWS[row]];
const one = (id: string, body: string, p: [number, number, number], t0: number, o: Partial<CastDef> = {}): CastDef => ({ id, body, at: p, clip: 'seat', float: true, t0, says: true, ...o });
export const PASSENGERS: CastDef[] = [
  one('manjunath', 'manjunath', [0.02, 0, 2.72], 1, { clip: 'register', yaw: Math.PI }),
  one('basavaraj', 'basavaraj', [-0.62, 0.06, 3.46], 2, { clip: 'driver' }),
  one('ananya', 'ananya', at(0, 0), 3), one('rahul', 'rahul', at(1, 0), 4),
  one('leela', 'leela', at(3, 0), 5, { need: 'leela' }), one('shanthamma', 'shanthamma', at(2, 1), 6, { need: 'shanthamma' }),
  one('zoya', 'zoya', at(0, 2), 7, { need: 'zoya' }), one('kiran', 'kiran', at(3, 2), 8, { need: 'kiran' }),
  one('irfan', 'irfan', at(3, 3), 21, { need: 'irfan' }),
  one('nasreen', 'nasreen', at(0, 1), 22, { need: 'nasreen' }), one('hegde', 'hegde', at(1, 4), 23, { need: 'hegde' }),
  one('divya', 'divya', at(1, 3), 9, { need: 'divya' }), one('meera', 'meera', at(3, 1), 10, { need: 'meera', wear: 'headphones' }),
  one('student', 'z_track', at(2, 5), 11, { need: 'six', infected: 0 }), one('six2', 'z_top', at(3, 5), 12, { need: 'six', infected: 0, says: false }), one('six3', 'z_polo', at(1, 5), 13, { need: 'six', infected: 0, says: false }),
  one('six4', 'z_cardi', at(0, 5), 14, { need: 'six', infected: 0, says: false }), one('six5', 'z_denim', at(2, 6), 15, { need: 'six', infected: 0, says: false }), one('six6', 'z_tee', at(1, 6), 16, { need: 'six', infected: 0, says: false }),
  one('p1', 'z_office', at(2, 3), 17, { infected: 0, says: false }), one('p2', 'z_blouse', at(0, 3), 18, { infected: 0, says: false }), one('p3', 'z_shirt', at(0, 4), 19, { infected: 0, says: false }), one('p4', 'z_teacher', at(3, 4), 20, { infected: 0, says: false }), one('p5', 'z_lab_m', at(2, 7), 21, { infected: 0, says: false }), one('p6', 'z_staff', at(0, 7), 22, { infected: 0, says: false }),
];

/** Who listens to what: cue → who looks up from their hands, and which way (radians, + = their left). */
export const HEED: Record<string, Record<string, [number, number]>> = {
  reg: { ananya: [0.8, -0.35], rahul: [0.8, -0.2] }, front: { ananya: [1, -0.3], rahul: [1, -0.22] }, leela: { leela: [1, 0.35] }, shanthamma: { shanthamma: [1, 0.25], meera: [0.7, 0.4] }, zoya: { zoya: [1, -0.35] }, kiran: { kiran: [1, 0.35] }, irfan: { irfan: [1, 0.3] }, nasreen: { nasreen: [1, -0.35] }, hegde: { hegde: [1, -0.15] },
  divya: { divya: [1, -0.15] }, six: { student: [1, 0.1], six2: [1, 0.3], six3: [1, -0.1], six4: [1, -0.3], six5: [1, 0.15], six6: [1, -0.1] }, meera: { meera: [1, 0.35], ananya: [1, -1.2] }, driver: { basavaraj: [1, 0.55] },
  aisle: { ananya: [0.6, -0.3], rahul: [0.8, 0.5] },
};
