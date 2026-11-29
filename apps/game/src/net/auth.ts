// Google sign-in (PRD §6.2, RFC §4.4) through Supabase Auth's built-in Google provider.
//
// Flow: Google Identity Services gives the page a Google ID token (scopes openid, email, profile
// only, see google.ts). We hand it to supabase-js `signInWithIdToken`; Supabase verifies it
// (signature, aud, iss, expiry), keys the player by Google's `sub` and issues our own session.
// supabase-js stores and refreshes that session. The API client gets the access token through
// setTokenProvider, so net/api.ts never imports this provider.
//
// Privacy: the Session exposes ONLY our player id and username. The Google name, email and photo
// are never read from the Supabase user object and never shown (PRD A5).
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { api, setTokenProvider } from './api';
import {
  clearPlayerCache,
  pickUsername,
  readCachedUsername,
  writeCachedUsername,
  type KeyValueStore,
} from './localCache';

export interface Session {
  playerId: string;
  username: string | null;
}

const URL = import.meta.env.VITE_SUPABASE_URL ?? '';
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

/** True when the Supabase env is present. Without it the welcome card shows a disabled state. */
export const authConfigured = (): boolean => Boolean(URL && ANON_KEY);

/** Local storage, or a throwing-safe stand-in when the browser blocks it. */
function store(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  }
}

/**
 * Builds our Session for a Supabase user. The username comes from GET /me (the source of truth).
 * Only if that call fails (offline) do we use the per-device cache. Nothing else from the
 * Supabase user object is read.
 */
async function buildSession(user: Pick<User, 'id'>): Promise<Session> {
  let fromServer: string | null | undefined;
  try {
    fromServer = (await api.me()).username;
  } catch {
    fromServer = undefined;
  }
  if (fromServer) writeCachedUsername(store(), user.id, fromServer);
  return {
    playerId: user.id,
    username: pickUsername(fromServer, readCachedUsername(store(), user.id)),
  };
}

let client: SupabaseClient | null = null;
let current: Session | null = null;
const listeners = new Set<(s: Session | null) => void>();

function notify(s: Session | null): void {
  current = s;
  for (const fn of listeners) fn(s);
}

function getClient(): SupabaseClient | null {
  if (!authConfigured()) return null;
  if (!client) {
    client = createClient(URL, ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
    // Refresh failures or sign-out in another tab arrive here. Keep this callback synchronous.
    client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && current) notify(null);
    });
  }
  return client;
}

/** Restores the session supabase-js kept (it refreshes tokens itself). Null when signed out. */
export async function getSession(): Promise<Session | null> {
  const c = getClient();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  const s = await buildSession(user);
  current = s;
  return s;
}

/** Exchanges a Google ID token for our session. `nonce` is the raw nonce used for the token. */
export async function signInWithGoogle(idToken: string, nonce?: string): Promise<Session> {
  const c = getClient();
  if (!c) throw new Error('Sign-in is not set up');
  const { data, error } = await c.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
    ...(nonce ? { nonce } : {}),
  });
  if (error || !data.user) throw error ?? new Error('Sign-in failed');
  const s = await buildSession(data.user);
  notify(s);
  return s;
}

/** Records the claimed username for this player and updates the session. */
export function setUsername(username: string): void {
  if (!current) return;
  writeCachedUsername(store(), current.playerId, username);
  notify({ ...current, username });
}

/** Re-reads the session after the backend changed it (for example, a name claimed elsewhere). */
export async function refreshSession(): Promise<Session | null> {
  const c = getClient();
  if (!c) return null;
  const { data } = await c.auth.refreshSession();
  const user = data.session?.user;
  if (!user) return current;
  const s = await buildSession(user);
  notify(s);
  return s;
}

/** Signs out on this device. The local save copy stays, so the player can come back. */
export async function signOut(): Promise<void> {
  const c = getClient();
  try {
    await c?.auth.signOut({ scope: 'local' });
  } catch {
    /* the local session is cleared even if the call failed */
  }
  notify(null);
}

/** After the account is deleted on the server: drop this player's local data, then sign out. */
export async function signOutAndForget(playerId: string): Promise<void> {
  clearPlayerCache(store(), playerId);
  await signOut();
}

/** The access token. With `owner`, null unless that player is the one signed in. */
export async function accessToken(owner?: string): Promise<string | null> {
  const c = getClient();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  if (owner && data.session?.user.id !== owner) return null;
  return data.session?.access_token ?? null;
}

/** Calls `fn` on every session change (sign-in, username claimed, sign-out). Returns unsubscribe. */
export function subscribe(fn: (s: Session | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

setTokenProvider(accessToken);
