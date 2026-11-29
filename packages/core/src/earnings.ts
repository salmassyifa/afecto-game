// Earnings and second sales, Final GDD §4.7. Ported from the prototype's earnings() and second().
import { SHIFT } from '@afecto/data';

export interface EarningsModifiers {
  vip: boolean;
  /** Golden Espresso Machine owned: speed tips ×1.1. */
  golden: boolean;
  /** A receipt double-earnings boost is active. */
  receiptBoost: boolean;
}

export interface Earnings {
  base: number;
  /** Rounded for display; the total uses the unrounded value. */
  tip: number;
  /** Rounded for display; the total uses the unrounded value. */
  comfortBonus: number;
  multiplier: number;
  total: number;
}

/** Speed tip as a fraction of the base price: 20–50% above 60% patience, otherwise 0. */
export function speedTipPct(patienceFraction: number, golden: boolean): number {
  const t = SHIFT.tip;
  if (patienceFraction <= t.above) return 0;
  return (
    (t.min + ((t.max - t.min) * (patienceFraction - t.above)) / (1 - t.above)) *
    (golden ? t.golden : 1)
  );
}

/** Comfort bonus as a fraction of the base price: min(50%, comfort / 150). */
export const comfortBonusPct = (comfort: number): number =>
  Math.min(SHIFT.comfortBonus.max, comfort / SHIFT.comfortBonus.div);

/** total = (base + speed tip + comfort bonus) × VIP × receipt boost. */
export function earnings(
  base: number,
  patienceFraction: number,
  comfort: number,
  mods: EarningsModifiers,
): Earnings {
  const tip = base * speedTipPct(patienceFraction, mods.golden);
  const cb = base * comfortBonusPct(comfort);
  const multiplier =
    (mods.vip ? SHIFT.vipMultiplier : 1) * (mods.receiptBoost ? SHIFT.receiptMultiplier : 1);
  return {
    base,
    tip: Math.round(tip),
    comfortBonus: Math.round(cb),
    multiplier,
    total: Math.round((base + tip + cb) * multiplier),
  };
}

/** Chance that a leaving guest buys a pastry, with a Pastry Chef. The display multiplies after the cap, as in the prototype. */
export function pastryChance(comfort: number, display: boolean): number {
  const c = SHIFT.secondSale.chef;
  return Math.min(c.max, c.base + comfort / c.comfortDiv) * (display ? c.display : 1);
}

/** Coins for one pastry: 25 plus the comfort bonus, × receipt boost. */
export function pastryPrice(comfort: number, receiptBoost: boolean): number {
  const c = SHIFT.secondSale.chef;
  return Math.round(
    c.price * (1 + comfortBonusPct(comfort)) * (receiptBoost ? SHIFT.receiptMultiplier : 1),
  );
}

/** Chance of a 20-coin extra without a chef: comfort / 300 once comfort reaches 30, else 0. */
export function extraSaleChance(comfort: number): number {
  const c = SHIFT.secondSale.noChef;
  return comfort >= c.minComfort ? comfort / c.comfortDiv : 0;
}

export const extraSalePrice = (receiptBoost: boolean): number =>
  Math.round(SHIFT.secondSale.noChef.price * (receiptBoost ? SHIFT.receiptMultiplier : 1));

/** Wages for a shift, prorated by the fraction of the shift worked (GDD §4.5). */
export function proratedWages(fullWages: number, workedFraction: number): number {
  return Math.round(fullWages * Math.max(0, Math.min(1, workedFraction)));
}
