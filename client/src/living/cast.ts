import * as THREE from "three";
import type { Act, Moves, Person } from "./person";

export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export type Spot = { x: number; z: number; facing: number };
// Where people queue, front of the line first.
export const LINE: Spot[] = [
  { x: -1.95, z: 1.0, facing: 0.75 }, { x: -2.8, z: 0.62, facing: 0.6 }, { x: -3.55, z: 1.05, facing: 0.7 },
  { x: -4.35, z: 0.7, facing: 0.65 }, { x: -5.15, z: 1.05, facing: 0.8 },
];
const DOOR = { x: -1.0, z: 1.95 };
const EXIT = { x: 1.05, z: 1.95 };
const ENTRANCE = { x: -8.6, z: 1.0 };

type Role = "off" | "line" | "boarding" | "arriving" | "leaving" | "waiting";
export interface Habit { idle: string; walk: string; cheer: "happy" | "wave" }

/** One traveller: where they are, what they're doing and what caught their eye. */
export class Actor {
  role: Role = "off";
  slot = -1;
  x = 0; z = 0; facing = 0;
  private to: { x: number; z: number; facing: number } | null = null;
  private wait = 0;
  private walking = 0;
  private cycle = 0;
  private clock = Math.random() * 12;
  private gesture: { clip: string; t: number; length: number } | null = null;
  private fadeTo = 0;
  private fadeWait = 0;
  private eye = new THREE.Vector3(0, 1.8, 3);
  private target = new THREE.Vector3(0, 1.8, 3);
  private nextLook = 0;
  private attention = 0.6;
  private then: (() => void) | null = null;

  constructor(readonly person: Person, readonly habit: Habit, private moves: Moves) { person.setVisible(false); }

  get pace() { return this.moves.pace(this.habit.walk) * this.person.stepLength; }
  place(spot: Spot, role: Role) { this.x = spot.x; this.z = spot.z; this.facing = spot.facing; this.role = role; this.person.fade.value = this.fadeTo = 0; this.to = null; this.walking = 0; }
  go(to: Spot, wait = 0, then: (() => void) | null = null) { this.to = to; this.wait = wait; this.then = then; }
  dissolve(wait = 0) { this.fadeTo = 1; this.fadeWait = wait; }
  appear() { this.person.fade.value = 1; this.fadeTo = 0; this.fadeWait = 0; }
  leave() { this.role = "off"; this.slot = -1; this.to = null; this.gesture = null; }
  act(clip: "happy" | "wave", wait = 0) { this.gesture = { clip, t: -wait, length: this.moves.length(clip) }; }
  look(at: THREE.Vector3, seconds: number) { this.target.copy(at); this.nextLook = seconds; }

  update(dt: number, lean: number, watch: THREE.Vector3 | null, others: Actor[], camera: THREE.Vector3) {
    if (this.role === "off") { this.person.setVisible(false); return; }
    this.clock += dt;
    // Walk at the pace of the recorded steps, so feet stay put on the ground.
    this.wait -= dt;
    let moving = 0;
    if (this.to && this.wait <= 0) {
      const dx = this.to.x - this.x, dz = this.to.z - this.z, left = Math.hypot(dx, dz);
      const { pace } = this;
      if (left < 0.03) {
        const then = this.then;
        this.facing += wrap(this.to.facing - this.facing) * (1 - Math.exp(-dt * 5));
        if (Math.abs(wrap(this.to.facing - this.facing)) < 0.03 || then) { this.to = null; this.then = null; then?.(); }
      } else {
        moving = Math.min(1, left / 0.3 + 0.25);
        const step = Math.min(left, pace * Math.max(0.2, this.walking) * dt);
        this.x += (dx / left) * step; this.z += (dz / left) * step;
        this.cycle += step / pace;
        if (left > 0.12) this.facing += wrap(Math.atan2(dx, dz) - this.facing) * (1 - Math.exp(-dt * 7));
      }
    }
    this.walking += (moving - this.walking) * (1 - Math.exp(-dt * 8));
    const fade = this.person.fade;
    this.fadeWait -= dt;
    if (this.fadeWait <= 0) fade.value = this.fadeTo > fade.value ? Math.min(1, fade.value + dt / 0.75) : Math.max(this.fadeTo, fade.value - dt / 0.9);

    // Something to look at: the machine when it matters, otherwise each other, the view or the player.
    this.nextLook -= dt;
    if (watch) this.target.copy(watch);
    else if (this.nextLook <= 0) {
      this.nextLook = 1.8 + Math.random() * 3.5;
      const near = others.filter((o) => o !== this && o.role !== "off" && Math.abs(o.x - this.x) < 2);
      const choice = Math.random();
      if (choice < 0.45 && near.length) { const o = pick(near); this.target.set(o.x, 1.85, o.z); }
      else if (choice < 0.7) this.target.set(0, 2, 1);
      else if (choice < 0.85) this.target.set(camera.x, 2.2, 10);
      else this.target.set(this.x + 6 * Math.random() - 1, 1.2 + 3 * Math.random(), 7);
      this.attention = 0.45 + Math.random() * 0.4;
    }
    this.eye.lerp(this.target, 1 - Math.exp(-dt * 4.5));

    let g = 0;
    if (this.gesture) {
      this.gesture.t += dt;
      g = smooth(0, 0.35, this.gesture.t) * (1 - smooth(this.gesture.length - 0.6, this.gesture.length, this.gesture.t));
      if (this.gesture.t > this.gesture.length) this.gesture = null;
    }
    const w = this.walking, acts: Act[] = [
      { clip: this.habit.idle, time: this.clock, weight: (1 - w) * (1 - g) + 0.002, still: 0.7 },
      { clip: this.habit.walk, time: this.cycle, weight: w },
    ];
    if (this.gesture) acts.push({ clip: this.gesture.clip, time: this.gesture.t, weight: g * (1 - w), once: true, still: 1 });
    this.person.setVisible(true);
    this.person.pose(acts, this.x, this.z, this.facing, this.eye, (watch ? 0.8 : this.attention) * (1 - 0.6 * w), lean * (1 - w));
  }
}

/** Decides who stands in line, who boards and who comes back. */
export class Cast {
  private free: Actor[];
  readonly line: (Actor | null)[] = LINE.map(() => null);
  constructor(readonly actors: Actor[]) { this.free = [...actors]; }

  private take() { return this.free.shift(); }
  private release(a: Actor) { a.leave(); this.free.push(a); }

  /** Fills the line up to `count`. At the very start people are already standing there. */
  fill(count: number, immediately = false) {
    let delay = 0;
    for (let i = 0; i < Math.min(count, LINE.length); i++) {
      if (this.line[i]) continue;
      const a = this.take();
      if (!a) return;
      this.line[i] = a;
      a.slot = i;
      if (immediately) a.place(LINE[i], "line");
      else { a.place({ x: ENTRANCE.x, z: ENTRANCE.z + (i % 2 ? -0.3 : 0.1), facing: 1.57 }, "line"); a.go(LINE[i], delay); delay += 1.1; }
    }
  }

  /** The front of the line steps into the light. Returns how long that takes. */
  board(count: number) {
    let longest = 0;
    this.line.slice(0, count).forEach((a, i) => {
      if (!a) return;
      this.line[i] = null;
      a.role = "boarding";
      const wait = i * 0.75;
      a.go({ ...DOOR, facing: 1.9 }, wait, () => { a.dissolve(); this.later(0.8, () => this.release(a)); });
      const pace = a.pace;
      longest = Math.max(longest, wait + Math.hypot(DOOR.x - a.x, DOOR.z - a.z) / pace + 1.3);
    });
    return longest;
  }

  closeRanks() {
    const people = this.line.filter((a): a is Actor => !!a);
    this.line.fill(null);
    people.forEach((a, i) => { this.line[i] = a; if (a.slot !== i) { a.slot = i; a.go(LINE[i], 0.25 + i * 0.45); } });
  }

  arrive() {
    const a = this.take();
    if (!a) return;
    a.place({ ...EXIT, facing: 0.5 }, "arriving");
    a.appear();
    a.go({ x: 2.35, z: 1.55, facing: 0.1 }, 0.7, () => {
      a.act("wave", 0.2);
      this.later(3.6, () => { a.role = "leaving"; a.go({ x: 9.5, z: 1.4, facing: 1.57 }, 0, () => this.release(a)); });
    });
  }

  cheer() {
    this.line.forEach((a, i) => { if (a && Math.random() < 0.65) a.act(a.habit.cheer, 0.15 + i * 0.22 + Math.random() * 0.3); });
  }

  private timers: { left: number; run: () => void }[] = [];
  later(seconds: number, run: () => void) { this.timers.push({ left: seconds, run }); }
  tick(dt: number) {
    for (const t of [...this.timers]) if ((t.left -= dt) <= 0) { this.timers.splice(this.timers.indexOf(t), 1); t.run(); }
  }
}
