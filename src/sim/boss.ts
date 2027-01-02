import type * as THREE from 'three';
import type { Survivor, Zombie } from './actors';
import { updateSpecial } from './enemies';
import type { LayeredNav } from './LayeredNav';
import type { World } from './World';

export const PROCTOR_NAME = 'THE PROCTOR';
const _spot = { x: 0, y: 0, z: 0 };

/** Hand in an ID card and he moves on. */
const CARD_RANGE = 3, CHECK_TIME = 2.6;
/** Held out (E), he sees it from further away and looks half as long. */
export const SHOW = { range: 5.5, time: CHECK_TIME / 2 };
/** How long he stays on his knees (longer when nobody made it to the bell the last time). */
const KNEEL = 22;
/** The rules he calls out in the fight. */
export const RULES = {
  silence: { line: 'pr_talk', text: 'No talking', broke: (p: Survivor, since: number) => p.anim.fireT < since || p.sinceShout < since },
  still: { line: 'pr_sit', text: 'Remain seated', broke: (p: Survivor, _since: number) => Math.hypot(p.vel.x, p.vel.z) > 5.2 },
} as const;
type RuleId = keyof typeof RULES;
/**
 * Who answers him in the fight. Mostly people on foot: those who spit, burst or wear armour are the ones left over when everybody
 * shoots at him, and a few of each at a time is a fight while twenty is a wall (the owner's first try, alone among them, told not to shoot).
 */
const CLASS = { walker: 10, runner: 2.6, crawler: 0.5, spitter: 0.5, bloater: 0.5, riot: 0.3 } as const;

/**
 * The Proctor. He is still invigilating. Before the fight he hunts: he turns up out of sight and walks after someone; who
 * runs or shoots near him is guilty, who holds still and has an ID card is checked and left alone. Enough pain sends him off
 * too. In the fight he has a health bar, three phases, and calls exam rules: keep one and he looks down to write (wide open),
 * break one and he charges whoever did (straight into a wall, if they are clever). Nothing kills him: he kneels and gets up
 * again until the exam is ended.
 */
export class Boss {
  body: Zombie | null = null;
  /** he comes looking for the team between objectives */
  hunting = false;
  private nextT = 60;
  private presentT = 0;
  private poise = 0;
  private leaving = false;
  /** seconds since he turned to go; where he was a moment ago and which way he tries when something is in his way */
  private leaveT = 0;
  private leaveX = 0;
  private leaveZ = 0;
  private leaveTurn = 0;
  fight = false;
  private phase = 0;
  private slamCd = 4;
  private chargeCd = 6;
  private throwCd = 7;
  private summonT = 0;
  /** seconds of this fight, and how often he got up again because nobody rang */
  private fightT = 0;
  private missed = 0;
  private praised = 0;
  /** the antiserum makes him vulnerable */
  weakened = false;
  onDefeated: (() => void) | null = null;
  /** a third of him is gone: whoever is out comes back */
  onPhase: (() => void) | null = null;
  /** he is on his knees: the moment to end the exam */
  onKneel: ((secs: number) => void) | null = null;
  kneeling = false;
  private kneelT = 0;
  private checkT = -1;
  /** somebody cheated during a check: no more asking nicely until this runs out */
  private anger = 0;
  /** who is holding out a card: player id → until when */
  private shown = new Map<number, number>();
  private ruleT = 9;
  private ruleOk = true;
  private lastRule: RuleId = 'still';
  /** what he says (a script line id) */
  say: ((id: string) => void) | null = null;

  constructor(private w: World) {}

  reset(): void { this.despawn(); this.hunting = this.fight = this.weakened = false; this.nextT = 60; this.onDefeated = null; this.onKneel = null; this.onPhase = null; this.kneeling = false; }

  /** How many of them may be after the team at once in the fight (fewer on Elective and after a lost try). */
  crowd(solo = 17): number { return Math.round(this.w.director.crowd(solo) * Math.min(1.3, this.w.opts.danger ?? 1)); }

  private strength(): number { const n = this.w.players.length; return (0.55 + 0.45 * n) * (0.7 + 0.3 * (this.w.opts.danger ?? 1)); }

  /** not before `secs` from now */
  wait(secs: number): void { this.nextT = Math.max(this.nextT, secs); }
  startHunt(delay: number): void { this.hunting = true; this.nextT = delay; }

  /** Somebody calls the roll. In this college there is one person who does that, and it is not you. */
  heard(p: Survivor): void {
    const b = this.body, w = this.w;
    if (this.over || this.fight || !this.hunting) return;
    if (!b) { this.nextT = Math.min(this.nextT, 22 + w.rand() * 16); return; }
    if (this.leaving || b.pos.distanceTo(p.pos) > 45) return;
    this.anger = 14;
    this.checkT = -1;
    b.targetId = p.id;
    b.retargetT = 9;
    this.say?.('pr_roll');
  }

  /** Send him away now (a siren, an objective finished). */
  driveOff(): void {
    const b = this.body;
    if (!b || this.fight) return;
    this.leaving = true;
    this.act(b, 'stagger', 2.2);
    this.w.events.emit('special', { id: b.id, type: 'proctor', act: 'retreat', position: b.pos.clone() });
  }

  startFight(x: number, y: number, z: number): Zombie {
    this.despawn();
    const w = this.w;
    this.fight = true;
    this.hunting = false;
    this.phase = this.fightT = this.missed = 0;
    this.summonT = 13; // the first of them after eight seconds
    this.leaving = false;
    this.kneeling = false;
    this.ruleT = 9;
    const b = w.spawnAt('proctor', x, y, z);
    b.maxHealth = b.health = 13000 * this.strength();
    b.damage = Math.round(b.damage * 0.8);
    this.body = b;
    w.shared.boss = { name: PROCTOR_NAME, hp: b.health, max: b.maxHealth };
    w.touch();
    w.events.emit('special', { id: b.id, type: 'proctor', act: 'appear', position: b.pos.clone() });
    return b;
  }

  private despawn(): void {
    const w = this.w;
    if (this.body) { const i = w.zombies.indexOf(this.body); if (i >= 0) w.zombies.splice(i, 1); }
    this.body = null;
    if (w.shared.boss) { w.shared.boss = null; w.touch(); }
    this.tell();
  }

  /** What the players' screens say about him (ui/hints.ts). */
  private tell(): void {
    const s = this.w.shared, b = this.fight ? null : this.body, mood = this.leaving ? 'leaves' : this.anger > 0 ? 'angry' : 'comes';
    if (!b) { if (s.proctor) { s.proctor = null; this.w.touch(); } return; }
    if (s.proctor?.mood === mood && s.proctor.who === b.targetId) return;
    s.proctor = { mood, who: b.targetId };
    this.w.touch();
  }

  private act(b: Zombie, a: Zombie['anim']['act'], dur: number): void {
    b.anim.act = a; b.anim.actP = 0; b.actT = 0; b.actDur = dur; b.actDone = false;
    b.attackT = -1; b.anim.attackP = -1;
  }

  /**
   * The class answers him, but never more of them than the team can still move between. A class is not endless: a fight
   * that drags on (an empty gun, a bell missed twice) thins out instead of burying whoever is slow.
   */
  private summon(b: Zombie, count: number): void {
    const w = this.w, late = this.late, max = Math.round(this.crowd() * (1 - 0.5 * late)), more = Math.floor((w.players.length - 1) / 2);
    count *= (1 - 0.5 * late) * Math.min(1.3, w.opts.danger ?? 1);
    if (w.director.hordeLeft < 6) w.director.horde(Math.max(2, Math.round(count)), b.pos, { max, types: CLASS, caps: { spitter: 2 + more, bloater: 1 + more, riot: 1 + more } });
  }

  /** 0 for the first two and a half minutes of the fight, 1 after five */
  private get late(): number { return Math.min(1, Math.max(0, this.fightT - 150) / 150); }

  update(dt: number): void {
    const w = this.w;
    if (w.role === 'client') return;
    if (this.body && !w.zombies.includes(this.body)) this.body = null;
    const b = this.body;
    if (this.fight) {
      if (!b) return;
      if (w.shared.boss && Math.abs(w.shared.boss.hp - b.health) > b.maxHealth * 0.004) { w.shared.boss.hp = Math.max(0, b.health); w.touch(); }
      if (!b.alive) {
        this.fight = false;
        w.shared.boss = null;
        w.touch();
        const f = this.onDefeated;
        this.onDefeated = null;
        f?.();
        return;
      }
      if (this.kneeling) {
        this.kneelT -= dt;
        if (this.kneelT <= 0) { // nobody ended it: he gets up and carries on
          this.kneeling = false;
          b.health = b.maxHealth * (this.missed++ ? 0.08 : 0.14);
          this.act(b, 'scream', 1.6); b.actDone = true;
          this.say?.('pr_sheet');
          this.summon(b, 5 * (0.6 + 0.4 * w.players.length));
        }
        return;
      }
      if (b.health <= 1.5 && this.phase === 2) {
        this.kneeling = true;
        this.kneelT = KNEEL + 4 * Math.min(3, this.missed);
        this.setRule(null);
        this.act(b, 'kneel', this.kneelT + 2);
        // the class falls silent with him: open floor to reach the bell, from the lounge as well
        w.director.clearHordes();
        for (const z of w.zombies) if (z !== b && z.alive && z.pos.distanceToSquared(b.pos) < 60 * 60) z.stunT = Math.max(z.stunT, 13 + w.rand() * 3);
        w.events.emit('special', { id: b.id, type: 'proctor', act: 'kneel', position: b.pos.clone() });
        this.onKneel?.(this.kneelT);
        return;
      }
      this.fightT += dt;
      this.updateRule(b, dt);
      // time to get up again and find a corner
      if (w.players.some((p) => p.downed || p.grace > 0)) { this.slamCd = Math.max(this.slamCd, 3.5); this.chargeCd = Math.max(this.chargeCd, 5); this.throwCd = Math.max(this.throwCd, 4); }
      const ph = b.health <= b.maxHealth * 0.33 ? 2 : b.health <= b.maxHealth * 0.68 ? 1 : 0;
      if (ph > this.phase) {
        this.phase = ph;
        this.act(b, 'scream', 2.0);
        b.actDone = true;
        w.events.emit('special', { id: b.id, type: 'proctor', act: 'scream', position: b.pos.clone() });
        this.summon(b, (6 + ph * 3) * (0.6 + 0.4 * w.players.length));
        this.onPhase?.();
      }
      this.summonT += dt;
      if (this.summonT > (ph === 2 ? 16 : 21) * (1 + this.late)) { this.summonT = 0; this.summon(b, 3 + ph * 2 + w.players.length); }
      return;
    }
    if (!this.hunting) return;
    if (!b) {
      this.nextT -= dt;
      const calm = w.players.every((p) => !p.alive || w.inSafeZone(p.pos.x, p.pos.y, p.pos.z));
      if (this.nextT <= 0 && !calm && !w.hush) this.appear();
      return;
    }
    this.presentT += dt;
    this.tell();
    // whoever goes down in front of him is marked absent, and he moves on to the next name
    if (!this.leaving && w.players.some((p) => p.downed && p.pos.distanceTo(b.pos) < 14)) { this.leaving = true; w.events.emit('special', { id: b.id, type: 'proctor', act: 'retreat', position: b.pos.clone() }); }
    if (this.presentT > 95 && !this.leaving) { this.leaving = true; w.events.emit('special', { id: b.id, type: 'proctor', act: 'retreat', position: b.pos.clone() }); }
    if (!this.leaving) this.leaveT = 0; else this.leaveT += dt;
    if (this.leaving && this.presentT > 3 && b.actT < 0) {
      let near = Infinity;
      for (const p of w.players) if (p.alive) near = Math.min(near, p.pos.distanceTo(b.pos));
      // (in a stairwell or a room there may be no way past the players: he doesn't stand there for good)
      const hidden = !w.director.seen(b.pos.x, b.pos.y, b.pos.z, 2.3);
      if ((near > 24 || this.leaveT > 9 && near > 5) && hidden || near > 60 || this.leaveT > 26) { this.despawn(); this.nextT = 130 + w.rand() * 90; }
    }
  }

  private setRule(r: NonNullable<NonNullable<World['shared']['boss']>['rule']> | null): void { const s = this.w.shared.boss; if (s) { s.rule = r; this.w.touch(); } }

  /** Calls a rule every so often; keeping it is rewarded, breaking it brings him to whoever did. */
  private updateRule(b: Zombie, dt: number): void {
    const w = this.w, rule = w.shared.boss?.rule;
    if (!rule) {
      this.ruleT -= dt;
      if (this.ruleT > 0 || b.actT >= 0) return;
      const id: RuleId = this.lastRule === 'still' ? 'silence' : 'still';
      this.lastRule = id;
      this.ruleOk = true;
      this.say?.(RULES[id].line);
      this.setRule({ id, text: RULES[id].text, from: w.time + 1.6, until: w.time + 6.4 });
      return;
    }
    if (w.time < rule.from) return;
    if (this.ruleOk) this.obey(b, rule.until - w.time + 0.2);
    const since = w.time - rule.from;
    const guilty = w.players.find((p) => p.active && RULES[rule.id].broke(p, since));
    if (guilty && this.ruleOk && b.actT < 0) {
      this.ruleOk = false;
      for (const z of w.zombies) if (z !== b && z.stunT > 0.6) z.stunT = 0.2 + w.rand() * 0.5; // and everybody with him
      this.ruleT = 11 - this.phase * 1.5;
      this.setRule(null);
      this.say?.('pr_mal');
      const dx = guilty.pos.x - b.pos.x, dz = guilty.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
      b.targetId = guilty.id; b.retargetT = 3;
      b.chargeX = dx / d; b.chargeZ = dz / d; b.chargeHit = 0;
      this.act(b, 'charge', 2.1);
      w.events.emit('special', { id: b.id, type: 'proctor', act: 'charge', position: b.pos.clone() });
      return;
    }
    if (w.time < rule.until) return;
    this.ruleT = 12 - this.phase * 1.5;
    this.setRule(null);
    if (!this.ruleOk || !w.players.some((p) => p.active)) return;
    if (this.praised++ % 3 === 0) this.say?.('pr_good'); // (a man who praises every time is a machine)
    this.act(b, 'stagger', 4);
    this.obey(b, 1.5 + w.rand());
    for (const p of w.players) if (p.active) w.addPoints(p, 150, 'Rule kept');
  }

  /** His rules are for the whole class: while one holds they stand where they are, so nobody has to choose between keeping it and being eaten. */
  private obey(b: Zombie, secs: number): void {
    for (const z of this.w.zombies) if (z !== b && z.alive && !z.dormant && !z.mantle && z.stunT < secs && z.pos.distanceToSquared(b.pos) < 60 * 60) { z.stunT = secs; z.attackT = -1; z.anim.attackP = -1; if (z.actT >= 0) { z.actT = -1; z.anim.act = 'none'; z.anim.actP = -1; } }
  }

  /** Somebody holds out their ID card (E). */
  show(p: Survivor): void { this.shown.set(p.id, this.w.time + 0.2); }
  private showing(p: Survivor): boolean { return (this.shown.get(p.id) ?? -1) > this.w.time && p.anim.fireT > 0.6 && !p.downed; }
  /** Is he close enough to this player to be shown a card (host and clients)? */
  asks(p: Survivor): boolean {
    const w = this.w;
    if (w.shared.boss || this.leaving || this.anger > 0) return false;
    for (const z of w.zombies) if (z.type === 'proctor' && z.alive && !z.dormant) return Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < SHOW.range && Math.abs(z.pos.y - p.pos.y) < 1.6;
    return false;
  }

  /** Who holds still and doesn't shoot is a good candidate: he only wants to see a card. */
  private behaving(p: Survivor): boolean { return p.kind === 'player' && !p.downed && Math.hypot(p.vel.x, p.vel.z) < 4.6 && p.anim.fireT > 3 && p.meleeT < 0; }

  /** Hunting: walk up to somebody who behaves, look at the card, keep it, go. True while he does so. */
  private inspect(z: Zombie, target: Survivor, dt: number, d: number, level: boolean): boolean {
    const w = this.w;
    this.anger -= dt;
    if (this.anger > 0) return false;
    const held = w.players.find((p) => this.showing(p) && Math.hypot(p.pos.x - z.pos.x, p.pos.z - z.pos.z) < SHOW.range && Math.abs(p.pos.y - z.pos.y) < 1.6);
    if (held) { target = held; d = Math.hypot(held.pos.x - z.pos.x, held.pos.z - z.pos.z); level = true; }
    if (!held && !this.behaving(target)) {
      if (this.checkT >= 0) { this.checkT = -1; this.slamCd = 0; this.anger = 16; this.say?.('pr_mal'); }
      return false;
    }
    if ((!held && d > CARD_RANGE) || !level) { this.slamCd = Math.max(this.slamCd, 0.4); this.chargeCd = Math.max(this.chargeCd, 1); if (this.checkT >= 0 && d > CARD_RANGE + 1.5) this.checkT = -1; return false; }
    if (this.checkT < 0) { this.checkT = 0; this.say?.('pr_card'); w.events.emit('special', { id: z.id, type: 'proctor', act: 'check', position: z.pos.clone() }); }
    if (held || Math.hypot(target.vel.x, target.vel.z) < 0.6) this.checkT += held ? dt * 2 : dt;
    z.vel.multiplyScalar(Math.max(0, 1 - dt * 8));
    z.yaw = Math.atan2(-(target.pos.x - z.pos.x), -(target.pos.z - z.pos.z));
    z.anim.speed = 0;
    if (this.checkT < CHECK_TIME) return true;
    this.checkT = -1;
    const n = w.shared.cards[target.id] ?? 0;
    if (n > 0) {
      w.shared.cards[target.id] = n - 1;
      w.touch();
      this.say?.('pr_ok');
      this.leaving = true;
      w.addPoints(target, 250, 'ID checked');
      w.events.emit('message', { text: `He kept your ID card (${n - 1} left)`, kind: 'good', to: target.id });
      w.events.emit('special', { id: z.id, type: 'proctor', act: 'retreat', position: z.pos.clone() });
    } else {
      this.say?.('pr_nocard');
      w.events.emit('message', { text: 'No ID card on you. Run! Some of the infected still wear one', kind: 'warn', to: target.id });
      this.act(z, 'slam', 1.55);
      this.slamCd = 6;
      this.anger = 25;
    }
    return true;
  }

  private appear(): void {
    const w = this.w;
    const ps = w.players.filter((p) => p.alive);
    if (!ps.length) return;
    if (w.director.hordeLeft > 0 || ps.some((p) => p.downed)) { this.nextT = 7; return; } // one thing at a time
    const p = ps[Math.floor(w.rand() * ps.length)];
    const nav = w.nav as LayeredNav;
    for (let k = 0; k < 6; k++) {
      if (!nav.randomSpot(w.rand, p.pos.x, p.pos.z, 18, 46, 240, 700, _spot) || w.inSafeZone(_spot.x, _spot.y, _spot.z, 6) || w.director.seen(_spot.x, _spot.y, _spot.z, 2.3)) continue;
      const b = w.spawnAt('proctor', _spot.x, _spot.y, _spot.z);
      this.body = b;
      this.presentT = 0;
      this.poise = 0;
      this.leaving = false;
      this.slamCd = 5;
      this.chargeCd = 8;
      w.events.emit('special', { id: b.id, type: 'proctor', act: 'appear', position: b.pos.clone() });
      w.events.emit('message', { text: 'The Proctor is here', kind: 'warn' });
      return;
    }
    this.nextT = 4;
  }

  /** Hunting: nothing kills him, but enough pain makes him stagger and go. */
  modifyDamage(z: Zombie, dmg: number, _dir: THREE.Vector3, head: boolean): number {
    if (this.over) return 0;
    const k = this.weakened ? 1.5 : 1;
    if (this.fight) {
      // the coat takes most of it; reeling (ran into a wall, a grenade at his feet) he is wide open
      if (z.anim.act === 'scream' || this.kneeling) return 0;
      const d = dmg * k * (z.anim.act === 'stagger' ? 1.7 : head ? 0.42 : 0.5);
      // each phase is played: no single burst skips one
      const floor = this.phase < 2 ? z.maxHealth * [0.68, 0.33][this.phase] - 1 : 1;
      return Math.min(d, Math.max(0, z.health - floor));
    }
    this.checkT = -1;
    this.poise += dmg * k;
    if (this.poise > 1500 * this.strength() && !this.leaving) {
      for (const p of this.w.players) this.w.addPoints(p, 300, 'Drove him off');
      this.driveOff();
    }
    return 0;
  }

  /** The long bell has rung. He lets the papers go and, at last, sits down. */
  endExam(): void {
    const b = this.body, w = this.w;
    if (!b) return;
    this.fight = this.kneeling = this.hunting = false;
    b.dormant = true; b.exam = true; b.area = 'exam'; b.actT = -1;
    b.anim.act = 'sit'; b.anim.actP = -1;
    b.health = b.maxHealth;
    this.over = true;
    this.body = null;
    w.shared.boss = null;
    w.touch();
    const f = this.onDefeated;
    this.onDefeated = null;
    f?.();
  }
  /** the exam has ended: the seated body is scenery nothing can hurt */
  over = false;

  /** His movement and attacks; true when handled here (else the common chase and swipe run). */
  updateBody(z: Zombie, target: Survivor | undefined, dt: number): boolean {
    const w = this.w;
    this.slamCd -= dt;
    this.chargeCd -= dt;
    this.throwCd -= dt;
    if (z.actT >= 0) return updateSpecial(w, z, target, dt);
    if (this.leaving && !this.fight) {
      // walk away from everyone, unhurried
      let ax = 0, az = 0;
      for (const p of w.players) if (p.alive) { const d = p.pos.distanceTo(z.pos) || 1; ax += (z.pos.x - p.pos.x) / (d * d); az += (z.pos.z - p.pos.z) / (d * d); }
      const l = Math.hypot(ax, az) || 1;
      z.targetId = 0;
      // a wall in the way: along it, one side and then the other
      const k = Math.floor(this.leaveT / 1.2);
      if (k !== this.leaveTurn >> 2) {
        const slow = Math.hypot(z.pos.x - this.leaveX, z.pos.z - this.leaveZ) < 1;
        this.leaveTurn = k << 2 | (slow ? 1 + (this.leaveTurn & 3) % 3 : this.leaveTurn & 3);
        this.leaveX = z.pos.x; this.leaveZ = z.pos.z;
      }
      const a = [0, 1.5, -1.5, 2.6][this.leaveTurn & 3], ca = Math.cos(a), sa = Math.sin(a);
      return w.steer(z, (ax * ca - az * sa) / l, (ax * sa + az * ca) / l, 2.6, dt);
    }
    if (!target) return false;
    const dx = target.pos.x - z.pos.x, dz = target.pos.z - z.pos.z, d = Math.hypot(dx, dz);
    const level = Math.abs(target.pos.y - z.pos.y) < 1.2;
    if (!this.fight && this.inspect(z, target, dt, d, level)) return true;
    // a patient walk, a little faster when he's lost sight or the end is near
    z.speed = (this.fight ? 2.9 + this.phase * 0.6 : 2.1) + (d > 14 ? 1.6 : 0);
    if (level && this.slamCd <= 0 && d < 4.4 && z.attackT < 0) {
      this.slamCd = (this.fight ? 5.2 - this.phase * 1.1 : 9) + w.rand() * 2;
      this.act(z, 'slam', 1.55);
      return true;
    }
    if (level && this.chargeCd <= 0 && d > 7 && d < 22 && z.attackT < 0 && z.hasLosFar(w, target)) {
      this.chargeCd = (this.fight ? 7 - this.phase * 1.4 : 14) + w.rand() * 2.5;
      z.chargeX = dx / d; z.chargeZ = dz / d; z.chargeHit = 0;
      this.act(z, 'charge', 1.9);
      w.events.emit('special', { id: z.id, type: 'proctor', act: 'charge', position: z.pos.clone() });
      return true;
    }
    if (this.fight && this.phase > 0 && this.throwCd <= 0 && d > 5 && d < 24 && z.attackT < 0 && z.hasLosFar(w, target)) {
      this.throwCd = 8 - this.phase * 1.5 + w.rand() * 2;
      this.act(z, 'spit', 1.2);
      return true;
    }
    return false;
  }
}
