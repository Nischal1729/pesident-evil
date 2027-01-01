import * as THREE from 'three';
import type { SurfaceKind } from '../core/Events';
import { BayWall, parapetFace, roofPiece, type ShellCtx } from './bayfacade';
import { topDecals, type DecalRect } from './beTopArt';
import { GeoBuffer, InteriorKit, PlanFrame } from './buildings';
import { col, type DetailKey, type WorldKit } from './kit';
import { BE_FRAME, BE_SHELL, bePt, type V2 } from './layout';
import { mainsPowered, worldUniforms } from './materials';

/**
 * The BE block's 13th floor and roof. Plan: the floor's own board "SOL SAC" (2021 walk 5:08, 2023 walk 15:45), scaled to the
 * 80 m outline; looks: 2021 walk 5:08–6:58; roofs: the 2026 satellite picture (reference/BE_NOTES.md §11).
 *
 *            south bar (panels) │ corridor │ 1407 canteen        │ wash room, stair, kitchen │ (north part ends at d 34.7)
 *                               │          │ glazed court        │ 1409 reading room         │ 1410 faculty zone
 *                               │  stairs  │                     │ 1408 House of SAC         │ glazed court      │ corridor │ panels
 *                               │          │ 1401–1406 gazebos   │ lifts, gallery (tower)    │ 1411 SOL Stand    │  stairs  │
 *
 * Local heights here are metres above the floor (y 46.05). Three sets of buffers: `out` is always drawn (roofs, outer walls,
 * canopies, lattices, louvres: what the campus sees), `near` only while the camera is up here, `far` only while it is not
 * (opaque stand-ins for the court roofs). Collision is registered the way things stand, so the nav graph carries the floor;
 * the lift's box (layout.ts BE_LIFT) stays empty, its cabin and doors are made by src/world/lift.ts.
 */
const B = BE_SHELL, P = bePt, Y = B.top, SEED = 317;
const F = new PlanFrame(BE_FRAME.origin as V2, BE_FRAME.s as V2, BE_FRAME.d as V2);
/** Heights of the middle bar above the floor. */
export const BE_HALL = { ceil: 6.3, roof: 6.6, low: 2.9, gallery: 3.1 };
/** Windows of the tower head: [sill y (world), height, width], seven of each. */
export const BE_TOWER_WINDOWS: [number, number, number][] = [[B.tower.top - 3.5, 2.4, 1.3], [B.tower.top - 5.6, 0.75, 1.1], [B.tower.top - 8.4, 1.6, 1.2]];

/** Inner face and thickness of the middle bar's side walls, the corridors' walls, the line between courts and west rooms. */
const M = { s: 9.22, t: 0.23 }, K = { s0: 25.2, s1: 29.35, t: 0.25, h: 2.75, roof: 3.0 }, COURT = { d0: 11, d1: 24.2, eave: 3.0, ridge: 4.5 };
const LIFTS = { s0: 6.1, d0: 1.9, d1: 10.6 }, GAL = 4.6, READ = { s: 6.2, d1: 34.7 }, LOBBY = { d0: 34.95, d1: 37.5 }, END = 45.85;

const C = {
  cream: col('#e6d2bb'), white: col('#eceae4'), ceiling: col('#f0efea'), tile: col('#a5a29d'), joint: col('#7f7b74'), hall: col('#cfccc3'), concrete: col('#a9a49a'), dado: col('#7b7c7d'),
  steel: col('#8f99a1'), frame: col('#dfe1de'), gutter: col('#dcdcd6'), slat: col('#c9ccce'), lattice: col('#59636c'), rail: col('#24272b'), panel: col('#1b2a4a'), under: col('#8b969d'), glass: col('#8fa398'),
  black: col('#1b1d20'), red: col('#b31626'), blue: col('#6ea2cf'), mahogany: col('#5a2a1a'), wood: col('#6d3d25'), glassTop: col('#b9cbc6'), maroon: col('#6d1f2a'), terracotta: col('#b4552c'), brass: col('#8d7340'),
  leaf: col('#4d7a34'), leafDark: col('#35562b'), kiosk: col('#8e979e'), dark: col('#17191c'), turf: col('#4d8a33'), steelBright: col('#b9bfc4'), brick: col('#9c5a41'), pale: col('#cfc8b4'), cushion: col('#26282b'),
};

/** Writes into the kit's always-drawn buffers instead of an interior of its own. */
class OuterKit extends InteriorKit {
  // (few materials, each is a draw call for the whole campus)
  override b(key: DetailKey): GeoBuffer { const c = P(0, 22); return this.kit.buf(key === 'white' || key === 'dark' ? 'paint' : key === 'granite' ? 'polished' : key === 'concrete' ? 'plaster' : key, c[0], c[1]); }
}
/** Shows its first level while the camera is up on the roof, the second one otherwise. */
class RoofLOD extends THREE.LOD {
  override update(camera: THREE.Camera): void {
    const e = camera.matrixWorld.elements, c = P(0, 22), up = e[13] > Y - 8 && Math.hypot(e[12] - c[0], e[14] - c[1]) < 130;
    this.levels[0].object.visible = up; this.levels[1].object.visible = !up;
  }
}

/** Side view of a canteen chair: [z, height, half width], lip of the seat to top of the back. */
const CHAIR: [number, number, number][] = [[0.225, 0.425, 0.2], [0.17, 0.45, 0.22], [-0.08, 0.437, 0.22], [-0.17, 0.47, 0.215], [-0.2, 0.56, 0.18], [-0.225, 0.68, 0.205], [-0.262, 0.83, 0.2], [-0.27, 0.855, 0.17]];
const DARKER = { red: C.red.clone().multiplyScalar(0.72), black: C.black };

type Axis = 's' | 'd';
type Face = 's+' | 's-' | 'd+' | 'd-';
const NORMAL: Record<Face, [number, number]> = {
  's+': [BE_FRAME.s[0], BE_FRAME.s[1]], 's-': [-BE_FRAME.s[0], -BE_FRAME.s[1]], 'd+': [BE_FRAME.d[0], BE_FRAME.d[1]], 'd-': [-BE_FRAME.d[0], -BE_FRAME.d[1]],
};

export function buildBETop(ctx: ShellCtx): void {
  const { kit } = ctx, cl = kit.collision;
  const out = new OuterKit(kit, F), near = new InteriorKit(kit, F), far = new InteriorKit(kit, F);
  near.alias = { paint: 'plaster', stone: 'plaster', glass: 'dark', concrete: 'plaster' };
  far.alias = {};
  const roofGlass = new GeoBuffer(), leaves = new GeoBuffer(), decal = new GeoBuffer(), glow = new GeoBuffer(), day = new GeoBuffer({ color: true });
  const art = topDecals();

  // ---------------------------------------------------------------- helpers (local heights)
  const box = (k: InteriorKit, key: DetailKey, s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, c: THREE.Color) => k.fbox(key, s0, Y + y0, d0, s1, Y + y1, d1, c, 0.5);
  const solid = (s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, tag = 'wall', surface: SurfaceKind = 'concrete') => cl.addPolygon(F.rect(Math.min(s0, s1), Math.min(d0, d1), Math.max(s0, s1), Math.max(d0, d1)), y1 - y0, surface, tag, Y + y0);
  /** Wall with its faces at p0 and p1, running a0…a1 along the other axis; openings [from, to, sill, head]. */
  const wall = (k: InteriorKit | null, key: DetailKey, along: Axis, p0: number, p1: number, a0: number, a1: number, y0: number, y1: number, c: THREE.Color, ops: [number, number, number, number][] = [], hit = true) => {
    const piece = (a: number, b: number, lo: number, hi: number) => {
      if (b - a < 0.01 || hi - lo < 0.01) return;
      const r: [number, number, number, number] = along === 's' ? [a, b, p0, p1] : [p0, p1, a, b];
      if (k) box(k, key, ...r, lo, hi, c);
      if (hit) solid(...r, lo, hi);
    };
    let a = a0;
    for (const [u, v, lo, hi] of ops.slice().sort((p, q) => p[0] - q[0])) { piece(a, u, y0, y1); piece(u, v, y0, Math.min(lo, y1)); piece(u, v, Math.max(hi, y0), y1); a = v; }
    piece(a, a1, y0, y1);
  };
  const v3 = (s: number, d: number, y: number): [number, number, number] => { const p = P(s, d); return [p[0], Y + y, p[1]]; };
  const beam = (k: InteriorKit, key: DetailKey, a: [number, number, number], b: [number, number, number], w: number, h: number, c: THREE.Color) => k.b(key).beam(v3(...a), v3(...b), w, h, c);
  const post = (k: InteriorKit, key: DetailKey, s: number, d: number, r: number, y0: number, h: number, c: THREE.Color, seg = 10) => { const p = P(s, d); k.b(key).cylinder(p[0], Y + y0, p[1], r, h, seg, c); };
  const floor = (k: InteriorKit, key: DetailKey, s0: number, s1: number, d0: number, d1: number, y: number, c: THREE.Color, down = false) => k.fflat(key, [[s0, d0], [s1, d0], [s1, d1], [s0, d1]], Y + y, c, 0.5, down);
  /** Picture from the floor's own atlas on a wall, centred at (s, d, y), seen from `face`. */
  const pic = (b: GeoBuffer, r: DecalRect, s: number, d: number, y: number, w: number, h: number, face: Face, off = 0.012) => {
    const [nx, nz] = NORMAL[face], q = P(s, d), x = q[0] + nx * off, z = q[1] + nz * off, rx = nz * w / 2, rz = -nx * w / 2, y0 = Y + y - h / 2, y1 = Y + y + h / 2;
    b.quad(b.vert(x - rx, y0, z - rz, nx, 0, nz, r[0], r[1]), b.vert(x + rx, y0, z + rz, nx, 0, nz, r[2], r[1]), b.vert(x + rx, y1, z + rz, nx, 0, nz, r[2], r[3]), b.vert(x - rx, y1, z - rz, nx, 0, nz, r[0], r[3]));
  };
  /** A bright window seen from inside: daylight behind slatted blinds (drawn on both walls of a real opening). */
  const blind = (s: number, d: number, y: number, w: number, h: number, face: Face, pitch = 0.09) => {
    const [nx, nz] = NORMAL[face], q = P(s, d), rx = nz * w / 2, rz = -nx * w / 2;
    for (let k = 0; k * pitch < h; k++) {
      const a = Y + y - h / 2 + k * pitch, b = Math.min(a + pitch * 0.86, Y + y + h / 2), c = col('#e9edf0').multiplyScalar(0.82 + 0.18 * ((k * 7) % 5) / 4);
      day.quad(day.vert(q[0] - rx, a, q[1] - rz, nx, 0, nz, 0, 0, c), day.vert(q[0] + rx, a, q[1] + rz, nx, 0, nz, 1, 0, c), day.vert(q[0] + rx, b, q[1] + rz, nx, 0, nz, 1, 1, c), day.vert(q[0] - rx, b, q[1] - rz, nx, 0, nz, 0, 1, c));
    }
  };
  /** Places boxes in the frame of a piece of furniture at (s, d): x to its right, z to its front, turned by yaw. */
  const piece = (k: InteriorKit, s: number, d: number, yaw: number) => {
    const p = P(s, d), r = F.rot + yaw, cs = Math.cos(r), sn = Math.sin(r);
    return (key: DetailKey, x: number, y: number, z: number, w: number, h: number, l: number, c: THREE.Color) => k.b(key).box(p[0] + x * cs + z * sn, Y + y, p[1] - x * sn + z * cs, w, h, l, r, c, 0.5);
  };
  const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  /** Steel leaf or wooden door, shut. */
  const door = (s: number, d: number, face: Face, w: number, h: number, c: THREE.Color, key: DetailKey = 'wood') => {
    const along: Axis = face[0] === 's' ? 'd' : 's', sg = face[1] === '+' ? 1 : -1, r = (a: number, b: number, t0: number, t1: number): [number, number, number, number] => along === 's' ? [s + a, s + b, d + Math.min(t0 * sg, t1 * sg), d + Math.max(t0 * sg, t1 * sg)] : [s + Math.min(t0 * sg, t1 * sg), s + Math.max(t0 * sg, t1 * sg), d + a, d + b];
    box(near, key, ...r(-w / 2, w / 2, 0, 0.03), 0, h, c);
    for (const e of [-w / 2 - 0.05, w / 2 + 0.05]) box(near, key, ...r(e - 0.05, e + 0.05, 0, 0.06), 0, h + 0.1, c);
    box(near, key, ...r(-w / 2, w / 2, 0, 0.06), h, h + 0.1, c);
    return r;
  };

  // ================================================================ floors
  for (const sg of [1, -1]) {
    const lim = sg > 0 ? B.dM : B.dN, e = sg > 0 ? 36.4 : 26.6;
    floor(out, 'polished', sg * (M.s + M.t), sg * K.s0, 0, lim, 0.004, C.tile);
    floor(out, 'polished', sg * K.s0, sg * (K.s1 + 0.2), 5.6, e, 0.004, C.concrete);
    // the joints of the big tiles, two metres by one
    for (let s = 10.4; s < K.s0; s += 1.2) floor(near, 'granite', sg * s - 0.005, sg * s + 0.005, 0.3, lim - 0.3, 0.008, C.joint);
    for (let d = 0.9; d < lim - 0.3; d += 1.2) floor(near, 'granite', Math.min(sg * (M.s + M.t), sg * K.s0), Math.max(sg * (M.s + M.t), sg * K.s0), d - 0.005, d + 0.005, 0.008, C.joint);
  }
  floor(near, 'polished', -B.tower.s + 0.3, B.tower.s - 0.3, B.tower.d0 + 0.3, 5.2, 0.004, C.hall);
  floor(near, 'polished', -M.s, M.s, 5.2, LOBBY.d1, 0.004, C.hall);
  floor(near, 'granite', -M.s, M.s, LOBBY.d1, END, 0.004, C.tile);
  for (let d = -1.2; d < 24; d += 1.2) floor(near, 'polished', -M.s, M.s, d - 0.004, d + 0.004, 0.007, C.concrete);
  for (let s = -8.4; s < 9; s += 1.2) floor(near, 'polished', s - 0.004, s + 0.004, -2, 24, 0.007, C.concrete);
  // the two bars of solar panels stay a plain roof
  for (const r of [[B.s0, -(K.s1 + 0.2), 0, B.dN], [K.s1 + 0.2, B.s1, 0, B.dM], [B.sm1, B.s1, B.dM, B.dS]]) roofPiece(ctx, F.rect(r[0], r[2], r[1], r[3]), Y, SEED);

  // ================================================================ edges: parapets, copings, railings
  const edge = (a: [number, number], b: [number, number], y1: number) => {
    const p = P(...a), q = P(...b), w = new BayWall(ctx, p, q, 'bblock', { floorH: B.fh, top: B.par, seed: SEED });
    parapetFace(ctx, w.at(w.len, -0.25), w.at(0, -0.25), Y, y1, SEED);
    w.box('concrete', w.len / 2, -0.11, y1, y1 + 0.07, w.len + 0.1, 0.36, col('#cfc4b0'));
    if (y1 < B.par) w.plain(0, w.len, Y, y1);
    cl.addPolygon([w.at(0, 0), w.at(w.len, 0), w.at(w.len, -0.28), w.at(0, -0.28)], y1 - Y, 'concrete', 'wall', Y);
  };
  const par = B.par - 0.4, T = B.tower;
  edge([B.s1, 0], [T.s, 0], B.par); edge([-T.s, 0], [B.s0, 0], B.par); edge([B.s0, 0], [B.s0, B.dN], B.par); edge([B.s1, B.dS], [B.s1, 0], B.par);
  edge([B.s0, B.dN], [B.sm0, B.dN], B.par); edge([K.s0, B.dM], [B.sm1, B.dM], par); edge([M.s + M.t, B.dM], [K.s0, B.dM], par); edge([B.sm1, B.dM], [B.sm1, B.dS], par); edge([B.sm1, B.dS], [B.s1, B.dS], par);
  // a brick plinth one step high along the east parapet of the open terrace, with a railing on the coping
  const h = B.par - Y;
  for (const [s0, s1] of [[14.6, 20.9]]) {
    box(out, 'plaster', s0, s1, 0.26, 1.15, 0, 0.36, C.brick); box(out, 'granite', s0 - 0.04, s1 + 0.04, 0.26, 1.2, 0.36, 0.4, C.tile); solid(s0, s1, 0.26, 1.2, 0, 0.4, 'landing');
  }
  for (let y = 0.5; y < 2.55; y += 0.2) box(out, 'paint', 14.5, 20.95, 0.3, 0.36, y, y + 0.085, C.slat); // louvred fence over the planter (6:53), open enough to see the city
  for (const s of [14.55, 16.7, 18.8, 20.9]) box(out, 'metal', s - 0.04, s + 0.04, 0.36, 0.44, 0.4, 2.62, C.steel);
  solid(14.5, 20.95, 0.26, 0.44, 0.4, 2.62);
  for (const [s0, s1, d] of [[-25.2, -10.4, 0.12]]) {
    for (let s = s0; s <= s1 + 0.01; s += (s1 - s0) / Math.round((s1 - s0) / 1.5)) box(out, 'metal', s - 0.025, s + 0.025, d - 0.025, d + 0.025, h, h + 0.55, C.rail);
    for (const y of [0.28, 0.52]) box(out, 'metal', s0, s1, d - 0.02, d + 0.02, h + y, h + y + 0.04, C.rail);
  }

  // ================================================================ middle bar: outer walls, roof, tower lining
  const cream = C.cream, hc = BE_HALL.ceil, hr = BE_HALL.roof;
  const doorsS: [number, number, number, number][] = [[11.2, 13.3, 0, 2.3], [21.3, 23.4, 0, 2.3], [35.1, 37.3, 0, 2.3], [43.4, 45.5, 0, 2.3]];
  const doorsN: [number, number, number, number][] = [[11.2, 13.3, 0, 2.3], [21.3, 23.4, 0, 2.3], [25, 27.1, 0, 2.3]];
  const high: [number, number, number, number][] = [[14.3, 15.5, 4.3, 5.8], [16.1, 17.3, 4.3, 5.8], [17.9, 19.1, 4.3, 5.8], [19.7, 20.9, 4.3, 5.8]];
  wall(out, 'plaster', 'd', M.s + 0.02, M.s + M.t, 5.2, B.dM - 0.02, 0, hc, cream, [...doorsS, ...high]);
  wall(out, 'plaster', 'd', -M.s - M.t, -M.s - 0.02, 5.2, B.dN - 0.1, 0, hc, cream, [...doorsN, ...high]);
  wall(out, 'plaster', 'd', B.sm0 + 0.02, -M.s - 0.02, B.dN - 0.1, B.dM - 0.02, 0, hc, cream);
  wall(out, 'plaster', 's', END, B.dM - 0.02, B.sm0 + 0.02, M.s + 0.02, 0, hc, cream);
  { // the outer skin over the facade below
    const fac = { floorH: B.fh, top: Y + hr, seed: -SEED };
    for (const [a, b] of [[[B.sm0, B.dN], [B.sm0, B.dM]], [[B.sm0, B.dM], [M.s + M.t, B.dM]]] as [V2, V2][]) { const w = new BayWall(ctx, P(...a), P(...b), 'bblock', fac); w.plain(0, w.len, Y, Y + hr); w.box('concrete', w.len / 2, -0.05, Y + hr, Y + hr + 0.1, w.len + 0.1, 0.5, col('#cfc4b0')); }
  }
  // inside: white linings with the same openings
  for (const [sg, doors] of [[1, doorsS], [-1, doorsN]] as const) {
    wall(near, 'white', 'd', Math.min(sg * M.s, sg * (M.s + 0.02)), Math.max(sg * M.s, sg * (M.s + 0.02)), 5.2, END, 0, hc, C.white, [...doors, ...high], false);
    for (const [a, b, y0, y1] of high) {
      blind(sg * (M.s + 0.1), (a + b) / 2, (y0 + y1) / 2, b - a, y1 - y0, sg > 0 ? 's-' : 's+');
      box(out, 'glass', ...(sg > 0 ? [M.s + 0.12, M.s + 0.16] : [-M.s - 0.16, -M.s - 0.12]) as [number, number], a, b, y0, y1, col('#5d6a70'));
      for (const e of [a, (a + b) / 2, b]) box(out, 'paint', sg * (M.s + 0.2) - 0.03, sg * (M.s + 0.2) + 0.03, e - 0.03, e + 0.03, y0, y1, C.frame);
    }
    // wooden frames round the doors, both sides of the wall
    for (const [a, b, , y1] of doors) for (const at of [M.s, M.s + M.t]) {
      const r = (d0: number, d1: number, y0: number, yy: number) => box(near, 'wood', sg * at - 0.03, sg * at + 0.03, d0, d1, y0, yy, C.wood);
      r(a - 0.1, a, 0, y1 + 0.1); r(b, b + 0.1, 0, y1 + 0.1); r(a, b, y1, y1 + 0.1);
    }
    // louvred vents high up on the court and canteen side
    for (const d of sg > 0 ? [24.62, 34.08] : [29.6]) { // (either side of the letters, from their top edge up)
      const f = sg * (M.s + M.t), b = (o0: number, o1: number): [number, number] => (sg > 0 ? [f + o0, f + o1] : [f - o1, f - o0]);
      box(out, 'dark', ...b(-0.05, 0.03), d - 0.5, d + 0.5, 3.2, 5.05, col('#7f7a70')); box(out, 'paint', ...b(-0.04, 0.15), d - 0.03, d + 0.03, 3.2, 5.05, col('#8d8677'));
      for (let k = 0; k < 18; k++) box(out, 'paint', ...b(-0.03, 0.09), d - 0.485, d + 0.485, 3.22 + k * 0.1, 3.26 + k * 0.1, col('#a79f90'));
    }
  }
  box(out, 'concrete', B.sm0 + 0.05, M.s + M.t + 0.04, 5.0, B.dM - 0.05, hc, hr, C.frame);
  roofPiece(ctx, F.rect(B.sm0, 5.2, M.s + M.t, B.dM), Y + hr + 0.01, SEED);
  solid(B.sm0, M.s + M.t, 5.0, B.dM, hc, hr, 'roof');
  floor(near, 'white', -M.s, M.s, 5.2, READ.d1, hc - 0.01, C.ceiling, true);
  // the tower's head: front and sides with their windows, ceiling
  {
    const rows = BE_TOWER_WINDOWS.map(([y, hh, w]) => [Math.max(0, y - Y), y + hh - Y, w] as const).sort((a, b) => a[0] - b[0]), top = T.top - Y - 0.8, d0 = T.d0 + 0.02, d1 = T.d0 + 0.3, S = T.s - 0.3;
    let y = 0;
    const at = (k: number) => (k - 3) * 2.72;
    for (const [lo, hi, w] of rows) {
      if (lo > y) wall(near, 'white', 's', d1 - 0.06, d1, -S, S, y, lo, C.white, [], false);
      wall(near, 'white', 's', d1 - 0.06, d1, -S, S, lo, hi, C.white, Array.from({ length: 7 }, (_, k) => [at(k) - w / 2, at(k) + w / 2, lo, hi] as [number, number, number, number]), false);
      for (let k = 0; k < 7; k++) blind(at(k), d1 - 0.05, (lo + hi) / 2, w, hi - lo, 'd+', 0.075);
      y = hi;
    }
    wall(near, 'white', 's', d1 - 0.06, d1, -S, S, y, top, C.white, [], false);
    solid(-T.s, T.s, d0, d1, 0, top + 0.05); solid(-T.s, -S, d0, 5.2, 0, top + 0.05); solid(S, T.s, d0, 5.2, 0, top + 0.05);
    for (const sg of [1, -1]) {
      box(near, 'white', Math.min(sg * S, sg * (S + 0.05)), Math.max(sg * S, sg * (S + 0.05)), d1, 5.0, 0, top, C.white);
      wall(near, 'white', 's', 4.97, 5.18, Math.min(sg * M.s, sg * S), Math.max(sg * M.s, sg * S), 0, top, C.white);
    }
    floor(near, 'white', -S, S, d1, 5.2, top, C.ceiling, true);
    box(near, 'white', -M.s, M.s, 4.95, 5.2, hc, top, C.white); // the step between the two ceilings
    solid(-T.s, T.s, T.d0, 5.2, top + 0.05, top + 0.3, 'roof');
    for (const s of [-4.1, 4.1]) box(near, 'white', s - 0.2, s + 0.2, 5.2, 24, hc - 0.45, hc, C.white); // the beams under the hall's roof
    box(near, 'metal', -S, S, d1 + 0.06, d1 + 0.1, 6.6, 6.65, C.rail);
  }

  const PW = col('#9c5a38'), PD = col('#7f4327');
  // ================================================================ House of SAC: lifts, gallery, hall
  {
    const { s0, d0, d1 } = LIFTS, wy = C.white;
    // south bank: the working lift's box stays empty, its opening is d 5.3…7.1
    wall(near, 'white', 'd', s0, 6.3, d0, d1, 0, 2.8, wy, [[5.3, 7.1, 0, 2.3]]);
    box(near, 'white', 6.3, M.s, d0, 4.7, 0, 2.8, wy); box(near, 'white', 6.3, M.s, 7.7, d1, 0, 2.8, wy);
    solid(6.3, M.s, d0, 4.7, 0, hc); solid(6.3, M.s, 7.7, d1, 0, hc);
    box(near, 'white', s0, M.s, d0, d1, 2.8, hc, wy); solid(s0, M.s, 4.7, 7.7, 2.8, hc);
    box(near, 'white', -M.s, -s0, d0, d1, 0, hc, wy); solid(-M.s, -s0, d0, d1, 0, hc);
    for (const sg of [1, -1]) { box(near, 'white', Math.min(sg * M.s, sg * (T.s - 0.3)), Math.max(sg * M.s, sg * (T.s - 0.3)), d0, 5.0, 0, hc, wy); solid(sg * M.s, sg * (T.s - 0.3), d0, 5.0, 0, hc); }
    // the five dead lifts: shut steel leaves, no lights
    for (const [face, s, ds] of [['s-', s0, [3.2, 9.3]], ['s+', -s0, [3.2, 6.2, 9.3]]] as [Face, number, number[]][]) for (const d of ds) {
      const g = face === 's-' ? -1 : 1, r = (a: number, b: number, t: number, y0: number, y1: number, c: THREE.Color, key: DetailKey = 'metal') => box(near, key, Math.min(s, s + g * t), Math.max(s, s + g * t), d + a, d + b, y0, y1, c);
      r(-0.9, -0.006, 0.02, 0, 2.3, C.steelBright); r(0.006, 0.9, 0.02, 0, 2.3, C.steelBright); r(-0.006, 0.006, 0.012, 0, 2.3, C.dark, 'dark');
      for (const e of [-1, 0.9]) r(e, e + 0.1, 0.05, 0, 2.42, col('#9aa0a4')); r(-0.9, 0.9, 0.05, 2.3, 2.42, col('#9aa0a4')); r(-0.3, 0.3, 0.03, 2.5, 2.74, C.dark, 'dark');
      pic(decal, art.noLift, s, d, 1.45, 0.42, 0.3, face, 0.03);
    }
    // black skirting along the banks
    for (const [a, b] of [[d0, 5.2], [7.2, d1]]) box(near, 'dark', s0 - 0.015, s0, a, b, 0, 0.12, C.dado); box(near, 'dark', -s0, -s0 + 0.015, d0, d1, 0, 0.12, C.dado);
    for (const [a, b] of [[s0, M.s], [-M.s, -s0]]) box(near, 'dark', a, b, d1, d1 + 0.015, 0, 0.12, C.dado);
    // the spiral of numbers on the white wall over the dead lifts, the floor's name beside it
    pic(decal, art.spiral, -s0, 6.6, 4.6, 5.6, 3.2, 's+', 0.03);
    pic(decal, art.sac, s0, 7.9, 3.55, 3.4, 0.62, 's-', 0.03);

    // gallery across the tower, with its white fretwork balustrade, maroon handrail and blue letters
    const g = BE_HALL.gallery, S = T.s - 0.3, f0 = T.d0 + 0.3;
    box(near, 'white', -S, S, f0, d0, g - 0.22, g, C.white); box(near, 'white', -s0, s0, d0, GAL, g - 0.22, g, C.white);
    floor(near, 'polished', -S, S, f0, d0, g + 0.004, C.hall); floor(near, 'polished', -s0, s0, d0, GAL, g + 0.004, C.hall);
    solid(-S, S, f0, d0, g - 0.22, g, 'landing'); solid(-s0, s0, d0, GAL, g - 0.22, g, 'landing');
    const st = [0.5, 3.1] as const, sm = (st[0] + st[1]) / 2; // (the real one is half as wide; ≥ 2.4 m so that a crowd can use it)
    for (const [a, b] of [[-s0, st[0]], [st[1], s0]]) {
      cl.addSegment(P(a, GAL - 0.06), P(b, GAL - 0.06), 0.12, 1.1, 'metal', 'wall', Y + g);
      for (let s = a; s < b - 0.01; s += (b - a) / Math.round((b - a) / 1.2)) {
        const e = s + (b - a) / Math.round((b - a) / 1.2);
        pic(decal, art.fret, (s + e) / 2, GAL - 0.06, g + 0.52, e - s, 0.84, 'd+'); pic(decal, art.fret, (s + e) / 2, GAL - 0.06, g + 0.52, e - s, 0.84, 'd-');
        box(near, 'paint', s - 0.03, s + 0.03, GAL - 0.09, GAL - 0.03, g, g + 1.0, C.white);
      }
      box(near, 'paint', a, b, GAL - 0.09, GAL - 0.03, g + 0.06, g + 0.1, C.white); box(near, 'wood', a, b, GAL - 0.11, GAL - 0.01, g + 1.0, g + 1.07, C.maroon);
    }
    ['P', 'E', 'S', 'U'].forEach((_, k) => pic(decal, art.blue[k], -4.2 + k * 1.15, GAL - 0.03, g + 0.55, 0.52, 0.6, 'd+', 0.03));
    // the steep white stair up to it
    const a0 = 10.4, n = 18;
    for (let k = 0; k < 4; k++) { const u = (i: number) => a0 + ((GAL - a0) * i) / 4, y = (i: number) => Y + (g * i) / 4; cl.addRamp(F.rect(st[0], u(k + 1), st[1], u(k)), P(sm, u(k)), P(sm, u(k + 1)), y(k), y(k + 1), 'metal', 'stair', k < 2 ? 1.5 : 0.3); for (const s of st) cl.addRamp(F.rect(s - 0.08, u(k + 1), s + 0.08, u(k)), P(s, u(k)), P(s, u(k + 1)), y(k) + 1.05, y(k + 1) + 1.05, 'metal', 'wall', 1.3); }
    for (let k = 1; k <= n; k++) { const d = a0 + ((GAL - a0) * (k - 0.5)) / n, y = (g * k) / n; box(near, 'paint', st[0] + 0.05, st[1] - 0.05, d - 0.19, d + 0.17, y - 0.05, y, C.white); }
    for (const s of st) {
      beam(near, 'paint', [s, a0, 0.02], [s, GAL, g - 0.06], 0.05, 0.26, C.white); beam(near, 'wood', [s, a0, 1.02], [s, GAL, g + 1.04], 0.06, 0.06, C.maroon); beam(near, 'paint', [s, a0, 0.55], [s, GAL, g + 0.55], 0.025, 0.025, C.white);
      for (let k = 0; k <= 6; k++) { const d = a0 + ((GAL - a0) * k) / 6, y = (g * k) / 6; box(near, 'paint', s - 0.02, s + 0.02, d - 0.02, d + 0.02, y, y + 1.02, C.white); }
    }
    for (const s of [1.2, 2.4]) { box(near, 'plaster', s - 0.45, s + 0.45, 7.75, 8.35, 0, 0.42, C.terracotta); plant(s, 8.05, 0.42, 0.55, 14); } // planters under the low end

    // ring lamps on thin wires, two over the gallery
    const ring = (s: number, d: number, y: number, r: number) => {
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, c = P(s + Math.cos(a) * r, d + Math.sin(a) * r); near.lights.box(c[0], Y + y, c[1], 0.13, 0.05, r * 0.41, F.rot - a); }
      for (const a of [0.5, 2.6, 4.7]) beam(near, 'dark', [s + Math.cos(a) * r, d + Math.sin(a) * r, y], [s, d, y + 0.9], 0.008, 0.008, C.dark);
    };
    for (const [s, d] of [[-5.6, 14], [5.6, 14], [0, 17.6], [-5.6, 21], [5.6, 21]]) ring(s, d, 5.4, 0.62);
    for (const s of [-3.6, 3.6]) ring(s, 1.2, 6.45, 0.55);
    near.flight(-3.6, Y + 2.86, 3.2, 1.2, 0.3); // one tube of the study corner still works
    for (const [s, d] of [[4.2, 7.4], [-4.2, 9.2]]) ring(s, d, 5.4, 0.5);

    // furniture: booths along both walls, two long glass tables, the study corner under the gallery
    const booth = (s: number, d: number, sg: number) => {
      for (const e of [-1, 1]) { const p = piece(near, s, d + e * 0.95, 0); p('wood', 0, 0.55, e * 0.16, 1.9, 1.1, 0.1, C.mahogany); p('wood', 0, 0.22, -e * 0.08, 1.9, 0.44, 0.42, C.mahogany); p('dark', 0, 0.46, -e * 0.08, 1.84, 0.06, 0.42, C.cushion); }
      const p = piece(near, s, d, 0); p('wood', 0, 0.72, 0, 1.8, 0.05, 0.74, C.mahogany); p('polished', 0, 0.75, 0, 1.76, 0.012, 0.7, C.glassTop); p('wood', -sg * 0.5, 0.35, 0, 0.3, 0.7, 0.36, C.mahogany);
      solid(s - 0.95, s + 0.95, d - 1.15, d + 1.15, 0, 0.76, 'prop', 'wood'); for (const e of [-1, 1]) solid(s - 0.95, s + 0.95, d + e * 1.04, d + e * 1.18, 0, 1.1, 'wall', 'wood');
    };
    for (const sg of [1, -1]) for (const d of [14.9, 17.3, 19.7]) booth(sg * 8.2, d, sg);
    for (const s of [-3.9, 3.9]) {
      box(near, 'polished', s - 0.62, s + 0.62, 13.2, 19.8, 0.735, 0.75, C.glassTop); box(near, 'wood', s - 0.6, s + 0.6, 13.25, 19.75, 0.68, 0.735, C.mahogany);
      for (const d of [13.7, 16.5, 19.3]) box(near, 'wood', s - 0.35, s + 0.35, d - 0.1, d + 0.1, 0, 0.68, C.mahogany);
      solid(s - 0.72, s + 0.72, 13.2, 19.8, 0, 0.76, 'prop', 'wood');
      for (let k = 0; k < 8; k++) for (const e of [-1, 1]) chair(s + e * 0.82, 13.7 + k * 0.8, e > 0 ? -Math.PI / 2 : Math.PI / 2, 'black');
    }
    for (const [s, d] of [[-7.6, -0.6], [-4.0, -0.6], [-0.4, -0.6], [4.6, -0.6], [8.0, -0.6]]) {
      box(near, 'wood', s - 0.8, s + 0.8, d - 0.42, d + 0.42, 0.7, 0.75, C.wood); for (const e of [-0.66, 0.66]) box(near, 'wood', s + e - 0.05, s + e + 0.05, d - 0.35, d + 0.35, 0, 0.7, C.wood);
      solid(s - 0.8, s + 0.8, d - 0.5, d + 0.5, 0, 0.76, 'prop', 'wood'); for (const e of [-0.4, 0.4]) { chair(s + e, d + 0.72, Math.PI, 'black'); chair(s + e, d - 0.72, 0, 'black'); }
    }
  }
  // the wall between the hall and the reading room, with the mahogany portal
  wall(near, 'white', 's', 24, 24.3, -M.s, M.s, 0, hc, C.white, [[-8.9, -6.6, 0, 2.3], [-1.25, 1.25, 0, 2.5], [6.6, 8.9, 0, 2.3]]);
  {
    const r = (s0: number, s1: number, t: number, y0: number, y1: number, c = PW) => box(near, 'wood', s0, s1, 24 - t, 24.02, y0, y1, c);
    for (const [a, b] of [[-8.9, -6.6], [6.6, 8.9]]) { r(a - 0.1, a, 0.04, 0, 2.4); r(b, b + 0.1, 0.04, 0, 2.4); r(a, b, 0.04, 2.3, 2.4); }
    for (const s of [-7.75, 7.75]) pic(decal, s < 0 ? art.faculty : art.canteen, s, 24, 2.62, 1.5, 0.3, 'd-', 0.02);
    for (const e of [-1, 1]) { r(e * 1.62 - 0.37, e * 1.62 + 0.37, 0.2, 0, 2.75); r(e * 1.62 - 0.43, e * 1.62 + 0.43, 0.27, 2.75, 2.92); r(e * 1.62 - 0.43, e * 1.62 + 0.43, 0.25, 0, 0.28); r(e * 1.62 - 0.22, e * 1.62 + 0.22, 0.225, 0.5, 2.5, PD); }
    r(-1.25, 1.25, 0.12, 2.5, 2.92); r(-2.0, 2.0, 0.1, 2.92, 4.55); r(-2.15, 2.15, 0.3, 4.55, 4.8); r(-2.05, 2.05, 0.24, 4.8, 4.92);
    for (let k = 0; k < 9; k++) { // arch of wedge stones round a blind half circle
      const a = (Math.PI * (k + 0.5)) / 9, y = 2.95 + Math.sin(a) * 1.28, s = Math.cos(a) * 1.28, q = P(s, 23.84);
      near.b('wood').beam([q[0] - BE_FRAME.s[0] * Math.cos(a) * 0.19, Y + y - Math.sin(a) * 0.19, q[1] - BE_FRAME.s[1] * Math.cos(a) * 0.19], [q[0] + BE_FRAME.s[0] * Math.cos(a) * 0.19, Y + y + Math.sin(a) * 0.19, q[1] + BE_FRAME.s[1] * Math.cos(a) * 0.19], k % 2 ? 0.16 : 0.24, 0.4, k % 2 ? PD : PW);
    }
    pic(decal, art.reading, 0, 23.88, 2.7, 2.1, 0.36, 'd-', 0.02);
    for (const [s, k] of [[-1.62, 0], [1.62, 1]]) pic(decal, art.quiet[k], s, 23.76, 1.6, 0.34, 0.5, 'd-', 0.02);
    for (const e of [-1, 1]) near.fpane(e * 1.2, 24.05, e * 1.2, 25.1, Y + 0.05, Y + 2.4); // its glass leaves stand open
    for (const e of [-1, 1]) for (const d of [24.08, 25.1]) box(near, 'metal', e * 1.2 - 0.02, e * 1.2 + 0.02, d - 0.02, d + 0.02, 0.02, 2.42, C.steelBright);
  }

  // ================================================================ 1409 reading room
  {
    const { s, d1 } = READ, w = C.mahogany;
    for (const sg of [1, -1]) { wall(near, 'white', 'd', Math.min(sg * (s + 0.1), sg * (s + 0.2)), Math.max(sg * (s + 0.1), sg * (s + 0.2)), 24.3, d1, 0, hc, C.white); box(near, 'wood', Math.min(sg * s, sg * (s + 0.1)), Math.max(sg * s, sg * (s + 0.1)), 24.3, d1, 0, 4.6, w); box(near, 'white', Math.min(sg * s, sg * (s + 0.1)), Math.max(sg * s, sg * (s + 0.1)), 24.3, d1, 4.6, hc, C.pale); }
    wall(near, 'wood', 's', d1, LOBBY.d0, -s - 0.2, s + 0.2, 0, hc, w, [[-1.1, 1.1, 0, 2.3]]);
    wall(near, 'wood', 's', 24.3, 24.36, -s, s, 0, 6.2, w, [[-1.25, 1.25, 0, 2.5]], false);
    // pilasters, mouldings
    for (const d of [24.9, 27.4, 29.5, 31.6, 34.1]) for (const sg of [1, -1]) { box(near, 'wood', sg * (s - 0.06) - 0.06, sg * (s - 0.06) + 0.06, d - 0.16, d + 0.16, 0, 2.75, C.wood); }
    for (const sg of [1, -1]) box(near, 'wood', sg * (s - 0.03) - 0.03, sg * (s - 0.03) + 0.03, 24.3, d1, 0.9, 1.0, C.wood);
    // the gallery nobody can reach any more: a shelf round the room with its white iron balustrade, posts under it
    const g0 = 2.95, g1 = 3.2, gw = 1.45, in0 = 24.36 + gw, in1 = d1 - gw, is = s - gw;
    for (const sg of [1, -1]) { box(near, 'wood', Math.min(sg * is, sg * s), Math.max(sg * is, sg * s), 24.36, d1, g0, g1, C.wood); solid(sg * is, sg * s, 24.36, d1, g0, g1, 'roof', 'wood'); }
    box(near, 'wood', -is, is, 24.36, in0, g0, g1, C.wood); box(near, 'wood', -is, is, in1, d1, g0, g1, C.wood);
    const bal = (a: [number, number], b: [number, number], face: Face) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.1);
      for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, q: [number, number] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; pic(decal, art.ovals, q[0], q[1], g1 + 0.45, L / n, 0.86, face); }
      box(near, 'wood', Math.min(a[0], b[0]) - 0.05, Math.max(a[0], b[0]) + 0.05, Math.min(a[1], b[1]) - 0.05, Math.max(a[1], b[1]) + 0.05, g1 + 0.9, g1 + 0.97, C.wood);
      for (const f of [0, 0.33, 0.67, 1]) box(near, 'paint', a[0] + (b[0] - a[0]) * f - 0.04, a[0] + (b[0] - a[0]) * f + 0.04, a[1] + (b[1] - a[1]) * f - 0.04, a[1] + (b[1] - a[1]) * f + 0.04, g1, g1 + 1.0, C.white);
    };
    bal([-is, in0], [-is, in1], 's+'); bal([is, in0], [is, in1], 's-'); bal([-is, in1], [is, in1], 'd-'); bal([-is, in0], [is, in0], 'd+');
    for (const sg of [1, -1]) for (const d of [in0, (in0 + in1) / 2, in1]) { box(near, 'wood', sg * is - 0.09, sg * is + 0.09, d - 0.09, d + 0.09, 0, g0, w); cl.addCircle(...P(sg * is, d), 0.12, g0, 'wood', 'lamp', Y); }
    // busts on the ledge, brackets between them
    for (let k = 0; k < 6; k++) for (const sg of [1, -1]) { const d = 25.6 + k * 1.6, p = piece(near, sg * (s - 0.16), d, 0); p('white', 0, 4.68, 0, 0.16, 0.16, 0.2, C.white); p('white', 0, 4.82, 0, 0.15, 0.17, 0.14, C.white); p('white', 0, 4.97, 0, 0.13, 0.16, 0.12, C.white); }
    for (const e of [24.52, d1 - 0.16]) for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) { const p = piece(near, x, e, 0); p('white', 0, 4.68, 0, 0.16, 0.16, 0.2, C.white); p('white', 0, 4.82, 0, 0.17, 0.17, 0.14, C.white); p('white', 0, 4.97, 0, 0.16, 0.16, 0.12, C.white); }
    box(near, 'wood', -s, s, d1 - 0.26, d1, 4.5, 4.6, C.wood); box(near, 'wood', -s, s, 24.36, 24.62, 4.5, 4.6, C.wood);
    for (const sg of [1, -1]) box(near, 'wood', sg * (s - 0.13) - 0.13, sg * (s - 0.13) + 0.13, 24.36, d1, 4.5, 4.6, C.wood);
    // shallow vault with its stamped panels
    const V = near.b('white'), vy = (x: number) => 6.22 - 0.8 * (Math.abs(x) / s) ** 2.2;
    for (let k = 0; k < 10; k++) { const a = -s + (2 * s * k) / 10, b = -s + (2 * s * (k + 1)) / 10, q = [v3(a, 24.3, vy(a)), v3(b, 24.3, vy(b)), v3(b, d1, vy(b)), v3(a, d1, vy(a))], c = C.pale.clone().multiplyScalar(k % 2 ? 1 : 0.95), i = q.map((p) => V.vert(p[0], p[1], p[2], 0, -1, 0, p[0], p[2], c)); V.quad(i[0], i[1], i[2], i[3]); }
    for (let m = 0, n = Math.round((d1 - 24.36) / 1.28), l = (d1 - 24.36) / n; m < n; m++) for (let k = 0; k < 10; k++) {
      const a = -s + (2 * s * k) / 10, b = a + (2 * s) / 10, d = 24.36 + m * l, u = art.stamp, i = ([[a, d, 0, 1], [b, d, 2, 1], [b, d + l, 2, 3], [a, d + l, 0, 3]] as [number, number, number, number][]).map(([x, y, p, q]) => { const o = v3(x, y, vy(x) - 0.015); return decal.vert(o[0], o[1], o[2], 0, -1, 0, u[p], u[q]); });
      decal.quad(i[0], i[1], i[2], i[3]);
    }
    // three chandeliers
    for (const d of [27.1, 31.9]) {
      const at = (k: number, r: number): [number, number] => [Math.cos((k / 14) * Math.PI * 2) * r, d + Math.sin((k / 14) * Math.PI * 2) * r];
      for (let k = 0; k < 14; k++) {
        const a = at(k, 0.78), b = at(k + 1, 0.78), e = at(k, 0.26), f = at(k + 1, 0.26);
        for (const y of [4.62, 4.42]) beam(near, 'metal', [...a, y], [...b, y], 0.025, y > 4.5 ? 0.05 : 0.03, C.pale); beam(near, 'metal', [...a, 4.62], [...b, 4.42], 0.012, 0.012, C.pale); beam(near, 'metal', [...b, 4.62], [...a, 4.42], 0.012, 0.012, C.pale);
        beam(near, 'metal', [...a, 4.42], [...e, 4.08], 0.016, 0.016, C.pale); beam(near, 'metal', [...e, 4.08], [...f, 4.08], 0.03, 0.03, C.pale);
        if (k % 2 === 0) { const c = P(...a); near.lights.box(c[0], Y + 4.76, c[1], 0.05, 0.2, 0.05); beam(near, 'metal', [...a, 4.62], [0, d, 5.5], 0.012, 0.012, C.pale); }
      }
      beam(near, 'metal', [0, d, 5.4], [0, d, 6.2], 0.03, 0.03, C.pale); kit.lampPoints.push(new THREE.Vector3(...v3(0, d, 3.9)));
    }
    // the green clock in its carved frame on the far gallery
    { const d = in1 - 0.16, y = 3.72, ring = (k: number, r: number): [number, number, number] => [Math.cos((k * Math.PI) / 8) * r * 0.92, d, y + Math.sin((k * Math.PI) / 8) * r]; for (let k = 0; k < 16; k++) { beam(near, 'wood', ring(k, 0.5), ring(k + 1, 0.5), 0.14, 0.26, k % 2 ? C.mahogany : C.wood); beam(near, 'wood', ring(k, 0.56), ring(k + 0.02, k % 4 ? 0.7 : 0.82), 0.1, 0.16, C.wood); } box(near, 'dark', -0.4, 0.4, d, d + 0.03, y - 0.42, y + 0.42, C.black); pic(glow, art.clock, 0, d - 0.02, y, 0.8, 0.8, 'd-', 0.03); }
    // two rows of long tables under bar lamps
    for (const sg of [1, -1]) {
      const c = sg * 3.05;
      box(near, 'wood', c - 0.62, c + 0.62, 26, 32.9, 0.7, 0.76, C.wood); box(near, 'wood', c - 0.56, c + 0.56, 26.1, 32.8, 0.6, 0.7, w);
      for (const d of [26.5, 29.45, 32.4]) box(near, 'wood', c - 0.45, c + 0.45, d - 0.08, d + 0.08, 0, 0.6, w);
      solid(c - 0.72, c + 0.72, 26, 32.9, 0, 0.77, 'prop', 'wood');
      for (const d of [27.1, 29.45, 31.8]) { for (const e of [-0.7, 0.7]) { box(near, 'wood', c - 0.03, c + 0.03, d + e - 0.03, d + e + 0.03, 0.76, 1.22, w); } box(near, 'paint', c - 0.09, c + 0.09, d - 1.02, d + 1.02, 1.22, 1.33, C.pale); if (d !== 29.45 || sg > 0) near.flight(c, Y + 1.205, d, 0.08, 1.9); }
      for (let k = 0; k < 8; k++) for (const e of [-1, 1]) chair(c + e * 0.84, 26.5 + k * 0.84, e > 0 ? -Math.PI / 2 : Math.PI / 2, 'black');
    }
  }

  // ================================================================ passages, lobby, kitchen, stair, wash room
  {
    const low = BE_HALL.low, lo = (s0: number, s1: number, d0: number, d1: number) => { box(near, 'white', s0, s1, d0, d1, low, low + 0.1, C.ceiling); solid(s0, s1, d0, d1, low, low + 0.15, 'roof'); };
    lo(READ.s + 0.2, M.s, 24.3, LOBBY.d0); lo(-M.s, -READ.s - 0.2, 24.3, LOBBY.d0); lo(-M.s, M.s, LOBBY.d0, END);
    for (const sg of [1, -1]) for (const d of [27, 32]) near.flight(sg * 7.8, Y + low - 0.03, d, 0.14, 1.2);
    for (const s of [-6.5, 6.6]) near.flight(s, Y + low - 0.03, 36.2, 1.2, 0.14);
    wall(near, 'white', 's', LOBBY.d1, LOBBY.d1 + 0.2, -M.s, M.s, 0, low, C.white, [[-4.5, -2.3, 0, 2.3], [5.5, 7.7, 0, 2.3]].map((o) => o as [number, number, number, number]).concat([[0.6, 3.0, 0, 2.3]]));
    for (const [a, b] of [[4.1, 4.25], [-0.55, -0.4]]) wall(near, 'white', 'd', a, b, LOBBY.d1 + 0.2, END, 0, low, C.white);
    // blue dado, steel skirting
    for (const [a, b] of [[-9.2, -4.6], [-2.2, 0.5], [3.1, 5.4], [7.8, 9.2]]) { box(near, 'paint', a, b, LOBBY.d1 - 0.012, LOBBY.d1, 0, 0.12, C.dado); box(near, 'paint', a, b, LOBBY.d1 - 0.016, LOBBY.d1, 0.98, 1.03, C.dado); }
    // behind the reading room's back door: its glass leaves, open
    for (const e of [-1, 1]) near.fpane(e * 1.08, LOBBY.d0, e * 1.08, LOBBY.d0 + 0.95, Y + 0.05, Y + 2.25);
    pic(decal, art.wc, -3.4, LOBBY.d1, 2.52, 0.9, 0.24, 'd-'); pic(decal, art.kitchen, 6.6, LOBBY.d1, 2.52, 0.9, 0.24, 'd-');
    stairHead(0.6, 3.0, 40.9, 1, -0.4, 4.1, 3.7);

    // kitchen: two steel worktops, hobs under a hood, shelves; doors to the lobby and to the canteen
    const ks = 4.25, top = (s0: number, s1: number, d0: number, d1: number) => { box(near, 'metal', s0, s1, d0, d1, 0.84, 0.9, C.steelBright); box(near, 'metal', s0 + 0.04, s1 - 0.04, d0 + 0.04, d1 - 0.04, 0.12, 0.16, C.steelBright); for (const s of [s0 + 0.04, s1 - 0.08]) for (const d of [d0 + 0.05, d1 - 0.09]) box(near, 'metal', s, s + 0.04, d, d + 0.04, 0, 0.84, C.steel); solid(s0, s1, d0, d1, 0, 0.9, 'be:worktop', 'metal'); };
    top(ks, ks + 0.75, 40.4, 45.6); top(M.s - 0.75, M.s, 38.1, 43.1);
    for (const d of [41.4, 42.6, 43.8]) { box(near, 'dark', ks + 0.1, ks + 0.65, d - 0.4, d + 0.4, 0.9, 1.02, C.dark); for (const e of [-0.2, 0.2]) box(near, 'metal', ks + 0.25, ks + 0.5, d + e - 0.12, d + e + 0.12, 1.02, 1.05, C.black); }
    post(near, 'metal', ks + 0.38, 41.2, 0.2, 1.05, 0.26, C.steelBright); post(near, 'metal', ks + 0.38, 43.9, 0.24, 1.05, 0.34, col('#a8aeb2'));
    box(near, 'metal', ks, ks + 0.95, 40.8, 44.4, 1.95, 2.35, C.steelBright); box(near, 'metal', ks, ks + 0.4, 42.3, 42.9, 2.35, low, C.steelBright);
    for (const y of [1.45, 1.85]) box(near, 'metal', M.s - 0.35, M.s, 38.3, 43, y, y + 0.03, C.steelBright);
    for (let k = 0; k < 14; k++) { const d = 38.5 + k * 0.33, y = k % 3 ? 1.48 : 1.88; post(near, 'paint', M.s - 0.18, d, 0.07 + (k % 2) * 0.03, y, 0.16 + (k % 4) * 0.04, [C.red, C.brass, C.white, col('#3d6fa5')][k % 4], 8); }
    near.flight(6.7, Y + low - 0.03, 41.8, 0.14, 1.2);
    for (let k = 0; k < 3; k++) { box(near, 'metal', ks, ks + 0.5, 38.2 + k * 0.62, 38.79 + k * 0.62, 0.05, 1.95, C.kiosk); box(near, 'dark', ks + 0.5, ks + 0.506, 38.22 + k * 0.62, 38.77 + k * 0.62, 0.95, 0.96, C.dark); for (let j = 0; j < 4; j++) box(near, 'dark', ks + 0.5, ks + 0.506, 38.36 + k * 0.62, 38.63 + k * 0.62, 1.6 + j * 0.06, 1.62 + j * 0.06, C.dark); } solid(ks, ks + 0.5, 38.2, 40.1, 0, 1.95, 'wall', 'metal');
    // tiled dado in both wet rooms
    for (const [a, b] of [[4.25, M.s], [-M.s, -0.55]]) box(near, 'polished', a, b, END - 0.015, END, 0, 1.5, col('#d5dcdc'));

    // wash room: four cubicles, a counter with basins, one tube left
    for (let k = 0; k < 5; k++) { const s = -9.1 + k * 1.05; box(near, 'paint', s - 0.02, s + 0.02, 44.1, END, 0.12, 2.1, col('#8fa3a8')); solid(s - 0.04, s + 0.04, 44.1, END, 0, 2.1); }
    for (let k = 0; k < 4; k++) { const s = -8.58 + k * 1.05; box(near, 'paint', s - 0.5, s + 0.5, 44.06, 44.1, 0.12, 2.1, col('#7f959b')); solid(s - 0.52, s + 0.52, 44.04, 44.12, 0, 2.1); }
    box(near, 'granite', -0.95 - 0.2, -0.55, 38.4, 43.2, 0.78, 0.86, C.black); solid(-1.15, -0.55, 38.4, 43.2, 0, 0.86, 'be:worktop');
    for (const d of [39, 40.2, 41.4, 42.6]) { post(near, 'white', -0.84, d, 0.19, 0.83, 0.05, C.white, 12); box(near, 'metal', -0.66, -0.6, d - 0.02, d + 0.02, 0.86, 1.1, C.steelBright); }
    box(near, 'metal', -0.57, -0.555, 38.5, 43.1, 1.15, 2.1, col('#a9b6ba'));
    near.flight(-5, Y + low - 0.03, 40.4, 1.2, 0.14);
  }

  // ================================================================ corridors and stairs, both sides
  for (const sg of [1, -1]) {
    const e = sg > 0 ? 36.4 : 26.6, end = sg > 0 ? B.dM : B.dN, q = (a: number, b: number): [number, number] => (sg > 0 ? [a, b] : [-b, -a]);
    const ins = q(K.s0, K.s0 + K.t), outs = q(K.s1, K.s1 + K.t);
    wall(out, 'plaster', 'd', ...ins, 0.25, end - 0.05, 0, K.h, cream, [[13, 21, 0, 2.6]]);
    wall(out, 'plaster', 'd', ...outs, 0.25, end - 0.05, 0, K.h, cream, [11, 15, 19, 23].map((d) => [d, d + 2.2, 1.0, 2.35] as [number, number, number, number]), false);
    solid(...outs, 0.25, end - 0.05, 0, K.roof);
    box(out, 'concrete', ...q(K.s0 - 0.1, K.s1 + K.t + 0.1), 0.25, end - 0.02, K.h, K.roof, C.concrete); solid(...q(K.s0, K.s1 + K.t), 0.25, end, K.h, K.roof, 'roof');
    roofPiece(ctx, F.rect(q(K.s0 - 0.1, K.s1 + K.t + 0.1)[0], 0.25, q(K.s0 - 0.1, K.s1 + K.t + 0.1)[1], end), Y + K.roof + 0.01, SEED);
    floor(near, 'white', ...q(K.s0, K.s1), 0.25, end, K.h - 0.01, C.ceiling, true);
    for (const d of [15.3, 18.3]) { box(out, 'plaster', ...q(K.s0 - 0.1, K.s0 + K.t + 0.1), d - 0.22, d + 0.22, 0, 2.6, cream); solid(...q(K.s0 - 0.1, K.s0 + K.t + 0.1), d - 0.22, d + 0.22, 0, 2.6); }
    // black skirting and dado rail; windows with a white grille towards the panels
    for (const [a, b] of [[5.6, 13], [21, e]]) for (const [y0, y1] of [[0, 0.14], [0.98, 1.04]]) { const r = q(K.s0 + K.t, K.s0 + K.t + 0.02); box(near, 'paint', ...r, a, b, y0, y1, C.dado); }
    for (const [y0, y1] of [[0, 0.14], [0.94, 1.0]]) box(near, 'paint', ...q(K.s1 - 0.02, K.s1), 5.6, e, y0, y1, C.dado);
    for (const d of [11, 15, 19, 23]) {
      near.fpane(sg * (K.s1 + 0.12), d, sg * (K.s1 + 0.12), d + 2.2, Y + 1, Y + 2.35);
      for (let k = 0; k <= 8; k++) box(near, 'paint', sg * (K.s1 + 0.05) - 0.012, sg * (K.s1 + 0.05) + 0.012, d + k * 0.275 - 0.012, d + k * 0.275 + 0.012, 1, 2.35, C.white);
      for (const y of [1, 1.45, 1.9, 2.33]) box(near, 'paint', sg * (K.s1 + 0.05) - 0.014, sg * (K.s1 + 0.05) + 0.014, d, d + 2.2, y, y + 0.024, C.white);
    }
    // red sprinkler pipes under the ceiling, tubes in the middle part only: the ends at the stairs stay dark
    for (const s of [26.2, 28.4]) beam(near, 'paint', [sg * s, 5.7, 2.62], [sg * s, e - 0.1, 2.62], 0.06, 0.06, C.red);
    for (const d of sg > 0 ? [13.5, 17.2, 21, 25.5] : [13.5, 17.2, 20.6]) near.flight(sg * 27.3, Y + K.h - 0.03, d, 0.14, 1.2);
    stairHead(...q(26.1, 28.5), 5.6, -1, ...q(K.s0 + K.t, K.s1), 5.2);
    stairHead(...q(26.1, 28.5), e, 1, ...q(K.s0 + K.t, K.s1), 5.2);
    // the lit plan of the floor: on the corridor wall by the east stair
    pic(glow, art.map, sg * (K.s1 - 0.03), 8.9, 1.55, 1.9, 1.1, sg > 0 ? 's-' : 's+', 0.01); box(near, 'dark', ...q(K.s1 - 0.03, K.s1), 7.9, 9.9, 0.95, 2.15, C.dark);
  }

  /**
   * Locked head of a stair: a wall across with a 2.4 m opening, a folding steel gate in it, and steps going down into the
   * dark behind. `dir` = where the flight leads (+1 towards greater d); the walls run from w0 to w1.
   */
  function stairHead(s0: number, s1: number, d: number, dir: 1 | -1, w0: number, w1: number, deep: number): void {
    const r = (a: number, b: number): [number, number] => (dir > 0 ? [d + a, d + b] : [d - b, d - a]), face: Face = dir > 0 ? 'd-' : 'd+';
    wall(near, 'white', 's', ...r(0, 0.2), w0, w1, 0, K.h, C.white, [[s0, s1, 0, 2.3]], false);
    solid(w0, w1, ...r(0, 0.25), 0, K.h);
    box(near, 'dark', w0, w1, ...r(deep, deep + 0.05), -2.2, K.h, C.dark); for (const s of [s0 - 0.25, s1 + 0.2]) box(near, 'dark', s, s + 0.05, ...r(0.2, deep), -2.2, K.h, col('#1f2124')); box(near, 'dark', s0 - 0.2, s1 + 0.2, ...r(0.2, deep), 2.45, 2.5, C.dark);
    for (let k = 0; k < 9; k++) box(near, 'granite', s0 - 0.2, s1 + 0.2, ...r(0.25 + k * 0.3, 0.6 + k * 0.3), -0.17 * (k + 1) - 0.2, -0.17 * k - 0.01, C.dado);
    const m = (s0 + s1) / 2, w = s1 - s0;
    for (let k = 0; k <= 16; k++) box(near, 'metal', s0 + (w * k) / 16 - 0.014, s0 + (w * k) / 16 + 0.014, ...r(0.06, 0.1), 0.02, 2.28, C.steel);
    for (let k = 0; k < 8; k++) for (const [y0, y1] of [[0.15, 0.95], [0.95, 1.7], [1.7, 2.25]]) for (const f of [0, 1]) beam(near, 'metal', [s0 + (w * (k + f)) / 8, d + dir * 0.055, y0], [s0 + (w * (k + 1 - f)) / 8, d + dir * 0.055, y1], 0.018, 0.012, C.steel);
    box(near, 'metal', m - 0.1, m + 0.1, ...r(0.0, 0.05), 1.0, 1.16, C.brass);
    pic(decal, art.stairs, m, d + dir * 0.03, 1.55, 0.66, 0.46, face, 0.02);
  }

  // ================================================================ glazed courts
  for (const sg of [1, -1]) {
    const a = M.s + M.t, b = K.s0 - 0.1, m = (COURT.d0 + COURT.d1) / 2, pane = far.b('glass');
    const S = (s: number) => sg * s;
    for (const [d, y] of [[COURT.d0, COURT.eave], [COURT.d1, COURT.eave]]) {
      const r = P(S((a + b) / 2), d); void r;
      for (let k = 0; k < 6; k++) { const t = (k * Math.PI) / 3; beam(out, 'white', [S(a), d + Math.cos(t) * 0.1, y + Math.sin(t) * 0.1], [S(b), d + Math.cos(t) * 0.1, y + Math.sin(t) * 0.1], 0.13, 0.13, C.gutter); }
      for (const s of [12.6, 17.0, 21.4]) { post(out, 'paint', S(s), d, 0.05, 0, y, C.frame, 8); cl.addCircle(...P(S(s), d), 0.07, y, 'metal', 'lamp', Y); }
    }
    for (const e of [-1, 1]) {
      const d1 = e < 0 ? COURT.d0 : COURT.d1, n = 8;
      for (let k = 0; k <= n; k++) { const s = S(a + 0.1 + ((b - a - 0.2) * k) / n); beam(out, 'metal', [s, d1, COURT.eave + 0.12], [s, m, COURT.ridge], 0.07, 0.14, C.frame); }
      for (const f of [0.33, 0.66, 1]) beam(out, 'metal', [S(a), d1 + (m - d1) * f, COURT.eave + 0.18 + (COURT.ridge - COURT.eave - 0.12) * f], [S(b), d1 + (m - d1) * f, COURT.eave + 0.18 + (COURT.ridge - COURT.eave - 0.12) * f], 0.06, 0.06, C.frame);
      const q = [v3(S(a), d1, COURT.eave + 0.24), v3(S(b), d1, COURT.eave + 0.24), v3(S(b), m, COURT.ridge + 0.12), v3(S(a), m, COURT.ridge + 0.12)], ny = Math.abs(m - d1), nd = e * (COURT.ridge - COURT.eave - 0.12), L = Math.hypot(ny, nd), N: [number, number, number] = [BE_FRAME.d[0] * nd / L, ny / L, BE_FRAME.d[1] * nd / L];
      for (const g of [pane, roofGlass]) { const i = q.map((p) => g.vert(p[0], p[1], p[2], N[0], N[1], N[2], 0, 0, C.glass)); if (e * sg > 0) g.quad(i[0], i[1], i[2], i[3]); else g.quad(i[3], i[2], i[1], i[0]); }
    }
    for (let k = 0; k < 5; k++) { const s = S(11.4 + k * 2.95); box(out, 'paint', s - 0.45, s + 0.45, m - 0.45, m + 0.45, COURT.ridge + 0.1, COURT.ridge + 0.75, C.gutter); box(out, 'paint', s - 0.6, s + 0.6, m - 0.6, m + 0.6, COURT.ridge + 0.75, COURT.ridge + 0.85, C.frame); }
  }

  // ================================================================ canopies: solar panels in white frames on tree columns
  const panels = (s0: number, s1: number, d0: number, d1: number, ns: number, nd: number, y: number, doodles = false) => {
    const ps = (s1 - s0) / ns, pd = (d1 - d0) / nd, rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, F.rot, 0));
    for (let i = 0; i < ns; i++) for (let k = 0; k < nd; k++) {
      const q = P(s0 + ps * (i + 0.5), d0 + pd * (k + 0.5));
      ctx.solar.push(new THREE.Matrix4().compose(new THREE.Vector3(q[0], Y + y, q[1]), rot, new THREE.Vector3(ps - 0.12, 0.04, pd - 0.1)));
      box(near, 'paint', s0 + ps * i + 0.08, s0 + ps * (i + 1) - 0.08, d0 + pd * k + 0.07, d0 + pd * (k + 1) - 0.07, y - 0.06, y - 0.025, doodles ? C.white : C.under);
      if (doodles) { // students painted the boards under the panels (5:34)
        const u = art.doodles[Math.floor(hash(i + s0, k + d0) * art.doodles.length)], q0 = s0 + ps * (i + 0.5), q1 = d0 + pd * (k + 0.5), a = Math.min(ps, pd) * 0.42, v = [[-a, -a], [a, -a], [a, a], [-a, a]].map(([x, z]) => v3(q0 + x, q1 + z, y - 0.066));
        decal.quad(decal.vert(...v[3], 0, -1, 0, u[0], u[3]), decal.vert(...v[2], 0, -1, 0, u[2], u[3]), decal.vert(...v[1], 0, -1, 0, u[2], u[1]), decal.vert(...v[0], 0, -1, 0, u[0], u[1]));
        decal.quad(decal.vert(...v[0], 0, -1, 0, u[0], u[1]), decal.vert(...v[1], 0, -1, 0, u[2], u[1]), decal.vert(...v[2], 0, -1, 0, u[2], u[3]), decal.vert(...v[3], 0, -1, 0, u[0], u[3]));
      }
    }
  };
  /** Grey steel column that forks into four arms under a canopy at `y`. */
  const tree = (s: number, d: number, y: number, rs: number, rd: number) => {
    post(out, 'metal', s, d, 0.17, 0, y * 0.56, C.steel, 12); post(out, 'metal', s, d, 0.22, 0, 0.06, C.steel, 12); cl.addCircle(...P(s, d), 0.24, y, 'metal', 'lamp', Y);
    for (const a of [-1, 1]) for (const b of [-1, 1]) beam(out, 'metal', [s, d, y * 0.5], [s + a * rs, d + b * rd, y], 0.16, 0.16, C.steel);
  };
  const canopy = (ss: number[], ds: number[], y: number, ns: number, nd: number, doodles = false) => {
    const w = 0.22;
    for (const s of ss) box(out, 'paint', s - w, s + w, ds[0] - w, ds[ds.length - 1] + w, y, y + 0.3, C.frame);
    for (const d of ds) box(out, 'paint', ss[0] - w, ss[ss.length - 1] + w, d - w, d + w, y + 0.01, y + 0.29, C.frame);
    for (let i = 0; i + 1 < ss.length; i++) for (let k = 0; k + 1 < ds.length; k++) {
      const a = ss[i] + w, b = ss[i + 1] - w, c = ds[k] + w, e = ds[k + 1] - w;
      for (let t = 1; t < 3; t++) beam(out, 'metal', [a + ((b - a) * t) / 3, c, y + 0.02], [a + ((b - a) * t) / 3, e, y + 0.02], 0.08, 0.1, C.steel);
      panels(a, b, c, e, ns, nd, y + 0.22, doodles);
    }
  };
  canopy([9.9, 17.5, 25.0], [25.2, 30.3, 35.4, 40.5, 45.5], 5.6, 4, 3, true);
  for (const s of [13.7, 21.3]) for (const d of [30.3, 40.5]) tree(s, d, 5.6, 3.0, 4.2);
  canopy([-25.0, -21.2, -17.4, -13.6, -9.9], [25.0, 34.0], 4.9, 2, 7);
  for (const s of [-21.2, -13.6]) tree(s, 29.5, 4.9, 2.9, 3.6);

  // ================================================================ steel lattices on the west edge
  // (5:23: bold diagonals make diamonds 2.2 m high; in each hangs one of half the size, tied to the corners and across the sides)
  const lattice = (s0: number, s1: number, d: number, y0: number, y1: number) => {
    const n = Math.round((s1 - s0) / 1.11), w = (s1 - s0) / n, m = Math.round((y1 - y0) / 1.11), hh = (y1 - y0) / m, c = C.lattice, r = 0.48;
    for (let i = 0; i <= 3; i++) for (const o of [0, 0.22]) box(out, 'metal', s0 + ((s1 - s0) * i) / 3 - 0.04, s0 + ((s1 - s0) * i) / 3 + 0.04, d + o - 0.04, d + o + 0.04, y0, y1, C.steel);
    for (const y of [y0, y1]) box(out, 'metal', s0, s1, d - 0.05, d + 0.05, y - 0.05, y + 0.05, C.steel);
    const P3 = (u: number, v: number): [number, number, number] => [s0 + u * w, d, y0 + v * hh], ok = (u: number, v: number) => u >= -0.001 && v >= -0.001 && u <= n + 0.001 && v <= m + 0.001;
    const line = (u0: number, v0: number, u1: number, v1: number, t: number) => { if (ok(u0, v0) && ok(u1, v1)) beam(out, 'metal', P3(u0, v0), P3(u1, v1), t, t, c); };
    for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) {
      if ((i + k) % 2) { // the middle of a diamond: the small one, cut where the frame cuts it
        const q = [[r, 0], [0, r], [-r, 0], [0, -r]];
        for (let e = 0; e < 4; e++) { const [a, b] = [q[e], q[(e + 1) % 4]]; line(i + a[0], k + a[1], i + b[0], k + b[1], 0.026); line(i + a[0], k + a[1], i + a[0] / r, k + a[1] / r, 0.026); }
      } else for (const e of [-1, 1]) { // a node: bold diagonals upwards, the short tie across the middle of each
        line(i, k, i + e, k + 1, 0.055); const g = 0.5 - r / 2; line(i + e * (0.5 - g), k + 0.5 + g, i + e * (0.5 + g), k + 0.5 - g, 0.026);
      }
    }
  };
  lattice(M.s + M.t + 0.15, K.s0 - 0.1, 45.55, 0.35, 5.55); lattice(-K.s0 + 0.1, B.sm0 - 0.05, 34.15, 0.35, 4.85);
  solid(M.s + M.t, K.s0, 45.45, B.dM, 0, 5.6); solid(-K.s0, B.sm0, 34.05, B.dN, 0, 4.9);
  for (const [s0, s1, d] of [[M.s + M.t, K.s0, 45.5], [-K.s0, B.sm0, 34.1]]) {
    box(out, 'plaster', s0, s1, d, d + 0.3, 0, 0.35, cream);
    const top = par - Y, back = d > 40 ? B.dM : B.dN; beam(out, 'paint', [s0, back - 0.34, top - 0.2], [s1, back - 0.34, top - 0.2], 0.1, 0.1, C.maroon);
    for (let s = s0 + 0.1; s < s1; s += 1.5) box(out, 'metal', s - 0.02, s + 0.02, back - 0.16, back - 0.12, top, top + 0.5, C.rail); for (const y of [0.12, 0.24, 0.36]) box(out, 'metal', s0, s1, back - 0.15, back - 0.13, top + y, top + y + 0.02, C.rail); box(out, 'metal', s0, s1, back - 0.18, back - 0.1, top + 0.48, top + 0.54, C.rail);
  }

  // ================================================================ 1407 canteen
  {
    for (const [s, skip] of [[12.9, 0], [17.5, 9], [22.3, 9]] as [number, number][]) for (const d of [27.2, 33.0, 38.9, 43.2]) {
      if (s < 13 && d > 36) continue; // (the counter stands here)
      if (d > 43 && skip) { table(s, d, 1.9); continue; }
      table(s, d, 2.5);
    }
    // the counter: a rounded steel kiosk with a serving hatch, shelves and a till
    const d0 = 37.9, d1 = 42.7, s0 = M.s + M.t, s1 = 12.0, k = C.kiosk;
    box(near, 'metal', s0, s1, d0, d1, 0, 0.95, k); box(near, 'metal', s0, s1 - 0.05, d0, d0 + 0.6, 0.95, 2.15, k); box(near, 'metal', s0, s1 - 0.05, d1 - 0.4, d1, 0.95, 2.15, k); box(near, 'metal', s0, s1, d0, d1, 2.15, 2.5, k); box(near, 'metal', s0, s1 - 0.42, d0, d1, 2.5, 2.86, k);
    extrude(near, 'metal', 's', [[s1, 2.5], [s1 - 0.03, 2.62], [s1 - 0.11, 2.74], [s1 - 0.24, 2.83], [s1 - 0.42, 2.86]], d0, d1, k); // its rounded brow
    for (const e of [d0, d1]) box(near, 'metal', s1 - 0.42, s1 - 0.12, e - 0.01, e + 0.01, 2.5, 2.74, k);
    extrude(near, 'metal', 'd', [[d0, 1.3], [d0 - 0.11, 1.12], [d0 - 0.17, 0.85], [d0 - 0.17, 0.5], [d0 - 0.09, 0.2], [d0, 0]], s0, s1, k.clone().multiplyScalar(0.9)); // and the belly towards the door
    solid(s0, s1, d0 - 0.17, d0, 0, 1.3, 'wall', 'metal');
    box(near, 'metal', s1, s1 + 0.32, d0 + 0.3, d1 - 0.3, 0.92, 0.97, C.steelBright); box(near, 'dark', s0 + 0.05, s1 - 1.6, d0 + 0.7, d1 - 0.5, 0.95, 2.15, C.dark);
    for (const y of [1.3, 1.65]) { box(near, 'metal', s0 + 0.9, s1 - 1.1, d0 + 0.75, d1 - 0.55, y, y + 0.03, C.steelBright); for (let i = 0; i < 9; i++) box(near, 'paint', s0 + 1.0, s0 + 1.25, d0 + 0.95 + i * 0.37, d0 + 1.15 + i * 0.37, y + 0.03, y + 0.15 + (i % 3) * 0.05, [C.red, C.brass, C.white, C.terracotta][i % 4]); }
    near.fpane(s1 - 0.1, d0 + 0.7, s1 - 0.1, d1 - 1.9, Y + 1.0, Y + 1.5); box(near, 'dark', s1 - 0.45, s1 - 0.1, d1 - 1.5, d1 - 1.0, 0.95, 1.25, C.black);
    near.flight(s1 - 0.5, Y + 2.14, (d0 + d1) / 2, 0.12, 2.4);
    solid(s0, s1, d0, d1, 0, 2.86, 'wall', 'metal'); solid(s1, s1 + 0.32, d0 + 0.3, d1 - 0.3, 0, 0.97, 'be:counter', 'metal');
    pic(decal, art.canteen, s1, (d0 + d1) / 2, 2.33, 2.6, 0.3, 's+', 0.02); pic(decal, art.menu, s1, d1 - 0.27, 1.55, 0.42, 0.62, 's+', 0.02);
    // four big letters with a galaxy painted over them
    for (let i = 0; i < 12; i++) pic(decal, i === 11 ? art.pesu : art.pesuBack, s0, 29.35, 2.2, 8.2, 2.05, 's+', 0.015 + i * 0.03);
    // sketches of the city over a long bench with sockets
    box(near, 'dark', K.s0 - 0.03, K.s0, 26.4, 40.4, 1.17, 2.74, C.black); pic(decal, art.city, K.s0 - 0.03, 33.4, 1.96, 13.8, 1.5, 's-');
    box(near, 'white', K.s0 - 0.5, K.s0, 25.2, 45.3, 0.36, 0.42, C.white); box(near, 'white', K.s0 - 0.45, K.s0 - 0.38, 25.2, 45.3, 0, 0.36, C.dado); box(near, 'white', K.s0 - 0.12, K.s0, 25.2, 45.3, 0.42, 1.12, C.white); for (let d = 26.6; d < 45; d += 2.3) box(near, 'metal', K.s0 - 0.14, K.s0 - 0.12, d - 0.15, d + 0.15, 0.74, 0.84, C.steel);
    solid(K.s0 - 0.5, K.s0, 25.2, 45.3, 0, 0.42, 'be:bench', 'wood');
    for (const s of [13.3, 15.0, 16.7, 18.4, 20.1, 21.8, 23.5]) potted(s, 45.05, 'box');
  }

  // ================================================================ the south court: a throne of pens before painted mountains
  {
    const d = 19.6, s0 = 13.2, s1 = 18.2;
    box(near, 'dark', s0, s1, d - 1.5, d + 0.1, 0, 0.3, C.black); floor(near, 'hedge', s0 + 0.05, s1 - 0.05, d - 1.45, d, 0.306, C.turf); solid(s0, s1, d - 1.5, d + 0.1, 0, 0.3, 'landing');
    box(near, 'dark', s0, s1, d, d + 0.1, 0.3, 2.9, C.black); solid(s0, s1, d, d + 0.1, 0.3, 2.9); pic(decal, art.throne, (s0 + s1) / 2, d, 1.6, s1 - s0 - 0.1, 2.5, 'd-'); pic(decal, art.sol, (s0 + s1) / 2, d + 0.1, 1.9, 3.2, 0.7, 'd+');
    const c = 16.9, e = d - 0.62, pen = (a: number, r0: number, r1: number, t: number, k: number) => {
      const p = (r: number): [number, number, number] => [c + Math.sin(a) * r, d - 0.16 - t, 0.55 + Math.cos(a) * r], col_ = [col('#7c7168'), col('#6a5244'), col('#85705d'), col('#5f5048')][k % 4];
      beam(near, 'metal', p(r0), p(r1), 0.075, 0.05, col_); beam(near, 'metal', p(r1), p(r1 + 0.12), 0.045, 0.035, C.steelBright); beam(near, 'metal', p(r1 - 0.1), p(r1 - 0.06), 0.1, 0.07, C.brass);
    };
    for (let k = 0; k < 15; k++) { const a = -1.15 + (2.3 * k) / 14; pen(a, 0.3, 1.95 - Math.abs(a) * 0.62, 0, k); } for (let k = 0; k < 11; k++) { const a = -1.0 + (2 * k) / 10; pen(a, 0.3, 1.45 - Math.abs(a) * 0.4, 0.09, k + 1); }
    for (let k = 0; k < 20; k++) { const a = -0.95 + 1.9 * hash(k, 3), r = 0.55 + 0.75 * hash(7, k), q: [number, number, number] = [c + Math.sin(a) * r, d - 0.33, 0.6 + Math.cos(a) * r]; beam(near, 'metal', q, [q[0] + Math.sin(a) * 0.2, q[1], q[2] + Math.cos(a) * 0.2], 0.05, 0.05, C.brass.clone().multiplyScalar(0.75)); beam(near, 'metal', [q[0] - Math.cos(a) * 0.09, q[1], q[2] + Math.sin(a) * 0.09], [q[0] + Math.cos(a) * 0.09, q[1], q[2] - Math.sin(a) * 0.09], 0.035, 0.03, C.steelBright); } // grips between the nibs
    const sit = piece(near, c, e, 0); sit('wood', 0, 0.55, 0, 1.15, 0.5, 0.85, col('#5b4536')); for (const x of [-0.56, 0.56]) { sit('wood', x, 0.85, 0.05, 0.16, 0.24, 0.8, col('#66503f')); for (let k = 0; k < 5; k++) beam(near, 'metal', [c + x, e - 0.34 + k * 0.17, 0.32], [c + x * 1.2, e - 0.3 + k * 0.16, 1.05], 0.05, 0.05, k % 2 ? C.steel : C.brass); }
    for (let k = 0; k < 7; k++) beam(near, 'metal', [c - 0.5 + k * 0.16, e - 0.44, 0.32], [c - 0.42 + k * 0.14, e - 0.42, 0.82], 0.06, 0.04, k % 2 ? C.wood : C.steel);
    solid(c - 0.65, c + 0.65, d - 1.1, d, 0.3, 1.0, 'prop', 'wood');
    // chairs stacked behind the panel
    for (let k = 0; k < 6; k++) chair(18.75, d - 0.2, -Math.PI / 2, 'red', k * 0.13); solid(18.45, 19.05, d - 0.5, d + 0.1, 0, 1.55, 'prop', 'metal');
  }

  // ================================================================ 1401–1406 gazebos, white slats round high tables
  {
    const slats = (s0: number, s1: number, d0: number, d1: number, y0: number, y1: number, pitch = 0.155) => { for (let y = y0; y < y1; y += pitch) box(out, 'paint', s0, s1, d0, d1, y, y + 0.085, C.slat); };
    const pier = (s: number, d: number) => { slats(s - 0.32, s + 0.32, d - 0.32, d + 0.32, 0.22, 2.9); box(out, 'metal', s - 0.22, s + 0.22, d - 0.22, d + 0.22, 0, 2.95, C.steel); solid(s - 0.32, s + 0.32, d - 0.32, d + 0.32, 0, 2.95); };
    for (const [back, front, top] of [[24.95, 21.0, 'solar'], [10.55, 14.4, 'white']] as const) {
      const lo = Math.min(back, front), hi = Math.max(back, front), sg = Math.sign(front - back);
      for (const d of [0.75, 3.75, 6.85, 9.95]) pier(front, d);
      slats(Math.min(back, back + sg * 0.06), Math.max(back, back + sg * 0.06), 0.4, 10.2, 0.25, 2.9); slats(lo, hi, 0.4, 0.46, 0.25, 3.25);
      for (const d of [3.75, 6.85]) { const a = back, b = back + sg * 2.1; slats(Math.min(a, b), Math.max(a, b), d - 0.03, d + 0.03, 0.25, 2.0); solid(a, b, d - 0.08, d + 0.08, 0, 2.05); }
      for (const d of [5.2, 8.4]) for (const s of [back]) box(out, 'metal', s - 0.05, s + 0.05, d - 0.05, d + 0.05, 0, 2.95, C.steel);
      box(out, 'paint', lo - 0.35, hi + 0.35, 0.3, 10.45, 2.95, 3.07, C.frame); solid(lo - 0.3, hi + 0.3, 0.3, 10.4, 2.95, 3.07, 'roof', 'metal');
      if (top === 'solar') panels(lo, hi, 0.9, 9.9, 2, 5, 3.2);
      for (const d of [2.2, 5.3, 8.4]) {
        const s = (back + front) / 2 - sg * 0.35; box(near, 'paint', s - 1.0, s + 1.0, d - 0.38, d + 0.38, 0.98, 1.03, C.white); for (const a of [-0.94, 0.94]) for (const b of [-0.32, 0.32]) box(near, 'metal', s + a - 0.025, s + a + 0.025, d + b - 0.025, d + b + 0.025, 0, 0.98, C.white);
        for (const a of [-0.94, 0.94]) box(near, 'metal', s + a - 0.02, s + a + 0.02, d - 0.32, d + 0.32, 0.3, 0.34, C.white);
        solid(s - 1.0, s + 1.0, d - 0.4, d + 0.4, 0, 1.03, 'prop', 'metal');
        for (const a of [-0.5, 0.5]) for (const b of [-1, 1]) if (hash(s + a, d + b) > 0.25) stoolBlue(s + a, d + b * 0.72, b > 0 ? Math.PI : 0);
      }
    }
    for (const [s, d] of [[18.9, 9.4], [20.0, 9.9], [15.5, 9.8]]) potted(s, d, 'pot');
    // string lights across the open terrace
    for (let r = 0; r < 4; r++) { const d = 1.6 + r * 2.7, n = 14; let prev: [number, number, number] | null = null; for (let k = 0; k <= n; k++) { const f = k / n, p: [number, number, number] = [14.5 + 6.4 * f, d + (r % 2 ? 1 - f : f) * 1.6, 2.95 - Math.sin(Math.PI * f) * 0.45]; if (prev) beam(near, 'dark', prev, p, 0.012, 0.012, C.dark); prev = p; if (k % 2) { const q = v3(...p); near.b('emissive').box(q[0], q[1] - 0.05, q[2], 0.06, 0.08, 0.06, 0, col('#ffffff')); } } }
  }

  // ================================================================ 1411 SOL Stand, 1410 Faculty Zone
  {
    const y = 3.2;
    for (let yy = 0.25; yy < 3.1; yy += 0.155) box(out, 'paint', -25.1, -10.5, 0.4, 0.46, yy, yy + 0.085, C.slat);
    for (const s of [-25.0, -21.4, -17.8, -14.2, -10.6]) box(out, 'metal', s - 0.05, s + 0.05, 0.46, 0.56, 0, 3.1, C.steel);
    for (const [d0, d1] of [[1.2, 4.9], [5.7, 9.4]]) canopyFlat(-25.0, -10.6, d0, d1, y);
    for (const s of [-23.2, -19.4, -15.6, -11.8]) for (const d of [5.3, 10.2]) { box(out, 'metal', s - 0.07, s + 0.07, d - 0.07, d + 0.07, 0, y, C.steelBright); cl.addCircle(...P(s, d), 0.12, y, 'metal', 'lamp', Y); for (const e of [-1, 1]) beam(near, 'metal', [s, d, 2.3], [s + e * 0.4, d, 2.45], 0.03, 0.03, C.rail); const q = P(s + 0.42, d); near.b('dark').box(q[0], Y + 2.45, q[1], 0.1, 0.1, 0.1, 0.4, C.black); for (const t of [0, 2.1, 4.2]) beam(near, 'dark', [s + 0.42, d, 2.47], [s + 0.42 + Math.cos(t) * 0.34, d + Math.sin(t) * 0.34, 2.5], 0.09, 0.012, C.black); }
    for (const s of [-23.0, -19.2, -15.4, -11.7]) for (const d of [3.0, 7.6]) {
      if (s < -22 && d < 5) continue; // (crates: search spot)
      const p = piece(near, s, d, (hash(s, d) - 0.5) * 0.08);
      p('polished', 0, 0.74, 0, 2.3, 0.05, 0.8, C.steelBright); for (const e of [-1, 1]) { p('polished', 0, 0.45, e * 0.72, 2.3, 0.05, 0.32, C.steelBright); for (const x of [-0.85, 0.85]) { p('metal', x, 0.36, 0, 0.06, 0.72, 0.06, C.steel); p('metal', x, 0.42, e * 0.36, 0.05, 0.05, 0.72, C.steel); p('metal', x, 0.21, e * 0.72, 0.05, 0.42, 0.05, C.steel); } }
      solid(s - 1.18, s + 1.18, d - 0.44, d + 0.44, 0, 0.77, 'prop', 'metal'); for (const e of [-1, 1]) solid(s - 1.18, s + 1.18, d + e * 0.56, d + e * 0.9, 0, 0.46, 'prop', 'metal');
    }
    for (const s of [-24.2, -19.0, -13.4]) potted(s, 1.15, 'box');
    pic(decal, art.stand, -M.s - M.t, 9.6, 2.5, 1.6, 0.34, 's-');

    // faculty zone: the glazed cabin, black wicker chairs round granite tables, the world on the north wall
    const a = -16.2, b = -10.2, c = 28.2, e = 33.4, hh = 2.7;
    solid(a, b, c, e, 0, hh + 0.1, 'wall', 'wood'); box(near, 'white', a, b, c, e, 0, 0.1, C.dado); box(out, 'plaster', a - 0.25, b + 0.25, c - 0.25, e + 0.25, hh, hh + 0.14, col('#6f7a80'));
    for (const [n, along, at, lo, hi] of [[5, 's', c, a, b], [5, 's', e, a, b], [4, 'd', a, c, e], [4, 'd', b, c, e]] as [number, Axis, number, number, number][]) {
      const r = (u0: number, u1: number, y0: number, y1: number, t = 0.05) => box(near, 'paint', ...(along === 's' ? [u0, u1, at - t, at + t] : [at - t, at + t, u0, u1]) as [number, number, number, number], y0, y1, C.white);
      for (let k = 0; k <= n; k++) { const u = lo + ((hi - lo) * k) / n; r(u - 0.07, u + 0.07, 0, hh, 0.07); if (k < n) { const v = lo + ((hi - lo) * (k + 1)) / n; for (let j = 1; j < 5; j++) r(u + ((v - u) * j) / 5 - 0.03, u + ((v - u) * j) / 5 + 0.03, 0.42, 0.66); for (let j = 1; j < 7; j++) r(u + ((v - u) * j) / 7 - 0.025, u + ((v - u) * j) / 7 + 0.025, 2.2, hh); } }
      for (const [y0, y1] of [[0.34, 0.42], [0.66, 0.74], [2.12, 2.2], [hh - 0.06, hh]]) r(lo, hi, y0, y1); r(lo, hi, 0.1, 0.34, 0.03);
      if (along === 's') near.fpane(lo, at, hi, at, Y + 0.74, Y + 2.12); else near.fpane(at, lo, at, hi, Y + 0.74, Y + 2.12);
    }
    box(near, 'polished', -15.2, -11.2, 30.2, 31.4, 0.7, 0.76, C.black); for (const s of [-14.6, -11.8]) box(near, 'metal', s - 0.3, s + 0.3, 30.6, 31, 0.1, 0.7, C.steel); for (let k = 0; k < 5; k++) for (const g of [-1, 1]) chair(-14.8 + k * 0.8, 30.8 + g * 0.95, g > 0 ? Math.PI : 0, 'black');
    near.flight(-13.2, Y + hh - 0.05, 30.8, 2.4, 0.14);
    box(near, 'dark', -K.s0, -K.s0 + 0.03, 24.9, 33.5, 1.17, 2.74, C.black); pic(decal, art.world, -K.s0 + 0.03, 29.2, 1.96, 8.44, 1.5, 's+');
    box(near, 'white', -K.s0, -K.s0 + 0.5, 24.8, 33.8, 0.36, 0.42, C.white); box(near, 'white', -K.s0 + 0.38, -K.s0 + 0.45, 24.8, 33.8, 0, 0.36, C.dado); box(near, 'white', -K.s0, -K.s0 + 0.12, 24.8, 33.8, 0.42, 1.12, C.white); solid(-K.s0, -K.s0 + 0.5, 24.8, 33.8, 0, 0.42, 'be:bench', 'wood');
    for (const [s, d] of [[-22.2, 26.6], [-22.2, 31.6], [-18.6, 32.2]]) { box(near, 'polished', s - 0.45, s + 0.45, d - 1.1, d + 1.1, 0.7, 0.76, col('#3a4046')); box(near, 'metal', s - 0.05, s + 0.05, d - 0.8, d + 0.8, 0.1, 0.2, C.steel); for (const k of [-0.7, 0.7]) box(near, 'metal', s - 0.05, s + 0.05, d + k - 0.05, d + k + 0.05, 0, 0.7, C.steel); solid(s - 0.6, s + 0.6, d - 1.1, d + 1.1, 0, 0.77, 'prop', 'metal'); for (const k of [-0.6, 0.2]) for (const g of [-1, 1]) chair(s + g * 0.72, d + k + 0.2, g > 0 ? -Math.PI / 2 : Math.PI / 2, 'black'); }
    for (const [s, d] of [[-24.0, 33.4], [-18.0, 33.4], [-10.0, 24.9]]) potted(s, d, 'urn');
    pic(decal, art.faculty, -M.s - M.t, 28.6, 2.5, 1.6, 0.34, 's-');
  }
  /** Open frame of white beams with panels laid in it (the two long slots of the satellite picture). */
  function canopyFlat(s0: number, s1: number, d0: number, d1: number, y: number): void {
    for (const s of [s0, (s0 + s1) / 2, s1]) box(out, 'paint', s - 0.18, s + 0.18, d0, d1, y, y + 0.2, C.frame);
    for (const d of [d0, d1]) box(out, 'paint', s0 - 0.18, s1 + 0.18, d - 0.18, d + 0.18, y, y + 0.21, C.frame);
    const m = (s0 + s1) / 2; for (const [a, b] of [[s0 + 0.2, m - 0.2], [m + 0.2, s1 - 0.2]]) panels(a, b, d0 + 0.2, d1 - 0.2, 7, 2, y + 0.14);
  }

  // ================================================================ furniture
  /** Long canteen table along d: black top with a white edge on steel H legs, red chairs pushed in or pulled out. */
  function table(s: number, d: number, half: number): void {
    const t = hash(s, d), fell = t > 0.86;
    if (fell) { // turned over for cover
      box(near, 'polished', s - 0.34, s - 0.28, d - half, d + half, 0, 0.9, C.black); box(near, 'paint', s - 0.28, s - 0.25, d - half, d + half, 0, 0.9, C.white); for (const k of [-0.6, 0.6]) box(near, 'metal', s - 0.25, s + 0.42, d + k * half - 0.04, d + k * half + 0.04, 0.2, 0.7, C.steel);
      solid(s - 0.34, s + 0.42, d - half, d + half, 0, 0.9, 'prop', 'metal');
    } else {
      box(near, 'polished', s - 0.42, s + 0.42, d - half, d + half, 0.725, 0.755, C.black); box(near, 'paint', s - 0.43, s + 0.43, d - half - 0.01, d + half + 0.01, 0.69, 0.725, C.white);
      for (const k of [-0.72, 0, 0.72]) { box(near, 'metal', s - 0.34, s + 0.34, d + k * half - 0.04, d + k * half + 0.04, 0, 0.05, C.steel); for (const e of [-0.14, 0.14]) box(near, 'metal', s + e - 0.03, s + e + 0.03, d + k * half - 0.03, d + k * half + 0.03, 0.05, 0.69, C.steel); }
      solid(s - 0.58, s + 0.58, d - half, d + half, 0, 0.76, 'prop', 'metal');
    }
    const n = Math.floor((half * 2) / 0.68);
    for (let k = 0; k < n; k++) for (const e of [-1, 1]) { const u = d - half + 0.36 + k * ((half * 2 - 0.72) / (n - 1)), r = hash(u, s + e); if (r < (fell ? 0.6 : 0.14)) continue; chair(s + e * (0.68 + r * 0.16), u, (e > 0 ? -Math.PI / 2 : Math.PI / 2) + (r - 0.5) * 0.5, 'red'); }
  }
  /** Sheet bent along a profile of [place, height] points and drawn out along the other axis (hoods, rounded brows). */
  function extrude(k: InteriorKit, key: DetailKey, axis: Axis, prof: [number, number][], a0: number, a1: number, c: THREE.Color): void {
    const b = k.b(key), dir = axis === 's' ? BE_FRAME.s : BE_FRAME.d, at = (q: number, a: number, y: number) => (axis === 's' ? v3(q, a, y) : v3(a, q, y)), mid = prof[prof.length >> 1], inner: [number, number] = [(prof[0][0] + prof[prof.length - 1][0]) / 2, (prof[0][1] + prof[prof.length - 1][1]) / 2];
    for (let i = 0; i + 1 < prof.length; i++) {
      const [p, q] = [prof[i], prof[i + 1]]; let n: [number, number] = [q[1] - p[1], p[0] - q[0]]; if (n[0] * (mid[0] - inner[0]) + n[1] * (mid[1] - inner[1]) < 0) n = [-n[0], -n[1]];
      const l = Math.hypot(...n), N: [number, number, number] = [(dir[0] * n[0]) / l, n[1] / l, (dir[1] * n[0]) / l], v = [at(p[0], a0, p[1]), at(p[0], a1, p[1]), at(q[0], a1, q[1]), at(q[0], a0, q[1])];
      const u = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], w = [v[3][0] - v[0][0], v[3][1] - v[0][1], v[3][2] - v[0][2]], cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const ids = v.map((x, e) => b.vert(x[0], x[1], x[2], N[0], N[1], N[2], e === 1 || e === 2 ? (a1 - a0) / 2 : 0, e > 1 ? 0.5 : 0, c));
      if (cr[0] * N[0] + cr[1] * N[1] + cr[2] * N[2] > 0) b.quad(ids[0], ids[1], ids[2], ids[3]); else b.quad(ids[3], ids[2], ids[1], ids[0]);
    }
  }
  /** Moulded plastic chair on four splayed steel legs (red: canteen, black: study tables). Faces +z of its own frame. */
  function chair(s: number, d: number, yaw: number, kind: 'red' | 'black', lift = 0): void {
    const c = kind === 'red' ? C.red : C.black, o = P(s, d), r = F.rot + yaw, cs = Math.cos(r), sn = Math.sin(r), b = near.b('paint'), m = near.b('metal');
    const W = (x: number, y: number, z: number): [number, number, number] => [o[0] + x * cs + z * sn, Y + lift + y, o[1] - x * sn + z * cs];
    // [z, height, half width] from the lip of the seat to the top of the back
    const prof = CHAIR;
    for (let i = 0; i + 1 < prof.length; i++) {
      const p = prof[i], q = prof[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nz = (q[1] - p[1]) / l, ny = (p[0] - q[0]) / l; // towards the sitter
      for (const g of [1, -1]) {
        const t = g > 0 ? 0 : -0.022, n: [number, number, number] = [nz * sn * g, ny * g, nz * cs * g], sh = g > 0 ? c : DARKER[kind];
        const v = [W(-p[2], p[1] + ny * t, p[0] + nz * t), W(p[2], p[1] + ny * t, p[0] + nz * t), W(q[2], q[1] + ny * t, q[0] + nz * t), W(-q[2], q[1] + ny * t, q[0] + nz * t)].map((x) => b.vert(x[0], x[1], x[2], n[0], n[1], n[2], 0, 0, sh));
        if (g > 0) b.quad(v[0], v[1], v[2], v[3]); else b.quad(v[3], v[2], v[1], v[0]);
      }
      for (const e of [-1, 1]) { // the rim
        const v = [W(e * p[2], p[1], p[0]), W(e * q[2], q[1], q[0]), W(e * q[2], q[1] - ny * 0.022, q[0] - nz * 0.022), W(e * p[2], p[1] - ny * 0.022, p[0] - nz * 0.022)].map((x) => b.vert(x[0], x[1], x[2], e * cs, 0, -e * sn, 0, 0, c));
        if (e < 0) b.quad(v[0], v[1], v[2], v[3]); else b.quad(v[3], v[2], v[1], v[0]);
      }
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.beam(W(x * 0.175, 0.44, z * 0.16 - 0.01), W(x * 0.215, -lift * 0 + 0, z * 0.225 - 0.01), 0.024, 0.024, C.steelBright);
  }
  function stoolBlue(s: number, d: number, yaw: number): void {
    const p = piece(near, s, d, yaw); p('paint', 0, 0.74, 0, 0.44, 0.05, 0.42, C.blue); p('paint', 0, 0.95, -0.2, 0.44, 0.36, 0.04, C.blue); for (const x of [-0.22, 0.22]) p('paint', x, 0.84, -0.05, 0.03, 0.18, 0.3, C.blue);
    p('metal', 0, 0.38, 0, 0.05, 0.68, 0.05, C.steelBright); for (const a of [0, 1.05, 2.1]) piece(near, s, d, yaw + a)('metal', 0, 0.06, 0, 0.5, 0.03, 0.04, C.steelBright); p('metal', 0, 0.34, 0, 0.3, 0.02, 0.3, C.steel);
  }
  /** Crown of arching fronds (pictures with a cut-out edge): a cycad, or a palm with upright canes when `tall`. */
  function plant(s: number, d: number, y: number, r: number, n: number, tall = false): void {
    const u = tall ? art.fan : art.frond, o = P(s, d);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * (tall ? 7.8 : 4) + hash(s, k) * 0.7, l = r * (0.8 + 0.4 * hash(k, d)), lift = tall ? 0.25 + 1.0 * (k / n) : 0, up = tall ? 0.35 : k % 2 ? 0.95 : 0.5, w = tall ? l * 0.5 : l * 0.17, ca = Math.cos(a), sa = Math.sin(a);
      const pt = (f: number, e: number): [number, number, number] => [o[0] + ca * l * f * (tall ? 0.85 : 1) - sa * e * w, Y + y + lift + l * (up * f * 1.25 - (up + (tall ? 0.55 : 0.35)) * 0.62 * f * f) - Math.abs(e) * w * 0.12, o[1] + sa * l * f * (tall ? 0.85 : 1) + ca * e * w];
      for (let q = 0; q < 3; q++) for (const g of [1, -1]) {
        const f0 = q / 3, f1 = (q + 1) / 3, V = (f: number, e: number) => leaves.vert(...pt(f, e), ca * 0.55, g * 0.8, sa * 0.55, u[0] + (u[2] - u[0]) * f, e < 0 ? u[1] : u[3]), v = [V(f0, -1), V(f1, -1), V(f1, 1), V(f0, 1)];
        if (g > 0) leaves.quad(v[3], v[2], v[1], v[0]); else leaves.quad(v[0], v[1], v[2], v[3]);
      }
      if (tall && k % 2 === 0) beam(near, 'dark', [s + (ca * 0.06) / 1, d, y], [s + ca * 0.1, d + sa * 0.1, y + lift + 0.05], 0.02, 0.02, C.leafDark);
    }
  }
  /** Square orange planter with a small cycad, round brass jar with an areca, tapered black urn. */
  function potted(s: number, d: number, kind: 'box' | 'pot' | 'urn'): void {
    if (kind === 'box') { box(near, 'plaster', s - 0.2, s + 0.2, d - 0.2, d + 0.2, 0, 0.75, C.terracotta); plant(s, d, 0.75, 0.55, 16, false); solid(s - 0.22, s + 0.22, d - 0.22, d + 0.22, 0, 0.9, 'planter'); }
    else if (kind === 'urn') { box(near, 'dark', s - 0.18, s + 0.18, d - 0.18, d + 0.18, 0, 0.7, C.black); plant(s, d, 0.7, 0.55, 14, false); solid(s - 0.2, s + 0.2, d - 0.2, d + 0.2, 0, 0.85, 'planter'); }
    else { for (const [r, y, hh] of [[0.24, 0, 0.12], [0.36, 0.12, 0.38], [0.3, 0.5, 0.14], [0.2, 0.64, 0.1]]) post(near, 'metal', s, d, r, y, hh, s < 19 ? C.brass : C.terracotta.clone().multiplyScalar(0.7), 14); plant(s, d, 0.74, 0.62, 34, true); cl.addCircle(...P(s, d), 0.36, 0.9, 'concrete', 'planter', Y); }
  }

  // ================================================================ lamps after dark
  const lamp = (s: number, d: number, y: number, alongS: boolean, hang = 0) => {
    const [a, b] = alongS ? [0.6, 0.05] : [0.05, 0.6];
    box(near, 'metal', s - a - 0.02, s + a + 0.02, d - b - 0.02, d + b + 0.02, y, y + 0.05, C.white); box(near, 'emissive', s - a, s + a, d - b, d + b, y - 0.03, y, col('#ffffff')); if (hang) for (const e of [-1, 1]) box(near, 'metal', s + e * a * 0.8 - 0.006, s + e * a * 0.8 + 0.006, d + e * b * 0.8 - 0.006, d + e * b * 0.8 + 0.006, y + 0.05, y + hang, C.rail);
    kit.lampPoints.push(new THREE.Vector3(...v3(s, d, y - 0.25)));
  };
  for (const s of [13.7, 21.3]) for (const d of [27.7, 35.4, 43.2]) lamp(s, d, 4.2, false, 1.4);
  for (const s of [12.6, 21.4]) { lamp(s, 13.6, 3.2, true, 0.4); lamp(s, 21.6, 3.2, true, 0.4); }
  for (const s of [-21.4, -12.6]) { lamp(s, 13.6, 3.2, true, 0.4); lamp(s, 21.6, 3.2, true, 0.4); }
  for (const s of [-21.2, -13.6]) lamp(s, 27.0, 4.0, true, 0.9);
  for (const s of [-21.3, -13.7]) lamp(s, 5.3, 2.9, true, 0.3);
  for (const s of [12.6, 23.0]) lamp(s, 5.3, 2.85, false, 0.1);
  kit.lampPoints.push(new THREE.Vector3(...v3(17.7, 5, 2.6)));

  // ================================================================ everything on top: panels, plant, tanks
  {
    const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, F.rot, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.16));
    const field = (s0: number, s1: number, d0: number, d1: number, rows: number, y: number) => { const rs = (s1 - s0) / rows; for (let r = 0; r < rows; r++) for (let d = d0; d + 4 <= d1 + 0.01; d += 4.08) { const q = P(s0 + rs * (r + 0.5), d + 2); ctx.solar.push(new THREE.Matrix4().compose(new THREE.Vector3(q[0], Y + y + 0.75, q[1]), tilt, new THREE.Vector3(rs - 0.75, 0.05, 4))); } };
    field(-39.4, -32.6, 1.5, 34.2, 3, 0); field(-9, 8.6, 12.5, 45.6, 6, hr); field(-28.9, -25.6, 2.2, 18.8, 1, K.roof); field(25.6, 28.9, 2.2, 22.8, 1, K.roof);
    const cab = (s0: number, s1: number, d0: number, d1: number, y: number) => { box(out, 'plaster', s0, s1, d0, d1, 0, y, col('#e4d9c6')); box(out, 'concrete', s0 - 0.2, s1 + 0.2, d0 - 0.2, d1 + 0.2, y, y + 0.14, C.frame); };
    cab(31.6, 35.2, 30.6, 35.4, 2.7); cab(36.4, 38.0, 29.6, 31.0, 1.6); cab(-8.9, -6.4, 7.0, 10.4, 0); // (the last one marks the lift room: see below)
    box(out, 'plaster', -3.2, 3.2, 7.2, 10.8, hr, hr + 1.1, col('#d9cdb9')); box(out, 'concrete', -3.4, 3.4, 7.0, 11.0, hr + 1.1, hr + 1.25, C.frame);
    for (let k = 0; k < 7; k++) { box(out, 'paint', 30.6, 31.3, 4 + k * 2.1, 5.1 + k * 2.1, 0.15, 1.05, C.gutter); box(out, 'dark', 31.3, 31.32, 4.15 + k * 2.1, 4.95 + k * 2.1, 0.3, 0.95, C.rail); }
    for (const [s, d] of [[32.6, 38.4], [34.1, 38.4], [32.6, 40.2], [34.1, 40.2]]) { const q = P(s, d); ctx.tanks.push(new THREE.Matrix4().compose(new THREE.Vector3(q[0], Y + 0.3, q[1]), new THREE.Quaternion(), new THREE.Vector3(0.75, 1.5, 0.75))); }
  }

  // ================================================================ assemble
  const dMat = new THREE.MeshStandardMaterial({ map: art.tex, alphaTest: 0.4, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const gMat = mainsPowered(new THREE.MeshBasicMaterial({ map: art.tex, color: new THREE.Color(1.05, 1.05, 1.05), alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const dayMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  let last = -1;
  kit.updatables.push(() => { const n = worldUniforms.uNight.value; if (n !== last) { last = n; const k = (1 - n) ** 2; dayMat.color.setRGB(0.016 + 1.2 * k, 0.022 + 1.2 * k, 0.038 + 1.18 * k); } });
  const mesh = (b: GeoBuffer, m: THREE.Material, name: string) => { const o = new THREE.Mesh(b.toGeometry(), m); o.name = name; o.receiveShadow = m === dMat; o.matrixAutoUpdate = false; o.updateMatrix(); return o; };
  near.castKeys = new Set(['plaster', 'white', 'wood', 'polished', 'granite', 'metal', 'paint']);
  const up = new THREE.Group(), down = new THREE.Group(), lod = new RoofLOD();
  up.name = 'beTop:near'; down.name = 'beTop:far'; lod.name = 'beTop:lod';
  for (const m of near.meshes()) up.add(m);
  // (names with "decal" and "glass" in them are left out of the light grid: pictures and blinds block nothing)
  { const o = mesh(leaves, new THREE.MeshStandardMaterial({ map: art.tex, alphaTest: 0.4, roughness: 1, envMapIntensity: 0.5 }), 'beTop:decalLeaves'); o.receiveShadow = true; up.add(o); }
  up.add(mesh(decal, dMat, 'beTop:decal'), mesh(glow, gMat, 'beTop:decalGlow'), mesh(day, dayMat, 'beTop:glassDay'));
  { const o = mesh(roofGlass, new THREE.MeshStandardMaterial({ color: 0xd3dddb, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }), 'beTop:glassRoof'); o.receiveShadow = false; up.add(o); }
  for (const m of far.meshes()) { m.name = 'beTop:farGlass'; m.castShadow = false; down.add(m); }
  lod.addLevel(up, 0); lod.addLevel(down, 1e6);
  kit.group.add(lod);
}
export type { WorldKit };
