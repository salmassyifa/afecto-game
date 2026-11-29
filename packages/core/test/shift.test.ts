import { describe, expect, it } from 'vitest';
import { DRINKS, SHIFT, type StaffId } from '@afecto/data';
import {
  SHIFT_TICKS,
  act,
  analyzeLayout,
  applyShiftResult,
  arrivalInterval,
  canSpawn,
  createGrid,
  createShift,
  cupMatches,
  earnings,
  freshState,
  guestPatience,
  levelStartXp,
  patienceBase,
  replayShift,
  seatedTime,
  serveXp,
  staffWages,
  stars,
  unlockedDrinks,
  step,
  type GameState,
  type Shift,
  type ShiftEvent,
  type ShiftInput,
} from '../src';

// The starting Kiosk (GDD §4.4): stool at cell 7, table at 8, plant at 11. 3 seats, comfort 7.
const KIOSK = { stool: 7, table: 8 } as const;
const OPTS = { seed: 12345, receiptBoost: false };

function save(over: Partial<GameState> = {}): GameState {
  return { ...freshState(new Date(2026, 10, 28)), ...over };
}

/** A 6×6 shop with three tables (6 seats) on row 4, clear of the path. */
function roomy(): GameState {
  const grid = createGrid(6);
  for (const c of [24, 26, 28]) grid.cells[c] = 'table';
  return save({ grid, tier: 1 });
}

/** A shop with no seating at all. */
function bare(): GameState {
  return save({ grid: createGrid(4) });
}

/** Steps until `pred` holds or the shift closes; returns every event seen. */
function runUntil(s: Shift, pred: (s: Shift) => boolean): ShiftEvent[] {
  const events: ShiftEvent[] = [];
  while (!s.closed && !pred(s)) events.push(...step(s));
  return events;
}

/** Brews the selected guest's drink and serves it. */
function serveSelected(s: Shift): ShiftEvent[] {
  const g = s.queue.find((x) => x.id === s.selected)!;
  const ev: ShiftEvent[] = [];
  for (const ing of g.drink.recipe) ev.push(...act(s, 'add', ing));
  ev.push(...act(s, 'serve'));
  return ev;
}

describe('ticks, pause and close (GDD §4.5, §4.9)', () => {
  it('runs 600 ticks of 100 ms and then closes', () => {
    const s = createShift(save(), OPTS);
    expect(SHIFT_TICKS).toBe(600);
    let steps = 0;
    while (!s.closed) {
      step(s);
      steps++;
    }
    expect(steps).toBe(600);
    expect(s.result!.ticks).toBe(600);
    step(s);
    expect(s.tick).toBe(600);
  });

  it('stops the clock and patience while paused, and resumes', () => {
    const s = createShift(save(), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    const tick = s.tick;
    const left = s.queue[0]!.left;
    expect(act(s, 'pause')).toContainEqual({ type: 'paused' });
    for (let i = 0; i < 50; i++) step(s);
    expect(s.tick).toBe(tick);
    expect(s.queue[0]!.left).toBe(left);
    act(s, 'add', 'shot');
    act(s, 'serve');
    expect(s.cup).toEqual([]);
    expect(s.served).toBe(0);
    act(s, 'resume');
    step(s);
    expect(s.tick).toBe(tick + 1);
    expect(s.queue[0]!.left).toBeLessThan(left);
  });

  it('closing early prorates wages', () => {
    const staff: Partial<Record<StaffId, number>> = { cashier: 1, busser: 1 };
    expect(staffWages(staff)).toBe(25);
    const s = createShift(save({ staff }), OPTS);
    for (let i = 0; i < 300; i++) step(s);
    act(s, 'pause');
    act(s, 'close');
    expect(s.result).toMatchObject({ ticks: 300, wages: 13 });
    const full = createShift(save({ staff }), OPTS);
    runUntil(full, () => false);
    expect(full.result!.wages).toBe(25);
  });
});

describe('arrivals and queue (GDD §4.6)', () => {
  it('interval is max(1.2, 4.2 − 0.55 × popularity)', () => {
    expect(arrivalInterval(1)).toBeCloseTo(3.65, 10);
    expect(arrivalInterval(5)).toBeCloseTo(1.45, 10);
    expect(arrivalInterval(6)).toBe(1.2);
  });

  it('jitters each interval by ±20%', () => {
    const s = createShift(roomy(), OPTS);
    const ratios: number[] = [];
    while (!s.closed) {
      const before = s.nextArrival;
      step(s);
      // A roll happened when the timer jumped up; popularity is unchanged since the roll.
      if (s.nextArrival > before) ratios.push(s.nextArrival / arrivalInterval(stars(s)));
    }
    expect(ratios.length).toBeGreaterThan(10);
    for (const r of ratios) {
      expect(r).toBeGreaterThanOrEqual(0.8);
      expect(r).toBeLessThanOrEqual(1.2);
    }
    expect(Math.min(...ratios)).toBeLessThan(0.9);
    expect(Math.max(...ratios)).toBeGreaterThan(1.1);
  });

  it('the first guest arrives about 0.4 s after opening', () => {
    const s = createShift(save(), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    expect(s.tick).toBeGreaterThanOrEqual(4);
    expect(s.tick).toBeLessThanOrEqual(5);
    expect(s.selected).toBe(s.queue[0]!.id);
  });

  it('queues at most 4, even with plenty of seats', () => {
    const s = createShift(roomy(), OPTS);
    let max = 0;
    while (!s.closed) {
      step(s);
      max = Math.max(max, s.queue.length);
    }
    expect(analyzeLayout(roomy().grid, false).seats).toBe(6);
    expect(max).toBe(4);
  });

  it('queues no more guests than free seats', () => {
    const s = createShift(save(), OPTS);
    let max = 0;
    while (!s.closed) {
      step(s);
      max = Math.max(max, s.queue.length);
    }
    expect(max).toBe(3);
  });

  it('always has room for one take-away guest', () => {
    const s = createShift(bare(), OPTS);
    expect(canSpawn(s)).toBe(true);
    let max = 0;
    while (!s.closed) {
      step(s);
      max = Math.max(max, s.queue.length);
    }
    expect(max).toBe(1);
    expect(s.lost).toBeGreaterThan(0);
  });
});

describe('patience (GDD §4.6)', () => {
  const ctx = { level: 1, cashier: false, manager: false, pathOk: true };

  it('base is max(12, 22 − 0.25 × level) with staff and path multipliers', () => {
    expect(patienceBase(ctx)).toBeCloseTo(21.75, 10);
    expect(patienceBase({ ...ctx, level: 30 })).toBeCloseTo(14.5, 10);
    expect(patienceBase({ ...ctx, level: 40 })).toBe(12);
    expect(patienceBase({ ...ctx, cashier: true })).toBeCloseTo(21.75 * 1.15, 10);
    expect(patienceBase({ ...ctx, manager: true })).toBeCloseTo(21.75 * 1.1, 10);
    expect(patienceBase({ ...ctx, pathOk: false })).toBeCloseTo(21.75 * 0.67, 10);
    expect(patienceBase({ level: 1, cashier: true, manager: true, pathOk: false })).toBeCloseTo(
      21.75 * 1.15 * 1.1 * 0.67,
      10,
    );
  });

  it('scales by drink complexity, adds 2 s, and VIPs get 15% less', () => {
    expect(guestPatience(20, 1, false)).toBeCloseTo(20 * 0.93 + 2, 10);
    expect(guestPatience(20, 5, false)).toBeCloseTo(20 * 1.25 + 2, 10);
    expect(guestPatience(20, 3, true)).toBeCloseTo(20 * 1.09 * 0.85 + 2, 10);
  });

  it('a guest who runs out leaves, counts as lost and lowers satisfaction', () => {
    const s = createShift(save(), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    const g = s.queue[0]!;
    expect(g.patience).toBeCloseTo(guestPatience(21.75, g.drink.recipe.length, false), 10);
    const spawned = s.tick;
    const ev = runUntil(s, (x) => x.lost > 0);
    expect(ev).toContainEqual({ type: 'guestOut', id: g.id, reason: 'slow' });
    expect(s.tick - spawned).toBe(Math.ceil(g.patience / SHIFT.tickS - 1e-9));
    expect(s.sat.at(-1)).toBe(0);
  });

  it('a VIP who runs out lowers the VIP boost', () => {
    const s = createShift(save({ blogger: true }), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    expect(s.queue[0]).toMatchObject({ vip: 'Food Blogger', blogger: true });
    expect(s.blogger).toBe(false);
    runUntil(s, (x) => x.lost > 0);
    expect(s.boost).toBeCloseTo(-0.25, 10);
    expect(s.blogger).toBe(true);
  });
});

describe('brewing and serving (GDD §3, §4.2, §4.7)', () => {
  it('matches the cup to the recipe ignoring order', () => {
    expect(cupMatches(['milk', 'foam', 'shot'], ['shot', 'milk', 'foam'])).toBe(true);
    expect(cupMatches(['shot', 'foam'], ['shot', 'milk', 'foam'])).toBe(false);
    expect(cupMatches(['shot', 'shot', 'milk'], ['shot', 'milk', 'milk'])).toBe(false);
  });

  it('the cup holds 6 layers, and locked ingredients are ignored', () => {
    const s = createShift(save(), OPTS);
    act(s, 'add', 'ice');
    expect(s.cup).toEqual([]);
    for (let i = 0; i < 8; i++) act(s, 'add', 'shot');
    expect(s.cup).toHaveLength(6);
    act(s, 'empty');
    expect(s.cup).toEqual([]);
  });

  it('a correct drink pays earnings, XP and seats the guest', () => {
    const s = createShift(save(), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    const g = s.queue[0]!;
    const ev = serveSelected(s);
    const served = ev.find((e) => e.type === 'served')!;
    expect(served).toMatchObject({ id: g.id, by: null, xp: serveXp(g.drink.recipe.length, false) });
    expect(s.revenue).toBe(served.type === 'served' ? served.earnings.total : -1);
    expect(s.served).toBe(1);
    expect(s.xp).toBe(10 + 3 * g.drink.recipe.length);
    expect(s.sat.at(-1)).toBe(1);
    expect(ev).toContainEqual(
      expect.objectContaining({
        type: 'guestSeat',
        id: g.id,
        seat: expect.objectContaining({ cell: KIOSK.stool }),
      }),
    );
    expect(s.queue).toHaveLength(0);
  });

  it('a wrong drink pays nothing and lowers popularity', () => {
    const s = createShift(save(), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    const g = s.queue[0]!;
    act(s, 'add', g.drink.recipe[0] === 'water' ? 'milk' : 'water');
    const ev = act(s, 'serve');
    expect(ev).toContainEqual({ type: 'guestOut', id: g.id, reason: 'wrong' });
    expect(s.revenue).toBe(0);
    expect(s.lost).toBe(1);
    expect(s.boost).toBeCloseTo(-0.1, 10);
    expect(s.sat.at(-1)).toBe(0);
    expect(s.cup).toEqual([]);
  });

  it('serves the selected guest, and select only picks queued guests', () => {
    const s = createShift(roomy(), OPTS);
    runUntil(s, (x) => x.queue.length >= 2);
    const second = s.queue[1]!;
    act(s, 'select', 999);
    expect(s.selected).toBe(s.queue[0]!.id);
    act(s, 'select', second.id);
    const ev = serveSelected(s);
    expect(ev).toContainEqual(expect.objectContaining({ type: 'served', id: second.id }));
  });

  it('a VIP served while green pays double and raises the boost', () => {
    const s = createShift(save({ blogger: true }), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    const ev = serveSelected(s);
    const served = ev.find((e) => e.type === 'served');
    expect(served?.type === 'served' && served.earnings.multiplier).toBe(2);
    expect(s.boost).toBeCloseTo(0.5, 10);
    expect(s.bloggerDone).toBe(true);
  });

  it('the receipt boost doubles earnings', () => {
    const a = createShift(save(), OPTS);
    const b = createShift(save(), { ...OPTS, receiptBoost: true });
    const seen: { price: number; p: number }[] = [];
    for (const s of [a, b]) {
      runUntil(s, (x) => x.queue.length > 0);
      const g = s.queue[0]!;
      seen.push({ price: g.drink.price, p: g.left / g.patience });
      serveSelected(s);
    }
    // Same seed and timing, so the same guest and patience: only the multiplier differs.
    expect(seen[0]).toEqual(seen[1]);
    const { price, p } = seen[0]!;
    const plain = { vip: false, golden: false, receiptBoost: false };
    expect(a.revenue).toBe(earnings(price, p, 7, plain).total);
    expect(b.revenue).toBe(earnings(price, p, 7, { ...plain, receiptBoost: true }).total);
    expect(earnings(price, p, 7, { ...plain, receiptBoost: true }).multiplier).toBe(2);
  });
});

describe('seating and clearing (GDD §4.6, §4.7)', () => {
  it('seated time is min(14, 5 + comfort/12) + 3', () => {
    expect(seatedTime(0)).toBe(8);
    expect(seatedTime(60)).toBe(13);
    expect(seatedTime(200)).toBe(17);
  });

  it('a seated guest leaves a used cup; the seat is free only once cleared', () => {
    const s = createShift(save(), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    serveSelected(s);
    const seat = s.seats.find((x) => x.cell === KIOSK.stool)!;
    expect(seat.state).toBe('occupied');
    expect(seat.timer).toBeCloseTo(seatedTime(7), 10);
    const start = s.tick;
    const ev = runUntil(s, () => seat.state === 'dirty');
    expect(s.tick - start).toBe(Math.ceil(seatedTime(7) / SHIFT.tickS));
    expect(ev).toContainEqual(expect.objectContaining({ type: 'standUp' }));
    for (let i = 0; i < 50 && !s.closed; i++) step(s);
    expect(seat.state).toBe('dirty');
    expect(act(s, 'clear', KIOSK.table)).toEqual([]);
    expect(act(s, 'clear', KIOSK.stool)).toContainEqual(
      expect.objectContaining({ type: 'cleared', by: 'player' }),
    );
    expect(seat.state).toBe('free');
  });

  it('the busser clears a used seat every 2 s', () => {
    const s = createShift(save({ staff: { busser: 1 } }), OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    serveSelected(s);
    const seat = s.seats.find((x) => x.cell === KIOSK.stool)!;
    runUntil(s, () => seat.state === 'dirty');
    const ev = runUntil(s, () => seat.state === 'free');
    expect(ev).toContainEqual(expect.objectContaining({ type: 'cleared', by: 'busser' }));
  });

  it('a Pastry Chef sells pastries as seated guests leave', () => {
    const s = createShift(save({ staff: { chef: 1, busser: 1 } }), { ...OPTS, seed: 7 });
    while (!s.closed) {
      if (s.queue.length && s.cup.length === 0) serveSelected(s);
      step(s);
    }
    expect(s.pastries).toBeGreaterThan(0);
  });
});

describe('staff during a shift (GDD §4.5)', () => {
  it('baristas leave the selected order to the player while it has others to take', () => {
    const s = createShift({ ...roomy(), staff: { senior: 1 } }, OPTS);
    expect(s.baristas).toMatchObject([{ role: 'senior', interval: 5, mistake: 0.02 }]);
    let checked = 0;
    while (!s.closed) {
      const selected = s.selected;
      const queued = s.queue.length;
      for (const e of step(s)) {
        if ((e.type === 'served' || e.type === 'wrong') && e.by) {
          expect(e.by).toBe('Senior barista');
          if (queued > 1) expect(e.id).not.toBe(selected);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('baristas take the selected order only when the player has an empty cup', () => {
    const s = createShift({ ...bare(), staff: { senior: 1 } }, OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    act(s, 'add', 'shot');
    const id = s.queue[0]!.id;
    for (let i = 0; i < 40 && s.queue[0]?.id === id; i++) step(s);
    expect(s.served + s.lost).toBe(0);
    act(s, 'empty');
    const ev = runUntil(s, (x) => x.served + x.lost > 0);
    expect(ev.some((e) => (e.type === 'served' || e.type === 'wrong') && e.id === id)).toBe(true);
  });

  it('barista serves earn half XP', () => {
    expect(serveXp(3, false)).toBe(19);
    expect(serveXp(3, true)).toBe(10);
  });
});

describe('closing (GDD §4.9, §5.1)', () => {
  it('reports guests served, revenue, wages and net', () => {
    const s = createShift(save({ staff: { cashier: 1 } }), OPTS);
    const all: ShiftEvent[] = [];
    while (!s.closed) {
      if (s.queue.length) all.push(...serveSelected(s));
      all.push(...step(s));
    }
    const r = s.result!;
    expect(r.served).toBeGreaterThan(5);
    expect(r.wages).toBe(15);
    expect(r.net).toBe(r.revenue - 15);
    const paid = all.reduce(
      (a, e) => a + (e.type === 'served' ? e.earnings.total : e.type === 'sale' ? e.coins : 0),
      0,
    );
    expect(r.revenue).toBe(paid);
    expect(all.at(-1)).toEqual({ type: 'closed', result: r });
  });

  it('net adds to the week, coins pay wages, and the VIP boost decays', () => {
    const state = save({ staff: { cashier: 1 }, week: 100, best: 10, boost: 0.5 });
    const r = replayShift(state, OPTS, []);
    const next = applyShiftResult(state, r);
    expect(next.week).toBe(100 + r.net);
    expect(next.coins).toBe(Math.max(0, state.coins + r.revenue - r.wages));
    expect(next.shifts).toBe(1);
    expect(next.best).toBe(Math.max(10, r.net));
    expect(next.boost).toBeCloseTo(r.boost * 0.7, 10);
  });

  it('coins never go negative', () => {
    const state = save({ coins: 0, grid: createGrid(4), staff: { manager: 1 } });
    const r = replayShift(state, OPTS, [[0, 'close']]);
    expect(applyShiftResult(state, r).coins).toBe(0);
  });
});

describe('level-ups during a shift', () => {
  it('triggers the Food Blogger on reaching level 6', () => {
    const state = save({ xp: levelStartXp(6) - 1 });
    const s = createShift(state, OPTS);
    runUntil(s, (x) => x.queue.length > 0);
    const ev = serveSelected(s);
    expect(ev).toContainEqual({ type: 'levelUp', level: 6 });
    expect(s.blogger).toBe(true);
    runUntil(s, (x) => x.queue.length > 0);
    expect(s.queue[0]).toMatchObject({ vip: 'Food Blogger', blogger: true });
  });

  it('only asks for drinks unlocked at the current level', () => {
    expect(unlockedDrinks(1).map((d) => d.name)).toEqual(['Espresso', 'Americano']);
    expect(unlockedDrinks(30)).toHaveLength(DRINKS.length);
    const s = createShift(save(), OPTS);
    const ev = runUntil(s, () => false);
    for (const e of ev) if (e.type === 'guestIn') expect(e.guest.drink.unlockLevel).toBe(1);
  });
});

describe('determinism and replay (CLAUDE.md, RFC §5)', () => {
  /** A scripted player: brews, sometimes errs, clears tables, pauses once. */
  function play(state: GameState, seed: number): Shift {
    const s = createShift(state, { seed, receiptBoost: false });
    while (!s.closed) {
      if (s.tick === 200) {
        act(s, 'pause');
        act(s, 'resume');
      }
      if (s.tick % 37 === 0)
        for (const seat of s.seats) if (seat.state === 'dirty') act(s, 'clear', seat.cell);
      if (s.queue.length && s.tick % 3 === 0) {
        if (s.tick % 41 === 0) {
          act(s, 'add', 'water');
          act(s, 'serve');
        } else serveSelected(s);
      }
      step(s);
    }
    return s;
  }

  const busy = (): GameState => ({
    ...roomy(),
    xp: levelStartXp(12),
    staff: { cashier: 1, busser: 1, junior: 2, senior: 1, chef: 1, manager: 1 },
    sat: [1, 1, 1, 1],
    boost: 0.4,
  });

  it('the same seed and input log give the same result every run', () => {
    const a = play(busy(), 2026);
    const b = play(busy(), 2026);
    expect(a.result).toEqual(b.result);
    expect(a.log).toEqual(b.log);
    expect(a.log.length).toBeGreaterThan(50);
  });

  it('replaying the input log reproduces the live shift', () => {
    for (const seed of [1, 42, 2026, 777777]) {
      const live = play(busy(), seed);
      expect(replayShift(busy(), { seed, receiptBoost: false }, live.log)).toEqual(live.result);
      const solo = play(save(), seed);
      expect(replayShift(save(), { seed, receiptBoost: false }, solo.log)).toEqual(solo.result);
    }
  });

  it('a different seed gives a different shift', () => {
    expect(play(busy(), 1).result).not.toEqual(play(busy(), 2).result);
  });

  it('replay closes a shift left paused, and rejects a bad log', () => {
    const paused: ShiftInput[] = [[120, 'pause']];
    expect(replayShift(save(), OPTS, paused).ticks).toBe(120);
    expect(() =>
      replayShift(save(), OPTS, [
        [10, 'serve'],
        [5, 'serve'],
      ]),
    ).toThrow(/out of order/);
    expect(() =>
      replayShift(save(), OPTS, [
        [10, 'pause'],
        [20, 'resume'],
      ]),
    ).toThrow(/paused/);
  });

  it('does not touch the save it was given', () => {
    const state = busy();
    const before = structuredClone(state);
    play(state, 5);
    expect(state).toEqual(before);
  });
});
