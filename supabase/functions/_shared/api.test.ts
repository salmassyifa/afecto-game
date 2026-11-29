import { freshState } from '@afecto/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from './router.ts';
import {
  call,
  FakeBackend,
  goodClaims,
  issueToken,
  NOW_SECONDS,
  type CallResult,
} from './testkit.ts';
import { MAX_SAVE_BYTES, MAX_SAVE_VERSION } from './validate.ts';

const TODAY = new Date('2026-01-05T00:00:00Z');

let backend: FakeBackend;
const api = (method: string, path: string, opts: Parameters<typeof call>[4] = {}) =>
  call(handle, backend.deps(), method, path, opts);

const tokenFor = (sub: string): string => issueToken(goodClaims(sub));
const claim = (token: string, username: string) =>
  api('POST', '/username', { token, body: { username } });

beforeEach(() => {
  backend = new FakeBackend();
});

describe('session verification', () => {
  const claims = goodClaims('sub-1');
  const bad: [string, string | undefined][] = [
    ['missing', undefined],
    ['expired', issueToken({ ...claims, exp: NOW_SECONDS - 1 })],
    ['wrong aud', issueToken({ ...claims, aud: 'someone-else' })],
    ['wrong iss', issueToken({ ...claims, iss: 'https://evil.example/auth/v1' })],
    ['tampered', issueToken(claims, { sub: 'sub-attacker' })],
    ['garbage', 'not-a-token'],
  ];

  it.each(bad)('%s token gets 401 and creates no player', async (_name, token) => {
    const res = await claim(token as string, 'Alice');
    expect(res.status).toBe(401);
    expect(res.json).toEqual({ error: 'unauthorized' });
    expect(backend.players.size).toBe(0);
    expect(backend.authUsers.size).toBe(0);
  });

  it('401 on every route when the Authorization header is absent', async () => {
    const routes: [string, string][] = [
      ['GET', '/username/available?u=abc'],
      ['POST', '/username'],
      ['GET', '/save'],
      ['PUT', '/save'],
      ['DELETE', '/account'],
    ];
    for (const [method, path] of routes) {
      expect((await api(method, path)).status).toBe(401);
    }
  });

  it('keys the player by sub: a second sign-in with the same sub is the same player', async () => {
    const first = issueToken(goodClaims('sub-1'));
    const second = issueToken({ ...goodClaims('sub-1'), exp: NOW_SECONDS + 7200 });
    expect((await claim(first, 'Alice')).status).toBe(200);
    expect((await claim(second, 'Other')).json).toEqual({ error: 'already-claimed' });
    expect(backend.players.size).toBe(1);
    expect((await api('GET', '/save', { token: second })).json).toEqual({ error: 'no-save' });
  });

  it('two accounts with the same email but different subs are different players', async () => {
    const a = issueToken(goodClaims('sub-a', 'same@example.test'));
    const b = issueToken(goodClaims('sub-b', 'same@example.test'));
    expect((await claim(a, 'Alice')).status).toBe(200);
    expect((await claim(b, 'Bob')).status).toBe(200);
    expect(backend.players.size).toBe(2);
  });
});

describe('GET /me', () => {
  it('is null for a new player and creates nothing', async () => {
    const res = await api('GET', '/me', { token: tokenFor('sub-1') });
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ username: null });
    expect(backend.players.size).toBe(0);
  });

  it('returns the claimed name, also from a second sign-in with the same sub', async () => {
    await claim(tokenFor('sub-1'), 'Alice');
    const again = issueToken({ ...goodClaims('sub-1'), exp: NOW_SECONDS + 7200 });
    expect((await api('GET', '/me', { token: again })).json).toEqual({ username: 'Alice' });
  });

  it("never returns another player's name", async () => {
    await claim(tokenFor('sub-1'), 'Alice');
    const other = await api('GET', '/me', { token: tokenFor('sub-2') });
    expect(other.json).toEqual({ username: null });
    expect(other.text).not.toContain('Alice');
  });

  it('is 401 without a valid session and 405 for other methods', async () => {
    expect((await api('GET', '/me')).status).toBe(401);
    expect((await api('GET', '/me', { token: 'bad' })).status).toBe(401);
    expect((await api('POST', '/me', { token: tokenFor('sub-1') })).status).toBe(405);
  });

  it('exposes only the username key, no private fields', async () => {
    const email = 'me.private@example.test';
    const token = issueToken(goodClaims('google-sub-424242', email));
    await claim(token, 'Alice');
    const res = await api('GET', '/me', { token });
    expect(Object.keys(res.json ?? {})).toEqual(['username']);
    expect(res.text).not.toContain(email);
    expect(res.text).not.toContain('google-sub-424242');
  });
});

describe('routing', () => {
  it('unknown route is 404', async () => {
    const res = await api('GET', '/nope', { token: tokenFor('s') });
    expect(res.status).toBe(404);
    expect(res.json).toEqual({ error: 'not-found' });
  });

  it('wrong method is 405 with an Allow header', async () => {
    const res = await api('POST', '/save', { token: tokenFor('s') });
    expect(res.status).toBe(405);
    expect(res.json).toEqual({ error: 'method-not-allowed' });
    expect(res.headers.get('Allow')).toBe('GET, PUT');
  });

  it('answers CORS preflight without a token', async () => {
    const res = await api('OPTIONS', '/save');
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it('malformed JSON is 400 bad-request', async () => {
    const res = await api('POST', '/username', { token: tokenFor('s'), rawBody: '{nope' });
    expect(res.status).toBe(400);
    expect(res.json).toEqual({ error: 'bad-request' });
  });
});

describe('username rules', () => {
  const token = tokenFor('sub-1');

  it('accepts 3 characters and 20 characters', async () => {
    expect((await claim(token, 'abc')).json).toEqual({ username: 'abc' });
    const other = tokenFor('sub-2');
    expect((await claim(other, 'A'.repeat(20))).status).toBe(200);
  });

  it.each([
    ['ab', 'length'],
    ['A'.repeat(21), 'length'],
    ['1abc', 'start'],
    ['_abc', 'start'],
    ['ab-c', 'characters'],
    ['ab c', 'characters'],
    ['abç', 'characters'],
    ['MyAdminShop', 'reserved'],
    ['AFECTO', 'reserved'],
    ['IdiotKing', 'blocked'],
  ])('refuses %j with 422 %s and claims nothing', async (name, code) => {
    const res = await claim(token, name);
    expect(res.status).toBe(422);
    expect(res.json).toEqual({ error: code });
    expect(backend.players.size).toBe(0);
  });

  it('allows letters, digits, underscore and dot', async () => {
    expect((await claim(token, 'a_b.c9')).status).toBe(200);
  });

  it('is unique ignoring case: Alice then ALICE is 409 taken', async () => {
    expect((await claim(token, 'Alice')).status).toBe(200);
    const res = await claim(tokenFor('sub-2'), 'ALICE');
    expect(res.status).toBe(409);
    expect(res.json).toEqual({ error: 'taken' });
  });

  it('a player who already has a username gets 409 already-claimed', async () => {
    await claim(token, 'Alice');
    const res = await claim(token, 'Alice2');
    expect(res.status).toBe(409);
    expect(res.json).toEqual({ error: 'already-claimed' });
  });

  it('two concurrent claims for one name: exactly one wins', async () => {
    const results = await Promise.all([
      claim(tokenFor('sub-1'), 'Racer'),
      claim(tokenFor('sub-2'), 'racer'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(backend.players.size).toBe(1);
    expect(backend.usernameIndex.size).toBe(1);
  });

  it('the live check reports availability and reasons', async () => {
    await claim(token, 'Alice');
    const check = async (u: string) =>
      (await api('GET', `/username/available?u=${encodeURIComponent(u)}`, { token })).json;
    expect(await check('Bobby')).toEqual({ available: true });
    expect(await check('alice')).toEqual({ available: false, reason: 'taken' });
    expect(await check('ab')).toEqual({ available: false, reason: 'length' });
    expect(await check('9lives')).toEqual({ available: false, reason: 'start' });
    expect(await check('staffroom')).toEqual({ available: false, reason: 'reserved' });
    expect(await check('stupid_cat')).toEqual({ available: false, reason: 'blocked' });
    expect((await api('GET', '/username/available', { token })).status).toBe(400);
  });
});

describe('cloud saves', () => {
  const token = tokenFor('sub-1');
  const state = () => freshState(TODAY);
  const put = (version: unknown, body: unknown = state(), t = token) =>
    api('PUT', '/save', { token: t, body: { version, state: body } });

  beforeEach(async () => {
    await claim(token, 'Alice');
  });

  it('GET before any save is 404 no-save', async () => {
    const res = await api('GET', '/save', { token });
    expect(res.status).toBe(404);
    expect(res.json).toEqual({ error: 'no-save' });
  });

  it('first save with version 0 returns version 1', async () => {
    const res = await put(0);
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ version: 1 });
  });

  it('an update bumps the version by one and GET returns it', async () => {
    await put(0);
    const next = { ...state(), coins: 999 };
    expect((await put(1, next)).json).toEqual({ version: 2 });
    const got = await api('GET', '/save', { token });
    expect(got.json).toEqual({ version: 2, state: JSON.parse(JSON.stringify(next)) });
  });

  it('a stale version is 409 conflict carrying the server version and state', async () => {
    await put(0);
    const newer = { ...state(), coins: 500 };
    await put(1, newer);
    const res = await put(1, { ...state(), coins: 1 });
    expect(res.status).toBe(409);
    expect(res.json).toEqual({
      error: 'conflict',
      version: 2,
      state: JSON.parse(JSON.stringify(newer)),
    });
  });

  it('version 0 when a save already exists is a conflict', async () => {
    await put(0);
    expect((await put(0)).status).toBe(409);
  });

  it('refuses a save before a username is claimed', async () => {
    const res = await put(0, state(), tokenFor('sub-new'));
    expect(res.status).toBe(403);
    expect(res.json).toEqual({ error: 'username-required' });
  });

  it.each([-1, 1.5, '1', null, MAX_SAVE_VERSION + 1, 2_147_483_647, 2_147_483_648])(
    'refuses version %j with 400',
    async (version) => {
      expect((await put(version)).status).toBe(400);
    },
  );

  it.each([
    ['wrong SAVE_VERSION', { ...freshState(TODAY), v: 1 }],
    ['not an object', 'hello'],
    ['array', []],
    ['missing field', (({ coins: _coins, ...rest }) => rest)(freshState(TODAY))],
    ['wrong field type', { ...freshState(TODAY), coins: 'many' }],
  ])('refuses state: %s with 422 invalid-save', async (_name, bad) => {
    const res = await put(0, bad);
    expect(res.status).toBe(422);
    expect(res.json).toEqual({ error: 'invalid-save' });
    expect(backend.saves.size).toBe(0);
  });

  it.each([
    ['NUL in a value', { ...freshState(TODAY), name: 'a\u0000b' }],
    ['lone high surrogate', { ...freshState(TODAY), name: 'a\uD800b' }],
    ['lone low surrogate', { ...freshState(TODAY), name: 'a\uDC00b' }],
    ['NUL nested in an array', { ...freshState(TODAY), receipts: ['ok', 'x\u0000'] }],
    ['NUL in an object key', { ...freshState(TODAY), staff: { 'k\u0000': 1 } }],
  ])('refuses unstorable text (%s) with 422 invalid-save', async (_name, bad) => {
    const res = await put(0, bad);
    expect(res.status).toBe(422);
    expect(res.json).toEqual({ error: 'invalid-save' });
  });

  it('accepts a valid surrogate pair (emoji)', async () => {
    expect((await put(0, { ...state(), name: 'Cafe \u{1F375}' })).status).toBe(200);
  });

  it('refuses a state over the size limit with 413 too-large', async () => {
    const huge = { ...state(), lastWeek: 'x'.repeat(MAX_SAVE_BYTES) };
    const res = await put(0, huge);
    expect(res.status).toBe(413);
    expect(res.json).toEqual({ error: 'too-large' });
  });

  it('saves are private to their player', async () => {
    await put(0);
    const other = tokenFor('sub-2');
    await claim(other, 'Bobby');
    expect((await api('GET', '/save', { token: other })).status).toBe(404);
    expect((await put(0, state(), other)).json).toEqual({ version: 1 });
    expect(backend.saves.size).toBe(2);
  });
});

describe('account deletion', () => {
  const token = tokenFor('sub-1');

  it('removes the player, save and unused vouchers, keeps used vouchers unlinked', async () => {
    await claim(token, 'Alice');
    await api('PUT', '/save', { token, body: { version: 0, state: freshState(TODAY) } });
    const playerId = [...backend.players.values()][0]?.id ?? '';
    backend.vouchers.push(
      { codeHash: 'unused', playerId, redeemed: false },
      { codeHash: 'used', playerId, redeemed: true },
    );

    const res = await api('DELETE', '/account', { token });
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(backend.players.size).toBe(0);
    expect(backend.saves.size).toBe(0);
    expect(backend.authUsers.has('user-sub-1')).toBe(false);
    expect(backend.vouchers).toEqual([{ codeHash: 'used', playerId: null, redeemed: true }]);
  });

  it('frees the username for someone else', async () => {
    await claim(token, 'Alice');
    await api('DELETE', '/account', { token });
    expect((await claim(tokenFor('sub-2'), 'alice')).status).toBe(200);
  });

  it('is idempotent and also works before a username was claimed', async () => {
    expect((await api('DELETE', '/account', { token })).status).toBe(204);
    expect((await api('DELETE', '/account', { token })).status).toBe(204);
  });
});

describe('privacy', () => {
  it('no response contains the email, the Google sub or profile fields', async () => {
    const email = 'private.person@example.test';
    const sub = 'google-sub-98765';
    const token = issueToken(goodClaims(sub, email));
    const responses: CallResult[] = [
      await api('GET', '/username/available?u=Alice', { token }),
      await claim(token, 'Alice'),
      await claim(token, 'Again'),
      await api('GET', '/save', { token }),
      await api('PUT', '/save', { token, body: { version: 0, state: freshState(TODAY) } }),
      await api('GET', '/save', { token }),
      await api('PUT', '/save', { token, body: { version: 0, state: freshState(TODAY) } }),
      await api('GET', '/nope', { token }),
    ];
    const forbiddenKeys = ['email', 'google_sub', 'sub', 'picture', 'photo', 'given_name'];
    for (const res of responses) {
      expect(res.text).not.toContain(email);
      expect(res.text).not.toContain(sub);
      for (const key of forbiddenKeys) expect(res.json ?? {}).not.toHaveProperty(key);
    }
    // The one place the email lives is the private players row.
    expect([...backend.players.values()][0]?.email).toBe(email);
  });
});
