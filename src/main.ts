import { unlockAudio } from './audio';
import { H, W } from './const';
import { game } from './game';
import { text } from './gfx';
import { drawCursor, input } from './input';
import { MenuScene, NameEntryScene, startTutorial } from './menu';
import { createProfile, loadProfile, saveProfile } from './profile';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
// Opaque canvas: every frame paints the whole screen, and the compositor skips blending.
const ctx = canvas.getContext('2d', { alpha: false })!;
ctx.imageSmoothingEnabled = false;
input.attachCanvas(canvas);

// Scale by the largest whole number of *device* pixels that fits, so every game pixel is an
// identical square even on HiDPI screens (a 3K laptop at 200% gets 7x instead of 6x).
function fit() {
  const dpr = devicePixelRatio || 1;
  const s = Math.max(1, Math.floor(Math.min((innerWidth * dpr) / W, (innerHeight * dpr) / H)));
  canvas.style.width = `${(W * s) / dpr}px`;
  canvas.style.height = `${(H * s) / dpr}px`;
}
addEventListener('resize', fit);
fit();

input.onAnyKey(unlockAudio);

// First launch: pick a name, then the tutorial. Later launches go straight to the menu.
game.profile = loadProfile();
if (!game.profile) {
  game.go(new NameEntryScene('', (name) => {
    game.profile = createProfile(name);
    saveProfile(game.profile);
    startTutorial();
  }));
} else if (!game.profile.tutorialDone) {
  startTutorial();
} else {
  game.go(new MenuScene());
}

// F3: frame-time overlay, to check smoothness on a given machine.
let showStats = false;
addEventListener('keydown', (e) => { if (e.code === 'F3') { e.preventDefault(); showStats = !showStats; } });
let fps = 0, frames = 0, fpsT = performance.now(), worst = 0, worstShown = 0, work = 0;

// Fixed timestep: logic always runs at exactly 60 steps/sec, whatever the monitor's refresh rate.
const STEP = 1000 / 60;
let acc = 0;
let last = performance.now();

function loop(now: number) {
  requestAnimationFrame(loop);
  let dt = Math.min(100, now - last); // cap so a background tab doesn't fast-forward
  last = now;
  // Vsync snap: a "60 Hz" panel is often 59.94 Hz and frame times jitter by a fraction of a ms.
  // Unsnapped, that drift adds up to a double step (a visible hitch) every few seconds.
  for (const k of [0.5, 1, 2]) if (Math.abs(dt - STEP * k) < 1.2) { dt = STEP * k; break; }
  acc += dt;

  const t0 = performance.now();
  let steps = 0;
  while (acc >= STEP) {
    game.scene?.update();
    game.frame++;
    input.endStep();
    acc -= STEP;
    steps++;
  }
  if (steps === 0 && !showStats) return; // nothing changed (high-refresh screens): skip the redraw
  game.scene?.draw(ctx);
  drawCursor(ctx);

  work = performance.now() - t0;
  frames++;
  worst = Math.max(worst, dt);
  if (now - fpsT >= 1000) { fps = frames; frames = 0; fpsT = now; worstShown = worst; worst = 0; }
  if (showStats) {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(W - 96, H - 22, 96, 22);
    text(ctx, `${fps} FPS  WORK ${work.toFixed(1)}MS`, W - 4, H - 19, { color: '#40d080', align: 'right', shadow: null });
    text(ctx, `SLOWEST FRAME ${worstShown.toFixed(1)}MS`, W - 4, H - 10, { color: worstShown > 25 ? '#ff6050' : '#80c8f0', align: 'right', shadow: null });
  }
}
requestAnimationFrame(loop);
