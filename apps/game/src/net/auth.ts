// Google sign-in (PRD §6.2, RFC §4.4). Milestone M2.
//
// Plan:
// 1. Load Google Identity Services (https://accounts.google.com/gsi/client) with VITE_GOOGLE_CLIENT_ID.
// 2. Scopes: openid, email, profile only.
// 3. Send the ID token to the backend, which verifies signature, aud, iss and expiry and keys the
//    player by Google's `sub`. The backend returns our own session.
// 4. New players choose a username (see @afecto/core checkUsername) before the Prologue.
// 5. On first sign-in, offer to import a prototype save from localStorage (PROTOTYPE_SAVE_KEY).

export interface Session {
  playerId: string;
  username: string | null;
}

export async function getSession(): Promise<Session | null> {
  return null;
}
