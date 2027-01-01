import { CAMPAIGN_SPOTS } from '../../sim/campaign/spots';
import { FLOOR_Y, RACK } from '../gjb/examhalls';
import { GJB_AC as A } from '../layout';
import type { PutOpts } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, Y = 0.016, TOP = A.dais[4] + 0.02;
/** the same in world heights, for what does not go through `put` */
const WY = A.y + Y;

/**
 * The Assessment Centre (gjb/examhalls.ts): the exam nobody ended. 48 desks, 35 of them taken (CAMPAIGN_SPOTS.hallSeats),
 * bags on the racks in the room across the corridor, shoes along the corridor as in the GJB tour (8:47–9:00). Inside the hall everything is in
 * its place; the corridor is where people did run.
 */
export function assessment(s: Stage): void {
  const S = CAMPAIGN_SPOTS, Q = A.seats;
  const put = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { ...o, y: A.y + (o.y ?? Y) });
  // characters look along (−sin, −cos) of their yaw, props along (+sin, +cos)
  const yaw = S.hallFace + PI, fz = Math.cos(yaw);
  const desk = (x: number, z: number, empty = false) => {
    const j = s.span(-0.04, 0.04), side = s.span(-0.04, 0.04);
    put('desk_exam', x + side, z + fz * (0.54 + s.span(-0.02, 0.03)), yaw + PI + j, { solid: { h: 0.77, w: 1.08 }, force: true }); // (narrower than drawn: 0.9 m between the files)
    if (empty) put('chair', x + side, z + fz * 0.2, yaw + j * 2, { solid: false, force: true }); // pushed in
    else put('chair', x + side, z + fz * 0.05, yaw + j * 1.6, { solid: false, force: true });
  };
  for (const [x, z] of S.hallSeats) desk(x, z);
  for (let r = Q.taken; r < Q.rows; r++) for (let f = 0; f < Q.files; f++) if (r < Q.rows - 1 || f > 0) desk(Q.x0 + f * Q.dx, Q.z0 + r * Q.dz, true);
  // the invigilator's table on the dais, the board that keeps the score, the clock that stopped
  const [dx, , dz] = S.hallDesk.pos;
  put('table', dx, dz, PI + 0.02, { y: TOP, solid: { h: 0.75 }, force: true }); put('chair', dx + 0.1, dz + 0.72, PI + 0.12, { y: TOP, solid: false, force: true });
  put('booklets', dx - 0.45, dz - 0.05, 0.06, { y: TOP + 0.75, force: true }); put('booklets', dx + 0.05, dz + 0.1, -0.1, { y: TOP + 0.75, force: true }); put('jug', dx + 0.52, dz + 0.05, 0.4, { y: TOP + 0.75, force: true }); put('clipboard', dx + 0.2, dz - 0.18, PI + 0.2, { y: TOP + 0.75, force: true });
  put('examboard', A.dais[2] - 1.35, A.dais[3] - 0.75, PI + 0.22, { y: TOP, solid: 'box', force: true });
  put('wallclock', (A.dais[0] + A.dais[2]) / 2, A.hall[3] - 0.13, PI, { y: 3.05, scale: 1.3, force: true, shadow: false, big: true });
  // back of the hall: spare chairs stacked, the second invigilator's table with the absentee list
  const zb = A.hall[1];
  put('table', -17.6, zb + 1.7, 0.04, { solid: { h: 0.75 } }); put('clipboard', -17.9, zb + 1.7, 0.2, { y: Y + 0.75 }); put('booklets', -17.3, zb + 1.65, 0.1, { y: Y + 0.75 }); put('chair', -17.6, zb + 0.95, 0.1, { solid: false });
  for (const x of [-33.9, -33.3, -32.7]) for (let k = 0; k < 4; k++) put('chair', x, zb + 0.65 + k * 0.03, 0.03 * k, { y: Y + k * 0.11, solid: k ? false : { h: 1.1 }, force: true, shadow: k === 0 });
  put('dispenser', -15.3, zb + 1.5, -H, { solid: 'box' });
  // the bag room: 35 bags on the racks' shelves, a table for the phones, the notices over the hall's door
  let n = 0;
  for (const [x0, x1, z0] of RACK.rows.slice().reverse()) for (const [k, y] of RACK.shelves.entries()) for (let x = x0 + 0.5; x < x1 - 0.3 && n < 35; x += k === 2 ? 0.95 : 0.7) {
    n++;
    put(s.R() < 0.86 ? 'backpack' : 'duffel', x + s.span(-0.05, 0.05), z0 + RACK.depth / 2, s.span(-0.16, 0.16), { y: y + FLOOR_Y, solid: false, force: true, shadow: false });
  }
  const tx = -16.1, tz = -88.8;
  put('table', tx, tz, H, { solid: { h: 0.75 } }); put('phones', tx, tz - 0.25, H, { y: Y + 0.75 }); put('phones', tx + 0.02, tz + 0.42, -H, { y: Y + 0.75 }); put('chair', tx + 0.1, tz + 1.2, 2.6, { solid: false });
  const zN = A.corrN[1] + 0.125, zS = A.corrN[3] - 0.125;
  s.d.poster('hall', A.back[0] - A.back[1] / 2 - 1.5, A.y + 1.8, zS, PI, 1.0);
  s.d.poster('poster_silence', A.back[0] + A.back[1] / 2 + 2.3, A.y + 1.75, zS, PI, 0.62);
  s.d.poster('poster_silence', -14.2, A.y + 1.75, zN, 0, 0.62);
  s.d.poster('poster_silence', A.front[0] - 3.2, A.y + 1.75, A.corrS[1] + 0.125, 0, 0.62);
  // shoes: heaps along both walls of the north corridor, thicker by the doors (GJB tour 8:41–8:58), fewer in the south one
  const SHOES = ['#1b1b1d', '#26211e', '#1b1b1d', '#4a3828', '#d9d5cc', '#8d7a62', '#1f2a44', '#6a6b6e', '#c9c2b4', '#7c2f2a'];
  for (const [K, far, thin] of [[A.corrN, 27, 0], [A.corrS, 13, 0.35]] as [readonly number[], number, number][]) for (const [sz, dir] of [[K[3] - 0.42, -1], [K[1] + 0.42, 1]] as [number, number][]) for (let x = (thin ? -14 : K[2]) - 1.8; x > (thin ? -14 : K[2]) - far; x -= s.span(0.02, 0.09)) {
    const doors = thin ? [A.front] : dir < 0 ? [A.back] : [A.bagDoor];
    if (doors.some(([d, w]) => Math.abs(x - d) < w / 2 + 0.3)) continue;
    if (Math.sin(x * 1.15 + dir) < (dir > 0 ? 0.35 : -0.1) + thin) continue; // heaps with gaps between them, fewer on the right-hand side
    put(s.R() < 0.55 ? 'shoe' : 'slippers', x, sz - dir * 0.12 + dir * Math.pow(s.R(), 1.5) * 0.75, s.turn(), { solid: false, force: true, shadow: false, color: s.pick(SHOES) });
  }
  for (const [x, z, r] of [[-10.3, -85.0, 0.1], [-13.6, -83.0, 2.9], [-21.0, -83.1, 3.0], [-27.1, -83.0, 3.3], [-29.8, -85.0, 0.2], [-36.2, -83.1, 2.8]]) put(s.R() < 0.7 ? 'backpack' : 'books', x, z, r, { solid: false });
  // water half-way down the corridor, as in the tour
  put('dispenser', -33.6, -84.95, 0, { solid: 'box' }); put('bucket', -34.3, -84.95, 0.3, { solid: false }); put('trashcan', -35.0, -84.9, 0, { solid: false });
  put('extbox', A.corrE[2] - 0.105, -52.6, -H, { y: 1.0, solid: false, force: true, tilt: false, shadow: false }); // by the south lifts
  // and the ones who left in a hurry
  s.trail([[-16.9, -57.5], [-16.6, -54.6], [-8, -54.3], [2, -54.2], [12.5, -54.0], [12.5, -60]], 0.7, WY, 0.8, true); s.papers(-15.4, -54.4, 1.6, 4, WY); s.papers(-22.8, -84.2, 1.4, 3, WY); s.belongings(4.5, -86.8, 2.6, 6, WY); s.papers(8.2, -88.4, 2.4, 4, WY);
  s.fallenChairs('chair', 7.4, -88.6, 1.0, 3, WY); s.body('sheet', 14.6, -84.2, 0.1, WY); put('extbox', 10.4, A.foyer[1] + 0.105, 0, { y: 1.0, solid: false, force: true, tilt: false, shadow: false }); put('wetfloor', 1.0, -54.9, 0.5, { solid: false });
}
