// Pure save logic: prototype import (RFC §10 step 4), first-load decision and conflict choice.
// No DOM, no network, so it is unit-tested (saveSync.test.ts).
import { freshState, PROTOTYPE_SAVE_KEY, type Cell, type GameState } from '@afecto/core';
import {
  ITEMS,
  SHIFT,
  SHOP_NAME_MAX_LENGTH,
  STAFF,
  STORY,
  TIERS,
  type StaffId,
} from '@afecto/data';
import type { SaveEnvelope } from './api';
import type { KeyValueStore } from './localCache';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Upper bounds for imported numbers and lists. A prototype save is untrusted text. */
export const IMPORT_LIMITS = {
  /** Coins, XP, weekly net and best net: far above anything reachable, far below overflow. */
  money: 1_000_000_000,
  counter: 1_000_000,
  /** Boost multiplier and its end time (ms since epoch, the largest valid Date). */
  boost: 1_000,
  timestamp: 8.64e15,
  receiptsToday: 1_000,
  receipts: 200,
  likes: 500,
  text: 64,
  name: SHOP_NAME_MAX_LENGTH,
} as const;

const clamp = (v: unknown, min: number, max: number, fallback: number, int = false): number => {
  if (!isNum(v)) return fallback;
  const c = Math.min(max, Math.max(min, v));
  return int ? Math.floor(c) : c;
};

const strings = (v: unknown, maxLen: number, maxItems: number): string[] | null =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string')
        .map((x) => x.slice(0, maxLen))
        .slice(0, maxItems)
    : null;

const ITEM_IDS = new Set<string>(Object.keys(ITEMS));
const STAFF_BY_ID = new Map<string, number>(STAFF.map((r) => [r.id, r.max]));

/** The weekly result the Rewards sheet shows: { rank, net, v, code }. Anything else is dropped. */
function mapLastWeek(v: unknown): unknown {
  if (!isRecord(v)) return null;
  const { rank, net, v: voucher, code } = v;
  if (!isNum(rank) || rank < 1 || !isNum(net) || net < 0) return null;
  if (voucher !== null && voucher !== undefined && typeof voucher !== 'string') return null;
  if (typeof code !== 'string') return null;
  return {
    rank: Math.floor(Math.min(rank, IMPORT_LIMITS.counter)),
    net: Math.min(net, IMPORT_LIMITS.money),
    v: typeof voucher === 'string' ? voucher.slice(0, IMPORT_LIMITS.text) : null,
    code: code.slice(0, IMPORT_LIMITS.text),
  };
}

/**
 * Maps a prototype save (JSON text) onto GameState. Starts from freshState and copies only the
 * known fields, each checked and clamped: numbers are finite and within sane ranges, lists are
 * capped, staff ids and grid cell ids must exist in @afecto/data, and `lastWeek` must have the
 * expected shape. Anything else keeps the fresh default, so world.rebuild cannot break.
 * Returns null when the text is not a JSON object (no import is offered then).
 */
export function mapPrototypeSave(raw: string | null, now: Date): GameState | null {
  if (!raw) return null;
  let src: unknown;
  try {
    src = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(src)) return null;

  const L = IMPORT_LIMITS;
  const out = freshState(now);
  if (typeof src.name === 'string' && src.name.trim()) out.name = src.name.trim().slice(0, L.name);
  out.xp = clamp(src.xp, 0, L.money, out.xp);
  out.coins = clamp(src.coins, 0, L.money, out.coins);
  out.week = clamp(src.week, 0, L.money, out.week);
  out.best = clamp(src.best, 0, L.money, out.best);
  out.shifts = clamp(src.shifts, 0, L.counter, out.shifts, true);
  out.receiptsToday = clamp(src.receiptsToday, 0, L.receiptsToday, out.receiptsToday, true);
  out.boost = clamp(src.boost, 0, L.boost, out.boost);
  out.boostUntil = clamp(src.boostUntil, 0, L.timestamp, out.boostUntil);
  out.story = clamp(src.story, -1, STORY.length - 1, out.story, true);
  out.tier = clamp(src.tier, 0, TIERS.length - 1, out.tier, true);
  for (const k of ['weekId', 'dayId'] as const) {
    const v = src[k];
    if (typeof v === 'string') out[k] = v.slice(0, L.text);
  }
  for (const k of ['golden', 'blogger', 'bloggerDone'] as const) {
    const v = src[k];
    if (typeof v === 'boolean') out[k] = v;
  }
  out.receipts = strings(src.receipts, L.text, L.receipts) ?? out.receipts;
  out.likes = strings(src.likes, L.text, L.likes) ?? out.likes;
  if (Array.isArray(src.sat))
    out.sat = src.sat
      .filter(isNum)
      .slice(-SHIFT.outcome.window)
      .map((n) => Math.min(1, Math.max(0, n)));
  out.lastWeek = mapLastWeek(src.lastWeek);
  if (isRecord(src.staff)) {
    const staff: GameState['staff'] = {};
    for (const [id, n] of Object.entries(src.staff)) {
      const max = STAFF_BY_ID.get(id);
      if (max !== undefined && isNum(n))
        staff[id as StaffId] = Math.floor(Math.min(max, Math.max(0, n)));
    }
    out.staff = staff;
  }

  // The grid must match the shop tier's size, or the shop would not fit. Otherwise start at
  // tier 0 with the fresh grid.
  const g = src.grid;
  const size = TIERS[out.tier]?.gridSize ?? 0;
  if (
    isRecord(g) &&
    g.n === size &&
    Array.isArray(g.cells) &&
    g.cells.length === size * size &&
    g.cells.every((c) => typeof c === 'string')
  ) {
    out.grid = {
      n: size,
      cells: (g.cells as string[]).map((c) => (ITEM_IDS.has(c) ? c : '')) as Cell[],
    };
  } else {
    out.tier = 0;
  }
  return out;
}

/** Reads and maps the prototype save from localStorage, or null when there is none to offer. */
export function readPrototypeSave(store: KeyValueStore, now: Date): GameState | null {
  try {
    return mapPrototypeSave(store.getItem(PROTOTYPE_SAVE_KEY), now);
  } catch {
    return null;
  }
}

export type InitialLoad = 'use-cloud' | 'offer-import' | 'start-new';

/** What to do right after sign-in, given the cloud answer and any prototype save on this device. */
export function decideInitialLoad(
  cloud: SaveEnvelope | null,
  prototype: GameState | null,
): InitialLoad {
  if (cloud) return 'use-cloud';
  return prototype ? 'offer-import' : 'start-new';
}

export type ConflictChoice = 'keep-device' | 'use-cloud';

export interface ConflictOutcome {
  state: GameState;
  /** Version to send with the next PUT. */
  version: number;
  /** True when the server must still receive this device's state. */
  needsPut: boolean;
}

/** Applies the player's choice after a 409 conflict. */
export function resolveConflict(
  choice: ConflictChoice,
  local: GameState,
  server: SaveEnvelope,
): ConflictOutcome {
  return choice === 'use-cloud'
    ? { state: server.state, version: server.version, needsPut: false }
    : { state: local, version: server.version, needsPut: true };
}
