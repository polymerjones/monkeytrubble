-- Official tournaments (1.1.8, 2026-12-15): the New Year's Tournament, open to every player, Dec 25 2026 00:00 PST (08:00Z) to
-- New Year's Eve midnight PST (2027-01-01 08:00Z). Paul's rules (2026-12-15):
--   * Settings › JOIN OFFICIAL TOURNAMENTS, on by default: the app joins you when you play after the start (tourney_official_set).
--   * Leave and rejoin any time. Leaving keeps the points you had (banked); only play while you're in counts, so leaving, playing
--     and rejoining earns nothing extra.
--   * Prizes by place are paid by the app (1st to 10th, plus a small one for everyone who scored); 1st also wins the tournament's
--     award avatar (CHAMP_NY2027, a New Year's champion monkey), worn only by players who won it (set_avatar).
--
-- Production compatibility: purely additive.
--   * tournaments: host becomes nullable; new columns official, title, award (defaults keep every friend tournament as it is);
--   * tournament_members: new column banked (default 0); players: new column awards (default '{}');
--   * tourney_points, tourney_create, tourney_answer, tourney_state, tourney_claim, set_avatar are replaced with the same signatures
--     and outputs (tourney_state gains one key, 'official', that older apps ignore; tourney_claim gains 'award' and 'official').
--   * new function tourney_official_set.
-- Older apps never see the official tournament: it isn't in 'tourneys' (it has no host), and an official membership doesn't count as
-- "already in a tournament" for friend tournaments. Safe to run twice.

alter table public.tournaments alter column host drop not null;
alter table public.tournaments add column if not exists official boolean not null default false;
alter table public.tournaments add column if not exists title text;
alter table public.tournaments add column if not exists award text;
alter table public.tournament_members add column if not exists banked int not null default 0;
alter table public.players add column if not exists awards text[] not null default '{}';
create unique index if not exists tournaments_official_title on public.tournaments (title) where official;

insert into public.tournaments (host, official, title, award, starts_at, ends_at)
  values (null, true, 'New Year''s Tournament', 'CHAMP_NY2027', '2026-12-25 08:00:00+00', '2027-01-01 08:00:00+00')
  on conflict (title) where official do nothing;

-- Points as in 2026-12-04, plus what a member banked when they last left (official tournaments; 0 everywhere else). A member who
-- left keeps exactly their banked points.
create or replace function public.tourney_points(m public.tournament_members, t public.tournaments)
returns table (levels int, pieces int, puzzles int, points int) language sql stable security definer set search_path = public as $$
  with x as (select
    case when m.status = 'joined' then least(greatest(coalesce(m.cur_level, m.base_level) - m.base_level, 0), 300) else 0 end as lv,
    case when m.status = 'joined' then greatest(coalesce(m.cur_placed, m.base_placed) - m.base_placed, 0)
      + (select count(*)::int from public.duo_pieces d where d.placed_by = m.player and d.placed_at >= m.joined_at and d.placed_at < t.ends_at) else 0 end as pc,
    case when m.status = 'joined' then least(greatest(coalesce(m.cur_done, m.base_done) - m.base_done, 0), 60) else 0 end as pz,
    case when m.status = 'joined' then least(m.lv_n, 300) else 0 end as qn,
    case when m.status = 'joined' then least(m.lv_pts, 6000) else 0 end as qp)
  select lv, pc, pz, greatest(lv - qn, 0) * 10 + qp + pc * 3 + pz * 25 + coalesce(m.banked, 0) from x
$$;
revoke all on function public.tourney_points(public.tournament_members, public.tournaments) from public, anon, authenticated;

-- Join (p_in) or leave the live official tournament. Joining takes a fresh snapshot (play while you were out never counts); leaving
-- banks your points so far. Returns {status: joined|left|not_live, points}.
create or replace function public.tourney_official_set(p_id uuid, p_secret text, p_in boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me public.players := player_auth(p_id, p_secret);
  t public.tournaments;
  m public.tournament_members;
  pts int;
begin
  select * into t from public.tournaments where official and now() >= starts_at and now() < ends_at order by starts_at limit 1;
  if t.id is null then return json_build_object('status', 'not_live'); end if;
  select * into m from public.tournament_members where tourney = t.id and player = p_id for update;
  if p_in then
    if m.player is null then
      insert into public.tournament_members (tourney, player, status, joined_at, base_level, base_placed, base_done)
        values (t.id, p_id, 'joined', now(), me.level, me.pz_placed, me.pz_done);
    elsif m.status <> 'joined' then
      update public.tournament_members set status = 'joined', joined_at = now(), base_level = me.level, base_placed = me.pz_placed,
          base_done = me.pz_done, cur_level = null, cur_placed = null, cur_done = null, lv_n = 0, lv_pts = 0, lv_last = null
        where tourney = t.id and player = p_id;
    end if;
    select * into m from public.tournament_members where tourney = t.id and player = p_id;
    select z.points into pts from public.tourney_points(m, t) z;
    return json_build_object('status', 'joined', 'points', pts);
  end if;
  if m.player is null or m.status <> 'joined' then return json_build_object('status', 'left', 'points', coalesce(m.banked, 0)); end if;
  select z.points into pts from public.tourney_points(m, t) z;
  update public.tournament_members set status = 'left', banked = pts where tourney = t.id and player = p_id;
  return json_build_object('status', 'left', 'points', pts);
end $$;

-- tourney_create as in 2026-11-26, except an official tournament doesn't make you "busy".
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
  if exists (select 1 from public.tournament_members m join public.tournaments x on x.id = m.tourney
      where m.player = p_id and m.status = 'joined' and now() < x.ends_at and not x.official) then return json_build_object('status', 'busy'); end if;
  if exists (select 1 from public.tournaments where host = p_id and created_at > now() - interval '1 hour') then return json_build_object('status', 'full'); end if;
  insert into public.tournaments (host) values (p_id) returning * into t;
  insert into public.tournament_members (tourney, player, status, joined_at, base_level, base_placed, base_done)
    values (t.id, p_id, 'joined', now(), me.level, me.pz_placed, me.pz_done);
  foreach f in array ok loop insert into public.tournament_members (tourney, player) values (t.id, f) on conflict do nothing; end loop;
  return json_build_object('status', 'created', 'id', t.id);
end $$;

-- tourney_answer as in 2026-11-26, except an official tournament doesn't make you "busy".
create or replace function public.tourney_answer(p_id uuid, p_secret text, p_tourney bigint, p_join boolean) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare me public.players := player_auth(p_id, p_secret);
begin
  if not exists (select 1 from public.tournament_members m join public.tournaments t on t.id = m.tourney
      where m.tourney = p_tourney and m.player = p_id and m.status = 'invited' and now() < t.ends_at) then return 'gone'; end if;
  if not p_join then update public.tournament_members set status = 'declined' where tourney = p_tourney and player = p_id; return 'declined'; end if;
  if exists (select 1 from public.tournament_members m join public.tournaments x on x.id = m.tourney
      where m.player = p_id and m.status = 'joined' and now() < x.ends_at and not x.official) then return 'busy'; end if;
  update public.tournament_members set status = 'joined', joined_at = now(), base_level = me.level, base_placed = me.pz_placed, base_done = me.pz_done
    where tourney = p_tourney and player = p_id;
  return 'joined';
end $$;

-- tourney_state as in 2026-11-26 (friend tournaments only in 'tourneys'), plus 'official': the newest official tournament that is
-- coming up, live, or finished in the last 7 days, with the top 50 who scored and your own row, and how many scored.
create or replace function public.tourney_state(p_id uuid, p_secret text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me public.players := player_auth(p_id, p_secret);
  o public.tournaments;
  off json;
begin
  select * into o from public.tournaments where official and ends_at > now() - interval '7 days' order by starts_at desc limit 1;
  if o.id is not null then
    with s as (select m.player, m.status, z.*, rank() over (order by z.points desc) as place
               from public.tournament_members m, lateral public.tourney_points(m, o) z
               where m.tourney = o.id and m.status in ('joined', 'left') and (z.points > 0 or m.player = p_id)),
         mine as (select * from public.tournament_members where tourney = o.id and player = p_id)
    select json_build_object(
      'id', o.id, 'name', o.title, 'award', o.award, 'official', true,
      'status', case when now() < o.starts_at then 'soon' when now() < o.ends_at then 'live' else 'finished' end,
      'starts_at', o.starts_at, 'ends_at', o.ends_at, 'now', now(),
      'my_status', (select status from mine), 'claimed', coalesce((select claimed from mine), false),
      'awarded', o.award = any(me.awards),
      'players', (select count(*) from s where s.points > 0),
      'points', json_build_object('level', 10, 'piece', 3, 'puzzle', 25),
      'standings', coalesce((select json_agg(json_build_object('id', p.id, 'name', shown_name(p), 'avatar', p.avatar, 'tier', p.tier, 'me', p.id = p_id,
          'levels', s.levels, 'pieces', s.pieces, 'puzzles', s.puzzles, 'points', s.points, 'place', s.place, 'in', s.status = 'joined')
          order by s.points desc, shown_name(p))
        from s join public.players p on p.id = s.player where s.place <= 50 or s.player = p_id), '[]')) into off;
  end if;
  return json_build_object('now', now(), 'official', off, 'tourneys', coalesce((select json_agg(q.v order by q.starts desc) from (
    select t.starts_at as starts, json_build_object(
      'id', t.id, 'name', shown_name(h) || '''s Troop Tournament',
      'status', case when now() < t.ends_at then 'live' else 'finished' end,
      'starts_at', t.starts_at, 'ends_at', t.ends_at, 'now', now(),
      'host', json_build_object('id', h.id, 'name', shown_name(h), 'avatar', h.avatar, 'tier', h.tier),
      'my_status', mine.status, 'claimed', mine.claimed,
      'points', json_build_object('level', 10, 'piece', 3, 'puzzle', 25),
      'standings', coalesce((select json_agg(json_build_object('id', p.id, 'name', shown_name(p), 'avatar', p.avatar, 'tier', p.tier, 'me', p.id = p_id,
          'levels', s.levels, 'pieces', s.pieces, 'puzzles', s.puzzles, 'points', s.points, 'place', s.place) order by s.points desc, shown_name(p))
        from (select m.player, z.*, rank() over (order by z.points desc) as place
              from public.tournament_members m, lateral public.tourney_points(m, t) z where m.tourney = t.id and m.status = 'joined') s
        join public.players p on p.id = s.player), '[]'),
      'invited', coalesce((select json_agg(json_build_object('id', p.id, 'name', shown_name(p), 'avatar', p.avatar))
        from public.tournament_members m join public.players p on p.id = m.player where m.tourney = t.id and m.status = 'invited'), '[]')) as v
    from public.tournament_members mine join public.tournaments t on t.id = mine.tourney join public.players h on h.id = t.host
    where not t.official and mine.player = p_id and mine.status in ('invited', 'joined') and (now() < t.ends_at or (mine.status = 'joined' and t.ends_at > now() - interval '7 days'))
  ) q), '[]'));
end $$;

-- tourney_claim as in 2026-11-26; in an official tournament members who left (with banked points) claim too, and 1st place also
-- wins the tournament's award avatar. Returns {ok, place, winner, points, medal, alone, official, award}.
create or replace function public.tourney_claim(p_id uuid, p_secret text, p_tourney bigint) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare
  me public.players := player_auth(p_id, p_secret);
  t public.tournaments;
  r record;
  crowd int;
  sts text[];
  won text;
begin
  select * into t from public.tournaments where id = p_tourney and now() >= ends_at;
  if t.id is null then return json_build_object('ok', false); end if;
  sts := case when t.official then array['joined', 'left'] else array['joined'] end;
  update public.tournament_members set claimed = true where tourney = t.id and player = p_id and status = any(sts) and not claimed;
  if not found then return json_build_object('ok', false); end if;
  select s.points, s.place into r from (select m.player, z.points, rank() over (order by z.points desc) as place
    from public.tournament_members m, lateral public.tourney_points(m, t) z where m.tourney = t.id and m.status = any(sts)) s where s.player = p_id;
  select count(*) into crowd from public.tournament_members m, lateral public.tourney_points(m, t) z where m.tourney = t.id and m.status = any(sts) and z.points > 0;
  if crowd < 2 then return json_build_object('ok', true, 'place', 1, 'winner', false, 'points', r.points, 'medal', null, 'alone', true, 'official', t.official); end if;
  if r.points > 0 and r.place <= 3 then
    update public.players set medals_gold = medals_gold + (r.place = 1)::int, medals_silver = medals_silver + (r.place = 2)::int,
      medals_bronze = medals_bronze + (r.place = 3)::int where id = p_id;
  end if;
  if t.official and t.award is not null and r.points > 0 and r.place = 1 then
    update public.players set awards = array_append(awards, t.award) where id = p_id and not (t.award = any(awards));
    won := t.award;
  end if;
  return json_build_object('ok', true, 'place', r.place, 'winner', r.place = 1 and r.points > 0, 'points', r.points,
    'medal', case when r.points > 0 and r.place <= 3 then (array['gold', 'silver', 'bronze'])[r.place] end,
    'official', t.official, 'award', won);
end $$;

-- set_avatar as in 2026-11-26, plus: a tournament's award avatar is only for players who won it (players.awards).
create or replace function public.set_avatar(p_id uuid, p_secret text, p_avatar text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare me public.players;
begin
  if p_avatar is not null and p_avatar !~ '^[A-Z0-9_]{1,24}$' then raise exception 'bad avatar'; end if;
  select * into me from public.players where id = p_id;
  if not found or me.secret_hash <> crypt(coalesce(p_secret, ''), me.secret_hash) then raise exception 'bad secret'; end if;
  if p_avatar like 'CHAMP\_%' then
    if exists (select 1 from public.tournaments where award = p_avatar) then
      if not (p_avatar = any(me.awards)) then raise exception 'not a champion'; end if;
    elsif me.medals_gold < 1 then raise exception 'not a champion'; end if;
  end if;
  update public.players set avatar = p_avatar where id = p_id;
end $$;

revoke all on function public.tourney_official_set(uuid, text, boolean) from public;
grant execute on function public.tourney_official_set(uuid, text, boolean) to anon, authenticated;
