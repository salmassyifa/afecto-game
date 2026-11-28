// Levels and XP, Final GDD §4.1. Ported from the prototype's need/lvInfo/lvStart.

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
