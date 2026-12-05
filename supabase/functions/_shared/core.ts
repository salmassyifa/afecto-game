// Rules the edge function shares with the game. Username rules are a checked copy (./username.ts);
// importing the FULL @afecto/core under Deno (needed by story 006's shift replay) is still open:
// it needs either a bundling step or .ts extensions inside packages/core.
export { checkUsername, USERNAME_PATTERN, RESERVED_USERNAMES, usernameKey } from './username.ts';
export type { UsernameProblem } from './username.ts';

/**
 * Save schema version accepted at the API boundary. Duplicated from @afecto/core (state.ts) because
 * state.ts is not loadable from Deno; tests assert it equals core's and the SQL constraint's.
 */
export const SAVE_VERSION = 2;
