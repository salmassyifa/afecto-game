// Popularity and satisfaction, Final GDD §4.8. Ported from the prototype's popVal() and rec().
// Story 004 owns VIP and chapter progression; the shift needs the formula to pace arrivals.
import { SHIFT } from '@afecto/data';

/** Average of the recorded outcomes, or the neutral value when none are recorded yet. */
export function satisfaction(sat: readonly number[]): number {
  return sat.length ? sat.reduce((a, b) => a + b, 0) / sat.length : SHIFT.popularity.neutralSat;
}

/** Popularity in stars, clamped to 1–5. */
export function popularity(tier: number, comfort: number, sat: readonly number[], boost: number) {
  const p = SHIFT.popularity;
  const raw =
    p.base +
    tier * p.perTier +
    Math.min(p.comfortMax, comfort / p.comfortDiv) +
    satisfaction(sat) * p.satWeight +
    boost;
  return Math.max(p.min, Math.min(p.max, raw));
}

/** Records an outcome, keeping only the most recent window (mutates and returns the list). */
export function recordOutcome(sat: number[], value: number): number[] {
  sat.push(value);
  if (sat.length > SHIFT.outcome.window) sat.shift();
  return sat;
}

/** Clamps a VIP boost to its allowed range. */
export const clampBoost = (b: number): number =>
  Math.max(SHIFT.boost.min, Math.min(SHIFT.boost.max, b));
