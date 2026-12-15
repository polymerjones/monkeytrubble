-- SHARE MY SCORE analytics: PROPOSAL ONLY (2026-12-15). Not a migration: do not run in production.
-- See docs/proposals/share-my-score.md §9. Privacy rules:
--   * no player id, name, IP, device id or advertising id is ever stored with an event;
--   * install = a random UUID the game makes on first launch, kept apart from the player record;
--   * day = UTC date set by the server (no timestamps on raw events);
--   * anon may only call log_share_event(); no select on any table here.
-- Tested in PGlite only (scratch); Paul runs anything real.

create table if not exists public.share_events (
  install     uuid        not null,                 -- anonymous install id (never the player id)
  event_uuid  uuid        not null,                 -- client-made per event: retries are ignored
  event       text        not null check (event in (
                'card_generated','preview_opened','share_tapped','share_completed','image_saved','link_copied','calendar_added',
                'link_visit','play_web','store_click',
                'first_open_from_share','tournament_join_from_share','return_from_share')),
  card        text        check (card in ('score','best','challenge','victory','savedate','join','live','lastchance')),
  shape       text        check (shape in ('portrait','square')),
  tourney     text        check (tourney ~ '^[a-z0-9-]{2,24}$'),   -- a tournament slug, never a numeric id
  platform    text        not null check (platform in ('ios','android','web')),
  app_version text        check (char_length(app_version) <= 12),
  day         date        not null default (now() at time zone 'utc')::date,
  primary key (install, event_uuid)
);
create index if not exists share_events_day on public.share_events (day);

-- Daily totals: kept after the raw rows are deleted (90 days).
create table if not exists public.share_daily (
  day       date not null,
  event     text not null,
  card      text not null default '',
  shape     text not null default '',
  tourney   text not null default '',
  platform  text not null,
  events    int  not null,
  installs  int  not null,
  primary key (day, event, card, shape, tourney, platform)
);

-- Rate-limit counters: per install and per salted IP hash, per UTC day. Cleared by the nightly job; never joined to events.
create table if not exists public.share_limits (
  day   date not null,
  key   text not null,                              -- 'i:<install>' or 'h:<sha256(ip||daily salt)>'
  hour  int  not null default -1,                   -- -1 = whole-day counter
  n     int  not null default 0,
  primary key (day, key, hour)
);
create table if not exists public.share_salt (day date primary key, salt text not null);

alter table public.share_events enable row level security;
alter table public.share_daily  enable row level security;
alter table public.share_limits enable row level security;
alter table public.share_salt   enable row level security;
-- No policies: anon/authenticated can't read or write these tables directly. Only the definer functions below can.

create or replace function public.log_share_event(
  p_install uuid, p_event_uuid uuid, p_event text, p_card text default null, p_shape text default null,
  p_tourney text default null, p_platform text default 'web', p_app_version text default null, p_ip text default null
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'utc')::date;
  h int := extract(hour from now() at time zone 'utc');
  s text; hk text; n_hour int; n_day int; n_ip int;
begin
  if p_install is null or p_event_uuid is null then return false; end if;
  -- the IP never reaches a table: hashed with today's salt, used only as a counter key. (On Supabase, read it from
  -- the request headers inside the function rather than trusting a parameter; the parameter is for the local test.)
  insert into share_salt(day, salt) values (d, md5(random()::text || clock_timestamp()::text)) on conflict (day) do nothing;
  select salt into s from share_salt where day = d;
  hk := case when p_ip is null then null else 'h:' || encode(sha256(convert_to(p_ip || s, 'UTF8')), 'hex') end;

  insert into share_limits(day, key, hour, n) values (d, 'i:' || p_install, h, 1)
    on conflict (day, key, hour) do update set n = share_limits.n + 1 returning n into n_hour;
  insert into share_limits(day, key, hour, n) values (d, 'i:' || p_install, -1, 1)
    on conflict (day, key, hour) do update set n = share_limits.n + 1 returning n into n_day;
  if hk is not null then
    insert into share_limits(day, key, hour, n) values (d, hk, -1, 1)
      on conflict (day, key, hour) do update set n = share_limits.n + 1 returning n into n_ip;
  end if;
  if n_hour > 60 or n_day > 500 or coalesce(n_ip, 0) > 5000 then return false; end if;

  -- validation: enums/format by the table checks; the slug must be a real tournament (official slug column, proposed)
  if p_tourney is not null and not exists (select 1 from tournaments where slug = p_tourney) then p_tourney := null; end if;

  insert into share_events(install, event_uuid, event, card, shape, tourney, platform, app_version, day)
  values (p_install, p_event_uuid, p_event, p_card, p_shape, p_tourney, p_platform, left(p_app_version, 12), d)
  on conflict (install, event_uuid) do nothing;            -- duplicate events are dropped
  return true;
exception when check_violation then return false;           -- an unknown event/card/platform is refused, quietly
end $$;

revoke all on function public.log_share_event(uuid, uuid, text, text, text, text, text, text, text) from public;
grant execute on function public.log_share_event(uuid, uuid, text, text, text, text, text, text, text) to anon, authenticated;

-- Nightly (pg_cron): roll yesterday and older into share_daily, delete raw rows older than 90 days, clear old counters and salts.
create or replace function public.share_rollup() returns void
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'utc')::date;
begin
  insert into share_daily(day, event, card, shape, tourney, platform, events, installs)
  select day, event, coalesce(card, ''), coalesce(shape, ''), coalesce(tourney, ''), platform, count(*), count(distinct install)
  from share_events where day < today
  group by 1, 2, 3, 4, 5, 6
  on conflict (day, event, card, shape, tourney, platform) do update set events = excluded.events, installs = excluded.installs;
  delete from share_events where day < today - 90;
  delete from share_limits where day < today;
  delete from share_salt   where day < today;
end $$;
revoke all on function public.share_rollup() from public;
-- select cron.schedule('share-rollup', '15 0 * * *', 'select public.share_rollup()');

-- Proposed with it (not analytics, needed by /t/<slug>): a short public slug for official tournaments.
-- alter table public.tournaments add column if not exists slug text unique check (slug ~ '^[a-z0-9-]{2,24}$');
-- update public.tournaments set slug = 'ny2027' where official and award = 'CHAMP_NY2027';

-- Example metrics (Paul, dashboard SQL editor):
--   cards generated / shares tapped per day:  select day, event, sum(events) from share_daily group by 1,2 order by 1;
--   new players from shares:                   ... where event = 'first_open_from_share'
--   tournament joins from shares:             ... where event = 'tournament_join_from_share' and tourney = 'ny2027'
