import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, pick } from '../src';

describe('seeded rng', () => {
  it('is deterministic for the same seed', () => {
    const a = createRng(hashSeed('week-2026-11-23'));
    const b = createRng(hashSeed('week-2026-11-23'));
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('matches the prototype generator', () => {
    // First value of rng(1) in the prototype: 16807 / 2147483647
    expect(createRng(1)()).toBeCloseTo(16807 / 2147483647, 15);
  });

  it('stays inside (0, 1)', () => {
    const r = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('hashSeed returns a valid Lehmer seed', () => {
    for (const s of ['', 'a', 'Afecto', 'x'.repeat(500)]) {
      const h = hashSeed(s);
      expect(h).toBeGreaterThanOrEqual(1);
      expect(h).toBeLessThanOrEqual(2147483646);
    }
  });

  it('pick throws on an empty list', () => {
    expect(() => pick(createRng(1), [])).toThrow();
  });
});
