// Levels, XP, level-up unlocks and the Story sheet, Final GDD §2 and §4.1.
// Ported from the prototype's need/lvInfo/lvStart/addXP and sStory.
import {
  DRINKS,
  SHIFT,
  SHOP_NAME_MAX_LENGTH,
  STAFF,
  STORY,
  TIERS,
  type StaffId,
} from '@afecto/data';
import type { GameState } from './state';

export const MAX_LEVEL = 30;

/** XP needed to go from level n to n + 1. */
export const xpToNext = (n: number): number => Math.round(100 * Math.pow(1.1, n - 1));

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  into: number;
  /** XP needed for the next level (0 at max level). */
  need: number;
}

export function levelInfo(xp: number): LevelInfo {
  let level = 1;
  let acc = 0;
  while (level < MAX_LEVEL && xp >= acc + xpToNext(level)) {
    acc += xpToNext(level);
    level++;
  }
  return { level, into: xp - acc, need: level < MAX_LEVEL ? xpToNext(level) : 0 };
}

/** Total XP at which a level starts. */
export function levelStartXp(level: number): number {
  let total = 0;
  for (let i = 1; i < level; i++) total += xpToNext(i);
  return total;
}

/** What a level-up unlocked (GDD §4.1). Names and ids come from packages/data. */
export interface LevelUnlocks {
  /** Names of drinks whose unlock level was passed. */
  drinks: string[];
  /** Staff roles whose unlock level was passed. */
  staff: StaffId[];
  /** Indexes into TIERS of expansions whose level was passed (the Kiosk is never an expansion). */
  tiers: number[];
}

/** Result of gaining XP across one or more levels. Serialisable. */
export interface LevelUp {
  from: number;
  to: number;
  unlocked: LevelUnlocks;
  /** Index into STORY of the chapter whose card replaces the level-up card, or null. */
  chapter: number | null;
  /** True when the Food Blogger is now guaranteed: level 6 was reached and they were not yet served. */
  blogger: boolean;
}

/** Everything unlocked by going from level `from` up to level `to`. */
export function unlocksBetween(from: number, to: number): LevelUnlocks {
  const passed = (level: number) => level > from && level <= to;
  return {
    drinks: DRINKS.filter((d) => passed(d.unlockLevel)).map((d) => d.name),
    staff: STAFF.filter((r) => passed(r.unlockLevel)).map((r) => r.id),
    tiers: TIERS.flatMap((t, i) => (i > 0 && passed(t.unlockLevel) ? [i] : [])),
  };
}

/**
 * The level-up that gaining XP causes, or null when the level does not change (GDD §4.1).
 * A chapter level shows its story card instead of the level-up card: the last chapter passed wins.
 * The prologue (index 0) is never a level-up card.
 */
export function levelUpBetween(
  beforeXp: number,
  afterXp: number,
  bloggerDone: boolean,
): LevelUp | null {
  const from = levelInfo(beforeXp).level;
  const to = levelInfo(afterXp).level;
  if (to <= from) return null;
  let chapter: number | null = null;
  STORY.forEach((c, i) => {
    if (i > 0 && c.level > from && c.level <= to) chapter = i;
  });
  return {
    from,
    to,
    unlocked: unlocksBetween(from, to),
    chapter,
    blogger: from < SHIFT.bloggerLevel && to >= SHIFT.bloggerLevel && !bloggerDone,
  };
}

/**
 * Adds XP to a save. Returns the new save and the level-up, if any. A chapter card updates
 * `story`; reaching level 6 before serving the Food Blogger guarantees their visit (GDD §4.8).
 */
export function applyXp(
  state: GameState,
  xp: number,
): { state: GameState; levelUp: LevelUp | null } {
  const levelUp = levelUpBetween(state.xp, state.xp + xp, state.bloggerDone);
  return {
    state: {
      ...state,
      xp: state.xp + xp,
      story: levelUp?.chapter ?? state.story,
      blogger: state.blogger || (levelUp?.blogger ?? false),
    },
    levelUp,
  };
}

/** One chapter on the Story sheet. */
export interface ChapterView {
  index: number;
  level: number;
  title: string;
  text: string;
  goal: string;
  /** The player has reached this chapter's level, so its text is shown. */
  open: boolean;
  /** The latest open chapter: marked "you are here". */
  current: boolean;
}

/** The Story sheet's chapters for a player level, with the current one marked (GDD §2). */
export function storyChapters(level: number): ChapterView[] {
  return STORY.map((c, index) => {
    const open = level >= c.level;
    const next = STORY[index + 1];
    return { index, ...c, open, current: open && (!next || level < next.level) };
  });
}

/**
 * Normalises a shop name typed on the Story sheet: trimmed, cut to SHOP_NAME_MAX_LENGTH characters
 * (whole characters, not UTF-16 halves). Returns null when nothing is left, so the old name stays.
 */
export function normalizeShopName(raw: string): string | null {
  const name = Array.from(raw.trim()).slice(0, SHOP_NAME_MAX_LENGTH).join('');
  return name || null;
}
