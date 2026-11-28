// Seeded randomness. Every random choice in a shift must come from here (RFC §5),
// so the server can replay the shift from its seed and the player's input log.

/** FNV-1a string hash mapped into the Lehmer RNG seed range [1, 2^31 - 2]. Same as the prototype. */
export function hashSeed(str: string): number {
  let h = 2166136261;
  for (const c of str) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 2147483646) + 1;
}

export type Rng = () => number;

/** Park–Miller "minimal standard" generator, identical to the prototype's rng(). Returns values in (0, 1). */
export function createRng(seed: number): Rng {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const randRange = (rng: Rng, a: number, b: number): number => a + rng() * (b - a);

export function pick<T>(rng: Rng, list: readonly T[]): T {
  if (list.length === 0) throw new Error('pick() from an empty list');
  return list[Math.floor(rng() * list.length)]!;
}
