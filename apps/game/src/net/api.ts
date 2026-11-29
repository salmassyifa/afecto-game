// Typed API client for the endpoints in RFC §4.2 and PRD §6.2. Stays provider-neutral: it only
// knows a base URL and a way to get a bearer token (see setTokenProvider).
//
// VITE_API_BASE_URL is set to `<VITE_SUPABASE_URL>/functions/v1/api` (Supabase Edge Function).
import type { GameState } from '@afecto/core';

export interface LeaderboardRow {
  rank: number;
  username: string;
  shopName: string;
  net: number;
}

export interface ShiftStart {
  shiftId: string;
  seed: number;
}

/** One recorded player action: [tick, action, args]. Replayed on the server (RFC §5). */
export type InputLogEntry = [tick: number, action: string, args?: unknown];

export interface SaveEnvelope {
  version: number;
  state: GameState;
}

/** Answer of GET /username/available. `reason` is a username problem or block code. */
export interface UsernameCheck {
  available: boolean;
  reason?: string | undefined;
}

/** Any non-2xx answer. `code` is the backend's `error` field ('taken', 'conflict', ...) or ''. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;
  constructor(status: number, code: string, body: unknown, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** A 409 from PUT /save: someone else saved first. */
export function saveConflict(e: unknown): SaveEnvelope | null {
  if (!(e instanceof ApiError) || e.status !== 409 || e.code !== 'conflict') return null;
  const b = e.body as Partial<SaveEnvelope> | null;
  if (!b || typeof b.version !== 'number' || !b.state) return null;
  return { version: b.version, state: b.state };
}

export interface Api {
  /** The signed-in player's username, or null until one is claimed (GET /me). */
  me(): Promise<{ username: string | null }>;
  usernameAvailable(u: string): Promise<UsernameCheck>;
  /** Claims the name; resolves with the name as stored. */
  claimUsername(u: string): Promise<string>;
  /** Null when the player has no save yet (404). */
  getSave(): Promise<SaveEnvelope | null>;
  /** `playerId`: send only if that player is still signed in, so one account's state never goes out under another's token. */
  putSave(version: number, state: GameState, playerId?: string): Promise<{ version: number }>;
  deleteAccount(): Promise<void>;
  startShift(): Promise<ShiftStart>;
  endShift(
    shiftId: string,
    log: InputLogEntry[],
    claimedNet: number,
  ): Promise<{ verifiedNet: number }>;
  leaderboard(week?: string): Promise<{ top: LeaderboardRow[]; me: LeaderboardRow | null }>;
  claimReceipt(code: string, perk: 'double' | 'golden'): Promise<void>;
}

const BASE = import.meta.env.VITE_API_BASE_URL ?? '';

let tokenProvider: (owner?: string) => Promise<string | null> = () => Promise.resolve(null);

/** The auth layer plugs in the current access token here, so this file never imports a provider. */
export function setTokenProvider(fn: (owner?: string) => Promise<string | null>): void {
  tokenProvider = fn;
}

async function call<T>(path: string, init: RequestInit = {}, owner?: string): Promise<T> {
  const token = await tokenProvider(owner);
  if (owner && !token) throw new ApiError(0, 'wrong-player', null, 'The signed-in player changed');
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      /* no JSON body */
    }
    const code =
      typeof (body as { error?: unknown } | null)?.error === 'string'
        ? (body as { error: string }).error
        : '';
    throw new ApiError(
      res.status,
      code,
      body,
      `${init.method ?? 'GET'} ${path} failed: ${res.status}`,
    );
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api: Api = {
  me: () => call<{ username: string | null }>('/me'),
  usernameAvailable: (u) => call<UsernameCheck>(`/username/available?u=${encodeURIComponent(u)}`),
  claimUsername: (u) =>
    call<{ username: string }>('/username', {
      method: 'POST',
      body: JSON.stringify({ username: u }),
    }).then((r) => r.username),
  getSave: () =>
    call<SaveEnvelope>('/save').catch((e: unknown) => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }),
  putSave: (version, state, playerId) =>
    call('/save', { method: 'PUT', body: JSON.stringify({ version, state }) }, playerId),
  deleteAccount: () => call<void>('/account', { method: 'DELETE' }),
  startShift: () => call('/shift/start', { method: 'POST' }),
  endShift: (shiftId, log, claimedNet) =>
    call('/shift/end', { method: 'POST', body: JSON.stringify({ shiftId, log, claimedNet }) }),
  leaderboard: (week) => call(`/leaderboard${week ? `?week=${encodeURIComponent(week)}` : ''}`),
  claimReceipt: (code, perk) =>
    call('/receipt/claim', { method: 'POST', body: JSON.stringify({ code, perk }) }),
};
