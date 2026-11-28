import { describe, expect, it } from 'vitest';
import { DRINKS, INGREDIENTS, ITEMS, STAFF, TIERS } from '../src';

describe('data tables', () => {
  it('every drink uses ingredients unlocked at or before the drink', () => {
    for (const d of DRINKS) {
      for (const ing of d.recipe) {
        expect(INGREDIENTS[ing].unlockLevel, `${d.name} uses ${ing}`).toBeLessThanOrEqual(
          d.unlockLevel,
        );
      }
    }
  });

  it('tiers grow in level, size and fee', () => {
    for (let i = 1; i < TIERS.length; i++) {
      expect(TIERS[i]!.unlockLevel).toBeGreaterThan(TIERS[i - 1]!.unlockLevel);
      expect(TIERS[i]!.gridSize).toBeGreaterThan(TIERS[i - 1]!.gridSize);
      expect(TIERS[i]!.fee).toBeGreaterThan(TIERS[i - 1]!.fee);
    }
  });

  it('items only reference existing tiers', () => {
    for (const item of Object.values(ITEMS)) expect(item.minTier).toBeLessThan(TIERS.length);
  });

  it('staff ids are unique', () => {
    expect(new Set(STAFF.map((s) => s.id)).size).toBe(STAFF.length);
  });
});
