import * as THREE from 'three';
import { GeoBuffer } from '../buildings';
import { col, type WorldKit } from '../kit';
import { GJB_EAST, GJB_L1, GJB_OPERA as O, GJB_OPERA_LOBBY as L, gjbcEastX, type V2 } from '../layout';
import { mainsPowered } from '../materials';
import { pieceAt } from '../dressing/furniture';
import { pottedPlant } from '../shapes';
import { FACE } from './faceKit';
import type { DecalRect, OperaArt } from './operaArt';
import { hash, OC, OperaKit, sees, shade, WORLD, type Gap, type P3 } from './operaKit';
import { dayMaterial, rect } from './util';

/**
 * The lobbies beside the Opera House. The owner (2027-01-01): "opera house entrances … should be from sides of opera house, there are
 * lobbies to enter that from the sides, which are outside of the quadrangle facing edges".
 * East, after the film (tour 14:33–15:06): out of the colonnade one comes into a hall with a slatted white ceiling between dark blue
 * beams, a square granite pillar in it; opposite the wall of six screens between panes of frosted glass and granite piers, left of
 * it the glazed waiting room and the way to the terrace, right of it a lobby that runs on along the house to a bright window at its
 * far end: the house's wall there is deep blue, blue pillars on granite feet, amber double doors with big dark handles between them.
 * West: no picture; mirrored on the inner court's side, where the satellite shows a low dark sheet roof along the block.
 * Ours: the desk for passes, seats, posters, plates, the lamps, the glazed front of the west lobby.
 */
const H = L.h, HEAD = L.head, E = (z: number): number => gjbcEastX(z) + GJB_EAST.glassO;
const C = {
  blue: col('#1f3160'), blueLt: col('#26396c'), beam: col('#192443'), foot: col('#b0b1af'), granite: col('#dcdad2'), skirt: col('#47494c'), floor: col('#c6c2b8'), cream: col('#d9c49c'), pale: col('#e6e3da'),
  slat: col('#eceae4'), back: col('#4a4a47'), frost: col('#d5e4e2'), copper: col('#c0754a'), amber: col('#c58a3a'), amberLt: col('#cf9a4c'), sheet: col('#474d55'), handle: col('#16140f'), red: col('#a32620'),
};
type Key = Parameters<OperaKit['bx']>[0];

/** Kit, pictures and solids of one lobby, all in the world's own axes, heights over the Quad's floor. */
class Lobby {
  k: OperaKit;
  decal = new GeoBuffer(); glow = new GeoBuffer(); exits = new GeoBuffer(); day = new GeoBuffer({ color: true });
  constructor(public kit: WorldKit, public art: OperaArt) { this.k = new OperaKit(kit, true, WORLD); }
  B(key: Key, x0: number, x1: number, z0: number, z1: number, h0: number, h1: number, c: THREE.Color, uv = 0.5): void { this.k.bx(key, Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), h0, h1, c, uv); }
  hit(x0: number, x1: number, z0: number, z1: number, h0: number, h1: number, tag = 'wall', surface: 'concrete' | 'wood' | 'metal' = 'concrete'): void { this.k.solid(x0, x1, z0, z1, h0, h1, tag, surface); }
  pic(b: GeoBuffer, r: DecalRect, x: number, z: number, h: number, w: number, hh: number, nx: number, nz: number, off = 0.012): void { this.k.pic(b, r, x, z, h, w, hh, nx, nz, off); }
  /** White slats across the lobby with the lines of light between them. */
  ceiling(x0: number, x1: number | ((z: number) => number), z0: number, z1: number, lamps: number[], every = 9): void {
    const X1 = (z: number) => (typeof x1 === 'number' ? x1 : x1(z)), n = Math.floor((z1 - z0) / 0.3);
    this.k.b('plaster').flatPoly([[x0, z0], [X1(z0), z0], [X1(z1), z1], [x0, z1]], O.floor + H + 0.2, C.back, 2, true);
    for (let i = 0; i < n; i++) {
      const z = z0 + ((i + 0.5) * (z1 - z0)) / n, line = i % every === (every >> 1);
      if (!line) { this.B('plaster', x0, X1(z), z - 0.13, z + 0.13, H, H + 0.05, C.slat); continue; }
      let a = x0; for (const x of lamps) { if (x + 0.9 > X1(z)) break; this.B('plaster', x - 1.52, x - 1.48, z - 0.02, z + 0.02, H - 0.05, H, C.red); this.B('plaster', a, x - 0.9, z - 0.13, z + 0.13, H, H + 0.05, C.slat); this.k.flight(x, O.floor + H + 0.005, z, 1.8, 0.2); a = x + 0.9; }
      this.B('plaster', a, X1(z), z - 0.13, z + 0.13, H, H + 0.05, C.slat);
    }
  }
  /** Speckled granite slabs along x, front at z looking to −z, over a dark skirting set back a little; `lines`: copper strips let into it. */
  slabs(x0: number, x1: number, z: number, d: number, lines = false): void {
    this.B('polished', x0, x1, z, z + d, 0, H + 0.2, OC.slateDk); this.B('polished', x0, x1, z - 0.03 * Math.sign(d), z, 0, 0.34, C.skirt);
    const n = Math.max(1, Math.round((x1 - x0) / 1.25)), w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) for (const [a, b] of [[0.355, 1.36], [1.37, 2.38], [2.39, H]]) this.B('flamed', x0 + w * i + 0.005, x0 + w * (i + 1) - 0.005, z - 0.04 * Math.sign(d), z, a, b, shade(C.granite, 0.93 + 0.14 * hash(x0 + i, a)));
    if (lines) for (let i = 1; i < n; i += 2) this.B('wood', x0 + w * i - 0.03, x0 + w * i + 0.03, z - 0.045 * Math.sign(d), z, 0.75, 2.55, C.copper);
  }
  /** The big dark handle on the free edge of a leaf: half of it, its front towards `n` on the plane x = X; `u`: which way the leaf lies from that edge. */
  handle(X: number, z: number, h: number, n: number, u: number): void {
    const S: [number, number][] = [[0.0, -0.44], [0.035, -0.34], [0.045, -0.2], [0.1, -0.15], [0.085, -0.1], [0.15, -0.06], [0.165, 0], [0.15, 0.06], [0.085, 0.1], [0.1, 0.15], [0.045, 0.2], [0.035, 0.34], [0.0, 0.44]];
    for (let i = 1; i < S.length; i++) {
      const [a, p] = S[i - 1], [b, q] = S[i], A = z + u * a, D = z + u * b, x = X + n * 0.035;
      this.k.face('dark', [[x, z, h + p], [x, A, h + p], [x, D, h + q], [x, z, h + q]], [n, 0, 0], C.handle);
      this.k.face('dark', [[X, A, h + p], [x, A, h + p], [x, D, h + q], [X, D, h + q]], [0, u, 0], shade(C.handle, 1.6));
    }
    this.k.beam('dark', [X + n * 0.07, z + u * 0.045, h - 0.19], [X + n * 0.07, z + u * 0.045, h + 0.19], 0.026, 0.026, col('#5a5650'));
    for (const e of [-0.17, 0.17]) this.k.beam('dark', [X + n * 0.03, z + u * 0.045, h + e], [X + n * 0.07, z + u * 0.045, h + e], 0.02, 0.02, col('#5a5650'));
  }
  /** A door leaf from its hinge (za) to its free edge (zb), flat on the plane x = X, its front towards `n`. */
  leaf(X: number, za: number, zb: number, n: number, th = 0.05): void {
    const u = Math.sign(za - zb), lo = Math.min(za, zb), hi = Math.max(za, zb);
    this.B('wood', X, X + n * th, lo + 0.004, hi - 0.004, 0.012, HEAD - 0.07, C.amberLt); this.B('dark', X + n * th, X + n * (th + 0.004), lo + 0.05, hi - 0.05, 0.03, 0.2, col('#8d9094'));
    this.handle(X + n * th, zb, 1.12, n, u);
    for (const h of [0.3, 1.3, 2.35]) this.k.tube('dark', X + n * th, za, 0.014, h, h + 0.12, col('#8d9094'), 8);
  }
  /**
   * The house's side wall, its front on x = X towards `n`, `d` thick: deep blue, pillars with eased edges on granite feet, amber frames;
   * `doors` stand open (leaves folded back against the wall), `shut` ones are drawn on the wall.
   */
  house(X: number, n: 1 | -1, d: number, z0: number, z1: number, doors: V2[], shut: V2[], piers: number[]): void {
    const Y = X - n * d, lo = Math.min(X, Y), hi = Math.max(X, Y), gaps: Gap[] = doors.map(([a, b]) => [a, b, 0, HEAD]);
    this.k.run('plaster', 't', lo, hi, z0, z1, 0, H + 0.2, C.blue, gaps);
    const all = [...doors, ...shut].sort((a, b) => a[0] - b[0]); let z = z0;
    for (const [a, b] of [...all, [z1, z1]] as V2[]) { if (a - z > 0.05) this.B('polished', X, X + n * 0.03, z, a - 0.09, 0, 0.16, C.skirt); z = b + 0.09; }
    for (const [a, b] of doors) { // amber lining through the wall, a mat in front, the leaves
      for (const e of [a, b]) this.B('wood', Y - n * 0.03, X + n * 0.05, e - (e === a ? 0.09 : 0), e + (e === a ? 0 : 0.09), 0, HEAD + 0.09, C.amber);
      this.B('wood', Y - n * 0.03, X + n * 0.05, a, b, HEAD - 0.03, HEAD + 0.09, C.amber); this.B('dark', Y, X, a, b, 0, 0.014, OC.slateDk); this.B('dark', X + n * 0.25, X + n * 1.55, a + 0.1, b - 0.1, 0.008, 0.018, OC.slateDk);
      this.leaf(X + n * 0.06, a - 0.09, a - 1.24, n); this.leaf(X + n * 0.06, b + 0.09, b + 1.24, n);
      for (const [p, q] of [[a - 1.24, a - 0.09], [b + 0.09, b + 1.24]]) this.hit(X, X + n * 0.12, p, q, 0, HEAD, 'door', 'wood');
    }
    for (const [a, b] of shut) {
      const m = (a + b) / 2; for (const e of [a - 0.045, b + 0.045]) this.B('wood', X, X + n * 0.07, e - 0.045, e + 0.045, 0, HEAD + 0.09, C.amber); this.B('wood', X, X + n * 0.07, a - 0.09, b + 0.09, HEAD, HEAD + 0.09, C.amber);
      this.B('dark', X, X + n * 0.006, a, b, 0, HEAD, C.handle); this.leaf(X + n * 0.006, a, m, n, 0.03); this.leaf(X + n * 0.006, b, m, n, 0.03);
    }
    for (const p of piers) {
      this.k.b('plaster').softBox(X + n * 0.19, O.floor + (0.95 + H + 0.1) / 2, p, 0.42, H - 0.85, 0.66, 0, C.blueLt, 0.5, 'y', 0.07);
      this.k.b('flamed').softBox(X + n * 0.2, O.floor + 0.475, p, 0.46, 0.95, 0.72, 0, C.foot, 0.5, 'y', 0.07);
      this.hit(X, X + n * 0.43, p - 0.36, p + 0.36, 0, H, 'column');
    }
    this.B('plaster', X, X + n * 0.3, z0, z1, H - 0.2, H + 0.02, C.beam);
  }
  /** A framed poster or plate on the plane x = X. */
  poster(i: number, X: number, z: number, n: 1 | -1): void { this.B('wood', X, X + n * 0.045, z - 0.57, z + 0.57, 1.05, 2.67, OC.black); this.pic(this.decal, this.art.posters[i % 4], X + n * 0.045, z, 1.86, 1.04, 1.5, n, 0); }
  /** Seats in a row against the plane x = X, looking towards `n`. */
  seats(X: number, z: number, n: 1 | -1, m = 4): void { const w = m * 0.58; pieceAt(`waiting~${m}~0.58`, X + n * 0.46, O.floor, z, n * Math.PI / 2, 0x3f4347); this.hit(X, X + n * 0.78, z - w / 2, z + w / 2, 0, 0.5, 'prop', 'metal'); }
  /** The desk for passes along the plane x = X: behind it somebody sat, in front (towards `n`) they queued. */
  desk(X: number, z: number, n: 1 | -1, board = true): void {
    const a = X + n * 0.75, b = a + n * 0.72, yaw = n * Math.PI / 2, at = (name: string, x: number, zz: number, h: number, t = 0, c?: number) => pieceAt(name, x, O.floor + h, zz, yaw + t, c);
    at('counter_stone~3.2~0.7~1.095', (a + b) / 2, z, 0, 0, 0x8a6a4c); at('computer', (a + b) / 2 - n * 0.05, z + n * 0.75, 1.095, Math.PI + 0.15); at('files~4~3', (a + b) / 2, z - n * 0.95, 1.095); at('cup_paper~1', (a + b) / 2, z + n * 0.2, 1.095, 1);
    at('chair_orange', X + n * 0.36, z + n * 0.7, 0.006, 0.3); this.hit(a, b, z - 1.6, z + 1.6, 0, 1.1, 'prop', 'wood'); this.pic(this.decal, this.art.tickets, b + n * 0.005, z, 0.66, 1.4, 0.36, n, 0);
    if (!board) return;
    this.B('wood', X, X + n * 0.03, z - 1.5, z + 1.5, 1.5, 2.75, C.cream); for (let i = 0; i < 2; i++) this.pic(this.decal, this.art.photos[i * 3 + 1], X + n * 0.03, z - 0.72 + i * 1.44, 2.12, 1.3, 0.95, n, 0);
  }
  palm(x: number, z: number, s = 1.25): void { pottedPlant(this.kit, x, O.floor + 0.01, z, s, true); this.kit.collision.addCircle(x, z, 0.32, 1.2, 'wood', 'prop', O.floor); }
  /** Group of the lobby; what is printed, glows or is lit by the day goes in as meshes of its own. */
  build(name: string, center: V2, far: THREE.Object3D, seen: (x: number, y: number, z: number, c: THREE.Camera) => boolean): void {
    const k = this.k, off = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    const extra = (b: GeoBuffer, m: () => THREE.Material, n: string) => { if (!b.vertexCount) return; const q = new THREE.Mesh(b.toGeometry(), m()); q.name = `opera:${n}`; q.matrixAutoUpdate = false; q.updateMatrix(); q.castShadow = false; k.extras.push(q); };
    extra(this.decal, () => new THREE.MeshStandardMaterial({ map: this.art.map, roughness: 0.7, ...off }), `${name} decal`);
    extra(this.glow, () => mainsPowered(new THREE.MeshBasicMaterial({ map: this.art.map, ...off })), `${name} screens signs`);
    extra(this.exits, () => new THREE.MeshBasicMaterial({ map: this.art.map, color: new THREE.Color(0.8, 0.8, 0.8), ...off }), `${name} exit signs`);
    extra(this.day, () => dayMaterial(this.kit), `${name} daylight signs`);
    const group = k.build(`opera:${name}`, center, 1e4, far), near = group.levels[0].object;
    group.update = (c: THREE.Camera) => { const m = c.matrixWorld.elements, v = seen(m[12], m[13], m[14], c); near.visible = v; far.visible = !v; };
  }
}

const gate = (x0: number, x1: number, z0: number, z1: number, h = HEAD): THREE.Box3 => new THREE.Box3(new THREE.Vector3(x0, O.floor, z0), new THREE.Vector3(x1, O.floor + h, z1));
/** The doorways between the lobbies and the house. */
const EAST = L.east.doors.map(([a, b]) => gate(65.6, 66.1, a, b)), WEST = L.west.doors.map(([a, b]) => gate(18.3, 19.4, a, b));
const within = (x: number, z: number, r: readonly number[], m = 0.2): boolean => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const inEast = (x: number, z: number): boolean => within(x, z, [59, L.hall[0], 87.6, L.hall[1]]) || within(x, z, [L.east.x0, L.east.z0, L.east.x1, L.east.z1], 0.35) || within(x, z, L.wait), inWest = (x: number, z: number): boolean => within(x, z, [L.west.x0, L.west.z0, L.west.x1 + 0.9, L.west.z1]);
/** Does one look into the rings beside the hall from here (operaFoyer.ts), into the hall itself through the door opposite (opera.ts)? */
export function seesRing(x: number, y: number, z: number, c: THREE.Camera): boolean {
  if (y < 5 || y > 12) return false;
  return inEast(x, z) ? EAST.some((b) => sees(c, b)) : (inWest(x, z) || (x > -8 && x < 24 && z > -40 && z < 18)) && WEST.some((b) => sees(c, b));
}
export function seesHall(x: number, y: number, z: number, c: THREE.Camera): boolean { const [a, b] = L.east.doors[1]; return y > 5 && y < 10 && x > 65 && x < 72.5 && z > a - 4.6 && z < b + 4 && sees(c, EAST[1]); }

export function buildOperaLobbies(kit: WorldKit, art: OperaArt): void { east(kit, art); west(kit, art); }

// ------------------------------------------------------------------------------------------------ east: hall, screens, waiting room, lobby
function east(kit: WorldKit, art: OperaArt): void {
  const o = new Lobby(kit, art), { k } = o, c = kit.collision, { x0, x1, z0, z1, doors } = L.east, [n0, n1] = L.hall, [wx0, , wx1, wz1] = L.wait, top = GJB_EAST.beam1 - O.floor;
  // ---- what is solid round it: the rooms over it, those south of the hall, those between lobby and yard
  c.addPolygon([[59, n0], [E(n0), n0], [E(n1), n1], [59, n1]], top - H, 'concrete', 'bld:gjb_e3', O.floor + H);
  { const e = (z: number): number => gjbcEastX(z) + 0.35, all: V2[] = [[72, n1], [e(n1), n1], [e(22), 22], [72, 22]], add = (p: V2[], a: number, b: number) => c.addPolygon(p, b - a, 'concrete', 'bld:gjb_cafe_top', a);
    add(all, 4.5, O.floor); add(all, O.floor + H, GJB_EAST.beam1); add(rect(72, n1, wx0, 22), O.floor, O.floor + H); add([[wx0, wz1], [e(wz1), wz1], [e(22), 22], [wx0, 22]], O.floor, O.floor + H); add([[wx1, n1], [e(n1), n1], [e(wz1), wz1], [wx1, wz1]], O.floor, O.floor + H); }
  { const lid = O.lid, tag = 'bld:gjb_south', add = (p: V2[], a: number) => c.addPolygon(p, lid - a, 'concrete', tag, O.floor + a), xE = x0 - 0.3;
    add(rect(xE, n1, x1, z1), H); add([[x1, 22.2], [75, 22.2], [75, 39.2], [x1, 39.2]], 0); add(rect(xE, z1, x1, 39.2), 0); }
  // ---- floor: big polished slabs, a darker band along the walls
  k.b('polished').flatPoly([[59, n0], [E(n0), n0], [E(n1), n1], [59, n1]], O.floor + 0.008, C.floor, 1); k.flat('polished', x0 - 0.02, x1, n1, z1, 0.008, C.floor, false, 1); k.flat('polished', wx0, wx1, n1, wz1, 0.008, C.floor, false, 1);
  for (const [a, b, p, q] of [[59.2, 86.5, n0 + 0.35, n0 + 0.6], [x1 - 0.6, x1 - 0.35, n1 + 0.3, z1 - 0.4], [x0 + 0.6, x0 + 0.85, z0 + 0.3, z1 - 0.4]]) k.flat('polished', a, b, p, q, 0.013, shade(C.floor, 0.5));
  o.ceiling(59.05, (z) => E(z) - 0.1, n0 + 0.05, n1, [62, 68.8, 75.6, 82.4], 10); o.ceiling(x0, x1, n1, z1, [69.2], 9); o.ceiling(wx0, wx1, n1, wz1, [83.7], 9);
  // ---- dark blue beams: over the way in, along the walls, across the hall
  for (const [a, b, p, q, d] of [[59.3, 86.8, n0 + 0.05, n0 + 0.3, 0.2], [x1, 86.8, n1 - 0.3, n1, 0.26], [x0, x1, n1 - 0.16, n1 + 0.16, 0.26], [x1 - 0.2, x1 + 0.16, n0 + 0.3, n1 - 0.3, 0.26], [x1 - 0.25, x1, n1, z1, 0.2]]) o.B('plaster', a, b, p, q, H - d, H + 0.06, C.beam);
  // (at the way in the slats end in a white nosing under a dark blue band)
  kit.box('plaster', 58.9, O.floor + H - 0.02, (n0 + z0) / 2, 0.36, 0.13, z0 - n0, 0, C.slat, 0.5); kit.box('plaster', 58.93, O.floor + H + 0.27, (n0 + z0) / 2, 0.3, 0.45, z0 - n0, 0, C.beam, 0.5);
  // ---- north wall: granite, copper lines, a grey door with a pane in it
  o.slabs(62.3, E(n0) - 0.05, n0 + 0.1, -0.1, true); o.B('polished', 59, 59.75, n0, n0 + 0.14, 0, H + 0.2, shade(C.granite, 0.8)); o.B('polished', 59.75, 62.3, n0, n0 + 0.14, 2.35, H + 0.2, shade(C.granite, 0.8));
  for (const [a, b] of [[59.8, 61.0], [61.05, 62.25]]) { o.B('plaster', a, b, n0, n0 + 0.1, 0.01, 2.3, col('#767c84')); const m = a < 60 ? b - 0.3 : a + 0.3; o.B('dark', m - 0.11, m + 0.11, n0 + 0.1, n0 + 0.106, 1.15, 1.95, col('#aebac0')); o.B('dark', a + 0.05, b - 0.05, n0 + 0.1, n0 + 0.105, 0.05, 0.25, col('#9a9fa3')); }
  o.B('dark', 60.98, 61.07, n0 + 0.1, n0 + 0.17, 0.95, 1.25, col('#b9bdc1')); o.hit(59, E(n0), n0 - 0.1, n0 + 0.14, 0, H);
  // ---- the house's corner: granite, then the blue wall with its doors
  o.hit(59, x0, z0, n1, 0, H); o.slabs(59.1, x0, z0, n1 - z0); o.hit(x0 - 0.3, x0, z0, n1, 0, H); o.B('polished', x0 - 0.02, x0, z0 - 0.04, n1, 0, H + 0.2, shade(C.granite, 0.85));
  const P = [-10.72, -5.2, -1.83, 1.54, 4.91, 8.29, 11.66, 15.03, 18.4, 24.9]; o.house(x0, 1, 0.3, z0 + 0.02, z1, doors, [[-1.34, 1.05]], P);
  const over = (r: DecalRect, d: V2, w: number, h: number, hh: number) => { const m = (d[0] + d[1]) / 2; o.B('dark', x0, x0 + 0.05, m - w / 2 - 0.04, m + w / 2 + 0.04, hh - h / 2 - 0.03, hh + h / 2 + 0.03, OC.black); o.pic(o.decal, r, x0 + 0.05, m, hh, w, h, 1, 0); };
  over(art.audiWay, doors[0], 1.5, 0.3, 2.99); over(art.stallsR, doors[1], 1.2, 0.34, 3.0); over(art.stallsR, doors[2], 1.2, 0.34, 3.0);
  [[3.22, 1], [9.98, 3], [16.72, 2]].forEach(([z, i]) => o.poster(i, x0, z, 1)); for (const z of [6.6, 13.35]) { o.B('dark', x0, x0 + 0.05, z - 1.22, z + 1.22, 1.5, 2.0, OC.black); o.pic(o.decal, art.name, x0 + 0.05, z, 1.75, 2.36, 0.4, 1, 0); }
  // ---- the wall of six screens: granite piers, panes of frosted glass, a white board
  const zs = n1; o.hit(x1, wx0, zs - 0.06, zs + 0.3, 0, H); o.B('polished', x1, wx0, zs, zs + 0.06, 0, H + 0.2, OC.slateDk);
  o.slabs(x1, 73.1, zs - 0.12, 0.3); o.slabs(79.95, wx0, zs - 0.12, 0.3); o.B('flamed', x1 - 0.02, x1, zs - 0.16, zs + 0.12, 0.355, H, C.granite); o.B('polished', x1 - 0.03, x1, zs - 0.15, zs + 0.12, 0, 0.34, C.skirt); o.B('polished', 73.1, 79.95, zs - 0.1, zs, 0, 0.34, C.skirt);
  for (const [a, b] of [[73.1, 73.88], [79.17, 79.95]]) { o.B('plaster', a + 0.05, b - 0.05, zs - 0.03, zs, 0.38, H - 0.3, C.frost); for (const x of [a, b - 0.05]) o.B('metal', x, x + 0.05, zs - 0.08, zs, 0.34, H - 0.2, FACE.FRAME); for (const h of [0.34, H - 0.34]) o.B('metal', a, b, zs - 0.08, zs, h, h + 0.05, FACE.FRAME); }
  o.B('plaster', 73.88, 79.17, zs - 0.14, zs, 0.5, 2.95, C.pale); { const w = 0.845, R: (DecalRect | null)[] = [art.posters[0], null, art.posters[2], null, art.posters[1], art.posters[3]];
    R.forEach((r, i) => { const x = 73.93 + i * (w + 0.024) + w / 2; o.B('dark', x - w / 2, x + w / 2, zs - 0.18, zs - 0.14, 0.92, 2.48, OC.black); o.B('metal', x - w / 2 + 0.012, x + w / 2 - 0.012, zs - 0.182, zs - 0.18, 0.935, 2.465, col('#0b0c0e')); if (r) o.pic(o.glow, r, x, zs - 0.182, 1.72, w - 0.04, 1.17, 0, -1, 0.004); }); }
  // ---- the granite pillar, its two lamps
  { const x = 71.3, z = -15.7, a = 0.43; k.b('flamed').softBox(x, O.floor + (0.36 + H) / 2, z, a * 2, H - 0.3, a * 2, 0, C.granite, 0.5, 'y', 0.02); k.b('polished').softBox(x, O.floor + 0.18, z, a * 2 + 0.03, 0.36, a * 2 + 0.03, 0, C.skirt, 0.5, 'y', 0.02); o.hit(x - a, x + a, z - a, z + a, 0, H, 'column');
    o.B('plaster', x - a - 0.02, x + a + 0.02, z - a - 0.02, z + a + 0.02, H - 0.2, H + 0.02, C.beam); for (const [dx, dz] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) { const q = a + 0.05; o.B('dark', x + dx * q - 0.05, x + dx * q + 0.05, z + dz * q - 0.05, z + dz * q + 0.05, 2.2, 2.42, OC.black); } }
  // ---- the waiting room behind its tall panes
  const dr: V2 = [83.5, 85.7]; for (const [a, b] of [[wx0, dr[0]], [dr[1], wx1]] as V2[]) { k.glass.wallQuad([a, zs], [b, zs], O.floor + 0.34, O.floor + H); o.hit(a, b, zs - 0.06, zs + 0.06, 0, H, 'glazing'); o.B('polished', a, b, zs - 0.07, zs + 0.07, 0, 0.34, C.skirt); const m = Math.max(1, Math.round((b - a) / 1.5)); for (let i = 0; i <= m; i++) { const x = a + ((b - a) * i) / m; o.B('metal', x - 0.02, x + 0.02, zs - 0.04, zs + 0.04, 0.34, H, FACE.FRAME); } }
  for (const x of dr) o.B('metal', x - 0.04, x + 0.04, zs - 0.06, zs + 0.06, 0, H, FACE.FRAME); o.B('metal', dr[0], dr[1], zs - 0.05, zs + 0.05, 2.5, 2.58, FACE.FRAME); k.glass.wallQuad([dr[0], zs], [dr[1], zs], O.floor + 2.58, O.floor + H); o.hit(dr[0], dr[1], zs - 0.05, zs + 0.05, 2.5, H, 'glazing'); o.slabs(wx1, E(n1) - 0.02, zs - 0.12, 0.3);
  for (const [a, b, p, q] of [[wx0, wx0 + 0.04, zs + 0.1, wz1], [wx1 - 0.04, wx1, zs + 0.1, wz1], [wx0, wx1, wz1 - 0.04, wz1]]) { o.B('plaster', a, b, p, q, 0, H + 0.2, C.cream); }
  o.B('polished', wx0, wx1, wz1 - 0.06, wz1 - 0.04, 0, 0.3, C.skirt); o.B('polished', wx0 + 0.04, wx0 + 0.06, zs + 0.1, wz1, 0, 0.3, C.skirt); o.B('polished', wx1 - 0.06, wx1 - 0.04, zs + 0.1, wz1, 0, 0.3, C.skirt);
  for (const z of [-8.4, -5.6]) { o.B('wood', wx0 + 0.04, wx0 + 0.08, z - 0.55, z + 0.55, 0, 2.25, shade(C.cream, 0.82)); o.B('dark', wx0 + 0.08, wx0 + 0.085, z + 0.22, z + 0.36, 0.95, 1.95, col('#a9b6bb')); o.B('metal', wx0 + 0.08, wx0 + 0.12, z + 0.42, z + 0.46, 0.9, 1.25, OC.steel); } o.pic(o.decal, art.law, wx0 + 0.04, -7.0, 2.5, 0.9, 0.23, 1, 0, 0.03); o.pic(o.decal, art.notice, wx1 - 0.04, -6.8, 1.7, 0.5, 0.56, -1, 0);
  for (const [x, z, n, r] of [[82.4, -4.1, 3, Math.PI], [84.9, -4.1, 3, Math.PI], [82.6, -6.4, 3, 0], [84.9, -6.4, 2, 0]] as [number, number, number, number][]) { pieceAt(`waiting~${n}~0.58`, x, O.floor, z, r + 0.02 * Math.sin(x * 7), 0x3f4347); o.hit(x - n * 0.3, x + n * 0.3, z - 0.3, z + 0.3, 0, 0.5, 'prop', 'metal'); }
  // ---- the lobby's outer wall: cream over a dark skirting, seats, posters, the desk for passes, fire hose, a shut door
  const xw = x1 - 0.05; o.B('plaster', xw, x1, n1 + 0.12, z1, 0, H + 0.2, C.pale); o.hit(xw, x1 + 0.05, n1, z1, 0, H); o.B('polished', xw - 0.025, xw, n1 + 0.12, z1, 0, 0.3, C.skirt);
  o.desk(xw - 0.03, -5.4, -1); for (const z of [3.6, 11.2, 17.4, 26.4]) o.seats(xw - 0.03, z, -1); for (const [z, i] of [[3.6, 2], [11.2, 0], [26.4, 3]]) o.poster(i, xw, z, -1); for (const z of [-0.2, 7.4, 14.4, 23.4]) o.palm(xw - 0.55, z);
  for (const [a, b] of [[20.1, 21.15], [21.2, 22.25]]) o.B('wood', xw - 0.04, xw, a, b, 0.01, 2.3, shade(C.cream, 0.8)); for (const z of [20.06, 22.3]) o.B('wood', xw - 0.06, xw, z - 0.04, z + 0.04, 0, 2.38, C.amber); o.B('wood', xw - 0.06, xw, 20.02, 22.34, 2.3, 2.38, C.amber); for (const z of [21.05, 21.3]) o.B('metal', xw - 0.09, xw - 0.04, z - 0.02, z + 0.02, 0.9, 1.3, OC.steel);
  o.B('plaster', xw - 0.2, xw, 8.9, 9.6, 0.95, 1.85, C.red); o.B('dark', xw - 0.205, xw - 0.2, 8.98, 9.52, 1.1, 1.75, col('#c9ccd0'));
  for (const z of [6.1, 19.1]) o.B('plaster', x0, x1, z - 0.2, z + 0.2, H - 0.42, H + 0.02, C.pale); // white lintels
  // ---- its far end: a glazed door and a long pane, the day behind them
  { const z = z1, pane = (a: number, b: number, h0: number, h1: number, v: number) => { const q = o.day, p = (x: number, h: number) => q.vert(x, O.floor + h, z - 0.02, 0, 0, -1, 0, 0, new THREE.Color(v, v * 1.01, v * 1.03)); q.quad(p(b, h0), p(a, h0), p(a, h1), p(b, h1)); };
    o.B('plaster', x0, x1, z - 0.01, z + 0.05, 0, H + 0.2, C.pale); o.hit(x0, x1, z - 0.06, z + 0.1, 0, H); for (const [a, b, h0, h1, v] of [[67.1, 68.1, 0.12, 2.3, 0.75], [68.18, 69.18, 0.12, 2.3, 0.82], [67.1, 69.18, 2.42, 3.0, 0.9], [69.7, 71.6, 1.0, 2.3, 0.7]]) { pane(a, b, h0, h1, v); for (const x of [a - 0.03, b + 0.03]) o.B('metal', x - 0.035, x + 0.035, z - 0.07, z, h0 - 0.08, h1 + 0.06, FACE.FRAME); for (const h of [h0 - 0.03, h1 + 0.03]) o.B('metal', a, b, z - 0.07, z, h - 0.035, h + 0.035, FACE.FRAME); }
    for (const x of [68.02, 68.26]) o.B('metal', x - 0.015, x + 0.015, z - 0.12, z - 0.08, 0.85, 1.35, OC.steel); }
  // ---- plants, mats, the ways out
  for (const [x, z, s] of [[86.5, -19.4, 1.2], [86.75, -15.1, 1.15], [86.85, -14.1, 1.3], [86.9, -13.1, 1.1], [86.95, -12.1, 1.25], [87.0, -11.1, 1.15], [86.0, -4.3, 1.2]]) o.palm(x, z, s);
  // clear panes towards the terrace (their frames: eastface.ts)
  const pane: [V2, V2][] = [[[E(n1), n1], [E(L.terrace[1]), L.terrace[1]]], [[E(L.terrace[0]), L.terrace[0]], [E(n0), n0]]]; for (const [a, b] of pane) k.glass.wallQuad(a, b, O.floor, O.floor + H); k.glass.wallQuad([E(L.terrace[1]), L.terrace[1]], [E(L.terrace[0]), L.terrace[0]], O.floor + 2.62, O.floor + H);
  for (const z of L.terrace) o.B('metal', E(z) - 0.06, E(z) + 0.02, z - 0.04, z + 0.04, 0, H, FACE.FRAME); kit.segBox('metal', [E(L.terrace[0]), L.terrace[0]], [E(L.terrace[1]), L.terrace[1]], O.floor + 2.56, O.floor + 2.64, 0.08, FACE.FRAME); c.addPolygon([[E(L.terrace[0]) - 0.1, L.terrace[0]], [E(L.terrace[0]) + 0.1, L.terrace[0]], [E(L.terrace[1]) + 0.1, L.terrace[1]], [E(L.terrace[1]) - 0.1, L.terrace[1]]], H - 2.6, 'metal', 'glazing', O.floor + 2.6);
  o.B('dark', 85.2, 86.9, -17.8, -16.1, 0.008, 0.02, OC.slateDk); o.B('dark', 86.9, 86.93, (L.terrace[0] + L.terrace[1]) / 2 - 0.31, (L.terrace[0] + L.terrace[1]) / 2 + 0.31, 2.7, 3.0, OC.black); o.pic(o.exits, art.exit, 86.9, (L.terrace[0] + L.terrace[1]) / 2, 2.85, 0.56, 0.235, -1, 0); o.pic(o.exits, art.exit, 59.1, -15.6, H - 0.02, 0.5, 0.21, 1, 0, 0.03); { o.B('dark', 68.7, 69.3, n1 + 0.17, n1 + 0.2, H - 0.3, H - 0.02, OC.black); o.pic(o.exits, art.exit, 69, n1 + 0.2, H - 0.16, 0.56, 0.235, 0, 1); }
  const far = new THREE.Group(); { const b = new GeoBuffer({ color: true }); b.box(59.4, O.floor + 1.6, (L.way[0] + L.way[1]) / 2, 0.05, 3.2, L.way[1] - L.way[0], 0, col('#3a3936')); const m = new THREE.Mesh(b.toGeometry(), kit.material('dark')); m.name = 'opera:lobby far decal'; far.add(m);
    const g = new GeoBuffer({ color: true }); for (const [a, q] of [...pane, [pane[0][1], pane[1][0]]] as [V2, V2][]) g.wallQuad(a, q, O.floor, O.floor + H, col('#2b343b'), 1, true); const w = new THREE.Mesh(g.toGeometry(), kit.material('glass')); w.name = 'opera:hall far decal'; far.add(w); }
  const gap = new THREE.Box3(new THREE.Vector3(58.9, O.floor, L.way[0]), new THREE.Vector3(59.1, O.floor + 3.3, L.way[1])), out = new THREE.Box3(new THREE.Vector3(86.8, O.floor, n0), new THREE.Vector3(88, O.floor + H, n1)), [a1, b1] = doors[1];
  o.build('lobby east', [70, 5], far, (x, y, z, cam) => inEast(x, z) ? y > 5.5 && y < 12 : (x < 59 && x > 14 && z > -62 && z < -10 && y > 5.5 && y < 20 && sees(cam, gap)) || (x >= 87.2 && x < 116 && y > 3 && y < 20 && x - 87.2 > 0.1 * Math.abs(z + 15) - 0.5 && sees(cam, out))
    || (y > 5.5 && y < 11 && x < 66 && z > -10 && z < 36.5 && (x > 57 ? EAST.some((q) => sees(cam, q)) : x > 26 && z > a1 - 0.6 - 0.42 * (58.7 - x) && z < b1 + 0.24 * (58.7 - x) && sees(cam, EAST[1]))));
}

// ------------------------------------------------------------------------------------------------ west: a low glazed lobby on the inner court
function west(kit: WorldKit, art: OperaArt): void {
  const o = new Lobby(kit, art), { k } = o, c = kit.collision, { x0, x1, z0, z1, doors, way, court } = L.west, y = O.floor, roof = H + 0.34;
  k.flat('polished', x0, x1 + 0.02, z0, z1, 0.02, C.floor, false, 1); k.flat('polished', x1 - 0.85, x1 - 0.6, z0 + 0.3, z1 - 0.3, 0.025, shade(C.floor, 0.5)); k.flat('polished', x0 + 0.4, x0 + 0.65, z0 + 0.3, z1 - 0.3, 0.025, shade(C.floor, 0.5));
  o.ceiling(x0 + 0.1, x1, z0 + 0.1, z1 - 0.1, [15.4], 9);
  // ---- the house's wall; between it and the block everything is solid
  const P = [-13.9, -10.8, -5.2, -2.1, 1.0, 6.6, 9.85, 13.1]; o.house(x1, -1, 0.9, -10, z1, doors, [], P.slice(1)); o.hit(x1, 19.8, z0, -10, 0, H + 0.3, 'bld:gjb_south'); o.B('plaster', x1, x1 + 0.1, z0, -10, 0, H + 0.2, C.blue); o.B('polished', x1 - 0.03, x1, z0, -10.6, 0, 0.16, C.skirt); o.B('plaster', x1 - 0.3, x1, z0, -10, H - 0.2, H + 0.02, C.beam);
  k.b('plaster').softBox(x1 - 0.19, y + (0.95 + H + 0.1) / 2, P[0], 0.42, H - 0.85, 0.66, 0, C.blueLt, 0.5, 'y', 0.07); k.b('flamed').softBox(x1 - 0.2, y + 0.475, P[0], 0.46, 0.95, 0.72, 0, C.foot, 0.5, 'y', 0.07); o.hit(x1 - 0.43, x1, P[0] - 0.36, P[0] + 0.36, 0, H, 'column');
  const over = (r: DecalRect, d: V2, w: number, h: number) => { const m = (d[0] + d[1]) / 2; o.B('dark', x1 - 0.05, x1, m - w / 2 - 0.04, m + w / 2 + 0.04, 3 - h / 2 - 0.03, 3 + h / 2 + 0.03, OC.black); o.pic(o.decal, r, x1 - 0.05, m, 3, w, h, -1, 0); };
  over(art.audiWay, doors[0], 1.5, 0.3); over(art.stallsL, doors[1], 1.2, 0.34);
  [[-12.35, 3], [-0.55, 0], [8.2, 2], [14.5, 1]].forEach(([z, i]) => o.poster(i, x1, z, -1)); o.B('dark', x1 - 0.05, x1, -4.86, -2.44, 1.5, 2.0, OC.black); o.pic(o.decal, art.name, x1 - 0.05, -3.65, 1.75, 2.34, 0.4, -1, 0); o.seats(x1 - 0.03, 11.5, -1);
  // ---- the fronts: cream piers, panes in dark frames, ways in from the colonnade (north) and from the court
  const FR = FACE.FRAME, pier = (x: number, z: number, w: number, d: number) => { kit.box('clad', x, y + H / 2, z, w, H, d, 0, FACE.CREAM ?? C.pale, 0.5); kit.box('polished', x, y + 0.17, z, w + 0.03, 0.34, d + 0.03, 0, FACE.BLACK, 0.5); c.addPolygon(rect(x - w / 2, z - d / 2, x + w / 2, z + d / 2), H, 'concrete', 'column', y); };
  /** panes from a to b along one axis at `p` on the other; `door`: that stretch stays open below the head */
  const front = (along: 'x' | 'z', p: number, a: number, b: number, door?: V2) => {
    const at = (s: number): V2 => (along === 'x' ? [s, p] : [p, s]), bar = (s0: number, s1: number, h0: number, h1: number, t = 0.08) => { const q0 = at(s0), q1 = at(s1); kit.segBox('metal', q0, q1, y + h0, y + h1, t, FR); }, post = (s: number, h = 0) => bar(s - 0.03, s + 0.03, h, H, 0.1);
    const run = (s0: number, s1: number, h0: number) => { if (s1 - s0 < 0.1) return; const q0 = at(s0), q1 = at(s1); k.glass.wallQuad(q0, q1, y + h0, y + H); const g = farG; g.wallQuad(q0, q1, y + h0, y + H, col('#2b343b'), 1, true); if (!h0) { c.addPolygon(along === 'x' ? rect(s0, p - 0.06, s1, p + 0.06) : rect(p - 0.06, s0, p + 0.06, s1), H, 'metal', 'glazing', y); bar(s0, s1, 0, 0.12, 0.12); bar(s0, s1, 2.58, 2.64); } const n = Math.max(1, Math.round((s1 - s0) / 1.35)); for (let i = 0; i <= n; i++) post(s0 + ((s1 - s0) * i) / n, i % n ? h0 : 0); };
    if (door) { run(a, door[0], 0); run(door[1], b, 0); run(door[0], door[1], HEAD); bar(door[0], door[1], HEAD - 0.06, HEAD + 0.02, 0.12); c.addPolygon(along === 'x' ? rect(door[0], p - 0.05, door[1], p + 0.05) : rect(p - 0.05, door[0], p + 0.05, door[1]), H - HEAD, 'metal', 'glazing', y + HEAD); } else run(a, b, 0);
    bar(a, b, H - 0.1, H, 0.12);
  };
  const farG = new GeoBuffer({ color: true }), n = 7, w = 0.46, Z = (i: number): number => z0 + w / 2 + ((z1 - z0 - w) * i) / n;
  for (let i = 0; i <= n; i++) { pier(x0 + 0.18, Z(i), 0.36, w); if (i < n) { const a = Z(i) + w / 2, b = Z(i + 1) - w / 2, m = (court[0] + court[1]) / 2; front('z', x0 + 0.14, a, b, m > a && m < b ? [Math.max(a, court[0]), Math.min(b, court[1])] : undefined); } }
  front('x', z0 + 0.14, x0 + 0.36, x1, way); front('x', z1 - 0.14, x0 + 0.36, x1); pier(x1 + 0.72, z0 + 0.2, 1.44, 0.4);
  // ---- its roof: a dark sheet roof over a pale edge beam, a gutter on the court's side
  const R: V2[] = [[x0 - 0.35, z0 - 0.35], [19.84, z0 - 0.35], [19.84, -10], [19, -10], [18.52, z1], [18.52, z1 + 0.3], [x0 - 0.35, z1 + 0.3]];
  c.addPolygon(R, 0.5, 'concrete', 'bld:gjb_south', y + H); kit.buf('plaster', 15, 0).flatPoly(R, y + H + 0.02, C.pale, 0.5, true);
  for (const [a, b] of [[[19.84, z0 - 0.35], [x0 - 0.35, z0 - 0.35]], [[x0 - 0.35, z0 - 0.35], [x0 - 0.35, z1 + 0.3]], [[x0 - 0.35, z1 + 0.3], [18.52, z1 + 0.3]]] as [V2, V2][]) { kit.segBox('clad', a, b, y + H, y + roof + 0.14, 0.14, C.pale, 0, 0, 0.5); kit.segBox('metal', a, b, y + roof + 0.14, y + roof + 0.18, 0.2, C.sheet); }
  const rf = kit.buf('metal', 15, 0), h = (x: number): number => y + roof + 0.02 + 0.035 * (x - x0), sheet = (xa: number, xb: number, za: number, zb: number) => { const p = (x: number, z: number) => rf.vert(x, h(x), z, -0.035, 1, 0, x * 0.5, z * 0.5, shade(C.sheet, 0.9)); rf.quad(p(xa, zb), p(xb, zb), p(xb, za), p(xa, za)); };
  sheet(x0 - 0.28, 19.8, z0 - 0.28, -10); sheet(x0 - 0.28, 19, -10, z1 + 0.24); // falls towards the court, a rib every 34 cm
  for (let x = x0 - 0.1; x < 19.7; x += 0.34) { const b = x < 18.5 ? z1 + 0.24 : -10; kit.box('metal', x, h(x) + 0.02, (z0 - 0.28 + b) / 2, 0.07, 0.07, b - z0 + 0.28, 0, shade(C.sheet, 0.95 + 0.12 * hash(x))); }
  // ---- inside: the desk for passes, seats and plants along the panes
  o.desk(x0 + 0.34, -10.2, 1, false);
  for (const z of [-4.0, 0.4, 9.3]) o.seats(x0 + 0.42, z, 1); for (const z of [-13.7, -7.1, -1.8, 2.6, 12.2, 15.1]) o.palm(x0 + 0.75, z); o.B('dark', way[0] + 0.1, way[1] - 0.1, z0 + 0.3, z0 + 1.7, 0.02, 0.032, OC.slateDk);
  { const m = (way[0] + way[1]) / 2, q = (court[0] + court[1]) / 2; o.B('dark', m - 0.31, m + 0.31, z0 + 0.17, z0 + 0.2, HEAD + 0.13, HEAD + 0.43, OC.black); o.B('dark', x0 + 0.17, x0 + 0.2, q - 0.31, q + 0.31, HEAD + 0.13, HEAD + 0.43, OC.black); }
  o.pic(o.exits, art.exit, (way[0] + way[1]) / 2, z0 + 0.2, HEAD + 0.28, 0.56, 0.235, 0, 1); o.pic(o.exits, art.exit, x0 + 0.2, (court[0] + court[1]) / 2, HEAD + 0.28, 0.56, 0.235, 1, 0);
  const far = new THREE.Group(); { const m = new THREE.Mesh(farG.toGeometry(), kit.material('glass')); m.name = 'opera:lobby west far decal'; m.matrixAutoUpdate = false; m.updateMatrix(); far.add(m); }
  const box = new THREE.Box3(new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y + H, z1));
  o.build('lobby west', [15.5, 0.5], far, (x, yy, z, cam) => yy > 4.5 && (inWest(x, z) ? yy < 12 : (x < 19.9 && yy < 24 && Math.hypot(x - 15.5, z - 0.5) < 48 && sees(cam, box)) || (x >= 19.9 && x < 40 && z < -14.7 && z > -45 && yy < 20 && sees(cam, box)) || (x > 19 && x < 27 && z > -10 && z < 10.3 && yy < 11 && WEST.some((q) => sees(cam, q)))));
}
