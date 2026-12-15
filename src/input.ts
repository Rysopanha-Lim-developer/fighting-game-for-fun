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

addEventListener('keydown', (e) => {
  if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
  if (!e.repeat) pressed.add(e.code);
  if (e.key.length === 1) typed.push(e.key);
  down.add(e.code);
  listeners.forEach((fn) => fn());
});
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear()); // avoid "stuck" keys after alt-tab

export const input = {
  down: (...codes: string[]) => codes.some((c) => down.has(c)),
  pressed: (...codes: string[]) => codes.some((c) => pressed.has(c)),
  /** Called once per fixed update step, so a tap is seen exactly once. */
  endStep: () => { pressed.clear(); typed = []; },
  /** Printable characters typed since the last step (for name entry). */
  typed: () => typed,
  onAnyKey: (fn: () => void) => listeners.push(fn),
};

// Menu helpers shared by every screen.
export const menuUp = () => input.pressed('ArrowUp', 'KeyW');
export const menuDown = () => input.pressed('ArrowDown', 'KeyS');
export const menuLeft = () => input.pressed('ArrowLeft', 'KeyA');
export const menuRight = () => input.pressed('ArrowRight', 'KeyD');
export const menuOk = () => input.pressed('Enter', 'Space', 'KeyU');
export const menuBack = () => input.pressed('Escape', 'Backspace');
