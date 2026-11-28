// Typed API client for the endpoints in RFC §4.2. Implemented in milestone M2.
// The backend (Supabase or Firebase) is still an open question, so this stays provider-neutral.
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

export interface Api {
  usernameAvailable(u: string): Promise<boolean>;
  claimUsername(u: string): Promise<void>;
  getSave(): Promise<{ version: number; state: GameState } | null>;
  putSave(version: number, state: GameState): Promise<{ version: number }>;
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

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...init.headers },
  });
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export const api: Api = {
  usernameAvailable: (u) =>
    call<{ available: boolean }>(`/username/available?u=${encodeURIComponent(u)}`).then(
      (r) => r.available,
    ),
  claimUsername: (u) =>
    call('/username', { method: 'POST', body: JSON.stringify({ username: u }) }),
  getSave: () => call('/save'),
  putSave: (version, state) =>
    call('/save', { method: 'PUT', body: JSON.stringify({ version, state }) }),
  startShift: () => call('/shift/start', { method: 'POST' }),
  endShift: (shiftId, log, claimedNet) =>
    call('/shift/end', { method: 'POST', body: JSON.stringify({ shiftId, log, claimedNet }) }),
  leaderboard: (week) => call(`/leaderboard${week ? `?week=${encodeURIComponent(week)}` : ''}`),
  claimReceipt: (code, perk) =>
    call('/receipt/claim', { method: 'POST', body: JSON.stringify({ code, perk }) }),
};
