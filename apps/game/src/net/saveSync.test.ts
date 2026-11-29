import { describe, expect, it } from 'vitest';
import { freshState } from '@afecto/core';
import { SHIFT, STAFF, STORY, TIERS } from '@afecto/data';
import {
  IMPORT_LIMITS,
  decideInitialLoad,
  mapPrototypeSave,
  readPrototypeSave,
  resolveConflict,
} from './saveSync';

const NOW = new Date('2026-11-29T10:00:00Z');

describe('mapPrototypeSave', () => {
  it('returns null for missing, bad or non-object JSON', () => {
    expect(mapPrototypeSave(null, NOW)).toBeNull();
    expect(mapPrototypeSave('', NOW)).toBeNull();
    expect(mapPrototypeSave('{oops', NOW)).toBeNull();
    expect(mapPrototypeSave('[1,2]', NOW)).toBeNull();
    expect(mapPrototypeSave('"text"', NOW)).toBeNull();
  });

  it('copies known fields over the fresh defaults', () => {
    const s = mapPrototypeSave(
      JSON.stringify({ name: 'Cosy', coins: 900, xp: 120, likes: ['a'], golden: true }),
      NOW,
    );
    expect(s).toMatchObject({
      name: 'Cosy',
      coins: 900,
      xp: 120,
      likes: ['a'],
      golden: true,
    });
    // Untouched fields keep the fresh defaults.
    expect(s?.shifts).toBe(freshState(NOW).shifts);
    expect(s?.v).toBe(freshState(NOW).v);
  });

  it('ignores unknown fields and wrong types', () => {
    const s = mapPrototypeSave(
      JSON.stringify({
        coins: 'lots',
        xp: null,
        hax: 1,
        grid: { n: 3, cells: ['x'] },
        staff: { a: 'no', b: 2 },
      }),
      NOW,
    );
    const base = freshState(NOW);
    expect(s?.coins).toBe(base.coins);
    expect(s?.xp).toBe(base.xp);
    expect(s).not.toHaveProperty('hax');
    expect(s?.grid).toEqual(base.grid);
    expect(s?.staff).toEqual({});
  });

  it('accepts a well-formed grid and blanks unknown item ids', () => {
    const size = TIERS[1]!.gridSize;
    const cells = Array.from({ length: size * size }, (_, i) =>
      i === 3 ? 'table' : i === 4 ? 'dragon' : '',
    );
    const s = mapPrototypeSave(JSON.stringify({ tier: 1, grid: { n: size, cells } }), NOW);
    expect(s?.tier).toBe(1);
    expect(s?.grid.n).toBe(size);
    expect(s?.grid.cells[3]).toBe('table');
    expect(s?.grid.cells[4]).toBe('');
  });

  it('rejects a grid that does not fit the tier and resets to tier 0', () => {
    const cells = Array.from({ length: 25 }, () => '');
    const s = mapPrototypeSave(JSON.stringify({ tier: 2, grid: { n: 5, cells } }), NOW);
    expect(s?.tier).toBe(0);
    expect(s?.grid).toEqual(freshState(NOW).grid);
  });

  it('clamps numbers to sane ranges', () => {
    const s = mapPrototypeSave(
      JSON.stringify({
        coins: -5,
        xp: 1e300,
        tier: 99,
        week: -1,
        shifts: 3.7,
        story: 999,
        boost: -2,
      }),
      NOW,
    );
    expect(s?.coins).toBe(0);
    expect(s?.xp).toBe(IMPORT_LIMITS.money);
    expect(s?.week).toBe(0);
    expect(s?.shifts).toBe(3);
    expect(s?.story).toBe(STORY.length - 1);
    expect(s?.boost).toBe(0);
    // tier 99 clamps to the last tier, whose grid then has to match, so the import falls back
    expect(s?.tier).toBe(0);
  });

  it('caps list lengths and clamps outcomes to 0..1', () => {
    const s = mapPrototypeSave(
      JSON.stringify({
        sat: Array.from({ length: 50 }, (_, i) => (i === 49 ? 7 : 0.5)),
        receipts: Array.from({ length: 1000 }, () => 'x'.repeat(500)),
        likes: [1, 'ok', null],
      }),
      NOW,
    );
    expect(s?.sat).toHaveLength(SHIFT.outcome.window);
    expect(s?.sat.at(-1)).toBe(1);
    expect(s?.receipts).toHaveLength(IMPORT_LIMITS.receipts);
    expect(s?.receipts[0]).toHaveLength(IMPORT_LIMITS.text);
    expect(s?.likes).toEqual(['ok']);
  });

  it('keeps staff only for known roles, up to their maximum', () => {
    const s = mapPrototypeSave(JSON.stringify({ staff: { cashier: 99, ghost: 1, chef: -3 } }), NOW);
    expect(s?.staff).toEqual({ cashier: STAFF.find((r) => r.id === 'cashier')!.max, chef: 0 });
  });

  it('keeps lastWeek only when it has the expected shape', () => {
    const ok = { rank: 3, net: 120, v: '10% off', code: 'AB12' };
    expect(mapPrototypeSave(JSON.stringify({ lastWeek: ok }), NOW)?.lastWeek).toEqual(ok);
    expect(
      mapPrototypeSave(JSON.stringify({ lastWeek: { rank: 1, net: 5, v: null, code: '' } }), NOW)
        ?.lastWeek,
    ).toEqual({ rank: 1, net: 5, v: null, code: '' });
    for (const bad of [
      { rank: 'x' },
      { rank: 0, net: 1, code: '' },
      'text',
      [1],
      { rank: 1, net: 2 },
    ])
      expect(mapPrototypeSave(JSON.stringify({ lastWeek: bad }), NOW)?.lastWeek).toBeNull();
  });
});

describe('readPrototypeSave', () => {
  it('reads the prototype key and tolerates a throwing store', () => {
    const ok = { getItem: () => '{"coins":5}', setItem: () => {}, removeItem: () => {} };
    expect(readPrototypeSave(ok, NOW)?.coins).toBe(5);
    const bad = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(readPrototypeSave(bad, NOW)).toBeNull();
  });
});

describe('decideInitialLoad', () => {
  const cloud = { version: 4, state: freshState(NOW) };
  it('prefers the cloud save', () => {
    expect(decideInitialLoad(cloud, freshState(NOW))).toBe('use-cloud');
  });
  it('offers the import only when there is no cloud save', () => {
    expect(decideInitialLoad(null, freshState(NOW))).toBe('offer-import');
    expect(decideInitialLoad(null, null)).toBe('start-new');
  });
});

describe('resolveConflict', () => {
  const local = { ...freshState(NOW), coins: 10 };
  const server = { version: 7, state: { ...freshState(NOW), coins: 99 } };
  it('use-cloud takes the server state and does not save again', () => {
    expect(resolveConflict('use-cloud', local, server)).toEqual({
      state: server.state,
      version: 7,
      needsPut: false,
    });
  });
  it('keep-device keeps local state on top of the server version and saves again', () => {
    expect(resolveConflict('keep-device', local, server)).toEqual({
      state: local,
      version: 7,
      needsPut: true,
    });
  });
});
