import { describe, expect, it } from 'vitest';
import {
  comfortBonusPct,
  earnings,
  extraSaleChance,
  extraSalePrice,
  pastryChance,
  pastryPrice,
  proratedWages,
  speedTipPct,
} from '../src';

const plain = { vip: false, golden: false, receiptBoost: false };

describe('speed tip (GDD §4.7)', () => {
  it('is zero at or below 60% patience', () => {
    expect(speedTipPct(0.6, false)).toBe(0);
    expect(speedTipPct(0.3, true)).toBe(0);
  });

  it('runs from 20% just above 60% to 50% at full patience', () => {
    expect(speedTipPct(0.6000001, false)).toBeCloseTo(0.2, 5);
    expect(speedTipPct(0.8, false)).toBeCloseTo(0.35, 10);
    expect(speedTipPct(1, false)).toBeCloseTo(0.5, 10);
  });

  it('is ×1.1 with the Golden machine', () => {
    expect(speedTipPct(1, true)).toBeCloseTo(0.55, 10);
  });
});

describe('comfort bonus (GDD §4.7)', () => {
  it('is comfort / 150, capped at 50%', () => {
    expect(comfortBonusPct(0)).toBe(0);
    expect(comfortBonusPct(30)).toBeCloseTo(0.2, 10);
    expect(comfortBonusPct(75)).toBeCloseTo(0.5, 10);
    expect(comfortBonusPct(400)).toBe(0.5);
  });
});

describe('earnings (GDD §4.7)', () => {
  it('adds base, speed tip and comfort bonus', () => {
    // Latte 45, full patience, comfort 30: 45 + 22.5 + 9 = 76.5
    expect(earnings(45, 1, 30, plain)).toEqual({
      base: 45,
      tip: 23,
      comfortBonus: 9,
      multiplier: 1,
      total: 77,
    });
  });

  it('pays no tip at 60% patience or below', () => {
    expect(earnings(45, 0.6, 30, plain)).toMatchObject({ tip: 0, total: 54 });
    expect(earnings(30, 0.1, 0, plain).total).toBe(30);
  });

  it('applies the Golden tip bonus', () => {
    // 45 + 24.75 + 9 = 78.75
    expect(earnings(45, 1, 30, { ...plain, golden: true }).total).toBe(79);
  });

  it('doubles for VIPs and again for a receipt boost', () => {
    expect(earnings(45, 1, 30, { ...plain, vip: true }).total).toBe(153);
    const both = earnings(45, 1, 30, { vip: true, golden: false, receiptBoost: true });
    expect(both.multiplier).toBe(4);
    expect(both.total).toBe(306);
  });
});

describe('second sales (GDD §4.7)', () => {
  it('pastry chance is min(75%, 20% + comfort/200), ×1.3 with a display', () => {
    expect(pastryChance(0, false)).toBeCloseTo(0.2, 10);
    expect(pastryChance(40, false)).toBeCloseTo(0.4, 10);
    expect(pastryChance(40, true)).toBeCloseTo(0.52, 10);
    expect(pastryChance(500, false)).toBe(0.75);
    expect(pastryChance(500, true)).toBeCloseTo(0.975, 10);
  });

  it('a pastry is 25 coins plus the comfort bonus, doubled by a receipt boost', () => {
    expect(pastryPrice(0, false)).toBe(25);
    expect(pastryPrice(30, false)).toBe(30);
    expect(pastryPrice(300, false)).toBe(38);
    expect(pastryPrice(30, true)).toBe(60);
  });

  it('without a chef, comfort ≥ 30 gives a comfort/300 chance of 20 coins', () => {
    expect(extraSaleChance(29)).toBe(0);
    expect(extraSaleChance(30)).toBeCloseTo(0.1, 10);
    expect(extraSaleChance(90)).toBeCloseTo(0.3, 10);
    expect(extraSalePrice(false)).toBe(20);
    expect(extraSalePrice(true)).toBe(40);
  });
});

describe('wages (GDD §4.5)', () => {
  it('prorates by the fraction of the shift worked', () => {
    expect(proratedWages(25, 1)).toBe(25);
    expect(proratedWages(25, 0.5)).toBe(13);
    expect(proratedWages(25, 0)).toBe(0);
    expect(proratedWages(25, 2)).toBe(25);
  });
});
