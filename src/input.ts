import { sfx } from './audio';
import { GROUND, H, W } from './const';
import type { Fighter, Intent } from './fighter';

const down = new Set<string>();
const pressed = new Set<string>();
let typed: string[] = [];
const listeners: (() => void)[] = [];

// Stop the page scrolling on game keys; ' and / also open Firefox's quick-find.
const BLOCK_DEFAULT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Quote', 'Slash']);

export interface KeyMap { left: string[]; right: string[]; up: string[]; down: string[]; lp: string[]; hp: string[]; lk: string[]; hk: string[]; ult: string[] }

/** solo = vs CPU. In versus both players share one keyboard, so P1 shifts left and P2 takes the right side. */
export const KEYS: Record<'solo' | 'p1' | 'p2', KeyMap> = {
  solo: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], lp: ['KeyU'], hp: ['KeyI'], lk: ['KeyJ'], hk: ['KeyK'], ult: ['KeyL'] },
  p1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], lp: ['KeyR'], hp: ['KeyT'], lk: ['KeyF'], hk: ['KeyG'], ult: ['KeyH'] },
  p2: {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    lp: ['KeyO', 'Numpad4'], hp: ['KeyP', 'Numpad5'], lk: ['KeyL', 'Numpad1'], hk: ['Semicolon', 'Numpad2'], ult: ['Quote', 'Numpad6'],
  },
};
const MOVE_KEYS = new Set(Object.values(KEYS).flatMap((k) => [...k.left, ...k.right, ...k.up, ...k.down]));

// ---------- mouse ----------
// Buttons: 0 left, 1 middle (wheel press), 2 right, 3 back, 4 forward.
const mDown = new Set<number>();
const mPressed = new Set<number>();
let mx = -1;
let my = -1;
let mInside = false;
let canvas: HTMLCanvasElement | null = null;
/** Which device the player touched last: decides hints and whether the cursor is drawn. */
let lastDevice: 'keys' | 'mouse' = 'keys';
/** Mouse steering in a match: on when the mouse moves, off when a move key is pressed. */
let steering = false;
let steerTravel = 0; // after a move key, the mouse must travel a bit before it steers again
// Scroll: one kick per gesture. A touchpad swipe (and its kinetic tail) is many wheel events.
let wheelDir = 0;
let wheelLast = -1e9;
let wheelFired = false;
let wheelPending: -1 | 0 | 1 = 0; // -1 = scrolled up, 1 = scrolled down (this step)
// Ultimate by double right-click: remembered for a few steps so it fires after the heavy punch.
let stepNo = 0;
let lastRight = -1e9;
let ultHold = 0;

function toGame(e: MouseEvent) {
  if (!canvas) return;
  const r = canvas.getBoundingClientRect();
  mx = ((e.clientX - r.left) * W) / r.width;
  my = ((e.clientY - r.top) * H) / r.height;
}

addEventListener('keydown', (e) => {
  if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  if (e.key.length === 1) typed.push(e.key);
  down.add(e.code);
  lastDevice = 'keys';
  if (MOVE_KEYS.has(e.code)) { steering = false; steerTravel = 0; }
  listeners.forEach((fn) => fn());
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => { down.clear(); mDown.clear(); }); // avoid "stuck" keys after alt-tab

addEventListener('mousemove', (e) => {
  const ox = mx, oy = my;
  toGame(e);
  mInside = true;
  const d = Math.abs(mx - ox) + Math.abs(my - oy);
  if (ox < 0 || d < 0.01) return;
  lastDevice = 'mouse';
  if (!steering && (steerTravel += d) > 6) steering = true;
});
addEventListener('mousedown', (e) => {
  if (e.button === 1) e.preventDefault(); // middle click: no autoscroll
  toGame(e);
  mInside = true;
  mPressed.add(e.button);
  mDown.add(e.button);
  lastDevice = 'mouse';
  listeners.forEach((fn) => fn());
});
addEventListener('mouseup', (e) => mDown.delete(e.button));
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('auxclick', (e) => e.preventDefault()); // back/forward buttons must not navigate
addEventListener('wheel', (e) => {
  e.preventDefault();
  if (!e.deltaY) return;
  const dir = Math.sign(e.deltaY);
  if (e.timeStamp - wheelLast > 140 || dir !== wheelDir) { wheelFired = false; wheelDir = dir; }
  wheelLast = e.timeStamp;
  if (!wheelFired) { wheelFired = true; wheelPending = dir as -1 | 1; lastDevice = 'mouse'; }
}, { passive: false });
if (typeof document !== 'undefined') document.addEventListener('mouseleave', () => { mInside = false; mDown.clear(); });

export const input = {
  down: (...codes: string[]) => codes.some((c) => down.has(c)),
  pressed: (...codes: string[]) => codes.some((c) => pressed.has(c)),
  /** Called once per fixed update step, so a tap is seen exactly once. */
  endStep: () => { pressed.clear(); typed = []; mPressed.clear(); wheelPending = 0; stepNo++; if (ultHold > 0) ultHold--; },
  /** Printable characters typed since the last step (for name entry). */
  typed: () => typed,
  onAnyKey: (fn: () => void) => listeners.push(fn),
  attachCanvas: (c: HTMLCanvasElement) => { canvas = c; },
};

export const mouse = {
  get x() { return mx; },
  get y() { return my; },
  /** The player is using the mouse right now (vs the keyboard). */
  active: () => lastDevice === 'mouse' && mInside,
  pressed: (b = 0) => mPressed.has(b),
  down: (b = 0) => mDown.has(b),
  /** -1 = scrolled up, 1 = scrolled down, this step. */
  wheel: () => wheelPending,
  inside: (x: number, y: number, w: number, h: number) =>
    mInside && lastDevice === 'mouse' && mx >= x && mx < x + w && my >= y && my < y + h,
  click: (x: number, y: number, w: number, h: number) => mPressed.has(0) && mouse.inside(x, y, w, h),
};

/** Pick the keyboard or the mouse version of an on-screen hint. */
export const hint = (keys: string, mouseText: string) => (mouse.active() ? mouseText : keys);

export type Rect = [x: number, y: number, w: number, h: number];

let lastHover = -1;
/** Mouse in a list menu: hovering moves the selection, clicking an item picks it. */
export function mouseMenu(rects: Rect[], sel: number): { sel: number; ok: boolean } {
  const i = rects.findIndex((r) => mouse.inside(...r));
  if (i < 0) { lastHover = -1; return { sel, ok: false }; }
  if (i !== lastHover && i !== sel) sfx.move();
  lastHover = i;
  return { sel: i, ok: mPressed.has(0) };
}

/** Mouse play: the fighter walks toward the cursor; cursor high = jump, low = crouch. */
export function mouseIntent(me: Fighter): Intent {
  const it: Intent = { left: false, right: false, up: false, down: false, attack: null };
  if (steering && mInside && mx >= 0) {
    const dx = mx - me.x;
    it.left = dx < -8;
    it.right = dx > 8;
    it.up = my < GROUND - 80;
    it.down = my > GROUND - 8;
  }
  const full = me.meter >= 100;
  if (mPressed.has(2)) {
    if (full && stepNo - lastRight < 18) ultHold = 40;
    lastRight = stepNo;
  }
  if (mPressed.has(1)) ultHold = 40;
  if (mDown.has(0) && mDown.has(2)) ultHold = Math.max(ultHold, 2); // both buttons, held
  // ult is re-sent every step while held, so it still comes out after the punch it interrupted
  if (ultHold > 0 && full) it.attack = 'ult';
  else if (mPressed.has(0)) it.attack = 'lp';
  else if (mPressed.has(2)) it.attack = 'hp';
  else if (wheelPending === 1 || mPressed.has(3)) it.attack = 'lk';
  else if (wheelPending === -1 || mPressed.has(4)) it.attack = 'hk';
  return it;
}

/** Pixel-art mouse pointer, drawn in game pixels so it scales with the game. */
const ARROW = ['1', '11', '121', '1221', '12221', '122221', '1222221', '12222221', '122211', '1211', '11'];
export function drawCursor(ctx: CanvasRenderingContext2D) {
  if (!mouse.active()) return;
  const x = Math.round(mx), y = Math.round(my);
  ARROW.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      ctx.fillStyle = row[i] === '1' ? '#000' : '#ffd040';
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  });
}

// Menu helpers shared by every screen (keyboard, plus scroll and right-click on the mouse).
export const menuUp = () => input.pressed('ArrowUp', 'KeyW') || wheelPending === -1;
export const menuDown = () => input.pressed('ArrowDown', 'KeyS') || wheelPending === 1;
export const menuLeft = () => input.pressed('ArrowLeft', 'KeyA');
export const menuRight = () => input.pressed('ArrowRight', 'KeyD');
/** Horizontal menus (fighter / stage pick): scroll changes the pick too. */
export const menuPrev = () => menuLeft() || wheelPending === -1;
export const menuNext = () => menuRight() || wheelPending === 1;
export const menuOk = () => input.pressed('Enter', 'Space', 'KeyU');
export const menuBack = () => input.pressed('Escape', 'Backspace') || mPressed.has(2);
