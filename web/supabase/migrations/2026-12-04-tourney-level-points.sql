-- Tournament points by how well a level went (2026-12-04, Paul: "a level only gives me 10 points, don't think things are even").
--
-- Before: every new level was a flat +10. Now the app sends each new level's tournament points, 5 to 20, worked out from the level's
-- clear points with the level's size taken out: par time with no assists = 10, up to 20 for a fast, clean, chained clear, down to 5
-- for a slow one with lots of assists. Same scale on every level, so a level-40 player and a level-300 player compete evenly.
--
-- Production compatibility: purely additive.
--   * three default columns on tournament_members (lv_n, lv_pts, lv_last);
--   * new function tourney_levels; tourney_points is replaced with the same signature and output columns.
-- Levels nobody sent points for (older apps, an offline clear whose report was lost) still count +10, so 1.1.6 and older keep working,
-- and nothing already earned in a live tournament changes. Safe to run twice.

alter table public.tournament_members add column if not exists lv_n int not null default 0;      -- levels scored by quality
alter table public.tournament_members add column if not exists lv_pts int not null default 0;    -- their points (5-20 each)
alter table public.tournament_members add column if not exists lv_last int;                      -- highest level scored (no repeats)

-- p_levels / p_points: new levels cleared (ascending) and the app's 5-20 points for each. A level counts once per tournament, only if
-- it is at or above the join snapshot, below the player's reached level, and sent while the tournament is live. Returns true.
create or replace function public.tourney_levels(p_id uuid, p_secret text, p_levels int[], p_points int[]) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare me public.players := player_auth(p_id, p_secret); i int; lv int; pt int;
begin
  if coalesce(array_length(p_levels, 1), 0) <> coalesce(array_length(p_points, 1), 0) or coalesce(array_length(p_levels, 1), 0) > 60 then
    raise exception 'bad values';
  end if;
  update public.tournament_members m set cur_level = greatest(coalesce(m.cur_level, m.base_level), me.level)
    from public.tournaments t where t.id = m.tourney and m.player = p_id and m.status = 'joined' and now() < t.ends_at;
  for i in 1 .. coalesce(array_length(p_levels, 1), 0) loop
    lv := p_levels[i]; pt := least(greatest(p_points[i], 5), 20);
    update public.tournament_members m set lv_n = m.lv_n + 1, lv_pts = m.lv_pts + pt, lv_last = lv
      from public.tournaments t
      where t.id = m.tourney and m.player = p_id and m.status = 'joined' and now() < t.ends_at
        and lv >= m.base_level and lv < me.level and lv > coalesce(m.lv_last, m.base_level - 1);
  end loop;
  return true;
end $$;
revoke all on function public.tourney_levels(uuid, text, int[], int[]) from public;

-- Levels: quality-scored ones count their points, the rest +10 each. Pieces +3, puzzles +25 as before.
create or replace function public.tourney_points(m public.tournament_members, t public.tournaments)
returns table (levels int, pieces int, puzzles int, points int) language sql stable security definer set search_path = public as $$
  with x as (select
    case when m.status = 'joined' then least(greatest(coalesce(m.cur_level, m.base_level) - m.base_level, 0), 300) else 0 end as lv,
    case when m.status = 'joined' then greatest(coalesce(m.cur_placed, m.base_placed) - m.base_placed, 0)
      + (select count(*)::int from public.duo_pieces d where d.placed_by = m.player and d.placed_at >= m.joined_at and d.placed_at < t.ends_at) else 0 end as pc,
    case when m.status = 'joined' then least(greatest(coalesce(m.cur_done, m.base_done) - m.base_done, 0), 60) else 0 end as pz,
    case when m.status = 'joined' then least(m.lv_n, 300) else 0 end as qn,
    case when m.status = 'joined' then least(m.lv_pts, 6000) else 0 end as qp)
  select lv, pc, pz, greatest(lv - qn, 0) * 10 + qp + pc * 3 + pz * 25 from x
$$;
revoke all on function public.tourney_points(public.tournament_members, public.tournaments) from public, anon, authenticated;
