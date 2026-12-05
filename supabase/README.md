# Backend

Supabase, free tier only (Afecto's decision; any paid feature, plan, add-on or compute upgrade needs
Afecto's approval first). Auth is Supabase Auth's built-in Google provider; there are no guest or
anonymous sign-ins. The client signs in with Google Identity Services and hands the ID token to
`supabase.auth.signInWithIdToken({ provider: 'google', token })`. Supabase verifies signature, `aud`,
`iss` and expiry and issues the session. Scopes are `openid`, `email`, `profile` only.

* `migrations/` holds versioned SQL. `0001` has the core tables; `0002` adds row level security, the
  block list, `check_username`, `claim_username`, `put_save`, `get_save`, `get_username`, `delete_account`
  and the `public_profiles` view. Those functions are executable by the service role only, so players
  cannot call them through `/rest/v1/rpc`; the edge function passes the verified user id.
* `functions/api/` is the single Deno edge function (thin entrypoint plus the Supabase adapters).
* `functions/_shared/` is the pure, unit-tested logic (router, handlers, validation, types). It runs under
  Node/Vitest and Deno. It must stay free of `Math.random` and `Date.now`.
* `config.toml` sets `verify_jwt = false` for `api` (the router verifies the session itself).
* `functions/_shared/username.ts` is a copy of core's username rules (the deploy bundle cannot import from
  outside `supabase/`); a test keeps it equal to `@afecto/core`.
* `tsconfig.json` typechecks `functions/_shared/` in `npm run typecheck`. `functions/api/` imports
  `npm:`/Deno APIs and is not covered by the Node toolchain.

## API

Base URL: `<SUPABASE_URL>/functions/v1/api`. JSON in and out. Every route needs
`Authorization: Bearer <supabase access token>`. Errors are `{ "error": "<code>" }`.

| Route | Success | Errors |
|---|---|---|
| `GET /me` | 200 `{username: string \| null}` (null until the username is claimed; nothing else is returned) | |
| `GET /username/available?u=<name>` | 200 `{available: true}` or `{available: false, reason}` | 400 `bad-request` |
| `POST /username` `{username}` | 200 `{username}` | 409 `taken`, 409 `already-claimed`, 422 `<code>` |
| `GET /save` | 200 `{version, state}` | 404 `no-save` |
| `PUT /save` `{version, state}` | 200 `{version}` (old + 1) | 409 `conflict` with `{version, state}` of the server; 403 `username-required`; 413 `too-large`; 422 `invalid-save`; 400 `bad-request` |
| `DELETE /account` | 204 | |

Username codes: `length`, `start`, `characters`, `reserved`, `blocked`, `taken`. Any route: 401
`unauthorized` (missing, invalid, expired or non-Google session), 404 `not-found`, 405
`method-not-allowed` (with `Allow`), 500 `internal`.

Save versions: the client sends the version it last saw (`0` = it has no save). A match stores the state
and returns old + 1. A mismatch returns 409 with the server's version and state (version `0` and
`state: null` if the server has none), so the client can show the conflict prompt (RFC 4.2). Saves are
limited to 256 KB serialized and must have `v` equal to `SAVE_VERSION` and the `GameState` top-level fields.

Deleting an account removes the player, the save, shifts, scores, likes, unused vouchers and the Supabase
auth user (ending every session). Redeemed vouchers are kept for the venue's audit with the player link
removed (only `username_at_issue` remains).

## Environment and secrets (names only)

Read by the function: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (the Supabase
platform injects both into edge functions), and optionally `ALLOWED_ORIGIN` (CORS origin of the
game; defaults to `*`, set it to the production origin before launch; set with `supabase secrets set`).
The Google OAuth client ID and secret are configured in the Supabase dashboard, not in the function.
The service-role key is never sent to the client.

## One-time manual steps (owner)

1. Create a Supabase project on the **free** plan.
2. In Google Cloud Console create an OAuth 2.0 Web client ID; add the game's origin as an authorised
   JavaScript origin and Supabase's callback URL as the redirect URI.
3. Supabase dashboard, Authentication, Providers: enable Google with that client ID and secret; add the
   client ID to "Authorized Client IDs" (needed for `signInWithIdToken`). Set "Skip nonce check" to off. Keep "Allow anonymous sign-ins"
   and other providers off, and disable email signups.
4. Link the CLI (`supabase link --project-ref <ref>`), then `supabase db push` to apply the migrations.
   Review `0002` first: it has not been executed anywhere yet.
5. Replace the placeholder rows of `blocked_usernames` (marked SEED in `0002`) with Afecto's list.
6. `supabase secrets set ALLOWED_ORIGIN=<game origin>`, then
   `supabase functions deploy api` (`config.toml` already sets `verify_jwt = false`: the router
   verifies the session itself, and CORS preflight requests carry no token).
7. Give the client its `VITE_`-style Supabase URL and anon key through the client's own config.

## Open item

`functions/_shared/username.ts` is a checked copy of core's `username.ts`. Importing the full core under Deno, which story 006's shift replay needs, is still
open: either a bundling step or `.ts` extensions inside `packages/core`.

Local development (once the Supabase CLI is installed): `supabase start`, then `supabase db reset`.
