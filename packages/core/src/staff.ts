// Hiring and firing as validated, pure actions. Ported from the prototype's hire() and fire();
// Final GDD §4.5. Wages are not charged here: they are paid at closing (see staffWages in shift.ts).
import { HIRE_FEE_SHIFTS, OWNER_STAFF_SLOTS, STAFF, TIERS, type StaffId } from '@afecto/data';
import type { ShopContext, ShopResult } from './build';
import { levelInfo } from './levels';
import type { GameState } from './state';

export type StaffAction = { type: 'hire'; role: StaffId } | { type: 'fire'; role: StaffId };

export type StaffReason =
  | 'shift-open'
  | 'unknown-role'
  | 'role-locked'
  | 'role-maxed'
  | 'staff-cap'
  | 'not-enough-coins'
  | 'not-hired';

/** Number of hired staff (the owner is not counted). */
export const staffCount = (staff: GameState['staff']): number =>
  Object.values(staff).reduce((a, b) => a + (b ?? 0), 0);

/** Count of a role, ignoring inherited properties such as `toString`. */
const ownCount = (staff: GameState['staff'], role: StaffId): number =>
  Object.hasOwn(staff, role) ? (staff[role] ?? 0) : 0;

/** Hire fee: the role's wage times HIRE_FEE_SHIFTS (GDD §4.5). */
export const hireCost = (wage: number): number => wage * HIRE_FEE_SHIFTS;

/** Hires one of a role: needs its unlock level, room under its max and the tier cap, and the fee. */
export function hireStaff(
  state: GameState,
  role: StaffId,
  ctx: ShopContext,
): ShopResult<StaffReason> {
  if (ctx.shiftOpen) return { ok: false, reason: 'shift-open' };
  const def = STAFF.find((r) => r.id === role);
  if (!def) return { ok: false, reason: 'unknown-role' };
  if (levelInfo(state.xp).level < def.unlockLevel) return { ok: false, reason: 'role-locked' };
  const have = ownCount(state.staff, role);
  if (have >= def.max) return { ok: false, reason: 'role-maxed' };
  if (staffCount(state.staff) + OWNER_STAFF_SLOTS >= TIERS[state.tier]!.maxStaff)
    return { ok: false, reason: 'staff-cap' };
  const fee = hireCost(def.wage);
  if (state.coins < fee) return { ok: false, reason: 'not-enough-coins' };
  return {
    ok: true,
    state: { ...state, coins: state.coins - fee, staff: { ...state.staff, [role]: have + 1 } },
  };
}

/** Lets one of a role go. No refund. */
export function fireStaff(
  state: GameState,
  role: StaffId,
  ctx: ShopContext,
): ShopResult<StaffReason> {
  if (ctx.shiftOpen) return { ok: false, reason: 'shift-open' };
  if (!STAFF.some((r) => r.id === role)) return { ok: false, reason: 'unknown-role' };
  const have = ownCount(state.staff, role);
  if (have <= 0) return { ok: false, reason: 'not-hired' };
  const staff = { ...state.staff };
  if (have === 1) delete staff[role];
  else staff[role] = have - 1;
  return { ok: true, state: { ...state, staff } };
}

/** Applies a hire or fire action. */
export function applyStaffAction(
  state: GameState,
  action: StaffAction,
  ctx: ShopContext,
): ShopResult<StaffReason> {
  return action.type === 'hire'
    ? hireStaff(state, action.role, ctx)
    : fireStaff(state, action.role, ctx);
}
