import { describe, expect, it } from 'vitest';
import { freshState } from '@afecto/core';
import {
  clearPlayerCache,
  pickUsername,
  readCachedSave,
  readCachedUsername,
  saveCacheKey,
  usernameCacheKey,
  writeCachedSave,
  writeCachedUsername,
  type KeyValueStore,
} from './localCache';

function fakeStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('local cache keys', () => {
  it('namespaces the save and the username by player id', () => {
    expect(saveCacheKey('p1')).toBe('afecto-save:p1');
    expect(saveCacheKey('p1')).not.toBe(saveCacheKey('p2'));
    expect(usernameCacheKey('p1')).toBe('afecto-username:p1');
  });

  it('does not collide with the prototype save key', () => {
    expect(saveCacheKey('p1')).not.toBe('afecto-brew-bond-v2');
  });
});

describe('local cache', () => {
  const state = freshState(new Date('2026-11-29T10:00:00Z'));

  it('round-trips a save per player', () => {
    const s = fakeStore();
    writeCachedSave(s, 'p1', { version: 3, state });
    expect(readCachedSave(s, 'p1')).toEqual({ version: 3, state });
    expect(readCachedSave(s, 'p2')).toBeNull();
  });

  it('treats bad JSON or a wrong shape as no cache', () => {
    const s = fakeStore();
    s.setItem(saveCacheKey('p1'), '{nope');
    expect(readCachedSave(s, 'p1')).toBeNull();
    s.setItem(saveCacheKey('p1'), JSON.stringify({ version: 'x' }));
    expect(readCachedSave(s, 'p1')).toBeNull();
  });

  it('clears only the given player', () => {
    const s = fakeStore();
    writeCachedSave(s, 'p1', { version: 1, state });
    writeCachedUsername(s, 'p1', 'ana');
    writeCachedSave(s, 'p2', { version: 1, state });
    clearPlayerCache(s, 'p1');
    expect(readCachedSave(s, 'p1')).toBeNull();
    expect(readCachedUsername(s, 'p1')).toBeNull();
    expect(readCachedSave(s, 'p2')).not.toBeNull();
  });
});

describe('pickUsername', () => {
  it('uses the server answer, including null, over the cache', () => {
    expect(pickUsername('ana', 'old')).toBe('ana');
    expect(pickUsername(null, 'old')).toBeNull();
  });
  it('falls back to the cache only when the server call failed', () => {
    expect(pickUsername(undefined, 'old')).toBe('old');
    expect(pickUsername(undefined, null)).toBeNull();
  });
});
