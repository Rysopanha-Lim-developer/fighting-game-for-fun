import { unlockAudio } from './audio';
import { H, W } from './const';
import { game } from './game';
import { input } from './input';
import { MenuScene, NameEntryScene, startTutorial } from './menu';
import { createProfile, loadProfile, saveProfile } from './profile';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const ctx = canvas.getContext('2d')!;

// Scale the 384x224 canvas by the largest whole number that fits, so pixels stay square.
function fit() {
  const s = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
  canvas.style.width = `${W * s}px`;
  canvas.style.height = `${H * s}px`;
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

// Fixed timestep: logic always runs at exactly 60 steps/sec, whatever the monitor's refresh rate.
const STEP = 1000 / 60;
let acc = 0;
let last = performance.now();

function loop(now: number) {
  acc += Math.min(100, now - last); // cap so a background tab doesn't fast-forward
  last = now;
  while (acc >= STEP) {
    game.scene?.update();
    game.frame++;
    input.endStep();
    acc -= STEP;
  }
  game.scene?.draw(ctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
