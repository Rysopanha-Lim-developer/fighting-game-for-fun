import { AI } from './ai';
import { sfx } from './audio';
import { resolveHit } from './combat';
import { GROUND, H, STAGE_LEFT, STAGE_RIGHT, W } from './const';
import { Fighter, overlap, type FighterDef, type Intent, type UltDef } from './fighter';
import { game, type Scene } from './game';
import { rect, text } from './gfx';
import { hint, input, KEYS, mouse, mouseIntent, mouseMenu, type KeyMap, type Rect } from './input';
import { recordMatch, saveProfile } from './profile';
import { drawFighter } from './render';
import type { Stage } from './stage';
import { Tutorial, type HitEvent } from './tutorial';

const ROUND_FRAMES = 99 * 60;

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string }

export interface MatchOpts {
  p1: FighterDef;
  p2: FighterDef;
  stage: Stage;
  tutorial?: boolean;
  training?: boolean; // idle dummy, endless HP, ultimate always ready
  versus?: boolean; // 2 human players
  online?: boolean; // inputs come from NetMatchScene via netIntents; no pause, no local menus
  names?: [string, string];
  onExit: () => void;
}

const IDLE_INTENT: Intent = { left: false, right: false, up: false, down: false, attack: null };

/** Keyboard intent; pass `me` to also let the mouse drive that fighter (keys and mouse combine). */
export function readIntent(k: KeyMap, me?: Fighter): Intent {
  const held = (codes: string[]) => input.down(...codes);
  const tap = (codes: string[]) => input.pressed(...codes);
  const m = me ? mouseIntent(me) : IDLE_INTENT;
  return {
    left: held(k.left) || m.left, right: held(k.right) || m.right, up: held(k.up) || m.up, down: held(k.down) || m.down,
    attack: tap(k.lp) ? 'lp' : tap(k.hp) ? 'hp' : tap(k.lk) ? 'lk' : tap(k.hk) ? 'hk' : tap(k.ult) ? 'ult' : m.attack,
  };
}

/** The round clock doubles as a pause button for mouse players. */
const CLOCK: Rect = [W / 2 - 15, 6, 30, 18];
const PAUSE_ITEMS: Rect[] = [0, 1].map((i) => [W / 2 - 70, 107 + i * 16, 140, 15]);

export class MatchScene implements Scene {
  p1!: Fighter;
  p2!: Fighter;
  private ai!: AI;
  private tut: Tutorial | null;
  private events: HitEvent[] = [];
  private shownHp = [0, 0]; // trailing red "damage" bar
  wins = [0, 0];
  round = 1;
  private timer = ROUND_FRAMES;
  private phase: 'intro' | 'fight' | 'ko' | 'over' = 'intro';
  private phaseT = 0;
  private koText = 'K.O.';
  private roundWinner = -1;
  private hitstop = 0;
  private freeze = 0;
  private freezeBy: Fighter | null = null;
  private shake = 0;
  private particles: Particle[] = [];
  private paused = false;
  private pauseSel = 0;

  /** Tutorial and training: nobody can lose, no timer, no records. */
  private get practice() { return !!this.tut || !!this.opts.training; }
  /** A real match against the CPU: the only kind that counts toward the profile record. */
  private get vsCpu() { return !this.practice && !this.opts.versus; }
  netIntents: [Intent, Intent] = [IDLE_INTENT, IDLE_INTENT];
  get over() { return this.phase === 'over'; }

  /** Fingerprint of the gameplay state; both devices must produce the same string every frame. */
  checksum() {
    const f = (p: Fighter) => [p.x, p.y, p.vx, p.vy, p.hp, p.meter, p.state, p.t].join(':');
    return `${f(this.p1)}|${f(this.p2)}|${this.wins}|${this.timer}|${this.phase}`;
  }

  constructor(private opts: MatchOpts) {
    this.tut = opts.tutorial ? new Tutorial() : null;
    this.resetRound();
  }

  private resetRound() {
    const { p1, p2 } = this.opts;
    this.p1 = new Fighter(p1, 120, 1);
    this.p2 = new Fighter(p2, W - 120, -1, p1.id === p2.id ? p2.altPalette : p2.palette);
    this.ai = new AI(this.p2, this.p1, game.difficulty);
    this.shownHp = [this.p1.hp, this.p2.hp];
    this.timer = ROUND_FRAMES;
    this.phase = 'intro';
    this.phaseT = 0;
    this.particles = [];
    sfx.round();
  }

  private exit() {
    if (this.tut && game.profile) {
      game.profile.tutorialDone = true; // finishing or skipping both count: no nagging next launch
      saveProfile(game.profile);
    }
    this.opts.onExit();
  }

  update() {
    if (this.paused) return this.updatePause();
    if (!this.opts.online && (this.phase === 'fight' || this.phase === 'intro') && (input.pressed('Escape') || mouse.click(...CLOCK))) {
      this.paused = true;
      this.pauseSel = 0;
      return;
    }
    this.phaseT++;
    this.updateParticles();
    if (this.shake > 0) this.shake--;
    this.shownHp = this.shownHp.map((s, i) => Math.max([this.p1, this.p2][i].hp, s - 4));

    switch (this.phase) {
      case 'intro':
        this.p1.idleUpdate();
        this.p2.idleUpdate();
        if (this.phaseT === 60) sfx.fight();
        if (this.phaseT >= 100) { this.phase = 'fight'; this.phaseT = 0; }
        break;
      case 'fight':
        if (this.tut?.done) {
          if (input.pressed('Enter', 'Space') || mouse.pressed(0)) { sfx.select(); this.exit(); }
          break;
        }
        this.updateFight();
        break;
      case 'ko':
        this.p1.idleUpdate();
        this.p2.idleUpdate();
        if (this.phaseT === 70 && this.roundWinner >= 0) {
          const w = [this.p1, this.p2][this.roundWinner];
          if (w.state !== 'ko') w.win();
        }
        if (this.phaseT >= 170) this.endRound();
        break;
      case 'over':
        if (this.opts.online) break; // NetMatchScene handles rematch/leave with the other device
        { // the mouse waits a moment, so clicks mashed at the K.O. don't skip the results
          const click = this.phaseT > 40;
          if (input.pressed('Enter', 'Space') || (click && mouse.pressed(0))) { sfx.select(); game.go(new MatchScene(this.opts)); }
          if (input.pressed('Escape') || (click && mouse.pressed(2))) { sfx.back(); this.exit(); }
        }
        break;
    }
  }

  private updateFight() {
    if (this.freeze > 0) { this.freeze--; return; } // ultimate cinematic pause
    if (this.hitstop > 0) { this.hitstop--; return; } // brief impact freeze sells each hit

    const { p1, p2 } = this;
    this.events = [];
    const vs = this.opts.versus;
    const [i1, i2] = this.opts.online ? this.netIntents : [
      readIntent(vs ? KEYS.p1 : KEYS.solo, p1), // the mouse drives P1
      vs ? readIntent(KEYS.p2) : this.tut ? this.tut.dummyIntent(p1, p2) : this.opts.training ? IDLE_INTENT : this.ai.intent(),
    ];
    p1.update(i1, p2);
    p2.update(i2, p1);
    for (const p of [p1, p2]) {
      if (p.state === 'ult' && p.t === 0) {
        this.freeze = 45;
        this.freezeBy = p;
        sfx.ult();
      }
    }
    this.separate();

    // resolve both hits before applying either, so simultaneous hits trade fairly
    const hits = [this.probe(p1, p2), this.probe(p2, p1)];
    hits.forEach((h) => h?.());
    for (const p of [p1, p2]) if (p.state === 'ult') this.ultFx(p);

    if (this.practice) {
      for (const p of [p1, p2]) if (p.hp < 400) p.hp = p.def.maxHp;
      if (this.opts.training && p1.state !== 'ult') p1.meter = 100;
      this.tut?.update(p1, p2, this.events);
      return;
    }

    if (--this.timer <= 0 || p1.hp <= 0 || p2.hp <= 0) {
      const timeUp = this.timer <= 0 && p1.hp > 0 && p2.hp > 0;
      this.koText = timeUp ? 'TIME' : 'K.O.';
      this.roundWinner = p1.hp === p2.hp ? -1 : p1.hp > p2.hp ? 0 : 1;
      this.phase = 'ko';
      this.phaseT = 0;
      sfx.ko();
    }
  }

  private probe(a: Fighter, b: Fighter): (() => void) | null {
    const hb = a.activeHitbox();
    const hurt = b.hurtbox();
    if (!hb || !hurt || !overlap(hb, hurt)) return null;
    const m = a.move!;
    const action = a.action!;
    const isUlt = a.state === 'ult';
    const hits = isUlt ? (m as UltDef).hits : 1;
    const blocked = b.canBlock && !(isUlt && (m as UltDef).unblockable);
    const cpuScale = a === this.p2 && this.vsCpu ? this.ai.dmg : 1;
    const base = Math.round((m.damage / hits) * a.def.dmg * cpuScale);
    return () => {
      a.hitsDone++;
      const r = resolveHit(m, base, blocked, isUlt);
      b.takeHit(a, m, this.practice ? Math.min(r.damage, b.hp - 1) : r.damage, blocked); // practice: never KO
      a.meter = Math.min(100, a.meter + r.meterGain);
      this.events.push({ byPlayer: a === this.p1, action, blocked });
      this.hitstop = isUlt ? (hits > 1 ? 4 : 10) : m.heavy ? 8 : 5;
      if (m.heavy || isUlt) this.shake = 8;
      blocked ? sfx.block() : sfx.hit(m.heavy || isUlt);
      // pushback against the wall goes to the attacker instead
      if (b.x <= STAGE_LEFT + 1 || b.x >= STAGE_RIGHT - 1) a.vx = -m.push * 0.6 * a.facing;
      const cx = (Math.max(hb.x, hurt.x) + Math.min(hb.x + hb.w, hurt.x + hurt.w)) / 2;
      const cy = (Math.max(hb.y, hurt.y) + Math.min(hb.y + hb.h, hurt.y + hurt.h)) / 2;
      this.burst(cx, cy, blocked ? ['#a0d8ff', '#ffffff'] : ['#fff6a0', '#ffffff', '#ff9a30'], blocked ? 6 : 12);
    };
  }

  /** Keep bodies from overlapping (unless one is jumping over the other). */
  private separate() {
    const { p1, p2 } = this;
    const dx = p2.x - p1.x;
    const push = 18 - Math.abs(dx);
    if (push <= 0 || Math.abs(p1.y - p2.y) > 36) return;
    const s = dx === 0 ? (p1.facing === 1 ? 1 : -1) : Math.sign(dx);
    p1.x -= (s * push) / 2;
    p2.x += (s * push) / 2;
    const clamp = (x: number) => Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, x));
    p1.x = clamp(p1.x);
    p2.x = clamp(p2.x);
    if (Math.abs(p2.x - p1.x) < 18) {
      if (p1.x === STAGE_LEFT || p1.x === STAGE_RIGHT) p2.x = p1.x + s * 18;
      else p1.x = p2.x - s * 18;
    }
  }

  private endRound() {
    if (this.roundWinner >= 0) this.wins[this.roundWinner]++;
    if (this.wins[0] >= 2 || this.wins[1] >= 2) {
      this.phase = 'over';
      this.phaseT = 0;
      const won = this.wins[0] >= 2;
      won || this.opts.versus ? sfx.win() : sfx.lose();
      if (game.profile && this.vsCpu) {
        recordMatch(game.profile, {
          at: new Date().toISOString(), fighter: this.opts.p1.id, opponent: this.opts.p2.id,
          difficulty: game.difficulty, won, score: `${this.wins[0]}-${this.wins[1]}`,
        });
      }
      return;
    }
    if (this.roundWinner >= 0) this.round++; // a draw replays the same round number
    this.resetRound();
  }

  private updatePause() {
    if (input.pressed('ArrowUp', 'KeyW', 'ArrowDown', 'KeyS') || mouse.wheel()) { this.pauseSel ^= 1; sfx.move(); }
    if (input.pressed('Escape') || mouse.pressed(2) || mouse.click(...CLOCK)) { this.paused = false; sfx.back(); return; }
    const m = mouseMenu(PAUSE_ITEMS, this.pauseSel);
    this.pauseSel = m.sel;
    if (input.pressed('Enter', 'Space', 'KeyU') || m.ok) {
      sfx.select();
      if (this.pauseSel === 0) this.paused = false;
      else this.exit();
    }
  }

  private burst(x: number, y: number, colors: string[], n: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 0.8 + Math.random() * 2.2;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 10 + Math.random() * 10, color: colors[i % colors.length] });
    }
  }

  /** Signature particle effect for each ultimate. */
  private ultFx(f: Fighter) {
    const u = f.def.ult;
    const active = f.t >= u.startup && f.t < u.startup + u.active;
    const r = Math.random;
    const add = (x: number, y: number, vx: number, vy: number, color: string) =>
      this.particles.push({ x, y, vx, vy, life: 10 + r() * 12, color });
    switch (u.pose) {
      case 'uppercut':
        for (let i = 0; i < 2; i++) add(f.x + f.facing * 8 + (r() - 0.5) * 8, f.y - 50 + r() * 30, (r() - 0.5) * 0.6, -0.5 - r(), ['#ffd040', '#ff7a20', '#e83020'][(r() * 3) | 0]);
        break;
      case 'barrage':
        if (active) add(f.x + f.facing * (14 + r() * 10), f.y - 20 - r() * 22, f.facing * r(), (r() - 0.5) * 2, ['#40f0a0', '#ffffff', '#f0d060'][(r() * 3) | 0]);
        break;
      case 'slam':
        if (f.t === u.startup) {
          this.shake = 14;
          for (let i = 0; i < 40; i++) {
            const dx = (r() - 0.3) * 70 * f.facing;
            add(f.x + dx, GROUND - r() * 4, f.facing * r() * 1.5, -1 - r() * 3, ['#c8a070', '#8a6a48', '#f0e0b0'][(r() * 3) | 0]);
          }
        }
        break;
      case 'dash':
        if (active) for (let i = 0; i < 3; i++) add(f.x - f.facing * r() * 10, f.y - 10 - r() * 30, -f.facing * 0.3, 0, ['#ff2040', '#a01830', '#ffffff'][(r() * 3) | 0]);
        break;
      case 'grab':
        if (f.t === u.startup + u.active + 12) { // the slam lands
          this.shake = 12;
          for (let i = 0; i < 24; i++) add(f.x + f.facing * 14 + (r() - 0.5) * 30, GROUND - r() * 3, (r() - 0.5) * 2, -1 - r() * 2.5, ['#c8a070', '#ffffff'][(r() * 2) | 0]);
        }
        break;
      case 'teleport':
        if (f.t === 1 || f.t === u.startup) // smoke where she vanishes and where she reappears
          for (let i = 0; i < 18; i++) add(f.x + (r() - 0.5) * 20, f.y - r() * 44, (r() - 0.5) * 1.2, -r(), ['#30f0e0', '#5a6478', '#ffffff'][(r() * 3) | 0]);
        break;
      case 'beam':
        if (f.t < u.startup) add(f.x + f.facing * 4 + (r() - 0.5) * 24, f.y - 40 + (r() - 0.5) * 24, 0, 0, '#ffd040');
        break;
      case 'spin':
        if (active) for (let i = 0; i < 3; i++) {
          const a = r() * 6.28;
          add(f.x + Math.cos(a) * 18, f.y - 22 + Math.sin(a) * 20, Math.cos(a) * 0.6, -0.8, ['#ff6a10', '#ffd040', '#c81e1e'][(r() * 3) | 0]);
        }
        break;
    }
  }

  private updateParticles() {
    for (const p of this.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.life--; }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // ---------- drawing ----------

  draw(ctx: CanvasRenderingContext2D) {
    const sx = this.shake > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
    const sy = this.shake > 0 ? Math.round((Math.random() - 0.5) * 3) : 0;
    ctx.save();
    ctx.translate(sx, sy);
    this.opts.stage.draw(ctx, game.frame);
    if (this.freeze > 0) {
      ctx.globalAlpha = 0.65;
      rect(ctx, -4, -4, W + 8, H + 8, '#000');
      ctx.globalAlpha = 1;
    }
    // the attacker is drawn last so it is in front
    const order = this.p1.state === 'attack' || this.p1.state === 'ult' ? [this.p2, this.p1] : [this.p1, this.p2];
    order.forEach((f) => drawFighter(ctx, f));
    for (const p of this.particles) rect(ctx, p.x, p.y, 2, 2, p.color);
    ctx.restore();

    this.drawHud(ctx);
    if (this.tut) this.drawTutorial(ctx);
    else if (this.opts.training) this.drawTraining(ctx);
    else this.drawBanners(ctx);
    if (this.paused) this.drawPause(ctx);
  }

  private drawHud(ctx: CanvasRenderingContext2D) {
    const bar = (x: number, f: Fighter, shown: number, flip: boolean) => {
      const w = 150;
      rect(ctx, x - 1, 9, w + 2, 10, '#000');
      rect(ctx, x, 10, w, 8, '#3a1010');
      const fill = (v: number, col: string) => {
        const fw = Math.round((w * v) / f.def.maxHp);
        rect(ctx, flip ? x + w - fw : x, 10, fw, 8, col);
      };
      fill(shown, '#d02020');
      const low = f.hp < f.def.maxHp * 0.25 && game.frame % 30 < 15;
      fill(f.hp, low ? '#ff8040' : '#f0c040');
      rect(ctx, x, 10, w, 2, 'rgba(255,255,255,0.25)');
    };
    bar(14, this.p1, this.shownHp[0], true);
    bar(W - 164, this.p2, this.shownHp[1], false);
    const names = this.opts.names;
    const p1Label = names ? `${names[0]} (${this.p1.def.name})` : this.opts.versus ? `P1 ${this.p1.def.name}` : `${this.p1.def.name} (${game.profile?.username ?? 'P1'})`;
    text(ctx, p1Label, 14, 22, { color: '#f3e6b0' });
    const p2Label = names ? `${names[1]} (${this.p2.def.name})` : (this.opts.versus ? 'P2 ' : this.practice ? 'DUMMY ' : 'CPU ') + this.p2.def.name;
    text(ctx, p2Label, W - 14, 22, { color: '#f3e6b0', align: 'right' });

    if (!this.practice) {
      for (let i = 0; i < 2; i++) { // round win pips
        rect(ctx, 150 - i * 8, 22, 5, 5, '#000');
        if (this.wins[0] > i) rect(ctx, 151 - i * 8, 23, 3, 3, '#f0c040');
        rect(ctx, W - 155 + i * 8, 22, 5, 5, '#000');
        if (this.wins[1] > i) rect(ctx, W - 154 + i * 8, 23, 3, 3, '#f0c040');
      }
    }

    rect(ctx, W / 2 - 15, 6, 30, 18, '#000');
    rect(ctx, W / 2 - 14, 7, 28, 16, '#2a1018');
    const clock = this.practice ? '--' : String(Math.ceil(this.timer / 60)).padStart(2, '0');
    text(ctx, clock, W / 2, 9, { size: 2, color: '#f3e6b0', align: 'center' });

    const meter = (x: number, f: Fighter, flip: boolean) => {
      const w = 90;
      rect(ctx, x - 1, 211, w + 2, 7, '#000');
      rect(ctx, x, 212, w, 5, '#101830');
      const full = f.meter >= 100;
      const fw = Math.round((w * f.meter) / 100);
      rect(ctx, flip ? x + w - fw : x, 212, fw, 5, full ? (game.frame % 10 < 5 ? '#ffe060' : '#ff8030') : '#30b0f0');
      text(ctx, full ? 'ULT READY!' : 'ULT', flip ? x + w : x, 204, { color: full ? '#ffe060' : '#80c8f0', align: flip ? 'right' : 'left' });
    };
    meter(14, this.p1, false);
    meter(W - 104, this.p2, true);
    if (this.vsCpu) text(ctx, game.difficulty.toUpperCase(), W / 2, 212, { color: '#806878', align: 'center', shadow: null });
  }

  private ultBanner(ctx: CanvasRenderingContext2D) {
    if (this.freeze > 0 && this.freezeBy) {
      text(ctx, this.freezeBy.def.ult.name, W / 2, 60, { size: 3, color: '#ffd040', align: 'center', shadow: '#600' });
    }
  }

  private drawBanners(ctx: CanvasRenderingContext2D) {
    const big = (s: string, color: string, size = 4) => text(ctx, s, W / 2, 80, { size, color, align: 'center', shadow: '#300' });
    if (this.phase === 'intro') {
      if (this.phaseT < 60) big(`ROUND ${this.round}`, '#f3e6b0');
      else big('FIGHT!', '#ff5030', 5);
    }
    this.ultBanner(ctx);
    if (this.phase === 'ko') {
      big(this.koText, '#ff3020', 5);
      if (this.phaseT > 70) {
        const [a, b] = this.opts.names ? this.opts.names.map((n) => `${n} WINS`) : this.opts.versus ? ['P1 WINS', 'P2 WINS'] : ['YOU WIN', 'CPU WINS'];
        const msg = this.roundWinner < 0 ? 'DRAW' : `${this.roundWinner === 0 ? a : b} THE ROUND`;
        text(ctx, msg, W / 2, 112, { size: 2, color: '#f3e6b0', align: 'center' });
      }
    }
    if (this.phase === 'over') {
      ctx.globalAlpha = 0.6;
      rect(ctx, 0, 0, W, H, '#000');
      ctx.globalAlpha = 1;
      const won = this.wins[0] >= 2;
      if (this.opts.versus) {
        const who = this.opts.names?.[won ? 0 : 1] ?? (won ? 'P1' : 'P2');
        big(`${who} WINS!`, '#ffd040', who.length > 6 ? 3 : 5);
      }
      else big(won ? 'VICTORY' : 'DEFEAT', won ? '#ffd040' : '#ff3020', 5);
      text(ctx, `${this.wins[0]} - ${this.wins[1]}`, W / 2, 118, { size: 2, align: 'center' });
      const p = game.profile;
      if (p && this.vsCpu) text(ctx, `${p.username} RECORD: ${p.wins}W - ${p.losses}L`, W / 2, 138, { color: '#80c8f0', align: 'center' });
      if (this.phaseT % 60 < 40) text(ctx, hint('ENTER: REMATCH    ESC: MENU', 'CLICK: REMATCH   RIGHT-CLICK: MENU'), W / 2, 160, { size: 2, color: '#f3e6b0', align: 'center' });
    }
  }

  private drawTutorial(ctx: CanvasRenderingContext2D) {
    const t = this.tut!;
    if (this.phase === 'intro') {
      text(ctx, 'TUTORIAL', W / 2, 80, { size: 4, color: '#f3e6b0', align: 'center', shadow: '#300' });
      return;
    }
    this.ultBanner(ctx);
    rect(ctx, 40, 34, W - 80, 38, 'rgba(10,6,16,0.8)');
    rect(ctx, 40, 34, W - 80, 1, '#d8a830');
    rect(ctx, 40, 71, W - 80, 1, '#d8a830');
    if (t.done) {
      text(ctx, 'TUTORIAL COMPLETE!', W / 2, 40, { size: 2, color: '#ffd040', align: 'center' });
      if (game.frame % 60 < 40) text(ctx, hint('PRESS ENTER TO GO TO THE MENU', 'CLICK TO GO TO THE MENU'), W / 2, 58, { color: '#f3e6b0', align: 'center' });
      return;
    }
    const s = t.current;
    text(ctx, `STEP ${t.step + 1}/${t.total}`, 46, 38, { color: '#a89098' });
    text(ctx, s.title, W / 2, 40, { size: 2, color: t.flash > 0 ? '#ffffff' : '#ffd040', align: 'center' });
    text(ctx, hint(s.hint, s.mouse), W / 2, 55, { color: '#f3e6b0', align: 'center' });
    rect(ctx, W / 2 - 50, 64, 100, 4, '#2a1828');
    rect(ctx, W / 2 - 50, 64, Math.round((100 * t.progress) / s.need), 4, '#40d080');
    text(ctx, hint('ESC: SKIP', 'CLOCK: PAUSE / SKIP'), W - 46, 38, { color: '#806878', align: 'right' });
  }

  private drawTraining(ctx: CanvasRenderingContext2D) {
    if (this.phase === 'intro') {
      text(ctx, 'TRAINING', W / 2, 80, { size: 4, color: '#f3e6b0', align: 'center', shadow: '#300' });
      return;
    }
    this.ultBanner(ctx);
    text(ctx, hint('TRAINING: ENDLESS HP, ULTIMATE ALWAYS READY (L)', 'TRAINING: ENDLESS HP, ULTIMATE ALWAYS READY (MIDDLE-CLICK)'), W / 2, 34, { color: '#80c8f0', align: 'center' });
    text(ctx, hint('ESC: MENU', 'CLICK THE CLOCK: MENU'), W / 2, 44, { color: '#806878', align: 'center' });
  }

  private drawPause(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = 0.7;
    rect(ctx, 0, 0, W, H, '#000');
    ctx.globalAlpha = 1;
    text(ctx, 'PAUSED', W / 2, 70, { size: 4, color: '#f3e6b0', align: 'center' });
    ['RESUME', this.tut ? 'SKIP TUTORIAL' : 'QUIT TO MENU'].forEach((s, i) => {
      const sel = this.pauseSel === i;
      text(ctx, (sel ? '> ' : '  ') + s, W / 2, 110 + i * 16, { size: 2, color: sel ? '#ffd040' : '#a89098', align: 'center' });
    });
  }
}
