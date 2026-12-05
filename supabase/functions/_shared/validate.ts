// Boundary validation for cloud saves (RFC 4.2). Shallow on purpose: it protects the database from
// junk and oversized payloads; gameplay rules are enforced by core, not here.
import { SAVE_VERSION } from './core.ts';

/** Largest accepted serialized save. Keep equal to the saves_state_size constraint in migration 0002. */
export const MAX_SAVE_BYTES = 256 * 1024;

/**
 * Largest accepted `version` in PUT /save. The database column is a 32-bit integer and the server
 * stores version + 1, so the client-sent value must leave room for the increment.
 */
export const MAX_SAVE_VERSION = 2_147_483_646;

/** Request-body ceiling: the save plus room for the JSON envelope. */
export const MAX_BODY_BYTES = MAX_SAVE_BYTES + 1024;

type FieldKind = 'string' | 'number' | 'boolean' | 'array' | 'object' | 'any';

/** Top-level fields of GameState (packages/core/src/state.ts) and their JSON kinds. */
export const SAVE_FIELDS: Readonly<Record<string, FieldKind>> = {
  name: 'string',
  xp: 'number',
  coins: 'number',
  tier: 'number',
  grid: 'object',
  staff: 'object',
  week: 'number',
  weekId: 'string',
  dayId: 'string',
  sat: 'array',
  boost: 'number',
  boostUntil: 'number',
  golden: 'boolean',
  receipts: 'array',
  receiptsToday: 'number',
  likes: 'array',
  story: 'number',
  blogger: 'boolean',
  bloggerDone: 'boolean',
  shifts: 'number',
  lastWeek: 'any',
  best: 'number',
};

export type SaveProblem = 'invalid-save' | 'too-large';

const byteLength = (text: string): number => new TextEncoder().encode(text).length;

function matchesKind(value: unknown, kind: FieldKind): boolean {
  switch (kind) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'array':
      return Array.isArray(value);
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'any':
      return true;
  }
}

// Postgres jsonb rejects U+0000 and lone surrogates; refuse them here instead of failing with a 500.
// eslint-disable-next-line no-control-regex -- matching U+0000 is the point
const BAD_TEXT = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** True when any string or object key anywhere in the value cannot be stored in jsonb. */
function hasUnstorableText(root: unknown): boolean {
  const pending: unknown[] = [root]; // iterative: a deeply nested save must not overflow the stack
  while (pending.length > 0) {
    const value = pending.pop();
    if (typeof value === 'string') {
      if (BAD_TEXT.test(value)) return true;
    } else if (Array.isArray(value)) {
      pending.push(...value);
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, child] of Object.entries(value)) {
        if (BAD_TEXT.test(key)) return true;
        pending.push(child);
      }
    }
  }
  return false;
}

/** Returns null when the state is acceptable, otherwise the problem code. */
export function validateSaveState(state: unknown): SaveProblem | null {
  if (typeof state !== 'object' || state === null || Array.isArray(state)) return 'invalid-save';
  const record = state as Record<string, unknown>;
  if (record.v !== SAVE_VERSION) return 'invalid-save';
  for (const [field, kind] of Object.entries(SAVE_FIELDS)) {
    if (!(field in record) || !matchesKind(record[field], kind)) return 'invalid-save';
  }
  if (hasUnstorableText(state)) return 'invalid-save';
  if (byteLength(JSON.stringify(state)) > MAX_SAVE_BYTES) return 'too-large';
  return null;
}

/** True when the request text is larger than the body ceiling. */
export const bodyTooLarge = (text: string): boolean => byteLength(text) > MAX_BODY_BYTES;
