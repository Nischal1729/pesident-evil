import type { RideSnap } from '../sim/ride/net';

/**
 * Input abstraction. The simulation only ever sees `PlayerInput` snapshots, so a future
 * co-op layer can feed remote players' inputs through the same path.
 */
export interface PlayerInput {
  moveX: number; // -1..1 strafe (right +)
  moveZ: number; // -1..1 forward (+)
  yaw: number; // radians, camera yaw (0 = looking toward -Z)
  pitch: number; // radians, + looks up
  camX: number; camY: number; camZ: number; // world-space render camera position at the start of the tick; NaN = not provided
  camAlpha: number; // fraction of this tick's player movement the rendered camera follows (render interpolation alpha)
  fire: boolean;
  aim: boolean;
  sprint: boolean;
  // Edge-triggered (latched until consumed by a sim tick)
  reload: boolean;
  interact: boolean; // held state
  interactPressed: boolean;
  jump: boolean;
  melee: boolean;
  command: boolean; // toggle NPC follow/hold
  grenade: boolean; // throw the selected throwable
  torch: boolean; // flashlight on/off (press)
  heal: boolean; // use a healing item (press)
  swapThrow: boolean; // grenade / Molotov / can (press)
  shout: boolean; // "Attendance!" (press)
  reloadAt: number; // co-op: how far the reload was (0..1) on the player's own screen when R was pressed again
  dodge: boolean; // dodge towards moveX/moveZ (press)
  brake: boolean; // on a vehicle: rear brake (held Space)
  horn: boolean; // on a vehicle: horn (held J)
  weaponSlot: number; // -1 = none
  weaponScroll: number; // -1, 0, 1
  // Co-op: a remote player moves on its own machine and reports the result; the host takes the pose as given
  remote: boolean;
  px: number; py: number; pz: number; vx: number; vy: number; vz: number; pyaw: number;
  pGrounded: boolean;
  pClimb: boolean; // mid-mantle (no firing or interaction)
  fallDmg: number; // fall damage taken on landing since the last report
  jumped: boolean;
  landed: boolean;
  poseTele: number; // the host teleport (Survivor.teleportSeq & 255) the pose already reflects
  poseSeq: number; // number of the packet all this came with
  tumbling: boolean; // rolling over the ground after a fall
  ride: RideSnap | null; // the machine this player drives, as it is on their own computer
}

export function emptyInput(): PlayerInput {
  return {
    moveX: 0, moveZ: 0, yaw: 0, pitch: 0, camX: NaN, camY: NaN, camZ: NaN, camAlpha: 0, fire: false, aim: false, sprint: false,
    reload: false, interact: false, interactPressed: false, jump: false, melee: false, command: false, grenade: false, torch: false, heal: false, swapThrow: false, shout: false, reloadAt: -1, dodge: false,
    brake: false, horn: false, weaponSlot: -1, weaponScroll: 0,
    remote: false, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, pyaw: 0, pGrounded: true, pClimb: false, fallDmg: 0, jumped: false, landed: false, poseTele: 0, poseSeq: 0, tumbling: false, ride: null,
  };
}

export class Input {
  private keys = new Set<string>();
  private mouseButtons = new Set<number>();
  private latched = { reload: false, interact: false, jump: false, melee: false, command: false, grenade: false, torch: false, heal: false, swapThrow: false, shout: false, slot: -1, scroll: 0 };
  private recoilDebt = 0;
  private sinceShot = 99;
  /** seconds since the mouse last moved the view */
  sinceLook = 99;
  yaw = 0;
  pitch = -0.08;
  sensitivity = 1;
  invertY = false;
  locked = false;
  enabled = true;
  onLockChange: ((locked: boolean) => void) | null = null;
  onPause: (() => void) | null = null;

  constructor(private element: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    element.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseButtons.clear(); });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.element;
      if (!this.locked) { this.keys.clear(); this.mouseButtons.clear(); }
      this.onLockChange?.(this.locked);
    });
    element.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  requestLock(): void {
    const p = this.element.requestPointerLock?.() as unknown as Promise<void> | undefined;
    if (p && typeof p.catch === 'function') p.catch(() => { /* user gesture required */ });
  }

  exitLock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return; // typing a name / room code
    if (e.code === 'Escape' || e.code === 'KeyP') { this.onPause?.(); return; }
    if (e.repeat) return;
    this.keys.add(e.code);
    switch (e.code) {
      case 'KeyR': this.latched.reload = true; break;
      case 'KeyE': this.latched.interact = true; break;
      case 'Space': this.latched.jump = true; e.preventDefault(); break;
      case 'KeyV': case 'KeyQ': this.latched.melee = true; break;
      case 'KeyF': this.latched.torch = true; break;
      case 'KeyX': this.latched.command = true; break;
      case 'KeyH': this.latched.heal = true; break;
      case 'KeyB': this.latched.swapThrow = true; break;
      case 'KeyG': this.latched.grenade = true; break;
      case 'KeyT': this.latched.shout = true; break;
      case 'Digit1': this.latched.slot = 0; break;
      case 'Digit2': this.latched.slot = 1; break;
      case 'Digit3': this.latched.slot = 2; break;
      case 'Digit4': this.latched.slot = 3; break;
      case 'Digit5': this.latched.slot = 4; break;
    }
    if (e.code === 'Tab') e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.enabled) return;
    if (!this.locked) return;
    this.mouseButtons.add(e.button);
  };

  private onMouseUp = (e: MouseEvent) => { this.mouseButtons.delete(e.button); };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.locked || !this.enabled) return;
    this.sinceLook = 0;
    const s = 0.0022 * this.sensitivity * (this.isDown('aim') ? 0.6 : 1);
    this.yaw -= e.movementX * s;
    const before = this.pitch;
    this.pitch -= e.movementY * s * (this.invertY ? -1 : 1);
    this.pitch = Math.max(-1.25, Math.min(1.1, this.pitch));
    // manual downward compensation for recoil shouldn't also be recovered automatically
    const removed = before - this.pitch;
    if (removed > 0) this.recoilDebt = Math.max(0, this.recoilDebt - removed);
  };

  /** Camera kick from a shot: raises pitch (owing half back as recoverable debt) and nudges yaw sideways (permanent). */
  addRecoil(k: number, aiming: boolean): void {
    const s = aiming ? 0.7 : 1;
    const up = k * s;
    const side = (Math.random() * 2 - 1) * k * s * 0.4;
    const before = this.pitch;
    this.pitch = Math.max(-1.25, Math.min(1.1, this.pitch + up));
    this.yaw += side;
    // owe back only the rise the clamp let through, or recovery at the upper limit drags the aim below where it was held
    this.recoilDebt += (this.pitch - before) * 0.5;
    this.sinceShot = 0;
  }

  resetRecoil(): void { this.recoilDebt = 0; }

  /** Recovers half of each kick's pitch, starting 0.12s after the last shot. */
  updateRecoil(dt: number): void {
    this.sinceShot += dt; this.sinceLook += dt;
    if (this.sinceShot > 0.12 && this.recoilDebt > 0) {
      const r = this.recoilDebt * Math.min(1, dt * 8);
      this.pitch -= r;
      this.recoilDebt -= r;
    }
  }

  private onWheel = (e: WheelEvent) => {
    if (!this.locked || !this.enabled) return;
    this.latched.scroll = e.deltaY > 0 ? 1 : -1;
  };

  private isDown(what: 'aim'): boolean {
    if (what === 'aim') return this.mouseButtons.has(2);
    return false;
  }

  key(code: string): boolean { return this.keys.has(code); }

  /** Snapshot for one sim tick. `consume` clears latched edge events. */
  sample(out: PlayerInput, consume: boolean): PlayerInput {
    const k = this.keys;
    out.moveX = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    out.moveZ = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    out.yaw = this.yaw;
    out.pitch = this.pitch;
    out.fire = this.mouseButtons.has(0);
    out.aim = this.mouseButtons.has(2);
    out.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    out.interact = k.has('KeyE');
    out.brake = k.has('Space');
    out.horn = k.has('KeyJ');
    out.reload = this.latched.reload;
    out.interactPressed = this.latched.interact;
    // Space dodges when moving sideways or backwards, else jumps / climbs
    out.dodge = this.latched.jump && (out.moveZ < 0 || (out.moveZ === 0 && out.moveX !== 0));
    out.jump = this.latched.jump && !out.dodge;
    out.melee = this.latched.melee;
    out.command = this.latched.command;
    out.grenade = this.latched.grenade;
    out.torch = this.latched.torch;
    out.heal = this.latched.heal;
    out.swapThrow = this.latched.swapThrow;
    out.shout = this.latched.shout;
    out.weaponSlot = this.latched.slot;
    out.weaponScroll = this.latched.scroll;
    if (consume) {
      this.latched.reload = this.latched.interact = this.latched.jump = this.latched.melee = this.latched.command = this.latched.grenade = false;
      this.latched.torch = this.latched.heal = this.latched.swapThrow = this.latched.shout = false;
      this.latched.slot = -1;
      this.latched.scroll = 0;
    }
    return out;
  }
}
