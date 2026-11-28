# Backend

The RFC recommends a managed Postgres with auth and serverless functions. **Supabase vs Firebase is
still open (RFC §13 Q2), and any paid plan needs Afecto's approval first.** This folder assumes
Supabase because the data model in RFC §4.3 is relational; if Firebase is chosen, rename this
folder to `functions/` and translate the schema.

* `migrations/` holds versioned SQL. CI applies them (RFC §9.4).
* `functions/` will hold the API endpoints from RFC §4.2 (auth, username, saves, shifts,
  leaderboard, vouchers, receipts, social, admin). Shift verification imports `@afecto/core`
  so the server replays shifts with exactly the same rules as the client.

Local development (once the Supabase CLI is installed): `supabase start`, then `supabase db reset`
to apply migrations.
