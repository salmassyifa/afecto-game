import { describe, expect, it } from 'vitest';
import { ITEMS, REMOVE_REFUND, SHIFT, TIERS, type ItemId } from '@afecto/data';
import {
  analyzeLayout,
  applyShopAction,
  cellIndex,
  createGrid,
  doorIndex,
  expandShop,
  freshState,
  levelStartXp,
  placeItem,
  removeItem,
  type GameState,
  type ShopContext,
} from '../src';

const CLOSED: ShopContext = { shiftOpen: false };
const OPEN: ShopContext = { shiftOpen: true };

function save(over: Partial<GameState> = {}): GameState {
  return { ...freshState(new Date(2026, 10, 28)), ...over };
}

/** An empty shop of the given tier, with plenty of coins. */
function emptyShop(tier: number, coins = 100_000): GameState {
  return save({ tier, coins, grid: createGrid(TIERS[tier]!.gridSize) });
}

function ok(r: { ok: boolean }): asserts r is { ok: true; state: GameState } {
  expect(r.ok).toBe(true);
}

const KIOSK_FREE_CELL = cellIndex(1, 1, 4);

describe('placing items (GDD §4.4)', () => {
  it('places an item on a free floor tile for its cost', () => {
    const s = save();
    const r = placeItem(s, KIOSK_FREE_CELL, 'lamp', CLOSED);
    ok(r);
    expect(r.state.grid.cells[KIOSK_FREE_CELL]).toBe('lamp');
    expect(r.state.coins).toBe(s.coins - ITEMS.lamp.cost);
  });

  it('does not change the input save', () => {
    const s = save();
    const before = JSON.stringify(s);
    placeItem(s, KIOSK_FREE_CELL, 'lamp', CLOSED);
    removeItem(s, cellIndex(2, 0, 4), CLOSED);
    expandShop(s, CLOSED);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('refuses the counter row and the door tile', () => {
    const s = save();
    for (let c = 0; c < 4; c++)
      expect(placeItem(s, c, 'lamp', CLOSED)).toEqual({ ok: false, reason: 'counter-or-door' });
    expect(placeItem(s, doorIndex(4), 'lamp', CLOSED)).toEqual({
      ok: false,
      reason: 'counter-or-door',
    });
    expect(removeItem(s, doorIndex(4), CLOSED)).toEqual({ ok: false, reason: 'counter-or-door' });
  });

  it('refuses cells outside the grid', () => {
    expect(placeItem(save(), 16, 'lamp', CLOSED)).toEqual({ ok: false, reason: 'out-of-range' });
    expect(placeItem(save(), -1, 'lamp', CLOSED)).toEqual({ ok: false, reason: 'out-of-range' });
    expect(placeItem(save(), 5.5, 'lamp', CLOSED)).toEqual({ ok: false, reason: 'out-of-range' });
  });

  it('refuses an item id that does not exist', () => {
    const r = placeItem(save(), KIOSK_FREE_CELL, 'toString' as ItemId, CLOSED);
    expect(r).toEqual({ ok: false, reason: 'unknown-item' });
  });

  it('refuses every build, remove and expand while a shift is open', () => {
    const s = save({ coins: 100_000, xp: levelStartXp(5) });
    expect(placeItem(s, KIOSK_FREE_CELL, 'lamp', OPEN)).toEqual({
      ok: false,
      reason: 'shift-open',
    });
    expect(removeItem(s, cellIndex(2, 0, 4), OPEN)).toEqual({ ok: false, reason: 'shift-open' });
    expect(expandShop(s, OPEN)).toEqual({ ok: false, reason: 'shift-open' });
  });

  it('refuses when the player cannot afford the item', () => {
    const s = save({ coins: ITEMS.lamp.cost - 1 });
    expect(placeItem(s, KIOSK_FREE_CELL, 'lamp', CLOSED)).toEqual({
      ok: false,
      reason: 'not-enough-coins',
    });
    expect(placeItem(save({ coins: ITEMS.lamp.cost }), KIOSK_FREE_CELL, 'lamp', CLOSED).ok).toBe(
      true,
    );
  });

  it('refuses an occupied cell', () => {
    expect(placeItem(save(), cellIndex(2, 0, 4), 'lamp', CLOSED)).toEqual({
      ok: false,
      reason: 'cell-occupied',
    });
  });

  it('gates every item by tier (GDD §4.4, §13)', () => {
    for (const item of Object.values(ITEMS)) {
      for (let tier = 0; tier < TIERS.length; tier++) {
        const r = placeItem(
          emptyShop(tier),
          cellIndex(1, 0, TIERS[tier]!.gridSize),
          item.id,
          CLOSED,
        );
        if (tier >= item.minTier) expect(r.ok).toBe(true);
        else expect(r).toEqual({ ok: false, reason: 'item-locked' });
      }
    }
  });
});

describe('removing items (GDD §4.4)', () => {
  it('refunds 50% of the cost, rounded down', () => {
    const s = save();
    const r = removeItem(s, cellIndex(2, 0, 4), CLOSED);
    ok(r);
    expect(r.state.grid.cells[cellIndex(2, 0, 4)]).toBe('');
    expect(r.state.coins).toBe(s.coins + Math.floor(ITEMS.table.cost * REMOVE_REFUND));
  });

  it('rounds an odd refund down', () => {
    const grid = createGrid(4);
    grid.cells[KIOSK_FREE_CELL] = 'lamp';
    expect(ITEMS.lamp.cost % 2).toBe(1);
    const r = removeItem(save({ grid, coins: 0 }), KIOSK_FREE_CELL, CLOSED);
    ok(r);
    expect(r.state.coins).toBe(Math.floor(ITEMS.lamp.cost / 2));
  });

  it('refuses an empty cell', () => {
    expect(removeItem(save(), KIOSK_FREE_CELL, CLOSED)).toEqual({
      ok: false,
      reason: 'cell-empty',
    });
  });
});

describe('walking path (GDD §4.4, §9.2)', () => {
  it('finds a path from the door to the counter row by breadth-first search', () => {
    const l = analyzeLayout(createGrid(4), false);
    expect(l.pathOk).toBe(true);
    expect(l.reach.has(doorIndex(4))).toBe(true);
  });

  it('finds the way around obstacles', () => {
    const grid = createGrid(6);
    // A wall across row 3 with a gap at column 5 forces a detour.
    for (let c = 0; c < 5; c++) grid.cells[cellIndex(3, c, 6)] = 'lamp';
    const l = analyzeLayout(grid, false);
    expect(l.pathOk).toBe(true);
    expect(l.reach.has(cellIndex(3, 5, 6))).toBe(true);
  });

  it('flags a blocked path, which costs speed and patience', () => {
    const grid = createGrid(4);
    for (let c = 0; c < 4; c++) grid.cells[cellIndex(2, c, 4)] = 'lamp';
    expect(analyzeLayout(grid, false).pathOk).toBe(false);
    // GDD §4.4: 40% slower service, 33% shorter patience.
    expect(SHIFT.staff.noPathSpeed).toBeCloseTo(1 - 0.4, 10);
    expect(SHIFT.patience.noPath).toBeCloseTo(1 - 0.33, 10);
  });

  it('a placement that seals the shop turns the path flag off', () => {
    const grid = createGrid(4);
    for (let c = 0; c < 3; c++) grid.cells[cellIndex(2, c, 4)] = 'lamp';
    const s = save({ grid, coins: 1000 });
    expect(analyzeLayout(s.grid, false).pathOk).toBe(true);
    const r = placeItem(s, cellIndex(2, 3, 4), 'lamp', CLOSED);
    ok(r);
    expect(analyzeLayout(r.state.grid, false).pathOk).toBe(false);
  });
});

describe('seats and comfort (GDD §4.4)', () => {
  it('a seat item with no free path tile beside it gives no seats', () => {
    const grid = createGrid(6);
    const corner = cellIndex(5, 0, 6);
    grid.cells[corner] = 'table';
    grid.cells[cellIndex(4, 0, 6)] = 'lamp';
    grid.cells[cellIndex(5, 1, 6)] = 'lamp';
    const l = analyzeLayout(grid, false);
    expect(l.seats).toBe(0);
    expect(l.blocked).toEqual([corner]);
    expect(l.active).toEqual([]);
  });

  it('a seat item beside a reachable tile gives its seats', () => {
    const grid = createGrid(4);
    grid.cells[cellIndex(2, 0, 4)] = 'table';
    const l = analyzeLayout(grid, false);
    expect(l.seats).toBe(ITEMS.table.seats);
    expect(l.active).toEqual([cellIndex(2, 0, 4)]);
  });

  it('comfort is the sum of the placed items plus the Golden machine bonus', () => {
    const grid = createGrid(6);
    const ids: ItemId[] = ['table', 'lamp', 'art', 'plant'];
    ids.forEach((id, i) => (grid.cells[cellIndex(2, i, 6)] = id));
    const sum = ids.reduce((a, id) => a + ITEMS[id].comfort, 0);
    expect(analyzeLayout(grid, false).comfort).toBe(sum);
    expect(analyzeLayout(grid, true).comfort).toBe(sum + 15);
    expect(SHIFT.goldenComfort).toBe(15);
  });
});

describe('expansion (GDD §4.3)', () => {
  const ready = (over: Partial<GameState> = {}) =>
    save({ xp: levelStartXp(TIERS[1]!.unlockLevel), coins: TIERS[1]!.fee, ...over });

  it('needs the next tier level', () => {
    const r = expandShop(ready({ xp: levelStartXp(TIERS[1]!.unlockLevel) - 1 }), CLOSED);
    expect(r).toEqual({ ok: false, reason: 'level-too-low' });
  });

  it('needs the fee', () => {
    expect(expandShop(ready({ coins: TIERS[1]!.fee - 1 }), CLOSED)).toEqual({
      ok: false,
      reason: 'not-enough-coins',
    });
  });

  it('has no tier beyond the last', () => {
    const last = TIERS.length - 1;
    expect(expandShop(emptyShop(last), CLOSED)).toEqual({ ok: false, reason: 'max-tier' });
  });

  it('charges the fee, bumps the tier and grows the grid', () => {
    const s = ready();
    const r = expandShop(s, CLOSED);
    ok(r);
    expect(r.state.tier).toBe(1);
    expect(r.state.coins).toBe(s.coins - TIERS[1]!.fee);
    expect(r.state.grid.n).toBe(TIERS[1]!.gridSize);
    expect(r.state.grid.cells).toHaveLength(TIERS[1]!.gridSize ** 2);
  });

  it('keeps every item in the same row and column', () => {
    const s = ready();
    const r = expandShop(s, CLOSED);
    ok(r);
    const old = s.grid;
    const n = r.state.grid.n;
    old.cells.forEach((id, i) => {
      if (id) expect(r.state.grid.cells[cellIndex(Math.floor(i / old.n), i % old.n, n)]).toBe(id);
    });
    expect(r.state.grid.cells.filter(Boolean)).toHaveLength(old.cells.filter(Boolean).length);
  });

  it('keeps items through every tier step', () => {
    let s = save({ coins: 1_000_000, xp: levelStartXp(30) });
    for (let t = 1; t < TIERS.length; t++) {
      const r = expandShop(s, CLOSED);
      ok(r);
      s = r.state;
      expect(s.grid.n).toBe(TIERS[t]!.gridSize);
      expect(s.grid.cells.filter(Boolean).sort()).toEqual(['plant', 'stool', 'table']);
    }
  });

  it('refuses a grid that does not match its tier or its cell count', () => {
    // The door-refund branch (GDD §4.3) is unreachable with the real TIERS: the new door row is
    // always beyond every old row. Mismatched grids must be refused before any cell is moved.
    const wide = createGrid(12);
    wide.cells[cellIndex(5, 3, 12)] = 'sofa';
    expect(expandShop(ready({ grid: wide }), CLOSED)).toEqual({ ok: false, reason: 'bad-grid' });
    const short = { n: 4, cells: createGrid(4).cells.slice(1) };
    expect(expandShop(ready({ grid: short }), CLOSED)).toEqual({ ok: false, reason: 'bad-grid' });
  });
});

describe('purchase actions', () => {
  it('dispatches a serialisable action the same as the direct call', () => {
    const s = save();
    const action = JSON.parse(
      JSON.stringify({ type: 'place', cell: KIOSK_FREE_CELL, item: 'lamp' }),
    );
    expect(applyShopAction(s, action, CLOSED)).toEqual(
      placeItem(s, KIOSK_FREE_CELL, 'lamp', CLOSED),
    );
    expect(applyShopAction(s, { type: 'remove', cell: 8 }, CLOSED)).toEqual(
      removeItem(s, 8, CLOSED),
    );
    expect(applyShopAction(s, { type: 'expand' }, CLOSED)).toEqual(expandShop(s, CLOSED));
    expect(applyShopAction(s, { type: 'hire', role: 'cashier' }, OPEN)).toEqual({
      ok: false,
      reason: 'shift-open',
    });
  });
});
