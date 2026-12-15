import type { Difficulty } from './const';
import type { Action, AttackKey, Fighter, Intent } from './fighter';

interface AIParams {
  think: number; // frames between decisions
  reaction: number; // frames after an enemy attack starts before the AI "sees" it
  block: number; // chance to block a seen attack
  attack: number; // chance to attack when in range
  aggro: number; // chance to walk in when out of range
  ult: number; // chance to fire a ready ultimate when close
  punish: number; // chance to counter-hit an enemy stuck in recovery
  dmg: number; // CPU damage multiplier
}

const PARAMS: Record<Difficulty, AIParams> = {
  easy: { think: 40, reaction: 16, block: 0.12, attack: 0.25, aggro: 0.35, ult: 0.2, punish: 0, dmg: 0.7 },
  normal: { think: 18, reaction: 8, block: 0.45, attack: 0.5, aggro: 0.55, ult: 0.5, punish: 0.25, dmg: 0.9 },
  hard: { think: 7, reaction: 4, block: 0.8, attack: 0.75, aggro: 0.75, ult: 0.9, punish: 0.85, dmg: 1 },
};

interface Plan { dir: 'toward' | 'away' | null; down: boolean; up: boolean; attack: Action | null; frames: number }
const IDLE: Plan = { dir: null, down: false, up: false, attack: null, frames: 0 };

export class AI {
  private p: AIParams;
  private plan: Plan = { ...IDLE, frames: 30 };
  private reach: number;
  get dmg() { return this.p.dmg; }

  constructor(private me: Fighter, private opp: Fighter, difficulty: Difficulty) {
    this.p = PARAMS[difficulty];
    this.reach = 30 * me.def.reach + 4;
  }

  intent(): Intent {
    const { me, opp, p } = this;
    const d = Math.abs(opp.x - me.x);
    const om = opp.move;
    const REACH = this.reach;

    // react to an incoming attack once it becomes "visible"
    if (om && (opp.state === 'attack' || opp.state === 'ult') && opp.t === p.reaction && d < 70 && me.free) {
      if (Math.random() < p.block) this.plan = { ...IDLE, dir: 'away', down: om.box.y > -30, frames: om.startup + om.active };
    }
    // whiff punish: enemy is in recovery and close
    if (om && opp.state === 'attack' && opp.t === om.startup + om.active + 1 && d < REACH + 6 && Math.random() < p.punish) {
      this.plan = { ...IDLE, attack: 'hp', frames: 1 };
    }

    if (this.plan.frames-- <= 0) this.plan = this.decide(d);

    const plan = this.plan;
    const toward = opp.x > me.x ? 'right' : 'left';
    const dirKey = plan.dir === 'toward' ? toward : plan.dir === 'away' ? (toward === 'right' ? 'left' : 'right') : null;
    const attack = plan.attack;
    this.plan = { ...plan, attack: null, up: false }; // one-shot buttons
    return { left: dirKey === 'left', right: dirKey === 'right', up: plan.up, down: plan.down, attack };
  }

  private decide(d: number): Plan {
    const { me, p } = this;
    const REACH = this.reach;
    const r = Math.random;
    const frames = p.think + Math.floor(r() * p.think); // jitter so the AI isn't metronomic
    const ultRange = me.def.ult.pose === 'beam' || me.def.ult.pose === 'teleport' ? 200 : 45;
    if (me.meter >= 100 && d < ultRange && r() < p.ult) return { ...IDLE, attack: 'ult', frames };
    if (d < REACH && r() < p.attack) {
      const close: AttackKey[] = ['lp', 'lk', 'lp', 'hp'];
      const far: AttackKey[] = ['hk', 'hp', 'lk', 'hk'];
      const pick = (d < 22 ? close : far)[Math.floor(r() * 4)];
      return { ...IDLE, attack: pick, frames };
    }
    if (d >= REACH && r() < p.aggro) return { ...IDLE, dir: 'toward', up: r() < 0.08, frames };
    if (r() < 0.2) return { ...IDLE, dir: 'away', frames };
    if (r() < 0.1) return { ...IDLE, down: true, frames };
    return { ...IDLE, frames };
  }
}
