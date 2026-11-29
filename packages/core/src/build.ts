// Build, Decor and expansion rules as validated, pure actions. Ported from the prototype's
// place() and expand(); Final GDD §4.3 and §4.4. Each action takes the save and returns a new
// save or a stable reason code, so the server can replay purchases (RFC §5 step 6).
import { ITEMS, REMOVE_REFUND, TIERS, type ItemId } from '@afecto/data';
import { cellIndex, createGrid, doorIndex } from './grid';
import { levelInfo } from './levels';
import { applyStaffAction, type StaffAction, type StaffReason } from './staff';
import type { GameState } from './state';

/** Facts about the session that the save alone cannot tell. */
export interface ShopContext {
  /** True while a shift is running or paused: nothing may be built, hired or expanded. */
  shiftOpen: boolean;
}

/** Outcome of an action: the new save, or why it was refused. The input save is never changed. */
export type ShopResult<R extends string> =
  { ok: true; state: GameState } | { ok: false; reason: R };

export type BuildAction =
  | { type: 'place'; cell: number; item: ItemId }
  | { type: 'remove'; cell: number }
  | { type: 'expand' };

export type BuildReason =
  | 'shift-open'
  | 'out-of-range'
  | 'counter-or-door'
  | 'unknown-item'
  | 'item-locked'
  | 'cell-occupied'
  | 'cell-empty'
  | 'not-enough-coins'
  | 'bad-grid'
  | 'max-tier'
  | 'level-too-low';

/** Every action a purchase screen can send. */
export type ShopAction = BuildAction | StaffAction;
export type ShopReason = BuildReason | StaffReason;

/** Checks a floor cell the player may build on: inside the grid, not the counter row or the door. */
function checkCell(state: GameState, cell: number): BuildReason | null {
  const { n } = state.grid;
  if (!Number.isInteger(cell) || cell < 0 || cell >= n * n) return 'out-of-range';
  if (cell < n || cell === doorIndex(n)) return 'counter-or-door';
  return null;
}

/** Places an item on an empty floor tile for its cost (GDD §4.4). */
export function placeItem(
  state: GameState,
  cell: number,
  item: ItemId,
  ctx: ShopContext,
): ShopResult<BuildReason> {
  if (ctx.shiftOpen) return { ok: false, reason: 'shift-open' };
  const bad = checkCell(state, cell);
  if (bad) return { ok: false, reason: bad };
  const def = Object.hasOwn(ITEMS, item) ? ITEMS[item] : undefined;
  if (!def) return { ok: false, reason: 'unknown-item' };
  if (def.minTier > state.tier) return { ok: false, reason: 'item-locked' };
  if (state.grid.cells[cell]) return { ok: false, reason: 'cell-occupied' };
  if (state.coins < def.cost) return { ok: false, reason: 'not-enough-coins' };
  const cells = [...state.grid.cells];
  cells[cell] = item;
  return {
    ok: true,
    state: { ...state, coins: state.coins - def.cost, grid: { n: state.grid.n, cells } },
  };
}

/** Removes an item and refunds half its cost, rounded down (GDD §4.4). */
export function removeItem(
  state: GameState,
  cell: number,
  ctx: ShopContext,
): ShopResult<BuildReason> {
  if (ctx.shiftOpen) return { ok: false, reason: 'shift-open' };
  const bad = checkCell(state, cell);
  if (bad) return { ok: false, reason: bad };
  const id = state.grid.cells[cell];
  if (!id) return { ok: false, reason: 'cell-empty' };
  const cells = [...state.grid.cells];
  cells[cell] = '';
  return {
    ok: true,
    state: {
      ...state,
      coins: state.coins + Math.floor(ITEMS[id].cost * REMOVE_REFUND),
      grid: { n: state.grid.n, cells },
    },
  };
}

/**
 * Moves the shop to the next tier (GDD §4.3). Needs the tier's level and fee. Every item keeps its
 * row and column; one that would land on the new door is refunded in full.
 */
export function expandShop(state: GameState, ctx: ShopContext): ShopResult<BuildReason> {
  if (ctx.shiftOpen) return { ok: false, reason: 'shift-open' };
  const { n, cells } = state.grid;
  if (n !== TIERS[state.tier]?.gridSize || cells.length !== n * n)
    return { ok: false, reason: 'bad-grid' };
  const next = TIERS[state.tier + 1];
  if (!next) return { ok: false, reason: 'max-tier' };
  if (levelInfo(state.xp).level < next.unlockLevel) return { ok: false, reason: 'level-too-low' };
  if (state.coins < next.fee) return { ok: false, reason: 'not-enough-coins' };

  const old = state.grid;
  const grid = createGrid(next.gridSize);
  const door = doorIndex(next.gridSize);
  let refund = 0;
  old.cells.forEach((id, i) => {
    if (!id) return;
    const j = cellIndex(Math.floor(i / old.n), i % old.n, next.gridSize);
    if (j === door) refund += ITEMS[id].cost;
    else grid.cells[j] = id;
  });
  return {
    ok: true,
    state: { ...state, coins: state.coins - next.fee + refund, tier: state.tier + 1, grid },
  };
}

/** Applies any purchase action; the one entry point for server-side checks. */
export function applyShopAction(
  state: GameState,
  action: ShopAction,
  ctx: ShopContext,
): ShopResult<ShopReason> {
  switch (action.type) {
    case 'place':
      return placeItem(state, action.cell, action.item, ctx);
    case 'remove':
      return removeItem(state, action.cell, ctx);
    case 'expand':
      return expandShop(state, ctx);
    case 'hire':
    case 'fire':
      return applyStaffAction(state, action, ctx);
  }
}
