// Layout analysis: walking paths, comfort and seats. Ported from the prototype's analyze().
// Final GDD §4.4 and §9.2. Row 0 is the back wall with the counter; the door is on the street row.
import { ITEMS, SHIFT } from '@afecto/data';
import { doorIndex, type Grid } from './grid';

export interface Layout {
  /** Free cells reachable from the door (the door included). */
  reach: Set<number>;
  /** True when a path reaches the row in front of the counter. */
  pathOk: boolean;
  /** Total comfort, plus the Golden machine's bonus. */
  comfort: number;
  /** Seats guests can reach. */
  seats: number;
  /** Cells holding a reachable seating item, in ascending order. */
  active: number[];
  /** Cells holding seating no path reaches. */
  blocked: number[];
  /** True when a pastry display is placed. */
  pastry: boolean;
}

/** Orthogonal neighbours of a cell, excluding the back-wall row. */
export function neighbours(i: number, n: number): number[] {
  const r = Math.floor(i / n);
  const c = i % n;
  const out: number[] = [];
  for (const [a, b] of [
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ] as const) {
    if (a >= 1 && a < n && b >= 0 && b < n) out.push(a * n + b);
  }
  return out;
}

export function analyzeLayout(grid: Grid, golden: boolean): Layout {
  const { n, cells } = grid;
  const door = doorIndex(n);
  const reach = new Set([door]);
  const stack = [door];
  while (stack.length) {
    const i = stack.pop()!;
    for (const j of neighbours(i, n)) {
      if (!reach.has(j) && !cells[j]) {
        reach.add(j);
        stack.push(j);
      }
    }
  }
  let pathOk = false;
  for (let c = 0; c < n; c++) if (reach.has(n + c)) pathOk = true;

  let comfort = golden ? SHIFT.goldenComfort : 0;
  let seats = 0;
  let pastry = false;
  const active: number[] = [];
  const blocked: number[] = [];
  cells.forEach((id, i) => {
    if (!id) return;
    const item = ITEMS[id];
    comfort += item.comfort;
    if (id === 'pastry') pastry = true;
    if (item.seats) {
      if (neighbours(i, n).some((j) => reach.has(j))) {
        active.push(i);
        seats += item.seats;
      } else blocked.push(i);
    }
  });
  return { reach, pathOk, comfort, seats, active, blocked, pastry };
}
