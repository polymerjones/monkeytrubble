-- Official tournament lockout (1.1.9, Paul 2026-12-17): nobody starts a new friend (troop) tournament from 5 days before an official
-- tournament starts (friend tournaments last 5 days, so none can overlap it) until the official one ends. For the New Year's
-- Tournament that is 2026-12-20 08:00Z to 2027-01-01 08:00Z. Friend tournaments already running finish as normal, their invites can
-- still be answered, and a host can still add friends to one already running. It reopens by itself when the official one ends.
--
-- Production compatibility: tourney_create is replaced with the same signature. A blocked start returns the new status 'paused'
-- (with 'until' and 'title'); 1.1.9 explains it, older apps show their generic "Couldn't start it. Try again in a moment."
-- Also (Paul 2026-12-17): shared puzzle pieces don't score in official tournaments (everyone gets the same fresh Christmas puzzle set
-- there instead); they still score in friend tournaments, and shared puzzles still pay XP to the leaderboard score as before.
-- tourney_points is replaced with the same signature.
-- Run after 2026-12-15-official-tourney.sql. Safe to run twice.

create or replace function public.tourney_create(p_id uuid, p_secret text, p_friends uuid[], p_name text default null, p_tourney bigint default null) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me public.players := player_auth(p_id, p_secret);
  t public.tournaments;
  f uuid;
  ok uuid[];
begin
  select coalesce(array_agg(x), '{}') into ok from (select distinct x from unnest(coalesce(p_friends, '{}')) x
    where x <> p_id and exists (select 1 from public.friend_links where player = p_id and other = x and status = 'friends')
      and exists (select 1 from public.friend_links where player = x and other = p_id and status = 'friends') limit 7) y;
  if cardinality(ok) = 0 then return json_build_object('status', 'no_friends'); end if;
  if p_tourney is not null then
    select * into t from public.tournaments where id = p_tourney and host = p_id and now() < ends_at and not official;
    if t.id is null then return json_build_object('status', 'gone'); end if;
    foreach f in array ok loop
      exit when (select count(*) from public.tournament_members where tourney = t.id) >= 8;
      insert into public.tournament_members (tourney, player) values (t.id, f) on conflict do nothing;
    end loop;
    return json_build_object('status', 'added', 'id', t.id);
  end if;
  -- No new friend tournament from 5 days (a friend tournament's length) before an official one starts until it ends, so none overlap it.
  select * into t from public.tournaments where official and now() >= starts_at - interval '5 days' and now() < ends_at order by starts_at limit 1;
  if t.id is not null then return json_build_object('status', 'paused', 'until', t.ends_at, 'title', t.title); end if;
  if exists (select 1 from public.tournament_members m join public.tournaments x on x.id = m.tourney
      where m.player = p_id and m.status = 'joined' and now() < x.ends_at and not x.official) then return json_build_object('status', 'busy'); end if;
  if exists (select 1 from public.tournaments where host = p_id and created_at > now() - interval '1 hour') then return json_build_object('status', 'full'); end if;
  insert into public.tournaments (host) values (p_id) returning * into t;
  insert into public.tournament_members (tourney, player, status, joined_at, base_level, base_placed, base_done)
    values (t.id, p_id, 'joined', now(), me.level, me.pz_placed, me.pz_done);
  foreach f in array ok loop insert into public.tournament_members (tourney, player) values (t.id, f) on conflict do nothing; end loop;
  return json_build_object('status', 'created', 'id', t.id);
end $$;

-- Shared pieces count in friend tournaments only.
create or replace function public.tourney_points(m public.tournament_members, t public.tournaments)
returns table (levels int, pieces int, puzzles int, points int) language sql stable security definer set search_path = public as $$
  with x as (select
    case when m.status = 'joined' then least(greatest(coalesce(m.cur_level, m.base_level) - m.base_level, 0), 300) else 0 end as lv,
    case when m.status = 'joined' then greatest(coalesce(m.cur_placed, m.base_placed) - m.base_placed, 0)
      + case when t.official then 0 else (select count(*)::int from public.duo_pieces d where d.placed_by = m.player and d.placed_at >= m.joined_at and d.placed_at < t.ends_at) end else 0 end as pc,
    case when m.status = 'joined' then least(greatest(coalesce(m.cur_done, m.base_done) - m.base_done, 0), 60) else 0 end as pz,
    case when m.status = 'joined' then least(m.lv_n, 300) else 0 end as qn,
    case when m.status = 'joined' then least(m.lv_pts, 6000) else 0 end as qp)
  select lv, pc, pz, greatest(lv - qn, 0) * 10 + qp + pc * 3 + pz * 25 + coalesce(m.banked, 0) from x
$$;
revoke all on function public.tourney_points(public.tournament_members, public.tournaments) from public, anon, authenticated;
