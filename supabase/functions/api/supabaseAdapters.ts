// Supabase-backed implementations of verifySession and Store. Deno only (edge runtime); it is not
// typechecked or unit-tested by the Node toolchain. The pure logic it plugs into is in ../_shared.
//
// Every database call uses the service-role client and passes the VERIFIED auth user id to SQL
// functions that only the service role may execute (migration 0002). Players cannot reach those
// functions through /rest/v1/rpc, so validation in ../_shared cannot be bypassed.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ClaimResult,
  PutSaveResult,
  Session,
  Store,
  StoredSave,
  UsernameErrorCode,
} from '../_shared/types.ts';

const GOOGLE = 'google';
const JWT_SEGMENTS = 3;

/** Env names read by the function (both are injected by the Supabase platform). */
export interface SupabaseEnv {
  url: string;
  serviceRoleKey: string;
}

export function createAdminClient(env: SupabaseEnv): SupabaseClient {
  return createClient(env.url, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** A JWT has three non-empty dot-separated segments; anything else is rejected without a network call. */
const hasJwtShape = (token: string): boolean => {
  const parts = token.split('.');
  return parts.length === JWT_SEGMENTS && parts.every((part) => part.length > 0);
};

/**
 * Supabase Auth verifies signature, issuer, audience and expiry of its own session token;
 * `getUser` is that check. We additionally require a Google identity and key the session by its `sub`.
 */
export function makeVerifySession(admin: SupabaseClient) {
  return async (token: string): Promise<Session | null> => {
    if (!hasJwtShape(token)) return null;
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    const identity = data.user.identities?.find((i) => i.provider === GOOGLE);
    const sub = identity?.identity_data?.sub;
    if (typeof sub !== 'string' || sub === '') return null;
    return { userId: data.user.id, sub, email: data.user.email ?? null, token };
  };
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** A store acting for one verified session; `session.userId` is passed to every SQL function. */
export function makeStoreFor(admin: SupabaseClient) {
  return (session: Session): Store => {
    const p_user_id = session.userId;
    const findUsername = async (): Promise<string | null> =>
      check(await admin.rpc('get_username', { p_user_id })) as string | null;

    return {
      findUsername,
      async checkUsername(username: string): Promise<UsernameErrorCode | null> {
        const code = check(await admin.rpc('check_username', { p_username: username })) as string;
        return code === 'ok' ? null : (code as UsernameErrorCode);
      },
      async claimUsername(username: string): Promise<ClaimResult> {
        const code = check(
          await admin.rpc('claim_username', { p_user_id, p_username: username }),
        ) as string;
        if (code === 'ok') return { ok: true, username: (await findUsername()) ?? username };
        if (code === 'unauthorized') throw new Error('claim_username: unauthorized');
        return { ok: false, error: code as UsernameErrorCode | 'already-claimed' };
      },
      async getSave(): Promise<StoredSave | null> {
        const rows = check(await admin.rpc('get_save', { p_user_id })) as
          { out_version: number; out_state: unknown }[] | null;
        const row = rows?.[0];
        return row ? { version: row.out_version, state: row.out_state } : null;
      },
      async putSave(expectedVersion: number, state: unknown): Promise<PutSaveResult> {
        const rows = check(
          await admin.rpc('put_save', { p_user_id, p_expected: expectedVersion, p_state: state }),
        ) as { out_status: string; out_version: number; out_state: unknown }[];
        const row = rows[0];
        if (!row) throw new Error('put_save returned no row');
        if (row.out_status === 'ok') return { status: 'ok', version: row.out_version };
        if (row.out_status === 'conflict') {
          return { status: 'conflict', version: row.out_version, state: row.out_state };
        }
        return { status: 'no-player' };
      },
      async deleteAccount(): Promise<void> {
        check(await admin.rpc('delete_account', { p_user_id }));
        // Removes the auth user, which also ends every session of this account.
        const { error } = await admin.auth.admin.deleteUser(p_user_id);
        if (error && !/not found/i.test(error.message)) throw new Error(error.message);
      },
    };
  };
}
