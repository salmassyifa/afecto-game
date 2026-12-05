// Test doubles: a fake token authority and an in-memory backend that models the database rules
// (unique index on lower(username), save compare-and-swap, deletion semantics of migration 0002).
import { RESERVED_USERNAMES } from './core.ts';
import type {
  ClaimResult,
  Deps,
  PutSaveResult,
  Session,
  Store,
  StoredSave,
  UsernameErrorCode,
} from './types.ts';

// ---- token authority --------------------------------------------------------------------------

export const EXPECTED_AUD = 'authenticated';
export const EXPECTED_ISS = 'https://project.supabase.co/auth/v1';
/** Fixed "now" (seconds) so token expiry never depends on the real clock. */
export const NOW_SECONDS = 1_700_000_000;
const SIGNATURE_PREFIX = 'signed:';

export interface Claims {
  sub: string;
  email: string;
  aud: string;
  iss: string;
  exp: number;
}

export const goodClaims = (sub: string, email = `${sub}@example.test`): Claims => ({
  sub,
  email,
  aud: EXPECTED_AUD,
  iss: EXPECTED_ISS,
  exp: NOW_SECONDS + 3600,
});

/** Issues "signed" tokens. `tamper` changes the payload after signing, so the signature fails. */
export function issueToken(claims: Claims, tamper?: Partial<Claims>): string {
  const payload = btoa(JSON.stringify(claims));
  const signature = SIGNATURE_PREFIX + payload;
  const sent = tamper ? btoa(JSON.stringify({ ...claims, ...tamper })) : payload;
  return `${sent}.${signature}`;
}

/** Mirrors what Supabase Auth checks on a token: signature, audience, issuer, expiry. */
export function verifyToken(token: string, nowSeconds = NOW_SECONDS): Session | null {
  const [payload, signature, ...rest] = token.split('.');
  if (!payload || !signature || rest.length > 0) return null;
  if (signature !== SIGNATURE_PREFIX + payload) return null;
  let claims: Claims;
  try {
    claims = JSON.parse(atob(payload)) as Claims;
  } catch {
    return null;
  }
  if (claims.aud !== EXPECTED_AUD || claims.iss !== EXPECTED_ISS) return null;
  if (claims.exp <= nowSeconds || !claims.sub) return null;
  return { userId: `user-${claims.sub}`, sub: claims.sub, email: claims.email, token };
}

// ---- in-memory backend ------------------------------------------------------------------------

export interface FakePlayer {
  id: string;
  sub: string;
  email: string;
  username: string;
}

export interface FakeVoucher {
  codeHash: string;
  playerId: string | null;
  redeemed: boolean;
}

const BLOCKED_SEED = ['blockedword', 'idiot', 'stupid'];
const tick = (): Promise<void> => Promise.resolve();

export class FakeBackend {
  readonly players = new Map<string, FakePlayer>(); // by google sub
  readonly usernameIndex = new Map<string, string>(); // unique index: lower(username) -> sub
  readonly saves = new Map<string, StoredSave>(); // by player id
  readonly vouchers: FakeVoucher[] = [];
  readonly authUsers = new Set<string>();
  private nextId = 1;

  /** Deps wired to this backend and to the fake token authority. */
  deps(): Deps {
    return {
      verifySession: (token) => Promise.resolve(verifyToken(token)),
      storeFor: (session) => this.storeFor(session),
      allowedOrigin: '*',
    };
  }

  private problem(username: string): UsernameErrorCode | null {
    const lower = username.toLowerCase();
    if (RESERVED_USERNAMES.some((w) => lower.includes(w))) return 'reserved';
    if (BLOCKED_SEED.some((w) => lower.includes(w))) return 'blocked';
    if (this.usernameIndex.has(lower)) return 'taken';
    return null;
  }

  storeFor(session: Session): Store {
    this.authUsers.add(session.userId);
    const mine = (): FakePlayer | undefined => this.players.get(session.sub);
    return {
      findUsername: () => Promise.resolve(mine()?.username ?? null),
      checkUsername: (username) => Promise.resolve(this.problem(username)),
      claimUsername: async (username): Promise<ClaimResult> => {
        await tick(); // lets concurrent claims interleave before the atomic check-and-insert
        if (mine()) return { ok: false, error: 'already-claimed' };
        const problem = this.problem(username);
        if (problem) return { ok: false, error: problem };
        const player = {
          id: `player-${this.nextId++}`,
          sub: session.sub,
          email: session.email ?? '',
          username,
        };
        this.players.set(session.sub, player);
        this.usernameIndex.set(username.toLowerCase(), session.sub);
        return { ok: true, username };
      },
      getSave: () => {
        const player = mine();
        return Promise.resolve(player ? (this.saves.get(player.id) ?? null) : null);
      },
      putSave: (expected, state): Promise<PutSaveResult> => {
        const player = mine();
        if (!player) return Promise.resolve({ status: 'no-player' });
        const current = this.saves.get(player.id);
        if ((current?.version ?? 0) !== expected) {
          return Promise.resolve({
            status: 'conflict',
            version: current?.version ?? 0,
            state: current?.state ?? null,
          });
        }
        const version = expected + 1;
        this.saves.set(player.id, { version, state });
        return Promise.resolve({ status: 'ok', version });
      },
      deleteAccount: () => {
        const player = mine();
        if (player) {
          this.saves.delete(player.id);
          this.usernameIndex.delete(player.username.toLowerCase());
          this.players.delete(session.sub);
          for (let i = this.vouchers.length - 1; i >= 0; i--) {
            const voucher = this.vouchers[i];
            if (voucher?.playerId !== player.id) continue;
            if (voucher.redeemed)
              voucher.playerId = null; // kept for audit, link removed
            else this.vouchers.splice(i, 1);
          }
        }
        this.authUsers.delete(session.userId);
        return Promise.resolve();
      },
    };
  }
}

// ---- request helper ---------------------------------------------------------------------------

export interface CallResult {
  status: number;
  text: string;
  json: Record<string, unknown> | null;
  headers: Headers;
}

const BASE_URL = 'https://project.supabase.co/functions/v1/api';

export async function call(
  handle: (req: Request, deps: Deps) => Promise<Response>,
  deps: Deps,
  method: string,
  path: string,
  opts: { token?: string; body?: unknown; rawBody?: string } = {},
): Promise<CallResult> {
  const headers: Record<string, string> = {};
  if (opts.token !== undefined) headers.Authorization = `Bearer ${opts.token}`;
  const body = opts.rawBody ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body));
  const res = await handle(new Request(BASE_URL + path, { method, headers, body }), deps);
  const text = await res.text();
  return {
    status: res.status,
    text,
    json: text ? (JSON.parse(text) as Record<string, unknown>) : null,
    headers: res.headers,
  };
}
