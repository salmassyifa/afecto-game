// Local offline copy of the player's save (PRD A7). A cache only: the cloud save wins.
// Keys are namespaced by player id so two accounts on one device never see each other's data.
import type { GameState } from '@afecto/core';

export interface CachedSave {
  version: number;
  state: GameState;
}

/** The slice of Storage we use, so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const saveCacheKey = (playerId: string): string => `afecto-save:${playerId}`;
export const usernameCacheKey = (playerId: string): string => `afecto-username:${playerId}`;

export function readCachedSave(store: KeyValueStore, playerId: string): CachedSave | null {
  try {
    const raw = store.getItem(saveCacheKey(playerId));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<CachedSave> | null;
    if (!v || typeof v.version !== 'number' || !v.state || typeof v.state !== 'object') return null;
    return { version: v.version, state: v.state };
  } catch {
    return null;
  }
}

export function writeCachedSave(store: KeyValueStore, playerId: string, save: CachedSave): void {
  try {
    store.setItem(saveCacheKey(playerId), JSON.stringify(save));
  } catch {
    /* storage full or blocked: the cloud save still works */
  }
}

export function readCachedUsername(store: KeyValueStore, playerId: string): string | null {
  try {
    return store.getItem(usernameCacheKey(playerId)) || null;
  } catch {
    return null;
  }
}

export function writeCachedUsername(store: KeyValueStore, playerId: string, name: string): void {
  try {
    store.setItem(usernameCacheKey(playerId), name);
  } catch {
    /* ignore */
  }
}

/** Removes everything this device keeps for one player (account deletion). */
export function clearPlayerCache(store: KeyValueStore, playerId: string): void {
  try {
    store.removeItem(saveCacheKey(playerId));
    store.removeItem(usernameCacheKey(playerId));
  } catch {
    /* ignore */
  }
}

/**
 * The username to use for a session. `fromServer` is the answer of GET /me: a name, null (none
 * claimed yet) or undefined (the call failed). The device cache is only an offline fallback and
 * never overrides an answer from the server.
 */
export function pickUsername(
  fromServer: string | null | undefined,
  cached: string | null,
): string | null {
  return fromServer === undefined ? cached : fromServer;
}
