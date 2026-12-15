import { GRAVITY, GROUND, STAGE_LEFT, STAGE_RIGHT } from './const';
import { sfx } from './audio';

export type AttackKey = 'lp' | 'hp' | 'lk' | 'hk';
export type Action = AttackKey | 'ult';

export interface Box { x: number; y: number; w: number; h: number }

/** Frame data: startup → active (can hit) → recovery (vulnerable). 60 frames = 1 second. */
export interface Move {
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  box: Box; // relative to the feet, facing right
  hitstun: number;
  blockstun: number;
  push: number;
  heavy: boolean;
}

export interface UltDef extends Move {
  name: string;
  pose: 'uppercut' | 'barrage' | 'slam' | 'dash' | 'grab' | 'teleport' | 'beam' | 'spin';
  unblockable?: boolean;
  vx: number; // forward speed during active frames
  vy: number; // launch speed when active frames begin
  hits: number; // multi-hit ultimates spread hits across active frames
}

export interface Palette {
  skin: string; hair: string; top: string; trim: string; pants: string; belt: string; shoes: string;
}

export interface FighterDef {
  id: string;
  name: string;
  title: string;
  style: string;
  maxHp: number;
  walk: number;
  jump: number;
  dmg: number; // damage multiplier
  reach: number; // hitbox width multiplier
  speed: number; // frame-data multiplier: < 1 = faster attacks
  bulk: number; // torso width in pixels
  hair: 'topknot' | 'buns' | 'buzz' | 'long' | 'mohawk' | 'hood' | 'beard' | 'horns';
  palette: Palette;
  altPalette: Palette; // used for the CPU in mirror matches
  ult: UltDef;
}

export const MOVES: Record<AttackKey, Move> = {
  lp: { startup: 4, active: 3, recovery: 7, damage: 40, box: { x: 6, y: -38, w: 16, h: 7 }, hitstun: 14, blockstun: 8, push: 2, heavy: false },
  hp: { startup: 8, active: 4, recovery: 16, damage: 100, box: { x: 6, y: -38, w: 20, h: 12 }, hitstun: 22, blockstun: 14, push: 3.5, heavy: true },
  lk: { startup: 5, active: 3, recovery: 9, damage: 50, box: { x: 6, y: -22, w: 18, h: 8 }, hitstun: 15, blockstun: 9, push: 2, heavy: false },
  hk: { startup: 10, active: 4, recovery: 18, damage: 120, box: { x: 6, y: -42, w: 22, h: 14 }, hitstun: 24, blockstun: 15, push: 4.5, heavy: true },
};

export interface Intent { left: boolean; right: boolean; up: boolean; down: boolean; attack: Action | null }

export type State = 'idle' | 'walk' | 'crouch' | 'jump' | 'attack' | 'ult' | 'hitstun' | 'blockstun' | 'ko' | 'win';

export const overlap = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class Fighter {
  y = GROUND;
  vx = 0;
  vy = 0;
  hp: number;
  meter = 0;
  state: State = 'idle';
  t = 0; // frames spent in the current state
  move: Move | null = null;
  action: Action | null = null;
  hitsDone = 0;
  holdBack = false;
  low = false; // holding down: crouching or crouch-blocking
  stun = 0;
  flash = 0;
  private buffer: Action | null = null;
  private bufferT = 0;

  constructor(public def: FighterDef, public x: number, public facing: 1 | -1, public palette: Palette = def.palette) {
    this.hp = def.maxHp;
  }

  get grounded() { return this.y >= GROUND; }
  get free() { return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch'; }
  get canBlock() {
    return this.grounded && this.holdBack && (this.free || this.state === 'blockstun');
  }

  private setState(s: State) {
    if (this.state !== s) { this.state = s; this.t = 0; }
  }

  hurtbox(): Box | null {
    if (this.state === 'ko') return null;
    const u = this.def.ult;
    if (this.state === 'ult' && u.pose === 'teleport' && this.t < u.startup) return null; // vanished
    const crouch = this.low && (this.free || this.state === 'blockstun');
    const h = crouch ? 28 : this.grounded ? 46 : 40;
    return { x: this.x - 7, y: this.y - h, w: 14, h };
  }

  activeHitbox(): Box | null {
    const m = this.move;
    if (!m || (this.state !== 'attack' && this.state !== 'ult')) return null;
    if (this.t < m.startup || this.t >= m.startup + m.active) return null;
    const hits = this.state === 'ult' ? (m as UltDef).hits : 1;
    // multi-hit: the next hit unlocks once enough active frames have passed
    if (this.hitsDone >= hits || this.t - m.startup < this.hitsDone * Math.floor(m.active / hits)) return null;
    const w = m.box.w * this.def.reach;
    return { x: this.facing === 1 ? this.x + m.box.x : this.x - m.box.x - w, y: this.y + m.box.y, w, h: m.box.h };
  }

  private startAction(a: Action) {
    this.buffer = null;
    this.action = a;
    this.hitsDone = 0;
    if (a === 'ult') {
      this.meter = 0;
      this.move = this.def.ult;
      this.vx = 0;
      this.state = 'ult';
    } else {
      const m = MOVES[a];
      const s = this.def.speed;
      this.move = { ...m, startup: Math.max(2, Math.round(m.startup * s)), recovery: Math.round(m.recovery * s) };
      if (this.grounded) this.vx = 0;
      this.state = 'attack';
      sfx.whoosh();
    }
    this.t = 0;
  }

  takeHit(attacker: Fighter, m: Move, damage: number, blocked: boolean) {
    this.flash = 6;
    this.hp = Math.max(0, this.hp - damage);
    this.move = null;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.t = 0;
      this.vx = 2.5 * attacker.facing;
      this.vy = -4;
      return;
    }
    this.state = blocked ? 'blockstun' : 'hitstun';
    this.t = 0;
    this.stun = blocked ? m.blockstun : m.hitstun;
    this.vx = m.push * (blocked ? 0.6 : 1) * attacker.facing;
    if (!blocked && !this.grounded) this.vy = -3; // juggle pop
  }

  update(it: Intent, opp: Fighter) {
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.free && this.grounded) this.facing = opp.x >= this.x ? 1 : -1;
    const back = this.facing === 1 ? it.left : it.right;
    const fwd = this.facing === 1 ? it.right : it.left;
    this.holdBack = back;
    this.low = it.down && this.grounded;

    // input buffer: a press during recovery still comes out on the first free frame
    if (it.attack) { this.buffer = it.attack; this.bufferT = 8; }
    else if (--this.bufferT <= 0) this.buffer = null;

    switch (this.state) {
      case 'hitstun':
      case 'blockstun':
        if (--this.stun <= 0 && this.grounded) this.setState('idle');
        break;
      case 'attack':
      case 'ult': {
        const m = this.move!;
        if (this.state === 'ult' && this.t >= m.startup && this.t < m.startup + m.active) {
          const u = m as UltDef;
          if (this.t === m.startup && u.pose === 'teleport') { // reappear just behind the opponent
            const dir = opp.x >= this.x ? 1 : -1;
            this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, opp.x + dir * 22));
            this.facing = this.x <= opp.x ? 1 : -1;
          }
          this.vx = u.vx * this.facing; // sustained during active frames (dashes, barrages)
          if (this.t === m.startup && u.vy) this.vy = u.vy;
        }
        if (this.t >= m.startup + m.active + m.recovery && this.grounded) this.setState('idle');
        break;
      }
      case 'ko':
      case 'win':
        break;
      default: {
        const b = this.buffer;
        if (!this.grounded) {
          if (b && b !== 'ult' && this.state === 'jump') this.startAction(b); // air attack keeps momentum
          break;
        }
        if (b === 'ult' && this.meter >= 100) { this.startAction('ult'); break; }
        if (b && b !== 'ult') { this.startAction(b); break; }
        if (it.up) {
          this.vy = -this.def.jump;
          this.vx = (fwd ? 1.6 : back ? -1.6 : 0) * this.facing;
          this.setState('jump');
          sfx.jump();
        } else if (it.down) {
          this.vx = 0;
          this.setState('crouch');
        } else if (fwd || back) {
          this.vx = (fwd ? this.def.walk : -this.def.walk * 0.8) * this.facing;
          this.setState('walk');
        } else {
          this.vx = 0;
          this.setState('idle');
        }
      }
    }
    this.physics();
  }

  /** Called by the match during KO pauses / intros: no input, just gravity. */
  idleUpdate() {
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.free || this.state === 'hitstun' || this.state === 'blockstun' || this.state === 'attack' || this.state === 'ult') {
      if (this.grounded && this.state !== 'idle') { this.state = 'idle'; this.t = 0; this.vx = 0; }
    }
    this.physics();
  }

  win() { this.state = 'win'; this.t = 0; this.vx = 0; }

  private physics() {
    if (!this.grounded || this.vy < 0) this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    if (this.y >= GROUND) {
      this.y = GROUND;
      if (this.vy > 0) {
        this.vy = 0;
        if (this.state === 'jump' || this.state === 'attack') { this.state = 'idle'; this.t = 0; this.vx = 0; }
        if (this.state === 'ult') this.vx = 0;
      }
    }
    if (this.grounded && this.state !== 'walk') this.vx *= 0.8; // friction for knockback slides
    this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));
  }
}
