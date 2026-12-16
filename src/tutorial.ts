import { sfx } from './audio';
import type { Action, Fighter, Intent } from './fighter';

export interface HitEvent { byPlayer: boolean; action: Action; blocked: boolean }

interface Step {
  title: string;
  hint: string;
  mouse: string; // the hint for mouse players
  need: number;
  /** How much progress this frame adds. */
  check(p: Fighter, d: Fighter, events: HitEvent[]): number;
  enter?(p: Fighter): void;
  dummyAttacks?: boolean;
}

const landed = (a: Action) => (_p: Fighter, _d: Fighter, ev: HitEvent[]) =>
  ev.filter((e) => e.byPlayer && e.action === a && !e.blocked).length;

const STEPS: Step[] = [
  { title: 'WALK FORWARD', hint: 'HOLD D (TOWARD THE DUMMY)', mouse: 'MOVE THE MOUSE PAST YOUR FIGHTER, TOWARD THE DUMMY', need: 40, check: (p) => (p.state === 'walk' && Math.sign(p.vx) === p.facing ? 1 : 0) },
  { title: 'WALK BACK', hint: 'HOLD A (AWAY FROM THE DUMMY)', mouse: 'MOVE THE MOUSE BEHIND YOUR FIGHTER', need: 40, check: (p) => (p.state === 'walk' && Math.sign(p.vx) === -p.facing ? 1 : 0) },
  { title: 'JUMP', hint: 'PRESS W. HOLD A OR D TO JUMP AT AN ANGLE', mouse: 'MOVE THE MOUSE HIGH ABOVE YOUR HEAD (LEFT/RIGHT = ANGLE)', need: 2, check: (p) => (p.state === 'jump' && p.t === 1 ? 1 : 0) },
  { title: 'CROUCH', hint: 'HOLD S. LIGHT PUNCHES MISS CROUCHING FIGHTERS', mouse: 'MOVE THE MOUSE BELOW THE FLOOR. LIGHT PUNCHES MISS YOU', need: 40, check: (p) => (p.state === 'crouch' ? 1 : 0) },
  { title: 'LIGHT PUNCH', hint: 'GET CLOSE AND PRESS U. FAST AND SAFE', mouse: 'GET CLOSE AND LEFT-CLICK. FAST AND SAFE', need: 2, check: landed('lp') },
  { title: 'HEAVY PUNCH', hint: 'PRESS I. SLOWER BUT HITS HARD', mouse: 'RIGHT-CLICK. SLOWER BUT HITS HARD', need: 2, check: landed('hp') },
  { title: 'LIGHT KICK', hint: 'PRESS J. QUICK KICK THAT HITS LOW', mouse: 'SCROLL DOWN. QUICK KICK THAT HITS LOW', need: 2, check: landed('lk') },
  { title: 'HEAVY KICK', hint: 'PRESS K. LONG REACH, BIG DAMAGE', mouse: 'SCROLL UP. LONG REACH, BIG DAMAGE', need: 2, check: landed('hk') },
  {
    title: 'BLOCK', hint: 'HOLD A (AWAY) WHEN THE DUMMY ATTACKS', mouse: 'KEEP THE MOUSE BEHIND YOU WHEN THE DUMMY ATTACKS', need: 3, dummyAttacks: true,
    check: (_p, _d, ev) => ev.filter((e) => !e.byPlayer && e.blocked).length,
  },
  {
    title: 'CHARGE YOUR ULTIMATE', hint: 'LAND HITS. BLOCKED HITS DO NOT CHARGE IT', mouse: 'LAND HITS. BLOCKED HITS DO NOT CHARGE IT', need: 1,
    enter: (p) => { p.meter = Math.max(p.meter, 50); },
    check: (p) => (p.meter >= 100 ? 1 : 0),
  },
  { title: 'ULTIMATE!', hint: 'METER FULL: GET CLOSE AND PRESS L', mouse: 'GET CLOSE: MIDDLE-CLICK OR DOUBLE RIGHT-CLICK', need: 1, check: landed('ult') },
];

export class Tutorial {
  step = 0;
  progress = 0;
  flash = 0;
  private dummyT = 0;

  get total() { return STEPS.length; }
  get done() { return this.step >= STEPS.length; }
  get current() { return STEPS[this.step]; }

  update(p: Fighter, d: Fighter, events: HitEvent[]) {
    if (this.flash > 0) this.flash--;
    if (this.done) return;
    this.progress += this.current.check(p, d, events);
    if (this.progress >= this.current.need) {
      this.step++;
      this.progress = 0;
      this.flash = 40;
      sfx.select();
      if (!this.done) this.current.enter?.(p);
    }
  }

  /** The dummy stands still, except in the block lesson where it approaches and attacks. */
  dummyIntent(p: Fighter, d: Fighter): Intent {
    const it: Intent = { left: false, right: false, up: false, down: false, attack: null };
    if (this.done || !this.current.dummyAttacks) return it;
    const dist = Math.abs(p.x - d.x);
    if (dist > 34) {
      if (p.x < d.x) it.left = true; else it.right = true;
    } else if (++this.dummyT % 70 === 0) {
      it.attack = this.dummyT % 140 === 0 ? 'hk' : 'lk';
    }
    return it;
  }
}
