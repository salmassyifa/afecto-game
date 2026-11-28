// Shop floor grid, Final GDD §9.2. 1 unit = 1 m = 1 tile, +Y up, +Z toward the street.
import type { ItemId } from '@afecto/data';

export type Cell = ItemId | '';

export interface Grid {
  n: number;
  cells: Cell[];
}

export const cellIndex = (row: number, col: number, n: number): number => row * n + col;

/** The door sits in the middle of the street-side row. */
export const doorIndex = (n: number): number => cellIndex(n - 1, Math.floor(n / 2), n);

export function createGrid(n: number): Grid {
  return { n, cells: Array<Cell>(n * n).fill('') };
}

/** World-space centre of a cell: x = (i mod n) − (n−1)/2, z = floor(i / n) − (n−1)/2. */
export function cellToWorld(i: number, n: number): { x: number; z: number } {
  const half = (n - 1) / 2;
  return { x: (i % n) - half, z: Math.floor(i / n) - half };
}
