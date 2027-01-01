import * as THREE from 'three';
import { BE_LIFT, BE_TOP, BE_TWELVE, bePt } from '../../world/layout';
import { Lift, LIFT, liftRunTime } from '../lift';
import type { V3 } from '../shared';
import type { World } from '../World';
import type { Ctx, Gen } from './run';

const top = (s: number, d: number, h = 0): V3 => { const [x, z] = bePt(s, d); return [x, BE_TOP.y + h, z]; };
const L_IRFAN = { body: 'male' as const, skin: '#a36a45', hair: '#14100d', shirt: '#e8e4da', pants: '#3a3a3a', shoes: '#5a4230', seed: 91 };
const upThere = (w: World) => w.players.some((p) => p.alive && Lift.top(p.pos));
const squad = (w: World) => w.survivors.some((s) => s.kind === 'npc' && !s.civil && s.alive);

/**
 * An errand for whoever looks up: somebody signals from the roof canteen of the BE block. One lift still works, as far as the
 * 12th floor; the last one they walk. The lift goes back down by itself while they talk to him, and what comes up with it
 * remembers how buttons work, and stairs: one flight that can be held. He stays as their lookout.
 */
export function* thirteenth(c: Ctx, ready: () => boolean): Gen {
  const w = c.w, L = w.lift;
  if (w.shared.rescued.includes('irfan')) { c.spawn(lookout(c)); return; }
  yield ready;
  yield 40;
  yield () => !c.engaged && c.silent && c.hunters() < 4;
  const [gx, gz] = bePt(BE_LIFT.s0 - 1, 6.2), o = c.objective({ id: 'top', title: 'Somebody is signalling from the 13th floor of BE block', detail: 'One lift still works. It goes to the 12th floor, then take the stairs', optional: true, markers: [[gx, BE_LIFT.stops[0].y, gz]] });
  c.say('top_flash');
  const seat = top(...BE_TOP.who), he = w.addCivil('Irfan', 'male', L_IRFAN, seat, BE_TOP.whoYaw);
  // three short, three long, three short
  const SOS = [1, 1, 1, 3, 3, 3, 1, 1, 1];
  const torch = c.spawn((function* (): Gen {
    for (;;) { for (const k of SOS) { he.flashlight = true; yield 0.28 * k; he.flashlight = false; yield 0.28; } yield 2.4; }
  })());
  // on the way up (or up there already, before anybody called)
  yield () => upThere(w) || (L.state.phase === 'run' && L.state.to === 1 && w.players.some((p) => L.inside(p.pos, L.state.at)));
  if (!upThere(w)) {
    if (squad(w)) c.say('top_tape');
    if (L.state.stall) { const t0 = L.state.t0 + LIFT.run * 0.46; yield () => w.time > t0 + 0.7; if (squad(w)) c.say('top_stall', 'top_stall2'); }
  }
  yield () => upThere(w) && L.state.phase === 'open';
  const S = BE_TWELVE.stair, [fx, fz] = bePt(S.s0 + 1.2, S.at + 0.9), head = top(...BE_TOP.arrive), on13 = () => w.players.some((p) => p.alive && p.pos.y > BE_TOP.y - 0.5);
  if (!on13()) {
    c.update(o, { title: 'Take the stairs up to the 13th floor', detail: 'Left out of the lift, then left along the gallery to its end', markers: [[fx, BE_TWELVE.y, fz]] });
    if (squad(w)) c.say('top_twelve');
    yield () => on13() || !!c.near([fx, BE_TWELVE.y, fz], 4);
    if (!on13()) c.update(o, { detail: undefined, markers: [head] });
    yield on13;
  }
  c.update(o, { title: 'Find out who is flashing the torch', detail: undefined, markers: [seat] });
  w.noise(new THREE.Vector3(...top(7, 12)), 12);
  yield () => !!c.near(seat, 5.5, 2);
  torch.done = true;
  he.flashlight = false;
  L.outOfUse = 'The lift is on its way. Wait for it';
  yield () => L.state.at === 0 || L.send(0) || !upThere(w);
  yield* c.speak('ir_hi', 'ir_who');
  c.say('ir_time');
  w.director.relax(150); // (what comes now is the lift's and the stairs' share)
  const n = Math.round((5 + w.heat) * (0.7 + 0.3 * w.players.length));
  yield () => L.state.phase === 'open' && (L.state.at === 1 || L.send(1, n));
  const due = w.time + LIFT.shut + 0.6 + liftRunTime(L.state);
  c.update(o, { title: 'The lift is coming back up to the 12th floor, and it is not empty', detail: 'They will take the stairs. Hold the top of them', until: due, markers: [head] });
  c.mood('tension');
  yield () => w.time > due - 7;
  c.say('ir_ding');
  yield () => L.state.at === 1 && L.state.phase === 'open';
  c.mood('horde');
  c.update(o, { title: 'Hold the stairs. Keep them off Irfan', detail: undefined, until: undefined, markers: [head, seat] });
  // others have walked all the way
  L.climbers(Math.round(n * 0.8));
  let calm = 0, last = w.time;
  yield () => { const left = w.zombies.some((z) => z.alive && !z.dormant && Lift.top(z.pos)) || L.stillClimbing > 0; calm = left ? 0 : calm + w.time - last; last = w.time; return calm > 2.5; };
  c.mood('explore');
  L.outOfUse = '';
  yield* c.speak('ir_ok', 'ir_eyes');
  w.shared.rescued.push('irfan');
  for (const p of w.players) w.addPoints(p, 600, 'Lookout');
  c.finish(o);
  c.tip('Irfan keeps watch from the 13th floor: the infected who have not noticed you show on your map now, as rings');
  w.touch();
  c.spawn(lookout(c));
}

/** What he sees from up there, once every while. */
function* lookout(c: Ctx): Gen {
  const w = c.w;
  let next = w.time + 60, crowd = 0;
  const off = w.events.on('special', (e) => {
    if (w.time < next || !c.silent || upThere(w)) return;
    if (e.act === 'horde') { c.say(crowd++ % 2 ? 'ir_crowd2' : 'ir_crowd'); next = w.time + 75; }
  });
  void off;
  let small = false;
  for (;;) {
    yield 1.5;
    if (w.time < next || !c.silent || upThere(w) || w.shared.scene || w.boss.fight) continue;
    const z = w.zombies.find((q) => q.alive && (q.type === 'brute' || q.type === 'screamer') && !!c.near([q.pos.x, q.pos.y, q.pos.z], 45, 8) && !c.near([q.pos.x, q.pos.y, q.pos.z], 14, 8));
    if (z) { c.say(z.type === 'brute' ? 'ir_big' : 'ir_scream'); next = w.time + 90; } else if (!small && c.hunters() === 0 && w.time > next + 60) { small = true; c.say('ir_small'); next = w.time + 60; }
  }
}
