import { describe, expect, it } from 'vitest';
import {
  HIRE_FEE_SHIFTS,
  OWNER_STAFF_SLOTS,
  SHIFT,
  STAFF,
  TIERS,
  type StaffId,
} from '@afecto/data';
import {
  act,
  applyShopAction,
  cellIndex,
  createGrid,
  createShift,
  fireStaff,
  freshState,
  hireCost,
  hireStaff,
  levelStartXp,
  patienceBase,
  staffCount,
  staffWages,
  step,
  type GameState,
  type ShopContext,
} from '../src';

const CLOSED: ShopContext = { shiftOpen: false };
const OPEN: ShopContext = { shiftOpen: true };

const role = (id: StaffId) => STAFF.find((r) => r.id === id)!;

/** A rich save at the given tier and level, with the given team. */
function save(tier: number, level: number, staff: GameState['staff'] = {}): GameState {
  return {
    ...freshState(new Date(2026, 10, 28)),
    tier,
    xp: levelStartXp(level),
    coins: 100_000,
    grid: createGrid(TIERS[tier]!.gridSize),
    staff,
  };
}

describe('hiring (GDD §4.5)', () => {
  it('costs the wage times 12 and adds one to the team', () => {
    const s = save(1, 5);
    const r = hireStaff(s, 'cashier', CLOSED);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(HIRE_FEE_SHIFTS).toBe(12);
    expect(hireCost(role('cashier').wage)).toBe(15 * 12);
    expect(r.state.coins).toBe(s.coins - role('cashier').wage * 12);
    expect(r.state.staff).toEqual({ cashier: 1 });
    expect(s.staff).toEqual({});
  });

  it('refuses when the player cannot afford the fee', () => {
    const s = { ...save(1, 5), coins: hireCost(role('cashier').wage) - 1 };
    expect(hireStaff(s, 'cashier', CLOSED)).toEqual({ ok: false, reason: 'not-enough-coins' });
    expect(hireStaff({ ...s, coins: s.coins + 1 }, 'cashier', CLOSED).ok).toBe(true);
  });

  it('refuses a role below its unlock level', () => {
    for (const r of STAFF) {
      const tier = TIERS.length - 1;
      expect(hireStaff(save(tier, r.unlockLevel - 1), r.id, CLOSED)).toEqual({
        ok: false,
        reason: 'role-locked',
      });
      expect(hireStaff(save(tier, r.unlockLevel), r.id, CLOSED).ok).toBe(true);
    }
  });

  it('respects each role max', () => {
    for (const r of STAFF) {
      let s = save(TIERS.length - 1, 30);
      for (let i = 0; i < r.max; i++) {
        const res = hireStaff(s, r.id, CLOSED);
        expect(res.ok).toBe(true);
        if (res.ok) s = res.state;
      }
      expect(s.staff[r.id]).toBe(r.max);
      expect(hireStaff(s, r.id, CLOSED)).toEqual({ ok: false, reason: 'role-maxed' });
    }
  });

  it("respects the tier's staff cap, which counts the owner", () => {
    // Every role at once would be 7 hires; only the Flagship cap (8) has room for all of them.
    const hires: StaffId[] = ['cashier', 'busser', 'junior', 'junior', 'senior', 'chef', 'manager'];
    for (let tier = 0; tier < TIERS.length; tier++) {
      let s = save(tier, 30);
      let hired = 0;
      for (const id of hires) {
        const r = hireStaff(s, id, CLOSED);
        if (r.ok) {
          s = r.state;
          hired++;
        } else expect(r.reason).toBe('staff-cap');
      }
      expect(hired).toBe(TIERS[tier]!.maxStaff - OWNER_STAFF_SLOTS);
      expect(staffCount(s.staff)).toBe(hired);
    }
  });

  it('refuses while a shift is open and for an unknown role', () => {
    expect(hireStaff(save(1, 5), 'cashier', OPEN)).toEqual({ ok: false, reason: 'shift-open' });
    expect(hireStaff(save(1, 5), 'barista' as StaffId, CLOSED)).toEqual({
      ok: false,
      reason: 'unknown-role',
    });
  });
});

describe('firing', () => {
  it('removes one of the role and drops the key at zero, with no refund', () => {
    const s = save(2, 10, { junior: 2 });
    const one = fireStaff(s, 'junior', CLOSED);
    expect(one.ok && one.state.staff).toEqual({ junior: 1 });
    const none = one.ok ? fireStaff(one.state, 'junior', CLOSED) : one;
    expect(none.ok && none.state.staff).toEqual({});
    expect(none.ok && none.state.coins).toBe(s.coins);
    expect(s.staff).toEqual({ junior: 2 });
  });

  it('refuses a role that does not exist, including inherited property names', () => {
    const s = save(1, 5, { cashier: 1 });
    expect(fireStaff(s, 'toString' as StaffId, CLOSED)).toEqual({
      ok: false,
      reason: 'unknown-role',
    });
    expect(hireStaff(s, 'toString' as StaffId, CLOSED)).toEqual({
      ok: false,
      reason: 'unknown-role',
    });
    expect(fireStaff(s, 'toString' as StaffId, OPEN)).toEqual({ ok: false, reason: 'shift-open' });
    expect(staffCount(s.staff)).toBe(1);
  });

  it('refuses a role that is not hired, or while a shift is open', () => {
    expect(fireStaff(save(1, 5), 'cashier', CLOSED)).toEqual({ ok: false, reason: 'not-hired' });
    expect(fireStaff(save(1, 5, { cashier: 1 }), 'cashier', OPEN)).toEqual({
      ok: false,
      reason: 'shift-open',
    });
  });

  it('is available through the action dispatcher', () => {
    const s = save(1, 5);
    const hired = applyShopAction(s, { type: 'hire', role: 'busser' }, CLOSED);
    expect(hired.ok && hired.state.staff).toEqual({ busser: 1 });
    const fired = hired.ok
      ? applyShopAction(hired.state, { type: 'fire', role: 'busser' }, CLOSED)
      : hired;
    expect(fired.ok && fired.state.staff).toEqual({});
  });
});

describe('wages (GDD §4.5)', () => {
  it('are the sum of each hired role wage, and are not charged at hiring beyond the fee', () => {
    expect(staffWages({})).toBe(0);
    expect(staffWages({ cashier: 1, junior: 2, manager: 1 })).toBe(
      role('cashier').wage + 2 * role('junior').wage + role('manager').wage,
    );
  });

  it('are paid at closing: a full shift charges them all, an early close prorates them', () => {
    const staff = { cashier: 1, senior: 1 } as const;
    const wages = staffWages(staff);
    const base = { ...save(2, 10, { ...staff }), coins: 0 };
    const full = createShift(base, { seed: 1, receiptBoost: false });
    while (!full.closed) step(full);
    expect(full.result!.wages).toBe(wages);
    expect(full.result!.net).toBe(full.result!.revenue - wages);

    const early = createShift(base, { seed: 1, receiptBoost: false });
    for (let i = 0; i < 100; i++) step(early);
    act(early, 'pause');
    act(early, 'close');
    expect(early.result!.wages).toBeLessThan(wages);
    expect(early.result!.wages).toBeGreaterThan(0);
  });
});

describe('staff effects (GDD §4.5)', () => {
  it('Cashier +15% patience, Manager +10%', () => {
    const ctx = { level: 1, cashier: false, manager: false, pathOk: true };
    const base = patienceBase(ctx);
    expect(patienceBase({ ...ctx, cashier: true })).toBeCloseTo(base * 1.15, 10);
    expect(patienceBase({ ...ctx, manager: true })).toBeCloseTo(base * 1.1, 10);
  });

  it('Baristas serve every 9 s / 5 s with 12% / 2% mistakes', () => {
    const s = createShift(save(2, 10, { junior: 2, senior: 1 }), { seed: 1, receiptBoost: false });
    expect(s.baristas.map((b) => [b.role, b.interval, b.mistake])).toEqual([
      ['junior', 9, 0.12],
      ['junior', 9, 0.12],
      ['senior', 5, 0.02],
    ]);
    expect(role('junior').description).toContain('9 seconds');
    expect(role('senior').description).toContain('5 seconds');
  });

  it('Busser clears a used seat every 2 s, and the Manager makes that 25% faster', () => {
    expect(SHIFT.staff.busserIntervalS).toBe(2);
    expect(SHIFT.staff.managerSpeed).toBe(1.25);
    const firstClear = (staff: GameState['staff']) => {
      const base = save(3, 20, staff);
      base.grid.cells[cellIndex(2, 0, base.grid.n)] = 'table';
      const s = createShift(base, { seed: 1, receiptBoost: false });
      s.seats[0]!.state = 'dirty';
      let ticks = 0;
      while (s.seats[0]!.state === 'dirty' && ticks < 100) {
        step(s);
        ticks++;
      }
      return ticks;
    };
    expect(firstClear({ busser: 1 })).toBe(SHIFT.staff.busserIntervalS / SHIFT.tickS);
    expect(firstClear({ busser: 1, manager: 1 })).toBe(
      Math.ceil(SHIFT.staff.busserIntervalS / SHIFT.staff.managerSpeed / SHIFT.tickS - 1e-9),
    );
  });
});
