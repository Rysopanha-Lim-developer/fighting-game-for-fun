import { sfx } from './audio';
import { GROUND, W } from './const';
import { Fighter, type FighterDef } from './fighter';
import { game, type Scene } from './game';
import { rect, text } from './gfx';
import { menuBack, menuLeft, menuOk, menuRight } from './input';
import { MatchScene } from './match';
import { drawFighter } from './render';
import { ROSTER } from './roster';
import { STAGES, chinatown } from './stage';

const ULT_DESC: Record<FighterDef['ult']['pose'], string> = {
  uppercut: 'RISING FLAME UPPERCUT',
  barrage: 'SIX-HIT KICK FLURRY',
  slam: 'WIDE GROUND SHOCKWAVE',
  dash: 'LIGHTNING DASH SLASH',
};

export const VERSUS_KEYS = [
  'P1: WASD MOVE   R/T PUNCH   F/G KICK   H ULTIMATE',
  "P2: ARROWS MOVE   O/P PUNCH   L/; KICK   ' ULTIMATE",
];

export function backdrop(ctx: CanvasRenderingContext2D) {
  chinatown.draw(ctx, game.frame);
  ctx.globalAlpha = 0.8;
  rect(ctx, 0, 0, W, 224, '#05030a');
  ctx.globalAlpha = 1;
}

/** Draw a fighter at 2x, feet at (cx, footY). */
export function drawBig(ctx: CanvasRenderingContext2D, f: Fighter, cx: number, footY: number) {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(2, 2);
  ctx.translate(-f.x, -GROUND);
  drawFighter(ctx, f);
  ctx.restore();
}

export class CharSelectScene implements Scene {
  private sel = 0;
  private fighters = ROSTER.map((d) => new Fighter(d, 0, 1));

  private p1Pick: FighterDef | null = null; // versus: P1 picks first, then P2

  constructor(private toMenu: () => void, private mode: 'cpu' | 'training' | 'versus' = 'cpu') {}

  update() {
    this.fighters.forEach((f) => f.t++);
    if (menuLeft()) { this.sel = (this.sel + ROSTER.length - 1) % ROSTER.length; sfx.move(); }
    if (menuRight()) { this.sel = (this.sel + 1) % ROSTER.length; sfx.move(); }
    if (menuBack()) {
      sfx.back();
      if (this.p1Pick) this.p1Pick = null;
      else this.toMenu();
    }
    if (menuOk()) {
      sfx.select();
      const me = ROSTER[this.sel];
      if (this.mode === 'versus') {
        if (!this.p1Pick) this.p1Pick = me;
        else game.go(new StageSelectScene(this.p1Pick, me, this.toMenu, true));
        return;
      }
      const others = ROSTER.filter((d) => d !== me);
      const cpu = others[Math.floor(Math.random() * others.length)];
      if (this.mode === 'training') game.go(new MatchScene({ p1: me, p2: cpu, stage: chinatown, training: true, onExit: this.toMenu }));
      else game.go(new StageSelectScene(me, cpu, this.toMenu));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    backdrop(ctx);
    const title = this.mode === 'training' ? 'TRAINING: CHOOSE FIGHTER'
      : this.mode === 'versus' ? (this.p1Pick ? 'PLAYER 2: CHOOSE FIGHTER' : 'PLAYER 1: CHOOSE FIGHTER')
      : 'CHOOSE YOUR FIGHTER';
    text(ctx, title, W / 2, 8, { size: 2, color: '#ffd040', align: 'center' });
    this.fighters.forEach((f, i) => {
      const x = 12 + i * 92;
      const sel = i === this.sel;
      rect(ctx, x - 1, 25, 86, 110, sel ? '#ffd040' : '#3a2030');
      rect(ctx, x, 26, 84, 108, sel ? '#3a1822' : '#1a0e16');
      drawBig(ctx, f, x + 42, 128);
      if (!sel) { ctx.globalAlpha = 0.45; rect(ctx, x, 26, 84, 108, '#000'); ctx.globalAlpha = 1; }
      text(ctx, f.def.name, x + 42, 138, { color: sel ? '#ffd040' : '#a89098', align: 'center' });
      if (this.p1Pick === f.def) {
        rect(ctx, x + 2, 28, 16, 9, '#c02030');
        text(ctx, 'P1', x + 10, 30, { color: '#fff', align: 'center' });
      }
    });

    const d = ROSTER[this.sel];
    rect(ctx, 12, 147, W - 24, 66, 'rgba(20,10,20,0.85)');
    text(ctx, `${d.name}  "${d.title}"`, 20, 151, { size: 2, color: '#ffd040' });
    text(ctx, d.style, 20, 166, { color: '#c8a0b0' });
    const stat = (label: string, v: number, lo: number, hi: number, y: number) => {
      const n = Math.round(1 + ((v - lo) / (hi - lo)) * 4);
      text(ctx, label, 20, y, { color: '#e8d8e0' });
      for (let i = 0; i < 5; i++) rect(ctx, 46 + i * 12, y, 10, 5, i < n ? '#f0c040' : '#3a2a30');
    };
    stat('POWER', d.dmg, 0.8, 1.3, 177);
    stat('SPEED', d.walk, 1.0, 1.8, 186);
    stat('REACH', d.reach, 0.9, 1.35, 195);
    stat('HEALTH', d.maxHp, 850, 1200, 204);
    text(ctx, 'ULTIMATE', 200, 177, { color: '#80c8f0' });
    text(ctx, d.ult.name, 200, 186, { size: 2, color: '#ff8040' });
    text(ctx, ULT_DESC[d.ult.pose], 200, 201, { color: '#e8d8e0' });
    text(ctx, 'A/D: CHOOSE  ENTER: SELECT  ESC: BACK', W / 2, 218 - 1, { color: '#806878', align: 'center', shadow: null });
  }
}

export class StageSelectScene implements Scene {
  private sel = 0;
  private denied = 0;

  constructor(private p1: FighterDef, private cpu: FighterDef, private toMenu: () => void, private versus = false) {}

  update() {
    if (this.denied > 0) this.denied--;
    if (menuLeft()) { this.sel = (this.sel + STAGES.length - 1) % STAGES.length; sfx.move(); }
    if (menuRight()) { this.sel = (this.sel + 1) % STAGES.length; sfx.move(); }
    if (menuBack()) { sfx.back(); game.go(new CharSelectScene(this.toMenu, this.versus ? 'versus' : 'cpu')); }
    if (menuOk()) {
      const stage = STAGES[this.sel];
      if (stage.locked) { sfx.back(); this.denied = 60; return; }
      sfx.select();
      game.go(new MatchScene({ p1: this.p1, p2: this.cpu, stage, versus: this.versus, onExit: this.toMenu }));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    backdrop(ctx);
    text(ctx, 'CHOOSE A STAGE', W / 2, 10, { size: 2, color: '#ffd040', align: 'center' });
    const vs = this.versus ? `P1 ${this.p1.name}   VS   P2 ${this.cpu.name}` : `${this.p1.name}   VS   CPU ${this.cpu.name}`;
    text(ctx, vs, W / 2, 32, { color: '#f3e6b0', align: 'center' });
    STAGES.forEach((s, i) => {
      const x = 12 + i * 124, y = 60, w = 112, h = 66;
      const sel = i === this.sel;
      rect(ctx, x - 2, y - 2, w + 4, h + 4, sel ? '#ffd040' : '#3a2030');
      s.thumb(ctx, x, y, w, h);
      if (s.locked) {
        ctx.globalAlpha = 0.55;
        rect(ctx, x, y, w, h, '#000');
        ctx.globalAlpha = 1;
        // padlock
        rect(ctx, x + w / 2 - 4, y + 18, 8, 2, '#c8c8d0');
        rect(ctx, x + w / 2 - 4, y + 18, 2, 7, '#c8c8d0');
        rect(ctx, x + w / 2 + 2, y + 18, 2, 7, '#c8c8d0');
        rect(ctx, x + w / 2 - 6, y + 24, 12, 10, '#d8a830');
        rect(ctx, x + w / 2 - 1, y + 27, 2, 4, '#5a3a00');
        text(ctx, 'COMING SOON', x + w / 2, y + 42, { color: '#f3e6b0', align: 'center' });
      }
      text(ctx, s.name, x + w / 2, y + h + 8, { color: sel ? '#ffd040' : '#a89098', align: 'center' });
    });
    if (this.denied > 0) text(ctx, 'THIS STAGE UNLOCKS IN A FUTURE UPDATE', W / 2, 148, { color: '#ff6050', align: 'center' });
    if (this.versus) VERSUS_KEYS.forEach((line, i) => text(ctx, line, W / 2, 162 + i * 11, { color: i ? '#80c8f0' : '#ff8070', align: 'center' }));
    else text(ctx, `DIFFICULTY: ${game.difficulty.toUpperCase()}`, W / 2, 178, { color: '#80c8f0', align: 'center' });
    text(ctx, 'A/D: CHOOSE  ENTER: FIGHT!  ESC: BACK', W / 2, 208, { color: '#806878', align: 'center' });
  }
}
