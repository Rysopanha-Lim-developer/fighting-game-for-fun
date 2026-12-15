import type { Move } from './fighter';

export interface HitResult {
  damage: number; // HP the defender loses
  meterGain: number; // ultimate meter the attacker gains (100 = ready)
}

/**
 * What a hit is worth.
 * - Only landed hits charge the ultimate (heavy hits charge more: they are riskier).
 * - Blocked hits still deal a little "chip" damage so blocking forever isn't a perfect defense.
 * - An ultimate never refunds meter.
 */
export function resolveHit(move: Move, damage: number, blocked: boolean, isUlt: boolean): HitResult {
  if (blocked) return { damage: Math.round(damage * (isUlt ? 0.25 : 0.12)), meterGain: 0 };
  return { damage, meterGain: isUlt ? 0 : move.heavy ? 14 : 8 };
}
