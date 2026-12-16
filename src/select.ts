import { sfx } from './audio';
import { GROUND, W } from './const';
import { Fighter, type FighterDef } from './fighter';
import { game, type Scene } from './game';
import { rect, text } from './gfx';
import { hint, menuBack, menuNext, menuOk, menuPrev, mouseMenu, type Rect } from './input';
import { MatchScene } from './match';
import { drawFighter } from './render';
import { ROSTER } from './roster';
import { STAGES, chinatown } from './stage';

const ULT_DESC: Record<FighterDef['ult']['pose'], string> = {
  uppercut: 'RISING FLAME UPPERCUT',
  barrage: 'SIX-HIT KICK FLURRY',
  slam: 'WIDE GROUND SHOCKWAVE',
  dash: 'LIGHTNING DASH SLASH',
  grab: 'UNBLOCKABLE BODY SLAM',
  teleport: 'VANISH, STRIKE FROM BEHIND',
  beam: 'FULL-SCREEN PALM BEAM',
  spin: 'SPINNING FLAME WHIRLWIND',
};

/** Where drawRosterRow puts each card, for mouse picking. */
export const rosterRects = (y: number): Rect[] => ROSTER.map((_, i) => [7 + i * 46, y - 1, 46, 62]);

/** One row of small fighter cards; `tag` puts a badge (e.g. P1, FOE) on a card. */
export function drawRosterRow(
  ctx: CanvasRenderingContext2D, fighters: Fighter[], sel: number, y: number,
  selColor = '#ffd040', tag?: (d: FighterDef) => [string, string] | null,
) {
  fighters.forEach((f, i) => {
    const x = 8 + i * 46;
    const on = i === sel;
    rect(ctx, x - 1, y - 1, 46, 62, on ? selColor : '#3a2030');
    rect(ctx, x, y, 44, 60, on ? '#3a1822' : '#1a0e16');
    drawBig(ctx, f, x + 22, y + 50, 1);
    if (!on) { ctx.globalAlpha = 0.45; rect(ctx, x, y, 44, 60, '#000'); ctx.globalAlpha = 1; }
    text(ctx, f.def.name.split(' ')[0], x + 22, y + 53, { color: on ? '#ffd040' : '#a89098', align: 'center' });
    const t = tag?.(f.def);
    if (t) { rect(ctx, x + 1, y + 1, 4 * t[0].length + 3, 8, t[1]); text(ctx, t[0], x + 3, y + 2, { color: '#fff', shadow: null }); }
  });
}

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

/** Draw a fighter scaled (2x by default), feet at (cx, footY). */
export function drawBig(ctx: CanvasRenderingContext2D, f: Fighter, cx: number, footY: number, scale = 2) {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(scale, scale);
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
    const m = mouseMenu(rosterRects(26), this.sel);
    this.sel = m.sel;
    if (menuPrev()) { this.sel = (this.sel + ROSTER.length - 1) % ROSTER.length; sfx.move(); }
    if (menuNext()) { this.sel = (this.sel + 1) % ROSTER.length; sfx.move(); }
    if (menuBack()) {
      sfx.back();
      if (this.p1Pick) this.p1Pick = null;
      else this.toMenu();
    }
    if (menuOk() || m.ok) {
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
    drawRosterRow(ctx, this.fighters, this.sel, 26, '#ffd040', (d) => (this.p1Pick === d ? ['P1', '#c02030'] : null));

    // big preview of the highlighted fighter + their info
    const d = ROSTER[this.sel];
    rect(ctx, 8, 94, W - 16, 118, 'rgba(20,10,20,0.85)');
    drawBig(ctx, this.fighters[this.sel], 52, 206);
    text(ctx, d.name, 100, 99, { size: 2, color: '#ffd040' });
    text(ctx, `"${d.title}"  ${d.style}`, 100, 114, { color: '#c8a0b0' });
    const stat = (label: string, v: number, lo: number, hi: number, y: number) => {
      const n = Math.max(1, Math.min(5, Math.round(1 + ((v - lo) / (hi - lo)) * 4)));
      text(ctx, label, 100, y, { color: '#e8d8e0' });
      for (let i = 0; i < 5; i++) rect(ctx, 128 + i * 12, y, 10, 5, i < n ? '#f0c040' : '#3a2a30');
    };
    stat('POWER', d.dmg, 0.85, 1.35, 128);
    stat('SPEED', d.walk, 0.9, 2.0, 137);
    stat('REACH', d.reach, 0.95, 1.35, 146);
    stat('HEALTH', d.maxHp, 820, 1300, 155);
    text(ctx, 'ULTIMATE', 100, 170, { color: '#80c8f0' });
    text(ctx, d.ult.name, 100, 179, { size: 2, color: '#ff8040' });
    text(ctx, ULT_DESC[d.ult.pose], 100, 195, { color: '#e8d8e0' });
    text(ctx, hint('A/D: CHOOSE  ENTER: SELECT  ESC: BACK', 'CLICK: SELECT  SCROLL: CHOOSE  RIGHT-CLICK: BACK'), W / 2, 218 - 1, { color: '#806878', align: 'center', shadow: null });
  }
}

export class StageSelectScene implements Scene {
  private sel = 0;

  constructor(private p1: FighterDef, private cpu: FighterDef, private toMenu: () => void, private versus = false) {}

  update() {
    const m = mouseMenu(STAGES.map((_, i): Rect => [10 + i * 124, 58, 116, 80]), this.sel);
    this.sel = m.sel;
    if (menuPrev()) { this.sel = (this.sel + STAGES.length - 1) % STAGES.length; sfx.move(); }
    if (menuNext()) { this.sel = (this.sel + 1) % STAGES.length; sfx.move(); }
    if (menuBack()) { sfx.back(); game.go(new CharSelectScene(this.toMenu, this.versus ? 'versus' : 'cpu')); }
    if (menuOk() || m.ok) {
      const stage = STAGES[this.sel];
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
      text(ctx, s.name, x + w / 2, y + h + 8, { color: sel ? '#ffd040' : '#a89098', align: 'center' });
    });
    if (this.versus) VERSUS_KEYS.forEach((line, i) => text(ctx, line, W / 2, 162 + i * 11, { color: i ? '#80c8f0' : '#ff8070', align: 'center' }));
    else text(ctx, `DIFFICULTY: ${game.difficulty.toUpperCase()}`, W / 2, 178, { color: '#80c8f0', align: 'center' });
    text(ctx, hint('A/D: CHOOSE  ENTER: FIGHT!  ESC: BACK', 'CLICK: FIGHT!  RIGHT-CLICK: BACK'), W / 2, 208, { color: '#806878', align: 'center' });
  }
}
