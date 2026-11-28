import { describe, expect, it } from 'vitest';
import { MAX_LEVEL, levelInfo, levelStartXp, xpToNext } from '../src';

describe('levels', () => {
  it('starts at level 1 needing 100 XP', () => {
    expect(levelInfo(0)).toEqual({ level: 1, into: 0, need: 100 });
  });

  it('levels up exactly at the threshold', () => {
    expect(levelInfo(99).level).toBe(1);
    expect(levelInfo(100)).toEqual({ level: 2, into: 0, need: xpToNext(2) });
  });

  it('levelStartXp is the inverse of levelInfo', () => {
    for (let l = 1; l <= MAX_LEVEL; l++) expect(levelInfo(levelStartXp(l)).level).toBe(l);
  });

  it('caps at the max level', () => {
    expect(levelInfo(10_000_000)).toMatchObject({ level: MAX_LEVEL, need: 0 });
  });
});
