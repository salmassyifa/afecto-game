-- Story 005: Google sign-in, username and cloud saves (PRD 6.2 A2-A5, A7-A9; RFC 4.2-4.4).
-- Draft: NOT executed anywhere yet (no Supabase CLI/Docker in the authoring environment). Review, then
-- run it against a scratch project before the first deploy.
--
-- Security model
--   * Players are keyed by the Google `sub` taken from auth.identities of the verified Supabase session,
--     never by email. The Google name and photo are not stored. Email is stored privately.
--   * Row level security is on for every table. Signed-in players may only SELECT their own rows; they
--     have no INSERT/UPDATE/DELETE rights at all. Every write goes through the SECURITY DEFINER
--     functions below, which are executable by the service role ONLY: a player cannot call them
--     through /rest/v1/rpc with their own JWT and skip the edge function's validation. The edge
--     function passes the verified auth user id as an explicit parameter.
--   * Nothing other players can see exposes email, google_sub or any Google profile data: the only
--     cross-player view is public_profiles (id, username).

-- ---------------------------------------------------------------------------------------------
-- Link players to the Supabase auth user
-- ---------------------------------------------------------------------------------------------
alter table players
  add column auth_user_id uuid unique references auth.users (id) on delete cascade;

-- ---------------------------------------------------------------------------------------------
-- Block list (PRD A4). Stored lower-case; matched as a substring, like reserved words.
-- SEED ONLY: these rows are a minimal placeholder. Afecto must replace them with a real moderated list
-- (insert/delete rows with the service role or a later migration).
-- ---------------------------------------------------------------------------------------------
create table blocked_usernames (
  word text primary key check (word = lower(word))
);

insert into blocked_usernames (word) values
  ('blockedword'),  -- SEED placeholder, replace with Afecto's list
  ('idiot'),        -- SEED placeholder, replace with Afecto's list
  ('stupid');       -- SEED placeholder, replace with Afecto's list

-- Reserved words (afecto, admin, staff, support, moderator, barista) are already seeded by 0001 and
-- must stay equal to RESERVED_USERNAMES in packages/core/src/username.ts (a test checks this).

-- Defence in depth on saves. The edge function (validate.ts) is the real validator and the real size
-- limit (MAX_SAVE_BYTES, measured on compact JSON.stringify). jsonb's text form adds spaces, so this
-- database limit is deliberately 2x MAX_SAVE_BYTES: it can only trip on something the edge function
-- would already have refused, never on a save the edge accepted. A test checks the 2x relation.
-- The version must equal SAVE_VERSION (packages/core/src/state.ts); a test checks that too. Comparing
-- jsonb values avoids a cast error on a malformed `v`.
alter table saves
  add constraint saves_state_size check (octet_length(state_json::text) <= 524288),
  add constraint saves_state_shape check (
    jsonb_typeof(state_json) = 'object' and state_json -> 'v' = '2'::jsonb
  );

-- New functions start with no execute rights for any API role (Postgres grants PUBLIC by default).
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Privileges: start from nothing for the API roles, then grant the minimum.
-- ---------------------------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------------------------
alter table players            enable row level security;
alter table reserved_usernames enable row level security;
alter table blocked_usernames  enable row level security;
alter table saves              enable row level security;
alter table shifts             enable row level security;
alter table weekly_scores      enable row level security;
alter table vouchers           enable row level security;
alter table receipt_codes      enable row level security;
alter table likes              enable row level security;
alter table config             enable row level security;
-- reserved_usernames, blocked_usernames and config have no policy: only the service role and the
-- SECURITY DEFINER functions can read them.

create policy players_select_own on players
  for select to authenticated using (auth_user_id = (select auth.uid()));
create policy saves_select_own on saves
  for select to authenticated using (player_id = (select p.id from players p where p.auth_user_id = (select auth.uid())));
create policy shifts_select_own on shifts
  for select to authenticated using (player_id = (select p.id from players p where p.auth_user_id = (select auth.uid())));
create policy weekly_scores_select_own on weekly_scores
  for select to authenticated using (player_id = (select p.id from players p where p.auth_user_id = (select auth.uid())));
create policy vouchers_select_own on vouchers
  for select to authenticated using (player_id = (select p.id from players p where p.auth_user_id = (select auth.uid())));
create policy receipt_codes_select_own on receipt_codes
  for select to authenticated using (claimed_by = (select p.id from players p where p.auth_user_id = (select auth.uid())));
create policy likes_select_own on likes
  for select to authenticated using (
    from_player = (select p.id from players p where p.auth_user_id = (select auth.uid()))
    or to_player = (select p.id from players p where p.auth_user_id = (select auth.uid()))
  );

-- Column-level grants: even a player's own google_sub and email are not readable through the API.
-- auth_user_id (the caller's own auth id) is readable so the own-row policies below can resolve it.
grant select (id, auth_user_id, username, shop_name, username_changed_at, created_at)
  on players to authenticated;
grant select on saves, shifts, weekly_scores, vouchers, receipt_codes, likes to authenticated;

-- ---------------------------------------------------------------------------------------------
-- The only player-facing cross-player view: id and username. The view runs with its owner's rights on
-- purpose (so other players' rows are visible) and exposes nothing else.
-- ---------------------------------------------------------------------------------------------
create view public_profiles as
  select id, username from players where banned = false;
grant select on public_profiles to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Username validation and claim (PRD A3, A4; RFC 4.4)
-- Returns a stable code: ok | length | start | characters | reserved | blocked | taken.
-- Mirrors checkUsername in packages/core/src/username.ts.
-- ---------------------------------------------------------------------------------------------
create function check_username(p_username text) returns text
  language plpgsql stable security definer set search_path = ''
as $$
declare
  v_name  text := btrim(coalesce(p_username, ''));
  v_lower text;
begin
  if char_length(v_name) < 3 or char_length(v_name) > 20 then return 'length'; end if;
  if v_name !~ '^[A-Za-z]' then return 'start'; end if;
  if v_name !~ '^[A-Za-z][A-Za-z0-9_.]{2,19}$' then return 'characters'; end if;
  v_lower := lower(v_name);

  -- Permanent reserved words match as a substring; timed reservations (old names after a rename)
  -- match exactly until they expire.
  if exists (
    select 1 from public.reserved_usernames r
    where (r.reserved_until is null and position(r.word in v_lower) > 0)
       or (r.reserved_until > now() and r.word = v_lower)
  ) then return 'reserved'; end if;

  if exists (
    select 1 from public.blocked_usernames b where position(b.word in v_lower) > 0
  ) then return 'blocked'; end if;

  if exists (select 1 from public.players p where p.username_lower = v_lower) then
    return 'taken';
  end if;
  return 'ok';
end
$$;

-- Claims the caller's username once, at registration, in one transaction. The unique index on
-- username_lower is the final arbiter when two players race for the same name.
-- p_user_id is the verified auth user id passed by the edge function (never client input).
-- Returns: ok | already-claimed | unauthorized | any code from check_username.
create function claim_username(p_user_id uuid, p_username text) returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  v_uid      uuid := p_user_id;
  v_sub      text;
  v_email    text;
  v_username text := btrim(coalesce(p_username, ''));
  v_problem  text;
begin
  if v_uid is null then return 'unauthorized'; end if;

  -- Identity comes from the verified Google identity of this session, never from client input.
  select coalesce(i.identity_data ->> 'sub', i.provider_id), u.email
    into v_sub, v_email
    from auth.users u
    join auth.identities i on i.user_id = u.id and i.provider = 'google'
   where u.id = v_uid
   limit 1;
  if v_sub is null then return 'unauthorized'; end if;

  if exists (select 1 from public.players where auth_user_id = v_uid or google_sub = v_sub) then
    return 'already-claimed';
  end if;

  v_problem := public.check_username(v_username);
  if v_problem <> 'ok' then return v_problem; end if;

  begin
    insert into public.players (google_sub, email, username, username_lower, auth_user_id)
    values (v_sub, coalesce(v_email, ''), v_username, lower(v_username), v_uid);
  exception when unique_violation then
    -- Either this player raced against themselves, or another player won the name.
    if exists (select 1 from public.players where auth_user_id = v_uid or google_sub = v_sub) then
      return 'already-claimed';
    end if;
    return 'taken';
  end;
  return 'ok';
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Cloud save with optimistic versioning (RFC 4.2, PRD A7)
-- p_expected = 0 means "the client has no save yet". On success the stored version becomes
-- expected + 1 (1 for the first save). Otherwise the stored version and state are returned so the
-- client can show the conflict prompt. out_status: ok | conflict | no-player.
-- ---------------------------------------------------------------------------------------------
create function put_save(p_user_id uuid, p_expected integer, p_state jsonb)
  returns table (out_status text, out_version integer, out_state jsonb)
  language plpgsql security definer set search_path = ''
as $$
declare
  v_pid     uuid := (select p.id from public.players p where p.auth_user_id = p_user_id);
  v_version integer;
begin
  if v_pid is null then
    return query select 'no-player'::text, 0, null::jsonb;
    return;
  end if;

  if p_expected = 0 then
    insert into public.saves (player_id, version, state_json)
    values (v_pid, 1, p_state)
    on conflict (player_id) do nothing
    returning saves.version into v_version;
  else
    update public.saves
       set version = saves.version + 1, state_json = p_state, updated_at = now()
     where saves.player_id = v_pid and saves.version = p_expected
    returning saves.version into v_version;
  end if;

  if v_version is not null then
    return query select 'ok'::text, v_version, null::jsonb;
    return;
  end if;

  -- Conflict: report what the server holds (version 0 and null state when there is no save at all).
  return query
    select 'conflict'::text, coalesce(s.version, 0), s.state_json
      from (select 1) as one
      left join public.saves s on s.player_id = v_pid;
end
$$;

-- Reads for the edge function (service role only, so the explicit user id cannot be spoofed by a client).
create function get_username(p_user_id uuid) returns text
  language sql stable security definer set search_path = ''
as $$
  select username from public.players where auth_user_id = p_user_id
$$;

create function get_save(p_user_id uuid)
  returns table (out_version integer, out_state jsonb)
  language sql stable security definer set search_path = ''
as $$
  select s.version, s.state_json
    from public.saves s
    join public.players p on p.id = s.player_id
   where p.auth_user_id = p_user_id
$$;

-- ---------------------------------------------------------------------------------------------
-- Account deletion (PRD A8, A9; RFC 4.4)
-- Deletes the player row; saves, shifts, weekly scores and likes cascade. Unused vouchers are removed
-- by the trigger below. Used (redeemed) vouchers are kept for the venue's redemption audit with the
-- player link nulled (vouchers.player_id is ON DELETE SET NULL); they keep only username_at_issue.
-- The edge function then deletes the auth.users row (which ends every session) with the admin API.
-- ---------------------------------------------------------------------------------------------
create function delete_unused_vouchers_of_player() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.vouchers where player_id = old.id and redeemed_at is null;
  return old;
end
$$;

create trigger players_delete_unused_vouchers
  before delete on players
  for each row execute function public.delete_unused_vouchers_of_player();

create function delete_account(p_user_id uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.players where auth_user_id = p_user_id;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Function privileges: the service role ONLY. Neither anon nor authenticated (nor PUBLIC) can execute
-- any of these, so /rest/v1/rpc cannot be used to bypass the edge function.
-- ---------------------------------------------------------------------------------------------
revoke all on function check_username(text)                from public, anon, authenticated;
revoke all on function claim_username(uuid, text)          from public, anon, authenticated;
revoke all on function put_save(uuid, integer, jsonb)      from public, anon, authenticated;
revoke all on function get_save(uuid)                      from public, anon, authenticated;
revoke all on function get_username(uuid)                  from public, anon, authenticated;
revoke all on function delete_account(uuid)                from public, anon, authenticated;
revoke all on function delete_unused_vouchers_of_player()  from public, anon, authenticated;

grant execute on function check_username(text)             to service_role;
grant execute on function claim_username(uuid, text)       to service_role;
grant execute on function put_save(uuid, integer, jsonb)   to service_role;
grant execute on function get_save(uuid)                   to service_role;
grant execute on function get_username(uuid)               to service_role;
grant execute on function delete_account(uuid)             to service_role;
