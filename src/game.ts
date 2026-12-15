import type { Difficulty } from './const';
import type { Profile } from './profile';

export interface Scene {
  update(): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

export const game = {
  scene: null as Scene | null,
  difficulty: 'normal' as Difficulty,
  profile: null as Profile | null,
  frame: 0, // global frame counter, used for blinking/animations
  go(scene: Scene): void {
    this.scene = scene;
  },
};
