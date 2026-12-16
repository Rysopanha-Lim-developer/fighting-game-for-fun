import { sfx } from './audio';
import { DIFFICULTIES, H, W } from './const';
import { game, type Scene } from './game';
import { rect, text } from './gfx';
import { hint, input, menuBack, menuDown, menuLeft, menuOk, menuRight, menuUp, mouse, mouseMenu, type Rect } from './input';
import { MatchScene } from './match';
import { saveProfile } from './profile';
import { ROSTER } from './roster';
import { VersusMenuScene } from './online';
import { CharSelectScene, VERSUS_KEYS } from './select';
import { chinatown } from './stage';

export const toMenu = () => game.go(new MenuScene());

export const startTutorial = () =>
  game.go(new MatchScene({ p1: ROSTER[0], p2: ROSTER[0], stage: chinatown, tutorial: true, onExit: toMenu }));

function dim(ctx: CanvasRenderingContext2D, alpha: number) {
  chinatown.draw(ctx, game.frame);
  ctx.globalAlpha = alpha;
  rect(ctx, 0, 0, W, H, '#05030a');
  ctx.globalAlpha = 1;
}

const cycleDifficulty = (dir: number) => {
  const i = DIFFICULTIES.indexOf(game.difficulty);
  game.difficulty = DIFFICULTIES[(i + dir + DIFFICULTIES.length) % DIFFICULTIES.length];
};

/** Set by the desktop app's preload script (electron/preload.cjs); absent in a browser. */
const native = (globalThis as { lanternNative?: { quit(): void } }).lanternNative;

type MenuItem = 'FIGHT' | 'VERSUS' | 'DIFFICULTY' | 'TRAINING' | 'TUTORIAL' | 'CONTROLS' | 'RECORDS' | 'QUIT';
const MENU: MenuItem[] = ['FIGHT', 'VERSUS', 'DIFFICULTY', 'TRAINING', 'TUTORIAL', 'CONTROLS', 'RECORDS', ...(native ? ['QUIT' as const] : [])];
const GAP = native ? 13 : 15;
const itemRect = (i: number): Rect => [W / 2 - 90, 102 + i * GAP - 2 - (GAP - 13) / 2, 180, GAP];

export class MenuScene implements Scene {
  private static sel = 0; // remembered between visits
  private items = MENU;

  update() {
    const n = this.items.length;
    const m = mouseMenu(this.items.map((_, i) => itemRect(i)), MenuScene.sel);
    MenuScene.sel = m.sel;
    const item = this.items[MenuScene.sel];
    if (menuUp()) { MenuScene.sel = (MenuScene.sel + n - 1) % n; sfx.move(); }
    if (menuDown()) { MenuScene.sel = (MenuScene.sel + 1) % n; sfx.move(); }
    if (item === 'DIFFICULTY' && (menuLeft() || menuRight())) { cycleDifficulty(menuRight() ? 1 : -1); sfx.move(); }
    if (menuOk() || m.ok) {
      sfx.select();
      switch (item) {
        case 'FIGHT': game.go(new CharSelectScene(toMenu)); break;
        case 'VERSUS': game.go(new VersusMenuScene()); break;
        case 'DIFFICULTY': cycleDifficulty(1); break;
        case 'TRAINING': game.go(new CharSelectScene(toMenu, 'training')); break;
        case 'TUTORIAL': startTutorial(); break;
        case 'CONTROLS': game.go(new ControlsScene()); break;
        case 'RECORDS': game.go(new RecordsScene()); break;
        case 'QUIT': native?.quit(); break;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    dim(ctx, 0.55);
    const bob = Math.round(Math.sin(game.frame * 0.05) * 2);
    text(ctx, 'LANTERN', W / 2, 22 + bob, { size: 6, color: '#ff4030', align: 'center', shadow: '#5a0a10' });
    text(ctx, 'FIST', W / 2, 56 + bob, { size: 6, color: '#ffd040', align: 'center', shadow: '#5a3a00' });
    text(ctx, 'CHINATOWN NIGHTS', W / 2, 92, { color: '#c8a0b0', align: 'center' });
    if (game.profile) text(ctx, `FIGHTER: ${game.profile.username}`, 8, 6, { color: '#80c8f0' });

    this.items.forEach((item, i) => {
      const sel = MenuScene.sel === i;
      const label = item === 'DIFFICULTY' ? `DIFFICULTY  < ${game.difficulty.toUpperCase()} >` : item;
      const y = 102 + i * GAP;
      if (sel) rect(ctx, ...itemRect(i), 'rgba(200,30,40,0.45)');
      text(ctx, label, W / 2, y, { size: 2, color: sel ? '#ffd040' : '#a89098', align: 'center' });
    });
    text(ctx, hint('W/S: MOVE   A/D: CHANGE   ENTER: SELECT', 'CLICK: SELECT   SCROLL: MOVE'), W / 2, 212, { color: '#806878', align: 'center' });
  }
}

const CONTROLS: [string, string][] = [
  ['A / D', 'WALK BACK / FORWARD'],
  ['W', 'JUMP  (HOLD A/D TO JUMP AT AN ANGLE)'],
  ['S', 'CROUCH  (LIGHT PUNCHES MISS YOU)'],
  ['HOLD BACK', 'BLOCK  (AWAY FROM THE ENEMY)'],
  ['U', 'LIGHT PUNCH  - FAST, SAFE'],
  ['I', 'HEAVY PUNCH  - SLOW, BIG DAMAGE'],
  ['J', 'LIGHT KICK   - FAST, HITS LOW'],
  ['K', 'HEAVY KICK   - SLOW, LONG REACH'],
  ['L', 'ULTIMATE  - WHEN METER IS FULL'],
  ['ESC', 'PAUSE'],
];

const MOUSE_CONTROLS: [string, string][] = [
  ['MOVE MOUSE', 'YOUR FIGHTER WALKS TOWARD THE CURSOR'],
  ['CURSOR HIGH', "JUMP  (WELL ABOVE YOUR FIGHTER'S HEAD)"],
  ['CURSOR LOW', 'CROUCH  (BELOW THE FLOOR LINE)'],
  ['CURSOR BEHIND', 'BLOCK  (AWAY FROM THE ENEMY)'],
  ['LEFT CLICK', 'LIGHT PUNCH'],
  ['RIGHT CLICK', 'HEAVY PUNCH'],
  ['SCROLL DOWN', 'LIGHT KICK  (OR THE BACK SIDE BUTTON)'],
  ['SCROLL UP', 'HEAVY KICK  (OR THE FORWARD SIDE BUTTON)'],
  ['MIDDLE CLICK', 'ULTIMATE  (OR DOUBLE RIGHT-CLICK / BOTH BUTTONS)'],
  ['CLICK CLOCK', 'PAUSE'],
];

export class ControlsScene implements Scene {
  private page = mouse.active() ? 1 : 0;

  update() {
    if (menuBack() || input.pressed('Enter')) { sfx.back(); toMenu(); }
    if (menuLeft() || menuRight() || mouse.pressed(0) || mouse.wheel()) { this.page ^= 1; sfx.move(); }
  }

  draw(ctx: CanvasRenderingContext2D) {
    dim(ctx, 0.8);
    text(ctx, this.page ? 'MOUSE CONTROLS' : 'KEYBOARD CONTROLS', W / 2, 12, { size: 3, color: '#ffd040', align: 'center' });
    text(ctx, hint('ESC: BACK', 'RIGHT-CLICK: BACK'), W - 8, 4, { color: '#806878', align: 'right' });
    text(ctx, hint('A/D: SWITCH PAGE', 'CLICK: SWITCH PAGE'), 8, 4, { color: '#806878' });
    if (this.page) return this.drawMouse(ctx);
    CONTROLS.forEach(([key, what], i) => {
      const y = 38 + i * 14;
      rect(ctx, 40, y - 3, 70, 11, '#3a1822');
      text(ctx, key, 75, y, { color: '#ffd040', align: 'center' });
      text(ctx, what, 122, y, { color: '#e8d8e0' });
    });
    text(ctx, 'LAND HITS TO FILL YOUR ULT METER. BLOCKED HITS GIVE NOTHING.', W / 2, 182, { color: '#80c8f0', align: 'center' });
    text(ctx, 'BLOCKING STILL TAKES A LITTLE CHIP DAMAGE. BEST OF 3 ROUNDS.', W / 2, 190, { color: '#80c8f0', align: 'center' });
    text(ctx, 'VERSUS MODE (2 PLAYERS, ONE KEYBOARD):', W / 2, 200, { color: '#ff8070', align: 'center' });
    VERSUS_KEYS.forEach((line, i) => text(ctx, line, W / 2, 208 + i * 8, { color: '#e8d8e0', align: 'center', shadow: null }));
  }

  private drawMouse(ctx: CanvasRenderingContext2D) {
    MOUSE_CONTROLS.forEach(([key, what], i) => {
      const y = 38 + i * 14;
      rect(ctx, 40, y - 3, 70, 11, '#3a1822');
      text(ctx, key, 75, y, { color: '#ffd040', align: 'center' });
      text(ctx, what, 122, y, { color: '#e8d8e0' });
    });
    text(ctx, 'MOUSE AND KEYBOARD WORK TOGETHER: E.G. WASD TO MOVE, CLICKS TO HIT.', W / 2, 182, { color: '#80c8f0', align: 'center' });
    text(ctx, 'PRESS A MOVE KEY AND THE MOUSE STOPS STEERING UNTIL YOU MOVE IT.', W / 2, 192, { color: '#80c8f0', align: 'center' });
    text(ctx, 'MENUS: HOVER + CLICK, SCROLL TO MOVE, RIGHT-CLICK TO GO BACK.', W / 2, 204, { color: '#ff8070', align: 'center' });
    text(ctx, 'VERSUS ON ONE KEYBOARD: THE MOUSE PLAYS FOR P1.', W / 2, 214, { color: '#e8d8e0', align: 'center', shadow: null });
  }
}

export class RecordsScene implements Scene {
  update() {
    if (menuBack() || input.pressed('Enter') || (mouse.pressed(0) && !mouse.inside(...RENAME))) { sfx.back(); toMenu(); }
    if ((input.pressed('KeyR') || mouse.click(...RENAME)) && game.profile) {
      sfx.select();
      const p = game.profile;
      game.go(new NameEntryScene(p.username, (name) => {
        p.username = name;
        saveProfile(p);
        game.go(new RecordsScene());
      }, () => game.go(new RecordsScene())));
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    dim(ctx, 0.82);
    const p = game.profile;
    text(ctx, 'FIGHT RECORDS', W / 2, 8, { size: 3, color: '#ffd040', align: 'center' });
    if (!p) return;
    const total = p.wins + p.losses;
    const rate = total ? Math.round((100 * p.wins) / total) : 0;
    text(ctx, p.username, 20, 34, { size: 2, color: '#f3e6b0' });
    text(ctx, `ID ${p.id.slice(0, 8)}   SINCE ${p.createdAt.slice(0, 10)}`, 20, 50, { color: '#806878' });
    text(ctx, `${p.wins}W  ${p.losses}L   WIN RATE ${rate}%`, W - 20, 36, { size: 2, color: '#40d080', align: 'right' });

    text(ctx, 'BY FIGHTER', 20, 66, { color: '#80c8f0' });
    ROSTER.forEach((d, i) => {
      const r = p.byFighter[d.id] ?? { w: 0, l: 0 };
      text(ctx, d.name, 20, 77 + i * 9, { color: '#e8d8e0' });
      text(ctx, `${r.w}W ${r.l}L`, 110, 77 + i * 9, { color: '#f0c040' });
    });
    text(ctx, 'BY DIFFICULTY', 20, 120, { color: '#80c8f0' });
    (['easy', 'normal', 'hard'] as const).forEach((dif, i) => {
      const r = p.byDifficulty[dif] ?? { w: 0, l: 0 };
      text(ctx, dif, 20, 131 + i * 9, { color: '#e8d8e0' });
      text(ctx, `${r.w}W ${r.l}L`, 110, 131 + i * 9, { color: '#f0c040' });
    });

    text(ctx, 'LAN VERSUS', 20, 162, { color: '#80c8f0' });
    text(ctx, `${p.lan.w}W ${p.lan.l}L`, 110, 162, { color: '#f0c040' });

    text(ctx, 'RECENT MATCHES', 170, 66, { color: '#80c8f0' });
    const name = (id: string) => ROSTER.find((d) => d.id === id)?.name ?? id;
    if (!p.history.length) text(ctx, 'NO MATCHES YET - GO FIGHT!', 170, 77, { color: '#a89098' });
    p.history.slice(0, 10).forEach((m, i) => {
      const y = 77 + i * 9;
      text(ctx, m.won ? 'WIN ' : 'LOSS', 170, y, { color: m.won ? '#40d080' : '#ff6050' });
      text(ctx, `${m.score} ${name(m.fighter)} VS ${name(m.opponent)}`, 192, y, { color: '#e8d8e0' });
      text(ctx, m.difficulty.slice(0, 1).toUpperCase(), W - 14, y, { color: '#806878', align: 'right' });
    });
    if (mouse.inside(...RENAME)) rect(ctx, ...RENAME, 'rgba(200,30,40,0.45)');
    text(ctx, hint('R: RENAME    ESC: BACK', 'CLICK HERE: RENAME    CLICK ELSEWHERE: BACK'), W / 2, 210, { color: '#806878', align: 'center' });
  }
}

const RENAME: Rect = [W / 2 - 100, 206, 200, 12];
const NAME_MAX = 12;
const CONFIRM: Rect = [W / 2 - 110, 165, 220, 16];

export class NameEntryScene implements Scene {
  private name: string;

  constructor(initial: string, private onDone: (name: string) => void, private onCancel?: () => void) {
    this.name = initial;
  }

  update() {
    for (const ch of input.typed()) {
      // only characters the pixel font can draw
      if (/^[a-zA-Z0-9 _-]$/.test(ch) && this.name.length < NAME_MAX) { this.name += ch.toUpperCase(); sfx.move(); }
    }
    if (input.pressed('Backspace') && this.name) { this.name = this.name.slice(0, -1); sfx.back(); }
    if ((input.pressed('Enter') || mouse.click(...CONFIRM)) && this.name.trim()) { sfx.select(); this.onDone(this.name.trim()); }
    if ((input.pressed('Escape') || mouse.pressed(2)) && this.onCancel) { sfx.back(); this.onCancel(); }
  }

  draw(ctx: CanvasRenderingContext2D) {
    dim(ctx, 0.7);
    text(ctx, 'LANTERN FIST', W / 2, 30, { size: 4, color: '#ff4030', align: 'center', shadow: '#5a0a10' });
    text(ctx, 'ENTER YOUR FIGHTER NAME', W / 2, 80, { size: 2, color: '#f3e6b0', align: 'center' });
    rect(ctx, W / 2 - 80, 100, 160, 22, '#000');
    rect(ctx, W / 2 - 79, 101, 158, 20, '#2a1018');
    const cursor = game.frame % 40 < 20 && this.name.length < NAME_MAX ? '_' : ' ';
    text(ctx, this.name + cursor, W / 2, 104, { size: 3, color: '#ffd040', align: 'center' });
    text(ctx, `LETTERS AND NUMBERS, UP TO ${NAME_MAX}`, W / 2, 132, { color: '#a89098', align: 'center' });
    text(ctx, native ? 'SAVED ON THIS COMPUTER' : 'SAVED ONLY IN THIS BROWSER', W / 2, 142, { color: '#806878', align: 'center' });
    if (mouse.inside(...CONFIRM) && this.name.trim()) rect(ctx, ...CONFIRM, 'rgba(200,30,40,0.45)');
    const ok = hint('ENTER: CONFIRM', 'CLICK HERE: CONFIRM');
    text(ctx, this.onCancel ? `${ok}   ${hint('ESC', 'RIGHT-CLICK')}: CANCEL` : ok, W / 2, 170, { size: this.onCancel && mouse.active() ? 1 : 2, color: '#f3e6b0', align: 'center' });
  }
}
