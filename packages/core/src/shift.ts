// The shift simulation, Final GDD §3 and §4.5–4.9. Ported from the prototype's startShift, spawn,
// tick, second, complete, wrong, autoServe, serve, pause, resume and endShift.
//
// Deterministic and DOM-free: given the same save, options and input log it produces the same
// result, so the server can replay a shift (RFC §5). The client drives it with `step()` every
// 100 ms and `act()` for each player input; `act()` records the input log as it goes.
import {
  DRINKS,
  INGREDIENTS,
  ITEMS,
  SHIFT,
  STAFF,
  VIPS,
  type Drink,
  type IngredientId,
  type StaffId,
  type VipKind,
} from '@afecto/data';
import {
  earnings,
  extraSaleChance,
  extraSalePrice,
  pastryChance,
  pastryPrice,
  proratedWages,
  type Earnings,
} from './earnings';
import { analyzeLayout, type Layout } from './layout';
import { levelInfo, levelUpBetween } from './levels';
import { clampBoost, popularity, recordOutcome } from './popularity';
import { createRng, pick, randRange, type Rng } from './rng';
import type { GameState } from './state';

/** Ticks in a full shift (600). */
export const SHIFT_TICKS = Math.round(SHIFT.durationS / SHIFT.tickS);

// ---------- formulas ----------

/** Arrival interval in seconds before jitter: max(1.2, 4.2 − 0.55 × popularity). */
export const arrivalInterval = (stars: number): number =>
  Math.max(SHIFT.arrival.minS, SHIFT.arrival.baseS - SHIFT.arrival.perStar * stars);

export interface PatienceContext {
  level: number;
  cashier: boolean;
  manager: boolean;
  pathOk: boolean;
}

/** Base patience in seconds: max(12, 22 − 0.25 × level) × Cashier 1.15 × Manager 1.1 × no-path 0.67. */
export function patienceBase(ctx: PatienceContext): number {
  const p = SHIFT.patience;
  return (
    Math.max(p.minS, p.baseS - p.perLevel * ctx.level) *
    (ctx.cashier ? p.cashier : 1) *
    (ctx.manager ? p.manager : 1) *
    (ctx.pathOk ? 1 : p.noPath)
  );
}

/** A guest's patience: base × drink complexity × VIP 0.85, + 2 s. */
export function guestPatience(base: number, recipeLength: number, vip: boolean): number {
  const p = SHIFT.patience;
  return (
    base * (p.complexityBase + recipeLength * p.complexityPerLayer) * (vip ? p.vip : 1) + p.bonusS
  );
}

/** Seated time in seconds: min(14, 5 + comfort / 12) + 3. */
export const seatedTime = (comfort: number): number =>
  Math.min(SHIFT.seated.maxS, SHIFT.seated.baseS + comfort / SHIFT.seated.comfortDiv) +
  SHIFT.seated.bonusS;

/** True when a cup matches a recipe, ignoring the order of the layers (GDD §3). */
export function cupMatches(cup: readonly IngredientId[], recipe: readonly IngredientId[]): boolean {
  return [...cup].sort().join() === [...recipe].sort().join();
}

/** XP for a served drink: 10 + 3 × ingredients, half when a barista served it (GDD §4.1). */
export function serveXp(recipeLength: number, byStaff: boolean): number {
  const xp = SHIFT.xp.base + SHIFT.xp.perLayer * recipeLength;
  return byStaff ? Math.round(xp * SHIFT.xp.staffShare) : xp;
}

/** Full wages for the hired staff, per shift. */
export function staffWages(staff: Partial<Record<StaffId, number>>): number {
  return STAFF.reduce((a, r) => a + (staff[r.id] ?? 0) * r.wage, 0);
}

// ---------- state ----------

export interface Guest {
  id: number;
  drink: Drink;
  /** Starting patience in seconds. */
  patience: number;
  /** Patience left in seconds. */
  left: number;
  vip: VipKind | null;
  blogger: boolean;
}

export type SeatState = 'free' | 'occupied' | 'dirty';

export interface Seat {
  /** Grid cell of the seating item. */
  cell: number;
  /** Seat index within the item. */
  slot: number;
  state: SeatState;
  /** Seconds left before an occupied seat's guest stands up. */
  timer: number;
}

export interface Barista {
  role: 'junior' | 'senior';
  name: string;
  timer: number;
  interval: number;
  mistake: number;
}

export type GuestOutReason = 'slow' | 'wrong' | 'happy' | 'none';

/** What happened, for the UI and the world API (story 002). */
export type ShiftEvent =
  | { type: 'guestIn'; guest: Guest }
  | { type: 'guestOut'; id: number; reason: GuestOutReason }
  | { type: 'guestSeat'; id: number; seat: Seat }
  | { type: 'served'; id: number; drink: string; by: string | null; earnings: Earnings; xp: number }
  | { type: 'wrong'; id: number; drink: string; by: string | null }
  | { type: 'standUp'; seat: Seat }
  | { type: 'cleared'; seats: Seat[]; by: 'player' | 'busser' }
  | { type: 'sale'; kind: 'pastry' | 'extra'; coins: number }
  | { type: 'select'; id: number | null }
  | { type: 'cup'; cup: IngredientId[] }
  | { type: 'levelUp'; level: number }
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'closed'; result: ShiftResult };

export type ShiftAction =
  'add' | 'empty' | 'serve' | 'select' | 'clear' | 'pause' | 'resume' | 'close';

/** One input log entry, `[tick, action, arg]` (RFC §5). `tick` is the number of steps run when it happened. */
export type ShiftInput = readonly [tick: number, action: ShiftAction, arg?: string | number];

export interface ShiftOptions {
  /** Seed from the server (`POST /shift/start`). */
  seed: number;
  /** A receipt double-earnings boost is active for this shift. */
  receiptBoost: boolean;
}

export interface Shift {
  readonly rng: Rng;
  readonly layout: Layout;
  readonly tier: number;
  readonly staff: Partial<Record<StaffId, number>>;
  readonly golden: boolean;
  readonly receiptBoost: boolean;
  readonly startXp: number;
  /** Steps run so far. */
  tick: number;
  paused: boolean;
  closed: boolean;
  queue: Guest[];
  seats: Seat[];
  baristas: Barista[];
  cup: IngredientId[];
  selected: number | null;
  nextGuestId: number;
  nextArrival: number;
  busTimer: number;
  xp: number;
  sat: number[];
  boost: number;
  blogger: boolean;
  bloggerDone: boolean;
  revenue: number;
  served: number;
  lost: number;
  pastries: number;
  /** The input log so far. */
  readonly log: ShiftInput[];
  /** Events since the last `step()` or `act()` returned. */
  events: ShiftEvent[];
  result: ShiftResult | null;
}

export interface ShiftResult {
  served: number;
  lost: number;
  pastries: number;
  revenue: number;
  wages: number;
  net: number;
  xp: number;
  /** Ticks run (600 for a full shift). */
  ticks: number;
  /** Satisfaction outcomes after the shift. */
  sat: number[];
  /** VIP boost after the shift, before the per-shift decay. */
  boost: number;
  blogger: boolean;
  bloggerDone: boolean;
}

// ---------- lifecycle ----------

/** Opens the shop: a 60-second shift starts (GDD §3 step 1). */
export function createShift(state: GameState, opts: ShiftOptions): Shift {
  const layout = analyzeLayout(state.grid, state.golden);
  const seats: Seat[] = [];
  for (const cell of layout.active) {
    const id = state.grid.cells[cell];
    if (!id) continue;
    for (let slot = 0; slot < ITEMS[id].seats; slot++)
      seats.push({ cell, slot, state: 'free', timer: 0 });
  }
  const baristas: Barista[] = [];
  const { junior, senior } = SHIFT.staff;
  for (let j = 0; j < (state.staff.junior ?? 0); j++)
    baristas.push({
      role: 'junior',
      name: 'Junior barista',
      timer: junior.intervalS,
      interval: junior.intervalS,
      mistake: junior.mistake,
    });
  if (state.staff.senior)
    baristas.push({
      role: 'senior',
      name: 'Senior barista',
      timer: senior.intervalS,
      interval: senior.intervalS,
      mistake: senior.mistake,
    });
  return {
    rng: createRng(opts.seed),
    layout,
    tier: state.tier,
    staff: { ...state.staff },
    golden: state.golden,
    receiptBoost: opts.receiptBoost,
    startXp: state.xp,
    tick: 0,
    paused: false,
    closed: false,
    queue: [],
    seats,
    baristas,
    cup: [],
    selected: null,
    nextGuestId: 1,
    nextArrival: SHIFT.firstArrivalS,
    busTimer: SHIFT.staff.busserIntervalS,
    xp: 0,
    sat: [...state.sat],
    boost: state.boost,
    blogger: state.blogger,
    bloggerDone: state.bloggerDone,
    revenue: 0,
    served: 0,
    lost: 0,
    pastries: 0,
    log: [],
    events: [],
    result: null,
  };
}

/** Advances one 100 ms tick. Does nothing while paused or closed. Returns the events it caused. */
export function step(s: Shift): ShiftEvent[] {
  if (s.paused || s.closed) return drain(s);
  const dt = SHIFT.tickS;
  const speed =
    (s.staff.manager ? SHIFT.staff.managerSpeed : 1) *
    (s.layout.pathOk ? 1 : SHIFT.staff.noPathSpeed);
  s.tick++;

  // Patience runs down; guests who run out leave and popularity drops.
  for (const g of s.queue) g.left -= dt;
  const gone = s.queue.filter((g) => g.left <= 0);
  if (gone.length) {
    for (const g of gone) {
      recordOutcome(s.sat, SHIFT.outcome.lost);
      s.lost++;
      if (g.vip) s.boost = clampBoost(s.boost - SHIFT.boost.vipLost);
      if (g.blogger) s.blogger = true;
      s.events.push({ type: 'guestOut', id: g.id, reason: 'slow' });
    }
    s.queue = s.queue.filter((g) => g.left > 0);
    if (!s.queue.some((g) => g.id === s.selected)) select(s, s.queue[0]?.id ?? null);
  }

  // Seated guests stand up and leave a used cup; second sales happen as they leave.
  for (const seat of s.seats) {
    if (seat.state !== 'occupied') continue;
    seat.timer -= dt;
    if (seat.timer <= 0) {
      seat.state = 'dirty';
      secondSale(s);
      s.events.push({ type: 'standUp', seat: { ...seat } });
    }
  }

  // The busser clears one used seat every 2 s.
  if (s.staff.busser) {
    s.busTimer -= dt * speed;
    if (s.busTimer <= 0) {
      s.busTimer = SHIFT.staff.busserIntervalS;
      const dirty = s.seats.find((x) => x.state === 'dirty');
      if (dirty) {
        dirty.state = 'free';
        s.events.push({ type: 'cleared', seats: [{ ...dirty }], by: 'busser' });
      }
    }
  }

  // Baristas serve on their own timers.
  for (const b of s.baristas) {
    b.timer -= dt * speed;
    if (b.timer <= 0) {
      b.timer = b.interval;
      autoServe(s, b);
    }
  }

  // Arrivals.
  s.nextArrival -= dt;
  if (s.nextArrival <= 0) {
    if (canSpawn(s)) spawn(s);
    const j = SHIFT.arrival.jitter;
    s.nextArrival = arrivalInterval(stars(s)) * randRange(s.rng, 1 - j, 1 + j);
  }

  if (s.tick >= SHIFT_TICKS) close(s);
  return drain(s);
}

/** Applies a player input and records it in the log. Returns the events it caused. */
export function act(s: Shift, action: ShiftAction, arg?: string | number): ShiftEvent[] {
  if (s.closed) return drain(s);
  s.log.push(arg === undefined ? [s.tick, action] : [s.tick, action, arg]);
  switch (action) {
    case 'add':
      addIngredient(s, arg as IngredientId);
      break;
    case 'empty':
      s.cup = [];
      s.events.push({ type: 'cup', cup: [] });
      break;
    case 'serve':
      serve(s);
      break;
    case 'select':
      if (s.queue.some((g) => g.id === arg)) select(s, arg as number);
      break;
    case 'clear':
      clearCell(s, arg as number);
      break;
    case 'pause':
      if (!s.paused) {
        s.paused = true;
        s.events.push({ type: 'paused' });
      }
      break;
    case 'resume':
      if (s.paused) {
        s.paused = false;
        s.events.push({ type: 'resumed' });
      }
      break;
    case 'close':
      close(s);
      break;
  }
  return drain(s);
}

/**
 * Replays a shift from its seed and input log, as the server does (RFC §5).
 * Inputs stamped with tick k apply after k steps. A shift left paused at the end of the log
 * is closed there. Throws if the log goes back in time.
 */
export function replayShift(
  state: GameState,
  opts: ShiftOptions,
  log: readonly ShiftInput[],
): ShiftResult {
  const s = createShift(state, opts);
  let i = 0;
  while (!s.closed) {
    while (i < log.length && log[i]![0] === s.tick) {
      const [, action, arg] = log[i]!;
      act(s, action, arg);
      i++;
    }
    if (i < log.length && log[i]![0] < s.tick) throw new Error(`input log out of order at ${i}`);
    if (s.closed) break;
    if (s.paused) {
      // Time cannot pass while paused, so the next input must share this tick.
      if (i < log.length) throw new Error(`input at tick ${log[i]![0]} while paused at ${s.tick}`);
      close(s);
      break;
    }
    step(s);
  }
  s.events = [];
  return s.result!;
}

/** Applies a closed shift's result to the save: coins, week net, best, XP, popularity (GDD §4.9, §5.1). */
export function applyShiftResult(state: GameState, r: ShiftResult): GameState {
  return {
    ...state,
    coins: Math.max(0, state.coins + r.revenue - r.wages),
    week: state.week + r.net,
    shifts: state.shifts + 1,
    best: Math.max(state.best, r.net),
    xp: state.xp + r.xp,
    story: levelUpBetween(state.xp, state.xp + r.xp, state.bloggerDone)?.chapter ?? state.story,
    sat: [...r.sat],
    boost: r.boost * SHIFT.boost.shiftDecay,
    blogger: r.blogger,
    bloggerDone: r.bloggerDone,
  };
}

// ---------- queries ----------

/** The player's level right now, including XP earned this shift. */
export const shiftLevel = (s: Shift): number => levelInfo(s.startXp + s.xp).level;

/** Popularity right now. */
export const stars = (s: Shift): number => popularity(s.tier, s.layout.comfort, s.sat, s.boost);

/** Seconds left in the shift. */
export const secondsLeft = (s: Shift): number => (SHIFT_TICKS - s.tick) * SHIFT.tickS;

export const freeSeats = (s: Shift): number => s.seats.filter((x) => x.state === 'free').length;

/** Queue below 4 and shorter than the free seats, with room for one take-away guest (GDD §4.6). */
export function canSpawn(s: Shift): boolean {
  if (s.queue.length >= SHIFT.queueMax) return false;
  return s.queue.length < Math.max(1, freeSeats(s));
}

/** Drinks the player can be asked for at their current level. */
export const unlockedDrinks = (level: number): Drink[] =>
  DRINKS.filter((d) => d.unlockLevel <= level);

// ---------- internals ----------

function drain(s: Shift): ShiftEvent[] {
  const e = s.events;
  s.events = [];
  return e;
}

function select(s: Shift, id: number | null) {
  s.selected = id;
  s.events.push({ type: 'select', id });
}

function spawn(s: Shift) {
  const pop = stars(s);
  let vip: VipKind | null = null;
  let blogger = false;
  if (s.blogger) {
    vip = 'Food Blogger';
    blogger = true;
    s.blogger = false;
  } else if (
    pop >= SHIFT.vip.minStars &&
    s.rng() < SHIFT.vip.base + SHIFT.vip.perStar * (pop - SHIFT.vip.minStars)
  ) {
    vip = pick(s.rng, VIPS);
  }
  const level = shiftLevel(s);
  const menu = unlockedDrinks(level);
  const weights = menu.map((_, i) => 1 + i * SHIFT.drinkWeightStep);
  let t = s.rng() * weights.reduce((a, b) => a + b, 0);
  let drink = menu[0]!;
  for (let i = 0; i < menu.length; i++) {
    t -= weights[i]!;
    if (t <= 0) {
      drink = menu[i]!;
      break;
    }
  }
  const base = patienceBase({
    level,
    cashier: !!s.staff.cashier,
    manager: !!s.staff.manager,
    pathOk: s.layout.pathOk,
  });
  const patience = guestPatience(base, drink.recipe.length, vip !== null);
  const guest: Guest = { id: s.nextGuestId++, drink, patience, left: patience, vip, blogger };
  s.queue.push(guest);
  s.events.push({ type: 'guestIn', guest: { ...guest } });
  if (s.selected === null) select(s, guest.id);
}

function gain(s: Shift, coins: number) {
  s.revenue += coins;
}

function secondSale(s: Shift) {
  const cf = s.layout.comfort;
  if (s.staff.chef) {
    if (s.rng() < pastryChance(cf, s.layout.pastry)) {
      const coins = pastryPrice(cf, s.receiptBoost);
      gain(s, coins);
      s.pastries++;
      s.events.push({ type: 'sale', kind: 'pastry', coins });
    }
  } else {
    const chance = extraSaleChance(cf);
    if (chance > 0 && s.rng() < chance) {
      const coins = extraSalePrice(s.receiptBoost);
      gain(s, coins);
      s.events.push({ type: 'sale', kind: 'extra', coins });
    }
  }
}

function addXp(s: Shift, xp: number) {
  const before = shiftLevel(s);
  s.xp += xp;
  const after = shiftLevel(s);
  if (after <= before) return;
  if (before < SHIFT.bloggerLevel && after >= SHIFT.bloggerLevel && !s.bloggerDone)
    s.blogger = true;
  s.events.push({ type: 'levelUp', level: after });
}

function complete(s: Shift, g: Guest, by: string | null) {
  const p = g.left / g.patience;
  const e = earnings(g.drink.price, p, s.layout.comfort, {
    vip: g.vip !== null,
    golden: s.golden,
    receiptBoost: s.receiptBoost,
  });
  gain(s, e.total);
  s.served++;
  recordOutcome(s.sat, p > SHIFT.outcome.lateBelow ? SHIFT.outcome.green : SHIFT.outcome.late);
  if (g.vip) {
    const b = SHIFT.boost;
    if (p > b.vipGreenAbove) {
      s.boost = clampBoost(s.boost + (g.blogger ? b.bloggerGreen : b.vipGreen));
      if (g.blogger) s.bloggerDone = true;
    } else {
      if (p < SHIFT.outcome.lateBelow) s.boost = clampBoost(s.boost - b.vipLate);
      if (g.blogger && !s.bloggerDone) s.blogger = true;
    }
  }
  s.queue = s.queue.filter((x) => x !== g);
  const xp = serveXp(g.drink.recipe.length, by !== null);
  s.events.push({ type: 'served', id: g.id, drink: g.drink.name, by, earnings: e, xp });
  const seat = s.seats.find((x) => x.state === 'free');
  if (seat) {
    seat.state = 'occupied';
    seat.timer = seatedTime(s.layout.comfort);
    s.events.push({ type: 'guestSeat', id: g.id, seat: { ...seat } });
  } else s.events.push({ type: 'guestOut', id: g.id, reason: 'happy' });
  if (s.selected === g.id) select(s, s.queue[0]?.id ?? null);
  addXp(s, xp);
}

function wrong(s: Shift, g: Guest, by: string | null) {
  recordOutcome(s.sat, SHIFT.outcome.lost);
  s.lost++;
  s.boost = clampBoost(s.boost - (g.vip ? SHIFT.boost.vipWrong : SHIFT.boost.wrong));
  if (g.blogger && !s.bloggerDone) s.blogger = true;
  s.queue = s.queue.filter((x) => x !== g);
  s.events.push({ type: 'wrong', id: g.id, drink: g.drink.name, by });
  s.events.push({ type: 'guestOut', id: g.id, reason: 'wrong' });
  if (s.selected === g.id) select(s, s.queue[0]?.id ?? null);
}

/** Baristas leave the selected order to the player, unless the player's cup is empty (GDD §4.5). */
function autoServe(s: Shift, b: Barista) {
  const g =
    s.queue.find((x) => x.id !== s.selected) ??
    (s.queue.length && !s.cup.length ? s.queue[0] : undefined);
  if (!g) return;
  if (s.rng() < b.mistake) wrong(s, g, b.name);
  else complete(s, g, b.name);
}

function addIngredient(s: Shift, id: IngredientId) {
  if (s.paused || !(id in INGREDIENTS)) return;
  if (INGREDIENTS[id].unlockLevel > shiftLevel(s)) return;
  if (s.cup.length >= SHIFT.cupLayers) return;
  s.cup.push(id);
  s.events.push({ type: 'cup', cup: [...s.cup] });
}

function serve(s: Shift) {
  if (s.paused || !s.queue.length) return;
  const g = s.queue.find((x) => x.id === s.selected) ?? s.queue[0]!;
  const ok = cupMatches(s.cup, g.drink.recipe);
  s.cup = [];
  s.events.push({ type: 'cup', cup: [] });
  if (ok) complete(s, g, null);
  else wrong(s, g, null);
}

function clearCell(s: Shift, cell: number) {
  if (s.paused) return;
  const cleared = s.seats.filter((x) => x.cell === cell && x.state === 'dirty');
  for (const x of cleared) x.state = 'free';
  if (cleared.length)
    s.events.push({ type: 'cleared', seats: cleared.map((x) => ({ ...x })), by: 'player' });
}

function close(s: Shift) {
  if (s.closed) return;
  s.closed = true;
  s.paused = false;
  const wages = proratedWages(staffWages(s.staff), s.tick / SHIFT_TICKS);
  for (const g of s.queue) s.events.push({ type: 'guestOut', id: g.id, reason: 'none' });
  s.result = {
    served: s.served,
    lost: s.lost,
    pastries: s.pastries,
    revenue: s.revenue,
    wages,
    net: s.revenue - wages,
    xp: s.xp,
    ticks: s.tick,
    sat: [...s.sat],
    boost: s.boost,
    blogger: s.blogger,
    bloggerDone: s.bloggerDone,
  };
  s.events.push({ type: 'closed', result: s.result });
}
