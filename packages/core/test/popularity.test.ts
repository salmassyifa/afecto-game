import { describe, expect, it } from 'vitest';
import { SHIFT, VIPS } from '@afecto/data';
import {
  act,
  applyShiftResult,
  applyXp,
  clampBoost,
  createShift,
  freshState,
  levelStartXp,
  popularity,
  recordOutcome,
  replayShift,
  satisfaction,
  step,
  type GameState,
} from '../src';

const OPTS = { seed: 12345, receiptBoost: false };

function save(over: Partial<GameState> = {}): GameState {
  return { ...freshState(new Date(2026, 10, 28)), ...over };
}

describe('satisfaction (GDD §4.8)', () => {
  it('is neutral before any outcome', () => {
    expect(satisfaction([])).toBe(SHIFT.popularity.neutralSat);
  });

  it('averages green 1, late 0.5 and lost or wrong 0', () => {
    const { green, late, lost } = SHIFT.outcome;
    expect([green, late, lost]).toEqual([1, 0.5, 0]);
    expect(satisfaction([green, late, lost, green])).toBeCloseTo(0.625, 10);
  });

  it('keeps only the last 20 outcomes', () => {
    const sat: number[] = [];
    for (let i = 0; i < SHIFT.outcome.window; i++) recordOutcome(sat, SHIFT.outcome.lost);
    expect(satisfaction(sat)).toBe(0);
    for (let i = 0; i < SHIFT.outcome.window; i++) recordOutcome(sat, SHIFT.outcome.green);
    expect(sat).toHaveLength(SHIFT.outcome.window);
    expect(satisfaction(sat)).toBe(1);
    recordOutcome(sat, SHIFT.outcome.lost);
    expect(sat).toHaveLength(SHIFT.outcome.window);
    expect(satisfaction(sat)).toBeCloseTo(0.95, 10);
  });
});

describe('popularity (GDD §4.8)', () => {
  it('is 1 + 0.4 × tier + min(1.5, comfort/60) + 1.2 × satisfaction + boost', () => {
    expect(popularity(2, 30, [1, 0], 0.25)).toBeCloseTo(1 + 0.8 + 0.5 + 0.6 + 0.25, 10);
    expect(popularity(0, 0, [], 0)).toBeCloseTo(1 + 0 + 0 + 0.6, 10);
  });

  it('caps the comfort term at 1.5', () => {
    expect(popularity(0, 90, [], 0)).toBeCloseTo(popularity(0, 9000, [], 0), 10);
    expect(popularity(0, 90, [], 0)).toBeCloseTo(1 + 1.5 + 0.6, 10);
  });

  it('is clamped to 1–5 stars', () => {
    expect(popularity(0, 0, [0], -1)).toBe(1);
    expect(popularity(3, 1000, [1], 1)).toBe(5);
  });
});

describe('VIP boost (GDD §4.8)', () => {
  it('stays within -1 to 1', () => {
    expect(clampBoost(5)).toBe(SHIFT.boost.max);
    expect(clampBoost(-5)).toBe(SHIFT.boost.min);
    expect(clampBoost(0.3)).toBe(0.3);
  });

  it('serving a VIP green raises it, and failing one lowers it', () => {
    const win = createShift(save({ blogger: true }), OPTS);
    while (!win.queue.length) step(win);
    act(win, 'select', win.queue[0]!.id);
    for (const ing of win.queue[0]!.drink.recipe) act(win, 'add', ing);
    act(win, 'serve');
    expect(win.boost).toBeGreaterThan(0);

    const lose = createShift(save({ blogger: true }), OPTS);
    while (!lose.lost) step(lose);
    expect(lose.boost).toBeLessThan(0);
  });

  it('decays by 30% after each shift', () => {
    const state = save({ boost: 1 });
    const r = replayShift(state, OPTS, [[0, 'close']]);
    expect(applyShiftResult(state, r).boost).toBeCloseTo(r.boost * (1 - 0.3), 10);
    expect(SHIFT.boost.shiftDecay).toBeCloseTo(0.7, 10);
  });
});

describe('VIP guests (GDD §4.8)', () => {
  it('appear only from 3 stars', () => {
    expect(SHIFT.vip.minStars).toBe(3);
    const s = createShift(save(), OPTS);
    expect(popularity(0, 7, [], 0)).toBeLessThan(SHIFT.vip.minStars);
    while (!s.closed) {
      for (const e of step(s)) if (e.type === 'guestIn') expect(e.guest.vip).toBeNull();
    }
    expect(s.served + s.lost).toBeGreaterThan(0);
  });

  it('can be any of the three VIP kinds', () => {
    expect(VIPS).toEqual(['Coffee Critic', 'Influencer', 'Food Blogger']);
  });

  it('pay double', () => {
    expect(SHIFT.vipMultiplier).toBe(2);
  });
});

describe('Food Blogger (GDD §4.8)', () => {
  it('is guaranteed on reaching level 6', () => {
    const { state, levelUp } = applyXp(save({ xp: levelStartXp(6) - 1 }), 1);
    expect(levelUp?.blogger).toBe(true);
    expect(state.blogger).toBe(true);
  });

  it('is not guaranteed again once served, nor when level 6 was already passed', () => {
    expect(applyXp(save({ xp: levelStartXp(6) - 1, bloggerDone: true }), 1).state.blogger).toBe(
      false,
    );
    expect(applyXp(save({ xp: levelStartXp(6) }), 1000).state.blogger).toBe(false);
  });

  it('is guaranteed when one gain jumps over level 6', () => {
    expect(
      applyXp(save({ xp: levelStartXp(4) }), levelStartXp(8) - levelStartXp(4)).state.blogger,
    ).toBe(true);
  });

  it('serving them in time sets the hotspot flag, and the save keeps it', () => {
    const state = save({ blogger: true });
    const s = createShift(state, OPTS);
    while (!s.queue.length) step(s);
    expect(s.queue[0]).toMatchObject({ vip: 'Food Blogger', blogger: true });
    act(s, 'select', s.queue[0]!.id);
    for (const ing of s.queue[0]!.drink.recipe) act(s, 'add', ing);
    act(s, 'serve');
    expect(s.bloggerDone).toBe(true);
    act(s, 'pause');
    act(s, 'close');
    const next = applyShiftResult(state, s.result!);
    expect(next.bloggerDone).toBe(true);
    expect(next.blogger).toBe(false);
  });

  it('comes back next shift if they were missed', () => {
    const state = save({ blogger: true });
    const s = createShift(state, OPTS);
    while (!s.lost) step(s);
    act(s, 'pause');
    act(s, 'close');
    const next = applyShiftResult(state, s.result!);
    expect(next.blogger).toBe(true);
    expect(next.bloggerDone).toBe(false);
  });
});

describe('chapter card from a shift (GDD §2)', () => {
  it('a shift that crosses a chapter level records the chapter in the save', () => {
    const state = save({ xp: levelStartXp(6) - 1, story: 1 });
    const r = replayShift(state, OPTS, [[0, 'close']]);
    expect(applyShiftResult(state, { ...r, xp: 1 }).story).toBe(2);
  });
});
