// Player save state. Shape matches the prototype's localStorage save (key afecto-brew-bond-v2)
// so an existing prototype save can be imported on first sign-in (RFC §10 step 4).
import type { StaffId } from '@afecto/data';
import { cellIndex, createGrid, type Grid } from './grid';
import { weekKey } from './week';

export const SAVE_VERSION = 2;
export const PROTOTYPE_SAVE_KEY = 'afecto-brew-bond-v2';

export interface GameState {
  v: typeof SAVE_VERSION;
  name: string;
  xp: number;
  coins: number;
  tier: number;
  grid: Grid;
  staff: Partial<Record<StaffId, number>>;
  week: number;
  weekId: string;
  dayId: string;
  sat: number[];
  boost: number;
  boostUntil: number;
  golden: boolean;
  receipts: string[];
  receiptsToday: number;
  likes: string[];
  story: number;
  blogger: boolean;
  bloggerDone: boolean;
  shifts: number;
  lastWeek: unknown;
  best: number;
}

export function freshState(now: Date): GameState {
  const grid = createGrid(4);
  grid.cells[cellIndex(2, 0, 4)] = 'table';
  grid.cells[cellIndex(2, 3, 4)] = 'plant';
  grid.cells[cellIndex(1, 3, 4)] = 'stool';
  return {
    v: SAVE_VERSION,
    name: 'My Afecto',
    xp: 0,
    coins: 150,
    tier: 0,
    grid,
    staff: {},
    week: 0,
    weekId: weekKey(now),
    dayId: '',
    sat: [],
    boost: 0,
    boostUntil: 0,
    golden: false,
    receipts: [],
    receiptsToday: 0,
    likes: [],
    story: -1,
    blogger: false,
    bloggerDone: false,
    shifts: 0,
    lastWeek: null,
    best: 0,
  };
}
