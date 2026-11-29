import { describe, expect, it } from 'vitest';
import { DRINKS, SHIFT, SHOP_NAME_MAX_LENGTH, STORY } from '@afecto/data';
import {
  MAX_LEVEL,
  applyXp,
  freshState,
  levelInfo,
  levelStartXp,
  levelUpBetween,
  normalizeShopName,
  serveXp,
  storyChapters,
  xpToNext,
  type GameState,
} from '../src';

function save(over: Partial<GameState> = {}): GameState {
  return { ...freshState(new Date(2026, 10, 28)), ...over };
}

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

describe('XP curve (GDD §4.1)', () => {
  it('needs round(100 × 1.1^(n−1)) XP from level n to n + 1', () => {
    for (let n = 1; n < MAX_LEVEL; n++) expect(xpToNext(n)).toBe(Math.round(100 * 1.1 ** (n - 1)));
    expect(xpToNext(1)).toBe(100);
    expect(xpToNext(2)).toBe(110);
  });

  it('a drink gives 10 + 3 × ingredients, and a barista half of that', () => {
    const { base, perLayer } = SHIFT.xp;
    for (const d of DRINKS) {
      const full = base + perLayer * d.recipe.length;
      expect(serveXp(d.recipe.length, false)).toBe(full);
      expect(serveXp(d.recipe.length, true)).toBe(Math.round(full * SHIFT.xp.staffShare));
    }
    expect(serveXp(3, false)).toBe(19);
  });
});

describe('level-up cards (GDD §2, §4.1)', () => {
  it('returns null when the level does not change', () => {
    expect(levelUpBetween(0, xpToNext(1) - 1, false)).toBeNull();
    expect(applyXp(save(), 1).levelUp).toBeNull();
  });

  it('lists the drinks, staff roles and expansion unlocked', () => {
    const up = levelUpBetween(levelStartXp(4), levelStartXp(5), false)!;
    expect(up).toMatchObject({ from: 4, to: 5, chapter: null, blogger: false });
    expect(up.unlocked).toEqual({
      drinks: ['Iced Coffee'],
      staff: ['cashier', 'busser'],
      tiers: [1],
    });
  });

  it('lists everything passed when one gain crosses several levels', () => {
    const up = levelUpBetween(0, levelStartXp(10), true)!;
    expect(up.unlocked.drinks).toEqual(['Latte', 'Iced Coffee', 'Cortado', 'Cappuccino']);
    expect(up.unlocked.staff).toEqual(['cashier', 'busser', 'junior', 'senior']);
    expect(up.unlocked.tiers).toEqual([1, 2]);
  });

  it('a chapter level shows the story card instead, with the unlocks for it', () => {
    const up = levelUpBetween(levelStartXp(5), levelStartXp(6), true)!;
    expect(up.chapter).toBe(2);
    expect(STORY[up.chapter!]!.level).toBe(6);
    expect(levelUpBetween(levelStartXp(15), levelStartXp(16), true)!.chapter).toBe(3);
  });

  it('never shows the prologue or Act I as a level-up card', () => {
    for (let l = 1; l < MAX_LEVEL; l++) {
      const chapter = levelUpBetween(levelStartXp(l), levelStartXp(l + 1), true)!.chapter;
      expect(chapter === null || chapter >= 2).toBe(true);
    }
  });

  it('applyXp adds the XP, records the chapter and does not change the input', () => {
    const s = save({ xp: levelStartXp(15) });
    const before = JSON.stringify(s);
    const { state, levelUp } = applyXp(s, xpToNext(15));
    expect(JSON.stringify(s)).toBe(before);
    expect(state.xp).toBe(s.xp + xpToNext(15));
    expect(state.story).toBe(3);
    expect(levelUp?.to).toBe(16);
  });

  it('keeps the story marker on an ordinary level-up', () => {
    const { state } = applyXp(save({ story: 1 }), xpToNext(1));
    expect(state.story).toBe(1);
  });
});

describe('Story sheet (GDD §2)', () => {
  it('lists the four chapters and marks the current one', () => {
    const at = (level: number) =>
      storyChapters(level)
        .filter((c) => c.current)
        .map((c) => c.index);
    expect(storyChapters(1).map((c) => c.title)).toEqual(STORY.map((c) => c.title));
    expect(at(1)).toEqual([1]);
    expect(at(5)).toEqual([1]);
    expect(at(6)).toEqual([2]);
    expect(at(15)).toEqual([2]);
    expect(at(16)).toEqual([3]);
    expect(at(MAX_LEVEL)).toEqual([3]);
  });

  it('opens a chapter once its level is reached', () => {
    expect(storyChapters(5).map((c) => c.open)).toEqual([true, true, false, false]);
    expect(storyChapters(16).every((c) => c.open)).toBe(true);
  });
});

describe('shop name (GDD §2)', () => {
  it('trims and keeps up to 24 characters', () => {
    expect(normalizeShopName('  Afecto Corner  ')).toBe('Afecto Corner');
    expect(normalizeShopName('x'.repeat(SHOP_NAME_MAX_LENGTH))).toHaveLength(SHOP_NAME_MAX_LENGTH);
    expect(normalizeShopName('x'.repeat(SHOP_NAME_MAX_LENGTH + 10))).toHaveLength(
      SHOP_NAME_MAX_LENGTH,
    );
    expect(SHOP_NAME_MAX_LENGTH).toBe(24);
  });

  it('counts whole characters, not UTF-16 halves', () => {
    const name = normalizeShopName('☕'.repeat(30) + '😀'.repeat(30))!;
    expect(Array.from(name)).toHaveLength(SHOP_NAME_MAX_LENGTH);
  });

  it('refuses a blank name so the old one stays', () => {
    expect(normalizeShopName('   ')).toBeNull();
    expect(normalizeShopName('')).toBeNull();
  });
});
