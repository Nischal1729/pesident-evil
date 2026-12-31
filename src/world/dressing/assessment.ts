import { CAMPAIGN_SPOTS } from '../../sim/campaign/spots';
import { RACK } from '../gjb/assessment';
import { GJB_AC as A, GJB_L1 } from '../layout';
import type { PutOpts } from './kit';
import type { Stage } from './stage';

const PI = Math.PI, H = PI / 2, Y = GJB_L1 + 0.05, TOP = GJB_L1 + A.dais[4] + 0.02;

/**
 * The Assessment Centre (gjb/assessment.ts): the exam nobody ended. 48 desks, 35 of them taken (CAMPAIGN_SPOTS.hallSeats),
 * bags on the racks outside, shoes along the corridor as in the GJB tour (8:47–9:00). Inside the hall everything is in
 * its place; the corridor is where people did run.
 */
export function assessment(s: Stage): void {
  const S = CAMPAIGN_SPOTS, Q = A.seats;
  const put = (n: string, x: number, z: number, yaw = 0, o: PutOpts = {}) => s.put(n, x, z, yaw, { y: Y, ...o });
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
  put('wallclock', (A.dais[0] + A.dais[2]) / 2, A.hall[3] - 0.13, PI, { y: GJB_L1 + 3.35, scale: 1.3, force: true, shadow: false, big: true });
  // back of the hall: spare chairs stacked, the second invigilator's table with the absentee list
  put('table', 80.4, -56.2, 0.04, { solid: { h: 0.75 } }); put('clipboard', 80.1, -56.2, 0.2, { y: Y + 0.75 }); put('booklets', 80.7, -56.25, 0.1, { y: Y + 0.75 }); put('chair', 80.4, -56.95, 0.1, { solid: false });
  for (const x of [66.5, 67.1, 67.7]) for (let k = 0; k < 4; k++) put('chair', x, -57.35 + k * 0.03, 0.03 * k, { y: Y + k * 0.11, solid: k ? false : { h: 1.1 }, force: true, shadow: k === 0 });
  put('dispenser', 82.7, -56.6, -H, { solid: 'box' });
  put('extbox', A.corridor[2] - 0.105, A.hall[3] + 3.2, -H, { y: GJB_L1 + 1.0, solid: false, force: true, tilt: false, shadow: false }); // by the south exit
  // racks in the bag lobby: 35 bags on three shelves, a table for the phones, the notice over it
  const [bx0, bz0, bx1] = A.bags, zr = bz0 + 0.12 + RACK.depth / 2;
  let n = 0;
  for (const [k, y] of RACK.shelves.entries()) for (let x = bx0 + 1.8; x < bx1 - 4.6 && n < 35; x += k === 2 ? 0.75 : 0.56) {
    n++;
    put(s.R() < 0.86 ? 'backpack' : 'duffel', x + s.span(-0.05, 0.05), zr, s.span(-0.16, 0.16), { y: GJB_L1 + y, solid: false, force: true, shadow: false });
  }
  const tx = bx1 - 2.2, tz = bz0 + 0.62;
  put('table', tx, tz, 0.02, { solid: { h: 0.75 } }); put('phones', tx - 0.25, tz, 0.03, { y: Y + 0.75 }); put('phones', tx + 0.42, tz + 0.02, PI + 0.05, { y: Y + 0.75 }); put('chair', tx + 1.15, tz + 0.1, -0.6, { solid: false });
  s.d.poster('hall', A.back[0] + A.back[1] / 2 + 1.75, GJB_L1 + 1.85, A.hall[1] - 0.125, PI, 1.0);
  s.d.poster('poster_silence', A.back[0] - A.back[1] / 2 - 1.75, GJB_L1 + 1.85, A.hall[1] - 0.125, PI, 0.7);
  s.d.poster('poster_silence', 60.6, GJB_L1 + 1.75, A.foyer[3] - 0.125, PI, 0.62);
  s.d.poster('poster_silence', A.hall[0] + 0.125, GJB_L1 + 1.75, -39.6, H, 0.62);
  // shoes: heaps along both walls of the corridor, thicker by the doors
  const K = A.corridor, SHOES = ['#1b1b1d', '#26211e', '#1b1b1d', '#4a3828', '#d9d5cc', '#8d7a62', '#1f2a44', '#6a6b6e', '#c9c2b4', '#7c2f2a'];
  for (const [sx, dir] of [[K[0] + 0.42, 1], [K[2] - 0.42, -1]] as [number, number][]) for (let z = K[1] + (dir < 0 ? 4.4 : 0.6); z < K[3] - 4; z += s.span(0.02, 0.09)) {
    if (dir < 0 && (Math.abs(z - A.front[0]) < 1.6)) continue;
    if (Math.sin(z * 1.15 + dir) < (dir < 0 ? 0.3 : -0.1)) continue; // heaps with gaps between them, fewer on the hall's side
    put(s.R() < 0.55 ? 'shoe' : 'slippers', sx - dir * 0.12 + dir * Math.pow(s.R(), 1.5) * 0.75, z, s.turn(), { solid: false, force: true, shadow: false, color: s.pick(SHOES) });
  }
  for (const [x, z, r] of [[62.95, -55.2, 0.4], [62.9, -49.6, 1.5], [65.1, -52.8, -1.4], [62.95, -44.1, 1.2], [65.05, -44.6, -1.7], [62.9, -34.9, 1.4]]) put(s.R() < 0.7 ? 'backpack' : 'books', x, z, r, { solid: false });
  put('dispenser', 62.85, -39.2, H, { solid: 'box' }); put('bucket', 62.8, -38.6, 0.3, { solid: false });
  put('trashcan', 62.95, -31.3, H, { solid: false });
  // and the ones who left in a hurry
  s.trail([[64.3, -37.4], [64.1, -33.2], [63.2, -29.6], [60.4, -28.8]], 0.7, Y, 0.8, true); s.papers(64, -34.8, 1.6, 4, Y); s.papers(63.6, -58.6, 1.8, 3, Y); s.belongings(63.2, -66.6, 2.6, 6, Y); s.papers(62.6, -67.4, 2.4, 4, Y);
  s.fallenChairs('chair', 61.0, -70.8, 1.2, 3, Y); s.body('sheet', 60.2, -63.2, 0.1, Y); put('wetfloor', 64.8, -30.2, 0.5, { solid: false });
}
