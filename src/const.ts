// Internal resolution (SNES-like); the canvas is scaled up by whole numbers.
export const W = 384;
export const H = 224;
export const GROUND = 200;
export const STAGE_LEFT = 14;
export const STAGE_RIGHT = W - 14;
export const GRAVITY = 0.4;

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
