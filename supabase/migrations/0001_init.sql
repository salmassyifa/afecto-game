-- Core tables from Technical RFC §4.3. Draft: review before the first deploy.

create table players (
  id                  uuid primary key default gen_random_uuid(),
  google_sub          text not null unique,           -- stable Google account ID; never key by email
  email               text not null,                  -- private: recovery and support only
  username            text not null,
  username_lower      text not null unique,
  username_changed_at timestamptz not null default now(),
  shop_name           text not null default 'My Afecto',
  created_at          timestamptz not null default now(),
  banned              boolean not null default false,
  constraint username_format check (username ~ '^[A-Za-z][A-Za-z0-9_.]{2,19}$'),
  constraint username_lower_matches check (username_lower = lower(username))
);

create table reserved_usernames (
  word        text primary key,                       -- stored lower-case
  reserved_until timestamptz                          -- null = forever; set for 30 days after a rename
);

insert into reserved_usernames (word) values
  ('afecto'), ('admin'), ('staff'), ('support'), ('moderator'), ('barista');

create table saves (
  player_id  uuid primary key references players(id) on delete cascade,
  version    integer not null default 1,
  state_json jsonb not null,
  updated_at timestamptz not null default now()
);

create table shifts (
  id           uuid primary key default gen_random_uuid(),
  player_id    uuid not null references players(id) on delete cascade,
  week_id      date not null,
  seed         bigint not null,
  started_at   timestamptz not null default now(),
  ended_at     timestamptz,
  input_log    jsonb,
  claimed_net  integer,
  verified_net integer,
  status       text not null default 'open' check (status in ('open', 'verified', 'rejected', 'expired'))
);
create index shifts_player_week on shifts (player_id, week_id);

create table weekly_scores (
  week_id    date not null,
  player_id  uuid not null references players(id) on delete cascade,
  net        integer not null default 0,
  shifts     integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (week_id, player_id)
);
create index weekly_scores_rank on weekly_scores (week_id, net desc);

create table vouchers (
  code_hash         text primary key,                 -- codes are stored hashed (RFC §6)
  player_id         uuid references players(id) on delete set null,
  username_at_issue text not null,
  week_id           date not null,
  rank              integer not null,
  tier              text not null,
  issued_at         timestamptz not null default now(),
  expires_at        timestamptz not null,
  redeemed_at       timestamptz,
  redeemed_by       text
);

create table receipt_codes (
  code_hash  text primary key,
  issued_at  timestamptz not null,
  store_id   text not null,
  claimed_by uuid references players(id) on delete set null,
  claimed_at timestamptz,
  perk       text check (perk in ('double', 'golden'))
);

create table likes (
  day         date not null,
  from_player uuid not null references players(id) on delete cascade,
  to_player   uuid not null references players(id) on delete cascade,
  primary key (day, from_player, to_player),
  check (from_player <> to_player)
);

create table config (
  key        text primary key,
  value_json jsonb not null
);
