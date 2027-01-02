/**
 * A tireless playtester: walks to whatever the game says to do next, shoots what comes at it with human-ish aim, uses
 * things, heals, reloads. Runs the simulation without drawing, so a chapter takes seconds. Injected by tools/test/play.mjs.
 */
import { DOORS } from '../../src/sim/doors';
import { LayeredNav } from '../../src/sim/LayeredNav';
import { GATES, STATIONS, WORLD_BOUNDS } from '../../src/world/layout';
import { AMMO_PRICE, defOf } from '../../src/sim/progress';
import * as THREE from 'three';
import { emptyInput } from '../../src/core/Input';
import { cameraPose } from '../../src/sim/aim';
import type { World } from '../../src/sim/World';
import type { Survivor, Zombie } from '../../src/sim/actors';

interface Opts { skill: number; god?: boolean; maxTime: number; until?: string; /** which option to vote for */ choice?: number; /** watch the cutscenes to the end */ watch?: boolean; /** plays like a person, not like a machine (Human below) */ human?: boolean }
const STORY = /^(op_|fuel|generator|id_card|sample|centrifuge|breaker|av_desk|store|battery|fit|block|booth|hand_bell|mrd_keys|sheet\d)/;

const _o = new THREE.Vector3(), _d = new THREE.Vector3();

/**
 * What makes a person slower than the machine: sees what is on the screen (not behind), needs a moment to notice and to turn,
 * reads what is new, stops to look around, runs only part of the way, shoots at the big one while the small ones close in.
 * Calibrated on the owner's own run (about two hours for the campaign, squad lost and dead in the Quad on the first try).
 */
class Human {
  private known = new Map<number, number>();
  private lookT = 0;
  private pause = 0;
  private nextPause = 25;
  private runs = false;
  private runT = 0;
  yaw = 0;
  constructor(private o: { skill: number }) {}
  /** Something new to read on the screen. */
  reads(): void { this.pause = Math.max(this.pause, 3 + Math.random() * 4); }
  /** Who has been noticed by now: on the screen soon, behind the back only when very close (steps, a groan) or biting. */
  notice(w: World, p: Survivor, awake: Zombie[], see: (z: Zombie) => boolean, dt: number): void {
    this.lookT += dt;
    if (this.lookT < 0.1) return;
    const step = this.lookT; this.lookT = 0;
    const live = new Set<number>();
    for (const z of awake) {
      const dx = z.pos.x - p.pos.x, dz = z.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > 32 || Math.abs(z.pos.y - p.pos.y) > 6) continue;
      const off = Math.abs(Math.atan2(Math.sin(Math.atan2(-dx, -dz) - this.yaw), Math.cos(Math.atan2(-dx, -dz) - this.yaw)));
      const rate = off < 0.8 ? (d < 16 ? 1.6 : 0.8) : d < 2.2 ? 1.4 : d < 6 ? 0.35 : -0.25;
      const k = Math.max(0, Math.min(1.5, (this.known.get(z.id) ?? 0) + (rate > 0 && !see(z) ? -0.3 : rate) * step * this.o.skill));
      if (k > 0) { this.known.set(z.id, k); live.add(z.id); }
    }
    for (const id of this.known.keys()) if (!live.has(id)) this.known.delete(id);
  }
  knows(z: Zombie): boolean { return (this.known.get(z.id) ?? 0) > 0.55; }
  /** Standing still to read or to look where to go? Not with somebody at the throat. */
  stands(dt: number, busy: boolean): boolean {
    if (busy) return false;
    this.nextPause -= dt;
    if (this.nextPause <= 0) { this.nextPause = 14 + Math.random() * 16; this.pause = Math.max(this.pause, 2 + Math.random() * 5); }
    this.pause -= dt;
    return this.pause > 0;
  }
  sprints(dt: number): boolean { this.runT -= dt; if (this.runT <= 0) { this.runT = 3 + Math.random() * 6; this.runs = Math.random() < 0.45; } return this.runs; }
  /** The mouse moves, it does not jump. Returns how far it still has to go. */
  turn(want: number, dt: number): number {
    const e = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)), m = (2.2 + 7 * Math.abs(e)) * this.o.skill * dt;
    this.yaw += Math.sign(e) * Math.min(Math.abs(e), m);
    return Math.max(0, Math.abs(e) - m);
  }
}

export class Bot {
  private hu: Human | null = null;
  /** what the fight in the Quad looks like, every ten seconds */
  fights: Record<string, number>[] = [];
  nav: LayeredNav;
  pin = emptyInput();
  log: string[] = [];
  stats = { time: 0, dmg: 0, downs: 0, shots: 0, kills: 0, byType: {} as Record<string, number>, minHp: 100, stuck: 0, objectives: [] as [string, number][], peak: 0, alive: 0, n: 0, dodges: 0, heals: 0, deaths: 0 };
  private goalKey = '';
  private navT = 0;
  private aimErr = { x: 0, y: 0 };
  private react = 0;
  private targetId = 0;
  private lastPos = { x: 0, z: 0, t: 0 };
  private useEdge = false;
  private sidestep = 0;
  private semi = 0;
  private calm = 0;
  private idle = 0;

  /** In a quiet moment, buy what is on sale within a short walk (no walking back and forth: the detour costs the calm). */
  private shop(p: Survivor, pts: number): void {
    const w = this.w, spend = (cost: number, what: string) => { w.points.set(p.id, pts - cost); this.calm = -6; this.say(`(${what}, -${cost})`); };
    const near = (kind: string, item?: string) => STATIONS.some((q) => q.kind === kind && (!item || q.item === item) && Math.hypot(q.pos[0] - p.pos.x, q.pos[1] - p.pos.z) < 32);
    if (p.health < p.maxHealth * 0.6 && pts >= 400 && near('health')) { p.health = p.maxHealth; return spend(400, 'patched up'); }
    if (near('ammo')) for (const q of p.weapons) {
      if (q.id === 'bat') continue;
      const d = defOf(q.id, q.tier), c = AMMO_PRICE[q.id];
      if (q.reserve < d.reserve * 0.4 && pts >= c) { q.reserve = d.reserve; return spend(c, `${q.id} ammo`); }
    }
    for (const [id, c] of [['rifle', 2500], ['smg', 1500], ['shotgun', 1200]] as const) if (pts >= c && !p.has(id) && !(id !== 'rifle' && p.has('rifle')) && near('weapon', id)) { w.giveWeapon(p, id); return spend(c, `bought ${id}`); }
    if (pts >= 3200 && !p.perks.includes('dosa') && p.perks.length < 3) { p.perks.push('dosa'); p.maxHealth += 50; p.health += 50; return spend(2500, 'dosa'); }
    if (p.grenades < 2 && pts >= 700 && near('grenade')) { p.grenades = 4; return spend(200, 'grenades'); }
  }
  private ruleAt = 0;
  private obeys = true;
  private sceneId = '';
  private examUp = false;
  private lastShot = '';
  private visited = new Map<string, number>();

  constructor(private w: World, private o: Opts) {
    const b = WORLD_BOUNDS;
    this.nav = new LayeredNav(b.minX, b.minZ, b.maxX, b.maxZ);
    this.nav.build(w.collision, GATES, DOORS);
    if (o.human) this.hu = new Human(o);
    const kill = (n: unknown) => { const q = n as { worker: Worker | null } | null; if (!q) return; q.worker?.terminate(); q.worker = null; };
    kill(this.nav); kill(w.nav);
    { const f = w.nav as unknown as { busy?: Map<string, boolean> } | null; if (f?.busy) for (const k of f.busy.keys()) f.busy.set(k, false); }
    const s = this.stats;
    w.events.on('playerDamaged', (e) => { if (e.playerId === w.localPlayerId) s.dmg += e.amount; });
    w.events.on('downed', (e) => { if (e.id === w.localPlayerId) { s.downs++; this.say('DOWN'); } });
    w.events.on('death', (e) => { if (e.kind === 'zombie') { s.kills++; const z = w.zombies.find((q) => q.id === e.id); if (z) s.byType[z.type] = (s.byType[z.type] ?? 0) + 1; } else if (e.id === w.localPlayerId) { s.deaths++; this.say('DEAD'); } });
    w.events.on('shot', (e) => { this.lastShot = `${w.time.toFixed(1)} by ${e.shooterId === w.localPlayerId ? 'me' : 'squad'}`; if (e.shooterId === w.localPlayerId) s.shots++; });
    w.events.on('objective', (e) => { if (e.state !== 'done') this.hu?.reads(); this.say(`${e.state === 'done' ? 'done' : 'NEW '} ${e.title}`); if (e.state === 'done') s.objectives.push([e.title, Math.round(w.time)]); });
    w.events.on('chapter', (e) => this.say(`=== chapter ${e.n} ${e.title}`));
    w.events.on('voice' as never, ((e: { id: string }) => { if (/^(kn_|sq_|pr_|air_|c4_|bell_|end_|dv_|ar_)/.test(e.id ?? '')) this.say(`"${e.id}"`); }) as never);
    w.events.on('gameOver', () => this.say('GAME OVER'));
    w.events.on('used', (e) => this.say(`used ${e.thing}`));
    w.events.on('special', (e) => { if (!/^(spit|scream|slam|helmet)$/.test(e.act)) this.say(`${e.type} ${e.act}`); });
  }

  /** Goals that leave the player without a place to go to: seconds without a marker, by title. */
  private bare = new Map<string, number>();
  private idle = 0;
  checkMarkers(dt: number): void {
    if (this.w.shared.scene) return;
    // nothing to do on the screen for long: the player stands there and wonders
    this.idle = this.w.shared.chapter && !this.w.shared.objectives.some((o) => !o.done) ? this.idle + dt : 0;
    if (this.idle >= 12 && this.idle - dt < 12) this.say('NO GOAL for 12 s');
    for (const o of this.w.shared.objectives) if (!o.done && !o.markers?.length) {
      const t = (this.bare.get(o.title) ?? 0) + dt;
      this.bare.set(o.title, t);
      if (t >= 3 && t - dt < 3) this.say(`NO MARKER: ${o.title}`);
    }
  }
  /** Who is around the player in the big fight, and who of the squad still stands. */
  watchFight(): void {
    const w = this.w, p = w.player, b = w.boss.body;
    if (!p || !w.boss.fight || !b || w.shared.scene) return;
    const r: Record<string, number> = { t: Math.round(w.time), boss: Math.round(100 * b.health / b.maxHealth), hp: Math.round(p.health), squad: w.survivors.filter((q) => q.kind === 'npc' && !q.civil && q.active).length, all: 0, near: 0, special: 0, silence: w.shared.boss?.rule?.id === 'silence' && w.time > w.shared.boss.rule.from ? 1 : 0, acid: w.hazards.list.filter((h) => h.kind !== 'fire').length };
    for (const z of w.zombies) if (z.alive && !z.dormant && z !== b) { r.all++; if (z.pos.distanceTo(p.pos) < 14) r.near++; if (/spitter|bloater|riot|brute|screamer/.test(z.type)) { r.special++; r[z.type] = (r[z.type] ?? 0) + 1; } }
    this.fights.push(r);
  }
  say(t: string): void { const p = this.w.player; this.log.push(`${this.w.time.toFixed(0).padStart(5)}s hp ${String(Math.round(p?.health ?? 0)).padStart(3)} pts ${this.w.points.get(p?.id ?? 0)} | ${t}`); }

  private goal(): { x: number; y: number; z: number; r: number; key: string; use?: string } | null {
    const w = this.w, p = w.player!, sh = w.shared;
    // a story thing that can be used now
    let best: { x: number; y: number; z: number; r: number; key: string; use?: string } | null = null, bd = Infinity;
    for (const id in sh.things) {
      const t = sh.things[id];
      if (!STORY.test(id) || t.state !== 'ready' || !t.label) continue;
      let d = Math.hypot(t.pos[0] - p.pos.x, t.pos[2] - p.pos.z) + Math.abs(t.pos[1] - p.pos.y) * 4;
      if (id.startsWith('breaker')) d = Number(id.slice(7)) * 100; // in order
      if (id.startsWith('block') && Math.hypot(w.bus.x - t.pos[0], w.bus.z - t.pos[2]) > 14) continue;
      if (d < bd) { bd = d; best = { x: t.pos[0], y: t.pos[1], z: t.pos[2], r: t.r * 0.9 - 0.3, key: id, use: id }; }
    }
    const bell = sh.things.hand_bell;
    if (bell?.label) return { x: bell.pos[0], y: bell.pos[1], z: bell.pos[2], r: bell.r * 0.9 - 0.3, key: 'hand_bell', use: 'hand_bell' };
    for (const id in sh.things) {
      const t = sh.things[id];
      if (!id.startsWith('trap_') || t.state !== 'ready' || (w.points.get(p.id) ?? 0) < t.cost + 200) continue;
      let n = 0; for (const z of w.zombies) if (z.alive && !z.dormant && Math.hypot(z.pos.x - t.pos[0], z.pos.z - t.pos[2]) < 16) n++;
      if (n >= 6) return { x: t.pos[0], y: t.pos[1], z: t.pos[2], r: 1.5, key: id, use: id };
    }
    if (w.boss.fight && p.weapons.reduce((k, q) => k + q.mag + q.reserve, 0) < 60) { const t = Object.values(sh.things).filter((q) => q.id.startsWith('quad_crate')).sort((a, b) => Math.hypot(a.pos[0] - p.pos.x, a.pos[2] - p.pos.z) - Math.hypot(b.pos[0] - p.pos.x, b.pos[2] - p.pos.z))[0]; if (t) return { x: t.pos[0], y: t.pos[1], z: t.pos[2], r: 1.5, key: t.id, use: t.id }; }
    if (w.boss.fight && w.boss.body) { const b = w.boss.body.pos; const d = Math.hypot(b.x - p.pos.x, b.z - p.pos.z); if (d > 14) return { x: b.x, y: b.y, z: b.z, r: 10, key: `boss${Math.round(b.x / 4)},${Math.round(b.z / 4)}` }; return null; }
    const main = sh.objectives.find((o) => !o.done && !o.optional);
    const m = main?.markers?.[0];
    if (best && (best.key.startsWith('block') || sh.things[best.key].marker || !(m && main!.progress !== undefined))) return best;
    if (m) return { x: m[0], y: m[1], z: m[2], r: main!.progress !== undefined ? 4 : 1.2, key: `${main!.id}${m.map((q) => Math.round(q / 3))}` };
    return best;
  }

  private canSee(z: Zombie): boolean { const p = this.w.player!; return this.w.collision.los(p.pos.x, p.pos.y + 1.55, p.pos.z, z.pos.x, z.pos.y + 1.2, z.pos.z); }

  tick(dt: number): boolean {
    this.checkMarkers(dt);
    const w = this.w, p = w.player!, i = this.pin, s = this.stats;
    i.fire = i.aim = i.sprint = i.interact = i.interactPressed = i.jump = i.reload = i.melee = i.heal = i.dodge = i.torch = i.grenade = false;
    i.weaponSlot = -1; i.moveX = i.moveZ = 0;
    s.time += dt; s.n++;
    const awake = w.zombies.filter((z) => z.alive && !z.dormant);
    s.alive += awake.length; s.peak = Math.max(s.peak, awake.length); s.minHp = Math.min(s.minHp, p.health);
    if (this.o.god) { p.health = p.maxHealth; p.downed = false; }
    // spend like a player would at the first chance
    const pts = w.points.get(p.id) ?? 0;
    this.calm = awake.some((z) => Math.abs(z.pos.y - p.pos.y) < 4 && Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 14) ? 0 : this.calm + dt;
    if (w.role !== 'client' && this.calm > 2.5 && !w.shared.scene && p.active) this.shop(p, pts); // (on a client the host keeps the money and the guns)
    // the story: skip or watch scenes, vote
    const sc = w.shared.scene;
    if (sc && sc.id !== this.sceneId) this.say(`[scene ${sc.id}]`);
    this.sceneId = sc?.id ?? '';
    if (sc) { i.interact = !this.o.watch; return true; }
    const ch = w.shared.choice;
    if (ch && ch.votes[p.id] === undefined) { i.weaponSlot = Math.min(ch.options.length - 1, this.o.choice ?? 0); this.say(`voted "${ch.options[i.weaponSlot].label}" (${ch.title})`); return true; }
    if (!p.active) return true;

    // ---- threat
    let t: Zombie | null = null, td = Infinity, close = 0;
    const hu = this.hu, foe = w.boss.fight ? w.boss.body : null;
    hu?.notice(w, p, awake, (z) => this.canSee(z), dt);
    for (const z of awake) {
      const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z);
      if (Math.abs(z.pos.y - p.pos.y) > 6 || d > 32) continue;
      if (d < 4) close++;
      // (a person in the big fight shoots at the big one until somebody else is close)
      if (hu && z !== foe && !hu.knows(z)) continue;
      const pr = hu ? (z === foe ? 7 : d - (z.type === 'screamer' ? 4 : 0)) : d - (z.type === 'screamer' ? 8 : z.type === 'spitter' ? 5 : 0);
      if (pr < td && this.canSee(z)) { td = pr; t = z; }
    }
    if (t && t.id !== this.targetId) { this.targetId = t.id; this.react = (hu ? 0.25 + Math.random() * 0.35 : 0.35 + Math.random() * 0.25) / this.o.skill; const k = (hu ? 1.5 : 1) / this.o.skill; this.aimErr = { x: (Math.random() - 0.5) * 0.16 * k, y: (Math.random() - 0.5) * 0.1 * k }; }
    this.react -= dt;
    let faceYaw = i.yaw;
    if (t) {
      const d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
      const head = Math.random() < 0.4 * this.o.skill;
      const ty = t.pos.y + (head || d < 8 ? 1.55 : 1.15) * t.scale * (t.type === 'crawler' ? 0.35 : 1);
      // aim from the camera pose the sim uses when no render camera is given: over the shoulder; close enough at range
      let yaw = Math.atan2(-(t.pos.x - p.pos.x), -(t.pos.z - p.pos.z)), pitch = 0;
      for (let k = 0; k < 3; k++) {
        cameraPose(p.pos, yaw, pitch, d > 6 && p.def.kind === 'gun' ? 1 : 0, _o, _d);
        yaw = Math.atan2(-(t.pos.x - _o.x), -(t.pos.z - _o.z));
        pitch = Math.atan2(ty - _o.y, Math.hypot(t.pos.x - _o.x, t.pos.z - _o.z));
      }
      faceYaw = yaw + this.aimErr.x;
      i.pitch = pitch + this.aimErr.y;
      const g = 1 - Math.min(1, dt * 2.2), j = (hu ? 0.13 : 0.075) / this.o.skill * Math.sqrt(dt) * (close ? 1.6 : 1);
      this.aimErr.x = this.aimErr.x * g + (Math.random() - 0.5) * j; this.aimErr.y = this.aimErr.y * g + (Math.random() - 0.5) * j * 0.7;
      i.aim = d > 6;
      if (this.react <= 0) {
        if (p.def.auto) i.fire = true; else { this.semi -= dt; if (this.semi <= 0) { i.fire = true; this.semi = 0.2; } }
      }
      if (d < 1.9 && p.meleeT < 0 && Math.random() < 0.08) { i.melee = true; }
      if (close >= 3 && p.dodgeT < 0 && p.stamina > 40 && Math.random() < 0.05) { i.dodge = true; s.dodges++; }
      if (close >= 5 && p.grenades > 0 && Math.random() < 0.01) i.grenade = true;
    }
    // the Proctor's rules: usually kept
    const rule = w.shared.boss?.rule;
    if (rule && rule.from !== this.ruleAt) { this.ruleAt = rule.from; this.obeys = Math.random() < 0.55 + 0.3 * this.o.skill; this.say(`rule: ${rule.text} (${this.obeys ? 'keeps it' : 'breaks it'})`); }
    const hush = !!rule && this.obeys && rule.id === 'silence', still = !!rule && this.obeys && rule.id === 'still';
    // a hall full of candidates: no shot, no hurry when heads come up
    let exam = false, heed = 0;
    for (const z of w.zombies) if (z.exam && z.alive && z.dormant && z.type !== 'proctor' && !(z.anim.act === 'seat' && (w.time < w.applause[1] - 0.5 || z.kept || z.called)) && Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 13) { exam = true; heed = Math.max(heed, z.heed); }
    if (!this.examUp) { const u = w.zombies.find((z) => z.exam && z.type !== 'proctor' && !z.dormant); if (u) { this.examUp = true; this.say(`exam disturbed: ${u.type} heed ${u.heed.toFixed(2)} at ${Math.hypot(u.pos.x - p.pos.x, u.pos.z - p.pos.z).toFixed(1)} m, last shot ${this.lastShot}, me (${p.pos.x.toFixed(1)},${p.pos.y.toFixed(1)},${p.pos.z.toFixed(1)}) v ${Math.hypot(p.vel.x, p.vel.z).toFixed(1)}`); } }
    const checked = !!w.boss.body && !w.boss.fight && Math.hypot(w.boss.body.pos.x - p.pos.x, w.boss.body.pos.z - p.pos.z) < 5;
    if (hush || exam || checked) { i.fire = i.grenade = false; if (exam) i.aim = heed > 0.3; }
    // gun management
    const slot = p.slot;
    if (p.def.kind !== 'gun' || (slot.mag === 0 && slot.reserve === 0)) { const k = p.weapons.findIndex((q) => q.id !== 'bat' && q.mag + q.reserve > 0); if (k >= 0 && k !== p.current) i.weaponSlot = k; }
    else if (slot.mag === 0 || (!t && slot.mag < p.def.mag * 0.5)) i.reload = true;
    if (p.id && p.weapons.length > 2 && p.current === 0 && !t) { const k = p.weapons.findIndex((q) => q.id === 'rifle' || q.id === 'smg'); if (k > 0 && p.weapons[k].mag + p.weapons[k].reserve > 0) i.weaponSlot = k; }
    if (p.health < 50 && p.heals > 0 && p.healT < 0 && close === 0 && (!hu || Math.random() < 0.02)) { i.heal = true; s.heals++; }

    // ---- where to
    const g = this.goal();
    let mx = 0, mz = 0;
    let arrived = false;
    if (g) {
      this.navT -= dt;
      if (g.key !== this.goalKey || this.navT <= 0) {
        this.goalKey = g.key; this.navT = 2.5;
        for (const gg of w.gates) this.nav.setGateClosed(gg.index, !gg.broken);
        DOORS.forEach((d, k) => this.nav.setDoorLocked(k, !!w.shared.locked[d.id]));
        // around the thing (it may stand on a desk or against a wall)
        const ts: { x: number; y: number; z: number }[] = [];
        for (let a = 0; a < 12; a++) for (const r of [0.2, 0.8, g.r]) { const x = g.x + Math.cos(a * 0.524) * r, z = g.z + Math.sin(a * 0.524) * r; const y = this.nav.surfaceY(x, z, g.y); if (y !== null && Math.abs(y - g.y) < 1.2) ts.push({ x, y, z }); }
        this.nav.request('zombie' as never, ts.length ? ts : [{ x: g.x, y: g.y, z: g.z }], 1e6);
      }
      const d = Math.hypot(g.x - p.pos.x, g.z - p.pos.z);
      arrived = d < g.r + 0.3 && Math.abs(g.y - p.pos.y) < 1.7;
      if (!arrived) {
        const out = { x: 0, z: 0, y: 0, thin: false };
        const r = this.nav.descend('zombie' as never, p.pos.x, p.pos.z, out, p.pos.y);
        mx = out.x; mz = out.z;
        if (r !== -2 && !mx && !mz) { mx = g.x - p.pos.x; mz = g.z - p.pos.z; }
        const ar = w.bus.around(p.pos.x, p.pos.z, p.radius, g.x, g.z);
        if (ar) { mx = ar[0]; mz = ar[1]; }
        if (r === -2) { const a = Math.floor(s.time / 1.5) * 2.4; mx = Math.cos(a); mz = Math.sin(a); if (!this.visited.has(g.key)) { this.visited.set(g.key, 1); this.say(`NO ROUTE to ${g.key} (${g.x.toFixed(1)},${g.y.toFixed(1)},${g.z.toFixed(1)}) from (${p.pos.x.toFixed(1)},${p.pos.y.toFixed(1)},${p.pos.z.toFixed(1)})`); } }
        else if (out.y - p.pos.y > 0.42 && p.grounded) i.jump = true;
      } else if (g.use) { const th = w.shared.things[g.use]; if (close < 2 || th.hold < 1.5) { i.interact = true; i.interactPressed = !this.useEdge; this.useEdge = !this.useEdge; } }
    }
    // the boss: never stand in front of him; circle at 11-17 m, change direction now and then
    if (g?.key.startsWith('boss') && w.boss.body && !still && !checked) {
      const bx = p.pos.x - w.boss.body.pos.x, bz = p.pos.z - w.boss.body.pos.z, d = Math.hypot(bx, bz) || 1, turn = Math.floor(s.time / 7) % 2 ? 1 : -1;
      const out = d < 11 ? 1.4 : d > 17 ? -0.9 : 0;
      if (d < 26) { mx = bx / d * out - bz / d * turn; mz = bz / d * out + bx / d * turn; }
    }
    // kite: back off from what is close unless standing at a job
    if (t && td < 4.5 && !(i.interact)) {
      const d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z) || 1;
      const bx = (p.pos.x - t.pos.x) / d, bz = (p.pos.z - t.pos.z) / d;
      this.sidestep = this.sidestep || (Math.random() < 0.5 ? 1 : -1);
      mx = mx * 0.7 + bx + bz * 0.5 * this.sidestep; mz = mz * 0.7 + bz - bx * 0.5 * this.sidestep;
    } else this.sidestep = 0;
    // acid, gas and fire: out by the short way once it has been noticed (slower for a weaker player)
    for (const h of w.hazards.list) {
      const hx = p.pos.x - h.x, hz = p.pos.z - h.z, hd = Math.hypot(hx, hz);
      if (Math.abs(h.y - p.pos.y) > 1.5 || hd > h.r + 0.5 || h.age < (hu ? 0.9 : 0.5) / this.o.skill) continue;
      mx = hd > 0.2 ? hx / hd : 1; mz = hd > 0.2 ? hz / hd : 0; i.interact = false; break;
    }
    if (hu && hu.stands(dt, !!t || !!foe || i.interact || !!w.shared.objectives.find((o) => !o.done && o.until))) mx = mz = 0;
    const ml = Math.hypot(mx, mz);
    if (t && (i.fire || i.aim)) i.yaw = faceYaw; else if (ml > 0.1) i.yaw = Math.atan2(-mx, -mz);
    else if (hu) i.yaw = hu.yaw + Math.sin(s.time * 0.7) * 0.5; // (looks around)
    if (hu) { if (hu.turn(i.yaw, dt) > 0.14) i.fire = i.grenade = false; i.yaw = hu.yaw; }
    if (ml > 0.1) {
      const cy = Math.cos(i.yaw), sy = Math.sin(i.yaw);
      const wx = mx / ml, wz = mz / ml;
      i.moveX = wx * cy - wz * sy; i.moveZ = -wx * sy - wz * cy;
      i.sprint = !t && i.moveZ > 0.6 && p.stamina > 15 && !exam && (!hu || hu.sprints(dt)) && !(w.shared.bell && w.time - w.shared.bell.rang < 24);
      if (still || checked) { i.moveX = i.moveZ = 0; i.dodge = i.sprint = false; }
    }
    if (Math.floor(s.time / 20) !== Math.floor((s.time - dt) / 20)) this.say(`  at (${p.pos.x.toFixed(1)},${p.pos.y.toFixed(1)},${p.pos.z.toFixed(1)}) goal ${this.goalKey} awake ${awake.length} near ${close} gate ${Math.round(100 * w.gates[0].hp / w.gates[0].maxHp)}% target ${t ? `${t.type} ${td.toFixed(0)} m` : '-'} ${p.slot.id} ${p.slot.mag}/${p.slot.reserve} move ${mx.toFixed(1)},${mz.toFixed(1)}`);
    // nothing to do for a long time: who is the story waiting for?
    this.idle = awake.length || w.shared.talk ? 0 : this.idle + dt;
    if (this.idle > 45) { this.idle = -300; this.say('IDLE ' + JSON.stringify({ obj: w.shared.objectives, z: w.zombies.filter((z) => z.alive).slice(0, 12).map((z) => [z.type, z.state, !!z.dormant, ...z.pos.toArray().map((v) => +v.toFixed(1))]), civ: w.survivors.filter((q) => q.civil).map((q) => [q.name, q.route.length, ...q.pos.toArray().map((v) => +v.toFixed(1))]) })); }
    // stuck?
    if (ml > 0.1 && !t) {
      if (Math.hypot(p.pos.x - this.lastPos.x, p.pos.z - this.lastPos.z) > 1) { this.lastPos = { x: p.pos.x, z: p.pos.z, t: s.time }; }
      else if (s.time - this.lastPos.t > 6) { s.stuck++; this.lastPos.t = s.time; this.say(`STUCK at (${p.pos.x.toFixed(1)},${p.pos.y.toFixed(2)},${p.pos.z.toFixed(1)}) going to ${this.goalKey}`); i.jump = true; }
    } else this.lastPos = { x: p.pos.x, z: p.pos.z, t: s.time };
    return true;
  }
}

/** Run until the campaign ends, the given chapter is left, the team dies, or the time runs out. */
export async function play(w: World, o: Opts): Promise<{ log: string[]; stats: Bot['stats']; chapter: number; ms: number; fights: Record<string, number>[] }> {
  const b = new Bot(w, o);
  const t0 = performance.now(), inputs = new Map();
  let ended = false;
  w.events.on('ending', () => { ended = true; });
  const start = w.shared.chapter;
  while (w.time < o.maxTime && !ended && w.state !== 'gameover') {
    b.watchFight();
    for (let k = 0; k < 60; k++) { b.tick(1 / 60); inputs.set(w.localPlayerId, b.pin); w.update(1 / 60, inputs); }
    if (o.until === 'chapter' && w.shared.chapter !== start) break;
    if (w.nav && Math.floor(w.time) % 20 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  if (!ended && w.time >= o.maxTime) b.say('TIME OUT');
  return { log: b.log, stats: b.stats, chapter: w.shared.chapter, ms: performance.now() - t0, fights: b.fights };
}
