// Contracts between the pure API logic and its environment (Supabase in production, fakes in tests).
import type { UsernameProblem } from './core.ts';

/** Reasons a username is refused. `UsernameProblem` already includes 'reserved'. */
export type UsernameErrorCode = UsernameProblem | 'blocked' | 'taken';

/** Stable machine-readable error codes returned as `{ error }`. */
export type ApiErrorCode =
  | UsernameErrorCode
  | 'already-claimed'
  | 'unauthorized'
  | 'username-required'
  | 'not-found'
  | 'method-not-allowed'
  | 'bad-request'
  | 'invalid-save'
  | 'too-large'
  | 'no-save'
  | 'conflict'
  | 'internal';

/** A verified sign-in. `sub` is Google's stable account ID; it is never an email. */
export interface Session {
  /** Supabase auth user id. */
  userId: string;
  /** Google `sub` of the verified identity. */
  sub: string;
  /** Private: used only for account recovery and support, never returned by the API. */
  email: string | null;
  /** The access token that proved the session; the store acts as this user. */
  token: string;
}

export type ClaimResult =
  { ok: true; username: string } | { ok: false; error: UsernameErrorCode | 'already-claimed' };

export interface StoredSave {
  version: number;
  state: unknown;
}

export type PutSaveResult =
  | { status: 'ok'; version: number }
  | { status: 'conflict'; version: number; state: unknown }
  | { status: 'no-player' };

/** Persistence for one signed-in player. Every method acts as that player only. */
export interface Store {
  /** The player's public username, or null before registration is finished. */
  findUsername(): Promise<string | null>;
  /** Database-side username check (reserved, blocked, taken); null means available. */
  checkUsername(username: string): Promise<UsernameErrorCode | null>;
  /** Claims the username once, in one transaction. */
  claimUsername(username: string): Promise<ClaimResult>;
  getSave(): Promise<StoredSave | null>;
  /** Compare-and-swap on the save version; `expectedVersion` 0 means "no save yet". */
  putSave(expectedVersion: number, state: unknown): Promise<PutSaveResult>;
  /** Removes sessions, saves, unused vouchers and the player. Idempotent. */
  deleteAccount(): Promise<void>;
}

export interface Deps {
  /** Resolves a bearer token to a session, or null when invalid, expired or not a Google sign-in. */
  verifySession(token: string): Promise<Session | null>;
  storeFor(session: Session): Store;
  /** Value for Access-Control-Allow-Origin. */
  allowedOrigin: string;
}

export interface ApiResult {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface HandlerContext {
  req: Request;
  url: URL;
  session: Session;
  store: Store;
}

export type Handler = (ctx: HandlerContext) => Promise<ApiResult>;
