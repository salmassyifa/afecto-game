// Copy of packages/core/src/username.ts (PRD A3/A4, RFC 4.4). It lives here because the edge function
// bundle must not import files from outside supabase/. migrations.test.ts asserts that this copy gives
// the same answers as @afecto/core, so it cannot drift silently. Change both together.

export const USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_.]{2,19}$/;

/** Starter list. The real reserved-word and block lists live in the database. */
export const RESERVED_USERNAMES = ['afecto', 'admin', 'staff', 'support', 'moderator', 'barista'];

export type UsernameProblem = 'length' | 'start' | 'characters' | 'reserved';

export function checkUsername(raw: string): UsernameProblem | null {
  const u = raw.trim();
  if (u.length < 3 || u.length > 20) return 'length';
  if (!/^[A-Za-z]/.test(u)) return 'start';
  if (!USERNAME_PATTERN.test(u)) return 'characters';
  const lower = u.toLowerCase();
  if (RESERVED_USERNAMES.some((w) => lower.includes(w))) return 'reserved';
  return null;
}

export const usernameKey = (u: string): string => u.trim().toLowerCase();
