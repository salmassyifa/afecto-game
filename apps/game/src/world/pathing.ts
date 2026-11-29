// Breadth-first walking over free tiles and the guest queue spots. Final GDD §9.2.
// Ported from the prototype's bfs and queueSpot. The rules stay in @afecto/core; this only
// decides where the animated figures walk.
import { doorIndex, neighbours, type Grid } from '@afecto/core';

/** Shortest walk from one cell to another over free tiles in rows 1+, or null. The target may be occupied. */
export function bfs(grid: Grid, from: number, to: number): number[] | null {
  if (from === to) return [to];
  const { n, cells } = grid;
  const prev = new Map<number, number>([[from, -1]]);
  const q = [from];
  const ok = (i: number): boolean => i === to || (Math.floor(i / n) >= 1 && !cells[i]);
  while (q.length) {
    const i = q.shift()!;
    for (const j of neighbours(i, n)) {
      if (prev.has(j) || !ok(j)) continue;
      prev.set(j, i);
      if (j === to) {
        const p = [j];
        let k = i;
        while (k !== -1) {
          p.unshift(k);
          k = prev.get(k)!;
        }
        return p;
      }
      q.push(j);
    }
  }
  return null;
}

/**
 * A free reachable cell in the row in front of the counter, nearest the centre, not already taken.
 * Falls back to any reachable cell nearest the counter, then the door.
 */
export function queueSpot(
  n: number,
  reach: ReadonlySet<number>,
  used: readonly number[],
  cx: (i: number) => number,
  cz: (i: number) => number,
  queueCentreX: number,
): number {
  const front: number[] = [];
  for (let c = 0; c < n; c++) {
    const i = n + c;
    if (reach.has(i) && !used.includes(i)) front.push(i);
  }
  front.sort((x, y) => Math.abs(cx(x) - queueCentreX) - Math.abs(cx(y) - queueCentreX));
  if (front[0] !== undefined) return front[0];
  const door = doorIndex(n);
  const any = [...reach]
    .filter((i) => !used.includes(i) && i !== door)
    .sort((x, y) => cz(x) - cz(y));
  return any[0] ?? door;
}
